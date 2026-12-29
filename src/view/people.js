// Townspeople, guards and farm animals in the places near the view. The campaign only counts people; this shows some of them, each busy with something that fits the place.
// class People: new People(scene) · draw(campaign, dt, {fight: place id whose battle is drawn}) · clear() · works without a campaign too: draw({land, places, season, hour, weather}, dt)
import { G } from '../sim/world.js';
import { wonder_spots, wonder_reach } from './wonders.js';
import * as THREE from 'three';
import { U, lamps } from './gl.js';
import { part, rod, M } from './models.js';
import { Props, Puffs, eyeAt, ownerLook, tint } from './fx.js';
import { Soldiers, FOLK, STYLES } from './soldiers.js';
import { Herd } from './beasts.js';
import { Crowd, list, cartG, wheelG, loads } from './march.js';
import { dressOf } from './dress.js';
import { Wagons, era_for } from './late_things.js';
import { wear_now, wear_of, dress_of } from './folk_ages.js';
import { Guards, KINDS as GUARDS } from './guards.js';
import { FIELD, Carriers, foodSpots, foodBeasts } from './food.js';
const PI = Math.PI,
  clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  },
  frac = (x) => x - Math.floor(x),
  H = PI / 2,
  hash = (a, b = 0) => frac(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453),
  turn = (a, b) => {
    const d = b - a;
    return d - Math.round(d / (2 * PI)) * 2 * PI;
  },
  rnd = Math.random;
const CAP = 240,
  WALK = 1,
  RUN = 2,
  STRIKE = 3,
  FAR = 65535,
  D8 = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
const BIG = new Set([
  'p_table',
  'p_logs',
  'p_hay',
  'p_cart',
  'p_dummy',
  'p_butt',
  'p_rack',
  'p_trough',
  'p_tub',
  'p_crate',
  'y_hay',
  'y_stall',
  'y_home',
  'y_forge',
  'y_boat',
  'y_keel',
  'y_nets',
  'y_fish',
  'y_char',
  'y_hide',
  'y_rick',
  'y_ore',
  'y_tent',
]);
const HUB = new Set(['shop', 'well', 'fun', 'play', 'walk', 'store', 'talk']);
// what people do with the things between the houses
const JOBS = {
  lean: { pose: 11, sub: 'lean', day: 1, w: 1.5 },
  weed: { pose: 13, sub: 'garden', day: 1, green: 1, w: 2.6 },
  hoe: { pose: 1, item: 1, sub: 'garden', day: 1, green: 1, give: 4, w: 2.4 },
  tub: { pose: 13, give: 13, sub: 'wash', day: 1, w: 3 },
  hang: { pose: 19, give: 13, sub: 'wash', day: 1, w: 3 },
  chop: { pose: 2, item: 3, give: 7, sub: 'wood', day: 1, w: 3 },
  hay: { pose: 1, item: 1, give: 6, sub: 'hay', day: 1, w: 2.4 },
  load: { pose: 6, item: 4, give: 5, sub: 'load', day: 1, w: 2.6 },
  drink: { pose: 15, item: 12, seat: 1, sub: 'fun', late: 1, w: 3.2 },
};
const DRESS = [
  '#b5553a',
  '#c79a4c',
  '#7f9450',
  '#8a6440',
  '#5a7f9c',
  '#d3b987',
  '#b06a6a',
  '#5f9078',
  '#d8c8a4',
  '#8a5266',
  '#c97a3c',
  '#6c84a8',
  '#a83f38',
  '#e0d4b8',
  '#7a6a9a',
  '#9aa86a',
].map((c) => tint(c));
const brazier = () => {
  const a = [];
  for (let i = 0; i < 3; i++) {
    const q = (i / 3) * 2 * PI;
    a.push(rod([Math.sin(q) * 0.26, 0, Math.cos(q) * 0.26], [Math.sin(q) * 0.16, 0.42, Math.cos(q) * 0.16], 0.03, '#3a3230|9', 4));
  }
  a.push(
    part(new THREE.CylinderGeometry(0.25, 0.17, 0.17, 10, 1), '#443a36|9', [0, 0.46, 0]),
    part(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 10), '#c84a16|0', [0, 0.53, 0]),
  );
  return M(a);
};
const seasonOf = (c) => (typeof c.season === 'number' ? c.season : Math.max(0, ['spring', 'summer', 'autumn', 'winter'].indexOf(c.season)));

// ground nobody walks on: river, marsh, moat, sea, and the ferry's way over the water
export const WET = new Set([G.RIVER, G.MARSH, G.MOAT, G.SEA, G.FERRY]);

export class Town {
  constructor(P, c, pl) {
    this.P = P;
    this.pl = pl;
    this.id = pl.id;
    this.folk = [];
    this.beasts = [];
    this.guards = [];
    this.fresh = true;
    this.at = 0;
    this.rev = -1;
    this.renew(c);
  }
  // a new plan is made a little in each picture, beside the old one, and then takes its place
  renew(c) {
    const T = Object.create(Town.prototype);
    T.P = this.P;
    T.pl = this.pl;
    T.beasts = this.beasts;
    this.plan = { T, run: T.build(c) };
    this.rev = c.land.rev;
    this.dn = dressOf(c.land)?.n || 0;
    this.sea = seasonOf(c);
    this.at = 0;
  }
  work() {
    const p = this.plan;
    if (!p) return !!this.spots;
    const t0 = performance.now();
    while (performance.now() - t0 < 1.2)
      if (p.run.next().done) {
        this.plan = null;
        for (const k of [
          'x0',
          'y0',
          'W',
          'H',
          'hf',
          'mask',
          'bars',
          'fields',
          'spots',
          'doors',
          'warm',
          'posts',
          'beasts',
          'rich',
          'stops',
          'tables',
        ])
          this[k] = p.T[k];
        this.gkey = '';
        const N = new Map(),
          ky = (s) => Math.round(s.x * 2) + ',' + Math.round(s.y * 2) + s.sub;
        for (const s of this.spots) N.set(ky(s), s);
        const same = (o) => {
          const s = o && N.get(ky(o));
          return s && s.n < s.cap ? s : null;
        };
        for (const f of this.folk) {
          const a = f.s,
            b = f.go;
          f.s = f.go = f.held = null;
          let n = same(a);
          if (n) {
            n.n++;
            f.s = n;
            continue;
          }
          if (f.home) {
            f.go = this.doors[0];
            continue;
          }
          n = same(b);
          if (n) {
            n.n++;
            f.go = f.held = n;
          } else f.till = 0;
        }
        break;
      }
    return !!this.spots;
  }
  // the ground plan: where one can walk, what there is to do
  *build(c) {
    const w = c.land,
      pl = this.pl,
      HF = w.HALF,
      NN = w.N,
      R = Math.min(Math.max((pl.r || 12) + 7, wonder_reach(w, pl)), 56),
      cx = pl.p.x,
      cy = pl.p.y;
    this.sea = seasonOf(c);
    this.x0 = Math.max(0, Math.floor(cx - R + HF));
    this.y0 = Math.max(0, Math.floor(cy - R + HF));
    this.W = Math.min(NN, Math.ceil(cx + R + HF)) - this.x0;
    this.H = Math.min(NN, Math.ceil(cy + R + HF)) - this.y0;
    this.hf = HF;
    const W = this.W,
      Hh = this.H,
      m = (this.mask = new Uint8Array(W * Hh));
    for (let j = 0; j < Hh; j++) {
      for (let i = 0; i < W; i++) {
        const g = w.ground[(j + this.y0) * NN + i + this.x0];
        m[j * W + i] = WET.has(g) ? 0 : 1;
      }
      if (j % 16 === 15) yield;
    }
    const Q = [...w.pieces.values()].filter((q) => Math.abs(q.p.x - cx) < R + 3 && Math.abs(q.p.y - cy) < R + 3),
      tile = (q, v) => {
        for (const t of q.tiles()) {
          const i = (t % NN) - this.x0,
            j = ((t / NN) | 0) - this.y0;
          if (i >= 0 && j >= 0 && i < W && j < Hh) m[j * W + i] = v && q.dead && WET.has(w.ground[t]) ? 0 : v;
        }
      };
    for (const q of Q) if (!q.dead && q.kind !== 'gate' && q.kind !== 'trap' && !FIELD.has(q.sub)) tile(q, 0);
    yield;
    for (const q of Q) if (q.kind === 'gate' || q.dead) tile(q, 1);
    this.bars = new Int32Array(W * Hh);
    for (const k of ['wall', 'tower', 'gate'])
      for (const q of Q)
        if (q.kind === k && !q.dead)
          for (const t of q.tiles()) {
            const i = (t % NN) - this.x0,
              j = ((t / NN) | 0) - this.y0;
            if (i >= 0 && j >= 0 && i < W && j < Hh) this.bars[j * W + i] = k === 'gate' ? q.id : -1;
          }
    for (const t of w.trees) {
      if (t.s < 0.3) continue;
      const i = Math.floor(t.x + HF) - this.x0,
        j = Math.floor(t.y + HF) - this.y0;
      if (i >= 0 && j >= 0 && i < W && j < Hh) m[j * W + i] = 0;
    }
    const Dr = dressOf(w);
    if (Dr)
      for (const q of Dr.list) {
        const i = Math.floor(q.x + HF) - this.x0,
          j = Math.floor(q.y + HF) - this.y0;
        if (i >= 0 && j >= 0 && i < W && j < Hh && m[j * W + i]) {
          if (BIG.has(q.k)) m[j * W + i] = 0;
          else if (q.k === 'p_fence' || q.k === 'p_hedge' || q.k === 'p_cabb') m[j * W + i] = 2;
        }
      }
    yield;
    this.stops = [];
    let lv = 0,
      ln = 0;
    for (const q of Q)
      if (q.sub === 'house' && !q.dead) {
        ln++;
        lv += q.level || 1;
      }
    this.rich = ln ? clamp((lv / ln - 1) / 2, 0, 1) : 0.3;
    this.fields = new Map();
    this.spots = [];
    this.doors = [];
    this.warm = [];
    this.posts = [];
    const S = this.spots,
      L = (q, u, v) => {
        const a = q.angle || 0,
          s = Math.sin(a),
          k = Math.cos(a);
        return { x: q.p.x + k * u + s * v, y: q.p.y - s * u + k * v };
      };
    // add something to do at a point: how = {pose, item, give, face, cap, fixed, sub, night, w}
    const add = (p, how) => {
      let e = how.fixed ? p : this.open(p);
      if (!e) return;
      const s = { cap: 1, pose: 0, item: 0, give: 0, w: 1, face: 0, ...how, x: e.x, y: e.y, n: 0 };
      s.cell = this.cell(s.x, s.y);
      if (how.seat) {
        s.x = p.x;
        s.y = p.y;
      }
      if (!s.fixed && s.cell < 0) return;
      S.push(s);
      return s;
    };
    const pair = (p, a, o = {}) => {
      for (const k of [-1, 1]) add({ x: p.x + Math.cos(a) * 0.38 * k, y: p.y - Math.sin(a) * 0.38 * k }, { pose: 4, face: a - (k * PI) / 2, ...o });
    };
    const trees = w.trees || [],
      mine = Q.filter((q) => !q.dead && (q.place === undefined || q.place === '' || q.place === pl.id));
    let nh = 0;
    const hearth = (p) => {
      const e = this.open(p);
      if (e) this.warm.push(e);
    };
    let step = 0;
    for (const q of mine) {
      if (++step % 6 === 0) yield;
      const f = q.angle || 0,
        d = q.d / 2,
        wd = q.w / 2;
      if (q.kind === 'house' && (foodSpots(q, add, L, pair, this.sea) || wonder_spots(q, add, L, pair))) continue;
      if (q.kind === 'house')
        switch (q.sub) {
          case 'farm': {
            const sea = this.sea;
            if (sea < 3)
              for (let i = 0; i < 4; i++)
                add(
                  L(q, (hash(q.id, i) - 0.5) * (i || !(q.level > 1) ? q.w * 0.8 : 1.6), ((i + 0.5) / 4 - 0.5) * q.d * 0.8),
                  sea === 2
                    ? { pose: 1, item: 0, give: 6, face: hash(i, q.id) * 6.28, sub: 'farm', w: 4 }
                    : { pose: 1, item: 1, give: sea ? 4 : 1, face: hash(i, q.id) * 6.28, sub: 'farm', w: 3 },
                );
            break;
          }
          case 'woodcutter': {
            const T = trees
              .filter((t) => (t.x - q.p.x) ** 2 + (t.y - q.p.y) ** 2 < 196)
              .sort((a, b) => (a.x - q.p.x) ** 2 + (a.y - q.p.y) ** 2 - (b.x - q.p.x) ** 2 - (b.y - q.p.y) ** 2)
              .slice(1, 7);
            for (let i = 0; i < T.length; i += 2) {
              const t = T[i],
                a = Math.atan2(q.p.x - t.x, q.p.y - t.y);
              add({ x: t.x + Math.sin(a) * 0.62, y: t.y + Math.cos(a) * 0.62 }, { pose: 2, item: 3, give: 7, face: a + PI, sub: 'wood', w: 4 });
            }
            add(L(q, 0.9, d + 0.7), { pose: 2, item: 3, give: 7, face: f + 1.2, sub: 'wood', w: 2 });
            break;
          }
          case 'quarry':
          case 'mine':
            for (const [u, v] of [
              [-1.2, d + 0.6],
              [0.6, d + 0.7],
              [wd + 0.6, 0.3],
              [-wd - 0.6, -0.2],
            ])
              add(L(q, u, v), {
                pose: 2,
                item: 2,
                give: q.sub === 'mine' ? 5 : 0,
                face: f + PI + (u > wd ? 1.57 : u < -wd ? -1.57 : 0),
                sub: 'dig',
                w: 3,
              });
            break;
          case 'smithy':
            add(L(q, -0.3, d + 0.55), { pose: 2, item: 2, face: f + PI, sub: 'smith', w: 5 });
            add(L(q, 0.9, d + 0.8), { pose: 4, face: f + PI, sub: 'smith', w: 1 });
            break;
          case 'mill':
            add(L(q, 0.2, d + 0.7), { pose: 4, give: 5, face: f, sub: 'store', w: 3 });
            break;
          case 'market':
            for (const [x, z, r] of [
              [-1.45, -0.9, 0.2],
              [1.35, -1.0, -0.15],
              [-1.3, 1.0, -0.1],
              [1.4, 0.95, 0.12],
            ])
              add(L(q, x + Math.sin(r) * -0.15, z - 0.22), { pose: 3, face: f + r, fixed: 1, sub: 'sell', w: 0 });
            [
              [-1.5, d + 0.45],
              [-0.6, d + 0.7],
              [0.7, d + 0.5],
              [1.6, d + 0.7],
              [-wd - 0.5, 0.4],
              [wd + 0.5, -0.4],
              [-wd - 0.6, -0.9],
              [0.3, -d - 0.5],
              [-1.1, -d - 0.6],
              [1.3, -d - 0.6],
              [wd + 0.6, 0.9],
              [-wd - 0.7, 1.3],
              [0.05, d + 1.1],
              [-1.9, d + 1.2],
              [2.1, d + 1.3],
              [-2.6, d + 0.5],
              [-0.9, d + 1.9],
              [1.2, d + 1.9],
              [wd + 1.3, 0.2],
              [wd + 1.2, 1.7],
              [-wd - 1.4, -0.3],
              [-0.6, -d - 1.4],
              [0.8, -d - 1.5],
            ].forEach(([u, v], i) =>
              add(L(q, u, v), {
                pose: i % 3 === 2 ? 4 : 14,
                item: i % 4 === 1 ? 4 : 0,
                give: i % 3 ? 4 : i % 2 ? 5 : 11,
                face: Math.atan2(-u, -v) + f,
                sub: 'shop',
                day: 1,
                w: 4,
              }),
            );
            add(L(q, -wd - 2.4, -1.4), { ring: 1.3, cap: 4, sub: 'play', w: 3 });
            for (const [u, v] of [
              [0, d + 2.4],
              [-wd - 2, d + 1.4],
              [wd + 2.2, -1],
              [2.4, d + 2.6],
              [-2.2, d + 2.9],
              [0.4, -d - 2.4],
            ])
              pair(L(q, u, v), f + u, { sub: 'talk', day: 1, w: 2.2 });
            for (const u of [-1, 1]) add(L(q, u * 0.5, d + 3.1), { pose: 4, item: 11, face: f + PI, sub: 'talk', day: 1, w: 1.4 });
            this.stops.push(L(q, wd + 1.2, d + 1.6));
            hearth(L(q, wd + 1.6, d + 1.4));
            break;
          case 'tavern':
            pair(L(q, -1.1, d + 0.9), f, { sub: 'fun', late: 1, item: 12, w: 3 });
            pair(L(q, 0.9, d + 1.1), f + 0.6, { sub: 'fun', late: 1, item: 12, w: 3 });
            pair(L(q, 2.3, d + 0.7), f + 1, { sub: 'fun', late: 1, w: 2 });
            for (const u of [-1.45, -0.75]) add(L(q, u, 1.62), { pose: 15, item: 12, seat: 1, face: f + PI, sub: 'fun', late: 1, w: 3 });
            add(L(q, -2.2, d + 0.5), { pose: 11, face: f, sub: 'fun', late: 1, w: 1.5 });
            add(L(q, 0.3, d + 0.5), { pose: 6, item: 4, give: 4, face: f, sub: 'fun', late: 1, w: 2 });
            add(L(q, 0, d + 1.7), { pose: 9, face: f + PI, sub: 'fun', late: 1, w: 1 });
            break;
          case 'chapel':
            pair(L(q, 0.7, d + 1.0), f, { sub: 'pray', w: 1.4 });
            break;
          case 'granary':
          case 'storehouse':
            this.stops.push(L(q, 0, d + 1.5));
            add(L(q, 1.5, d + 1.1), { pose: 14, face: f + 2, sub: 'store', day: 1, w: 1 });
            for (const u of [-0.8, 0.8])
              add(L(q, u, d + 0.6), { pose: 0, give: q.sub === 'granary' ? 5 : 7, face: f + PI, sub: 'store', store: 1, w: 1.6 });
            break;
          case 'well':
            for (let i = 0; i < 4; i++) {
              const a = i * 1.57 + 0.5;
              add(
                { x: q.p.x + Math.sin(a) * 1.05, y: q.p.y + Math.cos(a) * 1.05 },
                i < 2
                  ? { pose: 12, give: i ? 10 : 8, face: a + PI, sub: 'well', w: 3 }
                  : { pose: 4, item: i > 2 ? 11 : 8, give: i > 2 ? 11 : 10, face: a + PI, sub: 'well', w: 2 },
              );
            }
            pair({ x: q.p.x + 1.7, y: q.p.y + 1.4 }, 0.6, { sub: 'well', item: 8, give: 8, w: 1.6 });
            add({ x: q.p.x - 1.8, y: q.p.y + 0.9 }, { ring: 1.2, cap: 3, sub: 'play', w: 3 });
            break;
          case 'barracks':
          case 'yard':
            for (let i = 0; i < 4; i++)
              this.posts.push({ ...L(q, ((i % 2) - 0.5) * 1.7, d + 1.0 + ((i / 2) | 0) * 1.2), face: f + (i < 2 ? 0 : PI), drill: 1, ground: 1 });
            break;
          case 'stable':
            add(L(q, 1.2, d + 0.7), { pose: 4, give: 8, face: f + PI, sub: 'stable', w: 2 });
            break;
          default:
            if (q.sub !== 'watchtower' && q.sub !== 'bell') {
              nh++;
              const h = add(L(q, q.id % 2 ? -0.4 : 0.38, d + 0.42), { pose: 0, face: f, sub: 'door', w: 0.35 });
              if (h) this.doors.push(h);
              if (q.id % 3 === 0) add(L(q, q.id % 2 ? 0.35 : -0.45, d + 0.75), { pose: 10, item: 9, face: f + 0.6, sub: 'sweep', day: 1, w: 1.5 });
              if (q.id % 2) pair(L(q, -0.6, d + 1.3), f + 0.4, { sub: 'talk', w: 0.9 });
              else add(L(q, wd + 0.6, 0.2), { pose: 2, item: 3, face: f + 1.57, sub: 'yard', w: 0.8, give: 7 });
              if (q.id % 5 === 1) add(L(q, 0.8, d + 2.2), { ring: 1.3, cap: 4, sub: 'play', w: 3 });
            } else this.posts.push({ x: q.p.x, y: q.p.y, h: q.h - 0.9, face: f, bow: 1 });
        }
      else if (q.kind === 'keep') {
        const F = L(q, 1.4, d + 0.7);
        for (const u of [-1.3, 1.3]) this.posts.push({ ...L(q, u, d + 0.6), face: f, ground: 1 });
        pair(L(q, 2.6, d + 2.2), f, { sub: 'talk', w: 1.6 });
        hearth(L(q, -3.0, d + 2.6));
        pair(L(q, -1.9, d + 3.4), f + 1, { sub: 'talk', w: 1.6 });
        add(L(q, 0.5, d + 3.6), { ring: 1.5, cap: 4, sub: 'play', w: 2.5 });
        this.stops.push(L(q, 2.2, d + 3.4));
        const h = add(L(q, 0, d + 0.8), { pose: 0, face: f, sub: 'door', w: 0.3 });
        if (h) this.doors.push(h);
      } else if (q.kind === 'gate') {
        pair(L(q, 1.4, d + 1.6), f, { sub: 'talk', day: 1, w: 1.6 });
        add(L(q, -1.3, d + 1.9), { pose: 0, item: 5, give: 5, face: f + PI, sub: 'walk', day: 1, w: 1.5 });
        this.stops.push(L(q, 0, d + 5), L(q, 0, -d - 4));
        for (const u of [-1, 1]) this.posts.push({ ...L(q, u * 0.95, -d - 0.45), face: f + PI * 0.0, ground: 1 });
      } else if (q.kind === 'tower' && q.roof === 'open')
        this.posts.push({ x: q.p.x, y: q.p.y, h: q.h, face: Math.atan2(q.p.x - cx, q.p.y - cy), bow: 1 });
      else if (q.kind === 'wall' && q.w > 2.4 && q.id % 3 === 0)
        this.posts.push({ x: q.p.x, y: q.p.y, h: q.h, face: Math.atan2(q.p.x - cx, q.p.y - cy), bow: q.id % 2, walk: q.w / 2 - 0.8, a: f + H });
    }
    yield;
    this.tables = [];
    if (Dr) {
      for (const q of Dr.list)
        if (q.k === 'p_table' && Math.abs(q.x - cx) < R && Math.abs(q.y - cy) < R && this.tables.length < 8) this.tables.push(q);
      const sea = this.sea;
      for (const u of Dr.use) {
        if (Math.abs(u.x - cx) > R || Math.abs(u.y - cy) > R) continue;
        const p = { x: u.x, y: u.y },
          o = JOBS[u.t];
        if (o && !(o.green && sea > 2.9)) add(p, { ...o, face: u.a });
        else if (u.t === 'talk') pair(p, u.a, { sub: 'talk', w: 1.8 });
        else if (u.t === 'walk')
          add(p, { pose: u.a % 5 < 0.4 ? 18 : 0, face: u.a, give: [0, 4, 10, 5, 0, 11, 7, 4][((u.a * 7) | 0) % 8], sub: 'walk', quick: 1, w: 1.9 });
      }
    }
    // the ways themselves: people come and go and stop for a word
    {
      let k = 0;
      for (let j = 1; j < Hh - 1; j += 2)
        for (let i = 1 + ((j >> 1) % 2); i < W - 1; i += 2) {
          const g = w.ground[(j + this.y0) * NN + i + this.x0];
          if ((g !== 1 && g !== 7 && g !== 8) || !m[j * W + i]) continue;
          const h = hash(i + this.x0, j + this.y0);
          if (h > 0.16) continue;
          const p = { x: i + this.x0 - HF + 0.5, y: j + this.y0 - HF + 0.5 };
          if (k++ % 3 === 2) pair(p, h * 40, { sub: 'talk', quick: 1, w: 1.0 });
          else add(p, { pose: h < 0.03 ? 18 : 0, face: h * 40, give: [0, 4, 0, 5, 10, 0, 11, 7][((h * 50) | 0) % 8], sub: 'walk', quick: 1, w: 1.5 });
        }
    }
    // a place without houses of its own still has people about
    if (S.length < 4) {
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4,
          r = 2 + i * 0.8;
        pair({ x: cx + Math.sin(a) * r, y: cy + Math.cos(a) * r }, a, { sub: 'talk' });
      }
      const e = this.open({ x: cx, y: cy });
      if (e) this.doors.push(add(e, { sub: 'door', w: 0.3 }));
    }
    if (!this.doors.length && S.length) this.doors.push(S[0]);
    if (!this.warm.length && S.length) {
      const s = S.find((s) => s.sub === 'talk') || S[0];
      hearth({ x: s.x + 1.4, y: s.y + 1.2 });
    }
    if (this.sea === 3)
      for (const h of this.warm)
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047;
          add({ x: h.x + Math.sin(a) * 0.95, y: h.y + Math.cos(a) * 0.95 }, { pose: 5, face: a + PI, sub: 'warm', late: 1, w: 3, near: h });
        }
    yield;
    this.animals(mine, L);
  }
  cell(x, y) {
    const i = Math.floor(x + this.hf) - this.x0,
      j = Math.floor(y + this.hf) - this.y0;
    return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i;
  }
  // a wall, or a gate whose leaves are shut
  bar(x, y) {
    const c = this.cell(x, y),
      v = c < 0 || !this.bars ? 0 : this.bars[c];
    return v < 0 || (v > 0 && !!this.closed?.has(v));
  }
  see(x, y, X, Y) {
    const m = Math.ceil(Math.hypot(X - x, Y - y) * 2);
    for (let k = 1; k < m; k++) if (this.bar(x + ((X - x) * k) / m, y + ((Y - y) * k) / m)) return false;
    return true;
  }
  // one step of somebody from x,y to where p is now: never into a wall. Seconds he has been held up
  keep(p, x, y, dt) {
    if (!this.bar(p.x, p.y) || this.bar(x, y)) return (p.no = p.no ? Math.max(0, p.no - dt) : 0);
    if (Math.abs(p.vx) > 0.05 && !this.bar(p.x, y)) {
      p.y = y;
      p.vy = 0;
    } else if (Math.abs(p.vy) > 0.05 && !this.bar(x, p.y)) {
      p.x = x;
      p.vx = 0;
    } else {
      p.x = x;
      p.y = y;
      p.vx = p.vy = 0;
    }
    return (p.no = (p.no || 0) + dt);
  }
  free(x, y) {
    const c = this.cell(x, y);
    return c >= 0 && this.mask[c] > 0;
  }
  open(p) {
    if (this.free(p.x, p.y)) return { x: p.x, y: p.y };
    for (let r = 0.5; r < 3; r += 0.5)
      for (let k = 0; k < 8; k++) {
        const x = p.x + Math.sin(k * 0.785) * r,
          y = p.y + Math.cos(k * 0.785) * r;
        if (this.free(x, y)) return { x, y };
      }
    return null;
  }
  // how far it is from everywhere to one cell; made once for each goal, at most one a picture
  way(cell) {
    let f = this.fields.get(cell);
    if (f) return f;
    if (this.P.work <= 0) return null;
    this.P.work--;
    const W = this.W,
      n = W * this.H,
      m = this.mask;
    f = new Uint16Array(n).fill(FAR);
    const q = this.P.queue.length < n ? (this.P.queue = new Int32Array(n)) : this.P.queue;
    let a = 0,
      b = 0;
    q[b++] = cell;
    f[cell] = 0;
    while (a < b) {
      const c = q[a++],
        d = f[c] + (m[c] === 2 ? 6 : 1),
        x = c % W;
      if (x > 0 && m[c - 1] && f[c - 1] === FAR) {
        f[c - 1] = d;
        q[b++] = c - 1;
      }
      if (x < W - 1 && m[c + 1] && f[c + 1] === FAR) {
        f[c + 1] = d;
        q[b++] = c + 1;
      }
      if (c >= W && m[c - W] && f[c - W] === FAR) {
        f[c - W] = d;
        q[b++] = c - W;
      }
      if (c + W < n && m[c + W] && f[c + W] === FAR) {
        f[c + W] = d;
        q[b++] = c + W;
      }
    }
    this.fields.set(cell, f);
    if (this.fields.size > 240) this.fields.delete(this.fields.keys().next().value);
    return f;
  }
  animals(mine, L) {
    const old = this.beasts;
    this.beasts = [];
    const put = (kind, p, r, size, seed, o = {}) => {
      if (this.beasts.length >= 80) return;
      const e = this.open(p);
      if (!e) return;
      const was = old.find((b) => b.kind === kind && b.seed === seed);
      if (was) {
        this.beasts.push(was);
        return;
      }
      this.beasts.push({
        kind,
        x: e.x,
        y: e.y,
        ax: e.x,
        ay: e.y,
        r,
        size,
        seed,
        yaw: seed * 6.28,
        tx: e.x,
        ty: e.y,
        till: seed * 6,
        ph: 0,
        v: 0,
        head: 0,
        ...o,
      });
    };
    foodBeasts(mine, put, L);
    const Dr = dressOf(this.P.c.land);
    if (Dr)
      for (const u of Dr.use)
        if (u.t === 'pen' && Math.abs(u.x - this.pl.p.x) < 40 && Math.abs(u.y - this.pl.p.y) < 40) {
          const k = u.a < 0.4 ? 'pig' : u.a < 0.75 ? 'sheep' : 'cow';
          for (let i = 0; i < (k === 'cow' ? 2 : 4); i++)
            put(k, { x: u.x + (hash(u.a, i) - 0.5) * 2, y: u.y + (hash(i, u.a) - 0.5) * 2 }, 1.25, 0.95 + 0.15 * hash(i, u.x), hash(u.x + i, u.y));
        }
    let nd = 0;
    for (const s of this.spots) if (s.ring && nd++ % 2 === 0) put('dog', s, 1.6, 1.1, hash(s.x, s.y), { quick: 1, chase: s });
    for (const q of mine) {
      if (q.kind !== 'house') continue;
      const h = (k) => hash(q.id, k),
        d = q.d / 2,
        w = q.w / 2;
      if (q.sub === 'farm') {
        if (h(1) < 0.55)
          for (let i = 0; i < 5; i++) put('sheep', L(q, (h(i + 2) - 0.5) * 5, d + 1.6 + h(i + 9) * 2), 3.4, 0.95 + 0.15 * h(i), h(i + 20));
        else for (let i = 0; i < 2; i++) put(i ? 'cow' : 'ox', L(q, w + 1.4, (i - 0.5) * 2.4), 2.4, 1.0, h(i + 30));
        if (h(3) < 0.4) put('pig', L(q, -w - 1.2, 1), 2, 1.1, h(40));
      } else if (q.sub === 'house') {
        if (h(4) < 0.45) for (let i = 0; i < 3; i++) put('hen', L(q, -w * 0.5 + i * 0.5, d + 1.1), 1.6, 1.05, h(i + 50));
        if (h(5) < 0.16) put('dog', L(q, 0.8, d + 1.2), 5, 1.15, h(60), { quick: 1 });
        if (h(6) < 0.13) put('pig', L(q, -w - 0.7, -0.2), 1.2, 1.05, h(61));
      } else if (q.sub === 'stable') for (let i = 0; i < 3; i++) put('horse', L(q, (i - 1) * 1.5, d + 1.0), 1.0, 1.06, h(i + 70));
      else if (q.sub === 'market') put('ox', L(q, -w - 1.8, d + 0.6), 0.6, 1, h(80));
    }
  }
}

export class People {
  constructor(scene) {
    this.herd = new Herd(scene, { cap: 60, few: 90 });
    this.men = new Soldiers(scene, { second: 1, herd: this.herd, cap: 130, flags: 1, kinds: [...FOLK, ...GUARDS, ...STYLES.map((s) => 'kit_' + s)] });
    this.crowd = new Crowd(CAP + 130);
    this.crowd.men = this.men;
    this.crowd.tone = new Float32Array((CAP + 130) * 3);
    this.puffs = new Puffs(scene, 200);
    this.puffs.me.renderOrder = 11.05;
    this.men.fx = { puffs: this.puffs };
    this.bz = new Props(scene, brazier(), 12);
    this.watch = new Guards(this, scene);
    this.towns = new Map();
    this.queue = new Int32Array(64);
    this.work = 0;
    this.t = 0;
    this.c = null;
    this.scan = 0;
    this.near = [];
    this.carry = new Carriers(scene);
    this.cart = new Props(scene, cartG(), 8);
    this.wheel = new Props(scene, wheelG(), 16);
    this.load = ['food', 'wood', 'stone'].map((k) => new Props(scene, loads[k](), 6));
    this.wagons = new Wagons(scene, 24);
    this.wains = [];
  }
  start(c) {
    this.clear();
    this.c = c;
    this.crowd.w = c.land;
    this.crowd.looks = [];
    this.crowd.names.clear();
    this.men.start(this.crowd);
    this.scan = 0;
  }
  clear() {
    for (const T of this.towns.values()) this.shut(T);
    this.towns.clear();
    this.near = [];
    this.carry.clear(this.crowd);
    this.wains = [];
    this.crowd.clear();
    this.men.clear();
    this.watch.clear();
    this.herd.end();
    this.bz.end();
    this.carts();
    this.puffs.end();
    this.c = null;
  }
  carts() {
    this.cart.end();
    this.wagons.end();
    this.wheel.end();
    for (const l of this.load) l.end();
  }
  shut(T) {
    for (const v of this.wains)
      if (v.T === T) {
        this.crowd.drop(v.i);
        v.i = -1;
      }
    this.wains = this.wains.filter((v) => v.i >= 0);
    for (const p of T.folk) this.crowd.drop(p.i);
    for (const g of T.guards) this.crowd.drop(g.i);
    T.folk = [];
    T.guards = [];
  }
  // the plain clothes of the owner's people: no lord's kit on a farmer
  plain(owner, w) {
    const l = ownerLook(owner, w),
      K = this.crowd,
      wear = wear_of(owner),
      k = 'p' + l.c1 + l.c2 + wear;
    let i = K.names.get(k);
    if (i === undefined) {
      i = K.looks.length;
      K.looks.push({ ...l, style: '', wear });
      K.names.set(k, i);
    }
    return i;
  }
  draw(c, dt, o = {}) {
    wear_now(c);
    if (c !== this.c || this.crowd.w !== c.land) {
      this.start(c);
      this.even = 0;
    }
    // from usual height the little people are moved in every second picture: nobody can tell, and it costs half
    {
      const q = eyeAt(),
        g = U.uFocus.value;
      if (
        (this.even = !this.even) === false &&
        Math.hypot(q.x - g.x, q.y - g.y, q.z - g.z) > 26 &&
        Math.abs(g.x - this.fx) + Math.abs(g.z - this.fz) < 3
      ) {
        this.owe = (this.owe || 0) + dt;
        if (this.shone) lamps.moving.push(...this.shone);
        this.men.glide(1);
        return;
      }
      dt += this.owe || 0;
      this.owe = 0;
      this.half = dt > 0 && this.even && Math.hypot(q.x - g.x, q.y - g.y, q.z - g.z) > 26;
    }
    const L0 = lamps.moving.length;
    this.t += dt;
    const real = dt;
    dt = Math.min(dt, 0.35);
    const e = eyeAt(),
      f = U.uFocus.value,
      w = c.land,
      K = this.crowd;
    const jump = Math.abs(f.x - (this.fx ?? f.x)) + Math.abs(f.z - (this.fz ?? f.z)) > 18;
    this.fx = f.x;
    this.fz = f.z;
    if (jump) for (const T of this.towns.values()) T.fresh = true;
    this.work = this.towns.size && [...this.towns.values()].some((T) => T.fresh) ? 16 : 3;
    const dist = Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z);
    // which places are near enough to look into
    if (--this.scan <= 0) {
      this.scan = 12;
      const L = [];
      if (dist < 112)
        for (const p of list(c.places)) {
          if (p.kind === 'site' || !p.p) continue;
          const d = Math.min(Math.hypot(p.p.x - f.x, p.p.y - f.z) - (p.r || 12), this.watch.away(c, p, f));
          if (d < 26 + dist * 0.3) L.push([d, p]);
        }
      L.sort((a, b) => a[0] - b[0]);
      this.near = L.slice(0, 3).map((q) => q[1].id);
      for (const [id, T] of this.towns)
        if (!this.near.includes(id)) {
          this.shut(T);
          this.towns.delete(id);
        }
      for (const [, p] of L.slice(0, 3))
        if (!this.towns.has(p.id)) {
          this.towns.set(p.id, new Town(this, c, p));
          break;
        }
    }
    const hr = typeof c.hour === 'number' ? c.hour : 12,
      night = hr < 5.6 || hr > 20.8 ? 1 : 0,
      dusk = hr > 18 && hr < 22.5,
      sea = seasonOf(c),
      wet = c.weather === 'rain' || c.weather === 'snow';
    const out = this.out(hr) * (wet ? 0.5 : 1) * (sea === 3 ? 0.78 : 1);
    K.grow = 1 + 0.42 * ss(24, 66, dist);
    let left = CAP;
    for (const id of this.near) {
      const T = this.towns.get(id);
      if (!T) continue;
      T.pl = c.places.get(T.id) || T.pl;
      T.closed = o.closed;
      T.at += real;
      if (!T.plan && (T.rev !== w.rev || T.sea !== sea || T.dn !== (dressOf(w)?.n || 0)) && T.at > 0.8) T.renew(c);
      if (!T.work()) continue;
      const siege = !!(T.pl.siege || o.fight === T.id || list(c.fights).some((x) => x.place === T.id));
      if ((T.look = (T.look || 0) - real) <= 0) {
        T.look = 2;
        T.fear = !siege && !!c.danger_near?.(T.pl);
        T.hungry = !!(T.pl.hungry || T.pl.ate < 0.5);
        T.sad = (T.pl.mood ?? 60) < 35;
      }
      const all = T.pl.people || (T.pl.kind === 'castle' ? 70 : T.pl.kind === 'ruin' ? 4 : 30),
        want = Math.round(
          Math.min(left, 4 + all * 0.92, T.spots.length * 1.1) * (siege ? 0 : out) * (T.fear ? 0.3 : T.hungry ? 0.75 : 1) * (dist > 85 ? 0.75 : 1),
        );
      left -= want;
      this.folk(T, c, dt, want, siege, night, dusk, f, dist);
      this.guard(T, c, o.fight === T.id);
      this.beast(T, dt, e, siege, night);
      if (sea === 3 || night) this.fires(T, e);
      if (U.uNight.value > 0.12 && !siege) this.candles(T);
      this.patrol(T, dt);
    }
    this.haul(c, dt, night, wet && sea === 3, dist, f);
    this.carts();
    this.carry.draw(this, c, dt, {
      night,
      far: dist,
      yaw: o.yaw || 0,
      siege: (T) => !!(T.pl.siege || o.fight === T.id),
      mine: (p) => p.owner === 'you',
    });
    this.watch.draw(dt);
    this.men.draw(K, 1, dt);
    this.men.glide(this.half ? 0.5 : 1); // half the way now, the other half in the picture that is left out
    this.herd.end();
    this.bz.end();
    this.puffs.end();
    this.shone = lamps.moving.slice(L0);
  }
  // the share of the people who are out of doors at an hour
  out(h) {
    const P = [
      [0, 0.05],
      [4.8, 0.06],
      [6, 0.45],
      [7.5, 0.9],
      [12, 1],
      [17, 0.95],
      [19.5, 0.88],
      [21, 0.55],
      [22.3, 0.24],
      [24, 0.05],
    ];
    for (let i = 1; i < P.length; i++)
      if (h <= P[i][0]) {
        const [a, x] = P[i - 1],
          [b, y] = P[i];
        return x + ((y - x) * (h - a)) / (b - a);
      }
    return 0.05;
  }
  // a guard on a wall walks up and down
  patrol(T, dt) {
    this.watch.move(T, this.c, dt);
  }
  // ox carts between the market, the stores, the keep and the gates
  haul(c, dt, night, stay, dist, f) {
    const w = c.land,
      K = this.crowd,
      h = (x, y) => w.height({ x, y });
    for (const T of this.towns.values()) {
      if (!T.stops || T.stops.length < 2) continue;
      const n = this.wains.filter((v) => v.T === T).length,
        all = T.pl.people || 0,
        want = night || stay || T.fear || T.pl.siege ? 0 : Math.min(3, Math.ceil(all / 60));
      if (n < want && (T.fresh || n < 1 || rnd() < dt * 0.1)) {
        const a = T.open(T.stops[(rnd() * T.stops.length) | 0]),
          b = T.open(T.stops[(rnd() * T.stops.length) | 0]);
        if (a && b && Math.hypot(a.x - b.x, a.y - b.y) > 5) {
          const i = K.take('man', a.x, h(a.x, a.y), a.y, 0);
          if (i >= 0) {
            K.who[i] = this.plain(T.pl.owner, w);
            const D = dress_of(K.looks[K.who[i]].wear) || DRESS;
            K.tone.set(D[(rnd() * D.length) | 0], i * 3);
            const r = Math.random() * 6.28;
            this.wains.push({
              T,
              i,
              x: a.x,
              y: a.y,
              cx: a.x - Math.sin(r) * 1.7,
              cy: a.y - Math.cos(r) * 1.7,
              vx: 0,
              vy: 0,
              yaw: r,
              go: b,
              kind: (rnd() * 3) | 0,
              full: 1,
              wait: 0,
              ph: 0,
              roll: 0,
              seed: rnd(),
            });
          }
        }
      }
    }
    for (let k = this.wains.length - 1; k >= 0; k--) {
      const v = this.wains[k],
        T = v.T;
      if (T.pl.siege || (night && v.wait > 0)) {
        K.drop(v.i);
        this.wains.splice(k, 1);
        continue;
      }
      let tx = v.x,
        ty = v.y;
      const D = Math.hypot(v.go.x - v.x, v.go.y - v.y);
      if (v.wait > 0) {
        v.wait -= dt;
        if (v.wait <= 0) {
          v.full = !v.full;
          const b = T.open(T.stops[(rnd() * T.stops.length) | 0]);
          if (b) v.go = b;
          else v.wait = 3;
        }
      } else if (D < 1.2) v.wait = 5 + rnd() * 8;
      else {
        const F = T.way(T.cell(v.go.x, v.go.y)),
          cl = T.cell(v.x, v.y);
        if (F && cl >= 0) {
          if (F[cl] === FAR) {
            K.drop(v.i);
            this.wains.splice(k, 1);
            continue;
          }
          let b = F[cl],
            bi = -1;
          const W = T.W,
            x = cl % W,
            y = (cl / W) | 0;
          for (let q = 0; q < 8; q++) {
            const X = x + D8[q][0],
              Y = y + D8[q][1];
            if (X < 0 || Y < 0 || X >= W || Y >= T.H) continue;
            const n = Y * W + X;
            if (q > 3 && !(T.mask[y * W + X] && T.mask[n - X + x])) continue;
            const z = F[n] + (q > 3 ? 0.4 : 0);
            if (F[n] !== FAR && z < b) {
              b = z;
              bi = n;
            }
          }
          if (bi >= 0) {
            tx = (bi % W) + T.x0 - T.hf + 0.5;
            ty = ((bi / W) | 0) + T.y0 - T.hf + 0.5;
          }
        }
      }
      const l = Math.hypot(tx - v.x, ty - v.y),
        sp = l > 0.05 ? 0.72 : 0,
        k1 = Math.min(1, dt * 3);
      v.vx += ((l > 0.05 ? (tx - v.x) / l : 0) * sp - v.vx) * k1;
      v.vy += ((l > 0.05 ? (ty - v.y) / l : 0) * sp - v.vy) * k1;
      {
        const x0 = v.x,
          y0 = v.y;
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        if (T.keep(v, x0, y0, dt) > 2.5) {
          v.no = 0;
          const b = T.open(T.stops[(rnd() * T.stops.length) | 0]);
          if (b) v.go = b;
        }
      }
      const V = Math.hypot(v.vx, v.vy);
      if (V > 0.1) v.yaw += turn(v.yaw, Math.atan2(v.vx, v.vy)) * Math.min(1, dt * 2.5);
      let dx = v.x - v.cx,
        dy = v.y - v.cy;
      const L = Math.hypot(dx, dy) || 1;
      dx /= L;
      dy /= L;
      v.cx = v.x - dx * 1.72;
      v.cy = v.y - dy * 1.72;
      const a = Math.atan2(dx, dy),
        z = h(v.cx, v.cy),
        pit = -Math.atan2(h(v.cx + dx, v.cy + dy) - h(v.cx - dx, v.cy - dy), 2);
      v.ph += dt * V * 4.6;
      v.roll += (dt * V) / 0.35;
      // a later age has cars; who led the ox sits inside
      if (this.wagons.at(era_for(c, v.T.pl.owner), (v.x + v.cx) / 2, h((v.x + v.cx) / 2, (v.y + v.cy) / 2), (v.y + v.cy) / 2, pit, a)) {
        K.act[v.i] = 0;
        K.set(v.i, v.x, z - 60, v.y, 0, 0);
        continue;
      }
      this.cart.at(v.cx, z, v.cy, pit, a, 0, 1, 0, 0.5, 0);
      for (const u of [-1, 1])
        this.wheel.at(v.cx + dy * u * 0.6, h(v.cx + dy * u * 0.6, v.cy - dx * u * 0.6) + 0.35, v.cy - dx * u * 0.6, v.roll, a, 0, 1, 0, 0.5, 0);
      if (v.full) this.load[v.kind].at(v.cx, z, v.cy, pit, a, 0, 1, 0, 0.5, 0);
      const e = eyeAt(),
        y0 = h(v.x, v.y);
      this.herd.put(
        v.seed < 0.6 ? 'ox' : 'horse',
        v.x,
        y0,
        v.y,
        v.yaw,
        1.0,
        v.seed,
        v.ph,
        ss(0.05, 0.6, V),
        { wear: 2 },
        (v.x - e.x) ** 2 + (y0 - e.y) ** 2 + (v.y - e.z) ** 2,
      );
      let mx = v.x + Math.cos(v.yaw) * 0.62 + Math.sin(v.yaw) * 0.3,
        my = v.y - Math.sin(v.yaw) * 0.62 + Math.cos(v.yaw) * 0.3;
      if (T.bar(mx, my)) {
        mx = v.x;
        my = v.y;
      }
      K.face[v.i] = v.yaw;
      K.act[v.i] = V > 0.15 ? WALK : 0;
      K.pose[v.i] = 0;
      K.item[v.i] = 0;
      K.set(v.i, mx, h(mx, my), my, v.vx, v.vy);
    }
  }
  // a new goal: work more by day, the tavern and the fire late, never far off
  choose(T, p, f, late) {
    let best = null,
      bs = -1;
    const S = T.spots,
      n = S.length,
      R = this.reach || 24,
      C = T.close?.length > 6 ? T.close : S,
      A = T.hub?.length > 4 ? T.hub : C;
    for (let k = 0; k < 21; k++) {
      const s = k < 9 ? C[(rnd() * C.length) | 0] : k < 15 ? A[(rnd() * A.length) | 0] : S[(rnd() * n) | 0];
      if (s.fixed || s.n >= s.cap || s === p.s || (s.sub === p.last && rnd() < 0.6)) continue;
      if (s.ring ? !p.child : p.child && s.item && s.item !== 4) continue;
      if (s.day && this.dark && rnd() < 0.9) continue;
      if (s.item === 12 && p.child) continue;
      const d = Math.hypot(s.x - p.x, s.y - p.y),
        df = Math.hypot(s.x - f.x, s.y - f.z);
      const v =
        (s.w *
          (p.child && s.ring ? 3 : 1) *
          (late ? (s.late ? 3.4 : 0.5) : s.late ? 0.35 : 1) *
          (T.sad && s.sub === 'fun' ? 0.4 : 1) *
          (0.35 + rnd()) *
          (p.item >= 5 && p.item < 8 && s.store ? 6 : 1)) /
        (1 + d * 0.035 + Math.max(0, df - R) * 0.16);
      if (v > bs) {
        bs = v;
        best = s;
      }
    }
    return best;
  }
  folk(T, c, dt, want, siege, night, dusk, f, dist) {
    const K = this.crowd,
      w = c.land,
      L = T.folk;
    // whoever is far from what the player looks at, and out of the picture, makes room for somebody who will be seen
    {
      const e = eyeAt(),
        fy = f.y - e.y,
        fx = f.x - e.x,
        fz = f.z - e.z,
        F = Math.hypot(fx, fy, fz) || 1,
        R = 7 + dist * 0.42 + (T.fresh ? 2 : 14 + dist * 0.3);
      let n = T.fresh ? 99 : 2;
      for (let k = L.length - 1; k >= 0 && n > 0; k--) {
        const p = L[k];
        if (Math.hypot(p.x - f.x, p.y - f.z) < R || (p.s && p.s.fixed)) continue;
        const dx = p.x - e.x,
          dy = f.y - e.y,
          dz = p.y - e.z,
          d = Math.hypot(dx, dy, dz);
        if ((dx * fx + dy * fy + dz * fz) / F > 0.66 * d - 2.5) continue;
        this.leave(p);
        K.drop(p.i);
        L.splice(k, 1);
        n--;
      }
    }
    const look = this.plain(T.pl.owner, w),
      start = T.fresh;
    // a new age: everybody in the place has the new clothes
    if (T.wear !== look) {
      const D = dress_of(K.looks[look].wear) || DRESS;
      for (const p of L) {
        if (K.looks[K.who[p.i]]?.wear !== K.looks[look].wear) K.tone.set(D[(rnd() * D.length) | 0], p.i * 3);
        K.who[p.i] = look;
      }
      T.wear = look;
    }
    let lack = want - L.length,
      make = start ? Math.min(60, lack) : Math.min(lack > 24 ? 1 + Math.ceil(lack * dt * 1.5) : 1, lack),
      near = null;
    this.reach = 7 + dist * 0.42;
    if (!T.close || T.close.of !== T.spots || Math.abs(f.x - T.cx) + Math.abs(f.z - T.cy) > 3 || Math.abs(this.reach - T.cr) > 2) {
      T.cx = f.x;
      T.cy = f.z;
      T.cr = this.reach;
      const R = this.reach;
      T.close = T.spots.filter((s) => Math.hypot(s.x - f.x, s.y - f.z) < R);
      T.close.of = T.spots;
      T.hub = T.close.filter((s) => HUB.has(s.sub));
    }
    this.dark = dusk || night;
    if (!start && lack <= 24 && rnd() > dt * (2 + lack * 0.35)) make = 0;
    // the sellers and smiths first, then the rest
    while (make-- > 0 && L.length < want && T.spots.length) {
      let s = null;
      for (const q of T.spots)
        if (q.fixed && !q.n) {
          s = q;
          break;
        }
      const i0 = L.length;
      const p = { x: 0, y: 0, s: null, go: null, till: 0, item: 0, vx: 0, vy: 0, child: !s && !night && !T.fear && rnd() < 0.19, last: '' };
      near ??= [...T.doors].sort((a, b) => (a.x - f.x) ** 2 + (a.y - f.z) ** 2 - (b.x - f.x) ** 2 - (b.y - f.z) ** 2);
      const door = near[(rnd() * rnd() * near.length) | 0];
      if (!s) {
        p.x = f.x;
        p.y = f.z;
        s = this.choose(T, p, f, dusk || night);
        if (s && !start && Math.hypot(s.x - f.x, s.y - f.z) < (lack > 24 ? dist * 0.25 : dist * 0.62 + 5)) s = null;
      }
      const at = s || door;
      if (!at) break;
      const kind = p.child ? 'child' : rnd() < 0.5 || s?.sub === 'smith' || s?.sub === 'wood' ? 'man' : 'woman',
        i = K.take(kind, at.x, w.height(at), at.y, at.face || 0);
      if (i < 0) break;
      p.i = i;
      p.x = at.x;
      p.y = at.y;
      p.kind = kind;
      K.who[i] = look;
      const D = dress_of(K.looks[look].wear) || DRESS,
        d = D[(rnd() * D.length) | 0],
        v = (D === DRESS ? 0.72 + 0.45 * rnd() : 0.85 + 0.25 * rnd()) * (0.86 + 0.22 * T.rich);
      K.tone.set(rnd() < 0.14 ? ownerLook(T.pl.owner, w).c1 : [d[0] * v, d[1] * v, d[2] * v], i * 3);
      if (s) {
        s.n++;
        p.s = s;
        p.till = this.t + rnd() * 12;
        if (!s.fixed && rnd() < 0.42) {
          const g = this.choose(T, p, f, dusk || night);
          if (g) {
            s.n--;
            p.s = null;
            p.last = s.sub;
            p.item = p.child ? 0 : this.hand(p, s);
            g.n++;
            p.go = g;
            p.held = g;
          }
        }
      }
      L.push(p);
    }
    if (L.length >= want || make > 0) T.fresh = false;
    let extra = L.length - want;
    for (let k = L.length - 1; k >= 0; k--) {
      const p = L[k],
        i = p.i;
      if (extra > 0 && !p.home && (siege || rnd() < dt * 0.25)) {
        p.home = 1;
        extra--;
        this.leave(p);
        let b = null,
          bd = 1e9;
        for (const d of T.doors) {
          const q = (d.x - p.x) ** 2 + (d.y - p.y) ** 2;
          if (q < bd) {
            bd = q;
            b = d;
          }
        }
        p.go = b;
      }
      if (Math.hypot(p.x - f.x, p.y - f.z) > 46 + dist * 0.35 && !start) {
        this.leave(p);
        K.drop(i);
        L.splice(k, 1);
        continue;
      }
      let act = 0,
        pose = 0,
        item = 0,
        vx = 0,
        vy = 0;
      const y0 = p.y,
        hu = this.hush?.(p);
      if (hu !== undefined) {
        p.vx = p.vy = 0;
        K.face[i] = hu;
        K.act[i] = K.pose[i] = K.item[i] = 0;
        K.set(i, p.x, w.height(p), p.y, 0, 0);
        continue;
      }
      if (p.go) {
        const g = p.go,
          D = Math.hypot(g.x - p.x, g.y - p.y);
        if (D < 0.32) {
          if (p.home) {
            K.drop(i);
            L.splice(k, 1);
            continue;
          }
          p.s = g;
          p.go = null;
          p.till = this.t + (g.quick ? 1 + rnd() * 3 : p.child ? (g.ring ? 6 + rnd() * 10 : 2 + rnd() * 4) : 5 + rnd() * 13);
          p.item = 0;
        } else {
          let tx = g.x,
            ty = g.y;
          if (D > 1.3) {
            const F = T.way(g.cell);
            if (!F) {
              tx = p.x;
              ty = p.y;
            } else {
              const cl = T.cell(p.x, p.y);
              if (cl < 0 || (F[cl] === FAR && !this.step(T, F, p))) {
                this.leave(p);
                K.drop(i);
                L.splice(k, 1);
                continue;
              } else {
                let b = F[cl],
                  bi = -1;
                const W = T.W,
                  x = cl % W,
                  y = (cl / W) | 0;
                for (let q = 0; q < 8; q++) {
                  const X = x + D8[q][0],
                    Y = y + D8[q][1];
                  if (X < 0 || Y < 0 || X >= W || Y >= T.H) continue;
                  const n = Y * W + X;
                  if (q > 3 && !(T.mask[y * W + X] && T.mask[n - X + x])) continue;
                  const v = F[n] + (q > 3 ? 0.4 : 0);
                  if (F[n] !== FAR && v < b) {
                    b = v;
                    bi = n;
                  }
                }
                if (bi >= 0) {
                  tx = (bi % W) + T.x0 - T.hf + 0.5 + (hash(i, 1) - 0.5) * 0.6;
                  ty = ((bi / W) | 0) + T.y0 - T.hf + 0.5 + (hash(i, 2) - 0.5) * 0.6;
                }
              }
            }
          }
          const l = Math.hypot(tx - p.x, ty - p.y) || 1,
            v = siege && p.home ? 2.6 : p.child ? 2.1 : p.item >= 5 && p.item < 8 ? 0.85 : 1.0 + 0.35 * hash(i, 3),
            k1 = Math.min(1, dt * 6);
          p.vx += (((tx - p.x) / l) * v * (l > 0.03 ? 1 : 0) - p.vx) * k1;
          p.vy += (((ty - p.y) / l) * v * (l > 0.03 ? 1 : 0) - p.vy) * k1;
          const x0 = p.x;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (T.keep(p, x0, y0, dt) > 1.6) {
            p.no = 0;
            if (p.home) {
              let b = null,
                bd = 1e9;
              for (const d of T.doors) {
                const q = (d.x - p.x) ** 2 + (d.y - p.y) ** 2;
                if (d !== g && q < bd && T.see(p.x, p.y, d.x, d.y)) {
                  bd = q;
                  b = d;
                }
              }
              if (b) p.go = b;
            } else {
              this.leave(p);
              p.till = 0;
            }
          }
          vx = p.vx;
          vy = p.vy;
          const sp = Math.hypot(vx, vy);
          if (sp > 0.15) {
            K.face[i] = Math.atan2(vx, vy);
            act = sp > 1.9 ? RUN : WALK;
          }
          item = p.item;
          pose = item === 7 || item === 5 || item === 6 ? 7 : item === 4 || item === 13 ? 6 : item === 10 ? 17 : item === 11 ? 16 : 0;
          if (dt === 0) {
            act = 0;
            vx = vy = 0;
          }
        }
      } else if (p.s && p.s.ring) {
        const s = p.s,
          q = this.t * (1.15 + 0.2 * hash(s.x)) + hash(i, 7) * 1.6 + (i % 3) * 0.55,
          rr = s.ring * (0.72 + 0.3 * Math.sin(this.t * 0.9 + i));
        let x = s.x + Math.sin(q) * rr,
          y = s.y + Math.cos(q) * rr;
        if (!T.free(x, y)) {
          x = s.x + (x - s.x) * 0.4;
          y = s.y + (y - s.y) * 0.4;
        }
        const mx = x - p.x,
          my = y - p.y,
          ml = Math.hypot(mx, my),
          mv = Math.min(ml, 2.3 * dt);
        if (ml > 0.01) {
          p.x += (mx / ml) * mv;
          p.y += (my / ml) * mv;
          K.face[i] = Math.atan2(mx, my);
          vx = (mx / ml) * Math.min(2.2, mv / (dt || 1));
          vy = (my / ml) * Math.min(2.2, mv / (dt || 1));
          act = RUN;
        }
        if (hash(i, 8) < 0.4) pose = 9;
        if (this.t > p.till) {
          const n = this.choose(T, p, f, dusk || night);
          if (n) {
            p.last = s.sub;
            s.n--;
            p.s = null;
            n.n++;
            p.go = n;
            p.held = n;
          } else p.till = this.t + 3;
        }
      } else if (p.s) {
        const s = p.s;
        const dx = s.x - p.x,
          dy = s.y - p.y;
        p.x += dx * Math.min(1, dt * 4);
        p.y += dy * Math.min(1, dt * 4);
        K.face[i] = s.face;
        pose = s.pose;
        item = s.item;
        p.vx = p.vy = 0;
        if (p.child) {
          pose = pose === 4 && hash(i, 5) < 0.4 ? 9 : pose === 13 ? 13 : 4;
          item = 0;
        } else if (p.kind === 'man' && item === 11) ((item = 5), (pose = 7));
        else if (item === 11) pose = 16;
        if (this.t > p.till && !(s.fixed && !night)) {
          const n = this.choose(T, p, f, dusk || night);
          if (n) {
            p.item = p.child ? 0 : this.hand(p, s);
            p.last = s.sub;
            s.n--;
            p.s = null;
            n.n++;
            p.go = n;
            p.held = n;
          } else p.till = this.t + 3;
        }
      } else {
        const n = this.choose(T, p, f, dusk || night);
        if (n) {
          n.n++;
          p.go = n;
          p.held = n;
        }
      }
      K.lamp[i] = night && hash(i, 4) < 0.55 ? 1 : 0;
      K.act[i] = act;
      K.pose[i] = pose;
      K.item[i] = item;
      K.set(i, p.x, w.height({ x: p.x, y: p.y }), p.y, vx, vy);
    }
  }
  // what he takes along from where he was: jars go on women's heads, yokes on men's shoulders
  hand(p, s) {
    const g = s.give;
    return p.kind === 'man' ? (g === 11 ? 8 : g === 13 ? 4 : g) : g === 10 ? 11 : g === 7 || (g === 5 && rnd() < 0.6) ? 4 : g;
  }
  // out of a blocked cell (a house was built on him): to the next free one
  step(T, F, p) {
    for (let r = 1; r < 4; r++)
      for (let k = 0; k < 8; k++) {
        const x = p.x + Math.sin(k * 0.785) * r,
          y = p.y + Math.cos(k * 0.785) * r,
          c = T.cell(x, y);
        if (
          c >= 0 &&
          F[c] !== FAR &&
          (T.bar(p.x, p.y) ||
            (!T.bar(p.x + (x - p.x) * 0.35, p.y + (y - p.y) * 0.35) && !T.bar(p.x + (x - p.x) * 0.7, p.y + (y - p.y) * 0.7) && !T.bar(x, y)))
        ) {
          p.x = x;
          p.y = y;
          return true;
        }
      }
    return false;
  }
  leave(p) {
    if (p.s) {
      p.s.n--;
      p.s = null;
    }
    if (p.go && p.held === p.go) p.go.n--;
    p.go = null;
    p.held = null;
  }
  // some of the garrison on the walls, at the gate and in the yard
  guard(T, c, gone) {
    this.watch.plan(T, c, gone);
  } // view/guards.js
  beast(T, dt, e, siege, night) {
    const h = (x, y) => this.c.land.height({ x, y });
    for (const b of T.beasts) {
      if (b.chase && b.chase.n > 0 && !night) {
        const q = this.t * 1.2 + b.seed * 6 - 0.9;
        b.tx = b.chase.x + Math.sin(q) * 1.7;
        b.ty = b.chase.y + Math.cos(q) * 1.7;
        b.till = this.t + 1;
      }
      if (this.t > b.till) {
        const a = rnd() * 6.28,
          r = Math.sqrt(rnd()) * b.r,
          x = b.ax + Math.sin(a) * r,
          y = b.ay + Math.cos(a) * r;
        b.till = this.t + (b.quick ? 1.5 : 4) + rnd() * (b.quick ? 4 : 11) * (night ? 3 : 1);
        if (T.free(x, y) && !night) {
          b.tx = x;
          b.ty = y;
        }
        b.want = rnd() < 0.65 && b.kind !== 'dog' ? 1 : 0;
      }
      const dx = b.tx - b.x,
        dy = b.ty - b.y,
        l = Math.hypot(dx, dy),
        v0 = l > 0.12 ? (b.quick ? 2.2 : b.kind === 'hen' ? 0.55 : 0.5) : 0;
      b.v += (v0 - b.v) * Math.min(1, dt * 3);
      if (l > 0.12) {
        b.yaw += turn(b.yaw, Math.atan2(dx, dy)) * Math.min(1, dt * 3);
        const s = Math.min(l, b.v * dt),
          x = b.x + Math.sin(b.yaw) * s,
          y = b.y + Math.cos(b.yaw) * s;
        if (T.free(x, y) && (!T.bar(x, y) || T.bar(b.x, b.y))) {
          b.x = x;
          b.y = y;
        } else {
          b.tx = b.x;
          b.ty = b.y;
        }
      }
      b.ph += dt * b.v * (b.kind === 'hen' ? 16 : b.kind === 'dog' ? 6 : b.kind === 'horse' || b.kind === 'cow' || b.kind === 'ox' ? 4.6 : 9);
      b.head += ((l < 0.12 ? b.want || 0 : 0) - b.head) * Math.min(1, dt * 2.4);
      let hd = b.head * (b.kind === 'horse' || b.kind === 'cow' || b.kind === 'ox' ? 0.85 : 0.6);
      if (b.kind === 'hen' && hd > 0.1) hd *= 0.6 + 0.6 * Math.max(0, Math.sin(this.t * 7 + b.seed * 20));
      const y = h(b.x, b.y);
      this.herd.put(
        b.kind,
        b.x,
        y,
        b.y,
        b.yaw,
        b.size,
        b.seed,
        b.ph,
        b.v < 0.1 ? 0 : b.quick && b.v > 1.4 ? 1.8 : ss(0.05, 0.4, b.v),
        { head: hd },
        (b.x - e.x) ** 2 + (y - e.y) ** 2 + (b.y - e.z) ** 2,
      );
    }
  }
  // a light on every tavern table once it gets dark
  candles(T) {
    const n = ss(0.12, 0.4, U.uNight.value),
      w = this.c.land,
      t = this.t;
    let k = 0;
    for (const q of T.tables || []) {
      const y = w.height(q) + 0.7,
        f = 1 + 0.07 * Math.sin(t * 9 + k * 2) + 0.05 * Math.sin(t * 15 + k);
      this.puffs.put(q.x, y, q.y, 0.09 * f, 1, (k * 0.37) % 1, 0, 0, 1, 1, 1, n);
      this.puffs.put(q.x, y + 0.05, q.y, 0.75, 0, 0, 0, 0, 1, 0.45, 0.12, 0.3 * n);
      lamps.moving.push({ x: q.x, y: y + 0.35, z: q.y, k: 0.5 * n * f });
      k++;
    }
  }
  fires(T, e) {
    const P = this.puffs,
      t = this.t,
      n = U.uNight.value,
      w = this.c.land;
    T.warm.forEach((q, k) => {
      const y = w.height(q);
      if (T.sea !== 3 && k) return;
      this.bz.at(q.x, y, q.y, 0, k, 0, 1, 0.2, 0.5, 0.5);
      for (let i = 0; i < 3; i++)
        P.put(
          q.x + 0.07 * Math.sin(i * 2.1),
          y + 0.62,
          q.y + 0.07 * Math.cos(i * 2.1),
          0.3 * (1 + 0.14 * Math.sin(t * 9 + i * 2 + k)),
          1,
          (k * 0.37 + i * 0.21) % 1,
          0,
          0,
          1,
          1,
          1,
          1,
        );
      P.put(q.x, y + 0.8, q.y, 1.1 + n * 1.2, 0, 0, 0, 0, 1, 0.38, 0.09, 0.22 + 0.32 * n);
      for (let i = 0; i < 3; i++) {
        const a = frac(i / 3 + t * 0.12 + k * 0.3);
        P.put(
          q.x + a * 0.8,
          y + 1 + a * 3,
          q.y - a * 0.4,
          0.2 + a * 0.9,
          2,
          (k * 0.3 + i * 0.27) % 1,
          a,
          i,
          0.32,
          0.3,
          0.29,
          0.3 * (1 - a) * Math.min(1, a * 6),
        );
      }
      if (n > 0.15) lamps.moving.push({ x: q.x, y: y + 0.9, z: q.y, k: 0.7 * n });
    });
  }
}
