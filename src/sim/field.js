// Battles of the campaign: two sides anywhere on a siege-sized field, in the open or at a castle. Battle.field(options).
// Side 0 holds the castle or stands, side 1 comes. Groups obey order(); a side led by a lord gets its orders from Tactics.
// Built on Battle: storming, posts, engines, arrows and traps are the ones of the siege. new Battle() itself never comes here.
import { Defs, WAR } from './defs.js';
import { N, HALF, V, dist, clamp } from './piece.js';
import { Armies, ROLE_IDS, WEAP_IDS } from './armies.js';
import { Plan } from './commander.js';
import { General } from './general.js';
import {
  FIGHT,
  fire,
  shell,
  shell_at,
  land_shells,
  cover_at,
  cover_on,
  lay_cover,
  haze,
  pin,
  pinned,
  unpin,
  ammo_of,
  is_heavy,
  wheel,
  newer,
} from './ranged.js';
import { row_of } from './units.js';
import * as TR from './traits.js';
import { works_begin, work_step, forts_step } from './forts.js';
import { ZONES, STRAT_ODDS, zone_at, posts, hide_out } from './strategy.js';
import { POWER, power_do, powers_of, powers_step, powers_told } from './powers.js';
import { why_of, taken_of, side_of, form_of, has_plan, last_deeds, tale_of } from './deeds.js';
import { hero_fig, FIG_ROLE } from './leaf.js';
import { is_work } from './walls.js';
import { leaders_step, hero_deed, duel_order, sworn } from './leaders.js';

const DT = 0.05,
  T = N * N,
  LIMIT = 900,
  HOLD = 9; // HOLD: Group.at of side 0, so that it is never one of the army's directions
const STAND = 0,
  SHOOT = 4,
  STRIKE = 3,
  DIE = 10,
  GONE = 11;
const M = { GROUP: 0, CREW: 1, CLIMB: 2, TOP: 3, FLEE: 4, POST: 5, GO: 6, RES: 7, MASON: 8 };
const tile = (x, y) => clamp(Math.floor(y + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1);
const tx = (t) => (t % N) + 0.5 - HALF,
  ty = (t) => ((t / N) | 0) + 0.5 - HALF;
const HEROES = ['ysolt', 'bram', 'wren'],
  ENGINES = ['ram', 'ladder', 'tower', 'thrower', 'shield'];
// soldiers by how they fight: 0 shoots, 1 spear, 2 blade, 3 light, 4 horse
const CLASS = {
  archer: 0,
  bowman: 0,
  spear: 1,
  footman: 1,
  raider: 3,
  mason: 3,
  crew: 3,
  digger: 3,
  knight: 4,
  crossbow: 0,
  pike: 1,
  rider: 4,
  scout: 3,
  sapper: 3,
};
// a kind of a later age: whoever shoots far counts as a bowman, machines and horses as horses
const later = new Map();
const cls_new = (k) => {
  const r = row_of(k);
  if (!r) return 2;
  if (r.body === 'horse' || r.body === 'steel') return 4;
  if (r.role === 'engineer' || r.role === 'scout') return 3;
  if (r.range > 10) return 0;
  return { assault: 2, line: 1, hunter: 1 }[r.role] ?? 0;
};
// Tiles from one to the next in a line: a gun or a tank needs more than a man.
const room_of = (kind) => {
  const r = row_of(kind);
  if (r?.rad) return 2 * r.rad;
  if (r?.age > 1 && r.body === 'steel') return 3;
  if (r?.age > 1 && r.body === 'gun') return r.role === 'siege' ? 3 : 2.2;
  return cls(kind) === 4 ? (r?.age > 3 ? 2.2 : 1.45) : 0.95;
};
const cls = (k) => {
  if (k in CLASS) return CLASS[k];
  if (!later.has(k)) later.set(k, cls_new(k));
  return later.get(k);
};
export const RULES = {
  // harm by blade: [who strikes][who is struck]
  blow: [
    [0.8, 0.75, 0.75, 0.75, 1],
    [2, 0.95, 1, 1, 1.2],
    [2, 0.95, 1, 1.05, 0.6],
    [1, 1, 1, 1, 0.8],
    [1.3, 1, 1.4, 1.4, 1],
  ],
  arrow: [1.2, 2.7, 2.9, 1.5, 1.8],
  reach: 1.6, // archers on open ground shoot farther than up at walls
  charge: 2.6,
  stop: 1.2, // harm of a rider's first blow, and of a set spear against him
  guard: 0.3, // harm of a horse to bowmen beside spears, behind stakes or in marsh
  ysolt: [1.04, 0.88, 0.04], // men near Ysolt: harm, share of fear, nerve
  steady: 1.4, // arrows of bowmen who face only horses
  busy: 3.7,
  anvil: 2.4, // arrows into men who fight somebody else hand to hand, a charge into such men
  shields: 0.4, // share of arrows stopped by men who were ordered to storm
  // the newer soldiers: blow = harm by blade against each class, hit = against them by each class, arrow = harm of arrows to them
  more: {
    crossbow: { blow: [0.8, 0.75, 0.75, 0.75, 1], hit: [0.8, 2, 2, 1, 1.4], arrow: 1.2 },
    pike: { blow: [1.7, 1.25, 1.25, 1.05, 2.1], hit: [0.75, 0.8, 0.8, 0.95, 0.7], arrow: 2.6 },
    rider: { blow: [1.6, 0.8, 0.9, 1.4, 0.75], hit: [1, 1.2, 0.7, 0.8, 1.1], arrow: 1.8 },
    scout: { blow: [1, 0.9, 0.9, 1, 0.7], hit: [0.75, 1, 1, 1, 1.4], arrow: 1.5 },
    sapper: { blow: [1, 0.9, 0.9, 1, 0.7], hit: [0.75, 1, 1, 1, 1.4], arrow: 1.5 },
  },
  bolt: [0.9, 0.8, 1.5, 0.85, 1.6], // a crossbow bolt against each class, beside what it saves of armour
  light: [2.4, 8],
  pike: [1.7, 2.4, 2], // a light rider's charge: harm, and to those beside; a pike: struck from behind, its stop, harm to the horse that runs in
  rest: { times: 2, few: 0.2, half: 0.5, crush: 5, third: 0.35, secs: 45, more: 120, go: 60, still: 30, again: 5 }, // crush, third: with five times their strength a third is few enough, open or not; more: seconds the stronger side fights on after the time; still: so long nobody is hurt while one side is as good as beaten, then all go for the last ones, every so often (again) anew; go: seconds a storm has to reach the wall after the hour its plan names; when the time is over: the comers are clearly ahead with so many times their strength, while less than few of the others stand (half where a way in is open); so long they fight on before the rest gives up
  yield: [0.45, 14, 8, 1.4, 8], // a lord's castle gives up: share of its men left, how near the door, how many there, how many to one, for how long
  back: 1.35,
  hill: 0.12,
  tired: 0.25,
  heart: 1.1,
};
const NO_PLAN = Object.freeze(Object.assign(new Plan(), { why: '-', res: '-', path: Object.freeze([]), obs: Object.freeze([]) }));
const sum_of = (u) => Object.values(u).reduce((a, n) => a + n, 0);
// Men one figure stands for: 1, unless somebody fights by a plan and more come than FIGHT.figures (or o.figures, which the save keeps). The same for both sides.
const scale_of = (o) => {
  const most = o.figures || FIGHT.figures;
  if (!most || !o.sides.some((s) => s.plan)) return 1;
  return Math.max(1, Math.ceil(o.sides.reduce((a, s) => a + sum_of(s.units || {}), 0) / most));
};
const ENGINEER = ROLE_IDS.indexOf('engineer'),
  BURSTS = new Set(['shell', 'flame'].map((w) => WEAP_IDS.indexOf(w)));
// What comes down all at once keeps more of its harm (FIGHT.burst) than blows and arrows, which go on for minutes: who does it, and what it counts as.
const LOUD = new Set(['stone throwers', 'boiling oil', 'pits', 'fire pots', 'giant crossbows', 'spikes', 'stakes', 'burst']),
  LOUD_NOTE = new Set(['oil', 'stakes', 'stones', 'shells']);
const NOBODY = { id: -1, p: V(0, 0), hp: 1, hp_max: 1, hold: false, share: () => 1 };

const F = WAR.form,
  CROSS = 18,
  PIKE = 19,
  RIDER = 20,
  SCOUT = 21,
  SAPPER = 22;

const NO_POST = 'They fight hand to hand: their place is the yard, behind the gate. Only men who shoot stand on the walls.';
export const makeField = (Battle, Group) => {
  // tables by kind of soldier: class, blade [who * K + whom], arrow [whom], horse, how much of a bolt armour stops
  const K = Battle.KINDS.length,
    KC = Battle.KINDS.map(cls),
    BLOW = new Float64Array(K * K),
    ARROW = Battle.KINDS.map((k, i) => RULES.more[k]?.arrow ?? RULES.arrow[KC[i]]);
  Battle.KINDS.forEach((k, i) =>
    Battle.KINDS.forEach((q, j) => {
      const a = RULES.more[k],
        b = RULES.more[q];
      BLOW[i * K + j] = a ? a.blow[KC[j]] * (b ? b.hit[KC[i]] / RULES.blow[KC[i]][KC[j]] : 1) : b ? b.hit[KC[i]] : RULES.blow[KC[i]][KC[j]];
    }),
  );
  // whoever is not one of the 23 old kinds, or fights one of them, goes by the wheel
  const ROLE = Battle.KINDS.map((k) => row_of(k)?.role || 'assault'),
    AGE = Battle.KINDS.map((k) => row_of(k)?.age || 1),
    POWDER = Battle.KINDS.map((k, i) => (AGE[i] > 1 ? Armies.fight(k).weap : 0)); // how he shoots: 0 = arrows, else a weapon of ranged.js
  // what a crossbow bolt does to a kind, beside what an arrow does to him; it goes through armour
  const pierced = (k) => {
      const arm = Armies.row('UNIT', k).armour || 0;
      return (1 - arm * (1 - Defs.UNIT.crossbow.pierce)) / (1 - arm);
    },
    bolt = (j) => (wheel('pierce', ROLE[j], 1) / wheel('shot', ROLE[j], 1)) * pierced(Battle.KINDS[j]);
  const STEEL = Battle.KINDS.map((k) => row_of(k)?.body === 'steel'),
    fresh = (i, j) => newer(ROLE[i], AGE[i], STEEL[i], AGE[j], STEEL[j]);
  for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) if (i > SAPPER || j > SAPPER) BLOW[i * K + j] = wheel(ROLE[i], ROLE[j], AGE[i]) * fresh(i, j);
  for (let j = SAPPER + 1; j < K; j++) ARROW[j] = wheel('shot', ROLE[j], 1);
  // who serves an engine, in this order: engineers of later ages first
  const HANDS = [
    ...Battle.KINDS.filter((k, i) => i > SAPPER && Armies.fight(k).role === ENGINEER),
    ...Battle.KINDS.filter((k, i) => i > SAPPER && row_of(k)?.body === 'foot' && Armies.fight(k).role !== ENGINEER),
    ...['crew', 'digger', 'mason', 'raider', 'footman', 'spear', 'swords', 'armoured', 'archer', 'bowman'],
  ];
  const BOLT = Battle.KINDS.map((k, i) => (i > SAPPER ? bolt(i) : RULES.bolt[KC[i]] * pierced(k)));
  // The full game (this.hot) has one wheel for all ages: there the old kinds go by it too, only the lords and heroes do not. Fights without a plan keep the tables above.
  const PLAIN = Battle.KINDS.map((k, i) => i > SAPPER || !(k.startsWith('hero_') || k === 'lord' || k === 'redlord')),
    HOT_BLOW = BLOW.map((v, x) => {
      const i = (x / K) | 0,
        j = x % K;
      return PLAIN[i] && PLAIN[j] ? wheel(ROLE[i], ROLE[j], AGE[i]) * fresh(i, j) : v;
    }),
    HOT_ARROW = ARROW.map((v, j) => (PLAIN[j] ? wheel('shot', ROLE[j], 1) : v)),
    HOT_BOLT = BOLT.map((v, j) => (PLAIN[j] ? bolt(j) : v));
  return class Field extends Battle {
    constructor(o, later = false) {
      const s = o.sides,
        parts = [],
        many = scale_of(o);
      for (const k in s[1].units || {}) if (s[1].units[k] > 0) parts.push({ kind: k, count: Math.ceil(s[1].units[k] / many), at: 0 });
      for (const k in s[1].engines || {}) if (s[1].engines[k] > 0) parts.push({ kind: k, count: s[1].engines[k], at: 0 });
      const f = s[1].from,
        ang = typeof f === 'number' ? f : f ? Math.atan2(f.x, f.y) : Math.PI;
      super(
        o.world,
        {
          n: 0,
          name: o.name || '',
          line: '',
          from: [ang],
          parts,
          night: o.night,
          rain: o.rain,
          mist: o.mist,
          reward: { stone: 0, wood: 0, gold: 0 },
          field: o,
        },
        o.seed || 1,
        later,
      );
    }

    // ================================================================ setting up

    _find_keep() {
      const o = this.army.field,
        w = this.w;
      this.sides = o.sides;
      this.scale = scale_of(o);
      this.hot = o.sides.some((s) => s.plan); // the full game: longer fights, courage in steps, lines that break and come back (FIGHT)
      this.stout = this.hot ? 1 / FIGHT.storm.wall : 1; // so much longer walls and gates stand in a storm of the full game: whoever looks for a way in counts with it (commander.js)
      this.thrown = [];
      this.beaten_t = [0, 0];
      this.last_blow = 0;
      this.pool = [{}, {}]; // men of a kind who have no figure yet, only when scale > 1
      this.placed = [false, false]; // the men of the plan stand where it wants them; whoever comes later forms up as ever
      this.owner = o.sides.map((s) => s.owner);
      this.place = o.place || '';
      this.off = o.off || V(0, 0);
      this.haven = o.sides[0].home ? 0 : (o.haven ?? -1);
      this.you = o.sides.findIndex((s) => s.control === 'player');
      this.land = o.land || null;
      this.home = !!o.sides[0].home && !!(w.keep && w.keep());
      this.snow = !!o.snow;
      this.wind = o.wind || { a: 0, v: 0 }; // like night, rain, mist and snow: as it was when the fight began, to the end
      this.keep = this.home ? w.keep() : NOBODY;
      const F = this.home ? FIGHT.storm : FIGHT,
        slow = this.home && !o.sides.some((q) => Object.keys(q.units || {}).some((k) => q.units[k] > 0 && row_of(k)?.age > 3)) ? F.slow : 1;
      this.k_harm = this.hot ? F.harm * slow : 1;
      this.k_burst = this.hot ? F.burst * slow : 1;
      this.loud = this.k_burst / this.k_harm;
      this.k_shot = this.hot ? F.shot / F.harm : 1;
      this.door = this.home ? w.door() : V(0, 0);
      this.heap = this.home && this.keep.hp <= 0; // an old ruin: no door to break, only the men count
      if (this.snow) this._reach_k *= 0.92;
      this.won = -1;
      this.quiet = 0;
      this._no = -1;
      this._spots = [];
      this.tally = [0, 1].map(() => ({ came: {}, dead: {}, fled: {}, left: {}, engines: {} }));
      this.heroes = [{}, {}]; // side -> name -> {i, level, state}
      this.minds = [null, null];
      this.deed = [{}, {}];
      this.makes = o.sides.map(side_of); // what is counted for `why`, and what rank, gear and supply make of each side
      this.works = [];
      this.camp = null;
      this.wood = o.sides[0].wood ?? 6 * WAR.work.oil.wood;
      this.spent = { wood: 0 };
      this.poured = 0;
      this.first = !this.home && o.sides[0].ambush ? 0 : !this.home && o.sides[1].ambush ? 1 : -1;
      this.sleep = !this.home && !!o.sides[1].raid && this.first < 0;
      this.eyes = o.sides.map((s) => (s.units?.scout || 0) > 0 || !!s.wise); // wise: his scouts have counted them (intel.js)
    }
    _hero(side) {
      const h = this.sides[side].hero;
      if (!h) return null;
      const id = hero_fig(typeof h === 'string' ? h : h.id || h.name);
      return HEROES.includes(id)
        ? { id, level: h.level || 1, who: h.who || '', name: h.name || '', role: h.role || FIG_ROLE[id], traits: h.traits || [] }
        : null;
    }
    _heads() {
      let c = 180;
      for (const s of this.sides) {
        for (const k in s.units || {}) c += s.units[k] || 0;
        c++;
      }
      return c;
    }
    _room(cap) {
      super._room(cap);
      this.chg = new Float32Array(cap);
      this.lv = new Float32Array(cap).fill(1);
      this.many = new Uint16Array(cap).fill(1);
      this.ammo = new Uint8Array(cap).fill(255); // shots left, 255 = enough
      this.did = new Uint8Array(cap); // number of the push in which he has struck his first blow, see push()
    }
    men_in(i) {
      return this.many[i];
    }
    // Room for more men than were expected. Arrays are replaced: read them from the battle, never keep them.
    _grow(cap) {
      const was = this.cap;
      for (const k of Object.keys(this)) {
        const a = this[k];
        if (ArrayBuffer.isView(a) && a.length === was) {
          const b = new a.constructor(cap);
          b.set(a);
          if (k === 'lv') b.fill(1, was);
          if (k === 'ammo') b.fill(255, was);
          this[k] = b;
        }
      }
      while (this._routes.length < cap) this._routes.push(null);
      this.cap = cap;
    }
    _clear(ax, ay, bx, by) {
      return this._dry(ax, ay, bx, by);
    } // nobody runs at a man across water
    shoots(k) {
      return this.u_range[k] > 0;
    }
    _add(k, tm, p, g) {
      const i = super._add(k, tm, p, g),
        name = Battle.KINDS[k],
        c = this.tally[tm].came;
      this.many[i] = this.scale > 1 ? this._share(tm, name) : 1;
      c[name] = (c[name] || 0) + this.many[i];
      if (this.many[i] < this.scale && !this.u_hero[k]) this.hp[i] *= this.many[i] / this.scale;
      this.ammo[i] = ammo_of(this, k);
      TR.trait_add(this, k);
      if (k === SCOUT || ROLE[k] === 'scout') this.eyes[tm] = true;
      else if (k === SAPPER) this.sap_ = true;
      if (name.startsWith('hero_')) {
        const h = this._hero(tm),
          id = name.slice(5),
          level = h && h.id === id ? h.level : 1;
        this.lv[i] = 1 + 0.12 * (level - 1);
        this.hp[i] *= 1 + 0.15 * (level - 1);
        const { who = '', name: named = '', role = FIG_ROLE[id], traits = [] } = h && h.id === id ? h : {};
        this.heroes[tm][id] = { i, level, state: 'well', who, name: named, role, traits };
      }
      const m = this.makes[tm];
      if (m) {
        const r = m.rank(name);
        this.lv[i] *= (1 + WAR.rank.harm * r) * m.gear * m.harm * m.art(name);
        this.hp[i] *= (1 + WAR.rank.health * r) * m.coat * m.hide(name);
      }
      return i;
    }

    // Men into figures: {kind: men} -> {kind: figures}. The last figure of a kind stands for the rest and has its share of the health.
    _figures(side, units) {
      if (this.scale === 1) return units;
      const u = {},
        P = this.pool[side];
      for (const k in units)
        if (units[k] > 0) {
          P[k] = (P[k] || 0) + units[k];
          u[k] = Math.ceil(units[k] / this.scale);
        }
      return u;
    }
    _share(side, k) {
      const P = this.pool[side],
        n = Math.max(1, Math.min(this.scale, P[k] || 0));
      P[k] = Math.max(0, (P[k] || 0) - n);
      return n;
    }

    // A group under orders. kind: a soldier or an engine.
    _make(side, kind, home) {
      const g = super._group(kind, side ? 0 : HOLD, V(home.x, home.y));
      g.side = side;
      g.role = 'foot';
      g.free = true;
      g.plan = NO_PLAN;
      g.state = 'work';
      g.a = V(home.x, home.y);
      g.way = null;
      g.face = null;
      g.gap = g.gap0 = room_of(kind);
      g.form = 'line';
      g.form_t = 0;
      g.pace = this.makes[side] ? this.makes[side].speed : 1;
      g.wake = 0;
      g.shot = 0;
      g.asked = false;
      g.engine = ENGINES.includes(kind);
      g.order = { do: 'hold', done: true };
      g.n0 = 0;
      g.tired = 0;
      g.lag = 0;
      g.trail = [];
      g.target = -1;
      g.focus = -1;
      g.run = false;
      g.cap = 9;
      g.arrived = 0;
      g.party = null;
      g.lost = 0;
      g.hits = 0;
      g.hurt_t = -99;
      g.busy = 0;
      g.repath = 0;
      g.quit = false;
      g.by = ''; // 'you': the player leads this one himself, and the general leaves it alone
      g.zone = ''; // where the plan put it
      g.mood = 0; // MOODS of ranged.js
      g.pin = 0;
      g.broke = 0; // 1: its line has broken once
      g.back_t = -99;
      g.crash_t = -99;
      g.dry = 0;
      return g;
    }
    _group(kind, at, home) {
      // bodies the storming code makes for itself
      const g = this._make(1, kind, home);
      g.role = kind;
      g.free = false;
      g.at = at;
      return g;
    }
    _fill(g, k, n) {
      for (let x = 0; x < n; x++) {
        const i = this._add(k, g.side, g.home, g.id);
        g.men.push(i);
        this.out[i] = g.free ? 1 : 0;
        this.mode[i] = g.free ? M.GROUP : this.mode[i];
        if (k === 10 || k === 12) {
          g.leader = i;
          g.led = true;
        }
      }
    }
    _ready(g) {
      let nv = 0,
        sp = 9,
        rn = 9;
      g.men.forEach((i, x) => {
        const k = this.kind[i];
        this.slot[i] = x;
        nv += this.u_nerve[k];
        sp = Math.min(sp, this.u_walk[k]);
        rn = Math.min(rn, this.u_run[k]);
      });
      g.n0 = g.start = g.alive = g.men.length;
      g.nerve0 = g.nerve = nv / Math.max(1, g.n0);
      g.speed = sp;
      g.runs = rn;
      if (this.makes[g.side]) this._spirit(g);
      if (g.free && !g.engine && this.sides[g.side].form) {
        const f = form_of(this.sides[g.side], g.kind);
        if (f !== 'line') {
          this._shape(g, f);
          g.form_t = 0;
        }
      }
      g.wide = this._wide(g);
    }
    _spirit(g) {
      const m = this.makes[g.side];
      let r = 0;
      for (const i of g.men) r += m.rank(Battle.KINDS[this.kind[i]]);
      g.nerve0 = g.nerve = clamp(g.nerve * m.heart + m.nerve + (WAR.rank.nerve * r) / Math.max(1, g.men.length), 0.15, 1);
    }
    // A new shape: another place for every man. It is worth nothing until they stand in it.
    _shape(g, form) {
      const f = F[form],
        m = this.makes[g.side];
      g.form = form;
      g.form_t = this.t + F.time;
      g.gap = (g.gap0 * f.gap) / 0.95;
      g.pace = (m ? m.speed : 1) * f.speed;
    }
    _wide(g) {
      return g.form === 'wedge' ? 2 * Math.ceil(Math.sqrt(g.men.length)) - 1 : clamp(Math.ceil(Math.sqrt(g.men.length * 2.2)), 2, 16);
    }

    // An engine that stands for n of them: n times the blow, n times the wood.
    _many(e, n) {
      e.many = n;
      if (n > 1) {
        e.def = { ...e.def, dmg: e.def.dmg * n };
        e.hp = e.hp_max *= n;
      }
    }
    // Groups of at most 32 by kind, engines with their crews.
    _raise(side, units, engines, home) {
      const out = [],
        left = { ...units },
        ids = (k) => Battle.KINDS.indexOf(k);
      const eng = { ram: 0, ladder: 0, tower: 0, thrower: 0, shield: 0, ...engines },
        long = eng.long_ladder || 0;
      eng.ladder += long;
      for (const kind of ENGINES) {
        if (!(eng[kind] > 0)) continue;
        const K = this.scale, // one engine on the field stands for as many as one man does for men
          all = Math.ceil(eng[kind] / K),
          teams = kind === 'ladder' && side === 1 && this.hot && all > 3 ? Math.min(4, Math.ceil(all / 2)) : 1; // four ladders and more are shared out: one lost group does not take them all
        for (let team = 0, done = 0; team < teams; team++) {
          const mine = Math.ceil((all - done) / (teams - team)),
            g = this._make(side, kind, home);
          let need = mine * Armies.row('ENGINE', kind).crew;
          for (const k of HANDS) {
            const n = Math.min(need, left[k] || 0, k === 'crew' ? 999 : Math.ceil((left[k] || 0) / 2));
            if (n > 0) {
              this._fill(g, ids(k), n);
              left[k] -= n;
              need -= n;
            }
            if (need <= 0) break;
          }
          if (!g.men.length) {
            this.groups.pop();
            break;
          }
          this._ready(g);
          for (let x = done * K; x < Math.min(eng[kind], (done + mine) * K); x += K)
            this._many(this._engine(kind === 'ladder' && x < long ? 'long_ladder' : kind, g), Math.min(K, eng[kind] - x));
          done += mine;
          out.push(g);
        }
      }
      for (const [k, men, put] of this._bands(side, left)) {
        let n = men;
        const parts = Math.ceil(n / 32);
        for (let x = parts; x > 0; x--) {
          const g = this._make(side, k, home),
            m = Math.ceil(n / x);
          this._fill(g, ids(k), m);
          n -= m;
          this._ready(g);
          if (put) {
            g.zone = put.z;
            const f = put.form ? form_of(put, k) : g.form;
            if (f !== g.form) {
              this._shape(g, f);
              g.form_t = 0;
              g.wide = this._wide(g);
            }
          }
          out.push(g);
        }
      }
      return out;
    }
    // Who stands together: [kind, figures, row of the plan or null]. Without a plan, or for zones nobody knows, all of a kind.
    _bands(side, left) {
      const out = [],
        put = (!this.placed[side] && this.sides[side].plan?.put) || [];
      this.placed[side] = true;
      for (const q of put) {
        const n = Math.min(left[q.k] || 0, Math.ceil(q.n / this.scale));
        if (!(n > 0) || !Number.isFinite(ZONES[q.z]?.x)) continue;
        out.push([q.k, n, q]);
        left[q.k] -= n;
      }
      for (const k of Battle.KINDS) if (left[k] > 0) out.push([k, left[k], null]);
      return out;
    }
    _units(side) {
      const u = { ...(this.sides[side].units || {}) },
        h = this._hero(side);
      if (h) u['hero_' + h.id] = 1;
      return this._figures(side, u);
    }

    // A side that comes from a point forms up there, not on the best ground near it.
    _muster(rim, on) {
      const f = this.sides[1].from;
      return f && typeof f === 'object' ? this._spot(V(clamp(f.x, -59, 59), clamp(f.y, -59, 59)), on) : super._muster(rim, on);
    }
    _rim(ang) {
      const f = this.sides[1].from;
      return f && typeof f === 'object' ? this._free_near(V(clamp(f.x, -59, 59), clamp(f.y, -59, 59))) : super._rim(ang);
    }
    // The nearest tile marked in `on`, however far.
    _spot(p, on) {
      let best = p,
        bd = Infinity;
      for (let t = 0; t < T; t++)
        if (on[t] && this.shut[t] === 0) {
          const d = (tx(t) - p.x) ** 2 + (ty(t) - p.y) ** 2;
          if (d < bd) {
            bd = d;
            best = V(tx(t), ty(t));
          }
        }
      return bd < 0.5 ? p : best;
    }
    // The ground within a short walk of p: nobody begins on the far bank of a river.
    _by(p, on, far = 46) {
      const near = new Uint8Array(T),
        a = tile(p.x, p.y);
      if (!on[a]) return on;
      let row = [a];
      near[a] = 1;
      for (let k = 0; k < far && row.length; k++) {
        const next = [];
        for (const t of row)
          for (const [d, ok] of [
            [1, t % N < N - 1],
            [-1, t % N > 0],
            [N, t < T - N],
            [-N, t >= N],
          ])
            if (ok && !near[t + d] && on[t + d] && this.shut[t + d] === 0) {
              near[t + d] = 1;
              next.push(t + d);
            }
        row = next;
      }
      return near;
    }
    // Who springs an ambush or comes upon a camp begins close by.
    _where(side) {
      if (this.hot && !this.home) return this._apart(side);
      const p = this._from(side),
        near = this.first >= 0 ? this.first === side && WAR.ambush.from : this.sleep && side === 1 && WAR.raid.from;
      if (!near) return p;
      const o = this._from(1 - side),
        l = dist(p, o) || 1;
      return l <= near ? p : V(o.x + ((p.x - o.x) * near) / l, o.y + ((p.y - o.y) * near) / l);
    }
    // With a plan there is time to walk up: FIGHT.start tiles between the two. Whoever springs an ambush or raids a camp moves, else both make room.
    _apart(side) {
      const S = FIGHT.start,
        p = this._from(side),
        o = this._from(1 - side),
        l = dist(p, o),
        u = l > 0.1 ? V((p.x - o.x) / l, (p.y - o.y) / l) : V(0, side ? -1 : 1),
        who = this.first >= 0 ? this.first : this.sleep ? 1 : -1,
        want = this.first >= 0 ? S.ambush : this.sleep ? S.raid : S.field;
      if (who >= 0) return who === side ? V(o.x + u.x * want, o.y + u.y * want) : p;
      if (l >= want) return p;
      // both step back; who has no room left leaves the rest to the other
      const room = (q, x, y) =>
          Math.max(0, Math.min(x ? (x > 0 ? 55 - q.x : 55 + q.x) / Math.abs(x) : 99, y ? (y > 0 ? 55 - q.y : 55 + q.y) / Math.abs(y) : 99)),
        a = room(p, u.x, u.y),
        b = room(o, -u.x, -u.y),
        half = (want - l) / 2,
        go = Math.min(a, half + Math.max(0, half - b));
      return V(p.x + u.x * go, p.y + u.y * go);
    }
    _from(side) {
      const f = this.sides[side].from,
        far = side ? 34 : 0;
      if (f && typeof f === 'object') return V(clamp(f.x, -57, 57), clamp(f.y, -57, 57));
      return typeof f === 'number' ? V(Math.sin(f) * (far || 20), Math.cos(f) * (far || 20)) : V(0, side ? -34 : 0);
    }
    _stand(side, gs, p, to, on) {
      const l = dist(p, to) || 1,
        dir = V((to.x - p.x) / l, (to.y - p.y) / l),
        zones = new Map();
      for (const g of gs) zones.set(g.zone, [...(zones.get(g.zone) || []), g]);
      for (const [z, all] of zones) {
        const o = z ? zone_at(this, z, p, dir) : V(0, 0);
        for (const f of this._form(all, V(p.x - dir.y * o.x - dir.x * o.y, p.y + dir.x * o.x - dir.y * o.y), dir))
          this._put(f.g, f.p, f.wide, dir, on);
      }
    }
    _put(g, p, wide, dir, on) {
      g.a = this._free_near(p, on);
      g.p = V(g.a.x, g.a.y);
      g.wide = wide;
      g.dir = g.face = dir;
      g.men.forEach((i, x) => {
        const q = this._free_near(this._slot(g, x), on);
        this.px[i] = this.lx[i] = this.tx[i] = this.bx[i] = q.x;
        this.py[i] = this.ly[i] = this.ty[i] = this.by[i] = q.y;
        this.pz[i] = this.gz[i] = this.w.height(q);
        this.face[i] = Math.atan2(dir.x, dir.y);
      });
      for (const e of this.engines)
        if (e.group === g.id) {
          const q = this._eslot(g, e);
          e.p = this._free_near(q, on);
          e.y = this.w.height(e.p);
          e.angle = Math.atan2(dir.x, dir.y);
        }
    }

    _place_own() {
      this._floods = [];
      // walls, towers and traps of a neighbour have no part in this
      const its = (id) => {
        const q = this.w.pieces.get(id);
        return this.home && !!q && (!this.w.place || !q.place || q.place === this.w.place);
      };
      this.guns = this.guns.filter((g) => its(g.id));
      this.traps = this.traps.filter((t) => its(t.id));
      this._its = its;
      this._set_works();
      if (this.home) {
        this._garrison();
        return;
      }
      const u = this._units(0),
        at = this._where(0),
        on = (this._ground = this.nav.flood(this._big(at))),
        gs = this._raise0(u, at, on),
        foe = this._where(1);
      const p0 = this._spot(at, on);
      this._stand(0, gs, p0, foe, this._by(p0, on));
      for (const g of gs) g.home = this._edge(g.a, V(g.a.x - foe.x, g.a.y - foe.y), on);
    }
    _raise0(u, at, on) {
      this._floods[HOLD] = on;
      return this._raise(0, u, this.sides[0].engines, this._spot(at, on));
    }
    // A tile near p from which much of the land can be reached.
    _big(p) {
      let best = this._free_near(p),
        most = -1;
      if (typeof this.sides[0].from === 'object' && this.sides[0].from) {
        // a yard with walls round it is ground enough, a small one when both sides stand in it
        const on = this.nav.flood(best),
          n = on.reduce((a, c) => a + c, 0),
          in_ = (s) => {
            const q = this._free_near(this._where(s));
            return on[tile(q.x, q.y)] === 1;
          };
        if (n >= 400 || (n >= 60 && in_(0) && in_(1))) return best;
      }
      for (const q of [p, V(p.x + 9, p.y), V(p.x - 9, p.y), V(p.x, p.y + 9), V(p.x, p.y - 9), V(p.x * 0.6, p.y * 0.6), V(0, 14), V(0, -14)]) {
        const s = this._free_near(q),
          n = this.nav.flood(s).reduce((a, c) => a + c, 0);
        if (n > most * 1.15) {
          most = n;
          best = s;
        }
        if (n > T / 3) break;
      }
      return best;
    }
    // Where a side leaves the field: the rim behind it.
    _edge(p, d, on) {
      const l = Math.hypot(d.x, d.y) || 1;
      let best = p,
        bv = Infinity;
      for (let t = 0; t < T; t += 1) {
        if (!on[t]) continue;
        const x = tx(t),
          y = ty(t),
          m = Math.max(Math.abs(x), Math.abs(y));
        if (m < 58) continue;
        const v = Math.hypot(x - p.x, y - p.y) - (((x - p.x) * d.x + (y - p.y) * d.y) / l) * 0.7;
        if (v < bv) {
          bv = v;
          best = V(x, y);
        }
      }
      return best;
    }
    // The people of a castle let their own drawbridge down for their own men, never for the others.
    _tile(t) {
      super._tile(t);
      if (this._mybr && this.shut[t] === 1 && this._mybr.has(t) && !this.w.pieces.get(this._mybr.get(t)).dead) this.mine[t] = 1;
    }
    _bridges() {
      for (const q of this._gates)
        if (q.sub === 'bridge' && !q.dead && this._mybr.size) {
          const down = this.groups.some(
            (g) => g.side === 0 && g.free && g.alive && g.men.some((i) => Math.hypot(this.px[i] - q.p.x, this.py[i] - q.p.y) < 8),
          );
          if (q.raised === down) {
            q.raised = !down;
            this.events.push({ e: 'bridge', id: q.id, down, p: V(q.p.x, q.p.y) });
          }
        }
    }
    _garrison() {
      this._mybr = new Map();
      for (const q of this._gates)
        if (q.sub === 'bridge' && !q.dead)
          for (const t of this.w.bridge_tiles(q)) {
            this._mybr.set(t, q.id);
            this._tile(t);
          }
      const u = this._units(0),
        spots = (this._spots = this._find_spots().filter((s) => this._its(s.id))),
        groups = new Map(),
        made = []; // every one of them: of one kind there can be several
      const at = this.hot ? posts(this) : null; // with a plan: who looks after which way in
      const into = (i, k, posted, z = '') => {
        const key = k + (posted ? '+' : '-') + z;
        let g = groups.get(key);
        if (!g || g.men.length >= 40) {
          g = this._make(0, k, this.door);
          g.free = false;
          g.zone = z;
          made.push(g);
          groups.set(key, g);
        }
        this.group[i] = g.id;
        g.men.push(i);
        this.out[i] = 0;
      };
      let ring = 0;
      for (const q of this.w.pieces.values()) if (q.kind === 'wall' && !q.dead && this._its(q.id)) ring += q.w;
      // a village or a camp with a hole in its ring: nobody stands on walls that one can walk past
      if (ring >= 25 && this.keep.kind === 'house') {
        const d = this.nav.free_near(this.door),
          on = this.nav.flood(this._rim(0));
        if (d < 0 || on[d]) {
          ring = 0;
          spots.length = 0;
        }
      }
      this.bare = ring < 25; // no walls to speak of: they stand before the door, in groups that take orders
      const loose = {},
        stay = this.bare ? (k, id) => k !== 'mason' && k !== 'hero_bram' && !(this.u_range[id] > 0 && spots.some((s) => s.who < 0)) : () => false;
      const hidden = {},
        out = at && this.sides[0].plan.put.some((q) => q.z === 'HD') ? hide_out(this, this._to(this.door, this._where(1))) : null;
      const take = (i, ok, p = null) => {
        const s = p
          ? spots.reduce((a, s) => (s.who < 0 && ok(s) && (!a || dist(s.p, p) - s.v * 0.3 < dist(a.p, p) - a.v * 0.3) ? s : a), null)
          : spots.find((s) => s.who < 0 && ok(s));
        if (s) this._post(i, s);
        return !!s;
      };
      for (const k of Battle.KINDS)
        for (let m = 0, n = u[k] || 0; m < n; m++) {
          const id = Battle.KINDS.indexOf(k);
          if (stay(k, id)) {
            loose[k] = (loose[k] || 0) + 1;
            continue;
          }
          const w = at && k !== 'mason' && !k.startsWith('hero_') ? at(k) : null;
          if (w?.z === 'HD' && out) {
            hidden[k] = (hidden[k] || 0) + 1;
            continue;
          }
          const i = this._add(id, 0, this.door, 255);
          if (k === 'mason' || k === 'hero_bram') {
            this.mode[i] = M.MASON;
            into(i, k, false);
          } else if (w) into(i, k, !!w.p && take(i, (s) => this.u_range[id] > 0 || s.kind === 'wall', w.p), w.z);
          else into(i, k, this.u_range[id] > 0 ? take(i, () => true) : cls(k) === 1 && m * 2 < n && take(i, (s) => s.kind === 'wall'));
        }
      this._yard();
      const on = (this._floods[HOLD] = new Uint8Array(T));
      for (let t = 0; t < T; t++) on[t] = this.mine[t] > 0 ? 1 : 0;
      for (const g of made) {
        this._ready(g);
        g.p = g.a = this._middle(g.men);
        g.dir = V(0, 1);
      }
      if (sum_of(loose)) {
        const foe = this._where(1),
          d = this._to(this.door, foe),
          gs = this._raise(0, loose, {}, this.door);
        this._stand(0, gs, this._spot(V(this.door.x + d.x * 7, this.door.y + d.y * 7), on), foe, on);
        for (const g of gs) g.home = V(this.door.x, this.door.y);
      }
      if (sum_of(hidden)) {
        const on = this.nav.flood(this._free_near(out)),
          gs = this._raise(0, hidden, {}, out);
        this._stand(0, gs, this._spot(out, on), this.door, on);
        for (const g of gs) {
          g.zone = 'HD';
          g.home = V(out.x, out.y);
        }
      }
    }

    _place_army() {
      const ai = this.sides[1].control === 'ai' && !this.sides[1].plan?.strat; // a king with a plan storms by it, like you
      if (this.home && ai) {
        // a lord's army storms the way the twelve sieges do
        this._figures(1, this.sides[1].units || {}); // army.parts are figures already: who they stand for
        const h = this._hero(1),
          parts = this.army.parts,
          ride = parts.filter((q) => cls(q.kind) === 4);
        this.army.parts = parts.filter((q) => cls(q.kind) !== 4);
        if (h) this.army.parts.push({ kind: 'hero_' + h.id, count: 1, at: 0 });
        if (!this.army.parts.some((q) => Armies.is_unit(q.kind))) {
          this.army.parts = ride.map((q) => ({ ...q }));
          ride.length = 0;
        } // nobody else came: they get off their horses
        super._place_army();
        for (const g of this.groups)
          if (g.side) {
            g.n0 = g.start;
            g.nerve0 = g.nerve;
            g.runs = 2.5;
            if (this.makes[1]) this._spirit(g);
          }
        if (ride.length) {
          const g0 = this.groups.find((g) => g.side),
            gs = this._raise(1, Object.fromEntries(ride.map((q) => [q.kind, q.count])), {}, g0.home),
            l = dist(g0.home, this.door) || 1;
          this._stand(
            1,
            gs,
            V(g0.home.x + ((g0.home.x - this.door.x) / l) * 6, g0.home.y + ((g0.home.y - this.door.y) / l) * 6),
            this.door,
            this._floods[0],
          );
        }
        this._names();
        return;
      }
      let at, on, foe;
      if (this.home) {
        const rim = this._rim(this.army.from[0]);
        on = this.nav.flood(rim);
        at = this._muster(rim, on);
        foe = this.door;
        this._ground = on;
      } else {
        on = this._ground;
        at = this._spot(this._where(1), on);
        foe = this.groups.length ? this.groups[0].p : V(0, 0);
      }
      this._floods[0] = on;
      const gs = this._raise(1, this._units(1), this.sides[1].engines, at);
      this._stand(1, gs, at, foe, this._by(at, on));
      for (const g of gs) g.home = this._edge(g.a, V(g.a.x - foe.x, g.a.y - foe.y), on);
    }
    _names() {
      for (const g of this.groups)
        if (g.side && !g.free && g.role === g.kind) {
          const c = new Map();
          for (const i of g.men) c.set(this.kind[i], (c.get(this.kind[i]) || 0) + 1);
          let best = 6,
            bn = 0;
          for (const [k, n] of c)
            if (n > bn) {
              bn = n;
              best = k;
            }
          g.kind = Battle.KINDS[best];
          g.n0 = g.n0 || g.start;
          if (this.sides[1].form && form_of(this.sides[1], g.kind) === 'shields') {
            this._shape(g, 'shields');
            g.form_t = 0;
          }
        }
    }
    _first_plans() {
      if (this.home && this.sides[1].control === 'ai' && !this.sides[1].plan?.strat) {
        const all = this.groups;
        this.groups = all.filter((g) => g.side && !g.free); // the storming code sees its own bodies only
        // ids are places in the list everywhere else, so give it a list with the same ids
        const was = this.groups;
        this.groups = all;
        if (was.length) super._first_plans();
      }
      this.sides.forEach((s, x) => {
        const o = { skill: s.skill, plan: s.plan };
        if (s.control === 'ai') this.minds[x] = new General(this, x, { ...o, style: s.style || s.owner || '' });
        else if (s.plan || (s.captain && !this.home)) this.minds[x] = new General(this, x, { ...o, style: 'you' });
      }); // the captain leads your men until you do
      this._surprise();
    }

    // ================================================================ formation

    // Where man x of a group belongs. The anchor g.a is the middle of the block.
    _slot(g, x) {
      if (g.form === 'wedge') {
        const n = g.men.length,
          rows = Math.ceil(Math.sqrt(n)),
          r = Math.sqrt(x) | 0,
          inn = r === rows - 1 ? n - r * r : 2 * r + 1,
          c = (x - r * r - (inn - 1) / 2) * g.gap,
          b = (r - (rows - 1) * 0.6) * g.gap * 1.05,
          f = g.dir;
        return V(clamp(g.a.x - f.y * c - f.x * b, -61.3, 61.3), clamp(g.a.y + f.x * c - f.y * b, -61.3, 61.3));
      }
      const rows = Math.ceil(g.men.length / g.wide),
        r = (x / g.wide) | 0,
        inn = r === rows - 1 ? g.men.length - r * g.wide : g.wide;
      const c = ((x % g.wide) - (inn - 1) / 2) * g.gap,
        b = (r - (rows - 1) / 2) * g.gap * (g.gap0 > 2 ? 1.5 : 1.05), // machines are longer than wide
        f = g.dir;
      return V(clamp(g.a.x - f.y * c - f.x * b, -61.3, 61.3), clamp(g.a.y + f.x * c - f.y * b, -61.3, 61.3));
    }
    _eslot(g, e) {
      let k = 0,
        n = 0;
      for (const o of this.engines)
        if (o.group === g.id && o.state !== 'dead') {
          if (o === e) k = n;
          n++;
        }
      const c = (k - (n - 1) / 2) * (e.kind === 'ladder' ? 2.2 : 3.6),
        f = g.dir;
      return V(clamp(g.a.x - f.y * c, -61, 61), clamp(g.a.y + f.x * c, -61, 61));
    }
    // Everybody takes the place nearest to where he is, front first, so a block never walks through itself.
    _dress(g) {
      const { px, py } = this,
        f = g.dir,
        ahead = (i) => px[i] * f.x + py[i] * f.y,
        side = (i) => -px[i] * f.y + py[i] * f.x;
      const men = g.men.filter((i) => this.act[i] < DIE).sort((a, b) => ahead(b) - ahead(a) || a - b),
        out = [];
      if (g.form === 'wedge')
        for (let r = 0; r * r < men.length; r++) out.push(...men.slice(r * r, (r + 1) * (r + 1)).sort((a, b) => side(a) - side(b) || a - b));
      else for (let r = 0; r < men.length; r += g.wide) out.push(...men.slice(r, r + g.wide).sort((a, b) => side(a) - side(b) || a - b));
      out.forEach((i, x) => {
        this.slot[i] = x;
      });
      g.men = out;
    }
    // Several groups as one army: foot in front, archers behind, horses on the wings, engines last. width: how long the front shall be (0 = as it comes).
    _form(gs, c, dir, width = 0) {
      const out = [],
        s = V(-dir.y, dir.x),
        at = (g, a, b, wide) => out.push({ g, p: V(clamp(c.x + s.x * a + dir.x * b, -60, 60), clamp(c.y + s.y * a + dir.y * b, -60, 60)), wide });
      const row = (list, ahead, total) => {
        if (!list.length) return [0, 0];
        const men = list.reduce((a, g) => a + g.men.length, 0),
          w = list.map((g) =>
            total ? clamp(Math.round(((total - (list.length - 1) * 1.2) * g.men.length) / men / g.gap), 1, g.men.length) : this._wide(g),
          );
        const size = list.map((g, x) => (g.engine ? 4 * this.engines.filter((e) => e.group === g.id && e.state !== 'dead').length : w[x] * g.gap)),
          all = size.reduce((a, b) => a + b, 0) + (list.length - 1) * 1.2;
        let x = -all / 2,
          deep = 0;
        list.forEach((g, k) => {
          at(g, x + size[k] / 2, ahead, w[k]);
          x += size[k] + 1.2;
          deep = Math.max(deep, Math.ceil(g.men.length / w[k]) * g.gap);
        });
        return [all, deep];
      };
      const lead = gs.filter((g) => g.kind.startsWith('hero_')),
        tail = gs.filter((g) => g.engine),
        rear = gs.length > 1 ? gs.filter((g) => g.kind === 'scout' || g.kind === 'sapper') : [],
        horse = gs.filter((g) => !g.engine && this._cls(g) === 4),
        bows = gs.filter((g) => !g.engine && this._cls(g) === 0 && !lead.includes(g));
      let foot = gs.filter((g) => !g.engine && this._cls(g) > 0 && this._cls(g) < 4 && !lead.includes(g) && !rear.includes(g));
      foot = foot
        .map((g, k) => [g, this._cls(g) === 2 ? 0 : 1, k])
        .sort((a, b) => a[1] - b[1] || a[2] - b[2])
        .reduce((l, q, k) => (k % 2 ? l.push(q[0]) : l.unshift(q[0]), l), []); // the best blades in the middle
      const only = !foot.length && !bows.length;
      const [len, deep] = foot.length ? row(foot, 0, width) : row(bows, 0, width);
      let back = deep / 2 + 2.6;
      if (foot.length && bows.length) {
        const [, d] = row(bows, -(back + 1.5), width || Math.max(len, 8));
        back += d + 2;
      }
      if (only) row(horse, 0, width);
      else
        horse.forEach((g, k) => {
          const w = this._wide(g),
            sd = k % 2 ? -1 : 1;
          at(g, sd * (len / 2 + 3 + (w * g.gap) / 2 + (k >> 1) * (w * g.gap + 2)), 0, w);
        });
      if (rear.length) {
        const [, d] = row(rear, rear.length === gs.length ? 0 : -(back + 1.5));
        back += d + 2;
      }
      if (tail.length) {
        row(tail, gs.length === tail.length ? 0 : -(back + 2));
        back += 4;
      }
      lead.forEach((g, k) => at(g, (k - (lead.length - 1) / 2) * 3, gs.length === lead.length ? 0 : -(deep / 2 + 1.3), 1));
      return out;
    }
    _cls(g) {
      return cls(g.kind);
    }

    // ================================================================ orders

    // The one door for the player and the lords. Answers {ok, why}. by: whose order it is (default: the player's).
    // With a plan the general stays: groups you order are yours (g.by), 'give' hands them back, 'take' takes them without another order.
    // auto: an order given in your name, which takes nobody away from him.
    order(o, by = this.you) {
      const no = (why) => ({ ok: false, why });
      if (this.over !== '') return no('The fight is over.');
      if (o.do === 'pour' || o.do === 'light') return this._o_work(o, by);
      if (o.do === 'duel') return duel_order(this, by, o);
      if (o.do === 'power' && o.power === 'hero') return hero_deed(this, by);
      if (o.do === 'power' && by === this.you && !this._mind) this.hand_ = true; // general.js: the first chance is his
      if (o.do === 'power') return power_do(this, by, o.power, o) || no('That cannot be done here.');
      if (o.do === 'moment') return this.minds[by]?.answer(o.id, o.a) || no('Nobody asked.');
      const gs = [...new Set(o.groups || [])]
        .map((id) => this.groups[id])
        .filter(
          (g) =>
            g && (by < 0 || g.side === by) && g.alive > 0 && g.state !== 'rout' && g.state !== 'back' && !g.quit && !(this._mind && (g.by === 'you' || g.sworn > this.t || this._keeps(g))),
        );
      if (!gs.length) return no((o.groups || []).length ? 'They are gone or running.' : 'Nobody is chosen.');
      const side = gs[0].side;
      if (this.sides[side].plan) {
        if (o.do === 'give' || o.do === 'take') {
          if (by !== this.you) return no('They are not yours.');
          for (const g of gs) g.by = o.do === 'take' ? 'you' : '';
          if (o.do === 'give') {
            for (const g of gs) this._keep(g);
            this.minds[side]?.joined(gs);
          }
          return { ok: true, why: '' };
        }
        if (by === this.you && !this._mind && !o.auto) {
          this.led_ = true;
          for (const g of gs) g.by = 'you';
        }
      } else if (by === this.you) {
        this.led_ = true;
        if (!this._mind) this.minds[by] = null;
      } // somebody leads here, and the captain steps back
      if (by === this.you && o.do === 'form') for (const g of gs) g.asked = true;
      else if (by === this.you && !this._mind && !o.auto && !['storm', 'ladder', 'ram', 'fill'].includes(o.do)) for (const g of gs) g.bid = '';
      switch (o.do) {
        case 'form':
          return this._o_form(gs, o);
        case 'go':
          return this._o_go(gs, o);
        case 'attack':
        case 'charge':
          return this._o_attack(gs, o);
        case 'hold':
          for (const g of gs)
            if (g.free || g.side) {
              this._release(g);
              g.way = null;
              g.target = g.focus = -1;
              g.a = this._here(g);
              this._dress(g);
              g.order = { do: 'hold', done: true };
            }
          return { ok: true, why: '' };
        case 'loose':
          return this._o_loose(gs, o);
        case 'back':
          return this._o_back(gs, o);
        case 'storm':
        case 'ladder':
        case 'ram':
        case 'fill':
          return side === 0 ? no(this.home ? 'That is your own castle.' : 'There is nothing to storm.') : this._o_storm(gs, o);
        case 'post':
          return this._o_post(gs, o);
        case 'round':
          return this._o_round(gs, o);
        case 'dig':
          return this._o_dig(gs);
        case 'cover':
          return this._o_cover(gs, o);
      }
      return no('What should they do?');
    }
    // Given back, they first end what you told them: a ram stays at its gate. Only what is clearly better frees them: the piece has fallen, another way in is open, or it takes for ever.
    _keep(g) {
      g.kept = null;
      if (!g.free && g.party?.piece) g.kept = { piece: g.party.piece, until: this.t + 150 };
      else if (g.order && !g.order.done && ['go', 'attack', 'charge'].includes(g.order.do)) g.kept = { do: g.order.do, until: this.t + 20 };
    }
    _keeps(g) {
      const k = g.kept;
      if (!k) return false;
      const on = k.until > this.t && (k.piece
            ? g.party?.piece === k.piece && !this.w.pieces.get(k.piece)?.dead && !this.minds[g.side]?.script?.opened
            : g.order?.do === k.do && !g.order.done);
      if (!on) g.kept = null;
      return on;
    }
    _o_form(gs, o) {
      const f = F[o.form];
      if (!f || !f.gap) return { ok: false, why: 'What formation should they take?' };
      let done = 0,
        why = '';
      for (const g of gs) {
        if (g.engine) {
          why ||= 'Siege engines cannot hold a formation.';
          continue;
        }
        if (!g.free && g.side === 0) {
          why ||= 'At their posts they fight as they stand.';
          continue;
        }
        if (!g.free && o.form !== 'line' && o.form !== 'shields') {
          why ||= 'While they storm they can only raise their shields.';
          continue;
        }
        if (f.who && !f.who.includes(g.kind)) {
          why ||= o.form === 'shields' ? 'These men carry no shields that are big enough.' : 'They cannot ride or run in a wedge.';
          continue;
        }
        done++;
        if (g.form === o.form) continue;
        this._shape(g, o.form);
        if (g.free) {
          if (!g.way) {
            g.wide = this._wide(g);
            if (g.busy < 0.1) g.a = this._here(g);
          }
          this._dress(g);
        }
        this.events.push({ e: 'form', group: g.id, form: o.form, p: V(g.p.x, g.p.y) });
      }
      return done ? { ok: true, why: done < gs.length ? why : '' } : { ok: false, why };
    }
    // Oil and fire by hand.
    _o_work(o, by) {
      const no = (why) => ({ ok: false, why }),
        kind = o.do === 'pour' ? 'oil' : 'ditch',
        all = this.works.filter((q) => q.kind === kind);
      if (by === 1 || !this.home) return no('Only the people of a castle can do that.');
      if (!all.length) return no(kind === 'oil' ? 'There is no oil over a gate here.' : 'There is no fire ditch here.');
      let q = o.piece ? all.find((q) => q.id === o.piece) : null;
      if (!q) {
        const p = o.p || this.door,
          v = (q) => (q.state === 'ready' ? 0 : 500) - (o.p ? 0 : this._work_in(q).length * 20) + dist(q.p, p);
        q = all.slice().sort((a, b) => v(a) - v(b))[0];
      }
      const why = kind === 'oil' ? this._pour(q, 0) : this._light_ditch(q, 0);
      return { ok: !why, why };
    }
    _here(g) {
      return this._free_near(this._middle(g.men.filter((i) => this.act[i] < DIE)));
    }
    // Takes a group out of whatever it was busy with and puts it under direct orders.
    _release(g) {
      if (g.free) return;
      g.free = true;
      g.plan = NO_PLAN;
      g.follow = null;
      g.role = 'foot';
      g.party = null;
      g.state = 'work';
      g.a = this._here(g);
      g.trail = [];
      for (const i of g.men) {
        if (this.act[i] >= DIE) continue;
        this.out[i] = 1;
        this.job[i] = 0;
        this._routes[i] = null;
        this.gp[i] = 0;
        this.stk[i] = 0;
        this.lx[i] = this.px[i];
        this.ly[i] = this.py[i];
        if (this.mode[i] === M.CLIMB) {
          if (this.cnext[i] !== M.FLEE) this.cnext[i] = M.GROUP;
        } else if (this.mode[i] !== M.CREW || !g.engine) {
          if (this.mode[i] === M.CREW) this._unhand(i);
          this.mode[i] = M.GROUP;
        }
        if (g.side === 0) for (const s of this._spots || []) if (s.who === i) s.who = -1;
      }
      for (const e of this.engines)
        if (e.group === g.id && e.state !== 'dead' && e.state !== 'up') {
          e.state = 'move';
          e.spot = null;
          e.target = 0;
          e.round = null;
          e.idle = null;
        }
    }
    _unhand(i) {
      const e = this.engines[this.eng[i]];
      if (e) e.hands = e.hands.filter((j) => j !== i);
      this.eng[i] = -1;
    }
    _cost(g) {
      return g.side === 0 ? this.mine : this.theirs;
    }
    // The nearest place to p that this group can walk to.
    _reach(g, p) {
      p = this._free_near(V(clamp(p.x, -60.5, 60.5), clamp(p.y, -60.5, 60.5)));
      const a = this._free_near(g.a);
      if (this._joins(g.side, a, p)) return p;
      const P = this._patch_of(g.side),
        k = P[tile(a.x, a.y)];
      let best = a,
        bd = Infinity;
      for (let t = 0; t < T; t++)
        if (P[t] === k && this.shut[t] === 0) {
          const d = (tx(t) - p.x) ** 2 + (ty(t) - p.y) ** 2;
          if (d < bd) {
            bd = d;
            best = V(tx(t), ty(t));
          }
        }
      return best;
    }
    _patch_of(side) {
      this._joined(V(0, 0), V(0, 0)); // brings theirs up to date
      if (side) return this._patch;
      if (this._patch0_at !== this._patch_n) {
        this._patch0_at = this._patch_n;
        this._patches(this.mine, (this._patch0 ||= new Int32Array(T)));
      }
      return this._patch0;
    }
    _joins(side, a, b) {
      const P = this._patch_of(side),
        k = P[tile(a.x, a.y)];
      return k > 0 && k === P[tile(b.x, b.y)];
    }

    _march(g, p, face, wide, run) {
      this._release(g);
      if (dist(g.a, g.p) > 5 || !this._joins(g.side, this._free_near(g.p), this._free_near(g.a))) {
        g.a = this._here(g);
        g.trail = [];
      }
      const to = this._reach(g, p);
      g.wide = clamp(wide || g.wide, 1, 40);
      g.face = face;
      g.run = run;
      g.goal = to;
      g.arrived = 0;
      this._path(g, to);
      const d = V(to.x - g.a.x, to.y - g.a.y),
        l = Math.hypot(d.x, d.y);
      if (l > 3) g.dir = V(d.x / l, d.y / l);
      else if (face) g.dir = face;
      this._dress(g);
      return dist(to, p) < 3;
    }
    _path(g, to) {
      g.goal = to;
      g.repath = this.t;
      if (dist(g.a, to) < 0.4) {
        g.way = null;
        return;
      }
      if (this._fair(g.a, to)) {
        g.way = [V(g.a.x, g.a.y), to];
        g.s = 0;
        return;
      }
      const from = this._free_near(g.a),
        P = this.way(from, to, g.side === 0);
      if (!P) {
        g.way = null;
        return;
      }
      P[P.length - 1] = to;
      const out = [P[0]]; // fewer corners: straight where the ground allows
      for (let k = 0; k < P.length - 1;) {
        let j = k + 1;
        for (const step of [24, 12, 6, 3, 2]) {
          const q = Math.min(P.length - 1, k + step);
          if (q > j && this._fair(P[k], P[q])) {
            j = q;
            break;
          }
        }
        out.push(P[j]);
        k = j;
      }
      g.way = out;
      g.s = 0;
    }
    // Dry and firm all the way?
    _fair(a, b) {
      const d = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)),
        m = Math.floor(d * 2) + 1;
      for (let k = 0; k <= m; k++) {
        const f = k / m,
          t = tile(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
        if (this.shut[t] !== 0 || this.foot[t] < 0.7) return false;
      }
      return true;
    }
    _o_go(gs, o) {
      if (!o.p) return { ok: false, why: 'Where to?' };
      if (gs[0].side === 0 && this.home && o.piece) return this._o_post(gs, o);
      let c = o.p,
        width = o.width || 0,
        dir = null;
      const x = gs.reduce((a, g) => a + g.p.x, 0) / gs.length,
        y = gs.reduce((a, g) => a + g.p.y, 0) / gs.length;
      if (o.to && dist(o.p, o.to) > 1.5) {
        width = dist(o.p, o.to);
        c = V((o.p.x + o.to.x) / 2, (o.p.y + o.to.y) / 2);
        dir = V(-(o.to.y - o.p.y) / width, (o.to.x - o.p.x) / width);
        const f = this._near_group(1 - gs[0].side, c),
          look = f && dist(f.p, c) < 45 ? V(f.p.x - c.x, f.p.y - c.y) : V(c.x - x, c.y - y); // a line looks at the enemy
        if (dir.x * look.x + dir.y * look.y < 0) dir = V(-dir.x, -dir.y);
      }
      if (o.face !== undefined && o.face !== null) dir = typeof o.face === 'number' ? V(Math.sin(o.face), Math.cos(o.face)) : o.face;
      if (!dir) {
        const l = Math.hypot(c.x - x, c.y - y);
        dir = l > 1.5 ? V((c.x - x) / l, (c.y - y) / l) : gs[0].dir;
      }
      let near = true;
      const cap = gs.length > 1 ? Math.min(...gs.map((g) => (g.engine ? 9 : g.speed))) : 9;
      for (const f of this._form(gs, c, dir, width)) {
        const e = this._near_group(1 - f.g.side, f.g.p),
          run = o.run ?? (!f.g.engine && (!e || (dist(e.p, f.g.p) > 24 && dist(e.p, c) > 24)));
        if (!this._march(f.g, f.p, dir, f.wide, run)) near = false;
        f.g.cap = run ? 9 : cap;
        f.g.target = -1;
        f.g.order = { do: 'go', p: f.g.goal, face: dir, width, done: !f.g.way };
      }
      return { ok: true, why: near ? '' : 'There is no dry way there: they go as near as they can.' };
    }
    _near_group(side, p, ok = null) {
      let best = null,
        bd = Infinity;
      for (const g of this.groups)
        if (g.side === side && g.alive > 0 && g.state !== 'rout' && !g.quit && (!ok || ok(g))) {
          const d = dist(g.p, p);
          if (d < bd) {
            bd = d;
            best = g;
          }
        }
      return best;
    }
    _o_attack(gs, o) {
      let far = '';
      for (const g of gs) {
        let e = o.group !== undefined && o.group !== null ? this.groups[o.group] : null;
        if (!e || e.side === g.side || !e.alive || e.state === 'rout' || (e.state === 'back' && this._mind)) e = this._stands_near(g, o.p || g.p);
        if (!e) return { ok: false, why: 'There is nobody left to fight.' };
        this._release(g);
        g.target = e.id;
        g.focus = e.id;
        const rush = o.do === 'charge' && !(this.hot && pinned(g)); // nobody runs who keeps his head down
        if (rush !== (o.do === 'charge')) far = 'They are pinned: they move as best they can.';
        if (rush && !g.engine && this.hot && dist(g.p, e.p) > 5) this.events.push({ e: 'charge', group: g.id, to: e.id, p: V(g.p.x, g.p.y) });
        if (o.do === 'charge' && g.form === 'shields') this._shape(g, 'line'); // nobody runs behind a shield wall
        g.order = { do: rush ? 'charge' : 'attack', group: e.id, done: false };
        if (!this._closing(g, e, rush)) far = 'They cannot get at them from here.';
      }
      return { ok: true, why: far };
    }
    // Round the side of the enemy and into his back. side: 'L' or 'R' as they look, else the shorter way. Whoever meets them on the way gets the charge.
    _o_round(gs, o) {
      let why = '';
      for (const g of gs) {
        const F = this.groups.filter((e) => e.side !== g.side && e.alive > 0 && e.state !== 'rout' && !e.quit && !e.engine),
          e = (o.group !== undefined && F.find((x) => x.id === o.group)) || this._near_group(1 - g.side, g.p);
        if (!e) return { ok: false, why: 'There is nobody left to fight.' };
        if (g.engine) {
          why ||= 'Siege engines must stay on firm ground.';
          continue;
        }
        const c = this._middle_of(F.filter((x) => dist(x.p, e.p) < 40)),
          own = this.groups.filter((x) => x.side === g.side && x.alive > 0 && x.state !== 'rout' && !x.quit && !x.engine && this._cls(x) !== 4),
          d = this._to(own.length ? this._middle_of(own) : g.p, c), // as our line looks at theirs, or no side would be the nearer one
          right = V(-d.y, d.x),
          at = (p) => (p.x - c.x) * right.x + (p.y - c.y) * right.y,
          s = o.side === 'L' ? -1 : o.side === 'R' ? 1 : at(g.p) < 0 ? -1 : 1,
          edge = Math.max(FIGHT.round, ...F.filter((x) => dist(x.p, c) < 34).map((x) => at(x.p) * s + (x.wide * x.gap) / 2 + 9)),
          to = (a, b) => V(clamp(c.x + right.x * a * s + d.x * b, -57, 57), clamp(c.y + right.y * a * s + d.y * b, -57, 57));
        this._march(g, to(edge, -3), d, 0, true);
        g.cap = 9;
        g.target = g.focus = -1;
        g.order = { do: 'round', then: to(edge * 0.55, 13), leg: 0, t: this.t, done: false };
      }
      return { ok: true, why };
    }
    _middle_of(gs) {
      let x = 0,
        y = 0,
        n = 0;
      for (const g of gs) {
        x += g.p.x * g.alive;
        y += g.p.y * g.alive;
        n += g.alive;
      }
      return V(x / Math.max(1, n), y / Math.max(1, n));
    }
    _rounding(g) {
      const o = g.order;
      if (g.busy > 0.3 || this.t - o.t > 45 || (!g.way && o.leg > 0)) {
        const shy = this._near_group(1 - g.side, g.p, (e) => this._cls(e) === 0 && dist(e.p, g.p) < 24),
          e = shy || this._near_group(1 - g.side, g.p);
        if (e) this._o_attack([g], { do: 'charge', group: e.id });
      } else if (!g.way) {
        this._march(g, o.then, null, 0, true);
        g.order = { ...o, leg: 1 };
      }
    }
    // A bank of earth in front of every man: FIGHT.dig. Men with spades are twice as fast.
    _o_dig(gs) {
      let done = 0;
      for (const g of gs) {
        if (g.engine || this._cls(g) === 4 || this.u_body[this.kind[g.men[0]]] > 0) continue;
        this._release(g);
        g.way = null;
        g.target = g.focus = -1;
        g.a = this._here(g);
        this._dress(g);
        g.order = { do: 'dig', left: FIGHT.dig.time, done: false };
        done++;
      }
      return done ? { ok: true, why: '' } : { ok: false, why: 'Only men on foot can dig.' };
    }
    _digging(g) {
      if (g.busy > 0.1 || g.lag > 2.5) return;
      const spade = this.groups.some(
        (o) => o.side === g.side && o.alive > 0 && ROLE[Battle.KINDS.indexOf(o.kind)] === 'engineer' && dist(o.p, g.p) < 10,
      );
      g.order.left -= spade ? 1 : 0.5;
      if (g.order.left > 0) return;
      g.order.done = true;
      for (const i of g.men) lay_cover(this, this.px[i], this.py[i], FIGHT.dig.cover * 100);
      (this.banks ||= []).push({ p: V(g.p.x, g.p.y), a: Math.atan2(g.dir.x, g.dir.y), w: g.wide * g.gap });
      this.events.push({ e: 'dug', group: g.id, p: V(g.p.x, g.p.y) });
    }
    // To the nearest ground that hides most of them, and stay there.
    _o_cover(gs, o) {
      let near = false;
      for (const g of gs) {
        const e = this._near_group(1 - g.side, g.p),
          c = o.p || g.p;
        let best = null,
          bv = 6;
        for (let y = -15; y <= 15; y += 3)
          for (let x = -15; x <= 15; x += 3) {
            const q = V(c.x + x, c.y + y);
            if (Math.max(Math.abs(q.x), Math.abs(q.y)) > 57 || this.shut[tile(q.x, q.y)] !== 0) continue;
            let v = 0;
            for (let j = -2; j <= 2; j += 2) for (let i = -2; i <= 2; i += 2) v += cover_on(this, q.x + i, q.y + j) / 9;
            v -= Math.hypot(x, y) * 0.6 + (e && dist(q, e.p) < 8 ? 20 : 0);
            if (v > bv) {
              bv = v;
              best = q;
            }
          }
        if (!best) continue;
        near = true;
        this._march(g, best, e ? this._to(best, e.p) : null, 0, true);
        g.target = g.focus = -1;
        g.cap = 9;
        g.order = { do: 'go', p: g.goal, done: !g.way };
      }
      return near ? { ok: true, why: '' } : { ok: false, why: 'There is no cover near here.' };
    }
    // The nearest enemy, one who still stands if there is any.
    _stands_near(g, p) {
      return (this.hot && this._near_group(1 - g.side, p, (e) => e.state !== 'back')) || this._near_group(1 - g.side, p);
    }
    // Walks a group at its enemy. False when there is no way.
    _closing(g, e, rush) {
      if (dist(g.a, g.p) > 6) {
        g.a = this._here(g);
        g.trail = [];
      }
      const d = dist(g.p, e.p),
        shoot = this._far(g) || g.kind === 'thrower',
        reach = g.kind === 'thrower' ? 20 : this._range(g) * 0.85;
      g.run = rush || (this._cls(g) === 4 ? d < 24 : !shoot && d < 11);
      g.cap = 9;
      if (shoot && d < reach && !rush) {
        g.way = null;
        g.dir = g.face = this._to(g.a, e.p);
        return true;
      }
      let p = this._free_near(e.p);
      if (shoot && !rush) {
        const k = Math.min(1, (d - reach + 2) / d);
        p = this._free_near(V(g.p.x + (e.p.x - g.p.x) * k, g.p.y + (e.p.y - g.p.y) * k));
      }
      const to = this._reach(g, p),
        dir = this._to(g.a, to);
      if (g.dir.x * dir.x + g.dir.y * dir.y < 0.6) {
        g.dir = dir;
        this._dress(g);
      } else g.dir = dir;
      g.face = this._to(to, e.p);
      g.arrived = 0;
      this._path(g, to);
      return dist(to, p) < 4;
    }
    // Fights from afar: bows, guns, and machines with a gun.
    _far(g) {
      return this._cls(g) === 0 || (STEEL[Battle.KINDS.indexOf(g.kind)] && !g.engine);
    }
    _to(a, b) {
      const l = dist(a, b);
      return l > 0.01 ? V((b.x - a.x) / l, (b.y - a.y) / l) : V(0, 1);
    }
    _range(g) {
      const k = Battle.KINDS.indexOf(g.kind);
      return this.reach_of(this.u_range[k] * (POWDER[k] ? 1 : RULES.reach) * (this.makes[g.side]?.range(g.kind) ?? 1), 0, this.night || this.mist);
    }
    _o_loose(gs, o) {
      for (const g of gs) {
        const f = o.group !== undefined && o.group !== null && this.groups[o.group] && this.groups[o.group].side !== g.side ? o.group : -1;
        if (!g.free && g.side === 0) {
          g.focus = f;
          continue;
        } // from their posts, at this enemy first
        this._release(g);
        g.focus = f;
        g.target = -1;
        g.way = null;
        g.a = this._here(g);
        g.order = { do: 'loose', group: f, done: false };
        if (o.piece && this.home && g.side === 1) g.order.piece = o.piece; // guns at a wall or tower
      }
      return { ok: true, why: '' };
    }
    _o_back(gs, o) {
      const whys = [];
      for (const g of gs) {
        const e = this._near_group(1 - g.side, g.p),
          away = e ? this._to(e.p, g.p) : V(-g.dir.x, -g.dir.y);
        if (g.side === 0 && this.home && !o.p) {
          whys.push(this._o_post([g], {}).why);
          continue;
        }
        const safe = !o.p && !this._mind && this._behind_walls(g), // your own word: a general does what the trial fights behind the chance do
          p = o.p || safe || V(g.p.x + away.x * 15, g.p.y + away.y * 15);
        this._march(g, p, V(-away.x, -away.y), 0, true);
        g.target = g.focus = -1;
        g.cap = 9;
        g.order = { do: 'back', p: g.goal, done: !g.way };
      }
      return { ok: true, why: whys.length === gs.length && whys.every(Boolean) ? whys[0] : '' };
    }
    // Men who came out of their castle fall back into it, through the gate, not past it: the ground before their own hall. null where there is no wall around it, or no way in.
    _behind_walls(g) {
      if (this.home || this.haven !== g.side) return null;
      const k = this.w.keep?.(),
        d = k && !k.dead && this.w.door?.();
      if (!d) return null;
      let gate = false;
      for (const q of this.w.pieces.values()) if (q.kind === 'gate' && !q.dead && dist(q.p, k.p) < 45) gate = true;
      if (!gate) return null;
      const a = this._free_near(d);
      return dist(a, d) < 8 && this._joins(g.side, this._free_near(g.p), a) ? a : null;
    }
    _o_post(gs, o) {
      const q = o.piece ? this.w.pieces.get(o.piece) : null;
      if (gs[0].side !== 0 && this.home && q && !q.dead && !this._its(q.id)) return this._next_door(gs, o, q);
      if (gs[0].side !== 0 || !this.home) return { ok: false, why: 'Only the people of a castle have posts.' };
      if (o.piece && (!q || q.dead)) return { ok: false, why: 'It has fallen.' };
      for (const g of gs) {
        if (g.free) {
          g.free = false;
          g.way = null;
          g.target = g.focus = -1;
          g.order = { do: 'post', done: true };
          for (const i of g.men)
            if (this.act[i] < DIE) {
              this.out[i] = 0;
              this._routes[i] = null;
              if (this.mode[i] === M.CREW) this._unhand(i);
              if (this.mode[i] !== M.CLIMB) this._home(i);
              else this.cnext[i] = M.GO;
              this.seen_t[i] = this.t - 20;
            }
        }
        const shoot = this._cls(g) === 0 || g.kind === 'hero_wren';
        if (!q && !shoot) continue;
        for (const i of g.men) {
          if (this.act[i] >= DIE || this.mode[i] === M.CLIMB || (this.mode[i] === M.POST && !q)) continue;
          let best = null,
            bv = -Infinity;
          for (const s of this._spots) {
            if (s.who !== -1 || this.w.pieces.get(s.id).dead || (q && s.id !== q.id)) continue;
            const v = s.v - dist(s.p, V(this.px[i], this.py[i])) * 0.1;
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
          this.mode[i] = M.GO;
        }
      }
      // sent to their posts, and nothing is seen to happen: they are told why
      return { ok: true, why: !q && gs.every((g) => this._cls(g) !== 0 && g.kind !== 'hero_wren') ? NO_POST : '' };
    }

    // The wall of a castle next door, your own perhaps, has no part in this fight: nobody climbs it, they walk there.
    _next_door(gs, o, q) {
      const r = this._o_go(gs, { p: o.p || q.p });
      return r.ok && !r.why ? { ok: true, why: 'Another castle: they go there, without ladders.' } : r;
    }

    // ---- storming: the chosen groups become one party with one plan and share their tools
    _o_storm(gs, o) {
      const no = (why) => ({ ok: false, why }),
        W = this.w;
      if (!this.home) return no('There is no castle here.');
      const force = { ladder: 'ladder', ram: 'ram' }[o.do] || '',
        has = (k) => this.engines.some((e) => e.kind === k && e.state !== 'dead' && !e.spent && gs.some((g) => g.id === e.group));
      let q = o.piece ? W.pieces.get(o.piece) : null;
      if (!q && o.do !== 'fill') {
        let bd = 9;
        for (const z of W.pieces.values())
          if (!z.dead && z.kind !== 'trap' && z.kind !== 'house' && this._its(z.id)) {
            const d = o.p ? z.dist(o.p) : z.dist(gs[0].p) * 0.05;
            if (d < bd && (force !== 'ladder' || z.kind === 'wall')) {
              bd = d;
              q = z;
            }
          }
      }
      if (o.do !== 'fill' && (!q || q.dead)) return no('There is nothing left standing there.');
      if (q && !this._its(q.id)) return this._next_door(gs, o, q);
      if (force === 'ram' && !has('ram')) return no('No ram among them.');
      if (force === 'ladder') {
        if (!has('ladder')) return no('No ladder among them.');
        if (q.kind !== 'wall') return no('Ladders go against walls.');
        if (!this.engines.some((e) => e.kind === 'ladder' && e.state !== 'dead' && e.reach >= q.h && gs.some((g) => g.id === e.group)))
          return no('That wall is too high for their ladders.');
      }
      // Your own word, and once is enough. The same again takes nobody off his ladder, and nobody walks his way twice.
      const by_you = this.hot && !o.auto && !this._mind && gs[0].side === this.you && this.minds[1]?.script,
        any = o.do === 'storm' && (!o.piece || q === this.keep);
      if (by_you) {
        const key = any ? 'any' : q ? o.do + q.id : `${o.do}@${tile(o.p?.x ?? 0, o.p?.y ?? 0)}`, // a moat has no number: its tile is the goal
          foot = gs.filter((g) => this._cls(g) !== 4);
        if (foot.length && foot.every((g) => g.bid === key && (any || (!g.free && !g.order?.done)))) return { ok: true, why: '' };
        for (const g of foot) g.bid = key;
        if (any && foot.length) {
          const ride = gs.filter((g) => this._cls(g) === 4);
          this._storm_on(foot, true);
          if (ride.length) this._ride_near(ride);
          return { ok: true, why: ride.length ? 'The horses wait for a gap.' : '' };
        }
      }
      const horse = gs.filter((g) => this._cls(g) === 4),
        party = { id: ++this._no + 1, piece: q ? q.id : 0, tries: 0, fill: o.do === 'fill' },
        men = gs.filter((g) => this._cls(g) !== 4);
      if (!men.length) return no('Horses do not climb. Send them when there is a gap.');
      for (const g of men) {
        if (!g.free) this._release(g);
      }
      for (const g of men) {
        g.free = false;
        g.party = party;
        g.target = g.focus = -1;
        g.way = null;
        g.stuck = 0;
        g.home = g.home;
        for (const i of g.men)
          if (this.act[i] < DIE) {
            this.out[i] = 0;
            if (this.at[i] > 0 && this.mode[i] === M.GROUP) this.mode[i] = M.TOP;
          }
      }
      const main = men.reduce((a, g) =>
          (this._cls(g) > 0 && !g.engine ? 1000 : 0) + g.alive > (this._cls(a) > 0 && !a.engine ? 1000 : 0) + a.alive ? g : a,
        ),
        from = this._free_near(this._middle(main.men));
      this.boss.look();
      const pl =
        !q || q.kind !== 'keep' ? this.boss.through(from, this._tools_of(main), q, o.p || q.p, force) : this.boss.choose(from, this._tools_of(main));
      if (!q) {
        const k = pl.obs.findIndex((x) => x.how === 'fill');
        if (k < 0) {
          for (const g of men) this._release(g);
          return no('There is no moat there.');
        }
        pl.obs = pl.obs.slice(0, k + 1);
        pl.path = pl.path.slice(0, pl.obs[k].i1 + 1);
        pl.tiles = pl.tiles.slice(0, pl.obs[k].i1 + 1);
      }
      pl.at = 0;
      pl.main = true;
      for (const g of men) {
        g.role = g.kind === 'thrower' ? 'throwers' : this._cls(g) === 0 && men.some((x) => this._cls(x) > 0 && !x.engine) ? 'archers' : 'foot';
        g.follow = g === main ? null : main;
        g.second = g !== main;
        this._take(g, pl);
        const far = pl.obs.length ? pl.obs[0].stage : pl.path.length - 1;
        if (g.s < far - 8 && !g.men.some((i) => this.at[i] > 0)) {
          g.state = 'march';
          g.p = V(pl.path[g.s].x, pl.path[g.s].y);
        }
        g.order = { do: o.do, piece: party.piece, p: o.p || (q && q.p), done: false };
        for (const e of this.engines) if (e.group === g.id && e.kind === 'thrower') e.target = q && q.kind !== 'keep' ? q.id : 0;
      }
      if (horse.length) this._o_go(horse, { p: pl.path[Math.max(0, (pl.obs.length ? pl.obs[0].stage : 0) - 6)] });
      return { ok: true, why: horse.length ? 'The horses wait for a gap.' : '' };
    }
    // A ladder of theirs stands at the wall they mean to climb, or their ram or tower is at work.
    _at_work(g) {
      if (g.free || !g.party || !g.alive || g.state === 'rout' || !g.plan) return false;
      const L = g.plan.obs.filter((o) => !o.done && ['ladder', 'ram', 'tower'].includes(o.how));
      return (
        L.length > 0 &&
        this.engines.some(
          (e) =>
            e.state !== 'dead' &&
            this.groups[e.group].party === g.party &&
            L.some((o) => o.how === e.kind && (e.kind === 'ram' ? e.state === 'work' : ['up', 'raise'].includes(e.state) && this._same_wall(e.target, o.pid))),
        )
      );
    }
    // "Storm" from you, at no wall in particular: they choose the way and the tools as the general would, now and each time a way opens or closes.
    // Whoever has a ladder up or a ram at work stays with it, and the others go in there after them.
    _storm_on(gs, now = false) {
      const S = this.minds[1]?.script;
      if (!S?.assault) return;
      const at = this.groups.filter((g) => g.side === 1 && this._at_work(g)),
        L = gs.filter((g) => !at.includes(g) && g.alive > 0 && !['rout', 'back'].includes(g.state) && !g.quit);
      if (!L.length) return;
      if (now) for (const g of L) this.minds[1].told.delete(g.id);
      if (!at.length || S.is_open()) return void S.assault(L, { do: 'storm', x: 0 });
      for (const g of L) {
        if (!g.free && at.some((x) => x.party === g.party)) continue;
        if (g.engine && g.kind !== 'ladder') {
          S.assault([g], { do: 'storm', x: 0 });
          continue;
        }
        const main = at.reduce((a, x) => (dist(x.p, g.p) < dist(a.p, g.p) - 1 ? x : a)),
          to = main.follow?.alive && main.follow.party === main.party ? main.follow : main;
        this._join(g, to);
      }
    }
    // One group more in a party: the same way, the same tools.
    _join(g, main) {
      if (!g.free) this._release(g);
      g.free = false;
      g.party = main.party;
      g.target = g.focus = -1;
      g.way = null;
      g.stuck = 0;
      for (const i of g.men)
        if (this.act[i] < DIE) {
          this.out[i] = 0;
          if (this.at[i] > 0 && this.mode[i] === M.GROUP) this.mode[i] = M.TOP;
        }
      g.role = this._cls(g) === 0 ? 'archers' : 'foot';
      g.follow = main;
      g.second = true;
      this._take(g, main.plan);
      g.order = { ...main.order, done: false };
    }
    // They stand at a wall that they meant to climb, and the last ladder is broken (or the ram at the gate): with what is left they look for another way, all of them.
    _tool_gone(g) {
      const o = g.plan?.obs?.find((x) => !x.done && x.how !== 'fill'),
        P = g.party,
        has =
          !o ||
          !['ladder', 'ram', 'tower'].includes(o.how) ||
          this.engines.some(
            (e) => e.kind === o.how && e.state !== 'dead' && this.groups[e.group].party === P && (e.state === 'up' || e.state === 'raise' ? this._same_wall(e.target, o.pid) : !e.spent),
          );
      if (has) return void (g.gone_ = 0);
      if (!(g.gone_ > 0)) return void (g.gone_ = this.t);
      if (this.t - g.gone_ < 3) return;
      g.gone_ = 0;
      const q = this.w.pieces.get(P.piece),
        one = g.by === 'you' && g.bid !== 'any' && q && !q.dead && q.kind !== 'keep', // you sent them at this wall
        most = this.groups.reduce((a, x) => (x.party === P && x.state !== 'rout' && x.alive > (a?.alive || 0) ? x : a), g), // where most of them stand: the few on the wall are no measure
        from = this._free_near(this._middle(most.men));
      this.boss.look();
      const pl = one ? this.boss.through(from, this._tools_of(g), q, q.p, '') : this.boss.choose(from, this._tools_of(g));
      if (!pl) return;
      pl.at = 0;
      pl.main = true;
      if (!one && this.keep) P.piece = this.keep.id;
      for (const x of this.groups)
        if (x.party === P && x.alive && x.state !== 'rout' && x.state !== 'back') {
          x.follow = x === most ? null : most;
          x.gone_ = 0;
          this._take(x, pl);
          if (x.order) x.order = { ...x.order, piece: P.piece };
        }
    }
    // Horses wait for a gap where no bow reaches them.
    _ride_near(gs) {
      const S = this.minds[1]?.script,
        w = S?.way?.(0),
        p = w && S.shelter(w, 8);
      if (p) this._o_go(gs, { p });
    }
    // A thrower keeps to the road of its party, even when a later bend of that road lies nearer across the marsh.
    _thrower(e, g) {
      const pl = g.plan;
      if (g.party && e.wi === 0 && pl.path.length > 1)
        e.wi = Math.max(1, this._nearest(pl.path.slice(0, 1 + (pl.obs.length ? pl.obs[0].stage : pl.path.length - 1)), e.p.x, e.p.y));
      super._thrower(e, g);
    }
    _shot(s) {
      if (s.kind === 'stone' && s.team === 1 && this.makes[1]) s.dmg *= this.makes[1].stone;
      super._shot(s);
    }
    // A party keeps with its slowest engine that is needed on this way, and is not at a loss while one of them works.
    _together(g, s0) {
      let slow = Infinity;
      for (const e of this.engines) {
        if (e.state === 'dead' || e.state === 'up' || e.state === 'wait' || e.spent || this.groups[e.group].party !== g.party) continue;
        if ((e.kind === 'ram' || e.kind === 'tower') && g.plan.obs.some((o) => !o.done && o.how === e.kind)) slow = Math.min(slow, e.wi);
        if (e.kind !== 'thrower' && this.t - (e.still ?? -9) < 4) g.prog = this.t;
      }
      if (g.state === 'march' && slow < Infinity) g.s = Math.max(s0, Math.min(g.s, slow + 5));
    }
    // Weighing every tool at once takes too long for one step: hands and one other when they only look round, two when they are stuck.
    _tools_of(g) {
      const t = this._tools(g);
      if (!this._few || g.party) return t;
      const has = ['ladder', 'ram', 'tower', 'thrower'].filter((k) => (k === 'ladder' ? t.ladders > 0 : t[k] > 0));
      if (has.length <= this._few) return t;
      const u = { ...t },
        a = (g.looks = (g.looks || 0) + 1),
        keep = new Set();
      for (let k = 0; k < this._few; k++) keep.add(has[(a + k) % has.length]);
      for (const k of has) if (!keep.has(k)) u[k === 'ladder' ? 'ladders' : k] = 0;
      return u;
    }
    _tools(g) {
      if (!g.party) return super._tools_of(g);
      const o = { men: 0, axe: 0, ram: 0, ladder: 0, ladders: 0, tower: 0, thrower: 0, fill: 0 };
      let m = 0;
      for (const f of this.groups)
        if (f.party === g.party && f.alive && f.state !== 'rout') {
          for (const i of f.men)
            if (this.act[i] < DIE) {
              m++;
              o.axe += this.u_axe[this.kind[i]];
              if (this.kind[i] === 9 || this.kind[i] === 3 || this.kind[i] === SAPPER) o.fill++;
            }
          for (const e of this.engines)
            if (e.group === f.id && e.state !== 'dead' && !e.spent) {
              if (e.kind === 'ladder') {
                o.ladders++;
                o.ladder = Math.max(o.ladder, e.reach);
              } else if (e.kind !== 'shield') o[e.kind]++;
            }
        }
      o.men = m;
      o.axe = (o.axe / Math.max(1, m)) * Math.min(10, m);
      return o;
    }
    _engine_near(g, o) {
      if (!g.party) return super._engine_near(g, o);
      for (const q of g.plan.obs) {
        if (q === o) break;
        if (!q.done) return false;
      }
      const f = g.plan.path[o.i0];
      return this.engines.some((e) => this.groups[e.group].party === g.party && e.state !== 'dead' && e.kind === o.how && dist(e.p, f) < 70);
    }
    _rethink(g, why) {
      if (g.plan === NO_PLAN) {
        g.plan = Object.assign(new Plan(), { why: '-', res: '-', path: [], obs: [] });
        why = 'new';
      }
      const P = g.party;
      if (!P) {
        this._few = why === 'look' ? 1 : 2;
        super._rethink(g, why);
        this._few = 0;
        this._names();
        return;
      }
      if (why === 'look') {
        g.thought = this.t;
        return;
      } // they do what they were told, not what they think better
      const f = g.follow;
      if (f && f.alive > 0 && f.state !== 'rout' && f.party === P) {
        if (g.plan !== f.plan) this._take(g, f.plan);
        g.thought = g.prog = this.t;
        return;
      }
      if (P.fill) {
        this._release(g);
        g.order = { do: 'hold', done: true };
        return;
      }
      const q = this.w.pieces.get(P.piece);
      if (++P.tries <= 2 && q && !q.dead && q.kind !== 'keep') {
        const pl = this.boss.through(this._free_near(this._middle(g.men)), this._tools_of(g), q, q.p, P.tries === 2 ? 'axe' : '');
        pl.at = 0;
        this._take(g, pl);
        return;
      }
      super._rethink(g, why);
      for (const x of this.groups)
        if (x.side && !x.free && !x.party && x.alive && x.plan !== NO_PLAN && this.sides[1].control === 'player') {
          x.party = P;
          x.n0 = x.n0 || x.start;
          x.nerve0 = x.nerve0 ?? x.nerve;
          x.order = { ...g.order };
        }
      this._names();
    }
    // Bows of a party come behind the main body while it walks up.
    _bow(i, g) {
      if (is_heavy(this, this.kind[i])) {
        // guns stop where they reach the first thing that stands in the way
        const o = g.plan.obs.find((x) => !x.done && x.pid > 0),
          id = g.party?.piece || o?.pid;
        if (id && this._batter(i, g, id)) return;
      }
      if (!g.plan.path.length) {
        if (!this._fight(i, 1.7, true) && !this._shoot_bow(i)) this._stop(i, STAND);
        return;
      }
      const m = g.party && g.follow;
      if (!m || !m.alive || m.state !== 'march') {
        super._bow(i, g);
        return;
      }
      if (this._fight(i, 1.7, true)) return;
      const P = g.plan.path,
        k = clamp(Math.floor(m.s) - 5 - ((this.slot[i] / 6) | 0), 0, P.length - 1),
        c = P[k],
        d = m.dir,
        s = ((this.slot[i] % 6) - 2.5) * 1.1;
      let p = V(c.x - d.y * s, c.y + d.x * s);
      if (this.shut[tile(p.x, p.y)] !== 0) p = c;
      this.wi[i] = Math.max(this.wi[i], k);
      if (this._route(i, p, dist(p, V(this.px[i], this.py[i])) > 4, 1)) {
        this._stop(i, STAND);
        this.face[i] = Math.atan2(d.x, d.y);
      }
    }
    // Men led to a wall hold their shields up; the shape of a group stops arrows or not; bolts go through armour.
    _arrow(i, j, dmg, cover) {
      const p = POWDER[this.kind[i]];
      if (p) {
        // from a wall, or storming one
        (BURSTS.has(p) ? shell : fire)(this, i, j);
        return;
      }
      if (this.hot) {
        dmg *= this.spirit_of(i) * this.k_shot;
        if (this.at[j] === 0) cover = Math.max(cover, cover_at(this, j, i) * 0.5);
        cover = 1 - (1 - cover) * haze(this, this.px[i], this.py[i], this.px[j], this.py[j]);
      }
      const kf = this.kind[j],
        tm = this.team[i],
        e = this.group[j] < this.groups.length ? this.groups[this.group[j]] : null;
      if (e && this.at[j] === 0) {
        if (tm === 0 && !this.out[j] && e.party && !(this.hot && this.act[j] === STRIKE)) cover = Math.max(cover, RULES.shields); // whoever hacks at a wall needs both hands
        e.shot = this.t;
        if (e.form !== 'line' && this.t >= e.form_t) {
          const f = F[e.form],
            m = e.form !== 'shields' || this._ahead(e, i, j) ? f.arrow : 0.9,
            was = cover;
          cover = e.form === 'loose' ? 1 - (1 - cover) * m : m > 1 ? cover : Math.max(cover, 1 - m);
          if (m > 1) dmg *= m;
          else this._note(1 - tm, e.form, dmg * (cover - was) * 0.6, kf);
        }
      }
      if (!this.out[i] && this.makes[tm]) dmg *= this.lv[i];
      if (tm === this.first && this.t < WAR.ambush.time) dmg *= 1 + WAR.ambush.harm;
      const bolt = this.kind[i] === CROSS;
      if (bolt) dmg *= (this.hot && this.out[i] && this.at[j] === 0 ? HOT_BOLT : BOLT)[kf]; // on and against walls: the rules of the siege
      super._arrow(i, j, dmg, cover);
      const s = this.shots[this.shots.length - 1];
      if (bolt) {
        s.quarrel = true;
        this.events[this.events.length - 1].quarrel = true;
      }
      if (this.traits && s.i >= 0) TR.trait_hit(this, i, j);
      if (this.hot && s.i >= 0) pin(this, j, s.dmg / this.k_shot, FIGHT.pin.arrow);
      if (s.i >= 0) this._note(tm, bolt && this.u_arm[kf] > 0.4 ? 'bolts' : this.at[i] > 0 ? 'walls' : 'arrows', s.dmg, kf);
    }
    // A storm that drags on grows bitter: after a while every blow at a man counts for more; after FIGHT.storm.end seconds those outside go home.
    get late() {
      const L = FIGHT.storm.late;
      return this.hot && this.home ? Math.min(L.most, 1 + Math.max(0, this.t - L.from) / L.per) : 1;
    }
    // Doors, gates and walls hold longer when the men do.
    _strike_piece(q, dmg, how, from) {
      this.last_blow = this.t;
      if (is_work(q)) dmg /= this.makes[0]?.walls || 1; // the walls of the mountain people
      super._strike_piece(q, this.hot ? dmg * FIGHT.storm.wall : dmg, how, from);
      if (q.dead) this.cover_ = null; // ranged.js: rubble now
    }
    // A way in is open: those you only told to storm go through it, and hack no further at a wall that still stands. Whom you sent at one wall stays there.
    _fall(q, how) {
      super._fall(q, how);
      if (!this.home || !this.hot || this.you !== 1 || !['wall', 'gate'].includes(q.kind)) return;
      const L = this.groups.filter(
        (g) => g.side === 1 && g.by === 'you' && g.alive > 0 && !g.free && !g.engine && g.state !== 'rout' && !g.quit && g.order?.do === 'storm' && (!g.order.piece || g.order.piece === this.keep?.id) && g.plan?.obs.some((o) => !o.done && o.how !== 'ladder'),
      );
      const door = L.length && this._free_near(this.door),
        in_ = L.filter((g) => this._joins(1, this._free_near(g.p), door));
      if (in_.length) this._o_storm(in_, { do: 'storm', p: this.door });
    }
    // What his heart, and a push he is part of, make of man i's harm.
    spirit_of(i) {
      const g = this.hot && this.groups[this.group[i]];
      if (!g) return 1;
      return (g.mood ? FIGHT.shaken : 1) * (g.boost && g.boost.until > this.t ? g.boost.k : 1) * (this.minds[g.side]?.script?.edge ?? 1) * (this.traits ? TR.trait_harm(this, i) : 1);
    }
    surprise_of(i) {
      return this.team[i] === this.first && this.t < WAR.ambush.time ? 1 + WAR.ambush.harm : 1;
    }
    // For the powers: harm x k for `secs` seconds; and the first blow of every man x front, x side from the side or behind.
    boost(g, k, secs) {
      g.boost = { k, until: this.t + secs };
    }
    push(g, front, side, secs) {
      this.push_n = ((this.push_n || 0) % 250) + 1;
      g.push = { id: this.push_n, front, side, until: this.t + secs };
    }
    // Throws a man back from a point, in some steps.
    knock(j, x, y, far) {
      const k = this.kind[j];
      if (!this.hot || this.u_body[k] || this.u_hero[k] || this.at[j] > 0 || this.mode[j] === M.CLIMB || this.thrown.length > 80 || far < 0.15)
        return;
      const dx = this.px[j] - x,
        dy = this.py[j] - y,
        l = Math.hypot(dx, dy) || 1;
      this.thrown.push({ i: j, x: (dx / l) * (far / 5), y: (dy / l) * (far / 5), n: 5 });
      this.cool[j] = Math.max(this.cool[j], this.t + 1);
    }
    _throw() {
      let n = 0;
      for (const q of this.thrown) {
        const x = Math.fround(this.px[q.i] + q.x),
          y = Math.fround(this.py[q.i] + q.y);
        if (Math.max(Math.abs(x), Math.abs(y)) > 61 || this.shut[tile(x, y)] !== 0) continue;
        this.px[q.i] = x;
        this.py[q.i] = y;
        if (--q.n > 0) this.thrown[n++] = q;
      }
      this.thrown.length = n;
    }
    _fly() {
      land_shells(this);
      super._fly();
    }
    // A charge has reached them: once for the whole group, by where it strikes. set: they stood with spears down and it broke on them.
    _crash(g, e, i, f, set, share) {
      const C = FIGHT.crash;
      if (!g || !e || this.t - g.crash_t < C.every) return;
      g.crash_t = this.t;
      const x = this.px[i] - this.px[f],
        y = this.py[i] - this.py[f],
        c = (x * e.dir.x + y * e.dir.y) / (Math.hypot(x, y) || 1),
        how = set ? 'stopped' : c > 0.3 ? 'front' : c < -0.35 ? 'behind' : 'side',
        size = clamp(Math.sqrt(g.alive / Math.max(1, set ? g.alive : e.alive)), 0.4, 1.2) * share;
      const who = set ? g : e;
      who.nerve -= C[how] * size;
      this.events.push({ e: 'crash_in', group: g.id, to: e.id, side: g.side, how, n: g.alive, p: V(this.px[f], this.py[f]) });
    }
    // Does i stand before man j of group e, as that group looks?
    _ahead(e, i, j) {
      if (!e.free) return true;
      const x = this.px[i] - this.px[j],
        y = this.py[i] - this.py[j],
        l = Math.hypot(x, y) || 1;
      return (x * e.dir.x + y * e.dir.y) / l > 0.3;
    }
    _note(side, key, harm, kf) {
      const d = this.deed[side];
      d[key] = (d[key] || 0) + (harm / this.u_hp[kf]) * this.scale * (LOUD_NOTE.has(key) ? this.k_burst : this.k_harm) * this.late;
    }
    // Hands for an engine: its own men first, then the nearest of the party.
    _recruit(e, g) {
      const had = e.hands.length;
      super._recruit(e, g);
      if (!g.party || e.hands.length > had || e.hands.length >= Math.ceil(e.need * 0.7) || e.kind === 'ladder') return;
      let best = -1,
        bd = 40;
      for (const o of this.groups)
        if (o !== g && o.party === g.party && !o.engine && o.alive > 3 && o.state !== 'rout')
          for (const i of o.men) {
            if (this.act[i] >= DIE || this.mode[i] !== M.GROUP || this.at[i] > 0 || this.job[i] > 0) continue;
            const d = Math.hypot(this.px[i] - e.p.x, this.py[i] - e.p.y) + (this._cls(o) === 0 ? 6 : 0);
            if (d < bd) {
              bd = d;
              best = i;
            }
          }
      if (best < 0) return;
      const o = this.groups[this.group[best]];
      o.men = o.men.filter((i) => i !== best);
      o.alive--;
      o.start = Math.max(1, o.start - 1);
      this.group[best] = g.id;
      g.men.push(best);
      g.alive++;
      this.slot[best] = g.men.length - 1;
      this.mode[best] = M.CREW;
      this.eng[best] = e.id;
      this._routes[best] = null;
      e.hands.push(best);
    }
    _disband(e, g) {
      if (g.party) {
        e.state = 'wait';
        g.prog = this.t;
        g.stuck = 0;
      } else super._disband(e, g);
    } // the player's throwers wait for his next word
    _pace(danger) {
      return (this.sides[1].control === 'player' ? 0.5 : super._pace(danger)) * (this._gp || 1);
    }
    _stone_target(e, g, far) {
      if (!g.party) return super._stone_target(e, g, far);
      const q = this.w.pieces.get(g.party.piece);
      return q && !q.dead && q.kind !== 'keep' ? q.id : super._stone_target(e, g, far);
    }

    // ================================================================ moving in formation

    _move() {
      for (const g of this.groups) if (g.free && g.way && g.state !== 'rout' && g.alive && g.wake <= this.t) this._walk(g);
      if (this.thrown.length) this._throw();
      super._move();
    }
    _walk(g) {
      const P = g.way,
        foot = Math.max(this.foot[tile(g.a.x, g.a.y)] || 0.5, this.traits && g.men.length && TR.light_foot(this, g.men[0]) ? 1 : 0),
        room = 2 + g.wide * 0.35;
      const slow = (g.lag > room * 2.2 ? 0 : g.lag > room ? 0.45 : 1) * (this.hot ? this._bold(g) : 1);
      let v =
        Math.min(g.run ? g.runs * 0.92 : g.speed, g.run ? 9 : g.cap) *
        foot *
        (1 - RULES.tired * g.tired) *
        (this.snow ? 0.85 : 1) *
        slow *
        DT *
        g.pace;
      if (g.engine) v = Math.min(v, this._espeed(g) * DT * slow);
      while (v > 0 && g.s < P.length - 1) {
        const n = P[g.s + 1],
          d = dist(g.a, n);
        if (d <= v) {
          g.a = V(n.x, n.y);
          v -= d;
          g.s++;
          continue;
        }
        const u = V((n.x - g.a.x) / d, (n.y - g.a.y) / d);
        g.a = V(g.a.x + u.x * v, g.a.y + u.y * v);
        if ((this.tick + g.id) % 5 === 0) {
          const k = g.kind === 'pike' ? 0.1 : 0.25,
            x = g.dir.x * (1 - k) + u.x * k,
            y = g.dir.y * (1 - k) + u.y * k,
            l = Math.hypot(x, y);
          g.dir = l > 0.1 ? V(x / l, y / l) : u;
        }
        break;
      }
      const last = g.trail[0];
      if (!last || dist(last, g.a) > 0.6) {
        g.trail.unshift(V(g.a.x, g.a.y));
        if (g.trail.length > 40) g.trail.pop();
      }
      if (g.s >= P.length - 1) {
        g.way = null;
        g.arrived = this.t;
        if (g.face) {
          const turn = g.dir.x * g.face.x + g.dir.y * g.face.y;
          g.dir = g.face;
          if (turn < 0.8) this._dress(g);
        }
      }
    }
    // Men who are pinned crawl; men about to break do not go nearer.
    _bold(g) {
      if (g.state === 'back') return 1;
      if (g.mood === 2 && g.goal && !g.engine) {
        const e = this._near_group(1 - g.side, g.p);
        if (e && (g.goal.x - g.a.x) * (e.p.x - g.a.x) + (g.goal.y - g.a.y) * (e.p.y - g.a.y) > 0) return 0;
      }
      return pinned(g) ? FIGHT.pin.speed : 1;
    }
    _espeed(g) {
      let v = 9;
      for (const e of this.engines)
        if (e.group === g.id && e.state !== 'dead')
          v = Math.min(v, e.def.speed * 1.3 * (this._by_bram(e.p, g.side) ? 1.35 : 1) * clamp(e.crew / e.need, 0.25, 1));
      return v;
    }
    _by_bram(p, side) {
      const h = this.heroes[side].bram;
      return !!h && h.role === 'builder' && h.state === 'well' && this.act[h.i] < DIE && Math.hypot(this.px[h.i] - p.x, this.py[h.i] - p.y) < 16;
    }
    // role '': any hero
    _near_hero(g, role, r) {
      const H = this.heroes[g.side];
      for (const id in H) {
        const h = H[id];
        if (
          (!role || h.role === role) &&
          h.state === 'well' &&
          this.act[h.i] < DIE &&
          this.mode[h.i] !== M.FLEE &&
          Math.hypot(this.px[h.i] - g.p.x, this.py[h.i] - g.p.y) < r
        )
          return true;
      }
      return false;
    }

    _think0(i) {
      if (this.out[i]) this._think_f(i);
      else super._think0(i);
    }
    _think1(i) {
      if (this.out[i]) this._think_f(i);
      else super._think1(i);
    }

    // One man of a group under orders, four times a second.
    _think_f(i) {
      const { px, py, at, act, mode, stk, lx, ly } = this,
        g = this.groups[this.group[i]],
        m = mode[i],
        k = this.kind[i];
      if (m === M.CLIMB) {
        if (at[i] > 0) {
          this._fight(i, 1.2, false);
          act[i] = 5;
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
      if (at[i] > 0) {
        this._down(i, g);
        return;
      }
      if (g.wake > this.t || g.halt > this.t) {
        if (this.go[i] && this.act[i] !== STRIKE) this._stop(i, STAND);
        return;
      } // asleep, or taken by surprise
      // the run of a horse gathers on firm ground
      if (this.go[i] === 2 && this.foot[tile(px[i], py[i])] >= 0.9 && this.slow[i] > 0.6)
        this.chg[i] = Math.min(20, this.chg[i] + 0.25 * this.u_run[k]);
      else this.chg[i] *= 0.6;
      if (m === M.CREW) {
        if (!this._fight(i, 1.6, true)) this._crew(i);
        return;
      }
      const s = this._slot(g, this.slot[i]),
        ds = Math.hypot(s.x - px[i], s.y - py[i]),
        o = g.order.do === 'round' ? 'go' : g.order.do === 'dig' ? 'hold' : g.order.do,
        moving = g.way !== null || (g.arrived > 0 && this.t - g.arrived < 4 && ds > 2);
      // guns on wheels, riders and storm troops shoot on the way
      if (POWDER[k] > 1 && moving && this.t >= this.cool[i] && (this.u_body[k] || KC[k] === 2) && !is_heavy(this, k)) this._shoot_f(i, g, true);
      if (o === 'back' && moving) {
        if (this._fight(i, 0.9, false) && (this.tick + i) % 20 < 5) return;
      } else if (this.u_range[k] > 0 && o !== 'charge') {
        if (this._fight(i, 1.7, o !== 'go' || !moving)) return;
        if ((!moving || o === 'loose') && this._shoot_f(i, g)) return;
      } else if (o === 'go' && moving) {
        if (this._fight(i, 1.3, false)) return;
      } else if (o === 'attack' || o === 'charge') {
        const e = this.groups[g.target],
          close = e && dist(g.p, e.p) < 9 + g.wide * 0.4;
        if (g.mood === 2 && this.hot ? this._fight(i, 2.4, false) : this._fight(i, close ? 8 : 3, true)) return;
      } else if (o === 'loose') {
        if (this._fight(i, 11, true)) return;
      } else if (this._fight(i, o === 'hold' ? 2.4 : 4, ds < (o === 'hold' ? 1.4 : 4.5))) return;
      // into his place
      if (this._routes[i]) {
        if (this._route(i, this._routes[i].to, true, 1.2)) this._routes[i] = null;
        else this._stuck_f(i, g);
        return;
      }
      let p = s,
        room = 0.35;
      if (this.shut[tile(s.x, s.y)] !== 0 || !this._dry(g.a.x, g.a.y, s.x, s.y)) {
        // no room beside: in file behind the leader
        const q = g.trail[Math.min(g.trail.length - 1, 1 + (this.slot[i] >> 1))];
        p = g.way && q && this.shut[tile(q.x, q.y)] === 0 && dist(q, g.a) < 16 ? q : g.a;
        room = 1.6;
        if (!g.way) {
          room = 1 + Math.sqrt(g.alive) * 0.55;
          if (!this._dry(px[i], py[i], p.x, p.y)) room = 1;
        } // they have arrived: close round the leader
      }
      const d = Math.hypot(p.x - px[i], p.y - py[i]);
      if (d < room) {
        this._stop(i, STAND);
        stk[i] = 0;
        const e = this._facing(g);
        this.face[i] = Math.atan2(e.x, e.y);
        return;
      }
      if (d > 3 && !this._dry(px[i], py[i], p.x, p.y)) {
        this._no_way = false;
        this._route(i, this._free_near(p), true, 1.2);
        if (this._no_way) this._cut_off(i, g, p);
        else this._stuck_f(i, g);
        return;
      }
      this._aim(i, p.x, p.y, g.run || d > (g.way ? 1.6 : 2.6));
      this._stuck_f(i, g);
    }
    _facing(g) {
      return g.dir;
    }
    _stuck_f(i, g) {
      this.stk[i] += 0.25;
      if (this.stk[i] < 2) return;
      this.stk[i] = 0;
      const moved = Math.abs(this.px[i] - this.lx[i]) + Math.abs(this.py[i] - this.ly[i]);
      this.lx[i] = this.px[i];
      this.ly[i] = this.py[i];
      if (moved > 0.4 || this.go[i] === 0) return;
      if (this.shut[tile(this.px[i], this.py[i])] !== 0) this._put_free(i);
      // caught on a corner: into the middle of his tile, then a new way
      const x = Math.floor(this.px[i]) + 0.5,
        y = Math.floor(this.py[i]) + 0.5;
      if (this.at[i] === 0) {
        this.px[i] = this.lx[i] = x;
        this.py[i] = this.ly[i] = y;
      }
      this._routes[i] = null;
      this._route(i, this._free_near(g.a), true, 1.2);
    }
    // Shut off from his group by walls: over a ladder that stands, or out by the gate from inside.
    _cut_off(i, g, p) {
      this._no_way = false;
      this._routes[i] = null;
      const here = V(this.px[i], this.py[i]);
      if (g.side === 1 && this.home) {
        for (const e of this.engines)
          if (e.state === 'up' && !this.w.pieces.get(e.target).dead && this._joined(here, e.spot)) {
            const f = this.foot_in(e.target);
            if (!f || !this._joined(f, p)) continue;
            if (dist(here, e.spot) < 1.1) {
              if (this.t >= e.t0) {
                e.t0 = this.t + 1;
                const q = this.w.pieces.get(e.target);
                this._go_climb(i, e.top, this.w.height(q.p) + q.h, q.id, M.GROUP, 1.3);
              } else this._stop(i, STAND);
            } else this._route(i, e.spot, true, 0.8);
            return;
          }
        let best = null,
          bd = 60; // from inside the bar of a gate lifts easily
        for (const q of this._gates)
          if (!q.dead) {
            const c = this._inside(q),
              d = dist(c, here);
            if (d < bd && this._joined(this._free_near(here), c)) {
              bd = d;
              best = q;
            }
          }
        if (best) {
          this._hack(i, g, best, this._inside(best));
          return;
        }
      }
      this._stop(i, STAND);
    }
    // Somebody under orders who stands on a wall or tower.
    _down(i, g) {
      if (this._fight(i, this.u_range[this.kind[i]] > 0 ? 1.5 : 5, true)) return;
      if (g.order.do === 'hold' || (g.order.do === 'loose' && this.u_range[this.kind[i]] > 0)) {
        if (!(this.u_range[this.kind[i]] > 0 && this._shoot_f(i, g))) this._stop(i, STAND);
        return;
      }
      const q = this.w.pieces.get(this.at[i]),
        f = q.f(),
        r = q.d / 2 + 0.9,
        goal = this._free_near(g.goal || g.a),
        inn = this.foot_in(q.id),
        outs = V(q.p.x + f.x * r, q.p.y + f.y * r);
      let land = inn;
      if (g.side === 1 && this.shut[tile(outs.x, outs.y)] === 0 && this._joined(outs, goal) && !(inn && this._joined(inn, goal))) {
        const e = this.engines.find((e) => e.state === 'up' && e.target === q.id);
        land = e ? e.spot : outs;
      }
      land = land || this._free_near(q.p);
      this._go_climb(i, land, this.w.height(land), 0, M.GROUP, 1.8);
    }
    _flee(i) {
      const g = this.groups[this.group[i]];
      super._flee(i);
      if (g.quit && this.act[i] === 9) this.act[i] = 2;
    }
    _leave(i) {
      const t = this.tally[this.team[i]],
        k = Battle.KINDS[this.kind[i]],
        w = this.groups[this.group[i]].quit ? t.left : t.fled;
      w[k] = (w[k] || 0) + this.many[i];
      super._leave(i);
    }

    _shoot_f(i, g, go = false) {
      // go: without standing still
      const { act, cool, px, py, pz, t } = this,
        k = this.kind[i];
      if (act[i] === SHOOT && t < cool[i] - 1.4) return true;
      if (t < cool[i]) return act[i] === SHOOT && t - this.seen_t[i] < 3;
      if (t < this.look_t[i]) return false;
      if (this.ammo[i] === 0) return false;
      if (g.order.piece && !go && this._batter(i, g, g.order.piece)) return true;
      const full = (POWDER[k] ? 1 : RULES.reach) * (this.makes[this.team[i]]?.range(Battle.KINDS[k]) ?? 1),
        wren = this._near_hero(g, 'scout', 16),
        r = this.reach_of(this.u_range[k] * full, 0, false) + (wren ? 3 : 0) + clamp(pz[i], -2, 5) * 0.6,
        dim = wren || !this.night ? r : this.reach_of(this.u_range[k] * full, 0, true),
        dark = dim < r && this.eyes[g.side] ? (r + dim) / 2 : dim;
      let j = this._focus(i, g, r, dark);
      if (j < 0) j = this._pick(px[i], py[i], pz[i], r, dark, this.u_min[k], i, 1 - this.team[i]);
      if (j < 0) {
        this.look_t[i] = t + 0.8;
        return false;
      }
      cool[i] = t + (this.u_every[k] * this.R(0.9, 1.15)) / (this.hot && pinned(g) ? FIGHT.pin.shoot : 1) / ((POWDER[k] && this.makes[this.team[i]]?.reload) || 1);
      this.seen_t[i] = t;
      if (!go) {
        this._stop(i, SHOOT);
        this.act_t[i] = t;
      }
      if (POWDER[k]) {
        (BURSTS.has(POWDER[k]) ? shell : fire)(this, i, j); // powder and later: ranged.js
        return true;
      }
      this._arrow(
        i,
        j,
        this.u_dmg[k] *
          this.lv[i] *
          (this.at[j] === 0 ? (this.hot ? HOT_ARROW : ARROW)[this.kind[j]] : 1) *
          (1 + 0.05 * clamp(pz[i] - pz[j], -4, 4)) *
          (this.at[j] === 0 && this.group[i] < this.groups.length && this.groups[this.group[i]].calm && KC[this.kind[j]] === 4 ? RULES.steady : 1) *
          (this.at[j] === 0 && this.foe[j] >= 0 && this.go[j] === 0 && this._other(i, this.foe[j]) ? RULES.busy : 1),
        this.cov[j] * (this.at[j] > 0 && this._burnt.has(this.at[j]) ? 0.35 : 1),
      );
      return true;
    }
    // A gun at a piece of the castle. False when he cannot from here.
    _batter(i, g, id) {
      const k = this.kind[i],
        q = this.w.pieces.get(id),
        t = this.t;
      if (!q || q.dead || !(is_heavy(this, k) || STEEL[k]) || this.ammo[i] === 0) return false;
      const d = q.dist(V(this.px[i], this.py[i]));
      if (d > this.u_range[k] || d < this.u_min[k]) return false;
      if (t < this.cool[i]) return true;
      this.cool[i] = t + (this.u_every[k] * this.R(0.9, 1.15)) / (this.hot && pinned(g) ? FIGHT.pin.shoot : 1) / ((POWDER[k] && this.makes[this.team[i]]?.reload) || 1);
      this.seen_t[i] = g.prog = t;
      this._stop(i, SHOOT);
      this.act_t[i] = t;
      return shell_at(this, i, q.p.x, q.p.y, { piece: id });
    }
    // Is he fighting a friend of i, who is not a bowman himself?
    _other(i, f) {
      return f !== i && this.team[f] === this.team[i] && this.u_range[this.kind[f]] === 0;
    }
    // A man of the group they were told to shoot at, if one is in reach.
    _focus(i, g, r, dark) {
      const e = g.focus >= 0 ? this.groups[g.focus] : null;
      if (!e || !e.alive || !e.men.length) return -1;
      for (let k = 0; k < 4; k++) {
        const j = e.men[(i * 7 + k * 5 + this.tick) % e.men.length],
          d = Math.hypot(this.px[j] - this.px[i], this.py[j] - this.py[i]);
        if (
          this.act[j] < DIE &&
          !(this.unseen && this.unseen(j, this.px[i], this.py[i])) &&
          d < r &&
          d >= this.u_min[this.kind[i]] &&
          (d < dark || this.lit[tile(this.px[j], this.py[j])]) &&
          this._sees(this.px[i], this.py[i], this.pz[i], this.px[j], this.py[j], this.pz[j])
        )
          return j;
      }
      return -1;
    }
    _pick(x, y, z, r, dark, near, who, foes = 1) {
      if (foes === 1 && who >= 0 && who < this.n && this.team[who] === 0 && !this.out[who] && this.group[who] < this.groups.length) {
        const j = this._focus(who, this.groups[this.group[who]], r, dark);
        if (j >= 0) return j;
        if (this.hot && this.at[who] > 0) {
          // from a wall: first whoever is at its foot, then the bows that shoot at us, then the rest. From a tower, which stands higher: the bows first
          const foot = () => super._pick(x, y, z, Math.min(r, FIGHT.storm.foot), Math.min(dark, FIGHT.storm.foot), near, who, foes),
            bows = () => this._their_bows(x, y, z, r, dark, who),
            up = this.w.pieces.get(this.at[who])?.kind === 'tower',
            c = up ? bows() : foot();
          if (c >= 0) return c;
          const a = up ? foot() : bows();
          if (a >= 0) return a;
        }
      }
      return super._pick(x, y, z, r, dark, near, who, foes);
    }
    // One of the bows outside that is in range and in sight, not the same one for everybody.
    _their_bows(x, y, z, r, dark, who) {
      let best = -1,
        bd = Infinity;
      for (const g of this.groups) {
        if (g.side !== 1 || !g.alive || g.engine || g.state === 'rout' || Math.hypot(g.p.x - x, g.p.y - y) > r + 8) continue;
        for (const j of g.men) {
          if (this.act[j] >= DIE || !(this.u_range[this.kind[j]] > 0)) continue;
          const d = Math.hypot(this.px[j] - x, this.py[j] - y);
          if (d > r || (d > dark && !this.lit[tile(this.px[j], this.py[j])])) continue;
          const v = d + ((who * 31 + j * 17) % 7);
          if (v < bd && this._sees(x, y, z, this.px[j], this.py[j], this.pz[j])) {
            bd = v;
            best = j;
          }
        }
      }
      return best;
    }

    // Who strikes whom, and how.
    _blow(i, f, dmg) {
      this._who = i; // for the report: who felled whom
      const { kind, face, px, py, chg } = this,
        ki = kind[i],
        kf = kind[f],
        a = KC[ki],
        b = KC[kf],
        g = this.groups[this.group[i]],
        e = this.groups[this.group[f]],
        tm = this.team[i];
      dmg *= this.lv[i];
      if (POWDER[ki] && ROLE[ki] === 'line' && this.makes[tm]) dmg *= this.makes[tm].melee;
      if (g) {
        dmg *= 1 - RULES.tired * g.tired;
        if (g.ysolt) dmg *= RULES.ysolt[0];
        if (this.hot) dmg *= this.spirit_of(i);
      }
      if (!this.out[i] && !this.out[f]) return dmg; // at the walls: the rules of the siege
      dmg *= (this.hot ? HOT_BLOW : BLOW)[ki * K + kf];
      const from = Math.atan2(px[i] - px[f], py[i] - py[f]) - face[f],
        behind = Math.cos(from) < -0.35,
        other = this.foe[f] >= 0 && this.foe[f] !== i,
        set = this.go[f] === 0 && !behind && !other;
      const guard = a === 4 && b === 0 && !(this.hot && e && (px[i] - px[f]) * e.dir.x + (py[i] - py[f]) * e.dir.y < 0) && this._guarded(f); // spears in front of the bows do not help against horses in their backs
      if (guard) dmg *= RULES.guard;
      const F0 = g && g.form !== 'line' && this.t >= g.form_t ? F[g.form] : null,
        F1 = e && e.form !== 'line' && this.t >= e.form_t ? F[e.form] : null;
      const stuck = a === 4 && chg[i] > 6 && ((b === 1 && set) || guard), // horses on spears
        ran = chg[i] > (a === 4 ? 6 : 4);
      if (a === 4 && chg[i] > 6) {
        if (stuck) {
          const h = 14 * (kf === PIKE ? RULES.pike[2] : RULES.stop) * this.loud;
          this.hurt(i, h, 'theirs', 0);
          this._note(1 - tm, 'stop', h, ki);
          if (this.hot) this._crash(g, e, i, f, true, 1);
        } else {
          if (this.hot) {
            this._crash(g, e, i, f, false, g?.push?.until > this.t ? POWER.charge.crash : 1);
            this.knock(f, px[i], py[i], FIGHT.crash.throw);
          }
          const light = ki === RIDER,
            was = dmg;
          dmg *= (light ? RULES.light[0] : RULES.charge) * (this.foe[f] >= 0 && this.foe[f] !== i && this.go[f] === 0 ? RULES.anvil : 1);
          if (F0 && F0.charge) dmg *= F0.charge;
          if (F1 && F1.charged) dmg *= F1.charged;
          dmg *= this.loud;
          for (const j of this._ring(f, 1.3)) {
            const h = (light ? RULES.light[1] : 11) * this.loud;
            this.hurt(j, h, 'theirs', 0);
            this._note(tm, 'charge', h, kf);
            if (this.hot && this.act[j] < DIE) this.knock(j, px[i], py[i], FIGHT.crash.throw * 0.7);
          } // the horse itself
          this._note(tm, 'charge', Math.min(dmg, this.u_hp[kf]) - was, kf);
        }
        chg[i] = 0;
      }
      if (this.hot && g) {
        if (a !== 4 && chg[i] > 4 && g.order.do === 'charge') {
          // men on foot at a run
          this._crash(g, e, i, f, false, FIGHT.crash.foot);
          this.knock(f, px[i], py[i], FIGHT.crash.throw * 0.5);
          this._note(tm, 'charge_side', dmg * (this.loud - 1), kf);
          dmg *= this.loud;
          chg[i] = 0;
        }
        const P = g.push;
        if (P && P.until > this.t && this.did[i] !== P.id) {
          this.did[i] = P.id;
          const k = stuck ? 1 : (behind || (e && !this._ahead(e, i, f)) ? P.side : b === 1 ? 1 : P.front) * (ran ? 1 : this.loud); // who ran has struck hard already
          this._note(tm, 'charge_side', dmg * (k - 1), kf);
          dmg *= k;
        }
      }
      if (a === 1 && b === 4 && chg[f] > 6 && this.go[i] === 0) {
        const k = ki === PIKE ? RULES.pike[1] : RULES.stop;
        this._note(tm, 'stop', dmg * (k * this.loud - 1), kf);
        dmg *= k * this.loud;
        chg[f] = 0;
      }
      const hill = clamp(1 + (this.hot && !this.home ? FIGHT.hill : RULES.hill) * (this.pz[i] - this.pz[f]), 0.75, 1.35);
      dmg *= hill;
      if (hill > 1.05) this._note(tm, 'hill', dmg * (1 - 1 / hill), kf);
      if (behind) {
        const k = kf === PIKE ? RULES.pike[0] : RULES.back;
        dmg *= k;
        if (e) e.hits++;
        this._note(tm, 'flank', dmg * (1 - 1 / k), kf);
      }
      if (F0) {
        const k = F1 && F1 === F.shields && F0.shields ? F0.shields : F0.harm;
        dmg *= k;
        if (F0 === F.wedge) this._note(tm, 'wedge', dmg * (1 - 1 / k), kf);
      }
      if (F1) {
        const front = this._ahead(e, i, f),
          k = front ? F1.blow : F1.side;
        dmg *= k;
        if (!front && !behind && k > 1) this._note(tm, 'flank', dmg * (1 - 1 / k), kf);
      }
      if (e && e.wake > this.t) dmg *= this.sleep ? WAR.raid[this.hot ? 'struck_long' : 'struck'] : WAR.ambush.struck;
      if (tm === this.first && this.t < WAR.ambush.time) {
        dmg *= 1 + WAR.ambush.harm;
        this._note(tm, 'ambush', dmg, kf);
      } else if (e && e.wake > this.t) this._note(tm, 'raid', dmg, kf);
      if (this.makes[tm]) {
        const m = this.makes[tm],
          r = m.rank(Battle.KINDS[ki]);
        if (r) this._note(tm, 'rank', dmg * WAR.rank.harm * r, kf);
        if (m.gear > 1) this._note(tm, 'gear', dmg * (m.gear - 1), kf);
        if (m.harm < 0.97) this._note(1 - tm, 'hunger', dmg * (1 - m.harm) * 2, kf);
      }
      this._note(tm, 'blades', dmg, kf);
      if (this.traits) TR.trait_hit(this, i, f);
      return dmg;
    }
    // Bowmen with spears or stakes close by, or in marsh, need not fear horses.
    _guarded(f) {
      if (this.foot[tile(this.px[f], this.py[f])] < 0.8) return true;
      if (
        this.team[f] === 0 &&
        this.works.length &&
        this.works.some((q) => q.kind === 'stakes' && q.state === 'ready' && Math.hypot(q.p.x - this.px[f], q.p.y - this.py[f]) < q.r + 4)
      )
        return true;
      if (
        this.team[f] === 0 &&
        this.traps.some((q) => q.kind === 'spikes' && q.left > 0 && Math.hypot(q.p.x - this.px[f], q.p.y - this.py[f]) < q.r + 4)
      )
        return true;
      for (const g of this.groups)
        if (
          g.side === this.team[f] &&
          g.alive > 3 &&
          g.state !== 'rout' &&
          !g.quit &&
          !g.engine &&
          this._cls(g) === 1 &&
          Math.hypot(g.p.x - this.px[f], g.p.y - this.py[f]) < 5 + (g.wide * g.gap) / 2
        )
          return true;
      return false;
    }
    _ring(f, r) {
      // comrades of f near him
      const out = [],
        x = this.px[f],
        y = this.py[f];
      for (const j of this.groups[this.group[f]] ? this.groups[this.group[f]].men : [])
        if (j !== f && this.act[j] < DIE && Math.abs(this.px[j] - x) < r && Math.abs(this.py[j] - y) < r && this.at[j] === 0) {
          out.push(j);
          if (out.length > 2) break;
        }
      return out;
    }
    // A hero badly hurt is led off the field before it is too late.
    _carry_off(i) {
      const side = this.team[i],
        id = Battle.KINDS[this.kind[i]].slice(5),
        h = this.heroes[side][id],
        g = this.groups[this.group[i]];
      if (!h || h.state !== 'well') return;
      h.state = 'wounded';
      this.events.push({ e: 'hero', id, who: h.who, name: h.name, state: 'wounded', side, p: V(this.px[i], this.py[i]) });
      if (side === 0 && this.home) {
        if (g.free) this._o_post([g], {});
        return;
      }
      if (this.mode[i] !== M.CLIMB) this.mode[i] = M.FLEE;
      else this.cnext[i] = M.FLEE;
      if (g.men.length === 1) {
        this._release(g);
        g.quit = true;
        g.way = null;
        g.order = { do: 'leave', done: false };
      }
    }
    hurt(i, dmg, by, pid) {
      const who = this._who ?? -1;
      this._who = -1;
      if (this.act[i] >= DIE || (this.duel && sworn(this, i))) return;
      this.last_blow = this.t;
      dmg *= (LOUD.has(by) ? this.k_burst : this.k_harm) * this.late;
      if (this.hot && this.groups[this.group[i]]?.state === 'back') dmg *= FIGHT.away;
      if (this.traits && this.groups[this.group[i]]?.order?.do === 'ride') dmg *= TR.TRAIT.ride.harm;
      if (this.hot && this.groups[this.group[i]]?.firm > this.t) dmg *= POWER.rally.firm; // men who were rallied
      if (this.hot && this.groups[this.group[i]]?.steady?.until > this.t) dmg *= this.groups[this.group[i]].steady.k; // powers.js: who heard a word in time
      if (this.hot && by === 'stone throwers' && this.at[i] === 0) dmg *= 1 - cover_at(this, i);
      if (by === 'fire ditch') this._note(0, 'ditch', Math.min(dmg, this.hp[i]), this.kind[i]);
      else if (by === 'stone throwers') this._note(1 - this.team[i], 'stones', Math.min(dmg, this.hp[i]), this.kind[i]);
      super.hurt(i, dmg, by, pid);
      this.quiet = this.t;
      if (this.u_hero[this.kind[i]] && this.act[i] < DIE && this.hp[i] < 0.3 * this.u_hp[this.kind[i]]) this._carry_off(i);
      if (this.act[i] !== DIE) return;
      const s = this.team[i],
        name = Battle.KINDS[this.kind[i]],
        c = this.tally[s].dead,
        g = this.groups[this.group[i]];
      if (g) {
        g.lost++;
        g.hurt_t = this.t;
      }
      if (name.startsWith('hero_')) {
        const h = this.heroes[s][name.slice(5)];
        h.state = this.rnd() < (h.luck ?? 0.3) ? 'dead' : 'wounded';
        this.events.push({ e: 'hero', id: name.slice(5), who: h.who, name: h.name, state: h.state, side: s, p: V(this.px[i], this.py[i]) });
        for (const o of this.groups) if (o.side === s && o.free) o.nerve -= 0.12;
        if (h.state !== 'dead') return;
      }
      c[name] = (c[name] || 0) + this.many[i];
      if (who >= 0 && this.team[who] !== s) {
        const F = ((this.felled ||= [{}, {}])[1 - s]),
          k = Battle.KINDS[this.kind[who]];
        F[k] = (F[k] || 0) + this.many[i];
        if ((by === 'arrows' || by === 'theirs') && !this.at[who]) this.deed[1 - s].shot_dead = (this.deed[1 - s].shot_dead || 0) + this.many[i];
      }
    }

    // ================================================================ groups

    _group_tick(g) {
      if (!g.free && g.side === 1) {
        if (g.nerve0 !== undefined && g.party) g.nerve = Math.min(1, g.nerve0 + (g.ysolt ? 0.12 : 0));
        const s0 = g.s;
        this._gp = g.pace;
        super._group_tick(g);
        this._gp = 1;
        if (g.party && g.alive && g.state !== 'rout') this._together(g, s0);
        if (this.hot && g.party && g.alive && g.state === 'work' && !(g.follow?.alive && !['rout', 'back'].includes(g.follow.state))) this._tool_gone(g); // whoever leads the party, or has lost who led it
        if (g.party && g.alive && g.state !== 'rout' && g.party.fill && g.plan.obs.every((o) => o.done))
          for (const x of this.groups)
            if (x.party === g.party) {
              this._release(x);
              x.order = { do: 'hold', done: true };
            }
        this._weary(g);
        if (this.hot && g.state !== 'rout' && !g.free && !g.broke && g.party && g.alive && g.alive < (g.n0 || g.start) * FIGHT.storm.breaks) this._rout(g); // while there is enough left to come again
        return;
      }
      const { act, px, py } = this,
        men = [];
      let x = 0,
        y = 0,
        lag = 0,
        busy = 0;
      for (const i of g.men)
        if (act[i] < DIE) {
          men.push(i);
          x += px[i];
          y += py[i];
          if (act[i] === STRIKE) busy++;
        }
      if (men.length !== g.men.length) {
        g.men = men;
        men.forEach((i, k) => {
          this.slot[i] = k;
        });
        if (g.wide > men.length) g.wide = Math.max(1, men.length);
      }
      const was = g.alive;
      g.alive = men.length;
      if (!g.alive) return;
      g.p = V(x / g.alive, y / g.alive);
      g.busy = busy / g.alive;
      if (g.state === 'rout' || g.quit) return;
      if (g.free) {
        let c = 0;
        for (const i of men)
          if (this.mode[i] === M.GROUP || this.mode[i] === M.CREW) {
            const s = g.engine ? g.a : this._slot(g, this.slot[i]);
            lag += Math.min(12, Math.hypot(s.x - px[i], s.y - py[i]));
            c++;
          }
        g.lag = c ? lag / c : 0;
        if (g.engine)
          g.lag = Math.max(
            0,
            this.engines.reduce((a, e) => (e.group === g.id && e.state !== 'dead' ? Math.max(a, dist(e.p, this._eslot(g, e))) : a), 0),
          );
      }
      this._weary(g);
      this._heart(g, was);
      if (g.halt > this.t) return; // machines that somebody switched off (boon.js)
      if (g.wake > this.t) {
        this._stir(g);
        return;
      }
      if (g.free && g.side === this.you && !g.asked && !this.sides[g.side].plain) this._by_himself(g);
      if (g.state === 'rout' || !g.free) return;
      const o = g.order;
      if (o.do === 'round') {
        this._rounding(g);
        return;
      }
      if (o.do === 'dig' && !o.done) {
        this._digging(g);
        return;
      }
      if ((o.do === 'attack' || o.do === 'charge') && !o.done) {
        let e = this.groups[g.target];
        if (!e || !e.alive || e.state === 'rout' || e.quit || (e.state === 'back' && this.t - e.back_t > 2 && g.by !== 'you')) {
          e = this._near_group(1 - g.side, g.p, (h) => dist(h.p, g.p) < 15 && h.state !== 'back');
          if (!e) {
            g.way = null;
            g.target = g.focus = -1;
            g.a = this._here(g);
            g.order = { do: 'hold', done: true };
            this._dress(g);
            return;
          }
          g.target = g.focus = e.id;
          g.order = { ...o, group: e.id };
        }
        if (g.busy > 0.15) {
          g.a = V(g.p.x, g.p.y);
          g.way = null;
          if (this.shut[tile(g.a.x, g.a.y)]) g.a = this._free_near(g.a);
          g.repath = this.t;
        } else if (g.mood === 2 && this.hot) {
          // they stand and will not go nearer
        } else if (!g.way ? this.t - g.repath > 1 : dist(e.p, g.goal) > 3 && this.t - g.repath > 1.5) this._closing(g, e, o.do === 'charge');
        else if (g.way && !this._far(g)) {
          const d = dist(g.p, e.p);
          g.run = o.do === 'charge' || d < (this._cls(g) === 4 ? 24 : 11);
        }
        if (g.way && this._far(g) && o.do !== 'charge' && dist(g.p, e.p) < this._range(g) * 0.8) {
          g.way = null;
          g.dir = g.face = this._to(g.a, e.p);
        }
      } else if (o.do === 'loose') {
        if (this._cls(g) > 0) g.a = this._free_near(g.p);
      } else if (!g.way) {
        o.done = o.done || g.lag < 1.2 || this.t - g.arrived > 6;
        if (g.lag > 6 && g.busy < 0.1 && !g.engine && this.t - g.hurt_t > 4 && this.t - g.repath > 5) {
          g.repath = this.t;
          if (!this._joins(g.side, this._free_near(g.p), this._free_near(g.a))) g.a = this._reach(g, this._here(g));
        }
      }
      if (g.led && g.leader >= 0 && act[g.leader] >= DIE) {
        g.led = false;
        g.leader = -1;
        for (const h of this.groups) if (h.side === g.side && h.free) h.nerve -= 0.15;
        this.events.push({ e: 'leader', p: g.p, red: false, side: g.side });
      }
    }
    _weary(g) {
      let run = 0,
        hit = 0;
      for (const i of g.men) {
        if (this.go[i] === 2) run++;
        if (this.act[i] === STRIKE) hit++;
      }
      const n = Math.max(1, g.alive);
      g.tired = clamp(
        (g.tired || 0) +
          ((run / n) * (this._cls(g) === 4 ? 0.0035 : 0.005) + (hit / n) * 0.005) * (this.snow ? 1.4 : this.sky === 'heat' ? 1.25 : 1) -
          (run + hit < n * 0.2 ? 0.006 : 0),
        0,
        1,
      );
      g.ysolt = this._near_hero(g, 'captain', 15);
      if (this.hot) {
        g.hero_near = g.ysolt || this._near_hero(g, '', 15);
        unpin(this, g);
      }
      if (this.traits) TR.trait_tick(this, g);
      g.calm =
        g.free &&
        this._cls(g) === 0 &&
        !this.groups.some(
          (o) =>
            o.side !== g.side && o.alive && o.state !== 'rout' && !o.engine && this._cls(o) !== 4 && Math.hypot(o.p.x - g.p.x, o.p.y - g.p.y) < 30,
        );
    }
    // Courage: goes with the fallen, blows from behind and friends who run; comes back in quiet.
    _heart(g, was) {
      const top = g.nerve0 * (0.45 + (0.55 * g.alive) / Math.max(1, g.n0)) + (g.ysolt ? RULES.ysolt[2] : 0) + (g.vow ? TR.TRAIT.vow.nerve : 0);
      let v = g.nerve;
      if (g.lost)
        v -= ((RULES.heart * (this.hot ? FIGHT.heart : 1) * (1.35 - 0.6 * g.nerve0) * g.lost) / Math.max(4, g.n0)) * (g.ysolt ? RULES.ysolt[1] : 1) * TR.fear_k(this, g);
      if (g.hits) v -= Math.min(0.03, (0.06 * g.hits) / g.alive);
      g.lost = g.hits = 0;
      if (this.t - g.hurt_t > 5 && v < top) v = Math.min(top, v + 0.006);
      g.nerve = clamp(v, 0, 1);
      if (this.hot && this._mood(g)) return;
      if (g.nerve >= 0.08) return;
      if (!(g.side === 0 && this.home && !g.free)) this._rout(g);
      else if (this.hot && (this._yard_lost() || this._beside(g))) this._lay_down(g);
    }
    // Attackers enough stand in the innermost yard.
    _yard_lost() {
      if (!this.yard_ || !this.door) return false;
      let n = 0;
      for (const i of this._around(this.door, FIGHT.storm.inside[1]))
        if (this.at[i] === 0 && this.mode[i] !== M.FLEE && this.yard_[tile(this.px[i], this.py[i])] && ++n >= FIGHT.storm.inside[0]) return true;
      return false;
    }
    // Attackers enough are through the outer wall and right beside this group.
    _beside(g) {
      if (!this.inside_) return false;
      let n = 0;
      for (const i of this._around(g.p, FIGHT.storm.inside[2]))
        if (this.at[i] === 0 && this.mode[i] !== M.FLEE && this.inside_[tile(this.px[i], this.py[i])] && ++n >= FIGHT.storm.inside[0]) return true;
      return false;
    }
    // Men of a garrison who have no courage left hold their wall, but not once the yard is lost or the enemy is through the wall beside them: they throw down their arms and run for the keep.
    _lay_down(g) {
      g.state = 'rout';
      g.mood = 3;
      g.home = V(this.door.x, this.door.y);
      g.order = { do: 'rout', done: false };
      g.way = null;
      for (const i of g.men) {
        if (this.act[i] >= DIE) continue;
        this.out[i] = 1;
        this.stk[i] = 0;
        if (this.mode[i] !== M.CLIMB) this.mode[i] = M.FLEE;
        else this.cnext[i] = M.FLEE;
      }
      this.events.push({ e: 'rout', p: g.p, group: g.id, team: 0 });
    }
    // The step of courage a group is on. True when it is falling back and all is said.
    _mood(g) {
      const q = g.nerve / (g.nerve0 || 0.6),
        was = g.mood;
      g.mood = g.state === 'back' ? 3 : q < FIGHT.steps[1] ? 2 : q < FIGHT.steps[0] ? 1 : 0;
      if (g.mood === 2 && was < 2) this.events.push({ e: 'balk', group: g.id, side: g.side, p: V(g.p.x, g.p.y) });
      if (g.state !== 'back') return false;
      if (g.nerve < 0.08) return false; // caught while they ran: that is the end of it
      const quiet = this.t - Math.max(g.hurt_t, g.back_t) > FIGHT.rally_quiet * (g.vow ? TR.TRAIT.vow.rally : 1) && g.busy < 0.05;
      if (quiet && g.alive >= (g.n0 || g.start) * (this.home ? FIGHT.storm.share : FIGHT.rally_share)) this.rally(g);
      else if (quiet || this.t - g.back_t > FIGHT.rally_most) this._rout(g, true);
      return true;
    }
    // A line breaks for the first time: back behind its own side, where it can find itself again. False when there is nowhere to go.
    _fall_back(g) {
      if (g.broke || g.engine || g.quit || (g.state !== 'work' && g.free) || g.alive < 4 || g.kind.startsWith('hero_') || (g.side === 0 && this.home))
        return false;
      const foes = this.groups.filter((e) => e.side !== g.side && e.alive > 0 && e.state !== 'rout' && !e.quit);
      if (!foes.length) return false;
      const own = this.groups.filter(
          (o) => o !== g && o.side === g.side && o.alive > 0 && o.state !== 'rout' && o.state !== 'back' && !o.quit && !o.engine,
        ),
        c = own.length ? this._middle_of(own) : g.p,
        d = this._to(this._middle_of(foes.filter((e) => dist(e.p, g.p) < 45).concat(foes.slice(0, 1))), c),
        far = FIGHT.fall_back,
        p = V(clamp(c.x + d.x * far + (g.p.x - c.x) * 0.4, -57, 57), clamp(c.y + d.y * far + (g.p.y - c.y) * 0.4, -57, 57)),
        again = g.free ? null : g.party?.piece || this.keep.id;
      if (dist(this._reach(g, p), g.p) < 5) return false;
      g.broke = 1;
      g.back_t = this.t;
      this._march(g, p, V(-d.x, -d.y), 0, true);
      g.state = 'back';
      g.again = again;
      g.target = g.focus = -1;
      g.cap = 9;
      g.lost = g.hits = 0;
      g.nerve = FIGHT.back_nerve;
      g.mood = 3;
      g.order = { do: 'back', p: g.goal, done: !g.way };
      this._spread(g, false);
      return true;
    }
    // Fear runs along the line, unless a fresh group stands close by. This is what a reserve is for.
    _spread(g, gone) {
      const near = (o, r) => o !== g && o.alive > 0 && o.state !== 'rout' && !o.quit && dist(o.p, g.p) - (o.wide * o.gap + g.wide * g.gap) * 0.25 < r,
        own = this.groups.filter((o) => o.side === g.side && o.state !== 'back'),
        fresh = own.find(
          (o) =>
            near(o, FIGHT.fresh_near) &&
            !o.engine &&
            !o.broke &&
            o.mood === 0 &&
            o.busy < 0.1 &&
            o.alive > o.n0 * 0.85 &&
            o.alive > 5 &&
            this._cls(o) > 0,
        );
      if (!fresh) for (const o of own) if (near(o, FIGHT.shock_near)) o.nerve -= FIGHT.shock_nerve * (o.ysolt ? RULES.ysolt[1] : 1);
      if (!gone) for (const o of this.groups) if (o.side !== g.side && near(o, FIGHT.shock_near)) o.nerve = Math.min(1, o.nerve + FIGHT.cheer);
      this.events.push({ e: 'line_break', group: g.id, side: g.side, p: V(g.p.x, g.p.y), n: g.alive, gone, held: fresh ? fresh.id : -1 });
    }
    // They turn round and stand again. For a group that falls back; answers whether it did.
    rally(g) {
      if (g.state !== 'back' || !g.alive) return false;
      g.state = 'work';
      g.nerve = Math.max(g.nerve, Math.min(g.nerve0, FIGHT.rally_nerve));
      g.pin = 0;
      g.mood = 0;
      g.lost = g.hits = 0;
      g.start = g.alive; // whoever storms is counted from here
      g.way = null;
      g.a = this._here(g);
      this._dress(g);
      g.order = { do: 'hold', done: true };
      this.minds[g.side]?.told?.delete(g.id);
      this.events.push({ e: 'rally', group: g.id, side: g.side, p: V(g.p.x, g.p.y), n: g.alive });
      if (g.again) this._o_storm([g], { do: 'storm', piece: this.w.pieces.get(g.again)?.dead ? this.keep.id : g.again });
      g.again = null;
      return true;
    }
    // all: nobody asks whether they could come back
    _rout(g, all = false) {
      if (this.will?.[g.side] > this.t) return void (g.nerve = Math.max(g.nerve, 0.2)); // nobody runs now (boon.js)
      if (this.traits && TR.stands_fast(this, g)) return;
      if (this.hot && !all && this._fall_back(g)) return;
      if (
        g.party &&
        g.engine &&
        g.follow &&
        g.follow.alive > 5 &&
        g.follow.state !== 'rout' &&
        this.engines.some((e) => e.group === g.id && e.state !== 'dead')
      )
        return; // others will take their places
      if (g.side === 0 && this.home) {
        // back behind the walls, and not much use for a while
        if (g.free) {
          this._o_post([g], {});
          g.nerve = 0.3;
          this.events.push({ e: 'rout', p: g.p, group: g.id, team: 0 });
        }
        return;
      }
      const plan = g.plan;
      if (plan === NO_PLAN) g.plan = { ...NO_PLAN };
      super._rout(g);
      if (this.hot) {
        g.mood = 3;
        if (!all) this._spread(g, true);
      }
      if (plan === NO_PLAN) g.plan = NO_PLAN;
      g.way = null;
      g.order = { do: 'rout', done: false };
      for (const i of g.men)
        if (this.act[i] < DIE) {
          this.out[i] = 1;
          this.stk[i] = 0;
        }
      for (const e of this.engines) if (e.group === g.id) e.hands = [];
      for (const h of this.groups) if (h.side !== g.side && h.free && dist(h.p, g.p) < 18) h.nerve = Math.min(1, h.nerve + 0.05);
    }
    // Help arrives. from: angle or point, as for a side. Answers the ids of the new groups.
    add(side, units, from = this.sides[side].from) {
      let c = 0;
      for (const k in units) c += units[k] || 0;
      if (!c || this.over !== '' || this.groups.length > 230) return [];
      if (this.n + c > this.cap) this._grow(this.n + c + 120);
      const p =
          from && typeof from === 'object' ? V(clamp(from.x, -59, 59), clamp(from.y, -59, 59)) : super._rim(typeof from === 'number' ? from : 0),
        on = this._ground || this._floods[0],
        at = this._spot(p, on),
        foe = this._near_group(1 - side, at),
        men = {},
        eng = {};
      for (const k in units) (Armies.is_unit(k) ? men : eng)[k] = units[k];
      const figures = this._figures(side, men);
      const was = this._floods[side ? 0 : HOLD];
      this._floods[side ? 0 : HOLD] = on;
      this.placed[side] = true;
      const gs = this._raise(side, figures, eng, at);
      this._stand(side, gs, at, foe ? foe.p : V(0, 0), on);
      this._floods[side ? 0 : HOLD] = was;
      for (const g of gs) {
        g.home = this._edge(at, V(at.x, at.y), on);
        for (const i of g.men) {
          this.qx[i] = this.px[i];
          this.qy[i] = this.py[i];
          this.qz[i] = this.pz[i];
        }
      }
      if (side) this._first += c;
      this._dirty = true;
      this._index();
      this.events.push({ e: 'help', side, p: at, n: c }, { e: 'horn', p: at });
      if (this.minds[side]) this.minds[side].joined(gs);
      return gs.map((g) => g.id);
    }
    // Retreat in order. The garrison of a castle goes back to its posts instead.
    leave(side) {
      if (this.over !== '') return { ok: false, why: 'The fight is over.' };
      if (side === 0 && this.home) {
        const out = this.groups.filter((g) => g.side === 0 && g.free && g.alive);
        if (out.length) this._o_post(out, {});
        return { ok: true, why: '' };
      }
      for (const g of this.groups)
        if (g.side === side && g.alive && g.state !== 'rout' && !g.quit) {
          this._release(g);
          g.quit = true;
          g.way = null;
          g.order = { do: 'leave', done: false };
          for (const i of g.men)
            if (this.act[i] < DIE) {
              if (this.mode[i] === M.CREW) this._unhand(i);
              if (this.mode[i] !== M.CLIMB) this.mode[i] = M.FLEE;
              else this.cnext[i] = M.FLEE;
              this.stk[i] = 0;
              this._routes[i] = null;
            }
          for (const e of this.engines) if (e.group === g.id && e.state !== 'dead') this._engine_dead(e, false, true);
        }
      this.events.push({ e: 'retreat', side });
      return { ok: true, why: '' };
    }

    // ================================================================ surprise, camps, sappers and the works of a castle

    // The other side of an ambush stands dazed; a camp that is raided at night sleeps.
    _surprise() {
      if (this.first >= 0) {
        const s = 1 - this.first,
          k = this.eyes[s] ? WAR.ambush.eyes : 1;
        this.events.push({ e: 'ambush', side: this.first, p: this.groups.length ? this.groups[0].p : V(0, 0) });
        for (const g of this.groups)
          if (g.side === s) {
            g.wake = WAR.ambush.daze * k;
            g.nerve -= WAR.ambush.nerve * k;
          }
        if (k < 1) this.first = -1; // seen in time: a shout, and no more
      } else if (this.sleep) {
        const k = this.eyes[0] ? WAR.raid.eyes : 1,
          R = WAR.raid,
          own = this.groups.filter((g) => g.side === 0);
        let x = 0,
          y = 0;
        for (const g of own) {
          x += g.a.x;
          y += g.a.y;
          g.wake = this.R(R.wake[0], R.wake[1]) * k;
          g.nerve -= R.nerve * k;
        }
        this.camp = { p: V(x / Math.max(1, own.length), y / Math.max(1, own.length)), r: R.r, burnt: 0 };
      }
    }
    // A sleeper wakes when somebody is upon him.
    _stir(g) {
      if (!this.sleep || g.wake - this.t < WAR.raid.rise) return;
      if (g.hurt_t > 0 || this.groups.some((o) => o.side !== g.side && o.alive && dist(o.p, g.p) - (o.wide + g.wide) * 0.3 < WAR.raid.near)) {
        g.wake = this.t + WAR.raid.rise;
        this.events.push({ e: 'wake', group: g.id, p: V(g.p.x, g.p.y) });
      }
    }
    _burn_camp() {
      const c = this.camp;
      let n = 0;
      if (c.burnt >= 1) return;
      for (const i of this.live)
        if (this.team[i] === 1 && this.act[i] < DIE && this.mode[i] !== M.FLEE && Math.hypot(this.px[i] - c.p.x, this.py[i] - c.p.y) < c.r)
          n += this.kind[i] === SAPPER ? 3 : this.kind[i] === RIDER ? 1.5 : 1;
      if (!n) return;
      const was = c.burnt;
      c.burnt = Math.min(1, c.burnt + ((Math.min(n, 30) / 10) * 0.5) / WAR.raid.burn);
      if (Math.floor(was * 5) !== Math.floor(c.burnt * 5))
        this.events.push({ e: 'burn', p: V(c.p.x + this.R(-4, 4), c.p.y + this.R(-4, 4)), share: c.burnt });
    }
    // Sappers burn engines they come to, and clear stakes and ditches away.
    _sappers() {
      for (const i of this.live) {
        if (
          this.kind[i] !== SAPPER ||
          this.act[i] >= DIE ||
          this.act[i] === STRIKE ||
          this.at[i] > 0 ||
          this.mode[i] === M.FLEE ||
          this.mode[i] === M.CREW
        )
          continue;
        const p = V(this.px[i], this.py[i]),
          tm = this.team[i];
        const e = this.engines.find((e) => e.state !== 'dead' && this.groups[e.group].side !== tm && dist(e.p, p) < 2.6);
        if (e) {
          this.hurt_engine(e, 14, tm ? 'theirs' : 'sappers', true);
          this._note(tm, 'sap', 6, 0);
          if (e.state === 'dead') this.events.push({ e: 'sap', p, engine: e.id });
          continue;
        }
        if (tm === 1)
          for (const q of this.works)
            if (q.kind !== 'oil' && q.state === 'ready' && this._in_work(q, i, 1.4)) {
              q.left -= q.kind === 'ditch' ? 0.05 : 0.6;
              if (q.left <= 0) {
                this._spent(q);
                this.events.push({ e: 'sap', p: q.p, id: q.id });
                this._note(1, 'sap', 60, 0);
              }
              break;
            }
      }
    }
    _set_works() {
      this.works = this.traps
        .filter((q) => WAR.work[q.kind])
        .map((q) => {
          const z = this.w.pieces.get(q.id),
            d = WAR.work[q.kind];
          return Object.assign(q, {
            def: d,
            f: z.f(),
            sd: z.side(),
            w: z.w / 2,
            d: z.d / 2,
            r: d.r || Math.max(z.w, z.d) / 2 + 0.2,
            next: 0,
            tried: 0,
            in: new Set(),
          });
        });
      if (this.works.length) this.traps = this.traps.filter((q) => !WAR.work[q.kind]);
      for (const q of this.works)
        if (q.kind === 'oil') {
          const z = this._gates.filter((z) => !z.dead && z.dist(q.p) < q.def.gate).sort((a, b) => a.dist(q.p) - b.dist(q.p))[0];
          q.gate = z ? z.id : 0;
          if (z) {
            const f = z.f();
            q.to = V(z.p.x + f.x * (z.d / 2 + 1.3), z.p.y + f.y * (z.d / 2 + 1.3));
          } else q.state = 'gone';
        }
      works_begin(this);
    }
    // Is man i on a strip (a ditch or a row of stakes)?
    _in_work(q, i, more = 0) {
      const x = this.px[i] - q.p.x,
        y = this.py[i] - q.p.y;
      return Math.abs(x * q.sd.x + y * q.sd.y) < q.w + 0.2 + more && Math.abs(x * q.f.x + y * q.f.y) < q.d + 0.2 + more;
    }
    _work_in(q) {
      return q.kind === 'oil'
        ? q.to
          ? this._around(q.to, q.r).filter((i) => this.at[i] === 0 && this.mode[i] !== M.CLIMB)
          : []
        : this._around(q.p, q.r + 0.5).filter((i) => this.at[i] === 0 && this.mode[i] !== M.CLIMB && this._in_work(q, i));
    }
    _do_works() {
      for (const q of this.works) {
        if (q.state === 'gone') continue;
        if (q.state === 'burning') {
          if (this.t > q.until) q.state = 'gone';
          continue;
        }
        if (q.kind === 'oil') {
          if (this.w.pieces.get(q.gate).dead) {
            this._spent(q);
            continue;
          }
          if (q.state === 'heating') {
            if (this.t < q.next) continue;
            q.state = 'ready';
          }
          if (this.t >= q.tried) {
            const n = this._work_in(q).length,
              ram = this.engines.some((e) => e.kind === 'ram' && e.state === 'work' && dist(e.p, q.to) < q.r + 1);
            if (n >= q.def.crowd || (ram && n > 1)) this._pour(q, 1);
          }
          continue;
        }
        let inn = this._work_in(q);
        if (this.traits) inn = TR.held_by(this, q, inn);
        if (!inn.length) continue;
        if (q.def.age) {
          work_step(this, q, inn);
          continue;
        }
        if (q.kind === 'stakes') {
          for (const i of inn) {
            if (KC[this.kind[i]] !== 4) {
              this.slow[i] = Math.min(this.slow[i], q.def.slow);
              continue;
            }
            if (this.chg[i] > 2 || this.rnd() < 0.12) {
              this._note(0, 'stakes', q.def.dmg, this.kind[i]);
              this.hurt(i, q.def.dmg * this.R(0.7, 1.2), 'stakes', q.id);
              this.events.push({ e: 'stakes', id: q.id, p: V(this.px[i], this.py[i]) });
              q.left--;
            }
            this.slow[i] = q.def.horse;
            this.chg[i] = 0;
          }
          if (q.left <= 0) this._spent(q);
        } else {
          for (const i of inn) this.slow[i] = Math.min(this.slow[i], q.def.slow);
          if (inn.length >= q.def.crowd && this.t >= q.tried && this._light_ditch(q, 1)) q.tried = this.t + 1.5;
        }
      }
    }
    // '' when poured, else why not.
    _pour(q, own) {
      const d = q.def,
        z = this.w.pieces.get(q.gate);
      if (q.state === 'gone' || !z || z.dead) return 'The gate under it has fallen.';
      if (this.t < q.next) return `It is still heating: ${Math.ceil(q.next - this.t)} seconds.`;
      if (this.wood < d.wood) return 'No wood is left to heat it.';
      q.tried = this.t + 1.5;
      if (
        !this.own.some(
          (i) =>
            this.act[i] < DIE &&
            this.mode[i] !== M.FLEE &&
            (this.at[i] === q.gate || (this.at[i] >= 0 && Math.hypot(this.px[i] - z.p.x, this.py[i] - z.p.y) < 7)),
        )
      )
        return 'Nobody stands at that gate.';
      const men = this._work_in(q);
      if (!own && !men.length) return 'Nobody stands before that gate.';
      q.next = this.t + d.every;
      q.state = 'heating';
      this.wood -= d.wood;
      this.spent.wood += d.wood;
      this.poured++;
      for (const i of men) {
        const e = this.mode[i] === M.CREW ? this.engines[this.eng[i]] : null,
          h = d.dmg * this.R(0.7, 1.15) * (1 - this.u_arm[this.kind[i]] * 0.25) * (e && (e.kind === 'ram' || e.kind === 'tower') ? d.ram : 1);
        this._note(0, 'oil', Math.min(h, this.hp[i]), this.kind[i]);
        this.hurt(i, h, 'boiling oil', q.id);
        const g = this.groups[this.group[i]];
        if (g) g.nerve -= d.fear; // nobody wants to stand there next
      }
      this.events.push({ e: 'pour', id: q.id, p: V(z.p.x, z.p.y), y: this.w.height(z.p) + z.h, to: V(q.to.x, q.to.y) });
      this._bad(q, 5);
      return '';
    }
    _light_ditch(q, own) {
      const { px, py, at, kind } = this;
      if (q.state !== 'ready') return q.state === 'burning' ? 'It burns already.' : 'It has burned out.';
      if (this.rain) return 'It will not burn in the rain.';
      const c = this.own.find(
        (i) =>
          this.act[i] < DIE &&
          (this.u_range[kind[i]] > 0
            ? Math.hypot(px[i] - q.p.x, py[i] - q.p.y) < this.reach_of(this.u_range[kind[i]], at[i] > 0 ? this.w.pieces.get(at[i]).h : 0, false)
            : !own && Math.hypot(px[i] - q.p.x, py[i] - q.p.y) < 8),
      );
      if (c === undefined) return 'Nobody is near enough to light it.';
      q.state = 'burning';
      q.until = this.t + q.def.burn;
      this._shot({
        kind: 'fire',
        from: { x: px[c], y: this.pz[c] + 0.6, z: py[c] },
        to: { x: q.p.x, y: this.w.height(q.p), z: q.p.y },
        t0: this.t,
        t1: this.t + 0.6,
        arc: 1.5,
      });
      const n = Math.max(1, Math.round((q.w * 2) / 2)),
        r = 1.2;
      for (let k = 0; k < n; k++) {
        const s = (k - (n - 1) / 2) * 2;
        this._fire(V(q.p.x + q.sd.x * s, q.p.y + q.sd.y * s), r, q.def.dmg, q.def.burn, 'fire ditch', q.id, 0);
        this.fires[this.fires.length - 1].until = q.until;
      }
      this.events.push({ e: 'ditch', id: q.id, p: q.p });
      this._bad(q, 12);
      this._piece_spent(q.id);
      return '';
    }
    // Men to whom nobody gave a shape find one: standing under arrows, shields up or loose; at blows, a line, or a wedge against a shield wall.
    _by_himself(g) {
      if (g.engine || this.t < g.form_t + 4) return;
      const e = this._near_group(1 - g.side, g.p),
        d = e ? dist(e.p, g.p) - (g.wide * g.gap + e.wide * e.gap) * 0.25 : 99,
        c = this._cls(g),
        can = (f) => F[f].who.includes(g.kind),
        wall = e && e.form === 'shields' && d < 12 && can('wedge');
      let want = 'line';
      if (wall && (g.way || g.form === 'wedge') && (g.busy < 0.3 || g.form === 'wedge')) want = 'wedge';
      else if (d > 10 && this.t - g.shot < 6 && this.t > 3 && !g.way)
        want = c === 0 ? (this.led_ ? 'loose' : 'line') : can('shields') ? 'shields' : 'line';
      if (want !== g.form) {
        this._o_form([g], { form: want });
      }
    }

    // ================================================================ engines, ground, the end

    _engine_step(e, g) {
      if (!g.free) {
        super._engine_step(e, g);
        return;
      }
      const { act, eng, mode, px, py, tick } = this;
      if ((tick + e.id * 3) % 10 === 0) {
        e.hands = e.hands.filter((i) => act[i] < DIE && eng[i] === e.id && mode[i] === M.CREW);
        if (g.state === 'rout' || !g.alive || g.quit) {
          this._engine_dead(e, false, true);
          return;
        }
        if (e.state !== 'up' && e.hands.length < e.need) this._recruit(e, g);
        e.crew = 0;
        for (const i of e.hands) if (Math.abs(px[i] - e.p.x) + Math.abs(py[i] - e.p.y) < 4) e.crew++;
        if (this._by_bram(e.p, g.side)) e.hp = Math.min(e.hp_max, e.hp + 1.5);
      }
      if (e.state === 'up') {
        this._ladder_up(e);
        return;
      }
      if (!e.crew) return;
      const s = this._eslot(g, e),
        far = dist(e.p, s);
      if (far > 0.6 && (g.way || far > 1.5)) {
        if (e.state !== 'stuck') e.state = 'move';
        this._drive(e, this.shut[tile(s.x, s.y)] ? g.a : s, e.def.speed * 1.35);
        return;
      }
      if (e.kind !== 'thrower') {
        e.state = 'wait';
        const a = Math.atan2(g.dir.x, g.dir.y) - e.angle;
        e.angle += Math.atan2(Math.sin(a), Math.cos(a)) * 0.05;
        return;
      }
      this._lob(e, g);
    }
    // A thrower in the open: at a chosen group, or at the nearest crowd.
    _lob(e, g) {
      e.state = 'wait';
      if (this.t < e.t0) {
        e.state = 'work';
        return;
      }
      const far = Math.min(e.def.range, this.mist ? 17 : 99),
        ok = (h) => h.side !== g.side && h.alive > 2 && dist(h.p, e.p) < far && dist(h.p, e.p) > 7,
        f = this.groups[g.focus],
        h = f && f.alive && ok(f) ? f : this._near_group(1 - g.side, e.p, ok);
      if (!h || !h.men.length) {
        e.t0 = this.t + 1;
        return;
      }
      const j = h.men[Math.floor(this.rnd() * h.men.length)],
        d = Math.hypot(this.px[j] - e.p.x, this.py[j] - e.p.y),
        m = 0.5 + d * 0.04;
      const p = V(clamp(this.px[j] + this.R(-m, m), -61, 61), clamp(this.py[j] + this.R(-m, m), -61, 61));
      e.state = 'work';
      e.angle = Math.atan2(p.x - e.p.x, p.y - e.p.y);
      e.t0 = this.t + e.def.every * this.R(0.9, 1.1) * (e.crew >= 2 ? 1 : 2) * (this._by_bram(e.p, g.side) ? 0.75 : 1);
      this._shot({
        kind: 'stone',
        from: { x: e.p.x, y: e.y + 1.6, z: e.p.y },
        to: { x: p.x, y: this.w.height(p), z: p.y },
        t0: this.t,
        t1: this.t + 0.8 + d / 14,
        arc: 3 + d * 0.25,
        piece: 0,
        dmg: 40,
        r: 1.4,
        pid: 0,
        team: g.side,
      });
    }
    _roll(e, p, sp) {
      super._roll(e, p, sp * (this._by_bram(e.p, this.groups[e.group].side) ? 1.35 : 1));
    }
    _ram(e, g, q) {
      const t = e.t0;
      super._ram(e, g, q);
      if (e.t0 !== t && this._by_bram(e.p, g.side)) e.t0 = this.t + e.def.every * 0.75;
    }
    _mend(i) {
      return this.kind[i] === 16 ? 4 : 1;
    }
    _gun_engine(g, r, dark) {
      const all = this.engines;
      this.engines = all.filter((e) => this.groups[e.group].side === 1);
      const e = super._gun_engine(g, r, dark);
      this.engines = all;
      return e;
    }
    _ground_things() {
      super._ground_things();
      if (this.works.length) this._do_works();
      if (this.sap_ && this.tick % 10 === 2) this._sappers();
      if (this.camp && this.tick % 10 === 7) this._burn_camp();
      const snow = this.snow ? 0.85 : 1;
      for (const g of this.groups) {
        const s = snow * (1 - RULES.tired * (g.tired || 0)) * g.pace * (this.hot && pinned(g) && g.state !== 'back' ? FIGHT.pin.speed : 1);
        if (s !== 1) for (const i of g.men) this.slow[i] *= s;
      }
    }
    _reserve() {
      if (this.home) super._reserve();
    }
    _posts_shift() {
      if (this.home) super._posts_shift();
    }

    step() {
      if (this.over !== '') return;
      this._mind = true;
      const last = this.last_?.go ? 1 - this.last_.s : -1; // his men are after the last ones: he has nothing else to say
      if ((this.tick + 1) % 20 === 6 && this.minds[0] && last !== 0) this.minds[0].tick();
      if ((this.tick + 1) % 20 === 16 && this.minds[1] && last !== 1) this.minds[1].tick();
      if (this.hot && (this.tick + 1) % 20 === 11) leaders_step(this);
      this._mind = false;
      const from = this.events.length;
      super.step();
      powers_step(this, from);
    }
    // The four buttons of a side: powers.js.
    powers(s) {
      return powers_of(this, s);
    }
    _judge() {
      if (this.home) this._bridges();
      if (this.hot) forts_step(this);
      if (this.home && !this.heap && this.keep.hp <= 0) {
        this._end(1);
        return;
      }
      const up = [0, 0],
        run = [0, 0];
      for (const i of this.live)
        if (this.act[i] < DIE) {
          const s = this.team[i],
            k = this.kind[i];
          if (this.mode[i] === M.FLEE || (this.mode[i] === M.CLIMB && this.cnext[i] === M.FLEE)) run[s] += this.many[i];
          else if (!this.u_idle[k] && !(this.groups[this.group[i]] && this.groups[this.group[i]].engine)) up[s] += this.many[i];
          else run[s] += 0.001;
        }
      this.up = up;
      // a lord's castle yields when hardly anybody is left and many stand before the door
      if (this.home && this.sides[0].control === 'ai' && up[0] > 0) {
        let had = 0;
        for (const k in this.tally[0].came) if (k !== 'mason') had += this.tally[0].came[k];
        const at =
          up[0] < had * (this.hot ? this._gives_up() : RULES.yield[0])
            ? this._around(this.door, RULES.yield[1]).reduce((n, i) => n + (this.mode[i] !== M.FLEE && this.kind[i] !== 8 ? this.many[i] : 0), 0)
            : 0;
        if (at >= RULES.yield[2] && at >= up[0] * RULES.yield[3]) {
          this.yield_ ||= this.t;
          if (this.t - this.yield_ > RULES.yield[4]) {
            this.events.push({ e: 'yield', p: this.door });
            this._end(1);
            return;
          }
        } else this.yield_ = 0;
      }
      const beaten = up[1] === 0 ? 1 : up[0] === 0 ? 0 : -1;
      if (beaten < 0) {
        this._calm = 0;
        const end = this.hot && this.home ? FIGHT.storm.end : LIMIT;
        if (this.t > end) {
          // the clock takes no won fight away: it goes on, and a rest without hope gives up
          if (this.hopeless()) {
            if (this.t > end + RULES.rest.secs) this.give_up();
            return;
          }
          if (this.ahead >= RULES.rest.times && this.t < end + RULES.rest.more) return; // clearly the stronger: they fight on
          this.timed = this.ahead >= RULES.rest.times ? 'shut' : 'even';
          this.leave(1);
          return;
        }
        for (const s of [0, 1])
          if (!(s === 0 && this.home)) {
            let c = 0;
            for (const k in this.tally[s].came) c += this.tally[s].came[k];
            if (c > 12 && up[s] < c * 0.13 && up[s] < up[1 - s])
              for (const g of this.groups) if (g.side === s && g.alive && g.state !== 'rout' && !g.quit) this._rout(g, true);
          }
        if (this.hot) this._nobody_stands();
        if (this.hot && this._last_ones()) return;
        if (this.hot && this.home && this.sides[1].control === 'ai') this._no_way_in();
        return;
      }
      if (!(beaten === 0 && this.home))
        for (const g of this.groups) if (g.side === beaten && g.alive && g.state !== 'rout' && !g.quit) this._rout(g, true);
      if (!this._calm) this._calm = this.t;
      if (run[beaten] < 1 || this.t - this._calm > 10) this._end(1 - beaten);
    }
    // The plan of those who came is still running: they dig, or wait for its next hour. Nobody goes home for want of a fight then.
    plan_runs() {
      const S = this.minds?.[1]?.script;
      if (!S || this.t > FIGHT.storm.end) return false;
      return (
        S.stones?.is ||
        S.steps.some(({ q }) => q[0].startsWith('t:') && this.t < +q[0].slice(2) + RULES.rest.go) ||
        this.groups.some((g) => g.side === 1 && g.alive > 0 && g.state !== 'rout' && !g.quit && S.duty.get(g.id)?.do === 'mine')
      );
    }
    // Why those who came stand still, for whoever looks on: 'mine' they dig · 'guns' stones or shells work on the wall · 'gather' their hour has come, they wait for the last of them and go together · 'hour' the next hour of their plan has not come · '' they do not wait
    plan_waits() {
      const S = this.minds?.[1]?.script;
      if (!S || this.over !== '') return '';
      const duty = (d) => this.groups.some((g) => g.side === 1 && g.alive > 0 && g.state !== 'rout' && !g.quit && S.duty.get(g.id)?.do === d);
      const guns = this.groups.some((g) => g.side === 1 && g.alive > 0 && g.state !== 'rout' && !g.quit && S.duty.get(g.id)?.do === 'batter' && (g.kind === 'thrower' || ['gun', 'siege'].includes(row_of(g.kind)?.role))); // bowmen who shoot at the wall walk break nothing
      return duty('mine') ? 'mine' : S.stones?.is || guns ? 'guns' : !this.last_blow && (duty('storm') || duty('in')) ? 'gather' : S.steps.some((s) => !s.done && s.q[0].startsWith('t:')) ? 'hour' : '';
    }
    // and for how many seconds more, where that can be known: until the tunnel is through, or until the next hour of the plan. null = nobody knows
    plan_wait_left() {
      const S = this.minds?.[1]?.script;
      const s = S?.wait_left?.() ?? Infinity;
      return s > 0 && s < Infinity ? s : null;
    }
    // The fight stands still with one side as good as beaten: everybody goes for the last ones, and if that does not help they give up. True when it is over.
    _last_ones() {
      const R = RULES.rest,
        s = this.hopeless(0) ? 0 : this.hopeless(1) ? 1 : -1;
      if (s < 0 || (s === 1 && this.home)) return void (this.last_ = null); // before a wall those who came go home by themselves: _no_way_in
      let hp = 0;
      for (const i of this.live) if (this.team[i] === s && this.act[i] < DIE) hp += this.hp[i];
      const L = this.last_;
      if (!L || L.s !== s || hp < L.hp - 1) return void (this.last_ = { s, hp, t: this.t, at: 0, go: false });
      if (this.t < L.t + R.still) return;
      if (this.t > L.t + R.still + R.secs) {
        if (s === 0) return (this.give_up(), true);
        return void this.leave(1);
      }
      if (this.t < L.at) return;
      L.at = this.t + R.again;
      for (const g of this.groups)
        if (g.side !== s && g.alive > 0 && !g.engine && !g.quit && g.state !== 'rout' && g.state !== 'back' && !(L.go && g.by === 'you')) this._o_attack([g], { do: 'attack' });
      L.go = true;
    }
    // Are the men of a side as good as beaten? Hardly anybody stands, or few of them against twice their strength with nothing between the two.
    hopeless(x = 0) {
      const R = RULES.rest,
        now = [0, 0],
        had = [0, 0];
      let left = 0;
      for (const i of this.live) {
        const s = this.team[i];
        if (this.act[i] >= DIE || this.mode[i] === M.FLEE || this.u_idle[this.kind[i]] || this.groups[this.group[i]]?.engine) continue;
        now[s] += this.many[i] * (this.u_worth[this.kind[i]] || 1) * clamp(this.hp[i] / (this.u_hp[this.kind[i]] || 1), 0.2, 1);
        if (s === x) left += this.many[i];
      }
      for (const s of [0, 1]) for (const k in this.tally[s].came) if (k !== 'mason' && !k.startsWith('hero_')) had[s] += this.tally[s].came[k];
      const ahead = now[x] > 0 ? now[1 - x] / now[x] : 99; // how many times the strength of side x the others have
      if (!x) this.ahead = ahead;
      if (ahead < R.times || !now[1 - x]) return false;
      if (!x && ahead >= R.crush && left < had[x] * R.third) return true;
      return left < had[x] * R.few || (left < had[x] * R.half && (!this.home || this.bare || !!this.minds?.[1]?.script?.is_open?.()));
    }
    // Those who are left lay down their arms.
    give_up() {
      this.events.push({ e: 'yield', p: this.home ? this.door : this.groups.find((g) => g.side === 0 && g.alive)?.p || V(0, 0) });
      this.gave_up = true;
      this._end(1);
    }
    // The share of its men a garrison has left when it gives up: a quarter with full spirit, more than half when the siege has broken it.
    _gives_up() {
      const Y = FIGHT.storm;
      return clamp(Y.yield + Y.low * (this.low?.[0] || 0), 0.1, 0.7);
    }
    // A side of which every group is falling back, before a foe who stands: it is over for them.
    _nobody_stands() {
      const stand = [0, 0],
        back = [0, 0];
      for (const g of this.groups)
        if (g.alive > 0 && !g.engine && g.state !== 'rout' && !g.quit) (g.state === 'back' ? back : stand)[g.side] += g.alive;
      for (const s of [0, 1]) {
        if (stand[s] > 0 || !back[s] || stand[1 - s] < back[s] * 1.2) this.beaten_t[s] = 0;
        else if ((this.beaten_t[s] += 0.5) > 4) for (const g of this.groups) if (g.side === s && g.state === 'back') this._rout(g, true);
      }
    }
    // Nobody has been struck for a while and nobody is at work on a way in (their ladders are broken, the riders wait before a shut gate): they go home.
    _no_way_in() {
      const quiet = this.t - Math.max(this.last_blow, FIGHT.storm.quiet[0]),
        own = this.groups.filter((g) => g.side === 1 && g.alive > 0 && g.state !== 'rout' && !g.quit);
      if (quiet < FIGHT.storm.quiet[own.some((g) => !g.free || g.state === 'march') ? 1 : 0]) return;
      const duty = this.minds?.[1]?.script?.duty;
      if (this.hopeless()) return this.give_up();
      if (duty && own.some((g) => duty.get(g.id)?.do === 'mine')) return; // they wait for the tunnel: the end of the storm (FIGHT.storm.end) is limit enough
      for (const g of own) this._rout(g, true);
    }
    _end(s) {
      this.over = this.won = s;
      for (const i of this.live)
        if (this.act[i] < DIE) {
          const t = this.tally[this.team[i]],
            k = Battle.KINDS[this.kind[i]],
            w = this.mode[i] === M.FLEE && !this.groups[this.group[i]].quit ? t.fled : t.left;
          w[k] = (w[k] || 0) + this.many[i];
        }
      if (this.traits) for (const x of [0, 1]) if (!(this.home && x === 0 && s === 1)) TR.get_up(this.tally[x]);
      for (const e of this.engines)
        if (e.state !== 'dead') {
          const t = this.tally[this.groups[e.group].side].engines,
            k = e.long ? 'long_ladder' : e.kind;
          t[k] = (t[k] || 0) + (e.many || 1);
        }
      this.events.push({ e: 'end', side: s, p: this.home ? this.door : V(0, 0) });
    }
    // {over (0 or 1, the winner), t, place, sides: [{owner, came, dead, fled, left, engines (still whole), hero}], keep, broke, best, plans}
    report() {
      const P = this.w.pieces,
        best = [];
      if (this.home)
        for (const [id, kills] of this.kills_by) {
          const q = P.get(id);
          if (q) best.push({ id, name: q.kind === 'trap' ? Defs.TRAP[q.sub].name.toLowerCase() : this.boss.say(q), kills });
        }
      best.sort((a, b) => b.kills - a.kills || a.id - b.id);
      const sides = this.tally.map((t, s) => {
        const h = Object.entries(this.heroes[s])[0];
        let hero = null;
        if (h) hero = { id: h[0], state: h[1].state === 'well' && this.hp[h[1].i] < 0.35 * this.u_hp[this.kind[h[1].i]] ? 'wounded' : h[1].state };
        return {
          owner: this.owner[s],
          came: { ...t.came },
          dead: { ...t.dead },
          fled: { ...t.fled },
          left: { ...t.left },
          engines: { ...t.engines },
          hero,
        };
      });
      // the same in the words of the campaign: who can go on serving. Six in ten of those who ran come back, unless their castle is lost.
      const back = this.tally.map((t, x) => {
        const u = {};
        if (this.home && x === 0 && this.over === 1) return u;
        for (const k of Object.keys(t.came))
          if (!k.startsWith('hero_')) {
            const n = (t.left[k] || 0) + Math.round((t.fled[k] || 0) * 0.6);
            if (n) u[k] = n;
          }
        return u;
      });
      return {
        over: this.over,
        left: back,
        engines_left: this.tally.map((t) => ({ ...t.engines })),
        heroes: sides.map((q) => (!q.hero || q.hero.state === 'well' ? '' : q.hero.state === 'dead' ? 'dead' : 'hurt')),
        note: this.over === 1 && (this.yield_ || this.gave_up) && this.home ? 'They gave up.' : '',
        ...(this.timed && this.over === 0 && { timed: this.timed }),
        why: this._why(),
        taken: this._taken(),
        spent: { ...this.spent },
        burnt: this.camp ? Math.round(this.camp.burnt * 100) / 100 : 0,
        quick: false,
        t: this.t,
        place: this.place,
        sides,
        ...(this.duels && { duels: this.duels }),
        felled: (this.felled || [{}, {}]).map((F, s) =>
          Object.entries(F).map(([kind, n]) => ({ kind, n, name: (kind.startsWith('hero_') && this.heroes[s]?.[kind.slice(5)]?.name) || '' })),
        ),
        keep: this.home ? this.keep.share() : 1,
        broke: this.broke,
        best,
        plans: this.boss.plans.map((p) => ({ why: p.why, kind: p.kind, t: p.t, res: p.res, target: p.target })),
        ...(has_plan(this) ? { ...tale_of(this), ...powers_told(this) } : null),
      };
    }
    finish() {
      return this.report();
    }
    _why() {
      const d = this.deed.map((x) => ({ ...x })),
        came = this.tally.map((t) => sum_of(t.came)),
        b = (d[0].blades || 0) - (d[1].blades || 0);
      for (const x of d) if (x.arrows) x.arrows = Math.min(x.arrows, x.shot_dead || 0); // the last blow counts: men the arrows only scratched fell to the swords
      d[0].blades = b > 0 ? b : 0;
      d[1].blades = b < 0 ? -b : 0;
      for (const s of [0, 1]) if (came[s] > came[1 - s] * 1.25) d[s].number = came[s] - came[1 - s];
      const count = has_plan(this) ? last_deeds(this, d, STRAT_ODDS) : null;
      return why_of(
        d,
        this.you,
        this.over === 1 ? 1 : 0,
        came,
        this.tally.map((t) => sum_of(t.dead)),
        count,
      );
    }
    _taken() {
      if (this.over === '') return {};
      const l = 1 - this.over,
        t = this.tally[l],
        w = this.tally[this.over].left,
        gone = {},
        castle = this.home && l === 0;
      for (const k in t.came) {
        const f = t.fled[k] || 0,
          n = (castle ? f + (t.left[k] || 0) : f - Math.round(f * 0.6)) + (t.dead[k] || 0) * 0.25;
        if (n > 0) gone[k] = n;
      }
      return taken_of(gone, (w.rider || 0) + (w.knight || 0) > 3, castle);
    }
  };
};
