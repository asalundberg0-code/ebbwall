// The big land in squares of 16 tiles, each cut into the pieces one can walk about in. It answers "can one get there at all?" at once,
// and finds the rough way first, so that the exact search only looks along it. Mended square by square when something is built or falls.
// Everything here follows from the land as it stands (never from what it was before), so none of it is saved.
const SQ = 16,
  MOST = 128; // no square can hold more pieces than this
const D2 = Math.SQRT2 - 1;

export class Regions {
  constructor(nav, weight) {
    const N = (this.N = nav.N),
      K = (this.K = Math.ceil(N / SQ));
    this.nav = nav;
    this.weight = weight;
    this.of = new Int32Array(N * N).fill(-1); // tile -> its piece, -1 = nobody walks there
    this.rep = new Int32Array(K * K * MOST); // a tile near the middle of the piece
    this.slow = new Float64Array(K * K * MOST); // what a tile of it costs to cross
    this.count = new Uint8Array(K * K);
    this.near = new Array(K * K * MOST).fill(null); // piece -> the pieces beside it
    this.part = new Int32Array(K * K * MOST); // piece -> which connected part of the land it belongs to
    this.root = new Int32Array(0);
    this.list = new Int32Array(SQ * SQ);
    this.cost = new Float64Array(K * K * MOST + 4096);
    this.from = new Int32Array(K * K * MOST + 4096);
    this.seen = new Int32Array(K * K * MOST + 4096);
    this.done = new Int32Array(K * K * MOST + 4096);
    this.band = new Int32Array(K * K * MOST); // pieces the exact search may enter: those with the number of this search
    this.turn = 0;
    this.dirty = new Set();
    for (let c = 0; c < K * K; c++) this.dirty.add(c);
    this.rev = 0;
    this.fresh = new Set(); // squares cut anew since reach() looked last
  }
  touch(t) {
    this.dirty.add(((t / this.N / SQ) | 0) * this.K + (((t % this.N) / SQ) | 0));
  }
  settle() {
    if (!this.dirty.size) return this;
    const K = this.K,
      join = new Set();
    for (const c of this.dirty) {
      this.cut(c);
      this.fresh.add(c);
      join.add(c);
      if (c % K) join.add(c - 1);
      if (c % K < K - 1) join.add(c + 1);
      if (c >= K) join.add(c - K);
      if (c < K * K - K) join.add(c + K);
    }
    this.dirty.clear();
    for (const c of join) this.join(c);
    this.parts();
    this.rev++;
    return this;
  }
  cut(c) {
    const { N, K, of, list, weight } = this,
      solid = this.nav._solid,
      land = this.nav._land || this.nav.w.ground,
      x0 = (c % K) * SQ,
      y0 = ((c / K) | 0) * SQ,
      x1 = Math.min(N, x0 + SQ),
      y1 = Math.min(N, y0 + SQ);
    for (let y = y0; y < y1; y++) of.fill(-1, y * N + x0, y * N + x1);
    let k = 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const s = y * N + x;
        if (solid[s] || of[s] >= 0) continue;
        const id = c * MOST + k++;
        let n = 1,
          w = 0,
          sx = 0,
          sy = 0;
        list[0] = s;
        of[s] = id;
        for (let i = 0; i < n; i++) {
          const t = list[i],
            a = t % N,
            b = (t / N) | 0;
          w += weight[land[t]];
          sx += a;
          sy += b;
          if (a + 1 < x1 && !solid[t + 1] && of[t + 1] < 0) of[(list[n++] = t + 1)] = id;
          if (a > x0 && !solid[t - 1] && of[t - 1] < 0) of[(list[n++] = t - 1)] = id;
          if (b + 1 < y1 && !solid[t + N] && of[t + N] < 0) of[(list[n++] = t + N)] = id;
          if (b > y0 && !solid[t - N] && of[t - N] < 0) of[(list[n++] = t - N)] = id;
        }
        sx /= n;
        sy /= n;
        let best = s,
          bd = Infinity;
        for (let i = 0; i < n; i++) {
          const t = list[i],
            d = (t % N) - sx,
            e = ((t / N) | 0) - sy,
            v = d * d + e * e;
          if (v < bd) {
            bd = v;
            best = t;
          }
        }
        this.rep[id] = best;
        this.slow[id] = w / n;
      }
    this.count[c] = k;
  }
  join(c) {
    const { N, K, of } = this,
      x0 = (c % K) * SQ,
      y0 = ((c / K) | 0) * SQ,
      x1 = Math.min(N, x0 + SQ),
      y1 = Math.min(N, y0 + SQ),
      n = this.count[c],
      L = [];
    for (let i = 0; i < n; i++) L.push([]);
    const pair = (t, u) => {
      const a = of[t],
        b = of[u];
      if (a < 0 || b < 0) return;
      const l = L[a - c * MOST];
      if (!l.includes(b)) l.push(b);
    };
    for (let y = y0; y < y1; y++) {
      if (x1 < N) pair(y * N + x1 - 1, y * N + x1);
      if (x0 > 0) pair(y * N + x0, y * N + x0 - 1);
    }
    for (let x = x0; x < x1; x++) {
      if (y1 < N) pair((y1 - 1) * N + x, y1 * N + x);
      if (y0 > 0) pair(y0 * N + x, (y0 - 1) * N + x);
    }
    for (let i = 0; i < n; i++) this.near[c * MOST + i] = L[i];
  }
  parts() {
    const { K, near, part, count, from: list } = this;
    for (let c = 0; c < K * K; c++) for (let i = 0; i < count[c]; i++) part[c * MOST + i] = -1;
    let k = 0;
    for (let c = 0; c < K * K; c++)
      for (let i = 0; i < count[c]; i++) {
        const s = c * MOST + i;
        if (part[s] >= 0) continue;
        let n = 1;
        list[0] = s;
        part[s] = k;
        for (let j = 0; j < n; j++)
          for (const u of near[list[j]])
            if (part[u] < 0) {
              part[u] = k;
              list[n++] = u;
            }
        k++;
      }
    this.parts_n = k;
  }

  // Whose gates open: { t: the tiles that open }. Two spots are connected when at() is the same for both; -1 = nobody stands there.
  passage(tiles) {
    this.settle();
    const { N, of, part } = this,
      open = new Map(),
      up = new Int32Array(this.parts_n + tiles.length);
    for (let i = 0; i < up.length; i++) up[i] = i;
    for (const t of tiles) if (!open.has(t)) open.set(t, this.parts_n + open.size);
    const top = (i) => {
        while (up[i] !== i) i = up[i] = up[up[i]];
        return i;
      },
      node = (t) => (of[t] >= 0 ? part[of[t]] : (open.get(t) ?? -1));
    for (const [t, i] of open) {
      const x = t % N;
      for (const u of [x + 1 < N ? t + 1 : -1, x ? t - 1 : -1, t + N < N * N ? t + N : -1, t - N]) {
        const j = u < 0 ? -1 : node(u);
        if (j >= 0) up[top(i)] = top(j);
      }
    }
    return {
      open,
      at: (t) => {
        const i = t < 0 ? -1 : node(t);
        return i < 0 ? -1 : top(i);
      },
    };
  }

  // The rough way from tile A to tile B, through the open tiles of a passage: {steps, of(t)}, null = there is none.
  // steps: {near: the piece itself and those beside it, t: a tile of it}, from A to B. of(t) = the piece of a tile.
  rough(A, B, open) {
    this.settle();
    const { N, of, rep, slow, near, cost, from, seen, done } = this,
      base = this.near.length;
    // a gate joins the pieces it touches: every group of open tiles is one more piece
    const beside = new Map(),
      groups = [],
      group = new Map();
    for (const s of open.keys()) {
      if (group.has(s)) continue;
      const g = { id: base + groups.length, t: s, to: [] },
        list = [s];
      groups.push(g);
      group.set(s, g.id);
      for (let i = 0; i < list.length; i++) {
        const t = list[i],
          x = t % N;
        for (const u of [x + 1 < N ? t + 1 : -1, x ? t - 1 : -1, t + N < N * N ? t + N : -1, t - N]) {
          if (u < 0) continue;
          if (of[u] >= 0) {
            if (!g.to.includes(of[u])) g.to.push(of[u]);
          } else if (open.has(u) && !group.has(u)) {
            group.set(u, g.id);
            list.push(u);
          }
        }
      }
      for (const r of g.to) beside.has(r) ? beside.get(r).push(g.id) : beside.set(r, [g.id]);
    }
    if (groups.length > 4096) return null;
    const node = (t) => (of[t] >= 0 ? of[t] : (group.get(t) ?? -1)),
      a = node(A),
      b = node(B);
    if (a < 0 || b < 0) return null;
    const R = ++this.turn,
      spot = (i) => (i === a ? A : i === b ? B : i >= base ? groups[i - base].t : rep[i]),
      pace = (i) => (i >= base ? 1 : slow[i]),
      far = (i, j) => {
        const p = spot(i),
          q = spot(j),
          dx = Math.abs((p % N) - (q % N)),
          dy = Math.abs(((p / N) | 0) - ((q / N) | 0));
        return dx > dy ? dx + D2 * dy : dy + D2 * dx;
      };
    const heap = [],
      F = [];
    const push = (f, i) => {
      let k = heap.length;
      heap.push(i);
      F.push(f);
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (F[p] <= f) break;
        F[k] = F[p];
        heap[k] = heap[p];
        k = p;
      }
      F[k] = f;
      heap[k] = i;
    };
    const pop = () => {
      const r = heap[0],
        f = F.pop(),
        i = heap.pop(),
        n = heap.length;
      if (n) {
        let k = 0;
        for (;;) {
          let c = 2 * k + 1;
          if (c >= n) break;
          if (c + 1 < n && F[c + 1] < F[c]) c++;
          if (F[c] >= f) break;
          F[k] = F[c];
          heap[k] = heap[c];
          k = c;
        }
        F[k] = f;
        heap[k] = i;
      }
      return r;
    };
    cost[a] = 0;
    from[a] = -1;
    seen[a] = R;
    push(far(a, b), a);
    while (heap.length) {
      const i = pop();
      if (done[i] === R) continue;
      done[i] = R;
      if (i === b) break;
      const step = (j) => {
        if (done[j] === R) return;
        const g = cost[i] + (far(i, j) * (pace(i) + pace(j))) / 2;
        if (seen[j] === R && cost[j] <= g) return;
        seen[j] = R;
        cost[j] = g;
        from[j] = i;
        push(g + far(j, b), j);
      };
      if (i >= base) for (const j of groups[i - base].to) step(j);
      else {
        for (const j of near[i]) step(j);
        const l = beside.get(i);
        if (l) for (const j of l) step(j);
      }
    }
    if (done[b] !== R) return null;
    const steps = [];
    for (let i = b; i >= 0; i = from[i])
      steps.push({ near: i >= base ? [i, ...groups[i - base].to] : [i, ...near[i], ...(beside.get(i) || [])], t: spot(i) });
    return { steps: steps.reverse(), of: node };
  }
  // The exact search may only go into the pieces of these steps. Gives the mark they have in `band`.
  only(steps) {
    const R = ++this.turn,
      base = this.near.length;
    for (const s of steps) for (const i of s.near) if (i < base) this.band[i] = R;
    return R;
  }

  // How many rings round p one has to go to find a tile that `ok` likes; far + 1 = there is none. ok must say the same for all tiles of a piece.
  closest(p, ok, far) {
    this.settle();
    const { N, K, rep, count, of } = this,
      H = N / 2,
      px = Math.floor(p.x + H),
      py = Math.floor(p.y + H),
      list = [];
    for (let c = 0; c < K * K; c++) {
      const x0 = (c % K) * SQ,
        y0 = ((c / K) | 0) * SQ,
        d = Math.max(x0 - px, px - x0 - SQ + 1, y0 - py, py - y0 - SQ + 1, 0);
      if (d <= far) for (let i = c * MOST, e = i + count[c]; i < e; i++) if (ok(rep[i])) list.push([d, i, x0, y0]);
    }
    list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let r = far + 1;
    for (const [d, i, x0, y0] of list) {
      if (d >= r) break;
      for (let y = y0, y1 = Math.min(N, y0 + SQ); y < y1; y++)
        for (let x = x0, x1 = Math.min(N, x0 + SQ); x < x1; x++)
          if (of[y * N + x] === i) r = Math.min(r, Math.max(Math.abs(x - px), Math.abs(y - py)));
    }
    return r;
  }
}
