// The shapes of people: smooth skins made of rings, whose every corner knows how far each joint moves it. No page, no outside models.
// class Skin: use(limb, role, colour, surface, ...) sets the pen; loft(), grid(), tube(), geo() add a piece; done() gives the geometry for folk_paint.js
// body(S, look): trunk, arms, legs, hands and feet · head(S, look): face, ears, hair and beard · shell(): caps, hoods and coifs over the same skull
// A man is .80 high without his hat, seven and a half heads. y up, front +z, his left hand at +x.
import * as THREE from 'three';
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  PI = Math.PI,
  mixf = (a, b, t) => a + (b - a) * t;
// joints at rest: hip, knee, ankle, shoulder, elbow, the middle of the closed hand
export const J0 = { hx: 0.045, hip: 0.415, knee: 0.222, ankle: 0.036, sx: 0.083, sh: 0.638, ex: 0.103, el: 0.5, gx: 0.108, gy: 0.35, gz: 0.004 };
export const HAND = [J0.gx, J0.gy, J0.gz];
// limbs: 0 trunk and skirt (w1 = how much the legs move it), 1 neck and head (w1 = how much it turns, w2 nose, w3 jaw, w4 cheeks), 2/3 arm L R (w1 elbow, w2 shoulder, w3 fingers), 4/5 leg L R (w1 knee, w2 hip, w3 ankle),
//   10/11 held in the left / right hand, 13 cloak (w1 = how far down, w2 = how far to the side), 14 fixed to the breast or the back
// roles: 0 as painted, 1 first colour, 2 second colour, 3 skin, 4 hair, 5 plain cloth, 6 sign on first colour
// surfaces: 0 plain, 1 wood, 2 hair, 3 linen, 4 quilt, 5 leather, 6 wool, 7 leaf, 8 face, 9 steel, 10 fur, 11 mail, 12 bark, 13 skin, 14 straw · folds: 0 none, 1 hanging, 2 crumpled
const COL = new Map(),
  K = new THREE.Color();
export const lin = (h) => {
  let c = COL.get(h);
  if (!c) {
    K.set(h);
    COL.set(h, (c = [K.r, K.g, K.b]));
  }
  return c;
};
const spl = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export class Skin {
  constructor(q) {
    this.q = q;
    this.P = [];
    this.N = [];
    this.T = [];
    this.C = [];
    this.X = [];
    this.W = [];
    this.I = [];
    this.n = 0;
    this.jobs = [];
    this.at = 0;
  }
  // pieces wait in a row with the pen they were called with, so that a shape can be cut in small parts: step(ms) gives the geometry when all is done
  later(f) {
    const { limb, role, c, m, only, fold, dark } = this;
    this.jobs.push(() => {
      this.limb = limb;
      this.role = role;
      this.c = c;
      this.m = m;
      this.only = only;
      this.fold = fold;
      this.dark = dark;
      f();
    });
    return this;
  }
  step(ms = 1e9) {
    const t0 = performance.now(),
      J = this.jobs,
      some = this.at < J.length;
    while (this.at < J.length) {
      J[this.at] = J[this.at++]();
      if (performance.now() - t0 > ms) return null;
    }
    return some && ms < 1e3 ? null : this.pack();
  }
  done() {
    return this.slow ? this : this.step();
  }
  use(limb, role, c, m, o = {}) {
    this.limb = limb;
    this.role = role;
    this.c = typeof c === 'string' ? lin(c) : c;
    this.m = m;
    this.only = o.only || 0;
    this.fold = o.fold ?? 0;
    this.dark = o.ao ?? 1;
    return this;
  }
  put(x, y, z, nx, ny, nz, u, v, ao, w, limb = this.limb) {
    this.P.push(x, y, z);
    this.N.push(nx, ny, nz);
    this.T.push(u, v);
    const c = this.c;
    this.C.push(c[0], c[1], c[2], this.m);
    this.X.push(limb, this.role, this.only, clamp(ao * this.dark, 0, 1) * 255);
    this.W.push(w?.[0] ?? 1, w?.[1] ?? 1, w?.[2] ?? 0, w?.[3] ?? 0);
    return this.n++;
  }
  // a skin of (nu+1) x (nv+1) corners. at(i,j) -> [x,y,z]; close = the last column is the first one; w(x,y,z,i,j) -> weights; ao(x,y,z,i,j); inside = seen from within as well
  grid(nu, nv, at, o = {}) {
    return this.later(() => this.cutGrid(nu, nv, at, o));
  }
  cutGrid(nu, nv, at, o) {
    const A = [],
      W = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) A.push(o.close && i === nu ? A[j * W].slice() : at(i, j));
    const M = new Float32Array(A.length * 3),
      I = [];
    const tri = (a, b, c) => {
      const p = A[a],
        q = A[b],
        r = A[c],
        ux = q[0] - p[0],
        uy = q[1] - p[1],
        uz = q[2] - p[2],
        vx = r[0] - p[0],
        vy = r[1] - p[1],
        vz = r[2] - p[2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      if (x * x + y * y + z * z < 1e-18) return;
      I.push(a, b, c);
      for (const k of [a, b, c]) {
        M[k * 3] += x;
        M[k * 3 + 1] += y;
        M[k * 3 + 2] += z;
      }
    };
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * W + i,
          b = a + 1,
          c = b + W,
          d = a + W;
        if (o.flip) {
          tri(a, c, b);
          tri(a, d, c);
        } else {
          tri(a, b, c);
          tri(a, c, d);
        }
      }
    if (o.close)
      for (let j = 0; j <= nv; j++)
        for (let k = 0; k < 3; k++) {
          const a = j * W * 3 + k,
            b = (j * W + nu) * 3 + k;
          M[a] = M[b] = M[a] + M[b];
        }
    for (const j of [0, nv]) {
      const p = A[j * W],
        q = A[j * W + (nu >> 1)];
      if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-5) {
        let x = 0,
          y = 0,
          z = 0;
        for (let i = 0; i <= nu; i++) {
          const k = (j * W + i) * 3;
          x += M[k];
          y += M[k + 1];
          z += M[k + 2];
        }
        for (let i = 0; i <= nu; i++) {
          const k = (j * W + i) * 3;
          M[k] = x;
          M[k + 1] = y;
          M[k + 2] = z;
        }
      }
    }
    const L = [0];
    for (let j = 1; j <= nv; j++) {
      let d = 0;
      for (const i of [0, nu >> 2, nu >> 1]) {
        const p = A[(j - 1) * W + i],
          q = A[j * W + i];
        d = Math.max(d, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
      }
      L.push(L[j - 1] + d);
    }
    let per = 0;
    const jm = o.jm ?? nv >> 1;
    for (let i = 1; i <= nu; i++) {
      const p = A[jm * W + i - 1],
        q = A[jm * W + i];
      per += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    }
    for (const side of o.inside ? [1, -1] : [1]) {
      const base = this.n;
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const k = j * W + i,
            p = A[k],
            x = M[k * 3],
            y = M[k * 3 + 1],
            z = M[k * 3 + 2],
            l = (Math.hypot(x, y, z) || 1) * side;
          let nn = [x / l, y / l, z / l];
          if (o.norm) nn = o.norm(p[0], p[1], p[2], nn);
          const uv = o.uv ? o.uv(p[0], p[1], p[2], i, j) : [8 + (i / nu) * per + this.fold * 32, L[j] + (o.v0 || 0)];
          this.put(
            p[0],
            p[1],
            p[2],
            nn[0],
            nn[1],
            nn[2],
            uv[0],
            uv[1],
            (o.ao ? o.ao(p[0], p[1], p[2], i, j) : 1) * (side < 0 ? 0.55 : 1),
            o.w ? o.w(p[0], p[1], p[2], i, j) : null,
            o.limb ? o.limb(p[0], p[1], p[2]) : undefined,
          );
        }
      for (let k = 0; k < I.length; k += 3)
        side > 0 ? this.I.push(base + I[k], base + I[k + 1], base + I[k + 2]) : this.I.push(base + I[k], base + I[k + 2], base + I[k + 1]);
    }
  }
  // rings one above the other: [y, half width, to the front, to the back, x, z, fine] · fine = only up close · more = rings put between · arc = [from, to] angles for something open (0 = front)
  loft(R, n, o = {}) {
    const q = this.q;
    let L = R.filter((r) => !(r[6] > q));
    const more = o.more ?? (q > 2 ? 1 : 0);
    if (more) {
      const S = [];
      for (let i = 0; i < L.length - 1; i++) {
        const a = L[Math.max(0, i - 1)],
          b = L[i],
          c = L[i + 1],
          d = L[Math.min(L.length - 1, i + 2)];
        S.push(b);
        for (let k = 1; k <= more; k++) {
          const t = k / (more + 1);
          S.push([0, 1, 2, 3, 4, 5].map((m) => spl(a[m] || 0, b[m] || 0, c[m] || 0, d[m] || 0, t)));
        }
      }
      S.push(L[L.length - 1]);
      L = S;
    }
    const e = 2 / (o.e || 2),
      [t0, t1] = o.arc || [PI, 3 * PI],
      full = !o.arc,
      s = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
    this.grid(
      n,
      L.length - 1,
      (i, j) => {
        const r = L[j],
          t = t0 + ((t1 - t0) * i) / n,
          sn = Math.sin(t),
          cs = Math.cos(t),
          f = o.wave ? 1 + o.wave(t, r[0], j / (L.length - 1)) : 1;
        return [(r[4] || 0) + s(sn, e) * r[1] * f, r[0] + (o.lift ? o.lift(t, r[0]) : 0), (r[5] || 0) + s(cs, e) * (cs > 0 ? r[2] : r[3]) * f];
      },
      { close: full, ...o },
    );
    return this;
  }
  // a rope of rings along points [x,y,z,r,(r2)]; flat ends
  tube(pts, n, o = {}) {
    const F = [];
    let up = new THREE.Vector3(o.up?.[0] ?? 0, o.up?.[1] ?? 0, o.up?.[2] ?? 1);
    const V = (k) => new THREE.Vector3(pts[k][0], pts[k][1], pts[k][2]);
    for (let k = 0; k < pts.length; k++) {
      const d = V(Math.min(k + 1, pts.length - 1))
          .sub(V(Math.max(k - 1, 0)))
          .normalize(),
        a = new THREE.Vector3().crossVectors(up, d);
      if (a.lengthSq() < 1e-6) a.set(1, 0, 0);
      a.normalize();
      const b = new THREE.Vector3().crossVectors(d, a).normalize();
      up = b.clone();
      F.push([a, b]);
    }
    const m = pts.length + (o.open ? 0 : 2),
      id = (j) => (o.open ? j : clamp(j - 1, 0, pts.length - 1)),
      end = (j) => !o.open && (j === 0 || j === m - 1);
    this.grid(
      n,
      m - 1,
      (i, j) => {
        const k = id(j),
          p = pts[k],
          [a, b] = F[k],
          t = (i / n) * 2 * PI,
          r = end(j) ? 0 : p[3],
          r2 = end(j) ? 0 : (p[4] ?? p[3]),
          c = Math.cos(t) * r,
          s = Math.sin(t) * r2;
        return [p[0] + a.x * c + b.x * s, p[1] + a.y * c + b.y * s, p[2] + a.z * c + b.z * s];
      },
      { close: true, ...o },
    );
    return this;
  }
  ball(x, y, z, a, b, c, n, m, o = {}) {
    this.grid(
      n,
      m,
      (i, j) => {
        const t = (i / n) * 2 * PI + PI,
          v = (j / m - 0.5) * PI,
          r = Math.cos(v);
        return [x + Math.sin(t) * r * a, y + Math.sin(v) * b, z + Math.cos(t) * r * c];
      },
      { close: true, ...o },
    );
    return this;
  }
  // something made with part() of models.js: tools, weapons, shields. Their surfaces have other numbers: 2 was thatch, 6 cloth
  geo(g, limb, role = 0, only = 0, o = {}) {
    return this.later(() => this.cutGeo(g, limb, role, only, o));
  }
  cutGeo(g, limb, role, only, o) {
    const P = g.attributes.position.array,
      N = g.attributes.normal.array,
      U = g.attributes.uv.array,
      C = g.attributes.color.array,
      M = g.attributes.mt.array,
      n = P.length / 3,
      at = new Map(),
      id = [];
    for (let i = 0; i < n; i++) {
      const k =
        Math.round(P[i * 3] * 2e4) +
        ',' +
        Math.round(P[i * 3 + 1] * 2e4) +
        ',' +
        Math.round(P[i * 3 + 2] * 2e4) +
        ',' +
        Math.round(N[i * 3] * 20) +
        ',' +
        Math.round(N[i * 3 + 1] * 20) +
        ',' +
        Math.round(N[i * 3 + 2] * 20) +
        ',' +
        Math.round(U[i * 2] * 2e3) +
        ',' +
        Math.round(U[i * 2 + 1] * 2e3);
      let v = at.get(k);
      if (v === undefined) {
        this.limb = limb;
        this.role = role;
        this.only = only;
        this.dark = 1;
        this.fold = 0;
        this.c = [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]];
        this.m = o.m ?? (M[i] === 2 ? 14 : M[i]);
        v = this.put(
          P[i * 3],
          P[i * 3 + 1],
          P[i * 3 + 2],
          N[i * 3],
          N[i * 3 + 1],
          N[i * 3 + 2],
          U[i * 2],
          U[i * 2 + 1],
          o.ao ?? 0.94,
          o.w ? o.w(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) : null,
        );
        at.set(k, v);
      }
      id.push(v);
    }
    for (let i = 0; i < n; i += 3)
      if (id[i] !== id[i + 1] && id[i + 1] !== id[i + 2] && id[i] !== id[i + 2]) this.I.push(id[i], id[i + 1], id[i + 2]);
    g.dispose();
    return this;
  }
  pack() {
    const g = new THREE.BufferGeometry(),
      n = this.n,
      N = new Int8Array(n * 4),
      C = new Uint8Array(n * 4),
      W = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        N[i * 4 + k] = Math.round(clamp(this.N[i * 3 + k], -1, 1) * 127);
        C[i * 4 + k] = Math.round(Math.sqrt(clamp(this.C[i * 4 + k], 0, 1)) * 255);
      }
      C[i * 4 + 3] = this.C[i * 4 + 3];
      for (let k = 0; k < 4; k++) W[i * 4 + k] = Math.round(clamp(this.W[i * 4 + k], 0, 1) * 255);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.T), 2));
    g.setAttribute('cm', new THREE.BufferAttribute(C, 4, true));
    g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(this.X), 4));
    g.setAttribute('wt', new THREE.BufferAttribute(W, 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1));
    return g;
  }
}

// ---- weights
const kneeW = (y) => ss(0.262, 0.182, y),
  ankW = (y) => ss(0.075, 0.03, y),
  elbW = (y) => ss(0.536, 0.464, y);
export const legW = (x, y) => [kneeW(y), 1, ankW(y), 0],
  armW = (x, y) => [elbW(y), y > 0.6 ? mixf(ss(0.06, 0.104, Math.abs(x)), 1, ss(0.645, 0.6, y)) : 1, 0, 0],
  skirtW = (x, y) => [ss(0.452, 0.33, y), 0, 0, 0];
export const trunkAo =
  (hem = 0.2) =>
  (x, y, z) =>
    (0.7 + 0.3 * ss(hem - 0.02, hem + 0.22, y)) *
    (1 - 0.22 * ss(0.06, 0.1, Math.abs(x)) * ss(0.44, 0.52, y) * (1 - ss(0.6, 0.65, y))) *
    (1 - 0.25 * ss(0.655, 0.675, y));
// where an arm leaves the breast the two skins share one light: the slope of both shapes melted together
const near = (k, x, y, z, s) => {
  const E = (a, b, c) => Math.hypot(a / 0.1, (b - 0.575) / 0.098, c / 0.06) - 1,
    A = (a, b, c) => {
      const ty = clamp((b - 0.5) / (0.638 - 0.5), 0, 1),
        cx = s * mixf(J0.ex, J0.sx, ty),
        cy = 0.5 + 0.138 * ty;
      return Math.hypot(a - cx, b - cy, c) / 0.03 - 1;
    },
    f = (a, b, c) => {
      const u = E(a, b, c) * 0.065,
        v = A(a, b, c) * 0.03,
        h = clamp(0.5 + (0.5 * (v - u)) / 0.03, 0, 1);
      return mixf(v, u, h) - 0.03 * h * (1 - h);
    },
    d = 0.002;
  const gx = f(x + d, y, z) - f(x - d, y, z),
    gy = f(x, y + d, z) - f(x, y - d, z),
    gz = f(x, y, z + d) - f(x, y, z - d),
    l = Math.hypot(gx, gy, gz) || 1;
  return [mixf(k[0], gx / l, 0.8), mixf(k[1], gy / l, 0.8), mixf(k[2], gz / l, 0.8)];
};
const joined = (x, y, z, n) => {
  const a = Math.abs(x),
    k = ss(0.046, 0.066, a) * ss(0.555, 0.6, y) * (1 - ss(0.66, 0.68, y));
  if (k <= 0) return n;
  const m = near(n, x, y, z, x < 0 ? -1 : 1),
    r = [mixf(n[0], m[0], k), mixf(n[1], m[1], k), mixf(n[2], m[2], k)],
    l = Math.hypot(...r) || 1;
  return [r[0] / l, r[1] / l, r[2] / l];
};

// ---- the body. o: sex 'm' 'f' 'c', big (shoulders), arm (thickness), coat / sleeve / hose / boot / cuff = [role, colour, surface, fold], hem, flare, bare (from where the arm is bare), glove, bootTop, robe
export function body(S, o) {
  const q = S.q,
    f = o.sex === 'f',
    c = o.sex === 'c',
    B = o.big || 1,
    nT = [6, 11, 14, 20][q],
    nA = [4, 6, 8, 11][q],
    nL = [4, 7, 8, 11][q],
    hem = o.hem ?? 0.215,
    fl = o.flare ?? 0.012,
    long = hem < 0.12,
    pad = o.pad || 0,
    sx = o.sx || (f ? 0.93 : c ? 0.95 : 1);
  // legs: hose down to the boot, the boot over it, the foot
  const bt = o.bootTop ?? 0.135;
  if (!long || q > 1)
    for (const s of [-1, 1]) {
      const X = s * J0.hx;
      S.use(s > 0 ? 4 : 5, ...o.hose, { fold: q ? 2 : 0, ao: 0.82 });
      S.loft(
        [
          [bt - 0.02, 0.0225, 0.024, 0.024, X, -0.002],
          [0.15, 0.025, 0.0245, 0.031, X, -0.003],
          [0.195, 0.0235, 0.026, 0.025, X, 0],
          [0.222, 0.024, 0.0275, 0.024, X, 0.001],
          [0.262, 0.0285, 0.031, 0.029, X, 0, 1],
          [0.33, 0.0325, 0.034, 0.035, X * 0.97, 0],
          [0.405, 0.03, 0.032, 0.036, X * 0.9, 0],
        ]
          .filter((r) => r[0] >= bt - 0.021 && (!long || r[0] < 0.27))
          .map((r) => (o.leg ? [r[0], r[1] * o.leg, r[2] * o.leg, r[3] * o.leg, ...r.slice(4)] : r)),
        nL,
        { w: legW, ao: (x, y) => mixf(1, 0.55, ss(0.24, 0.36, y)), more: q > 2 ? 1 : 0 },
      );
      S.use(s > 0 ? 4 : 5, ...o.boot, { fold: q ? 2 : 0 });
      S.loft(
        [
          [0.012, 0.0215, 0.026, 0.024, X, -0.004],
          [0.045, 0.0205, 0.025, 0.025, X, -0.003],
          [0.085, 0.0225, 0.0245, 0.026, X, -0.003],
          [bt - 0.012, 0.027, 0.028, 0.03, X, -0.002],
          [bt, 0.029, 0.03, 0.032, X, -0.002, 1],
          [bt + 0.003, 0.0245, 0.026, 0.028, X, -0.002, 2],
        ],
        nL,
        { w: legW, more: q > 2 && bt > 0.1 ? 1 : 0, ao: () => 0.92 },
      );
      const Z =
          q > 1
            ? [
                [-0.036, 0.004, 0.02, 0.004],
                [-0.033, 0.0165, 0.036, 0.0],
                [-0.015, 0.0205, 0.048, 0],
                [0.01, 0.0205, 0.046, 0],
                [0.035, 0.0235, 0.034, 0],
                [0.058, 0.0255, 0.027, 0],
                [0.076, 0.0215, 0.021, 0.001],
                [0.087, 0.012, 0.014, 0.003],
                [0.0885, 0.001, 0.009, 0.006],
              ]
            : q
              ? [
                  [-0.036, 0.004, 0.018, 0.004],
                  [-0.026, 0.02, 0.042, 0],
                  [0.012, 0.0215, 0.045, 0],
                  [0.055, 0.0255, 0.027, 0],
                  [0.088, 0.006, 0.012, 0.003],
                ]
              : [
                  [-0.034, 0.018, 0.04, 0],
                  [0.03, 0.024, 0.036, 0],
                  [0.088, 0.01, 0.012, 0],
                ],
        m = [4, 6, 7, 9][q];
      S.grid(
        m,
        Z.length - 1,
        (i, j) => {
          const [z, w, top, bot] = Z[j],
            t = (-i / m) * 2 * PI,
            sn = Math.sin(t),
            cs = Math.cos(t),
            y = cs > 0 ? bot + (top - bot) * (0.32 + 0.68 * Math.pow(cs, 0.8)) : bot + (top - bot) * 0.32 * (1 - Math.pow(-cs, 0.35));
          return [X + s * 0.004 * ss(-0.02, 0.08, z) + Math.sign(sn) * Math.pow(Math.abs(sn), 0.75) * w, y, z];
        },
        { close: true, w: () => [1, 1, 1, 0], ao: (x, y) => 0.7 + 0.3 * ss(0.0, 0.03, y) },
      );
    }
  // trunk and skirt in one piece
  const T = f
    ? [
        [0.405, 0.0895, 0.069, 0.079],
        [0.44, 0.085, 0.063, 0.075],
        [0.485, 0.0665, 0.051, 0.054],
        [0.525, 0.0715, 0.057, 0.054],
        [0.562, 0.079, 0.0715, 0.057],
        [0.6, 0.084, 0.066, 0.058],
        [0.628, 0.085, 0.05, 0.054],
        [0.648, 0.07, 0.038, 0.046],
        [0.664, 0.043, 0.031, 0.038],
        [0.675, 0.029, 0.026, 0.03],
        [0.679, 0.0245, 0.0235, 0.026, 0, 0, 2],
      ]
    : c
      ? [
          [0.405, 0.089, 0.075, 0.074],
          [0.44, 0.085, 0.074, 0.07],
          [0.49, 0.078, 0.073, 0.06],
          [0.54, 0.079, 0.07, 0.057],
          [0.59, 0.084, 0.063, 0.057],
          [0.626, 0.085, 0.05, 0.053],
          [0.647, 0.07, 0.038, 0.045],
          [0.664, 0.043, 0.032, 0.037],
          [0.675, 0.031, 0.028, 0.03, 0, 0, 2],
        ]
      : [
          [0.405, 0.087, 0.069, 0.074],
          [0.44, 0.08, 0.064, 0.069],
          [0.485, 0.0705, 0.059, 0.055],
          [0.5, 0.0745, 0.0635, 0.0585, 0, 0, 2],
          [0.53, 0.079, 0.064, 0.0585],
          [0.575, 0.088, 0.0685, 0.062],
          [0.61, 0.094, 0.0635, 0.062],
          [0.632, 0.096, 0.052, 0.057],
          [0.652, 0.08, 0.041, 0.049],
          [0.668, 0.05, 0.0335, 0.041],
          [0.679, 0.032, 0.0285, 0.033],
          [0.683, 0.0275, 0.0255, 0.029, 0, 0, 2],
        ];
  const R = T.map((r) => [
    r[0],
    r[1] * (1 + (B - 1) * (r[0] > 0.5 ? 1 : 0.45)) + pad,
    r[2] * (1 + (B - 1) * 0.6) + pad,
    r[3] * (1 + (B - 1) * 0.6) + pad,
    0,
    0,
    r[6],
  ]);
  const h1 = (hem + 0.405) / 2,
    a0 = 0.092 + (f ? 0.004 : 0) + pad;
  const low = long
    ? [
        [hem, a0 + 0.03 + fl, 0.092 + fl, 0.098 + fl],
        [hem + 0.035, a0 + 0.026 + fl, 0.088 + fl, 0.094 + fl, 0, 0, 2],
        [0.2, a0 + 0.012 + fl * 0.6, 0.08 + fl * 0.6, 0.086 + fl * 0.6],
        [0.31, a0 + 0.003, 0.075, 0.081],
      ]
    : [
        [hem, a0 + 0.008 + fl, 0.078 + fl, 0.082 + fl],
        [h1, a0 + 0.004 + fl * 0.4, 0.074, 0.078 + fl * 0.3],
      ];
  const deep = o.deep ?? (long ? 0.085 : 0.06),
    nf = o.nf || (long ? 7 : 6);
  const wave = q
      ? (t, y) =>
          deep * (1 - ss(hem, 0.44, y)) * (Math.sin(t * nf + 0.6 * Math.sin(t * 2 + 1)) + 0.35 * Math.sin(t * (nf * 2 - 1) + 1.3)) * (q > 1 ? 1 : 0.7)
      : null,
    B0 = { R: [...low, ...R].filter((r) => !(r[6] > q)), wave, nT };
  S.use(0, ...o.coat, { fold: 1 });
  S.loft([...low, ...R], nT, {
    w: skirtW,
    limb: null,
    ao: trunkAo(hem),
    e: 2.25,
    norm: joined,
    more: q > 2 ? 1 : 0,
    wave: q
      ? (t, y) =>
          deep * (1 - ss(hem, 0.44, y)) * (Math.sin(t * nf + 0.6 * Math.sin(t * 2 + 1)) + 0.35 * Math.sin(t * (nf * 2 - 1) + 1.3)) * (q > 1 ? 1 : 0.7)
      : null,
  });
  if (o.trim && q) {
    S.use(0, ...o.trim, { fold: 1 });
    S.loft(
      [
        [hem - 0.002, ...low[0].slice(1, 4).map((v) => v + 0.0022)],
        [hem + (o.trimH || 0.018), ...low[0].slice(1, 4).map((v) => v + 0.0012)],
      ],
      nT,
      {
        w: skirtW,
        e: 2.25,
        more: 0,
        ao: () => 0.8,
        wave: (t, y) =>
          deep *
          (1 - ss(hem, 0.44, y)) *
          (Math.sin(t * nf + 0.6 * Math.sin(t * 2 + 1)) + 0.35 * Math.sin(t * (nf * 2 - 1) + 1.3)) *
          (q > 1 ? 1 : 0.7),
      },
    );
  }
  if (o.belt && q) {
    const r = R.find((r) => r[0] >= 0.485),
      y = 0.478;
    S.use(0, ...o.belt);
    S.loft(
      [
        [y - 0.011, r[1] + 0.0055, r[2] + 0.0055, r[3] + 0.0055],
        [y - 0.008, r[1] + 0.0085, r[2] + 0.0085, r[3] + 0.0085, 0, 0, 2],
        [y + 0.008, r[1] + 0.008, r[2] + 0.008, r[3] + 0.008, 0, 0, 2],
        [y + 0.011, r[1] + 0.0045, r[2] + 0.0045, r[3] + 0.0045],
      ],
      nT,
      { e: 2.25, more: 0, ao: () => 0.9, w: () => [0, 0, 0, 0] },
    );
    if (q > 1) {
      S.use(0, 0, '#b08a3e', 9);
      S.grid(
        4,
        1,
        (i, j) => {
          const t = [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
              [-1, -1],
            ][i],
            k = j ? 0.007 : 0.01;
          return [t[0] * k, y + t[1] * k, r[2] + 0.0095 + (j ? 0.003 : 0)];
        },
        { w: () => [0, 0, 0, 0] },
      );
      S.use(0, ...o.belt);
      S.tube(
        [
          [0.012, y - 0.004, r[2] + 0.009, 0.004, 0.0015],
          [0.02, y - 0.035, r[2] + 0.011, 0.0042, 0.0015],
          [0.021, y - 0.075, r[2] + 0.017, 0.0035, 0.0015],
        ],
        4,
        { w: () => [0, 0, 0, 0], up: [0, 0, 1] },
      );
    }
  }
  // arms: one skin from the shoulder to the wrist, bent at the elbow
  const A = (o.arm || 1) * (f ? 0.88 : c ? 0.98 : 1),
    bare = o.bare || 0;
  for (const s of [-1, 1]) {
    const x = (y) => s * (y > 0.5 ? mixf(J0.ex, J0.sx * sx, (y - 0.5) / 0.138) : mixf(J0.ex + 0.012, J0.ex, (y - 0.385) / 0.115)),
      l = s > 0 ? 2 : 3,
      k = A;
    const arm = (role, m, y0, y1, g, fold) => {
      const Rr = [
        [0.378, 0.0135, 0.0165, 0.0165],
        [0.4, 0.0145, 0.0175, 0.017],
        [0.445, 0.019, 0.0205, 0.02],
        [0.478, 0.0195, 0.02, 0.0215],
        [0.505, 0.0205, 0.0215, 0.023],
        [0.545, 0.0225, 0.025, 0.024],
        [0.59, 0.0245, 0.0275, 0.0265],
        [0.622, 0.0255, 0.0285, 0.0275],
        [0.637, 0.0205, 0.024, 0.0235],
        [0.647, 0.012, 0.015, 0.015],
        [0.6505, 0.001, 0.001, 0.001],
      ]
        .filter((r) => r[0] >= y0 && r[0] <= y1 && (q || [0.378, 0.478, 0.545, 0.622, 0.647].includes(r[0])))
        .map((r) => [r[0], r[1] * k + g, r[2] * k + g, r[3] * k + g, x(r[0]) - s * (0.022 * ss(0.604, 0.652, r[0])), r[0] > 0.45 ? -0.001 : 0.002]);
      return [Rr, nA, { w: armW, norm: joined, more: 0, ao: (X, y) => 0.86 + 0.14 * ss(0.4, 0.58, y) * (Math.abs(X) > 0.09 ? 1 : 0.6) }];
    };
    const [, cc, cm] = o.sleeve;
    const y0 = bare ? bare : 0.378;
    if (bare) {
      S.use(l, 3, '#ffffff', 13);
      S.loft(...arm(3, 13, 0.378, Math.min(0.62, bare + 0.06), 0));
    }
    S.use(l, ...o.sleeve, { fold: q ? 2 : 0 });
    {
      const [r, , e] = arm(0, 0, y0, 0.66, o.loose ?? 0.0035);
      if (q && !o.tight) {
        const a = r[0];
        r.unshift([a[0] - 0.004, a[1] + 0.0025, a[2] + 0.0025, a[3] + 0.0025, a[4], a[5]]);
      }
      S.loft(r, nA, e);
    }
    if (o.cuff) {
      S.use(l, ...o.cuff);
      const [r, , e] = arm(0, 0, 0.378, o.cuffTop || 0.45, 0.0045);
      if (q) S.loft(r.length > 1 ? r : [r[0], [0.44, 0.022, 0.023, 0.023, x(0.44), 0.002]], nA, e);
      else
        S.loft(
          [
            [0.378, 0.018, 0.021, 0.021, x(0.378), 0.002],
            [0.47, 0.024, 0.026, 0.026, x(0.47), 0],
          ],
          nA,
          e,
        );
    }
    hand(S, s, x(0.385), o.glove, q, f ? 0.9 : c ? 1.05 : 1);
  }
  return B0;
}
// something worn over the trunk: from y0 to y1, off = how far above the coat (number or f(t, y)), arc = [from, to] or all round
export function wrap(S, B, y0, y1, off, o = {}) {
  const nb = B.nT,
    wv = (t, y) => {
      if (!B.wave) return 0;
      if (q > 2) return B.wave(t, y);
      let i = 0;
      const Q = B.R;
      while (i < Q.length - 2 && Q[i + 1][0] < y) i++;
      const v = clamp((y - Q[i][0]) / (Q[i + 1][0] - Q[i][0]), 0, 1);
      return mixf(B.wave(t, Q[i][0]), B.wave(t, Q[i + 1][0]), v);
    };
  const q = S.q,
    m = o.rows ?? (q > 2 ? 7 : q > 1 ? 5 : q ? 4 : 2),
    R = B.R,
    L = [],
    O = typeof off === 'function' ? off : () => off;
  for (let j = 0; j <= m; j++) {
    const y = mixf(y0, y1, j / m);
    let i = 0;
    while (i < R.length - 2 && R[i + 1][0] < y) i++;
    const a = R[Math.max(0, i - 1)],
      b = R[i],
      c = R[i + 1],
      d = R[Math.min(R.length - 1, i + 2)],
      t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1);
    L.push([y, ...[1, 2, 3].map((k) => (q > 2 ? spl(a[k], b[k], c[k], d[k], t) : mixf(b[k], c[k], t)))]);
  }
  const n = o.arc ? o.n || [2, 4, 6, 9][q] : o.n || B.nT;
  const [t0, t1] = o.arc || [PI, 3 * PI],
    e = 2 / 2.25,
    s = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  S.grid(
    n,
    m,
    (i, j) => {
      const r = L[j],
        A = o.taper ? o.taper(r[0]) : 1,
        t = o.arc ? (t0 + t1) / 2 + (i / n - 0.5) * (t1 - t0) * A : t0 + ((t1 - t0) * i) / n,
        k = O(t, r[0], j / m),
        P = (t) => {
          const sn = Math.sin(t),
            cs = Math.cos(t),
            f = 1 + wv(t, r[0]);
          return [s(sn, e) * (r[1] * f + k), s(cs, e) * ((cs > 0 ? r[2] : r[3]) * f + k)];
        },
        g = (2 * PI) / nb,
        a = Math.floor((t - PI) / g + 1e-6),
        v = (t - PI) / g - a,
        p = P(PI + a * g),
        w = P(PI + (a + 1) * g);
      return [mixf(p[0], w[0], v), r[0] + (o.lift ? o.lift(t, j / m) : 0), mixf(p[1], w[1], v)];
    },
    { close: !o.arc, w: o.w || skirtW, ao: o.ao || ((x, y) => 0.75 + 0.25 * ss(0.2, 0.42, y)), ...(o.uv ? { uv: o.uv } : {}) },
  );
  return S;
}
// rings round an arm or a leg: [y, radius]
export function cuff(S, leg, s, L, o = {}) {
  const n = [4, 7, 8, 12][S.q];
  if (leg)
    S.loft(
      L.map((r) => [r[0], r[1], r[2] ?? r[1], r[3] ?? r[2] ?? r[1], s * J0.hx, r[4] || 0]),
      n,
      { w: legW, more: 0, ...o },
    );
  else
    S.loft(
      L.map((r) => [
        r[0],
        r[1],
        r[2] ?? r[1],
        r[3] ?? r[2] ?? r[1],
        s * (r[0] > 0.5 ? mixf(J0.ex, J0.sx, (r[0] - 0.5) / 0.138) : mixf(J0.ex + 0.012, J0.ex, (r[0] - 0.385) / 0.115)) + s * (o.dx || 0),
        0,
      ]),
      n,
      { w: armW, more: 0, ...o },
    );
  return S;
}
export function hand(S, s, x, glove, q, k = 1) {
  const l = s > 0 ? 2 : 3,
    pen = (ao = 1) => (glove ? S.use(l, ...glove, { ao }) : S.use(l, 3, '#ffffff', 13, { ao })),
    w = [1, 1, 0, 0],
    Y = (y) => 0.386 + (y - 0.386) * k;
  pen(0.95);
  if (!q) {
    S.loft(
      [
        [Y(0.322), 0.006, 0.01, 0.01, x - s * 0.002, 0],
        [Y(0.352), 0.0125, 0.019, 0.017, x, 0.001],
        [0.392, 0.012, 0.015, 0.015, x, 0.001],
      ],
      4,
      { w: (a, y) => [1, 1, ss(0.352, 0.33, y), 0], more: 0 },
    );
    return;
  }
  S.loft(
    [
      [Y(0.348), 0.0072 * k, 0.0185 * k, 0.0165 * k, x + s * 0.001, 0.001],
      [Y(0.356), 0.0092 * k, 0.0195 * k, 0.017 * k, x + s * 0.001, 0.001, 2],
      [Y(0.37), 0.0098 * k, 0.0175 * k, 0.015 * k, x, 0.001],
      [0.388, 0.0095 * k, 0.0125 * k, 0.0125 * k, x, 0.001],
      [0.396, 0.009 * k, 0.012 * k, 0.012 * k, x, 0.001],
    ],
    q > 1 ? 9 : 6,
    { w: () => w, more: 0, e: 2.5 },
  );
  const fw = (a, y) => [1, 1, y > Y(0.349) ? 0 : y > Y(0.332) ? 0.62 : 1, 0];
  if (q > 1)
    for (let i = 0; i < 4; i++) {
      const z = (0.0142 - i * 0.0094) * k,
        L = [0.029, 0.033, 0.031, 0.024][i] * k,
        r = [0.0047, 0.005, 0.0047, 0.0041][i] * k;
      S.loft(
        [
          [Y(0.352) - L, 0.0008, 0.0008, 0.0008, x - s * 0.004, z],
          [Y(0.352) - L + 0.003, r * 0.78, r * 0.8, r * 0.8, x - s * 0.0035, z],
          [Y(0.352) - L * 0.55, r * 0.95, r * 0.92, r * 0.92, x - s * 0.001, z],
          [Y(0.354), r * 1.05, r * 0.98, r * 0.98, x + s * 0.001, z],
        ],
        5,
        { w: fw, more: 0, ao: (a, y) => 0.8 + 0.2 * ss(0.3, 0.35, y) },
      );
    }
  else
    S.loft(
      [
        [Y(0.32), 0.004, 0.012, 0.011, x - s * 0.002, 0.001],
        [Y(0.335), 0.0065, 0.017, 0.015, x - s * 0.001, 0.001],
        [Y(0.352), 0.0078, 0.018, 0.016, x, 0.001],
      ],
      6,
      { w: fw, more: 0 },
    );
  S.tube(
    [
      [x, Y(0.376), 0.012 * k, 0.0055 * k],
      [x - s * 0.004, Y(0.362), 0.021 * k, 0.0056 * k],
      [x - s * 0.008, Y(0.348), 0.0235 * k, 0.005 * k],
      [x - s * 0.011, Y(0.336), 0.0235 * k, 0.003 * k],
    ],
    q > 1 ? 6 : 4,
    { w: () => w },
  );
}

// ---- the head. h 0 = chin, 1 = crown; x and z in the same measure as the body
export const CH = 0.692,
  HH = 0.1085;
const tab = (L, h) => {
  if (h <= L[0][0]) return L[0][1];
  for (let i = 1; i < L.length; i++)
    if (h <= L[i][0]) {
      const a = L[i - 1],
        b = L[i],
        p = L[Math.max(0, i - 2)],
        n = L[Math.min(L.length - 1, i + 1)],
        t = (h - a[0]) / (b[0] - a[0]);
      return spl(p[1], a[1], b[1], n[1], t);
    }
  return L[L.length - 1][1];
};
const WD = [
    [0, 0.011],
    [0.06, 0.0185],
    [0.16, 0.0262],
    [0.3, 0.0308],
    [0.45, 0.0332],
    [0.62, 0.0355],
    [0.78, 0.0338],
    [0.9, 0.025],
    [0.97, 0.013],
    [1, 0],
  ],
  ZF = [
    [0, 0.029],
    [0.06, 0.034],
    [0.16, 0.0362],
    [0.3, 0.0362],
    [0.45, 0.0362],
    [0.58, 0.0392],
    [0.7, 0.0392],
    [0.8, 0.035],
    [0.9, 0.025],
    [0.97, 0.0125],
    [1, 0],
  ],
  ZB = [
    [0, 0.002],
    [0.06, 0.004],
    [0.16, 0.017],
    [0.3, 0.0345],
    [0.45, 0.044],
    [0.62, 0.0485],
    [0.78, 0.045],
    [0.9, 0.032],
    [0.97, 0.0165],
    [1, 0],
  ];
const G = (x, s) => Math.exp((-x * x) / (s * s)),
  PAIR = (x, c, s) => G(Math.abs(x) - c, s);
export const FACES = {
  m: { jaw: 1, brow: 1, nose: 1, lip: 1, eye: 1, wide: 1 },
  f: { jaw: 0.87, brow: 0.25, nose: 0.78, lip: 1.35, eye: 1.1, wide: 0.97 },
  c: { jaw: 0.86, brow: 0.1, nose: 0.55, lip: 1.1, eye: 1.2, wide: 1.04, soft: 1 },
};
// a spot of the head: angle t (0 = front, + to his left), height h, off = how far above the skin
export function skull(t, h, F = FACES.m, off = 0, plain = false) {
  const sn = Math.sin(t),
    cs = Math.cos(t),
    jw = mixf(F.jaw, 1, ss(0.02, 0.42, h));
  let W = tab(WD, h) * jw * F.wide,
    f = tab(ZF, h) * (F.soft ? 1.0 : 1),
    b = tab(ZB, h);
  if (F.soft) {
    W += 0.0035 * G(h - 0.27, 0.14);
    f += 0.001 * G(h - 0.27, 0.12);
  }
  const e = cs > 0 ? 0.84 : 0.96;
  let x = Math.sign(sn) * Math.pow(Math.abs(sn), e) * W,
    z = cs > 0 ? Math.pow(cs, e) * f : -Math.pow(-cs, e) * b;
  if (!plain && cs > -0.1) {
    const k = ss(-0.1, 0.35, cs),
      a = x;
    let d = 0; // what a face is made of
    const r = clamp((h - 0.3) / (0.53 - 0.3), 0, 1),
      top = h > 0.53 ? G(h - 0.53, 0.05) : 1,
      bot = h < 0.335 ? G(h - 0.335, 0.034) : 1;
    d += F.nose * (0.003 + 0.0104 * Math.pow(1 - r, 1.1)) * G(a, 0.0036 + 0.0022 * (1 - r)) * top * bot;
    d += F.nose * 0.0028 * PAIR(a, 0.0058, 0.0028) * G(h - 0.326, 0.024); // nose and its wings
    d -= 0.005 * PAIR(a, 0.0152, 0.0074) * G(h - 0.497, 0.05);
    d += 0.0024 * PAIR(a, 0.0155, 0.0052) * G(h - 0.492, 0.026);
    d += 0.0027 * F.brow * PAIR(a, 0.014, 0.0115) * G(h - 0.582, 0.03);
    d += 0.0006 * F.brow * G(a, 0.01) * G(h - 0.575, 0.03); // sockets, balls, brows
    d += 0.0024 * PAIR(a, 0.0215, 0.0085) * G(h - 0.4, 0.062);
    d -= 0.0016 * PAIR(a, 0.0205, 0.007) * G(h - 0.235, 0.07); // cheekbones
    d += 0.001 * F.lip * G(a, 0.0078) * G(h - 0.208, 0.012);
    d += 0.0014 * F.lip * G(a, 0.0068) * G(h - 0.17, 0.013);
    d -= 0.0011 * G(a, 0.01) * G(h - 0.189, 0.0075);
    d -= 0.002 * G(a, 0.011) * G(h - 0.118, 0.024);
    d += 0.0026 * G(a, 0.0095) * G(h - 0.05, 0.04) * (F.soft ? 0.5 : 1);
    d -= 0.001 * PAIR(a, 0.0125, 0.004) * G(h - 0.19, 0.03);
    z += d * k;
  }
  const y = CH + h * HH;
  if (off) {
    const ny = (h - 0.5) * 1.5,
      l = Math.hypot(sn, ny, cs);
    x += (sn / l) * off;
    z += (cs / l) * off;
    return [x, y + (ny / l) * off, z - 0.003];
  }
  return [x, y, z - 0.003];
}
const cols = (n) => {
  const L = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1;
    L.push(Math.sign(t) * PI * (0.5 * Math.abs(t) + 0.5 * Math.pow(Math.abs(t), 2.6)));
  }
  return L;
};
const headScale = (o) => o.k || 1;
const shift = (p, k) => (k === 1 ? p : [p[0] * k, CH - 0.006 + (p[1] - CH + 0.006) * k, p[2] * k]);
export const faceUv =
  (F) =>
  (x, y, z, k = 1) => [
    0.5 + clamp(x / k / (0.09 * (F?.wide || 1)), -0.5, 0.5) * (z < -0.012 ? 1.2 : 1),
    ((y - CH + 0.006) / k - 0.006 + 0) / HH / 1.1 + 0.0454,
  ];
// o: face 'm' 'f' 'c', k (size), hair 'short' 'bowl' 'long' 'bun' 'braids' 'bald' '', beard: list of [kind, only], covered (no ears and no hair below a cap)
export function head(S, o = {}) {
  const q = S.q,
    F = FACES[o.face || 'm'],
    k = headScale(o);
  S.use(1, 3, '#ffffff', 13, { ao: 0.8 });
  const nw = (x, y) => [ss(0.655, 0.694, y), 0, 0, 0];
  const f = o.face !== 'm' && o.face;
  S.loft(
    [
      [0.656, f ? 0.024 : 0.03, 0.024, 0.03, 0, -0.003],
      [0.674, f ? 0.0205 : 0.025, 0.0215, 0.0255, 0, -0.005],
      [0.69, f ? 0.0195 : 0.024, 0.0205, 0.0245, 0, -0.006],
      [0.71, f ? 0.0205 : 0.025, 0.0185, 0.0255, 0, -0.009],
    ],
    [5, 7, 9, 12][q],
    { w: nw, more: 0 },
  );
  const nu = [8, 14, 24, 36][q],
    H =
      q === 2
        ? [-0.012, 0.02, 0.07, 0.13, 0.165, 0.189, 0.212, 0.25, 0.3, 0.33, 0.385, 0.45, 0.497, 0.54, 0.585, 0.64, 0.75, 0.86, 0.94, 1]
        : q > 2
          ? [
              -0.012, 0.0, 0.03, 0.065, 0.1, 0.135, 0.165, 0.189, 0.212, 0.24, 0.27, 0.3, 0.325, 0.35, 0.385, 0.42, 0.455, 0.49, 0.52, 0.55, 0.582,
              0.62, 0.68, 0.75, 0.82, 0.88, 0.93, 0.97, 1,
            ]
          : q
            ? [-0.01, 0.05, 0.13, 0.19, 0.26, 0.325, 0.4, 0.49, 0.58, 0.7, 0.82, 0.92, 1]
            : [0, 0.12, 0.32, 0.55, 0.8, 1],
    TT = cols(nu),
    uv = faceUv(F);
  S.use(1, 3, o.face && o.face !== 'm' ? [1, 1, 0.97] : [1, 1, 1], 8);
  S.grid(
    nu,
    H.length - 1,
    (i, j) =>
      shift(j === 0 && q ? ((p) => [p[0] * 0.62, p[1] + 0.001, p[2] * 0.62 - 0.004])(skull(TT[i], 0, F)) : skull(TT[i], Math.max(0, H[j]), F), k),
    {
      close: true,
      uv: (x, y, z) => uv(x, y, z, k),
      ao: (x, y, z) => {
        const h = ((y - CH + 0.006) / k - 0.006) / HH;
        return (
          (0.72 + 0.28 * ss(-0.02, 0.1, h)) *
          (1 - 0.3 * PAIR(x / k, 0.0145, 0.006) * G(h - 0.53, 0.028)) *
          (1 - 0.1 * G(x / k, 0.008) * G(h - 0.285, 0.016))
        );
      },
      w: (x, y, z) => {
        const h = ((y - CH + 0.006) / k - 0.006) / HH;
        return [
          1,
          G(x / k, 0.009) * G(h - 0.38, 0.1) * ss(0, 0.02, z),
          ss(0.3, 0.05, h) * ss(0.0, 0.012, Math.abs(x)),
          PAIR(x / k, 0.022, 0.011) * G(h - 0.33, 0.13),
        ];
      },
    },
  );
  if (!o.covered && q)
    for (const s of [-1, 1]) {
      S.use(1, 3, '#ffffff', 13, { ao: 0.9 });
      const n = q > 1 ? 8 : 5;
      S.grid(
        n,
        q > 1 ? 3 : 2,
        (i, j) => {
          const a = (i / n) * 2 * PI,
            r = (q > 1 ? [1, 1.06, 0.8, 0.3] : [1, 1, 0.25])[j],
            out = (q > 1 ? [0.001, 0.0052, 0.006, 0.003] : [0, 0.0052, 0.004])[j];
          return shift(
            [
              s * (0.0318 * F.wide + out + 0.0022 * Math.max(0, -Math.sin(a))),
              CH + HH * 0.455 + Math.cos(a) * 0.0118 * r * (1 + 0.12 * Math.cos(a)),
              -0.0055 - s * 0 + Math.sin(a) * -0.0068 * r - 0.002,
            ],
            k,
          );
        },
        { close: true, flip: s > 0, w: () => [1, 0, 0, 0], ao: (x, y, z, i, j) => (j > 1 ? 0.72 : 1), uv: () => [8 + 96, 0] },
      );
    }
  if (o.hair) hair(S, o.hair, o);
  for (const [b, only] of o.beard || []) beard(S, b, only, o);
}
// hair: a skin over the skull that dives under it where the hair ends
export function hair(S, kind, o = {}) {
  const q = S.q,
    F = FACES[o.face || 'm'],
    k = headScale(o),
    only = o.hairOnly || 0;
  if (kind === 'bald') {
    S.use(1, 4, '#ffffff', 2, { only, ao: 0.9 });
  }
  const cap = {
    short: [0.4, 0.0062, 0],
    crop: [0.42, 0.0045, 0],
    bowl: [0.3, 0.0095, 1],
    bun: [0.33, 0.0065, 0],
    braids: [0.33, 0.0065, 0],
    long: [-0.1, 0.01, 0],
    bald: [0.36, 0.005, 2],
  }[kind];
  if (!cap) return;
  const [low, th, mode] = cap;
  const nu = [8, 14, 20, 28][q],
    nv = [4, 6, 8, 12][q],
    T = cols(nu);
  S.use(1, 4, '#ffffff', 2, { only });
  const line = (t) => {
    const a = Math.abs(t);
    return mode === 1
      ? a < 1.15
        ? 0.7
        : mixf(0.7, low, ss(1.15, 1.75, a))
      : kind === 'long'
        ? a < 0.9
          ? 0.83 - 0.05 * a
          : mixf(0.8, low, ss(0.9, 1.55, a))
        : a < 0.55
          ? 0.835 - 0.06 * G(a - 0.5, 0.2)
          : a < 1.35
            ? mixf(0.8, 0.52, ss(0.55, 1.25, a))
            : mixf(0.52, low, ss(1.35, 2.1, a));
  };
  S.grid(
    nu,
    nv,
    (i, j) => {
      const t = T[i],
        l = line(t) + (q > 1 && !o.under && i % nu ? 0.03 * (Math.sin(i * 5.3) + 0.6 * Math.sin(i * 2.1 + 1)) : 0),
        u = j / nv,
        h = o.under ? mixf(Math.min(l, 0.66), o.under > 1 ? 0.86 : 0.74, u) : mixf(l, 1, Math.pow(u, 0.8));
      let d = th * (0.55 + 0.45 * ss(0, 0.25, u)) * (1 + 0.16 * Math.sin(t * 9 + h * 7) + 0.12 * Math.sin(t * 17 - h * 11));
      if (j === 0 || (o.under && j === nv)) d = -0.0015;
      if (o.under) d = Math.min(d, 0.0045);
      if (mode === 2) d *= 1 - ss(0.62, 0.74, h) * 1.6;
      const p = skull(t, clamp(h, 0, 1), F, d, true);
      if (h < 0) p[1] = CH + h * HH;
      if (kind === 'long' && h < 0.3) {
        const s = ss(0.3, -0.1, h);
        p[0] *= 1 + 0.12 * s;
        p[2] = Math.min(p[2], -0.012 * s + p[2] * (1 - s)) - 0.004 * s;
      }
      if (j === nv && !o.under) ((p[0] = 0), (p[2] = -0.003));
      return shift(p, k);
    },
    {
      close: true,
      w: (x, y) => [y < 0.7 ? ss(0.64, 0.71, y) : 1, 0, 0, 0],
      ao: (x, y, z, i, j) => 0.7 + 0.3 * ss(0, 0.35, j / nv),
      uv: (x, y, z, i, j) => [8 + (i / nu) * 0.24, y],
    },
  );
  if (kind === 'bun' && q)
    S.ball(0, CH + HH * 0.62 * k, -0.056 * k, 0.019 * k, 0.018 * k, 0.017 * k, q > 1 ? 10 : 6, q > 1 ? 7 : 4, {
      w: () => [1, 0, 0, 0],
      ao: () => 0.92,
      uv: (x, y, z) => [8 + Math.atan2(y - CH - HH * 0.62 * k, x) * 0.03, z],
    });
  if (kind === 'braids' && q)
    for (const s of [-1, 1])
      S.tube(
        Array.from({ length: q > 1 ? 9 : 5 }, (_, i) => {
          const u = i / (q > 1 ? 8 : 4);
          return [
            s * (0.0275 * k + 0.026 * ss(0, 0.55, u)),
            CH + HH * 0.56 * k - 0.185 * u * k,
            -0.024 + 0.058 * ss(0.05, 0.8, u),
            (i ? 0.0092 - 0.004 * u : 0.003) * (1 + 0.2 * Math.cos(i * PI)) * k,
          ];
        }),
        q > 1 ? 6 : 4,
        { w: (x, y) => [ss(0.6, 0.7, y), 0, 0, 0], uv: (x, y, z, i, j) => [8 + i * 0.008, j * 0.01] },
      );
}
export function beard(S, kind, only = 0, o = {}) {
  const q = S.q,
    F = FACES[o.face || 'm'],
    k = headScale(o);
  if (!q && kind === 'stubble') return;
  const [low, th, len] = {
    short: [-0.02, 0.0045, 0],
    full: [-0.1, 0.0085, 0.1],
    long: [-0.1, 0.01, 0.55],
    fork: [-0.1, 0.0095, 0.42],
    mous: [0.2, 0.004, 0],
  }[kind];
  const nu = [5, 10, 14, 20][q],
    nv = [3, 5, 6, 8][q];
  S.use(1, 4, '#ffffff', 2, { only, ao: 0.94 });
  if (kind === 'mous') {
    if (q > 1)
      for (const s of [-1, 1])
        S.tube(
          [
            [0, 0.7 + 0.0185, 0.039, 0.0022],
            [s * 0.006, 0.7125 + 0.006, 0.0385, 0.003],
            [s * 0.0115, 0.7125 + 0.003, 0.0345, 0.0024],
            [s * 0.015, 0.707, 0.03, 0.0006],
          ].map((p) => [...shift(p, k), p[3] * k]),
          5,
          { w: () => [1, 0, 0.3, 0] },
        );
    return;
  }
  S.grid(
    nu,
    nv,
    (i, j) => {
      const t = ((i / nu) * 2 - 1) * 1.62,
        a = Math.abs(t),
        u = j / nv,
        top = a < 0.3 ? 0.15 : a < 0.75 ? mixf(0.15, 0.265, ss(0.3, 0.55, a)) : mixf(0.265, 0.46, ss(0.75, 1.5, a)),
        h = mixf(low, top + (q > 1 && i % nu ? 0.018 * Math.sin(i * 4.7) : 0), u),
        edge = Math.min(1, Math.min(u * 3 + (len ? 1 : 0.0), (1 - u) * 3.2)) * ss(1.62, 1.3, a);
      const p = skull(t, Math.max(h, 0), F, th * edge * (1 + 0.15 * Math.sin(t * 13 + u * 5)) - 0.0012 * (1 - edge), false);
      if (h < 0) p[1] = CH + h * HH;
      if (len) {
        const s = ss(0.55, 0, u),
          f = ss(1.35, 0.2, a);
        p[1] -= len * HH * s * s * f * (kind === 'fork' ? 0.8 + 0.35 * Math.abs(Math.sin(t * 3)) : 1) * (q > 1 ? 1 + 0.13 * Math.sin(i * 4.3) : 1);
        p[0] *= 1 - 0.35 * s * f;
        p[2] += 0.004 * s;
      }
      return shift(p, k);
    },
    {
      w: (x, y) => [1, 0, 0.5 * ss(CH + 0.03, CH, y), 0],
      ao: (x, y, z, i, j) => 0.75 + 0.25 * ss(0, 0.4, 1 - j / nv),
      uv: (x, y, z, i, j) => [8 + (i / nu) * 0.13, y],
    },
  );
}
// a cap, coif or hood: a skin over the skull, open in front from the angle `open(h)`. h0..h1, off = distance (a number or a function of t, h)
export function shell(S, o) {
  const q = S.q,
    F = FACES[o.face || 'm'],
    k = headScale(o),
    nu = o.nu || [7, 12, 18, 24][q],
    nv = o.nv || [4, 6, 8, 11][q],
    O = typeof o.off === 'function' ? o.off : () => o.off;
  const op = o.open || (() => 0);
  S.grid(
    nu,
    nv,
    (i, j) => {
      const u = j / nv,
        h = mixf(o.h0, o.h1 ?? 1, o.even ? u : Math.pow(u, 0.85)),
        a = op(h),
        s = (i / nu) * 2 - 1,
        t = PI + s * (PI - a);
      const p = skull(t, clamp(h, 0, 1), F, O(t, h), true);
      if (h < 0) p[1] = CH + h * HH;
      if ((o.h1 ?? 1) >= 1 && j === nv) {
        p[0] = 0;
        p[2] = -0.003;
      }
      return shift(o.bend ? o.bend(p, t, h) : p, k);
    },
    {
      close: !o.open,
      w: o.w || ((x, y) => [ss(0.655, 0.7, y), 0, 0, 0]),
      ao: o.ao || ((x, y) => 0.8 + 0.2 * ss(0.7, 0.74, y)),
      inside: o.inside && q > 0,
      ...(o.uv ? { uv: o.uv } : {}),
    },
  );
  return S;
}
