// The look of an age: colour of the whole picture, haze, brush, lamps, smoke over working towns, and the step from one age into the next. Everything is a number that the last pass of
// render.js or the shared light (gl.js) reads: no pass and no picture of its own.
//   AGE_LOOK[1..7]       the table. An age without a row looks like the one before
//   new AgeLook()        render.js holds one: R.ages
//     .set(n, sec, at)   to the look of age n. sec > 0: it goes out over the land in a ring from `at` {x, y} (left out: from your seat, or the middle of the picture)
//     .step(dt) .place(rig)   in every picture · .smoke(stage, sprites)  smoke over towns with works, at most 60 puffs
//     .flash(0..1)       a white picture for a moment. Never more than 3 in a second, none when `flashes.on` is false
//   flash_ok(small)      may something flash now? `small`: a light in a part of the picture; it gives way to the big ones
//   air_of(c, pl)        0..1, how thick the smoke of its works lies over a place
import * as THREE from 'three';
import { U } from './gl.js';
import { town_of } from '../sim/towns.js';

const FIRE = [1, 0.47, 0.13];
// tint, sat, con, haze, edge (how much of the brush is seen): play.md 15 · night: saturation after dark · lamp, lamp2: colour of lamps, two kinds side by side · cold: 0 fire .. 1 all lamps are new ones
// air: colour of the smoke in the streets · aurora: at night over the horizon
export const AGE_LOOK = {
  1: { tint: [1, 1, 1], sat: 1.12, con: 1, haze: 1, edge: 1 },
  2: { tint: [1.01, 1, 0.98], sat: 1.1, con: 1.03, haze: 0.8, edge: 0.8, lamp: [1, 0.56, 0.2], cold: 0.8 },
  3: { tint: [1.04, 0.98, 0.88], sat: 0.86, con: 1.05, haze: 1.7, edge: 0.6, lamp: [0.95, 0.64, 0.25], cold: 0.9, air: [0.62, 0.46, 0.3] },
  4: { tint: [0.97, 1, 0.98], sat: 0.72, con: 1.1, haze: 1.4, edge: 0.5, lamp: [0.72, 0.51, 0.27], cold: 0.9, air: [0.5, 0.5, 0.48] },
  5: { tint: [1, 1, 1.02], sat: 1.02, con: 1.04, haze: 0.7, edge: 0.2, lamp: [0.62, 0.67, 0.8], cold: 1, air: [0.55, 0.56, 0.6] },
  6: { tint: [0.97, 1, 1.05], sat: 1.06, night: 1.22, con: 1.06, haze: 0.5, edge: 0.1, lamp: [0.14, 0.74, 0.8], lamp2: [1, 0.32, 0.62], cold: 1 },
  7: { tint: [0.98, 1, 1.06], sat: 1, con: 1.08, haze: 0.4, edge: 0, lamp: [0.66, 0.7, 1], lamp2: [1, 0.7, 0.34], cold: 1, aurora: 1 },
};
const row = (n) => {
  while (n > 1 && !AGE_LOOK[n]) n--;
  return AGE_LOOK[n] ?? AGE_LOOK[1];
};
const ss = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- flashes
export const flashes = { on: true };
const big = [],
  small = [];
export function flash_ok(little = false) {
  const t = U.uTime.value;
  for (const l of [big, small]) while (l.length && (t - l[0] >= 1 || t < l[0])) l.shift();
  if (big.length + small.length >= (little ? 2 : 3)) return false; // the last one of a second is kept for a big one
  (little ? small : big).push(t);
  return true;
}

// ---------------------------------------------------------------- the air over a town
const SMOKY = {
    coalplant: 3,
    steelworks: 2.5,
    engine: 2,
    coal_oil: 2,
    refinery: 2,
    oilplant: 1.5,
    tankworks: 1.2,
    kiln: 1,
    gunfoundry: 0.8,
    station: 0.5,
    powdermill: 0.4,
  },
  EVERY = [0, 0, 0.3, 0.22, 0.06, 0, 0]; // every town burns coal in these ages
export function air_of(c, pl) {
  if (!c.full || !pl.owner) return 0;
  const age = c.age_of?.(pl.owner) ?? 1;
  let k = 0;
  for (const q of town_of(c, pl).pieces) if (!q.dead && SMOKY[q.sub]) k += SMOKY[q.sub];
  return Math.min(1, (pl.kind === 'village' || pl.kind === 'site' ? 0.35 : 1) * EVERY[age - 1] + k / 8 + (pl.smog ? 0.3 : 0));
}

const LAMP = { r: 1, g: 0.36, b: 0.08, fire: true };
const PUFFS = 60,
  LOOK = 1.5; // seconds between two looks at which towns smoke
export class AgeLook {
  constructor() {
    this.n = 1;
    this.run = null;
    this.white = 0;
    this.air = 0; // over the place you look at, and where it goes to
    this.airTo = 0;
    this.known = new Map(); // place id: its air
    this.near = [];
    this.next = 0;
    this.lampFrom = new THREE.Vector4();
    this.lampBFrom = new THREE.Vector3();
    this.set(1);
  }
  set(n, sec = 0, at = null) {
    const L = row(n);
    this.n = n;
    this.look = L;
    this.lampTo ??= new THREE.Vector4();
    this.lampBTo ??= new THREE.Vector3();
    this.lampFrom.copy(U.uLamp.value);
    this.lampBFrom.copy(U.uLampB.value);
    this.lampTo.set(...(L.lamp || FIRE), L.cold || 0);
    this.lampBTo.set(...(L.lamp2 || L.lamp || FIRE));
    // the picture before stays outside the ring
    U.uAge2.value.copy(U.uAge.value);
    U.uTint2.value.copy(U.uTint.value);
    this.edge = U.uAge.value.w;
    U.uTint.value.set(...L.tint);
    U.uAge.value.set(this.sat(), L.con, L.haze, this.edge);
    this.run = { t: 0, s: sec, at };
    if (!sec) this.end();
  }
  sat() {
    const L = this.look;
    return L.sat + ((L.night ?? L.sat) - L.sat) * U.uNight.value;
  }
  end() {
    U.uAge.value.w = this.look.edge;
    U.uLamp.value.copy(this.lampTo);
    U.uLampB.value.copy(this.lampBTo);
    U.uTurn.value.w = 0;
    this.run = null;
  }
  flash(k) {
    if (flashes.on && k > this.white + 0.05 && flash_ok()) this.white = Math.min(1, k);
  }
  // a light that glows and fades by itself (blasts.js): only its rise is a flash
  watch(level) {
    if (level > (this.was || 0) + 0.05) this.flash(level);
    this.was = level;
  }
  step(dt) {
    U.uAge.value.x = this.sat();
    if (this.white) this.white = Math.max(0, this.white - dt * (0.5 + 1.6 * this.white));
    U.uShine.value.x = 0.85 * this.white * this.white;
    U.uShine.value.y = (this.look.aurora || 0) * U.uNight.value;
    this.air += (this.airTo - this.air) * Math.min(1, dt * 0.8);
    U.uAir.value.w = 0.3 * this.air;
    const r = this.run;
    if (!r) return;
    r.t += dt;
    const k = Math.min(1, r.t / r.s),
      e = k * k * (3 - 2 * k);
    U.uAge.value.w = this.edge + (this.look.edge - this.edge) * e;
    U.uLamp.value.lerpVectors(this.lampFrom, this.lampTo, e);
    U.uLampB.value.lerpVectors(this.lampBFrom, this.lampBTo, e);
    U.uTurn.value.w = 1 - ss(0.8, 1, k);
    if (k >= 1) this.end();
  }
  // where the ring is, the old heart, and the air where you look
  place(rig) {
    const c = rig.stage?.c,
      r = this.run,
      f = rig.focus,
      h = c?.full && c.places?.get('home')?.p;
    if (c !== this.c) {
      // another game: its places and their air are not this one's
      this.c = c;
      this.known.clear();
      this.near.length = 0;
      this.next = this.one = 0;
    }
    if (h) U.uHeart.value.set(h.x, h.y, 16);
    else U.uHeart.value.z = -9;
    if (r) {
      if (!r.at) {
        const s = c?.places?.get(c.play?.seat || 'home')?.p;
        r.at = s && Math.hypot(s.x - f.x, s.y - f.y) < rig.dist * 0.8 ? { x: s.x, y: s.y } : { x: f.x, y: f.y };
      }
      const k = Math.min(1, r.t / (r.s || 1)),
        far = Math.max(80, rig.dist * 3.2);
      U.uTurn.value.set(r.at.x, r.at.y, far * Math.pow(k, 1.7) * 1.25, U.uTurn.value.w);
    }
    if (!c?.full) {
      this.airTo = this.air = 0;
      return;
    }
    const t = U.uTime.value;
    if (t >= this.next || t < this.next - LOOK) {
      this.next = t + LOOK;
      let best = null,
        bd = 45;
      this.near.length = 0;
      const R = rig.dist * 1.3 + 30;
      for (const p of c.places.values()) {
        const d = Math.hypot(p.p.x - f.x, p.p.y - f.y);
        if (d < bd) ((bd = d), (best = p));
        if (d < R) this.near.push(p);
      }
      this.airTo = best ? this.of(c, best, true) * (1 - ss(25, 45, bd)) : 0;
      const a = AGE_LOOK[best && best.owner ? c.age_of(best.owner) : this.n]?.air;
      if (a) U.uAir.value.set(a[0], a[1], a[2], U.uAir.value.w);
      this.one = 0;
    } else if (this.one < this.near.length) this.of(c, this.near[this.one++], true); // one place a picture
  }
  of(c, pl, look) {
    if (look) this.known.set(pl.id, air_of(c, pl));
    return this.known.get(pl.id) || 0;
  }
  // the glow of a standing lamp at a spot, the same sum as newLamp() and lampCol() in gl.js. fire: does a flame burn there
  lamp(x, z) {
    const o = LAMP,
      h = U.uHeart.value,
      L = U.uLamp.value,
      k = L.w * ss(h.z, h.z + 2, Math.hypot(x - h.x, z - h.y));
    o.fire = k < 0.85;
    if (k <= 0) return ((o.r = 1), (o.g = 0.36), (o.b = 0.08), o); // no object made per lamp
    const C = (Math.floor(x / 4) + Math.floor(z / 4)) & 1 ? U.uLampB.value : L;
    o.r = 1 + (C.x - 1) * k;
    o.g = 0.36 + (C.y - 0.36) * k;
    o.b = 0.08 + (C.z - 0.08) * k;
    return o;
  }
  // from high up the chimneys are too small to see: a few large puffs over each town with works
  smoke(st, S) {
    const c = st.c,
      d = st.cam.dist,
      o = ss(70, 100, d) * (1 - ss(330, 430, d));
    if (!c?.full || o < 0.02) return;
    const t = st.t;
    let n = 0;
    for (const p of this.near) {
      const a = this.known.get(p.id) || 0;
      if (a < 0.08) continue;
      const m = Math.min(PUFFS - n, Math.ceil(a * 16)),
        sd = (p.p.x * 0.37 + p.p.y * 0.71) % 1,
        z = 0.7 + d * 0.004;
      for (let q = 0; q < m; q++) {
        const u = (((q * 0.618 + t * 0.021 + sd) % 1) + 1) % 1,
          w = 5 * Math.sin(q * 2.4 + sd * 9);
        S.put(
          p.p.x + w + u * 15 * z,
          5 + Math.pow(u, 0.8) * 13 * z,
          p.p.y + 5 * Math.cos(q * 2.4 + sd * 7) - u * 4,
          (2 + u * 6) * z,
          2,
          (q * 0.31 + sd * sd) % 1,
          0.3,
          0.275,
          0.25,
          0.95 * o * Math.pow(1 - u, 1.2) * Math.min(1, u * 6) * (0.5 + 0.5 * a),
        );
      }
      n += m;
      if (n >= PUFFS) return;
    }
  }
}
