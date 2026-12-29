// Where the council builds: in streets, trades of one sort beside each other, a clean ring of walls with gates round the city, fields outside it.
// Only looks (land_do as a preview, ground_at); nothing here is saved but the ring in c.council.walls.
//   site_for(c, pl, kind)   { p, angle } or null
//   ring_step(c, pl, W, can)  the next piece of the ring: { cmd, text, name, done } | { wait, need } | null when it is finished
import { of_place } from './walls.js';
import { Defs } from './defs.js';
import { stands } from './city.js';
import { FIELDS } from './leaf.js';

const H = Defs.HOUSE,
  V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const GROUND = new Set(['woodcutter', 'quarry', 'mine', 'hunter', 'fisher', ...FIELDS]);
const GROUP = {
  market: 'mid',
  tavern: 'mid',
  chapel: 'mid',
  well: 'mid',
  bell: 'mid',
  bakery: 'food',
  butcher: 'food',
  mill: 'food',
  granary: 'food',
  storehouse: 'food',
  smokehouse: 'food',
  dairy: 'food',
  brewery: 'food',
  smithy: 'arms',
  barracks: 'arms',
  stable: 'arms',
  yard: 'arms',
  watchtower: 'arms',
  house: 'home',
};
// The home ring: outside the first houses, inside the road and the first fields (the land round your keep is the same in every campaign).
const HOME = { x0: -34, y0: -17, x1: 16, y1: 19 },
  ROWS = [-8.5, 2.5, 13.5],
  STEP = 11,
  HALF = 1.5;

// ---------------------------------------------------------------- the ring
const boxes = (c, pl) => {
  const L = [];
  for (const q of of_place(c.land, pl.id)) {
    if (q.place !== pl.id) continue;
    if (q.kind === 'wall') {
      const x0 = Math.min(q.a.x, q.b.x) - 0.6,
        x1 = Math.max(q.a.x, q.b.x) + 0.6,
        y0 = Math.min(q.a.y, q.b.y) - 0.6,
        y1 = Math.max(q.a.y, q.b.y) + 0.6;
      L.push({ x0, x1, y0, y1, q });
      continue;
    }
    const t = Math.abs(Math.sin(q.angle || 0)) > 0.7,
      w = (t ? q.d : q.w) / 2,
      d = (t ? q.w : q.d) / 2;
    L.push({ x0: q.p.x - w, x1: q.p.x + w, y0: q.p.y - d, y1: q.p.y + d, q });
  }
  return L;
};
export const ring_of = (c, pl) =>
  c.council?.walls[pl.id]?.box ||
  (pl.id === 'home' ? { x0: pl.p.x + HOME.x0, x1: pl.p.x + HOME.x1, y0: pl.p.y + HOME.y0, y1: pl.p.y + HOME.y1 } : null);
const corners = (b) => [V(b.x0, b.y0), V(b.x1, b.y0), V(b.x1, b.y1), V(b.x0, b.y1)];
// Where the ring runs: the drawn one round your home, close round what stands in a village. A side that cannot stand there moves outward, step by step.
function first_box(c, pl) {
  if (pl.id === 'home') return { ...ring_of(c, pl) };
  let x0 = pl.p.x - 9,
    x1 = pl.p.x + 9,
    y0 = pl.p.y - 9,
    y1 = pl.p.y + 9;
  for (const b of boxes(c, pl)) {
    if (GROUND.has(b.q.sub) || dist(b.q.p || pl.p, pl.p) > 17) continue;
    x0 = Math.min(x0, b.x0);
    x1 = Math.max(x1, b.x1);
    y0 = Math.min(y0, b.y0);
    y1 = Math.max(y1, b.y1);
  }
  return { x0: Math.floor(x0 - 2), x1: Math.ceil(x1 + 2), y0: Math.floor(y0 - 2), y1: Math.ceil(y1 + 2) };
}
const fine = (pv) => pv.ok || /^Not enough/.test(pv.why || '');
export function ring_step(c, pl, W, can) {
  const look = (cmd) => c.land_do(pl, cmd, true),
    t = c.t;
  if (!W.box) {
    if (c.land.of_place(pl.id).some((q) => q.kind === 'wall' && !q.dead)) {
      W.skip = 1;
      return null;
    } // somebody has begun a wall: that stays yours
    const B = (W.draft ||= first_box(c, pl)),
      side = ['y0', 'x1', 'y1', 'x0'];
    // two sides a thought: a long look costs a millisecond. W.fit = the sides that are known to stand; a side that moves makes its neighbours longer, so they are looked at again
    W.fit ||= [0, 0, 0, 0];
    for (let n = 0; n < 2; n++) {
      const k = W.fit.indexOf(0);
      if (k < 0) break;
      const Q = corners(B);
      if (fine(look({ do: 'wall', a: Q[k], b: Q[(k + 1) % 4], mat: 'wood', h: 2.6, top: 'plain' }))) W.fit[k] = 1;
      else {
        W.try = (W.try || 0) + 1;
        B[side[k]] += k === 0 || k === 3 ? -1 : 1;
        W.fit[(k + 1) % 4] = W.fit[(k + 3) % 4] = 0;
      }
    }
    if (!W.fit.includes(0)) {
      W.box = B;
      delete W.draft;
      delete W.fit;
      return { wait: 1 };
    }
    if (!W.box) {
      if (!(W.try >= 24)) return { wait: 1 };
      delete W.draft;
      delete W.fit;
      W.try = 0;
      return { wait: 1500, need: `Room for a wall around ${pl.name}` };
    }
  }
  const b = W.box,
    Q = corners(b),
    k = W.k,
    next = () => {
      W.k++;
    },
    S = pl.store,
    at = pl.id === 'home' ? pl.p : c.gate_of(pl);
  if (k < 4) {
    // the four sides are paid for one after the other, but none is begun before the whole ring is in sight
    if (k === 0) {
      let all = 0;
      for (let i = 0; i < 2; i++) all += 2 * (look({ do: 'wall', a: Q[i], b: Q[(i + 1) % 4], mat: 'wood', h: 2.6, top: 'plain' }).cost?.wood || 0);
      if (S.wood < Math.min(all * 0.6, 200))
        return { wait: 6, need: `A wall around ${pl.name}: needs ${Math.ceil(Math.min(all * 0.6, 200) - S.wood)} more wood` };
    }
    const cmd = { do: 'wall', a: Q[k], b: Q[(k + 1) % 4], mat: 'wood', h: 2.6, top: 'plain' };
    if (!fine(look(cmd))) {
      next();
      return { wait: 1 };
    }
    return { cmd, text: 'Built a wall', name: `A wall around ${pl.name}`, done: next };
  }
  const sides = [V((b.x0 + b.x1) / 2, b.y0), V(b.x1, (b.y0 + b.y1) / 2), V((b.x0 + b.x1) / 2, b.y1), V(b.x0, (b.y0 + b.y1) / 2)];
  if (k === 4) {
    // the gate stands where the road comes in
    let list;
    if (pl.id === 'home') list = [0, 1, -1, 2, -2, 3, -3].map((d) => V(b.x1, pl.p.y + d));
    else {
      const s = sides.sort((x, y) => dist(x, at) - dist(y, at) || x.x - y.x)[0],
        up = Math.abs(s.x - b.x0) < 0.1 || Math.abs(s.x - b.x1) < 0.1;
      list = [0, 2, -2, 4, -4, 6, -6].map((d) => (up ? V(s.x, s.y + d) : V(s.x + d, s.y)));
    }
    for (const p of list) {
      const cmd = { do: 'gate', p, style: 'plain' };
      if (fine(look(cmd))) return { cmd, text: 'Built a gate', name: 'A gate', done: next };
    }
    next();
    return { wait: 1 };
  }
  const early = t < 1500,
    st = stands(c, pl);
  void st;
  const tower = (p, arm, shape, name) => {
    const cmd = { do: 'tower', p, shape, h: 6, roof: 'open', arm };
    if (!fine(look(cmd))) {
      next();
      return { wait: 1 };
    }
    if (S.stone < 90) return { wait: 15 };
    return { cmd, text: name, name: 'A tower', done: next };
  };
  if (k < 9) {
    if (early) return { wait: 20 };
    return tower(Q[k - 5], 'archers', 'round', 'Built a corner tower');
  }
  if (k === 9) {
    // a second gate, to the fields
    if (pl.id !== 'home' || t < 1800) {
      if (pl.id !== 'home') {
        next();
        return { wait: 1 };
      }
      return { wait: 30 };
    }
    for (const d of [-1.5, 0, -3, 2, -5]) {
      const cmd = { do: 'gate', p: V(pl.p.x + d, b.y1), style: 'plain' };
      if (fine(look(cmd))) return { cmd, text: 'Built a gate to the fields', name: 'A gate to the fields', done: next };
    }
    next();
    return { wait: 1 };
  }
  if (t < 3000 || S.stone < 170) return { wait: 30 };
  const old = c.land.of_place(pl.id).filter((q) => q.kind === 'wall' && q.mat === 'wood' && !q.dead && q.sound());
  if (old.length) {
    const cmd = { do: 'change', id: old[0].id, set: { mat: 'stone', top: 'battlements' } };
    if (!fine(look(cmd))) {
      W.k = 99;
      return null;
    }
    return { cmd, text: 'Turned wooden walls into stone', name: 'Stone walls' };
  }
  if (pl.id !== 'home') return { wait: 600 };
  const w = b.x1 - b.x0,
    d = b.y1 - b.y0,
    more = [
      V(b.x0 + w / 2, b.y0),
      V(b.x0 + w * 0.3, b.y1),
      V(b.x0, b.y0 + d / 2),
      V(b.x1, b.y0 + d * 0.28),
      V(b.x1, b.y0 + d * 0.74),
      V(b.x0 + w / 4, b.y0),
      V(b.x0 + w * 0.78, b.y0),
      V(b.x0 + w * 0.85, b.y1),
    ],
    i = k - 10;
  if (i >= more.length) return { wait: 600 };
  if (S.stone < 240 || S.wood < 130) return { wait: 30 };
  return tower(
    V(Math.round(more[i].x), Math.round(more[i].y)),
    i % 3 === 0 ? 'thrower' : i % 3 === 1 ? 'crossbow' : 'archers',
    i % 3 === 0 ? 'wide' : 'round',
    'Built a tower',
  );
}

// ---------------------------------------------------------------- the streets
// what is built on, in half tiles, for one search at a time
const SIDE = 280,
  GRID = new Uint8Array(SIDE * SIDE),
  lim = (v) => (v < 0 ? 0 : v > SIDE ? SIDE : v);
function map(B, ox, oy) {
  GRID.fill(0);
  for (const b of B) {
    const x0 = lim(Math.floor((b.x0 - ox) * 2 + 0.01)),
      x1 = lim(Math.ceil((b.x1 - ox) * 2 - 0.01));
    for (let y = lim(Math.floor((b.y0 - oy) * 2 + 0.01)), e = lim(Math.ceil((b.y1 - oy) * 2 - 0.01)); y < e; y++)
      GRID.fill(1, y * SIDE + x0, y * SIDE + Math.max(x0, x1));
  }
}
function taken(x0, x1, y0, y1) {
  x0 = lim(Math.floor(x0 * 2 + 0.01));
  x1 = lim(Math.ceil(x1 * 2 - 0.01));
  y1 = lim(Math.ceil(y1 * 2 - 0.01));
  for (let y = lim(Math.floor(y0 * 2 + 0.01)); y < y1; y++) for (let i = y * SIDE + x0, e = y * SIDE + x1; i < e; i++) if (GRID[i]) return true;
  return false;
}
// Rows of houses along streets that run west and east, 11 tiles apart; each building with its door to the street.
export function site_for(c, pl, kind) {
  const T = H[kind],
    home = pl.id === 'home',
    P = pl.p,
    R = home || c.council?.walls[pl.id]?.box ? ring_of(c, pl) : null,
    band = (x0, x1, y0, y1, m) =>
      R && !(x1 < R.x0 - m || x0 > R.x1 + m || y1 < R.y0 - m || y0 > R.y1 + m) && !(x0 > R.x0 + m && x1 < R.x1 - m && y0 > R.y0 + m && y1 < R.y1 - m);
  if (GROUND.has(kind)) {
    // on good ground, outside the walls, so that the room inside is left for homes
    const keep = (p, t) => {
      if (!R) return false;
      const r = Math.max(t.w, t.d) / 2 + 2;
      return p.x + r > R.x0 && p.x - r < R.x1 && p.y + r > R.y0 && p.y - r < R.y1;
    };
    const p = c.spot(pl, kind, { outer: pl.kind === 'village' ? 30 : 60, inner: home ? 14 : 8, keep_out: keep });
    return p && { p, angle: 0 };
  }
  const B = boxes(c, pl),
    g = GROUP[kind] || 'mid',
    list = [],
    land = c.land,
    free = (p) => land.ground_at(p) <= 1;
  const reach = home ? 58 : pl.kind === 'village' ? 24 : 44,
    w = T.w / 2,
    d = T.d,
    near = g === 'home' ? [] : B.filter((b) => b.q.kind === 'house' && GROUP[b.q.sub] === g),
    gate = home ? V(R.x1 - 4, P.y) : c.gate_of(pl);
  const ox = P.x - 70,
    oy = P.y - 70;
  map(B, ox, oy);
  for (let r = -5; r <= 5; r++)
    for (const side of [-1, 1]) {
      const s = P.y + ROWS[1] + r * STEP + (home ? 0 : 3),
        y0 = side < 0 ? s - HALF - d : s + HALF,
        y1 = y0 + d,
        y = (y0 + y1) / 2;
      if (Math.abs(y - P.y) > reach) continue;
      for (let x = Math.round(P.x - reach); x <= P.x + reach; x++) {
        const x0 = x - w,
          x1 = x + w,
          col = Math.abs(((((x - P.x + 17) % 22) + 22) % 22) - 11); // a lane across every 22 tiles
        if (
          (col > 10 - w - 0.4 && Math.abs(x - P.x) > 8) ||
          taken(x0 - 0.9 - ox, x1 + 0.9 - ox, y0 - 0.4 - oy, y1 + 0.4 - oy) ||
          band(x0, x1, y0, y1, 1.6)
        )
          continue;
        const out = R && !(x0 > R.x0 && x1 < R.x1 && y0 > R.y0 && y1 < R.y1),
          far = Math.hypot(x - P.x, y - P.y);
        let v = far + (out ? 40 : 0);
        if (g === 'arms') v = Math.hypot(x - gate.x, y - gate.y) * 0.8 + far * 0.3 + (out ? 40 : 0);
        if (g === 'food') v += home ? Math.max(0, x - P.x + 14) * 0.5 : 4;
        if (g === 'home') v += far < 13 ? 6 : 0;
        // rows are filled from what stands there, so that no odd gaps are left
        const close = taken(x0 - 1.6 - ox, x1 + 1.6 - ox, y - 1 - oy, y + 1 - oy);
        if (close) v -= 5;
        else if (taken(x0 - 3 - ox, x1 + 3 - ox, y - 1 - oy, y + 1 - oy)) v += 1.5;
        if (near.length) {
          let m = 81;
          for (const b of near) {
            const e = (b.q.p.x - x) ** 2 + (b.q.p.y - y) ** 2;
            if (e < m) m = e;
          }
          v -= (9 - Math.sqrt(m)) * 0.7;
        }
        list.push([v, x, y, x0, x1, y0, y1, side]);
      }
    }
  list.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  let n = 0;
  for (const [, x, y, x0, x1, y0, y1, side] of list) {
    if (!free(V(x0, y0)) || !free(V(x1, y0)) || !free(V(x0, y1)) || !free(V(x1, y1)) || !free(V(x, y))) continue;
    // the way from the keep to the gate stays open
    if (home && x1 > P.x + 5 && x0 < R.x1 + 3 && y0 < P.y + 2 && y1 > P.y - 2) continue;
    const p = V(x, y),
      angle = side < 0 ? 0 : Math.PI;
    if (fine(c.land_do(pl, { do: 'house', kind, p, angle }, true))) return { p, angle };
    if (++n > 40) break;
  }
  return null;
}
