// What some kinds can do that others cannot: the tricks of the kingdoms' own soldiers (KITS) and the odd skills of machines of later ages.
// Every word a card says about a kind is true because of this file (docs/full/war.md 3.3, 3.5). Only fights with a plan (b.hot) know it.
// b.traits is set as soon as one of them is on the field; without one nothing here costs anything.
import { row_of } from './units.js';
import { AGE_K } from './eras.js';
import { G } from './world.js';
import { cover_on, COVER } from './ranged.js';
import { N, HALF, V, clamp } from './piece.js';

export const TRAIT = {
  dome: 2, // of so many shells that come down under a dome, one is stopped
  mend: 8, // tiles a mending crew reaches
  ride: { after: 6, far: 10, most: 3, reach: 40, wait: 7, harm: 0.25 }, // seconds in the thick of it, tiles they ride out, how often, tiles they look for archers, seconds until they turn even if they have not got there, harm to them on the way out
  dig: { after: 3, cover: 45 },
  sea: { near: 25, harm: 1.15 },
  wild: { near: 9, first: 1.5, volley: 3, seen: 0.5 }, // seen from here on; harm of the first volley, which is what they shoot in so many seconds; seconds in sight after a shot
  iron: { share: 0.25, nerve: 0.4 }, // stand while this share of them does; what is left of their own nerve at the least
  fire: { secs: 4, fear: 2 }, // how long a burning group loses more nerve for each man
  craft: 0.4, // share of the lost that gets up again after the fight
  vow: { near: 14, nerve: 0.08, rally: 0.5 },
};
const DIE = 10,
  SHOOT = 4,
  STEP = 0.5; // a group is looked at twice a second
const tables = new WeakMap();
const table = (b) => {
  const K = b.kinds_of();
  let t = tables.get(K);
  if (t) return t;
  const R = K.map((k) => row_of(k) || {});
  t = {
    any: R.map((r) => !!(r.kit || r.dome || r.mend || r.hover || r.legs)),
    kit: R.map((r) => r.kit || ''),
    dome: R.map((r) => r.dome || 0),
    mend: R.map((r) => (r.mend || 0) * AGE_K ** ((r.age || 1) - 1)),
    hover: R.map((r) => !!r.hover),
    over: R.map((r) => !!(r.hover || r.legs)), // wire and ditches do not stop him
    light: R.map((r) => !!(r.hover || r.legs || r.kit === 'sea')), // nor does soft ground
    machine: R.map((r) => r.body === 'steel' || r.body === 'gun' || (r.body === 'horse' && r.age > 3)),
  };
  tables.set(K, t);
  return t;
};
const here = (g) => g.alive > 0 && g.state !== 'rout' && !g.quit;
const wood = (b, x, y) => {
  const g = b.w.ground[clamp(Math.floor(y + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1)];
  return g === G.MARSH || cover_on(b, x, y) === COVER.wood;
};

// A man of kind k comes onto the field.
export function trait_add(b, k) {
  if (!b.hot || !table(b).any[k]) return;
  b.traits = true;
  if (table(b).kit[k] === 'wild') b.unseen = unseen;
}
export const kit_of = (b, g) => (g?.men.length ? table(b).kit[b.kind[g.men[0]]] : '');
export const light_foot = (b, i) => table(b).light[b.kind[i]];
// Those whom a work of this sort holds up: mines find legs too.
export const held_by = (b, q, inn) => {
  const t = table(b),
    free = q.def.role === 'mine' ? t.hover : t.over;
  return q.def.role === 'gun' ? inn : inn.filter((i) => !free[b.kind[i]]);
};

// Twice a second for every group.
export function trait_tick(b, g) {
  if (!here(g)) return;
  const t = table(b),
    k = b.kind[g.men[0]],
    kit = t.kit[k];
  g.vow = b.groups.some(
    (o) => o !== g && o.side === g.side && here(o) && kit_of(b, o) === 'vow' && Math.hypot(o.p.x - g.p.x, o.p.y - g.p.y) < TRAIT.vow.near,
  );
  if (g.vow && !g.vowed) {
    g.vowed = 1;
    g.nerve = Math.min(1, g.nerve + TRAIT.vow.nerve);
  }
  if (kit === 'stone') g.still = !g.way && g.state === 'work' && g.lag < 3 ? (g.still || 0) + STEP : 0;
  else if (kit === 'sea') g.wet ??= by_water(b, g.p);
  else if (kit === 'horse') ride(b, g);
  if (t.mend[k]) mend(b, g, t.mend[k] * STEP);
}
const by_water = (b, p) => {
  for (let r = 3; r <= TRAIT.sea.near; r += 2)
    for (let a = 0; a < 16; a++) {
      const x = Math.floor(p.x + Math.sin((a * Math.PI) / 8) * r + HALF),
        y = Math.floor(p.y + Math.cos((a * Math.PI) / 8) * r + HALF);
      if (x >= 0 && y >= 0 && x < N && y < N && [G.RIVER, G.MOAT, G.SEA].includes(b.w.ground[y * N + x])) return true;
    }
  return false;
};
// They have struck: out again, turn, and in once more.
function ride(b, g) {
  const R = TRAIT.ride,
    o = g.order;
  if (o.do === 'ride') {
    const e = b.groups[o.to];
    if (g.way && b.t - o.t < R.wait) return;
    // at their archers, if nobody has got there yet, else the same men again
    const soft = b.groups.filter(
        (q) => q.side !== g.side && here(q) && !q.engine && b._cls(q) === 0 && Math.hypot(q.p.x - g.p.x, q.p.y - g.p.y) < R.reach,
      ),
      next = soft.sort((x, y) => Math.hypot(x.p.x - g.p.x, x.p.y - g.p.y) - Math.hypot(y.p.x - g.p.x, y.p.y - g.p.y) || x.id - y.id)[0] || e;
    if (next && here(next)) b._o_attack([g], { do: 'charge', group: next.id });
    else g.order = { do: 'hold', done: true };
    return;
  }
  const e = b.groups[g.target];
  if (
    b.home ||
    !g.free ||
    g.state !== 'work' ||
    (o.do !== 'charge' && o.do !== 'attack') ||
    !e ||
    !here(e) ||
    g.mood > 1 ||
    e.mood ||
    e.state === 'back' ||
    b._cls(e) === 0
  )
    return void (g.thick = 0); // whoever wavers is not let go, nor archers who are caught
  g.thick = g.busy > 0.15 ? (g.thick || 0) + STEP : g.thick || 0;
  if (g.thick < R.after || (g.rides || 0) >= R.most) return;
  // somebody has to hold them meanwhile, and the line must not be bending
  if (
    !b.groups.some(
      (q) =>
        q !== g && q.side === g.side && here(q) && q.state === 'work' && !q.mood && q.busy > 0.15 && Math.hypot(q.p.x - e.p.x, q.p.y - e.p.y) < 9,
    )
  )
    return;
  const d = Math.hypot(g.p.x - e.p.x, g.p.y - e.p.y) || 1,
    x = (g.p.x - e.p.x) / d,
    y = (g.p.y - e.p.y) / d;
  g.rides = (g.rides || 0) + 1;
  g.crash_t = -99; // the next charge frightens like the first
  g.thick = 0;
  b._march(g, V(clamp(g.p.x + x * R.far, -57, 57), clamp(g.p.y + y * R.far, -57, 57)), V(-x, -y), 0, true);
  g.order = { do: 'ride', to: e.id, t: b.t, done: false };
  b.events.push({ e: 'ride_out', group: g.id, side: g.side, p: V(g.p.x, g.p.y) });
}
// Machines nearby get some of their health back, the most hurt first.
function mend(b, g, much) {
  const t = table(b);
  for (const i of g.men) {
    if (b.act[i] >= DIE) continue;
    let best = -1,
      low = 0.98;
    for (const o of b.groups) {
      if (o.side !== g.side || !here(o) || !t.machine[b.kind[o.men[0]]] || Math.hypot(o.p.x - g.p.x, o.p.y - g.p.y) > TRAIT.mend + 8) continue;
      for (const j of o.men) {
        const s = b.act[j] < DIE ? b.hp[j] / b.u_hp[b.kind[j]] : 1;
        if (s < low && Math.hypot(b.px[j] - b.px[i], b.py[j] - b.py[i]) < TRAIT.mend) {
          low = s;
          best = j;
        }
      }
    }
    if (best < 0) return;
    b.hp[best] += much * b.k_harm;
  }
}

// ---------------------------------------------------------------- what the rules of a fight ask
// Is man j hidden from somebody at x, y? In a wood or marsh, unless he has just shot.
function unseen(j, x, y) {
  return (
    table(this).kit[this.kind[j]] === 'wild' &&
    Math.hypot(this.px[j] - x, this.py[j] - y) > TRAIT.wild.near &&
    this.t - this.seen_t[j] > TRAIT.wild.seen &&
    this.act[j] !== SHOOT &&
    wood(this, this.px[j], this.py[j])
  );
}
// Harm of man i's blows and shots x this.
export function trait_harm(b, i) {
  const kit = table(b).kit[b.kind[i]],
    g = b.groups[b.group[i]];
  if (kit === 'sea') return g.wet ? TRAIT.sea.harm : 1;
  if (kit !== 'wild' || !(b.u_range[b.kind[i]] > 0) || (g.volley !== undefined && b.t - g.volley > TRAIT.wild.volley)) return 1;
  g.volley ??= b.t;
  return wood(b, b.px[i], b.py[i]) ? TRAIT.wild.first : 1;
}
// Man i has hit man j.
export const trait_hit = (b, i, j) => {
  if (table(b).kit[b.kind[i]] === 'fire' && b.groups[b.group[j]]) b.groups[b.group[j]].burn_t = b.t;
};
export const sets_fire = (b, k) => b.traits && table(b).kit[k] === 'fire';
export const fear_k = (b, g) => (b.t - (g.burn_t ?? -99) < TRAIT.fire.secs ? TRAIT.fire.fear : 1);
// They would run, but they do not.
export function stands_fast(b, g) {
  if (kit_of(b, g) !== 'iron' || g.alive < (g.n0 || g.start) * TRAIT.iron.share) return false;
  g.nerve = Math.max(g.nerve, g.nerve0 * TRAIT.iron.nerve);
  return true;
}
// Does a dome over p stop this shell? s: whose shell.
export function dome_stops(b, s, p) {
  const t = table(b);
  for (const g of b.groups) {
    if (g.side === s || !here(g) || !(t.dome[b.kind[g.men[0]]] > Math.hypot(g.p.x - p.x, g.p.y - p.y))) continue;
    if ((b.domed_ = (b.domed_ || 0) + 1) % TRAIT.dome) return false;
    b.events.push({ e: 'dome', group: g.id, side: g.side, p: V(p.x, p.y), r: t.dome[b.kind[g.men[0]]] });
    return true;
  }
  return false;
}
// After the fight: machines of the craft that get up again. T: tally of a side.
export function get_up(T) {
  for (const k in T.dead) {
    const n = row_of(k)?.kit === 'craft' ? Math.round(T.dead[k] * TRAIT.craft) : 0;
    if (!n) continue;
    T.dead[k] -= n;
    T.left[k] = (T.left[k] || 0) + n;
  }
}
