// Every shape in the game is made here in code. No outside art. y is up, fronts look toward +z, one tile is 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { B } from './tune.js';
const col = new THREE.Color();
let seed = 5;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
// A colour can carry its surface: '#8a5a34|1' is that brown as planks. Numbers are in paint.js. Known colours have one already.
const SURF = {};
const surf = (n, l) => {
  for (const c of l.split(' ')) SURF[c] = n;
};
surf(1, '#8a5a34 #6d4527 #c79a63 #a98a5a #5b3c26 #4b3322 #7d5533');
surf(2, '#c9a24b #b8934a #d3b165 #e8c768');
surf(3, '#f1ece0 #ecd2a2 #e2cdb8 #f0ddba #d9c7a0 #cbb890 #f3dfb0 #dcd9cb');
surf(4, '#8f979b #6f787d #a7a99f #c3c8c6 #a5583c #a7afb1');
surf(5, '#c0683a #566e80 #5d7346 #7b4038 #a9713c');
surf(6, '#1f7f86 #14565e #c23a28 #8c2419 #4a3550 #33243a #d8c398');
surf(7, '#4d7c3f #3a6638 #6a9348 #3d5a2a #5b7a2e #7fa04a');
surf(8, '#6b4a2e #7d5937');
surf(9, '#e2a53a #e6b53c #dfe6e8 #2b3236 #c9d0d2 #d5dcde #eef3f4');
surf(11, '#ffc65a');
surf(13, '#d9a57c #8f5f42');
const QU = [
  [0, 0],
  [0.125, 0],
  [0, 0.25],
  [0, 0],
  [0, 0.2],
  [0, 1 / 6],
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
  [0, 0],
  [1, 1],
  [0, 0],
  [0, 0],
];
const VA = new THREE.Vector3(),
  VB = new THREE.Vector3(),
  VC = new THREE.Vector3();
const soften = (pos, cos) => {
  const n = pos.length / 3,
    f = new Float32Array(n),
    out = new Float32Array(n * 3),
    at = new Map();
  for (let i = 0; i < n; i += 3) {
    VA.fromArray(pos, i * 3);
    VB.fromArray(pos, i * 3 + 3).sub(VA);
    VC.fromArray(pos, i * 3 + 6).sub(VA);
    VB.cross(VC);
    for (let k = 0; k < 3; k++) {
      const j = i + k,
        key = Math.round(pos[j * 3] * 4e3) + ',' + Math.round(pos[j * 3 + 1] * 4e3) + ',' + Math.round(pos[j * 3 + 2] * 4e3);
      f[j] = VB.length() || 1e-9;
      out[j * 3] = VB.x;
      out[j * 3 + 1] = VB.y;
      out[j * 3 + 2] = VB.z;
      const l = at.get(key);
      if (l) l.push(j);
      else at.set(key, [j]);
    }
  }
  const r = new Float32Array(n * 3);
  for (const l of at.values())
    for (const i of l) {
      let x = 0,
        y = 0,
        z = 0;
      for (const j of l) {
        const d = (out[i * 3] * out[j * 3] + out[i * 3 + 1] * out[j * 3 + 1] + out[i * 3 + 2] * out[j * 3 + 2]) / (f[i] * f[j]);
        if (d > cos) {
          x += out[j * 3];
          y += out[j * 3 + 1];
          z += out[j * 3 + 2];
        }
      }
      const q = Math.hypot(x, y, z) || 1;
      r[i * 3] = x / q;
      r[i * 3 + 1] = y / q;
      r[i * 3 + 2] = z / q;
    }
  return r;
};
export function part(g, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], jit = 0.05, mt) {
  if (typeof color === 'string' && color.includes('|')) {
    const q = color.split('|');
    color = q[0];
    mt ??= +q[1];
  }
  mt ??= SURF[color] ?? 0;
  const S = Array.isArray(s) ? s : [s, s, s],
    kind = g.type,
    pr = g.parameters || {},
    wrap = (kind === 'CylinderGeometry' || kind === 'ConeGeometry' || kind === 'SphereGeometry') && g.attributes.uv;
  g = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'uv'].includes(k)) g.deleteAttribute(k);
  const P = g.attributes.position.array,
    n = P.length / 3,
    U = new Float32Array(n * 2),
    old = g.attributes.uv?.array;
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox,
    lo = [b.min.x * S[0], b.min.y * S[1], b.min.z * S[2]],
    sz = [(b.max.x - b.min.x) * S[0], (b.max.y - b.min.y) * S[1], (b.max.z - b.min.z) * S[2]];
  const Q = QU[mt],
    ou = 4 + (Q[0] ? Math.floor(rnd() * 24) * Q[0] * 2 : rnd() * 4),
    ov = 4 + (Q[1] ? Math.floor(rnd() * 12) * Q[1] : rnd() * 4),
    rad =
      kind === 'SphereGeometry'
        ? pr.radius || 1
        : kind === 'ConeGeometry'
          ? (pr.radius || 1) * 0.6
          : Math.max(pr.radiusTop || 0, pr.radiusBottom || 0) * 0.85;
  const own = g.userData.own,
    face = mt === 11,
    long = mt === 1 || mt === 12 || mt === 9;
  for (let i = 0; i < n; i += 3) {
    VA.fromArray(P, i * 3);
    VB.fromArray(P, i * 3 + 3).sub(VA);
    VC.fromArray(P, i * 3 + 6).sub(VA);
    VB.cross(VC);
    const nx = Math.abs(VB.x / S[0]),
      ny = Math.abs(VB.y / S[1]),
      nz = Math.abs(VB.z / S[2]);
    if (own) {
      for (let k = 0; k < 3; k++) {
        const j = i + k,
          z = own === 2 ? 0 : 1;
        U[j * 2] = ou * z + old[j * 2];
        U[j * 2 + 1] = ov * z + old[j * 2 + 1];
      }
      continue;
    }
    if (wrap && !face && ny < 0.97 * Math.hypot(nx, ny, nz)) {
      for (let k = 0; k < 3; k++) {
        const j = i + k;
        U[j * 2] = ou + (old[j * 2] * 6.283 * rad * (S[0] + S[2])) / 2;
        U[j * 2 + 1] =
          ov +
          old[j * 2 + 1] *
            (kind === 'SphereGeometry'
              ? rad * 3.1416 * S[1]
              : Math.hypot(sz[1], Math.abs((pr.radiusTop ?? 0) - (pr.radiusBottom ?? pr.radius ?? 0))));
      }
      continue;
    }
    let u = ny >= nx && ny >= nz ? 0 : nx >= nz ? 2 : 0,
      v = ny >= nx && ny >= nz ? 2 : 1;
    if (long && sz[u] > sz[v]) {
      const t = u;
      u = v;
      v = t;
    }
    for (let k = 0; k < 3; k++) {
      const j = i + k,
        a = P[j * 3 + u] * S[u] - lo[u],
        c = P[j * 3 + v] * S[v] - lo[v];
      if (face) {
        U[j * 2] = ou * 4 - ((ou * 4) % 1) + a / (sz[u] || 1);
        U[j * 2 + 1] = 4 + c / (sz[v] || 1);
      } else {
        U[j * 2] = ou + (long ? a - sz[u] / 2 + 0.0625 : a);
        U[j * 2 + 1] = ov + c;
      }
    }
  }
  g.applyMatrix4(
    new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...S)),
  );
  g.boundingBox = null;
  g.boundingSphere = null;
  g.setAttribute('normal', new THREE.BufferAttribute(soften(g.attributes.position.array, mt === 10 ? 0.8 : 0.48), 3));
  const a = new Float32Array(n * 3);
  col.set(color);
  const k = 1 + (rnd() - 0.5) * 2 * jit;
  for (let i = 0; i < n; i++) {
    a[i * 3] = col.r * k;
    a[i * 3 + 1] = col.g * k;
    a[i * 3 + 2] = col.b * k;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.setAttribute('mt', new THREE.BufferAttribute(new Float32Array(n).fill(mt), 1));
  return g;
}
export const reseed = (n) => (seed = n); // the same small chances again
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 10, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open),
  cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n),
  ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  ball = (r, n = 8, m = 6) => new THREE.SphereGeometry(r, n, m);
const front = (l) => l.map((g) => keepTri(g, (N, i) => N.getZ(i) > -0.9)); // for things flat on a wall: nobody sees their backs
const M = (a) => {
  const g = mergeGeometries(a);
  for (const x of a) x.dispose();
  return g;
};
const C = {
  wood: '#8a5a34',
  wood2: '#6d4527',
  beam: '#5a3a22|1',
  pale: '#c79a63',
  thatch: '#b59355|2',
  thatch2: '#9c7a42|2',
  shake: '#8d6f50|5',
  stone: '#a2a6a3|4',
  stone2: '#7f8687|4',
  stoneW: '#b8ae98|4',
  dark: '#2b3236|9',
  white: '#f1ece0|3',
  brass: '#e2a53a|9',
  teal: '#1f8f94|6',
  teal2: '#14565e|6',
  red: '#cc3d28|6',
  red2: '#8c2419|6',
  skin: '#dba67e|13',
  skin2: '#96664a|13',
  kelp: '#3d5a2a|7',
  kelp2: '#6b8440|7',
  shell: '#f3c9b0|0',
  salt: '#f7fbfb|0',
  leaf: '#5b8246|7',
  leaf2: '#3c6240|7',
  rope: '#d8c398|6',
  soil: '#6b4a2e|8',
  soil2: '#805a38|8',
  tile: '#c8683a|5',
  slate: '#5c7488|5',
  brick: '#b0603f|4',
  moss: '#68784f|5',
  plum: '#8a4038|5',
  glow: '#ffc65a|11',
  glass: '#3a4c56|11',
  gold: '#e6b53c|0',
  lime: '#c9d96a|7',
  apple: '#d23b2a|0',
  clay: '#a98a5a|1',
  steel: '#b4c0c6|9',
  grass: '#7d9750|7',
  bark: '#6e5138|12',
  cut: '#dcb884|12',
  rock: '#8d9290|10',
  rock2: '#777f80|10',
  linen: '#f4ecd8|6',
  iron: '#3a4146|9',
  copper: '#d07a3e|9',
  fur: '#54402f|2',
  fur2: '#33292a|2',
};
export const geo = {};
const cache = {};
const memo = (k, f) => {
  if (cache[k]) return cache[k];
  const old = seed;
  seed = 7;
  for (const c of k) seed = ((seed * 31 + c.charCodeAt(0)) % 2147483646) + 1;
  for (let i = 0; i < 3; i++) rnd();
  cache[k] = f();
  seed = old;
  return cache[k];
}; // each shape has its own seed, so it always looks the same
// ----- small helpers. y is always the underside -----
const H = Math.PI / 2,
  bx = (w, h, d, c, x = 0, y = 0, z = 0, ry = 0, jit) => part(box(w, h, d), c, [x, y + h / 2, z], [0, ry, 0], 1, jit);
const cy = (rt, rb, h, n, c, x = 0, y = 0, z = 0, ry = 0) => part(cyl(rt, rb, h, n), c, [x, y + h / 2, z], [0, ry, 0]);
const lie = (r, l, n, c, x, y, z, ax = 'z') => part(cyl(r, r, l, n), c, [x, y + r, z], ax === 'z' ? [H, 0, 0] : [0, 0, H]);
const oct = (r, c, x, y, z, s = 1) => part(new THREE.OctahedronGeometry(r), c, [x, y, z], [0, rnd() * 3, 0], s);
const orb = (r, c, x, y, z, s = 1, n = 7, m = 5) => part(ball(r, n, m), c, [x, y, z], [0, 0, 0], s, 0.03);
const rod = (p, q, w, c, n = 0) => {
  const a = new THREE.Vector3(...p),
    d = new THREE.Vector3(...q).sub(a),
    l = d.length(),
    e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return part(n ? cyl(w * 0.5, w * 0.5, l, n) : box(w, l, w), c, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [e.x, e.y, e.z]);
};
const put = (a, l, x = 0, y = 0, z = 0, ry = 0, s = 1) => {
  for (const g of l) {
    if (s !== 1) g.scale(s, s, s);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    a.push(g);
  }
};
const turn = (l, x = 0, y = 0, z = 0) => {
  for (const g of l) {
    if (x) g.rotateX(x);
    if (y) g.rotateY(y);
    if (z) g.rotateZ(z);
  }
  return l;
};
const fade = (g, y0, c0, y1, c1) => {
  const p = g.attributes.position,
    q = g.attributes.color,
    a = new THREE.Color(c0),
    b = new THREE.Color(c1),
    t = new THREE.Color(),
    j = 0.92 + rnd() * 0.16;
  for (let i = 0; i < p.count; i++) {
    t.lerpColors(a, b, Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0)))).multiplyScalar(j);
    q.setXYZ(i, t.r, t.g, t.b);
  }
  return g;
};
const keepTri = (g, ok) => {
  const n = g.attributes.normal,
    keep = [];
  for (let i = 0; i < n.count; i += 3) if (ok(n, i)) keep.push(i, i + 1, i + 2);
  const o = new THREE.BufferGeometry();
  for (const k in g.attributes) {
    const s = g.attributes[k],
      z = s.itemSize,
      a = new Float32Array(keep.length * z);
    keep.forEach((v, i) => {
      for (let q = 0; q < z; q++) a[i * z + q] = s.array[v * z + q];
    });
    o.setAttribute(k, new THREE.BufferAttribute(a, z));
  }
  return o;
};
const strip = (g) => keepTri(g, (n, i) => n.getY(i) > -0.95),
  foot = (g) => {
    const p = g.attributes.position;
    return keepTri(g, (n, i) => n.getY(i) > -0.95 || Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > 0.12);
  }; // drop undersides nobody can see
// a free mesh from corner lists. tri(...) takes points [x,y,z,u,v], seen anticlockwise from outside
const free = (own = 1) => {
  const P = [],
    U = [];
  const tri = (...q) => {
    for (const p of q) {
      P.push(p[0], p[1], p[2]);
      U.push(p[3] || 0, p[4] || 0);
    }
  };
  return {
    tri,
    quad: (a, b, c, d) => {
      tri(a, b, c);
      tri(a, c, d);
    },
    done: () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2));
      g.userData.own = own;
      return g;
    },
  };
};
// round body from a list of [radius,height], bottom to top. fold: how deep the pleats at each ring are, oval: flatter front to back
const lathe = (pr, n = 10, { fold = 0, nf = 5, oval = 1, lean = 0, open = 0 } = {}) => {
  const f = free(),
    pt = (i, j) => {
      const [r, y, k = 0] = pr[i],
        q = (j / n) * 6.2832,
        e = r * (1 + Math.cos(q * nf + 0.6) * (k || 0) * fold);
      return [Math.sin(q) * e, y, Math.cos(q) * e * oval + lean * y, (j / n) * 6.283 * pr[Math.min(i, 1)][0], y];
    };
  for (let i = 0; i < pr.length - 1; i++)
    for (let j = 0; j < n; j++) {
      if (open && i < open && (j < 1 || j > n - 2)) continue;
      const a = pt(i, j),
        b = pt(i, j + 1),
        c = pt(i + 1, j + 1),
        d = pt(i + 1, j);
      if (pr[i][0] < 1e-4) f.tri(a, c, d);
      else if (pr[i + 1][0] < 1e-4) f.tri(a, b, c);
      else f.quad(a, b, c, d);
    }
  return f.done();
};
// a roof with a sagging ridge and flared eaves. Ridge runs along z
const roofG = ({ w, d, rh, y, ov = 0.14, oz = 0.12, t = 0.1, sag = 0.05, kick = 0.05, nz = 6, ns = 3 }) => {
  const f = free(),
    hw = w / 2,
    m = rh / hw,
    R = hw + ov,
    len = Math.hypot(R, R * m),
    wob = Array.from({ length: (nz + 1) * (ns + 1) * 2 }, () => (rnd() - 0.5) * 0.02);
  const P = (k, s, z, dn) => {
    const zz = (z / nz) * 2 - 1,
      q = s / ns,
      X = q * R,
      ww = wob[(k > 0 && s ? 1 : 0) * (nz + 1) * (ns + 1) + s * (nz + 1) + z],
      Y = y + rh + t - m * X + kick * q * q * q - sag * (1 - zz * zz) * (1 - q * 0.45) + ww - (dn ? t : 0);
    return [k * (X - (dn ? t * 0.35 : 0)), Y, zz * (d / 2 + oz), zz * (d / 2 + oz) * k, (1 - q) * len - (dn ? t : 0)];
  };
  for (const k of [1, -1]) {
    const q = (a, b, c, e) => (k > 0 ? f.quad(a, b, c, e) : f.quad(e, c, b, a));
    for (let s = 0; s < ns; s++) {
      for (let z = 0; z < nz; z++) q(P(k, s, z), P(k, s, z + 1), P(k, s + 1, z + 1), P(k, s + 1, z));
      q(P(k, s, nz), P(k, s, nz, 1), P(k, s + 1, nz, 1), P(k, s + 1, nz));
      q(P(k, s, 0, 1), P(k, s, 0), P(k, s + 1, 0), P(k, s + 1, 0, 1));
    }
    for (let z = 0; z < nz; z++) q(P(k, ns, z), P(k, ns, z + 1), P(k, ns, z + 1, 1), P(k, ns, z, 1));
    const st = nz % 2 ? 1 : 2;
    for (let z = 0; z < nz; z += st) q(P(k, ns, z, 1), P(k, ns, z + st, 1), P(k, 0, z + st, 1), P(k, 0, z, 1));
  }
  return f.done();
};
const ridgeG = ({ d, rh, y, oz = 0.12, t = 0.1, sag = 0.05, nz = 6, r = 0.07 }) => {
  const f = free(),
    n = 5,
    P = (z, j) => {
      const zz = (z / nz) * 2 - 1,
        q = (j / n - 0.5) * 3.7;
      return [
        Math.sin(q) * r,
        y + rh + t - sag * (1 - zz * zz) + Math.cos(q) * r * 0.8 - 0.01,
        zz * (d / 2 + oz + 0.03),
        (j / n) * r * 4,
        zz * (d / 2 + oz),
      ];
    };
  for (let z = 0; z < nz; z++) for (let j = 0; j < n; j++) f.quad(P(z, j), P(z + 1, j), P(z + 1, j + 1), P(z, j + 1));
  for (const z of [0, nz]) for (let j = 1; j < n - 1; j++) z ? f.tri(P(z, 0), P(z, j + 1), P(z, j)) : f.tri(P(z, 0), P(z, j), P(z, j + 1));
  return f.done();
};
// timbers laid on a wall that is W wide and h high, middle at x 0, facing +z
const timbers = (W, h, posts = 2, brace = 1, c = C.beam) => {
  const a = [],
    T = (w, l, x, y, r = 0) => a.push(part(box(w, l, 0.05), c, [x, y, 0], [0, 0, r]));
  T(W, 0.05, 0, 0.025);
  T(W + 0.02, 0.06, 0, h - 0.03);
  for (let i = 0; i < posts; i++) {
    const x = -W / 2 + 0.03 + ((W - 0.06) * i) / (posts - 1);
    T(0.06, h, x, h / 2);
  }
  if (brace)
    for (const s of [-1, 1]) {
      const bw = Math.min(0.26, W * 0.24);
      T(0.045, Math.hypot(bw, h * 0.8), s * (W / 2 - 0.05 - bw / 2), h * 0.5, s * Math.atan2(bw, h * 0.8));
    }
  return front(a);
};
const gableT = (W, rh, c = C.beam) => {
  const a = [],
    T = (w, l, x, y, r = 0) => a.push(part(box(w, l, 0.05), c, [x, y, 0], [0, 0, r]));
  T(0.05, rh * 0.86, 0, rh * 0.43);
  T(W * 0.52, 0.05, 0, rh * 0.42);
  for (const s of [-1, 1]) T(0.045, rh * 0.5, s * W * 0.17, rh * 0.2, s * 0.75);
  return front(a);
};
// windows and doors face +z; ry turns them to another wall
const windowG = (w = 0.17, h = 0.19, { glow = 0, shut = 0, box: fb = 0 } = {}) => {
  const a = [
    bx(w + 0.05, h + 0.05, 0.05, C.beam, 0, -0.025, 0),
    bx(w, h, 0.035, glow ? C.glow : C.glass, 0, 0, 0.02),
    bx(w + 0.09, 0.03, 0.08, C.wood2, 0, -0.05, 0.02),
  ];
  if (shut) for (const s of [-1, 1]) a.push(part(box(w * 0.5, h + 0.02, 0.025), shut, [s * (w * 0.78 + 0.02), h / 2, 0.03], [0, s * -0.25, 0]));
  if (fb) {
    a.push(bx(w + 0.1, 0.06, 0.08, C.wood, 0, -0.1, 0.06));
    for (let i = 0; i < 5; i++)
      a.push(oct(0.034, i % 2 ? fb : C.kelp2, -w * 0.5 + i * w * 0.25, -0.015 + (i % 2) * 0.018, 0.065 + (rnd() - 0.5) * 0.03));
  }
  return a;
};
const win = (a, x, y, z, o = {}, ry = 0) => put(a, front(windowG(o.w, o.h, o)), x, y, z, ry);
const doorG = (w = 0.24, h = 0.42, c = C.wood) => [
  bx(w + 0.09, h + 0.05, 0.05, C.beam),
  bx(w, h, 0.04, c, 0, 0, 0.018),
  bx(w + 0.14, 0.05, 0.09, C.beam, 0, h + 0.02, 0.01),
  part(ball(0.018, 5, 4), C.brass, [w * 0.32, h * 0.5, 0.05]),
  bx(w * 0.9, 0.025, 0.012, C.iron, 0, h * 0.75, 0.042),
  bx(w * 0.9, 0.025, 0.012, C.iron, 0, h * 0.2, 0.042),
  bx(w + 0.16, 0.07, 0.16, C.stone, 0, -0.06, 0.07),
];
const door = (a, x, y, z, o = {}, ry = 0) => put(a, front(doorG(o.w, o.h, o.c)), x, y, z, ry);
const chimney = (a, x, z, y, top, w, c = C.stone) => {
  const h = top - y;
  a.push(
    part(cyl(w * 0.6, w * 0.76, h, 4), c, [x, y + h / 2, z], [0, H / 2, (rnd() - 0.5) * 0.03]),
    bx(w * 1.12, 0.07, w * 1.12, C.stone2, x, top - 0.1, z),
  );
  for (const s of w > 0.2 ? [-1, 1] : [0]) a.push(cy(0.035, 0.05, 0.13, 6, C.tile.replace('|5', '|0'), x + s * w * 0.22, top - 0.03, z));
};
// a whole house: gable ends face +-z, ridge along z. In put() ry=H turns the long side to the front
const house = ({
  w,
  h,
  d,
  rh,
  wall = C.white,
  roof: rc = C.thatch,
  ridge,
  t,
  ov = 0.14,
  oz = 0.12,
  sag = 0.05,
  foot = C.stoneW,
  frame = 1,
  posts = 4,
  y = 0,
}) => {
  const a = [],
    th = rc.endsWith('|2'),
    s = new THREE.Shape(
      [
        [-w / 2, 0],
        [w / 2, 0],
        [w / 2, h],
        [0, h + rh],
        [-w / 2, h],
      ].map((p) => new THREE.Vector2(...p)),
    ),
    g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  t ??= th ? 0.13 : 0.07;
  g.translate(0, 0, -d / 2);
  a.push(part(g, wall, [0, y, 0], [0, 0, 0], 1, 0.02));
  if (foot) a.push(bx(w + 0.08, 0.24, d + 0.08, foot, 0, y - 0.12, 0));
  const q = { w, d, rh, y: y + h, ov, oz, t, sag };
  a.push(part(roofG(q), rc), part(ridgeG({ ...q, r: th ? 0.085 : 0.055 }), ridge || (th ? C.thatch2 : C.beam)));
  if (th)
    for (const z of [-0.3, 0, 0.3])
      a.push(part(box(0.26, 0.025, 0.03), C.wood2, [0, y + h + rh + t + 0.05 - sag * (1 - z * z * 4), z * d], [0, 0.3, 0]));
  else
    for (const z of [-1, 1])
      for (const k of [-1, 1])
        a.push(
          rod(
            [k * 0.01, y + h + rh + t * 0.5, z * (d / 2 + oz)],
            [k * (w / 2 + ov), y + h + t * 0.5 - (rh / (w / 2)) * ov + 0.05, z * (d / 2 + oz)],
            0.05,
            C.beam,
          ),
        ); // barge boards
  if (frame) {
    for (const z of [-1, 1]) {
      put(a, timbers(w, h, 3, 1), 0, y, z * (d / 2 + 0.005), z < 0 ? Math.PI : 0);
      put(a, gableT(w, rh), 0, y + h, z * (d / 2 + 0.005), z < 0 ? Math.PI : 0);
    }
    for (const x of [-1, 1]) put(a, timbers(d, h, posts, 1), x * (w / 2 + 0.005), y, 0, x * H);
  }
  return a;
};
const barrel = (r, h, n = 9) => [
  part(
    lathe(
      [
        [0, 0],
        [r * 0.8, 0],
        [r * 0.98, h * 0.3],
        [r * 0.98, h * 0.7],
        [r * 0.8, h],
        [0, h - 0.01],
      ],
      n,
    ),
    C.wood,
    [0, 0, 0],
    [0, 0, 0],
    1,
    0.09,
  ),
  part(cyl(r * 0.97, r * 0.93, h * 0.1, n, true), C.iron, [0, h * 0.2, 0]),
  part(cyl(r * 0.93, r * 0.97, h * 0.1, n, true), C.iron, [0, h * 0.8, 0]),
];
const keg = (r, l, n) =>
  barrel(r, l, n).map((g) => {
    g.translate(0, -l / 2, 0);
    g.rotateX(H);
    g.translate(0, r, 0);
    return g;
  });
const sack = (c, r = 0.13) => {
  c = c.includes('|') ? c : c + '|6';
  return [
    part(
      lathe(
        [
          [r * 0.7, 0],
          [r * 1.05, r * 0.45, 0.5],
          [r * 0.8, r * 1.25, 1],
          [r * 0.3, r * 1.65],
          [r * 0.5, r * 2, 2],
          [0, r * 1.9],
        ],
        8,
        { fold: 0.08, nf: 4 },
      ),
      c,
      [0, 0, 0],
      [0, rnd() * 3, (rnd() - 0.5) * 0.15],
      1,
      0.04,
    ),
    part(cyl(r * 0.34, r * 0.34, r * 0.14, 6), C.rope, [0, r * 1.65, 0]),
  ];
};
const bowArc = (r, c = C.wood) => [
  part(new THREE.TorusGeometry(r, r * 0.08, 4, 8, Math.PI), c, [0, 0, 0], [0, 0, -H], [0.62, 1, 1]),
  bx(0.012, r * 2, 0.012, C.rope, 0, -r, 0),
]; // bends toward +x, middle at 0
const spearUp = (h, c = C.pale) => [
  part(cyl(0.014, 0.016, h, 5), c, [0, h / 2, 0]),
  part(cone(0.045, 0.19, 4), C.steel, [0, h + 0.09, 0], [0, 0, 0], [1, 1, 0.5]),
  part(cyl(0.022, 0.022, 0.05, 5), C.red, [0, h - 0.02, 0]),
];
const crate = (w = 0.24, h = 0.15) => bx(w, h, w, C.pale);
const basket = (r, h, c = '#c08a4a|6') => part(cyl(r, r * 0.78, h, 9), c, [0, h / 2, 0]);
const stake = (a, x, z) => {
  const h = 0.56 + rnd() * 0.12,
    q = [(rnd() - 0.5) * 0.14, 0, (rnd() - 0.5) * 0.1];
  a.push(
    part(cyl(0.05, 0.056, h, 6), rnd() > 0.5 ? C.bark : '#83623f|12', [x, h / 2 - 0.05, z], q),
    part(cone(0.05, 0.13, 6), C.cut, [x - q[2] * h * 0.5, h + 0.01, z + q[0] * h * 0.5], q),
  );
};
const postF = (a) =>
  a.push(
    part(cyl(0.07, 0.08, 0.8, 7), C.bark, [0, 0.32, 0]),
    part(cone(0.085, 0.1, 7), C.cut, [0, 0.77, 0]),
    part(cyl(0.08, 0.08, 0.06, 7), C.rope, [0, 0.5, 0]),
  );
const flowers = (a, x, z, w, d, n, cs) => {
  for (let i = 0; i < n; i++) {
    const X = x + (rnd() - 0.5) * w,
      Z = z + (rnd() - 0.5) * d,
      q = rnd();
    a.push(
      part(cone(0.045, 0.1 + q * 0.05, 4), C.kelp2, [X, 0.05, Z], [0, q * 3, 0]),
      oct(0.034 + 0.012 * q, cs[i % cs.length], X, 0.12 + q * 0.05, Z),
    );
  }
};
const blossoms = ['#e8584a|0', '#ffd45c|0', '#f7f2ea|0', '#d977b0|0', '#7f8fe0|0'];
// ----- leaves: lumpy balls with loose leaves standing out from them. mid is the heart of the crown, so light falls over the whole tree -----
const clump = (r, c, x, y, z, o = {}) => {
  const { s = [1, 0.86, 1], n = 20, d = 1, mid = [0, y - r * 0.4, 0], lf = 0.1, low = 0.55 } = o;
  const g = ico(r, d),
    p = g.attributes.position,
    k1 = rnd() * 9,
    k2 = rnd() * 9;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) / r,
      Y = p.getY(i) / r,
      Z = p.getZ(i) / r,
      k = 1 + 0.13 * Math.sin(X * 5 + k1) * Math.sin(Z * 4.3 + k2) + 0.08 * Math.sin(Y * 7 + k2);
    p.setXYZ(i, X * r * k, Y * r * k, Z * r * k);
  }
  const out = [part(g, c, [x, y, z], [0, rnd() * 3, 0], s, 0.08)];
  if (n) {
    const f = free();
    for (let i = 0; i < n; i++) {
      const v = 1 - ((i + 0.5) / n) * 1.55,
        w = Math.sqrt(1 - v * v),
        q = i * 2.4 + k1,
        dx = Math.cos(q) * w,
        dz = Math.sin(q) * w,
        R = r * (0.96 + rnd() * 0.1),
        px = dx * R * s[0],
        py = v * R * s[1],
        pz = dz * R * s[2],
        L = lf * (0.7 + rnd() * 0.6),
        tx = -dz * L * 0.55,
        tz = dx * L * 0.55,
        ex = px + dx * L * 0.5,
        ey = py + (v * 0.2 - 0.35) * L,
        ez = pz + dz * L * 0.5,
        u = rnd(),
        e = rnd();
      const A = [px - tx, py, pz - tz, u, e],
        B = [px + tx, py, pz + tz, u + 0.1, e],
        D = [ex, ey, ez, u + 0.05, e + 0.1];
      f.tri(A, B, D);
      f.tri(B, A, D);
    }
    out.push(part(f.done(), c, [x, y, z], [0, 0, 0], 1, 0.02));
  }
  for (const q of out) {
    const P = q.attributes.position,
      N = q.attributes.normal,
      K = q.attributes.color;
    for (let i = 0; i < P.count; i++) {
      let a = P.getX(i) - mid[0],
        b = P.getY(i) - mid[1],
        e = P.getZ(i) - mid[2],
        l = Math.hypot(a, b, e) || 1,
        lx = P.getX(i) - x,
        ly = P.getY(i) - y,
        lz = P.getZ(i) - z,
        m = Math.hypot(lx, ly, lz) || 1;
      a = (a / l) * 0.5 + (lx / m) * 0.6;
      b = (b / l) * 0.5 + (ly / m) * 0.6;
      e = (e / l) * 0.5 + (lz / m) * 0.6;
      l = Math.hypot(a, b, e) || 1;
      N.setXYZ(i, a / l, b / l, e / l);
      const t = low + (1.12 - low) * Math.max(0, Math.min(1, 0.5 + (ly / m) * 0.62));
      K.setXYZ(i, K.getX(i) * t * (1 + (0.1 * ly) / m), K.getY(i) * t, K.getZ(i) * t * (1 - (0.1 * ly) / m));
    }
  }
  return out;
};
// ----- fixed points the view needs -----
export const TOWER = {
  y: 2.0,
  posts: [
    [-0.45, 0.42],
    [0.45, 0.42],
    [0, -0.42],
  ],
}; // platform height, and where three bowmen stand [x,z]
export const MILL = { hub: [0, 1.62, 0.8], r: 0.95 }; // put millSails() here and turn rotation.z
export const HARPOON = { y: 0.7 }; // put harpoonArm() here and turn rotation.y
export const SLOTS = {
  stock: {
    wood: [-0.6, 0.1, -0.6],
    stone: [-0.2, 0.1, -0.6],
    spears: [0.2, 0.1, -0.62],
    wool: [0.6, 0.1, -0.6],
    wheat: [-0.6, 0.1, 0],
    bows: [-0.2, 0.1, -0.05],
    ale: [0.2, 0.1, 0],
    cloth: [0.6, 0.1, 0],
    flour: [-0.6, 0.1, 0.6],
    hops: [0, 0.1, 0.6],
    salt: [0.6, 0.1, 0.6],
  },
  granary: { apples: [-0.66, 0.36, 0.6], bread: [-0.22, 0.36, 0.6], cockles: [0.22, 0.36, 0.6], fish: [0.66, 0.36, 0.6] },
}; // where pile(good) goes [x,y,z]
export const JOBS = {
  orchard: 'farmer',
  wheat: 'farmer',
  hops: 'farmer',
  mill: 'miller',
  bakery: 'baker',
  cockle: 'fisher',
  wood: 'woodcutter',
  quarry: 'stonecutter',
  pan: 'fisher',
  brewery: 'brewer',
  bowyer: 'smith',
  spear: 'smith',
  market: 'trader',
  inn: 'brewer',
  chapel: 'priest',
  harpoon: 'fisher',
  pasture: 'shepherd',
  weaver: 'weaver',
  fishery: 'fisher',
  stable: 'groom',
  pitch: 'smith',
};
const plot = (a, c) => a.push(bx(2.88, 0.2, 2.88, c, 0, -0.11, 0)),
  paling = (a, h = 0.3) => {
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const t = -1.4 + i * 0.933;
        a.push(
          part(cyl(0.035, 0.045, h + 0.16, 5), C.bark, [t, h / 2, s * 1.4], [(rnd() - 0.5) * 0.1, 0, (rnd() - 0.5) * 0.1]),
          part(cyl(0.035, 0.045, h + 0.16, 5), C.bark, [s * 1.4, h / 2, t], [(rnd() - 0.5) * 0.1, 0, (rnd() - 0.5) * 0.1]),
        );
      }
    for (const s of [-1, 1])
      for (const y of [0.45, 0.85])
        a.push(
          part(box(2.82, 0.045, 0.035), C.pale, [0, h * y, s * 1.4], [0, 0, (rnd() - 0.5) * 0.02]),
          part(box(0.035, 0.045, 2.82), C.pale, [s * 1.4, h * y, 0], [(rnd() - 0.5) * 0.02, 0, 0]),
        );
  };
const TREES = [
    [-0.78, -0.78],
    [0.78, -0.78],
    [0, 0],
    [-0.78, 0.78],
    [0.78, 0.78],
  ],
  POLES = [-1, 0, 1].flatMap((z) => [-1, 0, 1].map((x) => [x, z * 0.95]));
// striped cloth roof that sags between its poles, high at the back
const awning = (w, d, y0, y1, c1, c2, n = 6) => {
  const a = [];
  for (let k = 0; k < 2; k++) {
    const f = free();
    for (let i = k; i < n; i += 2)
      for (let j = 0; j < 3; j++) {
        const P = (u, v, dn = 0) => [
          -w / 2 + (w * u) / n,
          y0 + ((y1 - y0) * v) / 3 - 0.07 * Math.sin((v / 3) * 3.14) - dn,
          -d / 2 + (d * v) / 3,
          (w * u) / n,
          (d * v) / 3,
        ];
        f.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j));
        f.quad(P(i + 1, j, 0.004), P(i + 1, j + 1, 0.004), P(i, j + 1, 0.004), P(i, j, 0.004));
        if (j === 2) {
          const p = P(i, 3),
            q = P(i + 1, 3);
          f.tri([p[0], p[1], p[2], 0, 0.1], [(p[0] + q[0]) / 2, p[1] - 0.12, p[2] + 0.01, 0.05, 0], [q[0], q[1], q[2], 0.1, 0.1]);
        }
      }
    a.push(part(f.done(), k ? c2 : c1, [0, 0, 0], [0, 0, 0], 1, 0.02));
  }
  return a;
};
const stall = (c1, c2, goods) => {
  const a = [];
  for (const x of [-0.42, 0.42]) a.push(bx(0.045, 0.94, 0.045, C.beam, x, 0, -0.24), bx(0.045, 0.75, 0.045, C.beam, x, 0, 0.28));
  a.push(bx(0.9, 0.3, 0.28, C.wood, 0, 0, 0.1), bx(0.96, 0.04, 0.36, C.pale, 0, 0.3, 0.1));
  a.push(...awning(1.02, 0.74, 1.03, 0.8, c1, c2).map((g) => g.translate(0, 0, 0.04)));
  goods.forEach((c, i) => {
    const x = -0.3 + i * 0.3;
    put(a, [basket(0.12, 0.09)], x, 0.34, 0.12);
    for (let k = 0; k < 4; k++)
      a.push(part(ico(0.05), c, [x + Math.sin(k * 1.6) * 0.055, 0.45 + (k === 3 ? 0.03 : 0), 0.12 + Math.cos(k * 1.6) * 0.05]));
  });
  return a;
};
const merlon = (a, x, y, z, w, h, d, ry = 0, c = C.stone) =>
  put(
    a,
    [bx(w, h, d, c), part(cyl(w * 0.3, w * 0.76, 0.07, 4).rotateY(H / 2), C.stone2, [0, h + 0.035, 0], [0, 0, 0], [1, 1, (d + 0.03) / (w + 0.02)])],
    x,
    y,
    z,
    ry,
  );
const slit = (a, x, y, z, ry = 0, h = 0.3) =>
  put(a, [bx(0.17, h + 0.1, 0.03, C.stone2), bx(0.05, h, 0.03, '#1c2226|0', 0, 0.05, 0.012)], x, y, z, ry);
const banner = (w, h, c, c2) => {
  const f = free(),
    n = 5,
    P = (x, i) => [x, (-h * i) / n + (i === n ? (Math.abs(x) / w) * -0.08 + 0.04 : 0), Math.sin(i * 1.3) * 0.018, x, (-h * i) / n];
  for (let i = 0; i < n; i++) {
    f.quad(P(-w / 2, i + 1), P(w / 2, i + 1), P(w / 2, i), P(-w / 2, i));
    f.quad(P(w / 2, i), P(w / 2, i + 1), P(-w / 2, i + 1), P(-w / 2, i));
  }
  return [
    part(f.done(), c),
    rod([-w / 2 - 0.03, 0.01, 0], [w / 2 + 0.03, 0.01, 0], 0.03, C.beam),
    part(new THREE.TorusGeometry(w * 0.24, w * 0.07, 4, 9), c2, [0, -h * 0.42, 0.03]),
    part(box(w * 0.12, h * 0.42, 0.015), c2, [0, -h * 0.42, 0.03]),
  ];
};
const pennon = (l, h, c, c2) => {
  const f = free(),
    n = 6;
  const P = (i, k) => {
    const t = i / n;
    return [l * t, k * h * 0.5 * (1 - t * 0.72) + Math.sin(t * 5) * 0.03, Math.sin(t * 6.5) * 0.05 * t, l * t, k * h * 0.5];
  };
  for (let i = 0; i < n; i++) {
    f.quad(P(i, -1), P(i + 1, -1), P(i + 1, 1), P(i, 1));
    f.quad(P(i, 1), P(i + 1, 1), P(i + 1, -1), P(i, -1));
  }
  return [part(f.done(), c), ...(c2 ? [part(box(0.07, h * 0.92, 0.05), c2, [0.04, 0, 0])] : [])];
}; // flies toward +x from 0
const torch = () => [
  rod([0, -0.16, 0], [0, 0.06, 0.06], 0.03, C.beam),
  part(cyl(0.045, 0.025, 0.06, 6), C.iron, [0, 0.08, 0.065]),
  part(flameG(0.05, 0.16), '#ffb040|11', [0, 0.1, 0.065]),
];
const flameG = (r, h) => {
  const g = lathe(
    [
      [r * 0.5, 0],
      [r, h * 0.25],
      [r * 0.62, h * 0.6],
      [0, h],
    ],
    6,
  );
  const u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, 0.27, 0.17);
  g.userData.own = 2;
  return g;
};
const wallArm = (L, x0 = 0) => {
  const a = [],
    l = L - x0,
    m = x0 + l / 2;
  a.push(
    bx(l, 0.16, 0.52, C.stone2, m, -0.1, 0),
    bx(l, 0.72, 0.44, C.stone, m, 0.0, 0),
    bx(l, 0.05, 0.52, C.stone2, m, 0.7, 0),
    bx(l, 0.03, 0.3, C.stoneW, m, 0.75, 0),
  );
  for (const s of [-1, 1]) {
    a.push(bx(l, 0.1, 0.09, C.stone, m, 0.75, s * 0.205));
    merlon(a, L > 0.6 ? 0.2 : 0.25, 0.85, s * 0.205, 0.2, 0.14, 0.1);
    if (L > 0.6) merlon(a, 0.52, 0.85, s * 0.205, 0.2, 0.14, 0.1);
  }
  return a;
};
const wallPost = () => {
  const a = [
    bx(0.5, 0.16, 0.5, C.stone2, 0, -0.1, 0),
    bx(0.45, 0.72, 0.45, C.stone),
    bx(0.51, 0.05, 0.51, C.stone2, 0, 0.7, 0),
    bx(0.46, 0.032, 0.46, C.stoneW, 0, 0.75, 0),
  ];
  for (const x of [-1, 1]) for (const z of [-1, 1]) a.push(bx(0.1, 0.12, 0.1, C.stone, x * 0.205, 0.75, z * 0.205));
  return a;
};
// building(type, level, variant). Cottages have 3 levels and 3 variants. For a road the second number says which sides join: N1 E2 S4 W8
export function building(type, lv = 1, v = 0) {
  const cot = type === 'cottage',
    road = type === 'road';
  v = cot ? (((v | 0) % 3) + 3) % 3 : 0;
  lv = cot ? Math.max(1, Math.min(3, lv | 0 || 1)) : road ? (lv | 0) & 15 : 1;
  return memo(type + lv + (v ? 'v' + v : ''), () => {
    const a = [],
      T = H;
    const f = {
      // --- food
      orchard() {
        plot(a, C.grass);
        paling(a);
        for (const [x, z] of TREES) {
          a.push(cy(0.2, 0.24, 0.05, 9, C.soil, x, 0.08, z), part(cyl(0.05, 0.1, 0.52, 7), C.bark, [x, 0.33, z], [0.04, x, 0.05]));
          for (let i = 0; i < 3; i++) {
            const q = i * 2.1 + x + z;
            a.push(rod([x, 0.5, z], [x + Math.sin(q) * 0.2, 0.86, z + Math.cos(q) * 0.2], 0.05, C.bark, 5));
          }
        }
        a.push(rod([0.36, 0.05, 0.42], [0.12, 0.95, 0.18], 0.035, C.pale), rod([0.52, 0.05, 0.3], [0.28, 0.95, 0.06], 0.035, C.pale));
        for (let k = 1; k < 5; k++) {
          const t = k / 5;
          a.push(rod([0.36 - 0.24 * t, 0.05 + 0.9 * t, 0.42 - 0.24 * t], [0.52 - 0.24 * t, 0.05 + 0.9 * t, 0.3 - 0.24 * t], 0.03, C.pale));
        }
        put(
          a,
          [basket(0.15, 0.14), ...[0, 1, 2, 3].map((k) => part(ico(0.05), C.apple, [Math.sin(k * 1.6) * 0.06, 0.15, Math.cos(k * 1.6) * 0.06]))],
          -0.35,
          0.08,
          1.0,
        );
        flowers(a, 0, 0, 2.5, 2.5, 16, blossoms);
      },
      wheat() {
        plot(a, C.soil);
        for (let i = 0; i < 9; i++) a.push(part(cyl(0.085, 0.085, 2.7, 6), C.soil2, [0, 0.07, -1.28 + i * 0.32], [0, 0, T], [0.7, 1, 1], 0.12));
        for (const x of [-1.38, 1.38]) for (const z of [-1.38, 1.38]) a.push(bx(0.07, 0.4, 0.07, C.bark, x, -0.05, z));
        a.push(bx(2.76, 0.035, 0.035, C.pale, 0, 0.26, -1.38), bx(0.035, 0.035, 2.76, C.pale, -1.38, 0.26, 0)); // scarecrow
        a.push(
          rod([1.12, 0, -1.2], [1.12, 1.0, -1.2], 0.05, C.bark, 6),
          rod([0.8, 0.72, -1.18], [1.44, 0.7, -1.22], 0.045, C.bark, 6),
          part(
            lathe(
              [
                [0.17, 0.3, 1],
                [0.13, 0.5, 1],
                [0.09, 0.72],
                [0.05, 0.78],
              ],
              9,
              { fold: 0.14 },
            ),
            C.teal,
            [1.12, 0, -1.2],
          ),
          orb(0.095, C.linen, 1.12, 0.88, -1.2),
          part(
            lathe(
              [
                [0.24, 0.93],
                [0.23, 0.95],
                [0.1, 0.96],
                [0.085, 1.1],
                [0, 1.12],
              ],
              10,
            ),
            C.thatch,
            [1.12, 0, -1.2],
            [0.06, 0, 0.1],
          ),
        );
        for (const x of [0.84, 1.4])
          a.push(
            part(cyl(0.05, 0.04, 0.2, 6), C.teal, [x, 0.71, -1.2], [0, 0, T]),
            part(cone(0.05, 0.12, 5), C.thatch, [x + (x > 1 ? 0.13 : -0.13), 0.71, -1.2], [0, 0, x > 1 ? T : -T]),
          );
      },
      hops() {
        plot(a, C.soil);
        for (const z of [-0.95, 0, 0.95])
          a.push(part(cyl(0.19, 0.19, 2.7, 7), C.soil2, [0, 0.05, z], [0, 0, T], [0.5, 1, 1], 0.1), bx(2.12, 0.02, 0.02, C.rope, 0, 1.42, z));
        for (const [x, z] of POLES) a.push(rod([x, -0.05, z], [x + (rnd() - 0.5) * 0.05, 1.55, z], 0.055, C.bark, 6));
        for (const x of [-1, 1]) a.push(bx(0.02, 0.02, 1.9, C.rope, x, 1.42, 0));
        paling(a, 0.18);
      },
      mill() {
        const z0 = -0.12;
        a.push(
          part(
            lathe(
              [
                [0.88, -0.12],
                [0.86, 0.12],
                [0.8, 0.16],
                [0.8, 0.22],
                [0.72, 0.24],
              ],
              16,
            ),
            C.stoneW,
            [0, 0, z0],
          ),
          part(
            lathe(
              [
                [0.7, 0.2],
                [0.62, 0.55],
                [0.55, 0.95],
                [0.5, 1.38],
                [0.5, 1.42],
              ],
              16,
            ),
            C.white,
            [0, 0, z0],
          ),
          part(
            lathe(
              [
                [0.5, 1.36],
                [0.6, 1.38],
                [0.6, 1.44],
                [0.5, 1.45],
              ],
              16,
            ),
            C.beam,
            [0, 0, z0],
          ),
          part(
            lathe(
              [
                [0.68, 1.42],
                [0.66, 1.46],
                [0.5, 1.72],
                [0.27, 2.0],
                [0, 2.16],
              ],
              14,
            ),
            C.thatch,
            [0, 0, z0],
          ),
          orb(0.06, C.brass, 0, 2.18, z0),
        );
        for (let i = 0; i < 8; i++) {
          const q = i * 0.785 + 0.39;
          a.push(rod([Math.sin(q) * 0.71, 0.24, z0 + Math.cos(q) * 0.71], [Math.sin(q) * 0.515, 1.4, z0 + Math.cos(q) * 0.515], 0.05, C.beam));
        }
        a.push(lie(0.055, 0.6, 8, C.beam, 0, 1.57, 0.45), part(cyl(0.13, 0.13, 0.1, 8), C.iron, [0, 1.62, 0.62], [T, 0, 0])); // round the foot: door, step, window, sacks, ladder
        put(
          a,
          doorG(0.28, 0.46, C.teal.replace('|6', '|1')).map((g) => g.rotateX(-0.17)),
          0.0,
          0.2,
          0.6,
        );
        a.push(cy(0.2, 0.24, 0.1, 9, C.stone, 0, -0.02, 0.78));
        put(
          a,
          windowG(0.17, 0.2, { fb: 0 }).map((g) => g.rotateX(-0.14)),
          0,
          0.94,
          0.44,
        );
        put(
          a,
          windowG(0.14, 0.18).map((g) => g.rotateX(-0.14).rotateY(1.2)),
          0.55,
          0.62,
          0.1,
        );
        put(a, sack('#efe6cc', 0.15), 0.66, 0, 0.66);
        put(a, sack('#e4dcc4', 0.13), 0.84, 0, 0.42);
        put(a, sack('#f3ecd8', 0.13), 0.52, 0, 0.86);
        put(a, sack('#efe6cc', 0.14), -0.7, 0, 0.64);
        put(a, [lie(0.26, 0.1, 14, C.stone2, 0, 0, 0), lie(0.05, 0.12, 8, C.beam, 0, 0.21, 0)], -0.62, -0.02, 0.86, 0.5);
        flowers(a, -0.8, 0.3, 0.2, 0.4, 4, blossoms);
      },
      bakery() {
        put(a, house({ w: 1.08, h: 0.62, d: 1.25, rh: 0.52, roof: C.tile, wall: '#f3dcb2|3', posts: 3 }), -0.34, 0, -0.22);
        door(a, -0.52, 0.0, 0.42, { c: C.teal.replace('|6', '|1') });
        win(a, -0.12, 0.24, 0.42, { glow: 1, w: 0.24, h: 0.2, shut: '#2f7f86|1' });
        win(a, -0.34, 0.74, 0.42, { w: 0.14, h: 0.14 });
        win(a, -0.89, 0.24, -0.3, { shut: '#2f7f86|1' }, -T); // oven and chimney
        a.push(
          bx(0.88, 0.32, 0.9, C.stoneW, 0.5, -0.1, -0.03),
          part(
            lathe(
              [
                [0.44, 0.2],
                [0.44, 0.36],
                [0.36, 0.54],
                [0.2, 0.65],
                [0, 0.69],
              ],
              14,
            ),
            C.brick,
            [0.5, 0, 0.0],
          ),
          part(new THREE.TorusGeometry(0.15, 0.05, 5, 10, Math.PI), C.stone, [0.5, 0.33, 0.4]),
          bx(0.3, 0.15, 0.12, C.stone, 0.5, 0.2, 0.37),
          part(new THREE.CircleGeometry(0.13, 10), '#ff9a3a|11', [0.5, 0.35, 0.435]),
          bx(0.4, 0.04, 0.16, C.stone2, 0.5, 0.19, 0.47),
        );
        chimney(a, 0.52, -0.42, 0.1, 1.82, 0.3, C.brick);
        a.push(bx(0.76, 0.05, 0.32, C.pale, -0.42, 0.28, 0.76));
        for (const x of [-0.74, -0.1]) for (const z of [0.64, 0.86]) a.push(bx(0.045, 0.28, 0.045, C.beam, x, 0, z));
        for (let i = 0; i < 8; i++)
          a.push(
            part(
              ball(0.075, 7, 5),
              ['#d08a3c|0', '#e0a452|0', '#b9742e|0'][i % 3],
              [-0.7 + (i % 4) * 0.185, 0.375, 0.69 + (i >> 2) * 0.14],
              [0, (rnd() - 0.5) * 0.8, 0],
              [0.8, 0.75, 1.25],
            ),
          );
        a.push(...awning(0.86, 0.42, 0.86, 0.66, C.red, C.linen, 6).map((g) => g.translate(-0.42, 0, 0.66)));
        for (const x of [-0.82, -0.02]) a.push(rod([x, 0, 0.88], [x, 0.66, 0.86], 0.035, C.beam));
        put(a, sack('#f3ecd8', 0.13), 0.2, 0, 0.8);
        put(
          a,
          [lie(0.055, 0.4, 6, C.bark, 0, 0, 0, 'x'), lie(0.055, 0.4, 6, C.bark, 0, 0, 0.12, 'x'), lie(0.055, 0.4, 6, C.bark, 0, 0.1, 0.06, 'x')],
          0.7,
          0,
          0.68,
        );
      },
      brewery() {
        put(a, house({ w: 1.05, h: 0.72, d: 1.78, rh: 0.56, roof: C.moss, wall: '#dcc89c|3', posts: 5 }), 0, 0, -0.35, T);
        door(a, -0.5, 0, 0.175, { w: 0.34, h: 0.5, c: C.wood });
        win(a, 0.02, 0.28, 0.18, { glow: 1, w: 0.2, shut: '#5d7a3a|1' });
        win(a, 0.52, 0.28, 0.18, { shut: '#5d7a3a|1' });
        chimney(a, -0.6, -0.42, 0.9, 1.72, 0.24, C.brick); // little hoist gable
        put(
          a,
          house({ w: 0.42, h: 0.2, d: 0.5, rh: 0.24, roof: C.moss, wall: C.wood, foot: 0, frame: 0, ov: 0.07, oz: 0.08, sag: 0.01 }),
          0.3,
          0.86,
          0.0,
        );
        a.push(
          bx(0.18, 0.2, 0.03, '#2a1f18|0', 0.3, 0.86, 0.26),
          rod([0.3, 1.24, 0.1], [0.3, 1.22, 0.5], 0.045, C.beam),
          rod([0.3, 1.2, 0.46], [0.3, 0.95, 0.46], 0.015, C.rope),
        ); // copper kettle, then barrels end-on
        a.push(
          part(
            lathe(
              [
                [0.3, -0.02],
                [0.34, 0.06],
                [0.32, 0.1],
              ],
              10,
            ),
            C.stone2,
            [-0.56, 0, 0.6],
          ),
          part(
            lathe(
              [
                [0.24, 0.08],
                [0.33, 0.2],
                [0.33, 0.34],
                [0.25, 0.44],
                [0.27, 0.47],
                [0.22, 0.47],
                [0.2, 0.42],
                [0, 0.42],
              ],
              14,
            ),
            C.copper,
            [-0.56, 0, 0.6],
          ),
          part(cyl(0.215, 0.215, 0.02, 12), '#f6e6b4|0', [-0.56, 0.445, 0.6]),
          rod([-0.6, 0.44, 0.6], [-0.42, 0.78, 0.72], 0.03, C.pale),
        );
        put(a, keg(0.2, 0.42, 10), 0.14, 0, 0.62);
        put(a, keg(0.2, 0.42, 10), 0.56, 0, 0.62);
        put(a, keg(0.2, 0.42, 10), 0.35, 0.34, 0.62);
        put(a, barrel(0.15, 0.32), 0.84, 0, 0.3);
        for (let k = 0; k < 4; k++) a.push(oct(0.07, C.lime, -0.86 + k * 0.02, 0.5 + k * 0.09, 0.2, [1, 1.3, 0.7]));
      },
      cockle() {
        for (let i = 0; i < 3; i++) {
          const z = -0.62 + i * 0.5;
          a.push(rod([-0.86, 0.16, z], [0.86, 0.16, z], 0.055, C.bark, 6));
          for (const x of [-0.84, 0, 0.84]) a.push(rod([x, -0.14, z], [x + (rnd() - 0.5) * 0.05, 0.42, z], 0.06, C.bark, 6));
          for (let k = 0; k < 9; k++)
            a.push(
              part(
                ball(0.08 + rnd() * 0.035, 6, 4),
                [C.shell, '#d98f78|0', '#fff1e6|0', '#5a5f78|0'][k % 4],
                [-0.76 + k * 0.19, 0.19, z + (rnd() - 0.5) * 0.12],
                [rnd(), rnd() * 3, 0],
                [1, 0.6, 0.85],
              ),
            );
          for (let k = 0; k < 3; k++) a.push(part(box(0.03, 0.14, 0.05), C.kelp2, [-0.5 + k * 0.5 + rnd() * 0.2, 0.1, z + 0.04], [0.2, rnd(), 0]));
        }
        for (const x of [-0.45, 0.2]) {
          a.push(basket(0.18, 0.22).translate(x, 0, 0.74));
          for (let k = 0; k < 6; k++)
            a.push(
              part(
                ball(0.065, 6, 4),
                k % 2 ? C.shell : '#e2a088|0',
                [x + Math.sin(k) * 0.09, 0.24 + (k % 3) * 0.015, 0.74 + Math.cos(k) * 0.09],
                [rnd(), 0, 0],
                [1, 0.7, 1],
              ),
            );
        }
        a.push(rod([0.84, -0.1, 0.8], [0.84, 1.05, 0.8], 0.04, C.bark, 6));
        put(a, pennon(0.36, 0.22, C.teal), 0.86, 0.94, 0.8, Math.PI);
        a.push(rod([0.35, 0.02, 0.95], [0.72, 0.5, 0.5], 0.03, C.pale), bx(0.24, 0.04, 0.05, C.iron, 0.36, 0.02, 0.93));
        for (let k = 0; k < 4; k++) a.push(rod([0.29 + k * 0.047, 0.02, 0.93], [0.29 + k * 0.047, -0.03, 0.97], 0.012, C.iron));
      },
      pasture() {
        plot(a, C.grass);
        paling(a, 0.32);
        flowers(a, 0, 0, 2.5, 2.5, 14, blossoms);
        put(a, house({ w: 0.8, h: 0.42, d: 0.9, rh: 0.32, roof: C.thatch, wall: C.wood, foot: 0, frame: 0, ov: 0.12 }), -0.8, 0.09, -0.85, T);
        a.push(bx(0.4, 0.36, 0.03, '#2a1f18|0', -0.8, 0.09, -0.44));
        put(a, [bx(0.62, 0.14, 0.2, C.wood), bx(0.54, 0.04, 0.13, '#69a9b8|0', 0, 0.115, 0)], 0.75, 0.09, -1.0);
        put(
          a,
          [
            part(
              lathe(
                [
                  [0.24, 0],
                  [0.26, 0.12],
                  [0.18, 0.26],
                  [0, 0.32],
                ],
                9,
              ),
              C.thatch,
            ),
          ],
          -0.05,
          0.09,
          -0.95,
        );
        for (let i = 0; i < 9; i++)
          a.push(part(cone(0.02, 0.13, 3), C.kelp2, [(rnd() - 0.5) * 2.5, 0.14, (rnd() - 0.5) * 2.5], [(rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5]));
      },
      fishery() {
        a.push(bx(1.86, 0.08, 1.86, C.clay, 0, 0.12, 0));
        for (const x of [-0.85, 0, 0.85]) for (const z of [-0.85, 0.85]) a.push(cy(0.06, 0.075, 0.34, 7, C.bark, x, -0.2, z));
        put(a, house({ w: 0.82, h: 0.56, d: 1.0, rh: 0.42, roof: C.slate, wall: '#7fa3ab|1', foot: 0, posts: 3 }), -0.36, 0.2, -0.4, T);
        door(a, -0.58, 0.2, 0.03, { c: '#e9e0c8|1' });
        win(a, -0.1, 0.42, 0.03, { glow: 1 }); // drying rack
        for (const x of [0.28, 0.88])
          a.push(rod([x, 0.2, -0.8], [x, 1.02, -0.55], 0.045, C.bark, 5), rod([x, 0.2, -0.3], [x, 1.02, -0.55], 0.045, C.bark, 5));
        a.push(rod([0.2, 1.0, -0.55], [0.94, 1.0, -0.55], 0.04, C.bark, 5));
        for (let i = 0; i < 5; i++)
          put(
            a,
            fishG(0.2).map((g) => g.rotateX(T)),
            0.32 + i * 0.13,
            0.9,
            -0.53,
          ); // net, baskets, small boat
        a.push(part(netG(0.8, 0.5), C.rope, [0.5, 0.62, 0.1], [-0.9, 0, 0]));
        for (const x of [0.14, 0.86]) a.push(rod([x, 0.2, 0.24], [x, 0.88, 0.0], 0.04, C.bark, 5));
        put(
          a,
          [basket(0.17, 0.16), ...[0, 1, 2, 3].flatMap((k) => fishG(0.18).map((g) => g.rotateY(k * 1.7).translate(0, 0.17 + k * 0.02, 0)))],
          -0.62,
          0.2,
          0.62,
        );
        put(a, barrel(0.13, 0.28), -0.24, 0.2, 0.74);
        put(
          a,
          [
            part(
              lathe(
                [
                  [0.0, 0],
                  [0.12, 0.03],
                  [0.2, 0.12],
                  [0.22, 0.2],
                  [0.18, 0.2],
                  [0.1, 0.06],
                  [0, 0.05],
                ],
                10,
              ),
              C.wood,
              [0, 0, 0],
              [0, 0, 0],
              [0.8, 1, 1.9],
            ),
          ],
          0.5,
          0.2,
          0.62,
          1.2,
        );
        a.push(rod([-0.9, 0.15, 0.9], [-0.9, 0.85, 0.9], 0.05, C.bark, 6));
        put(a, lantern(), -0.9, 0.7, 0.9);
      },
      // --- work
      wood() {
        a.push(bx(1.84, 0.14, 1.84, C.clay, 0, -0.1, 0));
        for (const [x, z, h] of [
          [-0.8, -0.84, 1.12],
          [0.2, -0.84, 1.12],
          [-0.8, 0.02, 0.8],
          [0.2, 0.02, 0.8],
        ])
          a.push(rod([x, 0, z], [x, h, z], 0.08, C.bark, 6));
        {
          const f = [],
            q = { w: 0.86, d: 1.0, rh: 0.3, y: 0, ov: 0.14, oz: 0.12, t: 0.07, sag: 0.05 };
          f.push(part(roofG(q), C.shake), part(ridgeG({ ...q, r: 0.05 }), C.beam));
          put(a, f, -0.3, 0.84, -0.42, T);
        }
        a.push(
          bx(0.74, 0.05, 0.4, C.wood, -0.3, 0.36, -0.45),
          bx(0.06, 0.36, 0.32, C.beam, -0.58, 0, -0.45),
          bx(0.06, 0.36, 0.32, C.beam, -0.02, 0, -0.45),
          part(box(0.34, 0.02, 0.12), C.steel, [-0.3, 0.42, -0.42], [0, 0.4, 0]),
        );
        [
          [0.42, 0],
          [0.64, 0],
          [0.86, 0],
          [0.53, 0.18],
          [0.75, 0.18],
          [0.64, 0.36],
        ].forEach(([x, y]) => {
          a.push(lie(0.105, 1.0, 9, C.bark, x - 0.04, 0.03 + y, -0.3), lie(0.088, 1.02, 8, C.cut, x - 0.04, 0.047 + y, -0.3));
        }); // saw horse with a log, chopping block with axe
        for (const x of [-0.72, -0.18]) a.push(rod([x, 0.02, 0.3], [x, 0.5, 0.62], 0.05, C.beam), rod([x, 0.02, 0.62], [x, 0.5, 0.3], 0.05, C.beam));
        a.push(
          lie(0.1, 0.95, 9, C.bark, -0.45, 0.33, 0.46, 'x'),
          lie(0.083, 0.97, 8, C.cut, -0.45, 0.347, 0.46, 'x'),
          part(box(0.02, 0.26, 0.5), C.steel, [-0.32, 0.56, 0.46], [0.15, 0, 0]),
          bx(0.05, 0.12, 0.05, C.wood, -0.32, 0.62, 0.72),
          cy(0.16, 0.19, 0.24, 9, C.bark, 0.52, 0, 0.62),
          cy(0.145, 0.145, 0.02, 9, C.cut, 0.52, 0.24, 0.62),
          rod([0.5, 0.3, 0.64], [0.76, 0.6, 0.78], 0.035, C.wood),
          part(box(0.045, 0.13, 0.17), C.steel, [0.51, 0.31, 0.63], [0, 0, -0.3]),
        );
        for (let i = 0; i < 8; i++) a.push(part(box(0.09, 0.03, 0.05), C.pale, [0.3 + rnd() * 0.55, 0.05, 0.4 + rnd() * 0.5], [0, rnd() * 3, 0]));
      },
      quarry() {
        const lump = (w, h, d, x, y, z, c) => {
          const g = box(w, h, d, 1),
            p = g.attributes.position;
          g.type = 'B';
          for (let i = 0; i < p.count; i++) {
            const q = Math.abs(Math.sin(p.getX(i) * 31 + p.getY(i) * 17 + p.getZ(i) * 13 + x * 9));
            p.setXYZ(i, p.getX(i) * (0.9 + 0.12 * q), p.getY(i) * (0.92 + 0.1 * q), p.getZ(i) * (0.9 + 0.12 * q));
          }
          a.push(part(g, c, [x, y + h / 2, z], [0, (rnd() - 0.5) * 0.1, 0], 1, 0.08));
        };
        a.push(bx(1.9, 0.16, 1.9, '#a7a496|10', 0, -0.1, 0));
        lump(0.8, 0.5, 0.56, -0.5, 0, -0.62, C.rock);
        lump(0.75, 0.62, 0.5, 0.2, 0, -0.66, C.rock2);
        lump(0.5, 0.36, 0.5, 0.68, 0, -0.6, C.rock);
        lump(0.6, 0.42, 0.42, -0.56, 0.44, -0.7, C.rock2);
        lump(0.5, 0.3, 0.4, 0.1, 0.58, -0.7, C.rock);
        lump(0.42, 0.26, 0.36, -0.5, 0.82, -0.72, C.rock);
        lump(0.4, 0.26, 0.3, 0.72, 0, -0.22, C.rock2);
        for (const [x, y, z] of [
          [-0.66, 0, 0.62],
          [-0.36, 0, 0.66],
          [-0.5, 0.22, 0.64],
          [-0.72, 0, 0.26],
          [-0.4, 0, 0.34],
        ])
          a.push(bx(0.27, 0.22, 0.25, '#cfcfc4|10', x, 0.05 + y, z, (rnd() - 0.5) * 0.3, 0.06)); // hoist
        a.push(
          rod([0.55, 0, 0.3], [0.55, 1.5, 0.3], 0.1, C.beam),
          rod([0.55, 0.75, 0.3], [0.05, 1.62, 0.42], 0.08, C.wood),
          rod([0.55, 1.45, 0.3], [0.05, 1.62, 0.42], 0.03, C.rope),
          rod([0.55, 1.45, 0.3], [0.82, 0.06, -0.02], 0.05, C.beam),
          rod([0.55, 1.45, 0.3], [0.84, 0.06, 0.6], 0.05, C.beam),
          bx(0.018, 0.72, 0.018, C.rope, 0.07, 0.9, 0.42),
          bx(0.28, 0.22, 0.24, '#d9d9cf|10', 0.07, 0.7, 0.42, 0.3),
          lie(0.13, 0.24, 10, C.wood, 0.55, 0.42, 0.3, 'x'),
          part(new THREE.TorusGeometry(0.15, 0.02, 4, 10), C.beam, [0.7, 0.55, 0.3], [0, T, 0]),
        );
        a.push(rod([0.72, 0.05, 0.88], [0.5, 0.42, 0.74], 0.03, C.pale), part(box(0.3, 0.035, 0.045), C.iron, [0.5, 0.42, 0.74], [0, 0.5, 0.2]));
        for (let i = 0; i < 9; i++)
          a.push(part(ico(0.035 + rnd() * 0.045), C.rock, [-0.1 + (rnd() - 0.5) * 1.4, 0.08, 0.1 + rnd() * 0.75], [rnd(), rnd(), 0]));
      },
      pan() {
        a.push(bx(1.86, 0.12, 1.86, '#b9a27a|8', 0, -0.07, 0));
        for (const [x, z] of [
          [-0.46, -0.46],
          [0.46, -0.46],
          [-0.46, 0.46],
          [0.46, 0.46],
        ]) {
          for (const s of [-1, 1])
            a.push(bx(0.84, 0.08, 0.07, C.stoneW, x, 0.05, z + s * 0.385), bx(0.07, 0.08, 0.84, C.stoneW, x + s * 0.385, 0.05, z));
          a.push(bx(0.72, 0.02, 0.72, x > 0 === z > 0 ? '#eef5f3|0' : '#8fc9d0|0', x, 0.06, z));
        }
        for (const [x, z, s] of [
          [-0.5, -0.5, 1.5],
          [0.5, 0.5, 1.7],
          [0.62, -0.6, 1.0],
          [-0.2, -0.3, 0.9],
          [0.25, 0.68, 1],
        ])
          a.push(
            part(
              lathe(
                [
                  [0.23 * s, 0],
                  [0.17 * s, 0.1 * s],
                  [0.08 * s, 0.19 * s],
                  [0, 0.22 * s],
                ],
                10,
                { fold: 0.1, nf: 3 },
              ),
              C.salt,
              [x, 0.07, z],
              [0, s, 0],
              1,
              0.03,
            ),
          );
        a.push(rod([-0.72, 0.12, 0.76], [-0.2, 0.85, 0.4], 0.03, C.wood), bx(0.32, 0.06, 0.06, C.wood2, -0.74, 0.1, 0.78, -0.6));
        put(a, [basket(0.17, 0.18), part(cone(0.15, 0.15, 9), C.salt, [0, 0.24, 0])], -0.36, 0.08, 0.12);
        put(a, [basket(0.15, 0.16), part(cone(0.13, 0.12, 9), C.salt, [0, 0.2, 0])], 0.02, 0.05, -0.05);
        a.push(rod([-0.86, 0, -0.86], [-0.86, 0.9, -0.86], 0.04, C.bark, 6));
        put(a, pennon(0.34, 0.2, C.linen), -0.84, 0.8, -0.86);
      },
      bowyer() {
        put(a, house({ w: 0.98, h: 0.62, d: 1.28, rh: 0.52, roof: '#4f7f78|5', wall: C.white, posts: 4 }), -0.26, 0, -0.37, T);
        door(a, -0.56, 0, 0.125, { c: '#2f7f6b|1' });
        win(a, -0.08, 0.27, 0.13, { glow: 1, w: 0.22, shut: '#2f7f6b|1' }); // lean-to on the right, then the straw target tipped to the sky a little
        a.push(part(box(0.6, 0.06, 0.9), C.wood, [0.62, 0.66, -0.42], [0, 0, -0.3]));
        for (const z of [-0.8, -0.06]) a.push(rod([0.86, 0, z], [0.86, 0.6, z], 0.06, C.beam));
        a.push(bx(0.5, 0.3, 0.3, C.wood, 0.6, 0, -0.6));
        const t = [
          [0.38, 0.1, C.thatch],
          [0.3, 0.115, C.linen],
          [0.22, 0.13, C.red],
          [0.14, 0.145, C.linen],
          [0.07, 0.16, C.brass],
        ].map(([r, h, c]) => part(cyl(r, r, h, 18), c, [0, 0, 0], [T - 0.35, 0, 0], 1, 0.02));
        put(a, t, 0.54, 0.56, 0.42);
        a.push(
          rod([0.3, 0.0, 0.58], [0.5, 0.8, 0.24], 0.05, C.beam),
          rod([0.8, 0.0, 0.58], [0.6, 0.8, 0.24], 0.05, C.beam),
          rod([0.55, 0.0, -0.02], [0.55, 0.8, 0.26], 0.05, C.beam),
        );
        for (const [x, y] of [
          [0.6, 0.62],
          [0.47, 0.52],
        ])
          a.push(
            rod([x, y, 0.46], [x + 0.08, y + 0.22, 0.92], 0.018, C.pale),
            part(cone(0.03, 0.09, 3), C.red, [x + 0.08, y + 0.22, 0.92], [T - 0.4, 0, 0]),
          ); // bow rack
        a.push(
          bx(0.06, 0.66, 0.06, C.beam, -0.88, 0, 0.62),
          bx(0.06, 0.66, 0.06, C.beam, 0.06, 0, 0.62),
          bx(1.04, 0.05, 0.07, C.beam, -0.41, 0.6, 0.62),
          bx(1.04, 0.04, 0.12, C.beam, -0.41, 0.08, 0.62),
        );
        for (const x of [-0.84, -0.63, -0.42, -0.21]) put(a, bowArc(0.29, rnd() > 0.5 ? C.pale : C.wood), x, 0.36, 0.72);
      },
      spear() {
        put(a, house({ w: 0.98, h: 0.62, d: 1.72, rh: 0.5, roof: C.slate, wall: C.stoneW, posts: 5 }), 0, 0, -0.38, T);
        door(a, 0.5, 0, 0.115, { w: 0.28, h: 0.46 });
        win(a, 0.05, 0.27, 0.115, { glow: 1, w: 0.22 });
        win(a, -0.55, 0.27, 0.115, { glow: 1, w: 0.22 });
        chimney(a, -0.55, -0.5, 0.9, 1.62, 0.24);
        a.push(
          bx(0.07, 0.72, 0.07, C.beam, -0.86, 0, 0.5),
          bx(0.07, 0.72, 0.07, C.beam, 0.22, 0, 0.5),
          bx(1.14, 0.06, 0.06, C.beam, -0.32, 0.62, 0.46),
          bx(1.14, 0.05, 0.2, C.beam, -0.32, 0.04, 0.56),
        );
        for (let i = 0; i < 6; i++) put(a, turn(spearUp(1.14), -0.12), -0.78 + i * 0.18, 0.06, 0.64); // grindstone
        a.push(
          part(cyl(0.21, 0.21, 0.09, 14), C.stone, [0.66, 0.34, 0.55], [0, 0, T]),
          bx(0.05, 0.4, 0.05, C.beam, 0.54, 0, 0.55),
          bx(0.05, 0.4, 0.05, C.beam, 0.78, 0, 0.55),
          lie(0.025, 0.42, 6, C.iron, 0.66, 0.315, 0.55, 'x'),
        );
        put(
          a,
          [
            part(
              lathe(
                [
                  [0.14, 0],
                  [0.12, 0.1],
                  [0.07, 0.14],
                  [0.07, 0.2],
                  [0.13, 0.24],
                  [0.13, 0.29],
                  [0, 0.29],
                ],
                8,
              ),
              C.iron,
              [0, 0, 0],
              [0, 0, 0],
              [1.4, 1, 0.8],
            ),
          ],
          0.24,
          0,
          0.86,
        );
        put(
          a,
          [lie(0.03, 0.6, 5, C.pale, 0, 0, 0, 'x'), lie(0.03, 0.6, 5, C.pale, 0, 0, 0.07, 'x'), lie(0.03, 0.6, 5, C.wood, 0, 0.05, 0.03, 'x')],
          0.62,
          0,
          0.86,
        );
      },
      weaver() {
        put(
          a,
          house({ w: 1.0, h: 0.66, d: 1.6, rh: 0.54, roof: C.tile.replace('c8683a', 'b5563f'), wall: '#ead3c0|3', posts: 5 }),
          -0.08,
          0,
          -0.38,
          T,
        );
        door(a, -0.6, 0, 0.125, { c: '#7a4b86|1' });
        win(a, -0.12, 0.3, 0.125, { glow: 1, w: 0.24, h: 0.22, shut: '#7a4b86|1', box: blossoms[3] });
        win(a, 0.4, 0.3, 0.125, { glow: 1, w: 0.2, h: 0.22 });
        chimney(a, 0.62, -0.5, 0.8, 1.65, 0.22, C.brick); // lengths of dyed cloth hung to dry
        for (const x of [-0.88, 0.0, 0.88]) a.push(rod([x, -0.05, 0.52], [x, 0.92, 0.52], 0.05, C.bark, 6));
        a.push(rod([-0.92, 0.88, 0.52], [0.92, 0.88, 0.52], 0.03, C.bark, 5));
        [
          ['#c23a5a|6', -0.66],
          ['#e6b53c|6', -0.25],
          ['#3f6fb0|6', 0.25],
          ['#f4ecd8|6', 0.66],
        ].forEach(([c, x], i) => {
          for (const s of [0, 1]) {
            const f = free(),
              w = 0.34,
              P = (u, v) => [(u / 4 - 0.5) * w, (-v * (0.46 + 0.06 * (i % 2))) / 2, Math.sin(u * 1.7 + v + i) * 0.03 * v, (u / 4) * w, -v * 0.25];
            for (let u = 0; u < 4; u++)
              for (let v = 0; v < 2; v++)
                s ? f.quad(P(u, v), P(u + 1, v), P(u + 1, v + 1), P(u, v + 1)) : f.quad(P(u, v + 1), P(u + 1, v + 1), P(u + 1, v), P(u, v));
            a.push(part(f.done(), c, [x, 0.89, 0.52]));
          }
        });
        put(a, [basket(0.16, 0.15), orb(0.09, C.linen, -0.04, 0.17, 0.03), orb(0.08, '#e8e0cc|2', 0.06, 0.17, -0.03)], -0.62, 0, 0.82);
        for (let i = 0; i < 4; i++) a.push(orb(0.06, ['#c23a5a|2', '#e6b53c|2', '#3f6fb0|2', '#5d9a54|2'][i], -0.2 + i * 0.13, 0.05, 0.84));
        a.push(cy(0.17, 0.19, 0.3, 10, C.wood, 0.62, 0, 0.8), cy(0.15, 0.15, 0.02, 10, '#4a3f8a|0', 0.62, 0.29, 0.8));
      },
      stable() {
        a.push(bx(2.9, 0.12, 2.9, '#a08258|8', 0, -0.08, 0));
        put(a, house({ w: 1.25, h: 0.86, d: 2.7, rh: 0.56, roof: C.thatch, wall: C.wood, foot: C.stoneW, posts: 6 }), 0, 0, -0.72, T);
        for (const x of [-0.86, 0, 0.86]) {
          a.push(
            bx(0.58, 0.74, 0.05, C.beam, x, 0, -0.1),
            bx(0.48, 0.32, 0.05, '#241a14|0', x, 0.36, -0.085),
            bx(0.48, 0.32, 0.05, '#9a5a34|1', x, 0.02, -0.08),
            rod([x - 0.2, 0.06, -0.05], [x + 0.2, 0.3, -0.05], 0.035, C.beam),
          );
        }
        put(a, horseHead('#7a4a2a|0', '#2e1f18|0'), 0, 0.36, -0.06);
        put(a, horseHead('#d9d2c4|0', '#8d8474|0'), 0.86, 0.36, -0.06); // horseshoe sign, yard with rail, hay, trough, straw
        put(a, banner(0.3, 0.44, C.teal, C.gold), -0.43, 0.92, -0.02);
        put(a, banner(0.3, 0.44, C.teal, C.gold), 0.43, 0.92, -0.02);
        for (const x of [-1.38, -0.5, 0.5, 1.38]) a.push(rod([x, -0.05, 1.38], [x, 0.42, 1.38], 0.07, C.bark, 6));
        for (const s of [-1, 1]) {
          a.push(
            bx(0.9, 0.04, 0.04, C.pale, s * 0.94, 0.34, 1.38),
            bx(0.9, 0.04, 0.04, C.pale, s * 0.94, 0.18, 1.38),
            rod([s * 1.38, -0.05, 0.4], [s * 1.38, 0.42, 0.4], 0.07, C.bark, 6),
            bx(0.04, 0.04, 1.0, C.pale, s * 1.38, 0.34, 0.9),
            bx(0.04, 0.04, 1.0, C.pale, s * 1.38, 0.18, 0.9),
          );
        }
        put(a, [bx(0.7, 0.18, 0.26, C.wood), bx(0.62, 0.03, 0.18, '#69a9b8|0', 0, 0.16, 0)], -0.86, 0, 0.5);
        for (const [x, y, z, r] of [
          [0.95, 0, 0.36, 0.1],
          [0.95, 0, 0.7, 0.3],
          [0.98, 0.24, 0.5, 0.8],
        ])
          a.push(part(box(0.46, 0.24, 0.3), C.thatch, [x, y + 0.12, z], [0, r, 0]), bx(0.03, 0.25, 0.31, C.rope, x, y, z, r));
        a.push(rod([0.3, 0.0, 0.2], [0.42, 0.8, 0.0], 0.03, C.pale));
        for (let i = 0; i < 12; i++) a.push(part(box(0.2, 0.02, 0.03), C.thatch, [(rnd() - 0.5) * 2.2, 0.06, 0.3 + rnd() * 0.9], [0, rnd() * 3, 0]));
      },
      // --- town. Three looks, three levels: thatch, then a timbered upper floor, then a fine tall house
      cottage() {
        const wall = ['#f3ecdc|3', '#efcf96|3', '#e7c4ae|3'][v],
          sh = ['#3f7f8c|1', '#a8452f|1', '#5d7a3a|1'][v],
          fl = [blossoms[0], blossoms[3], blossoms[1]][v],
          th = [C.thatch, '#a48558|2', '#c4a566|2'][v],
          cx = [0.5, -0.5, -0.55][v],
          cz = [-0.55, -0.5, -0.62][v];
        if (lv === 1) {
          if (v === 0) {
            put(a, house({ w: 1.12, h: 0.56, d: 1.5, rh: 0.64, roof: th, wall }), 0, 0, -0.26, T);
            door(a, 0.12, 0, 0.305, { c: sh });
            win(a, -0.38, 0.27, 0.31, { shut: sh, box: fl });
            win(a, 0.53, 0.27, 0.31);
            chimney(a, cx, cz, 0.6, 1.56, 0.24);
            a.push(bx(0.9, 0.12, 0.36, C.soil, -0.42, -0.06, 0.74));
            for (let i = 0; i < 8; i++)
              a.push(...clump(0.075, i % 2 ? C.kelp2 : '#86b04a|7', -0.76 + (i % 4) * 0.23, 0.1, 0.66 + (i >> 2) * 0.16, { n: 3, d: 0, lf: 0.05 }));
            for (const x of [-0.92, -0.4, 0.1]) a.push(rod([x, 0, 0.94], [x, 0.28, 0.94], 0.045, C.bark, 5));
            a.push(bx(1.04, 0.03, 0.03, C.pale, -0.41, 0.19, 0.94));
            put(a, barrel(0.12, 0.26), 0.84, 0, 0.42);
          }
          if (v === 1) {
            put(a, house({ w: 1.15, h: 0.56, d: 1.5, rh: 0.72, roof: th, wall }), -0.22, 0, -0.08);
            door(a, -0.22, 0, 0.68, { c: sh });
            win(a, -0.57, 0.27, 0.68, { w: 0.13, shut: 0 });
            win(a, 0.13, 0.27, 0.68, { w: 0.13 });
            win(a, -0.22, 0.72, 0.68, { w: 0.17, h: 0.17, box: fl });
            win(a, -0.8, 0.27, -0.1, { shut: sh }, -T);
            a.push(bx(0.46, 0.42, 1.0, C.wood, 0.56, 0, -0.24), part(box(0.66, 0.1, 1.16), th, [0.6, 0.5, -0.24], [0, 0, -0.42], 1, 0.04));
            chimney(a, cx, cz, 0.6, 1.7, 0.22, C.brick);
            put(
              a,
              [0, 1, 2].flatMap((i) => [
                lie(0.07, 0.42, 7, C.bark, 0, i > 1 ? 0.12 : 0, i * 0.14 - (i > 1 ? 0.21 : 0), 'x'),
                lie(0.058, 0.44, 6, C.cut, 0, (i > 1 ? 0.12 : 0) + 0.012, i * 0.14 - (i > 1 ? 0.21 : 0), 'x'),
              ]),
              0.62,
              0,
              0.52,
            );
            flowers(a, -0.55, 0.88, 0.5, 0.12, 6, blossoms);
          }
          if (v === 2) {
            put(a, house({ w: 0.98, h: 0.54, d: 1.6, rh: 0.6, roof: th, wall }), 0, 0, -0.32, T);
            put(a, house({ w: 0.78, h: 0.5, d: 0.9, rh: 0.5, roof: th, wall, posts: 3 }), 0.4, 0, 0.22);
            door(a, 0.4, 0, 0.675, { c: sh, h: 0.4 });
            win(a, -0.24, 0.25, 0.18, { shut: sh });
            win(a, -0.66, 0.25, 0.18, { box: fl });
            chimney(a, cx, cz, 0.6, 1.5, 0.22);
            a.push(...wellG(0.8).map((g) => g.translate(-0.48, 0, 0.62)));
          }
        } else {
          const up = lv === 3 ? 0.62 : 0.36,
            w = lv === 3 ? 1.12 : 1.02,
            d = lv === 3 ? 1.56 : 1.5,
            h1 = lv === 3 ? 0.6 : 0.56,
            rc = lv === 3 ? [C.slate, C.tile, '#7d4a58|5'][v] : [C.tile, '#8a6a48|5', C.moss][v],
            base = lv === 3 ? C.stoneW : wall,
            tall = h1 + up; // ground floor, then a wider floor on beam ends
          const z0 = v === 1 ? -0.12 : -0.24,
            side = v === 1;
          const W = side ? w : d,
            D = side ? d - 0.04 : w - 0.02,
            F = z0 + D / 2,
            X = v === 1 ? -0.14 : v === 2 ? -0.1 : 0;
          a.push(bx(W, h1, D, base, X, 0, z0, 0, 0.02), bx(W + 0.1, 0.26, D + 0.1, C.stoneW, X, -0.12, z0));
          if (lv === 2) {
            put(a, timbers(W, h1, 4, 1), X, 0, F + 0.005);
            for (const s of [-1, 1]) put(a, timbers(D, h1, 3, 1), X + s * (W / 2 + 0.005), 0, z0, s * T);
          }
          for (let i = 0; i < 7; i++) a.push(bx(0.06, 0.06, 0.2, C.beam, X - W / 2 + 0.05 + (i * (W - 0.1)) / 6, h1 - 0.05, F + 0.02));
          a.push(bx(W + 0.14, 0.06, D + 0.14, C.beam, X, h1, z0));
          put(
            a,
            house({
              w: w + 0.1,
              h: up,
              d: d + 0.08,
              rh: lv === 3 ? 0.62 : 0.58,
              wall: lv === 3 ? ['#f6ecd6|3', '#f0c98a|3', '#e9bfae|3'][v] : wall,
              roof: rc,
              foot: 0,
              posts: 5,
            }),
            X,
            h1 + 0.05,
            z0,
            side ? 0 : T,
          );
          const U = F + 0.07,
            y2 = h1 + 0.05 + up * 0.3;
          door(a, X + (v === 2 ? 0.42 : v === 1 ? 0 : 0.06), 0, F + 0.005, { c: sh, w: 0.27, h: 0.44 });
          win(a, X - 0.44, 0.24, F + 0.005, { glow: 0, w: 0.19, h: 0.21, shut: lv === 3 ? 0 : sh, box: fl });
          if (v !== 2) win(a, X + (v === 1 ? 0.4 : 0.52), 0.24, F + 0.005, { w: 0.19, h: 0.21, box: fl });
          else win(a, X - 0.02, 0.24, F + 0.005, { w: 0.19, h: 0.21 });
          const n = side ? 3 : 4;
          if (lv === 3)
            for (let i = 0; i < n; i++)
              win(a, X + ((i - (n - 1) / 2) * (W - 0.24)) / (n - 0.5), y2, U, { w: 0.17, h: 0.25, shut: i % 2 ? 0 : sh, box: i % 2 ? fl : 0 });
          else for (let i = 0; i < 2; i++) win(a, X + (i - 0.5) * W * 0.52, h1 + 0.1, U, { w: 0.17, h: 0.17, shut: sh });
          for (const s of [-1, 1])
            win(a, X + s * ((side ? w + 0.1 : d + 0.08) / 2 + 0.005), y2 - (lv === 3 ? 0 : 0.04), z0, { w: 0.17, h: lv === 3 ? 0.24 : 0.16 }, s * T);
          if (side) win(a, X, tall + 0.18, U, { w: 0.17, h: 0.2, box: lv === 3 ? fl : 0 });
          else
            for (const s of lv === 3 ? [-0.36, 0.36] : [0]) {
              put(
                a,
                house({ w: 0.36, h: 0.16, d: 0.5, rh: 0.24, roof: rc, wall, foot: 0, frame: 0, ov: 0.06, oz: 0.06, sag: 0 }),
                X + s,
                tall + 0.14,
                z0 + 0.28,
              );
              win(a, X + s, tall + 0.16, z0 + 0.535, { w: 0.15, h: 0.15 });
            }
          chimney(
            a,
            lv === 3 ? [0.6, -0.6, -0.55][v] : cx,
            lv === 3 ? [-0.5, -0.5, -0.55][v] : cz + 0.05,
            tall,
            lv === 3 ? 2.4 : [1.95, 2.08, 1.95][v],
            0.24,
            v === 1 ? C.brick : C.stone,
          );
          if (lv === 3) {
            chimney(a, [-0.6, 0.36, 0.5][v], [-0.4, -0.5, -0.45][v], tall, 2.25, 0.2, v === 1 ? C.brick : C.stone);
            a.push(
              ...awning(0.5, 0.28, 0.82, 0.68, sh.replace('|1', '|6'), C.linen, 4).map((g) =>
                g.translate(X + (v === 2 ? 0.42 : v === 1 ? 0 : 0.06), 0, F + 0.13),
              ),
            );
            put(a, lantern(), X + (v === 2 ? 0.68 : 0.3), 0.5, F + 0.06);
            put(a, pennon(0.28, 0.12, sh.replace('|1', '|6')), X, tall + 0.05 + (side ? 0.72 : 0.7), z0);
            a.push(rod([X, tall + 0.5, z0], [X, tall + 0.86, z0], 0.025, C.iron));
          }
          // front garden
          flowers(a, -0.5, 0.84, 0.8, 0.2, lv === 3 ? 14 : 8, blossoms);
          for (const x of [-0.94, -0.5, 0.0]) a.push(rod([x, 0, 0.96], [x, 0.25, 0.96], 0.04, lv === 3 ? C.linen.replace('|6', '|1') : C.bark, 5));
          a.push(bx(0.98, 0.03, 0.025, lv === 3 ? '#f4ecd8|1' : C.pale, -0.47, 0.17, 0.96));
          if (lv === 3) {
            for (const s of [-1, 1])
              a.push(...clump(0.13, C.leaf, X + (v === 2 ? 0.42 : v === 1 ? 0 : 0.06) + s * 0.26, 0.14, F + 0.2, { n: 8, d: 1, lf: 0.05 }));
            for (const k of [0, 1])
              a.push(part(cyl(0.1, 0.11, 0.03, 8), C.rock, [X + (v === 2 ? 0.42 : v === 1 ? 0 : 0.06) + (k ? 0.05 : -0.03), 0.012, 0.72 + k * 0.2]));
          } else put(a, barrel(0.13, 0.28), 0.82, 0, 0.6);
          if (v === 1) {
            a.push(bx(0.36, 0.5, 0.9, lv === 3 ? C.stoneW : C.wood, 0.68, 0, -0.2), part(box(0.5, 0.07, 1.04), rc, [0.7, 0.56, -0.2], [0, 0, -0.4]));
            win(a, 0.68, 0.18, 0.255, { w: 0.14, h: 0.16 });
          }
        }
      },
      market() {
        a.push(bx(1.86, 0.12, 1.86, C.stoneW, 0, -0.08, 0));
        put(a, stall(C.red, C.linen, [C.apple, '#9cc653|0', '#e08a2e|0']), -0.44, 0.03, -0.4);
        put(a, stall('#2a8fa8|6', C.linen, ['#d08a3c|0', '#f3c9b0|0', '#e6b53c|0']), 0.46, 0.03, 0.36, -0.5, 0.92);
        put(
          a,
          [crate(0.3, 0.18), ...[0, 1, 2, 3, 4].map((k) => part(ico(0.055), C.apple, [Math.sin(k * 1.25) * 0.08, 0.2, Math.cos(k * 1.25) * 0.08]))],
          -0.66,
          0.03,
          0.46,
          0.2,
        );
        put(
          a,
          [crate(0.26, 0.2), ...[0, 1, 2].flatMap((k) => clump(0.07, '#8fbf4f|7', (k - 1) * 0.08, 0.22, (k % 2) * 0.06, { n: 0, d: 0 }))],
          -0.36,
          0.03,
          0.62,
          -0.3,
        );
        put(a, barrel(0.14, 0.3), -0.82, 0.03, 0.8);
        put(a, sack('#d8b47a', 0.14), 0.6, 0.03, -0.62);
        put(a, sack('#efe6cc', 0.12), 0.8, 0.03, -0.4);
        for (const [i, c] of ['#c23a5a|6', '#3f6fb0|6', '#e6b53c|6'].entries())
          a.push(lie(0.05, 0.34, 7, c, -0.1 + i * 0.09, 0.03 + (i === 1 ? 0.07 : 0), 0.78)); // rug, scales, pole with a gold pennant
        a.push(rod([0.28, 0, -0.8], [0.28, 1.6, -0.8], 0.05, C.beam, 6), orb(0.05, C.gold, 0.28, 1.62, -0.8));
        put(a, pennon(0.5, 0.3, C.gold.replace('|0', '|6'), C.red), 0.3, 1.42, -0.8);
        {
          const p = [];
          for (let i = 0; i < 9; i++) {
            const t = i / 8,
              x = -0.82 + t * 1.1,
              y = 1.02 + t * 0.45 - Math.sin(t * 3.14) * 0.16;
            p.push(part(cone(0.055, 0.12, 3), [C.red, C.gold.replace('|0', '|6'), C.teal][i % 3], [x, y, -0.76], [Math.PI, 0, 0], [1, 1, 0.2]));
          }
          a.push(...p);
        }
      },
      inn() {
        const F = 0.37;
        a.push(bx(1.2, 0.6, 1.2, C.stoneW, -0.17, -0.02, -0.23, 0, 0.03), bx(1.3, 0.2, 1.3, C.stone2, -0.17, -0.12, -0.23));
        for (let i = 0; i < 6; i++) a.push(bx(0.07, 0.07, 0.2, C.beam, -0.7 + i * 0.21, 0.52, 0.42));
        put(a, house({ w: 1.32, h: 0.58, d: 1.34, rh: 0.62, roof: C.plum, wall: '#f7dfa8|3', foot: 0, posts: 5 }), -0.17, 0.59, -0.2);
        door(a, -0.17, 0, F, { w: 0.32, h: 0.46, c: '#a8452f|1' });
        for (const x of [-0.58, 0.24]) win(a, x, 0.2, F, { glow: 1, w: 0.22, h: 0.2, box: x < 0 ? blossoms[0] : blossoms[1] });
        for (const x of [-0.62, -0.17, 0.28]) win(a, x, 0.74, 0.475, { glow: 1, w: 0.2, h: 0.24, shut: '#2f6f5a|1' });
        win(a, -0.17, 1.3, 0.475, { glow: 1, w: 0.18, h: 0.2, box: blossoms[3] });
        for (const z of [-0.5, 0.05]) win(a, 0.495, 0.74, z, { glow: 1, w: 0.2, h: 0.24 }, T);
        win(a, -0.835, 0.74, -0.2, { glow: 1, w: 0.2, h: 0.24 }, -T);
        chimney(a, -0.66, -0.5, 1.1, 2.24, 0.28, C.brick); // the sign: a mug on a board, hung from an iron arm
        a.push(
          rod([0.86, -0.05, 0.66], [0.86, 1.5, 0.66], 0.08, C.beam),
          rod([0.9, 1.38, 0.66], [0.36, 1.38, 0.66], 0.05, C.beam),
          rod([0.86, 1.14, 0.66], [0.66, 1.38, 0.66], 0.035, C.beam),
        );
        for (const x of [0.46, 0.7]) a.push(rod([x, 1.38, 0.66], [x, 1.27, 0.66], 0.014, C.iron));
        a.push(
          bx(0.4, 0.36, 0.04, C.beam, 0.58, 0.92, 0.66),
          bx(0.35, 0.31, 0.05, C.teal2, 0.58, 0.945, 0.66),
          part(cyl(0.075, 0.085, 0.17, 10), C.gold, [0.56, 1.09, 0.68], [0, 0, 0], [1, 1, 0.45]),
          part(ball(0.085, 7, 5), C.linen, [0.56, 1.18, 0.68], [0, 0, 0], [1, 0.5, 0.5]),
          part(new THREE.TorusGeometry(0.05, 0.016, 4, 8), C.gold, [0.66, 1.09, 0.69]),
        ); // table, benches, kegs
        a.push(bx(0.6, 0.045, 0.24, C.pale, -0.5, 0.27, 0.76), bx(0.6, 0.035, 0.1, C.wood, -0.5, 0.15, 0.92));
        for (const x of [-0.72, -0.28]) a.push(bx(0.04, 0.27, 0.2, C.beam, x, 0, 0.76), bx(0.04, 0.15, 0.08, C.beam, x, 0, 0.92));
        for (const x of [-0.62, -0.4])
          a.push(cy(0.032, 0.036, 0.08, 7, C.gold, x, 0.315, 0.74), orb(0.034, C.linen, x, 0.4, 0.74, [1, 0.5, 1], 6, 4));
        put(a, keg(0.17, 0.36), 0.66, 0, -0.36, T);
        put(a, keg(0.17, 0.36), 0.66, 0, 0.0, T);
        put(a, keg(0.17, 0.36), 0.66, 0.3, -0.18, T);
        put(a, barrel(0.15, 0.32), 0.3, 0, 0.82);
        put(a, lantern(), 0.08, 0.44, F + 0.06);
      },
      chapel() {
        const w = '#e6e0cf|4';
        put(a, house({ w: 0.98, h: 0.78, d: 1.5, rh: 0.66, roof: C.slate, wall: w, frame: 0, ridge: C.stone2, sag: 0.03, ov: 0.1 }), 0.14, 0, -0.12);
        for (const s of [-1, 1])
          for (const z of [-0.72, -0.28, 0.16, 0.6]) {
            if (s < 0 && z > 0.2) continue;
            const x = 0.14 + s * 0.55;
            a.push(bx(0.14, 0.42, 0.1, C.stoneW, x, 0, z), part(box(0.12, 0.16, 0.1), C.stoneW, [x - s * 0.03, 0.46, z], [0, 0, s * 0.6]));
            if (z < 0.5) put(a, lancet(0.14, 0.36), 0.14 + s * 0.495, 0.24, z + 0.22, s * T);
          } // steeple with a bell
        a.push(
          bx(0.6, 0.26, 0.6, C.stone2, -0.46, -0.1, 0.46),
          bx(0.5, 1.24, 0.5, w, -0.46, 0, 0.46, 0, 0.02),
          bx(0.58, 0.07, 0.58, C.stoneW, -0.46, 0.62, 0.46),
          bx(0.58, 0.07, 0.58, C.stoneW, -0.46, 1.2, 0.46),
        );
        for (const x of [-1, 1]) for (const z of [-1, 1]) a.push(bx(0.1, 0.42, 0.1, w, -0.46 + x * 0.2, 1.27, 0.46 + z * 0.2));
        a.push(
          bx(0.58, 0.07, 0.58, C.stoneW, -0.46, 1.66, 0.46),
          part(
            lathe(
              [
                [0.05, 0],
                [0.06, 0.09],
                [0.09, 0.17],
                [0.125, 0.22],
                [0.1, 0.2],
                [0, 0.18],
              ],
              10,
            ).rotateX(0),
            C.gold,
            [-0.46, 1.4, 0.46],
          ),
          rod([-0.7, 1.62, 0.46], [-0.22, 1.62, 0.46], 0.04, C.beam),
          part(cyl(0.012, 0.4, 0.98, 4), C.slate, [-0.46, 2.22, 0.46], [0, H / 2, 0]),
          orb(0.05, C.gold, -0.46, 2.74, 0.46),
          bx(0.035, 0.3, 0.035, C.gold, -0.46, 2.76, 0.46),
          bx(0.18, 0.035, 0.035, C.gold, -0.46, 2.92, 0.46),
        );
        put(
          a,
          [
            bx(0.34, 0.5, 0.05, C.stoneW),
            part(new THREE.TorusGeometry(0.15, 0.05, 4, 10, Math.PI), C.stoneW, [0, 0.47, 0]),
            bx(0.24, 0.46, 0.05, C.wood, 0, 0, 0.015),
            part(new THREE.CircleGeometry(0.12, 10, 0, Math.PI), C.wood, [0, 0.46, 0.042]),
            bx(0.4, 0.08, 0.22, C.stone, 0, -0.05, 0.1),
          ],
          0.2,
          0,
          0.63,
        );
        a.push(part(new THREE.TorusGeometry(0.19, 0.045, 5, 14), C.stoneW, [0.2, 0.93, 0.64]));
        {
          const cs = ['#d8452f|11', '#3f8fd0|11', '#f0b93a|11', '#4fa060|11', '#a85ac0|11', '#ef8a3a|11'];
          const f = (k) => {
            const g = new THREE.CircleGeometry(0.17, 2, k * 1.0472, 1.0472);
            g.userData.own = 2;
            const u = g.attributes.uv;
            for (let i = 0; i < u.count; i++) u.setXY(i, 0.27, 0.17);
            return g;
          };
          for (let k = 0; k < 6; k++) a.push(part(f(k), cs[k], [0.2, 0.93, 0.655]));
          a.push(part(ball(0.035, 6, 4), C.stoneW, [0.2, 0.93, 0.655]));
        }
        put(a, lancet(0.13, 0.34), -0.46, 0.74, 0.715);
        flowers(a, 0.72, 0.82, 0.3, 0.2, 6, blossoms);
        for (const [x, z] of [
          [0.62, 0.88],
          [0.84, 0.62],
        ])
          a.push(part(box(0.12, 0.2, 0.04), C.stone, [x, 0.08, z], [0, 0.2, 0.06]));
      },
      garden() {
        a.push(cy(0.47, 0.49, 0.14, 16, C.grass, 0, -0.08, 0), part(cyl(0.028, 0.036, 2.0, 8), C.linen, [0, 1.0, 0]));
        for (let i = 0; i < 7; i++) a.push(part(new THREE.TorusGeometry(0.034, 0.012, 3, 8), C.red, [0, 0.2 + i * 0.24, 0], [T + 0.4, 0, 0]));
        const K = [C.red, C.linen, C.teal, '#e6b53c|6', '#d977a0|6', '#6f7fd8|6', '#7fb04a|6', '#ef8a3a|6'];
        for (let i = 0; i < 8; i++) {
          const q = i * 0.7854,
            f = free(),
            P = (t, s) => {
              const r = 0.06 + 0.37 * t * t + 0.02,
                y = 1.82 - 1.74 * t,
                b = q + s * 0.045 * (0.4 + t) + Math.sin(t * 5) * 0.1;
              return [Math.sin(b) * r, y, Math.cos(b) * r, s * 0.03, t];
            };
          for (let k = 0; k < 5; k++) {
            const A = P(k / 5, -1),
              B = P(k / 5, 1),
              D = P((k + 1) / 5, 1),
              E = P((k + 1) / 5, -1);
            f.quad(A, E, D, B);
            f.quad(B, D, E, A);
          }
          a.push(part(f.done(), K[i]));
        }
        a.push(part(new THREE.TorusGeometry(0.17, 0.05, 6, 12), C.leaf, [0, 1.76, 0], [T, 0, 0], 1, 0.1));
        for (let i = 0; i < 10; i++) a.push(oct(0.036, blossoms[i % 5], Math.sin(i * 0.628) * 0.18, 1.8, Math.cos(i * 0.628) * 0.18));
        a.push(orb(0.07, C.gold, 0, 2.05, 0));
        flowers(a, 0, 0, 0.75, 0.75, 14, blossoms);
      },
      well() {
        a.push(cy(0.44, 0.46, 0.05, 14, C.stoneW, 0, -0.02, 0));
        a.push(...wellG(1.25));
        put(
          a,
          [
            part(
              lathe(
                [
                  [0.05, 0],
                  [0.075, 0.12],
                  [0.06, 0.12],
                  [0, 0.02],
                ],
                8,
              ),
              C.wood,
            ),
            part(new THREE.TorusGeometry(0.06, 0.008, 3, 8, Math.PI), C.iron, [0, 0.12, 0]),
          ],
          0.34,
          0.03,
          0.3,
        );
        flowers(a, -0.34, 0.32, 0.15, 0.12, 3, blossoms);
      },
      road() {
        const c = '#b3a88f|4',
          on = [1, 2, 4, 8].map((b) => lv & b);
        a.push(part(cyl(on.every(Boolean) ? 0.5 : 0.4, 0.44, 0.1, 12), c, [0, 0.0, 0], [0, 0.26, 0]));
        [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ].forEach(([x, z], i) => {
          if (!on[i]) return;
          a.push(x ? bx(0.5, 0.1, 0.76, c, x * 0.25, -0.05, 0) : bx(0.76, 0.1, 0.5, c, 0, -0.05, z * 0.25));
          for (const s of [-1, 1])
            for (const t of [0.2, 0.42]) {
              const w = 0.09 + rnd() * 0.05;
              a.push(part(ico(w), C.rock, [x ? x * t : s * 0.39, 0.0, z ? z * t : s * 0.39], [0, rnd() * 3, 0], [1, 0.5, 1]));
            }
        });
        if (!lv)
          for (let i = 0; i < 9; i++) {
            const q = i * 0.7;
            a.push(part(ico(0.07 + rnd() * 0.03), C.rock, [Math.sin(q) * 0.4, 0, Math.cos(q) * 0.4], [0, q, 0], [1, 0.55, 1]));
          }
        for (let i = 0; i < 4; i++)
          a.push(part(cyl(0.06 + rnd() * 0.04, 0.07 + rnd() * 0.04, 0.03, 7), '#c6bca4|10', [(rnd() - 0.5) * 0.5, 0.055, (rnd() - 0.5) * 0.5]));
      },
      stock() {
        a.push(bx(1.92, 0.1, 1.92, C.beam, 0, -0.1, 0), bx(1.92, 0.1, 1.92, C.pale, 0, 0.0, 0));
        for (const z of [-0.7, 0, 0.7]) a.push(bx(1.96, 0.05, 0.08, C.beam, 0, -0.02, z));
        for (const x of [-0.92, 0.92])
          for (const z of [-0.92, 0.92])
            a.push(cy(0.055, 0.065, 0.6, 8, C.bark, x, -0.04, z), cy(0.07, 0.07, 0.05, 8, C.iron, x, 0.44, z), orb(0.06, C.beam, x, 0.58, z));
        const sagRope = (p, q) => {
          let o = p;
          for (let i = 1; i <= 4; i++) {
            const t = i / 4,
              n = [p[0] + (q[0] - p[0]) * t, p[1] - 0.1 * Math.sin(t * 3.14), p[2] + (q[2] - p[2]) * t];
            a.push(rod(o, n, 0.028, C.rope, 5));
            o = n;
          }
        };
        sagRope([-0.92, 0.46, -0.92], [0.92, 0.46, -0.92]);
        sagRope([-0.92, 0.46, -0.92], [-0.92, 0.46, 0.92]);
        sagRope([0.92, 0.46, -0.92], [0.92, 0.46, 0.92]);
      },
      granary() {
        for (const x of [-0.75, 0, 0.75])
          for (const z of [-0.75, 0, 0.75])
            a.push(
              part(
                lathe(
                  [
                    [0.13, -0.12],
                    [0.09, 0.12],
                    [0.15, 0.17],
                    [0.13, 0.24],
                  ],
                  9,
                ),
                C.stoneW,
                [x, 0, z],
              ),
            );
        a.push(bx(1.88, 0.1, 1.88, C.pale, 0, 0.24, 0), bx(1.92, 0.05, 0.06, C.beam, 0, 0.25, 0.93));
        put(a, house({ w: 0.98, h: 0.66, d: 1.62, rh: 0.58, roof: C.shake, wall: C.wood, foot: 0, posts: 6 }), 0, 0.34, -0.36, T);
        a.push(bx(0.4, 0.5, 0.05, C.beam, 0, 0.34, 0.145), bx(0.32, 0.44, 0.05, '#33231a|0', 0, 0.34, 0.155));
        for (const s of [-1, 1]) a.push(part(box(0.17, 0.44, 0.03), '#a8452f|1', [s * 0.27, 0.56, 0.2], [0, s * 0.5, 0]));
        put(
          a,
          house({ w: 0.34, h: 0.2, d: 0.34, rh: 0.2, roof: C.tile, wall: C.wood, foot: 0, frame: 0, ov: 0.08, oz: 0.08, sag: 0 }),
          0,
          1.52,
          -0.36,
        );
        a.push(bx(0.16, 0.16, 0.02, '#2a1f18|0', 0, 1.54, -0.18));
        for (const x of [-0.13, 0.13]) a.push(rod([x, -0.05, 1.0], [x, 0.36, 0.9], 0.04, C.beam));
        for (const y of [0.08, 0.2]) a.push(bx(0.28, 0.03, 0.06, C.wood, 0, y, 0.965));
        put(a, sack('#d8b47a', 0.12), -0.5, 0.34, 0.26);
        put(a, sack('#efe6cc', 0.12), 0.52, 0.34, 0.26);
        for (let i = 0; i < 3; i++)
          a.push(
            part(
              lathe(
                [
                  [0.03, 0],
                  [0.05, 0.1],
                  [0.1, 0.26],
                  [0, 0.28],
                ],
                7,
              ),
              C.gold.replace('|0', '|2'),
              [0.72 + (i % 2) * 0.06, 0.34, 0.18 - i * 0.12],
            ),
          );
      },
      // --- castle
      fence() {
        postF(a);
        for (const x of [-0.4, -0.27, -0.14, 0.14, 0.27, 0.4]) stake(a, x, 0);
        a.push(rod([-0.46, 0.34, 0.055], [0.46, 0.35, 0.055], 0.045, C.bark, 5), rod([-0.46, 0.16, 0.055], [0.46, 0.17, 0.055], 0.045, C.bark, 5));
      },
      wall() {
        put(a, wallArm(0.5));
        put(a, wallArm(0.5), 0, 0, 0, Math.PI);
      },
      stair() {
        put(a, wallArm(0.5));
        put(a, wallArm(0.5), 0, 0, 0, Math.PI);
        a.push(bx(0.98, 0.06, 0.42, C.pale, 0, 0.755, -0.06));
        for (let i = 0; i < 6; i++) a.push(bx(0.155, 0.13 * (i + 1), 0.24, i % 2 ? C.stone : C.stoneW, -0.41 + i * 0.155, -0.05, 0.34));
        a.push(rod([-0.48, 0.5, 0.47], [0.42, 1.12, 0.47], 0.035, C.beam));
        for (const [x, y] of [
          [-0.45, 0],
          [-0.02, 0.36],
          [0.4, 0.72],
        ])
          a.push(rod([x, y, 0.46], [x, y + 0.52, 0.47], 0.04, C.beam));
        put(a, torch(), 0.0, 0.52, 0.24);
      },
      gate() {
        for (const s of [-1, 1]) {
          a.push(bx(0.26, 0.2, 0.78, C.stone2, s * 0.365, -0.08, 0), bx(0.24, 0.98, 0.6, C.stone, s * 0.36, 0, 0, 0, 0.04));
          for (const z of [-1, 1]) {
            a.push(
              part(
                lathe(
                  [
                    [0.17, -0.08],
                    [0.155, 0.1],
                    [0.135, 0.16],
                    [0.13, 1.36],
                    [0.17, 1.44],
                    [0.17, 1.56],
                    [0.12, 1.56],
                  ],
                  12,
                ),
                C.stone,
                [s * 0.34, 0, z * 0.27],
              ),
              part(cone(0.205, 0.42, 12), C.teal.replace('|6', '|5'), [s * 0.34, 1.75, z * 0.27]),
              orb(0.03, C.gold, s * 0.34, 1.97, z * 0.27),
            );
          }
          slit(a, s * 0.34, 0.96, 0.4, 0, 0.18);
          a.push(part(box(0.025, 0.78, 0.27), C.wood, [s * 0.225, 0.4, -0.4], [0, s * 0.3, 0]));
          for (const y of [0.18, 0.6]) a.push(part(box(0.035, 0.05, 0.27), C.iron, [s * 0.225, y, -0.4], [0, s * 0.3, 0]));
        } // chamber over the passage
        a.push(
          bx(0.5, 0.36, 0.54, C.stone, 0, 0.92, 0, 0, 0.03),
          bx(0.5, 0.06, 0.6, C.beam, 0, 0.87, 0),
          part(new THREE.TorusGeometry(0.23, 0.045, 4, 10, Math.PI), C.stone2, [0, 0.7, 0.3]),
          bx(0.52, 0.05, 0.6, C.stone2, 0, 1.26, 0),
        );
        for (const z of [-1, 1]) for (const x of [-0.13, 0.13]) merlon(a, x, 1.31, z * 0.25, 0.12, 0.12, 0.09);
        put(a, banner(0.24, 0.34, C.red, C.gold), 0, 1.24, 0.31);
        put(a, torch(), -0.2, 0.66, 0.36);
        put(a, torch(), 0.2, 0.66, 0.36);
      },
      tower() {
        const y = TOWER.y;
        a.push(
          bx(1.9, 0.36, 1.9, C.stone2, 0, -0.12, 0, 0, 0.03),
          part(cyl(1.13, 1.27, y - 0.5, 4), C.stone, [0, 0.24 + (y - 0.5) / 2 - 0.06, 0], [0, H / 2, 0], 1, 0.02),
          bx(1.66, 0.06, 1.66, C.stone2, 0, 1.06, 0),
        );
        for (const x of [-1, 1])
          for (const z of [-1, 1])
            for (let i = 0; i < 6; i++) {
              const q = 0.2 + i * 0.25,
                e = 0.86 - q * 0.052;
              a.push(
                bx(i % 2 ? 0.2 : 0.3, 0.2, i % 2 ? 0.3 : 0.2, C.stoneW, x * (e - (i % 2 ? 0.075 : 0.125)), q, z * (e - (i % 2 ? 0.125 : 0.075))),
              );
            } // corbels under a wider top
        for (const s of [-1, 1])
          for (let i = 0; i < 6; i++) {
            const t = -0.75 + i * 0.3;
            a.push(part(box(0.1, 0.16, 0.14), C.stoneW, [t, y - 0.32, s * 0.83]), part(box(0.14, 0.16, 0.1), C.stoneW, [s * 0.83, y - 0.32, t]));
          }
        a.push(
          bx(1.86, 0.18, 1.86, C.stone, 0, y - 0.25, 0),
          bx(1.92, 0.05, 1.92, C.stone2, 0, y - 0.09, 0),
          bx(1.64, 0.03, 1.64, C.pale, 0, y - 0.02, 0),
        );
        for (const s of [-1, 1]) {
          a.push(bx(1.86, 0.14, 0.12, C.stone, 0, y - 0.05, s * 0.87), bx(0.12, 0.14, 1.64, C.stone, s * 0.87, y - 0.05, 0));
          for (let i = 0; i < 4; i++) {
            const t = -0.8 + i * 0.533;
            merlon(a, t, y + 0.09, s * 0.87, 0.26, 0.18, 0.13);
            if (i && i < 3) merlon(a, s * 0.87, y + 0.09, t, 0.26, 0.18, 0.13, T);
          }
        }
        slit(a, 0.0, 1.3, 0.79);
        slit(a, 0, 0.82, 0.82, 0, 0.22);
        for (const s of [-1, 1]) {
          slit(a, s * 0.8, 1.2, 0.3, s * T);
          slit(a, s * 0.8, 1.2, -0.3, s * T);
        }
        put(
          a,
          [
            bx(0.42, 0.62, 0.08, C.stoneW),
            part(new THREE.TorusGeometry(0.17, 0.055, 4, 10, Math.PI), C.stoneW, [0, 0.58, 0.01]),
            bx(0.3, 0.58, 0.06, C.wood, 0, 0, 0.03),
            bx(0.3, 0.04, 0.02, C.iron, 0, 0.12, 0.06),
            bx(0.3, 0.04, 0.02, C.iron, 0, 0.42, 0.06),
            bx(0.5, 0.1, 0.24, C.stone, 0, -0.06, 0.12),
          ],
          0,
          -0.02,
          0.86,
        );
        for (const s of [-1, 1]) put(a, turn(banner(0.36, 1.0, C.teal, C.gold), -0.05), s * 0.47, 1.6, 0.83);
        put(a, torch(), -0.3, 0.52, 0.9);
        put(a, torch(), 0.3, 0.52, 0.9); // stair turret with its own roof, and a flag
        put(
          a,
          [
            part(cyl(0.23, 0.23, 0.62, 12), C.stone, [0, 0.31, 0]),
            part(cyl(0.27, 0.27, 0.05, 12), C.stone2, [0, 0.6, 0]),
            part(
              lathe(
                [
                  [0.33, 0.6],
                  [0.3, 0.64],
                  [0.13, 1.0],
                  [0, 1.3],
                ],
                14,
              ),
              C.slate,
            ),
            orb(0.035, C.gold, 0, 1.3, 0),
            bx(0.16, 0.36, 0.03, '#2a1f18|0', 0.17, 0, 0.17, 0.785),
            rod([0, 1.26, 0], [0, 1.86, 0], 0.03, C.iron, 5),
          ],
          -0.62,
          y,
          -0.62,
        );
        put(a, pennon(0.56, 0.3, C.teal, C.gold.replace('|0', '|6')), -0.6, y + 1.68, -0.62);
        put(a, [bx(0.3, 0.2, 0.2, C.wood), bx(0.32, 0.03, 0.22, C.iron, 0, 0.12, 0)], 0.62, y, -0.64);
      },
      snare() {
        for (let i = 0; i < 12; i++) {
          const x = (rnd() - 0.5) * 0.62,
            z = (rnd() - 0.5) * 0.62,
            f = free(),
            n = 4,
            w = 0.045 + rnd() * 0.03,
            L = 0.4 + rnd() * 0.2,
            P = (k, s) => {
              const t = k / n;
              return [
                (t - 0.5) * L,
                Math.abs(Math.sin(t * 6.3 + i)) * 0.1,
                s * w * Math.sin(t * 3.0 + 0.1) + Math.sin(t * 5 + i) * 0.05,
                t * L,
                s * w,
              ];
            };
          for (let k = 0; k < n; k++) {
            f.quad(P(k, 1), P(k + 1, 1), P(k + 1, -1), P(k, -1));
            f.quad(P(k, -1), P(k + 1, -1), P(k + 1, 1), P(k, 1));
          }
          a.push(part(f.done(), i % 2 ? C.kelp : C.kelp2, [x * 0.5, 0.03 + rnd() * 0.05, z * 0.8], [0, rnd() * 6, 0], 1, 0.12));
        }
        for (const [x, z] of [
          [-0.38, -0.3],
          [0.38, 0.3],
          [0.3, -0.38],
          [-0.32, 0.38],
          [0, -0.1],
        ])
          a.push(
            part(cone(0.035, 0.32, 5), C.bark, [x, 0.13, z], [0.6 * z, 0, -0.6 * x]),
            part(cone(0.02, 0.1, 5), C.cut, [x + 0.02, 0.25, z + 0.02], [0.6 * z, 0, -0.6 * x]),
          );
        for (const [x, z] of [
          [0.1, 0.12],
          [-0.2, -0.1],
          [0.26, -0.2],
        ])
          a.push(orb(0.055, '#d0703a|0', x, 0.09, z));
      },
      harpoon() {
        a.push(
          part(
            lathe(
              [
                [0.98, -0.12],
                [0.95, 0.1],
                [0.9, 0.14],
                [0.9, 0.34],
                [0.94, 0.36],
                [0.94, 0.4],
                [0.82, 0.4],
                [0.82, 0.36],
              ],
              20,
            ),
            C.stone,
          ),
          cy(0.84, 0.84, 0.06, 20, C.pale, 0, 0.35, 0),
          part(
            lathe(
              [
                [0.34, 0.4],
                [0.32, 0.5],
                [0.16, 0.54],
                [0.13, 0.68],
                [0.2, 0.7],
              ],
              12,
            ),
            C.beam,
          ),
          part(cyl(0.345, 0.345, 0.04, 12), C.iron, [0, 0.44, 0]),
        );
        for (let i = 0; i < 10; i++)
          if (i !== 5) {
            const q = i * 0.6283;
            merlon(a, Math.sin(q) * 0.85, 0.38, Math.cos(q) * 0.85, 0.3, 0.14, 0.13, q);
          }
        a.push(bx(0.36, 0.14, 0.26, C.stoneW, 0, -0.05, -0.86), bx(0.3, 0.14, 0.2, C.stoneW, 0, 0.1, -0.8));
        a.push(bx(0.4, 0.06, 0.2, C.beam, -0.6, 0.41, -0.4, 0.6));
        for (let i = 0; i < 4; i++)
          a.push(
            rod([-0.64 + i * 0.07, 0.42, -0.36 - i * 0.04], [-0.72 + i * 0.07, 1.02, -0.5 - i * 0.04], 0.022, C.pale, 5),
            part(cone(0.035, 0.13, 4), C.steel, [-0.727 + i * 0.07, 1.07, -0.512 - i * 0.04]),
          );
        put(
          a,
          [
            part(new THREE.TorusGeometry(0.11, 0.03, 5, 10), C.rope, [0, 0.03, 0], [T, 0, 0]),
            part(new THREE.TorusGeometry(0.09, 0.03, 5, 10), C.rope, [0, 0.08, 0], [T, 0, 0]),
          ],
          0.55,
          0.41,
          -0.35,
        );
        a.push(rod([0.74, 0.4, 0.3], [0.74, 1.35, 0.3], 0.035, C.iron, 5));
        put(a, pennon(0.36, 0.2, C.teal, C.gold.replace('|0', '|6')), 0.75, 1.24, 0.3);
      },
      sluice() {
        for (const s of [-1, 1])
          a.push(
            bx(0.2, 0.86, 0.6, C.stone, s * 0.37, -0.1, 0),
            bx(0.24, 0.07, 0.64, C.stone2, s * 0.37, 0.74, 0),
            rod([s * 0.3, 0.78, 0], [s * 0.3, 1.12, 0], 0.06, C.beam),
          );
        a.push(
          bx(0.56, 0.42, 0.08, C.wood, 0, 0.02, 0),
          bx(0.56, 0.05, 0.1, C.iron, 0, 0.12, 0),
          bx(0.56, 0.05, 0.1, C.iron, 0, 0.32, 0),
          bx(0.92, 0.08, 0.12, C.beam, 0, 1.08, 0),
          rod([0, 0.4, 0], [0, 1.1, 0], 0.04, C.iron, 6),
          part(new THREE.TorusGeometry(0.15, 0.025, 5, 12), C.gold.replace('|0', '|9'), [0, 0.94, 0.12]),
          bx(0.27, 0.03, 0.03, C.iron, 0, 0.925, 0.12),
          bx(0.03, 0.27, 0.03, C.iron, 0, 0.805, 0.12),
          part(box(0.52, 0.05, 0.4), '#6fc3c4|0', [0, 0.06, -0.24]),
          bx(0.54, 0.05, 0.3, C.stoneW, 0, -0.08, 0.3),
        );
      },
      pitch() {
        for (let i = 0; i < 9; i++) {
          const q = i * 0.698;
          a.push(part(ico(0.1 + rnd() * 0.03), C.rock2, [Math.sin(q) * 0.3, 0.03, Math.cos(q) * 0.3], [rnd(), q, 0], [1, 0.8, 1]));
        }
        a.push(
          part(flameG(0.14, 0.22), '#ff9a3a|11', [0, 0.04, 0]),
          part(
            lathe(
              [
                [0, 0.2],
                [0.16, 0.23],
                [0.25, 0.34],
                [0.26, 0.46],
                [0.21, 0.56],
                [0.25, 0.6],
                [0.21, 0.61],
                [0.18, 0.54],
                [0, 0.53],
              ],
              14,
            ),
            C.iron,
          ),
          cy(0.185, 0.185, 0.02, 12, '#15100e|0', 0, 0.53, 0),
        );
        for (const s of [-1, 1])
          a.push(
            rod([s * 0.4, -0.05, -0.18], [s * 0.32, 0.84, 0], 0.055, C.bark, 6),
            rod([s * 0.4, -0.05, 0.18], [s * 0.32, 0.84, 0], 0.055, C.bark, 6),
            rod([s * 0.24, 0.5, 0], [s * 0.3, 0.74, 0], 0.025, C.iron),
          );
        a.push(rod([-0.42, 0.78, 0], [0.42, 0.78, 0], 0.05, C.beam, 6), rod([0.42, 0.78, 0], [0.46, 0.5, 0.3], 0.035, C.pale, 5));
        for (let i = 0; i < 3; i++) a.push(orb(0.03, '#241a16|0', (rnd() - 0.5) * 0.24, 0.555, (rnd() - 0.5) * 0.24, [1, 0.5, 1], 6, 4));
      },
    };
    f[type]();
    const g = foot(M(a)),
      p = g.attributes.position,
      e = (B[type]?.z || 1) / 2 + 0.055;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, Math.max(-e, Math.min(e, p.getX(i))));
      p.setZ(i, Math.max(-e, Math.min(e, p.getZ(i))));
    }
    return g;
  });
} // nothing pokes into the neighbour's tile
const lantern = () => [
  rod([0, 0.2, -0.06], [0, 0.2, 0.04], 0.02, C.iron),
  bx(0.075, 0.1, 0.075, '#ffcf70|11', 0, 0.05, 0.03),
  part(cone(0.07, 0.05, 4), C.iron, [0, 0.17, 0.03], [0, H / 2, 0]),
  bx(0.09, 0.015, 0.09, C.iron, 0, 0.038, 0.03),
];
const lancet = (w, h) => {
  const a = [
    bx(w + 0.07, h, 0.04, C.stone2, 0, -0.03, 0),
    part(cyl((w + 0.07) / 2, (w + 0.07) / 2, 0.04, 10), C.stone2, [0, h - 0.03, 0], [H, 0, 0]),
  ];
  ['#3f7fc0|11', '#c8452f|11', '#e8b83a|11'].forEach((c, i) => a.push(bx(w, h / 3 - 0.012, 0.02, c, 0, (i * h) / 3, 0.018)));
  a.push(part(cyl(w / 2, w / 2, 0.02, 10), '#4f9f70|11', [0, h - 0.01, 0.02], [H, 0, 0]));
  return a;
};
const wellG = (s) => {
  const a = [
    part(
      lathe(
        [
          [0.24, -0.06],
          [0.235, 0.24],
          [0.255, 0.26],
          [0.255, 0.3],
          [0.19, 0.3],
          [0.18, 0.2],
          [0, 0.19],
        ],
        14,
      ),
      C.stoneW,
    ),
    cy(0.18, 0.18, 0.01, 12, '#2f6f7c|0', 0, 0.2, 0),
  ];
  for (const x of [-0.22, 0.22]) a.push(rod([x, 0.2, 0], [x, 0.72, 0], 0.045, C.beam));
  a.push(
    rod([-0.26, 0.56, 0], [0.28, 0.56, 0], 0.05, C.wood, 7),
    rod([0.28, 0.56, 0], [0.28, 0.46, 0.05], 0.02, C.iron),
    rod([0, 0.56, 0.02], [0, 0.36, 0.02], 0.014, C.rope),
    part(cyl(0.05, 0.04, 0.08, 8), C.wood, [0, 0.34, 0.02]),
  );
  const q = { w: 0.42, d: 0.5, rh: 0.17, y: 0.68, ov: 0.05, oz: 0.04, t: 0.05, sag: 0.01, nz: 3, ns: 2 };
  a.push(...turn([part(roofG(q), C.tile), part(ridgeG({ ...q, r: 0.035 }), C.beam)], 0, H));
  if (s !== 1) a.forEach((g) => g.scale(s, s, s));
  return a;
};
const fishG = (l = 0.24, c = '#9fb8c4|9') => [
  part(
    lathe(
      [
        [0, -l * 0.5],
        [l * 0.13, -l * 0.2],
        [l * 0.15, 0.0],
        [l * 0.06, l * 0.3],
        [l * 0.03, l * 0.36],
        [l * 0.16, l * 0.52],
        [0, l * 0.46],
      ],
      6,
      { oval: 0.5 },
    ).rotateX(H),
    c,
    [0, 0, 0],
    [0, 0, 0],
    1,
    0.1,
  ),
];
const netG = (w, h) => {
  const f = free(),
    n = 7,
    m = 5,
    t = 0.008;
  const S = (A, B, o) => {
    const p = [...A, 0, 0],
      q = [...B, 0, 1],
      r = [B[0] + o[0], B[1] + o[1], B[2], 0.1, 1],
      s = [A[0] + o[0], A[1] + o[1], A[2], 0.1, 0];
    f.quad(p, q, r, s);
    f.quad(s, r, q, p);
  };
  const P = (i, j) => [-w / 2 + (w * i) / n, -h / 2 + (h * j) / m, -0.08 * Math.sin((i / n) * 3.14) * Math.sin((j / m) * 3.14)];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      if (i < n && j < m) {
        S(P(i, j), P(i + 1, j + 1), [t, -t]);
        S(P(i + 1, j), P(i, j + 1), [t, t]);
      }
    }
  return f.done();
};
const horseHead = (c, mane) => [
  part(cyl(0.075, 0.13, 0.36, 8), c, [0, 0.14, 0.06], [0.5, 0, 0]),
  part(
    lathe(
      [
        [0.045, 0],
        [0.055, 0.05],
        [0.06, 0.14],
        [0.085, 0.24],
        [0.06, 0.31],
        [0, 0.33],
      ],
      8,
    ),
    c,
    [0, 0.22, 0.4],
    [-1.1, 0, 0],
  ),
  part(cone(0.025, 0.08, 4), c, [-0.05, 0.42, 0.12]),
  part(cone(0.025, 0.08, 4), c, [0.05, 0.42, 0.12]),
  part(box(0.035, 0.36, 0.07), mane, [0, 0.2, 0.0], [0.5, 0, 0]),
  oct(0.018, '#1a1210|0', -0.068, 0.35, 0.2),
  oct(0.018, '#1a1210|0', 0.068, 0.35, 0.2),
];
export const millSails = () =>
  memo('sails', () => {
    const a = [];
    for (let i = 0; i < 4; i++) {
      const f = free(),
        n = 4,
        P = (k, x) => [
          x ? 0.3 : 0.03,
          0.2 + (0.72 * k) / n,
          (x ? 0.05 : 0) - 0.05 * Math.sin((k / n) * 3.14) * (x ? 0.4 : 1),
          x * 0.27,
          (0.72 * k) / n,
        ];
      for (let k = 0; k < n; k++) {
        f.quad(P(k, 0), P(k, 1), P(k + 1, 1), P(k + 1, 0));
        f.quad(P(k + 1, 0), P(k + 1, 1), P(k, 1), P(k, 0));
      }
      const l = [
        part(cyl(0.018, 0.034, 0.97, 6), C.beam, [0, 0.485, 0]),
        part(f.done(), C.linen, [0, 0, 0.012], [0, 0, 0], 1, 0.02),
        bx(0.02, 0.74, 0.02, C.wood, 0.3, 0.19, 0.055),
      ];
      for (let k = 0; k < 6; k++) l.push(part(box(0.3, 0.014, 0.014), C.wood, [0.15, 0.2 + k * 0.144, 0.035], [0, -0.17, 0]));
      l.push(part(box(0.2, 0.09, 0.012), C.red, [0.16, 0.83, 0.045], [0, -0.17, 0]));
      l.forEach((g) => {
        g.rotateZ(i * H);
        a.push(g);
      });
    }
    a.push(
      part(cyl(0.1, 0.1, 0.12, 10), C.iron, [0, 0, 0.02], [H, 0, 0]),
      part(cone(0.07, 0.12, 10), C.gold.replace('|0', '|9'), [0, 0, 0.13], [H, 0, 0]),
    );
    return M(a);
  });
export const gateBars = () =>
  memo('bars', () => {
    const a = [];
    for (let i = 0; i < 5; i++)
      a.push(bx(0.03, 0.82, 0.03, C.iron, -0.18 + i * 0.09, 0.03, 0), part(cone(0.024, 0.07, 4), C.iron, [-0.18 + i * 0.09, 0, 0], [Math.PI, 0, 0]));
    for (const y of [0.2, 0.4, 0.6, 0.8]) a.push(bx(0.44, 0.03, 0.036, C.iron, 0, y, 0));
    return M(a);
  }); // y 0 shut, y .62 raised
export const link = {
  // one arm of a fence or wall, from the middle toward +x, length L
  fence: (L) =>
    memo('af' + L, () => {
      const a = [];
      for (const x of L > 0.6 ? [0.14, 0.28, 0.42, 0.56, 0.68] : [0.13, 0.26, 0.39]) stake(a, x, 0);
      a.push(rod([0, 0.34, 0.055], [L, 0.35, 0.055], 0.045, C.bark, 5), rod([0, 0.16, 0.055], [L, 0.17, 0.055], 0.045, C.bark, 5));
      return M(a);
    }),
  wall: (L, lv) => memo('aw' + L, () => M(wallArm(L))),
  fenceMid: () =>
    memo('mf', () => {
      const a = [];
      postF(a);
      return M(a);
    }),
  wallMid: (lv) => memo('mw', () => M(wallPost())),
  stair: () => building('stair'),
};
export const harpoonArm = () =>
  memo('harm', () => {
    const a = [part(box(0.09, 0.09, 0.86), C.wood, [0, 0, 0.03]), bx(0.05, 0.05, 0.5, C.iron, 0, 0.03, -0.05)];
    for (const s of [-1, 1])
      a.push(
        rod([0, 0.03, 0.32], [s * 0.24, 0.035, 0.3], 0.06, C.pale),
        rod([s * 0.24, 0.035, 0.3], [s * 0.42, 0.035, 0.16], 0.045, C.pale),
        rod([s * 0.42, 0.04, 0.16], [0, 0.08, -0.22], 0.016, C.rope),
      );
    a.push(
      part(cyl(0.02, 0.02, 0.9, 6), C.pale, [0, 0.09, 0.2], [H, 0, 0]),
      part(cone(0.055, 0.2, 4), C.steel, [0, 0.09, 0.74], [H, 0, 0]),
      part(cone(0.03, 0.1, 4), C.steel, [0.05, 0.09, 0.66], [-H, 0, 0.4]),
      part(cone(0.03, 0.1, 4), C.steel, [-0.05, 0.09, 0.66], [-H, 0, -0.4]),
      part(new THREE.TorusGeometry(0.07, 0.014, 4, 8), C.iron, [0.08, 0, -0.3], [0, H, 0]),
      rod([-0.1, -0.02, -0.36], [0.1, -0.02, -0.36], 0.03, C.beam),
    );
    const g = M(a);
    g.scale(1.25, 1.25, 1.15);
    return g;
  });
// ----- crops: the field itself is building(type); what grows on it is crop(type, stage) laid at the same place -----
// stage 0 just picked, 1 sprouts, 2 tall and green, 3 ripe
const blade = (f, x, y, z, h, w, q, bend) => {
  const dx = Math.cos(q) * w,
    dz = Math.sin(q) * w,
    ex = x + Math.sin(q) * bend,
    ez = z - Math.cos(q) * bend,
    u = rnd(),
    A = [x - dx, y, z - dz, u, 0],
    B = [x + dx, y, z + dz, u + w, 0],
    D = [ex, y + h, ez, u, h];
  f.tri(A, B, D);
  f.tri(B, A, D);
};
const hs = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5;
  return s - Math.floor(s);
};
const upN = (g, k = 0.75) => {
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i) * (1 - k),
      y = n.getY(i) * (1 - k) + k,
      z = n.getZ(i) * (1 - k),
      l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
};
export const crop = (type, stage) =>
  memo('crop' + type + stage, () => {
    const a = [];
    if (type === 'wheat') {
      const [h, lo, hi] = [
          [0.07, '#8a6a38', '#c9aa62'],
          [0.2, '#4f7534', '#94b85c'],
          [0.5, '#46652c', '#a3b860'],
          [0.56, '#8f6424', '#efc65a'],
        ][stage],
        f = free(),
        e = free(0),
        m = free();
      for (let r = 0; r < 9; r++) {
        const z0 = -1.28 + r * 0.32,
          X1 = r < 1 ? 0.8 : 1.32;
        if (stage > 1) {
          const n = r < 1 ? 9 : 12,
            P = (k, j) => {
              const q = k * 7 + r * 13,
                w = [0.115, 0.125, 0.045][j],
                t = k / n;
              return [
                -1.34 + (X1 + 1.34) * t,
                0.1 + h * [0, 0.5, 0.8][j] * (0.9 + 0.2 * hs(q)),
                w + (hs(q + 3) - 0.5) * 0.05,
                (X1 + 1.34) * t,
                h * [0, 0.55, 0.9][j],
              ];
            };
          const V = (k, j, s) => {
            const p = P(k, j);
            return [p[0], p[1], z0 + p[2] * s, p[3], p[4]];
          };
          for (let k = 0; k < n; k++) {
            for (let j = 0; j < 2; j++) {
              m.quad(V(k, j, 1), V(k + 1, j, 1), V(k + 1, j + 1, 1), V(k, j + 1, 1));
              m.quad(V(k + 1, j, -1), V(k, j, -1), V(k, j + 1, -1), V(k + 1, j + 1, -1));
            }
            m.quad(V(k, 2, 1), V(k + 1, 2, 1), V(k + 1, 2, -1), V(k, 2, -1));
          }
          for (const k of [0, n]) {
            const A = [V(k, 0, 1), V(k, 1, 1), V(k, 2, 1), V(k, 2, -1), V(k, 1, -1), V(k, 0, -1)];
            for (let i = 1; i < 5; i++) k ? m.tri(A[0], A[i + 1], A[i]) : m.tri(A[0], A[i], A[i + 1]);
          }
        }
        const N = stage === 3 ? 28 : stage === 2 ? 44 : 26;
        for (let k = 0; k < N; k++) {
          const x = -1.32 + ((X1 + 1.32) * (k + rnd())) / N,
            z = z0 + (rnd() - 0.5) * 0.2,
            q = rnd() * 6.28,
            H1 = h * (0.85 + rnd() * 0.35);
          blade(f, x, stage > 1 ? 0.1 + h * 0.4 : 0.11, z, stage > 1 ? H1 - h * 0.4 : H1, stage > 1 ? 0.036 : 0.032, q, 0.07);
          if (stage < 2) blade(f, x + 0.03, 0.11, z, H1 * 0.8, 0.028, q + 2, 0.05);
          if (stage === 3) {
            const b = 0.09,
              w = 0.036,
              X = x + Math.sin(q) * 0.05,
              Z = z - Math.cos(q) * 0.05,
              y = 0.06 + H1,
              T = [X + Math.sin(q) * 0.05, y + b, Z - Math.cos(q) * 0.05, 0.1, 0.2],
              D = [X, y - b * 0.7, Z, 0.1, 0],
              c = [0, 1, 2].map((i) => [X + Math.sin(i * 2.1 + q) * w, y, Z + Math.cos(i * 2.1 + q) * w, i * 0.1, 0.1]);
            for (let i = 0; i < 3; i++) {
              e.tri(c[i], c[(i + 1) % 3], T);
              e.tri(c[(i + 1) % 3], c[i], D);
            }
          }
        }
      }
      a.push(fade(upN(part(f.done(), lo + '|7')), 0.12, lo, 0.12 + h * 0.85, hi));
      if (stage > 1) a.push(fade(upN(part(m.done(), lo + '|2'), 0.2), 0.12, lo, 0.1 + h * 0.85, stage > 2 ? '#e2b04a' : '#819f4c'));
      if (stage === 3) a.push(upN(part(e.done(), '#edc765|0'), 0.4));
    }
    if (type === 'hops')
      POLES.forEach(([x, z]) => {
        if (stage === 0) a.push(...clump(0.08, C.leaf2, x, 0.12, z, { n: 4, d: 0, lf: 0.06 }));
        if (stage === 1)
          a.push(
            ...clump(0.13, '#88ab54|7', x, 0.24, z, { n: 10, d: 1, lf: 0.08 }),
            ...clump(0.08, C.leaf, x + 0.02, 0.44, z, { n: 5, d: 0, lf: 0.07 }),
          );
        if (stage > 1) {
          const c = stage > 2 ? '#7a9a4a|7' : C.leaf;
          for (const [y, r] of [
            [0.3, 0.17],
            [0.62, 0.185],
            [0.96, 0.2],
            [1.36, 0.25],
          ])
            a.push(
              ...clump(r, c, x + (rnd() - 0.5) * 0.06, y, z + (rnd() - 0.5) * 0.06, {
                n: 9,
                d: r > 0.22 ? 1 : 0,
                s: [1, 1.2, 1],
                lf: 0.11,
                mid: [x, 0.8, z],
              }),
            );
          if (x < 1 && stage > 2) a.push(...clump(0.13, c, x + 0.5, 1.4, z, { n: 8, d: 0, s: [2.4, 0.8, 1], lf: 0.09 }));
          if (stage > 2)
            for (let k = 0; k < 9; k++) {
              const q = k * 2.4 + x,
                y = 0.35 + k * 0.13;
              a.push(part(ico(0.06), '#d8ea7a|7', [x + Math.sin(q) * 0.2, y, z + Math.cos(q) * 0.2], [0, q, 0], [1, 1.4, 1]));
            }
        }
      });
    if (type === 'orchard')
      TREES.forEach(([x, z], n) => {
        const s = [0.24, 0.3, 0.36, 0.36][stage],
          c = ['#98a562|7', '#86a55c|7', C.leaf, '#5d8546|7'][stage],
          o = { n: 12, d: 1, mid: [x, 0.8, z], lf: 0.09 };
        a.push(...clump(s, c, x, 1.0 + s * 0.2, z, o));
        if (stage)
          for (let k = 0; k < 3; k++) {
            const q = k * 2.1 + n;
            a.push(...clump(s * 0.72, c, x + Math.sin(q) * s * 0.72, 0.98 + (k % 2) * 0.12, z + Math.cos(q) * s * 0.72, { ...o, n: 9, d: 0 }));
          }
        if (stage === 1 || stage === 3)
          for (let k = 0; k < (stage === 3 ? 13 : 18); k++) {
            const q = k * 2.4 + n,
              e = 0.05 + (k % 5) * 0.2,
              w = Math.sqrt(1 - e * e) * s * 1.32;
            a.push(
              stage === 3
                ? part(ico(0.062), k % 4 ? C.apple : '#e8883a|0', [x + Math.sin(q) * w, 0.92 + e * s * 1.35, z + Math.cos(q) * w])
                : oct(0.05, k % 3 ? '#ffffff|0' : '#f9c3d6|0', x + Math.sin(q) * w, 0.96 + e * s * 1.4, z + Math.cos(q) * w),
            );
          }
      });
    return M(a);
  });
// ----- goods: item() is one of a thing, pile() is a heap of 1-4 sizes, carried() is one on a person -----
const bolt = (c, l = 0.4, r = 0.065) => [lie(r, l, 9, c, 0, 0, 0), lie(r * 0.35, l + 0.03, 5, C.pale, 0, r * 0.65, 0)],
  CL = ['#c23a5a|6', '#3f6fb0|6', '#e6b53c|6', '#5d9a54|6'];
const ITEM = {
  wood: () => [lie(0.075, 0.5, 8, C.bark, 0, 0, 0), lie(0.062, 0.512, 7, C.cut, 0, 0.013, 0)],
  stone: () => [bx(0.23, 0.17, 0.21, rnd() > 0.5 ? C.rock : '#c2c4bc|10', 0, 0, 0, (rnd() - 0.5) * 0.3)],
  wheat: () => [
    part(
      lathe(
        [
          [0.06, 0],
          [0.075, 0.04],
          [0.035, 0.12],
          [0.1, 0.24],
          [0.09, 0.3],
          [0, 0.33],
        ],
        8,
        { fold: 0.1 },
      ),
      '#e8bd4a|2',
      [0, 0, 0],
      [0, rnd(), 0],
      1,
      0.12,
    ),
    part(cyl(0.045, 0.045, 0.03, 7), C.red, [0, 0.13, 0]),
  ],
  flour: () => sack('#f1e8d0', 0.115),
  hops: () => [...sack('#8a9c52', 0.11), oct(0.05, C.lime, 0.0, 0.24, 0), oct(0.04, C.lime, 0.05, 0.21, 0.03)],
  ale: () => barrel(0.115, 0.24, 8),
  wool: () => [
    part(ball(0.12, 7, 5), '#f2ecdc|2', [0, 0.09, 0], [0, rnd() * 3, 0], [1, 0.8, 1]),
    part(new THREE.TorusGeometry(0.105, 0.012, 3, 8), C.rope, [0, 0.09, 0], [0, rnd(), 0], [1, 0.86, 1]),
  ],
  cloth: () => bolt(CL[Math.floor(rnd() * 4)]),
  fish: () => fishG(0.26, rnd() > 0.5 ? '#a9c2cc|9' : '#86a5b5|9').map((g) => g.rotateY(rnd() * 0.5 - 0.25).translate(0, 0.04, 0)),
  apples: () => [
    basket(0.125, 0.12),
    ...[0, 1, 2, 3, 4].map((k) =>
      part(ico(0.056), k === 3 ? '#e8883a|0' : C.apple, k === 4 ? [0, 0.17, 0] : [Math.sin(k * 1.57) * 0.06, 0.135, Math.cos(k * 1.57) * 0.06]),
    ),
  ],
  bread: () => [part(ball(0.09, 7, 5), rnd() > 0.5 ? '#c98439|0' : '#dfa552|0', [0, 0.055, 0], [0, 0, 0], [0.85, 0.7, 1.3])],
  cockles: () => [
    basket(0.125, 0.12),
    ...[0, 1, 2, 3].map((k) =>
      part(ico(0.06), k % 2 ? C.shell : '#e2a088|0', [Math.sin(k * 1.57) * 0.055, 0.13, Math.cos(k * 1.57) * 0.055], [0, k, 0], [1.1, 0.65, 1]),
    ),
  ],
  salt: () => sack('#fbfbf6', 0.11),
  bows: () => bowArc(0.24),
  spears: () => spearUp(0.7),
};
const TALL = {
    stone: 0.17,
    wheat: 0.27,
    flour: 0.18,
    hops: 0.18,
    ale: 0.24,
    apples: 0.16,
    bread: 0.11,
    cockles: 0.16,
    wool: 0.17,
    cloth: 0.11,
    fish: 0.05,
  },
  COUNT = [1, 3, 5, 8];
export const pile = (good, n = 1) => {
  n = Math.max(1, Math.min(4, n | 0));
  return memo('pile' + good + n, () => {
    const a = [],
      c = COUNT[n - 1];
    if (good === 'wood' || good === 'cloth') {
      const w = good === 'wood' ? 0.155 : 0.14;
      let k = 0;
      for (const [m, y] of n < 3
        ? [
            [2, 0],
            [1, 0.13],
          ]
        : n < 4
          ? [
              [3, 0],
              [2, 0.13],
            ]
          : [
              [3, 0],
              [2, 0.13],
              [1, 0.26],
            ])
        for (let i = 0; i < m && k < (n === 4 ? 9 : c); i++, k++)
          put(a, good === 'wood' ? ITEM.wood() : bolt(CL[k % 4]), (i - (m - 1) / 2) * w, y * (good === 'wood' ? 1 : 0.88), (rnd() - 0.5) * 0.03);
    } else if (good === 'salt') {
      const s = 0.4 + n * 0.15;
      a.push(bx(0.5, 0.04, 0.5, C.wood));
      for (const k of [-1, 1]) a.push(bx(0.5, 0.08, 0.03, C.beam, 0, 0, k * 0.25), bx(0.03, 0.08, 0.5, C.beam, k * 0.25, 0, 0));
      a.push(
        part(
          lathe(
            [
              [0.3 * s, 0],
              [0.22 * s, 0.13 * s],
              [0.1 * s, 0.27 * s],
              [0, 0.33 * s],
            ],
            10,
            { fold: 0.1, nf: 3 },
          ),
          C.salt,
          [0, 0.04, 0],
          [0, 0, 0],
          1,
          0.04,
        ),
      );
      if (n > 1) a.push(part(cone(0.1, 0.14, 8), C.salt, [0.13, 0.11, 0.13]));
    } else if (good === 'bows' || good === 'spears') {
      const h = good === 'bows' ? 0.46 : 0.5;
      a.push(bx(0.05, h, 0.05, C.beam, -0.24, 0, 0), bx(0.05, h, 0.05, C.beam, 0.24, 0, 0), bx(0.52, 0.05, 0.05, C.beam, 0, h - 0.05, 0));
      const m = (good === 'bows' ? [1, 2, 3, 4] : [1, 2, 4, 6])[n - 1];
      for (let i = 0; i < m; i++) {
        const x = m === 1 ? 0 : -0.2 + (0.4 * i) / (m - 1);
        const g = ITEM[good]();
        if (good === 'bows') put(a, g, x * 0.85 - 0.07, 0.29, 0.06);
        else put(a, turn(g, -0.14), x, 0, 0.1);
      }
    } else if (good === 'fish') {
      a.push(bx(0.46, 0.1, 0.44, C.wood), bx(0.4, 0.02, 0.38, '#dfe9ea|0', 0, 0.09, 0));
      for (let i = 0; i < Math.min(7, c); i++) put(a, ITEM.fish(), -0.15 + (i % 4) * 0.1, 0.1 + (i > 3 ? 0.05 : 0), (rnd() - 0.5) * 0.08);
    } else {
      if (good === 'bread') a.push(bx(0.52, 0.04, 0.5, C.wood));
      for (let i = 0; i < Math.min(c, good === 'ale' || good === 'apples' ? 7 : 8); i++) {
        const q = i % 4,
          k = i < 4 ? 1 : c === 5 ? 0 : good === 'stone' || good === 'apples' ? 0.95 : 0.62;
        put(
          a,
          ITEM[good](),
          c === 1 || (c === 3 && q === 2) ? 0 : (q % 2 ? 0.125 : -0.125) * k,
          (good === 'bread' ? 0.04 : 0) + (i > 3 ? TALL[good] : 0),
          c === 1 ? 0 : (q > 1 ? -0.125 : 0.125) * k,
          good === 'stone' || good === 'ale' ? 0 : rnd() * 0.5,
        );
      }
    }
    return strip(M(a));
  });
};
// what a person carries, already placed for the body at 0,0,0. arm: rotation.x for person().hand while carrying
export const carried = (good) =>
  memo('carry' + good, () => {
    const a = [];
    let arm = -2.55;
    if (good === 'wood') put(a, ITEM.wood(), 0.15, 0.56, -0.02, 0, 1.35);
    else if (good === 'stone') {
      put(a, [bx(0.25, 0.2, 0.2, '#c2c4bc|10')], 0, 0.3, 0.2);
      arm = -1.15;
    } else if (good === 'apples' || good === 'cockles') {
      put(a, ITEM[good](), 0, 0.29, 0.22, 0, 1.1);
      arm = -1.15;
    } else if (good === 'fish') {
      a.push(basket(0.13, 0.13).translate(0, 0.29, 0.22));
      for (let k = 0; k < 3; k++) put(a, turn(fishG(0.24), -0.9, k * 2.1), 0, 0.42, 0.22);
      arm = -1.15;
    } else if (good === 'bread') {
      a.push(bx(0.34, 0.03, 0.26, C.wood, 0, 0.34, 0.21));
      for (const x of [-0.1, 0, 0.1]) put(a, ITEM.bread(), x, 0.36, 0.21, 0, 0.8);
      arm = -1.15;
    } else if (good === 'cloth') {
      for (let i = 0; i < 3; i++) put(a, turn(bolt(CL[i], 0.38), 0, H), 0, 0.3 + i * 0.1, 0.2);
      arm = -1.15;
    } else if (good === 'wool') {
      put(a, ITEM.wool(), 0.17, 0.54, -0.04, 0, 1.35);
    } else if (good === 'ale')
      put(
        a,
        barrel(0.12, 0.28).map((g) => g.rotateX(H)),
        0.16,
        0.68,
        -0.06,
      );
    else if (good === 'wheat')
      put(
        a,
        ITEM.wheat().map((g) => g.rotateX(-1.2)),
        0.15,
        0.6,
        0.08,
        0,
        1.4,
      );
    else if (good === 'bows') {
      put(
        a,
        bowArc(0.26).map((g) => g.rotateY(H).rotateX(1.35)),
        0.15,
        0.6,
        0,
      );
      put(
        a,
        bowArc(0.26, C.pale).map((g) => g.rotateY(H).rotateX(1.35)),
        0.2,
        0.6,
        0.03,
      );
    } else if (good === 'spears')
      for (const x of [0.12, 0.16, 0.2])
        put(
          a,
          spearUp(0.8).map((g) => g.rotateX(1.25)),
          x,
          0.5,
          -0.42,
        );
    else put(a, sack({ flour: '#f1e8d0', hops: '#8a9c52', salt: '#fbfbf6' }[good] || '#d8b47a', 0.14), 0.18, 0.54, -0.05);
    return { geo: M(a), arm };
  });
// ----- people: body, leg, arm+weapon. Feet at 0, facing +z. A rider also has pts (where the 4 horse legs hang [x,z]), legY and armAt
export const person = (type) =>
  memo('p' + type, () => {
    const o = { s: 1, legs: '#4b3a2c|6', legX: 0.058, boot: '#4a3222|0' };
    const b = [],
      arm = [];
    let bare = null,
      Y = 0;
    const add = (...g) => b.push(...g.map((q) => (Y ? q.translate(0, Y, 0) : q)));
    const tunic = (c, { w = 0.13, hem = 0.15, fold = 0.1, oval = 0.84 } = {}) =>
      add(
        part(
          lathe(
            [
              [w * 1.12, hem, 1],
              [w * 0.98, hem + 0.07, 0.75],
              [w * 0.7, 0.31, 0.15],
              [w * 0.84, 0.41],
              [w * 0.62, 0.468],
              [0.038, 0.5],
            ],
            9,
            { fold, oval },
          ),
          c,
          [0, 0, 0],
          [0, 0.3, 0],
        ),
      );
    const belt = (c, w = 0.13, y = 0.31) =>
      add(
        part(cyl(w * 0.79, w * 0.82, 0.036, 9, true), c, [0, y, 0], [0, 0, 0], [1, 1, 0.86]),
        part(box(0.035, 0.04, 0.02), C.gold, [0, y, w * 0.68]),
      );
    const face = (sk, hair, { y = 0.572, beard = 0, r = 0.09, eyes = 1 } = {}) => {
      add(part(ball(r, 8, 6), sk, [0, y, 0], [0, 0, 0], [0.95, 1.05, 0.97], 0.02), part(cone(0.014, 0.03, 3), sk, [0, y - 0.008, r * 0.98]));
      if (eyes) for (const s of [-1, 1]) add(part(box(0.016, 0.022, 0.012), '#1d1512|0', [s * 0.034, y + 0.012, r * 0.9]));
      if (hair) add(part(new THREE.SphereGeometry(r * 1.12, 8, 4, 0, 6.2832, 0, 1.75), hair, [0, y + 0.004, -0.012], [-0.42, 0, 0]));
      if (beard)
        add(
          part(
            lathe(
              [
                [0, -0.1],
                [0.035, -0.07],
                [0.062, -0.01],
                [0.05, 0.03],
                [0, 0.04],
              ],
              7,
              { oval: 0.7 },
            ),
            beard,
            [0, y - 0.035, 0.045],
            [-0.2, 0, 0],
          ),
        );
    };
    const armR = (c, sk, cuff) => {
      bare = [
        part(cyl(0.036, 0.045, 0.18, 6), c, [0, -0.065, 0]),
        part(ball(0.034, 5, 4), sk, [0, -0.178, 0.008]),
        ...(cuff ? [part(cyl(0.044, 0.047, 0.035, 6), cuff, [0, -0.15, 0])] : []),
      ];
      arm.push(...bare.map((g) => g.clone()));
      add(part(ico(0.05), c, [0.115, 0.445, 0.005], [0, 0, 0], [1, 0.8, 1]));
    };
    const armL = (c, sk, cuff, to = [-0.165, 0.27, 0.045]) => {
      add(rod([-0.108, 0.462, 0.0], to, 0.082, c, 6), part(ball(0.034, 5, 4), sk, [to[0] - 0.008, to[1] - 0.03, to[2] + 0.012]));
      if (cuff) add(part(cyl(0.047, 0.047, 0.03, 6), cuff, [to[0], to[1] + 0.01, to[2]], [0.1, 0, -0.2]));
    };
    const apron = (c) => {
      const f = free();
      const P = (i, j) => {
        const u = i / 4 - 0.5,
          t = j / 3;
        return [
          u * (0.13 + 0.07 * t),
          0.42 - 0.25 * t,
          0.075 + 0.055 * t + Math.cos(u * 2.6) * 0.028 + Math.sin(i * 2.2) * 0.006 * t,
          u * 0.2,
          -0.25 * t,
        ];
      };
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) f.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j));
      add(part(f.done(), c));
    };
    const hat = (pr, c, { y = 0.62, tilt = 0, z = -0.005, n = 9, oval = 1, fold = 0 } = {}) =>
      add(part(lathe(pr, n, { oval, fold }), c, [0, y, z], [tilt, 0, 0]));
    const STRAW = [
        [0.0, -0.005],
        [0.185, -0.02],
        [0.19, -0.008],
        [0.095, 0.012],
        [0.085, 0.075],
        [0.05, 0.095],
        [0, 0.1],
      ],
      HOOD = [
        [0.145, -0.15, 0.6],
        [0.118, -0.09],
        [0.112, 0.0],
        [0.104, 0.055],
        [0.066, 0.105],
        [0.03, 0.14],
        [0, 0.16],
      ],
      CAP = [
        [0.1, -0.012],
        [0.108, 0.0],
        [0.104, 0.03],
        [0.085, 0.07],
        [0.04, 0.095],
        [0, 0.1],
      ],
      IRON = [
        [0.1, -0.03],
        [0.104, -0.01],
        [0.1, 0.035],
        [0.075, 0.075],
        [0.035, 0.1],
        [0, 0.108],
      ];
    const hood = (c, open = 1) => {
      add(part(lathe(HOOD, 10, { fold: 0.08, open: 3 }), c, [0, 0.578, -0.012], [-0.2, 0.314, 0]));
    };
    const shield = (r, c, c2, x = -0.19, y = 0.33, z = 0.08, ry = -0.5) => {
      const q = [
        part(cyl(r, r, 0.022, 14), c, [0, 0, 0], [H, 0, 0]),
        part(new THREE.TorusGeometry(r, 0.012, 4, 14), C.iron, [0, 0, 0.004]),
        part(ball(r * 0.26, 7, 4), C.steel, [0, 0, 0.012], [0, 0, 0], [1, 1, 0.8]),
      ];
      for (const s of [0, 1]) q.push(part(new THREE.CircleGeometry(r * 0.94, 4, s * Math.PI, H), c2, [0, 0, 0.0125]));
      put(b, q, x, y + Y, z, ry);
    };
    const hand0 = [0, -0.178, 0.02],
      haft = (l, c = C.wood, k = 0.18) =>
        part(cyl(0.014, 0.014, l, 5), c, [0, hand0[1] + Math.cos(1) * l * k, hand0[2] + Math.sin(1) * l * k], [1, 0, 0]),
      at = (g, c, d, r = [1, 0, 0], s = 1) => part(g, c, [0, hand0[1] + Math.cos(1) * d, hand0[2] + Math.sin(1) * d], r, s);
    const furs = (c = C.fur, w = 0.15) =>
      add(
        part(
          lathe(
            [
              [w * 1.02, 0.36, 1.4],
              [w * 1.06, 0.41, 1],
              [w * 0.82, 0.47, 0.8],
              [0.05, 0.515],
            ],
            11,
            { fold: 0.13, nf: 4, oval: 0.9 },
          ),
          c,
        ),
      );
    const horns = (c = '#efe3c4|0', y = 0.655, w = 0.085, L = 1) => {
      for (const s of [-1, 1])
        add(
          part(cyl(0.021 * L, 0.029 * L, 0.075 * L, 6), c, [s * (w + 0.03 * L), y, 0], [0, 0, s * -1.15]),
          part(cone(0.021 * L, 0.115 * L, 6), c, [s * (w + 0.076 * L), y + 0.068 * L, 0], [0, 0, s * -0.22]),
        );
    };
    const helm = (c = C.iron, nose = 1) => {
      hat(IRON, c, { y: 0.62, z: 0 });
      add(part(cyl(0.107, 0.107, 0.022, 11), C.gold.replace('|0', '|9'), [0, 0.6, 0]));
      if (nose) add(part(box(0.02, 0.07, 0.016), c, [0, 0.575, 0.095]));
    };
    // raiders: dark fur, red cloth, bone and iron
    if (type === 'rover') {
      o.legs = '#2c2420|6';
      tunic('#b32a1e|6');
      belt('#231a16|0');
      furs(C.fur2);
      add(
        part(
          lathe(
            [
              [0.17, 0.1, 1.2],
              [0.15, 0.24, 0.8],
              [0.12, 0.38],
              [0.07, 0.48],
            ],
            9,
            { fold: 0.12, oval: 0.75 },
          ),
          '#a3241a|6',
          [0, 0, -0.06],
        ),
      );
      face(C.skin, '#7a3a1c|2', { beard: '#8a4420|2' });
      helm();
      horns();
      armR(C.fur, C.skin, '#7a1f16|6');
      armL(C.fur, C.skin);
      shield(0.145, '#a82a1e|1', '#221c1a|1');
      arm.push(haft(0.44), at(box(0.018, 0.15, 0.12), C.steel, 0.24, [1, 0, 0]), at(box(0.024, 0.05, 0.06), C.iron, 0.2));
    }
    if (type === 'thief') {
      o.s = 0.92;
      o.legs = '#241d28|6';
      tunic('#3b2c44|6', { w: 0.112, hem: 0.18 });
      belt('#c23a28|6', 0.115);
      face(C.skin2, 0);
      hood('#271c30|6');
      add(
        part(
          lathe(
            [
              [0.05, -0.07],
              [0.088, -0.035],
              [0.094, 0.0],
              [0.09, 0.018],
            ],
            9,
          ),
          C.red,
          [0, 0.555, 0.006],
        ),
      );
      put(b, sack('#b99a62', 0.13), 0, 0.24, -0.19);
      armR('#3b2c44|6', C.skin2, '#1c1420|0');
      armL('#3b2c44|6', C.skin2);
      arm.push(part(cone(0.02, 0.2, 4), C.steel, [0, -0.16, 0.14], [H, 0, 0], [1, 1, 0.5]), part(box(0.07, 0.016, 0.02), C.gold, [0, -0.17, 0.045]));
    }
    if (type === 'torch') {
      o.legs = '#2c2420|6';
      tunic('#7d1d14|6', { w: 0.12 });
      belt('#231a16|0', 0.12);
      furs('#1f1916|2', 0.14);
      face(C.skin, '#e06a22|2', { beard: '#e06a22|2' });
      for (let i = 0; i < 5; i++) add(part(cone(0.03, 0.12, 5), '#e06a22|2', [0, 0.67 - i * 0.025, -0.02 - i * 0.032], [-0.3 - i * 0.35, 0, 0]));
      add(part(box(0.12, 0.02, 0.012), '#1a1210|0', [0, 0.59, 0.088]));
      armR(C.skin, C.skin, '#231a16|0');
      armL(C.skin, C.skin);
      put(b, barrel(0.075, 0.16, 8), 0, 0.28, -0.17);
      arm.push(
        haft(0.42, C.beam, 0.3),
        at(cyl(0.034, 0.024, 0.09, 7), '#2a1c14|0', 0.3),
        part(flameG(0.062, 0.24), '#ff9a30|11', [0, 0.0, 0.265]),
        part(flameG(0.034, 0.15), '#ffe28a|11', [0, 0.012, 0.29]),
      );
    }
    if (type === 'board') {
      o.s = 1.16;
      o.legs = '#2c2420|6';
      tunic('#5e2119|6', { w: 0.155 });
      belt('#231a16|0', 0.155);
      furs(C.fur, 0.18);
      face(C.skin2, 0, { beard: '#2b1d16|2', y: 0.585 });
      hat(
        [
          [0.105, -0.06],
          [0.112, 0],
          [0.108, 0.05],
          [0.07, 0.09],
          [0, 0.105],
        ],
        C.iron,
        { y: 0.635 },
      );
      for (let i = 0; i < 4; i++) add(part(cone(0.03, 0.11, 4), C.red, [0, 0.755 - i * 0.018, 0.03 - i * 0.05], [-0.2 - i * 0.35, 0, 0]));
      add(
        part(
          lathe(
            [
              [0.17, 0.1, 1.2],
              [0.15, 0.24, 0.8],
              [0.12, 0.38],
              [0.07, 0.48],
            ],
            9,
            { fold: 0.12, oval: 0.75 },
          ),
          '#8c2018|6',
          [0, 0, -0.06],
        ),
      );
      add(part(box(0.13, 0.018, 0.014), '#120d0b|0', [0, 0.6, 0.107]));
      armR(C.iron, C.skin2);
      armL(C.iron, C.skin2);
      const q = [];
      for (let i = 0; i < 4; i++) q.push(bx(0.1, 0.5 + (i % 3 ? 0.05 : 0), 0.035, i % 2 ? C.wood : C.wood2, -0.155 + i * 0.103, -0.27, 0));
      q.push(
        part(box(0.43, 0.04, 0.05), C.iron, [0, 0.15, 0.01]),
        part(box(0.43, 0.04, 0.05), C.iron, [0, -0.15, 0.01]),
        part(ball(0.06, 8, 5), C.steel, [0, 0, 0.03], [0, 0, 0], [1, 1, 0.7]),
      );
      for (const s of [-1, 1]) q.push(part(box(0.05, 0.36, 0.012), C.red, [0, 0, 0.022], [0, 0, s * 0.75]));
      put(b, turn(q, -0.1, 0, 0), -0.05, 0.34, 0.21);
      arm.push(haft(0.36, C.beam), at(ball(0.06, 7, 5), C.iron, 0.22));
      for (let i = 0; i < 5; i++) arm.push(at(cone(0.016, 0.05, 4).translate(0, 0.075, 0), C.steel, 0.22, [i * 1.25, 0, i * 0.9]));
    }
    if (type === 'ram') {
      o.crew = 1;
      o.pts = [
        [-0.26, 0.3],
        [0.26, 0.3],
        [-0.26, -0.25],
        [0.26, -0.25],
      ];
      o.legs = '#2c2420|6';
      o.legX = 0.26;
      add(
        part(cyl(0.115, 0.13, 1.12, 12), C.bark, [0, 0.46, 0.1], [H, 0, 0]),
        part(
          lathe(
            [
              [0.15, 0],
              [0.16, 0.1],
              [0.12, 0.22],
              [0.05, 0.3],
              [0, 0.31],
            ],
            12,
          ),
          C.iron,
          [0, 0.46, 0.62],
          [H, 0, 0],
        ),
      );
      for (const z of [0.5, 0.1, -0.3]) add(part(cyl(0.14, 0.14, 0.05, 12), C.iron, [0, 0.46, z], [H, 0, 0]));
      for (const s of [-1, 1]) add(part(new THREE.TorusGeometry(0.08, 0.024, 5, 8, 4.4), '#efe3c4|0', [s * 0.14, 0.47, 0.72], [0, s * 1.35, 0.6]));
      for (const [n, [x, z]] of o.pts.entries()) {
        const l = [
          part(
            lathe(
              [
                [0.13, 0.15, 1],
                [0.1, 0.25, 0.5],
                [0.1, 0.38],
                [0.05, 0.48],
                [0.03, 0.5],
              ],
              9,
              { fold: 0.1 },
            ),
            n % 2 ? '#b32a1e|6' : '#7d1d14|6',
          ),
          part(
            lathe(
              [
                [0.13, 0.37, 1.2],
                [0.12, 0.43],
                [0.05, 0.5],
              ],
              8,
              { fold: 0.14 },
            ),
            C.fur2,
          ),
          part(ball(0.086, 8, 6), n % 2 ? C.skin : C.skin2, [0, 0.565, 0]),
          part(lathe(IRON, 9), C.iron, [0, 0.605, 0]),
          rod([x > 0 ? -0.09 : 0.09, 0.43, 0.02], [x > 0 ? -0.2 : 0.2, 0.42, 0.05], 0.07, C.fur, 6),
        ];
        if (n < 2) for (const s of [-1, 1]) l.push(part(cone(0.024, 0.13, 5), '#efe3c4|0', [s * 0.115, 0.68, 0], [0, 0, s * -0.45]));
        put(b, l, x, 0, z);
      }
    }
    if (type === 'gannet') {
      o.s = 1.75;
      o.legs = '#1d1a1c|6';
      tunic('#d8cfba|6', { w: 0.16, hem: 0.14 });
      belt('#8c2419|6', 0.165);
      add(
        part(
          lathe(
            [
              [0.23, 0.1, 1.4],
              [0.21, 0.22, 1.1],
              [0.175, 0.36, 0.6],
              [0.17, 0.44],
              [0.07, 0.52],
            ],
            13,
            { fold: 0.12, nf: 6 },
          ),
          '#1e2226|2',
          [0, 0, -0.055],
        ),
      );
      for (let i = 0; i < 9; i++) {
        const q = Math.PI + (i - 4) * 0.33;
        add(
          part(
            cone(0.045, 0.17, 4),
            i % 2 ? '#f0e7cf|0' : '#c9bfa8|0',
            [Math.sin(q) * 0.165, 0.4, -0.04 + Math.cos(q) * 0.14],
            [2.8 * Math.cos(q) * -0.1, 0, 0],
            [1, 1, 0.4],
          ).rotateX(0),
        );
      }
      furs('#f0e7cf|2', 0.165);
      face(C.skin, 0, { y: 0.6, beard: '#f4efe2|2' });
      hat(
        [
          [0.115, -0.07],
          [0.12, 0],
          [0.115, 0.05],
          [0.08, 0.1],
          [0, 0.12],
        ],
        '#f0e7cf|0',
        { y: 0.65, z: -0.01 },
      );
      add(
        part(
          lathe(
            [
              [0.05, 0],
              [0.045, 0.06],
              [0.026, 0.16],
              [0, 0.27],
            ],
            8,
            { oval: 0.8 },
          ),
          '#e8a83a|0',
          [0, 0.665, 0.08],
          [H + 0.28, 0, 0],
        ),
      );
      for (const s of [-1, 1]) add(part(ball(0.024, 6, 4), '#16323a|0', [s * 0.085, 0.675, 0.06]));
      for (let i = 0; i < 5; i++)
        add(
          part(
            cone(0.024, 0.2, 4),
            i % 2 ? C.red : '#f0e7cf|0',
            [(i - 2) * 0.03, 0.8 - Math.abs(i - 2) * 0.02, -0.05],
            [-0.55, 0, (2 - i) * 0.22],
            [1, 1, 0.4],
          ),
        );
      horns('#d8c8a0|0', 0.7, 0.09, 1.15);
      armR('#1e2226|2', C.skin, C.gold.replace('|0', '|9'));
      armL('#1e2226|2', C.skin, C.gold.replace('|0', '|9'));
      arm.push(
        part(cyl(0.019, 0.019, 0.74, 6), C.wood2, [0, 0.0, 0.12], [1, 0, 0]),
        part(new THREE.TorusGeometry(0.13, 0.024, 5, 10, Math.PI), C.steel, [0, 0.14, 0.32], [1 - Math.PI / 2 + H, 0, Math.PI]),
        at(new THREE.TorusGeometry(0.03, 0.01, 4, 8), C.steel, -0.2),
      );
      for (const s of [-1, 1]) arm.push(part(cone(0.036, 0.12, 4), C.steel, [s * 0.13, 0.165, 0.35], [1, 0, 0]));
    }
    if (type === 'sling') {
      tunic('#d8b24a|6');
      face(C.skin2, '#3a2418|2');
      hat(STRAW, C.thatch);
      armR('#d8b24a|6', C.skin2);
      armL('#d8b24a|6', C.skin2);
      arm.push(bx(0.012, 0.2, 0.012, C.rope, 0, -0.38, 0.02));
    }
    // townsfolk. arm = right arm holding the tool of the trade, hand = the same arm empty
    const V = (c, sk, { w = 0.13, hem = 0.15, ap = 0, legs, hair = '#5a3820|2', belt: bl = '#4a3020|0', cuff = 0, beard = 0 } = {}) => {
      tunic(c, { w, hem });
      if (bl) belt(bl, w);
      if (ap) apron(ap);
      face(sk, hair, { beard });
      armR(c, sk, cuff);
      armL(c, sk, cuff);
      if (legs) o.legs = legs;
    };
    if (type === 'farmer') {
      V('#d99a3c|6', C.skin, { cuff: C.linen, legs: '#6a5138|6' });
      hat(STRAW, C.thatch, { y: 0.632, tilt: -0.1 });
      add(part(cyl(0.098, 0.098, 0.02, 10), C.red, [0, 0.652, -0.01]));
      arm.push(haft(0.62), at(box(0.15, 0.025, 0.09), C.steel, 0.42));
    }
    if (type === 'woodcutter') {
      V('#4f8a3c|6', C.skin2, { ap: '#7a4f30|0', beard: '#5a3820|2' });
      hat(
        [
          [0.112, -0.03],
          [0.11, 0.02],
          [0.08, 0.08],
          [0.04, 0.13],
          [0, 0.15],
        ],
        '#a8382a|6',
        { y: 0.61, tilt: -0.25 },
      );
      arm.push(haft(0.48), at(box(0.022, 0.13, 0.15), C.steel, 0.28, [1, 0, 0]));
    }
    if (type === 'stonecutter') {
      V('#8d959c|6', C.skin, { ap: '#5a4636|0', cuff: C.linen });
      hat(CAP, C.linen, { y: 0.615 });
      arm.push(haft(0.46), at(box(0.04, 0.05, 0.32), C.iron, 0.3));
    }
    if (type === 'miller') {
      V('#f3ecda|6', C.skin, { ap: '#d7cba9|6', w: 0.15, hair: '#c9b48a|2' });
      hat(
        [
          [0.09, -0.01],
          [0.095, 0.02],
          [0.13, 0.05],
          [0.11, 0.09],
          [0, 0.1],
        ],
        C.linen,
        { y: 0.63 },
      );
      arm.push(...sack('#f7f2e4', 0.075).map((g) => g.translate(0, -0.34, 0.04)));
    }
    if (type === 'baker') {
      V('#e08a4c|6', C.skin2, { ap: C.linen, w: 0.148, cuff: C.linen });
      hat(
        [
          [0.09, -0.01],
          [0.092, 0.05],
          [0.135, 0.09],
          [0.125, 0.14],
          [0, 0.16],
        ],
        '#ffffff|6',
        { y: 0.625 },
      );
      arm.push(haft(0.66, C.pale), at(box(0.16, 0.16, 0.018), C.pale, 0.52), at(ball(0.05, 6, 4), '#d99a4a|0', 0.52, [1, 0, 0], [1.2, 1, 0.7]));
    }
    if (type === 'brewer') {
      V('#8a4f2c|6', C.skin, { ap: '#e0cda0|6', w: 0.155, beard: '#8a4a22|2', hair: '#8a4a22|2' });
      hat(CAP, '#6a8a3c|6', { y: 0.615 });
      arm.push(part(cyl(0.042, 0.046, 0.1, 8), C.gold, [0, -0.2, 0.07]), part(ball(0.045, 6, 4), C.linen, [0, -0.145, 0.07], [0, 0, 0], [1, 0.6, 1]));
    }
    if (type === 'trader') {
      V('#74469a|6', C.skin, { w: 0.148, hem: 0.09, bl: C.gold, cuff: C.gold, beard: '#3a2418|2', legs: '#3a2a4a|6' });
      hat(
        [
          [0.1, 0],
          [0.145, 0.02],
          [0.14, 0.055],
          [0.08, 0.08],
          [0, 0.085],
        ],
        '#3f2a62|6',
        { y: 0.625 },
      );
      add(
        part(cone(0.028, 0.24, 4), C.linen, [0.08, 0.76, -0.05], [-0.6, 0, -0.4], [1, 1, 0.4]),
        part(new THREE.TorusGeometry(0.066, 0.013, 4, 10), C.gold, [0, 0.45, 0.03], [1.2, 0, 0]),
      );
      arm.push(orb(0.055, C.rope, 0, -0.25, 0.03));
    }
    if (type === 'priest') {
      V('#efe9d8|6', C.skin, { w: 0.15, hem: 0.04, belt: C.rope, legs: '#e0d8c4|6', hair: '#8a6a44|2' });
      for (const s of [-1, 1]) add(part(box(0.035, 0.36, 0.014), C.teal, [s * 0.045, 0.29, 0.115], [-0.17, 0, 0]));
      add(part(cyl(0.07, 0.1, 0.05, 9), C.teal, [0, 0.482, 0]));
      arm.push(
        part(cyl(0.014, 0.014, 0.9, 6), C.wood, [0, 0.03, 0.05]),
        bx(0.026, 0.2, 0.026, C.gold, 0, 0.44, 0.05),
        bx(0.12, 0.026, 0.026, C.gold, 0, 0.54, 0.05),
      );
    }
    if (type === 'fisher') {
      V('#3f8f9a|6', C.skin2, { cuff: C.linen, beard: '#d8d2c4|2', hair: '#d8d2c4|2' });
      hat(
        [
          [0.0, -0.02],
          [0.15, -0.045],
          [0.155, -0.03],
          [0.1, 0.01],
          [0.09, 0.06],
          [0, 0.09],
        ],
        '#eab040|0',
        { y: 0.64, tilt: -0.16 },
      );
      arm.push(
        haft(0.62, C.pale),
        part(new THREE.TorusGeometry(0.085, 0.01, 4, 10), C.pale, [0, 0.07, 0.42], [0.3, 0, 0]),
        part(cone(0.08, 0.13, 7), C.rope, [0, 0.0, 0.42], [Math.PI, 0, 0]),
      );
    }
    if (type === 'smith') {
      V('#b5a98c|6', C.skin2, { ap: '#3b2a20|0', cuff: '#3b2a20|0', beard: '#2b1d16|2', hair: '#2b1d16|2', w: 0.142 });
      add(part(cyl(0.1, 0.1, 0.028, 10), C.red, [0, 0.612, -0.004]));
      arm.push(haft(0.32), at(box(0.075, 0.075, 0.14), C.iron, 0.18));
    }
    if (type === 'shepherd') {
      V('#a9bb74|6', C.skin, { cuff: '#e8e0cc|2' });
      furs('#f0e9d8|2', 0.135);
      hat(STRAW, '#b99a5c|2', { y: 0.632, tilt: -0.12 });
      arm.push(
        part(cyl(0.014, 0.014, 0.86, 6), C.wood, [0, 0.02, 0.05]),
        part(new THREE.TorusGeometry(0.05, 0.013, 4, 8, 4.2), C.wood, [0, 0.48, 0.09], [0, H, 0]),
      );
    }
    if (type === 'weaver') {
      V('#c2566e|6', C.skin, { hem: 0.05, ap: C.linen, w: 0.142, hair: '#a8562a|2', cuff: C.linen });
      add(part(ball(0.05, 7, 5), '#a8562a|2', [0, 0.65, -0.08]));
      arm.push(
        part(cyl(0.05, 0.05, 0.1, 8), '#3f6fb0|6', [0, -0.19, 0.06], [0, 0, H]),
        part(cyl(0.016, 0.016, 0.17, 5), C.pale, [0, -0.19, 0.06], [0, 0, H]),
      );
    }
    if (type === 'groom') {
      V('#a4602e|6', C.skin2, { cuff: C.linen, legs: '#5c6a72|6' });
      hat(CAP, '#2f6f7c|6', { y: 0.615 });
      arm.push(haft(0.66));
      for (const s of [-1, 0, 1]) arm.push(part(cyl(0.008, 0.008, 0.18, 4), C.iron, [s * 0.04, 0.09, 0.43], [1, 0, 0]));
    }
    if (type.startsWith('idle')) {
      const k = (+type.slice(4) || 0) % 4,
        c = ['#c2a36c|6', '#6f9fb4|6', '#cf7f5c|6', '#8f9f58|6'][k];
      V(c, k % 2 ? C.skin2 : C.skin, {
        w: k % 2 ? 0.145 : 0.13,
        hem: k % 2 ? 0.05 : 0.15,
        ap: k === 1 ? C.linen : 0,
        cuff: k === 2 ? C.linen : 0,
        beard: k === 2 ? '#b9732f|2' : 0,
        hair: ['#5a3820|2', '#2b1d16|2', '#b9732f|2', '#c9a052|2'][k],
      });
      if (k === 0) hat(CAP, '#6b4a34|6', { y: 0.615 });
      if (k === 1) hood('#d9c9a4|6');
      if (k === 2) {
        hat(CAP, '#3f7f6a|6', { y: 0.615, tilt: -0.1 });
        add(part(cone(0.02, 0.15, 4), C.red, [0.09, 0.72, -0.03], [-0.5, 0, -0.3], [1, 1, 0.4]));
      }
      if (k === 3) for (const s of [-1, 1]) add(part(cyl(0.022, 0.03, 0.16, 6), '#c9a052|2', [s * 0.085, 0.5, 0.0], [0, 0, s * 0.15]));
    }
    if (type === 'bow') {
      V('#2f8a5e|6', C.skin2, { legs: '#5a4630|6', belt: '#4a3020|0', cuff: '#4a3020|0' });
      hood('#1f6044|6');
      add(
        part(
          lathe(
            [
              [0.15, 0.17, 1],
              [0.13, 0.3, 0.6],
              [0.1, 0.44],
            ],
            9,
            { fold: 0.12, oval: 0.8 },
          ),
          '#1f6044|6',
          [0, 0, -0.045],
        ),
      );
      put(
        b,
        turn(
          [
            part(cyl(0.042, 0.034, 0.24, 8), C.wood),
            ...[0, 1, 2, 3].flatMap((i) => [
              part(cyl(0.006, 0.006, 0.1, 4), C.pale, [Math.sin(i * 1.6) * 0.022, 0.16, Math.cos(i * 1.6) * 0.022]),
              part(cone(0.018, 0.06, 3), i % 2 ? C.red : C.linen, [Math.sin(i * 1.6) * 0.022, 0.2, Math.cos(i * 1.6) * 0.022]),
            ]),
          ],
          0.2,
          0,
          0.42,
        ),
        -0.01,
        0.41,
        -0.155,
      );
      arm.push(...bowArc(0.3, '#9a5f2e|1').map((g) => g.rotateY(-H).rotateX(0.25).translate(0.0, -0.17, 0.05)));
    }
    if (type === 'pike') {
      V('#2596a0|6', C.skin, { belt: '#4a3020|0', cuff: C.iron, legs: '#3a4650|6' });
      add(
        part(
          lathe(
            [
              [0.125, 0.33],
              [0.12, 0.4],
              [0.09, 0.46],
              [0.05, 0.49],
            ],
            9,
            { oval: 0.88 },
          ),
          '#4d5a62|9',
        ),
      );
      helm(C.steel, 0);
      add(part(cone(0.022, 0.12, 5), C.red, [0, 0.75, 0]));
      {
        const q = [];
        const S = new THREE.Shape(
          [
            [-0.13, 0.15],
            [0.13, 0.15],
            [0.13, -0.02],
            [0.08, -0.13],
            [0, -0.2],
            [-0.08, -0.13],
            [-0.13, -0.02],
          ]
            .reverse()
            .map((p) => new THREE.Vector2(...p)),
        );
        q.push(
          part(new THREE.ExtrudeGeometry(S, { depth: 0.025, bevelEnabled: false }), '#2596a0|1'),
          part(box(0.05, 0.33, 0.012), C.linen, [0, -0.02, 0.03]),
          part(box(0.25, 0.05, 0.012), C.linen, [0, 0.04, 0.03]),
          part(ball(0.036, 7, 4), C.gold, [0, 0.04, 0.036], [0, 0, 0], [1, 1, 0.6]),
        );
        put(b, q, -0.175, 0.34, 0.09, -0.35);
      }
      arm.push(
        part(cyl(0.013, 0.015, 1.2, 6), C.wood, [0, 0.06, 0.08], [0.3, 0, 0]),
        part(cone(0.042, 0.19, 4), C.steel, [0, 0.72, 0.284], [0.3, 0, 0], [1, 1, 0.45]),
        part(box(0.1, 0.055, 0.008), C.red, [0.05, 0.56, 0.235], [0.3, 0, 0]),
      );
    }
    if (type === 'knight') {
      o.s = 1.06;
      o.crew = 1;
      o.horse = true;
      o.pts = [
        [-0.1, 0.27],
        [0.1, 0.27],
        [-0.1, -0.27],
        [0.1, -0.27],
      ];
      o.legY = 0.36;
      o.armAt = [0.15, 0.86, 0.0];
      o.legX = 0.1;
      const hc = '#efe8da|0',
        mn = '#b9b0a0|0';
      add(
        part(
          lathe(
            [
              [0, -0.42],
              [0.1, -0.38],
              [0.155, -0.24],
              [0.14, 0],
              [0.155, 0.2],
              [0.12, 0.33],
              [0, 0.4],
            ],
            11,
          ),
          hc,
          [0, 0.5, 0],
          [H, 0, 0],
          [0.95, 1, 1.08],
        ),
      );
      put(b, horseHead(hc, mn), 0, 0.52, 0.24, 0, 1.12);
      add(
        part(
          lathe(
            [
              [0.03, 0],
              [0.05, 0.12],
              [0.035, 0.3],
              [0, 0.38],
            ],
            7,
          ),
          mn,
          [0, 0.55, -0.4],
          [2.75, 0, 0],
        ),
      ); // cloth over the horse, saddle, rider
      add(
        part(
          lathe(
            [
              [0.235, 0.26, 1],
              [0.215, 0.4, 0.6],
              [0.185, 0.56],
              [0.12, 0.655],
              [0.0, 0.67],
            ],
            14,
            { fold: 0.07, nf: 6, oval: 1.75 },
          ),
          C.teal,
        ),
        part(
          lathe(
            [
              [0.243, 0.25, 1],
              [0.238, 0.29, 1],
            ],
            14,
            { fold: 0.07, nf: 6, oval: 1.75 },
          ),
          C.gold,
        ),
      );
      add(part(box(0.2, 0.05, 0.26), '#6b3f24|0', [0, 0.67, -0.02]), part(box(0.18, 0.1, 0.04), '#6b3f24|0', [0, 0.71, -0.15]));
      Y = 0.42;
      add(
        part(
          lathe(
            [
              [0.13, 0.24, 0.8],
              [0.115, 0.3, 0.4],
              [0.095, 0.34],
              [0.12, 0.42],
              [0.09, 0.47],
              [0.045, 0.5],
            ],
            11,
            { fold: 0.1, oval: 0.86 },
          ),
          C.steel,
        ),
        part(box(0.12, 0.16, 0.02), C.teal, [0, 0.36, 0.1]),
      );
      add(
        part(
          lathe(
            [
              [0.085, -0.09],
              [0.098, -0.04],
              [0.1, 0.03],
              [0.08, 0.08],
              [0, 0.105],
            ],
            11,
          ),
          C.steel,
          [0, 0.6, 0],
        ),
        part(box(0.13, 0.02, 0.014), '#14181a|0', [0, 0.6, 0.095]),
        part(cyl(0.103, 0.103, 0.018, 11), C.gold, [0, 0.64, 0]),
      );
      for (let i = 0; i < 4; i++) add(part(cone(0.036, 0.15, 5), C.red, [0, 0.75 - i * 0.03, -0.02 - i * 0.05], [-0.6 - i * 0.4, 0, 0]));
      for (const s of [-1, 1])
        add(
          rod([s * 0.1, 0.24, 0.02], [s * 0.185, 0.08, 0.08], 0.09, C.steel, 7),
          part(box(0.055, 0.05, 0.11), C.iron, [s * 0.19, 0.04, 0.1]),
          part(ball(0.056, 7, 4), C.steel, [s * 0.12, 0.45, 0]),
        );
      armR(C.steel, C.steel);
      armL(C.steel, C.steel, 0, [-0.17, 0.3, 0.09]);
      {
        const q = [];
        const S = new THREE.Shape(
          [
            [-0.12, 0.14],
            [0.12, 0.14],
            [0.12, -0.02],
            [0, -0.18],
            [-0.12, -0.02],
          ]
            .reverse()
            .map((p) => new THREE.Vector2(...p)),
        );
        q.push(
          part(new THREE.ExtrudeGeometry(S, { depth: 0.025, bevelEnabled: false }), C.teal),
          part(ball(0.045, 8, 4), C.gold, [0, 0.02, 0.03], [0, 0, 0], [1, 1, 0.5]),
          part(box(0.24, 0.03, 0.012), C.gold, [0, 0.1, 0.03]),
        );
        put(b, q, -0.2, 0.32 + Y, 0.1, -0.6);
      }
      Y = 0;
      arm.push(
        part(cyl(0.013, 0.022, 1.35, 7), C.linen, [0, 0.05, 0.28], [1.05, 0, 0]),
        part(cone(0.036, 0.16, 5), C.steel, [0, 0.42, 0.93], [1.05, 0, 0]),
        part(cone(0.05, 0.07, 8), C.iron, [0, -0.12, -0.02], [1.05, 0, 0]),
        part(box(0.012, 0.11, 0.2), C.red, [0, 0.3, 0.74], [0.52 - H * 0, 0, 0]),
      );
    }
    o.body = M(b);
    o.arm = arm.length ? M(arm) : null;
    o.hand = bare ? M(bare) : o.arm;
    if (o.horse)
      o.leg = M([
        part(cyl(0.05, 0.032, 0.22, 7), '#e6dece|0', [0, -0.09, 0]),
        part(cyl(0.03, 0.036, 0.13, 7), '#d8cfbc|0', [0, -0.255, 0]),
        part(cyl(0.036, 0.045, 0.05, 7), '#3a2e28|0', [0, -0.34, 0.006]),
      ]);
    else
      o.leg = M([
        part(cyl(0.036, 0.03, 0.16, 6, true), o.legs, [0, -0.06, 0]),
        part(cyl(0.037, 0.04, 0.08, 6, true), o.boot, [0, -0.145, 0]),
        part(ball(0.042, 5, 3), o.boot, [0, -0.172, 0.025], [0, 0, 0], [0.9, 0.65, 1.45]),
      ]);
    return o;
  });
// ----- boats. hull: ribs from bow to stern, planked outside and in -----
const hullG = (L, W, D, { sheer = 0.5, n = 9, floor = 0.35, stern = 0.55 } = {}) => {
  const f = free(),
    g = free(),
    R = (i) => {
      const t = i / n,
        z = (t - 0.5) * L,
        b = Math.pow(Math.sin(Math.min(1, 0.04 + (1 - t) * 1.25) * 1.5708), 0.8) * (t < 0.35 ? stern + ((1 - stern) * t) / 0.35 : 1),
        up = sheer * D * Math.pow(Math.abs(t - 0.45) * 1.9, 2.4);
      return [
        [0, t > 0.8 ? (t - 0.8) * D * 3 : 0, z],
        [W * 0.3 * b, D * 0.22 + up * 0.3 + (t > 0.8 ? (t - 0.8) * D * 2 : 0), z],
        [W * 0.5 * b, D + up, z * 1.04],
      ];
    };
  const uv = (p, j, t) => [...p, j * 0.22, t * L];
  for (let i = 0; i < n; i++) {
    const A = R(i),
      B = R(i + 1);
    for (const s of [1, -1]) {
      const m = (p) => [p[0] * s, p[1], p[2]];
      for (let j = 0; j < 2; j++) {
        const a = uv(m(A[j]), j, i / n),
          b = uv(m(B[j]), j, (i + 1) / n),
          c = uv(m(B[j + 1]), j + 1, (i + 1) / n),
          d = uv(m(A[j + 1]), j + 1, i / n);
        s > 0 ? f.quad(a, d, c, b) : f.quad(a, b, c, d);
        const k = (q) => [q[0] * 0.93, q[1] + (j ? 0 : 0.02), q[2] * 0.985, q[3], q[4]];
        s > 0 ? f.quad(k(b), k(c), k(d), k(a)) : f.quad(k(d), k(c), k(b), k(a));
      }
    }
    const w = (p) => [p[1][0] + (p[2][0] - p[1][0]) * floor, p[1][1] + (p[2][1] - p[1][1]) * floor, p[2][2] * 0.97],
      a = w(A),
      b = w(B);
    g.quad(
      [-b[0], b[1], b[2], -b[0], ((i + 1) / n) * L],
      [b[0], b[1], b[2], b[0], ((i + 1) / n) * L],
      [a[0], a[1], a[2], a[0], (i / n) * L],
      [-a[0], a[1], a[2], -a[0], (i / n) * L],
    );
  }
  const A = R(0);
  f.tri([...A[0], 0, 0], [-A[2][0], A[2][1], A[2][2], -0.2, D], [A[2][0], A[2][1], A[2][2], 0.2, D]);
  const rim = [];
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      const p = R(i)[2],
        q = R(i + 1)[2];
      rim.push(rod([s * p[0], p[1], p[2]], [s * q[0], q[1], q[2]], L > 4 ? 0.08 : 0.055, L > 4 ? C.gold.replace('|0', '|1') : C.pale, 5));
    }
  return [f.done(), g.done(), R, rim];
};
const sailG = (w, h, belly = 0.18, taper = 0.86) =>
  [0, 1].map((k) => {
    const f = free(),
      n = 6,
      m = 4,
      P = (i, j) => {
        const u = i / n - 0.5,
          v = j / m,
          ww = w * (taper + (1 - taper) * (1 - v));
        return [u * ww, h * v, Math.cos(u * 3) * Math.sin((v * 0.85 + 0.12) * 3.14) * belly, u * w, h * v];
      };
    for (let i = k; i < n; i += 2)
      for (let j = 0; j < m; j++) {
        f.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1));
        f.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j));
      }
    return f.done();
  });
const roundShield = (c, c2, r = 0.1) => [
  part(cyl(r, r, 0.02, 12), c, [0, 0, 0], [H, 0, 0]),
  part(new THREE.CircleGeometry(r * 0.92, 4, 0, H), c2, [0, 0, 0.012]),
  part(new THREE.CircleGeometry(r * 0.92, 4, Math.PI, H), c2, [0, 0, 0.012]),
  part(ball(r * 0.28, 6, 4), C.steel, [0, 0, 0.012]),
];
export const boat = () =>
  memo('boat', () => {
    const a = [],
      [h, d, RR, rim] = hullG(2.5, 0.85, 0.36, { sheer: 1.1 });
    put(a, rim, 0, -0.02, 0);
    a.push(part(h, '#5f3d26|1', [0, -0.02, 0]), part(d, C.wood, [0, -0.02, 0]));
    for (const z of [-0.6, -0.1, 0.42]) a.push(bx(0.7, 0.035, 0.13, C.pale, 0, 0.27, z));
    a.push(part(cyl(0.028, 0.04, 1.75, 7), C.beam, [0, 0.95, 0.1]), rod([-0.62, 1.68, 0.12], [0.62, 1.68, 0.12], 0.045, C.beam, 6));
    const [s1, s2] = sailG(1.16, 0.98, 0.2);
    a.push(part(s1, C.red, [0, 0.68, 0.14]), part(s2, '#241c1c|6', [0, 0.68, 0.14]));
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        put(
          a,
          roundShield(i % 2 ? C.red.replace('|6', '|1') : '#e6d9b8|1', '#241c1c|1'),
          s * (RR(2 + i * 1.4)[2][0] + 0.03),
          RR(2 + i * 1.4)[2][1] - 0.09,
          RR(2 + i * 1.4)[2][2],
          s * H,
        );
    put(a, horns2(), 0, 0.62, 1.26);
    a.push(rod([0, 0.34, 1.18], [0, 0.86, 1.34], 0.09, '#5f3d26|1', 6));
    return M(a);
  });
const horns2 = () => [
  part(
    lathe(
      [
        [0.0, -0.12],
        [0.05, -0.08],
        [0.075, 0.02],
        [0.06, 0.1],
        [0, 0.13],
      ],
      7,
    ),
    '#7d5a3a|1',
    [0, 0.24, 0.06],
    [1.1, 0, 0],
  ),
  part(cone(0.022, 0.14, 5), '#efe3c4|0', [-0.06, 0.38, 0.02], [0, 0, 0.4]),
  part(cone(0.022, 0.14, 5), '#efe3c4|0', [0.06, 0.38, 0.02], [0, 0, -0.4]),
];
export const ship = () =>
  memo('ship', () => {
    const a = [],
      [h, d, RR, rim] = hullG(4.6, 1.6, 0.8, { sheer: 0.75, n: 12, floor: 0.62, stern: 0.75 });
    put(a, rim, 0, -0.3, 0);
    for (let i = 2; i < 12; i++)
      for (const s of [-1, 1]) {
        const p = RR(i)[2];
        a.push(bx(0.05, 0.17, 0.05, C.beam, s * p[0] * 0.97, p[1] - 0.3, p[2]));
        if (i < 11) {
          const q = RR(i + 1)[2];
          a.push(rod([s * p[0] * 0.97, p[1] - 0.14, p[2]], [s * q[0] * 0.97, q[1] - 0.14, q[2]], 0.035, C.pale));
        }
      }
    a.push(part(h, '#7a4c2c|1', [0, -0.3, 0]), part(d, C.pale, [0, -0.3, 0])); // cabin at the stern, gold trim
    a.push(bx(1.05, 0.5, 0.86, '#8a4a34|1', 0, 0.32, -1.72), bx(1.16, 0.06, 0.98, C.beam, 0, 0.82, -1.72));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) a.push(bx(0.035, 0.2, 0.035, C.gold, s * 0.53, 0.86, -2.1 + i * 0.26));
      a.push(bx(0.04, 0.035, 0.9, C.gold, s * 0.53, 1.05, -1.72));
      win(a, s * 0.53, 0.5, -1.72, { glow: 1, w: 0.2, h: 0.18 }, s * H);
      win(a, s * 0.26, 0.5, -1.285, { glow: 1, w: 0.18, h: 0.18 });
    }
    a.push(bx(1.06, 0.035, 0.035, C.gold, 0, 1.05, -2.14));
    put(a, lantern(), 0, 1.05, -2.12, Math.PI);
    a.push(
      part(cyl(0.05, 0.075, 3.3, 9), C.beam, [0, 1.95, 0.25]),
      rod([-1.15, 3.2, 0.29], [1.15, 3.2, 0.29], 0.07, C.beam, 7),
      part(cyl(0.15, 0.11, 0.18, 9), C.wood, [0, 3.42, 0.25]),
    );
    const [s1, s2] = sailG(2.15, 1.95, 0.42);
    a.push(
      part(s1, C.linen, [0, 1.22, 0.32]),
      part(s2, '#2a8fa8|6', [0, 1.22, 0.32]),
      part(cyl(0.3, 0.3, 0.02, 14), C.gold.replace('|0', '|6'), [0, 2.25, 0.75], [H, 0, 0]),
    );
    for (const s of [-1, 1]) for (const z of [-0.7, 0.2, 1.1]) a.push(rod([s * 0.7, 0.6, z], [0, 3.3, 0.25], 0.016, C.rope));
    a.push(rod([0, 0.72, 2.25], [0, 3.35, 0.25], 0.016, C.rope), rod([0, 0.65, 2.1], [0, 1.25, 2.95], 0.07, C.beam, 7));
    put(a, pennon(0.75, 0.24, C.red, C.gold.replace('|0', '|6')), 0, 3.62, 0.25, -0.4); // cargo
    put(a, barrel(0.15, 0.32), -0.32, 0.3, 0.95);
    put(a, barrel(0.15, 0.32), 0.05, 0.3, 1.1);
    put(a, sack('#d8b47a', 0.17), 0.38, 0.3, 0.9);
    put(a, [bx(0.34, 0.26, 0.34, C.wood)], -0.3, 0.3, -0.6, 0.2);
    put(a, [bx(0.3, 0.22, 0.3, C.pale)], 0.3, 0.3, -0.65, -0.3);
    put(a, bolt(CL[0], 0.4, 0.08), 0.3, 0.52, -0.65);
    return M(a);
  });
export const raft = () =>
  memo('raft', () => {
    const a = [];
    for (let i = 0; i < 7; i++) {
      const l = 1.5 + rnd() * 0.2;
      a.push(lie(0.105, l, 9, C.bark, -0.6 + i * 0.2, -0.045, 0), lie(0.088, l + 0.012, 8, C.cut, -0.6 + i * 0.2, -0.03, 0));
    }
    for (const z of [-0.45, 0.45]) a.push(rod([-0.72, 0.17, z], [0.72, 0.17, z], 0.07, C.bark, 6));
    for (let i = 0; i < 7; i++)
      for (const z of [-0.45, 0.45]) a.push(part(new THREE.TorusGeometry(0.05, 0.016, 3, 6), C.rope, [-0.6 + i * 0.2, 0.165, z], [0, H, 0]));
    a.push(part(cyl(0.026, 0.036, 1.5, 7), C.beam, [0, 0.85, -0.1]), rod([-0.48, 1.45, -0.08], [0.48, 1.45, -0.08], 0.035, C.beam, 6));
    const [s1, s2] = sailG(0.9, 0.7, 0.14);
    a.push(part(s1, C.red, [0, 0.74, -0.06]), part(s2, '#241c1c|6', [0, 0.74, -0.06]));
    put(a, roundShield('#e6d9b8|1', C.red.replace('|6', '|1'), 0.12), 0.5, 0.3, 0.74, 0);
    put(a, roundShield(C.red.replace('|6', '|1'), '#241c1c|1', 0.12), -0.5, 0.3, 0.74, 0);
    return M(a);
  });
export const flag = () =>
  memo('flag', () => {
    const a = [
      part(cyl(0.03, 0.045, 2.25, 8), C.beam, [0, 1.12, 0]),
      part(ball(0.07, 7, 5), '#efe3c4|0', [0, 2.28, 0]),
      part(cone(0.03, 0.16, 5), '#efe3c4|0', [-0.1, 2.36, 0], [0, 0, 0.7]),
      part(cone(0.03, 0.16, 5), '#efe3c4|0', [0.1, 2.36, 0], [0, 0, -0.7]),
    ];
    put(a, pennon(1.0, 0.62, C.red, '#241c1c|6'), 0.03, 1.86, 0);
    for (const s of [-1, 1]) a.push(part(cyl(0.1, 0.1, 0.012, 8), '#efe3c4|6', [0.4, 1.87, s * 0.06], [H, 0, 0]));
    for (let i = 0; i < 5; i++)
      a.push(part(ico(0.1, 1), C.rock2, [Math.sin(i * 1.26) * 0.13, 0.02, Math.cos(i * 1.26) * 0.13], [i, i, 0], [1, 0.7, 1]));
    return M(a);
  });
// ----- plants and stones -----
export const tree = (k) =>
  memo('tree' + k, () => {
    k = (((k | 0) % 4) + 4) % 4;
    const a = []; // 0 fir, 1 lime tree, 2 birch, 3 oak
    if (k === 0) {
      a.push(part(cyl(0.05, 0.1, 0.6, 7), C.bark, [0, 0.24, 0]));
      const T = 6;
      for (let i = 0; i < T; i++) {
        const f = free(),
          n = 11,
          t = i / (T - 1),
          y = 0.36 + i * 0.235,
          r = 0.5 * (1 - t * 0.78) * (0.94 + rnd() * 0.12),
          h = 0.42 - 0.1 * t,
          o = rnd() * 6;
        for (let j = 0; j < n; j++) {
          const p = (j, m) => {
            const q = o + (j / n) * 6.2832,
              R = r * m * (1 + 0.12 * Math.sin(j * 2.3 + i));
            return [Math.sin(q) * R, 0, Math.cos(q) * R];
          };
          const A = p(j, 0.8),
            B = p(j + 0.5, 1.12),
            D = p(j + 1, 0.8),
            ua = (j / n) * r * 6,
            ub = ((j + 1) / n) * r * 6,
            V = (q, y, u, v) => [q[0], y, q[2], u, v],
            top = [0, y + h, 0, (ua + ub) / 2, h + r],
            m1 = p(j, 0.42),
            m2 = p(j + 1, 0.42);
          f.quad(V(A, y + 0.05, ua, 0.0), V(D, y + 0.05, ub, 0), V(m2, y + h * 0.5, ub, 0.3), V(m1, y + h * 0.5, ua, 0.3));
          f.tri(V(A, y + 0.05, ua, 0), V(B, y - 0.07, (ua + ub) / 2, -0.14), V(D, y + 0.05, ub, 0));
          f.tri(V(m1, y + h * 0.5, ua, 0.3), V(m2, y + h * 0.5, ub, 0.3), top);
          f.tri(V(D, y + 0.05, ub, 0), V(B, y - 0.07, (ua + ub) / 2, -0.14), V([0, 0, 0], y + 0.08, ua, 0.3));
          f.tri(V(B, y - 0.07, (ua + ub) / 2, -0.14), V(A, y + 0.05, ua, 0), V([0, 0, 0], y + 0.08, ub, 0.3));
        }
        const g = part(f.done(), i % 2 ? '#416f47|7' : '#386142|7', [0, 0, 0], [0, 0, 0], 1, 0.08),
          P = g.attributes.position,
          K = g.attributes.color,
          N = g.attributes.normal;
        for (let v = 0; v < P.count; v++) {
          const x = P.getX(v),
            z = P.getZ(v),
            e = Math.min(1, Math.hypot(x, z) / r),
            s = (0.5 + 0.62 * e) * (0.82 + 0.25 * t);
          K.setXYZ(v, K.getX(v) * s * (1 + 0.12 * e), K.getY(v) * s, K.getZ(v) * s * (1 - 0.12 * e));
          const l = Math.hypot(x, z) || 1,
            nx = N.getX(v) * 0.5 + (x / l) * 0.45,
            ny = N.getY(v) * 0.5 + 0.35,
            nz = N.getZ(v) * 0.5 + (z / l) * 0.45,
            m = Math.hypot(nx, ny, nz) || 1;
          N.setXYZ(v, nx / m, ny / m, nz / m);
        }
        a.push(g);
      }
    } else {
      const q = {
        1: {
          c: ['#5f8a45|7', '#6d964e|7'],
          b: [
            [0, 1.0, 0, 0.4],
            [0.27, 0.86, 0.1, 0.27],
            [-0.24, 0.84, 0.14, 0.28],
            [0.02, 0.84, -0.27, 0.27],
            [0.05, 1.3, 0.03, 0.27],
          ],
          tr: C.bark,
          w: 0.075,
          h: 0.8,
        },
        2: {
          c: ['#829c56|7', '#93a85c|7'],
          b: [
            [0, 1.0, 0, 0.27],
            [0.17, 0.8, 0.08, 0.2],
            [-0.16, 0.88, 0.06, 0.2],
            [0.04, 1.34, 0, 0.22],
            [-0.02, 1.6, 0.02, 0.13],
          ],
          tr: '#e9e4d6|12',
          w: 0.045,
          h: 1.2,
        },
        3: {
          c: ['#4c7340|7', '#587f45|7'],
          b: [
            [0, 1.02, 0.02, 0.44],
            [0.38, 0.92, 0.2, 0.32],
            [-0.36, 0.94, 0.2, 0.33],
            [0.04, 0.9, -0.36, 0.33],
            [-0.08, 1.34, 0.04, 0.32],
          ],
          tr: '#5f4632|12',
          w: 0.11,
          h: 0.85,
        },
      }[k];
      a.push(
        part(
          lathe(
            [
              [q.w * 2, -0.05, 1],
              [q.w * 1.25, 0.1, 0.5],
              [q.w, 0.3],
              [q.w * 0.75, q.h],
            ],
            8,
            { fold: 0.18, nf: 4 },
          ),
          q.tr,
        ),
      );
      q.b.forEach(([x, y, z, r], i) => {
        if (i && i < 5 && k !== 2) a.push(rod([0, 0.4 + i * 0.03, 0], [x * 0.8, y - 0.05, z * 0.8], q.w * 0.8, q.tr, 5));
        a.push(
          ...clump(r, q.c[i % 2], x, y, z, {
            n: i ? 9 : 7,
            d: r < 0.21 ? 0 : 1,
            s: [1, k === 2 ? 1.05 : 0.84, 1],
            lf: k === 2 ? 0.1 : 0.13,
            mid: [0, k === 3 ? 0.8 : 0.85, 0],
            low: 0.5,
          }),
        );
      });
      if (k === 2)
        for (let i = 0; i < 5; i++)
          a.push(part(box(0.05, 0.022, 0.02), '#2f2a26|0', [Math.sin(i * 2) * 0.035, 0.12 + i * 0.13, Math.cos(i * 2) * 0.042], [0, i * 2, 0]));
    }
    return M(a);
  });
export const bush = (v) =>
  memo('bush' + v, () => {
    v = (((v | 0) % 3) + 3) % 3;
    const c = ['#5a8245|7', '#4c7343|7', '#788f4e|7'][v],
      a = [];
    for (const [x, y, z, r] of [
      [0, 0.16, 0, 0.2],
      [0.17, 0.12, 0.06, 0.14],
      [-0.15, 0.12, 0.09, 0.15],
      [0.02, 0.11, -0.16, 0.14],
    ])
      a.push(...clump(r, c, x, y, z, { n: 9, lf: 0.09, mid: [0, 0, 0], d: r > 0.18 ? 1 : 0 }));
    if (v)
      for (let i = 0; i < 9; i++) {
        const q = i * 2.4,
          w = 0.1 + (i % 3) * 0.07;
        a.push(oct(0.028, v === 1 ? C.apple : blossoms[3], Math.sin(q) * w, 0.33 - w * 0.7, Math.cos(q) * w));
      }
    return M(a);
  });
export const bloom = (v) =>
  memo('bloom' + v, () => {
    v = (((v | 0) % 5) + 5) % 5;
    const a = [],
      f = free();
    for (let i = 0; i < 5; i++) {
      const x = (rnd() - 0.5) * 0.26,
        z = (rnd() - 0.5) * 0.26,
        h = 0.1 + rnd() * 0.09;
      blade(f, x, 0, z, h, 0.012, rnd() * 6, 0.01);
      blade(f, x, 0, z, h * 0.6, 0.02, rnd() * 6, 0.05);
      a.push(
        part(
          lathe(
            [
              [0.0, 0],
              [0.03, 0.006],
              [0.036, 0.022],
              [0, 0.014],
            ],
            5,
          ),
          blossoms[v],
          [x, h - 0.01, z],
          [(rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 0.6],
        ),
        part(ball(0.01, 4, 3), v === 1 ? '#a8602a|0' : '#ffd45c|0', [x, h + 0.012, z]),
      );
    }
    a.push(upN(part(f.done(), '#6c9a40|7')));
    return M(a);
  });
export const tuft = () =>
  memo('tuft', () => {
    const f = free();
    for (let i = 0; i < 8; i++) blade(f, (rnd() - 0.5) * 0.16, 0, (rnd() - 0.5) * 0.16, 0.15 + rnd() * 0.13, 0.018, rnd() * 6.28, 0.07);
    return fade(upN(part(f.done(), '#7fa84e|0'), 0.85), 0, '#5f8a3c', 0.24, '#bdd06e');
  });
export const stump = () =>
  memo('stump', () => {
    const a = [
      part(
        lathe(
          [
            [0.19, -0.05, 1.4],
            [0.13, 0.05, 0.6],
            [0.11, 0.15],
          ],
          9,
          { fold: 0.2, nf: 4 },
        ),
        C.bark,
      ),
      cy(0.108, 0.11, 0.014, 9, C.cut, 0, 0.145, 0),
    ];
    for (let i = 0; i < 4; i++) a.push(part(box(0.09, 0.02, 0.05), C.pale, [Math.sin(i * 2.2) * 0.24, 0.02, Math.cos(i * 2.2) * 0.24], [0, i, 0]));
    return M(a);
  });
const crag = (r, c, x, y, z, s, ry = 0) => {
  const g = ico(r, 1),
    p = g.attributes.position,
    k = rnd() * 9;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) / r,
      Y = p.getY(i) / r,
      Z = p.getZ(i) / r,
      q = Math.round(Math.sin(X * 3.1 + k) * 1.6 + Math.cos(Z * 2.7 + k * 2) * 1.6 + Y) * 0.075,
      m = 1 + q;
    p.setXYZ(i, X * r * m, Y * r * m * (Y > 0.75 ? 0.86 : 1), Z * r * m);
  }
  return part(g, c, [x, y, z], [0, ry, 0], s, 0.08);
};
export const rock = (k) =>
  memo('rock' + k, () => {
    const a = [
      crag(0.5, '#878d8a|10', 0, 0.12, 0, [1.05, 0.95, 0.92], k * 2),
      crag(0.27, C.rock, 0.38, 0.04, 0.25, 1, k),
      crag(0.18, '#878d8a|10', -0.36, 0.02, 0.3, 1, k + 3),
    ];
    a.push(...clump(0.13, '#6b8f45|7', -0.18, 0.0, 0.44, { n: 6, d: 0, lf: 0.06 }));
    return M(a);
  });
export const shells = () =>
  memo('shells', () => {
    const a = [];
    for (let i = 0; i < 13; i++) {
      const f = free(),
        n = 6,
        r = 0.075 + rnd() * 0.05,
        P = (j) => {
          const q = -1.25 + (2.5 * j) / n;
          return [Math.sin(q) * r, 0.012 + (j % 2) * 0.012, Math.cos(q) * r];
        };
      for (let j = 0; j < n; j++) {
        f.tri([0, 0.006, -r * 0.25], P(j), [
          Math.sin(-1.25 + (2.5 * (j + 0.5)) / n) * r * 0.55,
          0.045,
          Math.cos(-1.25 + (2.5 * (j + 0.5)) / n) * r * 0.5,
        ]);
        f.tri(P(j), P(j + 1), [Math.sin(-1.25 + (2.5 * (j + 0.5)) / n) * r * 0.55, 0.045, Math.cos(-1.25 + (2.5 * (j + 0.5)) / n) * r * 0.5]);
        f.tri(
          [0, 0.006, -r * 0.25],
          [Math.sin(-1.25 + (2.5 * (j + 0.5)) / n) * r * 0.55, 0.045, Math.cos(-1.25 + (2.5 * (j + 0.5)) / n) * r * 0.5],
          P(j + 1),
        );
      }
      a.push(
        part(
          f.done(),
          [C.shell, '#e2a088|0', '#fff1e6|0', '#8a8fb0|0'][i % 4],
          [(rnd() - 0.5) * 0.82, 0.0, (rnd() - 0.5) * 0.82],
          [(rnd() - 0.5) * 0.3, rnd() * 6, 0],
        ),
      );
    }
    return M(a);
  });
export const crust = () =>
  memo('crust', () => {
    const a = [];
    for (let i = 0; i < 8; i++) {
      const s = 0.09 + rnd() * 0.13;
      a.push(
        part(
          lathe(
            [
              [s * 1.2, 0, 1],
              [s, 0.018, 1],
              [0, 0.026],
            ],
            9,
            { fold: 0.1, nf: 4 },
          ),
          i % 2 ? C.salt : '#dcebed|0',
          [(rnd() - 0.5) * 0.66, 0, (rnd() - 0.5) * 0.66],
          [0, rnd() * 3, 0],
          1,
          0.03,
        ),
      );
    }
    for (let i = 0; i < 5; i++) a.push(part(ico(0.05), '#ffffff|0', [(rnd() - 0.5) * 0.6, 0.02, (rnd() - 0.5) * 0.6], [0, i, 0], [1.2, 0.6, 1]));
    return M(a);
  });
export const sheep = () =>
  memo('sheep', () => {
    const a = [],
      w = '#f4efe2|2';
    for (const [x, y, z, r] of [
      [0, 0.24, 0, 0.135],
      [0, 0.25, 0.11, 0.11],
      [0, 0.25, -0.11, 0.115],
      [0.06, 0.29, 0.02, 0.09],
      [-0.06, 0.29, -0.03, 0.09],
    ])
      a.push(part(ico(r, 1), w, [x, y, z], [x * 9, z * 9, 0], [1, 0.92, 1.05], 0.03));
    a.push(
      part(
        lathe(
          [
            [0.0, -0.02],
            [0.036, 0.0],
            [0.05, 0.07],
            [0.045, 0.12],
            [0, 0.15],
          ],
          7,
        ),
        '#3a302b|0',
        [0, 0.2, 0.29],
        [-0.75, 0, 0],
      ),
      part(ico(0.055, 1), w, [0, 0.335, 0.2]),
    );
    for (const s of [-1, 1]) {
      a.push(part(cone(0.018, 0.07, 4), '#3a302b|0', [s * 0.06, 0.3, 0.23], [0, 0, s * -1.9]));
      for (const z of [0.09, -0.11]) a.push(cy(0.019, 0.016, 0.16, 5, '#3a302b|0', s * 0.06, 0, z));
    }
    a.push(part(ball(0.035, 5, 4), w, [0, 0.25, -0.23]));
    return M(a);
  }); // feet at 0, looks toward +z, about .55 long
export const flame = () =>
  memo('flame', () => {
    const a = [];
    for (const [i, [x, z, r, h, c]] of [
      [0, 0, 0.17, 0.62, '#ff7a22'],
      [0.12, 0.05, 0.1, 0.36, '#ff9a30'],
      [-0.1, 0.08, 0.1, 0.4, '#ff8a28'],
      [0.02, -0.11, 0.1, 0.34, '#ff9a30'],
      [0, 0.03, 0.1, 0.42, '#ffd25a'],
    ].entries()) {
      const g = part(flameG(r, h), c + '|11', [x, 0, z], [0, rnd() * 3, 0], 1, 0.02);
      fade(g, h * 0.15, '#ffc23a', h * 0.85, i ? '#ff7a1c' : '#ff4a10');
      a.push(g);
    }
    return M(a);
  }); // glows by itself with paint(); scale y to flicker
export const lampPost = () =>
  memo('lamp', () => {
    const a = [
      rod([0, -0.05, 0], [0, 0.92, 0], 0.06, C.beam, 7),
      rod([-0.02, 0.88, 0], [0.22, 0.88, 0], 0.035, C.iron),
      cy(0.08, 0.1, 0.08, 8, C.stoneW, 0, -0.03, 0),
    ];
    put(a, lantern(), 0.18, 0.66, -0.03);
    return M(a);
  });
export const lighthouse = () =>
  memo('light', () => {
    const a = [
      part(
        lathe(
          [
            [0.88, -0.05],
            [0.86, 0.1],
            [0.8, 0.14],
            [0.78, 0.26],
            [0.7, 0.3],
            [0.68, 0.42],
            [0.45, 0.46],
          ],
          22,
        ),
        C.stoneW,
      ),
    ];
    const L = 5,
      R = (y) => 0.5 - 0.225 * Math.pow((y - 0.4) / 2.6, 0.75);
    for (let i = 0; i < L; i++) {
      const y = 0.4 + i * 0.52,
        p = [];
      for (let k = 0; k < 4; k++) p.push([R(y + (k * 0.52) / 3), y + (k * 0.52) / 3]);
      a.push(part(lathe(p, 22), i % 2 ? '#1f8f94|3' : '#f6f1e4|3', [0, 0, 0], [0, 0, 0], 1, 0.02));
      if (i) a.push(part(new THREE.TorusGeometry(R(y) + 0.004, 0.014, 4, 20), C.stoneW, [0, y, 0], [H, 0, 0]));
    }
    a.push(
      part(
        lathe(
          [
            [0.27, 2.96],
            [0.3, 3.08],
            [0.44, 3.24],
            [0.46, 3.34],
            [0.0, 3.35],
          ],
          22,
        ),
        C.stoneW,
      ),
      part(new THREE.TorusGeometry(0.43, 0.014, 5, 22), C.iron, [0, 3.56, 0], [H, 0, 0]),
      part(new THREE.TorusGeometry(0.43, 0.009, 4, 22), C.iron, [0, 3.46, 0], [H, 0, 0]),
      part(cyl(0.23, 0.25, 0.1, 12), C.teal.replace('|6', '|9'), [0, 3.38, 0]),
      part(cyl(0.27, 0.27, 0.04, 16), C.teal.replace('|6', '|9'), [0, 3.83, 0]),
    );
    for (let i = 0; i < 12; i++) {
      const q = i * 0.5236;
      a.push(bx(0.018, 0.22, 0.018, C.iron, Math.sin(q) * 0.43, 3.34, Math.cos(q) * 0.43));
      if (i % 2) a.push(bx(0.022, 0.42, 0.022, C.iron, Math.sin(q) * 0.235, 3.4, Math.cos(q) * 0.235));
    }
    a.push(
      part(
        lathe(
          [
            [0.33, 3.82],
            [0.32, 3.86],
            [0.27, 3.98],
            [0.17, 4.1],
            [0.05, 4.16],
            [0, 4.17],
          ],
          18,
        ),
        C.copper,
      ),
      part(ball(0.055, 8, 6), C.gold, [0, 4.21, 0]),
      rod([0, 4.2, 0], [0, 4.5, 0], 0.02, C.iron, 5),
    );
    put(a, pennon(0.24, 0.12, C.red), 0, 4.42, 0); // door up a stair, windows winding up the tower
    put(
      a,
      [
        bx(0.36, 0.56, 0.08, C.stoneW),
        part(new THREE.TorusGeometry(0.14, 0.045, 4, 10, Math.PI), C.stoneW, [0, 0.52, 0.02]),
        bx(0.25, 0.5, 0.06, C.wood, 0, 0, 0.03),
        bx(0.25, 0.03, 0.02, C.iron, 0, 0.1, 0.06),
        bx(0.25, 0.03, 0.02, C.iron, 0, 0.38, 0.06),
      ],
      0,
      0.4,
      0.47,
    );
    for (let i = 0; i < 4; i++) a.push(bx(0.42, 0.11 * (i + 1), 0.1, C.stone, 0, -0.02, 0.98 - i * 0.09));
    for (const [y, q] of [
      [1.15, 0.7],
      [1.62, -0.35],
      [2.12, 0.5],
      [2.6, -0.15],
      [1.4, -1.3],
      [2.3, 1.4],
    ]) {
      const r = R(y);
      put(a, windowG(0.12, 0.19, { glow: 1 }), Math.sin(q) * r, y, Math.cos(q) * r, q);
    }
    put(a, lantern(), 0.24, 0.75, 0.5); // keeper's house leaning on it
    put(
      a,
      house({ w: 0.46, h: 0.36, d: 0.5, rh: 0.26, roof: C.teal.replace('|6', '|5'), wall: '#f6f1e4|3', posts: 3, ov: 0.07, oz: 0.07, foot: 0 }),
      0.66,
      0.28,
      0.1,
      H,
    );
    win(a, 0.66, 0.38, 0.335, { glow: 1, w: 0.14, h: 0.14 });
    chimney(a, 0.8, 0.02, 0.6, 1.02, 0.11);
    for (let i = 0; i < 7; i++) {
      const q = 2.0 + i * 0.55;
      a.push(part(ico(0.1 + rnd() * 0.06, 1), C.rock2, [Math.sin(q) * 0.8, 0.0, Math.cos(q) * 0.8], [i, i, 0], [1, 0.75, 1]));
    }
    return M(a);
  });
export const gull = () =>
  memo('gull', () =>
    M([
      part(
        lathe(
          [
            [0, -0.14],
            [0.035, -0.09],
            [0.06, 0],
            [0.045, 0.07],
            [0.0, 0.1],
          ],
          8,
        ).rotateX(H),
        '#fbf8f0|0',
      ),
      part(ball(0.04, 7, 5), '#fbf8f0|0', [0, 0.03, 0.12]),
      part(cone(0.014, 0.06, 4), '#eab040|0', [0, 0.025, 0.175], [H, 0, 0]),
      part(box(0.06, 0.008, 0.07), '#dfe3e4|0', [0, 0, -0.15]),
    ]),
  );
export { clump, memo };
export { house, bx, cy, lie, rod, put, turn, free, lathe, roofG, ridgeG, win, door, chimney, blade, upN, fade, M, C, front, windowG, doorG, orb };
