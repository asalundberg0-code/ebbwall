// Everything that stands at the water's edge, for seven ages: docks, shipyards, cranes, lighthouses, coast forts and coast guns. Made in code.
//   HARBOURS['dock_medieval'] ... kinds dock, yard, crane, light, fort, gun with every age. Same shape as ships.js: make(state, look) -> { body, parts, far, lights, smoke }. KIT is the same table.
//   y 0 = the land, the shore runs along z 0, +z looks out to sea, the water lies at SEA. Feet reach down to BED, so they stand on any bottom.
//   `berth`: where ships lie [x, z, yaw], in docks and yards. `beam: true`: the part 'lamp' of a lighthouse sends its light along +z.
import * as THREE from 'three';
import { free } from '../models.js';
import { K, NEON, entry } from './ships.js';
export const SEA = -0.35,
  BED = -1.5;
const PI = Math.PI,
  H = PI / 2,
  ALL = {},
  kind = (id, name, age, size, f, more = {}) => (ALL[id + '_' + age] = entry(name, age, size, f, { kind: id, ...(id === 'fort' || id === 'yard' ? { landmark: true } : {}), ...more })),
  FW = '#9daab2|0', FD = '#5a656d|0', FK = '#262d34|0', EARTH = '#5e5a3e|7', GRASS = '#5f7a3c|7', PLAST = '#cbbf9f|3'; // prettier-ignore
const st = (A) => A.p.stone + '|4',
  rf = (A) => A.p.roof + '|5';
// ---- helpers
// everything f makes, z further out to sea: works that stand in the water, so no land has to be dug away
const out = (z, f) => (A) => {
  const n = [A.a.length, A.parts.length, A.lights.length, A.smoke.length];
  f(A);
  for (const g of A.a.slice(n[0])) g.translate(0, 0, z);
  for (const p of A.parts.slice(n[1])) p.at = [p.at[0], p.at[1], p.at[2] + z];
  for (const l of [A.lights.slice(n[2]), A.smoke.slice(n[3])]) for (const p of l) p[2] += z;
};
const feet = (A, xs, zs, top, r = 0.09, c = K.oak2) => {
  if (!A.near) return;
  for (const x of xs) for (const z of zs) A.t(r, r, top - BED, c, x, BED, z, 6);
};
const ground = (A, w, z0, z1, c, y = 0.06, x = 0) => A.b(w, y - BED, z1 - z0, c, x, BED, (z0 + z1) / 2);
// a pitched roof, ridge along z before turning; wall fills the gable ends
const roof = (A, w, d, rh, c, x, y, z, { ry = 0, ov = 0.12, oz = 0.1, wall = null, t = 0.06 } = {}) =>
  A.group(() => {
    const f = free(),
      W = w / 2 + ov,
      dr = (rh * ov) / (w / 2),
      D = d / 2 + oz,
      l = Math.hypot(W, rh + dr);
    for (const k of [1, -1]) {
      const a = [k * W, -dr, -D, -D, 0],
        b = [k * W, -dr, D, D, 0],
        e = [0, rh, D, D, l],
        g = [0, rh, -D, -D, l],
        q = [b, a, g, e],
        up = (p) => [p[0], p[1] + t, p[2], p[3], p[4]];
      f.quad(...(k > 0 ? q : [...q].reverse()).map(up));
      if (A.near) {
        f.quad(...(k > 0 ? [...q].reverse() : q));
        const s1 = [a, b, up(b), up(a)];
        f.quad(...(k > 0 ? s1.reverse() : s1));
        for (const [m, n, s] of [[b, e, 1], [a, g, -1]]) { const s2 = [m, n, up(n), up(m)]; f.quad(...(s * k > 0 ? s2 : s2.reverse())); } // prettier-ignore
      }
    }
    A.mesh(f, c);
    if (wall) {
      const g = free();
      g.tri([-w / 2, 0, d / 2, 0, 0], [w / 2, 0, d / 2, w, 0], [0, rh, d / 2, w / 2, rh]);
      g.tri([w / 2, 0, -d / 2, 0, 0], [-w / 2, 0, -d / 2, w, 0], [0, rh, -d / 2, w / 2, rh]);
      A.mesh(g, wall);
    }
  }, x, y, z, ry); // prettier-ignore
const house = (A, w, h, d, rh, wall, top, x, z, { ry = 0, y = 0.06, win = 3, rows = 1, door = 1, gable = wall } = {}) => {
  A.b(w, h, d, wall, x, y, z, { ry });
  roof(A, w, d, rh, top, x, y + h, z, { ry, wall: gable });
  if (A.near)
    A.group(() => {
      for (let r = 0; r < rows; r++) {
        const wy = h * (rows > 1 ? 0.18 + (r * 0.8) / rows : 0.42);
        for (const k of [1, -1]) for (let i = 0; i < win; i++) A.panes(k * (w / 2 + 0.012), wy, ((i + 0.5) / win - 0.5) * d, 0.17, 0.2, 1, k * H); // prettier-ignore
      }
      if (door) A.panes(0, 0, d / 2 + 0.012, Math.min(0.42, w * 0.35), Math.min(0.52, h * 0.7), 1, 0, K.oak2);
    }, x, y, z, ry); // prettier-ignore
};
const round = (A, r, n, f, o = 0) => {
  for (let i = 0; i < n; i++) {
    const q = ((i + o) / n) * 2 * PI;
    f(Math.sin(q) * r, Math.cos(q) * r, q, i);
  }
};
const teeth = (A, w, d, y, c, x = 0, z = 0, s = 0.26, h = 0.2) => {
  if (!A.near) return A.b(w, h * 0.7, d, c, x, y, z);
  for (const [l, ax] of [
    [w, 0],
    [d, 1],
  ]) {
    // prettier-ignore
    const n = Math.max(2, Math.round(l / (s * 1.7)));
    for (let i = 0; i <= n; i++)
      for (const k of [1, -1]) {
        if (ax && (i === 0 || i === n)) continue;
        const a = (i / n - 0.5) * (l - s * 0.6);
        A.b(ax ? 0.14 : s, h, ax ? s : 0.14, c, x + (ax ? k * (w / 2 - 0.07) : a), y, z + (ax ? a : k * (d / 2 - 0.07)));
      }
  }
};
// an open girder between two points
const truss = (A, p, q, w, c, n = 6, h = w) => {
  const a = new THREE.Vector3(...p),
    b = new THREE.Vector3(...q),
    d = b.clone().sub(a),
    L = d.length(),
    m = new THREE.Matrix4().lookAt(b, a, Math.abs(d.y) > L * 0.95 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0)),
    e = new THREE.Euler().setFromRotationMatrix(m, 'YXZ');
  A.group(() => {
    if (!A.near) return A.b(w, h, L, c, 0, -h / 2, L / 2, { under: 1 });
    for (const x of [-1, 1]) for (const y of [-1, 1]) A.l([(x * w) / 2, (y * h) / 2, 0], [(x * w) / 2, (y * h) / 2, L], 0.06, c); // prettier-ignore
    for (let i = 0; i < n; i++) {
      const z0 = (i / n) * L,
        z1 = ((i + 1) / n) * L,
        s = i % 2 ? 1 : -1;
      for (const x of [-1, 1]) A.l([(x * w) / 2, (s * h) / 2, z0], [(x * w) / 2, (-s * h) / 2, z1], 0.04, c);
      A.l([(-s * w) / 2, h / 2, z0], [(s * w) / 2, h / 2, z1], 0.04, c);
    }
  }, ...p, e.y, e.x, e.z); // prettier-ignore
};
const crate = (A, x, z, s = 0.3, y = 0.06, c = K.pale) => A.near && A.b(s, s * 0.8, s, c, x, y, z, { ry: x * 3 + z });
const cask = (A, x, z, y = 0.06, c = K.oak) =>
  A.near && (A.t(0.12, 0.12, 0.3, c, x, y, z, 8), A.t(0.128, 0.128, 0.04, K.iron, x, y + 0.13, z, 8, { open: 1 }));
const bollard = (A, x, z, y = 0.06, c = K.black) => A.near && A.t(0.07, 0.09, 0.17, c, x, y, z, 6);
const lamp = (A, x, z, h, c, tone = '#ffb45a', neon = null, y = 0.06) => {
  if (A.near) {
    A.l([x, y, z], [x, y + h, z], 0.05, c, 4);
    A.b(0.14, 0.16, 0.14, neon ? K.white : K.win, x, y + h, z, { tw: 0.8 });
    if (neon) A.glow(NEON[neon]);
    else A.b(0.18, 0.07, 0.18, c, x, y + h + 0.16, z, { tw: 0.2, td: 0.2 });
  }
  A.lights.push([x, y + h, z, 0.8, tone]);
};
const boxes = ['#a8452f|0', '#2f6c8f|0', '#d9a13a|0', '#5d7f4e|0', '#c9ccc6|0'];
const container = (A, x, y, z, ry, i, l = 1.2) => {
  A.b(0.48, 0.46, l, boxes[i % 5], x, y, z, { ry });
};
const neonLine = (A, p, q, w, n) => A.near && (A.l(p, q, w, K.white, 4), A.glow(NEON[n]));
const lift = (A, x, y, z, w, d, n, ry = 0) => A.near && (A.bar(x, z, w, d, y, K.white, ry), A.glow(NEON[n]));
const arch = (A, r, w, t, c, x, y, z, { n = 12, a0 = 0, a1 = PI, ky = 1 } = {}) => {
  // a hoop across x, w deep along z
  n = A.near ? n : 5;
  const f = free(),
    P = (i, R, s) => {
      const q = a0 + ((a1 - a0) * i) / n;
      return [x + Math.cos(q) * R, y + Math.sin(q) * R * ky, z + (s * w) / 2, q * r, s * w];
    };
  for (let i = 0; i < n; i++) {
    f.quad(P(i, r, 1), P(i, r, -1), P(i + 1, r, -1), P(i + 1, r, 1));
    f.quad(P(i, r - t, -1), P(i, r - t, 1), P(i + 1, r - t, 1), P(i + 1, r - t, -1));
    f.quad(P(i, r - t, 1), P(i, r, 1), P(i + 1, r, 1), P(i + 1, r - t, 1));
    f.quad(P(i, r, -1), P(i, r - t, -1), P(i + 1, r - t, -1), P(i + 1, r, -1));
  }
  return A.mesh(f, c);
};
const vault = (A, w, d, h, c, x, y, z, n = 8, ry = 0, wall = c) =>
  A.group(() => {
    n = A.near ? n : 4;
    const f = free(),
      g = free(),
      P = (i, s) => {
        const q = (i / n) * PI;
        return [(Math.cos(q) * w) / 2, Math.sin(q) * h, (s * d) / 2, q * w * 0.5, s * d * 0.5];
      };
    for (let i = 0; i < n; i++) {
      f.quad(P(i, 1), P(i, -1), P(i + 1, -1), P(i + 1, 1));
      g.tri([0, 0, d / 2, 0, 0], P(i, 1), P(i + 1, 1));
      g.tri([0, 0, -d / 2, 0, 0], P(i + 1, -1), P(i, -1));
    }
    A.mesh(f, c);
    A.mesh(g, wall);
  }, x, y, z, ry); // prettier-ignore

// ================================================================ docks: a place to load, with room for a ship on both sides
const berth = { berth: [[2.3, 2.6, 0], [-2.3, 2.6, PI]] }; // prettier-ignore
kind('dock', 'Jetty', 'medieval', { w: 4.4, d: 7.9, h: 2.1 }, (A) => {
  feet(A, [-0.7, 0.7], [0.4, 1.6, 2.8, 4.0], 0.3);
  feet(A, [-2.0, 2.0], [4.2, 5.2], 0.3);
  A.b(1.7, 0.1, 5.4, K.deck, 0, 0.02, 1.7, { under: 1 });
  A.b(4.4, 0.1, 1.3, K.deck, 0, 0.03, 4.7, { under: 1 });
  if (A.near) for (let i = 0; i < 9; i++) A.b(1.74, 0.015, 0.05, K.oak2, 0, 0.12, -0.7 + i * 0.6);
  // the net store, with a steep roof
  house(A, 1.6, 0.85, 1.7, 0.85, K.oak, rf(A), -1.2, -1.6, { win: 1 });
  A.near && A.b(0.5, 0.28, 0.03, A.S1, -1.2, 1.1, -0.73);
  if (A.near) {
    // nets hung to dry
    for (const x of [0.6, 2.1]) A.l([x, 0, -1.4], [x, 1.1, -1.4], 0.06, K.oak2);
    A.l([0.5, 1.05, -1.4], [2.2, 1.05, -1.4], 0.05, K.oak2);
    A.b(1.3, 0.8, 0.02, '#8d8161|6', 1.35, 0.25, -1.4, { tw: 1.1, tz: 0 });
    for (const [x, z] of [[-1.6, 4.5], [-1.3, 4.8], [1.5, 4.5]]) cask(A, x, z, 0.13); // prettier-ignore
    crate(A, 1.75, 5.0, 0.36, 0.13);
    crate(A, 1.3, 4.95, 0.28, 0.13);
    crate(A, -0.5, 2.2, 0.3, 0.12);
    A.ball(0.2, '#c9b27c|6', 0.5, 0.25, 1.2, [1, 0.8, 1.2], 7, 4);
    for (const [x, z] of [[2.1, 5.25], [-2.1, 5.25], [0.78, 3.0], [-0.78, 1.2]]) A.t(0.08, 0.08, 0.4, K.oak2, x, 0.1, z, 6); // prettier-ignore
    A.boatlet(1.45, SEA + 0.02, 1.9, 1.9, K.pale, 0.08);
  }
  lamp(A, 0.7, 4.2, 0.9, K.oak2, '#ffb45a', null, 0.12);
  A.near && A.l([-2.05, 0.1, 4.2], [-2.05, 2.1, 4.2], 0.06, K.spar, 4);
  A.flag('flag', [-2.05, 2.1, 4.2], 0.75, 0.42);
}, berth); // prettier-ignore
kind('dock', 'Merchant dock', 'gunpowder', { w: 5.5, d: 6.4, h: 3.3 }, (A) => {
  const S = st(A);
  ground(A, 5.4, -3, 1.8, S, 0.1);
  ground(A, 2.0, 1.7, 3.4, S, 0.1);
  A.b(5.5, 0.09, 0.22, K.stone2, 0, 0.1, 1.7);
  A.near && A.b(2.1, 0.09, 0.2, K.stone2, 0, 0.1, 3.32);
  // the tall warehouse with a stepped front and a hoist
  A.b(2.3, 2.0, 2.2, K.brick, -1.2, 0.1, -1.7);
  roof(A, 2.3, 2.1, 1.0, rf(A), -1.2, 2.1, -1.75, { wall: K.brick, ov: 0.05, oz: 0 });
  if (A.near) {
    for (let i = 0; i < 4; i++) A.b(2.36 - i * 0.62, 0.32, 0.14, K.brick, -1.2, 2.05 + i * 0.3, -0.58);
    for (const x of [-1.95, -0.45]) for (const y of [0.6, 1.4]) A.panes(x, y, -0.585, 0.26, 0.34, 1, 0); // prettier-ignore
    A.panes(-1.2, 0.1, -0.585, 0.5, 0.65, 1, 0, K.oak2);
    A.panes(-1.2, 1.05, -0.585, 0.42, 0.5, 1, 0, K.oak2);
    A.panes(-1.2, 1.8, -0.585, 0.42, 0.45, 1, 0, K.oak2);
    A.b(0.1, 0.1, 0.8, K.oak2, -1.2, 2.55, -0.25, { under: 1 });
    A.l([-1.2, 2.55, 0.08], [-1.2, 1.0, 0.08], 0.025, K.rope);
    crate(A, -1.2, 0.08, 0.32, 0.76);
    A.b(2.0, 0.24, 0.04, A.C1, -1.2, 0.8, -0.57);
  }
  house(A, 1.5, 1.0, 1.7, 0.75, PLAST, rf(A), 1.55, -1.95, { win: 2 });
  for (const [x, z] of [[2.4, 1.4], [-2.4, 1.4], [0.8, 3.1], [-0.8, 3.1]]) bollard(A, x, z, 0.1); // prettier-ignore
  for (const [x, z] of [[1.0, 0.3], [1.3, 0.45], [1.15, 0.75], [-2.3, 0.6]]) cask(A, x, z, 0.1); // prettier-ignore
  crate(A, 1.9, 0.5, 0.4, 0.1);
  crate(A, 1.95, 0.5, 0.28, 0.42);
  if (A.near) for (let i = 0; i < 4; i++) A.b(0.55, 0.12, 0.2, K.stone2, 1.35, -0.45 + i * 0.13, 2.7 - i * 0.2);
  lamp(A, -0.75, 2.3, 1.0, K.iron, '#ffb45a', null, 0.1);
  A.near && A.l([2.35, 0.1, -0.4], [2.35, 3.0, -0.4], 0.07, K.spar, 5);
  A.flag('flag', [2.35, 3.0, -0.4], 0.95, 0.5);
}, berth); // prettier-ignore
kind('dock', 'Goods wharf', 'industrial', { w: 6.9, d: 6.8, h: 3.6 }, (A) => {
  ground(A, 6.8, -3.4, 2.2, K.brick, 0.1);
  A.b(6.9, 0.1, 0.3, K.stone, 0, 0.1, 2.08);
  ground(A, 1.8, 2.2, 3.4, K.brick, 0.1);
  // a long brick shed with a saw-tooth glass roof
  A.b(6.0, 1.2, 2.2, K.brick, 0, 0.1, -2.1);
  for (let i = 0; i < 5; i++) A.group(() => { A.slab([[-0.6, 0], [0.6, 0], [0.6, 0.62]], 2.3, rf(A)); A.near && A.panes(0, 0.08, 0.605, 2.1, 0.46, 6, 0); }, -2.4 + i * 1.2, 1.3, -2.1, H); // prettier-ignore
  if (A.near) for (let i = 0; i < 5; i++) A.panes(-2.4 + i * 1.2, 0.1, -0.99, 0.62, 0.8, 1, 0, i % 2 ? K.oak2 : A.C1), A.b(0.8, 0.06, 0.3, K.iron, -2.4 + i * 1.2, 0.95, -0.85, { under: 1 }); // prettier-ignore
  A.t(0.26, 0.17, 2.7, K.brick, 2.5, 0.9, -2.95, 8, { in: 0.1 });
  A.smoke.push([2.5, 3.65, -2.95, 0.5]);
  // rails with a goods train
  if (A.near) {
    for (const z of [0.42, 0.86]) A.b(6.7, 0.05, 0.05, K.steel, 0, 0.1, z);
    for (let i = 0; i < 11; i++) A.b(0.1, 0.03, 0.66, K.oak2, -3.2 + i * 0.64, 0.1, 0.64);
    for (let i = 0; i < 3; i++) {
      const x = -1.9 + i * 1.15;
      A.b(1.0, 0.4, 0.5, [K.oak, K.rust, K.oak2][i], x, 0.28, 0.64, { tw: 1.04 });
      A.b(0.9, 0.12, 0.4, i === 1 ? '#1d1b1a|10' : '#b8935f|1', x, 0.66, 0.64, { tw: 0.7, td: 0.6 });
      for (const k of [-0.3, 0.3]) A.t(0.1, 0.1, 0.6, K.black, x + k, 0.22, 0.34, 7, { rx: H });
    }
  } else A.b(3.3, 0.5, 0.5, K.oak, -0.75, 0.2, 0.64);
  for (const x of [-3, -1.2, 1.2, 3]) bollard(A, x, 1.9, 0.18);
  for (const [x, z] of [[2.2, 1.4], [2.5, 1.5], [2.35, 1.2]]) cask(A, x, z, 0.1); // prettier-ignore
  crate(A, 1.7, 1.3, 0.42, 0.1);
  lamp(A, -2.4, 1.6, 1.3, K.iron, '#ffc070', null, 0.1);
  lamp(A, 0.7, 3.2, 1.3, K.iron, '#ffc070', null, 0.1);
  A.near && A.l([3.2, 0.1, 1.6], [3.2, 2.7, 1.6], 0.07, K.white, 5);
  A.flag('flag', [3.2, 2.7, 1.6], 0.9, 0.5);
}, { berth: [[0, 4.6, H]] }); // prettier-ignore
kind('dock', 'Naval pier', 'worldwar', { w: 6.8, d: 8.3, h: 2.7 }, (A) => {
  ground(A, 6.8, -3.6, 0.6, K.conc, 0.08);
  A.b(2.4, 0.22, 4.4, K.conc, 0, -0.12, 2.5, { under: 1 });
  feet(A, [-0.95, 0.95], [1.2, 2.6, 4.2], -0.1, 0.13, K.conc2);
  if (A.near) for (const k of [1, -1]) for (let i = 0; i < 6; i++) A.b(0.1, 0.75, 0.12, K.oak2, k * 1.24, -0.7, 0.9 + i * 0.7); // fenders
  // two huts with round tin roofs
  for (const x of [-2.0, 2.0]) {
    vault(A, 2.0, 2.6, 1.1, x < 0 ? '#66705a|9' : '#6f7768|9', x, 0.08, -2.1, 8, 0, K.conc2);
    if (A.near) {
      A.panes(x, 0.08, -0.79, 0.7, 0.72, 1, 0, K.dk);
      for (const z of [-2.8, -2.1, -1.4]) A.group(() => arch(A, 1.02, 0.06, 0.05, K.grey2, 0, 0, 0, { n: 8, ky: 1.09 }), x, 0.08, z);
    }
  }
  // oil tanks
  for (const z of [-0.3, -3.0]) A.t(0.42, 0.42, 0.95, K.grey, 0, 0.08, z - 0.2, 10), A.near && A.t(0.43, 0.43, 0.13, A.C1, 0, 0.7, z - 0.2, 10, { open: 1 });
  if (A.near) {
    A.l([0, 0.2, 0.0], [0.9, 0.2, 1.0], 0.07, K.rust, 4);
    A.l([0.9, 0.2, 1.0], [0.9, 0.2, 4.4], 0.07, K.rust, 4);
    for (let i = 0; i < 4; i++) A.b(0.3, 0.22, 0.5, '#5b6144|1', -0.75, 0.1 + (i % 2) * 0.22, 2.0 + (i >> 1) * 0.6);
    for (let i = 0; i < 3; i++) A.t(0.12, 0.12, 0.32, i ? '#5b6144|9' : A.C2, 0.45, 0.1, 3.3 + i * 0.27, 8);
    A.near && A.b(0.4, 0.3, 0.8, '#5b6144|9', -2.9, 0.2, 0.1), A.b(0.38, 0.28, 0.3, '#4f553c|9', -2.9, 0.5, 0.35, { td: 0.7 }); // prettier-ignore
  }
  for (const k of [1, -1]) for (const z of [1.4, 3.0, 4.4]) bollard(A, k * 1.0, z, 0.1, K.dk);
  A.part('light', 'turret', [0.7, 0.1, 4.35], 'y', () => {
    A.b(0.2, 0.5, 0.2, K.grey2, 0, 0, 0, { tw: 0.6, td: 0.6 });
    A.z(0.2, 0.22, 0.26, K.grey, 0, 0.64, -0.13, 9, 0.35);
    A.z(0.19, 0.19, 0.02, K.white, 0, 0.68, 0.12, 9, 0.35);
    A.glow([2.0, 1.8, 1.3]);
  });
  A.lights.push([0.7, 0.8, 4.6, 1, '#fff0d0'], [-2, 1, -0.5, 0.5, '#ffd9a0'], [2, 1, -0.5, 0.5, '#ffd9a0']);
  A.near && A.l([-1.0, 0.1, 0.8], [-1.0, 2.7, 0.8], 0.06, K.steel, 5);
  A.flag('flag', [-1.0, 2.7, 0.8], 0.9, 0.5);
}, berth); // prettier-ignore
kind('dock', 'Container terminal', 'modern', { w: 8.9, d: 7.1, h: 3.8 }, (A) => {
  ground(A, 8.8, -4, 3, K.conc, 0.08);
  A.near ? A.bar(0, -0.5, 8.6, 6.8, 0.09, '#6b7075|0') : 0;
  if (A.near) {
    for (const z of [2.7, 2.2, 0.9]) A.bar(0, z, 8.6, 0.06, 0.1, '#e2b43c|0');
    for (let i = 0; i < 8; i++) A.b(0.5, 0.36, 0.1, K.black, -3.9 + i * 1.11, -0.32, 3.03, { under: 1 });
    for (let i = 0; i < 5; i++) bollard(A, -3.8 + i * 1.9, 2.9, 0.08, '#e2b43c|0');
  }
  // stacks of boxes, one colour a box
  const n = [3, 2, 4, 3, 1, 3, 2, 4];
  let q = 1;
  for (let i = 0; i < 8; i++) for (let r = 0; r < 2; r++) {
    const h = Math.max(1, n[i] - r);
    if (!A.near) { A.b(0.5, 0.47 * h, 1.2, boxes[q++ % 5], -3.0 + i * 0.6, 0.08, -2.9 + r * 1.35); continue; } // prettier-ignore
    for (let k = 0; k < h; k++) container(A, -3.0 + i * 0.6, 0.08 + k * 0.47, -2.9 + r * 1.35, 0, (q = (q * 3 + i + k + 1) % 7));
  } // prettier-ignore
  // the office, a lorry and tall lamps
  A.b(1.5, 1.3, 1.5, K.white, 3.4, 0.08, -2.9);
  A.b(1.6, 0.12, 1.6, A.C1, 3.4, 1.38, -2.9, { under: 1 });
  if (A.near) {
    for (const y of [0.45, 0.95]) A.panes(3.4, y, -2.14, 1.3, 0.22, 5, 0), A.panes(2.645, y, -2.9, 1.3, 0.22, 5, -H); // prettier-ignore
    for (const [x, s] of [[-1.4, 1], [1.7, -1]]) A.group(() => { // prettier-ignore
      container(A, 0, 0.26, -0.15, 0, x > 0 ? 2 : 0);
      A.b(0.46, 0.5, 0.4, K.white, 0, 0.16, 0.72, { td: 0.75, sz: -0.04 });
      A.panes(0, 0.4, 0.9, 0.38, 0.18, 1, 0, K.glass);
      for (const z of [-0.6, -0.3, 0.7]) A.t(0.11, 0.11, 0.5, K.black, -0.25, 0.17, z, 7, { rz: -H });
    }, x, 0, 1.55, s * H); // prettier-ignore
  }
  for (const x of [-4.1, 4.1]) {
    A.l([x, 0.08, 0.4], [x, 3.7, 0.4], 0.08, K.steel, 4);
    A.near && (A.b(0.7, 0.08, 0.3, K.white2, x, 3.7, 0.4, { under: 1 }), A.b(0.6, 0.03, 0.22, K.white, x, 3.67, 0.4, { under: 1 }), A.glow(NEON.white));
    A.lights.push([x * 0.95, 2.4, 0.4, 1, '#eef4ff']);
  }
  A.near && A.l([4.2, 0.08, -1.7], [4.2, 2.6, -1.7], 0.05, K.steel, 4);
  A.flag('flag', [4.2, 2.6, -1.7], 0.8, 0.45);
}, { berth: [[0, 5.0, H]] }); // prettier-ignore
const pod = (A, x, y, z, ry, c) => {
  A.b(0.52, 0.42, 1.0, FW, x, y, z, { ry, tw: 0.8, td: 0.9 });
  A.near && A.b(0.545, 0.1, 1.02, c, x, y + 0.12, z, { ry, tw: 0.96, td: 0.97 });
};
kind('dock', 'Automatic harbor', 'future', { w: 8.6, d: 8, h: 3.1 }, (A) => {
  ground(A, 8.6, -3.6, 0.3, '#8f9aa1|0', 0.08);
  // three six-sided floating platforms, joined
  const hex = (x, z, r) => {
    const p = [];
    round(A, r, 6, (a, b) => p.push([x + a, z + b]), 0.5);
    A.plate(p, 0.08, 0.5, '#69757d|0', FW, { inset: 1 });
    if (A.near) round(A, r * 0.86, 6, (a, b, q) => lift(A, x + a, 0.095, z + b, r * 0.8, 0.06, 'cyan', q), 0);
  };
  hex(0, 1.5, 1.75);
  hex(-2.65, 3.1, 1.5);
  hex(2.65, 3.1, 1.5);
  // the wing roof on two leaning legs
  for (const x of [-2.4, 2.4]) A.slab([[-1.0, 0.08], [-1.5, 0.08], [-2.3, 2.2], [-1.9, 2.2]], 0.24, FW, x); // prettier-ignore
  const f = free(),
    n = A.near ? 8 : 3,
    P = (i, s, u) => {
      const v = i / n;
      return [-3.9 + v * 7.8, 2.2 + Math.sin(v * PI) * 0.75 + (u ? 0.12 : 0), -2.1 + s * 1.15 * (0.55 + Math.sin(v * PI) * 0.45), v * 7, s];
    };
  for (let i = 0; i < n; i++) {
    f.quad(P(i, 1, 1), P(i + 1, 1, 1), P(i + 1, -1, 1), P(i, -1, 1));
    f.quad(P(i, -1, 0), P(i + 1, -1, 0), P(i + 1, 1, 0), P(i, 1, 0));
    f.quad(P(i, 1, 0), P(i + 1, 1, 0), P(i + 1, 1, 1), P(i, 1, 1));
    f.quad(P(i + 1, -1, 0), P(i, -1, 0), P(i, -1, 1), P(i + 1, -1, 1));
  }
  A.mesh(f, FW);
  A.near && A.bar(0, -2.1, 1.1, 1.7, 3.09, A.C1);
  A.b(3.6, 0.8, 1.2, '#8fa3ad|9', 0, 0.08, -2.5, { tw: 0.94, td: 0.9 });
  if (A.near) A.panes(0, 0.25, -1.88, 3.0, 0.4, 8, 0, K.glass), A.panes(0, 0.72, -1.905, 3.2, 0.05, 1, 0, K.white), A.glow(NEON.cyan); // prettier-ignore
  [[0.6, 1.9, 0.4], [-0.7, 1.4, 0.4], [-2.6, 3.3, 1.1], [2.9, 3.5, 0.2], [2.2, 2.7, 0.2]].forEach(([x, z, r], i) => pod(A, x, 0.1, z, r, i % 2 ? A.C1 : A.C2)); // prettier-ignore
  A.part('drone', 'rotor', [-0.7, 1.35, 1.4], 'y', () => {
    A.b(0.3, 0.1, 0.3, FK, 0, 0, 0, { under: 1 });
    for (let i = 0; i < 4; i++) { const q = i * H + PI / 4; A.l([0, 0.06, 0], [Math.sin(q) * 0.42, 0.06, Math.cos(q) * 0.42], 0.05, FK); A.t(0.17, 0.17, 0.02, '#7d8a92|0', Math.sin(q) * 0.42, 0.09, Math.cos(q) * 0.42, 7); } // prettier-ignore
  }, { small: 1 }); // prettier-ignore
  for (const x of [-1.5, 1.5]) lamp(A, x, 2.6, 0.8, FW, '#7fe8ff', 'cyan', 0.08);
  A.lights.push([0, 1.2, -1.4, 0.8, '#7fe8ff']);
}, { berth: [[4.8, 3, 0], [-4.8, 3, PI]] }); // prettier-ignore
kind('dock', 'Star harbor', 'space', { w: 8, d: 9.3, h: 4.8 }, (A) => {
  ground(A, 8, -3.6, 0.3, K.white2, 0.08);
  // a ring of white over the water with a landing pad in it and a ferry standing on it
  const n = A.near ? 20 : 8,
    f = free(),
    R = (i, r, y) => {
      const q = (i / n) * 2 * PI;
      return [Math.sin(q) * r, y, 2.1 + Math.cos(q) * r, q * r, r + y];
    };
  for (let i = 0; i < n; i++) {
    f.quad(R(i, 3.5, 0.2), R(i + 1, 3.5, 0.2), R(i + 1, 2.7, 0.2), R(i, 2.7, 0.2));
    f.quad(R(i, 3.5, -0.4), R(i + 1, 3.5, -0.4), R(i + 1, 3.5, 0.2), R(i, 3.5, 0.2));
    f.quad(R(i + 1, 2.7, -0.4), R(i, 2.7, -0.4), R(i, 2.7, 0.2), R(i + 1, 2.7, 0.2));
  }
  A.mesh(f, K.white);
  A.b(1.3, 0.55, 5.4, K.white2, 0, -0.38, 2.1);
  A.t(1.5, 1.5, 0.62, '#6d7880|0', 0, -0.38, 2.1, 16);
  if (A.near) {
    round(A, 1.32, 12, (x, z, q) => lift(A, x, 0.255, z + 2.1, 0.4, 0.06, 'violet', q));
    round(A, 3.1, 12, (x, z, q, i) => (i % 3 ? lift(A, x, 0.215, z + 2.1, 0.7, 0.07, 'cyan', q) : A.bar(x, z + 2.1, 1.0, 0.5, 0.213, A.C1, q)));
  }
  // the ferry
  A.slab([[3.3, 0.5], [2.9, 0.4], [1.2, 0.4], [0.9, 0.7], [1.1, 1.05], [2.4, 1.0]], 0.85, K.white, 0, 0.5); // prettier-ignore
  for (const k of [1, -1]) A.slab([[2.3, 0.55], [0.8, 0.5], [0.55, 0.9], [0.95, 0.72]], 0.12, A.C1, k * 0.62), A.near && A.l([k * 0.4, 0.24, 2.4], [k * 0.3, 0.45, 2.3], 0.06, FK), A.near && A.l([k * 0.4, 0.24, 1.4], [k * 0.3, 0.45, 1.4], 0.06, FK); // prettier-ignore
  if (A.near) A.group(() => A.panes(0, 0, 0, 0.42, 0.24, 1, 0, K.glass), 0, 0.8, 2.75, 0, -1.02);
  // the terminal: a white shell with a spire
  A.dome(1.7, K.white, 0, 0.08, -2.0, 14, 0.8);
  if (A.near) for (let i = 0; i < 5; i++) { const q = -0.9 + i * 0.45; A.group(() => { A.panes(0, 0.12, 1.62, 0.36, 0.55, 1, 0, K.glass); }, 0, 0.08, -2.0, q, -0.02); } // prettier-ignore
  A.near && A.t(1.72, 1.66, 0.12, A.C1, 0, 0.08, -2.0, 14, { open: 1 });
  A.l([0, 1.4, -2.0], [0, 4.6, -2.0], 0.14, K.white, 6);
  A.part('ring', 'rotor', [0, 3.3, -2.0], 'y', () => {
    A.t(0.75, 0.75, 0.12, K.white, 0, 0, 0, 14, { open: 1 });
    A.t(0.75, 0.6, 0.02, K.white, 0, 0.12, 0, 14, { open: 1 });
    A.t(0.6, 0.75, 0.02, K.white, 0, 0, 0, 14, { open: 1 });
    A.glow(NEON.violet);
    if (A.near) for (const q of [0, PI]) A.group(() => A.b(0.7, 0.05, 0.05, K.white2, 0.35, 0.03, 0, { under: 1 }), 0, 0, 0, q);
  });
  A.near && (A.b(0.14, 0.2, 0.14, K.white, 0, 4.6, -2.0), A.glow(NEON.violet));
  A.lights.push([0, 1.2, 2.1, 1, '#c08cff'], [0, 3.4, -2, 0.8, '#c08cff'], [2.8, 0.6, 2, 0.5, '#7fe8ff'], [-2.8, 0.6, 2, 0.5, '#7fe8ff']);
}, { berth: [[5.2, 2, 0], [-5.2, 2, PI]] }); // prettier-ignore

// ================================================================ shipyards: a hull on the slip shows what is built here
const slip = (A, w, c, z0 = -5, z1 = 3, y = 0.3) => A.slab([[z0, y], [z0, BED], [z1, BED], [z1, -0.75]], w, c); // prettier-ignore
const ribs = (A, L, W, h, c, n, from = 0, to = 1) => {
  // the bare bones of a ship: keel, stem, stern and frames
  A.b(0.12, 0.14, L * 0.94, c, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * (i + 0.5)) / n,
      z = (t - 0.5) * L * 0.92,
      w = (W / 2) * Math.sin(Math.min(1, 0.25 + (1 - t) * 1.7) * H) * (0.75 + 0.25 * Math.sin(Math.min(1, t * 3) * H)),
      H1 = h * (1 + 0.35 * Math.abs(t - 0.45));
    for (const k of [1, -1]) {
      A.l([0, 0.1, z], [k * w * 0.72, h * 0.22, z], 0.09, c);
      A.l([k * w * 0.72, h * 0.22, z], [k * w, H1, z], 0.08, c);
    }
  }
  A.l([0, 0.08, L * 0.46], [0, h * 1.35, L * 0.54], 0.13, c, 4);
  A.l([0, 0.08, -L * 0.46], [0, h * 1.3, -L * 0.5], 0.13, c, 4);
};
const scaffold = (A, x, z0, z1, h, n, c = K.pale) => {
  if (!A.near) return;
  for (let i = 0; i < n; i++) A.l([x, -0.3, z0 + ((z1 - z0) * i) / (n - 1)], [x, h, z0 + ((z1 - z0) * i) / (n - 1)], 0.05, c);
  for (const y of [h * 0.45, h * 0.85]) A.b(0.32, 0.04, z1 - z0, c, x, y, (z0 + z1) / 2, { under: 1 });
};
kind('yard', 'Boat yard', 'medieval', { w: 7.4, d: 7.3, h: 2.7 }, (A) => {
  slip(A, 2.6, EARTH, -4.4, 2.8, 0.12);
  if (A.near) for (let i = 0; i < 8; i++) A.group(() => A.b(1.6, 0.1, 0.16, K.oak2, 0, 0, 0), 0, 0.12 - i * 0.12, -3.2 + i * 0.82, 0, 0.1);
  A.group(() => {
    ribs(A, 5.4, 1.8, 1.0, K.pale, A.near ? 13 : 4);
    if (A.near) A.hull({ L: 5.3, W: 1.72, draft: 0, y: 0.12, n: 10, rows: [[0], [0.3, K.oak], [0.42, K.oak2], [0.55, K.oak]], deck: null, sb: 0.2, ss: 0.2, rb: 0.3, rs: 0.2, sw: 0.4, sl: 0.2 }); // prettier-ignore
  }, 0, 0.12, -0.9, 0, 0.09); // prettier-ignore
  scaffold(A, 1.25, -3, 1.0, 1.15, 5);
  scaffold(A, -1.25, -3, 1.0, 1.15, 5);
  // open work shed, saw pit, stacked timber, the smith
  if (A.near) for (const x of [2.1, 3.5]) for (const z of [-4.2, -3, -1.8]) A.l([x, 0, z], [x, 1.2, z], 0.1, K.oak2, 4); // prettier-ignore
  roof(A, 1.6, 2.8, 0.75, rf(A), 2.8, 1.2, -3.0, { wall: null });
  if (!A.near) A.b(1.4, 1.2, 2.4, K.oak2, 2.8, 0, -3);
  house(A, 1.7, 0.95, 1.9, 0.8, st(A), rf(A), -2.7, -3.3, { y: 0, win: 1 });
  A.t(0.2, 0.15, 1.0, K.stone2, -3.2, 1.0, -3.9, 5, { in: 0.08 });
  A.smoke.push([-3.2, 2.1, -3.9, 0.35]);
  A.lights.push([-2.7, 0.6, -2.0, 0.9, '#ff9a40'], [2.8, 0.9, -2, 0.5, '#ffb45a']);
  if (A.near) {
    for (let i = 0; i < 6; i++) A.t(0.1, 0.1, 1.9, '#6e5138|12', 2.5 + (i % 3) * 0.21 + (i > 2 ? 0.1 : 0), 0.1 + (i > 2 ? 0.18 : 0), -1.2, 6, { rx: H });
    for (let i = 0; i < 4; i++) A.b(1.1, 0.05, 0.22, K.pale, 2.8, 0.42 + i * 0.05, -3 + (i % 2) * 0.05);
    A.b(0.9, 0.4, 0.5, K.oak2, 2.8, 0, -3);
    A.t(0.22, 0.26, 0.24, K.iron, -2.1, 0, -1.6, 8, { in: 0.05 }); // the tar kettle
    cask(A, -2.6, -1.5, 0);
    cask(A, -2.9, -1.2, 0);
    for (let i = 0; i < 3; i++) A.b(0.16, 0.12, 1.6, K.pale, -2.9 + i * 0.2, 0, 0 - i * 0.05);
    A.l([1.5, 0, 0.0], [1.5, 2.7, 0.0], 0.07, K.spar, 4);
  }
  A.flag('flag', [1.5, 2.7, 0.0], 0.8, 0.45);
}, { berth: [[0, 5, 0]] }); // prettier-ignore
kind('yard', 'Royal dockyard', 'gunpowder', { w: 9.6, d: 9.2, h: 4.5 }, (A) => {
  const S = st(A);
  ground(A, 9.6, -5.6, 0.4, S, 0.06);
  slip(A, 3.2, K.stone2, -5.2, 3.6, 0.2);
  // a great hull, planked to the gun deck, frames above, under a high open roof
  A.group(() => {
    A.hull({ L: 7, W: 2.1, y: 0.15, n: 11, rows: [[0], [0.35, K.oak], [0.6, K.pale], [0.78, K.oak], [1.0, K.pale]], deck: K.oak2, bul: 0.25, draft: 0, sb: 0.2, ss: 0.3, rb: 0.35, rs: 0.25, sw: 0.65, sl: 0.2, tumble: 0.1 }); // prettier-ignore
    if (A.near) for (let i = 0; i < 12; i++) for (const k of [1, -1]) { const t = 0.08 + i * 0.07, a = A.H.at(t, 1.0); A.l([k * a[0], a[1] + 0.1, a[2]], [k * a[0] * 0.92, a[1] + 0.65, a[2]], 0.08, K.oak); } // prettier-ignore
    A.near && A.ports(A.H, 0.15, 0.85, 0.7, 8, 0.13, { lid: null, gun: 0 });
  }, 0, 0.1, -1.2, 0, 0.07); // prettier-ignore
  for (const z of A.near ? [-4.9, -3.2, -1.5, 0.2] : [-4.9, 0.2]) for (const k of [1, -1]) { A.b(0.2, 2.9, 0.2, K.oak2, k * 1.95, 0, z); if (A.near) A.l([k * 1.95, 2.2, z], [k * 0.9, 3.2, z], 0.1, K.oak2); } // prettier-ignore
  roof(A, 4.0, 5.6, 1.5, rf(A), 0, 2.9, -2.35, { ov: 0.25, oz: 0.2 });
  if (A.near) for (const z of [-3.6, -1.1]) for (const k of [1, -1]) A.group(() => { A.b(0.5, 0.4, 0.5, PLAST, 0, 0, 0); roof(A, 0.5, 0.5, 0.3, rf(A), 0, 0.4, 0, { ry: H }); }, k * 1.15, 3.6, z); // prettier-ignore
  scaffold(A, 1.5, -4.2, 1.2, 1.6, 6);
  scaffold(A, -1.5, -4.2, 1.2, 1.6, 6);
  // rope walk, store house, sheer legs
  house(A, 1.5, 1.0, 5.2, 0.7, K.brick, rf(A), -3.9, -2.8, { win: 6, y: 0.06 });
  house(A, 2.0, 1.7, 2.4, 1.0, PLAST, rf(A), 3.7, -4.0, { win: 3, rows: 2, y: 0.06 });
  A.near && A.b(0.9, 0.26, 0.05, A.C1, 3.7, 0.95, -2.78);
  const c = [3.6, 0];
  for (const k of [1, -1]) A.l([c[0] + k * 0.8, 0, -1.0], [c[0], 4.2, 0.9], 0.16, K.spar, A.near ? 6 : 3); // prettier-ignore
  A.near && A.l([c[0], 4.2, 0.9], [c[0], 0.1, -2.6], 0.03, K.rope);
  A.near && A.l([c[0], 4.1, 0.9], [c[0], 1.4, 0.9], 0.03, K.rope);
  A.near && A.t(0.07, 0.09, 1.6, K.spar, c[0] + 0.0, 1.32, 0.1, 6, { rx: H });
  if (A.near) {
    for (let i = 0; i < 5; i++) A.t(0.11, 0.11, 2.4, '#6e5138|12', -2.7 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), 0.18 + (i > 2 ? 0.2 : 0), -1.0, 6, { rx: H });
    for (const [x, z] of [[2.4, -2.2], [2.7, -2.0], [2.5, -1.7]]) cask(A, x, z); // prettier-ignore
    for (let i = 0; i < 3; i++) A.z(0.1, 0.07, 0.9, K.black, 4.3 + i * 0.22 - 0.4, 0.16, -2.3, 6); // guns waiting
    A.t(0.3, 0.3, 0.14, K.rope, -2.6, 0.06, 0.05, 9, { in: 0.1 });
    A.l([-4.5, 0, 0.2], [-4.5, 3.4, 0.2], 0.08, K.spar, 5);
  }
  A.flag('flag', [-4.5, 3.4, 0.2], 1.1, 0.6);
  A.lights.push([-2.7, 0.9, -1.2, 0.7, '#ffb45a'], [2.6, 0.9, -3.4, 0.7, '#ffb45a']);
}, { berth: [[0, 7, 0]] }); // prettier-ignore
kind('yard', 'Iron shipyard', 'industrial', { w: 11.6, d: 9.9, h: 6 }, (A) => {
  ground(A, 11.6, -6, 0.5, K.brick, 0.06);
  slip(A, 3.4, K.stone2, -5.6, 3.8, 0.25);
  A.group(() => {
    A.hull({ L: 8, W: 2.1, y: 0.15, n: 11, rows: [[0], [0.5, '#8a4a34|0'], [0.95, '#94523a|0'], [1.35, '#7d4431|0']], deck: '#5a3a2e|0', bul: 0.35, draft: 0, sb: 0.15, ss: 0.1, rb: -0.05, rs: 0.3, sw: 0.45, sl: 0.2 }); // prettier-ignore
    if (A.near) {
      for (let i = 0; i < 9; i++) for (const k of [1, -1]) { const a = A.H.at(0.1 + i * 0.09, 1.35); A.l([k * a[0], a[1], a[2]], [k * a[0], a[1] + 0.35, a[2]], 0.06, '#8a4a34|0'); } // prettier-ignore
      for (let i = 0; i < 5; i++) for (const k of [1, -1]) A.panes(k * (A.H.at(0.22 + i * 0.13, 0.7)[0] + 0.015), 0.6 + (i % 2) * 0.25, A.H.at(0.22 + i * 0.13, 0.7)[2], 0.6, 0.35, 1, k * H, i % 2 ? '#6c3a2b|0' : '#a56247|0'); // plates
    }
  }, 0, 0.1, -1.4, 0, 0.06); // prettier-ignore
  // iron gantries march over the slip
  for (const z of A.near ? [-5, -3.1, -1.2, 0.7] : [-5, 0.7]) {
    for (const k of [1, -1]) A.b(0.24, 4.2, 0.3, K.iron, k * 2.0, 0.06, z, { tw: 0.8 });
    truss(A, [-2.05, 4.35, z], [2.05, 4.35, z], 0.3, K.iron, 5, 0.4);
    if (A.near) for (const k of [1, -1]) A.l([k * 2.0, 3.1, z], [k * 0.9, 4.2, z], 0.1, K.iron);
  }
  for (const k of [1, -1]) A.b(0.14, 0.2, 6.3, K.iron, k * 1.9, 4.5, -2.15, { under: 1 });
  A.part('hoist', 'turret', [0, 4.7, -0.4], 'y', () => {
    A.b(0.8, 0.45, 0.7, A.C1, 0, 0, 0);
    A.near && A.l([0, 0, 0.1], [0, -1.9, 0.1], 0.03, K.black);
    A.near && A.b(0.9, 0.05, 0.6, K.rust, 0, -1.95, 0.1, { under: 1 });
  });
  // plate hall with chimneys, glowing furnaces
  A.b(2.7, 1.9, 6.2, K.brick, -4.3, 0.06, -2.9);
  roof(A, 2.7, 6.2, 0.75, rf(A), -4.3, 1.96, -2.9, { wall: K.brick });
  if (A.near) {
    A.b(0.8, 0.36, 5.2, K.glass, -4.3, 2.6, -2.9, { tw: 0.8 });
    for (let i = 0; i < 6; i++) A.panes(-2.94, 0.65, -5.4 + i * 1.0, 0.5, 0.8, 1, H);
    A.panes(-4.3, 0.06, 0.215, 1.2, 1.2, 1, 0, K.win);
    A.b(1.8, 0.3, 0.06, A.C1, -4.3, 1.45, 0.21);
  }
  for (const z of [-5.0, -3.7]) A.t(0.34, 0.2, 4.6, K.brick, -5.2, 1.4, z, 8, { in: 0.12 }), A.near && A.t(0.27, 0.27, 0.12, K.stone, -5.2, 5.6, z, 8, { open: 1 }), A.smoke.push([-5.2, 6.1, z, 0.8]); // prettier-ignore
  house(A, 2.0, 1.4, 2.6, 0.8, K.brick, rf(A), 4.3, -4.2, { win: 3, rows: 2 });
  if (A.near) {
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) A.b(1.3, 0.05, 0.9, '#8a4a34|0', 3.6 + k * 0.1, 0.06 + i * 0.06 + k * 0.18, -1.6, { ry: i * 0.05 });
    for (let i = 0; i < 4; i++) A.b(0.1, 0.1, 2.0, K.rust, 4.8 + i * 0.18, 0.06, -1.2);
    A.t(0.34, 0.34, 1.0, K.rust, 3.4, 0.4, -0.1, 9, { rz: -H }); // a boiler
  }
  lamp(A, 2.8, -2.6, 1.4, K.iron);
  lamp(A, -2.7, 0.2, 1.4, K.iron);
  A.lights.push([-4.3, 0.8, 0.6, 1.4, '#ff8a3a']);
  A.near && A.l([5.3, 0, 0.2], [5.3, 3.6, 0.2], 0.08, K.white, 5);
  A.flag('flag', [5.3, 3.6, 0.2], 1.1, 0.6);
}, { berth: [[0, 7.6, 0]] }); // prettier-ignore
const pit = (A, w, z0, z1, depth, c, x = 0) => {
  // a dry dock: stepped walls round a hole in the quay
  for (const k of [1, -1]) {
    A.b(0.8, 0.1 - BED, z1 - z0, c, x + k * (w / 2 + 0.4), BED, (z0 + z1) / 2);
    A.near && A.b(0.26, -depth * 0.5 - BED, z1 - z0, K.conc2, x + k * (w / 2 - 0.13), BED, (z0 + z1) / 2);
  }
  A.b(w + 1.6, 0.1 - BED, 0.7, c, x, BED, z0 - 0.35);
};
const portal = (A, id, x, z, h, reach, c, ry = 0, s = 1) => {
  // a dock crane on four legs; the top turns
  if (A.near)
    for (const a of [1, -1]) for (const b of [1, -1]) A.l([x + a * 0.55 * s, 0.06, z + b * 0.55 * s], [x + a * 0.3 * s, h, z + b * 0.3 * s], 0.12 * s, c, 4); // prettier-ignore
  else A.b(0.9 * s, h, 0.9 * s, c, x, 0.06, z, { tw: 0.6, td: 0.6 });
  A.near && A.b(1.0 * s, 0.12, 1.0 * s, c, x, h * 0.45, z, { under: 1 });
  A.b(0.8 * s, 0.14, 0.8 * s, c, x, h, z, { under: 1 });
  A.part(id, 'turret', [x, h + 0.14, z], 'y', () => {
    A.t(0.3 * s, 0.26 * s, 0.12, K.dk, 0, 0, 0, 8);
    A.b(0.62 * s, 0.6 * s, 0.95 * s, A.C1, 0, 0.12, -0.15 * s, { tw: 0.92 });
    A.near && A.panes(0, 0.36 * s, 0.33 * s, 0.4 * s, 0.24 * s, 2, 0, K.glass);
    A.b(0.5 * s, 0.4 * s, 0.4 * s, K.dk, 0, 0.12, -0.85 * s);
    const tip = [0, 1.5 * s + reach * 0.45, reach];
    truss(A, [0, 0.4 * s, 0.3 * s], tip, 0.24 * s, c, 7, 0.26 * s);
    A.l([0, 0.7 * s, -0.4 * s], [0, 1.9 * s, -0.25 * s], 0.09 * s, c, 4);
    if (A.near) {
      A.l([0, 1.9 * s, -0.25 * s], tip, 0.03, K.dk);
      A.l([0, 1.9 * s, -0.25 * s], [0, 0.5 * s, -0.95 * s], 0.04, K.dk);
      A.l(tip, [0, 0.3 - h * 0.35, reach], 0.028, K.dk);
      A.b(0.14, 0.18, 0.14, '#e2b43c|0', 0, 0.12 - h * 0.35, reach, { under: 1 });
    }
  }, { ry }); // prettier-ignore
};
kind('yard', 'Naval dry dock', 'worldwar', { w: 12, d: 9.6, h: 5.3 }, out(5.2, (A) => {
  pit(A, 3.6, -6, 2.6, 0.95, K.conc);
  ground(A, 3.4, -6.7, 2.6, K.conc, 0.1, -4.2);
  ground(A, 3.4, -6.7, 2.6, K.conc, 0.1, 4.2);
  A.b(4.0, 1.5, 0.35, K.rust, 0, BED + 0.1, 2.75, { under: 1 }); // the gate
  A.group(() => {
    A.hull({ L: 7.4, W: 1.7, y: 0, n: 11, draft: 0.1, rows: [[-0.1], [0.45, K.weed], [0.58, K.dk], [0.95, K.grey]], deck: K.dgrey, sb: 0.25, ss: 0, rb: 0.35, rs: 0.1, sw: 0.7, sl: 0.3 }); // prettier-ignore
    A.b(0.9, 0.55, 1.1, K.grey, 0, 0.95, 0.9);
    A.b(0.7, 0.3, 1.8, '#8a4a34|0', 0, 0.95, -1.0);
    if (A.near) A.t(0.24, 0.22, 0.6, '#8a4a34|0', 0, 1.2, -0.6, 9, { in: 0.1 }), A.t(0.32, 0.32, 0.12, K.grey2, 0, 1.12, 2.3, 9), A.near && [1, -1].forEach((k) => [-2.4, -0.6, 1.2].forEach((z) => A.l([k * 0.7, 0.4, z], [k * 1.75, 0.55, z], 0.08, K.oak2))); // prettier-ignore
  }, 0, -0.42, -1.9); // prettier-ignore
  portal(A, 'crane1', 2.9, -0.4, 2.3, 2.8, '#6e6248|9', -H * 0.9);
  portal(A, 'crane2', -2.9, -3.8, 2.3, 2.8, '#6e6248|9', H * 1.1);
  // the great hall in camouflage paint
  A.b(2.5, 2.4, 6.0, '#6f7464|9', -4.8, 0.1, -3.4);
  vault(A, 2.5, 6.0, 0.8, '#59604e|9', -4.8, 2.5, -3.4, 8, 0, '#6f7464|9');
  if (A.near) {
    for (const [z, w] of [[-5.2, 1.1], [-3.2, 0.9], [-1.4, 0.8]]) A.panes(-3.54, 0.1, z, w, 2.3, 1, H, '#565c48|9'); // prettier-ignore
    for (let i = 0; i < 6; i++) A.panes(-3.53, 1.6, -5.9 + i * 0.98, 0.7, 0.36, 3, H);
    A.panes(-4.8, 0.1, -0.385, 1.7, 1.7, 1, 0, K.dk);
    A.b(2.1, 0.3, 0.05, A.C1, -4.8, 1.95, -0.39);
  }
  A.b(1.6, 1.0, 2.6, K.conc, 5.0, 0.1, -4.9);
  A.near && A.panes(4.19, 0.5, -4.9, 2.2, 0.28, 7, -H);
  if (A.near) {
    for (let i = 0; i < 4; i++) A.b(0.9, 0.06, 1.5, K.rust, 4.9, 0.1 + i * 0.07, -2.4 + (i % 2) * 0.06);
    for (let i = 0; i < 3; i++) A.z(0.1, 0.06, 1.7, K.grey2, 4.5 + i * 0.3, 0.22, -1.1, 7);
    for (const x of [-3.6, 3.6]) for (const z of [2.3]) bollard(A, x, z, 0.1, K.dk);
    A.b(0.05, 0.06, 8.5, K.steel, 2.35, 0.1, -2);
    A.b(0.05, 0.06, 8.5, K.steel, -2.35, 0.1, -2);
  }
  A.near && A.l([5.6, 0.1, 1.8], [5.6, 3.8, 1.8], 0.08, K.steel, 5);
  A.flag('flag', [5.6, 3.8, 1.8], 1.1, 0.6);
  A.lights.push([2.6, 1.5, -2, 1, '#ffe2b0'], [-2.6, 1.5, 0.4, 1, '#ffe2b0'], [-4.8, 1.2, 0.3, 0.8, '#ffc070']);
}), { berth: [[0, 12.8, 0]] }); // prettier-ignore
kind('yard', 'Great shipyard', 'modern', { w: 13.9, d: 12.1, h: 8 }, out(4.6, (A) => {
  pit(A, 5.0, -5.5, 3.4, 0.95, K.conc);
  ground(A, 2.7, -8, 3.4, K.conc, 0.1, -5.6);
  ground(A, 2.7, -8, 3.4, K.conc, 0.1, 5.6);
  // a ship put together from big blocks, one still missing
  A.group(() => {
    A.hull({ L: 8, W: 2.9, y: 0, n: 11, draft: 0.1, rows: [[-0.1], [0.5, K.weed], [1.25, A.C1], [1.4, K.white]], deck: '#8b6a57|0', bul: 0, sb: 0.2, ss: 0, rb: 0.4, rs: 0, sw: 0.86, sl: 0.4, p: 2.5 }); // prettier-ignore
    A.b(2.2, 1.7, 1.0, K.white, 0, 1.4, -2.7);
    if (A.near) for (let k = 0; k < 4; k++) A.panes(0, 1.75 + k * 0.3, -2.19, 1.9, 0.14, 8, 0, k === 3 ? K.glass : K.win); // prettier-ignore
    for (const z of [0.2, 1.5]) A.b(2.0, 0.35, 1.0, '#8a4a34|0', 0, 1.4, z);
  }, 0, -0.42, -0.9); // prettier-ignore
  // the giant gantry that strides over the dock
  const y = 7.0,
    z = 1.4;
  A.b(8.9, 0.7, 0.9, A.C1, 0, y, z, { under: 1 });
  A.near && A.b(8.92, 0.2, 0.92, K.white, 0, y + 0.26, z, { under: 1 });
  for (const b of [1, -1]) A.l([4.0, 0.1, z + b * 1.1], [4.0, y, z + b * 0.35], 0.3, A.C1, 4), A.l([-4.0, 0.1, z + b * 0.9], [-4.0, y, z + b * 0.15], 0.24, A.C1, 4); // prettier-ignore
  if (A.near) for (const k of [1, -1]) A.b(0.34, 0.25, 2.8, K.dk, k * 4.0, 0.1, z), A.l([k * 4, 2.6, z - 0.7], [k * 4, 2.6, z + 0.7], 0.14, A.C1, 4); // prettier-ignore
  A.part('trolley', 'turret', [1.0, y + 0.7, z], 'y', () => {
    A.b(1.0, 0.35, 1.1, K.white, 0, 0, 0);
    if (A.near) for (const a of [0.8, -0.8]) for (const b of [0.6, -0.6]) A.l([a * 0.5, 0, b], [a, -3.6, b * 0.8], 0.035, K.dk);
    A.b(2.0, 0.8, 1.0, '#8a4a34|0', 0, -4.4, 0, { under: 1 }); // the block it carries
  });
  // the building hall
  A.b(5.6, 3.3, 2.4, K.white2, 0, 0.1, -7.2);
  A.b(5.7, 0.4, 2.5, A.C1, 0, 3.4, -7.2);
  if (A.near) for (const x of [-1.75, 0, 1.75]) A.panes(x, 0.1, -5.985, 1.5, 2.5, 1, 0, x ? '#7f8b92|9' : K.dk);
  for (const [x, h] of [[-5.8, 1.6], [5.8, 1.1]]) { A.b(1.8, h, 4.2, K.white, x, 0.1, -5.4); if (A.near) { A.panes(x - Math.sign(x) * 0.912, 0.55, -5.4, 3.7, 0.26, 10, -Math.sign(x) * H, K.glass); h > 1.3 && A.panes(x - Math.sign(x) * 0.912, 1.1, -5.4, 3.7, 0.26, 10, -Math.sign(x) * H); } } // prettier-ignore
  portal(A, 'crane', -5.6, -1.4, 2.5, 3.0, '#e2b43c|0', H * 0.9);
  if (A.near) for (let i = 0; i < 4; i++) A.b(1.0, 0.5 + (i % 2) * 0.3, 0.9, ['#8a4a34|0', '#9aa5ab|0'][i % 2], 5.7, 0.1, -2.4 + i * 1.3, { ry: 0.05 * i }); // prettier-ignore
  A.lights.push([4, 2.5, 1.4, 1, '#eef4ff'], [-4, 2.5, 1.4, 1, '#eef4ff'], [0, 1.5, -5.5, 1, '#ffe2b8']);
  A.near && A.l([-6.5, 0.1, 2.8], [-6.5, 3.8, 2.8], 0.07, K.steel, 5);
  A.flag('flag', [-6.5, 3.8, 2.8], 1.1, 0.6);
}), { berth: [[0, 13.2, 0]] }); // prettier-ignore
const robot = (A, id, x, z, k, y0 = 0.1, tone = 'cyan', s = 1) =>
  A.part(id, 'turret', [x, y0, z], 'y', () => {
    // a two-boned arm with a tool that shines
    A.t(0.36 * s, 0.28 * s, 0.35 * s, FW, 0, 0, 0, 9);
    A.near && A.t(0.37 * s, 0.35 * s, 0.09 * s, A.C1, 0, 0.05 * s, 0, 9, { open: 1 });
    A.l([0, 0.3 * s, 0], [0, 1.9 * s, -0.45 * s], 0.28 * s, FW, 6);
    A.ball(0.21 * s, FD, 0, 1.9 * s, -0.45 * s, [1, 1, 1], 7, 5);
    A.l([0, 1.9 * s, -0.45 * s], [0, 2.0 * s, 0.9 * s], 0.2 * s, FW, 6);
    A.l([0, 2.0 * s, 0.9 * s], [0, 1.55 * s, 1.15 * s], 0.12 * s, FD, 5);
    if (A.near) A.ball(0.09 * s, K.white, 0, 1.5 * s, 1.18 * s, [1, 1, 1], 6, 4), A.glow(NEON[tone]);
  }, { ry: k > 0 ? -H : H }); // prettier-ignore
kind('yard', 'Robot shipyard', 'future', { w: 12, d: 10.1, h: 4.3 }, out(3.6, (A) => {
  ground(A, 12, -6.6, -4.4, '#8f9aa1|0', 0.1);
  for (const k of [1, -1]) ground(A, 3.4, -4.4, 2.8, '#8f9aa1|0', 0.1, k * 4.3);
  // the hull grows out of its frames: front finished, back still a net of light
  A.group(() => {
    A.hull({ L: 5.0, W: 1.9, z: 1.5, n: 9, draft: 0.1, rows: [[-0.1], [0.4, FK], [0.9, FW], [1.0, A.C1], [1.3, FW]], deck: FD, sb: 0.12, ss: 0, rb: -0.6, rs: 0, sw: 0.98, sl: 0.9, a: 0.1, p: 1.8, b: 0.3, tumble: 0.2 }); // prettier-ignore
    A.b(1.1, 0.6, 1.8, FW, 0, 1.3, 1.0, { tw: 0.6, td: 0.7 });
    if (A.near)
      for (let i = 0; i < 6; i++) {
        const z = -1.3 - i * 0.5,
          w = 0.93 - i * 0.05;
        const P = [[-w * 0.82, 1.28], [-w, 0.6], [-w * 0.6, 0.0], [w * 0.6, 0.0], [w, 0.6], [w * 0.82, 1.28]]; // prettier-ignore
        for (let j = 0; j < 5; j++) neonLine(A, [...P[j], z], [...P[j + 1], z], 0.035, 'cyan');
        A.l([-w * 0.82, 1.28, z], [w * 0.82, 1.28, z], 0.05, FD);
      }
    if (A.near) for (const k of [1, -1]) A.l([k * 0.76, 1.28, -1], [k * 0.6, 1.28, -3.8], 0.05, FD), A.l([k * 0.55, 0.0, -1], [k * 0.45, 0.0, -3.8], 0.05, FD); // prettier-ignore
  }, 0, -0.4, -0.6); // prettier-ignore
  // two white hoops that travel along the hull
  for (const z of [-1.7, -3.4]) {
    arch(A, 2.9, 0.55, 0.34, FW, 0, 0.1, z, { n: 14, ky: 1.45 });
    if (A.near) arch(A, 2.93, 0.12, 0.05, A.C1, 0, 0.1, z, { n: 14, ky: 1.45 }), arch(A, 2.55, 0.08, 0.02, K.white, 0, 0.1, z, { n: 14, ky: 1.45 }), A.glow(NEON.cyan); // prettier-ignore
  }
  robot(A, 'arm1', 2.9, 0.4, 1);
  robot(A, 'arm2', -2.9, 0.4, -1);
  robot(A, 'arm3', 2.9, 2.0, 1);
  robot(A, 'arm4', -2.9, 2.0, -1);
  // control house and stores of plates
  A.b(5.0, 1.5, 1.6, FW, 0, 0.1, -5.6, { tw: 0.94, td: 0.85 });
  A.near && A.panes(0, 0.85, -4.87, 4.2, 0.35, 1, 0, K.glass);
  A.near && (A.panes(0, 0.45, -4.83, 4.4, 0.06, 1, 0, K.white), A.glow(NEON.cyan));
  A.near && A.bar(0, -5.6, 1.6, 1.2, 1.61, A.C1);
  for (const k of [1, -1]) {
    A.t(0.8, 0.72, 1.9, FW, k * 4.9, 0.1, -3.4, 12);
    A.near && A.t(0.81, 0.79, 0.25, A.C1, k * 4.9, 1.2, -3.4, 12, { open: 1 });
    for (let i = 0; i < 3; i++) pod(A, k * 5.0, 0.1, -1.6 + i * 1.3, 0.0, i % 2 ? A.C1 : A.C2);
    lift(A, k * 3.75, 0.112, -0.8, 0.06, 6.4, 'cyan');
  }
  A.lights.push([0, 2.5, -1.7, 1.2, '#7fe8ff'], [0, 2, 1.4, 0.8, '#7fe8ff'], [0, 1, -4.4, 0.7, '#7fe8ff']);
}), { berth: [[0, 11, 0]] }); // prettier-ignore
kind('yard', 'Orbital slipway', 'space', { w: 12.4, d: 12, h: 6.1 }, out(3, (A) => {
  ground(A, 12.4, -7, -3.4, K.white2, 0.1);
  for (const k of [1, -1]) A.plate([[k * 2.6, -3.4], [k * 6.0, -3.4], [k * 5.4, 1.8], [k * 4.0, 3.4], [k * 3.2, 1.8]], 0.1, 1.2, K.white2, K.white); // prettier-ignore
  // the ship hangs in the air between two rings
  A.group(() => {
    A.hull({ L: 8.2, W: 1.7, n: 11, draft: 0.45, rows: [[-0.45], [0.0, FK], [0.3, K.white], [0.38, A.C1], [0.65, K.white]], deck: K.white2, sb: 0.3, ss: 0.15, rb: 0.95, rs: 0.5, sw: 0.5, sl: 0.3, p: 1.7, b: 0.35 }); // prettier-ignore
    A.slab([[1.2, 0.65], [-2.4, 0.65], [-1.9, 1.2], [-0.7, 1.45], [0.2, 1.3]], 1.05, K.white, 0, 0.4); // prettier-ignore
    for (const k of [1, -1]) A.slab([[3.4, 0.3], [0.9, 0.2], [-3.2, 0.25], [-3.8, 0.6], [1.0, 0.5]], 0.18, K.white, k * 1.02, 0.5), A.near && neonLine(A, [k * 1.13, 0.4, 2.3], [k * 1.13, 0.42, -3.1], 0.045, 'violet'); // prettier-ignore
    if (A.near) for (const z of [2.2, 0.8, -0.6]) A.panes(0.86, 0.0, z, 0.8, 0.3, 1, H, FK), A.panes(-0.86, 0.0, z, 0.8, 0.3, 1, -H, FK);
  }, 0, 2.5, -0.2); // prettier-ignore
  for (const [i, z] of [1.6, -2.2].entries()) {
    A.part('ring' + (i + 1), 'rotor', [0, 3.0, z], 'z', () => {
      const n = A.near ? 24 : 8;
      arch(A, 3.0, 0.5, 0.32, K.white, 0, 0, 0, { n, a1: 2 * PI });
      if (A.near) {
        arch(A, 2.67, 0.12, 0.02, K.white, 0, 0, 0, { n, a1: 2 * PI });
        A.glow(NEON.violet);
        for (let q = 0; q < 6; q++) A.group(() => A.b(0.7, 0.24, 0.62, q % 2 ? A.C1 : FD, 0, 2.86, 0, { under: 1 }), 0, 0, 0, 0, 0, (q * PI) / 3 + 0.3);
      }
    });
    for (const k of [1, -1]) A.b(0.8, 2.0, 0.9, K.white, k * 3.55, 0.1, z, { tw: 0.55, td: 0.7, sx: -k * 0.15 });
  }
  if (A.near) for (const z of [2.6, 0, -2.6]) A.t(0.5, 0.4, 0.14, FD, 0, BED + 1.2, z, 10), A.t(0.34, 0.34, 0.03, K.white, 0, BED + 1.34, z, 10), A.glow(NEON.violet); // prettier-ignore
  // the command shell at the back
  A.dome(2.2, K.white, 0, 0.1, -5.3, 14, 0.85);
  if (A.near) {
    A.t(2.22, 2.14, 0.16, A.C1, 0, 0.1, -5.3, 14, { open: 1 });
    for (let i = 0; i < 5; i++) A.group(() => A.panes(0, 0.5, 2.0, 0.5, 0.42, 1, 0, K.glass), 0, 0.1, -5.3, -0.8 + i * 0.4, -0.05);
  }
  for (const k of [1, -1]) {
    A.t(0.55, 0.4, 3.4, K.white, k * 4.6, 0.1, -5.2, 10);
    A.dome(0.4, A.C1, k * 4.6, 3.5, -5.2, 10, 1.2);
    A.near && (A.t(0.505, 0.5, 0.1, K.white, k * 4.6, 1.9, -5.2, 10, { open: 1 }), A.glow(NEON.violet));
    pod(A, k * 4.7, 0.1, -1.2, 0.3 * k, A.C1);
    pod(A, k * 4.6, 0.1, 0.4, 0.0, A.C2);
  }
  A.lights.push([0, 3, 1.6, 1.4, '#c08cff'], [0, 3, -2.2, 1.4, '#c08cff'], [0, 1.4, -3, 0.8, '#c08cff']);
}), { berth: [[0, 11, 0]] }); // prettier-ignore

// ================================================================ cranes: the top is one part that turns, or a trolley
kind('crane', 'Treadwheel crane', 'medieval', { w: 2.6, d: 4.1, h: 4.8 }, (A) => {
  ground(A, 2.6, -1.8, 0.9, st(A), 0.12);
  // a timber house on a post; two big wheels in which men walk
  A.t(0.7, 0.55, 0.7, st(A), 0, 0.12, -0.4, 9);
  A.part('crane', 'turret', [0, 0.8, -0.4], 'y', () => {
    A.b(1.3, 0.12, 1.7, K.oak2, 0, 0, -0.1, { under: 1 });
    A.b(1.1, 1.3, 1.3, K.oak, 0, 0.12, -0.2, { tw: 0.95 });
    roof(A, 1.15, 1.45, 1.1, rf(A), 0, 1.4, -0.2, { wall: K.oak, ov: 0.18 });
    for (const k of [1, -1]) {
      if (A.near) {
        A.group(() => { A.t(0.74, 0.74, 0.3, K.pale, 0, 0, 0, 12, { open: 1 }); A.t(0.66, 0.66, 0.02, K.oak2, 0, 0.15, 0, 12); for (let i = 0; i < 3; i++) A.b(1.4, 0.05, 0.07, K.pale, 0, 0.28, 0, { ry: (i * PI) / 3 }); }, k * 0.58, 0.78, -0.2, 0, 0, -k * H); // prettier-ignore
      } else A.group(() => A.t(0.74, 0.74, 0.3, K.pale, 0, 0, 0, 12), k * 0.58, 0.78, -0.2, 0, 0, -k * H);
    }
    A.l([0, 1.0, 0.4], [0, 3.9, 2.4], 0.2, K.spar, 5); // the arm
    A.l([0, 2.5, -0.1], [0, 3.6, 2.15], 0.1, K.spar, 4);
    if (A.near) {
      A.t(0.13, 0.13, 0.14, K.oak2, -0.07, 3.85, 2.42, 8, { rz: -H });
      A.l([0.0, 3.9, 2.52], [0.0, 1.4, 2.52], 0.03, K.rope);
      A.l([0, 1.6, 0.2], [0, 3.95, 2.35], 0.025, K.rope);
      A.b(0.42, 0.34, 0.42, K.pale, 0, 1.0, 2.52, { under: 1 });
      A.l([0.2, 1.34, 2.72], [0, 1.6, 2.52], 0.025, K.rope);
      A.l([-0.2, 1.34, 2.32], [0, 1.6, 2.52], 0.025, K.rope);
      A.b(0.5, 0.45, 0.03, A.C1, 0, 0.55, 0.46);
    }
  });
  crate(A, 0.9, 0.5, 0.36, 0.12);
  cask(A, -0.9, 0.5, 0.12);
  cask(A, -0.95, 0.15, 0.12);
  A.lights.push([0.5, 1.3, 0.6, 0.5, '#ffb45a']);
});
kind('crane', 'Dock crane', 'gunpowder', { w: 2.9, d: 4.3, h: 4 }, (A) => {
  const S = st(A);
  ground(A, 2.8, -2, 1, S, 0.12);
  // a round stone tower carries a copper-hooded arm
  A.t(0.95, 0.78, 1.9, S, 0, 0.12, -0.7, 12);
  A.near && A.t(0.86, 0.86, 0.12, K.stone2, 0, 1.95, -0.7, 12);
  A.near &&
    (A.panes(0, 0.12, 0.215, 0.44, 0.7, 1, 0, K.oak2), A.panes(0.86, 0.95, -0.7, 0.2, 0.26, 1, H), A.panes(-0.86, 0.95, -0.7, 0.2, 0.26, 1, -H));
  A.part('crane', 'turret', [0, 2.07, -0.7], 'y', () => {
    A.t(0.72, 0.68, 0.6, K.oak, 0, 0, 0, 10);
    A.t(0.82, 0.06, 0.95, rf(A), 0, 0.6, 0, 10);
    A.near && A.ball(0.09, K.gold, 0, 1.58, 0, [1, 1, 1], 6, 4);
    A.slab([[0.3, 0.1], [2.7, 1.55], [2.8, 1.85], [2.55, 1.95], [0.3, 0.75]], 0.3, A.W1, 0, 0.8); // prettier-ignore
    if (A.near) {
      A.t(0.15, 0.15, 0.2, K.iron, -0.1, 1.72, 2.72, 8, { rz: -H });
      A.l([0, 1.7, 2.86], [0, -0.6, 2.86], 0.035, K.rope);
      A.t(0.14, 0.14, 0.36, K.oak, 0, -1.0, 2.86, 8);
      A.l([0, 0.3, -0.7], [0, -0.1, -1.1], 0.07, K.spar);
    }
  });
  if (A.near) {
    A.t(0.14, 0.18, 0.45, K.oak2, 0.95, 0.12, 0.5, 8); // the winding post
    for (let i = 0; i < 4; i++) A.group(() => A.b(1.0, 0.05, 0.05, K.pale, 0, 0, 0, { under: 1 }), 0.95, 0.42, 0.5, (i * PI) / 4);
    for (let i = 0; i < 6; i++) A.ball(0.09, K.black, -0.95 + (i % 3) * 0.17, 0.2 + (i > 2 ? 0.14 : 0), 0.6 - (i > 2 ? 0.05 : 0), [1, 1, 1], 6, 4);
  }
  bollard(A, 1.2, 0.85, 0.12);
  bollard(A, -1.2, 0.85, 0.12);
  A.lights.push([0, 1.2, 0.5, 0.5, '#ffb45a']);
});
kind('crane', 'Hammerhead crane', 'industrial', { w: 2.8, d: 7.1, h: 7 }, (A) => {
  ground(A, 2.8, -2, 1, K.brick, 0.12);
  // an iron tower with a long level arm, a counterweight and a steam winch
  const c = '#7a3b2e|0',
    h = 4.7;
  if (A.near) {
    for (const a of [1, -1]) for (const b of [1, -1]) A.l([a * 0.95, 0.12, -0.5 + b * 0.95], [a * 0.42, h, -0.5 + b * 0.42], 0.13, c, 4); // prettier-ignore
    for (let i = 0; i < 4; i++) {
      const y0 = 0.2 + i * 1.1,
        y1 = y0 + 1.1,
        w = (y) => 0.95 - (0.53 * (y - 0.12)) / (h - 0.12);
      for (let s = 0; s < 4; s++) A.group(() => { const u = i % 2 ? 1 : -1; A.l([-u * w(y0), y0, w(y0)], [u * w(y1), y1, w(y1)], 0.06, c); A.l([u * w(y0), y0, w(y0)], [-u * w(y1), y1, w(y1)], 0.06, c); }, 0, 0, -0.5, s * H); // prettier-ignore
    }
  } else A.b(1.9, h, 1.9, c, 0, 0.12, -0.5, { tw: 0.45, td: 0.45 });
  A.part('crane', 'turret', [0, h, -0.5], 'y', () => {
    A.t(0.62, 0.62, 0.16, K.iron, 0, 0, 0, 10);
    truss(A, [0, 0.5, -2.2], [0, 0.5, 4.6], 0.6, c, 11, 0.55);
    A.b(0.85, 0.8, 0.8, K.iron, 0, 0.1, -2.1, { under: 1 }); // the weight
    A.b(0.8, 0.7, 0.9, A.C1, 0, 0.8, -0.9);
    A.near && A.b(0.92, 0.07, 1.0, K.black, 0, 1.5, -0.9, { under: 1 });
    A.near && A.panes(0, 0.98, -0.44, 0.6, 0.3, 3, 0);
    A.t(0.09, 0.08, 0.9, K.black, 0.25, 1.4, -1.1, 7, { in: 0.05 });
    A.l([0, 0.75, 0.4], [0, 2.0, 0.1], 0.1, c, 4);
    if (A.near) {
      A.l([0, 2.0, 0.1], [0, 0.8, 3.9], 0.04, K.black);
      A.l([0, 2.0, 0.1], [0, 0.8, -2.0], 0.04, K.black);
      A.b(0.7, 0.2, 0.5, K.iron, 0, 0.02, 3.4, { under: 1 });
      for (const k of [1, -1]) A.l([k * 0.12, 0.1, 3.4], [k * 0.12, -2.2, 3.4], 0.03, K.black);
      A.b(0.4, 0.2, 0.25, A.C1, 0, -2.4, 3.4, { under: 1 });
      A.t(0.05, 0.1, 0.24, K.black, 0, -2.62, 3.4, 6);
    }
  });
  A.smoke.push([0.25, h + 2.35, -1.6, 0.25]);
  if (A.near) for (const x of [-0.95, 0.95]) (A.b(0.3, 0.25, 0.3, K.stone, x, 0.12, 0.45), A.b(0.3, 0.25, 0.3, K.stone, x, 0.12, -1.45));
  A.lights.push([0, 1.5, 0.8, 0.6, '#ffc070']);
});
kind('crane', 'Harbor crane', 'worldwar', { w: 2.8, d: 5.6, h: 6.7 }, (A) => {
  ground(A, 2.8, -2, 1, K.conc, 0.1);
  if (A.near) for (const x of [-0.85, 0.85]) A.b(0.08, 0.05, 3.0, K.steel, x, 0.1, -0.5);
  portal(A, 'crane', 0, -0.5, 2.6, 4.0, '#5f6f62|9', 0, 1.35);
  if (A.near) for (const a of [1, -1]) for (const b of [1, -1]) A.b(0.24, 0.2, 0.4, K.dk, a * 0.75, 0.1, -0.5 + b * 0.75); // prettier-ignore
  crate(A, 1.15, 0.7, 0.4, 0.1, '#5b6144|1');
  crate(A, -1.1, 0.6, 0.34, 0.1, '#5b6144|1');
  A.lights.push([0, 2.4, 0.2, 0.8, '#ffe2b0']);
});
kind('crane', 'Container crane', 'modern', { w: 3.4, d: 10.6, h: 8.1 }, (A) => {
  ground(A, 3.4, -3.4, 1.4, K.conc, 0.1);
  const c = A.C1,
    X = 1.2;
  // four tall legs, a boom far out over the ship, an A-frame that holds it
  for (const k of [1, -1]) {
    A.b(0.26, 5.4, 0.28, c, k * X, 0.3, 0.9);
    A.b(0.26, 5.4, 0.28, c, k * X, 0.3, -2.6);
    A.near && A.b(0.34, 0.22, 0.8, K.dk, k * X, 0.1, 0.9);
    A.near && A.b(0.34, 0.22, 0.8, K.dk, k * X, 0.1, -2.6);
    A.b(0.2, 0.26, 3.4, c, k * X, 2.6, -0.85, { under: 1 });
    A.near && A.l([k * X, 2.8, 0.8], [k * X, 5.5, -2.5], 0.13, c, 4);
    A.l([k * X * 0.9, 5.7, 0.9], [k * 0.3, 7.9, 0.4], 0.16, c, 4);
    A.near && A.l([k * X * 0.9, 5.7, -2.5], [k * 0.3, 7.9, 0.4], 0.1, c, 4);
    A.b(0.16, 0.34, 10.6, c, k * 0.42, 5.6, 1.7, { under: 1 }); // the boom
    if (A.near) A.l([k * 0.3, 7.85, 0.4], [k * 0.42, 5.95, 6.6], 0.06, c), A.l([k * 0.3, 7.85, 0.4], [k * 0.42, 5.95, 3.6], 0.06, c), A.b(0.18, 0.12, 10.62, K.white, k * 0.42, 5.94, 1.7); // prettier-ignore
  }
  for (const z of [0.9, -2.6]) A.b(2.6, 0.26, 0.24, c, 0, 5.35, z, { under: 1 });
  A.near && A.b(0.8, 0.12, 0.12, c, 0, 7.85, 0.4, { under: 1 });
  if (A.near) for (let i = 0; i < 7; i++) A.b(0.8, 0.08, 0.1, c, 0, 5.62, -3.2 + i * 1.65, { under: 1 });
  A.b(1.1, 0.75, 1.5, K.white, 0, 5.96, -2.6);
  A.part('trolley', 'turret', [0, 5.55, 4.6], 'y', () => {
    A.b(0.66, 0.18, 0.7, K.dk, 0, 0, 0, { under: 1 });
    A.b(0.4, 0.42, 0.36, K.white, 0.0, -0.46, -0.6, { under: 1 });
    if (A.near) {
      A.panes(0, -0.4, -0.415, 0.34, 0.26, 1, 0, K.glass);
      for (const a of [0.2, -0.2]) for (const b of [0.25, -0.25]) A.l([a, 0, b], [a, -2.4, b * 1.5], 0.025, K.dk); // prettier-ignore
      A.b(0.5, 0.1, 1.15, '#e2b43c|0', 0, -2.48, 0, { under: 1 });
    }
    A.group(() => container(A, 0, -2.95, 0, 0, 2), 0, 0, 0);
  });
  if (A.near) (A.b(0.14, 0.14, 0.14, K.white, 0, 7.97, 0.4), A.glow(NEON.red));
  A.near && container(A, 0.3, 0.1, -0.8, 0, 1);
  A.near && container(A, -0.35, 0.1, -0.8, 0, 0);
  A.lights.push([0, 5.0, 0.8, 1, '#eef4ff'], [0, 5.0, -2.4, 0.6, '#eef4ff']);
});
kind('crane', 'Robot crane', 'future', { w: 2.8, d: 5.2, h: 5.6 }, (A) => {
  ground(A, 2.8, -2, 1, '#8f9aa1|0', 0.1);
  lift(A, 0.95, 0.112, -0.5, 0.06, 2.8, 'cyan');
  lift(A, -0.95, 0.112, -0.5, 0.06, 2.8, 'cyan');
  A.t(0.85, 0.7, 0.4, FD, 0, 0.1, -0.7, 12);
  A.part('crane', 'turret', [0, 0.5, -0.7], 'y', () => {
    A.near && (A.t(0.72, 0.72, 0.06, K.white, 0, 0, 0, 12, { open: 1 }), A.glow(NEON.cyan));
    // one white curved arm like a swan's neck
    const n = A.near ? 9 : 4,
      f = free(),
      P = (i) => {
        const v = i / n,
          q = v * 2.35;
        return [-0.9 + 2.55 * (1 - Math.cos(q)) * 0.9 + 0.35, 0.05 + 4.9 * Math.sin(q * 0.72 + 0.0) * 1.0, 0.62 * (1 - v * 0.62)];
      }, // z, y, thickness
      W = (i) => 0.55 * (1 - (i / n) * 0.55);
    for (let i = 0; i < n; i++) {
      const [z0, y0, t0] = P(i),
        [z1, y1, t1] = P(i + 1),
        d = Math.hypot(z1 - z0, y1 - y0),
        nz = -(y1 - y0) / d,
        ny = (z1 - z0) / d,
        c = (z, y, t, s, k, w) => [k * w, y + ny * t * 0.5 * s, z + nz * t * 0.5 * s, i, s];
      const a = [W(i), W(i + 1)].map((w) => w / 2);
      const q = (s0, k0, s1, k1) => f.quad(c(z0, y0, t0, s0, k0, a[0]), c(z0, y0, t0, s1, k1, a[0]), c(z1, y1, t1, s1, k1, a[1]), c(z1, y1, t1, s0, k0, a[1])); // prettier-ignore
      q(1, 1, 1, -1);
      q(-1, -1, -1, 1);
      q(-1, 1, 1, 1);
      q(1, -1, -1, -1);
    }
    A.mesh(f, FW);
    if (A.near) for (let i = 1; i < n - 1; i++) { const [z0, y0] = P(i), [z1, y1] = P(i + 1); for (const k of [1, -1]) neonLine(A, [k * (W(i) / 2 + 0.01), y0, z0], [k * (W(i + 1) / 2 + 0.01), y1, z1], 0.05, 'cyan'); } // prettier-ignore
    const [tz, ty] = P(n);
    A.t(0.3, 0.3, 0.3, A.C1, 0, ty - 0.35, tz, 9);
    A.near && A.l([0, ty - 0.35, tz], [0, ty - 1.5, tz], 0.06, FK, 4);
    A.near && A.b(0.55, 0.12, 0.9, FD, 0, ty - 1.6, tz, { under: 1 });
    pod(A, 0, ty - 2.03, tz, 0, A.C1);
    A.b(0.7, 0.8, 0.8, A.C1, 0, 0.1, -0.85, { tw: 0.7, td: 0.7 });
  });
  pod(A, 0.95, 0.12, 0.3, 0.2, A.C2);
  A.lights.push([0, 1.4, 0.4, 0.8, '#7fe8ff']);
});
kind('crane', 'Gravity lift', 'space', { w: 4.2, d: 4.9, h: 5.9 }, (A) => {
  ground(A, 4.2, -2.2, 0.8, K.white2, 0.1);
  // two horns lean out over the water; the load floats in the light between them
  for (const k of [1, -1]) {
    A.slab([[-1.5, 0.1], [-0.3, 0.1], [0.4, 2.2], [1.5, 4.4], [2.7, 5.9], [1.1, 5.0], [-0.6, 2.8]], 0.42, K.white, k * 1.55, 0.55); // prettier-ignore
    if (A.near) {
      neonLine(A, [k * 1.33, 0.4, -0.5], [k * 1.36, 2.4, 0.0], 0.06, 'violet');
      neonLine(A, [k * 1.36, 2.4, 0.0], [k * 1.42, 5.1, 1.75], 0.06, 'violet');
      A.slab([[-1.05, 0.95], [0.02, 0.95], [0.15, 1.35], [-0.95, 1.35]], 0.42, A.C1, k * 1.555, 1); // prettier-ignore
    }
  }
  A.b(3.4, 0.5, 1.3, K.white, 0, 0.1, -1.0, { tw: 0.9, td: 0.7 });
  A.t(0.8, 0.7, 0.2, FD, 0, BED + 1.15, 1.6, 12);
  if (A.near) A.t(0.55, 0.55, 0.04, K.white, 0, BED + 1.35, 1.6, 12), A.glow(NEON.violet), arch(A, 0.95, 0.1, 0.1, K.white, 0, 4.7, 1.6, { n: 16, a1: 2 * PI }); // prettier-ignore
  A.part('load', 'rotor', [0, 2.6, 1.6], 'y', () => {
    A.b(1.0, 0.8, 1.5, K.white, 0, -0.4, 0, { under: 1, tw: 0.86, td: 0.92 });
    A.near && A.b(1.03, 0.2, 1.53, A.C1, 0, -0.18, 0, { under: 1, tw: 0.96, td: 0.98 });
    if (A.near) for (const y of [-0.75, 0.75]) A.t(0.9, 0.9, 0.05, K.white, 0, y, 0, 16, { open: 1 }), A.glow(NEON.violet), A.t(0.9, 0.86, 0.01, K.white, 0, y + 0.05, 0, 16, { open: 1 }), A.glow(NEON.violet); // prettier-ignore
  });
  A.lights.push([0, 1.6, 1.6, 1.2, '#c08cff'], [0, 4.6, 1.6, 0.8, '#c08cff']);
});

// ================================================================ lighthouses: the part 'lamp' turns and shines along +z
const rocks = (A, r = 1.7) => {
  if (!A.near) return A.t(r, r * 0.75, 0.5 - BED, '#8d9290|10', 0, BED, 0, 8);
  A.t(r * 1.05, r * 0.72, 0.4 - BED, '#7f8583|10', 0, BED, 0, 9);
  for (let i = 0; i < 7; i++) {
    const q = i * 0.9 + 0.3,
      s = 0.35 + ((i * 37) % 10) * 0.035;
    A.b(
      s * 1.5,
      0.9 + (i % 3) * 0.2,
      s * 1.3,
      i % 2 ? '#8d9290|10' : '#777f80|10',
      Math.sin(q) * r * 0.95,
      BED + 0.4 + (i % 2) * 0.25,
      Math.cos(q) * r * 0.95,
      { ry: i * 1.7, tw: 0.6, td: 0.55 },
    );
  }
};
const lens = (A, y, r, c = K.win, neon = null) =>
  A.part('lamp', 'rotor', [0, y, 0], 'y', () => {
    A.t(r * 0.5, r * 0.5, r * 1.3, K.dk, 0, 0, 0, 6);
    for (const k of [1, -1]) A.group(() => { A.z(r * 0.62, r * 0.7, 0.05, c, 0, r * 0.65, r * 0.45, 9); A.glow(neon ? NEON[neon] : [2.2, 1.6, 0.8]); }, 0, 0, 0, k > 0 ? 0 : PI); // prettier-ignore
  }); // prettier-ignore
const glasshouse = (A, y, r, h, c, top, n = 8) => {
  // gallery with rail, thin bars round the light, a cap
  A.t(r * 1.5, r * 1.62, 0.14, c, 0, y - 0.14, 0, 12);
  if (A.near) {
    round(A, r * 1.52, 10, (x, z) => A.l([x, y, z], [x, y + 0.24, z], 0.03, K.iron));
    A.t(r * 1.54, r * 1.54, 0.035, K.iron, 0, y + 0.22, 0, 14, { open: 1 });
    round(A, r, n, (x, z) => A.l([x, y, z], [x, y + h, z], 0.045, K.iron));
  } else A.t(r * 0.8, r * 0.8, h, K.win, 0, y, 0, 8, { open: 1 });
  A.t(r * 1.2, 0.05, h * 0.75, top, 0, y + h, 0, n);
  A.near && A.ball(0.07, K.gold, 0, y + h * 1.78, 0, [1, 1, 1], 6, 4);
  A.lights.push([0, y + h * 0.5, 0, 2.2, '#ffd890']);
};
const BEAM = { beam: true };
kind('light', 'Beacon tower', 'medieval', { w: 4.1, d: 3.7, h: 5.5 }, (A) => {
  const S = st(A);
  rocks(A);
  A.b(1.9, 0.5, 1.9, S, 0, 0.35, 0, { tw: 0.86, td: 0.86 });
  A.b(1.55, 3.3, 1.55, S, 0, 0.8, 0, { tw: 0.88, td: 0.88 });
  A.b(1.7, 0.25, 1.7, S, 0, 4.0, 0, { tw: 1.05, td: 1.05, under: 1 });
  teeth(A, 1.78, 1.78, 4.25, S, 0, 0, 0.27, 0.24);
  if (A.near) {
    A.panes(0, 0.85, 0.79, 0.42, 0.7, 1, 0, K.oak2);
    for (const [y, q] of [[1.9, 0], [2.9, H], [2.4, -H], [3.2, 0], [2.2, PI]]) A.panes(Math.sin(q) * 0.76, y, Math.cos(q) * 0.76, 0.14, 0.32, 1, q); // prettier-ignore
    A.b(0.62, 1.2, 0.03, A.S1, 0, 2.6, 0.74 + 0.005, { tz: 0, sz: -0.05 });
  }
  // an iron basket with a wood fire
  A.t(0.12, 0.12, 0.5, K.iron, 0, 4.25, 0, 6);
  A.t(0.28, 0.5, 0.42, K.iron, 0, 4.7, 0, 9, { in: 0.14 });
  if (A.near) for (let i = 0; i < 5; i++) A.group(() => A.l([-0.3, 0, 0], [0.25, 0.42, 0], 0.09, i % 2 ? K.oak2 : '#6e5138|12', 4), 0, 5.0, 0, i * 1.25);
  if (A.near) A.ball(0.26, K.win, 0, 5.1, 0, [1, 0.8, 1], 7, 4);
  A.wounds.flames.push([0, 5.1, 0, 1.1]);
  A.smoke.push([0, 5.8, 0, 0.5]);
  A.lights.push([0, 5.5, 0, 2.5, '#ff9a40']);
}, { fire: [0, 5.1, 0, 1.1] }); // prettier-ignore
kind('light', 'Lantern tower', 'gunpowder', { w: 4.1, d: 3.7, h: 6.3 }, (A) => {
  rocks(A);
  A.t(1.15, 1.05, 0.4, K.stone2, 0, 0.35, 0, 8);
  A.t(0.92, 0.55, 4.1, PLAST, 0, 0.7, 0, 8);
  // rings of the kingdom's colour round the shaft
  for (const [y, h] of [[1.8, 0.75], [3.4, 0.7]]) { const r = (v) => 0.92 - (0.37 * (v - 0.7)) / 4.1 + 0.012; A.t(r(y), r(y + h), h, A.p.c1 + '|3', 0, y, 0, 8, { open: 1 }); } // prettier-ignore
  if (A.near) {
    A.group(() => { A.panes(0, 0.72, 0.87, 0.4, 0.66, 1, 0, K.oak2); A.b(0.56, 0.08, 0.3, K.stone2, 0, 1.4, 0.88); }, 0, 0, 0, PI / 8); // prettier-ignore
    for (const [y, q, r] of [[2.7, 1, 0.72], [4.2, 1, 0.6], [2.7, 5, 0.72], [4.2, -3, 0.6]]) A.panes(Math.sin((q * PI) / 8) * r * 0.95, y, Math.cos((q * PI) / 8) * r * 0.95, 0.18, 0.28, 1, (q * PI) / 8); // prettier-ignore
  }
  glasshouse(A, 4.95, 0.42, 0.7, K.stone2, rf(A));
  lens(A, 5.0, 0.28);
}, BEAM); // prettier-ignore
kind('light', 'Lighthouse', 'industrial', { w: 4.4, d: 4.1, h: 8.3 }, (A) => {
  rocks(A, 1.9);
  // tall, slim, banded in red and white (or the kingdom's colour), the keeper's cottage at its foot
  const R = (y) => 0.86 - 0.42 * Math.pow(y / 6.4, 0.75),
    c = [K.white.replace('|0', '|3'), A.p.c1 + '|3'];
  for (let i = 0; i < 6; i++) A.t(R(i * 1.066), R((i + 1) * 1.066), 1.066, c[i % 2], 0, 0.4 + i * 1.066, 0, 14, { open: 1 });
  if (A.near) {
    A.panes(0, 0.42, 0.87, 0.4, 0.66, 1, 0, K.oak2);
    for (const [i, y] of [1.9, 3.3, 4.7, 6.0].entries()) A.panes(0, y, R(y - 0.4) + 0.02, 0.15, 0.26, 1, 0), i;
  }
  A.group(() => house(A, 1.2, 0.7, 1.5, 0.55, PLAST, rf(A), 0, 0, { win: 2, y: 0 }), 1.4, 0.4, -0.5);
  A.t(0.12, 0.1, 0.6, K.brick, 1.4, 1.3, -1.0, 5, { in: 0.06 });
  A.smoke.push([1.4, 1.95, -1.0, 0.22]);
  glasshouse(A, 6.94, 0.45, 0.75, K.iron, K.iron);
  lens(A, 7.0, 0.32);
  A.lights.push([1.4, 0.9, 0.5, 0.4, '#ffb45a']);
}, BEAM); // prettier-ignore
kind('light', 'Signal tower', 'worldwar', { w: 4.4, d: 4.1, h: 7.7 }, (A) => {
  rocks(A, 1.9);
  // a concrete shaft with fins, a look-out room, radar and horns
  A.b(1.9, 0.8, 1.9, K.conc, 0, 0.35, 0);
  A.t(0.62, 0.5, 4.6, K.conc, 0, 1.1, 0, 8);
  for (let i = 0; i < 4; i++) A.group(() => A.slab([[0.45, 1.1], [1.0, 1.1], [0.6, 4.6], [0.4, 5.2]], 0.2, K.conc2), 0, 0, 0, i * H + PI / 4); // prettier-ignore
  A.near && A.t(0.585, 0.56, 0.5, A.C1, 0, 2.6, 0, 8, { open: 1 });
  A.t(0.6, 1.05, 0.4, K.conc, 0, 5.3, 0, 8);
  A.t(1.05, 1.05, 0.6, K.conc2, 0, 5.7, 0, 8);
  A.t(1.18, 1.1, 0.14, K.conc, 0, 6.3, 0, 8);
  if (A.near) round(A, 0.985, 8, (x, z, q) => A.panes(x, 5.86, z, 0.66, 0.26, 3, q), 0.5), A.panes(0, 0.35, 0.965, 0.5, 0.65, 1, 0, K.dk); // prettier-ignore
  A.part('radar', 'rotor', [0.55, 6.44, -0.4], 'y', () => {
    A.l([0, 0, 0], [0, 0.6, 0], 0.07, K.grey2, 4);
    A.b(0.95, 0.45, 0.05, K.dk, 0, 0.55, 0.05, { sz: 0.12, tw: 0.8, under: 1 });
  });
  A.near && [0.2, -0.25].forEach((x) => A.z(0.05, 0.2, 0.55, '#b0382c|0', x - 0.3, 6.6, 0.45, 8));
  A.l([-0.55, 6.44, -0.4], [-0.55, 7.7, -0.4], 0.05, K.steel, 4);
  A.part('lamp', 'rotor', [0, 6.44, 0.05], 'y', () => {
    A.t(0.22, 0.2, 0.2, K.grey2, 0, 0, 0, 8);
    A.z(0.28, 0.33, 0.4, K.grey, 0, 0.5, -0.2, 10);
    A.z(0.3, 0.3, 0.02, K.white, 0, 0.5, 0.2, 10);
    A.glow([2.0, 1.8, 1.3]);
  });
  A.lights.push([0, 6.9, 0.4, 2, '#fff0d0'], [0, 5.9, 0, 0.6, '#ffc070']);
}, BEAM); // prettier-ignore
kind('light', 'Automatic lighthouse', 'modern', { w: 4.4, d: 4.1, h: 9.2 }, (A) => {
  rocks(A, 1.9);
  // a slim white needle with a helicopter plate and sun panels
  A.t(1.0, 0.9, 0.7, K.conc, 0, 0.35, 0, 12);
  A.t(0.5, 0.34, 6.0, K.white, 0, 1.0, 0, 12, { open: 1 });
  A.t(0.44, 0.415, 0.9, A.C1, 0, 3.4, 0, 12, { open: 1 });
  A.t(0.4, 1.0, 0.35, K.white2, 0, 6.6, 0, 14);
  if (A.near) {
    round(A, 1.0, 12, (x, z) => A.l([x, 6.95, z], [x, 7.2, z], 0.025, K.steel));
    A.t(1.01, 1.01, 0.03, K.steel, 0, 7.18, 0, 14, { open: 1 });
    A.group(() => { A.panes(0, 0.36, 1.0, 0.42, 0.62, 1, 0, K.dk); }, 0, 0, 0, 0); // prettier-ignore
    for (let i = 0; i < 4; i++) A.group(() => { A.group(() => { A.panes(0, 0, 0, 0.62, 0.95, 1, 0, '#1f3558|9'); A.panes(0, -0.03, -0.01, 0.68, 1.01, 1, 0, K.steel); }, 0, 1.25, 0.86, 0, -0.42); }, 0, 0, 0, i * H + PI / 4); // prettier-ignore
  }
  A.t(0.3, 0.3, 0.9, '#a9c4d0|9', 0, 6.95, 0, 10, { open: 1 });
  A.t(0.42, 0.36, 0.16, A.C1, 0, 7.85, 0, 10);
  A.l([0, 8.0, 0], [0, 9.1, 0], 0.05, K.steel, 4);
  A.near && (A.b(0.1, 0.1, 0.1, K.white, 0, 9.08, 0), A.glow(NEON.red));
  A.part('lamp', 'rotor', [0, 7.1, 0], 'y', () => {
    for (const k of [1, -1]) A.group(() => { A.b(0.36, 0.6, 0.06, K.white, 0, 0, 0.31, { under: 1 }); A.glow(NEON.white); }, 0, 0, 0, k > 0 ? 0 : PI); // prettier-ignore
  });
  A.near && A.ball(0.2, K.white, 0.68, 7.05, -0.4, [1, 1, 1], 8, 5);
  A.lights.push([0, 7.4, 0, 2, '#eef6ff']);
}, BEAM); // prettier-ignore
kind('light', 'Beam mast', 'future', { w: 4.4, d: 4.1, h: 9.2 }, (A) => {
  rocks(A, 1.9);
  // three blades that twist together and hold a ring of light
  A.t(1.35, 1.2, 0.4, FW, 0, 0.35, 0, 12);
  for (let i = 0; i < 3; i++) {
    const n = A.near ? 7 : 3;
    for (let j = 0; j < n; j++) {
      const P = (v) => {
        const q = i * 2.094 + v * 1.5,
          r = 0.95 - 0.7 * Math.sin(Math.min(1, v * 1.25) * H) + (v > 0.8 ? (v - 0.8) * 2.2 : 0);
        return [Math.sin(q) * r, 0.7 + v * 6.4, Math.cos(q) * r];
      };
      A.l(P(j / n), P((j + 1) / n + 0.01), 0.36 - 0.15 * (j / n), i ? FW : A.C1, A.near ? 5 : 3);
    }
  }
  A.near && (A.l([0, 0.75, 0], [0, 7.0, 0], 0.1, K.white, 6), A.glow(NEON.cyan));
  A.t(0.75, 0.75, 0.14, FW, 0, 7.05, 0, 14, { open: 1 });
  A.t(0.75, 0.55, 0.03, FW, 0, 7.19, 0, 14, { open: 1 });
  A.t(0.55, 0.75, 0.03, FW, 0, 7.03, 0, 14, { open: 1 });
  A.part('lamp', 'rotor', [0, 7.75, 0], 'y', () => {
    A.ball(0.34, FK, 0, 0, 0, [1, 1, 1], 10, 6);
    for (const k of [1, -1]) A.group(() => { A.z(0.24, 0.2, 0.06, K.white, 0, 0, 0.3, 9); A.glow(NEON.cyan); }, 0, 0, 0, k > 0 ? 0 : PI); // prettier-ignore
    A.t(0.37, 0.37, 0.05, A.C1, 0, -0.025, 0, 12, { open: 1 });
  });
  A.l([0, 8.05, 0], [0, 9.2, 0], 0.05, FW, 4);
  A.lights.push([0, 7.8, 0, 2, '#8fe8ff'], [0, 1.6, 0, 0.7, '#7fe8ff']);
}, BEAM); // prettier-ignore
kind('light', 'Sky beacon', 'space', { w: 4.4, d: 4.1, h: 10.3 }, (A) => {
  rocks(A, 1.9);
  // a white obelisk split down the middle, rings hanging in the air, a crystal on top
  A.t(1.45, 1.3, 0.35, K.white, 0, 0.35, 0, 14);
  A.near && (A.t(1.32, 1.32, 0.05, K.white, 0, 0.7, 0, 14, { open: 1 }), A.glow(NEON.violet));
  for (const k of [1, -1]) A.slab([[-0.62, 0.7], [0.62, 0.7], [0.34, 5.2], [0.0, 8.0], [-0.34, 5.2]], 0.42, K.white, k * 0.34, 0.45); // prettier-ignore
  A.near && (A.slab([[-0.4, 0.8], [0.4, 0.8], [0.12, 7.0], [-0.12, 7.0]], 0.2, K.white), A.glow(NEON.violet));
  A.near && [1, -1].forEach((k) => A.slab([[-0.56, 1.5], [0.56, 1.5], [0.53, 2.0], [-0.53, 2.0]], 0.4, A.C1, k * 0.345, 1)); // prettier-ignore
  [[3.6, 1.15, 0], [5.4, 0.9, 1], [7.0, 0.65, 2]].forEach(([y, r, i]) => // prettier-ignore
    A.part('ring' + (i + 1), 'rotor', [0, y, 0], 'y', () => {
      A.t(r, r, 0.14, i === 1 ? A.C1 : K.white, 0, 0, 0, A.near ? 18 : 6, { open: 1 });
      if (A.near) A.t(r, r * 0.87, 0.02, K.white, 0, 0.14, 0, 18, { open: 1 }), A.t(r * 0.87, r, 0.02, K.white, 0, 0, 0, 18, { open: 1 }), A.t(r * 0.87, r * 0.87, 0.14, K.white, 0, 0, 0, 18, { open: 1 }), A.glow(NEON.violet), flipLast(A); // prettier-ignore
    }),
  );
  A.part('lamp', 'rotor', [0, 9.2, 0], 'y', () => {
    A.t(0.02, 0.42, 0.7, K.white, 0, -0.7, 0, 6);
    A.glow([2.6, 1.4, 3.6]);
    A.t(0.42, 0.02, 1.1, K.white, 0, 0, 0, 6);
    A.glow([3.2, 2.0, 3.8]);
  });
  A.lights.push([0, 9.2, 0, 2.2, '#d0a0ff'], [0, 1.4, 0, 0.8, '#c08cff']);
}, BEAM); // prettier-ignore
function flipLast(A) {
  // the inside of a hoop: turn its faces round
  const g = A.a.at(-1);
  for (const k of ['position', 'normal', 'uv', 'color']) {
    const a = g.attributes[k],
      z = a.itemSize,
      q = a.array;
    for (let i = 0; i < a.count; i += 3)
      for (let j = 0; j < z; j++) {
        const t = q[(i + 1) * z + j];
        q[(i + 1) * z + j] = q[(i + 2) * z + j];
        q[(i + 2) * z + j] = t;
      }
    if (k === 'normal') for (let i = 0; i < q.length; i++) q[i] = -q[i];
  }
}

// ================================================================ coast guns: one weapon in its own place, the part 'gun' turns
const cannon = (A, s = 1, back = 0) => {
  // a heavy old gun on a wooden carriage
  A.b(0.5 * s, 0.24 * s, 1.1 * s, K.oak2, 0, 0.1 * s, -0.1 * s, { tw: 0.8 });
  A.z(0.19 * s, 0.12 * s, 1.75 * s, K.black, 0, 0.5 * s, -0.7 * s + back, 9, 0.05);
  if (A.near) {
    A.z(0.15 * s, 0.15 * s, 0.1 * s, K.iron, 0, 0.58 * s, 0.98 * s + back, 9, 0.05);
    A.z(0.205 * s, 0.205 * s, 0.09 * s, K.iron, 0, 0.51 * s, -0.4 * s + back, 9, 0.05);
    A.ball(0.09 * s, K.black, 0, 0.5 * s, -0.78 * s + back, [1, 1, 1], 6, 4);
    for (const k of [1, -1]) for (const z of [0.25, -0.45]) A.t(0.14 * s, 0.14 * s, 0.09 * s, K.oak, k * 0.27 * s - (k > 0 ? 0 : 0.0), 0.13 * s, z * s, 8, { rz: -k * H }); // prettier-ignore
  }
};
const shots = (A, x, y, z, s = 0.1) => {
  if (A.near) for (const [a, b, c] of [[0, 0, 0], [2, 0, 0], [1, 0, 1.7], [1, 1.6, 0.6], [3, 0, 1.7], [2, 0, 3.4], [2, 1.6, 2.2]]) A.ball(s, K.black, x + a * s, y + s + b * s, z + c * s, [1, 1, 1], 6, 4); // prettier-ignore
};
const breast = (A, r, h, t, c, a = 1.15, n = 7, y = 0.1, slope = 0.85) => {
  // a wall bent round the front of a gun
  const f = free(),
    m = A.near ? n : 3,
    P = (i, R, Y) => {
      const q = -a + (2 * a * i) / m;
      return [Math.sin(q) * R, Y, Math.cos(q) * R, q * R, Y];
    };
  const o = r + t;
  for (let i = 0; i < m; i++) {
    f.quad(P(i, o * 1.05, BED * 0.4), P(i + 1, o * 1.05, BED * 0.4), P(i + 1, r + t * slope, y + h), P(i, r + t * slope, y + h));
    f.quad(P(i, r + t * slope, y + h), P(i + 1, r + t * slope, y + h), P(i + 1, r, y + h), P(i, r, y + h));
    f.quad(P(i + 1, r, y), P(i, r, y), P(i, r, y + h), P(i + 1, r, y + h));
  }
  for (const [i, k] of [[0, -1], [m, 1]]) { const q = [P(i, r, y), P(i, o * 1.05, BED * 0.4), P(i, r + t * slope, y + h), P(i, r, y + h)]; f.quad(...(k > 0 ? q.reverse() : q)); } // prettier-ignore
  A.mesh(f, c);
};
kind('gun', 'Coast ballista', 'medieval', { w: 3.7, d: 3.7, h: 2.3 }, (A) => {
  A.t(1.85, 1.75, 0.12 - BED * 0.4, st(A), 0, BED * 0.4, 0, 12);
  if (A.near) A.t(1.45, 1.45, 0.03, K.deck, 0, 0.12, 0, 12);
  // wicker baskets of earth in front
  round(A, 1.6, 12, (x, z, q, i) => { if (i < 3 || i > 9) A.t(0.24, 0.27, 0.55, '#7d6238|6', x, 0.12, z, 8), A.near && A.t(0.2, 0.05, 0.1, EARTH, x, 0.67, z, 6); }); // prettier-ignore
  A.part('gun', 'turret', [0, 0.15, -0.15], 'y', () => {
    A.t(0.42, 0.3, 0.5, K.oak2, 0, 0, 0, 8);
    if (A.near) for (const k of [1, -1]) A.l([k * 0.55, 0.05, -0.6], [0, 0.75, -0.1], 0.1, K.oak2, 4);
    A.group(() => {
      A.b(0.24, 0.16, 2.7, K.oak, 0, 0, 0.05, { under: 1 }); // the stock
      A.b(0.9, 0.5, 0.16, K.oak2, 0, -0.1, 1.0, { under: 1 });
      A.near && A.b(0.94, 0.1, 0.18, A.C1, 0, 0.36, 1.0);
      for (const k of [1, -1]) {
        A.l([k * 0.35, 0.16, 1.0], [k * 1.35, 0.2, 0.55], 0.13, K.pale, 4);
        A.near && A.t(0.11, 0.11, 0.5, K.rope, k * 0.32, -0.1, 1.0, 7);
        A.near && A.l([k * 1.33, 0.2, 0.55], [0, 0.18, -0.85], 0.03, K.rope);
      }
      A.l([0, 0.2, -0.8], [0, 0.2, 1.7], 0.07, K.pale, 4); // the bolt
      A.t(0.1, 0.0, 0.32, K.steel, 0, 0.2, 1.68, 4, { rx: H });
      if (A.near) for (const q of [0, 2.1, 4.2]) A.group(() => A.slab([[-0.8, 0.02], [-0.45, 0.02], [-0.5, 0.15], [-0.82, 0.15]], 0.02, A.C1), 0, 0.2, 0, 0, 0, q); // prettier-ignore
      A.near && A.t(0.1, 0.1, 0.55, K.oak2, -0.275, 0.05, -1.15, 7, { rz: -H });
    }, 0, 0.78, 0, 0, -0.16); // prettier-ignore
  });
  if (A.near)
    for (let i = 0; i < 4; i++) A.group(() => A.l([0, 0, 0], [0, 1.3, 0.35], 0.05, K.pale), 1.25 + (i % 2) * 0.12, 0.15, -0.9 + i * 0.12, 0.3);
  A.near && A.l([-1.3, 0.1, -1.0], [-1.3, 2.3, -1.0], 0.06, K.spar, 4);
  A.flag('flag', [-1.3, 2.3, -1.0], 0.7, 0.4);
  A.lights.push([1.0, 0.8, -1.1, 0.6, '#ffb45a']);
});
kind('gun', 'Shore battery', 'gunpowder', { w: 4, d: 4, h: 2.5 }, (A) => {
  A.t(2.0, 1.9, 0.12 - BED * 0.4, K.stone2, 0, BED * 0.4, 0, 12);
  breast(A, 1.35, 0.62, 0.55, st(A), 1.2, 8);
  if (A.near) breast(A, 1.33, 0.7, 0.62, GRASS, 1.2, 8, 0.12, 0.5);
  A.part('gun', 'turret', [0, 0.24, -0.1], 'y', () => cannon(A, 1.25, 0.1));
  A.near && A.t(1.1, 1.1, 0.04, K.deck, 0, 0.12, -0.1, 12);
  shots(A, 0.95, 0.12, -1.0);
  shots(A, -1.45, 0.12, -0.7);
  // the little furnace for red-hot shot
  A.b(0.5, 0.45, 0.6, K.brick, 1.15, 0.12, -1.35 + 0.0, {});
  A.near && A.t(0.1, 0.08, 0.55, K.brick, 1.15, 0.5, -1.5, 5, { in: 0.05 });
  A.near && A.panes(1.15, 0.2, -1.045, 0.26, 0.2, 1, 0);
  A.smoke.push([1.15, 1.15, -1.5, 0.2]);
  cask(A, -0.9, -1.4, 0.12);
  cask(A, -0.62, -1.5, 0.12);
  A.near && A.l([-1.5, 0.1, -1.1], [-1.5, 2.5, -1.1], 0.06, K.spar, 4);
  A.flag('flag', [-1.5, 2.5, -1.1], 0.8, 0.45);
  A.lights.push([1.15, 0.4, -0.8, 0.8, '#ff9a40']);
});
kind('gun', 'Rifled coast gun', 'industrial', { w: 4.5, d: 4.8, h: 2.4 }, (A) => {
  A.t(2.3, 2.2, 0.12 - BED * 0.4, K.brick, 0, BED * 0.4, 0, 14);
  breast(A, 1.6, 0.6, 0.6, K.brick, 1.35, 9);
  if (A.near) breast(A, 1.58, 0.68, 0.5, K.stone, 1.35, 9, 0.12, 0.4);
  if (A.near) A.t(1.3, 1.3, 0.03, K.stone2, 0, 0.12, 0, 14), A.t(1.12, 1.12, 0.05, K.steel, 0, 0.12, 0, 16, { open: 1 }); // prettier-ignore
  A.part('gun', 'turret', [0, 0.16, 0], 'y', () => {
    A.t(0.5, 0.42, 0.2, K.iron, 0, 0, 0, 10);
    for (const k of [1, -1]) A.slab([[-1.1, 0.12], [0.75, 0.2], [0.6, 0.72], [0.15, 0.95], [-0.2, 0.85], [-1.1, 0.32]], 0.12, K.iron, k * 0.3); // prettier-ignore
    A.group(() => {
      A.z(0.3, 0.26, 1.0, K.black, 0, 0, -0.95, 10);
      A.z(0.22, 0.13, 2.3, K.black, 0, 0, 0.05, 10);
      A.near && A.z(0.315, 0.315, 0.12, K.brass, 0, 0, -0.65, 10);
      A.near && A.z(0.16, 0.16, 0.12, K.brass, 0, 0, 2.25, 10);
    }, 0, 1.0, 0.1, 0, -0.14); // prettier-ignore
    A.group(() => A.b(1.5, 1.0, 0.09, K.rust, 0, 0.25, 0, { tw: 0.8, under: 1 }), 0, 0, 0.78, 0, -0.2); // the shield
    A.near && A.b(0.1, 0.12, 0.1, A.C1, 0, 1.4, 0.55);
    A.near && A.b(1.3, 0.14, 0.03, A.C1, 0, 0.6, 0.94, { sz: -0.03 });
    if (A.near) A.t(0.24, 0.24, 0.05, K.brass, 0.4, 0.62, -0.5, 9, { rz: -H }), A.b(0.8, 0.05, 0.6, K.oak2, 0, 0.12, -1.3, { under: 1 }); // prettier-ignore
  });
  if (A.near) for (let i = 0; i < 5; i++) A.t(0.1, 0.09, 0.35, K.iron, -1.55 + i * 0.22, 0.12, -1.5 - (i % 2) * 0.08, 7), A.t(0.09, 0.0, 0.14, K.brass, -1.55 + i * 0.22, 0.47, -1.5 - (i % 2) * 0.08, 7); // prettier-ignore
  A.b(0.9, 0.6, 0.7, K.brick, 1.35, 0.12, -1.5);
  A.near && (A.b(1.0, 0.08, 0.8, K.stone, 1.35, 0.72, -1.5), A.panes(1.35, 0.12, -1.145, 0.34, 0.46, 1, 0, K.oak2));
  A.near && A.l([-1.9, 0.1, -0.9], [-1.9, 2.4, -0.9], 0.06, K.white, 4);
  A.flag('flag', [-1.9, 2.4, -0.9], 0.8, 0.45);
  A.lights.push([1.35, 0.9, -1.0, 0.6, '#ffc070']);
});
kind('gun', 'Casemate gun', 'worldwar', { w: 6, d: 6.2, h: 2.8 }, (A) => {
  // a heavy concrete roof with a wide mouth, half buried in earth
  A.b(5.0, 0.1 - BED * 0.4, 4.2, K.conc2, 0, BED * 0.4, -0.7);
  for (const k of [1, -1]) A.slab([[1.35, 0.1], [-2.7, 0.1], [-2.7, 1.5], [0.8, 1.5]], 1.0, K.conc, k * 1.75); // prettier-ignore
  A.b(4.5, 1.5, 1.2, K.conc, 0, 0.1, -2.15);
  A.slab(
    [
      [1.15, 1.75],
      [0.9, 1.45],
      [-2.8, 1.45],
      [-2.8, 1.95],
      [0.3, 2.2],
    ],
    4.7,
    K.conc,
    0,
    0.88,
  );
  if (A.near) {
    for (let i = 0; i < 3; i++) A.b(2.6 + i * 0.0, 0.14, 0.2, K.conc2, 0, 1.34 - i * 0.12, 0.75 - i * 0.22, { under: 1 }); // steps against ricochets
    A.panes(0, 0.1, -0.9, 2.45, 1.36, 1, 0, '#1a1c1b|0');
    for (const [x, z, s] of [[-1.7, -1.6, 0.7], [0.6, -2.0, 0.8], [1.5, -0.8, 0.55]]) A.ball(s, GRASS, x, 1.95, z, [1.2, 0.3, 1], 8, 4); // prettier-ignore
    for (const k of [1, -1]) A.bar(k * 1.55, -0.3, 0.8, 1.2, 2.165, '#5d6650|0', 0.3 * k);
    A.panes(0, 1.66, 1.02 + 0.02, 0.9, 0.12, 1, 0, A.C1);
  }
  for (const k of [1, -1]) A.b(1.3, 0.9, 3.6, EARTH, k * 2.35, 0, -1.0, { tw: 0.1, td: 0.8, sx: -k * 0.35 });
  A.part('gun', 'turret', [0, 0.1, 0.0], 'y', () => {
    A.t(0.75, 0.7, 0.16, K.grey2, 0, 0, 0, 12);
    A.b(1.1, 0.78, 1.0, K.grey, 0, 0.16, 0.05, { tw: 0.75, td: 0.8 });
    A.z(0.17, 0.1, 3.0, K.grey2, 0, 0.62, 0.35, 10, 0.08);
    A.near && A.z(0.24, 0.22, 0.7, K.grey, 0, 0.62, 0.35, 10, 0.08);
    A.near && A.z(0.13, 0.13, 0.16, K.dk, 0, 0.86, 3.25, 10, 0.08);
  });
  if (A.near)
    for (let i = 0; i < 9; i++)
      A.ball(0.16, '#a39a78|6', -1.8 + i * 0.45, 0.12 + (i % 2) * 0.14, 1.75 - Math.abs(i - 4) * 0.04, [1.4, 0.6, 0.9], 6, 3); // sandbags
  A.near && A.l([1.9, 2.0, -2.4], [1.9, 2.75, -2.4], 0.03, K.steel);
  A.lights.push([0, 1.1, -0.4, 0.7, '#ffd9a0']);
});
kind('gun', 'Missile battery', 'modern', { w: 4.8, d: 4.6, h: 2.9 }, (A) => {
  A.b(4.6, 0.1 - BED * 0.4, 4.6, K.conc, 0, BED * 0.4, -0.3);
  A.near && [0, 1, 2, 3].forEach((i) => A.bar(-1.9 + i * 1.27, 1.85, 0.7, 0.1, 0.112, '#e2b43c|0'));
  for (const k of [1, -1]) A.b(0.7, 0.8, 3.6, EARTH, k * 2.05, 0.1, -0.5, { tw: 0.3 });
  // six tubes on a turning lorry bed, raised over the sea
  A.part('gun', 'turret', [0.35, 0.1, -0.3], 'y', () => {
    A.t(0.85, 0.75, 0.3, '#566052|9', 0, 0, 0, 10);
    A.b(1.3, 0.35, 1.9, '#66705e|9', 0, 0.3, -0.1);
    A.group(() => {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { // prettier-ignore
        const x = (i - 1) * 0.42, y = j * 0.42; // prettier-ignore
        A.b(0.39, 0.39, 2.4, j ? '#6f7a66|9' : '#66705e|9', x, y, 0.1, { under: 1 });
        if (A.near) A.panes(x, y + 0.05, 1.305, 0.29, 0.29, 1, 0, A.C1), A.panes(x, y + 0.03, 1.302, 0.33, 0.33, 1, 0, K.dk); // prettier-ignore
      }
      A.near && [-0.6, 0.7].forEach((z) => A.b(1.32, 0.86, 0.1, K.dgrey, 0, -0.01, z, { under: 1 }));
    }, 0, 0.95, -0.2, 0, -0.5); // prettier-ignore
    if (A.near) for (const k of [1, -1]) A.l([k * 0.45, 0.6, 0.7], [k * 0.45, 1.35, 0.5], 0.1, K.steel, 5);
  });
  A.part('radar', 'rotor', [-1.25, 0.1, -1.7], 'y', () => {
    A.b(0.5, 0.6, 0.5, '#66705e|9', 0, 0, 0);
    A.l([0, 0.6, 0], [0, 1.7, 0], 0.12, K.steel, 5);
    A.b(1.15, 0.75, 0.08, '#4d564a|9', 0, 1.6, 0.05, { sz: 0.15, under: 1 });
  });
  (A.near && A.b(0.8, 0.7, 1.0, K.conc2, -1.3, 0.1, 0.4), A.near && A.panes(-0.895, 0.4, 0.4, 0.6, 0.14, 1, H, K.glass));
  A.near && A.l([1.9, 0.9, -2.2], [1.9, 2.9, -2.2], 0.05, K.steel, 4);
  A.flag('flag', [1.9, 2.9, -2.2], 0.7, 0.4);
  A.lights.push([-0.8, 1.2, 0.6, 0.6, '#eef4ff']);
});
kind('gun', 'Railgun battery', 'future', { w: 5.2, d: 5.1, h: 2.2 }, (A) => {
  const O = [];
  round(A, 2.35, 6, (x, z) => O.push([x, z]), 0.5);
  A.plate(O, 0.35, 0.9, '#74818a|0', FW, { inset: 1.1 });
  if (A.near) round(A, 1.72, 6, (x, z, q) => lift(A, x, 0.365, z, 1.5, 0.06, 'blue', q));
  A.part('gun', 'turret', [0, 0.35, -0.1], 'y', () => {
    A.t(0.95, 0.85, 0.22, FK, 0, 0, 0, 12);
    A.slab([[-1.35, 0.2], [0.95, 0.2], [0.6, 0.95], [-0.5, 1.2], [-1.25, 1.0]], 1.5, FW, 0, 0.62); // prettier-ignore
    if (A.near) for (const k of [1, -1]) A.group(() => { A.slab([[-1.1, 0.32], [0.5, 0.32], [0.45, 0.46], [-1.1, 0.46]], 0.02, A.C1); }, k * 0.735, 0, 0, 0, 0, k * 0.27); // prettier-ignore
    A.group(() => {
      for (const k of [1, -1]) A.b(0.13, 0.32, 3.6, FK, k * 0.16, -0.16, 1.4, { under: 1 });
      if (A.near) {
        A.b(0.1, 0.1, 3.4, K.white, 0, -0.05, 1.35, { under: 1 });
        A.glow(NEON.blue);
        for (let i = 0; i < 5; i++) A.b(0.56, 0.42, 0.14, i === 4 ? A.C1 : FD, 0, -0.21, 0.5 + i * 0.62, { under: 1 });
      }
    }, 0, 0.75, 0.1, 0, -0.3); // prettier-ignore
  });
  for (const k of [1, -1]) {
    A.t(0.3, 0.26, 1.2, FW, k * 1.6, 0.35, -1.2, 9);
    A.near && (A.t(0.31, 0.3, 0.12, K.white, k * 1.6, 0.95, -1.2, 9, { open: 1 }), A.glow(NEON.blue));
    A.near && A.l([k * 1.6, 0.5, -1.1], [k * 0.6, 0.45, -0.4], 0.12, FK, 4);
  }
  A.lights.push([0, 1.3, 1.0, 0.9, '#8fb4ff']);
});
kind('gun', 'Plasma lance', 'space', { w: 4.6, d: 5.5, h: 3.5 }, (A) => {
  A.t(2.3, 2.0, 0.4 - BED * 0.4, K.white, 0, BED * 0.4, 0, 16);
  if (A.near) A.t(1.55, 1.55, 0.04, FD, 0, 0.4, 0, 16), round(A, 1.75, 10, (x, z, q, i) => (i % 5 ? lift(A, x, 0.415, z, 0.6, 0.07, 'violet', q) : A.bar(x, z, 0.8, 0.3, 0.414, A.C1, q))); // prettier-ignore
  A.part('gun', 'turret', [0, 0.44, 0], 'y', () => {
    A.t(0.8, 0.6, 0.35, K.white, 0, 0, 0, 12);
    for (const k of [1, -1])
      A.slab(
        [
          [-0.7, 0.3],
          [0.5, 0.3],
          [0.25, 1.7],
          [-0.3, 1.9],
        ],
        0.24,
        K.white,
        k * 0.62,
        0.8,
      ); // the fork
    A.group(() => {
      for (let i = 0; i < 3; i++) A.group(() => A.slab([[-1.1, 0.16], [0.4, 0.3], [3.3, 0.16], [3.5, 0.08], [0.3, 0.12], [-1.1, 0.08]], 0.14, i ? K.white : A.C1), 0, 0, 0, 0, 0, i * 2.094); // three long petals
      if (A.near) {
        A.z(0.1, 0.05, 3.9, K.white, 0, 0, -0.8, 7);
        A.glow(NEON.violet);
        for (const z of [0.5, 1.5, 2.4]) A.group(() => { A.t(0.42 - z * 0.06, 0.42 - z * 0.06, 0.1, K.white, 0, 0, 0, 14, { open: 1 }); A.t(0.42 - z * 0.06, 0.34 - z * 0.06, 0.01, K.white, 0, 0.1, 0, 14, { open: 1 }); }, 0, 0, z, 0, H); // prettier-ignore
      }
      A.ball(0.42, K.white, 0, 0, -0.9, [1, 1, 1], 10, 6);
    }, 0, 1.6, 0, 0, -0.42); // prettier-ignore
  });
  for (let i = 0; i < 3; i++) A.group(() => { A.t(0.2, 0.08, 1.3, K.white, 0, 0.35, -1.85, 7); A.near && (A.ball(0.1, K.white, 0, 1.7, -1.85, [1, 1, 1], 6, 4), A.glow(NEON.violet)); }, 0, 0, 0, (i - 1) * 0.75); // prettier-ignore
  A.lights.push([0, 1.8, 0.8, 1.2, '#c08cff']);
});

// ================================================================ coast forts: strongholds that look out to sea
kind('fort', 'Sea castle', 'medieval', { w: 10.2, d: 8.3, h: 7 }, (A) => {
  const S = st(A),
    ST = 4.2;
  A.b(10.2, 0.4 - BED, 7.6, '#7f8583|10', 0, BED, -1.2, { tw: 0.95, td: 0.94 });
  // walls round a yard; two round towers towards the sea and a square keep behind
  const wall = (x, z, l, ry, h = 1.7) => {
    A.b(l, h, 0.6, S, x, 0.35, z, { ry });
    A.group(() => teeth(A, l, 0.6, 0.35 + h, S, 0, 0, 0.3, 0.24), x, 0, z, ry);
  };
  wall(0, 1.7, 6.4, 0);
  wall(-3.9, -1.2, 5.6, H);
  wall(3.9, -1.2, 5.6, H);
  wall(0, -4.0, 7.6, 0, 1.6);
  const tower = (x, z, r, h, cap) => {
    A.t(r * 1.12, r, 0.9, S, x, 0.2, z, 12, { open: 1 });
    A.t(r, r * 0.97, h, S, x, 1.0, z, 12);
    A.t(r * 0.98, r * 1.14, 0.26, S, x, 1.0 + h - 0.26, z, 12);
    const y = 1.0 + h;
    if (A.near) round(A, r * 1.06, 10, (a, b, q) => A.b(0.3, 0.3, 0.16, S, x + a, y, z + b, { ry: q }));
    if (cap) A.t(r * 1.02, 0.04, r * 1.55, rf(A), x, y + 0.05, z, 12), A.near && A.ball(0.08, K.gold, x, y + r * 1.62, z, [1, 1, 1], 6, 4); // prettier-ignore
    if (A.near) for (const [q, v] of [[0, 0.5], [0.9, 0.62], [-0.9, 0.62], [0.35, 0.8]]) A.panes(x + Math.sin(q) * (r + 0.01), 1 + h * v, z + Math.cos(q) * (r + 0.01), 0.13, 0.36, 1, q, K.port); // prettier-ignore
  };
  tower(-3.7, 1.7, 1.15, 2.5, 1);
  tower(3.7, 1.7, 1.15, 2.5, 1);
  tower(-3.9, -4.0, 0.85, 2.0, 0);
  tower(3.9, -4.0, 0.85, 2.0, 0);
  A.b(2.9, 4.3, 2.7, S, 0, 0.35, -2.7, { tw: 0.95, td: 0.95 });
  teeth(A, 2.85, 2.65, 4.65, S, 0, -2.7, 0.32, 0.28);
  A.b(0.9, 1.0, 0.9, S, -0.8, 4.6, -3.3);
  A.near ? roof(A, 0.9, 0.9, 0.7, rf(A), -0.8, 5.6, -3.3, { wall: S }) : 0;
  if (A.near) {
    for (const [x, y] of [[-0.7, 2.0], [0.7, 2.0], [-0.7, 3.4], [0.7, 3.4], [0, 2.7]]) A.panes(x, y, -1.38 + (y > 3 ? -0.05 : 0), 0.22, 0.4, 1, 0); // prettier-ignore
    A.b(0.9, 2.0, 0.03, A.S1, 0, 2.55 + 0.75, -1.33 - 0.06);
    A.b(0.5, 0.5, 0.035, A.S2, 0, 4.0, -1.33 - 0.06);
    for (const x of [-1.9, 1.9]) A.b(0.7, 1.15, 0.03, A.S1, x, 0.75, 2.02);
    // the water gate with its iron grid
    A.panes(0, -0.3, 2.012, 1.3, 1.7, 1, 0, K.port);
    for (let i = 0; i < 5; i++) A.l([-0.52 + i * 0.26, -0.35, 2.03], [-0.52 + i * 0.26, 1.35, 2.03], 0.05, K.iron);
    for (let i = 0; i < 4; i++) A.l([-0.62, 0 + i * 0.36, 2.04], [0.62, 0 + i * 0.36, 2.04], 0.04, K.iron);
    A.b(1.6, 0.22, 0.12, K.stone2, 0, 1.4, 2.0);
    // the harbour chain hangs from both towers
    for (const k of [1, -1])
      for (let i = 0; i < 6; i++) A.ball(0.09, K.iron, k * (3.0 - i * 0.3), 1.0 - i * 0.24, 2.7 + i * 0.12, [1.5, 0.9, 0.6], 6, 3);
    house(A, 1.3, 0.8, 2.0, 0.6, K.oak, rf(A), -2.6, -0.4, { win: 2, y: 0.4 });
    house(A, 1.3, 0.8, 2.0, 0.6, K.oak, rf(A), 2.6, -0.4, { win: 2, y: 0.4 });
  }
  // stone throwers on the wall
  for (const x of [-1.7, 1.7])
    A.part(x < 0 ? 'thrower1' : 'thrower2', 'turret', [x, 2.05, 1.7], 'y', () => {
      A.b(0.5, 0.16, 0.7, K.oak2, 0, 0, 0);
      for (const k of [1, -1]) A.l([k * 0.2, 0.1, 0], [k * 0.2, 0.75, 0.1], 0.08, K.oak2);
      A.l([0, 0.2, -0.45], [0, 1.15, 0.3], 0.09, K.pale, 4);
    }, { small: 1 }); // prettier-ignore
  A.near && A.l([0.9, 4.7, -3.4], [0.9, 7.0, -3.4], 0.08, K.spar, 5);
  A.flag('flag', [0.9, 7.0, -3.4], 1.3, 0.7);
  A.lights.push([-1.5, 1.4, 2.4, 1, '#ffb45a'], [1.5, 1.4, 2.4, 1, '#ffb45a'], [0, 1.6, -0.8, 0.8, '#ffb45a']);
});
kind('fort', 'Star fort', 'gunpowder', { w: 12, d: 11.4, h: 4.4 }, (A) => {
  // low, thick, sloping walls with arrowhead corners; guns in gaps on top
  const S = st(A),
    c = [0, -1.6],
    star = (r, R) => {
      const p = [];
      for (let i = 0; i < 5; i++) {
        const q = (i / 5) * 2 * PI,
          at = (a, d) => [c[0] + Math.sin(a) * d, c[1] + Math.cos(a) * d];
        p.push(at(q - 0.42, r * 0.88), at(q - 0.27, r * 0.98 + 0.2), at(q, R), at(q + 0.27, r * 0.98 + 0.2), at(q + 0.42, r * 0.88));
      }
      return p;
    },
    band = (a, b, y0, y1, col) => {
      const f = free();
      a.forEach((p, i) => {
        const j = (i + 1) % a.length,
          l = Math.hypot(a[j][0] - p[0], a[j][1] - p[1]);
        f.quad([p[0], y0, p[1], 0, 0], [a[j][0], y0, a[j][1], l, 0], [b[j][0], y1, b[j][1], l, y1 - y0], [b[i][0], y1, b[i][1], 0, y1 - y0]);
      });
      A.mesh(f, col);
    };
  const base = star(4.3, 6.3),
    top = star(4.05, 5.9),
    inn = star(3.3, 4.85);
  band(base, top, BED, 1.45, S);
  A.near && band(star(4.12, 6.0), star(4.12, 6.0), 1.05, 1.17, K.stone2);
  // the grass-covered rampart and its inner edge
  const rim = free();
  top.forEach((p, i) => {
    const j = (i + 1) % top.length;
    rim.quad(
      [...[p[0], 1.45, p[1]], p[0], p[1]],
      [top[j][0], 1.45, top[j][1], top[j][0], top[j][1]],
      [inn[j][0], 1.55, inn[j][1], inn[j][0], inn[j][1]],
      [inn[i][0], 1.55, inn[i][1], inn[i][0], inn[i][1]],
    );
  });
  A.mesh(rim, GRASS);
  const back = free();
  inn.forEach((p, i) => {
    const j = (i + 1) % inn.length;
    back.quad([inn[j][0], 0.4, inn[j][1], 0, 0], [p[0], 0.4, p[1], 1, 0], [p[0], 1.55, p[1], 1, 1], [inn[j][0], 1.55, inn[j][1], 0, 1]);
  });
  A.mesh(back, S);
  const fl = free();
  inn.forEach((p, i) => {
    const j = (i + 1) % inn.length;
    fl.tri([c[0], 0.42, c[1], 0, 0], [p[0], 0.4, p[1], p[0], p[1]], [inn[j][0], 0.4, inn[j][1], inn[j][0], inn[j][1]]);
  });
  A.mesh(fl, '#8d7a58|8');
  // guns behind stone cheeks at the points and along the front
  for (let i = 0; i < 5; i++) {
    const q = (i / 5) * 2 * PI;
    for (const [a, r] of A.near
      ? [
          [-0.13, 4.75],
          [0.13, 4.75],
          [-0.52, 3.68],
          [0.52, 3.68],
        ]
      : [[0, 5.0]]) {
      // prettier-ignore
      const x = c[0] + Math.sin(q + a) * r,
        z = c[1] + Math.cos(q + a) * r;
      if (z < -4.6 && A.near && Math.abs(a) > 0.3) continue;
      A.group(() => {
        for (const k of A.near ? [1, -1] : [1]) A.b(0.32, 0.36, 0.7, S, k * 0.4, 0, 0.3, { tw: 0.8 });
        A.b(0.26, 0.14, 0.5, K.oak2, 0, 0, -0.1);
        A.z(0.1, 0.07, 1.0, K.black, 0, 0.22, -0.35, 7, 0.02);
      }, x, 1.5, z, q + a * 1.2); // prettier-ignore
    }
    // little watch towers on the points
    const x = c[0] + Math.sin(q) * 5.75,
      z = c[1] + Math.cos(q) * 5.75;
    if (A.near) {
      A.t(0.12, 0.27, 0.45, S, x, 1.05, z, 8);
      A.t(0.27, 0.27, 0.5, S, x, 1.5, z, 8);
      A.t(0.33, 0.03, 0.4, rf(A), x, 2.0, z, 8);
    }
  }
  // barracks, powder store, gate
  house(A, 1.5, 1.1, 3.6, 0.8, PLAST, rf(A), -1.6, -2.2, { win: 5, y: 0.4 });
  house(A, 1.5, 1.1, 2.4, 0.8, PLAST, rf(A), 1.7, -2.6, { win: 3, y: 0.4 });
  A.t(0.8, 0.75, 1.0, S, 1.6, 0.4, 0.1, 10);
  A.dome(0.8, rf(A), 1.6, 1.4, 0.1, 10, 0.7);
  A.b(1.5, 1.9, 0.9, S, 0, 0.0, -5.2);
  if (A.near) {
    A.panes(0, 0.1, -5.665, 0.75, 1.1, 1, PI, K.oak2);
    roof(A, 1.5, 0.9, 0.5, rf(A), 0, 1.9, -5.2, { ry: H, wall: null });
    A.b(1.1, 0.5, 0.05, A.C1, 0, 1.3, -5.68);
    shots(A, -0.2, 0.42, 0.3, 0.12);
    shots(A, -1.2, 0.42, 0.8, 0.12);
    A.l([0, 0.4, -1.4], [0, 4.4, -1.4], 0.1, K.spar, 6);
  }
  A.flag('flag', [0, 4.4, -1.4], 1.5, 0.8);
  A.lights.push([-0.6, 1.2, -2, 0.9, '#ffb45a'], [0.6, 1.2, -3.4, 0.9, '#ffb45a'], [0, 1.5, -6, 0.6, '#ffb45a']);
});
kind('fort', 'Sea fort', 'industrial', { w: 10.1, d: 7.4, h: 6.4 }, (A) => {
  // a horseshoe of brick rising from the water with two rows of gun windows, iron towers on the roof
  const R = 4.6,
    zc = -0.9,
    n = A.near ? 14 : 5,
    a0 = -1.75,
    a1 = 1.75,
    P = (i, r, y) => {
      const q = a0 + ((a1 - a0) * i) / n;
      return [Math.sin(q) * r, y, zc + Math.cos(q) * r, q * r, y];
    },
    ring = (r0, r1, y0, y1, c, inside) => {
      const f = free();
      for (let i = 0; i < n; i++) {
        const q = [P(i, r0, y0), P(i + 1, r0, y0), P(i + 1, r1, y1), P(i, r1, y1)];
        f.quad(...(inside ? q.reverse() : q));
      }
      return A.mesh(f, c);
    };
  ring(R + 0.45, R + 0.1, BED, 0.25, K.stone2);
  ring(R, R, 0.25, 3.3, K.brick);
  ring(R, R + 0.18, 3.3, 3.45, K.stone);
  ring(R + 0.18, R + 0.18, 3.45, 3.75, K.stone);
  ring(R + 0.18, R - 0.25, 3.75, 3.75, K.stone);
  ring(R - 0.25, R - 0.25, 3.35, 3.75, K.stone, 1);
  ring(R - 0.25, R - 1.7, 3.35, 3.35, '#7d776a|10');
  ring(R - 1.7, R - 1.7, 0.2, 3.35, K.brick, 1);
  A.near && ring(R + 0.04, R + 0.04, 1.72, 1.86, K.stone);
  A.near && ring(R + 0.05, R + 0.05, 3.0, 3.22, A.p.c1 + '|3');
  // gun windows with stone frames and muzzles
  if (A.near)
    for (let i = 0; i < 14; i++) {
      const q = a0 + ((a1 - a0) * (i + 0.5)) / 14;
      for (const y of [0.72, 2.12]) {
        const s = Math.sin(q),
          c = Math.cos(q),
          r = R * Math.cos(1.75 / 14) + 0.012;
        A.panes(s * r, y - 0.07, zc + c * r, 0.62, 0.68, 1, q, K.stone);
        A.panes(s * (r + 0.01), y, zc + c * (r + 0.01), 0.44, 0.5, 1, q, K.port);
        if ((i + (y > 1 ? 1 : 0)) % 2)
          A.l([s * (r - 0.05), y + 0.22, zc + c * (r - 0.05)], [s * (r + 0.42), y + 0.25, zc + c * (r + 0.42)], 0.2, K.black, 6);
      }
    }
  // the straight back with the gate and barracks
  const e = [Math.sin(a1) * (R - 0.85), zc + Math.cos(a1) * (R - 0.85)];
  A.b(e[0] * 2 + 1.6, 3.2, 1.3, K.brick, 0, 0.1, e[1] - 0.75);
  A.b(e[0] * 2 + 1.8, 0.35, 1.5, K.stone, 0, 3.3, e[1] - 0.75);
  if (A.near) {
    for (let i = 0; i < 9; i++) if (i !== 4) for (const y of [0.75, 2.0]) A.panes(-3.8 + i * 0.95, y, e[1] - 1.415, 0.34, 0.6, 1, PI), A.panes(-3.8 + i * 0.95, y, e[1] - 0.085, 0.34, 0.6, 1, 0); // prettier-ignore
    A.b(1.5, 3.9, 0.3, K.stone, 0, 0.1, e[1] - 1.45);
    A.panes(0, 0.1, e[1] - 1.61, 0.95, 1.7, 1, PI, K.oak2);
    A.b(1.0, 0.8, 0.05, A.C1, 0, 2.5, e[1] - 1.61);
    A.t(2.3, 2.3, 0.04, '#8d7a58|8', 0, 0.2, zc + 0.2, 14);
    shots(A, 0.6, 0.24, 0.6, 0.13);
    shots(A, -1.2, 0.24, 0.2, 0.13);
  }
  // two armoured towers and a signal mast on the roof
  for (const [i, q] of [-0.75, 0.75].entries())
    A.part('tower' + (i + 1), 'turret', [Math.sin(q) * 3.75, 3.35, zc + Math.cos(q) * 3.75], 'y', () => {
      A.t(0.78, 0.74, 0.62, K.iron, 0, 0, 0, 12);
      A.t(0.74, 0.3, 0.22, K.rust, 0, 0.62, 0, 12);
      for (const k of [1, -1]) A.z(0.13, 0.085, 1.3, K.black, k * 0.27, 0.32, 0.4, 7, 0.05);
      A.near && A.t(0.795, 0.785, 0.1, A.C1, 0, 0.42, 0, 12, { open: 1 });
    }, { ry: q }); // prettier-ignore
  A.t(0.5, 0.45, 1.5, K.brick, 0, 3.35, 2.5, 8);
  A.t(0.6, 0.05, 0.5, rf(A), 0, 4.85, 2.5, 8);
  A.near && A.panes(0, 4.1, 2.945, 0.3, 0.4, 1, 0);
  A.near && A.l([0, 3.6, e[1] - 0.7], [0, 6.4, e[1] - 0.7], 0.09, K.white, 5);
  A.flag('flag', [0, 6.4, e[1] - 0.7], 1.4, 0.75);
  A.t(0.2, 0.17, 1.0, K.brick, 3.0, 3.5, e[1] - 0.8, 6, { in: 0.08 });
  A.smoke.push([3.0, 4.6, e[1] - 0.8, 0.35]);
  A.lights.push([0, 4.4, 3.1, 1, '#ffc070'], [-1.4, 1.2, -0.6, 0.9, '#ffc070'], [1.4, 1.2, -0.6, 0.9, '#ffc070']);
});
kind('fort', 'Coast bunker', 'worldwar', { w: 12, d: 10, h: 5.9 }, (A) => {
  // concrete sunk in the dunes: two gun turrets, a command tower with slits, wire and sandbags
  A.slab([[3.6, BED], [3.0, 0.5], [0.8, 1.3], [-3.6, 1.35], [-6.0, 0.2], [-6.2, BED]], 12, '#77754f|8', 0, 0.84); // the dune
  if (A.near) for (const [x, z, s] of [[-4.2, -2.4, 1.3], [3.9, -3.2, 1.4], [0.6, -4.2, 1.2], [-1.8, -3.6, 1.0]]) A.ball(s, GRASS, x, 1.12, z, [1.3, 0.28, 1], 9, 4); // prettier-ignore
  const T = (id, x, z) => {
    A.t(1.55, 1.4, 1.0, K.conc, x, 0.9, z, 10);
    A.near && A.t(1.42, 1.42, 0.05, K.conc2, x, 1.9, z, 10);
    A.part(id, 'turret', [x, 1.92, z], 'y', () => {
      A.t(0.95, 0.95, 0.12, K.grey2, 0, 0, 0, 12);
      A.house(1.5, 1.7, 0.72, 2, 2.3, 0.14, '#6e7564|9', { gun: K.grey2 });
      if (A.near) A.b(1.2, 0.13, 0.9, A.C1, 0, 0.72, -0.3, { tw: 0.9, td: 0.9 }), A.panes(0.0, 0.32, 0.545, 0.3, 0.14, 1, 0, K.port); // prettier-ignore
    });
  };
  T('gun1', -3.6, 0.6);
  T('gun2', 3.6, 0.6);
  // command post: three floors, each with a long slit
  A.slab([[1.9, 0.6], [-2.4, 1.0], [-2.4, 2.6], [1.3, 2.6]], 2.9, K.conc, 0, 0.9);
  A.slab([[0.9, 2.6], [-1.9, 2.6], [-1.9, 3.7], [0.55, 3.7]], 2.2, K.conc, 0, 0.92);
  A.b(2.4, 0.28, 2.9, K.conc2, 0, 3.7, -0.65, { under: 1, tw: 0.94, td: 0.94 });
  A.b(1.3, 0.75, 1.4, K.conc, 0, 3.98, -0.9);
  A.near && A.b(1.5, 0.18, 1.6, K.conc2, 0, 4.73, -0.9, { under: 1 });
  if (A.near) {
    A.group(() => A.panes(0, 0, 0, 2.2, 0.26, 1, 0, K.port), 0, 1.85, 1.555, 0, -0.29);
    A.group(() => A.panes(0, 0, 0, 1.7, 0.24, 1, 0, K.port), 0, 3.15, 0.74, 0, -0.31);
    A.panes(0, 4.3, -0.19, 1.05, 0.2, 1, 0, K.port);
    A.group(() => A.panes(0, 0, 0, 1.2, 0.28, 1, 0, A.C1), 0, 2.72, 0.875, 0, -0.31);
    for (const [x, z, w, d, q] of [[-0.6, -1.0, 0.9, 0.8, 0.5], [0.5, -0.2, 0.7, 1.0, -0.3]]) A.bar(x, z, w, d, 3.995, '#5d6650|0', q); // prettier-ignore
  }
  A.part('radar', 'rotor', [0, 4.9, -1.0], 'y', () => {
    A.l([0, 0, 0], [0, 0.5, 0], 0.09, K.steel, 4);
    A.b(1.2, 0.55, 0.06, K.dk, 0, 0.45, 0.05, { sz: 0.12, tw: 0.85, under: 1 });
  });
  // small bunkers with machine guns on the beach, tank traps, wire
  for (const x of [-1.9, 1.9]) A.b(1.1, 0.75, 1.0, K.conc, x, 0.0, 2.6, { tw: 0.86, td: 0.8 }), A.near && A.group(() => A.panes(0, 0, 0, 0.7, 0.14, 1, 0, K.port), x, 0.4, 3.06, 0, -0.13); // prettier-ignore
  if (A.near) {
    for (let i = 0; i < 8; i++) { const x = -5 + i * 1.43, z = 3.35 + (i % 2) * 0.25; for (const [a, b] of [[1, 1], [-1, 1], [1, -1]]) A.l([x - a * 0.22, -0.3, z - b * 0.22], [x + a * 0.22, 0.24, z + b * 0.22], 0.07, K.rust, 4); } // prettier-ignore
    for (let i = 0; i < 12; i++) A.l([-5.6 + i, 0.25, 2.2], [-5.6 + i, 0.8, 2.2], 0.05, K.oak2), i < 11 && (A.l([-5.6 + i, 0.75, 2.2], [-4.6 + i, 0.5, 2.2], 0.018, K.dk), A.l([-5.6 + i, 0.45, 2.2], [-4.6 + i, 0.75, 2.2], 0.018, K.dk)); // prettier-ignore
    for (let i = 0; i < 12; i++) A.ball(0.2, '#a39a78|6', -1.3 + i * 0.235, 1.42 + (i % 2) * 0.05 - 0.55, 2.0, [1, 0.55, 0.8], 6, 3);
    A.panes(0, 0.95, -5.2 + 2.78, 0.6, 0.9, 1, PI, K.dk);
  }
  A.flag('flag', [-1.0, 5.6, -1.9], 1.2, 0.65);
  A.near && A.l([-1.0, 3.7, -1.9], [-1.0, 5.6, -1.9], 0.06, K.steel, 4);
  A.lights.push([0, 3.3, 1.2, 0.6, '#ffd9a0'], [0, 1.9, 2.0, 0.6, '#ffd9a0']);
}); // prettier-ignore
kind('fort', 'Coast defense base', 'modern', { w: 12.2, d: 9.8, h: 6.4 }, (A) => {
  ground(A, 12.2, -6.6, 1.6, K.conc, 0.12);
  A.slab(
    [
      [1.6, 0.1],
      [3.2, BED],
      [1.6, BED],
    ],
    12.2,
    K.conc2,
  );
  // command block, big radar ball, a flat-faced radar tower, two launchers
  A.b(3.6, 1.5, 2.6, K.conc, 0, 0.12, -4.0, { tw: 0.92, td: 0.88 });
  A.b(2.4, 0.8, 1.8, K.conc, 0, 1.62, -4.0, { tw: 0.92, td: 0.88 });
  if (A.near) A.group(() => A.panes(0, 0, 0, 2.7, 0.3, 1, 0, K.glass), 0, 0.95, -2.76, 0, -0.1), A.group(() => A.panes(0, 0, 0, 1.9, 0.3, 1, 0, K.glass), 0, 1.98, -3.14, 0, -0.13), A.b(3.5, 0.16, 2.48, A.C1, 0, 1.5, -4.0), A.panes(1.3, 0.12, -2.71, 0.45, 0.72, 1, 0, K.dk); // prettier-ignore
  A.t(1.1, 0.95, 1.1, K.conc2, -4.3, 0.12, -4.4, 12);
  A.ball(1.3, K.white, -4.3, 2.2, -4.4, [1, 1, 1], 12, 8);
  A.near && A.t(1.0, 1.0, 0.12, A.C1, -4.3, 1.12, -4.4, 12, { open: 1 });
  A.b(1.9, 4.6, 1.9, '#76838d|0', 4.3, 0.12, -4.4, { tw: 0.6, td: 0.6 });
  if (A.near) for (let i = 0; i < 4; i++) A.group(() => A.group(() => { A.panes(0, 0, 0, 0.95, 1.15, 1, 0, K.dk); A.panes(0, -0.05, -0.01, 1.05, 1.25, 1, 0, K.white2); }, 0, 2.9, 0.725, 0, -0.082), 4.3, 0.12, -4.4, i * H); // prettier-ignore
  A.radar('radar', 4.3, 4.72, -4.4, 1.3, 0.3);
  A.near && A.l([4.3, 4.7, -4.8], [4.3, 6.4, -4.8], 0.05, K.steel, 4);
  for (const [i, x] of [-3.4, 3.4].entries()) {
    for (const k of [1, -1]) A.b(0.8, 0.9, 2.8, EARTH, x + k * 1.6, 0.12, -0.6, { tw: 0.3, td: 0.85 });
    A.part('launcher' + (i + 1), 'turret', [x, 0.12, -0.6], 'y', () => {
      A.t(0.9, 0.8, 0.3, '#566052|9', 0, 0, 0, 10);
      A.group(() => {
        for (const a of A.near ? [-0.48, 0, 0.48] : [0]) A.b(A.near ? 0.44 : 1.4, 0.5, 2.6, '#6f7a66|9', a, 0, 0, { under: 1 }), A.near && A.panes(a, 0.07, 1.305, 0.34, 0.36, 1, 0, A.C1); // prettier-ignore
      }, 0, 0.85, -0.1, 0, -0.55); // prettier-ignore
      A.b(0.9, 0.5, 1.0, '#66705e|9', 0, 0.3, 0);
    });
  }
  // rocket tubes in the ground, a rapid gun, a helicopter place
  if (A.near) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) A.b(0.42, 0.1, 0.42, (i + j) % 2 ? K.white2 : K.dgrey, -0.8 + i * 0.52, 0.12, 0.3 + j * 0.52); // prettier-ignore
    for (let i = 0; i < 13; i++) A.l([-6 + i, 0.1, -6.5], [-6 + i, 0.75, -6.5], 0.04, K.steel);
    for (const y of [0.4, 0.72]) A.l([-6, y, -6.5], [6, y, -6.5], 0.02, K.steel);
  }
  A.part('rapid', 'turret', [0, 0.12, -1.3], 'y', () => {
    A.b(0.55, 0.4, 0.55, K.grey2, 0, 0, 0);
    A.t(0.24, 0.24, 0.5, K.white, 0, 0.4, -0.05, 9);
    A.dome(0.24, K.white, 0, 0.9, -0.05, 9);
    A.z(0.07, 0.07, 0.8, K.dk, 0, 0.5, 0.1, 6);
  });
  A.near && A.l([1.0, 2.4, -4.4], [1.0, 4.4, -4.4], 0.06, K.steel, 4);
  A.flag('flag', [1.0, 4.4, -4.4], 1.2, 0.65);
  A.lights.push([0, 1.6, -2.2, 1, '#eef4ff'], [-3.4, 1.4, -2.4, 0.6, '#eef4ff'], [3.4, 1.4, -2.4, 0.6, '#eef4ff']);
});
kind('fort', 'Shield bastion', 'future', { w: 10.8, d: 12.5, h: 5.8 }, (A) => {
  const O = (r, o = 0) => {
    const p = [];
    round(A, r, 6, (x, z) => p.push([x, z - 1.7]), o);
    return p;
  };
  A.plate(O(5.9), 0.5, 2.0, '#77848c|0', FW, { inset: 1.06 });
  // six leaning wall blades with light in the gaps
  for (let i = 0; i < 6; i++) {
    const q = ((i + 0.5) / 6) * 2 * PI;
    A.group(() => {
      const w = 4.7;
      A.b(w, 1.6, 0.7, FW, 0, 0.5, 4.75, { tw: 0.8, td: 0.5, sz: -0.35 });
      if (A.near) {
        A.group(() => { A.panes(0, 0, 0, w * 0.72, 0.09, 1, 0, K.white); A.glow(NEON.cyan); }, 0, 1.35, 4.86, 0, -0.3); // prettier-ignore
        A.group(() => A.panes(0, 0, 0, 1.5, 0.5, 1, 0, A.C1), 0, 0.7, 5.075, 0, -0.3);
      }
    }, 0, 0, -1.7, q); // prettier-ignore
  }
  // corner posts: every second one a laser tower
  for (let i = 0; i < 6; i++) {
    const q = (i / 6) * 2 * PI,
      x = Math.sin(q) * 5.1,
      z = -1.7 + Math.cos(q) * 5.1;
    A.t(0.75, 0.55, 2.1, FW, x, 0.4, z, 6);
    A.near && (A.t(0.66, 0.65, 0.1, K.white, x, 1.6, z, 6, { open: 1 }), A.glow(NEON.cyan));
    if (i % 2 === 0)
      A.part('laser' + (i / 2 + 1), 'turret', [x, 2.5, z], 'y', () => {
        A.t(0.5, 0.45, 0.2, FK, 0, 0, 0, 8);
        A.slab([[-0.6, 0.2], [0.55, 0.2], [0.35, 0.65], [-0.35, 0.75]], 0.75, FW, 0, 0.6);
        A.z(0.13, 0.1, 1.2, FK, 0, 0.45, 0.3, 8, 0.05);
        if (A.near) A.z(0.08, 0.08, 0.03, K.white, 0, 0.515, 1.5, 8, 0.05), A.glow(NEON.cyan), A.b(0.3, 0.04, 0.5, A.C1, 0, 0.72, -0.05); // prettier-ignore
      }, { ry: q }); // prettier-ignore
    else if (A.near) A.ball(0.3, K.white, x, 2.62, z, [1, 1, 1], 8, 5);
  }
  // the heart: a tower that carries the shield ring
  A.t(1.9, 1.5, 1.2, FW, 0, 0.5, -1.7, 12);
  A.t(1.1, 0.5, 3.0, FW, 0, 1.7, -1.7, 12);
  A.near && A.t(1.0, 0.93, 0.35, A.C1, 0, 2.2, -1.7, 12, { open: 1 });
  if (A.near) round(A, 1.72, 8, (x, z, q) => A.panes(x, 0.8, z - 1.7, 0.8, 0.45, 1, q, K.glass), 0.5);
  A.part('shield', 'rotor', [0, 4.9, -1.7], 'y', () => {
    const n = A.near ? 20 : 8;
    A.t(1.7, 1.7, 0.2, FW, 0, 0, 0, n, { open: 1 });
    A.t(1.7, 1.42, 0.03, FW, 0, 0.2, 0, n, { open: 1 });
    A.t(1.42, 1.7, 0.03, FW, 0, -0.02, 0, n, { open: 1 });
    A.t(1.42, 1.42, 0.2, K.white, 0, 0, 0, n, { open: 1 });
    A.glow(NEON.cyan);
    flipLast(A);
    for (let i = 0; i < 3; i++) A.group(() => A.b(0.12, 0.1, 1.45, FW, 0, 0.05, 0.75, { under: 1 }), 0, 0, 0, i * 2.094);
    A.t(0.3, 0.12, 0.5, A.C1, 0, 0.0, 0, 8);
    if (A.near) (A.ball(0.24, K.white, 0, 0.7, 0, [1, 1, 1], 9, 6), A.glow(NEON.cyan));
  });
  if (A.near) for (const [x, z] of [[2.6, -0.6], [-2.6, -0.6], [2.6, -3.0], [-2.6, -3.0]]) A.plane(x, 0.5, z, x > 0 ? -0.6 : 0.6, 1.5, 2, FK); // prettier-ignore
  A.flag('flag', [0.9, 4.4, -3.0], 1.1, 0.6);
  A.near && A.l([0.9, 1.6, -3.0], [0.9, 4.4, -3.0], 0.05, FW, 4);
  A.lights.push([0, 5, -1.7, 1.6, '#7fe8ff'], [0, 1.4, 3.2, 0.8, '#7fe8ff'], [3.6, 1.4, -1.7, 0.6, '#7fe8ff'], [-3.6, 1.4, -1.7, 0.6, '#7fe8ff']);
});
kind('fort', 'Star citadel', 'space', { w: 11.8, d: 11.8, h: 9.6 }, (A) => {
  const z0 = -1.9;
  // a white shell on three feet over the shore, a crown of plasma guns, a light that goes up to the sky
  A.t(5.9, 5.3, 0.7 - BED, K.white2, 0, BED, z0, A.near ? 24 : 10);
  if (A.near)
    round(A, 5.0, 18, (x, z, q, i) => (i % 3 ? lift(A, x, 0.715, z + z0, 1.1, 0.1, 'violet', q) : A.bar(x, z + z0, 1.2, 0.6, 0.713, A.C1, q)));
  const n = A.near ? 18 : 8;
  A.t(3.9, 4.3, 1.1, K.white, 0, 0.7, z0, n, { open: 1 });
  A.t(4.3, 3.6, 0.9, K.white, 0, 1.8, z0, n, { open: 1 });
  A.t(3.6, 2.0, 1.0, K.white, 0, 2.7, z0, n);
  if (A.near) {
    A.t(4.32, 4.32, 0.1, K.white, 0, 1.75, z0, n, { open: 1 });
    A.glow(NEON.violet);
    A.t(4.02, 3.9, 0.22, A.C1, 0, 2.18, z0, n, { open: 1 });
    round(A, 4.02, 12, (x, z, q) => A.group(() => A.panes(0, 0, 0, 0.7, 0.42, 1, 0, K.glass), x, 1.05, z + z0, q, 0.32), 0.5);
    A.panes(0, 0.7, z0 + 4.06, 1.2, 0.75, 1, 0, FK);
  }
  // blades like petals round the centre
  for (let i = 0; i < 6; i++) A.group(() => { A.slab([[4.6, 0.7], [5.5, 0.7], [5.2, 2.6], [3.3, 5.0], [2.5, 5.4], [3.9, 2.9]], 0.4, i % 2 ? K.white : K.white, 0, 0.5); A.near && neonLine(A, [0, 0.9, 5.42], [0, 2.6, 5.24], 0.07, 'violet'); A.near && neonLine(A, [0, 2.6, 5.22], [0, 4.95, 3.35], 0.07, 'violet'); }, 0, 0, z0, ((i + 0.5) / 6) * 2 * PI); // prettier-ignore
  for (let i = 0; i < 3; i++) {
    const q = (i - 1) * 1.05;
    A.part('plasma' + (i + 1), 'turret', [Math.sin(q) * 2.75, 3.15, z0 + Math.cos(q) * 2.75], 'y', () => {
      A.t(0.6, 0.45, 0.35, K.white, 0, 0, 0, 10);
      A.b(0.7, 0.5, 0.95, K.white, 0, 0.3, -0.1, { tw: 0.65, td: 0.65 });
      A.near && A.b(0.62, 0.1, 0.86, A.C1, 0, 0.46, -0.1, { tw: 0.94, td: 0.95 });
      for (const k of [1, -1]) A.slab([[0.1, 0.4], [2.0, 0.55], [2.0, 0.65], [0.1, 0.75]], 0.12, K.white, k * 0.22);
      A.near && (A.z(0.09, 0.05, 1.7, K.white, 0, 0.58, 0.2, 7), A.glow(NEON.violet), A.ball(0.14, K.white, 0, 0.6, 1.95, [1, 1, 1], 8, 5), A.glow([3.2, 1.8, 3.8]));
    }, { ry: q }); // prettier-ignore
  }
  // the spire
  for (let i = 0; i < 3; i++) A.group(() => A.slab([[0.25, 3.6], [1.3, 3.6], [0.6, 6.2], [0.28, 8.6], [0.18, 6.0]], 0.3, i ? K.white : A.C1, 0, 0.5), 0, 0, z0, i * 2.094 + 0.5); // prettier-ignore
  A.near && (A.t(0.22, 0.12, 5.0, K.white, 0, 3.6, z0, 8), A.glow(NEON.violet));
  [
    [6.4, 1.5],
    [7.8, 1.0],
  ].forEach(([y, r], i) =>
    // prettier-ignore
    A.part('ring' + (i + 1), 'rotor', [0, y, z0], 'y', () => {
      const m = A.near ? 20 : 7;
      A.t(r, r, 0.16, K.white, 0, 0, 0, m, { open: 1 });
      if (A.near) A.t(r, r * 0.86, 0.02, K.white, 0, 0.16, 0, m, { open: 1 }), A.t(r * 0.86, r, 0.02, K.white, 0, 0, 0, m, { open: 1 }), A.t(r * 0.86, r * 0.86, 0.16, K.white, 0, 0, 0, m, { open: 1 }), A.glow(NEON.violet), flipLast(A), A.b(0.3, 0.24, 0.4, A.C1, r * 0.95, -0.03, 0, { under: 1 }); // prettier-ignore
    }),
  );
  A.near && (A.ball(0.3, K.white, 0, 9.2, z0, [1, 1.5, 1], 8, 6), A.glow([3.2, 2.0, 3.8]));
  A.lights.push([0, 7, z0, 2, '#c08cff'], [0, 1.6, z0 + 5.2, 1, '#c08cff'], [4.6, 1.6, z0, 0.8, '#c08cff'], [-4.6, 1.6, z0, 0.8, '#c08cff']);
});
export const HARBOURS = ALL;
export const KIT = ALL;
