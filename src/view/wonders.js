// The six great works, made by code. Each is cut into layers that go up one after another: _1 footings, _2.._5 four layers of wall, _6 roof timbers, _7 roof, _8 what the feast finds.
// A work under way shows the layers it has, scaffolds round the newest one, a treadwheel crane and the stones that wait. Each layer is one shape, drawn once: seven or eight rows for a whole cathedral.
import * as THREE from 'three';
import { G, CL, CL2, IR, DK, slot, arch } from './kit.js';
import { part, bx, rod, put, lathe, C, orb } from './models.js';
import { GREAT14 } from './ages/great_1_4.js';
import { GREAT57 } from './ages/great_5_7.js';
import { shapes_at } from './kits/great_bits.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, c, h, n = 8, o) => new THREE.CylinderGeometry(a, c, h, n, 1, o),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n);
const S = '#d8cfba|4',
  S2 = '#c2b79f|4',
  S3 = '#a89e8a|4',
  TR = '#ece5d4|4',
  RUST = '#b8896a|4',
  GL = '#ffc65a|11',
  BL = '#7fb0d8|11',
  SLATE = '#51687c|5',
  GREEN = '#6b9c8a|5',
  BLUE = '#3f5f86|5',
  RED = '#a5583c|5',
  GOLD = '#e0b04a|9',
  BRONZE = '#a9803c|9',
  WD = '#7a5636|1',
  BM = '#5a3a22|1',
  PALE = '#c79a63|1',
  SAND = '#d9bd84|8',
  WATER = '#2b5a6c|9',
  TURF = '#5f8238|7';
const fin = (l) => l.map((g) => (g.attributes.sl ? g : slot(g, 0))),
  P = (g, c, p, r, s) => part(g, c, p, r, s, 0.04);
// ---- pieces. Things on a wall look to +z and are put in their place with on()
const on = (a, x, z, r, l, y = 0) => put(a, l, x, y, z, r);
const walls = (a, x0, x1, z0, z1, y0, y1, t = 0.5, c = S) => {
  const w = x1 - x0,
    d = z1 - z0,
    h = y1 - y0,
    x = (x0 + x1) / 2,
    z = (z0 + z1) / 2;
  a.push(
    bx(w, h, t, c, x, y0, z0 + t / 2),
    bx(w, h, t, c, x, y0, z1 - t / 2),
    bx(t, h, d - 2 * t, c, x0 + t / 2, y0, z),
    bx(t, h, d - 2 * t, c, x1 - t / 2, y0, z),
  );
};
const band = (a, x0, x1, z0, z1, y, o = 0.12, h = 0.16, c = TR) => {
  const x = (x0 + x1) / 2,
    z = (z0 + z1) / 2,
    w = x1 - x0 + 2 * o,
    d = z1 - z0 + 2 * o;
  a.push(bx(w, h, o * 2, c, x, y, z0), bx(w, h, o * 2, c, x, y, z1), bx(o * 2, h, d, c, x0, y, z), bx(o * 2, h, d, c, x1, y, z));
};
// lower part of a tall window, and its pointed head
const wlow = (w, y0, y1, c = GL) => [
  bx(w + 0.26, y1 - y0, 0.08, TR, 0, y0, 0.01),
  bx(w, y1 - y0 - 0.1, 0.1, c, 0, y0 + 0.1, 0.02),
  bx(0.07, y1 - y0, 0.13, TR, 0, y0, 0.02),
  bx(w + 0.36, 0.12, 0.24, TR, 0, y0 - 0.06, 0.04),
];
const ptop = (w, h) => {
  const s = new THREE.Shape(),
    r = h * 0.45;
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h - w * 0.95);
  s.quadraticCurveTo(-w / 2, h - w * 0.35, 0, h);
  s.quadraticCurveTo(w / 2, h - w * 0.35, w / 2, h - w * 0.95);
  s.lineTo(w / 2, 0);
  void r;
  return s;
};
const pt = (w, h, d) => new THREE.ExtrudeGeometry(ptop(w, h), { depth: d, bevelEnabled: false, curveSegments: 5 });
const whead = (w, y0, h, c = GL) => [
  P(pt(w + 0.26, h + 0.16, 0.09), TR, [0, y0, -0.03]),
  P(pt(w, h, 0.11), c, [0, y0, -0.03]),
  bx(0.07, h * 0.78, 0.13, TR, 0, y0, 0.03),
  P(new THREE.TorusGeometry(w * 0.19, 0.035, 4, 10), TR, [0, y0 + h * 0.66, 0.09]),
];
const pwin = (w, y, h, c = GL) => [
  P(pt(w + 0.22, h + 0.14, 0.09), TR, [0, y - 0.04, -0.03]),
  P(pt(w, h, 0.12), c, [0, y, -0.03]),
  bx(w + 0.34, 0.1, 0.22, TR, 0, y - 0.12, 0.03),
];
const rwin = (w, y, h, c = GL) => [
  P(arch(w + 0.22, h + 0.12, 0.09, 7), TR, [0, y - 0.02, -0.03]),
  P(arch(w, h, 0.12, 7), c, [0, y, -0.03]),
  bx(w + 0.32, 0.09, 0.2, TR, 0, y - 0.09, 0.03),
  bx(0.05, h * 0.9, 0.05, TR, 0, y, 0.09),
];
const portal = (w, h, k = 3, c = '#4a2c1c|1') => {
  const l = [];
  for (let i = 0; i < k; i++) l.push(P(pt(w + 0.5 * (k - i), h + 0.34 * (k - i), 0.24), i % 2 ? S2 : TR, [0, 0, 0.0 + i * 0.18]));
  l.push(P(pt(w, h, 0.16), c, [0, 0, k * 0.18 - 0.02]), bx(0.05, h * 0.72, 0.2, '#2a1a10|1', 0, 0, k * 0.18));
  return l;
};
const rose = (r, c = BL) => {
  const l = [
    P(cyl(r * 1.18, r * 1.18, 0.16, 22), TR, [0, 0, 0], [H, 0, 0]),
    P(cyl(r, r, 0.22, 22), c, [0, 0, 0], [H, 0, 0]),
    P(cyl(r * 0.26, r * 0.26, 0.3, 12), GL, [0, 0, 0], [H, 0, 0]),
  ];
  for (let i = 0; i < 10; i++) l.push(P(box(0.07, r * 1.9, 0.05), TR, [0, 0, 0.12], [0, 0, (i * PI) / 10]));
  l.push(P(new THREE.TorusGeometry(r * 0.62, 0.05, 4, 20), TR, [0, 0, 0.12]));
  return l;
};
const gable = (w, h, d, c) => {
  const s = new THREE.Shape(
    [
      [-w / 2, 0],
      [w / 2, 0],
      [0, h],
    ].map((p) => new THREE.Vector2(...p)),
  );
  return P(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, [0, 0, -d / 2]);
};
// a steep roof whose ridge runs along z (side 0) or x (side 1), open below
const roof = (a, x, y, z, w, d, h, c, side = 0, o = 0.25) => {
  const l = [],
    hw = w / 2 + o,
    n = Math.hypot(hw, (h * hw) / (w / 2)),
    t = Math.atan2(h, w / 2);
  for (const k of [-1, 1]) l.push(P(box(n, 0.14, d + o), c, [(k * hw) / 2, h - (h * hw) / w + 0.05, 0], [0, 0, -k * t]));
  l.push(bx(0.2, 0.16, d + o + 0.05, c === RED ? S3 : '#3a4a58|5', 0, h + 0.02, 0));
  put(a, l, x, y, z, side ? H : 0);
};
const truss = (a, x, y, z, w, d, h, side = 0, step = 1.15) => {
  const l = [],
    n = Math.max(2, Math.round(d / step));
  for (let i = 0; i <= n; i++) {
    const q = -d / 2 + (i * d) / n;
    for (const k of [-1, 1]) l.push(rod([(k * w) / 2, 0, q], [0, h, q], 0.15, PALE));
    l.push(rod([-w / 2, 0.05, q], [w / 2, 0.05, q], 0.14, WD), rod([-w * 0.24, h * 0.5, q], [w * 0.24, h * 0.5, q], 0.11, WD));
  }
  l.push(rod([0, h, -d / 2 - 0.1], [0, h, d / 2 + 0.1], 0.15, WD));
  for (const k of [-1, 1])
    for (const f of [0.33, 0.66]) l.push(rod([((k * w) / 2) * (1 - f), h * f, -d / 2], [((k * w) / 2) * (1 - f), h * f, d / 2], 0.1, PALE));
  put(a, l, x, y, z, side ? H : 0);
};
const spire = (r, h, n, c) =>
  P(
    lathe(
      [
        [r * 1.12, -0.1],
        [r, 0.12],
        [r * 0.55, h * 0.46],
        [r * 0.2, h * 0.82],
        [0, h],
      ],
      n,
    ),
    c,
  );
const pinn = (a, x, y, z, s = 1) =>
  a.push(
    bx(0.44 * s, 0.7 * s, 0.44 * s, S, x, y, z),
    bx(0.54 * s, 0.1 * s, 0.54 * s, TR, x, y + 0.66 * s, z),
    P(con(0.32 * s, 1.15 * s, 4), TR, [x, y + 1.3 * s, z], [0, PI / 4, 0]),
    P(new THREE.OctahedronGeometry(0.11 * s), GOLD, [x, y + 1.95 * s, z]),
  );
const ball = (a, x, y, z, s = 1) =>
  a.push(
    P(cyl(0.03 * s, 0.05 * s, 0.8 * s, 5), IR, [x, y + 0.4 * s, z]),
    orb(0.16 * s, GOLD, x, y + 0.45 * s, z, 1, 8, 6),
    P(new THREE.OctahedronGeometry(0.13 * s), GOLD, [x, y + 0.9 * s, z]),
  );
const statue = (a, x, y, z, s = 1, c = TR) => {
  if (s < 0.01) return;
  const m = c === GOLD ? BRONZE : c,
    l = [
      bx(0.52, 0.1, 0.52, S3, 0, 0, 0),
      bx(0.4, 0.18, 0.4, S2, 0, 0.1, 0),
      P(
        lathe(
          [
            [0.19, 0],
            [0.21, 0.05],
            [0.13, 0.34],
            [0.1, 0.5],
            [0.155, 0.68],
            [0.15, 0.76],
            [0.05, 0.82],
            [0.045, 0.88],
          ],
          9,
        ),
        m,
        [0, 0.28, 0],
        [0, 0, 0],
        [1, 1, 0.78],
      ),
      orb(0.085, m, 0, 1.22, 0.01, [0.9, 1.1, 1], 7, 6),
      rod([-0.15, 1.0, 0], [-0.25, 0.78, 0.1], 0.075, m),
      rod([-0.25, 0.78, 0.1], [-0.24, 0.98, 0.2], 0.06, m),
      rod([0.15, 1.0, 0], [0.23, 0.78, 0.04], 0.075, m),
      rod([0.23, 0.78, 0.04], [0.12, 0.72, 0.18], 0.06, m),
      rod([-0.24, 0.3, 0.2], [-0.24, 1.62, 0.2], 0.035, m),
      P(con(0.055, 0.2, 4), m, [-0.24, 1.7, 0.2]),
      P(cyl(0.1, 0.085, 0.07, 7), m, [0, 1.32, 0]),
      P(box(0.3, 0.62, 0.05), m, [0, 0.72, -0.12], [0.1, 0, 0]),
    ];
  put(a, l, x, y, z, 0, s);
};
const col = (a, x, y, z, h, r = 0.2, c = TR) =>
  a.push(
    bx(r * 3, 0.16, r * 3, S3, x, y, z),
    P(cyl(r * 0.86, r, h - 0.36, 9), c, [x, y + 0.16 + (h - 0.36) / 2, z]),
    P(cyl(r * 1.45, r * 0.86, 0.16, 9), c, [x, y + h - 0.16, z]),
    bx(r * 3, 0.1, r * 3, c, x, y + h - 0.1, z),
  );
const batt = (a, x0, x1, z0, z1, y, c = S) => {
  const go = (ax, az, bx_, bz) => {
    const l = Math.hypot(bx_ - ax, bz - az),
      n = Math.max(2, Math.round(l / 0.85));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      a.push(bx(0.42, 0.5, 0.42, c, ax + (bx_ - ax) * t, y, az + (bz - az) * t));
    }
  };
  go(x0, z0, x1, z0);
  go(x0, z1, x1, z1);
  go(x0, z0 + 0.8, x0, z1 - 0.8);
  go(x1, z0 + 0.8, x1, z1 - 0.8);
};
const slab = (a, w, d, x = 0, z = 0, h = 0.22, c = S3) => a.push(bx(w, h + 0.7, d, c, x, -0.7, z));
const trench = (a, x0, x1, z0, z1, y = 0.55, t = 0.9) => {
  walls(a, x0, x1, z0, z1, -0.4, y, t, S3);
  walls(a, x0 + 0.12, x1 - 0.12, z0 + 0.12, z1 - 0.12, y, y + 0.18, t - 0.24, S2);
};

// ================================================================ the Cathedral. 14 wide, 25 deep, the front to +z
const BAY = [-6.6, -4.4, 1.6, 3.8, 6.0],
  AX = 5.0,
  NX = 2.9,
  TZ = 9.6,
  TW = 1.95,
  TXX = 4.05; // where the bays are, half width of aisles and nave, the two front towers
const eachBay = (f) => {
  for (const z of BAY) for (const s of [-1, 1]) f(z, s);
};
const towers = (f) => {
  for (const s of [-1, 1]) f(s * TXX, TZ - 0.2);
};
const apse = (a, r, y0, y1, c = S) =>
  a.push(
    P(new THREE.CylinderGeometry(r, r, y1 - y0, 14, 1, true, H, PI), c, [0, (y0 + y1) / 2, -8.2]),
    P(new THREE.CylinderGeometry(r - 0.4, r - 0.4, y1 - y0, 14, 1, true, H, PI).scale(-1, 1, 1), S3, [0, (y0 + y1) / 2, -8.2]),
    P(new THREE.RingGeometry(r - 0.4, r, 14, 1, 0, PI).rotateX(-H), TR, [0, y1, -8.2]),
  );
const apseWin = (a, r, l) => {
  for (const q of [-1.15, -0.58, 0, 0.58, 1.15]) on(a, Math.sin(q) * r, -8.2 - Math.cos(q) * r, PI - q, l());
};
Object.assign(G, {
  c_cathedral_1: () => {
    const a = [];
    slab(a, 13.6, 22, 0, 0.4, 0.14, '#9a8f78|8');
    trench(a, -AX, AX, -8.2, 8);
    trench(a, -NX, NX, -8.2, 8, 0.5, 0.7);
    trench(a, -6.9, 6.9, -3.1, 0.5);
    towers((x, z) => trench(a, x - TW, x + TW, z - TW, z + TW, 0.8));
    a.push(P(new THREE.CylinderGeometry(3.4, 3.4, 0.8, 14, 1, false, H, PI), S3, [0, 0.3, -8.2]));
    eachBay((z, s) => a.push(bx(1.2, 0.7, 0.9, S2, s * 6.0, 0, z)));
    return fin(a);
  },
  c_cathedral_2: () => {
    const a = [];
    slab(a, 13.8, 23.4, 0, 0.2, 0.2);
    a.push(bx(5, 0.2, 1.2, TR, 0, 0, 12.0), bx(4.2, 0.4, 0.7, TR, 0, 0, 11.9));
    walls(a, -AX, AX, -8.2, 8, 0, 3.2);
    walls(a, -6.9, 6.9, -3.1, 0.5, 0, 3.2);
    apse(a, 3.3, 0, 3.2);
    band(a, -AX, AX, -8.2, 8, 0.5, 0.16, 0.22);
    eachBay((z, s) => {
      on(a, s * AX, z - 1.1, s * H, wlow(1.0, 1.1, 3.2));
      a.push(bx(1.5, 3.2, 0.62, S, s * 5.7, 0, z), bx(1.7, 0.5, 0.8, S2, s * 5.7, 0, z));
      for (const x of [NX]) a.push(P(cyl(0.26, 0.3, 3.2, 8), S2, [s * x, 1.6, z]));
    });
    for (const s of [-1, 1]) {
      on(a, s * 6.9, -1.3, s * H, portal(1.1, 2.2, 2));
    }
    apseWin(a, 3.3, () => wlow(0.62, 1.0, 3.2));
    towers((x, z) => {
      walls(a, x - TW, x + TW, z - TW, z + TW, 0, 3.2, 0.6);
      for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(0.62, 3.2, 0.62, S2, x + u * TW, 0, z + v * TW));
      on(a, x, z + TW, 0, portal(1.1, 2.0, 3));
      on(a, x + Math.sign(x) * TW, z, Math.sign(x) * H, wlow(0.7, 1.1, 3.2));
    });
    on(a, 0, TZ + 1.15, 0, portal(1.7, 2.55, 4, '#5a3020|1'));
    a.push(bx(4.3, 3.2, 0.7, S, 0, 0, TZ + 0.75));
    return fin(a);
  },
  c_cathedral_3: () => {
    const a = [],
      y = 3.2,
      Y = 6.0;
    walls(a, -AX, AX, -8.2, 8, y, Y - 0.6);
    band(a, -AX, AX, -8.2, 8, Y - 0.62);
    walls(a, -6.9, 6.9, -3.1, 0.5, y, Y);
    walls(a, -NX, NX, -8.2, 8, y, Y, 0.45);
    apse(a, 3.3, y, Y - 0.6);
    eachBay((z, s) => {
      on(a, s * AX, z - 1.1, s * H, whead(1.0, y, 1.55));
      a.push(bx(1.3, 2.8, 0.55, S, s * 5.75, y, z));
    });
    for (const s of [-1, 1]) on(a, s * 6.9, -1.3, s * H, wlow(1.7, 4.6, Y, BL));
    apseWin(a, 3.3, () => whead(0.62, y, 1.5));
    towers((x, z) => {
      walls(a, x - TW, x + TW, z - TW, z + TW, y, Y, 0.55);
      for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(0.56, 2.8, 0.56, S2, x + u * TW, y, z + v * TW));
      on(a, x, z + TW, 0, wlow(1.1, 4.4, Y));
      on(a, x + Math.sign(x) * TW, z, Math.sign(x) * H, whead(0.7, y, 1.4));
      band(a, x - TW, x + TW, z - TW, z + TW, 4.0, 0.2);
    });
    a.push(bx(4.3, 2.8, 0.6, S, 0, y, TZ + 0.7));
    for (let i = 0; i < 7; i++) statue(a, -1.5 + i * 0.5, 4.35, TZ + 1.12, 0.92);
    a.push(bx(4.2, 0.16, 0.6, TR, 0, 4.2, TZ + 1.1));
    return fin(a);
  },
  c_cathedral_4: () => {
    const a = [],
      y = 6.0,
      Y = 9.0;
    walls(a, -NX, NX, -8.2, 8, y, Y, 0.45);
    walls(a, -6.9, 6.9, -3.1, 0.5, y, Y, 0.5);
    apse(a, 2.9, Y - 3.6, Y);
    eachBay((z, s) => {
      on(a, s * NX, z - 1.1, s * H, wlow(1.05, 6.7, Y, BL));
      a.push(bx(1.0, 2.2, 0.5, S, s * 5.8, y, z), bx(1.15, 0.14, 0.64, TR, s * 5.8, 8.2, z));
    });
    for (const s of [-1, 1]) on(a, s * 6.9, -1.3, s * H, whead(1.7, y, 2.3, BL));
    apseWin(a, 2.9, () => wlow(0.6, 6.6, Y, BL));
    towers((x, z) => {
      walls(a, x - TW, x + TW, z - TW, z + TW, y, Y, 0.5);
      for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(0.5, 3, 0.5, S2, x + u * TW, y, z + v * TW));
      on(a, x, z + TW, 0, whead(1.1, y, 1.9));
      band(a, x - TW, x + TW, z - TW, z + TW, 8.4, 0.2);
    });
    a.push(bx(4.3, 3, 0.55, S, 0, y, TZ + 0.68));
    on(a, 0, TZ + 0.98, 0, rose(1.55), 7.7);
    return fin(a);
  },
  c_cathedral_5: () => {
    const a = [],
      y = 9.0,
      Y = 11.6;
    walls(a, -NX, NX, -8.2, 8, y, Y, 0.45);
    band(a, -NX, NX, -8.2, 8, Y - 0.16, 0.16);
    walls(a, -6.9, 6.9, -3.1, 0.5, y, Y, 0.5);
    band(a, -6.9, 6.9, -3.1, 0.5, Y - 0.16, 0.16);
    apse(a, 2.9, y, Y);
    a.push(P(new THREE.CylinderGeometry(3.05, 3.05, 0.18, 14, 1, false, H, PI), TR, [0, Y - 0.08, -8.2]));
    eachBay((z, s) => {
      on(a, s * NX, z - 1.1, s * H, whead(1.05, y, 1.6, BL));
      a.push(rod([s * 5.6, 8.25, z], [s * 3.0, 10.7, z], 0.34, S), rod([s * 5.6, 6.6, z], [s * 3.0, 8.6, z], 0.28, S2));
      pinn(a, s * 5.95, 8.2, z, 0.95);
    });
    apseWin(a, 2.9, () => whead(0.6, y, 1.5, BL));
    for (const s of [-1, 1]) for (const z of [-3.1, 0.5]) a.push(bx(0.6, 2.6, 0.6, S2, s * 6.9, y, z));
    towers((x, z) => {
      walls(a, x - TW, x + TW, z - TW, z + TW, y, Y, 0.5);
      for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(0.5, 2.6, 0.5, S2, x + u * TW, y, z + v * TW));
      for (const [u, v, r] of [
        [0, 1, 0],
        [1, 0, H],
        [-1, 0, -H],
        [0, -1, PI],
      ])
        on(a, x + u * TW, z + v * TW, r, [
          ...pwin(0.55, y + 0.3, 1.9).map((g) => g.translate(-0.5, 0, 0)),
          ...pwin(0.55, y + 0.3, 1.9).map((g) => g.translate(0.5, 0, 0)),
        ]);
    });
    a.push(bx(4.3, 2.6, 0.5, S, 0, y, TZ + 0.6));
    for (let i = 0; i < 6; i++) on(a, -1.6 + i * 0.64, TZ + 0.85, 0, pwin(0.36, y + 0.6, 1.5));
    return fin(a);
  },
  c_cathedral_6: () => {
    const a = [];
    truss(a, 0, 11.6, 0.2, 5.8, 16.6, 4.2);
    truss(a, 0, 11.6, -1.3, 3.6, 13.8, 3.4, 1);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) a.push(rod([s * AX, 5.5, -7.8 + i * 1.9], [s * NX, 7.0, -7.8 + i * 1.9], 0.13, PALE));
    return fin(a);
  },
  c_cathedral_7: () => {
    const a = [];
    roof(a, 0, 11.6, 0.2, 5.8, 16.6, 4.2, SLATE);
    roof(a, 0, 11.6, -1.3, 3.6, 13.8, 3.4, SLATE, 1);
    for (const s of [-1, 1]) {
      a.push(P(box(2.55, 0.13, 16.4), SLATE, [s * 3.95, 6.22, -0.1], [0, 0, -s * 0.62]));
      on(a, s * 6.8, -1.3, s * H, [gable(3.7, 3.5, 0.4, S)], 11.6);
      on(a, s * 7.0, -1.3, s * H, rose(0.62), 12.7);
    }
    a.push(
      P(new THREE.ConeGeometry(3.25, 3.9, 14, 1, true, H, PI), SLATE, [0, 13.45, -8.2]),
      P(new THREE.CylinderGeometry(2.7, 3.5, 1.1, 14, 1, true, H, PI), SLATE, [0, 5.9, -8.2]),
      gable(5.9, 4.3, 0.4, S).translate(0, 11.6, 8.2),
      gable(5.9, 4.3, 0.4, S).translate(0, 11.6, -8.1),
    );
    towers((x, z) => {
      walls(a, x - TW + 0.12, x + TW - 0.12, z - TW + 0.12, z + TW - 0.12, 11.6, 17.4, 0.5);
      band(a, x - TW, x + TW, z - TW, z + TW, 11.6, 0.2);
      for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(0.55, 5.8, 0.55, S2, x + u * (TW - 0.08), 11.6, z + v * (TW - 0.08)));
      for (const [u, v, r] of [
        [0, 1, 0],
        [1, 0, H],
        [-1, 0, -H],
        [0, -1, PI],
      ])
        for (const k of [-0.55, 0.55])
          on(
            a,
            x + u * (TW - 0.1),
            z + v * (TW - 0.1),
            r,
            pwin(0.62, 12.5, 4.0, DK).map((g) => g.translate(k, 0, 0)),
          );
      band(a, x - TW, x + TW, z - TW, z + TW, 17.2, 0.2, 0.24);
    });
    return fin(a);
  },
  c_cathedral_8: () => {
    const a = [];
    towers((x, z) => {
      batt(a, x - TW, x + TW, z - TW, z + TW, 17.4, TR);
      a.push(spire(1.75, 9.6, 8, SLATE).translate(x, 17.5, z));
      ball(a, x, 26.8, z, 1.5);
      for (const u of [-1, 1]) for (const v of [-1, 1]) pinn(a, x + u * TW, 17.4, z + v * TW, 1.15);
      for (let k = 0; k < 4; k++) {
        const q = k * H;
        on(a, x + Math.sin(q) * 1.25, z + Math.cos(q) * 1.25, q, [
          bx(0.62, 0.9, 0.5, TR, 0, 18.4, 0),
          gable(0.8, 0.7, 0.6, SLATE).translate(0, 19.3, 0),
          bx(0.3, 0.6, 0.1, DK, 0, 18.6, 0.24),
        ]);
      }
    });
    a.push(P(cyl(0.85, 0.95, 1.8, 8), TR, [0, 15.9, -1.3]));
    for (let k = 0; k < 8; k++) {
      const q = (k * PI) / 4;
      a.push(bx(0.16, 1.3, 0.16, S3, Math.sin(q) * 0.9, 15.3, -1.3 + Math.cos(q) * 0.9));
    }
    a.push(spire(0.98, 8.4, 8, GREEN).translate(0, 16.8, -1.3));
    ball(a, 0, 25.0, -1.3, 1.3);
    for (let i = 0; i < 15; i++) a.push(P(con(0.09, 0.42, 4), GOLD, [0, 16.1, -7.6 + i * 1.1]));
    eachBay((z, s) => {
      pinn(a, s * 2.95, 11.5, z, 0.6);
    });
    for (const s of [-1, 1]) for (const z of [-3.1, 0.5]) pinn(a, s * 6.9, 11.6, z, 1.1);
    statue(a, 0, 15.6, 8.3, 1.5, GOLD);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) statue(a, s * (1.35 + i * 0.0), 0.4 + i * 0, 11.9 + i * 0.0, 1.1);
    return fin(a);
  },
});

// ================================================================ the Great Tower. 9 x 9, 33 high
const TT = [
  [0, 3.55],
  [6, 3.25],
  [12, 3.0],
  [18, 2.8],
  [24, 2.65],
];
const tlay = (a, i, c = S) => {
  const [y, e] = TT[i],
    Y = TT[i + 1][0],
    f = TT[i + 1][1];
  void f;
  walls(a, -e, e, -e, e, y, Y, 0.7, c);
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      a.push(bx(1.1, Y - y, 1.1, S2, u * (e - 0.18), y, v * (e - 0.18)));
      for (let k = 0; k < Math.round((Y - y) / 0.8); k++)
        a.push(bx(k % 2 ? 0.62 : 0.36, 0.34, k % 2 ? 0.36 : 0.62, TR, u * (e + 0.2), y + 0.2 + k * 0.8, v * (e + 0.2)));
    }
  band(a, -e, e, -e, e, Y - 0.34, 0.22, 0.3);
};
const four = (a, e, l) => {
  for (let k = 0; k < 4; k++) {
    const q = k * H;
    on(a, Math.sin(q) * e, Math.cos(q) * e, q, l(k));
  }
};
const stair = (a, y0, y1) =>
  a.push(
    P(cyl(1.15, 1.15, y1 - y0, 12), S2, [-3.55, (y0 + y1) / 2, -2.6]),
    ...[0, 1, 2].map((k) => bx(0.16, 0.7, 0.12, DK, -4.7, y0 + 1 + k * 1.8, -2.6, H)),
  );
Object.assign(G, {
  c_tower_1: () => {
    const a = [];
    slab(a, 8.8, 8.8, 0, 0, 0.14, '#9a8f78|8');
    trench(a, -3.9, 3.9, -3.9, 3.9, 0.9, 1.3);
    a.push(P(cyl(1.5, 1.6, 1.0, 12), S3, [-3.55, 0.3, -2.6]));
    return fin(a);
  },
  c_tower_2: () => {
    const a = [];
    slab(a, 8.6, 8.6, 0, 0, 0.3);
    for (const [y, e] of [
      [0.0, 4.1],
      [0.5, 3.95],
      [1.0, 3.75],
    ])
      walls(a, -e, e, -e, e, y, y + 0.6, 0.8, S3);
    tlay(a, 0);
    stair(a, 0, 6);
    on(a, 0, 3.6, 0, portal(1.5, 2.4, 4));
    a.push(bx(3.4, 0.3, 1.6, TR, 0, 0, 4.0));
    four(a, 3.56, (k) =>
      k
        ? [...pwin(0.7, 1.9, 2.6).map((g) => g.translate(-1, 0, 0)), ...pwin(0.7, 1.9, 2.6).map((g) => g.translate(1, 0, 0))]
        : [...pwin(0.5, 2.9, 2.0).map((g) => g.translate(-2.1, 0, 0)), ...pwin(0.5, 2.9, 2.0).map((g) => g.translate(2.1, 0, 0))],
    );
    return fin(a);
  },
  c_tower_3: () => {
    const a = [];
    tlay(a, 1);
    stair(a, 6, 12);
    four(a, 3.26, () => [...pwin(0.85, 7.2, 3.4).map((g) => g.translate(-1.05, 0, 0)), ...pwin(0.85, 7.2, 3.4).map((g) => g.translate(1.05, 0, 0))]);
    return fin(a);
  },
  c_tower_4: () => {
    const a = [];
    tlay(a, 2);
    stair(a, 12, 18);
    four(a, 3.01, () => [-1.4, 0, 1.4].flatMap((x) => pwin(0.6, 13.3, 3.2).map((g) => g.translate(x, 0, 0))));
    return fin(a);
  },
  c_tower_5: () => {
    const a = [];
    tlay(a, 3);
    stair(a, 18, 21);
    a.push(P(con(1.4, 2.6, 12), GREEN, [-3.55, 22.3, -2.6]));
    four(a, 2.82, () => [
      P(cyl(1.42, 1.42, 0.18, 24), GOLD, [0, 21.2, 0], [H, 0, 0]),
      P(cyl(1.25, 1.25, 0.26, 24), '#f3ecd8|0', [0, 21.2, 0], [H, 0, 0]),
      ...Array.from({ length: 12 }, (_, i) =>
        P(box(0.07, 0.24, 0.04), '#2a2420|0', [Math.sin((i * PI) / 6) * 1.05, 21.2 + Math.cos((i * PI) / 6) * 1.05, 0.15], [0, 0, (-i * PI) / 6]),
      ),
      bx(0.09, 0.95, 0.05, '#2a2420|0', 0, 21.2, 0.16),
      bx(0.68, 0.09, 0.05, '#2a2420|0', 0.3, 21.16, 0.16),
      ...pwin(0.5, 18.4, 1.1).map((g) => g.translate(-1.2, 0, 0)),
      ...pwin(0.5, 18.4, 1.1).map((g) => g.translate(1.2, 0, 0)),
    ]);
    return fin(a);
  },
  c_tower_6: () => {
    const a = [],
      e = 2.65;
    for (let k = 0; k < 4; k++) {
      const q = k * H,
        l = [];
      for (let i = 0; i < 7; i++) l.push(bx(0.26, 0.8, 0.8, TR, -2.7 + i * 0.9, 23.6, 0.35));
      on(a, Math.sin(q) * e, Math.cos(q) * e, q, l);
    }
    a.push(bx(6.7, 0.3, 6.7, S2, 0, 24.3, 0));
    for (let k = 0; k < 8; k++) {
      const q = (k * PI) / 4 + PI / 8;
      a.push(rod([Math.sin(q) * 2.5, 24.6, Math.cos(q) * 2.5], [Math.sin(q) * 0.3, 30, Math.cos(q) * 0.3], 0.17, PALE));
    }
    a.push(P(new THREE.TorusGeometry(1.4, 0.09, 5, 16), WD, [0, 27.2, 0], [H, 0, 0]));
    return fin(a);
  },
  c_tower_7: () => {
    const a = [];
    walls(a, -3.35, 3.35, -3.35, 3.35, 24.6, 25.5, 0.35);
    batt(a, -3.2, 3.2, -3.2, 3.2, 25.5, TR);
    a.push(P(cyl(2.0, 2.1, 2.4, 8), S, [0, 25.8, 0]));
    for (let k = 0; k < 8; k++) {
      const q = (k * PI) / 4;
      on(a, Math.sin(q) * 1.95, Math.cos(q) * 1.95, q, pwin(0.75, 25.1, 1.6));
    }
    a.push(
      P(
        lathe(
          [
            [2.6, 26.8],
            [2.45, 27.05],
            [1.5, 28.6],
            [1.15, 29.2],
          ],
          8,
        ),
        GREEN,
      ),
    );
    return fin(a);
  },
  c_tower_8: () => {
    const a = [];
    for (let k = 0; k < 8; k++) {
      const q = (k * PI) / 4 + PI / 8;
      a.push(P(cyl(0.1, 0.1, 1.5, 6), TR, [Math.sin(q) * 0.95, 29.9, Math.cos(q) * 0.95]));
    }
    a.push(
      orb(0.45, '#ffb648|0', 0, 29.75, 0, 1, 8, 6),
      P(cyl(1.2, 1.2, 0.16, 8), TR, [0, 29.2, 0]),
      P(
        lathe(
          [
            [1.35, 30.6],
            [1.2, 30.75],
            [0.4, 31.9],
            [0, 32.7],
          ],
          8,
        ),
        GREEN,
      ),
    );
    ball(a, 0, 32.4, 0, 1.6);
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        a.push(P(cyl(0.62, 0.5, 1.5, 8), TR, [u * 3.25, 25.7, v * 3.25]), P(con(0.78, 1.9, 8), GREEN, [u * 3.25, 27.4, v * 3.25]));
        ball(a, u * 3.25, 28.2, v * 3.25, 0.9);
      }
    ball(a, -3.55, 23.4, -2.6, 1);
    for (const s of [-1, 1]) statue(a, s * 1.7, 0.3, 4.5, 1.6);
    return fin(a);
  },
});

// ================================================================ the Grand Arena. An oval, 20 x 17
const AN = 30,
  OX = 9.7,
  OZ = 8.2,
  oval = (q, k = 1) => [Math.sin(q) * OX * k, Math.cos(q) * OZ * k],
  face = (q) => Math.atan2(Math.sin(q) / OX, Math.cos(q) / OZ),
  GATES = new Set([0, 15]);
const round = (a, f) => {
  for (let i = 0; i < AN; i++) {
    const q = (i / AN) * 2 * PI,
      [x, z] = oval(q);
    on(a, x, z, face(q), f(i, q));
  }
};
const seats = (a, r0, r1, y0, y1, n, c = S2) => {
  const p = [];
  for (let i = 0; i < n; i++) {
    const r = r0 + ((r1 - r0) * i) / n,
      R = r0 + ((r1 - r0) * (i + 1)) / n,
      y = y0 + ((y1 - y0) * (i + 1)) / n;
    p.push([r * OX, i ? y0 + ((y1 - y0) * i) / n : y0 - 0.6], [r * OX, y], [R * OX, y]);
  }
  const g = lathe(p, 40, { oval: OZ / OX });
  a.push(P(g, c));
};
const oring = (a, k0, k1, y0, y1, c = TR) =>
  a.push(
    P(
      lathe(
        [
          [k0 * OX, y0],
          [k1 * OX, y0],
          [k1 * OX, y1],
          [k0 * OX, y1],
          [k0 * OX, y0],
        ],
        40,
        { oval: OZ / OX },
      ),
      c,
    ),
  );
const bay = (y, h, w, open = DK, k = 0) => {
  const W = 1.98;
  return [
    bx((W - w) / 2, h, 0.62, S, -(W + w) / 4, y, -0.3),
    bx((W - w) / 2, h, 0.62, S, (W + w) / 4, y, -0.3),
    P(arch(w + 0.22, h - 0.22, 0.12, 8), TR, [0, y, -0.02]),
    P(arch(w, h - 0.34, 0.16, 8), open, [0, y, -0.03]),
    bx(W + 0.03, 0.34, 0.62, S, 0, y + h - 0.32, -0.3),
    P(cyl(0.13, 0.15, h - 0.1, 7), TR, [-W / 2, y + h / 2, 0.08]),
    ...(k ? [statueL(0, y + 0.05, 0.05, 0.85)] : []).flat(),
  ];
};
function statueL(x, y, z, s) {
  const l = [];
  statue(l, x, y, z, s);
  return l;
}
Object.assign(G, {
  c_arena_1: () => {
    const a = [];
    a.push(
      P(
        lathe(
          [
            [0, 0.1],
            [OX * 1.02, 0.1],
            [OX * 1.03, -0.5],
          ],
          40,
          { oval: OZ / OX },
        ),
        '#9a8f78|8',
      ),
    );
    oring(a, 0.9, 1.01, -0.3, 0.55, S3);
    oring(a, 0.5, 0.56, -0.3, 0.45, S3);
    return fin(a);
  },
  c_arena_2: () => {
    const a = [];
    a.push(
      P(
        lathe(
          [
            [0, 0.12],
            [0.5 * OX, 0.12],
          ],
          40,
          { oval: OZ / OX },
        ),
        SAND,
      ),
    );
    oring(a, 0.48, 0.53, 0, 1.0, S);
    seats(a, 0.53, 0.72, 0.9, 1.9, 4);
    round(a, (i) => (GATES.has(i) ? [...portal(1.25, 1.75, 2, '#3a2416|1'), bx(1.98, 0.3, 0.6, S, 0, 1.6, -0.3)] : bay(0, 1.9, 1.15)));
    oring(a, 0.93, 1.03, 1.86, 2.04);
    return fin(a);
  },
  c_arena_3: () => {
    const a = [];
    seats(a, 0.72, 0.86, 1.9, 3.0, 4);
    round(a, (i) => bay(2.0, 1.75, 1.05, i % 3 === 1 ? GL : DK));
    oring(a, 0.93, 1.03, 3.7, 3.86);
    return fin(a);
  },
  c_arena_4: () => {
    const a = [];
    seats(a, 0.86, 0.95, 3.0, 3.9, 3);
    round(a, (i) => bay(3.8, 1.6, 0.95, i % 2 ? GL : DK, i % 2));
    oring(a, 0.93, 1.035, 5.32, 5.5);
    return fin(a);
  },
  c_arena_5: () => {
    const a = [];
    oring(a, 0.935, 1.0, 5.5, 6.5, S);
    round(a, (i) => [bx(0.55, 0.5, 0.2, GL, 0, 5.75, 0.0), bx(0.75, 0.7, 0.12, TR, 0, 5.65, -0.02), bx(0.2, 0.9, 0.3, TR, -0.99, 5.5, 0.08)]);
    oring(a, 0.92, 1.045, 6.45, 6.65);
    return fin(a);
  },
  c_arena_6: () => {
    const a = [];
    round(a, (i) => [P(cyl(0.07, 0.09, 2.9, 6), WD, [-0.99, 7.2, 0.16]), rod([-0.99, 8.5, 0.16], [-0.99, 7.82, -2.25], 0.05, C.rope)]);
    return fin(a);
  },
  c_arena_7: () => {
    const a = [];
    round(a, (i) => [...[-0.99, 0.0].map((x) => bx(0.36, 0.42, 0.36, TR, x, 6.6, -0.2))]);
    on(a, 0, -OZ * 0.74, 0, [
      bx(3.6, 0.3, 2.2, TR, 0, 2.6, 0),
      bx(3.6, 0.9, 0.16, '#8a2f2a|6', 0, 2.7, 1.05),
      ...[-1.6, 1.6].flatMap((x) => [P(cyl(0.12, 0.14, 2.4, 7), TR, [x, 4.0, 0.9]), P(cyl(0.12, 0.14, 2.4, 7), TR, [x, 4.0, -0.8])]),
    ]);
    roof(a, 0, 5.2, -OZ * 0.74, 2.4, 3.9, 1.1, RED, 1, 0.2);
    return fin(a);
  },
  c_arena_8: () => {
    const a = [];
    for (let i = 0; i < AN; i++) {
      if (i >= 12 && i <= 18) continue;
      const q = ((i + 0.5) / AN) * 2 * PI,
        [x, z] = oval(q, 0.985),
        f = face(q),
        W = 2.05;
      on(a, x, z, f, [
        (i % 2 ? CL2 : CL)(box(W, 0.05, 2.3), 1, [0, 8.02, -1.05], [-0.16, 0, 0]),
        (i % 2 ? CL2 : CL)(box(W, 0.28, 0.05), 1, [0, 7.72, -2.2]),
      ]);
    }
    round(a, (i) => [orb(0.13, GOLD, -0.99, 8.75, 0.16, 1, 6, 5)]);
    const K = ['#c94f3a|6', '#3f6f9a|6', '#e0b04a|6', '#5d8a4a|6', '#efe6d2|6', '#7a4a8a|6', '#c98a4a|6'];
    let n = 0;
    for (const [r, y, m] of [
      [0.575, 1.18, 34],
      [0.625, 1.43, 38],
      [0.675, 1.68, 42],
      [0.735, 1.98, 44],
      [0.775, 2.28, 46],
      [0.81, 2.56, 48],
      [0.845, 2.86, 50],
      [0.88, 3.12, 50],
    ])
      for (let i = 0; i < m; i++) {
        n = (n * 16807 + i * 7 + 13) % 2147483647;
        if (n % 10 < 3) continue;
        const q = ((i + (n % 7) * 0.05) / m) * 2 * PI,
          [x, z] = oval(q, r + 0.012);
        a.push(
          P(box(0.22, 0.42, 0.2), K[n % 7], [x, y + 0.2, z], [0, face(q), 0]),
          P(box(0.14, 0.15, 0.14), n % 5 ? '#d9a884|0' : '#8a5a3c|0', [x, y + 0.5, z], [0, face(q), 0]),
        );
      }
    for (const s of [-1, 1]) statue(a, s * 1.6, 0.0, OZ + 0.6, 1.9, GOLD);
    a.push(orb(0.2, GOLD, 0, 6.6, -OZ * 0.74 + 1.3, 1, 7, 5));
    return fin(a);
  },
});

// ================================================================ the Great Harbour. 18 x 15: quays round a basin that opens to the front, a light on the corner
const cog = (a, x, z, r, s = 1, c1 = CL, c2 = CL2) => {
  const l = [],
    hull = new THREE.Shape();
  hull.moveTo(-1.9, 0.55);
  hull.quadraticCurveTo(-1.6, -0.3, -0.9, -0.35);
  hull.lineTo(0.9, -0.35);
  hull.quadraticCurveTo(1.7, -0.25, 2.0, 0.7);
  hull.lineTo(1.8, 0.7);
  hull.lineTo(1.3, 0.42);
  hull.lineTo(-1.4, 0.42);
  hull.lineTo(-1.8, 0.75);
  const g = new THREE.ExtrudeGeometry(hull, {
    depth: 1.1,
    bevelEnabled: true,
    bevelSize: 0.12,
    bevelThickness: 0.16,
    bevelSegments: 2,
    curveSegments: 5,
  });
  g.translate(0, 0.35, -0.55);
  l.push(
    P(g, WD),
    bx(2.9, 0.08, 1.0, PALE, 0, 0.72, 0),
    bx(0.9, 0.5, 1.25, BM, -1.45, 0.95, 0),
    bx(1.0, 0.1, 1.35, PALE, -1.45, 1.43, 0),
    bx(0.5, 0.3, 0.9, BM, 1.65, 1.0, 0),
    P(cyl(0.07, 0.1, 4.4, 7), WD, [0.1, 2.7, 0]),
    rod([0.1, 4.3, -1.4], [0.1, 4.3, 1.4], 0.09, WD),
    c1(box(0.09, 1.9, 1.25), 1, [0.22, 3.35, -0.62], [0, 0, 0.1]),
    c2(box(0.09, 1.9, 1.25), 1, [0.22, 3.35, 0.62], [0, 0, 0.1]),
    P(cyl(0.24, 0.16, 0.32, 8), BM, [0.1, 4.75, 0]),
  );
  for (const k of [-1, 1]) l.push(rod([0.1, 4.5, 0], [k * 1.7, 1.0, 0.5], 0.03, C.rope), rod([0.1, 4.5, 0], [k * 1.7, 1.0, -0.5], 0.03, C.rope));
  for (let i = 0; i < 4; i++) l.push(P(cyl(0.12, 0.12, 0.3, 7), PALE, [-0.5 + i * 0.36, 0.9, ((i % 2) - 0.5) * 0.5]));
  put(a, l, x, 0.12, z, r, s);
};
const quay = (a, y, c = S2, o = 0) => {
  a.push(bx(17.6 - o, y + 0.7, 4.6, c, 0, -0.7, -5.0), bx(4.6, y + 0.7, 9.6, c, -6.5, -0.7, 2.1), bx(3.4, y + 0.7, 9.6, c, 7.1, -0.7, 2.1));
};
const light = (a, y0, y1, r0, r1, c = S) => a.push(P(cyl(r1, r0, y1 - y0, 14), c, [-6.7, (y0 + y1) / 2, 5.0]));
const store = (x0, x1, n) => Array.from({ length: n }, (_, i) => x0 + ((x1 - x0) * (i + 0.5)) / n);
Object.assign(G, {
  c_harbour_1: () => {
    const a = [];
    slab(a, 17.8, 14.8, 0, 0, 0.12, '#8f8468|8');
    a.push(bx(9.6, 0.1, 9.4, '#4a4334|8', 0.8, 0.08, 2.6));
    for (let i = 0; i < 9; i++) for (const z of [-2.6, 7.0]) a.push(P(cyl(0.13, 0.15, 1.5, 6), BM, [-3.6 + i * 1.1, 0.4, z]));
    for (let i = 0; i < 8; i++) for (const x of [-4.1, 5.3]) a.push(P(cyl(0.13, 0.15, 1.4, 6), BM, [x, 0.4, -2.2 + i * 1.2]));
    quay(a, 0.2, S3, 0.4);
    return fin(a);
  },
  c_harbour_2: () => {
    const a = [];
    slab(a, 17.8, 14.8, 0, 0, 0.02, S3);
    a.push(bx(9.7, 0.54, 10.0, WATER, 0.8, 0, 2.5));
    quay(a, 0.6);
    a.push(bx(10.2, 0.66, 0.42, S3, 0.8, 0, 7.5), bx(10.3, 0.08, 0.56, TR, 0.8, 0.62, 7.5));
    for (const [x, z, w, d] of [
      [0, -2.72, 17.6, 0.2],
      [-4.22, 2.1, 0.2, 9.6],
      [5.42, 2.1, 0.2, 9.6],
    ])
      a.push(bx(w, 0.16, d, TR, x, 0.56, z));
    light(a, 0.6, 3.4, 2.0, 1.7);
    a.push(P(cyl(2.3, 2.4, 0.5, 14), S3, [-6.7, 0.8, 5.0]));
    on(a, -6.7, 5.0, PI, [...portal(0.8, 1.5, 1).map((g) => g.translate(0, 0.6, 1.85))]);
    walls(a, -7.8, 6.4, -7.0, -3.9, 0.6, 2.6, 0.4);
    for (const x of store(-7.8, 6.4, 8))
      on(a, x, -3.9, 0, [P(arch(1.25, 1.65, 0.1, 8), TR, [0, 0.6, -0.02]), P(arch(1.02, 1.5, 0.14, 8), x < -5 ? DK : '#4a2f1e|1', [0, 0.6, -0.02])]);
    for (let i = 0; i < 6; i++) a.push(P(cyl(0.12, 0.14, 0.5, 7), IR, [-3.6 + i * 1.7, 0.85, -2.9]));
    return fin(a);
  },
  c_harbour_3: () => {
    const a = [];
    light(a, 3.4, 6.6, 1.7, 1.45);
    a.push(P(cyl(1.85, 1.75, 0.2, 14), TR, [-6.7, 3.5, 5.0]));
    walls(a, -7.8, 6.4, -7.0, -3.9, 2.6, 4.4, 0.4, '#e6dcc4|3');
    band(a, -7.8, 6.4, -7.0, -3.9, 2.55, 0.12, 0.18);
    for (const x of store(-7.8, 6.4, 8)) on(a, x, -3.9, 0, rwin(0.5, 3.0, 0.95));
    for (const q of [0, 2.2]) on(a, -6.7 + Math.sin(q) * 1.55, 5 + Math.cos(q) * 1.55, q, rwin(0.42, 4.6, 0.9));
    return fin(a);
  },
  c_harbour_4: () => {
    const a = [];
    light(a, 6.6, 9.6, 1.45, 1.22);
    a.push(P(cyl(1.6, 1.5, 0.2, 14), TR, [-6.7, 6.7, 5.0]));
    walls(a, 3.4, 6.9, -7.3, -3.7, 0.6, 6.6, 0.4);
    band(a, 3.4, 6.9, -7.3, -3.7, 4.4, 0.14, 0.18);
    for (const x of [4.3, 6.0]) {
      on(a, x, -3.7, 0, rwin(0.6, 4.9, 1.1));
      on(a, x, -3.7, 0, rwin(0.6, 2.9, 1.1));
    }
    on(a, 5.15, -3.7, 0, [P(arch(1.5, 1.9, 0.12, 8), TR, [0, 0.6, 0]), P(arch(1.2, 1.7, 0.16, 8), '#5a3020|1', [0, 0.6, 0])]);
    for (const z of [-6.3, -4.7]) on(a, 6.9, z, H, rwin(0.6, 4.9, 1.1));
    for (const q of [0, 1.8]) on(a, -6.7 + Math.sin(q) * 1.3, 5 + Math.cos(q) * 1.3, q, rwin(0.4, 7.6, 0.9));
    return fin(a);
  },
  c_harbour_5: () => {
    const a = [];
    light(a, 9.6, 11.6, 1.22, 1.12);
    a.push(P(cyl(1.62, 1.15, 0.5, 14), TR, [-6.7, 11.6, 5.0]), P(cyl(1.62, 1.62, 0.12, 14), S2, [-6.7, 11.9, 5.0]));
    walls(a, 3.4, 6.9, -7.3, -3.7, 6.6, 8.0, 0.4);
    band(a, 3.4, 6.9, -7.3, -3.7, 7.9, 0.16, 0.2);
    on(a, 5.15, -3.66, 0, rose(0.55, GL), 7.2);
    return fin(a);
  },
  c_harbour_6: () => {
    const a = [];
    truss(a, -2.2, 4.4, -5.45, 3.1, 11.0, 1.9, 1);
    truss(a, 5.15, 8.1, -5.5, 3.5, 3.6, 2.4);
    for (let k = 0; k < 8; k++) {
      const q = (k * PI) / 4;
      a.push(P(cyl(0.06, 0.06, 1.5, 5), IR, [-6.7 + Math.sin(q) * 0.9, 12.7, 5 + Math.cos(q) * 0.9]));
    }
    return fin(a);
  },
  c_harbour_7: () => {
    const a = [];
    roof(a, -2.2, 4.4, -5.45, 3.1, 11.0, 1.9, RED, 1);
    on(a, -7.75, -5.45, H, [gable(3.1, 1.9, 0.3, '#e6dcc4|3')], 4.4);
    roof(a, 5.15, 8.1, -5.5, 3.5, 3.6, 2.4, BLUE);
    a.push(gable(3.5, 2.4, 0.3, S).translate(5.15, 8.1, -3.85));
    for (let k = 0; k < 8; k++) {
      const q = (k * PI) / 4;
      a.push(P(cyl(0.06, 0.06, 1.5, 5), IR, [-6.7 + Math.sin(q) * 0.9, 12.7, 5 + Math.cos(q) * 0.9]));
    }
    a.push(
      P(
        lathe(
          [
            [1.3, 13.4],
            [1.15, 13.55],
            [0.4, 14.5],
            [0, 14.9],
          ],
          12,
        ),
        BLUE,
        [-6.7, 0, 5.0],
      ),
    );
    // the harbour crane
    a.push(
      bx(1.7, 0.2, 1.7, BM, 7.2, 0.6, 1.0),
      P(cyl(1.0, 1.15, 2.2, 8), WD, [7.2, 1.9, 1.0]),
      P(con(1.4, 1.2, 8), RED, [7.2, 3.6, 1.0]),
      rod([7.2, 2.6, 1.0], [3.6, 5.2, 1.0], 0.22, WD),
      rod([7.2, 3.4, 1.0], [4.6, 4.6, 1.0], 0.12, WD),
      rod([3.7, 5.1, 1.0], [3.7, 2.0, 1.0], 0.04, C.rope),
      bx(0.6, 0.5, 0.6, PALE, 3.7, 1.5, 1.0),
    );
    return fin(a);
  },
  c_harbour_8: () => {
    const a = [];
    a.push(orb(0.5, '#ffb648|0', -6.7, 12.6, 5.0, 1, 9, 7));
    ball(a, -6.7, 14.7, 5.0, 1.2);
    ball(a, 5.15, 10.6, -3.8, 1);
    cog(a, -1.6, 1.2, H, 1.05);
    cog(a, 2.8, 4.0, H + 0.06, 0.95, CL2, CL);
    for (const [x, z, n] of [
      [-6.6, -1.6, 3],
      [-6.9, 1.0, 2],
      [2.0, -3.2, 2],
      [7.6, 4.2, 3],
    ])
      for (let i = 0; i < n; i++)
        (a.push(bx(0.55, 0.5, 0.55, i % 2 ? WD : PALE, x + i * 0.62, 0.62, z, i * 0.3)),
          i === 1 && a.push(bx(0.5, 0.45, 0.5, PALE, x + 0.3, 1.12, z, 0.2)));
    for (let i = 0; i < 7; i++)
      a.push(
        P(
          lathe(
            [
              [0.16, 0],
              [0.22, 0.16],
              [0.22, 0.32],
              [0.16, 0.5],
              [0, 0.5],
            ],
            8,
          ),
          WD,
          [-5.0 + (i % 4) * 0.45, 0.62, -3.2 + (i > 3 ? 0.45 : 0)],
        ),
      );
    statue(a, 7.6, 0.6, 6.3, 2.0, GOLD);
    for (let i = 0; i < 5; i++) a.push(P(orbG(0.2), '#d9c9a0|6', [6.4 + (i % 3) * 0.4, 0.75, -1.4 + (i > 2 ? 0.4 : 0)]));
    return fin(a);
  },
});
function orbG(r) {
  return new THREE.SphereGeometry(r, 7, 5);
}

// ================================================================ the Great Library. 15 x 13: a hall with a porch of columns, a dome over the reading room
const LX = 6.6,
  LZ = 5.2,
  DZ = -0.6,
  side = (a, y0, l) => {
    for (const x of [-5.1, -3.4]) for (const s of [-1, 1]) on(a, s * x, LZ - 1, 0, l(), y0);
    for (const x of [-5.1, -3.4, -1.7, 0, 1.7, 3.4, 5.1]) on(a, x, -LZ, PI, l(), y0);
    for (const z of [-3.9, -2.2, -0.5, 1.2, 2.9]) for (const s of [-1, 1]) on(a, s * LX, z, s * H, l(), y0);
  };
const drum = (a, y0, y1, r, c = S) => {
  a.push(
    P(new THREE.CylinderGeometry(r, r, y1 - y0, 24, 1, true), c, [0, (y0 + y1) / 2, DZ]),
    P(new THREE.CylinderGeometry(r - 0.4, r - 0.4, y1 - y0, 24, 1, true).scale(-1, 1, 1), S3, [0, (y0 + y1) / 2, DZ]),
    P(new THREE.RingGeometry(r - 0.4, r, 24).rotateX(-H), TR, [0, y1, DZ]),
  );
};
Object.assign(G, {
  c_library_1: () => {
    const a = [];
    slab(a, 14.6, 12.6, 0, 0, 0.14, '#9a8f78|8');
    trench(a, -LX, LX, -LZ, LZ - 1, 0.7);
    trench(a, -3, 3, LZ - 1, LZ + 0.9, 0.5);
    a.push(P(cyl(3.9, 3.9, 0.9, 24), S3, [0, 0.25, DZ]));
    return fin(a);
  },
  c_library_2: () => {
    const a = [];
    slab(a, 14.4, 12.0, 0, -0.2, 0.35);
    for (let i = 0; i < 4; i++) a.push(bx(7.0 - i * 0.35, 0.15 * (i + 1), 1.9 - i * 0.32, TR, 0, 0.0, LZ + 0.75 - i * 0.12));
    walls(a, -LX, LX, -LZ, LZ - 1, 0.3, 3.3);
    band(a, -LX, LX, -LZ, LZ - 1, 0.7, 0.14, 0.24);
    band(a, -LX, LX, -LZ, LZ - 1, 3.12, 0.14, 0.2);
    side(a, 0, () => rwin(0.85, 1.2, 1.6));
    on(a, 0, LZ - 1, 0, [P(arch(1.9, 2.7, 0.14, 10), TR, [0, 0.35, 0]), P(arch(1.5, 2.45, 0.2, 10), '#5a3020|1', [0, 0.35, 0])]);
    for (const s of [-1, 1]) on(a, s * 1.9, LZ - 1, 0, rwin(0.6, 1.2, 1.5));
    for (const u of [-1, 1]) for (const v of [-LZ, LZ - 1]) a.push(bx(1.2, 3.0, 1.2, S2, u * LX, 0.3, v));
    for (let i = 0; i < 6; i++) col(a, -3 + i * 1.2, 0.6, LZ + 0.7, 2.7, 0.21);
    return fin(a);
  },
  c_library_3: () => {
    const a = [];
    walls(a, -LX, LX, -LZ, LZ - 1, 3.3, 6.3);
    band(a, -LX, LX, -LZ, LZ - 1, 6.1, 0.2, 0.26);
    side(a, 3.3, () => rwin(0.85, 0.5, 1.95));
    for (const x of [-1.8, 0, 1.8]) on(a, x, LZ - 1, 0, rwin(0.9, 3.9, 1.9));
    for (const u of [-1, 1]) for (const v of [-LZ, LZ - 1]) a.push(bx(1.1, 3.0, 1.1, S2, u * LX, 3.3, v));
    a.push(bx(6.9, 0.42, 2.0, TR, 0, 3.3, LZ + 0.15));
    for (const s of [-1, 0, 1]) void s;
    drum(a, 0.4, 6.3, 3.6, S2);
    return fin(a);
  },
  c_library_4: () => {
    const a = [];
    drum(a, 6.3, 8.4, 3.6);
    a.push(P(cyl(3.95, 3.95, 0.24, 24), TR, [0, 6.6, DZ]));
    for (let k = 0; k < 12; k++) {
      const q = (k / 12) * 2 * PI;
      a.push(P(cyl(0.16, 0.18, 2.0, 7), TR, [Math.sin(q) * 3.7, 7.6, DZ + Math.cos(q) * 3.7]));
    }
    for (let i = 0; i < 12; i++) for (const z of [-LZ, LZ - 1]) a.push(bx(0.16, 0.55, 0.16, TR, -6 + i * 1.09, 6.35, z));
    for (const z of [-LZ, LZ - 1]) a.push(bx(12.6, 0.14, 0.3, TR, 0, 6.88, z));
    for (const x of [-LX, LX]) {
      a.push(bx(0.3, 0.14, 8.6, TR, x, 6.88, -0.5));
      for (let i = 0; i < 8; i++) a.push(bx(0.16, 0.55, 0.16, TR, x, 6.35, -4.3 + i * 1.09));
    }
    a.push(gable(7.0, 1.5, 1.6, S).translate(0, 3.72, LZ + 0.2));
    return fin(a);
  },
  c_library_5: () => {
    const a = [];
    drum(a, 8.4, 10.4, 3.6);
    for (let k = 0; k < 12; k++) {
      const q = ((k + 0.5) / 12) * 2 * PI;
      on(a, Math.sin(q) * 3.6, DZ + Math.cos(q) * 3.6, q, rwin(0.8, 7.7, 2.1));
      const p = (k / 12) * 2 * PI;
      a.push(P(cyl(0.16, 0.16, 1.5, 7), TR, [Math.sin(p) * 3.7, 9.3, DZ + Math.cos(p) * 3.7]));
    }
    a.push(P(cyl(4.0, 3.8, 0.34, 24), TR, [0, 10.3, DZ]));
    return fin(a);
  },
  c_library_6: () => {
    const a = [];
    for (let k = 0; k < 12; k++) {
      const q = (k / 12) * 2 * PI,
        p = (t) => [Math.sin(q) * 3.6 * Math.cos(t), 10.4 + 4.1 * Math.sin(t), DZ + Math.cos(q) * 3.6 * Math.cos(t)];
      for (const [t, u] of [
        [0, 0.42],
        [0.42, 0.85],
        [0.85, 1.3],
      ])
        a.push(rod(p(t), p(u), 0.15, PALE));
    }
    for (const t of [0.42, 0.85])
      a.push(P(new THREE.TorusGeometry(3.6 * Math.cos(t), 0.08, 5, 24), WD, [0, 10.4 + 4.1 * Math.sin(t), DZ], [H, 0, 0]));
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) a.push(rod([s * LX, 6.4, -4.8 + i * 1.2], [s * 3.4, 7.4, -4.8 + i * 1.2], 0.13, WD));
    return fin(a);
  },
  c_library_7: () => {
    const a = [];
    a.push(
      P(
        lathe(
          [[3.75, 10.35], [3.7, 10.6], ...[0.2, 0.4, 0.6, 0.8, 1.0, 1.2].map((t) => [3.65 * Math.cos(t), 10.5 + 4.1 * Math.sin(t)]), [0.8, 14.6]],
          24,
        ),
        GREEN,
        [0, 0, DZ],
      ),
    );
    for (let k = 0; k < 12; k++) {
      const q = (k / 12) * 2 * PI,
        p = (t) => [Math.sin(q) * 3.7 * Math.cos(t), 10.5 + 4.15 * Math.sin(t), DZ + Math.cos(q) * 3.7 * Math.cos(t)];
      for (const [t, u] of [
        [0.05, 0.45],
        [0.45, 0.85],
        [0.85, 1.28],
      ])
        a.push(rod(p(t), p(u), 0.11, '#88b3a0|5'));
    }
    a.push(bx(12.2, 0.2, 8.2, '#5c7488|5', 0, 6.3, -0.5));
    a.push(P(cyl(3.9, 4.4, 0.6, 24), SLATE, [0, 6.55, DZ]));
    roof(a, 0, 3.78, LZ + 0.2, 7.2, 1.9, 1.55, SLATE, 0, 0.12);
    on(
      a,
      0,
      LZ + 1.02,
      0,
      [
        P(cyl(0.45, 0.45, 0.1, 14), GOLD, [0, 0, 0], [H, 0, 0]),
        bx(0.5, 0.34, 0.12, '#f3ecd8|0', 0, -0.15, 0.03),
        bx(0.05, 0.36, 0.14, '#7a4a2c|0', 0, -0.16, 0.03),
      ],
      4.35,
    );
    return fin(a);
  },
  c_library_8: () => {
    const a = [];
    a.push(P(cyl(0.75, 0.8, 0.3, 10), TR, [0, 14.6, DZ]), P(cyl(0.45, 0.45, 1.1, 8), GL, [0, 15.2, DZ]));
    for (let k = 0; k < 8; k++) {
      const q = (k * PI) / 4;
      a.push(P(cyl(0.06, 0.06, 1.1, 5), TR, [Math.sin(q) * 0.62, 15.2, DZ + Math.cos(q) * 0.62]));
    }
    a.push(
      P(
        lathe(
          [
            [0.85, 15.7],
            [0.7, 15.85],
            [0.4, 16.4],
            [0, 16.6],
          ],
          10,
        ),
        GREEN,
        [0, 0, DZ],
      ),
    );
    ball(a, 0, 16.4, DZ, 1.3);
    for (const u of [-1, 1])
      for (const v of [-LZ, LZ - 1]) {
        a.push(
          P(cyl(0.75, 0.8, 1.5, 10), S, [u * LX, 7.1, v]),
          P(
            lathe(
              [
                [0.95, 7.8],
                [0.85, 8.0],
                [0.6, 8.6],
                [0.2, 9.0],
                [0, 9.05],
              ],
              10,
            ),
            GREEN,
            [u * LX, 0, v],
          ),
        );
        ball(a, u * LX, 8.9, v, 0.8);
      }
    for (let i = 0; i < 6; i++) statue(a, -3 + i * 1.2, i === 2 || i === 3 ? 5.0 : 4.2, LZ + 1.0, 0.0001);
    statue(a, 0, 5.3, LZ + 1.0, 1.0, GOLD);
    for (const s of [-1, 1]) {
      statue(a, s * 4.4, 0.0, LZ + 0.7, 2.0);
      a.push(bx(2.0, 0.24, 1.1, S3, s * 6.0, 0, LZ + 0.4), bx(1.8, 0.2, 0.9, TURF, s * 6.0, 0.16, LZ + 0.4));
      for (const k of [-0.5, 0.5]) a.push(P(con(0.32, 1.6, 8), '#3f5f30|7', [s * 6.0 + k, 1.1, LZ + 0.4]));
    }
    return fin(a);
  },
});

// ================================================================ the Royal Palace. 22 x 15: a long house, two wings and a court with a gate, round towers at the corners
const PX = 9.0,
  ZB = -6.4,
  ZM = -1.6,
  ZF = 5.6,
  WX = 4.6,
  CORN = [
    [-PX, ZB],
    [PX, ZB],
    [-PX, ZF],
    [PX, ZF],
  ];
const shell = (a, y0, y1, c = S) => {
  walls(a, -PX, PX, ZB, ZM, y0, y1, 0.45, c);
  for (const s of [-1, 1]) walls(a, s > 0 ? WX + 0.2 : -PX, s > 0 ? PX : -WX - 0.2, ZM - 0.4, ZF, y0, y1, 0.45, c);
};
const pwins = (a, y, f) => {
  for (let i = 0; i < 11; i++) on(a, -7.4 + i * 1.48, ZB, PI, f(), y);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) on(a, s * (1.05 + i * 0.0 + (i > 1 ? 0 : 0) + i * 0.95), ZM, 0, i < 4 ? f() : [], y);
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      on(a, s * PX, -4.4 + i * 2.6, s * H, f(), y);
      on(a, s * (WX + 0.2), -0.3 + i * 1.45, -s * H, f(), y);
    }
  for (const s of [-1, 1]) for (const x of [6.0, 7.5]) on(a, s * x, ZF, 0, f(), y);
};
const round4 = (a, y0, y1, r, c = S) => {
  for (const [x, z] of CORN) a.push(P(cyl(r, r, y1 - y0, 14), c, [x, (y0 + y1) / 2, z]));
};
Object.assign(G, {
  c_palace_1: () => {
    const a = [];
    slab(a, 21.4, 14.6, 0, -0.1, 0.14, '#9a8f78|8');
    trench(a, -PX, PX, ZB, ZM, 0.7);
    for (const s of [-1, 1]) trench(a, s > 0 ? WX : -PX, s > 0 ? PX : -WX, ZM, ZF, 0.7);
    for (const [x, z] of CORN) a.push(P(cyl(1.8, 1.9, 1.1, 14), S3, [x, 0.3, z]));
    return fin(a);
  },
  c_palace_2: () => {
    const a = [];
    slab(a, 21.6, 14.8, 0, -0.1, 0.22);
    a.push(bx(9.0, 0.06, 7.4, '#cdbf9f|4', 0, 0.22, 2.2));
    shell(a, 0.2, 2.9);
    for (const s of [-1, 1]) band(a, s > 0 ? WX + 0.2 : -PX, s > 0 ? PX : -WX - 0.2, ZM - 0.4, ZF, 2.75, 0.12, 0.2);
    band(a, -PX, PX, ZB, ZM, 2.75, 0.12, 0.2);
    pwins(a, 0, () => rwin(0.62, 1.0, 1.4));
    round4(a, 0.2, 2.9, 1.55);
    for (const [x, z] of CORN) a.push(P(cyl(1.6, 1.95, 0.8, 14), S3, [x, 0.5, z]), P(cyl(1.68, 1.68, 0.2, 14), TR, [x, 2.85, z]));
    on(a, 0, ZM + 0.3, 0, [
      bx(3.2, 2.7, 0.7, S, 0, 0.2, -0.3),
      P(arch(1.9, 2.5, 0.14, 10), TR, [0, 0.2, 0.05]),
      P(arch(1.5, 2.25, 0.2, 10), '#6a2f24|1', [0, 0.2, 0.05]),
    ]);
    walls(a, -WX, WX, ZF - 0.5, ZF, 0.2, 1.9, 0.25);
    return fin(a);
  },
  c_palace_3: () => {
    const a = [];
    shell(a, 2.9, 5.4);
    for (const s of [-1, 1]) band(a, s > 0 ? WX + 0.2 : -PX, s > 0 ? PX : -WX - 0.2, ZM - 0.4, ZF, 5.2, 0.18, 0.24);
    band(a, -PX, PX, ZB, ZM, 5.2, 0.18, 0.24);
    pwins(a, 2.9, () => rwin(0.62, 0.45, 1.6));
    round4(a, 2.9, 5.4, 1.5);
    for (const [x, z] of CORN)
      for (const q of [0.3, -0.9, 1.6]) {
        const d = Math.atan2(x, z) + q;
        on(a, x + Math.sin(d) * 1.48, z + Math.cos(d) * 1.48, d, rwin(0.4, 3.5, 1.2));
      }
    on(a, 0, ZM + 0.3, 0, [
      bx(3.2, 2.5, 0.7, S, 0, 2.9, -0.3),
      ...rwin(0.8, 3.4, 1.6).map((g) => g.translate(-0.7, 0, 0.05)),
      ...rwin(0.8, 3.4, 1.6).map((g) => g.translate(0.7, 0, 0.05)),
      bx(3.0, 0.14, 1.0, TR, 0, 2.95, 0.4),
    ]);
    a.push(bx(2.6, 3.4, 1.4, S, 0, 0.2, ZF));
    on(a, 0, ZF + 0.72, 0, [P(arch(1.7, 2.6, 0.12, 10), TR, [0, 0.2, 0]), P(arch(1.35, 2.4, 0.18, 10), DK, [0, 0.2, 0])]);
    a.push(bx(3.0, 0.2, 1.8, TR, 0, 3.5, ZF));
    return fin(a);
  },
  c_palace_4: () => {
    const a = [];
    walls(a, -2.6, 2.6, ZB - 0.2, ZM + 0.5, 5.4, 8.0, 0.45);
    band(a, -2.6, 2.6, ZB - 0.2, ZM + 0.5, 7.8, 0.18, 0.24);
    for (const s of [0, PI]) for (const x of [-1.7, 0, 1.7]) on(a, x, s ? ZB - 0.2 : ZM + 0.5, s, rwin(0.8, 5.8, 1.7));
    round4(a, 5.4, 8.0, 1.45);
    for (const [x, z] of CORN) {
      a.push(P(cyl(1.6, 1.6, 0.2, 14), TR, [x, 5.5, z]));
      for (const q of [0.3, -0.9, 1.6]) {
        const d = Math.atan2(x, z) + q;
        on(a, x + Math.sin(d) * 1.43, z + Math.cos(d) * 1.43, d, rwin(0.4, 6.1, 1.2));
      }
    }
    return fin(a);
  },
  c_palace_5: () => {
    const a = [];
    round4(a, 8.0, 9.4, 1.45);
    for (const [x, z] of CORN) {
      a.push(P(cyl(1.75, 1.45, 0.4, 14), TR, [x, 9.4, z]));
      for (let k = 0; k < 7; k++) {
        const q = (k / 7) * 2 * PI;
        on(a, x + Math.sin(q) * 1.43, z + Math.cos(q) * 1.43, q, [bx(0.32, 0.6, 0.1, GL, 0, 8.4, 0)]);
      }
    }
    walls(a, -2.6, 2.6, ZB - 0.2, ZM + 0.5, 8.0, 8.9, 0.4);
    band(a, -2.6, 2.6, ZB - 0.2, ZM + 0.5, 8.8, 0.24, 0.24);
    return fin(a);
  },
  c_palace_6: () => {
    const a = [];
    truss(a, 0, 5.4, (ZB + ZM) / 2, 4.6, 17.4, 2.8, 1);
    for (const s of [-1, 1]) truss(a, s * 6.9, 5.4, 2.3, 4.0, 6.6, 2.6);
    truss(a, 0, 9.0, -3.8, 4.8, 5.0, 3.0);
    for (const [x, z] of CORN)
      for (let k = 0; k < 6; k++) {
        const q = (k / 6) * 2 * PI;
        a.push(rod([x + Math.sin(q) * 1.6, 9.6, z + Math.cos(q) * 1.6], [x, 13.0, z], 0.11, PALE));
      }
    return fin(a);
  },
  c_palace_7: () => {
    const a = [];
    roof(a, 0, 5.4, (ZB + ZM) / 2, 4.8, 18.2, 2.8, BLUE, 1);
    for (const s of [-1, 1]) {
      roof(a, s * 6.9, 5.4, 2.0, 4.2, 7.4, 2.6, BLUE);
      on(a, s * 6.9, ZF - 0.1, 0, [gable(4.2, 2.7, 0.3, S)], 5.4);
      on(a, s * 6.9, ZF + 0.1, 0, rwin(0.7, 5.8, 1.3));
      for (let i = 0; i < 3; i++)
        on(a, s * (WX + 0.75), 0.2 + i * 1.8, -s * H, [
          bx(0.7, 0.8, 0.9, S, 0, 5.9, -0.3),
          gable(0.95, 0.6, 1.1, BLUE).translate(0, 6.7, -0.3),
          bx(0.36, 0.5, 0.1, GL, 0, 6.05, 0.15),
        ]);
    }
    for (const z of [0, PI])
      for (const x of [-7.2, -5.6, -4.0, 4.0, 5.6, 7.2])
        if (z || Math.abs(x) < 4.5)
          on(a, x, z ? ZB + 0.55 : ZM - 0.55, z, [
            bx(0.7, 0.8, 0.9, S, 0, 5.9, -0.3),
            gable(0.95, 0.6, 1.1, BLUE).translate(0, 6.7, -0.3),
            bx(0.36, 0.5, 0.1, GL, 0, 6.05, 0.15),
          ]);
    a.push(
      P(new THREE.CylinderGeometry(1.0, 3.75, 3.6, 4, 1), BLUE, [0, 10.8, -3.85], [0, PI / 4, 0], [1, 1, 1.02]),
      bx(1.5, 0.2, 1.5, TR, 0, 12.55, -3.85),
    );
    for (const [x, z] of CORN)
      a.push(
        P(
          lathe(
            [
              [1.95, 9.45],
              [1.8, 9.65],
              [0.95, 11.5],
              [0.3, 13.2],
              [0, 14.0],
            ],
            14,
          ),
          BLUE,
          [x, 0, z],
        ),
      );
    for (const x of [-8, -3.4, 3.4, 8]) a.push(bx(0.5, 2.6, 0.5, RUST, x, 6.4, ZB + 1.3), bx(0.62, 0.16, 0.62, TR, x, 9.0, ZB + 1.3));
    return fin(a);
  },
  c_palace_8: () => {
    const a = [];
    for (const [x, z] of CORN) ball(a, x, 13.7, z, 1.2);
    for (const u of [-1, 1]) for (const v of [-1, 1]) pinn(a, u * 2.6, 8.9, -3.85 + v * 2.65, 0.9);
    for (let i = 0; i < 9; i++) a.push(P(con(0.1, 0.5, 4), GOLD, [-0.6 + i * 0.15, 12.95, -3.85]));
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) a.push(P(con(0.07, 0.32, 4), GOLD, [s * (2.9 + i * 0.5), 8.45, (ZB + ZM) / 2]));
    a.push(
      P(
        lathe(
          [
            [1.35, 0.22],
            [1.35, 0.62],
            [1.2, 0.62],
            [1.2, 0.5],
            [0, 0.5],
          ],
          16,
        ),
        TR,
        [0, 0, 2.0],
      ),
      P(cyl(1.18, 1.18, 0.05, 16), WATER, [0, 0.55, 2.0]),
      P(cyl(0.12, 0.16, 1.0, 8), TR, [0, 1.0, 2.0]),
      P(
        lathe(
          [
            [0.1, 1.4],
            [0.62, 1.6],
            [0.6, 1.7],
            [0, 1.66],
          ],
          12,
        ),
        TR,
        [0, 0, 2.0],
      ),
    );
    statue(a, 0, 1.6, 2.0, 1.1, GOLD);
    for (const u of [-1, 1])
      for (const z of [0.4, 3.7]) {
        a.push(bx(1.7, 0.26, 1.5, S3, u * 2.9, 0.2, z), bx(1.5, 0.24, 1.3, TURF, u * 2.9, 0.28, z));
        for (const k of [-0.5, 0.5]) a.push(P(con(0.24, 1.2, 7), '#3f5f30|7', [u * 2.9 + k, 1.05, z]));
        for (let i = 0; i < 6; i++)
          a.push(
            P(new THREE.OctahedronGeometry(0.1), ['#d8553a|0', '#e8c04a|0', '#efe6da|0'][i % 3], [
              u * 2.9 - 0.5 + i * 0.2,
              0.58,
              z + ((i % 2) - 0.5) * 0.8,
            ]),
          );
      }
    batt(a, -1.2, 1.2, ZF - 0.6, ZF + 0.6, 3.7, TR);
    for (const s of [-1, 1]) {
      statue(a, s * 1.9, 0.0, ZF + 1.0, 1.8, GOLD);
      for (let i = 0; i < 6; i++) a.push(P(con(0.08, 0.4, 4), IR, [s * (1.6 + i * 0.5), 2.1, ZF - 0.25]));
    }
    on(
      a,
      0,
      ZM + 0.72,
      0,
      [
        P(cyl(0.62, 0.62, 0.08, 18), GOLD, [0, 0, 0], [H, 0, 0]),
        CL(cyl(0.52, 0.52, 0.12, 18), 1, [0, 0, 0], [H, 0, 0]),
        P(cyl(0.2, 0.26, 0.14, 8), GOLD, [0, -0.05, 0.1], [H * 0.0, 0, 0]),
        ...[-0.18, 0, 0.18].map((u) => P(con(0.07, 0.26, 4), GOLD, [u, 0.14, 0.1])),
      ],
      7.0,
    );
    return fin(a);
  },
});

// ================================================================ what stands round a work under way
const pole = (x, y0, y1, z) => rod([x, y0, z], [x, y1, z], 0.12, PALE);
Object.assign(G, {
  // one bay of scaffold, 2.4 wide, 2 high, against a wall behind it (-z)
  c_wscaf: () => {
    const a = [];
    for (const x of [-1.2, 0, 1.2]) {
      a.push(pole(x, 0, 2.05, 0.95), pole(x, 0, 2.05, 0.2));
      a.push(rod([x, 1.9, -0.15], [x, 1.9, 1.05], 0.09, WD));
    }
    for (const z of [0.2, 0.95]) a.push(rod([-1.25, 1.9, z], [1.25, 1.9, z], 0.09, WD));
    a.push(rod([-1.25, 1.0, 0.97], [1.25, 1.0, 0.97], 0.07, WD), rod([-1.15, 0.05, 0.99], [1.15, 1.85, 0.99], 0.07, WD));
    for (let i = 0; i < 3; i++) a.push(bx(2.5, 0.06, 0.28, i % 2 ? PALE : '#b98a55|1', 0, 1.95, 0.28 + i * 0.3));
    return fin(a);
  },
  c_wscaf_plain: () =>
    fin([
      bx(2.5, 0.08, 0.9, PALE, 0, 1.95, 0.55),
      bx(0.14, 2, 0.14, PALE, -1.2, 0, 0.95),
      bx(0.14, 2, 0.14, PALE, 1.2, 0, 0.95),
      rod([-1.15, 0.05, 0.97], [1.15, 1.85, 0.97], 0.12, WD),
    ]),
  c_wladder: () => {
    const a = [rod([-0.2, 0, 0.7], [-0.2, 2.1, 0.1], 0.07, WD), rod([0.2, 0, 0.7], [0.2, 2.1, 0.1], 0.07, WD)];
    for (let i = 0; i < 7; i++) a.push(rod([-0.2, 0.2 + i * 0.28, 0.64 - i * 0.08], [0.2, 0.2 + i * 0.28, 0.64 - i * 0.08], 0.05, PALE));
    return fin(a);
  },
  // the treadwheel crane: two men walk in the wheel, the arm looks to +z
  c_wcrane: () => {
    const a = [];
    for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(rod([u * 1.0, 0, v * 1.0], [u * 0.55, 3.2, v * 0.55], 0.18, BM));
    a.push(
      bx(2.3, 0.16, 2.3, WD, 0, -0.02, 0),
      bx(1.5, 0.2, 1.5, WD, 0, 3.1, 0),
      bx(0.26, 3.4, 0.26, BM, 0, 3.2, 0),
      rod([0, 3.9, -1.4], [0, 7.6, 4.4], 0.24, WD),
      rod([0, 6.4, 0], [0, 7.2, 3.8], 0.1, BM),
      rod([0, 6.5, 0], [0, 4.0, -1.4], 0.1, BM),
    );
    for (const x of [-0.45, 0.45]) {
      a.push(P(new THREE.TorusGeometry(1.25, 0.08, 5, 18), PALE, [x, 4.6, -1.0], [0, H, 0]));
      for (let i = 0; i < 4; i++) a.push(P(box(0.07, 2.45, 0.09), WD, [x, 4.6, -1.0], [(i * PI) / 4, 0, 0]));
    }
    for (let i = 0; i < 16; i++) {
      const q = (i / 16) * 2 * PI;
      a.push(P(box(0.95, 0.05, 0.22), PALE, [0, 4.6 + Math.sin(q) * 1.25, -1.0 + Math.cos(q) * 1.25], [-q, 0, 0]));
    }
    a.push(
      rod([0, 7.5, 4.25], [0, 3.4, 4.25], 0.04, C.rope),
      bx(0.9, 0.55, 0.6, S, 0, 2.85, 4.25),
      rod([-0.45, 3.4, 4.25], [0, 3.9, 4.25], 0.03, C.rope),
      rod([0.45, 3.4, 4.25], [0, 3.9, 4.25], 0.03, C.rope),
    );
    return fin(a);
  },
  c_wblocks: () => {
    const a = [];
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4 - j; i++)
        for (let k = 0; k < 2; k++)
          a.push(
            bx(0.62, 0.4, 0.44, (i + j + k) % 3 ? S : S2, (i - 1.5 + j * 0.5) * 0.68, j * 0.42, (k - 0.5) * 0.52, (((i * 3 + k) % 3) - 1) * 0.05),
          );
    return fin(a);
  },
  c_wtimber: () => {
    const a = [];
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5 - j; i++)
        a.push(P(cyl(0.14, 0.15, 3.2, 7), j % 2 ? PALE : '#8a6238|12', [(i - 2 + j * 0.5) * 0.3, 0.14 + j * 0.25, 0], [H, 0, 0]));
    return fin(a);
  },
  c_wlodge: () => {
    const a = [];
    for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(0.14, v > 0 ? 1.7 : 1.3, 0.14, BM, u * 1.4, 0, v * 0.8));
    a.push(
      P(box(3.2, 0.1, 2.1), '#b59355|2', [0, 1.62, 0], [-0.22, 0, 0]),
      bx(2.0, 0.55, 0.7, WD, 0, 0, -0.3),
      bx(0.6, 0.4, 0.5, S, -0.4, 0.55, -0.3),
      orb(0.18, GOLD, 0.5, 0.7, -0.3, 0.6, 6, 4),
      P(cyl(0.5, 0.55, 0.25, 10), '#8a8272|8', [1.9, 0.1, 0.6]),
      P(cyl(0.4, 0.4, 0.08, 10), '#ddd6c6|0', [1.9, 0.24, 0.6]),
    );
    return fin(a);
  },
  c_wpeg: () => fin([P(cyl(0.05, 0.05, 0.8, 5), PALE, [0, 0.35, 0]), bx(0.24, 0.16, 0.03, '#c8432f|6', 0.13, 0.58, 0)]),
  c_wrope: () => fin([bx(1, 0.025, 0.025, '#e8dcb8|6', 0, 0.62, 0)]),
});
// how high the walls stand at each step, how high the finished work is, and where the scaffolds go: [x, z, turn, bays, steps back at height]
const INFO = {
  cathedral: {
    tops: [0, 0, 0.7, 3.2, 6, 9, 11.6, 13, 18],
    full: 30,
    w: 6.9,
    sides: [
      [-6.95, -1.3, -H, 1, 0, 12],
      [6.95, -1.3, H, 1, 0, 12],
      [-5.0, 4.2, -H, 3, 0, 5.6],
      [5.0, 4.2, H, 3, 0, 5.6],
      [-5, -6, -H, 2, 0, 5.6],
      [5, -6, H, 2, 0, 5.6],
      [-4.05, 11.35, 0, 1, 0, 18],
      [4.05, 11.35, 0, 1, 0, 18],
      [-2.95, 4.2, -H, 3, 6, 12],
      [2.95, 4.2, H, 3, 6, 12],
      [-6.0, 9.4, -H, 1, 0, 18],
      [6.0, 9.4, H, 1, 0, 18],
    ],
    crane: [
      [0, -5.4, 11.8, 0.6],
      [-9.2, 3.2, 0, 1.9],
    ],
  },
  tower: {
    tops: [0, 0, 0.9, 6, 12, 18, 24, 27, 30],
    full: 33,
    sides: [
      [0, 3.6, 0, 2, 0, 24],
      [3.6, 0, H, 2, 0, 24],
      [0, -3.6, PI, 2, 0, 24],
      [-3.6, 1.2, -H, 1, 0, 24],
    ],
    crane: [[0, 0, 'top', 0.7]],
  },
  arena: { tops: [0, 0, 0.5, 2, 3.8, 5.5, 6.6, 8.4, 6.8], full: 8.8, ring: 1, crane: [[0, 0, 0, 0.5]] },
  harbour: {
    tops: [0, 0, 0.6, 2.6, 4.4, 6.6, 8, 10, 9],
    full: 15.4,
    sides: [
      [-2.2, -3.85, 0, 4, 0.6, 4.6],
      [5.15, -3.6, 0, 1, 0.6, 8.2],
      [-6.7, 6.9, 0, 1, 0.6, 12],
      [-4.75, 5.0, H, 1, 0.6, 12],
    ],
    crane: [[1.2, -5.4, 2.6, 0.0]],
  },
  library: {
    tops: [0, 0, 0.7, 3.3, 6.3, 8.4, 10.4, 13, 14.6],
    full: 17.4,
    sides: [
      [-4.3, 4.25, 0, 2, 0, 6.4],
      [4.3, 4.25, 0, 2, 0, 6.4],
      [0, -5.25, PI, 5, 0, 6.4],
      [-6.65, -0.6, -H, 3, 0, 6.4],
      [6.65, -0.6, H, 3, 0, 6.4],
      [0, 3.05, 0, 2, 6.4, 10.6],
      [-3.65, -0.6, -H, 1, 6.4, 10.6],
      [3.65, -0.6, H, 1, 6.4, 10.6],
    ],
    crane: [[-6.6, -7.6, 0, 2.4]],
  },
  palace: {
    tops: [0, 0, 0.7, 2.9, 5.4, 8, 9.4, 12, 12.6],
    full: 15,
    sides: [
      [0, -6.6, PI, 6, 0, 5.4],
      [-9.1, -0.5, -H, 3, 0, 5.4],
      [9.1, -0.5, H, 3, 0, 5.4],
      [-6.9, 5.75, 0, 1, 0, 5.6],
      [6.9, 5.75, 0, 1, 0, 5.6],
      [0, -1.15, 0, 2, 0, 9],
      [-9, 7.2, 0, 1, 0, 9.6],
      [9, 7.2, 0, 1, 0, 9.6],
    ],
    crane: [[0, 2.4, 0, 3.1]],
  },
};
Object.assign(INFO, GREAT14, GREAT57); // the works of the later ages
const info = (q) => INFO[q.part && 'ship_' + q.part] || INFO[q.sub]; // a yard of the colony ship builds the part it says
export const wonder_kind = (k) => Object.hasOwn(INFO, k || '');
export const wonder_top = (q) => {
  const I = info(q),
    lv = q.level || 1;
  return lv >= 9 ? I.full : Math.max(1.6, I.tops[lv] + (lv > 2 ? 3 : 0));
};
const BONE = new Set(['tower', 'arena']); // here the timber step carries what comes after it
// what stands there. lv 1 pegs, 2 footings, 3..6 walls, 7 timbers, 8 roof, 9 finished
export function wonder_look(q, at, h) {
  const k = q.sub,
    I = info(q),
    lv = Math.max(1, Math.min(9, q.level || 1)),
    n = 'c_' + k + '_',
    O = { top: wonder_top(q) };
  if (q.dead) return 0;
  if (I.parts && (lv > 1 || !q.id)) return later_look(q, at, h, I, q.id ? lv : 9, O);
  if (!q.id && lv < 9) {
    for (let i = 2; i <= 8; i++) if (i !== 6 || BONE.has(k)) at(n + i, 0, 0, 0, 0, 1, 1, 1, O);
    return 1;
  } // the ghost shows what it will be
  if (lv === 1) {
    const w = q.w / 2 - 0.3,
      d = q.d / 2 - 0.3;
    for (const [x, z] of [
      [-w, -d],
      [w, -d],
      [-w, d],
      [w, d],
      [0, -d],
      [0, d],
      [-w, 0],
      [w, 0],
    ])
      at('c_wpeg', x, 0, z, 0, 1.3, 1.3, 1.3);
    for (const z of [-d, d]) at('c_wrope', 0, 0.18, z, 0, 2 * w, 1, 1);
    for (const x of [-w, w]) at('c_wrope', x, 0.18, 0, H, 2 * d, 1, 1);
    at('c_wblocks', w - 1.6, 0, -d + 1, 0.2);
    at('c_wtimber', -w + 1.2, 0, -d + 2, 0.1);
    at('c_wlodge', -w * 0.3, 0, d * 0.3, 0.3);
    return 1;
  }
  if (lv === 2) at(n + 1, 0, 0, 0, 0, 1, 1, 1, O);
  else for (let i = 2; i <= Math.min(lv === 9 ? 8 : lv - 1, 8); i++) if (i !== 6 || lv === 7 || BONE.has(k)) at(n + i, 0, 0, 0, 0, 1, 1, 1, O);
  if (lv < 9) scaffold(q, at, h, I, lv);
  else finish(k, h);
  return 1;
}
function scaffold_sides(at, I, top) {
  const S0 = Math.max(0, top - 4.2);
  for (const [x, z, r, n, y0, y1] of I.sides) {
    const T = Math.min(top, y1);
    if (T <= y0 + 0.2) continue;
    let lo = Math.max(y0, y0 + Math.floor((S0 - y0) / 2) * 2);
    for (let y = lo; y < T - 0.2; y += 2)
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * 2.4;
        at('c_wscaf', x + Math.cos(r) * u, y, z - Math.sin(r) * u, r);
        if (i === 0 && y > lo)
          at('c_wladder', x + Math.cos(r) * (u + 0.6) + Math.sin(r) * 0.5, y - 2 + 0.05, z - Math.sin(r) * (u + 0.6) + Math.cos(r) * 0.5, r);
      }
  }
}
// the works and projects of the later ages: view/ages/great_1_4.js says what stands at which stage
function later_look(q, at, h, I, lv, O) {
  for (const n of shapes_at(I.id || q.sub, I, lv)) at(n, 0, 0, 0, 0, 1, 1, 1, O);
  if (!q.id) return 1;
  if (lv < 9) {
    if (lv > 2) scaffold_sides(at, I, I.tops[lv]);
    for (const [x, z, y, r, k = 'c_wcrane', s = 0.95, a = 2, e = 8] of I.crane) if (lv >= a && lv <= e) at(k, x, y === 'top' ? I.tops[lv] : y, z, r, s, s, s);
    const w = q.w / 2,
      d = q.d / 2;
    for (const [k, x, z, r] of I.yard || [
      ['c_wblocks', w - 0.6, d - 0.5, 0.3],
      ['c_wblocks', 0.8 - w, d - 0.2, -0.2],
      ['c_wtimber', 0.5 - w, 1.4 - d, 0.05],
      ['c_wlodge', w - 1.4, 0.8 - d, -0.4],
    ])
      at(k, x, 0.1, z, r, 0.9, 0.9, 0.9);
    if (lv > 2) h.lamp(w - 1.4, 1.3, 1 - d, 0.9);
  } else for (const [y, x, z, p, s] of I.flags || []) h.flag(y, x, z, p ?? 1.4, s ?? 1.3);
  // lamps(s) and smoke(s) speak for every stage, lamps() and smoke() only for the finished work
  if (I.lamps && (lv > 8 || I.lamps.length)) for (const [x, y, z, s] of I.lamps(lv)) h.lamp(x, y, z, s ?? 1.2);
  if (I.smoke && (lv > 8 || I.smoke.length)) for (const p of I.smoke(lv)) h.smoke.push(p);
  return 1;
}
function scaffold(q, at, h, I, lv) {
  const top = lv < 3 ? 0.8 : I.tops[lv];
  if (lv > 2) {
    if (I.ring) {
      for (let i = 0; i < 20; i++) {
        if (i % 10 === 0) continue;
        const a = ((i + 0.5) / 20) * 2 * PI,
          [x, z] = oval(a, 1.0);
        for (let y = Math.max(0, Math.floor((top - 4) / 2) * 2); y < top - 0.3; y += 2) at('c_wscaf', x, y, z, face(a), 1.05, 1, 1);
      }
    } else
      scaffold_sides(at, I, top);
  }
  for (const [x, z, y, r] of I.crane) {
    if (lv > 8 && y !== 0) continue;
    const Y = y === 'top' ? (lv < 3 ? 0.3 : I.tops[Math.min(lv, 6)]) : typeof y === 'number' && y > 3 ? (lv < 6 ? -1 : y) : y;
    if (Y < 0) continue;
    at('c_wcrane', x, Y, z, r, 0.95, 0.95, 0.95);
  }
  const w = q.w / 2,
    d = q.d / 2;
  if (!I.ring) {
    at('c_wblocks', w - 0.6, 0, d - 0.5, 0.3);
    at('c_wblocks', -w + 0.8, 0, d - 0.2, -0.2, 0.9, 0.9, 0.9);
    at('c_wtimber', -w + 0.5, 0, -d + 1.4, 0.05);
    if (q.sub !== 'harbour') at('c_wlodge', w - 1.4, 0, -d + 0.8, -0.4);
  } else {
    at('c_wblocks', 3, 0.1, 1.6, 0.4);
    at('c_wtimber', -3, 0.1, 1, 0.9);
    at('c_wblocks', -w + 0.6, 0, d - 0.6, 0.4);
    at('c_wlodge', w - 1.2, 0, d - 1.0, -0.5);
  }
  if (lv > 2) {
    h.lamp(w - 1.4, 1.3, -d + 1, 0.9);
    h.lamp(-w * 0.5, Math.max(1.4, top - 1.2), d * 0.7, 0.8);
  }
}
// flags, cloths and lights of the finished work: light by day costs nothing
function finish(k, h) {
  const L = (...l) => {
      for (const [x, y, z, s] of l) h.lamp(x, y, z, s ?? 1.2);
    },
    F = (...l) => {
      for (const [y, x, z, p, s] of l) h.flag(y, x, z, p ?? 1.4, s ?? 1.3);
    };
  if (k === 'cathedral') {
    L([-1.7, 2.2, 11.9, 1.6], [1.7, 2.2, 11.9, 1.6], [-6.2, 2.6, 11.6], [6.2, 2.6, 11.6], [7.4, 2.4, -1.3], [-7.4, 2.4, -1.3], [0, 3.0, -11.8]);
    F([11.7, -6.9, -3.1, 1.6], [11.7, 6.9, 0.5, 1.6]);
    h.cloth(-1.95, 6.6, 10.98, 0.8, 2.6);
    h.cloth(1.95, 6.6, 10.98, 0.8, 2.6);
  }
  if (k === 'tower') {
    L([-1.3, 2.4, 4.2, 1.6], [1.3, 2.4, 4.2, 1.6], [0, 29.8, 0, 4.5], [3.3, 26, 3.3, 1.4], [-3.3, 26, -3.3, 1.4]);
    F([33.2, 0, 0, 1.6, 1.9]);
    h.cloth(-1.9, 11.4, 3.5, 1.0, 4.2);
    h.cloth(1.9, 11.4, 3.5, 1.0, 4.2);
  }
  if (k === 'arena') {
    L(
      [-1.4, 2.0, 8.6, 1.6],
      [1.4, 2.0, 8.6, 1.6],
      [-4.6, 1.9, -2.5, 1.4],
      [4.6, 1.9, -2.5, 1.4],
      [-4.6, 1.9, 2.5, 1.4],
      [4.6, 1.9, 2.5, 1.4],
      [0, 3.6, -5.3, 1.6],
    );
    F(
      ...[2, 5, 8, 11, 19, 22, 25, 28].map((i) => {
        const [x, z] = oval((i / AN) * 2 * PI, 1.0);
        return [8.8, x, z, 1.0, 1.2];
      }),
    );
    h.cloth(-1.7, 5.2, 8.36, 0.8, 2.6);
    h.cloth(1.7, 5.2, 8.36, 0.8, 2.6);
  }
  if (k === 'harbour') {
    L([-6.7, 12.7, 5, 5], [-2.2, 2.4, -3.5, 1.3], [2.0, 2.4, -3.5, 1.3], [5.1, 2.8, -3.4, 1.4], [7.4, 2.0, 6.4, 1.2], [-4.8, 2.0, 1, 1.2]);
    F([10.9, 5.15, -7.1, 1.4, 1.4], [6.2, -7.6, -5.45, 1.2]);
    h.cloth(3.75, 6.2, -3.5, 0.7, 2.4);
    h.cloth(6.55, 6.2, -3.5, 0.7, 2.4);
  }
  if (k === 'library') {
    L([-3.4, 1.6, 6.4, 1.4], [3.4, 1.6, 6.4, 1.4], [0, 15.2, -0.6, 2.6], [0, 2.4, 4.6, 1.4], [-7, 2.0, -2, 1], [7, 2.0, -2, 1]);
    F([8.9, -6.6, -5.2, 1.2], [8.9, 6.6, -5.2, 1.2]);
    h.cloth(-2.6, 5.9, 4.4, 0.7, 2.2);
    h.cloth(2.6, 5.9, 4.4, 0.7, 2.2);
  }
  if (k === 'palace') {
    L([-1.6, 2.4, 6.6, 1.6], [1.6, 2.4, 6.6, 1.6], [-1.4, 2.6, -0.8, 1.5], [1.4, 2.6, -0.8, 1.5], [0, 2.2, 2.0, 1.2], [-4.2, 2, 3.4], [4.2, 2, 3.4]);
    F([12.6, 0, -3.85, 2.2, 1.7], [14.4, -9, 5.6, 1.2], [14.4, 9, 5.6, 1.2], [3.9, -1.2, 5.6, 1.2, 1], [3.9, 1.2, 5.6, 1.2, 1]);
    h.cloth(-1.95, 7.6, -0.95, 0.8, 2.8);
    h.cloth(1.95, 7.6, -0.95, 0.8, 2.8);
    for (const s of [-1, 1]) h.cloth(s * 6.9, 5.0, 5.75, 0.8, 2.6);
  }
}

// how far from the middle of a place its people must know the ground, so that they find the way to its great work
export const wonder_reach = (w, pl) => {
  let r = 0;
  for (const q of w.pieces.values())
    if (INFO[q.sub] && q.place === pl.id && !q.dead)
      r = Math.max(r, Math.max(Math.abs(q.p.x - pl.p.x), Math.abs(q.p.y - pl.p.y)) + Math.max(q.w, q.d) / 2 + 4);
  return r;
};
// where people stand: hands at work while it grows, and those who came to look when it is finished. The scribes too. people.js asks.
export function wonder_spots(q, add, L, pair) {
  const f = q.angle || 0,
    w = q.w / 2,
    d = q.d / 2;
  if (q.sub === 'scriptorium') {
    pair(L(q, 0.9, d + 0.9), f, { sub: 'talk', w: 2 });
    add(L(q, -1.2, d + 0.7), { pose: 4, face: f + PI, sub: 'door', w: 1 });
    return false;
  }
  if (!INFO[q.sub]) return false;
  if (q.level < 9) {
    const n = q.level < 3 ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const s = [0, 1, 0, 2, 0, 3, 0][i],
        u = (((i * 37) % 10) / 10 - 0.4) * 1.5,
        [x, z, r] = s === 0 ? [u * w, d + 0.9, PI] : s === 1 ? [w + 0.9, u * d, -H] : s === 2 ? [-w - 0.9, u * d, H] : [u * w, -d - 0.9, 0];
      add(L(q, x, z), { pose: 2, item: i % 3 ? 2 : 3, give: i % 2 ? 7 : 0, face: f + r, sub: 'dig', w: 7 });
    }
    pair(L(q, -w * 0.4, d + 2.2), f, { sub: 'talk', w: 1.5 });
    return true;
  }
  for (const [u, v] of [
    [-0.5, 1.8],
    [0.5, 2.1],
    [0, 3.2],
  ])
    pair(L(q, u * w, d + v), f + u, { sub: 'talk', w: 2.4 });
  for (const u of [-0.3, 0.15, 0.7]) add(L(q, u * w, d + 2.6), { pose: 0, face: f + PI, sub: 'walk', w: 1.6 });
  return true;
}
