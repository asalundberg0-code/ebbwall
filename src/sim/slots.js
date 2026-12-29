// When everything of the full game runs, who hears what happened, and whose turn it is. Contract: docs/FULL.md 4.7, 6.1, 7, 8.
// Nothing is imported here on purpose: every module may call on_slot() and on_event() while it is being loaded.

// k: the step of the twenty. A row with `turn` runs one of its names at a time. every/off: only in seconds s with s % every === off.
// each: 'siege' = once for every place under siege, called as fn(c, pl, dt). All others are called as fn(c, dt); dt = seconds since its last turn.
// `play_second` (slot 8) and `world_step` (slot 19) are the rows with `turn` there, not names of their own.
export const SLOT_TABLE = [
  { k: 0, turn: ['exile_step', 'ship_step'] },
  { k: 2, turn: ['realm_step'] },
  { k: 8, turn: ['opening_step'] }, // every second: it answers what the player does
  { k: 8, turn: ['lesson_step'] },
  { k: 8, turn: ['aims_step', 'decide_step', 'heirs_step', 'crisis_step', 'bet_step', 'trophy_step'] },
  { k: 9, turn: ['fog_see'] },
  { k: 10, turn: ['brain_step'] },
  { k: 11, turn: ['war_step'] },
  { k: 11, turn: ['race_step'] },
  { k: 12, turn: ['siege_step', 'fleet_step', 'air_step', 'intel_step', 'fame_step'], each: { siege_step: 'siege' } },
  { k: 13, turn: ['boon_step'], every: 4, off: 2 },
  { k: 13, turn: ['nuke_step'], every: 4, off: 0 },
  { k: 13, turn: ['sight_step'], every: 4, off: 1 },
  { k: 13, turn: ['march_step'], every: 4, off: 3 }, // war.js: an army you sent at a place, and the chance has fallen on the way
  { k: 15, turn: ['props_step'] },
  { k: 18, turn: ['ops_step'], every: 2, off: 1 },
  { k: 18, turn: ['pace_step', 'spy_step', 'nemesis_step'], every: 2, off: 0 },
  {
    k: 19,
    turn: ['sky_step', 'danger_step', 'way_step', 'district_step', 'key_step', 'powder_step', 'project_step', 'camp_step', 'age_houses', 'ice_step', 'sums_step'],
  },
];
export const EVENT_ORDER = ['relations', 'brain', 'wars', 'ops', 'nemesis', 'pace', 'council', 'crisis', 'trophies', 'book', 'news'];

const ROWS = Array.from({ length: 20 }, (_, k) => SLOT_TABLE.filter((r) => r.k === k)),
  NAMES = new Set(SLOT_TABLE.flatMap((r) => r.turn)),
  STEPS = new Map(),
  HEAR = new Map();
export const steps_of = () => new Map(STEPS); // for tests: what is registered
export const hearers_of = () => new Map(HEAR);

export function on_slot(name, fn) {
  if (!NAMES.has(name)) throw new Error(`on_slot: ${name} is not in SLOT_TABLE`);
  if (typeof fn !== 'function') throw new Error(`on_slot: ${name} is no function`);
  if (STEPS.has(name)) throw new Error(`on_slot: ${name} is there already`);
  STEPS.set(name, fn);
}
export function on_event(name, fn) {
  if (!EVENT_ORDER.includes(name)) throw new Error(`on_event: ${name} is not in EVENT_ORDER`);
  if (typeof fn !== 'function') throw new Error(`on_event: ${name} is no function`);
  if (HEAR.has(name)) throw new Error(`on_event: ${name} is there already`);
  HEAR.set(name, fn);
}

// Everything registered for slot k in this second. c._ran counts for the tests and is not saved.
export function run_slot(c, k) {
  const s = Math.floor(c.n / 20);
  for (const r of ROWS[k]) {
    const every = r.every || 1;
    if (s % every !== (r.off || 0)) continue;
    const name = r.turn[Math.floor(s / every) % r.turn.length],
      fn = STEPS.get(name),
      dt = every * r.turn.length;
    if (!fn) continue;
    const ran = (c._ran ||= {});
    ran[name] = (ran[name] || 0) + 1;
    if (r.each?.[name] === 'siege') {
      for (const pl of c._list()) if (pl.siege) fn(c, pl, dt);
    } else fn(c, dt);
  }
}

// e = {kind, by, to, place, n, x}. What a hearer sets off in turn is handed on after this one, so that all hear things in the order they happened.
export function power_event(c, e) {
  if (!c.full) return;
  if (c._events) {
    c._events.push(e);
    return;
  }
  const L = (c._events = [e]);
  try {
    for (let i = 0; i < L.length; i++) {
      if (i > 500) throw new Error(`power_event: no end, last ${L[i].kind}`);
      for (const name of EVENT_ORDER) HEAR.get(name)?.(c, L[i]);
    }
  } finally {
    c._events = null;
  }
}

// ---- the sums over the whole land (worldsum.js) for city.js and research.js. They must not import it: it needs them itself, and the loading order would break.
let ask_world = null;
let ask_part = null;
export const world_is = (fn, part) => void ((ask_world = fn), (ask_part = part));
export const world = () => ask_world();
export const part_of = (file) => ask_part(file); // a module by its name in full.js, for those that must not import it while loading
// ---- the council of the full game (council/think.js, council/members.js) for council.js and council_goals.js, for the same reason
const COUNCIL = {}; // { second, seat_all, order, status, title }
export const council_is = (x) => void Object.assign(COUNCIL, x);
export const full_council = () => COUNCIL;

// ---- places in turn, by debt
// Called in every even step. pl.at = up to when a place has been reckoned. Yours are due after 2 s, all others after 8, the longest wait first.
// One of the four seats is for the others when one of them is due: else nobody would come to them once you hold more than 80 places.
const SEATS = 4,
  MINE = 2,
  REST = 8,
  LONG = 8,
  CROWD = 100; // so many of yours cannot be served every 2 s anyway: no waiting for the 2 s, or the first round comes late
export function turn_of(c) {
  const P = c._list(),
    mine = [],
    rest = [];
  let n = 0;
  for (const pl of P) if (pl.owner === 'you') n++;
  const due = n > CROWD ? 0.5 : MINE;
  for (const pl of P) {
    const w = Math.round((c.t - (pl.at || 0)) * 20) / 20,
      own = pl.owner === 'you';
    if (w >= (own ? due : REST)) keep(own ? mine : rest, pl, w);
  }
  const out = rest.length ? [rest.shift()] : [];
  while (out.length < SEATS && mine.length) out.push(mine.shift());
  while (out.length < SEATS && rest.length) out.push(rest.shift());
  for (const o of out) {
    o.dt = Math.min(LONG, o.dt);
    o.pl.at = c.t;
  }
  return out;
}
// the four that wait longest, in order; of two that wait as long the one that stands first in the list
function keep(L, pl, dt) {
  if (L.length === SEATS && L[SEATS - 1].dt >= dt) return;
  let i = L.length;
  while (i > 0 && L[i - 1].dt < dt) i--;
  L.splice(i, 0, { pl, dt });
  if (L.length > SEATS) L.pop();
}

// ---- the player's clock: seconds as a person feels them, at every speed of the game
export const pc = (c) => c.play?.beat?.pc || 0;
export function pc_second(c) {
  const b = c.play?.beat;
  if (b) b.pc = (b.pc || 0) + 1 / (b.tempo || 1);
}
export const SLOTS_ops = {
  weight: { tempo: 0 },
  tempo(c, cmd) {
    if (![1, 2, 4].includes(cmd.to)) return { ok: false, why: 'The speed is 1, 2 or 4.' };
    if (!c.play?.beat) return { ok: false, why: 'There is no clock to set.' };
    return { ok: true, act: () => void (c.play.beat.tempo = cmd.to) };
  },
};

// ---- orders
// All tables `..._ops` as one: { order: fn } and { order: weight }. A name that comes twice is a mistake of ours; the very same function twice is not.
export function join_ops(...tables) {
  const ops = Object.create(null),
    weight = Object.create(null);
  for (const T of tables)
    for (const k of Object.keys(T)) {
      if (k === 'weight' && typeof T[k] === 'object') {
        Object.assign(weight, T[k]);
        continue;
      }
      if (ops[k] && ops[k] !== T[k]) throw new Error(`two orders are called ${k}`);
      ops[k] = T[k];
    }
  return { ops, weight };
}
// How much of a decision today's orders are: 0 none, 1 small, 2 middle, 3 big. New modules say it beside their orders.
export const TODAY = {
  weight: {
    ...{ undo: 0, redo: 0, find: 0, level: 0, cancel_upgrade: 0 },
    ...{
      army: 2,
      storm: 2,
      surround: 2,
      raid: 2,
      research: 2,
      wonder: 2,
      person: 2,
      rule: 2,
      terms: 2,
      raise_child: 2,
      talk: 2,
      answer: 2,
      feast: 2,
    },
    ...{ marry: 3, heir: 3 },
  },
};
// What an order is about, for chose(): ten houses in a row are one thing.
export const key_of = (cmd) => {
  const x = [cmd.what, cmd.kind, cmd.cmd?.do].find((v) => typeof v === 'string' && v);
  return x ? `${cmd.do}:${x}` : cmd.do;
};

// ---- pictures and sounds on the land
// c.shown = { n, at }: 64 entries {i, e, x, y, a, n} written over and over; i = running number. Never saved.
const RING = 64;
export function show(c, e, x, y, a = 0, n = 0) {
  const R = (c.shown ||= { n: 0, at: [] }),
    i = ++R.n,
    o = (R.at[i % RING] ||= {});
  o.i = i;
  o.e = e;
  o.x = x;
  o.y = y;
  o.a = a;
  o.n = n;
}
// fn for everything newer than number i, in order. Returns the newest number: remember it and give it back next time.
export function shown_since(c, i, fn) {
  const R = c.shown;
  if (!R) return 0;
  for (let j = Math.max(i, R.n - RING) + 1; j <= R.n; j++) fn(R.at[j % RING]);
  return R.n;
}

// ---- real battles at once: three. f.seat 1 = the big one, 2 and 3 = the small ones; who finds none waits in c.queue.
// It goes by the order in which they began, never by where you look. Called once a step, before the fights are.
const FIGHTS = 3;
export function seat_fights(c) {
  const Q = (c.queue ||= []);
  if (Q.length) c.queue = Q.filter((id) => c.fights.some((f) => f.id === id));
  let used = 0;
  for (const f of c.fights) if (f.seat) used |= 1 << f.seat;
  for (const f of c.fights) {
    if (f.seat || !(f.far || f.battle)) continue;
    let s = 1;
    while (s <= FIGHTS && used & (1 << s)) s++;
    if (s <= FIGHTS) {
      f.seat = s;
      used |= 1 << s;
      const i = c.queue.indexOf(f.id);
      if (i >= 0) c.queue.splice(i, 1);
    } else {
      if (!c.queue.includes(f.id)) {
        c.queue.push(f.id);
        c.tell('fight', 'They stand and wait for another fight to end.', f.p, '', 1);
      }
      if (f.far) f.far.at++; // as if it began now
    }
  }
}
export const waits_for_seat = (c, f) => !!c.full && c.queue?.length > 0 && c.queue.includes(f.id);
// ---- what fame.js and council/members.js do at the turn of an age (power/turn.js), for the same reason
const TURN = {};
export const turn_is = (x) => void Object.assign(TURN, x);
export const at_turn = () => TURN;
