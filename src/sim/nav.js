// Who can walk where. Call refresh() after a piece dies or a moat tile is filled; it finds out by itself what changed.
import { Defs } from './defs.js';
import { V, dist, clamp } from './piece.js';
import { G } from './world.js';
import { arm_of } from './forts.js';
import { Regions } from './regions.js';

const MOAT = -1,
  MOAT_WEIGHT = 14,
  PATCH = 256, // tiles a step, see step()
  TAU = Math.PI * 2,
  D2 = Math.SQRT2;
// what a tile costs to cross, [soldiers, heavy][ground]; 1 = the quickest there is
const WEIGHT = [0, 1].map((k) => Float64Array.from(Defs.SPEED, (s) => (s[k] > 0 ? Math.max(1, 1.2 / s[k]) : MOAT_WEIGHT)));
const WALK = Uint8Array.from(Defs.SPEED, (s) => (s[0] > 0 ? 1 : 0));
// scratch for the search, shared by all
let cost,
  from,
  seen,
  done,
  heapF,
  heapT,
  queue,
  round = 0,
  size_ = 0;
function room_for(T) {
  if (T <= size_) return;
  size_ = T;
  cost = new Float64Array(T);
  from = new Int32Array(T);
  seen = new Int32Array(T);
  done = new Int32Array(T);
  queue = new Int32Array(T);
  heapF = new Float64Array(2 * T);
  heapT = new Int32Array(2 * T);
}
// Up to 8 entries a tile would be 95 MB on the big land, and hardly any search needs a hundredth of them: more room only when it is full.
function heap_more() {
  const f = new Float64Array(2 * heapF.length),
    t = new Int32Array(2 * heapT.length);
  f.set(heapF);
  t.set(heapT);
  heapF = f;
  heapT = t;
}

const join = (l, p) => {
  const q = l[l.length - 1];
  if (!q || q.x !== p.x || q.y !== p.y) l.push(p);
};

// The tiles in which two grounds differ, compared four at a time.
function others(a, b) {
  const n = a.length,
    A = new Uint32Array(a.buffer, a.byteOffset, n >> 2),
    B = new Uint32Array(b.buffer, b.byteOffset, n >> 2),
    out = [];
  for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) for (let t = i << 2; t < (i << 2) + 4; t++) if (a[t] !== b[t]) out.push(t);
  for (let t = A.length << 2; t < n; t++) if (a[t] !== b[t]) out.push(t);
  return out;
}

export class Nav {
  static MOAT = MOAT; // put in `through` when the plan means to fill moat; the path then crosses it at a high price
  tops = new Map(); // id -> [{to, p}]: joined walkways still standing
  ways = []; // stairs and doors still standing, as World.stairs()
  _block = null;
  _shared = new Map(); // tile -> all standing walls on it, where more than one
  _solid = null;
  _span = new Set(); // moat tiles under a lowered drawbridge

  _gaps = new Map(); // fallen piece -> extra tiles its rubble opens, see _gap()
  _maybe = new Map(); // the same for pieces a plan only means to break
  _gaps_at = -1;
  _line = []; // tiles whose ground has changed and which wait for step(), first come first served
  _line_at = 0; // the first of them
  _band = null; // while far_path() searches: only these pieces of the land

  // lite: only the ground is wanted (armies and carts on the big land): no walkways, stairs or rubble
  // later: refresh_parts() is still to be run by whoever made it
  // line: what waiting() of an older one said (from a save); this one goes on where that one stopped
  constructor(w, lite = false, later = false, line = null) {
    this.w = w;
    this.lite = lite;
    this.N = w.N;
    this.HALF = w.HALF;
    this.T = w.N * w.N;
    room_for(this.T);
    this._block = new Int32Array(this.T);
    this._solid = new Uint8Array(this.T);
    this._saved_line = line;
    if (!later) this.refresh();
  }

  refresh() {
    if (this.lite) return this._mend();
    for (const _ of this.refresh_parts());
  }
  // The same in small parts, for a battle that is set up while the game runs. Use the Nav only when all are done.
  *refresh_parts() {
    const { T } = this;
    const w = this.w,
      block = this._block,
      shared = this._shared,
      over = [],
      doors = [];
    block.fill(0);
    shared.clear();
    this._span.clear();
    for (const q of w.pieces.values()) {
      if (q.kind === 'wall') {
        if (q.dead) continue;
        for (const t of q.tiles()) {
          const o = block[t];
          if (!o) block[t] = q.id;
          else if (shared.has(t)) shared.get(t).push(q.id);
          else shared.set(t, [o, q.id]);
        }
      } else if (q.kind === 'gate' || q.kind === 'keep') doors.push(q);
      else if (q.blocks()) over.push(q);
    }
    // towers, gates and the keep own their ground, also the wall ends inside them: when they fall it lies open
    for (const list of [over, doors])
      for (const q of list)
        for (const t of q.tiles()) {
          block[t] = q.dead ? 0 : q.id;
          shared.delete(t);
        }
    for (const q of over)
      if (q.dead && q.kind === 'tower')
        for (const t of this._spill(q)) {
          block[t] = 0;
          shared.delete(t);
        }
    this._maybe.clear();
    if (this._gaps_at !== w.plan_rev) {
      this._gaps.clear();
      this._gaps_at = w.plan_rev;
    }
    const clear = (l) => {
      for (const t of l) {
        block[t] = 0;
        shared.delete(t);
      }
    };
    for (const [id, l] of this._gaps) {
      const q = w.pieces.get(id);
      if (q && q.dead) clear(l);
      else this._gaps.delete(id);
    }
    for (const q of w.pieces.values())
      if (q.dead && !this._gaps.has(q.id)) {
        const l = this._gap(q);
        this._gaps.set(q.id, l);
        clear(l);
        yield;
      }
    for (const q of doors) if (q.kind === 'gate' && q.sub === 'bridge' && (q.dead || !q.raised)) for (const t of w.bridge_tiles(q)) this._span.add(t);
    const solid = this._solid,
      land = w.ground;
    for (let t = 0; t < T; t++) solid[t] = block[t] || !WALK[land[t]] ? 1 : 0;
    yield;
    for (const t of this._span) if (!block[t]) solid[t] = 0;
    this.tops.clear();
    for (const [id, l] of w.links())
      if (this._stands(id))
        this.tops.set(
          id,
          l.filter((x) => this._stands(x.to)),
        );
    this.ways = w.stairs().filter((s) => this._stands(s.id));
  }
  // The same for the big land, but only where something changed since the last time: tile by tile, what refresh() would say.
  _mend() {
    const w = this.w,
      { T } = this,
      solid = this._solid,
      land = w.ground,
      dirty = [];
    if (!this._known) {
      this._known = new Map();
      this._on = new Array(T).fill(null);
      this._foot = new Uint8Array(T);
      this._flag = new Uint8Array(T);
      this._land = land.slice(); // the ground as the ways know it: tiles in the line are still as they were
      this._waits = new Uint8Array(T);
      const L = this._saved_line || [];
      for (let i = 0; i < L.length; i += 3)
        for (let t = L[i], e = t + L[i + 1]; t < e; t++) {
          this._land[t] = L[i + 2];
          this._waits[t] = 1;
          this._line.push(t);
        }
      this._saved_line = null;
      this._sown = this._land.slice();
      this._land_at = w.ground_rev;
      this._land_is = land;
      // Initially no footprints need resolving on empty land.
      for (let t = 0; t < T; t++) solid[t] = WALK[this._land[t]] ? 0 : 1;
      this._pass = 0;
      this._moves = (this._moves || 0) + 1;
      others(this._land, land); // while the game loads: code that runs for the first time in the middle of a game is ten times slower
    }
    const known = this._known,
      on = this._on,
      foot = this._foot,
      flag = this._flag,
      pass = ++this._pass;
    const spoil = (t) => {
      if (!flag[t]) {
        flag[t] = 1;
        dirty.push(t);
      }
    };
    const drop = (k) => {
      for (const t of k.tiles) {
        const l = on[t];
        l.splice(l.indexOf(k), 1);
        if (!l.length) on[t] = null;
        spoil(t);
      }
      if (k.foot)
        for (const t of k.foot) {
          foot[t]--;
          spoil(t);
        }
    };
    const span = new Set();
    let n = 0;
    for (const q of w.pieces.values()) {
      const door = q.kind === 'gate' || q.kind === 'keep';
      if (!door && !q.blocks()) continue;
      if (q.kind === 'gate' && q.sub === 'bridge' && (q.dead || !q.raised)) for (const t of w.bridge_tiles(q)) span.add(t);
      n++;
      const old = known.get(q.id);
      if (old && old.q === q && old.dead === q.dead) {
        old.pass = pass;
        continue;
      }
      if (old) drop(old);
      const k = {
        id: q.id,
        q,
        dead: q.dead,
        pass,
        rank: door ? 2 : q.kind === 'wall' ? 0 : 1,
        tiles: q.tiles(),
        foot: q.dead && q.kind === 'tower' ? this._round(q) : null,
      };
      known.set(q.id, k);
      for (const t of k.tiles) {
        const l = (on[t] ||= []);
        let i = l.length;
        while (i > 0 && l[i - 1].id > k.id) i--;
        l.splice(i, 0, k);
        spoil(t);
      }
      if (k.foot)
        for (const t of k.foot) {
          foot[t]++;
          spoil(t);
        }
    }
    if (known.size !== n)
      for (const k of known.values())
        if (k.pass !== pass) {
          drop(k);
          known.delete(k.id);
        }
    for (const t of this._span) if (!span.has(t)) spoil(t);
    for (const t of span) if (!this._span.has(t)) spoil(t);
    this._span = span;
    if (this._land_is !== land || this._land_at !== w.ground_rev) {
      const was = this._land,
        waits = this._waits;
      this._land_is = land;
      this._land_at = w.ground_rev;
      for (const t of others(was, land))
        if (!waits[t]) {
          was[t] = land[t];
          spoil(t);
        }
    }
    let any = false;
    for (const t of dirty) {
      flag[t] = 0;
      if (this._judge(t)) any = true;
    }
    if (any) this._moves++; // a house that only grew a floor leaves the ways as they were
    this._maybe.clear();
  }
  // One tile: what stands on it, may one walk there? True = something is different now.
  _judge(t) {
    const block = this._block,
      l = this._on[t],
      g = this._land[t];
    let owner = null,
      walls = null;
    if (l)
      for (const k of l) {
        if (k.rank === 0) {
          if (!k.dead) (walls ||= []).push(k.id);
        } else if (!owner || k.rank >= owner.rank) owner = k;
      }
    const open = owner || !walls || this._foot[t],
      was = block[t];
    block[t] = owner ? (owner.dead ? 0 : owner.id) : open ? 0 : walls[0];
    if (!open && walls.length > 1) this._shared.set(t, walls);
    else this._shared.delete(t);
    const s = block[t] || (!WALK[g] && !this._span.has(t)) ? 1 : 0;
    if (s === this._solid[t] && was === block[t] && this._sown[t] === g) return false;
    this._solid[t] = s;
    this._sown[t] = g;
    this._regions?.touch(t);
    this.heard?.(t);
    return true;
  }

  // ---------------------------------------------------------------- much ground at once: ice, roads, blocks (big land only)
  // Right after every land.lay(): `nav.patch(land.lay(...))`. Then nobody has to compare the whole land.
  // The picture changes at once; the ways follow tile by tile with step(), in the order in which the tiles came.
  patch(tiles) {
    const w = this.w,
      land = w.ground,
      ours = this._land_is === land && w.ground_rev - this._land_at <= 1; // lay() has counted up once, and nothing else has changed
    let n = 0;
    for (const t of tiles)
      if (t >= 0 && t < this.T && !this._waits[t] && this._land[t] !== land[t]) {
        this._waits[t] = 1;
        this._line.push(t);
        n++;
      }
    if (ours) this._land_at = w.ground_rev;
    return n;
  }
  // Called once a step of the rules. Gives how many tiles it has looked at.
  step(most = PATCH) {
    const line = this._line,
      from = this._line_at,
      end = Math.min(line.length, from + most),
      land = this.w.ground;
    let any = false;
    for (let i = from; i < end; i++) {
      const t = line[i];
      this._waits[t] = 0;
      this._land[t] = land[t];
      if (this._judge(t)) any = true;
    }
    this._line_at = end;
    if (end === line.length) {
      line.length = 0;
      this._line_at = 0;
    } else if (end > 65536) {
      line.splice(0, end);
      this._line_at = 0;
    }
    if (any) {
      this.w.ways_rev++;
      this._moves++;
    }
    return end - from;
  }
  // The line for the save: [first tile, how many side by side, their ground as the ways still know it, ...]. null = nobody waits.
  waiting() {
    const { _line: line, _land: land, _line_at: from } = this,
      out = [];
    if (from === line.length) return null;
    for (let i = from; i < line.length;) {
      const t = line[i];
      let n = 1;
      while (i + n < line.length && line[i + n] === t + n && land[t + n] === land[t]) n++;
      out.push(t, n, land[t]);
      i += n;
    }
    return out;
  }
  // Tiles within one tile of a tower's foot.
  _round(q) {
    const out = [],
      r = q.radius() + 1,
      k = Math.ceil(r);
    for (let y = -k; y <= k; y++)
      for (let x = -k; x <= k; x++) {
        const t = this.w.tile(V(q.p.x + x, q.p.y + y));
        if (t < 0) continue;
        const c = this.w.centre(t);
        if ((c.x - q.p.x) ** 2 + (c.y - q.p.y) ** 2 < r * r) out.push(t);
      }
    return out;
  }
  // A falling tower takes the wall ends beside it down: wall tiles within one tile of its foot.
  _spill(q) {
    const out = [],
      r = q.radius() + 1,
      k = Math.ceil(r);
    for (let y = -k; y <= k; y++)
      for (let x = -k; x <= k; x++) {
        const t = this.w.tile(V(q.p.x + x, q.p.y + y));
        if (t < 0 || !this._block[t] || this.w.pieces.get(this._block[t]).kind !== 'wall') continue;
        const c = this.w.centre(t);
        if ((c.x - q.p.x) ** 2 + (c.y - q.p.y) ** 2 < r * r) out.push(t);
      }
    return out;
  }
  // A broken piece must always leave a way through. Where neighbours crowd it (sharp corners, short pieces) this finds the
  // fewest of their tiles at its foot to clear, joining the two sides it kept apart and no third one. Usually [].
  _gap(q) {
    const { N, HALF, T } = this;
    if (q.kind !== 'wall' && q.kind !== 'tower' && q.kind !== 'gate') return [];
    const block = this._block,
      pieces = this.w.pieces,
      own = new Set();
    let mine = false;
    for (const t of q.tiles()) {
      const o = block[t],
        k = o && o !== q.id ? pieces.get(o).kind : '';
      if (!k || k === 'wall') mine = true;
      if (!k && !this._shared.has(t)) own.add(t);
    }
    if (!mine) return []; // hidden inside a standing tower or gate
    if (q.kind === 'tower') for (const t of this._spill(q)) own.add(t);
    const X0 = Math.max(0, Math.floor(q.p.x + HALF - q.radius() - 4)),
      X1 = Math.min(N - 1, Math.floor(q.p.x + HALF + q.radius() + 4));
    const Y0 = Math.max(0, Math.floor(q.p.y + HALF - q.radius() - 4)),
      Y1 = Math.min(N - 1, Math.floor(q.p.y + HALF + q.radius() + 4));
    // the sides: open land (water too) that only pieces keep apart
    const side = new Int32Array(T),
      shut = new Uint8Array(T),
      size = [0],
      near = []; // on the big land one side is the whole country: no lists that grow here
    for (const t of own) shut[t] = 1;
    for (let y = Y0; y <= Y1; y++)
      for (let x = X0; x <= X1; x++) {
        const s = y * N + x;
        if (side[s] || block[s] || own.has(s)) continue;
        const k = size.length;
        let n = 1;
        side[s] = k;
        queue[0] = s;
        const go = (u) => {
          if (side[u] === 0 && block[u] === 0 && !shut[u]) {
            side[u] = k;
            queue[n++] = u;
          }
        };
        for (let i = 0; i < n; i++) {
          const t = queue[i],
            c = t % N;
          if (c < N - 1) go(t + 1);
          if (c > 0) go(t - 1);
          if (t < T - N) go(t + N);
          if (t >= N) go(t - N);
        }
        size.push(n);
        if (n >= 12) near.push(k); // smaller ones are only chinks between pieces
      }
    if (near.length < 2) return [];
    const big = (t) => size[side[t]] >= 12;
    const price = (t) => {
      // Infinity = may not be cleared
      if (!block[t] || own.has(t)) return 0.01;
      const o = pieces.get(block[t]),
        d = q.dist(this.w.centre(t));
      if (o.kind === 'keep' || o.kind === 'house' || d > 2.6) return Infinity;
      return 10 + 8 * d + (o.kind === 'wall' || o === q ? 0 : 6);
    };
    const search = (a, b, strict) => {
      // cheapest way from side a to side b
      const best = new Map(),
        prev = new Map(),
        list = [];
      for (let y = Y0; y <= Y1; y++)
        for (let x = X0; x <= X1; x++)
          if (side[y * N + x] === a) {
            best.set(y * N + x, 0);
            list.push(y * N + x);
          }
      let end = -1,
        low = Infinity;
      for (let i = 0; i < list.length; i++) {
        const t = list[i],
          g = best.get(t),
          c = t % N;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const x = c + dx,
            y = ((t / N) | 0) + dy,
            u = y * N + x;
          if (x < X0 || x > X1 || y < Y0 || y > Y1) continue;
          if (side[u] === b) {
            if (g < low) {
              low = g;
              end = t;
            }
            continue;
          }
          if (big(u) || g + 0.01 >= low) continue; // side a itself, or a third one
          const v = g + price(u);
          if (v >= (best.get(u) ?? Infinity)) continue;
          if (strict && block[u] && !own.has(u)) {
            let third = false;
            for (let j = -1; j <= 1; j++)
              for (let k = -1; k <= 1; k++) {
                const n = u + j * N + k;
                if (n >= 0 && n < T && side[n] && side[n] !== a && side[n] !== b && big(n)) third = true;
              }
            if (third) continue;
          }
          best.set(u, v);
          prev.set(u, t);
          list.push(u);
        }
      }
      const way = [];
      for (let t = end; t >= 0 && t !== undefined; t = prev.get(t)) if (block[t] && !own.has(t)) way.push(t);
      return { low, way };
    };
    for (const strict of [true, false]) {
      let pick = { low: Infinity, way: [] };
      for (let i = 0; i < near.length; i++)
        for (let j = i + 1; j < near.length; j++) {
          const r = search(near[i], near[j], strict);
          if (r.low < pick.low) pick = r;
        }
      if (pick.low < Infinity) return pick.way;
    }
    return [];
  }
  _stands(id) {
    const q = this.w.pieces.get(id);
    return !!q && !q.dead;
  }

  blocked(t) {
    return t >= 0 && t < this.T ? this._block[t] : 0;
  }
  // May a soldier stand on this tile? (nothing built, no river, moat or rock)
  walkable(t) {
    return t >= 0 && t < this.T && this._solid[t] === 0;
  }
  own_gates() {
    const out = [];
    for (const q of this.w.pieces.values()) if (q.kind === 'gate' && !q.dead) out.push(q.id);
    return out;
  }

  // Nearest tile one can stand on, or -1.
  free_near(p, r = 8) {
    const { N, HALF } = this;
    const solid = this._solid,
      ok = (t) => solid[t] === 0;
    const ci = clamp(Math.floor(p.x + HALF), 0, N - 1),
      cj = clamp(Math.floor(p.y + HALF), 0, N - 1);
    if (ok(cj * N + ci)) return cj * N + ci;
    for (let k = 1; k <= r; k++) {
      let best = -1,
        bd = Infinity;
      for (let j = Math.max(0, cj - k); j <= Math.min(N - 1, cj + k); j++)
        for (let i = Math.max(0, ci - k); i <= Math.min(N - 1, ci + k); i++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== k || !ok(j * N + i)) continue;
          const d = (i - HALF + 0.5 - p.x) ** 2 + (j - HALF + 0.5 - p.y) ** 2;
          if (d < bd) {
            bd = d;
            best = j * N + i;
          }
        }
      if (best >= 0) return best;
    }
    return -1;
  }

  // Corner points of the best way, the end last. [] = no way. The array also carries .cost (tiles, with danger).
  // danger: Float32Array, one value for each tile (1 = as bad as walking one tile more), or null.
  // through: ids of pieces the plan breaks or opens (your own people: own_gates()), and Nav.MOAT if it fills moat.
  // lean: above 1 the search hurries towards the end and may take a way that many times longer than the best at most.
  path(a, b, heavy = false, danger = null, through = [], lean = 1) {
    const way = this._find(a, b, heavy, danger, through, false, lean);
    // no way by the broken pieces alone: count the rubble at crowded corners too
    return way.length || !through.some((id) => id !== MOAT && this._rubble(id).length) ? way : this._find(a, b, heavy, danger, through, true, lean);
  }
  // Is there no way at all between these two? Two rings grow in turn, one round each end, until they touch (a way) or one is shut in (none).
  // A search with no way to find would go over the whole land and take many times as long.
  _shut(A, B) {
    const { N, T } = this,
      solid = this._solid;
    if (T < 40000 || A === B) return false;
    const RA = ++round,
      RB = ++round,
      at = [0, T],
      end = [1, T + 1],
      mine = [RA, RB];
    heapT[0] = A;
    heapT[T] = B;
    seen[A] = RA;
    seen[B] = RB;
    for (let s = 0; ; s ^= 1) {
      const me = mine[s],
        you = mine[s ^ 1];
      let i = at[s],
        n = end[s];
      for (const stop = i + 1500; i < stop; i++) {
        if (i >= n) return true;
        const t = heapT[i],
          x = t % N;
        for (let k = 0; k < 4; k++) {
          const u = k === 0 ? (x < N - 1 ? t + 1 : -1) : k === 1 ? (x > 0 ? t - 1 : -1) : k === 2 ? (t < T - N ? t + N : -1) : t - N;
          if (u < 0 || solid[u]) continue;
          const v = seen[u];
          if (v === you) return false;
          if (v !== me) {
            seen[u] = me;
            heapT[n++] = u;
          }
        }
      }
      at[s] = i;
      end[s] = n;
    }
  }
  _rubble(id) {
    if (!this._stands(id)) return [];
    if (!this._maybe.has(id)) this._maybe.set(id, this._gap(this.w.pieces.get(id)));
    return this._maybe.get(id);
  }
  _find(a, b, heavy, danger, through, rubble, lean = 1) {
    const { N, T } = this;
    const R = ++round,
      solid = this._solid,
      land = this._land || this.w.ground, // on the big land: as far as step() has come
      W = WEIGHT[heavy ? 1 : 0],
      span = this._span.size ? this._span : null,
      out = [],
      opened = [];
    out.cost = Infinity;
    if (danger && danger.length < T) danger = null;
    const lift = (t) => {
      if (solid[t]) {
        solid[t] = 0;
        opened.push(t);
      }
    }; // put back below
    for (const id of through) {
      if (id === MOAT) {
        for (let t = 0; t < T; t++) if (land[t] === G.MOAT && !this._block[t]) lift(t);
        continue;
      }
      const q = this.w.pieces.get(id);
      if (q)
        for (const t of q.tiles()) {
          if (!through.includes(this._block[t]) || !WALK[land[t]]) continue;
          const s = this._shared.get(t);
          if (!s || s.every((o) => through.includes(o))) lift(t);
        }
      if (q && q.kind === 'tower') for (const t of this._spill(q)) if (WALK[land[t]]) lift(t);
      if (rubble) for (const t of this._rubble(id)) if (WALK[land[t]]) lift(t);
    }
    const A = this.free_near(a),
      B = this.free_near(b);
    const band = this._band,
      way = this._band_is,
      piece = this._piece;
    if (A >= 0 && B >= 0 && (band !== null || !this._shut(A, B))) {
      const bx = B % N,
        by = (B / N) | 0;
      let size = 1;
      cost[A] = 0;
      from[A] = -1;
      seen[A] = R;
      heapF[0] = 0;
      heapT[0] = A;
      while (size > 0) {
        const t = heapT[0],
          lf = heapF[--size],
          lt = heapT[size];
        for (let i = 0, c; ; i = c) {
          // take the best off the heap
          c = 2 * i + 1;
          if (c < size && c + 1 < size && heapF[c + 1] < heapF[c]) c++;
          if (c >= size || heapF[c] >= lf) {
            heapF[i] = lf;
            heapT[i] = lt;
            break;
          }
          heapF[i] = heapF[c];
          heapT[i] = heapT[c];
        }
        if (done[t] === R) continue;
        done[t] = R;
        if (t === B) break;
        const x = t % N,
          g = cost[t];
        const e = x < N - 1 && !solid[t + 1],
          l = x > 0 && !solid[t - 1],
          s = t < T - N && !solid[t + N],
          n = t >= N && !solid[t - N];
        for (let k = 0; k < 8; k++) {
          let u;
          switch (
            k // corners only when both sides are free
          ) {
            case 0:
              if (!e) continue;
              u = t + 1;
              break;
            case 1:
              if (!l) continue;
              u = t - 1;
              break;
            case 2:
              if (!s) continue;
              u = t + N;
              break;
            case 3:
              if (!n) continue;
              u = t - N;
              break;
            case 4:
              if (!e || !s) continue;
              u = t + N + 1;
              break;
            case 5:
              if (!l || !s) continue;
              u = t + N - 1;
              break;
            case 6:
              if (!e || !n) continue;
              u = t - N + 1;
              break;
            default:
              if (!l || !n) continue;
              u = t - N - 1;
          }
          if (done[u] === R || (k > 3 && solid[u]) || (band !== null && piece[u] >= 0 && band[piece[u]] !== way)) continue;
          let c = span !== null && span.has(u) ? 1.2 : W[land[u]];
          if (danger !== null) c += danger[u];
          c = g + (k > 3 ? c * D2 : c);
          if (seen[u] === R && cost[u] <= c) continue;
          seen[u] = R;
          cost[u] = c;
          from[u] = t;
          const dx = Math.abs((u % N) - bx),
            dy = Math.abs(((u / N) | 0) - by),
            f = c + lean * (dx > dy ? dx + (D2 - 1) * dy : dy + (D2 - 1) * dx);
          if (size === heapF.length) heap_more();
          let i = size++;
          while (i > 0) {
            const p = (i - 1) >> 1;
            if (heapF[p] <= f) break;
            heapF[i] = heapF[p];
            heapT[i] = heapT[p];
            i = p;
          }
          heapF[i] = f;
          heapT[i] = u;
        }
      }
    }
    for (const t of opened) solid[t] = 1;
    if (A < 0 || B < 0) return out;
    if (done[B] !== R) return out;
    let step = 0;
    for (let t = B; t >= 0; t = from[t]) {
      if (from[t] < 0 || from[t] - t !== step) out.push(this.w.centre(t));
      step = from[t] - t;
    }
    out.reverse();
    if (this.w.tile(b) === B) out[out.length - 1] = V(b.x, b.y);
    out.cost = cost[B];
    return out;
  }

  // Share of full walking speed on this ground: 0 = cannot stand here.
  speed_at(p, heavy = false) {
    const t = this.w.tile(p);
    return t < 0 || this._span.has(t) ? 1 : Defs.SPEED[this.w.ground[t]][heavy ? 1 : 0];
  }

  // Every tile that can be reached on foot from p (1) without breaking anything. Movement as in path().
  flood(p) {
    const { N, T } = this;
    const on = new Uint8Array(T),
      s = this.free_near(p),
      solid = this._solid;
    if (s < 0) return on;
    const list = queue;
    let n = 1;
    list[0] = s;
    on[s] = 1;
    for (let i = 0; i < n; i++) {
      const t = list[i],
        x = t % N;
      if (x > 0 && !on[t - 1] && !solid[t - 1]) {
        on[t - 1] = 1;
        list[n++] = t - 1;
      }
      if (x < N - 1 && !on[t + 1] && !solid[t + 1]) {
        on[t + 1] = 1;
        list[n++] = t + 1;
      }
      if (t >= N && !on[t - N] && !solid[t - N]) {
        on[t - N] = 1;
        list[n++] = t - N;
      }
      if (t < T - N && !on[t + N] && !solid[t + N]) {
        on[t + N] = 1;
        list[n++] = t + N;
      }
    }
    return on;
  }

  // The land in pieces, see regions.js. Only for the big land.
  regions() {
    return (this._regions ||= new Regions(this, WEIGHT[0])).settle();
  }
  // flood(p) for the big land, kept and mended: always asked from the same p. Do not change the array.
  reach(p) {
    const R = this.regions();
    if (this._reach && this._reach_rev === R.rev && this._reach_p === p) return this._reach;
    const { N, K, of, part } = R,
      on = (this._reach ||= new Uint8Array(this.T)),
      is = (this._reach_is ||= new Uint8Array(part.length)),
      s = this.free_near(p),
      home = s < 0 ? -1 : part[of[s]];
    for (let c = 0; c < K * K; c++) {
      let same = !R.fresh.has(c);
      for (let i = c * 128, n = i + R.count[c]; i < n; i++) {
        const v = part[i] === home ? 1 : 0;
        if (is[i] !== v) {
          is[i] = v;
          same = false;
        }
      }
      if (same) continue;
      const x0 = (c % K) * 16,
        x1 = Math.min(N, x0 + 16),
        y0 = ((c / K) | 0) * 16,
        y1 = Math.min(N, y0 + 16);
      for (let y = y0; y < y1; y++) for (let t = y * N + x0, e = y * N + x1; t < e; t++) on[t] = of[t] >= 0 ? is[of[t]] : 0;
    }
    R.fresh.clear();
    this._reach_rev = R.rev;
    this._reach_p = p;
    return on;
  }
  // A way over open country on the big land: roughly first, then exactly along the rough way. open: a passage of regions.js, whose gates let them through.
  // The last few are kept until anything on the ground changes: carts and road_ahead() ask for the same ones again.
  // most: only so many pieces of the way now, null = not done yet; whoever asks next goes on from there.
  far_path(a, b, passage, lean = 1, most = 0) {
    const M = (this._far ??= { list: [] }),
      now = [this._moves, this.lite ? 0 : {}]; // _moves: every tile that changed for the ways
    if (!M.now || now.some((x, i) => x !== M.now[i])) {
      M.now = now;
      M.list.length = 0;
    }
    const is = (o) => o.passage === passage && o.lean === lean && o.a.x === a.x && o.a.y === a.y && o.b.x === b.x && o.b.y === b.y;
    let o = M.list.find(is);
    if (!o) {
      o = { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, passage, lean, way: null };
      o.it = this._far_path(o.a, o.b, passage, lean);
      M.list.push(o);
      if (M.list.length > 40) M.list.shift();
    }
    if (!o.way) {
      this.far_n = (this.far_n || 0) + 1; // how often something was really searched, for road_ahead()
      for (let n = 1; ; n++) {
        const r = o.it.next();
        if (r.done) {
          o.way = r.value;
          o.it = null;
          break;
        }
        if (n === most) return null;
      }
    }
    return o.way.map((p) => ({ x: p.x, y: p.y }));
  }
  *_far_path(a, b, passage, lean = 1) {
    const R = this.regions(),
      solid = this._solid,
      open = passage.open;
    for (const t of open.keys()) solid[t] = 0;
    const A = this.free_near(a),
      B = this.free_near(b),
      way = A >= 0 && B >= 0 && passage.at(A) === passage.at(B) ? R.rough(A, B, open) : null;
    let out = [];
    if (way) {
      // piece by piece: a stretch of the rough way at a time, of which only the first part counts, so that no corner is cut badly
      const { steps, of } = way,
        end = steps.length - 1;
      let from = a,
        i = 0;
      this._band = R.band;
      this._piece = R.of;
      for (;;) {
        const j = Math.min(end, i + 6);
        this._band_is = R.only(steps.slice(i, j + 1));
        const w = this._find(from, j === end ? b : this.w.centre(steps[j].t), false, null, [], false, lean);
        if (!w.length) {
          out = [];
          break;
        }
        if (j === end) {
          for (const p of w) join(out, p);
          break;
        }
        let k = w.length - 1,
          at = j;
        for (let h = Math.max(1, Math.ceil(w.length * 0.6)); h < w.length - 1; h++) {
          const q = of(this.w.tile(w[h]));
          let m = j;
          while (m > i && !steps[m].near.includes(q)) m--;
          if (m > i + 1) {
            k = h;
            at = m;
            break;
          }
        }
        for (let h = 0; h <= k; h++) join(out, w[h]);
        from = w[k];
        i = at;
        // a rest: the ways are as others know them meanwhile
        this._band = null;
        for (const t of open.keys()) solid[t] = 1;
        yield;
        for (const t of open.keys()) solid[t] = 0;
        this._band = R.band;
        this._piece = R.of;
      }
      this._band = null;
    }
    for (const t of open.keys()) solid[t] = 1;
    return out;
  }

  // A place at the rim of the land in this direction from which one can walk in.
  edge_start(angle) {
    const { T } = this,
      far = this.HALF - 3,
      x = Math.sin(angle),
      y = Math.cos(angle),
      k = far / Math.max(Math.abs(x), Math.abs(y)),
      rim = V(x * k, y * k);
    if (this._open_at !== this.w.ground_rev || !this._open) {
      // the widest open ground, whatever the castle looks like
      this._open_at = this.w.ground_rev;
      this._open = null;
      let most = -1;
      for (const q of [V(0, far), V(far, 0), V(0, -far), V(-far, 0)]) {
        const on = this.flood(q),
          n = on.reduce((s, v) => s + v, 0);
        if (n > most) {
          most = n;
          this._open = on;
        }
      }
    }
    let best = rim,
      bd = Infinity;
    for (let t = 0; t < T; t++) {
      if (!this._open[t]) continue;
      const c = this.w.centre(t);
      if (Math.max(Math.abs(c.x), Math.abs(c.y)) < this.HALF - 10) continue;
      const d = (c.x - rim.x) ** 2 + (c.y - rim.y) ** 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  // Standing places on a piece: [{p, y (feet, absolute height), face (angle), cover (0..1), crew (true = works the weapon)}]. Best first.
  posts(id) {
    const out = [],
      q = this.w.pieces.get(id);
    if (!q || q.dead) return out;
    const f = q.f(),
      s = q.side(),
      at = (x, z) => V(q.p.x + s.x * x + f.x * z, q.p.y + s.y * x + f.y * z);
    const post = (p, face, cover, crew = false) => out.push({ p, y: this.w.height(p) + q.h, face, cover, crew });
    const ring = (n, r, cover) => {
      for (let i = 0; i < n; i++) {
        // front first, then left and right of it
        const a = q.angle + ((TAU * ((i + 1) >> 1)) / n) * (i % 2 ? -1 : 1);
        post(V(q.p.x + Math.sin(a) * r, q.p.y + Math.cos(a) * r), Math.atan2(Math.sin(a), Math.cos(a)), cover);
      }
    };
    if (q.kind === 'wall') {
      const n = Math.max(1, Math.floor(q.w / Defs.POST_GAP)),
        near = [],
        rows = [];
      for (const o of this.w.pieces.values()) if ((o.kind === 'tower' || o.kind === 'gate') && !o.dead && o.dist(q.p) < q.w / 2 + 1) near.push(o);
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n - 0.5,
          p = at(k * q.w, q.d / 2 - 0.3);
        if (!near.some((o) => o.dist(p) < 0.2)) rows.push([Math.abs(k), p]);
      }
      rows.sort((x, y) => x[0] - y[0]);
      for (const r of rows) post(r[1], q.angle, Defs.TOP[q.top].cover);
    } else if (q.kind === 'tower') {
      const arm = Defs.ARM[arm_of(q)],
        roof = Defs.ROOF[q.roof];
      if (q.arm !== 'archers') for (let i = 0; i < arm.crew; i++) post(at((i - (arm.crew - 1) / 2) * 0.8, -0.4), q.angle, roof.cover, true);
      else ring(clamp(Defs.TOWER[q.shape].places + roof.places, 2, 8), q.radius() - 0.45, roof.cover);
    } else if (q.kind === 'gate') {
      const g = Defs.GATE[q.sub];
      for (let i = 0; i < g.places; i++) post(at(((i + 0.5) / g.places - 0.5) * (q.w - 0.4), q.d / 2 - 0.35), q.angle, g.cover);
    } else if (q.kind === 'keep') ring(Defs.KEEP.stages[q.stage - 1].places, q.radius() - 0.8, Defs.KEEP.cover);
    return out;
  }

  // Along the walkways: [{id, p, y}], first the middle of from_id, then each joint, last the middle of to_id. [] = not joined.
  top_path(from_id, to_id) {
    if (from_id === to_id) return this._stands(from_id) ? [this._spot(from_id)] : [];
    if (!this.tops.has(from_id) || !this.tops.has(to_id)) return [];
    const back = new Map([[from_id, null]]),
      list = [from_id];
    for (let i = 0; i < list.length && !back.has(to_id); i++)
      for (const l of this.tops.get(list[i]))
        if (!back.has(l.to)) {
          back.set(l.to, { from: list[i], p: l.p });
          list.push(l.to);
        }
    if (!back.has(to_id)) return [];
    const out = [this._spot(to_id)];
    for (let at = to_id; at !== from_id;) {
      const s = back.get(at);
      out.push(this._spot(at, s.p));
      at = s.from;
      if (this.w.pieces.get(at).kind === 'tower' || at === from_id) out.push(this._spot(at));
    }
    return out.reverse();
  }
  _spot(id, p) {
    const q = this.w.pieces.get(id);
    p = p || q.p;
    return { id, p, y: this.w.height(p) + q.h };
  }

  // Stairs and doors from which the top of this piece can be reached: entries of `ways`, nearest to p first.
  ways_up(id, p) {
    const on = new Set([id]);
    for (const x of on) for (const l of this.tops.get(x) || []) on.add(l.to);
    return this.ways.filter((s) => on.has(s.id)).sort((x, y) => dist(x.p, p) - dist(y.p, p));
  }
}
