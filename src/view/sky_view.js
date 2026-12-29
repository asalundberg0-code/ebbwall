// What happens in the air above the land (docs/full/war.md 13 and 14): machines on their way, their reach as a ring, bombs, missiles, satellites, the light from orbit, and a nuclear strike.
// The rules are sim/air.js; this file only reads air_look, sats_look, c.shown and nuke_ground, grey_year of sim/nuke.js. The smoke and the fire are kits/blasts.js, which the stage draws anyway.
//   class SkyView: new SkyView(stage) · land(c, dt) once a picture, dt seconds of the game · light(dt) after the light of the hour is set, dt real seconds · glow(sprites) from stage.fire1
//     .show_reach([{ x, y, r, c: 'gold' | 'blue' | 'red', to: { x, y } }]) rings and a way to the target; null takes them away (ui/play/card.js)
//     .clear()
//   model_of(role, age, what)   which machine of kits/air.js that is; war_fx.js asks it too
//   burnt(c)                    [{ x, y, r, k }] poisoned and burnt land, k 1 fresh .. 0 healed.
// Nothing is made while a strike runs: the models are cut one at a time in pictures that have room, as soon as somebody owns such a machine.
import * as THREE from 'three';
import { U, DECL, mat } from './gl.js';
import { warm, ownerLook } from './fx.js';
import { M, reseed } from './models.js';
import { CAMO } from './kits/machines.js';
import { KIT } from './kits/air.js';
import { SCORCH, CRATER } from './scars.js';
import { spent } from './budget.js';
import { Defs } from '../sim/defs.js';
import { SKY, air_look, sats_look, plane_age } from '../sim/air.js';
import { nuke_ground, grey_year } from '../sim/nuke.js';
import { seat as seat_of } from '../sim/seat.js';
import { shown_since, SLOT_TABLE } from '../sim/slots.js';

const PI = Math.PI,
  { min, max, sin, cos, hypot, atan2 } = Math,
  rnd = Math.random,
  rr = (a, b) => a + (b - a) * rnd(),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  turn = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const GLOW = 0,
  PUFF = 2; // kinds of picture in blasts.js
const SEASON = Defs.CITY.day * (Defs.CITY.season || 3),
  HEAL = 6 * SEASON; // poisoned land

// ---------------------------------------------------------------- which machine
const row =
  (...l) =>
  (age) =>
    l[clamp(age - 3, 0, 4)];
const MODEL = {
  eye: row('observation_balloon', 'biplane', 'jet_fighter', 'combat_drone', 'space_plane'),
  fighter: row('biplane', 'fighter', 'jet_fighter', 'combat_drone', 'space_plane'),
  strike: row('biplane', 'biplane', 'attack_helicopter', 'combat_drone', 'space_plane'),
  bomber: row('biplane', 'bomber', 'stealth_bomber', 'stealth_bomber', 'space_plane'),
  missile: row('cruise_missile', 'cruise_missile', 'cruise_missile', 'cruise_missile', 'heavy_missile'),
  drone: row('swarm_drone', 'swarm_drone', 'swarm_drone', 'swarm_drone', 'swarm_drone'),
  sat: row('heavy_missile', 'heavy_missile', 'heavy_missile', 'heavy_missile', 'heavy_missile'),
};
export const model_of = (role, age, what = '') =>
  what === 'nuke' && role === 'missile'
    ? 'heavy_missile'
    : what === 'lift'
      ? age > 5
        ? 'hover_transport'
        : 'cargo_plane'
      : (MODEL[role] || MODEL.fighter)(age);
const SAT = { eye: 'satellite', shield: 'satellite', lance: 'orbital_lance' };

// ---------------------------------------------------------------- the models: cut in three colourings, so that any kingdom's colours are only a sum
const TINTS = [
  { c1: '#000000', c2: '#000000' },
  { c1: '#ffffff', c2: '#000000' },
  { c1: '#000000', c2: '#ffffff' },
];
// spn: the point a rotor turns about, and 1 about z, 2 about y; 0 = stiff
const HEAD = 'in vec4 spn;',
  VERT = `if(spn.w>.5){ float A=uTime*(spn.w>1.5?19.:31.)+spn.x,ca=cos(A),sa=sin(A); vec3 d=p-spn.xyz; if(spn.w>1.5){ d.xz=vec2(ca*d.x+sa*d.z,-sa*d.x+ca*d.z); n.xz=vec2(ca*n.x+sa*n.z,-sa*n.x+ca*n.z); } else { d.xy=vec2(ca*d.x-sa*d.y,sa*d.x+ca*d.y); n.xy=vec2(ca*n.x-sa*n.y,sa*n.x+ca*n.y); } p=spn.xyz+d; }`;
let skin = null;
const cut = (id, t) => {
  reseed(4711);
  const m = KIT[id].make(1, TINTS[t]),
    place = (q) => {
      const up = q.on && m.parts.find((x) => x.id === q.on);
      return up ? place(up).map((v, i) => v + q.at[i]) : q.at;
    },
    G = [];
  const put = (g, at, spin) => {
    const o = g.index ? g.toNonIndexed() : g;
    if (at) o.translate(...at);
    const n = o.attributes.position.count,
      s = new Float32Array(n * 4);
    if (spin) for (let i = 0; i < n; i++) s.set([...at, spin], i * 4);
    o.setAttribute('spn', new THREE.BufferAttribute(s, 4));
    G.push(o);
  };
  put(m.body);
  for (const q of m.parts) if (q.hide !== 'air') put(q.geo, place(q), q.kind === 'rotor' ? (q.axis === 'z' ? 1 : 2) : 0);
  return M(G);
};
// Many of one machine in one coat.
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3();
class Fleet {
  constructor(scene, g, look, cap, cast) {
    const [A, B, C] = g.tint,
      col = new Float32Array(A.length);
    for (let i = 0; i < col.length; i++) col[i] = max(0, A[i] + (B[i] - A[i]) * look.c1[i % 3] + (C[i] - A[i]) * look.c2[i % 3]);
    const own = new THREE.BufferGeometry();
    for (const k in g.attributes) own.setAttribute(k, k === 'color' ? new THREE.BufferAttribute(col, 3) : g.attributes[k]);
    if (g.index) own.setIndex(g.index);
    skin ??= mat({}, { head: HEAD, vert: VERT, frag: CAMO });
    this.me = new THREE.InstancedMesh(own, skin, cap);
    this.me.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.me.instanceMatrix.array.fill(0);
    this.me.frustumCulled = false;
    this.me.cast = cast;
    this.cap = cap;
    this.n = 0;
    scene.add(this.me);
    warm(this.me, (n) => (this.me.count = n));
  }
  at(x, y, z, pitch, yaw, bank, s) {
    if (this.n >= this.cap) return;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(-pitch, yaw, bank, 'YXZ')), _s.set(s, s, s));
    _m.toArray(this.me.instanceMatrix.array, this.n++ * 16);
  }
  end() {
    const me = this.me,
      n = this.n;
    me.busy = n > 0;
    if (n) {
      me.instanceMatrix.clearUpdateRanges();
      me.instanceMatrix.addUpdateRange(0, n * 16);
      me.instanceMatrix.needsUpdate = true;
    }
    if (me.cold && !n) {
      me.instanceMatrix.array.fill(0, 0, 16);
      me.count = 1;
    } else me.count = n;
    me.visible = n > 0 || !!me.cold;
    this.n = 0;
  }
  free(scene) {
    scene.remove(this.me);
    this.me.geometry.dispose();
    this.me.dispose();
  }
}

// ---------------------------------------------------------------- lines on the ground: reach, the way there, a strike that comes
const TONE = { gold: [1, 0.78, 0.3], blue: [0.5, 0.82, 1], red: [1, 0.3, 0.14] },
  SEG = 160,
  LINES = 12;
class Lines {
  constructor(scene) {
    const n = LINES * (SEG + 1) * 2,
      I = [];
    for (let r = 0; r < LINES; r++)
      for (let i = 0; i < SEG; i++) {
        const a = (r * (SEG + 1) + i) * 2;
        I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    const g = (this.g = new THREE.BufferGeometry());
    this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.c = new THREE.BufferAttribute(new Float32Array(n * 4), 4);
    this.u = new THREE.BufferAttribute(new Float32Array(n * 2), 2);
    for (const a of [this.p, this.c, this.u]) a.setUsage(THREE.DynamicDrawUsage);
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
        depthTest: false, // a hill does not cut a ring of 200 tiles to pieces
        side: THREE.DoubleSide,
        uniforms: U,
        vertexShader: `${DECL} in vec4 tint; out vec4 c; out vec2 q; void main(){ c=tint; q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `${DECL} in vec4 c; in vec2 q; out vec4 o; void main(){ float e=abs(q.x*2.-1.),f=smoothstep(1.,.5,e); if(q.y>0.) f*=smoothstep(.20,.28,abs(fract(q.y-uTime*.35)-.5)); o=vec4(c.rgb*(1.+.5*uNight),f*c.a); if(o.a<.01) discard; }`,
      }),
    );
    this.me.frustumCulled = false;
    this.me.renderOrder = 3;
    this.me.visible = false;
    g.setDrawRange(0, 0);
    scene.add(this.me);
    warm(this.me, (k) => g.setDrawRange(0, k * 3));
    this.n = 0;
  }
  point(i, x, z, y, nx, nz, w, c, al, q) {
    const v = (this.n * (SEG + 1) + i) * 2;
    for (let k = 0; k < 2; k++) {
      const s = (k - 0.5) * w,
        o = v + k;
      this.p.array[o * 3] = x + nx * s;
      this.p.array[o * 3 + 1] = y;
      this.p.array[o * 3 + 2] = z + nz * s;
      this.c.array[o * 4] = c[0];
      this.c.array[o * 4 + 1] = c[1];
      this.c.array[o * 4 + 2] = c[2];
      this.c.array[o * 4 + 3] = al;
      this.u.array[o * 2] = k;
      this.u.array[o * 2 + 1] = q;
    }
  }
  ring(x, z, r, w, c, al, h) {
    if (this.n >= LINES) return;
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * 2 * PI,
        s = sin(a),
        o = cos(a);
      this.point(i, x + s * r, z + o * r, h(x + s * r, z + o * r) + 0.15, s, o, w, c, al, 0);
    }
    this.n++;
  }
  // a dotted way that rises a little in the middle
  way(a, b, w, c, al, h) {
    const l = hypot(b.x - a.x, b.y - a.y);
    if (this.n >= LINES || l < 1) return;
    const nx = -(b.y - a.y) / l,
      nz = (b.x - a.x) / l;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG,
        x = a.x + (b.x - a.x) * u,
        z = a.y + (b.y - a.y) * u;
      this.point(i, x, z, h(x, z) + 0.2 + l * 0.12 * u * (1 - u), nx, nz, w, c, al, 1 + (l * u) / (w * 7));
    }
    this.n++;
  }
  end() {
    const n = this.n;
    this.me.busy = n > 0;
    this.me.visible = n > 0 || !!this.me.cold;
    if (n || !this.me.cold) this.g.setDrawRange(0, n * SEG * 6);
    if (n)
      for (const a of [this.p, this.c, this.u]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * (SEG + 1) * 2 * a.itemSize);
        a.needsUpdate = true;
      }
    this.n = 0;
  }
}

// ---------------------------------------------------------------- burnt and poisoned land
export function burnt(c) {
  const out = [];
  for (const q of nuke_ground(c)) out.push({ x: q.x, y: q.y, r: q.r, k: ss(0, SEASON, q.until - c.t) });
  return out;
}

const NONE = [];
// The rules look at the machines in the air only every few seconds, so a blow falls a little after its time. The picture knows that step and brings them there with it.
const ROW = SLOT_TABLE.find((r) => r.turn.includes('air_step')),
  ROUND = 20 * (ROW.every || 1) * ROW.turn.length,
  FIRST = 20 * ((ROW.every || 1) * ROW.turn.indexOf('air_step') + (ROW.off || 0)) + ROW.k;
const falls_in = (c, left) => {
  const n = c.n + Math.ceil(left * 20);
  return (n + ((((FIRST - n) % ROUND) + ROUND) % ROUND) - c.n) / 20;
};
export class SkyView {
  constructor(stage) {
    this.stage = stage;
    this.scene = stage.scene;
    this.lines = new Lines(this.scene);
    this.cuts = new Map(); // model: { tint: [..], geometry } or the colourings that are done so far
    this.fleets = new Map(); // model + coat
    this.want = [];
    this.h = (x, z) => this.stage.w?.height({ x, y: z }) ?? 0;
    // Smoke and burnt spots take their ground from the fight. Away from a fight it is the land's.
    const B = stage.war.blasts,
      was = B.h,
      put = B.marks.put,
      here = (x, z) => {
        const b = stage.battle;
        return b && (!b.off || hypot(x - b.off.x, z - b.off.y) < 90);
      };
    B.h = (x, z) => (here(x, z) ? was(x, z) : this.h(x, z));
    B.marks.put = (x, y, z, r, ...o) => (here(x, z) ? put(x, y, z, r, ...o) : this.scar(SCORCH, x, z, r, 0.9));
    this.clear();
  }
  clear() {
    this.c = null;
    this.dusk = this.grey = 0; // the next save has had no bomb
    this.on = new Map();
    this.fall = [];
    this.soon = [];
    this.look = NONE;
    this.sats = NONE;
    this.reach = null;
    this.gloom = this.gloomTo = 0;
    this.own = []; // strikes seen in this session that the rules keep no spot for
    this.burn = NONE;
    this.step = -1;
    this.next = this.nextWant = 0;
    this.dull = false;
    this.want.length = 0;
    this.lines.end();
    for (const f of this.fleets.values()) f.free(this.scene);
    this.fleets.clear();
    for (const v of U.uBurn.value) v.set(0, 0, 1, 0);
  }
  show_reach(L) {
    this.reach = L?.length ? L : null;
  }
  scar(kind, x, z, r, a = 1) {
    const g = this.stage.w?.ground_at?.({ x, y: z });
    if (g === 3 || g === 4 || g === 5 || g === 9) return; // water
    const d = r * 0.6,
      t = (v) => clamp(v / (2 * d), -0.7, 0.7);
    this.stage.war.scars.add(kind, x, z, r, this.h(x, z), a, t(this.h(x + d, z) - this.h(x - d, z)), t(this.h(x, z + d) - this.h(x, z - d)));
  }

  // ----- models, before they are needed
  fleet(id, owner) {
    const L = ownerLook(owner, this.stage.w),
      k = id + '/' + L.c1.concat(L.c2).join();
    const had = this.fleets.get(k);
    if (had) return had;
    const g = this.cuts.get(id);
    if (!g?.tint) {
      if (!g) {
        this.cuts.set(id, { parts: [] });
        this.want.push(id);
      }
      return null;
    }
    const f = new Fleet(this.scene, g, L, id === 'swarm_drone' ? 48 : 24, id === 'satellite' || id === 'orbital_lance' ? 0 : 2);
    this.fleets.set(k, f);
    return f;
  }
  // one colouring of one model in a picture that has room
  cutting() {
    const id = this.want[0];
    if (!id || (spent() > 6 && (this.held = (this.held || 0) + 1) < 20)) return;
    this.held = 0;
    const w = this.cuts.get(id);
    w.parts.push(cut(id, w.parts.length));
    if (w.parts.length < 3) return;
    const [g, b, d] = w.parts;
    g.tint = [g, b, d].map((q) => q.attributes.color.array);
    this.cuts.set(id, g);
    this.want.shift();
  }
  // who owns what: looked at now and then
  ahead(c) {
    if (this.stage.t < this.nextWant) return;
    this.nextWant = this.stage.t + 4;
    for (const pl of c.places.values())
      if (pl.owner && pl.air)
        for (const role in pl.air)
          if (pl.air[role] > 0) this.fleet(model_of(role, plane_age(c, pl.owner, role) || c.age_of?.(pl.owner) || 4), pl.owner);
  }

  // ----- once a picture
  land(c, dt) {
    if (!c.full) return;
    const st = this.stage,
      now = st.t,
      real = clamp(now - (this.was ?? now), 0, 0.1);
    this.was = now;
    if (this.c !== c) {
      this.clear();
      this.c = c;
      this.told = shown_since(c, 1e9, () => {});
    }
    this.ahead(c);
    this.cutting();
    const d = st.cam.dist;
    this.grow = clamp((d / 55) ** 0.65, 1, 6); // from far away the machines are drawn bigger, or nobody would see them
    this.big = clamp(d / 60, 1, 2.6);
    if (this.step !== c.n) {
      this.step = c.n;
      this.look = c.air?.missions?.length ? air_look(c) : NONE;
      this.sats = c.air?.sats?.length ? sats_look(c) : NONE;
    }
    this.told = shown_since(c, this.told, (e) => {
      if (e.e === 'blast') this.blast(e);
      else if (e.e === 'nuke') this.nuke(e.x, e.y);
      else if (e.e === 'wreck' && e.a === 1) this.wreck(e);
    });
    if (this.soon.length) {
      let n = 0;
      for (const s of this.soon)
        if ((s.t -= real) > 0) this.soon[n++] = s;
        else s.f();
      this.soon.length = n;
    }
    for (const o of this.look) this.move(c, o, dt, real);
    for (const [id, t] of this.on) if (t.seen !== now) this.on.delete(id);
    this.falling(real);
    this.orbit(c);
    for (const f of this.fleets.values()) f.end();
    this.draw_lines(c, d);
    this.scorched(c, real);
  }
  move(c, o, dt, real) {
    if (o.role === 'lance') return;
    const B = this.stage.war.blasts,
      now = this.stage.t;
    if (o.stage === 'ready') {
      // a rocket that is being made ready steams
      if ((o.role === 'missile' || o.role === 'sat') && rnd() < real * 5)
        B.smoke.put(
          PUFF,
          o.x + rr(-1, 1),
          this.h(o.x, o.y) + 0.4,
          o.y + rr(-1, 1),
          0,
          rr(-0.5, 0.5),
          rr(0.2, 0.7),
          rr(-0.5, 0.5),
          3,
          0.5,
          2,
          0.8,
          0.8,
          0.82,
          0.35,
          0,
          0.6,
        );
      return void B.last(4);
    }
    let t = this.on.get(o.id);
    if (!t) {
      const fresh = [...c.places.values()].some((p) => hypot(p.p.x - o.x, p.p.y - o.y) < 6);
      t = { x: o.x, y: o.y, a: o.a, up: fresh ? 0 : 1, bank: 0, u: 0, from: { x: o.x, y: o.y }, sd: (o.id * 0.618) % 1, puff: 0, flak: 0 };
      this.on.set(o.id, t);
    }
    t.seen = now;
    t.o = o;
    if (o.stage === 'out') {
      if (o.fixed === undefined) {
        o.fixed = o.left;
        o.left = falls_in(c, o.left);
        const d = hypot(o.to.x - o.x, o.to.y - o.y);
        // sent to wait for a battle down there: a new way in
        if (t.l0 === undefined || o.left > t.last + 1) {
          t.again = t.l0 !== undefined;
          t.l0 = max(0.1, o.left);
          t.d0 = d;
        }
        t.last = o.left;
        if (!t.again) {
          const s = t.d0 * min(1, o.left / t.l0);
          o.x = o.to.x - sin(o.a) * s;
          o.y = o.to.y - cos(o.a) * s;
        }
      }
    }
    const f = this.fleet(model_of(o.role, o.age, o.do), o.of);
    if (o.role === 'missile' || o.role === 'sat') this.rocket(o, t, f, real);
    else this.wing(c, o, t, f, dt, real);
  }
  rocket(o, t, f, real) {
    const B = this.stage.war.blasts,
      G = this.grow,
      all = hypot(o.to.x - t.from.x, o.to.y - t.from.y) || 1,
      up = o.role === 'sat';
    let u1 = clamp(1 - hypot(o.to.x - o.x, o.to.y - o.y) / all, 0, 1);
    // a battle down there makes it wait: out of sight, then it comes in once more
    if (t.again && !up) {
      if (o.left > 4) {
        t.u = 0.6;
        t.px = undefined;
        return;
      }
      u1 = 1 - o.left / 10;
    }
    t.u = max(t.u, t.u + (u1 - t.u) * min(1, real * 9));
    const u = t.u,
      ya = this.h(t.from.x, t.from.y) + 1.5,
      yb = up ? 200 : this.h(o.to.x, o.to.y) + 0.5,
      arc = up ? 0 : clamp(all * 0.24, 10, 46),
      k = up ? u * u : u,
      x = t.from.x + (o.to.x - t.from.x) * k,
      z = t.from.y + (o.to.y - t.from.y) * k,
      y = ya + (yb - ya) * (up ? u * u : u) + arc * 4 * u * (1 - u),
      rise = up ? 1.35 - 0.5 * u : atan2(yb - ya + arc * 4 * (1 - 2 * u), all),
      s = min(5, G) * (up ? 1.2 : 1.15);
    t.x = x;
    t.y = z;
    const n = min(4, o.n);
    for (let i = 0; i < n; i++) {
      const w = (i - (n - 1) / 2) * 2.4 * s,
        X = x + cos(o.a) * w,
        Z = z - sin(o.a) * w;
      f?.at(X, y - i * 0.4, Z, rise, o.a, 0, s);
      // smoke and light behind it, by the way it has come
      if ((t.px ?? x) !== x || t.py !== y) {
        const q = 2.2 * s,
          bx = X - sin(o.a) * cos(rise) * q,
          bz = Z - cos(o.a) * cos(rise) * q,
          by = y - sin(rise) * q;
        B.light.put(GLOW, bx, by, bz, 0, 0, 0, 0, 0.1, 1.5 * s, 0.8 * s, 2.6, 1.5, 0.6, 0.9);
        if ((t.puff -= real) <= 0 || i) B.trail(bx, by, bz, 0.9 * s);
      }
    }
    if (t.puff <= 0) t.puff = 0.045;
    t.px = x;
    t.py = y;
    t.h = y;
    B.last(6);
  }
  wing(c, o, t, f, dt, real) {
    const G = this.grow,
      v = SKY.speed[clamp(o.age, 3, 7) - 1],
      heli = o.role === 'strike' && o.age === 5;
    let gx = o.x,
      gy = o.y;
    if (o.stage === 'over') {
      const a = (c.t * v) / 14 + t.sd * 6;
      gx = o.to.x + sin(a) * 14;
      gy = o.to.y + cos(a) * 14;
    } else {
      // a little ahead of where the rules have it, for a machine flies after its point
      gx += sin(o.a) * v * 0.6;
      gy += cos(o.a) * v * 0.6;
    }
    const dx = gx - t.x,
      dy = gy - t.y,
      d = hypot(dx, dy);
    if (d > 45 + v * 4 || dt > 1.5) {
      t.x = gx;
      t.y = gy;
      t.a = o.a;
    } else if (dt > 0) {
      // it cannot turn on the spot: at the target it flies on and comes round in a bow
      const off = turn(atan2(dx, dy) - t.a),
        most = (v / 7) * dt,
        da = d > 0.3 ? clamp(off, -most, most) : 0,
        sp = Math.abs(off) > 1 ? v : v * clamp(0.62 + (0.38 * d) / (v * 0.6 + 0.2), 0.5, 1.7);
      t.a += da;
      t.x += sin(t.a) * sp * dt;
      t.y += cos(t.a) * sp * dt;
      t.bank += (clamp((-da / dt / (v / 7)) * 0.75, -0.75, 0.75) * (heli ? 0.4 : 1) - t.bank) * min(1, real * 4);
    }
    // up from the field, and down again
    const down = o.stage === 'home' && o.left < 3.5;
    t.up = clamp(t.up + (down ? -real * 0.45 : real * 0.34), down ? 0.06 : 0, 1);
    const id = model_of(o.role, o.age, o.do),
      ground = this.h(t.x, t.y);
    t.g = t.g === undefined ? ground : t.g + (ground - t.g) * min(1, real * 2);
    const high = max(13.5, min(KIT[id].fly || 9, 15) * (0.62 + 0.38 * G)), // above the roofs of a castle
      e = ss(0, 1, t.up),
      y = (t.h = max(t.g, -0.4) + 0.4 + high * e),
      pitch = (down ? -0.12 : 0.3) * e * (1 - e) * 4,
      s = G * 0.92 * (KIT[id].size.w > 7 ? 0.8 : 1);
    const swarm = o.role === 'drone',
      n = min(o.n, swarm ? 12 : 7),
      gap = KIT[id].size.w * s * (swarm ? 1.3 : 1.05),
      sa = sin(t.a),
      ca = cos(t.a),
      T = this.stage.t;
    for (let i = 0; i < n; i++) {
      let q = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * gap,
        b = -Math.ceil(i / 2) * gap * 0.75,
        h = 0.18 * s * sin(T * 1.1 + i * 2.1 + t.sd * 6);
      if (swarm) {
        const a = i * 2.4 + T * 0.5;
        q = sin(a) * gap * 0.62 * Math.sqrt(i);
        b = cos(a) * gap * 0.62 * Math.sqrt(i);
        h += 0.4 * s * sin(T * 1.7 + i);
      }
      f?.at(t.x + ca * q + sa * b, y + h, t.y - sa * q + ca * b, pitch, t.a, t.bank, s * (swarm ? 1.4 : 1));
    }
    if (o.esc) {
      const E = this.fleet(model_of('fighter', plane_age(c, o.of, 'fighter') || o.age), o.of);
      for (let i = 0; i < min(4, o.esc); i++) {
        const q = (i % 2 ? 1 : -1) * (n / 2 + 1 + (i >> 1) * 0.6) * gap,
          b = (1 + (i >> 1)) * gap * 0.4;
        E?.at(t.x + ca * q + sa * b, y + 1.4 * s + 0.2 * s * sin(T + i * 3), t.y - sa * q + ca * b, pitch, t.a, t.bank * 1.1, G * 0.92);
      }
    }
    // their guns find them: small dark bursts round the first machine
    if (o.stage === 'out' && ['bomb', 'nuke', 'hunt'].includes(o.do) && o.left < 4 && (t.flak -= dt) <= 0) {
      const B = this.stage.war.blasts,
        r = 3.5 * s;
      t.flak = rr(0.12, 0.34);
      if (this.shoots(c, o)) {
        const x = t.x + sa * r + rr(-r, r),
          z = t.y + ca * r + rr(-r, r),
          h = y + rr(-0.35, 0.35) * r;
        B.light.put(GLOW, x, h, z, 0, 0, 0, 0, 0.14, 0.5 * s, 0.9 * s, 2.4, 1.6, 0.8, 0.9);
        for (let i = 0; i < 3; i++)
          B.smoke.put(PUFF, x, h, z, 0.03 * i, rr(-0.3, 0.3), 0.1, rr(-0.3, 0.3), 2.6, 0.25 * s, 0.75 * s, 0.13, 0.12, 0.12, 0.7, 0, 0.5);
        B.last(3);
      }
    }
  }
  shoots(c, o) {
    let to = null,
      d = 9;
    for (const p of c.places.values()) {
      const e = hypot(p.p.x - o.to.x, p.p.y - o.to.y);
      if (e < d) ((d = e), (to = p));
    }
    return !!to?.owner && to.owner !== o.of && (c.age_of?.(to.owner) ?? 1) > 3;
  }

  // ----- what falls
  thud(x, z, k) {
    const f = this.stage.cam.focus,
      d = hypot(x - f.x, z - f.y) + this.stage.cam.dist * 0.5;
    this.stage.fx.bump(k * clamp(1.25 - d / 130, 0, 1));
  }
  later(t, f) {
    this.soon.push({ t, f });
  }
  blast(e) {
    const B = this.stage.war.blasts,
      x = e.x,
      z = e.y,
      y = this.h(x, z),
      k = this.big,
      n = max(2, e.n || 3);
    if (e.a === 4) return this.nuke(x, z);
    if (e.a === 3) {
      B.orbital(x, y, z, 2.8 * k, 2.6);
      this.later(0.9, () => {
        this.scar(SCORCH, x, z, 7);
        this.scar(CRATER, x, z, 3);
        this.thud(x, z, 0.6);
      });
      return this.fires(x, z, 6, 4, 1.4);
    }
    if (e.a === 2) {
      B.shell(x, y + 0.2, z, 2.7 * k);
      this.scar(CRATER, x, z, 3.2);
      this.thud(x, z, 0.55);
      return this.fires(x, z, 4, 3, 0.3);
    }
    // bombs: a row the way the machines came
    let a = rnd() * 6.28,
      near = 60;
    for (const t of this.on.values()) {
      const d = hypot(t.x - x, t.y - z);
      if (d < near) ((near = d), (a = atan2(x - t.x, z - t.y)), d < 4 && (a = t.a));
    }
    const l = (5 + 1.8 * n) * min(k, 1.6),
      m = Math.round(min(14, 3 + n * 1.6));
    B.carpet(x - sin(a) * l * 0.5, z - cos(a) * l * 0.5, x + sin(a) * l * 0.5, z + cos(a) * l * 0.5, m, 1.35 * k, 1.5);
    this.later(0.5, () => this.thud(x, z, 0.35));
    this.later(1.2, () => this.thud(x, z, 0.35));
    this.fires(x, z, l * 0.5, min(5, 1 + (n >> 1)), 1.6);
  }
  // fires that stay a while, on what stands there when something does
  fires(x, z, r, n, wait, secs = 45, size = 1.3) {
    this.later(wait, () => {
      const B = this.stage.war.blasts,
        w = this.stage.w,
        H = [];
      for (const q of w?.pieces?.values?.() || [])
        if (q.kind === 'house' && !q.dead && hypot(q.p.x - x, q.p.y - z) < r + 2) {
          H.push(q);
          if (H.length > 40) break;
        }
      for (let i = 0; i < n; i++) {
        const q = H.length ? H.splice((rnd() * H.length) | 0, 1)[0] : null,
          a = rnd() * 6.28,
          d = r * Math.sqrt(rnd()),
          X = q ? q.p.x : x + sin(a) * d,
          Z = q ? q.p.y : z + cos(a) * d,
          g = this.h(X, Z);
        if (g < -0.3) continue;
        B.burn(X, g + (q ? 1.1 : 0.2), Z, size * min(1.7, this.big), secs * rr(0.6, 1));
      }
    });
  }
  // machines that were shot down
  wreck(e) {
    let best = null,
      near = 70;
    for (const t of this.on.values()) {
      const d = hypot(t.x - e.x, t.y - e.y);
      if (t.h && d < near) ((near = d), (best = t));
    }
    const o = best?.o,
      a = best?.a ?? rnd() * 6.28,
      y0 = this.h(e.x, e.y);
    for (let i = 0; i < min(3, e.n || 1); i++)
      this.fall.push({
        ...{ x: (best?.x ?? e.x) + rr(-4, 4), z: (best?.y ?? e.y) + rr(-4, 4), y: (best?.h ?? y0 + 13) + rr(-1, 1), a, t: -0.35 * i, vy: 0.6 },
        ...{
          v: o ? SKY.speed[clamp(o.age, 3, 7) - 1] : 8,
          spin: rr(-1, 1) > 0 ? 1.7 : -1.7,
          bank: 0,
          id: o ? model_of(o.role, o.age, o.do) : 'fighter',
          of: o?.of || '',
        },
      });
  }
  falling(real) {
    if (!this.fall.length) return;
    const B = this.stage.war.blasts,
      s = this.grow * 0.92;
    let n = 0;
    for (const p of this.fall) {
      p.t += real;
      if (p.t < 0) {
        this.fall[n++] = p;
        continue;
      }
      p.vy -= real * 7 * min(3, this.grow);
      p.y += p.vy * real;
      p.x += sin(p.a) * p.v * 0.8 * real;
      p.z += cos(p.a) * p.v * 0.8 * real;
      p.bank += p.spin * real;
      const g = this.h(p.x, p.z);
      if (p.y <= g + 0.3) {
        if (g > -0.3) {
          B.shell(p.x, g + 0.3, p.z, 1.2 * this.big);
          B.burn(p.x, g + 0.2, p.z, 1.1 * this.big, 22);
          this.scar(SCORCH, p.x, p.z, 2.2);
        } else B.shell(p.x, g + 0.3, p.z, 0.8 * this.big);
        this.thud(p.x, p.z, 0.25);
        continue;
      }
      this.fall[n++] = p;
      this.fleet(p.id, p.of)?.at(p.x, p.y, p.z, clamp(p.vy * 0.06, -1.1, 0.2), p.a, p.bank, s);
      if (rnd() < real * 34) {
        B.smoke.put(PUFF, p.x, p.y, p.z, 0, 0, 0.4, 0, 3, 0.4 * s, 1.3 * s, 0.1, 0.09, 0.09, 0.75, 0, 0.8);
        B.light.put(GLOW, p.x, p.y, p.z, 0, 0, 0, 0, 0.3, 0.9 * s, 0.4 * s, 2.4, 1, 0.3, 0.8);
      }
      B.last(4);
    }
    this.fall.length = n;
  }
  // One weapon, seen once, whichever of the two events tells it. White, then the blow that comes after the light, the cloud, and a grey sky for a long minute.
  nuke(x, z) {
    const now = this.stage.t;
    if (this.own.some((q) => now - q.at < 20 && hypot(q.x - x, q.y - z) < 30)) return;
    const y = this.h(x, z),
      B = this.stage.war.blasts;
    this.own.push({ x, y: z, r: 30, t: this.c.t, at: now });
    if (this.own.length > 8) this.own.shift();
    B.nuke(x, y, z, 1.1);
    this.later(0.9 + min(4, hypot(x - this.stage.cam.focus.x, z - this.stage.cam.focus.y) / 60), () => this.stage.fx.bump(0.8));
    this.gloom = max(this.gloom, 0.25);
    this.dusk = 75;
    this.next = 0;
    // no fire where the flash was: there is nothing left to burn. Round it the land burns.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * PI + rr(-0.2, 0.2),
        r = rr(23, 38);
      this.fires(x + sin(a) * r, z + cos(a) * r, 4, 1, 1.2 + r * 0.06, 80, 1.7);
    }
  }

  // ----- far above
  orbit(c) {
    if (!this.sats.length) return;
    const G = this.grow;
    for (const s of this.sats) {
      const f = this.fleet(SAT[s.kind] || 'satellite', s.owner),
        seat =
          (s.owner === 'you'
            ? seat_of(c)
            : c.places.get(c.lords.get(s.owner)?.home || c.lords.get(s.owner)?.seat)
          )?.p || NOWHERE,
        w = s.id * 2.4,
        u = (((this.stage.t / 90 + s.id * 0.37) % 1) + 1) % 1,
        l = (u - 0.5) * 520;
      s.x = seat.x + sin(w) * l;
      s.z = seat.y + cos(w) * l;
      s.y = max(0, this.h(s.x, s.z)) + 19 + 6 * min(G, 8);
      f?.at(s.x, s.y, s.z, 0.25, w + PI / 2, 0.2 * sin(this.stage.t * 0.3 + s.id), 0.34 * G);
    }
  }
  // a small light that blinks: that is how one finds them at night
  glow(S) {
    for (const s of this.sats) {
      if (s.y === undefined) continue;
      const k = 0.35 + 0.65 * max(0, sin(this.stage.t * 2.6 + s.id)) ** 6,
        [r, g, b] = s.kind === 'lance' ? [1, 0.5, 0.25] : s.kind === 'shield' ? [0.4, 0.75, 1] : [0.95, 0.95, 1];
      S.put(s.x, s.y, s.z, (1.1 + 0.9 * k) * this.grow, 0, 0, r, g, b, 0.75 * k);
    }
  }

  // ----- lines
  draw_lines(c, d) {
    const L = this.lines,
      w = clamp(d * 0.0075, 0.35, 7),
      h = (x, z) => max(-0.4, this.h(x, z));
    for (const o of this.look) {
      if (o.stage !== 'out' || !['bomb', 'nuke', 'hunt'].includes(o.do) || o.left > 14 || L.n > LINES - 5) continue;
      const r = o.do === 'nuke' ? 22 : 6,
        q = this.on.get(o.id),
        tone = o.of === 'you' ? TONE.gold : TONE.red,
        left = q?.left === undefined ? o.left : min(o.left, q.left);
      if (q) q.left = o.left;
      const k = clamp(1 - left / 14, 0, 1);
      L.ring(o.to.x, o.to.y, r, w, tone, 0.35 + 0.5 * k, h);
      L.ring(o.to.x, o.to.y, r * (1 + 1.6 * (1 - k)), w * 0.8, tone, 0.2 + 0.6 * k, h);
    }
    for (const q of this.reach || NONE) {
      const tone = TONE[q.c] || TONE.gold;
      if (q.r) L.ring(q.x, q.y, q.r, w, tone, 0.8, h);
      if (q.to) {
        L.way(q, q.to, w * 1.1, tone, 0.9, h);
        L.ring(q.to.x, q.to.y, max(6, d * 0.05), w, TONE.red, 0.85, h);
      }
    }
    if (L.n || L.me.busy) L.end();
  }

  // ----- burnt land and the grey sky
  scorched(c, real) {
    const now = this.stage.t;
    if (now >= this.next || now < this.next - 2) {
      this.next = now + 0.5;
      const L = burnt(c),
        f = this.stage.cam.focus;
      for (const q of this.own)
        if (c.t - q.t < HEAL && !L.some((o) => hypot(o.x - q.x, o.y - q.y) < 12))
          L.push({ x: q.x, y: q.y, r: q.r, k: ss(0, SEASON, q.t + HEAL - c.t), t: q.t });
      if (L.length > 4) L.sort((a, b) => hypot(a.x - f.x, a.y - f.y) - hypot(b.x - f.x, b.y - f.y));
      L.length = min(4, L.length);
      this.burn = L;
      this.grey = grey_year(c) ? 1 : 0;
    }
    if (this.dusk > 0) this.dusk -= real;
    this.gloomTo = max(0.8 * (this.grey || 0), this.dusk > 0 ? 0.7 * ss(0, 45, this.dusk) : 0);
    this.gloom += (this.gloomTo - this.gloom) * min(1, real * 0.7);
    if (this.gloom < 0.004 && !this.gloomTo) this.gloom = 0;
    const V = U.uBurn.value;
    for (let i = 0; i < 4; i++) {
      const q = this.burn[i];
      if (!q) {
        V[i].w = 0;
        continue;
      }
      // the ring of the blow lays it down from the middle outwards
      const fresh = this.own.find((o) => hypot(o.x - q.x, o.y - q.y) < 12),
        k = fresh ? ss(0.3, 3.4, now - fresh.at) : 1;
      V[i].set(q.x, q.y, max(1, q.r * (0.25 + 0.75 * k)), q.k * min(1, k * 4));
    }
  }
  // after the hour has set its light: the sun goes behind the ash
  light(dt) {
    const st = this.stage,
      n = st.R.now,
      g = this.gloom,
      fx = st.fx;
    if (!st.battle && fx.trauma > 0) {
      fx.t += dt;
      fx.trauma = max(0, fx.trauma - dt * 1.1);
      st.shake = true;
    }
    if ((!g && !this.dull) || !n?.sunC) return;
    this.dull = g > 0;
    U.uSunC.value.copy(n.sunC).multiplyScalar(1 - 0.8 * g);
    for (const [u, v, k] of [
      [U.uSkyA, n.sky, 0.3],
      [U.uZen, n.zen, 0.45],
      [U.uHor, n.hor, 0.4],
      [U.uHazeS, n.haze, 0.85],
    ]) {
      const l = (v.x * 0.3 + v.y * 0.59 + v.z * 0.11) * (1 - k * g),
        m = 0.7 * g,
        q = 1 - k * g;
      u.value.set(v.x * q + (l - v.x * q) * m, v.y * q + (l - v.y * q) * m, v.z * q + (l * 0.96 - v.z * q) * m);
    }
    U.uAge.value.x *= 1 - 0.5 * g;
  }
}
const NOWHERE = { x: 0, y: 0 };
