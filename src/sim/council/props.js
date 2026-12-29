// "Ask me": what the council would like to do, waiting for your yes. And the order for your standing answers, which decide.js gives (c.council.always). docs/full/power.md 11.5, docs/FULL.md 8.4.
// A question = { id, job, by, t, until, text, why:[..], cost, cmds:[order..], gain, other:null|{text, cmd}, key, place, bad, n, like, one, sure, fail }
//   until and t are on the player's clock. Nothing happens when one runs out.
//   propose(c, p, tell)        a member asks: p.job, p.text, p.cmd or p.cmds; -> id, or 0 if this is not the moment, and then tell.why says why
import { on_slot, pc } from '../slots.js';
import { Defs } from '../defs.js';
import { purse as gold_of } from '../seat.js';
import { JOB, mode_of, aim_of, job_of, rows_step } from './jobs.js';
import { gate_step } from './gate.js';

export const ASK = {
  gap: 240, // a new question of one row, on the player's clock
  hot: 80, // so bad, and it does not wait for the gap
  hot_gap: 20,
  most: 6,
  life: 300,
  no: 960, // not again after a "No", on the clock of the game
  worse: 1.25, // and then only if the trouble has grown so much
  merge: 4, // so many of a kind in one line
};
const no = (why) => ({ ok: false, why }),
  clock = (c) => (c.play?.beat ? pc(c) : c.t),
  WORD = ['', 'One', 'Two', 'Three', 'Four'];
export const price = (cost) => {
  const L = Object.keys(cost || {})
    .filter((k) => cost[k] >= 0.5)
    .map((k) => `${Math.round(cost[k])} ${k}`);
  return L.length ? ` ${L.join(', ')}` : '';
};
// "Sold 200 wood" is what the book says afterwards; before your answer it is a question: "Sell 200 wood?"
const DO = {
  bought: 'Buy',
  sold: 'Sell',
  built: 'Build',
  raised: 'Raise',
  wrote: 'Write',
  sent: 'Send',
  mends: 'Mend',
  dug: 'Dig',
  called: 'Call',
  began: 'Begin',
  answered: 'Answer',
  gave: 'Give',
  gifts: 'Gifts',
};
export function question(t) {
  if (t.endsWith('?')) return t;
  const [w] = t.split(' '),
    s = t.replace(/^Study: /, 'Study ').replace(/^A better /, 'Build a better ');
  return (DO[w.toLowerCase()] ? DO[w.toLowerCase()] + s.slice(w.length) : s).replace(/[.!]$/, '') + '?';
}
// Small money: a question about less than one part in 50 of your gold. It stops no clock and stands only on the council page.
export function small_matter(c, p) {
  if (p.fail || p.size > 1 || !Object.keys(p.cost || {}).length) return false;
  let n = 0;
  for (const k in p.cost) {
    if (k !== 'gold' && !Defs.CITY.price[k]) return false; // key goods are never small
    n += p.cost[k] * (k === 'gold' ? 1 : Defs.CITY.price[k][0]);
  }
  return n < (gold_of(c)?.gold || 0) / 50;
}
// p.like = {many:'farms', tail:'for winter'}: three such questions become "Three farms for winter? 90 wood"
export function propose(c, p, tell = {}) {
  const K = c.council,
    cmds = p.cmds || (p.cmd ? [p.cmd] : []),
    place = p.place || cmds[0]?.place || '';
  if (!K || !cmds.length || !p.text || !JOB[p.job]) return 0;
  const m = mode_of(c, p.job, place);
  if (m === 'me' || (m === 'do' && !p.fail)) return 0; // who may do it does not ask, unless it failed three times
  if (!cmds.every((x) => job_of(c, x).includes(p.job))) return 0;
  const P = (K.props ||= []),
    key = p.key || `${p.job}:${p.text}`,
    N = K.nos?.[key],
    bad = p.bad || 0;
  const later = (why) => ((tell.why = why), 0);
  if (P.some((q) => q.key === key)) return later('The question waits for your answer.');
  if (N && (c.t - N.t < ASK.no || bad < N.bad * ASK.worse)) return later('You said no to this.');
  if (p.like && p.cost) {
    const q = P.find((x) => x.job === p.job && x.like?.many === p.like.many && x.like.tail === p.like.tail && x.cmds.length < ASK.merge);
    if (q) {
      q.cmds.push(...cmds);
      for (const k in p.cost) q.cost[k] = (q.cost[k] || 0) + p.cost[k];
      q.n++;
      q.bad = Math.max(q.bad, bad);
      q.text = question(`${WORD[q.n] || q.n} ${q.like.many} ${q.like.tail || ''}`.trim());
      q.line = q.text + price(q.cost).replace(':', '');
      return q.id;
    }
  }
  const now = clock(c),
    A = (K.asked_at ||= {});
  if (now - (A[p.job] ?? -ASK.gap) < (bad >= ASK.hot ? ASK.hot_gap : ASK.gap))
    return later('Has something to ask you, but not so soon after the last question.');
  if (P.length >= ASK.most) {
    const least = P.reduce((a, b) => (b.bad < a.bad ? b : a));
    if (least.bad >= bad) return later(`Has something to ask you, but ${ASK.most} questions wait already.`);
    P.splice(P.indexOf(least), 1);
  }
  A[p.job] = now;
  const cost = { ...p.cost },
    sits = K.seat?.[p.job] || '',
    q = {
      id: c.next++,
      job: p.job,
      by: typeof sits === 'object' ? sits.who : sits,
      t: now,
      until: now + ASK.life,
      text: question(p.text),
      line: question(p.text) + price(cost).replace(':', ''),
      why: p.why || [],
      cost,
      cmds: cmds.map((x) => ({ ...x })),
      gain: p.gain || '',
      other: p.other || null,
      key,
      place,
      bad,
      n: 1,
      size: bad >= 80 ? 2 : 1,
      p: c.places.get(place)?.p || null,
      like: p.like || null,
      sure: false,
      fail: !!p.fail,
    };
  P.push(q);
  P.sort((a, b) => b.bad - a.bad || a.id - b.id);
  return q.id;
}

// Every second: rows that begin to matter, places that are gone, questions that ran out or that you answered by ticking.
export function props_step(c) {
  const K = c.council;
  if (!K) return;
  rows_step(c);
  gate_step(c);
  for (const id in K.city) if (c.places.get(id)?.owner !== 'you') delete K.city[id]; // taken back later, it follows the kingdom again
  for (const k in K.nos || {}) if (c.t - K.nos[k].t > ASK.no * 4) delete K.nos[k];
  if (!K.props?.length) return;
  const now = clock(c);
  K.props = K.props.filter((p) => p.until > now && p.cmds?.[0]?.do !== 'answer' && mode_of(c, p.job, p.place) !== 'me' && (!p.place || c.places.get(p.place)?.owner === 'you'));
}
on_slot('props_step', props_step);

// what these orders take today, not what they took when he asked
export function cost_now(c, p) {
  const sum = {};
  for (const x of p.cmds) {
    const cost = c.preview(x).cost || {};
    for (const k in cost) sum[k] = (sum[k] || 0) + cost[k];
  }
  return sum;
}
function carry_out(c, p, cmds) {
  let last = { ok: true },
    done = 0;
  c._yes = p.id;
  try {
    while (cmds.length) {
      last = c.do({ ...cmds[0], hand: 'council', job: p.job, prop: p.id });
      if (!last.ok) break;
      cmds.shift();
      done++;
    }
  } finally {
    c._yes = 0;
  }
  return { done, why: last.ok ? '' : last.why };
}
// What "always" hands over is the whole row, and the words say so. For the button too (feed.js)
const ALL = {
  food: 'workers, meals, buying food',
  build: 'every building, trade and road',
  gold: 'taxes, feasts, all buying and selling',
  learn: 'everything that is studied',
  guard: 'walls, guards, every answer to an attack',
  war: 'armies, soldiers, your plans',
  words: 'small letters, truces, trade pacts',
  spies: 'every mission, and caught spies',
};
export const whole_row = (c, p) => all_of(c, p.job, c.council.city?.[p.place]?.[p.job] ? p.place : '');
function all_of(c, job, place) {
  const more = job === 'war' && aim_of(c, 'war') !== 'yours' ? ', and may start wars' : '';
  return `everything under ${JOB[job].name}${place ? ` in ${c.places.get(place).name}` : ''} (${ALL[job]}${more})`;
}
export const PROPS_ops = {
  weight: { prop: 2, always: 1 },
  prop(c, cmd, by) {
    if (by !== 'you') return no('This is your council.');
    const K = c.council,
      p = K?.props?.find((x) => x.id === cmd.id),
      out = () => (K.props = K.props.filter((x) => x !== p));
    if (!p) return no('That question is gone.');
    if (cmd.pick === 'no')
      return {
        ok: true,
        act: () => {
          (K.nos ||= {})[p.key] = { t: Math.round(c.t), bad: p.bad };
          out();
        },
      };
    if (cmd.pick === 'other' && !p.other?.cmd) return no('There is no other way here.');
    if (!['yes', 'other', 'always'].includes(cmd.pick)) return no('Yes or no?');
    const J = JOB[p.job],
      place = K.city?.[p.place]?.[p.job] ? p.place : '';
    if (cmd.pick === 'always' && !p.sure)
      return {
        ok: true,
        why: `Not only this: your ${J.title.toLowerCase()} will do ${all_of(c, p.job, place)} without asking. Press again if that is right.`,
        act: () => void (p.sure = true),
      };
    const first = cmd.pick === 'other' ? p.other.cmd : p.cmds[0],
      r = c.preview(first);
    if (!r.ok) return no(r.why);
    return {
      ok: true,
      cost: cmd.pick === 'other' ? r.cost : cost_now(c, p),
      act: () => {
        const cmds = cmd.pick === 'other' ? [p.other.cmd] : p.cmds,
          o = carry_out(c, p, cmds);
        if (!cmds.length || cmd.pick === 'other') out();
        else {
          p.text = `${p.text.replace(/ \(the rest\)$/, '')} (the rest)`;
          p.cost = cost_now(c, p);
          p.line = p.text + price(p.cost);
        }
        if (cmd.pick === 'always') {
          out();
          c.do({ do: 'row', job: p.job, mode: 'do', ...(place && { place }) });
        }
        return { done: o.done, left: o.why };
      },
    };
  },
  // {beat, pick} | {beat, off:true}
  always(c, cmd, by) {
    if (by !== 'you') return no('These are your answers.');
    const K = c.council,
      b = cmd.beat;
    if (!K || !c.full) return no('There is no council yet.');
    if (typeof b !== 'string' || !b || b.length > 60) return no('Which letters?');
    if (cmd.off) return K.always?.[b] === undefined ? no('You have no standing answer to that.') : { ok: true, act: () => void delete K.always[b] };
    if (EACH_TIME.test(b)) return no('That is a new decision every time.');
    if (typeof cmd.pick !== 'string' || !cmd.pick || cmd.pick.length > 60) return no('Which answer?');
    return { ok: true, act: () => void ((K.always ||= {})[b] = cmd.pick) };
  },
};
// never answered once for all: war, a place, an heir, a bet
const EACH_TIME = /(^|[:_])(war|peace|ally|defend|league|marriage|oath|tale|place|heir|bet|yield|surrender|age|nuke)([:_]|$)/;
