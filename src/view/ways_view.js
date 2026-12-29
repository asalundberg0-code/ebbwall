// The ways of the land as one sees them: paved roads, highways, rails with their trains, bridges, tunnels, dykes, and the ones still being built. What there is comes from c.ways (sim/ways.js).
// class WaysView: new WaysView(scene) · draw(c, stage, dt, hide) once a picture, before the march: armies that go by train are drawn as a train and added to `hide` · clear()
//   show(line, ok)   the line of a way that may be ordered, [{x, y}...] or null; ok = false draws it red. later(orders) puts it on the ground (stage.drawOrders)
//   stat             numbers for the tests
// A plain road is painted into the ground by land.js, like the roads the land began with; only its bridges come from here.
// A way is cut into parts of PART tiles. Far away a part has a coarse shape; near by it is made again in fine slices, one slice in a picture. What nobody can see is not made.
import * as THREE from 'three';
import { mat } from './gl.js';
import { spent } from './budget.js';
import { fog } from './seen.js';
import { line, dyke, mouth, TRAIN } from './kits/routes.js';
import { KIT as STREET } from './kits/city_bits.js';
import { person, pile, part, M, bx, rod } from './models.js';
import { G } from '../sim/world.js';
import { WAYS, runs, on_train } from '../sim/ways.js';

const PART = 32,
  SLICE = 8,
  NEAR = 62, // tiles from the eye to a part that is drawn finely
  FAR = 520,
  GAP = 6,
  RISE = 0.2, // steeper than this a rail goes through the hill (sim/ways.js)
  V = (x, y) => ({ x, y }),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  mix = (a, b, t) => a + (b - a) * t,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// what each kind is made of
const LOOK = {
  paved: { kind: 'paved', bridge: 'stoneBridge' },
  road: { bridge: 'stoneBridge' },
  highway: { kind: 'highway', width: 3.3, bridge: 'stoneBridge' },
  rail: { kind: 'railway', bridge: 'ironBridge' },
  maglev: { kind: 'maglev', bridge: 'maglev' },
  bridge: { bridge: 'steelBridge' },
  dyke: { kind: 'dyke' },
};
const TOP = { railway: 0.2, ironBridge: 0.2, maglev: 1.56 }; // from the ground, or the deck, to where the wheels stand

// ---------------------------------------------------------------- the line, with round bends
function rounded(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1],
      b = pts[i],
      c = pts[i + 1],
      la = dist(a, b),
      lc = dist(b, c);
    if (la < 0.01 || lc < 0.01) continue;
    const bend = 1 - ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / la / lc;
    if (bend < 0.004) {
      out.push(b);
      continue;
    }
    // not farther from the corner than the tiles it was laid on
    const d = Math.min(3.2, la * 0.45, lc * 0.45),
      p = V(mix(b.x, a.x, d / la), mix(b.y, a.y, d / la)),
      q = V(mix(b.x, c.x, d / lc), mix(b.y, c.y, d / lc)),
      n = bend > 0.3 ? 5 : 3;
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        u = 1 - t;
      out.push(V(u * u * p.x + 2 * u * t * b.x + t * t * q.x, u * u * p.y + 2 * u * t * b.y + t * t * q.y));
    }
  }
  out.push(pts.at(-1));
  return out;
}
class Track {
  constructor(pts) {
    this.p = rounded(pts);
    this.s = [0];
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + dist(this.p[i - 1], this.p[i]));
    this.len = this.s.at(-1);
  }
  at(s, o = {}) {
    const { p, s: S } = this;
    let a = 0,
      b = S.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      S[m] <= s ? (a = m) : (b = m);
    }
    const l = S[b] - S[a] || 1,
      t = clamp((s - S[a]) / l, 0, 1);
    o.x = mix(p[a].x, p[b].x, t);
    o.y = mix(p[a].y, p[b].y, t);
    o.fx = (p[b].x - p[a].x) / l;
    o.fy = (p[b].y - p[a].y) / l;
    return o;
  }
  cut(a, b) {
    const out = [this.at(a)];
    for (let i = 0; i < this.s.length; i++) if (this.s[i] > a + 0.02 && this.s[i] < b - 0.02) out.push(this.p[i]);
    out.push(this.at(b));
    return out;
  }
  near(q) {
    let best = 0,
      bd = Infinity;
    for (let i = 1; i < this.p.length; i++) {
      const a = this.p[i - 1],
        b = this.p[i],
        l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1,
        t = clamp(((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / l2, 0, 1),
        d = Math.hypot(a.x + (b.x - a.x) * t - q.x, a.y + (b.y - a.y) * t - q.y);
      if (d < bd) {
        bd = d;
        best = mix(this.s[i - 1], this.s[i], t);
      }
    }
    return best;
  }
}
// stretches [from, to] where test(s) holds, those less than `join` apart made one, those shorter than `least` left out
function stretches(len, test, join, least) {
  const out = [];
  for (let s = 0; s <= len; s += 0.5)
    if (test(s)) {
      const l = out.at(-1);
      if (l && s - l[1] <= join) l[1] = s;
      else out.push([s, s]);
    }
  return out.filter((l) => l[1] - l[0] >= least);
}

const RANK = { paved: 1, highway: 2, rail: 1 };
// ---------------------------------------------------------------- one way
class Way {
  constructor(V_, w) {
    const c = V_.c,
      L = c.land,
      made = L._made || L.base,
      rail = !!WAYS[w.kind].train,
      T = (this.T = new Track(w.pts)),
      g = (s) => made[L.tile(T.at(s))],
      wet = (s) => {
        const k = g(s);
        return k === G.RIVER || k === G.SEA || (k === G.BRIDGE && w.kind !== 'road' && w.kind !== 'paved');
      };
    this.pts = w.pts;
    this.parts = new Map();
    this.sites = [];
    this.hid = [];
    const h = (x, y) => L.height(V(x, y)),
      hard = (s) => {
        const p = T.at(s);
        if (g(s) === G.ROCK) return true;
        const dx = (h(p.x + 2.5, p.y) - h(p.x - 2.5, p.y)) / 5,
          dy = (h(p.x, p.y + 2.5) - h(p.x, p.y - 2.5)) / 5;
        return Math.hypot(dx, dy) > RISE;
      };
    this.wet = [];
    this.dark = [];
    if (w.kind === 'bridge') this.wet = [[0, T.len]];
    else if (w.kind !== 'dyke') {
      const span = c.ways.filter((x) => x.kind === 'bridge' && x.pts);
      for (const [a, b] of stretches(T.len, wet, 3, 0)) {
        // it stands on the banks, not in the water
        let p = a,
          q = b;
        while (p > 0 && a - p < 5 && h(T.at(p).x, T.at(p).y) < 0.08) p -= 0.5;
        while (q < T.len && q - b < 5 && h(T.at(q).x, T.at(q).y) < 0.08) q += 0.5;
        const m = T.at((a + b) / 2);
        // over a strait it goes along on the bridge that is there
        const on = b - a > 8 && span.find((x) => dist(m, V_.track(x).at(V_.track(x).near(m))) < 4);
        const last = this.wet.at(-1);
        if (last && p <= last[1] + 1) last[1] = Math.min(T.len, q + 0.6);
        else this.wet.push([Math.max(0, p - 0.6), Math.min(T.len, q + 0.6), on ? 1 : 0]);
      }
      if (rail)
        this.dark = stretches(T.len, hard, 5, 4).filter(([a, b]) => !this.wet.some((x) => x[0] < b + 1 && x[1] > a - 1) && a > 3 && b < T.len - 3);
    }
  }
  // The height of the road over a bridge: from bank to bank, a little higher in the middle.
  deck(V_, [a, b]) {
    const p = this.T.at(a),
      q = this.T.at(b),
      l = b - a,
      y0 = Math.max(V_.h(p.x, p.y), 0) + 0.06,
      y1 = Math.max(V_.h(q.x, q.y), 0) + 0.06,
      up = Math.min(1.3, l * 0.035);
    return (s) => {
      const t = clamp((s - a) / l, 0, 1);
      return mix(y0, y1, t) + 4 * t * (1 - t) * up;
    };
  }
  // The height of a rail or a highway over the ground: no jolts, and level across. It never lies under the ground.
  grade(V_, half) {
    const n = Math.ceil(this.T.len) + 1,
      q = {},
      top = new Float32Array(n),
      out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.T.at(i, q);
      top[i] = Math.max(V_.h(q.x, q.y), V_.h(q.x - q.fy * half, q.y + q.fx * half), V_.h(q.x + q.fy * half, q.y - q.fx * half));
    }
    for (let i = 0; i < n; i++) {
      let s = 0,
        k = 0;
      for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 4); j++) {
        const f = 5 - Math.abs(i - j);
        s += top[j] * f;
        k += f;
      }
      out[i] = Math.max(top[i], s / k);
    }
    return (s) => {
      const x = clamp(s, 0, n - 1.001),
        i = Math.floor(x);
      return mix(out[i], out[i + 1], x - i);
    };
  }
  // the same, worked out once for this ground
  level(V_, kind) {
    const half = kind === 'highway' ? 1.7 : 0.85,
      key = kind + V_.ground;
    if (this.lk !== key) {
      this.lk = key;
      this.lv = this.grade(V_, half);
    }
    return this.lv;
  }
  // What should stand now: [key, sort, look, from, to, stretch]
  want(w) {
    const k = this.T.len / (w.len || this.T.len),
      done = w.p * this.T.len,
      out = [],
      cuts = [[0, done, w.kind], ...w.gaps.map((g) => [Math.max(0, (g.s - GAP / 2) * k), Math.min(done, (g.s + GAP / 2) * k), ''])];
    if (w.up?.p > 0) cuts.splice(1, 0, [0, w.up.p * this.T.len, w.up.kind]);
    // from one place where something changes to the next
    const at = new Set([0, done]);
    for (const [a, b] of [...cuts, ...this.wet, ...this.dark, ...this.hid]) for (const s of [a, b]) if (s > 0 && s < done) at.add(s);
    const S = [...at].sort((a, b) => a - b);
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1],
        b = S[i],
        m = (a + b) / 2;
      if (b - a < 0.05) continue;
      let kind = '';
      for (const [p, q, x] of cuts) if (m >= p && m <= q) kind = x;
      if (!kind) {
        if (w.kind !== 'road') out.push([`gap ${a.toFixed(1)}`, 'gap', w.kind, a, b]);
        continue;
      }
      if (this.hid.some((x) => m > x[0] && m < x[1])) continue;
      const wet = this.wet.find((x) => m > x[0] && m < x[1]);
      if (wet) {
        if (!wet[2]) out.push([`${kind} over ${a.toFixed(1)} ${b.toFixed(1)}${wet.bare ? ' bare' : ''}`, 'over', kind, a, b, wet]);
        continue;
      }
      if (this.dark.some((x) => m > x[0] && m < x[1])) continue;
      if (!LOOK[kind].kind) continue;
      // cut at fixed places, so that only the last part changes while they build
      for (let p = a; p < b - 0.05;) {
        const q = Math.min(b, (Math.floor(p / PART + 1e-6) + 1) * PART);
        if (q - p > 0.05) out.push([`${kind} ${p.toFixed(1)} ${q.toFixed(1)}`, 'line', kind, p, q]);
        p = q;
      }
    }
    for (const [a, b] of this.dark)
      for (const [s, turn] of [
        [a, 1],
        [b, 0],
      ])
        if (s < done) out.push([`mouth ${s} ${w.kind}`, 'mouth', w.kind, s, s, turn]);
    return out;
  }
}

// ---------------------------------------------------------------- all of them
const uploaded = function () {
  this.array = null;
};
// a man of stone and iron, in one piece
const worker = () => {
  const o = person('stonecutter'),
    L = [o.body.clone(), o.leg.clone().translate(-o.legX, 0.19, 0.03), o.leg.clone().translate(o.legX, 0.19, -0.03)];
  if (o.arm) L.push(o.arm.clone().rotateX(-0.9).translate(0.115, 0.42, 0));
  if (o.hand) L.push(o.hand.clone().rotateX(-0.7).translate(-0.115, 0.42, 0));
  return M(L);
};
export class WaysView {
  constructor(scene) {
    this.scene = scene;
    this.mat = mat({});
    this.ways = new Map(); // id -> Way
    this.tracks = new WeakMap();
    this.cars = new Map(); // 'model colour' -> { near, far, pool, n }
    this.todo = [];
    this.line = null;
    this.stat = { parts: 0, shown: 0, fine: 0, trains: 0, cars: 0, worst: 0 };
  }
  clear() {
    for (const o of this.ways.values()) for (const p of o.parts.values()) this.drop(p);
    this.ways.clear();
    for (const o of this.cars.values()) {
      for (const m of o.pool) this.scene.remove(m);
      o.near.dispose();
      o.far.dispose();
    }
    this.cars.clear();
    this.todo = [];
    this.c = this.line = null;
    this.ground = this.lat = this.tn = undefined; // another save has other ground at the same revision
  }
  track(w) {
    let t = this.tracks.get(w.pts);
    if (!t) this.tracks.set(w.pts, (t = new Track(w.pts)));
    return t;
  }
  // the ground as it is drawn (land.js): its points lie half a tile apart
  h(x, z) {
    const L = this.land,
      H = this.c.land.N / 2,
      u = (x + H) * 2,
      v = (z + H) * 2,
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      y = (i, j) => {
        const k = j * 8192 + i;
        let r = this.lat.get(k);
        if (r === undefined) this.lat.set(k, (r = L.y(i, j)));
        return r;
      };
    return mix(mix(y(i, j), y(i + 1, j), a), mix(y(i, j + 1), y(i + 1, j + 1), a), b);
  }
  drop(p) {
    for (const q of p.old || []) this.drop(q); // the shapes it was still standing in for
    p.old = null;
    for (const m of [p.far, ...(p.near || [])])
      if (m) {
        this.scene.remove(m);
        m.geometry.dispose();
      }
    p.far = null;
    p.near = null;
  }
  mesh(g, cast) {
    for (const k in g.attributes) g.attributes[k].onUpload(uploaded);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.mat);
    m.matrixAutoUpdate = false;
    m.cast = cast;
    m.visible = false;
    this.scene.add(m);
    return m;
  }
  look_of(owner) {
    const P = this.c.land.places,
      seat = owner === 'you' ? P.get('home') : P.get(owner);
    return { c1: 'navy', c2: 'gold', ...(seat?.look || {}), roof: 'slate', timber: 'oak' };
  }
  // the shape of a part between a and b, coarse or fine
  build(o, p, a, b, far) {
    const [, sort, kind, , , extra] = p.w,
      T = o.T,
      K = LOOK[kind],
      h = (x, z) => this.h(x, z),
      pts = T.cut(a, b).map((q) => [q.x, q.y]),
      pick = (r) => {
        r[far ? 'geo' : 'far'].dispose();
        return r[far ? 'far' : 'geo'];
      };
    this.lat ??= new Map();
    if (this.lat.size > 60000) this.lat.clear();
    if (sort === 'mouth') {
      const q = T.at(a),
        up = kind === 'maglev' ? 2.4 : 1.9,
        g = pick(mouth(up));
      // it looks out of the hill
      return g.rotateY(Math.atan2(extra ? -q.fx : q.fx, extra ? -q.fy : q.fy)).translate(q.x, this.h(q.x, q.y) - 0.05, q.y);
    }
    if (sort === 'gap') return this.broken(o, kind, a, b, far);
    if (kind === 'dyke') return pick(dyke(pts, h));
    const opts = { look: this.stone, ...(far && { lift: kind === 'maglev' ? 1.52 : 0.2 }) };
    if (sort === 'line') {
      if (kind === 'paved') return pick(line(K.kind, pts, h, opts));
      const up = o.level(this, kind),
        lift = opts.lift ?? (kind === 'maglev' ? 1.52 : kind === 'rail' ? 0.1 : 0.06);
      return pick(line(K.kind, pts, h, { ...opts, lift, width: K.width, deck: (s) => up(a + s), skirt: 0.8 }));
    }
    const y = o.deck(this, extra),
      deck = (s) => y(a + s),
      bed = (x, z) => Math.min(h(x, z), -0.42),
      long = extra[1] - extra[0],
      one = { ...opts, lift: K.bridge === 'maglev' ? 1.52 : 0.05, deck, bare: extra.bare };
    if (K.bridge === 'stoneBridge' && kind === 'highway') {
      const under = pick(line('stoneBridge', pts, bed, { ...one, width: 3.75, lift: 0 }));
      return M([under, pick(line('highway', pts, bed, { ...one, width: K.width, lift: far ? 0.12 : 0.06 }))]);
    }
    if (K.bridge === 'steelBridge' && long > 14) one.towers = [a - extra[0], long];
    return pick(line(K.bridge, pts, bed, one));
  }
  // six tiles torn up: stones, bent rails, planks
  broken(o, kind, a, b, far) {
    const L = [],
      train = !!WAYS[kind].train,
      n = far ? 6 : 26;
    for (let i = 0; i < n; i++) {
      const q = o.T.at(mix(a, b, (i + 0.5) / n)),
        r = ((i * 7919 + Math.round(a) * 31) % 97) / 97,
        u = (r - 0.5) * 2.4,
        x = q.x - q.fy * u,
        z = q.y + q.fx * u,
        y = this.h(x, z);
      if (train && i % 4 === 1) L.push(rod([x, y + 0.05, z], [x + (r - 0.3) * 1.5, y + 0.2 + r * 0.9, z + (0.6 - r) * 1.5], 0.08, '#6f7478|9'));
      else if (train && i % 4 === 3) L.push(bx(1, 0.1, 0.2, '#5a4632|1', x, y + 0.02, z, r * 6));
      else L.push(bx(0.2 + r * 0.5, 0.12 + r * 0.3, 0.3 + r * 0.2, i % 3 ? '#8c877c|4' : '#5d574f|4', x, y - 0.06, z, r * 9));
    }
    return M(L);
  }
  // ----- what must be there, compared with what is there; called when c.ways says something else -----
  sync() {
    const c = this.c,
      seen = new Set();
    for (const w of c.ways) {
      if (!w.pts) continue;
      seen.add(w.id);
      const o = this.ways.get(w.id);
      if (!o || o.pts !== w.pts) {
        if (o) for (const p of o.parts.values()) this.drop(p);
        this.ways.set(w.id, new Way(this, w));
      }
    }
    for (const [id, o] of this.ways)
      if (!seen.has(id)) {
        for (const p of o.parts.values()) this.drop(p);
        this.ways.delete(id);
      }
    for (const w of c.ways) {
      if (!w.pts) continue;
      const o = this.ways.get(w.id);
      const key = [this.shared(o, w), this.crossed(o), w.kind, w.p, w.up?.kind, w.up?.p, w.gaps.map((g) => g.s)].join();
      if (o.key === key) continue;
      o.key = key;
      const now = new Map(o.want(w).map((x) => [x[0], x])),
        old = [];
      for (const [k, p] of o.parts)
        if (!now.has(k)) {
          o.parts.delete(k);
          old.push(p);
        }
      for (const [k, x] of now) {
        if (o.parts.has(k)) continue;
        const q = o.T.at((x[3] + x[4]) / 2),
          p = { w: x, x: q.x, y: q.y, r: (x[4] - x[3]) / 2 + 2, far: null, near: null, old: null };
        o.parts.set(k, p);
      }
      // the old shape stays until the new one is made
      for (const p of old) {
        const heir = [...o.parts.values()].find((q) => !q.far && q.w[3] < p.w[4] && q.w[4] > p.w[3]);
        if (heir && p.far) (heir.old ||= []).push(p);
        else this.drop(p);
      }
    }
    let n = 0;
    for (const o of this.ways.values()) n += o.parts.size;
    this.stat.parts = n;
  }
  // Two bridges over the same water: both without walls, so that one can go across the other.
  crossed(o) {
    for (const x of o.wet) {
      const m = o.T.at((x[0] + x[1]) / 2);
      x.bare = false;
      for (const q of this.ways.values())
        for (const y of q === o ? [] : q.wet) {
          const n = q.T.at((y[0] + y[1]) / 2);
          if (dist(m, n) > (x[1] - x[0] + y[1] - y[0]) / 2 + 3) continue;
          for (let s = x[0]; s <= x[1] && !x.bare; s += 1) for (let t = y[0]; t <= y[1] && !x.bare; t += 1) x.bare = dist(o.T.at(s), q.T.at(t)) < 2.6;
        }
    }
    return o.wet.map((x) => +x.bare).join('');
  }
  // Ways that share one line: the better one lies on top and the other is not drawn there, nor are its cars. Points of the better ones in squares of two tiles.
  shared(o, w) {
    const R = RANK[w.kind];
    o.hid = [];
    if (!R) return '';
    const over = this.c.ways.filter(
      (x) =>
        x !== w && x.pts && x.p > 0 && !!WAYS[x.kind].train === !!WAYS[w.kind].train && (RANK[x.kind] > R || (RANK[x.kind] === R && x.id < w.id)),
    );
    const key = over.map((x) => `${x.id}${x.kind}${Math.floor(x.p * 20)}`).join() + w.kind;
    if (o.hidKey === key) return ((o.hid = o.hid0), key);
    o.hidKey = key;
    const at = new Map(),
      cell = (x, y) => Math.floor(x / 2) * 8192 + Math.floor(y / 2);
    for (const x of over) {
      const T = this.track(x),
        r = WAYS[x.kind].train ? 0.7 : x.kind === 'highway' ? 1.9 : 1;
      for (let s = 0, e = (Math.floor(x.p * 20) / 20) * T.len; s <= e; s += 0.5) {
        const q = T.at(s),
          k = cell(q.x, q.y);
        at.has(k) ? at.get(k).push(q.x, q.y, r) : at.set(k, [q.x, q.y, r]);
      }
    }
    const q = {},
      hid = (s) => {
        o.T.at(s, q);
        for (let i = -1; i < 2; i++)
          for (let j = -1; j < 2; j++) {
            const l = at.get(cell(q.x + i * 2, q.y + j * 2));
            if (l) for (let n = 0; n < l.length; n += 3) if (Math.hypot(l[n] - q.x, l[n + 1] - q.y) < l[n + 2]) return true;
          }
        return false;
      };
    o.hid = o.hid0 = at.size ? stretches(o.T.len, hid, 4, 5) : [];
    return key;
  }
  sum() {
    let s = this.c.ways.length * 7;
    for (const w of this.c.ways) {
      // which kind it is and will be, and where it is broken, not only how many letters and breaks
      for (let j = 0; j < 2; j++) {
        const t = j ? w.up?.kind || '' : w.kind;
        for (let i = 0; i < t.length; i++) s = (s * 31 + t.charCodeAt(i)) % 1e12;
      }
      for (let i = 0; i < w.gaps.length; i++) s = (s * 31 + Math.round(w.gaps[i].s * 100)) % 1e12;
      s = (s * 31 + w.id * 7 + w.p * 1e5 + (w.up ? 1 + w.up.p * 1e5 : 0) + w.gaps.length * 13 + w.kind.length + (w.pts ? 1 : 0)) % 1e12;
    }
    return s;
  }
  draw(c, stage, dt, hide) {
    if (!c.full || !c.ways) {
      if (this.c) this.clear();
      return;
    }
    if (this.c !== c) {
      this.clear();
      this.c = c;
      this.is = NaN;
    }
    this.land = stage.land;
    if (this.ground !== c.land.ground_rev) {
      this.ground = c.land.ground_rev;
      this.lat = new Map();
    }
    this.stone ??= {};
    const is = this.sum();
    if (is !== this.is) {
      this.is = is;
      this.sync();
    }
    this.parts(stage);
    this.running(stage, dt, hide);
    this.crews(stage);
    this.end();
  }
  parts(stage) {
    const f = stage.cam.focus,
      d = stage.cam.dist,
      e = stage.cam.camera.position,
      all = stage.warmth ? 1 : 0,
      see = Math.min(FAR, 90 + d * 2.4);
    let work = null,
      wd = Infinity,
      shown = 0,
      fine = 0;
    for (const o of this.ways.values())
      for (const p of o.parts.values()) {
        const far = Math.max(0, dist(p, f) - p.r),
          eye = Math.max(0, Math.hypot(p.x - e.x, p.y - e.z, e.y) - p.r),
          dark = fog.dark?.(p.x, p.y),
          close = eye < NEAR && !dark;
        if (far > see * 1.5 && p.far) this.drop(p);
        if (far < see && !dark && !p.far && far < wd) ((wd = far), (work = [o, p, 0]));
        if (close && p.far && !(p.near?.ready ?? false) && 200 + far < wd) ((wd = 200 + far), (work = [o, p, 1]));
        if (!close && p.near && eye > NEAR * 1.3) {
          for (const m of p.near) (this.scene.remove(m), m.geometry.dispose());
          p.near = null;
        }
        const n = !!p.near?.ready;
        if (p.far) {
          p.far.visible = !n && !dark;
          if (p.far.visible) shown++;
        }
        if (p.near) for (const m of p.near) m.visible = n && !dark;
        if (n) fine++;
      }
    this.stat.shown = shown;
    this.stat.fine = fine;
    this.stat.waits = !!work;
    if (!work || (spent() > 7 && !all && (this.late = (this.late || 0) + 1) < 6)) return;
    this.late = 0;
    const [o, p, near] = work,
      t = performance.now(),
      [, sort, , a, b] = p.w;
    if (!near) {
      p.far = this.mesh(this.build(o, p, a, b, true), sort === 'over' || sort === 'mouth' ? 1 : 0);
      for (const q of p.old || []) this.drop(q);
      p.old = null;
      p.far.visible = true;
    } else {
      p.near ||= [];
      const whole = sort !== 'line',
        s = a + p.near.length * SLICE,
        e1 = whole ? b : Math.min(b, s + SLICE);
      p.near.push(this.mesh(this.build(o, p, whole ? a : s, e1, false), 1));
      if (e1 >= b - 0.06) p.near.ready = true;
    }
    this.stat.worst = Math.max(this.stat.worst, performance.now() - t);
  }

  // ----- things that move: every model is one shape in as many meshes as are in sight -----
  car(id, owner, make) {
    const k = id + ' ' + owner;
    let o = this.cars.get(k);
    if (!o) {
      const r = make(this.look_of(owner));
      this.cars.set(k, (o = { near: r.body, far: r.far, pool: [], n: 0 }));
      for (const p of r.parts || []) p.geo.dispose();
    }
    return o;
  }
  put(o, x, y, z, yaw, pitch, far) {
    let m = o.pool[o.n];
    if (!m) {
      o.pool.push((m = new THREE.Mesh(o.near, this.mat)));
      m.rotation.order = 'YXZ';
      m.cast = 2;
      this.scene.add(m);
    }
    o.n++;
    m.geometry = far ? o.far : o.near;
    m.position.set(x, y, z);
    m.rotation.set(-pitch, yaw, 0);
    m.visible = true;
  }
  end() {
    for (const o of this.cars.values()) {
      for (let i = o.n; i < o.pool.length; i++) o.pool[i].visible = false;
      o.n = 0;
    }
  }
  // where the wheels stand, s tiles along a rail; null inside a hill
  rail(o, kind, s, q) {
    if (o.dark.some((x) => s > x[0] && s < x[1])) return null;
    o.T.at(s, q);
    const wet = o.wet.find((x) => s > x[0] && s < x[1]);
    q.h = (wet ? o.deck(this, wet)(s) + 0.05 : o.level(this, kind)(s) + 0.1) + (kind === 'maglev' ? 1.5 : 0.09);
    return q;
  }
  // one train whose nose is at s; way = 1 or -1 along the line
  train(o, w, owner, s, way, n, eye, stage, go) {
    const age = this.c.age_of(owner),
      M_ = w.kind === 'maglev' ? ['nose', 'pod'] : age >= 5 ? ['diesel', 'express'] : ['engine', 'coach'],
      long = w.kind === 'maglev' ? 2.1 : 2.02,
      q = (this.q1 ??= {}),
      r = (this.q2 ??= {});
    for (let i = 0; i < n; i++) {
      const at = s - way * (0.95 + i * long);
      if (at < 0.8 || at > o.T.len - 0.8 || !this.rail(o, w.kind, at + way * 0.7, q)) continue;
      const x = q.x,
        y = q.y,
        h = q.h;
      if (!this.rail(o, w.kind, at - way * 0.7, r)) continue;
      const mx = (x + r.x) / 2,
        my = (y + r.y) / 2;
      if (fog.dark?.(mx, my)) continue;
      const back = w.kind === 'maglev' && i === n - 1 ? -1 : 1,
        id = i === 0 || back < 0 ? M_[0] : age < 5 && i > n - 3 && w.kind === 'rail' ? 'wagon' : M_[1],
        car = this.car(id, owner, (l) => TRAIN[id].make({}, l));
      this.put(
        car,
        mx,
        (h + r.h) / 2,
        my,
        Math.atan2((x - r.x) * back, (y - r.y) * back),
        Math.atan2((h - r.h) * back, 1.4),
        Math.hypot(mx - eye.x, my - eye.z, eye.y) > 70,
      );
      if (id === 'engine' && go && Math.hypot(mx - eye.x, my - eye.z) < 130)
        for (let k = 0; k < 6; k++) {
          const a = (stage.t * 0.55 + k / 6) % 1;
          stage.flames.put(
            mx - q.fx * way * (a * 3.4 - 0.6),
            h + 1.35 + a * 1.5,
            my - q.fy * way * (a * 3.4 - 0.6),
            0.22 + a * 0.75,
            2,
            (k * 0.37) % 1,
            0.72,
            0.7,
            0.68,
            0.5 * (1 - a),
          );
        }
    }
    this.stat.trains++;
  }
  running(stage, dt, hide) {
    const c = this.c,
      eye = stage.cam.camera.position,
      f = stage.cam.focus,
      see = Math.min(320, 70 + stage.cam.dist * 1.5);
    this.stat.trains = this.stat.cars = 0;
    // time of the game, smooth between two steps; it stands still when the clock does
    const t = c.t ?? c.n / 20;
    if (this.tn === undefined || Math.abs(t - this.tn) > 2) this.tn = t;
    this.tn += (t - this.tn) * Math.min(1, dt * 12);
    const now = this.tn;
    // armies that ride
    for (const a of c.armies.values()) {
      if (a.sea || a.fight || !a.path?.length || !on_train(c, a)) continue;
      const s = stage.march.arms?.get(a.id),
        p = s && Math.hypot(s.x - a.p.x, s.y - a.p.y) < 14 ? s : a.p;
      if (dist(p, f) > see || (c.fog && fog.dark?.(p.x, p.y))) continue;
      const w = this.under(a);
      if (!w) continue;
      const o = this.ways.get(w.id),
        at = o.T.near(p),
        to = o.T.near(a.path[0]),
        way = to >= at ? 1 : -1;
      hide?.add(a.id);
      let men = 0;
      for (const k in a.units) men += a.units[k];
      this.train(o, w, a.owner, clamp(at + way, 0, o.T.len), way, clamp(2 + Math.ceil(men / 20), 3, 8), eye, stage, true);
    }
    for (const w of c.ways) {
      const o = this.ways.get(w.id);
      if (!o || w.p < 1) continue;
      const W = WAYS[w.kind],
        by = runs(c, w);
      if (W.train) {
        if (!by) continue;
        // there and back, with a rest at both stations
        const v = w.kind === 'maglev' ? 9 : 5,
          rest = 7,
          long = o.T.len - 1.2,
          each = Math.max(1, Math.round(o.T.len / 170)),
          turn = 2 * (long / v + rest);
        for (let i = 0; i < each; i++) {
          let u = (now + (o.lag ?? w.id * 17.3) + (turn * i) / each) % turn;
          const way = u < turn / 2 ? 1 : -1;
          if (way < 0) u -= turn / 2;
          const n = o.T.len < 26 ? 3 : 5,
            run = clamp(u * v, 0, long - n * 2.05),
            nose = way > 0 ? run + n * 2.05 + 0.6 : o.T.len - 0.6 - n * 2.05 - run,
            p = o.T.at(clamp(nose, 0, o.T.len), (this.q0 ??= {}));
          if (dist(p, f) < see) this.train(o, w, by, nose, way, n, eye, stage, u * v < long - n * 2.05);
        }
      } else if ((w.kind === 'highway' || (w.kind === 'paved' && c.age_of(w.owner) >= 5)) && !w.gaps.length && stage.cam.dist < 110)
        this.traffic(o, w, now, eye, f);
    }
  }
  // The first train: it leaves the first station in this moment. ride_of = where the eye goes with it: just before the engine, so that the words below do not cover it, and the side one sees it from (ui/moments.js)
  depart(id) {
    const o = this.ways.get(id);
    if (o) o.lag = -(this.tn ?? this.c?.t ?? 0) - 1.2;
  }
  ride_of(id) {
    const o = this.ways.get(id),
      w = this.c?.ways.find((x) => x.id === id);
    if (!o || !w) return null;
    const n = o.T.len < 26 ? 3 : 5,
      s = clamp((this.tn + (o.lag ?? 0)) * 5 + n + 4, 0, o.T.len),
      q = o.T.at(s, {});
    return { x: q.x, y: q.y, dist: 19, yaw: Math.atan2(q.fx, q.fy) + 0.95, sure: true };
  }
  // the rail an army stands on
  under(a) {
    const l = this.c.land._ways?.on.get(this.c.land.tile(a.p));
    return l?.map((x) => x[0]).find((w) => WAYS[w.kind].train && this.ways.has(w.id) && runs(this.c, w) === a.owner);
  }
  traffic(o, w, now, eye, f) {
    const near = o.T.near(f);
    if (dist(o.T.at(near, (this.q0 ??= {})), f) > 90) return;
    const every = w.kind === 'highway' ? 13 : 24,
      v = w.kind === 'highway' ? 5 : 2.6,
      q = (this.q1 ??= {}),
      r = (this.q2 ??= {}),
      n = Math.floor(o.T.len / every);
    for (const way of [1, -1])
      for (let i = 0; i < n && this.stat.cars < 36; i++) {
        const s0 = (i * every + ((i * 5.7 + w.id) % 6) + now * v) % o.T.len,
          s = way > 0 ? s0 : o.T.len - s0;
        if (Math.abs(s - near) > 75 || s < 1 || s > o.T.len - 1 || o.hid.some((x) => s > x[0] && s < x[1])) continue;
        const u = way * (w.kind === 'highway' ? 0.86 : 0.45);
        this.spot(o, s + 0.35 * way, u, q, w.kind === 'highway');
        this.spot(o, s - 0.35 * way, u, r, w.kind === 'highway');
        const id = 'parkedCar',
          car = this.car(id + (i % 4), w.owner, (l) => STREET[id].make({ n: i }, { ...l, c1: ['navy', 'crimson', 'white', 'teal'][i % 4] }));
        this.put(
          car,
          (q.x + r.x) / 2,
          (q.h + r.h) / 2,
          (q.y + r.y) / 2,
          Math.atan2(q.x - r.x, q.y - r.y),
          0,
          Math.hypot(q.x - eye.x, q.y - eye.z, eye.y) > 45,
        );
        this.stat.cars++;
      }
  }
  spot(o, s, u, q, fast) {
    o.T.at(s, q);
    q.x -= q.fy * u;
    q.y += q.fx * u;
    const wet = o.wet.find((x) => s > x[0] && s < x[1]);
    q.h = (wet ? o.deck(this, wet)(s) : fast ? o.level(this, 'highway')(s) : this.h(q.x, q.y)) + 0.09;
    return q;
  }
  // where they are at work: stakes with a rope ahead, a heap of stones, three men
  crews(stage) {
    const c = this.c,
      f = stage.cam.focus;
    if (stage.cam.dist > 95) return;
    for (const w of c.ways) {
      const o = this.ways.get(w.id),
        p = w.p < 1 ? w.p : w.up?.p;
      if (!o || p === undefined || p === null || w.stop) continue;
      const s = Math.min(o.T.len - 0.5, p * o.T.len + 0.8),
        q = o.T.at(s, {});
      if (dist(q, f) > 80 || fog.dark?.(q.x, q.y)) continue;
      const wet = o.wet.some((x) => s > x[0] && s < x[1]),
        stake = this.car('stake', '', () => ({
          body: M([bx(0.07, 0.62, 0.07, '#c79a63|1'), bx(0.16, 0.12, 0.02, '#c23a2a|6', 0.08, 0.46, 0)]),
          far: bx(0.07, 0.62, 0.07, '#c79a63|1'),
        })),
        heap = this.car('heap', '', () => ({ body: pile('stone', 3).clone(), far: bx(0.8, 0.4, 0.8, '#a2a6a3|4') })),
        man = this.car('man', '', () => ({
          body: worker(),
          far: part(new THREE.BoxGeometry(0.2, 0.6, 0.2), '#7a5a3c|6', [0, 0.3, 0]),
        }));
      const at = (s, u, car, yaw, bow = 0) => {
        const r = o.T.at(clamp(s, 0, o.T.len), {}),
          x = r.x - r.fy * u,
          y = r.y + r.fx * u,
          hy = this.h(x, y);
        if (hy > -0.35) this.put(car, x, hy, y, yaw + Math.atan2(r.fx, r.fy), -bow, false);
      };
      if (w.p < 1) for (let i = 1; i < 6; i++) if (s + i * 2.2 < o.T.len) for (const u of [-1.05, 1.05]) at(s + i * 2.2, u, stake, 0);
      if (wet) continue;
      at(s - 0.6, 2.1, heap, 0.4);
      for (let i = 0; i < 3; i++) at(s + 0.25 + (i % 2) * 0.5, (i - 1) * 0.8, man, 2.6 + i * 0.5, 0.35 + 0.3 * Math.sin(this.tn * 5 + i * 2.1));
    }
  }

  // ----- the line of a way that may be ordered -----
  show(pts, ok = true) {
    if (this.line?.pts === pts && this.line?.ok === ok) return;
    this.line = pts?.length > 1 ? { pts, ok, T: new Track(pts) } : null;
  }
  later(flat, stage) {
    const L = this.line;
    if (!L || !this.c || !this.land) return;
    const d = clamp(stage.cam.dist / 45, 1, 6),
      step = Math.max(1.5 * d, L.T.len / 340),
      col = L.ok ? [0.35, 1, 0.45] : [1, 0.28, 0.16],
      q = {};
    this.lat ??= new Map();
    for (let s = step / 2, i = 0; s < L.T.len; s += step, i++) {
      L.T.at(s, q);
      flat.put(q.x, Math.max(this.h(q.x, q.y), -0.35) + 0.05, q.y, 0.5 * d, ...col, 0.95, 1, i, Math.atan2(q.fx, q.fy), 0.42);
    }
    for (const p of [L.pts[0], L.pts.at(-1)]) flat.put(p.x, Math.max(this.h(p.x, p.y), -0.35) + 0.05, p.y, 1.2 * d, ...col, 0.95, 2);
  }
}
