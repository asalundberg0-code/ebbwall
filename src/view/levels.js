// How buildings look at level 2 and 3 (level 1 is the look they always had, in city.js, food.js and kit.js).
// One language for all: 2 = a foot of stone, a wing or a bigger roof, more goods about. 3 = light dressed stone, slate or copper with gold on top, a tower or a second gable, the owner's colours.
// The two paths of level 3 are two different shapes. Each trade keeps its own sign (sails, forge, cheese, antlers ...), larger each time.
import * as THREE from 'three';
import { G, ST, RK, TI, RF, CL, CL2, X, IR, DK, GL, b, auto, slot, arch } from './kit.js';
import { wonder_kind, wonder_top } from './wonders.js';
import { part, house, bx, cy, lie, rod, put, turn, lathe, win, door, chimney, clump, C, orb } from './models.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, c, h, n = 8, o) => new THREE.CylinderGeometry(a, c, h, n, 1, o),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n),
  ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const W = '#f1ece0|3',
  SW = '#b8ae98|4',
  SG = '#a9a294|4',
  SD = '#8f897d|4',
  LS = '#d9d0bb|4',
  RT = '#a5583c|5',
  TH = '#b59355|2',
  SH = '#7a4a2c|1',
  CUT = '#c79a63|1',
  LOG = '#6d4b2e|12',
  STRAW = '#cfa552|2',
  DIRT = '#8d7350|8',
  TURF = '#62863a|7',
  MEAT = '#a83c30|0',
  FAT = '#ecd9c0|0',
  FISH = '#9fb8c4|9',
  CHEESE = '#e8b53c|0',
  COPPER = '#b8622f|9';
const CLAY = 8,
  SLATE = 9,
  MOSS = 10,
  THATCH = 11,
  PLUM = 12,
  GREEN = 13;
// parts that carry their own colours stay as they are, all others take the colours of the place
const au = (l) => [...auto(l.filter((g) => !g.attributes.sl)), ...l.filter((g) => g.attributes.sl)],
  own = (l) => l.map((g) => slot(g, 0)),
  shift = (l, x, y, z) => l.map((g) => g.translate(x, y, z));
// ---- pieces they are put together from. Each adds its parts to the list a
const gold = (a, x, y, z, s = 1) => {
  s *= 0.82;
  a.push(part(cyl(0.02 * s, 0.035 * s, 0.34 * s, 5), IR, [x, y + 0.13 * s, z]), slot(orb(0.085 * s, '#e8b23a|0', x, y + 0.32 * s, z, 1, 6, 4), 0));
};
const quoin = (a, x, y, z, w, h, d, c = LS) => {
  const n = Math.max(2, Math.round(h / 0.36));
  for (const u of [-1, 1])
    for (const v of [-1, 1])
      for (let i = 0; i < n; i++) {
        const k = i % 2 ? 0.3 : 0.19,
          m = i % 2 ? 0.19 : 0.3;
        a.push(bx(k, (h / n) * 0.86, m, c, x + u * (w / 2 - k / 2 + 0.035), y + (i * h) / n, z + v * (d / 2 - m / 2 + 0.035)));
      }
};
// a house with its long side w to the front (side 0: its gable). q = corner stones, g = gold on the ridge
const bl = (a, o) => {
  const { x = 0, y = 0, z = 0, w, d, h, rh, side = 1, wall = W, roof = RT, foot = SW, frame = 1, q = 0, g = 0, posts = 5, ov = 0.2, oz = 0.16 } = o,
    sag = Math.min(0.04, o.sag ?? 0.04);
  const l = house({ w: side ? d : w, h, d: side ? w : d, rh, wall, roof, foot, frame, posts, ov, oz, sag });
  if (o.own) slot(l[0], 0);
  put(a, l, x, y, z, side ? H : 0);
  if (q) quoin(a, x, y, z, w, h, d);
  if (g)
    for (const s of [-1, 1]) {
      const e = (side ? w : d) / 2 + oz - 0.05;
      gold(a, x + (side ? s * e : 0), y + h + rh + 0.04, z + (side ? 0 : s * e), g);
    }
};
const glow = (a, l, z, o, ry = 0) => {
  for (const [x, y] of l) win(a, x, y, z, { w: 0.28, h: 0.36, glow: 1, ...o }, ry);
};
// a round tower with its own pointed roof
const tow = (a, x, z, r, h, rh, { wall = LS, roof = RT, n = 12, y = 0, g = 1, lit = 1 } = {}) => {
  a.push(
    part(
      lathe(
        [
          [y ? r * 0.5 : r * 1.12, y - 0.25],
          [y ? r : r * 1.1, y + (y ? 0.35 : 0.2)],
          [r, y + (y ? 0.4 : 0.26)],
          [r, h - 0.14],
          [r * 1.16, h],
          [r * 1.16, h + 0.12],
        ],
        n,
      ),
      wall,
      [x, 0, z],
    ),
    part(
      lathe(
        [
          [r * 1.36, h + 0.08],
          [r * 1.28, h + 0.14],
          [r * 0.72, h + rh * 0.42],
          [r * 0.24, h + rh * 0.84],
          [0, h + rh],
        ],
        n,
      ),
      roof,
      [x, 0, z],
    ),
  );
  if (g) gold(a, x, h + rh - 0.05, z, g);
  if (lit)
    for (const q of [-0.7, 0.5, 2.2]) win(a, x + Math.sin(q) * (r - 0.01), h - 0.75, z + Math.cos(q) * (r - 0.01), { w: 0.17, h: 0.34, glow: 1 }, q);
};
// cloth in the owner's colours that hangs flat on a wall, and a small stiff pennant on a pole
const ban = (a, x, y, z, w = 0.42, h = 1, r = 0) => {
  const l = [
    CL(box(w, h, 0.03), 1, [0, -h / 2, 0]),
    CL2(box(w * 0.3, h * 0.98, 0.04), 1, [0, -h / 2, 0]),
    CL2(box(w * 1.12, 0.07, 0.06), 1, [0, 0, 0]),
    CL(con(w * 0.5, 0.22, 4), 1, [0, -h - 0.08, 0], [PI, PI / 4, 0], [1, 1, 0.12]),
  ];
  put(a, l, x, y, z, r);
};
const pen = (a, x, y, z, h = 0.8, k = 1) => {
  const s = new THREE.Shape(
    [
      [0, 0],
      [0.62 * k, -0.17 * k],
      [0, -0.34 * k],
    ].map((p) => new THREE.Vector2(...p)),
  );
  a.push(
    rod([x, y, z], [x, y + h, z], 0.04, C.beam),
    slot(orb(0.05, '#f0be3c|0', x, y + h + 0.03, z, 1, 5, 4), 0),
    CL(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }), 1, [x, y + h - 0.03, z], [0, -0.35, 0]),
  );
};
const shield = (a, x, y, z, s = 1, r = 0, k = 0) =>
  put(
    a,
    [
      (k ? CL2 : CL)(cyl(0.19 * s, 0.19 * s, 0.05, 10), 1, [0, 0, 0], [H, 0, 0]),
      slot(part(cyl(0.07 * s, 0.07 * s, 0.08, 7), '#e6b53c|9', [0, 0, 0], [H, 0, 0]), 0),
    ],
    x,
    y,
    z,
    r,
  );
const pave = (a, x, z, w, d, c = SW, h = 0.07) => a.push(bx(w, h + 0.35, d, c, x, -0.35, z)),
  wall = (a, x, z, w, d, h = 0.5) => a.push(bx(w, h + 0.2, d, SW, x, -0.2, z), bx(w + 0.07, 0.09, d + 0.07, LS, x, h, z)),
  post = (a, x, z, h, w = 0.11) => a.push(bx(w, h, w, C.beam, x, 0, z));
const sackL = (a, l, c = '#e4d5ae|6') => {
    for (const [x, y, z] of l) a.push(slot(orb(0.17, c, x, y + 0.13, z, [1, 1, 0.85], 7, 5), 0));
  },
  keg = (a, l, s = 1) => {
    for (const [x, y, z] of l)
      a.push(
        part(
          lathe(
            [
              [0.13 * s, 0],
              [0.18 * s, 0.13 * s],
              [0.18 * s, 0.28 * s],
              [0.13 * s, 0.41 * s],
              [0, 0.41 * s],
            ],
            9,
          ),
          C.wood,
          [x, y, z],
        ),
        part(cyl(0.183 * s, 0.183 * s, 0.05 * s, 9, true), IR, [x, y + 0.2 * s, z]),
      );
  },
  crate = (a, l, s = 0.38) => {
    for (const [x, y, z] of l) a.push(bx(s, s * 0.8, s, C.wood, x, y, z, x * 3), bx(s * 1.05, s * 0.12, s * 1.05, C.beam, x, y + s * 0.7, z, x * 3));
  },
  hay = (a, x, z, s = 1) =>
    a.push(
      slot(
        part(
          lathe(
            [
              [0.55 * s, -0.05],
              [0.63 * s, 0.15 * s],
              [0.54 * s, 0.6 * s],
              [0.27 * s, 1.05 * s],
              [0, 1.2 * s],
            ],
            11,
          ),
          STRAW,
          [x, 0, z],
        ),
        0,
      ),
    );
const blocks = (a, x, z, n, m, l = 2) => {
    for (let j = 0; j < l; j++)
      for (let i = 0; i < n - j; i++)
        for (let k = 0; k < m; k++)
          a.push(
            ST(
              box(0.4, 0.27, 0.3),
              0.95 + (0.2 * ((i * 3 + k + j) % 3)) / 3,
              [x + (i + j * 0.5) * 0.44, 0.14 + j * 0.27, z + k * 0.36],
              [0, 0.08 * (((i + k) % 3) - 1), 0],
            ),
          );
  },
  planks = (a, x, z, l, n, m = 3, c = CUT) => {
    for (let j = 0; j < n; j++)
      for (let i = 0; i < m; i++) a.push(bx(l, 0.07, 0.2, j % 2 ? c : C.wood, x, 0.05 + j * 0.1, z + (i - (m - 1) / 2) * 0.23));
  };
const wheel = (a, x, y, z, r, { ax = 0, sp = 4, c = C.beam, t = 0.05 } = {}) => {
  const l = [part(new THREE.TorusGeometry(r, t, 5, 16), c), part(cyl(0.07, 0.07, 0.2, 7), c, [0, 0, 0], [H, 0, 0])];
  for (let i = 0; i < sp; i++) l.push(part(box(t, r * 2, t), C.wood, [0, 0, 0], [0, 0, (i * PI) / sp]));
  if (ax) turn(l, 0, H);
  put(a, l, x, y, z);
};
// a crane: a mast, its arm toward ry, a load on the rope, and with w a wheel to walk in
const crane = (a, x, z, h, len, ry = 0, load = 0, w = 0) => {
  const l = [
    bx(0.16, h, 0.16, C.beam, 0, 0, 0),
    rod([-0.35, h - 0.42, 0], [len, h + 0.12, 0], 0.13, C.beam),
    rod([0, h * 0.55, 0], [len * 0.55, h - 0.02, 0], 0.09, C.beam),
    bx(0.6, 0.12, 0.6, C.beam, 0, -0.02, 0),
    rod([len - 0.05, h + 0.1, 0], [len - 0.05, load ? 1.0 : 0.9, 0], 0.03, C.rope),
  ];
  l.push(
    load === 2
      ? part(
          lathe(
            [
              [0, -0.2],
              [0.17, -0.2],
              [0.19, 0.05],
              [0.1, 0.2],
              [0, 0.2],
            ],
            8,
          ),
          C.wood,
          [len - 0.05, 0.82, 0],
        )
      : load === 3
        ? part(cyl(0.13, 0.14, 1.5, 8), LOG, [len - 0.05, 0.95, 0], [H, 0, 0])
        : ST(box(0.44, 0.34, 0.36), 1.1, [len - 0.05, 0.84, 0]),
  );
  const o = [];
  if (w) wheel(o, -0.42, w + 0.12, 0, w, { t: 0.06 });
  put(a, [...l, ...o], x, 0, z, ry);
};
const awn = (a, x, y, z, w, d, n = 6, c1 = CL, c2 = CL2) => {
    for (let i = 0; i < n; i++) {
      const f = i % 2 ? c2 : c1;
      a.push(
        f(box(w / n + 0.005, 0.05, d), 1, [x - w / 2 + ((i + 0.5) * w) / n, y, z], [0.42, 0, 0]),
        f(box(w / n, 0.15, 0.03), 1, [x - w / 2 + ((i + 0.5) * w) / n, y - d * 0.21 - 0.07, z + d * 0.455]),
      );
    }
  },
  col = (c) => (g, k, p, r, s) => slot(part(g, c, p, r, s ?? 1), 0);
const dummy = (a, x, z, r = 0) =>
    put(
      a,
      [
        bx(0.08, 1.25, 0.08, C.beam, 0, 0, 0),
        bx(0.95, 0.07, 0.07, C.beam, 0, 0.88, 0),
        slot(part(cyl(0.17, 0.13, 0.52, 8), STRAW, [0, 0.78, 0]), 0),
        slot(orb(0.14, STRAW, 0, 1.2, 0, 1, 7, 5), 0),
        part(cyl(0.18, 0.18, 0.07, 8), IR, [0, 0.78, 0]),
      ],
      x,
      0,
      z,
      r,
    ),
  butt = (a, x, z, r = 0, s = 1) =>
    put(
      a,
      [
        ...[
          [0.42, 0.1, STRAW],
          [0.33, 0.12, '#f4ecd8|0'],
          [0.23, 0.14, '#c8321f|0'],
          [0.11, 0.16, '#f0c14a|0'],
        ].map(([e, h, c]) => slot(part(cyl(e * s, e * s, h, 14), c, [0, 0.72 * s, 0], [H - 0.22, 0, 0]), 0)),
        rod([-0.3 * s, 0, 0.1], [-0.05 * s, 1.2 * s, -0.16], 0.06, C.beam),
        rod([0.3 * s, 0, 0.1], [0.05 * s, 1.2 * s, -0.16], 0.06, C.beam),
        rod([0, 0, -0.5 * s], [0, 1.0 * s, -0.12], 0.06, C.beam),
      ],
      x,
      0,
      z,
      r,
    );
const rack = (a, x, z, n = 5, r = 0) => {
  const w = n * 0.17 + 0.1,
    l = [bx(0.07, 0.8, 0.07, C.beam, -w / 2, 0, 0), bx(0.07, 0.8, 0.07, C.beam, w / 2, 0, 0), bx(w, 0.07, 0.07, C.beam, 0, 0.7, 0)];
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * 0.17;
    l.push(rod([u, 0, 0.22], [u, 1.35, -0.12], 0.03, CUT), slot(part(con(0.05, 0.2, 4), '#c4ced4|9', [u, 1.45, -0.145], [-0.2, 0, 0]), 0));
  }
  put(a, l, x, 0, z, r);
};
const table = (a, x, z, r = 0) =>
  put(
    a,
    [
      bx(0.95, 0.06, 0.36, CUT, 0, 0.4, 0),
      bx(0.95, 0.05, 0.17, C.wood, 0, 0.24, 0.36),
      bx(0.95, 0.05, 0.17, C.wood, 0, 0.24, -0.36),
      bx(0.08, 0.4, 0.3, C.beam, -0.36, 0, 0),
      bx(0.08, 0.4, 0.3, C.beam, 0.36, 0, 0),
      slot(part(cyl(0.05, 0.05, 0.12, 6), '#e6b53c|0', [-0.2, 0.52, 0.03]), 0),
      slot(part(cyl(0.05, 0.05, 0.12, 6), '#e6b53c|0', [0.22, 0.52, -0.05]), 0),
    ],
    x,
    0,
    z,
    r,
  );
const arches = (a, y, z, l, w, h, c = '#ffc65a|11') => {
  for (const x of l) a.push(part(arch(w + 0.14, h + 0.1, 0.05, 8), LS, [x, y, z - 0.035]), part(arch(w, h, 0.08, 8), c, [x, y + 0.02, z - 0.03]));
};
const doorA = (a, x, z, w = 0.6, h = 1.05, c = '#5a2f22|1') =>
  a.push(
    part(arch(w + 0.24, h + 0.14, 0.09, 10), LS, [x, 0, z - 0.03]),
    part(arch(w, h, 0.11, 10), c, [x, 0.02, z - 0.02]),
    bx(w + 0.5, 0.1, 0.34, SD, x, -0.02, z + 0.17),
  );
const dorm = (a, x, y, z, w = 0.6, o = {}) => {
  bl(a, { x, y, z, w, d: 0.9, h: 0.36, rh: 0.36, side: 0, wall: o.wall || W, roof: RT, foot: 0, frame: 0, ov: 0.09, oz: 0.08, sag: 0 });
  win(a, x, y + 0.06, z + 0.46, { w: 0.24, h: 0.26, glow: 1 });
};
const clock = (a, x, y, z, r = 0.26) =>
  a.push(
    slot(part(cyl(r * 1.15, r * 1.15, 0.06, 14), '#e6b53c|9', [x, y, z], [H, 0, 0]), 0),
    slot(part(cyl(r, r, 0.09, 14), '#f6f0de|0', [x, y, z], [H, 0, 0]), 0),
    slot(bx(0.035, r * 0.8, 0.02, '#2a2420|0', x, y, z + 0.05), 0),
    slot(bx(r * 0.6, 0.035, 0.02, '#2a2420|0', x + r * 0.25, y - 0.01, z + 0.05), 0),
  );
const roundel = (a, x, z, r, h, rh, cap, wallc = W) => {
  a.push(
    part(
      lathe(
        [
          [r * 1.05, -0.2],
          [r * 1.04, 0.35],
          [r, 0.4],
          [r, h],
        ],
        14,
      ),
      wallc,
      [x, 0, z],
    ),
    part(
      lathe(
        [
          [r * 1.16, h - 0.06],
          [r * 0.62, h + rh * 0.55],
          [r * 0.24, h + rh],
        ],
        14,
      ),
      RT,
      [x, 0, z],
    ),
  );
  if (cap) {
    a.push(
      slot(
        part(
          lathe(
            [
              [0.24 * r * 1.1, h + rh - 0.04],
              [0.3 * r, h + rh + 0.1],
              [0.2 * r, h + rh + 0.42],
              [0.04, h + rh + 0.72],
            ],
            8,
          ),
          '#f6f1e4|0',
          [x, 0, z],
          [0.1, 0, 0],
        ),
        0,
      ),
    );
  }
};
const old = (k) => G[k](); // the parts of the first level, for shapes that grow out of it

Object.assign(G, {
  // ---- farm: a red barn, then walls of stone and a second yard
  c_farm2: () => {
    const a = [];
    bl(a, { w: 2.5, d: 1.65, h: 1.15, rh: 1.05, wall: '#94452f|1', own: 1, ov: 0.22, frame: 0, foot: SW });
    const f = 0.84;
    a.push(slot(bx(1.05, 1.02, 0.05, '#6e2f20|1', 0, 0, f), 0));
    for (const s of [-1, 1]) {
      a.push(
        slot(rod([s * 0.02, 0.05, f + 0.04], [s * 0.5, 0.98, f + 0.04], 0.06, '#f0e6d0|1'), 0),
        slot(rod([s * 0.5, 0.05, f + 0.04], [s * 0.02, 0.98, f + 0.04], 0.06, '#f0e6d0|1'), 0),
        slot(bx(0.07, 1.08, 0.08, '#f0e6d0|1', s * 0.53, 0, f), 0),
        slot(bx(0.08, 1.15, 0.08, '#f0e6d0|1', s * 1.24, 0, f - 0.02), 0),
      );
      win(a, s * 0.88, 0.42, f - 0.01, { w: 0.24, h: 0.26 });
    }
    a.push(slot(bx(1.16, 0.07, 0.09, '#f0e6d0|1', 0, 1.04, f), 0));
    dorm(a, 0, 1.42, 0.36, 0.62, { wall: '#94452f|1' });
    return au(a);
  },
  c_farm3a: () => {
    const a = [];
    bl(a, { w: 2.7, d: 1.65, h: 1.25, rh: 1.05, wall: SW, frame: 0, q: 1, g: 0.8 });
    bl(a, { x: 0.35, z: 0.35, w: 1.25, d: 1.75, h: 1.45, rh: 0.95, side: 0, wall: SW, frame: 0 });
    const f = 1.24;
    a.push(
      part(arch(1.05, 1.36, 0.08, 10), LS, [0.35, 0, f - 0.04]),
      slot(part(arch(0.86, 1.24, 0.1, 10), '#94452f|1', [0.35, 0.01, f - 0.03]), 0),
      bx(0.06, 1.2, 0.12, C.beam, 0.35, 0, f + 0.02),
    );
    win(a, 0.35, 1.6, f, { w: 0.26, h: 0.34, glow: 1 });
    glow(a, [[-0.75, 0.45]], 0.84);
    tow(a, -1.45, -0.05, 0.55, 2.35, 1.05, { lit: 0 });
    a.push(slot(part(cyl(0.13, 0.13, 0.05, 10), '#2a2420|0', [-1.45, 1.9, 0.5], [H, 0, 0]), 0));
    return au(a);
  },
  c_farm3b: () => {
    const a = [];
    bl(a, { w: 3.3, d: 1.9, h: 0.95, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.05, oz: 0.02 });
    bl(a, { y: 0.95, w: 3.36, d: 1.96, h: 0.85, rh: 1.65, wall: CUT, foot: 0, posts: 7, ov: 0.32, oz: 0.26, sag: 0.09 });
    const f = 0.96;
    a.push(bx(1.15, 1.45, 0.08, C.beam, -0.75, 0, f + 0.02), slot(bx(0.98, 1.34, 0.1, '#94452f|1', -0.75, 0, f + 0.03), 0));
    a.push(slot(bx(0.85, 0.62, 0.1, '#1c130d|0', 0.72, 1.05, f + 0.02), 0), slot(part(box(0.8, 0.34, 0.34), STRAW, [0.72, 1.24, f + 0.04]), 0));
    bl(a, { x: 0.72, y: 1.85, z: 0.55, w: 0.9, d: 1.1, h: 0.42, rh: 0.55, side: 0, wall: CUT, foot: 0, frame: 0, ov: 0.12, oz: 0.14, sag: 0 });
    a.push(
      slot(bx(0.55, 0.44, 0.06, '#1c130d|0', 0.72, 1.9, 1.1), 0),
      slot(part(ico(0.26, 1), STRAW, [0.72, 2.0, 1.14], [0, 0, 0], [1, 0.6, 0.5]), 0),
      rod([0.72, 2.62, 1.0], [0.72, 2.58, 1.75], 0.1, C.beam),
      rod([0.72, 2.55, 1.65], [0.72, 1.5, 1.65], 0.03, C.rope),
      slot(part(box(0.46, 0.34, 0.4), STRAW, [0.72, 1.3, 1.65], [0, 0.3, 0]), 0),
    );
    glow(
      a,
      [
        [-1.35, 1.25],
        [-0.75, 1.75],
      ],
      f + 0.03,
      { w: 0.26, h: 0.28 },
    );
    gold(a, -1.8, 3.52, 0, 0.9);
    gold(a, 1.8, 3.52, 0, 0.9);
    return au(a);
  },
  c_swall: () => [
    ST(box(1.06, 0.72, 0.26), 0.92, [0, 0.16, 0]),
    ST(box(1.08, 0.1, 0.36), 1.15, [0, 0.56, 0]),
    ...[-0.3, 0.1, 0.4].map((x) => ST(box(0.2, 0.12, 0.29), 1.1, [x, 0.2 + 0.3 * Math.abs(x), 0])),
  ],
  c_gpost: () => {
    const a = [ST(box(0.42, 1.25, 0.42), 1.05, [0, 0.5, 0]), ST(box(0.54, 0.11, 0.54), 1.15, [0, 1.16, 0])];
    gold(a, 0, 1.18, 0, 1.1);
    return au(a);
  },
  c_plough: () => {
    const a = [],
      ox = (x, c) => {
        a.push(
          slot(part(new THREE.SphereGeometry(0.3, 8, 6), c, [x, 0.62, 0.75], [0, 0, 0], [0.75, 0.82, 1.5]), 0),
          slot(part(new THREE.SphereGeometry(0.16, 7, 5), c, [x, 0.74, 1.28], [0, 0, 0], [0.85, 0.9, 1.25]), 0),
          slot(rod([x - 0.17, 0.92, 1.24], [x + 0.17, 0.92, 1.24], 0.04, '#f2ead2|0'), 0),
        );
        for (const u of [-0.13, 0.13]) for (const v of [0.45, 1.05]) a.push(slot(bx(0.09, 0.5, 0.09, c, x + u, 0, v), 0));
      };
    ox(-0.3, '#b98a5a|0');
    ox(0.3, '#e6dcc8|0');
    a.push(
      rod([-0.45, 0.84, 1.08], [0.45, 0.84, 1.08], 0.07, C.beam),
      rod([0, 0.8, 1.05], [0, 0.3, -0.55], 0.07, C.beam),
      rod([0, 0.32, -0.5], [-0.16, 0.85, -1.2], 0.05, C.beam),
      rod([0, 0.32, -0.5], [0.16, 0.85, -1.2], 0.05, C.beam),
      part(con(0.13, 0.4, 4), IR, [0, 0.12, -0.35], [2.3, 0, 0]),
    );
    wheel(a, 0.16, 0.22, -0.05, 0.21, { ax: 1, t: 0.03 });
    return au(a);
  },
  c_wagon: () => {
    const a = [
      bx(1.0, 0.08, 1.6, C.wood, 0, 0.46, 0),
      slot(part(new THREE.SphereGeometry(0.55, 10, 7), STRAW, [0, 0.8, 0], [0, 0, 0], [0.95, 0.95, 1.5]), 0),
    ];
    for (const s of [-1, 1]) {
      a.push(
        rod([s * 0.5, 0.5, -0.75], [s * 0.62, 1.05, -0.85], 0.06, C.beam),
        rod([s * 0.5, 0.5, 0.75], [s * 0.62, 1.05, 0.85], 0.06, C.beam),
        bx(0.05, 0.1, 1.7, C.wood, s * 0.57, 0.8, 0),
      );
      for (const z of [-0.5, 0.5]) wheel(a, s * 0.6, 0.32, z, 0.31, { ax: 1, t: 0.035, sp: 3 });
    }
    a.push(rod([0, 0.42, 0.8], [0, 0.15, 1.6], 0.07, C.beam));
    return au(a);
  },
  // ---- barracks: a drill yard with dummies, then stone and banners. 3a drill square, 3b the old guard's tower
  c_barracks2: () => {
    const a = [];
    bl(a, { x: -0.35, z: -0.62, w: 3.9, d: 1.55, h: 1.0, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -0.35, y: 1.0, z: -0.62, w: 3.96, d: 1.62, h: 0.85, rh: 1.05, wall: '#e2cda4|3', foot: 0, posts: 7 });
    bl(a, { x: 1.55, z: -0.2, w: 1.45, d: 2.3, h: 1.9, rh: 1.0, side: 0, wall: SW, frame: 0, q: 1 });
    const f = 0.17;
    door(a, -0.75, 0, f, { w: 0.62, h: 0.86, c: SH });
    glow(
      a,
      [
        [-1.9, 1.2],
        [-1.2, 1.2],
        [-0.3, 1.2],
        [0.4, 1.2],
      ],
      f + 0.04,
    );
    glow(a, [[1.55, 1.35]], 0.96, { w: 0.3, h: 0.44 });
    door(a, 1.55, 0, 0.96, { w: 0.5, h: 0.9, c: SH });
    chimney(a, -1.7, -0.75, 1.8, 3.35, 0.3, SW);
    pave(a, -1.0, 0.88, 2.9, 1.25, DIRT, 0.03);
    dummy(a, -2.0, 0.95, 0.2);
    dummy(a, -1.1, 1.05, -0.2);
    rack(a, 0.05, 0.52, 5);
    shield(a, 1.15, 1.05, 0.98, 1);
    shield(a, 1.95, 1.05, 0.98, 1, 0, 1);
    return au(a);
  },
  c_barracks3a: () => {
    const a = [];
    bl(a, { x: 0, z: -0.95, w: 4.9, d: 1.1, h: 1.75, rh: 0.85, wall: LS, frame: 0, q: 1, g: 1, ov: 0.14, oz: 0.06 });
    for (const s of [-1, 1]) {
      bl(a, { x: s * 1.95, z: -0.1, w: 1.05, d: 2.6, h: 1.55, rh: 0.8, side: 0, wall: LS, frame: 0, q: 1, g: 0.9, ov: 0.12, oz: 0.08 });
      ban(a, s * 1.95, 1.62, 1.26, 0.5, 1.1);
      win(a, s * 1.95, 1.75, 1.21, { w: 0.24, h: 0.34, glow: 1 });
    }
    const f = -0.39;
    doorA(a, 0, f, 0.66, 1.12);
    glow(
      a,
      [
        [-1.0, 0.95],
        [-0.6, 0.95],
        [0.6, 0.95],
        [1.0, 0.95],
      ],
      f + 0.01,
      { w: 0.22, h: 0.42 },
    );
    pave(a, 0, 0.55, 2.85, 1.85, '#d8c79a|8', 0.05);
    for (const s of [-1, 1]) {
      dummy(a, s * 0.95, 0.35, -s * 0.3);
      dummy(a, s * 0.42, 0.95, s * 0.3);
    }
    butt(a, 0, 0.12, 0, 1.05);
    wall(a, -1.05, 1.42, 0.75, 0.16, 0.38);
    wall(a, 1.05, 1.42, 0.75, 0.16, 0.38);
    bl(a, { y: 1.55, z: -0.72, w: 0.95, d: 0.9, h: 0.75, rh: 0.85, side: 0, wall: LS, foot: 0, frame: 0, g: 1, ov: 0.1, oz: 0.1 });
    clock(a, 0, 2.0, -0.25, 0.22);
    return au(a);
  },
  c_barracks3b: () => {
    const a = [];
    bl(a, { x: -0.75, z: -0.45, w: 3.3, d: 1.75, h: 1.85, rh: 1.15, wall: LS, frame: 0, q: 1, g: 1 });
    const f = 0.43,
      T = 1.55,
      Z = -0.15;
    a.push(bx(1.95, 0.5, 1.95, SD, T, -0.25, Z), bx(1.75, 4.1, 1.75, LS, T, 0, Z), bx(1.85, 0.12, 1.85, SW, T, 1.9, Z));
    quoin(a, T, 0.2, Z, 1.75, 3.6, 1.75, '#efe6d0|4');
    a.push(bx(2.05, 0.22, 2.05, SW, T, 3.95, Z));
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (u || v) a.push(bx(0.42, 0.42, 0.42, LS, T + u * 0.8, 4.17, Z + v * 0.8));
    a.push(
      part(
        lathe(
          [
            [1.12, 4.35],
            [1.0, 4.42],
            [0.5, 5.05],
            [0, 5.7],
          ],
          4,
        ),
        RT,
        [T, 0, Z],
        [0, PI / 4, 0],
      ),
    );
    gold(a, T, 5.65, Z, 1.2);
    ban(a, T, 3.55, Z + 0.93, 0.72, 1.8);
    for (const u of [-0.55, 0.55]) win(a, T + u, 2.45, Z + 0.88, { w: 0.18, h: 0.5, glow: 1 });
    win(a, T - 0.88, 2.5, Z, { w: 0.2, h: 0.5, glow: 1 }, -H);
    doorA(a, T, Z + 0.9, 0.56, 1.05);
    door(a, -0.8, 0, f, { w: 0.62, h: 0.95, c: SH });
    for (let i = 0; i < 5; i++) shield(a, -2.05 + i * 0.62, 1.45, f + 0.05, 1.15, 0, i % 2);
    glow(
      a,
      [
        [-1.75, 0.55],
        [0.1, 0.55],
      ],
      f + 0.01,
    );
    chimney(a, -1.75, -0.75, 1.9, 3.7, 0.32, LS);
    wall(a, -1.75, 1.32, 1.4, 0.18, 0.55);
    wall(a, -0.05, 1.32, 0.9, 0.18, 0.55);
    rack(a, -1.75, 0.88, 6);
    return au(a);
  },
  // ---- market: a roof over the middle, then the merchants' hall on arches (3a) or the striped tent of the fair (3b). The sellers' four places stay
  c_market2: () => {
    const a = [];
    pave(a, 0, 0, 4.7, 3.7, '#cfc3a6|4', 0.05);
    stalls(a, [0, 1, 2, 3], 1.62);
    for (const x of [-0.52, 0.52])
      for (const z of [-0.52, 0.52]) {
        a.push(bx(0.26, 0.45, 0.26, LS, x, 0, z));
        post(a, x, z, 2.25, 0.15);
      }
    a.push(
      part(
        lathe(
          [
            [1.22, 2.12],
            [1.1, 2.2],
            [0.55, 2.75],
            [0, 3.35],
          ],
          4,
        ),
        RT,
        [0, 0, 0],
        [0, PI / 4, 0],
      ),
      bx(1.25, 0.12, 1.25, C.beam, 0, 2.08, 0),
      slot(
        part(
          lathe(
            [
              [0, 1.95],
              [0.24, 1.6],
              [0.22, 1.52],
              [0, 1.5],
            ],
            10,
          ),
          '#a9772c|9',
        ),
        0,
      ),
    );
    gold(a, 0, 3.3, 0, 1.3);
    keg(a, [
      [-0.2, 0.05, 0.1],
      [0.22, 0.05, -0.12],
    ]);
    crate(a, [
      [0, 0.05, 1.45],
      [0.42, 0.05, 1.55],
      [-2.05, 0.05, 0.1],
    ]);
    sackL(a, [
      [2.0, 0.05, -0.1],
      [2.12, 0.05, 0.2],
    ]);
    return au(a);
  },
  c_market3a: () => {
    const a = [];
    pave(a, 0, 0, 4.8, 3.8, '#ddd2b8|4', 0.06);
    stalls(a, [2, 3], 1.5);
    for (const x of [-2.1, -0.7, 0.7, 2.1])
      for (const z of [-1.7, -0.25])
        a.push(
          part(
            lathe(
              [
                [0.24, 0],
                [0.24, 0.14],
                [0.17, 0.2],
                [0.17, 1.15],
                [0.26, 1.3],
                [0.26, 1.42],
              ],
              8,
            ),
            LS,
            [x, 0.04, z],
          ),
        );
    for (const [x, k] of [
      [-1.4, 0],
      [0, 1],
      [1.4, 2],
    ])
      a.push(part(new THREE.TorusGeometry(0.56, 0.1, 4, 9, PI), LS, [x, 1.02, -0.25], [0, 0, 0], [1, 0.72, 1]));
    a.push(bx(4.55, 0.16, 1.85, LS, 0, 1.42, -0.98));
    bl(a, { y: 1.58, z: -0.98, w: 4.5, d: 1.8, h: 1.05, rh: 1.15, wall: '#f3e3bd|3', foot: 0, posts: 9, g: 1.2, ov: 0.16, oz: 0.12 });
    const f = -0.07;
    for (const x of [-1.8, -1.1, 1.1, 1.8]) win(a, x, 1.85, f + 0.01, { w: 0.32, h: 0.5, glow: 1, shut: x * x > 2 ? '#2f6f5a|1' : 0 });
    bl(a, { y: 1.58, z: -0.62, w: 1.25, d: 1.35, h: 1.45, rh: 0.95, side: 0, wall: LS, foot: 0, frame: 0, q: 0, g: 1, ov: 0.12, oz: 0.1 });
    clock(a, 0, 2.85, 0.08, 0.32);
    ban(a, -0.42, 2.45, 0.09, 0.26, 0.75);
    ban(a, 0.42, 2.45, 0.09, 0.26, 0.75);
    win(a, 0, 1.8, 0.07, { w: 0.36, h: 0.5, glow: 1 });
    a.push(
      bx(0.62, 0.85, 0.62, W, 0, 3.55, -1.0),
      part(
        lathe(
          [
            [0.58, 4.35],
            [0.46, 4.45],
            [0.3, 4.72],
            [0.12, 5.0],
            [0, 5.45],
          ],
          8,
        ),
        RT,
        [0, 0, -1.0],
      ),
    );
    gold(a, 0, 5.4, -1.0, 1.3);
    for (const x of [-1.45, 1.35]) {
      a.push(bx(1.1, 0.08, 0.5, CUT, x, 0.55, -0.95), bx(1.05, 0.5, 0.05, C.wood, x, 0.05, -0.72));
      for (let i = 0; i < 4; i++)
        a.push(
          slot(
            part(cyl(0.09, 0.09, 0.42, 7), ['#a83c30|6', '#2f6f9f|6', '#e0a72c|6', '#5f8a3a|6'][i], [x - 0.38 + i * 0.25, 0.68, -0.95], [H, 0, 0]),
            0,
          ),
        );
    }
    crate(
      a,
      [
        [0, 0.06, -1.2],
        [0.35, 0.06, -1.45],
        [-0.4, 0.06, -1.4],
      ],
      0.42,
    );
    return au(a);
  },
  c_market3b: () => {
    const a = [];
    pave(a, 0, 0, 4.7, 3.7, '#c9ad78|8', 0.04);
    stalls(a, [0, 1, 2, 3], 1.55);
    const stripe = (r0, y0, r1, y1, n, z, o = 0) => {
      for (let i = 0; i < n; i++) {
        const p = (i / n) * 2 * PI + o,
          q = ((i + 1) / n) * 2 * PI + o,
          g = new THREE.BufferGeometry(),
          P = (r, y, t) => [Math.sin(t) * r, y, Math.cos(t) * r + z];
        const v =
          r1 < 0.01
            ? [P(r0, y0, p), P(r0, y0, q), P(0, y1, 0)]
            : [P(r0, y0, p), P(r0, y0, q), P(r1, y1, q), P(r0, y0, p), P(r1, y1, q), P(r1, y1, p)];
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v.flat()), 3));
        a.push((i % 2 ? CL2 : CL)(g, i % 2 ? 1.15 : 1.1));
      }
    };
    stripe(0.98, 0.02, 0.92, 1.75, 14, -0.55);
    stripe(1.3, 1.62, 0.42, 2.65, 14, -0.55);
    stripe(0.42, 2.65, 0, 3.75, 14, -0.55);
    for (let i = 0; i < 14; i++) {
      const t = ((i + 0.5) / 14) * 2 * PI;
      a.push((i % 2 ? CL2 : CL)(con(0.16, 0.26, 3), 1, [Math.sin(t) * 1.25, 1.52, Math.cos(t) * 1.25 - 0.55], [PI, t, 0], [1, 1, 0.2]));
    }
    a.push(slot(part(arch(0.62, 1.15, 0.06, 8), '#2a1c14|0', [0, 0.02, 0.36]), 0));
    gold(a, 0, 3.7, -0.55, 1.4);
    pen(a, 0, 3.95, -0.55, 0.55, 1.1); // the maypole and its ribbons
    a.push(
      slot(part(cyl(0.05, 0.07, 3.3, 7), '#f4ecd8|0', [0, 1.65, 1.35]), 0),
      slot(part(new THREE.TorusGeometry(0.3, 0.07, 5, 12), TURF, [0, 3.02, 1.35], [H, 0, 0]), 0),
    );
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * 2 * PI;
      a.push(
        slot(
          rod(
            [Math.sin(t) * 0.26, 3.0, 1.35 + Math.cos(t) * 0.26],
            [Math.sin(t + 0.5) * 0.62, 0.75, 1.35 + Math.cos(t + 0.5) * 0.52],
            0.045,
            ['#c8321f|6', '#f0c14a|6', '#2f7fa0|6', '#f4ecd8|6'][i % 4],
          ),
          0,
        ),
      );
    }
    gold(a, 0, 3.25, 1.35, 1.1);
    for (const [x, z] of [
      [-2.2, -1.75],
      [2.2, -1.75],
      [-2.2, 1.75],
      [2.2, 1.75],
    ]) {
      a.push(rod([x, 0, z], [x, 2.35, z], 0.07, C.beam));
      for (let i = 1; i < 6; i++) {
        const t = i / 6,
          y = 2.3 + 1.2 * t * t - 0.25 * Math.sin(t * PI);
        a.push(
          slot(
            part(
              con(0.1, 0.22, 3),
              ['#c8321f|6', '#f0c14a|6', '#2f7fa0|6', '#5f9a3a|6'][i % 4],
              [x * (1 - t), y, z + (-0.55 - z) * t],
              [PI, 0, 0],
              [1, 1, 0.25],
            ),
            0,
          ),
        );
      }
      pen(a, x, 2.3, z, 0.4, 0.8);
    }
    return au(a);
  },
  // ---- mill: a gallery round a taller tower, then two pairs of sails (3a) or the tall stone tower (3b)
  c_mill2: () => {
    const a = [
      part(
        lathe(
          [
            [1.46, -0.5],
            [1.4, 0.12],
            [1.26, 0.2],
            [1.2, 1.72],
          ],
          16,
        ),
        SW,
      ),
      part(
        lathe(
          [
            [1.06, 1.7],
            [0.88, 3.85],
            [0.96, 3.92],
            [0.96, 4.02],
          ],
          16,
        ),
        W,
      ),
      part(
        lathe(
          [
            [1.1, 3.98],
            [1.04, 4.1],
            [0.8, 4.62],
            [0.42, 5.0],
            [0, 5.16],
          ],
          14,
        ),
        RT,
      ),
    ];
    gallery(a, 0, 0, 1.24, 1.62, 1.75);
    gold(a, 0, 5.1, 0, 1.1);
    a.push(rod([0, 4.18, 0.3], [0, 4.18, 1.45], 0.2, C.beam, 8), bx(0.62, 0.55, 0.45, C.wood, 0, 3.95, 0.75));
    door(a, 0, 0, 1.33, { w: 0.52, h: 0.86, c: SH });
    for (const [q, y] of [
      [-0.9, 0.7],
      [1.0, 0.7],
      [-0.8, 2.7],
      [0.9, 2.7],
      [2.4, 2.6],
    ])
      win(a, Math.sin(q) * (y > 2 ? 0.98 : 1.25), y, Math.cos(q) * (y > 2 ? 0.98 : 1.25), { w: 0.26, h: 0.34, glow: 1 }, q);
    sackL(a, [
      [0.75, 0, 1.28],
      [1.02, 0, 1.05],
      [0.88, 0.24, 1.15],
    ]);
    return au(a);
  },
  c_mill3a: () => {
    const a = [];
    bl(a, { x: 0, z: -0.75, w: 2.8, d: 1.2, h: 1.5, rh: 0.85, wall: LS, frame: 0, q: 1, ov: 0.12, oz: 0.05 });
    for (const [x, z, h] of [
      [-0.72, 0.35, 2.6],
      [0.72, -0.3, 4.2],
    ]) {
      a.push(
        part(
          lathe(
            [
              [0.82, -0.4],
              [0.79, 0.14],
              [0.72, 0.2],
              [0.7, 1.2],
              [0.56, h],
              [0.64, h + 0.06],
              [0.64, h + 0.14],
            ],
            14,
          ),
          h > 3 ? LS : W,
          [x, 0, z],
        ),
        part(
          lathe(
            [
              [0.76, h + 0.1],
              [0.7, h + 0.2],
              [0.48, h + 0.62],
              [0, h + 0.98],
            ],
            14,
          ),
          RT,
          [x, 0, z],
        ),
      );
      gold(a, x, h + 0.93, z, 1.1);
      a.push(rod([x, h + 0.28, z], [x, h + 0.28, z + 0.88], 0.15, C.beam, 8));
      win(a, x, h * 0.5, z + 0.66, { w: 0.22, h: 0.32, glow: 1 });
      win(a, x + (x > 0 ? 0.62 : -0.62), h * 0.55, z, { w: 0.2, h: 0.3, glow: 1 }, x > 0 ? H : -H);
    }
    door(a, -0.72, 0, 1.08, { w: 0.44, h: 0.8, c: SH });
    door(a, 0.72, 0, 0.48, { w: 0.4, h: 0.8, c: SH });
    sackL(a, [
      [0.45, 0, 1.1],
      [0.72, 0, 1.22],
      [0.58, 0.24, 1.16],
      [1.05, 0, 1.1],
    ]);
    return au(a);
  },
  c_mill3b: () => {
    const a = [
      part(
        lathe(
          [
            [1.48, -0.5],
            [1.44, 0.14],
            [1.3, 0.22],
            [1.14, 2.3],
            [1.04, 4.0],
            [0.94, 5.1],
            [1.04, 5.2],
            [1.04, 5.34],
          ],
          18,
        ),
        LS,
      ),
    ];
    for (const [r, y] of [
      [1.18, 2.25],
      [1.06, 3.9],
    ])
      a.push(
        part(
          lathe(
            [
              [r - 0.03, y - 0.06],
              [r + 0.07, y - 0.03],
              [r + 0.07, y + 0.08],
              [r - 0.03, y + 0.11],
            ],
            18,
          ),
          SW,
        ),
      );
    gallery(a, 0, 0, 1.1, 1.6, 2.45);
    a.push(
      part(
        lathe(
          [
            [1.18, 5.3],
            [1.12, 5.42],
            [0.98, 5.78],
            [0.62, 6.2],
            [0.18, 6.45],
            [0, 6.5],
          ],
          16,
        ),
        RT,
      ),
    );
    gold(a, 0, 6.42, 0, 1.8);
    a.push(rod([0, 5.05, 0.4], [0, 5.05, 1.48], 0.22, C.beam, 8), slot(orb(0.13, '#f0be3c|0', 0, 5.05, 1.72, 1, 7, 5), 0));
    doorA(a, 0, 1.36, 0.6, 1.05);
    ban(a, -0.55, 2.1, 1.18, 0.3, 0.9, -0.42);
    ban(a, 0.55, 2.1, 1.18, 0.3, 0.9, 0.42);
    for (const [q, y, r] of [
      [-0.9, 1.2, 1.22],
      [0.9, 1.2, 1.22],
      [-0.5, 3.0, 1.1],
      [0.7, 3.0, 1.1],
      [1.9, 3.0, 1.1],
      [-1.9, 3.0, 1.1],
      [-0.6, 4.3, 1.02],
      [0.6, 4.3, 1.02],
    ])
      win(a, Math.sin(q) * r, y, Math.cos(q) * r, { w: 0.24, h: 0.4, glow: 1 }, q);
    for (const [x, r] of [
      [-1.15, 0.1],
      [1.18, -0.1],
    ])
      a.push(
        slot(part(cyl(0.34, 0.34, 0.14, 14), '#cfc8b8|10', [x, 0.34, 1.26], [H - 0.2, 0, r]), 0),
        slot(part(cyl(0.08, 0.08, 0.16, 6), '#2a2420|0', [x, 0.34, 1.27], [H - 0.2, 0, r]), 0),
      );
    return au(a);
  },
  // ---- tavern: a wing and a garden, then the long hall (3a) or the minstrels' stage (3b)
  c_tavern2: () => {
    const a = [];
    bl(a, { x: -1.05, z: -0.55, w: 2.4, d: 2.0, h: 1.1, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -1.05, y: 1.1, z: -0.55, w: 2.6, d: 2.2, h: 1.15, rh: 1.35, wall: '#f7dfa8|3', foot: 0, posts: 6, ov: 0.22 });
    bl(a, { x: 1.2, z: -0.75, w: 2.1, d: 1.6, h: 1.25, rh: 1.05, wall: '#f7dfa8|3', posts: 5 });
    const f = 0.56;
    door(a, -1.05, 0, 0.46, { w: 0.56, h: 0.88, c: '#a8452f|1' });
    for (const x of [-1.95, -1.35, -0.75, -0.15]) win(a, x, 1.42, f, { w: 0.32, h: 0.42, glow: 1, shut: '#2f6f5a|1' });
    for (const x of [-1.85, -0.25]) win(a, x, 0.42, 0.47, { w: 0.32, h: 0.36, glow: 1 });
    for (const x of [0.75, 1.6]) win(a, x, 0.45, 0.07, { w: 0.34, h: 0.4, glow: 1, shut: '#2f6f5a|1' });
    dorm(a, -1.05, 2.65, 0.05, 0.7);
    chimney(a, -1.9, -1.05, 2.2, 4.45, 0.42, C.brick);
    chimney(a, 1.9, -1.0, 1.6, 3.1, 0.3, C.brick);
    mug(a, 0.32, 2.25, 0.62, 1.25);
    table(a, 0.65, 1.2);
    table(a, 1.85, 1.15, 0.25);
    awn(a, 1.25, 1.42, 0.52, 2.1, 0.95, 7);
    for (const x of [0.3, 2.2]) post(a, x, 0.92, 1.22, 0.08);
    keg(
      a,
      [
        [-2.05, 0, 0.75],
        [-2.05, 0, 1.12],
        [-1.72, 0, 0.9],
      ],
      1.1,
    );
    return au(a);
  },
  c_tavern3a: () => {
    const a = [];
    bl(a, { z: -0.55, w: 4.75, d: 2.35, h: 1.35, rh: 0.1, wall: LS, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { y: 1.35, z: -0.55, w: 4.8, d: 2.45, h: 0.75, rh: 1.95, wall: '#f7dfa8|3', foot: 0, posts: 10, ov: 0.24, oz: 0.12, sag: 0.1, g: 1.5 });
    bl(a, { z: 0.35, w: 1.55, d: 1.6, h: 2.15, rh: 1.15, side: 0, wall: LS, frame: 0, q: 1, g: 1.1, ov: 0.14, oz: 0.1 });
    doorA(a, 0, 1.17, 0.78, 1.25, '#a8452f|1');
    win(a, 0, 1.7, 1.16, { w: 0.46, h: 0.6, glow: 1 });
    arches(a, 0.45, 0.65, [-1.95, -1.25, 1.25, 1.95], 0.42, 0.72);
    for (const x of [-1.7, 1.7]) {
      dorm(a, x, 2.35, 0.1, 0.72);
      win(a, x, 1.55, 0.69, { w: 0.4, h: 0.42, glow: 1 });
    }
    for (const x of [-1.55, 1.55]) chimney(a, x, -1.0, 3.0, 4.95, 0.44, C.brick);
    mug(a, 1.0, 2.55, 1.25, 1.3);
    table(a, -1.6, 1.35);
    table(a, 1.75, 1.35);
    keg(
      a,
      [
        [-2.3, 0, 0.95],
        [2.35, 0, 0.95],
      ],
      1.1,
    );
    ban(a, -0.55, 2.05, 1.18, 0.28, 0.8);
    ban(a, 0.55, 2.05, 1.18, 0.28, 0.8);
    return au(a);
  },
  c_tavern3b: () => {
    const a = [];
    bl(a, { x: -1.2, z: -0.7, w: 2.2, d: 2.0, h: 1.2, rh: 0.1, wall: LS, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -1.2, y: 1.2, z: -0.7, w: 2.35, d: 2.15, h: 1.35, rh: 1.5, side: 0, wall: '#f7dfa8|3', foot: 0, posts: 5, g: 1.2, ov: 0.2 });
    tow(a, -0.02, -0.15, 0.55, 3.4, 1.65, { wall: '#f7dfa8|3', g: 1.3 });
    const f = 0.4;
    doorA(a, -1.25, 0.33, 0.56, 1.0, '#a8452f|1');
    for (const x of [-1.85, -1.2, -0.62]) win(a, x, 1.6, f, { w: 0.32, h: 0.5, glow: 1, shut: '#7a3f86|1' });
    win(a, -1.2, 2.75, f, { w: 0.36, h: 0.46, glow: 1 });
    chimney(a, -2.0, -1.25, 2.5, 4.7, 0.36, C.brick);
    mug(a, -2.1, 2.35, 0.52, 1.2); // the stage under its striped roof
    a.push(bx(2.05, 0.42, 1.6, CUT, 1.45, 0, -0.85), bx(2.1, 0.08, 1.65, C.wood, 1.45, 0.4, -0.85));
    for (const x of [0.5, 2.4]) for (const z of [-1.6, -0.1]) a.push(slot(bx(0.1, z < -1 ? 2.55 : 2.2, 0.1, '#f0c14a|1', x, 0, z), 0));
    for (let i = 0; i < 8; i++)
      a.push(
        (i % 2 ? CL2 : CL)(box(0.27, 0.06, 1.95), 1.1, [0.5 + i * 0.272, 2.45, -0.85], [0.17, 0, 0]),
        (i % 2 ? CL2 : CL)(box(0.27, 0.28, 0.04), 1.1, [0.5 + i * 0.272, 2.15, 0.1]),
      );
    a.push(slot(bx(1.9, 1.8, 0.05, '#7a3f86|6', 1.45, 0.45, -1.58), 0));
    for (const [x, c] of [
      [1.0, '#2f7fa0|6'],
      [1.9, '#c8321f|6'],
    ])
      a.push(
        slot(
          part(
            lathe(
              [
                [0.17, 0.48],
                [0.11, 0.95],
                [0.13, 1.12],
                [0, 1.18],
              ],
              8,
            ),
            c,
            [x, 0, -0.6],
          ),
          0,
        ),
        slot(orb(0.1, '#d9a57c|13', x, 1.28, -0.6, 1, 7, 5), 0),
        slot(part(new THREE.SphereGeometry(0.15, 7, 5), '#a5602c|0', [x + 0.1, 0.88, -0.45], [0, 0, 0.6], [1.2, 0.8, 0.4]), 0),
      );
    table(a, 0.45, 1.0, 0.1);
    table(a, 1.85, 1.05, -0.1);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      a.push(slot(part(ico(0.085), ['#ffc65a|11', '#ff8a4a|11'][i % 2], [-2.0 + 4.3 * t, 2.0 - 0.42 * Math.sin(t * PI), 1.55]), 0));
    }
    for (const x of [-2.1, 2.4]) a.push(rod([x, 0, 1.55], [x, 2.1, 1.55], 0.07, C.beam));
    a.push(rod([-2.1, 2.05, 1.55], [0.15, 1.63, 1.55], 0.02, C.rope), rod([0.15, 1.63, 1.55], [2.4, 2.05, 1.55], 0.02, C.rope));
    return au(a);
  },
  // ---- smithy: a real hall for the forge, then armour and red shields (3a) or the great hammer wheel (3b)
  c_smithy2: () => {
    const a = [];
    bl(a, { x: -0.9, z: -0.35, w: 2.0, d: 2.0, h: 1.2, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -0.9, y: 1.2, z: -0.35, w: 2.05, d: 2.05, h: 0.8, rh: 1.1, side: 0, wall: '#e8d3a8|3', foot: 0, posts: 4 });
    forge(a, 1.0, 0, 1.9, 1.6, 1);
    door(a, -1.3, 0, 0.67, { w: 0.46, h: 0.86, c: SH });
    glow(a, [[-0.5, 0.5]], 0.67, { w: 0.36, h: 0.4 });
    glow(
      a,
      [
        [-1.35, 1.45],
        [-0.45, 1.45],
      ],
      0.7,
      { w: 0.28, h: 0.34 },
    );
    chimney(a, -1.5, -0.95, 2.0, 3.5, 0.34, SD);
    rack(a, -0.35, 1.15, 4);
    anvil(a, 0.75, 0.55);
    keg(a, [[1.75, 0, 0.95]]);
    return au(a);
  },
  c_smithy3a: () => {
    const a = [];
    bl(a, { x: -0.8, z: -0.35, w: 2.3, d: 2.0, h: 2.25, rh: 1.25, side: 0, wall: LS, frame: 0, q: 1, g: 1.2 });
    forge(a, 1.05, 0, 1.85, 1.75, 2);
    const f = 0.66;
    doorA(a, -1.25, f, 0.52, 0.95);
    glow(a, [[-0.35, 0.5]], f + 0.01, { w: 0.4, h: 0.5 });
    for (let i = 0; i < 3; i++) shield(a, -1.5 + i * 0.7, 1.78, f + 0.06, 1.45, 0, i === 1);
    a.push(
      slot(rod([-1.15, 2.25, f + 0.05], [-0.45, 3.0, f + 0.05], 0.07, '#d2dade|9'), 0),
      slot(rod([-0.45, 2.25, f + 0.05], [-1.15, 3.0, f + 0.05], 0.07, '#d2dade|9'), 0),
      slot(rod([-1.2, 2.48, f + 0.06], [-0.96, 2.26, f + 0.06], 0.07, '#e6b53c|0'), 0),
      slot(rod([-0.4, 2.48, f + 0.06], [-0.64, 2.26, f + 0.06], 0.07, '#e6b53c|0'), 0),
    );
    rack(a, -0.55, 1.22, 5);
    for (const x of [-1.72, 1.78]) armour(a, x, 1.12);
    anvil(a, 0.85, 0.55);
    return au(a);
  },
  c_smithy3b: () => {
    const a = [];
    bl(a, { x: -0.55, z: -0.45, w: 2.5, d: 1.75, h: 1.7, rh: 1.1, wall: LS, frame: 0, q: 1, g: 1 });
    bl(a, { x: 0.12, z: -0.1, w: 1.05, d: 1.5, h: 2.0, rh: 0.8, side: 0, wall: LS, frame: 0, g: 1, ov: 0.12, oz: 0.1 });
    forge(a, 1.25, 0.05, 1.45, 1.5, 1);
    const f = 0.67;
    doorA(a, 0.18, f, 0.58, 1.2, C.wood);
    win(a, 0.12, 1.6, f, { w: 0.3, h: 0.4, glow: 1 });
    wheel(a, -1.0, 1.08, 0.62, 0.97, { sp: 4, t: 0.075 });
    wheel(a, -1.0, 1.08, 0.9, 0.97, { sp: 4, t: 0.075 });
    a.push(rod([-1.0, 1.08, 0.3], [-1.0, 1.08, 1.05], 0.2, C.beam, 8));
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * 2 * PI;
      a.push(part(box(0.3, 0.05, 0.4), CUT, [-1.0 + Math.cos(t) * 0.97, 1.08 + Math.sin(t) * 0.97, 0.76], [0, 0, t]));
    }
    anvil(a, 1.0, 0.55);
    wheel(a, 0.55, 0.35, 1.22, 0.33, { t: 0.05 });
    wheel(a, 1.6, 0.42, 1.1, 0.4, { t: 0.05 });
    planks(a, 1.25, 1.25, 0.8, 3, 2);
    chimney(a, -1.35, -0.85, 2, 3.3, 0.3, LS);
    return au(a);
  },
  // ---- granary: two floors, then tall round bins (3a) or the cold cellar under its hill (3b)
  c_granary2: () => {
    const a = [];
    for (const x of [-1.3, -0.45, 0.45, 1.3])
      for (const z of [-1.35, -0.2, 0.95])
        a.push(
          part(
            lathe(
              [
                [0.22, -0.12],
                [0.16, 0.24],
                [0.27, 0.32],
                [0.24, 0.44],
              ],
              8,
            ),
            SW,
            [x, 0, z],
          ),
        );
    a.push(bx(3.5, 0.14, 3.2, CUT, 0, 0.44, -0.15));
    bl(a, { y: 0.58, z: -0.55, w: 3.1, d: 2.0, h: 1.9, rh: 1.25, wall: C.wood, foot: 0, posts: 6, ov: 0.24 });
    bl(a, { y: 0.58, z: 0.1, w: 1.35, d: 1.7, h: 2.1, rh: 1.0, side: 0, wall: C.wood, foot: 0, posts: 3 });
    const f = 0.96;
    a.push(
      slot(bx(0.72, 0.95, 0.05, '#33231a|0', 0, 0.62, f), 0),
      slot(bx(0.5, 0.55, 0.05, '#33231a|0', 0, 2.0, f), 0),
      rod([0, 3.05, 0.8], [0, 3.0, 1.6], 0.1, C.beam),
      rod([0, 2.95, 1.5], [0, 1.75, 1.5], 0.03, C.rope),
    );
    sackL(a, [
      [0, 1.45, 1.5],
      [-1.35, 0.58, 0.95],
      [-1.05, 0.58, 1.15],
      [-1.2, 0.82, 1.05],
      [1.2, 0.58, 0.95],
      [1.45, 0.58, 1.15],
    ]);
    for (const s of [-1, 1]) glow(a, [[s * 1.1, 1.85]], 0.46, { w: 0.3, h: 0.3 });
    a.push(rod([-0.28, 0, 1.85], [-0.28, 0.55, 1.4], 0.07, C.beam), rod([0.28, 0, 1.85], [0.28, 0.55, 1.4], 0.07, C.beam));
    for (const y of [0.14, 0.32]) a.push(bx(0.6, 0.05, 0.1, C.wood, 0, y, 1.72 - y * 0.8));
    return au(a);
  },
  c_granary3a: () => {
    const a = [];
    pave(a, 0, 0, 3.9, 3.9, SW, 0.1);
    for (const [x, z, r, h] of [
      [-1.05, -0.85, 0.88, 3.3],
      [1.05, -0.85, 0.88, 3.3],
      [0, 0.55, 0.86, 2.6],
    ]) {
      a.push(
        part(
          lathe(
            [
              [r * 1.12, -0.1],
              [r * 1.1, 0.34],
              [r, 0.42],
              [r, h],
            ],
            16,
          ),
          LS,
          [x, 0, z],
        ),
        part(
          lathe(
            [
              [r * 1.26, h - 0.04],
              [r * 1.18, h + 0.06],
              [r * 0.62, h + 0.72],
              [r * 0.16, h + 1.28],
              [0, h + 1.4],
            ],
            16,
          ),
          RT,
          [x, 0, z],
        ),
      );
      for (const y of [0.95, 1.65, 2.35, 3.0]) if (y < h - 0.1) a.push(part(cyl(r + 0.025, r + 0.025, 0.1, 16, true), C.beam, [x, y, z]));
      gold(a, x, h + 1.35, z, 1.3);
    }
    door(a, 0, 0.05, 1.4, { w: 0.55, h: 0.9, c: SH });
    win(a, 0, 1.95, 1.41, { w: 0.3, h: 0.36 });
    for (const s of [-1, 1]) {
      win(a, s * 1.3, 2.5, 0.0, { w: 0.28, h: 0.34 }, s * 0.28);
      const r0 = [s * 1.78, 0.1, 0.95],
        r1 = [s * 1.32, 3.15, -0.02];
      for (const k of [-0.14, 0.14]) a.push(rod([r0[0] + k, r0[1], r0[2]], [r1[0] + k, r1[1], r1[2]], 0.06, CUT));
      for (let i = 1; i < 9; i++) {
        const t = i / 9;
        a.push(bx(0.3, 0.04, 0.05, CUT, r0[0] + (r1[0] - r0[0]) * t, r0[1] + (r1[1] - r0[1]) * t, r0[2] + (r1[2] - r0[2]) * t));
      }
    }
    sackL(a, [
      [-0.95, 0.1, 1.45],
      [-0.65, 0.1, 1.6],
      [-0.8, 0.34, 1.52],
      [0.95, 0.1, 1.5],
      [1.25, 0.1, 1.35],
    ]);
    return au(a);
  },
  c_granary3b: () => {
    const a = [];
    const hill = new THREE.SphereGeometry(1.95, 18, 9, 0, 2 * PI, 0, PI / 2);
    a.push(slot(part(hill, TURF, [0, -0.1, -0.15], [0, 0, 0], [1.0, 1.0, 0.93]), 0));
    for (let i = 0; i < 9; i++) {
      const q = i * 2.4,
        e = 0.35 + 0.08 * (i % 5);
      a.push(
        ...clump(
          0.13,
          i % 2 ? '#7d9d3f|7' : '#50742f|7',
          Math.sin(q) * 1.9 * Math.cos(e + 0.35),
          -0.1 + 1.93 * Math.sin(e + 0.35),
          -0.15 + Math.cos(q) * 1.75 * Math.cos(e + 0.35),
          { n: 4, d: 0, lf: 0.06 },
        ).map((g) => slot(g, 0)),
      );
    }
    bl(a, { z: 0.95, w: 1.95, d: 1.5, h: 1.55, rh: 0.95, side: 0, wall: LS, frame: 0, q: 1, g: 1.2, ov: 0.14, oz: 0.1 });
    const f = 1.71;
    doorA(a, 0, f, 0.95, 1.42, '#3f6a7c|1');
    for (const y of [0.35, 0.85]) a.push(bx(0.86, 0.07, 0.14, IR, 0, y, f));
    win(a, 0, 1.78, f, { w: 0.24, h: 0.3 });
    bl(a, { y: 1.5, z: -0.35, w: 1.3, d: 1.2, h: 0.75, rh: 0.75, wall: LS, foot: 0, frame: 0, g: 1, ov: 0.14, oz: 0.12 });
    for (const x of [-0.3, 0.3]) win(a, x, 1.75, 0.26, { w: 0.24, h: 0.28 });
    for (const s of [-1, 1]) {
      a.push(
        part(
          lathe(
            [
              [0.17, 0.9],
              [0.14, 2.1],
              [0.24, 2.18],
              [0.24, 2.26],
              [0, 2.42],
            ],
            8,
          ),
          LS,
          [s * 1.12, 0, -0.55],
        ),
      );
      wall(a, s * 1.42, 1.42, 0.85, 0.24, 0.62);
    }
    for (const [x, y, z] of [
      [-1.35, 0, 1.68],
      [-1.02, 0, 1.72],
      [-1.18, 0.3, 1.68],
    ])
      a.push(slot(part(box(0.34, 0.3, 0.3), '#cfe6ee|0', [x, y + 0.15, z], [0, x, 0]), 0));
    keg(a, [
      [1.15, 0, 1.7],
      [1.5, 0, 1.65],
    ]);
    return au(a);
  },
  // ---- chapel: a church with aisles, then the wide nave and its spire (3a) or the hospice round its garden (3b)
  c_chapel2: () => {
    const a = [];
    bl(a, { x: 0.3, z: -0.5, w: 1.9, d: 4.2, h: 2.5, rh: 1.45, side: 0, wall: LS, frame: 0, q: 1, ov: 0.12, oz: 0.05, sag: 0.02 });
    for (const s of [-1, 1]) {
      a.push(bx(0.75, 1.45, 3.6, LS, 0.3 + s * 1.25, 0, -0.5), part(box(1.0, 0.1, 3.8), RT, [0.3 + s * 1.27, 1.72, -0.5], [0, 0, -s * 0.62]));
      for (const z of [-1.7, -0.5, 0.7]) lancet(a, 0.3 + s * 1.64, 0.45, z, 0.3, 0.75, s * H);
    }
    steeple(a, -0.95, 1.55, 0.62, 4.0, 2.5);
    const f = 1.61;
    doorA(a, 0.4, f, 0.66, 1.25);
    rose(a, 0.4, 2.35, f + 0.02, 0.36);
    gold(a, 0.3, 3.95, -2.55, 1.4);
    return au(a);
  },
  c_chapel3a: () => {
    const a = [];
    bl(a, { z: -0.65, w: 2.2, d: 4.5, h: 3.0, rh: 1.75, side: 0, wall: LS, frame: 0, q: 1, ov: 0.1, oz: 0.04, sag: 0.02 });
    bl(a, { z: -1.25, w: 4.05, d: 1.5, h: 2.7, rh: 1.4, wall: LS, frame: 0, q: 1, g: 1.4, ov: 0.1, oz: 0.05, sag: 0 });
    for (const s of [-1, 1]) {
      a.push(bx(0.72, 1.5, 2.1, LS, s * 1.42, 0, 0.55), part(box(0.98, 0.1, 2.3), RT, [s * 1.45, 1.78, 0.55], [0, 0, -s * 0.62]));
      for (const z of [0, 1.0]) lancet(a, s * 1.79, 0.45, z, 0.32, 0.8, s * H);
      lancet(a, s * 2.04, 0.8, -1.25, 0.5, 1.5, s * H);
      steeple(a, s * 1.28, 2.05, 0.52, 3.7, 2.0);
    }
    const f = 1.62;
    doorA(a, 0, f + 0.02, 0.85, 1.5);
    rose(a, 0, 2.95, f + 0.02, 0.52); // the great spire over the crossing
    a.push(
      bx(1.1, 1.3, 1.1, LS, 0, 4.1, -1.25),
      bx(1.24, 0.12, 1.24, SW, 0, 5.35, -1.25),
      part(
        lathe(
          [
            [0.88, 5.42],
            [0.62, 5.75],
            [0.25, 7.1],
            [0, 8.2],
          ],
          8,
        ),
        RT,
        [0, 0, -1.25],
      ),
    );
    for (let q = 0; q < 4; q++) lancet(a, Math.sin(q * H) * 0.56, 4.5, -1.25 + Math.cos(q * H) * 0.56, 0.34, 0.7, q * H);
    cross(a, 0, 8.1, -1.25, 1.3);
    return au(a);
  },
  c_chapel3b: () => {
    const a = [];
    bl(a, { x: -1.0, z: -1.0, w: 1.75, d: 3.7, h: 2.3, rh: 1.3, side: 0, wall: '#f7f3ea|3', frame: 0, q: 1, ov: 0.14, oz: 0.06, sag: 0.02 });
    steeple(a, -1.05, 1.35, 0.6, 3.4, 1.7, '#f7f3ea|3');
    for (const z of [-2.1, -1.1, -0.1]) lancet(a, -1.89, 0.7, z, 0.32, 0.95, -H); // the wings round the garden, with an open walk on arches
    bl(a, { x: 0.75, z: -2.25, w: 2.4, d: 1.25, h: 1.5, rh: 0.85, wall: '#f7f3ea|3', frame: 0, q: 1, ov: 0.14, oz: 0.05 });
    bl(a, { x: 1.45, z: -0.1, w: 1.0, d: 4.6, h: 1.35, rh: 0.75, side: 0, wall: '#f7f3ea|3', frame: 0, q: 1, g: 1, ov: 0.14, oz: 0.05 });
    for (let i = 0; i < 4; i++) {
      const z = -1.15 + i * 0.72;
      a.push(
        part(arch(0.46, 0.95, 0.06, 8), LS, [0.93, 0.05, z], [0, -H, 0]),
        slot(part(arch(0.34, 0.86, 0.08, 8), '#4a3a2c|0', [0.93, 0.06, z], [0, -H, 0]), 0),
      );
    }
    glow(a, [[1.45, 0.55]], 2.21, { w: 0.34, h: 0.44, shut: '#4f86a0|1' });
    for (const z of [-1.4, -0.4, 0.6, 1.6]) win(a, 1.96, 0.55, z, { w: 0.28, h: 0.4, glow: 1, shut: '#4f86a0|1' }, H);
    pave(a, 0.42, 0.55, 1.0, 3.9, '#5f7f38|7', 0.05);
    for (let i = 0; i < 4; i++) {
      const z = -0.9 + i * 0.85;
      a.push(slot(bx(0.62, 0.12, 0.5, C.soil, 0.42, 0.02, z), 0));
      for (let k = 0; k < 4; k++)
        a.push(
          slot(
            part(ico(0.11), ['#7fa04a|7', '#b58ad0|0', '#5d8038|7', '#f0d05a|0'][(i + k) % 4], [
              0.27 + (k % 2) * 0.3,
              0.2,
              z - 0.12 + (k >> 1) * 0.24,
            ]),
            0,
          ),
        );
    }
    wall(a, 0.4, 2.62, 1.05, 0.16, 0.55);
    doorA(a, -1.05, 1.97, 0.5, 0.95);
    a.push(slot(part(cyl(0.05, 0.05, 1.9, 6), C.bark, [-0.1, 0.95, 2.5]), 0));
    a.push(
      slot(bx(0.55, 0.62, 0.06, '#f7f3ea|0', 0.2, 1.25, 2.5), 0),
      slot(bx(0.36, 0.11, 0.08, '#c8321f|0', 0.2, 1.5, 2.5), 0),
      slot(bx(0.11, 0.36, 0.08, '#c8321f|0', 0.2, 1.38, 2.5), 0),
    );
    return au(a);
  },
  // ---- the smaller trades
  c_wood2: () => {
    const a = [];
    pave(a, -0.55, -0.1, 2.7, 2.4, '#a0814f|8', 0.03);
    for (const x of [-1.75, -0.5, 0.6])
      for (const z of [-1.05, 0.5]) {
        a.push(bx(0.24, 0.35, 0.24, SW, x, 0, z));
        post(a, x, z, 1.75, 0.14);
      }
    bl(a, { x: -0.58, y: 1.72, z: -0.28, w: 2.7, d: 1.75, h: 0.06, rh: 0.95, wall: C.wood, foot: 0, frame: 0 });
    a.push(
      part(cyl(0.17, 0.18, 2.1, 9), LOG, [-0.55, 0.72, -0.2], [0, 0, H]),
      bx(0.12, 0.62, 0.5, C.beam, -1.25, 0, -0.2),
      bx(0.12, 0.62, 0.5, C.beam, 0.15, 0, -0.2),
      slot(bx(0.05, 0.95, 0.34, '#c4ced4|9', -0.45, 0.55, -0.2), 0),
      bx(0.09, 0.09, 0.95, C.beam, -0.45, 1.5, -0.2),
    );
    logs(a, 1.35, -0.15, 2.1, 3);
    planks(a, -1.2, 1.15, 1.3, 5);
    planks(a, 0.25, 1.18, 1.1, 3);
    return au(a);
  },
  c_wood3: () => {
    const a = [];
    bl(a, { x: -0.75, z: -0.35, w: 2.3, d: 1.9, h: 0.95, rh: 0.1, wall: LS, frame: 0, q: 1, ov: 0.02, oz: 0 });
    a.push(bx(2.36, 0.17, 1.96, C.wood, -0.75, 0.95, -0.35));
    for (const x of [-1.8, -0.75, 0.3]) for (const z of [-1.2, 0.5]) a.push(bx(0.15, 1.1, 0.15, C.beam, x, 0.95, z));
    bl(a, { x: -0.75, y: 2.0, z: -0.35, w: 2.45, d: 2.05, h: 0.08, rh: 1.1, wall: C.wood, foot: 0, frame: 0, g: 1.1 });
    bl(a, { x: -0.75, y: 2.0, z: 0.2, w: 1.1, d: 1.3, h: 0.45, rh: 0.75, side: 0, wall: C.wood, foot: 0, frame: 0, ov: 0.12 });
    a.push(slot(bx(1.0, 1.0, 0.06, '#2a1c12|0', -0.75, 0.98, 0.55), 0));
    wheel(a, 0.62, 0.95, -0.4, 0.92, { ax: 1, sp: 5, t: 0.07 });
    a.push(
      slot(part(cyl(0.42, 0.42, 0.05, 20), '#cfd8dc|9', [-0.75, 1.35, 0.66], [H, 0, 0]), 0),
      part(cyl(0.17, 0.18, 1.9, 9), LOG, [-0.75, 1.05, 0.82], [0, 0, H]),
    );
    logs(a, 1.45, -0.35, 1.9, 3);
    crane(a, 1.05, 0.95, 2.7, 0.75, 0.35, 3);
    planks(a, -1.2, 1.22, 1.3, 7);
    planks(a, 0.15, 1.25, 1.0, 4);
    return au(a);
  },
  c_quarry2: () => {
    const a = [...old('c_quarry')];
    crag(a, [
      [-1.6, -1.15, 1.3, 2.5],
      [-0.7, -1.4, 1.2, 2.0],
      [0.35, -1.4, 1.1, 1.6],
    ]);
    bl(a, { x: 1.6, z: -1.2, w: 1.35, d: 1.1, h: 1.0, rh: 0.75, wall: SW, frame: 0 });
    door(a, 1.6, 0, -0.64, { w: 0.4, h: 0.7, c: SH });
    blocks(a, -2.1, 0.95, 4, 2, 3);
    return au(a);
  },
  c_quarry3: () => {
    const a = [];
    pave(a, 0.35, 0.25, 3.9, 3.0, '#cfcabd|10', 0.05);
    crag(
      a,
      [
        [-1.6, -1.1, 1.35, 3.2],
        [-0.7, -1.35, 1.3, 2.7],
        [0.35, -1.4, 1.2, 2.1],
        [-1.85, -0.15, 1.0, 1.7],
      ],
      '#e4dfd2|10',
    );
    for (let i = 0; i < 3; i++) a.push(RK(box(2.6 - i * 0.6, 0.42, 0.7), 1.3, [-0.6 - i * 0.12, 0.2 + i * 0.42, -0.75 - i * 0.35]));
    bl(a, { x: 1.65, z: -1.1, w: 1.5, d: 1.5, h: 1.5, rh: 0.95, side: 0, wall: LS, frame: 0, q: 1, g: 1.1, ov: 0.14 });
    doorA(a, 1.65, -0.34, 0.5, 0.9);
    glow(a, [[1.65, 1.3]], -0.34, { w: 0.26, h: 0.3 });
    chimney(a, 2.1, -1.4, 1.7, 3.0, 0.26, LS);
    crane(a, 0.25, 0.35, 3.3, 1.5, 0.35, 1, 0.75);
    crane(a, -1.55, 0.75, 2.5, 0.9, -0.3, 1);
    blocks(a, -2.0, 1.35, 3, 1, 2);
    blocks(a, 1.15, 0.75, 3, 2, 3);
    a.push(slot(part(cyl(0.17, 0.2, 1.5, 10), '#efe9dc|10', [0.35, 0.22, 1.6], [0, 0, H]), 0));
    return au(a);
  },
  c_mine2: () => {
    const a = [...old('c_mine')];
    headframe(a, 0, -0.15, 3.5, 0.55, 0);
    keg(a, [[1.75, 0, 1.45]], 1.1);
    planks(a, -1.45, 1.72, 1.0, 4);
    return au(a);
  },
  c_mine3: () => {
    const a = [...old('c_mine')];
    a.push(part(arch(1.75, 2.05, 0.42, 12), LS, [0, 0, 0.72]), slot(part(arch(1.05, 1.5, 0.46, 12), '#0d0907|0', [0, 0.02, 0.74]), 0));
    for (const s of [-1, 1]) a.push(bx(0.42, 1.9, 0.7, LS, s * 0.98, 0, 0.85), bx(0.54, 0.14, 0.82, SW, s * 0.98, 1.88, 0.85));
    ban(a, 0, 2.55, 1.16, 0.4, 0.42);
    headframe(a, 0, -0.45, 4.6, 0.8, 1);
    bl(a, { x: 1.35, z: 0.0, w: 1.15, d: 1.35, h: 1.35, rh: 0.8, side: 0, wall: LS, frame: 0, q: 1, ov: 0.12, oz: 0.1 });
    door(a, 1.35, 0, 0.69, { w: 0.4, h: 0.75, c: SH });
    chimney(a, 1.7, -0.35, 1.5, 2.9, 0.28, LS);
    a.push(
      bx(1.0, 1.15, 0.9, SD, -1.4, 0, 0.45),
      slot(part(arch(0.5, 0.6, 0.06, 8), '#ff8a2a|11', [-1.4, 0.1, 0.9]), 0),
      part(cyl(0.2, 0.3, 1.3, 8), SD, [-1.4, 1.75, 0.4]),
    );
    return au(a);
  },
  c_store2: () => {
    const a = [];
    bl(a, { x: -0.3, z: -0.4, w: 4.0, d: 2.6, h: 1.15, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -0.3, y: 1.15, z: -0.4, w: 4.1, d: 2.7, h: 1.0, rh: 1.35, wall: '#a57a4a|1', foot: 0, posts: 8 });
    a.push(bx(1.5, 1.12, 0.1, C.beam, -0.3, 0, 0.92), slot(bx(1.26, 1.02, 0.1, '#1c130d|0', -0.3, 0, 0.95), 0));
    for (const s of [-1, 1]) a.push(part(box(0.62, 1.0, 0.07), SH, [-0.3 + s * 0.95, 0.52, 1.15], [0, s * 0.9, 0]));
    bl(a, { x: -0.3, y: 2.0, z: 0.45, w: 1.2, d: 1.2, h: 0.7, rh: 0.7, side: 0, wall: '#a57a4a|1', foot: 0, frame: 0, ov: 0.14 });
    a.push(
      slot(bx(0.62, 0.62, 0.06, '#1c130d|0', -0.3, 2.05, 1.05), 0),
      rod([-0.3, 3.0, 0.9], [-0.3, 2.95, 1.8], 0.11, C.beam),
      rod([-0.3, 2.9, 1.7], [-0.3, 1.6, 1.7], 0.03, C.rope),
    );
    crate(
      a,
      [
        [-0.3, 1.25, 1.7],
        [-2.1, 0, 1.35],
        [-1.75, 0, 1.6],
        [-1.95, 0.31, 1.45],
        [1.45, 0, 1.35],
        [1.85, 0, 1.4],
        [2.2, 0, 1.1],
      ],
      0.44,
    );
    for (const x of [-1.8, 1.2]) glow(a, [[x, 1.45]], 0.98, { w: 0.34, h: 0.34 });
    keg(
      a,
      [
        [1.0, 0, 1.6],
        [2.15, 0, 0.45],
        [2.15, 0, 0.0],
      ],
      1.15,
    );
    return au(a);
  },
  c_store3: () => {
    const a = [];
    for (const x of [-1.22, 1.22]) {
      bl(a, { x, z: -0.25, w: 2.3, d: 3.0, h: 2.35, rh: 1.4, side: 0, wall: LS, frame: 0, q: 1, g: 1.4, ov: 0.08, oz: 0.1 });
      const f = 1.27;
      a.push(
        part(arch(1.15, 1.45, 0.08, 10), SW, [x, 0, f - 0.03]),
        slot(part(arch(0.95, 1.34, 0.1, 10), '#6e3d24|1', [x, 0.01, f - 0.02]), 0),
        bx(0.06, 1.3, 0.12, C.beam, x, 0, f),
      );
      a.push(
        slot(bx(0.55, 0.6, 0.06, '#1c130d|0', x, 1.75, f), 0),
        slot(bx(0.42, 0.45, 0.06, '#1c130d|0', x, 2.65, f), 0),
        rod([x, 3.4, 1.1], [x, 3.35, 1.95], 0.12, C.beam),
        rod([x, 3.3, 1.85], [x, x < 0 ? 1.55 : 2.2, 1.85], 0.03, C.rope),
      );
      for (const u of [-0.75, 0.75]) win(a, x + u, 1.75, f, { w: 0.24, h: 0.4, glow: 1 });
    }
    crate(a, [[-1.22, 1.2, 1.85]], 0.5);
    keg(a, [[1.22, 1.8, 1.85]], 1.1);
    crate(
      a,
      [
        [-2.3, 0, 1.65],
        [-1.95, 0, 1.8],
        [0, 0, 1.6],
        [0.05, 0.33, 1.62],
        [2.25, 0, 1.7],
      ],
      0.44,
    );
    keg(
      a,
      [
        [0.45, 0, 1.75],
        [-0.42, 0, 1.7],
      ],
      1.15,
    );
    ban(a, 0, 2.45, 1.3, 0.36, 1.1);
    return au(a);
  },
  c_stable2: () => {
    const a = [];
    bl(a, { z: -1.15, w: 5.6, d: 1.6, h: 1.7, rh: 1.1, wall: SW, frame: 0, q: 1 });
    bl(a, { x: -2.15, z: 0.15, w: 1.4, d: 3.0, h: 1.45, rh: 0.95, side: 0, wall: C.wood, posts: 5 });
    stallsH(a, [-0.95, 0, 0.95, 1.9], -0.34);
    door(a, -2.15, 0, 1.66, { w: 0.6, h: 0.95, c: SH });
    a.push(slot(bx(0.55, 0.5, 0.06, '#1c130d|0', 0.5, 1.95, -0.2), 0));
    bl(a, { x: 0.5, y: 1.85, z: -0.75, w: 0.95, d: 1.0, h: 0.65, rh: 0.6, side: 0, wall: C.wood, foot: 0, frame: 0, ov: 0.12 });
    a.push(slot(part(ico(0.28, 1), STRAW, [0.5, 2.05, -0.2], [0, 0, 0], [1, 0.6, 0.5]), 0));
    pave(a, 0.75, 0.85, 4.3, 2.1, '#c7a868|8', 0.03);
    railing(a, -1.35, 1.86, 2.85, 1.86);
    railing(a, 2.85, -0.2, 2.85, 1.86);
    hay(a, 2.35, 1.3, 0.95);
    trough(a, 0.6, 1.3);
    return au(a);
  },
  c_stable3: () => {
    const a = [];
    bl(a, { z: -1.2, w: 5.8, d: 1.5, h: 1.9, rh: 1.05, wall: LS, frame: 0, q: 1, ov: 0.14, oz: 0.05 });
    for (const s of [-1, 1]) {
      bl(a, { x: s * 2.2, z: 0.1, w: 1.35, d: 3.4, h: 1.65, rh: 0.95, side: 0, wall: LS, frame: 0, q: 1, g: 1.2, ov: 0.14, oz: 0.08 });
      doorA(a, s * 2.2, 1.81, 0.62, 1.05, '#2f6f5a|1');
      win(a, s * 2.2, 1.5, 1.81, { w: 0.3, h: 0.34, glow: 1 });
      for (const z of [-0.05, 0.95]) {
        const x = s * 1.52;
        a.push(slot(bx(0.05, 0.95, 0.62, '#33231a|0', x, 0.1, z), 0), slot(bx(0.07, 0.45, 0.62, '#2f6f5a|1', x, 0.1, z), 0));
      }
    }
    stallsH(a, [-1.05, 1.05], -0.44);
    a.push(bx(1.15, 3.1, 1.15, LS, 0, 0, -1.0));
    quoin(a, 0, 0, -1.0, 1.15, 3.1, 1.15);
    a.push(
      part(arch(0.8, 1.35, 0.08, 10), SW, [0, 0, -0.45]),
      slot(part(arch(0.62, 1.25, 0.1, 10), '#2f6f5a|1', [0, 0.01, -0.44]), 0),
      bx(1.3, 0.12, 1.3, SW, 0, 3.05, -1.0),
      part(
        lathe(
          [
            [0.98, 3.12],
            [0.85, 3.25],
            [0.42, 3.85],
            [0, 4.7],
          ],
          4,
        ),
        RT,
        [0, 0, -1.0],
        [0, PI / 4, 0],
      ),
    );
    gold(a, 0, 4.6, -1.0, 1.7);
    clock(a, 0, 2.45, -0.41, 0.32);
    pave(a, 0, 0.75, 2.9, 2.5, '#cfc3a6|4', 0.05);
    a.push(
      part(
        lathe(
          [
            [0.52, 0],
            [0.52, 0.42],
            [0.4, 0.42],
            [0.4, 0.2],
          ],
          12,
        ),
        LS,
        [0, 0.05, 0.95],
      ),
      slot(part(cyl(0.42, 0.42, 0.03, 12), '#69a9b8|0', [0, 0.34, 0.95]), 0),
      part(cyl(0.07, 0.1, 0.9, 7), LS, [0, 0.5, 0.95]),
    );
    gold(a, 0, 0.9, 0.95, 1.2);
    hay(a, -1.0, 1.6, 0.7);
    return au(a);
  },
  c_yard2: () => {
    const a = [];
    bl(a, { x: -0.95, z: -0.35, w: 1.9, d: 1.75, h: 1.0, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -0.95, y: 1.0, z: -0.35, w: 2.0, d: 1.85, h: 0.75, rh: 0.95, wall: '#a57a4a|1', foot: 0, posts: 5 });
    door(a, -0.95, 0, 0.54, { w: 0.5, h: 0.85, c: SH });
    glow(
      a,
      [
        [-1.45, 1.25],
        [-0.45, 1.25],
      ],
      0.59,
    );
    crane(a, 0.75, 0.35, 2.9, 1.0, 0.25, 1, 0.55);
    blocks(a, 0.55, -1.15, 3, 2, 3);
    planks(a, -1.1, 1.15, 1.5, 5);
    wheel(a, 0.25, 0.38, 1.2, 0.36, { t: 0.05 });
    return au(a);
  },
  c_yard3: () => {
    const a = [];
    pave(a, 0, 0, 3.9, 2.9, '#d2c7ad|4', 0.05);
    bl(a, { x: -0.9, z: -0.4, w: 2.0, d: 1.9, h: 2.05, rh: 1.15, side: 0, wall: LS, frame: 0, q: 1, g: 1.3 });
    const f = 0.56;
    doorA(a, -0.9, f, 0.7, 1.2);
    glow(
      a,
      [
        [-1.45, 1.45],
        [-0.35, 1.45],
      ],
      f + 0.01,
    );
    win(a, -0.9, 2.3, f, { w: 0.3, h: 0.4, glow: 1 });
    bl(a, { x: 1.0, z: -0.85, w: 1.85, d: 1.1, h: 1.15, rh: 0.7, wall: C.wood, posts: 4, ov: 0.12, oz: 0.06 });
    a.push(slot(bx(1.3, 0.8, 0.06, '#1c130d|0', 1.0, 0.05, -0.29), 0));
    crane(a, 0.62, 0.55, 3.7, 1.15, 0.12, 1, 0.72);
    blocks(a, 1.05, 1.05, 2, 1, 2);
    a.push(
      part(
        lathe(
          [
            [0.24, 0],
            [0.24, 0.12],
            [0.16, 0.2],
            [0.16, 1.0],
            [0.26, 1.15],
            [0.26, 1.25],
          ],
          10,
        ),
        LS,
        [-1.65, 0.05, 1.12],
      ),
      part(
        lathe(
          [
            [0.24, 0],
            [0.24, 0.12],
            [0.16, 0.2],
            [0.16, 0.6],
          ],
          10,
        ),
        LS,
        [-1.1, 0.05, 1.2],
      ),
    );
    wheel(a, -0.35, 0.42, 1.2, 0.36, { t: 0.05 });
    ban(a, -0.9, 1.95, f + 0.05, 0.34, 0.55);
    chimney(a, -1.5, -0.95, 2.1, 3.6, 0.28, LS);
    return au(a);
  },
  // ---- food
  c_bakery2: () => {
    const a = [];
    bl(a, { x: -0.6, z: -0.45, w: 2.5, d: 1.85, h: 1.15, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -0.6, y: 1.15, z: -0.45, w: 2.6, d: 1.95, h: 0.7, rh: 1.15, wall: '#fbe6b8|3', foot: 0, posts: 6 });
    oven(a, 1.25, -0.3, 0.68, 3.3);
    awn(a, -0.75, 1.32, 0.85, 2.1, 0.95, 7, CR, CW);
    breads(a, -0.75, 1.0, 1.8);
    for (const x of [-1.72, 0.22]) post(a, x, 1.24, 1.08, 0.08);
    door(a, 0.38, 0, 0.49, { w: 0.42, h: 0.8, c: SH });
    glow(
      a,
      [
        [-1.4, 1.35],
        [-0.6, 1.35],
        [0.2, 1.35],
      ],
      0.55,
      { w: 0.28, h: 0.32 },
    );
    pretzel(a, -0.6, 2.55, 0.55, 1.25);
    sackL(
      a,
      [
        [1.6, 0, 1.0],
        [1.3, 0, 1.2],
      ],
      '#f3ecd8|6',
    );
    return au(a);
  },
  c_bakery3: () => {
    const a = [];
    bl(a, { x: -0.55, z: -0.45, w: 2.6, d: 1.9, h: 1.3, rh: 0.1, wall: LS, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -0.55, y: 1.3, z: -0.45, w: 2.7, d: 2.0, h: 0.95, rh: 1.2, wall: '#fbe6b8|3', foot: 0, posts: 6, g: 1.3 });
    bl(a, { x: -0.95, y: 1.3, z: -0.05, w: 1.25, d: 1.45, h: 1.15, rh: 0.95, side: 0, wall: '#fbe6b8|3', foot: 0, posts: 3, ov: 0.12, oz: 0.1 });
    oven(a, 1.28, -0.75, 0.58, 4.1);
    oven(a, 1.32, 0.45, 0.58, 3.6);
    arches(a, 0.05, 0.51, [-1.4, -0.5], 0.62, 1.0);
    awn(a, -0.95, 1.42, 0.9, 2.0, 0.95, 7, CR, CW);
    breads(a, -0.95, 1.05, 1.75);
    for (const x of [-1.88, -0.02]) post(a, x, 1.28, 1.14, 0.08);
    door(a, 0.32, 0, 0.52, { w: 0.46, h: 0.86, c: SH });
    glow(
      a,
      [
        [-1.3, 1.6],
        [-0.6, 1.6],
      ],
      0.69,
      { w: 0.28, h: 0.4 },
    );
    glow(a, [[0.3, 1.6]], 0.56, { w: 0.3, h: 0.4 });
    pretzel(a, -0.95, 3.05, 0.75, 1.5);
    return au(a);
  },
  c_butcher2: () => {
    const a = [...old('c_butcher')];
    bl(a, { x: -1.05, z: -0.55, w: 1.6, d: 2.0, h: 2.0, rh: 1.0, side: 0, wall: '#e6cfae|3', posts: 3 });
    glow(a, [[-1.05, 1.5]], 0.46, { w: 0.34, h: 0.4, shut: '#7a2420|1' });
    smokerack(a, 1.35, -0.15, 1.15);
    chimney(a, -1.45, -1.1, 2.1, 3.35, 0.3, C.brick);
    return au(a);
  },
  c_butcher3: () => {
    const a = [];
    bl(a, { z: -0.5, w: 3.6, d: 1.85, h: 1.35, rh: 0.1, wall: LS, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { y: 1.35, z: -0.5, w: 3.7, d: 1.95, h: 0.9, rh: 1.15, wall: '#e6cfae|3', foot: 0, posts: 8, g: 1.3, ov: 0.16, oz: 0.1 });
    bl(a, { x: 1.05, y: 1.35, z: -0.15, w: 1.3, d: 1.4, h: 1.1, rh: 0.95, side: 0, wall: '#e6cfae|3', foot: 0, posts: 3, ov: 0.12, oz: 0.1 });
    const f = 0.44;
    for (const [x, w] of [[-0.75, 2.1]]) {
      a.push(slot(bx(w, 0.95, 0.06, '#1c130d|0', x, 0.16, f), 0));
      for (const u of [-1.05, 1.05]) post(a, x + u, 1.28, 1.2);
      awn(a, x, 1.42, 0.92, 2.3, 1.0, 8, col('#8f2a24|6'), CW);
      a.push(bx(w, 0.4, 0.42, C.wood, x, 0, 1.02), bx(w + 0.1, 0.07, 0.52, CUT, x, 0.4, 1.02));
      for (let i = 0; i < 6; i++) ham(a, x - 0.85 + i * 0.34, 0.98, 1.2, 0.62);
    }
    ham(a, -0.75, 2.65, 0.62, 1.75);
    ham(a, 1.05, 2.05, 0.75, 1.0);
    doorA(a, 1.05, f, 0.5, 0.95);
    smokerack(a, 1.3, 1.0, 0.9);
    glow(
      a,
      [
        [-1.4, 1.65],
        [-0.1, 1.65],
      ],
      0.49,
      { w: 0.28, h: 0.36, shut: '#7a2420|1' },
    );
    chimney(a, -1.35, -1.0, 2.2, 3.95, 0.34, C.brick);
    return au(a);
  },
  c_smoke2: () => {
    const a = [];
    for (const [x, z, h] of [
      [-1.0, -0.4, 2.25],
      [0.75, -0.55, 1.9],
    ]) {
      a.push(bx(1.68, 0.9, 1.68, SW, x, -0.15, z));
      bl(a, { x, y: 0.7, z, w: 1.6, d: 1.6, h: h - 0.7, rh: 1.05, side: x < 0 ? 0 : 1, wall: '#5b412d|1', foot: 0, posts: 3 });
      vent(a, x, h + 1.0, z, x < 0 ? 0 : 1);
      smokedoor(a, x, z + 0.82);
    }
    hangrack(a, 0.2, 1.0, 3.0);
    logs(a, 1.75, 0.95, 0.75, 2);
    return au(a);
  },
  c_smoke3: () => {
    const a = [];
    for (const [x, z, h, r] of [
      [-1.1, -0.45, 2.7, 0.78],
      [0.6, -0.7, 3.3, 0.78],
    ]) {
      a.push(
        part(
          lathe(
            [
              [r * 1.12, -0.2],
              [r * 1.1, 0.2],
              [r, 0.28],
              [r * 0.92, h],
            ],
            14,
          ),
          LS,
          [x, 0, z],
        ),
        part(
          lathe(
            [
              [r * 1.2, h - 0.05],
              [r * 0.6, h + 0.62],
              [r * 0.3, h + 0.9],
            ],
            14,
          ),
          RT,
          [x, 0, z],
        ),
        part(cyl(0.2, 0.24, 0.5, 10), SD, [x, h + 1.05, z]),
        part(con(0.36, 0.3, 10), RT, [x, h + 1.52, z]),
      );
      a.push(part(cyl(r * 1.02, r * 1.02, 0.1, 14, true), IR, [x, h * 0.55, z]));
      smokedoor(a, x, z + r * 1.02);
    }
    bl(a, { x: 1.45, z: 0.1, w: 0.95, d: 1.5, h: 1.25, rh: 0.75, side: 0, wall: LS, frame: 0, q: 1, g: 1, ov: 0.1, oz: 0.1 });
    door(a, 1.45, 0, 0.86, { w: 0.42, h: 0.76, c: SH });
    hangrack(a, -0.35, 1.0, 2.6);
    logs(a, 1.5, 1.25, 0.8, 2);
    return au(a);
  },
  c_hunter2: () => {
    const a = [];
    lodge(a, -0.35, -0.4, 2.9, 1.75, 8);
    bl(a, { x: -0.35, y: 1.35, z: -0.4, w: 2.75, d: 1.65, h: 0.06, rh: 1.35, wall: '#7a5a3c|1', foot: 0, frame: 0, ov: 0.34, oz: 0.2, sag: 0.1 });
    bl(a, { x: -0.35, y: 1.35, z: 0.05, w: 1.35, d: 1.35, h: 0.2, rh: 1.0, side: 0, wall: '#7a5a3c|1', foot: 0, frame: 0, ov: 0.2, oz: 0.22 });
    door(a, -0.35, 0.02, 0.58, { w: 0.5, h: 0.85, c: SH });
    glow(
      a,
      [
        [-1.25, 0.5],
        [0.55, 0.5],
      ],
      0.58,
      { w: 0.3, h: 0.3 },
    );
    antler(a, -0.35, 1.65, 0.86, 1.15);
    chimney(a, -1.4, -0.85, 1.8, 3.25, 0.36, SD);
    hide(a, 1.55, 0.95, 0.95);
    hide(a, -1.65, 1.05, 0.8);
    rackdeer(a, 1.55, -0.55);
    return au(a);
  },
  c_hunter3: () => {
    const a = [];
    a.push(bx(3.15, 1.0, 2.0, LS, -0.3, -0.05, -0.4));
    quoin(a, -0.3, 0, -0.4, 3.15, 0.95, 2.0);
    lodge(a, -0.3, -0.4, 3.0, 1.85, 6, 0.95);
    bl(a, {
      x: -0.3,
      y: 1.98,
      z: -0.4,
      w: 2.9,
      d: 1.8,
      h: 0.06,
      rh: 1.35,
      wall: '#7a5a3c|1',
      foot: 0,
      frame: 0,
      ov: 0.32,
      oz: 0.18,
      sag: 0.08,
      g: 1.2,
    });
    bl(a, { x: -0.75, z: 0.05, w: 1.45, d: 1.55, h: 2.15, rh: 1.15, side: 0, wall: '#7a5a3c|1', foot: LS, posts: 3, ov: 0.2, oz: 0.18, g: 1.2 });
    doorA(a, -0.75, 0.84, 0.55, 1.0);
    antler(a, -0.75, 2.05, 0.95, 1.7);
    glow(
      a,
      [
        [0.6, 0.35],
        [1.0, 0.35],
      ],
      0.62,
      { w: 0.28, h: 0.36 },
    );
    chimney(a, 0.85, -0.85, 2.2, 4.0, 0.42, LS);
    hide(a, 1.6, 0.95, 0.95);
    hide(a, 0.75, 1.15, 0.75);
    rackdeer(a, 1.55, -0.5);
    for (const s of [-1, 1])
      a.push(
        rod([-0.75 + s * 0.72, 0, 1.35], [-0.75 + s * 0.72, 1.5, 1.35], 0.06, C.beam),
        slot(part(ico(0.13, 1), '#ff9a3a|11', [-0.75 + s * 0.72, 1.58, 1.35]), 0),
      );
    return au(a);
  },
  c_fisher2: () => {
    const a = [...old('c_fisher')];
    bl(a, { x: -0.55, z: -1.0, w: 2.3, d: 1.3, h: 1.0, rh: 0.1, wall: SW, frame: 0, ov: 0.02, oz: 0 });
    bl(a, { x: -0.55, y: 1.0, z: -1.0, w: 2.4, d: 1.45, h: 0.95, rh: 1.0, wall: '#dfe6e4|3', foot: 0, posts: 5 });
    glow(
      a,
      [
        [-1.2, 1.3],
        [-0.1, 1.3],
      ],
      -0.25,
      { w: 0.3, h: 0.36, shut: '#2f6f9f|1' },
    );
    door(a, -0.55, 0.2, -0.33, { w: 0.44, h: 0.74, c: '#2f6f9f|1' });
    fishrack(a, 1.3, 0.35, 1.35);
    bigfish(a, -0.55, 2.45, -0.1, 1.0);
    return au(a);
  },
  c_fisher3: () => {
    const a = [];
    deck(a);
    a.push(bx(3.3, 0.9, 1.7, LS, -0.1, -0.2, -0.95));
    quoin(a, -0.1, 0.0, -0.95, 3.3, 0.7, 1.7);
    bl(a, { x: -0.1, y: 0.7, z: -0.95, w: 3.35, d: 1.75, h: 1.15, rh: 1.15, wall: '#dfe6e4|3', foot: 0, posts: 7, g: 1.3, ov: 0.16, oz: 0.08 });
    tow(a, 1.35, -0.35, 0.52, 3.1, 1.25, { g: 1.2 });
    a.push(slot(part(cyl(0.4, 0.4, 0.42, 10), '#ffd071|11', [1.35, 2.78, -0.35]), 0));
    doorA(a, -0.45, -0.04, 0.55, 0.95, '#2f6f9f|1');
    glow(
      a,
      [
        [-1.35, 1.1],
        [0.35, 1.1],
      ],
      -0.05,
      { w: 0.32, h: 0.4, shut: '#2f6f9f|1' },
    );
    bigfish(a, -0.45, 2.45, 0.0, 1.5);
    fishrack(a, -1.35, 0.65, 1.2);
    fishrack(a, 1.35, 0.95, 1.0);
    crane(a, 0.55, 1.35, 2.0, 0.8, -H, 2);
    keg(a, [
      [-0.35, 0.2, 0.55],
      [0.0, 0.2, 0.45],
    ]);
    return au(a);
  },
  c_dairy2: () => {
    const a = [];
    bl(a, { x: -0.35, z: -0.5, w: 2.9, d: 1.75, h: 1.25, rh: 1.15, wall: '#fbf7ec|3', frame: 0, q: 1 });
    bl(a, { x: -1.05, z: -0.15, w: 1.45, d: 1.9, h: 1.45, rh: 1.05, side: 0, wall: '#fbf7ec|3', frame: 0, q: 1 });
    doorBlue(a, -1.05, 0.81);
    win(a, -1.05, 1.45, 0.81, { w: 0.32, h: 0.36, glow: 1, shut: '#4f86a0|1' });
    cheeses(a, 0.75, 0.95, 2.1, 2);
    bigcheese(a, -1.05, 2.72, 0.72, 0.34);
    wheelsign(a, 0.75, 1.95, 0.6, 0.42);
    churns(a, [
      [-1.75, 1.12, 1.1],
      [-0.35, 1.25, 1],
      [1.75, 1.05, 1],
    ]);
    chimney(a, 0.55, -0.95, 1.6, 3.0, 0.28, LS);
    return au(a);
  },
  c_dairy3: () => {
    const a = [];
    bl(a, { z: -0.55, w: 3.5, d: 1.75, h: 1.75, rh: 1.2, wall: LS, frame: 0, q: 1, g: 1.3, ov: 0.16, oz: 0.08 });
    bl(a, { x: -1.05, z: -0.1, w: 1.5, d: 2.1, h: 2.0, rh: 1.15, side: 0, wall: '#fbf7ec|3', frame: 0, q: 1, g: 1.2, ov: 0.14 });
    doorBlue(a, -1.05, 0.96);
    win(a, -1.05, 1.35, 0.96, { w: 0.36, h: 0.46, glow: 1, shut: '#4f86a0|1' });
    wheelsign(a, -1.05, 2.55, 0.98, 0.4);
    cheeses(a, 0.85, 0.95, 2.0, 3);
    wheelsign(a, 0.85, 2.35, 0.5, 0.58);
    glow(a, [[1.5, 1.15]], 0.33, { w: 0.28, h: 0.4, shut: '#4f86a0|1' });
    churns(a, [
      [-1.8, 1.25, 1.15],
      [-0.2, 1.3, 1.1],
      [-1.85, 0.9, 1],
      [0.1, 1.35, 0.9],
    ]);
    chimney(a, 1.35, -0.95, 2.2, 3.75, 0.3, LS);
    return au(a);
  },
  c_brewery2: () => {
    const a = [];
    bl(a, { x: -0.85, z: -0.45, w: 2.2, d: 1.85, h: 1.1, rh: 0.1, wall: SW, frame: 0, q: 1, ov: 0.02, oz: 0 });
    bl(a, { x: -0.85, y: 1.1, z: -0.45, w: 2.3, d: 1.95, h: 0.95, rh: 1.2, wall: '#f0d59a|3', foot: 0, posts: 5 });
    door(a, -1.35, 0, 0.49, { w: 0.5, h: 0.85, c: SH });
    glow(a, [[-0.45, 0.45]], 0.49, { w: 0.36, h: 0.4 });
    glow(
      a,
      [
        [-1.4, 1.4],
        [-0.3, 1.4],
      ],
      0.54,
      { w: 0.3, h: 0.36 },
    );
    pan(a, 1.25, -0.75, 0.68);
    pan(a, 1.3, 0.55, 0.62);
    chimney(a, -0.2, -1.05, 2.1, 4.1, 0.4, C.brick);
    mug(a, -1.95, 2.0, 0.55, 1.15);
    keg(
      a,
      [
        [-0.1, 0, 1.0],
        [-0.45, 0, 1.15],
        [-0.28, 0.4, 1.08],
      ],
      1.1,
    );
    return au(a);
  },
  c_brewery3: () => {
    const a = [];
    bl(a, { x: -0.75, z: -0.4, w: 2.4, d: 2.0, h: 2.15, rh: 1.35, side: 0, wall: LS, frame: 0, q: 1, g: 1.3 });
    bl(a, { x: 1.15, z: -0.9, w: 1.6, d: 1.05, h: 1.4, rh: 0.85, wall: LS, frame: 0, q: 1, ov: 0.12, oz: 0.06 });
    arches(a, 0.05, 0.61, [-1.35, -0.2], 0.58, 1.05, '#ffb45a|11');
    doorA(a, -0.77, 0.62, 0.5, 1.05);
    glow(
      a,
      [
        [-1.35, 1.5],
        [-0.77, 1.5],
        [-0.2, 1.5],
      ],
      0.61,
      { w: 0.26, h: 0.4 },
    );
    win(a, -0.75, 2.4, 0.61, { w: 0.32, h: 0.44, glow: 1 });
    for (const [x, z, s] of [
      [0.95, 0.15, 0.55],
      [1.6, 0.55, 0.55],
      [1.55, -0.35, 0.5],
    ])
      pan(a, x, z, s);
    chimney(a, -1.5, -1.0, 2.4, 4.9, 0.46, C.brick);
    chimney(a, 1.45, -1.15, 1.6, 3.6, 0.32, C.brick);
    mug(a, -1.95, 2.55, 0.72, 1.4);
    keg(
      a,
      [
        [-1.75, 0, 1.15],
        [-1.35, 0, 1.25],
        [-1.55, 0.42, 1.2],
        [0.25, 0, 1.2],
        [0.6, 0, 1.25],
      ],
      1.15,
    );
    return au(a);
  },
  // ---- fields: a barn, a press, kilns for the hops
  c_byre2: () => {
    const a = [];
    bl(a, { w: 2.6, d: 1.35, h: 1.05, rh: 0.95, wall: C.wood, foot: SW, posts: 6 });
    stallsH(a, [-0.75, 0.05, 0.85], 0.69, 0.7);
    return au(a);
  },
  c_byre3: () => {
    const a = [];
    bl(a, { x: 0.35, w: 3.1, d: 1.5, h: 1.3, rh: 1.0, wall: SW, frame: 0, q: 1, g: 1 });
    stallsH(a, [-0.55, 0.35, 1.25], 0.77, 0.8);
    roundel(a, -1.6, 0.1, 0.72, 2.3, 1.0, 0, LS);
    gold(a, -1.6, 3.2, 0.1, 1.3);
    door(a, -1.6, 0, 0.83, { w: 0.44, h: 0.8, c: SH });
    return au(a);
  },
  c_pond: () => {
    const a = [];
    for (let i = 0; i < 14; i++) {
      const q = (i / 14) * 2 * PI;
      a.push(RK(ico(0.17 + 0.05 * (i % 3)), 0.8, [Math.sin(q) * 0.95, 0.0, Math.cos(q) * 0.62], [i, i * 2, 0], [1, 0.7, 1]));
    }
    a.push(slot(part(cyl(0.93, 0.93, 0.05, 16), '#5f9fb0|0', [0, 0.03, 0], [0, 0, 0], [1, 1, 0.66]), 0));
    for (let i = 0; i < 5; i++) a.push(slot(rod([-0.7 + i * 0.07, 0, -0.35], [-0.74 + i * 0.09, 0.6 + 0.1 * (i % 2), -0.4], 0.035, TURF), 0));
    return au(a);
  },
  c_press2: () => {
    const a = [];
    bl(a, { w: 1.7, d: 1.25, h: 1.0, rh: 0.8, wall: '#e8c98a|3', posts: 4 });
    door(a, -0.35, 0, 0.64, { w: 0.42, h: 0.74, c: SH });
    glow(a, [[0.42, 0.45]], 0.64, { w: 0.28, h: 0.3 });
    keg(
      a,
      [
        [0.95, 0, 0.7],
        [1.2, 0, 0.4],
      ],
      1.05,
    );
    return au(a);
  },
  c_press3: () => {
    const a = [];
    bl(a, { w: 2.2, d: 1.45, h: 1.35, rh: 1.0, wall: LS, frame: 0, q: 1, g: 1.1 });
    bl(a, { x: 0.45, z: 0.25, w: 0.95, d: 1.3, h: 1.5, rh: 0.75, side: 0, wall: LS, frame: 0, ov: 0.1, oz: 0.1 });
    doorA(a, 0.45, 0.92, 0.5, 0.95);
    glow(a, [[-0.6, 0.55]], 0.74, { w: 0.3, h: 0.36 });
    for (const s of [-1, 1]) a.push(bx(0.14, 1.5, 0.14, C.beam, -1.55 + s * 0.32, 0, 0.35));
    a.push(
      bx(0.95, 0.18, 0.24, C.beam, -1.55, 1.35, 0.35),
      slot(part(cyl(0.06, 0.06, 0.7, 7), IR, [-1.55, 1.05, 0.35]), 0),
      part(cyl(0.28, 0.3, 0.45, 12), C.wood, [-1.55, 0.35, 0.35]),
      slot(part(cyl(0.25, 0.25, 0.08, 10), '#c8301c|0', [-1.55, 0.6, 0.35]), 0),
    );
    return au(a);
  },
  c_hives: () => {
    const a = [];
    for (let i = 0; i < 3; i++)
      a.push(
        bx(0.5, 0.28, 0.42, C.wood, i * 0.62, 0, 0),
        slot(
          part(
            lathe(
              [
                [0.21, 0],
                [0.24, 0.12],
                [0.2, 0.3],
                [0.1, 0.42],
                [0, 0.46],
              ],
              10,
            ),
            '#e0b04a|2',
            [i * 0.62, 0.28, 0],
          ),
          0,
        ),
        slot(bx(0.09, 0.06, 0.03, '#1c130d|0', i * 0.62, 0.32, 0.23), 0),
      );
    return au(a);
  },
  c_oast2: () => {
    const a = [];
    bl(a, { x: 0.45, w: 1.5, d: 1.2, h: 1.05, rh: 0.8, wall: C.wood, foot: SW, posts: 4 });
    roundel(a, -0.75, 0.05, 0.62, 1.5, 1.15, 1, SW);
    door(a, 0.35, 0, 0.62, { w: 0.4, h: 0.7, c: SH });
    return au(a);
  },
  c_oast3: () => {
    const a = [];
    bl(a, { x: 0.75, w: 2.1, d: 1.45, h: 1.5, rh: 0.95, wall: LS, frame: 0, q: 1, g: 1.1 });
    roundel(a, -0.85, 0.35, 0.66, 1.95, 1.45, 1, LS);
    roundel(a, -1.75, -0.45, 0.62, 1.75, 1.35, 1, LS);
    doorA(a, 0.75, 0.74, 0.56, 1.0);
    glow(a, [[1.4, 0.6]], 0.74, { w: 0.28, h: 0.36 });
    sackL(
      a,
      [
        [0.1, 0, 1.0],
        [0.38, 0, 1.1],
        [0.24, 0.24, 1.05],
      ],
      '#93a452|6',
    );
    return au(a);
  },
  // ---- well, watchtower, bell, hall
  c_well2: () => {
    const a = [];
    pave(a, 0, 0, 1.95, 1.95, SW, 0.12);
    a.push(
      part(
        lathe(
          [
            [0.66, 0.1],
            [0.66, 0.8],
            [0.72, 0.82],
            [0.72, 0.92],
            [0.46, 0.92],
            [0.46, 0.3],
          ],
          14,
        ),
        LS,
      ),
      slot(part(cyl(0.46, 0.46, 0.02, 14), '#16303a|9', [0, 0.5, 0]), 0),
    );
    for (const x of [-0.72, 0.72])
      for (const z of [-0.72, 0.72]) {
        a.push(bx(0.22, 0.4, 0.22, LS, x, 0.1, z));
        post(a, x, z, 1.95, 0.12);
      }
    a.push(
      part(
        lathe(
          [
            [1.36, 1.85],
            [1.22, 1.95],
            [0.62, 2.45],
            [0, 3.0],
          ],
          4,
        ),
        RT,
        [0, 0, 0],
        [0, PI / 4, 0],
      ),
      part(cyl(0.08, 0.08, 1.4, 7), C.beam, [0, 1.55, 0], [0, 0, H]),
      part(cyl(0.14, 0.11, 0.24, 9), C.wood, [0, 1.12, 0]),
      rod([0, 1.2, 0], [0, 1.55, 0], 0.03, C.rope),
    );
    gold(a, 0, 2.92, 0, 1);
    return au(a);
  },
  c_well3: () => {
    const a = [];
    a.push(
      part(
        lathe(
          [
            [1.12, -0.3],
            [1.12, 0.12],
            [1.0, 0.12],
            [1.0, 0.45],
            [1.06, 0.5],
            [1.06, 0.58],
            [0.84, 0.58],
            [0.84, 0.3],
          ],
          8,
        ),
        LS,
        [0, 0, 0],
        [0, PI / 8, 0],
      ),
      slot(part(cyl(0.86, 0.86, 0.03, 8), '#5fb0c4|0', [0, 0.44, 0], [0, PI / 8, 0]), 0),
      part(
        lathe(
          [
            [0.4, 0.3],
            [0.36, 0.95],
            [0.44, 1.0],
            [0.44, 1.08],
            [0, 1.1],
          ],
          8,
        ),
        SW,
      ),
    );
    for (let i = 0; i < 4; i++) {
      const q = i * H + PI / 4;
      a.push(
        part(
          lathe(
            [
              [0.13, 0.4],
              [0.09, 0.5],
              [0.09, 2.0],
              [0.15, 2.12],
              [0.15, 2.2],
            ],
            8,
          ),
          LS,
          [Math.sin(q) * 0.86, 0, Math.cos(q) * 0.86],
        ),
      );
      const t = i * H;
      a.push(slot(part(new THREE.TorusGeometry(0.26, 0.03, 4, 7, H), '#bfe6ee|0', [Math.sin(t) * 0.36, 0.62, Math.cos(t) * 0.36], [0, t - H, 0]), 0));
    }
    a.push(
      part(
        lathe(
          [
            [0.98, 2.18],
            [1.02, 2.32],
            [0.94, 2.38],
            [0.8, 2.72],
            [0.42, 3.05],
            [0.12, 3.18],
            [0.12, 3.3],
            [0, 3.32],
          ],
          12,
        ),
        RT,
      ),
      part(cyl(0.1, 0.1, 0.45, 7), IR, [0, 1.75, 0]),
      part(cyl(0.16, 0.13, 0.28, 9), C.wood, [0, 1.4, 0]),
    );
    gold(a, 0, 3.25, 0, 1.8);
    return au(a);
  },
  c_watch2: () => {
    const a = [
      bx(2.0, 0.6, 2.0, SD, 0, -0.4, 0),
      part(
        lathe(
          [
            [1.3, 0.2],
            [1.18, 3.5],
          ],
          4,
        ),
        SW,
        [0, 0, 0],
        [0, PI / 4, 0],
      ),
      bx(1.85, 0.14, 1.85, LS, 0, 3.45, 0),
    ];
    quoin(a, 0, 0.2, 0, 1.72, 3.2, 1.72);
    for (const x of [-1, 1]) for (const z of [-1, 1]) a.push(rod([x * 0.72, 3.5, z * 0.72], [x * 0.66, 5.9, z * 0.66], 0.17, C.beam));
    for (let q = 0; q < 4; q++) {
      const g = [
        rod([-0.68, 3.6, 0.68], [0.66, 5.7, 0.68], 0.09, C.beam),
        rod([0.68, 3.6, 0.68], [-0.66, 5.7, 0.68], 0.09, C.beam),
        bx(2.25, 0.72, 0.07, C.wood, 0, 5.95, 1.12),
        bx(0.11, 1.55, 0.11, C.beam, 1.1, 6.0, 1.1),
        bx(2.3, 0.1, 0.1, C.beam, 0, 7.45, 1.12),
      ];
      turn(g, 0, q * H);
      a.push(...g);
    }
    a.push(
      bx(2.3, 0.14, 2.3, C.wood, 0, 5.85, 0),
      part(
        lathe(
          [
            [1.76, 7.45],
            [1.6, 7.55],
            [0.9, 8.35],
            [0, 9.35],
          ],
          4,
        ),
        RT,
        [0, 0, 0],
        [0, PI / 4, 0],
      ),
    );
    doorA(a, 0, 0.93, 0.5, 0.95);
    win(a, 0, 2.0, 0.87, { w: 0.2, h: 0.5, glow: 1 });
    win(a, 0.87, 2.0, 0, { w: 0.2, h: 0.5, glow: 1 }, H);
    shield(a, 0, 6.3, 1.18, 1.3);
    gold(a, 0, 9.25, 0, 1);
    return au(a);
  },
  c_watch3: () => {
    const a = [
      part(
        lathe(
          [
            [1.22, -0.5],
            [1.16, 0.2],
            [1.0, 0.35],
            [0.92, 5.6],
            [1.0, 5.7],
            [1.14, 6.15],
            [1.14, 6.75],
            [1.0, 6.75],
            [1.0, 6.3],
            [0, 6.3],
          ],
          16,
        ),
        LS,
      ),
    ];
    for (const y of [2.2, 4.2])
      a.push(
        part(
          lathe(
            [
              [0.93, y],
              [1.05, y + 0.04],
              [1.05, y + 0.16],
              [0.93, y + 0.2],
            ],
            16,
          ),
          SW,
        ),
      );
    for (let i = 0; i < 8; i++) {
      const q = ((i + 0.5) / 8) * 2 * PI;
      a.push(bx(0.34, 0.4, 0.24, LS, Math.sin(q) * 1.05, 6.72, Math.cos(q) * 1.05, q));
      if (i % 2) a.push(bx(0.13, 1.5, 0.13, C.beam, Math.sin(q) * 0.86, 6.5, Math.cos(q) * 0.86, q));
    }
    a.push(
      part(
        lathe(
          [
            [1.24, 7.9],
            [1.14, 8.0],
            [0.8, 8.75],
            [0.3, 9.7],
            [0, 10.3],
          ],
          12,
        ),
        RT,
      ),
    );
    gold(a, 0, 10.2, 0, 1.8);
    doorA(a, 0, 1.05, 0.52, 1.0);
    ban(a, 0, 5.55, 1.06, 0.62, 2.4);
    for (const [q, y] of [
      [-1.2, 1.6],
      [1.2, 1.6],
      [1.5, 3.4],
      [-1.5, 3.4],
      [3.1, 3.4],
      [0.9, 5.0],
      [-0.9, 5.0],
    ])
      win(a, Math.sin(q) * 0.97, y, Math.cos(q) * 0.97, { w: 0.18, h: 0.55, glow: 1 }, q);
    a.push(part(cyl(0.34, 0.2, 0.3, 9), IR, [0, 6.6, 0]), slot(part(ico(0.28, 1), '#ffb040|11', [0, 6.9, 0]), 0));
    return au(a);
  },
  c_bell2: () => {
    const a = [bx(1.95, 0.5, 1.95, SD, 0, -0.3, 0), bx(1.65, 2.75, 1.65, SW, 0, 0.15, 0), bx(1.85, 0.14, 1.85, LS, 0, 2.85, 0)];
    quoin(a, 0, 0.2, 0, 1.65, 2.6, 1.65);
    for (const x of [-1, 1]) for (const z of [-1, 1]) a.push(bx(0.17, 1.75, 0.17, C.beam, x * 0.7, 2.95, z * 0.7));
    for (let q = 0; q < 4; q++) {
      const g = [
        bx(1.6, 0.12, 0.12, C.beam, 0, 4.62, 0.7),
        rod([-0.68, 4.1, 0.7], [-0.32, 4.62, 0.7], 0.08, C.beam),
        rod([0.68, 4.1, 0.7], [0.32, 4.62, 0.7], 0.08, C.beam),
        bx(1.5, 0.4, 0.06, C.wood, 0, 2.98, 0.74),
      ];
      turn(g, 0, q * H);
      a.push(...g);
    }
    a.push(
      part(
        lathe(
          [
            [1.46, 4.62],
            [1.32, 4.74],
            [0.62, 5.45],
            [0, 6.35],
          ],
          4,
        ),
        RT,
        [0, 0, 0],
        [0, PI / 4, 0],
      ),
    );
    gold(a, 0, 6.25, 0, 1.3);
    doorA(a, 0, 0.84, 0.5, 0.95);
    win(a, 0, 1.7, 0.83, { w: 0.22, h: 0.5, glow: 1 });
    return au(a);
  },
  c_bell3: () => {
    const a = [
      bx(2.05, 0.6, 2.05, SD, 0, -0.3, 0),
      bx(1.6, 3.6, 1.6, LS, 0, 0.2, 0),
      bx(1.85, 0.16, 1.85, SW, 0, 2.0, 0),
      bx(1.9, 0.18, 1.9, SW, 0, 3.72, 0),
    ];
    quoin(a, 0, 0.3, 0, 1.6, 3.4, 1.6, '#efe6d0|4');
    for (const x of [-1, 1]) for (const z of [-1, 1]) a.push(bx(0.34, 1.75, 0.34, LS, x * 0.63, 3.88, z * 0.63));
    for (let q = 0; q < 4; q++) {
      const g = [part(new THREE.TorusGeometry(0.47, 0.1, 4, 8, PI), LS, [0, 5.05, 0.63]), bx(1.6, 0.3, 0.3, LS, 0, 5.52, 0.64)];
      turn(g, 0, q * H);
      a.push(...g);
    }
    a.push(
      bx(1.95, 0.16, 1.95, SW, 0, 5.78, 0),
      part(
        lathe(
          [
            [1.02, 5.92],
            [1.04, 6.1],
            [0.9, 6.5],
            [0.55, 6.88],
            [0.18, 7.05],
            [0.18, 7.35],
            [0.26, 7.4],
            [0, 7.85],
          ],
          12,
        ),
        RT,
      ),
    );
    gold(a, 0, 7.75, 0, 1.9);
    doorA(a, 0, 0.82, 0.52, 1.0);
    clock(a, 0, 2.95, 0.83, 0.42);
    ban(a, -0.55, 1.95, 0.86, 0.3, 1.1);
    ban(a, 0.55, 1.95, 0.86, 0.3, 1.1);
    return au(a);
  },
  c_hall2: () => {
    const a = [];
    bl(a, { z: -0.3, w: 3.7, d: 5.3, h: 1.85, rh: 2.0, side: 0, wall: SW, frame: 0, q: 1, g: 1.4, ov: 0.3, oz: 0.22 });
    bl(a, { x: 0, z: -1.4, w: 4.9, d: 1.8, h: 1.75, rh: 1.3, wall: SW, frame: 0, q: 1, ov: 0.16, oz: 0.05 });
    const f = 2.36;
    doorA(a, 0, f, 1.0, 1.5);
    glow(
      a,
      [
        [-1.25, 0.75],
        [1.25, 0.75],
      ],
      f + 0.01,
      { w: 0.36, h: 0.6 },
    );
    glow(a, [[0, 2.35]], f + 0.01, { w: 0.55, h: 0.7 });
    glow(
      a,
      [
        [-0.7, 2.1],
        [0.7, 2.1],
      ],
      f + 0.01,
      { w: 0.28, h: 0.45 },
    );
    for (const s of [-1, 1]) {
      for (const z of [0.2, 1.2]) win(a, s * 1.86, 0.75, z, { w: 0.36, h: 0.6, glow: 1 }, s * H);
      win(a, s * 2.46, 0.75, -1.4, { w: 0.4, h: 0.6, glow: 1 }, s * H);
      chimney(a, s * 1.55, -1.7, 2.0, 4.4, 0.42, SW);
      a.push(bx(0.2, 1.7, 0.2, C.beam, s * 0.95, 0, 3.05));
    }
    a.push(part(box(2.5, 0.12, 1.15), RT, [0, 1.95, 2.85], [0.3, 0, 0]), bx(2.4, 0.14, 0.9, SD, 0, -0.02, 2.95));
    return au(a);
  },
  c_hall3: () => {
    const a = [];
    bl(a, { z: -0.45, w: 3.6, d: 5.4, h: 2.4, rh: 2.1, side: 0, wall: LS, frame: 0, q: 1, g: 1.8, ov: 0.16, oz: 0.06 });
    bl(a, { z: -1.6, w: 4.95, d: 1.9, h: 2.3, rh: 1.5, wall: LS, frame: 0, q: 1, g: 1.4, ov: 0.1, oz: 0.03 });
    const f = 2.26;
    for (const s of [-1, 1]) {
      tow(a, s * 1.82, 2.3, 0.62, 3.6, 1.9, { g: 1.8, n: 14 });
      for (const z of [-0.2, 0.9]) lancet(a, s * 1.81, 0.8, z, 0.4, 1.2, s * H);
      lancet(a, s * 2.49, 0.8, -1.6, 0.5, 1.2, s * H);
      chimney(a, s * 1.5, -2.3, 2.4, 4.9, 0.42, LS);
      ban(a, s * 0.88, 2.35, f + 0.05, 0.42, 1.3);
    }
    doorA(a, 0, f + 0.03, 1.1, 1.75);
    rose(a, 0, 3.15, f + 0.03, 0.52);
    for (const x of [-0.7, 0.7]) dorm(a, x * 2.0, 2.95, 0.4, 0.6, { wall: LS });
    a.push(
      bx(2.4, 0.16, 0.8, SD, 0, -0.02, 2.75),
      bx(2.0, 0.16, 0.5, SW, 0, 0.12, 2.55),
      bx(0.9, 1.0, 0.9, LS, 0, 4.25, -1.6),
      part(
        lathe(
          [
            [0.78, 5.22],
            [0.62, 5.4],
            [0.24, 6.3],
            [0, 7.0],
          ],
          8,
        ),
        RT,
        [0, 0, -1.6],
      ),
    );
    gold(a, 0, 6.9, -1.6, 1.8);
    return au(a);
  },
});
// ---- the larger pieces used above
const CR = col('#c23a28|6'),
  CW = col('#f4ecd8|6');
function stalls(a, l, s) {
  const P = [
    [-1.45, -0.9, 0.2],
    [1.35, -1.0, -0.15],
    [-1.3, 1.0, -0.1],
    [1.4, 0.95, 0.12],
  ];
  for (const i of l) {
    const [x, z, q] = P[i],
      g = [];
    for (const u of [-0.7, 0.7]) for (const v of [-0.42, 0.42]) g.push(bx(0.08, s - 0.12, 0.08, C.beam, u, 0, v));
    g.push(bx(1.42, 0.08, 0.6, CUT, 0, 0.55, 0.2), bx(1.38, 0.5, 0.05, C.wood, 0, 0.05, 0.48));
    for (let k = 0; k < 6; k++)
      for (const e of [-1, 1]) g.push((k % 2 ? CL2 : CL)(box(0.255, 0.045, 0.86), 1.05, [(k - 2.5) * 0.255, s + 0.12, e * 0.36], [e * 0.55, 0, 0]));
    for (let k = 0; k < 7; k++)
      g.push(
        slot(part(ico(0.09), ['#c8452e|0', '#d9a63c|0', '#7f9a45|0', '#c98a4a|0'][(k + i) % 4], [-0.52 + k * 0.17, 0.68, 0.2 + 0.08 * (k % 2)]), 0),
      );
    put(a, g, x, 0, z, q);
  }
}
function gallery(a, x, z, r0, r1, y) {
  a.push(
    part(
      lathe(
        [
          [r0 - 0.1, y - 0.42],
          [r1, y - 0.06],
          [r1, y + 0.05],
          [r0 - 0.15, y + 0.05],
        ],
        16,
      ),
      C.wood,
      [x, 0, z],
    ),
  );
  for (let i = 0; i < 12; i++) {
    const q = ((i + 0.5) / 12) * 2 * PI;
    a.push(bx(0.07, 0.55, 0.07, C.beam, x + Math.sin(q) * (r1 - 0.05), y + 0.03, z + Math.cos(q) * (r1 - 0.05), q));
  }
  a.push(part(new THREE.TorusGeometry(r1 - 0.05, 0.035, 4, 16), C.beam, [x, y + 0.56, z], [H, 0, 0]));
}
function mug(a, x, y, z, s) {
  a.push(rod([x, y + 0.42 * s, z - 0.3], [x, y + 0.42 * s, z + 0.45], 0.07, C.beam));
  put(
    a,
    own([
      part(
        lathe(
          [
            [0, 0],
            [0.17, 0],
            [0.19, 0.32],
            [0, 0.32],
          ],
          10,
        ),
        '#e6b53c|0',
      ),
      part(ico(0.18, 1), '#fbf5e4|0', [0, 0.35, 0], [0, 0, 0], [1.05, 0.55, 1.05]),
      part(new THREE.TorusGeometry(0.11, 0.035, 5, 10), '#e6b53c|0', [0.22, 0.17, 0]),
    ]),
    x,
    y,
    z + 0.38,
    0,
    s,
  );
}
function forge(a, x, z, w, d, n) {
  for (const u of [-w / 2 + 0.08, w / 2 - 0.08])
    for (const v of [-0.85, 0.85]) {
      a.push(bx(0.24, 0.45, 0.24, LS, x + u, 0, z + v));
      a.push(bx(0.14, 1.7, 0.14, C.beam, x + u, 0, z + v));
    }
  bl(a, { x, y: 1.65, z, w: w - 0.05, d: 1.75, h: 0.05, rh: 0.75, wall: C.wood, foot: 0, frame: 0, ov: 0.16, oz: 0.1 });
  a.push(
    bx(w * 0.62, 0.66, 0.75, SD, x, 0, z - 0.62),
    slot(bx(w * 0.45, 0.12, 0.46, '#ff8a2a|11', x, 0.62, z - 0.52), 0),
    bx(w * 0.7, 1.7, 0.16, SD, x, 0, z - 0.98),
  );
  for (let i = 0; i < n; i++) chimney(a, x + (n > 1 ? (i - 0.5) * 0.8 : 0.1), z - 0.82, 1.6, n > 1 ? 4.0 : 3.55, 0.4, SD);
}
function anvil(a, x, z) {
  a.push(cy(0.18, 0.22, 0.36, 8, C.wood, x, 0, z), bx(0.22, 0.14, 0.46, IR, x, 0.36, z), part(con(0.1, 0.26, 6), IR, [x, 0.44, z + 0.33], [H, 0, 0]));
}
function armour(a, x, z) {
  a.push(bx(0.07, 0.8, 0.07, C.beam, x, 0, z));
  put(
    a,
    own([
      part(
        lathe(
          [
            [0.13, 0.55],
            [0.2, 0.85],
            [0.17, 1.02],
            [0.05, 1.08],
            [0, 1.08],
          ],
          8,
        ),
        '#7f8c96|0',
      ),
      part(new THREE.SphereGeometry(0.12, 7, 5), '#7f8c96|0', [0, 1.2, 0]),
      part(con(0.05, 0.18, 5), '#c23a28|6', [0, 1.38, 0]),
    ]),
    x,
    0,
    z,
  );
}
function lancet(a, x, y, z, w, h, r) {
  put(
    a,
    [part(arch(w + 0.14, h + 0.12, 0.05, 8), SW, [0, 0, -0.03]), slot(part(arch(w, h, 0.07, 8), '#6fb0d8|11', [0, 0.05, -0.02]), 0)],
    x,
    y,
    z,
    r,
  );
}
function rose(a, x, y, z, r) {
  a.push(part(new THREE.TorusGeometry(r, 0.07, 5, 16), SW, [x, y, z]));
  const c = ['#e85a3a|11', '#4f9fe0|11', '#ffc65a|11', '#5fbf70|11'];
  for (let k = 0; k < 8; k++) {
    const g = new THREE.CircleGeometry(r * 0.96, 2, (k * PI) / 4, PI / 4);
    g.userData.own = 2;
    const u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, 0.27, 0.17);
    a.push(slot(part(g, c[k % 4], [x, y, z + 0.01]), 0));
  }
  a.push(part(cyl(r * 0.2, r * 0.2, 0.06, 8), SW, [x, y, z + 0.02], [H, 0, 0]));
}
function cross(a, x, y, z, s) {
  a.push(
    ...own([
      bx(0.06 * s, 0.62 * s, 0.06 * s, '#f0be3c|0', x, y, z),
      bx(0.36 * s, 0.06 * s, 0.06 * s, '#f0be3c|0', x, y + 0.34 * s, z),
      orb(0.09 * s, '#f0be3c|0', x, y + 0.03, z, 1, 7, 5),
    ]),
  );
}
function steeple(a, x, z, e, h, sp, c = LS) {
  a.push(
    bx(e * 2 + 0.2, 0.6, e * 2 + 0.2, SD, x, -0.3, z),
    bx(e * 2, h - 0.9, e * 2, c, x, 0, z),
    bx(e * 2 + 0.14, 0.12, e * 2 + 0.14, SW, x, h * 0.5, z),
    bx(e * 2 + 0.14, 0.12, e * 2 + 0.14, SW, x, h - 0.95, z),
  );
  quoin(a, x, 0.3, z, e * 2, h - 1.3, e * 2);
  for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(e * 0.46, 0.85, e * 0.46, c, x + u * e * 0.77, h - 0.85, z + v * e * 0.77));
  a.push(
    bx(e * 2 + 0.16, 0.14, e * 2 + 0.16, SW, x, h, z),
    slot(
      part(
        lathe(
          [
            [e * 0.52, 0],
            [e * 0.44, 0.1],
            [e * 0.3, 0.45],
            [0, 0.58],
          ],
          10,
        ),
        '#c98f3a|9',
        [x, h - 0.78, z],
      ),
      0,
    ),
    part(
      lathe(
        [
          [e * 1.56, h + 0.12],
          [e * 1.1, h + 0.36],
          [e * 0.45, h + sp * 0.6],
          [0, h + sp],
        ],
        8,
      ),
      RT,
      [x, 0, z],
      [0, PI / 8, 0],
    ),
  );
  cross(a, x, h + sp - 0.08, z, 1);
  for (const [r, s] of [
    [0, 1],
    [H, 1],
    [-H, 1],
  ])
    lancet(a, x + Math.sin(r) * e, h * 0.62 - 0.2, z + Math.cos(r) * e, e * 0.5, 0.7, r);
}
function logs(a, x, z, l, n) {
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n - j; i++)
      a.push(
        part(cyl(0.15, 0.16, l, 8), i % 2 ? LOG : '#7d5a38|12', [x + (i - (n - j - 1) / 2) * 0.32, 0.15 + j * 0.27, z + 0.05 * (i % 2)], [H, 0, 0]),
      );
}
function crag(a, l, c) {
  for (const [x, z, s, h] of l) {
    const g = box(s, h, s * 0.85, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) > 0 ? 0.8 : 1.12;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) + (p.getY(i) > 0 ? 0.16 * Math.sin(p.getX(i) * 9 + x * 5) : 0), p.getZ(i) * k);
    }
    a.push(c ? slot(part(g, c, [x, h / 2 - 0.2, z], [0, x * 0.4, 0]), 0) : RK(g, 0.85, [x, h / 2 - 0.2, z], [0, x * 0.4, 0]));
  }
}
function headframe(a, x, z, h, r, roof) {
  for (const u of [-1, 1]) {
    a.push(
      rod([x + u * 0.95, 0, z - 0.85], [x + u * 0.36, h, z], 0.16, C.beam),
      rod([x + u * 0.95, 0, z + 0.95], [x + u * 0.36, h, z], 0.16, C.beam),
    );
    for (const t of [0.45, 0.75])
      a.push(rod([x + u * (0.95 - 0.59 * t), h * t, z - 0.85 * (1 - t)], [x + u * (0.95 - 0.59 * t), h * t, z + 0.95 * (1 - t)], 0.1, C.beam));
  }
  for (const t of [0.45, 0.75])
    for (const v of [-0.85, 0.95])
      a.push(rod([x - (0.95 - 0.59 * t), h * t, z + v * (1 - t)], [x + (0.95 - 0.59 * t), h * t, z + v * (1 - t)], 0.1, C.beam));
  a.push(bx(1.0, 0.16, 0.6, C.beam, x, h - 0.1, z));
  wheel(a, x, h + r * 0.75, z, r, { sp: 4, t: 0.06 });
  a.push(
    bx(0.1, r * 0.85, 0.1, C.beam, x - 0.2, h, z + 0.18),
    bx(0.1, r * 0.85, 0.1, C.beam, x + 0.2, h, z + 0.18),
    rod([x + r, h + r * 0.7, z], [x + r * 0.4, 0.9, z + 1.0], 0.03, C.rope),
  );
  if (roof) {
    for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(0.1, r * 2.1, 0.1, C.beam, x + u * (r + 0.12), h - 0.1, z + v * 0.4));
    bl(a, { x, y: h + r * 1.9, z, w: r * 2.5, d: 1.0, h: 0.05, rh: 0.6, wall: C.wood, foot: 0, frame: 0, ov: 0.16, oz: 0.06, g: 1.2 });
    a.push(bx(r * 2.5, 0.12, 1.0, C.beam, x, h - 0.14, z));
  }
}
function stallsH(a, l, z, s = 1) {
  for (const [i, x] of l.entries()) {
    a.push(
      slot(bx(0.66 * s, 1.15 * s, 0.05, '#241a14|0', x, 0.06, z), 0),
      bx(0.82 * s, 0.09, 0.09, C.beam, x, 1.2 * s, z),
      bx(0.09, 1.2 * s, 0.09, C.beam, x - 0.38 * s, 0, z),
      bx(0.09, 1.2 * s, 0.09, C.beam, x + 0.38 * s, 0, z),
      slot(bx(0.66 * s, 0.55 * s, 0.09, '#2f6f5a|1', x, 0.06, z + 0.02), 0),
    );
    if (i % 2 === 0) {
      const c = ['#7a4a2a|0', '#d9d2c4|0'][(i >> 1) % 2];
      a.push(
        slot(part(new THREE.SphereGeometry(0.13 * s, 7, 5), c, [x, 0.92 * s, z + 0.12], [0.5, 0, 0], [0.8, 1.0, 1.9]), 0),
        slot(part(box(0.05, 0.26 * s, 0.16 * s), '#2e1f18|0', [x, 1.05 * s, z], [0.3, 0, 0]), 0),
      );
    }
  }
}
function railing(a, x0, z0, x1, z1) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    n = Math.max(1, Math.round(L / 1.1));
  for (let i = 0; i <= n; i++) a.push(bx(0.09, 0.62, 0.09, C.beam, x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n));
  for (const y of [0.28, 0.52]) a.push(rod([x0, y, z0], [x1, y, z1], 0.06, CUT));
}
function trough(a, x, z) {
  a.push(bx(1.1, 0.26, 0.42, C.wood, x, 0.05, z), slot(bx(0.98, 0.04, 0.3, '#69a9b8|0', x, 0.28, z), 0));
}
function oven(a, x, z, r, h) {
  a.push(
    part(
      lathe(
        [
          [r * 1.12, -0.1],
          [r * 1.1, 0.4],
          [r * 0.98, 0.44],
        ],
        14,
      ),
      SD,
      [x, 0, z],
    ),
    slot(
      part(
        lathe(
          [
            [r * 0.98, 0.42],
            [r * 0.95, 0.75],
            [r * 0.7, 1.15],
            [r * 0.3, 1.38],
            [0, 1.42],
          ],
          14,
        ),
        '#c06a3a|4',
        [x, 0, z],
      ),
      0,
    ),
    slot(part(arch(r * 0.8, 0.5, 0.06, 8), '#ff9a3a|11', [x, 0.44, z + r * 0.95]), 0),
  );
  chimney(a, x + 0.1, z - r * 0.55, 0.9, h, 0.32, C.brick);
}
function breads(a, x, z, w) {
  a.push(bx(w, 0.42, 0.42, C.wood, x, 0, z), bx(w + 0.1, 0.07, 0.52, CUT, x, 0.42, z));
  const n = Math.round(w / 0.23);
  for (let i = 0; i < n; i++)
    a.push(
      slot(
        part(
          new THREE.SphereGeometry(0.13, 7, 5),
          ['#c98436|0', '#e2a850|0', '#b0702c|0'][i % 3],
          [x - w / 2 + ((i + 0.5) * w) / n, 0.56, z],
          [0, i, 0],
          [0.85, 0.75, 1.3],
        ),
        0,
      ),
    );
}
function pretzel(a, x, y, z, s) {
  a.push(rod([x, y + 0.42 * s, z - 0.35], [x, y + 0.42 * s, z + 0.4], 0.07, C.beam));
  const l = [];
  for (const u of [-0.13, 0.13]) l.push(part(new THREE.TorusGeometry(0.16, 0.06, 6, 12), '#d08a34|0', [u, 0.12, 0]));
  l.push(part(new THREE.TorusGeometry(0.23, 0.06, 6, 10, PI), '#d08a34|0', [0, 0.04, 0], [PI, 0, 0]));
  put(a, own(l), x, y, z + 0.3, 0, s);
}
function ham(a, x, y, z, s) {
  put(
    a,
    own([
      part(
        lathe(
          [
            [0, -0.36],
            [0.16, -0.3],
            [0.24, -0.08],
            [0.17, 0.14],
            [0.07, 0.3],
            [0, 0.3],
          ],
          9,
          { oval: 0.65 },
        ),
        MEAT,
      ),
      part(
        lathe(
          [
            [0, -0.37],
            [0.13, -0.35],
            [0.19, -0.27],
            [0, -0.26],
          ],
          9,
          { oval: 0.67 },
        ),
        FAT,
      ),
      part(cyl(0.035, 0.035, 0.24, 5), FAT, [0, 0.38, 0]),
      part(new THREE.SphereGeometry(0.07, 6, 4), FAT, [0, 0.5, 0]),
    ]),
    x,
    y,
    z,
    0,
    s,
  );
}
function smokerack(a, x, z, w) {
  for (const u of [-w / 2, w / 2])
    a.push(rod([x + u, 0, z - 0.2], [x + u * 0.94, 1.35, z], 0.08, C.beam), rod([x + u, 0, z + 0.2], [x + u * 0.94, 1.35, z], 0.08, C.beam));
  a.push(rod([x - w / 2 - 0.05, 1.32, z], [x + w / 2 + 0.05, 1.32, z], 0.07, C.beam));
  const n = Math.round(w / 0.27);
  for (let i = 0; i < n; i++) ham(a, x - w / 2 + ((i + 0.5) * w) / n, 0.95, z, 0.7);
}
function fishG(l, c) {
  return slot(
    part(
      lathe(
        [
          [0, -l * 0.5],
          [l * 0.15, -l * 0.2],
          [l * 0.17, 0],
          [l * 0.06, l * 0.3],
          [l * 0.17, l * 0.5],
          [0, l * 0.45],
        ],
        6,
        { oval: 0.5 },
      ),
      c,
    ),
    0,
  );
}
function hangrack(a, x, z, w) {
  for (const u of [-w / 2, w / 2])
    a.push(rod([x + u, 0, z - 0.28], [x + u * 0.96, 1.45, z], 0.08, C.beam), rod([x + u, 0, z + 0.28], [x + u * 0.96, 1.45, z], 0.08, C.beam));
  const n = Math.round(w / 0.24);
  for (const [y, v] of [[1.42, 0]]) {
    a.push(rod([x - w / 2, y, z + v], [x + w / 2, y, z + v], 0.06, C.beam));
    for (let i = 0; i < n; i++) {
      const u = x - w / 2 + ((i + 0.5) * w) / n;
      if (i % 3 === 1) ham(a, u, y - 0.42, z + v, 0.62);
      else
        a.push(
          fishG(0.55, i % 2 ? '#c88f45|9' : '#94602c|9')
            .rotateZ(PI)
            .translate(u, y - 0.32, z + v),
        );
    }
  }
}
function vent(a, x, y, z, side) {
  bl(a, {
    x,
    y,
    z,
    w: side ? 0.95 : 0.5,
    d: side ? 0.5 : 0.95,
    h: 0.36,
    rh: 0.32,
    side,
    wall: '#4c3626|1',
    foot: 0,
    frame: 0,
    ov: 0.14,
    oz: 0.1,
    sag: 0,
  });
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++)
      a.push(
        slot(
          part(side ? box(0.8, 0.05, 0.03) : box(0.03, 0.05, 0.8), '#14100d|0', [
            x + (side ? 0 : s * 0.26),
            y + 0.12 + i * 0.12,
            z + (side ? s * 0.26 : 0),
          ]),
          0,
        ),
      );
}
function smokedoor(a, x, z) {
  a.push(
    bx(0.62, 1.12, 0.08, C.beam, x, 0.02, z),
    bx(0.48, 1.0, 0.1, SH, x, 0.04, z + 0.01),
    slot(bx(0.66, 0.11, 0.06, '#ff8a2a|11', x, 1.3, z), 0),
    slot(bx(0.66, 0.08, 0.06, '#ff8a2a|11', x, 1.52, z), 0),
  );
  for (const y of [0.3, 0.8]) a.push(bx(0.44, 0.05, 0.12, IR, x, y, z + 0.02));
}
function lodge(a, x, z, w, d, n, y = 0) {
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1])
      a.push(
        part(cyl(0.1, 0.1, w + 0.25, 7), LOG, [x, y + 0.1 + i * 0.18, z + (s * d) / 2], [0, 0, H]),
        part(cyl(0.1, 0.1, d + 0.25, 7), LOG, [x + (s * w) / 2, y + 0.19 + i * 0.18, z], [H, 0, 0]),
      );
  a.push(bx(w - 0.05, n * 0.18, d - 0.05, '#4c3626|1', x, y, z));
}
function antler(a, x, y, z, s) {
  const c = '#f0e2bd|0',
    l = [part(new THREE.SphereGeometry(0.13, 7, 6), '#cdb48c|0', [0, 0, 0], [0, 0, 0], [0.8, 1.2, 0.8])];
  for (const k of [-1, 1]) {
    const P = [
      [0.05, 0.08],
      [0.3, 0.24],
      [0.44, 0.54],
      [0.36, 0.84],
    ];
    for (let i = 0; i < 3; i++) l.push(rod([k * P[i][0], P[i][1], 0], [k * P[i + 1][0], P[i + 1][1], 0.02], 0.075, c, 5));
    l.push(rod([k * 0.3, 0.24, 0], [k * 0.2, 0.54, 0.08], 0.06, c, 5), rod([k * 0.44, 0.54, 0.02], [k * 0.66, 0.7, 0.08], 0.06, c, 5));
  }
  put(a, own(l), x, y, z, 0, s);
}
function hide(a, x, z, s) {
  for (const u of [-0.5, 0.5]) a.push(rod([x + u * s, 0, z], [x + u * s, 1.32 * s, z - 0.22], 0.07, C.beam));
  a.push(rod([x - 0.56 * s, 1.26 * s, z - 0.2], [x + 0.56 * s, 1.26 * s, z - 0.2], 0.06, C.beam));
  const g = new THREE.Shape(
    [
      [-0.3, -0.42],
      [-0.42, -0.5],
      [-0.36, -0.2],
      [-0.3, 0.18],
      [-0.44, 0.44],
      [-0.18, 0.4],
      [0, 0.52],
      [0.18, 0.4],
      [0.44, 0.44],
      [0.3, 0.18],
      [0.36, -0.2],
      [0.42, -0.5],
      [0.3, -0.42],
      [0, -0.5],
    ].map((p) => new THREE.Vector2(p[0] * s, p[1] * s)),
  );
  a.push(
    slot(
      part(
        new THREE.ExtrudeGeometry(g, { depth: 0.03, bevelEnabled: false }),
        x > 1 ? '#c08a55|6' : '#8d8274|6',
        [x, 0.72 * s, z - 0.12],
        [-0.17, 0, 0],
      ),
      0,
    ),
  );
}
function rackdeer(a, x, z) {
  for (const u of [-0.42, 0.42]) for (const s of [-1, 1]) a.push(rod([x + u, 0, z + s * 0.28], [x + u, 1.3, z], 0.07, C.beam));
  a.push(rod([x - 0.52, 1.26, z], [x + 0.46, 1.26, z], 0.07, C.beam));
  put(
    a,
    own([
      part(
        lathe(
          [
            [0, -0.4],
            [0.12, -0.35],
            [0.17, -0.12],
            [0.15, 0.15],
            [0.16, 0.3],
            [0, 0.38],
          ],
          8,
        ),
        '#9a6238|0',
        [0, 0, 0],
        [0, 0, H],
      ),
      part(new THREE.SphereGeometry(0.1, 7, 5), '#9a6238|0', [0.46, -0.14, 0], [0, 0, 0], [1.3, 0.8, 0.8]),
    ]),
    x - 0.06,
    0.88,
    z,
  );
}
function deck(a) {
  a.push(bx(3.6, 0.14, 3.6, CUT, 0, 0.06, 0.05));
  for (let i = 0; i < 7; i++) a.push(bx(0.26, 0.07, 0.95, i % 2 ? C.wood : CUT, -0.9 + i * 0.3, 0.2, 1.75));
  for (const x of [-1.6, 0, 1.6]) for (const z of [-1.5, 1.6]) a.push(cy(0.09, 0.1, 0.75, 7, LOG, x, -0.45, z));
}
function fishrack(a, x, z, w) {
  for (const u of [-w / 2, w / 2]) a.push(rod([x + u, 0.1, z], [x + u, 1.7, z - 0.05], 0.08, C.beam));
  a.push(rod([x - w / 2 - 0.08, 1.65, z - 0.05], [x + w / 2 + 0.08, 1.65, z - 0.05], 0.07, C.beam));
  const n = Math.round(w / 0.2);
  for (let i = 0; i < n; i++)
    a.push(
      fishG(0.55, i % 2 ? FISH : '#d5e2e6|9')
        .rotateZ(PI)
        .translate(x - w / 2 + ((i + 0.5) * w) / n, 1.34, z - 0.02),
    );
}
function bigfish(a, x, y, z, s) {
  a.push(rod([x, y + 0.1, z - 0.4], [x, y + 0.1, z + 0.15], 0.07, C.beam));
  put(a, [fishG(1.0, '#dfe9ea|9').rotateZ(-H)], x, y, z + 0.18, 0, s);
}
function doorBlue(a, x, z) {
  a.push(
    part(arch(0.68, 1.12, 0.08, 10), LS, [x, 0, z - 0.03]),
    slot(part(arch(0.48, 0.98, 0.1, 10), '#4f86a0|1', [x, 0.02, z - 0.02]), 0),
    bx(0.8, 0.1, 0.3, SD, x, -0.02, z + 0.15),
  );
}
function cheeses(a, x, z, w, rows) {
  for (const u of [-w / 2, w / 2]) post(a, x + u, z + 0.25, 0.55 + rows * 0.46, 0.08);
  a.push(part(box(w + 0.35, 0.09, 0.95), RT, [x, 0.72 + rows * 0.46, z - 0.02], [0.38, 0, 0]));
  const n = Math.round(w / 0.42);
  for (let j = 0; j < rows; j++) {
    const y = 0.26 + j * 0.46;
    a.push(bx(w, 0.06, 0.54, CUT, x, y, z));
    for (let i = 0; i < n; i++)
      a.push(
        slot(
          part(cyl(0.19, 0.19, 0.2, 10), ['#e8b53c|0', '#f0c85a|0', '#d99a34|0'][(i + j) % 3], [x - w / 2 + ((i + 0.5) * w) / n, y + 0.16, z + 0.03]),
          0,
        ),
      );
  }
}
function wheelsign(a, x, y, z, r) {
  a.push(
    slot(part(cyl(r, r, 0.24, 16), CHEESE, [x, y, z], [H, 0, 0]), 0),
    slot(part(cyl(r * 1.04, r * 1.04, 0.07, 16), '#c8862a|0', [x, y, z], [H, 0, 0]), 0),
  );
}
function bigcheese(a, x, y, z, r) {
  wheelsign(a, x, y, z, r);
}
function churns(a, l) {
  for (const [x, z, s] of l)
    a.push(
      slot(
        part(
          lathe(
            [
              [0, 0],
              [0.17 * s, 0],
              [0.19 * s, 0.08],
              [0.17 * s, 0.42 * s],
              [0.09 * s, 0.54 * s],
              [0.11 * s, 0.64 * s],
              [0, 0.65 * s],
            ],
            9,
          ),
          '#c3ccd0|9',
          [x, 0, z],
        ),
        0,
      ),
    );
}
function pan(a, x, z, s) {
  a.push(
    part(
      lathe(
        [
          [s * 1.05, -0.1],
          [s * 1.08, 0.16],
          [s * 0.98, 0.32],
        ],
        12,
      ),
      SD,
      [x, 0, z],
    ),
    slot(
      part(
        lathe(
          [
            [s * 0.7, 0.28],
            [s, 0.55],
            [s * 1.02, 0.9],
            [s * 0.76, 1.25],
            [s * 0.33, 1.46],
            [s * 0.2, 1.9],
            [0, 1.92],
          ],
          14,
        ),
        COPPER,
        [x, 0, z],
      ),
      0,
    ),
    slot(part(cyl(s * 1.05, s * 1.05, 0.06, 14), '#7a3f1e|9', [x, 0.9, z]), 0),
    slot(bx(0.34, 0.15, 0.05, '#ff9a3a|11', x, 0.06, z + s * 1.04), 0),
  );
}

// ---- what a building of level 2 or 3 shows. Rows go through at(shape,x,y,z,turn,sx,sy,sz,{roof, top}) as in city.js; returns 1 if it was one of ours
const R = (roof, o) => ({ roof, ...o }),
  LOW = { top: 0.6 };
const ring = (q, at, k, gap = 0.9) => {
  const w = q.w / 2 - 0.1,
    d = q.d / 2 - 0.1;
  for (let i = 0; i < Math.round(q.w); i++) {
    const x = -w + 0.5 + (i * (2 * w - 1)) / (q.w - 1);
    at(k, x, 0, -d, 0, 1.02, 1, 1, LOW);
    if (Math.abs(x) > gap) at(k, x, 0, d, 0, 1.02, 1, 1, LOW);
  }
  for (let i = 0; i < Math.round(q.d); i++) {
    const z = -d + 0.5 + (i * (2 * d - 1)) / (q.d - 1);
    at(k, -w, 0, z, H, 1.02, 1, 1, LOW);
    at(k, w, 0, z, H, 1.02, 1, 1, LOW);
  }
  if (k === 'c_swall') for (const s of [-1, 1]) at('c_gpost', s * (gap + 0.05), 0, d, 0, 1, 1, 1, LOW);
  return [w, d];
};
const T = {
  farm: (q, at, h, s, lv, p) => {
    const [w, d] = ring(q, at, lv > 2 ? 'c_swall' : 'p_fence'),
      o = R(CLAY, { top: 3.4 });
    if (lv < 3) {
      at('c_farm2', -w + 1.5, 0, -d + 1.05, 0, 1, 1, 1, o);
      at('p_hay', -w + 3.45, 0, -d + 0.8, 0, 1.05, 1.05, 1.05);
      at('p_hay', w - 0.8, 0, -d + 0.8, 1, 0.9, 0.9, 0.9);
      at('p_cart', -w + 3.3, 0, -d + 1.9, 1.9);
      at('p_scare', (s(4) - 0.5) * 2 + 1, 0, 0.6, s(6) * 6);
      return 1;
    }
    if (p === 'loft') {
      at('c_farm3b', -w + 1.95, 0, -d + 1.15, 0, 1, 1, 1, R(MOSS, { top: 4.6 }));
      for (const [x, z] of [
        [-w + 4.35, -d + 0.75],
        [-w + 4.35, -d + 2.0],
      ])
        at('p_hay', x, 0, z, x, 1.05, 1.05, 1.05);
      at('c_wagon', -w + 1.0, 0, -d + 3.4, 0.35);
      at('p_scare', 1.2, 0, 0.9, s(6) * 6);
    } else {
      at('c_farm3a', -w + 2.15, 0, -d + 1.1, 0, 1, 1, 1, R(CLAY, { top: 4.6 }));
      at('c_plough', 0.6, 0, 0.35, 1.35, 1.1, 1.1, 1.1);
      for (let i = 0; i < 3; i++) at('p_hay', -w + 0.8 + i * 1.25, 0, d - 0.85, i, 1, 1.05, 1);
      at('c_wagon', w - 1.0, 0, d - 1.5, -0.4);
    }
    // the second yard, with its own fence and beasts' trough
    for (let i = 0; i < 2; i++) {
      at('p_fence', w - 2.0 + i * 1.0, 0, -d + 1.85, 0, 1, 1, 1, LOW);
      at('p_fence', w - 2.5, 0, -d + 0.5 + i * 0.95, H, 1, 1, 1, LOW);
    }
    at('c_trough', w - 0.9, 0, -d + 0.6, 0.1, 1, 1, 1, LOW);
    at(p === 'loft' ? 'p_crate' : 'p_hay', w - 1.9, 0, -d + 0.75, 0.4, 0.8, 0.8, 0.8);
    return 1;
  },
  barracks: (q, at, h, s, lv, p) => {
    if (lv < 3) {
      at('c_barracks2', 0, 0, 0, 0, 1, 1, 1, R(MOSS));
      h.flag(2.9, 1.55, 0.0, 1.5, 0.95);
      h.smoke.push([-1.7, 3.5, -0.75, 0.35]);
    } else if (p === 'guard') {
      at('c_barracks3b', 0, 0, 0, 0, 1, 1, 1, R(PLUM));
      h.flag(5.6, 1.55, -0.15, 1.3, 1.1);
      h.smoke.push([-1.75, 3.85, -0.75, 0.35]);
      h.lamp(-0.8, 1.2, 0.9, 0.7);
    } else {
      at('c_barracks3a', 0, 0, 0, 0, 1, 1, 1, R(SLATE));
      h.flag(3.0, 0, -0.75, 1.6, 1.1);
      h.lamp(0, 1.3, 0.1, 0.7);
    }
    return 1;
  },
  market: (q, at, h, s, lv, p) => {
    if (lv < 3) at('c_market2', 0, 0, 0, 0, 1, 1, 1, R(CLAY));
    else if (p === 'fair') {
      at('c_market3b', 0, 0, 0, 0, 1, 1, 1, R(CLAY));
      h.lamp(0, 1.4, 0.6, 0.9);
    } else {
      at('c_market3a', 0, 0, 0, 0, 1, 1, 1, R(GREEN));
      h.lamp(-0.7, 1.2, 0.2, 0.7);
      h.lamp(0.7, 1.2, 0.2, 0.7);
    }
    return 1;
  },
  mill: (q, at, h, s, lv, p) => {
    if (lv < 3) {
      at('c_mill2', 0, 0, 0, 0, 1, 1, 1, R(CLAY));
      h.sails.push([0, 4.18, 1.36]);
    } else if (p === 'fine') {
      at('c_mill3b', 0, 0, 0, 0, 1, 1, 1, R(GREEN));
      h.sails.push([0, 5.05, 1.38]);
    } else {
      at('c_mill3a', 0, 0, 0, 0, 1, 1, 1, R(PLUM));
      h.sails.push([-0.72, 2.88, 1.08, , 0.86], [0.72, 4.48, 0.45, , 0.86]);
    }
    return 1;
  },
  tavern: (q, at, h, s, lv, p) => {
    if (lv < 3) {
      at('c_tavern2', 0, 0, 0, 0, 1, 1, 1, R(s(3) < 0.5 ? PLUM : CLAY));
      h.smoke.push([-1.9, 4.6, -1.05, 0.5]);
      h.lamp(-1.05, 1.1, 0.9, 0.9);
      h.lamp(1.2, 1.0, 1.1, 0.7);
    } else if (p === 'music') {
      at('c_tavern3b', 0, 0, 0, 0, 1, 1, 1, R(PLUM));
      h.smoke.push([-2.0, 4.85, -1.25, 0.4]);
      h.lamp(1.45, 1.5, -0.2, 1.1);
      h.lamp(-1.2, 1.1, 0.8, 0.8);
    } else {
      at('c_tavern3a', 0, 0, 0, 0, 1, 1, 1, R(SLATE));
      for (const x of [-1.55, 1.55]) h.smoke.push([x, 5.1, -1.0, 0.5]);
      h.lamp(-1.6, 0.9, 1.0, 0.9);
      h.lamp(1.6, 0.9, 1.0, 0.9);
    }
    return 1;
  },
  smithy: (q, at, h, s, lv, p) => {
    const k = lv < 3 ? 'c_smithy2' : p === 'tools' ? 'c_smithy3b' : 'c_smithy3a';
    at(k, 0, 0, 0, 0, 1, 1, 1, R(lv < 3 ? MOSS : p === 'tools' ? GREEN : SLATE));
    for (const x of lv < 3 ? [1.1] : p === 'tools' ? [1.25] : [0.65, 1.45]) h.smoke.push([x, lv > 2 && p !== 'tools' ? 4.15 : 3.7, -0.82, 0.75]);
    h.lamp(1.1, 0.95, -0.1, 1.6);
    h.lamp(1.1, 0.9, 1.0, 0.8);
    return 1;
  },
  granary: (q, at, h, s, lv, p) => {
    at(lv < 3 ? 'c_granary2' : p === 'cellar' ? 'c_granary3b' : 'c_granary3a', 0, 0, 0, 0, 1, 1, 1, R(lv < 3 ? PLUM : p === 'cellar' ? SLATE : CLAY));
    return 1;
  },
  chapel: (q, at, h, s, lv, p) => {
    at(lv < 3 ? 'c_chapel2' : p === 'hospice' ? 'c_chapel3b' : 'c_chapel3a', 0, 0, 0, 0, 1, 1, 1, R(lv < 3 ? SLATE : p === 'hospice' ? CLAY : GREEN));
    h.lamp(lv < 3 ? 0.4 : p === 'hospice' ? -1.05 : 0, 1.4, 2.2, 0.7);
    if (p === 'hospice') h.lamp(0.6, 0.8, 0.4, 0.6);
    return 1;
  },
  woodcutter: (q, at, h, s, lv) => {
    at('c_wood' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : MOSS));
    return 1;
  },
  quarry: (q, at, h, s, lv) => {
    at('c_quarry' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : CLAY));
    return 1;
  },
  mine: (q, at, h, s, lv) => {
    at('c_mine' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : CLAY));
    h.lamp(-0.6, 1.15, 1.2, 0.6);
    if (lv > 2) {
      h.smoke.push([-1.4, 2.5, 0.4, 0.6]);
      h.lamp(-1.4, 0.5, 1.2, 0.9);
    }
    return 1;
  },
  storehouse: (q, at, h, s, lv) => {
    at('c_store' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : MOSS));
    return 1;
  },
  stable: (q, at, h, s, lv) => {
    at('c_stable' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : CLAY));
    return 1;
  },
  yard: (q, at, h, s, lv) => {
    at('c_yard' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : MOSS));
    return 1;
  },
  bakery: (q, at, h, s, lv) => {
    at('c_bakery' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? PLUM : CLAY));
    if (lv < 3) h.smoke.push([1.35, 3.45, -0.68, 0.6, 1]);
    else {
      h.smoke.push([1.38, 4.25, -1.07, 0.6, 1]);
      h.smoke.push([1.42, 3.75, 0.13, 0.5, 1]);
    }
    h.lamp(1.25, 0.7, 1.0, 1.1);
    return 1;
  },
  butcher: (q, at, h, s, lv) => {
    at('c_butcher' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : s(3) < 0.5 ? PLUM : CLAY));
    h.smoke.push([lv > 2 ? -1.35 : -1.45, lv > 2 ? 4.1 : 3.5, -1.0, 0.3]);
    h.lamp(1.4, 1.0, 0.9, 0.7);
    return 1;
  },
  smokehouse: (q, at, h, s, lv) => {
    at('c_smoke' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? GREEN : CLAY));
    for (const [x, y, z] of lv < 3
      ? [
          [-1.0, 3.95, -0.4],
          [0.75, 3.6, -0.55],
        ]
      : [
          [-1.1, 4.3, -0.45],
          [0.6, 4.9, -0.7],
        ])
      h.smoke.push([x, y, z, 0.7, 1]);
    h.lamp(-1.0, 1.2, 1.0, 0.8);
    return 1;
  },
  hunter: (q, at, h, s, lv) => {
    at('c_hunter' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? MOSS : CLAY));
    h.smoke.push(lv > 2 ? [0.85, 4.15, -0.85, 0.3] : [-1.4, 3.4, -0.85, 0.28]);
    h.lamp(lv > 2 ? -1.4 : 0.2, 1.4, 1.5, 0.7);
    return 1;
  },
  fisher: (q, at, h, s, lv) => {
    const k = h.turn || 0,
      C1 = [1, 0, -1, 0][k],
      S1 = [0, 1, 0, -1][k],
      P = (x, z) => [C1 * x + S1 * z, -S1 * x + C1 * z],
      [a, b1] = P(0, -0.15);
    at('c_fisher' + lv, a, 0, b1, k * H, 1, 1, 1, R(lv > 2 ? SLATE : CLAY));
    for (const [x, z, r] of lv > 2
      ? [
          [1.2, 1.5, 0.9],
          [-1.2, 1.55, -1.2],
        ]
      : [[1.15, 1.45, 0.9]]) {
      const [e, g] = P(x, z);
      at('c_boat', e, 0.02, g, r + k * H, lv > 2 ? 0.9 : 1, 1, lv > 2 ? 0.9 : 1);
    }
    const [l, m] = P(-1.4, 1.2);
    h.lamp(l, 1.4, m, 0.7);
    if (lv > 2) {
      const [e, g] = P(1.35, -0.5);
      h.lamp(e, 2.9, g, 1.4);
    }
    return 1;
  },
  dairy: (q, at, h, s, lv) => {
    at('c_dairy' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : MOSS));
    h.smoke.push(lv > 2 ? [1.35, 3.9, -0.95, 0.25] : [0.55, 3.15, -0.95, 0.22]);
    h.lamp(-1.05, 1.2, 1.2, 0.6);
    return 1;
  },
  brewery: (q, at, h, s, lv) => {
    at('c_brewery' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : MOSS));
    h.smoke.push(lv > 2 ? [-1.5, 5.05, -1.0, 0.7, 1] : [-0.2, 4.25, -1.05, 0.65, 1]);
    h.smoke.push([1.4, 2.0, 0.4, 0.4, 1]);
    h.lamp(1.3, 0.4, 1.35, 0.9);
    return 1;
  },
  pasture: (q, at, h, s, lv) => {
    const [w, d] = ring(q, at, lv > 2 ? 'c_swall' : 'p_fence');
    at('c_byre' + lv, -w + (lv > 2 ? 2.4 : 1.6), 0, -d + 0.95, 0, 1, 1, 1, R(lv > 2 ? SLATE : CLAY, { top: lv > 2 ? 3.8 : 3 }));
    at('c_trough', w - 1.1, 0, -d + 0.7, 0.1, 1, 1, 1, LOW);
    at('p_hay', w - 0.8, 0, d - 0.9, 0, 1, 1, 1);
    at('p_hay', w - 2.0, 0, d - 0.75, 1, lv > 2 ? 1 : 0.8, 1, lv > 2 ? 1 : 0.8);
    if (lv > 2) {
      at('c_pond', -w + 1.4, 0, d - 1.0, 0.15, 1, 1, 1, LOW);
      at('c_wagon', w - 0.95, 0, -0.5, 0.2);
    }
    return 1;
  },
  orchard: (q, at, h, s, lv, p, o) => {
    const [w, d] = ring(q, at, lv > 2 ? 'c_swall' : 'p_fence');
    let n = 0;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 1.62 + (s(n + 20) - 0.5) * 0.22,
          z = (j - 1) * 1.42 + (s(n + 40) - 0.5) * 0.2,
          m = n++;
        if (m === 0 || m === 8 || (lv > 2 && m === 1)) continue;
        const k = (lv > 2 ? 1.02 : 0.94 + 0.14 * s(m + 60)) * (0.42 + 0.58 * o.age);
        at('c_orch' + o.o, x, 0, z, s(m + 80) * 6.28, k, k * (0.94 + 0.12 * s(m + 9)), k);
      }
    at('c_press' + lv, -w + (lv > 2 ? 1.95 : 1.2), 0, -d + (lv > 2 ? 0.95 : 0.85), 0, 1, 1, 1, R(CLAY, { top: 2.6 }));
    at('c_hives', -w + 0.45, 0, d - 0.55, 0, 1, 1, 1, LOW);
    at('c_ladder', 0.75, 0, 0.55, 0.5);
    at(o.o === 3 && o.age > 0.3 ? 'c_apples' : 'p_crate', -w + 0.55, 0, 0.35, 0.2);
    if (lv > 2) at('p_cart', -w + 1.6, 0, 0.45, 0.5);
    return 1;
  },
  hopfield: (q, at, h, s, lv, p, o) => {
    const w = q.w / 2 - 0.75,
      d = q.d / 2 - 0.75;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 5; i++) {
        if (j < (lv > 2 ? 2 : 1) && i < 2) continue;
        const x = -w + (i * 2 * w) / 4 - 0.1,
          z = -d + (j * 2 * d) / 3;
        at('c_hop' + o.h, x, 0, z, 0, i < 4 ? (2 * w) / 4 / 1.25 : 0.35, 0.98 + 0.12 * s(i * 7 + j), i < 4 ? 1 : 0.9);
      }
    const k = lv > 2 ? 'c_swall' : 'p_fence';
    for (const x of [-w - 0.45, w + 0.45]) for (let j = 0; j < 4; j++) at(k, x, 0, -1.8 + j * 1.2, H, 1.15, 1, 1, LOW);
    if (lv > 2) for (let i = 0; i < 7; i++) at(k, -3 + i, 0, -d - 0.5, 0, 1, 1, 1, LOW);
    at('c_oast' + lv, -w + (lv > 2 ? 1.65 : 0.75), 0, -d + (lv > 2 ? 0.45 : 0.15), 0, 1, 1, 1, R(CLAY, { top: 3.2 }));
    if (o.h === 0) at('p_wood', 0, 0, d + 0.45, 0.1, 1.3);
    else at('p_crate', w - 0.2, 0, d + 0.5, 0.3);
    return 1;
  },
  well: (q, at, h, s, lv) => {
    at('c_well' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? GREEN : CLAY));
    return 1;
  },
  watchtower: (q, at, h, s, lv) => {
    at('c_watch' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : CLAY));
    h.lamp(0.8, 6.6, 1.1, lv > 2 ? 1.8 : 1);
    h.flag(lv > 2 ? 10.2 : 9.15, 0, 0, 1.0, 1);
    return 1;
  },
  bell: (q, at, h, s, lv) => {
    at('c_bell' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? GREEN : CLAY));
    h.sails.push([0, lv > 2 ? 5.25 : 4.5, 0, 'c_belling']);
    return 1;
  },
  hall: (q, at, h, s, lv) => {
    at('c_hall' + lv, 0, 0, 0, 0, 1, 1, 1, R(lv > 2 ? SLATE : CLAY));
    for (const x of [-1, 1]) h.smoke.push([x * (lv > 2 ? 1.5 : 1.55), lv > 2 ? 5.05 : 4.55, lv > 2 ? -2.3 : -1.7, 0.5]);
    h.lamp(-0.95, 1.3, 3.1, 0.9);
    h.lamp(0.95, 1.3, 3.1, 0.7);
    if (lv > 2) for (const x of [-1.82, 1.82]) h.flag(5.6, x, 2.3, 1.1, 1);
    else {
      h.flag(3.95, 0, 2.4, 1.6, 1.1);
      h.cloth(-1.25, 1.9, 2.45, 0.5, 1.1);
      h.cloth(1.25, 1.9, 2.45, 0.5, 1.1);
    }
    return 1;
  },
};
export const levels = (q, at, h, s, grown) => {
  const f = T[q.sub];
  return f ? f(q, at, h, s, Math.min(3, q.level), q.path || '', grown) : 0;
};
// how high it stands, for the cut-away view, the fire and the pointer. Level 1 keeps q.h
const HIGH = {
    scriptorium: [4.6, 8.4, 4.7],
    barracks: [3.5, 3.7, 5.9],
    market: [3.7, 5.7, 4.4],
    mill: [5.4, 5.6, 6.9],
    tavern: [4.5, 4.9, 5.3],
    smithy: [3.7, 4.1, 3.7],
    granary: [3.9, 5.1, 3.6],
    chapel: [6.8, 8.6, 5.6],
    quarry: [3.6, 3.7],
    mine: [4.5, 7],
    stable: [4, 5.1],
    storehouse: [4.2, 4.4],
    smokehouse: [4.2, 4.9],
    fisher: [3.6, 4.7],
    brewery: [4.4, 4.9],
    hunter: [3.6, 4.1],
    bakery: [4, 4.2],
    butcher: [4, 4.1],
    woodcutter: [3.6, 3.7],
    yard: [3.6, 3.9],
    watchtower: [9.4, 10.7],
    well: [3.2, 3.9],
    bell: [6.7, 8.3],
    hall: [5, 7.4],
    farm: [3, 3.9],
    pasture: [2.8, 3.6],
    orchard: [2.6, 2.8],
    hopfield: [3.2, 4],
  },
  SECOND = { copy: 1, guard: 1, fair: 1, fine: 1, music: 1, tools: 1, cellar: 1, hospice: 1 };
export const tall = (q) => {
  if (wonder_kind(q.sub)) return wonder_top(q);
  const l = HIGH[q.sub],
    lv = q.level || 1;
  return !l || lv < 2 ? q.h + 1.6 : l[Math.min(l.length - 1, lv < 3 ? 0 : 1 + (SECOND[q.path] || 0))];
};
