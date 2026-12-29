// The land and the castle on it. Every change goes through do(); preview() gives the same answer without doing it.
import { Defs } from './defs.js';
import { N, HALF } from './leaf.js';
import { Piece, Money, V, dist, same, lerp, clamp, unit, closest } from './piece.js';

export { N, HALF };
// from 9 on only on the one big land. WALL = the line of a wall that is not real yet (land.walls); its number is never in a save
export const G = {
  ...{ GRASS: 0, DIRT: 1, ROCK: 2, RIVER: 3, MARSH: 4, MOAT: 5, FILLED: 6, ROAD: 7, BRIDGE: 8 },
  ...{ SEA: 9, RAIL: 10, HIGHWAY: 11, RUNWAY: 12, BLOCK: 13, PAVED: 14, FERRY: 15, WALL: 16 },
};
const G_NAME = { 3: 'the river', 2: 'bare rock', 8: 'the bridge', 4: 'marsh', 5: 'the moat', 9: 'the sea', 10: 'the rails', 11: 'the highway', 12: 'the runway', 13: 'a district', 14: 'the paved road', 15: 'the ferry', 16: 'the wall' };
const FLAT = 36,
  EDGE = 2,
  UNDO_MAX = 300,
  TAU = Math.PI * 2;
const DOOR_WHY = 'That would shut the keep door in. Leave your people some room.';
const RES = Defs.RES;

export function makeRng(seed) {
  // small seeded generator: 0 <= x < 1
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function makeNoise(seed, freq) {
  // smooth bumps, about -1..1
  const rnd = makeRng(seed),
    gx = new Float64Array(256),
    gy = new Float64Array(256),
    pm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) {
    const t = rnd() * TAU;
    gx[i] = Math.cos(t);
    gy[i] = Math.sin(t);
    pm[i] = i;
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1)),
      t = pm[i];
    pm[i] = pm[j];
    pm[j] = t;
  }
  for (let i = 0; i < 256; i++) pm[i + 256] = pm[i];
  const one = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      fx = x - i,
      fy = y - j;
    const l = pm[i & 255],
      r = pm[(i + 1) & 255],
      lo = j & 255,
      hi = (j + 1) & 255,
      A = pm[l + lo],
      B = pm[r + lo],
      C = pm[l + hi],
      D = pm[r + hi];
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
      v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = gx[A] * fx + gy[A] * fy,
      c = gx[C] * fx + gy[C] * (fy - 1);
    const p = a + (gx[B] * (fx - 1) + gy[B] * fy - a) * u,
      q = c + (gx[D] * (fx - 1) + gy[D] * (fy - 1) - c) * u;
    return p + (q - p) * v;
  };
  return (x, y) => {
    let s = 0,
      a = 0.95,
      f = freq;
    for (let o = 0; o < 3; o++) {
      s += a * one(x * f + o * 17.3, y * f - o * 9.1);
      a *= 0.5;
      f *= 2;
    }
    return clamp(s, -1, 1);
  };
}
function cross(a, b, c, d) {
  // where two stretches meet, or null
  const rx = b.x - a.x,
    ry = b.y - a.y,
    sx = d.x - c.x,
    sy = d.y - c.y,
    k = rx * sy - ry * sx;
  if (Math.abs(k) < 1e-12) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / k,
    u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / k;
  return t < 0 || t > 1 || u < 0 || u > 1 ? null : V(a.x + rx * t, a.y + ry * t);
}
const along = (p, o, u) => (p.x - o.x) * u.x + (p.y - o.y) * u.y;
const equalBytes = (a, b) => {
  if (a === b) return true;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};
function callIt(q) {
  return (
    { wall: 'a wall', tower: 'a tower', gate: 'a gate', keep: 'the keep', trap: 'a trap' }[q.kind] || (q.sub === 'well' ? 'the well' : 'a building')
  );
}
let mark = new Int32Array(N * N); // scratch: tile sets without garbage
let stamp = 0;

export class World {
  static N = N;
  static G = G;
  N = N;
  HALF = HALF; // size of this land; the exported ones are a siege field's
  seed;
  ground;
  base;
  fresh;
  hmap;
  trees = []; // [{x, y}]
  bag = { ...Defs.START };
  free = false;
  pieces = new Map(); // id -> Piece, always in order of id
  garrison = { ...Defs.START_GARRISON };
  hired = { archer: 0, spear: 0, swords: 0, mason: 0 }; // since the last siege
  look = { ...Defs.LOOK_DEFAULT };
  rev = 1;
  ground_rev = 1;
  tree_rev = 1;
  era_new = 0; // what is built now is of this age: set by Campaign.land_do for one order
  plan_rev = 1; // only do / undo / redo / load: links and stairs hang on this, not on battle damage
  sieges = 0;
  locked = false; // an enemy is on the land: nothing can be built
  bridge = V(0, 0); // middle of the river bridge
  _next = 1;
  _keep = 0;
  _undo = [];
  _redo = [];
  _links = null;
  _links_at = -1;
  _stairs = null;
  _stairs_at = -1;

  constructor(seed = 1, bare = false, n = N) {
    if (n * n > mark.length) mark = new Int32Array(n * n);
    this.seed = seed;
    this.N = n;
    this.HALF = n / 2;
    if (n === N && bare !== 'empty') this._make_land();
    if (bare) return;
    const k = new Piece();
    k.kind = 'keep';
    k.sub = 'square';
    k.stage = 1;
    k.id = this._next++;
    this._keep = k.id;
    this.pieces.set(k.id, k.fit());
  }

  // ---------------------------------------------------------------- land

  _make_land() {
    const rnd = makeRng(this.seed * 7919 + 13),
      range = (a, b) => a + (b - a) * rnd();
    const hill = makeNoise(this.seed * 31 + 5, 0.045),
      wood = makeNoise(this.seed * 31 + 991, 0.06);
    const east = rnd() < 0.5 ? 1 : -1,
      ph1 = rnd() * TAU,
      ph2 = rnd() * TAU,
      M = N + 1;
    const river = new Float32Array(M);
    for (let j = 0; j < M; j++) {
      const y = j - HALF;
      river[j] = east * (47 + 3 * Math.sin(y * 0.06 + ph1) + 1.5 * Math.sin(y * 0.15 + ph2));
    }
    const by = Math.floor(range(-12, 12)) + 0.5;
    this.bridge = V(river[Math.floor(by + HALF)], by);
    this.hmap = new Float32Array(M * M);
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const x = i - HALF,
          y = j - HALF,
          r = Math.max(Math.abs(x), Math.abs(y), Math.hypot(x, y) * 0.76),
          dr = Math.abs(x - river[j]);
        let v = smooth(FLAT + 2, HALF, r) * (3.6 + 4 * hill(x, y));
        v *= smooth(2.5, 13, dr);
        v -= 1.3 * (1 - smooth(1.2, 3.4, dr));
        this.hmap[j * M + i] = v;
      }
    const g = (this.ground = new Uint8Array(N * N));
    this.fresh = new Uint8Array(N * N); // 1 = painted since the last siege (full refund)
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = i - HALF + 0.5,
          y = j - HALF + 0.5,
          dr = Math.abs(x - (river[j] + river[j + 1]) / 2),
          r = Math.max(Math.abs(x), Math.abs(y));
        g[j * N + i] =
          dr < 2.3
            ? Math.abs(y - by) < 1.6
              ? G.BRIDGE
              : G.RIVER
            : Math.max(Math.abs(x), Math.abs(y + 0.5)) < 6 && Math.hypot(x, y) < 7.2
              ? G.DIRT
              : r > 45 && dr > 6 && hill(x * 2.3 + 300, y * 2.3) > 0.34
                ? G.ROCK
                : G.GRASS;
      }
    const road = (a, b, wobble) => {
      const u = unit(a, b),
        l = dist(a, b),
        turns = range(1.2, 2.4) * Math.PI,
        n = Math.ceil(l * 2);
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          k = wobble * Math.sin(t * turns) * Math.sin(t * Math.PI),
          x = a.x + u.x * l * t - u.y * k,
          y = a.y + u.y * l * t + u.x * k;
        for (const [ox, oy] of [
          [-0.5, -0.5],
          [0.5, -0.5],
          [-0.5, 0.5],
          [0.5, 0.5],
        ]) {
          const c = World.tile(V(x + ox, y + oy));
          if (c >= 0 && g[c] !== G.RIVER && g[c] !== G.BRIDGE) g[c] = G.ROAD;
        }
      }
    };
    const door = V(0, 6),
      near = V(this.bridge.x - east * 5, by),
      far = V(this.bridge.x + east * 5, by);
    road(door, near, 1.6);
    road(near, far, 0);
    road(far, V(east * 61.5, by + range(-6, 6)), 0.6);
    road(door, V(range(-14, 14), 61.5), 2.4);
    road(V(0, 12), V(-east * 61.5, range(-16, 16)), 2);
    this.base = g.slice(); // the ground before any painting
    // trees: thick in the hills, a few on the building ground
    const taken = new Set();
    for (let n = 0; n < 5200; n++) {
      const q = V(range(-61, 61), range(-61, 61)),
        luck = rnd(),
        r = Math.max(Math.abs(q.x), Math.abs(q.y));
      let want = 0.55 * smooth(-0.1, 0.35, wood(q.x, q.y));
      want *= r < FLAT ? 0.1 * smooth(12, 24, Math.hypot(q.x, q.y)) : smooth(FLAT - 2, 48, r) + 0.15;
      if (luck > want || g[World.tile(q)] !== G.GRASS) continue;
      const cell = Math.floor(q.x / 1.4) * 1000 + Math.floor(q.y / 1.4);
      if (taken.has(cell)) continue;
      taken.add(cell);
      this.trees.push(q);
    }
  }

  // the same for a land of any size
  tile(p) {
    const N = this.N,
      i = Math.floor(p.x + this.HALF),
      j = Math.floor(p.y + this.HALF);
    return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
  }
  centre(t) {
    const N = this.N;
    return V((t % N) - this.HALF + 0.5, Math.floor(t / N) - this.HALF + 0.5);
  }
  static tile(p) {
    const i = Math.floor(p.x + HALF),
      j = Math.floor(p.y + HALF);
    return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
  }
  static centre(t) {
    return V((t % N) - HALF + 0.5, Math.floor(t / N) - HALF + 0.5);
  }

  // Height of the land. On the bridge: its deck. In the river: the bed. A moat's depth is not in here.
  height(p) {
    const x = clamp(p.x + this.HALF, 0, this.N - 0.001),
      y = clamp(p.y + this.HALF, 0, this.N - 0.001),
      i = x | 0,
      j = y | 0;
    if (this.ground[j * this.N + i] === G.BRIDGE) return 0.35;
    const h = this.hmap,
      o = j * (this.N + 1) + i,
      fx = x - i,
      fy = y - j,
      a = h[o] + (h[o + 1] - h[o]) * fx,
      b = h[o + this.N + 1] + (h[o + this.N + 2] - h[o + this.N + 1]) * fx;
    return a + (b - a) * fy;
  }
  ground_at(p) {
    const t = this.tile(p);
    return t < 0 ? G.ROCK : this.ground[t];
  }

  // ---------------------------------------------------------------- asking about the castle

  keep() {
    return this.pieces.get(this._keep);
  }
  // for the campaign's land, where many places share one world
  _new() {
    const q = new Piece();
    q.n = this.N;
    return q;
  }
  _mine() {
    return this.pieces.values();
  }
  // The pieces that may touch this box, in the order they came (more than needed is fine). A big land asks its own index, see land.js.
  _around() {
    return this.pieces.values();
  }
  _ours(t) {
    return true;
  }
  _heart() {
    return this.keep().p;
  }
  door() {
    const k = this.keep(),
      f = k.f(),
      r = k.d / 2 + 0.8;
    return V(k.p.x + f.x * r, k.p.y + f.y * r);
  }
  // Everything a piece is drawn with: the castle's looks with its own on top.
  look_of(q) {
    return { ...this.look, ...q.look };
  }
  room() {
    let n = Defs.KEEP.stages[this.keep().stage - 1].room;
    for (const q of this._mine()) if (q.kind === 'house' && !q.dead) n += Defs.HOUSE[q.sub].room;
    return n;
  }
  soldiers() {
    const g = this.garrison;
    return g.archer + g.spear + g.swords + g.mason;
  }
  income() {
    let n = 0;
    for (const q of this._mine()) if (q.kind === 'house' && !q.dead) n += Defs.HOUSE[q.sub].gold;
    return n;
  }

  pick(p, r) {
    let best = 0,
      bd = r + 0.001;
    for (const q of this.pieces.values()) {
      const d = q.dist(p) + (q.kind === 'wall' ? 0.02 : 0) + (q.dead ? 0.05 : 0); // towers and gates win over the wall under them
      if (d < bd) {
        bd = d;
        best = q.id;
      }
    }
    return best;
  }

  // Where something of this kind would land. to = the piece it joins, or 0.
  snap(p, kind) {
    let out = { p: V(Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2), to: 0, angle: 0 },
      bd;
    if (kind === 'gate') {
      bd = 3;
      for (const q of this.pieces.values()) {
        if (q.kind !== 'wall' || q.dead) continue;
        const c = closest(p, q.a, q.b),
          d = dist(c, p);
        if (d < bd) {
          bd = d;
          out = { p: c, to: q.id, angle: q.angle };
        }
      }
      return out;
    }
    if (kind !== 'wall' && kind !== 'tower') return out;
    const tower = kind === 'tower';
    if (!tower)
      for (const q of this.pieces.values())
        if (q.kind === 'tower' && !q.dead && dist(p, q.p) < q.radius() + 0.5) return { p: q.p, to: q.id, angle: q.angle };
    bd = tower ? 1.4 : 1.2;
    for (const q of this.pieces.values()) {
      if (q.kind !== 'wall' && (q.kind !== 'gate' || tower)) continue;
      for (const e of [q.a, q.b]) {
        const d = dist(e, p) + (q.dead ? 0.01 : 0);
        if (d < bd) {
          bd = d;
          out = { p: e, to: q.id, angle: q.angle };
        }
      }
    }
    if (out.to) return out;
    bd = tower ? 3.1 : 0.8; // no tower stands half into a wall: it joins it
    for (const q of this.pieces.values()) {
      if (q.kind !== 'wall' || q.dead) continue;
      let c = closest(p, q.a, q.b);
      const d = dist(c, p);
      if (d < bd) {
        bd = d;
        for (const e of [q.a, q.b]) if (dist(c, e) < 1) c = e;
        out = { p: c, to: q.id, angle: q.angle };
      }
    }
    return out;
  }

  // Moat tiles a lowered drawbridge covers. Empty when there is no moat in front or it is too wide.
  bridge_tiles(q) {
    const out = [];
    if (q.kind !== 'gate' || q.sub !== 'bridge') return out;
    const f = q.f(),
      r = q.side(),
      from = q.d / 2 - 0.5,
      at = (s, k) => this.tile(V(q.p.x + f.x * s + r.x * k, q.p.y + f.y * s + r.y * k));
    let seen = false,
      over = false,
      s = from;
    for (; s <= q.d / 2 + Defs.BRIDGE_REACH + 1; s += 0.25) {
      const t = at(s, 0);
      if (t < 0) break;
      if (this.ground[t] === G.MOAT) seen = true;
      else if (seen) {
        over = true;
        break;
      } else if (s > q.d / 2 + 2) break;
    }
    if (!over) return out;
    for (let e = from; e <= s; e += 0.25)
      for (let k = -4; k <= 4; k++) {
        const t = at(e, k * 0.3);
        if (t >= 0 && this.ground[t] === G.MOAT && !out.includes(t)) out.push(t);
      }
    return out;
  }

  // ---------------------------------------------------------------- joined tops and stairs (as built; Nav leaves out what has fallen)

  // Map id -> [{to, p}]: which walkways join, and where.
  links() {
    if (this._links_at === this.plan_rev) return this._links;
    this._links_at = this.plan_rev;
    const L = (this._links = new Map()),
      ends = new Map(),
      towers = [];
    const join = (x, y, p) => {
      if (x !== y && !L.get(x).some((l) => l.to === y)) {
        L.get(x).push({ to: y, p });
        L.get(y).push({ to: x, p });
      }
    };
    for (const q of this.pieces.values()) {
      if (q.kind === 'tower') {
        towers.push(q);
        L.set(q.id, []);
      } else if (q.kind === 'wall' || q.kind === 'gate') {
        L.set(q.id, []);
        for (const e of [q.a, q.b]) {
          const k = Math.round(e.x * 20) * 10000 + Math.round(e.y * 20);
          if (!ends.has(k)) ends.set(k, { p: e, list: [] });
          ends.get(k).list.push(q);
        }
      }
    }
    for (const { p, list } of ends.values()) {
      const tw = towers.find((t) => dist(t.p, p) < t.radius() + 0.1);
      list.forEach((q, i) => {
        if (tw) return join(q.id, tw.id, p);
        for (const o of list.slice(i + 1)) if (q.kind === 'gate' || o.kind === 'gate' || Math.abs(q.h - o.h) <= 1) join(q.id, o.id, p);
      });
    }
    return L;
  }

  // Ways up: [{id, p (foot on the ground), top, y (walkway above the ground), kind "stairs" | "door"}]. Towers, gates and the keep have a door.
  stairs() {
    if (this._stairs_at === this.plan_rev) return this._stairs;
    this._stairs_at = this.plan_rev;
    const out = (this._stairs = []),
      L = this.links(),
      solid = new Set(),
      hops = new Map();
    for (const q of this.pieces.values()) if (q.blocks() && !q.dead) for (const t of q.tiles()) solid.add(t);
    const foot = (p, dir, from) => {
      for (let k = 0; k < 5; k++) {
        const c = V(p.x + dir.x * (from + k * 0.4), p.y + dir.y * (from + k * 0.4)),
          t = this.tile(c);
        if (t >= 0 && !solid.has(t) && Defs.SPEED[this.ground[t]][0] > 0) return c;
      }
      return null;
    };
    const spread = (list) => {
      for (const x of list)
        for (const l of L.get(x))
          if ((hops.get(l.to) ?? 99) > hops.get(x) + 1) {
            hops.set(l.to, hops.get(x) + 1);
            list.push(l.to);
          }
    };
    const add = (q, p, kind) => out.push({ id: q.id, p, top: q.p, y: q.h, kind });
    const open = [];
    for (const q of this.pieces.values()) {
      if (q.kind === 'keep') {
        const f = q.f(),
          r = q.d / 2 + 0.8;
        add(q, V(q.p.x + f.x * r, q.p.y + f.y * r), 'door');
      } else if (q.kind === 'tower' || q.kind === 'gate') {
        const turns = q.kind === 'gate' ? [1] : [1, 0.75, -0.75, 0.5, -0.5, 0.25, -0.25, 0];
        for (const k of turns) {
          const a = q.angle + k * Math.PI,
            e = foot(q.p, V(Math.sin(a), Math.cos(a)), q.d / 2 + 0.3);
          if (e) {
            add(q, e, 'door');
            hops.set(q.id, 0);
            open.push(q.id);
            break;
          }
        }
      }
    }
    spread(open);
    for (const q of this.pieces.values()) {
      if (q.kind !== 'wall' || (hops.get(q.id) ?? 99) <= 2 || q.w < 1.6) continue;
      const f = q.f(),
        e = foot(q.p, V(-f.x, -f.y), q.d / 2 + 0.3);
      if (!e) continue;
      add(q, e, 'stairs');
      hops.set(q.id, 0);
      spread([q.id]);
    }
    return out;
  }

  // ---------------------------------------------------------------- commands

  // {ok, why, cost, pieces (as they would be), gone (ids they replace), tiles (painted)}
  preview(cmd) {
    const r = this._plan(cmd);
    if (r.ok && !this.free)
      for (const k of RES)
        if (r.cost[k] > 0 && this.bag[k] < r.cost[k]) {
          r.ok = false;
          r.why = `Not enough ${k}: it takes ${r.cost[k]} and you have ${this.bag[k]}.`;
          break;
        }
    return r;
  }

  do(cmd) {
    const r = this.preview(cmd);
    if (!r.ok) return r;
    const before = this._state(),
      gone = r.gone.map((id) => this.pieces.get(id));
    for (const q of r.pieces) if (!q.id) q.id = this._next++;
    if (!this.free) for (const k of RES) this.bag[k] -= r.cost[k];
    if (r.garrison) {
      this.garrison = r.garrison;
      this.hired = r.hired;
    }
    if (r.look) this.look = r.look;
    if (r.ground) {
      this.ground = r.ground;
      this.fresh = r.fresh;
    }
    this._swap(gone, r.pieces);
    if (r.pieces.length || r.ground) this._clear_trees(r);
    const e = { gone, add: r.pieces.slice(), before, after: this._state(), stroke: cmd.stroke || 0 },
      last = this._undo.at(-1);
    this._redo = [];
    if (e.stroke && last && last.stroke === e.stroke && !gone.length && !e.add.length) last.after = e.after;
    else {
      this._undo.push(e);
      if (this._undo.length > UNDO_MAX) this._undo.shift();
    }
    this._touch(before.ground !== this.ground);
    return r;
  }

  can_undo() {
    return !this.locked && this._undo.length > 0;
  }
  can_redo() {
    return !this.locked && this._redo.length > 0;
  }
  undo() {
    if (!this.can_undo()) return false;
    const e = this._undo.pop();
    this._swap(e.add, e.gone);
    this._back(e.before);
    this._redo.push(e);
    return true;
  }
  redo() {
    if (!this.can_redo()) return false;
    const e = this._redo.pop();
    this._swap(e.gone, e.add);
    this._back(e.after);
    this._undo.push(e);
    return true;
  }

  // ground, fresh and trees are replaced, never written into, while building; so keeping them costs nothing
  _state() {
    return {
      bag: { ...this.bag },
      garrison: { ...this.garrison },
      hired: { ...this.hired },
      look: { ...this.look },
      trees: this.trees,
      ground: this.ground,
      fresh: this.fresh,
    };
  }
  _back(s) {
    const land = s.ground !== this.ground || s.trees !== this.trees;
    this.bag = { ...s.bag };
    this.garrison = { ...s.garrison };
    this.hired = { ...s.hired };
    this.look = { ...s.look };
    if (this.trees !== s.trees) this.tree_rev++;
    this.trees = s.trees;
    this.ground = s.ground;
    this.fresh = s.fresh;
    this._touch(land);
  }
  _swap(out, into) {
    if (!out.length && !into.length) return;
    // one that only changes keeps its row, else the whole list would be sorted again
    const stay = new Set(into.map((q) => q.id));
    for (const q of out) if (!stay.has(q.id)) this.pieces.delete(q.id);
    for (const q of into) this.pieces.set(q.id, q);
    let last = 0,
      ok = true;
    for (const id of this.pieces.keys()) {
      if (id < last) ok = false;
      last = id;
    }
    if (ok) return;
    const all = [...this.pieces.entries()].sort((x, y) => x[0] - y[0]);
    this.pieces.clear();
    for (const [id, q] of all) this.pieces.set(id, q);
  }
  _touch(land) {
    this.rev++;
    this.plan_rev++;
    if (land) this.ground_rev++;
  }
  _clear_trees(r) {
    const m = ++stamp;
    for (const q of r.pieces) for (const t of q.tiles()) mark[t] = m;
    if (r.ground) for (const t of r.tiles) if (this.ground[t] === G.MOAT) mark[t] = m;
    const left = this.trees.filter((q) => mark[this.tile(q)] !== m);
    if (left.length !== this.trees.length) {
      this.trees = left;
      this.ground_rev++;
      this.tree_rev++;
    }
  }

  // The enemy is here: no more building, drawbridges go up, undo is over.
  begin_siege() {
    this.locked = true;
    this._undo = [];
    this._redo = [];
    this.ground = this.ground.slice();
    for (const q of this.pieces.values()) {
      q.open = false;
      q.raised = !q.dead && this.bridge_tiles(q).length > 0;
    }
    this._touch(false);
  }
  end_siege() {
    this.locked = false;
    this.sieges++;
    this.fresh = new Uint8Array(this.N * this.N);
    for (const k in this.hired) this.hired[k] = 0;
    for (const q of this.pieces.values()) q.raised = false;
    this._touch(true);
  }

  // ---------------------------------------------------------------- working out a command

  _no(why) {
    return { ok: false, why, cost: Money.zero(), pieces: [], gone: [], tiles: [] };
  }
  _yes(pieces, gone, cost) {
    return { ok: true, why: '', cost, pieces, gone: [...gone], tiles: [] };
  }
  // A refusal that still shows what was meant.
  _bad(why, add, gone) {
    return { ok: false, why, cost: this._price(add, gone), pieces: add, gone: [], tiles: [] };
  }

  _plan(cmd) {
    if (this.locked) return this._no('Not while the enemy is on your land.');
    switch (cmd.do) {
      case 'wall':
        return this._plan_wall(cmd);
      case 'tower':
        return this._plan_tower(cmd);
      case 'gate':
        return this._plan_gate(cmd);
      case 'trap':
      case 'house':
        return this._plan_small(cmd);
      case 'paint':
        return this._plan_paint(cmd);
      case 'change':
        return this._plan_change(cmd);
      case 'sell':
        return this._plan_sell(cmd);
      case 'hire':
        return this._plan_hire(cmd);
      case 'mend':
        return this._plan_mend(cmd);
      case 'keep':
        return this._plan_keep(cmd);
      case 'look':
        return this._plan_look(cmd);
    }
    return this._no('Unknown order.');
  }

  _rate(q) {
    return q.dead ? 0 : q.sound() && q.born === this.sieges ? 1 : Defs.OLD_REFUND * q.share();
  }
  // A share of the price, for buying and selling alike (campaign.js sets it from the inventions of the owner).
  thrift() {
    return 1;
  }
  // What you pay: worth of the new less what the old gives back. Whole numbers, never in your favour.
  _price(add, gone) {
    const c = Money.zero();
    for (const q of add) Money.put(c, q.value(), this._rate(q) * this.thrift(q));
    for (const id of gone) {
      const q = this.pieces.get(id);
      Money.put(c, q.value(), -this._rate(q) * this.thrift(q));
    }
    return Money.whole(c);
  }
  // Which way is outside: away from the keep.
  _outward(mid, u) {
    const k = this._heart(),
      s = u.y * (mid.x - k.x) - u.x * (mid.y - k.y) < 0 ? -1 : 1;
    return Math.atan2(u.y * s, -u.x * s);
  }
  _wall_h(v) {
    if (typeof v === 'string') return Defs.WALL_H[v]?.h ?? -1;
    for (const k in Defs.WALL_H) if (Math.abs(Defs.WALL_H[k].h - v) < 0.05) return Defs.WALL_H[k].h;
    return -1;
  }
  _tower_h(v) {
    return Defs.TOWER_H.find((x) => Math.abs(x - v) < 0.05) ?? -1;
  }

  // "" if the piece may stand there. Rubble under it goes into gone.
  _fits(q, gone) {
    for (const t of q.tiles()) {
      const c = this.centre(t),
        g = this.ground[t];
      if (Math.abs(c.x) > this.HALF - EDGE || Math.abs(c.y) > this.HALF - EDGE) return 'Too close to the edge of the land.';
      if (g === G.MARSH || g === G.MOAT) return `The ground is ${g === G.MOAT ? 'moat' : 'marsh'} here. Paint it back to grass first.`;
      if (g === G.RIVER || g === G.ROCK || g === G.BRIDGE || g === G.SEA || g === G.RAIL || g === G.RUNWAY || g === G.FERRY || g === G.WALL || g === G.BLOCK || (g === G.PAVED && q.kind === 'house'))
        return `You cannot build on ${G_NAME[g]}.`;
    }
    let lo = Infinity,
      hi = -Infinity;
    const s = q.side(),
      f = q.f(),
      reach = Math.hypot(q.w, q.d) / 2;
    for (const [x, y] of [
      [0, 0],
      [q.w / 2, 0],
      [-q.w / 2, 0],
      [0, q.d / 2],
      [0, -q.d / 2],
    ]) {
      const h = this.height(V(q.p.x + s.x * x + f.x * y, q.p.y + s.y * x + f.y * y));
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    if (hi - lo > 1.1) return 'The hill is too steep here.';
    for (const o of this._around(q.p.x - reach, q.p.y - reach, q.p.x + reach, q.p.y + reach)) {
      const far = reach + o.w + o.d; // quick look first: most pieces are nowhere near
      if (o.p.x - q.p.x > far || q.p.x - o.p.x > far || o.p.y - q.p.y > far || q.p.y - o.p.y > far || gone.has(o.id) || o.id === q.id) continue;
      if (dist(q.p, o.p) > reach + Math.hypot(o.w, o.d) / 2) continue;
      if (o.dead) {
        if (q.kind === 'wall' && o.kind === 'wall') {
          if (q.dist(o.p) < 0.5 || o.dist(q.p) < 0.5) gone.add(o.id);
        } else if (q.hits(o, 0.3)) gone.add(o.id);
        continue;
      }
      if (q.kind === 'wall' && (o.kind === 'wall' || o.kind === 'tower')) continue;
      if (o.kind === 'wall' && (q.kind === 'tower' || (q.kind === 'gate' && (World.shares(q, o) || !q.hits(o, 0.4))))) continue;
      if (q.kind === 'wall' && o.kind === 'gate' && World.shares(q, o)) continue;
      if (q.kind === 'gate' && o.kind === 'tower' && !q.hits(o, 0.3)) continue;
      if (q.hits(o)) return o.kind === q.kind ? `Too close to ${callIt(o)}.` : `There is ${callIt(o)} in the way.`;
    }
    return '';
  }
  static shares(x, y) {
    return same(x.a, y.a) || same(x.a, y.b) || same(x.b, y.a) || same(x.b, y.b);
  }

  // The keep door must keep some room to step out into. Gates count as open, for they are yours.
  _door_ok(add, gone, ground = null) {
    let from = this.door();
    if (!ground && !add.some((q) => q.blocks() && q.dist(from) < 14)) return true;
    const land = ground || this.ground,
      m = ++stamp,
      gates = [];
    const lay = (q) => {
      if (q.dead || !q.blocks()) return;
      if (q.kind === 'gate') gates.push(q);
      else for (const t of q.tiles()) mark[t] = m;
    };
    for (const q of this.pieces.values()) if (!gone.has(q.id) && q.dist(from) < 60) lay(q);
    for (const q of add) {
      lay(q);
      if (q.kind === 'keep') {
        const f = q.f(),
          r = q.d / 2 + 0.8;
        from = V(q.p.x + f.x * r, q.p.y + f.y * r);
      }
    }
    for (const q of gates) for (const t of q.tiles()) mark[t] = 0; // a gate's opening is free, even where a wall end touches it
    const shut = (t) => mark[t] === m || land[t] === G.MOAT || land[t] === G.RIVER || land[t] === G.ROCK || land[t] === G.SEA || land[t] === G.WALL;
    const s = this.tile(from),
      list = [s];
    if (gates.some((q) => q.tiles().includes(s))) return false;
    if (shut(s)) return false;
    mark[s] = m;
    for (let i = 0; i < list.length; i++) {
      if (list.length >= Defs.DOOR_ROOM) return true;
      for (const o of [1, -1, this.N, -this.N]) {
        const u = list[i] + o;
        if (u < 0 || u >= this.N * this.N || shut(u)) continue;
        mark[u] = m;
        list.push(u);
      }
    }
    return false;
  }

  // Wall q cut at these points (all on it). The parts keep its health, age and looks.
  _cut(q, at) {
    const u = unit(q.a, q.b),
      out = [];
    let from = q.a;
    for (const e of [...at].sort((x, y) => along(x, q.a, u) - along(y, q.a, u)).concat([q.b])) {
      if (same(from, e)) continue;
      out.push(this._part(q, from, e));
      from = e;
    }
    return out;
  }
  _part(q, a, b) {
    const n = q.copy();
    n.id = 0;
    n.a = a;
    n.b = b;
    return n.fit();
  }

  _plan_wall(cmd) {
    const { mat = 'stone', top = 'plain' } = cmd,
      h = this._wall_h(cmd.h ?? 2.6);
    if (!Defs.WALL[mat] || !Defs.TOP[top] || h < 0) return this._no('No such wall.');
    const a = this.snap(cmd.a, 'wall').p,
      b = this.snap(cmd.b, 'wall').p,
      L = dist(a, b);
    if (L < 1) return this._no('Drag a little further.');
    // find the corners: the line bends a little to meet towers and wall ends, and joins every wall it crosses
    const way = [a, b],
      cuts = new Map(),
      near = [];
    for (const q of this._around(Math.min(a.x, b.x) - 5, Math.min(a.y, b.y) - 5, Math.max(a.x, b.x) + 5, Math.max(a.y, b.y) + 5)) {
      if (q.dead || (q.kind !== 'wall' && q.kind !== 'gate' && q.kind !== 'tower')) continue;
      if (dist(closest(q.p, a, b), q.p) < q.radius() + 5) near.push(q);
    }
    for (let i = 0, guard = 0; i < way.length - 1;) {
      if (++guard > 160) return this._no('Too tangled here. Try a clearer line.');
      let add = null;
      for (const q of near) {
        const r = this._meet(way[i], way[i + 1], q, cuts);
        if (typeof r === 'string') return this._no(r);
        if (r) {
          add = r;
          break;
        }
      }
      if (!add) i++;
      else if (way.some((e) => same(e, add))) return this._no('Too tangled here. Try a clearer line.');
      else way.splice(i + 1, 0, add);
    }
    const gone = new Set(cuts.keys()),
      out = [];
    for (const [id, at] of cuts) out.push(...this._cut(this.pieces.get(id), at));
    const old = out.length; // parts of walls that stand already
    let bad = '';
    for (let k = 0; k < way.length - 1; k++) {
      const l = dist(way[k], way[k + 1]),
        n = Math.max(1, Math.round(l / Defs.WALL_LEN));
      let from = way[k];
      for (let m = 0; m < n; m++) {
        const to = m === n - 1 ? way[k + 1] : lerp(way[k], way[k + 1], (m + 1) / n),
          q = this._new();
        Object.assign(q, { kind: 'wall', mat, top, h, a: from, b: to, born: this.sieges });
        q.fit();
        q.angle = this._outward(q.p, unit(from, to));
        out.push(q);
        bad ||= this._fits(q, gone);
        from = to;
      }
    }
    if (bad) return { ...this._bad(bad, out, gone), pieces: out.slice(old) }; // the whole line that was drawn, as far as the mouse, and nothing else
    if (!this._door_ok(out, gone)) return this._bad(DOOR_WHY, out, gone);
    return this._yes(out, gone, this._price(out, gone));
  }

  // How the new stretch a-b meets an old piece: null = not at all or already joined, a point = bend through here, a string = refused.
  _meet(a, b, q, cuts) {
    if (q.kind === 'tower') return same(a, q.p) || same(b, q.p) || dist(closest(q.p, a, b), q.p) >= q.radius() - 0.1 ? null : q.p;
    const u = unit(a, b),
      v = unit(q.a, q.b);
    if (Math.abs(u.x * v.y - u.y * v.x) < 0.2) {
      const t0 = along(q.a, a, u),
        t1 = along(q.b, a, u),
        lo = Math.max(0, Math.min(t0, t1)),
        hi = Math.min(dist(a, b), Math.max(t0, t1));
      if (hi - lo > 0.3) {
        const m = V(a.x + (u.x * (lo + hi)) / 2, a.y + (u.y * (lo + hi)) / 2);
        if (dist(closest(m, q.a, q.b), m) < 0.9) return `There is already ${callIt(q)} here. Click it to change it.`;
      }
    }
    if (same(a, q.a) || same(a, q.b) || same(b, q.a) || same(b, q.b)) return null;
    // an old end close to the new line: go through it
    for (const e of [q.a, q.b]) if (dist(closest(e, a, b), e) < 0.75) return e;
    // a new end on the old wall: split the old one there
    for (const e of [a, b])
      if (dist(closest(e, q.a, q.b), e) < 0.02) {
        if (q.kind === 'gate') return 'There is a gate in the way.';
        if (!cuts.has(q.id)) cuts.set(q.id, []);
        if (!cuts.get(q.id).some((x) => same(x, e))) cuts.get(q.id).push(e);
        return null;
      }
    const x = cross(a, b, q.a, q.b);
    if (!x) return null;
    if (q.kind === 'gate') return 'There is a gate in the way.';
    for (const e of [q.a, q.b]) if (dist(x, e) < 1) return e;
    return x;
  }

  _plan_tower(cmd) {
    const { shape = 'round', roof = 'open', arm = 'archers' } = cmd,
      q = this._new(),
      s = this.snap(cmd.p, 'tower');
    Object.assign(q, {
      kind: 'tower',
      shape,
      roof,
      arm,
      h: this._tower_h(cmd.h ?? 6),
      top: 'battlements',
      born: this.sieges,
      p: s.p,
      angle: s.to ? s.angle : cmd.angle || 0,
    });
    let why = this._tower_rules(q);
    if (why) return this._no(why);
    q.fit();
    const gone = new Set(),
      out = [q];
    why = this._fits(q, gone);
    if (why) return this._bad(why, out, gone);
    const cut = [];
    for (const o of this.pieces.values()) {
      if (o.kind !== 'wall' || o.dead || gone.has(o.id) || same(o.a, q.p) || same(o.b, q.p) || dist(closest(q.p, o.a, o.b), q.p) > 0.02) continue;
      gone.add(o.id);
      out.push(...this._cut(o, [q.p]));
      cut.push(o);
    }
    this._remember(q, cut, out.slice(1));
    if (!this._door_ok(out, gone)) return this._bad(DOOR_WHY, out, gone);
    return this._yes(out, gone, q.value());
  }
  _tower_rules(q) {
    const t = Defs.TOWER[q.shape],
      arm = Defs.ARM[q.arm];
    if (!t || !arm || !Defs.ROOF[q.roof]) return 'No such tower.';
    if (q.h < 0) return 'Towers are 4, 6, 8 or 10 high.';
    if (q.h > t.h_max) return `A wide tower can be at most ${t.h_max} high.`;
    if (arm.heavy && !t.heavy) return 'A stone thrower needs a wide tower.';
    if (arm.open && q.roof !== 'open') return `${q.arm === 'thrower' ? 'A stone thrower' : 'A beacon'} needs an open roof.`;
    return '';
  }

  _plan_gate(cmd) {
    const style = cmd.style || 'plain',
      def = Defs.GATE[style];
    if (!def) return this._no('No such gate.');
    const s = this.snap(cmd.p, 'gate');
    if (!s.to) return this._no('A gate goes into a wall. Point at one.');
    const w0 = this.pieces.get(s.to),
      u = unit(w0.a, w0.b),
      need = def.w;
    // the straight run of wall around the point: {t0, t1, q}; marks are the joints on it
    const run = [{ t0: 0, t1: w0.w, q: w0 }],
      marks = [
        { t: 0, p: w0.a },
        { t: w0.w, p: w0.b },
      ];
    const keepLo = this._run_on(run, marks, w0, w0.a, u, -1),
      keepHi = this._run_on(run, marks, w0, w0.b, u, 1);
    run.sort((x, y) => x.t0 - y.t0);
    const lo = run[0].t0 + keepLo,
      hi = run.at(-1).t1 - keepHi;
    if (hi - lo < need - 0.02) return this._no(`The straight wall is too short here: a gate needs ${need} free tiles.`);
    let t = clamp(along(s.p, w0.a, u) - need / 2, lo, Math.max(lo, hi - need));
    for (const { t: m } of marks) {
      if (Math.abs(m - t) < 0.7 && m >= lo - 0.001 && m <= hi - need + 0.001) t = m;
      else if (Math.abs(m - t - need) < 0.7 && m - need >= lo - 0.001 && m <= hi + 0.001) t = m - need;
    }
    if (t - lo < 0.7) t = lo;
    else if (hi - need - t < 0.7) t = hi - need;
    const pt = (x) => marks.find((m) => Math.abs(m.t - x) < 0.03)?.p || V(w0.a.x + u.x * x, w0.a.y + u.y * x);
    const ga = pt(t),
      gb = pt(t + need),
      g = this._new();
    Object.assign(g, { kind: 'gate', sub: style, a: ga, b: gb, born: this.sieges, top: 'battlements', angle: w0.angle });
    g.fit();
    const gone = new Set(),
      out = [g];
    for (const r of run) {
      if (r.t1 <= t + 0.03 || r.t0 >= t + need - 0.03) continue;
      const q = r.q,
        fore = along(q.b, q.a, u) > 0,
        start = fore ? q.a : q.b,
        stop = fore ? q.b : q.a;
      gone.add(q.id);
      if (r.t0 < t && !same(start, ga)) out.push(this._part(q, start, ga));
      if (r.t1 > t + need && !same(stop, gb)) out.push(this._part(q, gb, stop));
    }
    this._remember(
      g,
      [...gone].map((id) => this.pieces.get(id)),
      out.slice(1),
    );
    const why = this._fits(g, gone);
    if (why) return this._bad(why, out, gone);
    if (!this._door_ok(out, gone)) return this._bad(DOOR_WHY, out, gone);
    return this._yes(out, gone, g.value());
  }

  // A gate or tower costs its own price; the wall it cuts stays yours and comes back when it is sold.
  _remember(q, walls, left) {
    q.was = walls.map((o) => ({
      a: o.a,
      b: o.b,
      mat: o.mat,
      h: o.h,
      top: o.top,
      look: { ...o.look },
      hold: o.hold,
      angle: o.angle,
      born: o.born,
      ...(o.level > 1 && { level: o.level }),
      share: o.share(),
    }));
    q.kept = Money.zero();
    for (const o of walls) Money.put(q.kept, o.value(), 1);
    for (const o of left) Money.put(q.kept, o.value(), -1);
  }
  // Puts back the walls q cut: whole again where the ends are still as they were left, else only the stretch q covered.
  _restore(q, gone, out) {
    const used = [],
      back = [];
    for (const o of q.was) {
      const u = unit(o.a, o.b),
        L = dist(o.a, o.b),
        ends = q.kind === 'gate' ? [q.a, q.b] : [q.p, q.p];
      ends.sort((x, y) => along(x, o.a, u) - along(y, o.a, u));
      const rest = (far, near) => {
        for (const w of this.pieces.values())
          if (
            w.kind === 'wall' &&
            !w.dead &&
            !gone.has(w.id) &&
            w.mat === o.mat &&
            w.h === o.h &&
            w.top === o.top &&
            w.born === o.born &&
            w.level === (o.level || 1) &&
            JSON.stringify(w.look) === JSON.stringify(o.look) &&
            ((same(w.a, far) && same(w.b, near)) || (same(w.b, far) && same(w.a, near)))
          )
            return w;
        return null;
      };
      const before = along(ends[0], o.a, u) > 0.03 ? rest(o.a, ends[0]) : null,
        after = along(ends[1], o.a, u) < L - 0.03 ? rest(o.b, ends[1]) : null;
      if (q.kind === 'tower' && !(before && after)) continue; // changed since: the two halves stay as they are
      const a = before || along(ends[0], o.a, u) <= 0.03 ? o.a : ends[0],
        b = after || along(ends[1], o.a, u) >= L - 0.03 ? o.b : ends[1],
        n = this._new();
      Object.assign(n, {
        kind: 'wall',
        level: o.level || 1,
        a,
        b,
        mat: o.mat,
        h: o.h,
        top: o.top,
        look: { ...o.look },
        hold: o.hold,
        angle: o.angle,
        born: o.born,
      });
      n.fit();
      n.hp = n.hp_max * Math.min(o.share * (q.kind === 'gate' ? q.share() : 1), before ? before.share() : 1, after ? after.share() : 1);
      for (const w of [before, after])
        if (w) {
          gone.add(w.id);
          used.push(w);
        }
      back.push(n);
    }
    out.push(...back);
    // at most a coin of rounding, when the wall could not be made whole
    const c = { ...(q.kept || Money.zero()) };
    for (const n of back) Money.put(c, n.value(), -1);
    for (const w of used) Money.put(c, w.value(), 1);
    return c;
  }
  // Follow the wall straight on from one end; returns how much must stay free there (a tower or a joint of three).
  _run_on(run, marks, w0, end, u, way) {
    for (;;) {
      let next = null,
        count = 0;
      for (const q of this.pieces.values()) {
        if (q.dead) continue;
        if (q.kind === 'tower' && dist(q.p, end) < q.radius()) return q.radius() + 0.05;
        if ((q.kind !== 'wall' && q.kind !== 'gate') || (!same(q.a, end) && !same(q.b, end))) continue;
        count++;
        if (q.kind !== 'wall' || run.some((r) => r.q === q)) continue;
        const d = unit(end, same(q.a, end) ? q.b : q.a);
        if (Math.abs(d.x * u.y - d.y * u.x) < 0.02 && (d.x * u.x + d.y * u.y) * way > 0) next = q;
      }
      if (count > 2) return 0.6;
      if (!next) return 0;
      const far = same(next.a, end) ? next.b : next.a,
        t0 = along(end, w0.a, u),
        t1 = along(far, w0.a, u);
      run.push({ t0: Math.min(t0, t1), t1: Math.max(t0, t1), q: next });
      marks.push({ t: t1, p: far });
      end = far;
    }
  }

  _plan_small(cmd) {
    const q = this._new();
    if (!(cmd.do === 'trap' ? Defs.TRAP : Defs.HOUSE)[cmd.kind]) return this._no('No such thing.');
    if (this.era_new && cmd.do === 'house' && !Defs.HOUSE[cmd.kind].wonder) q.era = this.era_new;
    Object.assign(q, { kind: cmd.do, sub: cmd.kind, p: this.snap(cmd.p, cmd.do).p, angle: cmd.angle || 0, born: this.sieges, mat: 'wood' });
    q.fit();
    const gone = new Set(),
      out = [q],
      why = this._fits(q, gone) || (cmd.kind === 'oil' && cmd.do === 'trap' ? this._oil_why(q) : '');
    if (why) return this._bad(why, out, gone);
    if (cmd.do === 'house' && !this._door_ok(out, gone)) return this._bad(DOOR_WHY, out, gone);
    return this._yes(out, gone, this._price(out, gone));
  }

  _oil_why(q) {
    // the kettle hangs by a gate, one for each
    const near = (k, ok, r) => {
        for (const o of this.pieces.values()) if (o.kind === k && !o.dead && ok(o) && dist(o.p, q.p) <= r) return true;
        return false;
      },
      R = Defs.TRAP.oil.gate;
    return !near('gate', () => true, R)
      ? `Boiling oil needs a gate within ${R} tiles.`
      : near('trap', (o) => o.sub === 'oil', R)
        ? 'One kettle for each gate is enough.'
        : '';
  }

  _plan_paint(cmd) {
    const g = cmd.g,
      from = cmd.from,
      to = cmd.to || from,
      r = clamp(cmd.r ?? 1, 0.3, 8),
      M = this.N + 1,
      h = this.hmap;
    if (g !== G.MARSH && g !== G.MOAT && g !== G.GRASS) return this._no('You can paint marsh, moat or grass.');
    const m = ++stamp,
      mid = lerp(from, to, 0.5),
      far = dist(from, to) / 2 + r + 2;
    for (const q of this.pieces.values()) if (dist(q.p, mid) < far + Math.hypot(q.w, q.d) / 2) for (const t of q.tiles()) mark[t] = m;
    const out = this._yes([], [], null),
      land = this.ground.slice(),
      fresh = this.fresh.slice(),
      c = Money.zero();
    let why = '';
    const lo = (a, b) => Math.max(0, Math.floor(Math.min(a, b) - r + this.HALF)),
      hi = (a, b) => Math.min(this.N - 1, Math.floor(Math.max(a, b) + r + this.HALF));
    const paint = (x) => Defs.PAINT[x === G.MARSH ? 'marsh' : 'moat'].cost;
    for (let j = lo(from.y, to.y); j <= hi(from.y, to.y); j++)
      for (let i = lo(from.x, to.x); i <= hi(from.x, to.x); i++) {
        const p = V(i - this.HALF + 0.5, j - this.HALF + 0.5);
        if (dist(closest(p, from, to), p) > r) continue;
        const t = j * this.N + i,
          was = land[t],
          now = g === G.GRASS ? this.base[t] : g;
        if (was === now) continue;
        if (was === G.RIVER || was === G.ROCK || was === G.BRIDGE || was >= G.SEA) {
          why = `You cannot dig in ${G_NAME[was]}.`;
          continue;
        }
        if (g !== G.GRASS) {
          if (mark[t] === m) {
            why = 'Something stands there.';
            continue;
          }
          if (Math.max(Math.abs(p.x), Math.abs(p.y)) > this.HALF - EDGE) {
            why = 'Too close to the edge of the land.';
            continue;
          }
          const o = j * M + i;
          if (Math.abs(h[o] - h[o + M + 1]) > 0.6 || Math.abs(h[o + 1] - h[o + M]) > 0.6) {
            why = 'Water would run off this slope.';
            continue;
          }
          Money.put(c, paint(g), 1);
        }
        if ((was === G.MARSH || was === G.MOAT) && was !== this.base[t]) Money.put(c, paint(was), -(this.fresh[t] ? 1 : Defs.OLD_REFUND));
        land[t] = now;
        fresh[t] = g === G.GRASS ? 0 : 1;
        out.tiles.push(t);
      }
    if (!out.tiles.length) return this._no(why || 'Nothing to change here.');
    out.cost = Money.whole(c);
    if (g === G.MOAT && dist(closest(this.door(), from, to), this.door()) < 14 + r && !this._door_ok([], new Set(), land)) {
      out.ok = false;
      out.why = DOOR_WHY;
      return out;
    }
    out.ground = land;
    out.fresh = fresh;
    return out;
  }

  _ids(cmd) {
    return [...new Set(cmd.ids || [cmd.id])].filter((id) => this.pieces.has(id));
  }

  _plan_change(cmd) {
    const ids = this._ids(cmd),
      out = [],
      gone = new Set(ids),
      c = Money.zero();
    if (!ids.length) return this._no('Choose a piece first.');
    for (const id of ids) {
      const old = this.pieces.get(id);
      if (old.dead) return this._no('It has fallen. Mend it first.');
      const q = old.copy();
      let why = this._set(q, cmd.set || {});
      if (why) return this._no(why);
      q.fit();
      if (q.shape !== old.shape || q.d > old.d) {
        const rubble = new Set();
        why = this._fits(q, rubble);
        for (const x of rubble) gone.add(x);
        // and against the others changed in the same order
        if (!why && q.kind === 'tower') {
          const o = out.find((x) => (x.kind === 'tower' || x.kind === 'gate') && q.hits(x));
          if (o) why = `Too close to ${callIt(o)}.`;
        }
      }
      if (why) return this._bad(why, [q], []);
      const v0 = old.value(),
        v1 = q.value(),
        rate = this._rate(old);
      for (const k of RES) {
        const dv = v1[k] - v0[k];
        c[k] += dv > 0 ? dv : dv * rate;
      }
      out.push(q);
    }
    if (!this._door_ok(out, gone)) return this._bad(DOOR_WHY, out, gone);
    return this._yes(out, gone, Money.whole(c));
  }
  _set(q, set) {
    for (const k in set) {
      const v = set[k];
      switch (k) {
        case 'hold':
          q.hold = !!v;
          break;
        case 'look':
          for (const key in v) {
            if (!Defs.LOOK_KEYS[key]) return 'No such look.';
            if (!v[key]) delete q.look[key];
            else if (!Defs.LOOKS[Defs.LOOK_KEYS[key]][v[key]]) return 'No such look.';
            else q.look[key] = v[key];
          }
          break;
        case 'h':
          if (q.kind !== 'wall' && q.kind !== 'tower') return 'Its height cannot be changed.';
          q.h = q.kind === 'wall' ? this._wall_h(v) : this._tower_h(v);
          if (q.h < 0) return 'It cannot be that high.';
          break;
        case 'mat':
          if (q.kind !== 'wall' || !Defs.WALL[v]) return 'Only walls can be wood or stone.';
          q.mat = v;
          break;
        case 'top':
          if (q.kind !== 'wall' || !Defs.TOP[v]) return 'Only walls have that.';
          q.top = v;
          break;
        case 'roof':
        case 'arm':
        case 'shape':
          if (q.kind !== 'tower') return 'Only towers have that.';
          q[k] = v;
          break;
        case 'angle':
          if (q.kind !== 'tower' && q.kind !== 'trap') return 'It cannot be turned.';
          q.angle = v;
          break;
        case 'style':
        case 'sub':
          if ((q.kind === 'gate' && Defs.GATE[v]) || (q.kind === 'keep' && Defs.KEEP.styles[v])) q.sub = v;
          else return 'It has no such style.';
          break;
        default:
          return 'That cannot be changed.';
      }
    }
    return q.kind === 'tower' ? this._tower_rules(q) : '';
  }

  _plan_sell(cmd) {
    const ids = this._ids(cmd);
    if (!ids.length) return this._no('Choose a piece first.');
    if (ids.includes(this._keep)) return this._no('The keep is not for sale.');
    let over = 0;
    for (const id of ids) {
      const q = this.pieces.get(id);
      if (q.kind === 'house' && !q.dead) over += Defs.HOUSE[q.sub].room;
    }
    if (over && this.soldiers() > this.room() - over) return this._no('Your soldiers sleep there. Send some home first.');
    const gone = new Set(ids),
      out = [],
      c = Money.zero(),
      sold = ids.map((id) => this.pieces.get(id));
    for (const q of sold) {
      const rate = this._rate(q);
      Money.put(c, q.value(), -rate * this.thrift(q));
      if (q.dead || !q.was.length) continue;
      if (q.kind === 'gate' && sold.some((o) => o.kind === 'wall' && World.shares(o, q))) {
        // the whole stretch goes, so the wall under the gate is sold too
        Money.put(c, q.kept, -(rate === 1 && q.was.every((o) => o.born === this.sieges) ? 1 : Math.min(rate, Defs.OLD_REFUND)));
        continue;
      }
      const odd = this._restore(q, gone, out);
      if (rate === 1) Money.put(c, odd, -1);
    }
    if (out.length && !this._door_ok(out, gone)) return this._bad(DOOR_WHY, out, gone);
    return this._yes(out, gone, Money.whole(c));
  }

  _plan_hire(cmd) {
    const { kind, n = 1 } = cmd,
      had = this.garrison[kind];
    if (had === undefined) return this._no('Nobody like that to hire.');
    if (!n) return this._no('Choose how many.');
    if (n > 0 && this.soldiers() + n > this.room()) return this._no(`No room: you have beds for ${this.room()}. Build barracks or a bigger keep.`);
    if (had + n < 0) return this._no('You do not have that many.');
    const c = Money.zero();
    Money.put(c, Defs.UNIT[kind].cost, n > 0 ? n : -Math.min(-n, this.hired[kind])); // full price back, only for those hired since the siege
    const r = this._yes([], [], Money.whole(c));
    r.garrison = { ...this.garrison, [kind]: had + n };
    r.hired = { ...this.hired, [kind]: Math.max(0, this.hired[kind] + n) };
    return r;
  }

  mend_cost(q) {
    let m = Defs.MEND_RATE * (1 - q.share());
    for (const o of this._mine())
      if (o.sub === 'yard' && !o.dead) {
        m *= 1 - Defs.HOUSE.yard.mend;
        break;
      }
    return Money.whole(Money.put(Money.zero(), q.value(), m));
  }
  // Mends what the money allows, the most needed first; digs the moat out again where it was filled.
  _plan_mend(cmd) {
    const only = cmd.id || cmd.ids ? this._ids(cmd) : null,
      rank = { keep: 0, gate: 1, tower: 2, wall: 3, trap: 4, house: 5 };
    const hurt = [...this._mine()]
      .filter((q) => !q.sound() && (!only || only.includes(q.id)))
      .sort((x, y) => rank[x.kind] - rank[y.kind] || x.id - y.id);
    const c = Money.zero(),
      gone = new Set(),
      out = [],
      land = this.ground.slice(),
      dug = [];
    const pay = (m) => {
      if (!this.free) for (const k of RES) if (m[k] > 0 && c[k] + m[k] > this.bag[k]) return false;
      for (const k of RES) c[k] += m[k];
      return true;
    };
    for (const q of hurt) {
      if (!pay(this.mend_cost(q))) continue;
      const n = q.copy();
      n.dead = false;
      n.hp = n.hp_max;
      gone.add(q.id);
      out.push(n);
    }
    let filled = 0;
    const m = ++stamp;
    if (!only) {
      for (const q of this.pieces.values()) for (const t of q.tiles()) mark[t] = m;
      for (let t = 0; t < this.N * this.N; t++)
        if (land[t] === G.FILLED && this._ours(t)) {
          filled++;
          if (mark[t] === m) {
            land[t] = this.base[t];
            dug.push(t);
          } // you have built on it: it stays dry
          else if (pay(Defs.REDIG)) {
            land[t] = G.MOAT;
            dug.push(t);
          }
        }
    }
    if (!hurt.length && !filled) return this._no('Nothing needs mending.');
    if (!out.length && !dug.length) return this._no('Not enough to mend anything.');
    const r = this._yes(out, gone, c);
    r.tiles = dug;
    if (dug.length) {
      r.ground = land;
      r.fresh = this.fresh;
    }
    if (out.length < hurt.length || dug.length < filled) r.why = `Enough to mend ${out.length + dug.length} of ${hurt.length + filled}.`;
    return r;
  }

  _plan_keep(cmd) {
    const old = this.keep(),
      q = old.copy();
    q.stage = cmd.stage ?? old.stage;
    q.sub = cmd.style || old.sub;
    if (!Defs.KEEP.stages[q.stage - 1] || !Defs.KEEP.styles[q.sub]) return this._no('No such keep.');
    if (q.stage === old.stage && q.sub === old.sub) return this._no('That is the keep you have.');
    if (q.stage < old.stage) return this._no('The keep only grows. Undo takes it back.');
    q.fit();
    const gone = new Set([old.id]),
      out = [q];
    if (q.stage !== old.stage) {
      const why = this._fits(q, gone);
      if (why) return this._bad(why, out, gone);
      if (!this._door_ok(out, gone)) return this._bad(DOOR_WHY, out, gone);
    }
    const c = q.value(),
      v = old.value();
    for (const k of RES) c[k] -= v[k];
    return this._yes(out, gone, c);
  }

  _plan_look(cmd) {
    for (const k in cmd.set) if (!Defs.LOOK_KEYS[k] || !Defs.LOOKS[Defs.LOOK_KEYS[k]][cmd.set[k]]) return this._no('No such look.');
    const r = this._yes([], [], Money.zero());
    r.look = { ...this.look, ...cmd.set };
    return r;
  }

  // ---------------------------------------------------------------- saving: plain data that survives JSON

  toDict() {
    return {
      v: 4,
      seed: this.seed,
      ground: runs(this.ground),
      fresh: runs(this.fresh),
      trees: this.trees.flatMap((q) => [q.x, q.y]),
      bag: { ...this.bag },
      free: this.free,
      garrison: { ...this.garrison },
      hired: { ...this.hired },
      look: { ...this.look },
      sieges: this.sieges,
      next: this._next,
      keep: this._keep,
      pieces: [...this.pieces.values()].map((q) => q.toDict()),
    };
  }
  static fromDict(d) {
    if (d.n && d.n !== N) return World.Land.fromDict(d); // land.js sets World.Land
    const w = new World(d.seed, true);
    w.ground = unruns(d.ground, N * N);
    w.fresh = unruns(d.fresh, N * N);
    w.trees = [];
    for (let i = 0; i < d.trees.length; i += 2) w.trees.push(V(d.trees[i], d.trees[i + 1]));
    w.bag = { ...d.bag };
    w.garrison = { ...d.garrison };
    w.hired = { ...d.hired };
    w.look = { ...w.look, ...d.look };
    w.free = d.free;
    w.sieges = d.sieges;
    w._next = d.next;
    w._keep = d.keep;
    for (const x of d.pieces) w.pieces.set(x.id, Piece.fromDict(x));
    return w;
  }
}
function runs(a) {
  const out = [];
  for (let i = 0; i < a.length;) {
    let j = i;
    while (j < a.length && a[j] === a[i]) j++;
    out.push(a[i], j - i);
    i = j;
  }
  return out;
}
function unruns(r, n) {
  const a = new Uint8Array(n);
  let o = 0;
  for (let i = 0; i < r.length; i += 2) {
    a.fill(r[i], o, o + r[i + 1]);
    o += r[i + 1];
  }
  return a;
}
export { equalBytes, runs, unruns, makeNoise, smooth, mark };
export const next_stamp = () => ++stamp;
