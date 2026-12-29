// What the newer works do in a fight: oil that pours and steams, a ditch in flames, a camp that burns, dust where sappers dig, leaves where men jump out of a wood.
// And what the full game adds (war.md 14): dust behind a charge, the crash, a line that breaks, a rally, volleys, shells, smoke, pinned men, earth banks, strikes that are coming.
// class WarFx: new WarFx(scene, fx) · start(battle, stage) · event(e) for each battle event · draw(battle, dt) before fx.draw · since(piece id): seconds since its pot was tipped · rest(stage, dt): once a picture, also without a fight: smoke that is left, and the scars
import { U, DECL, lamps } from './gl.js';
import { Props, link, ownerLook, warm } from './fx.js';
import { cue, hold } from './fight.js';
import { Blasts } from './kits/blasts.js';
import { KIT as AIR } from './kits/air.js';
import { kitMat } from './kits/machines.js';
import { Scars, CRATER, SCORCH, MUD } from './scars.js';
import { WEAP_IDS } from '../sim/armies.js';
import { part, M } from './models.js';
import * as THREE from 'three';
import { gateOf } from './war_kit.js';
import { tentG, trimG } from './march.js';
import { Tents, camp_style } from './tents.js';
import { era_for } from './late_things.js';
import { Ruin } from './ruin.js';
import { model_of } from './sky_view.js';
import { WarMachines } from './machine_kinds.js';
const PI = Math.PI,
  rnd = Math.random,
  rr = (a, b) => a + (b - a) * rnd(),
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  frac = (x) => x - Math.floor(x),
  hash = (a, b = 0) => {
    const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
// kinds of picture in blasts.js
const GLOW = 0,
  PUFF = 2,
  SPARK = 3,
  TONGUE = 5,
  RUN = 2,
  FLEE = 9,
  DIE = 10,
  MOST = 90; // puffs of gun smoke a second, all guns together

// Rings on the ground that follow the hills: a rally, a strike that is coming. All in one draw call.
const SEG = 72,
  RINGS = 8;
class Rings {
  constructor(root) {
    const n = RINGS * (SEG + 1) * 2,
      I = [];
    for (let r = 0; r < RINGS; r++)
      for (let i = 0; i < SEG; i++) {
        const a = (r * (SEG + 1) + i) * 2;
        I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    const g = (this.g = new THREE.BufferGeometry());
    this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.c = new THREE.BufferAttribute(new Float32Array(n * 4), 4);
    this.u = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    g.setAttribute('position', this.p);
    g.setAttribute('tint', this.c);
    g.setAttribute('uv', this.u);
    g.setIndex(I);
    this.me = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -8,
        uniforms: U,
        vertexShader: `${DECL} in vec4 tint; out vec4 c; out vec2 q; void main(){ c=tint; q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        // q.x across, 0 inside to 1 outside · q.y more than 0: broken into so many strokes
        fragmentShader: `${DECL} in vec4 c; in vec2 q; out vec4 o; void main(){ float e=abs(q.x*2.-1.),f=smoothstep(1.,.45,e)*.9+smoothstep(.35,.0,e)*.35; if(q.y>0.) f*=smoothstep(.28,.34,abs(fract(q.y)-.5)+.0); o=vec4(c.rgb*(1.+.7*uNight),min(1.,f*c.a)); if(o.a<.01) discard; }`,
      }),
    );
    this.me.frustumCulled = false;
    this.me.renderOrder = 3;
    this.me.visible = false;
    g.setDrawRange(0, 0);
    root.add(this.me);
    warm(this.me, (k) => g.setDrawRange(0, k * 3));
    this.L = [];
  }
  // o: x, z, life, r(u) and a(u) for u 0..1, w how wide, c colour, cut how many strokes, turn
  add(o) {
    if (this.L.length >= RINGS) this.L.shift();
    this.L.push({ t: 0, w: 0.5, cut: 0, turn: 0, ...o });
  }
  draw(dt, h) {
    const L = this.L;
    if (!L.length) {
      if (!this.me.cold) this.me.visible = false;
      return;
    }
    let n = 0;
    for (const o of L) if ((o.t += dt) < o.life) L[n++] = o;
    L.length = n;
    const P = this.p.array,
      C = this.c.array,
      T = this.u.array;
    let v = 0;
    for (const o of L) {
      const u = o.t / o.life,
        r = o.r(u),
        al = o.a(u),
        w = o.w;
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * PI * 2,
          s = Math.sin(a),
          c = Math.cos(a);
        for (let k = 0; k < 2; k++) {
          const q = Math.max(0, r + (k - 0.5) * w),
            x = o.x + s * q,
            z = o.z + c * q;
          P[v * 3] = x;
          P[v * 3 + 1] = h(x, z) + 0.09;
          P[v * 3 + 2] = z;
          C[v * 4] = o.c[0];
          C[v * 4 + 1] = o.c[1];
          C[v * 4 + 2] = o.c[2];
          C[v * 4 + 3] = al;
          T[v * 2] = k;
          T[v * 2 + 1] = o.cut ? (i / SEG) * o.cut + 1 + o.turn * u : 0;
          v++;
        }
      }
    }
    this.g.setDrawRange(0, n * SEG * 6);
    this.me.visible = this.me.busy = n > 0;
    this.p.needsUpdate = this.c.needsUpdate = this.u.needsUpdate = true;
  }
  clear() {
    this.L.length = 0;
    if (!this.me.cold) this.me.visible = false;
  }
}
const YOURS = [0.55, 0.85, 1],
  THEIRS = [1, 0.36, 0.14],
  GOLD = [1, 0.8, 0.34];
// a low bank of dug earth, one tile long along x, the steep side toward +z
const bankG = () => {
  const g = new THREE.CylinderGeometry(0.34, 0.5, 1, 9, 5, false);
  g.rotateZ(PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.16 * Math.sin(p.getX(i) * 11 + p.getZ(i) * 7) + 0.1 * Math.sin(p.getX(i) * 23);
    p.setY(i, Math.max(-0.1, p.getY(i) * 0.62 * k));
    p.setZ(i, p.getZ(i) * (0.9 + 0.1 * k));
  }
  g.computeVertexNormals();
  return M([part(g, '#7a5a3a|7', [0, 0, 0], [0, 0, 0], [1, 1, 1], 0.05)]);
};

export class WarFx {
  constructor(scene, fx) {
    this.fx = fx;
    this.blasts = new Blasts(scene, { height: (x, z) => fx.h(x - fx.off.x, z - fx.off.y) });
    this.scars = fx.scars = new Scars(scene);
    // burnt spots of explosions stay as scars instead
    const m = this.blasts.marks;
    scene.remove(m.me);
    m.g.dispose();
    m.me.material.dispose();
    this.blasts.marks = { ...m, clear() {}, put: (x, y, z, r) => fx.scar(SCORCH, x - fx.off.x, z - fx.off.y, r, 0.9) };
    this.big = 1; // how much bigger things are drawn because the eye is far away
    this.cold = 3; // pictures in which everything is drawn once unseen, so that the first explosion does not stop the game
    this.rings = new Rings(fx.root);
    this.banks = new Props(fx.root, bankG(), 200);
    this.tents = new Props(fx.root, tentG(), 40);
    this.trims = new Props(fx.root, trimG(), 40);
    this.late = new Tents(fx.root, 40, 4);
    this.ruin = new Ruin(fx);
    this.guns = new WarMachines(this);
    this.clear();
  }
  clear() {
    this.ruin.clear();
    this.t = 0;
    this.pours = new Map();
    this.lit = new Map();
    this.run = [];
    this.b = null;
    this.camp = null;
    this.rush = new Map();
    this.gone = [];
    this.fronts = [];
    this.soon = [];
    for (const p of this.sky || []) this.fx.root.remove(p.m);
    this.sky = [];
    this.air ??= new Map();
    this.wave = [];
    this.dead = new Map();
    this.puffs = MOST;
    this.rings.clear();
    this.tents.end();
    this.trims.end();
    this.late.end();
    this.banks.end();
  }
  start(b, stage) {
    this.clear();
    this.b = b;
    this.stage = stage || this.stage;
    this.guns.start(b);
    // the machines that may come over are cut while the fight is set up, not when they fly in
    if ((this.stage?.c?.age_of?.('you') || 1) > 3) for (const s of [0, 1]) for (const r of ['strike', 'bomber']) this.plane('', r, s);
    const off = b.off || { x: 0, y: 0 };
    if (b.owner && b.home && b.door && (b.you ?? 0) === 0) stage?.ring?.({ x: b.door.x + off.x, y: b.door.y + off.y }, 12, 50);
  }
  since(id) {
    const p = this.pours.get(id);
    return p === undefined ? -1 : this.t - p;
  }
  // where the lip of a pot is
  lip(q) {
    const w = this.fx.w,
      g = q && gateOf(q, w);
    if (!g) return { x: q?.p.x || 0, y: this.fx.h(q?.p.x || 0, q?.p.y || 0) + 1.2, z: q?.p.y || 0, a: q?.angle || 0 };
    const k = g.d / 2 + 0.05,
      a = g.angle;
    return { x: g.p.x + Math.sin(a) * k, y: w.height(g.p) + g.h + 1.4, z: g.p.y + Math.cos(a) * k, a };
  }
  event(e) {
    this.ruin.event(e);
    this.guns.event(e);
    const F = this.fx,
      p = e.p;
    if (e.e === 'flyby') this.cross(e);
    if (!p) return;
    const x = p.x,
      z = p.z ?? p.y,
      y = F.h(x, z);
    switch (e.e) {
      case 'pour': {
        const q = F.w?.pieces?.get?.(e.id),
          L = this.lip(q || { p: { x, y: z }, angle: 0 }),
          to = e.to || { x: L.x + Math.sin(L.a) * 1.6, y: L.z + Math.cos(L.a) * 1.6 },
          tz = to.z ?? to.y;
        this.pours.set(e.id, this.t);
        this.run.push({ t: -0.35, L, x: to.x, z: tz, r: e.r || 2.2, h: F.h(to.x, tz), m: 0 });
        break;
      }
      case 'ditch': {
        const q = F.w?.pieces?.get?.(e.id);
        this.lit.set(e.id, this.t);
        F.burst(x, y + 0.2, z, 1.1);
        if (q) F.marks.put(x, y, z, 1.8, 0, 0.9);
        break;
      }
      case 'stakes':
        F.dust(x, y + 0.2, z, 4, 0.7);
        F.splinters(x, y + 0.5, z, 5, 0.5, 1.8);
        break;
      case 'ambush':
      case 'wake':
        for (let i = 0; i < (e.e === 'wake' ? 4 : 16); i++) {
          const a = rnd() * 6.28,
            q = rnd() * 4;
          F.p(
            2,
            x + Math.sin(a) * q,
            y + rr(0.2, 1.4),
            z + Math.cos(a) * q,
            0.05,
            rr(0.1, 0.2),
            rr(0.9, 1.8),
            0.2,
            0.27,
            0.08,
            0.8,
            Math.sin(a) * 1.4,
            rr(0.6, 1.8),
            Math.cos(a) * 1.4,
            -1.6,
            1.2,
          );
        }
        F.dust(x, y, z, 6, 0.8);
        break;
      case 'sap':
        if (e.engine) F.sparks(x, y + 0.6, z, 3, 1.2);
        else {
          F.dust(x, y + 0.1, z, 3, 0.6, [0.36, 0.27, 0.17]);
          F.chips(x, y + 0.2, z, 3, 0.07, 1.8, { c: [0.3, 0.22, 0.13] });
        }
        break;
      case 'burn':
        F.sparks(x, y + 0.6, z, 8, 2);
        break;
      case 'charge':
        this.rush.set(e.group, this.t + 9);
        break;
      case 'crash_in':
        if (e.to !== undefined) this.crash(e);
        break;
      case 'balk':
        this.shy(this.b?.groups[e.group], 0.3);
        break;
      case 'line_break':
        this.snap(e);
        break;
      case 'rally':
        this.rally(e, x, z);
        break;
      case 'salvo':
        this.salvo(e);
        break;
      case 'shell':
        this.shell(e, x, z);
        break;
      case 'pinned': {
        const g = this.b?.groups[e.group];
        for (let k = 0; g && k < 9; k++) {
          const i = g.men[(rnd() * g.men.length) | 0];
          if (i !== undefined) this.spurt(this.b.px[i] + g.dir.x * 1.2 + rr(-1, 1), this.b.py[i] + g.dir.y * 1.2 + rr(-1, 1), rnd() * 0.5);
        }
        break;
      }
      case 'smoke':
        this.cover(x, z, e.r || 9, e.secs || 20);
        break;
      case 'dug':
        this.dust(x, z, 14, 2.6, 0.9);
        this.clods(x, y, z, 12, 0.7);
        break;
      case 'mark': {
        const T = Math.max(0.5, (e.at ?? 0) - (this.b?.t || 0)),
          c = e.side === (this.b?.you ?? 0) ? YOURS : THEIRS,
          r = e.r || 5;
        this.rings.add({ x, z, life: T + 0.3, r: () => r, a: (u) => 0.85 * Math.min(1, u * 8), w: 0.55, c, cut: 16, turn: 2 });
        this.rings.add({ x, z, life: T, r: (u) => r * (1 + 1.5 * (1 - u)), a: (u) => 0.25 + 0.7 * u, w: 0.7, c });
        break;
      }
      case 'orbital':
        this.blasts.orbital(x + F.off.x, y, z + F.off.y, 2.4, 2.2);
        F.thud(x, y, z, 0.6);
        this.soon.push({ t: 0.9, f: () => (F.scar(SCORCH, x, z, 5.5), F.scar(CRATER, x, z, 2.8)) });
        break;
      case 'wreck':
        this.blasts.burn(x + F.off.x, y + 0.3, z + F.off.y, 1.2, 20);
        this.blasts.shell(x + F.off.x, y + 0.6, z + F.off.y, 1.1);
        F.thud(x, y, z, 0.3);
        F.scar(SCORCH, x, z, 1.8);
        break;
      case 'burn_house': {
        const q = F.w?.pieces?.get?.(e.id);
        this.blasts.burn(x + F.off.x, y + (q?.h || 2) * 0.9, z + F.off.y, 1.5, 40);
        break;
      }
      case 'death':
        this.trample(x, z);
        break;
    }
  }

  // ---- moments of the full game. Places are those of the battle; blasts.js wants places of the land, hence `off`
  // earth as it is today: pale when it is dry, white in snow, hardly any dust in rain
  earth() {
    const s = U.uSnow.value,
      w = U.uWet.value;
    return (
      (this.tone ??= { r: 0, g: 0, b: 0, a: 1 }),
      (this.tone.r = 0.5 + 0.36 * s),
      (this.tone.g = 0.41 + 0.47 * s),
      (this.tone.b = 0.3 + 0.62 * s),
      (this.tone.a = 1 - 0.6 * w),
      this.tone
    );
  }
  // n soft clouds of dust within r tiles, size s; they drift the way (vx, vz)
  // From far away it is bigger and thicker, so that one sees from the sky where it hits.
  dust(x, z, n, r, s = 1, vx = 0, vz = 0, al = 0.5, wait = 0) {
    s *= this.big;
    al = Math.min(0.7, al * (0.7 + 0.3 * this.big));
    const S = this.blasts.smoke,
      o = this.fx.off,
      c = this.earth(),
      k = rr(0.88, 1.1);
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        q = Math.sqrt(rnd()) * r,
        X = x + Math.sin(a) * q,
        Z = z + Math.cos(a) * q;
      S.put(
        PUFF,
        X + o.x,
        this.fx.h(X, Z) + 0.16 * s,
        Z + o.y,
        wait + rnd() * 0.12,
        vx * rr(0.5, 1.2) + Math.sin(a) * 0.5,
        rr(0.25, 0.8) * s,
        vz * rr(0.5, 1.2) + Math.cos(a) * 0.5,
        rr(1.3, 2.6) * Math.sqrt(s),
        0.3 * s,
        rr(0.9, 1.5) * s,
        c.r * k,
        c.g * k,
        c.b * k,
        al * c.a,
        0.04,
        1.5,
      );
    }
    this.blasts.last(wait + 4.2);
  }
  clods(x, y, z, n, v) {
    const o = this.fx.off,
      g = this.fx.h(x, z) + 0.03;
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        q = rr(0.5, 2.6) * v;
      this.blasts.clods.put(
        x + o.x,
        y + 0.1,
        z + o.y,
        0,
        Math.sin(a) * q,
        rr(2, 5.2) * v,
        Math.cos(a) * q,
        rr(3, 6),
        rr(0.06, 0.15),
        g,
        0.16,
        0.115,
        0.07,
        rr(0.8, 1.6),
      );
    }
    this.blasts.last(6);
  }
  shield(x, y, z, side, a, v, wait = 0) {
    const L = ownerLook(this.b.owner?.[side], this.b.land || this.fx.w);
    this.fx.rock(x, y, z, 1, 1, 1, {
      k: 3,
      c: rnd() < 0.7 ? L.c1 : L.c2,
      d: 1.1,
      vx: Math.sin(a) * v,
      vy: rr(2, 4.6),
      vz: Math.cos(a) * v,
      rx: rnd() * 6,
      wx: rr(-14, 14),
      wz: rr(-14, 14),
      stay: rr(40, 70),
      wait,
    });
  }
  // A charge goes home: a wall of dust along the whole front, the first rank off its feet, the next ones pushed into each other.
  crash(e) {
    const b = this.b,
      g = b?.groups[e.group],
      d = b?.groups[e.to],
      H = link.men?.hits;
    if (!g || !d) return;
    const F = this.fx,
      stopped = e.how === 'stopped',
      hit = stopped ? g : d,
      by = stopped ? d : g;
    let a = Math.atan2(d.p.x - g.p.x, d.p.y - g.p.y);
    const horse = b._cls?.(g) === 4,
      dx = Math.sin(a),
      dz = Math.cos(a),
      size = Math.min(1, 0.35 + g.alive / 40);
    if (stopped) a += PI;
    // where and when each man arrives is seen in press(): the blow runs along the front
    if (H) {
      H.crash = H.toll = 0;
      H.crashT = this.t + 2;
    }
    if (this.fronts.length < 12)
      this.fronts.push({
        g,
        d,
        hit,
        by,
        a,
        dx,
        dz,
        horse,
        size,
        stopped,
        end: this.t + 1.5,
        at: [],
        met: new Set(),
        up: 0,
        turn: 0,
        skip: this.fronts.length > 3 ? 8 : 4,
      });
    F.thud(e.p.x, F.h(e.p.x, e.p.y), e.p.y, (horse ? 0.5 : 0.3) * size + 0.12);
    if (horse && g.alive > 9) hold(0.07);
    cue('crash_in', e.p.x, e.p.y, { n: Math.max(4, g.alive) });
  }
  // Every man who reaches the enemy: a kick of dust, sparks, and those before him are lifted and thrown into the rank behind.
  press(b, c) {
    const F = this.fx,
      H = link.men?.hits,
      { by, hit, horse, size, a, at } = c,
      M1 = by.men;
    for (let k = c.turn; k < M1.length; k += c.skip) {
      const i = M1[k];
      if (c.met.has(i) || b.act[i] >= FLEE || b.at?.[i] > 0) continue;
      let q = 2.6,
        w = -1;
      for (const j of hit.men) {
        const u = (b.px[j] - b.px[i]) ** 2 + (b.py[j] - b.py[i]) ** 2;
        if (u < q) ((q = u), (w = j));
      }
      if (w < 0) continue;
      c.met.add(i);
      const x = (b.px[i] + b.px[w]) / 2,
        z = (b.py[i] + b.py[w]) / 2,
        y = F.h(x, z);
      if (at.length < 24 && !at.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 1.2)) {
        at.push({ x, z });
        this.dust(x, z, horse ? 2 : 1, 0.5, (horse ? 1.05 : 0.75) * (0.8 + 0.3 * size), c.dx * 1.6, c.dz * 1.6, 0.42);
        if (horse) this.clods(x, y, z, 3, 0.9);
        F.sparks(x, y + 0.6, z, 5, 2.8);
        if (at.length % 2) F.splinters(x, y + 0.6, z, c.stopped ? 5 : 3, 0.35, 2.6);
        if (at.length % 4 === 1) F.scar(MUD, x, z, 2.1, 0.8);
      }
      if (!H) continue;
      let n = 0;
      for (const j of hit.men) {
        if (b.act[j] === 11 || b.at?.[j] > 0) continue;
        const r = Math.hypot(b.px[j] - x, b.py[j] - z);
        if (r > 2.6) continue;
        const v = a + rr(-0.5, 0.5);
        if (r < 1.1 && n < 2 && c.up < 22 && H.oy[j] < 0.05) {
          n++;
          c.up++;
          H.fling(j, v, horse ? 2.2 : 1.3, (horse ? rr(2.8, 4.8) : rr(1.1, 2.2)) * (0.6 + 0.4 * size));
          if (c.up % 2) this.shield(b.px[j], b.pz[j] + 0.6, b.py[j], hit.side, v, rr(1.5, 4));
        } else this.wave.push({ t: r * 0.09, i: j, a: v, k: 0.7 * (1 - r / 2.6), up: 0 });
      }
    }
    c.turn = (c.turn + 1) % c.skip;
  }
  // Machines cross the field: their shadows run over the ground before them.
  cross(e) {
    const b = this.b;
    if (!b || !e.from || !e.to) return;
    const me = this.plane(e.kind || '', e.role, e.side ?? 0),
      n = Math.min(5, Math.max(1, e.n || 1)),
      l = Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y) || 1,
      ux = (e.to.x - e.from.x) / l,
      uz = (e.to.y - e.from.y) / l;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(me.g, me.m);
      m.cast = 2;
      m.frustumCulled = false;
      m.visible = false;
      this.fx.root.add(m);
      const side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5;
      this.sky.push({
        m,
        t: -Math.ceil(i / 2) * 0.28,
        T: l / 24,
        x: e.from.x - uz * side,
        z: e.from.y + ux * side,
        ux,
        uz,
        l,
        a: Math.atan2(ux, uz),
        lost: i >= n - (e.lost || 0),
      });
    }
  }
  plane(kind, role, side) {
    const age = this.stage?.c?.you?.tech?.age || 4,
      id = AIR[kind] ? kind : model_of(role, age),
      k = id + side + (this.b?.owner?.[side] ?? ''),
      had = this.air.get(k);
    if (had) return had;
    const L = ownerLook(this.b?.owner?.[side], this.b?.land || this.fx.w),
      hex = (c) => '#' + new THREE.Color(...c).getHexString(),
      o = { g: AIR[id].make(3, { c1: hex(L.c1), c2: hex(L.c2) }).far, m: kitMat() };
    this.air.set(k, o);
    return o;
  }
  fly(dt) {
    if (!this.sky.length) return;
    const o = this.fx.off;
    let n = 0;
    for (const p of this.sky) {
      p.t += dt;
      const u = p.t / p.T;
      if (u > 1.25) {
        this.fx.root.remove(p.m);
        continue;
      }
      this.sky[n++] = p;
      const s = u * p.l,
        x = p.x + p.ux * s,
        z = p.z + p.uz * s,
        fall = p.lost && u > 0.55 ? u - 0.55 : 0,
        y = this.fx.h(x, z) + 9 + 3 * (2 * u - 1) ** 2 - fall * fall * 40;
      p.m.visible = u > -0.05 && y > -2;
      p.m.position.set(x, y, z);
      p.m.rotation.set(fall * 1.6, p.a, fall * 5, 'YXZ');
      if (fall && rnd() < dt * 30) this.blasts.smoke.put(PUFF, x + o.x, y, z + o.y, 0, 0, 0.3, 0, 2.4, 0.4, 1.3, 0.12, 0.11, 0.1, 0.7, 0, 1);
      if (fall) this.blasts.last(3);
    }
    this.sky.length = n;
  }
  // They shrink back from whoever stands before them.
  shy(g, k) {
    const b = this.b,
      H = link.men?.hits;
    if (!g || !H) return;
    const a = Math.atan2(-g.dir.x, -g.dir.y);
    for (const i of g.men)
      if (b.act[i] < FLEE && !(b.at?.[i] > 0)) this.wave.push({ t: rnd() * 0.35, i, a: a + rr(-0.5, 0.5), k: k * rr(0.5, 1.2), up: 0 });
  }
  // A line breaks: its flag goes down, shields are thrown away, dust where they run, the neighbours shrink back.
  snap(e) {
    const b = this.b,
      g = b?.groups[e.group],
      M1 = link.men,
      F = this.fx;
    if (!g?.men) return;
    const L = ownerLook(b.owner?.[g.side], b.land || F.w),
      i = M1?.bear?.get(g.id);
    if (i >= 0 && b.act[i] < DIE && M1.falls.length < 40) {
      M1.falls.push({
        x: b.px[i],
        y: b.pz[i],
        z: b.py[i],
        a: M1.yaw[i] === 99 ? b.face[i] : M1.yaw[i] + PI,
        t: M1.t,
        sd: 0.5,
        S: 1.5 * (M1.far[i] || 1),
        k: g.side,
        me: L.mine,
        c1: L.c1,
        c2: L.c2,
        s: L.sign,
      });
      M1.rise.set(g.id, { t: e.gone ? 1e9 : M1.t + 60, c: 0 });
      cue('flag_down', b.px[i], b.py[i], { side: g.side });
    }
    let n = 0;
    for (const j of g.men) {
      if (b.act[j] >= DIE) continue;
      if (n++ % 3 === 0 && n < 45) this.shield(b.px[j], b.pz[j] + 0.5, b.py[j], g.side, rnd() * 6.28, rr(0.4, 1.4), rnd() * 0.5);
      if (n % 4 === 0) this.dust(b.px[j], b.py[j], 1, 0.4, 1.1, 0, 0, 0.45);
    }
    this.gone.push({ id: g.id, t: this.t + 4.5 });
    if (e.held === undefined || e.held < 0)
      for (const o of b.groups)
        if (o !== g && o.side === g.side && o.alive > 0 && o.state !== 'rout' && Math.hypot(o.p.x - g.p.x, o.p.y - g.p.y) < 14) this.shy(o, 0.55);
    F.thud(g.p.x, F.h(g.p.x, g.p.y), g.p.y, 0.14);
  }
  // They stand again: a ring of light runs over the ground, and where it passes men come up on their toes and the flag rises.
  rally(e, x, z) {
    const b = this.b,
      M1 = link.men,
      r = e.r || 6;
    this.rings.add({ x, z, life: 1.5, r: (u) => 0.6 + r * (1 - (1 - u) ** 2.2), a: (u) => 0.95 * (1 - u * u), w: 1.1, c: GOLD });
    this.rings.add({ x, z, life: 1.9, r: (u) => 0.4 + r * 0.8 * (1 - (1 - u) ** 2.2), a: (u) => 0.5 * (1 - u), w: 0.5, c: GOLD });
    const L = this.blasts,
      o = this.fx.off;
    L.light.put(GLOW, x + o.x, this.fx.h(x, z) + 1.2, z + o.y, 0, 0, 0.4, 0, 1.3, 3, 4.6, 1.1, 0.75, 0.25, 0.7);
    L.last(1.4);
    if (!b) return;
    if (e.group !== undefined && M1?.rise?.has(e.group)) M1.rise.set(e.group, { t: M1.t + 0.2, c: 0 });
    for (const g of b.groups)
      if (g.side === e.side && (e.group === undefined || g.id === e.group))
        for (const i of g.men) {
          const d = Math.hypot(b.px[i] - x, b.py[i] - z);
          if (b.act[i] < 5 && d < r + 1 && !(b.at?.[i] > 0)) this.wave.push({ t: 0.1 + d * 0.06, i, a: b.face[i], k: 0.02, up: rr(1, 1.5) });
        }
  }
  // Guns go off one after another along the rank; the smoke hangs for six seconds and drifts away.
  salvo(e) {
    const b = this.b,
      g = b?.groups[e.group],
      Q = this.blasts,
      F = this.fx,
      o = F.off,
      w = typeof e.weap === 'string' ? e.weap : WEAP_IDS[e.weap] || 'ball';
    if (!g?.men?.length || !e.q) return;
    if (w === 'flame' || this.guns.busy(g)) return;
    const big = w === 'shell',
      n = Math.min(big ? 3 : 9, Math.max(1, e.n || 1), g.men.length),
      from = (rnd() * g.men.length) | 0,
      a = Math.atan2(e.q.x - g.p.x, e.q.y - g.p.y),
      dx = Math.sin(a),
      dz = Math.cos(a),
      s = big ? 1 : 0.42;
    let got = 0;
    for (let k = 0; k < g.men.length && got < n; k++) {
      const i = g.men[((from + (k * g.men.length) / n + ((k / n) | 0)) % g.men.length) | 0];
      if (b.act[i] >= FLEE) continue;
      got++;
      const x = b.px[i] + dx * 0.45 + o.x,
        z = b.py[i] + dz * 0.45 + o.y,
        y = b.pz[i] + 0.62,
        t = 0.05 + (0.4 * got) / n;
      if (w === 'bolt' || w === 'beam') {
        if (got < 4)
          Q.laser(
            x,
            y,
            z,
            e.q.x + o.x + rr(-1, 1),
            (e.qy ?? y) + rr(-0.2, 0.2),
            e.q.y + o.y + rr(-1, 1),
            0.16,
            w === 'beam' ? [1.4, 0.35, 0.3] : [0.3, 0.8, 1.6],
            0.5,
          );
        continue;
      }
      Q.light.put(TONGUE, x, y, z, t, dx * 2 * s, 0.05, dz * 2 * s, 0.13, 0.36 * s, 0.55 * s, 1, 1, 1, 1);
      Q.light.put(GLOW, x + dx * 0.3, y, z + dz * 0.3, t, 0, 0, 0, 0.17, 2.1 * s, 2.6 * s, 2.2, 1.1, 0.4, 1);
      if (w === 'burst') Q.light.put(SPARK, x, y, z, t, dx * 34, rr(-0.8, 0.6), dz * 34, 0.35, 0.03, 0.03, 4, 2, 0.6, 1.1, 0, 0, 0.04);
      const m = w === 'burst' ? 1 : big ? 6 : 2;
      for (let j = 0; j < m && this.puffs > 1; j++) {
        this.puffs--;
        const v = rr(0.8, 3.2) * (big ? 1.6 : 1);
        Q.smoke.put(
          PUFF,
          x + dx * 0.3,
          y,
          z + dz * 0.3,
          t,
          dx * v + 0.25,
          rr(0.1, 0.35),
          dz * v - 0.08,
          rr(4, 6.5),
          0.22 * (big ? 2 : 1),
          rr(0.8, 1.35) * (big ? 1.7 : 1),
          0.72,
          0.71,
          0.68,
          w === 'burst' ? 0.28 : 0.42,
          0.015,
          1.7,
        );
      }
    }
    Q.lamp(e.p.x + o.x, (e.y ?? 1) + 0.3, e.p.y + o.y, big ? 1.6 : 0.9, 0.1, 0.35);
    Q.last(7);
    // earth jumps where it comes down
    if (w !== 'bolt' && w !== 'beam') for (let k = 0; k < 3; k++) this.spurt(e.q.x + rr(-1.6, 1.6), e.q.y + rr(-1.2, 1.2), 0.25 + rnd() * 0.3);
  }
  // a small jet of dark earth where a shot strikes the ground
  spurt(x, z, wait = 0) {
    const o = this.fx.off,
      c = this.earth(),
      y = this.fx.h(x, z),
      B = this.blasts;
    for (let i = 0; i < 3; i++)
      B.smoke.put(
        PUFF,
        x + o.x,
        y + 0.1,
        z + o.y,
        wait,
        rr(-0.35, 0.35),
        rr(1.6, 4.4),
        rr(-0.35, 0.35),
        rr(0.7, 1.1),
        0.18,
        rr(0.42, 0.7) * this.big,
        c.r * 0.5,
        c.g * 0.42,
        c.b * 0.36,
        0.9,
        -6,
        1,
      );
    B.last(wait + 1.2);
  }
  shell(e, x, z) {
    const F = this.fx,
      b = this.b,
      o = F.off,
      y = e.y ?? F.h(x, z),
      r = e.r || 1.5,
      H = link.men?.hits,
      g = F.g(x, z);
    if (e.kind === 'beam' || e.kind === 'blade') return;
    if (g === 3 || g === 5) return F.splash(x, y, z, 1 + r);
    if (e.kind === 'flame') {
      F.burst(x, y + 0.1, z, 0.5 * r);
      F.scar(SCORCH, x, z, r * 0.9, 0.6);
      return;
    }
    // many at once: each a little poorer, so that the picture stays clear and fast
    const T = (this.shells ??= []);
    while (T.length && this.t - T[0] > 0.8) T.shift();
    T.push(this.t);
    this.blasts.room = T.length > 10 ? 0.35 : T.length > 5 ? 0.6 : 1;
    this.blasts.shell(x + o.x, y, z + o.y, clamp(r * 0.6, 0.6, 3) * (0.6 + 0.4 * this.big));
    this.blasts.room = 1;
    if (e.crater) F.scar(CRATER, x, z, clamp(r * 0.95, 1.2, 3.2));
    F.thud(x, y, z, clamp(0.1 + r * 0.1, 0.15, 0.6));
    cue('burst', x, z, { kind: 'shell' });
    if (H && b)
      for (let i = 0, n = 0; i < b.n && n < 14; i++) {
        const dx = b.px[i] - x,
          dz = b.py[i] - z,
          d = Math.hypot(dx, dz);
        if (d > r + 0.7 || b.act[i] === 11 || b.at?.[i] > 0) continue;
        n++;
        const k = 1 - d / (r + 0.9);
        H.fling(i, Math.atan2(dx, dz), 0.7 + 1.6 * k, 1.5 + 3.4 * k);
      }
  }
  // a bank of smoke that hides whoever is behind it
  cover(x, z, r, secs) {
    const S = this.blasts.smoke,
      o = this.fx.off,
      n = Math.round(26 + r * 5);
    for (let i = 0; i < n; i++) {
      // even places; each has its own length and beginning, so that the bank never breathes as one
      const a = i * 2.39996,
        q = Math.sqrt((i + 0.5) / n) * r,
        X = x + Math.sin(a) * q,
        Z = z + Math.cos(a) * q,
        L = rr(4.5, 8.5),
        w = 0.1 + q * 0.08 + ((i * 0.618) % 1) * (i % 3 ? 1.2 : 4.5),
        c = rr(0.5, 0.6);
      S.put(
        PUFF,
        X + o.x,
        this.fx.h(X, Z) + rr(0.4, 1.1),
        Z + o.y,
        w,
        rr(0, 0.25),
        rr(0.04, 0.16),
        rr(-0.12, 0.08),
        L,
        1.3,
        rr(2.4, 3.3),
        c,
        c * 1.01,
        c * 1.03,
        0.85,
        0,
        0.2,
        0,
        Math.max(L, secs - 2),
      );
    }
    this.blasts.last(secs + 7);
    cue('volley', x, z, { side: 0 });
  }
  // ground where many have fallen is trodden to mud
  trample(x, z) {
    const k = Math.round(x / 3) * 1000 + Math.round(z / 3),
      n = (this.dead.get(k) || 0) + 1;
    this.dead.set(k, n);
    if (n === 2 || n === 6) this.fx.scar(MUD, x, z, n > 2 ? 2.6 : 1.8, n > 2 ? 0.95 : 0.7);
  }
  // what goes on for a while: dust behind those who run in or run away, pushes that travel through a crowd, men under fire, banks of earth
  clash(b, dt) {
    const H = link.men?.hits;
    this.puffs = Math.min(MOST, this.puffs + MOST * dt);
    if (this.fronts.length) {
      for (const c of this.fronts) this.press(b, c);
      this.fronts = this.fronts.filter((c) => this.t < c.end);
    }
    this.fly(dt);
    if (this.soon.length) this.soon = this.soon.filter((q) => (q.t -= dt) > 0 || (q.f(), false));
    if (this.wave.length) {
      let n = 0;
      for (const w of this.wave) {
        if ((w.t -= dt) > 0) this.wave[n++] = w;
        else if (H && w.i < b.n && b.act[w.i] !== 11) H.fling(w.i, w.a, w.k, w.up);
      }
      this.wave.length = n;
    }
    for (const [id, end] of this.rush) {
      const g = b.groups[id];
      if (!g || !g.alive || this.t > end || (g.order.do !== 'charge' && this.t > end - 8)) {
        this.rush.delete(id);
        continue;
      }
      this.trail(b, g, dt, b._cls?.(g) === 4 ? 1.25 : 0.7, RUN);
    }
    if (this.gone.length)
      this.gone = this.gone.filter((q) => {
        const g = b.groups[q.id];
        if (!g || this.t > q.t) return false;
        this.trail(b, g, dt, 0.8, -1);
        return true;
      });
    if (b.hot)
      for (const g of b.groups)
        if (g.pin > 0.5 && g.alive && rnd() < dt * Math.min(14, 4 + g.alive * 0.35)) {
          const i = g.men[(rnd() * g.men.length) | 0];
          if (i !== undefined && b.act[i] < DIE && !(b.at?.[i] > 0)) this.spurt(b.px[i] + g.dir.x + rr(-0.9, 0.9), b.py[i] + g.dir.y + rr(-0.9, 0.9));
        }
    if (b.banks)
      for (const q of b.banks) {
        const n = Math.max(2, Math.round(q.w / 0.9)),
          c = Math.cos(q.a),
          s = Math.sin(q.a);
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) / n - 0.5) * q.w,
            x = q.p.x + c * u + s * 1.5,
            z = q.p.y - s * u + c * 1.5,
            up = (q.up = Math.min(1, (q.up || 0) + dt / n / 0.8));
          this.banks.at(x, this.fx.h(x, z) - 0.05, z, 0, q.a + 0.12 * Math.sin(i * 2.7), 0, [1.05, up * (0.85 + 0.2 * hash(i, 3)), 1], 0, hash(i));
        }
      }
    this.banks.end();
    this.rings.draw(dt, (x, z) => this.fx.h(x, z));
  }
  trail(b, g, dt, s, act) {
    this.dustT = (this.dustT || 0) + dt * Math.min(30, 6 + g.alive * 0.6);
    while (this.dustT > 1) {
      this.dustT--;
      const i = g.men[(rnd() * g.men.length) | 0];
      if (i === undefined || b.act[i] >= DIE || (act > 0 && b.act[i] !== act) || b.at?.[i] > 0) continue;
      const f = b.face[i];
      this.dust(b.px[i] - Math.sin(f) * 0.6, b.py[i] - Math.cos(f) * 0.6, 1, 0.3, s, -Math.sin(f) * 0.4, -Math.cos(f) * 0.4, 0.3);
    }
  }
  // Once a picture, with or without a fight.
  rest(stage, dt) {
    const S = this.scars,
      B = this.blasts;
    if (S.w && S.w !== stage.w) B.clear();
    S.world(stage.w, stage.c);
    S.draw(stage.cam.dist);
    this.guns.rest(stage, dt);
    this.big = clamp(stage.cam.dist / 38, 1, 2.1);
    // walls are only built again when the land changes: a wall that is hurt has to say so, or its cracks would not show before it falls
    if (this.ruin.stale && this.b && (this.seen = (this.seen || 0) + dt) > 0.5) {
      this.seen = 0;
      this.ruin.stale = false;
      stage.rev = -1;
    }
    if (!this.drawn && !this.still) B.draw(dt);
    this.drawn = this.still = false;
    if (this.cold > 0) {
      if (B.until) this.cold = 0;
      else {
        this.cold--;
        for (const p of [B.smoke, B.light, B.clods]) {
          p.me.visible = this.cold > 0;
          p.g.instanceCount = 1;
        }
      }
    }
  }
  draw(b, dt, mix = 1) {
    if (b !== this.b) this.start(b);
    dt = Math.min(dt, 0.1);
    this.t += dt;
    this.ruin.draw(b, dt);
    this.guns.draw(b, dt, mix);
    this.clash(b, dt);
    this.blasts.draw(dt);
    this.drawn = true;
    const F = this.fx,
      P = F.puffs,
      t = this.t,
      W = b.works || [],
      n = U.uNight.value;
    // the pour: a heavy dark stream that breaks up, and a wall of steam where it lands
    this.run = this.run.filter((r) => {
      r.t += dt;
      if (r.t < 0) return true;
      const u = r.t;
      if (u > 4.2) return false;
      if (!r.m && u > 0.35) {
        r.m = 1;
        F.marks.put(r.x, r.h, r.z, r.r * 0.85, 1, 1);
        F.marks.put(r.x + 0.4, r.h, r.z + 0.3, r.r * 0.6, 1, 0.9);
      }
      if (u < 1.7) {
        r.d = (r.d || 0) + dt * 150;
        while (r.d > 1) {
          r.d--;
          const v = rr(0.85, 1.12),
            T = Math.sqrt((2 * Math.max(0.6, r.L.y - r.h)) / 8.5),
            ox = rr(-0.17, 0.17),
            A = r.L.a;
          F.p(
            4,
            r.L.x + Math.cos(A) * ox,
            r.L.y + rr(-0.05, 0.05),
            r.L.z - Math.sin(A) * ox,
            rr(0.05, 0.1),
            0.05,
            T * 1.04,
            0.2,
            0.105,
            0.03,
            1,
            ((r.x - r.L.x) / T + rr(-0.5, 0.5)) * v,
            rr(-0.3, 0.2),
            ((r.z - r.L.z) / T + rr(-0.5, 0.5)) * v,
            -8.5,
            0,
          );
        }
        for (let i = 0; i < 38; i++) {
          const v = (i + frac(u * 9)) / 38,
            T = v * v;
          if (v > u * 2.6) continue;
          P.put(
            r.L.x + (r.x - r.L.x) * v,
            r.L.y + (r.h - r.L.y) * T,
            r.L.z + (r.z - r.L.z) * v,
            0.12 + 0.07 * v + 0.02 * Math.sin(i * 2 + t * 20),
            2,
            hash(i, 3),
            0.08,
            i + t * 3,
            0.05,
            0.022,
            0.008,
            1 * ss(0, 0.2, u) * (1 - ss(1.3, 1.7, u)),
          );
        }
      }
      if (u > 0.3 && u < 3.2) {
        r.s = (r.s || 0) + dt * 26 * (1 - ss(1.6, 3.2, u));
        while (r.s > 1) {
          r.s--;
          const a = rnd() * 6.28,
            q = Math.sqrt(rnd()) * r.r * 0.8;
          F.p(
            2,
            r.x + Math.sin(a) * q,
            r.h + 0.15,
            r.z + Math.cos(a) * q,
            0.35,
            rr(1.0, 2.0),
            rr(1.6, 3.2),
            ...(n > 0.5 ? [0.3, 0.29, 0.28] : [0.86, 0.83, 0.78]),
            rr(0.3, 0.55),
            rr(-0.2, 0.45),
            rr(0.9, 2.1),
            rr(-0.3, 0.2),
            0.15,
            0.7,
          );
        }
      }
      return true;
    });
    for (const w of W) {
      const q = F.w?.pieces?.get?.(w.id),
        burn = w.state === 'burning';
      if (w.kind === 'oil') {
        if (w.state === 'gone' || !q || q.dead) continue;
        const hot = w.state === 'ready';
        if (rnd() < dt * (hot ? 3.2 : 1.1)) {
          const L = this.lip(q);
          F.p(
            2,
            L.x - Math.sin(L.a) * 0.55 + rr(-0.15, 0.15),
            L.y + 0.12,
            L.z - Math.cos(L.a) * 0.55,
            0.14,
            rr(0.5, 0.9),
            rr(1.2, 2.2),
            ...(n > 0.5 ? [0.26, 0.25, 0.24] : [0.8, 0.77, 0.72]),
            hot ? 0.38 : 0.18,
            0.25,
            rr(0.5, 0.9),
            -0.05,
            0.05,
            0.3,
          );
        }
      } else if (w.kind === 'ditch' && burn) {
        let l = this.lit.get(w.id);
        if (l === undefined) this.lit.set(w.id, (l = t - 3));
        const age = t - l,
          A = q?.angle || w.angle || 0,
          len = (q?.w || 6) * 0.94,
          cs = Math.cos(A),
          sn = Math.sin(A),
          left = w.until !== undefined ? w.until - b.t : 9,
          k = ss(0, 2.5, left),
          N = 22;
        for (let i = 0; i < N; i++) {
          const v = (i + 0.5) / N - 0.5,
            on = ss(Math.abs(v) * 3.2, Math.abs(v) * 3.2 + 0.8, age) * k;
          if (on < 0.02) continue;
          const o = 0.26 * Math.sin(i * 2.4),
            x = w.p.x + cs * v * len + sn * o,
            z = w.p.y - sn * v * len + cs * o,
            y = F.h(x, z);
          P.put(x, y + 0.02, z, (0.62 + 0.3 * hash(i, w.id) + 0.1 * Math.sin(t * 10 + i * 2)) * on, 1, hash(i, 5), 0, 0, 1, 1, 1, 1);
          if (i % 2) P.put(x, y + 0.3, z, (0.4 + 0.12 * Math.sin(t * 13 + i)) * on, 1, hash(i, 9), 0, 0, 1, 1, 1, 1);
          if (i % 4 === 0) P.put(x, y + 0.4, z, 1.7 * on, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.45);
        }
        for (const v of [-0.3, 0.3]) {
          const x = w.p.x + cs * v * len,
            z = w.p.y - sn * v * len;
          lamps.moving.push({
            x: x + F.off.x,
            y: F.h(x, z) + 0.9,
            z: z + F.off.y,
            k: 1.5 * k * (1 + 0.12 * Math.sin(t * 12 + v * 9)) * ss(0, 1.2, age),
          });
        }
        this.sm = (this.sm || 0) + dt * 11 * k;
        while (this.sm > 1) {
          this.sm--;
          const v = rnd() - 0.5,
            x = w.p.x + cs * v * len,
            z = w.p.y - sn * v * len,
            y = F.h(x, z);
          F.p(2, x, y + 0.8, z, 0.3, rr(1.2, 2.1), rr(2.4, 4), 0.075, 0.068, 0.065, 0.5, rr(0.2, 0.6), rr(1, 1.7), rr(-0.25, 0.1), 0.12, 0.25);
          if (rnd() < 0.7) F.p(7, x, y + 0.5, z, 0.024, 0.01, rr(0.9, 1.8), 3.4, 1.2, 0.25, 1, rr(-0.4, 0.6), rr(1, 2.2), rr(-0.5, 0.4), 0.3, 0.2);
        }
      }
    }
    // a camp that was fallen upon: tents, more and more of them in flames
    const c = b.camp;
    if (c?.p) {
      if (!this.camp || this.camp.of !== c) {
        const L = [],
          m = clamp(Math.round((c.r || 9) * 0.9), 5, 14);
        for (let i = 0; i < m; i++) {
          const a = i * 2.39996,
            d = (c.r || 9) * (0.28 + 0.62 * Math.sqrt((i + 0.5) / m)),
            x = c.p.x + Math.sin(a) * d,
            z = c.p.y + Math.cos(a) * d;
          L.push({ x, z, a: a + PI + 0.4 * (hash(i) - 0.5), k: hash(i, 2) });
        }
        this.camp = { of: c, L };
      }
      const L = this.camp.L,
        age = camp_style(era_for(this.stage?.c, c.owner)),
        done = (c.burnt || 0) * L.length;
      L.forEach((q, i) => {
        const f = clamp(done - i, 0, 1),
          y = F.h(q.x, q.z) - 0.03,
          s = 1 - 0.62 * ss(0.35, 1, f),
          g = 0.9 + 0.3 * q.k;
        if (age) this.late.put(age, false, q.x, y, q.z, q.a, s, q.k, [0.4 * g, 0.325 * g, 0.215 * g], ss(0, 0.6, f));
        else this.tents.at(q.x, y, q.z, 0, q.a, 0, [1, s, 1], ss(0, 0.6, f), q.k, 0, 0.4 * g, 0.325 * g, 0.215 * g);
        if (!age) this.trims.at(q.x, y, q.z, 0, q.a, 0, [1, s, 1], ss(0, 0.6, f), q.k, 0);
        if (f > 0) {
          const k = f < 1 ? 1 : 0.55;
          for (let j = 0; j < 7; j++) {
            const a = j * 2.4 + i,
              r = 0.55 * Math.sqrt((j + 0.4) / 7);
            P.put(
              q.x + Math.sin(a) * r,
              y + 0.15 + 0.42 * s * (1 - r),
              q.z + Math.cos(a) * r * 1.4,
              (0.55 + 0.2 * Math.sin(t * 9 + j * 2 + i)) * k * ss(0, 0.15, f),
              1,
              hash(j, i),
              0,
              0,
              1,
              1,
              1,
              1,
            );
          }
          P.put(q.x, y + 0.7, q.z, 2.8 * k, 0, 0, 0, 0, 1.1, 0.42, 0.1, 0.5);
          if (i % 2 === 0) lamps.moving.push({ x: q.x + F.off.x, y: y + 1.1, z: q.z + F.off.y, k: 1.2 * k });
          if (rnd() < dt * 2.2)
            F.p(2, q.x, y + 1, q.z, 0.4, rr(1.3, 2.3), rr(2.4, 4), 0.075, 0.068, 0.065, 0.5, rr(0.2, 0.6), rr(1, 1.7), 0, 0.12, 0.25);
        }
      });
    }
    this.tents.end();
    this.trims.end();
    this.late.end();
  }
}
