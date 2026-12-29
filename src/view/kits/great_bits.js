// Tools for the great works and huge projects of the later ages (view/ages/great_1_4.js, great_5_7.js): walls that are half built, arcades, ring roofs, rafters,
// statues, hedges, water, rock, engines and cranes. All draw with the Maker of build_gunpowder.js: y up, the front is +z, a wall stands in z = 0 and goes inwards.
//   works(id, spec)   registers the shapes of one work in kit.js as gw_<id>_<part>_<stage>, made when first drawn. spec = see great_1_4.js
import { G, slot } from '../kit.js';
import { Maker, PI, H, IRON, DARK, GOLD, GLASS, arc, win, wheel, style } from './build_gunpowder.js';
export const C1 = '#ff00f1|6', // the two colours of whoever owns the work
  C2 = '#ff00f2|6',
  WATER = '#17404a|31', // moves and mirrors the sky: surface 31 of build_modern.js
  FOAM = '#e6f0ef|0',
  ROCK = '#8b8374|10',
  PALE = '#c79a63|1',
  OAK = '#7a5636|1',
  LEAD = '#5d6b75|9|0.6',
  HEDGE = '#4a6b33|7',
  STONE = '#cfc4ab|4|1.5',
  TRIM = '#e8e0ce|3';
export class Big extends Maker {
  chunk(m, j) {
    const c = super.chunk(m, j),
      s = m.startsWith('#ff00f1') ? 4 : m.startsWith('#ff00f2') ? 5 : 0;
    if (s) {
      c.sl = s;
      c.c = [1, 1, 1];
    }
    return c;
  }
  // as kit.js wants it: one list of shapes, each with its colour slot. cap = most triangles
  list(cap) {
    const all = this.ch,
      n = all.reduce((a, c) => a + c.P.length / 9, 0),
      out = [];
    // far away the outline counts: what stands highest stays
    if (n > cap) {
      const hi = Math.max(...all.map((c) => c.P[1] || 0));
      for (const c of all) {
        if (c.P[1] > hi * 0.72) c.area *= 5;
        if (c.mt > 15 && c.mt < 21) c.area *= 3; // windows and light: a front never goes blind
      }
    }
    for (const s of [0, 4, 5]) {
      this.ch = all.filter((c) => (c.sl || 0) === s && c.P.length);
      if (this.ch.length) out.push(slot(this.geo(s || n <= cap ? 1e9 : cap), s));
    }
    this.ch = all;
    return out;
  }
}
export const look = (region, k = 0) => style({ region, c1: '#ff00f1', c2: '#ff00f2' }, k);
export const FAR = 1500; // triangles of one work for the far picture
export function works(id, W) {
  const most = Math.max(...[2, 3, 4, 5, 6, 7, 8, 9].map((s) => W.parts.filter((p) => s >= p[0] && s <= (p[3] || 9)).length)); // parts to be seen at once
  W.parts.forEach(([from, to, fn], i) => {
    for (let s = from; s <= to; s++) {
      const name = `gw_${id}_${i}_${s}`,
        make = (far) => {
          const b = new Big(far, id.length * 13 + i * 5 + 3, W.eco || 0);
          fn(b, s);
          if (W.sky)
            for (const c of b.ch) {
              const v = c.mt === 11 && c.P.length < 19 ? b.r() : 1;
              if (v < 0.66)
                Object.assign(c, { mt: v < 0.22 ? 16 : 20, c: (v < 0.4 ? [0.1, 0.2, 0.26] : [0.17, 0.31, 0.38]).map((x) => x * (0.92 + v * 0.3)) }); // glass walls of build_modern.js: sky by day, light by night
            }
          return b;
        };
      G[name] = () => make(false).list(1e9);
      G[name + '_far'] = () => make(true).list(Math.round(FAR / Math.max(1.5, most * 0.62)));
    }
  });
  W.id = id;
  return W;
}
// the shapes a work shows at a stage
export const shapes_at = (id, W, s) =>
  W.parts.map(([from, to, , last], i) => (s >= from && s <= (last || 9) ? `gw_${id}_${i}_${Math.min(s, to)}` : '')).filter(Boolean);

// ---------------------------------------------------------------- shapes of the ages of glass (5 to 7)
// Surfaces 16 to 34 (S in build_modern.js) count their windows in uv: pu, pv say how many there are along and up.
// a curved sheet: f(u, v) -> [x, y, z], u from left to right and v upwards as seen from outside. flip: seen from the other side, both: from either
export function surf(b, f, nu, nv, m, o = {}) {
  if (b.far) {
    nu = o.fu ?? Math.max(3, Math.ceil(nu / 2.6));
    nv = o.fv ?? Math.max(1, Math.ceil(nv / 2.6));
  }
  const c = b.chunk(m, o.j ?? 0.02),
    pu = o.pu ?? 1,
    pv = o.pv ?? 1,
    e = 1e-3,
    grid = [];
  if (o.pu !== undefined) c.ou = Math.floor(c.ou);
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]],
    X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv,
        // the slope is taken a little inside, so that a point where the sheet closes still has one
        a = Math.min(0.996, Math.max(0.004, u)),
        d = Math.min(0.996, Math.max(0.004, v)),
        n = X(sub(f(a + e, d), f(a - e, d)), sub(f(a, d + e), f(a, d - e))),
        l = Math.hypot(...n) || 1;
      grid.push([f(u, v), n.map((x) => x / l), [u * pu, v * pv]]);
    }
  const put = (A, B, C, back) => {
    const k = X(sub(B[0], A[0]), sub(C[0], A[0])),
      ar = Math.hypot(...k) / 2;
    if (ar < 1e-6) return;
    c.area += ar;
    const s = back ? (n) => n.map((x) => -x) : (n) => n;
    if (back) b.tri(c, A[0], C[0], B[0], s(A[1]), s(C[1]), s(B[1]), A[2], C[2], B[2]);
    else b.tri(c, A[0], B[0], C[0], A[1], B[1], C[1], A[2], B[2], C[2]);
  };
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      if (o.no?.(i, j)) continue;
      const w = nu + 1,
        [A, B, C, D] = [grid[j * w + i], grid[j * w + i + 1], grid[(j + 1) * w + i + 1], grid[(j + 1) * w + i]];
      if (!o.flip || o.both) (put(A, B, C), put(A, C, D));
      if (o.flip || o.both) (put(A, B, C, 1), put(A, C, D, 1));
    }
  return c;
}
// a tube along points [x, y, z]; r a number or r(t), n sides
export function tube(b, pts, r, n, m, o = {}) {
  const R = typeof r === 'function' ? r : () => r,
    k = pts.length - 1,
    at = (t) => {
      const x = Math.min(k - 1e-6, Math.max(0, t * k)),
        i = Math.floor(x),
        q = x - i,
        P = (j) => pts[Math.min(k, Math.max(0, j))];
      return [0, 1, 2].map((a) => {
        const [p0, p1, p2, p3] = [P(i - 1)[a], P(i)[a], P(i + 1)[a], P(i + 2)[a]];
        return 0.5 * (2 * p1 + (p2 - p0) * q + (2 * p0 - 5 * p1 + 4 * p2 - p3) * q * q + (3 * p1 - p0 - 3 * p2 + p3) * q * q * q);
      });
    },
    un = (v) => {
      const l = Math.hypot(...v) || 1;
      return v.map((x) => x / l);
    },
    X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
    up = o.up || [0.13, 0.05, 1]; // no tube may run along this
  return surf(
    b,
    (u, v) => {
      const p = at(v),
        T = un(at(Math.min(1, v + 0.01)).map((x, i) => x - at(Math.max(0, v - 0.01))[i])),
        N = un(X(up, T)),
        B = X(T, N),
        q = u * 2 * PI,
        l = R(v);
      return p.map((x, i) => x + l * (Math.cos(q) * N[i] + Math.sin(q) * B[i]));
    },
    n,
    o.n || k * 3,
    m,
    { fu: 4, ...o },
  );
}
// a ring lying at height y; tilt it with b.at
export const torus = (b, R, r, y, m, n = 28, k = 8, o = {}) =>
  surf(
    b,
    (u, v) => {
      const a = (o.a0 ?? 0) + ((o.a1 ?? 2 * PI) - (o.a0 ?? 0)) * u,
        q = v * 2 * PI,
        e = R - Math.cos(q) * r;
      return [Math.sin(a) * e, y - Math.sin(q) * r * (o.high ?? 1), Math.cos(a) * e];
    },
    n,
    k,
    m,
    { fv: 3, fu: Math.max(8, Math.ceil(n / 2.4)), ...o },
  );
export const ball = (b, x, y, z, r, m, n = 14, o = {}) =>
  surf(
    b,
    (u, v) => {
      const a = u * 2 * PI,
        q = ((o.v0 ?? 0) + (1 - (o.v0 ?? 0)) * v - 0.5) * PI;
      return [x + Math.sin(a) * Math.cos(q) * r, y + Math.sin(q) * r * (o.high ?? 1), z + Math.cos(a) * Math.cos(q) * r];
    },
    n,
    Math.ceil(n * 0.55),
    m,
    { fu: 6, fv: 3, ...o },
  );
// rings of the same number of corners [x, y, z], one over the other: flat faces, open or closed at the ends. win: [windows along a side of length 1, windows up in all]
export function loft(b, rings, m, o = {}) {
  const n = rings[0].length,
    c = b.chunk(m, o.j ?? 0.02),
    J = rings.length - 1;
  if (o.win) c.ou = Math.floor(c.ou);
  for (let j = 0; j < J; j++)
    for (let i = 0; i < n; i++) {
      if (o.no?.(i, j)) continue;
      const k = (i + 1) % n,
        [A, B, C, D] = [rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]],
        L = Math.max(1, Math.round(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) * (o.win?.[0] || 1))),
        U = o.win && [[i * 7, (j / J) * o.win[1]], [i * 7 + L, (j / J) * o.win[1]], [i * 7 + L, ((j + 1) / J) * o.win[1]], [i * 7, ((j + 1) / J) * o.win[1]]]; // prettier-ignore
      const l = Math.hypot(C[0] - D[0], C[1] - D[1], C[2] - D[2]);
      if (l < 1e-4) b.face(c, [A, B, C], 0, U?.slice(0, 3));
      else if (o.bent) {
        b.face(c, [A, B, C], 0, U && [U[0], U[1], U[2]]);
        b.face(c, [A, C, D], 0, U && [U[0], U[2], U[3]]);
      } else b.face(c, [A, B, C, D], 0, U);
    }
  if (o.top !== 0) b.poly(rings[J], o.top || m);
  if (o.bot) b.poly([...rings[0]].reverse(), o.bot === 1 ? m : o.bot);
}
// a rectangle with its corners cut off
export const oct = (w, d, c, y = 0, x = 0, z = 0) =>
  [[c - w / 2, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, c - d / 2], [w / 2 - c, -d / 2], [c - w / 2, -d / 2], [-w / 2, c - d / 2], [-w / 2, d / 2 - c]].map(([a, e]) => [a + x, y, e + z]); // prettier-ignore
export const gon = (n, r, y = 0, a0 = 0, x = 0, z = 0) =>
  Array.from({ length: n }, (_, i) => [x + Math.sin(a0 + (i / n) * 2 * PI) * r, y, z + Math.cos(a0 + (i / n) * 2 * PI) * r]);
// a block with cut corners from p to q: [w, d] at its foot and at its head. For limbs, arms of cranes, machines
export function limb(b, p, q, [w, d], [e, f], m, o = {}) {
  const D = q.map((v, i) => v - p[i]),
    l = Math.hypot(...D),
    Y = D.map((v) => v / l),
    F = o.front || [0, 0, 1],
    X = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  let A = X(Y, F);
  const al = Math.hypot(...A) || 1;
  A = A.map((v) => v / al);
  const Z = X(A, Y),
    R = (u, w, d) => oct(w, d, Math.min(w, d) * (o.cut ?? 0.24)).map(([x, , z]) => p.map((v, i) => v + Y[i] * l * u + A[i] * x + Z[i] * z));
  loft(b, o.mid ? [R(0, w * 0.8, d * 0.8), R(o.mid, w, d), R(1, e, f)] : [R(0, w, d), R(1, e, f)], m, { bot: 1, ...o });
}
// everything fn draws, k times as large, seen from where the Maker stands
export function sized(b, k, fn) {
  const n = b.ch.length,
    o = b.p(0, 0, 0);
  fn();
  for (const c of b.ch.slice(n)) {
    for (let i = 0; i < c.P.length; i++) c.P[i] = o[i % 3] + (c.P[i] - o[i % 3]) * k;
    c.area *= k * k;
  }
}

// ---------------------------------------------------------------- walls
export const sides = (b, w, d, fn, which = 'fblr') => {
  if (which.includes('f')) b.at(0, 0, d / 2, 0, () => fn(w, 'f'));
  if (which.includes('b')) b.at(0, 0, -d / 2, PI, () => fn(w, 'b'));
  if (which.includes('r')) b.at(w / 2, 0, 0, H, () => fn(d, 'r'));
  if (which.includes('l')) b.at(-w / 2, 0, 0, -H, () => fn(d, 'l'));
};
const RAG = [0, 0.55, 0.2, 1, 0.45, 0.8, 0.1];
// rag: the top is not finished, its courses end in steps
export function wall(b, W, y, h, t, m, o = {}) {
  if (h <= 0) return;
  if (!o.rag || b.far) return b.box(o.x || 0, y, -t / 2, W, h - (o.rag || 0) * 0.4, t, m, { f: 'fblrt' });
  const n = Math.max(3, Math.round(W / 1.25)),
    e = (W * 7) | 0;
  for (let i = 0; i < n; i++)
    b.box((o.x || 0) + ((i + 0.5) / n - 0.5) * W, y, -t / 2, W / n, Math.max(0.15, h - RAG[(i * 3 + e) % 7] * o.rag), t, m, { f: 'fblrt', j: 0.02 });
}
// four walls round w x d, open above
export const shell = (b, w, d, y, h, t, m, o = {}) =>
  sides(b, w, d, (W, s) => wall(b, s === 'l' || s === 'r' ? W - 2 * t : W, y, h, t, m, o), o.sides || 'fblr');
export const plate = (b, w, d, m, y = 0.14, x = 0, z = 0) => b.box(x, -0.8, z, w, 0.8 + y, d, m, { f: 'fblrt' });
// what a building begins with: trenches with their first stones
export function footing(b, w, d, t = 0.8, y = 0.55) {
  shell(b, w, d, -0.4, y + 0.4, t, '#a89e8a|4');
  shell(b, w - 0.24, d - 0.24, y, 0.18, t - 0.24, '#c2b79f|4', { rag: 0.12 });
}
// n open arches in a wall of width W, thickness t; the arch is cut right through
export function arcade(b, W, n, y, h, t, m, o = {}) {
  const P = W / n,
    a = P - 2 * (o.pier ?? 0.24),
    top = h - (o.head ?? 0.4),
    x0 = o.x || 0;
  if (b.far) {
    b.box(x0, y, -t / 2, W, h, t, m, { f: 'fbt' });
    const k = Math.min(n, 5);
    if (!o.shut) for (let i = 0; i < k; i++) b.plate(x0 + ((i + 0.5) / k - 0.5) * W, y, (W / k) * 0.62, top, DARK, 0.03);
    return;
  }
  for (let i = 0; i < n; i++) {
    if (o.no?.(i)) continue;
    const x = x0 + ((i + 0.5) / n - 0.5) * W,
      q = arc(x, y, a, top, o.kind ?? 1, o.n || 7),
      L = x - P / 2,
      R = x + P / 2;
    b.slab([[L, y], q[0], ...q.slice(2).reverse(), q[1], [R, y], [R, y + h], [L, y + h]], -t, 0, m, {
      skip: (u, v) => (Math.abs(u[0] - L) < 1e-4 && Math.abs(v[0] - L) < 1e-4) || (Math.abs(u[0] - R) < 1e-4 && Math.abs(v[0] - R) < 1e-4),
    });
    if (o.key) {
      b.slab(
        [
          [x - 0.09, y + top - 0.06],
          [x + 0.09, y + top - 0.06],
          [x + 0.14, y + top + 0.28],
          [x - 0.14, y + top + 0.28],
        ],
        0,
        0.09,
        o.key,
        { noback: 1 },
      );
      for (const s of [-1, 1]) b.box(x + s * (P / 2 - 0.01), y + top - a / 2 - 0.05, 0.03, 0.5, 0.12, 0.1, o.key, { f: 'ft' });
    }
  }
  if (o.ends)
    for (const s of [-1, 1])
      b.poly(
        (s > 0
          ? [
              [0, 0],
              [-t, 0],
              [-t, h],
              [0, h],
            ]
          : [
              [-t, 0],
              [0, 0],
              [0, h],
              [-t, h],
            ]
        ).map(([z, v]) => [x0 + (s * W) / 2, y + v, z]),
        m,
      );
}
// a rectangle to run a moulding round; its outside is to the right of the way
export const box4 = (w, d, x = 0, z = 0) => [
  [x - w / 2, z + d / 2],
  [x + w / 2, z + d / 2],
  [x + w / 2, z - d / 2],
  [x - w / 2, z - d / 2],
];
// a cornice with a real profile round w x d
export function cornice(b, w, d, y, k = 1, m = TRIM) {
  if (b.far) return b.box(0, y, 0, w + 0.5 * k, 0.4 * k, d + 0.5 * k, m, { f: 'fblr' });
  const sec = [
    [0, 0],
    [0.09, 0.05],
    [0.09, 0.15],
    [0.27, 0.27],
    [0.27, 0.38],
    [-0.12, 0.42],
  ].map((p) => [p[0] * k, y + p[1] * k]);
  b.sweep(box4(w, d), sec, m, { loop: 1 });
}
export const pilasters = (b, W, n, y, h, m = TRIM, w = 0.26, o = {}) => {
  if (b.far) return;
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * (W - w);
    if (o.no?.(i)) continue;
    b.box(x, y, 0.05, w, h, 0.1, m, { f: 'flr' });
    b.box(x, y + h - 0.2, 0.07, w + 0.12, 0.2, 0.16, m, { f: 'flru' });
    b.box(x, y, 0.07, w + 0.1, 0.22, 0.16, m, { f: 'flrt' });
  }
};
export const colonnade = (b, S, W, n, y, h, r, d = 0.5, m = TRIM) => {
  for (let i = 0; i < n; i++) pillar(b, ((i + 0.5) / n - 0.5) * W, y, -d / 2, r, h - 0.42, m);
  b.box(0, y + h - 0.42, -d / 2, W, 0.42, d, m, { f: 'fblrtu' });
};
// a round column with foot and head; part = how much of it stands (0..1)
export function pillar(b, x, y, z, r, h, m = TRIM, part = 1) {
  if (b.far) return b.cyl(x, y, z, r, r * 0.9, h * part, 4, m, { cap: part < 1 ? 1 : 0 });
  b.box(x, y, z, r * 2.7, r * 0.6, r * 2.7, m, { f: 'fblrt' });
  const pr = [
    [r * 1.25, r * 0.6],
    [r * 1.02, r * 0.95],
    [r, h * 0.4 * part],
    [r * 0.84, (h - r * 1.5) * part],
  ];
  if (part < 1) b.lathe(x, y, z, [...pr, [0, (h - r * 1.5) * part]], 8, m, { flat: false });
  else {
    b.lathe(x, y, z, [...pr, [r * 1.3, h - r * 0.7]], 8, m, { flat: false });
    b.box(x, y + h - r * 0.7, z, r * 2.8, r * 0.7, r * 2.8, m, { f: 'fblr' });
  }
}
// balustrade along W
export function rail(b, W, y, m = TRIM, o = {}) {
  b.box(0, y + 0.42, -0.1, W, 0.1, 0.24, m, { f: 'fbtlr' });
  if (b.far) return b.box(0, y, -0.1, W, 0.42, 0.16, m, { f: 'fb' });
  const n = Math.max(1, Math.round(W / (o.step || 0.55) / (1 + b.eco * 0.35)));
  for (let i = 0; i < n; i++) b.box(((i + 0.5) / n - 0.5) * W, y, -0.1, 0.14, 0.42, 0.14, m, { f: 'fblr' });
  for (const s of [-1, 1]) b.box((s * (W - 0.3)) / 2, y, -0.1, 0.34, 0.62, 0.34, m);
}

// ---------------------------------------------------------------- roofs
// slopes that go in from w x d by steps [inset, height]; the last ring is closed with a flat top
export function hips(b, w, d, y, prof, m, o = {}) {
  const R = (i) => box4(w - 2 * i, d - 2 * i);
  for (let i = 0; i < prof.length - 1; i++) {
    const [a, h] = prof[i],
      [e, g] = prof[i + 1],
      p = R(a),
      q = R(e),
      c = b.chunk(o.mats?.[i] || m, 0.02);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      b.face(c, [
        [p[k][0], y + h, p[k][1]],
        [p[n][0], y + h, p[n][1]],
        [q[n][0], y + g, q[n][1]],
        [q[k][0], y + g, q[k][1]],
      ]);
    }
  }
  const [a, h] = prof.at(-1);
  if (d - 2 * a > 0.02 && w - 2 * a > 0.02)
    b.poly(
      R(a).map((p) => [p[0], y + h, p[1]]),
      o.top || m,
    );
}
// the same as bare timbers
export function hipFrame(b, w, d, y, prof, o = {}) {
  const P = (k, i, u) => {
      const [a, h] = prof[i],
        p = box4(w - 2 * a, d - 2 * a),
        q = p[(k + 1) % 4];
      return [p[k][0] + (q[0] - p[k][0]) * u, y + h, p[k][1] + (q[1] - p[k][1]) * u];
    },
    t = o.t || 0.15;
  for (let i = 0; i < prof.length; i++) for (let k = 0; k < 4; k++) b.bar(P(k, i, 0), P(k, i, 1), t, i ? OAK : PALE);
  for (let k = 0; k < 4; k++) {
    const n = Math.max(1, Math.round((k % 2 ? d : w) / (b.far ? 4 : o.step || 1.3)));
    for (let j = 0; j < n; j++) for (let i = 0; i < prof.length - 1; i++) b.bar(P(k, i, j / n), P(k, i + 1, j / n), t, PALE);
  }
}
// a ridge that runs round a court: w x d is the line of the ridge, e half the depth of the wings
export const ringRoof = (b, w, d, e, y, h, m) =>
  b.sweep(
    box4(w, d),
    [
      [e + 0.25, y - 0.1],
      [e * 0.5, y + h * 0.55],
      [0, y + h],
      [-e * 0.5, y + h * 0.55],
      [-e - 0.25, y - 0.1],
    ],
    m,
    { loop: 1 },
  );
export function ringFrame(b, w, d, e, y, h) {
  sides(b, w, d, (W) => {
    const n = Math.max(2, Math.round(W / (b.far ? 4 : 1.25)));
    b.bar([-W / 2, y + h, 0], [W / 2, y + h, 0], 0.16, OAK);
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * W;
      for (const s of [-1, 1]) b.bar([x, y, s * e], [x, y + h, 0], 0.13, PALE);
      if (!b.far) b.bar([x, y + h * 0.45, -e * 0.55], [x, y + h * 0.45, e * 0.55], 0.1, OAK);
    }
  });
}
// pairs of rafters under a ridge along x
export function rafters(b, w, d, y, h, step = 1.2) {
  const n = Math.max(1, Math.round(w / (b.far ? step * 3 : step)));
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * w;
    for (const s of [-1, 1]) b.bar([x, y, (s * d) / 2], [x, y + h, 0], 0.15, PALE);
    b.bar([x, y + 0.05, -d / 2], [x, y + 0.05, d / 2], 0.14, OAK);
    if (!b.far) {
      b.bar([x, y + 0.05, 0], [x, y + h, 0], 0.12, OAK);
      b.bar([x, y + h * 0.5, -d / 4], [x, y + h * 0.5, d / 4], 0.1, PALE);
    }
  }
  b.bar([-w / 2, y + h, 0], [w / 2, y + h, 0], 0.17, OAK);
  if (!b.far) for (const s of [-1, 1]) b.bar([-w / 2, y + h * 0.5, (s * d) / 4], [w / 2, y + h * 0.5, (s * d) / 4], 0.11, PALE);
}
// a gable roof with its ridge along x, two slopes with an edge, and its two gables
export function gabled(b, w, d, y, h, m, wm, o = {}) {
  const v = o.ov ?? 0.3,
    k = h / (d / 2),
    c = b.chunk(m, 0.02);
  for (const s of [-1, 1]) {
    const A = [(-s * (w + v)) / 2, y + 0.07 - v * k * 0.6, s * (d / 2 + v * 0.6)],
      B = [(s * (w + v)) / 2, A[1], A[2]],
      T = y + 0.07 + h;
    b.face(c, [A, B, [B[0], T, 0], [A[0], T, 0]]);
    if (!b.far) b.box(0, A[1] - 0.13, A[2] - s * 0.03, w + v, 0.14, 0.08, o.edge || OAK);
    if (wm)
      b.poly(
        [
          [(s * w) / 2, y, (s * d) / 2],
          [(s * w) / 2, y, (-s * d) / 2],
          [(s * w) / 2, y + h - 0.03, 0],
        ],
        wm,
      );
  }
  if (!b.far) b.box(0, y + h - 0.05, 0, w + v, 0.13, 0.2, o.ridge || '#6f6a62|4', { f: 'fblrt' });
}

// ---------------------------------------------------------------- things
export const ring = (n, f, a0 = 0) => {
  for (let i = 0; i < n; i++) {
    const q = a0 + (i / n) * 2 * PI;
    f(Math.sin(q), Math.cos(q), q, i);
  }
};
// a figure on a plinth. pose 0 cloak and staff, 1 arm raised, 2 bowed over a sword
export function statue(b, x, y, z, k = 1, m = TRIM, ry = 0, pose = 0) {
  b.at(x, y, z, ry, () => {
    b.box(0, 0, 0, 0.6 * k, 0.36 * k, 0.6 * k, '#b5aa94|4', { in: 0.05 * k });
    b.at(0, 0.36 * k, 0, 0, () => {
      b.lathe(0, 0, 0, [[0.2 * k, 0], [0.14 * k, 0.42 * k], [0.12 * k, 0.56 * k], [0.19 * k, 0.86 * k], [0.06 * k, 1.0 * k], [0, 1.02 * k]], 7, m, { flat: false, soft: 1 }); // prettier-ignore
      b.lathe(0, (pose === 2 ? 0.94 : 0.99) * k, (pose === 2 ? 0.07 : 0.01) * k, [[0, 0], [0.1 * k, 0.08 * k], [0.08 * k, 0.2 * k], [0, 0.26 * k]], 6, m, { flat: false, soft: 1 }); // prettier-ignore
      if (b.far) return;
      const A = (s, p, q) => {
        b.bar([s * 0.17 * k, 0.84 * k, 0], p, 0.09 * k, m);
        b.bar(p, q, 0.075 * k, m);
      };
      if (pose === 1) {
        A(1, [0.32 * k, 1.05 * k, 0.05 * k], [0.36 * k, 1.42 * k, 0.1 * k]);
        A(-1, [-0.28 * k, 0.62 * k, 0.05 * k], [-0.16 * k, 0.5 * k, 0.2 * k]);
        b.bar([0.36 * k, 1.3 * k, 0.1 * k], [0.36 * k, 1.75 * k, 0.1 * k], 0.06 * k, GOLD);
      } else if (pose === 2) {
        for (const s of [-1, 1]) A(s, [s * 0.24 * k, 0.62 * k, 0.12 * k], [0, 0.55 * k, 0.24 * k]);
        b.bar([0, 0, 0.26 * k], [0, 0.62 * k, 0.26 * k], 0.06 * k, m);
        b.bar([-0.12 * k, 0.46 * k, 0.26 * k], [0.12 * k, 0.46 * k, 0.26 * k], 0.05 * k, m);
      } else {
        A(1, [0.28 * k, 0.64 * k, 0.06 * k], [0.26 * k, 0.8 * k, 0.24 * k]);
        A(-1, [-0.27 * k, 0.62 * k, 0], [-0.12 * k, 0.56 * k, 0.17 * k]);
        b.bar([0.26 * k, 0, 0.25 * k], [0.26 * k, 1.35 * k, 0.25 * k], 0.045 * k, m);
      }
    });
  });
}
export const hedge = (b, path, w, h, m = HEDGE, o = {}) =>
  b.sweep(
    path,
    [
      [w / 2, 0],
      [w * 0.44, h * 0.85],
      [w * 0.28, h],
      [-w * 0.28, h],
      [-w * 0.44, h * 0.85],
      [-w / 2, 0],
    ],
    m,
    o,
  );
// clipped bushes: 0 cone, 1 balls, 2 spiral
export function topiary(b, x, z, h, kind = 0, y = 0) {
  if (kind === 1 && !b.far) {
    b.cyl(x, y, z, 0.05, 0.05, h * 0.95, 4, '#6e5138|12', { cap: 0 });
    for (const [r, u] of [[0.26, 0.1], [0.2, 0.46], [0.13, 0.76]])
      b.lathe(x, y + h * u, z, [[0, 0], [r * h * 0.75, r * h * 0.45], [r * h * 0.75, r * h * 1.0], [0, r * h * 1.45]], 7, HEDGE, { flat: false, soft: 1 }); // prettier-ignore
    return;
  }
  if (kind === 2 && !b.far) {
    for (let i = 0; i < 5; i++) {
      const r = h * (0.24 - i * 0.042);
      b.lathe(x + Math.sin(i * 2) * 0.05 * h, y + h * i * 0.19, z + Math.cos(i * 2) * 0.05 * h, [[r * 0.6, 0], [r, h * 0.07], [r * 0.45, h * 0.2]], 7, HEDGE, { flat: false }); // prettier-ignore
    }
    return;
  }
  b.lathe(x, y, z, [[h * 0.2, 0], [h * 0.24, h * 0.12], [h * 0.06, h * 0.93], [0, h]], b.far ? 4 : 8, HEDGE, { flat: false, soft: 1 }); // prettier-ignore
}
export function basin(b, x, z, r, y, m = TRIM, water = 1, n = 16) {
  b.lathe(x, y, z, [[r + 0.22, 0], [r + 0.18, 0.12], [r + 0.26, 0.3], [r + 0.22, 0.4], [r - 0.05, 0.4], [r - 0.08, 0.05]], n, m, { flat: false }); // prettier-ignore
  b.lathe(x, y + (water ? 0.26 : 0.04), z, [[r - 0.05, 0], [0, 0.005]], n, water ? WATER : '#8a7a5c|8', { flat: false }); // prettier-ignore
}
// standing or running water inside the outline pts [x, z]: pale at the bank, dark in the middle, ripples along the way it runs (turn: 0 = to the front).
export function pond(b, pts, y, turn = 0, n = 14) {
  const mid = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]),
    R = (k, dy) => pts.map(([x, z]) => [mid[0] + (x - mid[0]) * k, y + dy, mid[1] + (z - mid[1]) * k]);
  b.poly(R(1, 0), '#2f5a5e|31');
  if (b.far) return;
  b.poly(R(0.9, 0.012), '#1d4850|31');
  b.poly(R(0.68, 0.024), '#0e323e|31');
  const inside = (x, z) => pts.reduce((o, p, i) => { const q = pts[(i + 1) % pts.length]; return p[1] > z !== q[1] > z && x < ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]) + p[0] ? !o : o; }, false), // prettier-ignore
    w = Math.max(...pts.map((p) => Math.abs(p[0] - mid[0]))),
    d = Math.max(...pts.map((p) => Math.abs(p[1] - mid[1])));
  for (let i = 0; i < n; i++) {
    const x = mid[0] + (b.r() * 2 - 1) * w,
      z = mid[1] + (b.r() * 2 - 1) * d,
      l = 0.35 + b.r() * 0.6,
      e = 0.04 + b.r() * 0.05,
      s = Math.sin(turn),
      c = Math.cos(turn),
      P = (a, q) => [x + c * a + s * q, y + 0.036, z - s * a + c * q];
    if (![P(0, l), P(0, -l), P(0.3, 0), P(-0.3, 0)].every((v) => inside(v[0], v[2]))) continue;
    b.poly([P(0, l), P(e, 0.1), P(0, -l), P(-e, -0.1)], i % 3 ? '#86aeb0|31' : FOAM);
  }
}
// water that shoots up and falls apart
export function jet(b, x, y, z, h, r = 0.1) {
  b.lathe(
    x,
    y,
    z,
    [
      [r * 0.5, 0],
      [r * 0.42, h * 0.75],
      [r * 1.5, h * 0.94],
      [0, h],
    ],
    6,
    FOAM,
    { flat: false, soft: 1 },
  );
  if (!b.far && h > 0.7)
    for (let i = 0; i < 5; i++) {
      const q = i * 1.257, c = Math.cos(q), s = Math.sin(q); // prettier-ignore
      b.bar([x, y + h * 0.86, z], [x + c * h * 0.17, y + h * 0.72, z + s * h * 0.17], r * 0.5, FOAM);
      b.bar([x + c * h * 0.17, y + h * 0.72, z + s * h * 0.17], [x + c * h * 0.27, y + h * 0.3, z + s * h * 0.27], r * 0.45, FOAM);
    }
}
// a grown rock: rings of an uneven outline, never a cone. w along x, d along z. flat: a table top with steep sides, for cliffs and for heaps of earth
export function crag(b, x, z, w, d, h, seed = 1, m = ROCK, o = {}) {
  const n = b.far ? 6 : o.n || 9,
    R = (i, j) => {
      const v = Math.sin(seed * 12.9 + i * 78.2 + j * 37.7) * 43758.5;
      return v - Math.floor(v);
    },
    lv = b.far ? [0, 0.6, 1] : [0, 0.3, 0.62, 0.86, 1],
    rad = o.flat ? (b.far ? [1, 0.9, 0.72] : [1, 0.97, 0.9, 0.84, 0.66]) : b.far ? [1, 0.82, 0.4] : [1, 0.93, 0.76, 0.5, 0.26],
    up = o.flat ? 0.07 : 0.2,
    P = lv.map((u, j) =>
      Array.from({ length: n }, (_, i) => {
        const q = ((i + 0.25 * R(i, 9)) / n) * 2 * PI,
          r = rad[j] * (0.82 + 0.34 * R(i, j >> 1));
        return [
          x + (Math.sin(q) * r * w) / 2 + (o.lean || 0) * u,
          (o.y ?? -0.6) + (h - (o.y ?? -0.6)) * u * (1 - up / 2 + up * R(i, j + 4)),
          z + (Math.cos(q) * r * d) / 2,
        ];
      }),
    );
  const mid = P.at(-1).reduce((a, p) => a.map((v, i) => v + p[i] / n), [0, 0, 0]);
  mid[1] += h * 0.03;
  for (let i = 0; i < n; i++) {
    const c = b.chunk(m, 0.07),
      k = (i + 1) % n;
    for (let j = 0; j < P.length - 1; j++) {
      const t = (i + j) % 2;
      b.face(c, t ? [P[j][i], P[j][k], P[j + 1][k]] : [P[j][i], P[j][k], P[j + 1][i]]);
      b.face(c, t ? [P[j][i], P[j + 1][k], P[j + 1][i]] : [P[j][k], P[j + 1][k], P[j + 1][i]]);
    }
    b.face(c, [P.at(-1)[i], P.at(-1)[k], mid]);
  }
}
// a frame of steel: posts and beams of nx by nz bays, floors every f; only its outside is drawn
export function steel(b, w, d, y0, y1, nx, nz, f, m, t = 0.16) {
  const n = Math.max(1, Math.round((y1 - y0) / f)),
    big = b.far ? 1 : 0;
  sides(b, w, d, (W, s) => {
    const k = big ? 2 : s === 'f' || s === 'b' ? nx : nz;
    for (let i = 0; i < k; i++) b.bar([(i / k - 0.5) * W, y0, 0], [(i / k - 0.5) * W, y1, 0], t, m);
    for (let j = 1; j <= n; j += big ? 3 : 1)
      b.bar([-W / 2, y0 + ((y1 - y0) * j) / n, 0], [W / 2, y0 + ((y1 - y0) * j) / n, 0], t * 0.8, m, { h: t * 1.4 });
    if (!big)
      for (let j = 0; j < n; j += 2) b.bar([-W / 2, y0 + ((y1 - y0) * j) / n, 0], [-W / 2 + W / k, y0 + ((y1 - y0) * (j + 1)) / n, 0], t * 0.6, m);
  });
  if (!big) for (let j = 1; j <= n; j++) b.box(0, y0 + ((y1 - y0) * j) / n - 0.05, 0, w - 0.2, 0.05, d - 0.2, '#8d7a62|1', { f: 'tu' });
}
// a steam engine on rails, its nose to +z
export function loco(b, x, y, z, ry = 0, m = '#2f5148|9', k = 1) {
  b.at(x, y, z, ry, () => {
    b.box(0, 0.24 * k, 0, 0.6 * k, 0.16 * k, 2.5 * k, IRON);
    b.at(0, 0.72 * k, -0.35 * k, 0, () => b.lathe(0, 0, 0, [[0.3, 0], [0.3, 1.25], [0.26, 1.3], [0.26, 1.42], [0, 1.46]].map((p) => p.map((v) => v * k)), 9, m, { flat: false }), H); // prettier-ignore
    b.box(0, 0.4 * k, -0.78 * k, 0.76 * k, 0.82 * k, 0.8 * k, m);
    b.box(0, 1.22 * k, -0.8 * k, 0.9 * k, 0.07 * k, 1.0 * k, IRON);
    b.lathe(0, 0.98 * k, 0.82 * k, [[0.09, 0], [0.08, 0.3], [0.15, 0.44]].map((p) => p.map((v) => v * k)), 7, IRON, { flat: false }); // prettier-ignore
    if (b.far) return;
    b.lathe(0, 0.98 * k, 0.28 * k, [[0.13, 0], [0.13, 0.1], [0, 0.2]].map((p) => p.map((v) => v * k)), 7, GOLD, { soft: 1 }); // prettier-ignore
    for (const s of [-1, 1]) {
      for (const [q, r] of [[-0.75, 0.27], [-0.12, 0.27], [0.5, 0.18], [0.95, 0.18]]) wheel(b, s * 0.3 * k, r * k, q * k, r * k, 0.06 * k, '#8c2f26|9', { ry: H, n: 9, sp: 2 }); // prettier-ignore
      b.bar([s * 0.36 * k, 0.27 * k, -0.75 * k], [s * 0.36 * k, 0.27 * k, 0.5 * k], 0.05 * k, '#b9bcbc|9');
      b.box(s * 0.385 * k, 0.86 * k, -0.78 * k, 0.01, 0.26 * k, 0.4 * k, GLASS, { f: 'lr' });
    }
    b.box(0, 0.12 * k, 1.28 * k, 0.72 * k, 0.16 * k, 0.1 * k, '#a52a2a|9');
    b.box(0, 0.86 * k, 1.12 * k, 0.16 * k, 0.16 * k, 0.12 * k, '#ffd890|11');
  });
}
export function coach(b, x, y, z, ry = 0, m = C1, k = 1) {
  b.at(x, y, z, ry, () => {
    b.box(0, 0.34 * k, 0, 0.74 * k, 0.78 * k, 2.5 * k, m);
    b.box(0, 1.12 * k, 0, 0.84 * k, 0.12 * k, 2.6 * k, '#dcd5c4|9', { in: 0.12 * k });
    if (b.far) return;
    for (const s of [-1, 1]) {
      b.at(s * 0.37 * k, 0, 0, s * H, () => {
        for (let i = 0; i < 5; i++) b.plate((i - 2) * 0.46 * k, 0.66 * k, 0.3 * k, 0.3 * k, GLASS, 0.012);
      });
      for (const q of [-0.85, 0.85]) wheel(b, s * 0.3 * k, 0.17 * k, q * k, 0.17 * k, 0.06 * k, IRON, { ry: H, n: 8, sp: 0 });
    }
  });
}
export const track = (b, x, z, l, ry = 0, y = 0) =>
  b.at(x, y, z, ry, () => {
    b.box(0, 0, 0, 1.2, 0.1, l, '#7b7468|10', { f: 'fblrt', in: 0.08 });
    for (const s of [-1, 1]) b.box(s * 0.3, 0.13, 0, 0.06, 0.07, l, '#a7adae|9', { f: 'lrtfb' });
    if (b.far) return;
    const n = Math.floor(l / 0.5);
    for (let i = 0; i < n; i++) b.box(0, 0.09, ((i + 0.5) / n - 0.5) * l, 0.92, 0.05, 0.17, '#5a4632|1', { f: 'fblrt' });
  });
// an aeroplane with two wings, its nose to +z
export function biplane(b, x, y, z, ry = 0, m = C1, k = 1) {
  b.at(x, y, z, ry, () => {
    const Z = (l) => l.map((p) => p.map((v) => v * k));
    b.at(0, 0.62 * k, -1.35 * k, 0, () => b.lathe(0, 0, 0, Z([[0.05, 0], [0.16, 0.6], [0.24, 1.35], [0.24, 1.9], [0.14, 2.05], [0, 2.08]]), 7, m, { flat: false }), H); // prettier-ignore
    b.box(0, 0.5 * k, 0.25 * k, 3.5 * k, 0.06 * k, 0.62 * k, '#d9cfb4|6');
    b.box(0, 1.16 * k, 0.4 * k, 3.9 * k, 0.06 * k, 0.62 * k, '#d9cfb4|6');
    b.box(0, 0.66 * k, -1.2 * k, 1.2 * k, 0.05 * k, 0.4 * k, m);
    b.box(0, 0.68 * k, -1.24 * k, 0.05 * k, 0.5 * k, 0.4 * k, C2);
    if (b.far) return;
    for (const s of [-1, 1]) {
      for (const u of [0.45, 1.5])
        for (const q of [0.1, 0.5]) b.bar([s * u * k, 0.54 * k, q * k], [s * u * k, 1.18 * k, (q + 0.12) * k], 0.035 * k, PALE);
      wheel(b, s * 0.36 * k, 0.17 * k, 0.42 * k, 0.17 * k, 0.07 * k, DARK, { ry: H, n: 8, sp: 0 });
      b.bar([s * 0.36 * k, 0.17 * k, 0.42 * k], [s * 0.12 * k, 0.5 * k, 0.4 * k], 0.05 * k, OAK);
      b.box(s * 1.45 * k, 1.225 * k, 0.4 * k, 0.4 * k, 0.012, 0.4 * k, C2, { f: 't' });
    }
    b.at(0, 0.62 * k, 0.76 * k, 0.4, () => b.box(0, -0.04 * k, 0, 0.09 * k, 0.09 * k, 0.05, DARK));
    b.bar([-0.42 * k, 0.32 * k, 0.76 * k], [0.42 * k, 0.92 * k, 0.76 * k], 0.09 * k, OAK);
  });
}
// a window opening without glass, for walls that are still going up
export const hole = (b, x, y, w, h) => (b.far ? 0 : b.plate(x, y, w, h, '#2a221b|0', 0.02));
// n windows; before the glaziers come they are dark holes
export function openings(b, S, W, n, y, w, h, o = {}) {
  // far away a row of windows is one strip of glass
  if (b.far && !o.raw && n > 2 && !o.no) {
    b.plate(0, y, W * (1 - 0.4 / n), h, GLASS, 0.03, { uv: [[0, 0], [n, 0], [n, 1], [0, 1]] }); // prettier-ignore
    b.ch.at(-1).area *= 3;
    return;
  }
  for (let i = 0; i < n; i++) {
    if (o.no?.(i)) continue;
    const x = ((i + 0.5) / n - 0.5) * W;
    if (o.raw) hole(b, x, y, w, h);
    else win(b, S, x, y, w, h, o);
  }
}
// ---------------------------------------------------------------- what stands round a site of the later ages
const prop = (name, fn) => {
  G[name] = () => {
    const b = new Big(false, name.length);
    fn(b);
    return b.list(1e9);
  };
  G[name + '_far'] = () => {
    const b = new Big(true, name.length);
    fn(b);
    return b.list(140);
  };
};
// an iron derrick with its boiler: 9 high, the arm goes to +z
prop('gw_derrick', (b) => {
  b.box(0, -0.5, 0, 1.5, 0.75, 1.5, OAK);
  mastOf(b, 0, 0.25, 0, 0.34, 0.16, 7.4, 6, '#9a4a36|9');
  b.bar([0, 1.2, 0.2], [0, 8.6, 4.4], 0.2, '#9a4a36|9');
  b.bar([0, 1.0, 0.45], [0, 8.4, 4.5], 0.13, '#9a4a36|9');
  b.bar([0, 7.6, 0], [0, 8.6, 4.4], 0.05, IRON);
  b.bar([0, 8.5, 4.4], [0, 4.4, 4.4], 0.04, IRON);
  b.box(0, 3.9, 4.4, 1.1, 0.42, 0.5, STONE);
  for (const [x, z] of [[-2.2, -1.8], [2.2, -1.8], [0, -2.6]]) b.bar([x, 0, z], [0, 7.6, 0], 0.04, IRON); // prettier-ignore
  b.lathe(-0.1, 0.25, -1.35, [[0.42, 0], [0.42, 1.0], [0.14, 1.3], [0.12, 2.0], [0.18, 2.1]], 8, IRON, { flat: false }); // prettier-ignore
});
// a tower crane of the age of concrete: 15 high, the arm goes to +z
prop('gw_towercrane', (b) => {
  const Y = '#d3a437|9';
  b.box(0, -0.6, 0, 1.8, 0.9, 1.8, '#a9a59b|4');
  mastOf(b, 0, 0.3, 0, 0.36, 0.36, 13, 9, Y);
  b.box(0.5, 12.3, 0.3, 0.6, 0.8, 0.8, Y);
  b.bar([0, 13.3, -2.6], [0, 13.3, 7], 0.24, Y, { cap: 1, h: 0.2 });
  b.bar([0, 14.7, 0], [0, 13.4, 6.2], 0.05, IRON);
  b.bar([0, 14.7, 0], [0, 13.4, -2.4], 0.05, IRON);
  b.bar([0, 13.3, 0], [0, 14.8, 0], 0.2, Y);
  b.box(0, 12.4, -2.3, 0.7, 1.0, 0.8, '#8f8b82|4');
  b.bar([0, 13.2, 5.4], [0, 8.6, 5.4], 0.04, IRON);
  b.box(0, 8.1, 5.4, 0.7, 0.5, 0.7, '#9d9a92|4');
});
prop('gw_girders', (b) => {
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4 - j; i++) {
      b.box((i - 1.5 + j * 0.5) * 0.44, j * 0.3, 0, 0.34, 0.05, 3.4, '#8a4a38|9');
      b.box((i - 1.5 + j * 0.5) * 0.44, j * 0.3 + 0.05, 0, 0.08, 0.17, 3.4, '#8a4a38|9', { f: 'fblr' });
      b.box((i - 1.5 + j * 0.5) * 0.44, j * 0.3 + 0.22, 0, 0.34, 0.05, 3.4, '#8a4a38|9');
    }
});
prop('gw_bricks', (b) => {
  for (const [x, z, h] of [[-0.8, 0, 0.9], [0.35, 0.1, 0.6], [1.3, -0.1, 0.75]]) b.box(x, 0, z, 0.95, h, 0.75, '#9b5a45|4|2.4'); // prettier-ignore
  b.box(0.35, 0.6, 0.1, 0.5, 0.2, 0.5, '#8d5040|4|2.4');
});
prop('gw_hut', (b) => {
  b.box(0, 0, 0, 2.6, 1.5, 1.7, '#8a6a48|1');
  gabled(b, 2.6, 1.7, 1.5, 0.5, '#6d7478|9', '#8a6a48|1', { ov: 0.3 });
  b.at(0, 0, 0.85, 0, () => {
    b.plate(-0.6, 0, 0.55, 1.1, '#4a3424|1');
    b.plate(0.5, 0.55, 0.7, 0.5, GLASS);
  });
  b.cyl(0.9, 1.6, -0.4, 0.07, 0.07, 0.9, 6, IRON);
});
function mastOf(b, x, y, z, a, c, h, n, m) {
  const N = b.far ? 2 : n;
  for (let i = 0; i < N; i++) {
    const e = a + ((c - a) * i) / N,
      g = a + ((c - a) * (i + 1)) / N,
      y0 = y + (h * i) / N,
      y1 = y + (h * (i + 1)) / N;
    for (let k = 0; k < 4; k++) {
      const [s, t] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][k], [u, v] = [[1, 1], [1, -1], [-1, -1], [-1, 1]][k]; // prettier-ignore
      b.bar([x + s * e, y0, z + t * e], [x + s * g, y1, z + t * g], b.far ? 0.16 : 0.09, m);
      if (!b.far) b.bar([x + s * e, y0, z + t * e], [x + u * g, y1, z + v * g], 0.055, m);
    }
  }
}
export { mastOf };
