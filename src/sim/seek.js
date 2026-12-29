// The quickest way over the land. One search used by the battle and the enemy commander.
import { N } from './piece.js';
const D2 = Math.SQRT2;
// made at the first search: this file may be read before piece.js is
let T = 0,
  round = 0,
  cost,
  from,
  seen,
  done,
  stack,
  hf,
  ht;
function room() {
  T = N * N;
  cost = new Float64Array(T);
  from = new Int32Array(T);
  seen = new Int32Array(T);
  done = new Int32Array(T);
  stack = new Int32Array(T);
  hf = new Float64Array(8 * T);
  ht = new Int32Array(8 * T);
}

// W: what each tile costs to cross (1 or more), 0 = never. Returns tiles from a to b, or null. Corners only when both sides are free of `never`.
// least: the cheapest tile there is (1 if not known); the nearer to the truth, the fewer tiles are looked at.
export function seek(W, A, B, least = 1) {
  if (!T) room();
  if (W[A] === 0 || W[B] === 0) return null;
  const R = ++round,
    bx = B % N,
    by = (B / N) | 0;
  let size = 0;
  const go = (u, t, g, len) => {
    if (done[u] === R) return;
    const c = g + len * W[u];
    if (seen[u] === R && cost[u] <= c) return;
    seen[u] = R;
    cost[u] = c;
    from[u] = t;
    const x = Math.abs((u % N) - bx),
      y = Math.abs(((u / N) | 0) - by),
      f = c + least * (x > y ? x + (D2 - 1) * y : y + (D2 - 1) * x);
    let i = size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hf[p] <= f) break;
      hf[i] = hf[p];
      ht[i] = ht[p];
      i = p;
    }
    hf[i] = f;
    ht[i] = u;
  };
  seen[A] = R;
  cost[A] = 0;
  from[A] = -1;
  hf[0] = 0;
  ht[0] = A;
  size = 1;
  while (size > 0) {
    const t = ht[0],
      lf = hf[--size],
      lt = ht[size];
    for (let i = 0, c; ; i = c) {
      c = 2 * i + 1;
      if (c >= size) {
        hf[i] = lf;
        ht[i] = lt;
        break;
      }
      if (c + 1 < size && hf[c + 1] < hf[c]) c++;
      if (hf[c] >= lf) {
        hf[i] = lf;
        ht[i] = lt;
        break;
      }
      hf[i] = hf[c];
      ht[i] = ht[c];
    }
    if (done[t] === R) continue;
    done[t] = R;
    if (t === B) {
      const out = [];
      for (let k = B; k >= 0; k = from[k]) out.push(k);
      return out.reverse();
    }
    const x = t % N,
      g = cost[t];
    const e = x < N - 1 && W[t + 1] > 0,
      l = x > 0 && W[t - 1] > 0,
      s = t < T - N && W[t + N] > 0,
      n = t >= N && W[t - N] > 0;
    if (e) go(t + 1, t, g, 1);
    if (l) go(t - 1, t, g, 1);
    if (s) go(t + N, t, g, 1);
    if (n) go(t - N, t, g, 1);
    if (e && s && W[t + N + 1] > 0) go(t + N + 1, t, g, D2);
    if (l && s && W[t + N - 1] > 0) go(t + N - 1, t, g, D2);
    if (e && n && W[t - N + 1] > 0) go(t - N + 1, t, g, D2);
    if (l && n && W[t - N - 1] > 0) go(t - N - 1, t, g, D2);
  }
  return null;
}

// Numbers every patch of free tiles that hang together, so 'no way there' costs nothing to know.
export function patches(W, out) {
  if (!T) room();
  out.fill(0);
  let id = 0;
  for (let t0 = 0; t0 < T; t0++)
    if (W[t0] > 0 && !out[t0]) {
      let n = 1;
      stack[0] = t0;
      out[t0] = ++id;
      while (n > 0) {
        const t = stack[--n],
          x = t % N;
        for (const u of [x > 0 ? t - 1 : -1, x < N - 1 ? t + 1 : -1, t - N, t + N])
          if (u >= 0 && u < T && W[u] > 0 && !out[u]) {
            out[u] = id;
            stack[n++] = u;
          }
      }
    }
  return out;
}

// ---------------------------------------------------------------- the big land: a search that is done in slices
// The cheapest line for a new road from tile A to tile B, inside a box round both. price(t): what this tile costs, 0 = never. low: the cheapest there is.
// run(n) goes on until n tiles have been looked at since the beginning, so n alone says how far it is: a save keeps n and nothing else.
export class LineSearch {
  constructor(size, A, B, price, low = 0.5, margin = 50) {
    const ax = A % size,
      ay = (A / size) | 0,
      bx = B % size,
      by = (B / size) | 0,
      m = Math.max(margin, Math.round(0.4 * Math.hypot(ax - bx, ay - by)));
    this.size = size;
    this.x0 = Math.max(0, Math.min(ax, bx) - m);
    this.y0 = Math.max(0, Math.min(ay, by) - m);
    this.w = Math.min(size - 1, Math.max(ax, bx) + m) - this.x0 + 1;
    this.h = Math.min(size - 1, Math.max(ay, by) + m) - this.y0 + 1;
    const T = this.w * this.h;
    this.price = price;
    this.low = low;
    this.cost = new Float32Array(T).fill(Infinity);
    this.from = new Int32Array(T).fill(-1);
    this.done = new Uint8Array(T);
    this.is = new Float32Array(T).fill(-1); // prices asked so far
    this.F = [];
    this.H = [];
    this.n = 0; // tiles looked at
    this.way = undefined; // undefined = still searching, null = there is none, else tiles from A to B
    this.A = this._in(A);
    this.B = this._in(B);
    this.bx = this.B % this.w;
    this.by = (this.B / this.w) | 0;
    this.is[this.A] = this.is[this.B] = 1; // the ends are where a place's road begins, whatever lies there
    this.cost[this.A] = 0;
    this._push(0, this.A);
  }
  _in(t) {
    return (((t / this.size) | 0) - this.y0) * this.w + (t % this.size) - this.x0;
  }
  _out(i) {
    return (((i / this.w) | 0) + this.y0) * this.size + (i % this.w) + this.x0;
  }
  _price(i) {
    const v = this.is[i];
    return v >= 0 ? v : (this.is[i] = this.price(this._out(i)));
  }
  _push(f, t) {
    const { F, H } = this;
    let i = F.length;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (F[p] <= f) break;
      F[i] = F[p];
      H[i] = H[p];
      i = p;
    }
    F[i] = f;
    H[i] = t;
  }
  _pop() {
    const { F, H } = this,
      top = H[0],
      f = F.pop(),
      t = H.pop(),
      n = F.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c + 1 < n && F[c + 1] < F[c]) c++;
      if (c >= n || F[c] >= f) break;
      F[i] = F[c];
      H[i] = H[c];
      i = c;
    }
    F[i] = f;
    H[i] = t;
    return top;
  }
  run(until = Infinity) {
    const { w, h, cost, from, done, bx, by, low } = this;
    while (this.way === undefined && this.n < until) {
      if (!this.F.length) {
        this.way = null;
        break;
      }
      const t = this._pop();
      if (done[t]) continue;
      done[t] = 1;
      this.n++;
      if (t === this.B) {
        const out = [];
        for (let k = t; k >= 0; k = from[k]) out.push(this._out(k));
        this.way = out.reverse();
        break;
      }
      const x = t % w,
        y = (t / w) | 0,
        here = this._price(t);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
          const u = t + dy * w + dx;
          if (done[u]) continue;
          const p = this._price(u);
          if (!p || (dx && dy && (!this._price(t + dx) || !this._price(t + dy * w)))) continue;
          const g = cost[t] + (here + p) * (dx && dy ? D2 / 2 : 0.5);
          if (g >= cost[u]) continue;
          cost[u] = g;
          from[u] = t;
          const ex = Math.abs(x + dx - bx),
            ey = Math.abs(y + dy - by);
          this._push(g + low * (ex > ey ? ex + (D2 - 1) * ey : ey + (D2 - 1) * ex), u);
        }
    }
    if (this.way !== undefined) this.cost = this.from = this.done = this.is = this.F = this.H = null;
    return this;
  }
}
