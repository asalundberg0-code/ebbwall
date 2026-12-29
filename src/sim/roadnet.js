// The roads as a net for quick questions. The net is cut into squares; for each is kept how far it is between the points where roads
// leave it, so that a long way is found from square to square, and point by point only where somebody needs to know it.
// `net` is the land's own list of road points [{x, y, t, to: [[point, length]]}]. What is built on a road is told tile by tile with touch().
// Nothing in here is saved: it all follows from the land as it stands.
const SQ = 32;
// What ways.js knows and older files ask, filled when ways.js loads: they stand in a circle of imports with it, this file imports nothing.
export const RIDE = {};
// Spatial buckets contain stable indices, including those of trees that may grow back.
const ROW = 4096,
  cell = (x) => Math.floor(x / 16);
export function buckets(list) {
  const map = new Map();
  list.forEach((p, i) => {
    const key = cell(p.x) * ROW + cell(p.y);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  });
  return map;
}
export function nearby(map, p, r) {
  const ids = [];
  for (let x = cell(p.x - r); x <= cell(p.x + r); x++)
    for (let y = cell(p.y - r); y <= cell(p.y + r); y++) {
      const b = map.get(x * ROW + y);
      if (b) ids.push(...b);
    }
  return ids;
}

export class RoadNet {
  constructor(net, N, tiles_between) {
    const n = net.length;
    this.net = net;
    this.made = { n, e: 0, s: 0 }; // so much of it is the land as made; what set_ways() lays comes after
    this.owner = '';
    this.motor = this.trains = false;
    this.least = 1; // the cheapest tile of any way
    this.edges = []; // {a, b, len, bad: somebody has built on it, on: tiles it goes over}
    this.by_tile = new Map();
    this.at = net.map(() => []); // point -> [[other point, length, edge]]
    this.squares = []; // {pts, doors: points with a road into the next square, x0..y1, ways: owner -> lengths between the doors, bad}
    this.sq = new Array(n);
    this.dirty = new Set();
    // the last question: how far to each door, and where from (-1: begins there, -2: through its square, else the point in the next square)
    this.far = new Float64Array(n);
    this.via = new Int32Array(n);
    this.best = new Float64Array(n);
    this.prev = new Int32Array(n);
    this.full = new Set(); // squares whose points know their best and prev
    this.heapF = [];
    this.heapK = [];
    this.N = N;
    this.by_square = new Map();
    this.between = tiles_between;
    for (let k = 0; k < n; k++) this.put_in(k);
    for (let a = 0; a < n; a++) {
      for (const [b, len] of net[a].to)
        if (a < b) {
          const e = { a, b, len, bad: false, on: [...new Set([net[a].t, net[b].t, ...tiles_between(net[a], net[b])])] };
          this.at[a].push([b, len, e]);
          this.at[b].push([a, len, e]);
          for (const t of e.on) this.by_tile.has(t) ? this.by_tile.get(t).push(e) : this.by_tile.set(t, [e]);
          this.edges.push(e);
        }
    }
    for (const s of this.squares) {
      s.doors = s.pts.filter((k) => this.at[k].some((l) => this.sq[l[0]] !== s));
      s.made = { n: s.pts.length, doors: s.doors, x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1 };
    }
    this.made.e = this.edges.length;
    this.made.s = this.squares.length;
    for (const t of this.by_tile.keys()) this.dirty.add(t);
  }
  put_in(k) {
    const p = this.net[k],
      c = (((p.t / this.N) | 0) >> 5) * Math.ceil(this.N / SQ) + ((p.t % this.N) >> 5);
    let s = this.by_square.get(c);
    if (!s) {
      s = { c, pts: [], doors: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, ways: new Map(), bad: 0, own: 0, made: null };
      this.by_square.set(c, s);
      this.squares.push(s);
    }
    s.pts.push(k);
    s.x0 = Math.min(s.x0, p.x);
    s.x1 = Math.max(s.x1, p.x);
    s.y0 = Math.min(s.y0, p.y);
    s.y1 = Math.max(s.y1, p.y);
    return (this.sq[k] = s);
  }

  // ---------------------------------------------------------------- roads that somebody has built (ways.js)
  // list: [{ rate: {foot, motor, by, train}, pts: [{x, y, t}], ends: only its ends touch other roads, to: [[number of its point, point of the land's net]] }]
  // rate = what a tile of it costs, 1 = a tile of the old roads; by: only his people; train: only who may take trains.
  // All of them are laid anew each time, always in the order of the list, so the answers do not hang on what was built or torn up before.
  // The land's own net stays as it is; only the squares they lie in are worked out again.
  set_ways(list) {
    const { made, at, sq, edges, by_tile } = this,
      hit = new Set();
    // away with the old ones
    for (let i = edges.length - 1; i >= made.e; i--) {
      const e = edges[i];
      for (const k of [e.a, e.b]) {
        hit.add(sq[k]);
        if (k < made.n) at[k] = at[k].filter((l) => l[2] !== e);
      }
      if (sq[e.a] === sq[e.b]) {
        sq[e.a].own--;
        if (e.bad) sq[e.a].bad--;
      }
      for (const t of e.on) {
        const l = by_tile.get(t).filter((x) => x !== e);
        l.length ? by_tile.set(t, l) : (by_tile.delete(t), this.dirty.delete(t));
      }
    }
    for (let k = made.n; k < sq.length; k++) hit.add(sq[k]);
    edges.length = made.e;
    at.length = sq.length = made.n;
    this.net = this.net.slice(0, made.n);
    for (const s of this.squares.slice(made.s)) this.by_square.delete(s.c);
    this.squares.length = made.s;
    for (const s of hit) if (s.made) Object.assign(s, { ...s.made, n: undefined, pts: s.pts.slice(0, s.made.n) });
    // and in with the new
    const near = new Map(), // cells of 4 tiles -> points of ways laid before
      cell = (x, y) => Math.floor(x / 4) * 4096 + Math.floor(y / 4),
      join = (a, b, rate) => {
        if (a === b || at[a].some((l) => l[0] === b && l[2].rate === rate)) return;
        const p = this.net[a],
          q = this.net[b],
          len = Math.hypot(p.x - q.x, p.y - q.y),
          e = { a, b, len, bad: false, on: [...new Set([p.t, q.t, ...this.between(p, q)])], rate };
        at[a].push([b, len, e]);
        at[b].push([a, len, e]);
        for (const t of e.on) {
          by_tile.has(t) ? by_tile.get(t).push(e) : by_tile.set(t, [e]);
          this.dirty.add(t);
        }
        edges.push(e);
        hit.add(sq[a]);
        hit.add(sq[b]);
        if (sq[a] === sq[b]) sq[a].own++;
      };
    this.least = 1;
    for (const w of list) {
      this.least = Math.min(this.least, w.rate.foot, w.rate.motor);
      const from = this.net.length;
      for (const p of w.pts) {
        this.net.push(p);
        at.push([]);
        hit.add(this.put_in(this.net.length - 1));
      }
      for (let i = 1; i < w.pts.length; i++) if (!w.pts[i].gap) join(from + i - 1, from + i, w.rate);
      for (const [i, k] of w.to) join(from + i, k, null);
      if (w.ends) continue;
      for (let i = 0; i < w.pts.length; i++) {
        const p = w.pts[i];
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++)
            for (const k of near.get(cell(p.x + 4 * x, p.y + 4 * y)) || []) {
              const q = this.net[k];
              if (k < from && Math.hypot(p.x - q.x, p.y - q.y) < 2.4) join(from + i, k, null);
            }
      }
      for (let i = 0; i < w.pts.length; i++) {
        const c = cell(w.pts[i].x, w.pts[i].y);
        near.has(c) ? near.get(c).push(from + i) : near.set(c, [from + i]);
      }
    }
    const n = this.net.length;
    if (n > this.far.length) {
      const room = n + 500;
      this.far = new Float64Array(room);
      this.via = new Int32Array(room);
      this.best = new Float64Array(room);
      this.prev = new Int32Array(room);
    }
    for (const s of hit) {
      if (this.by_square.get(s.c) !== s) continue; // a square of the old ones alone
      s.doors = s.pts.filter((k) => at[k].some((l) => sq[l[0]] !== s));
      s.ways.clear();
    }
    this.full.clear();
  }
  // What this stretch costs whoever asks now.
  cost(e, len) {
    const r = e.rate;
    if (!r) return len;
    if ((r.by && r.by !== this.owner) || (r.train && !this.trains)) return Infinity;
    return len * (this.motor ? r.motor : r.foot);
  }
  touch(t) {
    if (this.by_tile.has(t)) this.dirty.add(t);
  }
  settle(solid) {
    if (!this.dirty.size) return;
    for (const t of this.dirty)
      for (const e of this.by_tile.get(t)) {
        const bad = e.on.some((u) => solid[u] !== 0);
        if (bad !== e.bad) {
          e.bad = bad;
          const s = this.sq[e.a];
          if (s === this.sq[e.b]) s.bad += bad ? 1 : -1;
        }
        // a gate that changes hands or takes the place of a wall changes nothing in `bad`
        this.sq[e.a].ways.clear();
        this.sq[e.b].ways.clear();
      }
    this.dirty.clear();
  }
  push(f, k) {
    const { heapF, heapK } = this;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapF[i] = heapF[p];
      heapK[i] = heapK[p];
      i = p;
    }
    heapF[i] = f;
    heapK[i] = k;
  }
  pop() {
    const { heapF, heapK } = this,
      r = heapK[0],
      n = --this.size,
      f = heapF[n],
      k = heapK[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && heapF[c + 1] < heapF[c]) c++;
      if (heapF[c] >= f) break;
      heapF[i] = heapF[c];
      heapK[i] = heapK[c];
      i = c;
    }
    heapF[i] = f;
    heapK[i] = k;
    return r;
  }
  // from the points in `list` ([[length so far, point, where from]]) to every point of one square; only as far as `until`, when that is all one wants to know
  inside(s, list, until = -1) {
    const { best, prev, at, sq, open } = this;
    for (const k of s.pts) best[k] = Infinity;
    this.size = 0;
    for (const [d, k, from] of list)
      if (d < best[k]) {
        best[k] = d;
        prev[k] = from;
        this.push(d, k);
      }
    while (this.size) {
      const f = this.heapF[0],
        k = this.pop();
      if (f > best[k]) continue;
      if (k === until) return;
      const L = at[k];
      for (let i = 0; i < L.length; i++) {
        const l = L[i],
          o = l[0],
          e = l[2],
          d = f + (e.rate ? this.cost(e, l[1]) : l[1]);
        if (d < best[o] && sq[o] === s && (!e.bad || e.on.every(open))) {
          best[o] = d;
          prev[o] = k;
          this.push(d, o);
        }
      }
    }
  }
  // which point of `list` the best way to k began at, after inside(); of two on the very same spot (a new road over an old one) the first
  root(k, list) {
    while (this.prev[k] >= 0) k = this.prev[k];
    const p = this.net[k],
      d = this.best[k];
    for (const l of list) if (l[0] === d && this.net[l[1]].x === p.x && this.net[l[1]].y === p.y) return l[1];
    return k;
  }
  ways(s) {
    const key = s.bad || s.own ? this.who : '';
    let w = s.ways.get(key);
    if (!w) {
      const n = s.doors.length;
      w = new Float64Array(n * n);
      for (let i = 0; i < n; i++) {
        this.inside(s, [[0, s.doors[i], -1]]);
        for (let j = 0; j < n; j++) w[i * n + j] = this.best[s.doors[j]];
      }
      s.ways.set(key, w);
    }
    return w;
  }
  // The same in the middle of a search, which goes on with its own heap: only squares that somebody comes through are worked out.
  ways_now(s) {
    const w = s.ways.get(s.bad || s.own ? this.who : '');
    if (w) return w;
    const { heapF, heapK, size } = this;
    this.heapF = [];
    this.heapK = [];
    const o = this.ways(s);
    this.heapF = heapF;
    this.heapK = heapK;
    this.size = size;
    return o;
  }

  // How far is it along the roads from the points in `list` ([[length so far, point]])? Ask length(), nearest() and chain() afterwards.
  // who: whose gates open; hands: changes when a gate changes hands; open(t): may they step on this tile, though something stands there?
  // How they go: this.owner, this.motor and this.trains, and `who` must be another for each of these.
  // to: {p, ends: [[length from there to p, point]], most}: only as far as it takes to find the best of these ends (`win`, -1 = none under `most`; `low`: what it costs).
  spread(list, who, hands, open, to = null) {
    const { far, via, sq, at, net } = this,
      starts = (this.starts = new Map());
    if (this.hands !== hands) {
      this.hands = hands;
      for (const s of this.squares) if (s.bad) s.ways.clear();
    }
    this.who = who;
    this.open = open;
    this.full.clear();
    for (const s of this.squares) for (const k of s.doors) far[k] = Infinity;
    for (const [d, k] of list) starts.has(sq[k]) ? starts.get(sq[k]).push([d, k, -1]) : starts.set(sq[k], [[d, k, -1]]);
    const first = [];
    for (const [s, l] of starts) {
      this.inside(s, l);
      for (const k of s.doors)
        if (this.best[k] < Infinity) {
          far[k] = this.best[k];
          via[k] = -2;
          first.push(k);
        }
    }
    const heap = first.sort((a, b) => far[a] - far[b]);
    // from the ends back to the doors of their squares
    this.win = -1;
    let low = to ? to.most : Infinity,
      last = null;
    if (to) {
      const by = new Map();
      last = new Map();
      for (const [d, k] of to.ends) by.has(sq[k]) ? by.get(sq[k]).push([d, k, -1]) : by.set(sq[k], [[d, k, -1]]);
      for (const [s, l] of by) {
        if (starts.has(s)) {
          this.inside(s, starts.get(s));
          for (const [d, k] of l)
            if (this.best[k] + d < low) {
              low = this.best[k] + d;
              this.win = k;
            }
        }
        this.inside(s, l);
        for (const k of s.doors) if (this.best[k] < Infinity) last.set(k, [this.best[k], this.root(k, l)]);
      }
    }
    const least = this.least,
      guess = to
        ? (k) => {
            const x = net[k].x - to.p.x,
              y = net[k].y - to.p.y;
            return least * Math.sqrt(x * x + y * y);
          }
        : () => 0;
    this.size = 0;
    for (const k of heap) this.push(far[k] + guess(k), k);
    while (this.size) {
      const h = this.heapF[0],
        k = this.pop(),
        f = far[k];
      if (h >= low) break;
      if (h > f + guess(k) + 1e-9) continue;
      const end = last?.get(k);
      if (end && f + end[0] < low) {
        low = f + end[0];
        this.win = end[1];
      }
      const s = sq[k],
        n = s.doors.length,
        w = this.ways_now(s),
        i = s.doors.indexOf(k);
      for (let j = 0; j < n; j++) {
        const o = s.doors[j],
          d = f + w[i * n + j];
        if (d < far[o]) {
          far[o] = d;
          via[o] = -2;
          this.push(d + guess(o), o);
        }
      }
      for (const [o, l, e] of at[k]) {
        if (sq[o] === s) continue;
        const len = e.rate ? this.cost(e, l) : l;
        if (f + len < far[o] && (!e.bad || e.on.every(open))) {
          far[o] = f + len;
          via[o] = k;
          this.push(f + len + guess(o), o);
        }
      }
    }
    this.low = low; // what the best of those ends costs
  }
  // every point of this square learns its length
  fill(s) {
    if (this.full.has(s)) return;
    this.full.add(s);
    this.inside(s, this.begins(s));
  }
  begins(s) {
    const l = [...(this.starts.get(s) || [])];
    for (const k of s.doors) if (this.far[k] < Infinity && this.via[k] >= 0) l.push([this.far[k], k, this.via[k]]);
    return l;
  }
  length(k) {
    this.fill(this.sq[k]);
    return this.best[k];
  }
  // The point where length + times * (straight on to q) is least, if that is under `most`. -1 = none.
  nearest(q, times, most) {
    const { net, far, best } = this,
      list = [];
    let k = -1;
    for (const s of this.squares) {
      let low = this.starts.has(s) ? 0 : Infinity;
      for (const d of s.doors) if (far[d] < low) low = far[d];
      if (low === Infinity) continue;
      const dx = Math.max(0, s.x0 - q.x, q.x - s.x1),
        dy = Math.max(0, s.y0 - q.y, q.y - s.y1);
      low += times * Math.hypot(dx, dy);
      if (low < most) list.push([low, s]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [low, s] of list) {
      if (low >= most) break;
      this.fill(s);
      for (const i of s.pts) {
        const d = best[i] + times * Math.hypot(net[i].x - q.x, net[i].y - q.y);
        if (d < most) {
          most = d;
          k = i;
        }
      }
    }
    return k;
  }
  // The points of the way to k, k first.
  chain(k) {
    const out = [];
    let at = null;
    for (; k >= 0; k = this.prev[k]) {
      const s = this.sq[k];
      if (s !== at && !this.full.has(s)) this.inside(s, this.begins(s), k); // no farther than to k: what lies before it is known by then
      at = s;
      out.push({ x: this.net[k].x, y: this.net[k].y });
    }
    return out;
  }
}
