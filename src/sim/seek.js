// The quickest way over the land. One search used by the battle and the enemy commander.
import { N } from './piece.js';
const T = N * N, D2 = Math.SQRT2;
const cost = new Float64Array(T), from = new Int32Array(T), seen = new Int32Array(T), done = new Int32Array(T);
let round = 0, hf = new Float64Array(8 * T), ht = new Int32Array(8 * T);

// W: what each tile costs to cross (1 or more), 0 = never. Returns tiles from a to b, or null. Corners only when both sides are free of `never`.
// least: the cheapest tile there is (1 if not known); the nearer to the truth, the fewer tiles are looked at.
export function seek(W, A, B, least = 1) {
  if (W[A] === 0 || W[B] === 0) return null;
  const R = ++round, bx = B % N, by = (B / N) | 0;
  let size = 0;
  const go = (u, t, g, len) => {
    if (done[u] === R) return;
    const c = g + len * W[u];
    if (seen[u] === R && cost[u] <= c) return;
    seen[u] = R; cost[u] = c; from[u] = t;
    const x = Math.abs(u % N - bx), y = Math.abs(((u / N) | 0) - by), f = c + least * (x > y ? x + (D2 - 1) * y : y + (D2 - 1) * x);
    let i = size++;
    while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; ht[i] = ht[p]; i = p; }
    hf[i] = f; ht[i] = u;
  };
  seen[A] = R; cost[A] = 0; from[A] = -1; hf[0] = 0; ht[0] = A; size = 1;
  while (size > 0) {
    const t = ht[0], lf = hf[--size], lt = ht[size];
    for (let i = 0, c; ; i = c) {
      c = 2 * i + 1;
      if (c >= size) { hf[i] = lf; ht[i] = lt; break; }
      if (c + 1 < size && hf[c + 1] < hf[c]) c++;
      if (hf[c] >= lf) { hf[i] = lf; ht[i] = lt; break; }
      hf[i] = hf[c]; ht[i] = ht[c];
    }
    if (done[t] === R) continue;
    done[t] = R;
    if (t === B) {
      const out = [];
      for (let k = B; k >= 0; k = from[k]) out.push(k);
      return out.reverse();
    }
    const x = t % N, g = cost[t];
    const e = x < N - 1 && W[t + 1] > 0, l = x > 0 && W[t - 1] > 0, s = t < T - N && W[t + N] > 0, n = t >= N && W[t - N] > 0;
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
const stack = new Int32Array(T);
export function patches(W, out) {
  out.fill(0);
  let id = 0;
  for (let t0 = 0; t0 < T; t0++) if (W[t0] > 0 && !out[t0]) {
    let n = 1; stack[0] = t0; out[t0] = ++id;
    while (n > 0) {
      const t = stack[--n], x = t % N;
      for (const u of [x > 0 ? t - 1 : -1, x < N - 1 ? t + 1 : -1, t - N, t + N]) if (u >= 0 && u < T && W[u] > 0 && !out[u]) { out[u] = id; stack[n++] = u; }
    }
  }
  return out;
}
