// Street furniture. All dimensions in tiles. +z faces the street.
// Both kits use the same palette lookup and model/part convention.
import * as THREE from 'three';
import { bx, cy, rod, lie, lathe, part, M, C } from '../models.js';

const sides = [-1, 1],
  H = Math.PI / 2,
  tyre = '#23242a',
  glass = '#285268|9',
  enamel = '#edf2e8|9',
  mint = '#4fffe2',
  rust = '#a13f2a|9',
  blue = '#266aa2|9',
  yellow = '#f6b12c|9',
  olive = '#676942|9',
  black = C.dark,
  steel = C.steel,
  brass = C.brass,
  log = C.beam;
// The named swatches from kit.js, kept independent of the renderer and world initialisation.
// A caller baking colours into a shared mesh can also pass #rrggbb directly.
const swatches = {
  honey: '#c4aa82',
  grey: '#a19d94',
  white: '#ece4d0',
  red: '#ab7058',
  dark: '#686d77',
  oak: '#775940',
  pine: '#ab8a62',
  black: '#26232a',
  clay: '#9a523c',
  slate: '#526478',
  moss: '#63704e',
  straw: '#a08358',
  plum: '#6d4559',
  copper: '#619586',
  crimson: '#a52a2a',
  gold: '#e0a72c',
  navy: '#26447a',
  forest: '#2f6039',
  teal: '#2b858a',
  orange: '#d06a22',
  violet: '#643f88',
  sky: '#6fa9d0',
  rose: '#c5657a',
  sand: '#c4ad7d',
};
export function palette({ stone = 'honey', timber = 'oak', roof = 'clay', c1 = 'navy', c2 = 'gold' } = {}) {
  const color = (v, mt) => (typeof v === 'string' && v.startsWith('#') ? v : swatches[v] || swatches.navy) + '|' + mt;
  return {
    stone: color(stone === 'white' ? '#d8d1c2' : stone, 4),
    timber: color(timber === 'black' ? '#3d352e' : timber, 1),
    roof: color(roof, roof === 'straw' ? 2 : 5),
    c1: color(c1, 6),
    c2: color(c2, 6),
  };
}
export function model(name, age, [w, d, h], draw, lights = []) {
  return {
    name,
    age,
    size: { w, d, h },
    lights,
    make(k, look) {
      const colors = palette(look),
        parts = [];
      function build(far) {
        const shapes = [];
        const add = (...g) => shapes.push(...g);
        const moving = (id, kind, axis, at, ...geos) => parts.push({ id, kind, axis, at, geo: M(geos) });
        draw({ add, far, moving, ...colors });
        return M(shapes);
      }
      return { body: build(false), parts, far: build(true) };
    },
  };
}
export const KIT = {};
const register = (age) => (id, name, size, draw, lights) => (KIT[id] = model(name, age, size, draw, lights));
const medieval = register('medieval'),
  gunpowder = register('gunpowder'),
  industrial = register('industrial'),
  worldwar = register('worldwar'),
  modern = register('modern'),
  future = register('future'),
  space = register('space');
const lump = (c, x, y, z, w, h, d) => part(new THREE.IcosahedronGeometry(1), c, [x, y, z], [0, 0.36, 0], [w, h, d]);
const rim = (r, t, c, x, y, z, axis = 'z', n = 10) =>
  part(new THREE.TorusGeometry(r, t, 4, n), c, [x, y, z], axis === 'x' ? [0, H, 0] : axis === 'y' ? [H, 0, 0] : [0, 0, 0]);
const tilt = (w, h, d, c, x, y, z, a) => part(new THREE.BoxGeometry(w, h, d), c, [x, y, z], [a, 0, 0]);
const spindle = (c, profile, n = 8, x = 0, z = 0) => part(lathe(profile, n), c, [x, 0, z]);
const light = (y, x = 0, z = 0, k = 0.48) => [{ x, y, z, k }];

medieval('cart', 'Apple cart', [0.87, 1.73, 0.79], ({ add, timber, far, moving }) => {
  add(bx(0.63, 0.14, 0.87, timber, 0, 0.21, -0.19));
  if (far) return add(bx(0.58, 0.23, 0.76, C.apple, 0, 0.35, -0.19), bx(0.33, 0.06, 0.68, log, 0, 0.22, 0.52));
  for (const s of sides) {
    add(
      bx(0.048, 0.07, 1.45, log, s * 0.19, 0.208, 0.075),
      bx(0.05, 0.21, 0.89, C.pale, s * 0.3, 0.34, -0.19),
      bx(0.56, 0.19, 0.05, timber, 0, 0.34, -0.19 + s * 0.42),
    );
    const spokes = [lie(0.052, 0.13, 6, black, 0, -0.052, 0, 'x'), rim(0.225, 0.028, log, 0, 0, 0, 'x')];
    for (let i = 0; i < 3; i++) {
      const y = 0.22 * Math.cos((i * Math.PI) / 3),
        z = 0.22 * Math.sin((i * Math.PI) / 3);
      spokes.push(rod([0, -y, -z], [0, y, z], 0.028, C.pale));
    }
    moving('wheel' + s, 'wheel', 'x', [s * 0.365, 0.25, -0.2], ...spokes);
  }
  for (let i = 0; i < 6; i++) add(lump(i % 3 ? C.apple : C.lime, ((i % 2) - 0.5) * 0.255, 0.54, -0.47 + 0.264 * (i >> 1), 0.153, 0.153, 0.153));
});
medieval('well', 'Bucket well', [1, 0.91, 1.34], ({ add, far, timber, roof, stone }) => {
  add(cy(0.39, 0.37, 0.35, far ? 4 : 10, stone));
  if (far) return add(bx(0.1, 0.69, 0.1, timber, 0, 0.35), bx(0.93, 0.18, 0.7, roof, 0, 1.02));
  add(
    spindle(C.stoneW, [
      [0.39, 0.32],
      [0.43, 0.36],
      [0.43, 0.43],
      [0.3, 0.43],
      [0.3, 0.32],
    ]),
    cy(0.303, 0.303, 0.02, 10, glass, 0, 0.35),
    lie(0.05, 0.97, 8, log, 0, 0.76, 0, 'x'),
    rod([0, 0.81, 0], [0, 0.47, 0], 0.02, C.rope),
    cy(0.107, 0.08, 0.136, 7, timber, 0, 0.45),
  );
  for (const s of sides) add(bx(0.075, 0.84, 0.095, timber, s * 0.34, 0.34), tilt(0.99, 0.072, 0.5, roof, 0, 1.16, s * 0.194, s * 0.55));
  add(bx(1, 0.075, 0.09, C.copper, 0, 1.26));
});
medieval('stall', 'Stripe market', [1.55, 1.12, 1.39], ({ add, far, c1, timber }) => {
  add(bx(1.32, 0.43, 0.61, timber, 0, 0, 0.095));
  if (far) return add(bx(1.18, 0.84, 0.09, log, 0, 0.43, -0.31), bx(1.53, 0.13, 1, c1, 0, 1.17));
  for (const s of sides) for (const t of sides) add(bx(0.057, 1.19 - t * 0.095, 0.057, log, s * 0.62, 0, t * 0.37));
  for (let i = -3; i <= 3; i++) {
    const c = i % 2 ? C.linen : c1;
    add(tilt(0.219, 0.052, 1.08, c, i * 0.22, 1.216, 0, 0.214), bx(0.217, i % 2 ? 0.105 : 0.15, 0.048, c, i * 0.22, i % 2 ? 0.995 : 0.95, 0.51));
  }
  for (let i = -1; i <= 1; i++) for (const z of [0, 0.25]) add(lump([C.apple, C.gold, C.leaf][i + 1], i * 0.418, 0.49, z, 0.213, 0.139, 0.158));
});
medieval('hay', 'Hayrick', [1.18, 1.15, 1.26], ({ add, far }) => {
  add(cy(0.52, 0.57, 0.65, far ? 5 : 10, C.thatch), cy(0.046, 0.57, 0.52, far ? 5 : 10, C.thatch2, 0, 0.65));
  if (!far) add(cy(0.038, 0.043, 1.26, 6, log), rim(0.544, 0.029, log, 0, 0.39, 0, 'y'));
});
medieval('anvil', 'Smith’s stump', [1.09, 0.52, 0.72], ({ add, far }) => {
  add(cy(0.217, 0.26, 0.4, far ? 4 : 8, C.bark), bx(0.29, 0.17, 0.21, black, 0, 0.4), bx(0.53, 0.13, 0.25, C.iron, 0, 0.57));
  if (!far)
    add(
      part(new THREE.CylinderGeometry(0.02, 0.108, 0.29, 7), steel, [0.395, 0.606, 0], [0, 0, -H]),
      bx(0.4, 0.05, 0.32, C.iron, 0, 0.388),
      rim(0.235, 0.025, black, 0, 0.22, 0, 'y'),
    );
});
medieval('casks', 'Ale casks', [1.01, 0.67, 0.68], ({ add, far, timber }) => {
  for (const s of sides) {
    const x = s * 0.24,
      z = s * 0.1,
      h = s === 1 ? 0.48 : 0.67;
    if (far) add(cy(0.206, 0.225, h, 5, timber, x, 0, z));
    else {
      add(
        spindle(
          timber,
          [
            [0.189, 0],
            [0.232, h * 0.5],
            [0.19, h],
            [0, h],
          ],
          8,
          x,
          z,
        ),
      );
      for (const y of [0.18, 0.81]) add(cy(0.216, 0.216, 0.045, 8, black, x, h * y, z));
    }
  }
});
medieval(
  'shrine',
  'Wayside shrine',
  [0.67, 0.64, 1.34],
  ({ add, far, stone, roof }) => {
    add(bx(0.42, 1, 0.37, stone), cy(0.03, 0.443, 0.325, 4, roof, 0, 1, 0, Math.PI / 4));
    if (!far)
      add(
        bx(0.58, 0.17, 0.55, C.stoneW),
        bx(0.293, 0.4, 0.05, log, 0, 0.49, 0.186),
        lie(0.108, 0.038, 8, C.glow, 0, 0.58, 0.222),
        bx(0.65, 0.063, 0.56, C.pale, 0, 0.97),
      );
  },
  light(0.75, 0, 0.34),
);
medieval('signpost', 'Fork in the road', [1.37, 0.53, 1.26], ({ add, far, timber, c1, c2 }) => {
  add(bx(0.1, 1.26, 0.1, log));
  for (const s of sides) {
    const y = 0.867 + s * 0.125;
    add(bx(0.82, 0.193, 0.054, timber, s * 0.129, y, 0.074, s * 0.24));
    if (!far) add(part(new THREE.ConeGeometry(0.135, 0.178, 4), s === 1 ? c1 : c2, [s * 0.58, y + 0.098, -0.031], [0, 0, -s * H]));
  }
});

gunpowder('fountain', 'Golden fountain', [1.44, 1.44, 1.31], ({ add, far, stone }) => {
  add(cy(0.71, 0.665, 0.25, far ? 4 : 12, stone), cy(0.092, 0.154, 0.88, far ? 3 : 8, stone, 0, 0.22));
  if (far) return add(bx(0.54, 0.126, 0.54, brass, 0, 0.86));
  add(
    cy(0.626, 0.63, 0.025, 12, '#42969b|9', 0, 0.248),
    rim(0.672, 0.054, stone, 0, 0.26, 0, 'y', 12),
    cy(0.34, 0.12, 0.18, 9, C.stoneW, 0, 0.722),
    lump(brass, 0, 1.153, 0, 0.16, 0.166, 0.16),
  );
  for (const s of sides) add(rod([s * 0.3, 0.89, 0], [s * 0.466, 0.27, 0], 0.028, '#acebea'));
});
gunpowder('powder', 'Powder wagon', [0.94, 1.64, 1.1], ({ add, far, c1, timber }) => {
  add(bx(0.674, 0.318, 1.14, timber, 0, 0.234, -0.16));
  if (far) return add(bx(0.71, 0.4, 1.15, C.linen, 0, 0.55, -0.16), bx(0.34, 0.062, 0.75, log, 0, 0.24, 0.43));
  add(
    part(new THREE.CylinderGeometry(0.375, 0.375, 1.16, 8, 1, false, -H, Math.PI), C.linen, [0, 0.672, -0.16], [-H, 0, 0]),
    bx(0.745, 0.148, 1.166, c1, 0, 0.538, -0.16),
  );
  for (const s of sides) {
    add(bx(0.057, 0.068, 1.48, log, s * 0.177, 0.235, 0.085));
    for (const t of sides)
      add(lie(0.22, 0.088, 9, log, s * 0.386, 0, -0.16 + t * 0.389, 'x'), lie(0.069, 0.117, 7, brass, s * 0.4, 0.151, -0.16 + t * 0.389, 'x'));
  }
});
gunpowder(
  'brazier',
  'Watch fire',
  [0.72, 0.72, 1.15],
  ({ add, far }) => {
    add(cy(0.106, 0.224, 0.63, far ? 3 : 7, black), cy(0.34, 0.144, 0.246, far ? 4 : 8, C.iron, 0, 0.605));
    if (far) return add(cy(0, 0.244, 0.306, 4, C.glow, 0, 0.835));
    for (let i = -1; i <= 1; i++)
      add(cy(0.01, 0.124, i ? 0.219 : 0.324, 5, C.glow, 0.13 * i, 0.824, 0), rod([i * 0.116, 0.805, -0.188], [i * 0.149, 0.92, 0.18], 0.056, C.bark));
  },
  light(1, 0, 0, 0.85),
);
gunpowder('shot', 'Round shot', [1.12, 1.28, 0.91], ({ add, far }) => {
  add(bx(1, 0.1, 1, log));
  if (far) return add(cy(0.21, 0.636, 0.61, 6, C.iron, 0, 0.1));
  for (let n = 3; n > 0; n--)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) add(lump(black, (i - (n - 1) / 2) * 0.306, 0.24 + (3 - n) * 0.247, (j - (n - 1) / 2) * 0.306, 0.172, 0.172, 0.172));
});
gunpowder('notices', 'Town notices', [1.44, 0.56, 1.64], ({ add, far, timber, roof, c2 }) => {
  add(bx(1.213, 0.74, 0.126, timber, 0, 0.65));
  for (const s of sides) add(bx(0.084, 1.452, 0.084, log, s * 0.511, 0, -0.066));
  if (!far) {
    for (const s of sides) add(tilt(1.42, 0.083, 0.302, roof, 0, 1.49, s * 0.121, s * 0.48));
    for (let i = -1; i <= 1; i++)
      add(bx(0.3, 0.4 + i * 0.055, 0.025, C.linen, i * 0.345, 0.78, 0.068), lie(0.046, 0.025, 6, i ? C.red : c2, i * 0.345, 0.813, 0.09));
  }
});
gunpowder('sundial', 'Sun dial', [0.91, 0.91, 0.92], ({ add, far, stone }) => {
  add(cy(0.16, 0.306, 0.54, far ? 4 : 8, stone), cy(0.44, 0.28, 0.092, far ? 5 : 10, brass, 0, 0.54));
  if (!far) {
    add(rod([0, 0.635, 0.16], [0, 0.9, -0.163], 0.052, black));
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      add(bx(0.03, 0.022, i % 3 ? 0.072 : 0.128, black, 0.34 * Math.sin(a), 0.63, 0.34 * Math.cos(a), a));
    }
  }
});
gunpowder('pikes', 'Pike rack', [1.37, 0.74, 1.8], ({ add, far, timber }) => {
  add(bx(1.19, 0.124, 0.54, timber));
  if (far) return add(bx(0.72, 1.5, 0.088, C.pale, 0, 0.12), bx(1, 0.174, 0.15, steel, 0, 1.62));
  for (const s of sides) for (const t of sides) add(rod([s * 0.557, 0, t * 0.33], [s * 0.557, 1.11, 0], 0.076, log));
  add(bx(1.345, 0.091, 0.095, timber, 0, 1));
  for (let i = -2; i <= 2; i++)
    add(rod([i * 0.209, 0.09, 0.185], [i * 0.209, 1.5, 0.024], 0.046, C.pale), cy(0, 0.085, 0.33, 4, steel, i * 0.209, 1.455, 0.024));
});
gunpowder('wash', 'Dyers’ line', [2.19, 0.48, 1.37], ({ add, far, c1, c2 }) => {
  for (const s of sides) add(bx(0.071, 1.37, 0.07, log, s * 1.03));
  if (far) return add(bx(2.12, 0.588, 0.049, c1, 0, 0.644));
  add(bx(2.18, 0.032, 0.03, C.rope, 0, 1.228));
  for (let i = -2; i <= 2; i++)
    add(tilt(0.38, i % 2 ? 0.61 : 0.83, 0.052, [c1, c2, C.linen, c1, c2][i + 2], i * 0.4, i % 2 ? 0.939 : 0.84, 0.017, -0.11 + i * 0.15));
});
function pole(electric) {
  return ({ add, far, timber }) => {
    const c = electric ? C.stone : timber;
    add(bx(0.106, 2.32, 0.106, c), bx(1.207, 0.087, 0.097, black, 0, 2.006, 0.059));
    if (far) return add(bx(electric ? 0.43 : 0.879, electric ? 0.482 : 0.08, 0.177, electric ? steel : c, 0, electric ? 1.322 : 1.68));
    if (electric)
      add(
        cy(0.204, 0.204, 0.5, 9, steel, 0.18, 1.279),
        cy(0.219, 0.219, 0.065, 9, black, 0.18, 1.772),
        rod([0.18, 1.8, 0], [0.435, 2.104, 0.057], 0.023, tyre),
      );
    for (const h of electric ? [2] : [2, 1.677]) {
      if (h < 2) add(bx(1.025, 0.084, 0.085, log, 0, h, 0.062));
      for (const x of [-0.435, -0.216, 0.216, 0.435]) {
        add(cy(0.05, 0.063, 0.118, 6, electric ? glass : '#8cb8a4|9', x, h + 0.08, 0.055));
      }
    }
    for (const s of sides) add(rod([0, 1.587, 0], [s * 0.4, 2.028, 0.047], 0.037, black));
  };
}
industrial('telegraph', 'Telegraph pole', [1.22, 0.33, 2.33], pole(false));
industrial(
  'gasLamp',
  'Gas lamp',
  [0.51, 0.51, 1.84],
  ({ add, far }) => {
    add(cy(0.036, 0.077, 1.28, far ? 3 : 7, black), cy(0.199, 0.12, 0.32, far ? 4 : 6, C.glow, 0, 1.275));
    if (far) return add(cy(0, 0.235, 0.21, 5, black, 0, 1.595));
    add(
      spindle(black, [
        [0.146, 0],
        [0.135, 0.11],
        [0.089, 0.159],
        [0.078, 0.366],
        [0.044, 0.457],
      ]),
      cy(0.241, 0.028, 0.16, 6, black, 0, 1.116),
      cy(0.04, 0.246, 0.138, 6, black, 0, 1.598),
      cy(0.03, 0.053, 0.113, 6, brass, 0, 1.723),
    );
    for (let i = 0; i < 6; i++) {
      const x = Math.sin((i * Math.PI) / 3),
        z = Math.cos((i * Math.PI) / 3);
      add(rod([x * 0.117, 1.257, z * 0.117], [x * 0.205, 1.62, z * 0.205], 0.026, black));
    }
  },
  light(1.47, 0, 0, 0.85),
);
industrial('postbox', 'Pillar box', [0.52, 0.52, 1.03], ({ add, far }) => {
  add(cy(0.199, 0.199, 0.881, far ? 5 : 10, rust), cy(0.115, 0.256, 0.118, far ? 5 : 10, rust, 0, 0.874));
  if (!far)
    add(
      cy(0.216, 0.238, 0.165, 10, black),
      cy(0.248, 0.243, 0.061, 10, black, 0, 0.845),
      bx(0.218, 0.056, 0.026, tyre, 0, 0.701, 0.19),
      bx(0.139, 0.158, 0.023, C.linen, 0, 0.412, 0.191),
    );
});
industrial('pump', 'Water pump', [1.08, 1.16, 1.04], ({ add, far }) => {
  add(cy(0.095, 0.127, 0.86, far ? 4 : 8, '#306455|9'), bx(0.085, 0.094, 0.452, black, 0, 0.643, 0.209));
  if (!far)
    add(
      cy(0.097, 0.213, 0.208, 8, black),
      cy(0.047, 0.15, 0.126, 8, brass, 0, 0.849),
      rod([-0.081, 0.88, 0], [-0.51, 0.549, 0], 0.05, black),
      bx(0.089, 0.132, 0.087, brass, 0, 0.548, 0.396),
      cy(0.165, 0.127, 0.278, 8, C.pale, 0, 0, 0.396),
      cy(0.14, 0.14, 0.017, 8, glass, 0, 0.27, 0.396),
    );
});
industrial('bench', 'Park bench', [1.26, 0.53, 0.64], ({ add, far, timber }) => {
  add(bx(1.24, 0.07, 0.436, timber, 0, 0.244), tilt(1.24, 0.226, 0.063, C.pale, 0, 0.493, -0.204, -0.14));
  if (far) return add(bx(0.78, 0.25, 0.28, black));
  for (const s of sides)
    add(
      bx(0.069, 0.265, 0.385, black, s * 0.493),
      bx(0.067, 0.369, 0.061, black, s * 0.493, 0.247, -0.251),
      rod([s * 0.496, 0.303, 0.128], [s * 0.496, 0.447, 0.128], 0.049, black),
      bx(0.062, 0.049, 0.365, black, s * 0.496, 0.44),
    );
});
industrial('coal', 'Coal tub', [0.92, 1.05, 0.89], ({ add, far }) => {
  add(bx(0.578, 0.128, 0.812, black, 0, 0.112), bx(0.808, 0.396, 1, C.iron, 0, 0.237));
  if (far) return add(bx(0.65, 0.18, 0.939, tyre, 0, 0.632));
  for (const s of sides)
    for (const t of sides)
      add(
        lie(0.137, 0.077, 8, steel, s * 0.363, 0, t * 0.32, 'x'),
        lump(tyre, s * 0.153, 0.65, t * 0.218, 0.293, 0.21, 0.315),
        bx(0.054, 0.405, 0.054, steel, s * 0.401, 0.247, t * 0.405),
      );
  add(bx(0.873, 0.065, 1.05, rust, 0, 0.608));
});
industrial('kiosk', 'News kiosk', [1.23, 1.23, 1.73], ({ add, far, c1 }) => {
  add(cy(0.519, 0.483, 1.16, far ? 4 : 8, c1, 0, 0, 0, Math.PI / 8), cy(0.119, 0.657, 0.397, far ? 4 : 8, '#437160|9', 0, 1.16, 0, Math.PI / 8));
  if (!far) {
    add(
      cy(0.534, 0.534, 0.53, 8, glass, 0, 0.581, 0, Math.PI / 8),
      bx(1.018, 0.067, 0.37, log, 0, 0.536, 0.409),
      cy(0.031, 0.075, 0.188, 6, brass, 0, 1.528),
    );
    for (const s of sides) add(bx(.049,.593,.055,brass,s*.185,.576,.486));
    for (let i = -1; i <= 1; i++)
      add(tilt(0.265, 0.315, 0.045, C.linen, i * 0.287, 0.392, 0.545, 0.34), bx(0.21, 0.069, 0.073, i ? rust : blue, i * 0.287, 0.444, 0.579));
  }
});
industrial('clock', 'Station clock', [0.71, 0.39, 1.94], ({ add, far }) => {
  add(bx(0.096, 1.369, 0.11, black), lie(0.336, 0.14, far ? 7 : 12, C.linen, 0, 1.242, 0));
  if (!far)
    add(
      cy(0.09, 0.175, 0.36, 7, black),
      rim(0.329, 0.036, black, 0, 1.578, 0.063),
      rod([0, 1.578, 0.085], [0.123, 1.761, 0.085], 0.026, black),
      rod([0, 1.578, 0.089], [-0.116, 1.643, 0.089], 0.039, black),
      lie(0.033, 0.051, 7, brass, 0, 1.545, 0.091),
    );
});

function car(old) {
  return ({ add, far, c1 }) => {
    const paint = old ? olive : c1;
    add(bx(0.758, 0.246, 1.586, paint, 0, 0.132), bx(0.653, 0.282, 0.841, glass, 0, 0.372, -0.109), bx(0.69, 0.064, 0.863, paint, 0, 0.65, -0.109));
    if (far) return;
    for (const s of sides) {
      add(
        bx(0.039, 0.313, 0.054, paint, s * 0.323, 0.359, -0.179),
        bx(0.816, 0.071, 0.071, steel, 0, 0.14, s * 0.795),
        lie(0.068, 0.06, 7, C.glow, s * 0.26, 0.216, 0.79),
        bx(0.144, 0.073, 0.044, C.apple, s * 0.262, 0.245, -0.8),
      );
      for (const t of sides)
        add(
          lie(0.153, 0.101, 9, tyre, s * 0.378, 0, t * 0.511, 'x'),
          lie(0.074, 0.04, 7, steel, s * 0.421, 0.079, t * 0.511, 'x'),
          bx(0.043, 0.281, 0.049, paint, s * 0.325, 0.372, -0.107 + t * 0.412),
        );
      if (old) add(bx(0.107, 0.1, 1.46, olive, s * 0.384, 0.278));
    }
    add(bx(0.27, 0.14, 0.039, black, 0, 0.21, 0.799));
    if (old) add(lie(0.18, 0.13, 9, tyre, 0, 0.186, -0.864), bx(0.15, 0.034, 0.155, C.linen, 0, 0.373, 0.564));
  };
}
worldwar('electricPole', 'Electric pole', [1.22, 0.51, 2.32], pole(true));
worldwar('staffCar', 'Staff car', [0.9, 1.9, 0.72], car(true));
worldwar('shelter', 'Street shelter', [1.85, 1.49, 1.21], ({ add, far }) => {
  add(bx(1.604, 0.924, 1.196, C.stone), bx(1.831, 0.171, 1.43, olive, 0, 0.911), bx(0.648, 0.746, 0.181, tyre, 0, 0, 0.579));
  if (!far) {
    add(
      bx(0.84, 0.12, 0.409, C.stoneW, 0, 0.725, 0.524),
      bx(0.151, 0.434, 0.061, C.linen, 0, 0.275, 0.687),
      bx(0.42, 0.141, 0.057, C.linen, 0, 0.42, 0.694),
    );
    for (const s of sides) add(bx(0.24, 0.063, 0.048, black, s * 0.567, 0.628, 0.599), cy(0.113, 0.12, 0.204, 6, black, s * 0.692, 1.006, -0.386));
  }
});
worldwar('sandbags', 'Sandbags', [1.69, 0.53, 0.73], ({ add, far }) => {
  if (far) return add(bx(1.62, 0.631, 0.456, '#97835c|6'));
  for (let i = 0; i < 4; i++) {
    const n = i % 2 ? 3 : 4;
    for (let j = 0; j < n; j++)
      add(
        part(
          new THREE.IcosahedronGeometry(1),
          ['#a2986c|6', '#908158|6', '#c2ae7d|6'][(i + j) % 3],
          [(j - (n - 1) / 2) * 0.407, 0.106 + i * 0.161, 0.034 * Math.sin(j * 4 + i)],
          [0, 0.093 * i, 0],
          [0.263, 0.127, 0.261],
        ),
      );
  }
});
worldwar('barrier', 'Check point', [1.74, 0.68, 0.86], ({ add, far }) => {
  for (const s of sides) add(bx(0.107, 0.815, 0.161, log, s * 0.606));
  if (far) return add(bx(1.723, 0.24, 0.11, C.linen, 0, 0.522, 0.093));
  for (const s of sides) add(bx(0.13, 0.107, 0.663, black, s * 0.604));
  for (let i = -4; i <= 4; i++) add(bx(0.191, 0.246, 0.093, i % 2 ? C.linen : rust, i * 0.191, 0.519, 0.12));
});
worldwar('fuel', 'Fuel drums', [1.08, 1.04, 0.74], ({ add, far }) => {
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.267,
      z = i === 1 ? -0.233 : 0.238,
      c = i === 1 ? rust : olive;
    add(cy(0.249, 0.249, 0.722, far ? 3 : 9, c, x, 0, z));
    if (!far)
      add(
        cy(0.262, 0.262, 0.04, 9, black, x, 0.535, z),
        cy(0.263, 0.263, 0.04, 9, black, x, 0.147, z),
        cy(0.044, 0.044, 0.029, 6, steel, x + 0.112, 0.72, z),
      );
  }
});
worldwar(
  'searchlight',
  'Searchlight',
  [0.96, 0.96, 1.42],
  ({ add, far }) => {
    add(cy(0.091, 0.361, 0.671, far ? 3 : 8, olive));
    if (far) return add(bx(0.72, 0.719, 0.646, black, 0, 0.633), bx(0.649, 0.65, 0.055, C.glow, 0, 0.67, 0.333));
    for (const s of sides) add(rod([0, 0.598, 0], [s * 0.383, 1, 0], 0.087, olive), lie(0.082, 0.114, 7, steel, s * 0.366, 0.914, 0, 'x'));
    for (const [z, r, l, c] of [
      [0, 0.356, 0.659, black],
      [0.299, 0.38, 0.106, olive],
      [0.355, 0.32, 0.023, C.glow],
    ]) {
      add(part(new THREE.CylinderGeometry(r, r, l, 11), c, [0, 0.934 + z * 0.4, z * 0.916], [1.159, 0, 0]));
    }
  },
  light(1.28, 0, 0.62, 0.83),
);
worldwar('siren', 'Air raid siren', [0.97, 0.97, 1.87], ({ add, far }) => {
  add(bx(0.122, 1.669, 0.122, C.iron), cy(0.134, 0.245, 0.222, far ? 4 : 8, rust, 0, 1.626));
  if (far) return add(bx(0.86, 0.259, 0.3, rust, 0, 1.362));
  for (let i = 0; i < 4; i++) {
    const a = i * H;
    add(
      part(new THREE.CylinderGeometry(0.191, 0.045, 0.423, 7), rust, [0, 1.492, 0.245], [H, 0, 0]).rotateY(a),
      lie(0.159, 0.014, 7, tyre, 0, 1.333, 0.461).rotateY(a),
    );
  }
});
modern('trafficLight', 'Traffic lights', [0.416, 0.5, 1.752], ({ add, far }) => {
  add(bx(0.083, 1.29, 0.082, black), bx(0.32, 0.734, 0.211, black, 0, 1));
  if (far) return add(bx(0.196, 0.181, 0.042, '#46f78f', 0, 1.045, 0.113));
  add(cy(0.087, 0.14, 0.23, 7, steel));
  for (let i = 0; i < 3; i++)
    add(
      lie(0.085, 0.054, 8, ['#30ed86', '#d18018', '#dd3825'][i], 0, 1.059 + i * 0.228, 0.111),
      tilt(0.225, 0.031, 0.195, black, 0, 1.236 + i * 0.228, 0.143, 0.1),
    );
});
modern('parkedCar', 'Parked car', [0.89, 1.74, 0.73], car(false));
modern('busStop', 'Bus shelter', [1.85, 0.99, 1.448], ({ add, far, c1, c2 }) => {
  add(bx(1.598, 1.234, 0.085, glass, 0, 0, -0.337), tilt(1.821, 0.11, 0.941, c1, 0, 1.273, 0, -0.112));
  if (far) return add(bx(1.221, 0.25, 0.36, c2, 0, 0, 0.073));
  for (const s of sides) add(bx(0.078, 1.211, 0.085, steel, s * 0.759, 0, -0.244), bx(0.083, 0.294, 0.32, black, s * 0.459, 0, 0.023));
  add(
    bx(1.209, 0.081, 0.352, c2, 0, 0.279, 0.041),
    bx(0.427, 0.563, 0.035, C.linen, 0.425, 0.469, -0.284),
    bx(0.453, 0.083, 0.045, blue, 0.425, 0.94, -0.274),
    bx(1.82, 0.08, 0.078, enamel, 0, 1.223, 0.446),
  );
  for (const y of [0.582, 0.71, 0.838]) add(bx(0.323, 0.032, 0.041, black, 0.425, y, -0.256));
});
modern('container', 'Freight container', [2.22, 0.948, 0.948], ({ add, far, c1 }) => {
  add(bx(2.137, 0.87, 0.836, c1, 0, 0.023));
  if (far) return add(bx(0.108, 0.911, 0.902, steel, 1.052));
  for (const s of sides) {
    for (let i = -5; i <= 5; i++) add(bx(0.073, 0.816, 0.04, c1, i * 0.154, 0.052, s * 0.424));
    for (const y of [0, 0.859]) add(bx(2.193, 0.066, 0.944, black, 0, y));
    add(bx(0.044, 0.922, 0.883, steel, s * 1.076), bx(0.036, 0.844, 0.029, black, 1.108, 0.041, s * 0.17));
  }
});
modern(
  'billboard',
  'Sunset billboard',
  [2.346, 0.81, 1.976],
  ({ add, far, c1, c2 }) => {
    add(bx(0.174, 1.438, 0.181, steel), bx(2.28, 1.165, 0.14, black, 0, 0.797), bx(2.144, 1.018, 0.052, c1, 0, 0.86, 0.075));
    if (far) return;
    add(lie(0.296, 0.052, 12, c2, -0.53, 1.202, 0.119), bx(2.151, 0.154, 0.091, glass, 0, 0.867, 0.133));
    for (const [x, y, r, c] of [
      [0.55, 1.659, 0.491, '#598b80'],
      [0.159, 1.414, 0.315, '#8ec7b3'],
      [-0.636, 1.195, 0.334, '#417673'],
    ]) {
      add(part(new THREE.ConeGeometry(r, y - 0.98, 4), c, [x, (y + 0.98) / 2, 0.151], [0, 0, 0], [1, 1, 0.084]));
    }
    for (const s of sides)
      add(rod([s * 0.714, 1.914, 0], [s * 0.714, 1.914, 0.32], 0.037, steel), tilt(0.26, 0.074, 0.138, C.glow, s * 0.714, 1.879, 0.315, 0.49));
  },
  light(1.85, 0, 0.42),
);
modern('hydrant', 'Fire hydrant', [0.522, 0.448, 0.669], ({ add, far }) => {
  add(cy(0.129, 0.141, 0.53, far ? 5 : 9, rust), lie(0.075, 0.478, far ? 5 : 8, yellow, 0, 0.292, 0, 'x'));
  if (!far)
    add(
      cy(0.049, 0.163, 0.132, 8, rust, 0, 0.521),
      cy(0.186, 0.194, 0.092, 9, black),
      cy(0.159, 0.161, 0.06, 9, C.linen, 0, 0.427),
      lie(0.086, 0.099, 6, brass, 0, 0.229, 0.163),
    );
});
function tree(crown, pot) {
  return ({ add, far }) => {
    add(cy(0.367, 0.302, 0.323, far ? 4 : 8, pot), bx(0.098, 0.676, 0.101, C.bark, 0, 0.315));
    if (far) return add(part(new THREE.OctahedronGeometry(0.632), crown, [0, 1.247, 0]));
    add(cy(0.333, 0.319, 0.035, 8, C.soil, 0, 0.31), rim(0.366, 0.04, pot, 0, 0.309, 0, 'y', 8), lump(crown, 0.011, 1.384, 0, 0.514, 0.624, 0.447));
    for (const s of sides)
      add(
        rod([0, 0.668, 0], [s * 0.316, 1.149, 0.055], 0.06, C.bark),
        lump(s === 1 ? C.leaf2 : C.leaf, s * 0.303, 1.153, s * 0.073, 0.34, 0.401, 0.39),
      );
  };
}
modern('planter', 'Planter tree', [1.35, 1.23, 2.02], tree('#a5b54b|7', C.stoneW));
modern('phone', 'Phone booth', [0.685, 0.69, 1.5], ({ add, far }) => {
  add(bx(0.605, 1.32, 0.605, glass), bx(0.681, 0.152, 0.679, rust, 0, 1.306));
  if (far) return;
  for (const s of sides) {
    for (const t of sides) add(bx(0.065, 1.321, 0.064, rust, s * 0.286, 0, t * 0.286));
    for (const y of [0.447, 0.868]) add(bx(0.61, 0.049, 0.621, rust, 0, y, s * 0.006));
  }
  add(bx(0.623, 0.311, 0.624, rust), bx(0.468, 0.093, 0.031, C.glow, 0, 1.338, 0.337), bx(0.048, 0.22, 0.032, enamel, 0.152, 0.536, 0.315));
});

future('solar', 'Solar array', [1.861, 1.298, 1.35], ({ add, far }) => {
  add(bx(0.149, 0.753, 0.169, steel), tilt(1.851, 0.08, 1.249, enamel, 0, 0.914, 0, 0.573));
  if (far) return add(tilt(1.748, 0.038, 1.149, '#1d396c|9', 0, 0.959, 0.029, 0.573));
  add(cy(0.18, 0.4, 0.152, 7, black));
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++)
      add(tilt(0.332, 0.036, 0.363, i % 2 ? '#1d386a|9' : '#225481|9', i * 0.356, 0.961 - j * 0.21, 0.03 + j * 0.326, 0.573));
});
future('drone', 'Parcel drone', [1.37, 1.3, 1.241], ({ add, far, moving, c2 }) => {
  add(bx(0.537, 0.175, 0.494, enamel, 0, 0.925), bx(0.368, 0.298, 0.338, c2, 0, 0.633));
  if (far) return add(bx(1.213, 0.054, 0.95, black, 0, 1.026));
  add(bx(0.084, 0.306, 0.347, C.linen, 0, 0.632), lie(0.062, 0.056, 7, mint, 0, 0.94, 0.246));
  for (const s of sides)
    for (const t of sides) {
      const x = s * 0.424,
        z = t * 0.389;
      add(
        rod([s * 0.118, 0.994, t * 0.127], [x, 1.055, z], 0.069, black),
        cy(0.054, 0.073, 0.124, 6, steel, x, 1.013, z),
        rim(0.226, 0.022, enamel, x, 1.136, z, 'y'),
      );
      moving(
        'fan' + s + t,
        'rotor',
        'y',
        [x, 1.145, z],
        bx(0.404, 0.034, 0.053, black, 0, -0.017, 0, 0.59 * s * t),
        cy(0.043, 0.043, 0.064, 6, mint, 0, -0.016),
      );
    }
});
future('holo', 'Orbit projection', [1.198, 1.05, 1.76], ({ add, far }) => {
  add(cy(0.377, 0.519, 0.22, far ? 5 : 10, black));
  if (far) return add(part(new THREE.OctahedronGeometry(0.453), mint, [0, 1.024, 0]));
  add(
    cy(0.29, 0.346, 0.053, 9, mint, 0, 0.218),
    lump('#36c6de|9', 0, 1.017, 0, 0.348, 0.348, 0.348),
    part(new THREE.TorusGeometry(0.543, 0.037, 4, 12), mint, [0, 1.017, 0], [1.231, 0.452, 0.495]),
    lump(yellow, 0.439, 1.277, 0, 0.093, 0.093, 0.093),
  );
  for (let i = 0; i < 3; i++) add(cy(0.031, 0.046, 0.072, 5, mint, 0, 0.326 + i * 0.109));
});
future('charge', 'Charging point', [0.763, 0.588, 1.265], ({ add, far }) => {
  add(bx(0.438, 1.116, 0.323, enamel), bx(0.476, 0.453, 0.347, black, 0, 0.698), bx(0.509, 0.071, 0.358, mint, 0, 1.132));
  if (!far) {
    add(
      bx(0.572, 0.112, 0.516, steel),
      rim(0.21, 0.023, black, 0.247, 0.557, 0, 'x'),
      rod([0.252, 0.56, 0.213], [0.252, 0.876, 0.213], 0.046, black),
      bx(0.09, 0.163, 0.093, yellow, 0.256, 0.837, 0.202),
    );
    for (let i = -1; i <= 1; i++) add(bx(0.063, 0.139 + i * 0.05, 0.043, mint, i * 0.099, 0.819, 0.169));
  }
});
future('turbine', 'Wind flower', [1.89, 0.61, 2.35], ({ add, far, moving }) => {
  add(cy(0.046, 0.126, 1.506, far ? 4 : 8, enamel));
  if (far) return add(bx(1.561, 0.124, 0.103, steel, 0, 1.423, 0.117), bx(0.125, 0.831, 0.11, enamel, 0, 1.481, 0.117));
  add(cy(0.096, 0.295, 0.164, 8, black), lie(0.127, 0.355, 8, glass, 0, 1.355, 0));
  const blades = [lie(0.106, 0.16, 8, mint, 0, -0.106, 0)];
  for (let i = 0; i < 3; i++)
    blades.push(
      part(new THREE.CylinderGeometry(0.046, 0.151, 0.797, 5), enamel, [0, 0.456, 0], [0, 0, -0.115], [1, 1, 0.245]).rotateZ((i * 2 * Math.PI) / 3),
    );
  moving('blades', 'rotor', 'z', [0, 1.482, 0.2], ...blades);
});
future('mono', 'Single wheel courier', [0.58, 1.17, 1.18], ({ add, far, c1 }) => {
  add(lie(0.37, 0.224, far ? 6 : 10, tyre, 0, 0, 0, 'x'), bx(0.515, 0.343, 0.706, c1, 0, 0.644, -0.074));
  if (far) return;
  add(
    lie(0.252, 0.236, 10, steel, 0, 0.118, 0, 'x'),
    lie(0.124, 0.249, 8, mint, 0, 0.246, 0, 'x'),
    bx(0.44, 0.08, 0.804, black, 0, 0.962, -0.054),
    rod([0, 0.53, 0.192], [0, 1.06, 0.438], 0.094, enamel),
    bx(0.45, 0.073, 0.108, black, 0, 1.027, 0.439),
    bx(0.161, 0.079, 0.098, mint, 0, 0.907, 0.29),
  );
});
future('sort', 'Sorting bins', [1.568, 0.576, 0.87], ({ add, far }) => {
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.506,
      c = [yellow, blue, '#36a376|9'][i + 1];
    add(bx(0.466, 0.695, 0.526, c, x));
    if (!far)
      add(bx(0.487, 0.111, 0.548, enamel, x, 0.676), bx(0.303, 0.124, 0.032, black, x, 0.489, 0.264), lie(0.053, 0.041, 6, enamel, x, 0.213, 0.259));
  }
});
future('orchid', 'Orchid tree', [1.35, 1.23, 2.02], tree('#f08294|7', enamel));

space('dome', 'Garden dome', [1.834, 2, 1.215], ({ add, far }) => {
  add(cy(0.85, 0.914, 0.241, far ? 4 : 10, enamel));
  if (far) return add(cy(0.289, 0.82, 0.799, 6, glass, 0, 0.24));
  add(
    part(new THREE.SphereGeometry(0.795, 10, 4, 0, Math.PI * 2, 0, H), glass, [0, 0.22, 0]),
    cy(0.173, 0.233, 0.138, 8, enamel, 0, 0.97),
    rim(0.8, 0.044, mint, 0, 0.276, 0, 'y'),
  );
  for (let i = 0; i < 5; i++) add(part(new THREE.TorusGeometry(0.802, 0.024, 4, 8, Math.PI), enamel, [0, 0.216, 0], [0, (i * Math.PI) / 5, 0]));
  add(bx(0.58, 0.47, 0.35, enamel, 0, 0, 0.773), bx(0.426, 0.407, 0.036, black, 0, 0, 0.949), bx(0.284, 0.042, 0.038, mint, 0, 0.312, 0.973));
});
space('hatch', 'Airlock hatch', [1.329, 1.333, 0.432], ({ add, far }) => {
  add(cy(0.581, 0.659, 0.169, far ? 5 : 10, steel), cy(0.487, 0.526, 0.079, far ? 5 : 10, black, 0, 0.167));
  if (far) return;
  add(cy(0.418, 0.449, 0.034, 10, enamel, 0, 0.245), rim(0.217, 0.029, rust, 0, 0.354, 0, 'y', 8), cy(0.051, 0.076, 0.109, 7, black, 0, 0.265));
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    add(bx(0.132, 0.071, 0.112, i % 2 ? mint : yellow, 0.523 * Math.sin(a), 0.17, 0.523 * Math.cos(a), a));
    if (i < 3) add(bx(0.036, 0.028, 0.436, rust, 0, 0.34, 0, a));
  }
});
space('dish', 'Relay dish', [1.598, 1.73, 1.973], ({ add, far }) => {
  add(cy(0.107, 0.389, 0.917, far ? 4 : 8, enamel));
  if (far) return add(tilt(1.378, 0.189, 1.195, steel, 0, 1.173, 0, -0.782), bx(0.041, 0.46, 0.043, black, 0, 1.199));
  add(
    spindle(
      enamel,
      [
        [0, 0],
        [0.284, 0.018],
        [0.548, 0.106],
        [0.772, 0.331],
        [0.729, 0.365],
        [0.517, 0.169],
        [0.26, 0.079],
        [0, 0.061],
      ],
      12,
    )
      .rotateX(0.841)
      .translate(0, 0.915, 0),
    rod([0, 0.927, 0], [0, 1.563, 0.716], 0.045, black),
    lump(yellow, 0, 1.563, 0.716, 0.116, 0.116, 0.115),
  );
});
space(
  'beacon',
  'Landing beacon',
  [0.78, 0.78, 1.611],
  ({ add, far }) => {
    add(cy(0.132, 0.364, 0.327, far ? 3 : 8, black), bx(0.121, 0.785, 0.124, enamel, 0, 0.312), bx(0.308, 0.439, 0.301, C.glow, 0, 1.069));
    if (!far)
      add(cy(0.237, 0.188, 0.078, 8, steel, 0, 1.464), cy(0.184, 0.265, 0.112, 8, yellow, 0, 1.012), rim(0.316, 0.036, enamel, 0, 1.283, 0, 'y'));
  },
  light(1.304, 0, 0, 0.96),
);
space('pod', 'Sleep pod', [0.921, 0.92, 1.688], ({ add, far }) => {
  add(
    cy(0.387, 0.434, 0.266, far ? 3 : 8, steel),
    cy(0.354, 0.354, 1.12, far ? 4 : 8, glass, 0, 0.266),
    cy(0.225, 0.441, 0.262, far ? 3 : 8, enamel, 0, 1.386),
  );
  if (!far) for (const s of sides) add(bx(0.119, 1.225, 0.149, enamel, s * 0.346, 0.215), rim(0.363, 0.034, mint, 0, 0.831 + s * 0.47, 0, 'y', 8));
});
space('rover', 'Survey rover', [1.179, 1.561, 1.34], ({ add, far }) => {
  add(bx(0.824, 0.379, 1.282, enamel, 0, 0.272), bx(0.141, 0.572, 0.147, black, 0, 0.616, 0.294), bx(0.486, 0.201, 0.251, yellow, 0, 1.125, 0.302));
  if (!far) {
    for (const s of sides) {
      for (let i = -1; i <= 1; i++)
        add(lie(0.226, 0.183, 8, tyre, s * 0.479, 0, i * 0.513, 'x'), lie(0.123, 0.074, 6, steel, s * 0.539, 0.103, i * 0.513, 'x'));
      add(lie(0.079, 0.058, 7, glass, s * 0.112, 1.142, 0.449));
    }
    add(bx(0.674, 0.069, 0.58, blue, 0, 0.656, -0.281));
  }
});
space('oxygen', 'Oxygen rack', [1.277, 0.702, 1.295], ({ add, far }) => {
  add(bx(1.227, 0.144, 0.683, black));
  if (far) return add(bx(1.125, 0.879, 0.46, enamel, 0, 0.144), bx(1.107, 0.124, 0.485, blue, 0, 0.921));
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.387;
    add(
      cy(0.177, 0.177, 0.823, 7, enamel, x, 0.141),
      cy(0.068, 0.18, 0.145, 7, blue, x, 0.964),
      cy(0.058, 0.046, 0.107, 6, black, x, 1.106),
      bx(0.157, 0.042, 0.072, rust, x, 1.206),
      cy(0.186, 0.186, 0.084, 7, steel, x, 0.375),
    );
  }
});
space('scope', 'Star scope', [1.293, 1.43, 1.872], ({ add, far }) => {
  if (far)
    return add(
      bx(0.097, 1.171, 0.117, steel),
      tilt(0.425, 0.445, 1.342, enamel, 0, 1.196, 0, -0.56),
      tilt(0.493, 0.498, 0.203, black, 0, 1.516, 0.51, -0.56),
    );
  for (let i = 0; i < 3; i++)
    add(rod([0, 1.09, 0], [0.636 * Math.sin((i * 2 * Math.PI) / 3), 0.027, 0.636 * Math.cos((i * 2 * Math.PI) / 3)], 0.073, steel));
  add(lie(0.175, 0.612, 8, black, 0, 0.895, 0, 'x'));
  for (const [z, r, d, c] of [
    [0, 0.214, 1.32, enamel],
    [0.554, 0.252, 0.261, black],
    [0.699, 0.21, 0.04, blue],
    [-0.731, 0.094, 0.161, black],
  ])
    add(part(new THREE.CylinderGeometry(r, r, d, 9), c, [0, 1.194 + z * 0.531, z * 0.847], [1.011, 0, 0]));
});
