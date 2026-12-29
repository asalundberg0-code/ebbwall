// Ships in the picture: a fight at sea (sim/sea.js) and fleets, traders and harbours on the land (sim/fleet.js). Only drawn: nothing here changes a rule.
//   start(b, stage) · event(e) · draw(b, mix, dt)     a fight, instead of soldiers.js and siege.js
//   land(c, dt, march, { hide, dist })                 once a picture: the fleets and traders march.js left out (march.fleets, march.traders), harbours, pictures of c.shown
//   at_man(i), kind(b, i), choose(group)               what the eye and the pointer ask soldiers.js for on land
//   sums: { ships, calls, tris }                        what the last picture cost, for tests
// Everything that is thrown, burns or smokes goes through fx.js and blasts.js, which are there anyway.
import * as THREE from 'three';
import { U, lamps } from './gl.js';
import { Props, ownerLook } from './fx.js';
import { cue } from './fight.js';
import { M, part } from './models.js';
import { LEVEL } from './sea_look.js';
import { Wakes } from './kits/ships.js';
import { HARBOURS } from './kits/harbours.js';
import { Armada, MODEL, shape, trader, hex } from './ships.js';
import { SHIPS } from '../sim/ships.js';
import { harbour_of, shores_of, water } from '../sim/waters.js';
import { shown_since } from '../sim/slots.js';
import * as Fleet from '../sim/fleet.js';

const PI = Math.PI,
  TAU = PI * 2,
  { sin, cos, min, max, abs, hypot, atan2, exp } = Math,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  wrap = (a) => a - TAU * Math.floor(a / TAU + 0.5),
  hash = (a, b = 0) => {
    const s = sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
let sd = 4711;
const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
  rr = (a, b) => a + (b - a) * rnd();
const PUFF = 2, // blasts.js
  SPARK = 3,
  SINK = 10,
  GONE = 11,
  FALL = 8; // seconds a ship needs to go down
const SAIL = (k) => (SHIPS[k]?.[1] ?? 1) < 3;
const PLANE_AGE = ['', '', '', 'biplane', 'jet', 'drone', 'drone'];

// small things: men, ropes, planks, balls, boats and planes
const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n, 1),
  box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const manG = () =>
    M([
      part(cyl(0.045, 0.065, 0.2, 6), '#ffffff|6', [0, 0.2, 0]),
      part(box(0.09, 0.12, 0.06), '#5b4a3a|6', [0, 0.06, 0]),
      part(new THREE.SphereGeometry(0.045, 6, 5), '#c99a74|0', [0, 0.35, 0]),
      part(cyl(0.05, 0.055, 0.035, 6), '#8d9196|9', [0, 0.385, 0]),
      part(box(0.2, 0.035, 0.035), '#ffffff|6', [0, 0.27, 0]),
    ]),
  ropeG = () => M([part(cyl(0.022, 0.022, 1, 4), '#d8c79a|0', [0, 0, 0.5], [PI / 2, 0, 0])]),
  plankG = () => M([part(box(0.7, 0.05, 0.14), '#80603e|1')]),
  ballG = () => M([part(new THREE.SphereGeometry(0.09, 7, 5), '#22262a|9')]),
  planeG = (jet) =>
    M(
      jet === 'biplane'
        ? [
            part(cyl(0.07, 0.04, 0.85, 6), '#ffffff|0', [0, 0, 0], [-PI / 2, 0, 0]),
            part(box(1.15, 0.02, 0.24), '#ffffff|6', [0, -0.05, 0.14]),
            part(box(1.15, 0.02, 0.24), '#ffffff|6', [0, 0.15, 0.17]),
            part(box(0.44, 0.02, 0.14), '#ffffff|6', [0, 0.02, -0.38]),
            part(box(0.02, 0.18, 0.14), '#ffffff|6', [0, 0.1, -0.39]),
          ]
        : jet === 'jet'
          ? [
              part(new THREE.ConeGeometry(0.09, 1.1, 6), '#dfe5e8|0', [0, 0, 0.1], [PI / 2, 0, 0]),
              part(new THREE.ConeGeometry(0.52, 0.7, 3), '#ffffff|0', [0, 0, -0.12], [PI / 2, 0, 0], [1, 1, 0.06]),
              part(box(0.02, 0.24, 0.2), '#ffffff|0', [0.1, 0.12, -0.4]),
              part(box(0.02, 0.24, 0.2), '#ffffff|0', [-0.1, 0.12, -0.4]),
            ]
          : [
              part(new THREE.ConeGeometry(0.55, 0.75, 3), '#ffffff|0', [0, 0, 0], [PI / 2, 0, 0], [1, 1, 0.12]),
              part(new THREE.SphereGeometry(0.08, 6, 4), '#7fe8ff|0', [0, 0.05, 0.15]),
            ],
    );
const A3 = new THREE.Vector3(),
  B3 = new THREE.Vector3(),
  Z3 = new THREE.Vector3(0, 0, 1),
  Q1 = new THREE.Quaternion(),
  M1 = new THREE.Matrix4(),
  S3 = new THREE.Vector3();

export class SeaView {
  constructor(scene) {
    this.scene = scene;
    this.fleet = new Armada(scene, 16); // a fight
    this.sail = new Armada(scene, 12); // the land
    this.wakes = new Wakes(scene, 64, 7);
    this.trails = new Wakes(scene, 64, 7);
    this.men = new Props(scene, manG(), 420, 0);
    this.rope = new Props(scene, ropeG(), 160, 0);
    this.plank = new Props(scene, plankG(), 160, 0);
    this.ball = new Props(scene, ballG(), 200, 0);
    this.planes = {};
    this.b = null;
    this.t = 0;
    this.sums = { ships: 0, calls: 0, tris: 0 };
    this.arms = new Map();
    this.trad = new Map();
    this.ports = new Map();
    this.portMesh = new Map();
    this.boom = [];
    this.off = { x: 0, y: 0 };
    this.sel = null;
  }
  small() {
    return [this.men, this.rope, this.plank, this.ball, ...Object.values(this.planes)];
  }
  look(owner, land) {
    const L = ownerLook(owner, land);
    return (L.hex ??= { a: hex(L.c1), b: hex(L.c2) });
  }

  // ================================================================ a fight
  start(b, stage) {
    this.stop();
    this.b = b;
    this.stage = stage || this.stage;
    // fx.js and war_fx.js go on drawing what floats in the air, but know of no ships and no shots
    const q = (this.quiet = Object.create(b, {
      shots: { value: [] },
      fires: { value: [] },
      events: { value: [] },
      groups: { value: [] },
      engines: { value: [] },
      works: { value: [] },
      n: { value: 0 },
    }));
    stage.fx.marks.me.renderOrder = 6.1; // rings on the water lie over it
    stage.fx.start(q);
    stage.war.start(q, stage);
    this.kinds = b.kinds_of?.() || b.constructor.KINDS || Object.keys(SHIPS);
    const n = b.px.length;
    this.room(n);
    this.known = new Map(); // shots that fly
    this.last = 0;
    this.wreck = []; // things that swim: men and planks
    this.said = new Set();
    this.ropes = [];
    this.wind = b.wind || { a: 0.6, v: 0.6 };
    // the shapes: first every kind as it is, then shot up, then going down
    const need = new Map();
    for (let i = 0; i < b.n; i++) need.set(b.kind[i] + '/' + b.team[i], [this.kinds[b.kind[i]], this.look(b.owner?.[b.team[i]], b.land || b.w)]);
    this.fleet.wait.length = 0;
    for (const s of ['whole', 'hurt', 'sinking']) for (const [k, l] of need.values()) this.fleet.ask(k, s, l);
    for (let i = 0; i < 64; i++) this.wakes.drop(i);
  }
  room(n) {
    if (this.yaw?.length >= n) return;
    n = max(n, 64);
    const old = this.yaw,
      f = (v = 0) => new Float32Array(n).fill(v);
    if (old) return this.grow(n);
    Object.assign(this, { yaw: f(99), rate: f(), roll: f(), rv: f(), pit: f(), aim: f(), aimOn: f(), aimT: f(-99), spd: f(), turn: f(), dive: f(), soot: f(), state: new Uint8Array(n), sm: f(), sd: f(), fall: f(-1), X: f(), Y: f(), Z: f(), high: f(1), sunkR: f() }); // prettier-ignore
    for (let i = 0; i < n; i++) this.sd[i] = hash(i, 3);
  }
  grow(n) {
    for (const k in this)
      if (this[k] instanceof Float32Array || this[k] instanceof Uint8Array) {
        const a = new this[k].constructor(n * 2);
        a.set(this[k]);
        if (k === 'yaw') a.fill(99, this[k].length);
        if (k === 'fall') a.fill(-1, this[k].length);
        if (k === 'aimT') a.fill(-99, this[k].length);
        if (k === 'high') a.fill(1, this[k].length);
        if (k === 'sd') for (let i = this[k].length; i < a.length; i++) a[i] = hash(i, 3);
        this[k] = a;
      }
  }
  stop() {
    this.b = null;
    this.yaw = null;
    this.boom = []; // blasts still to come belong to that fight
    this.fleet.clear();
    this.fleet.begin();
    this.fleet.end();
    this.wakes.begin();
    this.wakes.end();
    for (const p of this.small()) p.end();
  }
  clear() {
    this.stop();
  }
  // the game goes (stage.leave): nothing of its sea stays for the next one
  leave() {
    for (const q of this.quays || []) if (q.on) this.unport(q);
    for (let i = 0; i < 64; i++) this.trails.drop(i);
    this.arms.clear();
    this.trad.clear();
    this.quays = this.coast = this.spare = this.whose = null;
    this.mt = undefined;
    this.shells = [];
    this.boom = [];
    for (const A of [this.sail, this.trails, this.ball, this.men]) (A.begin?.(), A.end()); // Props have no begin
  }
  choose(g) {
    this.sel = g;
  }
  kind(b, i) {
    return this.kinds?.[b.kind[i]] || 'cog';
  }
  at_man(i) {
    const b = this.b;
    if (!b || !(i < b.n) || b.act[i] >= SINK) return null;
    return { x: this.X[i] + this.off.x, h: this.Y[i] + this.high[i] * 0.4, y: this.Z[i] + this.off.y, yaw: this.yaw[i], s: 3.2, ride: false };
  }

  // ---- what happens
  event(e) {
    const b = this.b,
      F = this.stage.fx,
      W = this.stage.war,
      p = e.p;
    if (!b) return;
    switch (e.e) {
      case 'ship_hit':
        this.hit(e);
        break;
      case 'splash':
        if (p) this.column(p.x, p.z ?? p.y, b.age > 3 ? 1.5 : 0.9);
        break;
      case 'ship_fire':
      case 'blaze': {
        const i = e.e === 'blaze' ? (e.j ?? e.i) : e.i;
        F.burst(this.X[i] ?? p.x, LEVEL + 0.8, this.Z[i] ?? p.y, e.e === 'blaze' ? 1.7 : 0.9);
        break;
      }
      case 'ram': {
        const j = e.j ?? e.i;
        this.rv[j] += (hash(j, b.tick) < 0.5 ? -1 : 1) * 0.5;
        F.splinters(p.x, LEVEL + 0.5, p.y, 14, 0.9, 2.6);
        this.column(p.x, p.y, 1.4);
        F.thud?.(p.x, LEVEL, p.y, 0.25);
        break;
      }
      case 'sink':
        this.sinks(e.i);
        break;
      case 'taken_ship':
        // the men cheer, sparks of gold: whose ship it is now is told by its colours
        for (let k = 0; k < 26; k++) F.p(3, p.x + rr(-1, 1), LEVEL + rr(0.8, 2.4), p.y + rr(-1, 1), 0.03, 0.01, rr(0.6, 1.3), 3, 2.1, 0.6, 1, rr(-1, 1), rr(0.6, 2.4), rr(-1, 1), -2, 0.6); // prettier-ignore
        cue('cheer', p.x, p.y, { side: b.team[e.i], n: 20, won: b.team[e.i] === (b.you ?? 0) });
        break;
      case 'stopped':
      case 'planes_lost':
        if (p) this.air(p.x + this.off.x, LEVEL + rr(4, 6), p.y + this.off.y, 0.8);
        break;
      case 'power':
        if (p) W.rings.add({ x: p.x, z: p.y, life: 1.6, r: (u) => 1 + 11 * (1 - (1 - u) ** 2), a: (u) => 0.8 * (1 - u), w: 0.9, c: e.side === (b.you ?? 0) ? [0.55, 0.85, 1] : [1, 0.36, 0.14] }); // prettier-ignore
        break;
      case 'rally':
        if (p) W.rings.add({ x: p.x, z: p.y, life: 1.5, r: (u) => 1 + 7 * (1 - (1 - u) ** 2), a: (u) => 0.9 * (1 - u * u), w: 1, c: [1, 0.8, 0.34] });
        break;
    }
  }
  // water thrown up where a shot falls
  column(x, z, s = 1) {
    const F = this.stage.fx;
    F.splash(x, LEVEL, z, s);
    for (let i = 0; i < 5 * s; i++)
      F.p(2, x + rr(-0.12, 0.12), LEVEL + 0.1, z + rr(-0.12, 0.12), 0.16 * s, rr(0.4, 0.7) * s, rr(0.7, 1.1), 0.78, 0.85, 0.86, 0.6, rr(-0.2, 0.2), rr(1.4, 3.6) * Math.sqrt(s), rr(-0.2, 0.2), -4.5, 0.4); // prettier-ignore
  }
  // a burst in the air
  air(x, y, z, s = 1) {
    const Q = this.stage.war.blasts;
    Q.light.put(0, x, y, z, 0, 0, 0, 0, 0.25, 2 * s, 2.8 * s, 2.4, 1.2, 0.4, 1);
    for (let i = 0; i < 6; i++)
      Q.smoke.put(
        PUFF,
        x,
        y,
        z,
        0.02,
        rr(-0.7, 0.7),
        rr(-0.3, 0.7),
        rr(-0.7, 0.7),
        rr(1.6, 2.8),
        0.25 * s,
        rr(0.6, 1) * s,
        0.16,
        0.15,
        0.15,
        0.6,
        0,
        1.4,
      );
    Q.last(3);
  }
  hit(e) {
    const b = this.b,
      F = this.stage.fx,
      Q = this.stage.war.blasts,
      i = e.i,
      steel = (SHIPS[this.kinds[b.kind[i]]]?.[1] ?? 1) > 2,
      big = ['shell', 'missile', 'rail', 'lance', 'torpedo', 'planes'].includes(e.kind),
      by = e.by >= 0 && e.by < b.n ? e.by : i,
      a = atan2(this.X[by] - this.X[i], this.Z[by] - this.Z[i]),
      L = MODEL[this.kinds[b.kind[i]]]?.l ?? 4,
      n = e.raked ? 4 : big ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const u = rr(-0.36, 0.36) * L,
        x = this.X[i] + sin(this.yaw[i]) * u + sin(a) * 0.4,
        z = this.Z[i] + cos(this.yaw[i]) * u + cos(a) * 0.4,
        y = LEVEL + rr(0.4, 0.4 + 0.25 * this.high[i]);
      if (e.kind === 'torpedo') {
        this.column(x, z, 2.4);
        Q.light.put(0, x + this.off.x, LEVEL + 0.4, z + this.off.y, 0, 0, 0, 0, 0.3, 3, 4.4, 2, 1.1, 0.5, 1);
      } else if (big) this.shock(x, y, z, e.kind === 'planes' ? 1.25 : e.kind === 'shell' ? 0.8 : 1);
      if (!steel) F.splinters(x, y, z, e.kind === 'bolt' ? 2 : 6, 0.62, 2.3);
      else F.sparks(x, y, z, big ? 9 : 5, 3);
      if (!big && e.kind !== 'bolt') F.p(2, x, y, z, 0.2, 0.9, 1.4, 0.42, 0.38, 0.33, 0.6, rr(-0.3, 0.3), 0.4, rr(-0.3, 0.3), 0, 0.6);
    }
    this.rv[i] += sin(wrap(a - this.yaw[i])) * -(big ? 0.34 : e.kind === 'bolt' ? 0.04 : 0.16);
    if (e.kind === 'planes') this.column(this.X[i] + rr(-2, 2), this.Z[i] + rr(-2, 2), 1.8);
  }
  // a shell that bursts on a ship: fire and black smoke, no earth
  shock(x, y, z, s, land = 0) {
    const Q = this.stage.war.blasts,
      X = x + (land ? 0 : this.off.x),
      Z = z + (land ? 0 : this.off.y);
    Q.light.put(0, X, y + 0.2, Z, 0, 0, 0, 0, 0.32, 3 * s, 4.2 * s, 2.6, 1.2, 0.4, 1);
    for (let i = 0; i < 6; i++) Q.smoke.put(4, X, y, Z, 0, rr(-1.6, 1.6) * s, rr(0.3, 2) * s, rr(-1.6, 1.6) * s, rr(0.4, 0.8), 0.25 * s, rr(0.6, 1) * s, 0.9, 0.12, 0, 0.95, 0, 2.6); // prettier-ignore
    for (let i = 0; i < 6; i++) Q.smoke.put(PUFF, X, y + 0.1, Z, 0.08, rr(-0.5, 0.5) + this.wx * 0.5, rr(0.5, 1.4), rr(-0.5, 0.5) + this.wz * 0.5, rr(2.2, 3.8), 0.3 * s, rr(1, 1.6) * s, 0.09, 0.085, 0.08, 0.72, 0, 0.7); // prettier-ignore
    for (let i = 0; i < 9; i++)
      Q.light.put(SPARK, X, y, Z, 0, rr(-4, 4), rr(1, 6), rr(-4, 4), rr(0.3, 0.7), 0.02, 0.008, 3.4, 1.6, 0.5, 1, -6, 1, 0.05);
    Q.lamp(X, y + 0.5, Z, 1.6 * s, 0, 0.25);
    Q.last(4);
    if (!land) this.stage.fx.thud?.(x, y, z, 0.12 * s);
  }
  sinks(i) {
    const b = this.b,
      F = this.stage.fx;
    if (i === undefined || this.fall[i] >= 0) return;
    this.fall[i] = b.act_t[i] || b.t;
    const L = MODEL[this.kinds[b.kind[i]]]?.l ?? 4,
      wood = SAIL(this.kinds[b.kind[i]]),
      x = this.X[i],
      z = this.Z[i],
      a = this.yaw[i];
    if (!wood) this.shock(x, LEVEL + 0.6, z, 1.7);
    else F.burst(x, LEVEL + 0.6, z, 1.1);
    F.splinters(x, LEVEL + 0.6, z, wood ? 16 : 6, 1, 3);
    F.thud?.(x, LEVEL, z, 0.3);
    cue('sink', x, z, { side: b.team[i] });
    // men and planks stay on the water
    const m = (SHIPS[this.kinds[b.kind[i]]]?.[1] ?? 1) > 5 ? 0 : 7,
      look = ownerLook(b.owner?.[b.team[i]], b.land || b.w);
    for (let k = 0; k < m + (wood ? 6 : 2); k++) {
      const u = rr(-0.45, 0.45) * L,
        v = (rnd() < 0.5 ? -1 : 1) * rr(0.5, 1.6);
      if (this.wreck.length > 200) this.wreck.shift();
      this.wreck.push({
        man: k < m ? 1 : 0,
        x: x + sin(a) * u + cos(a) * v,
        z: z + cos(a) * u - sin(a) * v,
        vx: rr(-0.1, 0.1),
        vz: rr(-0.1, 0.1),
        a: rnd() * TAU,
        s: rr(0.7, 1.25),
        t: b.t + rr(1, 5),
        end: b.t + rr(22, 40),
        c: look.c1,
      });
    }
  }

  // ---- guns
  fire(s, now) {
    const b = this.b,
      i = s.by,
      Q = this.stage.war.blasts,
      kind = this.kinds[b.kind[i]],
      row = SHIPS[kind] || SHIPS.cog,
      o = this.fleet.get(kind, 'whole', this.look(b.owner?.[b.team[i]], b.land || b.w)),
      l = o?.l ?? 4,
      wide = (o?.w ?? 1.2) / 2,
      x = this.X[i],
      z = this.Z[i],
      yaw = this.yaw[i] === 99 ? b.face[i] : this.yaw[i],
      to = atan2(s.to.x - x, s.to.z - z),
      rel = wrap(to - yaw),
      side = sin(rel) >= 0 ? 1 : -1,
      ox = this.off.x,
      oz = this.off.y;
    this.aim[i] = rel;
    this.aimT[i] = b.t;
    const O = { s, k: s.kind, by: i, x0: x, y0: LEVEL + 0.6, z0: z, balls: [] };
    this.known.set(s, O);
    if (s.kind === 'torpedo' || s.kind === 'planes') return;
    const siege = row[2] === 'siege',
      out = (u, v = wide * side) => [x + sin(yaw) * u + cos(yaw) * v, z + cos(yaw) * u - sin(yaw) * v];
    if (s.kind === 'bolt' || s.kind === 'stone') {
      const m = s.kind === 'stone' ? 1 : clamp(Math.round((row[7] || 20) / 9), 2, 5);
      for (let k = 0; k < m; k++) {
        const [X, Z] = out(m > 1 ? ((k + 0.5) / m - 0.5) * l * 0.6 : 0, s.kind === 'stone' ? 0 : undefined);
        O.balls.push([X, LEVEL + 0.8, Z, rr(-0.8, 0.8), rr(-0.8, 0.8), k * 0.05]);
      }
      return;
    }
    if (s.kind === 'missile') {
      const [X, Z] = out(l * 0.1, 0);
      Q.missile(
        X + ox,
        LEVEL + 0.8,
        Z + oz,
        s.to.x + ox,
        LEVEL + 0.7,
        s.to.z + oz,
        clamp(hypot(s.to.x - X, s.to.z - Z) * 0.16, 2.5, 8),
        max(0.4, s.t1 - now),
        0.62,
        0,
      );
      return;
    }
    if (s.kind === 'rail' || s.kind === 'lance') {
      const u = cos(rel) >= 0 ? 0.28 : -0.3,
        [X, Z] = out(l * u, 0);
      Q.laser(X + ox, LEVEL + 0.85, Z + oz, s.to.x + ox, LEVEL + 0.6, s.to.z + oz, s.kind === 'lance' ? 0.75 : 0.22, s.kind === 'lance' ? [1.4, 0.45, 1.7] : [0.35, 0.9, 1.7], s.kind === 'lance' ? 1.5 : 0.8); // prettier-ignore
      if (s.kind === 'rail') Q.muzzle(X + ox, LEVEL + 0.85, Z + oz, sin(to), 0.04, cos(to), 0.8);
      this.rv[i] += sin(rel) * 0.07;
      return;
    }
    // powder: a whole side one after another, and smoke that the wind takes along. From age 4 on a few great guns that turn
    const broad = row[1] < 4 && !siege,
      m = broad ? clamp(Math.round((row[7] || 40) / 16), 2, 6) : siege ? 1 : 2,
      size = broad ? 0.42 : siege ? 0.89 : 0.8;
    for (let k = 0; k < m; k++) {
      const [X, Z] = broad ? out(((k + 0.5) / m - 0.5) * l * 0.66) : out((k ? -0.3 : 0.3) * l * (siege ? 0.4 : 1), 0),
        T = broad ? k * 0.09 + rr(0, 0.05) : k * 0.16,
        dx = broad ? cos(yaw) * side : sin(to),
        dz = broad ? -sin(yaw) * side : cos(to);
      this.boom.push({ t: this.t + T, x: X + dx * (broad ? 0.1 : 0.6) + ox, y: LEVEL + (broad ? 0.42 : 0.8), z: Z + dz * (broad ? 0.1 : 0.6) + oz, dx, dy: siege ? 0.7 : 0.05, dz, s: size, broad }); // prettier-ignore
      O.balls.push([X, LEVEL + 0.6, Z, rr(-1.2, 1.2), rr(-1.2, 1.2), T]);
    }
    this.rv[i] -= side * (broad ? 0.3 : 0.22) * (siege ? 0.3 : 1);
    this.soot[i] = min(0.25, this.soot[i] + 0.01);
  }
  blow(g) {
    const Q = this.stage.war.blasts;
    Q.muzzle(g.x, g.y, g.z, g.dx, g.dy, g.dz, g.s);
    if (g.s < 0.1) return;
    const n = g.broad ? 5 : 8;
    for (let j = 0; j < n; j++) {
      const v = rr(0.6, 2.6);
      Q.smoke.put(PUFF, g.x + g.dx * 0.3, g.y + 0.05, g.z + g.dz * 0.3, 0.03, g.dx * v * 1.6 + this.wx, rr(0.1, 0.42), g.dz * v * 1.6 + this.wz, rr(3.6, 6.4), 0.2, rr(0.8, 1.45), 0.74, 0.73, 0.7, 0.5, 0.01, 1.1); // prettier-ignore
    }
    Q.last(7);
  }
  shots(b, now, dt) {
    const F = this.stage.fx;
    for (const s of b.shots) if (!this.known.has(s) || this.known.get(s).t0 !== s.t0) (this.fire(s, now), (this.known.get(s).t0 = s.t0));
    for (const [s, O] of this.known) {
      const u = (now - s.t0) / max(0.05, s.t1 - s.t0);
      if (u > (s.kind === 'planes' ? 2.1 : 1)) {
        this.known.delete(s);
        continue;
      }
      if (u < 0) continue;
      const tx = s.to.x,
        tz = s.to.z;
      if (s.kind === 'planes') this.squad(s, O, u, now);
      else if (s.kind === 'torpedo') {
        const x = O.x0 + (tx - O.x0) * u,
          z = O.z0 + (tz - O.z0) * u;
        O.d = (O.d || 0) + dt * 26;
        while (O.d > 1) {
          O.d--;
          F.p(
            2,
            x + rr(-0.08, 0.08),
            LEVEL + 0.04,
            z + rr(-0.08, 0.08),
            0.09,
            rr(0.22, 0.34),
            rr(1.4, 2.4),
            0.82,
            0.9,
            0.9,
            0.62,
            rr(-0.05, 0.05),
            0,
            rr(-0.05, 0.05),
            0,
            0.5,
          );
        }
      } else if (O.balls.length) {
        const arc = (s.kind === 'stone' ? 0.2 : s.kind === 'bolt' ? 0.1 : 0.07) * hypot(tx - O.x0, tz - O.z0);
        for (const q of O.balls) {
          const w = clamp((now - s.t0 - q[5]) / max(0.05, s.t1 - s.t0 - q[5]), 0, 1);
          if (w <= 0) continue;
          const x = q[0] + (tx + q[3] - q[0]) * w,
            z = q[2] + (tz + q[4] - q[2]) * w,
            y = q[1] + arc * 4 * w * (1 - w) - 0.2 * w;
          if (s.kind === 'bolt') {
            A3.set(tx + q[3] - q[0], arc * 4 * (1 - 2 * w), tz + q[4] - q[2]).normalize();
            M1.compose(B3.set(x, y, z), Q1.setFromUnitVectors(Z3, A3), S3.set(1.5, 1.5, 0.75));
            this.rope.mat(M1, 0, 0, 0, 0.75, 0.6, 0.42);
          } else {
            this.ball.at(x, y, z, 0, 0, 0, s.kind === 'stone' ? 2.2 : b.age > 3 ? 1.1 : 1, 0, 0, b.age > 2 ? 0.6 : 0);
            if (s.kind === 'stone' && rnd() < dt * 20) F.p(2, x, y, z, 0.1, 0.3, 0.7, 0.6, 0.55, 0.45, 0.25);
          }
        }
      }
    }
    if (this.boom.length) {
      let w = 0;
      for (const g of this.boom)
        if (g.t <= this.t) this.blow(g);
        else this.boom[w++] = g;
      this.boom.length = w;
    }
  }
  // planes: up from the deck, over the enemy, and home
  squad(s, O, u) {
    const b = this.b,
      age = clamp(b.age || 4, 4, 7),
      K = (this.planes[age] ??= new Props(this.scene, planeG(PLANE_AGE[age - 1]), 72, 2)),
      n = min(6, max(2, Math.round(s.n / 3))),
      hx = b.act[s.by] < SINK ? this.X[s.by] : O.x0,
      hz = b.act[s.by] < SINK ? this.Z[s.by] : O.z0,
      back = u > 1,
      w = back ? u - 1 : u,
      [ax, az, bx, bz] = back ? [s.to.x, s.to.z, hx, hz] : [hx, hz, s.to.x, s.to.z],
      L = hypot(bx - ax, bz - az) || 1,
      ux = (bx - ax) / L,
      uz = (bz - az) / L,
      C = ownerLook(b.owner?.[s.team], b.land || b.w).c1;
    if (w > 1) return;
    // home in a wide turn
    const e = 0.01,
      at = (q, o) => (
        (o[0] = ax + (bx - ax) * q + uz * sin(q * PI) * L * (back ? 0.28 : 0.05)),
        (o[1] = az + (bz - az) * q - ux * sin(q * PI) * L * (back ? 0.28 : 0.05)),
        o
      ),
      p = at(w, []),
      q = at(w + e, []),
      yaw = atan2(q[0] - p[0], q[1] - p[1]),
      y = LEVEL + 1 + 5.5 * (back ? 1 - ss(0.6, 1, w) : ss(0, 0.3, w) - 0.35 * ss(0.75, 1, w));
    for (let k = 0; k < n; k++) {
      const r = Math.ceil(k / 2),
        v = (k % 2 ? 1 : -1) * r * 0.95,
        x = p[0] - sin(yaw) * r * 0.95 + cos(yaw) * v,
        z = p[1] - cos(yaw) * r * 0.95 - sin(yaw) * v;
      K.at(
        x + this.off.x,
        y + 0.12 * sin(this.t * 2 + k),
        z + this.off.y,
        0,
        yaw,
        back ? 0.45 * sin(w * PI) : 0,
        1,
        0,
        0,
        0,
        0.35 + C[0],
        0.35 + C[1],
        0.35 + C[2],
      );
    }
    // guns from below
    if (!back && w > 0.55 && rnd() < 0.07) this.air(p[0] + this.off.x + rr(-3, 3), y + rr(-1.4, 1), p[1] + this.off.y + rr(-3, 3), 0.5);
  }

  draw(b, mix, dt) {
    const st = this.stage;
    if (this.b !== b && Object.getPrototypeOf(b) !== this.b) this.start(b, st);
    if (this.b !== b) {
      // fight.js After: the same fight, a copy of its last second
      this.b = b;
      this.quiet = Object.create(b, { shots: { value: [] }, fires: { value: [] }, events: { value: [] }, groups: { value: [] }, engines: { value: [] }, works: { value: [] }, n: { value: 0 } }); // prettier-ignore
    }
    if (st.fx.b !== this.quiet) st.fx.b = st.war.b = this.quiet;
    dt = min(dt, 0.1);
    this.t += dt;
    const F = st.fx,
      now = b.t - (1 - mix) * 0.05,
      off = (this.off = b.off || { x: 0, y: 0 }),
      you = b.you ?? 0,
      T = U.uTime.value,
      A = this.fleet,
      far = st.cam.dist > 95,
      P = F.puffs,
      done = !!b.ended;
    F.off = off;
    this.room(b.px.length);
    this.wx = sin(this.wind.a) * 0.9 * (0.4 + this.wind.v);
    this.wz = cos(this.wind.a) * 0.9 * (0.4 + this.wind.v);
    A.work(b.t < 1.5 ? 40 : 3);
    A.begin(far);
    this.wakes.begin();
    let ships = 0;
    for (let i = 0; i < b.n; i++) {
      let act = b.act[i];
      const k = this.kinds[b.kind[i]],
        x = b.qx[i] + (b.px[i] - b.qx[i]) * mix,
        z = b.qy[i] + (b.py[i] - b.qy[i]) * mix;
      if (this.yaw[i] === 99) {
        this.yaw[i] = b.face[i];
        this.X[i] = x;
        this.Z[i] = z;
      }
      if (act === SINK && this.fall[i] < 0) this.sinks(i);
      if (act === GONE && this.fall[i] < 0 && !done) {
        this.wakes.drop(i);
        continue;
      }
      const down = this.fall[i] >= 0 ? (now - this.fall[i]) / FALL : 0;
      if (down > 1.05) {
        this.wakes.drop(i);
        continue;
      }
      const mv = hypot(x - this.X[i], z - this.Z[i]);
      if (dt > 0) this.spd[i] += (min(9, mv / dt) - this.spd[i]) * min(1, dt * 3);
      this.X[i] = x;
      this.Z[i] = z;
      this.turn[i] += mv * 1.6;
      const dy = wrap(b.face[i] - this.yaw[i]) * (1 - exp(-dt * 6));
      this.yaw[i] += dy;
      if (dt > 0) this.rate[i] += (dy / dt - this.rate[i]) * min(1, dt * 2.5);
      // a ship is a heavy thing on a spring: guns and hits push it over, and it rolls back
      this.rv[i] += (-this.roll[i] * 5.2 - this.rv[i] * 1.15) * dt;
      this.roll[i] = clamp(this.roll[i] + this.rv[i] * dt, -0.5, 0.5);
      const mine = b.team[i] === you,
        deep = b.dived[i] || b.pz[i] < -0.3;
      this.dive[i] += ((deep ? 1 : 0) - this.dive[i]) * min(1, dt * 1.1);
      if (deep && !mine && !b.seen(i, you)) {
        this.wakes.drop(i);
        continue;
      }
      const hull = clamp(b.hull ? b.hull(i) : b.hp[i] / b.top[i], 0, 1),
        // a ship that is shot up stays so in the picture even when it is mended a little
        want = down > 0 ? 2 : hull < 0.55 ? 1 : 0;
      this.state[i] = max(this.state[i], want);
      const state = this.state[i] === 2 ? 'sinking' : this.state[i] ? 'hurt' : 'whole',
        o = A.get(k, state, this.look(b.owner?.[b.team[i]], b.land || b.w));
      if (!o) continue;
      ships++;
      const row = SHIPS[k] || SHIPS.cog,
        q = this.sd[i] * TAU,
        big = 4 / o.l,
        fire = b.burn[i] > b.t ? 1 : 0,
        d = clamp(down, 0, 1),
        s0 = this.sd[i] < 0.5 ? -1 : 1,
        yaw = this.yaw[i],
        wind = SAIL(k) ? sin(wrap(this.wind.a - yaw)) * 0.075 * (0.5 + this.wind.v) : 0;
      this.high[i] = o.high;
      this.sm[i] += ((1 - hull) * 0.7 - this.sm[i]) * min(1, dt);
      let list =
          this.roll[i] +
          clamp(this.rate[i] * (row[1] < 3 ? -0.5 : 0.42), -0.2, 0.2) -
          wind +
          sin(T * 1.05 + q) * 0.035 * big +
          (1 - hull) ** 2 * 0.16 * s0,
        trim = sin(T * 0.83 + q * 2) * 0.022 * big + sin(T * 1.7 + x * 0.3 + z * 0.2) * 0.012,
        y = LEVEL + sin(T * 1.2 + x * 0.35 + z * 0.27) * 0.05 - (1 - hull) * 0.1 * o.high * 0.4;
      if (d > 0) {
        const e = d * d;
        list += s0 * (0.25 * ss(0, 0.3, d) + 1.05 * e);
        trim += (this.sd[i] < 0.62 ? 1 : -1) * 0.62 * ss(0.15, 1, d) * (row[1] > 2 ? 1 : 0.55);
        y -= ss(0.25, 1, d) * (o.high * 0.55 + 1.7);
      }
      y -= this.dive[i] * (0.32 * o.high + 0.12);
      // guns look where they fire for some seconds, then ahead again
      const on = b.t - this.aimT[i] < 7 ? 1 : 0;
      this.aimOn[i] += (on - this.aimOn[i]) * min(1, dt * 3);
      const rowing = k === 'cutter' || k === 'stoneship' ? clamp(this.spd[i] * 0.6, 0.12, 1) * (d ? 0 : 1) : 0;
      this.Y[i] = y;
      const Mx = A.put(
        o,
        x + off.x,
        y,
        z + off.y,
        yaw,
        trim,
        list,
        this.aim[i],
        this.aimOn[i],
        rowing,
        this.sm[i] * 0.55,
        max(this.soot[i], fire * 0.45),
        0,
        this.turn[i],
      );
      if (fire) this.soot[i] = min(0.8, this.soot[i] + dt * 0.05);
      const E = Mx.elements,
        put = (p, f) =>
          f(
            E[0] * p[0] + E[4] * p[1] + E[8] * p[2] + x,
            E[1] * p[0] + E[5] * p[1] + E[9] * p[2] + E[13],
            E[2] * p[0] + E[6] * p[1] + E[10] * p[2] + z,
            p[3],
          );
      if (down <= 0.6 && !deep) this.wakes.put(i, x + off.x, z + off.y, yaw, d ? 0 : this.spd[i], o.l, o.w, LEVEL, o.twin ? 1 : 0);
      else this.wakes.drop(i);
      if (deep && mine) this.wakes.put(i, x + off.x, z + off.y, yaw, this.spd[i] * 0.5, o.l * 0.4, 0.2, LEVEL);
      // ---- fire, smoke, funnels
      if ((fire || (d > 0 && d < 0.75)) && !deep) this.burning(i, o, put, dt, row, d);
      else if (hull < 0.4 && !deep && rnd() < dt * 5) {
        const f = this.spot(i, o, 0);
        put(f, (X, Y, Z) =>
          F.p(2, X, Y + 0.2, Z, 0.2, rr(0.8, 1.4), rr(1.8, 3), 0.1, 0.095, 0.09, 0.5, this.wx * 0.8, rr(0.5, 1), this.wz * 0.8, 0.05, 0.3),
        );
      }
      if (o.stacks.length && !d && !deep && row[1] < 5 && rnd() < dt * (3 + this.spd[i] * 1.6))
        put(o.stacks[(rnd() * o.stacks.length) | 0], (X, Y, Z, s) =>
          F.p(2, X, Y, Z, s * 0.35, s * rr(1.2, 1.9), rr(1.8, 3), 0.17, 0.165, 0.16, 0.42, this.wx * 0.7, rr(0.5, 0.9), this.wz * 0.7, 0.02, 0.3),
        );
      if (U.uNight.value > 0.35 && !deep && !d)
        for (const g of o.lights) put(g, (X, Y, Z, s) => P.put(X, Y, Z, 0.5 + s * 0.3, 0, 0, 0, 0, 1.1, 0.6, 0.25, 0.6));
      // ---- the men on deck, where one sees them: ages 1 to 3
      if (!far && row[1] < 4 && !row[11]?.hidden && !d && !deep) this.deck(b, i, o, put, yaw);
      // whose ship it is, in soft colour on the water, as under soldiers on land
      if (!d && !deep) st.orders.flat.put(x + off.x, LEVEL + 0.01, z + off.y, o.l * 0.78, ...(mine ? [0.2, 0.72, 1] : [1, 0.16, 0.06]), (mine ? 0.26 : 0.4) + 0.4 * U.uNight.value, 6, 0, yaw, 0.62); // prettier-ignore
      if (this.sel === b.group[i] || st.order?.selected?.includes?.(b.group[i])) st.orders.flat.put(x + off.x, LEVEL + 0.02, z + off.y, o.l * 0.62, ...(mine ? [0.45, 0.95, 0.5] : [1, 0.35, 0.2]), 0.5); // prettier-ignore
    }
    this.hooks(b, now, off);
    this.swim(b, now, dt, off);
    this.shots(b, now, dt);
    this.smokes(b);
    A.end();
    this.wakes.end();
    for (const p of this.small()) p.end();
    if (b.wind && (b.age || 1) < 3) this.arrow();
    // the air above, and the picture's own needs
    st.war.draw(this.quiet, dt);
    F.draw(this.quiet, mix, dt);
    this.count(this.fleet, this.wakes, ships);
  }
  count(A, W, ships) {
    let calls = A.calls + (W.n ? 1 : 0),
      tris = A.tris;
    for (const p of this.small())
      if (p.me.visible) {
        calls++;
        tris += (p.me.geometry.attributes.position.count / 3) * p.me.count;
      }
    this.sums = { ships, calls, tris: Math.round(tris) };
  }
  spot(i, o, k) {
    const L = o.flames;
    if (L.length) return L[k % L.length];
    const u = (hash(i, k + 7) - 0.5) * o.l * 0.6;
    return ((this.tmp ??= [0, 0, 0, 0]), (this.tmp[0] = 0), (this.tmp[1] = o.high * 0.25), (this.tmp[2] = u), (this.tmp[3] = 0.5), this.tmp);
  }
  burning(i, o, put, dt, row, d) {
    const F = this.stage.fx,
      P = F.puffs,
      n = max(3, o.flames.length),
      k = d ? 1 - d : 1;
    for (let j = 0; j < n; j++) {
      const f = this.spot(i, o, j),
        z = f[2] + (o.flames.length ? 0 : (j / (n - 1) - 0.5) * o.l * 0.25);
      put([f[0], f[1], z, f[3]], (X, Y, Z, s) => {
        if (Y < LEVEL) return;
        for (let m = 0; m < 3; m++) {
          const a = m * 2.1 + j + i,
            sz = clamp(s * 1.25, 0.45, 1) * (0.75 + 0.25 * sin(this.t * 9 + a * 3)) * k;
          P.put(X + sin(a) * 0.2, Y - 0.05, Z + cos(a) * 0.2, sz, 1, (a * 0.37) % 1, 0, 0, 1, 1, 1, 1);
        }
        P.put(X, Y + 0.3, Z, 1.9 * k, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.5 * k);
        if (rnd() < dt * 9)
          F.p(2, X, Y + 0.5, Z, 0.3, rr(1.1, 2.1), rr(2.6, 4.4), 0.07, 0.065, 0.06, 0.62, this.wx * 0.9, rr(0.8, 1.5), this.wz * 0.9, 0.06, 0.2);
        if (rnd() < dt * 5)
          F.p(7, X, Y + 0.3, Z, 0.022, 0.01, rr(0.8, 1.6), 3.4, 1.2, 0.25, 1, rr(-0.4, 0.4) + this.wx, rr(0.8, 2), rr(-0.4, 0.4) + this.wz, 0.3, 0.2);
      });
    }
    lamps.moving.push({ x: this.X[i] + this.off.x, y: LEVEL + 1.1, z: this.Z[i] + this.off.y, k: 1.4 * k });
  }
  // men: at their places in a fight, over the side when two ships hang together
  deck(b, i, o, put, yaw) {
    const j = b.lock[i],
      n = 6,
      C = ownerLook(b.owner?.[b.team[i]], b.land || b.w).c1,
      T = this.t,
      w = o.w * 0.3,
      up = o.high * 0.16 + 0.1;
    for (let k = 0; k < n; k++) {
      const h = hash(i, k),
        z = ((k + 0.5) / n - 0.5) * o.l * 0.62,
        x = (k % 2 ? 1 : -1) * w * (0.5 + 0.5 * h);
      if (j >= 0) {
        // they jump across, fight there, and more come after them
        const u = (T * 0.45 + h + k * 0.17) % 1,
          a = clamp(u * 1.8 - 0.4, 0, 1),
          X = this.X[i] + (this.X[j] - this.X[i]) * a + sin(yaw) * z,
          Z = this.Z[i] + (this.Z[j] - this.Z[i]) * a + cos(yaw) * z,
          y = LEVEL + up + 0.12 + sin(a * PI) * 0.75;
        this.men.at(X + this.off.x, y, Z + this.off.y, 0.35 * sin(T * 11 + k * 2), atan2(this.X[j] - this.X[i], this.Z[j] - this.Z[i]), 0, 1.25, 0, 0, 0, C[0] * 1.3, C[1] * 1.3, C[2] * 1.3);
      } else put([x, up, z, 0], (X, Y, Z) => this.men.at(X + this.off.x, Y, Z + this.off.y, 0, yaw + (k % 2 ? 1.5 : -1.5) + sin(T * 0.6 + h * 9) * 0.4, 0, 1.15, 0, 0, 0, C[0] * 1.3, C[1] * 1.3, C[2] * 1.3)); // prettier-ignore
    }
  }
  // ropes between ships that hang together, blows on deck
  hooks(b, now, off) {
    const F = this.stage.fx;
    for (let i = 0; i < b.n; i++) {
      const j = b.lock[i];
      if (!(j > i) || b.act[i] >= SINK || b.act[j] >= SINK) continue;
      const dx = this.X[j] - this.X[i],
        dz = this.Z[j] - this.Z[i];
      for (let k = 0; k < 5; k++) {
        const u = (k / 4 - 0.5) * 2.4,
          x = this.X[i] + sin(this.yaw[i]) * u,
          z = this.Z[i] + cos(this.yaw[i]) * u,
          X = this.X[j] + sin(this.yaw[j]) * u * (cos(this.yaw[i] - this.yaw[j]) < 0 ? -1 : 1) * 0.8,
          Z = this.Z[j] + cos(this.yaw[j]) * u * (cos(this.yaw[i] - this.yaw[j]) < 0 ? -1 : 1) * 0.8;
        A3.set(X - x, 0.05, Z - z);
        const l = A3.length();
        M1.compose(B3.set(x + off.x, LEVEL + 0.75, z + off.y), Q1.setFromUnitVectors(Z3, A3.normalize()), S3.set(1, 1, l));
        this.rope.mat(M1);
      }
      if (rnd() < 0.3)
        F.sparks(this.X[i] + dx * rr(0.2, 0.8) + rr(-0.8, 0.8), LEVEL + rr(0.7, 1.1), this.Z[i] + dz * rr(0.2, 0.8) + rr(-0.8, 0.8), 2, 1.4);
    }
  }
  swim(b, now, dt, off) {
    let w = 0;
    for (const p of this.wreck) {
      if (now > p.end) continue;
      this.wreck[w++] = p;
      if (now < p.t) continue;
      p.x += (p.vx + this.wx * 0.05) * dt;
      p.z += (p.vz + this.wz * 0.05) * dt;
      const y = LEVEL + 0.04 * sin(this.t * 1.7 + p.a * 5) - 0.35 * ss(p.end - 3, p.end, now) - 0.3 * (1 - ss(p.t, p.t + 1, now));
      if (p.man) {
        this.men.at(
          p.x + off.x,
          y - 0.24,
          p.z + off.y,
          0.25 + 0.2 * sin(this.t * 4 + p.a),
          p.a,
          0.2 * sin(this.t * 3 + p.a),
          1.25,
          0,
          0,
          0,
          p.c[0],
          p.c[1],
          p.c[2],
        );
        if (rnd() < dt * 0.9)
          this.stage.fx.p(4, p.x, LEVEL + 0.1, p.z, 0.03, 0.01, 0.5, 0.75, 0.83, 0.83, 0.8, rr(-0.5, 0.5), rr(0.6, 1.2), rr(-0.5, 0.5), -5);
      } else this.plank.at(p.x + off.x, y, p.z + off.y, 0.05, p.a, 0.08 * sin(this.t * 2 + p.a), p.s, 0.25, p.a, 0);
    }
    this.wreck.length = w;
  }
  smokes(b) {
    for (const s of b.smokes || [])
      if (!this.said.has(s)) {
        this.said.add(s);
        this.bank(s.p.x + this.off.x, s.p.y + this.off.y, s.r, max(3, s.until - b.t));
      }
  }
  // a bank of smoke that lies on the water
  bank(x, z, r, secs) {
    const Q = this.stage.war.blasts,
      n = Math.round(26 + r * 5);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        q = Math.sqrt((i + 0.5) / n) * r,
        L = rr(4.5, 8.5),
        c = rr(0.5, 0.6);
      Q.smoke.put(PUFF, x + sin(a) * q, LEVEL + rr(0.4, 1.3), z + cos(a) * q, 0.1 + q * 0.08 + rr(0, 2.5), rr(0, 0.25), rr(0.04, 0.16), rr(-0.12, 0.08), L, 1.3, rr(2.4, 3.3), c, c * 1.01, c * 1.03, 0.85, 0, 0.2, 0, max(L, secs - 2)); // prettier-ignore
    }
    Q.last(secs + 7);
  }
  // which way the wind blows: soft darts that drift over the water in the middle of the fight
  arrow() {
    const F = this.stage.orders.flat,
      f = this.stage.cam.focus,
      a = this.wind.a,
      u = (this.t * 0.11) % 1;
    for (let k = 0; k < 3; k++) {
      const s = ((k + u) / 3 - 0.5) * 15,
        r = 0.34 * sin(((k + u) / 3) * PI);
      F.put(f.x + sin(a) * s, LEVEL + 0.02, f.y + cos(a) * s, 2.1, 0.86, 0.94, 1, r, 4, 0, a, 0.07);
      F.put(f.x + sin(a) * (s + 2.5), LEVEL + 0.02, f.y + cos(a) * (s + 2.5), 0.8, 0.86, 0.94, 1, r, 7, 0, a);
    }
  }

  // ================================================================ the land
  land(c, dt, march, { dist = 60 } = {}) {
    if (!c.land.sea) return;
    dt = min(dt, 0.1);
    if (!this.b) this.t += dt;
    this.P = march.puffs;
    this.wx ??= 0.4;
    this.wz ??= -0.2;
    const A = this.sail,
      far = dist > 95;
    A.work(4);
    A.begin(far);
    this.trails.begin();
    // march.js leaves out every other picture when all is calm: its lists stand, and what can be clicked is told once
    this.tell = march.t !== this.mt;
    let ships = 0;
    if (dist < 420) {
      this.harbours(c, dt, dist);
      for (const [a, s, d] of march.fleets) ships += this.one_fleet(c, a, s, d, dt, march);
      for (const k of march.traders) ships += this.one_trader(c, k, dt, march);
    }
    this.mt = march.t;
    for (const [id, s] of this.arms) if (s.at !== this.t) (this.free(s.slots), this.free(s.boat || []), this.arms.delete(id));
    for (const [id, s] of this.trad) if (s.at !== this.t) (this.free([s.slot]), this.trad.delete(id));
    A.end();
    this.trails.end();
    this.told(c, dt);
    if (!this.b) {
      this.ball.end();
      this.men.end();
      this.count(A, this.trails, ships);
    }
  }
  free(L) {
    for (const n of L)
      if (n >= 0) {
        this.trails.drop(n);
        (this.spare ??= []).push(n);
      }
  }
  take() {
    this.spare ??= Array.from({ length: 64 }, (_, i) => 63 - i);
    return this.spare.pop() ?? -1;
  }
  wet(c, x, y) {
    const t = c.land.tile({ x, y });
    return t >= 0 && water(c.land, t);
  }
  // Which ships stand for a fleet: up to six, the great ones first, every kind at least once
  few(L) {
    const n = Math.min(6, L.n),
      out = [];
    for (const [k] of L.kinds) if (out.length < n) out.push(k);
    for (let i = 0; out.length < n; i = (i + 1) % L.kinds.length) {
      const [k, m] = L.kinds[i];
      if (out.filter((q) => q === k).length < m) out.push(k);
      else if (L.kinds.every(([q, r]) => out.filter((z) => z === q).length >= r)) break;
    }
    return out.sort((a, b) => (MODEL[b]?.l || 0) - (MODEL[a]?.l || 0));
  }
  one_fleet(c, a, s, d, dt, march) {
    const L = Fleet.fleet_look(c, a);
    if (!L.n) return 0;
    let S = this.arms.get(a.id);
    if (!S) this.arms.set(a.id, (S = { yaw: L.face || s.yaw, slots: [], P: [], v: 0, next: 0 }));
    S.at = this.t;
    const list = this.few(L),
      look = this.look(a.owner, c.land),
      size = clamp(d / 62, 1, 2.2),
      T = U.uTime.value,
      sail = L.does === 'sail',
      goal = sail ? s.yaw : L.does === 'lie' ? S.yaw : S.yaw;
    S.yaw += wrap(goal - S.yaw) * (1 - exp(-dt * 1.5));
    const pl = L.at && c.places.get(L.at),
      to = pl ? atan2(pl.p.x - s.x, pl.p.y - s.y) : S.yaw,
      block = L.does === 'blockade' || L.does === 'bombard';
    let n = 0;
    // a fleet at its own quay lies off it, clear of the ships that are tied up; on its way out it falls in with its path
    if (!block)
      for (const h of this.quays || []) {
        const off = h.on ? 9 * (1 - ss(3, 11, hypot(h.sea.x - s.x, h.sea.y - s.y))) : 0;
        if (off <= 0 || !this.wet(c, s.x + sin(h.a) * off, s.y + cos(h.a) * off)) continue;
        s = { x: s.x + sin(h.a) * off, y: s.y + cos(h.a) * off, yaw: s.yaw };
        break;
      }
    list.forEach((k, i) => {
      // sailing: an arrowhead. Before a harbour: a line across its mouth, sailing up and down
      const r = Math.ceil(i / 2),
        e = i % 2 ? 1 : -1;
      let u = -r * 4.3 * size,
        v = e * r * 3.1 * size,
        yaw = S.yaw,
        x,
        y;
      if (block) {
        const w = sin(T * 0.16 + i * 0.4) * 2.2;
        v = (i - (list.length - 1) / 2) * 4.8 * size + w;
        u = (i % 2) * 1.8 * size;
        yaw = to + (PI / 2) * (cos(T * 0.16 + i * 0.4) >= 0 ? 1 : -1);
        x = s.x - sin(to) * u + cos(to) * v;
        y = s.y - cos(to) * u - sin(to) * v;
      } else {
        x = s.x + sin(yaw) * u + cos(yaw) * v;
        y = s.y + cos(yaw) * u - sin(yaw) * v;
        if (!sail) yaw += 0.12 * sin(T * 0.2 + i * 2);
      }
      // never on dry land: nearer to the middle until there is water
      for (let j = 0; j < 4 && !this.wet(c, x, y); j++) ((x = s.x + (x - s.x) * 0.62), (y = s.y + (y - s.y) * 0.62));
      if (i && !this.wet(c, x, y)) return;
      const p = (S.P[i] ??= { x, y, yaw, v: 0 });
      if (hypot(p.x - x, p.y - y) > 14 * size) ((p.x = x), (p.y = y), (p.yaw = yaw));
      const X = p.x,
        Y = p.y,
        f = 1 - exp(-dt * 2.2);
      p.x += (x - X) * f;
      p.y += (y - Y) * f;
      if (dt > 0) p.v += (min(5, hypot(p.x - X, p.y - Y) / dt) - p.v) * min(1, dt * 2);
      p.yaw += wrap(yaw - p.yaw) * (1 - exp(-dt * 1.3));
      n += this.ship(c, k, L.hull < 0.55 ? 'hurt' : 'whole', look, p, size, i + a.id * 7, (S.slots[i] ??= this.take()), 1 - L.hull);
      if (this.stage.order?.army === a.id) this.stage.orders.flat.put(p.x, LEVEL + 0.02, p.y, (MODEL[k]?.l || 4) * 0.6 * size, 0.45, 0.95, 0.5, 0.6);
      if (block && L.does === 'bombard' && this.t > (p.shot ||= this.t + rr(0, 4)) && d < 260) {
        p.shot = this.t + rr(3, 6);
        this.thunder(p.x, p.y, to, size, SHIPS[k]?.[1] ?? 1);
        if (pl) this.lob(c, p, pl, SHIPS[k]?.[1] ?? 1, size);
      }
    });
    while (S.slots.length > list.length) this.free([S.slots.pop()]);
    if (L.does === 'land' && pl) this.boats(c, a, S, s, pl, size, look);
    else if (S.boat) (this.free(S.boat), (S.boat = null));
    const R = list.length > 1 ? 4.4 * size : 2.8 * size;
    if (this.tell)
      march.where.push({ army: a.id, x: s.x - sin(S.yaw) * (block ? 0 : R * 0.5), y: LEVEL + 1, z: s.y - cos(S.yaw) * (block ? 0 : R * 0.5), r: R });
    return n;
  }
  ship(c, k, state, look, p, size, seed, slot, hurt = 0) {
    const o = this.sail.get(k, state, look);
    if (!o) return 0;
    const T = U.uTime.value,
      q = hash(seed, 5) * TAU,
      sails = SAIL(k) || k === 'fisher' || k === 'trader1' || k === 'trader2',
      y = LEVEL + 0.04 * sin(T * 1.2 + q) - hurt * 0.1;
    this.sail.put(o, p.x, y, p.y, p.yaw, sin(T * 0.83 + q) * 0.025, sin(T + q) * 0.045 + (sails ? 0.05 : 0) + hurt * 0.1, 0, 0, p.v > 0.3 ? 0.8 : 0, hurt * 0.4, 0, 0, T * p.v, size); // prettier-ignore
    this.trails.put(slot, p.x, p.y, p.yaw, p.v, o.l * size, o.w * size, LEVEL, o.twin ? 1 : 0);
    if (this.P && o.stacks.length && !this.sail.far)
      for (let j = 0; j < 4; j++) {
        const f = (j / 4 + T * 0.16 + q) % 1,
          g = o.stacks[0];
        this.P.put(p.x + sin(p.yaw) * g[2] * size + f * 1.7 * this.wx, y + g[1] * size + f * 1.5, p.y + cos(p.yaw) * g[2] * size + f * 1.7 * this.wz, (0.2 + f * 0.8) * size, 2, (q + j * 0.27) % 1, f, j, 0.2, 0.195, 0.19, 0.42 * (1 - f) * min(1, f * 7)); // prettier-ignore
      }
    if (this.P && U.uNight.value > 0.35) for (const g of o.lights) this.P.put(p.x + sin(p.yaw) * g[2] * size, y + g[1] * size, p.y + cos(p.yaw) * g[2] * size, 0.7 * size, 0, 0, 0, 0, 1.1, 0.6, 0.25, 0.7); // prettier-ignore
    return 1;
  }
  thunder(x, y, a, s, age) {
    const Q = this.stage.war.blasts;
    if (age > 1) Q.muzzle(x + sin(a), LEVEL + 0.8 * s, y + cos(a), sin(a), 0.5, cos(a), 0.89);
    Q.last(4);
  }
  // a shell from a ship to somewhere in the town
  lob(c, p, pl, age, size) {
    const r = min(9, pl.r || 8),
      a = rnd() * TAU,
      q = Math.sqrt(rnd()) * r;
    (this.shells ??= []).push({ x: p.x, z: p.y, X: pl.p.x + sin(a) * q, Z: pl.p.y + cos(a) * q, t: 0, T: age > 4 ? 1.4 : 2.1, s: size, age });
  }
  // rowing boats between the ships and the beach
  boats(c, a, S, s, pl, size, look) {
    if (!S.beach) {
      const L = shores_of(c.land, pl),
        b = L.find((q) => q.id === a.order?.beach) || L[0];
      if (!b) return;
      S.beach = b.p;
    }
    const T = U.uTime.value;
    for (let i = 0; i < 4; i++) {
      const u = (T * 0.05 + i * 0.25) % 1,
        w = u < 0.5 ? u * 2 : 2 - u * 2,
        v = (i - 1.5) * 3,
        dx = S.beach.x - s.x,
        dy = S.beach.y - s.y,
        l = hypot(dx, dy) || 1,
        yaw = atan2(dx, dy) + (u < 0.5 ? 0 : PI),
        p = { x: s.x + dx * w * 0.94 - (dy / l) * v, y: s.y + dy * w * 0.94 + (dx / l) * v, yaw, v: 1.6 };
      if (!this.wet(c, p.x, p.y)) continue;
      const sl = (S.boat ??= [])[i] ?? (S.boat[i] = this.take());
      this.ship(c, 'barge', 'whole', look, p, 0.8 * min(1.6, size), i * 9, sl);
    }
  }
  one_trader(c, g, dt, march) {
    const id = g.id;
    let s = this.trad.get(id);
    if (!s) this.trad.set(id, (s = { x: g.p.x, y: g.p.y, yaw: 0, v: 0, slot: this.take(), new: 1 }));
    s.at = this.t;
    const X = s.x,
      Y = s.y,
      to = g.path?.[0],
      f = hypot(g.p.x - X, g.p.y - Y) > 12 ? 1 : 1 - exp(-dt * 6);
    s.x += (g.p.x - X) * f;
    s.y += (g.p.y - Y) * f;
    const mv = hypot(s.x - X, s.y - Y);
    if (dt > 0) s.v += (min(5, mv / dt) - s.v) * min(1, dt * 3);
    const a = mv > 0.003 ? atan2(s.x - X, s.y - Y) : to ? atan2(to.x - s.x, to.y - s.y) : s.yaw;
    s.yaw += s.new ? a : wrap(a - s.yaw) * (1 - exp(-dt * 2.5));
    s.new = 0;
    const e = this.stage.cam.camera.position,
      d = hypot(s.x - e.x, e.y, s.y - e.z),
      size = clamp(d / 75, 1, 2),
      age = c.lords?.get(g.owner)?.tech?.age ?? c.you?.tech?.age ?? 1;
    if (this.tell) march.where.push({ cart: id, x: s.x, y: LEVEL + 0.8, z: s.y, r: 1.8 * size });
    if (d > 260) return 0;
    return this.ship(c, trader(age), 'whole', this.look(g.owner || '', c.land), s, size, id * 3, s.slot);
  }

  // ---- harbours: a dock at every quay, a yard where ships are built, the ships that lie there
  harbours(c, dt, dist) {
    const L = (this.coast ??= new WeakMap()),
      land = c.land;
    let list = L.get(land);
    if (!list) L.set(land, (list = [...land.places.values()].filter((q) => q.coast).map((q) => ({ id: q.id, t: -1 }))));
    if (!list.length) return;
    this.quays = list;
    // one place is asked anew in a picture, those near the eye first of all
    this.turn_p = ((this.turn_p || 0) + 1) % list.length;
    const f = this.stage.cam.focus,
      reach = dist * 1.6 + 40;
    let asked = 0;
    for (let i = 0; i < list.length; i++) {
      const q = list[i],
        pl = c.places.get(q.id);
      if (!pl || hypot(pl.p.x - f.x, pl.p.y - f.y) > reach) {
        if (q.on) this.unport(q);
        continue;
      }
      if (q.t < 0 || (this.t - q.t > 2 && !asked)) {
        asked++;
        q.t = this.t;
        this.port(c, pl, q);
      }
      if (!q.on) continue;
      const T = U.uTime.value;
      for (const g of q.lie) this.ship(c, g.k, g.st, g.look, g, g.size, g.n, -1, g.hurt);
      for (const g of q.nets) {
        const a = T * 0.05 + g.n,
          x = q.sea.x + cos(a) * g.r,
          y = q.sea.y + sin(a) * g.r;
        if (this.wet(c, x, y) && !q.shut)
          this.ship(c, 'fisher', 'whole', g.look, { x, y, yaw: -a, v: 0.05 * g.r }, 1, g.n * 31, (g.slot ??= this.take()));
      }
    }
  }
  unport(q) {
    for (const m of q.on) (this.scene.remove(m), m.geometry.dispose(), m.dispose());
    q.on = null;
    q.t = -1;
    for (const g of q.nets || []) if (g.slot !== undefined) this.free([g.slot]);
  }
  port(c, pl, q) {
    const H = Fleet.harbour_look
      ? Fleet.harbour_look(c, pl)
      : { here: harbour_of(c, pl), ships: pl.ships || {}, dock: pl.dock || [], yards: 0, hull: pl.hull ?? 1 };
    if (!H.here) {
      if (q.on) this.unport(q);
      return;
    }
    const age = clamp(c.lords.get(pl.owner)?.tech?.age ?? (pl.owner === 'you' ? c.you?.tech?.age : 1) ?? 1, 1, 7),
      name = ['medieval', 'gunpowder', 'industrial', 'worldwar', 'modern', 'future', 'space'][age - 1],
      hx = this.look(pl.owner, c.land),
      key = [H.here.p.x, H.here.p.y, age, hx.a, H.yards > 0].join();
    q.sea = H.here.sea;
    q.shut = !!H.shut;
    if (q.key !== key || !q.on) {
      if (q.on) this.unport(q);
      q.t = this.t;
      q.key = key;
      q.on = [];
      const a = atan2(q.sea.x - H.here.p.x, q.sea.y - H.here.p.y);
      // the edge of the water between the quay and the ships
      let e = 0;
      while (e < 16 && !this.wet(c, H.here.p.x + sin(a) * e, H.here.p.y + cos(a) * e)) e += 0.5;
      const x = H.here.p.x + sin(a) * e,
        y = H.here.p.y + cos(a) * e;
      Object.assign(q, { x, y, a });
      this.stand(q, 'dock_' + name, x, y, a, hx);
      if (H.yards) {
        // the yard beside it, where the shore runs on
        for (const v of [9, -9, 12, -12]) {
          const X = x + cos(a) * v,
            Y = y - sin(a) * v;
          let g = null;
          for (let u = -6; u <= 6 && g === null; u += 0.5) if (this.wet(c, X + sin(a) * u, Y + cos(a) * u)) g = u;
          if (g === null || g === -6 || c.land.place_at?.({ x: X, y: Y })?.id === undefined) continue;
          q.yard = { x: X + sin(a) * g, y: Y + cos(a) * g };
          this.stand(q, 'yard_' + name, q.yard.x, q.yard.y, a, hx);
          break;
        }
      }
      const own = this.look(pl.owner, c.land);
      q.nets = [0, 1].map((n) => ({ n: n * 2.4 + hash(pl.p.x, n), r: 6 + n * 4, look: own }));
    }
    // ships that lie here, and the one on the slip
    q.lie = [];
    const kinds = Object.entries(H.ships).filter(([k, n]) => n > 0 && SHIPS[k]),
      L = kinds.length ? this.few({ n: kinds.reduce((s, [, n]) => s + n, 0), kinds: kinds.sort((u, v) => SHIPS[v[0]][10] - SHIPS[u[0]][10]) }) : [];
    L.forEach((k, i) => {
      const v = (Math.ceil(i / 2) * (i % 2 ? 1 : -1) + 0.5) * 3.6,
        x = q.sea.x + cos(q.a) * v,
        y = q.sea.y - sin(q.a) * v;
      if (this.wet(c, x, y))
        q.lie.push({
          k,
          st: H.hull < 0.55 ? 'hurt' : 'whole',
          look: hx,
          x,
          y,
          yaw: q.a + (i % 2 ? 0.1 : -0.08),
          v: 0,
          size: 1,
          n: i + pl.p.x,
          hurt: 1 - H.hull,
        });
    });
    const j = H.dock[0];
    if (j && q.yard) {
      const u = clamp(1 - j.t / (j.of || 1), 0, 1);
      q.lie.push({ k: j.kind, st: u < 0.8 ? 'sinking' : 'whole', look: hx, x: q.yard.x + sin(q.a) * 2, y: q.yard.y + cos(q.a) * 2, yaw: q.a, v: 0, size: 0.72 + 0.28 * u, n: 3, hurt: 0 }); // prettier-ignore
    }
  }
  stand(q, id, x, y, a, look) {
    const S = HARBOURS[id];
    if (!S) return;
    const m = S.make('whole', { c1: look.a, c2: look.b }),
      l = [m.body];
    for (const p of m.parts) {
      if (p.ry) p.geo.rotateY(p.ry);
      p.geo.translate(...p.at);
      l.push(p.geo);
    }
    m.far.dispose();
    for (const g of l) {
      g.setAttribute('iT', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4));
      const me = new THREE.InstancedMesh(g, this.sail.skin, 1);
      g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
      g.setAttribute('iU', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
      M1.compose(B3.set(x, LEVEL + 0.35, y), Q1.setFromAxisAngle(A3.set(0, 1, 0), a), S3.set(1, 1, 1));
      me.setMatrixAt(0, M1);
      me.cast = 2;
      me.frustumCulled = false;
      this.scene.add(me);
      q.on.push(me);
    }
  }
  // ---- what the rules say happened out there: c.shown, each once
  told(c, dt) {
    const Q = this.stage.war.blasts;
    if (this.whose !== c) {
      this.whose = c;
      this.lastN = shown_since(c, 1e9, () => {});
    }
    this.lastN = shown_since(c, this.lastN, (e) => {
      if (e.e === 'sink') this.shock(e.x, LEVEL + 0.5, e.y, 1.6, 1);
      else if (e.e === 'board')
        for (let i = 0; i < 8; i++) Q.light.put(SPARK, e.x, LEVEL + 1, e.y, 0, rr(-2, 2), rr(1, 4), rr(-2, 2), rr(0.4, 0.9), 0.05, 0.02, 3, 2, 0.6, 1, -5, 1, 0.05); // prettier-ignore
      else if (e.e === 'strike' && this.wet(c, e.x, e.y))
        for (let i = 0; i < min(4, e.n || 1); i++) this.shock(e.x + rr(-3, 3), LEVEL + 0.5, e.y + rr(-3, 3), 0.8, 1);
      else if (e.e === 'launch' && !c.air?.missions?.some((m) => m.p0.x === e.x && m.p0.y === e.y)) Q.muzzle(e.x, max(c.land.height(e), LEVEL) + 2.4, e.y, sin(e.a || 0), 0.25, cos(e.a || 0), 0.89);
      Q.last(5);
    });
    if (this.shells?.length) {
      let w = 0;
      for (const g of this.shells) {
        g.t += dt;
        const u = g.t / g.T,
          h = c.land.height({ x: g.X, y: g.Z });
        if (u >= 1) {
          Q.shell(g.X, h + 0.2, g.Z, 0.75);
          continue;
        }
        this.shells[w++] = g;
        const arc = hypot(g.X - g.x, g.Z - g.z) * 0.22,
          y = LEVEL + 1 + (h - LEVEL) * u + arc * 4 * u * (1 - u);
        this.ball.at(g.x + (g.X - g.x) * u, y, g.z + (g.Z - g.z) * u, 0, 0, 0, 2.4 * g.s, 0, 0, g.age > 1 ? 0.7 : 0);
      }
      this.shells.length = w;
    }
  }
}
