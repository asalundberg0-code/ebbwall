// What makes a face: a plain small object that goes into a save as it is. No page, no clock, no chance of its own: the same seed gives the same person.
// { v:1, n:[16 numbers 0..1], hm, hf, beard, iris, mark, s }   Age, mood, clothes and sickness are not in here: the painter (src/ui/faces.js) gets them each time.
export const N = { width: 0, length: 1, jaw: 2, chin: 3, cheek: 4, brow: 5, eyes: 6, gap: 7, nose: 8, hook: 9, wide: 10, lips: 11, skin: 12, tone: 13, curl: 14, build: 15 };
export const NUMBERS = Object.keys(N);
export const HAIR = { m: ['crop', 'bowl', 'back', 'long', 'curls', 'locks'], f: ['braids', 'loose', 'wreath', 'parted', 'curls', 'locks'] };
export const BEARD = ['none', 'stubble', 'short', 'full', 'long', 'moustache', 'goatee', 'fork'];
export const EYES = ['grey', 'blue', 'green', 'hazel', 'brown', 'dark'];
export const MARKS = ['', 'mole', 'scar', 'freckles', 'crooked', 'gap', 'port'];

const mix32 = h => { h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
// any plain value to a whole number: the order of the keys of an object does not matter
export function hash(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return mix32((Math.floor(v) ^ Math.floor((v % 1) * 1e9)) + 0x9e3779b9 | 0);
  if (v && typeof v === 'object') { let h = 17; for (const k of Object.keys(v).sort()) h = mix32(Math.imul(h, 31) + hash(k) + hash(v[k]) | 0); return h; }
  const s = String(v); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return mix32(h | 0);
}
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clip = x => Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000;
// spread: more in the middle than a flat chance, but strong features are common enough that people differ
const spread = r => { const a = r(), b = r(); return clip(r() < 0.45 ? a : 0.5 + (a + b - 1) * 0.62); };
const one = (r, l, w) => { let t = 0; for (const x of w) t += x; t *= r(); for (let i = 0; i < l.length; i++) if ((t -= w[i]) < 0) return l[i]; return l[l.length - 1]; };

// hair colour (tone): 0 black .. .35 brown .. .6 fair .. .78 flaxen .. .8 to 1 red. Skin: 0 pale .. 1 dark; most people of this land are pale to olive.
function make(r) {
  const n = NUMBERS.map(() => spread(r)), dark = r();
  n[N.skin] = clip(dark < 0.72 ? r() * 0.42 : dark < 0.9 ? 0.4 + r() * 0.28 : 0.68 + r() * 0.32);
  n[N.tone] = clip(n[N.skin] > 0.62 ? r() * 0.16 : r() < 0.15 ? 0.8 + r() * 0.2 : Math.pow(r(), 0.85) * 0.78);
  n[N.curl] = clip(n[N.skin] > 0.68 ? 0.55 + r() * 0.45 : r() < 0.5 ? r() * 0.3 : r());
  return { v: 1, n, hm: Math.floor(r() * 6), hf: Math.floor(r() * 6), beard: one(r, BEARD, [3.4, 2, 2.6, 2.4, 1, 1.6, 1.2, 0.5]), iris: eyes_for(r, n[N.skin]), mark: one(r, MARKS, [5, 0.8, 0.7, 1.2, 0.8, 0.5, 0.25]), s: Math.floor(r() * 1000) };
}
const eyes_for = (r, skin) => one(r, EYES, skin > 0.62 ? [0, 0, 0.1, 0.5, 2, 4] : skin > 0.4 ? [0.5, 0.5, 1, 2, 3, 2] : [2, 2.4, 1.3, 1.6, 2, 0.6]);

// face(7), face('Agnes'), or face({nose:.9, hook:1, hair..}) : a seed, or the numbers you care about (the others come from o.seed)
export function face(seed = 0, more) {
  if (is_face(seed) && !more) return seed;
  if (seed && typeof seed === 'object' && !is_face(seed) && Number.isInteger(seed.skin) && Number.isInteger(seed.cut)) return from_marks(seed);
  if (seed && typeof seed === 'object' && !is_face(seed) && NUMBERS.some(k => k in seed) && ('from' in seed || Object.values(seed).some(v => typeof v === 'number' && v % 1))) { more = seed; seed = seed.from ?? hash(seed); }
  const f = is_face(seed) ? { ...seed, n: [...seed.n] } : make(rng(hash(seed)));
  for (const k in more || {}) if (k in N) f.n[N[k]] = clip(+more[k] || 0); else if (['hm', 'hf', 'beard', 'iris', 'mark', 's'].includes(k)) f[k] = more[k];
  return f;
}
// the short list of marks that the rules of people used before: {skin 0-3, hair 0-5, eyes 0-3, nose 0-4, jaw 0-3, brow 0-2, cut, beard, mark, seed}
const from_marks = m => { const f = make(rng(hash(m.seed || 0))), w = [f.n[N.nose], f.n[N.jaw], f.n[N.brow]], put = (k, i, of, own) => { f.n[N[k]] = clip(((+i || 0) + 0.2 + 0.6 * own) / of); };
  put('nose', m.nose, 5, w[0]); put('hook', ((+m.nose || 0) * 2) % 5, 5, w[1]); put('jaw', m.jaw, 4, w[1]); put('brow', m.brow, 3, w[2]); f.n[N.skin] = [0.08, 0.24, 0.5, 0.85][m.skin] ?? 0.2; f.n[N.tone] = [0.04, 0.24, 0.42, 0.6, 0.76, 0.92][m.hair] ?? 0.3;
  f.iris = ['blue', 'grey', 'green', 'brown'][m.eyes] || 'brown'; f.hm = f.hf = (+m.cut || 0) % 6; f.beard = ['none', 'stubble', 'short', 'full', 'moustache'][m.beard] || 'none'; f.mark = ['', 'mole', 'scar', 'freckles', 'crooked'][m.mark] || ''; return f; };
export const is_face = f => !!f && typeof f === 'object' && Array.isArray(f.n) && f.n.length === NUMBERS.length && f.n.every(Number.isFinite);

// The nth child of two people. Each feature comes mostly from one of them, so that you can say "her father's nose". The same parents and n give the same child.
export function child_face(a, b, n = 0) {
  a = face(a ?? 1); b = b ? face(b) : make(rng(hash(a) ^ 0x51f15e)); const r = rng(mix32(hash(a) ^ Math.imul(hash(b), 3) ^ Math.imul(n + 1, 0x9e3779b1)));
  const f = { v: 1, n: [], hm: 0, hf: 0, beard: '', iris: '', mark: '', s: Math.floor(r() * 1000) };
  // the strongest feature of each parent goes on more often than not: that is what people notice
  const strong = p => p.n.map((v, i) => [Math.abs(v - 0.5), i]).filter(x => x[1] < 12).sort((x, y) => y[0] - x[0]).slice(0, 3).map(x => x[1]), sa = strong(a), sb = strong(b);
  for (let i = 0; i < NUMBERS.length; i++) {
    let t = r() < 0.5 ? 0.1 + r() * 0.12 : 0.78 + r() * 0.12;
    if (sa.includes(i) && !sb.includes(i) && r() < 0.7) t = 0.08; else if (sb.includes(i) && !sa.includes(i) && r() < 0.7) t = 0.92;
    if (i === N.skin) t = 0.3 + r() * 0.4;
    f.n[i] = clip(a.n[i] + (b.n[i] - a.n[i]) * t + (r() - 0.5) * (i === N.skin ? 0.04 : 0.1));
  }
  // hair: dark wins more often; red hides in fair people and comes back
  const x = a.n[N.tone], y = b.n[N.tone], lo = Math.min(x, y), hi = Math.max(x, y);
  f.n[N.tone] = clip(hi > 0.8 && lo > 0.8 ? 0.82 + r() * 0.16 : (r() < 0.62 ? lo : hi) + (r() - 0.5) * 0.08); if (f.n[N.tone] > 0.78 && hi < 0.79) f.n[N.tone] = 0.76;
  for (const k of ['hm', 'hf', 'beard']) f[k] = (r() < 0.5 ? a : b)[k];
  const dark = EYES.indexOf(a.iris) > EYES.indexOf(b.iris) ? a : b; f.iris = r() < 0.6 ? dark.iris : (dark === a ? b : a).iris;
  const born = m => m === 'scar' ? '' : m; f.mark = r() < 0.45 ? born((r() < 0.5 ? a : b).mark) : r() < 0.15 ? 'freckles' : '';
  return f;
}
// A near relation of one person: a brother, a sister, a cousin
export const kin_face = (a, n = 0) => child_face(a, make(rng(hash(a) ^ Math.imul(n + 7, 0x2545f491))), n);

// People the land already knows. known('fen') -> {face, sex, age, job}
const K = {
  fen: { sex: 'f', age: 61, job: 'fen', f: { from: 'maud', width: 0.3, length: 0.75, jaw: 0.35, chin: 0.45, cheek: 0.75, brow: 0.4, eyes: 0.6, gap: 0.45, nose: 0.75, hook: 0.7, wide: 0.25, lips: 0.3, skin: 0.1, tone: 0.45, curl: 0.2, build: 0.25, iris: 'green' } },
  crag: { sex: 'm', age: 56, job: 'crag', f: { from: 'aldous', width: 0.15, length: 0.95, jaw: 0.55, chin: 0.8, cheek: 0.95, brow: 0.8, eyes: 0.25, gap: 0.35, nose: 0.8, hook: 0.85, wide: 0.2, lips: 0.08, skin: 0.12, tone: 0.1, curl: 0.05, build: 0.3, iris: 'grey', hm: 2, beard: 'goatee' } },
  vale: { sex: 'm', age: 34, job: 'vale', f: { from: 'rowan', width: 0.6, length: 0.45, jaw: 0.75, chin: 0.7, cheek: 0.45, brow: 0.45, eyes: 0.75, gap: 0.55, nose: 0.45, hook: 0.3, wide: 0.4, lips: 0.65, skin: 0.28, tone: 0.62, curl: 0.6, build: 0.6, iris: 'blue', hm: 5, beard: 'moustache' } },
  ember: { sex: 'm', age: 43, job: 'ember', f: { from: 'morrec', width: 0.85, length: 0.4, jaw: 0.95, chin: 0.55, cheek: 0.7, brow: 1, eyes: 0.2, gap: 0.3, nose: 0.5, hook: 0.6, wide: 0.9, lips: 0.4, skin: 0.4, tone: 0.92, curl: 0.55, build: 0.95, iris: 'hazel', hm: 5, s: 17, beard: 'full', mark: 'scar' } },
  mere: { sex: 'f', age: 54, job: 'mere', f: { from: 'beatrice', width: 0.65, length: 0.5, jaw: 0.5, chin: 0.45, cheek: 0.5, brow: 0.35, eyes: 0.5, gap: 0.55, nose: 0.5, hook: 0.35, wide: 0.5, lips: 0.4, skin: 0.2, tone: 0.55, curl: 0.3, build: 0.65, iris: 'grey' } },
  holt: { sex: 'f', age: 39, job: 'holt', f: { from: 'hester', width: 0.3, length: 0.6, jaw: 0.45, chin: 0.5, cheek: 0.8, brow: 0.5, eyes: 0.7, gap: 0.5, nose: 0.45, hook: 0.3, wide: 0.3, lips: 0.45, skin: 0.35, tone: 0.25, curl: 0.4, build: 0.3, iris: 'brown', hf: 0, mark: 'freckles' } },
  tor: { sex: 'm', age: 48, job: 'tor', f: { from: 'dunstan', width: 0.8, length: 0.6, jaw: 0.9, chin: 0.75, cheek: 0.45, brow: 0.85, eyes: 0.35, gap: 0.45, nose: 0.65, hook: 0.3, wide: 0.7, lips: 0.25, skin: 0.3, tone: 0.15, curl: 0.3, build: 0.95, iris: 'dark', hm: 5, beard: 'full' } },
  ysolt: { sex: 'f', age: 31, job: 'ysolt', f: { from: 'ysolt', width: 0.45, length: 0.6, jaw: 0.7, chin: 0.6, cheek: 0.8, brow: 0.6, eyes: 0.6, gap: 0.5, nose: 0.55, hook: 0.45, wide: 0.35, lips: 0.55, skin: 0.14, tone: 0.95, curl: 0.35, build: 0.6, iris: 'grey', hf: 0, mark: 'freckles' } },
  bram: { sex: 'm', age: 58, job: 'bram', f: { from: 'bram', width: 0.85, length: 0.45, jaw: 0.7, chin: 0.5, cheek: 0.4, brow: 0.8, eyes: 0.45, gap: 0.6, nose: 0.6, hook: 0.4, wide: 0.95, lips: 0.45, skin: 0.35, tone: 0.3, curl: 0.4, build: 1, s: 22, iris: 'brown', hm: 0, beard: 'long' } },
  wren: { sex: 'f', age: 22, job: 'wren', f: { from: 'wren', width: 0.35, length: 0.3, jaw: 0.3, chin: 0.35, cheek: 0.65, brow: 0.55, eyes: 0.85, gap: 0.7, nose: 0.25, hook: 0.2, wide: 0.45, lips: 0.6, skin: 0.55, tone: 0.06, curl: 0.5, build: 0.2, iris: 'dark', hf: 5, mark: 'mole' } } };
export const KNOWN = Object.keys(K);
export function known(id) { const k = K[id]; if (!k) return null; const { from, ...rest } = k.f; return { face: face(from, { mark: '', ...rest }), sex: k.sex, age: k.age, job: k.job }; }
