// Corners that are the same in everything are kept once: the graphics card then works each of them out once instead of up to six times.
import * as THREE from 'three';
export function weld(g) {
  if (g.index) return g;
  const names = Object.keys(g.attributes),
    A = names.map((k) => g.attributes[k]),
    n = A[0].count;
  if (n < 4) return g;
  const U = A.map((a) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length)),
    Z = A.map((a) => a.itemSize);
  let size = 16;
  while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1),
    ix = n > 65535 ? new Uint32Array(n) : new Uint16Array(n),
    from = [];
  for (let i = 0; i < n; i++) {
    let h = 2166136261;
    for (let q = 0; q < U.length; q++) for (let j = 0, z = Z[q], o = i * z; j < z; j++) ((h = Math.imul(h ^ U[q][o + j], 16777619)), (h ^= h >>> 15));
    h = (h >>> 0) & (size - 1);
    for (;;) {
      const t = table[h];
      if (t < 0) {
        table[h] = from.length;
        ix[i] = from.length;
        from.push(i);
        break;
      }
      let same = true;
      const f = from[t];
      for (let q = 0; same && q < U.length; q++)
        for (let j = 0, z = Z[q]; j < z; j++)
          if (U[q][i * z + j] !== U[q][f * z + j]) {
            same = false;
            break;
          }
      if (same) {
        ix[i] = t;
        break;
      }
      h = (h + 1) & (size - 1);
    }
  }
  const o = new THREE.BufferGeometry();
  A.forEach((a, q) => {
    const z = Z[q],
      r = new Float32Array(from.length * z);
    from.forEach((f, i) => {
      for (let j = 0; j < z; j++) r[i * z + j] = a.array[f * z + j];
    });
    o.setAttribute(names[q], new THREE.BufferAttribute(r, z));
  });
  o.setIndex(new THREE.BufferAttribute(ix, 1));
  o.boundingSphere = g.boundingSphere;
  return o;
}
