// Armies on the land: marching columns, camps, men round a castle, their engines and dust, carts with goods, burning fields.
// class March: new March(scene) · start(campaign) · draw(campaign, mix, dt, {hide: Set of army ids that a drawn battle shows}) · clear() · burn(p, r, seconds)
//   spots() -> [{army | cart, x, y, z, r}] for the pointer: where each is and how big
import * as THREE from 'three';
import { U, lamps } from './gl.js';
import { part, rod, lathe, free, bx, M, pile } from './models.js';
import { Props, Puffs, Marks, warm, ownerLook, tint, eyeAt } from './fx.js';
import { Soldiers } from './soldiers.js';
import { SiegeDraw } from './siege.js';
import { Wagons, era_for } from './late_things.js';
import { wear_of } from './folk_ages.js';
import { Tents, camp_style, door_light } from './tents.js';
import { Herd } from './beasts.js';
import { WarLand, MOUNTED, unseen, army_rank } from './war_land.js';
const PI = Math.PI,
  H = PI / 2,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  frac = (x) => x - Math.floor(x),
  hash = (a, b = 0) => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453),
  turn = (a, b) => {
    let d = b - a;
    return d - Math.round(d / (2 * PI)) * 2 * PI;
  };
const A = { STAND: 0, WALK: 1, RUN: 2, STRIKE: 3, GONE: 11 };

// Many men that belong to no battle. take() gives a slot, free() gives it back; Soldiers draws them all.
const WET = new Set([3, 5, 9, 15]); // river, moat, sea, ferry (sim/world.js G)
export class Crowd {
  constructor(cap, looks = 16) {
    this.cap = cap;
    this.n = 0;
    this.t = 0;
    for (const k of ['px', 'py', 'pz', 'qx', 'qy', 'qz', 'face', 'act_t']) this[k] = new Float32Array(cap);
    this.act = new Uint8Array(cap).fill(A.GONE);
    this.team = new Uint8Array(cap);
    this.group = new Uint16Array(cap);
    this.who = new Uint8Array(cap);
    this.pose = new Uint8Array(cap);
    this.item = new Uint8Array(cap);
    this.ride = new Uint8Array(cap);
    this.lamp = new Uint8Array(cap);
    this.kind = new Array(cap).fill('man');
    this.looks = [];
    this.names = new Map();
    this.groups = [];
    this.free = [];
    this.tone = null;
  }
  look(id, w) {
    const l = ownerLook(id, w),
      wear = wear_of(id),
      k = wear ? id + wear + l.c1 + l.c2 + l.style : l;
    let i = this.names.get(k);
    if (i === undefined) {
      this.names.set(k, (i = this.looks.length));
      this.looks.push(wear ? { ...l, wear } : l);
    }
    return i;
  }
  take(kind, x, y, z, face) {
    const i = this.free.length ? this.free.pop() : this.n < this.cap ? this.n++ : -1;
    if (i < 0) return -1;
    this.kind[i] = kind;
    this.px[i] = this.qx[i] = x;
    this.py[i] = this.qy[i] = z;
    this.pz[i] = this.qz[i] = y;
    this.face[i] = face;
    this.act[i] = 0;
    this.pose[i] = this.item[i] = this.ride[i] = this.lamp[i] = 0;
    if (this.men) {
      this.men.yaw[i] = 99;
      this.men.last[i] = 255;
      this.men.sp[i] = 0;
    }
    return i;
  }
  drop(i) {
    if (i < 0) return;
    this.act[i] = A.GONE;
    this.free.push(i);
  }
  // put man i somewhere; the speed is what his legs show
  set(i, x, y, z, vx, vz) {
    this.px[i] = x;
    this.py[i] = z;
    this.pz[i] = this.qz[i] = y;
    this.qx[i] = x - vx * 0.05;
    this.qy[i] = z - vz * 0.05;
  }
  clear() {
    this.n = 0;
    this.free.length = 0;
    this.act.fill(A.GONE);
    this.groups = [];
  }
}

// a cart, its goods and the tents of a camp
const WD = '#7a5533|1',
  WD2 = '#8f6a42|1',
  IR = '#4a5054|9',
  W = '#ffffff|6';
export const cartG = () => {
  const a = [bx(1.0, 0.07, 1.55, WD2, 0, 0.42, 0)];
  for (const s of [-1, 1]) {
    for (const y of [0.52, 0.66, 0.8]) a.push(bx(0.04, 0.1, 1.55, y > 0.6 && y < 0.7 ? WD : WD2, s * 0.5, y, 0));
    for (const z of [-0.72, 0, 0.72]) a.push(bx(0.06, 0.46, 0.06, WD, s * 0.53, 0.6, z));
    a.push(rod([s * 0.34, 0.42, 0.7], [s * 0.3, 0.52, 2.15], 0.055, WD, 5));
  }
  for (const y of [0.54, 0.72]) a.push(bx(0.98, 0.12, 0.04, WD, 0, y, -0.76));
  a.push(bx(0.98, 0.28, 0.04, WD, 0, 0.58, 0.76), bx(0.86, 0.05, 0.26, WD2, 0, 0.8, 0.62));
  a.push(part(new THREE.CylinderGeometry(0.035, 0.035, 1.24, 6), WD, [0, 0.36, -0.15], [0, 0, H]));
  return M(a);
};
export const wheelG = () => {
  const a = [
    part(new THREE.TorusGeometry(0.33, 0.04, 5, 14), WD, [0, 0, 0], [0, H, 0]),
    part(new THREE.CylinderGeometry(0.07, 0.07, 0.15, 7), WD2, [0, 0, 0], [0, 0, H]),
  ];
  for (let i = 0; i < 4; i++) a.push(part(new THREE.BoxGeometry(0.035, 0.62, 0.045), WD2, [0, 0, 0], [(i * PI) / 4, 0, 0]));
  return M(a);
};
export const loads = {
  food: () => {
    const a = [];
    for (const [x, y, z, r] of [
      [-0.24, 0.58, -0.45, 0.2],
      [0.22, 0.57, -0.4, 1.1],
      [-0.2, 0.58, 0.05, 2.2],
      [0.24, 0.58, 0.12, 0.4],
      [0, 0.8, -0.18, 1.4],
      [0.03, 0.58, 0.48, 0.8],
    ])
      a.push(part(new THREE.SphereGeometry(0.2, 8, 6), '#c9b183|6', [x, y, z], [0.2, r, 0.1], [1.15, 0.8, 1.35]));
    return M(a);
  },
  wood: () => {
    const a = [];
    [
      [-0.33, 0.54],
      [-0.11, 0.54],
      [0.11, 0.54],
      [0.33, 0.54],
      [-0.22, 0.73],
      [0, 0.73],
      [0.22, 0.73],
      [-0.1, 0.92],
      [0.12, 0.92],
    ].forEach(([x, y], i) =>
      a.push(
        part(new THREE.CylinderGeometry(0.105, 0.115, 1.9 + 0.1 * (i % 3), 7), '#6d4b2e|12', [x, y, -0.1 + 0.05 * (i % 2)], [H, 0, 0]),
        part(new THREE.CylinderGeometry(0.095, 0.095, 1.92 + 0.1 * (i % 3), 7), '#c79a63|1', [x, y, -0.1 + 0.05 * (i % 2)], [H, 0, 0]),
      ),
    );
    return M(a);
  },
  stone: () => {
    const a = [];
    [
      [-0.26, 0.58, -0.4],
      [0.2, 0.58, -0.42],
      [-0.22, 0.58, 0.05],
      [0.24, 0.58, 0.06],
      [0, 0.58, 0.46],
      [-0.03, 0.84, -0.2],
      [0.05, 0.83, 0.18],
    ].forEach(([x, y, z], i) =>
      a.push(part(new THREE.BoxGeometry(0.4, 0.25, 0.38), i % 2 ? '#b9ab8e|10' : '#a79a80|10', [x, y, z], [0, i * 0.3, 0])),
    );
    return M(a);
  },
  iron: () => {
    const a = [];
    for (let i = 0; i < 14; i++)
      a.push(
        part(
          new THREE.BoxGeometry(0.1, 0.075, 0.48),
          i % 3 ? '#6f787e|9' : '#8b949a|9',
          [-0.36 + (i % 7) * 0.12, 0.5 + ((i / 7) | 0) * 0.085, (i / 7) | 0 ? 0.05 : -0.12],
          [0, 0.05 * (i % 3), 0],
        ),
      );
    a.push(part(new THREE.BoxGeometry(0.5, 0.34, 0.42), WD, [0, 0.62, 0.46]));
    return M(a);
  },
  gold: () => {
    const a = [];
    for (const z of [-0.35, 0.28]) {
      a.push(
        part(new THREE.BoxGeometry(0.66, 0.3, 0.42), WD, [0, 0.61, z]),
        part(new THREE.CylinderGeometry(0.21, 0.21, 0.66, 8, 1, false, 0, PI), WD2, [0, 0.76, z], [0, 0, H]),
      );
      for (const s of [-1, 1]) a.push(part(new THREE.BoxGeometry(0.06, 0.34, 0.45), '#d8a63a|9', [s * 0.2, 0.62, z]));
      a.push(part(new THREE.BoxGeometry(0.1, 0.12, 0.04), '#d8a63a|9', [0, 0.74, z + 0.22]));
    }
    return M(a);
  },
};
// tent: a ridge tent in the owner's colour, open at the front; pavilion: round, for the leader
const tentG = () => {
  const f = free(2),
    n = 5,
    S = (s) => {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 3; j++) {
          const p = (i, j) => {
            const z = -0.95 + (1.9 * i) / n,
              t = j / 3,
              sag = 0.06 * Math.sin((i / n) * PI) * Math.sin(t * PI);
            return [
              s * (0.8 * t + 0.0) * (1 - 0.0) - s * sag,
              1.06 * (1 - t) - 0.05 * Math.sin((i / n) * PI) * (1 - t) - sag * 0.6,
              z,
              i * 0.5,
              t * 2,
            ];
          };
          const a = p(i, j),
            b = p(i, j + 1),
            c = p(i + 1, j + 1),
            d = p(i + 1, j);
          s > 0 ? f.quad(a, d, c, b) : f.quad(a, b, c, d);
          s > 0 ? f.quad(b, c, d, a) : f.quad(d, c, b, a);
        }
    };
  S(1);
  S(-1);
  f.tri([0, 1.05, -0.94, 0, 0], [0.8, 0, -0.94, 1, 1], [-0.8, 0, -0.94, 0, 1]);
  f.tri([0, 1.05, -0.94, 0, 0], [-0.8, 0, -0.94, 0, 1], [0.8, 0, -0.94, 1, 1]);
  for (const s of [-1, 1]) {
    const P = [
      [0, 1.05, 0.95, 0, 0],
      [s * 0.8, 0, 0.95, 1, 1],
      [s * 0.42, 0, 1.2, 0.5, 1],
    ];
    f.tri(P[0], P[1], P[2]);
    f.tri(P[0], P[2], P[1]);
  }
  return M([part(f.done(), W)]);
};
const trimG = () =>
  M([
    rod([0, -0.05, 0.97], [0, 1.22, 0.97], 0.045, WD, 5),
    rod([0, -0.05, -0.97], [0, 1.18, -0.97], 0.045, WD, 5),
    rod([0, 1.08, -1.0], [0, 1.08, 1.0], 0.035, WD, 5),
    (() => {
      const f = free();
      f.tri([0, 0.86, 0.7], [-0.6, 0.02, 0.7], [0.6, 0.02, 0.7]);
      return part(f.done(), '#15100c|0');
    })(),
    ...[-1, 1].flatMap((s) => [-0.8, 0, 0.8].map((z) => rod([s * 0.76, 0.06, z], [s * 1.1, -0.02, z * 1.1], 0.014, '#cbb282|6', 3))),
  ]);
const pavG = () => {
  const n = 12;
  return M([
    part(
      lathe(
        [
          [1.05, 0, 0.3],
          [1.0, 0.95, 0.2],
          [1.16, 0.93, 0.4],
          [1.1, 1.02, 0.2],
          [0.45, 1.55, 0.1],
          [0.05, 2.0],
          [0, 2.0],
        ],
        n * 2,
        { fold: 0.06, nf: n },
      ),
      W,
    ),
  ]);
};
const pavT = () => {
  const f = free(2),
    n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI,
      b = ((i + 0.5) / n) * 2 * PI,
      c = ((i + 1) / n) * 2 * PI,
      p = (q, r, y, u, v) => [Math.sin(q) * r, y, Math.cos(q) * r, u, v];
    f.quad(p(a, 1.17, 0.98, 0, 0), p(a, 1.19, 0.78, 0, 1), p(b, 1.2, 0.7, 0.5, 1), p(b, 1.17, 0.98, 0.5, 0));
    f.quad(p(b, 1.17, 0.98, 0.5, 0), p(b, 1.2, 0.7, 0.5, 1), p(c, 1.19, 0.78, 1, 1), p(c, 1.17, 0.98, 1, 0));
    f.quad(p(a, 0.46, 1.57, 0, 0), p(a, 1.11, 1.04, 0, 1), p(b, 1.11, 1.04, 0.5, 1), p(b, 0.46, 1.57, 0.5, 0));
  }
  return M([
    part(f.done(), W),
    rod([0, 1.9, 0], [0, 2.7, 0], 0.04, '#d8a63a|9', 5),
    part(new THREE.PlaneGeometry(0.55, 0.95), '#15100c|0', [0, 0.48, 1.055]),
  ]);
};
const fireG = () => {
  const a = [];
  for (let i = 0; i < 8; i++) {
    const q = (i / 8) * 2 * PI;
    a.push(part(new THREE.IcosahedronGeometry(0.1, 0), '#8b867c|10', [Math.sin(q) * 0.34, 0.04, Math.cos(q) * 0.34], [i, i * 2, 0], [1, 0.8, 1]));
  }
  for (let i = 0; i < 5; i++) {
    const q = (i / 5) * 2 * PI;
    a.push(rod([Math.sin(q) * 0.26, 0.03, Math.cos(q) * 0.26], [Math.sin(q) * 0.02, 0.26, Math.cos(q) * 0.02], 0.045, '#4a3020|12', 5));
  }
  return M(a);
};
const rackG = () => {
  const a = [
    rod([-0.5, 0, 0], [-0.5, 0.75, 0], 0.05, WD, 5),
    rod([0.5, 0, 0], [0.5, 0.75, 0], 0.05, WD, 5),
    rod([-0.6, 0.68, 0], [0.6, 0.68, 0], 0.04, WD2, 5),
  ];
  for (let i = 0; i < 6; i++)
    a.push(
      rod([-0.45 + i * 0.18, 0, 0.24], [-0.42 + i * 0.17, 1.35, -0.16], 0.022, '#7a5836|1', 4),
      part(new THREE.ConeGeometry(0.032, 0.14, 4), '#a9b1b6|9', [-0.415 + i * 0.17, 1.42, -0.18], [-0.28, 0, 0]),
    );
  return M(a);
};
const GOODS = ['food', 'wood', 'stone', 'iron', 'gold'],
  RANK = [
    'hero_ysolt',
    'hero_bram',
    'hero_wren',
    'redlord',
    'captain',
    'knight',
    'rider',
    'guard',
    'swords',
    'armoured',
    'pike',
    'spear',
    'footman',
    'raider',
    'crossbow',
    'bowman',
    'archer',
    'scout',
    'sapper',
    'digger',
    'mason',
    'crew',
  ],
  ENG = ['ram', 'thrower', 'tower', 'shield', 'ladder', 'long_ladder'],
  HEAVY = new Set(['ram', 'thrower', 'tower']),
  HERO = { ysolt: 'hero_ysolt', bram: 'hero_bram', wren: 'hero_wren' };
const list = (o) => (!o ? [] : o instanceof Map ? [...o.values()] : Array.isArray(o) ? o : Object.values(o)),
  sum = (o) => {
    let n = 0;
    for (const k in o || {}) n += o[k] || 0;
    return n;
  };
// canvas dyed with a colour: k = how much dye
const CANVAS = [0.4, 0.325, 0.215],
  cloth = (c, k, v = 1) => CANVAS.map((b, i) => ((c ? c[i] * 0.55 : 0) * k + b * (1 - k)) * v);
export { list, tentG, trimG };

export class March {
  constructor(scene) {
    this.herd = new Herd(scene, { kinds: ['horse', 'ox'], cap: 160, few: 40 });
    this.men = new Soldiers(scene, { second: 1, herd: this.herd, cap: 56, flags: 40 });
    this.crowd = new Crowd(900);
    this.crowd.men = this.men;
    this.puffs = new Puffs(scene, 900);
    this.puffs.me.renderOrder = 11.1;
    this.marks = new Marks(scene, 90);
    this.fx = { puffs: this.puffs, splinters() {}, dust() {}, thud() {}, bar() {}, p() {} };
    this.men.fx = this.fx;
    this.siege = new SiegeDraw(scene, this.men, this.fx);
    this.fake = { quiet: 1, t: 0, engines: [], fires: [], w: null };
    const P = (g, n) => new Props(scene, g, n);
    this.wagons = new Wagons(scene, 60);
    this.late = new Tents(scene);
    this.s = {
      cart: P(cartG(), 40),
      wheel: P(wheelG(), 80),
      tent: P(tentG(), 150),
      trim: P(trimG(), 150),
      pav: P(pavG(), 12),
      pavT: P(pavT(), 12),
      fire: P(fireG(), 60),
      rack: P(rackG(), 40),
    };
    for (const g of GOODS) this.s[g] = P(loads[g](), 24);
    this.arms = new Map();
    this.wag = new Map();
    this.dust = [];
    this.burning = [];
    this.where = [];
    this.fleets = [];
    this.traders = [];
    this.t = 0;
    this.c = null;
    this.war = new WarLand(this);
  }
  start(c) {
    this.war.clear();
    this.c = c;
    for (const a of this.arms.values()) this.lose(a);
    this.arms.clear();
    this.wag.clear();
    this.dust.length = 0;
    this.burning.length = 0;
    this.marks.clear();
    this.crowd.clear();
    this.crowd.w = c.land;
    this.crowd.looks = [];
    this.crowd.names.clear();
    this.crowd.names;
    this.fake.w = c.land;
    this.men.start(this.crowd);
    this.siege.start(this.fake);
  }
  clear() {
    this.c = null;
    this.war.clear();
    for (const a of this.arms.values()) this.lose(a);
    this.arms.clear();
    this.crowd.clear();
    this.men.clear();
    this.siege.clear();
    this.herd.end();
    for (const k in this.s) this.s[k].end();
    this.wagons.end();
    this.late.end();
    this.puffs.end();
    this.where.length = 0;
  }
  lose(a) {
    for (const m of a.men) this.crowd.drop(m.i);
    a.men.length = 0;
  }
  burn(p, r = 3, sec = 40) {
    const b = this.burning.find((b) => far(b, p) < 1.5);
    if (b) {
      b.till = Math.max(b.till, this.t + sec);
      return;
    }
    this.burning.push({ x: p.x, y: p.y, r, from: this.t, till: this.t + sec, next: 0 });
  }
  spots() {
    return this.where;
  }

  // ---- who walks in an army, and in what order
  roll(a) {
    const L = [];
    if (a.hero) L.push(HERO[a.hero] || 'hero_' + a.hero);
    for (const k of RANK) for (let i = 0; i < (a.units?.[k] || 0); i++) L.push(k);
    for (const k in a.units || {}) if (!RANK.includes(k)) for (let i = 0; i < a.units[k]; i++) L.push(k);
    return L;
  }
  muster(s, a, share) {
    const key = JSON.stringify([a.units, a.hero, share, this.crowd.look(a.owner, this.c.land)]);
    if (s.key === key) return;
    s.key = key;
    let L = this.roll(a);
    s.total = L.length;
    if (share < 1 && L.length > 3) {
      const n = Math.max(1, Math.ceil(L.length * share));
      L = Array.from({ length: n }, (_, i) => L[Math.floor((i * L.length) / n)]);
    }
    const old = new Map();
    for (const m of s.men) (old.get(m.kind) || old.set(m.kind, []).get(m.kind)).push(m);
    const w = this.c.land,
      who = this.crowd.look(a.owner, w);
    s.men = [];
    L.forEach((kind, j) => {
      let m = old.get(kind)?.shift();
      if (!m) {
        const i = this.crowd.take(kind, s.x, w.height({ x: s.x, y: s.y }), s.y, s.yaw);
        if (i < 0) return;
        m = { i, kind, x: 0, y: 0, new: 1 };
      }
      this.crowd.who[m.i] = who;
      this.crowd.team[m.i] = 0;
      s.men.push(m);
    });
    for (const r of old.values()) for (const m of r) this.crowd.drop(m.i);
    s.plan = '';
  }
  // the way an army came, so that its tail follows round the same bends
  trail(s, x, y) {
    const T = s.trail,
      d = T.length ? Math.hypot(T[0].x - x, T[0].y - y) : 9;
    if (d < 0.3) return;
    T.unshift({ x, y });
    if (T.length > 260) T.length = 260;
  }
  along(s, d, o) {
    const T = s.trail;
    let x = s.x,
      y = s.y,
      px = x,
      py = y;
    for (let i = 0; i < T.length; i++) {
      const q = T[i],
        l = Math.hypot(q.x - x, q.y - y);
      if (l >= d && l > 0) {
        o.x = x + ((q.x - x) * d) / l;
        o.y = y + ((q.y - y) * d) / l;
        o.a = l > 0.05 ? Math.atan2(x - q.x, y - q.y) : s.yaw;
        return o;
      }
      d -= l;
      px = x;
      py = y;
      x = q.x;
      y = q.y;
    }
    const l = Math.hypot(px - x, py - y) || 1;
    if (this.nav) {
      const k = x * 911 + y + px * 37 + py * 5 + (s.nav_ = this.c.land.plan_rev) * 1e5;
      if (!T.length) s.end = 0;
      else if (s.endK !== k) {
        s.endK = k;
        let u = 0;
        for (; u < 60 && !this.bar(x - ((px - x) / l) * (u + 0.7), y - ((py - y) / l) * (u + 0.7), s.own);) u += 0.4;
        s.end = Math.max(0, u - 0.2);
      }
      d = Math.min(d, s.end);
    }
    o.x = x - ((px - x) / l) * d;
    o.y = y - ((py - y) / l) * d;
    o.a = Math.atan2(px - x, py - y);
    return o;
  }
  // ---- walls: nobody is drawn walking through one, or standing on its other side
  // does a wall, a tower or a gate that does not open for these people stand on this spot?
  bar(x, y, who) {
    const n = this.nav;
    if (!n) return false;
    const i = Math.floor(x + n.HALF),
      j = Math.floor(y + n.HALF);
    if (i < 0 || j < 0 || i >= n.N || j >= n.N) return false;
    const id = n._block[j * n.N + i];
    if (!id) return false;
    const w = this.c.land,
      q = w.pieces.get(id);
    return !!q && (q.kind === 'wall' || q.kind === 'tower' || (q.kind === 'gate' && w.places.get(q.place)?.owner !== who));
  }
  see(x, y, X, Y, who) {
    if (!this.nav) return true;
    const m = Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y)) / 0.3);
    for (let k = 1; k <= m; k++) if (this.bar(x + ((X - x) * k) / m, y + ((Y - y) * k) / m, who)) return false;
    return true;
  }
  // the ground on their own side of all walls nearby: ok(x,y). null when no wall is near
  side(x, y, R) {
    const n = this.nav;
    if (!n) return null;
    const N = n.N,
      x0 = Math.max(0, Math.floor(x + n.HALF) - R),
      y0 = Math.max(0, Math.floor(y + n.HALF) - R),
      W = Math.min(N, x0 + 2 * R + 1) - x0,
      L = Math.min(N, y0 + 2 * R + 1) - y0,
      P = this.c.land.pieces,
      m = new Uint8Array(W * L);
    let any = 0;
    for (let j = 0; j < L; j++)
      for (let i = 0; i < W; i++) {
        const id = n._block[(y0 + j) * N + x0 + i];
        if (!id) continue;
        const k = P.get(id)?.kind;
        if (k === 'wall' || k === 'tower' || k === 'gate') {
          m[j * W + i] = 2;
          any = 1;
        }
      }
    if (!any) return null;
    const s = (Math.floor(y + n.HALF) - y0) * W + Math.floor(x + n.HALF) - x0,
      q = [s];
    if (!(s >= 0 && s < m.length)) return null;
    m[s] = 1;
    for (let k = 0; k < q.length; k++) {
      const t = q[k],
        a = t % W;
      if (a > 0 && !m[t - 1]) {
        m[t - 1] = 1;
        q.push(t - 1);
      }
      if (a < W - 1 && !m[t + 1]) {
        m[t + 1] = 1;
        q.push(t + 1);
      }
      if (t >= W && !m[t - W]) {
        m[t - W] = 1;
        q.push(t - W);
      }
      if (t + W < m.length && !m[t + W]) {
        m[t + W] = 1;
        q.push(t + W);
      }
    }
    return (u, v) => {
      const i = Math.floor(u + n.HALF) - x0,
        j = Math.floor(v + n.HALF) - y0;
      return i >= 0 && j >= 0 && i < W && j < L && m[j * W + i] === 1;
    };
  }
  dry(x, y) {
    const w = this.c.land,
      g = w.ground_at({ x, y });
    return !WET.has(g) && !this.built(x, y) && !this.tree(x, y, 0.45);
  }
  // is there room for something of radius r: no water, no house, wall or rubble, no tree
  open(x, y, r, bog = true) {
    const w = this.c.land,
      H = w.HALF - 1;
    if (Math.abs(x) + r > H || Math.abs(y) + r > H) return false;
    const ok = (x, y) => {
      const g = w.ground_at({ x, y });
      return !WET.has(g) && (bog || g !== 4) && !this.built(x, y);
    };
    if (!ok(x, y) || this.tree(x, y, r + 0.35)) return false;
    for (let k = 0; k < 8; k++) if (!ok(x + Math.sin((k * PI) / 4) * r, y + Math.cos((k * PI) / 4) * r)) return false;
    return true;
  }
  // the first tree nearer than r, or null
  tree(x, y, r) {
    if (!(Math.abs(x) < 1e4 && Math.abs(y) < 1e4)) return null;
    const w = this.c.land;
    if (w.trees_near) {
      /* the land knows what grows where, no list of our own */ for (const t of w.trees_near({ x, y }, r))
        if (t.s >= 0.15 && (t.x - x) ** 2 + (t.y - y) ** 2 < r * r) return t;
      return null;
    }
    if (this.tRev !== w.tree_rev || this.tOf !== w.trees) {
      this.tRev = w.tree_rev;
      this.tOf = w.trees;
      const M = (this.tMap = new Map());
      for (const t of w.trees) {
        if (t.s < 0.15) continue;
        const k = Math.floor(t.x / 4) * 1000 + Math.floor(t.y / 4);
        const l = M.get(k);
        if (l) l.push(t);
        else M.set(k, [t]);
      }
    }
    for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++)
      for (let j = Math.floor((y - r) / 4); j <= Math.floor((y + r) / 4); j++)
        for (const t of this.tMap.get(i * 1000 + j) || []) if ((t.x - x) ** 2 + (t.y - y) ** 2 < r * r) return t;
    return null;
  }
  built(x, y) {
    const w = this.c.land;
    if (this.bRev !== w.rev) {
      this.bRev = w.rev;
      this.bSet = new Set();
      for (const q of w.pieces.values())
        if (q.kind !== 'trap' && (!q.dead || q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate'))
          for (const t of q.tiles()) this.bSet.add(t);
    }
    return this.bSet.has(w.tile({ x, y }));
  }

  // where every man of an army belongs just now. plan() is only run when the camp or the block is laid out anew
  mode(a) {
    if (a.fight) return 'fight';
    if (a.order?.do === 'ambush' && !a.path?.length) return 'lie';
    const T = a.order?.place !== undefined && this.c.places?.get?.(a.order.place);
    if (a.order?.do === 'surround' && T && far(T.p, a.p) < (T.r || 12) + 26 && !(a.path?.length > 1 && far(a.path.at(-1), a.p) > 4)) return 'ring';
    if (a.camp) return 'camp';
    if (a.order?.do === 'raid' && !a.path?.length) return 'raid';
    return a.path?.length ? 'march' : 'block';
  }
  lay(s, a, mode) {
    const key = mode + Math.round(s.x) + ',' + Math.round(s.y) + s.men.length + (mode === 'ring' ? a.order.place : ''),
      rev = this.c.land.rev + '/' + this.c.land.tree_rev;
    if (s.plan === key && (s.rev === rev || this.laid === this.t)) return;
    s.plan = key;
    s.rev = rev;
    this.laid = this.t; // new houses or trees: one army looks again in each picture
    s.tents = [];
    s.fires = [];
    s.racks = [];
    s.lines = [];
    const here = this.side(s.x, s.y, mode === 'ring' ? 60 : 36) || (() => true);
    s.here = here;
    const n = s.men.length,
      c = Math.cos(s.yaw),
      q = Math.sin(s.yaw),
      at = (u, v) => ({ x: s.x + c * u + q * v, y: s.y - q * u + c * v }),
      put = (m, p, face, sit, ride) => {
        m.x = p.x;
        m.y = p.y;
        m.f = face;
        m.sit = sit;
        m.dis = !ride;
      };
    // the free place nearest to p for something of radius r, away from all that has been set down already; null when there is none within `reach`
    const full = [],
      room = (p, r, reach, keep = true) => {
        for (const bog of [false, true])
          for (let k = 0, m = Math.ceil((reach / 0.45) ** 2); k < m; k++) {
            const d = 0.45 * Math.sqrt(k),
              e = { x: p.x + Math.sin(k * 2.39996) * d, y: p.y + Math.cos(k * 2.39996) * d };
            if (this.open(e.x, e.y, r, bog) && here(e.x, e.y) && !full.some((o) => (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < (o.r + r) ** 2)) {
              if (keep) full.push({ x: e.x, y: e.y, r });
              return e;
            }
          }
        return null;
      };
    // a man steps aside from walls, trees and his neighbours
    const men = [],
      step = (p, r = 0.24) => {
        for (let k = 0; k < 160; k++) {
          const d = 0.26 * Math.sqrt(k),
            e = { x: p.x + Math.sin(k * 2.39996) * d, y: p.y + Math.cos(k * 2.39996) * d };
          if (
            this.dry(e.x, e.y) &&
            here(e.x, e.y) &&
            !this.built(e.x + 0.3, e.y) &&
            !this.built(e.x - 0.3, e.y) &&
            !this.built(e.x, e.y + 0.3) &&
            !this.built(e.x, e.y - 0.3) &&
            !full.some((o) => o.r > 0.8 && !o.fire && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < (o.r + 0.15) ** 2) &&
            !men.some((o) => (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < (r + o.r) ** 2)
          ) {
            men.push({ ...e, r });
            return e;
          }
        }
        return here(p.x, p.y) ? p : { x: s.x + 0.2 * (hash(men.length) - 0.5), y: s.y + 0.2 * (hash(men.length, 2) - 0.5) };
      };
    if (mode === 'lie') return this.war.lie(s, a);
    if (mode === 'block') {
      const w = Math.max(4, Math.ceil(Math.sqrt(n * 2.2)));
      s.men.forEach((m, i) => {
        const r = (i / w) | 0,
          k = i % w;
        put(
          m,
          step(
            at((k - (Math.min(w, n - r * w) - 1) / 2) * 0.78 + 0.1 * (hash(i) - 0.5), -r * 0.95 + 0.1 * (hash(i, 2) - 0.5)),
            MOUNTED(m.kind) ? 0.36 : 0.24,
          ),
          s.yaw,
          0,
          1,
        );
      });
      const E = [];
      s.engAt = (k) =>
        (E[k] ??= {
          ...((p) => room(p, 1.5, 9) || (here(p.x, p.y) ? p : { x: s.x, y: s.y }))(at(-w * 0.39 - 1.8 - (k >> 1) * 2.8, -(k & 1) * 4)),
          a: s.yaw,
        });
      return;
    }
    // fires with men around them, tents behind the men, weapons standing by
    const ring = mode === 'ring',
      T = ring ? this.c.places.get(a.order.place) : null,
      nf = ring ? clamp(Math.ceil(n / 7), 5, 9) : Math.max(1, Math.ceil(n / 8)),
      R = ring ? (T.r || 12) + 9 : 0,
      F = [];
    for (let i = 0; i < nf; i++) {
      let p,
        face = s.yaw;
      if (ring) {
        const g = (i / nf) * 2 * PI + 0.35;
        for (let q = 0; q < 9 && !p; q++) {
          const f = R + q * 1.5;
          if (this.open(T.p.x + Math.sin(g) * f, T.p.y + Math.cos(g) * f, 1.5) && here(T.p.x + Math.sin(g) * f, T.p.y + Math.cos(g) * f))
            p = { x: T.p.x + Math.sin(g) * f, y: T.p.y + Math.cos(g) * f };
        }
        if (p) face = Math.atan2(T.p.x - p.x, T.p.y - p.y);
      } else {
        const k = i === 0 ? 0 : Math.ceil(Math.sqrt(i) * 1.0),
          g = i * 2.39996;
        p = room(
          i === 0 ? { x: s.x, y: s.y } : { x: s.x + Math.sin(g) * Math.sqrt(i) * 5.2, y: s.y + Math.cos(g) * Math.sqrt(i) * 5.2 },
          1.6,
          i ? 7 : 12,
          false,
        );
      }
      if (p && Math.max(Math.abs(p.x), Math.abs(p.y)) < this.c.land.HALF - 2) {
        F.push({ ...p, face });
        full.push({ x: p.x, y: p.y, r: 1.6, fire: 1 });
      }
    }
    if (!F.length) F.push({ x: s.x, y: s.y, face: s.yaw });
    F.forEach((f, i) => {
      s.fires.push(f);
      const out = ring ? f.face + PI : hash(i, s.id) * 6.28,
        lead = i === 0;
      const k = lead ? 1 : 2;
      for (let j = 0; j < k; j++) {
        const g = out + (k > 1 ? (j - 0.5) * 1.25 : 0),
          d = lead ? 3.4 : 2.95,
          p = room({ x: f.x + Math.sin(g) * d, y: f.y + Math.cos(g) * d }, lead ? 1.45 : 1.2, 3.2);
        if (p) s.tents.push({ ...p, a: Math.atan2(f.x - p.x, f.y - p.y), lead, k: hash(i * 3 + j, s.id) });
      }
      const g = out + 2.1,
        p = room({ x: f.x + Math.sin(g) * 2.4, y: f.y + Math.cos(g) * 2.4 }, 0.6, 2);
      if (p) s.racks.push({ ...p, a: g });
    });
    const E = [];
    s.engAt = (k) => {
      if (E[k]) return E[k];
      const f = F[k % F.length],
        g = (ring ? f.face + PI * 0.72 : 1.3 + k * 1.7) + ((k / F.length) | 0) * 0.8,
        d = ring ? 4.6 : 5.6;
      return (E[k] = {
        ...((p) => room(p, 1.6, 9) || (here(p.x, p.y) ? p : { x: s.x, y: s.y }))({ x: f.x + Math.sin(g) * d, y: f.y + Math.cos(g) * d }),
        a: ring ? f.face : g,
      });
    };
    for (let k = 0, m = Math.min(12, sum(a.engines)); k < m; k++) s.engAt(k);
    const horses = [];
    s.men.forEach((m, i) => {
      const f = F[i % F.length],
        j = (i / F.length) | 0,
        watch = ring && hash(i, 5) < 0.45,
        g = (j * 0.618 + hash(i, 3) * 0.09) * 2 * PI,
        d = 1.0 + 0.42 * ((j / 6) | 0) + 0.12 * hash(i, 4);
      if (m.kind === 'knight' || m.kind === 'rider') horses.push(m);
      if (watch) {
        const u = (j - (n / F.length - 1) / 2) * 0.9;
        put(m, { x: f.x + Math.sin(f.face) * 2.6 + Math.cos(f.face) * u, y: f.y + Math.cos(f.face) * 2.6 - Math.sin(f.face) * u }, f.face, 0, 0);
      } else put(m, { x: f.x + Math.sin(g) * d, y: f.y + Math.cos(g) * d }, g + PI, hash(i, 9) < 0.62 ? 1 : 2, 0);
      const q = step(m, 0.2);
      m.x = q.x;
      m.y = q.y;
      if (!watch) m.f = Math.atan2(f.x - m.x, f.y - m.y);
    });
    if (horses.length) {
      const f = F[F.length - 1],
        g = (ring ? f.face + PI : hash(7, s.id) * 6.28) + 0.2,
        o = { x: f.x + Math.sin(g) * 5.4, y: f.y + Math.cos(g) * 5.4 };
      horses.slice(0, 16).forEach((_, i) => {
        const p = { x: o.x + Math.cos(g) * (i - horses.length / 2) * 0.85, y: o.y - Math.sin(g) * (i - horses.length / 2) * 0.85 };
        const e = room(p, 0.5, 5);
        if (e) {
          full.at(-1).r = 0.38;
          s.lines.push({ ...e, a: g + PI });
        }
      });
    }
  }

  draw(c, mix, dt, o = {}) {
    if (c !== this.c) this.start(c);
    // as with the people of the city: from usual height the armies are moved in every second picture, and the chip shows them half way in between
    {
      const q = eyeAt(),
        g = U.uFocus.value,
        high = Math.hypot(q.x - g.x, q.y - g.y, q.z - g.z) > 26,
        calm = high && Math.abs(g.x - this.fx) + Math.abs(g.z - this.fz) < 3 && (o.hide?.size || 0) === this.hidN && o.army === this.pick;
      this.even = !this.even;
      if (!this.even && calm) {
        this.owe += dt;
        if (this.shone) for (const l of this.shone) lamps.moving.push(l);
        this.men.glide(1);
        return;
      }
      dt += this.owe || 0;
      this.owe = 0;
      this.half = this.even && calm && dt > 0;
      this.fx = g.x;
      this.fz = g.z;
      this.hidN = o.hide?.size || 0;
      this.pick = o.army;
    }
    const L0 = lamps.moving.length;
    this.t += dt;
    dt = Math.min(dt, 0.4);
    const w = c.land;
    this.nav = w.ways && w.places ? w.ways() : null;
    const t = this.t,
      e = eyeAt(),
      K = this.crowd,
      S = this.s,
      P = this.puffs,
      night = U.uNight.value,
      wet = U.uWet.value,
      winter = (typeof c.season === 'number' ? c.season : ['spring', 'summer', 'autumn', 'winter'].indexOf(c.season)) === 3;
    this.where.length = this.fleets.length = this.traders.length = 0;
    K.t = c.t;
    this.fake.t += dt;
    this.fake.engines.length = 0;
    K.groups.length = 0;
    const seen = new Set(),
      O = { x: 0, y: 0, a: 0 },
      h = (x, y) => w.height({ x, y });
    const foc = U.uFocus.value,
      FL = Math.hypot(foc.x - e.x, foc.y - e.y, foc.z - e.z) || 1,
      inView = (x, y, r) => {
        const X = x - e.x,
          Y = h(x, y) - e.y,
          Z = y - e.z;
        return (X * (foc.x - e.x) + Y * (foc.y - e.y) + Z * (foc.z - e.z)) / FL > 0.62 * Math.hypot(X, Y, Z) - r;
      };
    for (const a of list(c.armies)) {
      let s = this.arms.get(a.id);
      seen.add(a.id);
      const fresh = !s;
      if (!s) {
        const q = a.path?.[0] && far(a.path[0], a.p) > 0.5 ? a.path[0] : a.path?.at(-1);
        s = {
          id: a.id,
          x: a.p.x,
          y: a.p.y,
          tx: a.p.x,
          ty: a.p.y,
          yaw: q && far(q, a.p) > 0.1 ? Math.atan2(q.x - a.p.x, q.y - a.p.y) : 0,
          trail: [],
          men: [],
          key: '',
          plan: '',
          v: 0,
          tents: [],
          fires: [],
          racks: [],
          lines: [],
          eng: [],
          up: 0,
        };
        this.arms.set(a.id, s);
        s.own = a.owner;
        const road = w.roads?.length ? this.behind(w, a, s) : null;
        if (road) {
          let u = s;
          for (const p of road) {
            if (!this.see(u.x, u.y, p.x, p.y, a.owner)) break;
            s.trail.push(p);
            u = p;
          }
        }
      } // only as far back as they can have walked
      s.own = a.owner;
      let hop = far(a.p, s);
      hop = !fresh && (hop > 12 || (hop > 1 && !this.see(s.x, s.y, a.p.x, a.p.y, a.owner)));
      if (hop) {
        s.trail.length = 0;
        s.x = a.p.x;
        s.y = a.p.y;
        for (const m of s.men) m.new = 1;
      } // set down somewhere else
      const X0 = s.x,
        Y0 = s.y,
        k = fresh || far(a.p, s) > 12 ? 1 : 1 - Math.exp(-dt * 7);
      s.x += (a.p.x - s.x) * k;
      s.y += (a.p.y - s.y) * k;
      if (this.bar(s.x, s.y, a.owner)) {
        s.x = a.p.x;
        s.y = a.p.y;
      }
      const mv = Math.hypot(s.x - X0, s.y - Y0);
      if (dt > 0) s.v += (Math.min(mv / dt, 6) - s.v) * Math.min(1, dt * 4);
      if (mv > 0.004) {
        s.yaw += turn(s.yaw, Math.atan2(s.x - X0, s.y - Y0)) * Math.min(1, dt * 5);
        this.trail(s, s.x, s.y);
      }
      const d = Math.hypot(s.x - e.x, h(s.x, s.y) - e.y, s.y - e.z),
        hid = o.hide?.has(a.id) || unseen(a);
      if (hid) {
        if (s.men.length) {
          this.lose(s);
          s.key = '';
        }
        continue;
      }
      if (a.sea) {
        this.fleets.push([a, s, d]); // sea_view.js
        continue;
      }
      const n = sum(a.units) + (a.hero ? 1 : 0),
        share = d > 190 ? 0 : d > 125 ? 0.34 : d > 85 ? 0.67 : 1;
      const mode = this.mode(a);
      this.muster(s, a, share || 0.001);
      if (mode !== 'march') this.lay(s, a, mode === 'fight' || mode === 'raid' ? 'block' : mode);
      else s.plan = '';
      const look = ownerLook(a.owner, w),
        near = d < 130 && inView(s.x, s.y, 26),
        camping = mode === 'camp' || mode === 'ring' || mode === 'lie';
      s.up = clamp(s.up + (camping ? dt * 0.35 : -dt * 0.6), 0, 1);
      if (fresh && camping) s.up = 1;
      // men
      let row = 0,
        back = 1.0,
        col = 0;
      for (let i = 0; i < s.men.length; i++) {
        const m = s.men[i],
          j = m.i,
          horse = MOUNTED(m.kind),
          ride = horse && !camping;
        let tx,
          ty,
          f,
          act = 0;
        K.ride[j] = ride ? 1 : 0;
        K.group[j] = a.id;
        K.pose[j] = 0;
        K.lamp[j] = 0;
        if (mode === 'march') {
          const ab = horse ? 2 : 3;
          if (m.kind.startsWith('hero')) {
            this.along(s, 0.2, O);
            tx = O.x;
            ty = O.y;
            f = O.a;
            back = 1.9;
          } else {
            this.along(s, back, O);
            const u = (col - (ab - 1) / 2) * (horse ? 0.95 : 0.62) + 0.1 * (hash(i, 1) - 0.5),
              v = 0.16 * (hash(i, 2) - 0.5);
            tx = O.x + Math.cos(O.a) * u + Math.sin(O.a) * v;
            ty = O.y - Math.sin(O.a) * u + Math.cos(O.a) * v;
            f = O.a;
            if (++col >= ab || (s.men[i + 1] && MOUNTED(s.men[i + 1].kind) !== MOUNTED(m.kind))) {
              col = 0;
              back += horse ? 1.55 : 0.85;
            }
          }
          if (share < 1 && s.total > 3) back += ((horse ? 1.55 : 0.85) / 3) * (1 / (share || 0.001) - 1);
        } else {
          tx = m.x;
          ty = m.y;
          f = m.f;
        }
        if (mode === 'march') {
          if (!this.see(O.x, O.y, tx, ty, a.owner)) {
            tx = O.x;
            ty = O.y;
          }
          const T = this.tree(tx, ty, 0.6);
          if (T) {
            const D = Math.hypot(tx - T.x, ty - T.y) || 0.01;
            tx = T.x + ((tx - T.x) / D) * 0.6;
            ty = T.y + ((ty - T.y) / D) * 0.6;
            if (this.bar(tx, ty, a.owner)) {
              tx = O.x;
              ty = O.y;
            }
          }
        }
        let x = K.px[j],
          y = K.py[j];
        if (m.new || fresh || Math.hypot(tx - x, ty - y) > 30) {
          x = tx;
          y = ty;
          m.new = 0;
          K.face[j] = f;
        }
        const dx = tx - x,
          dy = ty - y,
          l = Math.hypot(dx, dy),
          base = mode === 'march' ? Math.max(s.v * 1.04, 0.8) : 1.4,
          vm = l > 3 ? base * 1.75 : l > 0.5 ? base * 1.15 : base;
        let st = mode === 'march' ? Math.min(l, Math.max(vm * dt, l * Math.min(1, dt * 3))) : Math.min(l, vm * dt),
          vx = 0,
          vy = 0;
        if (l > 0.02 && dt > 0) {
          const x0 = x,
            y0 = y;
          x += (dx / l) * st;
          y += (dy / l) * st;
          if (this.bar(x, y, a.owner) && !this.bar(x0, y0, a.owner)) {
            if (Math.abs(dx) > 0.02 && !this.bar(x, y0, a.owner)) y = y0;
            else if (Math.abs(dy) > 0.02 && !this.bar(x0, y, a.owner)) x = x0;
            else {
              x = x0;
              y = y0;
            }
            if ((m.no = (m.no || 0) + dt) > 2) {
              m.no = 0;
              m.new = 1;
            }
          } else if (m.no) m.no = Math.max(0, m.no - dt * 0.5);
          const v = Math.min(4.5, st / dt);
          if (v > 0.12) {
            vx = (dx / l) * v;
            vy = (dy / l) * v;
            K.face[j] = mode === 'march' && l < 1.2 ? f : Math.atan2(dx, dy);
            act = v > 2.2 && !ride ? A.RUN : A.WALK;
          }
        }
        if (mode === 'march' && s.v > 0.2 && act === 0) {
          act = A.WALK;
          vx = Math.sin(f) * s.v;
          vy = Math.cos(f) * s.v;
          K.face[j] = f;
        }
        if (dt === 0 && mode === 'march') act = 0;
        if (act === 0 && l < 0.1) {
          K.face[j] = f;
          if (mode === 'fight' || mode === 'raid') act = hash(i, 8) < 0.5 ? A.STRIKE : 0;
          else if (camping && m.sit) {
            K.pose[j] = m.sit === 1 ? 8 : night > 0.4 || winter ? 5 : 4;
          }
        }
        K.act[j] = act;
        K.set(j, x, h(x, y), y, vx, vy);
      }
      if (mode === 'raid') this.raid(a, s, c);
      else s.burnt = null;
      // the banner: it grows with distance, so from high up it marks the army on the map
      if (s.men.length && mode !== 'lie')
        K.groups.push({ id: a.id, rank: army_rank(a), man: s.men[0].i, big: clamp(0.8 + n / 260, 0.8, 1.5) * (o.army === a.id ? 1.15 : 1) });
      this.where.push({ army: a.id, x: s.x, y: h(s.x, s.y) + 1, z: s.y, r: clamp(1.6 + Math.sqrt(n) * 0.25, 1.6, 5) });
      // engines: pulled by oxen on the march, standing in camp
      let ei = 0;
      s.oxen = 0;
      if (d < 170)
        for (const kind of ENG)
          for (let q = 0; q < (a.engines?.[kind] || 0) && ei < 12; q++, ei++) {
            let E = s.eng[ei];
            const heavy = HEAVY.has(kind);
            if (mode === 'march') {
              back += heavy ? 3.6 : 0.8;
              this.along(s, back, O);
              if (heavy) back += 2.4;
            } else Object.assign(O, s.engAt(ei));
            if (!E) E = s.eng[ei] = { x: O.x, y: O.y, a: O.a };
            const l = Math.hypot(O.x - E.x, O.y - E.y),
              m2 = l > 14 ? 1 : mode === 'march' ? 1 - Math.exp(-dt * 3) : Math.min(1, (1.2 * dt) / Math.max(l, 0.01));
            E.x += (O.x - E.x) * m2;
            E.y += (O.y - E.y) * m2;
            if (this.bar(E.x, E.y, a.owner)) {
              E.x = O.x;
              E.y = O.y;
            }
            E.a += turn(E.a, l > 1 && mode !== 'march' ? Math.atan2(O.x - E.x, O.y - E.y) : O.a) * Math.min(1, dt * 2.5);
            if (kind.includes('ladder') && camping) continue;
            this.fake.engines.push({
              id: a.id * 20 + ei,
              kind,
              p: { x: E.x, y: E.y },
              y: 0,
              angle: E.a,
              hp: 100,
              hp_max: 100,
              state: mode === 'march' ? 'move' : 'wait',
              target: 0,
              crew: 4,
              t0: 0,
              top: null,
              look,
            });
            if (heavy && d < 110 && (mode === 'march' || l > 0.6))
              for (const u of [-0.36, 0.36]) {
                const ox = E.x + Math.sin(E.a) * 2.75 + Math.cos(E.a) * u,
                  oy = E.y + Math.cos(E.a) * 2.75 - Math.sin(E.a) * u;
                E.ph = (E.ph || 0) + dt * Math.max(s.v, 0.0) * 2.4;
                this.herd.put(
                  'ox',
                  ox,
                  h(ox, oy),
                  oy,
                  E.a,
                  1.0,
                  hash(a.id, ei + u),
                  E.ph + u * 4,
                  ss(0.05, 0.5, s.v),
                  { wear: 2 },
                  (ox - e.x) ** 2 + (oy - e.z) ** 2 + e.y ** 2,
                );
              }
          }
      s.eng.length = ei;
      s.len = back;
      // camp
      if (s.up > 0 && near) {
        const gr = ss(0, 1, s.up);
        const age = camp_style(era_for(c, a.owner));
        if (!camping && !s.tents.length) s.up = 0;
        for (const q of s.tents) {
          const y = h(q.x, q.y) - 0.03,
            col = q.k < 0.4 ? cloth(look.c1, 0.62) : q.k < 0.62 ? cloth(look.c2, 0.34) : cloth(null, 0, 0.9 + 0.3 * q.k);
          if (age) {
            this.late.put(age, q.lead, q.x, y, q.y, q.a, q.lead ? [1.1, 1.1 * gr, 1.1] : gr, q.k, look.c1);
            if (age > 1) door_light(P, night * gr, q.x, y, q.y, q.a, q.lead ? 1.1 : 1);
          } else if (q.lead) {
            S.pav.at(q.x, y, q.y, 0, q.a, 0, [1.15, 1.15 * gr, 1.15], 0, q.k, 0, ...cloth(look.c1, 0.75));
            S.pavT.at(q.x, y, q.y, 0, q.a, 0, [1.15, 1.15 * gr, 1.15], 0, q.k, 0, ...cloth(look.c2, 0.45));
          } else {
            S.tent.at(q.x, y, q.y, 0, q.a, 0, [1, gr, 1], 0, q.k, 0, ...col);
            S.trim.at(q.x, y, q.y, 0, q.a, 0, [1, gr, 1], 0, q.k, 0);
          }
        }
        if (!age) for (const q of s.racks) S.rack.at(q.x, h(q.x, q.y), q.y, 0, q.a, 0, gr, 0, 0.5, 0);
        s.fires.forEach((q, i) => {
          const y = h(q.x, q.y);
          if (age > 1) {
            this.late.lamp(q.x, y, q.y); // no wood fire: a lamp
            if (night > 0.1) {
              P.put(q.x, y + 0.82, q.y, 2.2, 0, 0, 0, 0, 0.62, 0.92, 1, 0.55 * night);
              if (d < 80) lamps.moving.push({ x: q.x, y: y + 1, z: q.y, k: 0.9 * night });
            }
            return;
          }
          S.fire.at(q.x, y, q.y, 0, i, 0, 1, 0.3, 0.5, 0.4);
          this.fire(q.x, y, q.y, 0.34, i + a.id, d);
        });
        s.lines.forEach((q, i) => {
          const D2 = (q.x - e.x) ** 2 + (q.y - e.z) ** 2 + e.y ** 2;
          this.herd.put(
            'horse',
            q.x,
            h(q.x, q.y),
            q.y,
            q.a,
            1.08,
            hash(i, a.id),
            0,
            0,
            { c1: look.c1, c2: look.c2, sign: look.sign, wear: 1, head: 0.5 + 0.5 * Math.sin(t * 0.2 + i * 2) },
            D2,
          );
        });
      }
      // dust behind the feet
      if (mode === 'march' && wet < 0.4 && !winter && near && s.v > 0.4 && dt > 0) {
        s.dk = (s.dk || 0) + dt * clamp(n * 0.1, 1.2, 9) * s.v * 0.6;
        while (s.dk > 1) {
          s.dk--;
          const q = Math.random();
          this.along(s, 0.5 + q * Math.max(2, back), O);
          this.puff(
            O.x + (Math.random() - 0.5) * 1.6,
            O.y + (Math.random() - 0.5) * 1.6,
            0.3 + 0.25 * Math.random(),
            0.95 + 0.7 * Math.random(),
            2.8,
            0.46,
          );
        }
      }
      if (mode === 'fight' && near && dt > 0 && Math.random() < dt * 5) {
        const r = () => (Math.random() - 0.5) * 6;
        this.puff(s.x + r(), s.y + r(), 0.4, 1.3, 2, 0.35);
      }
    }
    for (const [id, s] of this.arms)
      if (!seen.has(id)) {
        this.lose(s);
        this.arms.delete(id);
      }
    this.carts(c, dt, e, h, inView);
    this.war.draw(c, dt, e, h, inView);
    this.fields(dt, h, e);
    this.men.draw(K, 1, dt);
    this.men.glide(this.half ? 0.5 : 1);
    this.siege.draw(this.fake, 1, dt);
    {
      let j = 0;
      for (const p of this.dust) {
        p.a += dt / p.life;
        if (p.a >= 1) continue;
        this.dust[j++] = p;
        p.x += 0.25 * dt;
        p.y += p.up * dt;
        const q = p.a;
        P.put(p.x, p.y, p.z, p.s0 + (p.s1 - p.s0) * Math.sqrt(q), 2, p.sd, q, p.sd * 6, ...p.c, p.o * (1 - q) * Math.min(1, q * 7));
      }
      this.dust.length = j;
    }
    for (const k in S) S[k].end();
    this.late.end();
    P.end();
    if (!o.keep) this.herd.end();
    this.shone = lamps.moving.slice(L0);
  }
  // the road an army must have come by: from its last bend back
  behind(w, a, s) {
    const L = [];
    const x = Math.sin(s.yaw),
      y = Math.cos(s.yaw);
    let best = null,
      bd = 3;
    for (const r of w.roads)
      for (let i = 0; i < r.pts.length; i++) {
        const d = far(r.pts[i], a.p);
        if (d < bd) {
          bd = d;
          best = [r.pts, i];
        }
      }
    if (!best) return null;
    const [P, i] = best,
      f = P[Math.min(P.length - 1, i + 1)],
      g = P[Math.max(0, i - 1)],
      ahead = (f.x - g.x) * x + (f.y - g.y) * y > 0,
      st = ahead ? -1 : 1;
    for (let k = i + st, n = 0; k >= 0 && k < P.length && n < 60; k += st, n++) L.push({ x: P[k].x, y: P[k].y });
    return L;
  }
  // men who burn a field: they spread over it and it goes up in flames
  raid(a, s, c) {
    if (s.burnt === a.order.place || s.v > 0.4) return;
    s.burnt = a.order.place;
    const w = c.land;
    let F = [...w.pieces.values()]
      .filter((q) => q.kind === 'house' && q.sub === 'farm' && !q.dead && far(q.p, s) < 34 && (!s.here || s.here(q.p.x, q.p.y)))
      .sort((x, y) => far(x.p, s) - far(y.p, s))
      .slice(0, 2);
    const L = F.length ? F.map((q) => ({ ...q.p, r: 3.2 })) : [{ x: s.x + Math.sin(s.yaw) * 4, y: s.y + Math.cos(s.yaw) * 4, r: 2.6 }];
    for (const f of L) this.burn(f, f.r, 45);
    s.men.forEach((m, i) => {
      if (hash(i, 6) < 0.25) return;
      const f = L[i % L.length],
        g = hash(i, 7) * 6.28,
        d = f.r + 0.8 + hash(i, 8) * 1.4,
        x = f.x + Math.sin(g) * d,
        y = f.y + Math.cos(g) * d;
      if ((this.dry(x, y) || F.length) && (!s.here || s.here(x, y))) {
        m.x = x;
        m.y = y;
        m.f = g + PI;
      }
    });
  }
  puff(x, y, s0, s1, life, o, c = [0.62, 0.52, 0.38], up = 0.22) {
    if (this.dust.length > 420) return;
    this.dust.push({ x, y: this.c.land.height({ x, y }) + 0.12, z: y, s0, s1, life, o, c, up, a: 0, sd: Math.random() });
  }
  fire(x, y, z, s, k, d) {
    const P = this.puffs,
      t = this.t,
      n = U.uNight.value;
    for (let i = 0; i < 3; i++)
      P.put(
        x + 0.09 * Math.sin(i * 2.1 + k),
        y + 0.1,
        z + 0.09 * Math.cos(i * 2.1 + k),
        s * (1 + 0.14 * Math.sin(t * 9 + i * 2 + k)),
        1,
        (k * 0.37 + i * 0.21) % 1,
        0,
        0,
        1,
        1,
        1,
        1,
      );
    P.put(x, y + 0.4, z, s * (3.2 + n * 3.2), 0, 0, 0, 0, 1.0, 0.38, 0.09, 0.22 + 0.34 * n);
    if (d < 90)
      for (let i = 0; i < 4; i++) {
        const q = frac(i / 4 + t * 0.11 + k * 0.3);
        P.put(
          x + q * 1.0 + 0.15 * Math.sin(t + i + k),
          y + 0.7 + q * 3.4,
          z - q * 0.4,
          0.22 + q * 1.1,
          2,
          (k * 0.31 + i * 0.27) % 1,
          q,
          i,
          0.3,
          0.28,
          0.27,
          0.38 * (1 - q) * Math.min(1, q * 6),
        );
      }
    if (n > 0.15 && d < 80) lamps.moving.push({ x, y: y + 0.7, z, k: 0.8 * n });
  }
  // ---- fields on fire
  fields(dt, h, e) {
    this.burning = this.burning.filter((b) => {
      const l = b.till - this.t;
      if (l < 0) return false;
      const d = Math.hypot(b.x - e.x, b.y - e.z);
      if (d > 170) return true;
      const age = this.t - b.from,
        R = b.r * ss(0, 8, age),
        k = ss(0, 10, l),
        n = Math.ceil(6 + b.r * 7);
      if (this.t > b.next) {
        b.next = this.t + 1.1;
        const q = Math.random() * 6.28,
          r = Math.sqrt(Math.random()) * R;
        this.marks.put(b.x + Math.sin(q) * r, h(b.x + Math.sin(q) * r, b.y + Math.cos(q) * r), b.y + Math.cos(q) * r, 1.3 + Math.random(), 0, 0.8);
      }
      for (let i = 0; i < n; i++) {
        const q = i * 2.39996,
          r = Math.sqrt((i + 0.5) / n) * R * 1.05,
          x = b.x + Math.sin(q) * r,
          y = b.y + Math.cos(q) * r,
          f = k * (0.7 + 0.5 * hash(i, b.x)) * (r > R * 0.55 ? 1 : 0.6);
        this.puffs.put(x, h(x, y) + 0.05, y, 0.5 * f, 1, hash(i, 3), 0, 0, 1, 1, 1, 1);
        if (i % 3 === 0) this.puffs.put(x, h(x, y) + 0.2, y, 1.5 * f, 0, 0, 0, 0, 1, 0.34, 0.07, 0.55);
      }
      this.puffs.put(b.x, h(b.x, b.y) + 0.7, b.y, b.r * 2.2 * k, 0, 0, 0, 0, 1, 0.36, 0.08, 0.4);
      if (dt > 0 && Math.random() < dt * 5) {
        const q = Math.random() * 6.28,
          r = Math.random() * R,
          x = b.x + Math.sin(q) * r,
          y = b.y + Math.cos(q) * r;
        this.dust.push({
          x,
          y: h(x, y) + 1,
          z: y,
          s0: 0.6,
          s1: 3.4,
          life: 5.5,
          o: 0.62 * k,
          c: [0.12, 0.105, 0.095],
          up: 1.15,
          a: 0,
          sd: Math.random(),
        });
      }
      lamps.moving.push({ x: b.x, y: h(b.x, b.y) + 1.2, z: b.y, k: 1.1 * k });
      return true;
    });
  }
  // ---- carts
  carts(c, dt, e, h, inView) {
    const S = this.s,
      K = this.crowd,
      seen = new Set();
    let k = 0;
    for (const g of list(c.carts)) {
      if (!g?.p) continue;
      if (g.sea) {
        this.traders.push(g); // sea_view.js
        continue;
      }
      const id = g.id ?? k++;
      seen.add(id);
      let s = this.wag.get(id);
      if (!s) {
        const q = g.path?.at?.(-1) || (g.to && c.places?.get?.(g.to)?.p);
        this.wag.set(
          id,
          (s = { x: g.p.x, y: g.p.y, a: q ? Math.atan2(q.x - g.p.x, q.y - g.p.y) : 0, v: 0, roll: 0, ph: 0, man: -1, hx: g.p.x, hy: g.p.y }),
        );
      }
      const X = s.x,
        Y = s.y,
        who = g.owner ?? 'you',
        f = far(g.p, s) > 10 || (far(g.p, s) > 1 && !this.see(s.x, s.y, g.p.x, g.p.y, who)) ? 1 : 1 - Math.exp(-dt * 7);
      s.x += (g.p.x - s.x) * f;
      s.y += (g.p.y - s.y) * f;
      if (this.bar(s.x, s.y, who)) {
        s.x = g.p.x;
        s.y = g.p.y;
      }
      const mv = Math.hypot(s.x - X, s.y - Y);
      if (dt > 0) s.v += (Math.min(mv / dt, 3) - s.v) * Math.min(1, dt * 4);
      if (mv > 0.003) {
        s.a += turn(s.a, Math.atan2(s.x - X, s.y - Y)) * Math.min(1, dt * 3);
        s.roll += mv / 0.36;
        s.ph += mv * 4.6;
      }
      const x = s.x,
        y = s.y,
        z = h(x, y),
        D2 = (x - e.x) ** 2 + (z - e.y) ** 2 + (y - e.z) ** 2;
      this.where.push({ cart: id, x, y: z + 0.6, z: y, r: 1.4 });
      if (D2 > 130 * 130 || !inView(x, y, 4)) {
        if (s.man >= 0) {
          K.drop(s.man);
          s.man = -1;
        }
        continue;
      }
      const sn = Math.sin(s.a),
        cs = Math.cos(s.a),
        pit = -Math.atan2(h(x + sn, y + cs) - h(x - sn, y - cs), 2);
      if (this.wagons.at(era_for(c, who), x + sn * 0.8, h(x + sn * 0.8, y + cs * 0.8), y + cs * 0.8, pit, s.a)) {
        if (s.man >= 0) K.drop(s.man);
        s.man = -1;
        continue;
      }
      S.cart.at(x, z, y, pit, s.a, 0, 1, 0, 0.5, 0);
      for (const u of [-1, 1])
        S.wheel.at(x + cs * u * 0.6, h(x + cs * u * 0.6, y - sn * u * 0.6) + 0.35, y - sn * u * 0.6, s.roll, s.a, 0, 1, 0, 0.5, 0);
      let best = 'food',
        m = 0;
      for (const q in g.goods || {})
        if (g.goods[q] > m && S[q]) {
          m = g.goods[q];
          best = q;
        }
      if (m > 0) S[best].at(x, z, y, pit, s.a, 0, 1, 0, 0.5, 0);
      const hx = x + sn * 1.75,
        hy = y + cs * 1.75;
      this.herd.put(
        hash(+id || 1, 3) < 0.5 ? 'ox' : 'horse',
        hx,
        h(hx, hy),
        hy,
        s.a,
        1.0,
        hash(+id || 1, 7),
        s.ph,
        ss(0.05, 0.6, s.v),
        { wear: 2 },
        D2,
      );
      if (s.man < 0) {
        s.man = K.take('man', x, z, y, s.a);
        if (s.man >= 0) {
          K.who[s.man] = K.look(g.owner ?? 'you', c.land);
          K.group[s.man] = 0;
        }
      }
      if (s.man >= 0) {
        const j = s.man;
        let mx = x + sn * 1.5 + cs * 0.75,
          my = y + cs * 1.5 - sn * 0.75;
        if (!this.see(x, y, mx, my, who)) {
          mx = x + sn * 1.5;
          my = y + cs * 1.5;
          if (!this.see(x, y, mx, my, who)) {
            mx = x;
            my = y;
          }
        }
        K.face[j] = s.a;
        K.act[j] = s.v > 0.15 ? A.WALK : 0;
        K.set(j, mx, h(mx, my), my, sn * s.v, cs * s.v);
      }
    }
    for (const [id, s] of this.wag)
      if (!seen.has(id)) {
        if (s.man >= 0) K.drop(s.man);
        this.wag.delete(id);
      }
  }
}
