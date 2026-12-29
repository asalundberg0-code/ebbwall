// One thing standing on the land. Directions: forward f() = where it looks (walls and gates: away from the keep), side() = along w.
// Shape and place never change on a living object: World swaps in a changed copy, so tiles() can be kept.
import { N, HALF, WORTH } from './leaf.js';
import { Defs } from './defs.js';
import { ERA } from './eras.js';

export { N, HALF };
export const V = (x, y) => ({ x, y });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const same = (a, b) => dist(a, b) < 0.03;
export const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function unit(a, b) {
  const l = dist(a, b) || 1;
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
}
export function closest(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    l = dx * dx + dy * dy;
  return l < 1e-12 ? a : lerp(a, b, clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l, 0, 1));
}
const put = (v, c, m) => {
  v.stone += (c.stone || 0) * m;
  v.wood += (c.wood || 0) * m;
  v.gold += (c.gold || 0) * m;
  return v;
};
// 1 to 7: the age a wall, tower or gate was built in, as Defs.FORT counts. The heart of an old town stays what it was.
export const fort_age = (q) => (q.keep_old ? 1 : (q.era || 0) + 1);
const whole = (v) => ({ stone: Math.ceil(v.stone - 0.001) + 0, wood: Math.ceil(v.wood - 0.001) + 0, gold: Math.ceil(v.gold - 0.001) + 0 });
export const Money = { zero: () => ({ stone: 0, wood: 0, gold: 0 }), put, whole };

export class Piece {
  id = 0;
  kind = ''; // "wall" "tower" "gate" "keep" "trap" "house"
  sub = ''; // gate style, trap kind, house kind, keep style
  stage = 0; // keep only, 1 to 3
  a = V(0, 0);
  b = V(0, 0);
  p = V(0, 0);
  angle = 0;
  w = 1; // along side()
  d = 1; // along f()
  h = 0; // walkway or roof floor above the ground
  mat = 'stone';
  shape = '';
  top = '';
  roof = '';
  arm = '';
  hp = 1;
  hp_max = 1;
  hold = false;
  look = {}; // only what differs from World.look
  open = false;
  raised = false;
  dead = false;
  born = 0; // World.sieges when it was built
  was = []; // gates and towers: the walls they cut, to put back when sold
  kept = null; // what those walls were worth, less what is left of them
  place = ''; // the campaign: id of the place it belongs to
  level = 1;
  era = 0; // full game: the age it looks like, 0 to 6
  keep_old = false; // stays as it is when the houses round it grow modern
  lot = 0; // the campaign's buildings: how far grown, and which of the looks
  n = N; // size of the land it stands on
  _tiles = null;

  f() {
    return V(Math.sin(this.angle), Math.cos(this.angle));
  }
  side() {
    return V(Math.cos(this.angle), -Math.sin(this.angle));
  }
  is_round() {
    return this.kind === 'tower' && (this.shape === 'round' || this.shape === 'eight');
  }
  radius() {
    return Math.max(this.w, this.d) / 2;
  }
  blocks() {
    return this.kind !== 'trap' && !(this.kind === 'house' && Defs.HOUSE[this.sub].flat);
  }
  sound() {
    return !this.dead && this.hp >= this.hp_max - 0.01;
  }
  share() {
    return this.dead ? 0 : clamp(this.hp / Math.max(this.hp_max, 0.001), 0, 1);
  }

  // Size and full health from the tables; keeps the share of health it had.
  fit() {
    const s = this.share();
    let m = 1,
      t;
    switch (this.kind) {
      case 'wall':
        t = Defs.WALL[this.mat];
        this.p = lerp(this.a, this.b, 0.5);
        this.w = dist(this.a, this.b);
        this.d = t.d;
        m = (this.mat === 'stone' ? Defs.FORT[fort_age(this)].wall : t.hp) * this.w * Math.sqrt(this.h / 2.6);
        break;
      case 'tower':
        t = Defs.TOWER[this.shape];
        this.w = this.d = t.w;
        m = t.hp * (0.6 + this.h * 0.1) * Defs.FORT[fort_age(this)].tower;
        break;
      case 'gate':
        t = Defs.GATE[this.sub];
        this.p = lerp(this.a, this.b, 0.5);
        this.w = dist(this.a, this.b);
        this.d = t.d;
        this.h = t.h;
        m = t.hp * Defs.FORT[fort_age(this)].gate;
        break;
      case 'keep':
        t = Defs.KEEP.stages[this.stage - 1];
        this.w = this.d = t.w;
        this.h = t.h;
        m = t.hp;
        break;
      case 'trap':
        t = Defs.TRAP[this.sub];
        this.w = t.w;
        this.d = t.d || t.w;
        m = t.hp;
        break;
      case 'house':
        t = Defs.HOUSE[this.sub];
        this.w = t.w;
        this.d = t.d;
        this.h = t.h;
        m = t.hp * (0.5 + this.level * 0.5);
        break;
    }
    if (WORTH.is_fort(this)) m *= WORTH.firmness(this);
    this.hp_max = m;
    this.hp = m * s;
    this._tiles = null;
    return this;
  }

  // What it is worth in stone, wood and gold (whole numbers).
  value() {
    const v = Money.zero();
    switch (this.kind) {
      case 'wall': {
        let hm = 1;
        for (const k in Defs.WALL_H) if (Math.abs(Defs.WALL_H[k].h - this.h) < 0.01) hm = Defs.WALL_H[k].mul;
        put(v, Defs.WALL[this.mat].cost, this.w * hm);
        put(v, Defs.TOP[this.top].cost, this.w);
        break;
      }
      case 'tower':
        put(v, Defs.TOWER[this.shape].cost, 0.5 + this.h / 8);
        put(v, Defs.ROOF[this.roof].cost, 1);
        put(v, Defs.ARM[this.arm].cost, 1);
        break;
      case 'gate':
        put(v, Defs.GATE[this.sub].cost, 1);
        break;
      case 'keep':
        put(v, Defs.KEEP.stages[this.stage - 1].cost, 1);
        break;
      case 'trap':
        put(v, Defs.TRAP[this.sub].cost, 1);
        break;
      case 'house': {
        const X = Defs.HOUSE[this.sub],
          m = X.wonder ? (this.level - 1) / 8 : 0;
        put(v, X.cost, 1 - m);
        if (m) put(v, X.whole, m);
        break;
      }
    }
    if (this.era) {
      // the price of a building that came with a later age is already that of its age (ages.js)
      const from = this.kind === 'house' ? Math.min(this.era, (Defs.HOUSE[this.sub].age || 1) - 1) : 0;
      v.stone *= ERA.mat[this.era] / ERA.mat[from];
      v.wood *= ERA.mat[this.era] / ERA.mat[from];
      v.gold *= ERA.cost[this.era] / ERA.cost[from];
    }
    if (this.level > 1) v.stone += WORTH.spent(this);
    return whole(v);
  }

  copy() {
    const q = Object.assign(new Piece(), this);
    q.look = { ...this.look };
    if (this.job) q.job = [...this.job];
    return q;
  }

  // Changes when anything that is drawn changes (not health). A string.
  sig() {
    const q = this;
    return (
      [
        q.kind,
        q.sub,
        q.stage,
        q.a.x,
        q.a.y,
        q.b.x,
        q.b.y,
        q.p.x,
        q.p.y,
        q.angle,
        q.w,
        q.d,
        q.h,
        q.mat,
        q.shape,
        q.top,
        q.roof,
        q.arm,
        q.hold,
        q.open,
        q.raised,
        q.dead,
        JSON.stringify(q.look),
        q.level,
        q.lot,
      ].join('|') +
      (q.path || '') +
      (q.era ? '|era' + q.era : '') +
      (q.job ? '|work' : '')
    );
  }

  // Tiles it stands on. Walls and gates: every tile their line touches, so a ring never leaks.
  tiles() {
    if (this._tiles) return this._tiles;
    const N = this.n,
      HALF = N / 2,
      out = [],
      { p, w, d } = this,
      s = this.side(),
      g = this.f();
    const line = this.kind === 'wall' || this.kind === 'gate',
      wall = this.kind === 'wall',
      ring = this.is_round();
    const ex = (Math.abs(s.x) * w + Math.abs(g.x) * d) / 2 + 0.6,
      ey = (Math.abs(s.y) * w + Math.abs(g.y) * d) / 2 + 0.6;
    const x0 = Math.max(0, Math.floor(p.x - ex + HALF)),
      x1 = Math.min(N - 1, Math.floor(p.x + ex + HALF));
    const y0 = Math.max(0, Math.floor(p.y - ey + HALF)),
      y1 = Math.min(N - 1, Math.floor(p.y + ey + HALF));
    const hw = w / 2,
      hd = d / 2,
      r2 = hw * hw;
    const ks = 0.5 * (Math.abs(s.x) + Math.abs(s.y)); // half a tile seen along either axis of the piece
    const bx = Math.abs(s.x) * hw + 0.52,
      by = Math.abs(s.y) * hw + 0.52;
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const cx = i - HALF + 0.5 - p.x,
          cy = j - HALF + 0.5 - p.y;
        const u = Math.abs(cx * s.x + cy * s.y),
          v = Math.abs(cx * g.x + cy * g.y);
        let inside = ring ? cx * cx + cy * cy < r2 : !wall && u < hw && v < hd;
        if (line && !inside) inside = v < ks + 0.03 && u < hw + ks && Math.abs(cx) < bx && Math.abs(cy) < by;
        if (inside) out.push(j * N + i);
      }
    if (!out.length) out.push(clamp(Math.floor(p.y + HALF), 0, N - 1) * N + clamp(Math.floor(p.x + HALF), 0, N - 1));
    return (this._tiles = Int32Array.from(out));
  }

  // Distance from a point to the footprint (0 inside).
  dist(q) {
    const x = q.x - this.p.x,
      y = q.y - this.p.y;
    if (this.is_round()) return Math.max(0, Math.hypot(x, y) - this.w / 2);
    const s = this.side(),
      g = this.f();
    return Math.hypot(Math.max(0, Math.abs(x * s.x + y * s.y) - this.w / 2), Math.max(0, Math.abs(x * g.x + y * g.y) - this.d / 2));
  }

  // Do two footprints overlap by more than a touch?
  hits(o, slack = 0.05) {
    if (this.is_round() && o.is_round()) return dist(this.p, o.p) < (this.w + o.w) / 2 - slack;
    if (this.is_round()) return o.dist(this.p) < this.w / 2 - slack;
    if (o.is_round()) return this.dist(o.p) < o.w / 2 - slack;
    const cx = o.p.x - this.p.x,
      cy = o.p.y - this.p.y,
      s1 = this.side(),
      f1 = this.f(),
      s2 = o.side(),
      f2 = o.f();
    const on = (a, b) => Math.abs(a.x * b.x + a.y * b.y);
    for (const ax of [s1, f1, s2, f2]) {
      const r = (on(ax, s1) * this.w + on(ax, f1) * this.d + on(ax, s2) * o.w + on(ax, f2) * o.d) / 2;
      if (Math.abs(cx * ax.x + cy * ax.y) > r - slack) return false;
    }
    return true;
  }

  toDict() {
    const q = this;
    const more = q.place || q.level !== 1 || q.lot ? { place: q.place, level: q.level, lot: q.lot } : null;
    return {
      id: q.id,
      kind: q.kind,
      sub: q.sub,
      stage: q.stage,
      a: [q.a.x, q.a.y],
      b: [q.b.x, q.b.y],
      p: [q.p.x, q.p.y],
      angle: q.angle,
      h: q.h,
      mat: q.mat,
      shape: q.shape,
      top: q.top,
      roof: q.roof,
      arm: q.arm,
      hp: q.hp,
      hold: q.hold,
      look: { ...q.look },
      open: q.open,
      raised: q.raised,
      dead: q.dead,
      born: q.born,
      was: q.was.map((o) => ({ ...o, a: { ...o.a }, b: { ...o.b }, look: { ...o.look } })),
      kept: q.kept && { ...q.kept },
      ...more,
      ...(q.path && { path: q.path }),
      ...(q.job && { job: [...q.job] }),
    };
  }
  static fromDict(x, n = N) {
    const q = Object.assign(new Piece(), x);
    q.n = n;
    q.a = V(...x.a);
    q.b = V(...x.b);
    q.p = V(...x.p);
    q.look = { ...x.look };
    q.was = x.was || [];
    q.kept = x.kept || null;
    q.fit();
    q.hp = x.hp;
    return q;
  }
}

export const LADDER_BLAST = 0.05; // a ladder on men's shoulders is thin: a stone or shell that bursts beside it hurts the men and seldom breaks it. A bolt or fire still does
