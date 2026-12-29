// Every picture is worked out in code when the page opens.
import * as THREE from 'three';
import { DRAW, DEEP, O, out, hsh, vn, ss } from './draw.js';
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const N = 1024,
  UN = 4; // stone: one picture covers 4 units, 256 dots a unit
const r = rng(7),
  rows = [];
{
  const hs = [];
  let s = 0;
  while (s < UN - 0.12) {
    const h = 0.17 + r() * 0.12;
    hs.push(h);
    s += h;
  }
  let y = 0;
  for (const h of hs) {
    const w = [];
    let q = 0;
    while (q < UN - 0.15) {
      const b = 0.26 + r() * 0.36;
      w.push(b);
      q += b;
    }
    let x = 0;
    const off = r() * UN;
    const bl = w.map((b) => {
      const k = { x, w: (b * UN) / q, t: r(), c: r(), h: r(), d: r(), ch: r() };
      x += k.w;
      return k;
    });
    rows.push({ y, h: (h * UN) / s, off, bl });
    y += (h * UN) / s;
  }
}
function stone(u, v) {
  const y = v * UN;
  let i = 0;
  while (i < rows.length - 1 && y >= rows[i + 1].y) i++;
  const R = rows[i],
    x = (u * UN + R.off) % UN;
  let j = 0;
  while (j < R.bl.length - 1 && x >= R.bl[j + 1].x) j++;
  const b = R.bl[j],
    hw = b.w / 2,
    hh = R.h / 2,
    wob = (vn(u * 60, v * 60, 60, 60, 2) - 0.5) * 0.022 + (vn(u * 150, v * 150, 150, 150, 5) - 0.5) * 0.008;
  const rr = 0.028 + 0.03 * b.ch,
    dx = Math.abs(x - b.x - hw) - hw + rr,
    dy = Math.abs(y - R.y - hh) - hh + rr,
    e = -(Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - rr) + wob;
  const m = ss(0.006, 0.03, e),
    pil = ss(0.0, 0.09, e);
  const n = vn(u * 48, v * 48, 48, 48, 3),
    n2 = vn(u * 130, v * 130, 130, 130, 4),
    n3 = vn(u * 20 + b.t * 9, v * 20, 20, 20, 6),
    chis = vn(u * 30 + v * 90, v * 170, 200, 170, 8),
    pit = ss(0.76, 0.9, vn(u * 70, v * 70, 70, 70, 9));
  let tone = 0.66 + 0.46 * b.t + (b.d > 0.9 ? -0.2 : 0) + (b.d < 0.07 ? 0.16 : 0);
  out(
    m * (0.42 + 0.22 * pil + 0.22 * b.h + 0.12 * n + 0.1 * n3) + 0.05 * n2 + 0.04 * chis * m - pit * 0.1 * m,
    (0.3 + 0.7 * m) * (tone + 0.22 * (n - 0.5) + 0.18 * (n2 - 0.5) + 0.16 * (n3 - 0.5) + 0.1 * (chis - 0.5) - pit * 0.16) * (0.86 + 0.14 * pil),
    (b.c - 0.5) * 1.25 * m + (1 - m) * 0.25,
  );
}
const grass = (() => {
  const C = 26;
  return (x, y) => {
    const p = x * C,
      q = y * C,
      I = Math.floor(p),
      J = Math.floor(q);
    let best = -1,
      h = 0.05,
      a = 0.45,
      t = -0.1;
    for (let v = -1; v <= 1; v++)
      for (let u = -1; u <= 1; u++) {
        const i = (((I + u) % C) + C) % C,
          j = (((J + v) % C) + C) % C,
          o = hsh(i, j + 70);
        if (o < best) continue;
        const cx = I + u + hsh(i, j + 10),
          cy = J + v + hsh(i, j + 30),
          an = hsh(i, j + 50) * 1.5 - 0.75 + 1.57,
          dx = p - cx,
          dy = q - cy,
          c = Math.cos(an),
          s = Math.sin(an),
          lx = (dx * c + dy * s) / 1.25,
          ly = (-dx * s + dy * c) / 0.3,
          d = lx * lx + ly * ly;
        if (d < 1) {
          best = o;
          h = 0.25 + 0.55 * o + 0.2 * (1 - d);
          a = 0.62 + 0.62 * o + 0.16 * lx;
          t = (hsh(i, j + 90) - 0.5) * 0.9;
        }
      }
    out(h, a * (0.86 + 0.28 * vn(x * 9, y * 9, 9, 9, 3)), t);
  };
})();
const cobble = (x, y) => {
  const C = 13,
    p = x * C,
    q = y * C,
    I = Math.floor(p),
    J = Math.floor(q);
  let a = 9,
    b = 9,
    id = 0;
  for (let v = -1; v <= 1; v++)
    for (let u = -1; u <= 1; u++) {
      const i = (((I + u) % C) + C) % C,
        j = (((J + v) % C) + C) % C,
        d = Math.hypot(p - I - u - 0.2 - 0.6 * hsh(i, j + 11), (q - J - v - 0.2 - 0.6 * hsh(i, j + 41)) * 1.1);
      if (d < a) {
        b = a;
        a = d;
        id = i * 31 + j;
      } else if (d < b) b = d;
    }
  const e = b - a,
    m = ss(0.05, 0.26, e),
    k = hsh(id, 5),
    n = vn(x * 40, y * 40, 40, 40, 2);
  out(m * (0.6 + 0.25 * k) + 0.12 * n, (0.34 + 0.66 * m) * (0.72 + 0.42 * k + 0.24 * (n - 0.5)), (hsh(id, 9) - 0.5) * 0.9);
};
// The surfaces: 15 pictures. paint() makes them at half size first, so that the game opens quickly; fine() then paints them whole, a few rows at a time.
const TS = [1, 2, 2, 2, 4, 2, 1, 1.3, 2, 1, 2, 1, 1, 1, 4, 2.8],
  LAY = 15;
function* layer(l, d, st) {
  const big = l === 3 || l > 12,
    n = (big ? N : N / 2) / st,
    f = l === 3 ? stone : l === 13 ? grass : l === 14 ? cobble : DRAW[l],
    o = l * N * N * 4,
    k = (((l === 3 ? 2.6 : l === 13 ? 1.5 : l === 14 ? 2.2 : DEEP[l]) * n) / TS[l + 1]) * 0.028,
    h = new Float32Array(n * n),
    c = new Uint8Array(n * n * 2);
  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      f((x + 0.5) / n, (y + 0.5) / n);
      h[i] = O[0];
      c[i * 2] = Math.max(0, Math.min(255, O[1] * 127.5));
      c[i * 2 + 1] = Math.max(0, Math.min(255, 127.5 + O[2] * 127.5));
    }
    if (y % 4 === 3) yield;
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = (h[y * n + ((x + n - 1) % n)] - h[y * n + ((x + 1) % n)]) * k,
        b = (h[((y + n - 1) % n) * n + x] - h[((y + 1) % n) * n + x]) * k,
        q = 1 / Math.sqrt(a * a + b * b + 1),
        i = (y * n + x) * 2,
        j = o + (y * st * N + x * st) * 4;
      d[j] = 127.5 + a * q * 127.5;
      d[j + 1] = 127.5 + b * q * 127.5;
      d[j + 2] = c[i];
      d[j + 3] = c[i + 1];
      if (st > 1) for (let z = 4; z < 8; z++) d[j + z] = d[j + z - 4];
    }
    if (st > 1) {
      const s = o + y * st * N * 4;
      d.copyWithin(s + N * 4, s, s + N * 4);
    }
    if (y % 32 === 31) yield;
  }
  if (!big)
    for (let y = 0; y < N / 2; y++) {
      const s = o + y * N * 4;
      d.copyWithin(s + N * 2, s, s + N * 2);
      d.copyWithin(s + N * N * 2, s, s + N * 4);
    }
}
export function paint(st = 2) {
  let d = new Uint8Array(N * N * 4 * LAY);
  for (let l = 0; l < LAY; l++) for (const _ of layer(l, d, st));
  const x = new THREE.DataArrayTexture(d, N, N, LAY);
  x.format = THREE.RGBAFormat;
  x.wrapS = x.wrapT = THREE.RepeatWrapping;
  x.magFilter = THREE.LinearFilter;
  x.minFilter = THREE.LinearMipmapLinearFilter;
  x.generateMipmaps = true;
  x.anisotropy = 2;
  x.needsUpdate = true;
  let q = null,
    l = -1,
    on = st > 1;
  const order = [3, 13, 14, ...Array.from({ length: LAY }, (_, i) => i).filter((i) => ![3, 13, 14].includes(i))];
  // paint on for so many ms; true while there is something left
  // when the last layer is on the card the page's own copy (63 MB) can go
  x.onUpdate = () => {
    if (!on && !x.layerUpdates.size) x.image.data = d = null;
  };
  x.fine = (ms) => {
    const t = performance.now();
    while (on && performance.now() - t < ms) {
      if (!q) {
        if (++l >= LAY) {
          on = false;
          break;
        }
        q = layer(order[l], d, 1);
      }
      if (q.next().done) {
        q = null;
        x.addLayerUpdate(order[l]);
        /* the baked ground uses this one */ if (order[l] === 13) x.soil = 1;
        x.needsUpdate = true;
        if (ms < 1e6) break;
      }
    }
    return on;
  };
  return x;
}
const dt = (d, w, h, o = {}) => {
  const t = new THREE.DataTexture(d, w, h, o.f || THREE.RGBAFormat, o.t || THREE.UnsignedByteType);
  t.wrapS = t.wrapT = o.w || THREE.ClampToEdgeWrapping;
  t.magFilter = o.n ? THREE.NearestFilter : THREE.LinearFilter;
  t.minFilter = o.m ? THREE.LinearMipmapLinearFilter : t.magFilter;
  t.generateMipmaps = !!o.m;
  t.needsUpdate = true;
  return t;
};
export { dt };
export function noise() {
  const n = 256,
    d = new Uint8Array(n * n * 4);
  const tmp = new Float32Array(n * n);
  for (let c = 0; c < 4; c++) {
    let lo = 9,
      hi = -9;
    for (let y = 0, i = 0; y < n; y++)
      for (let x = 0; x < n; x++, i++) {
        let v = 0,
          a = 0.5;
        for (let o = 0, f = 4; o < 6; o++, f *= 2, a *= 0.52) v += a * vn((x / n) * f, (y / n) * f, f, f, o + c * 9);
        tmp[i] = v;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = (255 * (tmp[i] - lo)) / (hi - lo);
  }
  const t = dt(d, n, n, { w: THREE.RepeatWrapping, m: 1 });
  t.anisotropy = 1;
  return t;
}
// a spray of small painted leaves (left half) and a fir branch (right half)
export function leaves() {
  const w = 512,
    h = 256,
    d = new Uint8Array(w * h * 4),
    R = rng(77);
  const leaf = (cx, cy, an, l, b, k, x0, x1) => {
    const c = Math.cos(an),
      s = Math.sin(an),
      r = Math.ceil(l) + 1;
    for (let y = Math.max(1, (cy - r) | 0); y < Math.min(h - 1, cy + r); y++)
      for (let x = Math.max(x0 + 1, (cx - r) | 0); x < Math.min(x1 - 1, cx + r); x++) {
        const u = ((x - cx) * c + (y - cy) * s) / l,
          v = (-(x - cx) * s + (y - cy) * c) / b,
          q = Math.abs(v) - (1 - u * u) * (1 - 0.25 * u);
        if (q < 0) {
          const i = (y * w + x) * 4;
          d[i] = 255 * Math.min(1, k * (Math.abs(v) < 0.12 ? 0.8 : v > 0 ? 1 : 0.86));
          d[i + 1] = d[i + 2] = d[i];
          d[i + 3] = 255;
        }
      }
  };
  for (let i = 0; i < 330; i++) {
    const q = i / 330,
      a = R() * 6.28,
      r = Math.sqrt(R()) * 108 * (1 - 0.1 * q);
    leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + (R() - 0.5) * 1.8, 13 + R() * 9, 6 + R() * 4, 0.35 + 0.6 * q * (0.6 + 0.4 * R()), 0, 256);
  }
  for (let i = 0; i < 520; i++) {
    const t = R(),
      s = R() < 0.5 ? -1 : 1,
      x = 262 + t * 236,
      y = 128 + (t - 0.5) * 8,
      l = (1 - t * 0.72) * 46 * (0.5 + 0.5 * R());
    leaf(x + l * 0.4, y + s * l * 0.45, s * (0.75 + R() * 0.35), l * 0.62, 2.6 + R() * 1.6, 0.35 + 0.6 * R(), 256, 512);
  }
  for (let i = 0; i < w * h; i++) if (!d[i * 4 + 3]) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 120;
  const t = dt(d, w, h, { m: 1 });
  t.anisotropy = 4;
  return t;
}
