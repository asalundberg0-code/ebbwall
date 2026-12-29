// One siege, 20 steps a second. Same world, same army and same seed give the same siege.
// Reads the castle from a World and breaks it there. Drawing and sound only read the public facts (see docs/ARCHITECTURE.md).
import { benefit } from './upgrade.js';
import { Defs } from './defs.js';
import { LADDER_BLAST, N, HALF, V, dist, clamp, closest, fort_age } from './piece.js';
import { World, G, makeRng } from './world.js';
import { Nav } from './nav.js';
import { seek, patches } from './seek.js';
import { row_of, later_kinds, WORDS } from './units.js';
import { Armies } from './armies.js';
import { Commander } from './commander.js';
import { Engine_ } from './engine_.js';
import { makeField } from './field.js';
import { light_foot } from './traits.js';
import { arm_of, gun_row, gun_shell, house_guns, holds_guns } from './forts.js';
import { SeaBattle } from './sea.js';

const DT = 0.05,
  T = N * N,
  GN = N / 2; // GN: neighbour grid, cells of 2 tiles
const LIMIT = 900; // an army that has not won by now goes home
export const Act = { STAND: 0, WALK: 1, RUN: 2, STRIKE: 3, SHOOT: 4, CLIMB: 5, CARRY: 6, PUSH: 7, FILL: 8, FLEE: 9, DIE: 10, GONE: 11 };
const { STAND, WALK, RUN, STRIKE, SHOOT, CLIMB, CARRY, PUSH, FILL, FLEE, DIE, GONE } = Act;
// what a soldier is busy with
export const M = { GROUP: 0, CREW: 1, CLIMB: 2, TOP: 3, FLEE: 4, POST: 5, GO: 6, RES: 7, MASON: 8 };
export const KINDS = [
  'archer',
  'spear',
  'swords',
  'mason',
  'raider',
  'bowman',
  'footman',
  'armoured',
  'crew',
  'digger',
  'captain',
  'guard',
  'redlord',
  'lord',
  'knight',
  'hero_ysolt',
  'hero_bram',
  'hero_wren',
  'crossbow',
  'pike',
  'rider',
  'scout',
  'sapper',
  ...later_kinds(), // ages 2 to 7 and the special ones, units.js. Only ever longer at the end: saves know a man by his number
];
const ARCHER = 0,
  SPEAR = 1,
  SWORDS = 2,
  MASON = 3,
  BOW = 5,
  CREW = 8,
  DIGGER = 9,
  CAPTAIN = 10,
  REDLORD = 12,
  LORD = 13,
  OLD = 23; // from here on: the later kinds
const WORTH = { [SWORDS]: 1.6, [LORD]: 2.5, 7: 1.8, 10: 2.2, 11: 2.2, 14: 1.8, 15: 2.2, 16: 2.2, 17: 2.2, 20: 1.3 }; // men a fighter counts for when help is sent
const HAND = { [ARCHER]: "archers' knives", [SPEAR]: 'spears', [SWORDS]: 'swords', [LORD]: 'your lord' };
const BACK = new Set(['shot', 'pierce', 'line', 'gun', 'siege', 'sky']); // jobs that shoot from behind when a wall is stormed
const WAY = { axe: 'axes', ram: 'a ram', stone: 'stone throwers', fire: 'fire' };

const cell = (v) => clamp(Math.floor(v + HALF), 0, N - 1);
const tile = (x, y) => clamp(Math.floor(y + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1);
const tx_ = (t) => (t % N) + 0.5 - HALF,
  ty_ = (t) => ((t / N) | 0) + 0.5 - HALF;

export class Group {
  id = 0;
  kind = 'foot'; // foot, archers, throwers; in a field battle the kind of soldier or engine
  role = 'foot'; // how the storming code treats it: foot, archers, throwers
  side = 1;
  plan = null;
  alive = 0;
  start = 0;
  banner = true;
  p = V(0, 0);
  state = 'march'; // march, work, storm, rout
  // used by the battle
  at = 0;
  home = V(0, 0);
  men = [];
  s = 0; // how far along the path the block has come, in path points
  dir = V(0, 1);
  speed = 1.5;
  wide = 6;
  leader = -1;
  led = false;
  prog = 0; // when it last got something done
  thought = 0;
  nerve = 0.5;
  second = false;
  follow = null; // archers and throwers go where this one goes
  stuck = 0;
  tools = null;
}

export const GUN_CREW = 3; // men to serve one gun in a tower
export class Battle {
  static Act = Act;
  static KINDS = KINDS;

  // later: the setting up is left in `setting`, to be run in small parts by whoever made it (see Campaign.make). It comes out the same.
  constructor(world, army, seed = 1, later = false) {
    this.w = world;
    this.army = army;
    this.seed = seed;
    const parts = this._set_up();
    this.setting = later ? parts : null;
    if (!later) for (const _ of parts);
  }
  // Everything before the first step. It may rest at every yield; nobody else may touch the battle or its world until it is done.
  *_set_up() {
    const w = this.w,
      army = this.army;
    this.rnd = makeRng(Math.imul(this.seed | 0, 2654435761) + 97);
    this.t = 0;
    this.tick = 0;
    this.over = '';
    this.night = !!army.night;
    this.rain = !!army.rain;
    this.mist = !!army.mist;
    this.sky = army.sky || ''; // sky.js: storm, dust, heat ...
    this.engines = [];
    this.shots = [];
    this.fires = [];
    this.events = [];
    this.groups = [];
    this._reach_k = (this.night ? 0.62 : 1) * (this.rain ? 0.88 : 1);
    this._sight = this.mist ? 10 : 99;
    if (!w.locked) w.begin_siege();
    this._find_keep();
    // unit tables, index = kind
    const U = KINDS.map((k) => Armies.row('UNIT', k)),
      col = (f) => Float64Array.from(U, (u) => u[f] || 0);
    this.u_hp = col('hp');
    this.u_walk = col('speed');
    this.u_run = col('run');
    this.u_mel = col('melee');
    this.u_every = col('every');
    this.u_reach = col('reach');
    this.u_arm = col('armour');
    this.u_axe = col('axe');
    this.u_range = col('range');
    this.u_dmg = col('dmg');
    this.u_nerve = col('nerve');
    this.u_fill = col('fill');
    // what kind of fighter he is, for the full game: see Armies.fight()
    const W = KINDS.map((k) => Armies.fight(k)),
      of = (f) => Float64Array.from(W, (u) => u[f]);
    this.u_role = of('role');
    this.u_body = of('body');
    this.u_weap = of('weap');
    this.u_splash = of('splash');
    this.u_min = of('min');
    this.u_rad = of('rad');
    this.u_heads = of('heads');
    this.u_trick = of('trick');
    this.u_hero = of('hero');
    this.u_idle = of('idle');
    // later kinds only, so that the old ones fight as they always did
    const late = (f) => Float64Array.from(W, (u, k) => (k < OLD ? 0 : f(u, U[k], k)));
    this.u_low = late((u) => (u.body > 0 ? 1 : 0)); // too big for ladders, stairs and posts on a wall
    this.u_tow = late((u) => (u.body > 1 ? 1 : 0)); // wheels and tracks: soft ground is slow as for the engines
    this.u_wide = late((u) => Math.max(0, u.rad - 0.425)); // how much more room he takes than a man on foot
    this.u_worth = Float64Array.from(KINDS, (k, i) => (i < OLD ? WORTH[i] || 1 : clamp(row_of(k).price / 13, 1, 6)));
    this._broad = 0; // the widest that is here
    this._room(this._heads());
    // for the page after
    this.kills = {};
    this.kills_by = new Map();
    this.kills_eng = {};
    this.losses = { archer: 0, spear: 0, swords: 0, mason: 0 };
    this.broke = [];
    this.lost_engines = {};
    this.damage = {};
    this._hit_t = new Map();
    this._ev_t = new Map();
    this._topn = new Map();
    this._manned = new Map();
    this._foot = new Map();
    this._burnt = new Set();
    this._routes = new Array(this.cap).fill(null);
    this._dying = [];
    this._calm = 0;
    this._left = 4;
    this._no_way = false;
    this._dirty = false;
    yield;
    yield* this._read_land();
    yield;
    this.nav = new Nav(w, false, true);
    yield* this.nav.refresh_parts();
    yield;
    yield* this._feet();
    this._place_own();
    yield;
    this._place_army();
    yield;
    this._live();
    this._first = this._n1;
    this._index();
    this.boss = new Commander(this);
    yield;
    this._first_plans();
    this.qx.set(this.px);
    this.qy.set(this.py);
    this.qz.set(this.pz);
    this.events.push({ e: 'horn', p: this.groups.length ? this.groups[0].p : this.door });
  }

  _find_keep() {
    this.keep = this.w.keep();
    this.door = this.w.door();
  }
  _heads() {
    return this.w.soldiers() + 1 + Armies.count(this.army);
  }
  _room(cap) {
    this.cap = cap;
    this.n = 0;
    const F = () => new Float32Array(cap),
      I = () => new Int32Array(cap),
      B = () => new Uint8Array(cap);
    for (const k of ['px', 'py', 'pz', 'qx', 'qy', 'qz', 'face', 'hp', 'act_t']) this[k] = F();
    for (const k of ['kind', 'team', 'act', 'group']) this[k] = B();
    // private: target, push from neighbours, ground height, next blow, place to be, climbing, cover
    for (const k of [
      'tx',
      'ty',
      'hx',
      'hy',
      'gz',
      'cool',
      'slow',
      'cov',
      'stk',
      'lx',
      'ly',
      'cx',
      'cy',
      'cz',
      'cr',
      'bx',
      'by',
      'seen_t',
      'look_t',
      'cov2',
    ])
      this[k] = F();
    for (const k of ['at', 'foe', 'ob', 'wi', 'slot', 'eng', 'cat', 'gp', '_nxt']) this[k] = I();
    for (const k of ['mode', 'go', 'job', 'cnext', 'out']) this[k] = B(); // out: 1 = moves by the orders of a field battle
    this._head = [new Int32Array(GN * GN), new Int32Array(GN * GN)];
    this._near = [new Uint8Array(256), new Uint8Array(256)];
  }
  R(a, b) {
    return a + (b - a) * this.rnd();
  }
  tile(x, y) {
    return tile(x, y);
  }

  // ================================================================ the land

  *_read_land() {
    const w = this.w;
    this.pid_at = new Int32Array(T); // standing piece on a tile
    this.shut = new Uint8Array(T); // 0 free, 1 water that can be filled, 2 a piece, 3 never
    this.foot = new Float32Array(T);
    this.heavy = new Float32Array(T);
    this.tall = new Float32Array(T);
    this.lit = new Uint8Array(T); // tiles lit by beacons
    this.mine = new Float64Array(T);
    this.theirs = new Float64Array(T); // cost for a man on foot, yours and theirs
    this._axes = new Map();
    this._under = new Map();
    this._gates = [];
    this._wells = [];
    this.guns = [];
    this.traps = [];
    this._bridge = new Set();
    for (const q of w.pieces.values()) {
      if (q.dead) continue;
      if (q.kind === 'trap') {
        const d = Armies.row('TRAP', q.sub);
        this.traps.push({
          id: q.id,
          kind: q.sub,
          p: q.p,
          r: q.w / 2 + 0.2,
          left: q.sub === 'spikes' ? Math.round(d.uses * q.share()) : d.uses,
          dmg: d.dmg,
          slow: d.slow,
          burn: d.burn,
          until: 0,
          state: 'ready',
          told: false,
        });
        continue;
      }
      if (q.kind === 'house' && q.sub === 'well') this._wells.push(q);
      if (holds_guns(q)) house_guns(this, q);
      if (q.kind === 'gate') this._gates.push(q);
      for (const t of q.tiles()) {
        if (!this._under.has(t)) this._under.set(t, []);
        this._under.get(t).push(q);
      }
      if (q.kind === 'tower' && q.arm !== 'archers') {
        this.guns.push(gun_row(this, q.id, q.p, q.h, arm_of(q)));
        if (q.arm === 'beacon') this._light(q.p, Armies.row('ARM', 'beacon').range);
      }
    }
    for (let t = 0; t < T; t++) {
      if (t % 4096 === 0) yield;
      this._tile(t);
    }
  }
  // The ways off the walls, looked for ahead a few at a time: foot_in() keeps them. Not with a drawbridge, whose tiles are still to come.
  *_feet() {
    if (this.home === false || this._gates.some((q) => q.sub === 'bridge')) return;
    let n = 0;
    for (const q of this.w.pieces.values()) {
      if (q.dead || q.kind === 'trap' || q.kind === 'house' || q.kind === 'keep' || (q.kind === 'tower' && q.arm !== 'archers')) continue;
      if (n++ % 12 === 0) yield;
      this.foot_in(q.id);
    }
  }
  _light(p, r) {
    for (let j = cell(p.y - r); j <= cell(p.y + r); j++)
      for (let i = cell(p.x - r); i <= cell(p.x + r); i++) if (Math.hypot(i + 0.5 - HALF - p.x, j + 0.5 - HALF - p.y) <= r) this.lit[j * N + i] = 1;
  }

  // Works out one tile again after something fell or was filled.
  _tile(t) {
    const g = this.w.ground[t],
      u = this._under.get(t);
    let f = Defs.SPEED[g][0],
      hv = Defs.SPEED[g][1],
      id = 0,
      s = 0,
      top = 0,
      open = false;
    if (u) {
      for (const q of u)
        if (q.dead) {
          if (q.kind !== 'wall') open = true;
          f = Math.min(f, 0.6);
          hv = Math.min(hv, 0.45);
        }
      for (const q of u)
        if (!q.dead && !(open && q.kind === 'wall') && (id === 0 || q.kind !== 'wall')) {
          id = q.id;
          top = q.h;
        }
    }
    if (id) s = id === this.keep.id ? 3 : 2;
    else if (f <= 0) {
      if (this._bridge.has(t)) {
        f = 0.9;
        hv = 0.8;
      } else s = g === G.MOAT ? 1 : 3;
    }
    this.pid_at[t] = id;
    this.shut[t] = s;
    this.tall[t] = top;
    this.foot[t] = s ? 0 : f;
    this.heavy[t] = s ? 0 : hv;
    const c = Math.max(1, 1 / Math.max(f, 0.01));
    // a gate opens for those whose castle it is: in a siege the defenders; beside a field whoever holds the place (far.js haven)
    const gate = s === 2 && this.w.pieces.get(id).kind === 'gate',
      far = this.haven === 1;
    this.theirs[t] = s ? (gate && far ? 1 : 0) : c;
    this._patch_old = this._own_old = true;
    this.mine[t] = s === 0 ? c : gate && !far ? 1 : 0;
  }

  // Range of a weapon standing this high. Night, rain and mist shorten it.
  reach_of(base, h, dark) {
    return Math.min((base + h * Defs.HEIGHT_REACH) * (dark ? this._reach_k : this.rain ? 0.88 : 1), this._sight + h * 0.3);
  }
  men_on(id) {
    return this._manned.get(id) || 0;
  }
  _foes_on(id) {
    return this._topn.get(id) || 0;
  }

  // How fast a tool gets through a piece: share of its harm that counts.
  soft(q, how) {
    const k = Defs.FORT[fort_age(q)][how] ?? (how === 'stone' ? (this.sides?.[0]?.hard ?? 1) : 1); // what a later age has made harder
    switch (q.kind) {
      case 'wall':
        return Defs.WALL[q.mat][how] * (q.mat === 'stone' ? k : 1);
      case 'gate':
        return { axe: 0.16, ram: 1, stone: 0.8 }[how] * k;
      case 'tower':
        return (how === 'axe' ? 0.06 : 1) * Defs.TOWER[q.shape].blunt * k;
      case 'keep':
        return { axe: 0.35, ram: 0.8, stone: 0 }[how];
    }
    return 1;
  }
  _h(x, y) {
    return this.w.height({ x, y });
  }
  _hz(t) {
    return this.w.hmap[((t / N) | 0) * (N + 1) + (t % N)];
  }

  _free_near(p, on = null) {
    // on: only tiles marked there
    const t0 = tile(p.x, p.y);
    if (this.shut[t0] === 0 && (!on || on[t0])) return p;
    for (let r = 1; r < (on ? 24 : 9); r++) {
      let best = null,
        bd = Infinity;
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const x = Math.floor(p.x) + i + 0.5,
            y = Math.floor(p.y) + j + 0.5;
          if (Math.abs(x) > 61 || Math.abs(y) > 61 || this.shut[tile(x, y)] !== 0 || (on && !on[tile(x, y)])) continue;
          const d = (x - p.x) ** 2 + (y - p.y) ** 2;
          if (d < bd) {
            bd = d;
            best = V(x, y);
          }
        }
      if (best) return best;
    }
    return p;
  }
  // The free tile nearest to a man who stands where he cannot, on his own side of a wall if there is one.
  _put_free(i) {
    const p = this._free_near(V(this.px[i], this.py[i]));
    this.px[i] = p.x;
    this.py[i] = p.y;
  }

  // A way on foot over open ground as points, or null. Yours may use your gates.
  way(a, b, mine) {
    if (!(mine ? this._own_joined(a, b) : this._joined(a, b))) return null; // who is cut off does not search the whole map again and again
    const ts = seek(mine ? this.mine : this.theirs, tile(a.x, a.y), tile(b.x, b.y));
    return ts && ts.map((t) => V(tx_(t), ty_(t)));
  }

  _patches(W, out) {
    return patches(W, out);
  }
  // Can one of theirs walk from a to b?
  _joined(a, b) {
    if (this._patch_old) {
      patches(this.theirs, (this._patch ||= new Int32Array(T)));
      this._patch_old = false;
      this._patch_n = (this._patch_n || 0) + 1;
    }
    const k = this._patch[tile(a.x, a.y)];
    return k > 0 && k === this._patch[tile(b.x, b.y)];
  }

  // The same for your own people. Two hundred questions cost no more than one.
  _own_joined(a, b) {
    if (this._own_old !== false) {
      patches(this.mine, (this._own_patch ||= new Int32Array(T)));
      this._own_old = false;
    }
    const k = this._own_patch[tile(a.x, a.y)];
    return k > 0 && k === this._own_patch[tile(b.x, b.y)];
  }

  // Where one gets off a piece on the inside, or null.
  foot_in(id) {
    if (this._foot.has(id)) return this._foot.get(id);
    const q = this.w.pieces.get(id);
    let best = null;
    const ok = (p) => this.shut[tile(p.x, p.y)] === 0 && this._own_joined(p, this.door);
    for (const s of this.w.stairs())
      if (s.id === id && ok(s.p)) {
        best = s.p;
        break;
      }
    if (!best)
      for (const turn of [Math.PI, Math.PI * 0.75, -Math.PI * 0.75, Math.PI / 2, -Math.PI / 2, 0]) {
        if (q.kind === 'wall' && turn !== Math.PI) break;
        const a = q.angle + turn,
          c = V(q.p.x + Math.sin(a) * (q.d / 2 + 0.9), q.p.y + Math.cos(a) * (q.d / 2 + 0.9));
        if (ok(c)) {
          best = c;
          break;
        }
      }
    this._foot.set(id, best);
    return best;
  }

  // Nothing standing between two points on the ground?
  _clear(ax, ay, bx, by) {
    const d = Math.max(Math.abs(bx - ax), Math.abs(by - ay)),
      m = Math.floor(d * 2) + 1,
      shut = this.shut;
    for (let k = 1; k <= m; k++) {
      const f = k / m;
      if (shut[tile(ax + (bx - ax) * f, ay + (by - ay) * f)] > 1) return false;
    }
    return true;
  }
  // The same, and dry all the way.
  _dry(ax, ay, bx, by) {
    const d = Math.max(Math.abs(bx - ax), Math.abs(by - ay)),
      m = Math.floor(d * 2) + 1,
      shut = this.shut;
    for (let k = 0; k <= m; k++) {
      const f = k / m;
      if (shut[tile(ax + (bx - ax) * f, ay + (by - ay) * f)] !== 0) return false;
    }
    return true;
  }
  // Can an arrow fly from a to b? Arrows arc a little over what stands between.
  _sees(ax, ay, az, bx, by, bz) {
    const d = Math.max(Math.abs(bx - ax), Math.abs(by - ay)),
      m = Math.floor(d),
      tall = this.tall;
    for (let k = 1; k < m; k++) {
      const f = k / m,
        t = tile(ax + (bx - ax) * f, ay + (by - ay) * f),
        top = tall[t];
      if (top <= 0 || f * d <= 1.6 || (1 - f) * d <= 1.6) continue;
      if (this._hz(t) + top > az + (bz - az) * f + 1 + 1.6 * Math.sin(f * Math.PI) * Math.min(1, d / 10)) return false;
    }
    return true;
  }

  // ================================================================ who is here

  _add(k, tm, p, g) {
    const i = this.n++,
      y = this.w.height(p);
    this.px[i] = this.tx[i] = this.bx[i] = this.lx[i] = p.x;
    this.py[i] = this.ty[i] = this.by[i] = this.ly[i] = p.y;
    this.pz[i] = this.gz[i] = y;
    this.face[i] = tm ? Math.atan2(-p.x, -p.y) : 0;
    this.hp[i] = this.u_hp[k];
    if (this.u_wide[k] > this._broad) this._broad = this.u_wide[k];
    this.kind[i] = k;
    this.team[i] = tm;
    this.group[i] = g;
    this.mode[i] = tm ? M.GROUP : M.RES;
    this.cool[i] = this.rnd() * 1.5;
    this.foe[i] = -1;
    this.eng[i] = -1;
    this.slow[i] = 1;
    return i;
  }

  _find_spots() {
    const w = this.w,
      dirs = this.army.from.map((a) => V(Math.sin(a), Math.cos(a))),
      spots = (this._spots = []),
      k0 = this.keep.p;
    for (const q of w.pieces.values()) {
      if (q.dead || q.kind === 'trap' || q.kind === 'house' || (q.kind === 'tower' && q.arm !== 'archers')) continue;
      if (q.kind !== 'keep' && !this.foot_in(q.id)) continue;
      let k = 0;
      for (const s of this.nav.posts(q.id)) {
        let v = 0;
        for (const d of dirs)
          v = Math.max(
            v,
            Math.max(0, Math.sin(s.face) * d.x + Math.cos(s.face) * d.y) * 2 + clamp(((q.p.x - k0.x) * d.x + (q.p.y - k0.y) * d.y) * 0.12, -1, 2),
          );
        v +=
          s.cover * 2 +
          Math.min(q.h, 7) * 0.28 +
          (q.kind === 'tower' ? 1.4 : 0) -
          k++ * (q.kind === 'tower' ? (0.45 * 4) / Defs.TOWER[q.shape].places : 0.22) +
          (q.hold ? 3 : 0) +
          this.rnd() * 0.2;
        spots.push({ id: q.id, p: s.p, y: s.y, face: s.face, cover: s.cover, v, kind: q.kind, who: -1 });
      }
    }
    spots.sort((a, b) => b.v - a.v);
    return spots;
  }
  _place_own() {
    const w = this.w,
      spots = this._find_spots(),
      g = w.garrison;
    const post = (i, ok) => {
      const s = spots.find((s) => s.who < 0 && ok(s));
      if (s) this._post(i, s);
    };
    for (let m = 0; m < g.archer; m++) post(this._add(ARCHER, 0, this.door, 255), () => true);
    for (let m = 0; m < g.spear; m++) {
      const i = this._add(SPEAR, 0, this.door, 255);
      if (m * 2 < g.spear) post(i, (s) => s.kind === 'wall');
    }
    for (let m = 0; m < g.swords; m++) this._add(SWORDS, 0, this.door, 255);
    this._add(LORD, 0, this.door, 255);
    for (let m = 0; m < g.mason; m++) this.mode[this._add(MASON, 0, this.door, 255)] = M.MASON;
    this._yard();
  }
  // the reserve waits by the door, half of it behind the pieces you marked
  _yard() {
    const w = this.w,
      k0 = this.keep.p;
    const holds = [];
    for (const q of w.pieces.values())
      if (q.hold && !q.dead && (!this._its || this._its(q.id)) && q.kind !== 'keep' && q.kind !== 'trap' && this.foot_in(q.id))
        holds.push(this.foot_in(q.id));
    let c = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.mode[i] === M.POST) continue;
      const home = holds.length && this.mode[i] === M.RES && this.kind[i] !== LORD && c % 2 === 0 ? holds[(c / 2) % holds.length] : this.door;
      const a = c * 2.4,
        r = 0.6 + 0.55 * Math.sqrt(c);
      let p = this._free_near(V(home.x + Math.sin(a) * r, home.y + Math.cos(a) * r));
      if (!this._own_joined(p, this.door)) p = this._free_near(home); // the same answer as way(), once for all of them
      this.px[i] = this.tx[i] = this.bx[i] = p.x;
      this.py[i] = this.ty[i] = this.by[i] = p.y;
      this.pz[i] = this.gz[i] = w.height(p);
      this.face[i] = Math.atan2(p.x - k0.x, p.y - k0.y);
      c++;
    }
  }
  _post(i, s) {
    if (this.u_low[this.kind[i]]) return; // no gun is carried up a stair: it waits in the yard
    s.who = i;
    this.at[i] = this.gp[i] = s.id;
    this.mode[i] = M.POST;
    this.cov[i] = s.cover;
    this.face[i] = s.face;
    this.px[i] = this.tx[i] = this.bx[i] = s.p.x;
    this.py[i] = this.ty[i] = this.by[i] = s.p.y;
    this.pz[i] = this.gz[i] = s.y;
  }

  _group(kind, side, home) {
    const g = new Group();
    g.id = this.groups.length;
    g.kind = g.role = kind;
    g.at = side;
    g.home = home;
    g.p = V(home.x, home.y);
    this.groups.push(g);
    return g;
  }
  _enter(g, k, m) {
    for (let x = 0; x < m; x++) {
      const i = this._add(k, 1, g.home, g.id);
      g.men.push(i);
      if ((k === CAPTAIN && g.leader < 0) || k === REDLORD) {
        g.leader = i;
        g.led = true;
      }
    }
  }

  // Where an army forms up: open ground near where it comes in, clear of trees, water and your walls.
  _muster(rim, on) {
    const trees = new Float32Array(T),
      w = this.w,
      R = 10;
    for (const q of w.trees)
      for (let j = Math.max(0, cell(q.y - R)); j <= Math.min(N - 1, cell(q.y + R)); j++)
        for (let i = Math.max(0, cell(q.x - R)); i <= Math.min(N - 1, cell(q.x + R)); i++) trees[j * N + i]++;
    const far = [...w.pieces.values()].filter((q) => !q.dead && q.kind !== 'trap');
    let best = rim,
      bv = Infinity;
    for (let j = 6; j < N - 6; j += 2)
      for (let i = 6; i < N - 6; i += 2) {
        const t = j * N + i,
          x = i + 0.5 - HALF,
          y = j + 0.5 - HALF,
          away = Math.hypot(x - rim.x, y - rim.y);
        if (!on[t] || away > 38 || Math.hypot(x - this.keep.p.x, y - this.keep.p.y) < 42) continue;
        let shut = 0;
        for (const [a, b] of [
          [-6, 0],
          [6, 0],
          [0, -6],
          [0, 6],
          [-4, -4],
          [4, 4],
          [4, -4],
          [-4, 4],
        ]) {
          const u = t + b * N + a;
          if (!on[u] || Math.abs(this._hz(u) - this._hz(t)) > 2) shut++;
        }
        const v = trees[t] + shut * 3 + away * 0.25;
        if (v < bv && far.every((q) => dist(q.p, V(x, y)) > 22)) {
          bv = v;
          best = V(x, y);
        }
      }
    return best;
  }
  _rim(ang) {
    return this.nav.edge_start(ang);
  }
  _place_army() {
    const floods = (this._floods = []);
    this.army.from.forEach((ang, side) => {
      const rim = this._rim(ang),
        on = (floods[side] = this.nav.flood(rim)),
        home = this._muster(rim, on),
        men = {},
        tools = {};
      for (const q of this.army.parts)
        if ((q.at || 0) === side) {
          const o = Armies.is_unit(q.kind) ? men : tools;
          o[q.kind] = (o[q.kind] || 0) + q.count;
        }
      const l = Math.hypot(home.x, home.y) || 1,
        ax = home.y / l,
        ay = -home.x / l,
        off = (k) => this._free_near(V(home.x + ax * k, home.y + ay * k), on);
      let crew = men.crew || 0;
      if (tools.thrower) {
        const g = this._group('throwers', side, off(7)),
          c = Math.min(crew, tools.thrower * 4);
        crew -= c;
        this._enter(g, CREW, c);
        for (let x = 0; x < tools.thrower; x++) this._engine('thrower', g);
      }
      const late = KINDS.slice(OLD).filter((k) => men[k] > 0),
        back = late.filter((k) => BACK.has(row_of(k).role));
      if (men.bowman || men.archer || men.crossbow || back.length) {
        const g = this._group('archers', side, off(-7));
        this._enter(g, BOW, men.bowman || 0);
        this._enter(g, ARCHER, men.archer || 0);
        if (men.crossbow) this._enter(g, 18, men.crossbow);
        for (const k of back) this._enter(g, KINDS.indexOf(k), men[k]);
        for (let x = 0; x < (tools.shield || 0); x++) this._engine('shield', g);
      }
      // foot: a main body in blocks of at most 34, and a smaller second body
      const line = [];
      for (const k of [
        'redlord',
        'captain',
        'hero_ysolt',
        'hero_bram',
        'hero_wren',
        'lord',
        'guard',
        'swords',
        'armoured',
        'footman',
        'spear',
        'raider',
        'knight',
        'mason',
        'pike',
        'rider',
        'scout',
        ...late.filter((k) => !back.includes(k) && row_of(k).role !== 'engineer'),
      ])
        for (let x = 0; x < (men[k] || 0); x++) line.push(KINDS.indexOf(k));
      for (let x = 0; x < crew; x++) line.push(CREW);
      for (let x = 0; x < (men.digger || 0); x++) line.push(DIGGER);
      for (let x = 0; x < (men.sapper || 0); x++) line.push(22);
      for (const k of late) if (row_of(k).role === 'engineer') for (let x = 0; x < men[k]; x++) line.push(KINDS.indexOf(k));
      if (!line.length) return;
      const two = line.length >= 26,
        big = two ? Math.ceil(line.length * 0.64) : line.length,
        sizes = [];
      for (const [k, m] of [
        [0, big],
        [1, line.length - big],
      ]) {
        const blocks = Math.ceil(m / 34);
        for (let x = 0; x < blocks; x++) sizes.push([k, Math.ceil(m / blocks)]);
      }
      const bodies = sizes.map(([k], x) => {
        const g = this._group('foot', side, off(((x + 1) >> 1) * 9 * (x % 2 ? 1 : -1)));
        g.second = k === 1;
        return g;
      });
      let turn = 0;
      for (const k of line) {
        for (let tries = 0; bodies[turn].men.length >= sizes[turn][1] && tries < bodies.length; tries++) turn = (turn + 1) % bodies.length;
        this._enter(bodies[turn], k, 1);
        turn = (turn + 1) % bodies.length;
      }
      bodies[0].tools = tools;
    });
    for (const g of this.groups) {
      g.start = g.alive = g.men.length;
      let nv = 0,
        sp = 9;
      g.men.forEach((i, x) => {
        g.broad = Math.max(g.broad || 1, 1 + this.u_wide[this.kind[i]] * 2);
        this.slot[i] = x;
        nv += this.u_nerve[this.kind[i]];
        sp = Math.min(sp, this.u_walk[this.kind[i]]);
      });
      g.nerve = nv / Math.max(1, g.start);
      g.speed = sp;
      g.wide = clamp(Math.ceil(Math.sqrt(g.start * 1.6)), 3, 9);
      const l = dist(this.door, g.home) || 1;
      g.dir = V((this.door.x - g.home.x) / l, (this.door.y - g.home.y) / l);
      g.men.forEach((i, x) => {
        const p = this._free_near(this._offset(g, x, 1), floods[g.at]);
        this.px[i] = this.lx[i] = this.tx[i] = p.x;
        this.py[i] = this.ly[i] = this.ty[i] = p.y;
        this.pz[i] = this.gz[i] = this.w.height(p);
        this.face[i] = Math.atan2(g.dir.x, g.dir.y);
      });
    }
  }
  // Where man x of a block belongs.
  _offset(g, x, k) {
    k *= g.broad || 1;
    const c = ((x % g.wide) - (g.wide - 1) / 2) * 0.95 * k,
      r = (((x / g.wide) | 0) + 0.5) * 1.05 * k,
      f = g.dir;
    return V(clamp(g.p.x - f.y * c - f.x * r, -61.5, 61.5), clamp(g.p.y + f.x * c - f.y * r, -61.5, 61.5));
  }
  _engine(k, g) {
    const d = Armies.row('ENGINE', k),
      e = new Engine_();
    e.id = this.engines.length;
    e.long = k === 'long_ladder';
    e.kind = e.long ? 'ladder' : k;
    e.def = d;
    e.hp = e.hp_max = d.hp;
    e.reach = d.climb;
    e.need = d.crew;
    e.group = g.id;
    e.p = this._free_near(V(clamp(g.home.x + this.R(-3, 3), -61, 61), clamp(g.home.y + this.R(-2, 2), -61, 61)), this._floods[g.at]);
    e.y = this.w.height(e.p);
    e.angle = Math.atan2(this.door.x - e.p.x, this.door.y - e.p.y);
    this.engines.push(e);
    return e;
  }

  // ================================================================ plans

  _tools_of(g) {
    const o = { men: g.alive, axe: 0, ram: 0, ladder: 0, ladders: 0, tower: 0, thrower: 0, fill: 0 };
    let m = 0;
    for (const i of g.men)
      if (this.act[i] < DIE) {
        m++;
        o.axe += this.u_axe[this.kind[i]];
        if (this.u_fill[this.kind[i]] > 0) o.fill++;
      }
    o.axe = (o.axe / Math.max(1, m)) * Math.min(10, m);
    for (const e of this.engines) {
      if (e.state === 'dead' || e.spent) continue;
      const own = this.groups[e.group];
      if (e.kind === 'thrower') {
        if (own.at === g.at && own.alive >= 2 && own.state !== 'rout') o.thrower++;
        continue;
      }
      if (own !== g) continue;
      if (e.kind === 'ladder') {
        o.ladders++;
        o.ladder = Math.max(o.ladder, e.reach);
      } else if (e.kind !== 'shield') o[e.kind]++;
    }
    return o;
  }

  _first_plans() {
    this.army.from.forEach((_, side) => {
      const mine = this.groups.filter((g) => g.at === side);
      if (!mine.length) return;
      if (!mine.some((g) => g.role === 'foot')) for (const g of mine) if (g.role === 'archers') g.kind = g.role = 'foot';
      const foots = mine.filter((g) => g.role === 'foot'),
        main = foots.find((g) => !g.second) || mine[0],
        second = foots.find((g) => g.second),
        tools = main.tools || {},
        boss = this.boss;
      const reach = (o) => (o.long_ladder ? Armies.row('ENGINE', 'long_ladder').climb : o.ladder ? Armies.row('ENGINE', 'ladder').climb : 0);
      const all = Object.assign(this._tools_of(main), {
        ram: tools.ram || 0,
        tower: tools.tower || 0,
        ladders: (tools.ladder || 0) + (tools.long_ladder || 0),
        ladder: reach(tools),
      });
      const pl = boss.choose(main.home, all),
        give = { ram: 0, tower: 0, ladder: 0, long_ladder: 0 };
      pl.at = side;
      this._take(main, pl);
      if (second) {
        // what the main plan does not need goes to the others
        for (const k in give) {
          const c = tools[k] || 0,
            f = k === 'long_ladder' ? 'ladder' : k;
          give[k] = pl.kind !== f ? c : f === 'ladder' ? Math.floor(c / 3) : c >> 1;
        }
        const p2 = boss.choose(
          second.home,
          { ...all, men: second.alive, ram: give.ram, tower: give.tower, ladders: give.ladder + give.long_ladder, ladder: reach(give) },
          boss.crossings(pl),
          pl.kind,
        );
        p2.at = side;
        p2.main = false;
        this._take(second, p2);
        for (const k in give) if (p2.kind !== (k === 'long_ladder' ? 'ladder' : k) && pl.kind === (k === 'long_ladder' ? 'ladder' : k)) give[k] = 0;
      }
      for (const k in give) for (let x = 0; x < (tools[k] || 0); x++) this._engine(k, x < give[k] ? second : main);
      for (const g of foots) if (!g.plan) this._take(g, g.second ? second.plan : main.plan);
      for (const g of mine)
        if (g.role !== 'foot') {
          g.follow = main;
          this._take(g, main.plan);
        }
      for (const g of foots) if (g !== main && !g.second) g.follow = main;
    });
  }

  _take(g, pl) {
    g.plan = pl;
    g.thought = g.prog = this.t;
    if (g.state !== 'rout') g.state = this.t < 1 ? 'march' : 'work';
    if (!this.boss.plans.includes(pl)) {
      this.boss.plans.push(pl);
      this.events.push({ e: 'plan', p: V(g.p.x, g.p.y), why: pl.why, words: pl.why, kind: pl.kind, group: g.id });
    }
    for (const i of g.men) {
      this.ob[i] = 0;
      this.wi[i] = this._nearest(pl.path, this.px[i], this.py[i]);
      this._skip(i, pl);
      this.job[i] = 0;
      this._routes[i] = null;
    }
    g.s = this.t < 1 ? 0 : this._nearest(pl.path, g.p.x, g.p.y);
    for (const e of this.engines)
      if (e.group === g.id && e.state !== 'dead' && e.kind !== 'thrower' && e.kind !== 'shield') {
        if (e.state === 'up' && pl.obs.some((o) => this._same_wall(o.pid, e.target))) continue;
        e.state = 'move';
        e.spot = null;
        e.wi = this._nearest(pl.path, e.p.x, e.p.y);
      }
  }
  _nearest(path, x, y) {
    let best = 0,
      bd = Infinity;
    for (let k = 0; k < path.length; k++) {
      const d = (path[k].x - x) ** 2 + (path[k].y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return best;
  }
  _skip(i, pl) {
    while (this.ob[i] < pl.obs.length && this.wi[i] >= pl.obs[this.ob[i]].i1) this.ob[i]++;
  }

  // Think again. why: "stuck" (this way does not work), "look" (is there something better now?), "new".
  _rethink(g, why) {
    if (g.state === 'rout' || !g.alive) return;
    const f = g.follow;
    if (f && f.alive > 0 && f.state !== 'rout' && !(g.role === 'foot' && why === 'stuck')) {
      if (g.plan !== f.plan) this._take(g, f.plan);
      g.thought = this.t;
      return;
    }
    if (g.role === 'foot') g.follow = null;
    // those already over the wall go on by themselves, as a body of their own
    const inn = [],
      out = [];
    for (const i of g.men)
      if (this.act[i] < DIE) ((this.ob[i] > 0 && this.mode[i] !== M.CREW) || this.at[i] > 0 || this.mode[i] === M.CLIMB ? inn : out).push(i);
    const from = this._middle(out.length ? out : inn);
    if (inn.length && out.length && this.groups.length < 250 && !this.way(this._free_near(from), this._free_near(this._middle(inn)), false)) {
      const g2 = this._group('foot', g.at, g.home);
      Object.assign(g2, {
        men: inn,
        start: inn.length,
        alive: inn.length,
        nerve: Math.min(1, g.nerve + 0.15),
        speed: g.speed,
        wide: 3,
        banner: false,
        second: true,
        p: this._middle(inn),
      });
      for (const i of inn) this.group[i] = g2.id;
      g.men = out;
      g.start = Math.max(out.length, g.start - inn.length);
      const p2 = this.boss.choose(this._free_near(g2.p), this._tools_of(g2));
      p2.at = g.at;
      p2.main = false;
      this._take(g2, p2);
    }
    let avoid = [],
      no = '';
    if (why === 'stuck') {
      avoid = this.boss.crossings(g.plan);
      no = g.plan.kind;
      g.plan.res = g.plan.res || 'gave it up';
      g.stuck++;
      for (const e of this.engines) if (e.group === g.id && e.state === 'up') e.spent = true;
    } // what stands there did not help
    const pl = this.boss.choose(this._free_near(from), this._tools_of(g), avoid, no);
    pl.at = g.at;
    pl.main = !g.second;
    // keep the old one unless the new is clearly better
    if (why === 'look' && pl.cost > 0.72 * this.boss.left(g.plan, from, this._tools_of(g))) {
      g.thought = this.t;
      return;
    }
    this._take(g, pl);
  }
  // The man nearest the middle of these, so the point is one where somebody stands.
  _middle(list) {
    let x = 0,
      y = 0;
    for (const i of list) {
      x += this.px[i];
      y += this.py[i];
    }
    x /= list.length || 1;
    y /= list.length || 1;
    let best = V(x, y),
      bd = Infinity;
    for (const i of list) {
      const d = (this.px[i] - x) ** 2 + (this.py[i] - y) ** 2;
      if (d < bd && this.at[i] === 0) {
        bd = d;
        best = V(this.px[i], this.py[i]);
      }
    }
    return best;
  }

  // ================================================================ the step

  step() {
    if (this.over !== '') return;
    const k = ++this.tick;
    this.t = k * DT;
    this.qx.set(this.px);
    this.qy.set(this.py);
    this.qz.set(this.pz);
    this._left = 4;
    if (k % 5 === 1) this._index();
    this._move();
    const ph = k % 5,
      live = this.live;
    for (let x = 0; x < live.length; x++) {
      const i = live[x];
      if (i % 5 === ph && this.act[i] < DIE) {
        if (this.team[i]) this._think1(i);
        else this._think0(i);
      }
    }
    for (let x = 0; x < this.groups.length; x++) if ((k + x * 3) % 10 === 0) this._group_tick(this.groups[x]);
    this._engines();
    if (k % 10 === 4) this._guns();
    if (k % 5 === 2) this._ground_things();
    if (k % 10 === 7) this._reserve();
    if (k % 20 === 11) this._posts_shift();
    if (k % 160 === 90) this.boss.look();
    this._fly();
    while (this._dying.length && this.t - this._dying[0][1] > 25) this.act[this._dying.shift()[0]] = GONE;
    if (k % 10 === 0) this._judge();
  }

  _live() {
    this.live = [];
    this.own = [];
    this._n1 = 0;
    for (let i = 0; i < this.n; i++)
      if (this.act[i] < DIE) {
        this.live.push(i);
        if (this.team[i]) this._n1++;
        else this.own.push(i);
      }
    this._dirty = false;
  }
  _index() {
    if (this._dirty) this._live();
    const [h0, h1] = this._head,
      [n0, n1] = this._near;
    h0.fill(-1);
    h1.fill(-1);
    n0.fill(0);
    n1.fill(0);
    this._topn.clear();
    this._manned.clear();
    for (const i of this.live) {
      const x = this.px[i] + HALF,
        y = this.py[i] + HALF,
        c = (y >> 1) * GN + (x >> 1),
        c8 = (y >> 3) * 16 + (x >> 3),
        a = this.at[i],
        tm = this.team[i],
        h = tm ? h1 : h0,
        m = tm ? this._topn : this._manned;
      this._nxt[i] = h[c];
      h[c] = i;
      (tm ? n1 : n0)[c8] |= 2;
      if (a > 0) m.set(a, (m.get(a) || 0) + 1);
    }
    for (const nr of [n0, n1])
      for (let s = 0; s < 256; s++)
        if (nr[s] & 2) {
          const x = s % 16,
            y = s >> 4;
          for (let j = Math.max(0, y - 1); j <= Math.min(15, y + 1); j++)
            for (let i = Math.max(0, x - 1); i <= Math.min(15, x + 1); i++) nr[j * 16 + i] |= 1;
        }
  }

  _move() {
    const { live, act, mode, go, px, py, pz, gz, tx, ty, hx, hy, at, kind, slow, foot, heavy, shut, u_run, u_walk, u_tow } = this;
    for (let q = 0; q < live.length; q++) {
      const i = live[q],
        a = act[i];
      if (a >= DIE) continue;
      if (mode[i] === M.CLIMB) {
        this._climb(i);
        continue;
      }
      const g = go[i];
      if (g === 0) continue;
      const x = px[i],
        y = py[i];
      let dx = tx[i] - x,
        dy = ty[i] - y,
        d = dx * dx + dy * dy;
      if (d < 0.02) {
        go[i] = 0;
        if (a === WALK || a === RUN) act[i] = STAND;
        continue;
      }
      d = Math.sqrt(d);
      const on = at[i],
        c = Math.floor(y + HALF) * N + Math.floor(x + HALF);
      let v = (g === 2 ? u_run : u_walk)[kind[i]] * slow[i] * DT;
      dx /= d;
      dy /= d;
      if (on === 0) {
        v *= this.traits && light_foot(this, i) ? Math.max(1, foot[c]) : (u_tow[kind[i]] ? heavy : foot)[c] || 0.5;
        dx += hx[i];
        dy += hy[i];
      }
      if (v > d) v = d;
      let ax = Math.fround(clamp(x + dx * v, -61.9, 61.9)),
        ay = Math.fround(clamp(y + dy * v, -61.9, 61.9));
      if (on === 0) {
        const c2 = Math.floor(ay + HALF) * N + Math.floor(ax + HALF);
        if (c2 !== c) {
          const cx_ = Math.floor(y + HALF) * N + Math.floor(ax + HALF),
            cy_ = Math.floor(ay + HALF) * N + Math.floor(x + HALF);
          if (shut[c2] !== 0 && !this._may(i, c2)) {
            if (cx_ !== c && (shut[cx_] === 0 || this._may(i, cx_))) ay = y;
            else if (cy_ !== c && (shut[cy_] === 0 || this._may(i, cy_))) ax = x;
            else if (cx_ === c) ay = y;
            else if (cy_ === c) ax = x;
            else {
              ax = x;
              ay = y;
            }
          } else if (cx_ !== c && cy_ !== c && shut[cx_] !== 0 && shut[cy_] !== 0 && !this._may(i, cx_)) {
            ax = x;
            ay = y;
          } // not through the corner between two shut tiles
        }
        pz[i] += (gz[i] - pz[i]) * 0.25;
      }
      px[i] = ax;
      py[i] = ay;
    }
  }
  // Yours walk through their own gates.
  _may(i, c) {
    return this.team[i] === 0 ? this.mine[c] > 0 : this.haven === 1 && this.theirs[c] > 0;
  }

  _climb(i) {
    const { px, py, pz, cx, cy, cz, at } = this;
    const dx = cx[i] - px[i],
      dy = cy[i] - py[i],
      d = Math.hypot(dx, dy),
      dz = cz[i] - pz[i];
    // up first, then over the edge; or over the edge first, then down
    if (d > 0.001 && (dz < 0.6 || d > 1.2)) {
      const k = Math.min(1, (1.6 * DT) / d);
      px[i] += dx * k;
      py[i] += dy * k;
    }
    if (Math.abs(dz) > 0.001 && (dz > 0 || d < 0.5)) pz[i] += clamp(dz, -this.cr[i] * 1.5 * DT, this.cr[i] * DT);
    if (this.team[i] === 1 && dz > 0 && dz < 0.7 && at[i] === 0) at[i] = this.cat[i];
    if (d < 0.12 && Math.abs(dz) < 0.02) {
      at[i] = this.cat[i];
      this.mode[i] = this.cnext[i];
      this.act[i] = STAND;
      this.gz[i] = cz[i];
      this.tx[i] = this.lx[i] = px[i];
      this.ty[i] = this.ly[i] = py[i];
      this.go[i] = 0;
      this.stk[i] = 0;
      if (at[i] > 0 && at[i] === this.gp[i]) this.cov[i] = this.cov2[i];
      if (at[i] === 0) {
        this.cov[i] = 0;
        if (this.shut[tile(px[i], py[i])]) this._put_free(i);
      }
    }
  }
  _go_climb(i, p, z, piece, next, rate) {
    this.cx[i] = p.x;
    this.cy[i] = p.y;
    this.cz[i] = z;
    this.cat[i] = piece;
    this.cnext[i] = next;
    this.cr[i] = rate;
    this.mode[i] = M.CLIMB;
    this.act[i] = CLIMB;
    this.act_t[i] = this.t;
    if (piece === 0) this.at[i] = 0;
    this._routes[i] = null;
  }
  _aim(i, x, y, run) {
    this.tx[i] = x;
    this.ty[i] = y;
    const dx = x - this.px[i],
      dy = y - this.py[i];
    if (dx * dx + dy * dy < 0.05) {
      if (this.go[i]) {
        this.go[i] = 0;
        this.act[i] = STAND;
      }
      return;
    }
    this.go[i] = run ? 2 : 1;
    this.face[i] = Math.atan2(dx, dy);
    const a = run ? RUN : WALK;
    if (this.act[i] !== a) {
      this.act[i] = a;
      this.act_t[i] = this.t;
    }
  }
  _stop(i, a) {
    this.go[i] = 0;
    if (this.act[i] !== a) {
      this.act[i] = a;
      this.act_t[i] = this.t;
    }
  }

  // Walks by its own way to p. True when there. Sets _no_way when there is none.
  _route(i, p, run, near = 0.7) {
    const dx = p.x - this.px[i],
      dy = p.y - this.py[i],
      d2 = dx * dx + dy * dy;
    if (d2 < near * near) {
      this._routes[i] = null;
      return true;
    }
    let r = this._routes[i];
    if (!r || (r.to.x - p.x) ** 2 + (r.to.y - p.y) ** 2 > 4) {
      if (d2 < 9 && this._dry(this.px[i], this.py[i], p.x, p.y)) {
        this._aim(i, p.x, p.y, run);
        return false;
      }
      if (this._left <= 0) return false;
      this._left--;
      const mine = this.team[i] === 0,
        path = this.way(
          mine && this.mine[tile(this.px[i], this.py[i])] ? V(this.px[i], this.py[i]) : this._free_near(V(this.px[i], this.py[i])),
          p,
          mine,
        );
      if (!path) {
        this._no_way = true;
        this._aim(i, p.x, p.y, run);
        return false;
      }
      path[path.length - 1] = p;
      r = this._routes[i] = { path, k: 0, to: V(p.x, p.y) };
    }
    const P = r.path;
    while (r.k < P.length - 1 && (P[r.k].x - this.px[i]) ** 2 + (P[r.k].y - this.py[i]) ** 2 < 0.7) r.k++;
    this._aim(i, P[r.k].x, P[r.k].y, run);
    return false;
  }

  // Neighbours push a little so nobody stands on another. Same side, same level.
  _shove(i) {
    const { px, py, at, _nxt } = this,
      x = px[i],
      y = py[i],
      h = this._head[this.team[i]],
      on = at[i],
      own = this.u_wide[this.kind[i]];
    if (this._broad > 0) return this._shove_wide(i, own);
    const c0 = Math.max(0, Math.floor((x + HALF) / 2 - 0.5)),
      r0 = Math.max(0, Math.floor((y + HALF) / 2 - 0.5));
    let sx = 0,
      sy = 0,
      seen = 0;
    for (let r = r0; r <= Math.min(GN - 1, r0 + 1); r++)
      for (let c = c0; c <= Math.min(GN - 1, c0 + 1); c++)
        for (let j = h[r * GN + c]; j >= 0 && seen < 14; j = _nxt[j])
          if (j !== i && at[j] === on) {
            let dx = x - px[j],
              dy = y - py[j],
              d = dx * dx + dy * dy;
            if (d >= 0.72) continue;
            seen++;
            if (d < 0.0004) {
              dx = i > j ? 0.02 : -0.02;
              dy = 0.013 * ((i % 3) - 1);
              d = 0.0006;
            }
            d = Math.sqrt(d);
            const f = ((0.85 - d) / d) * 1.1;
            sx += dx * f;
            sy += dy * f;
          }
    this._make_room(i, sx, sy);
  }
  // The same where some are wider than a man: guns, horses and machines of later ages keep each other further off.
  _shove_wide(i, own) {
    const { px, py, at, _nxt, u_wide, kind, group } = this,
      x = px[i],
      y = py[i],
      h = this._head[this.team[i]],
      on = at[i],
      R = 0.85 + own + this._broad,
      gap = this.groups[group[i]]?.gap || 9,
      c0 = Math.max(0, Math.floor((x + HALF - R) / 2)),
      c1 = Math.min(GN - 1, Math.floor((x + HALF + R) / 2)),
      r1 = Math.min(GN - 1, Math.floor((y + HALF + R) / 2));
    let sx = 0,
      sy = 0,
      seen = 0;
    for (let r = Math.max(0, Math.floor((y + HALF - R) / 2)); r <= r1; r++)
      for (let c = c0; c <= c1; c++)
        for (let j = h[r * GN + c]; j >= 0 && seen < 14; j = _nxt[j])
          if (j !== i && at[j] === on) {
            const wide = own + u_wide[kind[j]];
            let lim = 0.85 + wide;
            if (wide > 0 && group[j] === group[i] && lim > gap) lim = Math.max(0.85, gap); // in the ranks no wider than the ranks are
            let dx = x - px[j],
              dy = y - py[j],
              d = dx * dx + dy * dy;
            if (d >= lim * lim * 0.9965) continue;
            seen++;
            if (d < 0.0004) {
              dx = i > j ? 0.02 : -0.02;
              dy = 0.013 * ((i % 3) - 1);
              d = 0.0006;
            }
            d = Math.sqrt(d);
            const f = ((lim - d) / d) * 1.1;
            sx += dx * f;
            sy += dy * f;
          }
    this._make_room(i, sx, sy);
  }
  _make_room(i, sx, sy) {
    const x = this.px[i],
      y = this.py[i],
      on = this.at[i],
      m = sx * sx + sy * sy;
    if (m > 1.4) {
      const k = 1.18 / Math.sqrt(m);
      sx *= k;
      sy *= k;
    }
    this.hx[i] = sx;
    this.hy[i] = sy;
    if (this.go[i] === 0 && m > 0.05 && on === 0) {
      // standing men make room
      const ax = x + sx * 0.5,
        ay = y + sy * 0.5;
      if (this.shut[tile(ax, ay)] === 0) {
        this.tx[i] = ax;
        this.ty[i] = ay;
        this.go[i] = 1;
      }
    }
  }

  _find_foe(i, r) {
    const o = 1 - this.team[i],
      { px, py, at, act, _nxt } = this,
      x = px[i],
      y = py[i];
    if (!this._near[o][((y + HALF) >> 3) * 16 + ((x + HALF) >> 3)]) return -1;
    const h = this._head[o],
      on = at[i];
    let best = -1,
      bd = r * r;
    const x0 = Math.max(0, (x + HALF - r) >> 1),
      x1 = Math.min(GN - 1, (x + HALF + r) >> 1),
      y0 = Math.max(0, (y + HALF - r) >> 1),
      y1 = Math.min(GN - 1, (y + HALF + r) >> 1);
    for (let gy = y0; gy <= y1; gy++)
      for (let gx = x0; gx <= x1; gx++)
        for (let j = h[gy * GN + gx]; j >= 0; j = _nxt[j]) {
          if (at[j] !== on || act[j] >= DIE) continue;
          const d = (px[j] - x) ** 2 + (py[j] - y) ** 2;
          if (d < bd && (on !== 0 || this._clear(x, y, px[j], py[j]))) {
            bd = d;
            best = j;
          }
        }
    return best;
  }

  // Fights if somebody is close. True while busy.
  _fight(i, r, chase) {
    const { px, py, act, at, u_reach } = this;
    let f = this.foe[i],
      d = Infinity;
    if (f >= 0) {
      if (act[f] >= DIE || at[f] !== at[i]) f = -1;
      else {
        d = Math.hypot(px[f] - px[i], py[f] - py[i]);
        if (d > r + 1) f = -1;
      }
    }
    if (f < 0 || (d > 1.6 && (this.tick + i) % 15 < 5)) {
      f = this._find_foe(i, r);
      if (f >= 0) d = Math.hypot(px[f] - px[i], py[f] - py[i]);
    }
    this.foe[i] = f;
    if (f < 0) return false;
    const k = this.kind[i];
    if (d <= u_reach[k] + 0.35) {
      this.face[i] = Math.atan2(px[f] - px[i], py[f] - py[i]);
      this._stop(i, STRIKE);
      if (this.t >= this.cool[i]) {
        this.cool[i] = this.t + this.u_every[k] * this.R(0.85, 1.15);
        this.act_t[i] = this.t;
        let dmg = this.u_mel[k] * this.R(0.7, 1.3) * (1 - this.u_arm[this.kind[f]] * 0.75);
        if (this.mode[f] === M.CLIMB)
          dmg *= this.team[i] ? 1.3 : 1.6; // half over the edge
        else if (k === SPEAR && at[i] === 0 && this._narrow(px[f], py[f])) dmg *= 1.4; // spears hold a gap
        this.events.push({ e: 'hit', kind: 'melee', p: V(px[f], py[f]), y: this.pz[f], w: k, f: this.kind[f] });
        this.hurt(f, this._blow(i, f, dmg), HAND[k] || WORDS[KINDS[k]] || 'theirs', at[i]);
      }
      return true;
    }
    if (!chase) return false;
    this._aim(i, px[f], py[f], true);
    return true;
  }
  _blow(i, f, dmg) {
    return dmg;
  }
  _narrow(x, y) {
    const c = tile(x, y),
      u = this._under;
    return u.has(c) || u.has(c - 1) || u.has(c + 1) || u.has(c - N) || u.has(c + N);
  }

  // ================================================================ the attackers

  _think1(i) {
    const m = this.mode[i],
      { px, py, at } = this;
    if (m === M.CLIMB) {
      if (at[i] > 0) {
        this._fight(i, 1.2, false);
        this.act[i] = CLIMB;
      }
      return;
    }
    if (at[i] === 0) {
      this.gz[i] = this._h(px[i], py[i]);
      this._shove(i);
    }
    if (m === M.FLEE) {
      this._flee(i);
      return;
    }
    const g = this.groups[this.group[i]];
    if (m === M.TOP) {
      this._on_top(i, g);
      return;
    }
    if (m === M.CREW) {
      if (!this._fight(i, 1.6, true)) this._crew(i);
      return;
    }
    if (this.u_range[this.kind[i]] > 0 && g.role === 'archers') {
      this._bow(i, g);
      return;
    }
    if (this._fight(i, g.state !== 'march' ? 3.6 : 2.5, true)) {
      g.prog = this.t;
      return;
    }
    if (this.u_range[this.kind[i]] > 0 && !g.rush && this._shoot_bow(i)) return; // rush: strategy.js, to the door without stopping
    if (g.state === 'march' && this.ob[i] === 0) {
      let p = this._offset(g, this.slot[i], this.boss.danger[tile(g.p.x, g.p.y)] > 4 ? 1.4 : 1);
      if (this.shut[tile(p.x, p.y)] !== 0) p = g.p;
      const d = Math.hypot(p.x - px[i], p.y - py[i]);
      if (d > 3 && !this._dry(px[i], py[i], p.x, p.y)) {
        this._route(i, this._free_near(p), true);
        return;
      }
      this._routes[i] = null;
      if (d < 0.3) {
        this._stop(i, STAND);
        this.face[i] = Math.atan2(g.dir.x, g.dir.y);
      } else this._aim(i, p.x, p.y, d > 2.2);
      return;
    }
    this._assault(i, g);
  }

  _assault(i, g) {
    const pl = g.plan,
      path = pl.path,
      { ob, wi, px, py } = this;
    let o = null;
    while (ob[i] < pl.obs.length) {
      o = pl.obs[ob[i]];
      if (o.pid > 0 && this.w.pieces.get(o.pid).dead) o.done = true;
      if (!o.done || wi[i] < o.i1) break;
      ob[i]++;
      o = null;
    }
    if (ob[i] >= pl.obs.length) o = null;
    if (o && o.done) {
      this._follow(i, path, o.i1);
      if (wi[i] >= o.i1) ob[i]++;
      return;
    }
    if (!o) {
      // nothing more in the way: to the keep
      if (wi[i] >= path.length - 2 || Math.hypot(px[i] - this.door.x, py[i] - this.door.y) < 2.6) this._hack(i, g, this.keep, this.door);
      else this._follow(i, path, path.length - 1);
      return;
    }
    const front = path[o.i0],
      away = Math.hypot(px[i] - front.x, py[i] - front.y),
      later = ob[i] > 0 && !this._engine_near(g, o);
    if (o.how === 'fill') {
      if (this.job[i] > 0) {
        this._bundle(i, g, o);
        return;
      }
    } else if (o.how === 'axe' || (o.how !== 'thrower' && later && !((o.how === 'ladder' || o.how === 'tower') && this._to_ladder(i, g, o)))) {
      if (away > 5 && wi[i] < o.i0) this._follow(i, path, o.i0);
      else this._hack(i, g, this.w.pieces.get(o.pid), front);
      return;
    } else if ((o.how === 'ladder' || o.how === 'tower') && this._to_ladder(i, g, o)) return;
    // wait a little way off, spread out
    const st = path[o.stage],
      a = this.slot[i] * 2.4,
      r = 0.7 * Math.sqrt(this.slot[i] + 0.5);
    if (wi[i] < o.stage - 2) {
      this._follow(i, path, o.stage);
      return;
    }
    let p = V(st.x + Math.sin(a) * r, st.y + Math.cos(a) * r);
    if (this.shut[tile(p.x, p.y)] !== 0 || !this._dry(st.x, st.y, p.x, p.y)) p = st;
    if (this._route(i, p, true, 1.1)) {
      this._stop(i, STAND);
      this.face[i] = Math.atan2(front.x - px[i], front.y - py[i]);
    }
  }

  // Is a tool for this obstacle on its way, with nothing shut before it?
  _engine_near(g, o) {
    for (const q of g.plan.obs) {
      if (q === o) break;
      if (!q.done) return false;
    }
    const f = g.plan.path[o.i0];
    return this.engines.some((e) => e.group === g.id && e.state !== 'dead' && e.kind === o.how && dist(e.p, f) < 40);
  }

  _follow(i, path, end) {
    const { px, py, wi } = this,
      x = px[i],
      y = py[i],
      r = this._routes[i];
    if (r) {
      if (this._route(i, r.to, true, 1)) {
        this._routes[i] = null;
        wi[i] = Math.max(0, this._nearest(path, x, y));
      }
      return;
    }
    let k = Math.min(wi[i], path.length - 1);
    while (k < end && (path[k].x - x) ** 2 + (path[k].y - y) ** 2 < 1.7) k++;
    wi[i] = k;
    let p = path[k];
    const far = (p.x - x) ** 2 + (p.y - y) ** 2;
    // keep some width where there is room
    if (k + 1 < path.length && far > 0.3) {
      const n = path[Math.min(k + 2, path.length - 1)],
        dx = n.x - p.x,
        dy = n.y - p.y,
        l = Math.hypot(dx, dy);
      if (l > 0) {
        const s = (((this.slot[i] % 5) - 2) * 0.6) / l,
          qx = p.x - dy * s,
          qy = p.y + dx * s;
        if (this.shut[tile(qx, qy)] === 0 && !this._under.has(tile(p.x, p.y)) && this._dry(p.x, p.y, qx, qy)) p = V(qx, qy);
      }
    }
    this._stuck(i);
    if (far > 9 && !this._routes[i] && !this._dry(x, y, p.x, p.y)) {
      this._no_way = false;
      this._route(i, path[k], true);
      if (this._no_way) wi[i] = this._nearest(path, x, y);
      return;
    }
    this._aim(i, p.x, p.y, this.groups[this.group[i]].state !== 'march');
  }

  // Has not moved though it wanted to: find another way round.
  _stuck(i) {
    this.stk[i] += 0.25;
    if (this.stk[i] < 2) return;
    this.stk[i] = 0;
    const { px, py, lx, ly } = this,
      moved = Math.abs(px[i] - lx[i]) + Math.abs(py[i] - ly[i]);
    lx[i] = px[i];
    ly[i] = py[i];
    if (moved > 0.5) return;
    if (this.shut[tile(px[i], py[i])] !== 0) this._put_free(i);
    const g = this.groups[this.group[i]],
      P = g.plan.path,
      q = P[Math.min(this.wi[i] + 3, P.length - 1)];
    if (this.shut[tile(q.x, q.y)] === 0) this._route(i, q, true);
  }
  _stuck_carry(i) {
    this.stk[i] += 0.25;
    if (this.stk[i] < 3) return;
    this.stk[i] = 0;
    if (Math.abs(this.px[i] - this.lx[i]) + Math.abs(this.py[i] - this.ly[i]) < 0.4) this._routes[i] = null;
    this.lx[i] = this.px[i];
    this.ly[i] = this.py[i];
  }

  // Only so many axes find room at one spot: with more men each counts for less.
  _elbow(q) {
    const s = Math.floor(this.t),
      h = this._axes.get(q.id) || { s, n: 0, was: 0 };
    if (h.s !== s) {
      h.was = h.s === s - 1 ? h.n : 0;
      h.n = 0;
      h.s = s;
    }
    h.n++;
    this._axes.set(q.id, h);
    return Math.min(1, { gate: 7, wall: 10, tower: 8, keep: 11, house: 8 }[q.kind] / Math.max(h.was, h.n));
  }
  _hack(i, g, q, front) {
    if (q.dead) return;
    const { px, py } = this,
      here = V(px[i], py[i]),
      d = q.dist(here);
    if (d < (q.kind === 'wall' ? 1.05 : 1.25)) {
      this._stop(i, STRIKE);
      this.face[i] = Math.atan2(q.p.x - px[i], q.p.y - py[i]);
      if (this.t >= this.cool[i]) {
        this.cool[i] = this.t + 1;
        this.act_t[i] = this.t;
        g.prog = this.t;
        const f = q.f(),
          inside = q.kind === 'gate' && (here.x - q.p.x) * f.x + (here.y - q.p.y) * f.y < 0; // from inside they lift the bar
        this._strike_piece(q, Math.max(1, this.u_axe[this.kind[i]]) * this.soft(q, 'axe') * (inside ? 8 : 1) * this._elbow(q), 'axe', here);
      }
      return;
    }
    // find room along the piece
    const s = q.side(),
      k = (((this.slot[i] * 7) % 11) - 5) * (q.kind === 'keep' ? 0.25 : 0.42);
    let p = V(front.x + s.x * k, front.y + s.y * k);
    if (this.shut[tile(p.x, p.y)] !== 0 || (q.kind === 'wall' && q.dist(p) > 1.3)) p = front;
    const away = dist(here, p);
    if (away < 0.6) {
      // there, but still out of arm's reach: a step closer
      const l = dist(q.p, here) || 1,
        x = here.x + ((q.p.x - here.x) / l) * 0.6,
        y = here.y + ((q.p.y - here.y) / l) * 0.6;
      if (this.shut[tile(x, y)] === 0) this._aim(i, x, y, true);
      else {
        this._stop(i, STAND);
        this._stuck(i);
      }
      return;
    }
    if (away > 3) this._route(i, p, true);
    else this._aim(i, p.x, p.y, true);
    this._stuck_carry(i);
  }

  // Bundles for the moat: fetch, carry, throw.
  _bundle(i, g, o) {
    const path = g.plan.path,
      total = o.tiles.length + o.side.length,
      { job } = this;
    if (o.k >= total) {
      job[i] = 0;
      return;
    }
    if (job[i] === 1) {
      if (this._route(i, path[Math.max(o.stage, o.i0 - 8)], true, 1.8)) {
        job[i] = 2;
        this._routes[i] = null;
      }
      return;
    }
    const c = o.k < o.tiles.length ? o.tiles[o.k] : o.side[o.k - o.tiles.length],
      gx = tx_(c),
      gy = ty_(c);
    if (Math.hypot(this.px[i] - gx, this.py[i] - gy) < 1.75) {
      this._stop(i, FILL);
      this.face[i] = Math.atan2(gx - this.px[i], gy - this.py[i]);
      if (this.t < this.cool[i]) return;
      if (job[i] === 3) {
        job[i] = 1;
        g.prog = this.t;
        o.prog += this.u_fill[this.kind[i]] > 0 ? 1.2 : 0.4;
        this.events.push({ e: 'splash', p: V(gx, gy) });
        if (o.prog >= (o.k < o.tiles.length ? 8 : 5)) this._fill_tile(o, c);
      } else {
        job[i] = 3;
        this.cool[i] = this.t + 1;
      }
      return;
    }
    if (job[i] === 3) job[i] = 2;
    let e = path[o.i0 + Math.min(o.k, o.tiles.length)];
    if (o.k >= o.tiles.length) e = path[o.i0 + 1 + Math.min(o.k - o.tiles.length, o.tiles.length - 1)];
    if (this.shut[tile(e.x, e.y)] !== 0) e = path[o.i0];
    this._route(i, e, false, 0.5);
    if (this.act[i] === WALK) this.act[i] = CARRY;
    this._stuck_carry(i);
  }
  _fill_tile(o, c) {
    o.prog = 0;
    o.k++;
    if (this.w.ground[c] === G.MOAT) {
      this.w.ground[c] = G.FILLED;
      this.w.ground_rev++;
    }
    this._tile(c);
    if (o.k >= o.tiles.length + o.side.length) o.done = true;
    if (o.k === o.tiles.length)
      this.broke.push({
        what: `${o.tiles.length} ${o.tiles.length === 1 ? 'tile' : 'tiles'} of moat`,
        how: 'filled with bundles',
        p: V(tx_(c), ty_(c)),
        t: this.t,
        id: 0,
      });
  }

  _to_ladder(i, g, o) {
    if (this.u_low[this.kind[i]]) return false;
    const { px, py } = this;
    let best = null,
      bd = Infinity;
    for (const e of this.engines) {
      if (e.state !== 'up' || !this._same_wall(e.target, o.pid) || this.groups[e.group].at !== g.at || this.w.pieces.get(e.target).dead) continue;
      const d = Math.abs(e.spot.x - px[i]) + Math.abs(e.spot.y - py[i]) + ((i * 7 + e.id * 13) % 5);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (!best) return false;
    if (!this._joined(V(px[i], py[i]), best.spot)) {
      // on the other side already?
      const to = g.plan.path[o.i1];
      if (!this._joined(V(px[i], py[i]), to)) return false;
      this.ob[i]++;
      this.wi[i] = o.i1;
      this._routes[i] = null;
      return true;
    }
    const q = this.w.pieces.get(best.target),
      b = best.spot,
      away = Math.hypot(px[i] - b.x, py[i] - b.y);
    if (away < 1) {
      if (this.t >= best.t0 && this._foes_on(q.id) < Math.max(4, Math.floor(q.w * 1.8))) {
        best.t0 = this.t + (best.kind === 'tower' ? 0.55 : 1);
        const s = q.side(),
          k = this.R(-0.4, 0.4);
        this._go_climb(i, V(best.top.x + s.x * k, best.top.y + s.y * k), this.w.height(q.p) + q.h, q.id, M.TOP, best.kind === 'tower' ? 1.5 : 1.15);
        g.prog = this.t;
      } else this._stop(i, STAND);
      return true;
    }
    const l = dist(b, best.top) || 1,
      k = 0.5 + 0.35 * (this.slot[i] % 4);
    let line = V(b.x + ((b.x - best.top.x) / l) * k, b.y + ((b.y - best.top.y) / l) * k);
    if ((away < 3 && this.t >= best.t0 - 0.4) || this.shut[tile(line.x, line.y)] !== 0) line = b;
    if (this._route(i, line, true, 0.5)) this._stop(i, STAND);
    this._stuck_carry(i);
    return true;
  }
  _same_wall(a, b) {
    if (a === b) return true;
    const p = this.w.pieces.get(a),
      q = this.w.pieces.get(b);
    return !!p && !!q && dist(p.p, q.p) < 7;
  }

  _on_top(i, g) {
    const q = this.w.pieces.get(this.at[i]),
      obs = g.plan.obs,
      { ob } = this;
    if (this._fight(i, 6, true)) {
      g.prog = this.t;
      this.stk[i] = 0;
      return;
    }
    this.stk[i] += 0.25;
    if (this.stk[i] < 0.7) return;
    // down on the inside, at the foot the plan leads to
    let land = null;
    const o = obs[ob[i]];
    if (o && o.pid > 0 && this._same_wall(o.pid, q.id) && q.kind === 'wall') {
      const to = g.plan.path[o.i1],
        f = q.f(),
        s = q.side(),
        k = (to.x - q.p.x) * f.x + (to.y - q.p.y) * f.y < 0 ? -1 : 1,
        r = (q.d / 2 + 0.8) * k,
        a = this.R(-0.35, 0.35) * q.w;
      const c = V(q.p.x + f.x * r + s.x * a, q.p.y + f.y * r + s.y * a);
      land = this.shut[tile(c.x, c.y)] === 0 ? c : this.shut[tile(to.x, to.y)] === 0 ? to : null;
      if (land) {
        this.wi[i] = o.i1;
        ob[i]++;
      }
    }
    land = land || this.foot_in(q.id) || this._free_near(q.p);
    this._go_climb(i, land, this.w.height(land), 0, M.GROUP, 1.4);
    g.prog = this.t;
  }

  _flee(i) {
    const { px, py, lx, stk } = this;
    if (this.at[i] > 0) {
      const q = this.w.pieces.get(this.at[i]),
        f = q.f(),
        r = q.d / 2 + 0.8,
        c = V(q.p.x + f.x * r, q.p.y + f.y * r);
      const land = this.shut[tile(c.x, c.y)] === 0 ? c : this.foot_in(q.id) || this._free_near(q.p);
      this._go_climb(i, land, this.w.height(land), 0, M.FLEE, 2);
      return;
    }
    if (stk[i] >= 0) {
      stk[i] = -1;
      lx[i] = this.t;
    } // when the running began
    const g = this.groups[this.group[i]],
      since = this.t - lx[i];
    if (Math.max(Math.abs(px[i]), Math.abs(py[i])) > 57 || since > 60 || Math.hypot(px[i] - g.home.x, py[i] - g.home.y) < 3) {
      this._leave(i);
      return;
    }
    this._no_way = false;
    this._route(i, g.home, true, 2.5);
    if (this._no_way) {
      this._no_way = false;
      this._stop(i, STAND);
      if (since > 8) {
        this.kills.captured = (this.kills.captured || 0) + 1;
        this._leave(i);
        return;
      }
    }
    this.act[i] = FLEE;
  }
  _leave(i) {
    this.act[i] = GONE;
    this.act_t[i] = this.t;
    this.go[i] = 0;
    this._routes[i] = null;
    this._dirty = true;
  }

  _bow(i, g) {
    if (this._fight(i, 1.7, true) || this._shoot_bow(i)) return;
    // stand where the walls by the main way in are in reach
    const path = g.plan.path,
      obs = g.plan.obs;
    let k = path.length - 1;
    for (const o of obs) {
      k = o.i0;
      if (!o.done) break;
    }
    k = clamp(k - 7 + g.stuck * 3, 0, obs.length && !obs[0].done ? obs[0].i0 : path.length - 1);
    if (this.wi[i] < k - 1) {
      this._follow(i, path, k);
      return;
    }
    const c = path[k],
      a = path[Math.min(k + 3, path.length - 1)],
      b = path[Math.max(0, k - 3)],
      l = Math.hypot(a.x - b.x, a.y - b.y) || 1,
      dx = (a.x - b.x) / l,
      dy = (a.y - b.y) / l;
    const s = ((this.slot[i] % 9) - 4) * 1.1,
      r = ((this.slot[i] / 9) | 0) * 1.1;
    let p = V(c.x - dy * s - dx * r, c.y + dx * s - dy * r);
    if (this.shut[tile(p.x, p.y)] !== 0) p = this._free_near(c);
    if (this._route(i, p, false, 0.8)) this._stop(i, STAND);
    else if (g.state === 'march') g.state = 'work';
  }

  _shoot_bow(i) {
    const { act, cool, px, py, pz, at, t } = this;
    if (act[i] === SHOOT && t < cool[i] - 1.4) return true;
    if (t < cool[i]) return act[i] === SHOOT && t - this.seen_t[i] < 3;
    if (t < this.look_t[i]) return false;
    const r = this.reach_of(this.u_range[this.kind[i]], 0, true);
    let best = -1,
      bd = r * r;
    for (const j of this.own) {
      if (act[j] >= DIE) continue;
      const d = ((px[j] - px[i]) ** 2 + (py[j] - py[i]) ** 2) * (1 + ((i * 31 + j * 17) % 10) * 0.06);
      if (d < bd && this._sees(px[i], py[i], pz[i], px[j], py[j], pz[j])) {
        bd = d;
        best = j;
      }
    }
    if (best < 0) {
      this.look_t[i] = t + 0.8;
      return false;
    }
    cool[i] = t + this.u_every[this.kind[i]] * this.R(0.9, 1.15);
    this.seen_t[i] = t;
    this._stop(i, SHOOT);
    this.act_t[i] = t;
    const on = at[best];
    this._arrow(i, best, this.u_dmg[this.kind[i]], this.cov[best] * (on > 0 && this._burnt.has(on) ? 0.35 : 1));
    this.groups[this.group[i]].prog = t;
    // now and then a fire arrow takes a wooden roof
    if (on > 0 && !this.rain && !this._burnt.has(on) && this.rnd() < 0.008) {
      const q = this.w.pieces.get(on);
      if (q.kind === 'wall' ? Defs.TOP[q.top].burns : q.kind === 'tower' && Defs.ROOF[q.roof].burns) {
        this._burnt.add(q.id);
        this._fire(V(px[best], py[best]), 1.6, 9, 4, 'theirs', 0, q.id);
        this.broke.push({ what: 'the wooden roof on ' + this.boss.say(q), how: 'fire arrows', p: q.p, t, id: q.id, roof: true });
      }
    }
    return true;
  }

  _arrow(i, j, dmg, cover) {
    const { px, py, pz, at } = this,
      d = Math.hypot(px[j] - px[i], py[j] - py[i]);
    const up = this.team[i] === 0 && at[i] > 0 ? Math.min(0.65, Math.max(0, this.w.pieces.get(at[i]).h - 2.6) * 0.1) : 0; // from high up far shots are easier
    let chance = (0.87 - 0.022 * d * (1 - up)) * (1 - cover);
    if (this.go[j] === 2) chance *= 0.85;
    if (this.rain) chance *= 0.85;
    if (this.night && !this.lit[tile(px[j], py[j])]) chance *= 0.8;
    if (this.team[i] === 0) {
      // men right under your own wall are hard to hit from it; a wooden gallery looks straight down
      if (at[i] > 0 && d < 2.6 && this.w.pieces.get(at[i]).roof !== 'hoarding') chance *= 0.45;
      for (const e of this.engines)
        if (e.state !== 'dead') {
          if (e.kind === 'shield' && Math.abs(e.p.x - px[j]) + Math.abs(e.p.y - py[j]) < 3.4) {
            chance *= 0.3;
            break;
          }
          if ((e.kind === 'ram' || e.kind === 'tower') && this.eng[j] === e.id) {
            chance *= 0.45;
            break;
          }
        }
    }
    this.face[i] = Math.atan2(px[j] - px[i], py[j] - py[i]);
    const hit = this.rnd() < chance,
      m = hit ? 0 : 1.1;
    this._shot({
      kind: 'arrow',
      from: { x: px[i], y: pz[i] + 0.6, z: py[i] },
      to: { x: px[j] + this.R(-m, m), y: pz[j] + (hit ? 0.5 : 0.1), z: py[j] + this.R(-m, m) },
      t0: this.t,
      t1: this.t + 0.25 + d / 17,
      arc: 0.4 + d * 0.09,
      i: hit ? j : -1,
      who: i,
      dmg: dmg * this.R(0.8, 1.2) * (1 - this.u_arm[this.kind[j]]),
      by: this.team[i] ? 'theirs' : 'arrows',
      pid: at[i],
      team: this.team[i],
    });
  }
  _shot(s) {
    this.shots.push(s);
    this.events.push({ e: 'shot', kind: s.kind, p: V(s.from.x, s.from.z), y: s.from.y });
  }

  // ================================================================ groups

  _group_tick(g) {
    const { act, px, py, mode, t, job } = this,
      men = [],
      pl = g.plan;
    let x = 0,
      y = 0,
      lag = 0;
    for (const i of g.men) {
      if (act[i] >= DIE) continue;
      men.push(i);
      x += px[i];
      y += py[i];
      if (mode[i] === M.GROUP) lag += Math.hypot(g.p.x - px[i], g.p.y - py[i]);
    }
    g.men = men;
    g.alive = men.length;
    if (!g.alive || g.state === 'rout') return;
    if (g.led && g.leader >= 0 && act[g.leader] >= DIE) {
      const red = this.kind[g.leader] === REDLORD;
      g.leader = -1;
      g.led = false;
      for (const o of this.groups) if (o.at === g.at || red) o.nerve -= 0.22;
      this.events.push({ e: 'leader', p: V(g.p.x, g.p.y), red });
    }
    if (g.alive / Math.max(1, g.start) < clamp(0.56 - 0.42 * g.nerve, 0.08, 0.6) || t > LIMIT) {
      this._rout(g);
      return;
    }
    if (g.state === 'march') {
      const last = pl.path.length - 1,
        danger = this.boss.danger[tile(g.p.x, g.p.y)];
      let stop = pl.obs.length ? pl.obs[0].stage : Math.max(0, last - 14);
      if (g.role === 'throwers') stop = Math.max(0, stop - 6);
      if (t < 10)
        g.prog = t; // drums first: they form up and let you look at them
      else if (lag / g.alive < g.wide * 1.1 + 2 || t - g.prog > 6) {
        g.s = Math.min(g.s + g.speed * this._pace(danger) * Math.max(0.4, this.foot[tile(g.p.x, g.p.y)]) * (danger > 4 ? 1.25 : 1), stop);
        g.prog = t;
      }
      const k = Math.min(Math.floor(g.s), last),
        a = pl.path[k],
        b = pl.path[Math.min(k + 1, last)],
        f = g.s - Math.floor(g.s);
      g.p = V(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
      const c = pl.path[Math.min(k + 5, last)],
        dx = c.x - g.p.x,
        dy = c.y - g.p.y,
        l = Math.hypot(dx, dy);
      if (l > 0.5) {
        const ux = g.dir.x * 0.7 + (dx / l) * 0.3,
          uy = g.dir.y * 0.7 + (dy / l) * 0.3,
          m = Math.hypot(ux, uy) || 1;
        g.dir = V(ux / m, uy / m);
      }
      for (const i of men) if (mode[i] === M.GROUP) this.wi[i] = Math.max(this.wi[i], k - 4);
      if (k >= stop) {
        g.state = 'work';
        g.prog = t;
        this.events.push({ e: 'horn', p: V(g.p.x, g.p.y) });
      }
    } else g.p = V(x / g.alive, y / g.alive);
    if (g.role === 'throwers') {
      if (g.state === 'march' || t - g.prog < 25) return;
      g.prog = t;
      if (++g.stuck > 2) {
        for (const e of this.engines) if (e.group === g.id && e.state !== 'dead') this._disband(e, g);
        return;
      }
      for (const e of this.engines)
        if (e.group === g.id) {
          e.target = 0;
          e.wi = 0;
        }
      this._rethink(g, 'new');
      return;
    }
    if (g.role === 'foot') {
      // hands for bundles
      const at = pl.obs.findIndex((o) => !o.done || (o.how === 'fill' && o.k < o.tiles.length + o.side.length)),
        first = pl.obs[at];
      if (first && first.how === 'fill' && g.state !== 'march') {
        let have = 0;
        for (const i of men) if (job[i] > 0) have++;
        const want = Math.min(14, Math.max(3, Math.floor((g.alive * 2) / 3)));
        for (const dig of [true, false])
          for (const i of men) {
            if (have >= want) break;
            if (job[i] === 0 && mode[i] === M.GROUP && this.ob[i] === at && this.u_fill[this.kind[i]] > 0 === dig && this.kind[i] !== REDLORD) {
              job[i] = 1;
              have++;
            }
          }
      } else for (const i of men) job[i] = 0;
    }
    if (g.follow && g.follow.alive && g.follow.plan === pl) g.prog = Math.max(g.prog, g.follow.prog);
    // second thoughts
    if (g.role === 'archers') {
      if (t - g.prog > 14) {
        g.stuck++;
        g.prog = t;
      }
      if (!g.follow || !g.follow.alive || g.follow.state === 'rout')
        g.follow = this.groups.find((o) => o.at === g.at && o.role === 'foot' && o.alive > 0 && o.state !== 'rout') || null;
      if (!g.follow || g.stuck > 7) {
        g.kind = g.role = 'foot';
        g.follow = null;
        g.start = g.alive;
        this._rethink(g, 'new');
      } else if (g.follow.plan !== g.plan) this._rethink(g, 'new');
      return;
    }
    if (g.state === 'march') return;
    if (t - g.prog > 20) this._rethink(g, 'stuck');
    else if (t - g.thought > 9 + (g.id % 4)) this._rethink(g, 'look');
  }

  _pace(danger) {
    return danger > 1 ? 0.43 : 0.29;
  }
  _rout(g) {
    g.state = 'rout';
    if (!g.plan.res) g.plan.res = 'broken and driven off';
    this.events.push({ e: 'rout', p: V(g.p.x, g.p.y), group: g.id, team: g.side });
    for (const i of g.men) {
      if (this.act[i] >= DIE) continue;
      if (this.mode[i] !== M.CLIMB) this.mode[i] = M.FLEE;
      else this.cnext[i] = M.FLEE;
      this.stk[i] = 0;
      this.eng[i] = -1;
      this.job[i] = 0;
      this._routes[i] = null;
    }
    for (const o of this.groups) if (o.at === g.at && o !== g) o.nerve -= 0.05;
  }

  _judge() {
    if (this.keep.hp <= 0) {
      this.over = 'taken';
      for (const g of this.groups) if (!g.plan.res) g.plan.res = 'it worked';
      return;
    }
    let left = 0,
      running = 0;
    for (const i of this.live)
      if (this.team[i] === 1 && this.act[i] < DIE) {
        if (this.mode[i] === M.FLEE || (this.mode[i] === M.CLIMB && this.cnext[i] === M.FLEE)) running++;
        else left++;
      }
    if (left === 0) {
      if (!this._calm) this._calm = this.t;
      if (running === 0 || this.t - this._calm > 12) this.over = 'held';
    } else if (left < this._first * 0.17 || this.t > LIMIT) for (const g of this.groups) if (g.state !== 'rout' && g.alive > 0) this._rout(g);
  }

  // ================================================================ engines

  _crew(i) {
    const e = this.engines[this.eng[i]],
      { px, py } = this;
    if (!e || e.state === 'dead' || e.state === 'up') {
      this._free_crew(i);
      return;
    }
    const k = Math.max(0, e.hands.indexOf(i)),
      fx = Math.sin(e.angle),
      fy = Math.cos(e.angle),
      row = k >> 1,
      sd = k % 2 ? -1 : 1;
    let s, f; // aside and ahead of the engine's middle
    if (e.kind === 'ladder') {
      s = 0.35 * sd;
      f = -row;
    } else if (e.kind === 'thrower' || e.kind === 'shield') {
      s = 0.6 * sd;
      f = -0.9 - row * 0.7;
    } else {
      s = (e.kind === 'tower' ? 1.2 : 0.75) * sd;
      f = 0.7 - row * 0.8;
    }
    let x = e.p.x + fy * s + fx * f,
      y = e.p.y - fx * s + fy * f;
    if (this.shut[tile(x, y)] !== 0) {
      x = e.p.x;
      y = e.p.y;
    }
    const d = Math.hypot(x - px[i], y - py[i]);
    if (d > 4 || (d > 1.5 && !this._dry(px[i], py[i], x, y))) {
      this._route(i, this._free_near(e.p), true);
      return;
    }
    this._routes[i] = null;
    if (d < 0.35) {
      this._stop(i, e.state === 'move' && e.crew ? (e.kind === 'ladder' ? CARRY : PUSH) : e.state === 'work' ? PUSH : STAND);
      this.face[i] = e.angle;
      return;
    }
    this._aim(i, x, y, d > 1.2);
    if (e.state === 'move' && d < 1.4) this.act[i] = e.kind === 'ladder' ? CARRY : PUSH;
  }
  _free_crew(i) {
    const pl = this.groups[this.group[i]].plan;
    this.mode[i] = M.GROUP;
    this.eng[i] = -1;
    this._routes[i] = null;
    this.wi[i] = this._nearest(pl.path, this.px[i], this.py[i]);
    this.ob[i] = 0;
    this._skip(i, pl);
  }

  _engines() {
    for (const e of this.engines) if (e.state !== 'dead') this._engine_step(e, this.groups[e.group]);
  }
  _engine_step(e, g) {
    const { act, eng, mode, px, py, tick } = this;
    {
      if ((tick + e.id * 3) % 10 === 0) {
        e.hands = e.hands.filter((i) => act[i] < DIE && eng[i] === e.id && mode[i] === M.CREW);
        if (g.state === 'rout' || !g.alive) {
          this._engine_dead(e, false, true);
          return;
        }
        if (e.state !== 'up' && e.hands.length < e.need && e.idle !== g.plan) this._recruit(e, g);
        e.crew = 0;
        for (const i of e.hands) if (Math.abs(px[i] - e.p.x) + Math.abs(py[i] - e.p.y) < 4) e.crew++;
      }
      if (e.state === 'up') {
        this._ladder_up(e);
        return;
      }
      if (!e.crew) return;
      if (e.kind === 'thrower') this._thrower(e, g);
      else if (e.kind === 'shield') this._shield(e, g);
      else this._push(e, g);
    }
  }
  _recruit(e, g) {
    const { px, py, kind } = this,
      start = this.t < 3;
    for (let more = start ? e.need - e.hands.length : 1; more > 0; more--) {
      let best = -1,
        bd = Infinity;
      for (const i of g.men) {
        if (this.act[i] >= DIE || this.mode[i] !== M.GROUP || this.job[i] > 0 || this.ob[i] > 0 || kind[i] === REDLORD) continue;
        const d =
          Math.abs(px[i] - e.p.x) + Math.abs(py[i] - e.p.y) - (kind[i] === CREW ? 40 : 0) + (kind[i] === CAPTAIN || kind[i] === DIGGER ? 30 : 0);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best < 0) return;
      this.mode[best] = M.CREW;
      this.eng[best] = e.id;
      this._routes[best] = null;
      e.hands.push(best);
    }
  }

  _roll(e, p, sp) {
    const dx = p.x - e.p.x,
      dy = p.y - e.p.y,
      d = Math.hypot(dx, dy);
    if (d < 0.05) return;
    const c = tile(e.p.x, e.p.y),
      big = e.kind !== 'ladder' && e.kind !== 'shield',
      f = (big ? this.heavy : this.foot)[c] || 0.4;
    if (big && f <= 0.3) {
      // deep mud: now and then it sticks and must be dug out
      if (e.state === 'stuck') {
        if (this.t < e.t0) return;
        e.state = 'move';
      } else if (this.rnd() < 0.004) {
        e.state = 'stuck';
        e.t0 = this.t + this.R(3, 8);
        this.events.push({ e: 'stuck', p: V(e.p.x, e.p.y), id: e.id });
        return;
      }
    } else if (e.state === 'stuck') e.state = 'move';
    const v = Math.min(sp * f * DT * clamp(e.crew / e.need, 0.25, 1), d);
    let x = e.p.x + (dx / d) * v,
      y = e.p.y + (dy / d) * v;
    const c2 = tile(x, y);
    if (this.shut[c2] !== 0 && c2 !== c) {
      // slide along what stands there
      if (this.shut[c] !== 0) {
        const q = this._free_near(e.p);
        x = e.p.x + (q.x - e.p.x) * 0.2;
        y = e.p.y + (q.y - e.p.y) * 0.2;
      } else if (Math.abs(dx) > 0.02 && this.shut[tile(x, e.p.y)] === 0) {
        x = e.p.x + Math.sign(dx) * Math.min(v, Math.abs(dx));
        y = e.p.y;
        if (this.shut[tile(x, y)]) return;
      } else if (Math.abs(dy) > 0.02 && this.shut[tile(e.p.x, y)] === 0) {
        x = e.p.x;
        y = e.p.y + Math.sign(dy) * Math.min(v, Math.abs(dy));
        if (this.shut[tile(x, y)]) return;
      } else return;
    }
    e.p = V(x, y);
    e.y = this._h(x, y);
    const a = Math.atan2(dx, dy) - e.angle;
    e.angle += Math.atan2(Math.sin(a), Math.cos(a)) * 0.08;
  }

  // Rams, ladders and siege towers.
  _push(e, g) {
    const pl = g.plan,
      path = pl.path,
      pieces = this.w.pieces;
    if (!path.length) {
      // the men stand where they were going: no way is left to roll
      if (e.kind === 'ram' && this.keep && !this.keep.dead && this.keep.dist(e.p) <= e.def.range + 0.9) this._ram(e, g, this.keep);
      else e.state = 'wait';
      return;
    }
    let o = null,
      free = true,
      end = path.length - 1;
    for (const q of pl.obs) {
      if (q.pid > 0 && pieces.get(q.pid).dead) q.done = true;
      if (q.done) continue;
      if (q.how === e.kind || (e.kind === 'ram' && q.pid > 0 && pieces.get(q.pid).kind !== 'house')) {
        o = q;
        end = q.i0;
      } else {
        free = false;
        end = Math.max(0, q.stage - 1);
      }
      break;
    }
    if (free && !o && e.kind !== 'ram') end = Math.max(0, path.length - 7);
    if (o && e.kind === 'ram' && e.wi > end) e.wi = end; // a new way in: not on to a point behind the door that is still shut
    if (g.state === 'march' && e.wi > g.s + 1) return; // not ahead of the block
    while (e.wi < end && dist(e.p, path[e.wi]) < 0.5) e.wi++;
    if (e.kind !== 'ram' && !pl.obs.some((q) => q.how === e.kind)) {
      // no use for it on this way
      e.state = 'wait';
      for (const i of e.hands) if (this.eng[i] === e.id && this.mode[i] === M.CREW) this._free_crew(i);
      e.hands = [];
      e.idle = pl;
      return;
    }
    if (o && e.kind !== 'ram' && e.wi >= end - 3) {
      this._set_ladder(e, o, g);
      return;
    }
    const goal = path[Math.min(e.wi, path.length - 1)],
      hit = o ? pieces.get(o.pid) : e.kind === 'ram' && free ? this.keep : null;
    if (hit && e.kind === 'ram' && e.wi >= end - 2 && (hit.dist(e.p) <= e.def.range + 0.9 || dist(e.p, goal) < 0.3)) {
      this._ram(e, g, hit);
      return;
    }
    if (!hit && dist(e.p, goal) < 0.5) {
      e.state = 'wait';
      return;
    }
    if (e.state !== 'stuck') e.state = 'move';
    this._drive(e, goal, e.def.speed);
    if (this.t - e.still < 3 && g.state !== 'march') g.prog = this.t;
  }
  // Rolls toward a point, round whatever is between when the straight line is shut.
  _drive(e, goal, sp) {
    if ((this.tick + e.id) % 20 === 0) {
      const at = e.last || e.p;
      if (dist(at, e.p) > 0.15 || e.state === 'stuck' || e.still === undefined) e.still = this.t;
      e.last = e.p;
    }
    let to = goal;
    if (dist(e.p, goal) > 1.6 && !this._dry(e.p.x, e.p.y, goal.x, goal.y)) {
      if (!e.round || dist(e.round.to, goal) > 1.5) {
        const path = this.way(this._free_near(e.p), this.shut[tile(goal.x, goal.y)] ? this._free_near(goal) : goal, false);
        e.round = path ? { path, k: 0, to: goal } : null;
      }
      if (e.round) {
        const r = e.round;
        while (r.k < r.path.length - 1 && dist(e.p, r.path[r.k]) < 0.5) r.k++;
        to = r.path[r.k];
      }
    } else e.round = null;
    this._roll(e, to, sp);
  }
  _ram(e, g, q) {
    e.state = 'work';
    e.target = q.id;
    const a = Math.atan2(q.p.x - e.p.x, q.p.y - e.p.y) - e.angle;
    e.angle += Math.atan2(Math.sin(a), Math.cos(a)) * 0.1;
    if (this.t < e.t0) return;
    e.t0 = this.t + e.def.every;
    g.prog = this.t;
    this._strike_piece(q, e.def.dmg * clamp(e.crew / e.need, 0.3, 1) * this.soft(q, 'ram'), 'ram', e.p);
  }

  // Finds a free stretch of wall near the plan's crossing, goes there and goes up.
  _set_ladder(e, o, g) {
    const q0 = this.w.pieces.get(o.pid),
      mid = g.plan.path[o.i0],
      ladder = e.kind === 'ladder';
    if (!e.spot) {
      if (e.reach < q0.h) {
        e.state = 'wait';
        return;
      }
      const gap = ladder ? 1.4 : 3,
        off = ladder ? 0.55 : 1.3,
        sd = q0.side();
      for (let x = 0; x < 24 && !e.spot; x++) {
        const k = o.spots + x,
          along = ((k + 1) >> 1) * gap * (k % 2 ? -1 : 1),
          c = V(mid.x + sd.x * along, mid.y + sd.y * along);
        let q = q0;
        if (Math.abs((c.x - q.p.x) * sd.x + (c.y - q.p.y) * sd.y) > q.w / 2 - 0.3) {
          // beyond the end of this length: the next one, if it can be climbed
          q = null;
          for (const z of this.w.pieces.values())
            if (z.kind === 'wall' && !z.dead && z !== q0 && z.h <= e.reach && dist(z.p, c) < z.w) {
              const s = z.side();
              if (Math.abs((c.x - z.p.x) * s.x + (c.y - z.p.y) * s.y) < z.w / 2 - 0.3 && z.dist(c) < 2.5) {
                q = z;
                break;
              }
            }
          if (!q) continue;
        }
        const on = closest(c, q.a, q.b),
          f = q.f(),
          way = (c.x - q.p.x) * f.x + (c.y - q.p.y) * f.y > 0 ? 1 : -1;
        let r = q.d / 2 + off,
          b = V(on.x + f.x * way * r, on.y + f.y * way * r);
        for (let k2 = 0; this.shut[tile(b.x, b.y)] !== 0 && k2 < 6; k2++) {
          r += 0.25;
          b = V(on.x + f.x * way * r, on.y + f.y * way * r);
        }
        if (this.shut[tile(b.x, b.y)] !== 0 || r > 2.7 || !this._dry(mid.x, mid.y, b.x, b.y)) continue;
        e.spot = b;
        e.top = on;
        e.target = q.id;
        o.spots = k + 1;
      }
      if (!e.spot) {
        o.spots = 0;
        e.state = 'wait';
        return;
      }
      e.born = 0;
    }
    if (dist(e.p, e.spot) > 0.4) {
      if (e.state !== 'stuck') e.state = 'move';
      const b = e.p;
      this._drive(e, e.spot, e.def.speed);
      if (dist(e.p, b) < 0.002 && e.state === 'move') e.born += DT;
      else g.prog = this.t;
      if (e.born > 3) {
        e.p = V(e.p.x, e.p.y);
        e.spot = null;
        e.born = 0;
        o.spots++;
      }
      return;
    }
    if (e.state !== 'raise') {
      e.state = 'raise';
      e.t0 = this.t + 2.5;
      e.angle = Math.atan2(e.top.x - e.p.x, e.top.y - e.p.y);
      g.prog = this.t;
    } else if (this.t >= e.t0) {
      e.state = 'up';
      e.t0 = this.t;
      e.p = e.spot;
      g.prog = this.t;
      this.events.push({ e: ladder ? 'ladder_up' : 'tower_up', p: V(e.p.x, e.p.y), id: e.id });
    }
  }

  _ladder_up(e) {
    if ((this.tick + e.id) % 10 !== 0) return;
    const q = this.w.pieces.get(e.target),
      { px, py, pz } = this;
    if (q.dead) {
      this._engine_dead(e, false);
      return;
    }
    if (e.kind === 'tower' || this._foes_on(q.id) > 0) return;
    // men at the top with nobody to fight push it away
    for (const i of this.own)
      if (this.at[i] === q.id && this.act[i] < DIE && Math.hypot(px[i] - e.top.x, py[i] - e.top.y) < 1.3) {
        e.hp -= this.kind[i] === SPEAR ? 6 : 3;
        if (this.act[i] === STAND) this._stop(i, PUSH);
      }
    if (e.hp > 0) return;
    this.events.push({ e: 'ladder_down', p: V(e.p.x, e.p.y), id: e.id });
    for (const i of this.live)
      if (
        this.mode[i] === M.CLIMB &&
        this.team[i] === 1 &&
        this.cat[i] === q.id &&
        this.act[i] < DIE &&
        Math.hypot(px[i] - e.spot.x, py[i] - e.spot.y) < 1.6
      ) {
        const h = pz[i] - this._h(e.spot.x, e.spot.y);
        this.mode[i] = this.cnext[i] === M.FLEE ? M.FLEE : M.GROUP;
        this.at[i] = 0;
        px[i] = e.spot.x;
        py[i] = e.spot.y;
        pz[i] = this.gz[i] = this._h(px[i], py[i]);
        this.go[i] = 0;
        this.hurt(i, Math.max(0, h) * 16, 'falls', q.id);
      }
    if (--e.lives <= 0) this._engine_dead(e, false);
    else {
      e.state = 'down';
      e.hp = e.hp_max;
      e.crew = 0;
    }
  }

  // Big shields go in front of the bowmen, toward the castle.
  _shield(e, g) {
    if ((this.tick + e.id * 3) % 10 === 0 || !e.spot) {
      let x = 0,
        y = 0,
        m = 0,
        k = 0;
      for (const o of this.engines) {
        if (o === e) break;
        if (o.kind === 'shield' && o.group === e.group) k++;
      }
      for (const i of g.men)
        if (this.act[i] < DIE && this.mode[i] !== M.CREW) {
          x += this.px[i];
          y += this.py[i];
          m++;
        }
      if (!m) return;
      x /= m;
      y /= m;
      const l = Math.hypot(this.keep.p.x - x, this.keep.p.y - y) || 1,
        fx = (this.keep.p.x - x) / l,
        fy = (this.keep.p.y - y) / l,
        s = ((k + 1) >> 1) * 2.6 * (k % 2 ? -1 : 1);
      e.spot = this._free_near(V(clamp(x + fx * 2.4 - fy * s, -61, 61), clamp(y + fy * 2.4 + fx * s, -61, 61)));
      e.face = Math.atan2(fx, fy);
    }
    if (dist(e.p, e.spot) > 0.5) {
      e.state = 'move';
      this._drive(e, e.spot, 1.7);
    } else e.state = 'wait';
    e.angle = e.face;
  }

  _thrower(e, g) {
    const far = Math.min(e.def.range, this.mist ? 17 : 99),
      pieces = this.w.pieces;
    if ((this.tick + e.id * 3) % 20 === 0 || !e.target) {
      if (e.target && pieces.get(e.target).dead) e.target = 0;
      if (!e.target) e.target = this._stone_target(e, g, far);
    }
    if (!e.target) {
      // nothing left to break: the hands join the others
      e.state = 'wait';
      if (this.t > 30) this._disband(e, g);
      return;
    }
    const q = pieces.get(e.target),
      path = g.plan.path;
    if (q.dist(e.p) > far - 1 && path.length) {
      if (e.wi === 0) e.wi = this._nearest(path, e.p.x, e.p.y);
      e.wi = Math.min(e.wi, path.length - 1);
      while (e.wi < path.length - 1 && dist(e.p, path[e.wi]) < 0.6) e.wi++;
      if (this.shut[tile(path[e.wi].x, path[e.wi].y)] === 0) {
        if (e.state !== 'stuck') e.state = 'move';
        this._drive(e, path[e.wi], e.def.speed * 1.5);
        if (this.t - e.still < 3) g.prog = this.t;
        return;
      }
    }
    e.state = 'work';
    const a = Math.atan2(q.p.x - e.p.x, q.p.y - e.p.y) - e.angle;
    e.angle += Math.atan2(Math.sin(a), Math.cos(a)) * 0.1;
    if (this.t < e.t0) return;
    e.t0 = this.t + e.def.every * this.R(0.9, 1.1) * (e.crew >= 2 ? 1 : 2);
    g.prog = this.t;
    if (g.follow) g.follow.prog = this.t;
    const d = dist(q.p, e.p),
      hit = this.rnd() < 0.8,
      s = q.side(),
      k = this.R(-0.4, 0.4) * q.w,
      m = hit ? 0 : 3,
      p = V(q.p.x + s.x * k + this.R(-m, m), q.p.y + s.y * k + this.R(-m, m));
    this._shot({
      kind: 'stone',
      from: { x: e.p.x, y: e.y + 1.6, z: e.p.y },
      to: { x: p.x, y: this.w.height(p) + (hit ? q.h * this.R(0.5, 1) : 0), z: p.y },
      t0: this.t,
      t1: this.t + 0.8 + d / 14,
      arc: 3 + d * 0.25,
      piece: hit ? q.id : 0,
      dmg: e.def.dmg * this.soft(q, 'stone'),
      team: 1,
    });
  }
  // Its hands join the others.
  _disband(e, g) {
    const to = g.follow;
    if (!to || !to.alive || to.state === 'rout') {
      this._rout(g);
      return;
    }
    for (const i of e.hands)
      if (this.act[i] < DIE) {
        this.group[i] = to.id;
        to.men.push(i);
        to.start++;
        to.alive++;
        this.slot[i] = to.men.length;
        this._free_crew(i);
      }
    g.men = g.men.filter((i) => this.group[i] === g.id);
    g.start = Math.max(1, g.men.length);
    g.alive = g.men.length;
    e.hands = [];
    this._engine_dead(e, false, true);
  }
  _stone_target(e, g, far) {
    const pieces = this.w.pieces;
    for (const o of g.plan.obs)
      if (
        o.pid > 0 &&
        !pieces.get(o.pid).dead &&
        pieces.get(o.pid).kind !== 'house' &&
        !(o.how === 'ladder' && this.engines.some((x) => x.state === 'up' && this._same_wall(x.target, o.pid)))
      )
        return o.pid;
    let best = 0,
      bd = far; // then the weapons that hurt most
    for (const u of this.guns)
      if (!u.dead && u.arm !== 'beacon') {
        const d = dist(e.p, u.p);
        if (d < bd) {
          bd = d;
          best = u.id;
        }
      }
    return best;
  }

  _engine_dead(e, burnt, left = false) {
    e.state = 'dead';
    e.hp = 0;
    e.t0 = this.t;
    const g = this.groups[e.group];
    if (!left) {
      this.events.push({ e: 'engine_down', p: V(e.p.x, e.p.y), id: e.id, kind: e.kind, burnt });
      this.lost_engines[e.kind] = (this.lost_engines[e.kind] || 0) + 1;
    }
    for (const i of e.hands) if (this.act[i] < DIE && this.eng[i] === e.id && this.mode[i] === M.CREW) this._free_crew(i);
    e.hands = [];
    // a plan that hung on it is over
    if (
      left ||
      e.kind === 'thrower' ||
      e.kind === 'shield' ||
      this.engines.some((o) => o.group === e.group && o.kind === e.kind && o.state !== 'dead')
    )
      return;
    if (g.plan.kind === e.kind && g.state !== 'march') g.prog = Math.min(g.prog, this.t - 18);
  }
  hurt_engine(e, dmg, by, fire) {
    if (e.state === 'dead') return;
    e.hp -= dmg * (fire ? e.def.burn : 1);
    if (e.hp <= 0) {
      this.kills_eng[by] = (this.kills_eng[by] || 0) + 1;
      this._engine_dead(e, fire);
    }
  }

  // How many men the figure i stands for. More than one only in the big battles of the full game: see field.js.
  men_in(i) {
    return 1;
  }
  kinds_of() {
    return this.constructor.KINDS;
  }

  // ================================================================ harm

  hurt(i, dmg, by, pid) {
    if (this.act[i] >= DIE) return;
    if (this.team[i]) this.damage[by] = (this.damage[by] || 0) + Math.min(dmg, this.hp[i]);
    this.hp[i] -= dmg;
    if (this.hp[i] > 0) return;
    this.act[i] = DIE;
    this.act_t[i] = this.t;
    this.go[i] = 0;
    this._routes[i] = null;
    this._dirty = true;
    this._dying.push([i, this.t]);
    this.events.push({ e: 'death', p: V(this.px[i], this.py[i]), y: this.pz[i], team: this.team[i], kind: this.kind[i], i });
    if (this.team[i]) {
      const n = this.men_in(i);
      this.kills[by] = (this.kills[by] || 0) + n;
      if (pid > 0) this.kills_by.set(pid, (this.kills_by.get(pid) || 0) + n);
    } else {
      const k = KINDS[this.kind[i]];
      this.losses[k] = (this.losses[k] || 0) + 1;
      for (const s of this._spots) if (s.who === i) s.who = -1;
    }
  }

  _strike_piece(q, dmg, how, from) {
    if (q.dead || q.hp <= 0) return;
    q.hp -= dmg;
    this._hit_t.set(q.id, this.t);
    if (this.t - (this._ev_t.get(q.id) ?? -9) > 0.35) {
      this._ev_t.set(q.id, this.t);
      const p = q.kind === 'keep' ? this.door : how === 'stone' ? from : V((q.p.x + from.x) / 2, (q.p.y + from.y) / 2);
      this.events.push({ e: q.kind === 'gate' ? 'gate_hit' : q.kind === 'keep' ? 'keep_hit' : 'wall_hit', p, id: q.id, by: how, dmg });
    }
    if (q.hp <= 0) this._fall(q, how);
  }

  _fall(q, how) {
    const { at, mode, act, px, py } = this;
    q.hp = 0;
    if (q.kind === 'keep') {
      this.events.push({ e: 'keep', p: this.door });
      return;
    }
    const was = this.boss.say(q);
    q.dead = true;
    q.raised = false;
    this.w.rev++;
    if (q.kind === 'gate')
      for (const t of this.w.bridge_tiles(q)) {
        this._bridge.add(t);
        this._tile(t);
      }
    for (const t of q.tiles()) this._tile(t);
    this._foot.clear();
    for (const u of this.guns)
      if (u.id === q.id) {
        u.dead = true;
        if (u.arm === 'beacon') {
          this.lit.fill(0);
          for (const z of this.guns) if (z.arm === 'beacon' && !z.dead) this._light(z.p, z.range);
        }
      }
    for (const i of this.live)
      if (act[i] < DIE && (at[i] === q.id || (mode[i] === M.CLIMB && this.cat[i] === q.id))) {
        const fled = mode[i] === M.FLEE || (mode[i] === M.CLIMB && this.cnext[i] === M.FLEE);
        at[i] = 0;
        mode[i] = this.team[i] ? (fled ? M.FLEE : M.GROUP) : this.kind[i] === MASON ? M.MASON : M.RES;
        this._put_free(i);
        this.gz[i] = this._h(px[i], py[i]);
        this.go[i] = 0;
        this.cov[i] = 0;
        this.gp[i] = 0;
        act[i] = STAND;
        if (!this.team[i]) this._home(i);
        this.hurt(i, q.h * this.R(3, 14), 'falls', 0);
      }
    for (const s of this._spots) if (s.id === q.id) s.who = -2;
    this.events.push({ e: { wall: 'breach', tower: 'collapse', gate: 'gate_down' }[q.kind] || 'collapse', p: q.p, id: q.id, by: how });
    this.broke.push({ what: was, how: WAY[how] || how, p: q.p, t: this.t, id: q.id });
    for (const g of this.groups) {
      if (!g.alive || g.state === 'rout') continue;
      g.thought = Math.min(g.thought, this.t - 6); // look again soon: there is a new way in
      for (const o of g.plan.obs)
        if (o.pid === q.id) {
          o.done = true;
          g.prog = this.t;
        }
    }
  }

  _fly() {
    const S = this.shots,
      { px, py, at, act } = this;
    for (let k = 0; k < S.length;) {
      const s = S[k];
      if (s.t1 > this.t) {
        k++;
        continue;
      }
      S[k] = S[S.length - 1];
      S.pop();
      const p = V(s.to.x, s.to.z);
      if (s.kind === 'arrow') {
        if (s.i >= 0 && act[s.i] < DIE) {
          this.events.push({ e: 'hit', kind: 'arrow', p, y: s.to.y });
          this._who = s.who ?? -1;
          this.hurt(s.i, s.dmg, s.by, s.pid);
        }
        continue;
      }
      if (s.kind === 'fire') continue;
      this.events.push({ e: s.kind === 'stone' ? 'stone_hit' : 'hit', kind: s.kind, p, y: s.to.y });
      if (s.kind === 'bolt') {
        if (s.eng !== undefined) this.hurt_engine(this.engines[s.eng], s.dmg, 'giant crossbows', false);
        let left = s.pierce;
        const dx = s.to.x - s.from.x,
          dy = s.to.z - s.from.z,
          l = Math.hypot(dx, dy) || 1;
        for (const j of this._around(p, 2.2)) {
          if (left <= 0) break;
          if (at[j] === 0 && Math.abs((px[j] - p.x) * dy - (py[j] - p.y) * dx) / l < 0.7) {
            this.hurt(j, s.dmg * (1 - this.u_arm[this.kind[j]] * 0.4), 'giant crossbows', s.pid);
            left--;
          }
        }
      } else if (s.kind === 'stone' && s.team === 1) {
        const q = this.w.pieces.get(s.piece);
        if (q && !q.dead) {
          this._strike_piece(q, s.dmg, 'stone', p);
          for (const j of this.own) if (at[j] === q.id && act[j] < DIE && Math.hypot(px[j] - p.x, py[j] - p.y) < 1.1) this.hurt(j, 30, 'theirs', 0);
        } else for (const j of this.own) if (at[j] === 0 && act[j] < DIE && Math.hypot(px[j] - p.x, py[j] - p.y) < 1.2) this.hurt(j, 35, 'theirs', 0);
      } else if (s.kind === 'stone') {
        for (const j of this._around(p, s.r))
          if (at[j] === 0) this.hurt(j, s.dmg * (1 - this.u_arm[this.kind[j]] * 0.5) * this.R(0.7, 1.2), 'stone throwers', s.pid);
        for (const e of this.engines) if (dist(e.p, p) < s.r + 0.6) this.hurt_engine(e, s.dmg * (this.hot && e.kind === 'ladder' ? LADDER_BLAST : 1), 'stone throwers', false);
      } else {
        for (const j of this._around(p, s.r)) this.hurt(j, s.dmg * (1 - this.u_arm[this.kind[j]] * 0.4), 'fire pots', s.pid);
        for (const e of this.engines) if (dist(e.p, p) < s.r + 0.9) this.hurt_engine(e, s.dmg, 'fire pots', true);
        this._fire(p, s.r, 4, this.rain ? 2 : 5, 'fire pots', s.pid, 0);
      }
    }
  }
  // Attackers within r of p.
  _around(p, r) {
    const out = [],
      h = this._head[1],
      { px, py, act, _nxt } = this;
    const x0 = Math.max(0, (p.x + HALF - r) >> 1),
      x1 = Math.min(GN - 1, (p.x + HALF + r) >> 1),
      y0 = Math.max(0, (p.y + HALF - r) >> 1),
      y1 = Math.min(GN - 1, (p.y + HALF + r) >> 1);
    for (let gy = y0; gy <= y1; gy++)
      for (let gx = x0; gx <= x1; gx++)
        for (let j = h[gy * GN + gx]; j >= 0; j = _nxt[j]) if (act[j] < DIE && (px[j] - p.x) ** 2 + (py[j] - p.y) ** 2 < r * r) out.push(j);
    return out;
  }
  _fire(p, r, dps, secs, by, pid, on) {
    if (this._wells.some((q) => (!q.place || !q.dead) && dist(q.p, p) < benefit(q, 'radius'))) secs *= 0.5;
    this.fires.push({ p, r, until: this.t + secs, dps, by, pid, on, y: this.w.height(p) + (on ? this.w.pieces.get(on).h : 0) });
  }

  // ================================================================ traps and fires

  _ground_things() {
    const { at, mode, kind, u_arm, px, py, act } = this;
    this.slow.fill(1);
    for (const q of this.traps) {
      if (q.state === 'gone') continue;
      if (q.state === 'burning') {
        if (this.t > q.until) q.state = 'gone';
        continue;
      }
      const inn = this._around(q.p, q.r).filter((i) => at[i] === 0 && mode[i] !== M.CLIMB);
      if (!inn.length) continue;
      if (q.kind === 'spikes') {
        for (const i of inn) {
          this.slow[i] = q.slow;
          if (q.left > 0 && this.rnd() < 0.35) {
            q.left--;
            this.hurt(i, q.dmg * 1.6 * (1 - u_arm[kind[i]] * 0.5), 'spikes', q.id);
            if (q.left <= 0) this._spent(q);
          }
        }
        this._bad(q, 4);
      } else if (q.kind === 'pit') {
        if (!inn.some((i) => Math.hypot(px[i] - q.p.x, py[i] - q.p.y) <= 1)) continue;
        for (const i of inn.slice(0, 4)) this.hurt(i, q.dmg * this.R(0.6, 1.1), 'pits', q.id);
        this.events.push({ e: 'pit', p: q.p, id: q.id });
        this._spent(q);
      } else {
        for (const i of inn) this.slow[i] = Math.min(this.slow[i], q.slow);
        if (inn.length < 4 || this.rain || this.mist || this.rnd() > 0.3) continue;
        const c = this.own.find(
          (i) =>
            this.u_range[kind[i]] > 0 &&
            act[i] < DIE &&
            Math.hypot(px[i] - q.p.x, py[i] - q.p.y) < this.reach_of(this.u_range[kind[i]], at[i] > 0 ? this.w.pieces.get(at[i]).h : 0, false),
        );
        if (c === undefined) continue;
        q.state = 'burning';
        q.until = this.t + q.burn;
        this._shot({
          kind: 'fire',
          from: { x: px[c], y: this.pz[c] + 0.6, z: py[c] },
          to: { x: q.p.x, y: this.w.height(q.p), z: q.p.y },
          t0: this.t,
          t1: this.t + 0.6,
          arc: 1.5,
        });
        this._fire(q.p, q.r + 0.3, q.dmg, q.burn, 'tar', q.id, 0);
        this.fires[this.fires.length - 1].until = this.t + q.burn;
        this.events.push({ e: 'tar', p: q.p, id: q.id });
        this._bad(q, 12);
        this._piece_spent(q.id);
      }
    }
    for (let k = 0; k < this.fires.length;) {
      const f = this.fires[k];
      if (this.t > f.until) {
        this.fires.splice(k, 1);
        continue;
      }
      k++;
      const near = (i) => act[i] < DIE && Math.hypot(px[i] - f.p.x, py[i] - f.p.y) < f.r;
      if (f.on) {
        for (const i of this.own) if (at[i] === f.on && near(i)) this.hurt(i, f.dps * 0.25, 'theirs', 0);
        continue;
      }
      for (const i of this._around(f.p, f.r)) this.hurt(i, f.dps * 0.25 * (1 - u_arm[kind[i]] * 0.3), f.by, f.pid);
      if (this.tick % 20 !== 2) continue;
      for (const i of this.own) if (at[i] === 0 && near(i)) this.hurt(i, f.dps * 0.6, 'theirs', 0);
      for (const e of this.engines) if (dist(e.p, f.p) < f.r + 0.6) this.hurt_engine(e, f.dps, f.by, true);
      for (const q of this._wood_near(f.p, f.r + 0.4)) this._strike_piece(q, f.dps * 0.5, 'fire', f.p);
    }
  }
  _wood_near(p, r) {
    const out = new Set();
    for (let j = cell(p.y - r); j <= cell(p.y + r); j++)
      for (let i = cell(p.x - r); i <= cell(p.x + r); i++) {
        const q = this.w.pieces.get(this.pid_at[j * N + i]);
        if (q && ((q.kind === 'wall' && q.mat === 'wood') || q.kind === 'house')) out.add(q);
      }
    return out;
  }
  _bad(q, d) {
    if (q.told) return;
    q.told = true;
    this.boss.known_bad.push({ p: q.p, r: q.r + 0.5, d, until: this.t + (q.kind === 'spikes' ? 60 : 13) });
  }
  _spent(q) {
    q.state = 'gone';
    this._piece_spent(q.id);
  }
  _piece_spent(id) {
    const p = this.w.pieces.get(id);
    p.hp = 0;
    p.dead = true;
    this.w.rev++;
  }

  // ================================================================ the castle's people

  _think0(i) {
    const m = this.mode[i];
    if (m === M.CLIMB) return;
    if (this.at[i] === 0) {
      this.gz[i] = this._h(this.px[i], this.py[i]);
      this._shove(i);
    }
    if (m === M.POST) this._on_post(i);
    else if (m === M.GO) this._going(i);
    else if (m === M.RES) this._waiting(i);
    else if (m === M.MASON) this._mason(i);
  }

  _on_post(i) {
    const { at, act, cool, t, px, py } = this,
      archer = this.u_range[this.kind[i]] > 0,
      near = this._foes_on(at[i]) > 0;
    if (archer) {
      if (near && this._fight(i, 1.8, false)) return;
      if (act[i] === SHOOT && t < cool[i] - 1.2) return;
      if (t >= cool[i] && this._shoot_own(i)) return;
    } else {
      if (near && this._fight(i, 8, true)) return;
      for (const e of this.engines)
        if (e.state === 'up' && e.target === at[i] && e.kind === 'ladder') {
          // to the ladder on their own length of wall
          if (Math.abs(px[i] - e.top.x) + Math.abs(py[i] - e.top.y) > 1) this._aim(i, e.top.x, e.top.y, true);
          else if (act[i] !== PUSH) this._stop(i, PUSH);
          return;
        }
    }
    if (Math.abs(px[i] - this.bx[i]) + Math.abs(py[i] - this.by[i]) > 0.3) this._aim(i, this.bx[i], this.by[i], false);
    else if (act[i] !== STAND && t > this.act_t[i] + 1) this._stop(i, STAND);
  }

  _shoot_own(i) {
    const { px, py, pz, at, t } = this,
      q = at[i] > 0 ? this.w.pieces.get(at[i]) : null,
      k = this.kind[i],
      base = this.u_range[k] * (this.makes?.[this.team[i]]?.range(KINDS[k]) ?? 1) + (q && q.kind === 'tower' ? 1 : 0),
      h = q ? q.h : 0;
    const j = this._pick(px[i], py[i], pz[i], this.reach_of(base, h, false), this.reach_of(base, h, true), 0, i);
    if (j < 0) {
      this.cool[i] = t + 0.7;
      return false;
    }
    this.cool[i] = t + this.u_every[k] * this.R(0.9, 1.1) * (q && q.kind === 'tower' ? 0.75 : 1); // sheaves of arrows stand ready in a tower
    this.seen_t[i] = t;
    this._stop(i, SHOOT);
    this.act_t[i] = t;
    this._arrow(i, j, this.u_dmg[k] * (1 + 0.08 * Math.max(0, h - 2.6)), 0); // from high up they strike harder
    return true;
  }

  // An enemy to shoot at: near ones first, in rings. dark = range where no beacon shines.
  _pick(x, y, z, r, dark, near, who, foes = 1) {
    const h = this._head[foes],
      { px, py, pz, act, mode, _nxt, lit } = this,
      c0 = (x + HALF) >> 1,
      r0 = (y + HALF) >> 1,
      rings = Math.floor(r / 2) + 1;
    let best = -1,
      bd = Infinity,
      tries = 0;
    for (let k = near >> 1; k <= rings; k++) {
      for (let gy = Math.max(0, r0 - k); gy <= Math.min(GN - 1, r0 + k); gy++) {
        const step = Math.abs(gy - r0) === k || k === 0 ? 1 : 2 * k;
        for (let gx = c0 - k; gx <= c0 + k; gx += step) {
          if (gx < 0 || gx >= GN) continue;
          for (let j = h[gy * GN + gx]; j >= 0; j = _nxt[j]) {
            if (act[j] >= DIE || (this.unseen && this.unseen(j, x, y))) continue;
            let d = Math.hypot(px[j] - x, py[j] - y);
            if (d > r || d < near || (d > dark && !lit[tile(px[j], py[j])])) continue;
            d += ((who * 31 + j * 17) % 7) * 0.4 + (mode[j] === M.FLEE ? 6 : 0);
            if (d < bd && tries < 14) {
              tries++;
              if (this._sees(x, y, z, px[j], py[j], pz[j])) {
                bd = d;
                best = j;
              }
            }
          }
        }
      }
      if (best >= 0 && k * 2 > bd - 2) break;
    }
    return best;
  }

  // Guns do not serve themselves: three men to each (GUN_CREW). With too few in the castle only the guns nearest to the enemy shoot, the other towers stand empty.
  _served() {
    if (!this.hot || this.t < (this.served_t ?? -1)) return this.served_;
    this.served_t = this.t + 2;
    let men = 0;
    for (const i of this.own) if (this.act[i] < DIE && this.mode[i] !== M.FLEE) men += this.many?.[i] || 1;
    const up = this.guns.filter((g) => !g.dead && g.arm !== 'beacon'),
      n = Math.ceil(men / GUN_CREW);
    if (n >= up.length) return (this.served_ = null);
    const near = new Map();
    for (const g of up) {
      let d = 1e9;
      for (const i of this.live)
        if (this.team[i] && this.act[i] < DIE && this.mode[i] !== M.FLEE) d = Math.min(d, (this.px[i] - g.p.x) ** 2 + (this.py[i] - g.p.y) ** 2);
      near.set(g, d);
    }
    return (this.served_ = new Set(up.sort((x, y) => near.get(x) - near.get(y)).slice(0, n)));
  }
  _guns() {
    const { t, px, py, pz } = this,
      served = this._served();
    for (const g of this.guns) {
      if (g.dead || g.arm === 'beacon' || t < g.next || (served && !served.has(g))) continue;
      const y = this._hz(tile(g.p.x, g.p.y)) + g.h,
        r = this.reach_of(g.range, g.h, false),
        dark = this.reach_of(g.range, g.h, true),
        e = this._gun_engine(g, r, dark),
        from = { x: g.p.x, y: y + 0.8, z: g.p.y };
      let p = null;
      if (g.arm === 'crossbow') {
        let to = null;
        if (e) {
          p = e.p;
          to = { x: p.x, y: e.y + 0.6, z: p.y };
        } else {
          const j = this._pick(g.p.x, g.p.y, y, r, dark, g.min, g.id);
          if (j < 0) {
            g.next = t + 0.7;
            continue;
          }
          p = V(px[j], py[j]);
          to = { x: p.x, y: pz[j] + 0.4, z: p.y };
        }
        this._shot({
          kind: 'bolt',
          from,
          to,
          t0: t,
          t1: t + 0.15 + dist(p, g.p) / 32,
          arc: 0.5,
          dmg: g.dmg,
          pierce: e ? 2 : g.pierce,
          pid: g.id,
          eng: e ? e.id : undefined,
        });
      } else if (g.arm === 'thrower') {
        p = this._crowd(g.p, g.min, r, dark) || (e && e.p);
        if (!p) {
          g.next = t + 1;
          continue;
        }
        const d = dist(p, g.p),
          m = 0.4 + d * 0.035;
        p = V(p.x + this.R(-m, m), p.y + this.R(-m, m));
        if (g.gun) gun_shell(this, g, from, { x: p.x, y: this.w.height(p), z: p.y }, d);
        else
          this._shot({
            kind: 'stone',
            from,
            to: { x: p.x, y: this.w.height(p), z: p.y },
            t0: t,
            t1: t + 0.8 + d / 14,
            arc: 3 + d * 0.2,
            dmg: g.dmg,
            r: g.splash,
            pid: g.id,
            team: 0,
          });
      } else {
        p = e ? e.p : this._crowd(g.p, 0, r, r);
        if (!p) {
          g.next = t + 0.5;
          continue;
        }
        this._shot({
          kind: 'pot',
          from,
          to: { x: p.x, y: this.w.height(p), z: p.y },
          t0: t,
          t1: t + 0.7,
          arc: 1.2,
          dmg: g.dmg,
          r: g.splash,
          pid: g.id,
        });
      }
      g.next = t + g.every * this.R(0.93, 1.07);
    }
  }
  _gun_engine(g, r, dark) {
    let best = null,
      bv = 0;
    for (const e of this.engines) {
      if (e.state === 'dead' || (e.kind === 'shield' && g.arm === 'crossbow') || (e.kind === 'ladder' && g.arm !== 'pots')) continue;
      const d = dist(e.p, g.p);
      if (d > r || d < g.min || (d > dark && !this.lit[tile(e.p.x, e.p.y)])) continue;
      const v = (e.kind === 'tower' ? 3 : 2) - d * 0.03;
      if (v > bv) {
        bv = v;
        best = e;
      }
    }
    return best;
  }
  // The thickest crowd in reach.
  _own_near(p, r) {
    for (const j of this.own) if (this.act[j] < DIE && this.at[j] === 0 && Math.abs(this.px[j] - p.x) < r && Math.abs(this.py[j] - p.y) < r) return true;
    return false;
  }
  _crowd(p, near, r, dark) {
    const { live, px, py } = this,
      m = live.length;
    let best = null,
      bn = 0;
    for (let k = Math.min(30, m); k > 0; k--) {
      const i = live[Math.floor(this.rnd() * m)];
      if (!this.team[i] || this.act[i] >= DIE || this.at[i] > 0 || this.mode[i] === M.FLEE) continue;
      const c = V(px[i], py[i]),
        d = dist(c, p);
      if (d > r || d < near || (d > dark && !this.lit[tile(c.x, c.y)])) continue;
      if (this.yard_?.[tile(c.x, c.y)]) continue; // the guns look outward: nobody shoots stones into his own yard (forts.js)
      if (this.hot && this.inside_?.[tile(c.x, c.y)] && this._own_near(c, 4)) continue; // nor where his own men are fighting
      const q = this._around(c, 1.8).length;
      if (q > bn) {
        bn = q;
        best = c;
      }
    }
    return best;
  }

  _waiting(i) {
    if (this.u_range[this.kind[i]] > 0) {
      if (this._fight(i, 2, true)) return;
      if (this.act[i] === SHOOT && this.t < this.cool[i] - 1) return;
      if (this.t >= this.cool[i] && this._shoot_own(i)) return;
    } else if (this._fight(i, 5, true)) return;
    if (this._route(i, V(this.bx[i], this.by[i]), false, 0.8)) this._stop(i, STAND);
  }

  // On the way to a place: down, along, and up again.
  _going(i) {
    const { at, gp, mode } = this;
    if (at[i] === 0 && this._fight(i, this.u_range[this.kind[i]] > 0 ? 1.4 : 2.6, true)) return;
    if (at[i] > 0) {
      if (at[i] === gp[i]) {
        mode[i] = M.POST;
        return;
      }
      const f = this.foot_in(at[i]);
      if (!f) {
        mode[i] = M.POST;
        gp[i] = at[i];
        this.bx[i] = this.px[i];
        this.by[i] = this.py[i];
        return;
      }
      this._go_climb(i, f, this.w.height(f), 0, M.GO, 2);
      return;
    }
    if (gp[i] > 0) {
      const q = this.w.pieces.get(gp[i]),
        f = q.dead || this.u_low[this.kind[i]] ? null : this.foot_in(q.id);
      if (!f) {
        this._home(i);
        return;
      }
      if (this._route(i, f, true, 0.8)) this._go_climb(i, V(this.bx[i], this.by[i]), this.w.height(q.p) + q.h, q.id, M.POST, 2);
      return;
    }
    if (this._route(i, V(this.bx[i], this.by[i]), true, 1)) mode[i] = M.RES;
  }
  _home(i) {
    this.gp[i] = 0;
    this.mode[i] = this.at[i] > 0 ? M.GO : this.kind[i] === MASON ? M.MASON : M.RES;
    const a = i * 2.4,
      p = this._free_near(V(this.door.x + Math.sin(a) * 2.2, this.door.y + Math.cos(a) * 2.2));
    this.bx[i] = p.x;
    this.by[i] = p.y;
  }

  // The reserve goes where it is needed: tops with intruders, breaches, gates giving way, then the door.
  _reserve() {
    const { own, act, kind, mode, at, gp, foe, px, py, t } = this,
      need = [],
      pieces = this.w.pieces;
    if (!own.length) return;
    for (const [id, c] of this._topn) {
      const q = pieces.get(id);
      if (!q.dead) need.push({ p: q.p, id, want: c * 1.2 + 1 - this.men_on(id) * 0.4, v: q.hold ? 6 : 3 });
    }
    for (const e of this.engines)
      if ((e.state === 'up' || e.state === 'raise') && !this._foes_on(e.target) && !pieces.get(e.target).dead)
        need.push({ p: e.top, id: e.target, want: 3 - this.men_on(e.target) * 0.5, v: pieces.get(e.target).hold ? 5 : 2 });
    for (const b of this.broke) {
      const q = pieces.get(b.id);
      if (!q || !q.dead || q.kind === 'house' || q.kind === 'trap') continue;
      const c = this._around(q.p, 8).length;
      if (c > 0) need.push({ p: this._inside(q), id: 0, want: c * 1.1 + 2, v: q.hold ? 8 : 5 });
    }
    for (const q of this._gates)
      if (!q.dead && q.share() < 0.7 && t - (this._hit_t.get(q.id) ?? -99) < 12)
        need.push({ p: this._inside(q), id: 0, want: 8 * (1 - q.share()) + 2, v: q.hold ? 5.5 : 2.5 });
    const door = this._around(this.door, 9).filter((i) => at[i] === 0);
    if (door.length && door.slice(0, 4).some((i) => this._joined(this._free_near(V(px[i], py[i])), this.door)))
      need.push({ p: this.door, id: 0, want: door.length * 1.5 + 3, v: 9 });
    need.sort((a, b) => b.v - a.v);
    const used = new Set();
    for (const q of need) {
      let have = 0;
      const team = [];
      while (have < q.want) {
        let best = -1,
          bd = 45;
        for (const i of own) {
          if (used.has(i) || act[i] >= DIE || this.u_range[kind[i]] > 0 || kind[i] === MASON || mode[i] === M.CLIMB || this.out[i]) continue;
          if (q.id > 0 && this.u_low[kind[i]]) continue;
          if (foe[i] >= 0 && (q.v < 9 || at[i] > 0)) continue;
          if (mode[i] === M.POST && q.v < 5 && at[i] !== q.id && this._threat(at[i])) continue;
          const d = Math.hypot(px[i] - q.p.x, py[i] - q.p.y) + (at[i] > 0 && at[i] !== q.id ? 8 : 0);
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
        if (best < 0) break;
        used.add(best);
        have += this.u_worth[kind[best]];
        team.push(best);
      }
      // too few to hold a top: better together in the yard than one by one up there
      if (q.id > 0 && q.v < 5 && have < q.want * 0.75) {
        for (const i of team) if (this.at[i] !== q.id) used.delete(i);
        continue;
      }
      for (const i of team) this._send(i, q);
    }
    if (need.length) return;
    for (const i of own)
      if (
        act[i] < DIE &&
        this.u_range[kind[i]] === 0 &&
        !this.out[i] &&
        mode[i] === M.RES &&
        Math.hypot(this.bx[i] - this.door.x, this.by[i] - this.door.y) > 6 &&
        !this._by_hold(i)
      )
        this._home(i);
  }
  _by_hold(i) {
    for (const q of this.w.pieces.values()) if (q.hold && Math.hypot(q.p.x - this.bx[i], q.p.y - this.by[i]) < 7) return true;
    return false;
  }
  _threat(id) {
    return this._foes_on(id) > 0 || this.engines.some((e) => e.state === 'up' && e.target === id);
  }
  _inside(q) {
    const f = q.f(),
      r = q.d / 2 + 1.6;
    return this._free_near(V(q.p.x - f.x * r, q.p.y - f.y * r));
  }
  _send(i, q) {
    if (q.id > 0) {
      if (this.at[i] === q.id || (this.gp[i] === q.id && this.mode[i] === M.GO)) return;
      const z = this.w.pieces.get(q.id),
        s = z.side(),
        k = this.R(-0.3, 0.3) * z.w;
      if (z.kind !== 'wall' || !this.foot_in(q.id)) return;
      this.gp[i] = q.id;
      this.bx[i] = z.p.x + s.x * k;
      this.by[i] = z.p.y + s.y * k;
      this.mode[i] = M.GO;
      return;
    }
    if (this.gp[i] === 0 && Math.hypot(this.bx[i] - q.p.x, this.by[i] - q.p.y) < 2.6) return;
    const a = i * 2.4,
      p = this._free_near(V(q.p.x + Math.sin(a) * 1.2, q.p.y + Math.cos(a) * 1.2));
    this.gp[i] = 0;
    this.bx[i] = p.x;
    this.by[i] = p.y;
    this.mode[i] = M.GO;
  }

  // Archers with nothing to shoot move to a free place nearer the enemy, a few at a time.
  _posts_shift() {
    if (!this._spots.length || this.t < 12) return;
    const mass = this.groups
      .filter((g) => g.side === 1 && g.alive > 3 && g.state !== 'rout' && (dist(g.p, this.door) < 42 || this._spots.some((s) => dist(g.p, s.p) < 27)))
      .map((g) => {
        // in a wide city the walls stand far from the door
        const o = g.plan.obs.find((o) => !o.done),
          p = o && g.plan.path[o.i0]; // they see where it is heading
        return p && dist(p, g.p) < 34 ? p : g.p;
      });
    if (!mass.length) return;
    let moved = 0,
      bows = 0;
    for (const i of this.own) if (this.u_range[this.kind[i]] > 0 && this.act[i] < DIE) bows++;
    const some = 2 + Math.floor(bows / 14),
      stay = bows > 24 ? 6 : 0,
      D = (this._shift_d ||= []);
    let nth = 0; // a great garrison sends more at a time, and one in six keeps his place on the other sides
    for (let j = 0; j < this._spots.length; j++) {
      const p = this._spots[j].p;
      let d = Infinity;
      for (const m of mass) d = Math.min(d, dist(p, m));
      D[j] = d;
    }
    for (const i of this.own) {
      if (moved >= some) return;
      if (stay && this.u_range[this.kind[i]] > 0 && this.act[i] < DIE && ++nth % stay === 0 && this.mode[i] === M.POST) continue;
      if (
        this.u_range[this.kind[i]] === 0 ||
        this.out[i] ||
        this.act[i] >= DIE ||
        !(this.mode[i] === M.RES || (this.mode[i] === M.POST && this.t - Math.max(this.seen_t[i], 6) > 9))
      )
        continue;
      const here = V(this.px[i], this.py[i]),
        far = (p) => mass.reduce((d, m) => Math.min(d, dist(p, m)), Infinity),
        now = far(here);
      if (this.mode[i] === M.POST) {
        // stay while they are in reach, unless nothing can be seen from there
        const q = this.at[i] > 0 ? this.w.pieces.get(this.at[i]) : null,
          r = this.reach_of(this.u_range[this.kind[i]] + (q && q.kind === 'tower' ? 1 : 0), q ? q.h : 0, false);
        if (now < r - 1 && this.t - Math.max(this.seen_t[i], 6) < 26) continue;
      }
      let best = null,
        bv = -Infinity;
      for (let j = 0; j < this._spots.length; j++) {
        const s = this._spots[j],
          d = D[j];
        if (d > 24 || s.who !== -1 || this.w.pieces.get(s.id).dead) continue;
        if ((this.mode[i] === M.POST && d > now - 4) || d > 24) continue;
        const v = s.cover * 4 - d * 0.35 - dist(here, s.p) * 0.12 - this._foes_on(s.id) * 4;
        if (v > bv) {
          bv = v;
          best = s;
        }
      }
      if (!best) continue;
      for (const s of this._spots) if (s.who === i) s.who = -1;
      best.who = i;
      this.gp[i] = best.id;
      this.bx[i] = best.p.x;
      this.by[i] = best.p.y;
      this.cov2[i] = best.cover;
      if (this.at[i] === best.id) this.cov[i] = best.cover;
      this.seen_t[i] = this.t;
      this.mode[i] = M.GO;
      moved++;
    }
  }

  _mend(i) {
    return 1;
  }
  _mason(i) {
    if (this._fight(i, 1.2, false)) return;
    const { gp, t } = this,
      calm = (q) => t - (this._hit_t.get(q.id) ?? -99) >= 10;
    if (gp[i] === 0 || (this.tick + i) % 40 < 5) {
      gp[i] = 0;
      let bv = 0.02;
      for (const q of this.w.pieces.values()) {
        if (q.dead || q.kind === 'trap' || q.kind === 'house' || q.share() > 0.97 || !calm(q) || (q.kind !== 'keep' && !this.foot_in(q.id))) continue;
        const v = 1 - q.share() - Math.hypot(this.px[i] - q.p.x, this.py[i] - q.p.y) * 0.01 + (q.hold ? 0.3 : 0);
        if (v > bv) {
          bv = v;
          gp[i] = q.id;
        }
      }
    }
    const q = this.w.pieces.get(gp[i]);
    if (!q) {
      if (this._route(i, V(this.bx[i], this.by[i]), false, 0.8)) this._stop(i, STAND);
      return;
    }
    const f = q.kind === 'keep' ? this.door : q.dead ? null : this.foot_in(q.id);
    if (!f || !calm(q) || this._around(f, 5).length) {
      gp[i] = 0;
      return;
    }
    if (!this._route(i, f, true, 0.9)) return;
    this._stop(i, STRIKE);
    this.face[i] = Math.atan2(q.p.x - this.px[i], q.p.y - this.py[i]);
    let rate = Defs.UNIT.mason.mend * this._mend(i);
    let mend = 0;
    for (const h of this.w.pieces.values()) if (h.kind === 'house' && h.sub === 'yard' && !h.dead) mend = Math.max(mend, benefit(h, 'mend'));
    rate *= 1 + mend / 100;
    q.hp = Math.min(q.hp_max, q.hp + rate * 0.25);
  }

  // ================================================================ after

  // Everything the page after the siege tells. Read when over is not "".
  report() {
    const P = this.w.pieces,
      from = this.army.from,
      best = [];
    for (const [id, kills] of this.kills_by) {
      const q = P.get(id);
      if (q) best.push({ id, name: q.kind === 'trap' ? Defs.TRAP[q.sub].name.toLowerCase() : this.boss.say(q), kills });
    }
    best.sort((a, b) => b.kills - a.kills || a.id - b.id);
    const plans = this.boss.plans.map((p) => ({
      why: p.why,
      kind: p.kind,
      main: p.main,
      at: p.at,
      from: Commander.compass(V(Math.sin(from[p.at]), Math.cos(from[p.at]))),
      t: p.t,
      res: p.res,
      target: p.target,
    }));
    let dead = 0;
    for (const k in this.kills) dead += this.kills[k];
    return {
      over: this.over,
      n: this.army.n,
      name: this.army.name,
      t: this.t,
      came: this._first,
      dead,
      fled: this._first - dead,
      kills: this.kills,
      engines: this.lost_engines,
      damage: this.damage,
      best,
      losses: this.losses,
      broke: this.broke,
      plans,
      keep: this.keep.share(),
      reward: this.over === 'held' ? { ...this.army.reward } : { stone: 0, wood: 0, gold: 0 },
    };
  }
  // For tests and tools: buries the dead, pays the reward and the rent, and opens the castle for building. Once.
  finish() {
    const r = this.report(),
      w = this.w;
    if (this._paid) return r;
    this._paid = true;
    for (const k in w.garrison) w.garrison[k] = Math.max(0, w.garrison[k] - (this.losses[k] || 0));
    if (!w.free) {
      for (const k in r.reward) w.bag[k] += r.reward[k];
      if (this.over === 'held') w.bag.gold += w.income();
    }
    w.end_siege();
    return r;
  }
}

let Field; // made at the first fight: field.js may load after this file
// Two sides anywhere, orders for groups, help and retreat: see field.js. sea: ships, see sea.js, with the same public face.
Battle.field = (o, later) => (o.sea ? new SeaBattle(o, later) : new (Field ||= makeField(Battle, Group))(o, later));
