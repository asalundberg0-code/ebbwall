// Walls count on the land as they do in a fight: nobody walks through a wall, a tower or somebody else's gate. All questions about that are asked here.
// Nothing in here changes the land. What it keeps is read anew after every change of plan_rev, so it need not be saved.
import { World, G } from './world.js';

const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// The pieces of one place (and maybe others: look at q.place).
export const of_place = (land, id) => (land.at_place ? land.at_place(id) : land.pieces.values());
export const is_work = (q) => q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate';
export const has_ways = (land) => !!(land?.ways && land.bridge && land.road_path); // the small lands of some tests have none
export const FREE = 22; // tiles between the walls and an army that begins to storm them, where there is room

// ---------------------------------------------------------------- tiles
// May people of `owner` stand on this tile? Their own gates open for them. Ask land.ways() first when something was built.
export function may(land, t, owner = null) {
  const nav = land._nav;
  if (t < 0 || t >= nav.T) return false;
  if (nav._solid[t] === 0) return true;
  const id = nav._block[t];
  if (!id || owner === null) return false;
  const q = land.pieces.get(id);
  return !!q && q.kind === 'gate' && !q.dead && land.places.get(q.place)?.owner === owner;
}
// Every tile on the straight line from a to b, but not the one a stands on. False when ok() does not like one of them.
function line(land, a, b, ok) {
  const N = land.N,
    H = land.HALF,
    x0 = a.x + H,
    y0 = a.y + H,
    x1 = b.x + H,
    y1 = b.y + H,
    dx = Math.abs(x1 - x0),
    dy = Math.abs(y1 - y0),
    sx = x1 > x0 ? 1 : -1,
    sy = y1 > y0 ? 1 : -1;
  let i = Math.floor(x0),
    j = Math.floor(y0),
    m = Math.abs(Math.floor(x1) - i),
    n = Math.abs(Math.floor(y1) - j);
  let tx = dx ? (sx > 0 ? i + 1 - x0 : x0 - i) / dx : Infinity,
    ty = dy ? (sy > 0 ? j + 1 - y0 : y0 - j) / dy : Infinity;
  while (m + n > 0) {
    if (n === 0 || (m > 0 && tx < ty)) {
      i += sx;
      tx += 1 / dx;
      m--;
    } else {
      j += sy;
      ty += 1 / dy;
      n--;
    }
    if (i < 0 || j < 0 || i >= N || j >= N || !ok(j * N + i)) return false;
  }
  return true;
}
export const clear_by = (land, a, b, pass) => line(land, a, b, pass);
// Can one walk straight there? And: is there no wall in between (whatever else is)?
export const clear = (land, a, b, owner = null) => line(land, a, b, (t) => may(land, t, owner));
export const sight = (land, a, b) => {
  const B = land._nav._block;
  return line(land, a, b, (t) => {
    const id = B[t];
    if (!id) return true;
    const q = land.pieces.get(id);
    return !q || !is_work(q);
  });
};
export const walks = (land, from, path, owner) => {
  let p = from;
  for (const q of path) {
    if (!clear(land, p, q, owner)) return false;
    p = q;
  }
  return true;
};

// Whose gates are whose: a place that changes hands opens other gates though nothing was built.
export function hands(land) {
  works_of(land, '');
  let s = '';
  for (const [id, o] of land._works_by.by) if (o.gates.length) s += id + ':' + (land.places.get(id)?.owner ?? '') + ' ';
  return s;
}
// Can somebody of `owner` who stands at p walk to this tile? region(...)(tile)
export function region(land, p, owner = null) {
  const by = land.passage(owner),
    nav = land.ways();
  let k = by.at(land.tile(p));
  if (k < 0) k = by.at(nav.free_near(p));
  return (t) => k >= 0 && by.at(t) === k;
}

// ---------------------------------------------------------------- places
// Its walls as they stand now: {n, box, at: middles and ends, doors: where one stands before a real gate}
export function works_of(land, id) {
  const M = (land._works_by ||= { at: -1, on: -1, by: new Map() });
  if (M.at !== land.plan_rev || M.on !== land.ground_rev) {
    M.at = land.plan_rev;
    M.on = land.ground_rev;
    M.by.clear();
    for (const q of land.pieces.values())
      if (is_work(q) && !q.dead) {
        let o = M.by.get(q.place);
        if (!o) M.by.set(q.place, (o = { n: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, at: [], gates: [], doors: null }));
        o.n++;
        if (q.kind === 'gate') o.gates.push(q);
        for (const p of q.kind === 'tower' ? [q.p] : [q.a, q.p, q.b]) {
          o.at.push(p);
          if (p.x < o.x0) o.x0 = p.x;
          if (p.x > o.x1) o.x1 = p.x;
          if (p.y < o.y0) o.y0 = p.y;
          if (p.y > o.y1) o.y1 = p.y;
        }
      }
  }
  return M.by.get(id) || null;
}
// Points outside its gates, two steps before the leaves. A gate between two yards has none.
export function doors_of(land, id) {
  const o = works_of(land, id);
  if (!o) return [];
  if (o.doors) return o.doors;
  const nav = land.ways(),
    out = nav.reach(land.bridge),
    L = [];
  for (const q of o.gates) {
    const f = q.f();
    let best = null,
      bd = 1e9;
    for (const s of [1, -1])
      for (let k = 1; k <= 5 && !best; k++) {
        const p = V(q.p.x + f.x * s * (q.d / 2 + k), q.p.y + f.y * s * (q.d / 2 + k)),
          t = land.tile(p);
        if (t >= 0 && out[t] && k < bd) {
          bd = k;
          best = V(q.p.x + f.x * s * (q.d / 2 + k + 1.5), q.p.y + f.y * s * (q.d / 2 + k + 1.5));
          if (!clear(land, p, best)) best = p;
        }
      }
    if (best) L.push(best);
  }
  return (o.doors = L);
}
// Is the spot where its road begins shut in by its own walls? Then armies come and go by the gates.
export function ringed(land, pl) {
  const o = works_of(land, pl.id);
  if (!o || o.n < 4) return false;
  if (shut(land, pl.id) && !doors_of(land, pl.id).length) return true; // no gate at all, wherever its road ends
  const nav = land.ways(),
    q = land.places.get(pl.id),
    at = q.at || q.p;
  if (!boxed(o, at)) return false;
  const c = land.centre_free(at, (t) => nav.walkable(t), 4);
  return !!c && !nav.reach(land.bridge)[land.tile(c)];
}
const boxed = (o, p, r = 0) => p.x > o.x0 - r && p.x < o.x1 + r && p.y > o.y0 - r && p.y < o.y1 + r;
// Behind the closed walls of this place?
export function inside(land, id, p) {
  const o = works_of(land, id);
  if (!o || !boxed(o, p)) return false;
  const nav = land.ways(),
    t = land.tile(p);
  if (t < 0 || nav.reach(land.bridge)[t]) return false;
  const pl = land.places.get(id),
    d = nav.free_near(land.door ? land.door(id) : pl.p);
  return d < 0 || region(land, p, pl.owner)(d); // and not in a yard of somebody else, or one without a door to the hall
}
// Can one not walk up to its hall? (closed walls, whatever they look like)
export function shut(land, id) {
  const o = works_of(land, id);
  if (!o) return false;
  const nav = land.ways(),
    d = nav.free_near(land.door ? land.door(id) : land.places.get(id).p);
  return d >= 0 && !nav.reach(land.bridge)[d];
}
// Near enough to it to storm it, to help it or to eat from it: near its middle, near its walls or inside them.
export function by(land, pl, p, more) {
  if (dist(p, pl.p) < pl.rim + more) return true;
  if (!has_ways(land)) return false;
  const o = works_of(land, pl.id);
  if (!o || !boxed(o, p, more)) return false;
  for (const q of o.at) if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < more * more) return true;
  return inside(land, pl.id, p);
}
// The same for those who would fight beside the men on its walls: near its middle or inside.
export const beside = (land, pl, p, more = 9) => dist(p, pl.p) < pl.rim + more || (has_ways(land) && inside(land, pl.id, p));
// Can they walk there, through their own gates if need be?
export function reaches(land, a, b, owner) {
  const nav = land.ways(),
    out = nav.reach(land.bridge),
    x = land.tile(a),
    y = nav.free_near(b);
  if (y < 0) return false;
  return out[x] && out[y] ? true : region(land, a, owner)(y);
}
// Two spots with no closed wall between them, as far as one can tell without walking it.
export function together(land, a, b) {
  const nav = land.ways(),
    out = nav.reach(land.bridge),
    x = land.tile(a),
    y = land.tile(b);
  return out[x] || out[y] ? !!out[x] === !!out[y] : region(land, a)(y);
}

// ---------------------------------------------------------------- ways
// The way of an army or a cart. It ends where they really can get to: path.blocked = they do not get where they wanted to.
// Carts go the same ways again and again: a way is kept until something is built, falls or changes hands.
export function way(land, from, to, owner, mode = '') {
  const at = (land.way_sig?.() || '') + hands(land) + land.plan_rev + '/' + land.ground_rev + '/' + land.ways_rev;
  let M = land._kept_ways;
  if (!M || M.at !== at) {
    M = land._kept_ways = new Map();
    M.at = at;
  }
  const key = `${from.x},${from.y},${to.x},${to.y},${owner}${mode && '|' + mode}`;
  let w = M.get(key);
  if (!w) {
    if (M.size > 300) M.clear();
    M.set(key, (w = find_way(land, from, to, owner, mode)));
  }
  const o = w.map((q) => V(q.x, q.y));
  if (w.blocked) o.blocked = true;
  return o;
}
function find_way(land, from, to, owner, mode) {
  const nav = land.ways(),
    pass = (t) => may(land, t, owner),
    tidy = (w) => {
      const o = w.map((q) => V(q.x, q.y));
      while (o.length && dist(o[0], from) < 0.5 && (o.length < 2 || clear(land, from, o[1], owner))) o.shift();
      return o;
    };
  if (!pass(land.tile(from))) from = open_at(land, from); // he stands where somebody has built since
  let o = tidy(land.road_path(from, to, owner, mode) || []);
  if (!walks(land, from, o, owner)) o = [];
  const aim = pass(land.tile(to)) ? to : land.centre_free(to, pass, 14),
    there = () => {
      const e = o.at(-1) || from;
      return !!aim && dist(e, aim) < 30 && (dist(e, aim) < 0.05 || clear(land, e, aim, owner));
    };
  if (!there()) {
    if (aim && dist(from, aim) < 60 && clear(land, from, aim, owner)) o = [];
    else {
      const on = region(land, from, owner),
        end = on(land.tile(from)) ? land.centre_free(to, on, 220, Math.max(1, nav.regions().closest(to, on, 220))) : null;
      o = end && dist(end, from) > 0.5 ? tidy(land.road_path(from, end, owner, mode) || []) : [];
      if (!walks(land, from, o, owner)) o = [];
      if (end && dist(o.at(-1) || from, end) > 0.6 && clear(land, o.at(-1) || from, end, owner)) o.push(V(end.x, end.y));
      if (!there()) {
        o.blocked = true;
        return o;
      }
    }
  }
  const e = o.at(-1) || from;
  if (dist(e, aim) > 0.05 || !o.length) o.push(V(aim.x, aim.y));
  return o;
}

// The spot itself, or free ground beside it when somebody has built there.
function open_at(land, at) {
  if (!has_ways(land)) return V(at.x, at.y);
  if (land.ways().walkable(land.tile(at))) return V(at.x, at.y);
  const p = step_out(land, at);
  return p ? V(p.x, p.y) : V(at.x, at.y);
}
// Free ground beside a spot that was built over, on the same side of all walls. With open country behind it, if there is any.
export function step_out(land, at) {
  const nav = land.ways(),
    out = nav.reach(land.bridge),
    side = (t) => nav.walkable(t) && sight(land, at, land.centre(t));
  return (
    land.centre_free(at, (t) => out[t] === 1 && side(t), 6) || land.centre_free(at, side, 14) || land.centre_free(at, (t) => nav.walkable(t), 30)
  );
}
// Where one stands before a place: where its road begins, or, when its own walls stand round that spot, before the gate nearest to the comer.
// A ring without a gate: its own people stay inside, others stand before the wall.
export function before(land, pl, from = null, owner = pl.owner) {
  const q = land.places.get(pl.id),
    at = q.at || q.p;
  if (!has_ways(land)) return V(at.x, at.y);
  if (!ringed(land, pl)) {
    // the ring is smaller than the end of its road: then by the gate, where that is somewhere else
    if (shut(land, pl.id)) {
      const L = doors_of(land, pl.id),
        o = works_of(land, pl.id);
      if (L.length && !L.some((d) => dist(d, at) < 14)) {
        let best = L[0];
        for (const d of L) if (dist(d, from || at) < dist(best, from || at)) best = d;
        if (o.n > 3) return V(best.x, best.y);
      }
    }
    return open_at(land, at);
  }
  let best = null,
    bd = 1e9;
  for (const d of doors_of(land, pl.id)) {
    const x = dist(d, from || at);
    if (x < bd) {
      bd = x;
      best = d;
    }
  }
  return best
    ? V(best.x, best.y)
    : owner === pl.owner
      ? open_at(land, land.ways().reach(land.bridge)[land.tile(at)] && land.door ? land.door(pl.id) : at)
      : outside_of(land, pl, from || at);
}
// Outside its walls, on the side of the comer. For enemies of a ring without a gate.
export function outside_of(land, pl, from) {
  const o = works_of(land, pl.id),
    out = land.ways().reach(land.bridge);
  let best = null,
    bd = 1e9;
  for (const q of o.at) {
    const d = dist(q, from);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  const p = best && land.centre_free(best, (t) => out[t] === 1, 12);
  return p ? V(p.x, p.y) : V(pl.p.x, pl.p.y);
}

// ---------------------------------------------------------------- fights
// Free tile nearest to p that `ok` likes, in the square of `half` round o. on: tiles that count
export function nearest(land, p, o, half, on, ok) {
  const nav = land._nav,
    H = land.HALF,
    N = land.N;
  let best = null,
    bd = Infinity;
  const y0 = Math.max(-H, Math.floor(o.y - half)),
    y1 = Math.min(H, o.y + half),
    x0 = Math.max(-H, Math.floor(o.x - half)),
    x1 = Math.min(H, o.x + half);
  // the rows from p outwards, up and down in turn: soon no farther row can be nearer. Among equals it is the first in reading order, as if all had been read
  const rows = [];
  for (let y = y0; y < y1; y++) rows.push(y);
  rows.sort((a, b) => Math.abs(a + 0.5 - p.y) - Math.abs(b + 0.5 - p.y) || a - b);
  for (const y of rows) {
    const e = (y + 0.5 - p.y) ** 2;
    if (e > bd) break;
    for (let x = x0; x < x1; x++) {
      const d = (x + 0.5 - p.x) ** 2 + e;
      if (d > bd || (d === bd && (y > best.y || (y + 0.5 === best.y && x + 0.5 > best.x)))) continue;
      const t = (y + H) * N + x + H;
      if (nav.walkable(t) && on(t) && ok(x + 0.5, y + 0.5)) {
        bd = d;
        best = V(x + 0.5, y + 0.5);
      }
    }
  }
  return best;
}
// The ground on which p stands, gates shut. A man in a gate or on a wall counts to the free tile beside him.
export function ground_of(land, p) {
  const nav = land.ways(),
    c = land.centre_free(p, (t) => nav.walkable(t), 8);
  if (c) return region(land, c);
  const out = nav.reach(land.bridge);
  return (t) => out[t] === 1;
}
// Where those who storm begin: on their own side, as far before the walls as there is room.
export function storm_from(land, pl, p, o, half) {
  const L = works_of(land, pl.id)?.at || [],
    on = ground_of(land, p);
  for (const [r, mid, far] of [
    [19, 26, 40],
    [12, 26, 34],
    [7, 20, 30],
    [4, 12, 40],
    [0, 0, 999],
  ]) {
    const q = nearest(
      land,
      p,
      o,
      half,
      on,
      (x, y) => Math.hypot(x - pl.p.x, y - pl.p.y) >= mid && (!r || L.every((w) => (w.x - x) ** 2 + (w.y - y) ** 2 >= r * r)),
    );
    if (q && dist(q, p) <= far) return q;
  }
  return null;
}
// A siege field is 124 tiles wide, a city can be wider. The field shows the hall and the side where they storm: moved no farther than it has to be.
export function field_at(land, pl, p) {
  const a = V(Math.round(pl.p.x), Math.round(pl.p.y)),
    k = land.keep(pl.id);
  if (!k || !p) return a;
  const s = storm_from(land, pl, p, p, 44) || p,
    room = 60 - Math.ceil(k.radius()) - 2,
    o = works_of(land, pl.id);
  const put = (h, e, w0, w1) => {
    let lo = Math.max(h - room, e - 53),
      hi = Math.min(h + room, e + 53);
    if (lo > hi) return Math.round(e > h ? h + room : h - room);
    if (w1 - 58 <= w0 + 58) {
      const a = Math.max(lo, w1 - 58),
        b = Math.min(hi, w0 + 58);
      if (a <= b) {
        lo = a;
        hi = b;
      }
    } // the whole ring, where it goes in
    return Math.round(Math.max(lo, Math.min(hi, h)));
  };
  return V(put(k.p.x, s.x, o?.x0 ?? k.p.x, o?.x1 ?? k.p.x), put(k.p.y, s.y, o?.y0 ?? k.p.y, o?.y1 ?? k.p.y));
}
// The rest of a wall that the edge of the field cuts off is bare rock there: nobody walks round the end of it.
export function seal(land, w, i0, j0) {
  const B = land.ways()._block,
    n = w.N,
    S = land.N;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const id = B[(j0 + j) * S + i0 + i];
      if (id && !w.pieces.has(id)) w.ground[j * n + i] = G.ROCK;
    }
}
