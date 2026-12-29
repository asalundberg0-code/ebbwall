// The shape of the one land: sea and shore, whose region, mountains, rivers, heights, ground. Pure functions of a point, then make_earth() which writes it all out in slices.
// Points here are tiles from the middle as in atlas.js (LAND_K 1). A smaller land asks at x / k. The seed changes nothing here but trees, finds and deposits.
import { makeNoise, makeRng, smooth, G } from './world.js';
import { draw_deposits } from './lands.js';
import {
  CHANNELS,
  ISLANDS,
  STRAITS,
  BAYS,
  CAPES,
  INLETS,
  ISLETS,
  LAKES,
  RIDGES,
  VOLCANO,
  RIVERS,
  FERRIES,
  FACING,
  FORTPLAN,
  LAND_K,
  places_for,
} from './atlas.js';

const { min, max, hypot } = Math;
export const REGION_ORDER = ['frost', 'stone', 'horse', 'star', 'crown', 'ember', 'fen', 'sea'];
const warp = makeNoise(211, 0.012),
  fine = makeNoise(108, 0.05);

// Distance to a line of points [x, y, half width]; line[i][2] = half width there, taken off when `wide`.
export function to_line(line, x, y, wide = false) {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i],
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      t = max(0, min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy))),
      e = hypot(x - a[0] - ux * t, y - a[1] - uy * t) - (wide ? a[2] + (b[2] - a[2]) * t : 0);
    if (e < d) d = e;
  }
  return d;
}
const channels = Object.values(CHANNELS),
  straits = Object.values(STRAITS);

// How far the sea ends to the west, south and north; the east and the rest of the north go on beyond the picture.
const OUT = [-440, 446, -486];
const cuts = [...channels, ...INLETS].map((l) => [
  l,
  min(...l.map((p) => p[0] - p[2])) - 45,
  max(...l.map((p) => p[0] + p[2])) + 45,
  min(...l.map((p) => p[1] - p[2])) - 45,
  max(...l.map((p) => p[1] + p[2])) + 45,
]);

// Below 0 = sea. The number is about the distance to the shore, in tiles.
export function shore(x, y) {
  let nr = Infinity;
  for (const s of straits) nr = min(nr, hypot(x - s[0], y - s[1]));
  const w = (20 * warp(x, y) + 5 * fine(x, y)) * max(0.06, min(1, (nr - 14) / 60)); // the straits stay exact
  let d = min(x - OUT[0], OUT[1] - y, (hypot(x / 200, y / 152) - 1) * 165);
  if (x < 20) d = min(d, y - OUT[2] + max(0, x + 40) * 0.5);
  for (const c of CAPES) if (Math.abs(x - c[0][0]) < 110 && Math.abs(y - c[0][1]) < 110) d = max(d, -to_line(c, x, y, true));
  for (const [a, b, r] of BAYS) d = min(d, hypot(x - a, y - b) - r);
  for (const [l, x0, x1, y0, y1] of cuts) if (x > x0 && x < x1 && y > y0 && y < y1) d = min(d, to_line(l, x, y, true));
  d += w;
  for (const [a, b, rx, ry] of ISLANDS) d = max(d, (1 - hypot((x - a) / rx, (y - b) / ry)) * min(rx, ry) + 0.4 * w);
  for (const [a, b, r] of ISLETS) d = max(d, r - hypot(x - a, y - b) + 0.5 * w);
  if (x > 10 && x < 110 && y > -30 && y < 50) d = min(d, to_line(INLETS[0], x, y, true) + 0.15 * w); // the harbour mouth of Ebbhaven cuts into an island
  return d;
}

const line_x = (line, y) => {
  // where a line that runs from north to south stands at this height
  if (y <= line[0][1]) return line[0][0];
  for (let i = 1; i < line.length; i++)
    if (y <= line[i][1]) return line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * (y - line[i - 1][1])) / (line[i][1] - line[i - 1][1]);
  return line.at(-1)[0];
};
const line_y = (line, x) => {
  // the same for one that runs from east to west (its points go west)
  if (x >= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++)
    if (x >= line[i][0]) return line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * (x - line[i - 1][0])) / (line[i][0] - line[i - 1][0]);
  return line.at(-1)[1];
};
const horn_y = (x) => (x > 330 ? 113 : line_y([...CHANNELS.horn].reverse(), x));
const MIDDLE = {
  frost: [-250, -360],
  stone: [190, -350],
  horse: [355, -70],
  star: [330, 300],
  crown: [10, 350],
  ember: [-310, 300],
  fen: [-330, -60],
};
const west = ['frost', 'fen'],
  south = ['crown', 'ember'];
const index = Object.fromEntries(REGION_ORDER.map((id, i) => [id, i]));

// Which of the eight lands, 0..7 in the order of REGION_ORDER. Sea gets the land it lies before.
export function region_at(x, y) {
  for (const p of (odd ||= places_for('', 1).filter((q) => REGION_ORDER[by_lines(q.x, q.y)] !== q.region)))
    if (hypot(p.x - x, p.y - y) < p.r + 13 + 14 * warp(2 * x, 2 * y)) return index[p.region];
  return by_lines(x, y);
}
let odd = null; // places that lie just over a border keep the ground round them
function by_lines(x, y) {
  for (const [a, b, rx, ry] of ISLANDS) {
    const e = hypot((x - a) / rx, (y - b) / ry);
    if (e < 1.12 || (e < 1.3 && hypot(x / 200, y / 152) < 1)) return index.sea;
  }
  const wx = x + 18 * warp(x, y),
    wy = y + 18 * warp(x + 300, y - 200);
  let who;
  if (x < line_x(CHANNELS.firth, y) && y < line_y(CHANNELS.needle, x)) who = west;
  else if (x < line_x(CHANNELS.sound, y) && y > line_y(CHANNELS.needle, x) && y > 60) who = south;
  else who = y + (x > 330 ? 14 * warp(x, y) * min(1, (x - 330) / 40) : 0) > horn_y(x) ? ['star'] : ['stone', 'horse'];
  let best = who[0],
    bd = Infinity;
  for (const id of who) {
    const d = hypot(wx - MIDDLE[id][0], wy - MIDDLE[id][1]);
    if (d < bd) {
      bd = d;
      best = id;
    }
  }
  return index[best];
}

// ---------------------------------------------------------------- the making of the land
const SLICE = 16; // rows of the land in one slice of work
const BIG = 1e9;
// how high and how rough: [height of the bumps, height of the country inside]
const RISE = {
  frost: [1.1, 2.2],
  stone: [2, 6.5],
  horse: [0.95, 1.6],
  star: [0.8, 2.6],
  crown: [0.9, 1],
  ember: [1.35, 3.6],
  fen: [0.45, 0.3],
  sea: [1, 1.6],
};
const FARM = { frost: -0.35, stone: -0.2, horse: 0, star: -0.35, crown: 0.2, ember: 0, fen: 0.1, sea: 0 };
// rich or poor ground, added to what a field gives
export const farm_of = (land, p) => {
  const id = REGION_ORDER[land.region[land.tile(p)]];
  return id === 'star' && to_line(land.thread, p.x, p.y) < 18 ? 0.4 : FARM[id] || 0;
};
const WOODS = { frost: 0.3, stone: 0.19, horse: 0.03, star: 0.015, crown: 0.15, ember: 0.08, fen: 0.75, sea: 0.2 };

const DIRS = { E: [1, 0], S: [0, 1], W: [-1, 0], N: [0, -1] };
const turned = (n, R, wob = 0, from = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = from + ((i + 0.5) * 2 * Math.PI) / n,
      r = R * (1 + (i % 2 ? wob : -wob));
    return [Math.sin(a) * r, Math.cos(a) * r];
  });
// The walls of the nine ground plans, outer ring first. Points [u, v]: v = toward the land gate, u = to its left hand, R = half the width.
// gates: [u, v, ring, name, turn (1 = in a wall that runs along v)]; gaps: openings without a gate; lane: the way from the outer gate to the heart.
const PLAN = {
  hill: (R) => ({
    rings: [turned(10, R, 0.03), turned(8, R * 0.5)],
    gates: [[0, R * 0.95, 0, 'road']],
    gaps: [[0, -R * 0.46, 1]],
    lane: [
      [0, R],
      [0, R * 0.74],
      [R * 0.72, R * 0.2],
      [R * 0.55, -R * 0.5],
      [0, -R * 0.72],
      [0, -R * 0.4],
      [0, 0],
    ],
  }),
  terrace: (R) => ({
    rings: [turned(12, R), turned(10, R * 0.68), turned(8, R * 0.36)],
    gates: [
      [0, R * 0.97, 0, 'lower'],
      [-R * 0.65, 0, 1, 'stairs', 1],
    ],
    gaps: [[0, R * 0.33, 2]],
    lane: [
      [0, R],
      [0, R * 0.83],
      [-R * 0.6, R * 0.6],
      [-R * 0.83, 0],
      [-R * 0.52, 0],
      [-R * 0.36, R * 0.36],
      [0, R * 0.52],
      [0, 0],
    ],
  }),
  river: (R) => ({
    rings: [
      [
        [-R * 0.62, R * 0.9],
        [R * 0.62, R * 0.9],
        [R * 0.95, R * 0.3],
        [R * 0.88, -R * 0.45],
        [R * 0.4, -R * 0.92],
        [-R * 0.4, -R * 0.92],
        [-R * 0.88, -R * 0.45],
        [-R * 0.95, R * 0.3],
      ],
    ],
    gates: [[0, R * 0.9, 0, 'neck']],
    lane: [
      [0, R],
      [0, 0],
    ],
  }),
  harbour: (R) => ({
    rings: [
      [
        [-R * 0.45, R * 0.95],
        [R * 0.45, R * 0.95],
        [R * 0.95, R * 0.4],
        [R, -R * 0.75],
        [-R, -R * 0.75],
        [-R * 0.95, R * 0.4],
      ],
    ],
    gates: [
      [0, R * 0.95, 0, 'land'],
      [0, -R * 0.75, 0, 'sea'],
    ],
    lane: [
      [0, R],
      [0, -R * 0.75 - 2],
    ],
  }),
  ring: (R) => ({
    rings: [turned(12, R), turned(10, R * 0.6)],
    gates: [
      [0, R * 0.97, 0, 'outer'],
      [R * 0.57, 0, 1, 'run', 1],
    ],
    lane: [
      [0, R],
      [0, R * 0.79],
      [R * 0.56, R * 0.56],
      [R * 0.79, 0],
      [0, 0],
    ],
  }),
  cliff: (R) => ({
    rings: [
      [
        [-R * 0.4, R],
        [R * 0.4, R],
        [R * 0.95, R * 0.45],
        [R, -R * 0.6],
        [-R, -R * 0.6],
        [-R * 0.95, R * 0.45],
      ],
    ],
    gates: [[0, R, 0, 'front']],
    lane: [
      [0, R],
      [0, 0],
    ],
  }),
  marsh: (R) => ({
    rings: [turned(8, R * 0.92)],
    gates: [[0, R * 0.85, 0, 'dam']],
    lane: [
      [0, R],
      [0, 0],
    ],
  }),
  bridge: (R) => ({
    rings: [
      [
        [-R * 0.5, R * 0.95],
        [R * 0.2, R * 0.95],
        [R * 0.2, -R * 0.95],
        [-R * 0.5, -R * 0.95],
        [-R * 1.1, -R * 0.4],
        [-R * 1.1, R * 0.4],
      ],
      [
        [R * 0.72, R * 0.8],
        [R * 1.05, R * 0.8],
        [R * 1.4, R * 0.3],
        [R * 1.4, -R * 0.3],
        [R * 1.05, -R * 0.8],
        [R * 0.72, -R * 0.8],
      ],
    ],
    gates: [
      [-R * 0.2, R * 0.95, 0, 'near'],
      [R * 0.9, R * 0.8, 1, 'far'],
      [R * 0.2, 0, 0, 'bridge', 1],
      [R * 0.72, 0, 1, 'bridge', 1],
    ],
    lane: [
      [-R * 0.2, R],
      [-R * 0.2, 0],
      [R * 0.95, 0],
      [R * 0.95, R * 0.8 + 3],
      [-R * 0.2, R + 5],
    ],
  }),
  star: (R) => ({
    rings: [turned(10, R * 0.84, -0.27, Math.PI / 10)],
    gates: [[0, R * 0.61, 0, 'point']],
    lane: [
      [0, R],
      [0, 0],
    ],
  }),
};
const MOATED = new Set(['horse', 'ember', 'swanhold', 'saltgate']); // a ditch full of water before the outer wall (towns.js); never round a castle of the first siege
const WALL_R = 0.82; // half the width of a walled place, as a share of its radius

// Is the point inside this closed line?
const within = (l, x, y) => {
  let on = false;
  for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1],
      [bx, by] = l[i];
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) on = !on;
  }
  return on;
};

// big: how many rows of the land one row of this grid is. `slices` counts for the test.
export const slices = { most: 0 };
function* rows(from, to, f, big = 1) {
  const n = SLICE / big;
  for (let j = from, done = 0; j < to; j++) {
    f(j);
    slices.most = max(slices.most, ++done * big);
    if (done === n) {
      yield j;
      done = 0;
    }
  }
  yield to;
}

// The search for a road: the cheapest way over squares of a grid, eight ways, W = price of each square, over 1e8 = shut. only = squares that may be used (stamp), or null.
const pad = { n: 0 };
function cheapest(N, W, a, b, only, stamp) {
  if (pad.n < N * N)
    Object.assign(pad, { n: N * N, g: new Float32Array(N * N), from: new Int32Array(N * N), at: new Int32Array(N * N), k: 0, F: [], T: [] });
  const { g, from, at } = pad,
    F = pad.F,
    T = pad.T,
    k = (pad.k += 2),
    bx = b % N,
    by = (b / N) | 0;
  let n = 0;
  const put = (f, t) => {
    let i = n++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (F[p] <= f) break;
      F[i] = F[p];
      T[i] = T[p];
      i = p;
    }
    F[i] = f;
    T[i] = t;
  };
  const take = () => {
    const t = T[0],
      f = F[--n],
      u = T[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && F[c + 1] < F[c]) c++;
      if (F[c] >= f) break;
      F[i] = F[c];
      T[i] = T[c];
      i = c;
    }
    F[i] = f;
    T[i] = u;
    return t;
  };
  const low = 0.5; // no square costs less
  const guess = (t) => {
    const dx = Math.abs((t % N) - bx),
      dy = Math.abs(((t / N) | 0) - by);
    return low * (max(dx, dy) + 0.414 * min(dx, dy));
  };
  g[a] = 0;
  at[a] = k;
  from[a] = -1;
  put(guess(a), a);
  while (n) {
    const t = take();
    if (t === b) {
      const out = [];
      for (let u = b; u >= 0; u = from[u]) out.push(u);
      return out.reverse();
    }
    if (at[t] === k + 1) continue;
    at[t] = k + 1;
    const x = t % N,
      y = (t / N) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!(dx || dy) || x + dx < 0 || y + dy < 0 || x + dx >= N || y + dy >= N) continue;
        const u = t + dy * N + dx;
        if (at[u] === k + 1 || W[u] > 1e8 || (only && only[u] !== stamp)) continue;
        if (dx && dy && (W[t + dx] > 1e8 || W[t + dy * N] > 1e8)) continue;
        const c = g[t] + (W[t] + W[u]) * (dx && dy ? 0.7071 : 0.5);
        if (at[u] === k && g[u] <= c) continue;
        g[u] = c;
        at[u] = k;
        from[u] = t;
        put(c + guess(u), u);
      }
  }
  return null;
}

// Makes the land, a slice at each step: `for (const share of make_earth(k)) draw(share)`; what it returns is the land for every seed and every king.
// { k, N, base, hmap, region, mass, ore, fields, roads, bridges, ferries, links, net, walls, zone, zone_ids, at }
export function* make_earth(k = LAND_K) {
  const N = 16 * Math.round(62 * k),
    H = N / 2,
    M = N + 1,
    T = N * N,
    ground = new Uint8Array(T),
    region = new Uint8Array(T),
    S = new Float32Array(T), // to the shore, below 0 = sea
    R = new Float32Array(T).fill(99), // to the next river or lake
    P = new Float32Array(T), // what the mountains add
    lake = new Uint8Array(T),
    high = new Float32Array(T),
    places = places_for('', k),
    by = new Map(places.map((p) => [p.id, p])),
    hill = makeNoise(36, 0.03),
    crags = makeNoise(77, 0.055);
  const tile = (x, y) => Math.floor(y + H) * N + Math.floor(x + H),
    inside = (x, y) => x >= -H && y >= -H && x < H && y < H;
  let share = 0;
  const step = function* (part, it) {
    for (const _ of it) yield share;
    share += part;
  };
  for (const p of places) {
    p.f = DIRS[FACING[p.id]] || [0, 1];
    p.R = p.plan ? p.r * WALL_R : 0;
  }

  // sea, and whose land. Asked first at the corners of squares of 8: far from any shore or border what lies between follows from them
  const E = 8,
    m8 = N / E + 1,
    s8 = new Float32Array(m8 * m8),
    r8 = new Uint8Array(m8 * m8);
  yield* step(
    0.05,
    rows(
      0,
      m8,
      (b) => {
        for (let a = 0; a < m8; a++) {
          s8[b * m8 + a] = shore((a * E - H) / k, (b * E - H) / k) * k;
          r8[b * m8 + a] = region_at((a * E - H) / k, (b * E - H) / k);
        }
      },
      8,
    ),
  );
  yield* step(
    0.25,
    rows(0, N, (j) => {
      const y = (j - H + 0.5) / k,
        b = (j / E) | 0,
        v = (j - b * E + 0.5) / E;
      for (let a = 0; a < N / E; a++) {
        const o = b * m8 + a,
          p = s8[o],
          q = s8[o + 1],
          c = s8[o + m8],
          d = s8[o + m8 + 1],
          sure = min(p, q, c, d) > 26 || max(p, q, c, d) < -26,
          one = r8[o] === r8[o + 1] && r8[o] === r8[o + m8] && r8[o] === r8[o + m8 + 1];
        for (let i = a * E; i < a * E + E; i++) {
          const t = j * N + i,
            x = (i - H + 0.5) / k,
            u = (i - a * E + 0.5) / E,
            z = sure ? (p + (q - p) * u) * (1 - v) + (c + (d - c) * u) * v : shore(x, y) * k;
          S[t] = z;
          if (z < 0) ground[t] = G.SEA;
          region[t] = one ? r8[o] : i & 1 || j & 1 ? region[(j & ~1) * N + (i & ~1)] : region_at(x + 0.5 / k, y + 0.5 / k);
        }
      }
    }),
  );

  // rivers, lakes and mountains: only where they are
  const strokes = [];
  for (const [, line] of RIVERS) {
    let len = 0;
    const all = line.slice(1).reduce((s, p, i) => s + hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]],
        l = hypot(b[0] - a[0], b[1] - a[1]);
      strokes.push({
        kind: 'river',
        a,
        b,
        w0: 1.7 + (1.6 * len) / all,
        w1: 1.7 + (1.6 * (len + l)) / all,
        y0: min(a[1], b[1]) - 30,
        y1: max(a[1], b[1]) + 30,
      });
      len += l;
    }
  }
  for (const [, x, y, rx, ry] of LAKES) strokes.push({ kind: 'lake', x, y, rx, ry, y0: y - ry - 26, y1: y + ry + 26 });
  for (const [, line, half, passes] of RIDGES)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      strokes.push({ kind: 'ridge', a, b, half, passes, y0: min(a[1], b[1]) - half - 24, y1: max(a[1], b[1]) + half + 24 });
    }
  const vol = VOLCANO.at;
  yield* step(
    0.12,
    rows(0, N, (j) => {
      const y = (j - H + 0.5) / k;
      for (const q of strokes) {
        if (y < q.y0 || y > q.y1) continue;
        const wide = q.kind === 'lake' ? q.rx + 26 : (q.half || 0) + 30;
        let x0 = q.x - wide,
          x1 = q.x + wide;
        if (q.kind !== 'lake') {
          // only the part of the line that comes near this row
          const dy = q.b[1] - q.a[1],
            near = (v) => max(0, min(1, (v - q.a[1]) / dy)),
            u0 = dy ? near(y - wide) : 0,
            u1 = dy ? near(y + wide) : 1,
            xa = q.a[0] + (q.b[0] - q.a[0]) * u0,
            xb = q.a[0] + (q.b[0] - q.a[0]) * u1;
          x0 = min(xa, xb) - wide;
          x1 = max(xa, xb) + wide;
        }
        const i0 = max(0, Math.floor(x0 * k + H)),
          i1 = min(N, Math.ceil(x1 * k + H));
        for (let i = i0; i < i1; i++) {
          const t = j * N + i,
            x = (i - H + 0.5) / k;
          if (q.kind === 'lake') {
            const d = (hypot((x - q.x) / q.rx, (y - q.y) / q.ry) - 1) * min(q.rx, q.ry) + 4 * fine(x, y);
            if (d * k < R[t]) R[t] = d * k;
            if (d < 0) lake[t] = 1;
            continue;
          }
          const ux = q.b[0] - q.a[0],
            uy = q.b[1] - q.a[1],
            river = q.kind === 'river',
            m = max(0, min(1, ((x - q.a[0]) * ux + (y - q.a[1]) * uy) / (ux * ux + uy * uy)));
          if (hypot(x - q.a[0] - ux * m, y - q.a[1] - uy * m) > (river ? 30 : q.half + 26)) continue;
          const px = river ? x + 9 * warp(2.2 * x, 2.2 * y) : x + 7 * warp(2 * x, 2 * y + 70),
            py = river ? y + 9 * warp(2.2 * x + 90, 2.2 * y) : y + 7 * warp(2 * x + 50, 2 * y),
            u = max(0, min(1, ((px - q.a[0]) * ux + (py - q.a[1]) * uy) / (ux * ux + uy * uy))),
            d = hypot(px - q.a[0] - ux * u, py - q.a[1] - uy * u);
          if (river) {
            const e = d * k - (q.w0 + (q.w1 - q.w0) * u);
            if (e < R[t]) R[t] = e;
          } else {
            let pass = BIG;
            for (const p of q.passes) pass = min(pass, hypot(x - p[0], y - p[1]));
            const w = q.half * (0.95 + 0.7 * warp(3 * x + 20, 3 * y)) + 5 * fine(x, y),
              up = (1 - smooth(w * 0.2, w + 13, d)) * smooth(7, 20, pass) * (16 + 5 * fine(x * 1.3, y * 1.3));
            if (up > P[t]) P[t] = up;
            if (d < w && pass > 9 && ground[t] === G.GRASS) ground[t] = G.ROCK;
          }
        }
      }
      for (let i = 0; i < N; i++) {
        const t = j * N + i;
        if (R[t] < 0 && ground[t] !== G.SEA) ground[t] = G.RIVER;
      }
    }),
  );

  // how rough each part is, soft from one region into the next
  const C = 16,
    n = N / C + 2,
    soft = [new Float32Array(n * n), new Float32Array(n * n)];
  for (let c = 0; c < 2; c++) {
    for (let b = 0; b < n; b++)
      for (let a = 0; a < n; a++) {
        const i = min(N - 1, max(0, (a - 0.5) * C)),
          j = min(N - 1, max(0, (b - 0.5) * C));
        soft[c][b * n + a] = RISE[REGION_ORDER[region[(j | 0) * N + (i | 0)]]][c];
      }
    for (let turn = 0; turn < 2; turn++) {
      const o = soft[c].slice();
      for (let b = 1; b < n - 1; b++)
        for (let a = 1; a < n - 1; a++) {
          let s = 0;
          for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) s += o[(b + y) * n + a + x];
          soft[c][b * n + a] = s / 9;
        }
    }
  }
  yield share;
  const soft_at = (m, i, j) => {
    const a = i / C + 0.5,
      b = j / C + 0.5,
      x = a | 0,
      y = b | 0,
      u = a - x,
      v = b - y,
      o = y * n + x;
    return (m[o] * (1 - u) + m[o + 1] * u) * (1 - v) + (m[o + n] * (1 - u) + m[o + n + 1] * u) * v;
  };
  // the ground of a place lies level, as high as the country round it
  for (const p of places) {
    const i = p.x + H,
      j = p.y + H;
    p.high = soft_at(soft[1], i, j) * smooth(4, 60, S[tile(p.x, p.y)]);
  }
  // the shape of the ground inside a walled place: d from its middle, v toward its gate
  const mound = (p, x, y) => {
    const d = hypot(x, y),
      R0 = p.R,
      up = FORTPLAN[p.plan].high || 0;
    if (p.plan === 'hill') return up * (0.68 * (1 - smooth(R0 * 0.52, R0 * 0.8, d)) + 0.32 * (1 - smooth(R0 * 1.02, R0 + 12, d)));
    if (p.plan === 'terrace')
      return up * (1 - smooth(R0 * 0.38, R0 * 0.38 + 4, d) + 1 - smooth(R0 * 0.71, R0 * 0.71 + 4, d) + 1 - smooth(R0 * 1.04, R0 * 1.04 + 8, d));
    if (p.plan === 'cliff') return up * (1 - smooth(R0 * 0.95, R0 + 17, d));
    if (p.plan === 'star') return 1.2 * (1 - smooth(R0, R0 + 8, d));
    return 0;
  };
  const near_rows = (list, more) => {
    // for each 16 rows the places that reach into them
    const out = Array.from({ length: N / 16 }, () => []);
    for (const p of list)
      for (let b = max(0, (p.y - p.r - more + H) >> 4); b <= min(out.length - 1, (p.y + p.r + more + H) >> 4); b++) out[b].push(p);
    return out;
  };
  const at_row = near_rows(places, 26);

  // heights, and what lies on the ground
  const ore = [],
    rocks = [],
    groves = places.filter((p) => p.good === 'wood').map((p) => [p.x, p.y, 24, 0.95]),
    RND = makeRng(4211);
  for (const p of places) {
    if (p.good === 'stone' || p.good === 'iron') rocks.push([p.x - (p.good === 'iron' ? 9 : 0), p.y - 10, p.good === 'iron' ? 3.5 : 7, p.region]);
    if (p.good === 'iron') ore.push([p.x, p.y, 5]);
    if (!p.plan) continue;
    // each castle can cut stone, each capital can dig a little iron
    const find = (r, more) => {
      for (let turn = 0; turn < 200; turn++) {
        const a = RND() * 2 * Math.PI,
          d = p.r + r + 3 + RND() * (p.capital ? 8 : 14),
          x = p.x + Math.cos(a) * d,
          y = p.y + Math.sin(a) * d;
        if (Math.abs(x) > H - 10 || Math.abs(y) > H - 10 || S[tile(x, y)] < r + 3 || R[tile(x, y)] < r + 3) continue;
        if ((x - p.x) * p.f[0] + (y - p.y) * p.f[1] > d * 0.7) continue; // not before the gate
        if (
          places.some((q) => q !== p && hypot(q.x - x, q.y - y) < q.r + r + 4) ||
          [...ore, ...rocks, ...groves].some((q) => hypot(q[0] - x, q[1] - y) < q[2] + r + 4)
        )
          continue;
        return more.push([x, y, r, more === groves ? 0.95 : p.region]);
      }
      return 0;
    };
    find(5, rocks);
    find(p.capital ? 11 : 8, groves);
    if (p.capital) find(2.5, ore);
  }
  const rich = places.filter((p) => p.good === 'food').map((p) => [p.x, p.y, 17, 0.5]);
  const thread = RIVERS.find((q) => q[0] === 'The Thread')[1].map((p) => [p[0] * k, p[1] * k]);
  const oreTiles = [];
  yield* step(
    0.25,
    rows(0, N, (j) => {
      const y = j - H + 0.5,
        Y = y / k,
        list = at_row[j >> 4],
        rocks_here = rocks.filter((q) => Math.abs(y - q[1]) < 11),
        ore_here = ore.filter((q) => Math.abs(y - q[1]) < 8);
      for (let i = 0; i < N; i++) {
        const t = j * N + i,
          s = S[t];
        if (s < -14) {
          high[t] = -0.3;
          continue;
        }
        const x = i - H + 0.5,
          X = x / k,
          r = R[t],
          rise = soft_at(soft[0], i, j),
          lift = soft_at(soft[1], i, j) * smooth(4, 60, s),
          ripple = fine(X, Y);
        let h = lift + rise * (1.4 + 2.6 * hill(X, Y) + 0.5 * ripple),
          clear = BIG,
          who = null;
        if (region[t] === index.star) h += 1.5 * (1 - Math.abs(warp(X * 2.6 + 40, Y * 1.2))) * smooth(10, 40, s); // long dunes
        h += P[t];
        const e = hypot(X - vol[0], Y - vol[1]);
        if (e < 42) h = h * smooth(20, 42, e) + 30 * (1 - smooth(3, 38, e)) - 9 * (1 - smooth(1, 6, e));
        for (const p of list) {
          const dx = x - p.x,
            dy = y - p.y;
          if (Math.abs(dx) > p.r + 26 || Math.abs(dy) > p.r + 26) continue;
          const d = hypot(dx, dy);
          if (d - p.r < clear) {
            clear = d - p.r;
            who = p;
          }
          if (d >= p.r + 24) continue;
          const f = smooth(p.kind === 'site' ? 4 : p.r, p.r + (p.kind === 'site' ? 14 : 24), d);
          h = (p.high + (p.plan ? mound(p, dx, dy) : 0)) * (1 - f) + h * f;
        }
        h *= smooth(1, 17, r);
        if (r < 1.2) h -= 1.3 * (1 - smooth(-1.2, 1.2, r));
        h = s > 0 ? h * smooth(0, 13, s) : -0.3; // flat: ice and ferries are walked on; view/sea_look.js digs the bed
        high[t] = h;
        if (ground[t] === G.ROCK && clear < 3) ground[t] = G.GRASS;
        if (ground[t] !== G.GRASS) continue;
        const id = REGION_ORDER[region[t]];
        if (e < VOLCANO.r * 0.62) ground[t] = G.ROCK;
        else if (id === 'fen' && clear > 4 && s > 3 && fine(0.8 * X + 50, 0.8 * Y) > (r < 14 ? 0.05 : 0.3)) ground[t] = G.MARSH;
        else if (clear > 11 && s > 6 && r > 5) {
          // bare rock here and there: crags in the mountains, black stones in the fire land, tables of stone in the desert
          const c = crags(X, Y);
          if (c > (id === 'stone' ? 0.4 : id === 'ember' ? 0.47 : id === 'star' ? 0.45 : id === 'frost' ? 0.55 : BIG)) ground[t] = G.ROCK;
          if (ground[t] === G.ROCK) high[t] += (id === 'star' ? 4 : 2.5) * smooth(0.5, 0.7, c);
        }
        for (const q of rocks_here)
          if (Math.abs(x - q[0]) < 11 && Math.abs(y - q[1]) < 11 && hypot(x - q[0], y - q[1]) < q[2] * (1 + 0.4 * ripple)) ground[t] = G.ROCK;
        for (const q of ore_here)
          if (Math.abs(x - q[0]) < 8 && Math.abs(y - q[1]) < 8 && hypot(x - q[0], y - q[1]) < q[2] * (1 + 0.2 * ripple)) {
            ground[t] = G.GRASS;
            oreTiles.push({ x, y });
          }
      }
    }),
  );

  // the walled places: water, marsh and rock round them, the line of the wall with its gates, the lane inside
  const walls = new Map();
  for (const p of places) if (p.plan) yield* step(0.002, fort(p));
  function* fort(p) {
    const [fx, fy] = p.f,
      Rw = p.R,
      plan = PLAN[p.plan](Rw),
      land = (q) => ({ x: p.x + q[0] * fy + q[1] * fx, y: p.y - q[0] * fx + q[1] * fy }),
      flat = (l) => l.map((q) => [q[0], q[1], 0]),
      rings = plan.rings.map((l) => flat([...l, l[0]])),
      lane = flat(plan.lane),
      reach = Math.ceil(p.r + 26),
      out = { plan: p.plan, front: Math.atan2(fx, fy), R: Rw, rings: plan.rings.map((l) => l.map(land)), gates: [], gaps: [], tiles: [], under: [], moat: [] };
    for (const [u, v, ring, name, turn] of plan.gates) {
      const q = land([u, v]);
      out.gates.push({ ...q, ring, name, angle: out.front + (turn ? Math.PI / 2 : 0) });
    }
    for (const q of plan.gaps || []) out.gaps.push({ ...land(q), ring: q[2] });
    out.lane = plan.lane.map(land);
    const canal = Rw * 0.46;
    // how far behind the town its river or the sea begins
    let back = Rw + 5;
    for (; back < reach + 22; back++) {
      const q = land([p.plan === 'bridge' ? canal : 0, -back]),
        g = inside(q.x, q.y) ? ground[tile(q.x, q.y)] : G.SEA;
      if (g === G.SEA || g === G.RIVER) break;
    }
    yield* rows(max(0, Math.floor(p.y + H) - reach), min(N, Math.floor(p.y + H) + reach), (j) => {
      for (let i = max(0, Math.floor(p.x + H) - reach); i < min(N, Math.floor(p.x + H) + reach); i++) {
        const t = j * N + i,
          x = i - H + 0.5 - p.x,
          y = j - H + 0.5 - p.y,
          u = x * fy - y * fx,
          v = x * fx + y * fy,
          d = hypot(u, v);
        let o = Infinity;
        if (ground[t] !== G.SEA && ground[t] !== G.RIVER && places.some((q) => q !== p && hypot(q.x - x - p.x, q.y - y - p.y) < q.r)) o = -1;
        const wet = () => {
          ground[t] = G.RIVER;
          high[t] = -1.2;
          R[t] = -1;
        };
        if (o > 0 && ground[t] !== G.SEA) {
          const edge = to_line(rings[0], u, v);
          if (p.plan === 'river' && ((edge > 2.6 && edge < 7 && d > Rw * 0.8 && v < Rw * 0.55) || (Math.abs(u) < 2.4 && v < -Rw && v > -back - 2)))
            wet();
          if (p.plan === 'bridge' && Math.abs(u - canal) < 2 && v < Rw + 2 && v > -back - 2) wet();
          if (
            p.plan === 'marsh' &&
            d > Rw * 0.92 + 2 &&
            d < Rw * 0.92 + 11 + 3 * fine(x * 2, y * 2) &&
            ground[t] === G.GRASS &&
            !(Math.abs(u) < 2 && v > 0)
          )
            ground[t] = G.MARSH;
          if (p.plan === 'cliff' && v < -Rw * 0.6 - 1.4 && v > -Rw * 0.6 - 7 && Math.abs(u) < Rw * 1.15) {
            ground[t] = G.ROCK;
            high[t] = max(high[t], p.high + 5);
          }
          if (d < 6.6 && ground[t] === G.GRASS) ground[t] = G.DIRT;
          if (MOATED.has(p.id) && edge > 2.2 && edge < 4.9 && ground[t] === G.GRASS && (p.plan !== 'harbour' || v > -Rw * 0.5) && !within(rings[0], u, v)) {
            // before the gates the ground stays until the walls are real: there the drawbridge comes down
            if (out.gates.some((g) => !g.ring && hypot(g.x - p.x - x, g.y - p.y - y) < 7 && Math.abs((g.x - p.x - x) * Math.cos(g.angle) - (g.y - p.y - y) * Math.sin(g.angle)) < 2.6)) {
              out.tiles.push(t);
              out.under.push(G.MOAT);
            } else {
              out.moat.push(t);
              ground[t] = G.MOAT;
            }
          }
        }
        if (ground[t] === G.SEA || (ground[t] === G.RIVER && p.plan !== 'bridge')) continue;
        if (to_line(lane, u, v) < 1.1 && d < Rw + 6 && ground[t] !== G.ROCK) ground[t] = ground[t] === G.RIVER ? G.BRIDGE : G.ROAD;
        if (ground[t] === G.RIVER || ground[t] === G.BRIDGE) continue;
        for (let q = 0; q < rings.length; q++)
          if (to_line(rings[q], u, v) < 0.95 && !(plan.gaps || []).some((g) => g[2] === q && hypot(u - g[0], v - g[1]) < 2.2)) {
            out.tiles.push(t);
            out.under.push(ground[t] === G.ROCK ? G.GRASS : ground[t]);
            ground[t] = G.WALL;
            break;
          }
      }
    });
    walls.set(p.id, out);
  }

  // what hangs together on foot: numbers for the masses, islets too
  const mass = new Uint16Array(T),
    up = [0],
    top = (a) => {
      while (up[a] !== a) a = up[a] = up[up[a]];
      return a;
    };
  yield* step(
    0.03,
    rows(0, N, (j) => {
      for (let i = 0; i < N; i++) {
        const t = j * N + i;
        if (ground[t] === G.SEA) continue;
        const a = i && mass[t - 1] ? top(mass[t - 1]) : 0,
          b = j && mass[t - N] ? top(mass[t - N]) : 0;
        if (!a && !b) {
          mass[t] = up.length;
          up.push(up.length);
        } else {
          mass[t] = a && b ? min(a, b) : a || b;
          if (a && b && a !== b) up[max(a, b)] = min(a, b);
        }
      }
    }),
  );
  yield* rows(0, N, (j) => {
    for (let t = j * N; t < (j + 1) * N; t++) if (mass[t]) mass[t] = top(mass[t]);
  });
  const mass_of = (p) => mass[tile(p.x, p.y)];

  // where the road of each place begins
  for (const p of places) p.at = p.plan ? { x: p.x + p.f[0] * (p.R + 7), y: p.y + p.f[1] * (p.R + 7) } : { x: p.x, y: p.y };

  // ferries: the shortest water between two places
  const shut = (g) => g === G.SEA || g === G.ROCK || g === G.RIVER || g === G.WALL;
  const landing = (p, m) => {
    const list = [],
      on = new Set([tile(p.at.x, p.at.y)]);
    // only a shore one can walk to from the place without a bridge
    for (const t of on)
      for (const u of [t - 1, t + 1, t - N, t + N]) {
        const x = (u % N) - H + 0.5 - p.x,
          y = ((u / N) | 0) - H + 0.5 - p.y;
        if (u > 0 && u < T && Math.abs(x) < 61 && Math.abs(y) < 61 && !shut(ground[u])) on.add(u);
      }
    for (let j = -60; j <= 60; j++)
      for (let i = -60; i <= 60; i++) {
        const x = Math.floor(p.x) + i + 0.5,
          y = Math.floor(p.y) + j + 0.5;
        if (!inside(x, y) || Math.abs(x) > H - 4 || Math.abs(y) > H - 4) continue;
        const t = tile(x, y);
        if (
          mass[t] !== m ||
          !on.has(t) ||
          (ground[t] !== G.GRASS && ground[t] !== G.ROAD) ||
          !(ground[t - 1] === G.SEA || ground[t + 1] === G.SEA || ground[t - N] === G.SEA || ground[t + N] === G.SEA)
        )
          continue;
        const d = hypot(i, j);
        if (d > 62 || places.some((q) => q !== p && q.plan && hypot(q.x - x, q.y - y) < q.r * 0.9) || (p.plan && d < p.R + 2)) continue;
        list.push([x, y, d]);
      }
    return list;
  };
  const ferries = [],
    ends = [];
  for (const [a, b] of FERRIES) {
    const A = by.get(a),
      B = by.get(b),
      la = landing(A, mass_of(A)),
      lb = landing(B, mass_of(B)),
      best = [];
    for (const p of la)
      for (const q of lb) {
        const c = 2 * hypot(p[0] - q[0], p[1] - q[1]) + p[2] + q[2];
        if (best.length < 12 || c < best.at(-1)[0]) {
          best.push([c, p, q]);
          best.sort((x, y) => x[0] - y[0]);
          if (best.length > 12) best.pop();
        }
      }
    const free =
      best.find(([, p, q]) => {
        const l = hypot(p[0] - q[0], p[1] - q[1]);
        for (let s = 1.5; s < l - 1.5; s += 0.5)
          if (ground[tile(p[0] + ((q[0] - p[0]) * s) / l, p[1] + ((q[1] - p[1]) * s) / l)] !== G.SEA) return false;
        return true;
      }) || best[0];
    if (!free) throw new Error(`no ferry from ${a} to ${b}`);
    const [, p, q] = free,
      l = hypot(p[0] - q[0], p[1] - q[1]),
      tiles = [],
      pts = [];
    for (let s = 0; s <= l; s += 0.25)
      for (const [x, y] of [
        [-0.5, -0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [0.5, 0.5],
      ]) {
        const t = tile(p[0] + ((q[0] - p[0]) * s) / l + x, p[1] + ((q[1] - p[1]) * s) / l + y);
        if (ground[t] === G.SEA) {
          ground[t] = G.FERRY;
          tiles.push(t);
        }
      }
    for (let s = 0; s <= Math.round(l); s++)
      pts.push({ x: p[0] + ((q[0] - p[0]) * s) / Math.round(l), y: p[1] + ((q[1] - p[1]) * s) / Math.round(l) });
    ferries.push({ id: a + '-' + b, a, b, pts, len: l, tiles });
    ends.push([a, { x: p[0], y: p[1] }], [b, { x: q[0], y: q[1] }]);
    yield share;
  }

  // roads: what each tile costs, and the same for squares of four
  const W = new Float32Array(T),
    Q = N / 4,
    WQ = new Float32Array(Q * Q);
  const price = (t) => {
    const g = ground[t];
    if (g === G.ROCK || g === G.SEA || g === G.WALL || g === G.FERRY || lake[t]) return BIG;
    if (g === G.RIVER) return 14;
    if (g === G.BRIDGE || g === G.ROAD || g === G.DIRT) return 0.5;
    const steep = Math.abs(high[t] - high[t + 1 < T ? t + 1 : t]) + Math.abs(high[t] - high[t + N < T ? t + N : t]);
    return (g === G.MARSH ? 3 : 1) + 4 * steep + 0.4 * fine((t % N) + 40, (t / N) | 0);
  };
  const square = (a, b) => {
    let s = 0,
      shut = 0,
      bridge = false;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const t = (b * 4 + j) * N + a * 4 + i,
          w = W[t];
        if (ground[t] === G.BRIDGE) bridge = true;
        if (w > 1e8) shut++;
        else s += w;
      }
    WQ[b * Q + a] = bridge ? 0.6 : shut > 6 ? BIG : max(0.5, s / (16 - shut) + shut * 1.5);
  };
  yield* step(
    0.05,
    rows(0, N, (j) => {
      for (let i = 0; i < N; i++) W[j * N + i] = i < 3 || j < 3 || i > N - 4 || j > N - 4 ? BIG : price(j * N + i);
    }),
  );
  for (const p of places) {
    if (!p.plan) continue;
    for (let y = -p.r - 4; y <= p.r + 4; y++)
      for (let x = -p.r - 4; x <= p.r + 4; x++) {
        const t = tile(p.x + x, p.y + y);
        if (inside(p.x + x, p.y + y) && hypot(x, y) < p.R + 5 && ground[t] !== G.ROAD) W[t] += 30;
      }
  }
  yield share;
  yield* rows(
    0,
    Q,
    (b) => {
      for (let a = 0; a < Q; a++) square(a, b);
    },
    4,
  );

  // who is joined with whom: neighbours with nobody nearer to both between them, a site with the next place
  const links = [],
    main = places.filter((p) => p.kind !== 'site'),
    far = (a, b) => hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < main.length; i++)
    for (let j = i + 1; j < main.length; j++) {
      const a = main[i],
        b = main[j],
        d = far(a, b);
      if (mass_of(a) !== mass_of(b) || d > 190 || main.some((c) => c !== a && c !== b && far(a, c) < d && far(b, c) < d)) continue;
      links.push([a, b, d]);
    }
  // the next places to a site, its own region first; the others are asked when no road leads to the first
  const others = new Map();
  for (const p of places)
    if (p.kind === 'site') {
      const way = (m) => far(m, p) + (m.region === p.region ? 0 : 40),
        near = main.filter((m) => mass_of(m) === mass_of(p)).sort((a, b) => way(a) - way(b));
      others.set(p, near.slice(1, 5));
      links.push([p, near[0], far(p, near[0])]);
    }
  links.sort((a, b) => a[2] - b[2]);
  // the ways from a capital to its castles are roads, the rest are tracks
  const good = new Set();
  for (const c of places)
    if (c.capital) {
      const d = new Map([[c, 0]]),
        from = new Map(),
        todo = [c];
      while (todo.length) {
        todo.sort((a, b) => d.get(a) - d.get(b));
        const p = todo.shift();
        for (const l of links) {
          const q = l[0] === p ? l[1] : l[1] === p ? l[0] : null;
          if (!q || q.region !== c.region) continue;
          const e = d.get(p) + l[2];
          if (e >= (d.get(q) ?? BIG)) continue;
          d.set(q, e);
          from.set(q, l);
          if (!todo.includes(q)) todo.push(q);
        }
      }
      for (const q of places)
        if (q.region === c.region && q.plan && !q.free && q !== c) for (let p = q, l; (l = from.get(p)); p = l[0] === p ? l[1] : l[0]) good.add(l);
    }

  const roads = [],
    bridges = [],
    only = new Int32Array(T);
  let stamp = 0;
  const round2 = (v) => Math.round(v * 100) / 100;
  const four = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ];
  // A bridge over the river near this tile, straight across, three tiles wide. Rows or columns, whatever is shorter.
  const span = (x, y) => {
    let best = null;
    for (const turn of [0, 1])
      for (let o = -9; o <= 9; o++) {
        const at = (l, w) => (turn ? (y + l) * N + x + o + w : (y + o + w) * N + x + l); // l along the bridge, w across
        let lo = 0,
          hi = 0,
          bad = false;
        for (let w = -1; w <= 1 && !bad; w++) {
          // from the middle of the water both ways
          let m = 0;
          while (Math.abs(m) < 7 && ground[at(m, w)] !== G.RIVER) m = m > 0 ? -m : 1 - m;
          if (ground[at(m, w)] !== G.RIVER || lake[at(m, w)]) {
            bad = true;
            break;
          }
          let a = m,
            b = m;
          while (a > -16 && ground[at(a - 1, w)] === G.RIVER) a--;
          while (b < 16 && ground[at(b + 1, w)] === G.RIVER) b++;
          lo = w === -1 ? a : min(lo, a);
          hi = w === -1 ? b : max(hi, b);
        }
        if (bad || hi - lo > 13) continue;
        for (let w = -1; w <= 1 && !bad; w++)
          for (const l of [lo - 1, lo - 2, hi + 1, hi + 2]) {
            const g = ground[at(l, w)];
            if (g === G.ROCK || g === G.SEA || g === G.WALL || g === G.RIVER) bad = true;
          }
        const c = hi - lo + 0.6 * Math.abs(o);
        if (!bad && (!best || c < best.c)) best = { c, lo, hi, turn, at, o };
      }
    if (!best) return false;
    const { lo, hi, turn, at, o } = best;
    for (let w = -1; w <= 1; w++)
      for (let l = lo; l <= hi; l++) {
        ground[at(l, w)] = G.BRIDGE;
        W[at(l, w)] = 0.5;
      }
    const mid = (lo + hi + 1) / 2;
    bridges.push({
      p: turn ? { x: x + o + 0.5 - H, y: y + mid - H } : { x: x + mid - H, y: y + o + 0.5 - H },
      angle: turn ? 0 : Math.PI / 2,
      len: hi - lo + 1,
    });
    for (let b = (y - 18) >> 2; b <= (y + 18) >> 2; b++)
      for (let a = (x - 18) >> 2; a <= (x + 18) >> 2; a++) if (a >= 0 && b >= 0 && a < Q && b < Q) square(a, b);
    return true;
  };
  const lay = (pts, kind) => {
    const touched = new Set();
    for (const p of pts)
      for (const [x, y] of four) {
        const t = tile(p.x + x, p.y + y),
          g = ground[t];
        if (g === G.GRASS || g === G.MARSH || (g === G.DIRT && kind === G.ROAD)) {
          ground[t] = kind;
          W[t] = 0.5;
          touched.add((((t / N) | 0) >> 2) * Q + ((t % N) >> 2));
        }
      }
    for (const q of touched) square(q % Q, (q / Q) | 0);
  };
  const quad = (p) => (Math.floor(p.y + H) >> 2) * Q + (Math.floor(p.x + H) >> 2);
  const walk = (A, B) => {
    for (let turn = 0; turn < 6; turn++) {
      const WQa = WQ[quad(A)],
        WQb = WQ[quad(B)];
      WQ[quad(A)] = WQ[quad(B)] = 1;
      const way = cheapest(Q, WQ, quad(A), quad(B), null, 0);
      WQ[quad(A)] = WQa;
      WQ[quad(B)] = WQb;
      if (!way) {
        // too narrow for squares of four: tile by tile, in the box round both ends
        if (hypot(A.x - B.x, A.y - B.y) > 80) return null;
        stamp++;
        const x0 = max(0, Math.floor(min(A.x, B.x) + H) - 30),
          x1 = min(N, Math.floor(max(A.x, B.x) + H) + 30);
        for (let y = max(0, Math.floor(min(A.y, B.y) + H) - 30); y < min(N, max(A.y, B.y) + H + 30); y++) only.fill(stamp, y * N + x0, y * N + x1);
        const f = cheapest(N, W, tile(A.x, A.y), tile(B.x, B.y), only, stamp);
        return f && !f.some((t) => ground[t] === G.RIVER) ? f : null;
      }
      // rivers on the way get their bridge first
      let wet = null;
      for (let i = 1; i < way.length && !wet; i++)
        for (let s = 0; s < 4 && !wet; s++) {
          const a = way[i - 1],
            b = way[i],
            x = Math.floor((((a % Q) * (4 - s) + (b % Q) * s) / 4) * 4 + 2),
            y = Math.floor(((((a / Q) | 0) * (4 - s) + ((b / Q) | 0) * s) / 4) * 4 + 2);
          if (ground[y * N + x] === G.RIVER && !bridges.some((o) => hypot(o.p.x + H - x, o.p.y + H - y) < 14)) wet = [x, y, b];
        }
      if (wet) {
        if (!span(wet[0], wet[1])) WQ[wet[2]] = BIG; // no room for a bridge here
        continue;
      }
      for (const wide of [3, 6, 12]) {
        stamp++;
        for (const q of way) {
          const cx = (q % Q) * 4 + 2,
            cy = ((q / Q) | 0) * 4 + 2,
            r = wide * 4;
          for (let y = max(0, cy - r); y < min(N, cy + r); y++) only.fill(stamp, y * N + max(0, cx - r), y * N + min(N, cx + r));
        }
        const f = cheapest(N, W, tile(A.x, A.y), tile(B.x, B.y), only, stamp);
        if (f && !f.some((t) => ground[t] === G.RIVER)) return f;
        if (f && wide === 12) {
          const t = f.find((q) => ground[q] === G.RIVER);
          if (!span(t % N, (t / N) | 0)) return null;
        }
      }
    }
    return null;
  };
  const ok = (p) =>
    four.every(([x, y]) => {
      const g = ground[tile(p.x + x, p.y + y)];
      return g !== G.RIVER && g !== G.ROCK && g !== G.SEA && g !== G.WALL;
    });
  const road = (a, b, A, B, kind) => {
    const way = walk(A, B);
    if (!way) return false;
    let pts = way.map((t) => ({ x: (t % N) - H + 0.5, y: ((t / N) | 0) - H + 0.5 }));
    pts[0] = A;
    pts[pts.length - 1] = B;
    for (let turn = 0; turn < 6; turn++)
      pts = pts.map((p, i) => {
        if (i === 0 || i === pts.length - 1) return p;
        const s = { x: (pts[i - 1].x + p.x * 2 + pts[i + 1].x) / 4, y: (pts[i - 1].y + p.y * 2 + pts[i + 1].y) / 4 };
        return ok(s) ? s : p;
      });
    pts = pts.map((p) => ({ x: round2(p.x), y: round2(p.y) }));
    lay(pts, kind === 'road' ? G.ROAD : G.DIRT);
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    roads.push({ a, b, pts, len, kind });
    return true;
  };
  for (const p of places)
    if (p.plan) {
      // from the gate to where the land's roads begin
      const pts = [],
        g = walls.get(p.id).gates[0];
      for (let s = 0; s <= 8; s++) pts.push({ x: round2(g.x + ((p.at.x - g.x) * s) / 8), y: round2(g.y + ((p.at.y - g.y) * s) / 8) });
      lay(pts, G.ROAD);
      roads.push({ a: p.id, b: p.id, pts, len: 8, kind: 'road' });
    }
  for (let i = 0; i < links.length; i++) {
    const [a, b] = links[i],
      kind = good.has(links[i]) ? 'road' : 'track';
    // no road: mountains without a pass lie between, another way leads round
    if (!road(a.id, b.id, a.at, b.at, kind)) for (const q of others.get(a) || []) if (road(a.id, q.id, a.at, q.at, kind)) break;
    yield share + (0.15 * i) / links.length;
  }
  share += 0.15;
  ends.forEach(([id, p], i) => {
    const f = ferries[i >> 1];
    if (!road(id, 'ferry ' + f.id, by.get(id).at, p, 'track')) throw new Error('no way to the ferry ' + f.id);
  });
  yield share;
  // how far it is from place to place; the way over water is slow and counts three times
  const joined = roads.filter((r) => r.a !== r.b && !r.b.startsWith('ferry ')).map((r) => ({ a: r.a, b: r.b, len: r.len }));
  for (const f of ferries) {
    const land_way = roads.filter((r) => r.b === 'ferry ' + f.id).reduce((n, r) => n + r.len, 0);
    joined.push({ a: f.a, b: f.b, len: land_way + 3 * f.len });
    roads.push({ a: f.a, b: f.b, pts: f.pts, len: f.len, kind: 'ferry' });
  }

  // the same roads as a net of points, joined wherever they touch; a ferry counts three times its length
  const net = [],
    spot = new Map();
  const node = (p) => {
    const t = tile(p.x, p.y);
    if (!spot.has(t)) {
      spot.set(t, net.length);
      net.push({ x: p.x, y: p.y, t, to: [] });
    }
    return spot.get(t);
  };
  const join = (a, b, slow = 1) => {
    if (a === b || net[a].to.some((l) => l[0] === b)) return;
    const l = hypot(net[a].x - net[b].x, net[a].y - net[b].y) * slow;
    net[a].to.push([b, l]);
    net[b].to.push([a, l]);
  };
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) join(node(r.pts[i - 1]), node(r.pts[i]), r.kind === 'ferry' ? 3 : 1);
  yield share;
  for (let i = 0; i < net.length; i++)
    for (const o of [1, N - 1, N, N + 1]) {
      const b = spot.get(net[i].t + o);
      if (b !== undefined && ground[net[i].t] !== G.BRIDGE && ground[net[i].t] !== G.FERRY && ground[net[b].t] !== G.FERRY) join(i, b);
    }
  yield share;

  // whose land: the nearest place, big ones pulling harder; water and borders of regions count
  const lords = main,
    pull = lords.map((p) => (p.capital ? 40 : p.free ? 14 : p.kind === 'castle' ? 18 : 0)),
    lord_mass = lords.map(mass_of),
    lord_region = lords.map((p) => REGION_ORDER.indexOf(p.region)),
    zone = new Uint8Array(T);
  yield* step(
    0.1,
    rows(
      0,
      N / 4,
      (b) => {
        const ask = [],
          near = [];
        for (let a = 0; a < N / 4; a++) {
          const cx = a * 4 - H + 2,
            cy = b * 4 - H + 2;
          let lim = Infinity;
          for (let i = 0; i < lords.length; i++) {
            near[i] = hypot(cx - lords[i].x, cy - lords[i].y) - pull[i];
            lim = min(lim, near[i] + 66);
          }
          ask.length = 0;
          for (let i = 0; i < lords.length; i++) if (near[i] - 3 <= lim) ask.push(i);
          for (let j = b * 4; j < b * 4 + 4; j++)
            for (let i = a * 4; i < a * 4 + 4; i++) {
              const t = j * N + i,
                x = i - H + 0.5,
                y = j - H + 0.5;
              let best = 0,
                bd = Infinity;
              for (const q of ask) {
                const p = lords[q],
                  d = hypot(x - p.x, y - p.y) - pull[q] + (mass[t] && mass[t] !== lord_mass[q] ? 40 : 0) + (region[t] !== lord_region[q] ? 20 : 0);
                if (d < bd) {
                  bd = d;
                  best = q;
                }
              }
              zone[t] = best;
            }
        }
      },
      4,
    ),
  );

  // to the shore in whole tiles, below 0 = sea; groves: woods beside the places, for whoever wants to cut there
  const coast = new Int8Array(T);
  yield* rows(0, N, (j) => {
    for (let t = j * N; t < (j + 1) * N; t++) coast[t] = max(-127, min(127, Math.floor(S[t])));
  });
  const hmap = new Float32Array(M * M);
  yield* step(
    0.03,
    rows(0, M, (j) => {
      for (let i = 0; i < M; i++) {
        const a = max(0, i - 1),
          b = min(N - 1, i),
          c = max(0, j - 1) * N,
          d = min(N - 1, j) * N;
        hmap[j * M + i] = (high[c + a] + high[c + b] + high[d + a] + high[d + b]) / 4;
      }
    }),
  );
  // in the land as made the ferries are still open sea (waters.js counts on it); each land lays them on top
  for (const f of ferries) for (const t of f.tiles) ground[t] = G.SEA;
  return {
    ...{ k, N, places, coast, groves, base: ground, hmap, region, mass, ore: oreTiles, fields: rich, thread, roads, bridges, ferries, net, walls },
    ...{ links: joined, zone, zone_ids: lords.map((p) => p.id) },
  };
}

// Where trees stand for this seed: w.spots is filled, a slice at a time. Woods lie in clumps with clearings between them, thick in the Wet Woods, hardly any on the Long Grass.
export function* grow_woods(w, tries = 640000) {
  const rnd = makeRng(w.seed * 547 + 51),
    clump = makeNoise(732, 0.026),
    N = w.N,
    n = Math.round((tries * N * N) / (992 * 992)),
    g = w.base,
    taken = new Uint8Array(Math.ceil(N / 1.5) ** 2),
    side = Math.ceil(N / 1.5),
    want = REGION_ORDER.map((id) => WOODS[id]),
    near = Array.from({ length: (N / 16) ** 2 }, () => []);
  for (const q of [...w.earth.places.map((p) => [p.x, p.y, p.r, 0]), ...w.earth.groves.map((o) => [o[0], o[1], o[2], o[3]])])
    for (let b = max(0, (q[1] - q[2] - 8 + N / 2) >> 4); b <= min(N / 16 - 1, (q[1] + q[2] + 8 + N / 2) >> 4); b++)
      for (let a = max(0, (q[0] - q[2] - 8 + N / 2) >> 4); a <= min(N / 16 - 1, (q[0] + q[2] + 8 + N / 2) >> 4); a++) near[(b * N) / 16 + a].push(q);
  for (let i = 0; i < n; i++) {
    if (i % 5000 === 4999) yield i / n;
    const x = Math.round((rnd() - 0.5) * (N - 4) * 100) / 100,
      y = Math.round((rnd() - 0.5) * (N - 4) * 100) / 100,
      luck = rnd(),
      a = Math.floor(x + N / 2),
      b = Math.floor(y + N / 2),
      t = b * N + a;
    if (g[t] !== G.GRASS || w.coast[t] < 2) continue;
    const id = w.region[t],
      base = want[id];
    let p = 0,
      free = 1;
    for (const q of near[(b >> 4) * (N / 16) + (a >> 4)]) {
      const d = hypot(x - q[0], y - q[1]);
      if (q[3]) p = max(p, q[3] * (1 - smooth(q[2] * 0.7, q[2], d)));
      else free = min(free, smooth(q[2] * 0.75, q[2] + 8, d));
    }
    if (luck > max(p, base * 1.9)) continue;
    p = max(p, free * base * (0.25 + 1.65 * smooth(-0.15, 0.4, clump(x, y))));
    // in the desert only beside its river
    if (id === index.star && free > 0.2) p = max(p, to_line(w.thread, x, y) < 9 ? 0.3 : 0);
    if (luck > p) continue;
    const cell = Math.floor((y + N / 2) / 1.5) * side + Math.floor((x + N / 2) / 1.5);
    if (taken[cell]) continue;
    taken[cell] = 1;
    w.spots.push({ x, y, i: w.spots.length, g: 100, s: 1 });
  }
}

// Six things to find in each region, one of each kind: always where the land is emptiest, on dry level ground one can walk to.
export const FINDS = ['ruin', 'hermit', 'wreck', 'spring', 'old_road', 'treasure'];
export function finds_of(w) {
  const it = find_steps(w);
  for (let r; ; ) if ((r = it.next()).done) return r.value;
}
export function* find_steps(w) {
  if (!w.region) return [];
  const rnd = makeRng(w.seed * 977 + 5),
    out = [],
    ps = w.earth.places,
    N = w.N,
    reached = new Set(ps.map((p) => w.mass[w.tile(p)]));
  for (let r = 0; r < 8; r++) {
    const box = { x0: N, x1: 0, y0: N, y1: 0 };
    for (const p of ps)
      if (p.region === REGION_ORDER[r]) {
        box.x0 = min(box.x0, p.x - 45);
        box.x1 = max(box.x1, p.x + 45);
        box.y0 = min(box.y0, p.y - 45);
        box.y1 = max(box.y1, p.y + 45);
      }
    for (const kind of FINDS) {
      let best = null;
      for (let i = 0; i < 1500; i++) {
        const x = Math.floor(box.x0 + rnd() * (box.x1 - box.x0)) + 0.5,
          y = Math.floor(box.y0 + rnd() * (box.y1 - box.y0)) + 0.5;
        if (Math.abs(x) > N / 2 - 8 || Math.abs(y) > N / 2 - 8) continue;
        const t = w.tile({ x, y }),
          s = w.coast[t];
        if (w.region[t] !== r || w.base[t] !== G.GRASS || !reached.has(w.mass[t]) || (kind === 'wreck' ? s < 1 || s > 4 : s < 4)) continue;
        const h = [-2, 2].flatMap((d) => [w.height({ x: x + d, y }), w.height({ x, y: y + d })]);
        if (max(...h) - min(...h) > 1.6) continue;
        let room = Infinity;
        for (const p of ps) room = min(room, hypot(p.x - x, p.y - y) - p.r * 0.5);
        for (const f of out) room = min(room, 0.6 * hypot(f.x - x, f.y - y));
        room = min(room, 60) + 6 * rnd();
        // never within 20 of a place or 40 of another find, as long as there is any other ground
        if (ps.some((p) => hypot(p.x - x, p.y - y) < 20) || out.some((f) => hypot(f.x - x, f.y - y) < 40)) room -= 100;
        if (!best || room > best.room) best = { room, x, y };
      }
      if (best) out.push({ id: REGION_ORDER[r] + '_' + kind, kind, x: best.x, y: best.y, region: REGION_ORDER[r] });
      yield;
    }
  }
  return out;
}
// GOODS draws the key goods in the ground: draw_deposits in lands.js.
export const deposits = (land, seed) => draw_deposits(seed);
