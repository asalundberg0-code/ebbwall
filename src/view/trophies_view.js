// The square of memory (sim/trophies.js): what stands on it, and how the ground under it changes with the ages.
// class Trophies: new Trophies(scene) · draw(campaign, dt) once a picture · clear()
//   trophy_model(id) one trophy, its foot at 0, looking to +z, about 1.5 wide · trophy_square(age, spots, height) the square with [[id, spot], ...] as one geometry
// Everything on the square is one mesh, built anew only when a trophy comes, moves or an age turns. A new one rises for three seconds on its own.
import * as THREE from 'three';
import { part, rod, lathe, bx, cy, M, memo, put, orb, turn } from './models.js';
import { Props } from './fx.js';
import { TROPHIES, SQUARE, square_of, trophy_spot } from '../sim/trophies.js';

const PI = Math.PI,
  H = PI / 2,
  GOLD = '#e6b53c|9',
  BRASS = '#c89138|9',
  BRONZE = '#8d6a3c|9',
  IRON = '#3a4146|9',
  STEEL = '#b4c0c6|9',
  OAK = '#8a5a34|1',
  DARKOAK = '#5a3a22|1',
  PALE = '#efe6d2|6',
  RED = '#b5352a|6',
  STONE = '#b8ae98|3',
  ICE = '#bfe2ee|0',
  UP = 1.35; // so much larger than life, to be seen from above
const tor = (R, r, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, n = 22, arc = PI * 2) =>
    part(new THREE.TorusGeometry(R, r, 7, n, arc), c, [x, y, z], [rx, ry, 0]),
  disc = (r, d, c, x, y, z, n = 22) => part(new THREE.CylinderGeometry(r, r, d, n), c, [x, y, z], [H, 0, 0]), // looks at you
  cone = (r, h, n, c, x, y, z, rx = 0, rz = 0) => part(new THREE.ConeGeometry(r, h, n), c, [x, y, z], [rx, 0, rz]),
  ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i)).flat();
// hanging cloth in strips, so that it has folds and a torn edge
const cloth = (w, h, c, x, y, z, torn = 0.1, n = 7) =>
  Array.from({ length: n }, (_, i) =>
    bx(w / n + 0.01, h - torn * ((i * 5) % 3), 0.03, c, x + (i + 0.5) * (w / n), y - h + torn * ((i * 5) % 3), z + Math.sin(i * 1.3) * 0.035),
  );

const SHAPE = {
  bridle: () => [
    // a stone horse's head that wears it
    part(new THREE.CylinderGeometry(0.17, 0.3, 0.8, 12), STONE, [0, 0.36, -0.12], [0.35, 0, 0], [0.8, 1, 1.15]),
    part(new THREE.SphereGeometry(0.21, 14, 10), STONE, [0, 0.84, 0.06], [0, 0, 0], [0.8, 0.95, 1.1]),
    part(new THREE.CylinderGeometry(0.11, 0.18, 0.5, 12), STONE, [0, 0.7, 0.33], [1.95, 0, 0], [0.85, 1, 1]),
    ...[-1, 1].flatMap((s) => [
      cone(0.05, 0.17, 6, STONE, s * 0.09, 1.07, 0, 0, -s * 0.2),
      orb(0.03, IRON, s * 0.15, 0.88, 0.17),
      tor(0.055, 0.014, GOLD, s * 0.14, 0.64, 0.44, 0, H),
    ]),
    ...[0, 1, 2, 3, 4].map((i) => bx(0.05, 0.16, 0.12, '#8f866f|3', 0, 0.96 - i * 0.16, -0.16 - i * 0.075)),
    tor(0.165, 0.024, GOLD, 0, 0.68, 0.39, 0.36, 0, 18),
    tor(0.2, 0.024, GOLD, 0, 0.84, 0.1, 0.1, 0, 18),
    rod([-0.15, 0.86, 0.12], [-0.13, 0.66, 0.42], 0.035, GOLD),
    rod([0.15, 0.86, 0.12], [0.13, 0.66, 0.42], 0.035, GOLD),
    rod([-0.14, 0.62, 0.44], [-0.2, 0.3, 0.02], 0.022, RED),
    rod([0.14, 0.62, 0.44], [0.2, 0.3, 0.02], 0.022, RED),
  ],
  stone: () => [
    part(new THREE.DodecahedronGeometry(0.5), '#8d9290|10', [0, 0.46, 0], [0.2, 0.4, 0], [1.1, 0.95, 0.9]),
    ...ring(7, (a, i) => [
      bx(0.05, 0.2, 0.02, GOLD, Math.sin((i - 3) * 0.24) * 0.5, 0.36 + (i % 2) * 0.05, 0.44 * Math.cos((i - 3) * 0.24) + 0.02, (i - 3) * 0.24),
    ]),
    bx(1, 0.08, 0.8, '#6f787d|4', 0, 0, 0),
  ],
  bell: () => [
    ...[-1, 1].flatMap((s) => [
      bx(0.1, 1.15, 0.12, DARKOAK, s * 0.5, 0, 0),
      rod([s * 0.5, 0.75, 0], [s * 0.24, 1.08, 0], 0.07, OAK),
      bx(0.16, 0.08, 0.5, DARKOAK, s * 0.5, 0, 0),
    ]),
    bx(1.2, 0.11, 0.14, OAK, 0, 1.1, 0),
    part(lathe([[0.36, 0], [0.33, 0.06], [0.25, 0.2], [0.21, 0.42], [0.17, 0.54], [0, 0.6]], 18), BRASS, [0, 0.44, 0]), // prettier-ignore
    tor(0.345, 0.025, GOLD, 0, 0.46, 0, H),
    cy(0.05, 0.05, 0.1, 8, IRON, 0, 1.02, 0),
    orb(0.075, IRON, 0, 0.42, 0),
    rod([0.05, 0.5, 0.33], [0.1, 0.74, 0.23], 0.02, '#2b2320|0'),
  ],
  mask: () => [
    rod([0, 0, -0.08], [0, 0.75, -0.08], 0.07, OAK, 8),
    part(new THREE.SphereGeometry(0.33, 16, 12), '#e9edf0|3', [0, 0.82, 0], [0, 0, 0], [0.82, 1.1, 0.5]),
    ...[-1, 1].flatMap((s) => [
      part(new THREE.SphereGeometry(0.075, 10, 8), '#1c2024|0', [s * 0.13, 0.9, 0.13], [0, 0, s * 0.4], [1.2, 0.75, 0.6]),
      rod([s * 0.06, 1.02, 0.12], [s * 0.4, 1.3, -0.16], 0.045, '#27303a|6'),
    ]),
    part(new THREE.ConeGeometry(0.09, 0.75, 8), '#d49a3a|0', [0, 0.72, 0.48], [H + 0.22, 0, 0]),
    ...[-2, -1, 0, 1, 2].map((i) =>
      part(new THREE.ConeGeometry(0.06, 0.45, 5), i % 2 ? '#8ea3b4|6' : '#27303a|6', [i * 0.09, 1.24, -0.06], [-0.25, 0, -i * 0.2], [1, 1, 0.4]),
    ),
  ],
  hammer: () => [
    bx(0.8, 0.12, 0.62, '#6f787d|4', 0, 0, 0),
    bx(0.72, 0.36, 0.4, '#23272b|9', 0, 0.12, 0),
    bx(0.08, 0.38, 0.42, GOLD, -0.24, 0.11, 0),
    bx(0.08, 0.38, 0.42, GOLD, 0.24, 0.11, 0),
    rod([0, 0.4, 0], [0, 1.3, 0], 0.11, DARKOAK, 10),
    ...[0, 1, 2, 3].map((i) => cy(0.065, 0.065, 0.05, 10, '#7a4a2c|6', 0, 0.86 + i * 0.09, 0)),
    orb(0.085, GOLD, 0, 1.33, 0),
  ],
  lens: () => [
    cy(0.3, 0.36, 0.1, 16, BRASS),
    rod([0, 0.08, 0], [0, 0.3, 0], 0.12, BRASS, 10),
    tor(0.5, 0.045, BRASS, 0, 0.82, 0, 0, 0, 20, PI * 2),
    tor(0.4, 0.05, GOLD, 0, 0.82, 0, 0, 0, 24),
    part(new THREE.SphereGeometry(0.385, 20, 12), '#a9d4e4|9', [0, 0.82, 0], [0, 0, 0], [1, 1, 0.22]),
    ...[-1, 1].map((s) => orb(0.07, BRASS, s * 0.5, 0.82, 0)),
  ],
  bearcrown: () => [
    part(new THREE.CylinderGeometry(0.4, 0.46, 0.24, 20), '#54402f|2', [0, 0.5, 0]),
    tor(0.42, 0.1, '#6a5138|2', 0, 0.42, 0, H),
    tor(0.4, 0.035, STEEL, 0, 0.62, 0, H),
    ...ring(8, (a, i) => [
      cone(0.065, i % 2 ? 0.3 : 0.44, 6, i % 2 ? '#e9e2cf|0' : STEEL, Math.sin(a) * 0.4, i % 2 ? 0.75 : 0.82, Math.cos(a) * 0.4),
    ]),
    ...[0, 1, 2].map((i) => orb(0.05, '#5aa5c4|9', Math.sin((i - 1) * 0.7) * 0.44, 0.6, Math.cos((i - 1) * 0.7) * 0.44)),
    cy(0.3, 0.42, 0.32, 14, '#8f866f|3'),
  ],
  book: () => [
    rod([0, 0, 0], [0, 0.6, 0], 0.13, DARKOAK, 10),
    cy(0.3, 0.34, 0.08, 12, DARKOAK),
    ...turn([bx(1.0, 0.05, 0.68, '#6b2a24|6', 0, 0, 0), ...[-1, 1].flatMap((s) => [part(new THREE.BoxGeometry(0.46, 0.09, 0.6), PALE, [s * 0.235, 0.1, 0], [0, 0, s * 0.12]), ...[0, 1, 2, 3, 4].map((i) => part(new THREE.BoxGeometry(0.3, 0.012, 0.02), '#4a3a2c|0', [s * 0.235, 0.152, -0.2 + i * 0.1], [0, 0, s * 0.12]))]), bx(0.05, 0.02, 0.74, RED, 0.02, 0.13, 0.05)], 0.55).map((g) => g.translate(0, 0.68, 0)), // prettier-ignore
    ...[-1, 1].map((s) => orb(0.05, GOLD, s * 0.47, 0.5, 0.3)),
  ],

  frozen_arrow: () => [
    part(new THREE.DodecahedronGeometry(0.42), ICE, [0, 0.34, 0], [0.3, 0.2, 0.1], [1.05, 0.95, 0.9]),
    ...[[-0.34, 0.24, 0.3], [0.36, 0.3, -0.2], [0.2, 0.18, 0.36]].map(([x, h, z]) => cone(0.13, h * 2, 5, '#dff2f8|0', x, h * 0.9, z)), // prettier-ignore
    rod([-0.05, 0.4, 0], [0.42, 1.35, 0.1], 0.05, OAK, 7),
    ...[0, 1, 2].map((i) => part(new THREE.BoxGeometry(0.02, 0.26, 0.18), i ? '#e8e8e4|6' : RED, [0.385, 1.27, 0.09], [0.1, (i * PI) / 1.5, -0.46])),
  ],
  knife: () => [
    bx(0.95, 0.12, 0.6, OAK, 0, 0, 0),
    part(new THREE.SphereGeometry(0.25, 12, 8), '#b57a3a|0', [-0.22, 0.2, 0.02], [0, 0.4, 0], [1.15, 0.7, 0.85]),
    ...turn([part(new THREE.CylinderGeometry(0.11, 0.015, 0.72, 4), STEEL, [0, 0.4, 0], [0, PI / 4, 0], [1, 1, 0.25]), bx(0.24, 0.05, 0.1, BRASS, 0, 0.76, 0), rod([0, 0.8, 0], [0, 1.12, 0], 0.1, '#33292a|1', 8), orb(0.065, BRASS, 0, 1.15, 0)], 0, 0, -0.2).map((g) => g.translate(0.2, 0.04, 0)), // prettier-ignore
  ],
  strike_drum: () => [
    part(new THREE.CylinderGeometry(0.44, 0.44, 0.56, 22), '#a23a2c|1', [0, 0.36, 0]),
    ...[0.1, 0.62].map((y) => tor(0.45, 0.035, BRASS, 0, y, 0, H)),
    cy(0.42, 0.42, 0.02, 22, PALE, 0, 0.635, 0),
    ...ring(10, (a) => [
      rod([Math.sin(a) * 0.46, 0.12, Math.cos(a) * 0.46], [Math.sin(a + 0.31) * 0.46, 0.6, Math.cos(a + 0.31) * 0.46], 0.02, PALE),
    ]),
    rod([-0.42, 0.69, 0.16], [0.3, 0.72, -0.12], 0.045, OAK, 7),
    rod([0.4, 0.69, 0.2], [-0.26, 0.75, -0.16], 0.045, OAK, 7),
    orb(0.06, OAK, 0.32, 0.73, -0.13),
    orb(0.06, OAK, -0.28, 0.76, -0.17),
  ],
  shelter_lamp: () => [
    cy(0.26, 0.3, 0.12, 14, IRON),
    cy(0.17, 0.2, 0.5, 14, '#ffd27a|11', 0, 0.14, 0),
    ...ring(6, (a) => [rod([Math.sin(a) * 0.24, 0.1, Math.cos(a) * 0.24], [Math.sin(a) * 0.24, 0.68, Math.cos(a) * 0.24], 0.03, IRON)]),
    ...[0.28, 0.48].map((y) => tor(0.24, 0.014, IRON, 0, y, 0, H)),
    part(new THREE.ConeGeometry(0.32, 0.22, 14), IRON, [0, 0.78, 0]),
    tor(0.16, 0.022, STEEL, 0, 1.02, 0, 0, 0, 16),
  ],
  six_day_clock: () => [
    bx(0.72, 0.16, 0.36, DARKOAK, 0, 0, 0),
    bx(0.6, 0.98, 0.28, '#6d4527|1', 0, 0.16, 0),
    disc(0.27, 0.05, GOLD, 0, 0.84, 0.14),
    disc(0.235, 0.05, '#f4efe2|3', 0, 0.84, 0.155),
    ...ring(6, (a) => [
      part(new THREE.BoxGeometry(0.035, 0.07, 0.02), '#2b2320|0', [Math.sin(a) * 0.18, 0.84 + Math.cos(a) * 0.18, 0.185], [0, 0, -a]),
    ]),
    rod([0, 0.84, 0.2], [0, 1.01, 0.2], 0.03, RED),
    rod([0, 0.84, 0.2], [0.09, 0.9, 0.2], 0.035, '#2b2320|0'),
    bx(0.3, 0.36, 0.03, '#23272b|9', 0, 0.22, 0.135),
    disc(0.08, 0.03, BRASS, 0.03, 0.33, 0.165, 14),
    part(new THREE.CylinderGeometry(0.02, 0.44, 0.24, 4), DARKOAK, [0, 1.26, 0], [0, PI / 4, 0], [1, 1, 0.55]),
  ],
  stopped_watch: () => [
    bx(0.7, 0.1, 0.4, '#6f787d|3', 0, 0, 0),
    rod([-0.24, 0.1, -0.08], [0, 0.44, -0.08], 0.05, STEEL),
    rod([0.24, 0.1, -0.08], [0, 0.44, -0.08], 0.05, STEEL),
    disc(0.38, 0.14, STEEL, 0, 0.66, 0, 28),
    disc(0.32, 0.15, '#f7f6f0|3', 0, 0.66, 0.01, 28),
    ...ring(12, (a, i) => [
      part(new THREE.BoxGeometry(0.02, i % 3 ? 0.04 : 0.08, 0.02), '#23272b|0', [Math.sin(a) * 0.26, 0.66 + Math.cos(a) * 0.26, 0.085], [0, 0, -a]),
    ]),
    rod([0, 0.66, 0.1], [-0.14, 0.78, 0.1], 0.03, '#23272b|0'),
    rod([0, 0.66, 0.1], [0.13, 0.86, 0.1], 0.022, '#23272b|0'),
    cy(0.05, 0.05, 0.09, 10, STEEL, 0, 1.04, 0),
    tor(0.09, 0.02, STEEL, 0, 1.2, 0, 0, 0, 14),
  ],
  torn_pact: () => [
    bx(1.12, 1.0, 0.07, DARKOAK, 0, 0.12, -0.06),
    ...[-1, 1].flatMap((s) => [
      ...[0, 1, 2, 3, 4].map((i) =>
        bx(0.36 + ((i * 3) % 4) * 0.03, 0.17, 0.03, PALE, s * (0.31 - ((i * 3) % 4) * 0.015), 0.24 + i * 0.165 + (s > 0 ? 0.03 : -0.02), 0),
      ),
      ...[0, 1, 2, 3].map((i) => bx(0.24, 0.018, 0.02, '#4a3a2c|0', s * 0.33, 0.46 + i * 0.13, 0.012)),
      disc(0.065, 0.04, s > 0 ? RED : '#2e4f86|0', s * 0.32, 0.33, 0.03, 12),
    ]),
    bx(1.24, 0.12, 0.3, DARKOAK, 0, 0, -0.04),
  ],

  bronze_mortar: () => [
    bx(0.9, 0.2, 0.7, DARKOAK, 0, 0, 0),
    ...[-1, 1].map((s) => bx(0.12, 0.34, 0.5, OAK, s * 0.36, 0.18, 0)),
    ...turn([part(lathe([[0, -0.32], [0.22, -0.28], [0.27, -0.1], [0.27, 0.1], [0.3, 0.14], [0.27, 0.18], [0.27, 0.4], [0.33, 0.46], [0.33, 0.54], [0.22, 0.54], [0.2, 0.2], [0, 0.18]], 18), BRONZE, [0, 0, 0]), tor(0.28, 0.02, GOLD, 0, 0.28, 0, H)], 0.75).map((g) => g.translate(0, 0.52, -0.08)), // prettier-ignore
    ...[[0, 0], [0.2, 0.02], [0.1, 0.15]].map(([x, y]) => orb(0.095, IRON, -0.1 + x, 0.29 + y, 0.42)), // prettier-ignore
  ],
  brass_whistle: () => [
    cy(0.28, 0.32, 0.1, 16, IRON),
    rod([0, 0.08, 0], [0, 0.42, 0], 0.12, BRASS, 12),
    cy(0.21, 0.14, 0.12, 18, BRASS, 0, 0.36, 0),
    cy(0.15, 0.15, 0.08, 16, '#2b2320|0', 0, 0.48, 0),
    cy(0.2, 0.2, 0.5, 18, GOLD, 0, 0.56, 0),
    part(new THREE.SphereGeometry(0.2, 16, 8, 0, PI * 2, 0, H), GOLD, [0, 1.06, 0]),
    orb(0.055, BRASS, 0, 1.29, 0),
    rod([0, 0.24, 0], [0.42, 0.3, 0], 0.045, IRON),
    rod([0.42, 0.3, 0], [0.42, 0.06, 0], 0.02, IRON),
    orb(0.05, RED, 0.42, 0.06, 0),
  ],
  propeller: () => [
    rod([0, 0, -0.1], [0, 0.78, -0.1], 0.1, IRON, 10),
    cy(0.24, 0.3, 0.08, 14, IRON, 0, 0, -0.1),
    ...[0, 1].flatMap((k) =>
      [0, 1, 2, 3, 4, 5].map((i) =>
        part(
          new THREE.BoxGeometry(0.12 + Math.sin((i + 1) * 0.48) * 0.12, 0.13, 0.05),
          i === 5 ? BRASS : '#9a5f30|1',
          [(k ? -1 : 1) * Math.sin(0.5) * (0.14 + i * 0.12), 0.78 + (k ? -1 : 1) * Math.cos(0.5) * (0.14 + i * 0.12), 0],
          [0, (k ? 1 : -1) * 0.5, -0.5],
        ),
      ),
    ),
    disc(0.13, 0.12, BRASS, 0, 0.78, 0.02, 16),
    cone(0.09, 0.14, 12, GOLD, 0, 0.78, 0.14, H),
  ],
  silver_dish: () => [
    ...ring(3, (a) => [rod([Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36], [0, 0.5, 0], 0.045, IRON)]),
    ...turn([part(lathe([[0.02, 0], [0.3, 0.06], [0.52, 0.2], [0.54, 0.22], [0.5, 0.22], [0.3, 0.1], [0, 0.05]], 24), '#dfe6e8|9', [0, 0, 0]), ...ring(3, (a) => [rod([Math.sin(a) * 0.44, 0.16, Math.cos(a) * 0.44], [0, 0.48, 0], 0.022, STEEL)]), orb(0.06, RED, 0, 0.5, 0)], 0.85).map((g) => g.translate(0, 0.62, 0)), // prettier-ignore
    orb(0.11, STEEL, 0, 0.56, -0.02),
  ],
  glass_hand: () => [
    cy(0.2, 0.26, 0.12, 16, '#39464e|9'),
    part(new THREE.CylinderGeometry(0.15, 0.12, 0.4, 14), '#a8dfe8|9', [0, 0.3, 0], [0, 0, 0], [1, 1, 0.75]),
    tor(0.15, 0.025, GOLD, 0, 0.42, 0, H),
    part(new THREE.SphereGeometry(0.23, 14, 10), '#c4eef4|9', [0, 0.66, 0], [0, 0, 0], [1, 1.05, 0.5]),
    ...[-0.16, -0.055, 0.055, 0.16].flatMap((x, i) => {
      const l = [0.24, 0.3, 0.28, 0.2][i];
      return [
        rod([x, 0.82, 0], [x * 1.25, 0.82 + l, 0.03], 0.09, '#a8dfe8|9', 8),
        orb(0.055, GOLD, x * 1.25, 0.82 + l, 0.03),
        rod([x * 1.25, 0.82 + l, 0.03], [x * 1.35, 0.82 + l * 1.75, 0.12], 0.08, '#c4eef4|9', 8),
      ];
    }),
    rod([0.19, 0.62, 0.02], [0.4, 0.8, 0.08], 0.1, '#a8dfe8|9', 8),
    rod([0.4, 0.8, 0.08], [0.42, 0.98, 0.14], 0.085, '#c4eef4|9', 8),
  ],
  star_compass: () => [
    cy(0.2, 0.3, 0.16, 16, '#e9eaf0|3'),
    rod([0, 0.1, 0], [0, 0.34, 0], 0.07, GOLD, 8),
    tor(0.5, 0.03, GOLD, 0, 0.84, 0, 0, 0, 28),
    tor(0.46, 0.022, '#f2f3f8|9', 0, 0.84, 0, H, 0.35, 28),
    tor(0.42, 0.022, STEEL, 0, 0.84, 0, 0.5, H, 28),
    ...ring(8, (a, i) => [
      part(
        new THREE.ConeGeometry(0.06, i % 2 ? 0.22 : 0.42, 4),
        i % 2 ? '#8fb7ff|9' : GOLD,
        [Math.sin(a) * (i % 2 ? 0.13 : 0.21), 0.84 + Math.cos(a) * (i % 2 ? 0.13 : 0.21), 0],
        [0, 0, -a],
      ),
    ]),
    orb(0.09, '#eaf4ff|0', 0, 0.84, 0),
  ],

  broken_banner: () => [
    cy(0.22, 0.28, 0.12, 12, '#6f787d|4'),
    rod([0, 0, 0], [0, 0.92, 0], 0.075, DARKOAK, 8),
    rod([0.01, 0.9, 0], [0.5, 1.34, 0], 0.07, DARKOAK, 8),
    cone(0.05, 0.18, 6, STEEL, 0.55, 1.39, 0, 0, -0.85),
    ...cloth(0.52, 0.72, '#4a2a4e|6', 0.02, 1.16, 0.03, 0.16),
    ...cloth(0.3, 0.12, GOLD, 0.1, 0.98, 0.06, 0.02, 3),
  ],
  salt_crown: () => [
    cy(0.46, 0.34, 0.12, 20, '#4a3a5a|6', 0, 0.12, 0),
    cy(0.3, 0.36, 0.12, 16, OAK),
    tor(0.34, 0.06, '#f7fbfb|0', 0, 0.32, 0, H),
    ...ring(9, (a, i) => [
      part(
        new THREE.CylinderGeometry(0.03, 0.075, i % 3 ? 0.4 : 0.62, 5),
        i % 2 ? '#f7fbfb|0' : '#e3eef2|0',
        [Math.sin(a) * 0.35, 0.36 + (i % 3 ? 0.18 : 0.28), Math.cos(a) * 0.35],
        [Math.cos(a) * 0.14, a, -Math.sin(a) * 0.14],
      ),
    ]),
    ...ring(8, (a, i) => [bx(0.07, 0.07, 0.07, '#ffffff|0', Math.sin(a + 0.3) * 0.44, 0.22, Math.cos(a + 0.3) * 0.44, i)]),
  ],
  far_thing: () => [
    ...ring(3, (a) => [rod([Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38], [Math.sin(a) * 0.16, 0.42, Math.cos(a) * 0.16], 0.04, BRONZE)]),
    part(new THREE.TorusKnotGeometry(0.28, 0.075, 90, 9, 2, 3), '#3f7f78|9', [0, 0.78, 0], [0.3, 0.2, 0]),
    orb(0.12, '#ffb35c|0', 0, 0.78, 0, 1, 12, 9),
  ],
  last_flag: () => [
    part(new THREE.SphereGeometry(0.5, 14, 6, 0, PI * 2, 0, H), '#7a6a4c|8', [0, -0.02, 0], [0, 0, 0], [1, 0.4, 0.8]),
    rod([0, 0, 0], [0, 1.55, 0], 0.065, OAK, 8),
    cone(0.05, 0.16, 6, GOLD, 0, 1.62, 0),
    ...cloth(0.62, 0.44, RED, 0.03, 1.5, 0, 0.09),
    ...[[-0.28, 0.12, 0.2], [0.3, 0.12, 0.12], [0.02, 0.15, 0.32]].flatMap(([x, y, z]) => [part(new THREE.SphereGeometry(0.12, 12, 7, 0, PI * 2, 0, H), STEEL, [x, y, z], [0.2, 0, x * 0.6]), tor(0.125, 0.016, IRON, x, y, z, H)]), // prettier-ignore
  ],
  flagship_wheel: () => [
    ...[-1, 1].map((s) => rod([s * 0.32, 0, 0], [0, 0.72, -0.05], 0.08, DARKOAK)),
    bx(0.86, 0.08, 0.34, DARKOAK, 0, 0, 0),
    tor(0.4, 0.045, '#9a5f30|1', 0, 0.8, 0.05, 0, 0, 26),
    tor(0.4, 0.02, BRASS, 0, 0.8, 0.1, 0, 0, 26),
    ...ring(8, (a) => [rod([Math.sin(a) * 0.08, 0.8 + Math.cos(a) * 0.08, 0.05], [Math.sin(a) * 0.6, 0.8 + Math.cos(a) * 0.6, 0.05], 0.05, OAK, 7)]),
    disc(0.12, 0.14, BRASS, 0, 0.8, 0.05, 16),
  ],
  old_key: () => [
    bx(0.6, 0.12, 0.4, '#6f787d|4', 0, 0, 0),
    rod([0, 0.1, 0], [0, 0.95, 0], 0.085, '#6e5a44|9', 10),
    orb(0.115, '#7d664c|9', 0, 0.86, 0),
    ...ring(3, (a) => [tor(0.13, 0.036, '#6e5a44|9', Math.sin(a) * 0.15, 1.12 + Math.cos(a) * 0.15, 0, 0, 0, 16)]),
    bx(0.26, 0.1, 0.06, '#6e5a44|9', 0.15, 0.2, 0),
    bx(0.2, 0.1, 0.06, '#6e5a44|9', 0.12, 0.38, 0),
    bx(0.06, 0.28, 0.06, '#6e5a44|9', 0.27, 0.2, 0),
    ...cloth(0.16, 0.42, RED, 0.03, 0.86, 0.07, 0.08, 2),
  ],
};
const MODEL_OF = (id) => (SHAPE[id] ? id : OF[id]);
const OF = {};
for (const t of TROPHIES) OF[t.id] = t.model;
export const trophy_model = (id) =>
  memo('trophy_' + MODEL_OF(id), () => {
    const g = M(SHAPE[MODEL_OF(id)]());
    g.scale(UP, UP, UP);
    return g;
  });

// ---------------------------------------------------------------- the ground, by age: slab, edge, foot of a trophy, posts at the corners
const STYLE = [
  null,
  { slab: '#8a7350|8', edge: '#6d4527|12', foot: 'log', post: 'rope' },
  { slab: '#a39b8b|4', edge: '#857c6c|4', foot: 'block', post: 'rope' },
  { slab: '#a8705a|4', edge: '#8c8578|3', foot: 'brick', post: 'lamp' },
  { slab: '#8b9091|3', edge: '#666c6e|3', foot: 'granite', post: 'lamp' },
  { slab: '#c4c2ba|3', edge: '#97999a|3', foot: 'slim', post: 'tall' },
  { slab: '#cfd8d8|3', edge: '#2f9fb0|9', foot: 'glass', post: 'tall' },
  { slab: '#b9bcc6|3', edge: '#8f7a45|9', foot: 'white', post: 'star' },
];
// at least so much of it is laid, [columns, rows]; the square grows further when trophies stand outside
const LAID = [[0, 0], [1, 1], [3, 1], [5, 1], [5, 2], [7, 2], [9, 3], [9, 3]]; // prettier-ignore
const TOP = 0.08;
export const FOOT = { log: 0.42, block: 0.55, brick: 0.68, granite: 0.7, slim: 0.72, glass: 0.7, white: 0.66 };
const foot = {
  log: () => [cy(0.62, 0.68, 0.36, 11, '#6e5138|12'), cy(0.6, 0.6, 0.06, 11, '#c79a63|12', 0, 0.36, 0)],
  block: () => [bx(1.7, 0.14, 1.7, '#8f8b80|4'), bx(1.36, 0.33, 1.36, '#aaa494|4', 0, 0.14, 0), bx(1.5, 0.08, 1.5, '#99937f|3', 0, 0.47, 0)],
  brick: () => [
    bx(1.75, 0.14, 1.75, '#a39c8c|3'),
    bx(1.34, 0.44, 1.34, '#9a5340|4', 0, 0.14, 0),
    bx(1.52, 0.1, 1.52, '#c5bda9|3', 0, 0.58, 0),
    bx(0.6, 0.2, 0.04, BRASS, 0, 0.28, 0.67),
  ],
  granite: () => [
    bx(1.85, 0.12, 1.85, '#6d7375|3'),
    bx(1.6, 0.12, 1.6, '#7b8183|3', 0, 0.12, 0),
    bx(1.32, 0.38, 1.32, '#8b9193|3', 0, 0.24, 0),
    bx(1.42, 0.08, 1.42, '#6d7375|3', 0, 0.62, 0),
    bx(0.7, 0.2, 0.04, IRON, 0, 0.32, 0.66),
  ],
  slim: () => [
    bx(1.7, 0.1, 1.7, '#8b8f90|3'),
    bx(1.2, 0.54, 1.2, '#dad9d3|3', 0, 0.1, 0),
    bx(1.44, 0.08, 1.44, '#6f7678|9', 0, 0.64, 0),
    bx(0.8, 0.16, 0.04, STEEL, 0, 0.32, 0.6),
  ],
  glass: () => [
    bx(1.7, 0.08, 1.7, '#33454c|9'),
    bx(1.28, 0.54, 1.28, '#7fb9c4|9', 0, 0.08, 0),
    bx(1.46, 0.08, 1.46, '#eef4f4|3', 0, 0.62, 0),
    ...[-1, 1].flatMap((s) => [bx(1.72, 0.05, 0.05, '#7ff0ff|0', 0, 0.08, s * 0.84), bx(0.05, 0.05, 1.72, '#7ff0ff|0', s * 0.84, 0.08, 0)]),
  ],
  white: () => [
    cy(0.95, 1.0, 0.1, 28, '#dcdfe6|3'),
    cy(0.5, 0.74, 0.44, 24, '#f6f6f8|3', 0, 0.1, 0),
    cy(0.86, 0.82, 0.12, 28, '#ffffff|3', 0, 0.54, 0),
    tor(0.86, 0.025, GOLD, 0, 0.6, 0, H, 0, 30),
  ],
};
const lamp = (h, c, k) => [
  cy(0.13, 0.18, 0.14, 10, c),
  rod([0, 0.1, 0], [0, h, 0], k, c, 8),
  cy(0.12, 0.09, 0.24, 8, '#ffd27a|11', 0, h, 0),
  cone(0.17, 0.12, 8, c, 0, h + 0.3, 0),
];
const post = {
  rope: () => [rod([0, -0.2, 0], [0, 0.72, 0], 0.13, OAK, 7), cy(0.085, 0.085, 0.06, 7, PALE, 0, 0.52, 0)],
  lamp: () => lamp(1.75, IRON, 0.08),
  tall: () => [
    cy(0.12, 0.14, 0.1, 10, STEEL),
    rod([0, 0, 0], [0, 2.5, 0], 0.08, STEEL, 8),
    part(new THREE.SphereGeometry(0.16, 12, 8), '#fff3d0|11', [0, 2.58, 0]),
  ],
  star: () => [cone(0.12, 1.9, 4, '#f6f6f8|3', 0, 0.95, 0), orb(0.11, '#fff0c0|0', 0, 2.05, 0, 1, 10, 8)],
};
const col = (i) => i % SQUARE.cols,
  line = (i) => Math.floor(i / SQUARE.cols),
  X = (k) => (k - (SQUARE.cols - 1) / 2) * SQUARE.step,
  Z = (k) => (k - (SQUARE.lines - 1) / 2) * SQUARE.step;
// spots: [[id, spot], ...]. height(x, z): the ground there, against that in the middle; x, z on the square
export function trophy_square(age, spots, height = () => 0) {
  const S = STYLE[age] || STYLE[1],
    mid = (SQUARE.cols - 1) / 2,
    half = Math.max((LAID[age][0] - 1) / 2, ...spots.map(([, i]) => Math.abs(col(i) - mid))),
    deep = Math.max(LAID[age][1], ...spots.map(([, i]) => SQUARE.lines - line(i))),
    a = [],
    T = SQUARE.step;
  for (let i = 0; i < SQUARE.cols * SQUARE.lines; i++) {
    const k = col(i),
      l = line(i);
    if (Math.abs(k - mid) > half || SQUARE.lines - l > deep) continue;
    const x = X(k),
      z = Z(l),
      y = height(x, z) + TOP - 0.9;
    if (age === 1)
      a.push(cy(1.32, 1.4, 0.9, 12, S.slab, x, y, z)); // a trodden round in the grass
    else {
      a.push(bx(T, 0.88, T, S.edge, x, y, z));
      for (const u of [-1, 1]) for (const v of [-1, 1]) a.push(bx(T / 2 - 0.09, 0.9, T / 2 - 0.09, S.slab, x + (u * T) / 4, y, z + (v * T) / 4)); // prettier-ignore
    }
  }
  const E = [X(0) - T / 2 + 0.3, X(SQUARE.cols - 1) + T / 2 - 0.3],
    F = [Z(0) - T / 2 + 0.3, Z(SQUARE.lines - 1) + T / 2 - 0.3];
  for (const x of E) for (const z of F) put(a, post[S.post](), x, height(x, z), z);
  if (age < 3)
    // a rope all around: this ground is kept free
    for (const [p, q] of [
      [
        [E[0], F[0]],
        [E[1], F[0]],
      ],
      [
        [E[1], F[0]],
        [E[1], F[1]],
      ],
      [
        [E[1], F[1]],
        [E[0], F[1]],
      ],
      [
        [E[0], F[1]],
        [E[0], F[0]],
      ],
    ]) {
      // prettier-ignore
      const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3),
        at = (t, low) => {
          const x = p[0] + (q[0] - p[0]) * t,
            z = p[1] + (q[1] - p[1]) * t;
          return [x, height(x, z) + 0.55 - low, z];
        };
      for (let i = 0; i < n; i++) {
        a.push(rod(at(i / n, 0), at((i + 0.5) / n, 0.13), 0.045, '#c9b083|6'), rod(at((i + 0.5) / n, 0.13), at((i + 1) / n, 0), 0.045, '#c9b083|6'));
        if (i) put(a, post.rope(), at(i / n, 0)[0], at(i / n, 0)[1] - 0.55, at(i / n, 0)[2]);
      }
    }
  for (const [id, i] of spots) {
    const x = X(col(i)),
      z = Z(line(i));
    put(a, one(age, id), x, height(x, z) + TOP, z);
  }
  return M(a);
}
const one = (age, id) => {
  const S = STYLE[age] || STYLE[1],
    g = trophy_model(id).clone();
  g.translate(0, FOOT[S.foot], 0);
  return [...foot[S.foot](), g];
};

export class Trophies {
  constructor(scene) {
    this.scene = scene;
    this.clear();
  }
  clear() {
    this.all?.free(this.scene);
    this.up?.free(this.scene);
    this.all = this.up = this.of = null;
    this.key = '';
    this.rise = null; // {id, t}: the one that is just being put up
  }
  draw(c, dt) {
    const q = c.full && c.memory && square_of(c);
    if (!q) {
      if (this.all) this.clear();
      return;
    }
    if (this.of !== c.trophies) {
      // another campaign: what stands there has stood there
      this.clear();
      this.of = c.trophies;
      this.n = c.trophies.length;
    }
    if (c.trophies.length > this.n) this.rise = { id: c.trophies.at(-1).id, t: 0 };
    this.n = c.trophies.length;
    if (this.rise && (this.rise.t += dt) > 3) this.rise = null;
    let had = '';
    for (const o of c.trophies) had += o.id + o.spot + ','; // every picture: no list is made for it
    const R = this.rise && c.trophies.find((o) => o.id === this.rise.id && OF[o.id]),
      key = `${q.place} ${q.x} ${q.y} ${c.age} ${had} ${R?.id}`,
      h0 = c.land.height(q),
      s = Math.sin(q.a),
      o = Math.cos(q.a);
    if (key !== this.key) {
      this.key = key;
      this.all?.free(this.scene);
      this.up?.free(this.scene);
      this.up = null;
      const h = (x, z) => c.land.height({ x: q.x + o * x + s * z, y: q.y - s * x + o * z }) - h0,
        g = trophy_square(
          c.age,
          c.trophies.filter((x) => x !== R && OF[x.id]).map((x) => [x.id, x.spot]),
          h,
        );
      this.all = new Props(this.scene, g, 1);
      g.dispose();
      if (R) {
        const u = M(one(c.age, R.id));
        this.up = new Props(this.scene, u, 1);
        u.dispose();
      }
    }
    this.all.at(q.x, h0, q.y, 0, q.a, 0);
    this.all.end();
    if (R && this.up) {
      const p = trophy_spot(c, R.spot),
        k = Math.min(1, this.rise.t / 2.6),
        y = 1 - (1 - k) ** 3;
      this.up.at(p.x, c.land.height(p) + TOP - (1 - y) * 3, p.y, 0, q.a + (1 - y) * 1.2, 0);
      this.up.end();
    }
  }
}
