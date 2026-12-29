// Ships on the land map: harbours, fleets, cargo, blockade, landing, coast guns, traders. docs/full/war.md 12.2, 12.5 to 12.7. The battle itself is sea.js.
// What is kept, all of it in the save:
//   pl.ships = {cog: 3}              lie in the harbour of a place. harbour_of(c, pl) of waters.js: {p: the quay, sea: where ships lie, ice}
//   pl.dock = [{kind, n, t, of}]     in building there: t seconds until the next one floats, of = how long one takes
//   c.armies: a fleet is an army with sea: true. units {cog: 3} · hull 0.05 to 1 of all its ships together · hero aboard ·
//     cargo null or {units, engines, vet, names, gear} · food: days of bread, from age 3 on days of fuel ·
//     order {do, place, ...}: camp march home patrol {pts, i} blockade {place} bombard {place} land {place, beach, plan} ·
//     lies: true while it lies where a blockade or bombard order sent it (else it is still sailing there) ·
//     landing null or {army, fight, waves: [units that still sit in the boats], n: boats sent so far, of: how many in all, next: time of the next}
//   an army that came over a beach has beach: id of the place; a wave on its way in has boat: the fleet's id
//   c.carts: a trader is a cart with sea: true, {owner, from, to, goods, p, path}
// For whoever draws: fleet_look(c, a), harbour_look(c, pl), coast_guns(c, pl). They change nothing.
// Pictures (slots.js show): strike x, y, 0, 1 = a shell falls · sink x, y, 0, ships lost · board = a trader is taken · launch x, y, angle, gun age = a coast gun or a ship fires
import { n_many } from './leaf.js';
import { SHIPS } from './ships.js';
import { Defs } from './defs.js';
import { cost_of_age } from './eras.js';
import { GOODS_OF_AGE } from './goods_table.js';
import { KINGDOMS, perk } from './power/kingdoms.js';
import { on_slot, power_event, show } from './slots.js';
import { block_port } from './districts.js';
import { harbour_of, sea_path, sea_ways, shores_of, water, dock_spot } from './waters.js';
import { age_of, opened, needs_text, opener_of, fx } from './ages.js';
import { path_to, TECH } from './research.js';
import { need_key, take_key, burn_key } from './goods.js';
import { count, stands, take_food, store0 } from './city.js';
import { power } from './lords.js';
import { vet_move, gear0, army_new, in_time } from './war.js';
import { later, wait_for, waits } from './roads.js';
import { town_real } from './towns.js';
import { of_place } from './walls.js';
import { purse } from './seat.js';

// Everything that is tuned.
export const FLEET = {
  speed: [3, 3.4, 4, 5, 6, 7, 8], // tiles a second, by the age of the oldest ship
  near: 30, // tiles: a blockade works from here, and so near a harbour ships fill up, load and unload
  lie: 11, // so far before a harbour they lie
  meet: 12, // two fleets fight
  hail: 7, // a trader is taken
  days: [8, 8, 10, 12, 14, 20, 30], // of bread or fuel they carry, by age
  storm: 0.05, // of the hull a day in winter, out at sea
  mend: 0.25, // of the hull a day in harbour
  wood: 0.4, // wood for one gold of the price, ages 1 and 2
  metal: 1 / 6,
  fuel: 1 / 12,
  high: 1 / 20,
  secs: [12, 0.22], // to build one: seconds, and more for each gold of its price
  guns: { harm: 0.12, most: 0.6, night: 0.6, every: 8, share: 0.05, at_water: 12, his: 20 }, // landing: hull lost to each gun; passing: share of a gun's harm that hits
  waves: [2, 4, 40, 25], // fewest, most, men in one, seconds between them
  save: 1 / 3, // of a beaten landing gets back to the boats
  shell: { every: 10, wall: 0.03, men: 0.004 }, // one coast ship: share of a wall, share of the men inside
  rob: 0.6, // of a trader's goods are yours
  trade: { every: 240, gold: 14, most: 14 }, // a day between two traders of one harbour, gold for each side, so many at sea
};
// The guns of the coast by the age of who holds them: reach in tiles, harm of a shot (war.md 12.7). A stone thrower on a tower near the water is one.
export const COAST = [null, [27, 55], [36, 90], [46, 150], [64, 260], [90, 420], [110, 520], [120, 800]];

const DAY = Defs.CITY.day,
  V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  no = (why) => ({ ok: false, why }),
  clean = (u) => {
    for (const k in u) if (!(u[k] > 0)) delete u[k];
    return u;
  },
  plus = (u, v, m = 1) => {
    for (const k in v || {}) if (v[k]) u[k] = (u[k] || 0) + v[k] * m;
    return u;
  };
// What the map needs of a ship. (sea.js has the same rows for the fight; it is not imported here, because this file is in the circle of the campaign.)
const ROWS = {};
for (const k in SHIPS) {
  const [name, age, role, hp, , , , , crew, men, price] = SHIPS[k];
  ROWS[k] = { name, age, role, hp, crew, men, price };
}
const ship_row = (k) => ROWS[k],
  fleet_worth = (u) => Object.keys(u || {}).reduce((n, k) => n + (ROWS[k] ? u[k] * ROWS[k].price : 0), 0);
const kit_of = (c, owner) => KINGDOMS[owner === 'you' ? c.me : owner]?.kit || '',
  is_ship = (k) => Object.hasOwn(SHIPS, k),
  role = (k) => ship_row(k)?.role,
  roles = (u, r) => Object.keys(u).reduce((n, k) => n + (role(k) === r ? u[k] : 0), 0),
  some = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const seats_of = (u) => Object.keys(u || {}).reduce((n, k) => n + (is_ship(k) ? u[k] * ship_row(k).men : 0), 0);
export const aboard = (a) => count(a.cargo?.units || {});
export const heads = (a) => (a.sea ? aboard(a) : count(a.units)); // soldiers of an army or a fleet
const age_at = (u) => Math.max(1, ...Object.keys(u).map((k) => (u[k] > 0 && ship_row(k)?.age) || 1));
// How strong ships are in a fight, in gold; hull: of the whole fleet.
export const might = (u, hull = 1) => fleet_worth(u) * (0.3 + 0.7 * hull);
// How many of the biggest ships of your age close this harbor and hold out when those that lie in it break out: { n, name }
export function ships_to_close(c, pl) {
  const age = c.age_of('you'),
    foe = might(pl.ships || {}, pl.hull ?? 1) * 1.6,
    L = Object.keys(SHIPS)
      .filter((x) => SHIPS[x][2] === 'main' && SHIPS[x][1] <= age)
      .sort((a, b) => SHIPS[b][1] - SHIPS[a][1]),
    // the best you can build now, unless that takes a crowd of old ships: then the newest, which must be studied first
    k = L.find((x) => opened(c, x, 'you') && foe / might({ [x]: 1 }) <= 20) || L[0];
  if (!k) return null;
  return { n: Math.max(2, Math.ceil(foe / might({ [k]: 1 }))), name: SHIPS[k][0], kind: k };
}
// The next step towards that, one button at a time (src/ui/plan.js): a dock, a shipyard, ships, and out to sea. { words, tip, cmds } or { words, tip } while something is under way
export function way_to_close(c, pl) {
  const N = harbour_of(c, pl) && !pl.blockade && ships_to_close(c, pl);
  if (!N) return null;
  const need = might({ [N.kind]: N.n }),
    near = (L) => L.sort((a, b) => dist(a.p, pl.p) - dist(b.p, pl.p) || (a.id < b.id ? -1 : 1)),
    mine = near(c.mine().filter((q) => q.kind !== 'site' && !q.siege && c.land.places.get(q.id)?.coast)),
    out = fleets(c, 'you').filter((a) => !a.fight),
    fit = out.find((a) => might(a.units, a.hull) >= need * 0.95);
  if (fit) {
    if (fit.order?.do === 'blockade' && fit.order.place === pl.id) return { words: 'Your ships are on their way', tip: 'They close the harbor' };
    return { words: 'Send the ships to close the harbor', tip: `${fit.name}, ${count(fit.units)} ships`, cmds: [{ do: 'blockade', fleet: fit.id, place: pl.id }] };
  }
  const ports = mine.filter((q) => harbour_of(c, q)),
    full = ports.find((q) => might(q.ships || {}, q.hull ?? 1) >= need * 0.95);
  if (full) return { words: 'Send the ships to close the harbor', tip: `The ships that lie in ${full.name}`, cmds: [{ do: 'fleet', place: full.id, units: { ...full.ships }, then: 'blockade', to: pl.id }] };
  // what must be known first: how to build a shipyard, and this ship
  for (const [thing, what] of [['quay', 'a dock'], ['shipyard', 'a shipyard'], [N.kind, `the ${N.name}`]]) {
    if (opened(c, thing, 'you')) continue;
    const id = opener_of(c, thing),
      R = c.research,
      row = id && path_to(c, id);
    if (!id) return { words: `You cannot build ${what} yet`, tip: needs_text(c, thing, 'you') };
    if (R.now === id || R.queue.includes(id)) return { words: `Your scholars study ${TECH[id].name}`, tip: `It opens ${what}` };
    return { words: `Study ${TECH[id].name}`, tip: `It opens ${what}${row.length > 1 ? `. ${n_many(row.length, 'step')}` : ''}`, cmds: [{ do: 'research', id, first: 1 }] };
  }
  const yard = ports.find((q) => yards_of(c, q));
  if (yard) {
    const D = (yard.dock || []).reduce((n, j) => n + j.n, 0),
      more = Math.max(1, Math.ceil((need - might(yard.ships || {}, yard.hull ?? 1)) / might({ [N.kind]: 1 })));
    if (D) return { words: `${n_many(D, 'ship is', 'ships are')} being built in ${yard.name}`, tip: `It takes ${N.n} like the ${N.name}` };
    const cmd = { do: 'fleet', place: yard.id, what: 'build', kind: N.kind, n: Math.min(20, more) };
    for (; cmd.n > 1 && !c.preview(cmd).ok; ) cmd.n--; // as many as can be paid now
    return { words: `Build ${n_many(cmd.n, 'ship', 'ships')} in ${yard.name}`, tip: `${N.name}. It takes ${N.n} to close this harbor`, cmds: [cmd] };
  }
  const house = (q, kind, p, angle = 0) => p && { do: 'build', place: q.id, cmd: { do: 'house', kind, p: { x: p.x, y: p.y }, angle } };
  if (ports[0]) {
    for (const q of ports) {
      const at = dock_spot(c, q, 'shipyard');
      if (at) return { words: `Build a shipyard in ${q.name}`, tip: `Then ships: it takes ${N.n} like the ${N.name}`, cmds: [house(q, 'shipyard', at.p, at.angle)] };
    }
  }
  for (const q of mine) {
    const at = dock_spot(c, q),
      cmd = at && house(q, 'quay', at.p, at.angle);
    if (!cmd) continue;
    const then = `a shipyard, and ${N.n} ships like the ${N.name}`;
    if (ports[0]) return { words: `Build a dock in ${q.name} too`, tip: `${ports[0].name} has no room for a shipyard. Then ${then}`, cmds: [cmd] };
    return { words: `You have no dock: build one in ${q.name}`, tip: `Then ${then}`, cmds: [cmd] };
  }
  return null;
}
const hp_of = (u) => Object.keys(u).reduce((n, k) => n + (is_ship(k) ? u[k] * ship_row(k).hp : 0), 0);
const fleets = (c, owner) => [...c.armies.values()].filter((a) => a.sea && (!owner || a.owner === owner));
// Kings keep ships only at castles: to look for a quay in every village plan takes too long.
const has_port = (c, pl) => (pl.owner === 'you' || pl.kind === 'castle') && !!c.land.places.get(pl.id)?.coast;
const men_gone = 'They have nobody aboard.';

// {n: ships, big: the kind most of the price is in, kinds: [[id, n]] biggest first, hull, men: soldiers aboard, does: 'sail'|'lie'|'blockade'|'bombard'|'land'|'fight', at: place id, face}
export function fleet_look(c, a) {
  const kinds = Object.entries(a.units)
      .filter(([k, n]) => n > 0 && SHIPS[k])
      .sort((x, y) => y[1] * SHIPS[y[0]][10] - x[1] * SHIPS[x[0]][10] || (x[0] < y[0] ? -1 : 1)),
    o = a.order || {},
    to = a.path[0];
  let n = 0,
    men = 0;
  for (const [, m] of kinds) n += m;
  for (const k in a.cargo?.units || {}) men += a.cargo.units[k];
  const does = a.fight ? 'fight' : a.path.length ? 'sail' : a.landing ? 'land' : a.lies && (o.do === 'blockade' || o.do === 'bombard') ? o.do : 'lie';
  return {
    n,
    men,
    kinds,
    does,
    big: kinds[0]?.[0] || '',
    hull: a.hull ?? 1,
    at: o.place || '',
    face: to ? Math.atan2(to.x - a.p.x, to.y - a.p.y) : (a.face ?? 0),
  };
}

// ---------------------------------------------------------------- harbours
// {here: harbour_of or null, ships, dock, hull, yards, kinds: [{id, name, role, words, ok, why, cost, secs, men}], shut: words when nothing can sail, guns}
export function harbour_look(c, pl) {
  const H = harbour_of(c, pl),
    yards = yards_of(c, pl);
  return {
    here: H,
    ships: { ...(pl.ships || {}) },
    dock: (pl.dock || []).map((j) => ({ ...j })),
    hull: pl.hull ?? 1,
    yards,
    shut: !H ? 'There is no dock here.' : H.ice ? 'The harbor is frozen in.' : pl.blockade ? `${c.who(pl.blockade.by)} closed the harbor.` : '',
    guns: coast_guns(c, pl).n,
    kinds: Object.keys(SHIPS)
      .filter((k) => ship_row(k).age === yard_age(c, pl.owner, ship_row(k).role))
      .map((k) => {
        const r = ship_row(k),
          why = why_not(c, pl, k, 1);
        return {
          id: k,
          name: r.name,
          role: r.role,
          ok: !why,
          why,
          cost: ship_price(c, pl.owner, k),
          keep: Math.round(ship_keep(k)),
          secs: Math.round(build_time(c, pl, k)),
          men: r.men,
        };
      }),
  };
}
// The newest age this owner can build a ship of that job from; what is older is not built any more.
function yard_age(c, owner, job) {
  let best = 0;
  for (const k in SHIPS) if (SHIPS[k][2] === job && SHIPS[k][1] > best && opened(c, k, owner)) best = SHIPS[k][1];
  return best || Object.keys(SHIPS).reduce((n, k) => (SHIPS[k][2] === job ? Math.min(n, SHIPS[k][1]) : n), 9);
}
export function ship_price(c, owner, kind, n = 1) {
  const r = ship_row(kind),
    g = GOODS_OF_AGE[r.age],
    k = clamp(1 + fx(c, 'price.ships', owner) / 100, 0.3, 2) * perk(c, owner, 'ship_cost'),
    o = { gold: Math.round(r.price * cost_of_age(r.age) * k) * n };
  if (r.age < 3) o.wood = Math.round(r.price * FLEET.wood * k) * n;
  else {
    o[g.metal] = Math.round(r.price * FLEET.metal * k) * n;
    o[g.fuel] = Math.round(r.price * FLEET.fuel * k) * n;
  }
  if (g.high) o[g.high] = Math.round(r.price * FLEET.high * k) * n;
  return o;
}
// Gold a day for a ship or a plane that lies ready: crew, dock and spare parts, a small part of what it cost
export const KEEP = 0.012;
export const ship_keep = (kind) => ship_row(kind).price * cost_of_age(ship_row(kind).age) * KEEP;
export const ships_keep = (u) => Object.keys(u || {}).reduce((n, k) => n + (is_ship(k) && u[k] > 0 ? u[k] * ship_keep(k) : 0), 0);
// You need a shipyard; a king's harbour has one that nobody drew.
const yards_of = (c, pl) => (pl.owner === 'you' ? stands(c, pl).n.shipyard || 0 : harbour_of(c, pl) ? 1 : 0);
const build_time = (c, pl, kind) =>
  (FLEET.secs[0] + ship_row(kind).price * FLEET.secs[1]) /
  (kit_of(c, pl.owner) === 'sea' ? 1.25 : 1) /
  Math.max(1, yards_of(c, pl)) /
  (1 + block_port(c, pl).ships);
function why_not(c, pl, kind, n) {
  const r = ship_row(kind);
  if (!opened(c, kind, pl.owner)) return needs_text(c, kind, pl.owner) || 'Not yet.';
  if (r.age < yard_age(c, pl.owner, r.role)) return 'Nobody builds these anymore.';
  if (!harbour_of(c, pl)) return 'It needs a seaside dock.';
  if (!yards_of(c, pl)) return 'It needs a shipyard.';
  if (pl.siege) return 'Not while the place is surrounded.';
  return need_key(c, ship_price(c, pl.owner, kind, n), 1, pl.owner).why;
}
function dock_step(c, pl, dt) {
  if (pl.hull < 1) pl.hull = Math.min(1, pl.hull + (FLEET.mend * dt) / DAY);
  const j = pl.dock?.[0];
  if (!j) return;
  if (pl.siege || !yards_of(c, pl)) return;
  j.t -= dt;
  while (j.t <= 0 && j.n > 0) {
    j.n--;
    j.t += j.of;
    const had = count(pl.ships || {});
    pl.hull = ((pl.hull ?? 1) * had + 1) / (had + 1);
    pl.ships = plus(pl.ships || {}, { [j.kind]: 1 });
  }
  if (j.n > 0) return;
  pl.dock.shift();
  if (pl.owner === 'you') c.tell('raise', `New ships lie in the harbor of ${pl.name}: ${SHIPS[j.kind][0]}.`, pl.p, 'good');
}

// ---------------------------------------------------------------- coast guns
// {n, reach, harm, list: [{x, y}]}: heavy weapons on towers within 12 tiles of the water. Changes nothing.
const kept = new WeakMap();
export function coast_guns(c, pl) {
  const land = c.land,
    age = age_of(c, pl.owner),
    [reach, harm] = COAST[age];
  if (!land.sea || !pl.owner || !land.places.get(pl.id)?.coast) return { n: 0, reach, harm, list: [] };
  let M = kept.get(land);
  if (!M) kept.set(land, (M = new Map()));
  const key = `${land.plan_rev}/${land.pieces.size}/${pl.town ? 1 : 0}/${pl.level}/${age}`,
    old = M.get(pl.id);
  if (old?.key === key) return old.o;
  const list = [],
    his = [];
  const real = pl.town || !land.earth || pl.id === 'home',
    king = pl.owner !== 'you' && pl.kind === 'castle';
  if (real)
    for (const q of land.at_place(pl.id)) {
      if (q.dead || q.kind !== 'tower') continue;
      if (q.arm && Defs.ARM[q.arm]?.heavy && wet_near(land, q.p, FLEET.guns.at_water)) list.push(V(q.p.x, q.p.y));
      else if (king && his.length < 4 && wet_near(land, q.p, FLEET.guns.his)) his.push(V(q.p.x, q.p.y));
    }
  // a king puts guns on the towers at his shore without anybody drawing them, and beside the quay: more in a stronger castle
  if (king) {
    const H = harbour_of(c, pl),
      want = clamp((pl.level || 1) - (age > 1 ? 0 : 1), 0, 4);
    if (H) for (const x of [-3, 3, -6, 6]) his.push(V(H.p.x + x, H.p.y + x));
    for (const p of his) if (list.length < want) list.push(p);
  }
  const o = { n: list.length, reach, harm, list };
  M.set(pl.id, { key, o });
  return o;
}
function wet_near(land, p, r) {
  for (let y = -r; y <= r; y += 2)
    for (let x = -r; x <= r; x += 2) if (x * x + y * y <= r * r && water(land, land.tile(V(p.x + x, p.y + y)))) return true;
  return false;
}
const guns_at = (c, pl, p, k = 1) => {
  const G = coast_guns(c, pl);
  let n = 0;
  for (const q of G.list) if (dist(q, p) < G.reach * k) n++;
  return n;
};
// Every few seconds the guns of foes fire at a fleet that passes.
function under_fire(c, a, sec) {
  if ((sec + a.id) % FLEET.guns.every) return;
  for (const pl of c._list()) {
    if (!pl.owner || pl.owner === a.owner || !c.land.places.get(pl.id)?.coast || dist(pl.p, a.p) > 170 || !c.hostile(pl.owner, a.owner)) continue;
    const G = coast_guns(c, pl);
    if (!G.n) continue;
    let n = 0;
    for (const q of G.list)
      if (dist(q, a.p) < G.reach) {
        n++;
        show(c, 'launch', q.x, q.y, Math.atan2(a.p.x - q.x, a.p.y - q.y), age_of(c, pl.owner));
      }
    if (!n) continue;
    show(c, 'strike', a.p.x, a.p.y, 0, n);
    const ring = pl.siege?.by === a.owner && a.order?.do === 'blockade' && a.order.place === pl.id ? 0.3 : 1; // most guns of a ringed city look to the land
    a.hull -= (ring * n * G.harm * FLEET.guns.share * FLEET.guns.every * (c.night ? FLEET.guns.night : 1)) / Math.max(1, hp_of(a.units));
    if (a.fired !== pl.id) {
      a.fired = pl.id;
      if (a.owner === 'you') c.tell('shoot', `The guns of ${pl.name} fire at ${a.name}.`, a.p, 'warn');
      else if (pl.owner === 'you') c.tell('shoot', `Your guns at ${pl.name} fire at ships of ${c.who(a.owner)}.`, a.p, 'good');
    }
  }
}
// A fleet in shreds loses ships, the smallest first; those that are left are the better ones.
function hull_step(c, a) {
  a.hull = Math.min(1, a.hull ?? 1);
  while (a.hull < 0.2 && count(a.units)) {
    const k = Object.keys(a.units).sort((x, y) => ship_row(x).hp - ship_row(y).hp || (x < y ? -1 : 1))[0],
      n = count(a.units);
    a.units[k]--;
    clean(a.units);
    a.hull = n > 1 ? Math.max(0.05, a.hull) * (n / (n - 1)) + 0.05 : 0;
    show(c, 'sink', a.p.x, a.p.y, 0, 1);
    if (a.owner === 'you') c.tell('lost', `${a.name} has lost a ship: ${SHIPS[k][0]}.`, a.p, 'bad');
  }
  fit_cargo(a);
}
// No more men aboard than there are places.
function fit_cargo(a) {
  const men = aboard(a),
    room = seats_of(a.units);
  if (!men) return void (a.cargo &&= null);
  if (men > room) thin(a.cargo, room / men);
  if (!aboard(a)) a.cargo = null;
}
function thin(h, share) {
  const all = Math.floor(count(h.units) * share + 1e-9);
  let n = 0;
  for (const k in h.units) n += h.units[k] = Math.floor(h.units[k] * share);
  for (const k in h.units) if (n < all) (h.units[k]++, n++);
  for (const k in h.vet || {}) h.vet[k] *= share;
  clean(h.units);
}

// ---------------------------------------------------------------- putting to sea
const NUMBER = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
function new_fleet(c, by, p, units, x = {}) {
  const n = (c.flags['fleets_' + by] = (c.flags['fleets_' + by] || 0) + 1),
    a = {
      ...{ id: c.next++, owner: by, name: by === 'you' ? `${NUMBER[(n - 1) % 8]} fleet` : `${c.who(by)}'s ships`, sea: true },
      ...{ units: { ...units }, engines: {}, making: null, plans: [], hero: '', cargo: null, hull: 1, p: V(p.x, p.y), q: V(p.x, p.y), path: [] },
      ...{ order: { do: 'camp', place: '', p: V(p.x, p.y) }, food: FLEET.days[age_at(units) - 1], camp: true, fight: 0, speed: FLEET.speed[0] },
      ...{ seen: by === 'you', warned: '', warned_t: 0, hold: 0, safe: 0, loot: null, follow: 0, join: 0, lies: false, landing: null, ...x },
    };
  c.armies.set(a.id, army_new(a));
  return a;
}
// An army on the shore, out of the boats.
function new_army(c, a, p, cargo, x = {}) {
  const n = (c.flags['armies_' + a.owner] = (c.flags['armies_' + a.owner] || 0) + 1),
    b = {
      ...{ id: c.next++, owner: a.owner, name: a.owner === 'you' ? `${NUMBER[(n - 1) % 8]} army` : `${c.who(a.owner)}'s men` },
      ...{
        units: { ...cargo.units },
        engines: { ...(cargo.engines || {}) },
        making: null,
        plans: [],
        hero: '',
        p: V(p.x, p.y),
        q: V(p.x, p.y),
        path: [],
      },
      ...{
        order: { do: 'camp', place: '', p: V(p.x, p.y) },
        food: 2,
        camp: true,
        fight: 0,
        speed: 1.6,
        seen: a.owner === 'you',
        warned: '',
        warned_t: 0,
      },
      ...{ hold: 0, safe: 0, loot: null, follow: 0, join: 0, vet: { ...(cargo.vet || {}) }, names: { ...(cargo.names || {}) } },
      ...{ gear: { ...gear0(), ...(cargo.gear || {}) }, ...x },
    };
  c.armies.set(b.id, army_new(b));
  return b;
}
function hero_to(c, from, to) {
  if (!from.hero) return;
  const h = c.heroes.get(from.hero);
  if (h && !to.hero) {
    to.hero = from.hero;
    h.army = to.id;
    from.hero = '';
  }
}
// The dry tile nearest to p where men can stand, within r.
function dry(c, p, r = 14) {
  const nav = c.land.ways?.(),
    q = nav && c.land.centre_free(p, (t) => nav.walkable(t) && !water(c.land, t), r);
  return q ? V(q.x, q.y) : null;
}
export const wet = (c, p, r = 60) => {
  const w = sea_ways(c.land),
    t = w ? w.free_near(p, r) : -1;
  return t >= 0 ? c.land.centre(t) : null;
};
// A harbour of this owner within reach of the ships
function haven(c, a, r = FLEET.near) {
  let best = null,
    bd = r;
  for (const pl of c._list()) {
    if (pl.owner !== a.owner || !has_port(c, pl) || dist(pl.p, a.p) > r + 80) continue;
    const H = harbour_of(c, pl),
      d = H ? dist(H.sea, a.p) : 1e9;
    if (d < bd) {
      bd = d;
      best = pl;
    }
  }
  return best;
}

// ---------------------------------------------------------------- the way over the water. campaign.js asks these for every army with sea: true
// Where ships go that are sent to a place.
export function sea_gate(c, a, pl) {
  const o = a.order || {};
  if (o.do === 'land' && o.beach) {
    const s = shores_of(c.land, pl).find((x) => x.id === o.beach);
    if (s) return wet(c, s.p, 12) || s.p;
  }
  return harbour_of(c, pl)?.sea || c.land.quay?.(pl.id)?.water || wet(c, pl.p) || pl.p;
}
export function sail(c, a, to, now = false) {
  if (!now && later(c)) return (a.path = wait_for(a, to));
  a.blocked = 0;
  const goal = water(c.land, c.land.tile(to)) ? to : wet(c, to),
    from = water(c.land, c.land.tile(a.p)) ? a.p : wet(c, a.p);
  if (!goal || !from) return no_water(a);
  if (dist(from, goal) < 1.5) return (a.path = []);
  if (dist(from, goal) < 60 && open_water(c, from, goal)) return (a.path = [V(goal.x, goal.y)]);
  const way = sea_path(c.land, from, goal);
  if (way === undefined) return (a.path = wait_for(a, to));
  if (!way) return no_water(a);
  a.path = way.pts.slice(1).map((q) => V(q.x, q.y));
  return a.path;
}
function no_water(a) {
  a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: 'No ship can get there from here.' };
  a.follow = a.join = 0;
  return (a.path = []);
}
function open_water(c, a, b) {
  const n = Math.ceil(dist(a, b));
  for (let i = 1; i <= n; i++) if (!water(c.land, c.land.tile(V(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)))) return false;
  return true;
}
// The same as c.send for ships.
export function fleet_send(c, a, o) {
  const pl = o.place ? c.places.get(o.place) : null,
    b = o.to ? c.armies.get(o.to) : null;
  a.follow = o.to || 0;
  a.join = 0;
  a.hold = 0;
  a.warned = '';
  a.camp = a.lies = false;
  a.order = { ...o, place: o.place || '' };
  const to = pl ? sea_gate(c, a, pl) : b ? b.p : o.p;
  a.order.p = V(to.x, to.y);
  sail(c, a, to);
  if (!a.path.length) fleet_arrive(c, a);
}
// Is this fleet where its order wants it? A blockade and guns work from a little way off.
const halts = (c, a) => {
  const o = a.order,
    pl = c.places.get(o?.place);
  if (!pl || !['blockade', 'bombard'].includes(o.do)) return false;
  const d = dist(a.p, o.p);
  if (d < FLEET.lie) return true;
  if (d > FLEET.near - 4) return false;
  // out of reach of the guns, if that is near enough; siege ships reach a place from as far as they shoot
  return o.do === 'blockade' ? !guns_at(c, pl, a.p) && a.path[0] && guns_at(c, pl, a.path[0], 1.15) > 0 : d < reach_of(a) * 0.7;
};
const reach_of = (a) => Math.max(0, ...Object.keys(a.units).map((k) => (role(k) === 'siege' ? SHIPS[k][6][2] : 0)));
export function fleet_speed(c, a) {
  let v = Infinity;
  for (const k in a.units) if (a.units[k] > 0 && is_ship(k)) v = Math.min(v, FLEET.speed[ship_row(k).age - 1]);
  if (v === Infinity) v = FLEET.speed[0];
  if (c.weather === 'snow' || c.weather === 'rain') v *= 0.88;
  if (a.hull < 0.5) v *= 0.8;
  return v * (a.food > 0 ? 1 : 0.4) * perk(c, a.owner, 'ship_speed');
}
export function fleet_arrive(c, a) {
  const o = a.order || {},
    pl = o.place ? c.places.get(o.place) : null;
  a.camp = true;
  a.path = [];
  if (o.do === 'home') return fleet_in(c, a, pl);
  if (o.do === 'patrol') return;
  if (o.do === 'blockade' || o.do === 'bombard') {
    if (!a.lies) lie_down(c, a, pl);
    return;
  }
  if (o.do === 'land' && pl) return ashore(c, a, pl);
  if (a.follow) return;
  a.order = { do: 'camp', place: o.place || '', p: V(a.p.x, a.p.y), ...(o.why ? { why: o.why } : {}) };
  if (a.owner === 'you' && !o.why) c.tell('arrive', `${a.name} has arrived${pl ? ' at ' + pl.name : ''}.`, a.p);
}
function lie_down(c, a, pl) {
  a.lies = true;
  a.camp = true;
  a.path = [];
  a.face = Math.atan2(pl.p.x - a.p.x, pl.p.y - a.p.y);
  if (a.order.do === 'bombard' && a.owner === 'you') c.tell('siege', `${a.name} fires at ${pl.name}.`, a.p);
}
// Into the harbour: the ships lie there, the men go to the barracks.
function fleet_in(c, a, pl) {
  const H = pl && pl.owner === a.owner && harbour_of(c, pl);
  if (!H || H.ice) {
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: H ? 'The harbor is frozen in.' : 'There is no harbor of yours there anymore.' };
    return;
  }
  if (dist(a.p, H.sea) > FLEET.near) return void sail(c, a, H.sea);
  const had = count(pl.ships || {}),
    n = count(a.units);
  pl.hull = ((pl.hull ?? 1) * had + (a.hull ?? 1) * n) / Math.max(1, had + n);
  pl.ships = plus(pl.ships || {}, a.units);
  if (a.cargo) men_in(c, pl, a.cargo);
  if (a.hero) {
    const h = c.heroes.get(a.hero);
    h.army = 0;
    h.place = pl.id;
    pl.hero ||= a.hero;
  }
  if (a.loot) gain(c, a.owner, a.loot);
  if (a.owner === 'you') c.tell('army', `${a.name} lies in the harbor of ${pl.name}.`, pl.p);
  c.armies.delete(a.id);
}
function men_in(c, pl, cargo) {
  vet_move({ units: { ...cargo.units }, vet: cargo.vet || {}, names: cargo.names || {} }, pl, cargo.units);
  plus((pl.garrison ||= {}), cargo.units);
}
function gain(c, owner, goods) {
  const l = c.lords.get(owner);
  if (l) l.gold += (goods.gold || 0) + ((goods.food || 0) + (goods.wood || 0) + (goods.stone || 0)) * 0.3;
  else if (owner === 'you') plus(purse(c), goods);
}
// The nearest open harbour of theirs; without one they lie where they are. Returns the place.
export function fleet_home(c, a) {
  let best = null,
    bd = Infinity;
  for (const pl of c._list()) {
    if (pl.owner !== a.owner || pl.siege || !has_port(c, pl)) continue;
    const H = harbour_of(c, pl);
    if (!H || H.ice) continue;
    const d = dist(H.sea, a.p) * (pl.blockade ? 3 : 1);
    if (d < bd) {
      bd = d;
      best = pl;
    }
  }
  if (!best) {
    a.path = [];
    a.follow = a.join = 0;
    a.lies = false;
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: 'They have no open harbor to go home to.' };
    if (a.owner !== 'you' && !c.lords.get(a.owner)?.alive) c.armies.delete(a.id);
    return null;
  }
  fleet_send(c, a, { do: 'home', place: best.id });
  return best;
}

// ---------------------------------------------------------------- once a second for a fleet that does not fight
export function fleet_second(c, a) {
  const sec = Math.floor(c.n / 20),
    o = a.order || {};
  hull_step(c, a);
  if (!count(a.units)) return c._end_army(a);
  feed(c, a, sec);
  if (!c.armies.has(a.id)) return;
  under_fire(c, a, sec);
  hull_step(c, a);
  if (!count(a.units)) return c._end_army(a);
  if (a.landing) return landing_second(c, a);
  if (a.follow) {
    const b = c.armies.get(a.follow);
    if (!b || !b.sea) {
      a.follow = a.join = 0;
      a.path = [];
      a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: 'Those they followed are gone.' };
    } else if (a.join && dist(a.p, b.p) < 6 && b.owner === a.owner && !b.fight) return c._merge(a, b);
    else if (dist(a.p, b.p) > 4 && !waits(a) && (sec + a.id) % 3 === 0) sail(c, a, b.p);
  }
  if (halts(c, a) && !a.lies && !waits(a)) lie_down(c, a, c.places.get(o.place));
  if (o.do === 'patrol') patrol_second(c, a, o);
  else if (a.lies && o.do === 'blockade') block(c, a, c.places.get(o.place));
  else if (a.lies && o.do === 'bombard') shell(c, a, c.places.get(o.place), sec);
  if (o.do === 'patrol' || o.do === 'blockade') hunt(c, a);
}
// Bread, and from age 3 on fuel. In reach of a harbour of theirs they fill up.
function feed(c, a, sec) {
  const age = age_at(a.units),
    most = FLEET.days[age - 1],
    away = c.lords.has(a.owner);
  a.food = Math.max(0, a.food - 1 / DAY);
  const pl = a.food < most - 0.3 && (sec + a.id) % 5 === 0 ? haven(c, a) : null;
  if (pl && !pl.siege && !(pl.blockade && pl.blockade.fleet !== a.id)) {
    a.hull = Math.min(1, a.hull + (FLEET.mend * 5) / DAY);
    const want = Math.min(1, most - a.food);
    if (away) a.food += want;
    else if (age < 3) {
      const men = Math.max(6, Object.keys(a.units).reduce((n, k) => n + a.units[k] * ship_row(k).crew, 0) * 0.25 + aboard(a));
      if (pl.store.food > men * want) a.food += Math.max(0, take_food(c, pl, men * want).n / men);
    } else {
      const g = GOODS_OF_AGE[age].fuel,
        need = (fleet_worth(a.units) * want) / 400;
      if ((c.vault.keys?.[g] || 0) > 0.01) a.food += want * clamp((burn_key(c, g, need).part - 0.5) * 2, 0.1, 1);
    }
  } else if (c.season === 3 && !haven(c, a)) a.hull -= FLEET.storm / DAY; // storms, out at sea
  if (a.food > 2) a.told = 0;
  if (a.food < 1.5 && !a.told) {
    a.told = 1;
    if (away) return void (o_free(a) && fleet_home(c, a));
    c.tell('supply', `${a.name} is running out of ${age < 3 ? 'bread' : 'fuel'}. Bring them to a harbor of yours.`, a.p, 'warn');
  }
  if (a.food <= 0) a.hull -= 0.1 / DAY;
}
const o_free = (a) => !a.landing && a.order?.do !== 'home';
function patrol_second(c, a, o) {
  if (a.path.length) return;
  if (dist(a.p, o.pts[o.i]) < 4) {
    o.i = (o.i + 1) % o.pts.length;
    o.rest = c.t + 4;
  }
  if (!(o.rest > c.t)) {
    a.camp = false;
    sail(c, a, o.pts[o.i]);
    if (!a.path.length) o.i = (o.i + 1) % o.pts.length;
  }
}
// They take traders of a foe that come near.
function hunt(c, a) {
  for (const k of c.carts.values()) {
    if (!k.sea || k.owner === a.owner || dist(k.p, a.p) > 40 || !c.hostile(a.owner, k.owner)) continue;
    if (dist(k.p, a.p) < FLEET.hail) {
      c.carts.delete(k.id);
      a.loot = plus(a.loot || store0(), k.goods, FLEET.rob);
      show(c, 'board', k.p.x, k.p.y);
      if (a.owner === 'you') c.tell('robbed', `${a.name} took a trading ship of ${c.who(k.owner)}.`, k.p, 'good');
      else if (k.owner === 'you') {
        c.count.robbed++;
        c.tell('robbed', `${c.who(a.owner)}'s ships took one of your trading ships.`, k.p, 'bad');
      }
      power_event(c, { kind: 'cart_robbed', by: a.owner, to: k.owner, place: k.from });
    } else if (a.order.do === 'patrol' && dist(k.p, a.p) < 24 && open_water(c, a.p, k.p)) a.path = [V(k.p.x, k.p.y)];
    return;
  }
}

// ---------------------------------------------------------------- blockade
// Can ships come and go at this place? false: shut by a foe or by ice.
export function sea_open(c, pl) {
  return !(pl?.blockade || harbour_of(c, pl)?.ice);
}
const holds_shut = (c, pl, a) =>
  !!a &&
  a.lies &&
  !a.fight &&
  a.order?.do === 'blockade' &&
  a.order.place === pl.id &&
  c.hostile(a.owner, pl.owner) &&
  dist(a.p, a.order.p) < FLEET.near + 2 &&
  might(a.units, a.hull) > might(pl.ships || {}, pl.hull ?? 1);
function block(c, a, pl) {
  if (!pl || pl.owner === a.owner || !c.hostile(a.owner, pl.owner)) {
    a.lies = false;
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: 'There is no enemy harbor to close here.' };
    return;
  }
  if (pl.blockade || !holds_shut(c, pl, a)) return;
  pl.blockade = { by: a.owner, fleet: a.id, t: c.t, told: c.t };
  if (a.owner === 'you') c.tell('siege', `${a.name} has closed the harbor of ${pl.name}. No ship goes in or out.`, a.p, 'good');
  else if (pl.owner === 'you') c.tell('siege', `${c.who(a.owner)}'s ships have closed the harbor of ${pl.name}.`, pl.p, 'bad');
  power_event(c, { kind: 'blockade', by: a.owner, to: pl.owner, place: pl.id });
}
function blockade_step(c, pl, dt) {
  const B = pl.blockade,
    a = c.armies.get(B.fleet);
  if (a?.fight && a.order?.place === pl.id) return; // they are fighting for it
  if (!holds_shut(c, pl, a)) {
    const by = B.by;
    pl.blockade = null;
    if (by === 'you' || pl.owner === 'you') c.tell('siege', `The harbor of ${pl.name} is open again.`, pl.p, pl.owner === 'you' ? 'good' : '');
    return;
  }
  const l = c.lords.get(pl.owner);
  if (l) {
    l.gold = Math.max(0, l.gold - (18 * cost_of_age(age_of(c, pl.owner)) * dt) / DAY);
    // strong enough again: they come out
    if (might(pl.ships || {}, pl.hull ?? 1) > might(a.units, a.hull) * 0.75 && c.rnd() < (dt / DAY) * 4) break_out(c, pl, a);
  } else pl.mood = Math.max(0, pl.mood - (6 * dt) / DAY);
  if (c.t - B.told >= DAY / 2) {
    B.told = c.t; // the war goes his way by it: twice a day
    power_event(c, { kind: 'blockade', by: B.by, to: pl.owner, place: pl.id });
  }
}
function break_out(c, pl, foe) {
  const H = harbour_of(c, pl);
  if (!H || H.ice) return;
  const a = new_fleet(c, pl.owner, H.sea, pl.ships, { hull: pl.hull ?? 1 });
  pl.ships = {};
  fleet_send(c, a, { do: 'march', to: foe.id });
}

// ---------------------------------------------------------------- shelling a place
function shell(c, a, pl, sec) {
  if (!pl || pl.owner === a.owner || !c.hostile(a.owner, pl.owner)) {
    a.lies = false;
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: 'There is nobody to fire at here.' };
    return;
  }
  if ((sec + a.id) % FLEET.shell.every || c.fights.some((f) => f.place === pl.id)) return;
  let n = 0;
  for (const k in a.units)
    n += a.units[k] * (role(k) === 'siege' ? SHIPS[k][11].wall || 1 : role(k) === 'main' ? (SHIPS[k][11].wall || 0.3) * 0.5 : 0);
  if (!n) return;
  town_real(c, pl);
  let best = null,
    bd = Infinity;
  for (const q of of_place(c.land, pl.id)) {
    if (q.place !== pl.id || q.dead || !['wall', 'gate', 'tower'].includes(q.kind)) continue;
    const d = dist(q.p, a.p) - (q.kind === 'tower' && Defs.ARM[q.arm]?.heavy ? 12 : 0) - (1 - q.hp / q.hp_max) * 8; // guns first, and where it is broken already
    if (d < bd || (d === bd && q.id < best.id)) {
      bd = d;
      best = q;
    }
  }
  show(c, 'launch', a.p.x, a.p.y, Math.atan2(pl.p.x - a.p.x, pl.p.y - a.p.y), age_at(a.units));
  const at = best && bd < Math.max(40, reach_of(a) + 12) ? best.p : pl.p;
  show(c, 'strike', at.x, at.y, 0, Math.ceil(n));
  if (best && at === best.p) {
    best.hp = Math.max(0, best.hp - best.hp_max * FLEET.shell.wall * n);
    c.land.rev++;
    c._stands?.delete(pl.id);
    if (best.hp <= 0) {
      best.dead = true;
      c.land.plan_rev++;
      if (pl.siege) pl.siege.fell = (pl.siege.fell || 0) + 1;
      if (a.owner === 'you' || pl.owner === 'you')
        c.tell('siege', `Shells from the sea brought down a piece of ${pl.name}.`, best.p, a.owner === 'you' ? 'good' : 'bad');
    }
  }
  pl.shelled = (pl.shelled || 0) + count(pl.garrison) * FLEET.shell.men * n;
  if (pl.shelled >= 1) {
    const k = Object.keys(pl.garrison).sort((x, y) => pl.garrison[y] - pl.garrison[x] || (x < y ? -1 : 1))[0],
      m = Math.min(pl.garrison[k], Math.floor(pl.shelled));
    pl.shelled -= m;
    pl.garrison[k] -= m;
    clean(pl.garrison);
  }
}

// ---------------------------------------------------------------- landing
// What waits on each beach, for the choice: [{id, p, words, far, guns, harm: share of the hull that is lost, safe}], the safest first in `best`
export function beaches_of(c, pl, a = null) {
  const L = shores_of(c.land, pl).map((s) => {
    const g = guns_at(c, pl, s.p);
    return { ...s, guns: g, harm: a ? gun_harm(c, a, g) : Math.min(FLEET.guns.most, g * FLEET.guns.harm) };
  });
  const best = L.reduce((x, s) => (!x || s.harm < x.harm - 0.01 || (s.harm < x.harm + 0.01 && s.far > x.far) ? s : x), null);
  for (const s of L) s.best = s === best;
  return L;
}
const gun_harm = (c, a, g) =>
  Math.min(FLEET.guns.most, Math.max(0, g - roles(a.units, 'siege')) * FLEET.guns.harm * (c.night ? FLEET.guns.night : 1));
// Garrison and armies that would meet them on the sand.
function on_guard(c, pl, a) {
  const near = [...c.armies.values()].filter((b) => !b.sea && !b.fight && b.owner && c.hostile(b.owner, a.owner) && dist(b.p, a.p) < 24);
  return { near, men: power(pl.garrison) };
}
function ashore(c, a, pl) {
  const o = a.order,
    B = shores_of(c.land, pl).find((s) => s.id === o.beach) || shores_of(c.land, pl)[0],
    at = B && dry(c, B.p, 8);
  a.lies = true;
  if (!at || !a.cargo) {
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: at ? men_gone : 'There is no beach to land on here.' };
    return;
  }
  if (pl.owner === a.owner || !pl.owner || !c.hostile(a.owner, pl.owner)) {
    if (pl.owner !== a.owner) c._war(a.owner, pl);
    if (pl.owner === a.owner) return void (unload_at(c, a, at), (a.order = { do: 'camp', place: pl.id, p: V(a.p.x, a.p.y) }));
  }
  // the guns on the shore
  const g = guns_at(c, pl, B.p),
    h = gun_harm(c, a, g);
  if (g) {
    for (const q of coast_guns(c, pl).list) show(c, 'launch', q.x, q.y, Math.atan2(a.p.x - q.x, a.p.y - q.y), age_of(c, pl.owner));
    show(c, 'strike', a.p.x, a.p.y, 0, g);
  }
  if (h > 0) {
    a.hull -= h;
    thin(a.cargo, 1 - h / 2);
    if (a.owner === 'you') c.tell('fight', `The guns of ${pl.name} hit the boats on their way in.`, a.p, 'warn');
    hull_step(c, a);
    if (!count(a.units)) return c._end_army(a);
    if (!a.cargo) return void fleet_home(c, a);
  }
  const men = aboard(a),
    pw = power(a.cargo.units),
    W = on_guard(c, pl, a),
    stay = pl.owner === 'you' && (pl.kind === 'castle' || pl.kind === 'home' || c.wall_of(pl) > 1.6), // your men begin on their walls and stay there: nobody runs down to the beach without your word
    met = !stay && W.men > pw * 0.45 && !pl.siege && men > 3 && !c.fights.some((f) => f.place === pl.id);
  a.face = Math.atan2(at.x - a.p.x, at.y - a.p.y);
  if (!met) {
    const b = unload_at(c, a, at, { beach: pl.id });
    on_shore(c, a, b, pl, false);
    return;
  }
  // in waves, out of the boats
  const [least, most, each, every] = FLEET.waves,
    n = clamp(Math.ceil(men / each), least, most),
    waves = [];
  for (let i = 0; i < n; i++) {
    const u = {};
    for (const k in a.cargo.units) u[k] = Math.floor(((i + 1) * a.cargo.units[k]) / n) - Math.floor((i * a.cargo.units[k]) / n);
    if (count(clean(u))) waves.push(u);
  }
  const b = boat(c, a, waves.shift(), at, pl);
  hero_to(c, a, b);
  a.landing = { army: b.id, fight: 0, waves, n: 1, of: waves.length + 1, next: c.t + every, x: at.x, y: at.y };
  a.landing.fight = c._begin('sally', pl, [b], [], at, true, { landing: a.id }).id;
}
// One wave out of the cargo, standing in the surf. Those of a sea people do not mind the water.
function boat(c, a, u, p, pl) {
  const own = { units: {}, vet: {}, names: {} };
  vet_move(a.cargo, own, u);
  for (const k in u) a.cargo.units[k] -= u[k];
  clean(a.cargo.units);
  const engines = a.cargo.engines;
  a.cargo.engines = {};
  const b = new_army(c, a, p, { units: u, vet: own.vet, names: own.names, gear: a.cargo.gear, engines }, { boat: a.id, beach: pl.id });
  if (kit_of(c, a.owner) !== 'sea' && !Object.keys(a.units).some((k) => SHIPS[k][11].beach)) b.supply = 0.7; // wading
  if (!count(a.cargo.units)) a.cargo = null;
  return b;
}
function unload_at(c, a, p, x = {}) {
  const b = new_army(c, a, p, a.cargo, x);
  hero_to(c, a, b);
  a.cargo = null;
  return b;
}
function on_shore(c, a, b, pl, fought) {
  a.landing = null;
  a.order = { do: 'camp', place: pl.id, p: V(a.p.x, a.p.y), why: 'They hold the water behind the men on the beach.' };
  a.lies = true;
  b.boat = 0;
  b.beach = pl.id;
  b.food = Math.max(b.food, 2);
  b.order = { do: 'camp', place: pl.id, p: V(b.p.x, b.p.y), why: `They hold the beach before ${pl.name} and wait for your word.` };
  if (a.owner === 'you') {
    c.tell('army', `${b.name} is ashore before ${pl.name}${fought ? '. The beach is theirs' : ', and nobody stopped them'}.`, b.p, 'good', 2);
  } else {
    if (pl.owner === 'you') c.tell('attack', `${c.who(a.owner)} has landed men before ${pl.name}!`, b.p, 'warn');
    c.send(b, { do: 'storm', place: pl.id });
  }
}
function landing_second(c, a) {
  const L = a.landing,
    f = c.fights.find((x) => x.id === L.fight),
    b = c.armies.get(L.army),
    pl = c.places.get(a.order.place);
  if (f) {
    if (L.waves.length && c.t >= L.next && a.cargo) {
      const w = boat(c, a, L.waves.shift(), wave_at(c, L), pl);
      w.order = { do: 'camp', place: f.place, p: V(w.p.x, w.p.y) };
      (L.more ||= []).push(w.id);
      L.n++;
      L.next = c.t + FLEET.waves[3];
    }
    return;
  }
  // it is decided: who stands on the sand?
  const all = [b, ...(L.more || []).map((id) => c.armies.get(id))].filter((x) => x && !x.fight && x.boat === a.id);
  if (all.length && L.won !== 0) {
    const first = all[0];
    if (a.cargo) all.push(unload_at(c, a, wave_at(c, L), { boat: a.id }));
    for (const x of all.slice(1)) c._merge(x, first);
    return on_shore(c, a, first, pl, true);
  }
  for (const x of all) to_boats(c, x); // a wave that came too late
  a.landing = null;
  a.lies = false;
  if (a.owner === 'you')
    c.tell(
      'army',
      `The landing at ${pl.name} was beaten back. ${aboard(a) ? `${n_many(aboard(a), 'man is', 'men are')} in the boats.` : 'Nobody came back to the boats.'}`,
      a.p,
      'bad',
    );
  fleet_home(c, a);
}
const wave_at = (c, L) => dry(c, V(L.x, L.y), 8) || V(L.x, L.y);
// campaign.js: an army that lost its fight. Who can still reach the boats goes back aboard: true = it is gone from the land.
export function to_boats(c, b) {
  const a = b.boat && c.armies.get(b.boat);
  if (!a?.landing) return false;
  a.landing.won = 0;
  const own = { units: { ...b.units }, vet: b.vet, names: b.names, gear: b.gear };
  thin(own, FLEET.save);
  if (count(own.units)) {
    if (!a.cargo) a.cargo = { ...own, engines: {} };
    else {
      vet_move(own, a.cargo, own.units);
      plus(a.cargo.units, own.units);
    }
    fit_cargo(a);
  }
  hero_to(c, b, a);
  c._end_army(b);
  return true;
}
// Is this army on a beach fed over the water? A fleet of its owner has to lie near it.
export function sea_line(c, a) {
  if (!a?.beach) return false;
  for (const f of c.armies.values()) if (f.sea && f.owner === a.owner && !f.fight && f.food > 0 && dist(f.p, a.p) < 60) return true;
  return false;
}

// ---------------------------------------------------------------- fleets that meet, and what a battle leaves. All called by campaign.js
export function sea_meet(c, a, b, L) {
  if (a.fight || b.fight || a.safe > c.t || b.safe > c.t || a.landing || b.landing || !c.hostile(a.owner, b.owner)) return;
  const far = (a.lies && a.order?.do === 'blockade') || (b.lies && b.order?.do === 'blockade') ? FLEET.near - 8 : FLEET.meet;
  if (dist(a.p, b.p) > far) return;
  const still = b.path.length ? a : b,
    go = still === a ? b : a,
    near = (x) => L.filter((q) => q.sea && !q.fight && !q.landing && q.owner === x.owner && !(q.safe > c.t) && (q === x || dist(q.p, x.p) < 20));
  const side0 = near(still),
    side1 = near(go);
  const f = c._begin('sea', null, side0, side1, V((a.p.x + b.p.x) / 2, (a.p.y + b.p.y) / 2));
  if (f) for (const s of [side0, side1]) for (const x of s) x.was = { ...x.order };
}
// What SeaBattle wants to know of a side beside the ships.
export function sea_side(c, list) {
  let hull = 0,
    n = 0,
    men = 0,
    room = 0;
  for (const a of list) {
    const m = hp_of(a.units);
    hull += (a.hull ?? 1) * m;
    n += m;
    men += aboard(a);
    room += seats_of(a.units);
  }
  return { hull: n ? hull / n : 1, cargo: room ? clamp(men / room, 0, 1) : 0, kit: kit_of(c, list[0]?.owner) };
}
export const sea_points = (c, f) =>
  f.a.map((L) => {
    const a = L.map((id) => c.armies.get(id)).find(Boolean);
    return a ? V(a.p.x, a.p.y) : null;
  });
const strength = (c, side) => fleet_worth(side.units) * (0.3 + 0.7 * (side.hull ?? 1)) * (side.kit === 'sea' ? 1.1 : 1);
export function sea_guess(c, f) {
  const { sides } = c._field_args(f),
    a = strength(c, sides[0]),
    b = strength(c, sides[1]);
  return { win: Math.round(clamp(a ** 2 / Math.max(1e-9, a ** 2 + b ** 2), 0.01, 0.99) * 100) / 100 };
}
// Kings among themselves: the sums instead of the battle, in the words of SeaBattle.report().
export function sea_quick(c, f) {
  const { sides } = c._field_args(f),
    w = sides.map((s) => strength(c, s)),
    p = w[0] ** 2 / Math.max(1e-9, w[0] ** 2 + w[1] ** 2),
    win = c.rnd() < p ? 0 : 1,
    even = Math.min(1, w[1 - win] / Math.max(1, w[win])),
    keep = win === 0 ? [1 - 0.45 * even, 0.25] : [0.25, 1 - 0.45 * even],
    left = sides.map((s, i) => Object.fromEntries(Object.entries(s.units).map(([k, n]) => [k, Math.round(n * keep[i])]))),
    captured = [{}, {}];
  for (const k in sides[1 - win].units) {
    const n = Math.floor((sides[1 - win].units[k] - left[1 - win][k]) * 0.25);
    if (n > 0 && ship_row(k).age < 4) captured[win][k] = n;
  }
  const hull = [0, 0];
  hull[win] = 1 - 0.35 * even;
  hull[1 - win] = 0.5;
  return {
    ...{ over: win, left, captured, hull: hull.map((h, i) => h * (sides[i].hull ?? 1)), cargo: [keep[0], keep[1]], men_lost: [0, 0] },
    ...{ why: [], broke: [], engines_left: [{}, {}], heroes: ['', ''], note: '', sea: true, taken: {} },
  };
}
// After the ships were shared out again: hull, the men aboard, prizes. list = the fleets of both sides.
export function sea_after(c, f, r, list, was) {
  // ships each side has lost, sunk or taken: the event fight_end carries it on
  f.sunk = [0, 1].map((s) =>
    clean(
      Object.fromEntries(
        Object.keys(was[s])
          .filter(is_ship)
          .map((k) => [k, was[s][k] - list[s].reduce((n, a) => n + (a.units?.[k] || 0), 0)]),
      ),
    ),
  );
  for (const s of [0, 1]) {
    const L = list[s].filter((a) => a.sea);
    for (const a of L) {
      if (r.hull?.[s] > 0) a.hull = clamp(r.hull[s], 0.05, 1);
      if (a.cargo) {
        thin(a.cargo, clamp(r.cargo?.[s] ?? 1, 0, 1));
        fit_cargo(a);
      }
    }
    const prize = clean({ ...(r.captured?.[s] || {}) }),
      a = L.find((x) => count(x.units)) || L[0];
    if (!count(prize) || !a) continue;
    plus(a.units, prize);
    if (a.owner === 'you')
      c.tell('fight', `${some(count(prize), 'ship')} of theirs ${count(prize) === 1 ? 'is' : 'are'} yours now: ${names(prize)}.`, a.p, 'good');
  }
  const lost = Math.round((r.men_lost?.[0] || 0) + (r.men_lost?.[1] || 0));
  show(c, 'sink', f.p.x, f.p.y, 0, Math.max(1, Math.ceil(lost / 60)));
}
const names = (u) =>
  Object.keys(u)
    .map((k) => `${u[k]} ${SHIPS[k][0]}`)
    .join(', ');
// The beaten run for a harbour; who won goes on with what he was doing.
export function sea_done(c, a, won) {
  const was = a.was;
  delete a.was;
  if (!count(a.units)) return c._end_army(a);
  a.fight = 0;
  if (!won) {
    a.safe = c.t + 60;
    const h = fleet_home(c, a);
    if (a.owner === 'you') c.tell('army', `What is left of ${a.name} ${h ? `makes for ${h.name}` : 'has no harbor to run to'}.`, a.p, 'bad');
    return;
  }
  a.safe = 0;
  if (was?.do === 'patrol') a.order = was;
  else if (['blockade', 'bombard', 'land', 'home'].includes(was?.do) || (was?.do === 'march' && was.place)) fleet_send(c, a, was);
  else {
    a.path = [];
    a.follow = 0;
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: 'They won the fight here and wait for your next order.' };
  }
}
export function sea_stay(c, a, p) {
  const q = wet(c, p, 40);
  if (!q) return;
  a.p = V(q.x, q.y);
  a.q = V(q.x, q.y);
}
// Two fleets become one, or one two.
export function fleet_merge(c, a, b) {
  const n = count(a.units),
    m = count(b.units);
  b.hull = ((a.hull ?? 1) * n + (b.hull ?? 1) * m) / Math.max(1, n + m);
  if (a.loot) b.loot = plus(b.loot || store0(), a.loot);
  if (!a.cargo) return;
  if (!b.cargo) b.cargo = a.cargo;
  else {
    vet_move(a.cargo, b.cargo, a.cargo.units);
    plus(b.cargo.units, a.cargo.units);
    b.cargo.engines = plus({ ...(b.cargo.engines || {}) }, a.cargo.engines);
  }
  a.cargo = null;
}
export function fleet_split(c, a, b) {
  b.name = `${NUMBER[((c.flags['fleets_' + a.owner] = (c.flags['fleets_' + a.owner] || 0) + 1) - 1) % 8]} fleet`;
  b.p = V(a.p.x, a.p.y);
  b.q = V(a.p.x, a.p.y);
  b.cargo = null;
  b.landing = null;
  b.lies = false;
  const over = aboard(a) - seats_of(a.units);
  if (over <= 0) return;
  const u = {};
  let left = over;
  for (const k in a.cargo.units) {
    const n = Math.min(left, a.cargo.units[k]);
    if (n > 0) u[k] = n;
    left -= n;
  }
  b.cargo = { units: {}, engines: {}, vet: {}, names: {}, gear: a.cargo.gear };
  take_men(a.cargo, b.cargo, u);
  fit_cargo(b);
}
function take_men(from, to, u) {
  const U = from.kind ? from.garrison : from.units, // a place or people on the move
    own = { units: U, vet: (from.vet ||= {}), names: (from.names ||= {}) };
  to.vet ||= {};
  to.names ||= {};
  vet_move(own, to, u);
  for (const k in u) U[k] -= u[k];
  clean(U);
  plus(to.units, u);
}
// A foreign fleet that comes for a place of yours is told once.
export function fleet_warn(c, a) {
  const o = a.order || {},
    pl = c.places.get(o.place);
  // soldiers of a king you are at war with go aboard: the harbors talk, and you hear it when they leave, not when the sails are seen
  const word = !a.seen && o.do === 'land' && !!c.full && c.lords.has(a.owner) && c.hostile('you', a.owner);
  if ((!a.seen && !word) || !pl || pl.owner !== 'you' || a.warned === pl.id || !['blockade', 'land', 'bombard'].includes(o.do)) return;
  a.warned = pl.id;
  a.warned_t = c.t;
  const what = { blockade: 'to close its harbor', land: 'with soldiers aboard', bombard: 'to fire at it' }[o.do];
  if (word) return void c.tell('attack', `Sailors say ${c.who(a.owner)} has put soldiers on ships for ${pl.name}.${in_time(c, pl, count(a.cargo?.units || {}), c.eta(a))}`, pl.p, 'warn');
  c.tell('attack', `${c.who(a.owner)} sends ${some(count(a.units), 'ship')} to ${pl.name}, ${what}.${o.do === 'land' ? in_time(c, pl, count(a.cargo?.units || {}), c.eta(a)) : ''}`, a.p, 'warn');
}

// ---------------------------------------------------------------- traders
function trade_step(c) {
  const L = c._list().filter((q) => q.owner && q.owner !== 'robbers' && has_port(c, q));
  if (!L.length) return;
  const pl = L[Math.floor(c.n / 100) % L.length];
  let out = 0;
  for (const k of c.carts.values()) if (k.sea) out++;
  if (out >= FLEET.trade.most || pl.siege || !(c.t - (pl.sailed || -1e9) > FLEET.trade.every)) return;
  const H = harbour_of(c, pl);
  if (!H || !sea_open(c, pl)) return;
  pl.sailed = c.t;
  const to = L.filter((q) => q !== pl && !q.siege && !q.blockade && (q.owner !== pl.owner || pl.owner === 'you') && !c.hostile(q.owner, pl.owner))
    .map((q) => ({ q, d: dist(q.p, pl.p) }))
    .sort((a, b) => a.d - b.d || (a.q.id < b.q.id ? -1 : 1))
    .slice(0, 5);
  if (!to.length) return;
  const { q } = to[Math.floor(c.rnd() * to.length)],
    E = harbour_of(c, q),
    way = E && !E.ice && sea_ways(c.land)?.path(H.sea, E.sea);
  if (!way?.length) return;
  const gold = Math.round(FLEET.trade.gold * cost_of_age(Math.min(age_of(c, pl.owner), age_of(c, q.owner))) * (1 + Math.min(1, way.len / 600)));
  const k = {
    ...{ id: c.next++, owner: pl.owner, from: pl.id, to: q.id, sea: true, goods: { ...store0(), gold }, told: false, speed: 2.6 },
    ...{ p: V(H.sea.x, H.sea.y), q: V(H.sea.x, H.sea.y), path: way.slice(1).map((v) => V(v.x, v.y)) },
  };
  c.carts.set(k.id, k);
}
// A trader has reached the other harbour: both sides earn.
export function trader_in(c, k) {
  const to = c.places.get(k.to);
  if (!to?.owner || !sea_open(c, to) || c.hostile(k.owner, to.owner)) return;
  // port districts at either end earn their city more
  const more = (pl) => ({ ...k.goods, gold: Math.round(k.goods.gold * (1 + (pl ? block_port(c, pl).trade : 0))) });
  gain(c, k.owner, more(c.places.get(k.from)));
  if (to.owner !== k.owner) gain(c, to.owner, more(to));
  if (k.owner === 'you') c.count.carts++;
}

// ---------------------------------------------------------------- the stages of an attack over the sea (power/ops.js): ship, cross, beach
// The harbour of `by` whose ships carry most, for a landing at q
function best_port(c, by, q) {
  let best = null,
    room = 0;
  if (!c.land.sea || !c.land.places.get(q.id)?.coast || !shores_of(c.land, q).length) return { pl: null, room };
  for (const pl of c._list()) {
    if (pl.owner !== by || pl.siege || !count(pl.ships || {})) continue;
    const n = seats_of(pl.ships);
    if (n > room && harbour_of(c, pl) && !harbour_of(c, pl).ice) {
      room = n;
      best = pl;
    }
  }
  return { pl: best, room };
}
export const sea_room = (c, by, q) => best_port(c, by, q).room;
const STUCK = 2 * DAY;
export function op_ship(c, op, order, failed) {
  const L = op.armies.map((id) => c.armies.get(id)).filter((a) => a && !a.sea),
    q = c.places.get(op.to);
  if (!op.port) {
    const { pl, room } = best_port(c, op.by, q);
    if (!pl || room < L.reduce((n, a) => n + count(a.units), 0)) return failed(c, op, 'sea');
    op.port = pl.id;
    op.boarding = c.t;
    for (const a of L) order(c, op, { do: 'march', army: a.id, place: pl.id });
    return false;
  }
  const pl = c.places.get(op.port);
  if (pl.owner !== op.by || c.t - op.boarding > STUCK) return failed(c, op, 'sea');
  if (L.some((a) => a.fight || a.path.length || dist(a.p, pl.p) > (pl.rim || 13) + 20)) {
    for (const a of L)
      if (!a.fight && !a.path.length && dist(a.p, pl.p) > (pl.rim || 13) + 20) order(c, op, { do: 'march', army: a.id, place: pl.id });
    if (op.by === 'you') op.wait = { key: 'port', text: `They walk to the ships at ${pl.name}`, till: Math.round(c.t + Math.max(5, ...L.map((a) => c.eta(a)))), can: false, why: 'First they must be aboard.' };
    return false;
  }
  const r = order(c, op, { do: 'fleet', place: pl.id, units: { ...pl.ships } });
  if (!r.ok) {
    if (op.by === 'you') op.wait = { key: 'ship', text: `They wait in the harbor of ${pl.name}. ${r.why}`, till: 0, can: false, why: r.why };
    return false;
  }
  for (const a of L) order(c, op, { do: 'load', fleet: r.id, army: a.id });
  op.armies = [r.id, ...L.filter((a) => c.armies.has(a.id)).map((a) => a.id)];
  op.ships = [r.id];
  return aboard(c.armies.get(r.id)) > 0 || failed(c, op, 'sea');
}
export function op_cross(c, op, order, failed) {
  const a = c.armies.get(op.ships[0]);
  if (!a) return failed(c, op, 'sea');
  if (a.fight) return false;
  if (a.landing || !a.cargo) return true;
  if (a.order?.do !== 'land') {
    if ((op.again = (op.again || 0) + 1) > 4 || !order(c, op, { do: 'land', fleet: a.id, place: op.to }).ok) return failed(c, op, 'sea');
  }
  return false;
}
export function op_beach(c, op, failed) {
  const a = c.armies.get(op.ships[0]);
  if (a?.landing) return false;
  const L = [...c.armies.values()].filter((b) => !b.sea && b.owner === op.by && b.beach === op.to && dist(b.p, c.places.get(op.to).p) < 130);
  if (!L.length) return failed(c, op, 'few');
  op.armies = L.map((b) => b.id);
  return true;
}

// ---------------------------------------------------------------- kings at sea: one of them each time
function king_step(c, dt) {
  const L = [...c.lords.values()],
    l = L[Math.floor(c.n / 100) % Math.max(1, L.length)];
  if (!l?.alive) return;
  const ports = c._list().filter((q) => q.owner === l.id && q.kind === 'castle' && !q.siege && c.land.places.get(q.id)?.coast && harbour_of(c, q));
  if (!ports.length) return;
  const mine = fleets(c, l.id),
    all = mine.reduce(
      (n, a) => plus(n, a.units),
      ports.reduce((n, q) => plus(n, q.ships), {}),
    ),
    big = ports.reduce((a, q) => (q.level > a.level ? q : a)),
    sea = kit_of(c, l.id) === 'sea',
    age = age_of(c, l.id),
    foes = ['you', ...L.map((x) => x.id)].filter((id) => id !== l.id && c.hostile(l.id, id)),
    want = 2 + age + (sea ? 4 : 0) + Math.min(4, ports.length) + (foes.length ? 2 : 0);
  // ships, out of the purse for war and never the last of it
  if (count(all) < want && !(big.dock?.length > 0)) {
    const jobs = { main: 3, escort: 3, carry: 2, siege: 1, under: 1, carrier: 0.4 };
    let kind = '',
      low = Infinity;
    for (const k in SHIPS) {
      if (SHIPS[k][1] !== yard_age(c, l.id, SHIPS[k][2]) || !opened(c, k, l.id)) continue;
      const n = roles(all, SHIPS[k][2]) / jobs[SHIPS[k][2]];
      if (n < low) {
        low = n;
        kind = k;
      }
    }
    const cost = kind && ship_price(c, l.id, kind);
    if (cost && l.gold > cost.gold * 3 && (l.purse?.men ?? l.gold) > cost.gold && take_key(c, { gold: cost.gold }, 1, l.id)) {
      if (l.purse) l.purse.men = Math.max(0, l.purse.men - cost.gold);
      const of = build_time(c, big, kind);
      (big.dock ||= []).push({ kind, n: 1, t: of, of });
    }
  }
  // what they do with them
  for (const a of mine) if (!a.fight && !a.landing && a.order?.do === 'camp' && !(a.hold_t > c.t)) fleet_home(c, a);
  if (!foes.length || l.apart || c.day - (l.sailed ?? -9) < 3) return;
  const from = ports.reduce((a, q) => (might(q.ships || {}) > might(a.ships || {}) ? q : a)),
    force = might(from.ships || {}, from.hull ?? 1);
  if (count(from.ships || {}) < 3 || from.blockade || harbour_of(c, from).ice) return;
  const aims = c
    ._list()
    .filter((q) => foes.includes(q.owner) && c.land.places.get(q.id)?.coast && dist(q.p, from.p) < 700)
    .map((q) => ({ q, d: dist(q.p, from.p) }))
    .sort((a, b) => a.d - b.d || (a.q.id < b.q.id ? -1 : 1))
    .slice(0, 4);
  const port = aims.find(({ q }) => has_port(c, q) && harbour_of(c, q) && might(q.ships || {}, q.hull ?? 1) < force * 0.8),
    seats = seats_of(from.ships),
    spare = Math.min(seats, Math.floor(count(from.garrison) * 0.4)),
    land =
      spare >= 20 &&
      aims.find(
        ({ q }) => shores_of(c.land, q).length && power(from.garrison) * (spare / Math.max(1, count(from.garrison))) > c.strength_at(q) * 1.2,
      );
  if (!port && !land) return;
  l.sailed = c.day;
  const units = { ...from.ships },
    cargo = {};
  if (land) for (const k in from.garrison) cargo[k] = Math.floor((from.garrison[k] * spare) / count(from.garrison));
  const r = c.do({ do: 'fleet', by: l.id, place: from.id, units, cargo: { units: clean(cargo) } });
  if (!r.ok) return;
  if (land) c.do({ do: 'land', by: l.id, fleet: r.id, place: land.q.id });
  else c.do({ do: 'blockade', by: l.id, fleet: r.id, place: port.q.id });
}

// Slot 12, every five seconds.
export function fleet_step(c, dt) {
  if (!c.land.sea) return;
  for (const pl of c._list()) {
    if (pl.dock?.length || pl.hull < 1) dock_step(c, pl, dt);
    if (pl.blockade) blockade_step(c, pl, dt);
  }
  trade_step(c);
  king_step(c, dt);
}
on_slot('fleet_step', fleet_step);

// ---------------------------------------------------------------- orders
// What a fleet may be told; every other order for an army is refused (campaign.js).
export const SEA_OK = new Set([
  'march',
  'patrol',
  'home',
  'join',
  'split',
  'hero',
  'lead',
  'load',
  'unload',
  'blockade',
  'land',
  'bombard',
  'fallback',
  'back',
]);
const whole = (u) => u && typeof u === 'object' && Object.values(u).every((n) => Number.isInteger(n) && n >= 0);
function lack(have, want, name) {
  for (const k in want) if ((have?.[k] || 0) < want[k]) return `Only ${have?.[k] || 0} ${name(k)} here.`;
  return '';
}
const ship_name = (k) => SHIPS[k]?.[0] || k,
  man_name = (k) => k;
const at_sea = (a) => (!a ? 'Choose a fleet.' : !a.sea ? 'Choose a fleet, not an army.' : a.landing ? 'They are landing men.' : '');
function foe_of(c, a, pl, by) {
  if (!pl) return 'Choose a place.';
  if (pl.owner === by) return `${pl.name} is already ${by === 'you' ? 'yours' : 'held'}.`;
  return '';
}
// A war is only begun by an order that says so; the page asks before.
const starts = (c, by, pl) => (pl.owner && !c.hostile(by, pl.owner) ? `This starts a war with ${c.who(pl.owner)}.` : '');
export const FLEET_ops = {
  weight: { fleet: 1, load: 1, unload: 1, blockade: 2, land: 3, bombard: 2 },
  // {do: 'fleet', place, what: 'build', kind, n} at a shipyard · {…, what: 'stop', i} takes the i-th job off · {do: 'fleet', place, units, cargo: {units, engines}, hero} puts to sea
  fleet(c, cmd, by, pl) {
    if (!pl || pl.owner !== by) return no(pl ? `${pl.name} is not yours.` : 'Choose a harbor.');
    if (cmd.what === 'build') {
      const n = cmd.n ?? 1;
      if (!is_ship(cmd.kind)) return no('Nobody knows that ship.');
      if (!Number.isInteger(n) || n < 1 || n > 20) return no('One to twenty at a time.');
      const cost = ship_price(c, by, cmd.kind, n),
        why = why_not(c, pl, cmd.kind, n),
        secs = Math.round(build_time(c, pl, cmd.kind));
      if (why) return { ...no(why), cost, detail: { secs } };
      return {
        ok: true,
        cost,
        detail: { secs },
        act: () => {
          take_key(c, cost, 1, by);
          const of = build_time(c, pl, cmd.kind),
            D = (pl.dock ||= []),
            last = D.at(-1);
          // what was paid, so that stopping gives back a part of that and not of today's price
          if (last?.kind === cmd.kind && last.paid) {
            last.n += n;
            last.all += n;
            for (const k in cost) last.paid[k] = (last.paid[k] || 0) + cost[k];
          } else D.push({ kind: cmd.kind, n, t: of, of, all: n, paid: by === 'you' ? { ...cost } : {} });
        },
      };
    }
    if (cmd.what === 'stop') {
      const j = pl.dock?.[cmd.i];
      if (!j) return no('Nothing like that is being built.');
      return {
        ok: true,
        act: () => {
          const back = j.paid || ship_price(c, by, j.kind, j.n),
            part = j.paid ? j.n / j.all : 1;
          for (const k in back) {
            if (by !== 'you') break;
            if (k === 'gold' || k === 'wood' || k === 'iron') c.vault.store[k] += back[k] * part * 0.8;
            else c.vault.keys[k] = (c.vault.keys[k] || 0) + back[k] * part * 0.8;
          }
          pl.dock.splice(cmd.i, 1);
        },
      };
    }
    if (cmd.what) return no('Build, stop, or put to sea?');
    const H = harbour_of(c, pl),
      u = whole(cmd.units) && clean({ ...cmd.units }),
      M = clean({ ...(cmd.cargo?.units || {}) }),
      E = clean({ ...(cmd.cargo?.engines || {}) });
    if (!H) return no('There is no dock here.');
    if (H.ice) return no('The harbor is frozen in. Wait for spring.');
    if (!u || !count(u)) return no('Choose the ships.');
    const why = lack(pl.ships, u, ship_name) || (whole(M) ? lack(pl.garrison, M, man_name) : 'Choose who goes aboard.'),
      room = seats_of(u);
    if (why) return no(why);
    if (count(M) > room) return no(`These ships have room for ${n_many(room, 'soldier')}, and you want to send ${count(M)}.`);
    const h = cmd.hero ? c.heroes.get(cmd.hero) : null;
    if (cmd.hero && (!h || h.dead || h.place !== pl.id)) return no('That hero is not here.');
    if (h?.hurt) return no(`${h.name} is still wounded.`);
    return {
      ok: true,
      detail: { room },
      act: () => {
        for (const k in u) pl.ships[k] -= u[k];
        clean(pl.ships);
        const a = new_fleet(c, by, H.sea, u, { hull: pl.hull ?? 1 });
        if (count(M)) {
          a.cargo = { units: {}, engines: E, vet: {}, names: {}, gear: { ...gear0(), ...(pl.gear || {}) } };
          pl.vet ||= {};
          pl.names ||= {};
          vet_move(pl, a.cargo, M);
          for (const k in M) pl.garrison[k] -= M[k];
          clean(pl.garrison);
          plus(a.cargo.units, M);
        }
        if (h) {
          a.hero = h.id;
          h.army = a.id;
          h.place = '';
          if (pl.hero === h.id) pl.hero = '';
        }
        if (by === 'you') {
          c.tell('army', `${a.name} puts to sea from ${pl.name}.`, a.p);
        }
        return { id: a.id };
      },
    };
  },
  // {do: 'load', fleet, army} takes an army from the shore · {do: 'load', fleet, units} takes men from the harbour they lie in
  load(c, cmd, by, pl, a) {
    const bad = at_sea(a);
    if (bad) return no(bad);
    const room = seats_of(a.units) - aboard(a);
    if (room <= 0) return no('The ships are full.');
    if (cmd.army) {
      const b = c.armies.get(cmd.army);
      if (!b || b.owner !== by || b.sea) return no('Choose an army of yours.');
      if (b.fight) return no('They are in the middle of a fight.');
      const h = haven(c, a);
      if (dist(a.p, b.p) > 20 && !(h && dist(b.p, h.p) < (h.rim || 13) + 20)) return no('Bring them to the shore beside the ships first.');
      if (count(b.units) > room) return no(`There is room for ${n_many(room, 'more soldier')}, and they are ${count(b.units)}.`);
      return {
        ok: true,
        detail: { room },
        act: () => {
          a.cargo ||= { units: {}, engines: {}, vet: {}, names: {}, gear: { ...b.gear } };
          a.cargo.engines = plus({ ...(a.cargo.engines || {}) }, b.engines);
          take_men(b, a.cargo, { ...b.units });
          hero_to(c, b, a);
          if (b.loot) a.loot = plus(a.loot || store0(), b.loot);
          c._end_army(b);
        },
      };
    }
    const h = haven(c, a),
      u = whole(cmd.units) && clean({ ...cmd.units });
    if (!h) return no('They have to lie in a harbor of yours for that.');
    if (!u || !count(u)) return no('Choose who goes aboard.');
    const why = lack(h.garrison, u, man_name);
    if (why) return no(why);
    if (count(u) > room) return no(`There is room for ${n_many(room, 'more soldier')}.`);
    return {
      ok: true,
      detail: { room },
      act: () => {
        a.cargo ||= { units: {}, engines: {}, vet: {}, names: {}, gear: { ...gear0(), ...(h.gear || {}) } };
        take_men(h, a.cargo, u);
      },
    };
  },
  unload(c, cmd, by, pl, a) {
    const bad = at_sea(a);
    if (bad) return no(bad);
    if (!a.cargo) return no(men_gone);
    const h = haven(c, a),
      p = h ? null : dry(c, a.p, 20);
    if (!h && !p) return no('They are too far from the shore.');
    return {
      ok: true,
      why: h ? `They go to the barracks of ${h.name}.` : '',
      act: () => {
        if (h) {
          men_in(c, h, a.cargo);
          a.cargo = null;
          return {};
        }
        const near = c.land.place_at?.(p);
        return { id: unload_at(c, a, p, { beach: near?.id || '' }).id };
      },
    };
  },
  blockade(c, cmd, by, pl, a) {
    const bad = at_sea(a) || foe_of(c, a, pl, by);
    if (bad) return no(bad);
    if (!pl.owner) return no('Nobody rules there. There is no war to fight.');
    if (!harbour_of(c, pl)) return no(`${pl.name} has no harbor.`);
    const his = might(pl.ships || {}, pl.hull ?? 1);
    if (his >= might(a.units, a.hull)) return no('That harbor holds more ships than are here.');
    return {
      ok: true,
      why: starts(c, by, pl),
      act: () => {
        c._war(by, pl);
        fleet_send(c, a, { do: 'blockade', place: pl.id });
      },
    };
  },
  bombard(c, cmd, by, pl, a) {
    const bad = at_sea(a) || foe_of(c, a, pl, by);
    if (bad) return no(bad);
    if (!pl.owner || !c.land.places.get(pl.id)?.coast) return no(`Ships cannot reach ${pl.name}.`);
    if (!roles(a.units, 'siege') && !roles(a.units, 'main')) return no('You need coast ships for that.');
    return {
      ok: true,
      why: starts(c, by, pl),
      act: () => {
        c._war(by, pl);
        fleet_send(c, a, { do: 'bombard', place: pl.id });
      },
    };
  },
  // {do: 'land', fleet, place, beach: 'b0' or nothing for the safest, plan}. The preview has beaches: beaches_of()
  land(c, cmd, by, pl, a) {
    const bad = at_sea(a) || (pl ? '' : 'Choose a place.');
    if (bad) return no(bad);
    const beaches = beaches_of(c, pl, a),
      B = cmd.beach ? beaches.find((s) => s.id === cmd.beach) : beaches.find((s) => s.best);
    if (!B) return { ...no(cmd.beach ? 'There is no such beach.' : `There is no beach near ${pl.name}.`), detail: { beaches } };
    if (!a.cargo) return { ...no(men_gone), detail: { beaches } };
    return {
      ok: true,
      why: pl.owner === by ? '' : starts(c, by, pl),
      detail: { beaches, beach: B.id },
      act: () => {
        if (pl.owner && pl.owner !== by) c._war(by, pl);
        if (cmd.plan && typeof cmd.plan === 'object') a.cargo.plan = cmd.plan;
        fleet_send(c, a, { do: 'land', place: pl.id, beach: B.id });
      },
    };
  },
};

// ---------------------------------------------------------------- what a sensible player does here, one order a call
export function bot_fleet(c, style = 'steady') {
  if (!c.land.sea) return;
  const ports = c.mine().filter((q) => c.land.places.get(q.id)?.coast && harbour_of(c, q)),
    mine = fleets(c, 'you').filter((a) => !a.fight && !a.landing);
  for (const pl of ports) {
    const L = harbour_look(c, pl),
      n = count(L.ships) + L.dock.reduce((s, j) => s + j.n, 0);
    if (L.yards && n < (style === 'raider' ? 8 : 4) && !L.dock.length) {
      const k = L.kinds.filter((x) => x.ok && x.cost.gold * 2 < c.vault.store.gold && ['main', 'escort', 'carry'].includes(x.role));
      const x = k.sort((a, b) => roles(L.ships, a.role) - roles(L.ships, b.role) || (a.id < b.id ? -1 : 1))[0];
      if (x) return void c.do({ do: 'fleet', place: pl.id, what: 'build', kind: x.id, n: 1 });
    }
    const foe = c
      ._list()
      .filter(
        (q) => c.lords.has(q.owner) && c.hostile('you', q.owner) && has_port(c, q) && harbour_of(c, q) && might(q.ships || {}) < might(L.ships) * 0.8,
      )
      .sort((a, b) => dist(a.p, pl.p) - dist(b.p, pl.p))[0];
    if (foe && count(L.ships) >= 3 && !mine.length && !L.here.ice) return void c.do({ do: 'fleet', place: pl.id, units: L.ships });
    if (foe && mine.length && mine[0].order.do === 'camp') return void c.do({ do: 'blockade', fleet: mine[0].id, place: foe.id });
  }
  for (const a of mine) if (a.food < 1.5 && a.order.do !== 'home') return void c.do({ do: 'home', fleet: a.id });
}
