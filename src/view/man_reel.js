// The motions of people for the reel: every way a man stands, walks, strikes, shoots, climbs and falls, taken from the same sums as the men close up (folk_move.js), so that both look alike.
// men.row(kind, motion, variant, {torch, pose, item, ride}) -> its place on the reel, made when first asked for. MOT names the motions. A new kind of soldier needs nothing here: it moves as folk_move.js says.
// The 7 rows of a man: hips and knees · tilt of the feet, head, cloak · left arm · right arm · lean, twist, nod, drop · fall, turn of the tools, what the hands show · hip roll, twist of the arms
import { gait, stand, stride, planted, grip, act as doing, cheer, fall, rideArms, posed, DRAWN, FOLKS, FISTS, YOUNG } from './folk_move.js';
import { ss } from './folk_mesh.js';
import { as, shoots, moves_like, SHIELDED, LONGARMS } from './army_ages.js';
import { row_of } from '../sim/units.js';
const PI = Math.PI,
  TOWN = new Set(['man', 'woman', 'child']);
export const MOT = {
  idle: 0,
  walk: 1,
  run: 2,
  strike: 3,
  fence: 4,
  shoot: 5,
  climb: 6,
  carry: 7,
  push: 8,
  fill: 9,
  flee: 10,
  die: 11,
  cheer: 12,
  roof: 13,
  low: 14,
  saddle: 15,
  pose: 16,
  taunt: 17,
  duck: 18,
};
// speeds that have a walk or a run of their own, in his own measure
export const PACE = [0.6, 1.05, 1.7, 2.5, 3.6];
export const PACES = PACE.map((v, i) => stride(v, i > 2 ? 1 : 0));
export const STRIKE_LEN = 1.1, // a blow lies in the middle: .5 before, .6 after
  DIE_LEN = 1.7,
  IDLE_LEN = 14;
const T = new Float32Array(20),
  X = new Float64Array(8),
  O = {};
const gd = (o, v, r) => gait(T, X, o.ph, v, r, 1, o.s2);
// each: len in seconds (loop) or how it is driven; o(v, x): what differs from a man who stands
const M = [];
M[MOT.idle] = {
  seam: 0.2,
  loop: 1,
  set: (o, v, x) => Object.assign(o, { act: 0, t: x * IDLE_LEN + v * 37, sd: [0.13, 0.42, 0.66, 0.9][v & 3], s2: ((v & 3) + 0.5) / 4 }),
};
M[MOT.taunt] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 0, t: ((x + 0.25) * 2 * PI) / 2.6, sd: 0, s2: 0.8, wave: 1 }) };
M[MOT.walk] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 1, ph: x, v: PACE[v % 5], r: v % 5 > 2 ? 1 : 0, s2: v > 4 ? 0.78 : 0.2 }) };
M[MOT.run] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 2, ph: x, v: PACE[v % 5], r: 1, s2: v > 4 ? 0.78 : 0.2 }) };
M[MOT.strike] = {
  set: (o, v, x) => {
    const s = x * STRIKE_LEN - 0.5,
      pre = -s,
      post = s;
    Object.assign(o, {
      act: 3,
      u: x * STRIKE_LEN,
      cnt: v % 3,
      sd: 0,
      s2: v > 2 ? 0.75 : 0.25,
      wu: s < 0 ? ss(0.48, 0.13, pre) * ss(0.02, 0.09, pre) : 0,
      hit: s < 0 ? ss(0.09, 0, pre) : 1 - ss(0.1, 0.52, post),
    });
  },
};
M[MOT.fence] = {
  loop: 1,
  set: (o, v, x) =>
    Object.assign(o, {
      act: 3,
      u: x / 0.6,
      cnt: -1,
      sd: 0,
      s2: v ? 0.75 : 0.25,
      wu: ss(0, 0.36, x) * (1 - ss(0.38, 0.5, x)),
      hit: ss(0.38, 0.5, x) * (1 - ss(0.62, 0.98, x)),
    }),
};
M[MOT.shoot] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 4, since: x * o.period, every: o.period, kneel: v > 0 }) };
M[MOT.climb] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 5, t: (x * 2 * PI) / 4.2, sd: 0 }) };
M[MOT.carry] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 6, ph: x, v: v ? 1.05 : 0, t: 0 }) };
M[MOT.push] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 7, ph: x, v: v ? 0.6 : 0, t: 0 }) };
M[MOT.fill] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 8, u: x / 0.55, sd: 0 }) };
M[MOT.flee] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 9, ph: x, v: 3.2, r: 1, s2: v ? 0.8 : 0.3, t: 0 }) };
M[MOT.die] = {
  set: (o, v, x) => Object.assign(o, { act: 10, u: x * DIE_LEN, how: v & 3, back: !!(v & 4), sd: v & 8 ? 0.72 : 0.24, s2: v & 8 ? 0.3 : 0.7 }),
};
M[MOT.cheer] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: 0, t: (x * PI) / 3.6, sd: 0, s2: v ? 0.8 : 0.2, joy: 1 }) };
M[MOT.roof] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: v & 1 ? 1 : 0, ph: x, v: v & 1 ? 0.6 : 0, t: 0, roof: v & 2 ? 1 : 0.25 }) };
M[MOT.low] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: v & 1 ? 1 : 0, ph: x, v: v & 1 ? 0.6 : 0, t: 0, low: 1, rank: v >> 1 }) };
// under fire: +1 on the move, +2 the other half of the men
M[MOT.duck] = {
  loop: 1,
  set: (o, v, x) => Object.assign(o, { act: v & 1, ph: x, v: v & 1 ? 1.05 : 0, t: 0, sd: v & 2 ? 0.7 : 0.2, s2: v & 2 ? 0.8 : 0.2, duck: 1 }),
};
// in the saddle: 0 stands, 1 walks, 2 gallops
M[MOT.saddle] = { loop: 1, set: (o, v, x) => Object.assign(o, { act: v ? 1 : 0, ph: x, t: x * 6, gal: v }) };
// work in the streets has a beat of its own: one beat is one round, so that nothing jumps. The others turn slowly
const BEAT = { 1: 1 / 0.55, 2: 1 / 0.62, 9: PI / 3.2, 10: (2 * PI) / 2.3, 12: (2 * PI) / 2.7, 13: (2 * PI) / 3.4, 18: PI / 3 };
export const beat = (pose) => BEAT[pose] || 7;
M[MOT.pose] = {
  loop: 1,
  set: (o, v, x) =>
    Object.assign(o, {
      act: v & 1,
      ph: x,
      v: v & 1 ? 1.05 : 0,
      t: (v & 1 && !BEAT[o.k] ? 0 : x * beat(o.k)) + 3,
      sd: v & 2 ? 0.7 : 0.2,
      s2: v & 2 ? 0.75 : 0.3,
    }),
};
export const seconds = [IDLE_LEN, 0, 0, STRIKE_LEN, 1 / 0.76, 0, (2 * PI) / 4.2, 1, 1, 1 / 0.55, 1, DIE_LEN, PI / 3.6, 1, 1, 6, 7, (2 * PI) / 2.6, 7];
const PERIOD = { hero_wren: 1.9, archer: 2.4, bowman: 2.7, redlord: 1.3 };
export const period = (kind, every) => (kind === 'crossbow' || kind === 'greatbow' || shoots(kind) ? every || 5.4 : PERIOD[as(kind)] || 2.4);
const LONG = new Set(['spear', 'footman', 'guard', 'armoured', ...LONGARMS]),
  SHIELD = new Set(['knight', 'hero_ysolt', 'spear', 'swords', 'lord', 'raider', 'footman', 'captain', 'guard', 'rider', ...SHIELDED]);
const pack = (f) => (f & 15) | (f & DRAWN ? 16 : 0) | (f & FISTS ? 32 : 0);
function figure(kind, mot, v, x, out, k) {
  const o = O,
    shield = SHIELD.has(kind),
    town = TOWN.has(kind);
  Object.assign(o, {
    act: 0,
    u: 1,
    t: 0,
    sd: 0.4,
    s2: 0.4,
    ph: 0,
    v: 0,
    r: 0,
    wu: 0,
    hit: 0,
    cnt: -1,
    how: 0,
    back: false,
    low: 0,
    rank: 0,
    duck: 0,
    kneel: false,
    roof: -1,
    since: 0,
    every: 5.4,
    period: k.period,
    gal: 0,
    joy: 0,
    wave: 0,
    shield,
    ride: k.ride,
    k: k.pose,
    taunt: false,
  });
  M[mot].set(o, v, x);
  T.fill(0);
  X.fill(0);
  X[4] = 1;
  stand(T, X, o.t, o.sd, o.s2);
  const walks = o.v > 0 && !o.ride && o.act !== 5 && o.act !== 10;
  let drop = 0,
    f = 0;
  if (walks) drop = gd(o, o.v, o.r);
  o.m = walks ? 1 : 0;
  o.run = o.r;
  o.sp = o.gal > 1 ? 3.8 : o.gal ? 1 : 0;
  if (o.act === 10) fall(T, X, o);
  else if (town) {
    if (o.act === 9) f = doing(kind, T, X, o, 0) & ~FISTS;
    else if (k.pose || k.item) f = posed(k.pose, T, X, o.t, o.sd, o.s2, o.m, o.ph, k.item) ? FISTS : 0;
    else if (o.act === 3 || o.act === 7 || o.act === 6 || o.act === 5) f = doing(kind, T, X, o, 0);
  } else {
    f = doing(kind, T, X, o, 0);
    if (k.pose) {
      f |= 3;
      if (!posed(k.pose, T, X, o.t, o.sd, o.s2, o.m, o.ph, k.item)) f &= ~FISTS;
    }
  }
  if (o.wave) {
    const c = Math.max(0, Math.sin(o.t * 2.6 - PI / 2));
    T[8] += c * 1.1;
    T[10] *= 1 - 0.6 * c;
    T[14] -= 0.25 * c;
    if (shield) T[4] += c * 0.3;
  }
  if (o.joy) cheer(T, X, o.t, 0, o.s2, 1, LONG.has(kind), o.ride);
  if (o.ride) {
    if (o.act !== 10) {
      const g = o.gal;
      T[0] = T[1] = 0.92 + (g > 1 ? 0.1 : 0);
      T[2] = T[3] = 1.02 + (g > 1 ? 0.12 : 0);
      X[4] = 0;
      X[5] = X[6] = -0.12;
      X[0] = 0;
      T[15] = 0;
      T[12] = (g > 1 ? 0.24 : 0.02) + 0.04 * g * Math.sin(o.ph * 2 * PI);
      T[13] *= 0.4;
      T[17] = g > 1 ? 0.85 : g * 0.3;
      if (o.act !== 4) rideArms(kind, T, X, o);
    }
    if (o.act !== 10) f |= 8;
  }
  if (k.torch) {
    grip(T, X, 0, 0.155, 0.5, 0.155, 0.3);
    T[7] = 0;
    f |= 1;
  }
  const sink = T[15] + X[4] * (walks ? drop : planted(T, 0));
  const a = [
    T[0],
    T[1],
    T[2],
    T[3],
    X[5],
    X[6],
    T[16],
    T[17],
    T[4],
    T[5],
    T[6],
    T[7],
    T[8],
    T[9],
    T[10],
    T[11],
    T[12],
    T[13],
    T[14],
    sink,
    T[18],
    T[19],
    X[3],
    pack(f),
    X[0],
    X[1],
    X[2],
    0,
  ];
  for (let i = 0; i < 28; i++) out[i] = a[i];
}
export const ROWS = 7;
const kindNo = new Map(),
  likeNo = new Map(); // kinds that move alike share their motions
export class ManReel {
  constructor(reel) {
    this.reel = reel;
    this.at = new Map();
  }
  // one number for all that makes a motion different, so that asking again costs nothing
  key(kind, mot, v = 0, torch = 0, pose = 0, item = 0, ride = 0) {
    let n = kindNo.get(kind);
    if (n === undefined) {
      const l = moves_like(kind) + '|' + (shoots(kind) ? row_of(kind)?.every || 0 : 0) + SHIELD.has(kind) + LONG.has(kind);
      n = likeNo.get(l);
      if (n === undefined) likeNo.set(l, (n = likeNo.size));
      kindNo.set(kind, n);
    }
    return n + 256 * (mot + 32 * (v + 32 * (torch + 2 * (pose + 32 * (item + 32 * ride)))));
  }
  row(kind, mot, v = 0, torch = 0, pose = 0, item = 0, ride = 0, every = 0) {
    const k = this.key(kind, mot, v, torch, pose, item, ride);
    let y = this.at.get(k);
    if (y === undefined) {
      const m = M[mot],
        K = { torch, pose, item, ride: !!ride, period: period(kind, every) };
      y = this.reel.add(ROWS, (x, out) => figure(kind, mot, v, x, out, K), {
        loop: m.loop,
        seam: mot === MOT.pose && !(v & 1) && !BEAT[pose] ? 0.25 : m.seam,
        whole: (i) => i === 23,
      });
      this.at.set(k, y);
    }
    return y;
  }
}
export { YOUNG, FOLKS, SHIELD, TOWN };
