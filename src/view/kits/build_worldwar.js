// Buildings of the age of world wars: concrete, steel, brick and camouflage. Same shape and tools as build_gunpowder.js (read its top).
import {
  PI,
  H,
  IRON,
  STEEL,
  DARK,
  GOLD,
  EARTH,
  GRASS,
  COAL,
  WOOD,
  LAMP,
  CANVAS,
  GLASS,
  arc,
  win,
  panes,
  door,
  row,
  band,
  roof,
  parapet,
  top,
  dome,
  gableTop,
  lot,
  awning,
  banner,
  flag,
  portico,
  clock,
  crate,
  sack,
  heap,
  wheel,
  lampPost,
  fence,
  tree,
  block,
  kitOf,
  street,
} from './build_gunpowder.js';
import { stack, saw, vault, mast, rails } from './build_industrial.js';
export const KIT = {};
const F = 1.02,
  CON = '#96938a|3',
  CON2 = '#7d7b73|3',
  PALE = '#a29d90|3',
  TAR = '#5a5852|3',
  ASPH = '#55544f|3',
  ZINC = '#89938f|9|0.6',
  OLIVE = '#5c6142|9',
  OLIVE2 = '#6b6a48|1',
  BAG = '#7c7152|6',
  RED = '#a8362a|0',
  WHITE = '#d9d5c8|0';
const camo = ['#5f6546', '#7a6e4c', '#474d38'];
const wallOf = (S) => ({ desert: S.plaster, mountain: S.plaster, empire: PALE, coast: S.plaster, north: S.brick })[S.id] || S.brick;
const pave = (b, x, z, w, d, m = '#7f7b72|3') => b.box(x, 0, z, w, 0.04, d, m, { f: 'fblrt' });
const wide = (b, S, x, y, w, h, cols, o = {}) => win(b, S, x, y, w, h, { a: 0, cols, e: 0.035, ...o });
// strips of paper on the glass, against bombs
const tape = (b, x, y, w, h) => {
  if (b.far || b.eco) return;
  for (const s of [-1, 1]) {
    const q = [
      [x - (w / 2) * s, y, 0.034],
      [x - (w / 2) * s + 0.05 * s, y, 0.034],
      [x + (w / 2) * s, y + h, 0.034],
      [x + (w / 2) * s - 0.05 * s, y + h, 0.034],
    ];
    b.poly(s > 0 ? q : q.reverse(), WHITE);
  }
};
// a row of sandbags along a line of [x, z], n high
export function bags(b, pts, n = 3, o = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, c] = [pts[i], pts[i + 1]],
      l = Math.hypot(c[0] - a[0], c[1] - a[1]),
      ry = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
    b.at((a[0] + c[0]) / 2, o.y || 0, (a[1] + c[1]) / 2, ry, () => {
      if (b.far) return b.box(0, 0, 0, l, n * 0.13, 0.26, BAG);
      const w = 0.36 * (1 + b.eco * 0.4),
        m = Math.max(1, Math.round(l / w));
      for (let j = 0; j < n; j++)
        for (let k = 0; k < m; k++) {
          const x = ((k + (j % 2 ? 0.5 : 0) + 0.5) / m - 0.5) * l;
          if (x > l / 2) continue;
          b.box(x, j * 0.13, 0, (l / m) * 0.97, 0.14, 0.27, BAG, { in: 0.012, f: j === n - 1 ? 'fblrt' : 'fb' });
        }
    });
  }
}
// camouflage net over four poles
const net = (b, x, y, z, w, d) =>
  b.at(x, y, z, 0, () => {
    const n = b.far ? 1 : 3,
      P = (i, j) => [
        (i / n - 0.5) * w,
        0.2 * Math.sin((i / n) * PI) * Math.sin((j / n) * PI) - ((i % n === 0 || j % n === 0) && n > 1 ? 0.1 : 0),
        (j / n - 0.5) * d,
      ];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const q = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)],
          m = camo[(i * 2 + j) % 3] + '|7';
        b.poly(q, m);
        b.poly(q.reverse(), m);
      }
    if (!b.far)
      for (const s of [-1, 1]) for (const t of [-1, 1]) b.bar([(s * w) / 2, -y, (t * d) / 2], [(s * w) / 2, -0.08, (t * d) / 2], 0.05, WOOD);
  });
const searchlight = (b, x, y, z, a = 0.5) => {
  b.cyl(x, y, z, 0.18, 0.14, 0.2, 7, OLIVE);
  b.part('light', 'turret', [x, y + 0.42, z], 'y', (p) =>
    p.at(
      0,
      0,
      0,
      a,
      () => {
        p.lathe(
          0,
          -0.16,
          0,
          [
            [0.14, 0],
            [0.24, 0.08],
            [0.24, 0.34],
            [0, 0.34],
          ],
          8,
          OLIVE,
          { flat: false },
        );
        p.lathe(
          0,
          0.185,
          0,
          [
            [0.2, 0],
            [0, 0.005],
          ],
          8,
          LAMP,
          { flat: true },
        );
      },
      0.9,
    ),
  );
  b.light(x, y + 0.6, z, 1.2);
};
const lorry = (b, x, z, ry = 0, m = OLIVE) =>
  b.at(x, 0, z, ry, () => {
    b.box(0, 0.22, -0.28, 0.6, 0.12, 1.1, IRON);
    b.box(0, 0.34, -0.32, 0.62, 0.5, 1, CANVAS, { in: 0.06 });
    b.box(0, 0.22, 0.42, 0.58, 0.52, 0.4, m, { in: 0.03 });
    b.box(0, 0.22, 0.78, 0.46, 0.28, 0.36, m);
    b.at(0, 0, 0.625, 0, () => panes(b, [-0.24, 0.5, 0], [0.24, 0.5, 0], [0.22, 0.7, 0], [-0.22, 0.7, 0], 1, 1));
    for (const s of [-1, 1]) for (const q of [-0.6, 0.6]) wheel(b, s * 0.3, 0.16, q, 0.17, 0.09, '#2a2826|0', { ry: H, sp: 0 });
  });
const drum = (b, x, z, m = OLIVE, y = 0) => b.cyl(x, y, z, 0.12, 0.12, 0.34, 7, m);
const pylon = (b, x, z, h) => {
  mast(b, x, 0, z, 0.34, 0.1, h, 3, STEEL, 0.05);
  for (const y of [h * 0.78, h * 0.95]) b.bar([x - 0.6, y, z], [x + 0.6, y, z], 0.06, STEEL);
};
const name = (b, x, y, w, m = '#e6d9ae|0', z = 0.03) => {
  if (b.far) return;
  const n = Math.max(3, Math.round(w / 0.2));
  for (let i = 0; i < n; i++) if (n < 7 || i !== n >> 1) b.plate(x + ((i + 0.5) / n - 0.5) * w, y, (w / n) * 0.6, 0.17, m, z);
};
// ---------------------------------------------------------------- street houses
const house1 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [{ h: 1.12, m: [CON, PALE, S.id === 'north' ? S.timber : S.plaster][k % 3] }],
    form: S.form === 'flat' ? 'flat' : 'gable',
    pitch: Math.min(0.75, Math.max(0.42, S.pitch * 0.7)),
    rm: S.form === 'flat' ? undefined : k % 2 ? ZINC : undefined,
    chim: 0,
    crenel: 0,
    front: (b, W, side) => {
      const f = side === 'right' || k % 2 ? 1 : -1;
      door(b, S, f * 0.2, 0.42, 0.8, { a: 0, m: S.shut, hood: 1 });
      wide(b, S, -f * 0.85, 0.42, 0.74, 0.44, 2);
      wide(b, S, f * 1.02, 0.42, 0.5, 0.44, 1);
      if (k % 3 === 1) tape(b, -f * 0.85, 0.42, 0.74, 0.44);
      if (!b.far) for (const x of [-1.45, -0.42, 0.62, 1.45]) b.plate(x, 0.16, 0.05, 0.95, CON2, 0.015);
      if (side === 'front') {
        b.cyl(-f * 0.4, 1.3, -0.9, 0.06, 0.06, 0.75, 6, IRON);
        b.puff(-f * 0.4, 2.1, -0.9, 0.35);
        b.box(f * 1.0, 0, 0.32, 0.8, 0.12, 0.34, '#5d7a3e|7', { in: 0.03 });
      }
    },
  });
const house2 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.05, m: wallOf(S) },
      { h: 0.96, m: k % 2 ? S.plaster : wallOf(S) },
    ],
    form: S.form === 'flat' ? 'flat' : 'hip',
    pitch: Math.max(0.5, S.pitch * 0.75),
    crenel: 0,
    pots: 2,
    cd: 0.6,
    front: (b, W, side) => {
      const f = side === 'right' || k % 2 ? 1 : -1;
      door(b, S, f * 1.0, 0.44, 0.82, { a: 1, m: S.shut, hood: 1 });
      wide(b, S, -f * 0.42, 0.34, 1.25, 0.52, 3);
      wide(b, S, -f * 0.72, 1.33, 0.86, 0.48, 2);
      wide(b, S, f * 0.72, 1.33, 0.6, 0.48, 2);
      if (k % 3 === 2) tape(b, -f * 0.42, 0.34, 1.25, 0.52);
      band(b, W, 1.02, S.trim, 0.06, 0.04);
    },
  });
// round bay with tiles and a gable
const house3 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.12, m: wallOf(S) },
      { h: 1.0, m: S.plaster },
    ],
    form: S.form === 'flat' ? 'flat' : 'hip',
    pitch: Math.max(0.62, S.pitch * 0.85),
    crenel: 0,
    pots: 3,
    cd: 0.6,
    front: (b, W, side) => {
      const f = side === 'right' ? 1 : -1,
        X = f * 0.58;
      b.lathe(
        X,
        0,
        -0.18,
        [
          [0.74, 0],
          [0.74, 2.12],
        ],
        b.far ? 6 : 10,
        S.trim,
        { a0: -H * 0.86, a1: H * 0.86, flat: false },
      );
      const n = 5;
      if (!b.far)
        for (const y of [0.36, 1.36])
          for (let i = 0; i < n; i++) {
            const a = ((i + 0.5) / n - 0.5) * 2.5;
            b.at(X + Math.sin(a) * 0.745, y, -0.18 + Math.cos(a) * 0.745, a, () =>
              panes(b, [-0.15, 0, 0], [0.15, 0, 0], [0.15, 0.5, 0], [-0.15, 0.5, 0], 1, 1),
            );
          }
      b.lathe(
        X,
        0.94,
        -0.18,
        [
          [0.77, 0],
          [0.77, 0.32],
        ],
        b.far ? 5 : 10,
        S.roof,
        { a0: -H * 0.85, a1: H * 0.85, flat: false },
      );
      if (S.form !== 'flat') {
        b.at(X, 0, 0, 0, () => {
          gableTop(b, S, 1.7, 2.12, 0.75, S.plaster, { form: S.id === 'plains' || S.id === 'inventors' ? S.gable : 'frame', z: 0.5, n: 3 });
          const fz = S.id === 'plains' || S.id === 'inventors' ? 0.46 : 0.62,
            c = b.chunk(S.roof);
          for (const s of [-1, 1]) {
            const q = [
              [s * 0.95, 2.04, fz],
              [s * 0.95, 2.04, -1.35],
              [0, 2.95, -1.35],
              [0, 2.95, fz],
            ];
            b.face(c, s > 0 ? q : q.reverse());
          }
          b.poly(
            [
              [-0.85, 2.12, 0],
              [0.85, 2.12, 0],
              [0.85, 2.12, 0.5],
              [-0.85, 2.12, 0.5],
            ],
            S.trim,
          );
        });
      } else
        b.lathe(
          X,
          2.12,
          -0.18,
          [
            [0.8, 0],
            [0.8, 0.12],
            [0, 0.13],
          ],
          10,
          S.trim,
          { a0: -H * 0.9, a1: H * 0.9, flat: false },
        );
      door(b, S, -f * 0.85, 0.5, 0.86, { a: 1, m: S.shut, steps: 1, lamp: 1 });
      wide(b, S, -f * 0.85, 1.4, 0.7, 0.48, 2);
    },
  });
// flats: long windows, white bands, round balconies
const house4 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.15, m: CON2 },
      { h: 0.98, m: k % 2 ? wallOf(S) : S.plaster },
      { h: 0.98, m: k % 2 ? wallOf(S) : S.plaster },
      { h: 0.98, m: k % 2 ? wallOf(S) : S.plaster },
    ],
    roof: 'flat',
    par: 0.3,
    crenel: S.id === 'desert' ? 1 : 0,
    chim: 0,
    front: (b, W, side) => {
      const f = side === 'right' || k % 2 ? 1 : -1;
      door(b, S, f * 1.02, 0.5, 0.9, { a: 0, m: '#3f4a4a|9', lamp: 1 });
      b.box(f * 1.02, 1.0, 0.24, 0.8, 0.07, 0.48, S.trim, { f: 'flrtu' });
      wide(b, S, -f * 0.4, 0.28, 1.7, 0.66, 4);
      for (let i = 0; i < 3; i++) {
        const y = 1.15 + i * 0.98;
        band(b, W, y - 0.04, S.trim, 0.1, 0.07);
        wide(b, S, f * 0.98, y + 0.28, 0.62, 0.5, 2, { sill: 0 });
        wide(b, S, -f * 0.45, y + 0.2, 1.3, 0.58, 3, { sill: 0 });
        const c = b.far ? 4 : 7;
        b.lathe(
          -f * 0.45,
          y - 0.04,
          0,
          [
            [0.7, 0],
            [0.7, 0.34],
            [0.64, 0.34],
          ],
          c,
          S.trim,
          { a0: -H, a1: H, flat: false },
        );
        if (b.far) continue;
        b.lathe(
          -f * 0.45,
          y + 0.04,
          0,
          [
            [0.66, 0],
            [0, 0.002],
          ],
          c,
          CON,
          { a0: -H, a1: H, flat: false },
        );
      }
      if (side === 'front' && kind !== 'corner') {
        b.box(f * 0.35, 1.15, 0.05, 0.12, 3.35, 0.1, S.trim, { f: 'flrt' });
      }
      if (k % 3 === 0 && !b.far && side === 'front')
        b.at(0, 4.4, -1.2, 0, () => {
          b.cyl(0.6, 0, 0, 0.36, 0.36, 0.5, 8, '#6d5a47|1');
          b.lathe(
            0.6,
            0.5,
            0,
            [
              [0.42, 0],
              [0, 0.28],
            ],
            8,
            ZINC,
            { flat: true },
          );
        });
    },
  });
// a rich apartment house with fins, gold and a stepped top
const house5 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.3, m: '#4b4a48|4|1.5' },
      { h: 1, m: S.id === 'plains' || S.id === 'inventors' ? S.brick : PALE },
      { h: 1, m: S.id === 'plains' || S.id === 'inventors' ? S.brick : PALE },
      { h: 1, m: S.id === 'plains' || S.id === 'inventors' ? S.brick : PALE },
    ],
    roof: 'flat',
    par: 0.32,
    chim: 0,
    crenel: 0,
    front: (b, W, side) => {
      b.poly(
        [
          [-0.62, 0, 0.03],
          [0.62, 0, 0.03],
          [0.62, 1.05, 0.03],
          [0.4, 1.05, 0.03],
          [0.4, 1.18, 0.03],
          [-0.4, 1.18, 0.03],
          [-0.4, 1.05, 0.03],
          [-0.62, 1.05, 0.03],
        ],
        GOLD,
      );
      door(b, S, 0, 0.8, 0.96, { a: 0, m: '#2f2b28|9', lamp: 0, t: '#2f2b28|9' });
      b.box(0, 1.18, 0.3, 1.5, 0.09, 0.6, '#2f2b28|9', { f: 'flrtu' });
      b.light(0, 1, 0.4, 0.8);
      for (const x of [-1.05, 1.05]) wide(b, S, x, 0.3, 0.62, 0.72, 2, { t: GOLD });
      for (let i = 0; i < 3; i++)
        for (const x of [-1.02, 0, 1.02]) {
          wide(b, S, x, 1.3 + i + 0.22, 0.5, 0.56, 2, { sill: 0 });
          if (!b.far && i) b.plate(x, 1.3 + i - 0.12, 0.5, 0.24, S.c1.replace('|6', '|0'), 0.02);
        }
      for (const x of [-1.42, -0.51, 0.51, 1.42]) {
        const t = Math.abs(x) < 1 ? 4.85 : 4.4;
        b.box(x, 1.3, 0.07, 0.17, t - 1.3, 0.14, S.trim, { f: 'flrt' });
        if (!b.far) b.box(x, t, 0.05, 0.1, 0.16, 0.1, GOLD);
      }
      b.box(0, 4.3, -0.02, 0.9, 0.42, 0.14, S.trim, { f: 'flrtb' });
      if (!b.far) {
        for (let i = 0; i < 5; i++) {
          const a = (i - 2) * 0.42;
          b.bar([0, 4.36, 0.06], [Math.sin(a) * 0.34, 4.36 + Math.cos(a) * 0.32, 0.06], 0.035, GOLD);
        }
      }
      if (side === 'front')
        b.at(0, 4.3, -1.5, 0, () => {
          b.box(0, 0, 0, kind === 'corner' ? 1.6 : 1.9, 0.8, 1.5, S.trim, { f: 'fblrt' });
          b.at(0, 0, 0.75, 0, () => wide(b, S, 0, 0.18, 1.2, 0.46, 3));
        });
    },
  });
// ---------------------------------------------------------------- lines of defence
const JW = [
  { x: -2, z: 0, ry: 0 },
  { x: 2, z: 0, ry: 0 },
];
const T1 = [
    [1.75, 0],
    [1.15, 0.5],
    [0.95, 0.56],
  ],
  T2 = [
    [-0.62, 0.5],
    [-0.95, 0.44],
    [-1.55, 0],
  ];
const trench = (b, path, o = {}) => {
  b.sweep(path, [...T1, [0.62, 0.52], [0.52, 0.02]], [GRASS, EARTH, EARTH, WOOD], { end: EARTH });
  b.sweep(
    path,
    [
      [0.52, 0.02],
      [-0.52, 0.02],
    ],
    '#7a6448|1',
    { caps: 0 },
  );
  b.sweep(path, [[-0.52, 0.02], ...T2], [WOOD, EARTH, GRASS], { end: EARTH });
  const off = (d) =>
    path.map((p, i) => {
      const a = path[Math.max(0, i - 1)],
        c = path[Math.min(path.length - 1, i + 1)],
        u = (p0, p1) => {
          const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
          return [(p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l];
        },
        s = u(a, p),
        t = u(p, c),
        A = i ? s : t,
        B = i < path.length - 1 ? t : s,
        n = [-A[1] - B[1], A[0] + B[0]],
        k = 1 + A[0] * B[0] + A[1] * B[1];
      return [p[0] + (n[0] / k) * d, p[1] + (n[1] / k) * d];
    });
  bags(b, off(0.72), o.n || 2, { y: 0.5 });
  if (o.back !== 0) bags(b, off(-0.72), 1, { y: 0.46 });
};
const wall = (b, S, path, o = {}) =>
  b.sweep(
    path,
    [
      [0.85, -0.3],
      [0.6, 1.15],
      [0.6, 2.2],
      [0.5, 2.3],
      [-0.5, 2.3],
      [-0.55, 1.4],
      [-1.05, 1.4],
      [-1.05, 0],
    ],
    [CON, CON, CON2, CON2, CON, CON2, CON],
    { end: CON2, ...o },
  );
const slit = (b, x, y, w = 0.9) => {
  b.box(x, y - 0.1, 0.02, w + 0.24, 0.44, 0.1, CON2, { f: 'flrtu' });
  b.plate(x, y, w, 0.2, DARK, 0.08);
};
const camoSpots = (b, l) => {
  if (!b.far)
    l.forEach(([x, y, w, h, z], i) =>
      b.poly(
        [
          [x - w / 2, y + h * 0.3, z],
          [x - w * 0.2, y, z],
          [x + w * 0.3, y + h * 0.1, z],
          [x + w / 2, y + h * 0.55, z],
          [x + w * 0.15, y + h, z],
          [x - w * 0.35, y + h * 0.8, z],
        ],
        camo[i % 3] + '|3',
      ),
    );
};
const wire = (b, x0, x1, z = 0) => {
  const l = x1 - x0,
    n = b.far ? 0 : Math.round(l * 2.2),
    S = '#6d6a62|9';
  for (const [y, q] of [
    [0.22, 0.3],
    [0.5, 0],
    [0.22, -0.3],
    [0.72, 0],
  ])
    b.bar([x0, y, z + q], [x1, y, z + q], 0.025, S);
  for (let i = 0; i < n * 5; i++) {
    const P = (j) => {
      const a = (j / 5) * 2 * PI;
      return [x0 + (j / (n * 5)) * l, 0.36 + Math.sin(a) * 0.3, z + Math.cos(a) * 0.32];
    };
    b.bar(P(i), P(i + 1), 0.028, S);
  }
};
const stakes = (b, xs, z = 0) => {
  for (const x of xs) {
    for (const s of [-1, 1]) b.bar([x - 0.12 * s, 0, z - 0.36 * s], [x + 0.1 * s, 0.86, z + 0.3 * s], 0.06, '#5d4a35|1');
  }
};
const flak = (b, x, y, z, k = 1) => {
  b.lathe(
    x,
    y,
    z,
    [
      [0.5 * k, 0],
      [0.42 * k, 0.1 * k],
      [0.2 * k, 0.45 * k],
    ],
    8,
    OLIVE,
    { flat: false },
  );
  b.part('gun', 'turret', [x, y + 0.45 * k, z], 'y', (p) => {
    for (const s of [-1, 1]) {
      p.box(s * 0.2 * k, 0, 0, 0.09 * k, 0.4 * k, 0.5 * k, OLIVE);
    }
    p.at(
      0,
      0.3 * k,
      0,
      0,
      () => {
        p.lathe(
          0,
          -0.5 * k,
          0,
          [
            [0.13 * k, 0],
            [0.13 * k, 0.6 * k],
            [0.075 * k, 0.75 * k],
            [0.05 * k, 2.1 * k],
            [0.08 * k, 2.12 * k],
            [0.08 * k, 2.3 * k],
            [0, 2.3 * k],
          ],
          7,
          '#4a4f44|9',
          { flat: false },
        );
      },
      0.72,
    );
    p.poly(
      [
        [-0.45 * k, 0, 0.3 * k],
        [0.45 * k, 0, 0.3 * k],
        [0.45 * k, 0.6 * k, 0.2 * k],
        [-0.45 * k, 0.6 * k, 0.2 * k],
      ],
      OLIVE,
    );
  });
};

// the war years are greyer: the same region colours, with dust on them
const dust = (m, k = 0.86, g = 0.3) => {
  const [h, ...t] = m.split('|'),
    n = parseInt(h.slice(1), 16),
    c = [n >> 16, (n >> 8) & 255, n & 255],
    a = (c[0] + c[1] + c[2]) / 3;
  return [
    '#' +
      c
        .map((v, i) =>
          Math.min(255, Math.round((v * (1 - g) + a * g * [1.03, 1, 0.92][i]) * k))
            .toString(16)
            .padStart(2, '0'),
        )
        .join(''),
    ...t,
  ].join('|');
};
const sober = (defs) => {
  for (const d of Object.values(defs)) {
    const fn = d[3];
    d[3] = (b, S, k) =>
      fn(
        b,
        {
          ...S,
          plaster: dust(S.plaster, 0.8),
          trim: dust(S.trim, 0.84, 0.4),
          roof: dust(S.roof, 0.9, 0.22),
          c1: dust(S.c1, 0.82, 0.18),
          c2: dust(S.c2, 0.85, 0.18),
        },
        k,
      );
  }
  return defs;
};

kitOf(
  'worldwar',
  KIT,
  sober({
    ...street('ww_house1', 'Ready-made house', 2.2, house1),
    ...street('ww_house2', 'Brick house', 3.4, house2),
    ...street('ww_house3', 'Round window house', 3.8, house3),
    ...street('ww_house4', 'Flats', 4.6, house4),
    ...street('ww_house5', 'Grand flats', 5.4, house5),
    ...street('ww_shop', 'Shops', 4.6, (b, S, k, kind) =>
      lot(b, S, kind, {
        st: [
          { h: 1.25, m: ['#40565a|9', '#6a2f2b|9', '#4a5a3f|9', '#3b4560|9'][k % 4] },
          { h: F, m: S.plaster },
          { h: 0.96, m: S.plaster },
        ],
        roof: S.form === 'flat' || k % 2 ? 'flat' : 'along',
        form: 'gable',
        pitch: Math.max(0.5, S.pitch * 0.7),
        crenel: 0,
        par: 0.36,
        pots: 2,
        front: (b, W, side) => {
          const f = side === 'right' ? 1 : -1;
          wide(b, S, f * 0.42, 0.18, 1.8, 0.78, 3, { t: '#c9c3b2|9' });
          door(b, S, -f * 0.98, 0.5, 0.9, { a: 0, m: S.shut, t: '#c9c3b2|9' });
          b.box(0, 1.04, 0.07, W, 0.27, 0.14, S.c1.replace('|6', '|0'), { f: 'ftu' });
          name(b, f * 0.3, 1.09, 1.6, '#f0e2b4|11', 0.15);
          if (k % 2 === 0) awning(b, S, f * 0.42, 1.04, 1.9, 0.62);
          wide(b, S, 0, 1.53, 2.3, 0.52, 5);
          for (const x of [-0.8, 0.8]) wide(b, S, x, 2.52, 0.7, 0.48, 2);
          if (side === 'front') {
            b.box(-f * 1.3, 1.5, 0.3, 0.09, 1.1, 0.42, S.c2.replace('|6', '|0'));
            b.plate(-f * 1.3, 1.6, 0.05, 0.9, LAMP, 0.52);
            b.light(-f * 1.3, 2, 0.6, 0.5);
          }
          if (!b.far && k % 3 === 0)
            bags(
              b,
              [
                [f * 0.42 - 0.9, 0.2],
                [f * 0.42 + 0.9, 0.2],
              ],
              2,
            );
        },
      }),
    ),
    ww_inn: [
      'Hotel',
      'build',
      [6, 5, 7.4],
      (b, S, k) => {
        const m = wallOf(S);
        b.at(0, 0, -0.3, 0, () => {
          b.box(0, 0, 0, 5.4, 1.2, 3.8, '#4b4a48|4|1.5', { f: 'fblr' });
          b.box(0, 1.2, 0, 5.4, 3.9, 3.8, m, { f: 'fblr' });
          for (const [q, d, W, n] of [
            [0, 1.9, 5.4, 6],
            [PI, 1.9, 5.4, 5],
            [H, 2.7, 3.8, 3],
            [-H, 2.7, 3.8, 3],
          ])
            b.at(0, 0, 0, q, () =>
              b.at(0, 0, d, 0, () => {
                for (let i = 0; i < 4; i++) row(b, S, W, n, 1.2 + i * 0.97 + 0.26, 0.5, 0.5, { a: 0, cols: 2, e: 0.035, sill: 0 });
                if (!b.far) for (let i = 0; i < 5; i++) band(b, W, 1.17 + i * 0.97, S.trim, 0.07, 0.05);
                if (q !== PI) for (const x of [-0.32 * W, 0.32 * W]) wide(b, S, x, 0.25, W * 0.26, 0.7, 3);
              }),
            );
          parapet(b, S, 5.4, 3.8, 5.1, S.trim, { crenel: S.id === 'desert' ? 1 : 0 });
          b.at(0, 0, 1.9, 0, () => {
            door(b, S, 0, 0.9, 0.98, { a: 0, m: '#2f2b28|9', t: GOLD });
            b.box(0, 1.14, 0.45, 1.9, 0.14, 0.9, S.c1.replace('|6', '|0'), { f: 'flrtu' });
            name(b, 0, 1.15, 1.6, LAMP, 0.91);
            b.light(0, 0.9, 0.7, 1);
            for (const x of [-0.8, 0.8]) b.bar([x, 0, 0.8], [x, 1.14, 0.8], 0.06, GOLD);
            b.box(-2.3, 1.4, 0.35, 0.16, 3.4, 0.5, S.c1.replace('|6', '|0'));
            if (!b.far)
              for (let i = 0; i < 5; i++)
                for (const s of [-1, 1]) b.at(-2.3 + s * 0.085, 1.62 + i * 0.62, 0.35, s * H, () => b.plate(0, 0, 0.3, 0.42, LAMP, 0));
            b.light(-2.3, 3, 0.9, 1);
          });
          b.box(0.6, 5.1, -0.6, 2, 0.9, 1.6, S.trim, { f: 'fblrt' });
          b.box(0.6, 6.25, 0.1, 2.9, 0.1, 0.08, IRON);
          if (!b.far)
            for (let i = 0; i < 5; i++) {
              b.box(0.6 + (i - 2) * 0.55, 6.35, 0.1, 0.36, 0.55, 0.07, LAMP, { f: 'fb' });
              b.bar([0.6 + (i - 2) * 0.55, 5.9, 0.1], [0.6 + (i - 2) * 0.55, 6.3, 0.1], 0.04, IRON);
            }
        });
        lampPost(b, S, 2.4, 2.1);
        lorry(b, 1.4, 2.15, H, S.c1.replace('|6', '|9'));
      },
    ],
    ww_townhall: [
      'Town hall',
      'build',
      [7, 6, 10],
      (b, S, k) => {
        const m = S.id === 'plains' || S.id === 'inventors' || S.id === 'north' ? S.brick : PALE;
        b.at(0, 0, -0.6, 0, () => {
          block(b, S, 0, 0, 6.6, 3.6, 2, 1.3, m, {
            nf: 0,
            nb: 6,
            ns: 3,
            ww: 0.44,
            wh: 0.6,
            win: { a: 0, sill: 0 },
            band: 0,
            top: { form: 'flat', cap: S.trim },
          });
          b.at(0, 0, 1.8, 0, () => {
            for (const s of [-1, 1])
              for (const x of [1.35, 2.05, 2.75]) {
                b.poly(
                  [
                    [s * x - 0.24, 0.4, 0.02],
                    [s * x + 0.24, 0.4, 0.02],
                    [s * x + 0.24, 2.3, 0.02],
                    [s * x - 0.24, 2.3, 0.02],
                  ],
                  S.trim,
                );
                wide(b, S, s * x, 0.5, 0.38, 0.7, 1, { sill: 0 });
                wide(b, S, s * x, 1.45, 0.38, 0.78, 1, { sill: 0 });
              }
          });
          b.box(0, 0, 0.9, 2.1, 3.3, 2.2, m, { f: 'fblr' });
          b.box(0, 3.3, 0.7, 1.75, 2.8, 1.75, m, { f: 'fblrt' });
          b.box(0, 6.1, 0.7, 1.35, 1.0, 1.35, S.trim, { f: 'fblrt' });
          b.box(0, 7.1, 0.7, 0.9, 0.55, 0.9, S.trim, { f: 'fblrt' });
          b.lathe(
            0,
            7.65,
            0.7,
            [
              [0.5, 0],
              [0.14, 0.7],
              [0.05, 1.9],
              [0, 1.9],
            ],
            4,
            S.dome,
            { flat: true },
          );
          for (const q of [0, H, PI, -H])
            b.at(0, 0, 0.7, q, () =>
              b.at(0, 0, 0.875, 0, () => {
                for (const x of [-0.7, -0.25, 0.25, 0.7]) b.box(x, 3.3, 0.05, 0.14, 2.9, 0.1, S.trim, { f: 'flrt' });
                for (const x of [-0.47, 0, 0.47])
                  b.plate(x, 3.45, 0.24, 1.5, GLASS, 0.02, {
                    uv: [
                      [4, 4],
                      [5, 4],
                      [5, 6],
                      [4, 6],
                    ],
                  });
                b.at(0, 0, 0.09, 0, () => clock(b, 5.55, 0.42, 0.03));
              }),
            );
          b.at(0, 0, 2, 0, () => {
            b.poly(
              [
                [-0.8, 0, 0.03],
                [0.8, 0, 0.03],
                [0.8, 2.4, 0.03],
                [-0.8, 2.4, 0.03],
              ],
              S.trim,
            );
            door(b, S, 0, 0.9, 1.3, { a: 0, m: '#3f342c|9', steps: 3, y: 0.2, t: GOLD });
            wide(b, S, 0, 1.62, 0.9, 0.66, 2, { sill: 0 });
            for (const x of [-0.93, 0.93]) banner(b, S, x, 3.1, 0.2, 1.7);
          });
        });
        for (const x of [-2.4, 2.4]) flag(b, S, x, 0, 2.3, 2.8, 0.9);
        for (const x of [-1.5, 1.5]) lampPost(b, S, x, 2.4, 1.5);
        bags(
          b,
          [
            [-1.3, 2.2],
            [-0.8, 2.75],
          ],
          3,
        );
        bags(
          b,
          [
            [0.8, 2.75],
            [1.3, 2.2],
          ],
          3,
        );
      },
    ],
    ww_school: [
      'School',
      'build',
      [7, 5, 4.4],
      (b, S, k) => {
        const m = wallOf(S);
        b.at(0.4, 0, -0.7, 0, () => {
          b.box(0, 0, 0, 5.6, 2.2, 2.4, m, { f: 'fblr' });
          for (const [z, q] of [
            [1.2, 0],
            [-1.2, PI],
          ])
            b.at(0, 0, z, q, () => {
              for (const y of [0.35, 1.42]) for (const x of [-1.85, 0, 1.85]) wide(b, S, x, y, 1.6, 0.56, 4, { sill: 0 });
              band(b, 5.6, 1.06, S.trim, 0.1, 0.07);
            });
          parapet(b, S, 5.6, 2.4, 2.2, S.trim, { h: 0.24 });
        });
        b.box(-2.7, 0, 0, 1.5, 3.4, 1.9, S.trim, { f: 'fblrt' });
        b.at(-2.7, 0, 0.95, 0, () => {
          door(b, S, 0, 0.8, 0.98, { a: 0, m: S.shut, steps: 2, y: 0.12, lamp: 1 });
          b.box(0, 1.2, 0.35, 1.3, 0.09, 0.7, CON2, { f: 'flrtu' });
          wide(b, S, 0, 1.45, 0.4, 1.1, 1, { sill: 0 });
          clock(b, 2.9, 0.28, 0.03);
        });
        fence(
          b,
          [
            [-1.7, 2.3],
            [3.3, 2.3],
            [3.3, 0.8],
          ],
          0.45,
          IRON,
          0.5,
          { p: 0.04, w: 0.035 },
        );
        if (!b.far) {
          tree(b, 2.8, 1.8, 1.3);
          b.lathe(
            -0.4,
            0.02,
            1.5,
            [
              [0.5, 0],
              [0, 0.003],
            ],
            8,
            WHITE,
            { flat: true },
          );
        }
        b.cyl(1.4, 0, 1.6, 0.03, 0.03, 1.1, 5, STEEL);
        b.box(1.4, 1.05, 1.63, 0.5, 0.34, 0.04, WHITE);
      },
    ],
    ww_university: [
      'University',
      'build',
      [9, 7, 9],
      (b, S, k) => {
        const m = S.id === 'plains' || S.id === 'inventors' || S.id === 'north' ? S.brick : PALE;
        for (const s of [-1, 1]) {
          block(b, S, s * 2.9, -0.8, 3.2, 3, 3, 1, m, {
            nf: 3,
            nb: 3,
            ns: 3,
            ww: 0.5,
            wh: 0.54,
            win: { a: 0, cols: 2, e: 0.03, sill: 0 },
            top: { form: 'flat', cap: S.trim },
          });
          block(b, S, s * 3.7, 1.7, 1.6, 2, 1, 1.3, m, {
            nf: 1,
            nb: 0,
            ns: 2,
            ww: 0.6,
            wh: 0.5,
            win: { a: 0, cols: 2, sill: 0 },
            top: { form: 'flat', cap: S.trim },
          });
        }
        b.box(0, 0, -0.8, 2.6, 5.6, 3.2, m, { f: 'fblrt' });
        b.box(0, 5.6, -0.8, 1.9, 1.3, 2.2, S.trim, { f: 'fblrt' });
        b.at(0, 0, 0.8, 0, () => {
          for (const x of [-1.15, -0.4, 0.4, 1.15]) b.box(x, 1.5, 0.08, 0.2, 4.4, 0.16, S.trim, { f: 'flrt' });
          for (const x of [-0.78, 0, 0.78])
            b.plate(x, 1.7, 0.42, 3.5, GLASS, 0.02, {
              uv: [
                [4, 4],
                [5, 4],
                [5, 7],
                [4, 7],
              ],
            });
          portico(b, S, 2.8, 1.35, 4, 0.9, { ph: 0, r: 0.13, y: 0.2 });
          door(b, S, 0, 0.9, 1.1, { a: 0, m: '#3f342c|9', y: 0.2, steps: 0 });
        });
        b.lathe(
          0,
          6.9,
          -0.8,
          [
            [0.95, 0],
            [0.95, 0.5],
          ],
          12,
          S.trim,
          { flat: false },
        );
        dome(b, S, 0, 7.4, -0.8, 0.95, { ribs: 6 });
        b.light(0, 7.2, 0.3, 0.8);
        b.box(0, 0, 2.2, 0.7, 0.6, 0.7, S.trim);
        b.lathe(
          0,
          0.6,
          2.2,
          [
            [0.2, 0],
            [0.22, 0.45],
            [0.12, 0.7],
            [0.14, 0.88],
            [0, 1],
          ],
          6,
          '#5f7a70|9',
          { soft: 1, flat: false },
        );
        if (!b.far) for (const x of [-1.7, 1.7]) tree(b, x, 2.3, 1.4);
      },
    ],
    ww_hospital: [
      'Hospital',
      'build',
      [8, 6, 6],
      (b, S, k) => {
        const m = S.id === 'desert' ? S.plaster : '#cfcabb|3',
          o = { ww: 0.62, wh: 0.52, win: { a: 0, cols: 2, e: 0.03, sill: 0 }, top: { form: 'flat', cap: S.trim }, bm: '#a9b8b0|3' };
        block(b, S, 0, -1, 7.4, 2.4, 3, 1, m, { ...o, nf: 7, nb: 7, ns: 2, skip: (i) => i > 1 && i < 5, skipUp: (i) => i === 3 });
        b.at(0, 0, 0.8, 0, () => {
          b.box(0, 0, 0, 1.9, 4.2, 1.3, m, { f: 'flrtb' });
          b.at(0, 0, 0.65, 0, () => {
            b.plate(0, 2.95, 0.28, 0.96, '#3f7d4a|0', 0.03);
            b.plate(0, 3.29, 0.96, 0.28, '#3f7d4a|0', 0.035);
            wide(b, S, 0, 1.5, 1.3, 1.1, 4, { sill: 0 });
            door(b, S, 0, 1.1, 0.98, { a: 0, m: '#8fa39b|9' });
            b.box(0, 1.14, 0.6, 2.2, 0.12, 1.2, S.trim, { f: 'flrtu' });
            for (const x of [-0.95, 0.95]) b.cyl(x, 0, 1.05, 0.07, 0.07, 1.14, 6, S.trim, { cap: 0 });
            b.light(0, 0.9, 0.9, 1);
          });
        });
        b.poly(
          [
            [-2.9, 3.04, -0.4],
            [-1.7, 3.04, -0.4],
            [-1.7, 3.04, -1.6],
            [-2.9, 3.04, -1.6],
          ],
          WHITE,
        );
        b.poly(
          [
            [-2.46, 3.05, -0.5],
            [-2.14, 3.05, -0.5],
            [-2.14, 3.05, -1.5],
            [-2.46, 3.05, -1.5],
          ],
          '#3f7d4a|0',
        );
        b.poly(
          [
            [-2.8, 3.055, -0.84],
            [-1.8, 3.055, -0.84],
            [-1.8, 3.055, -1.16],
            [-2.8, 3.055, -1.16],
          ],
          '#3f7d4a|0',
        );
        pave(b, 0, 2, 7.4, 1.6);
        b.at(-2.1, 0, 2, 0, () => {
          lorry(b, 0, 0, H, '#cfcabb|9');
          if (!b.far)
            b.at(-0.3, 0.42, 0.33, 0, () => {
              b.plate(0, 0, 0.09, 0.3, '#3f7d4a|0', 0);
              b.plate(0, 0.105, 0.3, 0.09, '#3f7d4a|0', 0.004);
            });
        });
        if (!b.far) for (const x of [2.2, 3.1]) tree(b, x, 1.7, 1.3);
        lampPost(b, S, 1.4, 2.7);
      },
    ],
    ww_church: [
      'Church',
      'build',
      [5, 8, 9.6],
      (b, S, k) => {
        const m = S.id === 'plains' || S.id === 'inventors' || S.id === 'north' ? S.brick : S.plaster,
          rm = S.form === 'flat' ? S.dome : S.roof,
          st = (w, h, z0, z1) =>
            b.slab(
              [
                [-w / 2, 0],
                [w / 2, 0],
                [w / 2, h * 0.34],
                [w * 0.4, h * 0.62],
                [w * 0.22, h * 0.87],
                [0, h],
                [-w * 0.22, h * 0.87],
                [-w * 0.4, h * 0.62],
                [-w / 2, h * 0.34],
              ],
              z0,
              z1,
              m,
              {},
            );
        for (let i = 0; i < 4; i++) st(4.2 - i * 0.3, 4.4 - i * 0.42, 1.8 - i * 1.6 - 1.5, 1.8 - i * 1.6 + 0.12);
        for (let i = 0; i < 4; i++) {
          const w = 4.24 - i * 0.3,
            h = 4.44 - i * 0.42,
            z0 = 0.26 - i * 1.6,
            z1 = 1.94 - i * 1.6,
            q = [
              [0.5, 0.34],
              [0.4, 0.62],
              [0.22, 0.87],
              [0, 1],
            ],
            c = b.chunk(rm);
          for (let j = 0; j < 3; j++)
            for (const s of [-1, 1]) {
              const f = [
                [s * q[j][0] * w, q[j][1] * h + 0.02, z1],
                [s * q[j][0] * w, q[j][1] * h + 0.02, z0],
                [s * q[j + 1][0] * w, q[j + 1][1] * h + 0.02, z0],
                [s * q[j + 1][0] * w, q[j + 1][1] * h + 0.02, z1],
              ];
              b.face(c, s > 0 ? f : f.reverse());
            }
        }
        for (const s of [-1, 1])
          for (let i = 0; i < 4; i++)
            b.at(s * (2.1 - i * 0.15), 0, 1.05 - i * 1.6, s * H, () => wide(b, S, 0, 0.4, 0.5, 0.86 - i * 0.1, 1, { sill: 0 }));
        st(4.4, 5, 1.9, 2.2);
        b.at(0, 0, 2.2, 0, () => {
          for (let i = 0; i < 3; i++)
            b.poly(
              arc(0, 0, 1.5 - i * 0.26, 1.9 - i * 0.2, 2).map((p) => [...p, 0.02 + i * 0.012]),
              i % 2 ? m : S.trim,
            );
          door(b, S, 0, 0.7, 1.2, { a: 2, m: S.door, steps: 0 });
          for (const x of [-0.5, -0.17, 0.17, 0.5])
            b.plate(x, 2.2, 0.16, 1.9 - Math.abs(x) * 1.4, GLASS, 0.02, {
              uv: [
                [4.1, 4.1],
                [4.4, 4.1],
                [4.4, 5.6],
                [4.1, 5.6],
              ],
            });
        });
        b.box(-1.8, 0, 2.5, 1.2, 6.6, 1.2, m, { f: 'fblrt' });
        for (const q of [0, H, PI, -H])
          b.at(-1.8, 0, 2.5, q, () =>
            b.at(0, 0, 0.6, 0, () => {
              for (const x of [-0.3, 0, 0.3]) {
                b.plate(x, 4.5, 0.16, 1.5, DARK, 0.02);
              }
              for (const x of [-0.5, -0.15, 0.15, 0.5]) b.box(x, 0.3, 0.05, 0.1, 6.6, 0.1, S.trim, { f: 'flrt' });
              if (!q) clock(b, 3.8, 0.34, 0.12);
            }),
          );
        b.lathe(
          -1.8,
          6.6,
          2.5,
          [
            [0.8, 0],
            [0, 1.9],
          ],
          4,
          S.dome,
          { flat: true },
        );
        b.box(-1.8, 8.4, 2.5, 0.07, 0.8, 0.07, GOLD);
        b.box(-1.8, 8.8, 2.5, 0.42, 0.07, 0.07, GOLD);
        if (!b.far) tree(b, 1.9, 3, 1.4, '#4f6b3a|7');
      },
    ],
    ww_market: [
      'Market hall',
      'build',
      [7, 6, 4.6],
      (b, S, k) => {
        pave(b, 0, 0, 7, 6);
        b.at(0, 0, -0.5, 0, () => {
          for (const x of [-2.1, 0, 2.1])
            b.at(x, 0, 0, 0, () => {
              vault(b, 2.1, 4.6, 1.7, x ? 1.1 : 1.7, S.dome === GOLD ? CON : S.dome.replace('|5', '|9'), {
                glass: 1,
                g0: 3,
                n: 9,
                ends: [1, -1],
                end: GLASS,
                rib: PALE,
                ribs: 4,
              });
            });
          for (const x of [-3.15, -1.05, 1.05, 3.15]) for (let i = 0; i < 3; i++) b.box(x, 0, (i - 1) * 2.2, 0.26, 1.75, 0.26, PALE, { f: 'fblr' });
          b.box(0, 1.6, 2.3, 6.5, 0.22, 0.24, PALE, { f: 'fblrtu' });
          b.box(0, 0, -2.25, 6.4, 1.7, 0.15, wallOf(S), { f: 'fb' });
          for (const s of [-1, 1]) b.box(s * 3.2, 0, -0.6, 0.12, 0.9, 3.4, wallOf(S));
          name(b, 0, 1.62, 1.8, S.c1.replace('|6', '|0'), 2.43);
          if (!b.far)
            for (const x of [-2.1, 0, 2.1])
              for (const z of [-0.8, 0.9]) {
                b.box(x, 0, z, 1.4, 0.42, 0.6, WOOD);
                for (let i = 0; i < 3; i++)
                  b.box(x + (i - 1) * 0.42, 0.42, z, 0.34, 0.12, 0.44, ['#a8452f|0', '#c9953a|0', '#6f8f3e|0', '#b7a06a|0'][((i + x + 6) % 4) | 0], {
                    in: 0.05,
                  });
              }
          for (const x of [-2.1, 2.1]) b.light(x, 1.4, 1, 1);
        });
        lorry(b, 2.2, 2.5, H, '#7a3f34|9');
        for (const [x, z] of [
          [-2.6, 2.5],
          [-2.2, 2.6],
          [-2.4, 2.3],
          [-0.6, 2.6],
        ])
          crate(b, x, 0, z, 0.32, x);
      },
    ],
    ww_bank: [
      'Bank',
      'build',
      [5, 5, 6.2],
      (b, S, k) => {
        b.at(0, 0, -0.2, 0, () => {
          b.box(0, 0, 0, 4.5, 0.5, 4.2, '#4b4a48|4|1.5', { f: 'fblrt' });
          b.box(0, 0.5, 0, 4.3, 3.6, 4, PALE, { f: 'fblr' });
          parapet(b, S, 4.3, 4, 4.1, PALE, { h: 0.3 });
          b.box(0, 4.1, 0, 3, 0.9, 2.8, PALE, { f: 'fblrt' });
          b.box(0, 5, 0, 1.9, 0.5, 1.8, S.trim, { f: 'fblrt' });
          for (const [q, d, W] of [
            [0, 2, 4.3],
            [H, 2.15, 4],
            [-H, 2.15, 4],
            [PI, 2, 4.3],
          ])
            b.at(0, 0, 0, q, () =>
              b.at(0, 0, d, 0, () => {
                for (let i = 0; i < 6; i++) b.box(((i + 0.0) / 5 - 0.5) * (W - 0.3), 0.5, 0.08, 0.26, 3.4, 0.16, S.trim, { f: 'flrt' });
                for (let i = 0; i < 5; i++)
                  if (q || i !== 2) {
                    const x = ((i + 0.5) / 5 - 0.5) * (W - 0.3);
                    b.plate(x, 0.8, 0.44, 2.7, GLASS, 0.02, {
                      uv: [
                        [4, 4],
                        [5, 4],
                        [5, 7],
                        [4, 7],
                      ],
                    });
                    if (!b.far) b.plate(x, 1.9, 0.46, 0.2, GOLD, 0.03);
                  }
              }),
            );
          b.at(0, 0, 2, 0, () => {
            b.box(0, 0, 0.12, 1.1, 2.3, 0.36, '#4b4a48|4|1.5', { f: 'flrt' });
            b.at(0, 0, 0.3, 0, () => {
              door(b, S, 0, 0.7, 1.35, { a: 0, m: '#7a6236|9', t: GOLD, steps: 2, y: 0.2, lamp: 1 });
              b.poly(
                arc(0, 1.78, 0.6, 0.36, 1).map((p) => [...p, 0.03]),
                GOLD,
              );
            });
          });
          b.lathe(
            0,
            5.5,
            0,
            [
              [0.32, 0],
              [0.4, 0.2],
              [0, 0.6],
            ],
            8,
            GOLD,
            { soft: 1, flat: false },
          );
        });
        bags(
          b,
          [
            [-1.6, 2.2],
            [-0.8, 2.2],
          ],
          3,
        );
        bags(
          b,
          [
            [0.8, 2.2],
            [1.6, 2.2],
          ],
          3,
        );
        for (const x of [-2.1, 2.1]) lampPost(b, S, x, 2.2, 1.5);
      },
    ],
    ww_farm: [
      'Farm',
      'build',
      [9, 7, 4.6],
      (b, S, k) => {
        b.box(0, 0, 0.8, 8, 0.03, 4.8, EARTH);
        b.at(-1.8, 0, -1.6, 0, () => {
          b.box(0, 0, 0, 4.4, 1, 2.8, wallOf(S), { f: 'fblr' });
          vault(b, 4.4, 2.8, 1, 1.6, ZINC, { n: 8, ends: [1, -1], end: '#6f3a2e|1', rib: STEEL, ribs: 3 });
          b.at(0, 0, 1.4, 0, () => {
            b.plate(0, 0, 1.8, 1.6, S.trim, 0.02);
            for (const s of [-1, 1]) b.plate(s * 0.43, 0.05, 0.82, 1.48, '#6f3a2e|1', 0.035);
          });
        });
        for (const [x, z] of [
          [1.3, -2.2],
          [2.7, -2.2],
        ]) {
          b.lathe(
            x,
            0,
            z,
            [
              [0.62, 0],
              [0.62, 3],
            ],
            12,
            ZINC,
            { flat: false },
          );
          b.lathe(
            x,
            3,
            z,
            [
              [0.66, 0],
              [0.45, 0.35],
              [0, 0.55],
            ],
            12,
            STEEL,
            { soft: 1, flat: false },
          );
          if (!b.far)
            for (let i = 1; i < 4; i++)
              b.lathe(
                x,
                i * 0.75,
                z,
                [
                  [0.635, 0],
                  [0.635, 0.05],
                ],
                12,
                IRON,
                { flat: false },
              );
        }
        b.bar([1.3, 3.6, -2.2], [2.7, 3.6, -2.2], 0.14, STEEL);
        b.at(3.2, 0, 0.4, -H, () =>
          lot(b, S, 'solo', {
            w: 2.8,
            d: 2.2,
            st: [{ h: 1.1, m: S.plaster }],
            form: S.form === 'flat' ? 'flat' : 'hip',
            pitch: Math.max(0.55, S.pitch * 0.8),
            crenel: 0,
            front: (b, W) => {
              door(b, S, 0, 0.42, 0.8, { a: 0, hood: 1 });
              for (const x of [-0.9, 0.9]) wide(b, S, x, 0.4, 0.56, 0.44, 2);
            },
          }),
        );
        b.at(-0.6, 0, 1.4, 0.5, () => {
          b.box(0, 0.32, 0.25, 0.32, 0.34, 0.9, '#a5472f|9');
          b.box(0, 0.3, -0.42, 0.44, 0.3, 0.4, '#a5472f|9');
          b.box(0, 0.75, -0.55, 0.3, 0.25, 0.08, IRON);
          for (const s of [-1, 1]) {
            wheel(b, s * 0.36, 0.36, -0.4, 0.36, 0.16, '#2a2826|0', { ry: H, sp: 0 });
            wheel(b, s * 0.26, 0.18, 0.55, 0.18, 0.1, '#2a2826|0', { ry: H, sp: 0 });
          }
          b.bar([0.1, 0.66, 0.4], [0.1, 1.1, 0.4], 0.05, IRON);
        });
        for (const [x, z] of [
          [-3.3, 1.2],
          [-2.7, 1.4],
          [-3.1, 1.8],
        ])
          b.box(x, 0, z, 0.55, 0.36, 0.4, '#a38a50|2');
        b.box(-3, 0.36, 1.45, 0.55, 0.36, 0.4, '#a38a50|2');
        fence(
          b,
          [
            [-4.2, 0.4],
            [-4.2, 3.2],
            [4.2, 3.2],
            [4.2, 2],
          ],
          0.42,
          '#8d867a|1',
          0.8,
        );
        b.part('windpump', 'rotor', [3.6, 3.25, -1.0], 'z', (p) => {
          const n = p.far ? 4 : 9;
          for (let i = 0; i < n; i++)
            p.at(
              0,
              0,
              0,
              0,
              () =>
                p.poly(
                  [
                    [-0.07, 0.16, 0],
                    [0.07, 0.16, 0.04],
                    [0.15, 0.6, 0.08],
                    [-0.15, 0.6, 0],
                  ],
                  STEEL,
                ) ||
                p.poly(
                  [
                    [0.07, 0.16, 0.04],
                    [-0.07, 0.16, 0],
                    [-0.15, 0.6, 0],
                    [0.15, 0.6, 0.08],
                  ],
                  STEEL,
                ),
              0,
              (i / n) * 2 * PI,
            );
        });
        mast(b, 3.6, 0, -1.2, 0.36, 0.06, 3.2, 3, STEEL, 0.05);
        b.box(3.6, 3.15, -1.55, 0.03, 0.3, 0.5, S.c1);
      },
    ],
    ww_silo: [
      'Grain silos',
      'build',
      [6, 4, 7.4],
      (b, S, k) => {
        for (let i = 0; i < 4; i++)
          for (const z of [-0.65, 0.65])
            b.lathe(
              -1.95 + i * 1.1,
              0,
              z - 0.2,
              [
                [0.62, 0],
                [0.62, 4.6],
              ],
              12,
              CON,
              { flat: false },
            );
        b.box(-0.3, 4.6, -0.2, 4.7, 0.18, 2.7, PALE, { f: 'fblrtu' });
        b.box(-0.3, 4.78, -0.2, 4.3, 0.75, 1.2, CON2, { f: 'fblrt' });
        b.at(-0.3, 0, 0.4, 0, () => row(b, S, 4.2, 6, 4.95, 0.42, 0.36, { a: 0, sill: 0 }));
        b.box(2.1, 0, -0.2, 1.1, 6.6, 1.7, CON, { f: 'fblrt' });
        b.at(2.1, 0, 0.65, 0, () => {
          for (let i = 0; i < 5; i++) wide(b, S, 0, 1.4 + i * 1.02, 0.5, 0.5, 2, { sill: 0 });
          door(b, S, 0, 0.6, 0.9, { a: 0, m: S.shut });
        });
        b.box(2.1, 6.6, -0.2, 0.7, 0.5, 0.9, CON2);
        if (!b.far)
          for (let i = 0; i < 4; i++) {
            b.lathe(
              -1.95 + i * 1.1,
              0.35,
              0.45,
              [
                [0.64, 0],
                [0.64, 0.5],
              ],
              10,
              S.c1.replace('|6', '|0'),
              { a0: -1.1, a1: 1.1, flat: false },
            );
          }
        b.at(-0.9, 2.3, 1.13, 0, () => name(b, 0, 0, 2, WHITE, 0.0));
        rails(b, -0.3, 1.6, 5.6, H);
        lorry(b, 2.2, 1.5, 0, '#7a3f34|9');
        for (const [x, z] of [
          [1.3, 1.1],
          [1.1, 1.3],
        ])
          sack(b, x, 0, z, 0.18);
        b.bar([2.1, 6.2, -0.2], [-1.4, 5.7, -0.2], 0.2, STEEL);
      },
    ],
    ww_mill: [
      'Flour works',
      'build',
      [6, 5, 6.6],
      (b, S, k) => {
        const m = wallOf(S);
        block(b, S, -0.7, -0.4, 4, 3.2, 4, 1, m, {
          nf: 4,
          nb: 4,
          ns: 3,
          ww: 0.62,
          wh: 0.58,
          wy: 0.22,
          band: 0,
          win: { a: 0, cols: 2, e: 0.03, sill: 0 },
          skip: (i) => i === 1 || i === 2,
          top: { form: 'flat', cap: S.trim },
        });
        b.box(-0.7, 0.9, 1.6, 2.2, 0.12, 0.9, CON2, { f: 'flrtu' });
        b.at(-0.7, 0, 1.2, 0, () => {
          for (const x of [-0.5, 0.5]) b.plate(x, 0.02, 0.8, 0.85, S.shut, 0.03);
          b.at(0, 4.02, -0.05, 0, () => name(b, 0, 0.05, 2.8, S.c1.replace('|6', '|0'), 0.1));
        });
        for (const z of [-1.3, 0.1]) {
          b.lathe(
            2,
            0,
            z,
            [
              [0.64, 0.9],
              [0.64, 5],
            ],
            12,
            PALE,
            { flat: false },
          );
          b.lathe(
            2,
            0.2,
            z,
            [
              [0.12, 0],
              [0.64, 0.7],
            ],
            12,
            STEEL,
            { flat: false },
          );
          b.lathe(
            2,
            5,
            z,
            [
              [0.68, 0],
              [0.4, 0.25],
              [0, 0.3],
            ],
            12,
            STEEL,
            { flat: false },
          );
          if (!b.far)
            for (const a of [0.8, 2.4, 4, 5.5])
              b.bar([2 + Math.sin(a) * 0.6, 0, z + Math.cos(a) * 0.6], [2 + Math.sin(a) * 0.6, 1.1, z + Math.cos(a) * 0.6], 0.09, STEEL);
        }
        b.box(-1.6, 4, -0.8, 1.2, 1.3, 1.4, m, { f: 'fblrt' });
        b.bar([-1.2, 5.1, -0.6], [2, 5.4, -0.6], 0.26, STEEL);
        lorry(b, 1.7, 1.7, H);
        for (const [x, z] of [
          [-2.4, 1.6],
          [-2.1, 1.5],
          [-2.3, 1.8],
        ])
          sack(b, x, 0, z, 0.19);
      },
    ],
    ww_mine: [
      'Deep mine',
      'build',
      [7, 6, 7.6],
      (b, S, k) => {
        b.box(0, 0, 0, 6.8, 0.03, 5.8, '#4c4741|8');
        b.box(-0.9, 0, -0.8, 1.9, 5, 1.9, CON, { f: 'fblr' });
        b.box(-0.9, 5, -0.8, 2.6, 1.6, 2.3, wallOf(S), { f: 'fblru' });
        b.box(-0.9, 6.6, -0.8, 2.7, 0.14, 2.4, TAR);
        for (const q of [0, H, PI, -H])
          b.at(-0.9, 0, -0.8, q, () =>
            b.at(0, 0, q % PI ? 1.3 : 1.15, 0, () => {
              wide(b, S, 0, 5.4, 1.7, 0.8, 4, { sill: 0 });
            }),
          );
        b.at(-0.9, 0, 0.15, 0, () => {
          b.plate(0, 0, 1.1, 1.3, DARK, 0.02);
          for (let i = 0; i < 3; i++) wide(b, S, 0, 1.8 + i * 1, 0.4, 0.5, 1, { sill: 0 });
          b.light(0, 1, 0.5, 0.8);
        });
        b.part('wheel', 'wheel', [-0.9, 7.25, -0.8], 'x', (p) => p.at(0, 0, 0, H, () => wheel(p, 0, 0, 0, 0.6, 0.12, IRON, { n: 14, sp: 3 })));
        for (const s of [-1, 1]) b.box(-0.9 + s * 0.22, 6.7, -0.8, 0.12, 0.6, 0.5, STEEL, { in: 0.03 });
        b.bar([0, 5.3, -0.8], [2.3, 2.4, -0.8], 0.5, ZINC);
        b.box(2.3, 1.3, -0.8, 1.6, 1.6, 1.8, '#6f3f33|9', { f: 'fblrut' });
        if (!b.far) for (const x of [1.6, 3]) for (const z of [-1.6, 0]) b.box(x, 0, z, 0.16, 1.3, 0.16, STEEL, { f: 'fblr' });
        b.at(2.3, 0, 0.1, 0, () => wide(b, S, 0, 1.9, 1.1, 0.55, 3, { sill: 0 }));
        rails(b, 2.3, 0.5, 4.6);
        b.at(2.3, 0.1, 1.5, 0, () => {
          b.box(0, 0.16, 0, 0.66, 0.45, 1.3, '#5a4a3c|9');
          b.box(0, 0.61, 0, 0.54, 0.14, 1.14, COAL, { in: 0.1 });
        });
        b.box(-2.6, 0, -1.4, 1.4, 1.4, 2.4, wallOf(S), { f: 'fblr' });
        b.at(-2.6, 0, -1.4, 0, () => parapet(b, S, 1.4, 2.4, 1.4, S.trim, { h: 0.2 }));
        b.at(-2.6, 0, -0.2, 0, () => door(b, S, 0, 0.6, 0.95, { a: 0, m: S.shut, lamp: 1 }));
        heap(b, -2.2, 1.6, 1.3, 1.5, '#3a3733|10', 9);
        heap(b, 0.4, 2, 0.6, 0.5, COAL);
        lampPost(b, S, 0.7, 0.9, 1.6);
      },
    ],
    ww_foundry: [
      'Steel works',
      'build',
      [9, 7, 8.6],
      (b, S, k) => {
        b.box(0, 0, 0, 8.8, 0.03, 6.8, '#4a443e|8');
        const R = '#6e4334|9';
        b.at(-1.8, 0, -0.9, 0, () => {
          b.box(0, 0, 0, 4.8, 2.5, 3.8, ZINC, { f: 'fblr' });
          b.box(0, 0, 0, 4.9, 0.8, 3.9, wallOf(S), { f: 'fblr' });
          roof(b, ZINC, {
            w: 4.8,
            d: 3.8,
            y: 2.5,
            prof: [
              [0, 0],
              [1.9, 0.7],
            ],
            wall: ZINC,
            ov: 0.1,
          });
          b.box(0, 3.1, 0, 4, 0.45, 0.9, STEEL);
          b.at(0, 0, 1.9, 0, () => {
            b.plate(-1.1, 0, 1.6, 1.8, DARK, 0.06);
            b.plate(-1.1, 0.02, 1.1, 0.9, '#ff8a35|11', 0.075, {
              uv: [
                [4.12, 4.38],
                [4.44, 4.38],
                [4.44, 4.63],
                [4.12, 4.63],
              ],
            });
            b.light(-1.1, 0.7, 0.8, 1.8);
            wide(b, S, 1.2, 1.1, 1.9, 0.9, 5, { sill: 0 });
          });
        }); // blast furnace
        b.at(2.2, 0, -1.4, 0, () => {
          b.lathe(
            0,
            0,
            0,
            [
              [1.1, 0],
              [1.1, 0.8],
              [0.8, 0.9],
              [1.05, 2.2],
              [0.68, 4.4],
              [0.68, 5],
            ],
            12,
            R,
            { flat: false },
          );
          if (!b.far)
            for (const y of [1.6, 2.7, 3.7])
              b.lathe(
                0,
                y,
                0,
                [
                  [1.25 - y * 0.08, 0],
                  [1.25 - y * 0.08, 0.1],
                  [0.8, 0.11],
                ],
                12,
                IRON,
                { flat: false },
              );
          b.lathe(
            0,
            5,
            0,
            [
              [0.85, 0],
              [0.85, 0.15],
              [0.4, 0.6],
              [0.3, 1.2],
              [0, 1.2],
            ],
            10,
            IRON,
            { flat: false },
          );
          for (const s of [-1, 1]) b.bar([s * 0.25, 6, 0], [s * 1.0, 6.9, 0], 0.26, R);
          b.bar([1, 6.9, 0], [1.6, 3.4, -0.5], 0.34, R);
          b.at(0, 0, 1.1, 0, () => {
            b.poly(
              arc(0, 0.1, 0.6, 0.5, 1).map((p) => [...p, 0.02]),
              '#ff7a28|11',
              { uv: arc(0, 0.1, 0.6, 0.5, 1).map(() => [0.25, 0.5]) },
            );
            b.light(0, 0.4, 0.6, 1.8);
          });
          b.light(0, 6.6, 0, 1.2);
          b.puff(-0.9, 7, 0, 1.6);
          b.bar([0, 0.4, 2.6], [0, 5.4, 0.5], 0.36, IRON, { h: 0.12 });
          if (!b.far) for (let i = 1; i < 5; i++) b.bar([0, i, 2.6 - i * 0.42], [0, 0, 2.6 - i * 0.42], 0.08, IRON);
        });
        for (const x of [3.5, 4])
          b.lathe(
            x,
            0,
            x === 4 ? -2.4 : -2.6,
            [
              [0.42, 0],
              [0.42, 3.4],
              [0.3, 3.7],
              [0, 3.8],
            ],
            10,
            R,
            { flat: false },
          );
        stack(b, -3.4, -3, 0.34, 8.2, CON, { foot: 0, rings: 0, smoke: 1.8 });
        stack(b, -2.2, -3, 0.34, 7.6, CON, { foot: 0, rings: 0, smoke: 1.8 });
        rails(b, -0.8, 2.6, 7, H);
        b.at(-2, 0.1, 2.6, H, () => {
          b.box(0, 0.12, 0, 0.62, 0.12, 1.3, IRON);
          b.lathe(
            0,
            0.24,
            0,
            [
              [0.22, 0],
              [0.36, 0.5],
              [0.3, 0.5],
              [0, 0.42],
            ],
            8,
            IRON,
            { flat: false },
          );
          b.lathe(
            0,
            0.68,
            0,
            [
              [0.3, 0],
              [0, 0.01],
            ],
            8,
            '#ff9440|11',
            { flat: true },
          );
          b.light(0, 1, 0, 1);
        });
        if (!b.far)
          for (let i = 0; i < 3; i++)
            b.bar([0.4, 0.1 + i * 0.1, 1.5 - i * 0.05], [2, 0.1 + i * 0.1, 1.5 - i * 0.05], 0.18, STEEL, { h: 0.09, cap: 1 });
        heap(b, 3.7, 1.6, 0.7, 0.6, COAL);
      },
    ],
    ww_workshop: [
      'Tank workshop',
      'build',
      [6, 5, 3.8],
      (b, S, k) => {
        b.at(0, 0, -0.5, 0, () => {
          b.box(0, 0, 0, 5.2, 1.9, 3.4, wallOf(S), { f: 'fblr' });
          saw(b, S, 5.2, 3.4, 1.9, 3, 0.7, wallOf(S), { roof: TAR });
          b.at(0, 0, 1.7, 0, () => {
            b.plate(-1.2, 0, 1.9, 1.55, PALE, 0.02);
            b.plate(-1.2, 0, 1.7, 1.45, '#2b2724|0', 0.03);
            b.light(-1.2, 1, 0.5, 1.2);
            wide(b, S, 1.3, 0.55, 1.7, 0.95, 4, { sill: 0 });
            name(b, 1.3, 1.62, 1.5, WHITE);
          });
          for (const s of [-1, 1]) b.at(s * 2.6, 0, 0, s * H, () => wide(b, S, 0, 0.55, 2.4, 0.95, 6, { sill: 0 }));
        });
        pave(b, -1.2, 1.9, 2.4, 1.2, CON2);
        b.at(-1.2, 0.04, 1.7, 0, () => {
          for (const s of [-1, 1]) b.box(s * 0.36, 0, 0, 0.22, 0.34, 1.4, '#3b3a36|9', { in: 0.05 });
          b.box(0, 0.16, 0, 0.56, 0.3, 1.2, OLIVE, { in: 0.05 });
          b.box(0, 0.46, -0.05, 0.44, 0.24, 0.52, OLIVE, { in: 0.05 });
          b.bar([0, 0.58, 0.2], [0, 0.62, 1], 0.075, OLIVE);
        });
        b.at(1.4, 0, 1.8, 0, () => {
          for (const s of [-1, 1]) b.bar([s * 0.5, 0, 0], [0, 1.5, 0], 0.08, S.c2.replace('|6', '|9'));
          b.bar([0, 1.45, 0], [0, 0.6, 0], 0.03, IRON);
          b.box(0, 0.35, 0, 0.36, 0.3, 0.4, STEEL);
        });
        for (const [x, z] of [
          [2.4, 1.6],
          [2.6, 1.8],
          [2.4, 2],
        ])
          drum(b, x, z, x > 2.5 ? RED.replace('|0', '|9') : OLIVE);
        crate(b, 0.5, 0, 2.1, 0.36, 0.3);
      },
    ],
    ww_power: [
      'Power station',
      'build',
      [8, 7, 10],
      (b, S, k) => {
        const m = S.id === 'desert' || S.id === 'coast' ? S.plaster : S.brick;
        b.box(0, 0, 0, 7.8, 0.03, 6.8, '#5d574e|8');
        b.box(0, 0, -0.6, 5.4, 4, 3, m, { f: 'fblr' });
        b.at(0, 0, -0.6, 0, () => parapet(b, S, 5.4, 3, 4, S.trim, { h: 0.26 }));
        for (const [z, q] of [
          [0.9, 0],
          [-2.1, PI],
        ])
          b.at(0, 0, z, q, () => {
            for (let i = 0; i < 5; i++)
              b.plate((i - 2) * 1.05, 1.9, 0.62, 1.8, GLASS, 0.02, {
                uv: [
                  [4, 4],
                  [6, 4],
                  [6, 7],
                  [4, 7],
                ],
              });
            for (let i = 0; i < 6; i++) b.box((i - 2.5) * 1.05, 0, 0.08, 0.26, 4.1, 0.16, m, { f: 'flrt' });
          });
        b.box(0, 0, 1.5, 6.4, 1.6, 1.6, m, { f: 'fblr' });
        b.at(0, 0, 1.5, 0, () => parapet(b, S, 6.4, 1.6, 1.6, S.trim, { h: 0.2 }));
        b.at(0, 0, 2.3, 0, () => {
          wide(b, S, -1.9, 0.5, 1.9, 0.75, 5, { sill: 0 });
          wide(b, S, 1.9, 0.5, 1.9, 0.75, 5, { sill: 0 });
          door(b, S, 0, 0.8, 1.1, { a: 0, m: S.shut, lamp: 1 });
        });
        for (const sx of [-1, 1])
          for (const z of [-2.1, 0.7])
            b.at(sx * 2.7, 0, z, 0, () => {
              b.box(0, 0, 0, 1, 4.6, 1, m, { f: 'fblrt' });
              b.lathe(
                0,
                4.6,
                0,
                [
                  [0.5, 0],
                  [0.36, 0.5],
                  [0.33, 4.6],
                  [0.42, 4.7],
                  [0.42, 5],
                  [0.26, 5],
                ],
                12,
                PALE,
                { flat: false },
              );
              if (!b.far)
                for (const y of [8.3, 8.8])
                  b.lathe(
                    0,
                    y,
                    0,
                    [
                      [0.36, 0],
                      [0.36, 0.14],
                    ],
                    10,
                    S.trim,
                    { flat: false },
                  );
              b.puff(0, 9.7, 0, 2);
            });
        b.at(-3.0, 0, 2.7, 0, () => {
          b.box(0, 0, 0, 0.7, 0.7, 0.5, OLIVE);
          if (!b.far)
            for (const x of [-0.2, 0, 0.2])
              b.lathe(
                x,
                0.7,
                0,
                [
                  [0.05, 0],
                  [0.08, 0.1],
                  [0.04, 0.35],
                ],
                6,
                '#7a4a36|0',
                { flat: false },
              );
        });
        pylon(b, 3.3, 2.7, 3.4);
        heap(b, 1.8, 2.9, 0.5, 0.45, COAL);
      },
    ],
    ww_barracks: [
      'Barracks',
      'build',
      [8, 7, 3],
      (b, S, k) => {
        pave(b, 0, 0.6, 7.6, 5.4, '#8a7d66|8');
        for (const [x, z] of [
          [-2.5, -1.9],
          [0, -1.9],
          [2.5, -1.9],
        ])
          b.at(x, 0, z, 0, () => {
            vault(b, 1.9, 2.8, 0, 1.45, [ZINC, OLIVE, ZINC][((x + 2.5) / 2.5) | 0], {
              n: 8,
              ends: [1, -1],
              end: wallOf(S),
              rib: STEEL,
              ribs: 4,
              rw: 0.05,
            });
            b.at(0, 0, 1.4, 0, () => {
              door(b, S, 0, 0.44, 0.8, { a: 0, m: S.shut });
              for (const s of [-1, 1]) wide(b, S, s * 0.52, 0.4, 0.3, 0.36, 1);
              b.light(0, 1, 0.2, 0.4);
            });
            if (!b.far) for (const s of [-1, 1]) b.at(s * 0.72, 0.85, 0.1, s * 0.9, () => b.box(0, 0, 0, 0.5, 0.4, 0.34, CON, { f: 'flrt' }));
            b.cyl(0.5, 1, -0.7, 0.06, 0.06, 0.8, 6, IRON);
            b.puff(0.5, 1.85, -0.7, 0.35);
          });
        flag(b, S, 0, 0, 1.2, 3.2, 1);
        lorry(b, -2.8, 1.5, 0.2);
        lorry(b, -1.8, 1.7, 0.2);
        bags(
          b,
          [
            [-0.9, 3.1],
            [-0.9, 2.5],
          ],
          3,
        );
        bags(
          b,
          [
            [0.9, 2.5],
            [0.9, 3.1],
          ],
          3,
        );
        b.box(1.6, 0, 2.7, 0.6, 1.1, 0.6, S.c1.replace('|6', '|1'));
        b.lathe(
          1.6,
          1.1,
          2.7,
          [
            [0.5, 0],
            [0, 0.35],
          ],
          4,
          TAR,
          { flat: true },
        );
        b.bar([-0.8, 0.75, 3.1], [1.2, 0.75, 3.1], 0.08, WHITE.replace('|0', '|1'));
        fence(
          b,
          [
            [-3.8, 1.2],
            [-3.8, 3.1],
            [-0.95, 3.1],
          ],
          0.7,
          STEEL,
          0.95,
          { p: 0.05, w: 0.03, rails: [0.4, 0.95] },
        );
        fence(
          b,
          [
            [1.95, 3.1],
            [3.8, 3.1],
            [3.8, 1.2],
          ],
          0.7,
          STEEL,
          0.95,
          { p: 0.05, w: 0.03, rails: [0.4, 0.95] },
        );
        if (!b.far) {
          net(b, 2.9, 1.15, 1.4, 1.5, 1.5);
          crate(b, 2.8, 0, 1.3, 0.4);
          crate(b, 3.2, 0, 1.5, 0.36, 0.4);
        }
      },
    ],
    ww_armoury: [
      'Armoury bunkers',
      'build',
      [7, 6, 2.8],
      (b, S, k) => {
        for (const x of [-1.8, 1.8])
          b.at(x, 0, -0.7, 0, () => {
            b.lathe(
              0,
              -0.1,
              -0.2,
              [
                [2.0, 0],
                [1.6, 0.9],
                [0.9, 1.6],
                [0, 1.85],
              ],
              10,
              GRASS,
              { soft: 1, flat: false },
            );
            b.slab(
              [
                [-1.4, 0],
                [1.4, 0],
                [1.4, 0.7],
                [0.9, 1.8],
                [-0.9, 1.8],
                [-1.4, 0.7],
              ],
              1.2,
              1.55,
              CON,
            );
            b.at(0, 0, 1.55, 0, () => {
              b.plate(0, 0, 1.2, 1.25, CON2, 0.02);
              b.plate(0, 0.02, 1.02, 1.15, OLIVE, 0.035);
              if (!b.far) {
                for (const y of [0.3, 0.8]) b.box(0, y, 0.05, 1, 0.07, 0.04, IRON);
                b.plate(0, 1.35, 0.5, 0.24, '#d8b03a|0', 0.02);
                b.box(0.75, 1.1, 0.06, 0.12, 0.14, 0.1, LAMP);
              }
              b.light(0.75, 1.1, 0.3, 0.6);
            });
            for (const s of [-1, 1])
              b.poly(
                s > 0
                  ? [
                      [1.4, 0, 2.4],
                      [1.4, 0, 1.5],
                      [1.4, 0.7, 1.5],
                      [1.4, 0.3, 2.4],
                    ]
                  : [
                      [-1.4, 0, 1.5],
                      [-1.4, 0, 2.4],
                      [-1.4, 0.3, 2.4],
                      [-1.4, 0.7, 1.5],
                    ],
                CON,
              );
            b.cyl(0, 1.6, -0.3, 0.12, 0.12, 0.5, 6, STEEL);
          });
        pave(b, 0, 2, 6.6, 1.6, CON2);
        for (let i = 0; i < 5; i++) {
          b.at(-0.5 + i * 0.24, 0.05, 1.7, 0, () =>
            b.lathe(
              0,
              0,
              0,
              [
                [0.09, 0],
                [0.09, 0.5],
                [0, 0.78],
              ],
              7,
              i % 2 ? OLIVE : '#8d7a45|9',
              { soft: 1, flat: false },
            ),
          );
        }
        for (const [x, z] of [
          [-2.9, 2.1],
          [-2.5, 2.2],
          [-2.7, 1.8],
        ])
          crate(b, x, 0, z, 0.36, x);
        crate(b, -2.7, 0.3, 2.05, 0.32);
        lorry(b, 2.5, 2.1, H);
        fence(
          b,
          [
            [-3.4, 2.9],
            [3.4, 2.9],
          ],
          0.75,
          STEEL,
          0.75,
          { p: 0.05, w: 0.03, rails: [0.3, 0.6, 0.95] },
        );
      },
    ],
    ww_soldierschool: [
      'Officers’ school',
      'build',
      [9, 7, 5.4],
      (b, S, k) => {
        pave(b, 0, 1.4, 8.6, 4, '#8a7d66|8');
        const m = wallOf(S);
        block(b, S, 0, -2.2, 7, 2.2, 2, 1.1, m, {
          nf: 7,
          nb: 7,
          ns: 2,
          ww: 0.56,
          wh: 0.52,
          win: { a: 0, cols: 2, e: 0.03, sill: 0 },
          skip: (i) => i === 3,
          top: { form: S.form === 'flat' ? 'flat' : 'hip', pitch: 0.55 },
        });
        b.box(0, 0, -1.6, 1.6, 3.7, 2, PALE, { f: 'fblrt' });
        b.at(0, 0, -0.6, 0, () => {
          door(b, S, 0, 0.8, 1.05, { a: 0, m: '#3f342c|9', steps: 2, y: 0.14, lamp: 1 });
          wide(b, S, 0, 1.5, 0.8, 1.1, 2, { sill: 0 });
          b.poly(
            [
              [-0.3, 3.2, 0.03],
              [0, 2.85, 0.03],
              [0.3, 3.2, 0.03],
              [0.22, 3.5, 0.03],
              [-0.22, 3.5, 0.03],
            ],
            GOLD,
          );
        });
        flag(b, S, 0, 3.7, -1.6, 1.6, 1);
        b.at(-3, 0, 1.8, 0, () => {
          b.box(0, 0, 0, 1.6, 1.1, 0.14, WOOD);
          for (const x of [-0.5, 0.5]) b.bar([x, 0, -0.5], [x, 1, 0], 0.07, WOOD);
        });
        b.at(-1.4, 0, 1.8, 0, () => {
          for (const x of [-0.4, 0.4]) for (const z of [-0.6, 0.6]) b.bar([x, 0, z], [x, 0.7, z], 0.07, WOOD);
          for (let i = 0; i < 5; i++) b.bar([-0.4, 0.7, (i - 2) * 0.3], [0.4, 0.7, (i - 2) * 0.3], 0.06, WOOD);
        });
        b.at(0.2, 0, 2.2, 0, () => {
          mast(b, 0, 0, 0, 0.36, 0.3, 2.2, 2, WOOD, 0.08);
          b.box(0, 2.2, 0, 0.9, 0.08, 0.9, WOOD);
        });
        for (const x of [1.8, 2.8, 3.8])
          b.at(x, 0, 2.9, PI, () => {
            b.box(0, 0, 0, 0.06, 0.4, 0.06, WOOD);
            b.poly(
              [
                [-0.18, 0.4, 0.04],
                [0.18, 0.4, 0.04],
                [0.2, 0.85, 0.04],
                [0.08, 0.95, 0.04],
                [0.07, 1.15, 0.04],
                [-0.07, 1.15, 0.04],
                [-0.08, 0.95, 0.04],
                [-0.2, 0.85, 0.04],
              ],
              '#3c3a36|0',
            );
            b.poly(
              [
                [-0.2, 0.85, 0.02],
                [-0.08, 0.95, 0.02],
                [-0.07, 1.15, 0.02],
                [0.07, 1.15, 0.02],
                [0.08, 0.95, 0.02],
                [0.2, 0.85, 0.02],
                [0.18, 0.4, 0.02],
                [-0.18, 0.4, 0.02],
              ],
              WHITE,
            );
          });
        bags(
          b,
          [
            [1.5, 0.6],
            [3.9, 0.6],
          ],
          2,
        );
        wire(b, -3.6, -0.8, 3);
        lorry(b, 3.3, -0.3, 0.1);
      },
    ],
    ww_station: [
      'Railway station',
      'build',
      [9, 7, 5.6],
      (b, S, k) => {
        const m = wallOf(S);
        b.at(0, 0, 1.6, 0, () => {
          b.box(0, 0, 0, 8, 1.7, 2, m, { f: 'fblr' });
          parapet(b, S, 8, 2, 1.7, S.trim, { h: 0.2 });
          b.lathe(
            0,
            0,
            0.1,
            [
              [1.5, 0],
              [1.5, 2.7],
            ],
            16,
            PALE,
            { flat: false },
          );
          b.lathe(
            0,
            2.7,
            0.1,
            [
              [1.62, 0],
              [1.62, 0.18],
              [0, 0.2],
            ],
            16,
            S.trim,
            { flat: false },
          );
          for (let i = 0; i < 7; i++) {
            const a = (i - 3) * 0.36;
            b.at(
              Math.sin(a) * 1.5,
              0,
              0.1 + Math.cos(a) * 1.5,
              a,
              () =>
                (Math.abs(i - 3) < 2 ? b.plate(0, 0, 0.42, 1.0, S.shut, 0.03) : wide(b, S, 0, 0.4, 0.34, 0.6, 1, { sill: 0 })) ||
                panes(b, [-0.2, 1.35, 0.02], [0.2, 1.35, 0.02], [0.2, 2.4, 0.02], [-0.2, 2.4, 0.02], 1, 2),
            );
          }
          b.lathe(
            0,
            1.08,
            0.1,
            [
              [1.5, 0],
              [2.0, 0.02],
              [2.0, 0.14],
              [1.5, 0.15],
            ],
            16,
            S.trim,
            { a0: -1.4, a1: 1.4, flat: false },
          );
          b.at(0, 0, 1.0, 0, () => {
            for (const s of [-1, 1]) wide(b, S, s * 2.75, 0.45, 2, 0.75, 5, { sill: 0 });
          });
          b.light(0, 0.9, 2, 1);
          b.box(3.2, 0, 0.1, 1, 4.8, 1, m, { f: 'fblrt' });
          for (const q of [0, H, PI, -H])
            b.at(3.2, 0, 0.1, q, () =>
              b.at(0, 0, 0.5, 0, () => {
                clock(b, 4.1, 0.34, 0.03);
                b.plate(0, 2, 0.2, 1.5, GLASS, 0.02, {
                  uv: [
                    [4.1, 4.1],
                    [4.4, 4.1],
                    [4.4, 5.6],
                    [4.1, 5.6],
                  ],
                });
              }),
            );
        });
        for (const z of [-0.5, -2.8]) {
          b.box(0, 0, z, 8.4, 0.26, 0.9, CON, { f: 'fblrt' });
          if (!b.far) for (let i = 0; i < 4; i++) b.box((i - 1.5) * 2.2, 0.26, z, 0.12, 1.2, 0.12, PALE, { f: 'fblr' });
          b.box(0, 1.46, z, 8, 0.1, 1.5, PALE, { f: 'fblrtu' });
        }
        rails(b, 0, -1.6, 8.6, H);
        b.at(-1.2, 0.1, -1.6, H, () => {
          const c = S.c1.replace('|6', '|9');
          b.box(0, 0.18, 0.1, 0.64, 0.2, 2.6, IRON);
          b.at(
            0,
            0.66,
            0.4,
            0,
            () =>
              b.lathe(
                0,
                -0.9,
                0,
                [
                  [0.29, 0],
                  [0.29, 1.6],
                  [0.16, 1.95],
                  [0, 2],
                ],
                10,
                c,
                { flat: false },
              ),
            H,
          );
          b.box(0, 0.36, -0.75, 0.66, 0.72, 0.62, c);
          b.box(0, 1.08, -0.75, 0.74, 0.06, 0.8, IRON);
          b.box(0, 0.3, -1.6, 0.62, 0.6, 0.9, c);
          b.box(0, 0.9, -1.6, 0.5, 0.1, 0.7, COAL, { in: 0.08 });
          b.lathe(
            0,
            0.92,
            1.0,
            [
              [0.09, 0],
              [0.08, 0.16],
            ],
            7,
            IRON,
            { flat: false },
          );
          b.puff(0, 1.2, 1.0, 1);
          if (!b.far) for (const s of [-1, 1]) for (const q of [-0.6, 0, 0.6]) wheel(b, s * 0.31, 0.22, q, 0.24, 0.05, '#8c2f26|9', { ry: H, sp: 0 });
          b.light(0, 0.7, 1.6, 0.8);
        });
        b.at(2.4, 0.1, -1.6, H, () => {
          b.box(0, 0.2, 0, 0.66, 0.85, 2.6, S.c2.replace('|6', '|9'));
          for (const s of [-1, 1])
            b.at(s * 0.33, 0, 0, s * H, () =>
              b.plate(0, 0.6, 2.3, 0.3, GLASS, 0.01, {
                uv: [
                  [4, 4],
                  [10, 4],
                  [10, 5],
                  [4, 5],
                ],
              }),
            );
        });
      },
    ],
    ww_factory: [
      'War factory',
      'build',
      [10, 8, 8],
      (b, S, k) => {
        const m = wallOf(S);
        b.box(0, 0, 0, 9.8, 0.03, 7.8, '#5d574e|8');
        b.at(-0.9, 0, -1, 0, () => {
          b.box(0, 0, 0, 7.4, 2.1, 5, m, { f: 'fblr' });
          saw(b, S, 7.4, 5, 2.1, 5, 0.85, m, { roof: camo[0] + '|9' });
          for (const [z, q] of [
            [2.5, 0],
            [-2.5, PI],
          ])
            b.at(0, 0, z, q, () => {
              for (const x of q ? [-2.4, 0, 2.4] : [-2.4, 2.4]) wide(b, S, x, 0.6, 2.1, 1.1, 5, { sill: 0 });
              if (!q) {
                b.plate(0, 0, 1.9, 1.8, PALE, 0.02);
                b.plate(0, 0, 1.7, 1.7, '#2b2724|0', 0.03);
                b.light(0, 1.1, 0.6, 1.5);
              }
            });
          b.at(-3.7, 0, 0, -H, () => wide(b, S, 0, 0.6, 3.8, 1.1, 9, { sill: 0 }));
        });
        block(b, S, 3.9, 0.9, 1.7, 3, 3, 1, PALE, {
          nf: 2,
          nb: 2,
          ns: 3,
          ww: 0.6,
          wh: 0.52,
          win: { a: 0, cols: 2, e: 0.03, sill: 0 },
          skip: () => true,
          top: { form: 'flat', cap: S.trim },
        });
        b.at(3.9, 0, 2.4, 0, () => door(b, S, 0, 0.8, 0.95, { a: 0, m: S.shut, hood: 1, lamp: 1 }));
        for (const x of [3.3, 4.3]) stack(b, x, -2.6, 0.36, 7.6, CON, { foot: 0, rings: 0, smoke: 1.9 });
        b.box(3.8, 0, -1.7, 1.8, 1.6, 1.2, m, { f: 'fblrt' });
        for (let i = 0; i < 3; i++)
          b.at(-2.8 + i * 1.5, 0.04, 2.7, 0.15, () => {
            for (const s of [-1, 1]) b.box(s * 0.36, 0, 0, 0.22, 0.34, 1.4, '#3b3a36|9', { in: 0.05 });
            b.box(0, 0.16, 0, 0.56, 0.3, 1.2, OLIVE, { in: 0.05 });
            b.box(0, 0.46, -0.05, 0.44, 0.24, 0.52, OLIVE, { in: 0.05 });
            b.bar([0, 0.58, 0.2], [0, 0.62, 1], 0.075, OLIVE);
          });
        flak(b, 3.9, 3.05, 1, 0.8);
        bags(
          b,
          [
            [2.4, 3.6],
            [3.4, 3.6],
          ],
          3,
        );
        for (const [x, z] of [
          [1.9, 2.4],
          [2.2, 2.6],
          [1.95, 2.8],
        ])
          drum(b, x, z);
      },
    ],
    ww_warehouse: [
      'Depot',
      'build',
      [7, 5, 3.6],
      (b, S, k) => {
        b.box(0, 0, -0.5, 6.4, 0.5, 3.7, CON2);
        b.box(0, 0.5, -0.7, 6, 1.5, 3, wallOf(S), { f: 'fblr' });
        b.at(0, 0, -0.7, 0, () => {
          roof(b, ZINC, {
            w: 6,
            d: 3,
            y: 2,
            prof: [
              [0, 0],
              [1.5, 0.75],
            ],
            wall: wallOf(S),
            ov: 0.12,
          });
          for (const x of [-1.6, 1.6])
            b.lathe(
              x,
              2.7,
              0,
              [
                [0.2, 0],
                [0.2, 0.2],
                [0.3, 0.24],
                [0, 0.42],
              ],
              7,
              STEEL,
              { flat: true },
            );
        });
        b.at(0, 0, 0.8, 0, () => {
          for (let i = 0; i < 3; i++) {
            b.plate((i - 1) * 1.95, 0.5, 1.2, 1.15, S.trim, 0.02);
            b.plate((i - 1) * 1.95, 0.52, 1.06, 1.06, i === 1 ? DARK : OLIVE2, 0.035);
            b.at((i - 1) * 1.95, 0, 0, 0, () => name(b, 0, 1.74, 0.6, S.c1.replace('|6', '|0')));
          }
          b.box(0, 1.98, 0.5, 6.2, 0.08, 1, TAR, { f: 'flrtu' });
          b.light(0, 1.6, 0.5, 0.9);
        });
        for (const [x, y, z] of [
          [-1, 0.5, 1.1],
          [0.4, 0.5, 1.05],
          [0.75, 0.5, 1.1],
          [0.55, 0.82, 1.08],
        ])
          crate(b, x, y, z, 0.36, x);
        lorry(b, -1.9, 1.9, PI);
        lorry(b, 1.9, 1.9, PI, S.c1.replace('|6', '|9'));
        for (const x of [2.9, 3.15]) drum(b, x, 1.7);
      },
    ],
    // ---- the airfield: strips join end to end along x
    ww_runway: [
      'Runway',
      'build',
      [8, 5, 0.1],
      (b, S, k) => {
        b.box(0, 0, 0, 8, 0.05, 4.4, ASPH, { f: 'fbt' });
        for (const z of [-2.35, 2.35]) b.box(0, 0, z, 8, 0.035, 0.3, CON2, { f: 'fbt' });
        for (let i = 0; i < 3; i++)
          b.poly(
            [
              [-3.4 + i * 2.67, 0.06, 0.1],
              [-1.9 + i * 2.67, 0.06, 0.1],
              [-1.9 + i * 2.67, 0.06, -0.1],
              [-3.4 + i * 2.67, 0.06, -0.1],
            ],
            WHITE,
          );
        if (!b.far)
          for (const z of [-2.35, 2.35])
            for (const x of [-3, -1, 1, 3]) {
              b.box(x, 0.03, z, 0.1, 0.1, 0.1, LAMP);
            }
        for (const x of [-3, 1]) for (const z of [-2.35, 2.35]) b.light(x, 0.2, z, 0.35);
      },
      {
        family: 'runway',
        join: [
          { x: -4, z: 0, ry: 0 },
          { x: 4, z: 0, ry: 0 },
        ],
        flat: 1,
      },
    ],
    ww_runway_end: [
      'Runway end',
      'build',
      [6, 5, 0.1],
      (b, S, k) => {
        b.box(0, 0, 0, 6, 0.05, 4.4, ASPH, { f: 'fbtr' });
        for (const z of [-2.35, 2.35]) b.box(0, 0, z, 6, 0.035, 0.3, CON2, { f: 'fbtr' });
        for (let i = 0; i < 6; i++) {
          const z = (i - 2.5) * 0.66;
          b.poly(
            [
              [0.8, 0.06, z + 0.18],
              [2.5, 0.06, z + 0.18],
              [2.5, 0.06, z - 0.18],
              [0.8, 0.06, z - 0.18],
            ],
            WHITE,
          );
        }
        b.poly(
          [
            [-2.4, 0.06, 0.1],
            [-0.9, 0.06, 0.1],
            [-0.9, 0.06, -0.1],
            [-2.4, 0.06, -0.1],
          ],
          WHITE,
        );
        for (const z of [-2, -0.7, 0.7, 2]) {
          b.box(2.85, 0.04, z, 0.1, 0.1, 0.1, LAMP);
          b.light(2.85, 0.2, z, 0.4);
        }
      },
      { family: 'runway', join: [{ x: -3, z: 0, ry: 0 }], flat: 1 },
    ],
    ww_airfield: [
      'Airfield tower',
      'build',
      [7, 6, 5.4],
      (b, S, k) => {
        pave(b, 0, 0.6, 6.8, 4.6, CON2);
        b.at(-1, 0, -1.2, 0, () => {
          b.box(0, 0, 0, 4, 1.15, 2.4, PALE, { f: 'fblr' });
          parapet(b, S, 4, 2.4, 1.15, S.trim, { h: 0.16 });
          b.box(0, 1.15, 0, 2.5, 1.1, 1.9, PALE, { f: 'fblr' });
          b.at(0, 0, 0, 0, () => parapet(b, S, 2.5, 1.9, 2.25, S.trim, { h: 0.12 }));
          for (const [z, q] of [
            [1.2, 0],
            [-1.2, PI],
          ])
            b.at(0, 0, z, q, () => {
              wide(b, S, -1.1, 0.4, 1.3, 0.5, 4, { sill: 0 });
              wide(b, S, 1.1, 0.4, 1.3, 0.5, 4, { sill: 0 });
              if (!q) door(b, S, 0, 0.5, 0.85, { a: 0, m: S.shut, lamp: 1 });
            });
          b.at(0, 0, 0.95, 0, () => wide(b, S, 0, 1.5, 2, 0.52, 6, { sill: 0 }));
          b.lathe(
            0,
            2.27,
            0,
            [
              [0.98, 0],
              [0.98, 0.3],
              [0.9, 0.3],
            ],
            8,
            PALE,
            { flat: true },
          );
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * 2 * PI;
            b.at(Math.sin(a) * 0.86, 2.57, Math.cos(a) * 0.86, a, () =>
              panes(b, [-0.35, 0, 0], [0.35, 0, 0], [0.4, 0.6, 0.12], [-0.4, 0.6, 0.12], 1, 1),
            );
          }
          b.lathe(
            0,
            3.15,
            0,
            [
              [1.14, 0],
              [1.14, 0.1],
              [0, 0.24],
            ],
            8,
            S.trim,
            { flat: true },
          );
          b.light(0, 3, 1.2, 1);
          b.cyl(0.3, 3.3, 0, 0.03, 0.02, 1.6, 4, STEEL);
          if (!b.far) for (const y of [4.1, 4.5]) b.bar([0.05, y, 0], [0.55, y, 0], 0.03, STEEL);
          b.part('radar', 'rotor', [-0.35, 3.75, 0], 'y', (p) => {
            p.box(0, -0.4, 0, 0.07, 0.4, 0.07, STEEL);
            p.box(0, 0, 0, 0.9, 0.34, 0.06, STEEL);
          });
        });
        b.at(2.2, 0, -1, 0, () => {
          for (const z of [-0.8, 0.8]) {
            b.at(
              0,
              0.62,
              z,
              0,
              () =>
                b.lathe(
                  0,
                  -0.75,
                  0,
                  [
                    [0, -0.1],
                    [0.45, 0],
                    [0.45, 1.5],
                    [0, 1.6],
                  ],
                  10,
                  z > 0 ? S.c1.replace('|6', '|9') : STEEL,
                  { flat: false },
                ),
              0,
              H,
            );
            for (const x of [-0.5, 0.5]) b.box(x, 0, z, 0.14, 0.3, 0.7, CON);
          }
        });
        b.cyl(-2.9, 0, 1.6, 0.035, 0.025, 1.9, 5, WHITE);
        b.part('windsock', 'flag', [-2.9, 1.8, 1.6], 'y', (p) => {
          for (let i = 0; i < 4; i++)
            p.at(
              i * 0.22,
              -i * 0.025,
              0,
              0,
              () =>
                p.lathe(
                  0,
                  0,
                  0,
                  [
                    [0.16 - i * 0.022, 0],
                    [0.138 - i * 0.022, 0.22],
                  ],
                  6,
                  i % 2 ? '#d9d5c8|6' : '#c8552a|6',
                  { flat: false },
                ),
              0,
              -H,
            );
        });
        searchlight(b, 2.6, 0, 1.8);
        lorry(b, 0.6, 1.4, H, '#8a3a2c|9');
        b.at(-1.2, 0.05, 1.7, 0, () => {
          for (const [q, m] of [
            [0.5, WHITE],
            [0.36, CON2],
          ])
            b.lathe(
              0,
              q === 0.5 ? 0 : 0.004,
              0,
              [
                [q, 0],
                [0, 0.002],
              ],
              12,
              m,
              { flat: true },
            );
        });
        fence(
          b,
          [
            [-3.3, 2.8],
            [3.3, 2.8],
          ],
          0.4,
          WHITE.replace('|0', '|1'),
          0.9,
        );
      },
    ],
    ww_hangar: [
      'Hangar',
      'build',
      [8, 7, 4.4],
      (b, S, k) => {
        b.at(0, 0, -0.5, 0, () => {
          b.box(0, 0, 0, 7, 0.04, 6.6, CON2);
          vault(b, 7, 5.4, 0.7, 2.9, camo[0] + '|9|0.6', { n: 10, ends: [-1], end: ZINC, rib: camo[2] + '|9', ribs: 6, rw: 0.12 });
          for (const s of [-1, 1]) {
            b.box(s * 3.5, 0, 0, 0.3, 0.85, 5.4, CON, { f: 'fblrt' });
          }
          b.at(0, 0, 2.7, 0, () => {
            const p = Array.from({ length: 11 }, (_, i) => {
              const q = (i / 10) * PI;
              return [Math.cos(q) * 3.5, 0.7 + Math.sin(q) * 2.9];
            });
            b.poly(
              [[3.5, 0], ...p, [-3.5, 0]].map((q) => [...q, -0.35]),
              '#262422|0',
            );
            b.slab(
              [...p, [-3.5, 2.05], [3.5, 2.05]].filter((q) => q[1] >= 2.05),
              -0.12,
              0,
              camo[1] + '|9',
            );
            name(b, 0, 2.55, 2.4, WHITE, 0.03);
            for (const s of [-1, 1]) {
              b.box(s * 2.9, 0, 0.12, 1.3, 2.1, 0.1, S.c1.replace('|6', '|9'));
              if (!b.far) b.at(s * 2.9, 0, 0.17, 0, () => panes(b, [-0.5, 1.4, 0.01], [0.5, 1.4, 0.01], [0.5, 1.8, 0.01], [-0.5, 1.8, 0.01], 3, 1));
            }
            b.light(0, 1.6, 0.2, 1.8);
          });
          b.at(0, 0, 2.2, 0, () => {
            b.at(
              0,
              0.75,
              0,
              0,
              () =>
                b.lathe(
                  0,
                  -1.9,
                  0,
                  [
                    [0.06, 0],
                    [0.26, 1],
                    [0.32, 2],
                    [0.26, 2.55],
                    [0, 2.62],
                  ],
                  9,
                  OLIVE,
                  { flat: false },
                ),
              H,
            );
            b.box(0, 0.66, 0.25, 4, 0.09, 0.72, OLIVE);
            b.box(0, 0.78, -1.7, 1.3, 0.06, 0.36, OLIVE);
            b.box(0, 0.78, -1.72, 0.06, 0.55, 0.36, S.c1.replace('|6', '|9'));
            b.box(0, 0.98, 0.05, 0.24, 0.2, 0.55, '#6f8890|9', { in: 0.05 });
            for (const s of [-1, 1]) {
              b.bar([s * 0.7, 0.66, 0.4], [s * 0.7, 0.2, 0.45], 0.06, STEEL);
              wheel(b, s * 0.7, 0.16, 0.45, 0.16, 0.07, '#2a2826|0', { ry: H, sp: 0 });
            }
            b.part('propeller', 'rotor', [0, 0.75, 0.76], 'z', (p) => {
              p.box(0, -0.6, 0, 0.09, 1.2, 0.03, '#3a3531|0');
              p.lathe(
                0,
                -0.07,
                0,
                [
                  [0.07, 0],
                  [0, 0.14],
                ],
                6,
                S.c2.replace('|6', '|9'),
                { flat: false },
              );
            });
          });
        });
        for (const [x, z] of [
          [-3.3, 3],
          [-3.1, 2.75],
          [3.3, 2.9],
        ])
          drum(b, x, z, x < -3.2 ? RED.replace('|0', '|9') : OLIVE);
        bags(
          b,
          [
            [3, 3.2],
            [3.7, 3.2],
          ],
          2,
        );
      },
    ],
    // ---- bunkers, trenches, wire, blocks: 4 long, enemy at +z
    ww_wall: [
      'Concrete wall',
      'wall',
      [4, 2, 2.4],
      (b, S, k) => {
        wall(b, S, [
          [-2, 0],
          [2, 0],
        ]);
        b.at(0, 0, 0.6, 0, () => {
          slit(b, -0.95, 1.65);
          slit(b, 0.95, 1.65);
          camoSpots(b, [
            [-1.2, 1.18, 1.1, 0.42, 0.015],
            [0.2, 1.2, 0.8, 0.8, 0.015],
            [1.4, 1.17, 0.9, 0.36, 0.015],
          ]);
        });
        for (const x of [-1.95, 1.95]) if (!b.far) b.box(x, 0, -0.02, 0.09, 2.36, 1.2, CON2, { f: 'lrt' });
      },
      { join: JW },
    ],
    ww_corner: [
      'Concrete wall corner',
      'wall',
      [4, 4, 3.6],
      (b, S, k) => {
        wall(b, S, [
          [-3, 0],
          [0, 0],
          [0, -3],
        ]);
        b.lathe(
          0,
          -0.3,
          0,
          [
            [1.5, 0],
            [1.35, 1.4],
            [1.35, 2.7],
            [1.45, 2.75],
            [1.45, 3.05],
            [1.1, 3.4],
            [0, 3.45],
          ],
          12,
          CON,
          { flat: false },
        );
        for (const a of [-0.3, H / 2, H + 0.3]) b.at(0, 0, 0, a, () => b.at(0, 0, 1.33, 0, () => slit(b, 0, 1.8, 0.7)));
        if (!b.far)
          for (const a of [0.3, 1.3, 2.4]) b.at(Math.sin(a) * 1.36, 1.0, Math.cos(a) * 1.36, a, () => camoSpots(b, [[0, 0, 0.7, 0.5, 0.05]]));
        searchlight(b, 0, 3.12, 0);
      },
      {
        join: [
          { x: -3, z: 0, ry: 0 },
          { x: 0, z: -3, ry: H },
        ],
      },
    ],
    ww_gate: [
      'Checkpoint',
      'wall',
      [4, 4, 3.2],
      (b, S, k) => {
        for (const s of [-1, 1])
          wall(
            b,
            S,
            s < 0
              ? [
                  [-2, 0],
                  [-1.25, 0],
                ]
              : [
                  [1.25, 0],
                  [2, 0],
                ],
          );
        for (const s of [-1, 1]) {
          b.box(s * 1.35, 0, -0.1, 0.7, 2.7, 1.9, CON, { f: 'fblrt' });
          b.at(s * 1.35, 0, 0.85, 0, () => slit(b, 0, 1.6, 0.36));
          searchlight(b, s * 1.35, 2.7, 0.2);
        }
        b.box(0, 2.35, -0.1, 2.2, 0.35, 1.5, CON2, { f: 'fbtu' });
        for (const s of [-1, 1])
          b.part(s < 0 ? 'door1' : 'door2', 'door', [s * 1.0, 0, 0.3], 'y', (p) => {
            p.box(-s * 0.5, 0.06, 0, 0.98, 2.15, 0.1, OLIVE);
            if (!p.far) for (const y of [0.4, 1.7]) p.box(-s * 0.5, y, 0.06, 0.94, 0.1, 0.05, IRON);
          });
        b.at(0, 0, 1.6, 0, () => {
          b.box(-1.15, 0, 0, 0.2, 0.75, 0.2, CON);
          b.part('barrier', 'door', [-1.15, 0.7, 1.6 * 0], 'z', (p) => {
            for (let i = 0; i < 6; i++) p.box(0.2 + i * 0.4, 0, 0, 0.4, 0.09, 0.09, i % 2 ? WHITE : RED);
          });
        });
        bags(
          b,
          [
            [-1.9, 1.7],
            [-1.35, 1.7],
          ],
          3,
        );
        b.at(0, 0, 0.66, 0, () => name(b, 0, 2.43, 1.2, '#d8b03a|0'));
      },
      { join: JW },
    ],
    ww_trench: [
      'Trench',
      'wall',
      [4, 3.4, 0.9],
      (b, S, k) => {
        trench(b, [
          [-2, 0],
          [2, 0],
        ]);
      },
      { family: 'trench', join: JW },
    ],
    ww_trench_bend: [
      'Trench with a bend',
      'wall',
      [4, 5, 0.9],
      (b, S, k) => {
        trench(
          b,
          [
            [-2, 0],
            [-1.1, 0],
            [-0.6, 1],
            [0.6, 1],
            [1.1, 0],
            [2, 0],
          ],
          { back: 0 },
        );
        crate(b, 0, 0.02, 0.75, 0.24, 0.2);
      },
      { family: 'trench', join: JW },
    ],
    ww_trench_corner: [
      'Trench corner',
      'wall',
      [4, 4, 0.9],
      (b, S, k) => {
        trench(b, [
          [-2, 0],
          [0, 0],
          [0, -2],
        ]);
        b.bar([-0.1, 0, 0.1], [-0.1, 1.2, 0.1], 0.05, WOOD);
        b.box(-0.1, 0.95, 0.13, 0.5, 0.2, 0.04, WOOD);
      },
      {
        family: 'trench',
        join: [
          { x: -2, z: 0, ry: 0 },
          { x: 0, z: -2, ry: H },
        ],
      },
    ],
    ww_trench_end: [
      'Trench end',
      'wall',
      [3, 3.4, 0.9],
      (b, S, k) => {
        trench(b, [
          [-1.5, 0],
          [0.6, 0],
        ]);
        b.poly(
          [
            [0.6, 0.5, 1.15],
            [1.4, 0, 1.3],
            [1.4, 0, -1.2],
            [0.6, 0.44, -0.95],
          ],
          GRASS,
        );
        b.poly(
          [
            [0.6, 0, 1.75],
            [1.4, 0, 1.3],
            [0.6, 0.5, 1.15],
          ],
          GRASS,
        );
        b.poly(
          [
            [1.4, 0, -1.2],
            [0.6, 0, -1.55],
            [0.6, 0.44, -0.95],
          ],
          GRASS,
        );
        b.box(0.75, 0, 0, 0.3, 0.6, 2, EARTH);
        bags(
          b,
          [
            [0.72, 0.9],
            [0.72, -0.8],
          ],
          2,
          { y: 0.52 },
        );
      },
      { family: 'trench', join: [{ x: -1.5, z: 0, ry: 0 }] },
    ],
    ww_trench_gun: [
      'Trench with a gun nest',
      'wall',
      [4, 4, 1.6],
      (b, S, k) => {
        trench(b, [
          [-2, 0],
          [2, 0],
        ]);
        bags(
          b,
          [
            [-0.95, 0.75],
            [-0.75, 1.35],
            [0.75, 1.35],
            [0.95, 0.75],
          ],
          4,
          { y: 0.4 },
        );
        b.part('gun', 'turret', [0, 1.02, 1.05], 'y', (p) => {
          p.bar([0, 0.05, -0.3], [0, 0.05, 0.75], 0.11, IRON, { cap: 1 });
          p.box(0, -0.05, -0.15, 0.14, 0.18, 0.4, OLIVE);
          p.poly(
            [
              [-0.24, -0.1, 0.12],
              [0.24, -0.1, 0.12],
              [0.22, 0.3, 0.06],
              [-0.22, 0.3, 0.06],
            ],
            OLIVE,
          );
          for (const q of [-0.25, 0.25]) p.bar([0, 0, 0], [q, -0.5, -0.2], 0.05, IRON);
        });
        if (!b.far) {
          net(b, 0, 1.55, 0.3, 2, 1.7);
        }
        crate(b, 1.4, 0.03, 0, 0.26);
        crate(b, 1.4, 0.25, 0, 0.22, 0.4);
      },
      { family: 'trench', join: JW },
    ],
    ww_trench_dugout: [
      'Trench with a shelter',
      'wall',
      [4, 5, 1.4],
      (b, S, k) => {
        trench(
          b,
          [
            [-2, 0],
            [2, 0],
          ],
          { back: 0 },
        );
        b.lathe(
          0,
          0,
          -1.5,
          [
            [1.35, 0],
            [1.05, 0.7],
            [0.55, 1.1],
            [0, 1.2],
          ],
          9,
          GRASS,
          { soft: 1, flat: false },
        );
        b.box(0, 0, -0.75, 1.3, 1, 0.5, WOOD);
        b.at(0, 0, -0.5, 0, () => {
          b.plate(0, 0.02, 0.6, 0.78, DARK, 0.02);
          for (const x of [-0.38, 0.38]) b.box(x, 0, 0.04, 0.12, 0.9, 0.12, WOOD);
          b.box(0, 0.85, 0.05, 1, 0.14, 0.16, WOOD);
          b.box(0.5, 0.6, 0.08, 0.08, 0.12, 0.08, LAMP);
          b.light(0.5, 0.7, 0.2, 0.6);
        });
        b.cyl(0.4, 0.9, -1.6, 0.05, 0.05, 0.5, 6, IRON);
        b.puff(0.4, 1.45, -1.6, 0.35);
        bags(
          b,
          [
            [-0.65, -0.6],
            [0.65, -0.6],
          ],
          1,
          { y: 1 },
        );
      },
      { family: 'trench', join: JW },
    ],
    ww_wire: [
      'Barbed wire',
      'wall',
      [4, 1, 0.9],
      (b, S, k) => {
        wire(b, -2, 2);
        stakes(b, [-1.5, 0, 1.5]);
      },
      { family: 'wire', join: JW },
    ],
    ww_wire_post: [
      'Barbed wire end',
      'wall',
      [2, 1, 0.9],
      (b, S, k) => {
        wire(b, -1, 0.9);
        stakes(b, [-0.4, 0.85]);
      },
      { family: 'wire', join: [{ x: -1, z: 0, ry: 0 }] },
    ],
    ww_teeth: [
      'Tank blocks',
      'wall',
      [4, 3, 0.9],
      (b, S, k) => {
        b.box(0, 0, 0, 4, 0.1, 2.7, CON2, { f: 'fbt' });
        for (const [j, z] of [
          [0, 0.9],
          [1, 0],
          [0, -0.9],
        ])
          for (let i = 0; i < 4 + j * 0; i++) {
            const x = -1.5 + i * 1 + (j ? 0.5 : 0);
            if (x < 1.9)
              b.lathe(
                x,
                0.08,
                z,
                [
                  [0.42, 0],
                  [0.36, 0.12],
                  [0.13, 0.78 + (z > 0 ? 0 : 0.1)],
                  [0, 0.8 + (z > 0 ? 0 : 0.1)],
                ],
                4,
                CON,
                { flat: true },
              );
          }
      },
      { family: 'teeth', join: JW },
    ],
    ww_hedgehog: [
      'Steel crosses',
      'wall',
      [4, 2, 1.1],
      (b, S, k) => {
        for (const [x, z, a] of [
          [-1.4, 0.2, 0.3],
          [0, -0.3, 1.1],
          [1.4, 0.25, 0.7],
        ])
          b.at(x, 0.5, z, a, () => {
            const l = 0.72;
            for (const d of [
              [1, 1, 1],
              [-1, 1, 0.9],
              [0.1, 1, -1.2],
            ]) {
              const q = Math.hypot(...d),
                v = d.map((e) => (e / q) * l);
              b.bar([-v[0], -v[1], -v[2]], v, 0.13, '#5a3f33|9', { cap: 1, h: 0.13 });
            }
          });
      },
    ],
    ww_bunker: [
      'Bunker',
      'wall',
      [4, 4, 2.2],
      (b, S, k) => {
        b.lathe(
          0,
          -0.2,
          0,
          [
            [2.0, 0],
            [1.75, 0.9],
          ],
          8,
          GRASS,
          { flat: true },
        );
        b.lathe(
          0,
          0.2,
          0,
          [
            [1.55, 0],
            [1.5, 1.2],
            [1.72, 1.25],
            [1.72, 1.6],
            [1.4, 1.85],
            [0, 1.95],
          ],
          8,
          CON,
          { flat: true },
        );
        for (let i = 0; i < 3; i++)
          b.at(0, 0, 0, (i - 1) * (PI / 4), () =>
            b.at(0, 0, 1.52 * Math.cos(PI / 8), 0, () => {
              slit(b, 0, 0.98, 0.72);
              if (i === 1) b.bar([0, 1.08, 0], [0, 1.08, 0.7], 0.07, IRON, { cap: 1 });
            }),
          );
        b.at(0, 0, 0, PI, () =>
          b.at(0, 0, 1.42, 0, () => {
            b.box(0, 0, 0.3, 1.1, 1.3, 0.6, CON2);
            b.plate(0, 0, 0.6, 1, OLIVE, 0.62);
          }),
        );
        if (!b.far)
          for (const [x, z] of [
            [-0.5, 0.4],
            [0.6, 0.3],
            [0, -0.6],
          ])
            b.lathe(
              x,
              2.1,
              z,
              [
                [0.42, 0],
                [0, 0.05],
              ],
              6,
              camo[(x * 2 + 3) | (0 % 3)] ? camo[Math.abs((x * 2) | 0) % 3] + '|7' : GRASS,
              { flat: true },
            );
        b.cyl(0.5, 2.05, -0.4, 0.05, 0.05, 0.4, 5, IRON);
        bags(
          b,
          [
            [-1.7, 1.25],
            [-0.75, 1.9],
            [0.75, 1.9],
            [1.7, 1.25],
          ],
          2,
          { y: 0.02 },
        );
      },
    ],
    ww_gun_bunker: [
      'Turret bunker',
      'wall',
      [5, 5, 3],
      (b, S, k) => {
        b.lathe(
          0,
          -0.3,
          0,
          [
            [2.5, 0],
            [2.3, 1.2],
            [2.1, 1.5],
            [1.6, 1.6],
            [0, 1.62],
          ],
          12,
          CON,
          { flat: false },
        );
        b.lathe(
          0,
          1.3,
          0,
          [
            [1.45, 0],
            [1.4, 0.18],
          ],
          14,
          IRON,
          { flat: false },
        );
        b.part('turret', 'turret', [0, 1.46, 0], 'y', (p) => {
          p.lathe(
            0,
            0,
            0,
            [
              [1.3, 0],
              [1.25, 0.55],
              [0.9, 0.85],
              [0, 0.95],
            ],
            12,
            OLIVE,
            { flat: false },
          );
          p.box(0, 0.1, 1.05, 1.2, 0.5, 0.4, OLIVE, { in: 0.05 });
          for (const x of [-0.3, 0.3])
            p.at(
              x,
              0.38,
              1.1,
              0,
              () =>
                p.lathe(
                  0,
                  0,
                  0,
                  [
                    [0.16, 0],
                    [0.13, 0.7],
                    [0.09, 0.75],
                    [0.085, 2],
                    [0.05, 2],
                  ],
                  8,
                  '#4a4f44|9',
                  { flat: false },
                ),
              H - 0.12,
            );
          p.cyl(-0.5, 0.75, -0.3, 0.2, 0.18, 0.2, 8, OLIVE);
        });
        b.at(0, 0, 0, PI, () =>
          b.at(0, 0, 2.1, 0, () => {
            b.box(0, 0, 0.1, 1.1, 1.25, 0.6, CON2);
            b.plate(0, 0, 0.6, 1, OLIVE, 0.42);
            b.light(0, 1.1, 0.7, 0.5);
          }),
        );
        if (!b.far)
          for (let i = 0; i < 5; i++) {
            const a = (i - 2) * 0.5;
            b.at(Math.sin(a) * 2.32, 0.15, Math.cos(a) * 2.32, a, () => camoSpots(b, [[0, 0.05 * (i % 2), 0.9, 0.6, 0.08]]));
          }
      },
    ],
    ww_flak: [
      'Anti-aircraft gun',
      'wall',
      [4, 4, 2.4],
      (b, S, k) => {
        const n = 8,
          p = Array.from({ length: n + 1 }, (_, i) => {
            const a = PI + 0.4 + (i / n) * (2 * PI - 0.8);
            return [Math.sin(a) * 1.65, Math.cos(a) * 1.65];
          });
        bags(b, p, 4);
        b.lathe(
          0,
          0,
          0,
          [
            [1.5, 0],
            [1.5, 0.06],
            [0, 0.06],
          ],
          10,
          CON2,
          { flat: true },
        );
        flak(b, 0, 0.06, 0, 1.15);
        crate(b, -1, 0.06, -0.6, 0.34, 0.5);
        crate(b, 1, 0.06, -0.6, 0.34, 1);
        if (!b.far)
          for (let i = 0; i < 3; i++)
            b.lathe(
              0.9 + i * 0.13,
              0.06,
              0.5,
              [
                [0.05, 0],
                [0.05, 0.3],
                [0, 0.45],
              ],
              5,
              GOLD,
              { flat: false },
            );
      },
    ],
    // ---------------------------------------------------------------- three great works
    ww_great_dam: [
      'Great dam and war works',
      'great',
      [20, 16, 11],
      (b, S, k) => {
        const n = b.far ? 5 : 12,
          R = 13,
          A = 0.62,
          P = (i, r = R) => {
            const a = -A + (i / n) * 2 * A;
            return [Math.sin(a) * r, 8.2 - Math.cos(a) * r];
          },
          path = Array.from({ length: n + 1 }, (_, i) => P(i)).map(([x, z]) => [x, z]); // the wall bends against the water behind it
        b.sweep(
          path,
          [
            [4.2, 0],
            [3.0, 1.6],
            [1.3, 5.4],
            [0.8, 7.6],
            [0.95, 7.7],
            [0.95, 8],
            [-0.75, 8],
            [-0.75, 7.7],
            [-0.6, 7.6],
            [-0.6, 0],
          ],
          [CON, CON, CON, PALE, PALE, ASPH, PALE, PALE, CON2],
          { end: '#7f7a70|10' },
        );
        const at = (i, r, fn) => {
          const a = -A + (i / 12) * 2 * A;
          b.at(Math.sin(a) * r, 0, 8.2 - Math.cos(a) * r, -a, fn);
        };
        // water behind, high up, held by the shore
        const w = Array.from({ length: 7 }, (_, i) => {
          const a = -A + (i / 6) * 2 * A;
          return [Math.sin(a) * (R + 0.55), 8.2 - Math.cos(a) * (R + 0.55)];
        });
        b.poly([[-9.4, 6.9, -7.6], ...w.map(([x, z]) => [x, 6.9, z]), [9.4, 6.9, -7.6]], '#2f4d57|9');
        b.poly(
          [
            [9.4, 0, -7.6],
            [-9.4, 0, -7.6],
            [-9.4, 6.9, -7.6],
            [9.4, 6.9, -7.6],
          ],
          '#837d72|10',
        );
        for (const s of [-1, 1]) {
          const q = [
            [s * 9.4, 0, -2.2],
            [s * 9.4, 0, -7.6],
            [s * 9.4, 7.9, -7.6],
            [s * 9.4, 7.9, -2.2],
          ];
          b.poly(s > 0 ? q : q.reverse(), '#837d72|10');
          for (const [x, z, r, h] of [
            [8.6, -1.2, 2.0, 7.4],
            [9, 1, 1.5, 4.4],
            [8.9, -4.6, 1.5, 8.4],
          ])
            b.lathe(
              s * x,
              0,
              z,
              [
                [r, 0],
                [r * 0.86, h * 0.4],
                [r * 0.55, h * 0.8],
                [0, h],
              ],
              7,
              z > 0 ? '#7b766b|10' : '#8a8478|10',
              { flat: true },
            );
        }
        // spillways with falling water, towers and gates on top
        for (const i of [4, 6, 8])
          at(i, R - 0.95, () => {
            const q = [
              [0.28, 7.2],
              [0.55, 5.4],
              [2.25, 1.62],
              [3.45, 0.1],
            ];
            for (let j = 0; j < 3; j++)
              b.poly(
                [
                  [-0.6, q[j + 1][1], q[j + 1][0] - 0.1],
                  [0.6, q[j + 1][1], q[j + 1][0] - 0.1],
                  [0.6, q[j][1], q[j][0] - 0.1],
                  [-0.6, q[j][1], q[j][0] - 0.1],
                ],
                '#b9c8c9|9',
              );
            b.lathe(
              0,
              0,
              3.5,
              [
                [1, 0],
                [0.7, 0.3],
                [0, 0.45],
              ],
              8,
              '#bccaca|7',
              { soft: 1, flat: false },
            );
            for (const s of [-1, 1]) {
              const g = [
                [s * 0.72, 7.4, 0.1],
                [s * 0.72, 5.4, 0.75],
                [s * 0.72, 1.62, 2.4],
                [s * 0.72, 0, 3.6],
              ];
              for (let j = 0; j < 3; j++) b.bar(g[j], g[j + 1], 0.24, PALE, { h: 0.5 });
            }
          });
        for (const i of [1.4, 5, 7, 10.6])
          at(i, R - 0.1, () => {
            b.box(0, 7.4, 0, 1.3, 2.3, 1.9, PALE, { f: 'fblrt' });
            b.box(0, 9.7, 0, 0.9, 0.5, 1.3, S.trim, { f: 'fblrt' });
            for (const [z, q] of [
              [0.95, 0],
              [-0.95, PI],
            ])
              b.at(0, 0, z, q, () => {
                for (const x of [-0.5, 0.5]) b.box(x, 7.0, 0.06, 0.16, 2.8, 0.12, S.trim, { f: 'flrt' });
                b.plate(0, 8.2, 0.42, 1.2, GLASS, 0.02, {
                  uv: [
                    [4, 4],
                    [5, 4],
                    [5, 5.6],
                    [4, 5.6],
                  ],
                });
              });
            if (i === 5 || i === 7) flag(b, S, 0, 10.2, 0, 1.4, 1);
            b.light(0, 8.4, 1.4, 1);
          });
        at(6, R - 0.6, () => {
          b.box(0, 7.55, 0.38, 2.5, 0.8, 0.12, S.c1.replace('|6', '|9'));
          b.lathe(
            0,
            7.95,
            0.46,
            [
              [0.34, 0],
              [0, 0.02],
            ],
            10,
            GOLD,
          );
        });
        if (!b.far)
          for (let i = 0; i <= 12; i += 2)
            at(i, R - 0.75, () => {
              b.bar([0, 8, 0], [0, 8.6, 0], 0.05, IRON);
              b.box(0, 8.6, 0, 0.12, 0.12, 0.12, LAMP);
            });
        // power house at the foot
        b.at(-3.9, 0, 2.6, 0.1, () => {
          b.box(0, 0, 0, 4.8, 2, 2, PALE, { f: 'fblr' });
          parapet(b, S, 4.8, 2, 2, S.trim, { h: 0.22 });
          b.at(0, 0, 1, 0, () => {
            for (let i = 0; i < 5; i++)
              b.plate((i - 2) * 0.92, 0.45, 0.6, 1.25, GLASS, 0.02, {
                uv: [
                  [4, 4],
                  [6, 4],
                  [6, 6],
                  [4, 6],
                ],
              });
            for (let i = 0; i < 6; i++) b.box((i - 2.5) * 0.92, 0, 0.06, 0.2, 2.1, 0.12, S.trim, { f: 'flrt' });
          });
          for (const x of [-1.5, 0, 1.5]) b.bar([x, 0.9, -0.9], [x, 3.6, -2.4], 0.5, '#6e4334|9');
          b.light(0, 1.2, 1.4, 1.6);
        });
        for (const [x, z] of [
          [-7.4, 3.4],
          [-7.4, 6.2],
        ])
          pylon(b, x, z, 4.2);
        if (!b.far) for (const x of [-0.6, 0.6]) b.bar([-7.4 + x, 3.98, 3.4], [-7.4 + x, 3.98, 6.2], 0.02, DARK);
        // the river
        b.poly(
          [
            [-1.8, 0.05, 3.2],
            [-1.5, 0.05, 7.9],
            [1.7, 0.05, 7.9],
            [2.6, 0.05, 3.2],
            [3, 0.05, -0.6],
            [-1.6, 0.05, -0.6],
          ],
          '#34545c|9',
        );
        // the war works
        b.at(6, 0, 4.4, 0, () => {
          b.box(0, 0, 0, 6.2, 0.03, 6.4, '#5d574e|8');
          b.at(-0.2, 0, -0.8, 0, () => {
            b.box(0, 0, 0, 5.2, 1.9, 3.4, wallOf(S), { f: 'fblr' });
            saw(b, S, 5.2, 3.4, 1.9, 4, 0.8, wallOf(S), { roof: camo[0] + '|9' });
            b.at(0, 0, 1.7, 0, () => {
              b.plate(-1.4, 0, 1.6, 1.6, '#2b2724|0', 0.03);
              b.light(-1.4, 1, 0.6, 1.6);
              wide(b, S, 1.1, 0.55, 2.4, 1, 6, { sill: 0 });
            });
          });
          for (const x of [-2.2, -1, 0.2])
            stack(b, x, -2.9, 0.34, 7, S.id === 'desert' || S.id === 'coast' ? CON : S.brick, { foot: 0, smoke: 2, rings: 0 });
          for (let i = 0; i < 4; i++)
            b.at(-2.2 + i * 1.3, 0.04, 2.1, 0, () => {
              for (const s of [-1, 1]) b.box(s * 0.36, 0, 0, 0.22, 0.34, 1.4, '#3b3a36|9', { in: 0.05 });
              b.box(0, 0.16, 0, 0.56, 0.3, 1.2, OLIVE, { in: 0.05 });
              b.box(0, 0.46, -0.05, 0.44, 0.24, 0.52, OLIVE, { in: 0.05 });
              b.bar([0, 0.58, 0.2], [0, 0.62, 1], 0.075, OLIVE);
            });
          searchlight(b, 2.7, 0, 2.7);
        });
        b.at(-5.4, 0, 6, 0, () => {
          flak(b, 0, 0, 0, 0.9);
          bags(
            b,
            [
              [-0.9, 0.6],
              [-0.4, 1.1],
              [0.4, 1.1],
              [0.9, 0.6],
            ],
            3,
          );
        });
      },
    ],
    ww_great_airship: [
      'Airship harbor',
      'great',
      [13, 19, 12],
      (b, S, k) => {
        b.box(0, 0, 0, 12, 0.06, 18, CON2);
        b.at(0, 0, -3.6, 0, () => {
          const n = 12,
            W = 9,
            HH = 8.4,
            L = 10.4,
            P = (i) => {
              const q = (i / n) * 2 - 1;
              return [q * (W / 2), HH * (1 - Math.abs(q) ** 2.3)];
            };
          const N = b.far ? 6 : n,
            st = n / N;
          for (let i = 0; i < n; i += st) {
            const A = P(i),
              B = P(i + st),
              g = i >= 4 && i < 8;
            b.poly(
              [
                [A[0], A[1], L / 2],
                [B[0], B[1], L / 2],
                [B[0], B[1], -L / 2],
                [A[0], A[1], -L / 2],
              ],
              i % 4 < 2 ? ZINC : '#7d8783|9|0.6',
              { rot: 1 },
            );
            if (i === 4 || i === 7)
              for (let j = 0; j < (b.far ? 1 : 6); j++) {
                const z = (j / 5 - 0.5) * (L - 2),
                  u = 0.25,
                  a = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u + 0.05],
                  e = [A[0] + (B[0] - A[0]) * 0.75, A[1] + (B[1] - A[1]) * 0.75 + 0.05];
                panes(b, [a[0], a[1], z - 0.55], [a[0], a[1], z + 0.55], [e[0], e[1], z + 0.55], [e[0], e[1], z - 0.55], 1, 1);
              }
          }
          for (let j = 0; j <= (b.far ? 1 : 6); j++) {
            const z = (j / (b.far ? 1 : 6) - 0.5) * L;
            for (let i = 0; i < n; i += st) {
              const A = P(i),
                B = P(i + st);
              b.bar([A[0] * 1.02, A[1] + 0.06, z], [B[0] * 1.02, B[1] + 0.06, z], 0.24, '#5b635f|9', { h: 0.24 });
            }
          }
          const p = Array.from({ length: n + 1 }, (_, i) => P(n - i));
          b.poly(
            p.map((q) => [-q[0], q[1], -L / 2 + 0.05]).map((q) => q),
            ZINC,
          );
          b.poly(
            p.map((q) => [q[0], q[1], -L / 2 + 0.4]),
            '#2f2d2a|0',
          );
          for (const s of [-1, 1]) {
            b.box(s * 4.8, 0, 0, 0.9, 1.5, L - 0.6, wallOf(S), { f: 'fblrt' });
            b.at(s * 5.25, 0, 0, s * H, () => row(b, S, L - 1, 7, 0.5, 0.8, 0.6, { a: 0, cols: 2, sill: 0 })); // the great doors, open
            b.at(s * 5.3, 0, L / 2 + 1.4, -s * 0.42, () => {
              b.box(0, 0, 0, 2.6, 6.2, 0.3, S.c1.replace('|6', '|9'));
              for (let i = 0; i < 4; i++) b.box(0, 0.5 + i * 1.6, 0.18, 2.6, 0.14, 0.1, STEEL, { f: 'ftu' });
              if (!b.far)
                for (const x of [-0.8, 0, 0.8])
                  panes(b, [x - 0.3, 4.4, 0.17], [x + 0.3, 4.4, 0.17], [x + 0.3, 5.6, 0.17], [x - 0.3, 5.6, 0.17], 1, 2);
            });
          }
          for (const z of [3, 0, -3]) b.light(0, 5, z, 1.6);
        });
        // the airship, half out of its hall
        b.at(0, 4.2, 1.4, 0, () => {
          const pr = [
            [0, -7.4],
            [0.9, -6.6],
            [1.7, -5],
            [2.25, -2.6],
            [2.4, 0],
            [2.25, 2.8],
            [1.75, 5],
            [1.0, 6.4],
            [0, 7],
          ];
          b.at(
            0,
            0,
            0,
            0,
            () => {
              const n = b.far ? 6 : 16;
              b.lathe(0, 0, 0, pr, 16, '#c4beae|6|0.6', { soft: 1, flat: false });
              if (!b.far) {
                for (const y of [1.6, 2.4])
                  b.lathe(
                    0,
                    y,
                    0,
                    [
                      [2.43 - (y - 1) * 0.05, 0],
                      [2.4 - (y - 1) * 0.05, 0.5],
                    ],
                    16,
                    y < 2 ? S.c1 : S.c2,
                    { flat: false },
                  );
                for (let i = 0; i < 8; i++) {
                  const a = (i / 8) * 2 * PI;
                  for (let j = 2; j < 7; j++) {
                    const u = (q) => [Math.sin(a) * (q[0] + 0.015), q[1], Math.cos(a) * (q[0] + 0.015)];
                    b.bar(u(pr[j]), u(pr[j + 1]), 0.05, '#9c968a|9');
                  }
                }
              }
            },
            H,
          );
          b.box(0, -2.75, 2.4, 0.9, 0.62, 2.4, '#5b4a3a|1', { in: 0.05 });
          for (const s of [-1, 1])
            b.at(s * 0.45, 0, 2.4, s * H, () =>
              b.plate(0, -2.5, 2, 0.28, GLASS, 0.01, {
                uv: [
                  [4, 4],
                  [9, 4],
                  [9, 5],
                  [4, 5],
                ],
              }),
            );
          b.light(0, -2.4, 3.2, 1.4);
          for (const s of [-1, 1]) {
            b.at(s * 2.5, -1.2, 0.4, 0, () => {
              b.at(
                0,
                0,
                0,
                0,
                () =>
                  b.lathe(
                    0,
                    -0.6,
                    0,
                    [
                      [0.1, 0],
                      [0.24, 0.3],
                      [0.24, 0.9],
                      [0, 1.1],
                    ],
                    8,
                    STEEL,
                    { flat: false },
                  ),
                H,
              );
              b.bar([0, 0.1, 0], [-s * 0.6, 0.7, 0], 0.08, STEEL);
              b.part(s < 0 ? 'prop1' : 'prop2', 'rotor', [0, 0, -0.65], 'z', (p) => p.box(0, -0.65, 0, 0.12, 1.3, 0.04, '#5b4a3a|1'));
            });
          }
          for (const q of [0, H, PI, -H])
            b.at(
              0,
              0,
              0,
              0,
              () =>
                b.slab(
                  [
                    [0.6, -7.3],
                    [2.4, -6.6],
                    [2.3, -5.4],
                    [1.4, -4.4],
                  ],
                  -0.05,
                  0.05,
                  S.c1,
                ),
              0,
              0,
            ) || 0;
        });
        b.at(0, 4.2, 1.4, 0, () => {
          for (const s of [-1, 1]) {
            b.box(s * 1.75, -0.05, -5.9, 1.5, 0.1, 1.7, S.c1);
            b.box(0, s > 0 ? 0.95 : -2.4, -5.9, 0.1, 1.5, 1.7, S.c1);
          }
        });
        // mooring mast with a lift and lights, and the waiting house
        b.at(4.7, 0, 7.2, 0, () => {
          mast(b, 0, 0, 0, 0.75, 0.32, 8.6, 6, '#8a4434|9', 0.11);
          b.lathe(
            0,
            8.6,
            0,
            [
              [0.9, 0],
              [0.9, 0.14],
              [0.7, 0.15],
              [0.7, 0.75],
              [0.95, 0.8],
              [0.3, 1.2],
              [0.1, 1.9],
              [0, 1.9],
            ],
            10,
            S.trim,
            { flat: false },
          );
          for (let i = 0; i < 6; i++)
            b.at(0, 8.8, 0, (i / 6) * 2 * PI, () => panes(b, [-0.3, 0, 0.7], [0.3, 0, 0.7], [0.3, 0.5, 0.74], [-0.3, 0.5, 0.74], 1, 1));
          b.light(0, 9, 0, 1.8);
        });
        b.at(-4.6, 0, 7, 0, () => {
          block(b, S, 0, 0, 2.4, 2, 2, 1, wallOf(S), {
            nf: 3,
            nb: 2,
            ns: 2,
            ww: 0.5,
            win: { a: 0, cols: 2, sill: 0, e: 0.03 },
            skip: (i) => i === 1,
            top: { form: 'flat', cap: S.trim },
          });
          b.at(0, 0, 1, 0, () => door(b, S, 0, 0.6, 0.86, { a: 0, m: S.shut, hood: 1, lamp: 1 }));
        });
        lorry(b, -2.2, 8, H);
        lorry(b, 2.4, 8.2, H, S.c2.replace('|6', '|9'));
        for (const x of [-3, 0, 3]) lampPost(b, S, x, 8.7, 1.5);
        for (const s of [-1, 1]) flag(b, S, s * 2.4, 0, 8.4, 3.4, 1.2);
      },
    ],
    ww_great_tower: [
      'Broadcasting tower',
      'great',
      [12, 12, 24],
      (b, S, k) => {
        const m = S.id === 'plains' || S.id === 'inventors' || S.id === 'north' ? S.brick : PALE,
          G = S.trim;
        b.box(0, 0, 0, 11.4, 0.3, 11.4, S.stone, { in: 0.1 });
        const tier = (w, d, y, h, n, nd, o = {}) => {
          b.box(0, y, 0, w, h, d, m, { f: 'fblr' });
          for (const [q, D, W, N] of [
            [0, d / 2, w, n],
            [PI, d / 2, w, n],
            [H, w / 2, d, nd],
            [-H, w / 2, d, nd],
          ])
            b.at(0, 0, 0, q, () =>
              b.at(0, 0, D, 0, () => {
                const u = W / N;
                for (let i = 0; i <= N; i++) b.box((i / N - 0.5) * (W - 0.2), y, 0.07, 0.2, h + (i % 2 ? 0.3 : 0.12), 0.14, G, { f: 'flrt' });
                for (let i = 0; i < N; i++) {
                  const x = ((i + 0.5) / N - 0.5) * (W - 0.2),
                    r = Math.max(1, Math.round(h / 0.95));
                  b.plate(x, y + 0.2, u * 0.5, h - 0.45, GLASS, 0.02, {
                    uv: [
                      [4, 4],
                      [5, 4],
                      [5, 4 + r],
                      [4, 4 + r],
                    ],
                  });
                  if (!b.far && o.mark)
                    for (let j = 1; j < r; j++) b.plate(x, y + 0.12 + (j * (h - 0.45)) / r, u * 0.52, 0.2, S.c1.replace('|6', '|0'), 0.03);
                }
              }),
            );
          b.box(0, y + h, 0, w, 0.02, d, TAR, { f: 't' });
        };
        b.at(0, 0.3, 0, 0, () => {
          tier(9, 8, 0, 2.6, 9, 8);
          tier(6.8, 6, 2.6, 3, 7, 6, { mark: 1 });
          tier(4.8, 4.4, 5.6, 4.6, 5, 5, { mark: 1 });
          tier(3.4, 3.2, 10.2, 2.8, 4, 4, { mark: 1 });
          b.box(0, 13, 0, 2.6, 0.9, 2.5, G, { f: 'fblrt' });
          b.box(0, 13.9, 0, 1.9, 0.7, 1.8, G, { f: 'fblrt' });
          for (const q of [0, H, PI, -H])
            b.at(0, 0, 0, q, () =>
              b.at(0, 0, q % PI ? 1.3 : 1.25, 0, () => {
                clock(b, 13.35, 0.62, 0.05);
                for (let i = 0; i < 7; i++) {
                  const a = (i - 3) * 0.32;
                  if (!b.far) b.bar([0, 13.95, 0], [Math.sin(a) * 0.9, 13.95 + Math.cos(a) * 0.95, 0], 0.07, GOLD);
                }
              }),
            );
          b.lathe(
            0,
            14.6,
            0,
            [
              [0.85, 0],
              [0.7, 0.5],
              [0.3, 1.1],
            ],
            8,
            S.dome,
            { flat: true },
          );
          mast(b, 0, 15.5, 0, 0.32, 0.07, 6.4, 6, '#a8452f|9', 0.09);
          for (const [y, r] of [
            [17, 0.75],
            [18.4, 0.6],
            [19.7, 0.45],
          ]) {
            const n = b.far ? 5 : 12;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * 2 * PI,
                e = ((i + 1) / n) * 2 * PI;
              b.bar([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(e) * r, y, Math.cos(e) * r], 0.09, GOLD);
            }
            for (let i = 0; i < 4; i++) b.bar([0, y, 0], [Math.sin(i * H) * r, y, Math.cos(i * H) * r], 0.05, GOLD);
          }
          b.lathe(
            0,
            21.8,
            0,
            [
              [0, 0],
              [0.2, 0.2],
              [0, 0.4],
            ],
            8,
            LAMP,
            { soft: 1 },
          );
          b.light(0, 22, 0, 2.4);
          b.light(0, 14.6, 1.6, 2);
          b.light(0, 10.6, 2.2, 1.8);
          for (const s of [-1, 1]) b.light(s * 2.6, 5.9, 2.6, 1.6);
          b.at(0, 0, 4, 0, () => {
            b.box(0, 0, 0.3, 3, 3.3, 0.8, m, { f: 'flrt' });
            b.at(0, 0, 0.7, 0, () => {
              for (let i = 0; i < 3; i++)
                b.poly(
                  [
                    [-1.2 + i * 0.2, 0, 0.02 + i * 0.012],
                    [1.2 - i * 0.2, 0, 0.02 + i * 0.012],
                    [1.2 - i * 0.2, 2.1 - i * 0.12, 0.02 + i * 0.012],
                    [0.6 - i * 0.1, 2.6 - i * 0.16, 0.02 + i * 0.012],
                    [-0.6 + i * 0.1, 2.6 - i * 0.16, 0.02 + i * 0.012],
                    [-1.2 + i * 0.2, 2.1 - i * 0.12, 0.02 + i * 0.012],
                  ],
                  i === 1 ? '#3a3632|9' : GOLD,
                );
              panes(b, [-0.7, 1.2, 0.06], [0.7, 1.2, 0.06], [0.7, 2, 0.06], [-0.7, 2, 0.06], 4, 1);
              for (const x of [-0.42, 0.42]) b.plate(x, 0, 0.66, 1.05, '#2f2b28|9', 0.06);
              b.box(0, 1.1, 0.5, 2.4, 0.1, 1, '#3a3632|9', { f: 'flrtu' });
              b.light(0, 0.9, 0.9, 1.6);
              for (const x of [-1.75, 1.75]) banner(b, S, x, 3.1, 0.4, 2.2);
            });
          });
          for (const s of [-1, 1])
            b.at(s * 3.2, 0, 4.7, 0, () => {
              b.box(0, 0, 0, 0.9, 1.1, 0.9, G);
              b.lathe(
                0,
                1.1,
                0,
                [
                  [0.22, 0],
                  [0.3, 0.7],
                  [0.2, 1.1],
                  [0.32, 1.35],
                  [0.12, 1.6],
                  [0.16, 1.8],
                  [0, 2],
                ],
                7,
                '#6f8a80|9',
                { soft: 1, flat: false },
              );
              b.bar([0.2 * s, 2.35, 0], [0.55 * s, 3.2, 0.1], 0.13, '#6f8a80|9', { cap: 1 });
              b.lathe(
                0.58 * s,
                3.2,
                0.12,
                [
                  [0.08, 0],
                  [0.16, 0.18],
                  [0, 0.4],
                ],
                6,
                LAMP,
                { soft: 1 },
              );
              b.light(0.58 * s, 3.5, 0.2, 0.9);
            });
          for (const sx of [-1, 1])
            for (const sz of [-1, 1]) {
              b.box(sx * 3.9, 2.6, sz * 3.4, 0.7, 0.9, 0.7, G);
              b.lathe(
                sx * 3.9,
                3.5,
                sz * 3.4,
                [
                  [0.4, 0],
                  [0, 0.7],
                ],
                4,
                GOLD,
                { flat: true },
              );
            }
          searchlight(b, -2.9, 5.65, 2.4, 0.4);
          searchlight(b, 2.9, 5.65, 2.4, -0.4);
        });
        if (!b.far)
          for (const [x, z] of [
            [-4.6, 4.8],
            [4.6, 4.8],
            [-5, 0],
            [5, 0],
          ])
            tree(b, x, z, 1.6);
        lorry(b, 1.6, 5.7, H, S.c1.replace('|6', '|9'));
      },
    ],
  }),
);
