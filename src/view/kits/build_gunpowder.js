// Buildings of the gunpowder age, and the building tools the industrial and world war kits share (Maker, style, lot, roof ...).
// make(k, look) -> { body, far, parts, lights, smoke }. k = which variant (0..), look = { region, c1, c2, stone, timber, roof }: the region sets
// roofs, colours and ornaments (REGIONS below), the other fields change one colour and may be a name from kit.js or a '#hex'.
// Geometry is ready for mat({}) of gl.js: position, normal, uv in tiles, colour, mt; corners are not shared (weld() may do that).
// A material here is a string '#colour|surface|scale': the surface numbers of gl.js; stone at scale 2.4 is as fine as brick.
import * as THREE from 'three';
const PI = Math.PI,
  H = PI / 2,
  Q = Math.SQRT2;
export { PI, H };
const NAMES = {
  stone: { honey: '#c4aa82', grey: '#a19d94', white: '#d8d1c2', red: '#ab7058', dark: '#686d77' },
  timber: { oak: '#775940', pine: '#ab8a62', black: '#3d352e' },
  roof: { clay: '#b0603f', slate: '#526478', moss: '#63704e', straw: '#a08358', plum: '#6d4559', copper: '#619586' },
  cloth: {
    crimson: '#a52a2a',
    gold: '#e0a72c',
    navy: '#26447a',
    forest: '#2f6039',
    white: '#ece4d0',
    black: '#26232a',
    teal: '#2b858a',
    orange: '#d06a22',
    violet: '#643f88',
    sky: '#6fa9d0',
    rose: '#c5657a',
    sand: '#c4ad7d',
  },
};
const hex = (t, v, d) => (!v ? d : v[0] === '#' ? v : NAMES[t][v] || d);
const cols = new Map(),
  mats = new Map(),
  colour = (h) => {
    let c = cols.get(h);
    if (!c) {
      const k = new THREE.Color(h);
      cols.set(h, (c = [k.r, k.g, k.b]));
    }
    return c;
  },
  surface = (m) => {
    let q = mats.get(m);
    if (!q) {
      const [h, s, k] = m.split('|');
      mats.set(m, (q = { c: colour(h), mt: +(s || 0), k: +(k || 1) }));
    }
    return q;
  };
export const IRON = '#3a4044|9',
  STEEL = '#8d979c|9',
  DARK = '#1c1815|0',
  GOLD = '#c29a45|9',
  BRASS = '#a5814a|9',
  EARTH = '#6f5a3c|8',
  GRASS = '#5a6a3a|8',
  COAL = '#24221f|10',
  WOOD = '#8a6440|1',
  LAMP = '#ffd890|11',
  CANVAS = '#cbbd96|6',
  GLASS = '#ffffff|11';
// ---------------------------------------------------------------- Maker: writes triangles. y is up, the front is +z.
export class Maker {
  constructor(far = false, seed = 1, eco = 0) {
    this.far = far;
    this.eco = eco; // 0 to 3: how much small work is left out to stay in the budget
    this.ch = [];
    this.parts = [];
    this.lights = [];
    this.smoke = [];
    this.M = new THREE.Matrix4();
    this.s = (seed * 7919 + 13) % 2147483647;
    for (let i = 0; i < 3; i++) this.r();
  }
  r() {
    return (this.s = (this.s * 16807) % 2147483647) / 2147483647;
  }
  // everything fn draws stands at x y z, turned by ry (then rx, rz)
  at(x, y, z, ry, fn, rx = 0, rz = 0) {
    const o = this.M;
    this.M = o.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry || 0, rz, 'YXZ')).setPosition(x, y, z));
    fn(this);
    this.M = o;
    return this;
  }
  p(x, y, z) {
    const e = this.M.elements;
    return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
  }
  light(x, y, z, k = 0.6) {
    this.lights.push({ at: this.p(x, y, z), k });
  }
  puff(x, y, z, k = 1) {
    this.smoke.push({ at: this.p(x, y, z), k });
  }
  chunk(m, j = 0.04) {
    const q = surface(m),
      k = 1 + (this.r() - 0.5) * 2 * j;
    const c = {
      P: [],
      N: [],
      U: [],
      c: q.c.map((v) => v * k),
      mt: q.mt,
      k: q.k,
      ou: q.mt === 11 ? 4 + ((this.r() * 90) | 0) : this.r() * 4,
      ov: q.mt === 11 ? 4 : 0,
      area: 0,
    };
    this.ch.push(c);
    return c;
  }
  tri(c, a, b, d, na, nb, nd, ua, ub, ud) {
    const e = this.M.elements;
    for (const [p, n, u] of [
      [a, na, ua],
      [b, nb, ub],
      [d, nd, ud],
    ]) {
      c.P.push(
        e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12],
        e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13],
        e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14],
      );
      c.N.push(e[0] * n[0] + e[4] * n[1] + e[8] * n[2], e[1] * n[0] + e[5] * n[1] + e[9] * n[2], e[2] * n[0] + e[6] * n[1] + e[10] * n[2]);
      c.U.push(c.ou + u[0] * c.k, c.ov + u[1] * c.k);
    }
  }
  // a flat shape, corners seen anticlockwise from outside. Texture: v runs up the slope, rot lays it on its side
  face(c, pts, rot = 0, uv) {
    let nx = 0,
      ny = 0,
      nz = 0;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i],
        b = pts[(i + 1) % n];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    const N = [nx / l, ny / l, nz / l];
    c.area += l / 2;
    let t = Math.abs(N[1]) > 0.999 ? [1, 0, 0] : [N[2], 0, -N[0]];
    const tl = Math.hypot(...t);
    t = t.map((v) => v / tl);
    const b = [N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0]],
      u =
        uv ||
        pts.map((p) => {
          const x = p[0] * t[0] + p[2] * t[2],
            y = p[0] * b[0] + p[1] * b[1] + p[2] * b[2];
          return rot ? [y, x] : [x, y];
        });
    let T = null;
    if (n > 4) {
      const f = pts.map((p) => new THREE.Vector2(p[0] * t[0] + p[2] * t[2], p[0] * b[0] + p[1] * b[1] + p[2] * b[2]));
      T = THREE.ShapeUtils.triangulateShape(f, []);
    } else
      T =
        n === 3
          ? [[0, 1, 2]]
          : [
              [0, 1, 2],
              [0, 2, 3],
            ];
    for (const [i, j, k] of T) {
      const A = pts[i],
        B = pts[j],
        C = pts[k];
      const x = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]),
        y = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]),
        z = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]),
        d = x * N[0] + y * N[1] + z * N[2];
      if (Math.abs(d) < 1e-9) continue;
      d > 0 ? this.tri(c, A, B, C, N, N, N, u[i], u[j], u[k]) : this.tri(c, A, C, B, N, N, N, u[i], u[k], u[j]);
    }
  }
  poly(pts, m, o = {}) {
    this.face(this.chunk(m, o.j), pts, o.rot, o.uv);
  }
  // a plate on a wall that looks along +z
  plate(x, y, w, h, m, z = 0.02, o = {}) {
    const a = x - w / 2,
      b = x + w / 2;
    this.poly(
      [
        [a, y, z],
        [b, y, z],
        [b, y + h, z],
        [a, y + h, z],
      ],
      m,
      o,
    );
  }
  // box: x z in the middle, y at the bottom. f = which faces: f b l r t u (under)
  box(x, y, z, w, h, d, m, o = {}) {
    if (w < 0.002 || h < 0.002 || d < 0.002) return;
    const c = this.chunk(m, o.j),
      f = o.f || 'fblrt',
      a = x - w / 2,
      b = x + w / 2,
      e = z - d / 2,
      g = z + d / 2,
      t = y + h,
      k = o.in || 0; // smaller at the top by k on every side
    const long = o.rot ?? 0,
      A = [
        [a, y, g],
        [b, y, g],
        [b, y, e],
        [a, y, e],
      ],
      B = [
        [a + k, t, g - k],
        [b - k, t, g - k],
        [b - k, t, e + k],
        [a + k, t, e + k],
      ];
    if (f.includes('f')) this.face(c, [A[0], A[1], B[1], B[0]], long);
    if (f.includes('r')) this.face(c, [A[1], A[2], B[2], B[1]], long);
    if (f.includes('b')) this.face(c, [A[2], A[3], B[3], B[2]], long);
    if (f.includes('l')) this.face(c, [A[3], A[0], B[0], B[3]], long);
    if (f.includes('t')) this.face(c, B, long);
    if (f.includes('u')) this.face(c, [A[3], A[2], A[1], A[0]], long);
  }
  // round (or many sided) body from [radius, height] pairs, bottom to top. flat: edges stay sharp. a0 a1: only a part of the circle
  lathe(x, y, z, pr, n, m, o = {}) {
    if (this.far && n > 6) n = Math.max(5, Math.ceil(n / 2.4));
    else if (this.eco && n > 7) n = Math.max(7, Math.round(n * [1, 0.85, 0.7, 0.6][this.eco]));
    const c = this.chunk(m, o.j),
      flat = o.flat ?? n < 7,
      a0 = o.a0 ?? 0,
      a1 = o.a1 ?? 2 * PI,
      S = [];
    for (let j = 0; j <= n; j++) {
      const q = a0 + ((a1 - a0) * j) / n + (o.a0 === undefined && flat ? PI / n : 0);
      S.push([Math.sin(q), Math.cos(q), q]);
    }
    const R0 = Math.max(...pr.map((p) => p[0]));
    let up = 0;
    const N = pr.slice(1).map((b, i) => {
      const a = pr[i],
        dr = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l, l];
    });
    for (let i = 0; i < pr.length - 1; i++) {
      const [r0, y0] = pr[i],
        [r1, y1] = pr[i + 1];
      let A = N[i],
        B = N[i];
      if (o.soft) {
        const mean = (p, q) => {
          if (!p || !q || p[0] * q[0] + p[1] * q[1] < 0.5) return null;
          const l = Math.hypot(p[0] + q[0], p[1] + q[1]);
          return [(p[0] + q[0]) / l, (p[1] + q[1]) / l];
        };
        A = mean(N[i - 1], N[i]) || A;
        B = mean(N[i], N[i + 1]) || B;
      }
      for (let j = 0; j < n; j++) {
        const s = S[j],
          t = S[j + 1],
          P = (q, r, h) => [x + q[0] * r, y + h, z + q[1] * r];
        const a = P(s, r0, y0),
          b = P(t, r0, y0),
          d = P(t, r1, y1),
          e = P(s, r1, y1);
        if (flat) {
          const w = [a, b, d, e].filter((p, i, l) => !l.some((q, k) => k < i && Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-5));
          if (w.length > 2) this.face(c, w);
          continue;
        }
        const nn = (q, v) => [q[0] * v[0], v[1], q[1] * v[0]],
          u0 = s[2] * R0,
          u1 = t[2] * R0,
          v0 = up,
          v1 = up + N[i][2];
        c.area += ((r0 + r1) / 2) * (t[2] - s[2]) * N[i][2];
        if (r0 > 1e-5)
          this.tri(c, a, b, r1 > 1e-5 ? d : e, nn(s, A), nn(t, A), nn(r1 > 1e-5 ? t : s, B), [u0, v0], [u1, v0], [r1 > 1e-5 ? u1 : u0, v1]);
        if (r1 > 1e-5) this.tri(c, a, d, e, nn(s, A), nn(t, B), nn(s, B), [u0, v0], [u1, v1], [u0, v1]);
      }
      up += N[i][2];
    }
  }
  cyl(x, y, z, r0, r1, h, n, m, o = {}) {
    this.lathe(
      x,
      y,
      z,
      o.cap === 0
        ? [
            [r0, 0],
            [r1, h],
          ]
        : [
            [r0, 0],
            [r1, h],
            [0, h],
          ],
      n,
      m,
      o,
    );
  }
  // a bar from p to q, four sides, no ends
  bar(p, q, w, m, o = {}) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      l = Math.hypot(...d);
    if (l < 1e-4) return;
    const D = d.map((v) => v / l);
    let t = Math.abs(D[1]) > 0.98 ? [1, 0, 0] : [D[2], 0, -D[0]];
    const tl = Math.hypot(...t);
    t = t.map((v) => v / tl);
    const b = [D[1] * t[2] - D[2] * t[1], D[2] * t[0] - D[0] * t[2], D[0] * t[1] - D[1] * t[0]],
      c = this.chunk(m, o.j),
      k = w / 2,
      g = (o.h || w) / 2,
      thin = w < 0.16 && !o.cap && !o.h, // nobody sees that a thin bar has three sides
      C = thin
        ? [
            [-k, -g],
            [k, -g],
            [0, g],
          ]
        : [
            [-k, -g],
            [k, -g],
            [k, g],
            [-k, g],
          ],
      P = (e, i) => [0, 1, 2].map((a) => e[a] + t[a] * C[i][0] + b[a] * C[i][1]);
    for (let i = 0; i < C.length; i++) {
      const j = (i + 1) % C.length;
      const wd = i % 2 ? 2 * g : 2 * k;
      this.face(c, [P(p, i), P(p, j), P(q, j), P(q, i)], 0, [
        [0, 0],
        [wd, 0],
        [wd, l],
        [0, l],
      ]);
    }
    if (o.cap) {
      this.face(
        c,
        [0, 1, 2, 3].map((i) => P(q, i)),
      );
      this.face(
        c,
        [3, 2, 1, 0].map((i) => P(p, i)),
      );
    }
  }
  // a shape in x y, from z0 (back) to z1 (front)
  slab(pts, z0, z1, m, o = {}) {
    const c = this.chunk(m, o.j),
      n = pts.length;
    this.face(
      c,
      pts.map((p) => [p[0], p[1], z1]),
    );
    if (!o.noback) this.face(c, pts.map((p) => [p[0], p[1], z0]).reverse());
    if (!o.flat)
      for (let i = 0; i < n; i++) {
        const a = pts[i],
          b = pts[(i + 1) % n];
        if (o.skip?.(a, b)) continue;
        this.face(c, [
          [b[0], b[1], z1],
          [a[0], a[1], z1],
          [a[0], a[1], z0],
          [b[0], b[1], z0],
        ]);
      }
  }
  // a section [out, y] (from the outside foot over the top to the inside foot) pushed along a line of [x, z]; out is to the right of the way
  sweep(path, sec, m, o = {}) {
    const n = path.length,
      L = o.loop,
      D = [];
    for (let i = 0; i < n; i++) {
      const p = path[i],
        a = i ? path[i - 1] : L ? path[n - 1] : null,
        b = i < n - 1 ? path[i + 1] : L ? path[0] : null;
      const dir = (u, v) => {
        const l = Math.hypot(v[0] - u[0], v[1] - u[1]);
        return [(v[0] - u[0]) / l, (v[1] - u[1]) / l];
      };
      const d0 = a ? dir(a, p) : dir(p, b),
        d1 = b ? dir(p, b) : d0,
        n0 = [-d0[1], d0[0]],
        n1 = [-d1[1], d1[0]];
      const k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
      D.push([(n0[0] + n1[0]) / k, (n0[1] + n1[1]) / k]);
    }
    const P = (i, s) => [path[i][0] + D[i][0] * s[0], s[1], path[i][1] + D[i][1] * s[0]];
    const ms = Array.isArray(m) ? m : null;
    for (let i = 0; i < (L ? n : n - 1); i++) {
      const j = (i + 1) % n;
      let c = ms ? null : this.chunk(m, o.j);
      for (let q = 0; q < sec.length - 1; q++) {
        if (ms) {
          if (!ms[q]) continue;
          c = this.chunk(ms[q], o.j);
        }
        const A = P(i, sec[q]),
          B = P(j, sec[q]),
          C = P(j, sec[q + 1]),
          E = P(i, sec[q + 1]);
        this.face(c, [A, B, C, E]);
      }
    }
    if (!L && o.caps !== 0) {
      const c = this.chunk(o.end || (ms ? ms[0] : m));
      this.face(
        c,
        sec.map((s) => P(0, s)),
      );
      this.face(c, sec.map((s) => P(n - 1, s)).reverse());
    }
  }
  part(id, kind, at, axis, fn, o = {}) {
    const m = new Maker(this.far, id.length * 31 + 7, this.eco);
    fn(m);
    const q = this.p(...at),
      R = this.M.clone().setPosition(0, 0, 0),
      one = m.geo();
    one.applyMatrix4(R);
    let ax = axis;
    if (axis !== 'y') {
      const v = new THREE.Vector3(axis === 'x' ? 1 : 0, 0, axis === 'z' ? 1 : 0).applyMatrix4(R);
      ax = Math.abs(v.x) > Math.abs(v.z) ? 'x' : 'z';
    }
    this.parts.push({ id, geo: one, at: q, axis: ax, kind, ...o });
    if (this.far)
      for (const c of m.ch) {
        const G = R.clone().setPosition(...q).elements,
          P = c.P,
          N = c.N;
        for (let i = 0; i < P.length; i += 3) {
          const [x, y, z] = [P[i], P[i + 1], P[i + 2]],
            [a, b, d] = [N[i], N[i + 1], N[i + 2]];
          for (let r = 0; r < 3; r++) {
            P[i + r] = G[r] * x + G[4 + r] * y + G[8 + r] * z + G[12 + r];
            N[i + r] = G[r] * a + G[4 + r] * b + G[8 + r] * d;
          }
        }
        this.ch.push(c);
      }
  }
  size() {
    return (this.ch.reduce((a, c) => a + c.P.length / 9, 0) + this.parts.reduce((a, p) => a + p.geo.attributes.position.count / 3, 0)) | 0;
  }
  geo(cap = 1e9) {
    let l = this.ch.filter((c) => c.P.length);
    let n = 0;
    for (const c of l) n += c.P.length / 9;
    if (n > cap) {
      n = 0;
      // the largest shapes stay; windows count for more, so a front never goes blind
      l = l
        .map((c, i) => [c, (c.area * (c.mt === 11 ? 8 : 1)) / Math.sqrt(c.P.length / 9), i])
        .sort((a, b) => b[1] - a[1] || a[2] - b[2])
        .filter(([c]) => (n + c.P.length / 9 <= cap ? ((n += c.P.length / 9), true) : false))
        .map((a) => a[0]);
    }
    const P = new Float32Array(n * 9),
      N = new Float32Array(n * 9),
      U = new Float32Array(n * 6),
      C = new Float32Array(n * 9),
      T = new Float32Array(n * 3);
    let i = 0;
    for (const c of l) {
      P.set(c.P, i * 3);
      N.set(c.N, i * 3);
      U.set(c.U, i * 2);
      for (let q = 0; q < c.P.length / 3; q++) {
        C.set(c.c, (i + q) * 3);
        T[i + q] = c.mt;
      }
      i += c.P.length / 3;
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a, z] of [
      ['position', P, 3],
      ['normal', N, 3],
      ['uv', U, 2],
      ['color', C, 3],
      ['mt', T, 1],
    ])
      g.setAttribute(k, new THREE.BufferAttribute(a, z));
    if (n) g.computeBoundingSphere();
    return g;
  }
}
// ---------------------------------------------------------------- the eight regions
export const REGIONS = {
  mountain: {
    stone: '#99958b',
    brick: '#8d7565',
    plaster: ['#ddd5c3', '#cfc3a8', '#d9cdb6'],
    timber: '#6e4c31',
    roof: '#58626e|5',
    roof2: '#6f5a49|5',
    pitch: 0.72,
    ov: 0.34,
    form: 'gable',
    gable: 'wood',
    arch: 0,
    shut: '#3f6b4a',
    top: 'spire',
    dome: '#58626e|5',
    upper: 'planks',
    trim: '#ada48f',
  },
  coast: {
    stone: '#cbbd9f',
    brick: '#a4705a',
    plaster: ['#dfd8c8', '#d6b692', '#d5c794', '#aebfbf', '#cfa694'],
    timber: '#8a6a48',
    roof: '#ad6a48|5',
    roof2: '#b98058|5',
    pitch: 0.42,
    ov: 0.2,
    form: 'hip',
    gable: 'curve',
    arch: 1,
    shut: '#2f7390',
    top: 'cupola',
    dome: '#ad6a48|5',
    upper: '',
    trim: '#d8d0bd',
  },
  forest: {
    stone: '#858572',
    brick: '#8a543e',
    plaster: ['#e6dbba', '#d9c89c', '#cfd0ac'],
    timber: '#4b3525',
    roof: '#5f6d47|5',
    roof2: '#75604a|5',
    pitch: 1.12,
    ov: 0.24,
    form: 'gable',
    gable: 'frame',
    arch: 0,
    shut: '#7a3a2a',
    top: 'spire',
    dome: '#5f6d47|5',
    upper: 'frame',
    trim: '#4b3525',
  },
  plains: {
    stone: '#ab9b7d',
    brick: '#97604c',
    plaster: ['#d9c79f', '#cfb184', '#dcd2b8'],
    timber: '#7b5836',
    roof: '#94614c|5',
    roof2: '#7d6a55|5',
    pitch: 0.95,
    ov: 0.12,
    form: 'gable',
    gable: 'step',
    arch: 0,
    shut: '#8c3b2e',
    top: 'bell',
    dome: '#547064|9',
    upper: '',
    trim: '#cfc2a4',
  },
  desert: {
    stone: '#d4b47f',
    brick: '#c98f5e',
    plaster: ['#e8ca98', '#deb27d', '#f0dfbd', '#d99e74'],
    timber: '#7d5533',
    roof: '#4d827d|5',
    roof2: '#4d827d|5',
    pitch: 0.35,
    ov: 0,
    form: 'flat',
    gable: 'crenel',
    arch: 2,
    shut: '#2e7d86',
    top: 'onion',
    dome: '#3f8079|5',
    upper: '',
    trim: '#d8c6a2',
  },
  north: {
    stone: '#81868b',
    brick: '#7a4a40',
    plaster: ['#933d2d', '#c08a35', '#5a6f7c', '#a3512f'],
    timber: '#54402f',
    roof: '#4a525b|5',
    roof2: '#5d6a4a|5',
    pitch: 1.25,
    ov: 0.26,
    form: 'gable',
    gable: 'horn',
    arch: 0,
    shut: '#e6dfcd',
    top: 'stave',
    dome: '#4a525b|5',
    upper: 'planks',
    trim: '#c9c2b0',
  },
  empire: {
    stone: '#c9c1b2',
    brick: '#c08a6c',
    plaster: ['#ead8c0', '#dfb9a0', '#e7ddc9', '#d6c3a6'],
    timber: '#6b4b36',
    roof: '#935f4e|5',
    roof2: '#6d727a|5',
    pitch: 0.36,
    ov: 0.2,
    form: 'hip',
    gable: 'pediment',
    arch: 1,
    shut: '#6b4470',
    top: 'dome',
    dome: '#b18a44|9',
    upper: '',
    trim: '#d6cebe',
  },
  inventors: {
    stone: '#948e88',
    brick: '#8b5546',
    plaster: ['#cfc2ae', '#b9a68c', '#d8c9a8'],
    timber: '#5d4030',
    roof: '#5c7f72|5',
    roof2: '#5d6570|5',
    pitch: 0.8,
    ov: 0.14,
    form: 'mansard',
    gable: 'curve',
    arch: 1,
    shut: '#2f5c5a',
    top: 'cupola',
    dome: '#5c7f72|9',
    upper: '',
    trim: '#bdb196',
  },
};
export const REGION = Object.keys(REGIONS);
const near = { heath: 'plains', horse: 'plains', marsh: 'forest', wood: 'forest', sea: 'coast', frost: 'north', old: 'empire' };
// all colours and habits a building needs, from its look
export function style(look = {}, k = 0) {
  const id = REGIONS[look.region] ? look.region : near[look.region] || (look.region ? 'plains' : 'plains'),
    R = REGIONS[id],
    st = hex('stone', look.stone, R.stone),
    ti = hex('timber', look.timber, R.timber),
    pl = R.plaster[(k * 7 + 1) % R.plaster.length];
  const rf = look.roof ? hex('roof', look.roof, '') + '|' + R.roof.split('|')[1] : k % 2 ? R.roof2 : R.roof;
  return {
    ...R,
    id,
    k,
    stone: st + '|4',
    ashlar: st + '|4|1.5',
    brick: R.brick + '|4|2.4',
    plaster: pl + (id === 'north' ? '|1' : '|3'),
    wash: pl,
    timber: ti + '|1',
    trim: R.trim + (id === 'forest' ? '|1' : '|3'),
    roof: rf,
    c1: hex('cloth', look.c1, '#26447a') + '|6',
    c2: hex('cloth', look.c2, '#e0a72c') + '|6',
    shut: R.shut + '|1',
    door: ['#6b4327', '#3f5a4a', '#7a2f28', '#34506b'][k % 4] + '|1',
  };
}
// ---------------------------------------------------------------- pieces of a front: the wall is z = 0, looking along +z
const arc = (x, y, w, h, kind, n = 6) => {
  const r = w / 2,
    o = [
      [x - r, y],
      [x + r, y],
    ];
  if (!kind) return [...o, [x + r, y + h], [x - r, y + h]];
  if (kind === 2)
    return [...o, [x + r, y + h - w * 0.55], [x + r * 0.62, y + h - w * 0.2], [x, y + h], [x - r * 0.62, y + h - w * 0.2], [x - r, y + h - w * 0.55]];
  for (let i = 0; i <= n; i++) {
    const q = (PI * i) / n;
    o.push([x + Math.cos(q) * r, y + h - r + Math.sin(q) * r]);
  }
  return o;
};
export { arc };
const lit = (b, x, y, w, h, kind, z, cols = 1) => {
  const p = arc(x, y, w, h, kind, b.eco ? 3 : 4);
  b.poly(
    p.map((q) => [q[0], q[1], z]),
    GLASS,
    { uv: p.map((q) => [((q[0] - x) / w + 0.5) * cols, (q[1] - y) / h]) },
  );
};
// a window. a arch, s shutters, t trim, sill, hood, cols: this many side by side in one frame
export function win(b, S, x, y, w = 0.36, h = 0.56, o = {}) {
  const a = o.a ?? S.arch,
    t = o.t ?? S.trim,
    c = o.cols || 1;
  if (b.far) return lit(b, x, y, w, h, 0, 0.035, c);
  const e = o.e ?? 0.06;
  b.poly(
    arc(x, y - e * 0.5, w + e * 2, h + e * 1.5, a, b.eco ? 3 : 4).map((q) => [q[0], q[1], 0.02]),
    t,
  );
  lit(b, x, y, w, h, a, 0.03, c);
  if (o.sill !== 0 && b.eco < 2) b.box(x, y - 0.07, 0.05, w + e * 2 + 0.06, 0.06, 0.1, t, { f: 'ft' });
  if (o.hood && b.eco < 3) b.box(x, y + h + e * 0.6, 0.06, w + e * 2 + 0.08, 0.06, 0.12, t, { f: 'ft' });
  if (o.hood === 2)
    b.poly(
      [
        [x - w / 2 - e - 0.04, y + h + e + 0.05, 0.05],
        [x + w / 2 + e + 0.04, y + h + e + 0.05, 0.05],
        [x, y + h + e + 0.19, 0.05],
      ],
      t,
    );
  if (o.s) for (const q of [-1, 1]) b.plate(x + q * (w * 0.75 + e), y, w * 0.48, h * (a ? 0.86 : 1), typeof o.s === 'string' ? o.s : S.shut, 0.045);
  if (o.box) {
    b.box(x, y - 0.13, 0.1, w + 0.1, 0.09, 0.12, S.timber, { f: 'flrt' });
    b.box(x, y - 0.05, 0.1, w + 0.06, 0.07, 0.1, ['#c8584a|7', '#d98aa8|7', '#d9b04a|7'][S.k % 3], { f: 'flrt', in: 0.02 });
  }
}
// a sheet of glass between iron bars: nx by ny panes on the quad a b c d (a b below, seen anticlockwise). Each pane shines or stays dark by itself at night
export function panes(b, a, c, d, e, nx, ny) {
  if (b.far) {
    nx = Math.min(nx, 2);
    ny = 1;
  }
  const P = (u, v) => [0, 1, 2].map((i) => (a[i] * (1 - u) + c[i] * u) * (1 - v) + (e[i] * (1 - u) + d[i] * u) * v);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      b.poly([P(i / nx, j / ny), P((i + 1) / nx, j / ny), P((i + 1) / nx, (j + 1) / ny), P(i / nx, (j + 1) / ny)], GLASS, {
        uv: [
          [0.12, 0.38],
          [0.44, 0.38],
          [0.44, 0.63],
          [0.12, 0.63],
        ],
      });
}
export function door(b, S, x, w = 0.42, h = 0.8, o = {}) {
  const a = o.a ?? S.arch,
    y = o.y || 0,
    st = o.steps ?? (y ? 2 : 1),
    m = o.m || S.door,
    t = o.t || S.trim;
  if (b.far) return b.plate(x, y, w, h, m, 0.035);
  b.poly(
    arc(x, y, w + 0.16, h + 0.09, a).map((q) => [q[0], q[1], 0.025]),
    t,
  );
  b.poly(
    arc(x, y, w, h, a).map((q) => [q[0], q[1], 0.035]),
    m,
  );
  if (o.lamp) {
    b.box(x + w / 2 + 0.2, y + h * 0.78, 0.1, 0.09, 0.14, 0.09, LAMP);
    b.light(x + w / 2 + 0.2, y + h * 0.85, 0.3, 0.5);
  }
  for (let i = 0; i < st; i++)
    b.box(x, 0, 0.09 + 0.05 * i, w + 0.24 + i * 0.1, y ? (y * (st - i)) / st : 0.06, 0.2 + i * 0.16, S.stone, { f: 'flrt' });
  if (o.hood) {
    b.box(x, y + h + 0.14, 0.16, w + 0.4, 0.07, 0.34, t, { f: 'flrtu' });
    for (const q of [-1, 1]) b.bar([x + q * (w / 2 + 0.13), y + h - 0.06, 0.02], [x + q * (w / 2 + 0.13), y + h + 0.14, 0.28], 0.05, t);
  }
}
// a row of n windows over the width W
export function row(b, S, W, n, y, w, h, o = {}) {
  for (let i = 0; i < n; i++) if (!o.no?.(i)) win(b, S, ((i + 0.5) / n - 0.5) * (W - (o.pad || 0)), y, w, h, o);
}
const band = (b, W, y, m, h = 0.09, out = 0.06) => b.box(0, y, out / 2, W, h, out, m, { f: 'ft' });
export { band };
// timber frame lying on a wall W wide
export function frame(b, W, y, h, m, n = 3, x = 0) {
  if (b.far) return;
  const T = (a, c, w = 0.075) => {
    const d = [c[0] - a[0], c[1] - a[1]],
      l = Math.hypot(...d),
      q = [(-d[1] / l) * w * 0.5, (d[0] / l) * w * 0.5];
    b.poly(
      [
        [a[0] - q[0], a[1] - q[1], 0.018],
        [c[0] - q[0], c[1] - q[1], 0.018],
        [c[0] + q[0], c[1] + q[1], 0.018],
        [a[0] + q[0], a[1] + q[1], 0.018],
      ]
        .map((p) => p)
        .reverse(),
      m,
      { rot: 0 },
    );
  };
  const L = x - W / 2;
  for (const q of [y + 0.04, y + h - 0.04]) T([L + W, q], [L, q]);
  for (let i = 0; i <= n; i++) {
    const p = L + 0.04 + ((W - 0.08) * i) / n;
    T([p, y + h], [p, y], 0.08);
  }
  for (const s of [0, n - 1]) {
    const p = L + (W * s) / n,
      w = W / n;
    T(s ? [p + w - 0.06, y + 0.06] : [p + 0.06, y + 0.06], s ? [p + 0.12, y + h - 0.08] : [p + w - 0.12, y + h - 0.08], 0.06);
  }
}
// ---------------------------------------------------------------- roofs
// sides that are open (not joined to a neighbour) for the pieces of a street
const OPEN = { solo: 'lr', mid: '', endl: 'l', endr: 'r', corner: 'r' };
export { OPEN };
// prof: [inset, height] from the eaves to the ridge. Ridge along x. open: which ends are free. hip: free ends slope too. corner: turns from -x to -z
export function roof(b, m, { w, d, y, prof, open = 'lr', hip = 0, corner = 0, wall, ov = 0.2, barge, t = 0.07 }) {
  const hw = w / 2,
    hd = d / 2,
    L = open.includes('l'),
    R = open.includes('r'),
    c = b.chunk(m, 0.02);
  const p0 = prof[0],
    p1 = prof[1],
    ex = [-ov, p0[1] - ((p1[1] - p0[1]) / (p1[0] - p0[0])) * (ov + p0[0])],
    P = [ex, ...(p0[0] === 0 && prof.length > 2 && ov ? prof : prof.slice(1))];
  const xl = (i) => (L ? (hip ? -hw + Math.min(i, hw) : -hw - ov) : -hw),
    xr = (i) => (R ? (hip || corner ? hw - Math.min(i, hw) : hw + ov) : hw),
    Y = (h) => y + h + t;
  const strip = (f) => {
    for (let i = 0; i < P.length - 1; i++) f(P[i], P[i + 1]);
  };
  strip(([i, h], [j, g]) => {
    b.face(c, [
      [xl(i), Y(h), hd - i],
      [xr(i), Y(h), hd - i],
      [xr(j), Y(g), hd - j],
      [xl(j), Y(g), hd - j],
    ]);
    if (corner) {
      b.face(c, [
        [hw - i, Y(h), hd - i],
        [hw - i, Y(h), -hd],
        [hw - j, Y(g), -hd],
        [hw - j, Y(g), hd - j],
      ]);
      if (i < 0) [i, h] = [0, p0[1]];
      if (j <= 0) return;
      b.face(c, [
        [-hw + i, Y(h), -hd + i],
        [-hw, Y(h), -hd + i],
        [-hw, Y(g), -hd + j],
        [-hw + j, Y(g), -hd + j],
      ]);
      b.face(c, [
        [-hw + i, Y(h), -hd],
        [-hw + i, Y(h), -hd + i],
        [-hw + j, Y(g), -hd + j],
        [-hw + j, Y(g), -hd],
      ]);
      return;
    }
    b.face(c, [
      [xr(i), Y(h), -hd + i],
      [xl(i), Y(h), -hd + i],
      [xl(j), Y(g), -hd + j],
      [xr(j), Y(g), -hd + j],
    ]);
    if (hip) {
      if (R)
        b.face(c, [
          [hw - i, Y(h), hd - i],
          [hw - i, Y(h), -hd + i],
          [hw - j, Y(g), -hd + j],
          [hw - j, Y(g), hd - j],
        ]);
      if (L)
        b.face(c, [
          [-hw + i, Y(h), -hd + i],
          [-hw + i, Y(h), hd - i],
          [-hw + j, Y(g), hd - j],
          [-hw + j, Y(g), -hd + j],
        ]);
    }
  });
  // eaves board and what one sees from below
  const [i, h] = P[0],
    e = barge || m,
    k = b.chunk(e, 0.02),
    y0 = Y(h) - t - 0.02,
    F = (a, q) =>
      b.face(k, [
        [a[0], y0, a[1]],
        [q[0], y0, q[1]],
        [q[0], Y(h), q[1]],
        [a[0], Y(h), a[1]],
      ]);
  if (!b.far) {
    F([xl(i), hd - i], [xr(i), hd - i]);
    if (corner) F([hw - i, hd - i], [hw - i, -hd]);
    else {
      F([xr(i), -hd + i], [xl(i), -hd + i]);
      if (hip && R) F([hw - i, hd - i], [hw - i, -hd + i]);
      if (hip && L) F([-hw + i, -hd + i], [-hw + i, hd - i]);
    }
    if (ov > 0.01)
      b.face(k, [
        [xl(i), y0, -hd + (corner ? 0 : i)],
        [xr(i), y0, -hd + (corner ? 0 : i)],
        [xr(i), y0, hd - i],
        [xl(i), y0, hd - i],
      ]);
    if (!hip && !corner && b.eco < 3)
      for (const [s, on] of [
        [-1, L],
        [1, R],
      ])
        if (on && ov > 0.01)
          for (const z of [-1, 1])
            strip(([i, h], [j, g]) =>
              b.bar([s * (hw + ov), Y(h) - 0.05, z * (hd - i)], [s * (hw + ov), Y(g) - 0.05, z * (hd - j)], 0.05, e, { h: 0.12 }),
            );
  }
  if (wall && !corner)
    for (const s of [-1, 1])
      if (!(hip && (s < 0 ? L : R))) {
        const l = [],
          In = P.filter((q) => q[0] >= 0);
        l.push([hd, y]);
        for (const q of In) l.push([hd - q[0], y + q[1] + t * 0.6]);
        for (const q of [...In].reverse()) if (q[0] < hd - 1e-4) l.push([-hd + q[0], y + q[1] + t * 0.6]);
        l.push([-hd, y]);
        const pts = l.filter((q, i) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1e-4).map((q) => [s * hw, q[1], q[0]]);
        b.poly(s > 0 ? pts.reverse() : pts, wall);
      }
  if (wall && corner)
    for (const s of [0, 1]) {
      const l = P.filter((q) => q[0] >= 0),
        z = [
          [hd, y],
          ...l.map((q) => [hd - q[0], y + q[1] + t * 0.6]),
          ...[...l]
            .reverse()
            .slice(1)
            .map((q) => [-hd + q[0], y + q[1] + t * 0.6]),
          [-hd, y],
        ];
      b.poly(
        (s ? z.reverse() : z).map((q) => (s ? [q[0], q[1], -hd] : [-hw, q[1], q[0]])),
        wall,
      );
    }
}
// the shape of a roof for a region over a depth d: list for roof(), and its height
export function shapeOf(S, d, o = {}) {
  const p = o.pitch ?? S.pitch,
    f = o.form ?? S.form,
    h = d / 2;
  if (f === 'mansard') {
    const a = Math.min(0.36, h * 0.4);
    return {
      prof: [
        [0, 0],
        [a, 0.92],
        [h, 0.92 + (h - a) * 0.3],
      ],
      h: 0.92 + (h - a) * 0.3,
      hip: 1,
    };
  }
  if (S.id === 'mountain' || S.id === 'north' || S.id === 'forest')
    return {
      prof: [
        [0, 0],
        [h * 0.3, h * 0.3 * p * 0.72],
        [h, h * p],
      ],
      h: h * p,
      hip: f === 'hip' ? 1 : 0,
    };
  return {
    prof: [
      [0, 0],
      [h, h * p],
    ],
    h: h * p,
    hip: f === 'hip' ? 1 : 0,
  };
}
// flat roof with a wall round it. open: sides with a parapet
export function parapet(b, S, w, d, y, wall, o = {}) {
  const h = o.h ?? 0.34,
    t = 0.14,
    op = o.open || 'fblr',
    cap = o.cap || S.trim;
  b.poly(
    [
      [-w / 2, y, d / 2],
      [w / 2, y, d / 2],
      [w / 2, y, -d / 2],
      [-w / 2, y, -d / 2],
    ],
    o.floor || (S.id === 'desert' ? S.plaster : '#847c70|3'),
  );
  const side = (x, z, W, ry) =>
    b.at(x, 0, z, ry, () => {
      b.box(0, y, -t / 2, W, h, t, wall, { f: 'fbt' });
      if (b.far) return;
      if (o.crenel) {
        const n = Math.max(2, Math.round(W / [0.5, 0.6, 0.95, 1.3][b.eco]));
        for (let i = 0; i < n; i++)
          b.box(((i + 0.5) / n - 0.5) * W, y + h, -t / 2, (W / n) * 0.5, 0.18, t, wall, {
            in: o.crenel === 2 ? 0.05 : 0,
            f: b.eco > 2 ? 'fbt' : 'fblrt',
          });
      } else b.box(0, y + h, -t / 2 + 0.02, W, 0.06, t + 0.08, cap, { f: 'fbtu' });
    });
  if (op.includes('f')) side(0, d / 2, w, 0);
  if (op.includes('b')) side(0, -d / 2, w, PI);
  if (op.includes('r')) side(w / 2, 0, d, H);
  if (op.includes('l')) side(-w / 2, 0, d, -H);
}
// any roof on a free standing block w x d, in the way of the region (or o.form)
export function top(b, S, w, d, y, wall, o = {}) {
  const f = o.form || S.form;
  if (f === 'flat') {
    parapet(b, S, w, d, y, wall, { crenel: S.id === 'desert' ? 1 : 0, ...o });
    return 0.4;
  }
  const turned = d > w,
    W = turned ? d : w,
    D = turned ? w : d,
    s = shapeOf(S, D, o);
  b.at(0, 0, 0, turned ? H : 0, () =>
    roof(b, o.m || S.roof, {
      w: W,
      d: D,
      y,
      prof: s.prof,
      hip: s.hip,
      open: 'lr',
      wall,
      ov: o.ov ?? S.ov,
      barge: S.id === 'forest' || S.id === 'mountain' || S.id === 'north' ? S.timber : S.trim,
    }),
  );
  return s.h;
}
export function chimney(b, x, y, z, h, o = {}) {
  const w = o.w || 0.34,
    m = o.m || '#9b5a43|4|2.4';
  b.box(x, y, z, w, h, o.d || w, m, { f: 'fblr' });
  b.box(x, y + h, z, w + 0.1, 0.08, (o.d || w) + 0.1, o.cap || '#8d8578|4', { f: 'fblrtu' });
  if (!b.far)
    for (let i = 0; i < (o.pots || 1); i++) b.cyl(x, y + h + 0.08, z + (i - ((o.pots || 1) - 1) / 2) * 0.17, 0.06, 0.05, 0.16, 6, '#b5694a|0');
  if (o.smoke !== 0) b.puff(x, y + h + 0.25, z, o.smoke || 0.5);
}
export function dormer(b, S, x, y, z, w, h, o = {}) {
  const d = o.d || 0.7,
    wall = o.wall || S.plaster;
  b.at(x, y, z, o.ry || 0, () => {
    b.box(0, 0, -d / 2, w, h, d, wall, { f: 'flr' });
    const k = w * 0.4 + 0.02,
      e = w / 2 + 0.06,
      c = b.chunk(o.m || S.roof);
    if (o.flat) b.box(0, h, -d / 2 + 0.04, w + 0.14, 0.07, d + 0.1, o.m || S.roof, { f: 'flrtu' });
    else {
      b.face(c, [
        [e, h - 0.03, 0.07],
        [e, h - 0.03, -d],
        [0, h + k, -d],
        [0, h + k, 0.07],
      ]);
      b.face(c, [
        [-e, h - 0.03, -d],
        [-e, h - 0.03, 0.07],
        [0, h + k, 0.07],
        [0, h + k, -d],
      ]);
      b.poly(
        [
          [-w / 2, h, 0],
          [w / 2, h, 0],
          [0, h + k - 0.02, 0],
        ],
        wall,
      );
    }
    win(b, S, 0, 0.1, w * 0.55, h - 0.16, { a: 0, sill: 0, e: 0.045, ...o.win });
  });
}
// the little thing on a roof top that tells the region
export function finial(b, S, x, y, z, k = 1) {
  if (b.far) return;
  const u = 0.1 * k;
  b.cyl(x, y - 0.05, z, u * 0.3, u * 0.2, u * 4.5, 4, S.id === 'empire' || S.id === 'desert' ? GOLD : IRON, { cap: 0 });
  if (S.id === 'desert' || S.id === 'empire' || S.id === 'coast')
    b.lathe(
      x,
      y + u * 1.2,
      z,
      [
        [0, 0],
        [u, u],
        [0, u * 2],
      ],
      6,
      GOLD,
      { flat: true },
    );
  if (S.id === 'inventors') b.at(x, y + u * 3.6, z, 0.6, () => gear(b, u * 1.7, u * 0.4, 8, BRASS));
  else if (S.id === 'plains' || S.id === 'coast')
    b.slab(
      [
        [-u * 2, 0],
        [u * 1.6, 0],
        [u * 2.2, u * 1.4],
        [u * 0.6, u * 0.9],
        [-u * 1.2, u * 1.1],
      ].map((p) => [p[0] + x, p[1] + y + u * 3]),
      z - 0.012,
      z + 0.012,
      IRON,
    );
  else if (S.id === 'mountain' || S.id === 'empire') b.box(x, y + u * 3, z, u * 2, u * 0.5, u * 0.4, S.id === 'empire' ? GOLD : IRON);
}
export function gear(b, r, t, n, m, o = {}) {
  if (b.eco > 1) n = Math.min(n, 5);
  const p = [];
  for (let i = 0; i < n; i++)
    for (const [q, k] of [
      [0, 0.8],
      [0.22, 1],
      [0.5, 1],
      [0.72, 0.8],
    ]) {
      const a = ((i + q) / n) * 2 * PI;
      p.push([Math.cos(a) * r * k, Math.sin(a) * r * k]);
    }
  b.slab(p, -t / 2, t / 2, m);
  if (o.hub)
    for (const z of [-1, 1])
      b.at(0, 0, 0, z > 0 ? 0 : PI, () =>
        b.poly(
          Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 2 * PI) * r * 0.35, Math.sin((i / 8) * 2 * PI) * r * 0.35, t / 2 + 0.01]),
          o.hub,
        ),
      );
}
// dome on a drum of radius r
export function dome(b, S, x, y, z, r, o = {}) {
  const m = o.m || S.dome,
    n = o.n || 16,
    f = o.form || (S.top === 'onion' ? 'onion' : S.id === 'north' ? 'onion' : 'round'),
    h = r * (o.k || (f === 'onion' ? 1.55 : 1.02));
  const pr =
    f === 'onion'
      ? [
          [r * 0.94, 0],
          [r * 1.12, h * 0.17],
          [r * 1.1, h * 0.34],
          [r * 0.78, h * 0.58],
          [r * 0.34, h * 0.78],
          [r * 0.1, h * 0.92],
          [0, h],
        ]
      : [0, 1, 2, 3, 4, 5].map((i) => {
          const q = (i / 5) * H;
          return [Math.max(0, Math.cos(q)) * r, Math.sin(q) * h];
        });
  b.lathe(x, y, z, pr, n, m, { soft: 1, flat: false });
  if (!b.far && o.ribs)
    for (let i = 0; i < o.ribs; i++) {
      const a = (i / o.ribs) * 2 * PI;
      for (let j = 0; j < pr.length - 2; j++) {
        if (b.eco > 1 && i % 2) break;
        const P = (q) => [x + Math.sin(a) * (q[0] + 0.01), y + q[1], z + Math.cos(a) * (q[0] + 0.01)];
        b.bar(P(pr[j]), P(pr[j + 1]), 0.05 + r * 0.02, o.rib || S.trim);
      }
    }
  if (o.lantern) {
    const u = r * 0.2;
    b.cyl(x, y + h - 0.06, z, u * 1.1, u * 1.1, u * 0.35, 8, S.trim);
    b.lathe(
      x,
      y + h + u * 0.3 - 0.06,
      z,
      [
        [u * 0.75, 0],
        [u * 0.75, u * 1.5],
      ],
      8,
      GLASS,
      { flat: true },
    );
    b.lathe(
      x,
      y + h + u * 1.8 - 0.06,
      z,
      [
        [u * 1.15, 0],
        [u * 0.7, u * 0.6],
        [0, u * 1.1],
      ],
      8,
      m,
      { soft: 1 },
    );
    finial(b, S, x, y + h + u * 2.8 - 0.06, z, Math.min(2.4, r * 0.8));
  } else finial(b, S, x, y + h, z, Math.min(2.2, 0.6 + r * 0.7));
  return h;
}
// what a tower wears in this region, on a square (n 4) or many sided shaft of half width e
export function crown(b, S, x, y, z, e, o = {}) {
  const m = o.m || S.dome,
    n = o.n || 4,
    R = n === 4 ? e * Q : e,
    k = o.k || 1,
    t = o.form || S.top;
  if (o.cornice !== 0)
    b.lathe(
      x,
      y,
      z,
      [
        [R, 0],
        [R * 1.13, 0.1],
        [R * 1.13, 0.2],
        [R * 1.02, 0.22],
      ],
      n,
      S.trim,
      { flat: true },
    );
  y += 0.2;
  const L = (pr, sides = n, soft = 0) =>
    b.lathe(
      x,
      y,
      z,
      pr.map(([r, h]) => [r * R, h * e * k]),
      sides,
      m,
      soft ? { soft: 1, flat: false } : { flat: true },
    );
  let h;
  if (t === 'spire') {
    L(
      [
        [1.12, 0],
        [0.72, 0.7],
        [0, 4.4],
      ],
      n === 4 ? 4 : n,
    );
    h = 4.4;
  } else if (t === 'stave') {
    L([
      [1.15, 0],
      [0.7, 0.95],
      [0.7, 1.25],
    ]);
    L([
      [0.92, 1.25],
      [0.42, 2.1],
      [0.42, 2.4],
    ]);
    L([
      [0.62, 2.4],
      [0, 4.3],
    ]);
    h = 4.3;
  } else if (t === 'bell') {
    L(
      [
        [1.08, 0],
        [0.98, 0.3],
        [0.62, 0.75],
        [0.4, 1.2],
      ],
      8,
      1,
    );
    b.lathe(
      x,
      y + 1.2 * e * k,
      z,
      [
        [R * 0.32, 0],
        [R * 0.32, e * 0.7 * k],
      ],
      8,
      GLASS,
      { flat: true },
    );
    L(
      [
        [0.5, 1.9],
        [0.4, 2.15],
        [0.12, 2.6],
        [0, 3.2],
      ],
      8,
      1,
    );
    h = 3.2;
  } else if (t === 'cupola') {
    L(
      [
        [1.06, 0],
        [0.96, 0.35],
        [0.7, 0.7],
        [0.42, 0.9],
      ],
      8,
      1,
    );
    b.lathe(
      x,
      y + 0.9 * e * k,
      z,
      [
        [R * 0.38, 0],
        [R * 0.38, e * 0.75 * k],
      ],
      8,
      S.trim,
      { flat: true },
    );
    if (!b.far) for (let i = 0; i < 4; i++) b.at(x, y, z, i * H, () => lit(b, 0, 0.98 * e * k, R * 0.26, e * 0.58 * k, 1, R * 0.38 * 0.93 + 0.02));
    L(
      [
        [0.55, 1.65],
        [0.44, 2],
        [0.14, 2.35],
        [0, 2.7],
      ],
      8,
      1,
    );
    h = 2.7;
  } else if (t === 'onion') {
    const d = dome(b, S, x, y, z, R * (n === 4 ? 0.72 : 0.98), { m, form: 'onion', k: 1.7, n: 12 });
    return 0.2 + d;
  } else {
    const d = dome(b, S, x, y, z, R * (n === 4 ? 0.72 : 1), { m, lantern: 1, ribs: 0, n: 14 });
    return 0.2 + d;
  }
  finial(b, S, x, y + h * e * k, z, 1.1);
  return 0.2 + h * e * k;
}
// what stands on top of a gable front: W wide, roof height h above y. The wall below looks along +z
export function gableTop(b, S, W, y, h, m, o = {}) {
  const w = W / 2,
    g = o.form || S.gable,
    z = o.z ?? 0.03,
    t = 0.2;
  let p;
  if (g === 'step') {
    const n = o.n || 4;
    p = [
      [-w, y],
      [w, y],
    ];
    for (let i = 0; i < n; i++) {
      const x = w * (1 - i / (n + 0.35)),
        u = y + ((i + 1) / n) * (h + 0.22);
      p.push([x, u], [x - w / (n + 0.35), u]);
    }
    const r = p
      .slice(2)
      .map((q) => [-q[0], q[1]])
      .reverse();
    p.push(...r);
  } else if (g === 'curve')
    p = [
      [-w, y],
      [w, y],
      [w, y + h * 0.22],
      [w * 0.8, y + h * 0.3],
      [w * 0.7, y + h * 0.62],
      [w * 0.42, y + h * 0.76],
      [w * 0.36, y + h * 1.0],
      [w * 0.2, y + h * 1.16],
      [0, y + h * 1.22],
    ];
  else if (g === 'crenel') {
    const n = 5;
    p = [
      [-w, y],
      [w, y],
    ];
    for (let i = 0; i < n; i++) {
      const a = w - (2 * w * i) / n,
        u = y + h * (0.5 + 0.5 * (1 - Math.abs(i - 2) / 2));
      p.push([a, u], [a - ((2 * w) / n) * 0.5, u + 0.12], [a - (2 * w) / n, u]);
    }
  } else if (g === 'pediment')
    p = [
      [-w, y],
      [w, y],
      [w, y + 0.12],
      [0, y + h + 0.12],
      [-w, y + 0.12],
    ];
  else
    p = [
      [-w, y],
      [w, y],
      [0, y + h],
    ];
  if (g === 'curve')
    p.push(
      ...p
        .slice(2, -1)
        .map((q) => [-q[0], q[1]])
        .reverse(),
    );
  b.slab(p, z - t, z, m);
  if (b.far) return;
  if (g === 'step' || g === 'crenel') {
    for (let i = 2; i < p.length - 1; i++)
      if (Math.abs(p[i][1] - p[i + 1][1]) < 1e-4)
        b.box((p[i][0] + p[i + 1][0]) / 2, p[i][1], z - t / 2, Math.abs(p[i][0] - p[i + 1][0]) + 0.05, 0.05, t + 0.08, S.trim);
  } else if (g === 'curve' || g === 'pediment')
    for (let i = 2; i < p.length - (g === 'curve' ? 1 : 1); i++)
      b.bar([p[i][0], p[i][1], z - t / 2], [p[(i + 1) % p.length][0], p[(i + 1) % p.length][1], z - t / 2], t + 0.1, S.trim, { h: 0.07 });
  else if (g === 'frame') {
    b.at(0, 0, z, 0, () => {
      for (const s of [-1, 1]) b.bar([s * w * 0.98, y + 0.02, 0], [0, y + h, 0], 0.05, S.timber, { h: 0.1 });
      b.bar([0, y, 0], [0, y + h, 0], 0.05, S.timber);
      b.bar([-w * 0.55, y + h * 0.42, 0], [w * 0.55, y + h * 0.42, 0], 0.05, S.timber);
    });
  } else if (g === 'horn')
    for (const s of [-1, 1]) b.bar([s * w * 0.98, y - 0.02, z + 0.02], [-s * w * 0.22, y + h * 1.2, z + 0.02], 0.06, S.trim, { h: 0.13, cap: 1 });
  else if (g === 'wood') {
    b.poly(
      [
        [-w * 0.8, y + h * 0.16, z + 0.012],
        [w * 0.8, y + h * 0.16, z + 0.012],
        [0, y + h * 0.95, z + 0.012],
      ],
      S.timber,
    );
  }
}
// ---------------------------------------------------------------- street houses
export const KINDS = ['solo', 'mid', 'endl', 'endr', 'corner'];
// One lot of 3 x 3. o: st = storeys [{ h, m }], front(b, W, side) draws a street side, back(b, W), side(b, W): a free gable side.
// o.roof: 'front' (own gable to the street) | 'along' (one ridge down the street) | 'flat' ; jet: upper storeys stand out by this
export function lot(b, S, kind, o) {
  const W = o.w || 3,
    D = o.d || 3,
    op = OPEN[kind],
    cr = kind === 'corner';
  let y = 0;
  o.st.forEach((s, i) => {
    const j = i ? o.jet || 0 : 0,
      z = j / 2,
      x = cr ? j / 2 : 0;
    b.box(x, y, z, W + (cr ? j : 0), s.h, D + j, s.m, { f: j && !b.far ? 'fblru' : 'fblr' });
    y += s.h;
  });
  b.box(0, 0, 0.03, W, 0.16, D + 0.06, S.stone, { f: 'ftb' });
  const Y = y,
    jt = o.jet || 0;
  b.at(0, 0, D / 2, 0, () => o.front(b, W, 'front', jt));
  if (cr) b.at(W / 2, 0, 0, H, () => o.front(b, D, 'right', jt));
  else b.at(0, 0, -D / 2, PI, () => (o.back || plain)(b, W, S, o));
  if (op.includes('l')) b.at(-W / 2, 0, 0, -H, () => (o.side || plain)(b, D, S, o));
  if (!cr && op.includes('r')) b.at(W / 2, 0, 0, H, () => (o.side || plain)(b, D, S, o));
  const wall = o.gwall || o.st.at(-1).m,
    form = o.roof || 'along',
    dd = D + jt;
  b.at(cr ? jt / 2 : 0, 0, jt / 2, 0, () => {
    if (form === 'flat' || (S.form === 'flat' && !o.pitched)) {
      const h = o.par ?? 0.36;
      parapet(b, S, W + (cr ? jt : 0), dd, Y, wall, {
        h,
        open: 'fb' + op + (cr ? 'l' : ''),
        crenel: S.id === 'desert' && o.crenel !== 0 ? 1 : 0,
        ...o.pp,
      });
      if (S.id === 'desert' && !b.far) {
        if (o.dome) dome(b, S, 0, Y + 0.02, -0.2, 0.8, { n: 12 });
        else {
          b.box(-0.6, Y, -0.7, 1.1, 0.75, 1.1, wall, { f: 'fblrt' });
          b.at(-0.6, Y, -0.15, 0, () => door(b, S, 0, 0.34, 0.6, { steps: 0 }));
          if (S.k % 2) {
            for (const [q, r] of [
              [0.3, 0.6],
              [1.2, 0.6],
              [0.3, -0.4],
              [1.2, -0.4],
            ])
              b.bar([q, Y, r], [q, Y + 0.72, r], 0.05, S.timber);
            b.box(0.75, Y + 0.72, 0.1, 1.15, 0.04, 1.2, S.c1);
          }
        }
      }
      return;
    }
    const s = shapeOf(S, form === 'front' ? W : dd, { form: o.form, pitch: o.pitch });
    if (form === 'front' && !cr) {
      const e = form === 'front' ? 0 : S.ov;
      b.at(0, 0, 0, -H, () => roof(b, o.rm || S.roof, { w: dd, d: W, y: Y, prof: s.prof.map((q) => q), hip: 0, open: 'l', ov: 0, wall }));
      b.at(0, 0, dd / 2, 0, () => gableTop(b, S, W, Y, s.h + 0.07, o.gm || wall, { z: 0.04 }));
      if (S.gable === 'wood' || S.gable === 'horn' || S.gable === 'frame')
        b.at(0, 0, dd / 2 + 0.1, 0, () => {
          const c = b.chunk(o.rm || S.roof);
          for (const q of [-1, 1]) {
            const P = s.prof,
              n = P.length;
            for (let i = 0; i < n - 1; i++) {
              const A = [q * (W / 2 - P[i][0]), Y + P[i][1] + 0.08],
                B = [q * (W / 2 - P[i + 1][0]), Y + P[i + 1][1] + 0.08];
              const f = [
                [A[0], A[1], 0.22],
                [A[0], A[1], -0.3],
                [B[0], B[1], -0.3],
                [B[0], B[1], 0.22],
              ];
              b.face(c, q > 0 ? f : f.reverse());
              b.bar([A[0], A[1] - 0.06, 0.2], [B[0], B[1] - 0.06, 0.2], 0.05, S.gable === 'horn' ? S.trim : S.timber, { h: 0.12 });
            }
          }
        });
      if (o.gw !== 0) b.at(0, 0, dd / 2 + 0.05, 0, () => win(b, S, 0, Y + s.h * 0.2, 0.34, Math.min(0.55, s.h * 0.45), { e: 0.05 }));
    } else {
      roof(b, o.rm || S.roof, {
        w: W + (cr ? jt : 0),
        d: dd,
        y: Y,
        prof: s.prof,
        hip: cr ? 1 : o.nohip ? 0 : s.hip,
        corner: cr,
        open: op,
        wall,
        ov: o.ov ?? S.ov,
        barge: S.id === 'mountain' || S.id === 'forest' ? S.timber : S.trim,
      });
      const n = o.dormers ?? 0,
        slope = (h) => {
          let z = 0;
          const P = s.prof;
          for (let i = 0; i < P.length - 1; i++) if (h >= P[i][1]) z = P[i][0] + ((h - P[i][1]) / (P[i + 1][1] - P[i][1])) * (P[i + 1][0] - P[i][0]);
          return z;
        };
      if (cr && form === 'front') {
        for (const [x, z, r] of [
          [0, dd / 2, 0],
          [dd / 2, 0, H],
        ])
          b.at(x, 0, z, r, () => {
            const w = W * 0.56,
              h = s.h * 0.62;
            b.at(0, 0, -0.62, H, () =>
              roof(b, o.rm || S.roof, {
                w: 1.24,
                d: w,
                y: Y,
                prof: [
                  [0, 0],
                  [w / 2, h],
                ],
                open: '',
                ov: 0,
              }),
            );
            gableTop(b, S, w, Y, h + 0.06, o.gm || wall, { z: 0.05, n: 3 });
            win(b, S, 0, Y + h * 0.16, 0.3, h * 0.45, { e: 0.05, sill: 0 });
          });
      } else
        for (let i = 0; i < n; i++) {
          const x = ((i + 0.5) / n - 0.5) * W * 0.96,
            dy = s.h > 1.1 ? 0.16 : 0.08,
            hh = o.dh || 0.56,
            z = dd / 2 - slope(dy);
          dormer(b, S, x, Y + dy, z, o.dw || 0.6, hh, { d: slope(Math.min(s.h, dy + hh + 0.2)) - slope(dy) + 0.05, wall: o.dm || wall });
          if (cr)
            dormer(b, S, z, Y + dy, x, o.dw || 0.6, hh, { ry: H, d: slope(Math.min(s.h, dy + hh + 0.2)) - slope(dy) + 0.05, wall: o.dm || wall });
        }
    }
    if (o.chim !== 0) {
      const t = form === 'front' ? [cr ? -0.9 : -W / 2 + 0.45, -0.75, 0.55] : cr ? [-0.7, -0.7, s.h + 0.45] : [-W / 2 + 0.26, 0, s.h + 0.45];
      chimney(b, t[0], Y + (form === 'front' ? 0 : s.h - 0.5), t[1], form === 'front' ? s.h * 0.75 + 0.55 : 0.95, {
        w: 0.3,
        d: o.cd || 0.5,
        pots: o.pots || 2,
        smoke: o.smoke ?? 0.45,
      });
    }
  });
  return Y;
}
// a quiet back or side: two windows on every floor
export function plain(b, W, S, o) {
  let y = 0;
  for (const s of o.st) {
    if (!b.far || y > 0) for (const x of [-0.24, 0.24]) win(b, S, x * W, y + s.h * 0.32, 0.3, s.h * 0.46, { a: 0, e: 0.04 });
    y += s.h;
  }
}
// awning over a shop front; stripes in the kingdom's colours
export function awning(b, S, x, y, w, d = 0.55, o = {}) {
  const n = b.far ? 1 : Math.max(2, Math.round(w / 0.26));
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (w * i) / n,
      e = a + w / n,
      m = i % 2 ? '#efe6d0|6' : o.m || S.c1;
    b.poly(
      [
        [a, y - 0.26, d],
        [e, y - 0.26, d],
        [e, y, 0.02],
        [a, y, 0.02],
      ],
      m,
    );
    if (!b.far) {
      b.poly(
        [
          [a, y - 0.36, d],
          [e, y - 0.36, d],
          [e, y - 0.26, d],
          [a, y - 0.26, d],
        ],
        m,
      );
      b.poly(
        [
          [e, y - 0.27, d],
          [a, y - 0.27, d],
          [a, y - 0.01, 0.02],
          [e, y - 0.01, 0.02],
        ],
        m,
      );
    }
  }
}
export function sign(b, S, x, y, m, o = {}) {
  if (b.far) return;
  b.bar([x, y, 0], [x, y, 0.55], 0.035, IRON);
  b.at(x, y - 0.42, 0.34, 0, () => {
    b.box(0, 0, 0, 0.05, 0.36, 0.36, m);
  });
}
export function banner(b, S, x, y, w, h, o = {}) {
  b.poly(
    [
      [x - w / 2, y - h, 0.1],
      [x, y - h - w * 0.35, 0.1],
      [x + w / 2, y - h, 0.1],
      [x + w / 2, y, 0.08],
      [x - w / 2, y, 0.08],
    ],
    o.m || S.c1,
  );
  if (b.far) return;
  b.poly(
    [
      [x - w * 0.2, y - h * 0.62, 0.115],
      [x, y - h * 0.62 - w * 0.22, 0.115],
      [x + w * 0.2, y - h * 0.62, 0.115],
      [x, y - h * 0.62 + w * 0.22, 0.115],
    ],
    S.c2,
  );
  b.box(x, y, 0.09, w + 0.14, 0.05, 0.05, GOLD);
}
export function flag(b, S, x, y, z, h = 1.6, w = 0.8) {
  b.cyl(x, y, z, 0.03, 0.022, h, 5, '#d9d2c2|0');
  if (!b.far)
    b.lathe(
      x,
      y + h,
      z,
      [
        [0.05, 0],
        [0, 0.08],
      ],
      5,
      GOLD,
    );
  b.part('flag', 'flag', [x, y + h - 0.05, z], 'y', (p) => {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const X = (q) => 0.02 + (w * q) / n,
        Z = (q) => Math.sin(q * 1.7) * 0.05 * q,
        a = [
          [X(i), -w * 0.6, Z(i)],
          [X(i + 1), -w * 0.6, Z(i + 1)],
          [X(i + 1), 0, Z(i + 1)],
          [X(i), 0, Z(i)],
        ],
        m = i === 1 ? S.c2 : S.c1;
      p.poly(a, m, { j: 0 });
      p.poly([...a].reverse(), m, { j: 0 });
    }
  });
}
export function column(b, S, x, y, z, r, h, o = {}) {
  const m = o.m || S.trim;
  if (b.far) return b.cyl(x, y, z, r, r * 0.9, h, 5, m, { cap: 0 });
  const f = o.fine;
  b.box(x, y, z, r * 2.7, r * 0.7, r * 2.7, m, { f: 'flrt' });
  b.lathe(
    x,
    y + r * 0.7,
    z,
    f
      ? [
          [r, 0],
          [r * 0.98, h * 0.4],
          [r * 0.82, h - r * 1.7],
          [r * 1.15, h - r * 1.4],
        ]
      : [
          [r, 0],
          [r * 0.85, h - r * 1.4],
        ],
    o.n || (f ? 8 : 6),
    m,
    { flat: false },
  );
  b.box(x, y + h - r * 0.7, z, r * 2.7, r * 0.7, r * 2.7, m, { f: 'flr' });
}
// columns with a pediment, standing out from a wall by d
export function portico(b, S, W, h, n, d, o = {}) {
  const r = o.r || 0.11,
    y = o.y || 0,
    m = o.m || S.trim,
    ph = o.ph ?? W * 0.2;
  if (y) for (let i = 0; i < 3; i++) b.box(0, 0, d / 2 + i * 0.09, W + 0.3 + i * 0.18, (y * (3 - i)) / 3, d + i * 0.18, S.stone, { f: 'flrt' });
  for (let i = 0; i < n; i++) column(b, S, (i / (n - 1) - 0.5) * (W - r * 3), y, d - r * 1.6, r, h, { m });
  b.box(0, y + h, d / 2, W + 0.06, 0.24, d + 0.06, m, { f: 'flrtu' });
  b.box(0, y + h + 0.24, d / 2, W + 0.2, 0.07, d + 0.16, m, { f: 'flrtu' });
  if (ph) {
    b.slab(
      [
        [-W / 2 - 0.08, y + h + 0.31],
        [W / 2 + 0.08, y + h + 0.31],
        [0, y + h + 0.31 + ph],
      ],
      0,
      d - 0.02,
      m,
      { noback: 1 },
    );
    for (const s of [-1, 1]) b.bar([s * (W / 2 + 0.12), y + h + 0.33, d / 2 + 0.02], [0, y + h + 0.36 + ph, d / 2 + 0.02], d + 0.14, m, { h: 0.08 });
    if (!b.far)
      b.lathe(
        0,
        y + h + 0.31 + ph * 0.42,
        d - 0.03,
        [
          [ph * 0.24, 0],
          [0, 0.03],
        ],
        10,
        GOLD,
      );
  }
}
export const clock = (b, y, r, z = 0.02) => {
  const P = (k, n = 12) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * PI) * r * k, y + Math.sin((i / n) * 2 * PI) * r * k]);
  if (b.far)
    return b.poly(
      P(1, 6).map((p) => [...p, z]),
      '#f3ead2|0',
    );
  b.poly(
    P(1.16).map((p) => [...p, z]),
    GOLD,
  );
  b.poly(
    P(1).map((p) => [...p, z + 0.012]),
    '#f3ead2|0',
  );
  b.bar([0, y, z + 0.02], [0, y + r * 0.8, z + 0.02], r * 0.09, DARK);
  b.ch.at(-1).area += 3; // a clock keeps its hands, whatever else must go
  b.bar([0, y, z + 0.02], [r * 0.5, y - r * 0.2, z + 0.02], r * 0.11, DARK);
  b.ch.at(-1).area += 3;
};
// ---------------------------------------------------------------- things that stand about
export const barrel = (b, x, y, z, r = 0.14, h = 0.34) => {
  b.lathe(
    x,
    y,
    z,
    [
      [r * 0.82, 0],
      [r, h * 0.35],
      [r, h * 0.65],
      [r * 0.82, h],
      [0, h],
    ],
    8,
    '#8a6440|1',
    { flat: false },
  );
  if (!b.far)
    b.lathe(
      x,
      y,
      z,
      [
        [r * 1.03, h * 0.28],
        [r * 1.03, h * 0.38],
      ],
      8,
      IRON,
    );
};
export const crate = (b, x, y, z, s = 0.32, ry = 0) => b.at(x, y, z, ry, () => b.box(0, 0, 0, s, s * 0.85, s, '#8f7150|1'));
export const sack = (b, x, y, z, s = 0.16) =>
  b.lathe(
    x,
    y,
    z,
    [
      [s * 0.8, 0],
      [s, s * 0.5],
      [s * 0.7, s * 1.3],
      [0, s * 1.6],
    ],
    6,
    '#cdb98e|6',
    { flat: false, soft: 1 },
  );
export const heap = (b, x, z, r, h, m, n = 7) =>
  b.lathe(
    x,
    0,
    z,
    [
      [r, 0],
      [r * 0.72, h * 0.45],
      [r * 0.28, h * 0.92],
      [0, h],
    ],
    n,
    m,
    { flat: true },
  );
export const logs = (b, x, z, n = 4, l = 1.4, ry = 0, m = '#7a5a3a|12') =>
  b.at(x, 0, z, ry, () => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n - i; j++)
        b.at(0, 0.09 + i * 0.155, (j - (n - i - 1) / 2) * 0.18, 0, () => b.cyl(0, -l / 2, 0, 0.09, 0.09, l, 6, m), 0, H);
  });
export const wheel = (b, x, y, z, r, w, m = '#6b4a2f|1', o = {}) => {
  if (o.sp === 0 || (b.eco && r < 0.3))
    return b.at(
      x,
      y,
      z,
      o.ry || 0,
      () =>
        b.lathe(
          0,
          0,
          0,
          [
            [0, -w / 2],
            [r, -w / 2],
            [r, w / 2],
            [0, w / 2],
          ],
          7,
          m,
          { flat: false },
        ),
      H,
    );
  b.at(x, y, z, o.ry || 0, () => {
    const n = o.n || 12,
      pr = [
        [r * 0.84, -w / 2],
        [r, -w / 2],
        [r, w / 2],
        [r * 0.84, w / 2],
        [r * 0.84, -w / 2],
      ];
    b.at(0, 0, 0, 0, () => b.lathe(0, 0, 0, pr, n, m, { flat: false }), H);
    if (!b.far)
      for (let i = 0; i < (o.sp || 4); i++) {
        const q = (i / (o.sp || 4)) * PI;
        b.bar([Math.cos(q) * r * 0.86, Math.sin(q) * r * 0.86, 0], [-Math.cos(q) * r * 0.86, -Math.sin(q) * r * 0.86, 0], w * 0.5, m);
      }
    b.at(0, 0, 0, 0, () => b.cyl(0, -w * 0.7, 0, r * 0.14, r * 0.14, w * 1.4, 6, IRON), H);
  });
};
export const lampPost = (b, S, x, z, h = 1.25) => {
  b.lathe(
    x,
    0,
    z,
    [
      [0.09, 0],
      [0.05, 0.16],
      [0.03, 0.3],
      [0.025, h],
    ],
    6,
    IRON,
  );
  b.lathe(
    x,
    h,
    z,
    [
      [0.05, 0],
      [0.1, 0.2],
    ],
    4,
    LAMP,
  );
  b.lathe(
    x,
    h + 0.2,
    z,
    [
      [0.13, 0],
      [0, 0.12],
    ],
    4,
    IRON,
  );
  b.light(x, h + 0.1, z, 0.7);
};
export function fence(b, pts, h, m, step = 0.5, o = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, c] = [pts[i], pts[i + 1]],
      l = Math.hypot(c[0] - a[0], c[1] - a[1]),
      n = Math.max(1, Math.round(l / step / (1 + b.eco * 0.4)));
    for (const y of o.rails || [0.45, 0.88]) b.bar([a[0], h * y, a[1]], [c[0], h * y, c[1]], o.w || 0.045, m);
    if (!b.far)
      for (let j = 0; j <= n; j++) {
        const x = a[0] + ((c[0] - a[0]) * j) / n,
          z = a[1] + ((c[1] - a[1]) * j) / n;
        b.box(x, 0, z, o.p || 0.07, h, o.p || 0.07, m, { f: 'fblrt' });
      }
  }
}
export const cannon = (b, x, y, z, ry, k = 1, o = {}) =>
  b.at(x, y, z, ry, () => {
    const m = o.m || BRASS;
    b.at(
      0,
      0.3 * k,
      0,
      0,
      () =>
        b.lathe(
          0,
          -0.35 * k,
          0,
          [
            [0, -0.05 * k],
            [0.12 * k, 0],
            [0.12 * k, 0.28 * k],
            [0.09 * k, 0.5 * k],
            [0.075 * k, 1.05 * k],
            [0.1 * k, 1.12 * k],
            [0.05 * k, 1.14 * k],
          ],
          o.fort ? 7 : 8,
          m,
          { flat: false },
        ),
      H - 0.08,
    );
    if (b.far) return;
    if (o.fort) return b.box(0, 0, -0.15 * k, 0.34 * k, 0.24 * k, 0.8 * k, WOOD, { in: 0.05 * k });
    for (const s of [-1, 1]) {
      b.bar([s * 0.13 * k, 0.24 * k, 0.12 * k], [s * 0.1 * k, 0.04 * k, -0.75 * k], 0.07 * k, WOOD);
      wheel(b, s * 0.21 * k, 0.21 * k, 0.05 * k, 0.21 * k, 0.05 * k, '#6b4a2f|1', { ry: H, n: 8, sp: 2 });
    }
  });
export const tree = (b, x, z, h = 1.6, m = '#6f8a45|7') => {
  b.cyl(x, 0, z, 0.08, 0.05, h * 0.5, 5, '#6e5138|12', { cap: 0 });
  b.lathe(
    x,
    h * 0.32,
    z,
    [
      [0, 0],
      [h * 0.32, h * 0.2],
      [h * 0.25, h * 0.5],
      [0, h * 0.68],
    ],
    7 - b.eco,
    m,
    { flat: false, soft: 1 },
  );
};
// free standing block with windows on all sides: st storeys of fh, m walls
export function block(b, S, x, z, w, d, st, fh, m, o = {}) {
  b.at(x, o.y || 0, z, o.ry || 0, () => {
    const h = st * fh;
    b.box(0, 0, 0, w, h, d, m, { f: 'fblr' });
    if (o.base !== 0) b.box(0, 0, 0, w + 0.1, 0.22, d + 0.1, S.stone);
    const sides = [
      [w, 0, d / 2, 0, o.nf],
      [w, 0, -d / 2, PI, o.nb],
      [d, w / 2, 0, H, o.nr ?? o.ns],
      [d, -w / 2, 0, -H, o.nl ?? o.ns],
    ];
    sides.forEach(([W, X, Z, ry, n], i) => {
      n = n ?? Math.max(1, Math.round(W / 0.95));
      if (!n) return;
      b.at(X, 0, Z, ry, () => {
        for (let f = 0; f < st; f++)
          row(b, S, W, n, f * fh + fh * (o.wy ?? 0.3), o.ww || 0.36, fh * (o.wh ?? 0.5), {
            ...o.win,
            no: i === 0 && f === 0 ? o.skip : i === 0 ? o.skipUp : undefined,
          });
        if (!b.far && o.band !== 0) for (let f = 1; f < st; f++) band(b, W, f * fh - 0.05, o.bm || S.trim, 0.07, 0.05);
      });
    });
    if (!b.far && o.quoin)
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) b.box((sx * w) / 2, 0.2, (sz * d) / 2, 0.2, h - 0.2, 0.2, o.quoin === 1 ? S.trim : o.quoin, { f: 'fblr' });
    if (!b.far && o.cornice !== 0) b.box(0, h - 0.1, 0, w + 0.16, 0.12, d + 0.16, S.trim, { f: 'fblrtu' });
    if (o.top !== 0) {
      const t = typeof o.top === 'object' ? o.top : {};
      const r = top(b, S, w, d, h, o.gw || m, t);
      o.after?.(h, r);
    }
  });
}
// ---------------------------------------------------------------- the list a kit file fills
const BUDGET = { house: 1500, build: 1500, wall: 1500, great: 6000 };
export function kitOf(age, KIT, defs) {
  for (const [id, [name, kind, size, fn, x]] of Object.entries(defs)) {
    const e = {
      name,
      age,
      kind,
      size: { w: size[0], d: size[1], h: size[2] },
      max: BUDGET[kind],
      ...x,
      make(k = 0, look = {}) {
        const S = style(look, k),
          max = BUDGET[kind],
          f = new Maker(true, k * 17 + id.length);
        let b,
          n = 0;
        for (let eco = 0; eco < 4; eco++) {
          b = new Maker(false, k * 17 + id.length, eco);
          fn(b, S, k);
          n = b.size();
          if (n <= max) break;
        }
        fn(f, S, k);
        this.over = n - max;
        return {
          body: b.geo(max - b.parts.reduce((a, p) => a + p.geo.attributes.position.count / 3, 0)),
          far: f.geo(BUDGET[kind] / 10),
          parts: b.parts,
          lights: b.lights,
          smoke: b.smoke,
        };
      },
    };
    let one = null;
    for (const q of ['lights', 'smoke']) Object.defineProperty(e, q, { enumerable: true, get: () => (one ??= e.make(0, {}))[q] });
    KIT[id] = e;
  }
}
// the same house as single, middle, two ends and corner: id, id_mid, id_endl, id_endr, id_corner
export const street = (id, name, h, fn, x) =>
  Object.fromEntries(
    KINDS.map((k) => [id + (k === 'solo' ? '' : '_' + k), [name, 'house', [3, 3, h], (b, S, v) => fn(b, S, v, k), { row: k, base: id, ...x }]]),
  );

// ================================================================ the gunpowder age
export const KIT = {};
const F = 1.02; // one storey
const smooth = (S) => ({ desert: S.plaster, north: S.timber, mountain: S.stone, empire: S.ashlar })[S.id] || S.brick; // what better walls are made of
const stoneFoot = (b, W, h, m) => b.box(0, 0, 0.03, W, h, 0.06, m, { f: 'ft' });
// 1: a cottage of one storey under a big roof
const house1 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [{ h: 1.12, m: S.id === 'north' ? S.timber : S.plaster }],
    pitch: Math.max(S.pitch, S.form === 'flat' ? 0.4 : 0.8),
    form: 'gable',
    rm: S.id === 'desert' ? undefined : ['#8f7b56|2', S.roof, '#80704f|2'][k % 3],
    pots: 1,
    cd: 0.36,
    front: (b, W, side) => {
      stoneFoot(b, W, 0.22, S.stone);
      if (S.upper === 'frame') frame(b, W, 0.2, 0.9, S.timber, 4);
      const f = side === 'right' ? -1 : k % 2 ? 1 : -1;
      door(b, S, f * 0.15, 0.42, 0.78, { a: S.arch === 2 ? 2 : 0 });
      win(b, S, f * 0.98, 0.38, 0.4, 0.42, { s: 1, a: 0, box: k % 3 === 1 });
      win(b, S, -f * 0.9, 0.38, 0.4, 0.42, { s: 1, a: 0 });
    },
  });
// 2: a craftsman's house, two storeys, workshop door below
const house2 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: F, m: S.id === 'desert' || S.id === 'coast' ? S.plaster : S.stone },
      { h: 0.98, m: S.upper === 'planks' ? S.timber : S.plaster },
    ],
    jet: S.upper === 'frame' ? 0.2 : 0,
    dormers: k % 2 ? 1 : 2,
    pitch: Math.max(S.pitch, S.form === 'flat' ? 0 : 0.62),
    front: (b, W, side, j) => {
      const f = k % 2 ? 1 : -1;
      b.at(0, 0, 0, 0, () => {
        door(b, S, f * 0.95, 0.42, 0.78, {});
        b.plate(-f * 0.45, 0.02, 1.2, 0.8, S.timber, 0.02);
        if (!b.far) for (const q of [-1, 0, 1]) b.box(-f * 0.45 + q * 0.58, 0, 0.04, 0.06, 0.86, 0.06, S.trim, { f: 'flr' });
        win(b, S, -f * 0.45, 0.4, 0.7, 0.36, { a: 0, sill: 0, e: 0.02, cols: 2 });
      });
      b.at(0, 0, j / 2 + j / 2, 0, () => {
        if (S.upper === 'frame') frame(b, W, F, 0.98, S.timber, 5);
        for (const x of [-0.95, 0, 0.95]) win(b, S, x, F + 0.3, 0.36, 0.48, { s: S.upper !== 'frame', box: x === 0 });
        if (j && !b.far) for (const x of [-1.3, -0.45, 0.45, 1.3]) b.bar([x, F - 0.24, -j + 0.02], [x, F, -0.02], 0.08, S.timber);
      });
      sign(b, S, -f * 1.3, F + 0.05 + (j ? -0.02 : 0), S.c1);
    },
  });
// 3: a town house with its own gable to the street
const house3 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.1, m: S.id === 'forest' ? S.stone : smooth(S) },
      { h: F, m: S.id === 'forest' || S.id === 'mountain' ? S.plaster : smooth(S) },
    ],
    roof: 'front',
    pitch: Math.min(1.15, Math.max(0.8, S.pitch)),
    form: 'gable',
    par: 0.5,
    front: (b, W, side) => {
      stoneFoot(b, W, 0.24, S.stone);
      door(b, S, 0, 0.5, 0.86, { steps: 2, y: 0.12, lamp: 1 });
      for (const x of [-0.95, 0.95]) win(b, S, x, 0.34, 0.42, 0.58, { hood: 1, s: k % 2 });
      if (S.id === 'forest') frame(b, W, 1.1, F, S.timber, 4);
      for (const x of [-0.95, 0, 0.95]) win(b, S, x, 1.1 + 0.24, 0.38, 0.58, { hood: 1, s: !(k % 2) });
      band(b, W, 1.1 - 0.05, S.trim, 0.09, 0.08);
      band(b, W, 1.1 + F - 0.06, S.trim, 0.1, 0.1);
    },
  });
// 4: a merchant's house, three storeys, hoist beam and a great gable
const house4 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.2, m: S.ashlar },
      { h: F, m: smooth(S) },
      { h: 0.96, m: smooth(S) },
    ],
    roof: 'front',
    pitch: Math.min(1.1, Math.max(0.85, S.pitch)),
    form: 'gable',
    par: 0.55,
    dome: 0,
    pots: 3,
    front: (b, W, side) => {
      door(b, S, k % 2 ? -0.9 : 0.9, 0.52, 0.92, { a: 1, hood: 0, lamp: 1 });
      for (const x of k % 2 ? [0, 0.92] : [-0.92, 0]) win(b, S, x, 0.3, 0.6, 0.68, { a: 1 });
      band(b, W, 1.14, S.trim, 0.12, 0.12);
      for (const x of [-0.98, -0.33, 0.33, 0.98]) {
        win(b, S, x, 1.46, 0.36, 0.6, { a: 0, hood: 2 });
        win(b, S, x, 1.2 + F + 0.2, 0.34, 0.54, { a: 0 });
      }
      band(b, W, 1.2 + F - 0.05, S.trim, 0.09, 0.08);
      band(b, W, 2.2 + 0.94, S.trim, 0.12, 0.14);
      if (S.form !== 'flat' && side === 'front' && kind !== 'corner' && !b.far) {
        b.bar([0, 4.02, -0.1], [0, 4.02, 0.55], 0.09, S.timber, { cap: 1 });
        b.bar([0, 4, 0.48], [0, 3.1, 0.48], 0.02, '#cbb98e|6');
      }
      if (!b.far) for (const x of [-1.42, 1.42]) b.box(x, 1.2, 0.03, 0.14, 1.92, 0.06, S.trim, { f: 'flr' });
    },
  });
// 5: a rich house: tall windows between pilasters, balcony, dormers in a high roof
const house5 = (b, S, k, kind) =>
  lot(b, S, kind, {
    st: [
      { h: 1.3, m: S.ashlar },
      { h: 1.14, m: S.id === 'inventors' || S.id === 'plains' ? S.brick : S.plaster },
      { h: 0.92, m: S.id === 'inventors' || S.id === 'plains' ? S.brick : S.plaster },
    ],
    dormers: 2,
    form: S.form === 'flat' ? 'flat' : 'mansard',
    dome: 1,
    pots: 3,
    dm: S.trim,
    par: 0.42,
    front: (b, W, side) => {
      door(b, S, 0, 0.6, 0.98, { a: 1, steps: 3, y: 0.18, lamp: 1, t: S.trim });
      for (const x of [-1, 1]) win(b, S, x, 0.36, 0.44, 0.72, { hood: 1, a: 1 });
      b.box(0, 1.3, 0.2, 1.3, 0.08, 0.42, S.trim, { f: 'flrtu' });
      if (!b.far) {
        for (const x of [-0.5, 0.5]) b.bar([x, 1.06, 0.03], [x, 1.3, 0.32], 0.09, S.trim);
        fence(
          b,
          [
            [-0.62, 0.38],
            [0.62, 0.38],
          ],
          0.3,
          S.trim,
          0.17,
          { rails: [0.92], p: 0.05, w: 0.06 },
        );
      }
      b.at(0, 0, 0, 0, () => {
        for (const x of [-1, 0, 1]) {
          win(b, S, x, 1.52, 0.42, 0.76, { hood: x ? 1 : 2, a: S.arch });
          win(b, S, x, 2.44 + 0.22, 0.4, 0.5, { a: 0 });
        }
      });
      if (!b.far) for (const x of [-1.42, -0.5, 0.5, 1.42]) b.box(x, 1.38, 0.035, 0.14, 1.9, 0.07, S.trim, { f: 'flr' });
      band(b, W, 1.24, S.trim, 0.1, 0.09);
      band(b, W, 3.24, S.trim, 0.14, 0.18);
      if (side === 'front') banner(b, S, 1.42, 3.05, 0.24, 0.8);
    },
  });
const rampart = (S) => ({
  sec: [
    [1.0, -0.3],
    [0.62, 2.3],
    [0.72, 2.34],
    [0.72, 2.46],
    [0.6, 2.48],
    [0.56, 3.0],
    [0.02, 3.12],
    [-0.02, 2.44],
    [-1.25, 2.4],
    [-2.3, -0.02],
  ],
  m: [S.ashlar, S.trim, S.trim, S.trim, S.brick, GRASS, S.brick, EARTH, GRASS],
});
const JW = [
  { x: -2, z: 0, ry: 0 },
  { x: 2, z: 0, ry: 0 },
];
const wallRun = (b, S, path, o = {}) => {
  const r = rampart(S);
  b.sweep(path, r.sec, b.far ? [S.ashlar, null, null, null, S.brick, GRASS, S.brick, EARTH, GRASS].map((m) => m) : r.m, { end: S.stone, ...o });
};
const watchBox = (b, S, x, y, z) => {
  b.lathe(
    x,
    y - 0.5,
    z,
    [
      [0.06, 0],
      [0.3, 0.5],
    ],
    8,
    S.trim,
    { flat: true },
  );
  b.cyl(x, y, z, 0.28, 0.28, 0.72, 8, S.ashlar, { cap: 0 });
  if (!b.far) for (const q of [0, H, -H]) b.at(x, y, z, q, () => b.plate(0, 0.3, 0.09, 0.26, DARK, 0.275));
  b.lathe(
    x,
    y + 0.72,
    z,
    [
      [0.36, 0],
      [0.25, 0.2],
      [0, 0.46],
    ],
    8,
    S.dome,
    { soft: 1 },
  );
  finial(b, S, x, y + 1.18, z, 0.7);
};
const sails = (b, S, y, z, r) =>
  b.part('sails', 'rotor', [0, y, z], 'z', (p) => {
    p.at(0, 0, 0, 0, () => p.cyl(0, -0.3, 0, 0.1, 0.07, 0.4, 6, S.timber), H);
    for (let i = 0; i < 4; i++)
      p.at(
        0,
        0,
        0,
        0,
        () => {
          p.bar([0, 0, 0.05], [0, r, 0.05], 0.09, S.timber);
          const c = i % 2 ? S.c1 : '#efe6d0|6';
          for (const s of [1, -1])
            p.poly(
              [
                [0.05, r * 0.22, 0.05],
                [0.42, r * 0.22, 0.11],
                [0.42, r * 0.97, 0.11],
                [0.05, r * 0.97, 0.05],
              ][s > 0 ? 'slice' : 'reverse'](),
              c,
            );
          if (!p.far) for (let q = 0; q < 5; q++) p.bar([0.02, r * (0.22 + q * 0.187), 0.07], [0.44, r * (0.22 + q * 0.187), 0.13], 0.03, S.timber);
        },
        0,
        i * H + 0.35,
      );
  });
const yard = (b, x, z, w, d, m = '#a08d70|8') => b.box(x, 0, z, w, 0.035, d, m);

kitOf('gunpowder', KIT, {
  ...street('gp_house1', 'Cottage', 3.2, house1),
  ...street('gp_house2', "Craftsman's house", 3.6, house2),
  ...street('gp_house3', 'Town house', 4.4, house3),
  ...street('gp_house4', "Merchant's house", 5.6, house4),
  ...street('gp_house5', 'Mansion', 5.6, house5),
  ...street('gp_shop', 'Shops', 4.2, (b, S, k, kind) =>
    lot(b, S, kind, {
      st: [
        { h: 1.15, m: S.timber },
        { h: F, m: S.id === 'north' ? S.timber : S.plaster },
      ],
      dormers: 1,
      pitch: Math.max(0.7, S.pitch),
      front: (b, W, side) => {
        const f = side === 'right' ? 1 : k % 2 ? 1 : -1;
        door(b, S, f * 1.02, 0.44, 0.84, {});
        win(b, S, -f * 0.42, 0.34, 1.5, 0.56, { a: 0, cols: 4, e: 0.04 });
        awning(b, S, -f * 0.4, 1.12, 1.75);
        if (!b.far) {
          b.box(-f * 0.42, 0, 0.25, 1.5, 0.3, 0.34, WOOD);
          for (let i = 0; i < 6; i++)
            b.lathe(
              -f * 0.42 + (i - 2.5) * 0.23,
              0.3,
              0.25,
              [
                [0.09, 0],
                [0.1, 0.05],
                [0, 0.13],
              ],
              5,
              ['#c8452f|0', '#e0a53a|0', '#6f8f3e|0', '#d9c08a|0'][(i + k) % 4],
              { flat: false },
            );
        }
        if (S.upper === 'frame') frame(b, W, 1.15, F, S.timber, 4);
        for (const x of [-0.75, 0.75]) win(b, S, x, 1.42, 0.42, 0.56, { s: 1, box: 1 });
        sign(b, S, f * 1.36, 1.55, ['#d9a63a|0', S.c2, '#8c3b2e|0'][k % 3]);
      },
    }),
  ),
  gp_inn: [
    'Inn',
    'build',
    [6, 5, 4.6],
    (b, S, k) => {
      b.at(0, 0, 0.6, 0, () => {
        const up = S.upper === 'planks' ? S.timber : S.plaster;
        b.box(0, 0, 0, 5.6, 1.1, 3, S.stone, { f: 'fblr' });
        b.box(0, 1.1, 0.1, 5.6, 1.05, 3.2, up, { f: 'fblru' });
        b.at(0, 0, 1.5, 0, () => {
          b.plate(-1.6, 0, 1.15, 0.98, DARK, 0.02);
          b.slab([...arc(-1.6, 0, 1.4, 1.08, 1).slice(0)], 0, 0.03, S.trim, { flat: 1, noback: 1 });
          b.poly(
            arc(-1.6, 0, 1.1, 0.94, 1).map((p) => [...p, 0.04]),
            DARK,
          );
          door(b, S, 0.2, 0.5, 0.84, { lamp: 1 });
          for (const x of [1.2, 2.1]) win(b, S, x, 0.34, 0.5, 0.5, { s: 1, a: 0 });
          sign(b, S, 0.75, 1.75, S.c1);
        });
        b.at(0, 0, 1.7, 0, () => {
          if (S.upper === 'frame') frame(b, 5.6, 1.1, 1.05, S.timber, 8);
          row(b, S, 5.4, 5, 1.42, 0.42, 0.5, { s: 1, box: k % 2 });
        });
        b.at(0, 0, -1.5, PI, () => row(b, S, 5.4, 4, 1.42, 0.4, 0.5, { a: 0 }));
        for (const s of [-1, 1]) b.at(s * 2.8, 0, 0, s * H, () => row(b, S, 2.6, 2, 1.42, 0.38, 0.5, { a: 0 }));
        const f = S.form === 'flat' ? 'flat' : undefined,
          r = b.at(0, 0, 0.1, 0, () => top(b, S, 5.6, 3.2, 2.15, up, { form: f, pitch: Math.max(0.6, S.pitch) }));
        if (!f) for (const x of [-1.6, 0.4, 2]) dormer(b, S, x, 2.32, 1.42, 0.62, 0.56, { d: 0.9 });
        chimney(b, -2.4, 2.4, -0.3, S.form === 'flat' ? 0.9 : 1.9, { pots: 3, d: 0.6 });
        chimney(b, 2.3, 2.4, -0.6, S.form === 'flat' ? 0.9 : 1.7, { pots: 2 });
        b.box(1.9, 0, -2.1, 1.8, 1, 1.3, S.timber, { f: 'fblr' });
        b.at(1.9, 0, -2.1, 0, () => top(b, S, 1.8, 1.3, 1, S.timber, { pitch: 0.5, ov: 0.1 }));
      });
      if (!b.far) {
        for (const [x, z] of [
          [1, 2.45],
          [2.2, 2.4],
        ]) {
          b.cyl(x, 0, z, 0.05, 0.05, 0.36, 5, WOOD);
          b.cyl(x, 0.36, z, 0.3, 0.3, 0.05, 8, WOOD);
          for (const q of [0, 2, 4]) b.cyl(x + Math.sin(q) * 0.46, 0, z + Math.cos(q) * 0.36, 0.09, 0.09, 0.22, 5, WOOD);
        }
        barrel(b, -0.5, 0, 2.3);
        barrel(b, -0.75, 0, 2.42);
      }
    },
  ],
  gp_townhall: [
    'Town hall',
    'build',
    [7, 6, 9.6],
    (b, S, k) => {
      const m = smooth(S);
      b.at(0, 0, -0.4, 0, () => {
        block(b, S, 0, 0, 6.4, 4, 2, 1.3, m, {
          ns: 3,
          nf: 6,
          nb: 6,
          skip: () => true,
          quoin: 1,
          wh: 0.52,
          ww: 0.44,
          win: { hood: 1 },
          top: { form: S.form === 'flat' ? 'flat' : 'mansard', dome: 0 },
        });
        b.at(0, 0, 2, 0, () => {
          b.box(0, 1.24, 0.42, 6.4, 0.14, 0.86, S.trim, { f: 'flrtu' });
          for (let i = 0; i < 6; i++) {
            const x = (i - 2.5) * 1.06;
            b.poly(
              arc(x, 0, 0.8, 1.05, 1).map((p) => [...p, 0.02]),
              i === 2 || i === 3 ? S.door : '#4a4038|0',
            );
          }
          for (let i = 0; i < 7; i++) column(b, S, (i - 3) * 1.03, 0, 0.72, 0.09, 1.24);
          if (!b.far)
            fence(
              b,
              [
                [-3.15, 0.8],
                [3.15, 0.8],
              ],
              0.32,
              S.trim,
              0.35,
              { rails: [0.94], p: 0.07, w: 0.08 },
            );
          for (const x of [-2.1, 2.1]) banner(b, S, x, 2.5, 0.42, 0.95);
        });
        if (S.form !== 'flat') for (const x of [-2.2, 2.2]) dormer(b, S, x, 2.72, 1.9, 0.62, 0.62, { d: 0.5, wall: S.trim });
        b.box(0, 2.6, 0.9, 1.7, 2.7, 1.7, m, { f: 'fblr' });
        for (const q of [0, H, PI, -H])
          b.at(0, 0, 0.9, q, () =>
            b.at(0, 0, 0.85, 0, () => {
              clock(b, 4.6, 0.42, 0.03);
              win(b, S, 0, 3.4, 0.46, 0.66, { a: 1 });
              band(b, 1.7, 4.02, S.trim, 0.08, 0.06);
            }),
          );
        const h = crown(b, S, 0, 5.3, 0.9, 0.85, { k: S.top === 'spire' ? 0.75 : 1 });
        b.light(0, 5.6, 0.9, 0.5);
      });
      for (const x of [-2.6, 2.6]) lampPost(b, S, x, 2.75);
    },
  ],
  gp_school: [
    'School',
    'build',
    [5, 4, 5],
    (b, S, k) => {
      block(b, S, 0, -0.2, 4.6, 3, 1, 1.35, S.id === 'north' ? S.plaster : smooth(S), {
        nf: 4,
        nb: 4,
        ns: 2,
        ww: 0.46,
        wh: 0.56,
        wy: 0.26,
        skip: (i) => i === 1 || i === 2,
        win: { a: 1 },
        quoin: 1,
        top: { pitch: Math.max(0.6, S.pitch) },
      });
      b.box(0, 0, 1.35, 1.4, 1.75, 0.5, S.trim, { f: 'flrt' });
      b.at(0, 0, 1.6, 0, () => {
        door(b, S, 0, 0.6, 0.95, { a: 1, steps: 2, y: 0.12, lamp: 1 });
        gableTop(b, S, 1.4, 1.75, 0.6, S.trim, { form: S.id === 'north' || S.id === 'mountain' || S.id === 'forest' ? 'gable' : undefined, n: 3 });
        b.poly(
          arc(0, 1.36, 0.5, 0.3, 0).map((p) => [...p, 0.02]),
          GOLD,
        );
      });
      const y = S.form === 'flat' ? 1.5 : 1.75 + S.pitch * 0.6;
      b.box(0, y - 0.4, 0, 0.7, 1.1, 0.7, S.trim, { f: 'fblr' });
      for (const q of [0, H, PI, -H])
        b.at(0, 0, 0, q, () =>
          b.poly(
            arc(0, y + 0.1, 0.36, 0.5, 1).map((p) => [...p, 0.36]),
            DARK,
          ),
        );
      b.lathe(
        0,
        y + 0.12,
        0,
        [
          [0.05, 0.24],
          [0.13, 0.04],
          [0, 0.3],
        ]
          .reverse()
          .slice(0, 2),
        8,
        BRASS,
      );
      crown(b, S, 0, y + 0.7, 0, 0.35, { k: 0.7 });
      if (!b.far) {
        fence(
          b,
          [
            [-2.4, 1.9],
            [-0.7, 1.9],
          ],
          0.45,
          S.timber,
          0.28,
        );
        fence(
          b,
          [
            [0.7, 1.9],
            [2.4, 1.9],
          ],
          0.45,
          S.timber,
          0.28,
        );
      }
    },
  ],
  gp_university: [
    'University',
    'build',
    [9, 8, 8],
    (b, S, k) => {
      const m = S.id === 'north' ? S.plaster : S.ashlar;
      const o = {
        ww: 0.36,
        wh: 0.52,
        band: 1,
        cornice: 1,
        top: { ov: 0.1, pitch: Math.min(0.9, Math.max(0.5, S.pitch)), form: S.form === 'flat' ? 'flat' : 'gable' },
        win: { a: 1 },
      };
      block(b, S, -3.4, 0, 1.9, 7.4, 2, 1.1, m, { ...o, nf: 1, nb: 1, ns: 3 });
      block(b, S, 3.4, 0, 1.9, 7.4, 2, 1.1, m, { ...o, nf: 1, nb: 1, ns: 3 });
      block(b, S, 0, -2.75, 5, 1.9, 2, 1.1, m, { ...o, nf: 5, nb: 3, ns: 0 });
      b.box(0, 0, 2.9, 5, 1.5, 0.5, m);
      if (!b.far) for (const s of [-1, 1]) for (const x of [1.25, 2]) b.at(s * x, 0, 3.15, 0, () => win(b, S, 0, 0.4, 0.4, 0.7, { a: 1 }));
      b.box(0, 0, 2.9, 1.8, 3.2, 1.3, m, { f: 'fblr' });
      b.at(0, 0, 3.55, 0, () => {
        b.poly(
          arc(0, 0, 1.1, 1.35, 1).map((p) => [...p, 0.02]),
          S.trim,
        );
        b.poly(
          arc(0, 0, 0.86, 1.2, 1).map((p) => [...p, 0.035]),
          DARK,
        );
        win(b, S, 0, 1.75, 0.6, 0.8, { a: 1, hood: 0 });
        banner(b, S, -0.65, 2.9, 0.28, 0.9);
        banner(b, S, 0.65, 2.9, 0.28, 0.9);
        band(b, 1.8, 1.5, S.trim, 0.1, 0.08);
      });
      crown(b, S, 0, 3.2, 2.9, 0.78, { k: 0.95 });
      b.lathe(
        0,
        0,
        0,
        [
          [1.25, 0],
          [1.25, 0.12],
          [1.1, 0.14],
          [0, 0.14],
        ],
        12,
        S.trim,
        { flat: true },
      );
      b.cyl(0, 0.1, 0, 0.9, 0.9, 1.9, 12, S.trim, { cap: 0 });
      if (!b.far)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 2 * PI;
          column(b, S, Math.sin(a) * 1.05, 0.14, Math.cos(a) * 1.05, 0.07, 1.85, { n: 6 });
          b.at(0, 0, 0, a + PI / 6, () => win(b, S, 0, 0.7, 0.26, 0.8, { a: 1, sill: 0, e: 0.02 }), 0);
        }
      b.lathe(
        0,
        2,
        0,
        [
          [1.18, 0],
          [1.18, 0.14],
          [1, 0.16],
        ],
        12,
        S.trim,
        { flat: true },
      );
      dome(b, S, 0, 2.12, 0, 1, { lantern: 1, ribs: 8 });
      if (!b.far)
        for (const [x, z] of [
          [-1.7, 1.4],
          [1.7, 1.4],
        ])
          tree(b, x, z, 1.2);
    },
  ],
  gp_hospital: [
    'Hospital',
    'build',
    [8, 5, 4.8],
    (b, S, k) => {
      const m = S.id === 'north' || S.id === 'desert' ? S.plaster : '#e9e0cc|3',
        o = { ww: 0.38, wh: 0.54, win: { a: 1, s: 0 }, top: { pitch: Math.max(0.5, S.pitch) } };
      block(b, S, 0, -0.5, 4.6, 2.8, 2, 1.12, m, { ...o, nf: 5, nb: 5, ns: 0, skip: (i) => i === 2 });
      for (const s of [-1, 1]) block(b, S, s * 3, 0, 1.7, 4.4, 2, 1.12, m, { ...o, nf: 1, nb: 1, ns: 4, quoin: 1 });
      b.at(0, 0, 0.9, 0, () => {
        portico(b, S, 1.7, 1.15, 4, 0.75, { ph: 0.45, r: 0.08 });
        door(b, S, 0, 0.6, 0.95, { a: 1 });
      });
      b.at(0, 0, 0.9, 0, () => {
        b.poly(
          [
            [-0.09, 2.42, 0.06],
            [0.09, 2.42, 0.06],
            [0.09, 3.0, 0.06],
            [-0.09, 3.0, 0.06],
          ],
          '#3f7d4a|0',
        );
      });
      const y = S.form === 'flat' ? 2.6 : 2.3 + S.pitch * 1.1;
      b.box(0, y - 0.4, -0.5, 0.8, 1.1, 0.8, S.trim, { f: 'fblr' });
      for (const q of [0, H, PI, -H])
        b.at(0, 0, -0.5, q, () => {
          b.plate(0, y + 0.08, 0.14, 0.5, '#3f7d4a|0', 0.41);
          b.plate(0, y + 0.26, 0.5, 0.14, '#3f7d4a|0', 0.415);
        });
      crown(b, S, 0, y + 0.7, -0.5, 0.4, { k: 0.7 });
      if (!b.far) {
        for (const s of [-1, 1]) {
          b.box(s * 1.45, 0, 2, 1, 0.14, 0.5, '#6c8546|7');
          tree(b, s * 1.45, 2, 0.9);
        }
      }
    },
  ],
  gp_church: [
    'Church',
    'build',
    [5, 9, 11],
    (b, S, k) => {
      const m = S.id === 'north' ? S.timber : S.id === 'coast' || S.id === 'desert' ? S.plaster : S.ashlar;
      b.at(0, 0, -0.6, 0, () => {
        b.box(0, 0, 0, 3.2, 2.6, 6, m, { f: 'fblr' });
        b.box(0, 0, 0, 3.3, 0.24, 6.1, S.stone);
        b.box(0, 0, -0.6, 4.7, 2.2, 1.9, m, { f: 'fblr' });
        const p = S.form === 'flat' ? 0.5 : Math.max(0.7, S.pitch),
          rm = S.form === 'flat' ? S.dome : S.roof;
        b.at(0, 0, 0, H, () =>
          roof(b, rm, {
            w: 6,
            d: 3.2,
            y: 2.6,
            prof: [
              [0, 0],
              [1.6, 1.6 * p],
            ],
            wall: m,
            ov: 0.14,
            barge: S.trim,
          }),
        );
        b.at(0, 0, -0.6, 0, () =>
          roof(b, rm, {
            w: 4.7,
            d: 1.9,
            y: 2.2,
            prof: [
              [0, 0],
              [0.95, 0.95 * p],
            ],
            wall: m,
            ov: 0.12,
            barge: S.trim,
          }),
        );
        for (const s of [-1, 1]) {
          b.at(s * 1.6, 0, 0, s * H, () => {
            for (const x of [-2.4, -1.3, 1.6, 2.4]) win(b, S, s * x * -1, 0.7, 0.44, 1.35, { a: S.arch || 2, e: 0.07 });
            if (!b.far)
              for (const x of [-1.85, 2]) {
                b.box(-s * x, 0, 0.14, 0.22, 2.1, 0.28, S.stone, { f: 'flrt' });
              }
          });
          b.at(s * 2.35, 0, -0.6, s * H, () => win(b, S, 0, 0.6, 0.7, 1.2, { a: S.arch || 2, cols: 2 }));
        }
        b.lathe(
          0,
          0,
          -3,
          [
            [1.25, 0],
            [1.25, 2.1],
          ],
          10,
          m,
          { flat: true },
        );
        b.lathe(
          0,
          2.1,
          -3,
          [
            [1.4, 0],
            [0, 1.1],
          ],
          10,
          rm,
          { flat: true },
        );
      });
      b.box(0, 0, 3, 1.7, 5.2, 1.7, m, { f: 'fblr' });
      b.box(0, 0, 3, 1.9, 0.4, 1.9, S.stone);
      for (const q of [0, H, -H, PI])
        b.at(0, 0, 3, q, () =>
          b.at(0, 0, 0.85, 0, () => {
            if (!q) {
              door(b, S, 0, 0.7, 1.15, { a: S.arch || 2, steps: 2, y: 0.16 });
              b.poly(
                Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * 2 * PI) * 0.42, 2.25 + Math.sin((i / 10) * 2 * PI) * 0.42, 0.02]),
                S.trim,
              );
              b.poly(
                Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * 2 * PI) * 0.33, 2.25 + Math.sin((i / 10) * 2 * PI) * 0.33, 0.035]),
                GLASS,
                { uv: Array.from({ length: 10 }, (_, i) => [0.5 + Math.cos((i / 10) * 2 * PI) * 0.45, 0.5 + Math.sin((i / 10) * 2 * PI) * 0.45]) },
              );
            } else if (q !== PI) win(b, S, 0, 1.6, 0.34, 0.7, { a: 1 });
            clock(b, 3.35, 0.3, 0.03);
            b.poly(
              arc(0, 4, 0.7, 0.95, S.arch || 1).map((p) => [...p, 0.02]),
              S.trim,
            );
            b.poly(
              arc(0, 4.05, 0.52, 0.82, S.arch || 1).map((p) => [...p, 0.035]),
              DARK,
            );
            band(b, 1.7, 2.85, S.trim, 0.1, 0.07);
          }),
        );
      crown(b, S, 0, 5.2, 3, 0.85, { k: S.top === 'spire' || S.top === 'stave' ? 1.05 : 1.2 });
      if (!b.far)
        for (const [x, z] of [
          [-2, 2.6],
          [2.1, 2.4],
        ])
          tree(b, x, z, 1.3, '#4f6b3a|7');
    },
  ],
  gp_market: [
    'Market hall',
    'build',
    [7, 6, 4.4],
    (b, S, k) => {
      yard(b, 0, 0, 7, 6);
      b.at(0, 0, -0.8, 0, () => {
        const f = S.form === 'flat';
        for (let i = 0; i < 6; i++)
          for (const z of [-1.4, 1.4]) {
            const x = (i - 2.5) * 1.05;
            if (f || S.id === 'empire' || S.id === 'coast') column(b, S, x, 0, z, 0.12, 1.3);
            else {
              b.box(x, 0, z, 0.24, 0.2, 0.24, S.stone);
              b.box(x, 0.2, z, 0.15, 1.1, 0.15, S.timber, { f: 'fblr' });
              if (!b.far) for (const s of [-1, 1]) b.bar([x, 0.9, z], [x + s * 0.38, 1.3, z], 0.07, S.timber);
            }
          }
        b.box(0, 1.3, 0, 5.8, 0.75, 3.1, S.upper === 'planks' ? S.timber : S.plaster, { f: 'fblru' });
        for (const [z, r] of [
          [1.55, 0],
          [-1.55, PI],
        ])
          b.at(0, 0, z, r, () => {
            if (S.upper === 'frame') frame(b, 5.8, 1.3, 0.75, S.timber, 8);
            row(b, S, 5.6, 6, 1.5, 0.4, 0.4, { a: 0 });
          });
        const h = top(b, S, 5.8, 3.1, 2.05, S.plaster, { pitch: Math.max(0.6, S.pitch) });
        crown(b, S, 0, 2.05 + (f ? 0.2 : h - 0.2), 0, 0.42, { k: 0.8 });
        if (!b.far)
          for (let i = 0; i < 5; i++) {
            b.box((i - 2) * 1.05, 0, 0.5, 0.8, 0.4, 0.5, WOOD);
            crate(b, (i - 2) * 1.05, 0.4, 0.5, 0.22, i);
          }
      });
      [
        [-2.4, S.c1],
        [0, S.c2],
        [2.4, S.c1],
      ].forEach(([x, c], i) =>
        b.at(x, 0, 1.95, 0, () => {
          for (const [q, z] of [
            [-0.7, -0.4],
            [0.7, -0.4],
            [-0.7, 0.45],
            [0.7, 0.45],
          ])
            if (!b.far) b.bar([q, 0, z], [q, z > 0 ? 0.95 : 1.2, z], 0.06, WOOD);
          b.at(0, 1.22, -0.45, 0, () => awning(b, S, 0, 0, 1.6, 1.02, { m: c }));
          b.box(0, 0, 0.1, 1.3, 0.42, 0.55, WOOD);
          if (!b.far)
            for (let j = 0; j < 5; j++)
              b.lathe(
                (j - 2) * 0.24,
                0.42,
                0.12,
                [
                  [0.1, 0],
                  [0.11, 0.06],
                  [0, 0.15],
                ],
                5,
                ['#c8452f|0', '#e0a53a|0', '#6f8f3e|0', '#d9c08a|0', '#8a4a6a|0'][(i + j) % 5],
                { flat: false },
              );
        }),
      );
    },
  ],
  gp_bank: [
    'Bank',
    'build',
    [5, 5, 5.4],
    (b, S, k) => {
      block(b, S, 0, -0.4, 4.4, 3.8, 1, 1.4, S.ashlar, {
        nf: 4,
        nb: 3,
        ns: 3,
        ww: 0.42,
        wh: 0.5,
        skip: (i) => i === 1 || i === 2,
        win: { a: 1 },
        top: 0,
        cornice: 1,
      });
      b.at(0, 1.4, 0, 0, () =>
        block(b, S, 0, -0.4, 4.3, 3.7, 1, 1.25, S.trim, {
          nf: 5,
          nb: 4,
          ns: 4,
          ww: 0.4,
          wh: 0.58,
          wy: 0.24,
          base: 0,
          win: { hood: 2, a: 0, t: S.ashlar },
          top: { form: S.form === 'flat' ? 'flat' : S.form === 'mansard' ? 'mansard' : 'hip', pitch: Math.min(0.6, S.pitch) },
        }),
      );
      b.at(0, 0, 1.5, 0, () => {
        portico(b, S, 1.9, 1.35, 4, 0.7, { ph: 0, r: 0.09, y: 0.16 });
        door(b, S, 0, 0.66, 1.05, { a: 1, m: '#4a3a2c|1', y: 0.16 });
        if (!b.far)
          fence(
            b,
            [
              [-0.95, 0.68],
              [0.95, 0.68],
            ].map((p) => p),
            0.01,
            S.trim,
          );
      });
      b.at(0, 1.72, 2.18, 0, () => {
        if (!b.far) for (let i = 0; i < 7; i++) b.box((i - 3) * 0.29, 0, -0.04, 0.08, 0.26, 0.08, S.trim, { f: 'flrb' });
        b.box(0, 0.26, -0.04, 1.96, 0.07, 0.14, S.trim);
      });
      b.lathe(
        0,
        3.02,
        1.35,
        [
          [0.32, 0],
          [0.38, 0.2],
          [0, 0.55],
        ],
        12,
        GOLD,
        { soft: 1 },
      );
      lampPost(b, S, -1.7, 2.1);
      lampPost(b, S, 1.7, 2.1);
      flag(b, S, 0, S.form === 'flat' ? 2.8 : 3.1, -0.4, 1.7);
    },
  ],
  gp_farm: [
    'Farm',
    'build',
    [8, 6, 3.6],
    (b, S, k) => {
      yard(b, 0.4, 0.9, 6, 3.6);
      b.at(-1.4, 0, -1.4, 0, () => {
        b.box(0, 0, 0, 4.4, 1.35, 2.6, S.id === 'desert' ? S.plaster : S.timber, { f: 'fblr' });
        b.box(0, 0, 0, 4.5, 0.35, 2.7, S.stone);
        b.at(0, 0, 1.3, 0, () => {
          b.plate(0, 0, 1.3, 1.25, '#7a3a2a|1', 0.03);
          if (!b.far) {
            for (const s of [-1, 1]) {
              b.bar([s * 0.62, 0.05, 0.05], [0, 1.2, 0.05], 0.07, S.trim);
            }
            b.box(0, 1.25, 0.05, 1.5, 0.1, 0.1, S.trim);
          }
          for (const x of [-1.5, 1.5]) win(b, S, x, 0.6, 0.36, 0.36, { a: 0 });
        });
        top(b, S, 4.4, 2.6, 1.35, S.id === 'desert' ? S.plaster : S.timber, {
          pitch: S.form === 'flat' ? 0 : Math.max(0.85, S.pitch),
          m: S.form === 'flat' ? undefined : '#8f7b56|2',
          form: S.form === 'flat' ? 'flat' : 'gable',
        });
      });
      b.at(2.7, 0, -0.9, -H, () =>
        b.at(0, 0, 0, 0, () => {
          lot(b, S, 'solo', {
            st: [{ h: 1.12, m: S.plaster }],
            w: 2.8,
            d: 2.2,
            pitch: Math.max(0.75, S.pitch),
            form: 'gable',
            front: (b, W) => {
              door(b, S, 0, 0.42, 0.78, {});
              for (const x of [-0.9, 0.9]) win(b, S, x, 0.38, 0.4, 0.42, { s: 1, a: 0, box: 1 });
            },
          });
        }),
      );
      for (const [x, z, r] of [
        [-3.2, 1.5, 0.62],
        [-2, 2.1, 0.5],
      ])
        b.lathe(
          x,
          0,
          z,
          [
            [r * 0.85, 0],
            [r, r * 0.7],
            [r * 0.6, r * 1.5],
            [0, r * 2],
          ],
          9,
          '#c9a24b|2',
          { soft: 1, flat: false },
        );
      fence(
        b,
        [
          [-3.9, 0.4],
          [-3.9, 2.9],
          [3.9, 2.9],
          [3.9, 0.6],
        ],
        0.42,
        S.timber,
        0.6,
      );
      b.at(1.2, 0, 1.9, 0.5, () => {
        b.box(0, 0.3, 0, 0.7, 0.22, 1.2, WOOD);
        for (const s of [-1, 1]) wheel(b, s * 0.42, 0.28, 0, 0.28, 0.06, undefined, { ry: H, n: 10, sp: 3 });
        b.box(0, 0.5, 0, 0.6, 0.2, 1, '#c9a24b|2', { in: 0.1 });
      });
    },
  ],
  gp_granary: [
    'Granary',
    'build',
    [4, 4, 4.2],
    (b, S, k) => {
      const m = S.form === 'flat' ? S.plaster : S.timber;
      if (!b.far)
        for (const x of [-1.4, 0, 1.4])
          for (const z of [-1.3, 1.3]) {
            b.cyl(x, 0, z, 0.16, 0.12, 0.34, 6, S.stone, { cap: 0 });
            b.cyl(x, 0.32, z, 0.26, 0.26, 0.09, 8, S.stone);
          }
      b.box(0, 0.4, 0, 3.5, 1.9, 3.1, m, { f: 'fblru' });
      if (S.form === 'flat') {
        for (const [x, z] of [
          [-0.85, -0.75],
          [0.85, -0.75],
          [-0.85, 0.75],
          [0.85, 0.75],
        ])
          dome(b, S, x, 2.3, z, 0.72, { form: 'onion', m: S.plaster, n: 10, k: 1.2 });
      } else top(b, S, 3.5, 3.1, 2.3, m, { pitch: Math.max(0.9, S.pitch) });
      b.at(0, 0, 1.55, 0, () => {
        for (const y of [0.42, 1.4]) {
          b.plate(0, y, 0.7, 0.78, '#7a3a2a|1', 0.025);
        }
        if (!b.far) {
          for (const x of [-1.1, 1.1]) for (let i = 0; i < 3; i++) b.box(x, 0.8 + i * 0.4, 0.03, 0.7, 0.05, 0.08, S.trim);
          b.box(0, 2.45, 0.35, 0.12, 0.12, 0.8, S.timber, { f: 'flrtu' });
          b.bar([0, 2.45, 0.65], [0, 1.1, 0.65], 0.025, '#cbb98e|6');
          sack(b, 0, 0.8, 0.65, 0.2);
          for (let i = 0; i < 4; i++) b.box(0, 0.09 * i, 0.75 - i * 0.18, 0.7, 0.1, 0.2, WOOD);
        }
      });
      for (const [x, z] of [
        [-1.2, 1.85],
        [-0.85, 1.8],
        [-1.05, 1.62],
        [1.3, 1.8],
      ])
        sack(b, x, 0, z, 0.17);
    },
  ],
  gp_mill: [
    'Windmill',
    'build',
    [4, 4, 7.4],
    (b, S, k) => {
      const m = S.id === 'forest' || S.id === 'north' ? S.timber : S.id === 'plains' || S.id === 'inventors' ? S.brick : S.plaster;
      b.lathe(
        0,
        0,
        0,
        [
          [1.85, 0],
          [1.75, 0.2],
          [1.62, 1.2],
        ],
        12,
        S.stone,
        { flat: false },
      );
      b.lathe(
        0,
        1.2,
        0,
        [
          [1.5, 0],
          [1.02, 3.1],
        ],
        12,
        m,
        { flat: false },
      );
      b.lathe(
        0,
        1.14,
        0,
        [
          [1.6, 0],
          [2.0, 0.04],
          [2.0, 0.12],
          [0, 0.12],
        ],
        12,
        S.timber,
        { flat: true },
      );
      if (!b.far)
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 2 * PI,
            c = ((i + 1) / 12) * 2 * PI;
          b.box(Math.sin(a) * 1.94, 1.24, Math.cos(a) * 1.94, 0.05, 0.34, 0.05, S.timber);
          b.bar([Math.sin(a) * 1.94, 1.57, Math.cos(a) * 1.94], [Math.sin(c) * 1.94, 1.57, Math.cos(c) * 1.94], 0.05, S.timber);
        }
      b.at(0, 0, 0, 0, () => {
        b.at(0, 0, 1.72, 0, () => door(b, S, 0, 0.56, 0.9, { a: 1 }));
        b.at(0, 1.9, 1.36, 0, () => win(b, S, 0, 0, 0.36, 0.46, { a: 1 }), -0.15);
        b.at(0, 3, 1.18, 0, () => win(b, S, 0, 0, 0.3, 0.4, { a: 1 }), -0.15);
      });
      for (const q of [H, -H, PI])
        b.at(0, 0, 0, q, () => {
          b.at(0, 2.2, 1.32, 0, () => win(b, S, 0, 0, 0.34, 0.44, { a: 1 }), -0.15);
        });
      b.lathe(
        0,
        4.3,
        0,
        [
          [1.16, 0],
          [1.16, 0.14],
          [0.96, 0.6],
          [0.52, 1.02],
          [0, 1.2],
        ],
        12,
        S.form === 'flat' ? S.dome : S.roof,
        { soft: 1, flat: false },
      );
      finial(b, S, 0, 5.5, 0, 1);
      b.bar([0, 4.65, -1], [0, 1.4, -2.1], 0.1, S.timber);
      b.at(0, 4.72, 1.05, 0, () => b.box(0, -0.16, 0, 0.36, 0.36, 0.5, S.timber));
      sails(b, S, 4.74, 1.42, 2.7);
      if (!b.far)
        for (const [x, z] of [
          [1.35, 1.6],
          [1.62, 1.4],
          [-1.4, 1.6],
        ])
          sack(b, x, 0, z, 0.18);
    },
  ],
  gp_mine: [
    'Mine',
    'build',
    [6, 6, 5.2],
    (b, S, k) => {
      b.lathe(
        -0.9,
        0,
        -1.4,
        [
          [2.1, 0],
          [1.75, 0.9],
          [1.15, 1.9],
          [0.4, 2.5],
          [0, 2.55],
        ],
        9,
        '#857e74|10',
        { flat: true },
      );
      b.lathe(
        1.2,
        0,
        -2,
        [
          [1.7, 0],
          [1.1, 0.9],
          [0.3, 1.5],
          [0, 1.52],
        ],
        7,
        '#79736a|10',
        { flat: true },
      );
      b.at(-0.9, 0, 0.55, 0, () => {
        b.box(0, 0, -0.4, 1.7, 1.55, 1.1, S.stone);
        b.poly(
          arc(0, 0, 1.1, 1.25, 1).map((p) => [...p, 0.17]),
          '#120f0d|0',
        );
        for (const s of [-1, 1]) b.box(s * 0.62, 0, 0.2, 0.17, 1.25, 0.2, S.timber);
        b.box(0, 1.25, 0.2, 1.7, 0.2, 0.24, S.timber);
        b.box(0.45, 1.05, 0.34, 0.1, 0.16, 0.1, LAMP);
        b.light(0.45, 1.1, 0.5, 0.7);
      });
      if (!b.far) {
        for (const s of [-1, 1]) b.bar([-0.9 + s * 0.2, 0.05, 0.6], [-0.9 + s * 0.2, 0.05, 2.9], 0.05, IRON);
        for (let i = 0; i < 7; i++) b.box(-0.9, 0, 0.8 + i * 0.32, 0.7, 0.04, 0.1, S.timber);
      }
      b.at(-0.9, 0, 1.9, 0, () => {
        b.box(0, 0.16, 0, 0.5, 0.34, 0.7, WOOD, { in: -0.05 });
        b.at(0, 0.44, 0, 0, () => heap(b, 0, 0, 0.27, 0.2, '#6a6f7a|10', 6));
        if (!b.far) for (const s of [-1, 1]) for (const z of [-0.2, 0.2]) wheel(b, s * 0.26, 0.12, z, 0.12, 0.05, IRON, { ry: H, n: 8, sp: 1 });
      });
      b.at(1.7, 0, 0.7, 0, () => {
        b.box(0, 0, 0, 1.5, 0.12, 1.5, S.timber);
        for (const s of [-1, 1]) for (const z of [-1, 1]) b.bar([s * 0.72, 0, z * 0.72], [s * 0.3, 3.6, z * 0.3], 0.13, S.timber);
        for (const y of [1.2, 2.4])
          if (!b.far)
            for (const [p, q] of [
              [
                [-1, -1],
                [1, -1],
              ],
              [
                [1, -1],
                [1, 1],
              ],
              [
                [1, 1],
                [-1, 1],
              ],
              [
                [-1, 1],
                [-1, -1],
              ],
            ]) {
              const e = 0.72 - (y / 3.6) * 0.42,
                g = 0.72 - ((y - 1.1) / 3.6) * 0.42;
              b.bar([p[0] * e, y, p[1] * e], [q[0] * e, y, q[1] * e], 0.08, S.timber);
              b.bar([p[0] * e, y, p[1] * e], [q[0] * g, y - 1.1, q[1] * g], 0.06, S.timber);
            }
        b.box(0, 3.55, 0, 0.9, 0.1, 0.9, S.timber);
        b.at(0, 4.35, 0, 0, () => top(b, S, 1.1, 1.1, 0, S.timber, { form: 'gable', pitch: 0.8, ov: 0.12, m: S.form === 'flat' ? S.shut : S.roof }));
        if (!b.far) for (const s of [-1, 1]) for (const z of [-1, 1]) b.bar([s * 0.4, 3.6, z * 0.4], [s * 0.4, 4.38, z * 0.4], 0.07, S.timber);
        b.part('wheel', 'wheel', [0, 3.98, 0], 'z', (p) => wheel(p, 0, 0, 0, 0.36, 0.1, IRON, { n: 12, sp: 3 }));
        b.bar([0.02, 3.9, 0], [0.02, 0.4, 0], 0.03, '#cbb98e|6');
      });
      b.at(1.7, 0, -1, 0, () => {
        b.box(0, 0, 0, 1.5, 1.1, 1.2, S.timber, { f: 'fblr' });
        top(b, S, 1.5, 1.2, 1.1, S.timber, { pitch: Math.max(0.5, S.pitch) });
      });
      heap(b, 0.5, 2.3, 0.6, 0.5, '#6a6f7a|10');
      heap(b, 2.5, 2.4, 0.5, 0.42, COAL);
      logs(b, -2.5, 2, 3, 1.3, H);
    },
  ],
  gp_foundry: [
    'Foundry',
    'build',
    [7, 6, 6.6],
    (b, S, k) => {
      const m = S.id === 'desert' ? S.plaster : S.brick;
      yard(b, 0, 0.4, 7, 5.2, '#6b6157|8');
      b.at(-0.9, 0, -1, 0, () => {
        b.box(0, 0, 0, 5, 1.8, 3, m, { f: 'fblr' });
        b.box(0, 0, 0, 5.1, 0.3, 3.1, S.stone);
        b.at(0, 0, 1.5, 0, () => {
          for (const x of [-1.65, 0, 1.65]) {
            b.poly(
              arc(x, 0, 1.2, 1.5, 1).map((p) => [...p, 0.02]),
              S.trim,
            );
            b.poly(
              arc(x, 0, 1.0, 1.38, 1).map((p) => [...p, 0.035]),
              x ? '#2a1c14|0' : '#ff9440|11',
            );
          }
          b.light(0, 0.7, 0.6, 1.4);
        });
        b.at(0, 0, -1.5, PI, () => row(b, S, 5, 4, 0.7, 0.5, 0.7, { a: 1 }));
        top(b, S, 5, 3, 1.8, m, { pitch: Math.max(0.55, S.pitch * 0.8), form: S.form === 'flat' ? 'flat' : 'gable' });
        if (S.form !== 'flat') b.box(0, 1.8 + Math.max(0.55, S.pitch * 0.8) * 1.5 - 0.12, 0, 3.2, 0.4, 0.6, S.timber);
      });
      b.at(2.4, 0, -1, 0, () => {
        b.lathe(
          0,
          0,
          0,
          [
            [1.05, 0],
            [0.95, 1.4],
            [0.62, 3.2],
            [0.55, 4.8],
            [0.66, 4.9],
            [0.66, 5.1],
            [0.46, 5.1],
            [0.46, 4.9],
          ],
          10,
          S.stone,
          { flat: false },
        );
        for (const y of [0.9, 1.9, 3.1])
          b.lathe(
            0,
            y,
            0,
            [
              [1.06 - y * 0.13, 0],
              [1.06 - y * 0.14, 0.09],
            ],
            10,
            IRON,
            { flat: false },
          );
        b.at(
          0,
          0,
          1,
          0,
          () => {
            b.poly(
              arc(0, 0.1, 0.7, 0.7, 1).map((p) => [...p, 0.06]),
              S.trim,
            );
            b.poly(
              arc(0, 0.1, 0.52, 0.58, 1).map((p) => [...p, 0.08]),
              '#ff8030|11',
            );
            b.light(0, 0.5, 0.5, 1.6);
          },
          -0.06,
        );
        b.puff(0, 5.2, 0, 1.6);
        b.light(0, 5.4, 0, 0.9);
      });
      b.part('waterwheel', 'wheel', [-3.55, 0.95, -1], 'x', (p) => {
        p.at(0, 0, 0, H, () => {
          wheel(p, 0, 0, 0, 1, 0.34, S.timber, { n: 12, sp: 4 });
          if (!p.far)
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * 2 * PI;
              p.at(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0, 0, () => p.box(0, -0.1, 0, 0.22, 0.04, 0.36, S.timber), 0, a);
            }
        });
      });
      [
        [-2.2, 1.7],
        [-1.3, 1.9],
        [-0.4, 1.7],
      ].forEach(([x, z], i) => cannon(b, x, 0, z, 0.1 * i, 0.9, { m: i === 1 ? IRON : BRASS }));
      heap(b, 1.9, 1.7, 0.6, 0.5, COAL);
      heap(b, 2.9, 1.2, 0.45, 0.35, '#7a5a48|10');
      if (!b.far)
        for (let i = 0; i < 6; i++)
          b.lathe(
            0.8 + (i % 3) * 0.17,
            i > 2 ? 0.12 : 0,
            2.2 + (i > 2 ? 0.08 : 0),
            [
              [0.05, 0],
              [0.085, 0.085],
              [0, 0.17],
            ],
            6,
            IRON,
            { soft: 1 },
          );
    },
  ],
  gp_workshop: [
    'Workshop',
    'build',
    [5, 4, 3.8],
    (b, S, k) => {
      b.at(-0.5, 0, -0.4, 0, () => {
        b.box(0, 0, 0, 3.8, 1.3, 2.8, S.stone, { f: 'fblr' });
        b.at(0, 0, 1.4, 0, () => {
          b.plate(-0.8, 0, 1.5, 1.08, '#2a1c14|0', 0.02);
          if (!b.far) for (const x of [-1.6, -0.8, 0]) b.box(x, 0, 0.05, 0.1, 1.15, 0.1, S.timber);
          b.box(-0.8, 1.08, 0.05, 1.8, 0.12, 0.12, S.timber);
          win(b, S, 1.2, 0.45, 0.8, 0.5, { a: 0, cols: 2 });
          b.light(-0.8, 0.6, 0.3, 0.8);
        });
        b.at(0, 0, -1.4, PI, () => row(b, S, 3.8, 3, 0.45, 0.4, 0.5, {}));
        top(b, S, 3.8, 2.8, 1.3, S.stone, { pitch: Math.max(0.65, S.pitch) });
        if (S.form !== 'flat') dormer(b, S, 0.9, 1.45, 1.2, 0.7, 0.6, { d: 0.9, wall: S.timber });
        chimney(b, -1.3, 1.4, -0.4, S.form === 'flat' ? 1.1 : 1.9, { w: 0.46, pots: 2, smoke: 0.9 });
      });
      b.at(1.95, 0, -0.5, 0, () => {
        for (const z of [-1, 1]) b.box(0.4, 0, z, 0.1, 1, 0.1, S.timber);
        b.poly(
          [
            [-0.55, 1.25, 1.2],
            [0.6, 0.95, 1.2],
            [0.6, 0.95, -1.2],
            [-0.55, 1.25, -1.2],
          ],
          S.timber,
        );
        logs(b, 0, 0, 3, 1.6, H);
      });
      if (!b.far) {
        b.at(0.5, 0, 1.5, 0.4, () => {
          b.box(0, 0.35, 0, 0.9, 0.07, 0.35, WOOD);
          for (const s of [-1, 1]) b.box(s * 0.35, 0, 0, 0.07, 0.35, 0.3, WOOD);
          gear(b, 0.01, 0.01, 6, IRON);
        });
        b.at(-1.9, 0.25, 1.5, 0.3, () => gear(b, 0.3, 0.08, 10, BRASS, { hub: IRON }), -0.2);
      }
      crate(b, 1.6, 0, 1.6, 0.4, 0.3);
      crate(b, 1.1, 0, 1.75, 0.3, 0.8);
      barrel(b, 2.1, 0, 1.4);
    },
  ],
  gp_barracks: [
    'Barracks',
    'build',
    [8, 5, 4.4],
    (b, S, k) => {
      const m = S.id === 'north' ? S.timber : S.id === 'desert' ? S.plaster : S.brick;
      block(b, S, 0, -1, 7.4, 2.6, 2, 1.02, m, {
        nf: 8,
        nb: 8,
        ns: 2,
        skip: (i) => i === 3 || i === 4,
        quoin: 1,
        ww: 0.34,
        win: { a: 0 },
        top: { pitch: Math.max(0.6, S.pitch) },
      });
      b.at(0, 0, 0.3, 0, () => {
        b.box(0, 0, 0.1, 1.6, 2.4, 0.3, S.ashlar, { f: 'flrt' });
        b.at(0, 0, 0.25, 0, () => {
          b.poly(
            arc(0, 0, 1, 1.35, 1).map((p) => [...p, 0.02]),
            DARK,
          );
          gableTop(b, S, 1.6, 2.4, 0.5, S.ashlar, { form: 'pediment' });
          clock(b, 1.85, 0.26, 0.03);
        });
        for (const x of [-1.15, 1.15]) banner(b, S, x, 1.95, 0.4, 0.9);
      });
      yard(b, 0, 1.4, 7.6, 2.1);
      for (const x of [-3, 3]) {
        cannon(b, x, 0, 1.7, 0, 1);
      }
      flag(b, S, 0, 0, 1.9, 2.6, 0.95);
      if (!b.far)
        for (const x of [-1.8, 1.8]) {
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * 2 * PI;
            b.bar([x + Math.sin(a) * 0.2, 0, 1.6 + Math.cos(a) * 0.2], [x, 0.85, 1.6], 0.035, i ? WOOD : IRON);
          }
        }
      b.box(-3.55, 0, 1.6, 0.5, 1, 0.5, S.c1.replace('|6', '|1'));
      b.lathe(
        -3.55,
        1,
        1.6,
        [
          [0.42, 0],
          [0, 0.4],
        ],
        4,
        S.c2.replace('|6', '|1'),
      );
    },
  ],
  gp_armoury: [
    'Armoury',
    'build',
    [6, 5, 5],
    (b, S, k) => {
      b.box(0, 0, -0.4, 5, 0.6, 3.8, S.stone, { in: 0.12 });
      block(b, S, 0, -0.4, 4.6, 3.4, 2, 1.1, S.ashlar, {
        nf: 5,
        nb: 5,
        ns: 3,
        ww: 0.24,
        wh: 0.4,
        skip: (i) => i === 2,
        win: { a: 0 },
        quoin: S.brick,
        band: 0,
        top: S.form === 'flat' ? {} : { form: 'hip', pitch: Math.max(0.6, S.pitch) },
      });
      b.at(0, 0, 1.3, 0, () => {
        b.box(0, 0, 0.14, 1.5, 1.5, 0.28, S.trim, { f: 'flrt' });
        door(b, S, 0, 0.9, 1.2, { a: 1, m: '#4a3a2c|1' });
        b.at(0, 0, 0.28, 0, () => {
          b.poly(
            arc(0, 0, 0.92, 1.18, 1).map((p) => [...p, 0.02]),
            '#4a3a2c|1',
          );
          if (!b.far) for (const y of [0.3, 0.75]) b.box(0, y, 0.03, 0.86, 0.06, 0.03, IRON);
        });
        b.lathe(
          0,
          1.5,
          0.14,
          [
            [0.2, 0],
            [0.24, 0.14],
            [0, 0.4],
          ],
          8,
          BRASS,
          { soft: 1 },
        );
      });
      for (const x of [-1.35, 1.35])
        b.at(x, 1.55, 1.34, 0, () => {
          b.bar([-0.35, 0, 0], [0.35, 0.6, 0], 0.07, STEEL);
          b.bar([0.35, 0, 0.02], [-0.35, 0.6, 0.02], 0.07, STEEL);
          b.poly(
            [
              [-0.18, 0.3, 0.06],
              [0, 0.05, 0.06],
              [0.18, 0.3, 0.06],
              [0.15, 0.55, 0.06],
              [-0.15, 0.55, 0.06],
            ],
            S.c1,
          );
        });
      for (const x of [-2, 2]) cannon(b, x, 0, 2, 0, 0.95);
      if (!b.far)
        for (const s of [-1, 1])
          for (let i = 0; i < 4; i++)
            b.lathe(
              s * 1.15 + (i % 3) * 0.17 - 0.17,
              i > 2 ? 0.12 : 0,
              2.1,
              [
                [0.05, 0],
                [0.085, 0.085],
                [0, 0.17],
              ],
              6,
              IRON,
              { soft: 1 },
            );
      for (const x of [-0.4, 0, 0.4]) barrel(b, x * 1 + 2.2, 0, -2.25);
    },
  ],
  gp_soldierschool: [
    "Soldiers' school",
    'build',
    [8, 7, 4.8],
    (b, S, k) => {
      yard(b, 0, 1.2, 7.8, 4.4);
      const m = S.id === 'north' || S.id === 'desert' ? S.plaster : smooth(S);
      block(b, S, 0, -2.3, 5, 2, 2, 1.06, m, {
        nf: 5,
        nb: 5,
        ns: 2,
        quoin: 1,
        skip: (i) => i === 2,
        win: { hood: 0 },
        top: { pitch: Math.max(0.5, S.pitch) },
      });
      b.at(0, 0, -1.3, 0, () => {
        door(b, S, 0, 0.62, 0.9, { a: 1, steps: 2, y: 0.1, lamp: 1 });
        banner(b, S, -0.5, 2, 0.26, 0.8);
        banner(b, S, 0.5, 2, 0.26, 0.8);
      });
      for (const s of [-1, 1]) block(b, S, s * 3.2, -1.7, 1.4, 3.2, 1, 1.15, m, { nf: 1, nb: 1, ns: 3, top: { pitch: Math.max(0.5, S.pitch) } });
      [
        [-2.8, 1],
        [-1.4, 1.4],
      ].forEach(([x, z]) =>
        b.at(x, 0, z, 0, () => {
          b.box(0, 0, 0, 0.07, 0.9, 0.07, WOOD);
          b.box(0, 0.5, 0, 0.6, 0.07, 0.07, WOOD);
          b.lathe(
            0,
            0.35,
            0,
            [
              [0.13, 0],
              [0.18, 0.28],
              [0.1, 0.5],
              [0.12, 0.62],
              [0, 0.75],
            ],
            6,
            '#c9a24b|2',
            { soft: 1 },
          );
        }),
      );
      for (const x of [0.8, 2, 3.2])
        b.at(x, 0, 2.9, PI, () => {
          for (const s of [-1, 1]) b.bar([s * 0.3, 0, 0], [0, 1.1, 0], 0.06, WOOD);
          [
            [0.36, '#efe6d0|0'],
            [0.25, '#b5342a|0'],
            [0.12, '#efe6d0|0'],
          ].forEach(([r, c], i) =>
            b.poly(
              Array.from({ length: 10 }, (_, j) => [Math.cos((j / 10) * 2 * PI) * r, 0.65 + Math.sin((j / 10) * 2 * PI) * r, 0.04 + i * 0.012]),
              c,
            ),
          );
        });
      cannon(b, 1, 0, 0.6, 0.3, 1);
      fence(
        b,
        [
          [-3.9, 0],
          [-3.9, 3.35],
          [-0.6, 3.35],
        ],
        0.5,
        S.timber,
        0.55,
      );
      fence(
        b,
        [
          [0.6, 3.35],
          [3.9, 3.35],
          [3.9, 0],
        ],
        0.5,
        S.timber,
        0.55,
      );
      flag(b, S, 0, 0, 1.2, 3, 1);
    },
  ],
  gp_warehouse: [
    'Warehouse',
    'build',
    [5, 5, 4.6],
    (b, S, k) => {
      const m = S.id === 'desert' ? S.plaster : S.id === 'north' || S.id === 'forest' ? S.timber : S.brick,
        h = S.form === 'flat' ? 2.6 : 2.2;
      b.box(0, 0, -0.3, 4.4, h, 3.8, m, { f: 'fblr' });
      b.box(0, 0, -0.3, 4.5, 0.3, 3.9, S.stone);
      const p = Math.max(0.7, Math.min(1, S.pitch));
      if (S.form === 'flat') b.at(0, 0, -0.3, 0, () => top(b, S, 4.4, 3.8, h, m));
      else
        for (const s of [-1, 1]) {
          b.at(s * 1.1, 0, -0.3, -H, () =>
            roof(b, S.roof, {
              w: 3.8,
              d: 2.2,
              y: h,
              prof: [
                [0, 0],
                [1.1, 1.1 * p],
              ],
              open: 'l',
              ov: 0,
              wall: m,
            }),
          );
          b.at(s * 1.1, 0, 1.6, 0, () => gableTop(b, S, 2.2, h, 1.1 * p + 0.07, m, { z: 0.04 }));
        }
      b.at(0, 0, 1.6, 0, () => {
        for (const s of [-1, 1]) {
          b.poly(
            arc(s * 1.1, 0, 0.95, 1.05, 1).map((q) => [...q, 0.025]),
            S.trim,
          );
          b.poly(
            arc(s * 1.1, 0, 0.8, 0.97, 1).map((q) => [...q, 0.04]),
            S.shut,
          );
          b.plate(s * 1.1, 1.32, 0.6, 0.66, S.shut, 0.03);
          if (!b.far) {
            for (const q of [-0.68, 0.68]) win(b, S, s * 1.1 + q, 1.4, 0.26, 0.42, { a: 0 });
            b.bar([s * 1.1, h + 0.62, 0], [s * 1.1, h + 0.62, 0.6], 0.09, S.timber, { cap: 1 });
            b.bar([s * 1.1, h + 0.6, 0.54], [s * 1.1, 0.9 + s * 0.3, 0.54], 0.025, '#cbb98e|6');
            crate(b, s * 1.1, 0.5 + s * 0.3, 0.54, 0.34, 0.3);
          }
        }
      });
      for (const s of [-1, 1]) b.at(s * 2.2, 0, -0.3, s * H, () => row(b, S, 3.6, 3, 1.2, 0.34, 0.5, { a: 0, s: 1 }));
      crate(b, 0, 0, 2.1, 0.4, 0.2);
      crate(b, 0.1, 0.34, 2.1, 0.3, 0.7);
      barrel(b, -0.45, 0, 2.1);
      barrel(b, 2.1, 0, 2);
      sack(b, -2, 0, 2);
    },
  ],
  gp_powder: [
    'Powder house',
    'build',
    [4, 4, 3.4],
    (b, S, k) => {
      b.sweep(
        [
          [-1.8, -1.8],
          [-1.8, 1.8],
          [1.8, 1.8],
          [1.8, -1.8],
        ].reverse(),
        [
          [0.14, 0],
          [0.14, 0.75],
          [-0.14, 0.75],
          [-0.14, 0],
        ],
        S.stone,
        { loop: 1 },
      );
      b.box(0, 0, 0, 2.1, 1.3, 2.1, S.ashlar, { f: 'fblr' });
      for (const s of [-1, 1]) for (const z of [-0.7, 0.7]) b.box(s * 1.14, 0, z, 0.3, 1.1, 0.3, S.ashlar, { in: 0.05 });
      b.lathe(
        0,
        1.3,
        0,
        [
          [1.62, 0],
          [1.2, 0.5],
          [0.5, 0.95],
          [0, 1.05],
        ],
        4,
        S.form === 'flat' ? S.plaster : S.stone,
        { flat: true },
      );
      b.at(0, 0, 1.05, 0, () => {
        door(b, S, 0, 0.5, 0.85, { a: 1, m: '#4a3a2c|1' });
      });
      b.cyl(0, 2.2, 0, 0.03, 0.015, 1.1, 4, GOLD);
      b.plate(0, 0, 0.8, 0.76, S.timber, 1.95);
      for (const [x, z] of [
        [1.4, 1.35],
        [1.1, 1.45],
        [1.45, 1.05],
      ])
        barrel(b, x, 0, z);
    },
  ],
  // the star fort: every piece 4 wide on the line of the wall (z = 0, enemy at +z), 3.1 high. join = where the next piece goes on
  gp_wall: [
    'Fort wall',
    'wall',
    [4, 3.4, 3.1],
    (b, S, k) => {
      wallRun(b, S, [
        [-2, 0],
        [2, 0],
      ]);
      if (!b.far)
        for (const x of [-1, 1]) {
          b.at(x, 0, 0, 0, () => {
            b.box(0, 2.62, 0.34, 0.36, 0.42, 0.66, DARK, { f: 't' });
          });
        }
    },
    { join: JW },
  ],
  gp_wall_guns: [
    'Fort wall with guns',
    'wall',
    [4, 3.4, 3.1],
    (b, S, k) => {
      const r = rampart(S);
      wallRun(b, S, [
        [-2, 0],
        [2, 0],
      ]);
      for (const x of [-1, 1]) {
        cannon(b, x, 2.42, -0.35, 0, 1.15, { m: IRON, fort: 1 });
        b.box(x, 3.02, 0.3, 0.4, 0.1, 0.72, '#8d7a5c|8', { f: 't' });
      }
      if (!b.far)
        for (let i = 0; i < 5; i++)
          b.lathe(
            -0.17 + (i % 3) * 0.17,
            i > 2 ? 2.54 : 2.42,
            -0.8,
            [
              [0.05, 0],
              [0.085, 0.085],
              [0, 0.17],
            ],
            6,
            IRON,
            { soft: 1 },
          );
    },
    { join: JW },
  ],
  gp_bastion: [
    'Star bastion',
    'wall',
    [8, 9, 4.4],
    (b, S, k) => {
      const p = [
        [-4, 0],
        [-2.1, 0],
        [-2.7, 2.1],
        [0, 5.2],
        [2.7, 2.1],
        [2.1, 0],
        [4, 0],
      ];
      wallRun(b, S, p, {});
      b.poly(
        [
          [-2.2, 2.41, 0],
          [2.2, 2.41, 0],
          [2.6, 2.41, 2],
          [0, 2.41, 4.9],
          [-2.6, 2.41, 2],
        ]
          .reverse()
          .map((q) => q)
          .reverse(),
        GRASS,
      );
      b.poly(
        [
          [-2.6, 2.41, -1.2],
          [2.6, 2.41, -1.2],
          [2.3, 2.41, 0.2],
          [-2.3, 2.41, 0.2],
        ]
          .reverse()
          .reverse(),
        EARTH,
      );
      watchBox(b, S, 0, 3.1, 5.25);
      for (const [x, z, r] of [
        [-1.55, 2.6, -0.72],
        [-0.8, 3.45, -0.72],
        [1.55, 2.6, 0.72],
        [0.8, 3.45, 0.72],
      ])
        cannon(b, x, 2.42, z, r, 1.05, { m: IRON, fort: 1 });
      for (const s of [-1, 1]) cannon(b, s * 1.7, 2.42, 1.1, s * 1.72, 1, { m: IRON, fort: 1 });
      flag(b, S, 0, 2.42, 1.2, 2.6, 1.1);
      if (!b.far) for (const x of [-0.5, 0, 0.5]) barrel(b, x, 2.42, 0.2);
    },
    {
      join: [
        { x: -4, z: 0, ry: 0 },
        { x: 4, z: 0, ry: 0 },
      ],
    },
  ],
  gp_corner: [
    'Corner bastion',
    'wall',
    [7, 7, 4.4],
    (b, S, k) => {
      const p = [
        [-4, 0],
        [-1.7, 0],
        [-1.5, 1.9],
        [2.6, 2.6],
        [1.9, -1.5],
        [0, -1.7],
        [0, -4],
      ];
      wallRun(b, S, p);
      b.poly(
        [
          [-1.8, 2.41, -0.1],
          [-1.5, 2.41, 1.6],
          [2.4, 2.41, 2.4],
          [1.6, 2.41, -1.5],
          [-0.1, 2.41, -1.8],
        ],
        GRASS,
      );
      b.poly(
        [
          [-1.8, 2.405, -1.3],
          [-1.8, 2.405, 0],
          [0, 2.405, 0],
          [0, 2.405, -1.8],
          [-1.3, 2.405, -1.8],
        ],
        EARTH,
      );
      watchBox(b, S, 2.65, 3.1, 2.65);
      for (const [x, z, r] of [
        [-0.6, 1.45, 0.12],
        [0.7, 1.7, 0.12],
        [1.45, -0.6, H - 0.12],
        [1.7, 0.7, H - 0.12],
      ])
        cannon(b, x, 2.42, z, r, 1.05, { m: IRON, fort: 1 });
      flag(b, S, 0.2, 2.42, 0.2, 2.6, 1.1);
    },
    {
      join: [
        { x: -4, z: 0, ry: 0 },
        { x: 0, z: -4, ry: H },
      ],
    },
  ],
  gp_gate: [
    'Fort gate',
    'wall',
    [4, 4, 5],
    (b, S, k) => {
      for (const s of [-1, 1])
        wallRun(
          b,
          S,
          s < 0
            ? [
                [-2, 0],
                [-1.3, 0],
              ]
            : [
                [1.3, 0],
                [2, 0],
              ],
        );
      b.box(0, 0, -0.4, 2.7, 3.5, 3, S.ashlar, { f: 'fblr' });
      for (const [z, r] of [
        [1.1, 0],
        [-1.9, PI],
      ])
        b.at(0, 0, z, r, () => {
          b.poly(
            arc(0, 0, 1.75, 2.2, 1).map((p) => [...p, 0.02]),
            S.trim,
          );
          b.poly(
            arc(0, 0, 1.4, 1.98, 1).map((p) => [...p, 0.035]),
            DARK,
          );
          if (!b.far)
            for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(s * 1.14, 0.1 + i * 0.5, 0.05, 0.36, 0.36, 0.1, S.trim, { f: 'flrt' });
          band(b, 2.7, 2.5, S.trim, 0.14, 0.12);
          banner(b, S, -0.75, 3.4, 0.36, 0.75);
          banner(b, S, 0.75, 3.4, 0.36, 0.75);
          b.poly(
            [
              [-0.24, 2.95, 0.03],
              [0, 2.65, 0.03],
              [0.24, 2.95, 0.03],
              [0.2, 3.3, 0.03],
              [-0.2, 3.3, 0.03],
            ],
            GOLD,
          );
        });
      if (!b.far) for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box(x, 0.9, 1.15, 0.06, 1, 0.05, IRON);
      b.at(0, 0, -0.4, 0, () => {
        gableTop(b, S, 2.7, 3.5, 0.55, S.ashlar, { form: 'pediment', z: 1.5 });
        top(b, S, 2.7, 3, 3.5, S.ashlar, { form: S.form === 'flat' ? 'flat' : 'hip', pitch: 0.7 });
      });
      b.box(0, 0.02, 2, 1.7, 0.1, 1.8, S.timber);
      if (!b.far) for (const s of [-1, 1]) b.bar([s * 0.75, 2.2, 1.12], [s * 0.75, 0.12, 2.8], 0.03, IRON);
      b.light(0, 1.2, 1.6, 1);
    },
    { join: JW },
  ],
  gp_ravelin: [
    'Ravelin',
    'wall',
    [8, 5, 3],
    (b, S, k) => {
      const sec = [
        [0.7, -0.3],
        [0.45, 1.5],
        [0.42, 2.05],
        [0, 2.14],
        [-0.04, 1.56],
        [-0.9, 1.52],
        [-1.5, 0],
      ];
      b.sweep(
        [
          [-3.6, -1.2],
          [0, 2.2],
          [3.6, -1.2],
        ],
        sec,
        [S.ashlar, S.brick, GRASS, S.brick, EARTH, GRASS],
        { end: S.stone },
      );
      b.poly(
        [
          [-2.6, 0.03, -1.2],
          [2.6, 0.03, -1.2],
          [0, 0.03, 1.2],
        ],
        EARTH,
      );
      for (const [x, z, r] of [
        [-1.7, 0.15, -0.75],
        [-0.75, 1, -0.75],
        [1.7, 0.15, 0.75],
        [0.75, 1, 0.75],
      ])
        cannon(b, x, 1.54, z - 0.1, r, 1, { m: IRON, fort: 1 });
      flag(b, S, 0, 0, 0.2, 3, 0.9);
    },
  ],
  // ---------------------------------------------------------------- three great works
  gp_great_foundry: [
    'Great cannon foundry and printing house',
    'great',
    [14, 11, 13],
    (b, S, k) => {
      const m = S.id === 'desert' ? S.plaster : S.brick;
      yard(b, 0, 0, 14, 11, '#84786a|8');
      // the casting hall, three bays with arches full of fire
      b.at(-3.2, 0, -1.6, 0, () => {
        b.box(0, 0, 0, 7, 3, 5.4, m, { f: 'fblr' });
        b.box(0, 0, 0, 7.2, 0.45, 5.6, S.stone);
        b.at(0, 0, 2.7, 0, () => {
          for (const x of [-2.3, 0, 2.3]) {
            b.poly(
              arc(x, 0, 1.8, 2.5, 1, 8).map((p) => [...p, 0.03]),
              S.trim,
            );
            b.poly(
              arc(x, 0, 1.5, 2.32, 1, 8).map((p) => [...p, 0.05]),
              '#2a1a12|0',
            );
            b.poly(
              arc(x, 0.05, 1.05, 1.5, 1, 8).map((p) => [...p, 0.065]),
              '#ff8a35|11',
            );
            b.light(x, 0.9, 1, 1.6);
          }
          for (const x of [-3.42, -1.15, 1.15, 3.42]) {
            b.box(x, 0, 0.12, 0.34, 3.05, 0.24, S.ashlar, { f: 'flrt' });
            if (!b.far)
              b.lathe(
                x,
                3.05,
                0.12,
                [
                  [0.2, 0],
                  [0.24, 0.16],
                  [0, 0.42],
                ],
                8,
                S.trim,
                { soft: 1 },
              );
          }
          band(b, 7, 2.8, S.trim, 0.16, 0.16);
        });
        b.at(0, 0, -2.7, PI, () => row(b, S, 6.8, 5, 0.9, 0.7, 1.3, { a: 1, cols: 1 }));
        b.at(-3.5, 0, 0, -H, () => row(b, S, 5, 4, 0.9, 0.6, 1.3, { a: 1 }));
        for (const x of [-2.33, 0, 2.33])
          b.at(x, 0, 0, H, () =>
            roof(b, S.form === 'flat' ? '#8a5a3f|5' : S.roof, {
              w: 5.4,
              d: 2.33,
              y: 3,
              prof: [
                [0, 0],
                [1.165, 0.95],
              ],
              wall: m,
              ov: 0.02,
              open: 'lr',
            }),
          );
        for (const x of [-2.33, 0, 2.33])
          b.at(x, 0, 2.7, 0, () => {
            gableTop(b, S, 2.33, 3, 1.05, m, {
              z: 0.06,
              form: S.id === 'north' || S.id === 'mountain' || S.id === 'forest' ? 'step' : undefined,
              n: 3,
            });
            b.poly(
              Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * 2 * PI) * 0.26, 3.42 + Math.sin((i / 10) * 2 * PI) * 0.26, 0.09]),
              GLASS,
              { uv: Array.from({ length: 10 }, (_, i) => [0.5 + Math.cos((i / 10) * 2 * PI) * 0.45, 0.5 + Math.sin((i / 10) * 2 * PI) * 0.45]) },
            );
          });
      });
      // two furnace towers
      for (const [x, z, h] of [
        [-5.4, -4.4, 8.6],
        [-1, -4.4, 7.4],
      ])
        b.at(x, 0, z, 0, () => {
          b.lathe(
            0,
            0,
            0,
            [
              [1.25, 0],
              [1.15, 1.6],
              [0.78, 3.6],
              [0.66, h - 0.7],
              [0.86, h - 0.45],
              [0.86, h - 0.1],
              [0.56, h - 0.1],
              [0.56, h - 0.5],
            ],
            14,
            m,
            { flat: false },
          );
          if (!b.far)
            for (let i = 0; i < 4; i++) {
              const y = 1.2 + i * 1.5;
              b.lathe(
                0,
                y,
                0,
                [
                  [1.2 - Math.min(0.5, y * 0.12), 0],
                  [1.2 - Math.min(0.5, y * 0.12), 0.12],
                ],
                14,
                IRON,
                { flat: false },
              );
            }
          b.puff(0, h, 0, 2.2);
          b.light(0, h + 0.3, 0, 1);
        });
      // the printing house with its glass lantern and the open book
      b.at(3.9, 0, -1.2, 0, () => {
        block(b, S, 0, 0, 5, 4.6, 3, 1.15, S.id === 'north' ? S.plaster : S.trim, {
          nf: 5,
          nb: 5,
          ns: 5,
          ww: 0.5,
          wh: 0.62,
          wy: 0.22,
          skip: (i) => i === 2,
          win: { hood: 1, a: 1, t: S.ashlar },
          quoin: S.ashlar,
          bm: S.ashlar,
          top: { form: S.form === 'flat' ? 'flat' : 'mansard' },
        });
        b.at(0, 0, 2.3, 0, () => {
          portico(b, S, 2, 1.5, 4, 0.8, { ph: 0.5, r: 0.1, y: 0.2, m: S.ashlar });
          door(b, S, 0, 0.8, 1.15, { a: 1, y: 0.2 });
          for (const x of [-1.9, 1.9]) banner(b, S, x, 3.2, 0.5, 1.6);
        });
        const y = S.form === 'flat' ? 3.6 : 4.3;
        b.lathe(
          0,
          y,
          0,
          [
            [1.25, 0],
            [1.25, 0.3],
            [1.05, 0.34],
          ],
          8,
          S.ashlar,
          { flat: true },
        );
        b.lathe(
          0,
          y + 0.3,
          0,
          [
            [1.0, 0],
            [1.0, 1.1],
          ],
          8,
          GLASS,
          { flat: true },
        );
        if (!b.far)
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * 2 * PI;
            b.bar([Math.sin(a) * 1.02, y + 0.3, Math.cos(a) * 1.02], [Math.sin(a) * 1.02, y + 1.4, Math.cos(a) * 1.02], 0.12, S.ashlar);
          }
        b.lathe(
          0,
          y + 1.4,
          0,
          [
            [1.18, 0],
            [1.18, 0.14],
            [1, 0.16],
          ],
          8,
          S.ashlar,
          { flat: true },
        );
        const h = dome(b, S, 0, y + 1.54, 0, 1.0, { ribs: 8, form: S.top === 'onion' ? 'onion' : 'round' });
        b.light(0, y + 1, 0, 1.6);
        if (S.form !== 'flat') for (const x of [-1.7, 1.7]) dormer(b, S, x, 3.6, 2.25, 0.7, 0.72, { d: 0.5, wall: S.trim });
        b.at(0, y + 1.5 + h, 0, 0, () => {
          for (const s of [-1, 1])
            b.poly(
              [
                [0, 0.1, 0.06],
                [s * 0.6, 0.3, 0.06],
                [s * 0.6, 0.95, 0.06],
                [0, 0.75, 0.06],
              ][s > 0 ? 'slice' : 'reverse'](),
              '#f3ead2|0',
            );
          for (const s of [-1, 1])
            b.poly(
              [
                [0, 0.05, 0],
                [s * 0.66, 0.26, 0],
                [s * 0.66, 1, 0],
                [0, 0.8, 0],
              ][s > 0 ? 'reverse' : 'slice'](),
              GOLD,
            );
        });
      });
      // the great crane lifting a giant gun, and finished guns in rows
      b.at(-3.2, 0, 3, 0, () => {
        b.at(0, 0, 0, 0.35, () => {
          b.cyl(0, 0, 0, 0.7, 0.62, 0.35, 10, S.stone);
          b.box(0, 0.35, 0, 0.28, 3.4, 0.28, S.timber);
          b.bar([0, 3.5, 0], [2.6, 4.1, 0], 0.2, S.timber, { cap: 1 });
          b.bar([0, 1.6, 0], [1.7, 3.8, 0], 0.13, S.timber);
          b.bar([0, 3.7, 0], [-1.2, 1.4, 0], 0.07, IRON);
          b.box(-1.2, 0.95, 0, 0.7, 0.55, 0.7, S.stone);
          b.bar([2.45, 4.05, 0], [2.45, 2.1, 0], 0.04, IRON);
          b.at(2.45, 1.85, 0, 0, () =>
            b.at(
              0,
              0,
              0,
              0,
              () =>
                b.lathe(
                  0,
                  -1.1,
                  0,
                  [
                    [0, -0.12],
                    [0.34, 0],
                    [0.34, 0.8],
                    [0.25, 1.3],
                    [0.2, 2.3],
                    [0.27, 2.45],
                    [0.14, 2.5],
                  ],
                  12,
                  BRASS,
                  { flat: false },
                ),
              H,
            ),
          );
          if (!b.far) b.part('treadwheel', 'wheel', [0, 1.1, 0.45], 'z', (p) => wheel(p, 0, 0, 0, 0.75, 0.3, S.timber, { n: 14, sp: 4 }));
        });
      });
      for (let i = 0; i < 6; i++) cannon(b, 0.9 + (i % 3) * 0.95 - (i > 2 ? 0 : 0), 0, i > 2 ? 4.7 : 3.4, 0, 1.15, { m: i % 2 ? IRON : BRASS });
      for (const [x, z] of [
        [4.8, 3.6],
        [5.9, 4],
      ])
        b.at(x, 0, z, 0.2, () => {
          b.box(0, 0.25, 0, 0.9, 0.12, 0.6, WOOD);
          for (let i = 0; i < 3; i++) b.box(0, 0.37 + i * 0.13, 0, 0.7, 0.11, 0.45, i % 2 ? '#e9dfc6|0' : '#f3ead2|0');
          for (const s of [-1, 1]) wheel(b, s * 0.4, 0.16, 0, 0.16, 0.05, WOOD, { n: 8, sp: 2 });
        });
      heap(b, -6.2, 2.2, 0.8, 0.75, COAL);
      heap(b, -5.2, 3.2, 0.6, 0.5, '#7a5a48|10');
      for (const s of [-1, 1]) lampPost(b, S, s * 1.6 + 3.9, 3.2, 1.5);
      flag(b, S, -3.2, 4.05, 1.1, 2, 1.2);
    },
  ],
  gp_great_dome: [
    'Cathedral of the great dome',
    'great',
    [11, 14, 17],
    (b, S, k) => {
      const m = S.id === 'north' ? S.plaster : S.ashlar;
      b.box(0, 0, 0, 10.6, 0.3, 13.6, S.stone, { in: 0.1 });
      b.at(0, 0.3, 0, 0, () => {
        const wing = (x, z, w, d) => {
          b.box(x, 0, z, w, 3.6, d, m, { f: 'fblr' });
          b.box(x, 3.6, z, w + 0.3, 0.2, d + 0.3, S.trim, { f: 'fblrtu' });
          b.at(x, 0, z, d > w ? H : 0, () =>
            roof(b, S.form === 'flat' ? S.dome : S.roof, {
              w: Math.max(w, d),
              d: Math.min(w, d),
              y: 3.75,
              prof: [
                [0, 0],
                [Math.min(w, d) / 2, Math.min(w, d) * 0.3],
              ],
              wall: S.trim,
              ov: 0.14,
              barge: S.trim,
            }),
          );
        };
        wing(0, 0.6, 3.8, 11.4);
        wing(0, -1.4, 9.6, 3.8);
        for (const s of [-1, 1]) {
          for (const [x, z, ry, n, W] of [
            [s * 1.9, 3.4, s * H, 3, 4.6],
            [s * 4.8, -1.4, s * H, 2, 3.2],
          ])
            b.at(x, 0, z, ry, () => {
              row(b, S, W, n, 1, 0.7, 1.9, { a: 1, e: 0.1 });
              if (!b.far) for (let i = 0; i <= n; i++) b.box((i / n - 0.5) * W, 0, 0.1, 0.24, 3.6, 0.2, S.trim, { f: 'flr' });
            });
          b.lathe(
            s * 1.9 * 0,
            0,
            0,
            [
              [0.01, 0],
              [0.01, 0.01],
            ],
            4,
            S.trim,
          );
        }
        b.lathe(
          0,
          0,
          -5.2,
          [
            [1.8, 0],
            [1.8, 3.2],
          ],
          14,
          m,
          { flat: false },
        );
        b.lathe(
          0,
          3.2,
          -5.2,
          [
            [1.95, 0],
            [1.95, 0.16],
            [1.5, 0.9],
            [0.7, 1.5],
            [0, 1.65],
          ],
          14,
          S.dome,
          { soft: 1, flat: false },
        );
        // drum, columns, dome
        b.at(0, 0, -1.4, 0, () => {
          b.lathe(
            0,
            3.6,
            0,
            [
              [2.9, 0],
              [2.7, 0.9],
            ],
            8,
            S.trim,
            { flat: true },
          );
          b.cyl(0, 4.4, 0, 1.95, 1.95, 2.2, 20, m, { cap: 0 });
          for (let i = 0; i < 16; i++) {
            const a = ((i + 0.5) / 16) * 2 * PI;
            if (!b.far || i % 2) column(b, S, Math.sin(a) * 2.25, 4.45, Math.cos(a) * 2.25, 0.1, 1.95, { n: 6 });
            b.at(0, 0, 0, (i / 16) * 2 * PI, () => b.at(0, 0, 1.94, 0, () => i % 2 || win(b, S, 0, 4.95, 0.44, 1.05, { a: 1, sill: 0 })));
          }
          b.lathe(
            0,
            6.4,
            0,
            [
              [2.45, 0],
              [2.5, 0.22],
              [2.1, 0.28],
              [2.05, 0.7],
            ],
            20,
            S.trim,
            { flat: false },
          );
          const h = dome(b, S, 0, 7.05, 0, 2.1, {
            lantern: 1,
            ribs: b.far ? 0 : 12,
            n: 22,
            k: S.top === 'onion' || S.id === 'north' ? 1.6 : 1.2,
            rib: S.id === 'empire' ? S.trim : GOLD,
          });
          b.light(0, 7.4 + h, 0, 1.4);
        });
        // west front with two towers
        b.at(0, 0, 6.3, 0, () => {
          portico(b, S, 3.4, 2.5, 6, 0.9, { ph: 0.75, r: 0.14, y: 0 });
          door(b, S, 0, 0.9, 1.7, { a: 1, steps: 0 });
          for (const x of [-1.05, 1.05]) door(b, S, x, 0.5, 1.2, { a: 1, steps: 0 });
        });
        for (const s of [-1, 1])
          b.at(s * 2.75, 0, 5.5, 0, () => {
            b.box(0, 0, 0, 1.7, 5.4, 1.7, m, { f: 'fblr' });
            for (const q of [0, H, -H, PI])
              b.at(0, 0, 0, q, () =>
                b.at(0, 0, 0.85, 0, () => {
                  b.poly(
                    arc(0, 4.05, 0.85, 1.1, 1).map((p) => [...p, 0.02]),
                    S.trim,
                  );
                  b.poly(
                    arc(0, 4.1, 0.64, 0.96, 1).map((p) => [...p, 0.035]),
                    DARK,
                  );
                  win(b, S, 0, 1.2, 0.5, 1.3, { a: 1 });
                  if (!q) clock(b, 3.25, 0.34, 0.03);
                  band(b, 1.7, 3.75, S.trim, 0.12, 0.09);
                  if (!b.far) for (const x of [-0.75, 0.75]) b.box(x, 0, 0.04, 0.18, 5.4, 0.08, S.trim, { f: 'flr' });
                }),
              );
            crown(b, S, 0, 5.4, 0, 0.85, { k: 1.05 });
          });
      });
      for (let i = 0; i < 3; i++) b.box(0, 0, 7.2 - i * 0.18, 4.4 - i * 0.2, 0.1 + i * 0.1, 0.6, S.trim);
      for (const s of [-1, 1]) {
        lampPost(b, S, s * 4.4, 6.4, 1.5);
        if (!b.far) for (const z of [2.2, 4]) tree(b, s * 4.1, z, 1.5, '#4f6b3a|7');
      }
    },
  ],
  gp_observatory: [
    'Royal observatory',
    'great',
    [10, 10, 12],
    (b, S, k) => {
      const m = S.id === 'north' || S.id === 'coast' ? S.plaster : S.ashlar;
      b.lathe(
        0,
        0,
        0,
        [
          [4.9, 0],
          [4.7, 0.5],
          [4.2, 0.55],
        ],
        8,
        S.stone,
        { flat: true },
      );
      b.lathe(
        0,
        0.55,
        0,
        [
          [4.65, 0],
          [0, 0.001],
        ],
        8,
        '#b5a382|8',
        { flat: true },
      );
      b.at(0, 0.5, 0, 0, () => {
        b.lathe(
          0,
          0,
          0,
          [
            [3, 0],
            [3, 2.4],
          ],
          8,
          m,
          { flat: true },
        );
        b.lathe(
          0,
          2.4,
          0,
          [
            [3.2, 0],
            [3.2, 0.2],
            [2.95, 0.22],
            [2.95, 0.5],
            [2.8, 0.5],
            [2.8, 0.2],
            [0, 0.2],
          ],
          8,
          S.trim,
          { flat: true },
        );
        for (let i = 0; i < 8; i++)
          b.at(0, 0, 0, (i / 8) * 2 * PI, () =>
            b.at(0, 0, 3 * Math.cos(PI / 8), 0, () => {
              if (i === 0) {
                door(b, S, 0, 0.9, 1.5, { a: 1, steps: 0, lamp: 1 });
              } else for (const x of [-0.55, 0.55]) win(b, S, x, 0.5, 0.52, 1.35, { a: 1, hood: 0 });
              if (!b.far) for (const x of [-1.08, 1.08]) b.box(x, 0, 0.04, 0.16, 2.4, 0.08, S.trim, { f: 'flr' });
            }),
          );
        b.lathe(
          0,
          2.6,
          0,
          [
            [2.05, 0],
            [2.05, 2.3],
          ],
          12,
          S.id === 'desert' || S.id === 'coast' ? S.plaster : S.brick,
          { flat: true },
        );
        for (let i = 0; i < 6; i++) b.at(0, 0, 0, (i / 6) * 2 * PI, () => b.at(0, 0, 2.02, 0, () => win(b, S, 0, 3.2, 0.5, 1.1, { a: 1, hood: 1 })));
        b.lathe(
          0,
          4.9,
          0,
          [
            [2.3, 0],
            [2.3, 0.18],
            [2.05, 0.2],
          ],
          16,
          S.trim,
          { flat: false },
        );
        b.lathe(
          0,
          5.1,
          0,
          [
            [2.05, 0],
            [2.05, 0.35],
          ],
          20,
          BRASS,
          { flat: false },
        );
        b.part('telescope', 'turret', [0, 5.45, 0], 'y', (p) => {
          const n = 18,
            r = 2.02,
            g = 0.24;
          for (let i = 0; i < n; i++) {
            const a0 = g + (i / n) * (2 * PI - 2 * g),
              a1 = g + ((i + 1) / n) * (2 * PI - 2 * g);
            p.lathe(
              0,
              0,
              0,
              [0, 1, 2, 3, 4, 5].map((j) => {
                const q = (j / 5) * H * 0.98;
                return [Math.cos(q) * r, Math.sin(q) * r];
              }),
              p.far ? 1 : 1,
              i % 3 === 0 ? S.trim.replace('|3', '|9').replace('|1', '|9') : S.dome,
              { a0, a1, soft: 1, flat: false },
            );
            if (p.far) i += 1;
          }
          for (const s of [-1, 1])
            for (let j = 0; j < 5; j++) {
              const q0 = (j / 5) * H,
                q1 = ((j + 1) / 5) * H,
                P = (q) => [Math.sin(s * g) * Math.cos(q) * r, Math.sin(q) * r, Math.cos(g) * Math.cos(q) * r];
              p.bar(P(q0), P(q1), 0.12, BRASS);
            }
          p.at(
            0,
            0.55,
            0.3,
            0,
            () => {
              p.lathe(
                0,
                -0.6,
                0,
                [
                  [0.2, 0],
                  [0.24, 0.1],
                  [0.24, 1.2],
                  [0.32, 1.25],
                  [0.32, 2.5],
                  [0.4, 2.55],
                  [0.4, 2.85],
                  [0.3, 2.85],
                  [0, 2.7],
                ],
                12,
                BRASS,
                { flat: false },
              );
            },
            0.95,
          );
          p.light(0, 0.6, 0.8, 1);
        });
        b.light(0, 6, 1.4, 1.4);
      });
      // instruments on the terrace
      b.at(-3.1, 0.55, 2.5, 0.5, () => {
        b.cyl(0, 0, 0, 0.4, 0.3, 0.5, 8, S.trim);
        b.at(0, 1.25, 0, 0, () => {
          for (const [ry, rx, r] of [
            [0, 0, 0.72],
            [H, 0, 0.7],
            [0, H, 0.68],
            [0.5, 0.6, 0.74],
          ])
            b.at(
              0,
              0,
              0,
              ry,
              () => {
                const n = b.far ? 6 : 14;
                for (let i = 0; i < n; i++) {
                  const a = (i / n) * 2 * PI,
                    c = ((i + 1) / n) * 2 * PI;
                  b.bar([Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(c) * r, Math.sin(c) * r, 0], 0.05, BRASS);
                }
              },
              rx,
            );
          b.lathe(
            0,
            -0.16,
            0,
            [
              [0, 0],
              [0.16, 0.16],
              [0, 0.32],
            ],
            8,
            '#3f6f9a|0',
            { soft: 1 },
          );
        });
      });
      b.at(3.1, 0.55, 2.5, -0.5, () => {
        b.box(0, 0, 0, 0.8, 0.35, 0.8, S.trim);
        b.poly(
          [
            [-0.5, 0.36, 0.5],
            [0.5, 0.36, 0.5],
            [0.5, 0.36, -0.5],
            [-0.5, 0.36, -0.5],
          ],
          S.trim,
        );
        b.slab(
          [
            [-0.4, 0.36],
            [0.4, 0.36],
            [0.4, 1.1],
          ],
          -0.04,
          0.04,
          BRASS,
        );
      });
      for (let i = 0; i < 5; i++) b.box(0, 0, 4.4 + i * 0.16, 2, 0.55 - i * 0.11, 0.17, S.trim, { f: 'flrt' });
      if (!b.far)
        for (let i = 1; i < 8; i++) {
          const a = (i / 8) * 2 * PI;
          const q = a + PI / 8;
          b.box(Math.sin(q) * 4.45, 0.5, Math.cos(q) * 4.45, 0.3, 0.75, 0.3, S.trim);
          b.lathe(
            Math.sin(q) * 4.45,
            1.25,
            Math.cos(q) * 4.45,
            [
              [0.12, 0],
              [0.18, 0.16],
              [0, 0.34],
            ],
            8,
            S.trim,
            { soft: 1 },
          );
        }
      for (const s of [-1, 1]) {
        banner(b, S, 0, 0, 0.01, 0.01);
        lampPost(b, S, s * 1.35, 4.95, 1.4);
      }
      flag(b, S, -2.2, 3.1, -1.2, 2.2, 1);
    },
  ],
});
