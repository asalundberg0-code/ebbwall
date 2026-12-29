// The large pictures of numbers the ground is drawn from (N or 2N dots a side) go to the card in small pieces: only what changed, and only so much in one picture of the game.
// touch(texture, x0, y0, x1, y1) after its numbers were changed there (both ends count) · send(renderer, bytes) before drawing: gives the boxes that went over now, as parts 0..1
// A texture that goes over whole anyway (needsUpdate, or not on the card yet) needs no touch.
const ROWS = 32, // rows of one piece
  list = new Map(); // texture -> {lo, hi: the changed dots of each piece's rows}
export function touch(t, x0, y0, x1, y1) {
  const w = t.image.width,
    h = t.image.height,
    n = Math.ceil(h / ROWS);
  x0 = Math.max(0, x0);
  x1 = Math.min(w - 1, x1);
  y0 = Math.max(0, y0);
  y1 = Math.min(h - 1, y1);
  if (x0 > x1 || y0 > y1) return;
  let q = list.get(t);
  if (!q)
    list.set(
      t,
      (q = {
        lo: new Int32Array(n).fill(1e9),
        hi: new Int32Array(n).fill(-1),
        top: new Int32Array(n).fill(1e9),
        end: new Int32Array(n).fill(-1),
        n: 0,
      }),
    );
  for (let b = (y0 / ROWS) | 0; b <= ((y1 / ROWS) | 0); b++) {
    if (q.hi[b] < 0) q.n++;
    q.lo[b] = Math.min(q.lo[b], x0);
    q.hi[b] = Math.max(q.hi[b], x1);
    q.top[b] = Math.min(q.top[b], Math.max(y0, b * ROWS));
    q.end[b] = Math.max(q.end[b], Math.min(y1, b * ROWS + ROWS - 1));
  }
}
export const waiting = () => list.size > 0;
export function send(r, bytes, out = []) {
  if (!list.size) return out;
  const g = r.getContext(),
    S = r.state;
  let on = false;
  for (const [t, q] of list) {
    const p = r.properties.get(t);
    // it goes over whole with the next picture, or has gone since
    if (!p.__webglTexture || p.__version !== t.version) {
      list.delete(t);
      continue;
    }
    if (bytes <= 0) break;
    const w = t.image.width,
      h = t.image.height;
    S.activeTexture(g.TEXTURE0);
    S.bindTexture(g.TEXTURE_2D, p.__webglTexture);
    if (!on) {
      S.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
      S.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      S.pixelStorei(g.UNPACK_ALIGNMENT, 4);
      on = true;
    }
    for (let b = 0; b < q.lo.length && bytes > 0; b++) {
      if (q.hi[b] < 0) continue;
      const x = q.lo[b],
        y = q.top[b],
        W = q.hi[b] - x + 1,
        H = q.end[b] - y + 1;
      // the rows are handed over as one block of the page's own numbers; rows broader than the change cost less than many small orders
      S.pixelStorei(g.UNPACK_ROW_LENGTH, w);
      g.texSubImage2D(g.TEXTURE_2D, 0, x, y, W, H, g.RGBA, g.UNSIGNED_BYTE, t.image.data, (y * w + x) * 4);
      bytes -= W * H * 4;
      out.push({ t, box: [x / w, y / h, (x + W) / w, (y + H) / h] });
      q.lo[b] = q.top[b] = 1e9;
      q.hi[b] = q.end[b] = -1;
      if (!--q.n) list.delete(t);
    }
    S.pixelStorei(g.UNPACK_ROW_LENGTH, 0);
  }
  return out;
}
