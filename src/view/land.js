// The land: ground, water, bridges, trees, rocks, reeds, grass, fields. Any size w.N. It is cut into squares of 31 tiles; far squares are drawn coarser, unseen ones not at all.
// All read from World; update() looks for what changed and touches only the squares it is in.
import { VALLEY } from '../sim/marches.js';
import * as THREE from 'three';
import { U, mat } from './gl.js';
import { rng, dt } from './tex.js';
import { vn } from './draw.js';
import { part, lathe, rod, M } from './models.js';
import { weld } from './weld.js';
import { seen, inside, sort, ball, fog } from './seen.js';
import { wild, beyond, strip } from './wild.js';
import { sea_steps, Sea } from './sea_look.js';
import { brook } from '../sim/marches.js';
import { inner } from './yards.js';
import { touch } from './bands.js';
const C = 31,
  CV = 63,
  ZR = 6,
  /* how wide a border is painted, in tiles */ ss = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  hs = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
const attr = (g, o) => {
  for (const k in o) g.setAttribute(k, new THREE.BufferAttribute(o[k][0], o[k][1]));
  return g;
};
// the graphics chip has it now: the page's own copy is let go (Land.shape makes a new one when the ground changes)
function handed() {
  this.array = null;
}
// ---- trees: painted leaf sprays with rounded light. lod 0 near, 1 middle, 2 far: fewer and larger sprays
function cards(list) {
  const P = [],
    Nn = [],
    V = [],
    K = [],
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    v = new THREE.Vector3();
  for (const c of list) {
    if (!c.U) {
      e.set(...c.r);
      q.setFromEuler(e);
    }
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      if (c.U) v.set(c.U[0] * a + c.V[0] * b, c.U[1] * a + c.V[1] * b, c.U[2] * a + c.V[2] * b);
      else v.set(a * c.w, b * c.h, 0).applyQuaternion(q);
      const x = c.p[0] + v.x,
        y = c.p[1] + v.y,
        z = c.p[2] + v.z;
      P.push(x, y, z);
      const n = [x - c.m[0], (y - c.m[1]) * 1.1, z - c.m[2]],
        l = Math.hypot(...n) || 1;
      Nn.push(n[0] / l, n[1] / l, n[2] / l);
      V.push(c.u + (a * 0.5 + 0.5) * 0.5, b * 0.5 + 0.5);
      K.push(...c.t(x, y, z));
    }
  }
  const n = P.length / 3;
  return attr(new THREE.BufferGeometry(), {
    position: [new Float32Array(P), 3],
    normal: [new Float32Array(Nn), 3],
    uv: [new Float32Array(V), 2],
    color: [new Float32Array(K), 3],
    mt: [new Float32Array(n), 1],
  });
}
const ROUND = [
    [0, 3.05, 0, 1.05],
    [0.75, 2.55, 0.2, 0.8],
    [-0.7, 2.6, 0.3, 0.78],
    [0.1, 2.45, -0.8, 0.8],
    [-0.2, 2.3, 0.75, 0.72],
    [0.15, 3.75, 0.05, 0.66],
  ],
  OAK = [
    [0, 2.75, 0, 1.15],
    [1.15, 2.35, 0.25, 0.88],
    [-1.1, 2.4, 0.35, 0.86],
    [0.2, 2.3, -1.15, 0.86],
    [-0.25, 2.15, 1.1, 0.82],
    [0.65, 3.2, -0.5, 0.7],
    [-0.6, 3.25, 0.1, 0.72],
  ],
  BIRCH = [
    [0, 2.1, 0, 0.52],
    [0.18, 2.8, 0.1, 0.62],
    [-0.16, 3.45, -0.08, 0.56],
    [0.08, 4.1, 0.04, 0.44],
    [0, 4.65, 0, 0.28],
  ];
function broad(seed, lod = 0, blobs = ROUND, dk = [0.036, 0.066, 0.02], lt = [0.15, 0.2, 0.05]) {
  const r = rng(seed),
    L = [],
    f = [1.2, 0.42, 0.18][lod],
    big = [1, 1.55, 2.2][lod];
  for (const [x, y, z, R] of blobs) {
    const n = Math.max(2, Math.round((13 * f * R) / 0.8));
    for (let i = 0; i < n; i++) {
      const v = 1 - ((i + 0.5) / n) * 1.75,
        w = Math.sqrt(Math.max(0, 1 - v * v)),
        q = i * 2.4 + seed,
        k = (R * (0.66 + 0.24 * r())) / (lod ? 1.3 : 1),
        o = new THREE.Vector3(Math.cos(q) * w + (r() - 0.5) * 0.7, v + (r() - 0.5) * 0.7 + 0.15, Math.sin(q) * w + (r() - 0.5) * 0.7).normalize(),
        a = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).cross(o).normalize(),
        b = o.clone().cross(a),
        s = (0.44 + 0.17 * r()) * big,
        g = 0.84 + 0.32 * r();
      // every spray lies on its own cushion of leaves: light on top of each, dark underneath and between
      const t = (X, Y, Z) => {
        const c = Math.max(0, Math.min(1, (Y - 1.7) / 2.6)),
          e = Math.max(0, Math.min(1, ((Y - y) / R) * 0.55 + 0.5)),
          h = 0.4 * c + 0.52 * e * e + 0.08 * Math.min(1, Math.hypot(X, Z) / 1.5);
        return dk.map((d, m) => (d + (lt[m] - d) * h * 1.12) * g);
      };
      L.push({
        p: [x + Math.cos(q) * w * k, y + v * k * 0.85, z + Math.sin(q) * w * k],
        U: [a.x * s, a.y * s, a.z * s],
        V: [b.x * s, b.y * s, b.z * s],
        u: 0,
        m: [x * 0.75, y * 0.7 + 2.35 * 0.3 - 0.25, z * 0.75],
        t,
      });
    }
  }
  return cards(L);
}
// a fir: skirts of boughs that hang out over each other, dark inside, light at the tips
function pine(seed, lod = 0, old = 0) {
  const r = rng(seed),
    L = [],
    T = [9, 6, 4][lod],
    dk = [0.012, 0.034, 0.02],
    lt = [0.066, 0.122, 0.05];
  for (let i = 0; i < T; i++) {
    const l = i / (T - 1),
      y = old ? 4.35 - 2.9 * Math.pow(l, 0.95) : 4.55 - 3.75 * Math.pow(l, 0.92),
      R = old ? 0.3 + 1.05 * Math.sin(Math.min(1, l * 1.12) * 2.25) + (i & 1 ? 0.16 : -0.06) : 0.16 + 1.22 * Math.pow(l, 0.85),
      n = [
        [5, 6, 7, 8, 9, 9, 10, 10, 10],
        [4, 5, 6, 6, 7, 7],
        [4, 5, 5, 6],
      ][lod][i],
      dr = 0.3 + 0.42 * l;
    for (let k = 0; k < n; k++) {
      const q = ((k + 0.5 * (i & 1) + 0.35 * (r() - 0.5)) / n) * 6.283,
        c = Math.cos(q),
        s = Math.sin(q),
        len = R * (0.84 + 0.3 * r()),
        half = Math.max(0.17, R * Math.tan(Math.PI / n) * [1.45, 1.6, 1.7][lod]),
        d = dr * (0.85 + 0.3 * r()),
        tw = (r() - 0.5) * 0.5;
      L.push({
        U: [(c * len) / 2, (-d * len) / 2, (s * len) / 2],
        V: [-s * half, tw * half, c * half],
        p: [(c * len) / 2, y - (d * len) / 2, (s * len) / 2],
        u: 0.5,
        m: [0, y - R * 1.05, 0],
        t: (x, Y, z) => {
          const g = Math.pow(Math.min(1, Math.hypot(x, z) / (R + 0.02)), 1.4) * (0.62 + 0.38 * (1 - l));
          return dk.map((v, j) => v + (lt[j] - v) * g);
        },
      });
    }
  }
  L.push(...[0, 1].map((k) => ({ U: [0, -0.42, 0], V: [k ? 0 : 0.16, 0, k ? 0.16 : 0], p: [0, 4.75, 0], u: 0.5, m: [0, 4, 0], t: () => lt })));
  return cards(L);
}
// a palm: long leaves in a crown that hang over, two rings of them
function palm(seed, lod = 0) {
  const r = rng(seed),
    L = [],
    n = [11, 8, 6][lod];
  for (let k = 0; k < n; k++) {
    const q = ((k + 0.4 * r()) / n) * 6.283,
      c = Math.cos(q),
      s = Math.sin(q),
      up = k & 1 ? 0.75 : 0.2,
      half = [0.3, 0.38, 0.5][lod],
      seg = lod > 1 ? 1 : 2;
    let x = 0.05,
      y = 4.3,
      a = up;
    for (let i = 0; i < seg; i++) {
      const l = (seg === 1 ? 1.9 : 1.05) * (0.9 + 0.25 * r()),
        dx = Math.cos(a) * l,
        dy = Math.sin(a) * l;
      L.push({
        U: [(c * dx) / 2, dy / 2, (s * dx) / 2],
        V: [-s * half, 0.05, c * half],
        p: [c * (x + dx / 2), y + dy / 2, s * (x + dx / 2)],
        u: 0.5,
        m: [0, 3.4, 0],
        t: (X, Y, Z) => {
          const g = Math.min(1, Math.hypot(X, Z) / 1.9);
          return [0.075 + 0.1 * g, 0.115 + 0.1 * g, 0.03 + 0.025 * g];
        },
      });
      x += dx * 0.96;
      y += dy * 0.96;
      a -= 1.05;
    }
  }
  return cards(L);
}
const palm_trunk = (lod) =>
  M(
    [0, 1, 2].slice(0, lod > 1 ? 1 : 3).map((i) =>
      lod > 1
        ? part(new THREE.CylinderGeometry(0.09, 0.16, 4.4, 4), '#8d7250|12', [0, 2.15, 0])
        : rod(
            [
              [0.34, -0.1, 0],
              [0.12, 1.4, 0],
              [0, 2.9, 0],
            ][i],
            [
              [0.12, 1.45, 0],
              [0, 2.95, 0],
              [0, 4.4, 0],
            ][i],
            0.16 - i * 0.025,
            '#8d7250|12',
            lod ? 4 : 6,
          ),
    ),
  );
// a tree the fire went through: black boughs, no leaf
function burnt(seed, lod = 0) {
  const r = rng(seed),
    K = '#2b2421|12',
    a = [rod([0, -0.1, 0], [0.12, 1.7, 0.05], 0.17, K, lod > 1 ? 4 : 6), rod([0.12, 1.65, 0.05], [-0.1, 3.3, 0], 0.1, K, lod > 1 ? 3 : 5)];
  for (let i = 0; i < [7, 5, 3][lod]; i++) {
    const q = i * 2.4 + r(),
      y = 1.1 + i * 0.3,
      l = 1.3 - i * 0.1,
      c = Math.cos(q),
      s = Math.sin(q),
      e = [c * l, y + 0.75 + 0.3 * r(), s * l];
    a.push(rod([0.05, y, 0.02], e, 0.065, K, 4));
    if (!lod) a.push(rod([e[0] * 0.6, y + 0.5, e[2] * 0.6], [e[0] * 0.8 - s * 0.45, e[1] + 0.35, e[2] * 0.8 + c * 0.45], 0.035, K, 3));
  }
  return M(a);
}
// a low bush
function bush(seed) {
  const r = rng(seed),
    L = [];
  for (let i = 0; i < 13; i++) {
    const v = 1 - ((i + 0.5) / 13) * 1.05,
      w = Math.sqrt(1 - v * v),
      q = i * 2.4 + seed,
      k = 0.34;
    L.push({
      p: [Math.cos(q) * w * k, 0.2 + v * k * 0.62, Math.sin(q) * w * k],
      r: [(r() - 0.5) * 1.2, r() * 6.28, r() * 6.28],
      w: 0.27,
      h: 0.25,
      u: 0,
      m: [0, 0.05, 0],
      t: (x, y, z) => {
        const g = Math.min(1, Math.max(0, y / 0.5)) * 0.75 + 0.25 * Math.min(1, Math.hypot(x, z) / 0.5);
        return [0.03 + 0.1 * g, 0.056 + 0.125 * g, 0.016 + 0.03 * g];
      },
    });
  }
  return cards(L);
}
const trunk = (k, lod = 0) =>
  M(
    k === 2
      ? [
          part(new THREE.CylinderGeometry(0.045, 0.11, 4.3, lod ? 4 : 7), '#d3ccbc|12', [0, 2.05, 0]),
          ...(lod > 1
            ? []
            : [rod([0, 1.9, 0], [0.4, 2.8, 0.15], 0.045, '#b9b09e|12', 4), rod([0, 2.3, 0], [-0.35, 3.2, -0.1], 0.04, '#b9b09e|12', 4)]),
        ]
      : k
        ? [part(new THREE.CylinderGeometry(0.04, 0.13, 4.4, lod ? 4 : 6), '#4f3a28|12', [0, 2.1, 0])]
        : lod > 1
          ? [part(new THREE.CylinderGeometry(0.1, 0.24, 2.4, 4), '#6a4f38|12', [0, 1.2, 0])]
          : [
              part(
                lathe(
                  [
                    [0.3, -0.1, 1.3],
                    [0.19, 0.18, 0.6],
                    [0.14, 0.9],
                    [0.12, 1.7],
                    [0.05, 2.7],
                  ],
                  lod ? 5 : 8,
                  { fold: 0.18, nf: 4 },
                ),
                '#6a4f38|12',
              ),
              ...(lod
                ? []
                : [
                    rod([0, 1.4, 0], [0.65, 2.35, 0.2], 0.1, '#6a4f38|12', 5),
                    rod([0, 1.55, 0], [-0.6, 2.4, 0.25], 0.09, '#6a4f38|12', 5),
                    rod([0, 1.6, 0], [0.05, 2.3, -0.65], 0.08, '#6a4f38|12', 5),
                  ]),
            ],
  );
function boulder(seed, lod = 0) {
  const r = rng(seed),
    a = [];
  for (let i = 0; i < (lod ? 2 : 4); i++) {
    const g = new THREE.IcosahedronGeometry(1, lod ? 0 : 1),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j),
        k = 0.72 + 0.5 * hs(Math.round(x * 9) + seed * 3, Math.round(y * 9) + Math.round(z * 9) * 7);
      p.setXYZ(j, x * k, Math.max(-0.3, (Math.round(y * k * 3.2) / 3.2) * 0.9 + 0.12 * y), z * k);
    }
    const s = i ? 0.35 + 0.3 * r() : 0.95,
      q = i * 2.3 + seed,
      d = i ? 0.8 + 0.3 * r() : 0;
    a.push(
      part(
        g,
        ['#a59b8b|10', '#968e82|10', '#b0a492|10'][i % 3],
        [Math.cos(q) * d, s * 0.35, Math.sin(q) * d],
        [r() * 0.4, r() * 6, r() * 0.4],
        [s, s * (0.75 + 0.4 * r()), s],
      ),
    );
  }
  return M(a);
}
function tuft(n, h, w, sp, cols, heads, up = 0) {
  const P = [],
    Nn = [],
    V = [],
    K = [],
    r = rng(9);
  const tri = (...q) => {
    for (const [x, y, z, c] of q) {
      P.push(x, y, z);
      Nn.push(x * 1.5, 1, z * 1.5);
      V.push(0.1, 0.1);
      K.push(...c);
    }
  };
  for (let i = 0; i < n; i++) {
    const q = r() * 6.28,
      d = Math.sqrt(r()) * sp,
      x = Math.cos(q) * d,
      z = Math.sin(q) * d,
      H = h * (0.6 + 0.5 * r()),
      f = r() * 6.28,
      dx = Math.cos(f) * w,
      dz = Math.sin(f) * w,
      b = H * (0.12 + 0.32 * r()) * (up ? 0.45 : 1),
      bx = Math.cos(q) * b,
      bz = Math.sin(q) * b,
      lo = cols[0],
      hi = cols[1 + (i % (cols.length - 1))],
      md = lo.map((v, j) => (v + hi[j]) / 2),
      m = [x + bx * 0.3, H * 0.55, z + bz * 0.3];
    tri([x - dx, -0.05, z - dz, lo], [x + dx, -0.05, z + dz, lo], [m[0] + dx * 0.8, m[1], m[2] + dz * 0.8, md]);
    tri([x - dx, -0.05, z - dz, lo], [m[0] + dx * 0.8, m[1], m[2] + dz * 0.8, md], [m[0] - dx * 0.8, m[1], m[2] - dz * 0.8, md]);
    tri([m[0] - dx * 0.8, m[1], m[2] - dz * 0.8, md], [m[0] + dx * 0.8, m[1], m[2] + dz * 0.8, md], [x + bx, H, z + bz, hi]);
    if (heads === 1 && i % 5 === 0) {
      const c = [0.085, 0.05, 0.024],
        X = x + bx * 0.2,
        Z = z + bz * 0.2,
        y = H * 1.02,
        e = 0.028;
      for (const [ex, ez] of [
        [1, 0],
        [0, 1],
      ]) {
        tri([X - ex * e, y, Z - ez * e, c], [X + ex * e, y, Z + ez * e, c], [X + ex * e, y + 0.17, Z + ez * e, c]);
        tri([X - ex * e, y, Z - ez * e, c], [X + ex * e, y + 0.17, Z + ez * e, c], [X - ex * e, y + 0.17, Z - ez * e, c]);
      }
    }
    if (heads === 3 && i % 2) {
      const X = x + bx,
        Z = z + bz,
        y = H,
        e = w * 2.6,
        c = [
          [0.62, 0.58, 0.46],
          [0.6, 0.43, 0.07],
          [0.42, 0.3, 0.55],
          [0.56, 0.14, 0.09],
        ][((up * 7) % 4) | 0];
      tri([X - e, y, Z - e * 0.4, c], [X + e, y + 0.01, Z - e * 0.4, c], [X, y + 0.02, Z + e, c]);
      tri([X - e, y + 0.02, Z + e * 0.5, c], [X, y, Z - e, c], [X + e, y + 0.02, Z + e * 0.5, c]);
    }
    if (heads === 2) {
      const X = x + bx * 0.8,
        Z = z + bz * 0.8,
        y = H * 0.86,
        e = w * 2.1;
      tri(
        [X - (dx / w) * e * 0.5, y, Z - (dz / w) * e * 0.5, hi],
        [X + (dx / w) * e * 0.5, y, Z + (dz / w) * e * 0.5, hi],
        [X + bx * 0.3, y + H * 0.3, Z + bz * 0.3, hi],
      );
    }
  }
  return attr(new THREE.BufferGeometry(), {
    position: [new Float32Array(P), 3],
    normal: [new Float32Array(Nn), 3],
    uv: [new Float32Array(V), 2],
    color: [new Float32Array(K), 3],
    mt: [new Float32Array(P.length / 3), 1],
  });
}
function leafy() {
  const P = [],
    Nn = [],
    V = [],
    K = [],
    r = rng(5);
  for (let l = 0; l < 2; l++)
    for (let i = 0; i < 6; i++) {
      const q = (i / 6) * 6.28 + l * 0.5,
        R = 0.23 - 0.09 * l,
        h = 0.1 + 0.12 * l,
        c = Math.cos(q),
        s = Math.sin(q),
        w = 0.1,
        g = [0.075 + 0.05 * l, 0.135 + 0.06 * l, 0.045];
      for (const [x, y, z, k] of [
        [0, 0.02, 0, 0.5],
        [c * R - s * w, h, s * R + c * w, 1],
        [c * R + s * w, h, s * R - c * w, 1.1],
      ]) {
        P.push(x, y, z);
        Nn.push(c * 0.5, 1, s * 0.5);
        V.push(0.1, 0.1);
        K.push(...g.map((v) => v * k));
      }
    }
  return attr(new THREE.BufferGeometry(), {
    position: [new Float32Array(P), 3],
    normal: [new Float32Array(Nn), 3],
    uv: [new Float32Array(V), 2],
    color: [new Float32Array(K), 3],
    mt: [new Float32Array(P.length / 3), 1],
  });
}
const stook = () => {
  const a = [];
  for (let i = 0; i < 5; i++) {
    const q = (i / 5) * 6.28;
    a.push(
      part(
        lathe(
          [
            [0.13, 0],
            [0.055, 0.3],
            [0.1, 0.5],
            [0.02, 0.56],
          ],
          7,
        ),
        '#d9b45e|2',
        [Math.cos(q) * 0.13, 0, Math.sin(q) * 0.13],
        [Math.sin(q) * -0.25, 0, Math.cos(q) * 0.25],
      ),
    );
  }
  return M(a);
};
// many small plants: iG = x, y, z, size
const PLANT = {
  head: 'in vec4 iG;',
  vert: '{ float a=fract(iG.x*7.13+iG.z*3.77)*6.283,c=cos(a),s=sin(a); vS=fract(iG.x*3.1+iG.z*5.3); p=vec3(c*p.x+s*p.z,p.y*(.8+.45*vS),-s*p.x+c*p.z)*iG.w; n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);\n#ifdef CROP\n p.y*=uCrop.x; p.xz*=min(1.,uCrop.x*2.);\n#endif\n#ifdef STOOK\n p*=uCrop.z;\n#endif\n p+=iG.xyz; }',
};
class Plants {
  constructor(
    scene,
    geo,
    def,
    cap,
    cast,
    add = (m, c) => {
      m.cast = c;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    },
    a2c = false,
  ) {
    geo = weld(geo);
    this.g = new THREE.InstancedBufferGeometry();
    for (const k in geo.attributes) this.g.setAttribute(k, geo.attributes[k]);
    this.g.setIndex(geo.index);
    this.a = new Float32Array(cap * 4);
    this.cap = cap;
    this.b = new THREE.InstancedBufferAttribute(this.a, 4);
    this.g.setAttribute('iG', this.b);
    this.me = add(new THREE.Mesh(this.g, mat(def, { ...PLANT, side: THREE.DoubleSide, a2c })), cast);
    this.n = 0;
    this.ball = ball(geo.attributes.position.array);
    this.ball.r = this.ball.r * 1.25 + 0.1;
  }
  cull() {
    if (!this.me.visible || !this.me.all) return;
    const b = this.ball,
      k = sort(this.a, this.me.all, 4, (a, o) => inside(a[o], a[o + 1] + b.y * a[o + 3], a[o + 2], b.r * a[o + 3]));
    if (k !== this.me.all) {
      this.b.clearUpdateRanges();
      this.b.addUpdateRange(0, this.me.all * 4);
      this.b.needsUpdate = true;
    }
    this.g.instanceCount = k;
  }
  put(x, y, z, s) {
    if (this.n < this.cap) {
      const a = this.a,
        i = this.n++ * 4;
      a[i] = x;
      a[i + 1] = y;
      a[i + 2] = z;
      a[i + 3] = s;
    }
  }
  all(l) {
    const n = Math.min(l.length, (this.cap - this.n) * 4);
    this.a.set(n < l.length ? l.slice(0, n) : l, this.n * 4);
    this.n += n / 4;
  }
  end() {
    this.g.instanceCount = this.me.all = this.n;
    seen.stale = true;
    this.me.visible = this.n > 0;
    this.b.clearUpdateRanges();
    this.b.addUpdateRange(0, this.n * 4);
    this.b.needsUpdate = true;
  }
}
// one kind of standing thing in three grades; the squares hand their ready matrices over
class Grove {
  constructor(land, makers, mats, cast = 1) {
    this.land = land;
    this.cap = 0;
    this.lods = makers.map((l) =>
      l.map((g, i) => {
        const m = new THREE.InstancedMesh(weld(g), mats[i], 1);
        m.count = 0;
        m.visible = false;
        return land.add(m, cast);
      }),
    );
    this.lods[0].forEach((m, i) => {
      m.thin = this.lods[1][i].geometry;
    });
    this.balls = this.lods.map((l) => {
      const b = l.map((m) => ball(m.geometry.attributes.position.array)),
        y = b[0].y;
      return { y, r: Math.max(...b.map((q) => q.r + Math.abs(q.y - y))) };
    });
    this.n = [0, 0, 0];
  }
  room(n) {
    if (n <= this.cap) return;
    this.cap = Math.ceil(n * 1.15) + 64;
    for (const l of this.lods) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 16), 16);
      for (const m of l) {
        m.dispose();
        m.instanceMatrix = a;
        m.count = 0;
        m.geometry.boundingSphere = null;
      }
    }
  }
  begin() {
    this.n.fill(0);
  }
  put(l, a) {
    const L = this.lods[l][0].instanceMatrix.array,
      o = this.n[l] * 16;
    if (o + a.length > L.length) return;
    L.set(a, o);
    this.n[l] += a.length / 16;
  }
  end() {
    this.lods.forEach((l, i) => {
      const n = this.land.cold ? Math.max(1, this.n[i]) : this.n[i],
        a = l[0].instanceMatrix;
      if (n > this.n[i]) a.array.fill(0, 0, 16);
      if (n) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 16);
        a.needsUpdate = true;
      }
      for (const m of l) {
        m.count = m.all = n;
        m.visible = n > 0;
      }
    });
    seen.stale = true;
  }
  cull() {
    this.lods.forEach((l, i) => {
      const n = l[0].all;
      if (!n || !l[0].visible) return;
      const b = this.balls[i],
        t = l[0].instanceMatrix,
        k = sort(t.array, n, 16, (a, o) => {
          const s = Math.max(Math.hypot(a[o], a[o + 1], a[o + 2]), Math.hypot(a[o + 4], a[o + 5], a[o + 6]));
          return inside(a[o + 12] + a[o + 4] * b.y, a[o + 13] + a[o + 5] * b.y, a[o + 14] + a[o + 6] * b.y, b.r * s);
        });
      if (k !== n) {
        t.clearUpdateRanges();
        t.addUpdateRange(0, n * 16);
        t.needsUpdate = true;
      }
      for (const m of l) m.count = k;
    });
  }
}
const LAWN = [1, 1];
const EVEN = { bush: 1, tuft: 1, bloom: 1 };
const TK = [0, 1, 2, 5, 6, 7, 8, 9]; // which grove each kind of tree stands in: two round ones, firs, birches, oaks, old firs, palms, burnt trees
const kinds = () => TK.map(() => []);

const RIM = [3, 7, 14, 23, 34, 48, 66, 88, 118, 158, 208, 278, 358],
  FAR = [2, 5, 9, 14, 20, 27, 35, 44, 54, 65, 78, 92, 108, 126, 146, 170, 200, 240, 290, 360, 520];

export class Land {
  constructor(scene) {
    this.scene = scene;
    const add = (m, cast = 0, order = 0) => {
      m.cast = cast;
      m.renderOrder = order;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    this.add = add;
    this.gm = mat({ GROUND: 1 });
    this.gw = mat({ GROUND: 1, WILD: 1 }, { dside: THREE.BackSide });
    this.wild = null;
    this.wm = mat({ WATER: 1 });
    Object.assign(this.wm, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.fm = mat({ FIELD: 1 }, { a2c: 1 });
    this.solid = mat();
    this.N = 0;
    this.squares = [];
    this.bridges = [];
    this.spans = [];
    const nv = CV * CV + 4 * CV;
    this.z2 = new THREE.BufferAttribute(new Float32Array(nv * 2), 2);
    this.o3 = new THREE.BufferAttribute(new Float32Array(nv * 3).fill(1), 3);
    this.z1 = new THREE.BufferAttribute(new Float32Array(nv), 1);
    const index = (st) => {
      const I = [],
        q = (i, j) => j * CV + i;
      for (let j = 0; j < CV - 1; j += st)
        for (let i = 0; i < CV - 1; i += st) I.push(q(i, j), q(i, j + st), q(i + st, j), q(i + st, j), q(i, j + st), q(i + st, j + st));
      const o = CV * CV;
      for (let s = 0; s < 4; s++)
        for (let i = 0; i < CV - 1; i += st) {
          const e = (k) => (s === 0 ? q(k, 0) : s === 1 ? q(k, CV - 1) : s === 2 ? q(0, k) : q(CV - 1, k)),
            a = e(i),
            b = e(i + st),
            c = o + s * CV + i,
            d = o + s * CV + i + st;
          if (s === 0 || s === 3) I.push(a, b, c, b, d, c);
          else I.push(a, c, b, b, c, d);
        }
      return new THREE.BufferAttribute(new Uint16Array(I), 1);
    };
    this.ix = [index(1), index(2)];
    const lm = mat({ LEAF: 1, TREE: 1, SWAY: '.012', SWAY0: '.8' }, { side: THREE.DoubleSide, a2c: 1 }),
      fm = mat({ LEAF: 1, FIR: 1, TREE: 1, SWAY: '.012', SWAY0: '.8' }, { side: THREE.DoubleSide, a2c: 1 }),
      tm = mat({ TREE: 1 }),
      rm = mat({ TREE: 1, ROCKY: 1 });
    const L = [0, 1, 2];
    this.trees = [
      new Grove(
        this,
        L.map((l) => [broad(3, l), trunk(0, l)]),
        [lm, tm],
      ),
      new Grove(
        this,
        L.map((l) => [broad(11, l), trunk(0, l)]),
        [lm, tm],
      ),
      new Grove(
        this,
        L.map((l) => [pine(5, l), trunk(1, l)]),
        [fm, tm],
      ),
      new Grove(
        this,
        L.map((l) => [boulder(2, l)]),
        [rm],
      ),
      new Grove(
        this,
        L.map((l) => [boulder(7, l)]),
        [rm],
      ),
      new Grove(
        this,
        L.map((l) => [broad(17, l, BIRCH, [0.07, 0.1, 0.026], [0.225, 0.245, 0.07]), trunk(2, l)]),
        [lm, tm],
      ),
      new Grove(
        this,
        L.map((l) => [broad(23, l, OAK, [0.028, 0.052, 0.016], [0.12, 0.165, 0.044]), trunk(0, l)]),
        [lm, tm],
      ),
      new Grove(
        this,
        L.map((l) => [pine(9, l, 1), trunk(1, l)]),
        [fm, tm],
      ),
      new Grove(
        this,
        L.map((l) => [palm(5, l), palm_trunk(l)]),
        [fm, tm],
      ),
      new Grove(
        this,
        L.map((l) => [burnt(3, l)]),
        [tm],
      ),
    ];
    this.sea = new Sea(add, (m) => scene.remove(m));
    // what grows between the trees and the houses: bushes, tall grass, flowers. Lists for each square, without what people have built on or worn down
    const SW = { BLADE: 1, SWAY: '.07', SWAY0: '.05' },
      GR = [
        [0.045, 0.07, 0.02],
        [0.17, 0.21, 0.06],
        [0.25, 0.23, 0.085],
        [0.12, 0.17, 0.045],
      ];
    this.low = [
      new Plants(scene, bush(4), { LEAF: 1, SWAY: '.02', SWAY0: '.1' }, 5000, 1, add, true),
      new Plants(scene, tuft(9, 0.44, 0.02, 0.26, GR, 0), SW, 7000, 0, add),
      ...[0, 1, 2, 3].map((k) => new Plants(scene, tuft(10, 0.3, 0.012, 0.34, GR, 3, [4, 1, 2, 3][k] / 7 + 0.001), SW, 2500, 0, add)),
    ];
    this.low[0].me.soft = 92;
    this.reeds = new Plants(
      scene,
      tuft(
        10,
        0.95,
        0.017,
        0.22,
        [
          [0.03, 0.04, 0.014],
          [0.19, 0.2, 0.055],
          [0.27, 0.22, 0.085],
          [0.12, 0.16, 0.04],
        ],
        1,
      ),
      { BLADE: 1, SWAY: '.05', SWAY0: '.1' },
      12000,
      1,
      add,
    );
    this.reeds.me.soft = 46;
    this.grass = new Plants(
      scene,
      tuft(
        6,
        0.24,
        0.013,
        0.15,
        [
          [0.045, 0.065, 0.018],
          [0.2, 0.23, 0.062],
          [0.3, 0.25, 0.09],
          [0.15, 0.2, 0.05],
        ],
        0,
      ),
      { BLADE: 1, GRASS: 1, SWAY: '.10', SWAY0: '.05' },
      14000,
      0,
      add,
    );
    this.wheat = new Plants(
      scene,
      tuft(
        7,
        0.62,
        0.016,
        0.2,
        [
          [0.05, 0.07, 0.02],
          [0.17, 0.21, 0.055],
          [0.21, 0.22, 0.07],
        ],
        2,
        1,
      ),
      { BLADE: 1, CROP: 1, SWAY: '.09', SWAY0: '.1' },
      16000,
      0,
      add,
    );
    this.greens = new Plants(scene, leafy(), { BLADE: 1, CROP: 2 }, 7000, 0, add);
    this.stooks = new Plants(scene, stook(), { STOOK: 1 }, 1600, 1, add);
    this.gx = 1e9;
    this.fieldKey = '';
    this.view = null;
  }
  // ---- a new land
  show(w) {
    for (const _ of this.showing(w));
  }
  // the same in slices, for the loading picture
  *showing(w) {
    const N = (this.N = w.N),
      HF = (this.HF = w.HALF);
    this.w = w;
    const W = (this.wild = w.earth ? yield* sea_steps(w) : wild(w)),
      big = !!w.earth;
    yield* this.sea.showing(w, W);
    yield;
    this.hv = W ? W.hv : w.hmap;
    U.uReg.value = W ? W.reg : U.uReg.value || dt(new Uint8Array(4), 1, 1);
    this.old = null;
    this.yardKey = null;
    this.wr = this.wrB = null;
    this.free = this.freeB = null;
    this.allKept = null;
    this.gRev = -1;
    this.treeL = null;
    this.treeN = -1;
    this.treeR = -1;
    this.densOf = this.treeC = null;
    U.uL.value.set(HF, N, 1 / N, 0);
    const FN = (this.FN = N * 2);
    if (this.size !== N) {
      this.size = N;
      for (const k of ['uMask', 'uMask2', 'uMask3', 'uMistMap', 'uZone']) U[k].value?.dispose();
      this.m1 = new Uint8Array(FN * FN * 4);
      this.m2 = new Uint8Array(FN * FN * 4);
      U.uMask.value = dt(this.m1, FN, FN);
      U.uMask2.value = dt(this.m2, FN, FN);
      this.m3 = new Uint8Array(N * N * 4);
      U.uMask3.value = dt(this.m3, N, N);
      this.mist = new Uint8Array(N * N * 4);
      U.uMistMap.value = dt(this.mist, N, N);
      this.zone = new Uint8Array(N * N * 4);
      U.uZone.value = dt(this.zone, N, N);
      for (const s of this.squares) {
        this.scene.remove(s.me);
        s.g.dispose();
        this.drop(s);
      }
      this.squares = [];
      const K = (this.K = N / C);
      for (let b = 0; b < K; b++)
        for (let a = 0; a < K; a++) {
          const g = new THREE.BufferGeometry(),
            n = CV * CV + 4 * CV,
            s = {
              a,
              b,
              x: a * C - HF + C / 2,
              z: b * C - HF + C / 2,
              g,
              lod: -1,
              trees: [],
              mats: null,
              reeds: [],
              water: null,
            };
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).onUpload(handed));
          g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(n * 4), 4, true).onUpload(handed));
          g.setAttribute('uv', this.z2);
          g.setAttribute('color', this.o3);
          g.setAttribute('mt', this.z1);
          g.boundingSphere = new THREE.Sphere(new THREE.Vector3(s.x, 0, s.z), 99);
          s.me = this.add(new THREE.Mesh(g, this.gm), 0, 5);
          s.me.ground = 1;
          this.squares.push(s);
        }
    }
    let sq = 0;
    for (const s of this.squares) {
      if (++sq % 48 === 0) yield;
      s.lod = -1;
      s.deep = big && W.deep(s.a, s.b, C);
      s.top = W ? W.band(s.a, s.b, C) : 0;
      s.me.cast = s.top > 9 ? 1 : 0;
      s.me.material = W && (s.top || !s.a || !s.b || s.a === this.K - 1 || s.b === this.K - 1) ? this.gw : this.gm;
      s.g.setAttribute('uv', s.top ? this.slopes(s) : this.z2);
    }
    this.zone.fill(0);
    U.uZone.value.needsUpdate = true;
    this.m3.fill(0);
    // where the river runs, for the country outside
    const r = (this.rx = new Float32Array(N + 1));
    let last = big ? 1e6 : HF * 0.76; // the big land has no single river: what runs over its edge is the sea
    for (let j = big ? N : 0; j < N; j++) {
      let a = 0,
        n = 0;
      for (let i = 0; i < N; i++) {
        const g = w.ground[j * N + i];
        if ((g === 3 || g === 8) && (!w.mainRiver || Math.abs(i - HF - w.mainRiver(j - HF)) < 6)) {
          a += i - HF + 0.5;
          n++;
        }
      }
      if (n) last = a / n;
      else if (!j)
        for (let k = 1; k < N; k++) {
          let a1 = 0,
            n1 = 0;
          for (let i = 0; i < N; i++)
            if (w.ground[k * N + i] === 3) {
              a1 += i - HF + 0.5;
              n1++;
            }
          if (n1) {
            last = a1 / n1;
            break;
          }
        }
      r[j] = last;
    }
    if (big) r.fill(last);
    r[N] = last;
    for (let k = 0; k < 3; k++) for (let j = 1; j < N; j++) r[j] = (r[j - 1] + 2 * r[j] + r[j + 1]) / 4;
    yield;
    this.woods();
    yield;
    this.soil();
    yield;
    yield* this.updating();
    yield;
    this.rim();
    yield;
    for (const b of this.bridges) {
      this.scene.remove(b);
      b.geometry.dispose();
    }
    this.spans = this.findBridges();
    this.bridges = this.spans.map((b) => {
      const m = this.add(new THREE.Mesh(this.span(b), this.solid), 1);
      return m;
    });
    this.view = null;
  }
  // for the squares of the mountains: how much is added to the ground, and how near the range is
  slopes(s) {
    if (s.uv && s.uvW === this.wild) return s.uv;
    s.uvW = this.wild;
    const u = this.wild.uv,
      M = this.N + 1,
      q = new Float32Array((CV * CV + 4 * CV) * 2);
    for (let l = 0; l < CV; l++)
      for (let k = 0; k < CV; k++) {
        const o = (s.b * C + (l >> 1)) * M + s.a * C + (k >> 1),
          a = k & 1,
          b = l & 1;
        for (let c = 0; c < 2; c++)
          q[(l * CV + k) * 2 + c] = (u[o * 2 + c] + u[(o + a) * 2 + c] + u[(o + b * M) * 2 + c] + u[(o + a + b * M) * 2 + c]) / 4;
      }
    let o = CV * CV * 2;
    for (let e = 0; e < 4; e++)
      for (let k = 0; k < CV; k++, o += 2) {
        const f = (e === 0 ? k : e === 1 ? (CV - 1) * CV + k : e === 2 ? k * CV : k * CV + CV - 1) * 2;
        q[o] = q[f];
        q[o + 1] = q[f + 1];
      }
    return (s.uv = new THREE.BufferAttribute(q, 2));
  }
  // the height as it is drawn: the same as the land's own, but for the mountains, the beds of the rivers and the country outside
  top(x, z) {
    const HF = this.HF;
    if (Math.max(Math.abs(x), Math.abs(z)) > HF) return this.wild ? this.ry(x, z, HF + 150) : 0;
    return this.wild ? this.wild.h(x, z) : this.w.height({ x, y: z });
  }
  drop(s) {
    if (s.water) {
      this.scene.remove(s.water);
      s.water.geometry.dispose();
      s.water = null;
    }
  }
  findBridges() {
    const w = this.w,
      N = this.N,
      g = w.ground,
      over = w._ways?.on, // tile -> the ways on it (sim/ways.js)
      seen = new Set(),
      out = [];
    for (let t = 0; t < N * N; t++)
      if (g[t] === 8 && !seen.has(t)) {
        const q = [t];
        let laid = false; // somebody built a bridge here, or a highway comes over it: that one takes the place of the old one (ways_view.js)
        seen.add(t);
        let x0 = N,
          x1 = 0,
          y0 = N,
          y1 = 0;
        while (q.length) {
          const c = q.pop(),
            i = c % N,
            j = (c / N) | 0;
          if (w._layers?.way?.[c] || over?.get(c)?.some(([q, s]) => q.kind === 'highway' && s < q.p * q.len)) laid = true;
          x0 = Math.min(x0, i);
          x1 = Math.max(x1, i);
          y0 = Math.min(y0, j);
          y1 = Math.max(y1, j);
          for (const [a, b] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            const X = i + a,
              Y = j + b,
              k = Y * N + X;
            if (X >= 0 && Y >= 0 && X < N && Y < N && g[k] === 8 && !seen.has(k)) {
              seen.add(k);
              q.push(k);
            }
          }
        }
        if (laid) continue;
        const W = x1 - x0 + 1,
          H = y1 - y0 + 1;
        out.push({ x: (x0 + x1 + 1) / 2 - this.HF, y: (y0 + y1 + 1) / 2 - this.HF, len: Math.max(W, H), wide: Math.min(W, H), turn: H > W });
      }
    if (this.w.layout !== 'land' && w.bridge && out.length === 1) {
      out[0].x = w.bridge.x;
      out[0].y = w.bridge.y;
      out[0].len = 5;
      out[0].wide = 3;
    }
    return out;
  }
  ry(X, Z, far) {
    const HF = this.HF,
      e = Math.max(Math.abs(X), Math.abs(Z));
    let y = this.y((Math.max(-HF, Math.min(HF, X)) + HF) * 2, (Math.max(-HF, Math.min(HF, Z)) + HF) * 2);
    if (e > HF) {
      const f = ss(HF, far, e);
      if (this.wild?.big) {
        const q = (this.wildH = this.wild.beyond(X, Z));
        return q.sea ? y + (q.h - y) * ss(HF, HF + 10, e) : Math.max(y, 0) * (1 - f) + 0.15 + q.h;
      }
      let d = Math.abs(X - this.riverX(Z));
      if (this.wild && Z < 0) d = Math.min(d, Math.abs(X - this.brookX(Z)));
      y =
        y * (1 - f) +
        f *
          (3 +
            15 * ss(0.42, 0.78, vn((X + 430 + 6000) * 0.012, (Z + 430 + 6000) * 0.012, 64, 64, 3)) +
            3 * (vn((X + 6430) * 0.04, (Z + 6430) * 0.04, 256, 256, 5) - 0.5));
      if (this.wild) {
        const q = beyond(X, Z, HF);
        this.wildH = q;
        y += q.h;
      }
      if (Math.abs(Z) > HF) y = y * ss(3, 14, d) - 1.5 * (1 - ss(1.7, 4.2, d));
    }
    return y;
  }
  // woods beyond the edge of a big land, thinner with the distance; they shrink away when it turns into a map
  woods() {
    const HF = this.HF,
      W = this.wild;
    this.outer = [];
    if (this.w.layout !== 'land') return;
    const at = new Map(),
      o = new THREE.Object3D(),
      far = HF + 150,
      B = W ? 165 : 110;
    for (let i = 0; i < (W ? 64000 : 9000); i++) {
      const X = (hs(i, 1.7) * 2 - 1) * (HF + B),
        Z = (hs(i, 5.3) * 2 - 1) * (HF + B),
        e = Math.max(Math.abs(X), Math.abs(Z)) - HF;
      if (e < 1 || Math.abs(X - this.riverX(Z)) < 9 || (W && !W.big && Z < 0 && Math.abs(X - this.brookX(Z)) < 8)) continue;
      const c = vn((X + 900) * 0.03, (Z + 900) * 0.03, 256, 256, 12),
        q = hs(i, 9.1);
      let k,
        g = 0.8 + 0.6 * hs(i, 3.3);
      const fr = vn((X + 160 + 900) * 0.05, (Z + 160 + 900) * 0.05, 256, 256, 22) > 0.5;
      if (W) {
        const r = W.at(X, Z),
          far1 = 1 - 0.55 * ss(30, B, e);
        if (W.big) {
          const m = W.beyond(X, Z),
            v = { star: 0.03, horse: 0.05, ember: 0.1 }[r.id] ?? 0.24;
          if (q > (0.1 + ss(0.4, 0.7, c)) * v * far1 || m.sea || m.rock > 0.55 || m.h > 26) continue;
        } else if (q > (0.03 + 0.3 * ss(0.48, 0.7, c) * (1 - 0.5 * r.farm) + 0.85 * r.wood * ss(0.2, 0.5, c + 0.25)) * far1) continue;
        const m = W.big ? W.beyond(X, Z) : beyond(X, Z, HF);
        if (m.rock > 0.55 || m.h > 26) continue;
        k = this.kindAt(X, Z, r, fr);
        g *= 0.95;
      } else {
        if (q > ss(0.36, 0.6, c + 0.28 * (1 - e / 40)) * (1 - (0.6 * e) / 110)) continue;
        k = fr ? 2 : i & 1;
      }
      const a = Math.floor((X + HF + 6 * C) / (2 * C)),
        b = Math.floor((Z + HF + 6 * C) / (2 * C)),
        id = b * (this.K + 12) + a;
      let s = at.get(id);
      if (!s) at.set(id, (s = { x: (a + 0.5) * 2 * C - HF - 6 * C, z: (b + 0.5) * 2 * C - HF - 6 * C, wide: 1, m: kinds() }));
      const y = this.ry(X, Z, far);
      s.top = Math.max(s.top || 0, y + 8);
      o.position.set(X, y - 0.15, Z);
      o.rotation.y = hs(i, 8) * 6.28;
      o.scale.set(g, g * (0.95 + 0.2 * hs(i, 4)), g);
      o.updateMatrix();
      s.m[k].push(...o.matrix.elements);
    }
    this.outer = [...at.values()].map((s) => ({ ...s, mats: s.m.map((a) => new Float32Array(a)) }));
  }
  // which tree stands here: firs in the highland and the deep forest, birches by the lake, round crowns and oaks in the farmland. fr = what the old rule says
  kindAt(x, z, r, fr) {
    if (r.look) return this.wild.kind(x, z, r);
    const q = hs(x * 3.1, z * 1.7),
      p = hs(z * 2.3, x * 5.9);
    if (q < r.high * 0.88) return p < 0.42 ? 5 : 2;
    if (q < r.wood * 0.8) return p < 0.45 ? 5 : p < 0.86 ? 2 : 4;
    if (q < r.mere * 0.72) return p < 0.62 ? 3 : p < 0.85 ? 1 : 4;
    if (q < r.farm * 0.8) return p < 0.42 ? 0 : p < 0.74 ? 4 : p < 0.93 ? 1 : 2;
    return fr ? (p < 0.34 ? 5 : 2) : p < 0.38 ? 0 : p < 0.72 ? 1 : vn((x + 900) * 0.045, (z + 900) * 0.045, 256, 256, 61) > 0.5 ? 3 : 4;
  }
  // the country beyond the edge
  rim() {
    const HF = this.HF,
      o = this.w.layout === 'land' ? FAR : RIM,
      ax = [...o].reverse().map((v) => -HF - v);
    for (let v = -HF; v <= HF; v += this.wild?.big ? 4 : 2) ax.push(v);
    for (const v of o) ax.push(HF + v);
    const n = ax.length,
      UV = new Float32Array(n * n * 2),
      P = new Float32Array(n * n * 3),
      Nn = new Float32Array(n * n * 3),
      I = [],
      far = HF + (this.w.layout === 'land' ? 150 : 88);
    for (let l = 0; l < n; l++)
      for (let k = 0; k < n; k++) {
        const X = ax[k],
          Z = ax[l],
          q = (l * n + k) * 3,
          e = Math.max(Math.abs(X), Math.abs(Z));
        const y = e < HF - 3 ? 0 : this.ry(X, Z, far);
        if (e > HF && this.wild) {
          UV[(q / 3) * 2] = this.wildH.h;
          UV[(q / 3) * 2 + 1] = Math.max(this.wildH.rock, ss(0, 8, this.wildH.h) * 0.6);
        } else if (e > HF - 3 && this.wild) this.wild.edge(X, Z, UV, (q / 3) * 2);
        P[q] = X;
        P[q + 1] = y;
        P[q + 2] = Z;
      }
    for (let l = 0; l < n; l++)
      for (let k = 0; k < n; k++) {
        const a = l * n + Math.max(0, k - 1),
          b = l * n + Math.min(n - 1, k + 1),
          c = Math.max(0, l - 1) * n + k,
          d = Math.min(n - 1, l + 1) * n + k,
          nx = -(P[b * 3 + 1] - P[a * 3 + 1]) / (P[b * 3] - P[a * 3]),
          nz = -(P[d * 3 + 1] - P[c * 3 + 1]) / (P[d * 3 + 2] - P[c * 3 + 2]),
          q = 1 / Math.hypot(nx, 1, nz),
          e = (l * n + k) * 3;
        Nn[e] = nx * q;
        Nn[e + 1] = q;
        Nn[e + 2] = nz * q;
        if (k < n - 1 && l < n - 1 && !(ax[k] >= -HF && ax[k + 1] <= HF && ax[l] >= -HF && ax[l + 1] <= HF))
          I.push(l * n + k, (l + 1) * n + k, l * n + k + 1, l * n + k + 1, (l + 1) * n + k, (l + 1) * n + k + 1);
      }
    if (this.edge) {
      this.scene.remove(this.edge);
      this.edge.geometry.dispose();
    }
    const m = n * n,
      g = attr(new THREE.BufferGeometry(), {
        position: [P, 3],
        normal: [Nn, 3],
        uv: [UV, 2],
        color: [new Float32Array(m * 3).fill(1), 3],
        mt: [new Float32Array(m), 1],
      });
    g.setIndex(I);
    this.edge = this.add(new THREE.Mesh(g, this.wild ? this.gw : this.gm), 0, 5);
    this.edge.ground = 1;
    const Q = [],
      J = [],
      D = [],
      W = [-4.4, -3, -1.8, 0, 1.8, 3, 4.4],
      m7 = W.length;
    let c = 0;
    for (const [s, X1] of [[-1, (z) => this.riverX(z)], [1, (z) => this.riverX(z)], ...(this.wild ? [[-1, (z) => this.brookX(z)]] : [])].slice(
      0,
      this.wild?.big ? 0 : 3,
    )) {
      const e = o[o.length - 1] + HF;
      for (let z = HF - 1; z <= e; z += z < HF + 2 ? 1 : 8) {
        const x = X1(z * s);
        for (const q of W) {
          Q.push(x + q, -0.42, z * s);
          D.push(z < HF ? 1 : [-0.35, 0.25, 0.8, 1.1][Math.min(3, Math.round((4.4 - Math.abs(q)) / 1.45))], 0);
        }
        if (z > HF - 1)
          for (let i = 0; i < m7 - 1; i++) {
            const a = c - m7 + i,
              b = c + i;
            s > 0 ? J.push(a, b, a + 1, a + 1, b, b + 1) : J.push(a, a + 1, b, a + 1, b + 1, b);
          }
        c += m7;
      }
    }
    if (this.out) {
      this.scene.remove(this.out);
      this.out.geometry.dispose();
    }
    this.out = this.add(new THREE.Mesh(this.flat(Q, J, D), this.wm), 0, 6);
  }
  flat(P, I, D) {
    const n = P.length / 3,
      g = new THREE.BufferGeometry(),
      nn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) nn[i * 3 + 1] = 1;
    attr(g, {
      position: [new Float32Array(P), 3],
      normal: [nn, 3],
      uv: [D ? new Float32Array(D) : new Float32Array(n * 2).fill(1), 2],
      color: [new Float32Array(n * 3).fill(1), 3],
      mt: [new Float32Array(n), 1],
    });
    g.setIndex(I);
    return g;
  }
  riverX(z) {
    const N = this.N,
      HF = this.HF,
      q = Math.max(0, Math.min(N, z + HF)),
      i = Math.min(N - 1, q | 0),
      x = this.rx[i] + (this.rx[i + 1] - this.rx[i]) * (q - i);
    return Math.abs(z) > HF ? x + Math.sin((Math.abs(z) - HF) * 0.03) * 16 * Math.sign(z) : x;
  }
  brookX(z) {
    const HF = this.HF,
      x = brook(Math.max(-HF, z));
    return z < -HF ? x + Math.sin((-z - HF) * 0.024) * 20 : x;
  }
  span(b) {
    const a = [],
      W2 = '#a98d62|4',
      W = '#c4a878|4',
      CP = '#d8c194|4',
      s = new THREE.Shape(),
      L = 6.2;
    s.moveTo(-L, -1.7);
    s.lineTo(-L, 0.05);
    s.quadraticCurveTo(0, 0.62, L, 0.05);
    s.lineTo(L, -1.7);
    s.lineTo(2.55, -1.7);
    s.lineTo(2.55, -0.95);
    s.absarc(1.42, -0.95, 1.13, 0, Math.PI, false);
    s.lineTo(0.29, -1.7);
    s.lineTo(-0.29, -1.7);
    s.lineTo(-0.29, -0.95);
    s.absarc(-1.42, -0.95, 1.13, 0, Math.PI, false);
    s.lineTo(-2.55, -1.7);
    const g = new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false, curveSegments: 12 });
    g.translate(0, 0, -1.6);
    a.push(part(g, W2));
    for (const k of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const x = -5.7 + i * 1.036,
          y = 0.05 + 0.28 * (1 - (x / L) ** 2);
        a.push(
          part(new THREE.BoxGeometry(1.06, 0.42, 0.2), W, [x, y + 0.17, k * 1.52], [0, 0, -x * 0.014]),
          part(new THREE.BoxGeometry(1, 0.07, 0.28), CP, [x, y + 0.41, k * 1.52], [0, 0, -x * 0.014]),
        );
      }
      a.push(part(new THREE.CylinderGeometry(0.5, 0.62, 1.8, 5), W2, [0, -0.75, k * 1.8]));
    }
    const m = M(a);
    m.scale(Math.max(1, (b.len + 7.4) / 12.4), 1, Math.max(1, b.wide / 3.3));
    if (b.turn) m.rotateY(Math.PI / 2);
    m.translate(b.x, 0, b.y);
    return m;
  }
  // height with the moat dug in
  y(i, j) {
    const w = this.w,
      N = this.N,
      FN = this.FN,
      X = Math.min(N, Math.max(0, i * 0.5)),
      Y = Math.min(N, Math.max(0, j * 0.5)),
      a = Math.min(N - 1, X | 0),
      b = Math.min(N - 1, Y | 0),
      u = X - a,
      v = Y - b,
      h = this.hv,
      o = b * (N + 1) + a,
      W = this.wild;
    let r = (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + N + 1] * (1 - u) + h[o + N + 2] * u) * v,
      m = this.m1;
    if (r < 0.1 && r > -1.25) r -= 0.3 * ss(0.1, -0.25, r) * ss(-1.25, -0.6, r) * (vn(X * 0.55 + 400, Y * 0.55 + 400, 512, 512, 41) * 2 - 0.7);
    if (W && W.uv[o * 2] > 1) r += (vn(X * 0.62 + 700, Y * 0.62 + 700, 1024, 1024, 42) - 0.5) * Math.min(2.2, W.uv[o * 2] * 0.22);
    i |= 0;
    j |= 0;
    let d = 0,
      mr = 0;
    for (let l = j - 1; l <= j; l++)
      for (let k = i - 1; k <= i; k++)
        if (k >= 0 && l >= 0 && k < FN && l < FN) {
          const q = (l * FN + k) * 4;
          d += m[q + 2];
          mr += m[q + 1];
        }
    if (!d && !mr) return r + 0.05 * (hs(i + 7, j) - 0.5);
    d /= 1020;
    mr /= 1020;
    return r - 1.15 * ss(0.25, 0.85, d) - 0.09 * mr + (mr > 0.1 ? 0.1 * mr * (hs(i, j) - 0.5) : 0) + 0.05 * (hs(i + 7, j) - 0.5) * (1 - d);
  }
  update() {
    for (const it = this.updating(); ; ) {
      const r = it.next();
      if (r.done) return r.value;
    }
  }
  *updating() {
    const w = this.w,
      g = w.ground,
      N = this.N;
    let x0 = N,
      y0 = N,
      x1 = -1,
      y1 = -1,
      ch = false;
    if (!this.old) {
      this.old = new Uint8Array(g);
      x0 = y0 = 0;
      x1 = y1 = N - 1;
    } else if (this.gRev !== w.ground_rev || this.gOf !== g) {
      const o = this.old;
      for (let t = 0; t < N * N; t++)
        if (o[t] !== g[t]) {
          o[t] = g[t];
          const i = t % N,
            j = (t / N) | 0;
          if (i < x0) x0 = i;
          if (i > x1) x1 = i;
          if (j < y0) y0 = j;
          if (j > y1) y1 = j;
        }
    }
    this.gRev = w.ground_rev;
    this.gOf = g;
    if (x1 >= 0) {
      yield* this.regrind(x0, y0, x1, y1);
      ch = true;
    }
    if (this.treeN !== w.trees.length || this.treeL !== w.trees || this.treeR !== w.tree_rev) {
      this.treeN = w.trees.length;
      this.treeL = w.trees;
      this.treeR = w.tree_rev;
      this.plant();
      ch = true;
    }
    return ch;
  }
  *regrind(x0, y0, x1, y1) {
    const w = this.w,
      N = this.N,
      HF = this.HF,
      FN = this.FN,
      g = w.ground,
      m = this.m1,
      m2 = this.m2,
      a0 = Math.max(0, x0 * 2 - 2),
      a1 = Math.min(FN - 1, x1 * 2 + 3),
      b0 = Math.max(0, y0 * 2 - 2),
      b1 = Math.min(FN - 1, y1 * 2 + 3),
      whole = x1 - x0 > N / 2 && y1 - y0 > N / 2,
      Wd = this.wild,
      big = !!Wd?.big,
      G = (i, j) => {
        const t = (j < 0 ? 0 : j >= N ? N - 1 : j) * N + (i < 0 ? 0 : i >= N ? N - 1 : i),
          v = g[t];
        return (v === 4 && Wd && (Wd.ford(t) || (big && w.base[t] === 9))) || (big && v > 8 && (v === 9 || v > 14)) ? 0 : v;
      };
    for (let j = b0; j <= b1; j++) {
      if (whole && j % 64 === 63) yield;
      for (let i = a0; i <= a1; i++) {
        const I = i >> 1,
          J = j >> 1,
          di = i & 1 ? 1 : -1,
          dj = j & 1 ? 1 : -1,
          q = (j * FN + i) * 4,
          g0 = G(I, J),
          g1 = G(I + di, J),
          g2 = G(I, J + dj),
          g3 = G(I + di, J + dj);
        if (!g0 && !g1 && !g2 && !g3) {
          for (let k = 0; k < 4; k++) m[q + k] = m2[q + k] = 0;
          if (this.wr) m2[q + 2] = this.wr[j * FN + i];
          continue;
        }
        let r = 0,
          s = 0,
          o = 0,
          k = 0,
          yd = 0,
          f = 0,
          br = 0;
        for (let e = 0; e < 4; e++) {
          const t = e === 0 ? g0 : e === 1 ? g1 : e === 2 ? g2 : g3,
            v = e === 0 ? 9 : e === 3 ? 1 : 3;
          if (t === 7 || t === 8) r += v;
          else if (t === 4) s += v;
          else if (t === 5) o += v;
          else if (t === 2) k += v;
          else if (t === 1) yd += v;
          else if (t === 6) f += v;
          if (t === 8) br += v;
        }
        m[q] = r * 15.9;
        m[q + 1] = s * 15.9;
        m[q + 2] = o * 15.9;
        m[q + 3] = k * 15.9;
        m2[q] = yd * 15.9;
        m2[q + 1] = f * 15.9;
        m2[q + 2] = this.wr ? this.wr[j * FN + i] : 0;
        m2[q + 3] = br * 15.9;
      }
    }
    if (whole) U.uMask.value.needsUpdate = U.uMask2.value.needsUpdate = true;
    else for (const t of [U.uMask.value, U.uMask2.value]) touch(t, a0, b0, a1, b1);
    const near = [];
    for (const s of this.squares) {
      const X = s.a * C,
        Y = s.b * C;
      if (X + C >= x0 - 2 && X <= x1 + 3 && Y + C >= y0 - 2 && Y <= y1 + 3) near.push(s);
    }
    this.sea.ice(x0, y0, x1, y1);
    if (whole) yield;
    for (const s of near) {
      if (s.deep) {
        s.stones ??= [new Float32Array(0), new Float32Array(0)];
        s.reeds ??= new Float32Array(0);
        continue;
      }
      this.shape(s, a0 - 1, b0 - 1, a1 + 2, b1 + 2);
      this.wet(s, G);
      this.reed(s, G);
      if (whole) yield;
    }
    if (whole) yield;
    // where the mist lies
    const X0 = Math.max(0, x0 - 10),
      X1 = Math.min(N - 1, x1 + 10),
      Y0 = Math.max(0, y0 - 10),
      Y1 = Math.min(N - 1, y1 + 10),
      W = X1 - X0 + 1,
      H = Y1 - Y0 + 1;
    let A = new Float32Array(W * H),
      B = new Float32Array(W * H);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const t = g[(j + Y0) * N + i + X0];
        A[j * W + i] = t === 4 && !(big && w.base[(j + Y0) * N + i + X0] === 9) ? 1 : t === 5 ? 0.35 : t === 3 ? 0.42 : 0;
      }
    for (let s = 0; s < 4; s++) {
      const st = s < 2 ? 1 : 2;
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const l = i < st ? 0 : i - st,
            r = i + st >= W ? W - 1 : i + st,
            u = j < st ? 0 : j - st,
            d = j + st >= H ? H - 1 : j + st;
          B[j * W + i] = 0.2 * (A[j * W + i] + A[j * W + l] + A[j * W + r] + A[u * W + i] + A[d * W + i]);
        }
      [A, B] = [B, A];
      if (whole) yield;
    }
    const e0 = X0 ? 4 : 0,
      e1 = X1 < N - 1 ? 4 : 0,
      f0 = Y0 ? 4 : 0,
      f1 = Y1 < N - 1 ? 4 : 0;
    for (let j = f0; j < H - f1; j++)
      for (let i = e0; i < W - e1; i++) {
        const o = (j + Y0) * N + i + X0;
        this.mist[o * 4] = Math.min(255, A[j * W + i] * 255 * (Wd ? 1 - 0.88 * Wd.lake[(j + Y0) * (N + 1) + i + X0] : 1));
      }
    if (whole) U.uMistMap.value.needsUpdate = true;
    else touch(U.uMistMap.value, X0, Y0, X1, Y1);
    this.redo = true;
    this.gx = 1e9;
  }
  // the ground of one square, only the part between these half-tile lines
  shape(s, a0, b0, a1, b1) {
    const gp = s.g.attributes.position,
      gn = s.g.attributes.normal;
    if (!gp.array || !gn.array) {
      gp.array = new Float32Array(gp.count * 3);
      gn.array = new Int16Array(gn.count * 4);
      a0 = b0 = -1e9;
      a1 = b1 = 1e9;
    }
    const HF = this.HF,
      ox = s.a * C * 2,
      oy = s.b * C * 2,
      P = gp.array,
      Q = gn.array,
      k0 = Math.max(0, a0 - ox),
      k1 = Math.min(CV - 1, a1 - ox),
      l0 = Math.max(0, b0 - oy),
      l1 = Math.min(CV - 1, b1 - oy);
    if (k0 > k1 || l0 > l1) return;
    const Y = (this._y ??= new Float32Array((CV + 2) * (CV + 2)));
    for (let l = l0 - 1; l <= l1 + 1; l++) for (let k = k0 - 1; k <= k1 + 1; k++) Y[(l + 1) * (CV + 2) + k + 1] = this.y(ox + k, oy + l);
    for (let l = l0; l <= l1; l++)
      for (let k = k0; k <= k1; k++) {
        const o = (l * CV + k) * 3,
          c = (l + 1) * (CV + 2) + k + 1,
          nx = Y[c - 1] - Y[c + 1],
          nz = Y[c - CV - 2] - Y[c + CV + 2],
          q = 1 / Math.hypot(nx, 1, nz);
        P[o] = (ox + k) * 0.5 - HF;
        P[o + 1] = Y[c];
        P[o + 2] = (oy + l) * 0.5 - HF;
        const v = (l * CV + k) * 4;
        Q[v] = nx * q * 32767;
        Q[v + 1] = q * 32767;
        Q[v + 2] = nz * q * 32767;
      }
    let o = CV * CV * 3;
    for (let e = 0; e < 4; e++)
      for (let k = 0; k < CV; k++, o += 3) {
        const f = e === 0 ? k : e === 1 ? (CV - 1) * CV + k : e === 2 ? k * CV : k * CV + CV - 1;
        for (let i = 0; i < 3; i++) {
          P[o + i] = P[f * 3 + i];
          Q[(o / 3) * 4 + i] = Q[f * 4 + i];
        }
        P[o + 1] -= 1.2;
      }
    gp.needsUpdate = gn.needsUpdate = true;
  }
  // the water of one square: river and moat
  wet(s, G) {
    const N = this.N,
      HF = this.HF,
      h = this.w.hmap,
      Q = [],
      I = [],
      D = [],
      quad = (i, j, a, b, c, d) => {
        const n = Q.length / 3,
          L = this.wild?.lake,
          o = j * (N + 1) + i,
          k = a === -0.42 ? 0 : 1,
          f = (q) => k || (L ? L[q] * 0.5 : 0);
        D.push(
          a - this.y(i * 2, j * 2),
          f(o),
          b - this.y(i * 2 + 2, j * 2),
          f(o + 1),
          c - this.y(i * 2, j * 2 + 2),
          f(o + N + 1),
          d - this.y(i * 2 + 2, j * 2 + 2),
          f(o + N + 2),
        );
        Q.push(i - HF, a, j - HF, i + 1 - HF, b, j - HF, i - HF, c, j + 1 - HF, i + 1 - HF, d, j + 1 - HF);
        I.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      };
    for (let j = s.b * C; j < s.b * C + C; j++)
      for (let i = s.a * C; i < s.a * C + C; i++) {
        let mo = 0,
          ri = 0;
        for (let b = -2; b < 3; b++)
          for (let a = -2; a < 3; a++) {
            const t = G(i + a, j + b);
            if (t === 3 || t === 8) ri = 1;
            else if (t === 5 && Math.abs(a) < 2 && Math.abs(b) < 2) mo = 1;
          }
        const g0 = G(i, j);
        if (ri && this.wild?.big && this.wild.water && (this.w._made || this.w.base)[j * N + i] === 9) continue; // the sea has its own water
        if (ri && g0 !== 5) quad(i, j, -0.42, -0.42, -0.42, -0.42);
        else if (mo && g0 !== 3) {
          const o = j * (N + 1) + i;
          quad(i, j, h[o] - 0.36, h[o + 1] - 0.36, h[o + N + 1] - 0.36, h[o + N + 2] - 0.36);
        }
      }
    this.drop(s);
    if (I.length) s.water = this.add(new THREE.Mesh(this.flat(Q, I, D), this.wm), 0, 6);
  }
  // reeds in the marsh, a few by the water; stones on the rock
  reed(s, G) {
    const HF = this.HF,
      w = this.w,
      R = [],
      B = [[], []],
      o = (this._o ??= new THREE.Object3D()),
      Wd = this.wild,
      up = (i, j) => (Wd ? Wd.uv[(j * (this.N + 1) + i) * 2] : 0);
    for (let j = s.b * C; j < s.b * C + C; j++)
      for (let i = s.a * C; i < s.a * C + C; i++) {
        const t = G(i, j);
        if (t === 2) {
          const inn = (G(i - 1, j) === 2) + (G(i + 1, j) === 2) + (G(i, j - 1) === 2) + (G(i, j + 1) === 2),
            q = hs(i * 3.1, j * 1.7),
            li = up(i, j) + up(i + 1, j + 1),
            scree = li > 0 && Wd.uv[(j * (this.N + 1) + i) * 2 + 1] > 0 && (li > 2.4 || q > 0.1);
          if (scree) continue;
          /* the mountains are one shape: only a few fallen stones at their foot */ if (
            q < (inn === 4 ? (this.w.layout === 'land' ? 0.17 : 0.13) : 0.05)
          ) {
            const x = i - HF + 0.5 + (hs(i, j) - 0.5) * 0.5,
              z = j - HF + 0.5 + (hs(j, i) - 0.5) * 0.5,
              deep =
                inn === 4 &&
                this.w.layout === 'land' &&
                [
                  [-3, 0],
                  [3, 0],
                  [0, -3],
                  [0, 3],
                ].every(([a, b]) => G(i + a, j + b) === 2),
              k = ((inn === 4 ? 0.55 : 0.32) + 0.55 * hs(i + 3, j) ** 2) * (deep ? 1.25 + 1.3 * hs(i + 7, j + 1) : 1);
            if (li > 0) {
              o.position.set(x, this.top(x, z) - 0.12, z);
            } else o.position.set(x, w.height({ x, y: z }) - 0.08, z);
            o.rotation.set(0, hs(j, i + 9) * 6.28, 0);
            o.scale.set(k * (0.9 + 0.3 * hs(i, j + 2)), k * (0.75 + 0.6 * hs(i + 5, j + 2)), k);
            o.updateMatrix();
            B[(q * 100) % 1 < 0.5 ? 0 : 1].push(...o.matrix.elements);
          }
          continue;
        }
        if (Wd && t === 3) {
          const x = i - HF + 0.5,
            z = j - HF + 0.5;
          if (Wd.big ? Wd.at(x, z).id !== 'fen' : Math.max(Math.abs(x), Math.abs(z)) < VALLEY / 2) continue;
          const y = Wd.h(x, z),
            c = vn((i + 9) * 0.13, (j + 9) * 0.13, 256, 256, 31);
          if (y < -0.95 || y > 0.3 || c < 0.46) continue;
          const n = y > -0.62 ? 3 : 1;
          for (let k = 0; k < n; k++) {
            const X = i - HF + hs(i + k * 13, j),
              Z = j - HF + hs(i, j + k * 17);
            R.push(X, Math.max(Wd.h(X, Z), -0.75) - 0.06, Z, 0.75 + 0.75 * c * hs(i + k, j + k * 3) + 0.2 * k);
          }
          continue;
        }
        if (
          Wd &&
          t === 0 &&
          (Wd.big || i - HF > VALLEY / 2) &&
          hs(i * 2.3, j * 1.9) < (Wd.big ? Wd.at(i - HF + 0.5, j - HF + 0.5).look.stones / 100 : 0.013)
        ) {
          const x = i - HF + 0.5,
            z = j - HF + 0.5,
            k = 0.16 + 0.34 * hs(i + 3, j) ** 2;
          if ((Wd.big && w.ground[j * this.N + i] === 0) || Wd.at(x, z).high > 0.5) {
            o.position.set(x, w.height({ x, y: z }) - 0.05, z);
            o.rotation.set(0, hs(j, i + 9) * 6.28, 0);
            o.scale.set(k * 1.2, k * 0.8, k);
            o.updateMatrix();
            B[i & 1].push(...o.matrix.elements);
          }
        }
        if (t !== 4 && t !== 0) continue;
        let n = 0;
        if (t === 4) {
          const e = (G(i - 1, j) === 4) + (G(i + 1, j) === 4) + (G(i, j - 1) === 4) + (G(i, j + 1) === 4),
            c = vn((i + 9) * 0.32, (j + 9) * 0.32, 256, 256, 31);
          n = e < 4 ? (c > 0.42 ? 3 : 1) : c > 0.62 ? 4 : c > 0.46 ? 2 : c > 0.36 ? 1 : 0;
        } else {
          const b = G(i + 1, j),
            c = G(i - 1, j);
          if (Wd && !Wd.big && i - HF < -140 && j - HF > 150 && (b === 5 || c === 5 || G(i, j - 1) === 5 || G(i, j + 1) === 5))
            n = hs(i, j) < 0.6 ? 2 : 0;
          if (b === 3 || c === 3 || (Wd && (G(i, j - 1) === 3 || G(i, j + 1) === 3))) n = hs(i, j) < 0.5 ? 2 : 0;
          else if (b === 5 || c === 5 || G(i, j - 1) === 5 || G(i, j + 1) === 5) n = hs(i, j) < 0.22 ? 1 : 0;
        }
        for (let k = 0; k < n; k++) {
          const x = i - HF + hs(i + k * 13, j),
            z = j - HF + hs(i, j + k * 17);
          R.push(x, w.height({ x, y: z }) - 0.08, z, (t === 4 ? 0.72 : 0.5) + 0.5 * hs(i + k, j + k * 3));
        }
      }
    s.reeds = new Float32Array(R);
    s.few = null;
    s.stones = B.map((b) => new Float32Array(b));
    s.wild = s.keep = null;
  }
  // the bare strip along the sea
  sand(t, i, j) {
    return this.w.coast[t] < 2.4 + 1.6 * hs(i * 0.7, j * 1.3);
  }
  // what grows by itself on open grass, thick in places and gone in others: lists of tile, x, y, z, size
  sow(s) {
    const HF = this.HF,
      N = this.N,
      w = this.w,
      g = w.ground,
      G = (i, j) => g[j * N + i],
      L = (s.wild = [[], [], [], [], [], []]),
      tr = this.m3,
      Wd = this.wild;
    let rg;
    for (let j = s.b * C; j < s.b * C + C; j++)
      for (let i = s.a * C; i < s.a * C + C; i++) {
        if (G(i, j) !== 0) continue;
        const t = j * N + i,
          q = hs(i * 1.7 + 3, j * 2.3),
          c = vn(i * 0.11, j * 0.11, 256, 256, 51),
          d = vn(i * 0.23, j * 0.23, 256, 256, 52),
          wood = tr ? tr[t * 4 + 2] / 255 : 0,
          put = (k, z) => {
            const x = i - HF + hs(i + k, j + 7),
              y = j - HF + hs(i + 5, j + k * 3);
            L[k].push(t, x, w.height({ x, y }) - 0.04, y, z);
          };
        const edge = ss(0.05, 0.3, wood) * ss(0.95, 0.45, wood),
          rl = Wd?.big ? Wd.at(i - HF + 0.5, j - HF + 0.5).look : EVEN;
        if (Wd?.big && this.sand(t, i, j)) continue;
        if (q < (0.006 + 0.085 * ss(0.56, 0.75, c) + 0.1 * edge) * rl.bush) put(0, 0.55 + 0.75 * hs(i, j * 3));
        else if (
          Wd &&
          wood < 0.3 &&
          (Wd.big || (Math.abs(j + 0.5 - HF) > 112 && Math.max(Math.abs(i + 0.5 - HF), Math.abs(j + 0.5 - HF)) > 124)) &&
          (rg = Wd.at(i + 0.5 - HF, j + 0.5 - HF)).farm > 0.35 &&
          strip(i + 0.5 - HF, j + 0.5 - HF).edge < 0.6
        ) {
          if (q < 0.74) put(0, 0.85 + 0.55 * hs(i, j * 3));
        } else if (q > 1 - (0.015 + 0.16 * ss(0.5, 0.72, d)) * rl.tuft) put(1, 0.7 + 0.7 * hs(i, j));
        else {
          const f = vn(i * 0.075, j * 0.075, 256, 256, 53);
          if (hs(i + 31, j) < 0.5 * rl.bloom * ss(0.58, 0.74, f) * ss(0.7, 0.3, wood))
            put(2 + (((vn(i * 0.05, j * 0.05, 256, 256, 54) * 5.9) | 0) % 4), 0.8 + 0.6 * hs(j, i));
        }
      }
    s.keep = null;
  }
  // ground worn by people: round houses, from every door to the nearest road, through the gates, along the walls. doors: light falls there at night
  yards(list) {
    let a = 7,
      b = 11;
    for (const q of list) {
      const v = q.id * 2 + (q.dead ? 1 : 0);
      a = (Math.imul(a, 31) + v) | 0;
      b = (Math.imul(b, 16777619) ^ v) | 0;
    }
    const key = `${a}.${b}.${list.length}.${this.w.ground_rev}.${this.w.square?.values().next().value}`;
    if (key === this.yardKey) return;
    this.yardKey = key;
    this.work = this.wear(list.slice());
    if (!this.wr && !this.slow) {
      for (const _ of this.work);
      this.work = null;
    } // slow: whoever shows the land in slices does this himself
  }
  // a little of it in every picture, so that building never makes the game stop
  wear_on(ms) {
    const t = performance.now();
    while (this.work && performance.now() - t < ms) if (this.work.next().done) this.work = null;
  }
  *wear(list) {
    const w = this.w,
      g = w.ground,
      N = this.N,
      HF = this.HF,
      FN = this.FN,
      wr = this.wrB?.fill(0) || new Uint8Array(FN * FN),
      free = this.freeB?.fill(1) || new Uint8Array(N * N).fill(1),
      pool = (this.pool = this.pool?.length === N * N ? this.pool.fill(0) : new Uint8Array(N * N)),
      hit = new Uint8Array(N), // the rows where anything lies at all
      rows = (a, b) => {
        for (let j = Math.max(0, Math.floor(a)); j <= Math.min(N - 1, b); j++) hit[j] = 1;
      };
    this.wrB = this.freeB = null;
    yield;
    const dab = (x, y, r, v) => {
        const X = (x + HF) * 2,
          Y = (y + HF) * 2,
          R = r * 2;
        rows(y + HF - r - 1, y + HF + r + 1);
        for (let j = Math.max(0, (Y - R) | 0); j <= Math.min(FN - 1, Y + R); j++)
          for (let i = Math.max(0, (X - R) | 0); i <= Math.min(FN - 1, X + R); i++) {
            const d = Math.hypot(i + 0.5 - X, j + 0.5 - Y) / R;
            if (d < 1) {
              const k = j * FN + i,
                n = v * (1 - d * d);
              if (n > wr[k]) wr[k] = n;
            }
          }
      },
      way = (x0, y0, x1, y1, sd, r = 0.75, v = 190) => {
        const L = Math.hypot(x1 - x0, y1 - y0),
          n = Math.max(1, Math.ceil(L / 0.5)),
          nx = -(y1 - y0) / (L || 1),
          ny = (x1 - x0) / (L || 1),
          b = (hs(sd, 3) - 0.5) * Math.min(3, L * 0.35);
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            o = Math.sin(t * Math.PI) * b + Math.sin(t * 9 + sd) * 0.12;
          dab(x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o, r, v);
        }
      },
      road = (x, y, R) => {
        let best = null,
          bd = R * R;
        const a = (x + HF) | 0,
          b = (y + HF) | 0;
        for (let j = Math.max(0, b - R); j <= Math.min(N - 1, b + R); j++)
          for (let i = Math.max(0, a - R); i <= Math.min(N - 1, a + R); i++) {
            const t = g[j * N + i];
            if (t !== 7 && t !== 8 && t !== 1) continue;
            const d = (i - a) ** 2 + (j - b) ** 2;
            if (d < bd) {
              bd = d;
              best = [i - HF + 0.5, j - HF + 0.5];
            }
          }
        return best;
      };
    for (const t of w.square || []) {
      // the square of the trophies is kept mown
      free[t] = 0;
      hit[(t / N) | 0] = 1;
    }
    const homes = [];
    for (const q of list) {
      yield;
      if (q.kind === 'trap') continue;
      const farm = q.sub === 'farm';
      for (const t of q.tiles()) {
        free[t] = 0;
        hit[(t / N) | 0] = 1;
      }
      if (q.dead) continue;
      const c = Math.cos(q.angle),
        s = Math.sin(q.angle);
      if (farm) {
        const X = q.w / 2 + 0.4,
          Y = q.d / 2 + 0.4;
        for (let v = -X; v <= X; v += 0.7) for (const e of [-Y, Y]) dab(q.p.x + c * v + s * e, q.p.y - s * v + c * e, 0.6, 80);
        for (let v = -Y; v <= Y; v += 0.7) for (const e of [-X, X]) dab(q.p.x + c * e + s * v, q.p.y - s * e + c * v, 0.6, 80);
        continue;
      }
      const wall = q.kind === 'wall',
        o = wall ? 1.1 : 1.25,
        v0 = wall ? 95 : q.kind === 'gate' ? 200 : 150,
        X = q.w / 2 + o,
        Y = q.d / 2 + o,
        R = Math.hypot(X, Y),
        ex = q.w / 2,
        ey = q.d / 2;
      rows(q.p.y - R + HF - 1, q.p.y + R + HF + 1);
      for (let j = Math.max(0, ((q.p.y - R + HF) * 2) | 0); j <= Math.min(FN - 1, (q.p.y + R + HF) * 2); j++)
        for (let i = Math.max(0, ((q.p.x - R + HF) * 2) | 0); i <= Math.min(FN - 1, (q.p.x + R + HF) * 2); i++) {
          const x = (i + 0.5) / 2 - HF - q.p.x,
            y = (j + 0.5) / 2 - HF - q.p.y,
            u = Math.abs(x * c - y * s) - ex,
            v = Math.abs(x * s + y * c) - ey,
            d = Math.hypot(Math.max(u, 0), Math.max(v, 0)) / o;
          if (d < 1) {
            const k = j * FN + i,
              n = v0 * (1 - d);
            if (n > wr[k]) wr[k] = n;
          }
        }
      if (wall || q.kind === 'tower') continue;
      const f = q.f(),
        dx = q.p.x + f.x * (q.d / 2 + 0.4),
        dy = q.p.y + f.y * (q.d / 2 + 0.4);
      homes.push([q, dx, dy]);
      if (q.kind === 'house' || q.kind === 'keep') dab(dx + f.x * 1.2, dy + f.y * 1.2, q.kind === 'keep' ? 8 : 4.6, 150);
      if (q.kind === 'house' || q.kind === 'keep') {
        rows(dy + HF - 5, dy + HF + 6);
        for (let j = Math.max(0, (dy + HF - 4) | 0); j < Math.min(N, dy + HF + 5); j++)
          for (let i = Math.max(0, (dx + HF - 4) | 0); i < Math.min(N, dx + HF + 5); i++) {
            const x = i + 0.5 - HF - dx,
              y = j + 0.5 - HF - dy,
              a = x * f.x + y * f.y,
              n = 235 * Math.exp(-(x * x + y * y) * 0.21) * ss(-1.8, 0.8, a),
              k = j * N + i;
            if (q.sub !== 'quarry' && q.sub !== 'well' && n > pool[k]) pool[k] = n;
          }
      }
    }
    yield;
    for (const [q, x, y] of homes) {
      yield;
      const r = road(x, y, 13);
      if (q.kind === 'gate') {
        const f = q.f();
        for (const e of [-1, 1]) {
          const X = q.p.x + f.x * e * (q.d / 2 + 0.5),
            Y = q.p.y + f.y * e * (q.d / 2 + 0.5),
            t = road(X, Y, 9);
          dab(X, Y, 1.6, 215);
          if (t) way(X, Y, t[0], t[1], q.id, 1.0, 215);
        }
        continue;
      }
      if (r) way(x, y, r[0], r[1], q.id);
      let near = null,
        bd = r ? 49 : 170;
      for (const [o, a, b] of homes) {
        if (o === q || o.kind === 'gate') continue;
        const d = (a - x) ** 2 + (b - y) ** 2;
        if (d < bd && d > 1) {
          bd = d;
          near = [a, b];
        }
      }
      if (near) way(x, y, near[0], near[1], q.id + 7, 0.62, 150);
    }
    // the yards of the castles are trodden earth with some green left in the corners
    for (const pl of w.places?.values() || [])
      if (pl.kind === 'castle') {
        yield;
        for (const t of inner(w, pl) || []) {
          const i = t % N,
            j = (t / N) | 0;
          hit[j] = 1;
          for (let b = 0; b < 2; b++)
            for (let a = 0; a < 2; a++) {
              const k = (j * 2 + b) * FN + i * 2 + a,
                n = 150 * ss(0.2, 0.52, vn(i * 0.21 + a * 0.1, j * 0.21 + b * 0.1, 256, 256, 77));
              if (n > wr[k]) wr[k] = n;
            }
        }
      }
    // cobbles where many walk: 255 is stone, below 225 is earth; and the drill ground
    for (let j = 0, n = 0; j < N; j++) {
      if (!hit[j]) continue;
      for (let k = j * 2 * FN, e = k + 2 * FN; k < e; k++) if (wr[k] > 215) wr[k] = 215;
      if (++n % 24 === 0) yield;
    }
    const pave = (x, y, r) => {
        const X = (x + HF) * 2,
          Y = (y + HF) * 2,
          R = r * 2 + 1.6;
        rows(y + HF - r - 2, y + HF + r + 2);
        for (let j = Math.max(0, (Y - R) | 0); j <= Math.min(FN - 1, Y + R); j++)
          for (let i = Math.max(0, (X - R) | 0); i <= Math.min(FN - 1, X + R); i++) {
            const d = Math.hypot(i + 0.5 - X, j + 0.5 - Y),
              n = d < r * 2 ? 255 : 255 - (60 * (d - r * 2)) / 1.6,
              k = j * FN + i;
            if (d < R && n > wr[k]) wr[k] = n;
          }
      },
      hub = [];
    for (const [q, x, y] of homes) {
      yield;
      if (q.sub === 'barracks' || q.sub === 'range') {
        const f = q.f();
        dab(x + f.x * 2.4, y + f.y * 2.4, 4.4, 205);
      }
      const r =
        { market: 3.6, well: 1.7, inn: 1.9, chapel: 1.9, church: 2.2, hall: 2 }[q.sub] ?? (q.kind === 'keep' ? 3 : q.kind === 'gate' ? 1.7 : 0);
      if (!r) continue;
      const f = q.f();
      pave(x + f.x * r * 0.55, y + f.y * r * 0.55, r);
      if (q.kind === 'gate') pave(q.p.x - f.x * (q.d / 2 + 1), q.p.y - f.y * (q.d / 2 + 1), r);
      hub.push([x + f.x * r * 0.5, y + f.y * r * 0.5]);
    }
    for (let i = 0; i < hub.length; i++)
      for (let j = 0; j < i; j++) {
        const [ax, ay] = hub[i],
          [bx, by] = hub[j],
          L = Math.hypot(bx - ax, by - ay);
        if (L > 15 || L < 1) continue;
        yield;
        for (let t = 0; t <= L; t += 0.45) {
          const b = Math.sin((t / L) * Math.PI) * (hs(i, j) - 0.5) * 2;
          pave(ax + ((bx - ax) * t) / L - ((by - ay) / L) * b, ay + ((by - ay) * t) / L + ((bx - ax) / L) * b, 0.62);
        }
      }
    // painted city blocks (street.js draws their streets): stone where they are paved, no grass where houses stand
    for (const [b, [D, i]] of w._blocks || []) {
      const x0 = (b % (N >> 3)) * 8,
        y0 = ((b / (N >> 3)) | 0) * 8,
        took = D.took[i];
      for (let k = 0; k < 64; k++) {
        if (took && !((parseInt(took[k >> 2], 16) >> (k & 3)) & 1)) continue;
        const x = x0 + (k & 7),
          y = y0 + (k >> 3),
          lot = (k & 7) % 7 && (k >> 3) % 7;
        hit[y] = 1;
        if (lot && D.kind === 'green') continue;
        free[y * N + x] = 0;
        if (!lot) for (let e = 0; e < 4; e++) wr[(y * 2 + (e >> 1)) * FN + x * 2 + (e & 1)] = 255;
      }
    }
    if (this.w !== w) return;
    yield;
    // shown row by row, and only where it is not as it was: the numbers for the card, and which squares have to lay out their plants anew
    const m2 = this.m2,
      m3 = this.m3,
      old = this.wr,
      was = this.free,
      hit0 = this.hit,
      K = this.K,
      again = new Uint8Array(K * K);
    for (let j = 0, n = 0; j < N; j++) {
      if (!hit[j]) continue;
      for (let i = 0, k = j * N, o = (j * 2 + 1) * FN + 1; i < N; i++, k++, o += 2) if (free[k] && wr[o] > 85) free[k] = 0;
      if (++n % 48 === 0) yield;
    }
    this.wr = wr;
    this.free = free;
    this.hit = hit;
    this.wrB = old;
    this.freeB = was;
    this.allKept = null;
    for (let j = 0, n = 0; j < N; j++) {
      if (!hit[j] && old && !hit0?.[j]) continue;
      for (let h = j * 2; h < j * 2 + 2; h++) {
        let a = FN,
          b = -1;
        for (let i = 0, k = h * FN; i < FN; i++, k++)
          if (m2[k * 4 + 2] !== wr[k]) {
            m2[k * 4 + 2] = wr[k];
            if (a > i) a = i;
            b = i;
          }
        if (b >= 0 && old) touch(U.uMask2.value, a, h, b, h);
      }
      let a = N,
        b = -1;
      const sq = Math.min(K - 1, (j / C) | 0) * K;
      for (let i = 0, k = j * N; i < N; i++, k++) {
        if (m3[k * 4 + 3] !== pool[k]) {
          m3[k * 4 + 3] = pool[k];
          if (a > i) a = i;
          b = i;
        }
        if (!was || free[k] !== was[k]) again[sq + ((i / C) | 0)] = 1;
      }
      if (b >= 0 && old) touch(U.uMask3.value, a, j, b, j);
      if (++n % 12 === 0) yield;
    }
    if (!old) U.uMask2.value.needsUpdate = U.uMask3.value.needsUpdate = true;
    const f = this.gx,
      e = this.gz;
    this.squares.forEach((s, q) => {
      if (!again[q]) return;
      s.keep = null;
      if (s.now === 0 || s.now === 1) this.redo = true;
      if (Math.abs(s.x - f) < 38 && Math.abs(s.z - e) < 38) this.gx = 1e9;
    });
  }
  // while the game warms up everything is drawn once, also what lies out of sight, so that nothing has to go to the card when one flies there
  every(on) {
    for (const m of this.scene.children)
      if (m.isMesh && !m.isInstancedMesh && m.geometry?.boundingSphere !== undefined) {
        if (on && m.frustumCulled) {
          m.frustumCulled = false;
          m.wasCulled = true;
        } else if (!on && m.wasCulled) {
          m.frustumCulled = true;
          m.wasCulled = false;
        }
      }
  }
  // in quiet pictures the plants of one more square are laid out, the nearest first
  ahead(x, z, ms) {
    if (this.allKept === this.free || !this.wild) return;
    const t = performance.now();
    do {
      let b = null,
        bd = 1e9;
      for (const s of this.squares)
        if (!s.keep) {
          const d = (s.x - x) ** 2 + (s.z - z) ** 2;
          if (d < bd) {
            bd = d;
            b = s;
          }
        }
      if (!b) {
        this.allKept = this.free;
        return;
      }
      this.kept(b);
    } while (performance.now() - t < ms);
  }
  kept(s) {
    if (!s.wild) this.sow(s);
    if (!s.keep) {
      const f = this.free;
      s.keep = s.wild.map((l) => {
        const o = [];
        for (let i = 0; i < l.length; i += 5) if (!f || f[l[i]]) o.push(l[i + 1], l[i + 2], l[i + 3], l[i + 4]);
        return new Float32Array(o);
      });
    }
    return s.keep;
  }
  // rich farmland, ore: from the land's own maps or from its named places
  soil() {
    const w = this.w,
      N = this.N,
      HF = this.HF,
      m = this.m3,
      put = (p, r, c) => {
        for (let j = Math.max(0, (p.y + HF - r) | 0); j < Math.min(N, p.y + HF + r); j++)
          for (let i = Math.max(0, (p.x + HF - r) | 0); i < Math.min(N, p.x + HF + r); i++) {
            const d = Math.hypot(i - HF + 0.5 - p.x, j - HF + 0.5 - p.y) / r + (vn(i * 0.2, j * 0.2, 256, 256, 8) - 0.5) * 0.5;
            if (d < 1) m[(j * N + i) * 4 + c] = 255 * ss(1, 0.75, d);
          }
      };
    const map = (a, c) => {
      if (a?.length === N * N) for (let t = 0; t < N * N; t++) if (a[t]) m[t * 4 + c] = 255;
      return !!a;
    };
    const a = map(w.rich || w.farmland, 0),
      b = map(w.ore, 1);
    if (w.ore?.length && 'x' in Object(w.ore[0])) for (const o of w.ore) m[(((o.y + HF) | 0) * N + ((o.x + HF) | 0)) * 4 + 1] = 255;
    for (const [x, y, r] of w.fields || []) put({ x, y }, r, 0);
    if (w.layout === 'land') {
      U.uMask3.value.needsUpdate = true;
      return;
    }
    for (const p of w.places?.values?.() || [])
      if (p.kind === 'site') {
        if (!a && /farm|rich/.test(p.id + p.name)) put(p.p, p.r || 12, 0);
        if (!b && /mine|ore|iron/i.test(p.id + p.name)) put(p.p, p.r || 8, 1);
      }
  }
  plant() {
    const w = this.w,
      N = this.N,
      HF = this.HF,
      K = this.K,
      ot = (this._t ??= new THREE.Object3D()),
      Wd = this.wild,
      few = this.densOf === w && this.dens;
    let d = few || (this.dens = new Float64Array(N * N));
    this.densOf = w;
    const m3 = this.m3,
      ring = (t, k) => {
        const i = Math.min(N - 1, Math.max(0, (t.x + HF) | 0)),
          j = Math.min(N - 1, Math.max(0, (t.y + HF) | 0));
        for (let b = -2; b <= 2; b++)
          for (let a = -2; a <= 2; a++)
            if (i + a >= 0 && j + b >= 0 && i + a < N && j + b < N) {
              const q = (j + b) * N + i + a;
              d[q] += k * (a * a + b * b > 5 ? 0.1 : 0.22);
              if (few) m3[q * 4 + 2] = Math.min(255, Math.max(0, d[q] * 255 + 1e-6));
            }
        if (few) touch(U.uMask3.value, i - 2, j - 2, i + 2, j + 2);
      };
    if (Wd && !Wd.by) {
      Wd.by = this.squares.map(() => []);
      for (const t of Wd.trees) Wd.by[Math.min(K - 1, ((t.y + HF) / C) | 0) * K + Math.min(K - 1, ((t.x + HF) / C) | 0)].push(t);
    }
    const of = (t) =>
      Math.min(K - 1, (Math.min(N - 1, Math.max(0, (t.y + HF) | 0)) / C) | 0) * K +
      Math.min(K - 1, (Math.min(N - 1, Math.max(0, (t.x + HF) | 0)) / C) | 0);
    let todo; // the squares whose trees are not as they were
    if (!few || !this.treeC) {
      const L = this.squares.map(() => []);
      for (const t of w.trees) {
        L[of(t)].push(t);
        if (!few) ring(t, 1);
      }
      if (!few) {
        for (let t = 0; t < N * N; t++) m3[t * 4 + 2] = Math.min(255, d[t] * 255 + 1e-6);
        U.uMask3.value.needsUpdate = true;
      }
      this.squares.forEach((s, q) => (s.trees = L[q]));
      todo = new Set(this.squares.keys());
    } else {
      // the two lists are walked side by side: what is missing was felled, what stands at the end is new
      const o = this.treeC,
        l = w.trees,
        gone = [],
        fresh = [];
      let i = 0,
        j = 0;
      while (i < o.length && j < l.length) {
        if (o[i] === l[j]) j++;
        else gone.push(o[i]);
        i++;
      }
      while (i < o.length) gone.push(o[i++]);
      while (j < l.length) fresh.push(l[j++]);
      const A = new Set(gone),
        B = new Set(fresh);
      todo = new Set();
      const cut = new Set();
      for (const t of gone)
        if (!B.has(t)) {
          ring(t, -1);
          cut.add(t);
          todo.add(of(t));
        }
      for (const q of todo) this.squares[q].trees = this.squares[q].trees.filter((t) => !cut.has(t));
      for (const t of fresh)
        if (!A.has(t)) {
          ring(t, 1);
          this.squares[of(t)].trees.push(t);
          todo.add(of(t));
        }
    }
    this.treeC = w.trees.slice();
    for (const q of todo) {
      const s = this.squares[q],
        l = s.trees;
      {
        s.wild = s.keep = null;
        this.allKept = null;
        if (s.now === undefined || s.now >= 0) this.redo = true;
        const M3 = kinds();
        for (const t of Wd?.by[q].length ? l.concat(Wd.by[q]) : l) {
          const r = Wd && t.k === undefined && (Wd.big || Math.max(Math.abs(t.x), Math.abs(t.y)) > 122) ? Wd.at(t.x, t.y) : null,
            fr0 =
              vn((t.x + 160) * 0.05 + (w.layout === 'land' ? 0 : -4), (t.y + 160) * 0.05 + (w.layout === 'land' ? 0 : -4), 256, 256, 22) +
                (hs(t.x, t.y) - 0.5) * 0.25 >
              0.5,
            h1 = hs(t.y, t.x),
            k =
              t.k ??
              (r && (r.look || r.high + r.wood + r.mere + r.farm > 0.02)
                ? this.kindAt(t.x, t.y, r, fr0)
                : fr0
                  ? hs(t.x * 5, t.y * 3) < 0.34
                    ? 5
                    : 2
                  : h1 < 0.38
                    ? 0
                    : h1 < 0.72
                      ? 1
                      : vn((t.x + 300) * 0.045, (t.y + 300) * 0.045, 256, 256, 61) > 0.5
                        ? 3
                        : 4),
            fr = k === 2 || k === 5,
            e = (0.7 + 0.55 * hs(t.x * 3, t.y) + (r && !r.look ? r.wood * 0.22 : 0)) * (t.s ?? 1) * (r?.look?.tall ?? 1);
          ot.position.set(t.x, this.top(t.x, t.y) - (t.k === undefined ? 0.05 : 0.35), t.y);
          const w1 = fr ? 0.74 + 0.55 * hs(t.y * 7, t.x) : 1,
            h2 = fr ? 0.8 + 0.48 * hs(t.x * 2, t.y * 9) : 1;
          ot.rotation.set(fr ? (hs(t.x, t.y * 2) - 0.5) * 0.1 : 0, hs(t.x, t.y * 5) * 6.28, fr ? (hs(t.y, t.x * 7) - 0.5) * 0.1 : 0);
          ot.scale.set(e * w1, e * h2 * (0.92 + 0.22 * hs(t.y, t.x * 2)), e * w1);
          ot.updateMatrix();
          M3[k].push(...ot.matrix.elements);
        }
        s.mats = M3.map((a) => new Float32Array(a));
      }
    }
    const need = TK.map(() => 0);
    for (const s of this.squares) for (let k = 0; k < TK.length; k++) need[k] += s.mats[k].length / 16;
    for (const s of this.outer) s.mats.forEach((a, k) => (need[k] += a.length / 16));
    need.forEach((n, k) => this.trees[TK[k]].room(n));
    for (const k of [0, 1]) this.trees[3 + k].room(this.squares.reduce((a, s) => a + s.stones[k].length / 16, 0));
  }
  // which squares are in the picture and how fine. see(square) -> 0 near .. 2 far, or -1 out of sight. Returns true when something changed
  fewer(a) {
    const o = [];
    for (let i = 0; i + 3 < a.length; i += 8) o.push(a[i], a[i + 1], a[i + 2], a[i + 3] * 1.18);
    return new Float32Array(o);
  }
  look(see) {
    const big = this.w.layout === 'land';
    let key = '',
      far = '';
    for (const s of this.squares) {
      const v = (s.now = see(s));
      s.off = this.hi || s.dq > 16 ? 1 : 0;
      key += v < 0 ? '-' : v;
      far += v < 0 ? '' : s.off;
      const l = v > 0 && big ? 1 : v > 1 ? 1 : 0;
      if (v >= 0 && l !== s.lod) {
        s.lod = l;
        s.g.setIndex(this.ix[l]);
      }
      s.me.visible = v >= 0 && !s.deep;
      if (s.water) s.water.visible = v >= 0;
    }
    for (const s of this.outer) {
      const v = (s.now = this.map > 0.4 ? -1 : see(s));
      key += v < 0 ? '-' : v;
    }
    if (key === this.view && far === this.farK && !this.redo) return false;
    const same = key === this.view;
    this.redo = false;
    this.view = key;
    this.farK = far;
    for (const t of this.trees) t.begin();
    const R = this.reeds;
    R.n = 0;
    const W = this.low;
    for (const p of W) p.n = 0;
    for (const s of this.squares)
      if (s.now === 0 || s.now === 1)
        this.kept(s).forEach((a, k) => {
          if (!s.now || k < 1) W[k].all(a);
        });
    for (const p of W) p.end();
    for (const s of this.squares)
      if (s.now >= 0) {
        s.mats.forEach((a, k) => this.trees[TK[k]].put(Math.max(s.off, s.now), a));
        s.stones.forEach((a, k) => this.trees[3 + k].put(s.now, a));
        if (s.now < 2 || !big) R.all(this.wide ? (s.few ??= this.fewer(s.reeds)) : s.reeds);
      }
    for (const s of this.outer) if (s.now >= 0) s.mats.forEach((a, k) => this.trees[TK[k]].put(Math.max(1, s.now), a));
    for (const t of this.trees) t.end();
    R.end();
    return !same;
  }
  // the fields: a cloth of soil that follows the ground, rows of plants on it. list of {p, w, d, angle, crop 0..3, dead}
  fields(list) {
    const key = list.map((f) => f.p.x + ',' + f.p.y + ',' + f.angle + ',' + f.crop + ',' + (f.dead ? 1 : 0)).join();
    if (key === this.fieldKey && this.fieldW === this.w) return;
    this.fieldKey = key;
    this.fieldW = this.w;
    this.farms = list;
    this.gx = 1e9;
    if (this.field) {
      this.scene.remove(this.field);
      this.field.geometry.dispose();
      this.field = null;
    }
    // each field is worked out once and kept; the cloth is put together from them
    const was = this.cloth || new Map(),
      kept = (this.cloth = new Map());
    if (!list.length) return;
    let nv = 0,
      ni = 0;
    for (const f of list) {
      const k = f.p.x + ',' + f.p.y + ',' + f.angle + ',' + f.crop + ',' + (f.dead ? 1 : 0) + ',' + f.w + ',' + f.d,
        o = was.get(k),
        e = o && o.of === this.w ? o : this.patch(f);
      kept.set(k, e);
      nv += e.p.length / 3;
      ni += e.i.length;
    }
    const P = new Float32Array(nv * 3),
      Q = new Float32Array(nv * 3),
      V = new Float32Array(nv * 2),
      K = new Float32Array(nv * 3),
      T = new Float32Array(nv),
      I = new Uint32Array(ni);
    let v = 0,
      x = 0;
    for (const e of kept.values()) {
      P.set(e.p, v * 3);
      V.set(e.v, v * 2);
      K.set(e.k, v * 3);
      T.fill(e.t, v, v + e.p.length / 3);
      for (let i = 0; i < e.i.length; i++) I[x++] = e.i[i] + v;
      v += e.p.length / 3;
    }
    for (let i = 1; i < Q.length; i += 3) Q[i] = 1;
    const g = attr(new THREE.BufferGeometry(), { position: [P, 3], normal: [Q, 3], uv: [V, 2], color: [K, 3], mt: [T, 1] });
    g.setIndex(new THREE.BufferAttribute(I, 1));
    this.field = this.add(new THREE.Mesh(g, this.fm), 0, 5.5);
  }
  patch(f) {
    const P = [],
      V = [],
      K = [],
      I = [],
      c = Math.cos(f.angle),
      s = Math.sin(f.angle),
      a = Math.round(f.w * 2),
      b = Math.round(f.d * 2);
    for (let j = 0; j <= b; j++)
      for (let i = 0; i <= a; i++) {
        const u = (i / a) * f.w - f.w / 2,
          v = (j / b) * f.d - f.d / 2,
          x = f.p.x + c * u + s * v,
          z = f.p.y - s * u + c * v;
        P.push(x, this.w.height({ x, y: z }) + 0.055, z);
        V.push(u, v);
        K.push(1 - 2 * Math.abs(i / a - 0.5), 1 - 2 * Math.abs(j / b - 0.5), f.crop);
        if (i < a && j < b) {
          const q = j * (a + 1) + i;
          I.push(q, q + a + 1, q + 1, q + 1, q + a + 1, q + a + 2);
        }
      }
    return { of: this.w, p: new Float32Array(P), v: new Float32Array(V), k: new Float32Array(K), i: new Uint32Array(I), t: f.dead ? 1 : 0 };
  }
  // grass blades and crops only near the eye
  near(x, z, dist, taken) {
    this.bridges.forEach((m, i) => (m.visible = !fog.dark?.(this.spans[i].x, this.spans[i].y))); // none over land nobody has seen
    const R = this.grass,
      F = [this.wheat, this.greens, this.stooks],
      big = dist > 46,
      wide = dist > (this.wide ? 35 : 38);
    if (wide !== !!this.wide) {
      this.wide = wide;
      this.gx = 1e9;
      this.view = null;
    }
    /* from high up fewer and fuller plants */ this.stooks.me.visible = this.stooks.n > 0 && U.uCrop.value.z > 0.01;
    if (big) R.me.visible = false;
    if (dist > 105) {
      for (const f of F) f.me.visible = false;
      return;
    }
    if (!big && !R.me.visible) this.gx = 1e9;
    if (Math.abs(x - this.gx) < 4 && Math.abs(z - this.gz) < 4) return;
    this.gx = x;
    this.gz = z;
    const w = this.w,
      N = this.N,
      HF = this.HF,
      g = w.ground,
      c = 22;
    if (!big) {
      R.n = 0;
      for (let j = Math.max(0, (z + HF - c) | 0); j < Math.min(N, z + HF + c); j++)
        for (let i = Math.max(0, (x + HF - c) | 0); i < Math.min(N, x + HF + c); i++) {
          const t = g[j * N + i];
          if (t !== 0 || (this.free && !this.free[j * N + i])) continue;
          const q = (i - HF - x) ** 2 + (j - HF - z) ** 2;
          if (q > c * c || taken?.has(j * N + i)) continue;
          const d = vn((i + 80) * 0.22, (j + 80) * 0.22, 256, 256, 33),
            L = this.wild?.big ? this.wild.at(i - HF + 0.5, j - HF + 0.5).look.grass : LAWN,
            n = (d < 0.36 ? 1 : d < 0.55 ? 4 : 7) * (q > 260 ? 0.5 : 1) * L[0];
          if (this.wild?.big && this.sand(j * N + i, i, j)) continue;
          for (let k = 0; k < n; k++) {
            const X = i - HF + hs(i + k * 13, j + 3),
              Z = j - HF + hs(i + 5, j + k * 17);
            R.put(X, w.height({ x: X, y: Z }), Z, (0.65 + 0.75 * hs(i + k, j - k * 3)) * L[1]);
          }
        }
      R.end();
    }
    for (const f of F) f.n = 0;
    for (const f of this.farms || []) {
      const r = Math.hypot(f.p.x - x, f.p.y - z);
      if (f.dead || r > 85 || f.crop > 3) continue;
      const c1 = Math.cos(f.angle),
        s1 = Math.sin(f.angle),
        veg = f.crop === 3,
        st = (veg ? 0.52 : 0.38) * (r > 45 || wide ? 1.5 : 1),
        row = 0.5;
      for (let v = -f.d / 2 + 0.45; v < f.d / 2 - 0.2; v += row)
        for (let u = -f.w / 2 + 0.4; u < f.w / 2 - 0.25; u += st) {
          const h = hs(u * 7 + f.p.x, v * 5 + f.p.y),
            U1 = u + (h - 0.5) * 0.2,
            V1 = v + (hs(v, u + f.p.x) - 0.5) * 0.09,
            X = f.p.x + c1 * U1 + s1 * V1,
            Z = f.p.y - s1 * U1 + c1 * V1,
            y = w.height({ x: X, y: Z }) + 0.05;
          if (hs(h, u) < 0.05) continue;
          (veg ? this.greens : this.wheat).put(X, y, Z, ((veg ? 0.95 : 0.85) + 0.35 * h) * (wide ? 1.14 : 1));
        }
      if (!veg)
        for (let v = -f.d / 2 + 1; v < f.d / 2 - 0.5; v += 1.5)
          for (let u = -f.w / 2 + 1; u < f.w / 2 - 0.6; u += 1.7) {
            const h = hs(u + f.p.x, v + f.p.y);
            if (h < 0.2) continue;
            const U1 = u + (h - 0.5) * 0.5,
              X = f.p.x + c1 * U1 + s1 * v,
              Z = f.p.y - s1 * U1 + c1 * v;
            this.stooks.put(X, w.height({ x: X, y: Z }) + 0.03, Z, 0.9 + 0.3 * h);
          }
    }
    for (const f of F) f.end();
    this.stooks.me.visible = this.stooks.n > 0 && U.uCrop.value.z > 0.01;
  }
  cull() {
    for (const t of this.trees) t.cull();
    for (const p of this.low) p.cull();
    for (const p of [this.reeds, this.grass, this.wheat, this.greens, this.stooks]) p.cull();
  }
  // whose land it is: tint(place id) -> [r, g, b] 0..1 linear, or null. w.zone(tile) says which place a tile belongs to.
  // The whole land is painted once, while the game loads. Later only the ground round the places that changed hands is painted, a few rows in each picture (owners_on)
  owners(tint) {
    const w = this.w,
      N = this.N;
    if (!w.zone) return;
    if (this.zoneW !== w || this.zoneZ !== this.zone) {
      this.zoneW = w;
      this.zoneZ = this.zone;
      const ids = (this.zids = []),
        at = new Map(),
        q = (this.ztile = new Uint8Array(N * N)),
        B = (this.zbox = []);
      for (let t = 0; t < N * N; t++) {
        const k = w.zone(t) || '';
        let n = at.get(k);
        if (n === undefined) {
          at.set(k, (n = ids.length));
          ids.push(k);
          B.push([N, N, -1, -1]);
        }
        q[t] = n;
        const b = B[n],
          i = t % N,
          j = (t / N) | 0;
        if (i < b[0]) b[0] = i;
        if (i > b[2]) b[2] = i;
        if (j < b[1]) b[1] = j;
        if (j > b[3]) b[3] = j;
      }
      this.zcol = null;
      this.tint = null;
    }
    const old = this.zcol,
      col = this.zids.map((k) => (k ? tint(k) || null : null));
    this.zcol = col;
    if (!old) {
      this.tint = this.paint_zone(0, 0, N - 1, N - 1);
      this.tint.box = [0, 0, N - 1, N - 1];
      if (this.slow) return;
      for (const _ of this.tint);
      this.tint = null;
      return;
    }
    const box = [N, N, -1, -1];
    let any = 0;
    const same = (a, b) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
    col.forEach((c, n) => {
      if (same(c, old[n])) return;
      const b = this.zbox[n];
      any++;
      box[0] = Math.min(box[0], b[0]);
      box[1] = Math.min(box[1], b[1]);
      box[2] = Math.max(box[2], b[2]);
      box[3] = Math.max(box[3], b[3]);
    });
    if (!any) return;
    if (this.tint) {
      const b = this.tint.box;
      box[0] = Math.min(box[0], b[0]);
      box[1] = Math.min(box[1], b[1]);
      box[2] = Math.max(box[2], b[2]);
      box[3] = Math.max(box[3], b[3]);
    }
    this.tint = this.paint_zone(...box);
    this.tint.box = box;
  }
  owners_on(ms) {
    if (!this.tint) return;
    const t = performance.now();
    while (this.tint && performance.now() - t < ms) if (this.tint.next().done) this.tint = null;
  }
  // d = how far a tile is from the border, worked out a little beyond the box, so that its edge fits what is there
  *paint_zone(x0, y0, x1, y1) {
    const N = this.N,
      z = this.zone,
      q = this.ztile,
      E = ZR + 2,
      a0 = Math.max(0, x0 - E * 2),
      b0 = Math.max(0, y0 - E * 2),
      a1 = Math.min(N - 1, x1 + E * 2),
      b1 = Math.min(N - 1, y1 + E * 2),
      W = a1 - a0 + 1,
      H = b1 - b0 + 1;
    const no = new Map(),
      num = this.zcol.map((c) => {
        if (!c) return 0;
        const k = c.join();
        if (!no.has(k)) no.set(k, no.size + 1);
        return no.get(k);
      }),
      d = new Float32Array(W * H).fill(99),
      K = (i, j) => num[q[j * N + i]];
    for (let j = b0; j <= b1; j++) {
      for (let i = a0; i <= a1; i++) {
        const k = K(i, j),
          o = (j - b0) * W + i - a0;
        if (i < a1 && K(i + 1, j) !== k) d[o] = d[o + 1] = 0.5;
        if (j < b1 && K(i, j + 1) !== k) d[o] = d[o + W] = 0.5;
      }
      if (j % 24 === 23) yield;
    }
    for (let r = 0; r < 2; r++)
      for (let v = 0; v < H; v++) {
        const j = r ? H - 1 - v : v,
          s = r ? 1 : -1,
          up = r ? j < H - 1 : j > 0;
        for (let u = 0; u < W; u++) {
          const i = r ? W - 1 - u : u,
            o = j * W + i;
          let m = d[o];
          const l = r ? i < W - 1 : i > 0,
            e = r ? i > 0 : i < W - 1;
          if (l && d[o + s] + 1 < m) m = d[o + s] + 1;
          if (up) {
            const p = o + s * W;
            if (d[p] + 1 < m) m = d[p] + 1;
            if (l && d[p + s] + 1.414 < m) m = d[p + s] + 1.414;
            if (e && d[p - s] + 1.414 < m) m = d[p - s] + 1.414;
          }
          d[o] = m;
        }
        if (v % 24 === 23) yield;
      }
    // written into a copy, shown all at once: no half painted border
    const e0 = Math.max(0, x0 - E),
      f0 = Math.max(0, y0 - E),
      e1 = Math.min(N - 1, x1 + E),
      f1 = Math.min(N - 1, y1 + E),
      w1 = e1 - e0 + 1,
      h1 = f1 - f0 + 1,
      out = new Uint8Array(w1 * h1 * 4);
    for (let j = f0; j <= f1; j++) {
      for (let i = e0; i <= e1; i++) {
        const c = this.zcol[q[j * N + i]],
          o = ((j - f0) * w1 + i - e0) * 4;
        if (c) {
          out[o] = c[0] * 255;
          out[o + 1] = c[1] * 255;
          out[o + 2] = c[2] * 255;
          out[o + 3] = 40 + 215 * Math.max(0, 1 - d[(j - b0) * W + i - a0] / ZR);
        }
      }
      if (j % 24 === 23) yield;
    }
    for (let s = 0; s < 3; s++) {
      for (let v = 0; v < w1 * h1; v++) {
        const t = s & 1 ? w1 * h1 - 1 - v : v,
          p = t * 4;
        if (out[p + 3] || out[p] || out[p + 1] || out[p + 2]) continue;
        const i = t % w1;
        for (const a of [i ? -1 : 0, i < w1 - 1 ? 1 : 0, t >= w1 ? -w1 : 0, t < w1 * h1 - w1 ? w1 : 0])
          if (a) {
            const b = p + a * 4;
            if (out[b] || out[b + 1] || out[b + 2]) {
              out[p] = out[b];
              out[p + 1] = out[b + 1];
              out[p + 2] = out[b + 2];
              break;
            }
          }
      }
      yield;
    }
    for (let j = 0; j < h1; j++) z.set(out.subarray(j * w1 * 4, (j + 1) * w1 * 4), ((j + f0) * N + e0) * 4);
    if (w1 > N / 2 && h1 > N / 2) U.uZone.value.needsUpdate = true;
    else touch(U.uZone.value, e0, f0, e1, f1);
  }
}
