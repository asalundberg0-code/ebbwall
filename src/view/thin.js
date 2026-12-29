// thinning(shape, parts): the same shape with fewer corners, for things far away. Only a new list of corners is made: the numbers of the corners stay where they are and are shared.
// Corners are pulled onto a neighbour, cheapest first, until a share of the triangles is left. A corner never leaves its limb, colour or surface (group), so a spear stays a spear and a coat keeps its colour.
import * as THREE from 'three';
const SEAM = 0.6; // how much the edge of a piece resists
// parts: one or more shares, large to small; the result is one shape for each. It is a generator: each next() does a small piece of the work, the last one returns the shapes
export function* thinning(g, parts, group) {
  const P = g.attributes.position,
    I = g.index.array,
    nt = I.length / 3,
    goals = parts.map((p) => Math.max(12, Math.round(nt * p))),
    shapes = [],
    key = new Map(),
    of = new Int32Array(P.count),
    rep = [],
    grp = [];
  for (let i = 0; i < P.count; i++) {
    const G = group(i),
      k = G + ':' + Math.round(P.getX(i) * 4e3) + ',' + Math.round(P.getY(i) * 4e3) + ',' + Math.round(P.getZ(i) * 4e3);
    let v = key.get(k);
    if (v === undefined) {
      key.set(k, (v = rep.length));
      rep.push(i);
      grp.push(G);
    }
    of[i] = v;
  }
  const n = rep.length,
    X = new Float64Array(n * 3),
    Q = new Float64Array(n * 10),
    T = [],
    at = Array.from({ length: n }, () => new Set());
  for (let v = 0; v < n; v++) {
    X[v * 3] = P.getX(rep[v]);
    X[v * 3 + 1] = P.getY(rep[v]);
    X[v * 3 + 2] = P.getZ(rep[v]);
  }
  const plane = (v, a, b, c, d, w) => {
    const o = v * 10;
    Q[o] += w * a * a;
    Q[o + 1] += w * a * b;
    Q[o + 2] += w * a * c;
    Q[o + 3] += w * a * d;
    Q[o + 4] += w * b * b;
    Q[o + 5] += w * b * c;
    Q[o + 6] += w * b * d;
    Q[o + 7] += w * c * c;
    Q[o + 8] += w * c * d;
    Q[o + 9] += w * d * d;
  };
  const N = [0, 0, 0, 0];
  const normal = (a, b, c) => {
    const ux = X[b * 3] - X[a * 3],
      uy = X[b * 3 + 1] - X[a * 3 + 1],
      uz = X[b * 3 + 2] - X[a * 3 + 2],
      vx = X[c * 3] - X[a * 3],
      vy = X[c * 3 + 1] - X[a * 3 + 1],
      vz = X[c * 3 + 2] - X[a * 3 + 2];
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx,
      l = Math.hypot(x, y, z);
    N[0] = x / (l || 1);
    N[1] = y / (l || 1);
    N[2] = z / (l || 1);
    N[3] = l;
  };
  yield;
  const edges = new Map();
  for (let t = 0; t < nt; t++) {
    const a = of[I[t * 3]],
      b = of[I[t * 3 + 1]],
      c = of[I[t * 3 + 2]];
    if (a === b || b === c || a === c) continue;
    const id = T.length;
    T.push([a, b, c]);
    for (const v of T[id]) at[v].add(id);
    normal(a, b, c);
    const d = -(N[0] * X[a * 3] + N[1] * X[a * 3 + 1] + N[2] * X[a * 3 + 2]);
    for (const v of T[id]) plane(v, N[0], N[1], N[2], d, N[3] + 1e-5);
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const k = p < q ? p * n + q : q * n + p,
        e = edges.get(k);
      if (e) e.n++;
      else edges.set(k, { n: 1, p, q, x: N[0], y: N[1], z: N[2] });
    }
  }
  for (const e of edges.values())
    if (e.n === 1) {
      let ex = X[e.q * 3] - X[e.p * 3],
        ey = X[e.q * 3 + 1] - X[e.p * 3 + 1],
        ez = X[e.q * 3 + 2] - X[e.p * 3 + 2];
      const x = ey * e.z - ez * e.y,
        y = ez * e.x - ex * e.z,
        z = ex * e.y - ey * e.x,
        l = Math.hypot(x, y, z) || 1,
        w = SEAM * (ex * ex + ey * ey + ez * ez),
        d = -(x * X[e.p * 3] + y * X[e.p * 3 + 1] + z * X[e.p * 3 + 2]) / l;
      plane(e.p, x / l, y / l, z / l, d, w);
      plane(e.q, x / l, y / l, z / l, d, w);
    }
  const cost = (a, b) => {
    const x = X[b * 3],
      y = X[b * 3 + 1],
      z = X[b * 3 + 2];
    let s = 0;
    for (const o of [a * 10, b * 10])
      s +=
        Q[o] * x * x +
        2 * Q[o + 1] * x * y +
        2 * Q[o + 2] * x * z +
        2 * Q[o + 3] * x +
        Q[o + 4] * y * y +
        2 * Q[o + 5] * y * z +
        2 * Q[o + 6] * y +
        Q[o + 7] * z * z +
        2 * Q[o + 8] * z +
        Q[o + 9];
    const l = (x - X[a * 3]) ** 2 + (y - X[a * 3 + 1]) ** 2 + (z - X[a * 3 + 2]) ** 2;
    return s + l * 1e-7;
  };
  yield;
  // the cheapest pull first: a heap with old entries left in it, told apart by a count
  const H = [],
    ver = new Int32Array(n),
    push = (a, b) => {
      const e = [cost(a, b), a, b, ver[a] + ver[b]];
      let i = H.push(e) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (H[p][0] <= e[0]) break;
        H[i] = H[p];
        i = p;
      }
      H[i] = e;
    },
    pop = () => {
      const r = H[0],
        e = H.pop();
      if (H.length) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (H[c][0] >= e[0]) break;
          H[i] = H[c];
          i = c;
        }
        H[i] = e;
      }
      return r;
    };
  for (const e of edges.values()) {
    push(e.p, e.q);
    push(e.q, e.p);
  }
  // no limb goes altogether: a shield or a spear keeps a few triangles
  const limb = grp.map((k) => k.split('.')[0]),
    keep = new Map();
  for (const t of T) keep.set(limb[t[0]], (keep.get(limb[t[0]]) || 0) + 1);
  let left = T.length,
    work = 0;
  const cut = () => {
    const out = [];
    for (let t = 0; t < T.length; t++) if (at[T[t][0]].has(t)) for (const v of T[t]) out.push(rep[v]);
    const r = new THREE.BufferGeometry();
    for (const k in g.attributes) r.setAttribute(k, g.attributes[k]);
    r.setIndex(new THREE.BufferAttribute(P.count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1));
    shapes.push(r);
  };
  while (H.length) {
    while (left <= goals[shapes.length]) cut();
    if (shapes.length === goals.length) break;
    if (!(++work & 63)) yield;
    const [, a, b, s] = pop();
    if (s !== ver[a] + ver[b] || !at[a].size || !at[b].size) continue;
    let ok = true,
      gone = 0;
    for (const t of at[a]) if (T[t].includes(b)) gone++;
    if (keep.get(limb[a]) - gone < 6) continue;
    for (const t of at[a]) {
      const q = T[t];
      if (q.includes(b)) continue;
      normal(q[0], q[1], q[2]);
      const x = N[0],
        y = N[1],
        z = N[2];
      const r = q.map((v) => (v === a ? b : v));
      normal(r[0], r[1], r[2]);
      if (N[3] > 1e-12 && x * N[0] + y * N[1] + z * N[2] < 0.1) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    keep.set(limb[a], keep.get(limb[a]) - gone);
    for (const t of [...at[a]]) {
      const q = T[t];
      if (q.includes(b)) {
        for (const v of q) at[v].delete(t);
        left--;
      } else {
        q[q.indexOf(a)] = b;
        at[b].add(t);
      }
    }
    at[a].clear();
    for (let i = 0; i < 10; i++) Q[b * 10 + i] += Q[a * 10 + i];
    ver[b]++;
    ver[a] += 1e6;
    const near = new Set();
    for (const t of at[b]) for (const v of T[t]) if (v !== b) near.add(v);
    for (const v of near) {
      push(b, v);
      push(v, b);
    }
  }
  while (shapes.length < goals.length) cut();
  return shapes;
}
// all at once
export const run = (it) => {
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
};
// horses: a group is the limb, its colour, who wears it and its surface
export const thinBeast = (g, parts) => {
  const a = g.attributes.aux,
    m = g.attributes.mt;
  return thinning(g, parts, (i) => a.getX(i) + '.' + a.getY(i) + '.' + a.getZ(i) + '.' + m.getX(i));
};
// people: a group is the limb, who may wear it, its colour and its surface
export const thinFolk = (g, parts) => {
  const a = g.attributes.aux,
    c = g.attributes.cm;
  return thinning(
    g,
    parts,
    (i) => a.getX(i) + '.' + a.getY(i) + '.' + a.getZ(i) + '.' + c.getW(i) + (a.getY(i) ? '' : '.' + ((c.getX(i) * 6) | 0) + ((c.getY(i) * 6) | 0)),
  );
};
