// Oak and parchment, painted once on a small canvas at the start and handed to the page's CSS. The other ages have boards and paper of their own: play/skin_age.js
//   skin()        the medieval ones, at once, at the start
//   grounds(n)    a promise of { '--oak', '--oak2', '--parch', '--torn' } for age n, painted a few rows at a time so that no picture waits
const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const vn = (x, y, px, py, s = 0) => {
  const a = Math.floor(x),
    b = Math.floor(y);
  let u = x - a,
    v = y - b;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const A = (((a % px) + px) % px) + s * 57,
    A1 = ((((a + 1) % px) + px) % px) + s * 57,
    B = ((b % py) + py) % py,
    B1 = (((b + 1) % py) + py) % py;
  const p = hash(A, B),
    q = hash(A1, B),
    r = hash(A, B1),
    t = hash(A1, B1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v;
};
const ss = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function* paint(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'),
    d = g.createImageData(w, h),
    o = [0, 0, 0];
  for (let y = 0, i = 0; y < h; y++) {
    if (!(y & 7)) yield;
    for (let x = 0; x < w; x++, i += 4) {
      f(x / w, y / h, o);
      d.data[i] = o[0];
      d.data[i + 1] = o[1];
      d.data[i + 2] = o[2];
      d.data[i + 3] = 255;
    }
  }
  g.putImageData(d, 0, 0);
  yield;
  return `url(${c.toDataURL('image/jpeg', 0.9)})`;
}
const oak = (planks, lo, hi) => (x, y, o) => {
  const r = y * planks,
    i = Math.floor(r),
    e = Math.min(r - i, 1 - (r - i)),
    k = hash(i, 7),
    warp = vn(x * 4, y * planks * 3, 4, planks * 3, 5) * 2.2;
  const g =
    vn(x * 6 + k * 6, y * planks * 13 + warp, 6, planks * 13, 1) * 0.55 +
    vn(x * 14, y * planks * 34 + warp, 14, planks * 34, 2) * 0.3 +
    vn(x * 80, y * planks * 46, 80, planks * 46, 3) * 0.15;
  const v = (0.72 + 0.42 * (g - 0.2)) * (0.88 + 0.24 * k) * (planks > 1 ? 0.42 + 0.58 * ss(0, 0.045, e) : 1);
  const t = Math.max(0, Math.min(1, g * 1.25 - 0.12));
  for (let c = 0; c < 3; c++) o[c] = (lo[c] + (hi[c] - lo[c]) * t) * v;
};
const parchment = (x, y, o) => {
  const a = vn(x * 4, y * 4, 4, 4, 1) * 0.5 + vn(x * 9, y * 9, 9, 9, 2) * 0.3 + vn(x * 21, y * 21, 21, 21, 3) * 0.2,
    f = vn(x * 190, y * 26, 190, 26, 4) * 0.5 + vn(x * 24, y * 170, 24, 170, 5) * 0.5,
    s = hash((x * 640) | 0, (y * 640) | 0) > 0.9985 ? 0.9 : 1,
    v = (0.93 + 0.1 * a + 0.045 * (f - 0.5)) * s,
    t = ss(0.25, 0.75, a);
  o[0] = (219 + 20 * t) * v;
  o[1] = (190 + 27 * t) * v;
  o[2] = (141 + 31 * t) * v;
};
// The torn edge of a parchment sheet with its shadow, as one picture for border-image: OUT px outside the sheet, IN px inside, SIDE px of edge that repeats.
// It was a filter on the page before, which the browser worked out again for every change on the sheet: a fifth of a second each time.
function* torn(paper1 = parchment, rough = 1, edge = [96, 54, 18]) {
  const OUT = 20,
    IN = 26,
    SIDE = 240,
    K = 2,
    S = OUT + IN,
    W = (S * 2 + SIDE) * K,
    c = document.createElement('canvas'),
    m = document.createElement('canvas');
  c.width = c.height = m.width = m.height = W;
  const wave = (v, e) => {
      const t = ((v - S) / SIDE) * 8; // in the middle part it comes round after SIDE, so that the pieces join
      return ((vn(t, e, 8, 9, 6) - 0.5) * 5 + (vn(t * 3, e, 24, 9, 7) - 0.5) * 2.4) * rough;
    },
    side = [0, 1, 2, 3].map((e) => Float32Array.from({ length: W }, (_, i) => OUT + wave((i + 0.5) / K, e))),
    x = c.getContext('2d'),
    y = m.getContext('2d'),
    d = y.createImageData(W, W),
    o = [0, 0, 0];
  for (let j = 0, i = 0; j < W; j++) {
    if (!(j & 7)) yield;
    for (let q = 0; q < W; q++, i += 4) {
      const a = Math.min((q + 0.5) / K - side[0][j], (W - q - 0.5) / K - side[1][j]),
        b = Math.min((j + 0.5) / K - side[2][q], (W - j - 0.5) / K - side[3][q]),
        // how far in from the edge, the corners a little round
        e = a < 4 && b < 4 ? 4 - Math.hypot(4 - a, 4 - b) : Math.min(a, b);
      if (e < -0.5) continue;
      const cover = ss(-0.5, 0.5, e),
        paper = 1 - ss(9, 15, e), // farther in the sheet's own ground shows
        dark = Math.min(0.92, 0.62 * Math.pow(Math.max(0, 1 - e / 15), 1.7) + 0.5 * Math.max(0, 1 - e / 2.6));
      paper1((q / K / 420) % 1, (j / K / 420) % 1, o);
      const al = paper + (1 - paper) * dark;
      for (let k = 0; k < 3; k++) d.data[i + k] = (o[k] * paper * (1 - dark) + edge[k] * dark) / Math.max(al, 1e-3);
      d.data[i + 3] = 255 * cover * al;
    }
  }
  y.putImageData(d, 0, 0);
  // the shadow of the whole sheet: a full shape, far off, only its shadow is kept
  const f = document.createElement('canvas');
  f.width = f.height = W;
  const g = f.getContext('2d');
  g.shadowColor = 'rgba(14,6,0,.55)';
  g.shadowBlur = 11 * K;
  g.shadowOffsetX = W * 2;
  g.shadowOffsetY = 6 * K;
  g.fillRect(OUT * K - W * 2, OUT * K, W - 2 * OUT * K, W - 2 * OUT * K);
  // not under the sheet itself: its ground lies below this picture
  g.shadowColor = 'transparent';
  g.globalCompositeOperation = 'destination-out';
  g.fillRect((OUT + 4) * K, (OUT + 4) * K, W - 2 * (OUT + 4) * K, W - 2 * (OUT + 4) * K);
  x.drawImage(f, 0, 0);
  x.drawImage(m, 0, 0);
  return `url(${c.toDataURL('image/png')}) ${S * K} / ${S}px / ${OUT}px round`;
}
// ---- the boards and papers of later ages. Each is no lighter (boards) and no darker (papers) than the medieval one, so words on it stay as easy to read
// a sheet of iron: a fine grain, long scratches, a little rust at the seams
const iron = (seams, lo, hi) => (x, y, o) => {
  const g = vn(x * 420, y * 230, 420, 230, 1) * 0.25 + vn(x * 7, y * 4, 7, 4, 2) * 0.55 + vn(x * 6, y * 160, 6, 160, 3) * 0.2,
    r = y * seams,
    e = seams > 1 ? Math.min(r % 1, 1 - (r % 1)) : 1,
    v = (0.7 + 0.5 * g) * (0.5 + 0.5 * ss(0, 0.03, e)),
    u = ss(0.62, 0.85, vn(x * 11, y * 7, 11, 7, 4)) * 0.3 * (1 - ss(0.02, 0.2, e));
  for (let c = 0; c < 3; c++) o[c] = (lo[c] + (hi[c] - lo[c]) * g) * v * (1 + u * [1.3, 0.1, -0.5][c]);
};
// tent cloth: threads over and under, worn in places
const canvas = (n, lo, hi) => (x, y, o) => {
  const a = Math.abs(Math.sin(x * Math.PI * n)),
    b = Math.abs(Math.sin(y * Math.PI * n * 0.53)),
    k = (((x * n) | 0) + ((y * n * 0.53) | 0)) & 1 ? a : b,
    g = vn(x * 5, y * 3, 5, 3, 1) * 0.6 + vn(x * 60, y * 40, 60, 40, 2) * 0.4,
    v = 0.74 + 0.16 * k + 0.2 * g;
  for (let c = 0; c < 3; c++) o[c] = (lo[c] + (hi[c] - lo[c]) * g) * v;
};
// paper: how it is made decides the lines in it. laid: fine ribs and a few wide ones · ledger: ruled in pale blue · typed: thin, grey, with fibres
const paper = (kind, lo, hi) => (x, y, o) => {
  const a = vn(x * 3, y * 3, 3, 3, 1) * 0.62 + vn((x + y) * 7, (y - x) * 7, 7, 7, 3) * 0.26 + vn(x * 83, y * 79, 83, 79, 8) * 0.12,
    f = vn(x * 190, y * 26, 190, 26, 4) - 0.5,
    t = ss(0.2, 0.8, a);
  let v = 0.97 + 0.03 * a + 0.025 * f,
    blue = 0;
  if (kind === 'laid') v *= 1 - 0.022 * (0.5 + 0.5 * Math.cos(y * 2 * Math.PI * 105)) - 0.03 * ss(0.94, 1, Math.cos(x * 2 * Math.PI * 7));
  else if (kind === 'ledger') blue = ss(0.985, 1, Math.cos(y * 2 * Math.PI * 14));
  else if (hash((x * 420) | 0, (y * 640) | 0) > 0.9975) v *= 0.93;
  for (let c = 0; c < 3; c++) o[c] = (lo[c] + (hi[c] - lo[c]) * t) * v * (1 - blue * [0.13, 0.07, 0.01][c]);
};
const laid = paper('laid', [232, 222, 196], [243, 235, 213]),
  ledger = paper('ledger', [229, 225, 202], [238, 234, 212]),
  typed = paper('typed', [219, 213, 191], [229, 223, 202]),
  flat = (a, b) => `linear-gradient(${a},${b})`,
  line = (c) => `linear-gradient(${c},${c}) 1 / 1px / 0 stretch`;
const GROUNDS = {
  1: () => [
    paint(900, 480, oak(6, [34, 19, 9], [104, 63, 33])),
    paint(600, 120, oak(1, [70, 42, 21], [150, 97, 54])),
    paint(640, 640, parchment),
    torn(),
  ],
  2: () => [
    paint(900, 480, oak(4, [22, 13, 9], [78, 46, 31])),
    paint(600, 120, oak(1, [44, 27, 20], [112, 72, 52])),
    paint(640, 640, laid),
    torn(laid, 0.45, [70, 62, 50]),
  ],
  3: () => [
    paint(900, 480, iron(3, [22, 24, 27], [70, 74, 80])),
    paint(600, 120, iron(1, [38, 41, 46], [92, 97, 104])),
    paint(640, 640, ledger),
    torn(ledger, 0.12, [66, 58, 44]),
  ],
  4: () => [
    paint(900, 480, canvas(150, [38, 41, 22], [74, 78, 44])),
    paint(600, 120, canvas(100, [52, 56, 32], [92, 96, 56])),
    paint(640, 640, typed),
    torn(typed, 0.2, [60, 60, 44]),
  ],
  5: () => [flat('#28323b', '#28323b'), flat('#3f4d59', '#33404b'), flat('#fbfcfd', '#fbfcfd'), line('rgba(40,60,80,.35)')],
  6: () => [flat('#0d171b', '#0d171b'), flat('#1c3036', '#13242a'), flat('#101d22', '#101d22'), line('rgba(79,214,208,.55)')],
  7: () => [flat('#0a0b12', '#0a0b12'), flat('#1b1d2b', '#121420'), flat('#0e0f18', '#0e0f18'), line('rgba(255,255,255,.55)')],
};
const NAMES = ['--oak', '--oak2', '--parch', '--torn'],
  done = new Map();
const now = (g) => {
  if (typeof g === 'string') return g;
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};
const put = (n, L) => {
  const o = Object.fromEntries(NAMES.map((k, i) => [k, L[i]]));
  done.set(n, o);
  return o;
};
export function skin() {
  const o = put(1, GROUNDS[1]().map(now));
  for (const k of NAMES) document.documentElement.style.setProperty(k, o[k]);
}
export async function grounds(n) {
  if (done.has(n)) return done.get(n);
  const out = [];
  for (const g of GROUNDS[n]()) {
    if (typeof g === 'string') {
      out.push(g);
      continue;
    }
    for (let r; ;) {
      const t = performance.now();
      do r = g.next();
      while (!r.done && performance.now() - t < 3);
      if (r.done) {
        out.push(r.value);
        const i = new Image(); // unpacked before the page needs it
        i.src = r.value.slice(4, r.value.indexOf(')'));
        await i.decode().catch(() => {});
        break;
      }
      await new Promise((f) => setTimeout(f, 12));
    }
  }
  return put(n, out);
}
