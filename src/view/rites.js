// The people with a name, walking in the city, and what the city does together: a funeral through the streets, a wedding, a feast at long tables, a birth, a coming of age, a new ruler.
// class Rites: new Rites(scene, people) · draw(campaign, dt, {fight}) · clear() · spots() the named people one can see · whereis(id) · scene_of(rite) where the eye should be
//   play({kind:'greet',...}, seconds) a scene that is not in the campaign · on(name, p) is called for: feast bell wedding funeral birth crowning age greet
import * as THREE from 'three';
import { U, lamps } from './gl.js';
import { part, rod, lathe, bx, cy, M, bloom, bush, lampPost } from './models.js';
import { Props, Puffs, ownerLook, tint } from './fx.js';
import { Soldiers } from './soldiers.js';
import { Crowd } from './march.js';
import { Statues } from './statue.js';
import { Trophies } from './trophies_view.js';
import { age, alive, JOBS } from '../sim/people.js';
import { seat, seat_id } from '../sim/seat.js';
const PI = Math.PI,
  FAR = 65535,
  CAP = 150,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  frac = (x) => x - Math.floor(x),
  hash = (a, b = 0) => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453),
  num = (s) => {
    let n = 7;
    for (const c of String(s)) n = (n * 31 + c.charCodeAt(0)) % 99991;
    return n;
  },
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  D8 = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ],
  rnd = Math.random;
const FINE = ['#8c2f2a', '#2f5a4a', '#3c4f7c', '#a8772c', '#6b3c62', '#2e6470', '#7d4a26', '#5a6a2c', '#94483a', '#4c4668'].map((c) => tint(c)),
  DARK = ['#2c2a2e', '#38302c', '#2a3138', '#3b3236'].map((c) => tint(c)),
  GAY = ['#a63a2c', '#c08a2c', '#3d6f58', '#46679a', '#8d4f79', '#b9653a', '#e0d3b4'].map((c) => tint(c));
const W = '#8a5a34|1',
  LINEN = '#efe5cc|6';
const bier = () => {
  const a = [rod([-0.25, 0, -0.98], [-0.25, 0, 0.98], 0.05, W, 6), rod([0.25, 0, -0.98], [0.25, 0, 0.98], 0.05, W, 6)];
  for (let i = 0; i < 4; i++) a.push(bx(0.54, 0.03, 0.1, W, 0, 0.01, -0.5 + i * 0.33));
  a.push(bx(0.36, 0.2, 1.24, '#6d4527|1', 0, 0.04, 0), bx(0.3, 0.05, 1.16, '#7a4e2c|1', 0, 0.24, 0));
  return M(a);
};
const pall = () => {
  const a = [bx(0.4, 0.022, 0.86, '#ffffff|6', 0, 0.285, 0)];
  for (const x of [-1, 1]) a.push(part(new THREE.BoxGeometry(0.022, 0.2, 0.86), '#ffffff|6', [x * 0.205, 0.19, 0], [0, 0, x * 0.1]));
  return M(a);
};
const band = () => {
  const a = [bx(0.41, 0.026, 0.12, '#ffffff|6', 0, 0.286, 0), bx(0.1, 0.026, 0.87, '#ffffff|6', 0, 0.287, 0)];
  for (const x of [-1, 1]) a.push(part(new THREE.BoxGeometry(0.026, 0.2, 0.12), '#ffffff|6', [x * 0.207, 0.19, 0], [0, 0, x * 0.1]));
  return M(a);
};
const flowers = () => {
  const a = [];
  for (let i = 0; i < 7; i++) {
    const b = bloom(i % 5).clone();
    b.translate(Math.sin(i * 2.4) * 0.16, 0.0, (i - 3) * 0.17);
    a.push(b);
  }
  return M(a);
};
const table = () => {
  const a = [bx(0.86, 0.05, 3.3, '#a97a48|1', 0, 0.46, 0), bx(0.3, 0.045, 3.32, LINEN, 0, 0.475, 0)];
  for (const z of [-1.3, 0, 1.3]) for (const s of [-1, 1]) a.push(rod([s * 0.34, 0, z], [-s * 0.22, 0.46, z], 0.05, W));
  for (const s of [-1, 1]) {
    a.push(bx(0.24, 0.04, 3.1, W, s * 0.78, 0.235, 0));
    for (const z of [-1.2, 1.2]) a.push(bx(0.2, 0.235, 0.06, W, s * 0.78, 0, z));
  }
  for (let i = 0; i < 10; i++) {
    const z = -1.48 + i * 0.33,
      s = i % 2 ? 1 : -1;
    a.push(cy(0.1, 0.075, 0.022, 10, '#c9ad7c|1', s * 0.27, 0.515, z));
    if (i % 3 === 0) a.push(part(new THREE.SphereGeometry(0.075, 8, 6), '#c98a42|0', [s * 0.27, 0.56, z], [0, 0, 0], [1.3, 0.8, 1]));
    else if (i % 3 === 1)
      a.push(
        part(new THREE.SphereGeometry(0.04, 7, 5), '#c23a26|0', [s * 0.27, 0.56, z]),
        part(new THREE.SphereGeometry(0.04, 7, 5), '#7f9a3a|0', [s * 0.22, 0.56, z + 0.05]),
      );
    else a.push(part(new THREE.SphereGeometry(0.07, 8, 6), '#8f4e28|0', [s * 0.27, 0.555, z], [0, 0, 0], [1.5, 0.7, 0.9]));
    a.push(cy(0.032, 0.028, 0.075, 8, '#8f9aa0|9', -s * 0.3, 0.515, z + 0.04));
  }
  for (const z of [-0.95, 0, 0.95]) a.push(cy(0.05, 0.06, 0.02, 8, '#d9a441|9', 0, 0.52, z), cy(0.02, 0.02, 0.16, 7, '#fff3d2|0', 0, 0.53, z));
  a.push(
    cy(0.1, 0.12, 0.22, 10, '#a8683a|0', 0.02, 0.52, 0.5),
    part(
      lathe(
        [
          [0.0, 0],
          [0.15, 0.02],
          [0.17, 0.07],
          [0.0, 0.085],
        ],
        12,
      ),
      '#b9793a|0',
      [0, 0.52, -0.48],
    ),
  );
  return M(a);
};
const cask = () =>
  M([
    part(
      lathe(
        [
          [0.0, -0.3],
          [0.19, -0.3],
          [0.25, 0],
          [0.19, 0.3],
          [0.0, 0.3],
        ],
        12,
      ).rotateX(PI / 2),
      W,
      [0, 0.42, 0],
    ),
    bx(0.5, 0.18, 0.12, W, 0, 0, -0.18),
    bx(0.5, 0.18, 0.12, W, 0, 0, 0.18),
  ]);
const arch = () => {
  const a = [rod([-0.75, 0, 0], [-0.75, 1.35, 0], 0.06, W, 6), rod([0.75, 0, 0], [0.75, 1.35, 0], 0.06, W, 6)];
  for (let i = 0; i < 8; i++) {
    const q = (i / 8) * PI,
      r = ((i + 1) / 8) * PI;
    a.push(rod([-Math.cos(q) * 0.75, 1.35 + Math.sin(q) * 0.42, 0], [-Math.cos(r) * 0.75, 1.35 + Math.sin(r) * 0.42, 0], 0.055, W, 6));
  }
  for (let i = 0; i < 17; i++) {
    const u = i / 16,
      q = clamp((u - 0.3) / 0.4, 0, 1) * PI,
      x = u < 0.3 ? -0.75 : u > 0.7 ? 0.75 : -Math.cos(q) * 0.75,
      y = u < 0.3 ? (u / 0.3) * 1.35 : u > 0.7 ? ((1 - u) / 0.3) * 1.35 : 1.35 + Math.sin(q) * 0.42;
    const g = bush(i % 3).clone();
    g.scale(0.34, 0.34, 0.34);
    g.translate(x, y - 0.07, 0.02);
    a.push(g);
    const b = bloom(i % 5).clone();
    b.scale(0.9, 0.9, 0.9);
    b.translate(x, y - 0.03, 0.08);
    a.push(b);
  }
  return M(a);
};
const cradle = () =>
  M([
    part(
      lathe(
        [
          [0.0, -0.17],
          [0.07, -0.15],
          [0.085, 0.0],
          [0.06, 0.13],
          [0.0, 0.16],
        ],
        10,
      ).rotateZ(PI / 2),
      LINEN,
    ),
    part(new THREE.SphereGeometry(0.045, 8, 6), '#e0aa84|13', [0.12, 0.03, 0.01]),
  ]);
const pole = () => M([rod([0, 0, 0], [0, 2.72, 0], 0.045, W, 6), part(new THREE.SphereGeometry(0.05, 8, 6), '#e6b53c|9', [0, 2.75, 0])]);
const circlet = () => {
  const a = [cy(0.088, 0.084, 0.036, 12, '#f0b93c|9', 0, 0, 0)];
  for (let i = 0; i < 6; i++)
    a.push(part(new THREE.ConeGeometry(0.02, 0.06, 4), '#f0b93c|9', [Math.sin((i * PI) / 3) * 0.08, 0.06, Math.cos((i * PI) / 3) * 0.08]));
  return M(a);
};
// where somebody works, by post: kinds of houses, best first
const AT = {
    steward: ['granary', 'storehouse'],
    captain: ['barracks', 'yard'],
    reeve: ['farm', 'granary'],
    huntsman: ['woodcutter'],
    healer: ['well', 'chapel'],
    builder: ['yard', 'woodcutter', 'quarry'],
    priest: ['chapel'],
    brewer: ['tavern'],
    smith: ['smithy'],
    trader: ['market'],
  },
  LEN = { funeral: 0.62, wedding: 0.42 };
const HEAD = { man: 0.86, woman: 0.77, child: 0.52, lord: 1.0, captain: 1.0 };

export class Rites {
  constructor(scene, people) {
    this.P = people;
    this.men = new Soldiers(scene, { second: 1, herd: null, cap: CAP, flags: 8, kinds: ['man', 'woman', 'child', 'spear', 'lord', 'captain'] });
    this.K = new Crowd(CAP);
    this.K.men = this.men;
    this.K.tone = new Float32Array(CAP * 3);
    this.puffs = new Puffs(scene, 130);
    this.puffs.me.renderOrder = 11.04;
    const p = (g, n) => new Props(scene, g(), n);
    this.G = {
      bier: p(bier, 1),
      pall: p(pall, 1),
      band: p(band, 1),
      flowers: p(flowers, 3),
      table: p(table, 4),
      cask: p(cask, 2),
      arch: p(arch, 1),
      babe: p(cradle, 1),
      crown: p(circlet, 2),
      lamp: p(lampPost, 8),
      pole: p(pole, 4),
    };
    this.stat = new Statues(scene);
    this.won = new Trophies(scene);
    this.W = new Map();
    this.S = new Map();
    this.extra = [];
    this.t = 0;
    this.c = null;
    this.on = null;
    this.told = new Set();
    this.idle = 0;
  }
  start(c) {
    this.clear();
    this.c = c;
    this.K.w = c.land;
    this.K.looks = [];
    this.K.names.clear();
    this.men.start(this.K);
    this.told.clear();
    for (const r of c.house?.rites || []) if (c.t - r.t0 > 4) this.told.add(this.key(r));
  }
  clear() {
    this.W.clear();
    this.S.clear();
    this.extra = [];
    this.K.clear();
    this.men.clear();
    for (const k in this.G) this.G[k].end();
    this.puffs.end();
    this.stat.clear();
    this.won.clear();
    this.c = null;
  }
  key(r) {
    return r.kind + r.t0 + r.who[0];
  }
  town() {
    const T = this.P.towns.get(seat_id(this.c));
    return T?.spots ? T : null;
  }
  piece(id) {
    return this.c.land.pieces.get(id);
  }
  keep() {
    for (const q of this.c.land.pieces.values()) if (!q.dead && q.kind === 'keep' && (q.place === seat_id(this.c) || !q.place)) return q;
    return null;
  }
  L(q, u, v) {
    const a = q.angle || 0,
      s = Math.sin(a),
      k = Math.cos(a);
    return { x: q.p.x + k * u + s * v, y: q.p.y - s * u + k * v };
  }
  // the ground before a door
  door(id) {
    const q = id ? this.piece(id) : null,
      k = !q || q.dead ? this.keep() : q;
    if (!k) {
      const p = seat(this.c).p;
      return { x: p.x, y: p.y + 3, face: 0 };
    }
    return { ...this.L(k, k.kind === 'keep' ? 0 : k.id % 2 ? -0.4 : 0.38, k.d / 2 + (k.kind === 'keep' ? 0.9 : 0.5)), face: k.angle || 0 };
  }
  house(...subs) {
    const h = seat(this.c).p;
    for (const s of subs) {
      let b = null,
        d = 1e9;
      for (const q of this.c.land.pieces.values())
        if (!q.dead && q.sub === s && (q.place === seat_id(this.c) || !q.place)) {
          const e = far(q.p, h);
          if (e < d) {
            d = e;
            b = q;
          }
        }
      if (b) return b;
    }
    return null;
  }
  figure(p) {
    const c = this.c,
      a = age(c, p),
      ruler = p.id === c.house.ruler,
      kind = a < 15 ? 'child' : p.sex === 'f' ? 'woman' : p.job === 'captain' && !ruler ? 'captain' : 'man',
      n = num(p.id);
    return {
      kind,
      tone: ruler ? ownerLook('you', c.land).c1 : FINE[n % FINE.length],
      who: kind === 'captain' || kind === 'lord' ? this.K.look('you', c.land) : this.P.plain.call({ crowd: this.K }, 'you', c.land),
    };
  }
  take(fig, x, y, face = 0) {
    const i = this.K.take(fig.kind, x, this.c.land.height({ x, y }), y, face);
    if (i < 0) return -1;
    this.K.who[i] = fig.who;
    this.K.tone.set(fig.tone, i * 3);
    return i;
  }
  crown(i) {
    const K = this.K;
    this.G.crown.at(K.px[i], K.pz[i] + HEAD[K.kind[i]] * (K.pose[i] === 9 ? 0.74 : 1), K.py[i], 0, 0, 0, 1, 0, 1, 0.25);
  }

  // ----- the way through the streets -----
  next(T, F, p, i) {
    const cl = T.cell(p.x, p.y);
    if (cl < 0 || F[cl] === FAR) return null;
    let b = F[cl],
      bi = -1;
    const X = cl % T.W,
      Y = (cl / T.W) | 0;
    for (let q = 0; q < 8; q++) {
      const x = X + D8[q][0],
        y = Y + D8[q][1];
      if (x < 0 || y < 0 || x >= T.W || y >= T.H) continue;
      const n = y * T.W + x;
      if (q > 3 && !(T.mask[Y * T.W + x] && T.mask[n - x + X])) continue;
      const v = F[n] + (q > 3 ? 0.4 : 0);
      if (F[n] !== FAR && v < b) {
        b = v;
        bi = n;
      }
    }
    return bi < 0
      ? p
      : { x: (bi % T.W) + T.x0 - T.hf + 0.5 + (hash(i, 1) - 0.5) * 0.5, y: ((bi / T.W) | 0) + T.y0 - T.hf + 0.5 + (hash(i, 2) - 0.5) * 0.5 };
  }
  // a line through several points, on free ground; null while the plan is still being worked out
  route(T, stops) {
    this.P.work = Math.max(this.P.work, 1);
    let out = [];
    for (let k = 1; k < stops.length; k++) {
      const a = T.open(stops[k - 1]),
        b = T.open(stops[k]);
      if (!a || !b) continue;
      const F = T.way(T.cell(b.x, b.y));
      if (!F) return null;
      let p = a;
      out.push(a);
      for (let n = 0; n < 220; n++) {
        const q = this.next(T, F, p, 0);
        if (!q || q === p) break;
        const cl = T.cell(q.x, q.y);
        p = { x: (cl % T.W) + T.x0 - T.hf + 0.5, y: ((cl / T.W) | 0) + T.y0 - T.hf + 0.5 };
        out.push(p);
      }
    }
    // off the walls, so that two can walk side by side
    for (let r = 0; r < 3; r++)
      out = out.map((p, i) => {
        if (!i || i === out.length - 1) return p;
        let x = 0,
          y = 0;
        for (const [a, b] of D8)
          for (const m of [1, 2])
            if (!T.free(p.x + a * m, p.y + b * m)) {
              x -= a / m;
              y -= b / m;
            }
        const l = Math.hypot(x, y);
        if (l < 0.5) return p;
        const q = { x: p.x + (x / l) * 0.45, y: p.y + (y / l) * 0.45 };
        return T.free(q.x, q.y) ? q : p;
      });
    if (out.length < 2) {
      const a = stops[0];
      out = [a, { x: a.x + 0.1, y: a.y + 0.6 }];
    }
    for (let r = 0; r < 3; r++)
      out = out.map((p, i) =>
        i && i < out.length - 1 ? { x: (out[i - 1].x + p.x * 2 + out[i + 1].x) / 4, y: (out[i - 1].y + p.y * 2 + out[i + 1].y) / 4 } : p,
      );
    let s = 0;
    out[0].s = 0;
    for (let i = 1; i < out.length; i++) out[i].s = s += far(out[i], out[i - 1]);
    return out;
  }
  on_path(P, s) {
    const e = P.at(-1);
    if (s <= 0) {
      const a = P[0],
        b = P[1],
        l = far(a, b) || 1;
      return { x: a.x + ((b.x - a.x) / l) * s, y: a.y + ((b.y - a.y) / l) * s, face: Math.atan2(b.x - a.x, b.y - a.y) };
    }
    let i = 1;
    while (i < P.length - 1 && P[i].s < s) i++;
    const a = P[i - 1],
      b = P[i],
      k = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, face: Math.atan2(b.x - a.x, b.y - a.y), end: s >= e.s };
  }

  // ----- those with a name, on an ordinary day -----
  names() {
    const c = this.c,
      S = new Set();
    for (const j in c.house.posts) if (c.house.posts[j]) S.add(c.house.posts[j]);
    for (const p of c.folk.values()) if (p.kin && p.married_in !== 2) S.add(p.id);
    return [...S]
      .map((id) => c.folk.get(id))
      .filter((p) => alive(p) && !p.away && !p.gone && !p.ill && age(c, p) >= 4)
      .slice(0, 26);
  }
  goal(T, w, p, h) {
    const c = this.c,
      r = rnd(),
      work = h > 6.5 && h < 17.5;
    let q = null,
      g = null;
    if (h < 6 || h > 20.6) {
      const d = this.door(p.home);
      return { ...d, in: 1 };
    }
    if (work && p.job && r < 0.72) q = this.house(...(AT[p.job] || []));
    else if (p.id === c.house.ruler && r < 0.55) q = this.house(...[['market'], ['barracks', 'yard'], ['farm'], ['chapel', 'well']][(rnd() * 4) | 0]);
    else if (r > 0.86) q = this.house('market', 'well', 'tavern');
    else if (r > 0.74 && p.ties.length) {
      const o = c.folk.get(p.ties[(rnd() * p.ties.length) | 0].to);
      if (alive(o)) g = this.door(o.home);
    }
    if (q) {
      const u = (hash(num(p.id), (this.t / 40) | 0) - 0.5) * q.w * 0.7;
      g = { ...this.L(q, u, q.d / 2 + 0.75), face: (q.angle || 0) + (rnd() < 0.5 ? PI : 0) };
    }
    g ??= this.door(p.home);
    const e = T.open(g);
    return e ? { ...e, face: g.face || 0, pose: p.job === 'smith' && q ? 2 : rnd() < 0.35 ? 4 : 0 } : null;
  }
  walk(T, dt, o) {
    const c = this.c,
      K = this.K,
      h = typeof c.hour === 'number' ? c.hour : 12,
      busy = new Set(),
      fight = o.fight === 'home' || T.pl.siege;
    for (const S of this.S.values()) for (const a of S.A || []) if (a.id) busy.add(a.id);
    const L = fight ? [] : this.names().filter((p) => !busy.has(p.id)),
      live = new Set(L.map((p) => p.id));
    for (const [id, w] of this.W)
      if (!live.has(id)) {
        K.drop(w.i);
        this.W.delete(id);
      }
    for (const p of L) {
      let w = this.W.get(p.id);
      const f = `${p.job}${p.id === c.house.ruler}${age(c, p) < 15}`;
      if (w && w.f !== f) {
        K.drop(w.i);
        w.i = -1;
        w.f = f;
      }
      if (!w) {
        const g = this.goal(T, null, p, h);
        if (!g) continue;
        w = { id: p.id, p, x: g.x, y: g.y, vx: 0, vy: 0, g, go: 0, till: this.t + rnd() * 20, i: -1, in: !!g.in, f };
        this.W.set(p.id, w);
      }
      if (w.in) {
        K.drop(w.i);
        w.i = -1;
        if (h > 6.2 + hash(num(p.id)) * 1.2 && h < 20) {
          w.in = false;
          w.go = 0;
          w.till = 0;
        } else continue;
      }
      if (w.i < 0) {
        w.i = this.take(this.figure(p), w.x, w.y, w.g?.face || 0);
        if (w.i < 0) continue;
      }
      const i = w.i;
      let act = 0,
        pose = 0,
        vx = 0,
        vy = 0;
      if (!w.go) {
        if (this.t > w.till) {
          const g = this.goal(T, w, p, h);
          if (g) {
            g.cell = T.cell(g.x, g.y);
            w.g = g;
            w.go = 1;
          }
          w.till = this.t + 4;
        }
        K.face[i] = w.g?.face || 0;
        pose = w.g?.pose || 0;
      } else {
        const g = w.g,
          D = far(w, g);
        if (D < 0.3) {
          w.go = 0;
          w.till = this.t + 9 + rnd() * 22;
          w.vx = w.vy = 0;
          if (g.in) {
            w.in = true;
            continue;
          }
        } else {
          let q = g;
          if (D > 1.3) {
            if (T.cell(g.x, g.y) < 0) {
              w.go = 0;
              continue;
            }
            const F = T.way(T.cell(g.x, g.y));
            q = F ? this.next(T, F, w, i) : w;
            if (!q || (q === w && F)) {
              if (w.go++ > 40) {
                const e = T.open(g);
                if (e) {
                  w.x = e.x;
                  w.y = e.y;
                }
                w.go = 0;
              }
              q = w;
            }
          }
          const l = far(q, w) || 1,
            v = q === w ? 0 : 1.05,
            k = Math.min(1, dt * 6);
          w.vx += (((q.x - w.x) / l) * v - w.vx) * k;
          w.vy += (((q.y - w.y) / l) * v - w.vy) * k;
          w.x += w.vx * dt;
          w.y += w.vy * dt;
          vx = w.vx;
          vy = w.vy;
          const s = Math.hypot(vx, vy);
          if (s > 0.12) {
            act = 1;
            K.face[i] = Math.atan2(vx, vy);
          }
        }
      }
      const hu = this.hush(w);
      if (hu !== undefined) {
        K.face[i] = hu;
        act = pose = 0;
        vx = vy = 0;
      }
      K.act[i] = act;
      K.pose[i] = pose;
      K.lamp[i] = h > 19.5 || h < 6 ? 1 : 0;
      K.set(i, w.x, c.land.height(w), w.y, vx, vy);
      if (p.id === c.house.ruler) this.crown(i);
    }
  }
  // somebody in the street while the dead go by: stands still and looks. undefined = nothing to see
  hush(p) {
    const S = this.mourn;
    if (!S || !S.at) return;
    const d = far(S.at, p);
    return d < 8.5 ? Math.atan2(S.at.x - p.x, S.at.y - p.y) : undefined;
  }
  // for the pointer and the labels: who can be seen, and where
  spots() {
    const c = this.c,
      out = [];
    if (!c) return out;
    const add = (id, i) => {
      const p = c.folk.get(id);
      if (p && i >= 0) out.push({ id, x: this.K.px[i], y: this.K.py[i], top: HEAD[this.K.kind[i]] + 0.18 });
    };
    for (const w of this.W.values()) if (!w.in) add(w.id, w.i);
    for (const S of this.S.values()) for (const a of S.A || []) if (a.id) add(a.id, a.i);
    return out;
  }
  whereis(id) {
    const s = this.spots().find((s) => s.id === id);
    if (s) return s;
    const p = this.c?.folk.get(id);
    return p ? { ...this.door(p.home), id, inside: true } : null;
  }

  // ----- what is done together -----
  play(r, sec) {
    const x = { who: [], ...r, t0: this.t, t1: this.t + sec, own: 1 };
    this.extra.push(x);
    return x;
  }
  now(r) {
    return r.own ? this.t : this.c.t;
  }
  // where a rite is, for the eye: the point, how near, and from which side
  scene_of(r) {
    const S = this.S.get(this.key(r));
    if (!S?.A) {
      const d = this.door(0);
      return { x: d.x, y: d.y, dist: 17, yaw: d.face, sure: false };
    }
    const p = S.at || S.mid;
    return { x: p.x, y: p.y, dist: S.dist || 14, yaw: this.clear_yaw(S, p), sure: true };
  }
  // the side from which nothing tall stands in the way, as near as possible to the best one
  clear_yaw(S, p) {
    if (S.eye !== undefined && (!S.at || far(S.eyeP, p) < 7)) return S.eye;
    const near = [];
    for (const q of this.c.land.pieces.values()) if (!q.dead && (q.h || 0) > 0.7 && far(q.p, p) < (S.dist || 14) + 4) near.push(q);
    const trees = (this.c.land.trees || []).filter((t) => t.s > 0.4 && Math.hypot(t.x - p.x, t.y - p.y) < 14);
    let best = S.yaw,
      bs = 1e9;
    for (let k = 0; k < 16; k++) {
      const a = S.yaw + (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * PI) / 8,
        sx = Math.sin(a),
        sy = Math.cos(a);
      let v = Math.min(...[S.yaw, ...(S.good || [])].map((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))))) * 1.9;
      for (let d = 1.2; d < (S.dist || 14); d += 0.9)
        for (const u of [-1.6, 0, 1.6]) {
          const x = p.x + sx * d + sy * u,
            y = p.y + sy * d - sx * u,
            h = 0.5 + d * 0.72;
          for (const q of near) {
            if ((q.h || 2.4) + (q.kind === 'house' ? 1.2 : 0) < h) continue;
            const c = Math.cos(q.angle || 0),
              s = Math.sin(q.angle || 0),
              X = x - q.p.x,
              Y = y - q.p.y;
            if (Math.abs(X * c - Y * s) < q.w / 2 + 0.2 && Math.abs(X * s + Y * c) < q.d / 2 + 0.2) {
              v += u ? 0.6 : 1.2;
              break;
            }
          }
          for (const t of trees)
            if (3.2 * t.s > h && Math.hypot(t.x - x, t.y - y) < 0.9) {
              v += 0.6;
              break;
            }
        }
      if (v < bs - 0.01) {
        bs = v;
        best = a;
      }
    }
    S.eye = best;
    S.eyeP = { x: p.x, y: p.y };
    return best;
  }
  // actors: {id?, i, goal(t)->{x,y,face,pose,lamp}}; they walk to their goal and never jump
  put(S, fig, id, goal, o = {}) {
    const g = goal(this.now(S.r) - S.r.t0),
      i = this.take(fig, g.x, g.y, g.face || 0);
    if (i < 0) return;
    S.A.push({ i, id, goal, x: g.x, y: g.y, ...o });
    return i;
  }
  folk(S, n, tones, goal, o = {}) {
    for (let k = 0; k < n; k++) {
      const s = S.seed + k * 7,
        kind = hash(s, 1) < 0.13 ? 'child' : hash(s, 2) < 0.5 ? 'man' : 'woman';
      this.put(
        S,
        { kind, tone: tones[(hash(s, 3) * tones.length) | 0], who: this.P.plain.call({ crowd: this.K }, 'you', this.c.land) },
        0,
        (t) => goal(k, t),
        o,
      );
    }
  }
  person(S, id, goal) {
    const p = this.c.folk.get(id);
    if (!p || p.dead || p.away || p.gone) return false;
    if (S.A.some((a) => a.id === id)) return true;
    const w = this.W.get(id);
    if (w) {
      this.K.drop(w.i);
      this.W.delete(id);
    }
    return this.put(S, this.figure(p), id, goal) !== undefined;
  }
  kin(not = []) {
    const c = this.c;
    return [...c.folk.values()].filter((p) => p.kin && alive(p) && !p.away && !p.ill && !not.includes(p.id) && age(c, p) >= 5).map((p) => p.id);
  }
  posts(not = []) {
    const c = this.c;
    return Object.values(c.house.posts).filter((id) => id && !not.includes(id) && alive(c.folk.get(id)) && !c.folk.get(id).ill);
  }
  // free ground of so many steps each way, as near as possible to a point
  glade(T, o, n, most = 13) {
    let best = null,
      bs = most;
    const h = n >> 1;
    for (let j = h; j < T.H - h; j++)
      for (let i = h; i < T.W - h; i++) {
        const x = i + T.x0 - T.hf + 0.5,
          y = j + T.y0 - T.hf + 0.5,
          s = Math.hypot(x - o.x, y - o.y);
        if (s >= bs) continue;
        let ok = true;
        for (let b = -h; b <= h && ok; b++)
          for (let a = -h; a <= h; a++)
            if (!T.mask[(j + b) * T.W + i + a]) {
              ok = false;
              break;
            }
        if (ok) {
          bs = s;
          best = { x, y };
        }
      }
    return best;
  }
  // the biggest free ground near the keep for so many tables
  green(T, n) {
    const k = this.keep(),
      o = k ? this.L(k, 0, k.d / 2 + 4) : T.pl.p,
      h = (p) => this.c.land.height(p);
    for (const [m, w, d] of [
      [4, 9, 9],
      [3, 8, 6],
      [2, 6, 5],
      [1, 4, 4],
    ]) {
      if (m > n) continue;
      let best = null,
        bs = 1e9;
      for (let j = 0; j <= T.H - d; j++)
        for (let i = 0; i <= T.W - w; i++) {
          const x = i + w / 2 + T.x0 - T.hf,
            y = j + d / 2 + T.y0 - T.hf,
            s = Math.hypot(x - o.x, y - o.y);
          if (s >= bs || s > 30) continue;
          let ok = true;
          for (let b = 0; b < d && ok; b++)
            for (let a = 0; a < w; a++)
              if (!T.mask[(j + b) * T.W + i + a]) {
                ok = false;
                break;
              }
          if (!ok) continue;
          const hs = [
            h({ x: x - w / 2, y: y - d / 2 }),
            h({ x: x + w / 2, y: y - d / 2 }),
            h({ x: x - w / 2, y: y + d / 2 }),
            h({ x: x + w / 2, y: y + d / 2 }),
          ];
          if (Math.max(...hs) - Math.min(...hs) > 1) continue;
          bs = s;
          best = { x, y, n: m, w, d };
        }
      if (best) return best;
    }
    return { ...(T.open(o) || o), n: 1, w: 4, d: 4 };
  }

  make(r, T) {
    const c = this.c,
      S = { r, A: null, seed: num(r.kind + r.t0) },
      k = this.keep(),
      D = this.door(0),
      out = (q, m = 1.4) => (q ? T.open(this.L(q, 0, q.d / 2 + m)) : null),
      chapel = this.house('chapel'),
      market = this.house('market', 'well'),
      dur = r.t1 - r.t0;
    S.yaw = D.face + 0.5;
    const ring = (m, a, rad, z = 0) => {
      const p = { x: m.x + Math.sin(a) * rad, y: m.y + Math.cos(a) * rad };
      return { ...(T.free(p.x, p.y) ? p : T.open(p) || p), face: a + PI + z };
    };
    if (r.kind === 'funeral' || r.kind === 'wedding') {
      const fun = r.kind === 'funeral',
        st = fun && this.stat.places(c).find((s) => s.id === r.who[0]),
        goal = st
          ? { x: st.p.x + Math.sin(st.a) * 2.6, y: st.p.y + Math.cos(st.a) * 2.6 }
          : out(chapel, 2.4) || out(market, 2.6) || { x: D.x + Math.sin(D.face) * 11, y: D.y + Math.cos(D.face) * 11 };
      const open = !st && (this.glade(T, goal, 9) || this.glade(T, goal, 7) || this.glade(T, goal, 5));
      const stops = [D, ...(fun && r.ruler && market ? [out(market, 2)] : []), ...(fun && st && chapel ? [out(chapel, 2)] : []), open || goal].filter(
        Boolean,
      );
      const P = this.route(T, stops);
      if (!P) return null;
      S.P = P;
      const e = P.at(-1),
        Z = this.on_path(P, e.s),
        v = clamp(e.s / (LEN[r.kind] * dur), 0.3, fun ? 0.85 : 1.05);
      S.v = v;
      S.A = [];
      S.dist = fun ? 13 : 12;
      S.mid = { x: e.x, y: e.y };
      const go = (t, lag, side) => {
          const q = this.on_path(P, Math.min(t * v, e.s) - lag);
          return { x: q.x + Math.cos(q.face) * side, y: q.y - Math.sin(q.face) * side, face: q.face };
        },
        done = (t) => t * v >= e.s,
        off = dur - (fun ? 14 : 12);
      if (fun) {
        S.hush = 1;
        S.bier = (t) => go(t, 1.9, 0);
        const near = [...(r.ruler ? [c.house.ruler] : []), ...this.kin(r.who)];
        for (const [a, b] of [
          [1.15, 0.27],
          [1.15, -0.27],
          [2.65, 0.27],
          [2.65, -0.27],
        ])
          this.put(S, { kind: 'man', tone: DARK[0], who: 0 }, 0, (t) => go(t, a, b));
        const pr = c.house.posts.priest;
        if (!pr || !this.person(S, pr, (t) => ({ ...go(t, 0, 0), lamp: 1 })))
          this.put(S, { kind: 'man', tone: DARK[2], who: 0 }, 0, (t) => ({ ...go(t, 0, 0), lamp: 1 }));
        [...new Set(near)]
          .slice(0, 8)
          .forEach((id, n) =>
            this.person(S, id, (t) => (done(t) ? ring(Z, Z.face + PI + (n - 3.5) * 0.34, 3.1) : go(t, 3.8 + (n >> 1) * 0.95, n % 2 ? 0.36 : -0.36))),
          );
        const m = near.length >> 1;
        this.posts(r.who)
          .filter((id) => !near.includes(id) && id !== pr)
          .slice(0, 8)
          .forEach((id, n) =>
            this.person(S, id, (t) =>
              done(t) ? ring(Z, Z.face + PI + (n - 3.5) * 0.42, 4) : go(t, 4.8 + (m + (n >> 1)) * 0.95, n % 2 ? 0.38 : -0.38),
            ),
          );
        const n0 = 5.6 + m * 0.95 + 3.8;
        this.folk(S, r.ruler ? 34 : 16, DARK, (n, t) =>
          t > off
            ? { ...this.near_door(T, Z, n), gone: 1 }
            : done(t)
              ? ring(Z, Z.face + PI * 0.45 + (n / 34) * PI * 1.1 + hash(n) * 0.1, 4.8 + (n % 3) * 0.8)
              : { ...go(t, n0 + (n >> 1) * 0.85, (n % 2 ? 0.4 : -0.4) + (hash(n, 5) - 0.5) * 0.2), lamp: n % 3 === 0 ? 1 : 0 },
        );
      } else {
        const [a, b] = r.who;
        S.petals = 1;
        const F = Z.face,
          spot = (t) => (done(t) ? 1 : 0);
        this.person(S, a, (t) => (spot(t) ? { x: e.x + Math.cos(F) * 0.26, y: e.y - Math.sin(F) * 0.26, face: F - PI / 2 } : go(t, 0, 0.26)));
        this.person(S, b, (t) => (spot(t) ? { x: e.x - Math.cos(F) * 0.26, y: e.y + Math.sin(F) * 0.26, face: F + PI / 2 } : go(t, 0, -0.26)));
        const pq = { x: e.x + Math.sin(F) * 0.95, y: e.y + Math.cos(F) * 0.95, face: F + PI, pose: 4 };
        if (!c.house.posts.priest || !this.person(S, c.house.posts.priest, () => pq))
          this.put(S, { kind: 'man', tone: DARK[3], who: 0 }, 0, () => pq);
        S.arch = { x: e.x + Math.sin(F) * 0.5, y: e.y + Math.cos(F) * 0.5, a: F };
        S.yaw = F + PI - 0.5;
        S.good = [F + PI + 0.5, F + 0.45, F - 0.45];
        const G = [...this.kin(r.who), ...this.posts([...r.who, c.house.posts.priest])],
          row = (n, x = 0) => {
            const s = n % 2 ? 1 : -1,
              l = 0.9 + (n >> 1) * 0.72,
              q = this.on_path(P, Math.max(0, e.s - l));
            for (const w of [1.25 + x, 0.95 + x * 0.5, 0.9]) {
              const p = { x: q.x + Math.cos(q.face) * s * w, y: q.y - Math.sin(q.face) * s * w, face: q.face - (s * PI) / 2 };
              if (T.free(p.x, p.y)) return p;
            }
            return { x: q.x, y: q.y, face: q.face };
          };
        [...new Set(G)].slice(0, 14).forEach((id, n) => this.person(S, id, (t) => ({ ...row(n), pose: done(t) ? 4 : 0 })));
        this.folk(S, 26, GAY, (n, t) =>
          t > off ? { ...this.near_door(T, Z, n), gone: 1 } : { ...row(n, 0.8 + (n % 3) * 0.55), pose: hash(n, (t / 3) | 0) < 0.5 ? 4 : 0 },
        );
      }
      return S;
    }
    if (r.kind === 'feast') {
      const tb = c.house.table,
        n = clamp(Math.round(seat(c).people / 45) + 1, 2, 4),
        g = this.green(T, n),
        nT = g.n;
      S.A = [];
      S.mid = { x: g.x, y: g.y };
      S.dist = 15;
      S.yaw = 0.6;
      S.tables = [];
      S.lamps = [];
      for (let i = 0; i < nT; i++)
        S.tables.push(nT === 4 ? { x: g.x + (i % 2 ? 2.15 : -2.15), y: g.y + (i > 1 ? 2.2 : -2.2) } : { x: g.x + (i - (nT - 1) / 2) * 2.5, y: g.y });
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        S.lamps.push({ x: g.x + a * (g.w / 2 - 0.35), y: g.y + b * (g.d / 2 - 0.35) });
      const seats = [];
      S.tables.forEach((q, i) => {
        for (let j = 0; j < 5; j++)
          for (const s of [-1, 1]) seats.push({ x: q.x + s * 0.76, y: q.y - 1.24 + j * 0.62, face: s > 0 ? -PI / 2 : PI / 2, pose: 9, i });
      });
      const vip = [...new Set([c.house.ruler, c.house.spouse, ...(tb?.guests || []), ...this.kin(), ...this.posts()])]
        .filter((id) => c.folk.has(id))
        .slice(0, 18);
      let k = 0;
      for (const id of vip)
        if (seats[k]) {
          const s = seats[k];
          if (this.person(S, id, () => s)) k++;
        }
      const rest = seats.slice(k);
      S.end = dur - 10;
      this.folk(S, rest.length, GAY, (n, t) => (t > S.end ? { ...this.near_door(T, g, n), gone: 1 } : rest[n]));
      const open = nT === 4 ? { x: g.x, y: g.y } : { x: g.x, y: g.y + g.d / 2 + 0.6 };
      S.cask = { x: g.x + g.w / 2 - 0.9, y: g.y - g.d / 2 + 0.5 };
      this.put(S, { kind: 'man', tone: GAY[1], who: 0 }, 0, () => ({ ...ring(open, 2.4, 0.9), pose: 3 }));
      this.folk(S, 2, GAY, (n, t) => {
        const u = frac(t / 14 + n * 0.5),
          q = S.tables[n % nT];
        return { x: q.x + 1.22, y: q.y - 1.6 + 3.2 * Math.abs(u * 2 - 1), face: u < 0.5 ? 0 : PI, pose: 0 };
      });
      this.folk(S, 6, GAY, (n, t) =>
        t > S.end ? { ...this.near_door(T, g, n), gone: 1 } : { ...ring(open, t * 0.55 + (n * PI) / 3, nT === 4 ? 0.72 : 1.0, PI / 2), pose: 0 },
      );
      return S;
    }
    // the others happen before the keep
    S.A = [];
    const F = D.face,
      u = (a, b) => {
        const p = { x: D.x + Math.cos(F) * a + Math.sin(F) * b, y: D.y - Math.sin(F) * a + Math.cos(F) * b };
        return p;
      },
      me = c.house.ruler;
    S.mid = u(0, 1.6);
    S.dist = 11.5;
    S.yaw = F + 0.42;
    const half = (n, m, rad) => {
        const a = F + (m > 1 ? (n / (m - 1) - 0.5) * 2.3 : 0),
          p = { x: S.mid.x + Math.sin(a) * rad, y: S.mid.y + Math.cos(a) * rad };
        return { ...(T.free(p.x, p.y) ? p : T.open(p) || p), face: a + PI };
      },
      off = dur - 9;
    const people = (n, tones, bow) =>
      this.folk(S, n, tones, (i, t) =>
        t > off
          ? { ...this.near_door(T, D, i), gone: 1 }
          : {
              ...half(i % (n >> 1), n >> 1, i < n >> 1 ? 3.3 : 4.2),
              pose: bow && t > bow && t < bow + 7 ? 1 : hash(i, (t / 2.5) | 0) < 0.35 ? 4 : 0,
            },
      );
    const G = [...new Set([...this.kin([me, ...r.who]), ...this.posts([me, ...r.who])])];
    if (r.kind === 'birth') {
      const [b, m, f] = r.who;
      S.babe = m && this.person(S, m, () => ({ ...u(-0.32, 0.5), face: F })) ? S.A.at(-1) : null;
      if (f) this.person(S, f, () => ({ ...u(0.32, 0.5), face: F - 0.5 }));
      S.babe ??= S.A[0];
      S.lamps = [u(-1.5, 0.4), u(1.5, 0.4)];
      G.slice(0, 8).forEach((id, n) => this.person(S, id, () => ({ ...half(n, Math.min(8, G.length), 2.1), pose: n % 3 === 0 ? 4 : 0 })));
      people(18, GAY);
      void b;
    } else if (r.kind === 'age') {
      this.person(S, me, () => ({ ...u(0, 0.35), face: F, pose: 4 }));
      this.person(S, r.who[0], (t) => ({ ...u(0, 1.35), face: F + PI, pose: t > 8 && t < 20 ? 1 : 0 }));
      for (let i = 0; i < 6; i++)
        this.put(S, { kind: 'spear', tone: ownerLook('you', c.land).c1, who: this.K.look('you', c.land) }, 0, () => ({
          ...u(i % 2 ? 1.35 : -1.35, 0.6 + (i >> 1) * 0.9),
          face: F + (i % 2 ? -PI / 2 : PI / 2),
        }));
      S.flags = [u(-1.9, 0.2), u(1.9, 0.2)];
      G.slice(0, 9).forEach((id, n) => this.person(S, id, () => half(n, 9, 2.6)));
      people(16, GAY);
    } else {
      S.crowned = 1;
      const me1 = r.kind === 'crown' ? r.who[0] : me;
      this.person(S, me1, () => ({ ...u(0, 0.45), face: F }));
      if (me1 !== me) this.person(S, me, () => ({ ...u(0.9, 0.5), face: F }));
      S.flags = [u(-1.5, 0.1), u(1.5, 0.1), u(-2.7, 0.5), u(2.7, 0.5)];
      const H = c.house.spouse && me1 === me ? [c.house.spouse, ...G.filter((x) => x !== c.house.spouse)] : G;
      H.slice(0, 14).forEach((id, n) => this.person(S, id, (t) => ({ ...half(n, Math.min(14, H.length), 2.3), pose: t > 3 && t < 9 ? 1 : 0 })));
      people(30, GAY, 3.4);
    }
    return S;
  }
  near_door(T, z, n) {
    const L = T.doors;
    if (!L.length) return z;
    let b = L[(n * 5) % L.length],
      bd = 1e9;
    for (let k = 0; k < 4; k++) {
      const q = L[(n * 7 + k * 3) % L.length],
        d = far(q, z);
      if (d < bd) {
        bd = d;
        b = q;
      }
    }
    return b;
  }
  rites(T, dt) {
    const c = this.c,
      K = this.K,
      L = [...(c.house.rites || []), ...this.extra].filter((r) => this.now(r) >= r.t0 && this.now(r) < r.t1);
    this.extra = this.extra.filter((r) => this.t < r.t1);
    const keys = new Set(L.map((r) => this.key(r)));
    this.mourn = null;
    for (const [k, S] of this.S)
      if (!keys.has(k)) {
        for (const a of S.A || []) {
          if (a.i < 0) continue;
          if (a.id) {
            const p = c.folk.get(a.id);
            if (alive(p)) {
              this.W.set(a.id, {
                id: a.id,
                p,
                x: a.x,
                y: a.y,
                vx: 0,
                vy: 0,
                g: null,
                go: 0,
                till: this.t + rnd() * 6,
                i: a.i,
                in: false,
                f: `${p.job}${p.id === c.house.ruler}${age(c, p) < 15}`,
              });
              continue;
            }
          }
          K.drop(a.i);
        }
        this.S.delete(k);
      }
    for (const r of L) {
      const k = this.key(r);
      if (!this.told.has(k)) {
        this.told.add(k);
        const d = this.door(0);
        this.on?.({ crown: 'crowning' }[r.kind] || r.kind, d, r);
      }
      if (!T) continue;
      let S = this.S.get(k);
      if (!S) {
        if (this.S.size > 1) continue;
        S = this.make(r, T);
        if (!S) continue;
        this.S.set(k, S);
      }
      const t = this.now(r) - r.t0;
      if (S.P) S.at = ((p) => ({ x: p.x, y: p.y }))(this.on_path(S.P, Math.min(t * S.v, S.P.at(-1).s) - (S.hush ? 1.9 : 0)));
      if (S.hush && t < r.t1 - r.t0 - 14) this.mourn = S;
      for (const a of S.A) {
        if (a.i < 0) continue;
        const g = a.goal(t),
          d = far(g, a),
          v = Math.min(d / Math.max(dt, 1e-3), g.gone ? 1.3 : 2.1);
        let vx = 0,
          vy = 0;
        if (d > 5 && !g.gone) {
          a.x = g.x;
          a.y = g.y;
        } else if (d > 0.004 && dt > 0) {
          const s = Math.min(d, v * dt);
          vx = ((g.x - a.x) / d) * v;
          vy = ((g.y - a.y) / d) * v;
          a.x += ((g.x - a.x) / d) * s;
          a.y += ((g.y - a.y) / d) * s;
        }
        if (g.gone && d < 0.5) {
          K.drop(a.i);
          a.i = -1;
          continue;
        }
        const go = v > 0.13 && d > 0.02 && dt > 0;
        if (dt > 0) a.go = go;
        K.act[a.i] = a.go ? 1 : 0;
        K.face[a.i] = a.go ? Math.atan2(vx, vy) || g.face || 0 : g.face || 0;
        if (a.go && !dt) K.face[a.i] = g.face || 0;
        K.pose[a.i] = a.go && d > 0.2 ? 0 : g.pose || 0;
        K.lamp[a.i] = g.lamp || 0;
        K.set(a.i, a.x, c.land.height(a), a.y, vx, vy);
        if (a.id === c.house.ruler) this.crown(a.i);
      }
      this.things(S, t, r);
      if (S.hush && t > 2 && t < r.t1 - r.t0 - 12 && this.t > (this.bell || 0)) {
        this.bell = this.t + 7;
        this.on?.('bell', S.at, r);
      }
    }
  }
  things(S, t, r) {
    const G = this.G,
      P = this.puffs,
      h = (p) => this.c.land.height(p),
      n = U.uNight.value,
      T = this.t,
      look = ownerLook('you', this.c.land),
      glow = (x, y, z, s, k) => {
        P.put(x, y, z, s, 0, 0, 0, 0, 1, 0.55, 0.18, k);
      };
    if (S.bier) {
      const b = S.bier(t),
        y = h(b),
        done = t * S.v >= S.P.at(-1).s,
        H = done ? 0.4 : 0.66;
      G.bier.at(b.x, y + H, b.y, 0, b.face, 0, 1, 0, 1);
      G.pall.at(b.x, y + H, b.y, 0, b.face, 0, 1, 0, 2, 0, ...look.c1);
      G.band.at(b.x, y + H, b.y, 0, b.face, 0, 1, 0, 2, 0, ...look.c2);
      G.flowers.at(b.x, y + H + 0.3, b.y, 0, b.face, 0, 0.62, 0, 3);
    }
    for (const [i, q] of (S.tables || []).entries()) {
      const y = h(q);
      G.table.at(q.x, y, q.y, 0, 0, 0, 1, 0, i);
      for (const z of [-0.95, 0, 0.95]) {
        P.put(q.x, y + 0.72, q.y + z, 0.075, 1, (z + i * 0.3 + 1) % 1, 0, 0, 1, 1, 1, 1);
        glow(q.x, y + 0.75, q.y + z, 0.5 + n * 0.5, 0.08 + 0.17 * n);
      }
      if (n > 0.15) lamps.moving.push({ x: q.x, y: y + 1.1, z: q.y, k: 0.4 * n });
    }
    if (S.cask) {
      const y = h(S.cask);
      G.cask.at(S.cask.x, y, S.cask.y, 0, 0.3, 0);
      G.cask.at(S.cask.x - 0.65, y, S.cask.y + 0.05, 0, -0.2, 0);
    }
    for (const q of S.lamps || []) {
      const y = h(q);
      G.lamp.at(q.x, y, q.y, 0, hash(q.x) * 6, 0, 1.25, 0, q.x, n);
      glow(q.x, y + 1.05, q.y, 0.9 + n * 1.3, 0.12 + 0.4 * n);
      if (n > 0.15) lamps.moving.push({ x: q.x, y: y + 1.1, z: q.y, k: 0.8 * n });
    }
    if (S.arch) {
      const q = S.arch;
      G.arch.at(q.x, h(q), q.y, 0, q.a, 0);
      if (t * S.v >= S.P.at(-1).s)
        for (let i = 0; i < 34; i++) {
          const a = frac(T * 0.16 + i * 0.137),
            x = q.x + (hash(i, 1) - 0.5) * 3.4 + Math.sin(T + i) * 0.15,
            y = q.y - Math.cos(q.a) * 1.2 + (hash(i, 2) - 0.5) * 3.4;
          P.put(x, h({ x, y }) + 2.6 * (1 - a) + 0.05, y, 0.045, 7, hash(i, 3), 0, 0, ...(i % 3 ? [1, 0.75, 0.78] : [1, 0.95, 0.85]), 0.9);
        }
    }
    if (S.babe && S.babe.i >= 0) {
      const a = S.babe;
      G.babe.at(a.x + Math.sin(a.goal(t).face) * 0.17, h(a) + 0.62, a.y + Math.cos(a.goal(t).face) * 0.17, 0, a.goal(t).face, 0.1, 1);
      glow(a.x, h(a) + 0.75, a.y, 1.2, 0.16);
    }
    const g = this.men.b ? S.flags : null;
    if (g)
      for (const [i, q] of g.entries()) {
        const up = clamp(t / 2.4 - i * 0.2, 0, 1);
        this.G.pole.at(q.x, h(q), q.y, 0, 0, 0, 1);
        this.men.flag(0, q.x, h(q) + 1.35 + up * 1.05, q.y, S.yaw, 0.72, 0.62, i, look.c1, look.c2, look.sign, 1);
      }
  }

  draw(c, dt, o = {}) {
    if (!c.house?.tree) return;
    if (c !== this.c || this.K.w !== c.land) this.start(c);
    dt = Math.min(dt, 0.35);
    this.t += dt;
    const T = this.town();
    if (!T && this.W.size) {
      for (const w of this.W.values()) this.K.drop(w.i);
      this.W.clear();
    }
    if (!T && this.S.size) {
      for (const S of this.S.values()) for (const a of S.A || []) this.K.drop(a.i);
      this.S.clear();
    }
    this.rites(T, dt);
    if (T) this.walk(T, dt, o);
    const f = c.house.rites?.find((r) => r.kind === 'funeral' && r.ruler && c.t < r.t1);
    this.won.draw(c, dt);
    this.stat.draw(c, f ? (id) => (id !== f.who[0] ? 1 : clamp((c.t - (f.t0 + (f.t1 - f.t0) * 0.5)) / 12, 0, 1)) : null);
    this.men.draw(this.K, 1, dt);
    for (const k in this.G) this.G[k]?.end();
    this.puffs.end();
  }
}
export { JOBS };
