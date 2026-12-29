// Where the names go on a map: none lies on another or on a sign, the important ones choose first, and roads are left free where that is possible. No page in here.
// L: [{ id, x, y, r (half the sign), rank (0 first), forms: [[w,h], ...] the wide one first }]; box = [x0,y0,x1,y1]; road(x0,y0,x1,y1) = how much road lies there;
// opt: true = his name may be missing. soft: [[x0,y0,x1,y1]] better not to cover; was: where they stood last time, so that they do not jump. Gives Map id -> { x, y (left, top), w, h, form, at }
const AT = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ],
  LIKE = [0, 0.5, 0.8, 0.9, 1.6, 1.7, 1.8, 1.9];
export const over = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
// how many of those who must have a name have one
const sure = (L, out) => L.reduce((n, q) => n + (out.has(q.id) ? (q.opt ? 0.01 : 1) : 0), 0);
// when somebody finds no room, he may choose earlier the next time; the fullest map counts
export function place_names(L, o) {
  let best = null,
    R = L;
  for (let i = 0; i < 6; i++) {
    const out = once(R, i ? { ...o, was: new Map() } : o);
    if (!best || sure(L, out) > sure(L, best)) best = out;
    if (L.every((q) => q.opt || out.has(q.id))) break;
    R = R.map((q) => (q.opt || out.has(q.id) ? q : { ...q, rank: q.rank - 3 - i }));
  }
  return best;
}
function once(L, { box, road = () => 0, soft = [], was = new Map() }) {
  const out = new Map(),
    taken = [],
    signs = L.map((q) => [q.x - q.r, q.y - (q.up ?? q.r), q.x + q.r, q.y + q.r, q.id]);
  for (const q of [...L].sort((a, b) => a.rank - b.rank)) {
    let best = null,
      cost = 1e9;
    const up = q.up ?? q.r;
    for (let f = 0; f < q.forms.length && !best; f++) {
      const [w, h] = q.forms[f];
      for (let i = 0; i < AT.length; i++)
        for (const gap of [2, 9, 18]) {
          const [a, b] = AT[i],
            x = a === 0 ? q.x - w / 2 : a > 0 ? q.x + q.r * (b ? 0.55 : 1) + gap : q.x - q.r * (b ? 0.55 : 1) - gap - w,
            y = b === 0 ? q.y - h / 2 - (up - q.r) / 2 : b > 0 ? q.y + q.r * (a ? 0.4 : 1) + gap - 1 : q.y - up * (a ? 0.4 : 1) - gap - h + 1,
            B = [x, y, x + w, y + h];
          if (
            B[0] < box[0] ||
            B[1] < box[1] ||
            B[2] > box[2] ||
            B[3] > box[3] ||
            taken.some((t) => over(B, t, 2)) ||
            signs.some((s) => s[4] !== q.id && over(B, s, 1))
          )
            continue;
          let c = LIKE[i] + (gap > 9 ? 5 : gap > 2 ? 0.7 : 0) + Math.min(5, road(...B) * 0.16) + (was.get(q.id)?.at === i ? -1.1 : 0);
          for (const s of soft) if (over(B, s)) c += 2.4;
          if (c < cost) {
            cost = c;
            best = { x, y, w, h, form: f, at: i, away: gap > 9 };
          }
        }
    }
    if (best) {
      out.set(q.id, best);
      taken.push([best.x, best.y, best.x + best.w, best.y + best.h]);
    }
  }
  return out;
}
