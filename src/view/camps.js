// What the land shows of a place that has had enough (sim/rebels.js, docs/full/world.md 9.4):
//   1 whispers: chalk marks before the doors, boards over windows, your banner hung upside down · 2 a camp: tall smoke and a ragged flag in the wood
//   3 the day before: torches, people and a bonfire before the gate · 4 a rising: a barricade that burns
//   and where robbers hold a camp or a ruin: their tents round a fire, a dark flag, smoke one sees from afar, and the men themselves
// class Camps: new Camps(scene, march) · draw(campaign, dt, {dist, x, z}) once a picture · clear()
// The tents of a camp against you are those of its army (march.js); a camp that drinks to your health is drawn here.
import * as THREE from 'three';
import { U, lamps } from './gl.js';
import { part, rod, M } from './models.js';
import { Props, Puffs, ownerLook } from './fx.js';
import { tentG, trimG } from './march.js';
import { era_for } from './late_things.js';
import { Tents, camp_style, door_light } from './tents.js';
import { stage_of } from '../sim/rebels.js';
import { count } from '../sim/city.js';
import { known_place } from '../sim/fog.js';
import { Defs } from '../sim/defs.js';
const PI = Math.PI,
  WOOD = '#6b4a2b|1',
  frac = (x) => x - Math.floor(x),
  hash = (a, b = 0) => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453),
  EYE = 95, // small things are drawn so near
  SMOKE = 330, // and smoke so far
  PEOPLE = 14,
  // robbers and rebels, two kinds an age: they carry what is lost and sold in it
  MEN = [['raider', 'spear'], ['raider', 'spear'], ['raider', 'rifle'], ['raidtroop', 'infantry'], ['raidtroop', 'mechrifle'], ['exo', 'mechrifle'], ['exo', 'mechrifle']]; // prettier-ignore

// three signs in chalk, flat on the ground: a flame, a crossed-out crown, a broken ring
const line = (x0, z0, x1, z1, w = 0.07) => {
  const l = Math.hypot(x1 - x0, z1 - z0) + w;
  return part(new THREE.BoxGeometry(w, 0.012, l), '#d9d4c4|0', [(x0 + x1) / 2, 0.03, (z0 + z1) / 2], [0, Math.atan2(x1 - x0, z1 - z0), 0]);
};
const path = (P) => P.slice(1).map((p, i) => line(...P[i], ...p));
const chalk = [
  () => M(path([[-0.3, 0.45], [-0.42, 0.05], [-0.16, -0.2], [0, -0.6], [0.14, -0.15], [0.4, 0.1], [0.28, 0.45], [-0.3, 0.45]])), // prettier-ignore
  () => M([...path([[-0.42, 0.3], [-0.48, -0.3], [-0.2, 0], [0, -0.42], [0.2, 0], [0.48, -0.3], [0.42, 0.3], [-0.42, 0.3]]), line(-0.6, 0.55, 0.6, -0.55, 0.1)]), // prettier-ignore
  () =>
    M([
      ...path(Array.from({ length: 10 }, (_, i) => [Math.sin(0.5 + i * 0.58) * 0.45, Math.cos(0.5 + i * 0.58) * 0.45])),
      line(-0.15, 0.2, 0.15, -0.2, 0.09),
    ]),
];
const boards = () =>
  M([
    part(new THREE.BoxGeometry(0.95, 0.15, 0.05), '#574634|1', [0, 0.95, 0], [0, 0, 0.32]),
    part(new THREE.BoxGeometry(0.95, 0.15, 0.05), '#4c3c2c|1', [0, 0.95, 0.05], [0, 0, -0.36]),
    part(new THREE.BoxGeometry(0.85, 0.13, 0.05), '#5f4e3b|1', [0, 0.55, 0.02], [0, 0, 0.06]),
  ]);
const pole = (h, r = 0.04) => rod([0, -0.1, 0], [0, h, 0], r, WOOD, 6);
// a flag torn at the end; its cloth takes the colour of the place it is put at
const flagG = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (const [x, y] of [[1.55, -0.1], [1.2, -0.3], [1.6, -0.5], [1.15, -0.62], [1.45, -0.95], [0, -0.85]]) s.lineTo(x, y); // prettier-ignore
  return M([part(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), '#ffffff|0', [0.03, 0, 0])]);
};
const torchG = () =>
  M([rod([0, -0.1, 0], [0, 1.55, 0], 0.035, WOOD, 5), part(new THREE.CylinderGeometry(0.075, 0.05, 0.24, 6), '#2a1c12|0', [0, 1.6, 0])]);
const pyreG = () =>
  M(
    Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * 2 * PI;
      return rod([Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62], [Math.sin(a) * 0.06, 1.25, Math.cos(a) * 0.06], 0.07, i % 2 ? WOOD : '#4a3020|1', 5);
    }),
  );
// tables, a ladder, barrels and a cart wheel thrown on a heap
const heapG = () => {
  const L = [];
  for (let i = 0; i < 7; i++)
    L.push(
      part(
        new THREE.BoxGeometry(1.2 + hash(i) * 0.7, 0.09, 0.4),
        i % 2 ? '#4f3e2d|1' : '#3e3024|1',
        [(hash(i, 3) - 0.5) * 1.7, 0.2 + i * 0.13, (hash(i, 5) - 0.5) * 0.6],
        [hash(i, 7) - 0.5, hash(i, 9) * 1.2 - 0.6, hash(i, 11) * 0.9 - 0.45],
      ),
    );
  for (const [x, z] of [[-0.95, 0.35], [0.9, -0.3], [0.4, 0.55]]) L.push(part(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 9), '#46352a|1', [x, 0.3, z])); // prettier-ignore
  L.push(part(new THREE.TorusGeometry(0.42, 0.05, 5, 14), WOOD, [-0.2, 0.75, 0.5], [0.4, 0, 0]));
  return M(L);
};

export class Camps {
  constructor(scene, march) {
    const P = (g, n) => new Props(scene, g, n);
    this.march = march;
    this.s = {
      chalk0: P(chalk[0](), 60),
      chalk1: P(chalk[1](), 60),
      chalk2: P(chalk[2](), 60),
      boards: P(boards(), 90),
      pole: P(M([pole(3.6)]), 24),
      tall: P(M([pole(6.4, 0.06)]), 12),
      flag: P(flagG(), 36),
      torch: P(torchG(), 120),
      pyre: P(pyreG(), 12),
      heap: P(heapG(), 40),
      tent: P(tentG(), 24),
      trim: P(trimG(), 24),
    };
    this.late = new Tents(scene, 48, 4);
    this.puffs = new Puffs(scene, 700);
    this.puffs.me.renderOrder = 11.1;
    this.lay = new Map(); // what lies where in a place, laid out once
    this.folk = new Map(); // place -> men taken from the crowd of the march
    this.t = 0;
  }
  clear() {
    this.c = null;
    this.lay.clear();
    this.folk.clear(); // their crowd is cleared by the march itself
    this.end();
  }
  end() {
    for (const k in this.s) this.s[k].end();
    this.late.end();
    this.puffs.end();
  }
  // houses with a mark, the square before the gate
  plan(c, pl) {
    const key = c.land.plan_rev + '/' + pl.owner,
      o = this.lay.get(pl.id);
    // houses are built all the time: it is looked at again after five seconds
    if (o && (o.key === key || this.t - o.t < 5)) return o;
    const doors = [];
    for (const q of c.land.pieces.values()) {
      if (q.kind !== 'house' || q.dead || q.place !== pl.id || q.sub === 'well' || q.sub === 'market' || Defs.HOUSE[q.sub]?.flat || q.d > 7) continue;
      const f = q.f();
      doors.push({ x: q.p.x + f.x * (q.d / 2), y: q.p.y + f.y * (q.d / 2), fx: f.x, fy: f.y, a: Math.atan2(f.x, f.y), k: hash(q.id), id: q.id });
    }
    doors.sort((a, b) => a.k - b.k);
    const g = c.gate_of(pl),
      a = Math.atan2(g.x - pl.p.x, g.y - pl.p.y),
      free = (r, turn) => {
        for (let i = 0; i < 14; i++) {
          const b = a + turn + i * 0.45 * (i % 2 ? 1 : -1),
            p = { x: g.x + Math.sin(b) * (r + (i >> 2)), y: g.y + Math.cos(b) * (r + (i >> 2)) };
          if (this.march.open(p.x, p.y, 1.2)) return p;
        }
        return null;
      },
      n = { key, t: this.t, doors, mid: free(3.5, 0), a, heaps: [] };
    if (n.mid) {
      // five heaps round the fire, where there is room; the way to the gate side first
      for (let i = 0; i < 24 && n.heaps.length < 5; i++) {
        const b = a + PI + (i % 12) * 0.5236,
          r = i < 12 ? 4.4 : 6,
          p = { x: n.mid.x + Math.sin(b) * r, y: n.mid.y + Math.cos(b) * r, a: b };
        if (n.heaps.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 2.6) && this.march.open(p.x, p.y, 0.55)) n.heaps.push(p);
      }
      n.ring = [];
      for (let i = 0; i < PEOPLE; i++) {
        const b = i * 2.39996,
          r = 2.1 + 1.9 * Math.sqrt(i / PEOPLE) + hash(i, 4) * 0.4,
          p = { x: n.mid.x + Math.sin(b) * r, y: n.mid.y + Math.cos(b) * r, a: b + PI };
        if (this.march.open(p.x, p.y, 0.25)) n.ring.push(p);
      }
    }
    this.lay.set(pl.id, n);
    return n;
  }
  flame(x, y, z, s, k) {
    const P = this.puffs,
      t = this.t;
    for (let i = 0; i < 2; i++)
      P.put(
        x + 0.1 * s * Math.sin(i * 3 + k),
        y,
        z + 0.1 * s * Math.cos(i * 3 + k),
        s * (1 + 0.14 * Math.sin(t * 9 + i * 2 + k)),
        1,
        frac(k * 0.37 + i * 0.21),
        0,
        0,
        1,
        1,
        1,
        1,
      );
    P.put(x, y + 0.2 * s, z, s * 3.4, 0, 0, 0, 0, 1, 0.38, 0.09, 0.3);
  }
  // a column that is seen over hills: larger the farther you are
  smoke(x, y, z, high, wide, k, dark, n = 9) {
    for (let i = 0; i < n; i++) {
      const q = frac(i / n + this.t * 0.045 + k * 0.3),
        v = dark ? 0.06 : 0.42;
      this.puffs.put(
        x + q * q * high * 0.35 + 0.3 * Math.sin(this.t * 0.5 + i),
        y + q * high,
        z - q * high * 0.12,
        wide * (0.35 + q * 1.5),
        2,
        frac(k * 0.31 + i * 0.27),
        q,
        i,
        v,
        v * 0.96,
        v * 0.92,
        0.85 * Math.sin(PI * Math.min(1, q * 1.05 + 0.1)),
      );
    }
  }
  flag(x, y, z, h, k, col, down = 0) {
    this.s.flag.at(
      x,
      y + h - (down ? 0.9 : 0.1),
      z,
      0,
      0.6 + 0.35 * Math.sin(this.t * 1.7 + k),
      down ? PI : 0.06 * Math.sin(this.t * 3 + k),
      down ? 0.85 : 1,
      0.5,
      frac(k),
      0,
      ...col,
    );
  }
  // a tent of those who live in the wood: they have what their age has, in worn colours
  tent(age, x, y, z, a, k, col) {
    if (age) {
      this.late.put(age, false, x, y, z, a, 1, k, [col[0] * 0.3, col[1] * 0.27, col[2] * 0.25]);
      if (age > 1) door_light(this.puffs, U.uNight.value, x, y, z, a);
      return;
    }
    this.s.tent.at(x, y, z, 0, a, 0, 1, 0, k, 0, ...col);
    this.s.trim.at(x, y, z, 0, a, 0, 1, 0, k, 0);
  }
  // robbers in a camp or a ruin: where their fire, tents and men are
  nest(c, pl) {
    const key = 'nest' + c.land.plan_rev,
      o = this.lay.get(pl.id);
    if (o && (o.key === key || this.t - o.t < 5)) return o;
    const n = { key, t: this.t, mid: null, tents: [], ring: [] };
    for (let i = 0; i < 40 && !n.mid; i++) {
      const r = i * 0.25,
        p = { x: pl.p.x + Math.sin(i * 2.4) * r, y: pl.p.y + Math.cos(i * 2.4) * r };
      if (this.march.open(p.x, p.y, 1.2)) n.mid = p;
    }
    if (n.mid) {
      const at = (b, r) => ({ x: n.mid.x + Math.sin(b) * r, y: n.mid.y + Math.cos(b) * r, a: b + PI });
      for (let i = 0; i < 9 && n.tents.length < 4; i++) {
        const p = at(0.5 + i * 0.7, 5.4);
        if (n.tents.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 3.4) && this.march.open(p.x, p.y, 0.9)) n.tents.push(p);
      }
      for (let i = 0; i < PEOPLE; i++) {
        const p = at(i * 2.39996, 1.9 + 1.5 * Math.sqrt(i / PEOPLE) + hash(i, 4) * 0.4);
        if (this.march.open(p.x, p.y, 0.25)) n.ring.push(p);
      }
    }
    this.lay.set(pl.id, n);
    return n;
  }
  people(c, pl, L, look = 'rebels') {
    const K = this.march.crowd,
      had = this.folk.get(pl.id);
    if (!L) {
      if (had) for (const m of had) K.drop(m.i);
      this.folk.delete(pl.id);
      return;
    }
    if (had) return;
    const era = Math.min(6, era_for(c, 'you')),
      who = K.look(look, c.land),
      out = [];
    L.forEach((p, j) => {
      const i = K.take(MEN[era][j % 3 ? 0 : 1], p.x, c.land.height(p), p.y, p.a);
      if (i < 0) return;
      K.who[i] = who;
      K.team[i] = 0;
      out.push({ i, p, k: j });
    });
    this.folk.set(pl.id, out);
  }
  draw(c, dt, eye) {
    if (!c.full) return;
    if (this.c !== c) {
      this.clear();
      this.c = c;
    }
    this.t += dt;
    const S = this.s,
      t = this.t,
      h = (x, y) => c.land.height({ x, y }),
      red = ownerLook('rebels', c.land).c1,
      age = camp_style(era_for(c, 'you')), // robbers and rebels have no age of their own: they have what is sold in yours
      gone = new Set(this.folk.keys());
    for (const k of c.camps || []) {
      const d = Math.hypot(k.x - eye.x, k.y - eye.z);
      if (d > SMOKE || (k.owner !== 'you' && !known_place(c, k.place))) continue;
      const y = h(k.x, k.y),
        far = 1 + Math.min(1.6, eye.dist / 90);
      this.smoke(k.x + 0.6, y + 1.2, k.y, 13 * far, 1.3 * far, k.id, false, 14);
      if (eye.dist > 150) continue;
      const fx = k.x + 2.1,
        fy = k.y - 1.6;
      S.tall.at(fx, h(fx, fy), fy, 0, 0, 0.05);
      const own = k.owner === 'you' ? red : ownerLook('you', c.land).c1;
      this.flag(fx, h(fx, fy), fy, 6.4, k.id, own);
      if (k.army) continue;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.5 + k.id,
          x = k.x + Math.sin(a) * 3,
          z = k.y + Math.cos(a) * 3;
        if (!this.march.open(x, z, 0.9)) continue;
        this.tent(age, x, h(x, z) - 0.03, z, a + PI, hash(i), [0.62, 0.55, 0.42]);
      }
      S.pyre.at(k.x, y, k.y, 0, 0, 0, 0.55);
      this.flame(k.x, y + 0.2, k.y, 0.5, k.id);
      lamps.moving.push({ x: k.x, y: y + 1, z: k.y, k: 1.6 });
    }
    for (const pl of c.places.values()) {
      const d = Math.hypot(pl.p.x - eye.x, pl.p.y - eye.z);
      if (d > SMOKE) continue;
      if (pl.owner === 'robbers' && (pl.kind === 'site' || pl.kind === 'ruin') && known_place(c, pl.id) && count(pl.garrison) > 0) {
        const N = this.nest(c, pl);
        if (!N.mid) continue;
        const { x, y: z } = N.mid,
          y = h(x, z);
        this.smoke(x, y + 1.2, z, 13, 1.3 * (1 + Math.min(1.6, eye.dist / 90)), hash(pl.p.x, pl.p.y) * 9, true, 14);
        if (eye.dist > 150) continue;
        S.tall.at(x + 2.3, h(x + 2.3, z - 1.8), z - 1.8, 0, 0, 0.05);
        this.flag(x + 2.3, h(x + 2.3, z - 1.8), z - 1.8, 6.4, 3, ownerLook('robbers', c.land).c1);
        for (const [i, q] of N.tents.entries()) {
          this.tent(age, q.x, h(q.x, q.y) - 0.03, q.y, q.a, hash(i), [0.5, 0.42, 0.32]);
        }
        S.pyre.at(x, y, z, 0, 0, 0, 0.55);
        this.flame(x, y + 0.2, z, 0.5, 3);
        lamps.moving.push({ x, y: y + 1, z, k: 1.6 });
        // in a fight the battle draws them
        if (d < EYE && !c.fights.some((f) => f.place === pl.id)) {
          gone.delete(pl.id);
          this.people(c, pl, N.ring.slice(0, Math.max(3, count(pl.garrison))), 'robbers');
        }
        continue;
      }
      const n = stage_of(c, pl);
      if (!n || (pl.owner !== 'you' && !known_place(c, pl.id))) continue;
      const near = d < EYE && eye.dist < EYE + 25;
      if (!near && n < 3) continue;
      const L = this.plan(c, pl);
      if (near) {
        const many = Math.ceil(L.doors.length * (n > 1 ? 0.6 : 0.35));
        for (let i = 0; i < many && i < 40; i++) {
          const q = L.doors[i];
          if (q.k < 0.32) S.boards.at(q.x + q.fx * 0.06, h(q.x, q.y) + 0.1, q.y + q.fy * 0.06, 0, q.a, 0, 1, 0, q.k, 0);
          const x = q.x + q.fx * 0.95,
            z = q.y + q.fy * 0.95;
          S['chalk' + (q.id % 3)].at(x, h(x, z), z, 0, q.a, 0, 0.85, 0, q.k, 0);
        }
      }
      if (!L.mid) continue;
      const { x, y: z } = L.mid,
        y = h(x, z);
      if (n < 3) {
        S.pole.at(x, y, z, 0, 0, 0.04);
        this.flag(x, y, z, 3.6, L.a, ownerLook(pl.owner, c.land).c1, 1); // his own banner, upside down
        continue;
      }
      S.pyre.at(x, y, z, 0, 0, 0, 1);
      this.flame(x, y + 0.35, z, n > 3 ? 1.5 : 1.1, L.a);
      this.smoke(x, y + 1.6, z, 15, 1.5, L.a, true, 14);
      lamps.moving.push({ x, y: y + 1.6, z, k: 2.6 });
      if (!near) continue;
      for (const [i, q] of L.heaps.entries()) {
        S.heap.at(q.x, h(q.x, q.y), q.y, 0, q.a, 0, 1, 0, hash(i), 0);
        if (n > 3) this.flame(q.x, h(q.x, q.y) + 0.8, q.y, 0.9, i);
      }
      S.pole.at(x + 1.3, y, z, 0, 0, 0.03);
      this.flag(x + 1.3, y, z, 3.6, L.a, pl.owner === 'you' ? red : ownerLook('you', c.land).c1);
      for (let i = 0; i < 9; i++) {
        const b = i * 0.7,
          tx = x + Math.sin(b) * 5.2,
          tz = z + Math.cos(b) * 5.2;
        if (!this.march.open(tx, tz, 0.3)) continue;
        S.torch.at(tx, h(tx, tz), tz, 0, b, 0.05);
        this.flame(tx, h(tx, tz) + 1.68, tz, 0.26, i);
      }
      if (n === 3) {
        gone.delete(pl.id);
        this.people(c, pl, L.ring);
        const K = this.march.crowd;
        for (const m of this.folk.get(pl.id) || []) {
          const s = t * 0.8 + m.k,
            px = m.p.x + 0.05 * Math.sin(s),
            pz = m.p.y + 0.05 * Math.cos(s);
          K.set(m.i, px, h(px, pz), pz, 0, 0);
          K.face[m.i] = m.p.a;
        }
      }
    }
    for (const id of gone) this.people(c, { id }, null);
    this.end();
  }
}
