// What lies about between the houses: gardens, washing, woodpiles, hay, tubs, tables, carts, fences. It comes by itself from what stands near, and gives way where the player builds. Only drawn: nothing here can be clicked, and the game does not know of it.
// class Dress: new Dress() · plan(world, worn ground, sizes) starts anew · work(ms) a little in each picture, true when a new plan is ready · list [{k shape, x, y, a, s}] · dressOf(world) = {n, list, use: [{t, x, y, a}]} for the people
import * as THREE from 'three';
import { G, b, TI, X, IR } from './kit.js';
import { C } from './models.js';
import './city.js';
import { yards, shores } from './yards.js';
import { late_thing, late_job } from './late_things.js';
const PI = Math.PI,
  H = PI / 2,
  hs = (a, b = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 8, o) => new THREE.CylinderGeometry(a, b, h, n, 1, o),
  ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n);
const beds = new WeakMap();
export const dressOf = (w) => beds.get(w) || null;
Object.assign(G, {
  p_table: () => {
    const a = [b(TI, 1.5, 0.07, 0.62, 1.05, 0, 0.48, 0)];
    for (const x of [-0.55, 0.55]) a.push(b(TI, 0.1, 0.48, 0.46, 0.8, x, 0, 0));
    for (const z of [-0.58, 0.58]) {
      a.push(b(TI, 1.45, 0.06, 0.24, 0.95, 0, 0.26, z));
      for (const x of [-0.55, 0.55]) a.push(b(TI, 0.08, 0.26, 0.18, 0.75, x, 0, z));
    }
    for (const [x, z] of [
      [-0.4, 0.12],
      [0.1, -0.15],
      [0.5, 0.1],
    ])
      a.push(X(cyl(0.045, 0.05, 0.12, 7), '#8a6238|1', [x, 0.61, z]));
    a.push(X(cyl(0.14, 0.1, 0.04, 9), '#b07a48|0', [-0.12, 0.57, 0.08]), X(ico(0.07, 1), '#c99a52|2', [-0.12, 0.61, 0.08], [0, 0, 0], [1.4, 0.8, 1]));
    return a;
  },
  p_tub: () => [
    X(cyl(0.42, 0.36, 0.34, 12), C.wood, [0, 0.17, 0]),
    X(cyl(0.425, 0.42, 0.035, 12), IR, [0, 0.27, 0]),
    X(cyl(0.38, 0.38, 0.02, 12), '#a9c0c8|0', [0, 0.325, 0]),
    X(ico(0.13, 1), '#eee6d4|6', [0.12, 0.35, 0.05], [0, 0, 0], [1.3, 0.5, 1]),
    X(box(0.42, 0.05, 0.3), C.wood, [0.62, 0.03, 0.1], [0, 0.3, 0]),
    X(ico(0.17, 1), '#e2d6bd|6', [0.64, 0.14, 0.1], [0, 0, 0], [1.2, 0.7, 1]),
  ],
  p_logs: () => {
    const a = [];
    for (let i = 0; i < 12; i++) {
      const r = i < 5 ? 0 : i < 9 ? 1 : 2,
        n = i - [0, 5, 9][r];
      a.push(TI(cyl(0.12, 0.13, 1.7, 7), 0.8 + 0.3 * hs(i), [(n - [2, 1.5, 1][r]) * 0.27, 0.12 + r * 0.22, 0.06 * (hs(i, 2) - 0.5)], [H, 0, 0]));
    }
    for (const x of [-0.72, 0.72]) a.push(b(TI, 0.08, 0.62, 0.08, 0.7, x, 0, 0.4), b(TI, 0.08, 0.62, 0.08, 0.7, x, 0, -0.4));
    return a;
  },
  p_stump: () => {
    const a = [TI(cyl(0.19, 0.23, 0.3, 9), 0.85, [0, 0.15, 0])];
    for (let i = 0; i < 9; i++)
      a.push(
        TI(
          box(0.09, 0.08, 0.36),
          1.15 + 0.2 * hs(i, 3),
          [0.42 + 0.3 * hs(i), 0.05 + (i > 5 ? 0.07 : 0), (hs(i, 1) - 0.5) * 0.8],
          [0, hs(i, 2) * 3, 0],
        ),
      );
    return a;
  },
  p_cabb: () => {
    const a = [X(box(2.0, 0.08, 1.3), '#4f3623|8', [0, 0.0, 0])];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 7; i++)
        a.push(
          X(
            ico(0.085 + 0.03 * hs(i, j)),
            ['#7d9b52|7', '#6c8f49|7', '#93ab66|7', '#5f8340|7'][(j + (i >> 2)) % 4],
            [(i - 3) * 0.27 + 0.04 * hs(i, j + 3), 0.09, (j - 1.5) * 0.31],
            [i, j, 0],
            [1.1, 0.85, 1.1],
          ),
        );
    return a;
  },
  p_bean: () => {
    const a = [X(box(1.9, 0.08, 0.55), '#4f3623|8', [0, 0.0, 0])];
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.4;
      for (const z of [-0.16, 0.16]) a.push(X(cyl(0.014, 0.018, 1.15, 4), C.wood, [x, 0.55, z * 0.6], [z * 0.9, 0, 0]));
      a.push(
        X(ico(0.17, 0), ['#5f8a3c|7', '#74994a|7'][i % 2], [x, 0.38, 0], [i, i * 2, 0], [0.8, 1.7, 0.9]),
        X(ico(0.12, 0), '#83a552|7', [x + 0.05, 0.78, 0], [i * 2, i, 0], [0.8, 1.5, 0.8]),
      );
    }
    return a;
  },
  p_cabb_plain: () => {
    const a = [X(box(2.0, 0.08, 1.3), '#4f3623|8', [0, 0.0, 0])];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++)
        a.push(
          X(
            box(0.36, 0.13, 0.17),
            ['#7d9b52|7', '#6c8f49|7', '#93ab66|7'][(i + j) % 3],
            [(i - 1.5) * 0.49, 0.09, (j - 1.5) * 0.31],
            [0.3, 0.12 * (i % 2), 0.2],
          ),
        );
    return a;
  },
  p_flow_plain: () => {
    const a = [X(box(1.5, 0.07, 0.55), '#523824|8', [0, 0.0, 0]), X(box(1.4, 0.14, 0.42), '#6b8f3c|7', [0, 0.1, 0])];
    for (let i = 0; i < 7; i++)
      a.push(
        X(
          box(0.11, 0.09, 0.11),
          ['#d8553a|0', '#e8c04a|0', '#c86aa0|0', '#efe6da|0', '#8a7ac0|0'][i % 5],
          [(i - 3) * 0.21, 0.2 + 0.04 * (i % 2), (((i * 3) % 4) - 1.5) * 0.1],
          [0.5, 0.5, 0],
        ),
      );
    return a;
  },
  p_flow: () => {
    const a = [X(box(1.5, 0.07, 0.55), '#523824|8', [0, 0.0, 0])];
    for (let i = 0; i < 11; i++) {
      const x = (hs(i) - 0.5) * 1.35,
        z = (hs(i, 1) - 0.5) * 0.42,
        h = 0.1 + 0.16 * hs(i, 2);
      a.push(
        X(con(0.055, h + 0.06, 4), '#6b8f3c|7', [x, h * 0.5, z]),
        X(ico(0.045), ['#d8553a|0', '#e8c04a|0', '#c86aa0|0', '#efe6da|0', '#8a7ac0|0'][i % 5], [x, h + 0.05, z]),
      );
    }
    return a;
  },
  p_dummy: () => [
    b(TI, 0.09, 1.3, 0.09, 0.8, 0, -0.05, 0),
    b(TI, 0.8, 0.07, 0.07, 0.9, 0, 0.86, 0),
    X(cyl(0.17, 0.14, 0.52, 9), '#c79f55|2', [0, 0.8, 0]),
    X(cyl(0.175, 0.17, 0.04, 9), C.rope, [0, 0.94, 0]),
    X(cyl(0.15, 0.15, 0.04, 9), C.rope, [0, 0.68, 0]),
    X(new THREE.SphereGeometry(0.12, 8, 6), '#d3ae68|2', [0, 1.2, 0]),
    X(cyl(0.24, 0.24, 0.05, 10), '#7d5533|1', [-0.4, 0.88, 0.08], [H, 0, 0]),
  ],
  p_butt: () => [
    X(cyl(0.52, 0.52, 0.26, 14), '#cfa552|2', [0, 0.72, 0], [H, 0, 0]),
    X(cyl(0.36, 0.36, 0.28, 14), '#e8dcc0|6', [0, 0.72, 0], [H, 0, 0]),
    X(cyl(0.2, 0.2, 0.3, 12), '#a83226|6', [0, 0.72, 0], [H, 0, 0]),
    X(cyl(0.07, 0.07, 0.32, 8), '#e0b840|6', [0, 0.72, 0], [H, 0, 0]),
    ...[-1, 1].map((s) => TI(box(0.07, 1.3, 0.07), 0.8, [s * 0.42, 0.55, -0.18], [-0.22, 0, s * -0.1])),
    ...[0, 1, 2, 3].map((i) => X(cyl(0.009, 0.009, 0.42, 3), C.wood, [-0.18 + 0.13 * i, 0.62 + 0.09 * (i % 3), 0.34], [H - 0.1, 0, 0.05 * i])),
  ],
  p_trough: () => [
    b(TI, 1.3, 0.07, 0.42, 0.8, 0, 0.14, 0),
    b(TI, 1.3, 0.2, 0.06, 1, 0, 0.18, 0.2),
    b(TI, 1.3, 0.2, 0.06, 1, 0, 0.18, -0.2),
    b(TI, 0.06, 0.36, 0.44, 0.9, 0.64, 0, 0),
    b(TI, 0.06, 0.36, 0.44, 0.9, -0.64, 0, 0),
    X(box(1.2, 0.02, 0.36), '#5f8390|0', [0, 0.32, 0]),
  ],
  p_sacks: () =>
    [
      [-0.28, 0.12, 0, 0],
      [0.02, 0.12, 0.08, 0.6],
      [0.3, 0.12, -0.05, 1.4],
      [-0.12, 0.32, 0.04, 0.3],
      [0.16, 0.32, 0, 2],
      [0.34, 0.12, 0.34, 0.9],
    ].map(([x, y, z, r], i) => X(new THREE.SphereGeometry(0.17, 7, 5), i % 2 ? '#cdb98c|6' : '#bda678|6', [x, y, z], [0, r, 0], [1.1, 0.78, 0.9])),
  p_rack: () => {
    const a = [b(TI, 1.2, 0.07, 0.07, 0.8, 0, 0.78, 0), b(TI, 0.08, 0.9, 0.08, 0.8, -0.55, 0, 0), b(TI, 0.08, 0.9, 0.08, 0.8, 0.55, 0, 0)];
    for (let i = 0; i < 5; i++)
      a.push(
        X(cyl(0.017, 0.017, 1.5, 4), C.wood, [-0.42 + i * 0.21, 0.72, 0.1], [-0.16, 0, 0]),
        X(con(0.035, 0.15, 4), '#8b949a|9', [-0.42 + i * 0.21, 1.52, -0.03], [-0.16, 0, 0]),
      );
    return a;
  },
});
// shapes used here for the first time are made with the others while the game starts
export const DRESS_SHAPES = [
  'p_table',
  'p_tub',
  'p_logs',
  'p_stump',
  'p_cabb',
  'p_bean',
  'p_flow',
  'p_dummy',
  'p_butt',
  'p_trough',
  'p_sacks',
  'p_rack',
  'p_fence',
  'p_hedge',
  'p_line',
  'p_hay',
  'p_cart',
  'p_wood',
  'p_crate',
  'p_barrel',
  'p_bench',
];

export class Dress {
  constructor() {
    this.list = [];
    this.run = null;
    this.key = null;
  }
  plan(w, wear, key) {
    if (this.key === key) return;
    this.key = key;
    this.run = this.make(w, wear);
  }
  work(ms) {
    if (!this.run) return false;
    const t = performance.now();
    while (performance.now() - t < ms) {
      const r = this.run.next();
      if (r.done) {
        this.run = null;
        return !!r.value;
      }
    }
    return false;
  }
  *make(w, wear) {
    const N = w.N,
      HF = w.HALF,
      g = w.ground,
      FN = N * 2,
      no = new Uint8Array(N * N),
      list = [],
      use = [],
      Q = [...w.pieces.values()];
    const id = (x, y) => {
      const i = Math.floor(x + HF),
        j = Math.floor(y + HF);
      return i < 1 || j < 1 || i >= N - 1 || j >= N - 1 ? -1 : j * N + i;
    };
    for (let t = 0; t < N * N; t++) {
      if (g[t] !== 0) no[t] = 1;
      if (t % 131072 === 131071) yield;
    }
    yield;
    let nq = 0;
    for (const q of Q) {
      if (++nq % 200 === 0) yield;
      if (q.kind === 'trap' && q.dead) continue;
      for (const t of q.tiles()) no[t] = 1;
      if (q.kind === 'gate') {
        const f = q.f();
        for (let s = -7; s <= 7; s += 0.5)
          for (let e = -1.5; e <= 1.5; e += 0.5) {
            const t = id(q.p.x + f.x * s + f.y * e, q.p.y + f.y * s - f.x * e);
            if (t >= 0) no[t] = 1;
          }
      }
    }
    yield;
    for (const t of w.trees || []) {
      const k = id(t.x, t.y);
      if (k >= 0) no[k] = 1;
    }
    yield;
    const worn = (x, y) =>
        wear ? wear[Math.min(FN - 1, Math.max(0, ((y + HF) * 2) | 0)) * FN + Math.min(FN - 1, Math.max(0, ((x + HF) * 2) | 0))] : 0,
      flat = (x, y) =>
        Math.abs(w.height({ x: x + 0.5, y }) - w.height({ x: x - 0.5, y })) + Math.abs(w.height({ x, y: y + 0.5 }) - w.height({ x, y: y - 0.5 })) <
        0.5;
    // is a turned field of w by d free, not on a way, not steep? Then it is taken
    const room = (x, y, a, W, D, path = 165) => {
      const c = Math.cos(a),
        s = Math.sin(a),
        T = [];
      for (let v = -D / 2; v <= D / 2 + 0.01; v += Math.min(0.9, D / 2))
        for (let u = -W / 2; u <= W / 2 + 0.01; u += Math.min(0.9, W / 2)) {
          const X = x + c * u + s * v,
            Y = y - s * u + c * v,
            t = id(X, Y);
          if (t < 0 || no[t] || worn(X, Y) > path) return false;
          T.push(t);
        }
      if (!flat(x, y)) return false;
      for (const t of T) no[t] = 1;
      return true;
    };
    const put = (k, x, y, a, s = 1, st, h) => list.push({ k, x, y, a, s, st, h }),
      L = (o, u, v) => {
        const s = Math.sin(o.a),
          c = Math.cos(o.a);
        return [o.x + c * u + s * v, o.y - s * u + c * v];
      },
      at = (o, k, u, v, r = 0, s = 1) => {
        const p = L(o, u, v);
        put(k, p[0], p[1], o.a + r, s);
      },
      job = (o, t, u, v, r = 0) => {
        const p = L(o, u, v);
        use.push({ t, x: p[0], y: p[1], a: o.a + r });
      };
    const fence = (o, W, D, gap = 0) => {
      for (const s of [-1, 1]) {
        const n = Math.round(W);
        for (let i = 0; i < n; i++) if (!(s > 0 && i === gap % n)) at(o, 'p_fence', ((i + 0.5) / n) * W - W / 2, (s * D) / 2, 0, W / n / 1.04);
        const m = Math.round(D);
        for (let i = 0; i < m; i++) at(o, 'p_fence', (s * W) / 2, ((i + 0.5) / m) * D - D / 2, H, D / m / 1.04);
      }
      job(o, 'lean', W / 2 - 0.6, D / 2 + 0.38, PI);
      if (W > 3) job(o, 'lean', -W / 2 + 0.9, -D / 2 - 0.38, 0);
    };
    // a small plot with one use. o = its middle and turn
    const plot = (o, k, h) => {
      switch (k) {
        case 'garden':
          fence(o, 4, 3, (h * 4) | 0);
          at(o, 'p_cabb', -0.85, -0.5, 0, 0.95);
          at(o, h < 0.5 ? 'p_bean' : 'p_cabb', 0.95, -0.7, h < 0.5 ? 0 : H, 0.85);
          at(o, 'p_flow', -0.8, 0.85);
          at(o, 'p_bean', 1.0, 0.35, 0, 0.8);
          job(o, 'weed', -0.85, 0.42, PI);
          job(o, 'weed', 0.9, -0.15, PI);
          job(o, 'hoe', 0.1, 0.9, PI * 0.8);
          break;
        case 'wash':
          at(o, 'p_line', 0, -0.7, 0.1, 1.15);
          at(o, 'p_line', 0.2, 0.55, -0.05, 1.15);
          at(o, 'p_tub', -1.7, 0.1, h * 3);
          job(o, 'tub', -1.7, 0.8, PI);
          job(o, 'hang', 0.2, 0.95, PI);
          job(o, 'hang', 0.4, -0.32, PI);
          break;
        case 'wood':
          at(o, 'p_logs', -0.5, -0.3, H, 1);
          at(o, 'p_stump', 1.0, 0.2, h * 6);
          at(o, 'p_wood', -0.6, 0.95, 0, 1.1);
          job(o, 'chop', 1.0, 0.78, PI);
          break;
        case 'hay':
          at(o, 'p_hay', -0.8, -0.2, h, 1.15);
          at(o, 'p_hay', 0.75, -0.5, h * 4, 0.95);
          if (h < 0.6) at(o, 'p_cart', 0.9, 1.1, 1.9, 1);
          job(o, 'hay', -0.1, 0.55, PI);
          break;
        case 'pen':
          fence(o, 4, 4, (h * 4) | 0);
          at(o, 'p_trough', 0.7, -1.1);
          at(o, 'p_hay', -1.2, -1.1, h, 0.7);
          use.push({ t: 'pen', x: o.x, y: o.y, a: h });
          break;
        case 'yard':
          at(o, 'p_dummy', -1.2, -0.8, 0);
          at(o, 'p_dummy', 0, -1.0, 0.2);
          at(o, 'p_butt', 1.3, -1.0, 0);
          at(o, 'p_rack', -0.4, 1.2, PI);
          break;
        case 'goods':
          at(o, 'p_crate', -1.0, -0.4, h);
          at(o, 'p_sacks', 0.1, -0.5, h * 3);
          at(o, 'p_barrel', 1.0, -0.3, h * 5);
          at(o, 'p_cart', -0.1, 1.0, 1.2 + h);
          job(o, 'load', 0.1, 0.12, PI);
          break;
        case 'flowers':
          for (const u of [-1.1, 1.1]) for (const v of [-0.95, 0.95]) at(o, 'p_flow', u, v, 0, 1.05);
          for (const u of [-1.5, -0.5, 0.5, 1.5]) for (const s of [-1, 1]) if (!(s > 0 && Math.abs(u) < 1)) at(o, 'p_hedge', u, s * 1.5, 0, 1.02);
          for (const v of [-1, 0, 1]) for (const s of [-1, 1]) at(o, 'p_hedge', s * 2.05, v * 1.0, H, 1.02);
          at(o, 'p_bench', 0, -0.95, 0);
          job(o, 'talk', 0, 0.1);
          break;
        case 'tables':
          at(o, 'p_table', -1.05, 0, 0.06);
          at(o, 'p_table', 1.05, 0.25, -0.09);
          for (const [u, v] of [
            [-1.05, 0],
            [1.05, 0.25],
          ])
            for (const s of [-1, 1]) for (const x of [-0.42, 0.36]) job(o, 'drink', u + x, v + s * 0.58, s > 0 ? PI : 0);
          break;
      }
    };
    const kinds = (q) =>
      ({
        smithy: ['wood', 'goods'],
        woodcutter: ['wood', 'wood'],
        sawmill: ['wood', 'wood'],
        market: ['goods', 'goods'],
        barracks: ['yard'],
        yard: ['yard'],
        stable: ['hay', 'pen'],
        tavern: ['tables'],
        inn: ['tables'],
        mill: ['goods', 'hay'],
        granary: ['goods'],
        storehouse: ['goods', 'goods'],
        farm: ['hay', 'pen'],
        bakery: ['wood', 'goods'],
        brewery: ['goods', 'wood'],
        chapel: ['flowers'],
        quarry: [],
        mine: [],
        well: ['wash'],
      })[q.sub] ||
      (q.kind === 'keep'
        ? ['flowers', 'goods']
        : q.sub === 'house'
          ? [
              ['garden', 'wash'],
              ['garden', 'wood'],
              ['wash', 'garden'],
              ['pen', 'garden'],
            ][q.id & 3]
          : []);
    yield* yards(w, { no, id, room, put, at, job });
    shores(w, put);
    // each house first: its own things against its walls, then a plot of its own beside or behind it
    const homes = Q.filter((q) => !q.dead && (q.kind === 'house' || q.kind === 'keep'));
    let st = 0;
    const plots = new Map();
    for (const q of homes) {
      if (++st % 4 === 0) yield;
      const o = { x: q.p.x, y: q.p.y, a: q.angle || 0 },
        h = (k) => hs(q.id, k),
        wd = q.w / 2,
        d = q.d / 2;
      const K = kinds(q);
      plots.set(q, 0);
      if (q.sub === 'tavern' || q.sub === 'inn')
        for (const [u, v] of [
          [0, d + 1.9],
          [wd + 2.4, 0.6],
          [-wd - 2.4, 0.6],
          [0, d + 2.9],
          [2.6, d + 2.2],
          [-2.6, d + 2.2],
          [3.2, d + 3.4],
          [-3.2, d + 3.4],
          [0, -d - 1.8],
        ]) {
          const p = L(o, u, v);
          if (room(p[0], p[1], o.a, 4.2, 1.7, 256)) {
            plot({ x: p[0], y: p[1], a: o.a }, 'tables', h(1));
            break;
          }
        }
      if (q.sub === 'house') {
        const F = [
          ['p_wood', -wd - 0.42, -0.2, H, 0.95],
          ['p_barrel', wd + 0.4, -0.5, 0, 0.9],
          ['p_crate', wd + 0.42, 0.5, 0.2, 0.9],
          ['p_flow', -wd * 0.55, d + 0.42, 0, 0.8],
          ['p_logs', 0, -d - 0.55, H, 0.75],
          ['p_flow', wd + 0.45, 0, H, 0.9],
          ['p_bench', wd * 0.55, d + 0.38, 0, 0.9],
        ];
        for (let i = 0; i < 3; i++) {
          const [k, u, v, r, s] = F[(q.id * 3 + i * 2 + ((h(i) * 2) | 0)) % F.length],
            p = L(o, u, v),
            t = id(p[0], p[1]);
          if (
            t < 0 ||
            (g[t] !== 0 && g[t] !== 7) ||
            no[t] === 2 ||
            Q.some(
              (z) => z !== q && !z.dead && z.kind !== 'trap' && Math.abs(z.p.x - p[0]) < z.w / 2 + 0.3 && Math.abs(z.p.y - p[1]) < z.d / 2 + 0.3,
            ) ||
            w.trees?.some((z) => Math.abs(z.x - p[0]) < 0.6 && Math.abs(z.y - p[1]) < 0.6)
          )
            continue;
          no[t] = 2;
          put(k, p[0], p[1], o.a + r, s);
        }
      }
      for (let n = 0; n < K.length; n++) {
        const k = K[n];
        if (k === 'tables') continue;
        for (const [u, v] of [
          [0, -d - 2.3],
          [wd + 2.6, -0.2],
          [-wd - 2.6, -0.2],
          [wd + 2.6, -d - 1.5],
          [-wd - 2.6, -d - 1.5],
          [0, -d - 3.6],
        ]) {
          const p = L(o, u, v);
          if (!room(p[0], p[1], o.a, k === 'wood' || k === 'hay' || k === 'goods' ? 3.4 : 4.1, k === 'pen' ? 4.1 : 3.1)) continue;
          plot({ x: p[0], y: p[1], a: o.a }, k, h(n + 5));
          plots.set(q, plots.get(q) + 1);
          break;
        }
      }
    }
    // the houses near each patch of 16 tiles, so that nobody asks all houses of the land
    const GN = Math.ceil(N / 16),
      by = Array.from({ length: GN * GN }, () => []),
      none = [];
    for (const q of homes) {
      const a = q.p.x + HF,
        b = q.p.y + HF;
      for (let v = Math.max(0, ((b - 14) / 16) | 0); v <= Math.min(GN - 1, ((b + 14) / 16) | 0); v++)
        for (let u = Math.max(0, ((a - 14) / 16) | 0); u <= Math.min(GN - 1, ((a + 14) / 16) | 0); u++) by[v * GN + u].push(q);
    }
    const around = (i, j) => by[(j >> 4) * GN + (i >> 4)] || none;
    // then the empty green that lies among houses: common land with a use
    for (let j = 2; j < N - 2; j += 2) {
      if (j % 8 === 2) yield;
      for (let i = 2; i < N - 2; i += 2) {
        const homes = around(i, j);
        if (homes.length < 2) {
          i |= 15;
          i--;
          continue;
        }
        if (no[j * N + i]) continue;
        const x = i + 0.5 - HF,
          y = j + 0.5 - HF;
        let b1 = null,
          bd = 100,
          n = 0;
        for (const q of homes) {
          const d = (q.p.x - x) ** 2 + (q.p.y - y) ** 2;
          if (d < 170) n++;
          if (d < bd) {
            bd = d;
            b1 = q;
          }
        }
        if (!b1 || n < 2) continue;
        const r = hs(i, j);
        if (r > 0.62) continue;
        const a = (b1.angle || 0) + (hs(j, i) < 0.5 ? 0 : H),
          f = kinds(b1),
          k =
            f.length && hs(i + 3, j) < 0.35
              ? f[((r * 9) | 0) % f.length]
              : ['garden', 'wash', 'hay', 'garden', 'pen', 'wood', 'flowers'][(hs(i, j + 5) * 7) | 0];
        if (k === 'tables') continue;
        if (!room(x, y, a, 4.4, k === 'pen' ? 4.4 : 3.4, 120)) continue;
        plot({ x, y, a }, k, hs(i + 7, j));
      }
    }
    // where the ground is worn people walk and meet
    if (wear)
      for (let j = 2; j < N - 2; j++) {
        if (j % 16 === 2) yield;
        for (let i = 2 + (j & 1); i < N - 2; i += 2) {
          const homes = around(i, j);
          if (!homes.length) {
            i = (i | 15) - 1 + (j & 1);
            continue;
          }
          if (g[j * N + i] !== 0 || hs(i, j + 9) > 0.2 || wear[(j * 2 + 1) * FN + i * 2 + 1] < 135) continue;
          const x = i + 0.5 - HF,
            y = j + 0.5 - HF;
          if (
            homes.some((q) => Math.abs(q.p.x - x) < q.w / 2 + 0.4 && Math.abs(q.p.y - y) < q.d / 2 + 0.4) ||
            !homes.some((q) => (q.p.x - x) ** 2 + (q.p.y - y) ** 2 < 64)
          )
            continue;
          const h = hs(i + 2, j);
          use.push({ t: h < 0.45 ? 'talk' : 'walk', x, y, a: h * 40 });
        }
      }
    // houses grow modern by themselves: what lies near them goes with them
    const eras = new Map(),
      era = (x, y) => {
        const i = Math.floor(x + HF),
          j = Math.floor(y + HF),
          k = (j >> 4) * GN + (i >> 4);
        if (!eras.has(k)) {
          const E = (by[k] || none).map((q) => (q.sub === 'house' ? q.era || 0 : -1)).filter((e) => e >= 0).sort((a, b) => a - b); // prettier-ignore
          eras.set(k, E.length ? E[E.length >> 1] : -1);
        }
        return eras.get(k);
      };
    yield;
    let late = 0;
    for (let i = 0; i < list.length; i++) {
      const q = list[i],
        e = era(q.x, q.y),
        k = late_thing(q.k, e, q.x * 3.1 + q.y * 1.7, w.places?.get?.('home')?.look);
      if (k !== q.k) ((q.k = k), late++);
    }
    if (late) list.splice(0, list.length, ...list.filter((q) => q.k));
    use.splice(0, use.length, ...use.filter((u) => u.t !== 'pen' ? late_job(u.t, era(u.x, u.y)) : era(u.x, u.y) < 4)); // prettier-ignore
    this.list = list;
    beds.set(w, { n: (beds.get(w)?.n || 0) + 1, list, use });
    return true;
  }
}
