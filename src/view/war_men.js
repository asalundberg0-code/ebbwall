// The five newer soldiers of the campaign: crossbow, pike, rider, scout, sapper. Their shapes, how they hold themselves, and what better arms look like.
// soldiers.js draws them like all others: warFigure() adds head, back and hands to the common body, warPose() moves the joints, gearKit() is a second thin coat over any man.
import * as THREE from 'three';
import { part, lathe, free, rod } from './models.js';
import { FIRST, MOUNTED } from './army_ages.js';
const PI = Math.PI,
  H = PI / 2,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  box = (a, b, c) => new THREE.BoxGeometry(a, b, c),
  cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n);
const STEEL = '#79828a|9',
  DARK = '#43474c|9',
  GOLD = '#b98630|9',
  LEA2 = '#4a3222|6',
  WHITE = '#ffffff|6',
  WOOD = '#6b4a2d|1',
  MAIL = '#6f777c|9';
const HOOD = '#4c5636|6',
  CAP = '#5a3820|6',
  APRON = '#4b3120|6';
export const WAR_KINDS = ['crossbow', 'pike', 'rider', 'scout', 'sapper'],
  HORSE = new Set(['knight', 'rider', ...MOUNTED]);
export function warFigure(kind, c) {
  const { P, n, near, mid, shield, oval, cape, staff, hx, hy, hz } = c,
    dye = (g, r, b, k) => {
      for (let i = 0, a = g.attributes.color; i < a.count; i++) a.setXYZ(i, r, b, k);
      return g;
    };
  switch (kind) {
    case 'crossbow': {
      // round steel cap over mail, and a man-high painted shield on his back
      P(
        1,
        0,
        0,
        part(
          lathe(
            [
              [0.092, 0.622],
              [0.088, 0.655],
              [0.072, 0.685],
              [0.073, 0.76],
              [0, 0.8],
            ],
            n,
            { open: 0 },
          ),
          MAIL,
          [0, 0, -0.01],
        ),
        part(
          lathe(
            [
              [0.08, 0.742],
              [0.082, 0.76],
              [0.07, 0.806],
              [0.034, 0.838],
              [0, 0.844],
            ],
            n,
          ),
          STEEL,
        ),
      );
      if (mid)
        P(
          1,
          2,
          0,
          part(
            lathe(
              [
                [0.083, 0.745],
                [0.085, 0.756],
                [0.081, 0.766],
              ],
              n,
            ),
            WHITE,
          ),
        );
      {
        const f = free(2),
          W = 0.205,
          y0 = 0.17,
          y1 = 0.8,
          z = -0.185,
          K = mid ? 6 : 4,
          at = (i, v, b) => {
            const u = (i / K) * 2 - 1,
              rib = Math.max(0, 1 - Math.abs(u) * 3.2) * 0.045;
            return [u * W, y0 + (y1 - y0) * v, z - 0.04 * (1 - u * u) - rib + b, (1 - u) / 2, 1 - v];
          };
        for (let i = 0; i < K; i++) f.quad(at(i, 0, 0), at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, 0, 0));
        P(0, 6, 0, part(f.done(), WHITE));
        const B = free(1);
        for (let i = 0; i < K; i++) B.quad(at(i, 0, 0.025), at(i + 1, 0, 0.025), at(i + 1, 1, 0.025), at(i, 1, 0.025));
        P(0, 0, 0, part(B.done(), WOOD));
        if (mid) P(0, 0, 0, part(box(W * 2.02, 0.028, 0.05), WOOD, [0, y1, z - 0.012]), part(box(W * 2.02, 0.028, 0.05), WOOD, [0, y0, z - 0.012]));
      }
      P(0, 0, 0, part(box(0.075, 0.15, 0.055), LEA2, [-0.15, 0.36, 0.05], [0, 0, 0.1]));
      if (mid) for (let i = 0; i < 3; i++) P(0, 0, 0, part(box(0.012, 0.05, 0.02), '#d9c79a|0', [-0.17 + i * 0.02, 0.455, 0.05]));
      // the weapon points along y: stock, bow across it, cord, stirrup
      P(11, 0, 0, part(box(0.036, 0.5, 0.046), '#7d5230|1', [hx, hy + 0.1, hz]));
      const t = [hx, hy + 0.31, hz - 0.02],
        m = mid ? 3 : 2;
      for (const s of [-1, 1])
        for (let i = 0; i < m; i++) {
          const a = i / m,
            b = (i + 1) / m,
            q = (k) => [t[0] + s * 0.235 * k, t[1] - 0.115 * k * k, t[2]];
          P(11, 0, 0, rod(q(a), q(b), mid ? 0.017 * (1.25 - 0.5 * b) : 0.024, '#3e4348|9', near ? 5 : 3));
          if (mid && i === m - 1) P(11, 0, 0, rod(q(1), [hx, hy + 0.1, hz - 0.028], 0.005, '#e6dcc2|0', 3));
        }
      if (near)
        P(
          11,
          0,
          0,
          part(new THREE.TorusGeometry(0.036, 0.007, 4, 8), STEEL, [hx, hy + 0.385, hz]),
          part(box(0.01, 0.01, 0.09), DARK, [hx, hy - 0.04, hz + 0.04]),
        );
      break;
    }
    case 'pike': // a bright breastplate, full sleeves in the second colour, a tall cap of steel with a crest; no shield
      P(
        1,
        0,
        0,
        part(
          lathe(
            [
              [0.096, 0.735, 1],
              [0.09, 0.752],
              [0.074, 0.768],
              [0.07, 0.8],
              [0.036, 0.852],
              [0, 0.862],
            ],
            n + 1,
          ),
          STEEL,
        ),
      );
      P(1, 0, 0, part(box(0.014, 0.085, 0.15), STEEL, [0, 0.85, -0.004], [0, 0, 0]));
      if (mid) P(1, 2, 0, part(new THREE.ConeGeometry(0.026, 0.2, 5), WHITE, [0, 0.845, -0.105], [-2.0, 0, 0], [0.7, 1, 1]));
      P(
        0,
        0,
        0,
        part(
          lathe(
            [
              [0.126, 0.425],
              [0.15, 0.52],
              [0.146, 0.59],
              [0.086, 0.645],
            ],
            n,
            { oval: 0.8 },
          ),
          STEEL,
        ),
      );
      if (mid)
        P(
          0,
          2,
          0,
          part(
            lathe(
              [
                [0.112, 0.62, 1],
                [0.08, 0.655, 0.4],
                [0.055, 0.672],
              ],
              n,
              { fold: 0.16, nf: 7 },
            ),
            WHITE,
          ),
        );
      if (near) P(0, 0, 0, part(box(0.014, 0.17, 0.012), GOLD, [0, 0.53, 0.123], [-0.08, 0, 0]));
      P(
        11,
        0,
        0,
        staff(hx, -0.7, 2.3, mid ? 0.0155 : 0.02, '#8a6440|1'),
        part(new THREE.ConeGeometry(0.028, 0.24, 4), '#a6b0b7|9', [hx, hy + 2.41, hz], [0, 0, 0], [0.6, 1, 1]),
      );
      if (mid) P(11, 0, 0, part(cyl(0.021, 0.021, 0.05, 5), GOLD, [hx, hy + 2.27, hz]));
      break;
    case 'rider': // leather, a small round shield, a horsehair tail on an open cap; half of them carry a light spear, half a sword
      P(
        1,
        0,
        0,
        part(
          lathe(
            [
              [0.071, 0.735],
              [0.074, 0.756],
              [0.062, 0.802],
              [0.024, 0.838],
              [0, 0.846],
            ],
            n,
          ),
          STEEL,
        ),
      );
      P(1, 2, 0, part(new THREE.ConeGeometry(0.03, 0.27, mid ? 6 : 4), WHITE, [0, 0.8, -0.125], [-2.35, 0, 0], [0.8, 1, 1]));
      if (mid) P(1, 0, 0, part(cyl(0.012, 0.02, 0.055, 5), GOLD, [0, 0.862, -0.01], [-0.3, 0, 0]));
      P(13, 1, 0, cape(0.125, 0.34, 1));
      P(0, 2, 0, part(box(0.048, 0.26, 0.016), WHITE, [0, 0.505, 0.108], [-0.08, 0, 0.62]));
      P(11, 0, 1, staff(hx, -0.42, 0.86, 0.014), part(new THREE.ConeGeometry(0.032, 0.17, 4), STEEL, [hx, hy + 0.94, hz], [0, 0, 0], [0.5, 1, 1]));
      P(
        11,
        0,
        2,
        part(cyl(0.011, 0.015, 0.46, 4), '#98a2a9|9', [hx, hy + 0.29, hz], [0, PI / 4, 0], [0.42, 1, 1]),
        part(box(0.02, 0.024, 0.11), GOLD, [hx, hy + 0.05, hz]),
      );
      shield(oval(0.125, 0.125, near ? 14 : mid ? 10 : 6), -hx - 0.02, hy + 0.03, hz + 0.05, -0.35, 0.04);
      break;
    case 'scout': // a deep pointed hood and a short cloak the colour of the wood, a horn and a short bow on his back
      P(
        1,
        0,
        0,
        part(
          lathe(
            [
              [0.132, 0.592, 1],
              [0.108, 0.645, 0.5],
              [0.076, 0.684],
              [0.082, 0.755],
              [0.064, 0.812],
              [0.022, 0.856],
              [0, 0.862],
            ],
            n,
            { fold: 0.09, nf: 5 },
          ),
          HOOD,
          [0, 0, -0.018],
        ),
      );
      P(1, 0, 0, part(new THREE.ConeGeometry(0.036, 0.23, mid ? 6 : 4), HOOD, [0, 0.78, -0.115], [-2.15, 0, 0]));
      if (mid) P(1, 0, 0, part(new THREE.TorusGeometry(0.064, 0.01, 4, 9), '#39422a|6', [0, 0.732, 0.036], [0.1, 0, 0], [1, 1.2, 1]));
      P(13, 0, 0, dye(cape(0.15, 0.36, 1), 0.07, 0.088, 0.04));
      P(0, 1, 0, part(box(0.05, 0.25, 0.016), WHITE, [0, 0.5, 0.108], [-0.08, 0, -0.62]));
      if (mid) {
        P(0, 0, 0, part(new THREE.TorusGeometry(0.055, 0.018, 4, 8, PI * 1.2), '#e4d3ae|0', [0.12, 0.4, 0.075], [0, 0.6, -0.4]));
        for (let i = 0; i < 4; i++) {
          const a = (i / 4 - 0.5) * 2.3,
            b = ((i + 1) / 4 - 0.5) * 2.3;
          P(
            0,
            0,
            0,
            rod(
              [-0.02 + Math.sin(a) * 0.24, 0.52 + Math.sin(a) * 0.16, -0.17 - Math.cos(a) * 0.05],
              [-0.02 + Math.sin(b) * 0.24, 0.52 + Math.sin(b) * 0.16, -0.17 - Math.cos(b) * 0.05],
              0.012,
              '#7d5230|1',
              4,
            ),
          );
        }
      }
      P(
        11,
        0,
        0,
        part(cyl(0.01, 0.014, 0.3, 4), '#98a2a9|9', [hx, hy + 0.21, hz], [0, PI / 4, 0], [0.42, 1, 1]),
        part(box(0.018, 0.022, 0.08), GOLD, [hx, hy + 0.05, hz]),
      );
      break;
    case 'sapper': // a leather cap with flaps, an apron, a pack with rope; a shovel in one hand and a burning torch in the other
      P(
        1,
        0,
        0,
        part(
          lathe(
            [
              [0.074, 0.7],
              [0.078, 0.745],
              [0.074, 0.785],
              [0.05, 0.818],
              [0, 0.83],
            ],
            n,
          ),
          CAP,
          [0, 0, -0.01],
        ),
      );
      for (const s of [-1, 1]) P(1, 0, 0, part(box(0.018, 0.105, 0.07), CAP, [s * 0.07, 0.69, -0.002], [0, 0, s * 0.12]));
      if (mid)
        P(
          1,
          0,
          0,
          part(
            lathe(
              [
                [0.079, 0.752],
                [0.081, 0.762],
                [0.077, 0.772],
              ],
              n,
            ),
            '#8b6a3c|6',
            [0, 0, -0.01],
          ),
        );
      P(0, 0, 0, part(box(0.2, 0.23, 0.022), APRON, [0, 0.485, 0.104], [-0.1, 0, 0]));
      P(12, 0, 0, part(box(0.2, 0.18, 0.018), APRON, [0, 0.32, 0.126], [-0.12, 0, 0]));
      P(
        0,
        1,
        0,
        part(
          lathe(
            [
              [0.104, 0.612, 1],
              [0.074, 0.655, 0.4],
              [0.052, 0.674],
            ],
            n,
            { fold: 0.12, nf: 5 },
          ),
          WHITE,
        ),
      );
      P(0, 0, 0, part(cyl(0.062, 0.062, 0.25, mid ? 8 : 5), '#80603a|1', [0.02, 0.55, -0.16], [0, 0, H]));
      if (mid)
        P(
          0,
          0,
          0,
          part(cyl(0.066, 0.066, 0.022, 8), DARK, [-0.05, 0.55, -0.16], [0, 0, H]),
          part(cyl(0.066, 0.066, 0.022, 8), DARK, [0.09, 0.55, -0.16], [0, 0, H]),
          part(new THREE.TorusGeometry(0.07, 0.02, 5, 9), '#c6ad7c|6', [-0.115, 0.4, -0.06], [0, 0.9, 0]),
        );
      P(
        11,
        0,
        0,
        staff(hx, -0.3, 0.4, 0.015),
        part(box(0.125, 0.19, 0.018), '#9aa4ab|9', [hx, hy + 0.48, hz]),
        part(new THREE.ConeGeometry(0.0625, 0.07, 4), '#9aa4ab|9', [hx, hy + 0.605, hz], [0, PI / 4, 0], [1.35, 1, 0.2]),
      );
      P(
        10,
        0,
        0,
        part(cyl(0.017, 0.013, 0.4, 5), WOOD, [-hx, hy + 0.12, hz]),
        part(cyl(0.032, 0.022, 0.1, mid ? 6 : 4), '#2a211b|0', [-hx, hy + 0.33, hz]),
      );
      break;
  }
}

// better arms from the smithy, worn over the same man. what: 'arm' shoulders and breast, else the weapon family. The number of the step travels as the item in his hand: 11 good, 12 best
export const GEAR = ['arm', 'spear', 'pike', 'lance', 'sword', 'bow', 'xbow'],
  FAMILY = {
    spear: 'spear',
    footman: 'spear',
    pike: 'pike',
    knight: 'lance',
    swords: 'sword',
    rider: '',
    archer: 'bow',
    bowman: 'bow',
    crossbow: 'xbow',
  };
for (const k in FIRST) FAMILY[k] = FAMILY[FIRST[k].like];
export function gearKit(what, P, n, near, mid) {
  const [hx, hy, hz] = [0.178, 0.352, 0.012],
    BR = '#c4ccd2|9',
    at = (y, s, only) => {
      P(11, 0, only, part(new THREE.ConeGeometry(0.044 * s, 0.25 * s, 4), BR, [hx, hy + y, hz], [0, 0, 0], [0.5, 1, 1]));
      if (mid) P(11, 0, only, part(box(0.012, 0.022, 0.13 * s), only === 12 ? GOLD : STEEL, [hx, hy + y - 0.13 * s, hz]));
    };
  if (what === 'arm') {
    for (const only of [11, 12]) {
      const m = only === 12 ? BR : STEEL;
      for (const s of [-1, 1])
        P(
          s < 0 ? 2 : 3,
          0,
          only,
          part(
            lathe(
              [
                [0.064, -0.055],
                [0.068, -0.012],
                [0.048, 0.03],
                [0, 0.042],
              ],
              mid ? 7 : 4,
              { oval: 0.95 },
            ),
            m,
            [s * 0.15, 0.607, 0],
            [0, 0, s * -0.22],
          ),
        );
      if (only === 12) {
        P(
          0,
          0,
          12,
          part(
            lathe(
              [
                [0.136, 0.425],
                [0.161, 0.52],
                [0.157, 0.59],
                [0.092, 0.648],
              ],
              n,
              { oval: 0.8 },
            ),
            BR,
          ),
        );
        if (mid)
          P(
            0,
            0,
            12,
            part(
              lathe(
                [
                  [0.158, 0.5],
                  [0.166, 0.512],
                  [0.16, 0.524],
                ],
                n,
                { oval: 0.8 },
              ),
              GOLD,
            ),
          );
      } else P(0, 0, 11, part(box(0.17, 0.15, 0.022), STEEL, [0, 0.545, 0.108], [-0.08, 0, 0]));
    }
  } else if (what === 'spear') {
    at(1.12, 1.15, 11);
    at(1.14, 1.45, 12);
  } else if (what === 'pike') {
    at(2.42, 1.1, 11);
    at(2.44, 1.45, 12);
  } else if (what === 'lance') {
    at(1.45, 1.05, 11);
    at(1.47, 1.35, 12);
  } else if (what === 'sword')
    for (const [only, l, w] of [
      [11, 0.56, 0.036],
      [12, 0.62, 0.043],
    ]) {
      P(11, 0, only, part(cyl(w * 0.3, w, l, 4), BR, [hx, hy + 0.06 + l / 2, hz], [0, PI / 4, 0], [0.46, 1, 1]));
      if (only === 12) P(11, 0, 12, part(box(0.028, 0.032, 0.17), GOLD, [hx, hy + 0.052, hz]));
    }
  else if (what === 'bow')
    for (const only of [11, 12])
      for (const s of [-1, 1])
        P(
          10,
          0,
          only,
          part(box(0.03, only === 12 ? 0.13 : 0.075, 0.03), only === 12 ? GOLD : DARK, [-hx, hy + s * 0.3, hz - 0.04], [s * 0.75, 0, 0]),
        );
  else
    for (const only of [11, 12]) {
      for (const s of [-1, 1])
        P(
          11,
          0,
          only,
          part(box(only === 12 ? 0.17 : 0.08, 0.03, 0.034), only === 12 ? GOLD : BR, [hx + s * 0.125, hy + 0.28, hz - 0.02], [0, 0, s * -0.42]),
        );
    }
}

// how they move. T are the joints of soldiers.js, the usual pose is in it already. o: act, u (time in this act), t, sd, s2, W (sine of the step), moving, run, ride, low (0..1 pikes come down), rank (0 in front), since and every (last shot, time between shots)
export function warPose(kind, T, o, flags) {
  const { act, u, t, sd, s2, W, moving, run } = o;
  if (act > 9 || act === 5) return act === 5 && kind !== 'scout' ? flags | 3 : act === 5 ? flags | 2 : flags;
  switch (kind) {
    case 'crossbow':
      if (act === 4) {
        const P = o.every,
          c = clamp(o.since / P, 0, 1),
          kick = 1 - ss(0, 0.045, c),
          aim = c < 0.11 ? 1 : ss(0.8, 0.9, c),
          bend = ss(0.13, 0.24, c) * (1 - ss(0.7, 0.8, c)),
          pull = 0.5 + 0.5 * Math.sin((c - 0.24) * PI * 2 * 3.5 - H);
        T[0] = 0.24 + 0.35 * bend;
        T[1] = -0.22 + 0.55 * bend;
        T[2] = 0.12 + 0.75 * bend;
        T[3] = 0.1 + 0.55 * bend;
        T[15] = 0.06 * bend;
        T[12] = 0.03 - 0.07 * kick * aim + 0.62 * bend;
        T[14] = 0.1 + 0.3 * bend;
        T[13] = -0.32 * aim;
        T[16] = 0.25 * aim;
        T[8] = 1.18 * aim + (0.55 + 0.4 * pull) * (1 - aim);
        T[9] = -0.1;
        T[10] = 0.62 * aim + (0.35 + 0.75 * pull) * bend;
        T[11] = (H - 0.1 * kick) * aim + PI * 0.97 * (1 - aim);
        T[4] = 1.42 * aim + (0.62 + 0.4 * pull) * (1 - aim);
        T[5] = -0.42;
        T[6] = 0.18 * aim + (0.35 + 0.75 * pull) * bend;
        flags &= ~3;
      } else if (act === 3) {
        T[4] = T[8] - 0.15;
        T[5] = -0.4;
        T[6] = T[10];
      } else if (act <= 2) {
        T[8] = 0.62 + (moving ? W * 0.08 : 0);
        T[9] = -0.05;
        T[10] = 1.3;
        T[11] = run ? 0.75 : 1.02;
        T[4] = 0.8;
        T[5] = -0.42;
        T[6] = 1.15;
      } else if (act === 9) flags |= 2;
      break;
    case 'pike': {
      const L = act === 3 ? 1 : act <= 1 ? o.low * (moving ? 0.75 : 1) : 0;
      if (act === 3) {
        const c = (u * 0.62 + sd) % 1,
          h = o.sy ? o.sy.hit - 0.35 * o.sy.wu : ss(0.3, 0.46, c) * (1 - ss(0.6, 0.95, c));
        T[8] = -0.15 + 0.55 * h;
        T[10] = 1.45 - 0.65 * h;
        T[11] = 1.52;
        T[4] = 0.95 + 0.4 * h;
        T[5] = -0.35;
        T[6] = 0.55 - 0.35 * h;
        T[12] = 0.16 + 0.14 * h;
        T[13] = 0.25 * h;
      } else if (act <= 2) {
        const back = clamp(o.rank, 0, 4),
          up = run ? 0.35 : moving ? -0.2 : 0.05 + 0.03 * Math.sin(t + sd * 9);
        T[8] = 0.42 * (1 - L) - 0.1 * L;
        T[9] = 0.06;
        T[10] = 1.25 * (1 - L) + 1.4 * L;
        T[11] = up * (1 - L) + (1.5 - 0.17 * back) * L;
        T[4] = 0.85 * (1 - L) + 1.0 * L;
        T[5] = -0.38;
        T[6] = 1.25 * (1 - L) + 0.5 * L;
        if (!moving) {
          T[0] = 0.02 + 0.4 * L;
          T[1] = 0.02 - 0.42 * L;
          T[2] = 0.05 + 0.25 * L;
          T[12] = 0.02 + 0.12 * L;
          T[15] += 0.02 * L;
        }
      } else if (act === 9) flags |= 2;
      else if (act === 8 || act === 6 || act === 7) flags |= 2;
      break;
    }
    case 'rider':
      if (act <= 2) {
        T[8] = 0.45;
        T[10] = 1.2;
        T[11] = run ? 0.95 : 0.3 + 0.05 * Math.sin(t * 0.8 + sd * 9);
      }
      break;
    case 'scout':
      if (act !== 3) flags |= 2;
      if (act === 0) {
        const l = ss(0.0, 0.35, Math.sin(t * 0.3 + s2 * 30));
        T[8] = 0.15 + 2.0 * l;
        T[9] = 0.3 * l;
        T[10] = 0.4 + 1.75 * l;
        T[16] = 0.75 * Math.sin(t * 0.42 + sd * 50);
        T[14] = -0.06 * l;
      } else if (act === 4) {
        T[4] = 1.45;
        T[8] = 1.2;
      }
      break;
    case 'sapper':
      if (act === 8 || (act === 3 && s2 < 0.5)) {
        const c = (u * 0.6 + sd) % 1,
          d = ss(0.0, 0.28, c) * (1 - ss(0.4, 0.62, c)),
          h = ss(0.4, 0.62, c) * (1 - ss(0.78, 1, c));
        T[8] = 0.7 + 0.15 * d + 1.05 * h;
        T[9] = -0.15;
        T[10] = 0.75 - 0.35 * d + 0.3 * h;
        T[11] = 2.45 + 0.25 * d - 1.35 * h;
        T[4] = 0.95 + 0.1 * d + 0.9 * h;
        T[5] = -0.4;
        T[6] = 0.45 + 0.3 * h;
        T[12] = 0.24 + 0.3 * d - 0.16 * h;
        T[13] = -0.1 + 0.5 * h;
        T[0] = 0.45;
        T[1] = -0.32;
        T[2] = 0.45;
        T[3] = 0.22;
        flags |= 1;
        flags &= ~2;
      } else if (act <= 3) {
        if (act !== 3) {
          T[8] = 0.3 + (moving ? W * 0.1 : 0);
          T[9] = 0.06;
          T[10] = 1.75;
          T[11] = -0.62;
        }
        T[4] = run ? 1.35 : 1.05;
        T[5] = 0.28;
        T[6] = 0.95;
        T[7] = 0.12;
        flags &= ~3;
      } else if (act === 9) {
        T[4] = 1.3 + W * 0.8;
        flags |= 3;
      } else flags |= 2;
      break;
  }
  return flags;
}
