// The statues of those who ruled before: a stone figure on a block, where the campaign says it stands (c.house.statues). If something was built there since, it stands on the next free ground.
import { part, rod, lathe, bx, cy, M, bloom } from './models.js';
import { Props } from './fx.js';
import * as THREE from 'three';
import { seat } from '../sim/seat.js';
import { WET } from './people.js';
const ST = '#b4ae9f|3',
  S2 = '#99937f|3',
  GR = '#8f8b80|4',
  BR = '#a87c34|9',
  PI = Math.PI,
  ball = (r, x, y, z, s = [1, 1, 1]) => part(new THREE.SphereGeometry(r, 12, 9), ST, [x, y, z], [0, 0, 0], s, 0.02);
const block = () => {
  const a = [
    bx(1.5, 0.1, 1.5, GR, 0, 0, 0),
    bx(1.24, 0.12, 1.24, S2, 0, 0.1, 0),
    bx(0.92, 0.72, 0.92, '#aaa494|3', 0, 0.22, 0),
    bx(1.06, 0.09, 1.06, S2, 0, 0.94, 0),
    bx(0.52, 0.26, 0.03, BR, 0, 0.44, 0.465),
  ];
  for (const [x, z, k] of [
    [0.6, 0.62, 0],
    [-0.56, 0.6, 1],
    [0.02, 0.68, 2],
    [-0.66, 0.1, 3],
    [0.66, 0.02, 4],
  ]) {
    const b = bloom(k).clone();
    b.translate(x, 0.09, z);
    a.push(b);
  }
  return M(a);
};
const crown = (y) => {
  const a = [cy(0.082, 0.078, 0.035, 12, ST, 0, y, 0)];
  for (let i = 0; i < 6; i++) {
    const q = (i * PI) / 3;
    a.push(part(new THREE.ConeGeometry(0.018, 0.055, 4), ST, [Math.sin(q) * 0.074, y + 0.055, Math.cos(q) * 0.074]));
  }
  return a;
};
// both look toward +z, feet at 0, about 1.35 high
const lord = () =>
  M([
    part(new THREE.ConeGeometry(0.018, 0.05, 4), ST, [0, 1.13, 0.11], [0.35, 0, 0]),
    part(new THREE.BoxGeometry(0.11, 0.014, 0.02), S2, [0, 1.16, 0.098]),
    part(
      lathe(
        [
          [0.0, 0],
          [0.3, 0, 0.7],
          [0.27, 0.25, 0.8],
          [0.21, 0.62, 0.5],
          [0.24, 0.86, 0.2],
          [0.13, 0.98],
          [0.07, 1.02],
        ],
        18,
        { fold: 0.16, nf: 7, oval: 0.78 },
      ),
      ST,
      [0, 0, -0.05],
    ),
    part(
      lathe(
        [
          [0.17, 0.08],
          [0.16, 0.5],
          [0.15, 0.62],
          [0.19, 0.86],
          [0.08, 1.0],
        ],
        14,
        { oval: 0.8 },
      ),
      S2,
      [0, 0, 0.05],
    ),
    part(
      lathe(
        [
          [0.065, 0.96],
          [0.06, 1.05],
        ],
        10,
      ),
      ST,
    ),
    ball(0.098, 0, 1.13, 0.015, [0.9, 1.12, 1]),
    part(
      lathe(
        [
          [0.0, -0.11],
          [0.055, -0.05],
          [0.075, 0.03],
        ],
        9,
        { oval: 0.7 },
      ),
      ST,
      [0, 1.09, 0.065],
    ),
    ...crown(1.19),
    rod([-0.21, 0.88, 0.02], [-0.2, 0.66, 0.18], 0.085, ST, 8),
    rod([-0.2, 0.66, 0.18], [-0.02, 0.62, 0.27], 0.072, ST, 8),
    rod([0.21, 0.88, 0.02], [0.2, 0.66, 0.18], 0.085, ST, 8),
    rod([0.2, 0.66, 0.18], [0.02, 0.62, 0.27], 0.072, ST, 8),
    ball(0.05, 0, 0.62, 0.28),
    rod([0, 0.7, 0.28], [0, 0.02, 0.3], 0.045, S2),
    rod([-0.12, 0.56, 0.29], [0.12, 0.56, 0.29], 0.035, S2),
    ball(0.028, 0, 0.72, 0.28),
  ]);
const lady = () =>
  M([
    part(new THREE.ConeGeometry(0.018, 0.05, 4), ST, [0, 1.13, 0.11], [0.35, 0, 0]),
    part(new THREE.BoxGeometry(0.11, 0.014, 0.02), S2, [0, 1.16, 0.098]),
    part(
      lathe(
        [
          [0.0, 0],
          [0.34, 0, 0.9],
          [0.28, 0.22, 0.9],
          [0.17, 0.6, 0.4],
          [0.135, 0.68],
          [0.18, 0.86],
          [0.11, 0.98],
          [0.06, 1.01],
        ],
        20,
        { fold: 0.16, nf: 9, oval: 0.86 },
      ),
      ST,
    ),
    part(
      lathe(
        [
          [0.0, 0.3],
          [0.2, 0.34, 0.5],
          [0.2, 0.8, 0.3],
          [0.12, 1.0],
        ],
        12,
        { fold: 0.12, nf: 5, oval: 0.5 },
      ),
      S2,
      [0, 0, -0.12],
    ),
    part(
      lathe(
        [
          [0.056, 0.95],
          [0.05, 1.05],
        ],
        10,
      ),
      ST,
    ),
    ball(0.094, 0, 1.12, 0.015, [0.88, 1.12, 0.98]),
    ball(0.1, 0, 1.13, -0.035, [1, 1.08, 0.9]),
    part(
      lathe(
        [
          [0.05, 0.78],
          [0.085, 0.95],
          [0.09, 1.12],
        ],
        9,
      ),
      ST,
      [0, 0, -0.055],
    ),
    ...crown(1.185),
    rod([-0.17, 0.87, 0.02], [-0.19, 0.66, 0.13], 0.068, ST, 8),
    rod([-0.19, 0.66, 0.13], [-0.03, 0.7, 0.25], 0.058, ST, 8),
    rod([0.17, 0.87, 0.02], [0.26, 0.68, 0.12], 0.068, ST, 8),
    rod([0.26, 0.68, 0.12], [0.24, 0.86, 0.3], 0.056, ST, 8),
    ball(0.075, 0.24, 0.93, 0.31, [1, 0.8, 1]),
    part(new THREE.ConeGeometry(0.03, 0.08, 6), ST, [0.24, 1.01, 0.31]),
  ]);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Statues {
  constructor(scene) {
    this.b = new Props(scene, block(), 12);
    this.m = new Props(scene, lord(), 12);
    this.f = new Props(scene, lady(), 12);
    this.L = [];
    this.key = '';
  }
  // where each one stands now
  places(c) {
    if (!c.house?.statues?.length) return [];
    const w = c.land,
      key = w.rev + ':' + c.house.statues.length;
    if (key === this.key) return this.L;
    this.key = key;
    this.L = [];
    const NN = w.N,
      HF = w.HALF,
      full = new Set();
    for (const q of w.pieces.values()) if (!q.dead) for (const t of q.tiles()) full.add(t);
    const home = seat(c).p;
    const ok = (x, y) => {
      if (this.L.some((s) => far(s.p, { x, y }) < 2)) return false;
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const a = Math.floor(x + i * 0.7 + HF),
            b = Math.floor(y + j * 0.7 + HF);
          if (a < 0 || b < 0 || a >= NN || b >= NN) return false;
          const t = b * NN + a,
            g = w.ground[t];
          if (full.has(t) || WET.has(g)) return false;
        }
      return true;
    };
    for (const s of c.house.statues) {
      const o = s.p || { x: home.x + 4, y: home.y + 5 };
      let p = null;
      for (let r = 0; r < 26 && !p; r += 1)
        for (let k = 0, n = r ? Math.ceil(r * 4) : 1; k < n && !p; k++) {
          const x = o.x + Math.sin((k / n) * 2 * PI) * r,
            y = o.y + Math.cos((k / n) * 2 * PI) * r;
          if (ok(x, y)) p = { x, y };
        }
      if (!p) continue;
      let a = Math.atan2(p.x - home.x, p.y - home.y);
      a = (Math.round(a / (PI / 4)) * PI) / 4;
      this.L.push({ ...s, p, a });
    }
    return this.L;
  }
  // show(id) between 0 and 1: a new one rises out of its scaffold when its ruler is laid to rest
  draw(c, show) {
    if (c.house?.statues?.length)
      for (const s of this.places(c)) {
        const k = show ? show(s.id) : 1;
        if (k <= 0) continue;
        const h = c.land.height(s.p);
        this.b.at(s.p.x, h - 0.03, s.p.y, 0, s.a, 0, 1, 0, s.a);
        (s.sex === 'f' ? this.f : this.m).at(s.p.x, h + 1.0 - (1 - k) * 1.3, s.p.y, 0, s.a, 0, 1.12, 0, s.a + 1);
      }
    this.b.end();
    this.m.end();
    this.f.end();
  }
  clear() {
    this.key = '';
    this.L = [];
    for (const p of [this.b, this.m, this.f]) p.end();
  }
}
