// One king as a person: face, mood, his own words, what he wants, why he likes or hates you, and what you can say to him.
// The first half asks the rules and makes plain data (works without a page, tested in test/kings_look.mjs); the second half draws it.
import { n_many } from '../../sim/leaf.js';
import { weary_view } from '../../sim/war.js';
import { h, btn, ic } from '../dom.js';
import { crest } from '../icons.js';
import { person_of, king_pic, paint_ahead, painted, king_mood, is_face } from '../faces.js';
import { KINGDOMS, kingdom_of, say_line } from '../../sim/power/kingdoms.js';
import { rel, feel_word, feel_rows, fear_of, faith_of, allies, deal_score, has_claim, DEALS } from '../../sim/power/relations.js';
import { strength, places_of } from '../../sim/power/realms.js';
import { net_of, secrets_of } from '../../sim/power/spies.js';
import { KEYS } from '../../sim/goods_table.js';
import { cost_of_age } from '../../sim/eras.js';
import * as Wars from '../../sim/power/wars.js';
import { seat } from '../../sim/seat.js';
import { boon_king } from '../../sim/boon.js';
import { nuke_view } from '../../sim/nuke.js';

const DAY = 240,
  YEAR = 2880,
  on = (c, t) => (t || 0) > c.t,
  days = (c, t) => Math.max(1, Math.ceil((t - c.t) / DAY)),
  in_days = (n) => (n === 1 ? '1 day' : n + ' days');
export const plus = (n) => (n > 0 ? '+' : '') + n;
export const king = (c, id) => c.lords.get(id);
export const he = (c, id) => (king(c, id)?.leader?.sex === 'f' ? 'she' : 'he');
export const him = (c, id) => (king(c, id)?.leader?.sex === 'f' ? 'her' : 'him');
export const his = (c, id) => (king(c, id)?.leader?.sex === 'f' ? 'her' : 'his');
export const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const met = (c, id) => !!rel(c, 'you', id).met;
export const others = (c, id) => [...c.lords.values()].filter((l) => l.id !== id && l.alive && met(c, l.id)).map((l) => l.id);

// What they say on an ordinary day, by mood, and when they agree. The words for war, gifts and refusals are in SAYS (kingdoms.js).
const TALK = {
  horse: {
    warm: ['Ride with me tomorrow. Bring the good saddle.', 'You I would lend a horse. Not the gray one.'],
    cool: ['You are still here? Then you are not in a hurry.', 'Say it short. The herd is moving.'],
    afraid: ['Your camps grow. My horses sleep saddled now.', 'I count your fires at night. Too many.'],
    yes: ['Done! Spit in your hand. Now shake.', 'Agreed. Try to keep up.'],
  },
  stone: {
    warm: ['You may sit. The good chair.', 'My grandson asks about you. That is rare.'],
    cool: ['I am listening. Slowly.', 'You again. The gate remembers you.'],
    afraid: ['We have made the wall thicker. No reason.', 'Mountains fall too. I think of it lately.'],
    yes: ['Agreed. It is carved now.', 'Yes. Do not make me say it twice.'],
  },
  sea: {
    warm: ['My favourite customer! Have an oyster.', 'For you, darling, only a small profit.'],
    cool: ['Buying, selling, or only looking?', 'I have a minute. It costs nothing, today.'],
    afraid: ['Let us stay friends. You are expensive to fight.', 'I moved my gold inland. A whim, darling.'],
    yes: ['Sold! You will not regret it. Much.', 'A deal, darling. Sign here. And here.'],
  },
  fen: {
    warm: ['The path is open for you. Only for you.', 'I kept you some eel. It is better than it looks.'],
    cool: ['Speak. The reeds are listening too.', 'You smell of roads. Sit downwind.'],
    afraid: ['Deep water is safe. We go deeper.', 'Even the heron flies when the wood burns.'],
    yes: ['It is said. The water heard you.', 'Yes. I shall remember it longer than you.'],
  },
  ember: {
    warm: ['You are all right. I would rob you last.', 'Sit by the fire. It is somebody else\u2019s wood.'],
    cool: ['What have you got for me?', 'I was just thinking about your gold. Good thoughts.'],
    afraid: ['Easy, friend. I was only looking at your barns.', 'You got big. I liked you small.'],
    yes: ['Ha! Deal. Count your fingers.', 'Done. Pay first, trust later.'],
  },
  star: {
    warm: ['You asked a good question once. I still think of it.', 'I named a small star after you. Very small.'],
    cool: ['Be exact, please.', 'You have my attention. Nine parts in a hundred.'],
    afraid: ['I have drawn your borders again. The line runs off the page.', 'By my sums you reach us in spring.'],
    yes: ['The sums agree. So do I.', 'Yes. It was the only sensible answer.'],
  },
  frost: {
    warm: ['There is a bowl for you here. Always.', 'You stood by us in the cold. We know it.'],
    cool: ['Say it. Words freeze here if you wait.', 'The door is open a hand wide. Speak.'],
    afraid: ['The wolves are quiet. They heard you come.', 'We are few. We do not forget how to die.'],
    yes: ['Yes. That is all. Eat.', 'Agreed. Ice keeps longer than ink.'],
  },
  crown: {
    warm: ['Our dear friend! You may stand quite close.', 'We mentioned you at dinner. Kindly.'],
    cool: ['You may speak. We are nearly listening.', 'Ah. You. How punctual.'],
    afraid: ['We are not worried. We only had the silver packed.', 'Such a large army. Is it for a parade?'],
    yes: ['Granted, graciously. Somebody write it down.', 'We consent. Do look grateful.'],
  },
};
// What he dreams of, in every age
const DREAM = {
  horse: 'Open grass, and nobody\u2019s fences on it.',
  stone: 'To be left in peace behind thick walls.',
  sea: 'The best price on every shore.',
  fen: 'The woods untouched, and old debts paid.',
  ember: 'Your gold. Anybody\u2019s gold.',
  star: 'To know first what nobody knows yet.',
  frost: 'Warmer land before the next winter.',
  crown: 'Every knee in the land, bent politely.',
};
// What works on this kind of ruler. Read from the nature the rules use, so it is always true.
export function heart(c, id) {
  const n = kingdom_of(c, id).n || {},
    L = [];
  if (n.trust < 0.5) L.push(['Trusts nobody, and breaks promises.', 0.6 - n.trust]);
  if (n.greed >= 0.7) L.push(['Gold works well here.', n.greed - 0.5]);
  if (n.greed <= 0.35) L.push(['Gold does little here.', 0.6 - n.greed]);
  if (n.trust >= 0.8) L.push(['A promise is holy here. Friends stay friends.', n.trust - 0.5]);
  if (n.pride >= 0.8) L.push(['Too proud to pay anybody. Forgets no insult.', n.pride - 0.5]);
  if (n.curious >= 0.8) L.push(['Wants to be the first in every age.', n.curious - 0.4]);
  if (n.cunning >= 0.7) L.push(['Watches for spies.', n.cunning - 0.55]);
  if (n.courage >= 0.85) L.push(['Not easily frightened.', n.courage - 0.6]);
  return L.sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map((x) => x[0]);
}
// ---------------------------------------------------------------- what stands between you and him
export const foes_of = (c, id) => ['you', ...others(c, id)].filter((o) => o !== id && Wars.at_war(c, id, o));
export const friends_of = (c, id) => allies(c, id).filter((o) => o === 'you' || met(c, o));
const wins = (c, id) => {
  const w = Wars.war_of(c, 'you', id);
  return w && Wars.score_for ? Math.round(Wars.score_for(c, w, 'you')) : 0;
};
export function mood_of(c, id) {
  return king_mood({ like: rel(c, id, 'you').feel, fear: fear_of(c, id, 'you'), won: Wars.at_war(c, 'you', id) && wins(c, id) <= -30 });
}
const turn = (c, L) => L[Math.floor(c.t / DAY) % L.length];
// His words now. said: what he has just answered in this talk, 'yes' 'no' 'gift'
export function words_of(c, id, said = '') {
  const m = mood_of(c, id),
    T = TALK[id];
  if (said === 'yes') return turn(c, T.yes);
  if (said) return say_line(c, id, said);
  if (offer_of(c, id)) return say_line(c, id, 'yield');
  if (Wars.at_war(c, 'you', id)) return say_line(c, id, m === 'gloating' ? 'won' : wins(c, id) >= 30 ? 'lost' : 'war');
  if (m === 'cross') return say_line(c, id, 'taunt');
  return turn(c, T[m] || T.cool);
}
// He has given up and waits for your terms
export const offer_of = (c, id) => {
  const w = Wars.war_of(c, 'you', id);
  return !!(w?.terms?.by === id && w.terms.to === 'you' && w.terms.until > c.t);
};
export const letter_of = (c, id) => (c.asks || []).find((q) => q.lord === id) || null;

// What he wants now: [{icon, text, spy}]. Only what a visitor can see; his plans are there when a spy reads his letters.
export function wants_of(c, id) {
  const l = king(c, id),
    out = [];
  for (const s of secrets_of(c, id)) if (s.key !== 'friends') out.push({ icon: 'scout', text: s.text, spy: 1 });
  out.push({ icon: 'heart', text: DREAM[id] });
  const foe = foes_of(c, id).filter((o) => o !== 'you');
  if (foe.length) out.push({ icon: 'swords', text: `Help against ${foe.map((o) => KINGDOMS[o].name).join(' and ')}.` });
  if (rel(c, id, 'you').rows.border?.n <= -10) out.push({ icon: 'flag', text: `Fewer of your banners near ${his(c, id)} border.` });
  if (rel(c, 'you', id).toll) out.push({ icon: 'cart', text: 'An end to your toll.' });
  if (on(c, rel(c, 'you', id).embargo)) out.push({ icon: 'cart', text: 'Your traders back.' });
  const low = Object.keys(KEYS).filter((g) => KEYS[g].age <= c.age_of(id) && (l.keys?.[g] || 0) < 5);
  if (low.length)
    out.push({
      icon: 'market',
      text: `Short of ${low
        .slice(0, 2)
        .map((g) => KEYS[g].name.toLowerCase())
        .join(' and ')}. In a deal they count for more.`,
    });
  return out.slice(0, 4);
}
// Everything you two have promised or done to each other: [{icon, text, bad, end}], end = the kind of deal that can be ended
export function between(c, id) {
  const mine = rel(c, 'you', id),
    theirs = rel(c, id, 'you'),
    l = king(c, id),
    w = Wars.war_of(c, 'you', id),
    P = mine.pact,
    out = [],
    put = (icon, text, end = '', bad = 0) => out.push({ icon, text, end, bad });
  if (w) {
    const n = wins(c, id);
    put('swords', `At war with you${n >= 15 ? `. You are winning (${plus(n)})` : n <= -15 ? `. You are losing (${n})` : ''}`, '', 1);
    for (const [who, t] of [['you', 'Your people'], [id, `${his(c, id) === 'her' ? 'Her' : 'His'} people`]]) {
      const v = weary_view(c, who);
      if (v.n > 30) put('heart', `${t}: ${v.word.toLowerCase()} (${v.n} of 100)`, '', who === 'you' && v.rows.length ? 1 : 0);
    }
  }
  if (l.over === 'you') put('crownlord', 'Swore loyalty to you');
  else if (l.over) put('crownlord', `Swore loyalty to ${king(c, l.over)?.short || 'another'}`);
  if (c.you.over === id) put('crownlord', `You swore loyalty to ${him(c, id)}`, '', 1);
  if (mine.wed) put('heart', 'Your houses are married');
  if (has_claim(c, 'you', id)) put('crownlord', `No grown heir: you may claim the crown for ${in_days(days(c, mine.claim))}`);
  if (on(c, P.ally)) put('army', `Allies for ${in_days(days(c, P.ally))}`, 'ally');
  if (on(c, P.defend)) put('shield', `Help if attacked, for ${in_days(days(c, P.defend))}`, 'defend');
  if (on(c, mine.truce)) put('dove', `Truce for ${in_days(days(c, mine.truce))}`, 'truce');
  if (on(c, P.pass) && !on(c, P.ally)) put('gate', `Open roads for ${in_days(days(c, P.pass))}`, 'pass');
  if (on(c, P.trade)) put('market', 'You trade with each other', 'trade');
  const flow = (r, t, bad) => {
    for (const f of r.flow || [])
      if (on(c, f.until)) {
        const L = [
          f.gold && `${f.gold} gold`,
          ...Object.keys(f.goods || {}).map((g) => `${f.goods[g]} ${(KEYS[g]?.name || g).toLowerCase()}`),
        ].filter(Boolean);
        if (L.length) put('coinbag', `${t} ${L.join(' and ')} a day, ${in_days(days(c, f.until))}`, '', bad);
      }
  };
  flow(theirs, 'You get', 0);
  flow(mine, 'You give', 1);
  if (on(c, mine.embargo)) put('cart', 'You stopped the trade', '', 1);
  if (on(c, theirs.embargo)) put('cart', `${Cap(he(c, id))} stopped the trade`, '', 1);
  if (mine.toll) put('cart', `Pays you a toll of ${mine.toll} in 100`);
  if (theirs.toll) put('cart', `Takes a toll of ${theirs.toll} in 100 from you`, '', 1);
  if (!out.length) put('stand', 'No promises, no war');
  return out;
}
// How big he is beside you: [{name, his, you, text}], his and you 0..1. The number of soldiers is a guess until a spy has friends there.
export function sizes(c, id) {
  const n = places_of(c, id).length,
    m = places_of(c, 'you').length,
    a = strength(c, id),
    b = strength(c, 'you'),
    sure = net_of(c, 'you', id) >= 20,
    q = a / Math.max(1, b),
    part = (x, y) => [x / Math.max(x, y, 1e-6), y / Math.max(x, y, 1e-6)],
    row = (name, x, y, text) => ({ name, his: part(x, y)[0], you: part(x, y)[1], text }),
    guess =
      q < 0.4
        ? 'far weaker than yours'
        : q < 0.8
          ? 'weaker than yours'
          : q < 1.25
            ? 'about like yours'
            : q < 2.2
              ? 'stronger than yours'
              : 'far stronger than yours',
    x = c.age_of(id),
    y = c.age_of('you');
  return [
    row('Land', n, m, `${n} ${n === 1 ? 'place' : 'places'}, you ${m}`),
    row('Army', sure ? a : Math.pow(2, Math.round(Math.log2(Math.max(0.1, q)))) * b, b, sure ? `${Math.round(a)}, yours ${Math.round(b)}` : guess),
    row('Age', x, y, x === y ? `${x} of 7, like you` : `${x} of 7, you ${y}`),
  ];
}

// ---------------------------------------------------------------- what can be said to him now
const sore = (c, id) =>
  c.t - rel(c, 'you', id).sorry >= YEAR && Math.min(0, ...Object.values(rel(c, id, 'you').rows).map((r) => (r.now ? 0 : r.n))) < -4;
// one line for each kind of deal that makes sense today; what makes none is not shown at all
export function talks(c, id) {
  const r = rel(c, 'you', id),
    t = rel(c, id, 'you'),
    P = r.pact,
    war = Wars.at_war(c, 'you', id),
    third = others(c, id),
    L = c.league && !c.league.over ? c.league : null,
    leaves = !!L?.members?.includes(id),
    ok = {
      peace: war,
      gift: true,
      sorry: sore(c, id),
      leave_league: leaves,
    };
  if (!war)
    Object.assign(ok, {
      truce: !on(c, r.truce),
      trade: !on(c, P.trade) && !on(c, r.embargo) && !on(c, t.embargo),
      pass: !on(c, P.pass),
      defend: !on(c, P.defend),
      ally: !on(c, P.ally),
      marriage: !r.wed,
      claim: has_claim(c, 'you', id) && !king(c, id).over,
      goods: true,
      secret: third.length > 0,
      join_war: third.some((o) => Wars.at_war(c, 'you', o) && !Wars.at_war(c, id, o)),
      embargo: third.some((o) => !on(c, rel(c, id, o).embargo)),
      league: third.length > 0 && !L,
      tribute: true,
      toll: true,
      shut: !on(c, r.embargo),
      open: on(c, r.embargo),
      end: ends(c, id).length > 0,
    });
  return Object.keys(DEALS).filter((k) => ok[k]);
}
export const ends = (c, id) => {
  const r = rel(c, 'you', id);
  return ['trade', 'pass', 'defend', 'ally', 'truce'].filter((k) => on(c, k === 'truce' ? r.truce : r.pact[k]));
};
// the four that matter most today
export function first_talks(c, id) {
  const can = talks(c, id),
    feel = rel(c, id, 'you').feel,
    bad = Math.min(0, ...Object.values(rel(c, id, 'you').rows).map((r) => (r.now ? 0 : r.n))),
    close = ends(c, id).some((k) => k !== 'trade'),
    order = [
      'peace',
      'claim',
      'leave_league',
      'join_war',
      bad <= -12 && 'sorry',
      !close && feel < 25 && 'truce',
      'trade',
      feel >= 10 && 'defend',
      feel >= 40 && 'ally',
      feel >= 40 && 'marriage',
      'truce',
      'pass',
      'secret',
    ].filter((k) => k && can.includes(k));
  return [...new Set(order)].slice(0, 3).concat('gift');
}
// a fair first offer for a kind, before the player changes anything
export function first_offer(c, id, kind) {
  const d = { kind, give: { gold: 0, goods: {} }, want: { gold: 0, goods: {} }, days: DEALS[kind].days?.[1] || 0, x: '', terms: {} },
    third = others(c, id),
    purse = Math.max(1, Math.round((c.vault?.store || seat(c).store).gold));
  if (kind === 'gift') d.give.gold = Math.min(gift_least(c, id) * 2, Math.max(gift_least(c, id), purse));
  if (kind === 'tribute') d.want.gold = 5;
  if (kind === 'toll') d.x = rel(c, 'you', id).toll ? 0 : 10;
  if (kind === 'end') d.x = ends(c, id)[0] || '';
  if (kind === 'join_war') d.x = third.find((o) => Wars.at_war(c, 'you', o) && !Wars.at_war(c, id, o)) || '';
  if (kind === 'embargo')
    d.x = third.filter((o) => !on(c, rel(c, id, o).embargo)).sort((a, b) => Wars.at_war(c, 'you', b) - Wars.at_war(c, 'you', a))[0] || '';
  if (kind === 'secret') d.x = third[0] || '';
  if (kind === 'league') d.x = [...third].sort((a, b) => fear_of(c, id, b) - fear_of(c, id, a))[0] || '';
  return d;
}
export const gift_least = (c, id) => Math.ceil(10 * cost(c, id));
const cost = (c, id) => cost_of_age(c.age_of(id));

// The answer before the offer is sent: {n, yes, rows, why, fix, block, one}. block = why it cannot be sent at all.
export function answer(c, id, d) {
  const p = c.preview({ do: 'deal', to: id, ...d }),
    K = DEALS[d.kind];
  if (K.one && d.kind !== 'gift') return { one: 1, yes: p.ok, n: 0, rows: [], why: p.ok ? p.why : '', block: p.ok ? '' : p.why };
  const s = K.x && !c.lords.has(d.x) ? { n: 0, yes: false, rows: [], why: '' } : deal_score(c, 'you', id, d);
  return { ...s, block: p.ok ? '' : p.why };
}
export const short_answer = (a) => (a.one ? '' : a.yes ? `Yes (${plus(a.n)})` : `No, ${1 - a.n} ${a.n === 0 ? 'point' : 'points'} short`);
// seconds until he hears you again
export const waits = (c, id) => Math.max(0, Math.ceil(rel(c, 'you', id).talked + 45 - c.t));

// ---------------------------------------------------------------- faces
export function person(c, id, mood = mood_of(c, id)) {
  const l = king(c, id),
    f = l.leader?.face;
  return person_of(id, { era: c.age_of(id), name: l.name, mood, sex: l.leader?.sex, face: is_face(f) ? f : undefined });
}
export const row_size = () => (innerHeight <= 800 ? 84 : 104);
export const big_size = () => (innerHeight <= 800 ? 196 : 232);
// the largest rows and one for the rest
export const few = (L, n) =>
  L.length <= n + 1 ? L : [...L.slice(0, n), { text: `${L.length - n} more`, n: L.slice(n).reduce((s, x) => s + x.n, 0) }];
export function kings_ahead(c) {
  paint_ahead(
    [...c.lords.values()].filter((l) => l.alive && met(c, l.id)).map((l) => person(c, l.id)),
    [row_size(), big_size()],
  );
}
// Asked with the number on the door: whenever a king is met, dies or turns old, the faces are ordered before anybody looks.
let was = '';
export function watch_faces(c) {
  const now = c.me + [...c.lords.values()].map((l) => (l.alive && met(c, l.id) ? l.name + c.age_of(l.id) : '-')).join();
  if (now === was) return;
  was = now;
  kings_ahead(c);
}
const wait = new Set();
let busy = false;
function look() {
  for (const w of wait) {
    if (w.e.isConnected) w.seen = 1;
    else if (w.seen || ++w.n > 600) {
      wait.delete(w);
      continue;
    }
    if (!painted(w.p, w.o)) continue;
    w.e.replaceChildren(w.make());
    wait.delete(w);
  }
  if (wait.size) requestAnimationFrame(look);
  else busy = false;
}
// His portrait, size x size: a shape in the dark until the painter is done, then the picture, with no stop
export function face_el(c, id, size, o = {}) {
  const e = h('span.kface' + (o.cls ? '.' + o.cls : ''), { style: `width:${size}px;height:${size}px` });
  if (!king(c, id).alive) o = { ...o, mood: 'cool' };
  const p = person(c, id, o.mood),
    O = { size, px: 2 },
    make = () => king_pic(p, KINGDOMS[id].look, O);
  if (painted(p, O)) e.append(make());
  else {
    e.append(make());
    wait.add({ e, p, o: O, make, n: 0 });
    if (!busy) {
      busy = true;
      requestAnimationFrame(look);
    }
  }
  return e;
}
export const shield = (id, size = 26) => h('span.ico', { html: crest(KINGDOMS[id].look, size) });

// ---------------------------------------------------------------- the card
const WORDS = { warm: 'In a warm mood', cool: 'Keeps a cool head', cross: 'In a bad mood', afraid: 'Afraid of you', gloating: 'Laughs at you' };
const GREEN = '#33500c',
  RED = '#7a1a10';
export const feel_bar = (n) =>
  h('div.feel', {}, h('i', { style: n >= 0 ? `left:50%;width:${n / 2}%;background:#5f7d35` : `right:50%;width:${-n / 2}%;background:#a63324` }));
export const reason_rows = (L) =>
  L.map((x) => h('div.row.why1', {}, h('span.grow', {}, x.text), h('b', { style: `color:${x.n > 0 ? GREEN : RED}` }, plus(x.n))));

const ties = (t, L) => (L.length ? [h('span', {}, t), ...L.map((o) => h('span.row.ktie', {}, shield(o, 18), KINGDOMS[o].name))] : []);
// tab: the open page (kings_tab.js): ui, c, k, go(view), draw(), said, all
export function king_card(tab, id) {
  const { c } = tab,
    l = king(c, id),
    K = KINGDOMS[id];
  if (!met(c, id)) return stranger();
  if (!l.alive || l.state === 'exile' || l.state === 'fallen')
    return h(
      'div.sheet.kcard.kgone',
      {},
      face_el(c, id, big_size(), { cls: 'gone' }),
      h('div.col', {}, h('h2', {}, l.name), h('div', {}, `${l.name} rules nothing anymore. ${K.name} has no king.`)),
    );
  const feel = Math.round(rel(c, id, 'you').feel),
    why = feel_rows(c, id, 'you'),
    mood = mood_of(c, id),
    said = tab.said[id],
    letter = letter_of(c, id),
    gives = offer_of(c, id);
  if (letter && c.play?.shown && c.play.shown['ask:' + letter.id] === undefined) tab.k.note({ do: 'mark', k: 'ask:' + letter.id });
  // who
  const left = h(
    'div.col.kwho',
    {},
    face_el(c, id, big_size(), { mood: said === 'no' ? 'cross' : said ? 'warm' : mood }),
    h('div.kmood', {}, WORDS[mood]),
    h('div.row.kline', { 'data-n': 'king-gifts', 'data-tip': [...K.good.map((t) => '+ ' + t), ...K.bad.map((t) => '\u2212 ' + t)].join('\n') }, ic('book', 18), h('span', {}, 'Strengths and weaknesses')),
  );
  // what he says, thinks, wants
  const secret = secrets_of(c, id).find((s) => s.key === 'friends'),
    want = wants_of(c, id),
    foes = foes_of(c, id).filter((o) => o !== 'you'),
    friends = friends_of(c, id).filter((o) => o !== 'you');
  const mid = h(
    'div.col.kmid',
    {},
    h('div.row', {}, h('h2.grow', {}, `${l.leader?.title ? l.leader.title + ' ' : ''}${l.name}`), shield(id, 30)),
    h('div.it.kland', {}, `${K.name}, ${K.land}`),
    h('div.kbubble', { 'data-n': 'king-words' }, `\u201c${words_of(c, id, said)}\u201d`),
    h(
      'div.row.kthinks',
      {},
      h('b.grow', {}, `What ${he(c, id)} thinks of you: ${feel_word(feel).toLowerCase()}${allies(c, 'you').includes(id) ? ', but your ally' : ''}`),
      why.length > 3
        ? btn(tab.all ? 'Fewer reasons' : `All ${why.length} reasons`, 'parch', { cls: 'sm.kmore', n: 'king-reasons' }, () => {
            tab.all = !tab.all;
            tab.draw(true);
          })
        : null,
      h('b.kfeel', { style: `color:${feel < 0 ? RED : GREEN}` }, plus(feel)),
    ),
    feel_bar(feel),
    h(
      'div',
      { 'data-n': 'king-why' },
      reason_rows(tab.all ? why : why.slice(0, 3)),
      why.length ? null : h('div.it', {}, 'You have done nothing yet, good or bad.'),
    ),
    want.length ? h('h3', {}, `What ${he(c, id)} wants`) : null,
    want.map((w) =>
      h('div.row.kline', { 'data-tip': w.spy ? 'Your spy reads the letters there' : undefined }, ic(w.icon, 18), h('span', {}, w.text)),
    ),
  );
  // you and him
  const net = Math.floor(net_of(c, 'you', id)),
    fair = !Wars.at_war(c, 'you', id) && Wars.war_reason ? Wars.war_reason(c, 'you', id) : undefined;
  const right = h(
    'div.col.kright',
    {},
    h('h3', {}, 'Between you'),
    between(c, id).map((b) =>
      h(
        'div.row.kline' + (b.bad ? '.kbad' : ''),
        {},
        ic(b.icon, 18),
        h('span.grow', {}, b.text),
        b.end
          ? btn('End', 'parch', { cls: 'sm.kend', n: 'king-end-' + b.end, tip: 'See first what it costs' }, () =>
              tab.go('talk', { id, kind: 'end', x: b.end }),
            )
          : null,
      ),
    ),
    fair !== undefined
      ? h(
          'div.it.ksmall',
          {},
          fair
            ? `You have a fair reason to attack: ${fair.text.charAt(0).toLowerCase() + fair.text.slice(1)}.`
            : 'An attack now would be without a reason, and nobody would trust you.',
        )
      : null,
    sizes(c, id).map((s) =>
      h(
        'div.ksize',
        {},
        h('b', {}, s.name),
        h('div.kbars', {}, h('i', { style: `width:${s.his * 100}%;background:${K.look.hex[0]}` }), h('i.you', { style: `width:${s.you * 100}%` })),
        h('span', {}, s.text),
      ),
    ),
    h(
      'div.row.kline',
      { 'data-tip': 'What a promise is worth, 0 to 100. Broken promises lower it.' },
      ic('book', 18),
      h('span', {}, `Your word ${Math.round(faith_of(c, 'you'))} of 100, ${his(c, id)} word ${Math.round(faith_of(c, id))}`),
    ),
    h(
      'div.row.kline',
      {},
      ic('scout', 18),
      h('span.grow', {}, net ? `Your friends in secret there: ${net} of 100` : 'You have no eyes there'),
      btn('Spies', 'parch', { cls: 'sm', n: 'king-spies' }, () => tab.go('spies', { id })),
    ),
    ...bomb_lines(c, id),
    bomb_way(tab),
    foes.length || friends.length
      ? h('div.row.wrap.kties', {}, ...ties('At war with', foes), ...ties('Friends with', friends))
      : secret
        ? h('div.kline', {}, secret.text)
        : null,
    h('h3', {}, `What ${he(c, id)} is like`),
    h(
      'div.kheart.it',
      {},
      heart(c, id).map((t) => h('div', {}, t)),
    ),
  );
  const foot = gives ? kneel(tab, id) : letter ? letter_box(tab, id, letter) : talk_row(tab, id);
  return h('div.sheet.kcard.col', { 'data-n': 'king-' + id }, h('div.kcols', {}, left, mid, right), foot);
}
function stranger() {
  return h(
    'div.sheet.kcard.kgone',
    {},
    h('span.kface.kdark', { style: `width:${big_size()}px;height:${big_size()}px` }, '?'),
    h('div.col', {}, h('h2', {}, 'Not met yet'), h('div', {}, 'A scout, a trader or a ship finds the way. Then you can talk.')),
  );
}
// at most four things to say, each with the answer he would give
function talk_row(tab, id) {
  const { c } = tab,
    left = waits(c, id);
  return h(
    'div.col.ktalk',
    {},
    left
      ? h(
          'div.it',
          {},
          `Your rider is on the road. ${Cap(he(c, id))} hears you again in ${n_many(left, 'second')}. These are the answers ${he(c, id)} would give.`,
        )
      : null,
    h(
      'div.kacts',
      {},
      first_talks(c, id).map((kind) => {
        const d = first_offer(c, id, kind),
          a = answer(c, id, d),
          b = btn('', kind === 'peace' ? 'brass' : 'parch', { cls: 'kact', n: `talk-${kind}`, tip: DEALS[kind].line }, () =>
            tab.go('talk', { id, kind }),
          );
        b.append(
          ic(ICON[kind], 22),
          h(
            'span.col',
            {},
            h('b', {}, DEALS[kind].name),
            h(
              'small',
              { style: `color:${a.yes ? GREEN : RED}` },
              kind === 'gift'
                ? `From ${gift_least(c, id)} gold`
                : (KINGDOMS[d.x] ? `${kind === 'secret' ? 'About' : 'Against'} ${KINGDOMS[d.x].name}: ` : '') + short_answer(a),
            ),
          ),
        );
        return b;
      }),
      btn('More to say', 'brass', { cls: 'kact', n: 'talk-more' }, () => tab.go('talk', { id, kind: '' })),
    ),
    house_row(tab, id),
    threat_row(tab, id),
  );
}
// The great bomb between you: how many each has, and the year without a sun. Nothing is said before anybody has heard of such a thing
export function bomb_words(c, id) {
  const V = c.nuke ? nuke_view(c) : null,
    n = V?.kings.find((k) => k.id === id)?.n || 0;
  if (!V || (!V.late && !V.open && !n && !V.have && !V.grey && !V.hated && !V.low)) return [];
  const L = [`Great bombs: ${he(c, id)} ${n ? `has ${n}` : 'has none that you know of'}, you have ${V.have || 'none'}${V.making ? ', and one is being made' : ''}`];
  if (V.grey) L.push(`The gray year: ${in_days(Math.ceil(V.grey / DAY))} more without sun, poor harvests`);
  if (V.hated) L.push(`You used the great bomb: ${in_days(Math.ceil(V.hated / DAY))} more without peace or trade`);
  if (V.low) L.push(`Your people: ${in_days(Math.ceil(V.low / DAY))} more with a low mood, soldiers who go home, slow recruits and restless conquests`);
  return L;
}
// what you can do about having none: turn the valley, build the silo, make one. The way is the same in every game
function bomb_way(tab) {
  const { c } = tab,
    V = c.nuke ? nuke_view(c) : null;
  if (!V?.late || V.making || V.have >= V.most) return null;
  const row = (t, s, off, go) => {
    const b = btn('', 'parch', { cls: 'kact', off, n: 'king-bomb-way' }, go);
    b.append(ic('hammer', 20), h('span.col', {}, h('b', {}, t), h('small', {}, s)));
    return h('div.kacts', {}, b);
  };
  if (!V.open) {
    const P = V.turn;
    return row(V.study ? 'Your scholars work on the great bomb' : 'Learn how to make one', P.ok ? `${num(P.cost.gold)} gold. ${P.why}` : P.why, !P.ok, () => {
      tab.k.act({ do: 'nuke', what: 'open' });
      tab.draw(true);
    });
  }
  if (!V.from)
    return row('Build a missile silo', 'A great bomb needs a silo or an airfield', false, () => {
      tab.ui.closeMenu();
      tab.ui.hud.follow('build:silo');
    });
  return row('Make a great bomb', V.ok ? `${num(V.cost.gold)} gold and ${V.cost.uranium} uranium. ${V.why}` : V.why, !V.ok, () => {
    tab.k.act({ do: 'nuke', what: 'build', from: V.from });
    tab.draw(true);
  });
}
const num = (n) => Math.round(n).toLocaleString('en-US');
const bomb_lines = (c, id) => bomb_words(c, id).map((t, i) => h('div.row.kline' + (i ? '.kbad' : ''), { 'data-n': 'king-bomb-' + i }, ic(i ? 'winter' : 'skull', 18), h('span', {}, t)));
// Only who has one can say it. The answer he would give stands on the button, as with every other deal
function threat_row(tab, id) {
  const { c } = tab;
  if (!c.nuke || !nuke_view(c).have) return null;
  const gold = Math.round(5 * cost(c, id)),
    row = (kind, t, more) => {
      const cmd = { do: 'nuke', what: 'threat', to: id, kind, ...more },
        p = c.preview(cmd),
        b = btn('', 'red', { cls: 'kact', off: !p.ok, n: 'threat-' + kind, tip: p.ok ? p.why : undefined }, () => {
          const r = tab.k.act(cmd);
          if (r.ok) tab.said[id] = r.yes ? 'yes' : 'no';
          tab.draw(true);
        });
      b.append(ic('skull', 22), h('span.col', {}, h('b', {}, t), h('small', {}, p.ok ? `${p.yes ? 'He would bow' : 'He would refuse'}. It costs you trust either way`.replace(/^He/, Cap(he(c, id))) : p.why)));
      return b;
    };
  return h('div.kacts', { 'data-n': 'king-threat' }, row('truce', 'Threaten: leave us in peace'), row('tribute', `Threaten: ${gold} gold a day`, { want: { gold, goods: {} } }));
}
// the powers of your house that would work on him now
function house_row(tab, id) {
  const L = boon_king(tab.c, id);
  if (!L.length) return null;
  return h(
    'div.kacts',
    {},
    L.map((p) => {
      const b = btn('', 'parch', { cls: 'kact', n: p.n, tip: p.s }, () => {
        tab.send(p.cmd);
        tab.draw(true);
      });
      b.append(ic(p.ic, 22), h('span.col', {}, h('b', {}, p.t), h('small', {}, p.s)));
      return b;
    }),
  );
}
export const ICON = {
  gift: 'gift',
  truce: 'dove',
  peace: 'dove',
  trade: 'market',
  pass: 'gate',
  defend: 'shield',
  ally: 'army',
  join_war: 'swords',
  marriage: 'heart',
  claim: 'crownlord',
  goods: 'cart',
  tribute: 'coinbag',
  embargo: 'cart',
  league: 'banner',
  leave_league: 'split',
  secret: 'scout',
  sorry: 'back',
  end: 'cross',
  shut: 'cart',
  open: 'cart',
  toll: 'gold',
};
// a letter of his that waits for your answer
function letter_box(tab, id, q) {
  const { c, k } = tab;
  return h(
    'div.col.kletter',
    { 'data-n': 'king-letter' },
    h('b', {}, q.text),
    h(
      'div.kacts',
      {},
      q.options.map((o, i) => {
        const p = c.preview({ do: 'answer', ask: q.id, pick: o.id }),
          b = btn('', i ? 'parch' : 'brass', { cls: 'kact', off: !p.ok, n: 'letter-' + (o.id || i) }, () => {
            const r = tab.send({ do: 'answer', ask: q.id, pick: o.id });
            if (r.ok) tab.said[id] = o.id === 'yes' || o.id === 'gift' ? o.id : '';
            tab.draw(true);
          });
        b.append(h('span.col', {}, h('b', {}, o.text), o.help || p.why ? h('small', {}, p.ok ? o.help : p.why) : null));
        return b;
      }),
    ),
  );
}
// he has given up: what shall become of him?
function kneel(tab, id) {
  const { c } = tab,
    P = Wars.PICKS || {};
  return h(
    'div.col.kletter',
    { 'data-n': 'king-kneels' },
    h('b', {}, `${king(c, id).name} gives up. What should become of ${him(c, id)}?`),
    h(
      'div.kacts',
      {},
      Object.keys(P).map((pick) => {
        const p = c.preview({ do: 'yield', to: id, pick }),
          b = btn('', pick === 'end' ? 'red' : pick === 'oath' ? 'brass' : 'parch', { cls: 'kact', off: !p.ok, n: 'yield-' + pick }, () => {
            tab.send({ do: 'yield', to: id, pick });
            tab.draw(true);
          });
        b.append(h('span.col', {}, h('b', {}, P[pick].name), h('small', {}, p.ok ? P[pick].help : p.why)));
        return b;
      }),
      btn('Fight on', 'parch', { cls: 'kact', n: 'yield-no' }, () => {
        tab.send({ do: 'yield', to: id, pick: 'no' });
        tab.draw(true);
      }),
    ),
  );
}
