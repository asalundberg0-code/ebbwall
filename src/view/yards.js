// What fills the courtyards of the lords' castles, and the shores: sheds that lean on the inside of the walls, boats, nets, hides, timber, ore. ONLY drawn, like dress.js, which calls this:
// inner(world, place) = the tiles inside a castle's ring, or null when it is open · yards(world, tools of dress.js) puts the things · shores(world, put) boats, jetties and ford stones · YARD_SHAPES
import * as THREE from 'three';
import { G, ST, RK, TI, RF, CL, CL2, X, IR, DK, GL, b, b0, lat, idx } from './kit.js';
import { C } from './models.js';
import { LORD_LOOK } from '../sim/castles.js';
import { FORDS, brook } from '../sim/marches.js';
import { wild } from './wild.js';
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
// ---- shapes. A shed leans with its back (-z) on the wall, its open side looks to +z
const lean = (w, d, hf, hb, over = 0.28) => {
  const L = Math.hypot(d + over * 2, hb - hf),
    t = Math.atan2(hb - hf, d + over),
    a = [RF(box(w + 0.36, 0.12, L + 0.05), 1, [0, (hf + hb) / 2 + 0.1, 0], [t, 0, 0])];
  for (let i = 0; i < 4; i++) a.push(TI(box(0.08, 0.09, L), 0.7, [(i / 3 - 0.5) * (w - 0.1), (hf + hb) / 2, 0], [t, 0, 0]));
  a.push(b(TI, w, 0.12, 0.12, 0.75, 0, hf - 0.08, d / 2 - 0.06));
  return a;
};
const posts = (w, d, hf, n = 3) => {
  const a = [];
  for (let i = 0; i < n; i++) a.push(b(TI, 0.13, hf, 0.13, 0.8, (i / (n - 1) - 0.5) * (w - 0.13), 0, d / 2 - 0.06));
  return a;
};
const horse = (x, z, c, s = 1) => {
  const m = c + '|0';
  return [
    X(ico(0.3, 1), m, [x, 0.66 * s, z], [0, 0, 0], [0.78 * s, 0.8 * s, 1.55 * s]),
    X(box(0.17 * s, 0.46 * s, 0.22 * s), m, [x, 0.98 * s, z + 0.5 * s], [0.55, 0, 0]),
    X(box(0.14 * s, 0.17 * s, 0.36 * s), m, [x, 1.17 * s, z + 0.7 * s], [0.35, 0, 0]),
    ...[-0.12, 0.12].flatMap((u) => [-0.32, 0.32].map((v) => X(box(0.08 * s, 0.5 * s, 0.09 * s), m, [x + u * s, 0.25 * s, z + v * s]))),
    X(box(0.05 * s, 0.4 * s, 0.07 * s), '#2b2019|0', [x, 0.58 * s, z - 0.5 * s], [-0.2, 0, 0]),
  ];
};
const hull = (L, W, D, up = 1) => {
  const s = new THREE.Shape();
  s.moveTo(-L / 2, 0);
  s.quadraticCurveTo(-L * 0.18, W * 0.62, L * 0.1, W * 0.52);
  s.quadraticCurveTo(L * 0.38, W * 0.4, L / 2, 0);
  s.quadraticCurveTo(L * 0.38, -W * 0.4, L * 0.1, -W * 0.52);
  s.quadraticCurveTo(-L * 0.18, -W * 0.62, -L / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 5 });
  g.rotateX(-H);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = (up ? p.getY(i) : D - p.getY(i)) / D;
    p.setXYZ(
      i,
      p.getX(i) * (0.72 + 0.28 * k),
      p.getY(i) + (up ? 0.16 * Math.pow(Math.abs(p.getX(i)) / (L / 2), 2) * k : 0),
      p.getZ(i) * (0.55 + 0.45 * k),
    );
  }
  g.computeVertexNormals();
  return g;
};
Object.assign(G, {
  y_hay: () => {
    const a = [...lean(3.2, 1.7, 1.35, 2.05), ...posts(3.2, 1.7, 1.35)];
    for (let i = 0; i < 3; i++)
      a.push(
        X(
          ico(0.56, 1),
          ['#cfae5c|2', '#c4a250|2', '#d8ba6c|2'][i],
          [(i - 1) * 0.95, 0.38, -0.15 + 0.1 * (i % 2)],
          [0, i, 0],
          [1.0, 1.05 - 0.15 * (i % 2), 0.95],
        ),
      );
    a.push(
      X(box(0.8, 0.36, 0.5), '#d3b264|2', [1.05, 0.18, 0.62], [0, 0.2, 0]),
      TI(cyl(0.025, 0.025, 1.5, 5), 1.2, [-1.35, 0.7, 0.72], [-0.25, 0, 0.1]),
    );
    return a;
  },
  y_stall: () => {
    const a = [...lean(3.4, 1.9, 1.45, 2.1), ...posts(3.4, 1.9, 1.45, 4)];
    for (const x of [-0.55, 0.58]) a.push(b(TI, 0.07, 0.85, 1.5, 0.9, x, 0, 0));
    a.push(
      b(TI, 3.3, 0.1, 0.1, 0.9, 0, 0.72, 0.86),
      b(TI, 3.2, 0.26, 0.34, 0.75, 0, 0.3, -0.62),
      X(box(3.1, 0.12, 0.26), '#cbaa58|2', [0, 0.58, -0.62]),
      ...horse(-1.12, 0.12, '#6b4428', 1),
      ...horse(1.15, 0.1, '#8d7a66', 0.97),
      X(box(0.55, 0.3, 0.45), '#d3b264|2', [0.02, 0.15, 0.3]),
    );
    return a;
  },
  y_home: () => {
    const w = 3.0,
      d = 1.55,
      a = [
        X(box(w, 1.35, d), '#e4d3ac|3', [0, 0.67, 0]),
        b(ST, w + 0.08, 0.3, d + 0.06, 1, 0, -0.06, 0),
        ...lean(w, d, 1.38, 2.0, 0.22),
        X(box(w - 0.05, 0.62, 0.1), '#d9c69c|3', [0, 1.62, -d / 2 + 0.1]),
      ],
      f = d / 2 + 0.02;
    for (const x of [-1.46, -0.48, 0.52, 1.46]) a.push(b(TI, 0.1, 1.34, 0.07, 0.75, x, 0, f - 0.03));
    a.push(
      b(TI, w, 0.09, 0.07, 0.75, 0, 0.7, f - 0.03),
      TI(box(0.5, 0.92, 0.08), 0.62, [0, 0.46, f + 0.01]),
      b0(IR, 0.4, 0.04, 0.04, 0, 0.62, f + 0.06),
    );
    for (const x of [-0.98, 1.0])
      a.push(
        X(box(0.34, 0.34, 0.05), GL, [x, 1.02, f + 0.01]),
        TI(box(0.17, 0.38, 0.05), 0.9, [x - 0.28, 1.02, f + 0.02]),
        TI(box(0.17, 0.38, 0.05), 0.9, [x + 0.28, 1.02, f + 0.02]),
      );
    a.push(ST(box(0.34, 1.5, 0.34), 1, [1.0, 2.05, -0.3]), ST(box(0.42, 0.12, 0.42), 1.1, [1.0, 2.82, -0.3]));
    return a;
  },
  y_forge: () => {
    const a = [...lean(3.0, 1.8, 1.55, 2.15), ...posts(3.0, 1.8, 1.55)];
    a.push(
      b(ST, 1.1, 0.75, 0.8, 0.9, -0.8, 0, -0.4),
      X(box(0.72, 0.1, 0.5), '#ff8a2a|11', [-0.8, 0.79, -0.4]),
      ST(box(0.62, 1.9, 0.42), 0.85, [-0.8, 1.9, -0.62]),
      TI(cyl(0.2, 0.24, 0.42, 8), 0.7, [0.25, 0.21, 0.3]),
      X(box(0.5, 0.14, 0.18), IR, [0.25, 0.5, 0.3]),
      X(con(0.08, 0.26, 5), IR, [0.6, 0.5, 0.3], [0, 0, -H]),
      TI(cyl(0.24, 0.21, 0.42, 10), 0.8, [1.1, 0.21, 0.45]),
      X(cyl(0.2, 0.2, 0.02, 10), '#33566a|0', [1.1, 0.4, 0.45]),
    );
    for (let i = 0; i < 5; i++) a.push(X(box(0.05, 0.9, 0.05), IR, [0.35 + i * 0.2, 0.95, -0.75], [-0.15, 0, 0.06 * (i - 2)]));
    return a;
  },
  y_boat: () => [
    TI(hull(2.9, 1.05, 0.44), 0.95),
    X(hull(2.55, 0.8, 0.02), '#3c2a1c|1', [0, 0.4, 0]),
    ...[-0.55, 0.15, 0.75].map((x) => b(TI, 0.18, 0.05, 0.86 * (1 - Math.abs(x) * 0.25), 1.25, x, 0.4, 0)),
    TI(cyl(0.02, 0.02, 2.0, 5), 1.3, [0.2, 0.5, 0.22], [0, 0, H - 0.05]),
    TI(cyl(0.02, 0.02, 2.0, 5), 1.3, [0.1, 0.5, -0.26], [0, 0.12, H - 0.05]),
  ],
  y_keel: () => [
    TI(hull(2.7, 1.0, 0.46, 0), 0.85, [0, 0.12, 0]),
    b(TI, 2.4, 0.07, 0.07, 0.65, 0, 0.57, 0),
    ...[-0.8, 0.8].map((x) => b(TI, 0.12, 0.2, 1.1, 0.7, x, 0, 0)),
  ],
  y_nets: () => {
    const a = [];
    for (const x of [-1.5, 0, 1.5]) a.push(b(TI, 0.09, 1.75, 0.09, 0.85, x, 0, 0), TI(box(0.06, 1.3, 0.06), 0.8, [x, 0.55, 0.32], [-0.5, 0, 0]));
    a.push(TI(cyl(0.035, 0.035, 3.2, 5), 0.9, [0, 1.68, 0], [0, 0, H]));
    for (let i = 0; i < 8; i++) {
      const x = -1.33 + i * 0.38,
        h = 0.95 + 0.35 * Math.sin(i * 1.7);
      a.push(
        X(
          box(0.4, h, 0.03),
          i % 3 === 1 ? '#8f7d5c|6' : '#a5926c|6',
          [x, 1.66 - h / 2, 0.04 * Math.sin(i * 2)],
          [0.05 * Math.sin(i), 0, 0.05 * Math.cos(i * 2)],
        ),
      );
      a.push(X(ico(0.06), '#c4683a|0', [x, 1.68 - h, 0.05]));
    }
    return a;
  },
  y_fish: () => {
    const a = [];
    for (const x of [-1.0, 1.0]) for (const s of [-1, 1]) a.push(TI(box(0.07, 1.6, 0.07), 0.8, [x, 0.72, s * 0.25], [s * -0.33, 0, 0]));
    for (const y of [0.75, 1.38]) {
      a.push(TI(cyl(0.03, 0.03, 2.3, 5), 1, [0, y, 0], [0, 0, H]));
      for (let i = 0; i < 9; i++)
        a.push(X(ico(0.08), i % 3 ? '#b9b6a4|0' : '#a08d74|0', [-0.88 + i * 0.22, y - 0.17, 0], [0, 0, 0.1], [0.55, 2.0, 0.35]));
    }
    a.push(TI(cyl(0.24, 0.2, 0.4, 10), 0.9, [1.45, 0.2, 0.3]), X(cyl(0.2, 0.2, 0.05, 10), '#9aa7a6|0', [1.45, 0.4, 0.3]));
    return a;
  },
  y_char: () => {
    const a = [
      X(new THREE.SphereGeometry(1, 10, 6, 0, 6.283, 0, H), '#2c241d|8', [0, -0.05, 0], [0, 0, 0], [1.15, 1.0, 1.15]),
      X(cyl(0.16, 0.2, 0.18, 8), '#120e0b|0', [0, 0.93, 0]),
    ];
    for (let i = 0; i < 14; i++) {
      const q = (i / 14) * 6.283;
      a.push(
        TI(cyl(0.07, 0.08, 0.8, 5), 0.55 + 0.25 * hs(i), [Math.sin(q) * 1.12, 0.26, Math.cos(q) * 1.12], [Math.cos(q) * -0.7, 0, Math.sin(q) * 0.7]),
      );
    }
    return a;
  },
  y_hide: () => {
    const a = [];
    [
      [-0.85, '#b98b5a|6'],
      [0.85, '#8e6240|6'],
    ].forEach(([x, c], i) => {
      for (const s of [-1, 1]) a.push(TI(box(0.07, 1.75, 0.07), 0.85, [x + s * 0.62, 0.85, 0], [-0.12, 0, 0]));
      for (const y of [0.18, 1.55]) a.push(TI(box(1.4, 0.06, 0.06), 0.9, [x, y, 0.1 - y * 0.12], [0, 0, 0]));
      a.push(X(box(0.8, 0.95, 0.03), c, [x, 0.86, 0], [-0.12, 0, 0.04]));
      for (const s of [-1, 1])
        for (const y of [0.5, 1.22]) a.push(X(box(0.3, 0.16, 0.03), c, [x + s * 0.42, y, 0.1 - y * 0.12], [-0.12, 0, s * (y > 1 ? 0.6 : -0.6)]));
    });
    return a;
  },
  y_rick: () => {
    const a = [];
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 9 - r; i++)
        a.push(TI(cyl(0.155, 0.16, 1.5, 7), 0.75 + 0.4 * hs(i, r), [(i - (8 - r) / 2) * 0.32, 0.16 + r * 0.28, 0.05 * (hs(r, i) - 0.5)], [H, 0, 0]));
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 9 - r; i++) a.push(X(cyl(0.12, 0.12, 0.02, 7), '#d2ab74|1', [(i - (8 - r) / 2) * 0.32, 0.16 + r * 0.28, 0.765], [H, 0, 0]));
    for (const x of [-1.52, 1.52]) a.push(b(TI, 0.1, 1.25, 0.1, 0.7, x, 0, 0.4), b(TI, 0.1, 1.25, 0.1, 0.7, x, 0, -0.4));
    return a;
  },
  y_ore: () => {
    const a = [X(con(1.05, 0.62, 9), '#5a4a40|10', [0, 0.28, 0])];
    for (let i = 0; i < 20; i++) {
      const q = i * 2.4,
        r = Math.sqrt((i + 0.5) / 20) * 1.0;
      a.push(
        X(
          ico(0.15 + 0.13 * hs(i)),
          i % 4 === 0 ? '#8a4a2c|10' : i % 3 ? '#6f6a68|10' : '#8d857c|10',
          [Math.sin(q) * r, 0.55 * (1 - r) + 0.1, Math.cos(q) * r],
          [i, i * 2, 0],
        ),
      );
    }
    return a;
  },
  y_tent: () => {
    const a = [],
      s = new THREE.Shape(
        [
          [-0.95, 0],
          [0.95, 0],
          [0, 1.45],
        ].map((p) => new THREE.Vector2(...p)),
      );
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.1, bevelEnabled: false });
    g.translate(0, 0, -1.05);
    a.push(X(g, '#d9cba8|6'));
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) a.push(CL(box(0.02, 1.72, 0.26), 1, [k * 0.485, 0.735, -0.7 + i * 0.7], [0, 0, k * 0.585]));
    a.push(X(box(0.55, 0.95, 0.03), '#4a3d2c|0', [0, 0.45, 1.05]), TI(cyl(0.03, 0.03, 2.5, 5), 0.9, [0, 1.47, 0], [H, 0, 0]));
    return a;
  },
  y_jetty: () => {
    const a = [];
    for (let i = 0; i < 15; i++)
      a.push(TI(box(1.25 + 0.1 * hs(i), 0.07, 0.36), 0.8 + 0.35 * hs(i, 2), [0.04 * (hs(i, 3) - 0.5), 0, i * 0.4], [0, 0.03 * (hs(i, 4) - 0.5), 0]));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) a.push(TI(cyl(0.075, 0.085, 1.9, 6), 0.6, [s * 0.6, -0.62, 0.3 + i * 1.75]));
    return a;
  },
  y_ford: () => {
    const a = [];
    for (let i = 0; i < 8; i++)
      a.push(
        RK(
          ico(0.4 + 0.12 * hs(i, 3), 1),
          0.8 + 0.3 * hs(i),
          [(i - 3.5) * 0.86 + 0.2 * (hs(i, 1) - 0.5), -0.1, 0.35 * Math.sin(i * 2.1) - 1.5],
          [i, i * 3, 0],
          [1, 0.42, 0.85],
        ),
      );
    for (const x of [-4.1, 4.1])
      for (const z of [-1.9, 1.9])
        a.push(
          b(TI, 0.15, 2.0, 0.15, 0.85, x, -0.4, z),
          b(TI, 0.21, 0.1, 0.21, 1.1, x, 1.55, z),
          X(box(0.17, 0.34, 0.03), '#e8dcc0|0', [x, 1.22, z + 0.09]),
        );
    return a;
  },
});
export const YARD_SHAPES = [
  'y_hay',
  'y_stall',
  'y_home',
  'y_forge',
  'y_boat',
  'y_keel',
  'y_nets',
  'y_fish',
  'y_char',
  'y_hide',
  'y_rick',
  'y_ore',
  'y_tent',
  'y_jetty',
  'y_ford',
];
// width and depth of what needs a place
const SIZE = {
  y_hay: [3.5, 1.9],
  y_stall: [3.7, 2.1],
  y_home: [3.3, 1.8],
  y_forge: [3.3, 2.0],
  y_rick: [3.2, 1.7],
  y_boat: [3.0, 1.3],
  y_keel: [2.9, 1.3],
  y_nets: [3.4, 1.2],
  y_fish: [3.2, 1.0],
  y_char: [2.6, 2.6],
  y_hide: [3.2, 1.0],
  y_ore: [2.3, 2.3],
  y_tent: [2.1, 2.4],
  p_table: [1.6, 1.4],
  p_butt: [1.2, 1.0],
  p_dummy: [1.2, 1],
  p_rack: [1.3, 1],
  p_cart: [2.2, 1.4],
  p_sacks: [1.2, 0.9],
  p_hay: [1.4, 1.4],
  p_stump: [1.2, 1],
  p_logs: [1.7, 1],
  p_barrel: [0.6, 0.6],
  p_crate: [0.8, 0.8],
  p_trough: [1.4, 0.8],
  p_tub: [1.4, 1],
  p_bench: [1.2, 0.6],
};
// what each lord keeps by his walls, and what stands about in the middle. The words after : say who works there
const KEEP = {
  mere: [
    ['y_home', 'y_nets', 'y_stall', 'y_home', 'y_fish', 'y_hay', 'y_home'],
    ['y_boat', 'y_keel', 'y_nets', 'p_barrel', 'y_fish', 'p_crate', 'p_table:drink', 'p_sacks:load', 'y_boat', 'p_barrel', 'p_tub:tub', 'p_crate'],
  ],
  holt: [
    ['y_rick', 'y_home', 'y_stall', 'y_rick', 'y_hay', 'y_home', 'y_rick'],
    ['y_hide', 'y_char', 'p_butt', 'p_stump:chop', 'y_hide', 'p_butt', 'p_table:drink', 'p_logs', 'p_stump:chop', 'p_hay:hay', 'p_barrel'],
  ],
  tor: [
    ['y_forge', 'y_home', 'y_stall', 'y_ore', 'y_home', 'y_forge'],
    ['y_tent', 'y_ore', 'p_dummy', 'y_tent', 'p_rack', 'p_crate:load', 'y_ore', 'p_sacks:load', 'p_dummy', 'p_barrel', 'p_table:drink', 'y_tent'],
  ],
  fen: [
    ['y_home', 'y_hay', 'y_stall', 'y_fish'],
    ['y_fish', 'p_barrel', 'p_table:drink', 'p_butt', 'p_tub:tub', 'p_sacks:load'],
  ],
  crag: [
    ['y_home', 'y_stall', 'y_forge', 'y_home'],
    ['y_ore', 'p_dummy', 'p_crate:load', 'p_rack', 'p_table:drink', 'p_barrel'],
  ],
  vale: [
    ['y_home', 'y_hay', 'y_home', 'y_stall'],
    ['p_table:drink', 'p_barrel', 'p_hay:hay', 'p_table:drink', 'p_crate:load', 'p_bench'],
  ],
  ember: [
    ['y_forge', 'y_home', 'y_rick', 'y_stall'],
    ['y_tent', 'p_rack', 'p_dummy', 'p_sacks:load', 'p_barrel', 'y_tent', 'p_table:drink'],
  ],
};
// the tiles inside the ring of a castle
export function inner(w, pl) {
  const N = w.N,
    HF = w.HALF,
    wall = new Set(),
    R = (pl.r || 24) + 4,
    at = (x, y) => Math.floor(y + HF) * N + Math.floor(x + HF),
    out = new Set();
  for (const q of w.pieces.values())
    if (q.place === pl.id && (q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate')) for (const t of q.tiles()) wall.add(t);
  if (wall.size < 30) return null;
  const q = [at(pl.p.x, pl.p.y)];
  out.add(q[0]);
  for (let k = 0; k < q.length; k++) {
    const t = q[k],
      i = t % N,
      j = (t / N) | 0;
    if (Math.abs(i - HF - pl.p.x) > R || Math.abs(j - HF - pl.p.y) > R) return null;
    for (const o of [1, -1, N, -N])
      if (!wall.has(t + o) && !out.has(t + o)) {
        out.add(t + o);
        q.push(t + o);
      }
  }
  return out;
}
const lookOf = (pl, w) => {
  const o = w.places.get(pl.owner)?.look || LORD_LOOK[pl.owner],
    l = idx({ ...pl.look, ...(o ? { c1: o.c1, c2: o.c2 } : {}) });
  return [l.stone, l.timber, l.roof, l.c1, l.c2];
};
// T = { no, id, room, put, at, job } of dress.js
export function* yards(w, T) {
  if (!w.places) return;
  for (const pl of w.places.values()) {
    if (pl.kind !== 'castle') continue;
    const kit = KEEP[pl.style || pl.id] || KEEP.vale,
      In = inner(w, pl);
    yield;
    if (!In) continue;
    const st = lookOf(pl, w),
      mine = [...w.pieces.values()].filter((q) => q.place === pl.id && !q.dead),
      k = w.pieces.get(pl.keep),
      seed = pl.p.x * 3 + pl.p.y;
    // the way from the gates to the hall stays free, and the feet of the stairs
    const bar = [],
      lane = (x0, y0, x1, y1, r) => {
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
        for (let i = 0; i <= n; i++)
          for (let a = -r; a <= r; a += 0.5)
            for (let b = -r; b <= r; b += 0.5) {
              const t = T.id(x0 + ((x1 - x0) * i) / n + a, y0 + ((y1 - y0) * i) / n + b);
              if (t >= 0 && !T.no[t]) {
                T.no[t] = 1;
                bar.push(t);
              }
            }
      };
    for (const q of mine) if (q.kind === 'gate') lane(q.p.x, q.p.y, pl.p.x, pl.p.y, 1);
    for (const s of w.stairs())
      if (In.has(T.id(s.p.x, s.p.y))) lane(s.p.x, s.p.y, s.p.x + (pl.p.x - s.p.x) * 0.12, s.p.y + (pl.p.y - s.p.y) * 0.12, 1);
    if (k) {
      const f = k.f();
      lane(k.p.x, k.p.y, k.p.x + f.x * (k.d / 2 + 2.5), k.p.y + f.y * (k.d / 2 + 2.5), 1.5);
    }
    const set = (name, x, y, a, s = 1) => {
      const [n, j] = name.split(':'),
        [W, D] = SIZE[n] || [1, 1];
      if (!In.has(T.id(x, y)) || !T.room(x, y, a, W * s, D * s, 256)) return false;
      const o = { x, y, a };
      T.put(n, x, y, a, s, st);
      if (j) {
        for (const u of j === 'drink' ? [-0.42, 0.36] : [0]) T.job(o, j, u, D / 2 + 0.15, PI);
        if (j === 'drink') T.job(o, j, 0, -D / 2 - 0.12, 0);
      }
      return true;
    };
    // sheds along the walls
    let n = 0;
    const walls = mine.filter((q) => q.kind === 'wall' && q.w > 1.4).sort((a, b) => hs(a.id, seed) - hs(b.id, seed));
    for (let r = 0; r < 2; r++)
      for (const q of walls) {
        yield;
        const f = q.f(),
          s = (pl.p.x - q.p.x) * f.x + (pl.p.y - q.p.y) * f.y > 0 ? 1 : -1,
          nx = f.x * s,
          ny = f.y * s,
          a = Math.atan2(nx, ny),
          e = q.side();
        for (let u = -Math.max(0, q.w / 2 - 2.1); u <= Math.max(0, q.w / 2 - 2); u += 0.5) {
          if (n > 9) break;
          const name = kit[0][n % kit[0].length],
            [, D] = SIZE[name];
          if (r && hs(u, q.id) < 0.4) continue;
          for (const back of [0.15, 0.5, 0.9, 1.4, 2]) {
            const d = q.d / 2 + D / 2 + back;
            if (set(name, q.p.x + e.x * u + nx * d, q.p.y + e.y * u + ny * d, a)) {
              n++;
              T.job({ x: q.p.x + e.x * u + nx * d, y: q.p.y + e.y * u + ny * d, a }, hs(n, seed) < 0.5 ? 'talk' : 'lean', 0.4, D / 2 + 0.5, 0);
              u += SIZE[name][0] + (r ? 1.6 : 0.6 + 2.2 * hs(n, seed));
              break;
            }
          }
        }
      }
    const done = [];
    // and the open yard
    n = 0;
    const L = [...In];
    for (let i = 0; i < 260 && n < kit[1].length * 2; i++) {
      if (i % 20 === 0) yield;
      const t = L[Math.floor(hs(i, seed) * L.length)],
        x = (t % w.N) - w.HALF + 0.5,
        y = ((t / w.N) | 0) - w.HALF + 0.5;
      if (k && Math.hypot(x - k.p.x, y - k.p.y) < Math.max(k.w, k.d) * 0.62) continue;
      if (set(kit[1][n % kit[1].length], x, y, (pl.front || 0) + [0, H, PI, -H][(hs(i, 3) * 4) | 0] + (hs(i, 4) - 0.5) * 0.5)) n++;
    }
    for (let i = 0; i < 9; i++) {
      const t = L[Math.floor(hs(i + 500, seed) * L.length)],
        x = (t % w.N) - w.HALF + 0.5,
        y = ((t / w.N) | 0) - w.HALF + 0.5;
      if (!T.no[t]) T.job({ x, y, a: i }, i % 2 ? 'talk' : 'walk', 0, 0, i * 2);
    }
    // the water castle keeps its boats in the moat
    if ((pl.style || pl.id) === 'mere') {
      const N = w.N,
        g = w.ground;
      let c = 0;
      for (let i = 0; i < 900 && c < 9; i++) {
        const a = hs(i, seed + 3) * 6.283,
          r = 10 + hs(i, seed + 7) * 14,
          x = Math.floor(pl.p.x + Math.sin(a) * r) + 0.5,
          y = Math.floor(pl.p.y + Math.cos(a) * r) + 0.5,
          m = (X, Y) => g[T.id(X, Y)] === 5;
        const al =
          m(x - 1, y) && m(x + 1, y) && m(x - 2, y) && m(x + 2, y) ? H * 0 : m(x, y - 1) && m(x, y + 1) && m(x, y - 2) && m(x, y + 2) ? H : null;
        if (!m(x, y) || al === null || done.some((d) => Math.hypot(d[0] - x, d[1] - y) < 5.5)) continue;
        done.push([x, y]);
        T.put('y_boat', x, y, al + (hs(i, 9) - 0.5) * 0.2, 0.82, st, moatY(w, x, y));
        c++;
      }
    }
    for (const t of bar) T.no[t] = 0;
  }
}
// boats and jetties on the lake, stones and posts at the fords
export function shores(w, put) {
  if (w.earth) return; // these are the lake and the fords of the old valley
  const W = wild(w);
  if (!W) return;
  const wood = [0, 5, 11, 16, 19],
    S = (k, x, y, a, h, s = 1) => put(k, x, y, a, s, wood, h);
  for (const f of FORDS) S('y_ford', brook(f + 0.5), f + 0.5, 0, -0.34);
  // from the middle of the lake outward until the ground comes up
  const rim = (a) => {
    for (let r = 30; r < 60; r += 0.25) {
      const x = -181 + Math.sin(a) * r,
        y = 94 + Math.cos(a) * r * 1.1;
      if (W.h(x, y) > -0.3) return { x, y };
    }
    return null;
  };
  for (const [a, n] of [
    [0.08, 2],
    [-0.3, 1],
    [-2.15, 1],
    [1.75, 1],
    [2.75, 1],
  ]) {
    const p = rim(a);
    if (!p) continue;
    const q = Math.atan2(-181 - p.x, 94 - p.y),
      dx = Math.sin(q),
      dy = Math.cos(q);
    S('y_jetty', p.x - dx * 0.8, p.y - dy * 0.8, q, -0.06);
    for (let i = 0; i < n + 1; i++)
      S(
        'y_boat',
        p.x + dx * (3 + i * 1.6) + dy * (i % 2 ? -1.35 : 1.35),
        p.y + dy * (3 + i * 1.6) - dx * (i % 2 ? -1.35 : 1.35),
        q + H + (hs(a * 9, i) - 0.5) * 0.3,
        -0.62,
      );
    if (n > 1) S('y_nets', p.x - dx * 3.6 + dy * 3, p.y - dy * 3.6 - dx * 3, q, undefined);
    S('y_keel', p.x - dx * 2.6 - dy * 2.6, p.y - dy * 2.6 + dx * 2.6, q + 0.5, undefined);
  }
  for (const [x, y, a] of [
    [-178, 120, 0.7],
    [-168, 96, 2.2],
    [-196, 64, 1.1],
    [-160, 78, 0.2],
  ])
    if (W.h(x, y) < -1.2) S('y_boat', x, y, a, -0.62, 1.1);
}
const moatY = (w, x, y) => w.height({ x, y }) - 0.56;
