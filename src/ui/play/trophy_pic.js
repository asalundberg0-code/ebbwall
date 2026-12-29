// A trophy as a small picture for the shelf, drawn once from its model with the plain 2D canvas: no second 3D view is needed. Those you lack are a shadow.
import { trophy_model } from '../../view/trophies_view.js';
const DONE = new Map(),
  light = (v) => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2));
export function trophy_pic(id, size, have) {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  c.style.cssText = `width:${size}px;height:${size}px`;
  c.getContext('2d').drawImage(picture(id, size * 2, have), 0, 0);
  return c;
}
function picture(id, S, have) {
  const key = `${id} ${S} ${have ? 1 : 0}`;
  if (DONE.has(key)) return DONE.get(key);
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    g = trophy_model(id),
    P = g.attributes.position.array,
    C = g.attributes.color.array,
    I = g.index?.array,
    n = (I ? I.length : P.length / 3) / 3,
    ca = Math.cos(0.5),
    sa = Math.sin(0.5),
    cb = Math.cos(0.28),
    sb = Math.sin(0.28);
  c.width = c.height = S;
  const T = [];
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  for (let i = 0; i < n; i++) {
    const q = [];
    for (let k = 0; k < 3; k++) {
      const v = (I ? I[i * 3 + k] : i * 3 + k) * 3,
        X = P[v] * ca + P[v + 2] * sa,
        Z = P[v + 2] * ca - P[v] * sa,
        Y = P[v + 1] * cb - Z * sb;
      q.push(X, Y, Z * cb + P[v + 1] * sb);
      if (X < x0) x0 = X;
      if (X > x1) x1 = X;
      if (Y < y0) y0 = Y;
      if (Y > y1) y1 = Y;
    }
    const ax = q[3] - q[0],
      ay = q[4] - q[1],
      az = q[5] - q[2],
      bx = q[6] - q[0],
      by = q[7] - q[1],
      bz = q[8] - q[2],
      nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx,
      l = Math.hypot(nx, ny, nz) || 1,
      s = nz < 0 ? -1 : 1, // thin cloth is seen from both sides
      v = (I ? I[i * 3] : i * 3) * 3;
    T.push({ q, z: q[2] + q[5] + q[8], k: 0.42 + 0.85 * Math.max(0, ((-0.45 * nx + 0.68 * ny + 0.58 * nz) / l) * s), v });
  }
  T.sort((a, b) => a.z - b.z);
  const k = (S * 0.9) / Math.max(x1 - x0, y1 - y0),
    ox = S / 2 - ((x0 + x1) / 2) * k,
    oy = S * 0.95 + y0 * k;
  for (const t of T) {
    x.beginPath();
    x.moveTo(ox + t.q[0] * k, oy - t.q[1] * k);
    x.lineTo(ox + t.q[3] * k, oy - t.q[4] * k);
    x.lineTo(ox + t.q[6] * k, oy - t.q[7] * k);
    x.closePath();
    x.fillStyle = x.strokeStyle = have ? `rgb(${light(C[t.v] * t.k)},${light(C[t.v + 1] * t.k)},${light(C[t.v + 2] * t.k)})` : 'rgb(120,86,50)';
    x.fill();
    x.lineWidth = 1; // closes the hair lines between two triangles
    x.stroke();
  }
  if (!have) {
    const d = document.createElement('canvas');
    d.width = d.height = S;
    const y = d.getContext('2d');
    y.globalAlpha = 0.5;
    y.drawImage(c, 0, 0);
    DONE.set(key, d);
    return d;
  }
  DONE.set(key, c);
  return c;
}
