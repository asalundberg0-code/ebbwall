// The state of the full game, and the sums over the whole land. docs/FULL.md chapter 3.
// Everything the full game remembers has its default here, or in the file that asked for its own key with save_key (save.js).
import { store0 } from './city.js';
import { LARDER } from './food.js';
import { council_new } from './council.js';
import { play_new } from './play.js';
import { saved_keys } from './save.js';
import { goods_flow, goods_mood } from './goods.js';
import { block_flow, block_mood, block_rooms, block_learn, block_hands, block_beds, block_drill } from './districts.js';
import { hold_mood } from './hold.js';
import { weary_mood } from './war.js';
import { sky_flow, sky_mood } from './sky.js';
import { house } from './leaf.js';
import { danger_flow, danger_mood, danger_gold, danger_power } from './danger.js';
import { rel } from './power/relations.js';
import { at_war } from './power/wars.js';
import { strain } from './power/realms.js';
import { perk } from './power/kingdoms.js';
import { AGE, opened, fx, fx_at, fx_rev, fx_rows } from './ages.js';
import { ERA, town_keeps, AGE_LEN, cost_of_age } from './eras.js';
import { has } from './research.js';
import { run_of } from './goods.js';
import { rich_step, earns_of, machines_of } from './spend.js';
import { stands, trade_of, PLANTS } from './city.js';
import { REGIONS } from './lands.js';
import { Defs } from './defs.js';
import { on_slot } from './slots.js';
import { advice_new, advice_step } from './advice.js';
import { KIN } from './leaf.js';

const tech0 = () => ({ age: 1, part: 0, done: [], project: null });

// Key on the campaign -> its default. A new key goes into FULL.md 3.2 first.
export const FRESH = {
  you: (c) => ({ faith: perk(c, 'you', 'faith_start'), tech: tech0() }),
  play: (c) => play_new(c),
  known: () => ({ w: 62, h: 62, s: '', at: 0, flag: {}, lands: {} }),
  house2: () => KIN.house_new(),
  boon: () => ({ have: [], ready: {} }),
  crisis: () => null,
  trophies: () => [],
  // kingdoms
  rel: () => ({}),
  wars: () => [],
  ops: () => [],
  brain: () => ({ q: [], at: 0 }),
  spies: () => ({ agents: [], nets: {} }),
  nemesis: () => ({ who: '', pid: 0, since: 0, hate: 0, met: [], stage: 'none', stole: '', back: 0, next: 0 }),
  race: () => ({ first: {}, seen: {} }),
  bets: () => [],
  ship: () => ({ parts: {}, rival: null, gone: '' }),
  // world
  sky: () => ({}),
  dangers: () => ({ now: null, last: {}, seen: {} }),
  ways: () => [],
  deposits: () => [],
  finds: () => ({}),
  districts: () => [],
  towns: () => [],
  camps: () => [],
  projects: () => ({}),
  works_taken: () => ({}),
  trials: advice_new, // what was built against which trouble, and what did not help (advice.js)
  // war
  intel: () => ({}),
  scouts: () => [], // on their way, intel.js
  tried: () => ({}),
  schools: () => [],
  weary: () => ({}),
  air: () => ({ missions: [], sats: [], ash: [] }),
  queue: () => [],
  siege_seen: () => [],
};
// On top of today's council: orders, armies, wings, force, trade, eye and so on stay as council.js makes them.
const COUNCIL = () => ({
  mode: {},
  aim: {},
  city: {},
  preset: 'alone',
  mem: {},
  props: [],
  fails: [],
  lessons: [],
  always: {},
  wait: {},
  draft: null,
  hold: {},
  dark: 0,
  goals: [],
});
const PLACE = () => ({
  region: '',
  folk_of: '',
  calm: 100,
  rule: '',
  heart: '',
  heart_until: 0,
  at: 0,
  role: '',
  deposit: [],
  works: 0,
  statues: [],
  power: 0,
  town: 0,
  plan: null,
  ships: {},
  air: {},
  fame: {},
});
const SIEGE = () => ({ way: 'ring', ring: 0, spirit: 100, seen: [], mine: null, relief: null, last: '' });
const FIGHT = () => ({ wait: null, how: 'leave' });
const ARMY = () => ({ plan: null, dug: 0, sea: false, cargo: null, hull: 1, fuel: 0, fame: {} });
const LORD = () => ({ keys: {}, tech: tech0(), state: 'free', over: '', marshal: null, saw: null });

// Puts in what is missing, also inside plain objects, and never changes what is there.
export function fill(o, d) {
  for (const k in d) {
    const v = d[k];
    if (o[k] === undefined) o[k] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) fill(o[k], v);
  }
  return o;
}

// These ask at the moment they are read and are never saved. Old code still writes to some of them: that goes nowhere,
// the one place for it is rel() and the list of wars. unrest is the exception: it is calm, read the other way round.
const asks = (get, set = () => {}) => ({ get, set, enumerable: false, configurable: true });
const LORD_ASKS = {
  feel: asks(function () {
    return rel(this._c, this.id, 'you').feel;
  }),
  why: asks(function () {
    return Object.values(rel(this._c, this.id, 'you').rows || {})
      .map((r) => ({ text: r.text, n: Math.round(r.n) }))
      .sort((a, b) => Math.abs(b.n) - Math.abs(a.n));
  }),
  truce: asks(function () {
    return rel(this._c, this.id, 'you').truce || 0;
  }),
  at_war: asks(function () {
    return at_war(this._c, this.id, 'you');
  }),
  foes: asks(function () {
    const o = {};
    for (const id of this._c.lords.keys()) if (id !== this.id && at_war(this._c, this.id, id)) o[id] = 1;
    return o;
  }),
};
const UNREST = {
  unrest: asks(
    function () {
      return 1 - this.calm / 100;
    },
    function (v) {
      this.calm = 100 * (1 - v);
    },
  ),
};
const getter = (o, k) => Object.getOwnPropertyDescriptor(o, k)?.get;

export function lord_state(c, l) {
  fill(l, LORD());
  if (!getter(l, 'feel')) {
    Object.defineProperty(l, '_c', { value: c, enumerable: false, configurable: true });
    Object.defineProperties(l, LORD_ASKS);
  }
  return l;
}
export function place_state(c, pl) {
  if (!getter(pl, 'unrest')) {
    const was = pl.unrest || 0;
    if (pl.calm === undefined) pl.calm = 100 * (1 - was);
    Object.defineProperties(pl, UNREST);
  }
  fill(pl, PLACE());
  if (pl.siege) fill(pl.siege, SIEGE());
  return pl;
}
export const army_state = (c, a) => fill(a, ARMY());

// A Map that completes whatever is put into it, so that an army raised now looks the same as one from a save, whoever made it.
class Whole extends Map {
  constructor(c, state, from) {
    super();
    Object.defineProperty(this, '_done', { value: (x) => state(c, x), enumerable: false });
    for (const [k, v] of from) this.set(k, v);
  }
  set(k, v) {
    return super.set(k, this._done ? this._done(v) : v);
  }
}
const MAPS = { places: place_state, armies: army_state, lords: lord_state };

// Fills in every missing key of chapter 3: at the start, after each load (before and after the land is read), and before each save,
// so that a siege or a fight that began since then goes on the same whether it was saved or not.
export function full_state(c) {
  if (!c.full) return c;
  for (const A of AGE) for (const b of A.buildings) trade_of(b.id); // the rows of their hands, before anybody asks
  c.me ||= 'crown';
  const own = saved_keys();
  for (const k of new Set([...Object.keys(FRESH), ...own.keys()])) {
    const d = (own.get(k)?.fresh || FRESH[k] || (() => null))(c);
    if (c[k] === undefined) c[k] = d;
    else if (c[k] && d && typeof d === 'object' && !Array.isArray(d)) fill(c[k], d);
  }
  for (const k in MAPS) {
    if (!(c[k] instanceof Whole)) c[k] = new Whole(c, MAPS[k], c[k]);
    else for (const x of c[k].values()) MAPS[k](c, x);
  }
  fill((c.vault ||= { store: store0(), larder: Object.fromEntries(LARDER.map((k) => [k, 0])) }), { keys: {}, sum: {} });
  for (const f of c.fights || []) fill(f, FIGHT());
  if (c.land) fill(council_new(c), COUNCIL());
  return c;
}

// ---------------------------------------------------------------- sums over the whole land: package REASONS (wave 2)
export function world_flow(c, pl, x, R, note) {
  const f = goods_flow(c, pl, x, R, note),
    b = block_flow(c, pl, x, R, note);
  for (const k in b) f[k] = (f[k] || 0) + b[k];
  return house.flow(c, pl, x, R, note, danger_flow(c, pl, x, R, note, sky_flow(c, pl, x, R, note, f)));
}
// treats and comforts, and what inventions, great works and the buildings that stand here do to the mood
export const world_mood = (c, pl) => [
  ...goods_mood(c, pl),
  ...block_mood(c, pl),
  ...hold_mood(c, pl),
  ...sky_mood(c, pl),
  ...house.mood(c, pl),
  ...danger_mood(c, pl),
  ...weary_mood(c, pl),
  ...(pl.owner === 'you' && perk(c, 'you', 'mood') ? [{ text: 'Your people were born gloomy', n: perk(c, 'you', 'mood') }] : []),
  ...(pl.owner === 'you' ? fx_rows(c, 'mood', 'you', pl) : []),
];
// better houses hold more people, and the homes of the districts
export const world_rooms = (c, pl, s) =>
  block_rooms(c, pl) + (pl.owner === 'you' && pl.kind !== 'site' ? (s.rooms * fx(c, 'room', 'you', pl)) / 100 : 0);
export const world_learn = (c, put) => block_learn(c, put);
export const world_hands = (c, pl, left) => block_hands(c, pl, left); // who works in the districts
export const world_beds = (c, pl) => block_beds(c, pl);
export const world_drill = (c, pl) => block_drill(c, pl);
export const world_step = () => {};

const DAY = Defs.CITY.day,
  EASE = AGE_LEN / 4, // a new age makes everything dearer; wages follow in this time, not at once
  LEARN = 2 * DAY, // so long machines still run by hand after the first power house could be built
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Wages and prices grow by ERA.cost. Your soldiers ask for it little by little.
export function wage_of_age(c) {
  const a = c.age_of('you'),
    t0 = c.play?.arc?.age_t?.[a - 1] ?? 0,
    from = cost_of_age(Math.max(1, a - 1));
  return a < 2 ? 1 : from + (cost_of_age(a) - from) * clamp((c.t - t0) / EASE, 0, 1);
}
// Power, world.md 6.5. pl.power = { make, need, part 0.5..1, all: true if the whole kingdom shares, why: [{text, n}] of this place } or 0 where nothing wants any.
// With the invention of the grid all your cities share, before that each has its own.
const windy = (c, pl) => (c.land.places.get(pl.id)?.harbour || REGIONS[pl.region]?.gift?.wind > 1 ? 2 : 1); // on coasts and in the Long Grass
function power_here(c, pl) {
  const s = stands(c, pl),
    why = [];
  let make = 0,
    need = s.need || 0;
  const more = (1 + fx(c, 'rate.power', 'you', pl) / 100) * danger_power(c, pl);
  for (const k of PLANTS)
    if (s.n[k]) {
      const j = pl.jobs.find((q) => q.id === k),
        n = plant_power(k) * s.n[k] * (j ? j.n / Math.max(1, j.max) : Defs.HOUSE[k].jobs ? 0 : 1) * run_of(c, k) * more * (k === 'wind' ? windy(c, pl) : 1);
      make += n;
      why.push({ text: Defs.HOUSE[k].name, n });
    }
  for (const D of c.districts || [])
    if (D.place === pl.id && (D.kind === 'works' || D.kind === 'homes'))
      (D.fill || []).forEach((f, i) => (need += f * (D.kind === 'works' ? 1 : 0.3) * ((D.era?.[i] || 0) > 1 ? 1 : 0)));
  if (need) why.push({ text: 'Machines at work', n: -need });
  return { make, need, why };
}
// What inventions, great works and projects add to the work of a place: { farm: { x: 1.35, text } } for what stands there, or null. Kept until something new is known.
export function world_rate(c, pl, s) {
  const rev = fx_rev(c),
    M = c._fx;
  if (M.rate_rev !== rev) {
    M.rate_rev = rev;
    M.rate = new Map();
  }
  let o = M.rate.get(pl.id);
  if (o === undefined) {
    o = {};
    const all = fx(c, 'rate.all', 'you', pl);
    for (const k of RATED) {
      const n = fx(c, 'rate.' + k, 'you', pl) + all;
      const x = Math.max(0.1, 1 + n / 100) * land_gift(c, 'you', k);
      if (x !== 1) o[k] = { x };
    }
    M.rate.set(pl.id, (o = Object.keys(o).length ? o : null));
  }
  if (!o) return null;
  for (const k in o) if (s.n[k]) return o;
  return null;
}
const HERBS = { farm: ['farm', 'food'], pasture: ['pasture', 'food'], orchard: ['food'], hunter: ['food'], fisher: ['food'], quarry: ['mine'], mine: ['mine', 'metal'] },
  land_gift = (c, owner, k) => (HERBS[k] || []).reduce((x, g) => x * perk(c, owner, g), 1); // what a kingdom makes of its land
const RATED = [
  'farm',
  'pasture',
  'orchard',
  'hunter',
  'fisher',
  'mill',
  'bakery',
  'butcher',
  'dairy',
  'brewery',
  'woodcutter',
  'quarry',
  'mine',
  'market',
];
export const world_gold = (c, pl) => [...fx_rows(c, 'gold', 'you', pl), ...danger_gold(c, pl)];
const PLANT = {};
export function plant_power(k) {
  if (PLANT[k] === undefined) PLANT[k] = AGE.flatMap((A) => A.buildings).find((b) => b.id === k)?.fx.power || 0;
  return PLANT[k];
}
function power_step(c, S) {
  const P = c._list().filter((q) => q.owner === 'you' && q.kind !== 'site');
  if (!PLANTS.some((k) => opened(c, k, 'you'))) {
    for (const pl of P) if (pl.power) pl.power = 0;
    delete S.lit;
    return;
  }
  S.lit ??= c.t;
  const all = has(c, 'grid'),
    rows = P.map((pl) => power_here(c, pl)),
    // what inventions, great works and projects give goes to the grid; without one to the first city that wants it
    gift = fx(c, 'power') - P.reduce((n, pl) => n + fx_at(c, 'power', pl), 0),
    first = all ? null : rows.find((r) => r.need > 0);
  if (first && gift > 0) {
    first.make += gift;
    first.why.push({ text: 'Great works', n: gift });
  }
  const sum = { make: all ? gift : 0, need: 0 };
  for (const r of rows) {
    sum.make += r.make;
    sum.need += r.need;
  }
  const ease = clamp((c.t - S.lit) / LEARN, 0, 1);
  P.forEach((pl, i) => {
    const r = rows[i],
      { make, need } = all ? sum : r;
    if (!need && !r.make) return void (pl.power = 0);
    pl.power = { make, need, part: 1 - (1 - (need ? clamp(make / need, 0.5, 1) : 1)) * ease, why: r.why };
    if (all) pl.power.all = true;
  });
}
// Every ten seconds: what holds for the whole land and is too slow to ask in every turn. Saved as it stands.
export function sums_step(c) {
  if (!c.full || !c.vault) return;
  const S = (c.vault.sum ||= {});
  S.wage = wage_of_age(c) * Math.max(0.2, 1 + fx(c, 'war.wage') / 100);
  S.strain = strain(c, 'you').pay;
  S.town = town_keeps(c._list().reduce((n, q) => n + (q.owner === 'you' && q.kind !== 'site' ? q.people : 0), 0));
  power_step(c, S);
  S.machines = machines_of(c);
  S.earns = earns_of(c);
  rich_step(c);
  advice_step(c);
}
on_slot('sums_step', sums_step);
