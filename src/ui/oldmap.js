// The land as an old map, in ink and thin colour: water with its shore lines, mountains, woods, fields, marsh, roads.
// Painted once for each land, a few milliseconds at a time, on a clear sheet: the paper lies under it. Where the owners' borders run is kept here too.
import { G } from '../sim/world.js';

export const Z = 5; // dots for each tile
const INK = '#46301b',
  far = (a, b, x, y) => Math.hypot(a - x, b - y);
const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// The lines round everything above `at` in a field of n x n numbers, as closed rings of [x, y, ...]; `cell` = tiles between two numbers.
export function rings(F, n, at, cell = 1) {
  const it = ring_steps(F, n, at, cell);
  for (let r; ; ) if ((r = it.next()).done) return r.value;
}
// the same in slices of 100 rows
export function* ring_steps(F, n, at, cell = 1) {
  const next = new Map(),
    P = new Map(),
    v = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? -9 : F[j * n + i]);
  const M = n + 2,
    h = (i, j) => (j + 1) * M + i + 1,
    w = (i, j) => M * M + (j + 1) * M + i + 1; // the names of the sides: h lies between (i,j) and (i+1,j), w between (i,j) and (i,j+1)
  const mix = (a, b) => Math.max(0.02, Math.min(0.98, (at - a) / (b - a))),
    put = (k, x, y) => {
      if (!P.has(k)) P.set(k, [(x + 0.5) * cell, (y + 0.5) * cell]);
    };
  for (let j = -1; j < n; j++) {
    if (j % 100 === 99) yield;
    for (let i = -1; i < n; i++) {
      const inside = i >= 0 && j >= 0 && i < n - 1 && j < n - 1;
      let a, b, c, d;
      if (inside) {
        const t = j * n + i;
        a = F[t];
        b = F[t + 1];
        d = F[t + n];
        c = F[t + n + 1];
      } else {
        a = v(i, j);
        b = v(i + 1, j);
        c = v(i + 1, j + 1);
        d = v(i, j + 1);
      }
      const k = (a > at ? 1 : 0) | (b > at ? 2 : 0) | (c > at ? 4 : 0) | (d > at ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const N = h(i, j),
        S = h(i, j + 1),
        W = w(i, j),
        E = w(i + 1, j),
        go = (p, q) => next.set(p, q);
      if ((k & 1) !== ((k >> 1) & 1)) put(N, i + mix(a, b), j);
      if (((k >> 3) & 1) !== ((k >> 2) & 1)) put(S, i + mix(d, c), j + 1);
      if ((k & 1) !== ((k >> 3) & 1)) put(W, i, j + mix(a, d));
      if (((k >> 1) & 1) !== ((k >> 2) & 1)) put(E, i + 1, j + mix(b, c));
      switch (k) {
        case 1:
          go(N, W);
          break;
        case 2:
          go(E, N);
          break;
        case 3:
          go(E, W);
          break;
        case 4:
          go(S, E);
          break;
        case 5:
          go(N, E);
          go(S, W);
          break;
        case 6:
          go(S, N);
          break;
        case 7:
          go(S, W);
          break;
        case 8:
          go(W, S);
          break;
        case 9:
          go(N, S);
          break;
        case 10:
          go(E, S);
          go(W, N);
          break;
        case 11:
          go(E, S);
          break;
        case 12:
          go(W, E);
          break;
        case 13:
          go(N, E);
          break;
        case 14:
          go(W, N);
          break;
      }
    }
  }
  yield;
  const out = [];
  while (next.size) {
    const s = next.keys().next().value,
      r = [];
    let k = s;
    while (next.has(k)) {
      const q = next.get(k);
      next.delete(k);
      r.push(P.get(k));
      k = q;
    }
    if (r.length > 5) out.push(r);
  }
  return out;
}
// one soft line through the middles of the sides
export function path_of(R, step = 1) {
  const p = new Path2D();
  for (const r0 of R) {
    const r = step > 1 && r0.length > 12 * step ? r0.filter((_, i) => i % step === 0) : r0,
      n = r.length,
      m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const s = m(r[n - 1], r[0]);
    p.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) {
      const q = m(r[i], r[(i + 1) % n]);
      p.quadraticCurveTo(r[i][0], r[i][1], q[0], q[1]);
    }
    p.closePath();
  }
  return p;
}
export const soften = (F, n) => {
  const it = soft_steps(F, n);
  for (let r; ; ) if ((r = it.next()).done) return r.value;
};
export function* soft_steps(F, n) {
  const o = new Float32Array(F.length);
  for (let j = 0; j < n; j++) {
    if (j % 100 === 99) yield;
    for (let i = 0; i < n; i++) {
      let s = 0,
        k = 0;
      for (let y = -1; y < 2; y++)
        for (let x = -1; x < 2; x++) {
          const X = i + x,
            Y = j + y;
          if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
          const w = (x ? 1 : 2) * (y ? 1 : 2);
          s += F[Y * n + X] * w;
          k += w;
        }
      o[j * n + i] = s / k;
    }
  }
  return o;
}

const made = new WeakMap(); // the drawing belongs to the ground, which all campaigns share
export function oldMap(land) {
  const key = land._zone ?? land.base;
  let m = made.get(key);
  if (!m) made.set(key, (m = new OldMap(land)));
  m.land = land;
  return m;
}

export class OldMap {
  constructor(land) {
    this.N = land.N;
    this.H = land.N / 2;
    this.land = land;
    this.done = false;
    this.sheet = null;
    this.small = null;
    this.job = this.paint(land);
    this.borders = null;
    this.key = '';
  }
  // work for ms; true when all is drawn
  work(ms = 4) {
    if (this.done) return true;
    const t = performance.now();
    while (performance.now() - t < ms)
      if (this.job.next().done) {
        this.done = true;
        this.job = null;
        break;
      }
    return this.done;
  }

  *paint(land) {
    const N = this.N,
      H = this.H,
      B = land.base ?? land.ground,
      wet = (t) => B[t] === G.RIVER || B[t] === G.BRIDGE;
    // how far each tile is from the shore, positive in the water
    const D = new Float32Array(N * N).fill(99),
      O = new Float32Array(N * N).fill(99);
    for (let t = 0; t < N * N; t++) (wet(t) ? O : D)[t] = 0;
    yield;
    for (const F of [D, O]) {
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const t = j * N + i;
          let v = F[t];
          if (i) v = Math.min(v, F[t - 1] + 1);
          if (j) {
            v = Math.min(v, F[t - N] + 1);
            if (i) v = Math.min(v, F[t - N - 1] + 1.41);
            if (i < N - 1) v = Math.min(v, F[t - N + 1] + 1.41);
          }
          F[t] = v;
        }
        if (j % 60 === 0) yield;
      }
      for (let j = N - 1; j >= 0; j--) {
        for (let i = N - 1; i >= 0; i--) {
          const t = j * N + i;
          let v = F[t];
          if (i < N - 1) v = Math.min(v, F[t + 1] + 1);
          if (j < N - 1) {
            v = Math.min(v, F[t + N] + 1);
            if (i < N - 1) v = Math.min(v, F[t + N + 1] + 1.41);
            if (i) v = Math.min(v, F[t + N - 1] + 1.41);
          }
          F[t] = v;
        }
        if (j % 60 === 0) yield;
      }
    }
    let F = new Float32Array(N * N);
    for (let t = 0; t < F.length; t++) F[t] = D[t] - O[t];
    yield;
    F = yield* soft_steps(F, N);
    yield;
    F = yield* soft_steps(F, N);
    yield;
    this.shore = O;
    const water = path_of(yield* ring_steps(F, N, 0), 2);
    yield;
    const lines = [];
    for (const a of [2.6, 5, 8, 12]) {
      lines.push(path_of(yield* ring_steps(F, N, a), 2));
      yield;
    }
    this.water = water;
    const out = [];
    for (const a of [-1.7, -3.2]) {
      out.push(path_of(yield* ring_steps(F, N, a), 3));
      yield;
    }
    // roads, for the drawing and so that names keep off them
    const roads = (this.roads = new Path2D()),
      S = (this.sum = new Int32Array((N + 1) * (N + 1))),
      on = new Uint8Array(N * N);
    for (const r of land.roads || []) {
      (r.pts || []).forEach((p, i) => (i ? roads.lineTo(p.x + H, p.y + H) : roads.moveTo(p.x + H, p.y + H)));
      for (const p of r.pts || []) {
        const t = Math.floor(p.y + H) * N + Math.floor(p.x + H);
        if (t >= 0 && t < on.length) on[t] = 1;
      }
    }
    for (let j = 0; j < N; j++)
      for (let i = 0, s = 0; i < N; i++) {
        s += on[j * N + i];
        S[(j + 1) * (N + 1) + i + 1] = S[j * (N + 1) + i + 1] + s;
      }
    yield;
    const near = (x, y, r) => this.on_road(x - r, y - r, x + r, y + r) > 0;

    const c = document.createElement('canvas');
    const z = N > 700 ? 3 : Z; // a land four times as large would take 100 MB for this one picture
    c.width = c.height = N * z;
    const g = c.getContext('2d');
    g.scale(z, z);
    g.lineJoin = g.lineCap = 'round';
    yield;
    // open country and rich fields: thin washes, and furrows
    for (const f of land.fields || []) {
      const x = f[0] + H,
        y = f[1] + H,
        r = f[2] * 0.92;
      const w = g.createRadialGradient(x, y, r * 0.2, x, y, r);
      w.addColorStop(0, 'rgba(214,160,52,.4)');
      w.addColorStop(1, 'rgba(214,160,52,0)');
      g.fillStyle = w;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      g.strokeStyle = 'rgba(134,88,26,.62)';
      g.lineWidth = 0.42;
      for (let a = -r; a < r; a += 7)
        for (let b = -r; b < r; b += 9) {
          const X = x + a + hash(a | 0, b | 0) * 3,
            Y = y + b + hash(b | 0, a | 0) * 3;
          if (Math.hypot(X - x, Y - y) > r * 0.86 || near(X, Y, 3.4) || this.wet(X, Y, 3) || this.close(land, X, Y, 6)) continue;
          const s = hash(X | 0, Y | 0) > 0.5 ? 0.5 : -0.45;
          for (let k = -1.5; k <= 1.5; k += 1) {
            g.beginPath();
            g.moveTo(X - 2.6, Y + k * 1.05 + s);
            g.lineTo(X + 2.6, Y + k * 1.05 - s);
            g.stroke();
          }
        }
      yield;
    }
    // water
    g.fillStyle = 'rgba(255,246,220,.35)';
    g.fill(out[1]);
    g.fillStyle = 'rgba(86,134,150,.62)';
    g.fill(water);
    g.save();
    g.clip(water);
    g.strokeStyle = 'rgba(38,82,100,.35)';
    g.lineWidth = 2.4;
    g.stroke(water);
    g.restore();
    yield;
    g.strokeStyle = 'rgba(30,62,76,.5)';
    lines.forEach((p, i) => {
      g.lineWidth = 0.42 - 0.06 * i;
      g.stroke(p);
    });
    g.strokeStyle = '#2c4a55';
    g.lineWidth = 0.62;
    g.stroke(water);
    g.strokeStyle = 'rgba(44,74,85,.28)';
    g.lineWidth = 0.32;
    for (const p of out) g.stroke(p);
    yield;
    // signs, from the far side to the near one, so that the nearer stand before the others
    const L = [],
      cell = 5,
      n = Math.ceil(N / cell),
      many = new Uint16Array(n * n);
    for (const q of land.spots?.length ? land.spots : land.trees || [])
      if ((q.g ?? 100) > 40) many[Math.min(n - 1, Math.floor((q.y + H) / cell)) * n + Math.min(n - 1, Math.floor((q.x + H) / cell))]++;
    yield;
    this.trees = land.trees?.length || 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const m = many[j * n + i];
        if (m < 2) continue;
        const u = hash(i, j),
          x = (i + 0.5 + (hash(j, i) - 0.5) * 0.7) * cell + (j % 2 ? 1.2 : -1.2),
          y = (j + 0.5 + (u - 0.5) * 0.6) * cell;
        if (
          (m < 4 && u > 0.3 + 0.18 * m) ||
          x < 3 ||
          y < 5 ||
          x > N - 3 ||
          y > N - 2 ||
          near(x, y, 2.3) ||
          this.wet(x, y, 2) ||
          this.close(land, x, y, 0)
        )
          continue;
        L.push([y, 'tree', x, m > 5 ? 1 : 0.82, u]);
      }
    yield;
    for (let y = 7, j = 0; y < N; y += 11.5, j++)
      for (let x = 6 + (j % 2) * 4.4; x < N; x += 9.6) {
        let r = 0,
          k = 0;
        for (let b = -3; b <= 3; b += 1.5)
          for (let a = -3; a <= 3; a += 1.5) {
            const X = Math.floor(x + a),
              Y = Math.floor(y + b);
            if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
            k++;
            if (B[Y * N + X] === G.ROCK) r++;
          }
        if (r / k < 0.42) continue;
        const u = hash(x | 0, y | 0),
          top = land.height ? land.height({ x: x - H, y: y - H }) : 8;
        L.push([
          y + 3 + (hash(y | 0, x | 0) - 0.5) * 2.4,
          'peak',
          x + (u - 0.5) * 3,
          Math.max(0.8, Math.min(1.75, 0.62 + top / 14)) * (r / k < 0.7 ? 0.72 : 1) * (0.85 + 0.3 * hash(j, x | 0)),
          u,
        ]);
      }
    yield;
    for (let y = 14; y < N - 8; y += 19)
      for (let x = 12 + (y % 3) * 7; x < N - 8; x += 23) {
        const u = hash(x, y),
          X = x + (u - 0.5) * 13,
          Y = y + (hash(y, x) - 0.5) * 11,
          v = land.height ? land.height({ x: X - H, y: Y - H }) : 0,
          m = many[Math.floor(Y / cell) * n + Math.floor(X / cell)];
        if (v < 2.9 || m > 2 || near(X, Y, 5) || this.wet(X, Y, 5) || this.close(land, X, Y, 9) || B[Math.floor(Y) * N + Math.floor(X)] === G.ROCK)
          continue;
        L.push([Y, 'hill', X, 0.8 + Math.min(0.6, v * 0.08), u]);
      }
    yield;
    for (let y = 3; y < N - 3; y += 4.6)
      for (let x = 3 + (y % 2) * 2; x < N - 3; x += 5.2) {
        if (B[Math.floor(y) * N + Math.floor(x)] !== G.MARSH || near(x, y, 2)) continue;
        L.push([y, 'reed', x + hash(x | 0, y | 0) * 2, 1, hash(y | 0, x | 0)]);
      }
    L.sort((a, b) => a[0] - b[0]);
    yield;
    let k = 0;
    for (const [y, what, x, s, u] of L) {
      SIGN[what](g, x, y, s, u);
      if (++k % 40 === 0) yield;
    }
    // the edge of the land: a double line with marks, as if measured
    const s = document.createElement('canvas');
    s.width = s.height = N * 1.5;
    const q = s.getContext('2d');
    q.imageSmoothingQuality = 'high';
    q.drawImage(c, 0, 0, s.width, s.height);
    this.small = s;
    this.sheet = c;
  }

  on_road(x0, y0, x1, y1) {
    const N = this.N,
      M = N + 1,
      cl = (v) => Math.max(0, Math.min(N, Math.round(v))),
      a = cl(x0),
      b = cl(y0),
      c = cl(x1),
      d = cl(y1),
      S = this.sum;
    return S ? S[d * M + c] - S[b * M + c] - S[d * M + a] + S[b * M + a] : 0;
  }
  wet(x, y, r) {
    const i = Math.floor(x),
      j = Math.floor(y);
    return i < 0 || j < 0 || i >= this.N || j >= this.N ? false : !this.shore || this.shore[j * this.N + i] < r;
  }
  close(land, x, y, r) {
    for (const p of land.places.values())
      if (
        p.kind !== 'site' &&
        far(p.p.x + this.H, p.p.y + this.H, x, y) < (p.kind === 'village' ? 9 : p.kind === 'ruin' ? 10 : p.kind === 'home' ? 15 : 15) + r
      )
        return true;
    return false;
  }

  // the borders of every lord. When a place changes hands the lines follow a hundred rows for one lord in each call; until then the old ones stay
  owned(c) {
    const key = [...c.places.values()].map((p) => p.owner).join();
    if (key === this.key && this.borders) return this.borders;
    const zone = this.land._zone,
      ids = this.land._zone_ids;
    if (!zone) {
      this.key = key;
      return (this.borders = new Map());
    }
    if (this.nextKey !== key) {
      const who = ids.map((i) => c.places.get(i)?.owner || '');
      this.nextKey = key;
      this.next = { who, todo: [...new Set(who)].filter(Boolean), out: new Map() };
    }
    if (!(this.next.run ||= this.owning()).next().done) return this.borders || this.next.out;
    this.key = key;
    this.borders = this.next.out;
    this.next = this.nextKey = null;
    return this.borders;
  }
  *owning() {
    const { who, todo, out } = this.next,
      zone = this.land._zone,
      N = this.N,
      st = 2,
      n = N / st;
    this.drawn ??= new Map();
    for (const o of todo) {
      const is = who.map((w) => w === o),
        mark = is.join(),
        old = this.drawn.get(o);
      if (old?.mark === mark) {
        out.set(o, old.path);
        continue;
      }
      yield;
      const F = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = is[zone[(j * st + 1) * N + i * st + 1]] ? 1 : 0;
      yield;
      const path = path_of(yield* ring_steps(yield* soft_steps(F, n), n, 0.5, st), 3);
      this.drawn.set(o, { mark, path });
      out.set(o, path);
    }
  }
}

// ----- the signs. x, y = the foot; s = size; u = chance, 0 to 1 -----
const SIGN = {
  tree(g, x, y, s, u) {
    const r = 2.15 * s,
      green = u > 0.55 ? '#7f8a4b' : u > 0.25 ? '#8d9455' : '#748246';
    g.fillStyle = 'rgba(60,42,18,.2)';
    g.beginPath();
    g.ellipse(x + 1, y + 0.1, r * 0.95, 0.6, 0, 0, 7);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - 1.5);
    g.stroke();
    g.lineWidth = 0.36;
    g.fillStyle = green;
    g.beginPath();
    if (u < 0.45) {
      g.moveTo(x - r * 0.72, y - 1);
      g.lineTo(x, y - r * 2.5);
      g.lineTo(x + r * 0.72, y - 1);
      g.closePath();
    } else {
      g.ellipse(x, y - 1 - r * 0.86, r * 0.86, r * 0.95, 0, 0, 7);
    }
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(50,42,14,.6)';
    g.lineWidth = 0.3;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      g.moveTo(x + 0.25 + i * 0.36, y - 1.3 - i * 0.5);
      g.lineTo(x + 0.5 + i * 0.3, y - 2.3 - i * 0.5);
    }
    g.stroke();
  },
  peak(g, x, y, s, u) {
    const w = 6 * s,
      h = 7.8 * s * (0.82 + 0.36 * u),
      px = x + (u - 0.5) * 1.6;
    g.fillStyle = '#e6d8b6';
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w * 0.45, y - h * 0.42, px, y - h);
    g.quadraticCurveTo(x + w * 0.4, y - h * 0.55, x + w, y);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(128,106,80,.5)';
    g.beginPath();
    g.moveTo(px, y - h);
    g.quadraticCurveTo(x + w * 0.4, y - h * 0.55, x + w, y);
    g.lineTo(x + w * 0.12, y);
    g.lineTo(px + w * 0.16, y - h * 0.42);
    g.lineTo(px - w * 0.06, y - h * 0.62);
    g.closePath();
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 0.62;
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x - w * 0.45, y - h * 0.42, px, y - h);
    g.quadraticCurveTo(x + w * 0.4, y - h * 0.55, x + w, y);
    g.stroke();
    g.lineWidth = 0.32;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const t = 0.24 + i * 0.18,
        a = px + (x + w * 0.92 - px) * t,
        b = y - h * (1 - t) * 0.94;
      g.moveTo(a, b);
      g.lineTo(a - w * 0.14, Math.min(y, b + h * 0.26));
    }
    g.moveTo(px - w * 0.12, y - h * 0.8);
    g.lineTo(px - w * 0.3, y - h * 0.5);
    g.stroke();
  },
  hill(g, x, y, s) {
    g.strokeStyle = 'rgba(84,58,30,.6)';
    g.lineWidth = 0.45;
    g.beginPath();
    g.moveTo(x - 5 * s, y);
    g.quadraticCurveTo(x - 1.5 * s, y - 4.6 * s, x + 3 * s, y - 0.4);
    g.moveTo(x + 0.6 * s, y - 1.9 * s);
    g.quadraticCurveTo(x + 3.6 * s, y - 4.2 * s, x + 6.6 * s, y);
    g.stroke();
    g.lineWidth = 0.28;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      g.moveTo(x + i * 0.8 * s, y - (1.9 - i * 0.45) * s);
      g.lineTo(x + (i * 0.8 - 0.5) * s, y - (0.9 - i * 0.3) * s);
    }
    g.stroke();
  },
  reed(g, x, y, s, u) {
    g.strokeStyle = 'rgba(58,84,60,.85)';
    g.lineWidth = 0.38;
    g.beginPath();
    for (const a of [-1, -0.4, 0.2, 0.9]) {
      g.moveTo(x + a * 0.6, y);
      g.lineTo(x + a * 1.5, y - 1.7 - u * 0.8 + Math.abs(a) * 0.5);
    }
    g.moveTo(x - 2.1, y + 0.3);
    g.lineTo(x + 2.1, y + 0.3);
    g.stroke();
  },
};
