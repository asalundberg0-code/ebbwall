// The campaign's land: one hand-made layout. The seed only varies trees, small bumps and where huts stand.
// makeLand(seed) -> Land, which is a World with places, roads, zones, forests that thin and regrow, and windows for fights.
import { seal, clear_by } from './walls.js';
import { Defs } from './defs.js';
import { Piece, Money, V, dist, clamp, closest, lerp, unit } from './piece.js';
import { N as FIELD, World, G, makeRng, makeNoise, smooth, runs, unruns, mark, next_stamp } from './world.js';
import { Nav } from './nav.js';
import { SOLD, spent } from './upgrade.js';
import { build_castle, build_ruin, build_village, build_home, LORD_LOOK } from './castles.js';

import { SIZE, VALLEY, OUTER, NEW_LINKS, FIELDS, outside, forest, RULES } from './marches.js';
export { SIZE };
const EDGE = VALLEY / 2;
let atlas, lastWood;
export const SPOT = { x: .5, y: .5, i: 0, g: 0, s: .5 };      // the shape of every tree spot, its share a broken number from the start: else the machine makes all of them over when the first one grows, in one long step
const heapF = [], heapK = [];              // the heap of road_path()
// Spatial buckets contain stable indices, including those of trees that may grow back.
const cell = x => Math.floor(x / 16);
function buckets(list) {
  const map = new Map();
  list.forEach((p, i) => {
    const key = cell(p.x) * SIZE + cell(p.y);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  });
  return map;
}
function nearby(map, p, r) {
  const ids = [];
  for (let x = cell(p.x-r); x <= cell(p.x+r); x++) for (let y = cell(p.y-r); y <= cell(p.y+r); y++) {
    const b = map.get(x * SIZE + y);
    if (b) ids.push(...b);
  }
  return ids;
}
const H = SIZE / 2, PI = Math.PI, RES = Defs.RES, near2 = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;

// front = the way the gate looks; flat = level ground this far out; w = pull of its zone
const INNER = [
  { id: 'home', name: 'Home', kind: 'home', at: [-64, 46], r: 46, front: PI / 2, w: 34, owner: 'you', lord: '' },
  { id: 'fen', name: 'Fenwick Hold', kind: 'castle', at: [-58, -45], r: 24, front: 0, w: 18, owner: 'fen', lord: 'fen', style: 'fen' },
  { id: 'crag', name: 'High Crag', kind: 'castle', at: [60, -62], r: 24, front: -PI / 2, w: 18, owner: 'crag', lord: 'crag', style: 'crag' },
  { id: 'vale', name: 'Valemont', kind: 'castle', at: [42, 0], r: 26, front: -PI / 2, w: 18, owner: 'vale', lord: 'vale', style: 'vale' },
  { id: 'ember', name: 'Emberhall', kind: 'castle', at: [60, 60], r: 24, front: -PI / 2, w: 18, owner: 'ember', lord: 'ember', style: 'ember' },
  { id: 'alderwick', name: 'Alderwick', kind: 'village', at: [-26, 12], r: 13, w: 0 },
  { id: 'sedge', name: 'Sedge End', kind: 'village', at: [-28, -88], r: 13, w: 0 },
  { id: 'harrowby', name: 'Harrowby', kind: 'village', at: [-98, -6], r: 13, w: 0 },
  { id: 'northmere', name: 'Northmere', kind: 'village', at: [20, -94], r: 13, w: 0 },
  { id: 'stonecot', name: 'Stonecot', kind: 'village', at: [18, -40], r: 13, w: 0 },
  { id: 'fairbourne', name: 'Fairbourne', kind: 'village', at: [92, -22], r: 13, w: 0 },
  { id: 'redfield', name: 'Redfield', kind: 'village', at: [92, 28], r: 13, w: 0 },
  { id: 'southwold', name: 'Southwold', kind: 'village', at: [20, 88], r: 13, w: 0 },
  { id: 'ruin', name: 'The Old Fort', kind: 'ruin', at: [20, 38], r: 15, front: PI / 2, w: 4 },
  { id: 'forest', name: 'The Great Forest', kind: 'site', at: [-98, -94], r: 24, good: 'wood' },
  { id: 'hills', name: 'The Stone Hills', kind: 'site', at: [88, -47], r: 20, good: 'stone' },
  { id: 'iron', name: 'The Red Pits', kind: 'site', at: [26, -68], r: 8, good: 'iron' },
  { id: 'farmland', name: 'The Long Acres', kind: 'site', at: [80, 6], r: 15, good: 'food' },
];
export const PLACES = [...INNER, ...OUTER];
const LINKS = [['home', 'alderwick'], ['home', 'harrowby'], ['home', 'fen'], ['harrowby', 'fen'], ['home', 'southwold'], ['alderwick', 'ruin'], ['alderwick', 'fen'], ['alderwick', 'stonecot'],
  ['ruin', 'vale'], ['ruin', 'southwold'], ['stonecot', 'vale'], ['stonecot', 'northmere'], ['fen', 'sedge'], ['sedge', 'northmere'], ['northmere', 'crag'], ['stonecot', 'crag'],
  ['vale', 'fairbourne'], ['vale', 'redfield'], ['fairbourne', 'crag'], ['fairbourne', 'redfield'], ['redfield', 'ember'], ['southwold', 'ember'], ['ruin', 'ember'],
  ['fen', 'forest'], ['fairbourne', 'hills'], ['northmere', 'iron'], ['farmland', 'redfield']];
const BRIDGES = [-84, 8, 78];
const ROCKS = [[-108, 26, 6], [-30, 74, 4], [-66, 108, 6], [-106, -46, 6], [104, -58, 13], [70, -22, 4], [34, -72, 5], [104, 84, 7], [52, 28, 4], [112, 10, 4], [-34, -108, 4], [40, 108, 5], [84, -104, 6]];
const ORE = [[26, -68, 5], [100, 76, 3], [-108, 90, 2.2], [40, 48, 2.5], [92, -78, 3]];
const RICH = [...FIELDS, [80, 6, 17, 0.5], [-90, 66, 15, 0.25], [92, 28, 12, 0.2], [-30, 22, 10, 0.2]];
const GROVES = [[-98, -94, 30, 1], [-108, 60, 13, 0.8], [-44, 96, 13, 0.8], [-108, 108, 16, 0.9], [-96, -30, 12, 0.6], [-20, -34, 10, 0.6], [100, -100, 22, 0.8], [44, -96, 9, 0.7], [66, 30, 11, 0.6], [70, 104, 16, 0.8], [4, 62, 10, 0.6], [106, 54, 13, 0.7], [-96, 40, 10, 0.7], [32, -22, 7, 0.6], [104, -4, 9, 0.5]];
const LEAN = 1.4;                            // how much a search over open ground hurries, see Nav.path()
const river_x = y => -4 + 9 * Math.sin(y * 0.035 + 0.6) + 3 * Math.sin(y * 0.09 + 2);

export class Land extends World {
  layout = 'land';
  places = new Map();                     // id -> {id, name, kind, p, r, owner, lord, at (where its road starts), front, keep (piece id), look, sieges, locked, bag}
  roads = [];                             // [{a, b, pts, len}]; a road with a === b leads from that castle's door to its `at`
  bridges = [];                           // [{p, angle, len}]
  fields = RICH;
  mainRiver = river_x;
  ore = [];                               // [{x, y}] middle of every ore tile
  spots = [];                             // every place a tree can stand: {x, y, i, g (0..100 grown), s (g / 100)}; `trees` = those standing now
  _zone = null; _zone_ids = [];
  _here = null; _edits = []; _undone = []; _nav = null; _nav_at = '';

  constructor(seed = 1) {
    super(seed, true, SIZE);
    this.garrison = { archer: 0, spear: 0, swords: 0, mason: 0 };
    this._shape();
  }

  // ---------------------------------------------------------------- the lie of the land
  _shape() {
    const N = SIZE, M = N + 1, seed = this.seed, hill = makeNoise(36, 0.03), fine = makeNoise(108, 0.09), rnd = makeRng(seed * 7919 + 13);
    for (const q of PLACES) {
      const p = V(...q.at);
      this.places.set(q.id, { id: q.id, name: q.name, kind: q.kind, p, r: q.r, owner: q.owner || '', lord: q.lord || '', style: q.style || '', good: q.good || '', front: q.front || 0, at: p, keep: 0, level: 0,
        look: { ...Defs.LOOK_DEFAULT, ...(LORD_LOOK[q.id] || {}) }, sieges: 0, locked: false, bag: null });
    }
    const all = PLACES.map(q => ({ ...q, x: q.at[0], y: q.at[1] })), river = Float32Array.from({ length: M }, (_, j) => river_x(j - H));
    // Only trees and buildings vary by seed. Never share mutable ground or place records.
    if (!atlas) {
      this._terrain(all, hill, fine, river);
      this._lanes = buckets(this._net);
      atlas = { base: this.base, hmap: this.hmap, ore: this.ore, roads: this.roads, bridges: this.bridges, bridge: this.bridge,
        _laid: this._laid, _zone: this._zone, _zone_ids: this._zone_ids, _net: this._net, _lanes: this._lanes, lanes: [...this.places.values()].map(q => q.at) };
    } else {
      const { lanes, ...fixed } = atlas;
      Object.assign(this, fixed);
      this.ground = this.base.slice(); this.fresh = new Uint8Array(this.T);
      let i = 0;
      for (const q of this.places.values()) { q.at = { ...lanes[i++] }; q.zone = this.zone(this.tile(q.p)); }
    }
    if (lastWood?.seed === seed) {
      this.coreTrees = lastWood.coreTrees;
      this.spots = lastWood.points.map((p, i) => ({ x: p.x, y: p.y, i, g: 100, s: 1 }));
      this.trees = this.spots.slice();
    } else {
      this._woods(all.slice(0, INNER.length), rnd);
      const tiles = new Map();
      for (const q of this.spots) {
        const t = this.tile(q);
        if (!tiles.has(t)) tiles.set(t, []);
        tiles.get(t).push(q.i);
      }
      lastWood = { seed, coreTrees: this.coreTrees, points: this.spots.map(q => V(q.x, q.y)), bins: buckets(this.spots), tiles };
    }
    this._clear_lanes();
    this._groves = lastWood.bins;
    this._treeTiles = lastWood.tiles;
  }

  _terrain(all, hill, fine, river) {
    const N = this.N, M = N + 1, inner = all.slice(0, INNER.length);
    // heights
    // (what is done for every tile stands in small functions of its own: the machine makes those quick at once, and one great loop only late)
    this.hmap = new Float32Array(M * M);
    const rise = (i, j) => {
      const x = i - H, y = j - H, dr = Math.abs(x - river[j]), edge = Math.max(Math.abs(x), Math.abs(y));
      let v = 1.6 + 2.6 * hill(x, y) + 0.5 * fine(x, y) + 4 * smooth(98, 122, edge), up = 0;
      for (const q of inner) {
        if (q.kind === 'site') continue;
        if (Math.abs(x - q.x) > q.r + 26 || Math.abs(y - q.y) > q.r + 26) continue;
        const d = Math.hypot(x - q.x, y - q.y);
        if (d > q.r + 26) continue;
        v *= smooth(q.r, q.r + 24, d);
        if (q.id === 'crag') up = 4.5 * (1 - smooth(q.r + 2, q.r + 24, d));
        if (q.id === 'ember') up = 1.8 * (1 - smooth(q.r, q.r + 18, d));
      }
      for (let k = 0; k < ROCKS.length; k++) { const o = ROCKS[k], rx = o[0], ry = o[1], r = o[2]; if (Math.abs(x - rx) >= r + 9 || Math.abs(y - ry) >= r + 9) continue; const d = Math.hypot(x - rx, y - ry); if (d < r + 9) v += 0.22 * r * (1 - smooth(r * 0.4, r + 9, d)); }
      v = (v + up) * smooth(3, 16, dr) - 1.3 * (1 - smooth(1.4, 3.8, dr));
      this.hmap[j * M + i] = v;
    };
    for (let j = H - EDGE; j <= H + EDGE; j++) for (let i = H - EDGE; i <= H + EDGE; i++) rise(i, j);
    // ground
    const g = this.ground = new Uint8Array(N * N);
    this.fresh = new Uint8Array(N * N);
    const soil = (i, j) => {
      const x = i - H + 0.5, y = j - H + 0.5, c = V(x, y), dr = Math.abs(x - (river[j] + river[j + 1]) / 2), t = j * N + i;
      if (dr < 2.6) { g[t] = BRIDGES.some(b => Math.abs(y - b) < 1.6) ? G.BRIDGE : G.RIVER; return; }
      const by = (q, r) => Math.abs(x - q[0]) <= r && Math.abs(y - q[1]) <= r, rocky = dr > 5 && ROCKS.some(q => by(q, q[2] * 1.25)), iron = ORE.some(q => by(q, q[2] * 1.2)), fen = Math.hypot(x + 58, y + 45), wet = fen > 25 && fen < 48;
      if (!rocky && !iron && !wet) return;
      const clear = inner.some(q => q.kind !== 'site' && near2(c, q, q.kind === 'home' ? 30 : q.r + 2)), rough = rocky || iron ? fine(x * 2, y * 2) : 0;
      if (!clear && rocky && ROCKS.some(([a, b, r]) => near2(c, V(a, b), r * (0.75 + 0.5 * rough)))) { g[t] = G.ROCK; return; }
      if (iron && ORE.some(([a, b, r]) => near2(c, V(a, b), r * (0.9 + 0.3 * rough)))) this.ore.push(c);
      if (wet && !clear && fine(x * 0.8 + 50, y * 0.8) + 0.25 * (1 - smooth(25, 48, fen)) > 0.16) g[t] = G.MARSH;
    };
    for (let j = H - EDGE; j < H + EDGE; j++) for (let i = H - EDGE; i < H + EDGE; i++) soil(i, j);
    for (const b of BRIDGES) this.bridges.push({ p: V(river_x(b), b), angle: PI / 2, len: 6 });
    this.bridge = this.bridges[1].p;
    outside(this, river, fine);
    this._make_roads(fine);
    for (const q of this.places.values()) if (q.kind === 'home' || q.kind === 'castle' || q.kind === 'ruin')
      for (let y = -6; y < 6; y++) for (let x = -6; x < 6; x++) { const t = this.tile(V(q.p.x + x + 0.5, q.p.y + y + 0.5)); if (Math.hypot(x + 0.5, y + 0.5) < 6.6 && g[t] === G.GRASS) g[t] = G.DIRT; }
    this.base = g.slice();
    // whose land: the nearest place, big ones pulling harder, the river counting as a border
    const lords = all.filter(q => q.kind !== 'site');
    this._zone_ids = lords.map(q => q.id);
    this._zone = new Uint8Array(N * N);
    const core = inner.filter(q => q.kind !== 'site').length;
    const side = lords.map(q => Math.sign(q.x - river_x(q.y)));
    // squares of 4 x 4 tiles (EDGE lies between two of them); only the lords that can win somewhere in a square are asked there
    const near = new Float64Array(lords.length), ask = [];
    const share = (a, b) => {
      const cx = a - H + 2, cy = b - H + 2, limit = Math.max(Math.abs(cx), Math.abs(cy)) < EDGE ? core : lords.length;
      let far = Infinity;
      for (let k = 0; k < limit; k++) { const q = lords[k], dx = cx - q.x, dy = cy - q.y, d = near[k] = Math.sqrt(dx * dx + dy * dy) - q.w; if (d + 28 < far) far = d + 28; }      // 3 to a corner, 25 for the river
      ask.length = 0; for (let k = 0; k < limit; k++) if (near[k] - 3 <= far) ask.push(k);
      for (let j = b; j < b + 4; j++) for (let i = a; i < a + 4; i++) {
      const x = i - H + 0.5, y = j - H + 0.5, s = Math.sign(x - river[j]);
      let best = 0, bd = Infinity;
      for (const k of ask) {
        const q = lords[k], dx = x - q.x, dy = y - q.y, bias = (side[k] === s ? 0 : 25) - q.w;
        if (Math.abs(dx) + bias >= bd || Math.abs(dy) + bias >= bd) continue;
        const d = Math.sqrt(dx * dx + dy * dy) + bias;
        if (d < bd) { bd = d; best = k; }
      }
      this._zone[j * N + i] = best;
      }
    };
    for (let b = 0; b < N; b += 4) for (let a = 0; a < N; a += 4) share(a, b);
    for (const q of this.places.values()) q.zone = this.zone(this.tile(q.p));
  }
  // Trees of the old land where a new road comes in: gone, but they keep their number, for old saves count them.
  _clear_lanes() {
    for (let i = 0; i < this.coreTrees; i++) { const q = this.spots[i]; if (this._laid.has(this.tile(q))) q.g = q.s = 0; }
    this.trees = this.spots.filter(q => q.g >= 25);
  }
  // Where something was built, a new road leaves its ground alone.
  _spare() { for (const q of this.pieces.values()) for (const t of q.tiles()) if (this._laid.has(t)) this.ground[t] = G.GRASS; }
  _woods(all, rnd) {
    const seed = this.seed, H = EDGE, g = this.base;
    const taken = new Set(), wood = makeNoise(seed * 31 + 991, 0.05);
    const seed_one = () => {
      const p = V((rnd() * 2 - 1) * (H - 1), (rnd() * 2 - 1) * (H - 1)), luck = rnd(), edge = Math.max(Math.abs(p.x), Math.abs(p.y));
      // what costs nothing comes first; none of it draws a number
      const t = this.tile(p), cell = Math.floor(p.x / 1.5) * 1000 + Math.floor(p.y / 1.5);
      if (g[t] !== G.GRASS && !this._laid.has(t) || taken.has(cell)) return;
      let grove = 0;
      for (let n = 0; n < GROVES.length; n++) { const o = GROVES[n], x = o[0], y = o[1], r = o[2], k = o[3]; if (Math.abs(p.x - x) >= r || Math.abs(p.y - y) >= r) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < r) grove = Math.max(grove, k * (1 - smooth(r * 0.6, r, d))); }
      const rim = 0.35 * smooth(104, 122, edge);
      if (luck > grove && luck > 0.05 + 0.25 + rim) return;
      let want = 0.05 + 0.25 * smooth(0.05, 0.4, wood(p.x, p.y)) + rim;
      for (const q of all) if (q.kind !== 'site' && near2(p, q, q.r + 8)) { const d = Math.hypot(p.x - q.x, p.y - q.y); want *= q.kind === 'home' ? 0.12 + 0.88 * smooth(30, 46, d) : smooth(q.r * 0.8, q.r + 8, d); }
      if (luck > Math.max(want, grove)) return;
      taken.add(cell);
      this.spots.push({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, i: this.spots.length, g: 100, s: 1 });
    };
    for (let n = 0; n < 60000; n++) seed_one();
    this.coreTrees = this.spots.length;
    forest(this, taken);
    this.trees = this.spots.slice();
  }

  _make_roads(fine) {
    const N = this.N, g = this.ground, nav = new Nav(this, true, true), extra = new Float32Array(N * N), M = N + 1;
    const castles = [...this.places.values()].filter(q => q.keep !== null && (q.kind === 'home' || q.kind === 'castle' || q.kind === 'ruin'));
    const ok = p => [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]].every(([x, y]) => { const t = this.tile(V(p.x + x, p.y + y)); return t >= 0 && g[t] !== G.RIVER && g[t] !== G.ROCK; });
    let outer = false;
    const laid = this._laid = new Set();      // grass of the old land that became a road when the new land came
    const lay = pts => { for (const p of pts) for (const [x, y] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { const t = this.tile(V(p.x + x, p.y + y)); if (t >= 0 && g[t] !== G.RIVER && g[t] !== G.BRIDGE && g[t] !== G.ROCK && (!outer || g[t] !== G.MARSH)) { if (outer && g[t] === G.GRASS) { const c = this.centre(t); if (Math.max(Math.abs(c.x), Math.abs(c.y)) < EDGE) laid.add(t); } g[t] = G.ROAD; extra[t] = 0; } } };
    const add = (a, b, pts) => { let len = 0; for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]); this.roads.push({ a, b, pts, len }); lay(pts); };
    const h = this.hmap, steep = t => {
      const i = t % N, j = Math.floor(t / N), x = i - H + 0.5, y = j - H + 0.5, o = j * M + i;
      nav._solid[t] = g[t] === G.ROCK || g[t] === G.RIVER ? 1 : 0;
      extra[t] = 0.9 + (Math.abs(x) < EDGE && Math.abs(y) < EDGE ? 0.5 * fine(x + 40, y) : 0) + 5 * Math.max(Math.abs(h[o] - h[o + M + 1]), Math.abs(h[o + 1] - h[o + M]));
    };
    for (let t = 0; t < N * N; t++) steep(t);
    for (const q of castles) {
      const r = q.kind === 'home' ? 19 : q.kind === 'ruin' ? 13 : 28;
      for (let y = -r - 1; y <= r; y++) for (let x = -r - 1; x <= r; x++) { const t = this.tile(V(q.p.x + x, q.p.y + y)); if (t >= 0 && near2(this.centre(t), q.p, r)) extra[t] += 30; }
    }
    // from each castle's door straight out
    for (const q of castles) {
      const f = V(Math.sin(q.front), Math.cos(q.front)), out = q.kind === 'ruin' ? 14 : q.kind === 'home' ? 20 : 30, pts = [];
      for (let k = 5; k <= out; k++) pts.push(V(Math.round((q.p.x + f.x * k) * 100) / 100, Math.round((q.p.y + f.y * k) * 100) / 100));
      q.at = pts.at(-1);
      add(q.id, q.id, pts);
    }
    // Keep the historical search boundary until all the original roads are in place.
    for (let k = -EDGE; k < EDGE; k++) for (const p of [V(k,-EDGE-1), V(k,EDGE), V(-EDGE-1,k), V(EDGE,k)]) nav._solid[this.tile(p)] = 1;
    for (const links of [LINKS, NEW_LINKS]) for (const [a, b] of links) {
      if (!outer && links === NEW_LINKS) {
        outer = true;
        for (let t = 0; t < g.length; t++) { nav._solid[t] = g[t] === G.ROCK || g[t] === G.RIVER ? 1 : 0; extra[t] *= 0.5; }       // straighter roads, for the way is long
        // new roads join the old ones outside the old villages, where huts stand
        for (const { id } of INNER) { const q = this.places.get(id); if (q.kind === 'village') for (let y = -q.r - 7; y <= q.r + 7; y++) for (let x = -q.r - 7; x <= q.r + 7; x++) { const t = this.tile(V(q.p.x + x, q.p.y + y)); if (t >= 0 && g[t] === G.GRASS && Math.hypot(x, y) < q.r + 7) extra[t] += 400; } }
      }
      const A = this.places.get(a), B = this.places.get(b);
      const way = nav.path(A.at, B.at, false, extra, [], outer ? 2.2 : 1), raw = [A.at];
      if (!way.length) throw new Error(`no road from ${a} to ${b}`);
      way.unshift(A.at);
      for (let i = 1; i < way.length; i++) { const l = dist(way[i - 1], way[i]), n = Math.max(1, Math.round(l)); for (let k = 1; k <= n; k++) raw.push(lerp(way[i - 1], way[i], k / n)); }
      let pts = raw;
      for (let turn = 0; turn < 6; turn++) pts = pts.map((p, i) => {
        if (i === 0 || i === pts.length - 1) return p;
        const s = V((pts[i - 1].x + p.x * 2 + pts[i + 1].x) / 4, (pts[i - 1].y + p.y * 2 + pts[i + 1].y) / 4);
        return ok(s) ? s : p;
      });
      add(a, b, pts.map(p => V(Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100)));
    }
    // the same roads as a net of points, joined wherever they touch
    const net = this._net = [], at = new Map();
    const node = p => { const t = this.tile(p); if (!at.has(t)) { at.set(t, net.length); net.push({ x: p.x, y: p.y, t, to: [] }); } return at.get(t); };
    const join = (a, b) => { if (a === b || net[a].to.some(l => l[0] === b)) return; const l = dist(net[a], net[b]); net[a].to.push([b, l]); net[b].to.push([a, l]); };
    for (const r of this.roads) for (let i = 1; i < r.pts.length; i++) join(node(r.pts[i - 1]), node(r.pts[i]));
    for (let k = 0; k < net.length; k++) for (const o of [1, N - 1, N, N + 1]) { const b = at.get(net[k].t + o); if (b !== undefined && g[net[k].t] !== G.BRIDGE) join(k, b); }
  }

  // ---------------------------------------------------------------- asking
  zone(t) { return t >= 0 && t < this.T ? this._zone_ids[this._zone[t]] : ''; }
  get T() { return this.N * this.N; }
  place_at(p) { return this.places.get(this.zone(this.tile(p))); }
  keep(place) { return this.pieces.get(place ? this.places.get(place)?.keep : (this._here || this.places.get('home')).keep); }
  // where one steps out of a place's keep or hall
  door(place) {
    const pl = place ? this.places.get(place) : this._here || this.places.get('home'), k = this.pieces.get(pl.keep);
    if (!k) return pl.p;
    const f = k.f(), r = k.d / 2 + 0.8;
    return V(k.p.x + f.x * r, k.p.y + f.y * r);
  }
  look_of(q) { return { ...(this.places.get(q.place)?.look || this.look), ...q.look }; }
  of_place(id) { const out = []; for (const q of this.pieces.values()) if (q.place === id) out.push(q); return out; }
  _heart() { return (this._here || this.places.get('home')).p; }
  _new() { const q = super._new(); q.place = (this._here || this.places.get('home')).id; return q; }
  _mine() { return this.of_place((this._here || this.places.get('home')).id); }
  _ours(t) { return this.zone(t) === (this._here || this.places.get('home')).id; }

  // How good this spot is for a trade: 0 = no use, 1 = good, more on rich ground.
  trees_near(p, r) {
    return nearby(this._groves, p, r).map(i => this.spots[i]).filter(q => q.g >= 25);
  }
  yield_at(kind, p) {
    const count = (list, r) => { let n = 0; for (const q of list) if (near2(q, p, r)) n++; return n; };
    if (kind === 'woodcutter') return Math.min(1.25, count(this.trees_near(p, 11), 11) / 30);
    if (kind === 'mine') return Math.min(1.25, count(this.ore, 5) / 16);
    if (kind === 'quarry') {
      let n = 0;
      for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (x * x + y * y <= 64) { const t = this.tile(V(p.x + x, p.y + y)); if (t >= 0 && this.ground[t] === G.ROCK) n++; }
      return Math.min(1.25, n / 24);
    }
    if (kind === 'hunter') return Math.min(1.1, count(this.trees_near(p, 13), 13) / 40);
    if (kind === 'fisher') {          // river counts in full, a pond dug with the moat tool a little less
      let n = 0;
      for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 49) { const t = this.tile(V(p.x + x, p.y + y)), g = t >= 0 ? this.ground[t] : 0; if (g === G.RIVER) n++; else if (g === G.MOAT) n += 0.7; }
      return Math.min(1.2, n / 18);
    }
    if (kind === 'farm' || kind === 'pasture' || kind === 'orchard' || kind === 'hopfield') { let v = 1; for (const [x, y, r, k] of RICH) v += k * (1 - smooth(r * 0.7, r + 4, Math.hypot(p.x - x, p.y - y))); return v; }
    return 1;
  }

  // Houses grow: another level, looks and health with it.
  set_level(id, level) {
    const old = this.pieces.get(id), q = old.copy();
    q.level = level; q.fit();
    this._swap([old], [q]); this._touch(false);
    return q;
  }

  // ---------------------------------------------------------------- forests
  // Others may take trees out of `trees` and put {x, y} back in: this brings the spots in line with that.
  _settle() {
    const m = next_stamp();
    for (const q of this.trees) {
      if (q.i === undefined) { const by = this._by ||= new Map(this.spots.map(o => [o.x + ',' + o.y, o.i])); const i = by.get(q.x + ',' + q.y); if (i === undefined) continue; q.i = i; q.g = 100; q.s = 1; this.spots[i] = q; }
      mark[q.i] = m;
    }
    for (const q of this.spots) if (q.g >= 25 && mark[q.i] !== m) { q.g = 0; q.s = 0; }
  }
  // Fells the nearest grown tree within r. The stump, or null when there is none.
  fell(p, r = 11) {
    let best = null, bd = r * r;
    for (const q of this.trees_near(p, r)) { if (q.g < 70) continue; const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d <= bd) { bd = d; best = q; } }
    if (best) { this._cut_down([best]); }
    return best;
  }
  _cut_down(list) {
    if (!list.length) return;
    if (list.length === 1) {
      const q = list[0], i = this.trees.indexOf(q);
      if (i >= 0) this.trees.splice(i, 1);
      q.g = q.s = 0; this.tree_rev++;
      return;
    }
    const off = new Set(list);
    for (const q of list) { q.g = 0; q.s = 0; }
    this.trees = this.trees.filter(q => !off.has(q));
    this.tree_rev++;
  }
  // Call once a day: a felled tree is a sapling after 6 days and grown after 24 (two years).
  regrow(days = 1) {
    this._settle();
    if (!this.spots.some(q => q.g < 100)) return;
    const m = next_stamp();
    let any = false;
    for (const q of this.pieces.values()) for (const t of q.tiles()) mark[t] = m;
    for (const q of this.spots) {
      if (q.g >= 100) continue;
      const t = this.tile(q);
      if (mark[t] === m || this.ground[t] !== G.GRASS) continue;
      q.g = Math.min(100, q.g + Math.max(1, Math.round(days * 100 / 24))); q.s = q.g / 100; any = true;
    }
    if (!any) return;
    const m2 = next_stamp(), fresh = [];
    for (const q of this.trees) mark[q.i] = m2;
    for (const q of this.spots) if (q.g >= 25 && mark[q.i] !== m2) fresh.push(q);
    this.trees = this.trees.concat(fresh); this.tree_rev++;
  }

  // ---------------------------------------------------------------- building. Every order names its place: {do:'wall', place:'home', a, b, ...}
  _within(place, f) {
    const bag = this.bag, sieges = this.sieges, here = this._here;
    this._here = place; this._keep = place.keep; this.sieges = place.sieges;
    if (place.bag) this.bag = place.bag;
    try { return f(); } finally { this.bag = bag; this.sieges = sieges; this._here = here; this._keep = this.places.get('home').keep; }
  }
  preview(cmd) {
    const place = this.places.get(cmd.place || 'home');
    if (!place) return this._no('No such place.');
    if (cmd.owner !== undefined && cmd.owner !== place.owner) return this._no(`${place.name} is not yours.`);
    if (place.locked && !cmd.force) return this._no('Not while the enemy is at the walls.');
    if (cmd.do === 'hire') return this._no('Soldiers are raised in the town.');
    for (const id of cmd.ids || (cmd.id ? [cmd.id] : [])) if (this.pieces.has(id) && this.pieces.get(id).place !== place.id) return this._no(`That does not belong to ${place.name}.`);
    const free = this.free;
    if (cmd.free) this.free = true;
    try {
      return this._within(place, () => {
        const r = super.preview(cmd);
        if (r.ok && cmd.do !== 'mend' && r.gone.some(id => this.pieces.get(id)?.job)) return this._no('Stop the work here first.');
        if (r.ok && cmd.do === 'sell' && r.gone.some(id => { const q = this.pieces.get(id); return !q.dead && spent(q); })) r.why = SOLD;
        for (const q of r.pieces) {
          if (r.ok && q.id === 0) for (const t of q.tiles()) if (!this._ours(place, t)) { r.ok = false; r.why = this._not_ours(t, place); break; }
        }
        if (r.ok && r.ground) for (const t of r.tiles) if (!this._ours(place, t)) { r.ok = false; r.why = this._not_ours(t, place); break; }
        if (r.ok && cmd.do === 'house') { const why = this._needs(cmd.kind, r.pieces[0].p); if (why) { r.ok = false; r.why = why; } }
        return r;
      });
    } finally { this.free = free; }
  }
  // A camp has a circle of its own, whoever the land around it belongs to. A village of yours has room only so far out.
  _ours(place, t) {
    if (place.kind === 'site') return t >= 0 && near2(this.centre(t), place.p, Defs.REALM.site.reach);
    if (place.kind === 'village' && place.owner === 'you') return t >= 0 && (near2(this.centre(t), place.p, 20) || this.zone(t) === place.id && near2(this.centre(t), place.p, Defs.REALM.village.reach));
    return this.zone(t) === place.id;
  }
  _not_ours(t, place) {
    if (place && (place.kind === 'site' || place.kind === 'village' && this.zone(t) === place.id)) return `Too far from ${place.name}: up to ${Defs.REALM[place.kind].reach} tiles from its middle.`;
    return `This is the land of ${this.places.get(this.zone(t)).name}.`;
  }
  // The first barracks of a camp is its heart: whoever breaks in there holds the camp.
  // Walls round a village or a camp count for nothing while one can walk in beside them.
  wide_open(id) { const pl = this.places.get(id), k = pl && (pl.kind === 'village' || pl.kind === 'site') && this.keep(id); if (!k) return false; const nav = this.ways(), on = nav.reach(this.bridge), d = nav.free_near(this.door(id)); return d < 0 || !!on[d]; }
  _heart_of(place) { if (place.kind === 'site' && !this.pieces.has(place.keep)) { place.keep = 0; for (const q of this.pieces.values()) if (q.place === place.id && q.sub === 'barracks' && (!place.keep || q.id < place.keep)) place.keep = q.id; } }
  _needs(kind, p) {
    if (kind === 'quarry' && !this.yield_at(kind, p)) return 'A quarry needs bare rock near by.';
    if (kind === 'mine' && !this.yield_at(kind, p)) return 'A mine must stand at iron ore.';
    if (kind === 'woodcutter' && this.yield_at(kind, p) < 0.1) return 'There are no trees near enough.';
    if (kind === 'hunter' && this.yield_at(kind, p) < 0.2) return 'Hunters need a wood near by.';
    if (kind === 'harbour') { let n = 0; for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) if (x * x + y * y <= 196) { const t = this.tile(V(p.x + x, p.y + y)); if (t >= 0 && (this.ground[t] === G.RIVER || this.ground[t] === G.MOAT)) n++; } if (n < 24) return 'A harbour needs open water within 14 tiles: the river, or a pond you dig with Moat, under Ground.'; }
    if (kind === 'fisher' && this.yield_at(kind, p) < 0.25) return 'It needs water within 7 tiles: the river, or a pond you dig with Moat, under Ground.';
    return '';
  }
  _plan_look(cmd) {
    const r = super._plan_look(cmd);
    if (r.ok) r.look = { ...this._here.look, ...cmd.set };
    return r;
  }
  _plan_keep(cmd) { return this.keep() ? super._plan_keep(cmd) : this._no('There is no keep here.'); }
  _door_ok(add, gone, ground) { const k = this.keep(); return !k || k.kind !== 'keep' || k.dead || super._door_ok(add, gone, ground); }
  _plan_sell(cmd) {
    if (this._ids(cmd).includes(this._here.keep)) return this._no('The heart of a place is not for sale.');
    return super._plan_sell(cmd);
  }
  soldiers() { return 0; }
  mend_cost(q) {
    if (q.kind !== 'keep' || q.stage > 1) return super.mend_cost(q);
    const m = 1 - q.share();                     // a small keep was never paid for, but its stones are not free
    return { stone: Math.ceil(120 * m), wood: Math.ceil(60 * m), gold: Math.ceil(30 * m) };
  }

  do(cmd) {
    const r = this.preview(cmd);
    if (!r.ok) return r;
    const place = this.places.get(cmd.place || 'home'), bag = place.bag || this.bag, pays = !this.free && !cmd.free;
    const e = { place: place.id, gone: r.gone.map(id => this.pieces.get(id)), add: r.pieces.slice(), cost: pays ? r.cost : null, tiles: [], look: null, keep: 0, stroke: cmd.stroke || 0, trees: [] };
    for (const q of r.pieces) if (!q.id) { q.id = this._next++; q.place = place.id; q.lot = (q.id * 7919) % 97; }
    if (pays) for (const k of RES) bag[k] -= r.cost[k];
    if (r.look) { e.look = [place.look, r.look]; place.look = r.look; }
    if (r.ground) {
      for (const t of r.tiles) e.tiles.push([t, this.ground[t], r.ground[t], this.fresh[t], r.fresh[t]]);
      this.ground = r.ground; this.fresh = r.fresh;
    }
    this._swap(e.gone, e.add); this._heart_of(place);
    // trees under it go
    if (e.add.length || e.tiles.length) {
      const m = next_stamp(), clear = t => {
        if (mark[t] === m) return;
        mark[t] = m;
        const ids = this._treeTiles.get(t);
        if (ids) for (const i of ids) { const q = this.spots[i]; if (q.g >= 25) e.trees.push([q, q.g]); }
      };
      for (const q of e.add) for (const t of q.tiles()) clear(t);
      for (const x of e.tiles) if (x[2] === G.MOAT) clear(x[0]);
      this._cut_down(e.trees.map(x => x[0]));
    }
    const last = this._edits.at(-1);
    this._undone = this._undone.filter(x => x.place !== place.id);
    if (e.stroke && last && last.stroke === e.stroke && last.place === e.place && !e.gone.length && !e.add.length) {
      last.tiles.push(...e.tiles); last.trees.push(...e.trees);
      if (e.cost && last.cost) for (const k of RES) last.cost = { ...last.cost, [k]: last.cost[k] + e.cost[k] };
    } else if (!cmd.free) { this._edits.push(e); if (this._edits.length > 200) this._edits.shift(); }
    this._touch(e.tiles.length > 0);
    return r;
  }

  // Undo is for each place by itself, and gives back what was paid, whatever the store holds by now.
  can_undo(place = 'home') { return !this.places.get(place).locked && this._edits.some(e => e.place === place); }
  can_redo(place = 'home') { return !this.places.get(place).locked && this._undone.some(e => e.place === place); }
  undo(place = 'home') { return this.can_undo(place) && this._turn(this._edits, this._undone, place, true); }
  redo(place = 'home') { return this.can_redo(place) && this._turn(this._undone, this._edits, place, false); }
  _turn(from, to, place, back) {
    const k = from.findLastIndex(e => e.place === place), e = from.splice(k, 1)[0], pl = this.places.get(place), bag = pl.bag || this.bag;
    const out = back ? e.add : e.gone, into = back ? e.gone : e.add, out_ids = new Set(out.map(q => q.id));
    const stands = out.every(q => this.pieces.get(q.id) === q) && into.every(q => out_ids.has(q.id) || !this.pieces.has(q.id)) && e.tiles.every(x => this.ground[x[0]] === x[back ? 2 : 1] || e.tiles.length > 1);
    if (!stands) return false;                                         // something else has changed there since
    if (!back && e.cost) for (const r of RES) if (e.cost[r] > 0 && bag[r] < e.cost[r]) { from.push(e); return false; }
    if (e.cost) for (const r of RES) bag[r] += back ? e.cost[r] : -e.cost[r];
    if (e.look) pl.look = e.look[back ? 0 : 1];
    if (e.tiles.length) {
      this.ground = this.ground.slice(); this.fresh = this.fresh.slice();
      for (const x of back ? [...e.tiles].reverse() : e.tiles) { this.ground[x[0]] = x[back ? 1 : 2]; this.fresh[x[0]] = x[back ? 3 : 4]; }
    }
    this._swap(out, into); this._heart_of(pl);
    if (e.trees.length) {
      if (back) { this._settle(); const all = new Set(this.trees); for (const [q, g] of e.trees) { q.g = g; q.s = g / 100; this.spots[q.i] = q; all.add(q); } this.trees = [...all]; this.tree_rev++; }
      else this._cut_down(e.trees.map(x => this.spots[x[0].i]));
    }
    to.push(e);
    this._touch(e.tiles.length > 0);
    return true;
  }

  // A siege is over: older pieces give back half from now on, and what was built before cannot be undone.
  after_siege(place) {
    const pl = this.places.get(place);
    pl.sieges++; pl.locked = false;
    this._edits = this._edits.filter(e => e.place !== place); this._undone = this._undone.filter(e => e.place !== place);
    this.fresh = this.fresh.slice();
    const fresh = this.fresh, zone = this._zone, k = this._zone_ids.indexOf(place);
    for (let t = 0, T = fresh.length; t < T; t++) if (fresh[t] !== 0 && zone[t] === k) fresh[t] = 0;
    this._touch(false);
  }

  // ---------------------------------------------------------------- ways across the land
  ways() {                                  // who can walk where, kept until something is built
    const at = this.plan_rev + '/' + this.ground_rev;
    if (!this._nav) this._nav = new Nav(this, true); else if (this._nav_at !== at) this._nav.refresh();
    this._nav_at = at;
    return this._nav;
  }
  // The ways made ready, when something changed, in a step before the one that asks for them. Changes nothing.
  ready() { this.ways().reach(this.bridge); }
  // The same for one gate of yours: what a search would ask of it, worked out in a quiet step. Changes nothing.
  ready_gap() { if (this._quiet !== this.plan_rev) { this._quiet = this.plan_rev; this._still = 0; return; } if (++this._still < 4) return;       // while they build it would be for nothing
    const nav = this.ways(); for (const q of this.pieces.values()) if (q.kind === 'gate' && !q.dead && this.places.get(q.place)?.owner === 'you' && !nav._maybe.has(q.id)) { nav._rubble(q.id); return; } }
  // Points from one spot to another, along roads where that is quicker; the array carries .len. [] = no way.
  // owner: whose people go, for they may pass their own gates.
  road_path(from, to, owner = 'you') {
    const nav = this.ways(), solid = nav._solid, gates = [], open = new Set(), net = this._net;
    for (const q of this.pieces.values()) if (q.kind === 'gate' && !q.dead && this.places.get(q.place)?.owner === owner) { gates.push(q.id); for (const t of q.tiles()) open.add(t); }
    const pass = t => t >= 0 && (solid[t] === 0 || open.has(t));
    const straight = (a, b) => pass(this.tile(a)) && clear_by(this, a, b, pass);
    const done = pts => { let len = 0; for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]); pts.len = len; return pts; };
    // behind shut walls of others: as far as the road in front of them
    this._out = nav.reach(this.bridge);
    const near = p => {
      const c = this.centre_free(p, pass);
      if (!c || p === from || this._out[this.tile(c)] || !this._out[this.tile(from)]) return c;      // who stands inside begins there, and may go about in there
      const pl = this.place_at(p);
      if (pl.owner === owner && gates.some(id => this.pieces.get(id).place === pl.id)) return c;
      return this.centre_free(pl.at, t => pass(t) && this._out[t], pl.kind === 'village' ? 34 : 14) || c;
    };
    const A = near(from), B = near(to);
    if (!A || !B) return done([]);
    const OFF = RULES.road, clear = dist(A, B) < 60 && straight(A, B), direct = clear ? dist(A, B) * OFF : Infinity;
    if (dist(A, B) < 6 && clear) return done([A, B]);
    const ends = p => {                     // the road points one can walk straight to
      const list = [];
      let min = Infinity;
      for (let r = 20; ; r *= 2) {
        list.length = 0;
        for (const k of nearby(this._lanes, p, r)) {
          const d = Math.hypot(net[k].x - p.x, net[k].y - p.y);
          if (d < min + 10 && pass(net[k].t)) { list.push([d, k]); min = Math.min(min, d); }
        }
        if (min + 10 <= r || r >= SIZE) break;
      }
      list.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      const out = [];
      for (const [d, k] of list) { if (d > min + 10 || out.length >= 8) break; if (straight(p, net[k])) out.push([d * OFF, k]); }
      return out;
    };
    const S = ends(A), E = ends(B), best = this._best ||= new Float64Array(net.length), prev = this._prev ||= new Int32Array(net.length), end = new Map(E.map(([d, k]) => [k, d]));
    let win = -1, low = direct;
    const spread = (list, B) => {
      best.fill(Infinity);
      let size = 0;
      const push = (f, k) => { let i = size++; while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapF[i] = heapF[p]; heapK[i] = heapK[p]; i = p; } heapF[i] = f; heapK[i] = k; };
      const drop = () => { const f = heapF[--size], k = heapK[size]; if (size) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= size) break; if (c + 1 < size && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapF[i] = heapF[c]; heapK[i] = heapK[c]; i = c; } heapF[i] = f; heapK[i] = k; } };
      // two tiles side by side: who stands on both walks from one to the other. Only across a corner one has to look.
      const step = (a, b) => { const d = Math.abs(net[a].t - net[b].t); return d === 1 || d === SIZE || straight(net[a], net[b]); };
      const guess = k => Math.hypot(net[k].x - B.x, net[k].y - B.y);
      for (const [d, k] of list) { best[k] = d; prev[k] = -1; push(d + guess(k), k); }
      while (size) {
        const f = heapF[0], k = heapK[0], d = best[k];
        drop();
        if (f >= low) break;
        if (f > d + guess(k) + 1e-9) continue;
        if (end.has(k) && d + end.get(k) < low) { low = d + end.get(k); win = k; }
        for (const [o, l] of net[k].to) if (d + l < best[o] && pass(net[o].t) && step(k, o)) { best[o] = d + l; prev[o] = k; push(d + l + guess(o), o); }
      }
    };
    if (S.length) spread(S, B);
    if (win >= 0) {
      const pts = [B];
      for (let k = win; k >= 0; k = prev[k]) pts.push(V(net[k].x, net[k].y));
      pts.push(A);
      return done(pts.reverse());
    }
    if (clear) return done([A, B]);
    // The road is cut somewhere: follow it from the end that has one as far as it helps, and search only the rest.
    const turn = !S.length, P = turn ? B : A, Q = turn ? A : B, first = turn ? E : S;
    if (first.length) {
      if (turn) { end.clear(); spread(E, A); }
      let k = -1, bd = dist(P, Q) * 1.5;
      for (let i = 0; i < net.length; i++) if (best[i] < Infinity) { const d = best[i] + 1.5 * dist(net[i], Q); if (d < bd) { bd = d; k = i; } }
      const from = k < 0 ? P : V(net[k].x, net[k].y), chain = k => { const pts = []; for (; k >= 0; k = prev[k]) pts.push(V(net[k].x, net[k].y)); return pts; };
      // Far from there to the end: then follow the road back from the end too, and search only the gap between the two.
      if (!turn && E.length && dist(from, Q) > 30) {
        const head = chain(k).reverse();
        end.clear(); spread(E, from);
        let m = -1, md = dist(from, Q) * OFF;
        for (let i = 0; i < net.length; i++) if (best[i] < Infinity) { const d = best[i] + OFF * dist(net[i], from); if (d < md) { md = d; m = i; } }
        const gap = m < 0 ? [] : nav.path(from, net[m], false, null, gates, LEAN);
        let len = 0, at = from;
        for (const p of gap) { len += dist(at, p); at = p; }
        if (gap.length && len < 12 + 1.6 * dist(from, net[m])) return done([A, ...head, ...gap, ...chain(m).slice(1), B]);
        if (k >= 0) spread(S, B);
      }
      if (k >= 0) {
        const rest = nav.path(from, Q, false, null, gates, LEAN);
        let len = 0, at = from;
        for (const p of rest) { len += dist(at, p); at = p; }
        if (rest.length && len < 12 + 1.6 * dist(from, Q)) {
          const pts = chain(k);
          pts.push(P); pts.reverse(); pts.push(...rest);
          return done(turn ? pts.reverse() : pts);
        }
      }
    }
    const way = nav.path(A, B, false, null, gates, LEAN);        // walls or wild land in between
    if (way.length) way.unshift(A);
    return done(way);
  }
  // p itself when one can stand there, else the middle of the nearest free tile; null = none near
  centre_free(p, pass, far = 14) {
    if (pass(this.tile(p))) return p;
    for (let r = 1; r <= far; r++) {
      let best = null, bd = Infinity;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue;
        const t = this.tile(V(p.x + x, p.y + y));
        if (!pass(t)) continue;
        const c = this.centre(t), d = dist(c, p);
        if (d < bd) { bd = d; best = c; }
      }
      if (best) return best;
    }
    return null;
  }

  // ---------------------------------------------------------------- windows: a siege field cut out of the land
  // World of 124 whose middle is p (moved a little when the land ends). local = land - win.off
  // how = { off, seal }: off = where its middle is instead; seal = what the edge cuts off of a wall is bare rock. Older saves with a fight in them have neither.
  window(p, place = null, how = null) {
    if (how?.off) p = how.off;
    const n = FIELD, half = n / 2, lim = H - half, w = new World(this.seed, 'empty', n), off = V(clamp(Math.round(p.x), -lim, lim), clamp(Math.round(p.y), -lim, lim));
    if (!place) { let bd = 40; for (const q of this.places.values()) if ((q.kind !== 'site' || q.keep) && dist(q.p, p) < bd) { bd = dist(q.p, p); place = q.id; } }
    const main = this.places.get(place) || null, i0 = off.x + H - half, j0 = off.y + H - half, M = SIZE + 1;
    w.off = off; w.place = main ? main.id : ''; w.base = new Uint8Array(n * n); w.ground = new Uint8Array(n * n); w.fresh = new Uint8Array(n * n); w.hmap = new Float32Array((n + 1) * (n + 1));
    for (let j = 0; j < n; j++) { const o = (j0 + j) * SIZE + i0; w.ground.set(this.ground.subarray(o, o + n), j * n); w.base.set(this.base.subarray(o, o + n), j * n); }
    for (let j = 0; j <= n; j++) { const o = (j0 + j) * M + i0; w.hmap.set(this.hmap.subarray(o, o + n + 1), j * (n + 1)); }
    w.trees = [];
    this._settle();
    for (const q of this.trees_near(off, half)) { const x = q.x - off.x, y = q.y - off.y; if (Math.abs(x) < half - 0.5 && Math.abs(y) < half - 0.5) w.trees.push({ x, y, s: q.s, i: q.i }); }
    // walls of another place only when all of them are in the picture: half a ring would mislead everybody
    const inside = q => Math.abs(q.p.x - off.x) + q.radius() < half - 1 && Math.abs(q.p.y - off.y) + q.radius() < half - 1, cut = new Set();
    for (const q of this.pieces.values()) if (q.kind !== 'house' && q.place !== w.place && !inside(q)) cut.add(q.place);
    for (const q of this.pieces.values()) {
      if (!inside(q) || (q.kind !== 'house' && cut.has(q.place))) continue;
      const c = q.copy(), go = v => V(v.x - off.x, v.y - off.y);
      c.a = go(q.a); c.b = go(q.b); c.p = go(q.p); c.n = n; c._tiles = q.tiles().map(t => (Math.floor(t / SIZE) - j0) * n + t % SIZE - i0); c.was = []; c.kept = null;
      w.pieces.set(c.id, c);
    }
    w._keep = main ? main.keep : 0; w._next = this._next;
    w.look = main ? { ...main.look } : { ...Defs.LOOK_DEFAULT };
    w.looks = new Map([...this.places.values()].map(q => [q.id, q.look]));
    w.look_of = q => ({ ...(w.looks.get(q.place) || w.look), ...q.look });
    if (!w.keep()) { const at = V(main ? main.p.x - off.x : 0, main ? main.p.y - off.y : 0); w.door = () => at; w._heart = () => at; }
    w.bag = Money.zero(); w.garrison = { archer: 0, spear: 0, swords: 0, mason: 0 }; w.sieges = main ? main.sieges : 0;
    w.bridge = V(this.bridge.x - off.x, this.bridge.y - off.y);
    if (how?.seal) seal(this, w, i0, j0);
    w._was = w.ground.slice(); w._synced = -1;
    return w;
  }
  // The cheap version, for every picture: health, rubble, drawbridges and filled moat. True when something to be drawn anew changed.
  sync(win) {
    let any = false, land = false;
    for (const c of win.pieces.values()) {
      const q = this.pieces.get(c.id);
      if (!q) continue;
      q.hp = c.hp;
      if (q.dead !== c.dead || q.raised !== c.raised || q.open !== c.open) { any ||= q.dead !== c.dead || q.raised !== c.raised; q.dead = c.dead; q.raised = c.raised; q.open = c.open; }
    }
    if (win._synced !== win.ground_rev) {
      win._synced = win.ground_rev;
      const n = win.N, i0 = win.off.x + H - n / 2, j0 = win.off.y + H - n / 2;
      for (let t = 0; t < n * n; t++) if (win.ground[t] !== win._was[t]) { win._was[t] = win.ground[t]; if (!land) { land = true; this.ground = this.ground.slice(); } this.ground[(j0 + Math.floor(t / n)) * SIZE + i0 + t % n] = win.ground[t]; }
    }
    if (any) { this.rev++; this.plan_rev++; }
    if (land) this.ground_rev++;
    return any || land;
  }
  // After the fight: everything back, trees too, drawbridges down.
  take_back(win) {
    win.ground_rev++;
    this.sync(win);
    const left = new Set(win.trees.map(q => q.i)), n = win.N / 2 - 0.5;
    this._cut_down(this.trees_near(win.off, n).filter(q => Math.abs(q.x - win.off.x) < n && Math.abs(q.y - win.off.y) < n && !left.has(q.i)));
    for (const c of win.pieces.values()) { const q = this.pieces.get(c.id); if (q) { q.raised = false; q.open = false; } }
    this._touch(false);
  }

  // ---------------------------------------------------------------- saving: only what differs from the land as made
  toDict() {
    this._settle();
    const ground = [];
    for (let t = 0; t < this.T;) { if (this.ground[t] === this.base[t] && !this.fresh[t]) { t++; continue; } let k = t; while (k < this.T && this.ground[k] === this.ground[t] && this.fresh[k] === this.fresh[t] && (this.ground[k] !== this.base[k] || this.fresh[k])) k++; ground.push(t, k - t, this.ground[t] + 16 * this.fresh[t]); t = k; }
    return { v: 4, n: SIZE, seed: this.seed, ground, trees: runs(Uint8Array.from(this.spots, q => q.g)), bag: { ...this.bag }, free: this.free, next: this._next,
      places: [...this.places.values()].map(q => ({ id: q.id, owner: q.owner, lord: q.lord, keep: q.keep, level: q.level, sieges: q.sieges, locked: q.locked, look: { ...q.look } })),
      pieces: [...this.pieces.values()].map(small) };
  }
  static fromDict(d) {
    const w = new Land(d.seed), old = d.n === VALLEY, offset = (SIZE - d.n) / 2;
    if (!old && d.n !== SIZE) throw new Error('Unknown land size');
    for (let i = 0; i < d.ground.length; i += 3) for (let k = 0; k < d.ground[i + 1]; k++) {
      // A single run can cross several old row ends.
      const u = d.ground[i] + k, t = old ? (Math.floor(u / d.n) + offset) * SIZE + u % d.n + offset : u;
      w.ground[t] = d.ground[i + 2] & 15; w.fresh[t] = d.ground[i + 2] >> 4;
    }
    const g = unruns(d.trees, old ? w.coreTrees : w.spots.length);
    for (let i = 0; i < g.length; i++) { const q = w.spots[i]; q.g = g[i]; q.s = q.g / 100; }
    w.trees = w.spots.filter(q => q.g >= 25);
    w.bag = { ...d.bag }; w.free = d.free; w._next = d.next;
    for (const x of d.places) Object.assign(w.places.get(x.id), x, { look: { ...x.look } });
    for (const x of d.pieces) { const q = big(x); w.pieces.set(q.id, q); }
    w._keep = w.places.get('home').keep;
    if (old) {
      w._clear_lanes();
      w._spare();
      settleOuter(w, 1);
    }
    return w;
  }
}
World.Land = Land;

// A piece written with only what is not as usual.
const PLAIN = new Piece(), KEYS = ['id', 'kind', 'sub', 'stage', 'angle', 'h', 'mat', 'shape', 'top', 'roof', 'arm', 'hold', 'open', 'raised', 'dead', 'born', 'place', 'level', 'lot', 'path', 'job'];
function small(q) {
  const x = {};
  for (const k of KEYS) if (q[k] !== PLAIN[k]) x[k] = q[k];
  if (q.job) x.job = [...q.job];
  if (q.kind === 'wall' || q.kind === 'gate') { x.a = [q.a.x, q.a.y]; x.b = [q.b.x, q.b.y]; } else x.p = [q.p.x, q.p.y];
  if (Math.abs(q.hp - q.hp_max) > 1e-9) x.hp = q.hp;
  if (Object.keys(q.look).length) x.look = { ...q.look };
  if (q.was.length) x.was = q.was.map(o => ({ ...o, a: { ...o.a }, b: { ...o.b }, look: { ...o.look } }));
  if (q.kept) x.kept = { ...q.kept };
  return x;
}
function big(x) {
  const q = new Piece();
  q.n = SIZE;
  for (const k of KEYS) if (k in x) q[k] = x[k];
  if (x.a) { q.a = V(...x.a); q.b = V(...x.b); } else q.p = V(...x.p);
  if (x.look) q.look = { ...x.look };
  if (x.was) q.was = x.was;
  if (x.kept) q.kept = x.kept;
  const dead = q.dead;
  q.dead = false; q.hp = q.hp_max = 1; q.fit(); q.dead = dead;
  if ('hp' in x) q.hp = x.hp;
  return q;
}

export const loadLand = d => Land.fromDict(d);

// level: how strong the lords' castles are at the start
export function makeLand(seed = 1, { level = 1, bare = false } = {}) {
  const w = new Land(seed);
  if (bare) return w;
  const rnd = makeRng(seed * 131 + 9);
  // the old land is settled as if no new road had come yet, so that every hut stands where it always stood
  for (const t of w._laid) w.ground[t] = G.GRASS;
  build_home(w, w.places.get('home'), rnd);
  for (const {id} of INNER) {
    const q = w.places.get(id);
    if (q.kind === 'castle') build_castle(w, q, q.style, level);
    else if (q.kind === 'ruin') build_ruin(w, q, rnd);
    else if (q.kind === 'village') build_village(w, q, rnd);
  }
  for (const t of w._laid) if (w.ground[t] === G.GRASS) w.ground[t] = G.ROAD;
  w._spare();
  settleOuter(w, level);
  w._keep = w.places.get('home').keep;
  w._edits = []; w._undone = [];
  w.rev = w.plan_rev = w.ground_rev = w.tree_rev = 1;
  return w;
}

// Run after restoring the old id sequence. No references in armies or works need rewriting.
function settleOuter(w, level) {
  const rnd = makeRng(w.seed * 131 + 41);
  for (const {id} of OUTER) {
    const q = w.places.get(id);
    if (q.kind === 'castle') build_castle(w, q, q.style, level);
    if (q.kind === 'village') build_village(w, q, rnd);
  }
}
