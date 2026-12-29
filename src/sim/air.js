// The sky (docs/full/war.md 13): machines on bases that fly missions, who gets through, missiles, drones, satellites. From the World Wars on; a balloon a little earlier.
// State, all of it plain and in the save:
//   pl.air = { eye, fighter, strike, bomber, missile, drone }   ready machines of a place. pl.air_of: whose they are
//   pl.hangar = [{ role, n, t, of }]   being built · pl.worn = [{ role, n, t }]   damaged, ready again at second t · pl.sky_hurt   0..1 of a king's sky guns broken
//   a.wing = { out, lost }   machines of a plane carrier (a fleet) that are away or gone
//   c.air = { missions, sats: [{ id, owner, kind: 'eye' | 'shield' | 'lance', t, next }], ash: [], next, alarm: { place, how, t }, flown: { king: t }, fails: { key: t } }
//   a mission: { id, of, role, n, esc, do, aim, from: place id | fleet id | 'sky', target: place id | army id | 'sat:3', p0, p, t0, hit, stage: 'ready' | 'out' | 'over' | 'home', units? }
// Orders, one name:
//   {do:'air', from, role, n, esc?, mission, target, aim?, units?}   mission: see guard bomb hunt lift support move · aim of a bomb: a key of AIMS
//   {do:'air', what:'build', from, role, n} · 'stop' {from, i} · 'back' {id} · 'sat' {from, kind} · 'alarm' {place | '', how: 'shelter' | 'up'}
// For pages and thinkers (they change nothing):
//   air_choices(c, by, target)   every way to strike there: [{ id, name, gain, risk, role, n, esc, through, lost, cmd, ok, why, cost, score }], the best first
//   base_look(c, from)           what lies there, what is built, what can be bought     gets_through(c, x)   who arrives, with rows     air_reach(c, owner, p, role)
// For BOMB: fly, add_mission, sat_of. For SKYVIEW: air_look, sats_look and c.shown: launch {a: angle, n: age} · ring {a: seconds, n: tiles} ·
//   blast {a: 1 bombs 2 missile 3 orbit 4 nuclear, n: tiles} · wreck {a: 1, n: machines that fell}
// Machines help in battles by themselves (sup_options in powers.js reads pl.air); what that cost is taken off in air_spent.
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { SHIPS } from './ships.js';
import { cost_of_age, AGE_K } from './eras.js';
import { KEEP } from './fleet.js';
import { GOODS_OF_AGE } from './goods_table.js';
import { row_of } from './units.js';
import { stands, count } from './city.js';
import { age_of, opened, needs_text, fx } from './ages.js';
import { need_key, take_key } from './goods.js';
import { on_slot, power_event, show, pc } from './slots.js';
import { of_place, is_work } from './walls.js';
import { arm_of } from './forts.js';
import { town_real } from './towns.js';
import { weather_at } from './sky.js';
import { sees, reveal, known_place } from './fog.js';
import { intel_of, intel_set } from './intel.js';
import { vet_move } from './war.js';
import { RIDE } from './roadnet.js'; // ways_of and way_hit of ways.js, see there
import { folk_dies, folk_in, seat_of } from './power/realms.js';
import { feel_add2 } from './power/relations.js';
import { KINGDOMS, perk } from './power/kingdoms.js';
import { add_ask, ask_player } from './decide.js';
import { add_news, new_words } from './news.js';
import { add_ideas } from './council/think.js';

const DAY = Defs.CITY.day,
  { min, max, round, floor, ceil } = Math;
const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => max(a, min(b, v)),
  no = (why) => ({ ok: false, why }),
  some = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`,
  low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  tens = (x) => clamp(round(x * 10), 0, 10);

// ---------------------------------------------------------------- tables
// names, reach in tiles and price by age 1 to 7; '' = there is none
const R = (id, words, names, range, price, more = {}) => ({ id, words, names, range, price, ...more });
export const PLANES = {
  eye: R('eye', 'Looks at a place from above.', ['', '', 'Balloon', 'Scout plane', 'High eye', 'Spy drone', ''], [0, 0, 60, 150, 300, 400, 0], 40),
  fighter: R(
    'fighter',
    'Guards every place in its reach. Shields your bombers.',
    ['', '', '', 'Fighter', 'Jet', 'Sky drone', 'Star fighter'],
    [0, 0, 0, 120, 220, 260, 9999],
    [0, 0, 0, 60, 90, 80, 130],
  ),
  strike: R(
    'strike',
    'Hits exactly what you point at. Short reach.',
    ['', '', '', 'Dive bomber', 'Attack helicopter', 'Gun drone', 'Lancer craft'],
    [0, 0, 0, 110, 130, 200, 9999],
    [0, 0, 0, 75, 100, 95, 150],
    { spill: 0.1 },
  ),
  bomber: R(
    'bomber',
    'Reaches far and hits hard, but not only what you point at.',
    ['', '', '', 'Bomber', 'Heavy bomber', 'Silent bomber', 'Star bomber'],
    [0, 0, 0, 180, 400, 450, 9999],
    [0, 0, 0, 110, 170, 210, 280],
    { spill: 0.4 },
  ),
  missile: R(
    'missile',
    'Flies once. No pilot, no way back.',
    ['', '', '', '', 'Missile', 'Missile', 'Star missile'],
    [0, 0, 0, 0, 160, 220, 9999],
    60,
    {
      spill: 0.2,
      once: 1,
    },
  ),
  drone: R(
    'drone',
    'A swarm. Hunts guns and machines, and is gone.',
    ['', '', '', '', '', 'Drone swarm', 'Drone swarm'],
    [0, 0, 0, 0, 0, 120, 160],
    70,
    {
      spill: 0.05,
      once: 1,
    },
  ),
};
export const SATS = {
  eye: { name: 'Eye in the sky', words: 'Shows the whole land.', price: 400, age: 5, thing: 'sat:eye' },
  shield: { name: 'Shield in the sky', words: 'Stops half of all missiles over your land.', price: 700, age: 6, thing: 'launchpad' },
  lance: { name: 'Lance in the sky', words: 'Strikes any place once a day.', price: 900, age: 7, thing: 'skylance' },
};
// What bombs may be meant for. fear: what the region remembers of it (points of unrest)
export const AIMS = {
  walls: { name: 'The walls', fear: 0 },
  guns: { name: 'Guns and sky guns', fear: 0 },
  field: { name: 'Their machines on the ground', fear: 0 },
  ships: { name: 'Ships in the harbor', fear: 0 },
  ways: { name: 'Rails and bridges', fear: 0 },
  works: { name: 'Works and stores', fear: 8 },
  town: { name: 'The town itself', fear: 15 },
  men: { name: 'The army', fear: 0 },
};
export const SKY = {
  speed: [0, 0, 2, 5, 8, 10, 14], // tiles a second by age
  least: 10, // seconds of the shortest flight
  room: { airfield: 12, airport: 24, silo: 4, drone_nest: 2 },
  hit: 150, // harm of one machine at what it is meant for
  shot: 0.35, // of the raid for each part of sky against it
  most: 0.8,
  turned: 1.3,
  escort: 1.2,
  mend: 3 * DAY, // a season
  mended: 0.4, // of those shot at come back broken, not lost
  cut: 2, // days until a bombed rail or bridge is mended
  guard: DAY,
  radar: 90,
  warn: 75, // seconds of your own clock between the first sign and the start of a raid on you
  rest: 1.5 * DAY, // between two raids on you, whoever flies
  king: 2 * DAY, // between two raids of one king
  sats: 3,
  secs: [15, 0.25],
};
// how much of SKY.hit a machine brings to each aim
const FITS = {
  strike: { walls: 0.8, guns: 1.3, field: 1.2, ships: 1.6, ways: 1.2, works: 0.8, town: 0.5, men: 1.4 },
  bomber: { walls: 1, guns: 0.8, field: 1, ships: 0.5, ways: 0.8, works: 1.2, town: 1.4, men: 0.6 },
  missile: { walls: 3, guns: 2.5, field: 2.5, ships: 2, ways: 2, works: 2.5, town: 2.5, men: 1.5 },
  drone: { guns: 1.6, men: 1.6, field: 1.2, ships: 0.8 },
  lance: { walls: 10, guns: 9, field: 9, ships: 8, ways: 3, works: 9, town: 9, men: 12 },
};
add_news({ air: { w: 1, bad: 2, good: 2, cat: 'wars' } });

const air = (c) => (c.air ||= { missions: [], sats: [], ash: [] });
const era = (c, o) => age_of(c, o);
const price_at = (r, a) => (Array.isArray(r.price) ? r.price[a - 1] : r.price);
// The newest age whose machine of this kind he can build: 0 = none.
export function plane_age(c, owner, role) {
  const r = PLANES[role],
    now = era(c, owner);
  if (role === 'missile') return now >= 5 && opened(c, 'silo', owner) ? now : 0;
  if (role === 'drone') return now >= 6 && opened(c, 'drone_nest', owner) ? now : 0;
  for (let a = now; a > 2; a--) if (r?.names[a - 1] && opened(c, `${role}:${a}`, owner)) return a;
  return 0;
}
export const plane_name = (c, owner, role) => PLANES[role]?.names[max(1, plane_age(c, owner, role)) - 1] || (role === 'lance' ? 'Lance' : 'Machine');
const names = (c, o, role, n) => some(n, low(plane_name(c, o, role)));
const range_of = (c, owner, role) => (PLANES[role]?.range[max(1, plane_age(c, owner, role)) - 1] || 0) * perk(c, owner, 'air_range');

// ---------------------------------------------------------------- bases
const king_field = (pl) => pl.kind === 'castle';
// How many machines have room there: { planes, missile, drone }. A king's castles have a field that nobody drew, like his harbours.
export function room_of(c, pl) {
  const a = era(c, pl.owner);
  if (pl.owner !== 'you') {
    const lv = king_field(pl) ? pl.level || 1 : 0,
      strong = lv >= 3 || (lv && c.lords.get(pl.owner)?.seat === pl.id);
    return { planes: a >= 4 ? lv * 4 : a === 3 && lv ? 1 : 0, missile: a >= 5 && strong ? 4 : 0, drone: a >= 6 && strong ? 2 : 0 };
  }
  const n = stands(c, pl).n;
  return {
    planes: (n.airfield || 0) * SKY.room.airfield + (n.airport || 0) * SKY.room.airport || (a >= 3 && pl.kind === 'castle' ? 2 : 0),
    field: !!(n.airfield || n.airport),
    missile: (n.silo || 0) * SKY.room.silo,
    drone: (n.drone_nest || 0) * SKY.room.drone_nest,
  };
}
const slot = (role) => (role === 'missile' || role === 'drone' ? role : 'planes');
const in_slot = (L, s) => (L || []).reduce((n, x) => n + (slot(x.role) === s ? x.n : 0), 0);
function used(c, pl, s) {
  let n = in_slot(pl.hangar, s) + in_slot(pl.worn, s);
  for (const k in pl.air || {}) if (slot(k) === s) n += pl.air[k];
  // all that will come back: the damaged ones too, and escorts count as planes
  for (const m of c.air?.missions || [])
    if (m.from === pl.id) {
      if (slot(m.role) === s && !PLANES[m.role]?.once) n += m.n + (m.worn || 0);
      if (s === 'planes') n += (m.esc || 0) + (m.worn_esc || 0);
    }
  return n;
}
const planes_of = (a) => floor(Object.keys(a.units).reduce((n, k) => n + (SHIPS[k]?.[11].planes || 0) * a.units[k], 0) * (a.hull ?? 1));
// A place or a fleet that machines fly from: { id, p, owner, pl | a, have(role) } or null
function base_of(c, from) {
  const a = c.armies.get(+from || from);
  if (a?.sea) {
    const free = max(0, planes_of(a) - (a.wing?.out || 0) - (a.wing?.lost || 0));
    return { id: a.id, p: a.p, owner: a.owner, a, name: a.name, have: (r) => (r === 'strike' || r === 'fighter' ? free : 0) };
  }
  const pl = c.places.get(from);
  return pl && { id: pl.id, p: pl.p, owner: pl.owner, pl, name: pl.name, have: (r) => pl.air?.[r] || 0 };
}
function bases(c, owner) {
  const out = [];
  for (const pl of c._list()) if (pl.owner === owner && pl.air && !pl.siege) out.push(base_of(c, pl.id));
  for (const a of c.armies.values()) if (a.sea && a.owner === owner && !a.fight && planes_of(a) > 0) out.push(base_of(c, a.id));
  return out;
}
// The nearest base from which a machine of this kind (or any) reaches p: { from, role, d, n } or false
export function air_reach(c, owner, p, role = '') {
  let best = false;
  for (const b of bases(c, owner))
    for (const k of role ? [role] : ['bomber', 'strike', 'missile', 'drone']) {
      const n = b.have(k),
        d = dist(b.p, p);
      if (n > 0 && d <= range_of(c, owner, k) && !(best && best.d <= d)) best = { from: b.id, role: k, d, n };
    }
  return best;
}
function take(b, role, n) {
  if (b.a) return void ((b.a.wing ||= { out: 0, lost: 0 }).out += n);
  b.pl.air[role] -= n;
  if (!(b.pl.air[role] > 0)) delete b.pl.air[role];
}
const put = (pl, role, n) => {
  if (n > 0) (pl.air ||= {})[role] = (pl.air[role] || 0) + n;
  pl.air_of = pl.owner;
};
export const sat_of = (c, owner, kind) => (c.air?.sats || []).find((s) => s.owner === owner && s.kind === kind) || null;

// ---------------------------------------------------------------- who gets through
const near_works = (c, owner, p, kind, r) => {
  let n = 0;
  for (const pl of c._list())
    if (pl.owner === owner && dist(pl.p, p) < r + 40 && stands(c, pl).n[kind])
      for (const q of of_place(c.land, pl.id)) if (q.sub === kind && !q.dead && dist(q.p, p) <= r) n++;
  return n;
};
const radar_at = (c, owner, p) =>
  owner === 'you'
    ? near_works(c, owner, p, 'radar', SKY.radar) > 0
    : c.lords.has(owner) && era(c, owner) >= 4 && !!seat_of(c, owner) && dist(seat_of(c, owner).p, p) < SKY.radar;
// Everything of owner that stands against machines over p: { n, rows, fighters: [[base, n]], shield, dome }. flies: false = only what shoots from the ground (missiles are too fast for fighters)
function sky_at(c, owner, p, target = null, flies = true) {
  const rows = [],
    ups = [],
    add = (text, n) => n > 0 && rows.push({ text, n: round(n * 10) / 10 }),
    out = { n: 0, rows, fighters: ups, shield: 0, dome: null };
  if (!owner) return out;
  const age = era(c, owner);
  if (flies) {
    const reach = range_of(c, owner, 'fighter');
    let n = 0;
    if (!target || target.kind)
      for (const b of bases(c, owner)) {
        const k = b.have('fighter');
        if (!k || dist(b.p, p) > reach || b.a) continue;
        n += k;
        ups.push([b, k]);
      }
    add('Fighters in reach', n);
    let g = 0;
    for (const m of c.air?.missions || []) if (m.of === owner && m.do === 'guard' && m.stage === 'over' && dist(m.p, p) < 40) g += m.n;
    add('Fighters on guard above', g * 1.5);
  }
  let men = 0,
    ships = 0;
  const count_in = (u) => {
    for (const k in u) if (u[k] > 0 && !SHIPS[k] && row_of(k)?.role === 'sky') men += u[k];
  };
  for (const a of c.armies.values())
    if (a.owner === owner && dist(a.p, p) < 24)
      if (a.sea) for (const k in a.units) ships += (SHIPS[k]?.[11].sky || 0) * a.units[k];
      else count_in(a.units);
  let guns = 0,
    posts = 0,
    nests = 0;
  for (const pl of c._list()) {
    if (pl.owner !== owner || dist(pl.p, p) > 70) continue;
    const here = dist(pl.p, p) < 30;
    if (here) {
      count_in(pl.garrison);
      if (pl.ships) for (const k in pl.ships) ships += ((SHIPS[k]?.[11].sky || 0) * pl.ships[k]) / 2;
      nests += pl.air?.drone || 0;
    }
    if (owner !== 'you') {
      if (here && age >= 4 && pl.kind === 'castle') guns += (pl.level || 1) * 0.8 * (1 - (pl.sky_hurt || 0));
      continue;
    }
    if (age < 4) continue;
    for (const q of of_place(c.land, pl.id)) {
      if (q.dead) continue;
      const d = dist(q.p, p);
      if (q.sub === 'aaguns' && d < 30) guns += 2;
      else if (q.sub === 'drone_nest' && d < 30) nests += 2;
      else if (q.sub === 'shield' && d < 40) out.shield = 1;
      else if (q.sub === 'citydome' && d < 30) out.dome ||= pl;
      else if (q.kind === 'tower' && d < 30 && ['flak', 'skymissile', 'lasergun'].includes(arm_of(q))) posts++;
    }
  }
  add('Guns that shoot upward', men * 0.8);
  add('Sky guns', guns);
  add('Towers against planes', posts * 1.5);
  add('Drones', nests);
  add('Ships with sky guns', ships * 0.8);
  const all = rows.reduce((s, r) => s + r.n, 0);
  if (all && radar_at(c, owner, p)) add('Radar sees them early', all * 0.25);
  out.n = rows.reduce((s, r) => s + r.n, 0);
  return out;
}
export const sky_of = (c, owner, p) => sky_at(c, owner, p).n;
const where = (c, id) => c.places.get(id) || c.armies.get(+id) || null;
// x = { by, to (owner), target?, role, n, esc, p, real }. real: the truth, for the raid itself. Before that he who sends them gets what his scouts know, and a guess else.
export function gets_through(c, x) {
  const { by, to, role, n } = x,
    t = x.target !== undefined ? where(c, x.target) : null,
    sure = !!x.real || !to || (t ? intel_of(c, by, t).lvl >= 3 : !!sat_of(c, by, 'eye')),
    flies = role !== 'missile' && role !== 'lance';
  let S = role === 'lance' && !x.real ? { n: 0, rows: [], shield: 0, dome: null, fighters: [] } : null;
  if (!S && sure) S = sky_at(c, to, x.p, t, flies);
  if (!S) {
    const a = era(c, to),
      g = a < 4 ? 0 : (t?.kind === 'castle' ? 2 + 1.6 * (t.level || 1) : t?.kind ? 1 : 1.5) + (flies ? 1 : 0);
    S = { n: g, rows: g ? [{ text: 'A guess: nobody has counted their guns', n: round(g * 10) / 10 }] : [], shield: 0, dome: null, fighters: [] };
  }
  if (role === 'lance') S = { ...S, n: 0, rows: [], shield: 0 };
  const mine = plane_age(c, by, role) || era(c, by),
    newer = to === 'you' || c.lords.has(to) ? 1.25 ** clamp(era(c, to) - mine, -3, 3) : 1,
    quiet = role === 'bomber' && mine === 6 ? 0.6 : 1,
    raid = n + (x.esc || 0) * SKY.escort,
    press = (S.n * newer * quiet) / max(1, role === 'missile' ? raid * 1.5 : raid),
    shot = clamp(SKY.shot * press, 0, SKY.most);
  let through = max(0, 1 - SKY.turned * shot);
  const rows = S.rows.slice();
  if (newer !== 1) rows.push({ text: newer > 1 ? 'Their guns are newer' : 'Your machines are newer', n: round(S.n * (newer - 1) * 10) / 10 });
  if (S.shield) {
    through *= 0.4;
    rows.push({ text: 'A missile shield stops 6 in 10', n: 0 });
  }
  if ((role === 'missile' || x.nuke) && to && sat_of(c, to, 'shield')) {
    through *= 0.5;
    rows.push({ text: 'Their shield in the sky stops half', n: 0 });
  }
  const dome = S.dome && !((S.dome.dome_t || 0) > c.t) ? S.dome : null;
  if (dome) {
    through = 0;
    rows.push({ text: `The city dome holds ${some(3 - (dome.dome_n || 0), 'more raid')}`, n: 0 });
  }
  const T = tens(through),
    words = dome
      ? 'The dome will stop them.'
      : n === 1
        ? `${T >= 9 ? 'It should' : `${T} in 10 chance it will`} get through.`
        : T === 10
          ? 'Nearly all get through.'
          : `About ${T} of 10 get through.`;
  return {
    through,
    shot: role === 'lance' ? 0 : shot,
    turned: 1 - shot - through,
    sure,
    rows,
    words: (sure ? '' : 'A guess: ') + (sure ? words : low(words)),
    fighters: S.fighters,
    dome,
  };
}

// ---------------------------------------------------------------- missions
const HITS = {};
// what happens when a mission of this kind arrives: fn(c, m, R), R = { n, through: machines that arrive, shot: machines that fell, rows }
export function add_mission(id, fn) {
  HITS[id] = fn;
}
// Takes the machines from their base and sends them. m = { of, from, role, n, esc?, do, target, p0, p, aim?, ... } -> id, 0 = they are not there
export function fly(c, m) {
  const b = base_of(c, m.from),
    n = m.n ?? 1,
    esc = m.esc || 0;
  if (!b || b.owner !== m.of || !(n > 0) || b.have(m.role) < n || (esc && b.have('fighter') < esc + (m.role === 'fighter' || b.a ? n : 0))) return 0;
  take(b, m.role, n);
  if (esc) take(b, 'fighter', esc);
  return send(c, { p0: b.p, ...m });
}
// The same for machines that were taken already.
function send(c, m) {
  const A = air(c),
    id = (A.next = (A.next || 0) + 1),
    a = m.role === 'lance' ? 7 : plane_age(c, m.of, m.role) || era(c, m.of),
    M = { esc: 0, n: 1, aim: '', ...m, id, t0: c.t };
  M.p0 = V(m.p0.x, m.p0.y);
  M.p = V(m.p.x, m.p.y);
  M.fly = round(m.role === 'lance' ? 12 : max(SKY.least, dist(M.p0, M.p) / (SKY.speed[a - 1] * (PLANES[m.role]?.once ? 1.6 : 1))));
  if (m.ready > 0) {
    M.stage = 'ready';
    M.go = pc(c) + m.ready;
    M.hit = 0;
  } else start(c, M);
  delete M.ready;
  A.missions.push(M);
  return id;
}
function start(c, m) {
  m.stage = 'out';
  m.t0 = c.t;
  m.hit = c.t + m.fly;
  if (m.role === 'lance') show(c, 'ring', m.p.x, m.p.y, m.fly, 6);
  else show(c, 'launch', m.p0.x, m.p0.y, Math.atan2(m.p.x - m.p0.x, m.p.y - m.p0.y), era(c, m.of));
}
const at_now = (c, m) => {
  if (m.stage === 'ready') return m.p0;
  if (m.stage === 'over') return m.p;
  const k = clamp((c.t - m.t0) / max(1, m.fly), 0, 1),
    [a, b] = m.stage === 'home' ? [m.p, m.p0] : [m.p0, m.p];
  return V(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
};
const you_see = (c, m, p) => m.of === 'you' || sees(c, 'you', p) || (m.stage !== 'ready' && radar_at(c, 'you', p)) || !!sat_of(c, 'you', 'eye');
// A raid that comes for you, as far as you know of it: { place: id or '', left: seconds of your own clock until they start } or null
export function raid_on_you(c) {
  const m = (c.air?.missions || []).find(
    (w) => w.of !== 'you' && ['ready', 'out'].includes(w.stage) && w.do === 'bomb' && c.places.get(w.target)?.owner === 'you',
  );
  return m ? { place: m.known || m.stage === 'out' ? m.target : '', left: m.stage === 'ready' ? max(0, m.go - pc(c)) : 0 } : null;
}
// What is in the air and may be drawn.
export function air_look(c) {
  const out = [];
  for (const m of c.air?.missions || []) {
    const p = at_now(c, m);
    if (!you_see(c, m, p)) continue;
    const [f, t] = m.stage === 'home' ? [m.p, m.p0] : [m.p0, m.p];
    out.push({
      ...{ id: m.id, of: m.of, role: m.role, n: m.n, esc: m.esc, age: plane_age(c, m.of, m.role) || era(c, m.of), do: m.do, stage: m.stage },
      ...{ x: p.x, y: p.y, a: Math.atan2(t.x - f.x, t.y - f.y), to: V(m.p.x, m.p.y), left: m.stage === 'ready' ? m.fly : max(0, m.hit - c.t) },
    });
  }
  return out;
}
export const sats_look = (c) => (c.air?.sats || []).map((s) => ({ id: s.id, owner: s.owner, kind: s.kind, ready: !(s.next > c.t) }));

const roll = (c, x) => floor(x) + (c.rnd() < x - floor(x) ? 1 : 0);
// Some are shot at: { fell, worn }
const shoot = (c, n, share) => {
  const down = min(n, roll(c, n * share)),
    worn = min(down, roll(c, down * SKY.mended));
  return { fell: down - worn, worn };
};
// The soldiers aboard go to the barracks there.
function men_out(c, m, pl) {
  vet_move({ garrison: { ...m.units }, vet: m.vet || {}, names: {}, kind: 'lift' }, pl, m.units);
  for (const k in m.units) pl.garrison[k] = (pl.garrison[k] || 0) + m.units[k];
  m.units = {};
}
function come_home(c, m) {
  if (PLANES[m.role]?.once || m.role === 'lance' || m.role === 'sat') return;
  let b = base_of(c, m.from);
  if (!b || b.owner !== m.of)
    b = c
      ._list()
      .filter((q) => q.owner === m.of && room_of(c, q).planes > 0)
      .sort((x, y) => dist(x.p, m.p) - dist(y.p, m.p))
      .map((q) => base_of(c, q.id))[0];
  const all = m.n + m.esc + (m.worn || 0) + (m.worn_esc || 0);
  if (!b) return void (m.of === 'you' && all && c.tell('air', `${some(all, 'machine')} found no field to land on.`, m.p, 'bad'));
  if (b.a) {
    if (b.id === m.from) b.a.wing.out = max(0, b.a.wing.out - all - (m.gone || 0));
    return;
  }
  put(b.pl, m.role, m.n);
  put(b.pl, 'fighter', m.esc);
  if (m.units && count(m.units)) men_out(c, m, b.pl); // the place they flew to was lost: they come back
  for (const [role, n] of [
    [m.role, m.worn || 0],
    ['fighter', m.worn_esc || 0],
  ])
    if (n) (b.pl.worn ||= []).push({ role, n, t: c.t + SKY.mend });
}
const owner_at = (c, m) =>
  (typeof m.target === 'string' && m.target.startsWith('sat:')
    ? c.air.sats.find((s) => 'sat:' + s.id === m.target)?.owner
    : where(c, m.target)?.owner) || '';
function arrive(c, m) {
  const t = where(c, m.target),
    to = owner_at(c, m),
    name = m.role === 'sat' ? '' : names(c, m.of, m.role, m.n);
  if (m.do === 'sat') return void sat_up(c, m);
  if (t && !t.kind) m.p = V(t.p.x, t.p.y);
  const own = ['guard', 'lift', 'move'].includes(m.do),
    gone = !t && !String(m.target).startsWith('sat:'),
    fights = t?.fight || c.fights.some((f) => t && (f.place === t.id || f.a.some((L) => L.includes(t.id))));
  if (gone || (own ? to !== m.of : m.do !== 'see' && !c.hostile(m.of, to))) {
    if (m.of === 'you')
      c.tell(
        'air',
        gone
          ? `${name} found nobody there and turned back.`
          : `${name} turned back: ${own ? 'that is not ours anymore' : 'there is no war there now'}.`,
        m.p,
      );
    return home(c, m);
  }
  if (fights && !own && m.do !== 'see' && (m.waits = (m.waits || 0) + 1) < 12) return void (m.hit = c.t + 10); // they circle: nothing from outside changes a battle that runs
  if (fights && !own && m.do !== 'see') return home(c, m);
  const foe = own ? siege_over(c, t, m.of) : to,
    X = foe
      ? gets_through(c, {
          by: m.of,
          to: foe,
          role: m.role,
          n: m.n,
          esc: m.esc,
          p: m.p,
          target: own ? undefined : m.target,
          real: 1,
          nuke: m.do === 'nuke',
        })
      : { through: 1, shot: 0, rows: [], fighters: [] };
  const up = c.air.alarm?.how === 'up' && to === 'you' && c.t < c.air.alarm.t && !own;
  if (up) {
    const s = min(SKY.most, X.shot * 1.5);
    X.through = max(0, X.through - SKY.turned * (s - X.shot));
    X.shot = s;
  }
  const A = shoot(c, m.n, X.shot),
    E = shoot(c, m.esc, X.shot * 0.6),
    down = A.fell + E.fell,
    left = m.n - A.fell - A.worn,
    drop = X.shot < 1 ? min(left, roll(c, (left * X.through) / max(1e-6, 1 - X.shot))) : 0;
  if (X.dome) {
    X.dome.dome_n = (X.dome.dome_n || 0) + 1;
    if (X.dome.dome_n >= 3) {
      X.dome.dome_n = 0;
      X.dome.dome_t = c.t + DAY;
    }
  }
  if (down) show(c, 'wreck', m.p.x, m.p.y, 1, down);
  // the fighters that went up against them
  let theirs = 0;
  const duel = m.esc
    ? clamp(
        (0.3 * m.esc) /
          max(
            1,
            X.fighters.reduce((n, x) => n + x[1], 0),
          ),
        0,
        0.5,
      ) * (up ? 1.5 : 1)
    : up
      ? 0.08
      : 0;
  for (const [b, n] of X.fighters) {
    const L = shoot(c, n, duel);
    if (!(L.fell + L.worn) || !b.pl) continue;
    take(b, 'fighter', L.fell + L.worn);
    if (L.worn) (b.pl.worn ||= []).push({ role: 'fighter', n: L.worn, t: c.t + SKY.mend });
    theirs += L.fell;
  }
  m.n = left;
  m.esc -= E.fell + E.worn;
  m.worn = A.worn;
  m.worn_esc = E.worn;
  m.gone = down;
  const R = { n: m.n + A.fell + A.worn, lost: A.fell, through: drop, shot: down, worn: A.worn + E.worn, theirs, rows: X.rows, sure: true };
  const words = HITS[m.do]?.(c, m, R, t, to) || '';
  if (m.do !== 'nuke') report(c, m, R, t, to, words);
  if (m.stage === 'over') return;
  home(c, m);
}
const siege_over = (c, t, by) => {
  for (const a of c.armies.values()) if (a.owner !== by && !a.sea && c.hostile(a.owner, by) && dist(a.p, t.p) < 40) return a.owner;
  return '';
};
function home(c, m) {
  if (PLANES[m.role]?.once || m.role === 'lance' || m.n + m.esc + (m.worn || 0) + (m.worn_esc || 0) <= 0) {
    if (m.of !== 'sky' && base_of(c, m.from)?.a) c.armies.get(+m.from).wing.out = max(0, c.armies.get(+m.from).wing.out - (m.gone || 0));
    if (m.gone && m.do !== 'nuke' && base_of(c, m.from)?.a) c.armies.get(+m.from).wing.lost += m.gone; // a silo boat's missile is no plane
    return done(c, m);
  }
  if (m.gone && base_of(c, m.from)?.a) c.armies.get(+m.from).wing.lost += m.gone;
  const b = base_of(c, m.from);
  if (b) m.p0 = V(b.p.x, b.p.y);
  m.stage = 'home';
  m.t0 = c.t;
  m.hit = c.t + m.fly;
}
const done = (c, m) => {
  const i = c.air.missions.indexOf(m);
  if (i >= 0) c.air.missions.splice(i, 1);
};
function report(c, m, R, t, to, words) {
  if (m.of !== 'you' && to !== 'you') return;
  const at = t?.name || 'the army',
    who = names(c, m.of, m.role, R.n),
    lost = R.shot ? ` ${R.shot === 1 ? 'One' : R.shot} did not come back.` : '',
    fell = R.shot ? ` We shot down ${R.shot}.` : '';
  if (!words && !lost) return;
  if (m.of === 'you')
    c.tell(
      'air',
      `${m.role === 'lance' ? 'The lance' : who} over ${at}: ${words || 'done.'}${lost}${R.theirs ? ` They lost ${some(R.theirs, 'fighter')}.` : ''}`,
      m.p,
      R.through || !R.shot ? 'good' : 'bad',
    );
  else
    c.tell(
      'air',
      `${c.who(m.of)} bombed ${at}. ${R.through ? words : 'Not one bomb fell on us.'}${fell}${R.theirs ? ` We lost ${some(R.theirs, 'fighter')}.` : ''}`,
      m.p,
      R.through ? 'bad' : 'good',
    );
}

// ---------------------------------------------------------------- what falls
const strength_at = (c, m, n) => n * SKY.hit * (FITS[m.role]?.[m.aim] ?? 0.3) * AGE_K ** ((plane_age(c, m.of, m.role) || era(c, m.of)) - 1);
const WORKS = (q) => q.kind === 'house' && q.sub !== 'house';
const FIELDS = (q) => ['airfield', 'airport', 'silo', 'drone_nest'].includes(q.sub);
const MEANT = {
  walls: (q) => q.kind === 'wall' || q.kind === 'gate',
  guns: (q) => q.sub === 'aaguns' || (q.kind === 'tower' && q.arm && arm_of(q) !== 'archers'),
  field: FIELDS,
  works: WORKS,
  town: (q) => q.kind === 'house',
};
// Harm on pieces, what is broken already first. Returns how many came down.
function break_down(c, pl, dmg, ok) {
  const L = [...of_place(c.land, pl.id)].filter((q) => q.place === pl.id && !q.dead && q.hp > 0 && ok(q));
  L.sort((a, b) => a.hp / a.hp_max - b.hp / b.hp_max || a.id - b.id);
  let down = 0,
    hurt = 0;
  for (const q of L) {
    if (dmg <= 0) break;
    const hard = is_work(q) ? perk(c, pl.owner, 'wall_hp') : 1,
      d = min(dmg, q.hp * hard);
    q.hp -= d / hard;
    dmg -= d;
    hurt++;
    if (q.hp <= 1e-6) {
      q.hp = 0;
      q.dead = true;
      down++;
      if (pl.siege && (q.kind === 'wall' || q.kind === 'gate')) pl.siege.fell = (pl.siege.fell || 0) + 1;
    }
  }
  if (hurt) {
    c.land.rev++;
    if (down) c.land.plan_rev++;
    c._stands?.delete(pl.id);
  }
  return { down, hurt };
}
// Takes n men, first those of the roles in `first`.
function fell_men(u, n, first = []) {
  let left = n;
  const rank = (k) => (first.includes(row_of(k)?.role) ? 0 : 1);
  for (const k of Object.keys(u).sort((a, b) => rank(a) - rank(b) || u[b] - u[a] || (a < b ? -1 : 1))) {
    const d = min(left, u[k]);
    u[k] -= d;
    left -= d;
    if (!(u[k] > 0)) delete u[k];
    if (left <= 0) break;
  }
  return n - left;
}
const ship_hp = (u) => Object.keys(u).reduce((n, k) => n + (SHIPS[k]?.[3] || 0) * u[k], 0);
// Ships in a harbour or at sea: { sunk }
function hit_ships(c, box, key, dmg, age) {
  const u = box[key] || {},
    all = ship_hp(u) * AGE_K ** (age - 1);
  if (!all) return 0;
  const n = count(u);
  let hull = (box.hull ?? 1) - dmg / all,
    sunk = 0;
  while (sunk < n && hull < 0.35) {
    fell_men(u, 1);
    sunk++;
    hull = sunk < n ? (hull * (n - sunk + 1) + 0.6) / (n - sunk + 1) : 0;
  }
  box.hull = clamp(hull, 0.05, 1);
  return sunk;
}
function remember_it(c, m, pl, n) {
  for (const q of c._list()) {
    if (q.owner !== pl.owner || (q !== pl && q.region !== pl.region)) continue;
    const B = q.bombed,
      was = B && B.by === m.of ? B.n : 0;
    if (!B || B.by === m.of || n > B.n) q.bombed = { by: m.of, n: min(45, was + n), t: c.t };
  }
  for (const l of c.lords.values()) if (l.alive && l.id !== m.of) feel_add2(c, l.id, m.of, 'bombs', 'Bombed a town', l.id === pl.owner ? -12 : -5);
}
const waiting = (c, id) => (c.air?.missions || []).filter((w) => w.from === id && w.stage === 'ready');
HITS.bomb = (c, m, R, t) => {
  if (!R.through) return '';
  const orbit = m.role === 'lance',
    dmg = strength_at(c, m, R.through),
    E = (R.through * (FITS[m.role]?.[m.aim] ?? 0.3)) | 0 || 1;
  show(c, 'blast', m.p.x, m.p.y, orbit ? 3 : m.role === 'missile' ? 2 : 1, orbit ? 6 : 2 + min(6, R.through / 2));
  if (orbit) power_event(c, { kind: 'orbit', by: m.of, to: t.owner, place: t.kind ? t.id : '' });
  if (!t.kind) {
    if (t.sea) {
      const sunk = hit_ships(c, t, 'units', dmg, era(c, t.owner));
      if (!count(t.units)) {
        c._end_army(t);
        return 'the whole fleet went down.';
      }
      return sunk ? `${some(sunk, 'ship')} went down.` : 'their ships are hurt.';
    }
    const n = fell_men(t.units, min(floor(count(t.units) * (orbit ? 0.25 : 0.35)), max(1, round(E * 1.8))), ['gun', 'siege', 'sky']);
    if (!count(t.units)) c._end_army(t);
    return `${some(n, 'man', 'men')} fell on the road.`;
  }
  const pl = t,
    shelter =
      pl.owner === 'you' && c.air.alarm?.how === 'shelter' && c.t < c.air.alarm.t && (!c.air.alarm.place || c.air.alarm.place === pl.id) ? 0.25 : 1,
    out = [];
  if (['walls', 'guns', 'field'].includes(m.aim)) town_real(c, pl);
  if (MEANT[m.aim]) {
    const B = pl.town || pl.owner === 'you' ? break_down(c, pl, dmg, MEANT[m.aim]) : { down: 0, hurt: 0 };
    if (B.down)
      out.push(
        `${some(B.down, { walls: 'piece of wall', guns: 'gun post', field: 'field' }[m.aim] || 'building', { walls: 'pieces of wall', guns: 'gun posts' }[m.aim])} came down`,
      );
    else if (B.hurt) out.push(`${{ walls: 'the walls are cracked', guns: 'their gun posts are hit' }[m.aim] || 'buildings burn'}`);
  }
  if (m.aim === 'guns') {
    pl.sky_hurt = min(0.9, (pl.sky_hurt || 0) + E * 0.09);
    const n = fell_men(pl.garrison, min(floor(count(pl.garrison) * 0.35), round(E * 0.8)), ['sky', 'gun', 'siege']);
    if (n) out.push(`${some(n, 'man', 'men')} at the guns fell`);
  }
  if (m.aim === 'field') {
    let n = 0,
      want = ceil(E * 0.7);
    // those that stand there with warm engines burn first of all
    for (const w of waiting(c, pl.id))
      while (want > 0 && w.n > 0) {
        w.n--;
        want--;
        n++;
        if (!w.n) {
          if (w.esc) (pl.air ||= {}).fighter = (pl.air.fighter || 0) + w.esc; // the escort stood by: it is on the field like the others
          c.air.missions.splice(c.air.missions.indexOf(w), 1);
        }
      }
    for (const k of ['bomber', 'strike', 'fighter', 'eye', 'missile', 'drone'])
      while (want > 0 && pl.air?.[k] > 0) {
        take({ pl }, k, 1);
        want--;
        n++;
      }
    if (pl.hangar?.length) pl.hangar[0].t += 30 * E;
    out.push(n ? `${some(n, 'machine')} burned on the ground` : 'the field was empty');
  }
  if (m.aim === 'ships') {
    const n = hit_ships(c, pl, 'ships', dmg, era(c, pl.owner));
    if (pl.dock?.length) pl.dock[0].t += 20 * E;
    out.push(n ? `${some(n, 'ship')} went down in the harbor` : 'ships burn in the harbor');
  }
  if (m.aim === 'ways') {
    let n = 0;
    for (const w of roads_at(c, pl)) {
      if (n >= 3) break;
      if (!RIDE.way_hit(c, w.id, pl.p, 0.35 * E)) continue;
      w.gaps.at(-1).left = SKY.cut * DAY; // bombs tear up more than a raiding party does
      n++;
    }
    out.push(n ? 'the line is cut. No train and no truck goes through for at least two days' : 'the rails are bent but hold');
  }
  if (m.aim === 'works') {
    const l = c.lords.get(pl.owner);
    if (l) {
      const g = round(min(l.gold * 0.4, E * 22 * cost_of_age(era(c, l.id))));
      l.gold -= g;
      if (g) out.push(`stores worth ${g} gold burned`);
    }
  }
  // bombs that fall beside, and those that are meant for the town
  const spill = m.aim === 'town' ? 1 : (PLANES[m.role]?.spill ?? 0.3) * 0.25,
    folk = folk_in(pl),
    dead = min(floor(folk * 0.12), roll(c, folk * 0.012 * E * spill * shelter));
  if (dead > 0) {
    folk_dies(pl, dead);
    out.push(`${some(dead, 'person', 'people')} died`);
    power_event(c, { kind: m.aim === 'town' ? 'burnt' : 'raid', by: m.of, to: pl.owner, place: pl.id, n: dead, x: { air: 1 } });
  }
  if (m.aim === 'town') {
    pl.mood = max(0, (pl.mood ?? 50) - min(20, 2 * E) * shelter);
    pl.calm = max(0, (pl.calm ?? 100) - min(12, E));
    if (pl.siege && pl.siege.spirit !== undefined) pl.siege.spirit = max(0, pl.siege.spirit - min(15, 1.5 * E));
    (c.weary ||= {})[pl.owner] = min(100, (c.weary[pl.owner] || 0) + min(6, 0.6 * E));
    out.push('they are afraid');
  }
  if (AIMS[m.aim].fear) remember_it(c, m, pl, AIMS[m.aim].fear);
  return out.length ? out.join(', ') + '.' : 'little was hit.';
};
HITS.hunt = HITS.bomb;
HITS.see = (c, m, R, t) => {
  if (!R.through && R.shot) return '';
  if (t.owner !== m.of) intel_set(c, m.of, m.target, 3, { by: 'air' });
  if (m.of === 'you') reveal(c, m.p, 44, 'air');
  return 'every tent and every gun is counted.';
};
HITS.guard = (c, m) => {
  m.stage = 'over';
  m.t0 = c.t;
  m.hit = c.t + SKY.guard;
  return m.of === 'you' ? 'they stay a day.' : '';
};
HITS.move = (c, m, R, t) => {
  const b = base_of(c, t.id);
  if (!b) return '';
  m.from = b.id;
  m.fly = 0;
  return 'landed at their new field.';
};
HITS.lift = (c, m, R, t) => {
  const all = count(m.units),
    bring = R.n ? floor((all * (R.n - R.lost)) / R.n) : 0; // only the carriers take men down with them, not their escort
  const lost = fell_men(m.units, all - bring);
  men_out(c, m, t);
  return `${some(bring, 'soldier')} landed${lost ? `, ${lost} were lost on the way` : ''}.`;
};
function sat_up(c, m) {
  const A = air(c);
  A.sats.push({ id: (A.next = A.next + 1), owner: m.of, kind: m.aim, t: round(c.t), next: 0 });
  power_event(c, { kind: 'orbit', by: m.of, to: '', x: { up: m.aim } });
  if (m.of === 'you') c.tell('air', `${SATS[m.aim].name} circles above the land. ${SATS[m.aim].words}`, m.p, 'good');
  else c.tell('air', `${c.who(m.of)} put a new star into the sky: ${low(SATS[m.aim].name)}.`, null, '', 1);
  done(c, m);
}
const roads_at = (c, pl) => (RIDE.ways_of(c, pl.owner) || []).filter((w) => (w.a === pl.id || w.b === pl.id) && w.p > 0);

// After a battle: what the help from the sky cost. sup = [{ airstrike: times, missile, drones, paradrop, orbital }, ...] of b.report(). Called once by war.js.
RIDE.air_spent = (...a) => air_spent(...a); // war.js asks it so: it stands in a circle of imports with this file
export function air_spent(c, f, sup) {
  if (!c.full || !sup) return;
  for (const s of [0, 1]) {
    const u = sup[s] || {},
      who = f.owner[s],
      foe = f.owner[1 - s],
      gone = (role, n) => {
        // used up, from the nearest bases first
        for (let b; n > 0 && (b = air_reach(c, who, f.p, role)) && b.n > 0;) {
          const k = min(n, b.n);
          take(base_of(c, b.from), role, k);
          n -= k;
        }
      };
    if (u.airstrike) {
      const n = u.airstrike * 4,
        b = air_reach(c, who, f.p, 'strike') || air_reach(c, who, f.p, 'bomber');
      if (b) {
        const X = gets_through(c, { by: who, to: foe, role: b.role, n, p: f.p, real: 1 }),
          L = shoot(c, min(n, b.n), X.shot),
          B = base_of(c, b.from);
        if (B.a) (B.a.wing ||= { out: 0, lost: 0 }).lost += L.fell + L.worn;
        else if (L.fell + L.worn) take(B, b.role, L.fell + L.worn);
        if (B.pl && L.worn) (B.pl.worn ||= []).push({ role: b.role, n: L.worn, t: c.t + SKY.mend });
        if (who === 'you' && L.fell) c.tell('air', `${names(c, who, b.role, L.fell)} did not come back from the battle.`, f.p, 'bad');
      }
    }
    if (u.missile) gone('missile', u.missile);
    if (u.drones) gone('drone', u.drones);
    // shells and fuel come out of your stores, as much as is there
    if (who === 'you') {
      const G = GOODS_OF_AGE[era(c, who)],
        K = c.vault.keys,
        pay = (key, n) => key && n > 0 && (K[key] = max(0, (K[key] || 0) - n));
      pay(G.powder || G.metal, 3 * ((u.barrage || 0) + (u.shipfire || 0)));
      pay(G.fuel, 4 * (u.airstrike || 0) + 3 * (u.paradrop || 0));
    }
    let k = u.orbital || 0;
    for (const q of c.air?.sats || [])
      if (k > 0 && q.owner === who && q.kind === 'lance' && !(q.next > c.t)) {
        q.next = c.t + DAY;
        k--;
      }
  }
}

// ---------------------------------------------------------------- prices
export function plane_price(c, owner, role, n = 1) {
  const a = plane_age(c, owner, role),
    r = PLANES[role],
    g = GOODS_OF_AGE[max(1, a)],
    k = clamp(1 + fx(c, 'price.planes', owner) / 100, 0.3, 2),
    base = price_at(r, a || 4) * k,
    o = { gold: round(base * cost_of_age(max(1, a)) * (owner === 'you' ? 1 : 1.3)) * n };
  if (owner !== 'you' || a < 4) return o; // kings pay in gold alone, a little more
  o[g.metal] = ceil(base / 10) * n;
  if (g.high) o[g.high] = ceil(base / 25) * n;
  return o;
}
export const plane_keep = (c, owner, role) => {
  const a = plane_age(c, owner, role) || 4;
  return PLANES[role] ? price_at(PLANES[role], a) * cost_of_age(a) * KEEP : 0;
};
function fuel(c, owner, role, n, esc = 0) {
  const a = plane_age(c, owner, role);
  if (owner !== 'you' || a < 4 || !PLANES[role]) return {};
  return { [GOODS_OF_AGE[a].fuel]: max(1, ceil((n * price_at(PLANES[role], a) + esc * 60) / 90)) };
}
const all_of = (pl, role) =>
  (pl.air?.[role] || 0) +
  (pl.hangar || []).reduce((n, j) => n + (j.role === role ? j.n : 0), 0) +
  (pl.worn || []).reduce((n, j) => n + (j.role === role ? j.n : 0), 0);
function why_not(c, pl, role, n) {
  const a = plane_age(c, pl.owner, role);
  if (!a) {
    const need =
      { missile: 'silo', drone: 'drone_nest' }[role] || `${role}:${max(role === 'eye' ? 3 : 4, min(era(c, pl.owner), role === 'eye' ? 6 : 7))}`;
    return (!opened(c, need, pl.owner) && needs_text(c, need, pl.owner)) || 'Not in this age.';
  }
  const room = room_of(c, pl),
    s = slot(role);
  if (s === 'planes' && role !== 'eye' && pl.owner === 'you' && !room.field) return 'It needs an airfield here.';
  if (!room[s]) return { planes: 'It needs an airfield here.', missile: 'It needs a missile silo here.', drone: 'It needs a drone nest here.' }[s];
  if (used(c, pl, s) + n > room[s]) return `There is room for ${room[s]}, and ${used(c, pl, s)} are here.`;
  if (pl.siege) return 'Not while the place is surrounded.';
  return need_key(c, plane_price(c, pl.owner, role, n), 1, pl.owner).why;
}
const build_time = (c, owner, role) => SKY.secs[0] + price_at(PLANES[role], max(3, plane_age(c, owner, role))) * SKY.secs[1];
// { name, room, used, kinds: [{ role, name, words, n, making, worn, range, cost, ok, why, secs }], making: the first job, out: missions from here } or null when nothing can fly from there
export function base_look(c, from) {
  const b = base_of(c, from);
  if (!b) return null;
  if (b.a)
    return {
      name: b.name,
      room: { planes: planes_of(b.a) },
      used: planes_of(b.a),
      kinds: [],
      making: null,
      out: (c.air?.missions || []).filter((m) => m.from === b.id),
      free: b.have('strike'),
    };
  const pl = b.pl;
  return {
    name: pl.name,
    room: room_of(c, pl),
    used: used(c, pl, 'planes'),
    making: pl.hangar?.[0] ? { ...pl.hangar[0] } : null,
    out: (c.air?.missions || []).filter((m) => m.from === pl.id).map((m) => ({ ...m })),
    kinds: Object.keys(PLANES)
      .filter((r) => plane_age(c, pl.owner, r) || pl.air?.[r])
      .map((role) => {
        const why = why_not(c, pl, role, 1);
        return {
          ...{ role, name: plane_name(c, pl.owner, role), words: PLANES[role].words, n: pl.air?.[role] || 0, range: range_of(c, pl.owner, role) },
          ...{
            making: (pl.hangar || []).reduce((n, j) => n + (j.role === role ? j.n : 0), 0),
            worn: (pl.worn || []).reduce((n, j) => n + (j.role === role ? j.n : 0), 0),
          },
          ...{
            keep: round(plane_keep(c, pl.owner, role)),
            cost: plane_price(c, pl.owner, role),
            ok: !why,
            why,
            secs: round(build_time(c, pl.owner, role)),
          },
        };
      }),
  };
}

// ---------------------------------------------------------------- what is worth it
const goal_there = (c, by, t) =>
  !!t.siege ||
  (by === 'you' ? c.council?.draft?.to === t.id : c.lords.get(by)?.goal?.place === t.id) ||
  !!c.ops?.some?.((o) => o.by === by && o.to === t.id && !o.result);
// Every way to strike at a place or an army of somebody else. only: { from, roles } = the machines of one field (air_plan.js)
export function air_choices(c, by, target, only = null) {
  const t = where(c, target);
  if (!t || !t.owner || t.owner === by) return [];
  const I = intel_of(c, by, t),
    out = [],
    B = bases(c, by).filter((b) => dist(b.p, t.p) < 9999 && (!only || b.id === only.from)),
    lance = sat_of(c, by, 'lance'),
    his = c.lords.get(t.owner);
  const aims = !t.kind ? [t.sea ? 'ships' : 'men'] : ['walls', 'guns', 'field', 'ships', 'ways', 'works', 'town'];
  const got = new Map(); // the sum of who gets through is the same for every aim
  for (const aim of aims) {
    if (aim === 'walls' && t.kind !== 'castle') continue;
    if (aim === 'ships' && t.kind && !(count(t.ships || {}) > 0 && I.lvl >= 2)) continue;
    if (aim === 'field' && !((I.lvl >= 2 || by !== 'you') && (waiting(c, t.id).length > 0 || Object.keys(t.air || {}).some((k) => t.air[k] > 0))))
      continue;
    if (aim === 'ways' && !roads_at(c, t).length) continue;
    let best = null;
    for (const role of ['strike', 'bomber', 'drone', 'missile', 'lance']) {
      const fit = FITS[role][aim];
      if (!fit || (only && !only.roles.includes(role)) || (role === 'lance' && (!lance || lance.next > c.t))) continue;
      const L =
        role === 'lance' ? [{ id: 'sky', p: t.p, have: () => 1 }] : B.filter((b) => b.have(role) > 0 && dist(b.p, t.p) <= range_of(c, by, role));
      if (!L.length) continue;
      const b = L.reduce((x, y) => (y.have(role) > x.have(role) ? y : x)),
        n = min(b.have(role), 12),
        esc = PLANES[role]?.once || role === 'lance' || b.a ? 0 : min(b.have('fighter'), ceil(n / 2)),
        key = `${b.id}/${role}`,
        X = got.get(key) || gets_through(c, { by, to: t.owner, target, role, n, esc, p: t.p });
      got.set(key, X);
      const E = n * X.through * fit,
        lost = PLANES[role]?.once ? n : n * X.shot * (1 - SKY.mended),
        price = role === 'lance' ? 0 : price_at(PLANES[role], plane_age(c, by, role) || 4),
        goal = goal_there(c, by, t),
        worth = {
          walls: goal ? 11 : 2,
          guns: goal ? 10 : 6,
          field: 9,
          ships: 7,
          ways: 5,
          works: his ? 6 : 5,
          town: t.siege ? 6 : 3,
          men: 9,
        }[aim],
        score = worth * min(E, 14) - (lost * price) / 7 - (aim === 'town' ? 25 : 0);
      if (!best || score > best.score) best = { role, b, n, esc, X, E, lost, score };
    }
    if (!best) continue;
    const { role, b, n, esc, X, E } = best,
      dmg = E * SKY.hit * AGE_K ** (era(c, by) - 1),
      gain = {
        walls: `Breaks about ${some(max(1, round(dmg / (Defs.FORT?.[era(c, t.owner)]?.wall || 600))), 'piece')} of wall. Good before a storm.`,
        guns: `Takes out about ${tens(min(0.9, E * 0.09))} of 10 sky guns, and men at the guns. The next raid is safer.`,
        field: `Burns about ${some(max(1, round(E * 0.7)), 'machine')} before they fly.`,
        ships: 'Sinks or cripples ships before they sail.',
        ways: 'No train, truck or cart gets through for at least two days.',
        works: his
          ? `Burns stores: about ${round(min(his.gold * 0.4, E * 22 * cost_of_age(era(c, his.id))) / 10) * 10} gold he cannot spend on men.`
          : 'Burns works and stores.',
        town: `Fear. ${t.siege ? 'They will give up sooner.' : 'They tire of the war.'}`,
        men: `About ${n_many(max(1, round(min(count(t.units || {}) * 0.35, E * 1.8))), 'man falls', 'men fall')} before you meet them.`,
      }[aim],
      risk = [
        PLANES[role]?.once
          ? 'They do not come back.'
          : role === 'lance'
            ? 'It is ready again in a day.'
            : best.lost < 0.5
              ? `All ${n} should come back.`.replace('All 1 should', 'It should')
              : `About ${round(best.lost)} of ${n} lost.`,
        AIMS[aim].fear
          ? `People die. This region stays angry for a year (${AIMS[aim].fear} points of unrest if you take it), and every king likes you less.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      cmd = { do: 'air', from: b.id, role, n, ...(esc && { esc }), mission: 'bomb', target: t.kind ? t.id : t.id, aim };
    out.push({
      ...{
        id: aim,
        name: AIMS[aim].name,
        gain,
        risk,
        role,
        n,
        esc,
        from: b.id,
        through: X.through,
        sure: X.sure,
        words: X.words,
        rows: X.rows,
        lost: best.lost,
      },
      ...{ cmd, cost: fuel(c, by, role, n, esc), score: best.score },
    });
  }
  return out.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
}

// ---------------------------------------------------------------- orders
const int = (n, most) => Number.isInteger(n) && n > 0 && n <= most;
const starts = (c, by, t) => (t.owner && !c.hostile(by, t.owner) ? `This starts a war with ${c.who(t.owner)}.` : '');
const DO = {
  build(c, cmd, by) {
    const pl = c.places.get(cmd.from || cmd.place),
      n = cmd.n ?? 1;
    if (!pl || pl.owner !== by) return no('Choose a place of yours.');
    if (!PLANES[cmd.role]) return no('Nobody knows that machine.');
    if (!int(n, 24)) return no('One to twenty-four at a time.');
    const why = why_not(c, pl, cmd.role, n),
      cost = plane_price(c, by, cmd.role, n),
      of = build_time(c, by, cmd.role);
    if (why) return { ...no(why), cost };
    return {
      ok: true,
      cost,
      detail: { secs: round(of * n) },
      act: () => {
        take_key(c, cost, 1, by);
        const L = (pl.hangar ||= []),
          last = L.at(-1);
        pl.air ||= {};
        pl.air_of = by;
        // what was paid, so that stopping gives back a part of that and not of today's price
        if (last?.role === cmd.role && last.paid) {
          last.n += n;
          last.all += n;
          for (const k in cost) last.paid[k] = (last.paid[k] || 0) + cost[k];
        } else L.push({ role: cmd.role, n, t: of, of, all: n, paid: by === 'you' ? { ...cost } : {} });
      },
    };
  },
  stop(c, cmd, by) {
    const pl = c.places.get(cmd.from || cmd.place),
      j = pl?.owner === by && pl.hangar?.[cmd.i || 0];
    if (!j) return no('Nothing like that is being built.');
    return {
      ok: true,
      act: () => {
        const back = j.paid || plane_price(c, by, j.role, j.n),
          part = j.paid ? j.n / j.all : 1;
        if (by === 'you')
          for (const k in back)
            if (k === 'gold') c.vault.store.gold += floor(back.gold * part * 0.8);
            else c.vault.keys[k] = (c.vault.keys[k] || 0) + floor(back[k] * part * 0.8);
        pl.hangar.splice(cmd.i || 0, 1);
      },
    };
  },
  back(c, cmd, by) {
    const m = c.air?.missions.find((x) => x.id === cmd.id && x.of === by);
    if (!m || m.stage === 'home') return no('They are not on their way.');
    if (PLANES[m.role]?.once || m.role === 'lance' || m.do === 'sat') return no('It is too late to call that back.');
    if (m.units && count(m.units)) return no('They have soldiers aboard and must land.');
    return {
      ok: true,
      act: () => {
        const p = at_now(c, m),
          k = m.stage === 'out' ? clamp((c.t - m.t0) / max(1, m.fly), 0.05, 1) : 1;
        m.p = V(p.x, p.y);
        m.fly = max(1, round(m.fly * k));
        home(c, m);
      },
    };
  },
  sat(c, cmd, by) {
    const S = SATS[cmd.kind],
      pl = by === 'you' ? c.places.get(cmd.from) || c.mine().find((q) => stands(c, q).n.launchpad || stands(c, q).n.silo) : seat_of(c, by);
    if (!S) return no('Eye, shield or lance?');
    if (era(c, by) < S.age || !opened(c, S.thing, by)) return no(needs_text(c, S.thing, by) || 'Not in this age.');
    if (!pl || pl.owner !== by) return no('It needs a launch pad or a missile silo.');
    if (by === 'you' && !stands(c, pl).n.launchpad && !stands(c, pl).n.silo) return no('It needs a launch pad or a missile silo here.');
    const mine =
      (c.air?.sats || []).filter((s) => s.owner === by).length + (c.air?.missions || []).filter((m) => m.of === by && m.do === 'sat').length;
    if (mine >= SKY.sats) return no('Three are up there already. More would only get in each other’s way.');
    const a = era(c, by),
      cost = { gold: round(S.price * cost_of_age(a)) };
    if (by === 'you') cost[GOODS_OF_AGE[a].metal] = round(S.price / 10);
    const N = need_key(c, cost, 1, by);
    if (!N.ok) return { ...no(N.why), cost };
    return {
      ok: true,
      cost,
      act: () => {
        take_key(c, cost, 1, by);
        return {
          // send, not fly: a satellite is not a machine that stands at a field
          id: send(c, { of: by, from: pl.id, role: 'sat', do: 'sat', aim: cmd.kind, target: pl.id, p0: pl.p, p: V(pl.p.x + 60, pl.p.y + 60) }),
        };
      },
    };
  },
  // sirens: how 'shelter' (people go below: one in four of the dead, for gold) or 'up' (every fighter flies: more of them shot down, more of ours lost)
  alarm(c, cmd, by) {
    if (by !== 'you') return no('Only you can use this.');
    if (!['shelter', 'up'].includes(cmd.how)) return no('Shelters, or fighters up?');
    const L = cmd.place ? [c.places.get(cmd.place)] : c.mine();
    if (!L[0] || L.some((q) => q.owner !== 'you')) return no('Choose a place of yours.');
    const cost =
      cmd.how === 'shelter'
        ? { gold: max(5, round(L.reduce((n, q) => n + q.people, 0) * 0.12 * cost_of_age(era(c, 'you')))) }
        : { [GOODS_OF_AGE[max(4, era(c, 'you'))].fuel]: 4 };
    if (cmd.how === 'up' && !c.mine().some((q) => q.air?.fighter > 0)) return no('You have no fighters.');
    const N = need_key(c, cost);
    if (!N.ok) return { ...no(N.why), cost };
    return {
      ok: true,
      cost,
      act: () => {
        take_key(c, cost);
        air(c).alarm = { place: cmd.how === 'up' ? '' : cmd.place || '', how: cmd.how, t: c.t + DAY };
      },
    };
  },
};
function lance(c, cmd, by) {
  const S = sat_of(c, by, 'lance');
  if (!S) return no('You have no lance in the sky.');
  if (S.next > c.t) return no('It strikes once a day. Wait until it is overhead again.');
  const foe = String(cmd.target).startsWith('sat:') && c.air.sats.find((s) => 'sat:' + s.id === cmd.target);
  if (foe) {
    if (foe.owner === by) return no('That one is yours.');
    if (!c.hostile(by, foe.owner)) return no('You are not at war with them.');
    return {
      ok: true,
      act: () => {
        S.next = c.t + DAY;
        c.air.sats.splice(c.air.sats.indexOf(foe), 1);
        for (const who of new Set([by, foe.owner]))
          if (who === 'you')
            c.tell(
              'air',
              `${c.who(by)} shot ${c.who(foe.owner)}’s ${low(SATS[foe.kind].name)} out of the sky.`.replace(/^you/i, 'You'),
              null,
              by === 'you' ? 'good' : 'bad',
            );
        power_event(c, { kind: 'orbit', by, to: foe.owner });
      },
    };
  }
  return null;
}
export const AIR_ops = {
  weight: { air: 2 },
  air(c, cmd, by = 'you') {
    if (!c.full) return no('You have no machines that can fly here.');
    if (cmd.what) return Object.hasOwn(DO, cmd.what) ? DO[cmd.what](c, cmd, by) : no('What should they do?');
    const role = cmd.role,
      M = cmd.mission,
      n = cmd.n ?? 1,
      esc = PLANES[role]?.once || role === 'lance' ? 0 : cmd.esc || 0; // nothing flies along with what does not come back
    if (!['see', 'guard', 'bomb', 'hunt', 'lift', 'support', 'move'].includes(M))
      return no('Look, guard, bomb, hunt, carry men, help in a battle, or move?');
    const orbit = role === 'lance';
    if (orbit) {
      const r = lance(c, cmd, by);
      if (r) return r;
    } else if (!PLANES[role]) return no('Which machines?');
    const t = where(c, cmd.target);
    if (!t) return no('Choose where to.');
    if (t.kind && !known_place(c, t.id, by)) return no('Nobody knows the way there yet. Send scouts first.');
    if (!t.kind && t.owner !== by && !sees(c, by, t.p)) return no('Nobody sees them now.');
    if (M === 'support') {
      const f = c.fights.find((q) => q.place === t.id || q.a.some((L) => L.includes(t.id)));
      if (!f) return no('There is no battle there now. Machines in reach help in every battle by themselves: press the air strike button during it.');
      const power = {
          do: 'power',
          by,
          fight: f.id,
          power: { missile: 'missile', drone: 'drones', lance: 'orbital' }[role] || 'airstrike',
          ...(cmd.p && { p: cmd.p }),
        },
        r = c.preview(power);
      return r.ok ? { ok: true, why: r.why || '', act: () => c.do(power) } : no(r.why || 'Those machines cannot do that there.');
    }
    const b = orbit ? { id: 'sky', p: t.p, have: () => 1, name: 'the sky' } : base_of(c, cmd.from);
    if (!b || (!orbit && b.owner !== by)) return no('Choose a field of yours.');
    if (!int(n, 99)) return no('How many machines?');
    if (!Number.isInteger(esc) || esc < 0) return no('How many fighters go along?');
    if (b.pl?.siege && M !== 'move' && M !== 'bomb') return no('The field is under fire.');
    if (b.have(role) < n)
      return no(
        b.have(role)
          ? `Only ${names(c, by, role, b.have(role))} ${b.have(role) === 1 ? 'is' : 'are'} ready there.`
          : `No ${low(plane_name(c, by, role))} is ready there.`,
      );
    if (esc && b.have('fighter') - (role === 'fighter' || b.a ? n : 0) < esc) return no('There are not so many fighters ready.');
    const d = dist(b.p, t.p),
      far = orbit ? 9999 : range_of(c, by, role);
    if (d > far) return no(`Too far: ${round(d)} tiles, and they reach ${far}.`);
    if (!orbit && role !== 'missile' && [b.p, t.p].some((p) => weather_at(c, p).kind === 'storm')) return no('No machine flies in this storm.');
    if (!orbit && !PLANES[role].once && !b.pl && !b.a) return no('Choose a field.');
    const own = ['guard', 'lift', 'move'].includes(M);
    if (own && t.owner !== by) return no(`${t.name || 'That'} is not yours.`);
    if (!own && M !== 'see') {
      if (!t.owner) return no('Nobody rules there. There is no war to fight.');
      if (t.owner === by) return no('That is yours.');
      if (t.fight || c.fights.some((f) => f.place === t.id)) return no('A battle is going on there. Help your men with the air strike button.');
      if (by !== 'you' && c.lords.has(by) && !c.hostile(by, t.owner)) return no('There is no war.');
    }
    let aim = cmd.aim || '';
    if (M === 'see' && role !== 'eye') return no('That takes a machine that looks: a balloon, a scout plane or a spy drone.');
    if (M === 'guard' && role !== 'fighter') return no('Only fighters can guard.');
    if (M === 'hunt') {
      if (t.kind || !t.sea) return no('Choose a fleet.');
      aim = 'ships';
    }
    if (M === 'bomb') {
      if (!t.kind) aim = t.sea ? 'ships' : 'men';
      if (!AIMS[aim] || (t.kind && aim === 'men')) return no('What should they hit: walls, guns, machines, ships, rails, works or the town?');
      if (!FITS[role]?.[aim]) return no(`${plane_name(c, by, role)}s cannot do that.`);
      if (aim === 'walls' && t.kind !== 'castle') return no('There are no strong walls there.');
      if (aim === 'ways' && !roads_at(c, t).length) return no('No rail or paved way of theirs leads there.');
      if (aim === 'ships' && t.kind && by === 'you' && intel_of(c, by, t).lvl >= 2 && !count(t.ships || {})) return no('No ships lie there.');
    }
    let u = null;
    if (M === 'lift') {
      if (role !== 'bomber' || plane_age(c, by, role) < 5) return no('Only the big machines of a later age carry soldiers.');
      if (!t.kind || !room_of(c, t).planes || (by === 'you' && !room_of(c, t).field)) return no('They need a field to land on there.');
      u = {};
      for (const k in cmd.units || {}) if (cmd.units[k] > 0) u[k] = cmd.units[k];
      if (!b.pl || !count(u)) return no('Choose who goes aboard.');
      for (const k in u) if (!Number.isInteger(u[k]) || (b.pl.garrison[k] || 0) < u[k]) return no('There are not so many soldiers here.');
      if (count(u) > n * 40) return no(`There is room for ${n * 40} soldiers.`);
    }
    if (M === 'move') {
      if (!t.kind || t.id === b.id || b.a) return no('Choose another field.');
      const s = slot(role);
      if (PLANES[role].once) return no('Those stay where they were built.');
      if (used(c, t, s) + n + (s === 'planes' ? esc : 0) > room_of(c, t)[s]) return no('There is no room for them.');
    }
    const cost = orbit ? {} : fuel(c, by, role, n, esc),
      N = need_key(c, cost, 1, by);
    if (!N.ok) return { ...no(N.why), cost };
    const foe = own ? '' : t.owner,
      X = foe ? gets_through(c, { by, to: foe, target: t.id, role, n, esc, p: t.p }) : null;
    return {
      ok: true,
      cost,
      why: M === 'see' || own ? '' : starts(c, by, t),
      detail: {
        eta: orbit ? 12 : round(max(SKY.least, d / SKY.speed[max(3, plane_age(c, by, role)) - 1])),
        ...(X && { through: X.through, words: X.words, rows: X.rows, sure: X.sure }),
      },
      act: () => {
        if (!own && M !== 'see') {
          c._war(by, t);
          if (!c.hostile(by, t.owner)) return { id: 0 }; // no war came of it: nothing starts, nothing is paid
        }
        take_key(c, cost, 1, by);
        if (orbit) sat_of(c, by, 'lance').next = c.t + DAY;
        else {
          take(b, role, n);
          if (esc) take(b, 'fighter', esc);
        }
        const m = { of: by, from: b.id, role, n, esc, do: M, aim, target: t.id, p0: b.p, p: t.p };
        if (orbit) m.p0 = t.p;
        if (u) {
          m.vet = {};
          const box = { units: {}, vet: m.vet, names: {} };
          vet_move(b.pl, box, u);
          for (const k in u) {
            b.pl.garrison[k] -= u[k];
            if (!(b.pl.garrison[k] > 0)) delete b.pl.garrison[k];
          }
          m.units = u;
          m.vet = box.vet;
        }
        if (by !== 'you' && t.owner === 'you' && M === 'bomb') m.ready = SKY.warn;
        const id = send(c, m);
        if (by !== 'you' && t.owner === 'you') siren(c, c.air.missions.at(-1), t);
        return { id };
      },
    };
  },
};

// ---------------------------------------------------------------- they come for you
// The first sign, a minute of your own clock before they start: with radar we know where to and how many, without it only that they come.
function siren(c, m, t) {
  const R = radar_at(c, 'you', m.p0) || radar_at(c, 'you', t.p) || !!sat_of(c, 'you', 'eye'),
    at = t.name || 'your army',
    who = c.who(m.of);
  c.air.last_you = c.t;
  m.known = R ? 1 : 0;
  const text = R
    ? `${who} gets ${names(c, m.of, m.role, m.n)} ready. They will come to ${at}.`
    : new_words(c, [
        `${who}’s machines warm their engines. Nobody knows where they will go: a radar post would tell us.`,
        `Engines are running again on the airfields of ${who}. We cannot see where they will go.`,
        `${who} sends machines up once more. Without radar we shall hear them before we see them.`,
      ]);
  c.tell('air', text, R ? t.p : null, 'bad');
  m.say = text;
  ask_raid(c, m);
}
// The letter. When another one has just come it is tried again as long as they wait on their field.
function ask_raid(c, m) {
  const t = where(c, m.target),
    R = m.known,
    at = t?.name;
  if (!t || t.owner !== 'you') return;
  if (!t.kind || m.role === 'missile' || m.role === 'lance') return;
  const place = R ? t.id : '',
    hit = R && c.lords.get(m.of) && typeof m.from === 'string' && air_choices(c, 'you', m.from).find((x) => x.id === 'field' && x.through > 0.3);
  const id = ask_player(c, {
    ...{ kind: 'air_raid', text: m.say, size: 2, ttl: SKY.warn - 10, p: R ? t.p : null, x: { m: m.id }, key: 'air_raid' },
    options: [
      {
        id: 'shelter',
        text: R ? `Everybody in ${at} into the shelters` : 'Everybody everywhere into the shelters',
        help: 'One dies where four would have. Their lost work costs you gold.',
        cmd: { do: 'air', what: 'alarm', place, how: 'shelter' },
      },
      hit
        ? { id: 'first', text: 'Strike their field first', help: `${hit.words} ${hit.gain} ${hit.risk}`, cmd: hit.cmd }
        : {
            id: 'up',
            text: 'All fighters up',
            help: 'More of them are shot down, and more of ours do not come back.',
            cmd: { do: 'air', what: 'alarm', place: '', how: 'up' },
          },
      { id: 'on', text: 'Go on as always', help: 'The sky guns must do.' },
    ],
  });
  if (id) delete m.say; // it is asked
}
add_ask('air_raid', { gone: (c, q) => !c.air?.missions.some((m) => m.id === q.x?.m && m.stage === 'ready') });

// ---------------------------------------------------------------- every five seconds
function base_step(c, pl, dt) {
  if (pl.air_of && pl.air_of !== pl.owner) {
    // taken: some fly off to the next field of theirs, the rest burns
    const was = pl.air_of,
      to = c
        ._list()
        .filter((q) => q.owner === was && room_of(c, q).planes > used(c, q, 'planes'))
        .sort((a, b) => dist(a.p, pl.p) - dist(b.p, pl.p))[0];
    if (to)
      for (const k in pl.air || {}) {
        const n = PLANES[k]?.once ? 0 : min(floor(pl.air[k] * 0.6), max(0, room_of(c, to).planes - used(c, to, 'planes')));
        put(to, k, n);
      }
    for (const k of ['air', 'hangar', 'worn', 'air_of', 'sky_hurt']) delete pl[k];
    pl.air = {};
    return;
  }
  if (pl.sky_hurt) {
    pl.sky_hurt = max(0, pl.sky_hurt - dt / (6 * DAY));
    if (!pl.sky_hurt) delete pl.sky_hurt;
  }
  if (pl.worn?.some((w) => w.t <= c.t)) {
    for (const w of pl.worn) if (w.t <= c.t) put(pl, w.role, w.n);
    pl.worn = pl.worn.filter((w) => w.t > c.t);
  }
  const j = pl.hangar?.[0];
  if (!j || pl.siege) return;
  const room = room_of(c, pl),
    s = slot(j.role);
  if (!room[s] || (s === 'planes' && j.role !== 'eye' && pl.owner === 'you' && !room.field)) {
    // the silo or the field is gone: nothing is made in the open
    const mine = pl.owner === 'you';
    if (mine) DO.stop(c, { from: pl.id, i: 0 }, 'you').act();
    else pl.hangar.shift();
    if (mine) c.tell('raise', `${plane_name(c, 'you', j.role)}s for ${pl.name} are called off: the place they were made in is gone. Part of the price comes back.`, pl.p, 'bad');
    return;
  }
  j.t -= dt;
  let n = 0;
  while (j.t <= 0 && j.n > 0) {
    j.n--;
    n++;
    j.t += j.of;
    put(pl, j.role, 1);
  }
  if (j.n > 0) return;
  pl.hangar.shift();
  if (n && pl.owner === 'you') c.tell('raise', `${plane_name(c, 'you', j.role)}s stand ready in ${pl.name}: ${pl.air[j.role]}.`, pl.p, 'good');
}
export function air_step(c, dt = 5) {
  if (!c.full) return;
  const A = air(c);
  if (A.alarm && c.t >= A.alarm.t) delete A.alarm;
  for (const pl of c._list()) if (pl.air_of || pl.hangar?.length || pl.sky_hurt) base_step(c, pl, dt);
  for (const a of c.armies.values())
    if (a.wing?.lost > 0 && !a.path?.length && a.hull > 0.9) a.wing.lost = max(0, a.wing.lost - (0.25 * planes_of(a) * dt) / DAY);
  for (const m of [...A.missions]) {
    if (!A.missions.includes(m)) continue; // burned on the ground a moment ago
    if (m.stage === 'ready') {
      if (m.say) ask_raid(c, m);
      const b = base_of(c, m.from);
      if (b && b.owner !== m.of) done(c, m);
      else if ((c.play?.beat ? pc(c) >= m.go : true) || c.t - m.t0 > 600) {
        start(c, m);
        if (!m.known && owner_at(c, m) === 'you')
          c.tell('air', `They are in the air. ${c.who(m.of)}’s machines fly to ${where(c, m.target)?.name || 'your army'}.`, m.p, 'bad');
      }
      continue;
    }
    if (c.t < m.hit) continue;
    if (m.stage === 'home') {
      come_home(c, m);
      done(c, m);
    } else if (m.stage === 'over') home(c, m);
    else arrive(c, m);
  }
  const L = [...c.lords.keys()],
    l = c.lords.get(L[floor(c.n / 100) % max(1, L.length)]);
  if (l?.alive) king_sky(c, l);
}
on_slot('air_step', air_step);

// ---------------------------------------------------------------- kings: one of them each time
const MIX = { fighter: 4, strike: 3, bomber: 3 };
function best_raid(c, by, over = []) {
  const from = bases(c, by);
  if (!from.length) return null;
  const L = c
    ._list()
    .filter((q) => q.owner && q.owner !== by && q.kind !== 'site' && c.hostile(by, q.owner) && known_place(c, q.id, by) && !over.includes(q.owner))
    .map((q) => ({ q, d: min(...from.map((b) => dist(b.p, q.p))) - (goal_there(c, by, q) ? 200 : 0) }))
    .sort((a, b) => a.d - b.d || (a.q.id < b.q.id ? -1 : 1))
    .slice(0, 2); // more would take longer than a step may
  let best = null;
  for (const { q } of L)
    for (const x of air_choices(c, by, q.id)) {
      if (x.through < 0.45 || (c.air?.fails?.[`${by}:${q.id}:${x.id}`] || 0) > c.t) continue;
      if (x.id === 'town' && !cruel(by)) continue;
      if (!best || x.score > best.score) best = { ...x, to: q };
    }
  return best && best.score > 6 ? best : null;
}
const cruel = (id) => {
  const n = KINGDOMS[id]?.n;
  return !!n && n.trust < 0.45 && n.courage > 0.5;
};
function king_sky(c, l) {
  const age = era(c, l.id);
  if (age < 3) return;
  const A = air(c),
    castles = c._list().filter((q) => q.owner === l.id && king_field(q) && !q.siege);
  if (!castles.length) return;
  const foes = ['you', ...c.lords.keys()].filter((id) => id !== l.id && c.hostile(l.id, id)),
    purse = l.purse?.men ?? l.gold,
    all = {};
  for (const q of castles) for (const r in PLANES) all[r] = (all[r] || 0) + all_of(q, r);
  const flying = A.missions.filter((m) => m.of === l.id);
  for (const m of flying) all[m.role] = (all[m.role] || 0) + m.n;
  const n = (all.fighter || 0) + (all.strike || 0) + (all.bomber || 0),
    want = age < 4 ? 0 : 3 + age + min(6, castles.length * 2) + (foes.length ? 4 : 0);
  // new machines, never with the last of the gold
  let role = !all.eye && plane_age(c, l.id, 'eye') ? 'eye' : '';
  if (!role && n < want)
    role =
      Object.keys(MIX)
        .filter((r) => plane_age(c, l.id, r))
        .sort((a, b) => (all[a] || 0) / MIX[a] - (all[b] || 0) / MIX[b])[0] || '';
  if (!role && foes.length && plane_age(c, l.id, 'missile') && (all.missile || 0) < 3) role = 'missile';
  if (role) {
    const price = plane_price(c, l.id, role).gold,
      s = slot(role),
      q = castles
        .filter((x) => !(x.hangar?.length > 1) && used(c, x, s) < room_of(c, x)[s])
        .sort((a, b) => goal_near(c, l, a) - goal_near(c, l, b) || (a.id < b.id ? -1 : 1))[0];
    if (q && l.gold > price * 3 && purse > price && c.do({ do: 'air', what: 'build', by: l.id, from: q.id, role, n: 1 }).ok && l.purse)
      l.purse.men = max(0, l.purse.men - price);
  }
  for (const kind of ['eye', 'shield', 'lance'])
    if (age >= SATS[kind].age && !sat_of(c, l.id, kind) && l.gold > SATS[kind].price * cost_of_age(age) * 4) {
      if (c.do({ do: 'air', what: 'sat', by: l.id, kind }).ok) return;
    }
  if (!foes.length || flying.some((m) => m.do === 'bomb' || m.do === 'hunt') || c.t - ((A.flown ||= {})[l.id] ?? -1e9) < SKY.king) return;
  const x = best_raid(c, l.id, c.t - (A.last_you ?? -1e9) < SKY.rest ? ['you'] : []);
  if (!x || !c.do({ ...x.cmd, by: l.id }).ok) return;
  A.flown[l.id] = c.t;
  const F = (A.fails ||= {});
  for (const k in F) if (F[k] < c.t) delete F[k];
  F[`${l.id}:${x.to.id}:${x.id}`] = c.t + (x.through < 0.7 ? 6 : 3) * DAY; // not the same again at once
}
const goal_near = (c, l, q) => {
  const g = c.places.get(l.goal?.place);
  return g ? dist(g.p, q.p) : 0;
};

// ---------------------------------------------------------------- the council, and a test player
const next_plane = (c, pl, brave) => {
  const mix = brave ? { fighter: 2, strike: 3, bomber: 3 } : MIX;
  if (!pl.air?.eye && !why_not(c, pl, 'eye', 1) && !all_of(pl, 'eye')) return 'eye';
  return (
    Object.keys(mix)
      .filter((r) => !why_not(c, pl, r, 2))
      .sort((a, b) => all_of(pl, a) / mix[a] - all_of(pl, b) / mix[b])[0] || ''
  );
};
add_ideas('war', (c, { place }) => {
  if (!c.full || era(c, 'you') < 4) return [];
  const out = [],
    pl = c.places.get(place),
    foes = [...c.lords.keys()].some((id) => c.hostile('you', id)),
    r = pl?.owner === 'you' && !pl.hangar?.length ? next_plane(c, pl, false) : '';
  if (r) {
    const cost = plane_price(c, 'you', r, 2);
    if (cost.gold * 3 < c.vault.store.gold)
      out.push({
        act: { do: 'air', what: 'build', from: pl.id, place: pl.id, role: r, n: 2 },
        worth: foes ? 42 : 18,
        why: {
          id: 'war',
          text: `${pl.name} has ${pl.air?.[r] || 0} and room for more.`,
          say: `Ordered 2 ${low(plane_name(c, 'you', r))}s in ${pl.name}`,
          ask: `Build 2 ${low(plane_name(c, 'you', r))}s in ${pl.name}?`,
          bad: foes ? 35 : 15,
          key: 'planes:' + pl.id,
        },
      });
  }
  const x = foes && best_raid(c, 'you');
  if (x && x.id !== 'town')
    out.push({
      act: x.cmd,
      worth: round(min(70, 25 + x.score / 2)),
      why: {
        id: 'war',
        text: `${x.words} ${x.gain}`,
        say: `Sent ${x.n} ${low(plane_name(c, 'you', x.role))}s to ${x.to.name}`,
        ask: `Bomb ${x.to.name}: ${low(x.name)}? ${x.words}`,
        bad: 40,
        key: `air:${x.to.id}:${x.id}`,
        other: x.risk,
      },
    });
  return out;
});
add_ideas('build', (c, { place }) => {
  const pl = c.places.get(place);
  if (!c.full || !pl || era(c, 'you') < 4 || pl.kind !== 'castle' || !opened(c, 'airfield') || c.mine().some((q) => room_of(c, q).field)) return [];
  return [
    {
      spot: 'airfield',
      worth: 40,
      why: {
        id: 'war',
        text: 'Without a field no machine can guard your towns.',
        say: `Laid out an airfield in ${pl.name}`,
        ask: `Lay out an airfield in ${pl.name}?`,
        bad: 40,
        key: 'airfield:' + place,
      },
    },
  ];
});

// Builds a field, fills it, looks, and strikes where it pays. One order a call.
export function bot_air(c, style = 'steady') {
  if (!c.full || style === 'idle' || era(c, 'you') < 3) return null;
  const mine = c.mine().filter((q) => q.kind !== 'site'),
    rich = c.vault.store.gold,
    brave = ['raider', 'gambler'].includes(style),
    calm = ['turtle', 'builder', 'diplomat'].includes(style);
  const field = mine.find((q) => room_of(c, q).field);
  if (!field) {
    const L = mine.filter((q) => q.kind === 'castle' || q.id === seat_of(c, 'you')?.id),
      pl = L[floor(c.t / 15) % max(1, L.length)]; // another castle each time: not every one has flat ground for it
    if (era(c, 'you') < 4 || !pl || !opened(c, 'airfield') || rich < Defs.HOUSE.airfield.cost.gold * 2) return null;
    const p = c.spot(pl, 'airfield', { outer: 70 });
    return p ? c.do({ do: 'build', place: pl.id, cmd: { do: 'house', kind: 'airfield', p, angle: 0 } }) : null;
  }
  for (const q of mine) {
    const r = room_of(c, q).planes && !q.hangar?.length && next_plane(c, q, brave);
    if (r && plane_price(c, 'you', r, 2).gold * 2.5 < rich) return c.do({ do: 'air', what: 'build', from: q.id, role: r, n: r === 'eye' ? 1 : 2 });
  }
  const x = !calm && !c.air?.missions.some((m) => m.of === 'you' && m.do === 'bomb') && best_raid(c, 'you');
  return x && x.id !== 'town' ? c.do(x.cmd) : null;
}
