// The big land of the full game as a painted map: ground in the colours of its regions with hills in the light, sea, woods, mountains, fields, roads.
// EarthMap does the thinking once, in small pieces (work(ms)); paint() then draws any part of it at any size, with fewer and larger signs from far away.
// It answers the same questions as oldmap.js (done work small roads on_road owned key), so that the round map can use either. No rules in here.
import { G } from '../../sim/world.js';
import { REGION_ORDER } from '../../sim/earth.js';
import { rings, ring_steps, path_of, soften, soft_steps } from '../oldmap.js';

const INK = '#46301b',
  TAU = Math.PI * 2,
  far = (a, b, x, y) => Math.hypot(a - x, b - y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// soft noise, 0..1
export const noise = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
};

// ground: colour of the open land · tree, bare: which signs stand there · snow: white tops · rock: colour of the mountains
const LOOK = {
  frost: { ground: [224, 230, 226], tree: 'pine', bare: 'drift', snow: 1, rock: '#dfe4e2' },
  stone: { ground: [198, 193, 176], tree: 'pine', bare: 'hill', snow: 0.6, rock: '#d6cfbf' },
  horse: { ground: [226, 207, 138], tree: 'round', bare: 'grass', snow: 0, rock: '#dccda4' },
  star: { ground: [238, 214, 160], tree: 'palm', bare: 'dune', snow: 0, rock: '#e6c996' },
  crown: { ground: [205, 209, 136], tree: 'round', bare: 'grass', snow: 0, rock: '#dbd0ae' },
  ember: { ground: [217, 172, 130], tree: 'cypress', bare: 'hill', snow: 0, rock: '#cf9670' },
  fen: { ground: [160, 180, 128], tree: 'willow', bare: 'reed', snow: 0, rock: '#c3c3a2' },
  sea: { ground: [201, 211, 160], tree: 'pine', bare: 'grass', snow: 0, rock: '#d9d3ba' },
};
const LOOKS = REGION_ORDER.map((id) => LOOK[id]);
const SPOTS = 5, // tiles in a square of the woods
  OWN = 4; // tiles in a square of the owners
// how far away one looks: [from this many dots for a tile, size of the signs, squares of wood put together, tiles between mountains]
const FAR = [
  { to: 1.15, size: 2.3, step: 3, peak: 21 },
  { to: 2.3, size: 1.45, step: 2, peak: 14 },
  { to: 1e9, size: 1, step: 1, peak: 9.6 },
];
export const depth = (s) => FAR.findIndex((f) => s < f.to);

const made = new WeakMap(); // the drawing belongs to the ground, which all campaigns share
export function earthMap(land) {
  const key = land.earth ?? land.base;
  let m = made.get(key);
  if (!m) made.set(key, (m = new EarthMap(land)));
  m.land = land;
  return m;
}

export class EarthMap {
  constructor(land) {
    this.N = land.N;
    this.H = land.N / 2;
    this.land = land;
    this.done = false;
    this.small = null;
    this.key = '';
    this.borders = null;
    this.signs = [];
    this.job = this.think(land);
  }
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

  *think(land) {
    const N = this.N,
      H = this.H,
      B = land.base,
      C = land.coast,
      R = land.region,
      A = land.hmap,
      M = N + 1;
    // the colour of the land, with soft borders between the regions
    const q = 8,
      m = N / q;
    let col = new Float32Array(m * m * 3);
    for (let j = 0; j < m; j++)
      for (let i = 0; i < m; i++) {
        const c = LOOKS[R[(j * q + 4) * N + i * q + 4]]?.ground ?? LOOKS[0].ground;
        for (let k = 0; k < 3; k++) col[(j * m + i) * 3 + k] = c[k];
      }
    for (let turn = 0; turn < 3; turn++) {
      const o = new Float32Array(col.length);
      for (let j = 0; j < m; j++)
        for (let i = 0; i < m; i++)
          for (let k = 0; k < 3; k++) {
            let s = 0,
              n = 0;
            for (let y = Math.max(0, j - 1); y <= Math.min(m - 1, j + 1); y++)
              for (let x = Math.max(0, i - 1); x <= Math.min(m - 1, i + 1); x++) {
                s += col[(y * m + x) * 3 + k];
                n++;
              }
            o[(j * m + i) * 3 + k] = s / n;
          }
      col = o;
      yield;
    }
    const tint = (this.tint = document.createElement('canvas'));
    tint.width = tint.height = N;
    const tg = tint.getContext('2d');
    for (let j0 = 0; j0 < N; j0 += 16) {
      const d = tg.createImageData(N, 16);
      for (let j = j0; j < j0 + 16 && j < N; j++)
        for (let i = 0; i < N; i++) {
          const t = j * N + i,
            o = ((j - j0) * N + i) * 4,
            s = C[t],
            grain = hash(i, j) - 0.5;
          let r, g, b;
          if (s < 0) {
            // the sea: light at the shore, deeper outside
            const e = Math.min(1, -s / 46),
              w = Math.sqrt(e),
              v = (noise(i / 34, j / 13) - 0.5) * 9;
            r = 168 - 72 * w + v;
            g = 203 - 52 * w + v;
            b = 194 - 30 * w + v;
          } else {
            const x = clamp(i / q - 0.5, 0, m - 1.001),
              y = clamp(j / q - 0.5, 0, m - 1.001),
              a = Math.floor(x),
              c = Math.floor(y),
              u = x - a,
              v = y - c,
              p = (c * m + a) * 3,
              l = p + m * 3,
              mix = (k) => (col[p + k] * (1 - u) + col[p + 3 + k] * u) * (1 - v) + (col[l + k] * (1 - u) + col[l + 3 + k] * u) * v;
            r = mix(0);
            g = mix(1);
            b = mix(2);
            const e = (j + 1) * M + i,
              w = j * M + i,
              slope = A[w + 1] - A[w] + A[e] - A[w] + (A[Math.min(A.length - 1, e + M + 2)] - A[Math.max(0, w - M - 2)]) * 0.25,
              z = 1 + clamp(slope * 0.13, -0.26, 0.2) + (noise(i / 23, j / 23) - 0.5) * 0.09;
            const k = B[t];
            if (k === G.ROCK) {
              r = r * 0.62 + 66;
              g = g * 0.62 + 60;
              b = b * 0.62 + 54;
            } else if (k === G.MARSH) {
              r = r * 0.72 + 26;
              g = g * 0.8 + 24;
              b = b * 0.8 + 24;
            }
            if (s < 3) {
              r += 10;
              g += 6;
            }
            r *= z;
            g *= z;
            b *= z;
          }
          d.data[o] = r + grain * 7;
          d.data[o + 1] = g + grain * 7;
          d.data[o + 2] = b + grain * 7;
          d.data[o + 3] = 255;
        }
      tg.putImageData(d, 0, j0);
      yield;
    }
    // shore and the lines beside it
    const n = N / 2,
      F = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = clamp(C[(j * 2 + 1) * N + i * 2 + 1], -40, 40) + 0.5;
    yield;
    const S = yield* soft_steps(F, n);
    yield;
    this.shore = path_of(yield* ring_steps(S, n, 0, 2), 2);
    yield;
    this.waves = [];
    for (const a of [3, 6.5, 11, 17]) {
      const f = new Float32Array(n * n);
      for (let i = 0; i < f.length; i++) f[i] = -S[i];
      yield;
      this.waves.push(path_of(yield* ring_steps(f, n, a, 2), 4));
      yield;
    }
    // rivers and lakes
    const W = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        let k = 0;
        for (const t of [j * 2 * N + i * 2, j * 2 * N + i * 2 + 1, (j * 2 + 1) * N + i * 2, (j * 2 + 1) * N + i * 2 + 1])
          if (B[t] === G.RIVER || B[t] === G.BRIDGE) k++;
        W[j * n + i] = k / 4;
      }
      if (j % 62 === 0) yield;
    }
    this.wet = W;
    this.rivers = path_of(yield* ring_steps(yield* soft_steps(W, n), n, 0.36, 2), 1);
    yield;
    // roads, for the drawing and so that names keep off them
    this.roads = new Path2D();
    this.ferries = new Path2D();
    const on = new Uint8Array(n * n);
    for (const r of land.roads) {
      const p = r.kind === 'ferry' ? this.ferries : this.roads,
        L = r.pts || [];
      L.forEach((v, i) => (i ? p.lineTo(v.x + H, v.y + H) : p.moveTo(v.x + H, v.y + H)));
      if (r.kind !== 'ferry')
        for (const v of L) {
          const a = Math.floor((v.x + H) / 2),
            b = Math.floor((v.y + H) / 2);
          if (a >= 0 && b >= 0 && a < n && b < n) on[b * n + a] = 1;
        }
    }
    const Q = (this.sum = new Int32Array((n + 1) * (n + 1)));
    for (let j = 0; j < n; j++)
      for (let i = 0, s = 0; i < n; i++) {
        s += on[j * n + i];
        Q[(j + 1) * (n + 1) + i + 1] = Q[j * (n + 1) + i + 1] + s;
      }
    yield;
    // how many trees stand in each square
    const w = Math.ceil(N / SPOTS),
      many = new Uint16Array(w * w);
    let k = 0;
    for (const t of land.spots?.length ? land.spots : land.trees || []) {
      many[Math.min(w - 1, Math.floor((t.y + H) / SPOTS)) * w + Math.min(w - 1, Math.floor((t.x + H) / SPOTS))]++;
      if (++k % 60000 === 0) yield;
    }
    yield;
    for (const f of FAR) {
      const L = [];
      yield* this.woods(land, L, many, w, f);
      yield* this.heights(land, L, f);
      yield* this.bare(land, L, many, w, f);
      L.sort((a, b) => a[0] - b[0]);
      this.signs.push(L);
      yield;
    }
    // one picture of everything for the round map
    const s = (this.small = document.createElement('canvas')),
      Z = 1.5;
    s.width = s.height = N * Z;
    const g = s.getContext('2d');
    g.scale(Z, Z);
    this.base(g);
    yield;
    this.water(g, 1);
    yield;
    this.fields(g, 1);
    yield;
    const L = this.signs[1];
    for (let i = 0; i < L.length; i++) {
      this.put(g, L[i], 1.45);
      if (i % 60 === 59) yield;
    }
  }

  ground(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y);
    return i < 0 || j < 0 || i >= this.N || j >= this.N ? G.SEA : this.land.base[j * this.N + i];
  }
  dry(x, y, r) {
    const i = Math.floor(x),
      j = Math.floor(y),
      n = this.N / 2;
    if (i < 0 || j < 0 || i >= this.N || j >= this.N || this.land.coast[j * this.N + i] < r) return false;
    for (const [a, b] of [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ]) {
      const u = Math.floor((x + a) / 2),
        v = Math.floor((y + b) / 2);
      if (u >= 0 && v >= 0 && u < n && v < n && this.wet[v * n + u] > 0.2) return false;
    }
    return true;
  }
  look(x, y) {
    return LOOKS[this.land.region[Math.floor(y) * this.N + Math.floor(x)]] ?? LOOKS[0];
  }
  // too near to a place, whose own sign stands there
  close(x, y, r) {
    for (const p of this.land.places.values())
      if (far(p.p.x + this.H, p.p.y + this.H, x, y) < (p.kind === 'site' ? 5 : p.kind === 'village' ? 8 : 13) + r) return true;
    return false;
  }
  near(x, y, r) {
    return this.on_road(x - r, y - r, x + r, y + r) > 0;
  }
  *woods(land, L, many, w, f) {
    const e = f.step,
      cell = SPOTS * e;
    for (let j = 0; j * e < w; j++) {
      for (let i = 0; i * e < w; i++) {
        let m = 0;
        for (let b = 0; b < e; b++) for (let a = 0; a < e; a++) if (j * e + b < w && i * e + a < w) m += many[(j * e + b) * w + i * e + a];
        m /= e * e;
        if (m < 1.6) continue;
        const u = hash(i + e * 31, j),
          x = (i + 0.5 + (hash(j, i + e) - 0.5) * 0.75) * cell + (j % 2 ? 0.25 : -0.25) * cell,
          y = (j + 0.5 + (u - 0.5) * 0.6) * cell;
        if ((m < 3.4 && u > 0.25 + 0.17 * m) || !this.dry(x, y, 2 * f.size) || this.near(x, y, 1.9 * f.size) || this.close(x, y, 1.2 * f.size))
          continue;
        L.push([y, this.look(x, y).tree, x, m > 5 ? 1 : 0.84, u]);
      }
      if (j % 6 === 5) yield;
    }
  }
  *heights(land, L, f) {
    const N = this.N,
      B = land.base,
      r = f.peak * 0.32;
    for (let y = f.peak, j = 0; y < N; y += f.peak * 1.15, j++) {
      for (let x = f.peak * (j % 2 ? 1.05 : 0.6); x < N; x += f.peak) {
        let n = 0,
          k = 0;
        for (let b = -r; b <= r; b += r / 2)
          for (let a = -r; a <= r; a += r / 2) {
            const X = Math.floor(x + a),
              Y = Math.floor(y + b);
            if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
            k++;
            if (B[Y * N + X] === G.ROCK) n++;
          }
        if (!k || n / k < 0.36) continue;
        const u = hash(x | 0, y | 0),
          X = x + (u - 0.5) * f.peak * 0.35,
          Y = y + f.peak * 0.3 + (hash(y | 0, x | 0) - 0.5) * f.peak * 0.25;
        if (this.close(X, Y - 3 * f.size, 4 * f.size) || this.near(X, Y - 2 * f.size, 2.4 * f.size)) continue;
        const top = land.hmap[Math.floor(y) * (N + 1) + Math.floor(x)];
        L.push([Y, 'peak', X, clamp(0.62 + top / 16, 0.8, 1.5) * (n / k < 0.65 ? 0.74 : 1) * (0.85 + 0.3 * hash(j, x | 0)), u]);
      }
      if (j % 4 === 3) yield;
    }
  }
  *bare(land, L, many, w, f) {
    const step = 15 * f.size;
    for (let y = step, j = 0; y < this.N - 8; y += step, j++) {
      for (let x = step * (j % 2 ? 0.9 : 0.4); x < this.N - 8; x += step * 1.25) {
        const u = hash(x | 0, (y | 0) + 7),
          X = x + (u - 0.5) * step * 0.9,
          Y = y + (hash(y | 0, x | 0) - 0.5) * step * 0.7,
          g = this.ground(X, Y);
        if (g !== G.GRASS && g !== G.MARSH && g !== G.DIRT) continue;
        if (many[Math.min(w - 1, Math.floor(Y / SPOTS)) * w + Math.min(w - 1, Math.floor(X / SPOTS))] > 1) continue;
        if (!this.dry(X, Y, 4 * f.size) || this.near(X, Y, 3 * f.size) || this.close(X, Y, 5 * f.size)) continue;
        L.push([Y, g === G.MARSH ? 'reed' : this.look(X, Y).bare, X, 0.9 + 0.3 * u, u]);
      }
      if (j % 8 === 7) yield;
    }
  }

  // ----- drawing. g stands on tiles, 0,0 = the north west corner -----
  base(g) {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'medium';
    g.drawImage(this.tint, 0, 0);
  }
  water(g, dot) {
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = 'rgba(34,74,90,.42)';
    this.waves.forEach((p, i) => {
      g.lineWidth = (0.95 - 0.17 * i) * dot;
      g.globalAlpha = 1 - i * 0.2;
      g.stroke(p);
    });
    g.globalAlpha = 1;
    g.fillStyle = '#86b2b8';
    g.fill(this.rivers);
    g.strokeStyle = 'rgba(38,78,92,.85)';
    g.lineWidth = 0.9 * dot;
    g.stroke(this.rivers);
    g.strokeStyle = 'rgba(255,246,216,.5)';
    g.lineWidth = 4 * dot;
    g.stroke(this.shore);
    g.strokeStyle = '#33505a';
    g.lineWidth = 1.35 * dot;
    g.stroke(this.shore);
  }
  fields(g, dot, see = null) {
    g.strokeStyle = 'rgba(140,96,30,.5)';
    g.lineWidth = Math.max(0.42, 0.6 * dot);
    g.beginPath();
    const e = Math.max(1, dot * 0.9);
    for (const f of this.land.fields || []) {
      const x = f[0] + this.H,
        y = f[1] + this.H,
        r = f[2] * 0.92;
      if (see && (x + r < see[0] || y + r < see[1] || x - r > see[2] || y - r > see[3])) continue;
      for (let a = -r; a < r; a += 8 * e)
        for (let b = -r; b < r; b += 7 * e) {
          const X = x + a + hash(a | 0, b | 0) * 3,
            Y = y + b + hash(b | 0, a | 0) * 3;
          if (far(X, Y, x, y) > r * 0.88 || !this.dry(X, Y, 3) || this.near(X, Y, 3) || this.close(X, Y, 4)) continue;
          const s = hash(X | 0, Y | 0) > 0.5 ? 0.6 : -0.5;
          for (let k = -1; k <= 1; k++) {
            g.moveTo(X - 2.7 * e, Y + (k * 1.3 + s) * e);
            g.lineTo(X + 2.7 * e, Y + (k * 1.3 - s) * e);
          }
        }
    }
    g.stroke();
  }
  put(g, [y, what, x, s, u], size) {
    SIGN[what](g, x, y, s * size, u, this.look(x, clamp(y - 2, 0, this.N - 1)));
  }
  signs_in(g, s, [x0, y0, x1, y1], alpha = 1) {
    const d = depth(s),
      e = FAR[d].size,
      L = this.signs[d];
    g.globalAlpha = alpha;
    for (const q of L) if (q[0] > y0 - 2 && q[0] < y1 + 22 * e && q[2] > x0 - 10 * e && q[2] < x1 + 10 * e) this.put(g, q, e);
    g.globalAlpha = 1;
  }
  lines(g, dot, s, under = 'rgba(84,50,20,.8)', top = '#fbf0cf') {
    const wide = clamp(s / 1.3, 0.8, 1.9);
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = under;
    g.lineWidth = 2.9 * dot * wide;
    g.stroke(this.roads);
    g.strokeStyle = top;
    g.lineWidth = 1.5 * dot * wide;
    g.stroke(this.roads);
    g.setLineDash([4 * dot, 4 * dot]);
    g.strokeStyle = 'rgba(28,58,72,.8)';
    g.lineWidth = 1.5 * dot;
    g.stroke(this.ferries);
    g.setLineDash([]);
  }
  on_road(x0, y0, x1, y1) {
    const n = this.N / 2,
      M = n + 1,
      cl = (v) => clamp(Math.round(v / 2), 0, n),
      a = cl(x0),
      b = cl(y0),
      c = cl(x1),
      d = cl(y1),
      S = this.sum;
    return S ? S[d * M + c] - S[b * M + c] - S[d * M + a] + S[b * M + a] : 0;
  }

  // whose land is where: owner -> the line round it. of(place) = the owner as far as the player knows.
  // When something changes hands one owner is worked out in each call and the old lines stay until all are there; all = at once
  owned(c, of = (p) => p.owner, all = false) {
    const key = [...c.places.values()].map(of).join();
    if (key === this.key && this.borders) return this.borders;
    if (this.next?.key !== key) this.next = this.who_has(c, of, key);
    const { map, todo, out } = this.next,
      n = this.N / OWN;
    this.drawn ??= new Map();
    do {
      const o = todo.shift();
      if (!o) break;
      const F = new Float32Array(n * n);
      let mark = 0;
      for (let i = 0; i < F.length; i++)
        if (map[i] === o) {
          F[i] = 1;
          mark = (mark * 31 + i) | 0;
        }
      const old = this.drawn.get(o),
        path = old?.mark === mark ? old.path : path_of(rings(soften(soften(F, n), n), n, 0.5, OWN), 1);
      this.drawn.set(o, { mark, path });
      out.set(o, path);
    } while (all);
    if (todo.length) return this.borders || out;
    this.key = key;
    this.next = null;
    return (this.borders = out);
  }
  who_has(c, of, key) {
    const N = this.N,
      land = this.land,
      n = N / OWN,
      who = land._zone_ids.map((i) => of(c.places.get(i)) || ''),
      map = new Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) map[j * n + i] = who[land._zone[(j * OWN + 2) * N + i * OWN + 2]];
    // villages and works of another lord stand like islands in it
    for (const p of c.places.values()) {
      if (land._zone_ids.includes(p.id)) continue;
      const x = (p.p.x + this.H) / OWN,
        y = (p.p.y + this.H) / OWN,
        o = of(p) || '',
        r = (p.kind === 'site' ? 15 : 22) / OWN;
      if (!o || map[Math.floor(y) * n + Math.floor(x)] === o) continue;
      for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(n - 1, y + r); j++)
        for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(n - 1, x + r); i++) if (far(i + 0.5, j + 0.5, x, y) < r) map[j * n + i] = o;
    }
    return { key, map, todo: [...new Set(map)].filter(Boolean), out: new Map() };
  }
}

// the colours of the owners: a wash, stronger along the border. o: { col(owner), mark(owner) -> 'war' | 'you' | '' }
export function realms(g, M, c, { col, mark = () => '', of, wash = 0.24 }, dot) {
  g.save();
  g.clip(M.shore);
  for (const [o, path] of M.owned(c, of)) {
    const k = col(o);
    if (!k) continue;
    const m = mark(o);
    g.save();
    g.clip(path);
    g.fillStyle = k;
    g.globalAlpha = wash;
    g.fill(path);
    g.strokeStyle = k;
    g.globalAlpha = 0.26;
    g.lineWidth = 17 * dot;
    g.stroke(path);
    g.globalAlpha = 0.95;
    g.lineWidth = (m ? 5.4 : 3.8) * dot;
    g.stroke(path);
    if (m === 'war') {
      g.globalAlpha = 1;
      g.setLineDash([7 * dot, 6 * dot]);
      g.lineCap = 'butt';
      g.strokeStyle = '#e8371c';
      g.lineWidth = 6 * dot;
      g.stroke(path);
      g.setLineDash([]);
    }
    if (m === 'you') {
      g.globalAlpha = 0.9;
      g.strokeStyle = '#ffe7a0';
      g.lineWidth = 1.8 * dot;
      g.stroke(path);
    }
    g.restore();
  }
  g.restore();
}

// ----- the signs. x, y = the foot; s = size; u = chance, 0 to 1; L = the look of the region -----
const shade = (g, x, y, a, b) => {
  g.fillStyle = 'rgba(60,42,18,.2)';
  g.beginPath();
  g.ellipse(x + a * 0.35, y + 0.1 * a, a, b, 0, 0, TAU);
  g.fill();
};
const trunk = (g, x, y, s, t = 1.5) => {
  g.strokeStyle = INK;
  g.lineWidth = 0.5 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - t * s);
  g.stroke();
};
export const SIGN = {
  pine(g, x, y, s, u, L) {
    const r = 1.55 * s;
    shade(g, x, y, r, 0.6 * s);
    trunk(g, x, y, s);
    g.lineWidth = 0.34 * s;
    g.fillStyle = u > 0.5 ? '#5d7a58' : '#6d8860';
    g.beginPath();
    g.moveTo(x - r, y - 1 * s);
    g.lineTo(x, y - 5.6 * s);
    g.lineTo(x + r, y - 1 * s);
    g.closePath();
    g.fill();
    g.stroke();
    if (L.snow > 0.8) {
      g.fillStyle = '#f7faf6';
      g.beginPath();
      g.moveTo(x - r * 0.48, y - 3.4 * s);
      g.lineTo(x, y - 5.6 * s);
      g.lineTo(x + r * 0.48, y - 3.4 * s);
      g.lineTo(x, y - 3.9 * s);
      g.fill();
    } else {
      g.fillStyle = 'rgba(40,50,26,.28)';
      g.beginPath();
      g.moveTo(x + 0.1 * s, y - 1 * s);
      g.lineTo(x, y - 5.6 * s);
      g.lineTo(x + r, y - 1 * s);
      g.fill();
    }
  },
  round(g, x, y, s, u) {
    const r = 1.75 * s;
    shade(g, x, y, r, 0.6 * s);
    trunk(g, x, y, s);
    g.lineWidth = 0.36 * s;
    g.fillStyle = u > 0.6 ? '#7f9349' : u > 0.25 ? '#8fa055' : '#728843';
    g.beginPath();
    g.ellipse(x, y - 1 * s - r * 0.86, r, r * 1.02, 0, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(50,56,16,.28)';
    g.beginPath();
    g.ellipse(x + r * 0.36, y - 1 * s - r * 0.7, r * 0.52, r * 0.72, 0, 0, TAU);
    g.fill();
  },
  cypress(g, x, y, s, u) {
    if (u > 0.55) return SIGN.round(g, x, y, s * 0.8, 0.3);
    shade(g, x, y, 1 * s, 0.5 * s);
    trunk(g, x, y, s, 1);
    g.lineWidth = 0.34 * s;
    g.fillStyle = '#67763f';
    g.beginPath();
    g.ellipse(x, y - 3.4 * s, 0.95 * s, 2.7 * s, 0, 0, TAU);
    g.fill();
    g.stroke();
  },
  willow(g, x, y, s, u) {
    const r = 1.95 * s;
    shade(g, x, y, r, 0.6 * s);
    trunk(g, x, y, s, 2);
    g.lineWidth = 0.34 * s;
    g.fillStyle = u > 0.5 ? '#5f8058' : '#6d8c5a';
    g.beginPath();
    g.moveTo(x - r, y - 0.8 * s);
    g.bezierCurveTo(x - r * 1.1, y - 5.4 * s, x + r * 1.1, y - 5.4 * s, x + r, y - 0.8 * s);
    g.quadraticCurveTo(x + r * 0.7, y - 2 * s, x + r * 0.45, y - 1 * s);
    g.quadraticCurveTo(x, y - 2.6 * s, x - r * 0.45, y - 1 * s);
    g.quadraticCurveTo(x - r * 0.7, y - 2 * s, x - r, y - 0.8 * s);
    g.fill();
    g.stroke();
  },
  palm(g, x, y, s, u) {
    const t = (u - 0.5) * 1.6 * s;
    shade(g, x, y, 1.2 * s, 0.5 * s);
    g.strokeStyle = '#7a5427';
    g.lineWidth = 0.6 * s;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + t * 0.2, y - 2.4 * s, x + t, y - 4.2 * s);
    g.stroke();
    g.strokeStyle = '#5f7d3d';
    g.lineWidth = 0.75 * s;
    g.beginPath();
    for (const [a, b] of [
      [-2.2, 0.9],
      [-1.8, -0.7],
      [2.2, 0.9],
      [1.8, -0.7],
      [0.3, -1.6],
    ]) {
      g.moveTo(x + t, y - 4.2 * s);
      g.quadraticCurveTo(x + t + a * 0.55 * s, y - 5.4 * s, x + t + a * s, y + (b - 4.2) * s);
    }
    g.stroke();
  },
  peak(g, x, y, s, u, L) {
    const w = 6 * s,
      h = 8 * s * (0.84 + 0.34 * u),
      px = x + (u - 0.5) * 1.6 * s,
      side = () => {
        g.beginPath();
        g.moveTo(x - w, y);
        g.quadraticCurveTo(x - w * 0.45, y - h * 0.42, px, y - h);
        g.quadraticCurveTo(x + w * 0.4, y - h * 0.55, x + w, y);
      };
    g.fillStyle = L.rock;
    side();
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(96,74,58,.46)';
    g.beginPath();
    g.moveTo(px, y - h);
    g.quadraticCurveTo(x + w * 0.4, y - h * 0.55, x + w, y);
    g.lineTo(x + w * 0.12, y);
    g.lineTo(px + w * 0.16, y - h * 0.42);
    g.lineTo(px - w * 0.06, y - h * 0.62);
    g.closePath();
    g.fill();
    if (L.snow) {
      const e = 0.3 + 0.16 * L.snow;
      g.fillStyle = '#fbfcf8';
      g.beginPath();
      g.moveTo(px, y - h);
      g.lineTo(px - w * e * 0.68, y - h * (1 - e));
      g.lineTo(px - w * 0.12, y - h * (1 - e * 0.7));
      g.lineTo(px + w * 0.05, y - h * (1 - e * 1.1));
      g.lineTo(px + w * 0.2, y - h * (1 - e * 0.75));
      g.lineTo(px + w * e * 0.62, y - h * (1 - e));
      g.closePath();
      g.fill();
    }
    g.strokeStyle = INK;
    g.lineWidth = 0.62 * s;
    side();
    g.stroke();
    g.lineWidth = 0.32 * s;
    g.beginPath();
    for (let i = 1; i < 4; i++) {
      const t = 0.24 + i * 0.18,
        a = px + (x + w * 0.92 - px) * t,
        b = y - h * (1 - t) * 0.94;
      g.moveTo(a, b);
      g.lineTo(a - w * 0.14, Math.min(y, b + h * 0.26));
    }
    g.stroke();
  },
  hill(g, x, y, s) {
    g.strokeStyle = 'rgba(84,58,30,.55)';
    g.lineWidth = 0.45 * s;
    g.beginPath();
    g.moveTo(x - 4 * s, y);
    g.quadraticCurveTo(x - 1 * s, y - 3.8 * s, x + 2.4 * s, y - 0.3 * s);
    g.moveTo(x + 0.6 * s, y - 1.6 * s);
    g.quadraticCurveTo(x + 3 * s, y - 3.4 * s, x + 5.2 * s, y);
    g.stroke();
  },
  dune(g, x, y, s, u) {
    g.strokeStyle = 'rgba(160,108,44,.62)';
    g.lineWidth = 0.45 * s;
    g.beginPath();
    g.moveTo(x - 4.4 * s, y);
    g.quadraticCurveTo(x - 1.5 * s, y - 2.6 * s, x + 0.4 * s, y - 1.9 * s);
    g.quadraticCurveTo(x + 1 * s, y - 0.6 * s, x + 4.4 * s, y);
    if (u > 0.4) {
      g.moveTo(x - 1 * s, y + 1.4 * s);
      g.quadraticCurveTo(x + 1.6 * s, y - 0.3 * s, x + 5 * s, y + 1.5 * s);
    }
    g.stroke();
  },
  drift(g, x, y, s) {
    g.strokeStyle = 'rgba(92,120,134,.5)';
    g.lineWidth = 0.42 * s;
    g.beginPath();
    g.moveTo(x - 3.4 * s, y);
    g.quadraticCurveTo(x - 1 * s, y - 1.9 * s, x + 1.6 * s, y);
    g.moveTo(x + 0.4 * s, y + 1.2 * s);
    g.quadraticCurveTo(x + 2.2 * s, y - 0.4 * s, x + 4.2 * s, y + 1.2 * s);
    g.stroke();
  },
  grass(g, x, y, s) {
    g.strokeStyle = 'rgba(112,100,36,.62)';
    g.lineWidth = 0.42 * s;
    g.beginPath();
    for (const [a, b] of [
      [-1.6, -1.5],
      [-0.6, -2.3],
      [0.5, -2.4],
      [1.6, -1.5],
    ]) {
      g.moveTo(x + a * 0.35 * s, y);
      g.quadraticCurveTo(x + a * 0.5 * s, y + b * 0.7 * s, x + a * s, y + b * s);
    }
    g.stroke();
  },
  reed(g, x, y, s, u) {
    g.strokeStyle = 'rgba(48,84,58,.85)';
    g.lineWidth = 0.42 * s;
    g.beginPath();
    for (const a of [-1, -0.4, 0.2, 0.9]) {
      g.moveTo(x + a * 0.6 * s, y);
      g.lineTo(x + a * 1.5 * s, y - (2 + u * 0.8 - Math.abs(a) * 0.5) * s);
    }
    g.moveTo(x - 2.4 * s, y + 0.3 * s);
    g.lineTo(x + 2.4 * s, y + 0.3 * s);
    g.moveTo(x - 1 * s, y + 1.2 * s);
    g.lineTo(x + 3 * s, y + 1.2 * s);
    g.stroke();
  },
};
export { LOOK as REGION_LOOK };
