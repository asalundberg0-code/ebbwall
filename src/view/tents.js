// What an army, a camp in the wood and robbers sleep in, by age. Eras 0 to 2: canvas (march.js) · 3 and 4: olive field tents behind sandbags · 5 and 6: low shelters with lights.
// They stand where the canvas tents stand and are never wider, so no way changes. As many draw calls as canvas: a part in the colours of the owner and a part that is not.
//   camp_style(era) -> 0 canvas, 1 field, 2 shelter
//   new Tents(scene, small, lead).put(style, lead, x, y, z, yaw, up, k, col, char) · .lamp(x, y, z) the light that stands where the fire was · .end() once a picture
import * as THREE from 'three';
import { part, rod, M } from './models.js';
import { Props } from './fx.js';
const PI = Math.PI,
  OLIVE = '#5c6440|6',
  DARK = '#474e33|6',
  BAG = '#a08d66|6',
  PANEL = '#c9d0d2|9',
  FRAME = '#59636a|9',
  DOOR = '#1b2126|0',
  LIGHT = '#dffbff|0',
  box = (w, h, d, c, x, y, z, r) => part(new THREE.BoxGeometry(w, h, d), c, [x, y, z], r);
export const camp_style = (era) => (era >= 5 ? 2 : era >= 3 ? 1 : 0);

// a shape drawn in the x-y plane, as long as l along z
const hall = (P, l, c) => {
  const s = new THREE.Shape();
  P.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return part(new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false }), c, [0, 0, -l / 2]);
};
const both = (L) => [...L.map(([x, y]) => [x, y]), ...L.map(([x, y]) => [-x, y]).reverse()].filter((p, i, A) => !i || p[0] !== A[i - 1][0] || p[1] !== A[i - 1][1]);
// a wall of bags, two rows, along x
const bags = (n, x0, z, turn = 0) =>
  Array.from({ length: n * 2 - 1 }, (_, i) => {
    const up = i >= n,
      t = x0 + (up ? i - n + 0.5 : i) * 0.31;
    return part(new THREE.CylinderGeometry(0.085, 0.085, 0.3, 6), BAG, turn ? [z, up ? 0.22 : 0.08, t] : [t, up ? 0.22 : 0.08, z], turn ? [PI / 2, 0, 0] : [0, 0, PI / 2]);
  });
export const SHAPES = {
  // [in the owner's colours, the rest]
  field: () => [
    M([box(0.62, 0.03, 0.42, '#ffffff|6', 0.41, 0.79, -0.4, [0, 0, -0.61]), box(0.62, 0.03, 0.42, '#ffffff|6', -0.41, 0.79, -0.4, [0, 0, 0.61])]),
    M([
      hall(both([[0.76, 0], [0.8, 0.5], [0, 1.06]]), 1.9, OLIVE), // prettier-ignore
      box(0.5, 0.72, 0.02, DOOR, 0, 0.36, 0.955),
      box(0.16, 0.74, 0.03, DARK, 0.3, 0.37, 0.965, [0, 0, 0.12]),
      box(0.16, 0.74, 0.03, DARK, -0.3, 0.37, 0.965, [0, 0, -0.12]),
      ...bags(2, 0.5, 1.12),
      ...bags(2, -0.8, 1.12),
      ...[-0.7, 0.7].flatMap((z) => [-1, 1].map((s) => rod([s * 0.79, 0.48, z], [s * 1.08, 0, z], 0.013, '#cbb282|6', 3))),
    ]),
  ],
  staff: () => [
    M([box(0.86, 0.03, 0.5, '#ffffff|6', 0.5, 1.115, -0.35, [0, 0, -0.54]), box(0.86, 0.03, 0.5, '#ffffff|6', -0.5, 1.115, -0.35, [0, 0, 0.54]), box(0.5, 0.3, 0.02, '#ffffff|6', 0.68, 2.3, -0.75)]),
    M([
      hall(both([[0.95, 0], [1, 0.8], [0, 1.4]]), 2, OLIVE), // prettier-ignore
      box(0.7, 0.95, 0.02, DOOR, 0, 0.47, 1.005),
      box(0.76, 0.03, 0.32, DARK, 0, 1.03, 1.12, [0.25, 0, 0]),
      ...bags(2, 0.5, 1.2),
      ...bags(2, -0.8, 1.2),
      ...bags(4, -0.5, 1.09, 1),
      ...bags(4, -0.5, -1.09, 1),
      rod([0.42, 0.9, -0.75], [0.42, 2.5, -0.75], 0.025, FRAME, 5),
      box(0.3, 0.28, 0.24, DARK, -0.55, 0.14, 1.12),
    ]),
  ],
  shelter: () => [
    M([box(1.02, 0.03, 0.26, '#ffffff|9', 0, 0.865, -0.1), box(0.34, 0.1, 0.02, '#ffffff|9', 0.46, 0.62, 0.965)]),
    M([
      hall(both([[0.86, 0], [0.86, 0.42], [0.52, 0.85]]), 1.9, PANEL), // prettier-ignore
      ...[-0.86, 0.62].map((z) => hall(both([[0.9, 0], [0.9, 0.44], [0.54, 0.89]]), 0.1, FRAME).translate(0, 0, z)), // prettier-ignore
      box(0.46, 0.68, 0.03, DOOR, 0, 0.34, 0.955),
      box(0.56, 0.04, 0.05, LIGHT, 0, 0.72, 0.965),
      ...[-1, 1].map((s) => box(0.03, 0.05, 1.2, LIGHT, s * 0.87, 0.36, -0.12)),
      box(0.4, 0.16, 0.34, FRAME, 0.1, 0.92, -0.6),
    ]),
  ],
  command: () => [
    M([part(new THREE.CylinderGeometry(0.99, 1.04, 0.13, 6), '#ffffff|9', [0, 0.72, 0]), box(0.44, 0.26, 0.02, '#ffffff|9', 0.02, 1.98, -0.3)]),
    M([
      part(new THREE.CylinderGeometry(1.02, 1.14, 0.68, 6), PANEL, [0, 0.34, 0]),
      part(new THREE.CylinderGeometry(0.5, 0.98, 0.42, 6), PANEL, [0, 0.98, 0]),
      part(new THREE.CylinderGeometry(0.34, 0.44, 0.1, 6), FRAME, [0, 1.23, 0]),
      box(0.62, 0.78, 0.22, FRAME, 0, 0.39, 0.96),
      box(0.42, 0.64, 0.03, DOOR, 0, 0.32, 1.08),
      box(0.5, 0.05, 0.04, LIGHT, 0, 0.7, 1.08),
      rod([-0.22, 1.2, -0.3], [-0.22, 2.2, -0.3], 0.022, FRAME, 5),
      part(new THREE.ConeGeometry(0.24, 0.12, 8), PANEL, [0.2, 1.36, 0.1], [0.9, 0.4, 0]),
    ]),
  ],
};
const lampG = () =>
  M([
    part(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 6), FRAME, [0, 0.06, 0]),
    rod([0, 0.1, 0], [0, 0.72, 0], 0.045, FRAME, 6),
    part(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 8), LIGHT, [0, 0.82, 0]),
    part(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 8), FRAME, [0, 0.97, 0]),
  ]);

export class Tents {
  constructor(scene, small = 150, lead = 12) {
    this.make = (id) => SHAPES[id]().map((g) => new Props(scene, g, id === 'field' || id === 'shelter' ? small : lead));
    this.lamps = () => new Props(scene, lampG(), 60);
    this.P = {}; // made when an age first needs them
  }
  put(style, lead, x, y, z, yaw, up, k, col, char = 0) {
    const id = style > 1 ? (lead ? 'command' : 'shelter') : lead ? 'staff' : 'field',
      [own, rest] = (this.P[id] ??= this.make(id)),
      s = typeof up === 'number' ? [1, up, 1] : up;
    own.at(x, y, z, 0, yaw, 0, s, char, k, 0, ...col);
    rest.at(x, y, z, 0, yaw, 0, s, char, k, 0);
  }
  lamp(x, y, z) {
    (this.P.lamp ??= [this.lamps()])[0].at(x, y, z, 0, 0, 0, 1, 0, 0.5, 0);
  }
  end() {
    for (const k in this.P) for (const p of this.P[k]) p.end();
  }
}
// the light of a shelter's door and of the lamp in the middle, soft pictures in a store that is there anyway
export const door_light = (puffs, night, x, y, z, yaw, k = 1) =>
  night > 0.1 && puffs.put(x + Math.sin(yaw) * 1.05 * k, y + 0.7 * k, z + Math.cos(yaw) * 1.05 * k, 1.1 * k, 0, 0, 0, 0, 0.62, 0.92, 1, 0.5 * night);
