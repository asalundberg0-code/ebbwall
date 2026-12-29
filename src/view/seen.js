// What is in the picture: rows of standing things (trees, plants, kits) are put in order, those in sight first. The picture then draws only these, the shadows still all of them.
// The eye may move a little (pad) and turn a little (wide) before the order is made again.
import * as THREE from 'three';
const P = new Float64Array(20),
  M = new THREE.Matrix4(),
  at = new THREE.Vector3(1e9, 0, 0),
  dir = new THREE.Vector3(),
  d1 = new THREE.Vector3();
let pad = 0;
export const seen = { stale: true };
export const fog = { dark: null }; // (x, z) => true where the land is hidden (fog_view.js)
// true when the order has to be made again
export function look(cam, dist) {
  cam.getWorldDirection(d1);
  if (!seen.stale && at.distanceTo(cam.position) < pad && d1.dot(dir) > 0.9997) return false;
  seen.stale = false;
  at.copy(cam.position);
  dir.copy(d1);
  pad = 0.8 + dist * 0.05;
  M.copy(cam.projectionMatrix);
  const e = M.elements;
  for (const i of [0, 4, 8, 12]) {
    e[i] *= 0.92;
    e[i + 1] *= 0.92;
  }
  M.multiply(cam.matrixWorldInverse.copy(cam.matrixWorld).invert());
  for (let k = 0; k < 5; k++) {
    const a = k >> 1,
      s = k & 1 ? -1 : 1;
    let l = 0;
    for (let q = 0; q < 4; q++) {
      const v = e[q * 4 + 3] + (k < 4 ? s * e[q * 4 + a] : e[q * 4 + 2]);
      P[k * 4 + q] = v;
      if (q < 3) l += v * v;
    }
    l = 1 / Math.sqrt(l);
    for (let q = 0; q < 4; q++) P[k * 4 + q] *= l;
  }
  return true;
}
export const inside = (x, y, z, r) => {
  if (fog.dark !== null && fog.dark(x, z)) return false;
  r += pad;
  for (let k = 0; k < 20; k += 4) if (P[k] * x + P[k + 1] * y + P[k + 2] * z + P[k + 3] < -r) return false;
  return true;
};
// rows of `w` numbers: gives back how many are in sight. see(a, o) looks at the row at o
export function sort(a, n, w, see) {
  let i = 0,
    j = n - 1;
  while (i <= j) {
    const q = i * w;
    if (see(a, q)) {
      i++;
      continue;
    }
    while (j > i && !see(a, j * w)) j--;
    if (i < j) {
      const z = j * w;
      for (let k = 0; k < w; k++) {
        const v = a[q + k];
        a[q + k] = a[z + k];
        a[z + k] = v;
      }
      i++;
    }
    j--;
  }
  return i;
}
// how far a shape reaches: the height of its middle and the way from there to its last corner, whichever way it is turned
export const ball = (p) => {
  let lo = 1e9,
    hi = -1e9,
    r = 0;
  for (let i = 1; i < p.length; i += 3) {
    if (p[i] < lo) lo = p[i];
    if (p[i] > hi) hi = p[i];
  }
  const y = (lo + hi) / 2;
  for (let i = 0; i < p.length; i += 3) r = Math.max(r, p[i] ** 2 + (p[i + 1] - y) ** 2 + p[i + 2] ** 2);
  return { y, r: Math.sqrt(r) };
};
