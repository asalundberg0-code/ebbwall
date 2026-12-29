// The gate: nobody of the council touches what is yours, and nobody of them does a thing twice, too much, or without a reason.
// docs/FULL.md 6.2 and docs/full/power.md 11.6. Two locks, one behind the other:
//   1. barred(c, cmd)  inside c.do itself (campaign.js), for every order marked hand:'council'. It asks only: is this row ticked, is this army theirs?
//      No thinker, new or old, comes past it.
//   2. may_act / act_for   the numbers of LIMIT: the one door a member uses. act_for does it, asks you, or refuses, by the tick of the row.
// A tick hands a job over as it stands. What you touch afterwards is yours again: workers, taxes and meals for LIMIT.held, walls and armies until you tick again
// ({do:'row', job:'war', army} gives one army back). An attack you ordered (cmd.op) moves the armies of that attack and nothing else.
// K.gate = { built, last, step, tries, own, men }, K.no = how often each reason stopped somebody.
import { Defs } from '../defs.js';
import { count } from '../city.js';
import { flow_all, sums } from '../explain.js';
import { moved } from '../work.js';
import { joined } from '../realm.js';
import { helps, soldiers_pay } from '../worth.js';
import { by_hand, log } from '../council.js';
import { mode_of, job_of, aim_of, when_ticked } from './jobs.js';
import { propose, small_matter } from './props.js';
import { purse } from '../seat.js';
import { taken_by_hand, may_move, has_moved } from '../power/ops.js';

const DAY = Defs.CITY.day;
export const LIMIT = {
  worth: 0.1, // an act takes away at least this part of the trouble it is for
  hands: 40, // people for each building under way
  works: 4, // buildings under way in one city, never more
  busy: 60, // so long a new building counts as under way
  staffed: 0.6,
  again: 240, // seconds before one more of the same kind
  same: 2, // of one kind in one city in one day
  food_days: 5, // homes: food for ten more people for so long
  free: 0.05, // homes: only when fewer than this part stand empty
  pay_days: 2,
  keep: 50, // what stays in the stores if you set nothing (K.keep)
  jobs: 60, // seconds between two places whose workers are changed
  held: 3 * DAY, // what you set by hand stays so long
  undo: 6 * DAY, // nobody takes down what a member built
  fail: [240, 720, 2160], // the same thing after it failed once, twice, three times. After the third it is a question to you
};
const mem = (c) => (c.council.gate ||= { built: [], last: {}, step: {}, tries: {}, own: {}, men: {} });
const look = (c) => c.council?.gate || { built: [], last: {}, step: {}, tries: {}, own: {}, men: {} };
const TAKES_MEN = (cmd) => cmd.do === 'army' || (cmd.do === 'raise' && cmd.n < 0);
const men_in = (cmd) => (cmd.do === 'raise' ? Math.abs(cmd.n ?? 1) : count(cmd.units || {}));
const STARTS = new Set(['storm', 'surround', 'raid', 'siege', 'land', 'bombard', 'blockade', 'air', 'op_plan', 'op_go']);
const OP_MAY = new Set(
  'raise jobs army march camp home storm surround raid split join engine hero gear refit siege plan scout dig cart fleet load unload blockade land bombard air'.split(
    ' ',
  ),
);
const WALLWORK = new Set(['build', 'upgrade', 'upgrade_all', 'move_upgrade', 'cancel_upgrade']);
const place_of = (c, cmd) =>
  cmd.place || (typeof cmd.from === 'string' && cmd.do !== 'buy_key' && cmd.from) || (cmd.id && c.land.pieces.get(cmd.id)?.place) || ''; // the seller of a key good is no place of yours
const my_op = (c, id) => (id ? c.ops?.find((o) => o.id === id && o.by === 'you' && o.hand !== 'council' && !o.result) : null);
const in_my_op = (c, army) => !!c.ops?.some((o) => o.by === 'you' && o.hand !== 'council' && !o.result && o.armies?.includes(army));
// whose is this army: 'you' until a tick or a member's own order made it 'war' or 'guard'
export const army_of = (c, id) => look(c).own[id] || 'you';

// ---------------------------------------------------------------- the first lock
// '' = go on, else the sentence why not. Only for orders of the council; yours and those of kings never come here.
export function barred(c, cmd) {
  const J = job_of(c, cmd);
  if (!J.length || (cmd.job && !J.includes(cmd.job))) return stop(c, 'never', 'That is for you to decide.');
  if (cmd.prop && c._yes === cmd.prop) return ''; // you said yes to exactly this
  const op = my_op(c, cmd.op);
  if (op && !may_move(op, cmd)) return stop(c, 'mine', 'That was not in the plan you approved.');
  if (op && OP_MAY.has(cmd.do) && (!cmd.army || op.armies?.includes(cmd.army)) && (cmd.do !== 'join' || op.armies?.includes(cmd.to))) return '';
  // a house, or taking one down, only comes through act_for below: there its numbers were asked. So nobody can fill a city with markets.
  if (cmd.do === 'build' && cmd.cmd?.do !== 'mend' && c._gate !== cmd) return stop(c, 'door', 'Nobody has checked whether that is needed.');
  const place = place_of(c, cmd),
    may = (j) => mode_of(c, j, place) === 'do' || (c._small === cmd && mode_of(c, j, place) === 'ask');
  // who does not say which of two he is needs both
  if (!(cmd.job ? may(cmd.job) : J.every(may))) return stop(c, 'mine', 'You do this yourself.');
  const job = cmd.job || J[0];
  for (const id of [cmd.army, cmd.do === 'join' ? cmd.to : 0])
    if (id && (army_of(c, id) !== job || in_my_op(c, id))) return stop(c, 'army', 'You lead this army yourself.');
  if (job === 'war') {
    if (STARTS.has(cmd.do) && aim_of(c, 'war') === 'yours') return stop(c, 'plans', 'The general waits for your plan.');
    if (TAKES_MEN(cmd) && mode_of(c, 'guard', place) === 'me' && men_in(cmd) > (look(c).men[place] || 0))
      return stop(c, 'guards', 'You placed these guards yourself.');
  }
  return '';
}
function stop(c, key, why) {
  const N = (c.council.no ||= {});
  N[key] = (N[key] || 0) + 1;
  return why;
}
// Runs a thinker of the council: every order he gives is marked, whether he says so or not.
export function by_council(c, fn) {
  const was = c._theirs;
  c._theirs = true;
  try {
    return fn(c);
  } finally {
    c._theirs = was;
  }
}
// ---- what an order that was carried out leaves behind (called by c.do)
export function done_by_you(c, cmd, out) {
  if (!c.council || cmd.do === 'row' || cmd.do === 'prop') return;
  by_hand(c, cmd);
  taken_by_hand(c, cmd);
  const G = c.council.gate;
  if (!G) return;
  for (const id of [cmd.army, cmd.do === 'join' ? cmd.to : 0, out.id]) if (id) delete G.own[id];
}
export function done_by_them(c, cmd, out) {
  has_moved(c, cmd);
  const G = mem(c),
    job = cmd.job || job_of(c, cmd)[0],
    place = place_of(c, cmd),
    x = cmd.cmd || {};
  if ((cmd.do === 'army' || cmd.do === 'split') && out.id && !my_op(c, cmd.op)) G.own[out.id] = job;
  // recruits for an attack of yours are yours, not his
  if (job === 'war' && !my_op(c, cmd.op) && (cmd.do === 'raise' || cmd.do === 'army')) {
    const n = (G.men[place] || 0) + (cmd.do === 'raise' ? (cmd.n ?? 1) : -men_in(cmd));
    if (n > 0) G.men[place] = n;
    else delete G.men[place];
  }
  if (cmd.do === 'build' && x.do === 'house') {
    const q = newest(c, place, x.kind);
    G.built.push({ t: c.t, place, kind: x.kind, id: q });
    G.built = G.built.slice(-200);
  }
  if (cmd.do === 'jobs') G.last.jobs = { t: c.t, place };
  if (cmd.do === 'tax' || cmd.do === 'rations') G.step[`${cmd.do}:${place}`] = c.t;
}
function newest(c, place, kind) {
  let id = 0;
  for (const q of c.land.of_place(place)) if (q.kind === 'house' && q.sub === kind && !q.dead && q.id > id) id = q.id;
  return id;
}

// ---------------------------------------------------------------- a tick changed
when_ticked((c, job, mode, place) => {
  const K = c.council,
    G = mem(c),
    drop = (re) => {
      for (const k in K.hold || {}) if (re.test(k) && (!place || k.split(':')[1] === place)) delete K.hold[k];
    };
  if (mode === 'army') {
    G.own[place] = 'war';
    return;
  }
  K.props = (K.props || []).filter((p) => p.job !== job || (place && p.place !== place) || (mode === 'ask' && !p.fail));
  if (mode === 'me') {
    if (job === 'war') G.men = {};
    if (job === 'war' || (job === 'guard' && !place)) {
      for (const id in G.own) if (G.own[id] === job) delete G.own[id];
      for (const id in K.armies || {}) if ((K.armies[id].job === 'move') === (job === 'guard')) delete K.armies[id];
    }
    return;
  }
  if (mode !== 'do') return;
  // handed over as it stands
  if (job === 'food') drop(/^(jobs|rations):/);
  if (job === 'gold') drop(/^tax:/);
  if (job === 'guard') drop(/^walls:/);
  if (job === 'war') for (const a of c.armies.values()) if (a.owner === 'you' && !in_my_op(c, a.id) && !G.own[a.id]) G.own[a.id] = 'war';
});
// once a second: what is gone is forgotten
export function gate_step(c) {
  const G = c.council?.gate;
  if (!G) return;
  for (const id in G.own) if (!c.armies.has(+id)) delete G.own[id];
  for (const p in G.men) {
    const pl = c.places.get(p);
    if (pl?.owner !== 'you') delete G.men[p];
    else G.men[p] = Math.min(G.men[p], count(pl.garrison) + pl.queue.reduce((n, j) => n + j.n, 0)); // the fallen are nobody's
  }
  for (const k in G.step) if (c.t - G.step[k] > DAY) delete G.step[k];
  for (const k in G.tries) if (c.t - G.tries[k].t > LIMIT.fail[2] * 3) delete G.tries[k];
}

// ---------------------------------------------------------------- the second lock: the numbers
export function key_for(cmd) {
  const x = cmd.cmd || {};
  return [cmd.do, cmd.place || cmd.army || cmd.to || '', x.kind || x.do || cmd.trade || cmd.kind || cmd.good || cmd.what || cmd.id || ''].join(':');
}
const worth_of = (why) => why && (why.id || why.aim || why.order || why.op);
// why = { id: a row of problems.js | aim | order: what you told them | op, text, bad, gain: the part of the trouble it takes away 0..1, cause, key }
// act = the order itself. -> { ok, why, code, cost, ask: true if it should be a question to you instead }
export function may_act(c, job, place, act, why = null) {
  const G = look(c),
    K = c.council,
    no = (code, text, more) => ({ ok: false, code, why: text, ...more });
  if (!K) return no('none', 'There is no council yet.');
  if (!job_of(c, act).includes(job)) return no('never', 'That is not their job.');
  place ||= place_of(c, act);
  if (mode_of(c, job, place) === 'me') return no('mine', 'You do this yourself.');
  if (!worth_of(why)) return no('reason', 'There is no reason for it.');
  if (why.gain !== undefined && !(why.gain >= LIMIT.worth)) return no('little', 'It would hardly help.');
  const pl = c.places.get(place),
    x = act.cmd || {},
    hold = (k) => K.hold?.[k],
    held = (k) => hold(k) && !hold(k).old && c.t - hold(k).t < LIMIT.held;
  if (act.do === 'jobs') {
    if (held(`jobs:${place}:${act.trade}`)) return no('held', 'You set these workers yourself.');
    // nor may his order take the hands away again that you sent somewhere: only hunger goes before your word
    if (act.n > 0 && pl && !(pl.hungry > 0.05)) {
      const mine = pl.jobs.filter((j) => j.n > 0 && held(`jobs:${place}:${j.id}`)),
        j = pl.jobs.find((x) => x.id === act.trade);
      if (mine.length && j) {
        const then = sums(c, pl, undefined, moved(c, pl, j, act.n)).jobs;
        if (mine.some((x) => (then.find((y) => y.id === x.id)?.n || 0) < x.n)) return no('held', 'That would take away the workers you sent.');
      }
    }
    if (G.last.jobs && G.last.jobs.place !== place && c.t - G.last.jobs.t < LIMIT.jobs) return no('hands', 'Workers were just moved elsewhere.');
  }
  if (act.do === 'tax' || act.do === 'rations') {
    if (held(`${act.do}:${place}`)) return no('held', `You set the ${act.do === 'tax' ? 'taxes' : 'meals'} here yourself.`);
    if (c.t - (G.step[`${act.do}:${place}`] ?? -DAY) < DAY) return no('step', 'One step a day is enough.');
    if (Math.abs(act.level - (act.do === 'tax' ? pl?.tax : (pl?.rations ?? 1))) > 1) return no('step', 'Only one step at a time.');
  }
  if (job === 'guard' && hold(`walls:${place}`) && WALLWORK.has(act.do)) return no('held', 'You look after the walls here yourself.');
  if (act.do === 'build') {
    if (x.do === 'sell') {
      for (const id of x.ids || [x.id]) {
        const b = G.built.find((q) => q.id === id && q.place === place);
        if (!b) return no('undo', 'Only you can tear buildings down.');
        if (c.t - b.t < LIMIT.undo) return no('undo', 'It was built only days ago.');
      }
    }
    if (x.do === 'house' && pl) {
      const r = house(c, G, pl, x.kind, no);
      if (r) return r;
    }
  }
  const key = why.key || key_for(act),
    F = G.tries[key];
  if (F) {
    const n = Math.min(F.n, LIMIT.fail.length);
    if (F.n >= LIMIT.fail.length) return no('failed', F.why || 'It failed three times.', { ask: true, fail: F.why });
    if (c.t - F.t < LIMIT.fail[n - 1]) return no('failed', F.why || 'It has just failed.');
  }
  const r = c.preview(act);
  if (!r.ok) return no('cannot', r.why || 'It cannot be done.');
  const short = money(c, pl || c.places.get(c.play?.seat || 'home'), act, r.cost || {}, why);
  if (short) return no('money', short, { cost: r.cost });
  if (act.do === 'district' && act.turn) return no('tear', 'Something would be pulled down for it.', { ask: true, cost: r.cost });
  return { ok: true, why: '', code: '', cost: r.cost || {} };
}
// would the numbers let one more of this kind stand here? null = yes. Cheap: a thinker asks before he looks for a site
export const may_house = (c, pl, kind) => house(c, look(c), pl, kind, (code, why) => ({ ok: false, code, why }));
function house(c, G, pl, kind, no) {
  const B = G.built.filter((b) => b.place === pl.id),
    going = B.filter((b) => c.t - b.t < LIMIT.busy).length + (pl.upgrades?.length || 0),
    most = Math.min(LIMIT.works, Math.ceil(Math.max(1, pl.people) / LIMIT.hands)),
    same = B.filter((b) => b.kind === kind),
    last = same.at(-1);
  if (going >= most) return no('works', `${going} ${going === 1 ? 'work is' : 'works are'} under way in ${pl.name}. That is enough.`);
  if (kind === 'house') {
    const room = pl.room || 0,
      food = pl.store.food + Math.min(0, joined(c, pl) ? flow_all(c).food : pl.flow?.food || 0) * LIMIT.food_days;
    if (room - pl.people > room * LIMIT.free) return no('empty', 'Homes stand empty.');
    if (food < 10 * LIMIT.food_days) return no('food', 'There is no food for more people.');
  } else {
    if (last) {
      if (c.t - last.t < LIMIT.again) return no('again', 'The last one has just been built.');
      const j = pl.jobs?.find((q) => q.id === kind);
      if (j?.max && j.n / j.max < LIMIT.staffed) return no('staff', 'Nobody works in the last one yet.');
    }
    if (same.filter((b) => c.t - b.t < DAY).length >= LIMIT.same) return no('same', 'Two of a kind in a day are enough.');
  }
  const h = helps(c, pl, kind);
  return h.ok ? null : no('use', h.why);
}
// What must stay: two days' pay, what you set, and what a running attack waits for. '' = enough
export const reserve_of = (c, why = null) => {
  const K = c.council,
    keep = K?.keep ?? LIMIT.keep,
    R = { gold: Math.max(keep, LIMIT.pay_days * soldiers_pay(c).all), wood: keep, stone: keep };
  for (const id in K?.need || {}) if (String(why?.op) !== id) for (const g in K.need[id]) R[g] = (R[g] || 0) + K.need[id][g];
  return R;
};
function money(c, pl, act, cost, why) {
  const R = reserve_of(c, why),
    pays = { ...cost };
  if (act.do === 'trade' && act.n < 0) {
    delete pays.gold;
    pays[act.good] = -act.n;
  }
  for (const k in pays)
    // saltpetre and steel do not lie in the store of a place: the preview has looked at them already
    if (pays[k] > 0 && k in pl.store) {
      const left = (pl.store[k] || 0) - pays[k];
      if (left < 0) return `${Math.ceil(-left)} more ${k} needed.`;
      if (left < (R[k] || 0)) return `${Math.ceil(R[k] - left)} more ${k} needed, so that ${Math.round(R[k])} stay in the storehouse.`;
    }
  return '';
}

// ---------------------------------------------------------------- the one door
// A member wants to do something. say = the line in his record ("Built a farm"). -> { ok, did, asked: id of the question, why, code }
export function act_for(c, job, act, why = {}) {
  const place = place_of(c, act),
    r = may_act(c, job, place, act, why),
    key = why.key || key_for(act);
  if (!r.ok) {
    stop(c, r.code, r.why);
    return r.ask ? { ...r, ...ask(c, job, act, why, key, r) } : r;
  }
  const small = mode_of(c, job, place) === 'ask' && too_small(c, act, r.cost);
  if (mode_of(c, job, place) === 'ask' && !small) return { ok: false, code: 'ask', why: 'You were asked.', cost: r.cost, ...ask(c, job, act, why, key, r) };
  const L = c.land._edits,
    n = L.length,
    last = L.at(-1),
    out = through(c, { ...act, hand: 'council', job }, small);
  if (!out.ok) {
    act_failed(c, key, out.why);
    return { ...out, code: 'failed' };
  }
  if (act.do === 'build' && (L.length > n || L.at(-1) !== last)) L.pop(); // "Undo" takes back what you did, not what they did
  if (!c.council.gate?.tries[key]?.late) tried_well(c, key); // what went wrong afterwards is only forgotten when it once goes well
  log(c, job, why.say || why.text || 'Gave an order', out.cost, place);
  Object.assign(c.council.log.at(-1), why.text && { why: why.text });
  return { ...out, did: true };
}
// "Ask me" is for a ruler: a building that takes no more than a twentieth of what lies in the storehouse, or costs less than a fiftieth of your gold, is simply built, and stands in their book
const SMALL_WORKS = new Set(['build', 'upgrade']);
export function too_small(c, act, cost) {
  const L = Object.keys(cost || {}).filter((k) => cost[k] > 0);
  if (!SMALL_WORKS.has(act.do) || act.cmd?.do === 'sell' || !L.length) return false;
  const have = purse(c);
  return L.every((k) => k in have && cost[k] <= have[k] / 20) || small_matter(c, { cost });
}
// the lock in c.do lets a building pass only while this door is open for exactly this order
function through(c, cmd, small = false) {
  c._gate = cmd;
  if (small) c._small = cmd;
  try {
    return c.do(cmd);
  } finally {
    c._gate = null;
    c._small = null;
  }
}
export const ask_of = (r) => (r?.takes ? ` for ${r.takes}` : '');
// -> { asked: id } or { asked: 0, why, code: 'later' }: nobody was asked, and it says so
function ask(c, job, act, why, key, r) {
  if (act.do === 'answer') return { asked: 0 }; // the letter itself lies on your table: nobody asks you what you will answer
  let cost = r.cost;
  if (!cost) {
    const look = c.preview(act); // it failed three times: is it possible at all now?
    if (!look.ok) return { asked: 0 };
    cost = look.cost;
  }
  const tell = {},
    p = {
      job,
      cmd: act,
      cost,
      key,
      text: (why.ask || why.say || why.text) + ask_of(r.takes ? r : c.preview(act)), // what is paid little by little has no cost to show
      why: [why.text, r.fail].filter(Boolean),
      gain: why.benefit,
      bad: why.bad,
      other: why.other,
      like: why.like,
      fail: !!r.ask,
    },
    asked = propose(c, p, tell);
  return asked ? { asked } : { asked, ...(tell.why && { why: tell.why, code: 'later' }) };
}
// Something a member did went wrong, or came to a bad end later: the same thing waits longer each time, then you are asked.
export function act_failed(c, key, why = '', late = false) {
  const T = mem(c).tries,
    F = (T[key] ||= { n: 0, t: 0, why: '' });
  F.n++;
  F.t = c.t;
  F.why = why || F.why;
  if (late) F.late = 1;
  return F.n;
}
export const tried_well = (c, key) => void delete c.council?.gate?.tries[key];
