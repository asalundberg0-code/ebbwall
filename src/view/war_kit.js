// What the campaign adds to walls and ways: boiling oil over a gate, stakes, the fire ditch, the bell tower. The shapes, and what a piece of these kinds shows.
import * as THREE from 'three';
import { G, ST, TI, RF, X, IR, jr, rn, slot } from './kit.js';
import { rod, lathe, C } from './models.js';
const PI = Math.PI,
  H = PI / 2,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, c, h, n = 8) => new THREE.CylinderGeometry(a, c, h, n),
  con = (r, h, n) => new THREE.ConeGeometry(r, h, n);
const beam = (p, q, r, k = 0.8) => slot(rod(p, q, r, '#ffffff|1', 6), 2, k),
  IRON = '#2b2e31|9',
  OIL = '#1b0f06|9';
Object.assign(G, {
  // the frame on the gate top, its front edge at z = 0: two trestles, a cross bar, a fire pan with coals. The pot hangs in it and tips by itself
  w_oil: () => {
    const a = [];
    for (const s of [-1, 1])
      a.push(
        beam([s * 0.62, -0.05, -0.95], [s * 0.54, 1.12, -0.42], 0.055),
        beam([s * 0.62, -0.05, 0.02], [s * 0.54, 1.12, -0.42], 0.055),
        beam([s * 0.6, 0.34, -0.72], [s * 0.6, 0.34, -0.17], 0.038, 0.7),
      );
    a.push(beam([-0.7, 1.1, -0.42], [0.7, 1.1, -0.42], 0.05, 1));
    a.push(X(cyl(0.3, 0.22, 0.12, 10), IRON, [0, 0.1, -0.42]));
    for (let i = 0; i < 9; i++)
      a.push(X(new THREE.IcosahedronGeometry(0.075, 0), i % 3 ? '#ff7a1e|11' : '#5a1a0a|0', [jr(0.36), 0.18, -0.42 + jr(0.36)]));
    for (const [x, z] of [
      [-0.95, -0.75],
      [0.95, -0.7],
    ])
      a.push(
        X(
          lathe(
            [
              [0.13, 0],
              [0.17, 0.12],
              [0.17, 0.27],
              [0.13, 0.38],
              [0, 0.38],
            ],
            9,
          ),
          C.wood,
          [x, 0, z],
        ),
        X(cyl(0.173, 0.173, 0.03, 9), IR, [x, 0.28, z]),
        X(cyl(0.173, 0.173, 0.03, 9), IR, [x, 0.09, z]),
      );
    return a;
  },
  w_pot: () => [
    X(
      lathe(
        [
          [0, -0.5],
          [0.2, -0.48],
          [0.31, -0.34],
          [0.34, -0.16],
          [0.3, -0.02],
          [0.34, 0.02],
          [0.34, 0.05],
          [0.28, 0.04],
          [0.27, -0.03],
        ],
        14,
      ),
      IRON,
    ),
    X(cyl(0.28, 0.28, 0.02, 14), OIL, [0, -0.03, 0]),
    ...[-1, 1].map((s) => X(box(0.03, 0.2, 0.05), IRON, [s * 0.32, 0.03, 0])),
    X(box(0.18, 0.03, 0.2), IRON, [0, 0.02, 0.4]),
  ],
  // two rows of sharpened trunks that lean towards the enemy (+z), bound to a log
  w_stakes: () => {
    const a = [];
    const st = (x, z, t, l, r, q) => {
      const s = Math.sin(t),
        c = Math.cos(t);
      a.push(
        TI(cyl(r * 0.9, r * 1.05, l, 7), 0.8 + jr(0.25), [x + q * 0.2, l * 0.5 * c - 0.14, z + l * 0.5 * s], [t, 0, -q]),
        X(con(r * 0.92, 0.38, 7), '#e3c48c|1', [x + q * 0.2 + q * l * 0.5, (l + 0.19) * c - 0.14, z + (l + 0.19) * s], [t, 0, -q]),
      );
    };
    for (let i = 0; i < 6; i++) st((i - 2.5) * 0.52 + jr(0.08), 0.05 + jr(0.12), 0.72 + jr(0.12), 1.45 + jr(0.2), 0.1, jr(0.14));
    for (let i = 0; i < 6; i++) st((i - 2.5) * 0.52 + 0.22 + jr(0.08), -0.95 + jr(0.12), 0.6 + jr(0.12), 1.55 + jr(0.2), 0.095, jr(0.16));
    a.push(TI(cyl(0.075, 0.075, 3.1, 7), 0.62, [0, 0.26, 0.34], [0, 0, H]), TI(cyl(0.07, 0.07, 3.1, 7), 0.6, [0, 0.3, -0.58], [0, 0, H]));
    for (const x of [-1.1, 0, 1.1])
      a.push(
        X(new THREE.TorusGeometry(0.1, 0.024, 4, 8), C.rope, [x, 0.27, 0.34], [0, H, 0]),
        X(new THREE.TorusGeometry(0.1, 0.024, 4, 8), C.rope, [x + 0.2, 0.31, -0.58], [0, H, 0]),
      );
    for (let i = 0; i < 12; i++)
      a.push(
        X(
          new THREE.IcosahedronGeometry(0.17, 1),
          '#6b5136|8',
          [((i % 6) - 2.5) * 0.52 + (i > 5 ? 0.22 : 0), -0.03, i > 5 ? -0.95 : 0.05],
          [0, i, 0],
          [1.2, 0.55, 1],
        ),
      );
    return a;
  },
  // a long shallow trench with earth thrown up on both sides, filled with brushwood and pitch
  w_ditch: () => {
    const a = trench();
    a.push(shy(X(box(5.7, 0.02, 0.92), '#1a120b|8', [0, 0.03, 0])));
    for (let i = 0; i < 54; i++) {
      const g = X(
        cyl(0.018 + rn() * 0.016, 0.024, 0.62 + rn() * 0.6, 4),
        ['#7a5a36|1', '#5b4128|1', '#93713f|2', '#a78a4a|2'][i % 4],
        [jr(5.4), 0.1 + rn() * 0.11, jr(0.52)],
        [H, rn() * 3.1, jr(0.35)],
      );
      a.push(i % 3 ? shy(g) : g);
    }
    for (let i = 0; i < 9; i++)
      a.push(X(new THREE.IcosahedronGeometry(0.13, 0), '#0d0a08|9', [jr(5.2), 0.13, jr(0.4)], [rn(), rn(), 0], [1.5, 0.45, 1]));
    for (const x of [-2.65, 2.65]) a.push(X(cyl(0.15, 0.17, 0.4, 9), C.wood, [x, 0.26, -0.86]), X(cyl(0.176, 0.176, 0.035, 9), IR, [x, 0.34, -0.86]));
    return a;
  },
  w_ash: () => {
    const a = trench();
    a.push(X(box(5.7, 0.02, 0.95), '#0b0a09|0', [0, 0.04, 0]));
    for (let i = 0; i < 30; i++)
      a.push(X(cyl(0.014, 0.02, 0.3 + rn() * 0.4, 4), i % 3 ? '#17130f|0' : '#4a4540|0', [jr(5.3), 0.08, jr(0.6)], [H, rn() * 3.1, jr(0.2)]));
    return a;
  },
  // the bell tower: a stone foot, four posts, a steep roof. The bell hangs apart from it, so that it can swing
  c_bell: () => {
    const a = [
      ST(box(1.55, 1.5, 1.55), 1, [0, 0.55, 0]),
      ST(box(1.7, 0.12, 1.7), 1.1, [0, 1.32, 0]),
      ST(box(1.8, 0.8, 1.8), 0.9, [0, -0.2, 0]),
      X(box(0.44, 0.82, 0.06), '#5a2f22|1', [0, 0.55, 0.79]),
      X(box(0.56, 0.07, 0.1), '#cfc4aa|4', [0, 0.99, 0.8]),
    ];
    for (const s of [-1, 1]) for (const z of [-1, 1]) a.push(beam([s * 0.62, 1.35, z * 0.62], [s * 0.56, 4.05, z * 0.56], 0.075));
    for (const y of [2.28, 3.92])
      for (let q = 0; q < 4; q++) a.push(TI(box(1.3, 0.1, 0.1), 0.85, [Math.sin(q * H) * 0.6, y, Math.cos(q * H) * 0.6], [0, q * H, 0]));
    for (let q = 0; q < 4; q++) {
      const c = Math.cos(q * H),
        s = Math.sin(q * H),
        P = (x, y) => [x * c + 0.59 * s, y, -x * s + 0.59 * c];
      a.push(beam(P(-0.54, 1.4), P(0.54, 2.22), 0.036, 0.75), beam(P(0.54, 1.4), P(-0.54, 2.22), 0.036, 0.75));
    }
    a.push(
      TI(box(1.22, 0.08, 1.22), 1, [0, 2.36, 0]),
      TI(box(0.13, 0.13, 1.25), 0.8, [0, 3.8, 0], [0, H, 0]),
      RF(cyl(0.1, 1.16, 1.15, 4), 1, [0, 4.66, 0], [0, PI / 4, 0]),
      TI(cyl(1.1, 1.1, 0.07, 4), 0.7, [0, 4.07, 0], [0, PI / 4, 0]),
      X(cyl(0.02, 0.03, 0.55, 6), IR, [0, 5.42, 0]),
      X(new THREE.SphereGeometry(0.07, 8, 6), C.gold, [0, 5.3, 0]),
      X(box(0.018, 2.0, 0.018), C.rope, [0.36, 2.3, 0.12]),
    );
    return a;
  },
  c_belling: () => [
    TI(cyl(0.075, 0.075, 0.86, 8), 0.75, [0, 0, 0], [0, 0, H]),
    X(
      lathe(
        [
          [0.4, -0.92],
          [0.415, -0.86],
          [0.35, -0.76],
          [0.27, -0.52],
          [0.235, -0.3],
          [0.17, -0.18],
          [0.06, -0.13],
          [0, -0.12],
        ],
        16,
      ),
      '#a9772c|9',
    ),
    X(
      lathe(
        [
          [0.345, -0.74],
          [0.365, -0.72],
          [0.345, -0.7],
        ],
        16,
      ),
      '#d9a94a|9',
    ),
    X(cyl(0.32, 0.38, 0.02, 14), '#1a120a|0', [0, -0.84, 0]),
    X(cyl(0.02, 0.02, 0.5, 5), IR, [0, -0.72, 0]),
    X(new THREE.SphereGeometry(0.075, 8, 6), IR, [0, -0.98, 0]),
    X(box(0.3, 0.12, 0.09), IR, [0, -0.08, 0]),
  ],
});
// snow does not lie on a face that looks sideways: the inside of the trench stays dark
function shy(g) {
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.2, 0.98);
  return g;
}
function trench() {
  const a = [];
  for (const s of [-1, 1]) {
    const n = 19;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.325,
        g = new THREE.SphereGeometry(0.36, 9, 6),
        p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const j = 0.94 + 0.09 * Math.sin(p.getX(k) * 7 + p.getZ(k) * 6 + i * 2.3);
        p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j);
      }
      g.computeVertexNormals();
      a.push(X(g, i % 4 ? '#5f4830|8' : '#6e5638|8', [x, -0.07 + jr(0.03), s * (0.68 + jr(0.06))], [0, i * 1.7, 0], [1.35, 0.8 + jr(0.12), 0.86]));
    }
  }
  return a;
}
export const WAR_SHAPES = ['w_oil', 'w_pot', 'w_stakes', 'w_ditch', 'w_ash', 'c_bell', 'c_belling'],
  WAR_TRAPS = ['oil', 'stakes', 'ditch'];
// the gate that a pot of oil belongs to
export const gateOf = (q, w) => {
  if (q.sub !== 'oil' || !w?.pieces) return null;
  let g = (q.gate && w.pieces.get(q.gate)) || null,
    bd = 36;
  if (!g)
    for (const p of w.pieces.values()) {
      if (p.kind !== 'gate') continue;
      const d = (p.p.x - q.p.x) ** 2 + (p.p.y - q.p.y) ** 2;
      if (d < bd) {
        bd = d;
        g = p;
      }
    }
  return g && !g.dead ? g : null;
};
// what stands there. info.gate, info.ground (height of the land at a spot), swing: list of things that move by themselves
export function warTrap(q, A, info, swing, y) {
  if (q.sub === 'stakes') {
    if (!q.dead) A('w_stakes', 0, 0, 0, 0, 1, 1, 1, { d: 0 });
    return 0.9;
  }
  if (q.sub === 'ditch') {
    A(q.dead || q.uses === 0 ? 'w_ash' : 'w_ditch', 0, -0.02, 0, 0, 1, 1, 1, { d: 0 });
    return 0.5;
  }
  if (q.dead) return 0.5;
  const g = info.gate;
  let x = 0,
    z = 0,
    h = 0,
    r = 0;
  if (g) {
    const out = g.angle,
      fx = Math.sin(out),
      fz = Math.cos(out),
      k = g.d / 2 - (g.sub === 'twin' ? 0.95 : 0.35),
      dx = g.p.x + fx * k - q.p.x,
      dz = g.p.y + fz * k - q.p.y,
      c = Math.cos(q.angle),
      s = Math.sin(q.angle);
    x = dx * c - dz * s;
    z = dx * s + dz * c;
    h = g.h + (info.gateY ?? y) - y + 0.02;
    r = out - q.angle;
  }
  A('w_oil', x, h, z, r, 1, 1.42, 1, { d: 0, top: h + 2.1 });
  const c = Math.cos(r),
    s = Math.sin(r);
  swing.push([x - 0.42 * s, h + 1.56, z - 0.42 * c, r, 'w_pot', h + 2.1]);
  return h + 2.1;
}
// how far over a pot is, t seconds after it was tipped; how far a bell has swung, t seconds into ringing for n seconds
export const tip = (t) => {
  if (!(t >= 0) || t > 5) return 0;
  const s = (a, b) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  return 2.05 * s(0, 0.45) * (1 - s(2.2, 4.2));
};
export const swung = (t, n) =>
  t >= 0 && t < n + 5 ? Math.sin(t * 4.6) * 0.72 * Math.min(1, t * 1.2) * (t > n ? Math.max(0, 1 - (t - n) / 5) ** 1.5 : 1) : 0;
