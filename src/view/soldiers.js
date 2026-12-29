// Every man of both armies. Drawn in copies: one draw call for each kind and closeness. The joints are worked out here, the bending is done on the picture card.
// class Soldiers: new Soldiers(scene) · start(battle) · draw(battle, mix, dt) · choose(groupId or null): small markers over that group
import * as THREE from 'three';
import { U, lamps } from './gl.js';
import { part, M } from './models.js';
import { folk } from './folk_wear.js';
import { folkMat, fabric } from './folk_paint.js';
import { gait, stand, stride, planted, grip, act as doing, hurt, cheer, fall, rideArms, posed, DRAWN, FOLKS, FISTS, YOUNG } from './folk_move.js';
import { paintMat, Props, tint, worldOf, eyeAt, SIGNS, shaft, link, warm, rootOf, moveTo, NOWHERE, ownerLook, MINE } from './fx.js';
import { Herd, seat, beastShape } from './beasts.js';
import { WAR_KINDS, HORSE, GEAR, FAMILY } from './war_men.js';
import { Blows, cue, HEAVY } from './fight.js';
import { FarMen } from './far_men.js';
import { shaded } from './throng.js';
import { thinFolk, thinBeast } from './thin.js';
import { worn, second } from './folk_ages.js';
import { LOOKS, FIRST, SIZES, WIDTHS, SHIELDED, LONGARMS, as, later as aged } from './army_ages.js';
import { pinned } from '../sim/ranged.js';
const PI = Math.PI,
  H = PI / 2,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  sph = (r, a, b) => new THREE.SphereGeometry(r, a, b),
  box = (a, b, c) => new THREE.BoxGeometry(a, b, c),
  hash = (i) => {
    const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return s - Math.floor(s);
  };
export const KINDS = [
  'archer',
  'spear',
  'swords',
  'mason',
  'lord',
  'raider',
  'bowman',
  'footman',
  'armoured',
  'crew',
  'digger',
  'captain',
  'guard',
  'redlord',
  'knight',
  'hero_ysolt',
  'hero_bram',
  'hero_wren',
  ...WAR_KINDS,
];
export const FOLK = ['man', 'woman', 'child'],
  STYLES = ['fen', 'crag', 'vale', 'ember'];
const OURS = new Set(['archer', 'spear', 'swords', 'mason', 'lord', 'knight', 'hero_ysolt', 'hero_bram', 'hero_wren', ...WAR_KINDS]);
// what townspeople hold: 1 hoe, 2 hammer, 3 axe, 4 basket, 5 sack, 6 sheaf, 7 log, 8 bucket, 9 broom, 10 yoke with two buckets, 11 jar on the head, 12 mug, 13 washing over the arms
const A = { STAND: 0, WALK: 1, RUN: 2, STRIKE: 3, SHOOT: 4, CLIMB: 5, CARRY: 6, PUSH: 7, FILL: 8, FLEE: 9, DIE: 10, GONE: 11 };

// The shapes are made in folk_mesh.js (bodies, heads, hands) and folk_wear.js (clothes, armour, arms), painted by folk_paint.js and moved by folk_move.js
export const LIE = 64,
  WOODS = [0.1, 0.105, 0.045];
const GOLD = '#b98630|9',
  WOOD = '#6b4a2d|1';

const shape = {},
  N = 40,
  QS = 4,
  ATTR = ['iA', 'iB', 'iC', 'iD', 'iE', 'iF', 'iG', 'iT', 'iU', 'iV'];
// shapes are cut one at a time while the game already runs: the plain ones first, the fine ones after. until then a plainer one stands in
const wait = [];
let cutting = false;
const cut = () => {
  const f = wait[0];
  if (!f) {
    cutting = false;
    return;
  }
  if (f(3)) wait.shift();
  setTimeout(cut, wait.length > 40 ? 6 : 12);
}; // never more than a few ms at once
const order = (kind, q) => {
  const k = kind + q;
  if (shape[k]) return;
  if (!q) {
    shape[k] = folk(kind, 0);
    return;
  }
  if (shape[k] === null) return;
  shape[k] = null;
  let S = null;
  wait.push((ms) => {
    if (shape[k]) return true;
    if (!S) {
      S = folk(kind, q, true);
      if (ms < 1e3) return false;
    }
    const g = S.step(ms);
    if (g) shape[k] = g;
    return !!g;
  });
  if (!cutting) {
    cutting = true;
    setTimeout(cut, 30);
  }
};
// the same for far away: -1 and -2 have a third and an eighth of the corners of the plain one
export const shapeOf = (kind, q) => {
  const k = kind + q;
  if (q >= 0) {
    if (!shape[k]) order(kind, q);
    return shape[k];
  }
  if (shape[k] !== undefined) return shape[k];
  order(kind, 0);
  thinner(kind, thinFolk(shape[kind + 0], [0.34, 0.14]));
  return null;
};
// a horse: 0 to 2 as the herd has them, -1 and -2 cut like the men
export const steedOf = (q) => {
  if (q >= 0) return beastShape('horse', q);
  if (shape['horse' + q] === undefined) thinner('horse', thinBeast(beastShape('horse', 0), [0.4, 0.18]));
  return shape['horse' + q];
};
// a shape if it is there already: shadows are drawn with a plainer one than the man himself
export const cutAs = (kind, q) => shape[kind + q] || null;
// all four shapes of a kind at once: for a small picture that is drawn only once
export const cutNow = (kind) => {
  for (let q = 0; q < QS; q++) shape[kind + q] ??= folk(kind, q);
};
const thinner = (kind, it) => {
  shape[kind + -1] = shape[kind + -2] = null;
  later((ms) => {
    const t0 = performance.now();
    for (;;) {
      const v = it.next();
      if (v.done) {
        [shape[kind + -1], shape[kind + -2]] = v.value;
        return true;
      }
      if (performance.now() - t0 > ms) return false;
    }
  });
};
const later = (f) => {
  wait.push(f);
  if (!cutting) {
    cutting = true;
    setTimeout(cut, 30);
  }
};
export const allCut = () => {
  while (wait.length) wait.shift()(1e9);
  fabric().fine(1e9);
};
const ENEMY = [
  ['#8f2418', '#e0b45a'],
  ['#a8431b', '#241c1c'],
  ['#6e1d28', '#e8dcc0'],
  ['#7c2f16', '#e0a040'],
  ['#5a1a1c', '#d8c9a8'],
  ['#9a1f22', '#1d1718'],
  ['#84401f', '#e8dcc0'],
  ['#701410', '#d59a35'],
];
export const SCALE = {
  knight: 1.08,
  hero_ysolt: 1.24,
  hero_bram: 1.2,
  hero_wren: 1.14,
  man: 1.0,
  woman: 0.96,
  child: 0.64,
  archer: 1.02,
  spear: 1.05,
  swords: 1.1,
  mason: 0.98,
  lord: 1.16,
  raider: 1.07,
  bowman: 1.0,
  footman: 1.04,
  armoured: 1.13,
  crew: 1.01,
  digger: 1.02,
  captain: 1.16,
  guard: 1.18,
  redlord: 1.42,
  crossbow: 1.09,
  pike: 1.07,
  rider: 1.04,
  scout: 0.99,
  sapper: 1.02,
  ...SIZES,
};
export const WIDE = {
  hero_bram: 1.24,
  hero_ysolt: 1.03,
  hero_wren: 0.96,
  woman: 0.96,
  child: 1.12,
  raider: 1.1,
  armoured: 1.12,
  guard: 1.12,
  redlord: 1.16,
  swords: 1.08,
  lord: 1.08,
  captain: 1.06,
  crossbow: 1.14,
  scout: 0.96,
  sapper: 1.05,
  ...WIDTHS,
};
for (const k in FIRST) ((SCALE[k] = SCALE[FIRST[k].like]), (WIDE[k] = WIDE[FIRST[k].like] || 1));
const LONG = new Set(['spear', 'footman', 'guard', 'armoured', ...LONGARMS]),
  SHIELD = new Set(['knight', 'hero_ysolt', 'spear', 'swords', 'lord', 'raider', 'footman', 'captain', 'guard', 'rider', ...SHIELDED]),
  PERIOD = { hero_wren: 1.9, archer: 2.4, bowman: 2.7, redlord: 1.3 };
export class Soldiers {
  constructor(scene, o = {}) {
    if (!o.second) link.men = this;
    this.o = o;
    this.root = scene = rootOf(scene);
    this.off = NOWHERE;
    this.blows = o.second ? null : new Blows();
    this.cheer = -1;
    this.falls = [];
    this.pins = [];
    this.herd = o.herd === undefined ? new Herd(scene, { kinds: ['horse'], cap: o.cap || 160 }) : o.herd;
    this.scene = scene;
    this.mat = folkMat();
    this.sets = {};
    this.cap = o.cap || 64;
    this.nf = o.flags || 48;
    this.poles = new Props(
      scene,
      M([
        part(new THREE.CylinderGeometry(0.022, 0.028, 2.1, 6), '#5b3d25|1', [0, 1.05, 0]),
        part(new THREE.ConeGeometry(0.045, 0.17, 5), GOLD, [0, 2.18, 0]),
      ]),
      64,
    );
    this.sticks = new Props(
      scene,
      M([
        part(new THREE.CylinderGeometry(0.018, 0.014, 0.46, 5), WOOD, [0, 0.12, 0]),
        part(new THREE.CylinderGeometry(0.034, 0.022, 0.1, 6), '#2a211b|0', [0, 0.36, 0]),
      ]),
      160,
    );
    if (!o.second) this.darts = new Props(scene, shaft(), 260, 0);
    this.flags = [this.cloth(0), this.cloth(1)];
    this.chosen = null;
    this.b = null;
    for (let q = 0; q < QS; q++)
      for (const k of [
        ...(o.kinds || [...KINDS, ...STYLES.map((s) => 'kit_' + s), ...(o.second ? [] : GEAR.map((s) => 'kit_gear_' + s))]),
        ...(!o.kinds || o.kinds.includes('man') ? ['kit_item'] : []),
      ]) {
        order(k, q);
        if (!q) this.set(k, q);
      }
    this.wins = -1;
    this.wonT = 0;
    this.crowd = o.far === false ? null : new FarMen(this, { cap: o.cap });
  }
  cloth(side) {
    const f = new THREE.PlaneGeometry(1, 1, 10, 5).toNonIndexed();
    const c = f.attributes.position.count;
    f.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c * 3).fill(1), 3));
    f.setAttribute('mt', new THREE.BufferAttribute(new Float32Array(c).fill(6), 1));
    const g = new THREE.InstancedBufferGeometry();
    for (const k in f.attributes) g.setAttribute(k, f.attributes[k]);
    const a = ['iA', 'iB', 'iT', 'iU'].map((n) => {
      const q = new THREE.InstancedBufferAttribute(new Float32Array(this.nf * 4), 4);
      q.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, q);
      return q;
    });
    const m = paintMat(
      'FLAG',
      `in vec4 iA,iB,iT,iU; void flag(inout vec3 p,inout vec3 n){ vec3 p0=p; float x=p.x+.5,t=uTime*3.6*(1.+uWet*.4)+iB.w*30.,f=x*5.5-p.y*1.8; float a=.13*x*iB.z; float z=a*sin(f-t)+a*.45*sin(f*2.2-t*1.6); float dz=a*5.5*cos(f-t)+.13*iB.z*sin(f-t); vec3 q=vec3(x*iB.x,p.y*iB.y-x*x*.13*iB.x,z); n=normalize(vec3(-dz,0.,1.)); float c=cos(iA.w),s=sin(iA.w); p=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z)+iA.xyz; n=vec3(c*n.x+s*n.z,0.,-s*n.x+c*n.z); vC=iT.rgb; vD=iU.rgb; vE=iU.w; vH.x=.5+.5*sin(f-t); vH.y=iT.w; vS=iB.w; if(iB.z<0.){ float e=p0.y; vec3 g=vec3(x*iB.x,.03+.035*sin(x*9.+e*7.+iB.w*20.)*x,e*iB.y+.10*sin(x*5.+iB.w*9.)); p=vec3(c*g.x+s*g.z,g.y,-s*g.x+c*g.z)+iA.xyz; n=normalize(vec3(.25*cos(x*9.+iB.w*20.),1.,.2*sin(x*7.))); vH.x=.35+.3*sin(x*9.+e*7.); } }`,
      {},
      THREE.DoubleSide,
    );
    const me = new THREE.Mesh(g, m);
    me.frustumCulled = false;
    me.cast = 2;
    me.visible = false;
    this.scene.add(me);
    warm(me, (n) => (g.instanceCount = n));
    return { g, a, me, n: 0, m };
  }
  flag(side, x, y, z, yaw, w, h, seed, c1, c2, sign, blow = 1, rank = 0) {
    const f = this.flags[side];
    if (f.n >= this.nf) return;
    const i = f.n++ * 4,
      [A, B, T1, T2] = f.a;
    A.array.set([x, y, z, yaw], i);
    B.array.set([w, h, blow, seed], i);
    T1.array.set([...c1, rank], i);
    T2.array.set([...c2, sign], i);
  }
  set(kind, q) {
    let k = kind + q;
    if (this.sets[k]) return this.sets[k];
    while (q && !shape[k]) {
      order(kind, q);
      k = kind + --q;
      if (this.sets[k]) return this.sets[k];
    }
    const f = (shape[k] ??= folk(kind, q)),
      g = new THREE.InstancedBufferGeometry();
    for (const a in f.attributes) g.setAttribute(a, f.attributes[a]);
    g.setIndex(f.index);
    const cap = this.cap,
      d = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * N), N, 1);
    d.setUsage(THREE.DynamicDrawUsage);
    ATTR.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(d, 4, i * 4)));
    const me = new THREE.Mesh(g, this.mat);
    me.frustumCulled = false;
    me.cast = 2;
    me.renderOrder = -2 + (3 - q) * 0.1;
    me.visible = false;
    this.scene.add(me);
    warm(me, (n) => (g.instanceCount = n));
    return (this.sets[k] = { g, d, me, n: 0, cap, kind, q, tris: f.index.count / 3 });
  }
  grow(s, cap = s.cap * 2) {
    const d = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * N), N, 1);
    d.setUsage(THREE.DynamicDrawUsage);
    d.array.set(s.d.array);
    const g = new THREE.InstancedBufferGeometry();
    for (const k in s.g.attributes) if (!ATTR.includes(k)) g.setAttribute(k, s.g.attributes[k]);
    g.setIndex(s.g.index);
    ATTR.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(d, 4, i * 4)));
    s.g.dispose();
    s.g = s.me.geometry = g;
    s.d = d;
    s.cap = cap;
    this.shade(s);
  }
  // his shadow is that of a plainer man: of 1 for the finest two, of 0 for the third
  shade(s) {
    const f = s.q && cutAs(s.kind, s.q > 1 ? 1 : 0);
    if (!f || s.tris < 200) return;
    s.me.low1?.dispose();
    s.me.low = s.me.low1 = shaded(s.g, f, ATTR);
  }
  start(b) {
    this.b = b;
    this.root.visible = true;
    if (!b.who) {
      const c = {};
      for (let i = 0; i < b.n; i++) {
        const k = this.kind(b, i);
        c[k] = (c[k] || 0) + 1;
      }
      if (b.owner)
        for (const o of b.owner) {
          const st = ownerLook(o).style;
          if (st) c['kit_' + st] = b.n;
        }
      for (const k in c)
        for (let q = 0; q < QS; q++) {
          const s = this.set(k, q);
          const m = Math.min(c[k] * (b.owner ? 1.5 : 1), this.crowd ? 160 : 1e9);
          if (s.cap < m) this.grow(s, (m | 0) + 16);
        }
    }
    const n = Math.max(b.n, b.px.length);
    this.room(n, 0);
    this.crowd?.start();
    if (this.crowd && !b.who) {
      const it = this.crowd.ready(b, [...new Set(Array.from({ length: b.n }, (_, i) => this.kind(b, i)))]);
      later((ms) => {
        const t0 = performance.now();
        while (this.b === b) {
          if (it.next().done) return true;
          if (performance.now() - t0 > ms) return false;
        }
        return true;
      });
    }
    this.bear = new Map();
    this.falls = [];
    this.pins = [];
    this.rise = new Map();
    if (b.who || !b.act_t) this.hits = null;
    else {
      this.hits = this.blows;
      this.hits?.start(b);
    }
    this.sappers = false;
    if (!b.who) for (let i = 0; i < b.n; i++) if (this.kind(b, i) === 'sapper') this.sappers = true;
    this.t = 0;
    const l = MINE.look || worldOf(b)?.look || {};
    this.c1 = tint(l.c1 ?? 'navy');
    this.c2 = tint(l.c2 ?? 'gold');
    this.sign = Math.max(0, SIGNS.indexOf(l.sign ?? 'heron'));
    const bn = ['long', 'swallow', 'square', 'pennant'].indexOf(l.banner ?? 'long');
    this.flags[0].m.uniforms.uShape.value = this.flags[0].m.depth.uniforms.uShape.value = Math.max(0, bn);
    this.flags[1].m.uniforms.uShape.value = this.flags[1].m.depth.uniforms.uShape.value = 1;
    this.foe = ENEMY.map((q) => [tint(q[0]), tint(q[1])]);
  }
  // space for n men, keeping what the first `old` of them were doing
  room(n, old) {
    const F = (k, m, v, T = Float32Array) => {
      const a = new T(n * m);
      if (v) a.fill(v);
      if (old && this[k]) a.set(this[k].subarray(0, old * m));
      this[k] = a;
    };
    F('J', 20);
    F('K', 8);
    F('mv', 1);
    F('rn', 1);
    F('lw', 1);
    F('owe', 1);
    F('lq', 1, 0, Uint8Array);
    F('fg', 1, 0, Int32Array);
    F('sk', 1);
    F('lx', 1, 1e9);
    F('lz', 1, 1e9);
    F('ph', 1);
    F('yaw', 1, 99);
    F('last', 1, 255, Uint8Array);
    F('had', 1, 0, Uint8Array);
    F('at', 1);
    F('sp', 1);
    F('lift', 1);
    F('drop', 1);
    F('dd', 1);
    F('dk', 1, 0, Uint8Array);
    F('far', 1, 1);
    F('pos', 3);
    this.lit ??= new Float32Array(120);
    this.sd = Float32Array.from({ length: n }, (_, i) => hash(i + 1));
    this.sd2 = Float32Array.from({ length: n }, (_, i) => hash(i * 3 + 77));
  }
  clear() {
    this.b = null;
    this.crowd?.start();
    this.herd?.end();
    for (const k in this.sets) {
      const m = this.sets[k].me;
      m.busy = false;
      m.visible = !!m.cold;
    }
    for (const f of this.flags) {
      f.me.busy = false;
      f.me.visible = !!f.me.cold;
    }
    this.poles.end();
    this.sticks.end();
    this.darts?.end();
  }
  choose(id) {
    this.chosen = id;
  }
  // an arrow that found its man stays in his shield or his coat. d = the way it flew
  stick(i, d, k = 1) {
    const b = this.b,
      H1 = this.hits;
    if (!H1 || !b || i >= b.n || b.act[i] === A.GONE) return false;
    const a = Math.atan2(d.x, d.z),
      Y = this.yaw[i] === 99 ? b.face[i] : this.yaw[i],
      c = Math.cos(Y),
      n = Math.sin(Y),
      lx = d.x * c - d.z * n,
      lz = d.x * n + d.z * c,
      q = (i * 0.37 + this.pins.length * 0.618) % 1,
      w = (i * 0.71 + this.pins.length * 0.271) % 1;
    H1.push(i, a, 0.34 * k);
    if (b.act[i] === A.DIE && this.t - this.at[i] < 0.3) this.dd[i] = a;
    const shi = SHIELD.has(this.kind(b, i)) && lz < 0.2;
    if (this.pins.length >= 240) this.pins.shift();
    this.pins.push(
      shi
        ? { i, x: 0.125 + (q - 0.5) * 0.14, y: 0.46 + (w - 0.5) * 0.18, z: 0.175, dx: lx * 0.7, dy: d.y * 0.7, dz: Math.min(lz, -0.5), k }
        : { i, x: (q - 0.5) * 0.11, y: 0.55 + (w - 0.5) * 0.17, z: lz < 0 ? 0.055 : -0.055, dx: lx, dy: d.y, dz: lz, k },
    );
    return true;
  }
  stuck(b) {
    let w = 0;
    for (const p of this.pins) {
      const i = p.i,
        far = this.crowd?.has[i] === 2;
      if (b.act[i] === A.GONE && this.last[i] !== A.DIE) continue;
      const u = this.last[i] === A.DIE ? this.t - this.at[i] : 0;
      if (u > LIE + 5) continue;
      this.pins[w++] = p;
      if (this.far[i] > 1.12) continue;
      const k = (SCALE[this.kind(b, i)] || 1) * this.far[i],
        al = far ? this.crowd.place(i, this.mix) : this.J[i * 20 + 18],
        fd = this.dd[i] - this.yaw[i],
        Y = this.yaw[i];
      const T = (x, y, z, o) => {
        let c, n, q;
        if (al) {
          c = Math.cos(fd);
          n = Math.sin(fd);
          q = c * x - n * z;
          z = n * x + c * z;
          x = q;
          const C = Math.cos(al),
            S = Math.sin(al);
          y -= 0.02 * o;
          q = C * y - S * z;
          z = S * y + C * z;
          y = q + 0.02 * o + 0.075 * Math.abs(S) * o;
          q = c * x + n * z;
          z = -n * x + c * z;
          x = q;
        }
        c = Math.cos(Y);
        n = Math.sin(Y);
        OUT[0] = c * x + n * z;
        OUT[1] = y;
        OUT[2] = -n * x + c * z;
      };
      T(p.x * k, p.y * k, p.z * k, 1);
      const X = this.pos[i * 3] + OUT[0],
        Yy = this.pos[i * 3 + 1] + OUT[1] - (u > LIE ? (u - LIE) * 0.05 : 0),
        Z = this.pos[i * 3 + 2] + OUT[2];
      T(p.dx, p.dy, p.dz, 0);
      const l = Math.hypot(...OUT) || 1;
      Q.setFromUnitVectors(ZZ, V3.set(OUT[0] / l, OUT[1] / l, OUT[2] / l));
      this.darts.mat(M4.compose(P3.set(X, Yy, Z), Q, S3.set(0.72 * p.k, 0.72 * p.k, 0.56 * p.k)), 0, 0.3);
    }
    this.pins.length = w;
  }
  // the man nearest to a spot of the picture; place and height of a man as he is drawn
  at_man(i) {
    const b = this.b;
    if (b && i < b.n) this.crowd?.place(i, this.mix);
    return b && i < b.n && b.act[i] < A.DIE
      ? {
          x: this.pos[i * 3] + this.off.x,
          h: this.pos[i * 3 + 1],
          y: this.pos[i * 3 + 2] + this.off.y,
          yaw: this.yaw[i],
          s: (SCALE[this.kind(b, i)] || 1) * this.far[i],
          ride: HORSE.has(this.kind(b, i)) && !!this.herd,
        }
      : null;
  }
  kind(b, i) {
    const k = b.kind[i];
    return typeof k === 'string' ? k : (b.kinds || b.constructor.KINDS || KINDS)[k];
  }

  draw(b, mix, dt) {
    if (b !== this.b) this.start(b);
    if (b.n > this.ph.length) this.room(Math.max(b.px.length, b.n + 64), this.ph.length);
    const off = (this.off = b.off || NOWHERE);
    moveTo(this.root, off);
    dt = Math.min(dt, b.who ? 0.4 : 0.1);
    this.mix = mix;
    this.nr = ((this.nr || 0) + 1) & 1023;
    const herd = this.herd,
      side = b.owner && !b.who ? [0, 1].map((k) => ownerLook(b.owner[k], b.land || worldOf(b))) : null;
    const t = (this.t += dt),
      e = eyeAt(off),
      info = this.groupInfo(b),
      gear = side ? [0, 1].map((k) => b.sides?.[k]?.gear) : null,
      J = this.J,
      T = TARGET,
      night = U.uNight.value > 0.5 || b.night,
      k1 = 1 - Math.exp(-dt * 13),
      fxp = (this.fx || link.fx)?.puffs;
    const H1 = this.hits,
      now = b.t - (1 - mix) * 0.05,
      FX = this.fx || link.fx;
    if (H1) {
      this.step ??= { eye: e, fx: FX, kind: (i) => this.kind(this.b, i), shield: (k) => SHIELD.has(k), steel: (k) => HEAVY.has(k) };
      this.step.eye = e;
      this.step.fx = FX;
      H1.step(b, mix, dt, this.step);
    }
    const won = H1 && b.over !== '' && b.over !== undefined ? (typeof b.over === 'number' ? b.over : b.over === 'taken' ? 1 : 0) : -1,
      you = b.you ?? 0;
    const fd = { x: U.uFocus.value.x - off.x, y: U.uFocus.value.y, z: U.uFocus.value.z - off.y },
      lit = this.lit,
      F0 = Math.hypot(fd.x - e.x, fd.y - e.y, fd.z - e.z) || 1,
      fx = (fd.x - e.x) / F0,
      fy = (fd.y - e.y) / F0,
      fz = (fd.z - e.z) / F0,
      CK = U.uCutK.value;
    let nl = 0;
    if (b.groups.length)
      for (const g of b.groups) {
        if (g.man !== undefined) {
          this.bear.set(g.id, g.man);
          continue;
        }
        const i = this.bear.get(g.id);
        if (i === undefined || !(b.act[i] < A.DIE)) {
          if (H1 && i >= 0 && b.act[i] === A.DIE && this.falls.length < 40 && b.pz[i] < (b.w || b.world).height({ x: b.px[i], y: b.py[i] }) + 0.6) {
            const k = b.team[i],
              L = side ? side[k] : null,
              f = this.foe[g.id % 8];
            this.falls.push({
              x: b.px[i] + H1.ox[i],
              y: b.pz[i],
              z: b.py[i] + H1.oz[i],
              a: this.dd[i] || b.face[i],
              t,
              sd: this.sd[i],
              S: 1.12 * this.far[i],
              k,
              me: L ? L.mine : !k,
              c1: L ? L.c1 : k ? f[0] : this.c1,
              c2: L ? L.c2 : k ? f[1] : this.c2,
              s: L ? L.sign : k ? 8 + (g.id % 3) : this.sign,
            });
            this.rise.set(g.id, { t: t + 1.7, c: 0 });
            cue('flag_down', b.px[i], b.py[i], { side: k });
          }
          this.bear.set(g.id, this.pick(b, g.id));
        }
      }
    // those far away are written once a step (far_men.js); from here on only the near ones
    this.wins = won;
    if (won >= 0) this.wonT += dt * 0.5;
    else this.wonT = 0;
    const FM = this.crowd;
    let count = b.n;
    if (FM) {
      const x = (this.ctx ??= { e: null, fd: null });
      x.e = e;
      x.fd = fd;
      x.fx = fx;
      x.fy = fy;
      x.fz = fz;
      x.CK = CK;
      x.night = night;
      x.side = side;
      x.gear = gear;
      x.info = info;
      x.you = you;
      x.FX = FX;
      if (!b.who) FM.pace(performance.now());
      FM.sweep(b, mix, dt, x);
      count = FM.nn;
      this.lights(b, mix, FM, night, fxp, off);
    }
    for (let nth = 0; nth < count; nth++) {
      const i = FM ? FM.near[nth] : nth;
      let act = b.act[i];
      if (act === A.GONE) {
        if (b.who || this.last[i] !== A.DIE) {
          this.last[i] = A.GONE;
          continue;
        }
        act = A.DIE;
      }
      const kind = this.kind(b, i);
      const team = b.team[i],
        look = b.who ? b.looks[b.who[i]] : side ? side[team] : null,
        ride = herd && (b.ride ? b.ride[i] > 0 : HORSE.has(kind)),
        pose = b.pose ? b.pose[i] : 0;
      let x = b.qx[i] + (b.px[i] - b.qx[i]) * mix,
        z = b.qy[i] + (b.py[i] - b.qy[i]) * mix;
      if (H1 && !(b.at && b.at[i])) {
        x += H1.ox[i];
        z += H1.oz[i];
      }
      let y = b.qz[i] + (b.pz[i] - b.qz[i]) * mix + (H1 ? H1.oy[i] : 0);
      if (H1 && b.act[i] === A.DIE && CK > 0.4 && y > 0.9) {
        const gw = b.w || b.world,
          g = gw.height({ x, y: z });
        if (y > g + 0.9 && cutaway(x - fd.x, z - fd.z, e, fd, y, 1.8) * CK > 0.2) y = g;
      }
      const o = i * 20,
        sd = this.sd[i],
        s2 = this.sd2[i];
      if (b.who && act < A.DIE) {
        const dx = x - e.x,
          dy = y - e.y,
          dz = z - e.z,
          d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 60 && dx * fx + dy * fy + dz * fz < 0.66 * Math.sqrt(d2) - (night ? 8.5 : 3.5)) continue;
      } // townsfolk outside the picture need no pose
      if (act === A.DIE) {
        const w = worldOf(b),
          g = w ? w.height({ x, y: z }) : y;
        if (w && y - this.lift[i] > g + 0.05 && !on(w, x, z)) {
          this.drop[i] += 9 * dt;
          this.lift[i] = Math.min(y - g, this.lift[i] + this.drop[i] * dt);
        }
        y -= this.lift[i];
      } // the wall under him is gone
      // from far away the joints of half the men are worked out in each picture, the others keep theirs
      const K = this.K,
        o8 = i * 8,
        town = kind === 'man' || kind === 'woman' || kind === 'child',
        item = b.item ? b.item[i] : 0,
        long = LONG.has(kind),
        shi = SHIELD.has(kind),
        big = (this.far[i] = H1 ? 1 + 0.46 * ss(24, 78, Math.sqrt((x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2)) : 1),
        S0 = (SCALE[kind] || 1) * (0.95 + 0.11 * s2) * (b.grow || 1) * big;
      let u = t - this.at[i],
        torch = false,
        flags = 0,
        fallDir = 0,
        seatY = 0,
        sink = 0;
      const dl = dt + this.owe[i],
        keep = this.lq[i] === 1 && !ride && act < A.DIE && act === this.last[i] && (i + this.nr) & 1 && dl < 0.09;
      if (keep) {
        this.owe[i] = dt;
        flags = this.fg[i];
        sink = this.sk[i];
      } else {
        this.owe[i] = 0;
        const vx = (b.px[i] - b.qx[i]) * 20,
          vz = (b.py[i] - b.qy[i]) * 20,
          v = Math.hypot(vx, vz);
        this.sp[i] += (v - this.sp[i]) * Math.min(1, dl * 8);
        const sp = this.sp[i];
        if (this.yaw[i] === 99) this.yaw[i] = b.face[i];
        else if (act !== A.DIE) {
          let d = b.face[i] - this.yaw[i];
          d -= Math.round(d / 6.28318) * 6.28318;
          this.yaw[i] += d * Math.min(1, dl * 9);
        }
        const first = this.last[i] === 255;
        if (this.last[i] !== act) {
          this.last[i] = act;
          this.at[i] = first && act === A.DIE ? -9 : t;
          if (act === A.DIE) {
            const h = H1 && H1.since(i) < 0.6,
              a = h ? H1.dir[i] : this.yaw[i] === 99 ? b.face[i] : this.yaw[i] + (sd < 0.42 ? PI : 0) + (s2 - 0.5) * 1.4;
            this.dd[i] = a + (h ? (s2 - 0.5) * 0.7 : 0);
            this.dk[i] = h && H1.pow[i] > 1.6 ? 3 : s2 < 0.34 ? 1 : sd < 0.3 ? 2 : 0;
          }
        }
        u = t - this.at[i];
        const moving = sp > 0.18,
          run = act === A.RUN || act === A.FLEE || (sp > 2.05 && !ride);
        let dd = 0;
        if (this.lx[i] < 1e8) {
          const ax = x - this.lx[i],
            az = z - this.lz[i],
            l = Math.hypot(ax, az);
          if (l < 1.2) dd = ax * Math.sin(this.yaw[i]) + az * Math.cos(this.yaw[i]) < -0.35 * l ? -l : l;
        }
        this.lx[i] = x;
        this.lz[i] = z; // the feet follow the ground he really covers
        const ks = 1 - Math.exp(-dl * 8),
          sv = sp / S0;
        this.rn[i] += ((run ? 1 : 0) - this.rn[i]) * ks;
        this.mv[i] += ((moving ? 1 : 0) - this.mv[i]) * (first ? 1 : ks);
        const rr = this.rn[i],
          m = ss(0.02, 0.95, this.mv[i]);
        this.ph[i] += ride ? dl * sp * (sp > 2.4 ? 2.35 : 4.6) : dd / (S0 * stride(sv, rr));
        if (this.ph[i] > 1e4) this.ph[i] -= 1e4;
        const ph = this.ph[i] + sd * (ride ? 6.28 : 1),
          step = ph - Math.floor(ph);
        T.fill(0);
        XX.fill(0);
        XX[4] = 1;
        let gd = 0;
        fallDir = (sd - 0.5) * 1.7;
        torch =
          (look ? !look.nofire : team === 1) &&
          night &&
          act < A.DIE &&
          !ride &&
          kind !== 'sapper' &&
          kind !== 'crossbow' &&
          kind !== 'pike' &&
          !LOOKS[kind] &&
          !item &&
          pose !== 5 &&
          (s2 < (look?.style === 'ember' ? 0.34 : 0.15) || !!b.lamp?.[i] || this.bear.get(b.group[i]) === i) &&
          act !== A.PUSH &&
          act !== A.CLIMB &&
          act !== A.FILL;
        if (torch) {
          const r = this.had[i] === 1 ? 2.2 : 4.4;
          for (let j = 0; j < nl; j += 2) {
            const a = lit[j] - x,
              c = lit[j + 1] - z;
            if (a * a + c * c < r) {
              torch = false;
              break;
            }
          }
          if (torch && nl < 118) {
            lit[nl++] = x;
            lit[nl++] = z;
          }
        }
        if (act !== A.DIE) this.had[i] = torch ? 1 : 0; // torches keep apart, or a crowd turns white
        stand(T, XX, t, sd, s2);
        const steps = m > 0.01 && !ride && act !== A.CLIMB && act !== A.DIE;
        if (steps) gd = gait(T, XX, step, sv, rr, m, s2);
        let wu = 0,
          hit = 0,
          cnt = -1;
        if (act === A.STRIKE) {
          const c = (u * (ride ? 0.9 : 0.76) + sd) % 1;
          wu = ss(0, 0.36, c) * (1 - ss(0.38, 0.5, c));
          hit = ss(0.38, 0.5, c) * (1 - ss(0.62, 0.98, c));
          if (H1 && b.cool) {
            const pre = b.cool[i] - now,
              post = now - b.act_t[i];
            wu = ss(0.48, 0.13, pre) * ss(0.02, 0.09, pre);
            hit = Math.max(ss(0.09, 0.0, pre), H1.cnt[i] ? 1 - ss(0.1, 0.52, post) : 0);
          }
          if (H1) cnt = H1.cnt[i];
        }
        const gi = info?.get(b.group[i]);
        let rk = 0,
          roof = -1;
        if (gi) {
          const f = (x - gi.x) * Math.sin(b.face[i]) + (z - gi.y) * Math.cos(b.face[i]);
          rk = (gi.front - f) / 0.62;
          if (gi.shields && shi && act <= A.WALK && !ride) roof = clamp(rk - 0.35, 0, 1);
        }
        const w = O;
        w.act = act;
        w.u = u;
        w.t = t;
        w.sd = sd;
        w.s2 = s2;
        w.m = m;
        w.run = rr;
        w.ph = step;
        w.shield = shi;
        w.wu = wu;
        w.hit = hit;
        w.cnt = cnt;
        w.low = gi?.low || 0;
        w.duck = gi ? ss(0.15, 0.3, gi.duck - sd * 0.7) : 0;
        w.rank = rk;
        w.roof = roof;
        w.sp = sp;
        w.ride = ride;
        w.taunt = (team === 1 || !!side) && !b.who && b.t > 1;
        w.since = b.act_t && b.act_t[i] !== undefined && b.act_t[i] > 0 && b.act_t[i] <= b.t ? b.t - b.act_t[i] : u;
        w.kneel = w.duck > 0.5 || (s2 >= 0.5 && !(b.at && b.at[i]));
        w.every = b.u_every?.[b.kind[i]] || 5.4;
        if (act === A.DIE) {
          const rel = this.dd[i] - this.yaw[i],
            L = u - (this.dk[i] === 3 ? 0.48 : this.dk[i] === 1 ? 0.92 : 0.64);
          fallDir = rel;
          w.how = this.dk[i];
          w.back = Math.cos(rel) < 0;
          fall(T, XX, w);
          if (L > 0 && L < 0.3 && !(this.had[i] & 2)) {
            this.had[i] = 2;
            if (FX && (x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2 < 2600)
              FX.dust(x + Math.sin(this.dd[i]) * 0.4, y + 0.05, z + Math.cos(this.dd[i]) * 0.4, ride ? 6 : 2, ride ? 0.9 : 0.46);
          }
        } else if (town) {
          flags = kind === 'child' ? YOUNG : FOLKS;
          if (act === A.FLEE) flags |= doing(kind, T, XX, w, 0) & ~FISTS;
          else if (pose || item) {
            if (posed(pose, T, XX, t + sd * 9, sd, s2, m, step, item)) flags |= FISTS;
          } else if (act === A.STRIKE || act === A.PUSH || act === A.CARRY || act === A.CLIMB) flags |= doing(kind, T, XX, w, 0);
        } else {
          flags = doing(kind, T, XX, w, 0);
          if (pose) {
            flags |= 3;
            if (!posed(pose, T, XX, t + sd * 9, sd, s2, m, step, item)) flags &= ~FISTS;
          }
        }
        if (H1 && act < A.DIE) {
          const h = H1.hit[i];
          if (h > 0.02) hurt(T, XX, h, H1.dir[i] - this.yaw[i], shi);
          if (won >= 0 && won === team && act <= A.WALK) cheer(T, XX, t, sd, s2, ss(0, 0.6, this.wonT + sd * 0.2 + u * 0.6), long, ride);
        }
        if (ride) {
          const g = ride && act !== A.DIE ? (sp < 0.15 ? 0 : sp > 2.4 ? 1 + ss(2.4, 3.6, sp) : ss(0.1, 0.6, sp)) : 0,
            die = act === A.DIE ? ss(0, 0.75, u) : 0,
            SC = (SCALE[kind] || 1) * big,
            hs = (as(kind) === 'rider' ? 1.02 : kind === 'scout' ? 0.93 : 1.1) * (0.96 + 0.08 * s2) * big,
            q = seat(ph, g),
            d3 = (x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2,
            fight = act === A.STRIKE && sp < 1;
          if (d3 < 60 || (x - e.x) * fx + (y - e.y) * fy + (z - e.z) * fz > 0.66 * Math.sqrt(d3) - 3) {
            const L =
              look ||
              (team
                ? { c1: this.foe[(b.group[i] ?? 0) % 8][0], c2: this.foe[(b.group[i] ?? 0) % 8][1], sign: 8 }
                : { c1: this.c1, c2: this.c2, sign: this.sign });
            if (!(act === A.DIE && u > LIE + 5))
              herd.put(
                'horse',
                x,
                y,
                z,
                this.yaw[i],
                hs,
                sd,
                ph,
                g,
                {
                  c1: kind === 'scout' ? WOODS : L.c1,
                  c2: kind === 'scout' ? L.c1 : L.c2,
                  sign: L.sign,
                  wear: as(kind) === 'rider' || kind === 'scout' || LOOKS[kind] ? 3 : 1,
                  fall: die,
                  side: s2 < 0.5 ? -1 : 1,
                  head: g < 0.1 && !fight ? 0.25 * ss(0.2, 0.8, Math.sin(t * 0.13 + sd * 40)) : 0,
                  rear: fight ? 0.45 * ss(0.5, 1, Math.sin(t * 1.1 + sd * 20)) : 0,
                  coat: kind === 'hero_ysolt' ? [0.74, 0.71, 0.65] : kind === 'hero_wren' ? [0.045, 0.036, 0.034] : undefined,
                },
                d3,
              );
          }
          seatY = ((0.8 + q.y) * hs - 0.405 * S0) * (1 - die);
          if (!die) {
            T[0] = T[1] = 0.92 + (g > 1 ? 0.1 : 0);
            T[2] = T[3] = 1.02 + (g > 1 ? 0.12 : 0);
            XX[4] = 0;
            XX[5] = XX[6] = -0.12;
            XX[0] = 0;
            T[15] = 0;
            T[12] = (g > 1 ? 0.24 : 0.02) + 0.04 * g * Math.sin(ph);
            T[13] *= 0.4;
            T[17] = g > 1 ? 0.85 : g * 0.3;
            flags |= 8;
            if (act !== A.SHOOT) rideArms(kind, T, XX, w);
          }
        }
        if (torch) {
          grip(T, XX, 0, 0.155, 0.5, 0.155, 0.3);
          T[7] = 0;
          flags |= 1;
        }
        const kk = first ? 1 : act === A.STRIKE || act === A.DIE ? 1 - Math.exp(-dl * 32) : H1 && H1.hit[i] > 0.1 ? 1 - Math.exp(-dl * 26) : k1;
        const lw = (this.lw[i] =
            steps &&
            m > 0.6 &&
            act !== A.STRIKE &&
            act !== A.SHOOT &&
            act !== A.FILL &&
            (!pose || (pose !== 1 && pose !== 2 && pose !== 8 && pose < 11) || pose >= 16)
              ? Math.min(1, this.lw[i] + dl * 3.5)
              : 0),
          kl = lw > 0 ? 1 - Math.exp(-dl * (14 + 300 * lw * lw)) : kk;
        for (let j = 0; j < 4; j++) J[o + j] += (T[j] - J[o + j]) * (first ? 1 : kl);
        for (let j = 4; j < 20; j++) J[o + j] += (T[j] - J[o + j]) * kk;
        for (let j = 0; j < 5; j++) K[o8 + j] += (XX[j] - K[o8 + j]) * kk;
        K[o8 + 5] += (XX[5] - K[o8 + 5]) * (first ? 1 : kl);
        K[o8 + 6] += (XX[6] - K[o8 + 6]) * (first ? 1 : kl);
        if (flags & DRAWN) {
          for (let j = 4; j < 12; j++) J[o + j] += (T[j] - J[o + j]) * 0.5;
          K[o8 + 3] = XX[3];
        }
        const fl = planted(J, o);
        sink = J[o + 15] + K[o8 + 4] * (fl + (gd - fl) * lw * lw * m);
        this.fg[i] = flags;
        this.sk[i] = sink;
        this.lq[i] = torch ? 0 : this.lq[i];
      }
      // which shape: near, middling, far
      const dx = x - e.x,
        dy = y - e.y,
        dz = z - e.z,
        d2 = dx * dx + dy * dy + dz * dz,
        dq = act === A.DIE && u > 1.5 ? d2 * 1.9 : d2,
        q = dq < 27 ? 3 : dq < (b.who ? 95 : 120) ? 2 : dq < (b.who ? 320 : 380) ? 1 : 0;
      if (!torch) this.lq[i] = q ? 0 : 1;
      if (d2 > 60 && dx * fx + dy * fy + dz * fz < 0.66 * Math.sqrt(d2) - 2.5) continue; // well outside the picture
      const gf = ss(5, 19, Math.sqrt(d2)),
        wear = town && look?.wear,
        s = this.set(wear ? worn(kind, look) : kind, q);
      if (s.n >= s.cap) this.grow(s);
      const D = s.d.array,
        M0 = s.n++ * N,
        foe = this.foe[(b.group[i] ?? 0) % 8],
        c1 = b.tone
          ? [b.tone[i * 3], b.tone[i * 3 + 1], b.tone[i * 3 + 2]]
          : look
            ? look.c1
            : team
              ? kind === 'guard' || kind === 'redlord' || kind === 'captain'
                ? this.foe[5][0]
                : foe[0]
              : this.c1,
        c2 = wear ? second(look, sd) : look ? look.c2 : team ? (kind === 'guard' || kind === 'redlord' ? this.foe[7][1] : foe[1]) : this.c2;
      const dieT = act === A.DIE ? u : 0;
      this.pos[i * 3] = x;
      this.pos[i * 3 + 1] = y + seatY;
      this.pos[i * 3 + 2] = z;
      D[M0] = x;
      D[M0 + 1] = y + seatY - (dieT > LIE ? (dieT - LIE) * 0.05 : 0);
      D[M0 + 2] = z;
      D[M0 + 3] = this.yaw[i];
      D[M0 + 4] = S0 * (1 + 0.06 * gf);
      D[M0 + 5] = sd;
      D[M0 + 6] = (WIDE[kind] || 1) * (0.97 + 0.09 * sd) * (1 + (town ? 0.17 : 0.13) * gf);
      D[M0 + 7] = J[o + 16];
      D[M0 + 8] = Math.floor(J[o] * 2048) + 0.5 + clamp(K[o8 + 5] * 0.25, -0.48, 0.48);
      D[M0 + 9] = Math.floor(J[o + 1] * 2048) + 0.5 + clamp(K[o8 + 6] * 0.25, -0.48, 0.48);
      D[M0 + 10] = Math.floor(J[o + 2] * 2048) + 0.5 + clamp(K[o8 + 5] * 0.25, -0.48, 0.48);
      D[M0 + 11] = Math.floor(J[o + 3] * 2048) + 0.5 + clamp(K[o8 + 6] * 0.25, -0.48, 0.48);
      for (let j = 4; j < 12; j++) D[M0 + 8 + j] = J[o + j];
      D[M0 + 20] = J[o + 12];
      D[M0 + 21] = J[o + 13];
      D[M0 + 22] = J[o + 14];
      D[M0 + 23] = sink;
      D[M0 + 36] = K[o8];
      D[M0 + 37] = K[o8 + 1];
      D[M0 + 38] = K[o8 + 2];
      D[M0 + 39] = K[o8 + 3];
      D[M0 + 24] = J[o + 18];
      D[M0 + 25] = fallDir;
      D[M0 + 26] = J[o + 17];
      D[M0 + 27] = J[o + 19];
      D[M0 + 28] = c1[0];
      D[M0 + 29] = c1[1];
      D[M0 + 30] = c1[2];
      const tb = (H1 ? (team === you || (team && you < 0) ? 512 : 1024) : 0) + Math.round(gf * 15) * 32768;
      D[M0 + 31] = (wear ? flags & ~FOLKS : flags) + (b.item ? b.item[i] * 16 : 0) + tb;
      D[M0 + 32] = c2[0];
      D[M0 + 33] = c2[1];
      D[M0 + 34] = c2[2];
      D[M0 + 35] = look ? look.sign : team ? 8 + ((b.group[i] ?? 0) % 3) : this.sign;
      if (item) {
        const o = this.set('kit_item', q);
        if (o.n >= o.cap) this.grow(o);
        o.d.array.set(D.subarray(M0, M0 + N), o.n++ * N);
      }
      if (look && look.style && !wear && !kind.startsWith('hero') && kind !== 'scout' && kind !== 'sapper' && !aged(kind)) {
        const o = this.set('kit_' + look.style, q);
        if (o.n >= o.cap) this.grow(o);
        o.d.array.set(D.subarray(M0, M0 + N), o.n++ * N);
        if (dieT > LIE + 6) o.n--;
      }
      const ge = side && q && gear[team];
      if (ge && dieT < LIE + 6 && !kind.startsWith('hero'))
        for (const [w, v] of [
          ['arm', kind === 'scout' || kind === 'sapper' || LOOKS[kind] ? 0 : ge.armour],
          [FAMILY[kind], ge.weapon],
        ])
          if (w && v) {
            const o = this.set('kit_gear_' + w, q);
            if (o.n >= o.cap) this.grow(o);
            const k = o.n++ * N;
            o.d.array.set(D.subarray(M0, M0 + N), k);
            o.d.array[k + 31] = flags + Math.min(2, v) * 16 + tb;
          }
      if (dieT > LIE + 6) {
        s.n--;
        continue;
      }
      const cs = Math.cos(this.yaw[i]),
        sn = Math.sin(this.yaw[i]),
        S = (SCALE[kind] || 1) * big;
      if (kind === 'sapper' && fxp && q && act < A.DIE && !(flags & 1)) {
        const lx = 0.14 * S,
          lz = 0.185 * S,
          fl = 0.95 + 0.14 * Math.sin(t * 13 + i);
        fxp.put(x + cs * lx + sn * lz, y + 0.8 * S, z - sn * lx + cs * lz, (night ? 0.2 : 0.15) * fl, 1, sd, 0, 0, 1, 1, 1, 1);
        if (night) fxp.put(x + cs * lx + sn * lz, y + 0.84 * S, z - sn * lx + cs * lz, 1.0 * fl, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.3);
      }
      if (torch) {
        const lx = 0.155 * S,
          lz = 0.16 * S,
          wx = x + cs * lx + sn * lz,
          wz = z - sn * lx + cs * lz,
          wy = y + 0.5 * S;
        this.sticks.at(wx, wy, wz, 0.12, this.yaw[i], 0, 1);
        if (fxp) {
          const fl = 1 + 0.12 * Math.sin(t * 12 + i);
          fxp.put(wx + sn * 0.05, wy + 0.42, wz + cs * 0.05, 0.21 * fl, 1, sd, 0, 0, 1, 1, 1, 1);
          fxp.put(wx, wy + 0.5, wz, 1.15 * fl, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.36);
        }
        lamps.moving.push({ x: wx + off.x, y: wy + 0.5, z: wz + off.y, k: 0.62 });
      }
      if (this.chosen !== null && this.chosen === b.group[i] && act < A.DIE && fxp) {
        const bob = 0.03 * Math.sin(t * 3 + sd * 6);
        fxp.put(x, y + 1.12 * S + 0.1 + bob, z, 0.085, 5, 0, 0, 0, ...(team ? [1.0, 0.34, 0.16] : [1.0, 0.8, 0.36]), 1);
      }
    }
    // standards
    for (const g of b.groups) {
      const i = this.bear.get(g.id);
      if (i === undefined || i < 0 || b.act[i] >= A.DIE) continue;
      const x = b.qx[i] + (b.px[i] - b.qx[i]) * mix,
        z = b.qy[i] + (b.py[i] - b.qy[i]) * mix,
        y = b.qz[i] + (b.pz[i] - b.qz[i]) * mix,
        Y = this.yaw[i],
        cs = Math.cos(Y),
        sn = Math.sin(Y),
        k = b.team[i],
        bx = x - sn * 0.17,
        bz = z - cs * 0.17,
        sw = 0.05 * Math.sin(t * 2 + i) + Math.min(0.2, this.sp[i] * 0.06),
        lord = this.kind(b, i) === 'redlord',
        up = H1 && this.rise.has(g.id) ? ss(0, 0.7, t - this.rise.get(g.id).t) : 1,
        LK = b.who ? b.looks[b.who[i]] : side ? side[k] : null;
      if (up < 0.02) continue;
      if (up < 1 && !this.rise.get(g.id).c) {
        this.rise.get(g.id).c = 1;
        cue('flag_up', b.px[i], b.py[i], { side: k });
      }
      let S = (lord ? 1.45 : 1.12) * (g.big || 1) * (won === k ? 1.25 + 0.1 * Math.sin(t * 5 + i) : 1) * (0.35 + 0.65 * up),
        hy = y + (this.herd && (b.ride ? b.ride[i] : HORSE.has(this.kind(b, i))) ? 0.55 : 0);
      if (b.who || b.owner) S *= clamp(Math.hypot(x - e.x, y - e.y, z - e.z) / (b.who ? 34 : 46), 1, b.who ? 10 : 2.2);
      const mk = ss(1.8, 3.2, S),
        FY = WIND * (1 - mk) + Math.atan2(e.x - bx, e.z - bz) * mk,
        HI = 1 + 0.55 * mk;
      this.poles.at(bx, hy + 0.1, bz, S > 2 ? 0 : sw, Y, 0, [S, S * HI, S]);
      const f = this.foe[g.id % 8];
      this.flag(
        LK ? (LK.mine ? 0 : 1) : k ? 1 : 0,
        bx + (S > 2 ? 0 : sn * sw * 2 * S),
        hy + 0.1 + (k ? 1.7 : 1.72) * S * HI,
        bz + (S > 2 ? 0 : cs * sw * 2 * S),
        FY,
        (k ? 0.92 : 0.95) * S * (1 + 0.25 * mk),
        0.6 * S * (1 + 0.75 * mk),
        this.sd[i],
        LK ? LK.c1 : k ? (lord ? this.foe[5][0] : f[0]) : this.c1,
        LK ? LK.c2 : k ? f[1] : this.c2,
        LK ? LK.sign : k ? (lord ? 10 : 8 + (g.id % 3)) : this.sign,
        1,
        b.who ? g.rank || 0 : b.sides?.[k]?.rank?.[this.kind(b, i)] || 0,
      );
    }
    // standards that fell with their man lie where they dropped
    if (this.falls.length)
      this.falls = this.falls.filter((f) => {
        const u = t - f.t;
        if (u > 40) return false;
        const v = clamp(u / 0.95, 0, 1),
          a = 1.5 * v * v * (1.4 - 0.4 * v) - 0.08 * Math.sin(clamp((u - 0.95) * 9, 0, PI)),
          S = f.S,
          sink = u > 36 ? (u - 36) * 0.05 : 0,
          sn = Math.sin(f.a),
          cs = Math.cos(f.a),
          L = 1.72 * S;
        this.poles.at(f.x, f.y + 0.05 - sink, f.z, a, f.a, 0, S);
        const top = Math.sin(a) * L,
          h = Math.cos(a) * L;
        if (v < 0.75)
          this.flag(f.me ? 0 : 1, f.x + sn * top, f.y + 0.05 + h, f.z + cs * top, f.a + PI, 0.95 * S, 0.6 * S, f.sd, f.c1, f.c2, f.s, 1.6);
        else
          this.flag(
            f.me ? 0 : 1,
            f.x + sn * (L - 0.3 * S),
            f.y + 0.1 - sink,
            f.z + cs * (L - 0.3 * S),
            f.a + 1.2,
            0.95 * S,
            0.6 * S,
            f.sd,
            f.c1,
            f.c2,
            f.s,
            -1,
          );
        return true;
      });
    if (this.pins.length) this.stuck(b);
    for (const k in this.sets) {
      const s = this.sets[k];
      const c = s.me.cold;
      s.me.busy = s.n > 0;
      s.g.instanceCount = c ? Math.max(1, s.n) : s.n;
      if (s.n && !s.me.low1 && !(this.nr & 31)) this.shade(s);
      if (s.me.low1) s.me.low1.instanceCount = s.g.instanceCount;
      s.me.visible = s.n > 0 || c;
      if (s.n) {
        s.d.clearUpdateRanges();
        s.d.addUpdateRange(0, s.n * N);
        s.d.needsUpdate = true;
      }
      s.n = 0;
    }
    for (const f of this.flags) {
      const c = f.me.cold;
      f.me.busy = f.n > 0;
      f.g.instanceCount = c ? Math.max(1, f.n) : f.n;
      f.me.visible = f.n > 0 || c;
      if (f.n)
        for (const a of f.a) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, f.n * 4);
          a.needsUpdate = true;
        }
      f.n = 0;
    }
    this.poles.end();
    this.sticks.end();
    this.darts?.end();
    if (herd && this.o.herd === undefined) herd.end();
  }
  // people who belong to no battle: how much of their last move is shown now
  glide(mix) {
    if (this.crowd) this.crowd.T.own.uMix.value = mix;
  }
  // the small lights and signs of the men far away: torches, a sapper's match, the marks over a chosen group
  lights(b, mix, F, night, fxp, off) {
    const pick = this.chosen !== null && fxp;
    if (!night && !pick && !this.sappers) return;
    const t = this.t;
    for (let k = 0; k < F.nf; k++) {
      const i = F.far[k],
        fire = F.fire[i],
        mark = pick && this.chosen === b.group[i] && b.act[i] < A.DIE,
        match =
          this.sappers &&
          fxp &&
          b.act[i] < A.DIE &&
          b.act[i] !== A.STRIKE &&
          b.act[i] !== A.FILL &&
          b.act[i] !== A.CLIMB &&
          this.kind(b, i) === 'sapper';
      if (!fire && !mark && !match) continue;
      F.place(i, mix);
      const x = this.pos[i * 3],
        y = this.pos[i * 3 + 1],
        z = this.pos[i * 3 + 2],
        S = (SCALE[this.kind(b, i)] || 1) * this.far[i],
        sd = this.sd[i],
        cs = Math.cos(this.yaw[i]),
        sn = Math.sin(this.yaw[i]);
      if (match && F.C[i * 32 + 16] && (x - U.uFocus.value.x + off.x) ** 2 + (z - U.uFocus.value.z + off.y) ** 2 < 600) {
        const lx = 0.14 * S,
          lz = 0.185 * S,
          fl = 0.95 + 0.14 * Math.sin(t * 13 + i);
        fxp.put(x + cs * lx + sn * lz, y + 0.8 * S, z - sn * lx + cs * lz, (night ? 0.2 : 0.15) * fl, 1, sd, 0, 0, 1, 1, 1, 1);
        if (night) fxp.put(x + cs * lx + sn * lz, y + 0.84 * S, z - sn * lx + cs * lz, 1.0 * fl, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.3);
      }
      if (fire) {
        const lx = 0.155 * S,
          lz = 0.16 * S,
          wx = x + cs * lx + sn * lz,
          wz = z - sn * lx + cs * lz,
          wy = y + 0.5 * S;
        this.sticks.at(wx, wy, wz, 0.12, this.yaw[i], 0, 1);
        if (fxp) {
          const fl = 1 + 0.12 * Math.sin(t * 12 + i);
          fxp.put(wx + sn * 0.05, wy + 0.42, wz + cs * 0.05, 0.21 * fl, 1, sd, 0, 0, 1, 1, 1, 1);
          fxp.put(wx, wy + 0.5, wz, 1.15 * fl, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.36);
        }
        lamps.moving.push({ x: wx + off.x, y: wy + 0.5, z: wz + off.y, k: 0.62 });
      }
      if (mark) {
        const bob = 0.03 * Math.sin(t * 3 + sd * 6),
          foe = b.team[i];
        fxp.put(x, y + 1.12 * S + 0.1 + bob, z, 0.085, 5, 0, 0, 0, 1, foe ? 0.34 : 0.8, foe ? 0.16 : 0.36, 1);
      }
    }
  }
  // groups whose men stand in a special way: pikes come down when somebody is near, shields close when they are told to
  groupInfo(b) {
    if (!b.owner || b.who) return null;
    const m = (this.gi ??= new Map());
    if (this.gb !== b) {
      m.clear();
      this.gb = b;
    }
    for (const g of b.groups) {
      const sh = g.form === 'shields',
        pk = g.kind === 'pike',
        pn = g.state !== 'back' && pinned(g);
      let q = m.get(g.id);
      if (!(sh || pk || pn || q?.duck > 0.02) || !(g.alive > 0)) {
        if (q) m.delete(g.id);
        continue;
      }
      if (!q) m.set(g.id, (q = { next: -9, front: 0, low: 0, look: 0, duck: 0 }));
      q.duck += ((pn ? 1 : 0) - q.duck) * (pn ? 0.06 : 0.03);
      q.x = g.p.x;
      q.y = g.p.y;
      q.shields = sh;
      if (pk) {
        if (!(b.t < q.look)) {
          q.look = b.t + 0.4;
          q.want = 0;
          for (const e of b.groups)
            if ((e.side ?? 0) !== (g.side ?? 0) && e.alive > 0 && (e.p.x - g.p.x) ** 2 + (e.p.y - g.p.y) ** 2 < 260) {
              q.want = 1;
              break;
            }
        }
        q.low += (q.want - q.low) * 0.045;
      }
    }
    return m.size ? m : null;
  }
  pick(b, id) {
    let best = -1,
      rank = -1;
    for (let i = 0; i < b.n; i++) {
      if (b.group[i] !== id || b.act[i] >= A.DIE) continue;
      const k = this.kind(b, i),
        r = k.startsWith('hero')
          ? 10
          : k === 'captain' || k === 'redlord' || k === 'lord'
            ? 9
            : k === 'footman' || k === 'raider' || k === 'armoured'
              ? 3
              : 1;
      if (r > rank) {
        rank = r;
        best = i;
      }
    }
    return best;
  }
}
// is there still something standing right under this spot?
export const on = (w, x, z) => {
  for (const q of w.pieces.values()) {
    if (q.dead || q.kind === 'trap' || q.kind === 'house') continue;
    const dx = x - q.p.x,
      dz = z - q.p.y,
      c = Math.cos(q.angle || 0),
      s = Math.sin(q.angle || 0);
    if (Math.abs(dx * c - dz * s) < q.w / 2 + 0.12 && Math.abs(dx * s + dz * c) < q.d / 2 + 0.3) return true;
  }
  return false;
};
// is the wall or tower under this spot sunk out of the way? the same sum as cut1 in gl.js
export const cutaway = (rx, rz, e, f, top, rad) => {
  const vx = e.x - f.x,
    vz = e.z - f.z,
    L = Math.max(Math.hypot(vx, vz), 0.1),
    dx = vx / L,
    dz = vz / L,
    al = rx * dx + rz * dz,
    lat = Math.abs(rz * dx - rx * dz),
    ln = f.y + (Math.max(al - rad, 0) * (e.y - f.y)) / L;
  return (
    ss(rad * 0.6 + 0.8, rad * 0.6 + 2.2, al) *
    (1 - ss(L + rad + 1, L + rad + 3, al)) *
    (1 - ss(rad + 1.6, rad + 3.2 + L * 0.06, lat)) *
    ss(ln - 0.2, ln + 0.6, top)
  );
};
const OUT = [0, 0, 0],
  ZZ = new THREE.Vector3(0, 0, 1),
  V3 = new THREE.Vector3(),
  P3 = new THREE.Vector3(),
  S3 = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  M4 = new THREE.Matrix4(),
  O = {},
  XX = new Float64Array(8),
  TARGET = new Float32Array(20),
  WIND = -0.35,
  WARS = new Set(WAR_KINDS);
