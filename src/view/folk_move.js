// How people move. All angles are worked out here for one man at a time; folk_paint.js does the bending.
// gait(): feet that stand still on the ground while the body passes over them · grip(): an arm from where the hand should be · act(): what a soldier does · posed(): what people do in the streets · rideArms(): in the saddle
// T: 0 1 hip L R, 2 3 knee L R, 4-7 left arm forward, out, elbow, tilt of what it holds, 8-11 right arm, 12 lean, 13 twist, 14 nod, 15 lower by, 16 head turn, 17 cloak, 18 fall, 19 turn of what the left hand holds
// X: 0 weight on the left (+) or right leg, 1 2 twist of the upper arms, 3 turn of what the right hand holds, 4 how much the feet carry him, 5 6 tilt of the feet (+ toes down), 7 bits for the picture card
import { J0, clamp, ss, mixf as mix } from './folk_mesh.js';
import { as, ageAct, ageRide } from './army_ages.js';
const PI = Math.PI,
  H = PI / 2,
  UA = Math.hypot(J0.ex - J0.sx, J0.sh - J0.el),
  FA = J0.el - J0.gy,
  TH = J0.hip - J0.knee,
  SH = J0.knee - J0.ankle,
  AN = J0.ankle,
  REACH = (TH + SH) * 0.9975,
  fr = (x) => x - Math.floor(x);
export const DRAWN = 2048,
  FOLKS = 4096,
  FISTS = 8192,
  YOUNG = 16384;
const G = { h: 0, k: 0, d: 0 };
const legTo = (z, y, hip) => {
  const Y = hip - y,
    D = clamp(Math.hypot(z, Y), 0.1, REACH),
    c = (TH * TH + SH * SH - D * D) / (2 * TH * SH);
  G.k = PI - Math.acos(clamp(c, -1, 1));
  G.h = Math.atan2(z, Y) + Math.acos(clamp((TH * TH + D * D - SH * SH) / (2 * TH * D), -1, 1));
};
// how far one round of both legs carries him, in his own measure (he is .8 high); v = his own heights-measure a second, r = 0 walk .. 1 run
export const stride = (v, r) => mix(clamp(0.42 + 0.24 * v, 0.42, 0.76), clamp(0.78 + 0.32 * v, 0.9, 1.9), r);
const F = new Float64Array(6); // of each foot: ahead, up, tilt
export function gait(T, X, ph, v, r, k, sd) {
  const L = stride(v, r),
    d = Math.min(mix(0.62, 0.38, r), 0.43 / L),
    s = d * L,
    push = mix(0.62, 0.85, r),
    land = mix(-0.3, -0.06, r),
    hi = mix(0.022 + 0.012 * v, 0.115, r);
  let need = 0;
  for (let i = 0; i < 2; i++) {
    const p = fr(ph + i * 0.5);
    let z,
      y = 0,
      a;
    if (p < d) {
      const u = p / d;
      z = s * (0.47 - u);
      a = u < 0.2 ? land * (1 - u / 0.2) : u > 0.5 ? push * Math.pow((u - 0.5) / 0.5, 1.6) : 0;
    } else {
      const w = (p - d) / (1 - d),
        q = w - (Math.sin(w * 2 * PI) / (2 * PI)) * 0.75;
      z = s * (-0.53 + q);
      y = hi * Math.pow(Math.sin(PI * Math.pow(w, 0.8)), 1.3);
      a = mix(push, land, ss(0.12, 0.92, w)) + mix(0.1, 0.45, r) * Math.sin(PI * w) * (1 - w);
    }
    if (a > 0) {
      z += 0.055 - 0.055 * Math.cos(a) + AN * Math.sin(a);
      y += AN * Math.cos(a) + 0.055 * Math.sin(a);
    } else {
      z += -0.03 + 0.03 * Math.cos(a) - AN * Math.sin(-a);
      y += AN * Math.cos(a) + 0.03 * Math.sin(-a);
    }
    F[i * 3] = z;
    F[i * 3 + 1] = y;
    F[i * 3 + 2] = a;
    if (p < d) need = Math.max(need, J0.hip - y - Math.sqrt(Math.max(0.01, REACH * REACH - z * z)));
  }
  const mid = Math.cos(4 * PI * (ph - d / 2)),
    drop = Math.max(need + 0.0015, mix(0.012 - 0.004 * mid, 0.04 + 0.016 * mid, r)),
    hip = J0.hip - drop;
  for (let i = 0; i < 2; i++) {
    legTo(F[i * 3], F[i * 3 + 1], hip);
    T[i] = mix(T[i], G.h, k);
    T[2 + i] = mix(T[2 + i], G.k, k);
    X[5 + i] = mix(X[5 + i], F[i * 3 + 2], k);
  }
  const on = Math.cos(2 * PI * (ph - d / 2));
  X[0] = mix(X[0], on * mix(0.13, 0.06, r), k);
  T[13] = mix(T[13], -Math.cos(2 * PI * (ph - 0.03)) * mix(0.1, 0.2, r), k);
  T[12] = mix(T[12], mix(0.035 + 0.03 * v, 0.2 + 0.03 * v, r) + 0.012 * Math.cos(4 * PI * ph), k);
  T[14] = mix(T[14], mix(-0.02, -0.12, r), k);
  T[17] = mix(T[17], mix(0.16 + 0.1 * v, 0.62, r), k);
  // arms go against the legs, a little late, each man in his own measure
  const A = mix(0.3 + 0.16 * v, 0.62, r) * (0.72 + 0.55 * sd),
    q = 2 * PI * (ph - 0.05);
  for (let i = 0; i < 2; i++) {
    const w = (i ? 1 : -1) * Math.cos(q),
      o = 4 + i * 4;
    T[o] = mix(T[o], A * w + mix(0.03, -0.05, r), k);
    T[o + 1] = mix(T[o + 1], mix(0.055, 0.14, r), k);
    T[o + 2] = mix(T[o + 2], mix(0.24 + 0.22 * Math.max(0, w), 1.45 + 0.25 * w, r), k);
    X[1 + i] = mix(X[1 + i], (i ? 1 : -1) * mix(0.1, 0.35, r), k);
  }
  G.d = drop;
  return drop;
}
// how deep he must sink so that the lower foot stands on the ground
export const planted = (J, o) =>
  TH + SH - Math.max(TH * Math.cos(J[o]) + SH * Math.cos(J[o] - J[o + 2]), TH * Math.cos(J[o + 1]) + SH * Math.cos(J[o + 1] - J[o + 3]));
// side 0 left, 1 right. x y z: the place of the hand before the body leans or turns; out: how far the elbow stands off
export function grip(T, X, side, x, y, z, out = 0.14) {
  const s = side ? -1 : 1,
    vx = s * x - J0.sx,
    vy = y - J0.sh;
  {
    const D = clamp(Math.hypot(vx, vy, z), 0.075, (UA + FA) * 0.995),
      c = clamp((D * D - UA * UA - FA * FA) / (2 * UA * FA), -1, 1),
      b = FA * Math.sqrt(1 - c * c);
    for (let i = 0; i < 7 && Math.cos(out) * vx + Math.sin(out) * vy - 0.016 < -b * 0.96; i++) out -= 0.16;
  }
  const co = Math.cos(out),
    so = Math.sin(out),
    x1 = co * vx + so * vy,
    y1 = -so * vx + co * vy,
    D = clamp(Math.hypot(vx, vy, z), 0.075, (UA + FA) * 0.995),
    e = Math.acos(clamp((D * D - UA * UA - FA * FA) / (2 * UA * FA), -1, 1)),
    b = FA * Math.sin(e),
    tw = Math.asin(clamp((x1 - 0.016) / Math.max(b, 0.004), -1, 1));
  const o = 4 + side * 4;
  let f = Math.atan2(z, -y1) - Math.atan2(b * Math.cos(tw), UA + FA * Math.cos(e));
  if (f < -1.9) f += 2 * PI;
  T[o] = f;
  T[o + 1] = out;
  T[o + 2] = e;
  X[1 + side] = s * tw;
}
// both hands on one shaft: the right one at x y z, the shaft leans by w and is turned by yaw, the left one `far` up the shaft
export function both(T, X, x, y, z, w, yaw, far, oR = 0.22, oL = 0.18) {
  grip(T, X, 1, x, y, z, oR);
  T[11] = w;
  X[3] = yaw;
  const n = Math.sin(w);
  grip(T, X, 0, x + n * Math.sin(yaw) * far, y + Math.cos(w) * far, z + n * Math.cos(yaw) * far, oL);
}
const lunge = (T, X, k = 1, hit = 0) => {
  T[0] = 0.46 * k + 0.1 * hit;
  T[2] = 0.52 * k + 0.12 * hit;
  T[1] = -0.3 * k - 0.1 * hit;
  T[3] = 0.22 * k;
  X[5] = 0;
  X[6] = 0.3 * k;
  X[0] = 0.05;
};
// standing: the weight goes from one leg to the other, heads turn now and then
export function stand(T, X, t, sd, s2) {
  const w = clamp(Math.sin(t * 0.21 + sd * 40) * 5, -1, 1),
    l = w > 0 ? w : 0,
    r = w < 0 ? -w : 0;
  X[0] = 0.17 * w;
  T[0] = 0.02 + 0.17 * r;
  T[2] = 0.03 + 0.34 * r;
  T[1] = 0.02 + 0.17 * l;
  T[3] = 0.03 + 0.34 * l;
  X[5] = 0.04 * r;
  X[6] = 0.04 * l;
  T[12] = 0.008 * Math.sin(t * 1.5 + sd * 30) - 0.01;
  T[13] = 0.05 * Math.sin(t * 0.17 + sd * 20);
  T[16] = 0.55 * Math.sin(t * 0.38 + sd * 50) * ss(0.1, 0.6, Math.sin(t * 0.21 + s2 * 40));
  T[14] = 0.04 + 0.05 * Math.sin(t * 0.27 + s2 * 60);
  T[17] = 0.05;
  T[4] = T[8] = 0.03;
  T[5] = 0.055 + 0.02 * w;
  T[9] = 0.055 - 0.02 * w;
  T[6] = 0.24;
  T[10] = 0.3;
  X[1] = -0.25;
  X[2] = 0.25;
}
const WAR2 = new Set(['armoured', 'crew', 'hero_bram', 'mason']),
  BOWS = new Set(['archer', 'bowman', 'hero_wren']),
  SPEARS = new Set(['spear', 'footman', 'guard']),
  PERIOD = { hero_wren: 1.9, archer: 2.4, bowman: 2.7, redlord: 1.3 };
const line = (T, X, side, t, oy = 0, out = 0.9) => {
  const s = 0.8134,
    c = 0.5817;
  grip(T, X, side, -0.026 + s * t, 0.672 + oy, 0.036 + c * t, out);
};
// under fire: he kneels behind his shield or makes himself small; on the move he runs bent. o.duck 0..1
export function duck(T, X, o, mv, sw) {
  const k = o.duck,
    to = (i, v) => (T[i] = mix(T[i], v, k));
  if (!mv) {
    to(0, 1.32 + 0.1 * o.s2);
    to(2, 1.36 + 0.1 * o.s2);
    to(1, -0.12);
    to(3, 1.3);
    X[0] = mix(X[0], 0, k);
    X[5] = mix(X[5], 0, k);
    X[6] = mix(X[6], 0.8, k);
  }
  to(12, mv ? 0.5 : 0.3 + 0.1 * o.sd);
  to(14, mv ? 0.1 : 0.3);
  to(16, T[16] * 0.4);
  if (o.shield && k > 0.5) {
    grip(T, X, 0, 0.03, 0.5 + 0.01 * sw, 0.16, 0.3);
    T[7] = -0.1;
    T[19] = -0.1;
  }
}
// o: act, u (time in this act), t, sd, s2, ph (steps), v, run (0..1), m (0 stands .. 1 walks), shield, since, every, wu and hit (his blow: drawn back, struck; or -1), cnt, low, rank, roof (-1 none), loose (idle arms allowed)
export function act(kind, T, X, o, flags) {
  const own = ageAct(kind, T, X, o, flags, FISTS);
  if (own >= 0) return own;
  kind = as(kind);
  const { act: A, u, t, sd, s2, m, run, ph } = o,
    sw = Math.cos(2 * PI * (ph - 0.05)) * m * (1 - run * 0.4),
    mv = m > 0.35;
  let f = flags | FISTS;
  const rest = () => {
    // how he holds his arms when he only stands, walks or runs
    if (o.shield) {
      grip(T, X, 0, 0.112, 0.415 + 0.02 * run, 0.098 - 0.018 * sw, 0.16);
      T[7] = 0.03;
      T[19] = 0.22 - 0.25 * run;
    }
    if (SPEARS.has(kind)) {
      if (run > 0.5) {
        grip(T, X, 1, -0.128, 0.415, 0.035 + 0.04 * sw, 0.24);
        T[11] = 1.3;
        X[3] = 0.05;
      } else if (mv && s2 > 0.35) {
        grip(T, X, 1, -0.112, 0.372, 0.128 + 0.014 * sw, 0.12);
        T[11] = -0.34;
        X[3] = 0;
      } else {
        grip(T, X, 1, -0.15, mv ? 0.45 : 0.425, 0.082 + 0.02 * sw, 0.22);
        T[11] = 0.03 + 0.02 * Math.sin(t + sd * 9) + 0.05 * m;
        X[3] = 0;
      }
    } else if (BOWS.has(kind)) {
      grip(T, X, 0, 0.128, 0.372, 0.05 - 0.05 * sw, 0.16);
      T[7] = 0.3 + 0.25 * m;
      T[19] = 0.15;
      T[11] = PI * 0.95;
      f |= 2;
    } else if (kind === 'redlord') {
      grip(T, X, 1, -0.092, 0.455, 0.122, 0.2);
      T[11] = -0.55;
      X[3] = -0.1;
    } else if (kind === 'mason') {
      T[11] = mv ? 0.5 : 2.6;
    } else if (WAR2.has(kind)) {
      if (run > 0.5) both(T, X, -0.105, 0.38, 0.09 + 0.02 * sw, 0.75, 1.0, 0.2);
      else if (mv || s2 > 0.5) {
        grip(T, X, 1, -0.1, 0.4, 0.125 + 0.012 * sw, 0.16);
        T[11] = -0.42;
        X[3] = -0.06;
      } else both(T, X, -0.08, 0.395, 0.115, 0.62, 1.15, 0.2);
    } else if (kind === 'digger') {
      grip(T, X, 1, -0.135, 0.37, 0.06 + 0.05 * sw, 0.16);
      T[11] = 0.5;
    } else if (kind === 'swords' || kind === 'lord' || kind === 'captain' || kind === 'hero_ysolt' || kind === 'raider') {
      if (run > 0.5) {
        grip(T, X, 1, -0.125, 0.5, 0.11 + 0.05 * sw, 0.28);
        T[11] = 0.15;
      } else if (kind === 'raider' || s2 > 0.55) {
        grip(T, X, 1, -0.105, 0.435, 0.118 + 0.012 * sw, 0.16);
        T[11] = -0.55;
        X[3] = -0.12;
      } else {
        grip(T, X, 1, -0.128, 0.368, 0.05 + 0.05 * sw, 0.16);
        T[11] = 1.84 - 0.12 * sw;
      }
    } else if (kind === 'crossbow') {
      if (run > 0.5) both(T, X, -0.09, 0.4, 0.115, 0.95, 0.75, 0.13);
      else {
        grip(T, X, 1, -0.08, 0.395, 0.125 + 0.01 * sw, 0.16);
        T[11] = -0.38;
        X[3] = -0.1;
        if (s2 > 0.5 || mv) grip(T, X, 0, 0.02, 0.44, 0.115, 0.12);
      }
    } else if (kind === 'pike') {
      const L = o.low * (mv ? 0.75 : 1),
        back = clamp(o.rank, 0, 4),
        w = mix(run > 0.5 ? 0.3 : mv ? -0.16 : 0.02 + 0.015 * Math.sin(t + sd * 9), 1.48 - 0.17 * back, L);
      both(T, X, mix(-0.115, -0.12, L), mix(0.42, 0.455, L), mix(0.105, -0.045, L), w, mix(0, 0.16, L), mix(0.16, 0.24, L), 0.22, 0.16);
      if (L < 0.5) grip(T, X, 0, mix(-0.115, -0.12, L) - 0.018 * (1 - L * 2), 0.42 + 0.16 * Math.cos(w), 0.105 + 0.16 * Math.sin(w) - 0.004, 0.16);
      if (!mv) {
        T[0] += 0.34 * L;
        T[2] += 0.36 * L;
        T[1] -= 0.22 * L;
        X[6] += 0.2 * L;
        T[12] += 0.1 * L;
        X[0] *= 1 - L;
      }
    } else if (kind === 'rider') {
      grip(T, X, 1, -0.12, 0.46, 0.1, 0.2);
      T[11] = 0.3;
    } else if (kind === 'scout') {
      f |= 2;
      if (!mv) {
        const l = ss(0.0, 0.35, Math.sin(t * 0.3 + s2 * 30));
        if (l > 0) {
          T[8] = mix(T[8], 1.55, l);
          T[9] = mix(T[9], 0.45, l);
          T[10] = mix(T[10], 2.05, l);
          X[2] = mix(X[2], 0.65, l);
        }
        T[16] = 0.75 * Math.sin(t * 0.42 + sd * 50);
        T[14] = -0.06 * l;
      }
    } else if (kind === 'sapper') {
      grip(T, X, 1, -0.105, 0.4, 0.125 + 0.012 * sw, 0.16);
      T[11] = -0.45;
      grip(T, X, 0, 0.14, 0.5 + 0.04 * run, 0.155, 0.3);
      T[7] = 0.12;
      T[19] = 0;
      f &= ~3;
    }
  };
  if ((kind === 'sapper' && A === 8) || (kind === 'sapper' && A === 3 && s2 < 0.5)) {
    dig(T, X, u * 0.6 + sd);
    return (f | 1) & ~2;
  }
  switch (A) {
    case 0:
    case 1:
    case 2:
      rest();
      if (A === 0 && o.taunt && s2 > 0.55) {
        const c = Math.max(0, Math.sin(t * 2.6 + sd * 20)) * ss(0.55, 0.9, Math.sin(t * 0.33 + sd * 60));
        if (c > 0) {
          T[8] += c * 1.1;
          T[10] *= 1 - 0.6 * c;
          T[14] -= 0.25 * c;
          if (o.shield) T[4] += c * 0.3;
        }
      }
      if (o.duck > 0 && !o.ride) duck(T, X, o, mv, sw);
      break;
    case 3: {
      const wu = o.wu,
        hit = o.hit;
      lunge(T, X, 1, hit);
      T[15] = 0.0;
      T[17] = 0.25 + 0.35 * hit;
      X[3] = 0;
      if (o.shield) {
        grip(T, X, 0, 0.08 - 0.02 * hit, 0.505 - 0.03 * hit, 0.15 - 0.03 * hit, 0.22);
        T[7] = 0.02;
        T[19] = 0.05 + 0.45 * hit;
      } else if (!WAR2.has(kind) && kind !== 'redlord') {
        T[4] = 0.55;
        T[5] = 0.45;
        T[6] = 1.0;
      }
      if ((SPEARS.has(kind) && kind !== 'guard') || kind === 'pike') {
        const w = kind === 'pike';
        if (w) both(T, X, -0.125, 0.455, -0.075 + 0.13 * hit - 0.02 * wu, 1.5, 0.14, 0.24, 0.24, 0.16);
        else {
          grip(T, X, 1, -0.125 + 0.03 * hit, 0.505 + 0.05 * hit, -0.055 - 0.045 * wu + 0.27 * hit, 0.32);
          T[11] = 1.48 + 0.06 * hit;
          X[3] = 0.12 * (1 - hit);
        }
        T[13] = -0.3 * wu + 0.38 * hit;
        T[12] = 0.08 + 0.16 * hit;
      } else if (WAR2.has(kind) || kind === 'redlord' || kind === 'guard') {
        const y = 0.47 + 0.3 * wu - 0.03 * hit,
          z = 0.13 - 0.07 * wu + 0.06 * hit,
          w = 0.55 - 1.25 * wu + 1.55 * hit;
        if (kind === 'guard') {
          grip(T, X, 1, -0.09, y + 0.05 * wu, z, 0.35);
          T[11] = w;
        } else both(T, X, -0.055, y, z, w, 0.35 - 0.55 * wu, kind === 'redlord' ? -0.055 : 0.13 * (1 - 0.35 * wu), 0.35, 0.3);
        T[13] = -0.42 * wu + 0.4 * hit;
        T[12] = 0.05 - 0.12 * wu + 0.32 * hit;
        T[14] = 0.08;
      } else {
        const v = o.cnt < 0 ? 0 : (o.cnt + ((sd * 9) | 0)) % 3;
        if (v === 1) {
          grip(T, X, 1, -0.15 - 0.1 * wu + 0.2 * hit, 0.555 + 0.06 * wu - 0.02 * hit, 0.12 - 0.1 * wu + 0.1 * hit, 0.6 - 0.35 * hit);
          T[11] = 0.75 + 0.35 * wu + 0.8 * hit;
          X[3] = -0.4 - 1.5 * wu + 1.5 * hit;
          T[13] = -0.65 * wu + 0.6 * hit;
          T[12] = 0.08 + 0.12 * hit;
        } else if (v === 2) {
          grip(T, X, 1, -0.115 + 0.05 * hit, 0.48 + 0.07 * hit, 0.03 - 0.06 * wu + 0.23 * hit, 0.28);
          T[11] = 1.4 + 0.1 * hit;
          T[13] = -0.45 * wu + 0.5 * hit;
          T[12] = 0.08 + 0.24 * hit;
        } else {
          grip(T, X, 1, -0.11 + 0.07 * hit, 0.56 + 0.24 * wu - 0.05 * hit, 0.1 - 0.1 * wu + 0.13 * hit, 0.3);
          T[11] = 0.25 - 1.05 * wu + 1.55 * hit;
          X[3] = 0.2 * hit;
          T[13] = -0.42 * wu + 0.42 * hit;
          T[12] = 0.04 - 0.1 * wu + 0.26 * hit;
        }
        if (kind === 'rider') f &= ~2;
      }
      break;
    }
    case 4: {
      if (kind === 'crossbow') {
        crossbow(T, X, o);
        break;
      }
      const P = PERIOD[kind] || 2.4,
        c = fr(o.since / P),
        up = ss(0.02, 0.22, c) * (1 - ss(0.955, 1, c) * 0.35),
        dr = ss(0.24, 0.62, c) * (1 - ss(0.9, 0.915, c)),
        get = ss(0.0, 0.05, c) * (1 - ss(0.11, 0.2, c)),
        off = ss(0.9, 0.93, c) * (1 - ss(0.95, 1, c));
      T[13] = -0.95;
      T[16] = 0.92;
      T[14] = 0.02;
      T[0] = 0.17;
      T[1] = -0.15;
      T[2] = 0.06;
      T[3] = 0.05;
      X[0] = -0.05;
      X[5] = X[6] = 0;
      T[12] = -0.02 - 0.03 * dr;
      line(T, X, 0, mix(0.24, 0.335, up) + 0.0 * dr, -0.16 * (1 - up) * 0.8, 0.55);
      T[7] = 0.12 * (1 - up);
      T[19] = 0.95;
      if (get > 0.5) {
        grip(T, X, 1, -0.085, 0.7, -0.055, 0.95);
      } else line(T, X, 1, mix(0.27, 0.02, dr) - 0.05 * off, -0.16 * (1 - up) * 0.8, 0.95);
      T[11] = H - 0.12 * (1 - up);
      X[3] = 0.95;
      f = c > 0.13 && c < 0.905 ? f & ~2 : f | 2;
      if (c > 0.22 && c < 0.905) f |= DRAWN;
      break;
    }
    case 5: {
      const c = t * 4.2 + sd * 6.28,
        q = Math.sin(c);
      T[0] = 0.85 + 0.5 * q;
      T[1] = 0.85 - 0.5 * q;
      T[2] = 1.35 + 0.45 * q;
      T[3] = 1.35 - 0.45 * q;
      X[4] = 0;
      X[5] = X[6] = 0;
      X[0] = 0.1 * q;
      grip(T, X, 0, 0.075, 0.8 - 0.075 * q, 0.15, 0.12);
      grip(T, X, 1, -0.075, 0.8 + 0.075 * q, 0.15, 0.12);
      T[12] = -0.05;
      T[14] = -0.4;
      T[13] = q * 0.1;
      f |= o.shield ? 1 : 0;
      if (kind !== 'scout') f |= 3;
      else f |= 2;
      break;
    }
    case 6:
      if (kind === 'digger') {
        grip(T, X, 0, 0.14, 0.72, -0.07, 0.75);
        grip(T, X, 1, -0.14, 0.72, -0.07, 0.75);
        T[12] += 0.18;
        f |= 2;
      } else {
        rest();
        grip(T, X, 1, -0.08, 0.765, 0.03, 0.7);
        f |= 2;
        T[12] += 0.05;
      }
      break;
    case 7:
      grip(T, X, 0, 0.088, 0.52, 0.205, 0.2);
      grip(T, X, 1, -0.088, 0.52, 0.205, 0.2);
      T[12] = 0.36;
      T[14] = -0.24;
      f |= 3;
      if (!mv) {
        T[0] = 0.45;
        T[1] = -0.42;
        T[2] = 0.52;
        T[3] = 0.18;
        X[6] = 0.4;
      }
      break;
    case 8: {
      const c = fr(u * 0.55 + sd),
        up = ss(0.0, 0.45, c) * (1 - ss(0.5, 0.62, c)),
        th = ss(0.5, 0.62, c) * (1 - ss(0.7, 1, c));
      lunge(T, X, 0.8);
      for (let i = 0; i < 2; i++) grip(T, X, i, i ? -0.09 : 0.09, 0.44 + 0.38 * up + 0.1 * th, 0.14 - 0.1 * up + 0.12 * th, 0.35);
      T[12] = 0.12 - 0.14 * up + 0.45 * th;
      f |= 2 | (c > 0.55 ? 4 : 0);
      break;
    }
    case 9: {
      const c = Math.cos(2 * PI * ph);
      T[4] = 1.25 + c * 0.7;
      T[5] = 0.35;
      T[6] = 1.2;
      T[8] = 1.25 - c * 0.7;
      T[9] = 0.35;
      T[10] = 1.2;
      T[12] += 0.1;
      T[14] = -0.22;
      T[16] = 0.8 * Math.sin(t * 0.9 + sd * 9) * ss(0.3, 0.8, Math.sin(t * 0.7 + sd * 30));
      f |= s2 < 0.65 ? 3 : 0;
      break;
    }
  }
  if (o.roof >= 0 && o.shield && A <= 1) {
    const r = o.roof;
    grip(T, X, 0, 0.05 - 0.03 * r, 0.5 + 0.3 * r, 0.15 - 0.09 * r, 0.2 + 0.4 * r);
    T[7] = 0.02 - (H - 0.22) * r;
    T[19] = 0.1 * (1 - r);
    T[12] = 0.1;
    X[7] = 1;
  }
  return f;
}
function dig(T, X, c) {
  c = fr(c);
  const d = ss(0.0, 0.28, c) * (1 - ss(0.4, 0.62, c)),
    h = ss(0.4, 0.62, c) * (1 - ss(0.78, 1, c));
  lunge(T, X, 0.9);
  both(T, X, -0.08, 0.44 - 0.06 * d + 0.1 * h, 0.105 + 0.03 * d + 0.03 * h, 2.45 + 0.1 * d - 1.05 * h, 0.25 + 0.5 * h, 0.21, 0.3, 0.2);
  T[12] = 0.26 + 0.26 * d - 0.14 * h;
  T[13] = -0.1 + 0.45 * h;
  T[14] = 0.2;
}
function crossbow(T, X, o) {
  const c = clamp(o.since / o.every, 0, 1),
    kick = 1 - ss(0, 0.045, c),
    aim = c < 0.11 ? 1 : ss(0.8, 0.9, c),
    bend = ss(0.13, 0.24, c) * (1 - ss(0.7, 0.8, c)),
    pull = 0.5 + 0.5 * Math.sin((c - 0.24) * PI * 2 * 3.5 - H);
  T[0] = 0.22 + 0.45 * bend;
  T[1] = -0.15 + 0.4 * bend;
  T[2] = 0.14 + 0.85 * bend;
  T[3] = 0.1 + 0.65 * bend;
  X[6] = 0.15;
  X[0] = 0;
  T[12] = 0.02 - 0.07 * kick * aim + 0.52 * bend;
  T[14] = 0.06 + 0.24 * bend;
  T[13] = -0.35 * aim;
  T[16] = 0.3 * aim;
  const n = 1 - aim;
  both(
    T,
    X,
    mix(-0.02, -0.03, aim),
    mix(0.36 + 0.1 * pull * bend, 0.655, aim),
    mix(0.14, 0.045 - 0.03 * kick, aim),
    mix(2.85, H - 0.1 * kick, aim),
    0.35 * aim,
    mix(0.05, 0.185, aim),
    0.45,
    0.28,
  );
  if (n > 0.5) {
    grip(T, X, 0, 0.045, 0.36 + 0.1 * pull * bend, 0.135, 0.2);
  }
}
// a blow lands on him: d = where it pushes him, against the way he looks
export function hurt(T, X, h, d, shield) {
  const c = Math.cos(d),
    n = Math.sin(d);
  T[12] += 0.42 * h * c;
  T[13] += 0.45 * h * n;
  T[14] += 0.3 * h * c;
  T[0] += c < 0 ? 0.3 * h : -0.1 * h;
  T[1] -= 0.28 * h;
  T[2] += 0.35 * h;
  T[3] += 0.3 * h;
  T[17] += 0.5 * h;
  if (shield) {
    T[4] += 0.38 * h;
    T[6] += 0.45 * h;
    T[19] -= 0.45 * h;
  } else {
    T[4] += 0.7 * h;
    T[5] += 0.5 * h;
    T[9] += 0.3 * h;
  }
}
export function cheer(T, X, t, sd, s2, g, long, ride) {
  const c = Math.abs(Math.sin(t * (3.6 + sd * 1.2) + sd * 6)),
    k = (i, v) => {
      T[i] += (v - T[i]) * g;
    };
  k(8, 2.45 + 0.4 * c);
  k(9, 0.24);
  k(10, 0.55 - 0.4 * c);
  k(11, long ? 0.05 : -0.2);
  X[2] *= 1 - g;
  X[3] *= 1 - g;
  if (s2 > 0.45) {
    k(4, 2.3 + 0.45 * c);
    k(5, 0.28);
    k(6, 0.4);
    X[1] *= 1 - g;
  }
  T[15] -= 0.05 * Math.max(0, Math.sin(t * (7.2 + sd * 2.4) + sd * 12)) * g * (ride ? 0 : 1);
  k(14, -0.32);
  k(12, -0.06);
  T[16] = 0.4 * Math.sin(t * 0.8 + sd * 20);
}
// he falls: how = 0 on his face or back, 1 to his knees first, 2 turning, 3 thrown; back: he goes over backwards
export function fall(T, X, o) {
  const { u, how: k, back, sd, s2, ride } = o;
  const v = k === 3 ? clamp((u - 0.02) / 0.46, 0, 1) : clamp((u - (k === 1 ? 0.4 : 0.12)) / 0.52, 0, 1),
    f = v * v * (1.6 - 0.6 * v),
    dn = k === 1 ? ss(0.02, 0.36, u) : ss(0.0, 0.22, u) * 0.35,
    L = u - (k === 3 ? 0.48 : k === 1 ? 0.92 : 0.64),
    bo = L > 0 ? 0.07 * Math.sin(clamp(L * 11, 0, PI)) * Math.exp(-L * 3) : 0,
    st = ss(0, 0.09, u) * (1 - f),
    late = ss(0.0, 0.35, L);
  T[18] = f * 1.53 - bo;
  T[13] = (s2 - 0.5) * 0.7 * f + (sd - 0.5) * 0.8 * st + (k === 2 ? 0.9 * st : 0);
  X[4] = 1 - f;
  const a = s2 * 1.0,
    b = sd * 0.8;
  T[0] = (back ? 0.55 : 0.1) * dn + (back ? 0.45 * a : 0.1 - 0.15 * a) * f;
  T[1] = (back ? 0.2 : -0.15) * dn + (back ? 0.15 * b : -0.12) * f;
  T[2] = 1.6 * dn * (1 - f) + (back ? 1.0 * a : 0.55 * a) * f;
  T[3] = 1.4 * dn * (1 - f) + (back ? 0.35 * b : 0.85 * b) * f;
  X[5] = 0.7 * f;
  X[6] = 0.5 * f;
  X[0] = (sd - 0.5) * 0.3;
  if (back) {
    T[4] = 0.6 * st + (0.15 + 0.9 * s2) * f * (1 - late * 0.92);
    T[5] = 0.7 * st + (0.35 + 0.9 * sd) * f;
    T[6] = 0.4 * st + (0.3 + 0.6 * s2) * f;
    T[8] = 0.8 * st + (0.2 + 1.0 * sd) * f * (1 - late * 0.92);
    T[9] = 0.8 * st + (0.3 + 1.0 * s2) * f;
    T[10] = 0.4 * st + (0.2 + 0.9 * sd) * f;
  } else {
    T[4] = 0.9 * st + (0.4 + 2.0 * s2) * f;
    T[5] = 0.6 * st + (0.5 + 0.3 * sd) * f;
    T[6] = 0.6 * st + (0.4 + 0.8 * sd) * f;
    T[8] = 0.8 * st + (2.2 - 1.8 * s2) * f;
    T[9] = 0.7 * st + (0.45 + 0.35 * s2) * f;
    T[10] = 0.4 * st + (0.3 + 0.9 * s2) * f;
  }
  if (late > 0) {
    if (back) {
      T[6] *= 1 - 0.85 * late;
      T[10] *= 1 - 0.85 * late;
    } else {
      const up = s2 > 0.5;
      T[2] *= 1 - 0.8 * late;
      T[3] *= 1 - 0.8 * late;
      for (const [o, a] of [
        [4, up ? 2.85 : 0.1],
        [8, up ? 0.1 : 2.85],
      ]) {
        T[o] = mix(T[o], a, late);
        T[o + 1] = mix(T[o + 1], 0.42, late);
        T[o + 2] = mix(T[o + 2], 0.12, late);
      }
    }
  }
  T[7] = 0.04 * f;
  T[11] = mix(0.6, 0.03, f);
  X[3] = (s2 - 0.5) * 0.9 * f;
  T[12] = (back ? -0.26 : 0.4) * st + (back ? 0.02 : 0.05) * f;
  T[14] = (back ? 0.35 : -0.3) * st + (back ? -0.05 : -0.05) * f;
  T[16] = (sd > 0.5 ? 1 : -1) * (0.5 + 0.6 * s2) * f;
  T[17] = 0.5 * st;
  T[19] = 0.6 * s2 * f;
  if (ride) T[0] = T[1] = 0.6 * (1 - f);
  return f;
}
export function rideArms(kind, T, X, o) {
  const { act: A, u, t, sd, sp, wu, hit } = o,
    ch = ss(2.6, 3.6, sp);
  X[3] = 0;
  grip(T, X, 0, 0.05, 0.455 + 0.02 * Math.sin(o.ph * 6.28), 0.165, 0.12);
  T[7] = 0.02;
  T[19] = 0.55;
  if (ageRide(kind, T, X, o)) return;
  kind = as(kind);
  if (kind === 'rider') {
    if (A === 3) {
      grip(T, X, 1, -0.14 - 0.04 * wu + 0.03 * hit, 0.53 + 0.25 * wu - 0.05 * hit, 0.09 - 0.08 * wu + 0.14 * hit, 0.45);
      T[11] = 0.45 - 0.9 * wu + 1.45 * hit;
      T[13] = -0.4 * wu + 0.4 * hit;
      T[12] = 0.05 + 0.22 * hit;
    } else {
      grip(T, X, 1, -0.13, 0.47 + 0.1 * ch, 0.095 + 0.03 * ch, 0.24);
      T[11] = 0.28 + 1.1 * ch;
    }
  } else if (kind === 'knight') {
    if (A === 3) {
      grip(T, X, 1, -0.115, 0.5 + 0.03 * hit, -0.04 + 0.22 * hit, 0.35);
      T[11] = 1.62;
      T[13] = 0.3 * hit;
    } else {
      grip(T, X, 1, mix(-0.14, -0.118, ch), mix(0.43, 0.49, ch), mix(0.105, -0.02, ch), 0.28);
      T[11] = 0.06 * (1 - ch) + 1.47 * ch;
    }
  } else if (BOWS.has(kind) && A !== 4) {
    grip(T, X, 0, 0.1, 0.46, 0.14, 0.2);
  } else if (A !== 3 && sp > 0.3) {
    grip(T, X, 1, -0.11, 0.47, 0.12, 0.2);
    T[11] = 1.1;
    if (ch > 0.3) {
      T[12] = 0.3;
      T[14] = -0.2;
    }
  }
}
// what people do in the streets: 1 hoe, 2 hammer or chop, 3 sell, 4 talk, 5 hands to the fire, 6 carry in front, 7 on the shoulder, 8 sit, 9 cheer, 10 sweep, 11 lean on a fence, 12 haul a rope, 13 kneel, 14 haggle, 15 sit with a mug, 16 jar on the head, 17 yoke, 18 wave, 19 hang up washing
export function posed(k, T, X, t, sd, s2, m, ph, item) {
  const sw = Math.cos(2 * PI * (ph - 0.05)) * m,
    mv = m > 0.35;
  let fist = 0;
  switch (k) {
    case 1: {
      const c = fr(t * 0.55),
        h = ss(0.32, 0.52, c) * (1 - ss(0.62, 1, c));
      lunge(T, X, 0.72);
      both(T, X, -0.06, 0.415 + 0.09 * (1 - h), 0.115 + 0.05 * h, 1.05 + 1.15 * h, 0.12, 0.2, 0.3, 0.22);
      T[12] = 0.16 + 0.26 * h;
      T[13] = -0.12 + 0.14 * h;
      T[14] = 0.24;
      T[16] = 0;
      fist = 1;
      break;
    }
    case 2: {
      const c = fr(t * 0.62),
        u = ss(0, 0.4, c) * (1 - ss(0.42, 0.54, c)),
        h = ss(0.42, 0.54, c) * (1 - ss(0.65, 1, c));
      lunge(T, X, 0.7);
      if (item === 3)
        both(T, X, -0.05, 0.46 + 0.28 * u - 0.04 * h, 0.125 - 0.06 * u + 0.05 * h, 0.55 - 1.1 * u + 1.35 * h, 0.25 - 0.3 * u, 0.13, 0.32, 0.26);
      else {
        grip(T, X, 1, -0.085, 0.47 + 0.2 * u - 0.02 * h, 0.135 - 0.05 * u + 0.05 * h, 0.28);
        T[11] = 0.55 - 0.85 * u + 1.1 * h;
        grip(T, X, 0, 0.055, 0.42, 0.165, 0.2);
      }
      T[12] = 0.14 - 0.08 * u + 0.18 * h;
      T[13] = -0.18 * u + 0.18 * h;
      T[14] = 0.24;
      T[16] = 0;
      fist = 1;
      break;
    }
    case 3: {
      const a = ss(0.2, 0.8, Math.sin(t * 0.9)),
        b = ss(0.3, 0.9, Math.sin(t * 0.61 + 2));
      grip(T, X, 1, -0.11 - 0.05 * a, 0.44 + 0.16 * a, 0.13 + 0.08 * a, 0.25);
      grip(T, X, 0, 0.11 + 0.05 * b, 0.44 + 0.12 * b, 0.13 + 0.08 * b, 0.25);
      T[13] = 0.2 * Math.sin(t * 0.5);
      T[16] = 0.5 * Math.sin(t * 0.33);
      break;
    }
    case 4: {
      const a = ss(0.1, 0.8, Math.sin(t * 1.3 + sd * 9)) * ss(-0.1, 0.4, Math.sin(t * 0.37 + s2 * 20));
      if (a > 0.02) grip(T, X, 1, -0.1 - 0.03 * a, 0.36 + 0.17 * a, 0.06 + 0.12 * a, 0.18);
      if (s2 > 0.68) grip(T, X, 0, 0.105, 0.445, 0.02, 0.85);
      else if (s2 > 0.42) {
        grip(T, X, 0, -0.02, 0.475, 0.105, 0.2);
        grip(T, X, 1, mix(0.02, -0.12, a), mix(0.485, 0.56, a), mix(0.1, 0.15, a), 0.2);
      }
      T[14] = 0.03 + 0.07 * Math.sin(t * 2.1) * a;
      T[12] = 0.01 + 0.04 * a;
      T[16] = 0.14 * Math.sin(t * 0.5 + sd * 9);
      break;
    }
    case 5:
      grip(T, X, 0, 0.055, 0.49 + 0.01 * Math.sin(t * 1.7), 0.2, 0.16);
      grip(T, X, 1, -0.055, 0.49 + 0.01 * Math.sin(t * 1.7 + 1), 0.2, 0.16);
      T[12] = 0.12;
      T[14] = 0.16;
      T[16] *= 0.4;
      break;
    case 6:
      grip(T, X, 0, 0.088, 0.432, 0.158, 0.14);
      grip(T, X, 1, -0.088, 0.432, 0.158, 0.14);
      T[12] = -0.04;
      T[13] *= 0.3;
      fist = 1;
      break;
    case 7:
      grip(T, X, 1, -0.095, 0.705, 0.115, 0.55);
      T[12] += 0.07;
      T[14] = 0.05;
      T[13] *= 0.4;
      T[16] *= 0.4;
      if (!mv) X[0] *= 0.4;
      break;
    case 8:
      T[0] = 1.42;
      T[1] = 1.38;
      T[2] = 1.52;
      T[3] = 1.4;
      X[4] = 0;
      X[5] = X[6] = 0;
      X[0] = 0;
      T[15] = 0.19;
      T[12] = 0.1;
      grip(T, X, 0, 0.055, 0.455, 0.17, 0.1);
      grip(T, X, 1, -0.055, 0.455, 0.165, 0.1);
      T[14] = 0.08;
      break;
    case 9: {
      const c = Math.abs(Math.sin(t * 3.2 + sd * 5));
      T[4] = 2.45 + 0.3 * c;
      T[8] = 2.35 + 0.4 * c;
      T[5] = T[9] = 0.28;
      T[6] = 0.45 - 0.2 * c;
      T[10] = 0.35;
      X[1] = X[2] = 0;
      T[15] = -0.045 * c * (s2 > 0.4 ? 1 : 0.3);
      T[14] = -0.18;
      fist = s2 > 0.5 ? 1 : 0;
      break;
    }
    case 10: {
      const c = Math.sin(t * 2.3 + sd * 9);
      both(T, X, -0.045 + 0.02 * c, 0.375, 0.13, -0.4, 0.55 * c, 0.17, 0.25, 0.2);
      T[13] = 0.22 * c;
      T[12] = 0.16;
      T[14] = 0.24;
      if (!mv) {
        T[0] = 0.18;
        T[2] = 0.18;
        T[1] = -0.12;
        T[3] = 0.08;
        X[6] = 0.12;
      }
      T[16] = 0;
      fist = 1;
      break;
    }
    case 11:
      grip(T, X, 0, 0.075, 0.47, 0.15, 0.45);
      grip(T, X, 1, -0.045, 0.47, 0.15, 0.45);
      T[12] = 0.3;
      T[14] = -0.2;
      T[0] = -0.12;
      T[2] = 0.03;
      T[1] = 0.1;
      T[3] = 0.42;
      X[0] = 0.12;
      X[6] = 0.5;
      T[16] = 0.6 * Math.sin(t * 0.4);
      break;
    case 12: {
      const c = Math.sin(t * 2.7),
        a = 0.5 + 0.5 * c;
      grip(T, X, 0, 0.018, 0.46 + 0.24 * a, 0.15, 0.24);
      grip(T, X, 1, -0.018, 0.7 - 0.24 * a, 0.15, 0.24);
      T[12] = 0.14 + 0.05 * c;
      T[14] = 0.2;
      lunge(T, X, 0.45);
      T[16] = 0;
      fist = 1;
      break;
    }
    case 13: {
      const c = Math.sin(t * 3.4 + sd * 6);
      T[0] = 1.42;
      T[2] = 1.5;
      T[1] = 0.02;
      T[3] = 1.62;
      X[5] = 0;
      X[6] = 1.0;
      X[0] = 0;
      T[12] = 0.5 + 0.06 * c;
      grip(T, X, 0, 0.045, 0.4 + 0.012 * c, 0.215 + 0.03 * c, 0.18);
      grip(T, X, 1, -0.045, 0.4 - 0.012 * c, 0.215 - 0.03 * c, 0.18);
      T[14] = 0.12;
      T[16] = 0;
      break;
    }
    case 14: {
      const a = ss(-0.2, 0.6, Math.sin(t * 2.2 + sd * 9)),
        q = ss(-0.1, 0.5, Math.sin(t * 0.45 + s2 * 20));
      grip(T, X, 1, -0.1 - 0.04 * q * (1 - a), 0.4 + 0.17 * a * q, 0.09 + 0.1 * a * q, 0.2);
      grip(T, X, 0, 0.1 + 0.04 * q * a, 0.4 + 0.17 * (1 - a) * q, 0.09 + 0.1 * (1 - a) * q, 0.2);
      T[12] = 0.03 + 0.08 * a * q;
      T[13] = 0.14 * Math.sin(t * 1.1);
      T[14] = 0.1 * Math.sin(t * 2.4) * q;
      break;
    }
    case 15: {
      const a = ss(0.75, 0.95, Math.sin(t * 0.55 + sd * 30));
      T[0] = 1.42;
      T[1] = 1.38;
      T[2] = 1.52;
      T[3] = 1.42;
      X[4] = 0;
      X[5] = X[6] = 0;
      X[0] = 0;
      T[15] = 0.13;
      T[12] = 0.1 - 0.12 * a;
      grip(T, X, 1, -0.065 + 0.035 * a, 0.45 + 0.225 * a, 0.17 - 0.085 * a, 0.22 + 0.3 * a);
      T[11] = 0.15 - 0.55 * a;
      grip(T, X, 0, 0.08, 0.44, 0.165, 0.22);
      T[14] = 0.06 - 0.22 * a;
      T[16] = 0.45 * Math.sin(t * 0.5 + s2 * 9) * (1 - a);
      fist = 1;
      break;
    }
    case 16:
      grip(T, X, 0, 0.066, 0.845, 0.005, 0.62);
      T[7] = 0;
      T[13] *= 0.5;
      T[12] = 0;
      T[14] = -0.03;
      T[16] *= 0.2;
      X[0] *= 0.7;
      break;
    case 17:
      grip(T, X, 0, 0.195, 0.665, 0.0, 1.05);
      grip(T, X, 1, -0.195, 0.665, 0.0, 1.05);
      T[12] = 0.03;
      T[13] *= 0.4;
      X[0] *= 0.6;
      fist = 1;
      break;
    case 18:
      T[8] = 2.45;
      T[9] = 0.35;
      T[10] = 0.45 + 0.45 * Math.sin(t * 6);
      X[2] = 0;
      T[16] = 0.3;
      break;
    case 19: {
      const a = 0.5 + 0.5 * Math.sin(t * 1.1);
      grip(T, X, 0, 0.075, 0.8 + 0.03 * a, 0.11, 0.3);
      grip(T, X, 1, -0.075, 0.83 - 0.03 * a, 0.11, 0.3);
      T[14] = -0.22;
      T[12] = -0.02;
      T[13] = 0.12 * Math.sin(t * 0.6);
      T[16] = 0;
      break;
    }
  }
  if (item === 8 && k !== 17) {
    T[8] = 0.04;
    T[9] = 0.1;
    T[10] = 0.1;
    X[2] = 0;
    T[11] = 0;
    X[0] += 0.1;
    T[5] += 0.18;
    fist = 1;
  } else if (item === 12 && k !== 15) {
    grip(T, X, 1, -0.085, 0.47, 0.13, 0.16);
    T[11] = 0.05;
    fist = 1;
  } else if (item && item <= 3 && k !== 1 && k !== 2) {
    grip(T, X, 1, -0.112, 0.4, 0.118 + 0.012 * sw, 0.16);
    T[11] = -0.45;
    X[3] = -0.08;
    fist = 1;
  } else if (item === 9 && k !== 10) {
    grip(T, X, 1, -0.125, 0.45, 0.07 + 0.03 * sw, 0.16);
    T[11] = 0.05;
    fist = 1;
  }
  return fist;
}
