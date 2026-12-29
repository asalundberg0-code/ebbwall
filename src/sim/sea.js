// Fights on the water (docs/full/war.md 12.3, 12.4). Battle.field({..., sea: true}) makes a SeaBattle: 2 to 60 ships (more: one figure for several) with
// the public face of a Battle, so far.js, scry.js, the fight page, reports and saves need no second path. Same options and seed, same fight.
//   What a drawer reads beside the usual: KINDS = ids of ships.js, `face` = where the bow points, pz = 0 on the water and below 0 when dived, act 10 = sinking (8 s), 11 = gone,
//   burn[i] = on fire until, lock[i] = the ship it is hooked to or -1, taken[i] = 1 for a captured ship, seen(i, side), wind {a: where it blows to, v}, smokes [{p, r, until}], flag[side] = flagship.
//   shots {kind, from, to, t0, t1}: bolt stone ball shell missile rail lance torpedo planes (planes: there at t1, home as long again).
// Orders for groups: attack charge go hold back loose form board guard cross ram pass, give take, power, moment. Without a plan the admiral makes his own.
import './world.js'; // first, see general.js
import { SHIPS, SHIP_ROLES, SHIP_WHEEL } from './ships.js';
import { AGE_K } from './eras.js';
import { G, makeRng } from './world.js';
import { UNITS } from './units.js';
import { side_of } from './deeds.js';
import { WAR } from './defs.js';
import { far_plus } from './far.js';
import { sea_ship_k, sea_shot_k } from './sky.js';

// Everything that is tuned.
export const SEA = {
  most: 60, // figures
  gap: [36, 40, 46, 54, 60, 60, 62], // tiles between the two at the start, by age
  harm: [0.27, 0.22, 0.3, 0.32, 0.28, 0.18, 0.19],
  squeeze: [32, 0.3], // a battle is 114 tiles wide: what a gun reaches beyond 32 tiles counts so much
  arc: 50, // degrees to both sides of straight across, ages 1 to 3
  rake: 1.5, // a hit along the whole length of a ship, from ahead or astern
  wind: [1.25, 1, 0.45],
  slow: 0.3, // a ship never stands still: share of its speed it keeps
  fire: { share: 0.03, secs: 15, near: 4, jump: 0.05, steel: 0.4, chance: 0.12 },
  ram: 0.96, // share of fire boats that get a hold
  board: { near: 2.5, secs: [12, 20], first: 0.92, crew: 0.4, again: 25 },
  under: { near: 10, look: 22, up: 20, deep: 13, hunt: 2, harm: [0.55, 0.55, 0.55, 0.55, 0.32, 0.28, 0.28] }, // deep: from so near a dived ship can be hit; hunt: harm of small ships to them, beside the wheel; harm: of its one blow, instead of `harm`
  planes: { every: 18, there: 6, dmg: 52, sky: 0.1, most: 0.6, reach: 62 },
  missile: { sky: 0.06, most: 0.36 },
  hurt: 0.25, // below this share of its hull a ship turns away
  leave: 0.35,
  end: 30, // seconds the beaten are chased
  limit: 900,
  saved: 0.33, // of the men of a sunk ship, taken out of the water by the winner
  passed: 0.6, // share of the transports that must get through
};
export const SEA_ZONES = {
  VN: { name: 'Front of the line', x: -15, y: 0 },
  LN: { name: 'Line', x: 0, y: 0 },
  RR: { name: 'End of the line', x: 15, y: 0 },
  WW: { name: 'Wing on the windy side', x: 29, y: 2 }, // x here: towards where the wind comes from
  LW: { name: 'Wing on the calm side', x: -29, y: 2 },
  RS: { name: 'Reserve', x: 0, y: 11 },
  TR: { name: 'Transports', x: 0, y: 19 },
};
export const SEA_FORMS = {
  line: { name: 'One behind the other', gap: 4.2 },
  front: { name: 'Side by side', gap: 5 },
  loose: { name: 'Far apart', gap: 8 },
};
// Strategies. put: role -> zones it is shared out to. script: [when, who, do, more], each once, see Admiral. duty: what a role does while the script says nothing.
// beats: ids it is the answer to. need: a role without which it makes no sense.
export const SEA_STRATS = {
  line: {
    name: 'Battle line',
    words: 'One behind the other, all guns to the side.',
    from: 1,
    to: 7,
    beats: ['grapple', 'through'],
    put: { main: ['LN', 'VN', 'RR', 'RS'], escort: ['WW', 'LW'], siege: ['RS'], under: ['LW'], carry: ['TR'], carrier: ['TR'] },
    form: 'line',
    script: [
      ['start', 'front', 'duel', 0.8],
      ['start', 'wings', 'guard'],
      ['broke', 'all', 'chase'],
    ],
  },
  cross: {
    name: 'Cross their bow',
    words: 'Pass in front of them: all your guns, few of theirs.',
    from: 1,
    to: 7,
    beats: ['line', 'screen'],
    need: 'main',
    put: { main: ['LN', 'VN'], escort: ['WW', 'VN'], siege: ['RS'], under: ['LW'], carry: ['TR'], carrier: ['TR'] },
    form: 'line',
    script: [
      ['start', 'front', 'cross'],
      ['start', 'wings', 'guard'],
      ['broke', 'all', 'chase'],
    ],
  },
  grapple: {
    name: 'Hook and board',
    words: 'Get close, take their ships.',
    from: 1,
    to: 3,
    beats: ['cross', 'fire'],
    put: { main: ['LN', 'VN', 'RR'], escort: ['WW', 'LW'], siege: ['RS'], under: ['LW'], carry: ['TR'], carrier: ['TR'] },
    form: 'front',
    script: [
      ['start', 'front', 'board'],
      ['gap:18', 'front', 'power:charge'],
      ['start', 'wings', 'duel', 0.6],
    ],
  },
  fire: {
    name: 'Fire ships',
    words: 'Burning boats into a packed fleet.',
    from: 1,
    to: 2,
    beats: ['line'],
    need: 'under',
    put: { main: ['LN', 'RR'], escort: ['WW', 'LW'], siege: ['RS'], under: ['VN', 'LN'], carry: ['TR'], carrier: ['TR'] },
    form: 'loose',
    script: [
      ['start', 'under', 'ram'],
      ['start', 'main', 'duel', 0.95],
      ['start', 'escort', 'screen'],
      ['t:20', 'main', 'duel', 0.7],
    ],
  },
  screen: {
    name: 'Guard the middle',
    words: 'Small ships around the big and the transports.',
    from: 1,
    to: 7,
    beats: ['fire', 'wolves'],
    need: 'escort',
    put: { main: ['LN'], escort: ['VN', 'RR', 'LN'], siege: ['RS'], under: ['LW'], carry: ['TR'], carrier: ['TR'] },
    form: 'line',
    script: [
      ['start', 'escort', 'guard'],
      ['start', 'main', 'duel', 0.9],
      ['win', 'all', 'chase'],
    ],
  },
  wolves: {
    name: 'Wolves',
    words: 'Hidden boats wait on their way.',
    from: 3,
    to: 7,
    beats: ['line', 'cross'],
    need: 'under',
    put: { main: ['LN', 'RS'], escort: ['LN'], siege: ['TR'], under: ['VN', 'RR', 'LN'], carry: ['TR'], carrier: ['TR'] },
    form: 'line',
    script: [
      ['start', 'under', 'strike'],
      ['start', 'main', 'hold'],
      ['start', 'escort', 'guard'],
      ['t:25', 'main', 'duel', 0.95],
    ],
  },
  far: {
    name: 'Far shooters',
    words: 'Planes and missiles; never come near.',
    from: 4,
    to: 7,
    beats: ['line', 'screen'],
    put: { main: ['LN', 'RS'], escort: ['VN', 'RR'], siege: ['RS'], under: ['LW'], carry: ['TR'], carrier: ['TR'] },
    form: 'loose',
    script: [
      ['start', 'main', 'duel', 0.97],
      ['start', 'escort', 'guard'],
      ['win', 'main', 'duel', 0.7],
    ],
  },
  through: {
    name: 'Break through',
    words: 'The transports must pass.',
    from: 1,
    to: 7,
    beats: [],
    need: 'carry',
    put: { main: ['LN', 'VN'], escort: ['VN', 'RR'], siege: ['LN'], under: ['VN'], carry: ['RS'], carrier: ['TR'] },
    form: 'front',
    script: [
      ['start', 'main', 'duel', 0.4],
      ['start', 'escort', 'duel', 0.5],
      ['t:12', 'carry', 'pass'],
    ],
  },
};
// log strength for the sums of quick.js, as STRAT_ODDS
export const SEA_ODDS = Object.fromEntries(
  Object.keys(SEA_STRATS).map((a) => [
    a,
    Object.fromEntries(Object.keys(SEA_STRATS).map((b) => [b, SEA_STRATS[a].beats.includes(b) ? 0.25 : SEA_STRATS[b].beats.includes(a) ? -0.25 : 0])),
  ]),
);
// The four buttons at sea. again: seconds, 0 = once in a fight; uses: how often.
export const SEA_POWERS = {
  rally: { name: 'All hands', words: 'Fires out, holes patched near the flagship, and fleeing ships return to the fight.', again: 60 },
  charge: { name: 'Full speed', words: 'Close in: faster, harder up close, then slow to load.', again: 45 },
  reserve: { name: 'Send the reserve', words: 'The ships behind go where you are weakest.', again: 0 },
  broadside: { name: 'All guns at once', words: 'Best when most of your ships are sideways to theirs.', again: 40, ages: [1, 2] },
  smoke: { name: 'Smoke', words: 'Hides your ships from guns for 20 seconds.', again: 30, uses: 2, ages: [3, 4] },
  decoys: { name: 'Decoys', words: 'For 12 seconds most missiles and planes miss.', again: 30, uses: 2, ages: [5, 7] },
};
export const SEA_MOMENTS = {
  gap: ['Their line has a gap.', 'Sail through it', 'Keep the line'],
  flag: ['Their flagship burns.', 'All guns on it', 'Keep to the plan'],
  ours: ['Our flagship is badly hurt.', 'Bring it behind us', 'It fights on'],
  under: ['Something is under the water.', 'Small ships hunt it', 'Stay together'],
  prize: ['A big ship of theirs is alone and hurt.', 'Take it', 'Sink it'],
  chase: ['They run.', 'After them', 'Let them go'],
  lost: ['We are losing this.', 'Fight on', 'Take them home'],
};

const DT = 0.05,
  E = 56, // the edge of the battle
  STAND = 0,
  WALK = 1,
  STRIKE = 3,
  SHOOT = 4,
  FLEE = 9,
  DIE = 10,
  GONE = 11,
  TAU = Math.PI * 2,
  RAD = Math.PI / 180,
  C = 3, // tiles of a square when ships look for a way round land
  CN = 40;
const V = (x, y) => ({ x, y }),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why }),
  yes = () => ({ ok: true, why: '' }),
  turn_of = (a) => a - TAU * Math.round(a / TAU), // an angle between -pi and pi
  sum = (u) => Object.values(u || {}).reduce((a, n) => a + (n || 0), 0),
  is_ship = (k) => Object.hasOwn(SHIPS, k);
const KINDS = Object.keys(SHIPS),
  ROLE = Object.keys(SHIP_ROLES),
  ROW = KINDS.map((k) => {
    const [name, age, role, hp, speed, turn, [dmg, every, range], armour, crew, men, price, x] = SHIPS[k],
      far = range > SEA.squeeze[0] ? SEA.squeeze[0] + (range - SEA.squeeze[0]) * SEA.squeeze[1] : range;
    return { ...x, id: k, name, age, role, hp, speed, turn: turn * RAD, dmg: dmg * AGE_K ** (age - 1), every, range: far, armour, crew, men, price };
  }),
  WHEEL = ROW.map((a) => ROW.map((b) => SHIP_WHEEL[a.role][b.role] ?? 1));
export const ship_row = (k) => ROW[KINDS.indexOf(k)];
export const age_of_fleet = (units) => Math.max(1, ...Object.keys(units || {}).map((k) => (units[k] > 0 && ship_row(k)?.age) || 1));
// What a fleet is worth in gold of its own age: the measure of strength for even fights and forecasts.
export const fleet_worth = (units) => Object.keys(units || {}).reduce((a, k) => a + (is_ship(k) ? units[k] * ship_row(k).price : 0), 0);
export const strats_at_sea = (age, units) =>
  Object.keys(SEA_STRATS).filter((id) => {
    const s = SEA_STRATS[id];
    return age >= s.from && age <= s.to && (!s.need || !units || Object.keys(units).some((k) => units[k] > 0 && ship_row(k)?.role === s.need));
  });

// ================================================================ the plan
// Plan of plan.js (war.md 6.1) for ships: {v, kind:'sea', strat, put:[{z, k, n, form}], leave, ask, by}. foe: what is known of theirs. saw: the strategy they are expected to use.
export function sea_plan(units, foe = {}, { strat = '', saw = '', skill = 3, by = 'general', leave = SEA.leave, dice = null } = {}) {
  const age = age_of_fleet(units),
    can = strats_at_sea(age, units),
    id = can.includes(strat) ? strat : sea_best(units, foe, { saw, skill, can, dice }),
    S = SEA_STRATS[id],
    put = [];
  for (const k in units) {
    const n = units[k];
    if (!(n > 0) || !is_ship(k)) continue;
    const z = S.put[ship_row(k).role].filter((q) => q !== 'RS' || n > 4 || S.put[ship_row(k).role].length < 3), // few ships keep no reserve
      left = z.length > n ? z.slice(0, n) : z;
    left.forEach((q, i) => {
      const m = Math.floor(n / left.length) + (i < n % left.length ? 1 : 0);
      put.push({ z: q, k, n: m, form: ship_row(k).role === 'main' ? S.form : 'loose' });
    });
  }
  return { v: 1, kind: 'sea', strat: id, put, front: [], hero: 'LN', leave, ask: true, sup: [], by };
}
// The strategy that fits these ships against those. dice: () -> 0 to 1, so that an admiral is not the same every time; without it always the best.
export function sea_best(units, foe = {}, { saw = '', skill = 3, can = strats_at_sea(age_of_fleet(units), units), dice = null } = {}) {
  const share = (u, role) => {
      const all = fleet_worth(u) || 1;
      let n = 0;
      for (const k in u) if (is_ship(k) && ship_row(k).role === role) n += u[k] * ship_row(k).price;
      return n / all;
    },
    me = (r) => share(units, r),
    it = (r) => share(foe, r),
    fit = {
      line: 0.45 + me('main') * 0.4,
      cross: 0.4 + me('main') * 0.35 + (me('escort') > 0.15 ? 0.1 : 0),
      grapple: 0.3 + me('main') * 0.35 + (it('siege') + it('carry')) * 0.8,
      fire: 0.2 + me('under') * 1.2 + it('main') * 0.3 - it('escort') * 0.8,
      screen: 0.25 + me('escort') * 0.6 + it('under') * 1.2,
      wolves: 0.2 + me('under') * 1.2 + (it('main') + it('carrier')) * 0.3 - it('escort') * 0.8,
      far: 0.4 + me('carrier') * 0.8 + me('main') * 0.2,
      through: me('carry') > 0.5 ? 0.7 : 0,
    };
  let best = 'line',
    bv = -1;
  for (const id of can) {
    const v = fit[id] + (saw && skill > 2 ? SEA_ODDS[id][saw] : 0) + (dice ? dice() * 0.35 : 0);
    if (v > bv + 1e-9) {
      bv = v;
      best = id;
    }
  }
  return best;
}
// What is wrong with a plan, worst first, at most 3: [{bad, text}] as plan_check.
export function sea_check(plan, units, foe = {}) {
  const out = [],
    n = (u, r) => Object.keys(u).reduce((a, k) => a + (is_ship(k) && ship_row(k).role === r ? u[k] : 0), 0),
    S = SEA_STRATS[plan.strat],
    mine = Object.keys(units).filter((k) => units[k] > 0 && is_ship(k));
  if (!S) out.push({ bad: 90, text: 'Choose how to fight.' });
  else if (!strats_at_sea(age_of_fleet(units), units).includes(plan.strat)) out.push({ bad: 80, text: `You have no ships for "${S.name}".` });
  if (n(foe, 'under') && !n(units, 'escort')) out.push({ bad: 60, text: 'They have hidden ships, and you have no small ships to hunt them.' });
  if (n(units, 'carry') && !n(units, 'escort') && !n(units, 'main')) out.push({ bad: 70, text: 'Nobody guards your transports.' });
  if (plan.put.some((q) => ship_row(q.k)?.role === 'carry' && !['TR', 'RS'].includes(q.z)))
    out.push({ bad: 50, text: 'Your transports stand in the front line.' });
  if (plan.put.some((q) => ship_row(q.k)?.role === 'siege' && ['VN', 'LN'].includes(q.z)) && plan.strat !== 'through')
    out.push({ bad: 35, text: 'Coast ships are weak against ships. Keep them behind.' });
  if (mine.length && mine.every((k) => ship_row(k).role === 'siege' || ship_row(k).role === 'carry'))
    out.push({ bad: 65, text: 'You have no ships that can fight ships.' });
  return out.sort((a, b) => b.bad - a.bad).slice(0, 3);
}
// Plays the fight n times with other seeds; rests at every yield (100 steps). Returns {win (of side `me`), lo, hi, losses: [share, share]}.
export function* sea_forecast(o, n = 12, me = 0) {
  let win = 0;
  const lost = [0, 0];
  for (let i = 0; i < n; i++) {
    const b = new SeaBattle({ ...o, sides: structuredClone(o.sides), seed: ((o.seed || 1) + i * 7919) | 0 });
    while (b.over === '') {
      b.step();
      b.events.length = 0;
      if (b.tick % 100 === 0) yield;
    }
    if (b.over === me) win++;
    for (const s of [0, 1]) lost[s] += sum(b.tally[s].dead) / Math.max(1, sum(b.tally[s].came)) / n;
  }
  const p = win / n,
    d = 0.84 * Math.sqrt((p * (1 - p) + 0.02) / n);
  return { win: p, lo: clamp(p - d, 0, 1), hi: clamp(p + d, 0, 1), losses: lost };
}

// ================================================================ the fight
class Squadron {
  constructor(id, side, kind, home) {
    this.id = id;
    this.side = side;
    this.kind = kind;
    this.role = ROW[KINDS.indexOf(kind)].role;
    this.home = V(home.x, home.y);
    this.p = V(home.x, home.y);
    this.a = V(home.x, home.y);
    this.dir = V(0, 1);
    this.men = []; // ships, the first one leads
    this.alive = this.start = this.n0 = 0;
    this.leader = -1;
    this.led = false;
    this.banner = this.free = true;
    this.engine = this.quit = this.asked = this.second = false;
    this.state = 'work'; // work, rout
    this.order = { do: 'hold', done: true };
    this.by = '';
    this.zone = '';
    this.form = 'line';
    this.form_t = 0;
    this.nerve = this.nerve0 = 0.7;
    this.tired = 0;
    this.target = this.focus = -1;
    this.side_ = 1; // which side it shows its target
    this.fast = this.slow = this.hard = -1; // until when: at full speed, slow to load, fresh from the reserve
    this.wide = 1;
    this.speed = this.runs = 1;
    this.plan = null;
    this.way = null;
    this.lost = 0;
    this.at = this.nr = 0;
    this.s = 0;
    this.stuck = 0;
  }
}
const F32 = [
    'px',
    'py',
    'pz',
    'qx',
    'qy',
    'qz',
    'face',
    'hp',
    'act_t',
    'v',
    'wv',
    'turn',
    'top',
    'lv',
    'coolL',
    'coolR',
    'burn',
    'up',
    'crew',
    'plane',
    'wh',
    'sortie',
    'born',
  ],
  I16 = ['lock', 'tgt', 'from_', 'many', 'group'],
  U8 = ['kind', 'team', 'act', 'taken', 'flee', 'pass', 'dived', 'free_'];

export class SeaBattle {
  static KINDS = KINDS;

  constructor(o, later = false) {
    this.sea = true;
    this.w = o.world || { pieces: new Map(), trees: [], rev: 0, plan_rev: 0 };
    this.army = { field: o, from: [0], parts: [] };
    this.seed = o.seed || 1;
    this.rnd = makeRng(Math.imul(this.seed | 0, 2654435761) + 131);
    this.sides = o.sides;
    this.owner = o.sides.map((s) => s.owner);
    this.place = o.place || '';
    this.off = o.off || V(0, 0);
    this.you = o.sides.findIndex((s) => s.control === 'player');
    this.night = !!o.night;
    this.rain = !!o.rain;
    this.mist = !!o.mist;
    this.snow = !!o.snow;
    this.sky = o.sky || '';
    this.wind = o.wind || { a: 0, v: 0 };
    this.t = this.tick = 0;
    this.over = '';
    this.won = -1;
    this.home = false;
    this.keep = null;
    this.engines = [];
    this.works = [];
    this.groups = [];
    this.shots = [];
    this.fires = [];
    this.smokes = [];
    this.events = [];
    this.live = [];
    this.hooks = []; // ships fighting deck to deck
    this.heroes = [{}, {}];
    this.minds = [null, null];
    this.first = this.rnd() < 0.5 ? 1 : 0; // whose admiral thinks first in a second
    this.flag = [-1, -1];
    this.flags_lost = [0, 0];
    this.deed = [{}, {}];
    this.tally = [0, 1].map(() => ({ came: {}, dead: {}, fled: {}, left: {}, engines: {} }));
    this.away = [{}, {}]; // ships that got home whole; part of `left` in the report
    this.through = [0, 0];
    this.men_lost = [0, 0];
    this.line = []; // strength of both every 5 s
    this.turns = [];
    this.said = []; // what happened lately, for the turning points
    this.choices = [];
    this.used = [{}, {}]; // power -> {t, n}
    this.decoy = [-1, -1];
    this.worth0 = [0, 0];
    this.quit = [false, false];
    this.makes = o.sides.map(side_of);
    this.age = Math.max(...o.sides.map((s) => age_of_fleet(s.units)));
    this._reach = (this.night ? 0.8 : 1) * (this.rain ? 0.92 : 1) * (this.mist ? 0.6 : 1);
    const col = (f) => Float64Array.from(ROW, f);
    this.u_hp = col((r) => r.hp);
    this.u_walk = col((r) => r.speed);
    this.u_run = col((r) => r.speed * 1.25);
    this.u_every = col((r) => r.every);
    this.u_range = col((r) => r.range);
    this.u_arm = col((r) => r.armour);
    this.u_role = col((r) => ROLE.indexOf(r.role));
    this.scale = Math.max(1, Math.ceil((sum(o.sides[0].units) + sum(o.sides[1].units)) / SEA.most));
    this.n = 0;
    this._room(SEA.most + 30);
    const parts = this._set_up();
    this.setting = later ? parts : null;
    if (!later) for (const _ of parts);
  }
  *_set_up() {
    yield* this._water();
    yield;
    this._places();
    yield;
    for (const s of [0, 1]) {
      const q = this.sides[s],
        units = this._ships(q.units);
      if (!q.plan || q.plan.kind !== 'sea' || !SEA_STRATS[q.plan.strat])
        q.plan = sea_plan(units, this._ships(this.sides[1 - s].units), {
          skill: q.skill ?? 3,
          dice: this.rnd,
          ...(q.plan?.strat ? { strat: q.plan.strat } : null),
        });
      const gs = this._raise(s, q.units, this.start[s], q.plan.put);
      this.minds[s] = new Admiral(this, s, { skill: q.skill ?? 3, plan: q.plan, style: q.style || '' });
      this.minds[s].joined(gs);
      yield;
    }
    this._count();
    for (const s of [0, 1]) this.worth0[s] = this._worth(s);
    this.line.push([1, 1]);
  }
  _ships(units) {
    const u = {};
    for (const k in units) if (is_ship(k) && units[k] > 0) u[k] = units[k];
    return u;
  }
  _room(cap) {
    this.cap = cap;
    for (const [L, T] of [
      [F32, Float32Array],
      [I16, Int16Array],
      [U8, Uint8Array],
    ])
      for (const k of L) {
        const a = new T(cap);
        if (this[k]) a.set(this[k]);
        this[k] = a;
      }
  }
  kinds_of() {
    return KINDS;
  }
  men_in(i) {
    return this.many[i];
  }
  row(i) {
    return ROW[this.kind[i]];
  }

  // ---------------------------------------------------------------- the water
  // land_[tile] = 1 where a hull would touch. No sea in the world at all (tests, old lands): open water everywhere.
  *_water() {
    const g = this.w.ground,
      N = this.w.N || Math.round(Math.sqrt(g?.length || 0)),
      is = (v) => v === G.SEA || v === G.FERRY;
    this.land_ = null;
    this.N = N;
    if (!g || !g.some(is)) return;
    if (g.every(is)) return;
    const L = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) {
      if (y % 32 === 31) yield; // in small parts: the whole of it was 28 ms the first time
      for (let x = 0; x < N; x++)
        if (!is(g[y * N + x]))
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const a = x + dx,
                b = y + dy;
              if (a >= 0 && b >= 0 && a < N && b < N) L[b * N + a] = 1;
            }
    }
    // only the water that hangs together, the piece nearest to the middle that is big enough
    const comp = new Int32Array(N * N),
      size = [0];
    let best = 0,
      bd = Infinity;
    for (let t = 0; t < N * N; t++) {
      if (L[t] || comp[t]) continue;
      const id = size.length,
        q = [t];
      let near = Infinity;
      comp[t] = id;
      for (let h = 0; h < q.length; h++) {
        if (h % 2048 === 2047) yield;
        const c = q[h],
          x = c % N,
          y = (c / N) | 0;
        near = Math.min(near, Math.hypot(x - N / 2, y - N / 2));
        for (const [ax, ay] of [
          [x + 1, y],
          [x - 1, y],
          [x, y + 1],
          [x, y - 1],
        ])
          if (ax >= 0 && ay >= 0 && ax < N && ay < N && !L[ay * N + ax] && !comp[ay * N + ax]) {
            comp[ay * N + ax] = id;
            q.push(ay * N + ax);
          }
      }
      size.push(q.length);
      const d = near + (q.length < 900 ? 200 - q.length / 10 : 0);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    if (!best) return;
    for (let t = 0; t < N * N; t++) if (comp[t] !== best) L[t] = 1;
    this.land_ = L;
  }
  wet(x, y) {
    // is there water for a hull?
    if (Math.abs(x) > E + 2 || Math.abs(y) > E + 2) return false;
    if (!this.land_) return true;
    const N = this.N,
      a = Math.floor(x + N / 2),
      b = Math.floor(y + N / 2);
    return a >= 0 && b >= 0 && a < N && b < N && !this.land_[b * N + a];
  }
  _clear(ax, ay, bx, by) {
    if (!this.land_) return true;
    const n = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let k = 1; k < n; k++) if (!this.wet(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n)) return false;
    return true;
  }
  _near_wet(p) {
    const q = V(clamp(p.x, -E, E), clamp(p.y, -E, E));
    if (this.wet(q.x, q.y)) return q;
    for (let r = 1; r < 110; r++)
      for (let k = 0; k < 8 + r * 2; k++) {
        const a = (k / (8 + r * 2)) * TAU,
          x = q.x + Math.sin(a) * r,
          y = q.y + Math.cos(a) * r;
        if (this.wet(x, y)) return V(x, y);
      }
    return q;
  }
  // Where to steer so as to come from a to b past the land.
  _way(ax, ay, bx, by) {
    if (this._clear(ax, ay, bx, by)) return V(bx, by);
    const at = (x) => clamp(Math.floor((x + 60) / C), 0, CN - 1),
      mid = (c) => c * C - 60 + C / 2,
      goal = at(by) * CN + at(bx),
      from = at(ay) * CN + at(ax),
      D = new Int16Array(CN * CN).fill(-1),
      q = [goal];
    D[goal] = 0;
    for (let h = 0; h < q.length && D[from] < 0; h++) {
      const c = q[h],
        x = c % CN,
        y = (c / CN) | 0;
      for (const [u, v] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        if (u < 0 || v < 0 || u >= CN || v >= CN || D[v * CN + u] >= 0) continue;
        if (v * CN + u !== from && !this.wet(mid(u), mid(v))) continue;
        D[v * CN + u] = D[c] + 1;
        q.push(v * CN + u);
      }
    }
    if (D[from] < 0) return V(bx, by);
    let c = from,
      out = V(bx, by);
    for (let k = 0; k < 12 && D[c] > 0; k++) {
      let nx = c;
      const x = c % CN,
        y = (c / CN) | 0;
      for (const [u, v] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ])
        if (u >= 0 && v >= 0 && u < CN && v < CN && D[v * CN + u] >= 0 && D[v * CN + u] < D[nx]) nx = v * CN + u;
      if (nx === c) break;
      c = nx;
      const p = V(mid(c % CN), mid((c / CN) | 0));
      if (k && !this._clear(ax, ay, p.x, p.y)) break;
      out = p;
    }
    return out;
  }
  // Where the two sides begin, which way they look, and where they go when they leave.
  _places() {
    const f = this.sides[1].from,
      g = this.sides[0].from,
      gap = SEA.gap[this.age - 1];
    let a =
      typeof f === 'number'
        ? f
        : f && g && typeof g === 'object' && dist(f, g) > 0.5
          ? Math.atan2(f.x - g.x, f.y - g.y)
          : f && Math.hypot(f.x, f.y) > 0.5
            ? Math.atan2(f.x, f.y)
            : Math.PI;
    let m = V(0, 0);
    if (this.land_) {
      // move and turn the field until both have water to stand on and see each other
      let best = [a, m],
        bv = -Infinity;
      for (let q = 0; q < 25; q++)
        for (let k = 0; k < 16; k++) {
          const x = a + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * TAU) / 16,
            c = V(((q % 5) - 2) * 11, (((q / 5) | 0) - 2) * 11),
            sx = Math.sin(x),
            cx = Math.cos(x);
          let v = -k * 0.8 - Math.hypot(c.x, c.y) * 0.2;
          for (const s of [-1, 1])
            for (let u = -18; u <= 18; u += 9)
              for (let d = 0; d <= 16; d += 8) {
                const r = (s * gap) / 2 + s * d;
                if (this.wet(c.x + sx * r + cx * u, c.y + cx * r - sx * u)) v++;
              }
          if (v + 12 > bv && this._clear(c.x - (sx * gap) / 2, c.y - (cx * gap) / 2, c.x + (sx * gap) / 2, c.y + (cx * gap) / 2)) v += 12;
          if (v > bv) {
            bv = v;
            best = [x, c];
          }
        }
      [a, m] = best;
    }
    const d = V(Math.sin(a), Math.cos(a)); // from side 0 to side 1
    this.front = [d, V(-d.x, -d.y)];
    this.start = [this._near_wet(V(m.x - (d.x * gap) / 2, m.y - (d.y * gap) / 2)), this._near_wet(V(m.x + (d.x * gap) / 2, m.y + (d.y * gap) / 2))];
    this.exit = [0, 1].map((s) => {
      let best = this.start[s],
        bv = -Infinity;
      for (let y = -E; y <= E; y += 4)
        for (let x = -E; x <= E; x += 4) {
          if (!this.wet(x, y)) continue;
          const v = -(x * this.front[s].x + y * this.front[s].y) - 0.35 * Math.abs(x * this.front[s].y - y * this.front[s].x);
          if (v > bv) {
            bv = v;
            best = V(x, y);
          }
        }
      return best;
    });
  }
  // A spot seen from the middle of a side: x to its right, y backwards. Wings go by the wind.
  spot(s, zone, at = this.start[s]) {
    const z = SEA_ZONES[zone] || SEA_ZONES.LN,
      f = this.front[s],
      r = V(-f.y, f.x);
    let x = z.x;
    if (zone === 'WW' || zone === 'LW') x *= Math.sin(this.wind.a) * r.x + Math.cos(this.wind.a) * r.y > 0 ? -1 : 1;
    return V(at.x + r.x * x - f.x * z.y, at.y + r.y * x - f.y * z.y);
  }

  // ---------------------------------------------------------------- ships
  _raise(side, units, at, put = []) {
    const out = [],
      left = this._ships(units),
      bands = [];
    for (const q of put) {
      const n = Math.min(left[q.k] || 0, Math.round(q.n) || 0);
      if (!(n > 0) || !SEA_ZONES[q.z]) continue;
      bands.push([q.k, n, q]);
      left[q.k] -= n;
    }
    for (const k of KINDS)
      if (left[k] > 0) bands.push([k, left[k], { z: { carry: 'TR', carrier: 'TR', siege: 'RS', escort: 'LW' }[ship_row(k).role] || 'LN', form: '' }]);
    const heroes = Object.keys(units || {}).filter((k) => k.startsWith('hero_') && units[k] > 0),
      h = this.sides[side].hero,
      held = {};
    for (const [k, n, q] of bands) {
      const all = Math.ceil(n / this.scale),
        parts = Math.ceil(all / 7);
      let men = n,
        figs = all;
      for (let x = parts; x > 0; x--) {
        const p = this.spot(side, q.z, at),
          g = new Squadron(this.groups.length, side, k, p),
          m = Math.ceil(figs / x);
        g.nr = out.length; // its number on its own side
        this.groups.push(g);
        g.zone = q.z;
        g.form = SEA_FORMS[q.form] ? q.form : 'line';
        const f = this.front[side],
          r = V(-f.y, f.x),
          row = (held[q.z] = (held[q.z] || 0) + 1) - 1; // a second group in the same zone stands behind the first
        for (let y = 0; y < m; y++) {
          const u = (y - (m - 1) / 2) * SEA_FORMS[g.form].gap * (g.form === 'loose' ? 0.8 : 1),
            c = Math.min(this.scale, men);
          men -= c;
          const w = this._near_wet(V(p.x + r.x * u - f.x * row * 5, p.y + r.y * u - f.y * row * 5));
          g.men.push(this._add(KINDS.indexOf(k), side, w, g, c));
        }
        figs -= m;
        g.n0 = g.start = g.alive = g.men.length;
        g.speed = ROW[KINDS.indexOf(k)].speed;
        g.runs = g.speed * 1.25;
        const M = this.makes[side];
        g.nerve = g.nerve0 = clamp(0.7 * (M?.heart ?? 1) + (M ? M.nerve + WAR.rank.nerve * M.rank(k) : 0), 0.2, 1);
        out.push(g);
      }
    }
    // the flagship: the dearest fighting ship; a hero stands on it, others on the next ones
    const mine = out.flatMap((g) => g.men).sort((a, b) => this._price(b) - this._price(a) || a - b);
    if (this.flag[side] < 0 || !this._up(this.flag[side])) this.flag[side] = mine[0] ?? -1;
    const L = [];
    if (h && mine.length) L.push({ id: String(typeof h === 'string' ? h : h.id || h.name).replace('hero_', ''), level: h.level || 1 });
    for (const k of heroes) if (!L.some((q) => 'hero_' + q.id === k)) L.push({ id: k.slice(5), level: 1 });
    L.forEach((q, x) => {
      const i = mine[x % Math.max(1, mine.length)];
      if (i === undefined || this.heroes[side][q.id]) return;
      this.heroes[side][q.id] = { i, level: q.level, state: 'well' };
      this.tally[side].came['hero_' + q.id] = 1;
    });
    return out;
  }
  _price(i) {
    const r = this.row(i);
    return r.role === 'carry' || r.role === 'siege' ? r.price / 4 : r.price;
  }
  _add(k, side, p, g, many) {
    if (this.n >= this.cap) this._room(this.cap * 2);
    const i = this.n++,
      r = ROW[k],
      S = this.sides[side],
      M = this.makes[side],
      share = many / this.scale;
    this.px[i] = this.qx[i] = p.x;
    this.py[i] = this.qy[i] = p.y;
    this.face[i] = Math.atan2(this.front[side].x, this.front[side].y);
    this.kind[i] = k;
    this.team[i] = this.from_[i] = side;
    this.group[i] = g.id;
    this.many[i] = many;
    this.top[i] = r.hp * share * (S.kit === 'sea' ? 1.1 : 1) * (M ? 1 + WAR.rank.health * M.rank(r.id) : 1);
    this.hp[i] = this.top[i] * clamp(S.hull ?? 1, 0.3, 1);
    this.lv[i] = share * (M ? M.harm * M.guns * (1 + WAR.rank.harm * M.rank(r.id)) : 1);
    this.turn[i] = r.turn;
    const cargo = r.role === 'carry' ? (S.cargo === undefined ? 0.15 : clamp(S.cargo, 0, 1)) : 1; // how full of soldiers the transports are
    this.crew[i] = (r.men * cargo + r.crew * SEA.board.crew) * share;
    this.plane[i] = r.planes || 0;
    this.sortie[i] = this.t + this.rnd() * SEA.planes.every;
    this.lock[i] = this.tgt[i] = -1;
    this.v[i] = r.speed * 0.5;
    this.coolL[i] = this.coolR[i] = r.every * (0.2 + 0.6 * this.rnd());
    this.dived[i] = r.hidden ? 1 : 0;
    this.pz[i] = this.qz[i] = r.hidden ? -0.9 : 0;
    this.born[i] = this.t;
    const c = this.tally[side].came;
    c[r.id] = (c[r.id] || 0) + many;
    return i;
  }
  _up(i) {
    return i >= 0 && this.act[i] < DIE;
  }
  // Somebody who fights: afloat, not running, not a prize on its way home.
  _fights(i) {
    return this.act[i] < DIE && !this.flee[i] && !this.taken[i];
  }
  hull(i) {
    return clamp(this.hp[i] / this.top[i], 0, 1);
  }
  _worth(s) {
    let v = 0;
    for (const i of this.live)
      if (this.team[i] === s && this._fights(i)) v += this.row(i).price * (this.many[i] / this.scale) * (0.3 + 0.7 * this.hull(i));
    return v;
  }
  strength(s) {
    return this.worth0[s] ? this._worth(s) / this.worth0[s] : 0;
  }
  // Can this side see the ship? Its own always.
  seen(i, side) {
    if (this.team[i] === side || !this.dived[i]) return true;
    const r = this.row(i),
      k = r.hidden === 2 ? 0.7 : 1;
    for (const j of this.live) {
      if (this.team[j] !== side) continue;
      const q = this.row(j),
        d = Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]);
      if (d < (q.role === 'escort' ? SEA.under.look * (q.sub ? 1.25 : 1) : SEA.under.near) * k) return true;
    }
    return false;
  }
  _count() {
    this.live.length = 0;
    for (let i = 0; i < this.n; i++) if (this.act[i] < DIE) this.live.push(i);
    for (const g of this.groups) {
      let x = 0,
        y = 0,
        n = 0,
        h = 0;
      for (let k = g.men.length - 1; k >= 0; k--) if (this.act[g.men[k]] >= DIE || this.group[g.men[k]] !== g.id) g.men.splice(k, 1);
      for (const i of g.men) {
        x += this.px[i];
        y += this.py[i];
        n++;
        h += this.hull(i);
      }
      g.alive = n;
      // nobody follows a ship that runs: those stand last
      if (g.men.some((i) => this.flee[i])) g.men = [...g.men.filter((i) => !this.flee[i]), ...g.men.filter((i) => this.flee[i])];
      g.leader = g.men[0] ?? -1;
      if (n) {
        g.p.x = x / n;
        g.p.y = y / n;
        g.dir.x = Math.sin(this.face[g.leader]);
        g.dir.y = Math.cos(this.face[g.leader]);
      }
    }
  }

  // ================================================================ a step
  step() {
    if (this.over !== '') return;
    if (this.setting) {
      for (const _ of this.setting);
      this.setting = null;
    }
    this.t = ++this.tick * DT;
    const n = this.n,
      { px, py, pz, qx, qy, qz } = this;
    for (let i = 0; i < n; i++) {
      qx[i] = px[i];
      qy[i] = py[i];
      qz[i] = pz[i];
    }
    if (this.tick % 10 === 0) this._count();
    for (const s of [0, 1]) if (this.tick % 20 === (s ^ this.first) * 10) this.minds[s].tick();
    for (const i of this.live) {
      if (this.act[i] >= DIE) continue;
      if ((this.tick + i) % 10 === 0) this._think(i);
      this._sail(i);
      if (this.lock[i] < 0) this._guns(i);
    }
    this._fly();
    this._decks();
    if (this.tick % 20 === 5) this._burn();
    if (this.tick % 20 === 15) this._mood();
    for (let i = 0; i < n; i++) if (this.act[i] === DIE && this.t - this.act_t[i] > 8) this.act[i] = GONE;
    if (this.tick % 100 === 0) this._story();
    if (this.tick % 20 === 0) this._judge();
  }

  // ---------------------------------------------------------------- where to
  _foe(i, want = null, far = 999) {
    let best = -1,
      bv = 0;
    const s = this.team[i],
      k = this.kind[i],
      g = this.groups[this.group[i]],
      x = this.px[i],
      y = this.py[i];
    for (const j of this.live) {
      if (this.team[j] === s || this.act[j] >= DIE || this.taken[j] || (want && !want.includes(this.row(j).role))) continue;
      const d = Math.hypot(this.px[j] - x, this.py[j] - y);
      if (d > far || (this.dived[j] && !this.seen(j, s))) continue;
      let v = (WHEEL[k][this.kind[j]] * (1.5 - this.hull(j) * 0.7)) / (d + 7);
      if (this.group[j] === g.focus) v *= 2.2;
      if (this.flee[j]) v *= 0.35;
      if (this.lock[j] >= 0) v *= 0.4;
      if (v > bv) {
        bv = v;
        best = j;
      }
    }
    return best;
  }
  _think(i) {
    const g = this.groups[this.group[i]],
      r = this.row(i),
      s = this.team[i],
      o = g.order,
      t = this.t;
    if (this.lock[i] >= 0) return;
    if (r.hidden && !this.dived[i] && t > this.up[i]) this.dived[i] = 1;
    // hurt, beaten or told to: home
    if (!this.flee[i] && !this.taken[i] && !r.once && this.hull(i) < SEA.hurt && this.sides[s].plan?.leave !== 0 && !this.free_[i])
      this._turn_away(i);
    if (this.flee[i] || this.taken[i] || g.quit || g.state === 'rout') return this._home(i);
    if (this.pass[i]) return this._to(i, this.exit[1 - s], 1);
    const head = g.leader === i || g.form === 'loose',
      lead = g.leader;
    let j = (this.tgt[i] = this._foe(i));
    if (r.role === 'escort' || o.do === 'guard' || o.do === 'screen') {
      const u = this._foe(i, ['under'], 24); // small ships look after hidden ones and fire boats first
      if (u >= 0) {
        this.tgt[i] = u;
        if (o.do !== 'go' && o.do !== 'back') return this._duel(i, u, 0.45);
      }
    }
    switch (o.do) {
      case 'go':
      case 'back':
      case 'hold': {
        const p = o.p || g.a;
        if (!head) return this._follow(i, g);
        const d = Math.hypot(p.x - this.px[i], p.y - this.py[i]);
        if (d < 5) o.done = true;
        if (o.done && j >= 0 && Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]) < r.range * 1.05) return this._show(i, j, 0.3);
        return this._to(i, p, o.done ? 0.35 : 1);
      }
      case 'pass':
        this.pass[i] = 1;
        return;
      case 'board': {
        const want = this.groups[o.group],
          q = want?.alive && want.side !== s ? this._nearest(i, want.men) : this._foe(i, ['main', 'siege', 'carry', 'carrier', 'escort']);
        if (q < 0) return this._idle(i, g);
        this.tgt[i] = q;
        return this._catch(i, q);
      }
      case 'ram':
      case 'strike': {
        const q = this._prey(i);
        if (q < 0) return this._idle(i, g);
        this.tgt[i] = q;
        if (r.once) return this._catch(i, q);
        if (t < this.up[i]) return this._to(i, V(this.px[i] * 2 - this.px[q], this.py[i] * 2 - this.py[q]), 1); // after the blow: away
        const d = Math.hypot(this.px[q] - this.px[i], this.py[q] - this.py[i]);
        return d > r.range * 0.75 ? this._catch(i, q) : this._show(i, q, 0.5);
      }
      case 'cross':
        return head ? this._cross(i, g) : this._follow(i, g);
      case 'guard':
      case 'screen':
        return this._guard(i, g);
      case 'loose':
      case 'attack':
      case 'charge':
      case 'chase':
      case 'duel': {
        if (r.role === 'carry' || r.role === 'carrier') return this._idle(i, g);
        const want = this.groups[o.group];
        if (want?.alive && want.side !== s && g.leader === i) j = this._nearest(i, want.men);
        if (j < 0) j = this._foe(i);
        if (j < 0) return this._idle(i, g);
        const fast = t < g.fast || o.do === 'charge',
          near = o.do === 'loose' ? 0.95 : fast ? 0.35 : (o.near ?? 0.7);
        if (!head && lead !== i && o.do !== 'chase') {
          // the line follows its first ship, but nobody stays out of the fight for the line's sake
          const d = Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]);
          if (d < r.range * 1.15 || Math.hypot(this.px[lead] - this.px[i], this.py[lead] - this.py[i]) < 26) return this._follow(i, g);
        }
        return this._duel(i, j, near);
      }
    }
    this._idle(i, g);
  }
  _nearest(i, men) {
    let best = -1,
      bd = Infinity;
    for (const j of men) {
      const d = Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]);
      if (this.act[j] < DIE && d < bd && this.seen(j, this.team[i])) {
        bd = d;
        best = j;
      }
    }
    return best;
  }
  // What a hidden ship or a fire boat goes for: big, near, without small ships beside it.
  _prey(i) {
    let best = -1,
      bv = 0;
    const s = this.team[i];
    for (const j of this.live) {
      if (this.team[j] === s || this.act[j] >= DIE || this.taken[j] || this.flee[j]) continue;
      const q = this.row(j);
      if (q.once || q.hidden) continue;
      let v = (WHEEL[this.kind[i]][this.kind[j]] * Math.min(q.price, 600)) / (Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]) + 14);
      for (const k of this.live)
        if (this.team[k] !== s && this.row(k).role === 'escort' && Math.hypot(this.px[k] - this.px[j], this.py[k] - this.py[j]) < 9) v *= 0.8;
      if (this.burn[j] > this.t) v *= 0.4;
      if (j === this.tgt[i]) v *= 1.4;
      if (v > bv) {
        bv = v;
        best = j;
      }
    }
    return best;
  }
  _set(i, h, v) {
    if (this.land_) h = this._free(i, h);
    this.wv[i] = v;
    this.wh[i] = h;
  }
  // The heading nearest to h that has water ahead.
  _free(i, h) {
    const x = this.px[i],
      y = this.py[i];
    for (let k = 0; k < 18; k++) {
      const a = h + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35;
      if (this._clear(x, y, x + Math.sin(a) * 7, y + Math.cos(a) * 7)) return a;
    }
    return h;
  }
  _to(i, p, v = 1) {
    const q = this._way(this.px[i], this.py[i], p.x, p.y),
      dx = q.x - this.px[i],
      dy = q.y - this.py[i],
      d = Math.hypot(dx, dy);
    if (d < 3 && v < 1) return this._set(i, this.face[i] + 0.6, SEA.slow);
    this._set(i, Math.atan2(dx, dy), v);
  }
  // Straight at where it will be.
  _catch(i, j) {
    const d = Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]),
      lead = Math.min(4, d / Math.max(1, this.v[i] + 0.5));
    this._to(i, V(this.px[j] + Math.sin(this.face[j]) * this.v[j] * lead * 0.8, this.py[j] + Math.cos(this.face[j]) * this.v[j] * lead * 0.8), 1);
  }
  // Side on to it, no nearer, no farther.
  _show(i, j, v) {
    const b = Math.atan2(this.px[j] - this.px[i], this.py[j] - this.py[i]),
      l = turn_of(b - Math.PI / 2 - this.face[i]),
      r = turn_of(b + Math.PI / 2 - this.face[i]);
    this._set(i, this.face[i] + (Math.abs(l) < Math.abs(r) ? l : r), v);
  }
  _duel(i, j, near) {
    const r = this.row(i),
      d = Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]),
      R = r.range * this._reach,
      D = Math.max(near * R, r.min ? r.min + 3 : 2.6),
      b = Math.atan2(this.px[j] - this.px[i], this.py[j] - this.py[i]);
    if (d > R * 1.5 || (d > 6 && !this._clear(this.px[i], this.py[i], this.px[j], this.py[j]))) return this._to(i, V(this.px[j], this.py[j]), 1);
    const tilt = clamp((d - D) / (0.4 * D + 1), -0.8, 0.95) * (Math.PI / 2), // towards it or away from it
      a = b - (Math.PI / 2 - tilt),
      c = b + (Math.PI / 2 - tilt),
      da = Math.abs(turn_of(a - this.face[i])),
      dc = Math.abs(turn_of(c - this.face[i]));
    let h = da < dc ? a : c;
    // the edge and the shore: rather the other way round
    const x = this.px[i] + Math.sin(h) * 9,
      y = this.py[i] + Math.cos(h) * 9;
    if (!this.wet(x, y)) h = h === a ? c : a;
    this._set(i, h, 1);
  }
  // Ahead of their first ship and square across its way.
  _cross(i, g) {
    let e = this.groups[g.order.group];
    if (!e?.alive || e.side === g.side) e = this._line_of(1 - g.side, g.p);
    if (!e) return this._idle(i, g);
    const j = e.leader,
      R = this.row(i).range * this._reach,
      hx = Math.sin(this.face[j]),
      hy = Math.cos(this.face[j]),
      ux = this.px[i] - this.px[j],
      uy = this.py[i] - this.py[j],
      ahead = ux * hx + uy * hy,
      over = ux * hy - uy * hx, // to its right
      D = R * (R > 20 ? 0.75 : 0.55);
    if (Math.hypot(ux, uy) > R * 2.2) return this._to(i, V(this.px[j] + hx * (D + this.v[j] * 5), this.py[j] + hy * (D + this.v[j] * 5)), 1);
    if (ahead < D * 0.3) return this._duel(i, j, 0.6); // it is past: a fight side by side
    if (Math.abs(over) > R * 0.75) g.side_ = over > 0 ? -1 : 1;
    const w = clamp((D - ahead) / 8, -0.9, 0.9);
    this._to(i, V(this.px[i] + (hy * g.side_ + hx * w) * 12, this.py[i] + (-hx * g.side_ + hy * w) * 12), 1);
  }
  _line_of(s, p) {
    let best = null,
      bv = 0;
    for (const g of this.groups) {
      if (g.side !== s || !g.alive || g.quit || g.state === 'rout' || !this._fights(g.leader)) continue;
      const v = ((g.role === 'main' ? 3 : g.role === 'escort' ? 1 : 0.6) * (1 + g.alive * 0.2)) / (dist(p, g.p) + 12);
      if (v > bv) {
        bv = v;
        best = g;
      }
    }
    return best;
  }
  _follow(i, g) {
    const x = g.men.indexOf(i),
      a = g.men[Math.max(0, x - 1)],
      gap = SEA_FORMS[g.form].gap;
    if (g.form === 'line') {
      const tx = this.px[a] - Math.sin(this.face[a]) * gap,
        ty = this.py[a] - Math.cos(this.face[a]) * gap,
        d = Math.hypot(tx - this.px[i], ty - this.py[i]);
      if (d < 2.2)
        return this._set(i, this.face[a], clamp(this.v[a] / this.row(i).speed + (this._ahead(i, tx, ty) > 0 ? 0.15 : -0.15), SEA.slow, 1.15));
      return this._to(i, V(tx, ty), 1.15);
    }
    const L = g.leader,
      k = (x % 2 ? 1 : -1) * Math.ceil(x / 2) * gap,
      h = this.face[L],
      tx = this.px[L] + Math.cos(h) * k,
      ty = this.py[L] - Math.sin(h) * k;
    if (Math.hypot(tx - this.px[i], ty - this.py[i]) < 2) return this._set(i, h, clamp(this.v[L] / this.row(i).speed, SEA.slow, 1.15));
    this._to(i, V(tx, ty), 1.1);
  }
  _ahead(i, x, y) {
    return (x - this.px[i]) * Math.sin(this.face[i]) + (y - this.py[i]) * Math.cos(this.face[i]);
  }
  // Round somebody: the transports, the big ones, or whom the order names. Whoever comes near is met.
  _guard(i, g) {
    const o = g.order,
      s = g.side;
    let e = this.groups[o.group];
    if (!e?.alive || e.side !== s || e === g) {
      e = null;
      let bv = 0;
      for (const q of this.groups) {
        if (q.side !== s || !q.alive || q === g || q.quit || q.state === 'rout') continue;
        const v = { main: 3, carrier: 4, carry: 2, siege: 1.5 }[q.role] || 0;
        if (v * q.alive > bv) {
          bv = v * q.alive;
          e = q;
        }
      }
    }
    if (!e) {
      const j = this._foe(i);
      return j < 0 ? this._idle(i, g) : this._duel(i, j, 0.7);
    }
    const j = this._foe(i, null, 60);
    if (j >= 0 && Math.hypot(this.px[j] - e.p.x, this.py[j] - e.p.y) < (o.do === 'screen' ? 34 : 22)) return this._duel(i, j, 0.75);
    const x = g.men.indexOf(i),
      f = this.front[s],
      a = Math.atan2(f.x, f.y) + (x - (g.men.length - 1) / 2) * 0.7 + (g.nr % 3) - 1;
    this._to(i, this._near_wet(V(e.p.x + Math.sin(a) * 9, e.p.y + Math.cos(a) * 9)), 0.9);
  }
  // Nothing to do: behind the others, on the side away from them.
  _idle(i, g) {
    const s = g.side,
      f = this.front[s];
    let x = 0,
      y = 0,
      n = 0;
    for (const q of this.groups)
      if (q.side === s && q.alive && q !== g && (q.role === 'main' || q.role === 'escort')) {
        x += q.p.x * q.alive;
        y += q.p.y * q.alive;
        n += q.alive;
      }
    const back = g.role === 'carrier' ? 24 : 17,
      p = n ? V(x / n - f.x * back, y / n - f.y * back) : g.a,
      j = this.tgt[i],
      d = j < 0 ? 99 : Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]);
    if (g.role !== 'escort' && g.role !== 'main' && d < 12)
      return this._to(i, this._near_wet(V(this.px[i] * 2 - this.px[j], this.py[i] * 2 - this.py[j])), 1);
    if (g.leader !== i) return this._follow(i, g);
    this._to(i, this._near_wet(p), 0.6);
  }
  _home(i) {
    this._to(i, this.exit[this.team[i]], 1);
  }
  _turn_away(i) {
    this.flee[i] = 1;
    this.events.push({ e: 'turn_away', i, p: V(this.px[i], this.py[i]), side: this.team[i] });
  }

  // ---------------------------------------------------------------- moving
  wind_k(h) {
    const c = Math.cos(h - this.wind.a),
      [a, b, d] = SEA.wind,
      k = c > 0 ? b + (a - b) * c : b + (b - d) * c;
    return 1 + (k - 1) * clamp(this.wind.v * 2, 0, 1);
  }
  _sail(i) {
    const { px, py, v, face, act } = this,
      r = this.row(i),
      g = this.groups[this.group[i]],
      s = this.team[i];
    if (this.lock[i] >= 0) {
      v[i] *= 0.9;
      act[i] = STRIKE;
      return;
    }
    const fast = this.t < g.fast ? 1.35 : 1,
      top =
        r.speed *
        (0.55 + 0.45 * Math.min(1, this.hull(i) * 1.6)) *
        (this.makes[s]?.speed ?? 1) *
        sea_ship_k(this) *
        (r.wind ? this.wind_k(face[i]) : 1) *
        fast *
        (this.taken[i] ? 0.7 : 1),
      want = Math.max(SEA.slow, this.wv[i]) * top;
    v[i] += clamp(want - v[i], -r.speed * 0.25 * DT, r.speed * 0.3 * DT);
    const hero = this.heroes_near(i),
      swing = this.turn[i] * hero.turn * DT * (0.5 + 0.5 * Math.min(1, v[i] / r.speed));
    face[i] = turn_of(face[i] + clamp(turn_of(this.wh[i] - face[i]), -swing, swing));
    let vx = Math.sin(face[i]) * v[i],
      vy = Math.cos(face[i]) * v[i];
    // hulls keep apart
    for (const j of this.live) {
      if (j === i || this.act[j] >= DIE) continue;
      const dx = px[i] - px[j],
        dy = py[i] - py[j],
        d2 = dx * dx + dy * dy;
      if (d2 > 9 || d2 < 1e-6 || (this.dived[i] !== this.dived[j] && this.team[i] !== this.team[j])) continue;
      const d = Math.sqrt(d2);
      if (this.team[j] !== s && d < SEA.board.near) this._touch(i, j);
      if (this.lock[i] >= 0 || act[i] >= DIE) return;
      vx += (dx / d) * (3 - d) * 0.9;
      vy += (dy / d) * (3 - d) * 0.9;
    }
    let x = px[i] + vx * DT,
      y = py[i] + vy * DT;
    if (!this.wet(x, y)) {
      if (this.wet(x, py[i])) y = py[i];
      else if (this.wet(px[i], y)) x = px[i];
      else {
        x = px[i];
        y = py[i];
        v[i] *= 0.8;
        if (!this.wet(x, y)) {
          const q = this._near_wet(V(x, y));
          x = q.x;
          y = q.y;
        }
      }
    }
    px[i] = x;
    py[i] = y;
    this.pz[i] += clamp((this.dived[i] ? -0.9 : 0) - this.pz[i], -0.03, 0.03);
    act[i] = this.flee[i] ? FLEE : this.t - this.act_t[i] < 0.5 && act[i] === SHOOT ? SHOOT : v[i] > 0.3 ? WALK : STAND;
  }
  heroes_near(i) {
    const s = this.team[i];
    NEAR.turn = NEAR.harm = 1;
    for (const id in this.heroes[s]) {
      const h = this.heroes[s][id];
      if (h.state !== 'well' || !this._up(h.i) || Math.hypot(this.px[h.i] - this.px[i], this.py[h.i] - this.py[i]) > 15) continue;
      NEAR.turn = 1.15;
      NEAR.harm = Math.max(NEAR.harm, 1 + 0.04 * h.level);
    }
    return NEAR;
  }
  // Two hulls of different sides touch.
  _touch(i, j) {
    const r = this.row(i),
      g = this.groups[this.group[i]],
      o = g.order.do;
    if (r.once) {
      if (this.row(j).once || this.flee[i]) return;
      return this._blaze(i, j);
    }
    if (this.flee[i]) return; // who runs starts nothing new
    if (r.ram && this._ahead(i, this.px[j], this.py[j]) > 0.5 && this.t > this.up[i] && (o === 'charge' || o === 'ram' || this.t < g.fast)) {
      this.up[i] = this.t + 20;
      this.events.push({ e: 'ram', i, j, p: V(this.px[j], this.py[j]) });
      this.hurt(j, r.ram * AGE_K ** (r.age - 1), i, 'ram');
    }
    if (o === 'board' && this.lock[j] < 0 && !this.dived[j] && !this.row(j).once && r.age <= 3 && this.row(j).age <= 3 && this.t > this.up[i] && !this.taken[i])
      this._hook(i, j);
  }
  _blaze(i, j) {
    this.act[i] = DIE;
    this.act_t[i] = this.t;
    this._dead(i);
    this.events.push({ e: 'blaze', i, j, p: V(this.px[i], this.py[i]) });
    if (this.rnd() > SEA.ram) return this.events.push({ e: 'missed', i, j, p: V(this.px[i], this.py[i]) });
    const r = this.row(i);
    this._light(j, i);
    this.hurt(j, r.dmg * WHEEL[this.kind[i]][this.kind[j]] * this.lv[i], i, 'fire');
    for (const k of this.live)
      if (
        k !== j &&
        this.team[k] !== this.from_[i] &&
        this._up(k) &&
        Math.hypot(this.px[k] - this.px[j], this.py[k] - this.py[j]) < SEA.fire.near &&
        this.rnd() < 0.4
      )
        this._light(k, i);
  }

  // ---------------------------------------------------------------- guns
  _guns(i) {
    const { coolL, coolR } = this,
      r = this.row(i),
      g = this.groups[this.group[i]],
      load = DT * (this.t >= g.fast && this.t < g.slow ? 0.65 : 1) * (this.flee[i] ? 0.6 : 1);
    if (r.once || this.taken[i] || !r.every) return;
    if (coolL[i] > 0) coolL[i] -= load;
    if (coolR[i] > 0) coolR[i] -= load;
    if (r.planes) this._launch(i, r);
    if ((this.tick + i) % 5 || (coolL[i] > 0 && coolR[i] > 0)) return;
    if (r.hidden && this.dived[i] === 0 && this.t < this.up[i]) return;
    if (r.hidden && !['strike', 'attack', 'charge', 'loose', 'duel', 'chase'].includes(g.order.do)) return;
    const sides = r.age <= 3 && !r.hidden;
    for (const q of sides ? [0, 1] : [2]) {
      const cool = q === 1 ? coolR : coolL;
      if (cool[i] > 0) continue;
      const j = this._aim(i, r, q);
      if (j < 0) continue;
      this._shoot(i, j, r, 1);
      cool[i] = r.every * (0.9 + 0.2 * this.rnd());
      if (!sides) coolR[i] = cool[i];
    }
  }
  // The best target of one side of the ship. q: 0 left, 1 right, 2 all round
  _aim(i, r, q) {
    const { px, py, face } = this,
      s = this.team[i],
      R = r.range * this._reach,
      g = this.groups[this.group[i]],
      arc = Math.sin(SEA.arc * RAD + 1e-6);
    let best = -1,
      bv = 0;
    for (const j of this.live) {
      if (this.team[j] === s || this.act[j] >= DIE || this.taken[j]) continue;
      const dx = px[j] - px[i],
        dy = py[j] - py[i],
        d = Math.hypot(dx, dy);
      if (d > R || (r.min && d < r.min)) continue;
      if (q < 2) {
        const over = (dx * Math.cos(face[i]) - dy * Math.sin(face[i])) / (d || 1); // 1 = square to the right
        if ((q ? over : -over) < Math.sqrt(1 - arc * arc)) continue;
      }
      const e = this.row(j);
      if (r.hidden && (e.hidden || e.once)) continue;
      if (this.dived[j] && (d > SEA.under.deep || !this.seen(j, s))) continue;
      let v =
        (WHEEL[this.kind[i]][this.kind[j]] *
          (e.hidden && r.role !== 'escort' ? 0.35 : 1) *
          (1.6 - this.hull(j)) *
          (0.4 + Math.min(1, e.price / 300))) /
        (d + 6);
      if (e.once) v *= 4;
      if (e.hidden && r.role === 'escort') v *= 3;
      if (this.group[j] === g.focus || j === this.tgt[i]) v *= 1.8;
      if (this.lock[j] >= 0) v *= 0.3; // our own men are on it
      if (this.flee[j]) v *= 0.5;
      if (v > bv && (r.age > 3 || this._clear(px[i], py[i], px[j], py[j]))) {
        bv = v;
        best = j;
      }
    }
    return best;
  }
  _shoot(i, j, r, k) {
    const { px, py } = this,
      d = Math.hypot(px[j] - px[i], py[j] - py[i]),
      g = this.groups[this.group[i]],
      R = r.range * this._reach,
      ax = Math.abs(((px[j] - px[i]) * Math.sin(this.face[j]) + (py[j] - py[i]) * Math.cos(this.face[j])) / (d || 1)),
      raked = ax > 0.86 && r.age <= 4 && !r.hidden,
      kind = r.hidden ? 'torpedo' : KINDS_OF_SHOT[r.age - 1][r.role === 'siege' ? 1 : 0],
      smoke = this._smoke(px[i], py[i], px[j], py[j]) ? 0.35 : 1;
    let dmg =
      r.dmg *
      (r.hidden ? SEA.under.harm : SEA.harm)[this.age - 1] *
      this.lv[i] *
      (0.35 + 0.65 * this.hull(i)) *
      (1 - 0.4 * (d / R)) *
      WHEEL[this.kind[i]][this.kind[j]] *
      (0.75 + 0.5 * this.rnd()) *
      k *
      smoke;
    if (this.row(j).hidden) dmg *= r.role === 'escort' ? SEA.under.hunt : 0.35;
    if (raked) dmg *= SEA.rake;
    if (this.t < g.fast && d < R * 0.65) dmg *= 2.2;
    if (this.t < g.hard) dmg *= 1.3;
    if (!r.hidden) dmg *= sea_shot_k(this);
    dmg *= this.heroes_near(i).harm;
    if (g.nerve < 0.35) dmg *= 0.9;
    const speed = kind === 'torpedo' ? 7 : kind === 'missile' ? 24 : kind === 'rail' ? 60 : kind === 'lance' ? 400 : 26,
      t1 = this.t + Math.max(0.1, d / speed),
      from = { x: px[i], y: kind === 'torpedo' ? -0.4 : 1, z: py[i] };
    this.shots.push({
      kind,
      from,
      to: { x: px[j], y: kind === 'torpedo' ? -0.4 : 0.6, z: py[j] },
      t0: this.t,
      t1,
      i: j,
      by: i,
      dmg,
      raked,
      team: this.team[i],
      n: Math.max(1, Math.round(r.crew / 12)),
    });
    this.events.push({ e: 'shot', kind, p: V(px[i], py[i]), y: 1, i, j });
    this.act[i] = SHOOT;
    this.act_t[i] = this.t;
    if (r.hidden) {
      this.dived[i] = 0;
      this.up[i] = this.t + SEA.under.up;
      this.events.push({ e: 'torpedo', i, p: V(px[i], py[i]) });
    }
  }
  _smoke(ax, ay, bx, by) {
    for (const s of this.smokes) {
      const dx = bx - ax,
        dy = by - ay,
        k = clamp(((s.p.x - ax) * dx + (s.p.y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (Math.hypot(ax + dx * k - s.p.x, ay + dy * k - s.p.y) < s.r) return true;
    }
    return false;
  }
  // Guns against the sky near a spot.
  _sky(s, x, y) {
    let v = 0;
    for (const j of this.live)
      if (this.team[j] === s && this.row(j).sky && this._up(j) && Math.hypot(this.px[j] - x, this.py[j] - y) < 13)
        v += this.row(j).sky * (0.4 + 0.6 * this.hull(j)) * (this.many[j] / this.scale);
    return v;
  }
  _launch(i, r) {
    if (this.t < this.sortie[i] || this.plane[i] < 1 || this.flee[i]) return;
    this.sortie[i] = this.t + 1;
    const s = this.team[i];
    let best = -1,
      bv = 0;
    for (const j of this.live) {
      if (this.team[j] === s || this.taken[j] || this.act[j] >= DIE || (this.dived[j] && !this.seen(j, s))) continue;
      const d = Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]);
      if (d > SEA.planes.reach) continue;
      const v =
        (WHEEL[this.kind[i]][this.kind[j]] *
          this.row(j).price *
          (1.5 - this.hull(j)) *
          (this.group[j] === this.groups[this.group[i]].focus ? 2 : 1)) /
        (1 + 0.15 * this._sky(1 - s, this.px[j], this.py[j]));
      if (v > bv) {
        bv = v;
        best = j;
      }
    }
    if (best < 0) return;
    this.sortie[i] = this.t + SEA.planes.every;
    const n = Math.round(this.plane[i]),
      dmg = 12 * (n / 12) ** 0.6 * SEA.planes.dmg * AGE_K ** (r.age - 1) * SEA.harm[this.age - 1] * this.lv[i] * WHEEL[this.kind[i]][this.kind[best]];
    this.shots.push({
      kind: 'planes',
      from: { x: this.px[i], y: 2, z: this.py[i] },
      to: { x: this.px[best], y: 6, z: this.py[best] },
      t0: this.t,
      t1: this.t + SEA.planes.there,
      i: best,
      by: i,
      dmg,
      raked: false,
      team: s,
      n,
    });
    this.events.push({ e: 'flyby', role: 'strike', from: V(this.px[i], this.py[i]), to: V(this.px[best], this.py[best]), n, lost: 0, side: s });
  }
  _fly() {
    const S = this.shots;
    for (let k = 0; k < S.length;) {
      const q = S[k],
        j = q.i;
      if (this._up(j)) {
        q.to.x = this.px[j];
        q.to.z = this.py[j];
      }
      if (q.t1 > this.t) {
        k++;
        continue;
      }
      S[k] = S[S.length - 1];
      S.pop();
      const p = V(q.to.x, q.to.z);
      let dmg = q.dmg;
      if (q.kind === 'planes' || q.kind === 'missile') {
        const M = q.kind === 'planes' ? SEA.planes : SEA.missile;
        let stop = clamp(M.sky * this._sky(1 - q.team, p.x, p.y), 0, M.most);
        const shot = stop; // decoys only make them miss
        if (this.t < this.decoy[1 - q.team]) {
          stop = 1 - (1 - stop) * 0.35;
          if (this._up(j) && this.team[j] !== q.team) this._deed(1 - q.team, 'decoys', (dmg * 0.65) / Math.max(1, this.top[j]), j);
        }
        dmg *= 1 - stop;
        if (q.kind === 'planes') {
          const lost = Math.round(q.n * shot * 0.5);
          this.plane[q.by] = Math.max(0, this.plane[q.by] - lost);
          if (lost) this.events.push({ e: 'planes_lost', p, n: lost, side: q.team });
        } else if (stop > 0.2 && this.rnd() < stop) this.events.push({ e: 'stopped', p, side: 1 - q.team });
      }
      if (!this._up(j) || (this.team[j] === q.team && q.kind !== 'planes')) {
        this.events.push({ e: 'splash', p });
        continue;
      }
      if (this.team[j] === q.team) continue;
      this.events.push({ e: 'ship_hit', i: j, by: q.by, kind: q.kind, p, y: 0.6, raked: q.raked });
      const f = SEA.fire;
      if (q.kind !== 'torpedo' && this.rnd() < f.chance * clamp((dmg / this.top[j]) * 12, 0, 1) * (this.rain ? 0.4 : 1)) this._light(j, q.by);
      if (q.raked) this._deed(q.team, 'rake', (dmg * (1 - this.row(j).armour) * (1 - 1 / SEA.rake)) / this.top[j], j);
      this.hurt(j, dmg, q.by, q.kind === 'torpedo' ? 'torpedo' : q.kind === 'planes' ? 'planes' : 'guns');
    }
    for (let k = this.smokes.length - 1; k >= 0; k--) if (this.smokes[k].until < this.t) this.smokes.splice(k, 1);
  }
  _deed(s, key, v, j) {
    if (v > 0) this.deed[s][key] = (this.deed[s][key] || 0) + Math.min(v, 1) * this.many[j];
  }
  // by: index of the ship that did it
  hurt(j, dmg, by, how) {
    if (this.act[j] >= DIE || this.over !== '') return;
    const d = Math.min(this.hp[j], dmg * (how === 'fire' ? 1 : 1 - this.row(j).armour)),
      s = by >= 0 ? this.from_[by] : 1 - this.team[j];
    this.hp[j] -= d;
    this._deed(s, how, d / this.top[j], j);
    if (by >= 0) this._deed(s, 'role_' + this.row(by).role, d / this.top[j], j);
    if (this.hp[j] <= 0) this._sink(j, by, how);
  }
  _dead(i) {
    const k = this.row(i).id,
      T = this.tally[this.from_[i]].dead;
    T[k] = (T[k] || 0) + this.many[i];
  }
  _sink(i, by, how) {
    const s = this.team[i],
      p = V(this.px[i], this.py[i]),
      r = this.row(i);
    this.act[i] = DIE;
    this.act_t[i] = this.t;
    this._dead(i);
    this.men_lost[s] += this._men(i, 1 - SEA.board.crew);
    this.events.push({ e: 'sink', i, p, side: s, how });
    this._tell(
      1 - s,
      `${this._whose(s)} ${r.name.toLowerCase()} went down${{ fire: ' burning', torpedo: ' to a torpedo', planes: ' under planes', ram: ', rammed' }[how] || ''}`,
      r.price,
    );
    this._loss(i, s);
    if (this.lock[i] >= 0) this._unhook(i);
  }
  // Who goes down with a ship: a share of its own sailors, and who stands on deck (crew counts for a whole figure). A prize has only the second.
  _men(i, share) {
    return (this.from_[i] === this.team[i] ? this.row(i).crew * share * this.many[i] : 0) + this.crew[i] * this.scale;
  }
  _afraid(g, n) {
    g.nerve = Math.max(0, g.nerve - n);
  }
  // A ship is gone from its side, sunk or taken: hearts, flagship, heroes.
  _loss(i, s) {
    const g = this.groups[this.group[i]];
    g.lost++;
    this._afraid(g, 0.22 / Math.max(1, g.n0 / 3));
    for (const q of this.groups) if (q.side !== s && q.alive) q.nerve = Math.min(1, q.nerve + 0.03);
    for (const id in this.heroes[s]) {
      const h = this.heroes[s][id];
      if (h.i === i && h.state === 'well') {
        h.state = this.rnd() < 0.3 ? 'dead' : 'hurt';
        this.events.push({ e: 'hero_down', id, side: s, p: V(this.px[i], this.py[i]) });
      }
    }
    if (this.flag[s] === i) {
      this.flags_lost[s]++;
      for (const q of this.groups) if (q.side === s) this._afraid(q, 0.15);
      this._deed(1 - s, 'flag', 1, i);
      this.events.push({ e: 'flag_lost', side: s, i, p: V(this.px[i], this.py[i]) });
      this._tell(1 - s, `${this._whose(s)} flagship was lost`, 900);
      let best = -1;
      for (const j of this.live) if (this.team[j] === s && this._fights(j) && j !== i && (best < 0 || this._price(j) > this._price(best))) best = j;
      this.flag[s] = best;
    }
  }
  _whose(s) {
    return this.you < 0 ? (s ? "The attackers'" : "The defenders'") : s === this.you ? 'Your' : 'Their';
  }

  // ---------------------------------------------------------------- fire
  _light(j, by) {
    if (this.dived[j]) return;
    const f = SEA.fire;
    if (this.burn[j] < this.t) this.events.push({ e: 'ship_fire', i: j, p: V(this.px[j], this.py[j]) });
    this.burn[j] = this.t + f.secs * (this.rain ? 0.6 : 1);
    const old = this.fires.find((q) => q.i === j); // one fire a ship, however often it is hit
    if (old) Object.assign(old, { by, until: this.burn[j] });
    else this.fires.push({ i: j, by, p: V(this.px[j], this.py[j]), r: 1.6, y: 0.8, until: this.burn[j] });
  }
  _burn() {
    const f = SEA.fire,
      F = this.fires;
    for (let k = F.length - 1; k >= 0; k--) {
      const q = F[k],
        j = q.i;
      if (!this._up(j) || this.burn[j] < this.t || q.until < this.burn[j]) {
        F.splice(k, 1);
        continue;
      }
      q.p.x = this.px[j];
      q.p.y = this.py[j];
      const steel = this.row(j).age > 2 ? f.steel : 1;
      this.hurt(j, f.share * steel * this.top[j], q.by, 'fire');
      if (this.row(j).age > 2 || this.rain) continue;
      for (const i of this.live) {
        if (i === j || this.burn[i] > this.t || !this._up(i) || this.dived[i]) continue;
        const dx = this.px[i] - q.p.x,
          dy = this.py[i] - q.p.y,
          d = Math.hypot(dx, dy);
        if (d > f.near) continue;
        const down = (dx * Math.sin(this.wind.a) + dy * Math.cos(this.wind.a)) / (d || 1); // sparks fly with the wind
        if (this.rnd() < f.jump * (1 + down * clamp(this.wind.v * 2, 0, 1))) this._light(i, q.by);
      }
    }
  }

  // ---------------------------------------------------------------- deck to deck
  fighters(i) {
    const r = this.row(i),
      g = this.groups[this.group[i]];
    return (
      this.crew[i] *
      (r.board || 1) *
      (0.5 + 0.5 * this.hull(i)) *
      (this.sides[this.team[i]].boarders || 1) *
      (this.t < g.fast ? 1.25 : 1) *
      (0.7 + 0.5 * g.nerve)
    );
  }
  _hook(i, j) {
    const [a, b] = SEA.board.secs;
    this.lock[i] = j;
    this.lock[j] = i;
    this.hooks.push({ i, j, t0: this.t, t1: this.t + a + (b - a) * this.rnd() });
    this.events.push({ e: 'board', i, j, p: V(this.px[j], this.py[j]), side: this.team[i] });
  }
  _unhook(i) {
    const k = this.hooks.findIndex((h) => h.i === i || h.j === i);
    if (k < 0) return;
    const h = this.hooks[k];
    this.hooks.splice(k, 1);
    this.lock[h.i] = this.lock[h.j] = -1;
    this.up[h.i] = Math.max(this.up[h.i], this.t + SEA.board.again);
  }
  _decks() {
    for (const h of [...this.hooks]) {
      if (this.t < h.t1) continue;
      const a = this.fighters(h.i) * SEA.board.first,
        d = this.fighters(h.j),
        won = this.rnd() < (a * a) / (a * a + d * d || 1),
        [w, l] = won ? [h.i, h.j] : [h.j, h.i],
        [x, y] = won ? [a, d] : [d, a],
        keep = Math.sqrt(clamp(1 - (y / Math.max(x, 1e-6)) ** 2, 0.09, 0.95));
      this._unhook(h.i);
      this.crew[w] *= keep;
      this._take(l, w);
    }
  }
  _take(l, w) {
    const s = this.team[l],
      r = this.row(l),
      p = V(this.px[l], this.py[l]);
    this._deed(1 - s, 'board', this.hull(l), l);
    this.men_lost[s] += this._men(l, 0.5);
    this._loss(l, s);
    const g = this.groups[this.group[l]];
    g.men = g.men.filter((i) => i !== l);
    g.alive = g.men.length;
    g.leader = g.men[0] ?? -1;
    this.team[l] = 1 - s;
    this.taken[l] = this.from_[l] === 1 - s ? 0 : 1; // won back: it fights again
    this.flee[l] = this.pass[l] = 0;
    this.burn[l] = 0;
    this.crew[l] = this.crew[w] * 0.25;
    this.crew[w] *= 0.75;
    const q = new Squadron(this.groups.length, 1 - s, r.id, p);
    this.groups.push(q);
    q.men.push(l);
    q.n0 = q.start = q.alive = 1;
    q.leader = l;
    q.zone = 'RR';
    q.speed = r.speed;
    this.group[l] = q.id;
    this.minds[1 - s].joined([q]);
    this.events.push({ e: 'taken_ship', i: l, by: w, side: 1 - s, p });
    this._tell(1 - s, `${this._whose(s)} ${r.name.toLowerCase()} was taken`, r.price * 1.5);
  }

  // ================================================================ hearts, the end, the story
  _mood() {
    for (const g of this.groups) {
      if (!g.alive || g.state === 'rout') continue;
      g.nerve = clamp(g.nerve + (g.nerve < g.nerve0 ? 0.004 : 0), 0, 1);
      g.tired = this.t < g.slow ? 0.5 : 0;
      if (g.nerve < 0.15 && !g.quit && !ROW[KINDS.indexOf(g.kind)].once && this.sides[g.side].plan?.leave !== 0) {
        g.state = 'rout';
        for (const i of g.men) if (!this.flee[i]) this._turn_away(i);
        this.events.push(
          { e: 'rout', group: g.id, side: g.side, p: V(g.p.x, g.p.y) },
          { e: 'line_break', group: g.id, side: g.side, p: V(g.p.x, g.p.y) },
        );
        for (const q of this.groups) if (q.side === g.side && q !== g) this._afraid(q, 0.05);
        this._tell(1 - g.side, `${this._whose(g.side)} ${SEA_ZONES[g.zone]?.name.toLowerCase() || 'ships'} turned and ran`, 400);
      }
    }
  }
  // Out of the battle, whole.
  _gone(i, how) {
    this.act[i] = GONE;
    this.act_t[i] = this.t;
    if (this.lock[i] >= 0) this._unhook(i);
    if (this.taken[i]) this.home_[this.team[i]].push(i);
    else {
      const A = this.away[this.team[i]],
        k = this.row(i).id;
      A[k] = (A[k] || 0) + this.many[i];
      this.hulls_[this.team[i]].push(this.hull(i));
    }
    if (how === 'through') this.through[this.team[i]] += this.many[i];
    this.events.push({ e: how, i, side: this.team[i], p: V(this.px[i], this.py[i]) });
  }
  home_ = [[], []];
  hulls_ = [[], []];
  _judge() {
    const here = [0, 0],
      fight = [0, 0],
      { px, py, exit } = this;
    for (const i of this.live) {
      if (this.act[i] >= DIE) continue;
      const s = this.team[i],
        p = V(px[i], py[i]);
      if (
        (this.flee[i] || this.taken[i] || this.groups[this.group[i]].quit) &&
        (dist(p, exit[s]) < 7 || (Math.max(Math.abs(p.x), Math.abs(p.y)) > E - 1.5 && this.t - this.born[i] > 12))
      ) {
        this._gone(i, 'away');
        continue;
      }
      if (this.pass[i] && dist(p, exit[1 - s]) < 9) {
        this._gone(i, 'through');
        continue;
      }
      here[s]++;
      if (this._fights(i) && !this.groups[this.group[i]].quit) fight[s]++;
    }
    for (const s of [0, 1])
      if (this.sides[s].plan?.strat === 'through') {
        const all = Object.entries(this.tally[s].came).reduce((a, [k, n]) => a + (is_ship(k) && ship_row(k).role === 'carry' ? n : 0), 0);
        if (all && this.through[s] >= all * SEA.passed) return this._end(s, 'through');
      }
    if (!here[0] && !here[1]) return this._end(this._last ?? 0);
    if (fight[0] && !fight[1]) this._last = 0;
    if (fight[1] && !fight[0]) this._last = 1;
    // the last fire boats are gone, but what they lit still burns: wait and see
    if ((!here[0] || !here[1]) && this.live.some((i) => this._up(i) && this.burn[i] > this.t && this.row(i).age < 3)) return;
    for (const s of [0, 1]) if (!here[s]) return this._end(fight[1 - s] ? 1 - s : (this._last ?? 1 - s));
    if (!fight[0] || !fight[1]) {
      this.beat_ ??= this.t;
      const w = fight[0] ? 0 : fight[1] ? 1 : (this._last ?? 0);
      let near = false;
      for (const i of this.live)
        if (this.team[i] === w && this._fights(i))
          for (const j of this.live)
            if (this.team[j] !== w && this._up(j) && Math.hypot(px[i] - px[j], py[i] - py[j]) < this.row(i).range * 1.3) near = true;
      if (!near || this.t - this.beat_ > SEA.end) return this._end(w);
    } else this.beat_ = undefined;
    if (this.t > SEA.limit) this._end(0);
  }
  _end(s, how = '') {
    this.over = this.won = s;
    this.how_ = how;
    const cap = [{}, {}];
    this.captured = cap;
    for (let i = 0; i < this.n; i++) {
      const here = this.act[i] < DIE,
        k = this.row(i).id,
        t = this.team[i];
      if (this.from_[i] === t && here) this.hulls_[t].push(this.hull(i));
      if (this.from_[i] !== t && (here ? t === s : this.home_[t].includes(i))) cap[t][k] = (cap[t][k] || 0) + this.many[i];
      if (this.from_[i] !== t && this.act[i] !== DIE && (here ? t === s : this.home_[t].includes(i))) this._dead(i); // lost to its old owner
    }
    for (const T of this.tally)
      for (const k in T.came) {
        const h = k.startsWith('hero_') && this.heroes[this.tally.indexOf(T)][k.slice(5)],
          n = h ? (h.state === 'dead' ? 0 : 1) : T.came[k] - (T.dead[k] || 0);
        if (h && !n) T.dead[k] = 1;
        if (n > 0) T.left[k] = n;
      }
    this._story(true);
    this.events.push({ e: 'end', side: s, p: V(0, 0) });
  }
  _tell(side, text, w) {
    this.said.push({ t: this.t, side, text: text + '.', w });
  }
  // The line of the fight and the moments that moved it.
  _story(last = false) {
    if (last && this.tick % 100 === 0) return;
    const now = [this.strength(0), this.strength(1)].map((v) => Math.round(v * 1000) / 1000),
      L = this.line,
      was = L[Math.max(0, L.length - 2)] || now;
    if (L.length < 200) L.push(now);
    const d = now[0] - was[0] - (now[1] - was[1]);
    if (Math.abs(d) >= 0.08) {
      const s = d > 0 ? 0 : 1,
        best = this.said.filter((q) => q.side === s && q.t > this.t - 10 && !q.used).sort((a, b) => b.w - a.w)[0];
      if (best) {
        best.used = true;
        this.turns.push({ t: Math.round(best.t), text: best.text, side: s, d: Math.round(Math.abs(d) * 100) / 100 });
        this.turns.sort((a, b) => b.d - a.d || a.t - b.t);
        this.turns.length = Math.min(4, this.turns.length);
      }
    }
    this.said = this.said.filter((q) => q.t > this.t - 15);
  }

  // ================================================================ what others ask for
  order(o, by = this.you) {
    if (this.setting && !this._mind) this._ready();
    if (this.over !== '') return no('The fight is over.');
    if (o.do === 'power' && by === this.you && !this._mind) this.hand_ = true;
    if (o.do === 'power') return this.power(by, o.power, o);
    if (o.do === 'moment') return this.minds[by]?.answer(o.id, o.a) || no('Nobody asked.');
    const gs = [...new Set(o.groups || (o.group !== undefined && o.do === 'board' && o.target !== undefined ? [o.group] : []))]
      .map((id) => this.groups[id])
      .filter((g) => g && (by < 0 || g.side === by) && g.alive > 0 && g.state !== 'rout' && !g.quit && !(this._mind && g.by === 'you'));
    if (!gs.length) return no((o.groups || []).length ? 'They are gone or running.' : 'Nobody is chosen.');
    const side = gs[0].side;
    if (o.do === 'give' || o.do === 'take') {
      if (by !== this.you) return no('They are not yours.');
      for (const g of gs) g.by = o.do === 'take' ? 'you' : '';
      if (o.do === 'give') this.minds[side].joined(gs);
      return yes();
    }
    if (gs.every((g) => this.taken[g.leader])) return no('Captured ships sail home.');
    const foe = (id) => (id !== undefined && id !== null && this.groups[id]?.side === 1 - side && this.groups[id].alive ? id : undefined),
      give = (g, x) => {
        g.order = { done: false, ...x };
        if (x.do !== 'pass') for (const i of g.men) this.pass[i] = 0;
        g.focus = g.target = foe(x.group) ?? -1;
      },
      mean = V(0, 0);
    for (const g of gs) {
      mean.x += g.p.x / gs.length;
      mean.y += g.p.y / gs.length;
    }
    const to = foe(o.target) ?? foe(o.group);
    let why = '';
    switch (o.do) {
      case 'form':
        if (!SEA_FORMS[o.form]) return no('What formation should they take?');
        for (const g of gs) g.form = o.form;
        break;
      case 'go': {
        if (!o.p) return no('Where to?');
        const p = o.to ? V((o.p.x + o.to.x) / 2, (o.p.y + o.to.y) / 2) : o.p;
        for (const g of gs) {
          const q = this._near_wet(V(p.x + (g.p.x - mean.x) * 0.6, p.y + (g.p.y - mean.y) * 0.6));
          give(g, { do: 'go', p: q });
          g.a = q;
        }
        break;
      }
      case 'hold':
        for (const g of gs) {
          g.a = V(g.p.x, g.p.y);
          give(g, { do: 'hold', p: g.a, done: true });
        }
        break;
      case 'back':
        for (const g of gs) {
          const f = this.front[side],
            q = o.p || V(g.p.x - f.x * 16, g.p.y - f.y * 16);
          g.a = this._near_wet(q);
          give(g, { do: 'back', p: g.a });
        }
        break;
      case 'attack':
      case 'charge':
      case 'loose':
      case 'cross':
      case 'duel':
      case 'chase':
        for (const g of gs) {
          if (o.near === undefined && g.role === 'under') give(g, { do: 'strike', group: to });
          else give(g, { do: o.do, group: to, near: o.near });
          if (g.role === 'carry') why = 'Transports keep behind the others.';
        }
        break;
      case 'ram':
      case 'strike': {
        const can = gs.filter((g) => g.role === 'under' || this.row(g.leader).ram);
        if (!can.length) return no('These ships cannot do that.');
        for (const g of can) give(g, g.role === 'under' ? { do: 'strike', group: to } : { do: 'charge', group: to });
        break;
      }
      case 'board': {
        const can = gs.filter((g) => this.row(g.leader).age <= 3 && !this.row(g.leader).once && !this.row(g.leader).hidden);
        if (!can.length) return no('Nobody boards ships in this age.');
        for (const g of can) give(g, { do: 'board', group: to });
        break;
      }
      case 'guard':
      case 'screen':
        for (const g of gs) {
          give(g, { do: o.do });
          g.order.group = o.group;
        }
        break;
      case 'pass':
        for (const g of gs) give(g, { do: 'pass' });
        break;
      case 'storm':
      case 'post':
      case 'ladder':
      case 'fill':
        return no('There is nothing to storm out here.');
      default:
        return no('What should they do?');
    }
    if (by === this.you && !this._mind && !o.auto) {
      this.led_ = true;
      for (const g of gs) g.by = 'you';
    }
    return { ok: true, why };
  }
  _ready() {
    for (const _ of this.setting);
    this.setting = null;
  }
  // Which buttons a side has: [{id, name, words, ok, why, wait, left}]
  powers(s) {
    return Object.keys(SEA_POWERS)
      .filter((id) => !SEA_POWERS[id].ages || (this.age >= SEA_POWERS[id].ages[0] && this.age <= SEA_POWERS[id].ages[1]))
      .map((id) => {
        const P = SEA_POWERS[id],
          u = this.used[s][id] || { t: -999, n: 0 },
          left = P.uses ? P.uses - u.n : P.again ? 9 : 1 - u.n,
          wait = P.again ? Math.max(0, u.t + P.again - this.t) : 0;
        let why = left <= 0 ? 'Used up, not again in this fight.' : wait > 0 ? `Again in ${Math.ceil(wait)} seconds.` : '';
        if (!why && id === 'rally' && !this._up(this.flag[s])) why = 'There is no flagship.';
        if (!why && id === 'reserve' && !this._reserve(s).length) why = 'Nobody is in reserve.';
        return { id, name: P.name, words: P.words, ok: !why, why, wait, left };
      });
  }
  _reserve(s) {
    return this.groups.filter((g) => g.side === s && held(g) && g.alive && !g.quit && g.state !== 'rout');
  }
  // How many shares of the guns of a side would fire now and hit: what makes all guns at once worth it.
  bearing(s) {
    let n = 0,
      of = 0;
    for (const i of this.live) {
      const r = this.row(i);
      if (this.team[i] !== s || !this._fights(i) || r.once || r.hidden || r.role === 'carry') continue;
      of++;
      if (this.lock[i] < 0 && [0, 1].some((q) => (q ? this.coolR : this.coolL)[i] < r.every * 0.4 && this._aim(i, r, r.age > 3 ? 2 : q) >= 0)) n++;
    }
    return of ? n / of : 0;
  }
  power(s, id, o = {}) {
    if (!(s === 0 || s === 1)) return no('That cannot be done here.');
    const P = this.powers(s).find((q) => q.id === id);
    if (!P) return no('That cannot be done here.');
    if (!P.ok) return no(P.why);
    const gs = (o.groups || []).map((x) => this.groups[x]).filter((g) => g && g.side === s && g.alive && !g.quit && g.state !== 'rout'),
      mine = this.groups.filter((g) => g.side === s && g.alive && !g.quit && g.state !== 'rout');
    let p = V(this.px[Math.max(0, this.flag[s])], this.py[Math.max(0, this.flag[s])]),
      n = 0;
    if (id === 'rally') {
      const near = (i) => Math.hypot(this.px[i] - p.x, this.py[i] - p.y) < 26;
      for (const i of this.live) {
        if (this.team[i] !== s || this.act[i] >= DIE || this.taken[i]) continue;
        if (near(i) && this.burn[i] > this.t) {
          this.burn[i] = 0;
          n++;
        }
        const g = this.groups[this.group[i]];
        if (this.flee[i] && this.hull(i) > 0.12 && !this.free_[i] && !g.quit) {
          this.flee[i] = 0;
          this.free_[i] = 1; // once: the next time it is let go
          n++;
          if (g.state === 'rout') g.state = 'work';
        }
        if (near(i) && this.hull(i) < 0.6) {
          this.hp[i] += this.top[i] * 0.14;
          n++;
        }
        this.coolL[i] += 1.2; // hands are taken from the guns
        this.coolR[i] += 1.2;
      }
      for (const g of this.groups) if (g.side === s && g.alive && !g.quit) g.nerve = Math.min(1, g.nerve + 0.25);
      this._deed(s, 'rally', n * 0.3, 0);
    } else if (id === 'charge') {
      const L = (gs.length ? gs : mine).filter((g) => (g.role === 'main' || g.role === 'escort') && this.t > g.slow);
      if (!L.length) return no('Nobody here can close in now.');
      for (const g of L) {
        g.fast = this.t + 8;
        g.slow = this.t + 19;
        p = V(g.p.x, g.p.y);
      }
    } else if (id === 'reserve') {
      const e = this._weak(s);
      for (const g of this._reserve(s)) {
        g.hard = this.t + 20;
        g.zone = 'LN';
        g.order = { do: g.role === 'under' ? 'strike' : 'attack', group: e?.id, near: g.role === 'siege' ? 0.9 : 0.6, done: false };
        g.focus = e?.id ?? -1;
        g.fast = this.t + 8;
      }
      for (const g of mine) g.nerve = Math.min(1, g.nerve + 0.08);
      if (e) p = V(e.p.x, e.p.y);
    } else if (id === 'broadside') {
      for (const i of this.live) {
        const r = this.row(i);
        if (this.team[i] !== s || !this._fights(i) || this.lock[i] >= 0 || r.once || !r.every) continue;
        let shot = 0;
        for (const q of [0, 1]) {
          const cool = q ? this.coolR : this.coolL;
          if (cool[i] < r.every * 0.4) {
            const j = this._aim(i, r, q);
            if (j >= 0) {
              this._shoot(i, j, r, 3.2);
              const e = this.groups[this.group[j]];
              this._afraid(e, 0.12 / Math.max(2, e.n0));
              shot = 1;
              n++;
            }
          }
          cool[i] = Math.max(cool[i], r.every * (shot ? 1 : 0.9)); // everybody loads again, whether he hit or not
        }
        if (shot) this._deed(s, 'broadside', 0.12, i);
      }
      this.events.push({ e: 'salvo', side: s, p, n, hit: n });
    } else if (id === 'smoke') {
      const g = gs[0] || mine.filter((q) => q.role === 'main').sort((a, b) => b.alive - a.alive)[0] || mine[0];
      if (!g) return no('Nobody is there.');
      p = o.p || V(g.p.x, g.p.y);
      this.smokes.push({ p: V(p.x, p.y), r: 11, until: this.t + 20, side: s });
    } else if (id === 'decoys') this.decoy[s] = this.t + 12;
    const u = (this.used[s][id] ||= { t: 0, n: 0 });
    u.t = this.t;
    u.n++;
    this.events.push({ e: id === 'rally' ? 'rally' : id === 'charge' ? 'charge' : 'power', power: id, side: s, p, n, r: 26 });
    return { ok: true, why: '', n };
  }
  // The foe group that hurts us most: where the fight is worst for us.
  _weak(s) {
    let best = null,
      bv = -1;
    for (const e of this.groups) {
      if (e.side === s || !e.alive || e.quit || e.state === 'rout' || this.taken[e.leader]) continue;
      let v = 0;
      for (const g of this.groups) if (g.side === s && g.alive && g.zone !== 'RS' && dist(g.p, e.p) < 22) v += 1.2 - Math.min(1, this._hull_of(g));
      v = v + 0.2 / (1 + dist(e.p, this.start[s]) / 20);
      if (v > bv) {
        bv = v;
        best = e;
      }
    }
    return best;
  }
  _hull_of(g) {
    return g.men.reduce((a, i) => a + this.hull(i), 0) / Math.max(1, g.n0);
  }
  add(side, units, from) {
    if (this.setting) this._ready();
    if (this.over !== '' || !sum(this._ships(units)) || this.groups.length > 230) return [];
    const p = from && typeof from === 'object' ? this._near_wet(from) : this._near_wet(this.spot(side, 'TR')),
      gs = this._raise(side, units, p, []);
    for (const g of gs) g.a = V(p.x, p.y);
    this._count();
    let w = 0;
    for (const g of gs) for (const i of g.men) w += this.row(i).price * (this.many[i] / this.scale);
    this.worth0[side] += w;
    this.events.push({ e: 'help', side, p, n: sum(units) }, { e: 'horn', p });
    this._tell(side, `${side === this.you ? 'Help came for you' : 'Help came for them'}`, w);
    this.minds[side].joined(gs);
    return gs.map((g) => g.id);
  }
  leave(side) {
    if (this.over !== '') return no('The fight is over.');
    if (this.setting) this._ready();
    for (const g of this.groups)
      if (g.side === side && g.alive && !g.quit) {
        g.quit = true;
        g.order = { do: 'leave', done: false };
        for (const i of g.men) this.flee[i] = 1;
      }
    this.quit[side] = true;
    this.events.push({ e: 'retreat', side });
    return yes();
  }
  _why() {
    const me = this.you < 0 ? this.over : this.you,
      out = [];
    for (const s of [0, 1])
      for (const k in SAY) {
        const v = (this.deed[s][k] || 0) - (SAY[k][1] ? this.deed[1 - s][k] || 0 : 0);
        if (v < 0.25) continue;
        const n = Math.max(1, Math.round(this.deed[s][k])),
          A = this.you < 0 ? (s ? 'The attackers' : 'The defenders') : s === this.you ? 'You' : 'They',
          text = SAY[k][0].replace('{A}', A).replace('{n}', n === 1 ? 'one ship' : n + ' ships');
        out.push({ text, n: Math.round((s === me ? v : -v) * 10) / 10, v: v * SAY[k][2] });
      }
    return out
      .sort((a, b) => b.v - a.v || (a.text < b.text ? -1 : 1))
      .slice(0, 4)
      .map(({ text, n }) => ({ text, n }));
  }
  report() {
    const age_line = Object.keys(UNITS).find((k) => UNITS[k][1] === this.age && UNITS[k][2] === 'line') || 'spear',
      taken = {},
      s = this.over === 1 ? 1 : 0,
      swim = Math.round((this.men_lost[1 - s] * SEA.saved) / 10); // ten sailors make one prisoner worth asking about
    if (this.over !== '' && swim > 0) taken[age_line] = swim;
    const sides = this.tally.map((t, x) => {
      const h = Object.entries(this.heroes[x])[0],
        hero = h ? { id: h[0], state: h[1].state } : null;
      return { owner: this.owner[x], ...structuredClone(t), hero };
    });
    const mean = (L) => (L.length ? Math.round((L.reduce((a, v) => a + v, 0) / L.length) * 100) / 100 : 0);
    return {
      over: this.over,
      left: this.tally.map((t) => Object.fromEntries(Object.entries(t.left).filter(([k]) => is_ship(k)))),
      engines_left: [{}, {}],
      heroes: sides.map((q) => (!q.hero || q.hero.state === 'well' ? '' : q.hero.state === 'dead' ? 'dead' : 'hurt')),
      note: this.how_ === 'through' ? 'The transports got through.' : '',
      why: this._why(),
      taken,
      spent: { wood: 0 },
      burnt: 0,
      quick: false,
      t: this.t,
      place: this.place,
      sides,
      keep: 1,
      broke: [],
      felled: [[], []],
      best: [],
      plans: [],
      // at sea
      sea: true,
      captured: (this.captured || [{}, {}]).map((u) => ({ ...u })), // ships won, to be added to `left` by whoever owns the fleets
      hull: this.hulls_.map(mean), // of the ships in `left`
      cargo: this.tally.map((t) => {
        // share of the soldiers aboard who are still there
        let c = 0,
          l = 0;
        for (const k in t.came) if (is_ship(k)) c += t.came[k] * ship_row(k).men;
        for (const k in t.left) if (is_ship(k)) l += t.left[k] * ship_row(k).men;
        return c ? Math.round((l / c) * 100) / 100 : 1;
      }),
      through: [...this.through],
      men_lost: this.men_lost.map(Math.round),
      strat: this.sides.map((q) => q.plan?.strat || ''),
      turns: [...this.turns].sort((a, b) => a.t - b.t),
      line: this.line.map((q) => [...q]),
      choices: this.choices.map((q) => ({ ...q })),
      scale: this.scale,
    };
  }
  finish() {
    return this.report();
  }
}
const held = (g) => g.zone === 'RS' && ['main', 'escort', 'under'].includes(g.role); // the reserve: waits behind until it is sent
const NEAR = { turn: 1, harm: 1 };
const KINDS_OF_SHOT = [
  ['bolt', 'stone'],
  ['ball', 'shell'],
  ['shell', 'shell'],
  ['shell', 'shell'],
  ['missile', 'missile'],
  ['rail', 'missile'],
  ['lance', 'lance'],
];
// what won or lost it: words, only what one side did more, weight
const SAY = {
  rake: ['{A} passed across bows and sterns, where few guns answer.', 1, 1.6],
  fire: ['{A} burned {n}.', 1, 1.1],
  board: ['{A} boarded and took {n}.', 0, 1.5],
  torpedo: ['{A} struck {n} from under the water.', 0, 1.3],
  planes: ['{A} struck {n} from the air.', 1, 1.2],
  ram: ['{A} rammed {n}.', 0, 1.2],
  flag: ['{A} put the other flagship out of the fight.', 0, 1.2],
  guns: ['{A} did more harm with guns.', 1, 0.6],
  role_escort: ['{A} had the better small ships.', 1, 0.5],
  broadside: ['{A} fired all guns at the right moment.', 1, 1.5],
  decoys: ['{A} led missiles astray with decoys.', 1, 1],
  rally: ['{A} put out fires and turned ships around.', 1, 1],
};

// ================================================================ the admiral
// Same door as General: tick() once a second, joined(groups), answer(id, a), mine(). Runs the script of the plan, then what each kind of ship is for.
// when: start, t:20, gap:18 (nearest two groups), weak (a foe group shaken), broke (a foe group ran), hit (a third of us gone), win (we are 1.5 times as strong now).
// who: a zone, a role, front (VN LN RR), wings (WW LW), back (RS TR), all. do: orders of b.order, or power:<id>.
export class Admiral {
  constructor(b, side, { skill = 3, plan = null, style = '' } = {}) {
    this.b = b;
    this.side = side;
    this.skill = clamp(skill, 1, 10);
    this.plan = plan;
    this.style = style;
    this.steps = (SEA_STRATS[plan?.strat] || SEA_STRATS.line).script.map((q) => ({ q, at: -1, done: false }));
    this.asked = [];
    this.now = null; // the question that stands: {id, until, best, own, zone, g, e}
    this.last = -99;
    this.wants = {}; // power -> second from which the reason has stood
  }
  get slow() {
    return clamp(8 - 0.75 * this.skill, 0.5, 7);
  }
  mine() {
    const b = this.b;
    return b.groups.filter((g) => g.side === this.side && g.alive && !g.quit && g.state !== 'rout' && g.by !== 'you' && !b.taken[g.leader]);
  }
  _who(w, L = this.mine()) {
    const Z = { front: ['VN', 'LN', 'RR'], wings: ['WW', 'LW'], back: ['RS', 'TR'] }[w];
    if (w === 'all') return L.filter((g) => g.role !== 'carry' && g.role !== 'carrier');
    if (Z)
      return L.filter(
        (g) => Z.includes(g.zone) && g.role !== 'carry' && g.role !== 'carrier' && !(g.role === 'under' && ROW[KINDS.indexOf(g.kind)].once),
      );
    if (SEA_ZONES[w]) return L.filter((g) => g.zone === w);
    return L.filter((g) => g.role === w);
  }
  _order(gs, o) {
    if (!gs.length) return;
    const b = this.b;
    b._mind = true; // not the player's word
    b.order({ ...o, groups: gs.map((g) => g.id) }, this.side);
    b._mind = false;
  }
  joined(gs) {
    for (const g of gs) this._duty(g, true);
  }
  // What a kind of ship does when nobody says anything else.
  _duty(g, fresh = false) {
    if (g.by === 'you' || this.b.taken[g.leader]) return;
    const o = {
      escort: { do: 'screen' },
      main: { do: 'duel', near: 0.75 },
      siege: { do: 'duel', near: 0.92 },
      under: { do: 'strike' },
      carry: { do: 'guard' },
      carrier: { do: 'guard' },
    }[g.role];
    if (g.role === 'carry' || g.role === 'carrier') g.order = { do: 'wait', done: false };
    else if (held(g)) g.order = { do: 'wait', done: false };
    else this._order([g], o);
    if (fresh) this._late(g);
  }
  // Whoever joins later does what the script told his kind before.
  _late(g) {
    for (const s of this.steps)
      if (s.done && !s.q[2].startsWith('power') && this._who(s.q[1], [g]).length && !held(g)) this._order([g], { do: s.q[2], near: s.q[3] });
  }
  _gap() {
    let d = Infinity;
    const b = this.b;
    for (const g of b.groups)
      if (g.side === this.side && g.alive)
        for (const e of b.groups) if (e.side !== this.side && e.alive && b.seen(e.leader, this.side)) d = Math.min(d, dist(g.p, e.p));
    return d;
  }
  _when(w) {
    const b = this.b,
      [k, v] = w.split(':'),
      foes = () => b.groups.filter((g) => g.side !== this.side && g.n0);
    if (k === 'start') return true;
    if (k === 't') return b.t >= +v;
    if (k === 'gap') return this._gap() < +v;
    if (k === 'weak') return foes().some((g) => g.alive && g.nerve < 0.4);
    if (k === 'broke') return b.strength(1 - this.side) < 0.4 || foes().some((g) => g.state === 'rout');
    if (k === 'hit') return b.strength(this.side) < 0.67;
    if (k === 'win') return b._worth(this.side) > 1.5 * b._worth(1 - this.side);
    return false;
  }
  tick() {
    const b = this.b,
      s = this.side;
    if (b.quit[s]) return;
    this._question();
    for (const q of this.steps) {
      if (q.done) continue;
      const [when, who, act, more] = q.q;
      if (q.at < 0) {
        if (!this._when(when)) continue;
        q.at = b.t + (when === 'start' ? 0 : this.slow);
      }
      if (b.t < q.at) continue;
      q.done = true;
      if (act.startsWith('power:')) {
        if (this.skill >= 3) b.power(s, act.slice(6), { groups: this._who(who).map((g) => g.id) });
        continue;
      }
      this._order(
        this._who(who).filter((g) => act === 'chase' || !held(g)),
        { do: act, near: more },
      );
    }
    // somebody whose order is over, or whose foe is gone
    for (const g of this.mine()) {
      if (g.order.do === 'board' && !b.groups.some((e) => e.side !== s && e.alive && b.row(e.leader).age <= 3)) this._duty(g);
      if ((g.order.do === 'go' || g.order.do === 'back') && g.order.done && !g.keep_) this._duty(g);
      const e = b.groups[g.focus];
      if (g.focus >= 0 && (!e || !e.alive || e.state === 'rout')) g.focus = -1;
    }
    this._buttons();
    this._leave();
  }
  // The reason must have stood as long as this admiral needs to see it.
  _stood(id, is, more = 0) {
    if (!is) {
      this.wants[id] = 0;
      return false;
    }
    this.wants[id] ||= this.b.t;
    return this.b.t - this.wants[id] >= this.slow + more + (this.b.hand_ && this.side === this.b.you && SEA_POWERS[id] ? 8 : 0); // whoever presses himself has the first eight seconds
  }
  _buttons() {
    const b = this.b,
      s = this.side,
      K = this.skill,
      P = Object.fromEntries(b.powers(s).map((q) => [q.id, q.ok]));
    if (P.rally) {
      let n = 0;
      for (const i of b.live)
        if (
          b.team[i] === s &&
          b.act[i] < DIE &&
          !b.taken[i] &&
          ((b.burn[i] > b.t + 4 && b.row(i).age < 3) || (b.flee[i] && !b.free_[i] && b.hull(i) > 0.14))
        )
          n += b.many[i] / b.scale;
      if (this._stood('rally', n >= Math.max(1, b.live.length * 0.06))) b.power(s, 'rally');
    }
    if (P.reserve && K >= 3 && this._stood('reserve', b.strength(s) < 0.92 || b.strength(1 - s) < 0.85 || b.t > 45)) b.power(s, 'reserve');
    if (P.charge && K >= 5) {
      const near = this._gap() < 0.8 * b.u_range[b.kind[Math.max(0, b.flag[s])]] && b._worth(s) > 1.1 * b._worth(1 - s);
      if (this._stood('charge', near)) b.power(s, 'charge');
    }
    if (K < 7) return;
    if (P.broadside && this._stood('broadside', b.bearing(s) > 0.5, -1)) b.power(s, 'broadside');
    if (P.smoke && this._stood('smoke', b.strength(s) < 0.8 && b._worth(s) < b._worth(1 - s))) b.power(s, 'smoke');
    if (P.decoys && this._stood('decoys', b.shots.some((q) => q.team !== s && (q.kind === 'planes' || q.kind === 'missile')) && b.strength(s) < 0.95))
      b.power(s, 'decoys');
  }
  _leave() {
    const b = this.b,
      s = this.side,
      L = this.plan?.leave ?? SEA.leave;
    if (!L || b.strength(s) >= L || b._worth(s) > b._worth(1 - s) || this.stay_ || this.now?.id === 'lost') return;
    if (!this.asked.includes('lost')) return void this._ask('lost', 1, {}); // it may have to wait for another question
    b.leave(s);
  }

  // ---------------------------------------------------------------- moments: a line with two buttons
  // {e:'moment', id, z, until, best, text, a, b, side, p}. best: 0 or 1, the admiral's own favourite. Answer: {do:'moment', id, a}. No answer: his own.
  _ask(id, best, more) {
    const b = this.b;
    if (this.now || (this.asked.length >= 3 && id !== 'lost') || b.t - this.last < 25) return false;
    const own = b.rnd() < 0.35 * Math.exp(-0.33 * (this.skill - 1)) ? 1 - best : best,
      [text, a, c] = SEA_MOMENTS[id],
      silent = this.side !== b.you || this.plan?.ask === false;
    this.asked.push(id);
    this.last = b.t;
    this.now = { id, until: b.t + 6, best, own, ...more };
    if (!silent)
      b.events.push({
        e: 'moment',
        id,
        z: more.g?.zone || '',
        until: this.now.until,
        best: own,
        text,
        a,
        b: c,
        side: this.side,
        p: more.p || V(b.px[Math.max(0, b.flag[this.side])], b.py[Math.max(0, b.flag[this.side])]),
      });
    return true;
  }
  // What stands on the screen now, for a page that comes to look in the middle: null or {id, until, text, a, b, best}
  question() {
    if (!this.now) return null;
    const [text, a, b] = SEA_MOMENTS[this.now.id];
    return { id: this.now.id, until: this.now.until, best: this.now.own, text, a, b };
  }
  answer(id, a) {
    if (!this.now || this.now.id !== id) return no('Nobody asked.');
    this._act(a ? 1 : 0, 'you');
    return yes();
  }
  _act(a, by) {
    const b = this.b,
      s = this.side,
      q = this.now,
      L = this.mine(),
      front = this._who('front', L);
    this.now = null;
    b.choices.push({
      t: Math.round(b.t),
      id: q.id,
      a,
      by,
      side: s,
      text: SEA_MOMENTS[q.id][0],
      did: SEA_MOMENTS[q.id][1 + a],
      line: [b.strength(0), b.strength(1)].map((v) => Math.round(v * 100) / 100),
    });
    b.events.push({ e: 'answer', id: q.id, a, by, side: s });
    if (q.id === 'gap' && !a) this._order(front, { do: 'charge', group: q.e?.id });
    if (q.id === 'flag' && !a) {
      for (const g of L) g.focus = b.group[q.i];
      this._order(front, { do: 'attack', group: b.group[q.i], near: 0.6 });
    }
    if (q.id === 'ours' && !a && b._up(q.i)) {
      b.flee[q.i] = 1;
      b.free_[q.i] = 1;
      for (const g of L) if (g.role === 'escort') this._order([g], { do: 'guard', group: b.group[q.i] });
    }
    if (q.id === 'under')
      this._order(
        L.filter((g) => g.role === 'escort'),
        a ? { do: 'guard' } : { do: 'attack', group: q.e?.id, near: 0.4 },
      );
    if (q.id === 'prize' && q.g?.alive)
      this._order([q.g], a ? { do: 'attack', group: b.group[q.i], near: 0.7 } : { do: 'board', group: b.group[q.i] });
    if (q.id === 'chase') {
      if (!a) this._order(this._who('all', L), { do: 'chase' });
      else this._order(L, { do: 'hold' });
      if (a) for (const g of L) g.keep_ = true;
    }
    if (q.id === 'lost') {
      if (a) b.leave(s);
      else this.stay_ = true;
    }
  }
  _question() {
    const b = this.b,
      s = this.side,
      q = this.now;
    if (q) {
      if (b.t >= q.until || (q.i !== undefined && !b._up(q.i))) {
        if (q.i !== undefined && !b._up(q.i)) this.now = null;
        else this._act(q.own, 'admiral');
      }
      return;
    }
    if (b.t < 12 || this.asked.length >= 3 || b.t - this.last < 25) return;
    const f = b.flag[1 - s],
      o = b.flag[s],
      has = (id) => this.asked.includes(id),
      even = b._worth(s) / Math.max(1, b._worth(1 - s));
    if (!has('chase') && b.strength(1 - s) < 0.3 && b.live.some((i) => b.team[i] !== s && b.flee[i]))
      return void this._ask('chase', even > 1.3 && b.strength(s) > 0.45 ? 0 : 1, {});
    if (!has('ours') && b._up(o) && b._fights(o) && b.hull(o) < 0.45 && b.row(o).role === 'main')
      return void this._ask('ours', b.hull(o) < 0.4 && even > 0.8 ? 0 : 1, { i: o, p: V(b.px[o], b.py[o]) });
    if (!has('flag') && b._up(f) && b._fights(f) && (b.burn[f] > b.t || b.hull(f) < 0.5) && b.seen(f, s))
      return void this._ask('flag', b.hull(f) < 0.6 ? 0 : 1, { i: f, p: V(b.px[f], b.py[f]) });
    if (!has('under') && this._who('escort').length)
      for (const e of b.groups)
        if (e.side !== s && e.alive && e.role === 'under' && !b.row(e.leader).once && b.seen(e.leader, s))
          return void this._ask('under', 0, { e, p: V(e.p.x, e.p.y) });
    if (!has('prize') && b.age <= 3)
      for (const i of b.live) {
        if (b.team[i] === s || !b._fights(i) || b.row(i).role !== 'main' || b.hull(i) > 0.6 || b.lock[i] >= 0) continue;
        if (b.live.some((j) => j !== i && b.team[j] !== s && b._fights(j) && Math.hypot(b.px[j] - b.px[i], b.py[j] - b.py[i]) < 8)) continue;
        const g = this._who('main').find((x) => dist(x.p, V(b.px[i], b.py[i])) < 20);
        if (g) return void this._ask('prize', b.fighters(g.leader) > 1.2 * b.fighters(i) ? 0 : 1, { i, g, p: V(b.px[i], b.py[i]) });
      }
    if (!has('gap'))
      for (const e of b.groups) {
        if (e.side === s || e.role !== 'main' || e.n0 < 3 || e.alive < 2 || e.state === 'rout') continue;
        for (let k = 1; k < e.men.length; k++) {
          const x = e.men[k - 1],
            y = e.men[k];
          if (Math.hypot(b.px[x] - b.px[y], b.py[x] - b.py[y]) > 11 && this._gap() < 22)
            return void this._ask('gap', even > 0.95 ? 0 : 1, { e, p: V((b.px[x] + b.px[y]) / 2, (b.py[x] + b.py[y]) / 2) });
        }
      }
  }
}

// {do:'board', fight, group, target}: from outside the picture (council, test players). In the picture b.order does the same.
export const SEA_ops = {
  board(c, cmd) {
    const f = c.fights.find((q) => (cmd.fight ? q.id === cmd.fight : q.kind === 'sea' && q.owner.includes('you')));
    if (!f || f.kind !== 'sea' || !(f.battle || f.far)) return no('There is no fight at sea.');
    const s = f.owner.indexOf('you'),
      order = { do: 'board', groups: cmd.groups || [cmd.group], target: cmd.target };
    if (s < 0) return no('That fight is not yours.');
    return { ok: true, why: '', act: () => (f.battle ? f.battle.order(order, s) : far_plus(c, f, { s, order })) };
  },
};
