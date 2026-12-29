// Buildings of the industrial age: brick, soot, iron and glass. Same shape and tools as build_gunpowder.js (read its top).
import {
  PI,
  H,
  IRON,
  STEEL,
  DARK,
  GOLD,
  BRASS,
  EARTH,
  GRASS,
  COAL,
  WOOD,
  LAMP,
  GLASS,
  arc,
  win,
  panes,
  door,
  row,
  band,
  frame,
  roof,
  parapet,
  top,
  chimney,
  dormer,
  finial,
  gear,
  dome,
  crown,
  gableTop,
  lot,
  awning,
  sign,
  flag,
  column,
  portico,
  clock,
  barrel,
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
export const KIT = {};
const F = 1.05,
  RAIL = '#4a4642|9',
  ZINC = '#8b979c|9|0.6',
  RUST = '#8a5038|9',
  SOOT = '#6b6157|8',
  GREEN = '#2f5148|9';
const wallOf = (S) => ({ desert: S.plaster, mountain: S.stone, empire: S.ashlar, north: S.brick })[S.id] || S.brick;
const pave = (b, x, z, w, d, m = '#8f8778|4') => b.box(x, 0, z, w, 0.04, d, m, { f: 'fblrt' });
const O = (n, r, y, x = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * PI) * r, y + Math.sin((i / n) * 2 * PI) * r]);
// round chimney stack with rings and smoke
export function stack(b, x, z, r, h, m, o = {}) {
  const y = o.y || 0;
  if (o.foot !== 0) {
    b.box(x, y, z, r * 2.6, h * 0.14, r * 2.6, m, { f: 'fblrt' });
  }
  b.lathe(
    x,
    y + (o.foot !== 0 ? h * 0.14 : 0),
    z,
    [
      [r, 0],
      [r * 0.66, h * (o.foot !== 0 ? 0.8 : 0.94)],
      [r * 0.92, h * (o.foot !== 0 ? 0.83 : 0.97)],
      [r * 0.92, h * (o.foot !== 0 ? 0.86 : 1)],
      [r * 0.6, h * (o.foot !== 0 ? 0.86 : 1)],
      [r * 0.6, h * 0.8],
    ],
    o.n || 10,
    m,
    { flat: false },
  );
  if (!b.far && o.rings !== 0)
    for (const k of [0.45, 0.7])
      b.lathe(
        x,
        y + h * k,
        z,
        [
          [r * (1.02 - k * 0.38), 0],
          [r * (1.02 - k * 0.38), 0.09],
        ],
        o.n || 10,
        o.ring || '#d8c9a8|4|2',
        { flat: false },
      );
  b.puff(x, y + h + 0.1, z, o.smoke ?? 1.4);
}
// a hall under saw teeth: n teeth along x, glass looks to +x... turned by the caller
export function saw(b, S, w, d, y, n, h, m, o = {}) {
  const t = w / n;
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + i * t,
      e = a + t;
    b.poly(
      [
        [a, y, d / 2],
        [e, y + h, d / 2],
        [e, y + h, -d / 2],
        [a, y, -d / 2],
      ],
      o.roof || ZINC,
      { rot: 0 },
    );
    panes(b, [e, y, d / 2], [e, y, -d / 2], [e, y + h, -d / 2], [e, y + h, d / 2], Math.round(d / 0.8), 1);
    b.poly(
      [
        [a, y, d / 2],
        [e, y, d / 2],
        [e, y + h, d / 2],
      ],
      m,
    );
    b.poly(
      [
        [e, y, -d / 2],
        [a, y, -d / 2],
        [e, y + h, -d / 2],
      ],
      m,
    );
    if (!b.far) b.box(e, y + h - 0.03, 0, 0.1, 0.07, d + 0.06, IRON, { f: 'lrt' });
  }
}
// round roof along z on w x d; glass share g in the middle, ribs outside
export function vault(b, w, d, y, h, m, o = {}) {
  const n = b.far ? 4 : o.n || 8,
    P = (i) => {
      const q = (i / n) * PI;
      return [-Math.cos(q) * (w / 2), y + Math.sin(q) * h];
    };
  for (let i = 0; i < n; i++) {
    const [x0, y0] = P(i),
      [x1, y1] = P(i + 1),
      g = o.glass && i >= (o.g0 ?? 1) && i < n - (o.g0 ?? 1),
      c = Math.max(1, Math.round(d / (o.pane || 0.8)));
    if (g) panes(b, [x0, y0, -d / 2], [x0, y0, d / 2], [x1, y1, d / 2], [x1, y1, -d / 2], c, 1);
    else
      b.poly(
        [
          [x0, y0, d / 2],
          [x1, y1, d / 2],
          [x1, y1, -d / 2],
          [x0, y0, -d / 2],
        ],
        m,
        { rot: 1 },
      );
  }
  if (!b.far && o.rib)
    for (let j = 0; j <= o.ribs; j++) {
      const z = (j / o.ribs - 0.5) * d;
      for (let i = 0; i < n; i++) {
        const A = P(i),
          B = P(i + 1);
        b.bar([A[0], A[1] + 0.02, z], [B[0], B[1] + 0.02, z], o.rw || 0.07, o.rib);
      }
    }
  for (const s of o.ends ?? [1, -1]) {
    const p = Array.from({ length: n + 1 }, (_, i) => P(n - i));
    b.at(0, 0, 0, s > 0 ? 0 : PI, () => {
      if (o.end === GLASS && !b.far)
        for (let i = 0; i < n; i++) {
          const A = p[i],
            B = p[i + 1],
            z = d / 2 - 0.01;
          panes(b, [0, y, z], [0, y, z], [B[0], B[1], z], [A[0], A[1], z], 1, 1);
          b.ch.at(-1).area *= 2;
        }
      else
        b.poly(
          p.map((q) => [q[0], q[1], d / 2 - 0.01]),
          o.end || m,
          o.end === GLASS ? { uv: p.map(() => [0.3, 0.5]) } : {},
        );
      if (!b.far && o.fan)
        for (let i = 1; i < 6; i++) {
          const q = (i / 6) * PI;
          b.bar([0, y, d / 2 + 0.03], [Math.cos(q) * w * 0.48, y + Math.sin(q) * h * 0.97, d / 2 + 0.03], 0.06, o.fan);
        }
    });
  }
}
// lattice: four legs from half width a to c with crosses
export function mast(b, x, y, z, a, c, h, n, m, w = 0.07, o = {}) {
  const E = (t) => a + (c - a) * (o.curve ? 1 - (1 - t) ** o.curve : t);
  b.at(x, y, z, 0, () => {
    const N = b.far ? Math.min(n, 3) : n;
    for (let i = 0; i < N; i++) {
      const t0 = i / N,
        t1 = (i + 1) / N,
        e = E(t0),
        g = E(t1),
        y0 = h * t0,
        y1 = h * t1;
      for (const [p, q] of [
        [
          [-1, 1],
          [1, 1],
        ],
        [
          [1, 1],
          [1, -1],
        ],
        [
          [1, -1],
          [-1, -1],
        ],
        [
          [-1, -1],
          [-1, 1],
        ],
      ]) {
        b.bar([p[0] * e, y0, p[1] * e], [p[0] * g, y1, p[1] * g], w * (o.thin ? 1 - t0 * o.thin : 1), m);
        if (b.far) continue;
        const k = w * 0.6 * (o.thin ? 1 - t0 * o.thin : 1);
        b.bar([p[0] * e, y0, p[1] * e], [q[0] * g, y1, q[1] * g], k, m);
        b.bar([q[0] * e, y0, q[1] * e], [p[0] * g, y1, p[1] * g], k, m);
        b.bar([p[0] * g, y1, p[1] * g], [q[0] * g, y1, q[1] * g], k, m);
      }
    }
  });
}
export const rails = (b, x, z, l, ry = 0) =>
  b.at(x, 0, z, ry, () => {
    b.box(0, 0, 0, 0.95, 0.05, l, '#7b7468|10', { f: 'fblrt' });
    for (const s of [-1, 1]) b.box(s * 0.27, 0.05, 0, 0.05, 0.07, l, STEEL, { f: 'lrtfb' });
    if (!b.far)
      for (let i = 0, t = 0.4 + b.eco * 0.25; i < Math.floor(l / t); i++)
        b.box(0, 0.045, -l / 2 + t / 2 + i * t, 0.8, 0.03, 0.13, '#5a4632|1', { f: 'fbt' });
  });
const wagon = (b, x, z, m, load, ry = 0) =>
  b.at(x, 0.1, z, ry, () => {
    b.box(0, 0.14, 0, 0.62, 0.4, 1.25, m);
    b.at(0, 0.54, 0, 0, () => b.box(0, 0, 0, 0.5, 0.13, 1.1, load, { f: 'fblrt', in: 0.08 }));
    if (!b.far) for (const s of [-1, 1]) for (const q of [-0.38, 0.38]) wheel(b, s * 0.27, 0.12, q, 0.13, 0.05, IRON, { ry: H, n: 8, sp: 0 });
  });
// a small tank engine
const engine = (b, x, z, S, ry = 0) =>
  b.at(x, 0.1, z, ry, () => {
    const c = S.c1.replace('|6', '|9');
    b.box(0, 0.16, -0.05, 0.6, 0.14, 1.9, IRON);
    b.at(
      0,
      0.56,
      0.3,
      0,
      () =>
        b.lathe(
          0,
          -0.6,
          0,
          [
            [0.26, 0],
            [0.26, 1.15],
            [0.2, 1.17],
            [0, 1.2],
          ],
          10,
          c,
          { flat: false },
        ),
      H,
    );
    b.box(0, 0.3, -0.62, 0.62, 0.66, 0.6, c);
    b.box(0, 0.96, -0.62, 0.72, 0.06, 0.72, IRON);
    for (const s of [-1, 1])
      b.at(s * 0.31, 0, -0.62, s * H, () =>
        b.plate(0, 0.62, 0.3, 0.24, GLASS, 0.01, {
          uv: [
            [4, 4],
            [4.9, 4],
            [4.9, 4.9],
            [4, 4.9],
          ],
        }),
      );
    b.lathe(
      0,
      0.78,
      0.68,
      [
        [0.08, 0],
        [0.07, 0.24],
        [0.12, 0.34],
      ],
      8,
      IRON,
      { flat: false },
    );
    b.lathe(
      0,
      0.78,
      0.25,
      [
        [0.12, 0],
        [0.12, 0.08],
        [0, 0.18],
      ],
      8,
      BRASS,
      { soft: 1 },
    );
    b.box(0, 0.12, 0.95, 0.62, 0.12, 0.08, '#a52a2a|9');
    if (!b.far)
      for (const s of [-1, 1]) for (const q of [-0.6, -0.05, 0.5]) wheel(b, s * 0.28, 0.16, q, 0.18, 0.05, '#8c2f26|9', { ry: H, n: 8, sp: 1 });
    b.puff(0, 1.2, 0.68, 0.7);
    b.light(0, 0.6, 1.1, 0.6);
  });
const ironFence = (b, pts, h = 0.5) => fence(b, pts, h, IRON, 0.22, { p: 0.03, w: 0.035, rails: [0.12, 0.85] });
// ---------------------------------------------------------------- street houses
const house1 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: F, m: wallOf(S) },
      { h: 0.9, m: wallOf(S) },
    ],
    form: 'gable',
    pitch: Math.max(0.5, S.pitch * 0.75),
    pots: 4,
    cd: 0.8,
    dormers: 0,
    crenel: 0,
    front: (b, W, side) => {
      for (const s of [-1, 1]) {
        door(b, S, s * 0.38, 0.36, 0.76, { a: 0, m: ['#5a3a28|1', '#3f4f45|1', '#6d2f28|1', '#3a4456|1'][(S.k + (s > 0)) % 4] });
        win(b, S, s * 1.02, 0.36, 0.36, 0.46, { a: 0 });
        win(b, S, s * 0.75, F + 0.24, 0.36, 0.46, { a: 0 });
      }
      if (side === 'front' && !b.far) b.bar([-1.45, 1.86, 0.1], [1.45, 1.8, 0.1], 0.012, '#d8d2c0|0');
    },
  });
const house2 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.12, m: wallOf(S) },
      { h: 1.02, m: wallOf(S) },
    ],
    form: S.form === 'hip' ? 'hip' : 'gable',
    pitch: Math.max(0.55, S.pitch * 0.8),
    pots: 4,
    cd: 0.8,
    dormers: k % 2,
    crenel: 0,
    front: (b, W, side) => {
      const f = side === 'right' || k % 2 ? 1 : -1;
      door(b, S, f * 0.95, 0.44, 0.82, { a: 1, steps: 2, y: 0.12, m: S.shut });
      win(b, S, -f * 0.35, 0.32, 0.92, 0.62, { a: 0, cols: 2, hood: 1 });
      for (const x of [-0.8, 0.1, 0.95]) win(b, S, x * f, 1.12 + 0.24, 0.36, 0.56, { a: 1, hood: 0 });
      band(b, W, 1.06, S.trim, 0.09, 0.05);
      band(b, W, 2.04, S.trim, 0.1, 0.09);
    },
  });
// bay window, two storeys, own little gable
const house3 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.18, m: wallOf(S) },
      { h: 1.08, m: S.id === 'forest' || S.id === 'mountain' ? S.plaster : wallOf(S) },
    ],
    form: 'gable',
    pitch: Math.max(0.7, S.pitch * 0.85),
    pots: 3,
    cd: 0.7,
    dormers: 0,
    crenel: 0,
    par: 0.5,
    front: (b, W, side) => {
      const f = side === 'right' ? 1 : -1;
      b.at(f * 0.55, 0, 0, 0, () => {
        const p = [
          [-0.7, 0],
          [-0.42, 0.4],
          [0.42, 0.4],
          [0.7, 0],
        ];
        for (let i = 0; i < 3; i++) {
          const [a, c] = [p[i], p[i + 1]];
          b.poly(
            [
              [a[0], 0, a[1]],
              [c[0], 0, c[1]],
              [c[0], 2.26, c[1]],
              [a[0], 2.26, a[1]],
            ],
            S.trim,
          );
          const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
          b.at((a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2, Math.atan2(-(c[1] - a[1]), c[0] - a[0]), () => {
            for (const y of [0.38, 1.46]) {
              b.poly(
                [
                  [-l / 2 + 0.06, y, 0.02],
                  [l / 2 - 0.06, y, 0.02],
                  [l / 2 - 0.06, y + 0.62, 0.02],
                  [-l / 2 + 0.06, y + 0.62, 0.02],
                ],
                GLASS,
                {
                  uv:
                    i === 1
                      ? [
                          [0, 0],
                          [2, 0],
                          [2, 1],
                          [0, 1],
                        ]
                      : [
                          [0, 0],
                          [1, 0],
                          [1, 1],
                          [0, 1],
                        ],
                },
              );
              if (!b.far) b.box(0, y + 0.66, 0.02, l, 0.08, 0.05, wallOf(S), { f: 'ft' });
            }
          });
        }
        if (S.form !== 'flat') {
          gableTop(b, S, 1.5, 2.26, 0.85, S.id === 'forest' || S.id === 'mountain' ? S.plaster : wallOf(S), {
            z: 0.32,
            form: S.gable === 'step' || S.gable === 'curve' ? S.gable : 'frame',
            n: 3,
          });
          const c = b.chunk(S.roof);
          for (const s of [-1, 1]) {
            const q = [
              [s * 0.85, 2.2, 0.46],
              [s * 0.85, 2.2, -1.3],
              [0, 3.16, -1.3],
              [0, 3.16, 0.46],
            ];
            if (S.gable !== 'step' && S.gable !== 'curve') b.face(c, s > 0 ? q : q.reverse());
          }
        } else
          b.poly(
            [
              [-0.7, 2.26, 0],
              [-0.42, 2.26, 0.4],
              [0.42, 2.26, 0.4],
              [0.7, 2.26, 0],
            ],
            S.trim,
          );
      });
      door(b, S, -f * 0.85, 0.46, 0.86, { a: 1, steps: 2, y: 0.14, hood: 1, lamp: 1, m: S.shut });
      win(b, S, -f * 0.85, 1.45, 0.4, 0.6, { a: 1, hood: 1 });
      band(b, W, 1.14, S.trim, 0.08, 0.04);
    },
  });
// tenement: shops of iron and glass below, flats with iron stairs above
const house4 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.2, m: GREEN },
      { h: 0.95, m: wallOf(S) },
      { h: 0.95, m: wallOf(S) },
      { h: 0.92, m: wallOf(S) },
    ],
    roof: 'flat',
    par: 0.4,
    pots: 4,
    cd: 0.7,
    crenel: S.id === 'desert' ? 1 : 0,
    pp: { cap: S.trim },
    front: (b, W, side) => {
      const f = k % 2 ? 1 : -1;
      door(b, S, f * 1.1, 0.42, 0.9, { a: 0, m: S.shut });
      win(b, S, -f * 0.35, 0.26, 1.95, 0.7, { a: 0, cols: 5, e: 0.04, t: GREEN });
      b.box(0, 1.06, 0.08, W, 0.22, 0.16, S.c1.replace('|6', '|1'), { f: 'ftu' });
      if (!b.far) for (let i = 0; i < 7; i++) b.plate(-f * 0.35 + (i - 3) * 0.2, 1.12, 0.12, 0.1, '#ecd9a0|0', 0.165);
      for (let i = 0; i < 3; i++) {
        const y = 1.2 + i * 0.95;
        for (const x of [-1, 0, 1]) win(b, S, x, y + 0.2, 0.38, 0.54, { a: i === 2 ? 1 : 0, hood: 1 });
      }
      b.box(0, 3.98, 0.12, W, 0.14, 0.26, S.trim, { f: 'ftu' });
      if (!b.far) for (let i = 0; i < 6; i++) b.box((i - 2.5) * 0.52, 3.8, 0.07, 0.1, 0.18, 0.14, S.trim, { f: 'flr' });
      if (!b.far)
        for (let i = 1; i < 3; i++) {
          const y = 1.2 + i * 0.95 + 0.08,
            x = f * 0.5;
          b.box(x, y, 0.24, 1.6, 0.04, 0.46, IRON, { f: 'flrtu' });
          for (const r of [0.16, 0.32]) b.bar([x - 0.8, y + r, 0.45], [x + 0.8, y + r, 0.45], 0.025, IRON);
          for (const q of [-0.8, -0.4, 0, 0.4, 0.8]) b.bar([x + q, y, 0.45], [x + q, y + 0.33, 0.45], 0.025, IRON);
          if (i === 2) b.bar([x - 0.6, y, 0.36], [x + 0.5, y - 0.95, 0.36], 0.05, IRON, { h: 0.12 });
        }
    },
  });
const house5 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.3, m: S.ashlar },
      { h: 1.16, m: S.id === 'inventors' || S.id === 'plains' ? S.brick : S.plaster },
      { h: 0.98, m: S.id === 'inventors' || S.id === 'plains' ? S.brick : S.plaster },
    ],
    form: S.form === 'flat' ? 'flat' : 'mansard',
    dormers: 3,
    dw: 0.5,
    dm: S.trim,
    pots: 5,
    cd: 1,
    dome: 1,
    par: 0.45,
    front: (b, W, side) => {
      door(b, S, 0, 0.64, 1.02, { a: 1, steps: 3, y: 0.18, lamp: 1, m: S.shut });
      if (!b.far) for (const s of [-1, 1]) column(b, S, s * 0.52, 0.14, 0.24, 0.07, 1.1);
      b.box(0, 1.24, 0.24, 1.4, 0.1, 0.48, S.trim, { f: 'flrtu' });
      for (const x of [-1.02, 1.02]) {
        win(b, S, x, 0.36, 0.5, 0.72, { a: 1 });
        b.box(x, 1.44, 0.17, 0.78, 0.86, 0.34, S.trim, { f: 'flrtu' });
        b.at(x, 0, 0.34, 0, () => win(b, S, 0, 1.56, 0.54, 0.62, { a: 0, sill: 0, e: 0.02, cols: 2 }));
      }
      win(b, S, 0, 1.5, 0.46, 0.78, { a: 1, hood: 0 });
      if (!b.far)
        b.at(0, 1.33, 0, 0, () =>
          fence(
            b,
            [
              [-0.66, 0.44],
              [0.66, 0.44],
            ],
            0.3,
            IRON,
            0.16,
            { rails: [0.95], p: 0.03, w: 0.04 },
          ),
        );
      for (const x of [-1.02, 0, 1.02]) win(b, S, x, 2.46 + 0.22, 0.42, 0.56, { a: 0, hood: 2 });
      band(b, W, 1.22, S.trim, 0.12, 0.08);
      b.box(0, 3.34, 0.13, W, 0.14, 0.26, S.trim, { f: 'ftu' });
      if (!b.far) for (let i = 0; i < 6; i++) b.box((i - 2.5) * 0.52, 3.2, 0.08, 0.1, 0.16, 0.16, S.trim, { f: 'flr' });
      if (!b.far && side === 'front')
        ironFence(
          b,
          [
            [-1.45, 0.42],
            [-0.55, 0.42],
          ],
          0.4,
        );
      if (!b.far && side === 'front')
        ironFence(
          b,
          [
            [0.55, 0.42],
            [1.45, 0.42],
          ],
          0.4,
        );
    },
  });
// ---------------------------------------------------------------- the fort of this age: 4 long, brick and earth, low and thick. Middle of the wall z = 0
const SEC = (S) => ({
  sec: [
    [1.1, -0.3],
    [1.0, 1.9],
    [1.08, 1.92],
    [1.08, 2.04],
    [0.96, 2.06],
    [0.5, 2.62],
    [-0.3, 2.66],
    [-0.34, 1.96],
    [-1.3, 1.92],
    [-1.34, 0],
  ],
  m: [S.brick, S.trim, S.trim, S.trim, GRASS, GRASS, S.brick, '#8f8778|4', S.brick],
});
const wall = (b, S, path, o = {}) => {
  const r = SEC(S);
  b.sweep(path, r.sec, r.m, { end: S.brick, ...o });
};
const JW = [
  { x: -2, z: 0, ry: 0 },
  { x: 2, z: 0, ry: 0 },
];
const bigGun = (b, x, y, z, ry, k = 1) =>
  b.at(x, y, z, ry, () => {
    b.box(0, 0, -0.1 * k, 0.5 * k, 0.12 * k, 1.1 * k, IRON);
    for (const s of [-1, 1])
      b.poly(
        [
          [s * 0.2 * k, 0.1 * k, 0.25 * k],
          [s * 0.2 * k, 0.1 * k, -0.5 * k],
          [s * 0.2 * k, 0.5 * k, 0],
        ][s > 0 ? 'slice' : 'reverse'](),
        IRON,
      );
    b.at(
      0,
      0.5 * k,
      0,
      0,
      () =>
        b.lathe(
          0,
          -0.6 * k,
          0,
          [
            [0, -0.06 * k],
            [0.17 * k, 0],
            [0.17 * k, 0.5 * k],
            [0.1 * k, 0.75 * k],
            [0.08 * k, 1.7 * k],
            [0.05 * k, 1.7 * k],
          ],
          8,
          '#4b5257|9',
          { flat: false },
        ),
      H - 0.1,
    );
  });

kitOf('industrial', KIT, {
  ...street('in_house1', 'Workers’ cottages', 3, house1),
  ...street('in_house2', 'Terrace house', 3.6, house2),
  ...street('in_house3', 'Bay window house', 4, house3),
  ...street('in_house4', 'Tenement', 4.6, house4),
  ...street('in_house5', 'Grand town house', 5.4, house5),
  ...street('in_shop', 'Shops', 4.2, (b, S, k, kind) =>
    lot(b, S, kind, {
      st: [
        { h: 1.2, m: [GREEN, '#5b2c2a|1', '#2f4560|1', '#6b4b2a|1'][k % 4] },
        { h: F, m: wallOf(S) },
      ],
      form: 'gable',
      pitch: Math.max(0.6, S.pitch * 0.8),
      pots: 3,
      cd: 0.6,
      dormers: 1,
      crenel: 0,
      front: (b, W, side) => {
        const f = side === 'right' ? 1 : -1;
        for (const x of [-0.92, 0.92]) win(b, S, x, 0.24, 0.94, 0.72, { a: 0, cols: 3, e: 0.03, t: '#e3d3a8|0' });
        door(b, S, 0, 0.5, 0.92, { a: 0, m: S.shut });
        b.box(0, 1.04, 0.07, W, 0.24, 0.14, S.c1.replace('|6', '|1'), { f: 'ftu' });
        if (!b.far) for (let i = 0; i < 8; i++) if (i !== 3) b.plate((i - 3.5) * 0.24, 1.1, 0.14, 0.12, '#ecd9a0|0', 0.15);
        if (k % 2) awning(b, S, f * 0.92, 1.04, 1.1, 0.6);
        for (const x of [-0.9, 0, 0.9]) win(b, S, x, 1.46, 0.4, 0.58, { a: 1, hood: 1 });
        band(b, W, 2.2, S.trim, 0.1, 0.09);
        b.box(-f * 1.32, 1.5, 0.3, 0.08, 0.16, 0.16, LAMP);
        b.light(-f * 1.32, 1.5, 0.4, 0.5);
        if (!b.far) b.bar([-f * 1.32, 1.68, 0], [-f * 1.32, 1.68, 0.32], 0.03, IRON);
      },
    }),
  ),
  in_inn: [
    'Corner pub',
    'build',
    [5, 5, 5.4],
    (b, S, k) => {
      const m = wallOf(S);
      b.at(0, 0, -0.2, 0, () => {
        b.box(0, 0, 0, 4.4, 1.25, 4, '#4b2f2a|1', { f: 'fblr' });
        b.box(0, 1.25, 0, 4.4, 1.9, 4, m, { f: 'fblr' });
        for (const [q, d, W] of [
          [0, 2, 4.4],
          [H, 2.2, 4],
          [-H, 2.2, 4],
          [PI, 2, 4.4],
        ])
          b.at(0, 0, 0, q, () =>
            b.at(0, 0, d, 0, () => {
              if (q !== PI) {
                for (const x of [-1.35, 1.35]) win(b, S, x, 0.3, 1.1, 0.68, { a: 0, cols: 3, e: 0.03, t: '#c9a45a|0' });
                door(b, S, 0, 0.6, 0.95, { a: 1, lamp: 1, m: S.shut });
                b.box(0, 1.08, 0.08, W, 0.24, 0.16, S.c1.replace('|6', '|1'), { f: 'ftu' });
              }
              row(b, S, W, 4, 1.5, 0.4, 0.58, { a: 0, hood: 1 });
              row(b, S, W, 4, 2.4, 0.36, 0.48, { a: 1 });
              band(b, W, 3.02, S.trim, 0.14, 0.14);
            }),
          );
        const h = top(b, S, 4.4, 4, 3.15, m, { form: S.form === 'flat' ? 'flat' : 'mansard' });
        if (S.form !== 'flat')
          for (const x of [-1.2, 1.2]) {
            dormer(b, S, x, 3.34, 1.92, 0.56, 0.58, { d: 0.4, wall: S.trim });
          }
        for (const x of [-1.6, 1.6]) chimney(b, x, 3.9, -0.8, 1, { pots: 4, d: 0.7 });
        b.lathe(
          2.2,
          1.35,
          2,
          [
            [0.1, -0.35],
            [0.62, 0],
            [0.62, 2],
          ],
          8,
          S.trim,
          { flat: true },
        );
        if (!b.far)
          for (const q of [0, H / 1.0, H / 2])
            b.at(2.2, 0, 2, q, () =>
              b.at(0, 0, 0.58, 0, () => {
                win(b, S, 0, 1.6, 0.3, 0.6, { a: 0, sill: 0, e: 0.02 });
                win(b, S, 0, 2.45, 0.3, 0.6, { a: 0, sill: 0, e: 0.02 });
              }),
            );
        crown(b, S, 2.2, 3.35, 2, 0.6, { n: 8, k: 0.9 });
      });
      sign(b, S, -1.9, 2.1, S.c2);
      barrel(b, -2.2, 0, 2.2);
      barrel(b, -1.9, 0, 2.3);
      lampPost(b, S, -2.35, 1.5);
    },
  ],
  in_townhall: [
    'Town hall',
    'build',
    [7, 6, 11],
    (b, S, k) => {
      const m = S.id === 'desert' ? S.plaster : S.ashlar;
      b.at(0, 0, -0.5, 0, () => {
        block(b, S, 0, 0, 6.6, 3.8, 2, 1.35, m, {
          nf: 0,
          nb: 6,
          ns: 3,
          ww: 0.44,
          wh: 0.56,
          win: { a: 2 },
          top: { form: S.form === 'flat' ? 'flat' : 'hip', pitch: Math.max(0.8, S.pitch) },
        });
        b.at(0, 0, 1.9, 0, () => {
          for (const s of [-1, 1])
            for (const x of [1.45, 2.15, 2.85]) {
              win(b, S, s * x, 0.4, 0.4, 0.8, { a: 2 });
              win(b, S, s * x, 1.72, 0.4, 0.85, { a: 2 });
            }
          band(b, 6.6, 1.32, S.trim, 0.12, 0.08);
          if (S.form !== 'flat')
            for (const x of [-2.15, 2.15]) {
              b.at(x, 0, 0, 0, () => {
                gableTop(b, S, 1.4, 2.7, 0.95, m, {
                  form: S.gable === 'horn' || S.gable === 'frame' || S.gable === 'wood' ? 'step' : S.gable,
                  z: 0.08,
                  n: 3,
                });
                b.poly(
                  O(8, 0.17, 3.05).map((p) => [...p, 0.1]),
                  GLASS,
                  { uv: O(8, 0.5, 0.5, 0.5) },
                );
              });
            }
        });
        b.box(0, 0, 1.5, 1.9, 6.4, 1.9, m, { f: 'fblr' });
        for (const q of [0, H, -H, PI])
          b.at(0, 0, 1.5, q, () =>
            b.at(0, 0, 0.95, 0, () => {
              if (!q) {
                door(b, S, 0, 0.9, 1.35, { a: 2, steps: 3, y: 0.2, lamp: 1 });
                win(b, S, 0, 2, 0.8, 1.1, { a: 2, cols: 2 });
              }
              for (const x of q === PI ? [] : [-0.4, 0.4]) if (q || 1) win(b, S, x, 3.4, 0.32, 0.8, { a: 2 });
              clock(b, 5.4, 0.62, 0.03);
              band(b, 1.9, 4.5, S.trim, 0.12, 0.08);
            }),
          );
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            b.box(sx * 0.95, 0, 1.5 + sz * 0.95, 0.3, 6.7, 0.3, S.trim, { f: 'fblr' });
            b.lathe(
              sx * 0.95,
              6.7,
              1.5 + sz * 0.95,
              [
                [0.22, 0],
                [0, 0.9],
              ],
              4,
              S.dome,
              { flat: true },
            );
          }
        crown(b, S, 0, 6.4, 1.5, 0.95, { k: S.top === 'spire' ? 0.8 : 1.05 });
        b.light(0, 6.7, 1.5, 0.8);
      });
      for (const x of [-1.6, 1.6]) lampPost(b, S, x, 2.6, 1.5);
      for (const x of [-2.6, 2.6]) flag(b, S, x, 0, 2.3, 2.2, 0.8);
    },
  ],
  in_school: [
    'Board school',
    'build',
    [6, 5, 5.4],
    (b, S, k) => {
      const m = wallOf(S);
      b.at(0, 0, -0.7, 0, () => {
        block(b, S, 0, 0, 5.6, 2.9, 2, 1.2, m, {
          nf: 6,
          nb: 5,
          ns: 2,
          ww: 0.46,
          wh: 0.6,
          wy: 0.24,
          skip: (i) => i === 2 || i === 3,
          win: { a: 0 },
          top: { pitch: Math.max(0.7, S.pitch) },
        });
        b.box(0, 0, 1.5, 1.9, 2.7, 0.7, m, { f: 'flr' });
        b.at(0, 0, 1.85, 0, () => {
          door(b, S, 0, 0.62, 1, { a: 1, steps: 2, y: 0.14, lamp: 1 });
          win(b, S, 0, 1.45, 1.1, 0.85, { a: 0, cols: 3 });
          gableTop(b, S, 1.9, 2.7, 1.1, m, { form: S.id === 'desert' ? undefined : 'curve' });
          b.poly(
            [
              [-0.4, 2.8, 0.05],
              [0.4, 2.8, 0.05],
              [0.4, 3.1, 0.05],
              [-0.4, 3.1, 0.05],
            ],
            S.trim,
          );
        });
        const y = S.form === 'flat' ? 2.6 : 3.2;
        b.box(-1.8, y - 0.5, 0, 0.62, 1.2, 0.62, S.trim, { f: 'fblr' });
        for (const q of [0, H, -H, PI])
          b.at(-1.8, 0, 0, q, () =>
            b.poly(
              arc(0, y + 0.1, 0.34, 0.5, 1).map((p) => [...p, 0.32]),
              DARK,
            ),
          );
        crown(b, S, -1.8, y + 0.7, 0, 0.31, { k: 0.9 });
        chimney(b, 1.9, y - 0.3, 0, 1.1, { pots: 4, d: 0.7 });
      });
      ironFence(b, [
        [-2.9, 2.4],
        [-0.6, 2.4],
      ]);
      ironFence(b, [
        [0.6, 2.4],
        [2.9, 2.4],
      ]);
      if (!b.far) tree(b, -2.4, 1.8, 1.3);
    },
  ],
  in_university: [
    'University',
    'build',
    [9, 8, 9],
    (b, S, k) => {
      const m = S.id === 'north' || S.id === 'inventors' || S.id === 'plains' ? S.brick : S.ashlar,
        o = {
          ww: 0.42,
          wh: 0.58,
          win: { a: 2, sill: 0 },
          band: 0,
          top: { pitch: Math.max(0.6, S.pitch * 0.9), form: S.form === 'flat' ? 'flat' : 'gable', ov: 0.08 },
        };
      for (const s of [-1, 1]) block(b, S, s * 3.4, 0, 1.9, 7.2, 2, 1.2, m, { ...o, nf: 1, nb: 1, ns: 4 });
      block(b, S, 0, -2.7, 5, 1.9, 2, 1.2, m, { ...o, nf: 5, nb: 4, ns: 0 });
      b.box(0, 0, 2.9, 5, 1.2, 0.35, m, { f: 'fbt' });
      b.box(0, 0, 2.8, 2, 5, 1.7, m, { f: 'fblr' });
      for (const [q, d] of [
        [0, 0.85],
        [H, 1],
        [-H, 1],
        [PI, 0.85],
      ])
        b.at(0, 0, 2.8, q, () =>
          b.at(0, 0, d, 0, () => {
            if (!q || q === PI) {
              b.poly(
                arc(0, 0, 1.3, 1.75, 2).map((p) => [...p, 0.02]),
                S.trim,
              );
              b.poly(
                arc(0, 0, 1.02, 1.58, 2).map((p) => [...p, 0.035]),
                DARK,
              );
            }
            if (!q) win(b, S, 0, 2.1, 0.9, 1.1, { a: 2, cols: 2 });
            clock(b, 4.2, 0.4, 0.03);
          }),
        );
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          b.lathe(
            sx,
            0,
            2.8 + sz * 0.85,
            [
              [0.24, 0],
              [0.24, 5.3],
            ],
            6,
            S.trim,
            { flat: true },
          );
          b.lathe(
            sx,
            5.3,
            2.8 + sz * 0.85,
            [
              [0.3, 0],
              [0, 0.85],
            ],
            6,
            S.dome,
            { flat: true },
          );
        }
      b.at(0, 0, 2.8, 0, () => parapet(b, S, 2, 1.7, 5, m, { crenel: 1 }));
      b.lathe(
        0,
        0,
        0,
        [
          [1.2, 0],
          [1.2, 0.08],
          [0, 0.08],
        ],
        12,
        GRASS,
        { flat: true },
      );
      b.box(0, 0, 0, 0.5, 0.7, 0.5, S.trim);
      b.lathe(
        0,
        0.7,
        0,
        [
          [0.16, 0],
          [0.18, 0.4],
          [0.1, 0.62],
          [0.12, 0.78],
          [0, 0.9],
        ],
        6,
        '#6b8f84|9',
        { soft: 1, flat: false },
      );
      const y = S.form === 'flat' ? 2.8 : 3.3;
      b.lathe(
        0,
        y - 0.3,
        -2.7,
        [
          [0.65, 0],
          [0.65, 0.9],
        ],
        8,
        S.trim,
        { flat: true },
      );
      dome(b, S, 0, y + 0.6, -2.7, 0.65, { lantern: 1 });
      if (!b.far)
        for (const [x, z] of [
          [-1.7, 1.2],
          [1.7, 1.2],
        ])
          tree(b, x, z, 1.3);
    },
  ],
  in_hospital: [
    'Hospital',
    'build',
    [9, 6, 5.6],
    (b, S, k) => {
      const m = S.id === 'desert' || S.id === 'coast' ? S.plaster : wallOf(S),
        o = { ww: 0.4, wh: 0.58, win: { a: 0 }, band: 1, top: { pitch: Math.max(0.55, S.pitch * 0.8) } };
      for (const s of [-1, 1]) {
        block(b, S, s * 3.4, 0, 1.9, 5, 2, 1.15, m, { ...o, nf: 1, nb: 1, ns: 4 });
        for (const z of [-1, 1])
          b.lathe(
            s * 3.4 + 0.0,
            S.form === 'flat' ? 2.7 : 3.0,
            z * 1.2,
            [
              [0.2, 0],
              [0.2, 0.3],
              [0.32, 0.34],
              [0, 0.6],
            ],
            6,
            S.dome,
            { flat: true },
          );
        b.box(s * 2.05, 0, -0.8, 1, 1.3, 1.2, S.trim, { f: 'fbt' });
      }
      b.at(0, 0, -0.6, 0, () => {
        block(b, S, 0, 0, 3, 3, 3, 1.15, m, { ...o, nf: 3, nb: 3, ns: 0, skip: (i) => i === 1, quoin: 1 });
        b.at(0, 0, 1.5, 0, () => {
          b.box(0, 0, 0.45, 1.5, 1.2, 0.9, S.trim, { f: 'lrt' });
          b.at(0, 0, 0.9, 0, () => {
            b.poly(
              [
                [-0.75, 0, 0],
                [0.75, 0, 0],
                [0.75, 1.2, 0],
                [-0.75, 1.2, 0],
              ],
              S.trim,
            );
            door(b, S, 0, 0.8, 0.95, { a: 1, lamp: 1, m: '#f3ecdd|1' });
          });
        });
        b.at(0, 0, 1.55, 0, () => {
          b.poly(
            O(12, 0.42, 2.88).map((p) => [...p, 0.03]),
            '#f7f1e4|0',
          );
          b.plate(0, 2.6, 0.18, 0.56, '#3f7d4a|0', 0.05);
          b.plate(0, 2.79, 0.56, 0.18, '#3f7d4a|0', 0.055);
        });
      });
      for (const x of [-1.4, 1.4]) lampPost(b, S, x, 2.2, 1.4);
      if (!b.far) for (const x of [-2, 2]) tree(b, x, 1.4, 1.2);
      b.at(0.9, 0, 2.5, H, () => {
        b.box(0, 0.22, 0, 0.6, 0.55, 1, '#f3ecdd|1');
        for (const s of [-1, 1]) for (const z of [-0.3, 0.32]) wheel(b, s * 0.32, 0.2, z, 0.2, 0.05, WOOD, { ry: H, n: 8, sp: 2 });
        b.at(0.31, 0, 0, H, () => {
          b.plate(0, 0.36, 0.09, 0.3, '#3f7d4a|0', 0);
          b.plate(0, 0.465, 0.3, 0.09, '#3f7d4a|0', 0.005);
        });
      });
    },
  ],
  in_church: [
    'Church',
    'build',
    [5, 9, 13],
    (b, S, k) => {
      const m = S.id === 'desert' ? S.plaster : S.id === 'plains' || S.id === 'inventors' || S.id === 'north' ? S.brick : S.ashlar,
        rm = S.form === 'flat' ? S.dome : S.roof,
        p = 1.1;
      b.at(0, 0, -0.8, 0, () => {
        b.box(0, 0, 0, 2.4, 3, 6, m, { f: 'fblr' });
        for (const s of [-1, 1]) b.box(s * 1.75, 0, 0, 1.1, 1.5, 6, m, { f: 'fblr' });
        b.at(0, 0, 0, H, () =>
          roof(b, rm, {
            w: 6,
            d: 2.4,
            y: 3,
            prof: [
              [0, 0],
              [1.2, 1.2 * p],
            ],
            wall: m,
            ov: 0.08,
            barge: S.trim,
          }),
        );
        for (const s of [-1, 1]) {
          const c = b.chunk(rm),
            q = [
              [s * 2.4, 1.46, 3.05],
              [s * 2.4, 1.46, -3.05],
              [s * 1.2, 2.1, -3.05],
              [s * 1.2, 2.1, 3.05],
            ];
          b.face(c, s > 0 ? q : q.reverse());
          for (const z of [3, -3]) {
            const t = [
              [s * 2.3, 1.5, z],
              [s * 1.2, 1.5, z],
              [s * 1.2, 2.1, z],
            ];
            b.poly(s > 0 === z > 0 ? [t[1], t[0], t[2]] : t, m);
          }
          b.at(s * 1.2, 0, 0, s * H, () => {
            for (let i = 0; i < 4; i++) win(b, S, (i - 1.5) * 1.45, 2.2, 0.4, 0.65, { a: 2, sill: 0, e: 0.04 });
          });
          b.at(s * 2.3, 0, 0, s * H, () => {
            for (let i = 0; i < 4; i++) win(b, S, (i - 1.5) * 1.45, 0.45, 0.44, 0.85, { a: 2, e: 0.05 });
            if (!b.far) for (let i = 0; i < 5; i++) b.box((i - 2) * 1.45, 0, 0.12, 0.2, 1.4, 0.26, S.trim, { f: 'flrt' });
          });
        }
        b.lathe(
          0,
          0,
          -3,
          [
            [1.15, 0],
            [1.15, 2.6],
          ],
          8,
          m,
          { flat: true },
        );
        b.lathe(
          0,
          2.6,
          -3,
          [
            [1.28, 0],
            [0, 1.5],
          ],
          8,
          rm,
          { flat: true },
        );
      });
      b.box(0, 0, 3.1, 1.8, 5.4, 1.8, m, { f: 'fblr' });
      for (const q of [0, H, -H, PI])
        b.at(0, 0, 3.1, q, () =>
          b.at(0, 0, 0.9, 0, () => {
            if (!q) {
              door(b, S, 0, 0.8, 1.35, { a: 2, steps: 2, y: 0.14 });
              b.poly(
                O(12, 0.46, 2.6).map((c) => [...c, 0.02]),
                S.trim,
              );
              b.poly(
                O(12, 0.37, 2.6).map((c) => [...c, 0.035]),
                GLASS,
                { uv: O(12, 0.48, 0.5, 0.5) },
              );
            } else if (q !== PI) win(b, S, 0, 1.5, 0.4, 1.1, { a: 2 });
            for (const x of [-0.3, 0.3]) {
              b.poly(
                arc(x, 3.8, 0.46, 1.25, 2).map((c) => [...c, 0.02]),
                S.trim,
              );
              b.poly(
                arc(x, 3.86, 0.32, 1.1, 2).map((c) => [...c, 0.035]),
                DARK,
              );
            }
            band(b, 1.8, 3.4, S.trim, 0.1, 0.07);
          }),
        );
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          b.box(sx * 0.9, 0, 3.1 + sz * 0.9, 0.34, 4.9, 0.34, S.trim, { f: 'fblr' });
          b.lathe(
            sx * 0.9,
            4.9,
            3.1 + sz * 0.9,
            [
              [0.2, 0],
              [0.2, 0.6],
              [0, 1.5],
            ],
            4,
            S.trim,
            { flat: true },
          );
        }
      S.top === 'onion' || S.top === 'dome'
        ? crown(b, S, 0, 5.4, 3.1, 0.9, { k: 1.2 })
        : b.lathe(
            0,
            5.4,
            3.1,
            [
              [1.06, 0],
              [0.95, 0.35],
              [0, 5.4],
            ],
            8,
            S.dome,
            { flat: true },
          );
      if (S.top !== 'onion' && S.top !== 'dome') finial(b, S, 0, 10.7, 3.1, 1.6);
    },
  ],
  in_market: [
    'Iron market hall',
    'build',
    [8, 6, 5],
    (b, S, k) => {
      pave(b, 0, 0, 8, 6);
      const c = '#3c6157|9';
      b.box(0, 0, -0.2, 7, 0.7, 4.6, S.brick, { f: 'fblr' });
      for (const [q, d, W, n] of [
        [0, 2.3, 7, 8],
        [PI, 2.3, 7, 8],
        [H, 3.5, 4.6, 5],
        [-H, 3.5, 4.6, 5],
      ])
        b.at(0, 0, -0.2, q, () =>
          b.at(0, 0, d, 0, () => {
            panes(b, [-W / 2, 0.7, 0], [W / 2, 0.7, 0], [W / 2, 1.9, 0], [-W / 2, 1.9, 0], n, 1);
            if (!b.far) for (let i = 0; i <= n; i++) b.box((i / n - 0.5) * W, 0, 0.03, 0.12, 1.95, 0.1, c, { f: 'flr' });
            band(b, W, 1.84, c, 0.16, 0.12);
          }),
        );
      b.at(0, 0, -0.2, 0, () => {
        vault(b, 2.4, 4.7, 2, 1.5, ZINC, { glass: 1, g0: 2, rib: c, ribs: 6, end: GLASS, fan: c, ec: 4 });
        for (const s of [-1, 1]) b.at(s * 2.35, 0, 0, 0, () => vault(b, 2.25, 4.6, 1.95, 0.85, ZINC, { glass: 1, g0: 3, n: 8, end: GLASS, ec: 4 }));
      });
      b.at(0, 0, 2.1, 0, () => {
        b.poly(
          arc(0, 0, 1.9, 1.75, 1).map((p) => [...p, 0.05]),
          S.trim,
        );
        b.poly(
          arc(0, 0, 1.6, 1.58, 1).map((p) => [...p, 0.07]),
          '#2b2622|0',
        );
        b.box(0, 1.98, 0.08, 2.2, 0.3, 0.16, S.c1.replace('|6', '|1'), { f: 'flrtu' });
        if (!b.far) for (let i = 0; i < 7; i++) b.plate((i - 3) * 0.27, 2.06, 0.15, 0.14, '#ecd9a0|0', 0.17);
        b.light(0, 1, 0.5, 1);
      });
      for (const x of [-2.6, 2.6])
        b.at(x, 0, 2.5, 0, () => {
          b.at(0, 1.1, -0.4, 0, () => awning(b, S, 0, 0, 1.5, 0.9, { m: x < 0 ? S.c1 : S.c2 }));
          b.box(0, 0, 0.05, 1.3, 0.4, 0.5, WOOD);
          if (!b.far) for (let i = 0; i < 4; i++) crate(b, (i - 1.5) * 0.32, 0.4, 0.05, 0.22, i * 0.2);
        });
      lampPost(b, S, -1.35, 2.75);
      lampPost(b, S, 1.35, 2.75);
    },
  ],
  in_bank: [
    'Bank',
    'build',
    [5, 6, 5.6],
    (b, S, k) => {
      b.box(0, 0, -0.1, 4.8, 0.5, 5, S.stone, { in: 0.04 });
      b.at(0, 0.5, -0.4, 0, () => {
        block(b, S, 0, 0, 4.2, 4, 2, 1.25, S.ashlar, {
          nf: 0,
          nb: 4,
          ns: 4,
          ww: 0.44,
          wh: 0.58,
          base: 0,
          win: { a: 0, hood: 2 },
          top: { form: 'flat', cap: S.trim },
        });
        for (const s of [-1, 1])
          if (!b.far)
            b.at(s * 2.1, 0, 0, s * H, () => {
              for (let i = 0; i < 5; i++) b.box((i - 2) * 0.98, 0, 0.05, 0.2, 2.4, 0.1, S.trim, { f: 'flr' });
            });
        b.at(0, 0, 2, 0, () => {
          portico(b, S, 4, 2.2, 6, 0.95, { ph: 0.85, r: 0.15 });
          door(b, S, 0, 0.8, 1.5, { a: 0, m: '#3f342c|9', steps: 0 });
          for (const x of [-1.2, 1.2]) win(b, S, x, 0.7, 0.44, 0.9, { a: 0 });
        });
      });
      for (let i = 0; i < 3; i++) b.box(0, 0, 2.55 + i * 0.17, 3, 0.4 - i * 0.13, 0.18, S.trim, { f: 'flrt' });
      dome(b, S, 0, 3.05, -0.9, 0.9, { m: GOLD, ribs: 6 });
      flag(b, S, 0, 3.9, 1.2, 1.4, 0.8);
      lampPost(b, S, -2, 2.75);
      lampPost(b, S, 2, 2.75);
    },
  ],
  in_farm: [
    'Farm',
    'build',
    [8, 7, 4.6],
    (b, S, k) => {
      b.box(0.2, 0, 0.8, 7, 0.03, 4.6, EARTH);
      const red = S.id === 'desert' || S.id === 'coast' ? S.plaster : '#8f3c2c|1';
      b.at(-1.7, 0, -1.5, 0, () => {
        b.box(0, 0, 0, 4, 1.6, 3, red, { f: 'fblr' });
        b.box(0, 0, 0, 4.1, 0.3, 3.1, S.stone);
        const z = [
          [0, 0],
          [0.55, 0.85],
          [1.5, 1.45],
        ];
        roof(b, S.form === 'flat' ? S.dome : S.roof, { w: 4, d: 3, y: 1.6, prof: z, wall: red, ov: 0.16, barge: S.trim });
        b.at(0, 0, 1.5, 0, () => {
          b.plate(0, 0, 1.4, 1.3, S.trim, 0.02);
          b.plate(0, 0.06, 1.28, 1.18, red, 0.035);
          if (!b.far)
            for (const s of [-1, 1]) {
              b.bar([s * 0.6, 0.08, 0.05], [0, 1.2, 0.05], 0.06, S.trim);
            }
          for (const x of [-1.4, 1.4]) win(b, S, x, 0.6, 0.36, 0.42, { a: 0 });
        });
        b.at(2, 0, 0, H, () => {
          b.plate(0, 0, 1.2, 1.3, S.trim, 0.02);
          b.plate(0, 0.05, 1.08, 1.2, red, 0.035);
          b.plate(0, 1.85, 0.6, 0.6, S.trim, 0.02);
        });
        b.lathe(
          0,
          2.95,
          0,
          [
            [0.2, 0],
            [0.2, 0.35],
            [0.3, 0.38],
            [0, 0.7],
          ],
          6,
          S.trim,
          { flat: true },
        );
      });
      b.lathe(
        1.3,
        0,
        -2,
        [
          [0.75, 0],
          [0.75, 3.2],
        ],
        12,
        S.brick,
        { flat: false },
      );
      b.lathe(
        1.3,
        3.2,
        -2,
        [
          [0.82, 0],
          [0.6, 0.4],
          [0, 0.65],
        ],
        12,
        ZINC,
        { soft: 1, flat: false },
      );
      if (!b.far)
        for (let i = 0; i < 5; i++)
          b.lathe(
            1.3,
            0.4 + i * 0.62,
            -2,
            [
              [0.77, 0],
              [0.77, 0.06],
            ],
            12,
            IRON,
            { flat: false },
          );
      b.at(2.9, 0, 0.7, -H, () =>
        lot(b, S, 'solo', {
          w: 2.8,
          d: 2.2,
          st: [
            { h: 1.05, m: wallOf(S) },
            { h: 0.8, m: wallOf(S) },
          ],
          form: 'gable',
          pitch: Math.max(0.6, S.pitch * 0.8),
          crenel: 0,
          front: (b, W) => {
            door(b, S, 0, 0.42, 0.78, { a: 0 });
            for (const x of [-0.9, 0.9]) {
              win(b, S, x, 0.36, 0.4, 0.46, { a: 0 });
              win(b, S, x, 1.22, 0.36, 0.42, { a: 0 });
            }
          },
        }),
      );
      b.at(-1, 0, 1.7, 0.5, () => {
        b.at(
          0,
          0.55,
          0,
          0,
          () =>
            b.lathe(
              0,
              -0.6,
              0,
              [
                [0.24, 0],
                [0.24, 1.2],
                [0, 1.24],
              ],
              10,
              '#3f5b45|9',
              { flat: false },
            ),
          H,
        );
        b.box(0, 0.4, -0.75, 0.6, 0.35, 0.5, '#3f5b45|9');
        b.lathe(
          0,
          0.75,
          0.5,
          [
            [0.06, 0],
            [0.06, 0.6],
            [0.1, 0.7],
          ],
          8,
          IRON,
          { flat: false },
        );
        for (const s of [-1, 1]) {
          wheel(b, s * 0.38, 0.42, -0.5, 0.42, 0.14, RUST, { ry: H, n: 12, sp: 3 });
          wheel(b, s * 0.28, 0.2, 0.45, 0.2, 0.1, RUST, { ry: H, n: 8, sp: 2 });
        }
        b.puff(0, 1.5, 0.5, 0.6);
      });
      for (const [x, z] of [
        [-3, 1.4],
        [-3.2, 2.3],
        [-2.4, 2.4],
      ])
        b.at(x, 0.3, z, x, () => b.cyl(0, -0.35, 0, 0.32, 0.32, 0.7, 9, '#c9a24b|2'), 0, H);
      fence(
        b,
        [
          [-3.9, 0.6],
          [-3.9, 3.3],
          [3.9, 3.3],
          [3.9, 2.4],
        ],
        0.42,
        S.trim,
        0.6,
      );
    },
  ],
  in_granary: [
    'Grain store',
    'build',
    [5, 5, 6],
    (b, S, k) => {
      const m = wallOf(S);
      block(b, S, -0.6, -0.3, 3.4, 3.8, 4, 1, m, {
        nf: 3,
        nb: 3,
        ns: 4,
        ww: 0.3,
        wh: 0.4,
        skip: (i) => i === 1,
        skipUp: (i) => i === 1,
        band: 0,
        win: { a: 1 },
        top: { pitch: Math.max(0.6, S.pitch * 0.8), form: S.form === 'flat' ? 'flat' : 'gable' },
      });
      b.at(-0.6, 0, 1.6, 0, () => {
        for (let i = 0; i < 4; i++) b.plate(0, i + 0.08, 0.66, 0.74, S.shut, 0.03);
        b.box(0, 3.95, 0.4, 0.9, 0.7, 0.8, S.timber, { f: 'flrtu' });
        if (!b.far) {
          b.bar([0, 3.95, 0.6], [0, 1.6, 0.6], 0.025, IRON);
          sack(b, 0, 1.3, 0.6, 0.22);
        }
      });
      for (const z of [-1.3, 0.4]) {
        b.lathe(
          1.75,
          0,
          z,
          [
            [0.78, 0],
            [0.78, 4.4],
          ],
          12,
          ZINC,
          { flat: false },
        );
        b.lathe(
          1.75,
          4.4,
          z,
          [
            [0.84, 0],
            [0.2, 0.45],
            [0, 0.46],
          ],
          12,
          IRON,
          { flat: false },
        );
        if (!b.far)
          for (let i = 1; i < 5; i++)
            b.lathe(
              1.75,
              i * 0.88,
              z,
              [
                [0.8, 0],
                [0.8, 0.06],
              ],
              12,
              RUST,
              { flat: false },
            );
      }
      b.bar([1.75, 4.75, -1.3], [1.75, 4.75, 0.4], 0.24, IRON);
      b.bar([1.75, 4.75, -0.4], [0.4, 4.4, -0.4], 0.24, IRON);
      for (const [x, z] of [
        [-1.8, 2],
        [-1.5, 2.1],
        [-1.65, 1.85],
        [0.6, 2.1],
      ])
        sack(b, x, 0, z, 0.18);
      wagon(b, 1.7, 1.9, '#6b4a2f|1', '#cdb98e|6', H);
    },
  ],
  in_mill: [
    'Steam mill',
    'build',
    [6, 5, 7.4],
    (b, S, k) => {
      const m = wallOf(S);
      block(b, S, -0.6, -0.4, 4.4, 3.4, 4, 1.02, m, {
        nf: 6,
        nb: 6,
        ns: 4,
        ww: 0.42,
        wh: 0.56,
        wy: 0.24,
        skip: (i) => i === 2 || i === 3,
        band: 0,
        win: { a: 1, sill: 0, e: 0.035 },
        cornice: 1,
        top: { form: S.form === 'flat' ? 'flat' : 'hip', pitch: 0.4 },
      });
      b.at(-0.6, 0, 1.3, 0, () => {
        b.poly(
          arc(0, 0, 1.2, 0.95, 0).map((p) => [...p, 0.025]),
          S.trim,
        );
        b.poly(
          arc(0, 0, 1.06, 0.86, 0).map((p) => [...p, 0.04]),
          S.shut,
        );
      });
      b.box(1.3, 0, 1, 1, 5.2, 1, m, { f: 'fblr' });
      b.at(1.3, 0, 1.5, 0, () => {
        for (let i = 0; i < 4; i++) win(b, S, 0, 0.6 + i * 1.1, 0.36, 0.6, { a: 1, sill: 0 });
      });
      crown(b, S, 1.3, 5.2, 1, 0.5, { k: 0.9 });
      stack(b, 2.3, -1.3, 0.42, 7.2, S.brick);
      b.box(2.2, 0, 0, 1.3, 1.4, 1.6, m, { f: 'fblr' });
      b.poly(
        [
          [1.5, 1.4, 0.85],
          [2.95, 1.4, 0.85],
          [2.95, 1.4, -0.85],
          [1.5, 1.4, -0.85],
        ],
        ZINC,
      );
      b.at(2.85, 0, 0, H, () => win(b, S, 0, 0.4, 0.9, 0.7, { a: 1, cols: 2 }));
      for (const [x, z] of [
        [-2.2, 1.8],
        [-1.9, 1.7],
        [-2.05, 2],
      ])
        sack(b, x, 0, z, 0.19);
      crate(b, 0.7, 0, 1.9, 0.36);
    },
  ],
  in_mine: [
    'Coal mine',
    'build',
    [7, 6, 6.8],
    (b, S, k) => {
      b.box(0, 0, 0, 6.8, 0.03, 5.8, '#4c4741|8');
      const m = wallOf(S);
      b.at(-0.6, 0, -0.6, 0, () => {
        b.box(0, 0, 0, 1.9, 1.4, 1.9, m, { f: 'fblrt' });
        b.at(0, 0, 0.95, 0, () => {
          b.poly(
            arc(0, 0, 0.9, 1.1, 1).map((p) => [...p, 0.03]),
            DARK,
          );
          b.light(0, 0.8, 0.4, 0.7);
        });
        mast(b, 0, 1.2, 0, 0.72, 0.42, 4, 3, RUST, 0.13);
        for (const s of [-1, 1]) b.bar([s * 0.5, 5.1, -0.2], [s * 0.85, 0, -2.6], 0.15, RUST);
        b.box(0, 5.2, 0, 1.2, 0.1, 1.2, IRON);
        for (const [i, x] of [
          [0, -0.25],
          [1, 0.25],
        ])
          b.part('wheel' + i, 'wheel', [x, 5.85, 0], 'x', (p) => p.at(0, 0, 0, H, () => wheel(p, 0, 0, 0, 0.62, 0.09, IRON, { n: 14, sp: 3 })));
        if (!b.far) for (const s of [-1, 1]) b.bar([s * 0.25, 5.9, -0.6], [s * 0.25, 1.5, -2.2], 0.03, IRON);
        b.at(0, 5.3, 0, 0, () => b.box(0, 1.35, 0, 1.3, 0.07, 1.3, ZINC));
        if (!b.far) for (const s of [-1, 1]) for (const z of [-1, 1]) b.bar([s * 0.55, 5.3, z * 0.55], [s * 0.55, 6.66, z * 0.55], 0.06, RUST);
      });
      b.at(-0.6, 0, -2.4, 0, () => {
        b.box(0, 0, 0, 2.8, 1.5, 1.2, m, { f: 'fblr' });
        b.at(0, 0, 0, 0, () => top(b, S, 2.8, 1.2, 1.5, m, { pitch: 0.6, form: 'gable', m: ZINC }));
      });
      stack(b, 1.4, -2.3, 0.34, 5.2, S.brick);
      b.at(1.9, 0, 0, 0, () => {
        for (const [x, z] of [
          [-0.6, -0.6],
          [0.6, -0.6],
          [-0.6, 0.6],
          [0.6, 0.6],
        ])
          b.box(x, 0, z, 0.16, 1.2, 0.16, RUST, { f: 'fblr' });
        b.box(0, 1.2, 0, 1.6, 1.3, 1.6, '#6d5a47|1', { f: 'fblru' });
        b.at(0, 0, 0, 0, () => top(b, S, 1.6, 1.6, 2.5, '#6d5a47|1', { pitch: 0.5, form: 'gable', m: ZINC }));
        b.bar([-0.8, 2.1, 0], [-1.7, 1.3, -0.4], 0.34, '#6d5a47|1');
        b.at(0, 0, 0.8, 0, () => win(b, S, 0, 1.6, 0.7, 0.5, { a: 0, cols: 2 }));
      });
      rails(b, 1.9, 0.6, 4.4);
      wagon(b, 1.9, 0, '#5a4a3c|1', COAL);
      wagon(b, 1.9, 1.6, '#7a3f30|1', COAL);
      heap(b, -2.6, 1.4, 1.1, 1.2, '#3a3733|10', 9);
      heap(b, -1.4, 2.1, 0.7, 0.6, COAL);
      heap(b, -2.7, -1.6, 0.8, 0.9, '#4a453f|10');
    },
  ],
  in_foundry: [
    'Iron works',
    'build',
    [8, 7, 8],
    (b, S, k) => {
      b.box(0, 0, 0, 7.8, 0.03, 6.8, '#544c45|8');
      const m = wallOf(S);
      b.at(-1.5, 0, -0.8, 0, () => {
        b.box(0, 0, 0, 4.6, 2, 4, m, { f: 'fblr' });
        b.at(0, 0, 0, 0, () => saw(b, S, 4.6, 4, 2, 3, 0.8, m));
        b.at(0, 0, 2, 0, () => {
          for (const x of [-1.5, 0, 1.5]) {
            b.poly(
              arc(x, 0, 1.1, 1.6, 1).map((p) => [...p, 0.02]),
              S.trim,
            );
            b.poly(
              arc(x, 0, 0.92, 1.48, 1).map((p) => [...p, 0.035]),
              x ? '#241a15|0' : '#ff8a35|11',
            );
          }
          b.light(0, 0.8, 0.8, 1.6);
        });
        b.at(-2.3, 0, 0, -H, () => row(b, S, 4, 4, 0.7, 0.56, 0.9, { a: 1, sill: 0 }));
      });
      for (const [x, h] of [
        [1.9, 6],
        [3.1, 5.2],
      ])
        b.at(x, 0, -1.7, 0, () => {
          b.lathe(
            0,
            0,
            0,
            [
              [0.85, 0],
              [0.85, 0.7],
              [0.95, 0.75],
              [0.6, h * 0.55],
              [0.5, h * 0.86],
              [0.72, h * 0.9],
              [0.72, h],
              [0.4, h],
            ],
            12,
            RUST,
            { flat: false },
          );
          if (!b.far)
            for (const y of [0.3, 1.4, 2.4, 3.4])
              b.lathe(
                0,
                y,
                0,
                [
                  [0.98 - y * 0.1, 0],
                  [0.98 - y * 0.1, 0.09],
                ],
                12,
                IRON,
                { flat: false },
              );
          b.at(0, 0, 0.84, 0, () => {
            b.poly(
              arc(0, 0.08, 0.5, 0.5, 1).map((p) => [...p, 0.05]),
              '#ff7a28|11',
            );
          });
          b.light(0, 0.4, 1.2, 1.6);
          b.light(0, h + 0.2, 0, 1.2);
          b.puff(0, h + 0.1, 0, 1.7);
        });
      b.bar([1.9, 5.3, -1.7], [3.1, 4.7, -1.7], 0.2, IRON);
      b.bar([2.5, 0.2, 0.4], [2.2, 5.5, -1.3], 0.3, IRON, { h: 0.12 });
      if (!b.far) for (let i = 1; i < 6; i++) b.bar([2.5 - i * 0.05, i * 0.9, 0.4 - i * 0.29], [2.5 - i * 0.05, 0, 0.4 - i * 0.29], 0.05, IRON);
      stack(b, -3.2, -2.9, 0.4, 7.4, S.brick);
      stack(b, -2.1, -2.9, 0.34, 6.4, S.brick);
      rails(b, 0, 2.6, 7.6, H);
      wagon(b, -1.4, 2.6, '#4a4642|9', '#8a4a34|10', H);
      wagon(b, 0.3, 2.6, '#4a4642|9', COAL, H);
      b.at(2.4, 0, 1.2, 0, () => {
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3 - i; j++)
            b.bar([-0.7, 0.08 + i * 0.13, (j - (2 - i) / 2) * 0.17], [0.8, 0.08 + i * 0.13, (j - (2 - i) / 2) * 0.17], 0.12, STEEL, { cap: 1 });
      });
      heap(b, -3.3, 1.6, 0.5, 0.5, COAL);
    },
  ],
  in_workshop: [
    'Machine shop',
    'build',
    [5, 5, 4.6],
    (b, S, k) => {
      const m = wallOf(S);
      b.at(-0.2, 0, -0.5, 0, () => {
        b.box(0, 0, 0, 4.2, 1.7, 3.4, m, { f: 'fblr' });
        saw(b, S, 4.2, 3.4, 1.7, 3, 0.75, m);
        b.at(0, 0, 1.7, 0, () => {
          b.poly(
            arc(-1.1, 0, 1.3, 1.35, 1).map((p) => [...p, 0.02]),
            S.trim,
          );
          b.poly(
            arc(-1.1, 0, 1.1, 1.22, 1).map((p) => [...p, 0.035]),
            S.shut,
          );
          for (const x of [0.35, 1.4]) win(b, S, x, 0.45, 0.8, 0.85, { a: 1, cols: 2 });
          b.at(0, 0, 0, 0, () => {
            b.at(0.0, 1.98, 0.1, 0, () => gear(b, 0.42, 0.12, 10, BRASS, { hub: IRON }));
          });
        });
        for (const [q, d, W] of [
          [-H, 2.1, 3.4],
          [H, 2.1, 3.4],
          [PI, 1.7, 4.2],
        ])
          b.at(0, 0, 0, q, () => b.at(0, 0, d, 0, () => row(b, S, W, 3, 0.45, 0.7, 0.85, { a: 1, cols: 2 })));
        stack(b, 1.7, -1.3, 0.28, 4.4, S.brick, { foot: 0 });
      });
      b.part('flywheel', 'wheel', [2.2, 0.75, 0.7], 'x', (p) => p.at(0, 0, 0, H, () => wheel(p, 0, 0, 0, 0.62, 0.12, '#8c2f26|9', { n: 14, sp: 3 })));
      b.box(2.2, 0, 0.7, 0.2, 0.7, 0.3, IRON);
      crate(b, -1.8, 0, 1.9, 0.42, 0.2);
      crate(b, -1.35, 0, 2, 0.32, 0.7);
      b.at(0.6, 0, 1.9, 0.3, () => {
        b.at(0, 0.22, 0, 0, () => gear(b, 0.3, 0.1, 9, STEEL), -H + 0.25);
      });
      barrel(b, 1.3, 0, 1.9);
    },
  ],
  in_power: [
    'Steam plant',
    'build',
    [7, 6, 9],
    (b, S, k) => {
      const m = wallOf(S);
      b.box(0, 0, 0, 6.8, 0.03, 5.8, SOOT);
      b.at(-0.5, 0, 0.3, 0, () => {
        b.box(0, 0, 0, 5, 2.6, 3.4, m, { f: 'fblr' });
        b.box(0, 0, 0, 5.1, 0.35, 3.5, S.stone);
        for (const [z, q] of [
          [1.7, 0],
          [-1.7, PI],
        ])
          b.at(0, 0, z, q, () => {
            for (let i = 0; i < 4; i++) {
              const x = (i - 1.5) * 1.2;
              if (q || i !== 0) win(b, S, x, 0.55, 0.78, 1.65, { a: 1, cols: 2, e: 0.08 });
            }
            if (!b.far) for (let i = 0; i < 5; i++) b.box((i - 2) * 1.2, 0, 0.06, 0.22, 2.6, 0.12, m, { f: 'flr' });
            band(b, 5, 2.46, S.trim, 0.14, 0.14);
          });
        b.at(-1.8, 0, 1.7, 0, () => door(b, S, 0, 0.8, 1.3, { a: 1, lamp: 1 }));
        b.at(0, 0, 0, 0, () =>
          roof(b, ZINC, {
            w: 5,
            d: 3.4,
            y: 2.6,
            prof: [
              [0, 0],
              [1.7, 0.85],
            ],
            wall: m,
            ov: 0.1,
            barge: S.trim,
          }),
        );
        b.at(0, 3.3, 0, 0, () => {
          b.box(0, 0, 0, 4, 0.42, 0.8, GLASS, { f: '' });
          for (const s of [0, PI])
            b.at(0, 0, 0, s, () =>
              b.poly(
                [
                  [-2, 0, 0.4],
                  [2, 0, 0.4],
                  [2, 0.42, 0.4],
                  [-2, 0.42, 0.4],
                ],
                GLASS,
                {
                  uv: [
                    [0, 0],
                    [8, 0],
                    [8, 1],
                    [0, 1],
                  ],
                },
              ),
            );
          b.box(0, 0.42, 0, 4.2, 0.08, 1, ZINC);
        });
        for (const s of [-1, 1])
          b.at(s * 2.5, 0, 0, s * H, () => {
            b.poly(
              O(14, 0.55, 2.35).map((p) => [...p, 0.03]),
              S.trim,
            );
            b.poly(
              O(14, 0.45, 2.35).map((p) => [...p, 0.045]),
              GLASS,
              { uv: O(14, 0.98, 1, 1) },
            );
            win(b, S, 0, 0.5, 1, 1.1, { a: 1, cols: 2 });
          });
      });
      for (const [x, h] of [
        [-2.2, 8.6],
        [-0.7, 8.6],
        [0.8, 8.6],
      ])
        stack(b, x, -2.3, 0.42, h, S.brick, { n: 12, smoke: 1.9 });
      b.at(2.75, 0, 0.3, 0, () => {
        b.lathe(
          0,
          0,
          0,
          [
            [0.55, 0],
            [0.55, 1.7],
          ],
          12,
          RUST,
          { flat: false },
        );
        b.lathe(
          0,
          1.7,
          0,
          [
            [0.55, 0],
            [0.4, 0.22],
            [0, 0.32],
          ],
          12,
          RUST,
          { soft: 1, flat: false },
        );
        if (!b.far)
          for (const y of [0.4, 1, 1.5])
            b.lathe(
              0,
              y,
              0,
              [
                [0.57, 0],
                [0.57, 0.05],
              ],
              12,
              IRON,
              { flat: false },
            );
        b.bar([0, 1.4, 0], [-0.9, 1.7, 0], 0.16, BRASS);
      });
      heap(b, 2.6, -1.9, 0.75, 0.7, COAL, 8);
      wagon(b, 2.7, 2.1, '#5a4a3c|1', COAL, H);
    },
  ],
  in_barracks: [
    'Barracks',
    'build',
    [9, 5, 5.4],
    (b, S, k) => {
      const m = wallOf(S);
      block(b, S, 0, -0.9, 8, 2.8, 3, 1, m, {
        nf: 9,
        nb: 9,
        ns: 2,
        ww: 0.32,
        wh: 0.46,
        band: 0,
        win: { a: 0, e: 0.04, sill: 0 },
        skip: (i) => i > 3 && i < 5,
        skipUp: (i) => i === 4,
        top: { form: 'flat', crenel: 1, cap: S.trim },
      });
      for (const s of [-1, 1]) {
        b.lathe(
          s * 4,
          0,
          0.5,
          [
            [0.62, 0],
            [0.62, 3.6],
          ],
          8,
          m,
          { flat: true },
        );
        b.lathe(
          s * 4,
          3.6,
          0.5,
          [
            [0.74, 0],
            [0.74, 0.35],
            [0.58, 0.35],
            [0.58, 0.05],
            [0, 0.05],
          ],
          8,
          S.trim,
          { flat: true },
        );
      }
      b.at(0, 0, 0.5, 0, () => {
        b.box(0, 0, 0.15, 1.7, 3.7, 0.5, m, { f: 'flrt' });
        b.at(0, 0, 0.4, 0, () => {
          b.poly(
            arc(0, 0, 1.15, 1.5, 1).map((p) => [...p, 0.02]),
            S.trim,
          );
          b.poly(
            arc(0, 0, 0.95, 1.38, 1).map((p) => [...p, 0.035]),
            DARK,
          );
          clock(b, 2.7, 0.36, 0.03);
        });
      });
      pave(b, 0, 1.7, 8.4, 1.6, SOOT);
      flag(b, S, 0, 3.7, 0.6, 1.8, 0.95);
      for (const x of [-2.6, 2.6]) {
        bigGun(b, x, 0, 1.6, 0, 0.9);
      }
      for (const x of [-1.3, 1.3]) lampPost(b, S, x, 1.7);
    },
  ],
  in_armoury: [
    'Armoury',
    'build',
    [6, 6, 5],
    (b, S, k) => {
      const m = wallOf(S);
      b.box(0, 0, -0.3, 5.2, 2.2, 4.4, m, { f: 'fblr' });
      b.box(0, 0, -0.3, 5.4, 0.7, 4.6, S.stone, { in: 0.08 });
      b.at(0, 0, -0.3, 0, () => vault(b, 5.2, 4.2, 2.2, 1.7, ZINC, { ends: [1, -1], end: m, rib: IRON, ribs: 3, n: 10 }));
      b.at(0, 0, 1.9, 0, () => {
        b.poly(
          arc(0, 0, 1.6, 1.8, 1).map((p) => [...p, 0.03]),
          S.trim,
        );
        b.poly(
          arc(0, 0, 1.36, 1.66, 1).map((p) => [...p, 0.045]),
          '#4a3a2c|1',
        );
        if (!b.far) for (const y of [0.35, 0.9]) b.box(0, y, 0.05, 1.3, 0.08, 0.04, IRON);
        win(b, S, 0, 2.3, 1.3, 0.75, { a: 1, cols: 3 });
        for (const x of [-1.8, 1.8]) win(b, S, x, 0.95, 0.3, 0.7, { a: 0 });
      });
      for (const sx of [-1, 1])
        for (const z of [1.9, -2.5]) {
          b.box(sx * 2.6, 0, z, 0.8, 3.1, 0.8, m, { f: 'fblr' });
          b.at(sx * 2.6, 3.1, z, 0, () => parapet(b, S, 0.8, 0.8, 0, m, { crenel: 1 }));
        }
      for (const s of [-1, 1]) b.at(s * 2.6, 0, -0.3, s * H, () => row(b, S, 3, 4, 1, 0.26, 0.6, { a: 0 }));
      bigGun(b, -1.6, 0, 2.6, 0, 0.8);
      bigGun(b, 1.6, 0, 2.6, 0, 0.8);
      if (!b.far)
        for (let i = 0; i < 6; i++)
          b.lathe(
            -0.45 + (i % 3) * 0.18 + 2.7 - 2.4,
            0,
            2.75 - (i > 2 ? 0.2 : 0),
            [
              [0.07, 0],
              [0.07, 0.24],
              [0, 0.4],
            ],
            6,
            BRASS,
            { soft: 1, flat: false },
          );
    },
  ],
  in_soldierschool: [
    'War college',
    'build',
    [8, 7, 6],
    (b, S, k) => {
      pave(b, 0, 1.6, 7.6, 3.4, '#8a7d68|8');
      const m = S.id === 'desert' ? S.plaster : S.ashlar;
      block(b, S, 0, -1.9, 7.2, 2.6, 2, 1.2, m, {
        nf: 8,
        nb: 6,
        ns: 2,
        ww: 0.36,
        wh: 0.56,
        win: { a: 0, sill: 0 },
        skip: (i) => i > 2 && i < 5,
        skipUp: (i) => i > 2 && i < 5,
        top: { form: S.form === 'flat' ? 'flat' : 'mansard' },
      });
      b.at(0, 0, -0.6, 0, () => {
        portico(b, S, 2.2, 2.2, 4, 0.8, { ph: 0.6, r: 0.13, y: 0.2 });
        door(b, S, 0, 0.7, 1.3, { a: 1, y: 0.2, steps: 0 });
      });
      dome(b, S, 0, S.form === 'flat' ? 2.6 : 3.4, -1.9, 0.85, { lantern: 1 });
      for (const x of [-2.6, 2.6])
        b.at(-2.5, 0, 1.6, 0, () => {
          b.box(0, 0, 0, 0.9, 0.5, 0.9, S.trim);
          b.box(0, 0.5, 0, 0.3, 0.55, 0.9, '#6b8f84|9', { in: 0.04 });
          b.lathe(
            0,
            1.0,
            0.05,
            [
              [0.13, 0],
              [0.15, 0.3],
              [0.09, 0.45],
              [0, 0.6],
            ],
            6,
            '#6b8f84|9',
            { soft: 1, flat: false },
          );
          b.bar([0, 1.0, 0.45], [0, 1.35, 0.62], 0.2, '#6b8f84|9', { cap: 1 });
          for (const s of [-1, 1]) for (const z of [-0.35, 0.35]) b.bar([s * 0.1, 0.5, z], [s * 0.1, 0.1, z], 0.07, '#6b8f84|9');
          b.bar([0.15, 1.3, 0.1], [0.3, 2, 0.3], 0.04, STEEL);
        });
      bigGun(b, 2.4, 0, 1.2, 0.2, 1);
      bigGun(b, 1.2, 0, 1.4, 0.2, 0.8);
      flag(b, S, 0, 0, 1.6, 3.4, 1.1);
      ironFence(b, [
        [-3.8, 0.2],
        [-3.8, 3.2],
        [-0.8, 3.2],
      ]);
      ironFence(b, [
        [0.8, 3.2],
        [3.8, 3.2],
        [3.8, 0.2],
      ]);
      for (const x of [-0.8, 0.8]) lampPost(b, S, x, 3.2);
    },
  ],
  in_station: [
    'Railway station',
    'build',
    [8, 8, 5.2],
    (b, S, k) => {
      const m = wallOf(S),
        c = '#3c6157|9';
      b.at(0, 0, 2.4, 0, () => {
        block(b, S, 0, 0, 7.4, 2, 1, 1.5, m, {
          nf: 7,
          nb: 0,
          ns: 1,
          ww: 0.5,
          wh: 0.55,
          skip: (i) => i > 1 && i < 5,
          win: { a: 1 },
          top: { form: S.form === 'flat' ? 'flat' : S.form === 'mansard' ? 'mansard' : 'hip', pitch: Math.max(0.55, S.pitch) },
        });
        b.box(0, 0, 0.25, 2.6, 2.6, 2, m, { f: 'fblr' });
        b.at(0, 0, 1.25, 0, () => {
          for (const x of [-0.8, 0, 0.8]) {
            b.poly(
              arc(x, 0, 0.68, 1.25, 1).map((p) => [...p, 0.02]),
              S.trim,
            );
            b.poly(
              arc(x, 0, 0.52, 1.15, 1).map((p) => [...p, 0.035]),
              x ? S.shut : DARK,
            );
          }
          b.box(0, 1.38, 0.35, 2.7, 0.08, 0.7, c, { f: 'flrtu' });
          gableTop(b, S, 2.6, 2.6, 0.95, m, { form: S.id === 'desert' ? undefined : 'curve', z: 0.05 });
          clock(b, 2.45, 0.5, 0.07);
        });
        top(b, S, 2.6, 2, 2.6, m, { pitch: 0.5, form: 'gable', m: S.form === 'flat' ? S.dome : undefined });
      });
      b.at(0, 0, -1.3, 0, () => {
        b.at(0, 0, 0, 0, () =>
          vault(b, 5.6, 5.4, 1.7, 1.9, ZINC, { glass: 1, g0: 3, n: 10, pane: 1.3, rib: c, ribs: 4, ends: [-1], end: '#4a5a58|9' }),
        );
        if (!b.far)
          for (const s of [-1, 1])
            for (let i = 0; i < 6; i++) {
              b.bar([s * 2.75, 0, (i - 2.5) * 1.05], [s * 2.75, 1.75, (i - 2.5) * 1.05], 0.12, c);
            }
        for (const s of [-1, 1]) b.box(s * 2.76, 1.6, 0, 0.12, 0.16, 5.4, c);
        b.box(0, 0, 0, 1.3, 0.26, 5.4, S.stone);
        for (const s of [-1, 1]) {
          b.box(s * 2.5, 0, 0, 0.7, 0.26, 5.4, S.stone);
          rails(b, s * 1.4, 0, 5.4);
        }
        engine(b, -1.4, 1.2, S);
        wagon(b, -1.4, -0.7, S.c1.replace('|6', '|1'), IRON);
        wagon(b, 1.4, -0.6, '#6b4a2f|1', COAL);
        b.light(0, 1.6, 0, 1);
      });
      lampPost(b, S, -2.6, 3.8, 1.4);
      lampPost(b, S, 2.6, 3.8, 1.4);
    },
  ],
  in_factory: [
    'Factory',
    'build',
    [9, 7, 9],
    (b, S, k) => {
      const m = wallOf(S);
      b.box(0, 0, 0, 8.8, 0.03, 6.8, SOOT);
      b.at(-0.6, 0, -0.7, 0, () => {
        b.box(0, 0, 0, 6.6, 1.9, 4.4, m, { f: 'fblr' });
        saw(b, S, 6.6, 4.4, 1.9, 5, 0.85, m);
        for (const [z, q] of [
          [2.2, 0],
          [-2.2, PI],
        ])
          b.at(0, 0, z, q, () => {
            for (let i = 0; i < 5; i++)
              if (q || i !== 2) win(b, S, (i - 2) * 1.32, 0.45, 0.94, 1.05, { a: 0, cols: 3, e: 0.06 });
              else {
                b.plate(0, 0, 1.1, 1.4, S.trim, 0.02);
                b.plate(0, 0, 0.94, 1.3, S.shut, 0.035);
              }
          });
        b.at(-3.3, 0, 0, -H, () => row(b, S, 4.4, 3, 0.45, 0.94, 1.05, { a: 0, cols: 3 }));
      });
      b.at(3.2, 0, 0.9, 0, () => {
        block(b, S, 0, 0, 2, 2.6, 3, 1, m, {
          nf: 2,
          nb: 2,
          ns: 3,
          ww: 0.38,
          wh: 0.5,
          skip: () => true,
          win: { a: 1, sill: 0 },
          band: 0,
          top: { form: S.form === 'flat' ? 'flat' : 'mansard' },
        });
        b.at(0, 0, 1.3, 0, () => {
          door(b, S, 0, 0.6, 0.9, { a: 1, lamp: 1 });
          b.box(0, 2.98, 0.08, 1.9, 0.3, 0.1, S.c1.replace('|6', '|1'));
          if (!b.far) for (let i = 0; i < 6; i++) b.plate((i - 2.5) * 0.28, 3.05, 0.17, 0.16, '#ecd9a0|0', 0.14);
        });
      });
      for (const [x, h] of [
        [2.6, 8.8],
        [3.7, 7.8],
      ])
        stack(b, x, -2.2, 0.42, h, S.brick, { n: 12, smoke: 2 });
      b.box(3.1, 0, -1.3, 1.8, 1.2, 1.2, m, { f: 'fblrt' });
      rails(b, -0.8, 2.7, 6.6, H);
      wagon(b, -2.4, 2.7, '#5a4a3c|1', COAL, H);
      wagon(b, -0.8, 2.7, '#7a3f30|1', '#a87f50|1', H);
      for (const [x, z] of [
        [1.4, 2.4],
        [1.8, 2.5],
        [1.5, 2.9],
      ])
        crate(b, x, 0, z, 0.36, x);
    },
  ],
  in_warehouse: [
    'Warehouse',
    'build',
    [6, 5, 5],
    (b, S, k) => {
      const m = wallOf(S);
      b.at(0, 0, -0.4, 0, () => {
        b.box(0, 0, 0, 5.4, 3.2, 3.6, m, { f: 'fblr' });
        b.box(0, 0, 0, 5.5, 0.3, 3.7, S.stone);
        for (const [z, q] of [
          [1.8, 0],
          [-1.8, PI],
        ])
          b.at(0, 0, z, q, () => {
            for (let f = 0; f < 3; f++) {
              for (const s of [-1, 1]) {
                b.poly(
                  arc(s * 1.35, f * 1.05 + (f ? 0.04 : 0), 0.8, 0.86, f ? 0 : 1).map((p) => [...p, 0.03]),
                  S.shut,
                );
                for (const x of [0.62, 2.1]) win(b, S, s * x, f * 1.05 + 0.34, 0.32, 0.46, { a: 1, sill: 0 });
              }
            }
            if (!q)
              for (const s of [-1, 1]) {
                b.bar([s * 1.35, 3.35, 0], [s * 1.35, 3.35, 0.7], 0.1, IRON, { cap: 1 });
                if (!b.far) {
                  b.bar([s * 1.35, 3.3, 0.62], [s * 1.35, 1.2 + s * 0.5, 0.62], 0.025, IRON);
                  crate(b, s * 1.35, 0.85 + s * 0.5, 0.62, 0.36, 0.2);
                }
              }
            band(b, 5.4, 3.06, S.trim, 0.12, 0.1);
            if (!b.far && !q) {
              b.box(0, 2.72, 0.05, 4.6, 0.26, 0.04, '#efe4c8|0', { f: 'f' });
              for (let i = 0; i < 9; i++) if (i !== 4) b.plate((i - 4) * 0.46, 2.77, 0.26, 0.16, S.c1, 0.075);
            }
          });
        for (const s of [-1, 1])
          b.at(s * 1.35, 0, 0, -H, () =>
            S.form === 'flat'
              ? 0
              : roof(b, S.roof, {
                  w: 3.6,
                  d: 2.7,
                  y: 3.2,
                  prof: [
                    [0, 0],
                    [1.35, 1],
                  ],
                  open: '',
                  ov: 0,
                  wall: m,
                }),
          );
        if (S.form === 'flat') parapet(b, S, 5.4, 3.6, 3.2, m, {});
        else
          for (const s of [-1, 1])
            for (const [z, q] of [
              [1.8, 0],
              [-1.8, PI],
            ])
              b.at(s * 1.35, 0, z, q, () =>
                gableTop(b, S, 2.7, 3.2, 1.05, m, {
                  form: S.gable === 'horn' || S.gable === 'wood' || S.gable === 'frame' ? 'gable' : S.gable,
                  z: 0.05,
                  n: 3,
                }),
              );
      });
      for (const [x, z, s] of [
        [-2.3, 2, 0.42],
        [-1.9, 2.1, 0.3],
        [2.3, 2, 0.4],
        [2.2, 1.98, 0.3],
        [0, 2.1, 0.4],
      ])
        crate(b, x, 0, z, s, x);
      barrel(b, 0.45, 0, 2.05);
      wagon(b, 1.2, 2.2, '#6b4a2f|1', '#cdb98e|6', H);
    },
  ],
  in_gasworks: [
    'Gas works',
    'build',
    [6, 5, 4.6],
    (b, S, k) => {
      b.box(0, 0, 0, 5.8, 0.03, 4.8, SOOT);
      const c = '#3c6157|9';
      b.lathe(
        -1.1,
        0,
        -0.2,
        [
          [1.6, 0],
          [1.6, 0.5],
          [1.5, 0.5],
        ],
        16,
        S.brick,
        { flat: false },
      );
      b.lathe(
        -1.1,
        0.4,
        -0.2,
        [
          [1.42, 0],
          [1.42, 2.2],
          [1.0, 2.5],
          [0, 2.62],
        ],
        16,
        '#7d5a4a|9',
        { flat: false },
      );
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 2 * PI,
          e = ((i + 1) / 8) * 2 * PI,
          p = [-1.1 + Math.sin(a) * 1.6, -0.2 + Math.cos(a) * 1.6],
          q = [-1.1 + Math.sin(e) * 1.6, -0.2 + Math.cos(e) * 1.6];
        b.bar([p[0], 0.4, p[1]], [p[0], 4, p[1]], 0.13, c);
        for (const y of [2.2, 3.95]) if (!b.far || y > 3) b.bar([p[0], y, p[1]], [q[0], y, q[1]], 0.09, c);
      }
      b.at(1.8, 0, -0.8, 0, () => {
        b.box(0, 0, 0, 1.7, 1.4, 2.6, wallOf(S), { f: 'fblr' });
        top(b, S, 1.7, 2.6, 1.4, wallOf(S), { pitch: 0.55, form: 'gable', m: ZINC });
        b.at(0, 0, 1.3, 0, () => {
          door(b, S, 0, 0.6, 0.95, { a: 1, lamp: 1 });
        });
        b.at(0.85, 0, 0, H, () => row(b, S, 2.6, 3, 0.5, 0.4, 0.6, { a: 1 }));
      });
      stack(b, 2.4, -2, 0.26, 4.6, S.brick, { foot: 0 });
      b.bar([0.4, 0.25, 0.6], [1.8, 0.25, 0.6], 0.2, BRASS);
      heap(b, 1.9, 1.6, 0.6, 0.5, COAL);
      lampPost(b, S, 0.5, 2);
    },
  ],
  // ---- the brick fort
  in_wall: [
    'Brick fort wall',
    'wall',
    [4, 2.8, 2.7],
    (b, S, k) => {
      wall(b, S, [
        [-2, 0],
        [2, 0],
      ]);
      b.at(0, 0, 1.06, 0, () => {
        for (const x of [-1, 1]) {
          b.poly(
            arc(x, 0.5, 1.2, 1.05, 1).map((p) => [...p, 0.03 - (p[1] - 0.5) * 0.045 + 0.02]),
            S.trim,
          );
          b.poly(
            arc(x, 0.72, 0.5, 0.4, 0).map((p) => [...p, 0.075 - (p[1] - 0.5) * 0.045]),
            DARK,
          );
        }
      });
    },
    { join: JW },
  ],
  in_wall_guns: [
    'Brick fort wall with guns',
    'wall',
    [4, 3.4, 2.8],
    (b, S, k) => {
      wall(b, S, [
        [-2, 0],
        [2, 0],
      ]);
      for (const x of [-1, 1]) {
        bigGun(b, x, 1.96, -0.55, 0, 1.15);
        b.at(x, 0, 1.06, 0, () => {
          b.poly(
            arc(0, 0.5, 1.2, 1.05, 1).map((p) => [...p, 0.05 - (p[1] - 0.5) * 0.045]),
            S.trim,
          );
          b.poly(
            arc(0, 0.72, 0.62, 0.5, 0).map((p) => [...p, 0.075 - (p[1] - 0.5) * 0.045]),
            DARK,
          );
          b.at(
            0,
            0.98,
            0,
            0,
            () =>
              b.lathe(
                0,
                0,
                0,
                [
                  [0.11, 0],
                  [0.09, 0.7],
                  [0.05, 0.7],
                ],
                8,
                '#4b5257|9',
                { flat: false },
              ),
            H,
          );
        });
      }
      if (!b.far)
        for (const x of [-0.2, 0, 0.2])
          b.lathe(
            x,
            1.95,
            -0.8,
            [
              [0.07, 0],
              [0.07, 0.24],
              [0, 0.4],
            ],
            6,
            BRASS,
            { soft: 1, flat: false },
          );
    },
    { join: JW },
  ],
  in_corner: [
    'Fort corner with gun tower',
    'wall',
    [5, 5, 4.4],
    (b, S, k) => {
      wall(b, S, [
        [-4, 0],
        [0, 0],
        [0, -4],
      ]);
      b.lathe(
        0.2,
        -0.3,
        0.2,
        [
          [2.2, 0],
          [2.05, 2.7],
          [2.15, 2.75],
          [2.15, 2.95],
          [2, 2.97],
          [1.7, 3.5],
          [1.35, 3.5],
          [1.35, 2.9],
          [0, 2.9],
        ],
        16,
        S.brick,
        { flat: false },
      );
      b.lathe(
        0.2,
        2.42,
        0.2,
        [
          [2.18, 0],
          [2.18, 0.2],
        ],
        16,
        S.trim,
        { flat: false },
      );
      for (const a of [-0.35, 0.35, 1.2, 1.95])
        b.at(0.2, 0, 0.2, a, () =>
          b.at(0, 0, 2.08, 0, () => {
            b.poly(
              arc(0, 0.9, 0.7, 0.62, 1).map((p) => [...p, 0.06]),
              S.trim,
            );
            b.poly(
              arc(0, 0.98, 0.44, 0.44, 0).map((p) => [...p, 0.08]),
              DARK,
            );
          }),
        );
      b.part('turret', 'turret', [0.2, 2.6, 0.2], 'y', (p) => {
        p.lathe(
          0,
          0,
          0,
          [
            [1.05, 0],
            [1.05, 0.45],
            [0.85, 0.8],
            [0, 0.95],
          ],
          14,
          '#4b5257|9',
          { soft: 1, flat: false },
        );
        for (const x of [-0.25, 0.25])
          p.at(
            x,
            0.45,
            0.7,
            0,
            () =>
              p.lathe(
                0,
                0,
                0,
                [
                  [0.14, 0],
                  [0.09, 1.5],
                  [0.05, 1.5],
                ],
                8,
                IRON,
                { flat: false },
              ),
            H - 0.08,
          );
      });
    },
    {
      join: [
        { x: -4, z: 0, ry: 0 },
        { x: 0, z: -4, ry: H },
      ],
    },
  ],
  in_gate: [
    'Fort gate',
    'wall',
    [4, 4, 4.6],
    (b, S, k) => {
      for (const s of [-1, 1])
        wall(
          b,
          S,
          s < 0
            ? [
                [-2, 0],
                [-1.2, 0],
              ]
            : [
                [1.2, 0],
                [2, 0],
              ],
        );
      b.box(0, 0, -0.1, 2.5, 3.2, 3, S.brick, { f: 'fblr' });
      for (const [z, q] of [
        [1.4, 0],
        [-1.6, PI],
      ])
        b.at(0, 0, z, q, () => {
          b.poly(
            arc(0, 0, 1.7, 1.95, 1).map((p) => [...p, 0.02]),
            S.trim,
          );
          b.poly(
            arc(0, 0, 1.4, 1.78, 1).map((p) => [...p, 0.035]),
            DARK,
          );
          if (!b.far) for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) b.bar([x, 0, 0.06], [x, 1.55, 0.06], 0.05, IRON);
          band(b, 2.5, 2.2, S.trim, 0.12, 0.1);
          for (const x of [-0.85, 0.85]) win(b, S, x, 2.5, 0.2, 0.42, { a: 0 });
          clock(b, 2.75, 0.24, 0.03);
        });
      b.at(0, 0, -0.1, 0, () => parapet(b, S, 2.5, 3, 3.2, S.brick, { crenel: 1 }));
      for (const s of [-1, 1]) {
        b.lathe(
          s * 1.25,
          0,
          1.4,
          [
            [0.42, 0],
            [0.42, 3.6],
            [0.52, 3.65],
            [0.52, 4],
            [0.36, 4],
            [0.36, 3.7],
            [0, 3.7],
          ],
          8,
          S.brick,
          { flat: true },
        );
      }
      flag(b, S, 0, 3.2, -0.3, 1.8, 0.9);
      lampPost(b, S, -0.95, 2, 1.2);
      b.box(0, 0.01, 2.1, 1.7, 0.08, 1.3, S.timber);
    },
    { join: JW },
  ],
  in_battery: [
    'Gun battery',
    'wall',
    [8, 5, 4.2],
    (b, S, k) => {
      const p = [
        [-4, 0],
        [-3, 0],
        [-2.4, 1.4],
        [2.4, 1.4],
        [3, 0],
        [4, 0],
      ];
      wall(b, S, p);
      b.poly(
        [
          [-2.4, 1.93, 0.6],
          [2.4, 1.93, 0.6],
          [3, 1.93, -1.3],
          [-3, 1.93, -1.3],
        ],
        '#8f8778|4',
      );
      b.poly(
        [
          [3, 0, -1.33],
          [-3, 0, -1.33],
          [-3, 1.93, -1.33],
          [3, 1.93, -1.33],
        ],
        S.brick,
      );
      b.at(0, 0, 2.46, 0, () => {
        for (let i = 0; i < 4; i++) {
          const x = (i - 1.5) * 1.15;
          b.poly(
            arc(x, 0.4, 0.95, 1.1, 1).map((p) => [...p, 0.05 - (p[1] - 0.4) * 0.045]),
            S.trim,
          );
          b.poly(
            arc(x, 0.6, 0.55, 0.5, 0).map((p) => [...p, 0.075 - (p[1] - 0.4) * 0.045]),
            DARK,
          );
          b.at(
            x,
            0.88,
            0,
            0,
            () =>
              b.lathe(
                0,
                0,
                0,
                [
                  [0.12, 0],
                  [0.09, 0.8],
                  [0.05, 0.8],
                ],
                8,
                '#4b5257|9',
                { flat: false },
              ),
            H,
          );
        }
      });
      for (const x of [-1.6, 0, 1.6]) bigGun(b, x, 1.95, 0.6, 0, 1.3);
      flag(b, S, 0, 1.95, -0.9, 2.2, 1);
    },
    {
      join: [
        { x: -4, z: 0, ry: 0 },
        { x: 4, z: 0, ry: 0 },
      ],
    },
  ],
  // ---------------------------------------------------------------- three great works
  in_great_terminus: [
    'Great railway terminus and iron tower',
    'great',
    [16, 13, 21],
    (b, S, k) => {
      const m =
          S.id === 'desert' || S.id === 'coast' ? S.plaster : S.id === 'empire' || S.id === 'mountain' || S.id === 'forest' ? S.ashlar : S.brick,
        c = '#3c6157|9';
      pave(b, 0, 0, 16, 13);
      b.at(-2.6, 0, 0, 0, () => {
        // head building
        b.at(0, 0, 3, 0, () => {
          block(b, S, 0, 0, 10, 2.6, 2, 1.4, m, {
            nf: 0,
            nb: 0,
            ns: 2,
            ww: 0.5,
            wh: 0.6,
            win: { a: 1 },
            top: { form: S.form === 'flat' ? 'flat' : 'mansard' },
          });
          b.at(0, 0, 1.3, 0, () => {
            for (const s of [-1, 1])
              for (const x of [2.3, 3.1, 3.9]) {
                win(b, S, s * x, 0.35, 0.52, 0.85, { a: 1 });
                win(b, S, s * x, 1.75, 0.48, 0.82, { a: 1, hood: 0 });
              }
            if (S.form !== 'flat') for (const x of [-3.4, -2.6, 2.6, 3.4]) dormer(b, S, x, 2.98, -0.06, 0.5, 0.56, { d: 0.4, wall: S.trim });
            band(b, 10, 1.36, S.trim, 0.12, 0.1);
          });
          for (const s of [-1, 1]) {
            b.box(s * 5, 0, 0, 1.6, 4.4, 1.6, m, { f: 'fblr' });
            for (const q of [0, H, -H, PI])
              b.at(s * 5, 0, 0, q, () =>
                b.at(0, 0, 0.8, 0, () => {
                  for (const y of [0.5, 1.7, 2.9]) win(b, S, 0, y, 0.5, 0.85, { a: 1 });
                  band(b, 1.6, 4.0, S.trim, 0.14, 0.1);
                }),
              );
            crown(b, S, s * 5, 4.4, 0, 0.8, { k: 1 });
          }
          b.box(0, 0, 0.3, 4, 3.9, 2.9, m, { f: 'fblr' });
          b.at(0, 0, 1.75, 0, () => {
            b.poly(
              arc(0, 1.35, 3.1, 2.1, 1, 12).map((p) => [...p, 0.03]),
              S.trim,
            );
            const g = arc(0, 1.42, 2.8, 1.92, 1, 12);
            b.poly(
              g.map((p) => [...p, 0.05]),
              GLASS,
              { uv: g.map((p) => [(p[0] / 2.8 + 0.5) * 7, ((p[1] - 1.42) / 1.92) * 3]) },
            );
            if (!b.far)
              for (let i = 1; i < 6; i++) {
                const a = (i / 6) * PI;
                b.bar([0, 1.94, 0.08], [Math.cos(a) * 1.38, 1.94 + Math.sin(a) * 1.38, 0.08], 0.07, c);
              }
            for (const x of [-1.3, -0.43, 0.43, 1.3]) {
              b.poly(
                arc(x, 0, 0.76, 1.18, 1).map((p) => [...p, 0.03]),
                S.trim,
              );
              b.poly(
                arc(x, 0, 0.58, 1.08, 1).map((p) => [...p, 0.05]),
                S.shut,
              );
            }
            b.box(0, 1.24, 0.5, 4.2, 0.1, 1, c, { f: 'flrtu' });
            if (!b.far) for (const x of [-1.9, -0.65, 0.65, 1.9]) b.bar([x, 0, 0.92], [x, 1.26, 0.92], 0.08, c);
            gableTop(b, S, 4, 3.9, 1.15, m, { form: S.id === 'desert' ? 'crenel' : 'curve', z: 0.12 });
            clock(b, 4.25, 0.56, 0.14);
            for (const s of [-1, 1]) {
              b.box(s * 1.85, 0, 0.1, 0.4, 4.3, 0.3, S.trim, { f: 'flrt' });
              b.lathe(
                s * 1.85,
                4.3,
                0.1,
                [
                  [0.18, 0],
                  [0.24, 0.2],
                  [0, 0.6],
                ],
                8,
                GOLD,
                { soft: 1 },
              );
            }
            b.light(0, 2.4, 1.2, 1.6);
          });
          b.at(0, 0, 0.3, 0, () => top(b, S, 4, 2.9, 3.9, m, { form: 'gable', pitch: 0.6, m: S.dome }));
        });
        // the train shed: three glass vaults
        b.at(0, 0, -2.6, 0, () => {
          b.at(0, 0, 0, 0, () =>
            vault(b, 5, 8, 2.3, 2.6, ZINC, { glass: 1, g0: 2, n: 12, pane: 1.3, rib: c, ribs: 5, rw: 0.1, ends: [-1], end: GLASS, ec: 8, fan: c }),
          );
          for (const s of [-1, 1])
            b.at(s * 4, 0, 0, 0, () =>
              vault(b, 3, 8, 2.1, 1.3, ZINC, { glass: 1, g0: 2, n: 8, pane: 1.6, rib: c, ribs: 4, ends: [-1], end: GLASS, ec: 5 }),
            );
          for (const x of [-5.45, -2.5, 2.5, 5.45]) {
            b.box(x, 2.0, 0, 0.16, 0.24, 8, c);
            for (let i = 0; i < (b.far ? 2 : 5); i++) b.bar([x, 0, (i - 2) * 1.9], [x, 2.05, (i - 2) * 1.9], 0.14, c);
          }
          for (const x of [-4, -1.5, 1.5, 4]) rails(b, x, 0, 8);
          for (const x of [-2.75, 0, 2.75]) b.box(x, 0, 0, x ? 1.1 : 1.6, 0.26, 8, S.stone);
          engine(b, -1.5, -2.6, S, PI);
          for (const z of [-0.8, 0.8]) wagon(b, -1.5, z, S.c1.replace('|6', '|1'), IRON);
          engine(b, 4, -2.4, S, PI);
          wagon(b, 4, -0.5, '#6b4a2f|1', COAL);
          b.light(0, 2, -2, 1.6);
          b.light(0, 2, 2, 1.6);
        });
      });
      // the iron tower
      b.at(5.6, 0, 1.6, 0, () => {
        const T = S.id === 'inventors' ? '#8a5f3a|9' : '#75523c|9';
        for (const s of [-1, 1]) for (const z of [-1, 1]) b.box(s * 1.85, 0, z * 1.85, 1.0, 0.45, 1.0, S.stone, { in: 0.08 });
        const E = (y) => 1.85 * Math.exp(-y * 0.17),
          leg = (y0, y1, w) => {
            for (const sx of [-1, 1])
              for (const sz of [-1, 1]) {
                const e = E(y0),
                  g = E(y1),
                  a = [sx * e, y0, sz * e],
                  q = [sx * g, y1, sz * g];
                const t = w * 1.9;
                for (const [dx, dz] of b.far
                  ? [[0, 0]]
                  : [
                      [-1, -1],
                      [1, -1],
                      [1, 1],
                      [-1, 1],
                    ])
                  b.bar(
                    [a[0] + dx * t * 0.5, a[1], a[2] + dz * t * 0.5],
                    [q[0] + dx * t * 0.42, q[1], q[2] + dz * t * 0.42],
                    b.far ? w * 2.2 : w * 0.62,
                    T,
                  );
                if (!b.far)
                  for (let j = 0; j < 2; j++) {
                    const u = (r, dx, dz) => [a[0] + (q[0] - a[0]) * r + dx * t * 0.5, y0 + (y1 - y0) * r, a[2] + (q[2] - a[2]) * r + dz * t * 0.5],
                      r0 = j / 2,
                      r1 = (j + 1) / 2;
                    b.bar(u(r0, sx, -1), u(r1, sx, 1), w * 0.32, T);
                    b.bar(u(r0, -1, sz), u(r1, 1, sz), w * 0.32, T);
                  }
              }
          };
        leg(0.4, 2.3, 0.24);
        leg(2.3, 4.3, 0.21);
        leg(4.7, 6.6, 0.17);
        leg(6.6, 8.5, 0.15);
        for (const [q, r] of [
          [0, 1],
          [H, 1],
          [PI, 1],
          [-H, 1],
        ])
          b.at(0, 0, 0, q, () => {
            const n = b.far ? 3 : 6;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * PI,
                e = ((i + 1) / n) * PI,
                R = 1.5,
                z = E(2.4) + 0.02;
              b.bar([Math.cos(a) * R, 2.0 + Math.sin(a) * R * 0.95, z], [Math.cos(e) * R, 2.0 + Math.sin(e) * R * 0.95, z], 0.13, T);
            }
          });
        for (const [y, h] of [
          [4.3, 0.34],
          [8.5, 0.28],
        ]) {
          const e = E(y) * 2 + 0.55;
          b.box(0, y, 0, e, h, e, T, { f: 'fblrtu', in: -0.08 });
          b.box(0, y + h, 0, e + 0.1, 0.06, e + 0.1, S.trim);
          if (!b.far)
            for (const q of [0, H, PI, -H])
              b.at(0, 0, 0, q, () => {
                b.at(0, 0, e / 2 + 0.06, 0, () => {
                  b.bar([-e / 2, y + h + 0.24, 0], [e / 2, y + h + 0.24, 0], 0.04, T);
                  for (let i = 0; i < 7; i++) b.bar([(i / 6 - 0.5) * e, y + h, 0], [(i / 6 - 0.5) * e, y + h + 0.24, 0], 0.03, T);
                });
              });
          b.light(0, y + h + 0.3, 0, 1.4);
        }
        mast(b, 0, 8.8, 0, 0.42, 0.13, 8.2, 7, T, 0.1, { curve: 1.5, thin: 0.35 });
        b.box(0, 17, 0, 0.75, 0.12, 0.75, T);
        b.cyl(0, 17.12, 0, 0.26, 0.24, 0.5, 8, GLASS, { cap: 0 });
        dome(b, S, 0, 17.62, 0, 0.3, { m: BRASS, form: 'round', n: 10 });
        flag(b, S, 0, 18.1, 0, 2, 1.1);
        b.light(0, 17.4, 0, 2);
      });
      for (const [x, z] of [
        [-6.2, 5.2],
        [-3.6, 5.6],
        [-1.6, 5.6],
        [1, 5.2],
      ])
        lampPost(b, S, x, z, 1.5);
      if (!b.far)
        for (const [x, z] of [
          [3.2, -3],
          [4.6, -4.4],
          [6.6, -3.2],
          [7.2, 4.8],
          [4.8, 5],
        ])
          tree(b, x, z, 1.7);
      b.at(-5, 0, 5.4, H, () => {
        b.box(0, 0.25, 0, 0.5, 0.5, 0.8, S.shut);
        for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) wheel(b, s * 0.28, 0.22, z, 0.2, 0.05, WOOD, { ry: H, n: 8, sp: 2 });
      });
    },
  ],
  in_great_glass: [
    'Palace of glass',
    'great',
    [15, 9, 10],
    (b, S, k) => {
      const c = '#e9e6d8|9',
        g = (W, h, x, y, z, n, r) =>
          panes(b, [x - W / 2, y, z], [x + W / 2, y, z], [x + W / 2, y + h, z], [x - W / 2, y + h, z], Math.round(n / 2), Math.ceil(r / 2));
      b.box(0, 0, 0, 15, 0.3, 9, S.stone, { in: 0.12 });
      b.at(0, 0.3, 0, 0, () => {
        const hall = (w, d, y, h, n, m) => {
          for (const [q, D, W, N] of [
            [0, d / 2, w, n],
            [PI, d / 2, w, n],
            [H, w / 2, d, m],
            [-H, w / 2, d, m],
          ])
            b.at(0, 0, 0, q, () => {
              g(W, h, 0, y, D, N * 2, 2);
              if (b.far) return;
              for (let i = 0; i <= N; i++) b.box((i / N - 0.5) * W, y, D + 0.03, 0.09, h, 0.08, c, { f: 'flr' });
              b.box(0, y + h - 0.06, D + 0.05, W + 0.1, 0.16, 0.14, c, { f: 'ftu' });
              b.box(0, y, D + 0.04, W, 0.1, 0.1, S.c1.replace('|6', '|9'), { f: 'ft' });
              for (let i = 0; i < N; i++) {
                const x = ((i + 0.5) / N - 0.5) * W,
                  r = (W / N) * 0.42;
                for (let j = 0; j < 3; j++) {
                  const a = (j / 3) * PI,
                    e = ((j + 1) / 3) * PI;
                  b.bar(
                    [x + Math.cos(a) * r, y + h - 0.12 - r + Math.sin(a) * r, D + 0.04],
                    [x + Math.cos(e) * r, y + h - 0.12 - r + Math.sin(e) * r, D + 0.04],
                    0.035,
                    c,
                  );
                }
              }
            });
          if (b.far) b.box(0, y, 0, w, h, d, c, { f: 't' });
        };
        hall(13.6, 6.4, 0, 1.7, 14, 7);
        b.box(0, 1.7, 0, 13.8, 0.1, 6.6, c, { f: 't' });
        hall(13, 3.6, 1.75, 1.3, 13, 4);
        b.at(0, 0, 0, H, () => vault(b, 3.6, 13, 3.05, 1.7, c, { glass: 1, g0: 1, n: 10, rib: c, ribs: 9, end: GLASS, ec: 5, fan: c, pane: 1 }));
        // the great cross hall
        b.at(0, 0, 0, 0, () => {
          b.box(0, 0, 0, 4.6, 0.01, 8, c);
          for (const [q, D, W] of [
            [0, 4, 4.6],
            [PI, 4, 4.6],
            [H, 2.3, 8],
            [-H, 2.3, 8],
          ])
            b.at(0, 0, 0, q, () => {
              g(W, 4.4, 0, 0, D, Math.round(W * 2), 6);
              if (!b.far) {
                const N = Math.round(W / 0.92);
                for (let i = 0; i <= N; i++) b.box((i / N - 0.5) * W, 0, D + 0.03, 0.1, 4.4, 0.08, c, { f: 'flr' });
                for (const y of [1.6, 3, 4.3]) b.box(0, y, D + 0.05, W, 0.12, 0.12, c, { f: 'ftu' });
              }
            });
          vault(b, 4.6, 8, 4.4, 2.6, c, { glass: 1, g0: 1, n: 14, rib: c, ribs: 7, rw: 0.1, end: GLASS, ec: 7, fan: c, pane: 1.1 });
          for (const s of [0, PI])
            b.at(0, 0, 0, s, () =>
              b.at(0, 0, 4, 0, () => {
                for (const x of [-1, 0, 1]) {
                  b.poly(
                    arc(x, 0, 0.85, 1.4, 1).map((p) => [...p, 0.06]),
                    c,
                  );
                  b.poly(
                    arc(x, 0, 0.66, 1.28, 1).map((p) => [...p, 0.08]),
                    S.c1.replace('|6', '|1'),
                  );
                }
                b.lathe(
                  0,
                  7.0,
                  0,
                  [
                    [0.2, 0],
                    [0.3, 0.2],
                    [0, 0.6],
                  ],
                  8,
                  GOLD,
                  { soft: 1 },
                );
              }),
            );
          flag(b, S, 0, 6.95, 0, 1.9, 1.2);
        });
        for (const x of [-6, 6]) {
          flag(b, S, x, 4.7, 0, 1.3, 0.8);
        }
        for (const [x, z] of [
          [-6.8, 3.2],
          [6.8, 3.2],
          [-6.8, -3.2],
          [6.8, -3.2],
        ]) {
          b.box(x, 0, z, 1.1, 3.6, 1.1, S.brick, { f: 'fblr' });
          for (const q of [0, H, PI, -H])
            b.at(x, 0, z, q, () =>
              b.at(0, 0, 0.55, 0, () => {
                win(b, S, 0, 0.5, 0.36, 0.8, { a: 1 });
                win(b, S, 0, 2, 0.36, 0.8, { a: 1 });
              }),
            );
          crown(b, S, x, 3.6, z, 0.55, { k: 0.95 });
        }
      });
      for (const x of [-3.8, 0, 3.8]) b.light(x, 2.6, 2.6, 1.8);
      b.light(0, 5, 2, 2);
      for (let i = 0; i < 3; i++) b.box(0, 0, 4.55 + i * 0.16, 3.4, 0.3 - i * 0.1, 0.17, S.trim, { f: 'flrt' });
      for (const s of [-1, 1]) {
        b.lathe(
          s * 4,
          0,
          5,
          [
            [1, 0],
            [1, 0.22],
            [0.85, 0.22],
            [0.85, 0.12],
            [0, 0.12],
          ],
          14,
          S.trim,
          { flat: false },
        );
        b.lathe(
          s * 4,
          0.1,
          5,
          [
            [0.12, 0],
            [0.1, 0.5],
            [0.4, 0.6],
            [0.1, 0.66],
            [0.07, 0.95],
            [0, 1],
          ],
          8,
          S.trim,
          { flat: false },
        );
        b.lathe(
          s * 4,
          0.13,
          5,
          [
            [0.84, 0],
            [0, 0.005],
          ],
          14,
          '#4d7480|9',
          { flat: false },
        );
      }
    },
  ],
  in_great_opera: [
    'Opera house',
    'great',
    [11, 13, 11],
    (b, S, k) => {
      const m = S.id === 'north' ? S.plaster : S.ashlar;
      b.box(0, 0, 0, 10.6, 0.4, 12.6, S.stone, { in: 0.1 });
      b.at(0, 0.4, 0, 0, () => {
        b.at(0, 0, 3.6, 0, () => {
          b.box(0, 0, 0, 9, 3.6, 3, m, { f: 'fblr' });
          b.at(0, 0, 1.5, 0, () => {
            for (let i = 0; i < 7; i++) {
              const x = (i - 3) * 1.12;
              b.poly(
                arc(x, 0, 0.8, 1.2, 1).map((p) => [...p, 0.02]),
                S.trim,
              );
              b.poly(
                arc(x, 0, 0.62, 1.1, 1).map((p) => [...p, 0.035]),
                i > 1 && i < 5 ? S.shut : DARK,
              );
              win(b, S, x, 1.78, 0.56, 1.1, { a: 1, hood: 0 });
            }
            for (let i = 0; i < 8; i++) {
              const x = (i - 3.5) * 1.12;
              for (const d of b.far ? [0] : [-0.13, 0.13]) column(b, S, x + d, 1.5, 0.4, 0.09, 1.66, { fine: 1 });
            }
            b.box(0, 1.38, 0.3, 9, 0.14, 0.62, S.trim, { f: 'flrtu' });
            b.box(0, 3.16, 0.3, 9.1, 0.44, 0.64, S.trim, { f: 'flrtu' });
            if (!b.far) {
              for (let i = 0; i < 7; i++)
                b.lathe(
                  (i - 3) * 1.12,
                  3.3,
                  0.63,
                  [
                    [0.13, 0],
                    [0, 0.04],
                  ],
                  8,
                  GOLD,
                );
              for (let i = 0; i < 7; i++)
                fence(
                  b,
                  [
                    [(i - 3.42) * 1.12 + 0.1, 0.55],
                    [(i - 2.58) * 1.12 - 0.1, 0.55],
                  ],
                  0.001,
                  S.trim,
                );
            }
            b.box(0, 3.6, 0, 9.2, 0.5, 0.5, m, { f: 'fblrt' });
            b.light(-2, 0.9, 0.8, 1);
            b.light(2, 0.9, 0.8, 1);
            b.light(0, 2.4, 0.9, 1.2);
          });
          for (const s of [-1, 1]) {
            b.box(s * 4.1, 3.6, 0.4, 1.8, 1, 2.2, m, { f: 'fblr' });
            b.at(s * 4.1, 0, 1.5, 0, () => gableTop(b, S, 1.8, 4.6, 0.5, S.trim, { form: 'pediment', z: 0.1 }));
            b.lathe(
              s * 4.1,
              5.2,
              1,
              [
                [0.3, 0],
                [0.18, 0.3],
                [0.24, 0.7],
                [0.12, 0.95],
                [0.13, 1.15],
                [0, 1.3],
              ],
              8,
              GOLD,
              { soft: 1, flat: false },
            );
            for (const q of [-1, 1])
              b.poly(
                [
                  [s * 4.1 + q * 0.1, 5.7, 1],
                  [s * 4.1 + q * 0.75, 6.4, 0.85],
                  [s * 4.1 + q * 0.6, 5.7, 0.85],
                ][q > 0 ? 'slice' : 'reverse'](),
                GOLD,
              );
            b.poly(
              [
                [s * 4.1 + 0.1, 5.7, 0.99],
                [s * 4.1 + 0.6, 5.7, 0.84],
                [s * 4.1 + 0.75, 6.4, 0.84],
              ],
              GOLD,
            );
            b.at(s * 4.1, 0, 0.4, 0, () =>
              b.lathe(
                0,
                4.6,
                -0.2,
                [
                  [1.3, 0],
                  [0.9, 0.7],
                  [0, 0.9],
                ],
                4,
                S.dome,
                { flat: true },
              ),
            );
          }
        });
        b.box(0, 0, 0, 8.2, 3.6, 4.4, m, { f: 'fblr' });
        for (const s of [-1, 1]) {
          b.at(s * 4.1, 0, 0, s * H, () => {
            row(b, S, 4.2, 4, 0.4, 0.5, 0.95, { a: 1 });
            row(b, S, 4.2, 4, 1.8, 0.5, 1.1, { a: 1 });
            band(b, 4.4, 1.5, S.trim, 0.12, 0.1);
            band(b, 4.4, 3.4, S.trim, 0.2, 0.16);
          });
          b.lathe(
            s * 4.1,
            0,
            0.4,
            [
              [1.3, 0],
              [1.3, 2.9],
            ],
            12,
            m,
            { flat: false },
          );
          if (!b.far)
            for (let i = 0; i < 5; i++) {
              const a = s * H + (i - 2) * 0.55;
              column(b, S, s * 4.1 + Math.sin(a) * 1.4, 0, 0.4 + Math.cos(a) * 1.4, 0.09, 2.8);
            }
          b.lathe(
            s * 4.1,
            2.9,
            0.4,
            [
              [1.55, 0],
              [1.55, 0.2],
              [1.3, 0.22],
            ],
            12,
            S.trim,
            { flat: false },
          );
          dome(b, S, s * 4.1, 3.1, 0.4, 1.3, { lantern: 1, ribs: 6 });
        }
        b.lathe(
          0,
          3.6,
          0.4,
          [
            [2.75, 0],
            [2.75, 1.5],
          ],
          20,
          m,
          { flat: false },
        );
        if (!b.far)
          for (let i = 0; i < 12; i++)
            b.at(0, 0, 0.4, (i / 12) * 2 * PI, () => b.at(0, 0, 2.74, 0, () => win(b, S, 0, 4, 0.5, 0.75, { a: 1, sill: 0 })));
        b.lathe(
          0,
          5.1,
          0.4,
          [
            [3, 0],
            [3, 0.24],
            [2.7, 0.3],
          ],
          20,
          S.trim,
          { flat: false },
        );
        const h = dome(b, S, 0, 5.38, 0.4, 2.65, {
          lantern: 1,
          ribs: b.far ? 0 : 16,
          n: 22,
          k: S.top === 'onion' || S.id === 'north' ? 1.25 : 0.72,
          rib: GOLD,
        });
        b.light(0, 5.6 + h, 0.4, 1.4);
        b.at(0, 0, -3.8, 0, () => {
          b.box(0, 0, 0, 6.4, 5.8, 3.4, m, { f: 'fblr' });
          for (const [q, D, W] of [
            [PI, 1.7, 6.4],
            [H, 3.2, 3.4],
            [-H, 3.2, 3.4],
          ])
            b.at(0, 0, 0, q, () =>
              b.at(0, 0, D, 0, () => {
                row(b, S, W, Math.round(W / 1.1), 0.5, 0.46, 0.9, { a: 1 });
                row(b, S, W, Math.round(W / 1.1), 2, 0.46, 0.9, { a: 1 });
                row(b, S, W, Math.round(W / 1.1), 3.7, 0.5, 0.5, { a: 0 });
                band(b, W, 5.5, S.trim, 0.24, 0.16);
              }),
            );
          b.at(0, 0, 0, 0, () =>
            roof(b, S.dome, {
              w: 6.4,
              d: 3.4,
              y: 5.8,
              prof: [
                [0, 0],
                [1.7, 1.2],
              ],
              wall: S.trim,
              ov: 0.12,
              barge: S.trim,
            }),
          );
          b.at(0, 0, 1.7, 0, () =>
            b.lathe(
              0,
              6.9,
              -1.7,
              [
                [0.2, 0],
                [0.34, 0.3],
                [0.1, 0.5],
                [0, 1.1],
              ],
              8,
              GOLD,
              { soft: 1 },
            ),
          );
        });
      });
      for (let i = 0; i < 4; i++) b.box(0, 0, 6.2 + i * 0.17, 7.6, 0.4 - i * 0.1, 0.18, S.trim, { f: 'flrt' });
      for (const x of [-4.4, 4.4]) lampPost(b, S, x, 6.4, 1.7);
    },
  ],
});
