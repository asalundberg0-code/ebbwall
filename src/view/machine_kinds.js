// Guns, tanks, robots and titans in a fight: the shapes of kits/machines.js as KINDS for class Machines, and what they do: roll, aim, kick, smoke, burn, lie broken where they stood (docs/full/war.md 14).
// WAR[kind] = how one kind of soldier of sim/units.js looks. A new gun or tank is one row here; a kind of a kingdom (SPECIALS) takes the row of its base kind if it has none of its own.
//   kit: shape · size · crew: men who serve it (drawn by Crew) · boom: how big the shot looks · powder: thick white smoke that stays · kick: tiles the whole thing jumps back · rock: how far it rears up · slide: tiles the barrel slides · lift: how much higher it points at its full range
//   turn: how fast it turns · track: [half width, WHEEL | TREAD | STEP] · hover: how high it floats · fire: seconds the wreck burns
// class WarMachines: new WarMachines(war) · start(b) · draw(b, dt, mix): once a picture in a fight · rest(stage, dt): once every picture · hide: per kind 1 = not a man, far_men.js leaves it out · busy(group): do machines fire here
// Wrecks and tracks lie in places of the land, so they are still there after the fight. Nothing here changes the rules.
import * as THREE from 'three';
import { Machines, HEAD } from './machines.js';
import { KIT as BASE_KIT, CAMO } from './kits/machines.js';
import { KIT as MORE } from './kits/machines_more.js';
import { KIT as AIR } from './kits/air.js';
import { paintMat, ownerLook, MINE, eyeAt, link, tint, worldOf } from './fx.js';
import { reseed } from './models.js';
import { Soldiers } from './soldiers.js';
import { Tracks, WHEEL, TREAD, STEP } from './tracks.js';
import { SCORCH } from './scars.js';
import { cue } from './fight.js';
import { Battle } from '../sim/battle.js';
import { row_of, SPECIALS } from '../sim/units.js';
import { WEAP_IDS } from '../sim/armies.js';
const PI = Math.PI,
  T2 = PI * 2,
  SHOOT = 4,
  PUSH = 7,
  FILL = 8,
  FLEE = 9,
  DIE = 10,
  GONE = 11,
  PUFF = 2,
  TONGUE = 5,
  SPARK = 3,
  GLOW = 0,
  FAR = 64, // from here on the plain shape is enough
  rnd = Math.random,
  rr = (a, b) => a + (b - a) * rnd(),
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  near = (a) => a - Math.round(a / T2) * T2,
  to = (a, b, k) => a + clamp(b - a, -k, k);
export const KIT = { ...BASE_KIT, swarm_drone: AIR.swarm_drone, ...MORE };

const gun = { crew: 3, turn: 0.9, fire: 7 },
  steel = { rock: 0.05, kick: 0.07, slide: 0.32, turn: 1.4, fire: 32, boom: 0.95, lift: 0.1 };
export const WAR = {
  // 2 gunpowder
  cannon: { ...gun, kit: 'field_cannon', boom: 1.15, powder: 1, kick: 0.62, rock: 0.09, lift: 0.1, track: [0.46, WHEEL] },
  bombard: { ...gun, kit: 'siege_gun', crew: 4, boom: 1.7, powder: 1.5, kick: 0.5, rock: 0.07, lift: 0.14, turn: 0.5, track: [0.7, WHEEL] },
  // 3 steam
  gatling: { ...gun, kit: 'gatling', crew: 2, boom: 0.4, track: [0.46, WHEEL], turn: 1.4, spin: 1 },
  howitzer: { ...gun, kit: 'howitzer', boom: 1.25, powder: 0.7, kick: 0.4, rock: 0.1, slide: 0.2, lift: 0.2, track: [0.56, WHEEL] },
  siegemortar: {
    ...gun,
    kit: 'mortar',
    size: 1.5,
    crew: 4,
    boom: 1.8,
    powder: 1.3,
    kick: 0.22,
    rock: -0.06,
    lift: 0.1,
    turn: 0.4,
    track: [0.6, WHEEL],
  },
  rocketcart: { ...gun, kit: 'rocket_cart', crew: 2, boom: 0.8, powder: 1, kick: 0.1, rock: 0.03, lift: 0.12, track: [0.5, WHEEL], rocket: 1 },
  // 4 world war
  tank: { ...steel, kit: 'medium_tank', track: [0.62, TREAD] },
  ironcolt: { ...steel, kit: 'light_tank', boom: 0.5, slide: 0.12, kick: 0.02, rock: 0.01, turn: 2.2, track: [0.5, TREAD] },
  flametank: { ...steel, kit: 'light_tank', size: 1.12, boom: 0.5, slide: 0, kick: 0, rock: 0, track: [0.56, TREAD] },
  breaker: { ...steel, kit: 'heavy_tank', boom: 1.15, track: [0.8, TREAD], fire: 40 },
  antitank: { ...gun, kit: 'field_gun', crew: 2, boom: 0.8, kick: 0.16, rock: 0.05, slide: 0.3, lift: 0.03, track: [0.56, WHEEL] },
  armcar: { ...steel, kit: 'half_track', boom: 0.45, slide: 0.05, kick: 0, rock: 0, turn: 2.4, track: [0.46, WHEEL], fire: 24 },
  heavygun: {
    ...gun,
    kit: 'howitzer',
    size: 1.4,
    crew: 4,
    boom: 1.7,
    kick: 0.35,
    rock: 0.09,
    slide: 0.3,
    lift: 0.22,
    turn: 0.6,
    track: [0.76, WHEEL],
  },
  railwaygun: {
    ...gun,
    kit: 'rail_gun',
    size: 1.1,
    crew: 4,
    boom: 2.3,
    kick: 0.6,
    rock: 0.05,
    slide: 0.45,
    lift: 0.4,
    turn: 0.35,
    track: [0.7, WHEEL],
    fire: 30,
  },
  flak: { ...gun, kit: 'aa_gun', crew: 2, size: 0.85, boom: 0.6, slide: 0.18, turn: 1.6, lift: -0.35 },
  // 5 modern
  maintank: { ...steel, kit: 'battle_tank', size: 0.88, boom: 1.1, track: [0.66, TREAD] },
  tankhunter: { ...steel, kit: 'fighting_vehicle', boom: 0.6, slide: 0.05, kick: 0.02, track: [0.64, TREAD], rocket: 1 },
  buggy: { ...steel, kit: 'buggy', boom: 0.4, slide: 0.03, kick: 0, rock: 0, turn: 3, track: [0.48, WHEEL], fire: 18 },
  launcher: {
    ...steel,
    kit: 'rocket_launcher',
    size: 0.92,
    boom: 1.1,
    slide: 0,
    kick: 0.05,
    rock: -0.04,
    turn: 0.9,
    lift: 0.25,
    track: [0.46, WHEEL],
    rocket: 1,
  },
  bunkerbuster: {
    ...steel,
    kit: 'self_propelled_gun',
    size: 1.08,
    boom: 1.9,
    kick: 0.22,
    slide: 0.45,
    rock: 0.07,
    turn: 0.8,
    lift: 0.3,
    track: [0.72, TREAD],
  },
  skymissile: {
    ...steel,
    kit: 'air_defence',
    size: 0.9,
    boom: 0.7,
    slide: 0,
    kick: 0,
    rock: -0.02,
    turn: 0.9,
    lift: 0,
    track: [0.48, WHEEL],
    rocket: 1,
  },
  // 6 future
  strider: { ...steel, kit: 'walker', boom: 0.8, slide: 0.2, kick: 0.05, rock: 0.05, lift: 0, turn: 1.6, track: [0.24, STEP] },
  coilcrawler: { ...steel, kit: 'drone_tank', boom: 0.6, slide: 0.15, track: [0.7, TREAD] },
  hoverbike: { ...steel, kit: 'hoverbike', boom: 0.35, slide: 0, kick: 0, rock: 0, turn: 3, hover: 0.22, fire: 14 },
  longgun: {
    ...steel,
    kit: 'self_propelled_gun',
    size: 0.96,
    boom: 1.5,
    kick: 0.18,
    slide: 0.45,
    rock: 0.06,
    turn: 0.9,
    lift: 0.3,
    track: [0.66, TREAD],
  },
  drill: { ...steel, kit: 'drill', boom: 0.8, slide: 0, kick: 0, rock: 0, turn: 0.7, track: [0.8, TREAD], spin: 1 },
  laserguard: { ...steel, kit: 'laser_turret', size: 0.82, boom: 0.5, slide: 0, kick: 0, rock: 0, turn: 1.5, hover: 0.1 },
  breachbot: { kit: 'robot_soldier', size: 1.12, boom: 0.4, turn: 6, slide: 0.05, track: [0.14, STEP], fire: 0 },
  builderbot: { kit: 'robot_soldier', size: 1, boom: 0.4, turn: 6, slide: 0.05, track: [0.14, STEP], fire: 0 },
  sentrybot: { kit: 'robot_soldier', size: 1.05, boom: 0.4, turn: 6, slide: 0.05, track: [0.14, STEP], fire: 0 },
  // 7 space
  titan: {
    ...steel,
    kit: 'walker',
    size: 1.75,
    boom: 1.6,
    slide: 0.25,
    kick: 0.05,
    rock: 0.04,
    lift: -0.08,
    turn: 0.9,
    track: [0.42, STEP],
    fire: 45,
  },
  lancecrawler: { ...steel, kit: 'drone_tank', size: 0.95, boom: 0.6, slide: 0.08, track: [0.7, TREAD] },
  skiff: { ...steel, kit: 'skiff', boom: 0.35, slide: 0, kick: 0, rock: 0, turn: 3, hover: 0.35, fire: 14 },
  ghost: { kit: 'swarm_drone', size: 0.7, boom: 0.3, turn: 5, hover: 0.95, fire: 0 },
  starmortar: { ...steel, kit: 'star_mortar', boom: 1.6, kick: 0.1, slide: 0.3, rock: -0.04, turn: 0.8, lift: 0.1, track: [0.66, TREAD] },
  gravram: { ...steel, kit: 'gravity_ram', boom: 1.8, slide: 0.5, kick: 0.2, rock: 0.03, turn: 0.4, track: [0.86, TREAD] },
  domeguard: { ...steel, kit: 'laser_turret', size: 0.9, boom: 0.5, slide: 0, kick: 0, rock: 0, turn: 1.5, hover: 0.1 },
};
WAR.longgun.crew = WAR.starmortar.crew = 0;
// kinds that only some kingdoms have and that look different from their base
Object.assign(WAR, {
  bastionwalker: { ...WAR.titan, size: 1.6 },
  oldtitan: { ...WAR.titan, size: 1.9 },
  hammerstrider: { ...WAR.strider, size: 1.15 },
  cragtank: { ...WAR.maintank, size: 0.96 },
  stonedrill: { ...WAR.drill, size: 1.1 },
  cometskiff: { ...WAR.skiff, size: 1.08 },
});
const BASE = {};
for (const kit in SPECIALS)
  for (const age in SPECIALS[kit]) {
    const id = SPECIALS[kit][age][0];
    BASE[id] = row_of(id)?.base;
  }
export const warOf = (kind) => WAR[kind] || WAR[BASE[kind]] || null;
// who serves the guns of each age
const CREW = { 2: 'miner', 3: 'pioneer', 4: 'combateng' };

// ---- a shape of the kit as a kind of class Machines
const TINTS = [
  { c1: '#000000', c2: '#000000' },
  { c1: '#ffffff', c2: '#000000' },
  { c1: '#000000', c2: '#ffffff' },
];
// One shape serves all kingdoms: it is made in three colourings, and what differs says how much of each colour a corner has (6 bits each, in the number that says what is painted)
// The three are kept until the near and the far shape are both cut, so that the work can be done in small steps
const CUT = new Map(),
  cut = (kit, t) => {
    const k = kit + t;
    let m = CUT.get(k);
    if (!m) {
      reseed(4711);
      CUT.set(k, (m = KIT[kit].make(1, TINTS[t])));
      m.uses = 0;
    }
    return m;
  };
const dyed = (kit, pick) => {
  const g = TINTS.map((_, t) => {
      const m = cut(kit, t);
      if (++m.uses > 1) CUT.delete(kit + t);
      return pick(m).map((q) => (q.index ? q.toNonIndexed() : q.clone()));
    }),
    out = g[0];
  out.forEach((q, n) => {
    const [A, B, C] = g.map((l) => l[n].attributes.color.array),
      D = (q.dye = new Float32Array(A.length / 3)),
      six = (X, i) => {
        const v = (X[i] + X[i + 1] + X[i + 2] - A[i] - A[i + 1] - A[i + 2]) / 3;
        return v < 0.015 ? 0 : Math.min(63, Math.round(v * 50));
      };
    for (let i = 0; i < D.length; i++) D[i] = 4 + six(B, i * 3) * 64 + six(C, i * 3);
  });
  return out;
};
const AXIS = { x: 'rx', y: 'ry', z: 'rz' },
  radius = (g) => {
    const P = g.attributes.position.array;
    let r = 0.05;
    for (let i = 0; i < P.length; i += 3) r = Math.max(r, Math.hypot(P[i + 1], P[i + 2]));
    return r;
  };
export function kindOf(kit) {
  const m = cut(kit, 0),
    P = m.parts,
    ix = (id) => P.findIndex((q) => q.id === id) + 1,
    // the kit measures from the part below, class Machines from the ground
    place = (q) => (q.on ? place(P[ix(q.on) - 1]).map((v, j) => v + q.at[j]) : q.at),
    parts = [
      { at: [0, 0, 0] },
      ...P.map((q) => ({ at: place(q), up: q.on ? ix(q.on) : undefined, aim: q.kind === 'turret' ? 1 : q.kind === 'barrel' ? 2 : 0 })),
    ],
    wheels = P.filter((q) => q.kind === 'wheel').map((q) => [ix(q.id), radius(q.geo), AXIS[q.axis]]),
    legs = P.filter((q) => q.kind === 'leg'),
    rotor = P.filter((q) => q.kind === 'rotor').map((q) => [ix(q.id), AXIS[q.axis]]),
    barrel = P.filter((q) => q.kind === 'barrel').map((q) => [ix(q.id), q.rest || 0]),
    R = Math.max(0.2, ...wheels.map((w) => w[1])),
    high = legs.length ? Math.max(...legs.map((q) => q.at[1])) : 0,
    swing = high > 1 ? 0.42 : 0.55,
    round = legs.length ? 4 * high * Math.sin(swing) : T2 * R,
    spin = (x, p) => rotor.forEach(([i, a]) => (p[i][a] = x * T2)),
    go = (x, p) => {
      for (const [i, r, a] of wheels) p[i][a] = x * T2 * Math.max(1, Math.round(R / r));
      for (const q of legs) {
        const s = /_l$/.test(q.id) ? 0 : PI,
          a = x * T2 + s;
        // one half of the round the foot is in the air and comes forward, the other half it stands and the body passes over it
        if (/^shin/.test(q.id)) p[ix(q.id)].rx = 0.75 * Math.max(0, Math.sin(a)) - swing * 0.3 * Math.cos(a);
        else p[ix(q.id)].rx = swing * Math.cos(a) - 0.3 * Math.max(0, Math.sin(a)) * (high > 1 ? 1 : 0.4);
      }
      if (legs.length) {
        const up = high * 0.035 * Math.cos(x * 2 * T2);
        p.forEach((q, i) => (!i || (P[i - 1].kind !== 'leg' && !P[i - 1].on) ? (q.y = up) : 0));
      }
    };
  return {
    parts,
    far: [FAR],
    barrel,
    turret: P.find((q) => q.kind === 'turret' && P.some((o) => o.on === q.id))?.at,
    pivot: P.find((q) => q.kind === 'barrel'),
    build(q, add) {
      if (q) return add(0, 'paint', ...dyed(kit, (k) => [k.far]));
      dyed(kit, (k) => [k.body, ...k.parts.map((p) => p.geo)]).forEach((g, i) => {
        const p = P[i - 1];
        if (p?.rest && p.kind !== 'rotor') g[{ x: 'rotateX', y: 'rotateY', z: 'rotateZ' }[p.axis]](p.rest);
        if (p) g.translate(...place(p));
        add(i, 'paint', g);
      });
    },
    moves: {
      go: { m: round, pose: go },
      // both feet on the ground, the body breathes a little
      stand: {
        s: 5,
        pose(x, p) {
          for (const q of legs) if (!/^shin/.test(q.id)) p[ix(q.id)].rx = /_l$/.test(q.id) ? 0.14 : -0.14;
          const up = -high * 0.012 * (1 + Math.sin(x * T2));
          p.forEach((q, i) => (!i || (P[i - 1].kind !== 'leg' && !P[i - 1].on) ? (q.y = up) : 0));
        },
      },
      idle: { s: 2.4, pose: spin }, // a radar, the rotors of a drone
      whirl: { s: 0.16, pose: spin },
      // the barrel slides back at once and comes forward slowly. x: seconds / 1.1
      fire: {
        hold: 1.1,
        snap: 1,
        pose(x, p) {
          const s = x < 0.05 ? x / 0.05 : 1 - ss(0.14, 0.9, x);
          for (const [i, r] of barrel) {
            p[i].z = -s * Math.cos(r);
            p[i].y = s * Math.sin(r); // rest < 0 points up: the slide goes down
          }
        },
      },
    },
    turns: rotor.length > 0,
    walks: legs.length > 0,
  };
}
const wreckOf = (kit) => ({
  parts: [{ at: [0, 0, 0] }],
  far: [FAR],
  build(q, add) {
    reseed(4711);
    const w = KIT[kit].wreck(1, { c1: '#5a5650', c2: '#8a857c' });
    add(0, 'paint', (q ? w.far : w.body).toNonIndexed());
  },
});
// each unit is its own kind for the drawer only when its barrel slides differently; the shape is shared by size
const KINDS = {},
  WRECKS = {};
const kindFor = (W) => {
  const k = W.kit + '|' + (W.slide || 0);
  if (!KINDS[k]) {
    const K = (KINDS[k] = kindOf(W.kit)),
      pose = K.moves.fire.pose;
    K.moves.fire.pose = (x, p) => {
      pose(x, p);
      for (const [i] of K.barrel) {
        p[i].z *= W.slide || 0;
        p[i].y *= W.slide || 0;
      }
    };
    WRECKS[W.kit] ??= wreckOf(W.kit);
  }
  return k;
};
// the paint of men and carts with the two surfaces of the kits (camouflage, coloured light) and the colours of the kingdom mixed in corner by corner
const kitPaint = (own) => {
  const h = HEAD.replace(
      'if(R==1||R==3)',
      'if(R>3){ float q=floor(pa.y-3.5); vC+=(aT.rgb*floor(q/64.)+aU.rgb*mod(q,64.))*.02; } else if(R==1||R==3)',
    ),
    m = paintMat('MAN', h, own);
  m.fragmentShader = m.fragmentShader
    .replace('if(vM>.5){ int m=int(vM);', `vec3 em=vec3(0.); ${CAMO} else if(vM>.5){ int m=int(vM);`)
    .replace('o=vec4(c,1.); }', 'o=vec4(c+em,1.); }');
  return m;
};

// ---- the men who serve the guns: a picture only, the rules count gun and men as one. They walk with it, stand beside it, load it, and fall as it is worn down.
// where they stand, to the right and forward of the gun
const POSTS = [
  [-0.75, 0.05],
  [0.75, -0.1],
  [0.45, -1.25],
  [-0.55, -1.35],
];
class Crew {
  constructor(scene, kinds) {
    this.men = new Soldiers(scene, { second: 1, cap: 40, flags: 1, kinds });
    this.kinds = kinds;
    this.at = new Map(); // gun -> first man
  }
  clear() {
    if (this.b) this.men.clear();
    this.b = this.of = null; // the same fight may be drawn again after this
    this.at.clear();
  }
  begin(w, b) {
    const L = w.list.filter((i) => this.can(w, b, i)),
      n = L.reduce((a, i) => a + w.of[b.kind[i]].crew, 0) + 40,
      c = (this.b = Object.create(b));
    for (const k of ['px', 'py', 'pz', 'qx', 'qy', 'qz', 'face', 'hp', 'act_t']) c[k] = new Float32Array(n);
    for (const k of ['kind', 'team', 'act', 'group', 'at', 'lv']) c[k] = new Uint8Array(n);
    Object.assign(c, {
      n: 0,
      cap: n,
      kinds: this.kinds,
      groups: [],
      shots: [],
      fires: [],
      events: [],
      engines: [],
      foe: null,
      act_t: null,
      ride: null,
      many: null,
    });
    this.of = b;
    this.at.clear();
    this.fresh = true;
  }
  can(w, b, i) {
    const W = w.of[b.kind[i]];
    return W.crew > 0 && b.act[i] < DIE && !!CREW[row_of(w.names[b.kind[i]])?.age];
  }
  step(w, b, ds) {
    if (this.of !== b && Object.getPrototypeOf(b) !== this.of) this.begin(w, b);
    const c = this.b;
    c.t = b.t;
    for (const i of w.list) {
      const W = w.of[b.kind[i]];
      if (!W.crew) continue;
      let k = this.at.get(i);
      if (k === undefined) {
        if (!this.can(w, b, i) || c.n + W.crew > c.cap) continue;
        k = c.n;
        this.at.set(i, k);
        c.n += W.crew;
        for (let j = 0; j < W.crew; j++) {
          c.kind[k + j] = this.kinds.indexOf(CREW[row_of(w.names[b.kind[i]]).age]);
          c.team[k + j] = b.team[i];
          c.hp[k + j] = 1;
          c.px[k + j] = 1e6;
        }
        if (this.men.b === c) this.fresh = true;
      }
      const size = W.size || 1,
        kit = KIT[W.kit].size,
        dead = b.act[i] >= DIE,
        left = dead ? 0 : Math.ceil((W.crew * b.hp[i]) / Math.max(1, w.hp[i])),
        go = w.sp[i] > 0.25,
        u = b.t - w.at[i],
        ya = w.yaw[i],
        cs = Math.cos(ya),
        sn = Math.sin(ya);
      for (let j = 0; j < W.crew; j++) {
        const m = k + j,
          a = c.act[m];
        c.qx[m] = c.px[m];
        c.qy[m] = c.py[m];
        c.qz[m] = c.pz[m];
        if (a >= DIE) continue;
        // the last one runs when the gun is lost
        if (j >= left && !(dead && j === 0)) {
          c.act[m] = DIE;
          continue;
        }
        if (dead || b.act[i] === FLEE) {
          if (a !== FLEE) c.face[m] = ya + PI + rr(-0.6, 0.6);
          c.act[m] = FLEE;
          c.px[m] += Math.sin(c.face[m]) * 2.9 * ds;
          c.py[m] += Math.cos(c.face[m]) * 2.9 * ds;
          if (dead && u > 9) c.act[m] = GONE;
        } else {
          const p = POSTS[j],
            wide = Math.max(0, (kit.w * size - 1) / 2),
            long = (kit.d * size) / 2.1,
            r = p[0] + Math.sign(p[0]) * wide,
            f = go ? (j < 2 ? -0.25 * long : -0.95 * long) : p[1] * long,
            tx = b.px[i] + cs * r + sn * f,
            tz = b.py[i] - sn * r + cs * f;
          if (c.px[m] > 1e5) {
            c.px[m] = c.qx[m] = tx;
            c.py[m] = c.qy[m] = tz;
          }
          const dx = tx - c.px[m],
            dz = tz - c.py[m],
            d = Math.hypot(dx, dz),
            v = Math.min(d, (go ? 3 : 1.7) * ds),
            on = d > 0.05;
          if (on) {
            c.px[m] += (dx / d) * v;
            c.py[m] += (dz / d) * v;
          }
          const face = go || d < 0.3 ? (u < 3 && !go && j > 1 ? ya : j > 1 && !go ? ya - Math.sign(p[0]) * 0.3 : ya) : Math.atan2(dx, dz);
          c.face[m] += clamp(near(face - c.face[m]), -5 * ds, 5 * ds);
          c.act[m] = go ? (j < 2 ? PUSH : 1) : d > 0.3 ? 1 : u > 0.8 && u < 3.4 && j < 2 ? FILL : 0;
        }
        c.pz[m] = Math.max(w.fx.h(c.px[m], c.py[m]), b.pz[i] > w.fx.h(b.px[i], b.py[i]) + 0.35 ? b.pz[i] : -99);
        if (c.qx[m] > 1e5) {
          c.qx[m] = c.px[m];
          c.qy[m] = c.py[m];
        }
        if (Math.abs(c.qz[m] - c.pz[m]) > 1) c.qz[m] = c.pz[m];
      }
    }
  }
  draw(b, mix, dt) {
    const c = this.b;
    if (!c || !c.n) return;
    if (this.fresh) this.men.start(c);
    this.fresh = false;
    this.men.draw(c, mix, dt);
  }
}

// One machine, standing: for the small pictures (small.js). new Exhibit(scene) · size(kind): {w, d, h, man: who stands beside it} or null if it is no machine · show(kind, p, yaw, look) · clear()
const BESIDE = { ...CREW, 5: 'mechrifle', 6: 'exo', 7: 'voidmarine' };
export class Exhibit {
  constructor(scene) {
    this.M = new Machines(scene, KINDS, { mat: kitPaint, cap: 1 });
  }
  size(kind) {
    const W = warOf(kind);
    if (!W) return null;
    const z = KIT[W.kit].size,
      k = W.size || 1;
    return { w: z.w * k, d: z.d * k, h: z.h * k + (W.hover || 0) * k, man: BESIDE[row_of(kind)?.age] || 'infantry' };
  }
  show(kind, p, yaw, look) {
    const W = warOf(kind),
      k = kindFor(W),
      move = kindMove(KINDS[k]);
    this.M.clear();
    this.M.begin(0);
    this.M.put(1, k, {
      x: p.x,
      y: p.y + (W.hover || 0) * (W.size || 1),
      z: p.z,
      yaw,
      size: W.size || 1,
      lift: Math.max(0, W.lift || 0) * 0.5,
      c1: tint(look.c1 ?? 'navy'),
      c2: tint(look.c2 ?? 'gold'),
      move,
    });
    this.M.end(p);
    this.M.draw(1, p);
  }
  clear() {
    this.M.clear();
  }
}
const kindMove = (K) => (K.walks ? 'stand' : K.turns ? 'idle' : 'go');

const F32 = ['yaw', 'aim', 'lift', 'at', 'cool', 'sp', 'tx', 'tz', 'gone', 'pit', 'bank', 'hp', 'dx', 'dz', 'smoke', 'far', 'hx', 'hz', 'ty'];
export class WarMachines {
  constructor(war) {
    this.war = war;
    this.fx = war.fx;
    const scene = war.fx.root.parent;
    this.scene = scene;
    this.live = new Machines(scene, KINDS, { mat: kitPaint, grow: 0.22, cap: 24 });
    this.dead = new Machines(scene, WRECKS, { mat: kitPaint, grow: 0.22, cap: 16 });
    this.tracks = new Tracks(scene);
    const K = Battle.KINDS;
    this.of = K.map(warOf);
    this.hide = Uint8Array.from(this.of, (w) => (w ? 1 : 0));
    this.names = K;
    this.wrecks = [];
    this.stale = true;
    this.last = -1;
    this.list = [];
    this.crew = null;
    this.todo = [];
    this.ready = new Set();
    this.puffs = 60;
    this.t = 0;
    this.eye = { x: 0, y: 0, z: 0 };
  }
  // is this shooter one of mine: then the smoke of war_fx.js is not needed
  busy(g) {
    return !!g && !!this.of[this.names.indexOf(g.kind)];
  }
  start(b) {
    // the picture after a fight goes on with a copy of it
    if (this.b && (b === this.b || Object.getPrototypeOf(b) === this.b)) {
      this.b = b;
      return;
    }
    this.b = b;
    this.last = -1;
    this.n = 0;
    this.list.length = 0;
    this.aims = new Map();
    this.live.clear();
    this.crew?.clear();
    this.room(Math.max(b.px.length, b.n));
    this.meet();
    if (this.list.some((i) => this.of[b.kind[i]].crew)) this.crew ??= new Crew(this.scene, [...new Set(Object.values(CREW))]);
    // shapes that will be needed later are cut one at a time, so that the first wreck does not stop the game
    this.prepare(new Set(this.list.map((i) => this.of[b.kind[i]])));
  }
  prepare(rows) {
    for (const W of rows) {
      if (this.ready.has(W)) continue;
      this.ready.add(W);
      const k = W.kit,
        t = () => kindFor(W);
      for (const j of [0, 1, 2]) this.todo.push(() => this.live.T.by.has(t() + '/1') || cut(k, j));
      this.todo.push(
        () => this.live.set(t(), 0),
        () => this.live.set(t(), 1),
        () => this.dead.set(k, 0),
        () => this.dead.set(k, 1),
      );
    }
  }
  // long before the first fight: the machines of the ages people live in, one small cut now and then
  ahead(c, dt) {
    if ((this.look_t = (this.look_t || 0) - dt) > 0 || !c?.age_of) return;
    this.look_t = 6;
    const ages = new Set([c.age_of('you')]);
    for (const o of c.lords?.keys?.() || []) ages.add(c.age_of(o));
    this.prepare(new Set(this.names.filter((k) => WAR[k] && ages.has(row_of(k)?.age)).map(warOf)));
  }
  room(n) {
    if (n <= this.n && this.yaw) return;
    for (const k of F32) {
      const a = new Float32Array(n);
      if (this[k] && this.n) a.set(this[k].subarray(0, this.n));
      this[k] = a;
    }
    const s = new Uint8Array(n);
    if (this.state && this.n) s.set(this.state.subarray(0, this.n));
    this.state = s; // 0 unknown, 1 there, 2 lost
    this.n = n;
  }
  // machines that are new in this fight
  meet() {
    const b = this.b;
    for (let i = this.met && this.of_b === b ? this.met : 0; i < b.n; i++) if (this.of[b.kind[i]] && !this.list.includes(i)) this.list.push(i);
    this.met = b.n;
    this.of_b = b;
  }
  look(i) {
    const b = this.b;
    if (b.owner) return ownerLook(b.owner[b.team[i]]);
    const l = MINE.look || worldOf(b)?.look || {};
    return b.team[i]
      ? (this.foe ??= { c1: tint('crimson'), c2: tint('black') })
      : (this.mine ??= { c1: tint(l.c1 ?? 'navy'), c2: tint(l.c2 ?? 'gold') });
  }
  draw(b, dt, mix = 1) {
    if (b !== this.b) this.start(b);
    if (b.n > this.n) this.room(b.px.length);
    if (b.n !== this.met) this.meet();
    this.t += dt;
    this.puffs = Math.min(60, this.puffs + dt * 60);
    if (!this.list.length) return;
    const off = b.off || ZERO;
    this.off = off;
    const e = eyeAt(ZERO),
      E = this.eye;
    E.x = e.x;
    E.y = e.y;
    E.z = e.z;
    if (b.t !== this.last) {
      const ds = this.last < 0 || b.t < this.last ? 0.05 : clamp(b.t - this.last, 0.001, 0.5);
      this.step(b, ds);
      this.crew?.step(this, b, ds);
      this.last = b.t;
    }
    this.live.draw(mix, E);
    if (this.crew) this.crew.draw(b, mix, dt);
  }
  // ---- one step of the game
  step(b, ds) {
    const L = this.live,
      F = this.fx,
      off = this.off,
      t = b.t;
    L.begin(ds);
    for (const i of this.list) {
      const act = b.act[i],
        W = this.of[b.kind[i]];
      if (act >= DIE) {
        if (this.state[i] === 1) this.lose(b, i, W);
        this.state[i] = 2;
        continue;
      }
      const x = b.px[i],
        z = b.py[i],
        vx = x - b.qx[i],
        vz = z - b.qy[i],
        d = Math.hypot(vx, vz),
        sp = d > 1.5 ? 0 : d / 0.05,
        size = W.size || 1,
        k = kindFor(W),
        K = KINDS[k];
      if (!this.state[i]) {
        this.state[i] = 1;
        this.yaw[i] = b.face[i];
        this.at[i] = -99;
        this.cool[i] = b.cool[i];
        this.tx[i] = x;
        this.tz[i] = z;
        this.hp[i] = b.hp[i];
        this.pit[i] = 9;
        this.smoke[i] = rnd();
      }
      this.hp[i] = Math.max(this.hp[i], b.hp[i]);
      this.sp[i] += (sp - this.sp[i]) * Math.min(1, ds * 7);
      const go = this.sp[i] > 0.25 && d > 0.002,
        way = go ? Math.atan2(vx, vz) : this.yaw[i],
        shot = b.cool[i] > this.cool[i] + 0.2;
      this.cool[i] = b.cool[i];
      // the hull turns as fast as such a thing can; a tower turns for itself
      const want = K.turret ? way : go ? way : b.face[i],
        rate = (W.turn || 1) * (go ? 1.6 : 1) * ds;
      this.yaw[i] += clamp(near(want - this.yaw[i]), -rate, rate);
      if (K.turret) {
        const a = near(b.face[i] - this.yaw[i]),
          q = near(a - this.aim[i]),
          v = (shot ? 9 : 2.2) * ds;
        this.aim[i] = near(this.aim[i] + clamp(q, -v, v));
      }
      let aimed = null;
      if (shot) {
        aimed = this.target(b, i);
        this.far[i] = aimed ? clamp(Math.hypot(aimed.x - x, aimed.z - z) / (b.u_range?.[b.kind[i]] || 30), 0, 1) : 0.5;
        this.at[i] = t;
      }
      const u = t - this.at[i],
        up = act === SHOOT || u < 4 ? (W.lift || 0) * (0.25 + 0.75 * this.far[i]) : 0;
      this.lift[i] = to(this.lift[i], up, ds * (shot ? 9 : 0.5));
      // the kick: back at once, and then men or the engine bring it forward again
      const kick = W.kick && u < 3.2 ? W.kick * (u < 0.1 ? 0.6 + 4 * u : 1 - ss(0.7, 3.2, u)) : 0,
        rock = W.rock && u < 1.6 ? W.rock * Math.exp(-3.4 * u) * Math.cos(u * 9) : 0,
        fa = this.yaw[i] + (K.turret ? this.aim[i] : 0),
        X = x - Math.sin(fa) * kick,
        Z = z - Math.cos(fa) * kick;
      this.ground(b, i, x, z, W, size, d > 0.001);
      const ph = this.t * 1.7 + i,
        hov = W.hover ? W.hover * size + 0.04 * Math.sin(ph) : 0,
        tilt = W.hover ? Math.min(0.2, this.sp[i] * 0.03) : 0;
      const l = this.look(i),
        o = OUT;
      o.x = X + off.x;
      o.y = Math.max(b.pz[i], this.ty[i]) + hov;
      o.z = Z + off.y;
      o.yaw = this.yaw[i];
      o.pitch = this.pit[i] + rock * (K.turret ? Math.cos(this.aim[i]) : 1) - tilt;
      o.bank = this.bank[i] + (K.turret ? rock * Math.sin(this.aim[i]) : 0);
      o.aim = this.aim[i];
      o.lift = this.lift[i];
      o.size = size;
      o.seed = (i * 0.618) % 1;
      o.c1 = l.c1;
      o.c2 = l.c2;
      o.move =
        W.slide && u < 1.05
          ? 'fire'
          : K.turns
            ? W.spin && (u < 0.9 || (go && !K.parts[1]))
              ? 'whirl'
              : W.spin
                ? 'go'
                : 'idle'
            : K.walks && this.sp[i] < 0.06
              ? 'stand'
              : 'go';
      // a new shot while the barrel still moves
      if (shot && o.move === 'fire' && L.at.has(i)) L.C[L.at.get(i) * 32 + 10] = 0;
      L.put(i, k, o);
      if (shot && this.t > 0) this.shoot(b, i, W, K, size, aimed, fa);
      if (go) this.roll(b, i, W, size, ds, x, z);
      // it burns before it is lost
      if (b.hp[i] < this.hp[i] * 0.4 && W.fire > 10 && (this.smoke[i] -= ds) < 0) {
        this.smoke[i] = 0.28;
        this.war.blasts.smoke.put(
          PUFF,
          o.x,
          o.y + 0.9 * size,
          o.z,
          0,
          rr(0.1, 0.4),
          rr(0.7, 1.2),
          rr(-0.2, 0.1),
          2.6,
          0.2,
          rr(0.8, 1.2),
          0.07,
          0.065,
          0.06,
          0.6,
          0.02,
          0.3,
        );
        this.war.blasts.last(3);
      }
    }
    L.end(this.eye);
  }
  // it lies on the ground as the ground lies
  ground(b, i, x, z, W, size, moved) {
    if (!moved && this.pit[i] !== 9) return;
    const F = this.fx,
      l = KIT[W.kit].size.d * 0.36 * size,
      w = KIT[W.kit].size.w * 0.4 * size,
      s = Math.sin(this.yaw[i]),
      c = Math.cos(this.yaw[i]),
      a = F.h(x + s * l, z + c * l),
      e = F.h(x - s * l, z - c * l),
      r = F.h(x + c * w, z - s * w),
      q = F.h(x - c * w, z + s * w),
      wall = b.pz[i] > F.h(x, z) + 0.35 || W.track?.[1] === STEP, // up on a wall, or on legs: level
      p = wall ? 0 : clamp(Math.atan2(a - e, 2 * l), -0.6, 0.6),
      k = wall ? 0 : clamp(Math.atan2(r - q, 2 * w), -0.5, 0.5),
      f = this.pit[i] === 9 ? 1 : 0.35;
    this.pit[i] = (f === 1 ? 0 : this.pit[i]) * (1 - f) + p * f;
    this.bank[i] = this.bank[i] * (1 - f) + k * f;
    this.ty[i] = wall ? -99 : (a + e) / 2;
  }
  // where he shoots: at the shell that has just left him, else at what his group fires on, else ahead
  target(b, i) {
    for (let n = b.shots.length - 1; n >= 0; n--) {
      const s = b.shots[n];
      if (s.burst && s.from.x === b.px[i] && s.from.z === b.py[i] && b.t - s.t0 < 0.3) return s.to;
    }
    const f = b.foe?.[i];
    if (f >= 0 && b.act[f] < DIE) return { x: b.px[f], y: b.pz[f] + 0.4, z: b.py[f] };
    const g = this.aims.get(b.group[i]);
    if (g) return g;
    const d = 12;
    return { x: b.px[i] + Math.sin(b.face[i]) * d, y: b.pz[i] + 0.4, z: b.py[i] + Math.cos(b.face[i]) * d };
  }
  event(e) {
    if (e.e === 'salvo' && e.q && this.aims) this.aims.set(e.group, { x: e.q.x, y: e.qy ?? 1, z: e.q.y });
  }
  // the mouth of a barrel, in places of the land
  mouth(i, W, K, size, n, y0, out) {
    const M = KIT[W.kit].muzzle || [[0, 0.8, 0.6]],
      m = M[n % M.length];
    let [x, y, z] = m;
    const p = K.pivot;
    if (p) {
      const px = K.turret && p.on ? K.turret : ORIGIN,
        by = px[1] + p.at[1],
        bz = px[2] + p.at[2],
        c = Math.cos(this.lift[i]),
        s = Math.sin(this.lift[i]),
        dy = y - by,
        dz = z - bz;
      y = by + dy * c + dz * s;
      z = bz + dz * c - dy * s;
    }
    if (K.turret) {
      const c = Math.cos(this.aim[i]),
        s = Math.sin(this.aim[i]),
        dx = x - K.turret[0],
        dz = z - K.turret[2];
      x = K.turret[0] + dx * c + dz * s;
      z = K.turret[2] + dz * c - dx * s;
    }
    const c = Math.cos(this.yaw[i]),
      s = Math.sin(this.yaw[i]);
    out.x = (x * c + z * s) * size;
    out.z = (z * c - x * s) * size;
    out.y = y * size + y0;
    return out;
  }
  shoot(b, i, W, K, size, aim, fa) {
    const Q = this.war.blasts,
      off = this.off,
      weap = WEAP_IDS[b.u_weap?.[b.kind[i]]] || 'shell',
      m = this.mouth(i, W, K, size, (this.many = (this.many || 0) + 1), Math.max(b.pz[i], this.ty[i]) + (W.hover || 0) * size, MOUTH),
      x = (m.x += b.px[i] + off.x),
      y = m.y,
      z = (m.z += b.py[i] + off.y),
      tx = aim.x + off.x,
      tz = aim.z + off.y,
      ty = aim.y ?? 1,
      up = -(K.pivot?.rest || 0) + this.lift[i],
      cu = Math.cos(up),
      dx = Math.sin(fa) * cu,
      dy = Math.sin(up),
      dz = Math.cos(fa) * cu,
      s = (W.boom || 0.8) * 0.9,
      d = Math.hypot(tx - x, tz - z) || 1;
    if (weap === 'flame') return;
    if (weap === 'beam') {
      Q.laser(x, y, z, tx + rr(-0.3, 0.3), ty, tz + rr(-0.3, 0.3), 0.18, b.team[i] ? [1.5, 0.35, 0.25] : [0.3, 0.9, 1.7], 0.5 + 0.4 * s);
      return;
    }
    if (weap === 'burst') {
      Q.light.put(TONGUE, x, y, z, 0, dx * 1.6 * s, dy * 1.6 * s, dz * 1.6 * s, 0.1, 0.4 * s, 0.6 * s, 1, 1, 1, 1);
      Q.light.put(GLOW, x, y, z, 0, 0, 0, 0, 0.12, 1.6 * s, 2 * s, 2.2, 1.1, 0.4, 1);
      for (let n = 0; n < 2; n++)
        Q.light.put(
          SPARK, x, y, z, n * 0.09,
          ((tx - x) / d) * 38 + rr(-1, 1), ((ty - y) / d) * 38 + rr(-0.6, 0.8), ((tz - z) / d) * 38 + rr(-1, 1),
          Math.min(0.7, d / 38), 0.03, 0.03, 4, 2, 0.6, 1.1, 0, 0, 0.045,
        ); // prettier-ignore
      if (this.puffs > 1 && rnd() < 0.6) {
        this.puffs--;
        Q.smoke.put(PUFF, x, y, z, 0, dx * 1.2, 0.3, dz * 1.2, rr(1.6, 2.6), 0.12, rr(0.5, 0.8), 0.66, 0.65, 0.62, 0.35, 0.02, 1.7);
      }
      Q.lamp(x, y, z, 0.6, 0, 0.1);
      Q.last(3);
      if (rnd() < 0.3) this.war.spurt(aim.x + rr(-0.8, 0.8), aim.z + rr(-0.8, 0.8), d / 38);
      return;
    }
    Q.muzzle(x, y, z, dx, dy, dz, s);
    this.powder(x, y, z, dx, dy, dz, s, W.powder || 0);
    // the ground under it jumps
    this.war.dust(
      b.px[i] - Math.sin(fa) * 0.4 * size,
      b.py[i] - Math.cos(fa) * 0.4 * size,
      Math.round(3 + 3 * s),
      0.7 * size,
      0.7 * s,
      -dx * 0.8,
      -dz * 0.8,
      0.5,
    );
    if (W.rocket) {
      // a rocket burns behind too
      Q.light.put(TONGUE, x - dx * 0.5, y - dy * 0.5, z - dz * 0.5, 0, -dx * 2.4, -dy * 2.4, -dz * 2.4, 0.35, 0.3 * s, 0.7 * s, 1, 1, 1, 1);
      this.powder(x - dx, Math.max(y - dy, this.fx.h(x - off.x, z - off.y) + 0.3), z - dz, -dx, 0.1, -dz, s * 0.8, 0.6);
    }
    this.fx.thud(x - off.x, y, z - off.y, 0.05 + 0.07 * s);
    cue(W.crew ? 'cannon' : 'tank_gun', b.px[i], b.py[i], { side: b.team[i], big: s });
  }
  // the thick white smoke of black powder: a cloud that rolls out of the barrel, hangs and drifts away; later powder smokes less and greyer
  powder(x, y, z, dx, dy, dz, s, k) {
    const S = this.war.blasts.smoke,
      w = k ? 0.8 : 0.55,
      n = Math.min(this.puffs | 0, Math.round((k ? 5 + 6 * k : 3) * Math.min(1.5, s)));
    for (let j = 0; j < n; j++) {
      const v = rr(0.6, 6.5) * s,
        q = 0.5 + 0.5 * k;
      S.put(
        PUFF, x + dx * 0.3, y + dy * 0.3, z + dz * 0.3, 0.01 + rnd() * 0.05,
        dx * v + 0.22 + rr(-0.35, 0.35) * s, dy * v + rr(0.05, 0.4), dz * v - 0.08 + rr(-0.35, 0.35) * s,
        k ? rr(4.5, 8) * (0.7 + 0.3 * k) : rr(1.6, 2.8), 0.3 * s * q, rr(1.0, 1.75) * s * q * this.war.big ** 0.5,
        w, w * 0.99, w * 0.95, k ? 0.62 : 0.45, 0.012, 1.9,
      ); // prettier-ignore
    }
    this.puffs -= n;
    this.war.blasts.last(9);
  }
  // dust, tracks and the smoke of the engine on the way
  roll(b, i, W, size, ds, x, z) {
    const dx = x - this.tx[i],
      dz = z - this.tz[i],
      d = Math.hypot(dx, dz),
      T = W.track,
      off = this.off;
    if (d > 6) {
      this.tx[i] = x;
      this.tz[i] = z;
    } else if (T && d > (T[1] === STEP ? 0.9 * size : 0.8)) {
      const F = this.fx,
        g = F.g(x, z),
        w = T[0] * size;
      this.gone[i] += d;
      if (g !== 3 && g !== 4 && g !== 5 && b.pz[i] < F.h(x, z) + 0.35) {
        if (T[1] === STEP) {
          const s = (this.foot = -(this.foot || 1)),
            fx = x + (dz / d) * s * w * 1.5,
            fz = z - (dx / d) * s * w * 1.5,
            l = (0.7 * w) / d;
          this.tracks.add(
            fx - dx * l + off.x, fz - dz * l + off.y, F.h(fx - dx * l, fz - dz * l),
            fx + dx * l + off.x, fz + dz * l + off.y, F.h(fx + dx * l, fz + dz * l), w * 0.6, STEP, 0, 0.8,
          ); // prettier-ignore
          if (size > 1.5) {
            this.war.dust(fx, fz, 4, 0.5, 0.8);
            this.fx.thud(fx, F.h(fx, fz), fz, 0.12);
          }
        } else
          this.tracks.add(
            this.tx[i] + off.x,
            this.tz[i] + off.y,
            F.h(this.tx[i], this.tz[i]),
            x + off.x,
            z + off.y,
            F.h(x, z),
            w,
            T[1],
            this.gone[i],
            T[1] === TREAD ? 0.95 : 0.7,
          );
      }
      this.tx[i] = x;
      this.tz[i] = z;
      if (!W.crew && this.puffs > 12) {
        const c = this.sp[i] / 3;
        this.puffs -= 1;
        this.war.dust(x - (dx / d) * 0.9 * size, z - (dz / d) * 0.9 * size, 1, w || 0.4, 0.45 + 0.35 * Math.min(1.6, c), dx * 0.4, dz * 0.4, 0.4);
        for (const m of KIT[W.kit].smoke || []) {
          const s = Math.sin(this.yaw[i]),
            c = Math.cos(this.yaw[i]);
          this.war.blasts.smoke.put(
            PUFF, x + off.x + (m[0] * c + m[2] * s) * size, b.pz[i] + m[1] * size, z + off.y + (m[2] * c - m[0] * s) * size,
            0, rr(-0.1, 0.4), rr(0.4, 0.8), rr(-0.3, 0.1), 1.6, 0.1, rr(0.35, 0.6), 0.12, 0.115, 0.11, 0.4, 0.03, 0.6,
          ); // prettier-ignore
        }
        this.war.blasts.last(3);
      }
    }
  }
  // lost: it bursts, and what is left stays and burns
  lose(b, i, W) {
    const off = this.off,
      F = this.fx,
      Q = this.war.blasts,
      size = W.size || 1,
      x = b.px[i],
      z = b.py[i],
      y = F.h(x, z),
      s = W.fire > 10 ? 1.1 + 0.35 * size : W.fire ? 0.7 * size : 0.4;
    if (this.quiet) return;
    Q.shell(x + off.x, y + 0.5 * size, z + off.y, s);
    if (W.fire) Q.burn(x + off.x, y + 0.45 * size, z + off.y, (W.fire > 10 ? 0.85 : 0.4) * size, W.fire * rr(0.8, 1.15));
    F.scar(SCORCH, x, z, (0.9 + 0.5 * KIT[W.kit].size.w) * size, 0.85);
    F.thud(x, y, z, W.fire > 10 ? 0.4 : 0.2);
    F.splinters?.(x, y + 0.5, z, W.fire > 10 ? 6 : 12, 0.7, 3);
    cue('burst', x, z, { side: b.team[i], big: s });
    this.wreck(W, x + off.x, Math.max(y, b.pz[i]) - 0.02, z + off.y, this.yaw[i] + rr(-0.3, 0.3), this.pit[i] === 9 ? 0 : this.pit[i], this.bank[i]);
  }
  wreck(W, x, y, z, yaw = 0, pitch = 0, bank = 0) {
    kindFor(W);
    const L = this.wrecks,
      now = this.camp?.t || 0;
    let k = 0,
      old = -1;
    for (let i = 0; i < L.length; i++)
      if (Math.hypot(L[i].x - x, L[i].z - z) < 45) {
        k++;
        if (old < 0) old = i;
      }
    if (k >= PLACE) L.splice(old, 1);
    else if (L.length >= ALL) L.shift();
    L.push({ id: (this.ids = (this.ids || 0) + 1), kit: W.kit, x, y, z, yaw, pitch, bank, size: W.size || 1, seed: rnd(), t: now });
    this.stale = true;
  }
  // ---- once every picture, also without a fight
  rest(stage, dt) {
    if (link.men && link.men.hide !== this.hide) link.men.hide = this.hide;
    this.tracks.world(stage.w, stage.c);
    this.tracks.draw(stage.cam.dist);
    if (this.w !== stage.w || this.camp !== stage.c) {
      this.w = stage.w;
      this.camp = stage.c;
      this.wrecks.length = 0;
      this.stale = true;
    }
    if (this.b && !stage.battle) {
      this.b = null;
      this.live.clear();
      this.crew?.clear();
    }
    if (!stage.battle) this.ahead(stage.c, dt);
    if (this.todo.length && (stage.battle || (this.rest_t = (this.rest_t || 0) - dt) <= 0)) {
      this.rest_t = 0.25;
      this.todo.shift()();
    }
    // wrecks: written again only when one is new or old, or when the eye has moved
    const L = this.wrecks,
      e = eyeAt(ZERO),
      E = (this.we ??= { x: 1e9, y: 0, z: 0 }),
      now = this.camp?.t || 0;
    if (L.length && now - L[0].t > LASTS) {
      L.shift();
      this.stale = true;
    }
    if (this.stale || (L.length && Math.hypot(e.x - E.x, e.y - E.y, e.z - E.z) > 4)) {
      E.x = e.x;
      E.y = e.y;
      E.z = e.z;
      this.stale = false;
      this.dead.begin(1);
      for (const w of L) this.dead.put(w.id, w.kit, w);
      this.dead.end(E);
    }
    if (L.length) this.dead.draw(1, e);
  }
  // for tests: how much is drawn
  count() {
    return {
      live: this.live.T.drawn || 0,
      dead: this.dead.T.drawn || 0,
      tris: (this.live.T.tris || 0) + (this.dead.T.tris || 0),
      tracks: this.tracks.n,
      crew: this.crew?.b?.n || 0,
    };
  }
}
const ZERO = { x: 0, y: 0 },
  ORIGIN = [0, 0, 0],
  OUT = {},
  MOUTH = {},
  PLACE = 60,
  ALL = 220,
  LASTS = 2 * 3 * 240; // two seasons: then somebody has taken the iron
