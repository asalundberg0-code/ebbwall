// The new regions as they look: mountains, river beds, lake, and which country a spot lies in. ONLY drawn: no rule knows of it.
// Nothing here lifts a tile where somebody can walk (but for the bed under a ford), so men, trees and pointers stay right.
// wild(world) = { hv: heights as drawn (N+1)², uv: (lift, how near the range) for the ground's shader, reg: picture of the regions, trees: [{x, y, s, k}] drawn only, at(x, z) -> {high, mere, wood, farm}, river(x, z), band(square) }, or null for small lands.
import * as THREE from 'three';
import { dt } from './tex.js';
import { vn } from './draw.js';
import { PASSES, FORDS, SPANS, VALLEY, brook } from '../sim/marches.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  hs = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
const nz = (x, y, f, s) => vn((x + 3000) * f, (y + 3000) * f, 4096, 4096, s),
  ridged = (x, y, f, s) => 1 - Math.abs(nz(x, y, f, s) * 2 - 1);
const kept = new WeakMap();
// how much a spot belongs to each region. The old valley belongs to none
export function region(x, z) {
  const e = Math.max(Math.abs(x), Math.abs(z)),
    o = ss(VALLEY / 2 - 2, VALLEY / 2 + 18, e);
  if (!o) return { high: 0, mere: 0, wood: 0, farm: 0 };
  const w = (nz(x, z, 0.03, 71) - 0.5) * 0.5;
  const high = o * ss(126, 150, x + w * 20),
    wood = o * (1 - high) * (1 - ss(0.62, 1.25, ((x + 122) / 106) ** 2 + ((z + 175) / 75) ** 2 + w)),
    mere =
      o *
      (1 - high) *
      (1 - wood) *
      Math.max(
        1 - ss(1.35, 2.3, Math.hypot((x + 181) / 42, (z - 94) / 50) + w),
        1 - ss(42, 74, Math.hypot(x + 180, z - 182) + w * 30),
        0.55 * (1 - ss(10, 30, Math.abs(x - brook(clamp(z, -250, 80))) + w * 20)) * (z < 90 ? 1 : 0),
      );
  return { high, mere, wood, farm: o * (1 - high) * (1 - wood) * (1 - mere) * ss(112, 136, Math.abs(z)) };
}
// the strips of a farmland: the same sum stands in gl.js (STRIPS). Gives back the nearness to a hedge and the number of the strip
export function strip(x, z) {
  const u = x * 0.94 + z * 0.34 + 3 * Math.sin(z * 0.05) + 1.2 * Math.sin(x * 0.11),
    v = -x * 0.34 + z * 0.94 + 3 * Math.sin(x * 0.043) + 1.2 * Math.sin(z * 0.13),
    J = Math.floor(v / 15),
    a = u / 24 + J * 0.37,
    I = Math.floor(a),
    f = a - I,
    g = v / 15 - J;
  return { edge: Math.min(Math.min(f, 1 - f) * 24, Math.min(g, 1 - g) * 15), id: hs(I, J) };
}
// the land beyond the edge: hills, and mountains in the east that go on where the range ends
export function beyond(x, z, HF) {
  const e = Math.max(Math.abs(x), Math.abs(z)) - HF,
    r1 = ridged(x, z, 0.011, 91),
    r2 = ridged(x, z, 0.027, 92),
    r3 = ridged(x, z, 0.07, 93),
    top = 0.3 + 0.95 * Math.pow(r1, 1.5) * (0.55 + 0.45 * r2) + 0.16 * (r3 - 0.5) + 0.25 * (nz(x, z, 0.018, 94) - 0.5);
  const east = ss(HF * 0.42, HF * 0.95, x) * ss(4, 105, e) * 50,
    ring = ss(150, 330, e) * (z < 0 ? 64 : 38) * (x < -HF ? 0.7 : 1),
    h = Math.max(east, ring) * Math.max(top, 0.1);
  return { h, rock: ss(3, 15, h) * ss(0.32, 0.5, top) };
}

export function wild(w) {
  if (w.layout !== 'land' || !w.base || w.N < VALLEY * 1.5) return null;
  const old = kept.get(w.hmap);
  if (old) return old;
  const N = w.N,
    M = N + 1,
    HF = N / 2,
    g = w.base,
    T = N * N,
    hv = Float32Array.from(w.hmap),
    uv = new Float32Array(M * M * 2),
    V = VALLEY / 2;
  const out = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > V;
  // how far each tile of one kind is from the next tile of another kind. The edge of the land does not count
  const depth = (k) => {
    const d = new Float32Array(T);
    for (let t = 0; t < T; t++) d[t] = g[t] === k || (k === 3 && g[t] === 8) ? 1e3 : 0;
    const go = (t, o, c, ok) => {
      if (ok && d[t + o] + c < d[t]) d[t] = d[t + o] + c;
    };
    for (let r = 0; r < 2; r++)
      for (let q = 0; q < T; q++) {
        const t = r ? T - 1 - q : q;
        if (!d[t]) continue;
        const i = t % N,
          j = (t / N) | 0,
          s = r ? 1 : -1,
          a = r ? i < N - 1 : i > 0,
          b = r ? j < N - 1 : j > 0,
          c = r ? i > 0 : i < N - 1;
        go(t, s, 1, a);
        go(t, s * N, 1, b);
        go(t, s * N + s, 1.414, a && b);
        go(t, s * N - s, 1.414, b && c);
      }
    return d;
  };
  const at = (d, i, j, f) => {
    let v = 0,
      lo = 1e9,
      n = 0;
    for (let b = -1; b < 1; b++)
      for (let a = -1; a < 1; a++) {
        const x = i + a,
          y = j + b;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const q = d[y * N + x];
        v += q;
        n++;
        if (q < lo) lo = q;
      }
    return f && lo <= 0 ? 0 : v / n;
  };
  // rock that hangs together: the great range, or only a crag
  const D = depth(2),
    size = new Int32Array(T),
    seen = new Uint8Array(T);
  for (let t = 0; t < T; t++) {
    if (!D[t] || seen[t]) continue;
    const q = [t];
    seen[t] = 1;
    for (let k = 0; k < q.length; k++) {
      const c = q[k],
        i = c % N,
        j = (c / N) | 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = i + a,
          y = j + b,
          o = y * N + x;
        if (x >= 0 && y >= 0 && x < N && y < N && D[o] && !seen[o]) {
          seen[o] = 1;
          q.push(o);
        }
      }
    }
    for (const c of q) size[c] = q.length;
  }
  // the passes: the range sinks toward them
  const saddle = (z) => Math.min(...PASSES.map((p) => Math.abs(z - p)));
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      const d = at(D, i, j, 1);
      if (!d) continue;
      const x = i - HF,
        z = j - HF;
      if (!out(x, z)) continue;
      const o = j * M + i,
        big = size[Math.min(N - 1, j) * N + Math.min(N - 1, i)] > 600 || size[Math.max(0, j - 1) * N + Math.max(0, i - 1)] > 600;
      if (!big) {
        const l = Math.min(1.1 * Math.pow(d - 0.5, 0.9), 7) * (0.55 + 0.9 * ridged(x, z, 0.16, 81));
        hv[o] += l;
        uv[o * 2] = l;
        continue;
      }
      const A = ss(3, 40, saddle(z)) * (0.34 + 1.25 * ss(0.22, 0.78, nz(x * 0.5, z, 0.052, 82))) * (1 - 0.45 * ss(HF - 34, HF, Math.abs(z))),
        rib = ridged(x * 0.45 + z * 0.25, z, 0.13, 84),
        s = d - 0.5,
        l =
          A * (1.0 * s + 1.35 * s * ss(0.25, 0.9, rib) + (2.6 * (nz(x, z, 0.17, 83) - 0.42) + 1.6 * (ridged(x, z, 0.31, 85) - 0.5)) * ss(0.3, 4, s));
      if (l > 0) {
        hv[o] += l;
        uv[o * 2] = l;
      }
    }
  // how near the range one stands: scree and heather begin before the rock does
  {
    const n = new Float32Array(T);
    for (let t = 0; t < T; t++) n[t] = size[t] > 600 ? 0 : 1e3;
    for (let r = 0; r < 2; r++)
      for (let q = 0; q < T; q++) {
        const t = r ? T - 1 - q : q,
          i = t % N,
          j = (t / N) | 0,
          s = r ? 1 : -1;
        if (r ? i < N - 1 : i > 0) n[t] = Math.min(n[t], n[t + s] + 1);
        if (r ? j < N - 1 : j > 0) n[t] = Math.min(n[t], n[t + s * N] + 1);
      }
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const o = j * M + i,
          q = n[Math.min(N - 1, j) * N + Math.min(N - 1, i)],
          x = i - HF,
          z = j - HF;
        uv[o * 2 + 1] = out(x, z) ? Math.max(uv[o * 2] > 0 ? 1 : 0, 1 - ss(0, 15, q)) * ss(V - 2, V + 12, Math.max(Math.abs(x), Math.abs(z))) : 0;
      }
  }
  // the water: a stream that winds in its bed between gravel and grass, and a lake that grows deep
  const R = depth(3),
    lake = new Float32Array(M * M),
    mid = [];
  for (let j = 0; j < M; j++) {
    let a = 0,
      n = 0;
    for (let i = 0; i < N; i++)
      if (j < N && (g[j * N + i] === 3 || g[j * N + i] === 8) && Math.abs(i - HF) < 40) {
        a += i + 0.5 - HF;
        n++;
      }
    mid[j] = n ? a / n : mid[j - 1] || 0;
  }
  const isles = [
      [-190, 82, 8, 3.4],
      [-171, 113, 4.2, 2.0],
      [-201, 108, 3, 1.4],
    ],
    trees = [];
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      const x = i - HF,
        z = j - HF;
      if (!out(x, z)) continue;
      const o = j * M + i,
        d = at(R, i, j, 1);
      if (!d) continue;
      const nearFord = FORDS.some((f) => Math.abs(z - f) < 3.4) && x < -V,
        bridge = Math.min(...(x < -V ? SPANS : [-174, 174]).map((b) => Math.abs(z - b)));
      const L = ((x + 181) / 42) ** 2 + ((z - 94) / 50) ** 2 < 1.25 ? ss(2.6, 5, d) : 0;
      lake[o] = L;
      const sh = (nz(x, z, 0.062, 96) - 0.4) * 21 + (nz(x, z, 0.19, 97) - 0.5) * 3;
      if (L > 0 && d < sh && hv[o] < -0.6) {
        hv[o] += (-0.02 - 0.44 * ss(0.35, 1, d / sh) - hv[o]) * ss(0, 1.6, sh - d);
        lake[o] *= 0.4;
        continue;
      }
      if (L > 0) {
        hv[o] -= L * Math.min(3.2, (d - 2) * 0.28) * (0.75 + 0.5 * nz(x, z, 0.09, 86));
        for (const [a, b, r, h] of isles) {
          const q = (Math.hypot(x - a, (z - b) * 1.25) * (1 + 0.35 * (nz(x, z, 0.22, 87) - 0.5))) / r;
          if (q < 1.45) hv[o] += (h - hv[o]) * (1 - ss(0.35, 1.45, q));
        }
        continue;
      }
      if (nearFord) continue;
      const c = x < -V ? brook(z) : mid[j],
        k = ss(4, 11, bridge) * ss(76, 60, x < -V ? z : 0),
        m = 1.15 * Math.sin(z * 0.19 + x * 0.0) + 0.65 * Math.sin(z * 0.47 + 1.3),
        hw = 1.35 + 0.5 * Math.sin(z * 0.27 + 2) + 0.3 * Math.sin(z * 0.8),
        q = Math.abs(x - c - m),
        want = -1.25 + 1.13 * ss(hw - 0.5, hw + 1.0, q) + 0.1 * (nz(x, z, 0.5, 88) - 0.5);
      if (want > hv[o]) hv[o] += (want - hv[o]) * k;
    }
  // under a ford the bed comes up to the men's feet
  for (const f of FORDS)
    for (let j = Math.max(0, (f + HF - 4) | 0); j <= Math.min(N, f + HF + 5); j++)
      for (let i = HF - V - 90; i < HF - V; i++) {
        const z = j - HF,
          x = i - HF,
          o = j * M + i,
          k = (1 - ss(1.9, 3.6, Math.abs(z - f - 0.5))) * (1 - ss(3.4, 5, Math.abs(x - brook(z))));
        if (
          k > 0 &&
          [0, -1, -N, -N - 1].every((q) => {
            const b = g[j * N + i + q];
            return b === 3 || b === 4 || b === 8;
          })
        ) {
          const want = -0.5 + 0.12 * (nz(x, z, 0.8, 89) - 0.5);
          if (want > hv[o]) hv[o] += (want - hv[o]) * k;
        }
      }
  const H = (x, z) => {
    const a = clamp(x + HF, 0, N),
      b = clamp(z + HF, 0, N),
      i = Math.min(N - 1, a | 0),
      j = Math.min(N - 1, b | 0),
      u = a - i,
      v = b - j,
      o = j * M + i;
    return (hv[o] * (1 - u) + hv[o + 1] * u) * (1 - v) + (hv[o + M] * (1 - u) + hv[o + M + 1] * u) * v;
  };
  // pines on the lower rock, and on the islands
  for (let t = 0; t < T; t++) {
    const i = t % N,
      j = (t / N) | 0,
      x = i - HF + 0.5,
      z = j - HF + 0.5;
    if (!out(x, z)) continue;
    const q = hs(i * 1.3 + 5, j * 2.1);
    if (size[t] > 600 && D[t] < 5.5) {
      const c = nz(x, z, 0.085, 95);
      if (q < 0.62 * ss(0.4, 0.66, c) * (1 - ss(2.5, 5.5, D[t])))
        trees.push({ x: x + (hs(i, j) - 0.5) * 0.8, y: z + (hs(j, i) - 0.5) * 0.8, s: 0.62 + 0.5 * hs(i + 3, j), k: hs(j, i + 7) < 0.4 ? 5 : 2 });
    } else if (g[t] === 3 && H(x, z) > 0.35 && q < 0.3) trees.push({ x, y: z, s: 0.7 + 0.4 * hs(i, j + 3), k: [2, 3, 5][(q * 10) | 0] });
  }
  // the regions as a small picture, read once when the ground is painted
  const RN = 124,
    px = new Uint8Array(RN * RN * 4);
  for (let j = 0; j < RN; j++)
    for (let i = 0; i < RN; i++) {
      const r = region(((i + 0.5) / RN) * N - HF, ((j + 0.5) / RN) * N - HF),
        o = (j * RN + i) * 4;
      px[o] = r.high * 255;
      px[o + 1] = r.mere * 255;
      px[o + 2] = r.wood * 255;
      px[o + 3] = r.farm * 255;
    }
  // names in ink for the ways over the range and the water: they can be read, not clicked
  const marks = [
    ["Abbot's Steps", 153, PASSES[0]],
    ['Scar Gap', 153, PASSES[1]],
    ['Shingle Ford', brook(FORDS[0]), FORDS[0]],
    ['Twin-Oar Ford', brook(FORDS[1]), FORDS[1]],
    ['Wicker Bridge', brook(SPANS[0]), SPANS[0]],
    ["Toller's Span", brook(SPANS[1]), SPANS[1]],
    ['Goose Isle', -190, 82],
  ].map(([name, x, y]) => ({ id: 'mark ' + name, name, kind: 'site', mark: 1, p: { x, y } }));
  const W = {
    marks,
    hv,
    uv,
    lake,
    trees,
    water: R,
    reg: dt(px, RN, RN),
    at: region,
    h: H,
    isles,
    ford: (t) => {
      if (g[t] !== 4) return false;
      const x = (t % N) - HF,
        z = ((t / N) | 0) - HF;
      return x < -V && FORDS.some((f) => Math.abs(z - f) < 4) && Math.abs(x - brook(z)) < 5;
    },
    edge: (x, z, U, o) => {
      const q = (clamp(Math.round(z + HF), 0, N) * M + clamp(Math.round(x + HF), 0, N)) * 2;
      U[o] = uv[q];
      U[o + 1] = uv[q + 1];
    },
    // has this square anything of the mountains in it, and how high
    band: (a, b, C) => {
      let l = 0,
        n = 0;
      for (let j = b * C; j <= b * C + C; j++)
        for (let i = a * C; i <= a * C + C; i++) {
          const o = j * M + i;
          if (uv[o * 2 + 1] > n) n = uv[o * 2 + 1];
          if (uv[o * 2] > 0 && hv[o] > l) l = hv[o];
        }
      return n > 0 || l > 0 ? l + 0.01 : 0;
    },
  };
  kept.set(w.hmap, W);
  return W;
}
