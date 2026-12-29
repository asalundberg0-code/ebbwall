// The sea for ships: ways over the water, harbours, beaches, ferries and the ice of the Frost Firth. docs/full/world.md 2.2, 2.3.
// What is remembered stands in c.sea = { ice: tiles frozen so far, said: year of the last warning, shut: {ferry: who shut it}, jobs: searches under way }.
// lay_sea(c) once, when the land is there (after a load save.js calls it): ferries and ice come onto the ground, land.sea is c.sea.
// Everything else follows from the land as it was made and from these four, so it is worked out again and never saved.
import { CHANNELS, FERRIES, LAND_K } from './atlas.js';
import { Defs } from './defs.js';
import { G } from './world.js';
import { save_key } from './save.js';
import { sees } from './fog.js';
import { town_of } from './towns.js';
import { on_slot } from './slots.js';

const SQ = 8, // a square of the sea is 8 x 8 tiles
  DEEP = 40, // so many of its 64 must be sea
  SLICE = 600, // squares a search looks at before it waits for the next step
  JOBS = 24, // searches under way at once; who comes later waits
  FORGOT = 96, // calls after which a search nobody asks for makes room
  KEEP = 400, // ways remembered
  CREEP = 2048, // tiles that freeze or thaw at a time
  ICE = G.MARSH, // men walk on it as slowly as on marsh, heavy things worse, and nobody builds there
  NORTH = -200, // the sea north of this freezes
  SEASON = Defs.CITY.season;
const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  walks = (g) => Defs.SPEED[g][0] > 0;

// ---------------------------------------------------------------- the nine waters
const line = (l) => l.map(([x, y]) => [x, y]);
export const SEAS = {
  middle: {
    name: 'The Middle Sea',
    at: [
      [-175, 0],
      [-60, -115],
      [60, -125],
      [175, -25],
      [0, 105],
      [-20, 120],
      [60, 112],
      [-160, 20],
    ],
  },
  needle: { name: 'The Needle', at: line(CHANNELS.needle.slice(1, 4)) },
  firth: { name: 'The Frost Firth', at: line(CHANNELS.firth.slice(1, 4)) },
  sound: { name: 'The Long Sound', at: line(CHANNELS.sound.slice(1, 4)) },
  horn: { name: 'The Horn Gulf', at: line(CHANNELS.horn.slice(1)) },
  west_ocean: { name: 'The Western Ocean', at: [-450, -300, -150, 0, 150, 300, 450].map((y) => [-470, y]) },
  south_ocean: { name: 'The Southern Ocean', at: [-350, -200, -50, 100, 185, 300, 450].map((x) => [x, 472]) },
  ice_sea: { name: 'The Ice Sea', at: line(CHANNELS.firth.slice(4)) },
  isles_water: {
    name: 'The Waters of the Isles',
    at: [
      [-85, -45],
      [80, -55],
      [-65, 62],
      [85, 50],
    ],
  },
};
// The name in SEAS of the water nearest to this spot.
export function sea_at(p) {
  let best = '',
    bd = Infinity;
  for (const id in SEAS)
    for (const [x, y] of SEAS[id].at) {
      const d = Math.hypot(p.x - x * LAND_K, p.y - y * LAND_K);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
  return best;
}

// ---------------------------------------------------------------- the shape of the sea, made once for a land
const shapes = new WeakMap(); // ground as made -> its sea
const made = (land) => land._made || land.base;
const floats = (g) => g === G.SEA || g === G.FERRY;
const STEP = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [1, -1],
];

// Is the straight line between two spots water all the way? wet: tile -> yes or no
function clear(land, a, b, wet) {
  const n = Math.max(1, Math.ceil(dist(a, b) * 2));
  for (let i = 0; i <= n; i++) {
    const t = land.tile(V(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n));
    if (t < 0 || !wet(t)) return false;
  }
  return true;
}

function shape(land) {
  const base = made(land);
  let S = shapes.get(base);
  if (!S) shapes.set(base, (S = make_shape(land, base)));
  return S;
}
function make_shape(land, base) {
  const { N } = land,
    K = Math.ceil(N / SQ),
    num = new Uint8Array(K * K),
    open = new Uint8Array(K * K),
    wet = (t) => base[t] === G.SEA;
  let any = 0;
  for (let t = 0; t < base.length; t++)
    if (wet(t)) {
      num[((t / N / SQ) | 0) * K + (((t % N) / SQ) | 0)]++;
      any++;
    }
  if (!any) return null;
  for (let c = 0; c < K * K; c++) open[c] = num[c] >= DEEP ? 1 : 0;
  // the straits are narrower than the squares: along the middle of the channels every square with water is open
  for (const l of Object.values(CHANNELS))
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1],
        b = l[i],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let k = 0; k <= n; k++) {
        const t = land.tile(V((a[0] + ((b[0] - a[0]) * k) / n) * LAND_K, (a[1] + ((b[1] - a[1]) * k) / n) * LAND_K));
        if (t >= 0 && wet(t)) open[((t / N / SQ) | 0) * K + (((t % N) / SQ) | 0)] = 1;
      }
    }
  // squares by number: where a ship stands in them (a tile of sea near the middle of their water), which it can sail to from there
  const of = new Int32Array(K * K).fill(-1),
    at = [],
    cell = [];
  for (let c = 0; c < K * K; c++) {
    if (!open[c]) continue;
    const x0 = (c % K) * SQ,
      y0 = ((c / K) | 0) * SQ,
      tiles = [];
    let sx = 0,
      sy = 0;
    for (let y = y0; y < Math.min(N, y0 + SQ); y++)
      for (let x = x0; x < Math.min(N, x0 + SQ); x++)
        if (wet(y * N + x)) {
          tiles.push(y * N + x);
          sx += x;
          sy += y;
        }
    sx /= tiles.length;
    sy /= tiles.length;
    let best = tiles[0],
      bd = Infinity;
    for (const t of tiles) {
      const d = ((t % N) - sx) ** 2 + (((t / N) | 0) - sy) ** 2;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    of[c] = at.length;
    at.push(land.centre(best));
    cell.push(c);
  }
  const n = at.length,
    near = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      const x = (cell[i] % K) + STEP[k][0],
        y = ((cell[i] / K) | 0) + STEP[k][1],
        j = x < 0 || x >= K || y >= K ? -1 : of[y * K + x];
      if (j >= 0 && clear(land, at[i], at[j], wet)) {
        near[i].push(j);
        near[j].push(i);
      }
    }
  // only the one great sea counts: a pond leads nowhere
  const part = new Int32Array(n).fill(-1);
  let main = 0,
    most = 0;
  for (let s = 0; s < n; s++) {
    if (part[s] >= 0) continue;
    const list = [s];
    part[s] = s;
    for (const i of list)
      for (const j of near[i])
        if (part[j] < 0) {
          part[j] = s;
          list.push(j);
        }
    if (list.length > most) {
      most = list.length;
      main = s;
    }
  }
  const slow = Float64Array.from(cell, (c) => Math.min(1.6, 64 / num[c])); // shallow water is dear, so ships keep off the shore
  // what freezes, from the north down
  const ice = [],
    south = Math.min(N, Math.floor(NORTH * LAND_K + land.HALF)),
    west = Math.floor(-250 * LAND_K + land.HALF); // the western ocean stays open
  for (let y = 0; y < south; y++) for (let x = west; x < N; x++) if (wet(y * N + x)) ice.push(y * N + x);
  return { N, K, of, at, near, slow, num, cell, ice, sea: (i) => part[i] === main, coasts: new Map(), found: new Map(), found_at: 0, cold: null };
}

// Which squares are shut by ice, for a number of frozen tiles.
function cold(S, n) {
  if (S.cold?.n === n) return S.cold.shut;
  const on = new Uint8Array(S.K * S.K);
  for (let i = 0; i < n; i++) on[((S.ice[i] / S.N / SQ) | 0) * S.K + (((S.ice[i] % S.N) / SQ) | 0)]++;
  const shut = Uint8Array.from(S.cell, (c) => (on[c] * 2 >= S.num[c] ? 1 : 0));
  S.cold = { n, shut };
  return shut;
}
const frozen = (land) => land.sea?.ice || 0;

// The square a ship at p is in or can sail straight into, -1 = p does not lie at the sea.
function square(land, S, p) {
  const wet = (t) => made(land)[t] === G.SEA,
    x = Math.floor((p.x + land.HALF) / SQ),
    y = Math.floor((p.y + land.HALF) / SQ),
    list = [];
  for (let j = Math.max(0, y - 3); j <= Math.min(S.K - 1, y + 3); j++)
    for (let i = Math.max(0, x - 3); i <= Math.min(S.K - 1, x + 3); i++) {
      const s = S.of[j * S.K + i];
      if (s >= 0 && S.sea(s)) list.push([dist(p, S.at[s]), s]);
    }
  list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, s] of list) if (clear(land, p, S.at[s], wet)) return s;
  return -1;
}

// May a ship be on this tile now?
export const water = (land, t) => t >= 0 && t < land.T && (floats(land.ground[t]) || (made(land)[t] === G.SEA && land.ground[t] !== ICE));

// ---------------------------------------------------------------- the search
class Search {
  constructor(S, A, B, shut) {
    const n = S.at.length;
    Object.assign(this, {
      S,
      A,
      B,
      shut,
      cost: new Float64Array(n).fill(Infinity),
      from: new Int32Array(n).fill(-1),
      done: new Uint8Array(n),
      F: [],
      H: [],
    });
    this.squares = 0; // looked at so far
    this.way = undefined; // undefined = still searching, null = there is none, else squares from A to B
    this.cost[A] = 0;
    this.push(dist(S.at[A], S.at[B]), A);
  }
  push(f, i) {
    const { F, H } = this;
    let k = H.length;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (F[p] <= f) break;
      F[k] = F[p];
      H[k] = H[p];
      k = p;
    }
    F[k] = f;
    H[k] = i;
  }
  pop() {
    const { F, H } = this,
      top = H[0],
      f = F.pop(),
      i = H.pop(),
      n = H.length;
    if (!n) return top;
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c + 1 < n && F[c + 1] < F[c]) c++;
      if (c >= n || F[c] >= f) break;
      F[k] = F[c];
      H[k] = H[c];
      k = c;
    }
    F[k] = f;
    H[k] = i;
    return top;
  }
  // Goes on until so many squares have been looked at since the beginning.
  run(until) {
    const { S, B, shut, cost, from, done } = this;
    while (this.way === undefined && this.squares < until) {
      if (!this.H.length) {
        this.way = null;
        break;
      }
      const i = this.pop();
      if (done[i]) continue;
      done[i] = 1;
      this.squares++;
      if (i === B) {
        this.way = [];
        for (let k = B; k >= 0; k = from[k]) this.way.push(k);
        this.way.reverse();
        break;
      }
      for (const j of S.near[i]) {
        if (done[j] || shut[j]) continue;
        const g = cost[i] + (dist(S.at[i], S.at[j]) * (S.slow[i] + S.slow[j])) / 2;
        if (g >= cost[j]) continue;
        cost[j] = g;
        from[j] = i;
        this.push(g + dist(S.at[j], S.at[B]), j);
      }
    }
    if (this.way !== undefined) this.cost = this.from = this.done = this.F = this.H = null;
    return this;
  }
}
// The remembered or new search between two squares. Only the ice changes what it finds.
function search(land, S, A, B) {
  const n = frozen(land);
  if (S.found_at !== n) {
    S.found.clear();
    S.found_at = n;
  }
  const key = A * S.at.length + B;
  let s = S.found.get(key);
  if (s) return s;
  if (S.found.size >= KEEP) {
    let old = S.found.keys().next().value;
    for (const [k, x] of S.found)
      if (x.way !== undefined) {
        old = k; // rather one that has ended than one under way
        break;
      }
    S.found.delete(old);
  }
  S.found.set(key, (s = new Search(S, A, B, cold(S, n))));
  return s;
}
// Squares -> points, without the bends that open water does not need.
function points(land, S, way, a, b) {
  const wet = (t) => water(land, t),
    all = [a, ...way.map((i) => S.at[i]), b],
    pts = [V(a.x, a.y)];
  for (let i = 0; i < all.length - 1;) {
    let j = i + 1;
    while (j + 1 < all.length && clear(land, all[i], all[j + 1], wet)) j++;
    if (dist(all[j], pts.at(-1)) > 0.01) pts.push(V(all[j].x, all[j].y));
    i = j;
  }
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
  return { pts, len };
}
const spot = (land, q) => (q.p ? quay_of(land, q)?.water : q);
function ends(land, a, b) {
  const S = land.sea && shape(land);
  if (!S) return null;
  const p = spot(land, a),
    q = spot(land, b);
  if (!p || !q) return null;
  const A = square(land, S, p),
    B = square(land, S, q);
  return A < 0 || B < 0 || cold(S, frozen(land))[B] ? null : { S, p, q, A, B };
}
// The way for a ship from a to b (points on the sea, or places with a coast): {pts, len}, null = there is none, undefined = still searching.
// For the rules only: one call looks at 600 squares at most. While it says undefined, ask again in the next step. A search that waits is in the save.
// A page or a preview asks sea_ways(land).path(), which changes nothing.
export function sea_path(land, a, b) {
  const e = ends(land, a, b);
  if (!e) return null;
  const jobs = land.sea.jobs,
    n = frozen(land);
  const now = (land.sea.asked = (land.sea.asked || 0) + 1);
  let k = jobs.findIndex((j) => j.a === e.A && j.b === e.B);
  if (k < 0) {
    if (jobs.length >= JOBS) {
      const old = jobs.findIndex((j) => now - (j.at || 0) > FORGOT);
      if (old < 0) return undefined;
      jobs.splice(old, 1);
    }
    k = jobs.push({ a: e.A, b: e.B, n: 0, rev: n }) - 1;
  }
  const j = jobs[k];
  j.at = now;
  if (j.rev !== n) {
    j.rev = n; // the ice has moved: from the beginning
    j.n = 0;
  }
  j.n++;
  // How long it takes follows from the search alone, not from who has asked before: else a loaded game would run another way.
  const s = search(land, e.S, e.A, e.B).run(j.n * SLICE);
  if (s.way === undefined || s.squares >= j.n * SLICE) return undefined;
  jobs.splice(k, 1);
  return s.way && points(land, e.S, s.way, e.p, e.q);
}

// The sea with the calls of Nav, for whoever wants an answer at once: the page, previews, somebody already on his way. null = no sea on this land.
export function sea_ways(land) {
  if (!land.sea || !shape(land)) return null;
  return (land._sea_ways ||= {
    w: land,
    walkable: (t) => water(land, t),
    speed_at: (p) => (water(land, land.tile(p)) ? 1 : 0),
    path(a, b) {
      const e = ends(land, a, b),
        way = e && search(land, e.S, e.A, e.B).run(Infinity).way;
      if (!way) return [];
      const { pts, len } = points(land, e.S, way, e.p, e.q);
      pts.cost = pts.len = len;
      return pts;
    },
    // nearest tile a ship can be on, or -1
    free_near(p, r = 24) {
      const c = land.centre_free(p, (t) => water(land, t), r);
      return c ? land.tile(c) : -1;
    },
  });
}

// ---------------------------------------------------------------- coasts: quays, harbours, beaches
const coastal = (q) => !!q.coast || q.plan === 'harbour';
// Where one gets on foot from a place without a ferry, and where that land meets the sea: [{t, p, w: the water beside it, d: tiles from the middle}], nearest first
function coast(land, q) {
  const S = shape(land),
    base = made(land),
    { N } = land,
    key = q.p.x + '/' + q.p.y;
  let o = S.coasts.get(key);
  if (o) return o;
  const far = Math.ceil(q.r + 46),
    D = 2 * far + 1,
    on = new Uint8Array(D * D),
    x0 = Math.floor(q.p.x + land.HALF) - far,
    y0 = Math.floor(q.p.y + land.HALF) - far,
    list = [];
  const go = (x, y) => {
    if (x < 0 || y < 0 || x >= D || y >= D || on[y * D + x]) return;
    const i = x + x0,
      j = y + y0,
      g = i < 0 || j < 0 || i >= N || j >= N ? G.ROCK : base[j * N + i];
    if ((!walks(g) && g !== G.WALL) || g === G.FERRY) return; // a wall has gates
    on[y * D + x] = 1;
    list.push(x, y);
  };
  // the middle may be the rock of a keep: from the nearest free ground
  for (let r = 0; r < 12 && !list.length; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) go(far + x, far + y);
  const edge = [];
  for (let i = 0; i < list.length; i += 2) {
    const x = list[i],
      y = list[i + 1],
      t = (y + y0) * N + x + x0;
    go(x + 1, y);
    go(x - 1, y);
    go(x, y + 1);
    go(x, y - 1);
    for (let k = 0; k < 8; k++) {
      const u = t + STEP[k][0] + STEP[k][1] * N,
        east = x + x0 + STEP[k][0];
      if (east < 0 || east >= N) continue; // the edge of the map: the next tile lies on its other side
      if ((k < 2 || k === 4 || k === 5) && base[u] === G.SEA && base[t] !== G.WALL) {
        const p = land.centre(t);
        edge.push({ t, p, w: land.centre(u), d: dist(p, q.p) });
        break;
      }
    }
  }
  edge.sort((a, b) => a.d - b.d || a.t - b.t);
  const on_it = (p) => {
    const x = Math.floor(p.x + land.HALF) - x0,
      y = Math.floor(p.y + land.HALF) - y0;
    return x >= 0 && y >= 0 && x < D && y < D && on[y * D + x] === 1;
  };
  S.coasts.set(key, (o = { edge, on: on_it }));
  return o;
}
// Where a quay of this place stands best: {p: on the shore, water: where a ship lies before it}. null = no coast.
export function quay_of(land, place) {
  const q = land.places.get(place?.id ?? place),
    S = q && land.sea && shape(land);
  if (!S || !coastal(q)) return null;
  const C = coast(land, q);
  if (C.quay === undefined) {
    C.quay = null;
    for (const e of C.edge) {
      if (e.d > q.r + 40) break;
      const s = square(land, S, e.w);
      if (s < 0) continue;
      C.quay = { p: e.p, water: S.at[s] };
      break;
    }
  }
  return C.quay && { p: V(C.quay.p.x, C.quay.p.y), water: V(C.quay.water.x, C.quay.water.y) };
}
// A place that ships can use: it lies at the sea and has a quay. {p: the quay, sea: where a ship lies before it, piece: id, ice: true while it is frozen in}, null = no harbour.
// Where a dock of yours may really stand: quay_of() says only where the sea is nearest, and in a grown castle that spot is taken or lies half in the water.
// All of the shore is tried, a little way inland as well. { p, angle } or null
export function dock_spot(c, pl, kind = 'quay') {
  const land = c.land,
    q = land.places.get(pl?.id),
    S = q && land.sea && shape(land);
  if (!S || !coastal(q)) return null;
  if (!docks.has(c)) docks.set(c, new Map());
  const had = docks.get(c),
    key = `${pl.id}|${land.rev}|${land.plan_rev}|${pl.owner}`;
  if (had.get(pl.id + kind)?.key !== key) had.set(pl.id + kind, { key, at: search_dock(c, pl, land, q, S, kind) });
  return had.get(pl.id + kind).at;
}
// the nearest place of yours that has room at the shore, for the one that has none
export const dock_near = (c, pl, kind = 'quay') =>
  c
    .mine()
    .filter((q) => q.id !== pl.id && q.kind !== 'site' && (kind === 'quay' || harbour_of(c, q)))
    .sort((a, b) => dist(a.p, pl.p) - dist(b.p, pl.p) || (a.id < b.id ? -1 : 1))
    .find((q) => dock_spot(c, q, kind));
const docks = new WeakMap(); // the last answer for each place, until something is built
function search_dock(c, pl, land, q, S, kind) {
  for (const back of kind === 'quay' ? [1, 2.5, 4] : [3, 5, 7])
    for (const e of coast(land, q).edge) {
      if (e.d > q.r + 40) break;
      const s = square(land, S, e.w);
      if (s < 0) continue;
      const angle = Math.atan2(S.at[s].x - e.p.x, S.at[s].y - e.p.y),
        p = { x: e.p.x - Math.sin(angle) * back, y: e.p.y - Math.cos(angle) * back };
      const r = c.preview({ do: 'build', place: pl.id, cmd: { do: 'house', kind, p, angle } });
      if (r.ok || /^Not enough/.test(r.why)) return { p, angle };
    }
  return null;
}
export function harbour_of(c, pl) {
  const land = c.land,
    q = pl && land.places.get(pl.id),
    S = q && land.sea && shape(land);
  if (!S || !coastal(q)) return null;
  // a town nobody has come near yet is only a plan: its quay counts too (towns.js). Planning takes 10 ms, so a castle does without
  const real = !land.earth || pl.town || pl.id === 'home',
    C = coast(land, q);
  for (const x of real ? land.at_place(pl.id) : pl.kind === 'castle' && pl.owner !== 'you' ? [] : town_of(c, pl).pieces) {
    if (x.sub !== 'quay' || x.dead) continue;
    const key = Math.round(x.p.x * 2) + '/' + Math.round(x.p.y * 2);
    let s = (C.berths ||= new Map()).get(key);
    if (s === undefined) {
      const near = C.edge.reduce((a, b) => (!a || dist(b.p, x.p) < dist(a.p, x.p) ? b : a), null);
      C.berths.set(key, (s = near && dist(near.p, x.p) < 14 ? square(land, S, near.w) : -1));
    }
    if (s >= 0) return { p: V(x.p.x, x.p.y), sea: V(S.at[s].x, S.at[s].y), piece: x.id, ice: cold(S, frozen(land))[s] === 1 };
  }
  // a castle at the sea that is not yours has a landing place for ships, also where the plan found no room for a quay
  const at = pl.kind === 'castle' && pl.owner !== 'you' && land.earth ? quay_of(land, q) : null,
    s = at ? square(land, S, at.water) : -1;
  return s < 0 ? null : { p: at.p, sea: at.water, piece: 0, ice: cold(S, frozen(land))[s] === 1 };
}
// The coasts of all places that lie at the sea, one a turn, while a game is opened (ready.js).
export function* coast_steps(land) {
  if (!land.sea || !shape(land)) return;
  for (const q of land.places.values())
    if (coastal(q)) {
      coast(land, q);
      yield;
    }
}
const WIND = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
// Beaches where men can land near a place, 2 to 4: [{id, p, face: the way inland, words, r, far: tiles from the edge of the place}], nearest first.
export function shores_of(land, place) {
  const q = land.places.get(place?.id ?? place),
    S = q && land.sea && shape(land);
  if (!S || !coastal(q)) return [];
  const C = coast(land, q);
  if (!C.shores) {
    const R = 5,
      { hmap, HALF, N } = land;
    // level ground behind the water, open sea before it
    const good = (e) => {
      let ux = 0,
        uy = 0,
        dry = 0,
        lo = Infinity,
        hi = -Infinity;
      for (let y = -R; y <= R; y++)
        for (let x = -R; x <= R; x++) {
          const p = V(e.p.x + x, e.p.y + y);
          if (!C.on(p)) continue;
          dry++;
          ux += x;
          uy += y;
          const h = hmap[Math.floor(p.y + HALF) * (N + 1) + Math.floor(p.x + HALF)];
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      if (dry < 45 || hi - lo > 3.5 || square(land, S, e.w) < 0) return null;
      return Math.atan2(ux, uy);
    };
    const can = C.edge.filter((e) => e.d >= q.r + 12 && e.d <= q.r + 45),
      pick = [];
    // the nearest first, then always the one farthest from those already chosen
    const left = can.map((e) => ({ e, away: Infinity }));
    while (pick.length < 4 && left.length) {
      let k = 0;
      if (pick.length) for (let i = 1; i < left.length; i++) if (left[i].away > left[k].away) k = i;
      const { e, away } = left[k];
      left.splice(k, 1);
      if (away < 14) break;
      const face = good(e);
      if (face === null) continue;
      pick.push({ e, face });
      for (const o of left) o.away = Math.min(o.away, dist(o.e.p, e.p));
    }
    pick.sort((a, b) => a.e.d - b.e.d || a.e.t - b.e.t);
    C.shores = pick.map(({ e, face }, i) => {
      const side = WIND[Math.round((Math.atan2(e.p.x - q.p.x, q.p.y - e.p.y) / (Math.PI * 2)) * 8 + 8) % 8],
        far = Math.round(e.d - q.r);
      return {
        id: 'b' + i,
        p: e.p,
        face,
        words: `In the ${side}, ${far < 20 ? 'close to their guns' : far < 32 ? 'a short march away' : 'far and quiet'}`,
        r: R,
        far,
      };
    });
  }
  return C.shores.map((s) => ({ ...s, p: V(s.p.x, s.p.y) }));
}

// ---------------------------------------------------------------- ferries
// [{id, a, b: places, p, q: the two landings, tiles, track: tiles of the path to the places, len}], the same for every game on this land
export function ferries_of(land) {
  const S = shape(land);
  if (!S) return [];
  if (!S.ferries) {
    // the big land brings its own, with roads to the landings (earth.js)
    S.ferries = land.ferries
      ? land.ferries.map((f) => ({ ...f, p: f.pts[0], q: f.pts.at(-1), track: [] }))
      : FERRIES.map(([a, b]) => ferry_line(land, land.places.get(a), land.places.get(b))).filter(Boolean);
    const rafts = new Set(S.ferries.flatMap((f) => f.tiles)); // a ferry goes on through the ice
    S.ice = S.ice.filter((t) => !rafts.has(t));
  }
  return S.ferries;
}
function ferry_line(land, A, B, far = 40) {
  if (!A || !B) return null;
  const base = made(land),
    wet = (t) => base[t] === G.SEA,
    // landings: a few in every direction are enough
    some = (q) => coast(land, q).edge.filter((e, i, l) => e.d < q.r + far && (i < 8 || i % Math.ceil(l.length / 40) === 0)),
    pairs = [];
  const P = some(A),
    Q = some(B);
  for (const p of P) for (const q of Q) pairs.push([p.d + q.d + 1.5 * dist(p.p, q.p), p, q]);
  pairs.sort((x, y) => x[0] - y[0] || x[1].t - y[1].t || x[2].t - y[2].t);
  const hit = pairs.find(([, p, q]) => clear(land, p.w, q.w, wet));
  if (!hit) return far < 46 ? ferry_line(land, A, B, 46) : null; // then from farther along the shore
  const [, p, q] = hit,
    tiles = new Set(),
    n = Math.ceil(dist(p.p, q.p) * 3),
    dx = (q.p.x - p.p.x) / n,
    dy = (q.p.y - p.p.y) / n,
    k = 0.6 / Math.hypot(dx, dy);
  // two tiles wide
  for (let i = 0; i <= n; i++)
    for (const s of [-1, 1]) {
      const t = land.tile(V(p.p.x + dx * i - dy * k * s, p.p.y + dy * i + dx * k * s));
      if (t >= 0 && wet(t)) tiles.add(t);
    }
  // from landing to landing without a step over a corner, for nobody walks over those
  const at = V(p.w.x, p.w.y),
    m = [Math.abs(q.w.x - p.w.x), Math.abs(q.w.y - p.w.y)],
    gone = [0, 0];
  tiles.add(land.tile(at));
  while (gone[0] < m[0] || gone[1] < m[1]) {
    const k = (gone[0] + 0.5) * m[1] < (gone[1] + 0.5) * m[0] ? 0 : 1;
    gone[k]++;
    if (k) at.y += Math.sign(q.w.y - p.w.y);
    else at.x += Math.sign(q.w.x - p.w.x);
    if (wet(land.tile(at))) tiles.add(land.tile(at));
  }
  const track = new Set();
  for (const [e, o] of [
    [p, A],
    [q, B],
  ]) {
    const m = Math.ceil(e.d * 2);
    for (let i = 0; i <= m; i++) {
      const c = V(e.p.x + ((o.p.x - e.p.x) * i) / m, e.p.y + ((o.p.y - e.p.y) * i) / m),
        t = land.tile(c);
      if (dist(c, o.p) < o.r) break;
      if (base[t] === G.GRASS) track.add(t);
    }
  }
  return { id: A.id + '-' + B.id, a: A.id, b: B.id, p: p.p, q: q.p, tiles: [...tiles], track: [...track], len: dist(p.p, q.p) };
}
// New ground, and the ways told of it: they take it up tile by tile.
function lay(land, layer, tiles, kind) {
  const out = land.lay(
    layer,
    [...tiles].flatMap((t) => [t, kind]),
  );
  if (out.length) land._nav?.patch?.(out); // without patch() the ways compare the whole land once: slower, the same end
  return out.length;
}
// A fleet of `by` lies before a ferry: only his people cross. by = '' opens it again.
export function shut_ferry(land, id, by = '') {
  const f = land.sea && ferries_of(land).find((x) => x.id === id),
    S = land.sea?.shut;
  if (!f || (S[id] || '') === by) return false;
  if (by) S[id] = by;
  else delete S[id];
  land._passages?.clear(); // who may cross has changed, even where the ground has not
  land.ground_rev++;
  lay(land, 'ferry', f.tiles, by ? G.SEA : G.FERRY);
  return true;
}
// The tiles of shut ferries that let this owner's people over, for Land.passage().
const own_ferries = (land, owner) => {
  const S = land.sea.shut,
    out = [];
  if (owner) for (const f of ferries_of(land)) if (S[f.id] === owner) out.push(...f.tiles);
  return out;
};

// ---------------------------------------------------------------- ice
// The next stretch freezes, from the north down. Gives the number of tiles.
export function freeze(c) {
  const S = c.land.sea && shape(c.land),
    from = c.sea?.ice;
  if (!S || from >= S.ice.length) return 0;
  c.sea.ice = Math.min(S.ice.length, from + CREEP);
  return ice_to(c.land, S.ice.slice(from, c.sea.ice), ICE);
}
// The last stretch thaws. Who stands on it loses three men in ten and is put ashore.
export function thaw(c) {
  const S = c.land.sea && shape(c.land),
    from = c.sea?.ice;
  if (!S || !from) return 0;
  c.sea.ice = Math.max(0, from - CREEP);
  const n = ice_to(c.land, S.ice.slice(c.sea.ice, from), -1);
  adrift(c, S);
  return n;
}
// Whoever stands where ice was. Who fights there breaks in when the fight is over.
function adrift(c, S) {
  const { land } = c,
    all = (S.iced ||= new Set(S.ice)),
    out = (a) => !a.sea && all.has(land.tile(a.p)) && land.ground[land.tile(a.p)] === G.SEA;
  for (const a of c.armies.values()) if (!a.fight && out(a)) break_in(c, a);
  for (const k of c.carts.values()) if (out(k)) ashore(c, k);
}
function ice_to(land, tiles, kind) {
  const n = lay(land, 'ice', tiles, kind);
  land.frozen = frozen(land) / shape(land).ice.length || 0;
  return n;
}
function ashore(c, a) {
  const land = c.land,
    p = land.centre_free(
      a.p,
      (t) => t >= 0 && walks(land.ground[t]) && land.ground[t] !== G.FERRY && made(land)[t] !== G.SEA && !land._nav?.blocked(t),
      70,
    );
  if (!p) return;
  a.p.x = p.x;
  a.p.y = p.y;
  if (a.q) {
    a.q.x = p.x;
    a.q.y = p.y;
  }
}
function break_in(c, a) {
  let n = 0;
  for (const k in a.units) {
    const lost = Math.round(a.units[k] * 0.3);
    a.units[k] -= lost;
    n += lost;
  }
  ashore(c, a);
  if (a.owner === 'you')
    c.tell(
      'ice',
      n ? `The ice broke under your army. ${n} ${n === 1 ? 'man is' : 'men are'} lost.` : 'The ice broke under your army. All of them got ashore.',
      a.p,
      'bad',
      2,
    );
}
// One of the jobs of world_step, every ten seconds: the ice comes on the second day of winter and goes on the first of spring.
export function ice_step(c) {
  const land = c.land,
    S = land.sea && shape(land);
  if (!S) return;
  const winter = c.season === 3,
    day = c.day % SEASON,
    out = land.centre(S.ice[S.ice.length - 1] ?? 0),
    know = () => sees(c, 'you', out);
  if (winter && day >= 1) {
    if (!c.sea.ice && S.ice.length && know()) c.tell('ice', 'The Frost Firth freezes. Men can walk over it, and ships are shut out.', out, '', 1);
    freeze(c);
  } else if (!winter && !thaw(c)) adrift(c, S);
  if (winter && day === SEASON - 1 && c.sea.said !== c.year) {
    c.sea.said = c.year;
    const on = [...c.armies.values()].find(
      (a) => a.owner === 'you' && !a.sea && made(land)[land.tile(a.p)] === G.SEA && land.ground[land.tile(a.p)] === ICE,
    );
    if (on) c.tell('ice', 'The ice breaks tomorrow. Bring your army ashore.', on.p, 'warn', 2);
    else if (know()) c.tell('ice', 'The ice on the Frost Firth breaks tomorrow.', out, '', 1);
  }
}
on_slot('ice_step', ice_step);

// ---------------------------------------------------------------- onto the land
export function lay_sea(c) {
  const land = c.land,
    S = shape(land);
  if (!S) return;
  land.sea = c.sea;
  land.water = (t) => water(land, t);
  land.sea_ways = () => sea_ways(land);
  land.shores = (pl) => shores_of(land, pl);
  land.quay = (pl) => quay_of(land, pl);
  land.shut_ferry = (id, by) => shut_ferry(land, id, by);
  land.own_ferries = (owner) => own_ferries(land, owner);
  for (const f of ferries_of(land)) {
    lay(land, 'ferry', f.track, G.DIRT);
    lay(land, 'ferry', f.tiles, c.sea.shut[f.id] ? G.SEA : G.FERRY);
  }
  land.ice = S.ice;
  ice_to(land, S.ice.slice(0, c.sea.ice), ICE);
}
save_key('sea', { fresh: () => ({ ice: 0, said: 0, shut: {}, jobs: [] }), lay: lay_sea });
