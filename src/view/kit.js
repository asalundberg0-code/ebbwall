// The kit: small shapes made once by code, drawn many times. A castle is a list of (shape, place, size, colours), so changing it costs almost nothing.
import * as THREE from 'three';
import { U, mat } from './gl.js';
import { weld } from './weld.js';
import { seen, inside, sort, ball } from './seen.js';
import { part, house, bx, cy, lie, rod, put, turn, free, lathe, win, door, chimney, M, C, orb } from './models.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 8, o) => new THREE.CylinderGeometry(a, b, h, n, 1, o),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n);
export const STONES = ['honey', 'grey', 'white', 'red', 'dark'],
  TIMBERS = ['oak', 'pine', 'black'],
  ROOFS = ['clay', 'slate', 'moss', 'straw', 'plum', 'copper'],
  COLS = ['crimson', 'gold', 'navy', 'forest', 'white', 'black', 'teal', 'orange', 'violet', 'sky', 'rose', 'sand'],
  SIGNS = ['heron', 'sun', 'tower', 'boar', 'reed', 'star', 'fish', 'key', 'paw', 'axes', 'wheatcrown', 'gull', 'star8', 'horse', 'flame', 'wheat'], // the squares of signs() in fx.js
  BANNERS = ['long', 'swallow', 'square', 'pennant'];
const PAL = [
  '#c4aa82',
  '#a19d94',
  '#d8d1c2',
  '#ab7058',
  '#686d77',
  '#775940',
  '#ab8a62',
  '#3d352e',
  '#9a523c',
  '#526478',
  '#63704e',
  '#a08358',
  '#6d4559',
  '#619586',
  '#a52a2a',
  '#e0a72c',
  '#26447a',
  '#2f6039',
  '#ece4d0',
  '#26232a',
  '#2b858a',
  '#d06a22',
  '#643f88',
  '#6fa9d0',
  '#c5657a',
  '#c4ad7d',
  '#efe2c4',
  '#e2bf83',
  '#dbb29c',
  '#f1ecdf',
  '#cfd1b0',
  '#c8c4b8',
]; // the last six: washes for house walls
PAL.forEach((c, i) => {
  const k = new THREE.Color(c);
  U.uPal.value[i].set(k.r, k.g, k.b);
});
const at = (l, k, o, d = 0) => o + Math.max(0, l.indexOf(k) < 0 ? d : l.indexOf(k));
export const idx = (l) => ({
  stone: at(STONES, l.stone, 0),
  timber: at(TIMBERS, l.timber, 5),
  roof: at(ROOFS, l.roof, 8),
  c1: at(COLS, l.c1, 14, 2),
  c2: at(COLS, l.c2, 14, 1),
  sign: at(SIGNS, l.sign, 0),
  banner: at(BANNERS, l.banner, 0),
});
// ---- builders. ST TI RF = stone, timber, roof (coloured by the piece's look); X = its own colour
const slot = (g, s, k = 1) => {
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a[i * 3 + 2] = s;
  g.setAttribute('sl', new THREE.BufferAttribute(a, 3));
  if (k !== 1) {
    const c = g.attributes.color.array;
    for (let i = 0; i < c.length; i++) c[i] *= k;
  }
  return g;
};
const mk =
    (s, m) =>
    (g, k = 1, p, r, z, j = 0.05) =>
      slot(part(g, '#ffffff|' + m, p, r, z, j), s, k),
  ST = mk(1, 4),
  RK = mk(1, 10),
  TI = mk(2, 1),
  RF = mk(3, 5),
  CL = mk(4, 6),
  CL2 = mk(5, 6),
  X = (g, c, p, r, z, j) => slot(part(g, c, p, r, z, j), 0);
const IR = '#33383c|9',
  DK = '#17110c|0',
  GL = '#ffc65a|11';
const b = (f, w, h, d, k, x = 0, y = 0, z = 0, r = [0, 0, 0], j) => f(box(w, h, d), k, [x, y + h / 2, z], r, 1, j);
const auto = (l) =>
  l.map((g) => {
    const m = g.attributes.mt.array[0],
      c = g.attributes.color.array,
      s = m === 1 || m === 12 ? 2 : m === 2 || m === 5 ? 3 : m === 4 ? 1 : 0;
    if (s) {
      const lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11,
        k = s === 2 ? Math.min(1.5, Math.max(0.55, lum / 0.12)) : s === 1 ? Math.min(1.15, Math.max(0.7, lum / 0.38)) : 1;
      for (let i = 0; i < c.length; i++) c[i] = k;
    }
    return slot(g, s);
  });
const prism = (f, pts, len, k = 1, j) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2);
  g.rotateY(-H);
  return f(g, k, [0, 0, 0], [0, 0, 0], 1, j ?? 0.02);
}; // section (z out, y), runs along x
const done = (l) => {
  const g = M(l),
    p = g.attributes.position.array,
    u = g.attributes.uv.array,
    s = g.attributes.sl.array;
  for (let i = 0; i < p.length / 3; i += 3) {
    const q = i * 3,
      e = [p[q + 3] - p[q], p[q + 4] - p[q + 1], p[q + 5] - p[q + 2]],
      f = [p[q + 6] - p[q], p[q + 7] - p[q + 1], p[q + 8] - p[q + 2]],
      n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const X1 = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]],
      A = X1(f, n),
      B = X1(n, e);
    for (const w of [0, 1]) {
      const d1 = u[i * 2 + 2 + w] - u[i * 2 + w],
        d2 = u[i * 2 + 4 + w] - u[i * 2 + w];
      let k = w,
        best = -1;
      for (let c = 0; c < 3; c++) {
        const v = Math.abs(A[c] * d1 + B[c] * d2);
        if (v > best * 1.02) {
          best = v;
          k = c;
        }
      }
      for (let j = 0; j < 3; j++) s[(i + j) * 3 + w] = k;
    }
  }
  g.computeBoundingSphere();
  return g;
};
const keep = (g, ok) => {
  const n = g.attributes.normal,
    k = [];
  for (let i = 0; i < n.count; i += 3) if (ok(n.getX(i), n.getY(i), n.getZ(i))) k.push(i, i + 1, i + 2);
  const o = new THREE.BufferGeometry();
  for (const a in g.attributes) {
    const s = g.attributes[a],
      z = s.itemSize,
      r = new Float32Array(k.length * z);
    k.forEach((v, i) => {
      for (let q = 0; q < z; q++) r[i * z + q] = s.array[v * z + q];
    });
    o.setAttribute(a, new THREE.BufferAttribute(r, z));
  }
  return o;
};
let sd = 3;
const rn = () => {
    sd = (sd * 16807) % 2147483647;
    return sd / 2147483647;
  },
  jr = (k) => (rn() - 0.5) * k;
const ring = (r, n, f, o = 0) => {
  for (let i = 0; i < n; i++) {
    const q = ((i + o) / n) * 2 * PI;
    f(Math.sin(q) * r, Math.cos(q) * r, q, i);
  }
};
// ---- towers and keeps of any size: sides n (4 = square), e = half width
const R = (n, e) => (n === 4 ? e * Math.SQRT2 : n === 8 ? e * 1.05 : e),
  spin = (n) => (n === 4 ? PI / 4 : n === 8 ? PI / 8 : 0),
  lat = (n, pr) => lathe(pr, n);
export const sides = (n, e) => {
  const o = [];
  if (n === 4)
    for (let q = 0; q < 4; q++) {
      const m = Math.round((e * 2) / 1.0);
      for (let i = 0; i <= m; i++)
        if (i < m) {
          const x = (i / m - 0.5) * 2 * e,
            a = q * H;
          o.push([x * Math.cos(a) + e * Math.sin(a), -x * Math.sin(a) + e * Math.cos(a), a + (i ? 0 : PI / 4)]);
        }
    }
  else {
    const m = Math.max(6, Math.round((e * 2 * PI) / 1.02));
    ring(e, m, (x, z, q) => o.push([x, z, q]), 0.5);
  }
  return o;
};
const shaft = (n, e) => [
  ST(
    lat(n, [
      [R(n, e), 0],
      [R(n, e), 1],
    ]),
    1,
    [0, 0, 0],
    [0, spin(n), 0],
  ),
];
const base = (n, e) => {
  const f = (d, y) => [R(n, e + d), y];
  return [
    ST(lat(n, [f(0.4, -1.2), f(0.36, 0.1), f(0.05, 1.12), f(0, 1.2)]), 0.92, [0, 0, 0], [0, spin(n), 0]),
    ST(lat(n, [f(0, 1.08), f(0.1, 1.1), f(0.1, 1.2), f(0, 1.24)]), 1.1, [0, 0, 0], [0, spin(n), 0]),
  ];
};
const band = (n, e) => {
  const f = (d, y) => [R(n, e + d), y];
  return [ST(lat(n, [f(-0.02, 0), f(0.08, 0.03), f(0.08, 0.12), f(-0.02, 0.15)]), 1.1, [0, 0, 0], [0, spin(n), 0])];
};
const floor = (n, r, y = 0.005, f = ST, k = 0.78) => {
  const g = new THREE.CircleGeometry(r, n);
  g.rotateX(-H);
  g.rotateY(spin(n) + (n === 26 || n === 36 || n === 12 ? 0 : 0));
  g.translate(0, y, 0);
  const q = f(g, k);
  q.attributes.uv.array.fill(0);
  return q;
};
const head = (n, e, o = 0.24) => {
  const f = (d, y) => [R(n, e + d), y],
    a = [
      ST(
        lat(n, [f(-0.01, -0.62), f(0, -0.5), f(o - 0.02, -0.16), f(o, 0), f(o, 0.36), f(o - 0.24, 0.36), f(o - 0.24, -0.02)]),
        0.9,
        [0, 0, 0],
        [0, spin(n), 0],
      ),
    ];
  if (n === 4) {
    const m = Math.round((e * 2) / 0.52);
    for (let q = 0; q < 4; q++)
      for (let i = 0; i < m; i++) {
        const x = ((i + 0.5) / m - 0.5) * 2 * e,
          s = q * H,
          z = e + o * 0.55;
        a.push(ST(box(0.19, 0.42, o + 0.1), 0.9, [x * Math.cos(s) + z * Math.sin(s), -0.32, -x * Math.sin(s) + z * Math.cos(s)], [0, s, 0]));
      }
  } else ring(e + o * 0.55, Math.round(e * 6.2), (x, z, q) => a.push(ST(box(0.17, 0.4, o + 0.08), 0.9, [x, -0.32, z], [0, q, 0])));
  return a;
};
const quoins = (e) => {
  const a = [];
  for (let q = 0; q < 4; q++)
    for (let i = 0; i < 4; i++)
      for (const k of [-1, 1]) {
        const s = q * H,
          x = k * (e - (i % 2 ? 0.21 : 0.12)),
          z = e + 0.012;
        a.push(
          ST(
            box(i % 2 ? 0.46 : 0.28, 0.235, 0.05),
            1.12,
            [x * Math.cos(s) + z * Math.sin(s), 0.125 + i * 0.25, -x * Math.sin(s) + z * Math.cos(s)],
            [0, s, 0],
            1,
            0.1,
          ),
        );
      }
  return a;
};
const roofOn = (n, e, kind) => {
  const a = [],
    N = kind === 'cone' ? 24 : n === 26 ? 8 : n,
    k = e + 0.52,
    y = 1.18,
    s = spin(N),
    f = (d, h) => [R(N, d), h];
  const m = n === 4 ? 8 : 8;
  if (n === 4)
    for (const x of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        if (x || z) a.push(TI(box(0.14, 1.2, 0.14), 0.9, [x * (e + 0.06), 0.58, z * (e + 0.06)]));
      }
  else ring(e + 0.04, m, (x, z, q) => a.push(TI(box(0.13, 1.2, 0.13), 0.9, [x, 0.58, z], [0, q, 0])), 0.5);
  const rr = kind === 'cone' && n === 4 ? e * 1.2 + 0.45 : k,
    hh = kind === 'cone' ? rr * 1.9 : rr * 0.98;
  a.push(TI(lat(N, [f(rr - 0.42, y - 0.16), f(rr - 0.18, y - 0.16), f(rr - 0.18, y + 0.02), f(rr - 0.42, y + 0.02)]), 0.8, [0, 0, 0], [0, s, 0]));
  a.push(
    RF(
      lat(
        N,
        kind === 'cone'
          ? [
              f(rr - 0.1, y - 0.05),
              f(rr, y - 0.04),
              f(rr * 0.86, y + hh * 0.09),
              f(rr * 0.62, y + hh * 0.31),
              f(rr * 0.34, y + hh * 0.6),
              f(rr * 0.12, y + hh * 0.87),
              [0, y + hh],
            ]
          : [f(rr - 0.1, y - 0.05), f(rr, y - 0.04), f(rr * 0.82, y + hh * 0.13), f(rr * 0.42, y + hh * 0.55), [0, y + hh]],
      ),
      1,
      [0, 0, 0],
      [0, s, 0],
    ),
    TI(lat(N, [[0, y + 0.05], f(rr - 0.05, y - 0.045)].reverse()), 0.55, [0, 0, 0], [0, s, 0]),
  );
  a.push(X(cyl(0.03, 0.05, 0.8, 6), IR, [0, y + hh + 0.2, 0]), X(new THREE.SphereGeometry(0.09, 8, 6), C.gold, [0, y + hh + 0.05, 0]));
  return a;
};
export const roofTip = (n, e, kind) => {
  const rr = kind === 'cone' && n === 4 ? e * 1.2 + 0.45 : e + 0.52;
  return 1.18 + (kind === 'cone' ? rr * 1.9 : kind === 'hoarding' ? (e + 0.95) * 0.72 + 0.32 : rr * 0.98) + 0.55;
};
const hoard = (n, e) => {
  const a = [],
    s = spin(n),
    f = (d, h) => [R(n, e + d), h];
  a.push(
    TI(lat(n, [f(-0.1, -0.22), f(0.86, -0.22), f(0.86, -0.1), f(-0.1, -0.1)]), 0.8, [0, 0, 0], [0, s, 0]),
    TI(lat(n, [f(0.78, -0.12), f(0.84, -0.12), f(0.84, 0.62), f(0.76, 0.62), f(0.76, -0.1)]), 1, [0, 0, 0], [0, s, 0]),
  );
  const P = n === 4 ? sides(4, e + 0.8) : sides(26, e + 0.8);
  for (const [x, z, q] of P) {
    a.push(TI(box(0.12, 1.62, 0.12), 0.75, [x, 0.66, z], [0, q, 0]));
    const l = Math.hypot(x, z) || 1;
    a.push(
      TI(
        box(0.1, 0.1, 0.95),
        0.7,
        [x * (1 - 0.32 / l), -0.42, z * (1 - 0.32 / l)],
        [0.75, q, 0].map((v, i) => (i === 0 ? 0 : v)),
      ),
    );
  }
  a.push(TI(lat(n, [f(0.78, 1.12), f(0.86, 1.12), f(0.86, 1.46), f(0.76, 1.46), f(0.76, 1.12)]), 0.95, [0, 0, 0], [0, s, 0]));
  const k = e + 1.12,
    y = 1.48,
    h = (e + 0.95) * 0.72;
  a.push(
    RF(
      lat(n, [
        [R(n, k - 0.1), y - 0.05],
        [R(n, k), y - 0.03],
        [R(n, k * 0.8), y + h * 0.16],
        [R(n, k * 0.4), y + h * 0.58],
        [0, y + h],
      ]),
      1,
      [0, 0, 0],
      [0, s, 0],
    ),
    TI(
      lat(
        n,
        [
          [0, y],
          [R(n, k - 0.05), y - 0.04],
        ].reverse(),
      ),
      0.5,
      [0, 0, 0],
      [0, s, 0],
    ),
  );
  return a;
};
const merl = {
  square: (w) => [ST(box(w, 0.48, 0.25), 0.95, [0, 0.24, 0]), ST(box(w + 0.08, 0.075, 0.35), 1.1, [0, 0.515, 0])],
  swallow: (w) => {
    const s = new THREE.Shape(
        [
          [-w / 2, 0],
          [w / 2, 0],
          [w / 2, 0.66],
          [0, 0.4],
          [-w / 2, 0.66],
        ].map((p) => new THREE.Vector2(...p)),
      ),
      g = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false });
    g.translate(0, 0, -0.125);
    return [
      ST(g, 1),
      ST(box(w * 0.62, 0.06, 0.34), 1.12, [-w * 0.25, 0.54, 0], [0, 0, -0.76]),
      ST(box(w * 0.62, 0.06, 0.34), 1.12, [w * 0.25, 0.54, 0], [0, 0, 0.76]),
    ];
  },
  round: (w) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(-w / 2, 0.28);
    s.absarc(0, 0.28, w / 2, PI, 0, true);
    s.lineTo(w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -0.13);
    return [ST(g, 1.03)];
  },
  smooth: () => [ST(box(1.06, 0.16, 0.28), 1, [0, 0.08, 0]), ST(cyl(0.17, 0.17, 1.06, 8), 1.1, [0, 0.17, 0], [0, 0, H])],
};
const arch = (w, h, d, c = 8) => {
  const g = new THREE.Shape();
  g.moveTo(-w / 2, 0);
  g.lineTo(-w / 2, h - w / 2);
  g.absarc(0, h - w / 2, w / 2, PI, 0, true);
  g.lineTo(w / 2, 0);
  return new THREE.ExtrudeGeometry(g, { depth: d, bevelEnabled: false, curveSegments: c });
};
const b0 = (c, w, h, d, x = 0, y = 0, z = 0) => X(box(w, h, d), c, [x, y + h / 2, z]);
export const G = {
  // name -> list of parts
  wbody: () => [keep(ST(box(1, 1, 1), 1, [0, 0.5, 0]), (x, y) => Math.abs(y) < 0.5)],
  wbase: () => [
    prism(
      ST,
      [
        [-0.6, -1],
        [-0.5, 0.5],
        [0.5, 0.5],
        [0.5, 0.95],
        [0.53, 0.95],
        [0.8, 0.05],
        [0.84, -1],
      ].reverse(),
      1,
      0.92,
    ),
    b(ST, 1, 0.09, 0.15, 1.1, 0, 0.92, 0.53),
  ],
  walk: () => [b(ST, 1, 0.07, 1.02, 0.78, 0, -0.07, 0), b(ST, 1, 0.13, 0.12, 1.05, 0, -0.09, -0.53)],
  battl: () => [
    b(ST, 1, 0.11, 0.2, 1.1, 0, -0.4, 0.55),
    b(ST, 1, 0.68, 0.24, 0.93, 0, -0.3, 0.52),
    ...[-0.25, 0.25].map((x) => b(ST, 0.16, 0.19, 0.2, 0.9, x, -0.24, 0.66)),
    b(ST, 1, 0.09, 0.3, 1.08, 0, -0.06, 0.6),
  ],
  curb: () => [b(ST, 1, 0.11, 0.2, 1.1, 0, -0.4, 0.55), b(ST, 1, 0.14, 0.14, 1.08, 0, -0.08, 0.52)],
  roofw: () => {
    const a = [];
    for (const x of [-0.5, 0]) for (const z of [0.52, -0.5]) a.push(b(TI, 0.1, 1.3 - (z > 0 ? 0.3 : 0), 0.1, 0.85, x + 0.25, z > 0 ? 0.3 : 0, z));
    a.push(
      b(TI, 1, 0.1, 0.12, 0.8, 0, 1.25, 0.52),
      b(TI, 1, 0.1, 0.12, 0.8, 0, 1.25, -0.5),
      b(TI, 1, 0.05, 0.06, 0.9, 0, 0.7, -0.5),
      b(TI, 1, 0.42, 0.05, 1, 0, 0.34, 0.62),
      prism(
        RF,
        [
          [0.92, 1.22],
          [0, 1.98],
          [-0.92, 1.22],
          [-0.92, 1.32],
          [0, 2.09],
          [0.92, 1.32],
        ],
        1,
        1,
      ),
      b(TI, 0.08, 0.08, 1.1, 0.7, 0.25, 1.32, 0),
      b(TI, 0.07, 0.62, 0.07, 0.7, 0.25, 1.36, 0),
      slot(part(cyl(0.08, 0.08, 1, 6), '#ffffff|1', [0, 2.08, 0], [0, 0, H]), 2, 0.8),
    );
    return a;
  },
  butt: () => [
    prism(
      ST,
      [
        [0.4, -1],
        [1.12, -1],
        [1.06, 0.5],
        [0.8, 1.5],
        [0.74, 1.9],
        [0.5, 2.15],
        [0.4, 2.15],
      ],
      0.62,
      0.95,
    ),
  ],
  pier: () => [
    ST(
      lat(12, [
        [0.58, 0],
        [0.58, 1],
      ]),
      1,
    ),
  ],
  pierb: () => [
    ST(
      lat(12, [
        [0.94, -1],
        [0.9, 0.05],
        [0.62, 0.92],
        [0.68, 0.94],
        [0.68, 1.02],
        [0.58, 1.05],
      ]),
      0.93,
    ),
  ],
  pierh: () => [
    ST(
      lat(12, [
        [0.57, -0.42],
        [0.68, -0.4],
        [0.68, -0.3],
        [0.62, -0.28],
        [0.62, 0.0],
      ]),
      1,
    ),
  ],
  pierf: () => [floor(12, 0.62)],
  pierp: () => [b(ST, 0.42, 0.4, 0.22, 0.95, 0, -0.02, 0.56)],
  logs: () =>
    [-0.375, -0.125, 0.125, 0.375].map((x, i) =>
      TI(cyl(0.125, 0.135, 1, 7, true), 0.85 + 0.1 * (i % 3), [x, 0.5, 0.17 + (i % 2) * 0.02], [0, i, 0], 1, 0.1),
    ),
  tips: () =>
    [-0.375, -0.125, 0.125, 0.375].flatMap((x, i) => [
      TI(cyl(0.125, 0.125, 0.42, 7, true), 0.85 + 0.1 * (i % 3), [x, 0.21, 0.17 + (i % 2) * 0.02], [0, i, 0], 1, 0.1),
      TI(con(0.125, 0.22 + 0.06 * (i % 2), 7), 1.35, [x, 0.53 + 0.03 * (i % 2), 0.17 + (i % 2) * 0.02], [0, i, 0]),
    ]),
  tipsh: () =>
    [-0.375, -0.125, 0.125, 0.375].flatMap((x, i) => {
      const h = i < 2 ? 0.98 : 0.46;
      return [
        TI(cyl(0.125, 0.125, h, 7, true), 0.85 + 0.1 * (i % 3), [x, h / 2, 0.17], [0, i, 0], 1, 0.1),
        TI(con(0.125, 0.22, 7), 1.35, [x, h + 0.11, 0.17], [0, i, 0]),
      ];
    }),
  pwalk: () => [
    ...[0, 1, 2, 3].map((i) => TI(box(1, 0.05, 0.19), 0.95 + 0.1 * (i % 2), [0, -0.03, -0.02 - i * 0.2], [0, 0, 0], 1, 0.1)),
    b(TI, 0.09, 0.09, 0.95, 0.7, 0, -0.15, -0.3),
    b(TI, 1, 0.09, 0.09, 0.75, 0, -0.16, -0.66),
    b(TI, 1, 0.08, 0.05, 0.9, 0, -0.9, 0.05),
  ],
  prop: () => [b(TI, 0.12, 1, 0.12, 0.75, 0, 0, -0.66)],
  pend: () => [TI(cyl(0.21, 0.23, 1, 8), 0.8, [0, 0.5, 0.05])],
  pendt: () => [TI(con(0.23, 0.36, 8), 1.2, [0, 0.17, 0.05]), X(cyl(0.225, 0.225, 0.07, 8), IR, [0, -0.15, 0.05])],
  roofp: () => {
    const a = [];
    a.push(
      b(TI, 0.11, 0.95, 0.11, 0.8, 0, 0.35, 0.14),
      b(TI, 0.11, 1.3, 0.11, 0.8, 0, 0, -0.66),
      b(TI, 1, 0.09, 0.11, 0.8, 0, 1.24, 0.14),
      b(TI, 1, 0.09, 0.11, 0.8, 0, 1.24, -0.66),
      b(TI, 1, 0.05, 0.05, 0.9, 0, 0.7, -0.66),
      b(TI, 1, 0.4, 0.05, 1, 0, 0.45, 0.26),
      prism(
        RF,
        [
          [0.52, 1.22],
          [-0.26, 1.86],
          [-1.04, 1.22],
          [-1.04, 1.32],
          [-0.26, 1.97],
          [0.52, 1.32],
        ],
        1,
        1,
      ),
      slot(part(cyl(0.08, 0.08, 1, 6), '#ffffff|1', [0, 1.95, -0.26], [0, 0, H]), 2, 0.8),
    );
    return a;
  },
  w_slit: () => [b(ST, 0.26, 0.74, 0.05, 1.12, 0, -0.37, 0), b0(DK, 0.085, 0.58, 0.06, 0, -0.29, 0.005)],
  w_cross: () => [b(ST, 0.38, 0.78, 0.05, 1.12, 0, -0.39, 0), b0(DK, 0.085, 0.62, 0.06, 0, -0.31, 0.005), b0(DK, 0.28, 0.075, 0.06, 0, 0.04, 0.005)],
  w_arch: () => [
    ST(arch(0.5, 0.86, 0.07), 1.12, [0, -0.43, -0.03]),
    X(arch(0.28, 0.68, 0.09), DK, [0, -0.37, -0.03]),
    b(ST, 0.6, 0.08, 0.16, 1.12, 0, -0.48, 0.02),
  ],
  w_lit: () => [
    ST(arch(0.54, 1.0, 0.07), 1.12, [0, -0.48, -0.03]),
    X(box(0.3, 0.76, 0.06), GL, [0, -0.04, 0.025]),
    b(ST, 0.64, 0.08, 0.16, 1.12, 0, -0.53, 0.02),
  ],
  steps: () => {
    const a = [];
    for (let i = 0; i < 8; i++) a.push(b(ST, 0.3, (i + 1) / 8, 0.74, i % 2 ? 0.85 : 1, -1.05 + i * 0.3, 0, 0));
    return a;
  },
  stepw: () => {
    const a = [];
    for (let i = 0; i < 8; i++) a.push(b(TI, 0.3, 0.05, 0.72, 1, -1.05 + i * 0.3, (i + 1) / 8 - 0.05, 0));
    for (const z of [-0.36, 0.36]) a.push(TI(box(2.65, 0.09, 0.06), 0.75, [0, 0.52, z], [0, 0, 0.4]));
    return a;
  },
  torch: () => [
    TI(cyl(0.045, 0.025, 0.42, 6), 0.9, [0, 0.1, 0.19], [0.45, 0, 0]),
    X(cyl(0.075, 0.05, 0.1, 7), '#241f1c|0', [0, 0.26, 0.26], [0.45, 0, 0]),
    X(box(0.07, 0.16, 0.07), DK, [0, -0.02, 0.05]),
  ],
  pole: () => [TI(cyl(0.045, 0.065, 1, 6), 1, [0, 0.5, 0])],
  knob: () => [X(new THREE.SphereGeometry(0.085, 8, 6), C.gold)],
  stick: () => [X(cyl(0.022, 0.022, 1, 5), IR, [0, 0.5, 0])],
  // weapons
  a_crossbow: () => {
    const a = [
      b(TI, 0.24, 0.62, 0.24, 0.8, 0, 0, 0),
      b(TI, 0.9, 0.08, 0.16, 0.8, 0, 0, 0),
      b(TI, 0.16, 0.08, 0.9, 0.8, 0, 0, 0),
      b(TI, 0.16, 0.14, 1.55, 1, 0, 0.62, 0.05),
      X(box(0.05, 0.03, 1.3), IR, [0, 0.78, 0.1]),
    ];
    for (const k of [-1, 1]) {
      a.push(
        TI(box(0.72, 0.1, 0.09), 0.9, [k * 0.36, 0.72, 0.66], [0, k * 0.3, 0]),
        X(box(0.05, 0.13, 0.12), IR, [k * 0.7, 0.72, 0.56]),
        slot(part(box(0.012, 0.012, 0.92), '#e8dcc0|0', [k * 0.36, 0.72, 0.22], [0, k * -0.82, 0]), 0),
      );
    }
    a.push(
      TI(cyl(0.02, 0.02, 1.1, 5), 1.3, [0, 0.81, 0.25], [H, 0, 0]),
      X(con(0.05, 0.16, 5), IR, [0, 0.81, 0.86], [H, 0, 0]),
      X(cyl(0.09, 0.09, 0.3, 8), IR, [0, 0.68, -0.62], [0, 0, H]),
    );
    return a;
  },
  a_thrower: () => {
    const a = [];
    for (const k of [-1, 1]) {
      a.push(
        b(TI, 0.16, 0.16, 2.3, 0.8, k * 0.55, 0, 0),
        TI(box(0.12, 1.45, 0.12), 0.9, [k * 0.55, 0.8, -0.28], [0.35, 0, 0]),
        TI(box(0.12, 1.45, 0.12), 0.9, [k * 0.55, 0.8, 0.28], [-0.35, 0, 0]),
      );
    }
    a.push(
      b(TI, 1.2, 0.12, 0.14, 0.8, 0, 0.1, 1.0),
      b(TI, 1.2, 0.12, 0.14, 0.8, 0, 0.1, -1.0),
      TI(cyl(0.07, 0.07, 1.3, 7), 0.7, [0, 1.45, 0], [0, 0, H]),
      TI(box(0.13, 0.13, 2.7), 1.05, [0, 1.58, -0.35], [-0.42, 0, 0]),
      b(TI, 0.62, 0.55, 0.5, 0.7, 0, 1.35, 0.85),
      ST(box(0.52, 0.3, 0.4), 0.6, [0, 1.85, 0.85]),
      X(new THREE.SphereGeometry(0.17, 7, 5), '#8d887c|10', [0, 0.45, -1.45]),
      X(box(0.03, 0.03, 0.7), C.rope, [0, 0.75, -1.55], [0.9, 0, 0]),
    );
    for (let i = 0; i < 4; i++)
      a.push(X(new THREE.IcosahedronGeometry(0.16, 0), '#8d887c|10', [-1.1 + (i % 2) * 0.28, 0.13 + (i > 2 ? 0.2 : 0), 0.6 + (i >> 1) * 0.28]));
    return a;
  },
  a_pots: () => {
    const a = [];
    for (const [x, z] of [
      [-0.45, 0.4],
      [0.45, 0.4],
      [0, -0.45],
    ]) {
      a.push(X(cyl(0.2, 0.14, 0.3, 9), '#3a322c|9', [x, 0.42, z]), X(cyl(0.17, 0.17, 0.02, 9), '#ff7a22|0', [x, 0.57, z]));
      for (let i = 0; i < 3; i++) a.push(X(box(0.035, 0.4, 0.035), IR, [x + Math.sin(i * 2.1) * 0.2, 0.18, z + Math.cos(i * 2.1) * 0.2]));
    }
    a.push(b(TI, 0.5, 0.4, 0.4, 0.9, -0.75, 0, -0.5));
    return a;
  },
  a_beacon: () => {
    const a = [];
    for (let i = 0; i < 4; i++)
      a.push(
        TI(
          box(0.1, 1.0, 0.1),
          0.8,
          [Math.sin(i * H + 0.78) * 0.38, 0.48, Math.cos(i * H + 0.78) * 0.38],
          [Math.cos(i * H + 0.78) * -0.16, 0, Math.sin(i * H + 0.78) * 0.16],
        ),
      );
    a.push(X(cyl(0.52, 0.34, 0.34, 10, true), IR, [0, 1.1, 0]), X(cyl(0.36, 0.36, 0.03, 10), IR, [0, 0.96, 0]));
    for (let i = 0; i < 6; i++) a.push(TI(cyl(0.05, 0.05, 0.7, 5), 0.5, [jr(0.3), 1.22, jr(0.3)], [jr(1.6), jr(3), jr(1.6)]));
    return a;
  },
  leaf: () => [
    b(TI, 0.94, 2.35, 0.13, 0.95, 0.47, 0, 0),
    ...[0.3, 1.05, 1.8].map((y) => b0(IR, 0.86, 0.07, 0.05, 0.45, y, 0.075)),
    ...[0.3, 1.05, 1.8].flatMap((y) => [0.18, 0.45, 0.72].map((x) => X(box(0.045, 0.045, 0.045), IR, [x, y + 0.035, 0.105], [0, 0, 0.78]))),
    X(new THREE.TorusGeometry(0.08, 0.018, 5, 10), IR, [0.8, 0.85, 0.1]),
  ],
  deck: () => [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => TI(box(1.95, 0.1, 0.12), 0.9 + 0.15 * (i % 2), [0, 0, (i + 0.5) / 8], [0, 0, 0], 1, 0.1)),
    b(TI, 0.12, 0.12, 1, 0.65, -0.8, -0.14, 0.5),
    b(TI, 0.12, 0.12, 1, 0.65, 0.8, -0.14, 0.5),
  ],
  spikes: () => {
    const a = [];
    for (let i = 0; i < 13; i++) {
      const x = ((i % 4) - 1.5) * 0.5 + jr(0.2),
        z = ((i >> 2) - 1.2) * 0.55 + jr(0.2),
        t = 0.55 + jr(0.3);
      a.push(
        TI(cyl(0.03, 0.055, 0.85, 6), 0.9, [x, 0.3, z + 0.12], [t, jr(0.6), jr(0.4)]),
        TI(con(0.032, 0.16, 6), 1.6, [x, 0.3 + 0.49 * Math.cos(t), z + 0.12 + 0.49 * Math.sin(t)], [t, 0, 0]),
      );
    }
    for (const z of [-0.6, 0.5]) a.push(TI(cyl(0.07, 0.07, 1.9, 7), 0.8, [0, 0.06, z], [0, 0, H]));
    return a;
  },
  pit: () => {
    const a = [X(box(1.7, 0.03, 1.7), '#120d08|0', [0, 0.03, 0])];
    for (let i = 0; i < 11; i++) a.push(TI(cyl(0.03, 0.03, 1.8 + rn() * 0.3, 5), 0.8, [(i - 5) * 0.17 + jr(0.06), 0.07, jr(0.2)], [H, 0, jr(0.35)]));
    for (let i = 0; i < 9; i++) a.push(TI(cyl(0.025, 0.025, 1.8, 5), 0.9, [jr(0.2), 0.1, (i - 4) * 0.2], [0, jr(0.3), H]));
    for (let i = 0; i < 20; i++)
      a.push(X(box(0.24, 0.02, 0.14), i % 2 ? '#6f7a34|7' : '#8d7a3c|7', [jr(1.6), 0.13, jr(1.6)], [jr(0.3), rn() * 3, jr(0.3)]));
    return a;
  },
  tar: () => {
    const g = new THREE.CircleGeometry(1.45, 22),
      p = g.attributes.position;
    for (let i = 1; i < p.count; i++) {
      const k = 0.82 + 0.18 * Math.sin(i * 1.9) * Math.cos(i * 0.7);
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    g.rotateX(-H);
    const a = [X(g, '#0b0908|9', [0, 0.045, 0], [0, 0, 0], 1, 0)];
    for (const [x, z] of [
      [1.15, -1.0],
      [0.8, -1.25],
    ])
      a.push(TI(cyl(0.17, 0.15, 0.42, 9), 0.7, [x, 0.21, z]), X(cyl(0.175, 0.175, 0.04, 9), IR, [x, 0.3, z]));
    return a;
  },
  rubs: () => {
    const a = [];
    for (let i = 0; i < 13; i++) {
      const r = Math.sqrt(rn()) * 0.75,
        q = rn() * 6.3,
        s = 0.16 + rn() * 0.26;
      a.push(
        RK(
          box(s * 1.35, s, s * 1.1),
          0.5 + rn() * 0.32,
          [Math.cos(q) * r, 0.05 + (1 - r) * 0.36 * rn() + s * 0.2, Math.sin(q) * r],
          [jr(1.4), rn() * 6, jr(1.4)],
        ),
      );
    }
    a.push(RK(new THREE.ConeGeometry(0.95, 0.34, 9), 0.42, [0, 0.12, 0]));
    return a;
  },
  rubw: () => {
    const a = [];
    for (let i = 0; i < 8; i++)
      a.push(TI(cyl(0.1, 0.11, 0.6 + rn() * 0.9, 6), 0.45 + rn() * 0.35, [jr(0.9), 0.1 + rn() * 0.28, jr(0.9)], [H + jr(0.7), rn() * 6, jr(0.8)]));
    a.push(X(new THREE.ConeGeometry(0.8, 0.16, 9), '#2a221a|8', [0, 0.05, 0]));
    return a;
  },
};
// ---- gates, front +z, floor at height h
const gate = (style) => {
  const D = { plain: 2.4, twin: 3.4, bridge: 3.0 }[style],
    h = { plain: 3.2, twin: 4.4, bridge: 3.8 }[style],
    a = [],
    z = D / 2 - (style === 'twin' ? 0.55 : 0.1),
    W = style === 'plain' ? 4 : style === 'twin' ? 2.3 : 4;
  const s = new THREE.Shape(
      [
        [-W / 2, -1],
        [W / 2, -1],
        [W / 2, h],
        [-W / 2, h],
      ].map((p) => new THREE.Vector2(...p)),
    ),
    o = new THREE.Path();
  o.moveTo(-0.97, -1);
  o.lineTo(-0.97, 1.45);
  o.absarc(0, 1.45, 0.97, PI, 0, true);
  o.lineTo(0.97, -1);
  o.lineTo(-0.97, -1);
  s.holes.push(o);
  const g = new THREE.ExtrudeGeometry(s, { depth: z * 2, bevelEnabled: false, curveSegments: 12 });
  g.translate(0, 0, -z);
  a.push(ST(g, 1));
  for (const q of [1, -1]) {
    for (let i = 0; i < 13; i++) {
      const t = ((i + 0.5) / 13) * PI;
      a.push(ST(box(0.235, 0.32, 0.12), i % 2 ? 1.12 : 1.02, [Math.cos(t) * 1.1, 1.45 + Math.sin(t) * 1.1, q * (z + 0.02)], [0, 0, t - H], 1, 0.1));
    }
    for (const k of [-1, 1])
      for (let y = 0; y < 1.4; y += 0.29) a.push(ST(box(0.24, 0.27, 0.12), 1.1, [k * 1.09, y + 0.14, q * (z + 0.02)], [0, 0, 0], 1, 0.1));
    a.push(b(ST, W, 0.11, 0.18, 1.1, 0, h - 0.42, q * (z + 0.04)), b(ST, W, 0.36, 0.24, 0.95, 0, h, q * (z + 0.02)));
  }
  for (let i = 0; i < 6; i++) a.push(b0(IR, 0.05, 0.5, 0.05, -0.8 + i * 0.32, 1.95, z - 0.25));
  a.push(b0(IR, 1.9, 0.05, 0.05, 0, 2.2, z - 0.25));
  const n = Math.round(W / 0.5);
  for (let i = 0; i < n; i++) a.push(b(ST, 0.17, 0.24, 0.24, 0.9, ((i + 0.5) * W) / n - W / 2, h - 0.24, z + 0.12));
  a.push(b(ST, W, 0.14, 0.34, 1.02, 0, h - 0.02, z + 0.1));
  if (style !== 'twin') {
    for (const k of [-1, 1])
      a.push(
        prism(
          ST,
          [
            [0, -1],
            [0.42, -1],
            [0.38, 0.4],
            [0.14, 1.5],
            [0.1, h - 0.7],
            [0, h - 0.4],
          ],
          0.6,
          0.95,
        ).translate(k * 1.68, 0, z),
      );
    if (style === 'bridge') {
      for (const k of [-1, 1])
        a.push(b(TI, 0.18, 0.2, 1.5, 0.8, k * 0.86, h - 0.75, z + 0.1), X(cyl(0.1, 0.1, 0.1, 8), IR, [k * 0.86, h - 0.62, z + 0.8], [0, 0, H]));
    }
  } else
    for (const k of [-1, 1]) {
      const e = 0.98,
        t = [
          ST(
            lat(18, [
              [e + 0.3, -1],
              [e + 0.26, 0.1],
              [e + 0.04, 1.0],
              [e, 1.05],
              [e, h + 0.15],
              [e + 0.18, h + 0.55],
              [e + 0.18, h + 0.92],
              [e - 0.04, h + 0.92],
              [e - 0.04, h + 0.6],
              [0, h + 0.6],
            ]),
            1,
          ),
          ST(
            lat(18, [
              [e - 0.01, h * 0.5],
              [e + 0.07, h * 0.5 + 0.03],
              [e + 0.07, h * 0.5 + 0.11],
              [e - 0.01, h * 0.5 + 0.14],
            ]),
            1.1,
          ),
        ];
      ring(e + 0.1, 10, (x, Z, q) => t.push(ST(box(0.15, 0.32, 0.2), 0.9, [x, h + 0.3, Z], [0, q, 0])));
      for (const Z of [1, -1]) for (const T1 of t) a.push(T1.clone().translate(k * 1.58, 0, Z * (D / 2 - 0.98) * 0.72));
      a.push(b(ST, 1.7, h, 1.2, 0.96, k * 1.58, 0, 0));
    }
  return a;
};
// ---- keeps
const kstage = [
  [3.5, 6],
  [4.5, 8],
  [5.5, 10],
];
const steepRoof = (n, e, h, y0 = 0.05) => {
  const s = spin(n);
  return [
    ST(
      lat(n, [
        [R(n, e + 0.1), 0],
        [R(n, e + 0.1), y0 + 0.42],
        [R(n, e - 0.1), y0 + 0.42],
      ]),
      1,
      [0, 0, 0],
      [0, s, 0],
    ),
    RF(
      lat(n, [
        [R(n, e + 0.12), y0 + 0.36],
        [R(n, e + 0.26), y0 + 0.38],
        [R(n, e * 0.82), y0 + 0.4 + h * 0.22],
        [R(n, e * 0.42), y0 + 0.4 + h * 0.62],
        [0, y0 + 0.4 + h],
      ]),
      1,
      [0, 0, 0],
      [0, s, 0],
    ),
    X(cyl(0.04, 0.06, 0.9, 6), IR, [0, y0 + h + 0.6, 0]),
    X(new THREE.SphereGeometry(0.13, 8, 6), C.gold, [0, y0 + h + 0.45, 0]),
  ];
};
const kdoor = () => {
  const a = [];
  for (let i = 0; i < 4; i++) a.push(b(ST, 2.3, 0.16 * (4 - i), 0.34, i % 2 ? 0.85 : 1.05, 0, 0, 0.25 + i * 0.3));
  a.push(
    b(ST, 2.2, 3.1, 0.34, 0.95, 0, 0, 0.02),
    ST(arch(1.5, 2.35, 0.14, 10), 1.12, [0, 0.55, 0.12]),
    TI(arch(1.16, 2.12, 0.12, 10), 0.75, [0, 0.62, 0.18]),
    b(ST, 2.5, 0.2, 0.55, 1.1, 0, 3.05, 0.08),
  );
  for (const y of [1.1, 1.8]) a.push(b0(IR, 1.05, 0.07, 0.05, 0, y, 0.31));
  a.push(X(new THREE.TorusGeometry(0.09, 0.02, 5, 12), IR, [0.32, 1.45, 0.33]));
  return a;
};
const turret = (L, hi) => [
  ST(
    lat(14, [
      [0, -1.7],
      [0.35, -1.35],
      [0.84, -0.6],
      [0.86, 0],
      [0.86, hi],
      [1.0, hi + 0.22],
      [1.0, hi + 0.34],
      [0.86, hi + 0.34],
    ]),
    0.98,
  ),
  RF(
    lat(16, [
      [1.06, hi + 0.26],
      [1.18, hi + 0.28],
      [0.82, hi + 0.95],
      [0.38, hi + 1.95],
      [0, hi + 2.95],
    ]),
    1,
  ),
  X(cyl(0.03, 0.04, 0.8, 6), IR, [0, hi + 3.1, 0]),
  ...[0, 1, 2, 3, 4].map((i) => X(box(0.16, 0.5, 0.05), GL, [Math.sin(i * 1.257) * 0.85, hi - 0.55, Math.cos(i * 1.257) * 0.85], [0, i * 1.257, 0])),
];
const hall = (e, h) => {
  const a = [],
    w = e - 1.35,
    rh = w * 1.75,
    L = e - 1.1;
  const s = new THREE.Shape(
      [
        [-w, 0],
        [w, 0],
        [w, 1.0],
        [0, 1.0 + rh],
        [-w, 1.0],
      ].map((p) => new THREE.Vector2(...p)),
    ),
    g = new THREE.ExtrudeGeometry(s, { depth: L * 2, bevelEnabled: false });
  g.translate(0, 0, -L);
  a.push(ST(g, 1.05));
  for (const k of [-1, 1]) {
    const l = Math.hypot(w + 0.3, (rh * (w + 0.3)) / w),
      t = Math.atan2(rh, w);
    a.push(RF(box(L * 2 + 0.5, 0.12, l).rotateY(H), 1, [(k * (w + 0.3)) / 2, 1.0 + rh - (l / 2) * Math.sin(t) + 0.09, 0], [0, 0, -k * t]));
    for (const z of [1, -1])
      a.push(b(ST, 0.5, 1.5 + rh * 0.1, 0.5, 1.05, k * w, 0, z * L), X(con(0.36, 0.9, 4), IR, [k * w, 1.95 + rh * 0.1, z * L], [0, PI / 4, 0]));
  }
  a.push(TI(cyl(0.11, 0.11, L * 2 + 0.6, 6), 0.7, [0, 1.06 + rh, 0], [H, 0, 0]));
  for (const z of [1, -1]) {
    a.push(ST(arch(w * 0.62, rh * 0.72, 0.1, 10), 1.12, [0, 0.9, z > 0 ? L : -L - 0.1]));
    for (const x of [-0.2, 0, 0.2])
      a.push(
        X(
          box(w * 0.16, rh * (0.5 - Math.abs(x) * 0.6), 0.05),
          GL,
          [x * w, 1.15 + rh * 0.25 - Math.abs(x) * rh * 0.12, z * (L + 0.11)],
          [0, z > 0 ? 0 : PI, 0],
        ),
      );
  }
  for (const k of [-1, 1])
    for (const z of [-0.5, 0, 0.5]) {
      const y = 1.0 + rh * 0.35,
        x = w * 0.66;
      a.push(
        b(ST, 0.6, 0.7, 0.55, 1, k * x, y, z * L),
        RF(con(0.55, 0.6, 4), 1, [k * x, y + 1.0, z * L], [0, PI / 4, 0]),
        X(box(0.05, 0.42, 0.3), GL, [k * (x + 0.31), y + 0.38, z * L]),
      );
    }
  return a;
};
// ---- houses (front +z)
const home = (v) => {
  const o = [
      [2.3, 1.25, 2.3, 1.35, '#e8dcc0|3'],
      [2.1, 1.2, 2.4, 1.4, '#e3c391|3'],
      [2.4, 1.2, 2.2, 1.25, '#dcb79f|3'],
      [2.1, 1.75, 2.2, 1.2, '#e6d3ab|3'],
    ][v],
    [w, h, d, rh, wl] = o,
    a = house({ w, h, d, rh, wall: wl, roof: C.thatch, ov: 0.24, oz: 0.22, sag: 0.08 }),
    f = d / 2 + 0.02;
  door(a, v % 2 ? -0.4 : 0.38, 0, f, { w: 0.36, h: 0.68, c: C.wood });
  win(a, v % 2 ? 0.45 : -0.5, 0.5, f, { w: 0.28, h: 0.3, glow: 1, shut: C.wood });
  win(a, 0, h + 0.22, f, { w: 0.24, h: 0.26, glow: 1 });
  for (const k of [-1, 1])
    for (const z of [-0.5, 0.5]) win(a, k * (w / 2 + 0.02), 0.5, z, { w: 0.26, h: 0.28, glow: 1, shut: z > 0 ? C.wood : 0 }, k * H);
  if (v === 3) for (const x of [-0.55, 0.55]) win(a, x, 1.05, f, { w: 0.24, h: 0.26, glow: 1 });
  win(a, 0, 0.5, -f, { w: 0.28, h: 0.28, glow: 1 }, PI);
  chimney(a, v % 2 ? 0.5 : -0.52, -0.55, h * 0.5, h + rh + 0.45, 0.21, C.stone);
  if (v % 2)
    for (let i = 0; i < 5; i++) a.push(lie(0.08, 0.8, 7, C.bark, w / 2 + 0.16 + (i % 3) * 0.15 - (i > 2 ? -0.07 : 0), i > 2 ? 0.14 : 0, -0.4));
  else a.push(cy(0.17, 0.15, 0.4, 10, C.wood, w / 2 + 0.25, 0, 0.8));
  return auto(a);
};
Object.assign(G, {
  barracks: () => {
    const a = house({ w: 2.4, h: 1.5, d: 4.5, rh: 1.25, wall: '#d9c7a4|3', roof: C.thatch, ov: 0.24, oz: 0.2, sag: 0.06, posts: 6 }),
      B = [];
    put(B, a, 0, 0, -0.1, H);
    const f = 1.12;
    door(B, 0, 0, f, { w: 0.62, h: 0.9, c: C.wood });
    for (const x of [-1.7, -0.95, 0.95, 1.7]) win(B, x, 0.62, f, { w: 0.28, h: 0.34, glow: 1 });
    chimney(B, 1.4, -0.4, 0.8, 3.1, 0.24, C.stone);
    const r = auto(B);
    for (const x of [-1.5, -1.2, -0.9])
      r.push(TI(cyl(0.02, 0.02, 1.5, 5), 1.4, [x, 0.72, 1.42], [-0.25, 0, 0]), X(con(0.05, 0.18, 4), IR, [x, 1.52, 1.21], [-0.25, 0, 0]));
    r.push(
      X(cyl(0.27, 0.27, 0.05, 14), '#b9382c|6', [1.25, 0.62, 1.32], [H - 0.25, 0, 0]),
      X(new THREE.SphereGeometry(0.07, 7, 5), IR, [1.25, 0.62, 1.36]),
    );
    return r;
  },
  yard: () => {
    const B = [];
    put(B, house({ w: 1.7, h: 1.25, d: 2.0, rh: 0.9, wall: '#8a6846|1', roof: C.thatch, ov: 0.2, oz: 0.18 }), -1.0, 0, -0.3, H);
    door(B, -1.0, 0, 0.6, { w: 0.4, h: 0.7, c: C.wood });
    const r = auto(B);
    for (let i = 0; i < 9; i++)
      r.push(
        ST(box(0.42, 0.26, 0.3), 1 + jr(0.2), [0.75 + (i % 3) * 0.46, 0.13 + (i > 5 ? 0.27 : 0), -0.8 + (((i / 3) | 0) % 2) * 0.4], [0, jr(0.2), 0]),
      );
    r.push(
      ST(box(0.7, 0.55, 0.5), 1.05, [1.1, 0.28, 0.65], [0, 0.3, 0]),
      TI(box(0.1, 2.3, 0.1), 0.8, [0.35, 1.15, 0.1]),
      TI(box(1.5, 0.1, 0.1), 0.8, [0.9, 2.2, 0.1], [0, 0, 0.12]),
      X(box(0.02, 1.0, 0.02), C.rope, [1.5, 1.75, 0.1]),
      ST(box(0.36, 0.26, 0.28), 1.1, [1.5, 1.15, 0.1]),
      TI(box(0.08, 1.0, 0.08), 0.8, [0.65, 1.85, 0.1], [0, 0, -0.8]),
    );
    return r;
  },
  well: () => [
    ST(
      lat(14, [
        [0.62, -0.3],
        [0.62, 0.55],
        [0.44, 0.55],
        [0.44, 0.1],
      ]),
      1.05,
    ),
    X(cyl(0.44, 0.44, 0.02, 14), '#16303a|9', [0, 0.22, 0]),
    b(TI, 0.1, 1.35, 0.1, 0.9, -0.55, 0.1, 0),
    b(TI, 0.1, 1.35, 0.1, 0.9, 0.55, 0.1, 0),
    TI(cyl(0.07, 0.07, 1.1, 7), 0.8, [0, 1.05, 0], [0, 0, H]),
    prism(
      RF,
      [
        [0.62, 1.32],
        [0, 1.82],
        [-0.62, 1.32],
        [-0.62, 1.4],
        [0, 1.92],
        [0.62, 1.4],
      ],
      1.5,
      1,
    ),
    X(box(0.015, 0.4, 0.015), C.rope, [0, 0.85, 0]),
    TI(cyl(0.12, 0.1, 0.2, 9), 0.9, [0, 0.6, 0]),
  ],
  house0: () => home(0),
  house1: () => home(1),
  house2: () => home(2),
  house3: () => home(3),
  market: () => {
    const r = [];
    [
      [-1.45, -0.9, 0.2],
      [1.35, -1.0, -0.15],
      [-1.3, 1.0, -0.1],
      [1.4, 0.95, 0.12],
    ].forEach(([x, z, q], i) => {
      const a = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.push(b(TI, 0.07, sz > 0 ? 1.25 : 1.5, 0.07, 0.9, sx * 0.72, 0, sz * 0.45));
      a.push(b(TI, 1.45, 0.08, 0.6, 1.1, 0, 0.55, 0.2), b(TI, 1.4, 0.5, 0.05, 0.8, 0, 0.05, 0.48));
      for (let k = 0; k < 7; k++) a.push((k % 2 ? CL2 : CL)(box(0.23, 0.04, 1.35), 1, [(k - 3) * 0.23, 1.42, 0.05], [0.24, 0, 0]));
      for (let k = 0; k < 8; k++)
        a.push(
          X(new THREE.IcosahedronGeometry(0.075, 0), ['#c8452e|0', '#d9a63c|0', '#7f9a45|0', '#c98a4a|0'][(k + i) % 4], [
            -0.55 + k * 0.15,
            0.66,
            0.2 + jr(0.2),
          ]),
        );
      for (const g of a) {
        g.rotateY(q);
        g.translate(x, 0, z);
        r.push(g);
      }
    });
    r.push(
      TI(cyl(0.05, 0.06, 2.6, 7), 0.9, [0, 1.3, 0]),
      X(new THREE.SphereGeometry(0.1, 8, 6), C.gold, [0, 2.65, 0]),
      ST(
        lat(8, [
          [0.6, -0.1],
          [0.6, 0.18],
          [0.4, 0.18],
          [0.4, 0.36],
          [0, 0.36],
        ]),
        1,
      ),
    );
    return r;
  },
});
const memo = {};
const later = (k) => {
  const [f, ...a] = k.split(':');
  if (G[f]) return G[f](...a.map(Number));
  const N = +a[0],
    e = +a[1];
  const make = {
    shaft: () => shaft(N, e),
    base: () => base(N, e),
    band: () => band(N, e),
    head: () => head(N, e, a[2] ? +a[2] : 0.24),
    floor: () => [floor(N, R(N, e + 0.04))],
    quoin: () => quoins(e),
    cone: () => roofOn(N, e, 'cone'),
    pyramid: () => roofOn(N, e, 'pyramid'),
    hoarding: () => hoard(N, e),
    m: () => merl[a[0]](0.56),
    gate: () => gate(a[0]),
    kroof: () => steepRoof(N, e, +a[2]),
    kdoor,
    turret: () => turret(0, N),
    hall: () => hall(N, 0),
  }[f];
  if (make) return make();
  console.error(`No shape called ${k}`); // one unknown shape must not take the whole picture down
  return [ST(box(0.5, 0.5, 0.5), 1, [0, 0.25, 0])];
};
// Models of the ages come by name from ages/models_of.js: 'K|id|region|variant'. It keeps them; nothing of them stays here
export const AGES = { make: null, used: null };
export const shape = (k) => {
  if (k[0] === 'K' && AGES.make) return AGES.make(k);
  if (!memo[k]) {
    const far = k.indexOf('~');
    if (far > 0) {
      const b = k.slice(0, far);
      if (k[far + 1] === '2' && G[b + '_far']) {
        sd = 7;
        return (memo[k] = done(G[b + '_far']())); // great works of the later ages bring their own far picture
      }
      if (G[b + '_plain']) {
        sd = 7;
        return (memo[k] = done(G[b + '_plain']()));
      }
      const g = shape(b);
      return (memo[k] =
        g.attributes.position.count < (k.startsWith('p_') ? 300 : 420)
          ? g
          : coarse(g, (k[far + 1] === '1' ? 0.42 : 0.75) * (/^c_.*[23][ab]?$/.test(b) ? 1.75 : 1)));
    }
    sd = 3;
    for (const c of k) sd = ((sd * 31 + c.charCodeAt(0)) % 2147483646) + 1;
    memo[k] = done(half[k] || later(k));
    delete half[k];
  }
  return memo[k];
};
// the first half of making a shape (its parts, not yet joined), so that a large one is spread over two pictures
const half = {};
export const ahead = (k) => {
  if (memo[k] || half[k] || !G[k]) return;
  sd = 3;
  for (const c of k) sd = ((sd * 31 + c.charCodeAt(0)) % 2147483646) + 1;
  half[k] = G[k]();
};

// the same shape for far off: pieces of it smaller than `min` are left out. Joined corners tell which triangles belong together
export function coarse(g, min) {
  const p = g.attributes.position.array,
    n = p.length / 3,
    up = new Int32Array(n).map((_, i) => i),
    at = new Map(),
    find = (i) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
  for (let i = 0; i < n; i++) {
    const k = (Math.round(p[i * 3] * 500) * 73856093) ^ (Math.round(p[i * 3 + 1] * 500) * 19349663) ^ (Math.round(p[i * 3 + 2] * 500) * 83492791),
      o = at.get(k);
    if (o === undefined) at.set(k, i);
    else up[find(i)] = find(o);
  }
  for (let i = 0; i < n; i += 3) {
    up[find(i + 1)] = find(i);
    up[find(i + 2)] = find(i);
  }
  const box = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    let b = box.get(r);
    if (!b) box.set(r, (b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]));
    for (let q = 0; q < 3; q++) {
      const v = p[i * 3 + q];
      if (v < b[q]) b[q] = v;
      if (v > b[q + 3]) b[q + 3] = v;
    }
  }
  const keep = [];
  for (let i = 0; i < n; i += 3) {
    const b = box.get(find(i)),
      e = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((x, y) => y - x);
    if (e[0] >= min && e[1] >= min * 0.45) keep.push(i, i + 1, i + 2);
  }
  if (keep.length < 12) return g;
  const o = new THREE.BufferGeometry();
  for (const a in g.attributes) {
    const s = g.attributes[a],
      z = s.itemSize,
      r = new Float32Array(keep.length * z);
    for (let i = 0; i < keep.length; i++) for (let q = 0; q < z; q++) r[i * z + q] = s.array[keep[i] * z + q];
    o.setAttribute(a, new THREE.BufferAttribute(r, z));
  }
  return o;
}
// for tests: how much the models of the ages take
export const has_shape = (k) => ATLAS.at.has(k);
export const lay = (k) => ATLAS.put(k);
export const aged_size = () => ({ corners: ATLAS.aged, all: ATLAS.nv, models: [...ATLAS.at.values()].filter((e) => e.k).length, free: ATLAS.V.free });
export { mk, ST, RK, TI, RF, CL, CL2, X, IR, DK, GL, b, b0, auto, prism, jr, rn, ring, floor, lat, arch, keep, slot, R, spin };

// ---- all shapes lie in one set of buffers, so that a whole city is one order to the graphics card instead of one for each shape.
// Corners are packed small: normal in bytes, colour in 16 bits (0..4), and in `sl` its slots with the surface as the fourth number
// Models of the ages (names that begin with K) come and go: over MOST corners those longest unseen give their room to new ones.
class Room {
  constructor() {
    this.l = []; // [start, length] of free pieces, in order
    this.free = 0;
  }
  take(n) {
    let b = -1;
    this.l.forEach((f, i) => f[1] >= n && (b < 0 || f[1] < this.l[b][1]) && (b = i));
    if (b < 0) return -1;
    const f = this.l[b],
      at = f[0];
    f[0] += n;
    f[1] -= n;
    if (!f[1]) this.l.splice(b, 1);
    this.free -= n;
    return at;
  }
  give(at, n) {
    let i = this.l.findIndex((f) => f[0] > at);
    if (i < 0) i = this.l.length;
    this.l.splice(i, 0, [at, n]);
    this.free += n;
    for (const j of [i, i - 1]) {
      const a = this.l[j],
        b = this.l[j + 1];
      if (a && b && a[0] + a[1] === b[0]) {
        a[1] += b[1];
        this.l.splice(j + 1, 1);
      }
    }
  }
}
export const MOST = 1.4e6; // corners of all models of the ages together: about 60 MB
const ATLAS = {
  V: new Room(),
  I: new Room(),
  aged: 0, // corners of models of the ages
  clock: 0,
  sweep(goal) {
    const used = new Set();
    for (const u of this.users) for (const p of u.pools.values()) if (p.n) (used.add(p.e), used.add(p.thin));
    const old = [...this.at.values()].filter((e) => e.k && !used.has(e) && e.t < this.clock).sort((a, b) => a.t - b.t);
    for (const e of old) {
      if (this.aged <= goal) return;
      this.V.give(e.v0, e.nv);
      this.I.give(e.i0 / 4, e.n);
      this.aged -= e.nv;
      this.at.delete(e.k);
      for (const u of this.users) for (const p of u.pools.values()) if (p.e === e || p.thin === e) p.gone = true; // whoever still holds the pool wakes it (put)
    }
  },
  g: null,
  nv: 0,
  ni: 0,
  capV: 0,
  capI: 0,
  at: new Map(),
  users: new Set(),
  room(v, i) {
    if (this.g && this.nv + v <= this.capV && this.ni + i <= this.capI) return;
    const V = Math.max(this.capV * 2, this.nv + v, 1 << 20),
      I = Math.max(this.capI * 2, this.ni + i, 1 << 21),
      old = this.g?.attributes,
      ix = this.g?.index;
    this.g?.dispose();
    const g = (this.g = new THREE.InstancedBufferGeometry()),
      mk = (k, T, n, norm) => {
        const a = new T(V * n);
        if (old) a.set(old[k].array.subarray(0, this.nv * n));
        g.setAttribute(k, new THREE.BufferAttribute(a, n, norm));
      };
    mk('position', Float32Array, 3);
    mk('normal', Int8Array, 4, true);
    mk('uv', Float32Array, 2);
    mk('col', Uint16Array, 4, true);
    mk('sl0', Uint8Array, 4, true);
    const a = new Uint32Array(I);
    if (ix) a.set(ix.array.subarray(0, this.ni));
    g.setIndex(new THREE.BufferAttribute(a, 1));
    g.instanceCount = 1;
    g.setDrawRange(0, 0);
    this.capV = V;
    this.capI = I;
    for (const u of this.users) u.me.geometry = g;
  },
  // where a shape lies: its first index and how many, and how far it reaches from its own middle
  put(k) {
    let e = this.at.get(k);
    if (e) {
      e.t = this.clock;
      return e;
    }
    const s = weld(shape(k)),
      A = s.attributes,
      n = A.position.count,
      m = s.index.count,
      own = k[0] === 'K';
    let v0 = -1,
      i0 = -1;
    if (own) {
      if (this.aged + n > MOST) this.sweep(Math.min(MOST * 0.8, MOST - n));
      this.aged += n;
      v0 = this.V.take(n);
      i0 = this.I.take(m);
    }
    this.room(v0 < 0 ? n : 0, i0 < 0 ? m : 0);
    const newV = v0 < 0,
      newI = i0 < 0;
    if (newV) v0 = this.nv;
    if (newI) i0 = this.ni;
    const g = this.g,
      B = g.attributes;
    B.position.array.set(A.position.array, v0 * 3);
    B.uv.array.set(A.uv.array, v0 * 2);
    const N = A.normal.array,
      C = A.color.array,
      S = A.sl.array,
      T = A.mt.array,
      n8 = B.normal.array,
      c16 = B.col.array,
      s8 = B.sl0.array;
    for (let i = 0; i < n; i++) {
      const a = (v0 + i) * 4,
        b = i * 3;
      for (let q = 0; q < 3; q++) {
        n8[a + q] = Math.round(N[b + q] * 127);
        c16[a + q] = Math.min(65535, Math.round(C[b + q] * 16383.75));
        s8[a + q] = S[b + q] + 0.5;
      }
      s8[a + 3] = T[i] + 0.5;
    }
    const X = g.index.array,
      x = s.index.array;
    for (let i = 0; i < m; i++) X[i0 + i] = x[i] + v0;
    for (const q in B) {
      const a = B[q];
      a.addUpdateRange(v0 * a.itemSize, n * a.itemSize);
      a.needsUpdate = true;
    }
    g.index.addUpdateRange(i0, m);
    g.index.needsUpdate = true;
    if (newV) this.nv += n;
    if (newI) this.ni += m;
    e = { i0: i0 * 4, n: m, b: ball(A.position.array), ...(own && { k, v0, nv: n, t: this.clock }) };
    this.at.set(k, e);
    return e;
  },
};
// ---- a set of drawn kits: solid, ghost or outline. add() rows of 20 numbers under a shape name. The rows go to the card as one picture of numbers (uKit), five dots a row;
// its first line says for each order where its rows begin. The material must be the set's own
const ROW = 200;
export class KitSet {
  constructor(scene, material, o = {}) {
    Object.assign(this, { scene, material, cast: 0, order: 0, ...o });
    this.pools = new Map();
    this.count = 0;
    this.live = [];
    ATLAS.room(0, 0);
    const me = (this.me = new THREE.Mesh(ATLAS.g, material));
    ATLAS.users.add(this);
    me.frustumCulled = false;
    me.cast = this.cast;
    me.renderOrder = this.order;
    me.kit = this;
    me.visible = false;
    this.u = { value: null };
    for (const m of [material, material.depth]) if (m) m.uniforms = { ...m.uniforms, uKit: this.u };
    this.size(o.room || 512);
    this.c = new Int32Array(1000);
    this.o = new Int32Array(1000);
    this.i = new Int32Array(1000);
    scene.add(me);
    me.onAfterRender = (r, s, c, g, m) => (r.info.render.triangles += this.draw(r.getContext(), m === material.depth));
  }
  size(n) {
    this.cap = n;
    if (this.moves) return;
    const h = Math.ceil(n / ROW) + 1;
    this.a = new Float32Array(ROW * 5 * 4 * h);
    this.u.value?.dispose();
    const t = (this.u.value = new THREE.DataTexture(this.a, ROW * 5, h, THREE.RGBAFormat, THREE.FloatType));
    t.needsUpdate = true;
  }
  pool(k) {
    let p = this.pools.get(k);
    if (!p) {
      p = { k, e: ATLAS.put(k), thin: null, a: new Float32Array(320), n: 0, see: 0 };
      if (this.cast === 1 && !k.includes('~') && !k.includes('#') && !k.includes('shaft')) {
        const t = ATLAS.put(k + '~1');
        if (t.n < p.e.n * 0.9) p.thin = t;
      }
      this.pools.set(k, p);
    }
    return p;
  }
  begin() {
    for (const p of this.pools.values()) p.n = 0;
  }
  add(k, rows) {
    this.put(this.pool(k), rows);
  }
  put(p, rows) {
    if (p.gone) {
      p.e = ATLAS.put(p.k);
      if (p.thin) p.thin = ATLAS.put(p.k + '~1');
      p.gone = false;
    }
    const n = rows.length / 20;
    if ((p.n + n) * 20 > p.a.length) {
      const a = new Float32Array(Math.max((p.n + n) * 20, p.a.length * 2));
      a.set(p.a.subarray(0, p.n * 20));
      p.a = a;
    }
    p.a.set(rows, p.n * 20);
    p.n += n;
  }
  end() {
    let n = 0;
    this.live = [];
    ATLAS.clock++;
    for (const p of this.pools.values())
      if (p.n) {
        p.e.t = ATLAS.clock;
        if (p.thin) p.thin.t = ATLAS.clock;
        this.live.push(p);
        p.see = p.n;
        n += p.n;
      }
    this.count = n;
    this.me.visible = n > 0;
    if (this.cast === 1) seen.stale = true;
    if (n > this.cap) this.size(Math.ceil(n * 1.4));
    this.pack();
  }
  // rows of one shape side by side; those in sight (see) first, so that the picture draws only them and the shadows all
  pack() {
    if (this.moves) return;
    const a = this.a;
    let o = 0;
    this.live.forEach((p, d) => {
      a[d * 4] = o;
      a.set(p.n * 20 === p.a.length ? p.a : p.a.subarray(0, p.n * 20), (ROW + o) * 20);
      o += p.n;
    });
    if (o) {
      const t = this.u.value;
      t.clearUpdateRanges();
      t.needsUpdate = true;
    }
  }
  cull() {
    let ch = false;
    for (const p of this.live) {
      const b = p.e.b,
        n = sort(p.a, p.n, 20, (a, o) => {
          const s = Math.max(a[o + 4], a[o + 5], a[o + 6]);
          return a[o + 16] ? inside(a[o], a[o + 1], a[o + 2], (b.r + Math.abs(b.y)) * s) : inside(a[o], a[o + 1] + b.y * a[o + 5], a[o + 2], b.r * s);
        });
      if (n !== p.see || n < p.n) ch = true;
      p.see = n;
    }
    if (ch) this.pack();
  }
  draw(gl, deep) {
    if (this.moves) return this.each(gl, deep);
    const L = this.live,
      thin = deep && this.flat,
      c = this.c,
      o = this.o,
      I = this.i;
    let n = 0,
      tri = 0;
    for (const p of L) {
      const e = (thin && p.thin) || p.e;
      c[n] = e.n;
      o[n] = e.i0;
      I[n] = deep ? p.n : p.see;
      tri += (e.n / 3) * I[n++];
    }
    if (!n) return 0;
    const x = this.x === undefined ? (this.x = gl.getExtension('WEBGL_multi_draw')) : this.x;
    if (x) x.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, c, 0, gl.UNSIGNED_INT, o, 0, I, 0, n);
    else {
      const P = gl.getParameter(gl.CURRENT_PROGRAM),
        l = (this.loc ??= new Map()).get(P) ?? this.loc.set(P, gl.getUniformLocation(P, 'uDraw')).get(P);
      for (let d = 0; d < n; d++)
        if (I[d]) {
          gl.uniform1i(l, d);
          gl.drawElementsInstanced(gl.TRIANGLES, c[d], gl.UNSIGNED_INT, o[d], I[d]);
        }
    }
    return tri;
  }
  // for what moves in every picture: a changed picture of numbers would make the page wait for the card, so the rows go along with the orders
  each(gl, deep) {
    const P = gl.getParameter(gl.CURRENT_PROGRAM),
      m = (this.loc ??= new Map());
    let l = m.get(P);
    if (l === undefined) m.set(P, (l = gl.getUniformLocation(P, 'uRow[0]')));
    let tri = 0;
    for (const p of this.live)
      for (let i = 0; i < p.n; i += 40) {
        const n = Math.min(40, p.n - i);
        gl.uniform4fv(l, p.a, i * 20, n * 20);
        gl.drawElementsInstanced(gl.TRIANGLES, p.e.n, gl.UNSIGNED_INT, p.e.i0, n);
        tri += (p.e.n / 3) * n;
      }
    return tri;
  }
}
