// Animals, drawn in one go per kind: horses for knights and heroes, cart horses, oxen, cows, sheep, pigs, dogs and hens. Legs move in the shader.
// class Herd: new Herd(scene root, eyeAt) · put(kind, x,y,z, yaw, size, seed, phase, gait, o) for each animal · end() once a frame
//   gait 0 stands, 1 walks, 2 runs, and between · o: {c1, c2, sign, wear 0 nothing 1 saddle and cloth 2 harness 3 saddle and a small blanket, fall 0..1, head 0 up .. 1 grazing, rear, side}
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, lathe, free, M } from './models.js';
import { paintMat, warm, rootOf } from './fx.js';
import { REEL } from './reel.js';
const PI = Math.PI,
  H = PI / 2,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  sph = (r, a, b) => new THREE.SphereGeometry(r, a, b),
  box = (a, b, c) => new THREE.BoxGeometry(a, b, c),
  cone = (r, h, n) => new THREE.ConeGeometry(r, h, n);
const WH = '#ffffff|13',
  HOOF = '#2c221a|0',
  EYE = '#120d0a|0',
  PINK = '#c98d7c|13';
// limb: 0 body, 1 neck and head, 2-5 upper legs (front left, front right, back left, back right), 6-9 lower legs, 10 tail, 11 cloth
// role: 0 as painted, 1 coat, 2 mane and tail, 3 first colour, 4 second colour, 5 sign on first colour · only: 1 with a saddle, 2 with a harness, 3 patches
function beast(kind, q) {
  const G = [],
    near = q > 1,
    mid = q > 0,
    n = [5, 7, 10][q];
  const P = (limb, role, only, piv, kn, ...g) => {
    for (const x of g) {
      const c = x.attributes.position.count,
        a = new Float32Array(c * 3),
        b = new Float32Array(c * 3),
        d = new Float32Array(c * 3);
      for (let i = 0; i < c; i++) {
        a.set([limb, role, only], i * 3);
        b.set(piv, i * 3);
        d.set(kn, i * 3);
      }
      x.setAttribute('aux', new THREE.BufferAttribute(a, 3));
      x.setAttribute('pv', new THREE.BufferAttribute(b, 3));
      x.setAttribute('kn', new THREE.BufferAttribute(d, 3));
      G.push(x);
    }
  };
  const O = [0, 0, 0],
    bar = (a, b, r0, r1, c, m = mid ? n - 2 : 4) => {
      const A = new THREE.Vector3(...a),
        B = new THREE.Vector3(...b),
        L = A.distanceTo(B),
        g = new THREE.CylinderGeometry(r1, r0, L, m);
      g.translate(0, L / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
      g.translate(...a);
      return part(g, c);
    };
  const legs = (xf, zf, zb, top, knee, rt, rk, rf, big = 1) => {
    [
      [-xf, zf],
      [xf, zf],
      [-xf, zb],
      [xf, zb],
    ].forEach(([x, z], i) => {
      const pv = [x, top, z],
        back = i > 1,
        kz = back ? z - 0.02 * big : z,
        kn = [x, knee, kz];
      P(2 + i, 1, 0, pv, kn, bar([x, knee - 0.01, kz], [x * 0.86, top + 0.05, z], rk, rt * (back ? 1.25 : 1), WH));
      P(6 + i, 1, 0, pv, kn, bar([x, rf * 1.5, kz], [x, knee + 0.012, kz], rf, rk * 0.95, WH));
      P(6 + i, 0, 0, pv, kn, part(new THREE.CylinderGeometry(rf * 1.0, rf * 1.45, rf * 1.9, mid ? 6 : 4), HOOF, [x, rf * 0.95, kz + 0.004]));
    });
  };
  // a body from rings along z: [z, y, half width, half height]
  const hull = (R, limb = 0, role = 1, only = 0, pv = O, grow = 0) => {
    const f = free(1),
      m = n + 1,
      at = (j, i) => {
        const [z, y, w, h] = R[j],
          a = (i / m) * 2 * PI;
        return [Math.sin(a) * (w + grow), y + Math.cos(a) * (h + grow), z, i / m, j * 0.2];
      };
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < m; i++) f.quad(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1));
    P(limb, role, only, pv, O, part(f.done(), WH));
  };
  if (kind === 'horse') {
    const top = 0.52,
      pv = [0, 0.66, 0.38];
    hull(
      mid
        ? [
            [-0.53, 0.69, 0.03, 0.04],
            [-0.49, 0.685, 0.115, 0.125],
            [-0.36, 0.67, 0.168, 0.18],
            [-0.14, 0.655, 0.15, 0.158],
            [0.08, 0.635, 0.158, 0.18],
            [0.28, 0.66, 0.15, 0.192],
            [0.42, 0.675, 0.112, 0.145],
            [0.49, 0.68, 0.04, 0.06],
          ]
        : [
            [-0.52, 0.67, 0.06, 0.06],
            [-0.34, 0.655, 0.165, 0.175],
            [0.12, 0.63, 0.16, 0.185],
            [0.36, 0.66, 0.14, 0.17],
            [0.48, 0.69, 0.03, 0.04],
          ],
    );
    [
      [-0.095, 0.33],
      [0.095, 0.33],
      [-0.095, -0.36],
      [0.095, -0.36],
    ].forEach(([x, z], i) => {
      const back = i > 1,
        kz = back ? z - 0.035 : z,
        pv = [x, top, z],
        kn = [x, 0.27, kz],
        m = mid ? n - 2 : 4,
        tube = (L, limb) => {
          const f = free(1),
            at = (j, i) => {
              const [y, w, d, c] = L[j],
                a = (i / m) * 2 * PI;
              return [x * (y > 0.4 ? 1 - (0.14 * (y - 0.4)) / 0.2 : 1) + Math.sin(a) * w, y, c + Math.cos(a) * d, i / m, y * 2];
            };
          for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < m; i++) f.quad(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i));
          P(limb, 1, 0, pv, kn, part(f.done(), WH));
        };
      tube(
        mid
          ? [
              [0.255, 0.031, 0.036, kz],
              [0.31, 0.032, 0.04, kz + (back ? 0.008 : 0)],
              [0.42, back ? 0.056 : 0.047, back ? 0.088 : 0.062, z],
              [0.6, 0.066, back ? 0.125 : 0.092, z],
            ]
          : [
              [0.255, 0.032, 0.038, kz],
              [0.42, 0.052, 0.075, z],
              [0.6, 0.066, 0.11, z],
            ],
        2 + i,
      );
      tube(
        near
          ? [
              [0.045, 0.026, 0.03, kz + 0.012],
              [0.08, 0.027, 0.031, kz + 0.002],
              [0.115, 0.02, 0.024, kz - 0.004],
              [0.2, 0.021, 0.027, kz - 0.004],
              [0.25, 0.032, 0.036, kz],
              [0.282, 0.031, 0.036, kz],
            ]
          : [
              [0.045, 0.026, 0.03, kz + 0.008],
              [0.12, 0.021, 0.026, kz - 0.002],
              [0.282, 0.032, 0.037, kz],
            ],
        6 + i,
      );
      P(6 + i, 0, 0, pv, kn, part(new THREE.CylinderGeometry(0.027, 0.038, 0.052, mid ? 7 : 4), HOOF, [x, 0.026, kz + 0.014]));
    });
    const nk = mid
      ? [
          [0.3, 0.62, 0.115, 0.145],
          [0.42, 0.78, 0.08, 0.115],
          [0.53, 0.93, 0.058, 0.085],
          [0.6, 1.02, 0.05, 0.062],
        ]
      : [
          [0.3, 0.62, 0.11, 0.14],
          [0.58, 1.0, 0.052, 0.07],
        ];
    {
      const f = free(1),
        m = n,
        at = (j, i) => {
          const [z, y, w, h] = nk[j],
            a = (i / m) * 2 * PI,
            ca = Math.cos(a) * h;
          return [Math.sin(a) * w, y + ca * 0.62, z - ca * 0.78, i / m, j * 0.2];
        };
      for (let j = 0; j < nk.length - 1; j++) for (let i = 0; i < m; i++) f.quad(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1));
      P(1, 1, 0, pv, O, part(f.done(), WH));
    }
    P(
      1,
      1,
      0,
      pv,
      O,
      ((f) => {
        const m = mid ? n : 5,
          L = mid
            ? [
                [-0.03, 0.02, 0.025],
                [0, 0.05, 0.066],
                [0.07, 0.061, 0.084],
                [0.14, 0.054, 0.076],
                [0.22, 0.038, 0.05],
                [0.27, 0.04, 0.044],
                [0.305, 0.034, 0.036],
                [0.318, 0.004, 0.004],
              ]
            : [
                [-0.03, 0.02, 0.03],
                [0.06, 0.06, 0.082],
                [0.2, 0.04, 0.052],
                [0.318, 0.02, 0.022],
              ],
          at = (j, i) => {
            const [t, w, h] = L[j],
              a = (i / m) * 2 * PI,
              c = Math.cos(a) * h;
            return [Math.sin(a) * w, 1.052 - t * 0.66 + c * 0.75 - (t > 0.05 && t < 0.18 ? 0.008 : 0), 0.6 + t * 0.75 + c * 0.66, i / m, t];
          };
        for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < m; i++) f.quad(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1));
        return part(f.done(), WH);
      })(free(1)),
    );
    for (const s of [-1, 1]) P(1, 1, 0, pv, O, part(cone(0.022, 0.09, 4), WH, [s * 0.04, 1.12, 0.585], [-0.15, 0, s * -0.12]));
    if (near)
      for (const s of [-1, 1])
        P(1, 0, 0, pv, O, part(sph(0.013, 5, 4), EYE, [s * 0.053, 1.004, 0.684]), part(box(0.006, 0.012, 0.01), EYE, [s * 0.027, 0.866, 0.838]));
    {
      const f = free(2),
        L = [
          [0.62, 1.11],
          [0.54, 1.09],
          [0.45, 0.98],
          [0.36, 0.86],
          [0.28, 0.8],
        ],
        B = [
          [0.62, 1.06],
          [0.5, 0.97],
          [0.4, 0.86],
          [0.31, 0.76],
          [0.23, 0.72],
        ];
      for (let i = 0; i < 4; i++)
        for (const s of [-1, 1]) {
          const v = (p, x, u, w) => [x, p[1], p[0], u, w],
            a = v(L[i], 0, i * 0.2, 0),
            b = v(L[i + 1], 0, i * 0.2 + 0.2, 0),
            c = v(B[i + 1], s * 0.075, i * 0.2 + 0.2, 1),
            d = v(B[i], s * 0.06, i * 0.2, 1);
          s > 0 ? f.quad(a, b, c, d) : f.quad(a, d, c, b);
        }
      P(1, 2, 0, pv, O, part(f.done(), '#ffffff|2'));
    }
    P(
      10,
      2,
      0,
      [0, 0.76, -0.5],
      O,
      part(
        lathe(
          [
            [0.018, 0],
            [0.034, -0.1],
            [0.058, -0.26],
            [0.04, -0.4],
            [0, -0.48],
          ].reverse(),
          mid ? 6 : 4,
        ),
        '#ffffff|2',
        [0, 0.77, -0.53],
        [0.22, 0, 0],
      ),
    );
    // cloth with the owner's colours, saddle, bridle
    const cl = (z0, z1, yb, role, only = 1) => {
      const f = free(1),
        K = mid ? 5 : 3,
        at = (j, a) => {
          const z = z0 + ((z1 - z0) * j) / K,
            w = 0.186 + 0.012 * Math.sin(j * 2),
            s = Math.sign(a),
            t = Math.abs(a);
          return t < 0.5
            ? [s * t * 2 * w * 0.82, 0.845 - t * t * 0.1, z, 0.5 + a * 0.5, j / K]
            : [s * (w * 0.82 + (t - 0.5) * 2 * 0.055), 0.8 - (t - 0.5) * 2 * (0.8 - yb - 0.02 * Math.sin(j * 2.1)), z, 0.5 + a * 0.5, j / K];
        },
        S = [-1, -0.75, -0.5, 0, 0.5, 0.75, 1];
      for (let j = 0; j < K; j++)
        for (let i = 0; i < S.length - 1; i++) {
          f.quad(at(j, S[i]), at(j + 1, S[i]), at(j + 1, S[i + 1]), at(j, S[i + 1]));
          f.quad(at(j, S[i + 1]), at(j + 1, S[i + 1]), at(j + 1, S[i]), at(j, S[i]));
        }
      P(11, role, only, O, O, part(f.done(), '#ffffff|6'));
    };
    cl(-0.27, 0.17, 0.6, 3, 4);
    cl(-0.3, -0.255, 0.59, 4, 4);
    cl(-0.5, 0.1, 0.4, 3);
    cl(-0.515, -0.46, 0.385, 4);
    if (mid) {
      cl(0.05, 0.105, 0.385, 4);
      for (const s of [-1, 1]) {
        const f = free(2),
          z = [-0.38, -0.1],
          y = [0.46, 0.74],
          x = s * 0.232,
          v = (a, b) => [x, y[b], z[a], s > 0 ? 1 - a : a, 1 - b];
        s > 0 ? f.quad(v(0, 0), v(0, 1), v(1, 1), v(1, 0)) : f.quad(v(0, 0), v(1, 0), v(1, 1), v(0, 1));
        P(11, 5, 1, O, O, part(f.done(), '#ffffff|6'));
      }
    }
    P(0, 0, 5, O, O, part(sph(0.13, mid ? 8 : 5, mid ? 5 : 3), '#5a3822|6', [0, 0.815, 0.02], [0, 0, 0], [1.05, 0.42, 1.25]));
    if (mid)
      P(
        0,
        0,
        5,
        O,
        O,
        part(box(0.2, 0.12, 0.03), '#4a2d1b|6', [0, 0.87, -0.13], [-0.25, 0, 0]),
        part(box(0.06, 0.09, 0.04), '#4a2d1b|6', [0, 0.88, 0.15], [0.3, 0, 0]),
      );
    if (near)
      P(
        1,
        0,
        5,
        pv,
        O,
        part(new THREE.CylinderGeometry(1, 1, 0.016, 9, 1, true), '#3a2417|6', [0, 0.92, 0.75], [2.29, 0, 0], [0.0455, 1, 0.057]),
        part(new THREE.CylinderGeometry(1, 1, 0.016, 9, 1, true), '#3a2417|6', [0, 1.019, 0.638], [2.29, 0, 0], [0.061, 1, 0.082]),
      );
    P(
      0,
      0,
      2,
      O,
      O,
      part(new THREE.TorusGeometry(0.15, 0.035, mid ? 6 : 4, mid ? 12 : 7), '#4a2d1b|6', [0, 0.68, 0.4], [-0.5, 0, 0], [0.9, 1.25, 1]),
    );
    if (mid) for (const s of [-1, 1]) P(0, 0, 2, O, O, part(box(0.018, 0.035, 1.3), '#5b3d25|1', [s * 0.185, 0.58, -0.28]));
  } else if (kind === 'ox' || kind === 'cow') {
    const k = kind === 'ox' ? 1 : 0.92,
      pv = [0, 0.6, 0.36];
    hull(
      [
        [-0.5, 0.58, 0.05, 0.05],
        [-0.44, 0.57, 0.14, 0.14],
        [-0.18, 0.52, 0.185, 0.185],
        [0.1, 0.52, 0.185, 0.2],
        [0.34, 0.56, 0.15, 0.18],
        [0.46, 0.59, 0.06, 0.08],
      ].map((a) => a.map((v, i) => (i < 2 ? v : v * k))),
    );
    legs(0.105, 0.29, -0.34, 0.42, 0.21, 0.055, 0.036, 0.03);
    P(
      1,
      1,
      0,
      pv,
      O,
      bar([0, 0.58, 0.36], [0, 0.7, 0.55], 0.12, 0.085, WH, mid ? n : 5),
      part(sph(0.088, mid ? n : 5, mid ? 6 : 4), WH, [0, 0.71, 0.6], [0.5, 0, 0], [0.9, 0.95, 1.15]),
      bar([0, 0.7, 0.64], [0, 0.61, 0.76], 0.07, 0.055, WH, mid ? n : 5),
    );
    P(1, 0, 0, pv, O, part(sph(0.055, mid ? 7 : 4, 4), PINK, [0, 0.6, 0.775], [0, 0, 0], [1.1, 0.8, 0.7]));
    for (const s of [-1, 1]) {
      P(1, 0, 0, pv, O, part(cone(0.02, 0.15, 5), '#e4d8bd|0', [s * 0.12, 0.8, 0.6], [0, 0, s * -1.0]));
      if (mid) P(1, 1, 0, pv, O, part(sph(0.045, 5, 4), WH, [s * 0.12, 0.725, 0.56], [0, 0, s * 0.3], [1.3, 0.4, 0.7]));
      if (near) P(1, 0, 0, pv, O, part(sph(0.013, 5, 4), EYE, [s * 0.07, 0.73, 0.665]));
    }
    if (mid)
      for (const [x, y, z, a] of [
        [0.13, 0.6, 0.12, 0.1],
        [-0.12, 0.62, -0.18, 0.13],
        [0.12, 0.56, -0.34, 0.1],
        [-0.13, 0.52, 0.22, 0.09],
      ])
        P(0, 0, 3, O, O, part(sph(a, 7, 5), '#efe6d6|13', [x * 0.84, y, z], [0, 0, 0], [0.65, 0.9, 1.2]));
    P(10, 2, 0, [0, 0.64, -0.48], O, bar([0, 0.24, -0.54], [0, 0.64, -0.49], 0.024, 0.012, WH, 4));
    if (kind === 'cow' && mid) P(0, 0, 0, O, O, part(sph(0.075, 6, 4), PINK, [0, 0.345, -0.2]));
    if (kind === 'ox') {
      P(0, 0, 2, O, O, part(box(0.62, 0.055, 0.075), '#5b3d25|1', [0, 0.8, 0.36]));
    }
  } else if (kind === 'sheep') {
    const pv = [0, 0.32, 0.2];
    for (const [x, y, z, r] of mid
      ? [
          [0, 0.27, 0, 0.15],
          [0, 0.28, 0.12, 0.125],
          [0, 0.28, -0.12, 0.13],
          [0.07, 0.32, 0.03, 0.1],
          [-0.07, 0.32, -0.04, 0.1],
          [0.05, 0.25, -0.1, 0.1],
        ]
      : [
          [0, 0.27, 0.06, 0.15],
          [0, 0.28, -0.09, 0.15],
        ])
      P(
        0,
        1,
        0,
        O,
        O,
        part(new THREE.IcosahedronGeometry(r, near ? 1 : mid ? 1 : 0), '#ffffff|2', [x, y, z], [x * 9, z * 9, 0], [1, 0.9, 1.08], 0.04),
      );
    legs(0.065, 0.1, -0.12, 0.18, 0.09, 0.024, 0.018, 0.014, 0.4);
    P(1, 2, 0, pv, O, part(sph(0.055, mid ? 7 : 5, mid ? 5 : 3), WH, [0, 0.33, 0.27], [0.7, 0, 0], [0.85, 1, 1.5]));
    P(1, 1, 0, pv, O, part(new THREE.IcosahedronGeometry(0.055, 0), '#ffffff|2', [0, 0.375, 0.215]));
    if (mid) for (const s of [-1, 1]) P(1, 2, 0, pv, O, part(cone(0.018, 0.07, 4), WH, [s * 0.062, 0.345, 0.235], [0, 0, s * -1.9]));
  } else if (kind === 'pig') {
    const pv = [0, 0.24, 0.22];
    hull([
      [-0.27, 0.24, 0.03, 0.03],
      [-0.22, 0.24, 0.1, 0.11],
      [-0.02, 0.235, 0.125, 0.135],
      [0.16, 0.24, 0.105, 0.12],
      [0.24, 0.25, 0.06, 0.07],
    ]);
    legs(0.07, 0.15, -0.16, 0.16, 0.08, 0.032, 0.022, 0.018, 0.4);
    P(
      1,
      1,
      0,
      pv,
      O,
      part(sph(0.085, mid ? 8 : 5, mid ? 6 : 4), WH, [0, 0.25, 0.27], [0, 0, 0], [0.9, 0.95, 1.05]),
      part(new THREE.CylinderGeometry(0.033, 0.04, 0.07, mid ? 7 : 5), WH, [0, 0.225, 0.36], [H, 0, 0]),
    );
    for (const s of [-1, 1]) P(1, 1, 0, pv, O, part(cone(0.032, 0.07, 4), WH, [s * 0.055, 0.325, 0.27], [0.9, 0, s * -0.3]));
    P(10, 1, 0, [0, 0.28, -0.26], O, part(new THREE.TorusGeometry(0.022, 0.008, 4, 7), WH, [0, 0.29, -0.28]));
  } else if (kind === 'dog') {
    const pv = [0, 0.27, 0.14];
    hull([
      [-0.2, 0.26, 0.03, 0.03],
      [-0.15, 0.25, 0.055, 0.06],
      [0.03, 0.25, 0.062, 0.075],
      [0.14, 0.265, 0.055, 0.07],
      [0.2, 0.28, 0.03, 0.03],
    ]);
    legs(0.04, 0.12, -0.14, 0.2, 0.1, 0.022, 0.015, 0.012, 0.3);
    P(
      1,
      1,
      0,
      pv,
      O,
      bar([0, 0.27, 0.15], [0, 0.36, 0.22], 0.05, 0.038, WH),
      part(sph(0.05, mid ? 7 : 5, mid ? 5 : 3), WH, [0, 0.375, 0.245], [0, 0, 0], [0.95, 0.95, 1.1]),
      bar([0, 0.365, 0.27], [0, 0.35, 0.345], 0.03, 0.02, WH, 5),
    );
    for (const s of [-1, 1]) P(1, 2, 0, pv, O, part(cone(0.02, 0.055, 4), WH, [s * 0.035, 0.42, 0.235], [-0.2, 0, s * -0.3]));
    P(10, 2, 0, [0, 0.29, -0.19], O, bar([0, 0.29, -0.19], [0, 0.4, -0.3], 0.016, 0.006, WH, 4));
  } else {
    const pv = [0, 0.13, 0.06];
    P(0, 1, 0, O, O, part(sph(0.075, mid ? 8 : 5, mid ? 6 : 4), WH, [0, 0.12, 0], [-0.25, 0, 0], [0.82, 0.85, 1.2]));
    for (const [i, s] of [
      [2, -1],
      [3, 1],
    ])
      P(i, 0, 0, [s * 0.03, 0.08, 0], [s * 0.03, 0.04, 0], bar([s * 0.03, 0, 0.01], [s * 0.03, 0.08, 0], 0.007, 0.009, '#d99a3a|0', 3));
    P(10, 2, 0, [0, 0.15, -0.07], O, part(cone(0.05, 0.11, 4), WH, [0, 0.19, -0.1], [-0.75, 0, 0], [0.5, 1, 1]));
    P(1, 1, 0, pv, O, bar([0, 0.13, 0.05], [0, 0.215, 0.085], 0.04, 0.026, WH, 5), part(sph(0.032, mid ? 6 : 4, mid ? 5 : 3), WH, [0, 0.225, 0.09]));
    P(
      1,
      0,
      0,
      pv,
      O,
      part(cone(0.012, 0.04, 4), '#e0a030|0', [0, 0.222, 0.13], [H, 0, 0]),
      part(box(0.01, 0.035, 0.045), '#c22c1e|0', [0, 0.262, 0.088]),
    );
  }
  for (const g of G) {
    const p = g.attributes.position,
      c = g.attributes.color,
      N = g.attributes.normal,
      l = g.attributes.aux;
    for (let i = 0; i < p.count; i++) {
      const L = l.getX(i),
        k = (0.8 + 0.2 * N.getY(i)) * (L > 5 && L < 10 ? 0.72 : L > 1 && L < 6 ? 0.86 : 1);
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
  }
  return mergeVertices(M(G), 2e-4);
}

const BEND = `
void rx(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); p+=o; }
void rz(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y); n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); p+=o; }
void ry(inout vec3 p,inout vec3 n,float a){ float c=cos(a),s=sin(a); p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z); }
void man(inout vec3 p,inout vec3 n,out bool gone){ int L=int(aux.x+.5),R=int(aux.y+.5),O=int(aux.z+.5),W=int(iT.w+.5); float sd=iB.y,ph=iB.z,g=iB.w,wk=clamp(g,0.,1.),ga=clamp(g-1.,0.,1.); vS=sd; gone=O==1&&W!=1||O==2&&W!=2||O==3&&fract(sd*9.7)>.62||O==4&&W!=3||O==5&&W!=1&&W!=3; vec2 q0=p.xz+p.yy*vec2(.6,.3);
  vec3 coat=iD.rgb; if(R==1) vC*=coat; else if(R==2) vC*=iD.w>.5?coat*.25:mix(coat*.45,vec3(.75,.70,.60),step(.8,fract(sd*17.3))*.8); else if(R==3) vC*=iT.rgb; else if(R==4) vC*=iU.rgb; else if(R==5){ vC*=iT.rgb; vD=iU.rgb; vE=iU.w; }
  if(L>=2&&L<=9){ int i=(L-2)%4; float ow=i==0?0.:i==1?3.14:i==2?1.75:4.9, og=i==0?0.:i==1?.55:i==2?2.75:3.25, o=mix(ow,og,ga), s=sin(ph+o),c=cos(ph+o); float a=wk*mix(.42,.86,ga)*s+(i>1?ga*.12:ga*-.12), k=wk*mix(.62,1.35,ga)*max(0.,c); if(i<2) a-=iC.z*(i==0?1.1:.85),k+=iC.z*1.5; if(L>=6) rx(p,n,kn,k); rx(p,n,pv,-a); }
  else if(L==1){ float a=iC.y*1.35+wk*.06*sin(ph*2.)+ga*(.26+.10*sin(ph))+.05*sin(uTime*.7+sd*30.)*(1.-wk)-iC.z*.3; rx(p,n,pv,a); ry(p,n,.22*sin(uTime*.43+sd*50.)*(1.-wk)*smoothstep(.2,.5,p.z)); }
  else if(L==10){ rx(p,n,pv,ga*.95+wk*.10+.07*sin(uTime*1.3+sd*9.)); rz(p,n,pv,.22*sin(uTime*2.1+sd*40.)*(1.-ga)); }
  else if(L==11){ float h=smoothstep(.72,.40,p.y); p.x*=1.+h*(.10*wk*abs(sin(ph))+.05*ga); p.z-=h*ga*.10; p.z+=h*.02*sin(uTime*2.+p.z*9.+sd*9.); }
  rx(p,n,vec3(0.,.5,0.),ga*.085*cos(ph+.6)); rx(p,n,vec3(0.,.5,-.36),-iC.z*.62); p.y+=ga*.055*sin(ph+1.2)+wk*(1.-ga)*.010*sin(ph*2.);
  if(iC.x!=0.){ rz(p,n,vec3(0.,.12,0.),iC.x*1.42); p.y+=.05*abs(iC.x); } p*=iB.x; n=normalize(n); ry(p,n,iA.w); p+=iA.xyz; vH=vec4(0.,1.,q0); }`;
const HEAD = `in vec3 aux,pv,kn; in vec4 iA,iB,iC,iD,iT,iU; ${BEND}`,
  // for a crowd: aM coat blue, steps a step ago and now, - · aN coat green, gait a step ago and now · aS size, seed, coat red, dark mane · aV fall a step ago and now, head, rear
  CROWD = `${REEL} in vec3 aux,pv,kn; vec4 iA,iB,iC,iD,iT,iU; ${BEND.replace(
    'int L=int(aux.x+.5),R=',
    'vec3 at=mix(aP0.xyz,aP1.xyz,uMix); iA=vec4(at,mix(aP0.w,aP1.w,uMix)); iB=vec4(aS.x*bigger(at),aS.y,mix(aM.y,aM.z,uMix),mix(aN.y,aN.z,uMix)); iC=vec4(mix(aV.x,aV.y,uMix),aV.z,aV.w,0.); iD=vec4(aS.z,aN.x,aM.x,aS.w); iT=aT; iU=aU; int L=int(aux.x+.5),R=',
  )}`;
export const crowdBeastMat = (own) => paintMat('MAN', CROWD, own);
export const beastShape = (kind, q) => (shape[kind + q] ??= beast(kind, q));
// the coat of one animal: straight colours
export const coatOf = (kind, seed) => COAT[kind][Math.floor(seed * COAT[kind].length * 0.9999)];
const N = 24,
  AT = ['iA', 'iB', 'iC', 'iD', 'iT', 'iU'],
  KINDS = ['horse', 'ox', 'cow', 'sheep', 'pig', 'dog', 'hen'],
  shape = {};
// coats: straight colours, picked by seed
const COAT = {
  horse: [
    [0.3, 0.145, 0.062],
    [0.2, 0.095, 0.045],
    [0.052, 0.04, 0.036],
    [0.44, 0.25, 0.115],
    [0.4, 0.37, 0.33],
    [0.23, 0.12, 0.06],
    [0.47, 0.44, 0.39],
  ],
  ox: [
    [0.36, 0.2, 0.095],
    [0.25, 0.13, 0.065],
    [0.5, 0.4, 0.27],
  ],
  cow: [
    [0.34, 0.155, 0.07],
    [0.075, 0.058, 0.05],
    [0.45, 0.29, 0.15],
    [0.58, 0.51, 0.42],
  ],
  sheep: [
    [0.56, 0.52, 0.43],
    [0.5, 0.45, 0.36],
    [0.58, 0.54, 0.46],
    [0.18, 0.14, 0.11],
  ],
  pig: [
    [0.66, 0.38, 0.31],
    [0.58, 0.33, 0.26],
    [0.22, 0.15, 0.12],
  ],
  dog: [
    [0.36, 0.22, 0.11],
    [0.1, 0.08, 0.07],
    [0.5, 0.42, 0.32],
    [0.25, 0.21, 0.18],
  ],
  hen: [
    [0.42, 0.16, 0.06],
    [0.68, 0.62, 0.52],
    [0.16, 0.1, 0.07],
    [0.52, 0.3, 0.11],
  ],
};
// how much the seat of a horse rises and tips, so that the rider goes with it
export const seat = (ph, g) => {
  const w = clamp(g, 0, 1),
    a = clamp(g - 1, 0, 1);
  return { y: a * 0.055 * Math.sin(ph + 1.2) + w * (1 - a) * 0.01 * Math.sin(ph * 2), tip: a * 0.085 * Math.cos(ph + 0.6) };
};
export class Herd {
  constructor(root, o = {}) {
    this.root = root = root.isScene ? rootOf(root) : root;
    this.mat = paintMat('MAN', HEAD);
    this.sets = {};
    for (const k of o.kinds || KINDS) for (let q = 0; q < 3; q++) this.set(k, q, k === 'horse' ? o.cap || 200 : o.few || 64);
  }
  set(kind, q, cap) {
    const k = kind + q;
    if (this.sets[k]) return this.sets[k];
    const f = (shape[k] ??= beast(kind, q)),
      g = new THREE.InstancedBufferGeometry();
    for (const a in f.attributes) g.setAttribute(a, f.attributes[a]);
    g.setIndex(f.index);
    const d = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * N), N, 1);
    d.setUsage(THREE.DynamicDrawUsage);
    AT.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(d, 4, i * 4)));
    const me = new THREE.Mesh(g, this.mat);
    me.frustumCulled = false;
    me.cast = 2;
    me.renderOrder = -1.9;
    this.root.add(me);
    warm(me, (n) => (g.instanceCount = n));
    return (this.sets[k] = { g, d, me, n: 0, cap });
  }
  put(kind, x, y, z, yaw, size, seed, phase, gait, o, d2 = 0) {
    const s = this.sets[kind + (d2 < 140 ? 2 : d2 < 620 ? 1 : 0)];
    if (!s || s.n >= s.cap) return;
    const D = s.d.array,
      m = s.n++ * N,
      C = COAT[kind],
      c = o?.coat || C[Math.floor(seed * C.length * 0.9999)],
      v = 0.82 + 0.36 * ((seed * 37.7) % 1),
      c1 = o?.c1 || c,
      c2 = o?.c2 || c;
    D[m] = x;
    D[m + 1] = y;
    D[m + 2] = z;
    D[m + 3] = yaw;
    D[m + 4] = size;
    D[m + 5] = seed;
    D[m + 6] = phase % (PI * 2);
    D[m + 7] = gait;
    D[m + 8] = (o?.fall || 0) * (o?.side || 1);
    D[m + 9] = o?.head || 0;
    D[m + 10] = o?.rear || 0;
    D[m + 11] = 0;
    D[m + 12] = c[0] * v;
    D[m + 13] = c[1] * v;
    D[m + 14] = c[2] * v;
    D[m + 15] = kind === 'sheep' ? 1 : 0;
    D[m + 16] = c1[0];
    D[m + 17] = c1[1];
    D[m + 18] = c1[2];
    D[m + 19] = o?.wear || 0;
    D[m + 20] = c2[0];
    D[m + 21] = c2[1];
    D[m + 22] = c2[2];
    D[m + 23] = o?.sign || 0;
  }
  end() {
    for (const k in this.sets) {
      const s = this.sets[k],
        c = s.me.cold;
      s.me.busy = s.n > 0;
      s.g.instanceCount = c ? Math.max(1, s.n) : s.n;
      s.me.visible = s.n > 0 || c;
      if (s.n) {
        s.d.clearUpdateRanges();
        s.d.addUpdateRange(0, s.n * N);
        s.d.needsUpdate = true;
      }
      s.n = 0;
    }
  }
}
