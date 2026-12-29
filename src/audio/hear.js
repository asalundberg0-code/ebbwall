import { seat } from '../sim/seat.js';
import { shown_since } from '../sim/slots.js';
import { flat, kind_at } from '../sim/sky.js';
import { king } from '../sim/face.js';
import { KINGDOM_IDS } from '../sim/power/kingdoms.js';
import { rel } from '../sim/power/relations.js';
import { at_war } from '../sim/power/wars.js';
// The one place that turns the state of the game into what the ear should know. It only looks: listen() for the campaign, castle() for the Twelve Sieges and Free Build.
// It gives sound.mood() one plain object (see docs/built-sound.md). near = what can be heard from here: kind -> [loudness 0..1, left/right -1..1].
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  ME = 'you';
const GALE = new Set(['storm', 'dust']);
const KIND = {
  market: 'market',
  tavern: 'tavern',
  smithy: 'smithy',
  mill: 'mill',
  bakery: 'bakery',
  pasture: 'beasts',
  dairy: 'beasts',
  butcher: 'pigs',
  woodcutter: 'wood',
  hunter: 'wood',
  quarry: 'quarry',
  mine: 'quarry',
  fisher: 'water',
  orchard: 'bees',
  brewery: 'brew',
  chapel: 'chapel',
  hall: 'homes',
  barracks: 'drill',
  stable: 'horses',
  house: 'homes',
  storehouse: 'carts',
  granary: 'carts',
  yard: 'build',
  farm: 'fields',
  hopfield: 'bees',
};
// a place in the picture seen from the ear: how loud (half as loud at 15 tiles, and height counts as distance) and from which side
export function ear(cam) {
  const f = cam.focus ?? { x: 0, y: 0 },
    yaw = num(cam.yaw),
    up = num(cam.dist, 40) * 0.5,
    rx = Math.cos(yaw),
    ry = -Math.sin(yaw);
  return (p) => {
    const dx = p.x - f.x,
      dy = (p.z ?? p.y) - f.y,
      r = Math.hypot(dx, dy, up);
    return [1 / (1 + (r / 15) ** 2), clamp((dx * rx + dy * ry) / (12 + up * 0.6), -1, 1), r];
  };
}
class Near {
  constructor(cam) {
    this.at = ear(cam);
    this.f = cam.focus ?? { x: 0, y: 0 };
    this.k = {};
  }
  add(kind, p, w = 1) {
    if (Math.abs(p.x - this.f.x) > 70 || Math.abs((p.z ?? p.y) - this.f.y) > 70) return;
    const [g0, pan] = this.at(p),
      g = g0 * w;
    if (g < 0.004) return;
    const o = (this.k[kind] ??= [0, 0, 0]);
    o[0] = 1 - (1 - o[0]) * (1 - g);
    o[1] += pan * g;
    o[2] += g;
  }
  done() {
    const o = {};
    for (const [k, [g, p, w]] of Object.entries(this.k)) o[k] = [g, clamp(p / w, -1, 1)];
    return o;
  }
}
const RIVER = 3,
  MOAT = 5,
  MARSH = 4; // ground kinds of world.js
function land(N, w, cam) {
  const f = N.f,
    wet = [0, 0, 0],
    up = num(cam.dist, 40),
    p = { x: 0, y: 0 }; // one spot, moved: N and the land keep nothing of it
  for (let r = 3; r <= 24; r += 5.2)
    for (let a = 0; a < 8; a++) {
      p.x = f.x + Math.sin(a * 0.785 + r) * r;
      p.y = f.y + Math.cos(a * 0.785 + r) * r;
      const t = w.tile?.(p) ?? -1;
      if (t < 0) continue;
      const g = w.ground[t];
      if (g === RIVER) N.add('water', p, 0.22);
      else if (g === MARSH) N.add('marsh', p, 0.16);
      else if (g === MOAT) N.add('marsh', p, 0.05);
    }
  if (up < 130) {
    let n = 0;
    const T = w.trees || [];
    for (let i = 0; i < T.length; i += 3) {
      const q = T[i];
      if (Math.abs(q.x - f.x) < 22 && Math.abs(q.y - f.y) < 22) {
        N.add('woods', q, 0.07);
        if (++n > 60) break;
      }
    }
  }
}
function pieces(N, w, o = {}) {
  for (const q of w.pieces.values()) {
    if (q.dead || q.kind !== 'house') continue;
    if (Math.abs(q.p.x - N.f.x) > 70 || Math.abs(q.p.y - N.f.y) > 70) continue;
    const k = KIND[q.sub];
    if (!k) continue;
    const pl = o.places?.get(q.place);
    if (pl?.siege && k !== 'chapel') {
      N.add('hiding', q.p, 0.5);
      continue;
    }
    if (pl?.halt?.[q.id] || (pl?.jobs || []).some((j) => j.id === q.sub && !j.n)) continue;
    N.add(k, q.p, k === 'homes' || k === 'fields' ? 0.3 : k === 'carts' ? 0.5 : 1);
    if (k === 'chapel' || k === 'market') N.add('homes', q.p, 0.2);
  }
}
// a fight: how hot it is, who is winning (-1 you are losing .. 1 you win), how many, how many on their feet, how many blows
const START = new WeakMap();
export function brawl(b, you = b.you ?? 0) {
  let hit = 0,
    walk = 0,
    n0 = 0,
    n1 = 0,
    shy = 0;
  for (let i = 0; i < b.n; i++) {
    const a = b.act[i];
    if (a >= 10) continue;
    b.team[i] === you ? n0++ : n1++;
    if (a === 3) hit++;
    else if (a === 1 || a === 2 || a === 7) walk++;
    else if (a === 9) shy++;
    else if (a === 4) hit += 0.4;
  }
  const o = START.get(b) ?? { n0, n1, t: -99 };
  START.set(b, o);
  o.n0 = Math.max(o.n0, n0);
  o.n1 = Math.max(o.n1, n1);
  const men = n0 + n1,
    us = n0 / Math.max(1, o.n0),
    them = n1 / Math.max(1, o.n1);
  if (hit >= 1) o.t = b.t;
  return {
    men,
    hit,
    walk,
    shy,
    since: b.t - o.t,
    tide: you < 0 ? 0 : clamp((us - them) * 1.6 + ((n0 - n1) / Math.max(20, men)) * 0.35, -1, 1),
    heat: clamp(0.22 + 0.5 * Math.min(1, hit / 34) + 0.28 * (1 - (you < 0 ? them : Math.min(us, them)))), // onlookers have no side of their own
  };
}
const COMING = new Set(['storm', 'surround', 'siege']),
  calmFight = { battle: 0, tide: 0, men: 0, blows: 0, feet: 0 };

export function listen(c, cam, o = {}) {
  const f = cam.focus ?? { x: 0, y: 0 },
    up = num(cam.dist, 40),
    N = new Near(cam);
  land(N, c.land, cam);
  pieces(N, c.land, c);
  let pl = null,
    bd = 60;
  for (const p of c.places.values()) {
    const d = far(p.p, f);
    if (d < bd) {
      bd = d;
      pl = p;
    }
    if (p.kind === 'village' && d < 40) N.add('homes', p.p, 0.8);
    if (p.mending && d < 50) N.add('build', p.p, 0.6);
  }
  const S = typeof c.season === 'number' ? c.season : Math.max(0, ['spring', 'summer', 'autumn', 'winter'].indexOf(c.season)),
    home = seat(c),
    mine = pl?.owner === ME ? pl : home,
    hour = num(c.hour, 12),
    eats = mine ? clamp(Math.max(num(mine.hungry) * 1.4, num(mine.food_days, 9) < 1 ? 0.55 : num(mine.food_days, 9) < 2 ? 0.3 : 0)) : 0;
  let danger = 0,
    foe = 0,
    feet = 0,
    pan = 0;
  for (const a of c.armies.values()) {
    const [g, p] = N.at(a.p);
    if (a.path?.length && !a.camp) {
      const n = Object.values(a.units || {}).reduce((x, y) => x + y, 0),
        v = g * clamp(n / 50, 0.2, 1);
      if (v > feet) {
        feet = v;
        pan = p;
      }
    }
    if (a.owner !== ME && (a.seen || a.warned) && c.hostile?.(a.owner, ME) !== false) {
      let n = 0; // his men, counted once for all your places
      for (const k in a.units) n += a.units[k];
      for (const q of c.places.values())
        if (q.owner === ME) {
          const d = far(q.p, a.p);
          if (d < 70) foe = Math.max(foe, num(c.age_of?.(a.owner), 1)); // his guns are made ready before he is here
          if (d < 46)
            danger = Math.max(
              danger,
              clamp((1.15 - d / 46) * clamp(n / 40, 0.45, 1) + (COMING.has(a.order?.do) ? 0.2 : 0)),
            );
        }
    }
  }
  const F = o.fight?.battle ? brawl(o.fight.battle, o.fight.battle.you) : null,
    near = N.done();
  if (feet > 0.02) near.column = [feet, pan];
  const m = {
    state: 'land',
    age: num(c.age, 1), // yours, and that of the place you look at
    full: c.full ? 1 : 0,
    foe, // the age of an enemy who is near a place of yours, 0 = none
    fighting: c.fights?.some((f) => f.battle?.you >= 0) ? 1 : 0,
    letter: o.letter ? 1 : 0,
    here: pl?.owner && pl.owner !== ME ? num(c.age_of?.(pl.owner), 1) : num(c.age, 1),
    season: S,
    hour,
    night: hour < 5.5 || hour > 20.5,
    weather: c.full ? flat(kind_at(c, f)) : c.weather || 'clear', // over the land you look at
    gale: c.full && GALE.has(kind_at(c, f)) ? 1 : 0,
    height: up,
    people: num(mine?.people, 40),
    cheer: clamp((num(mine?.mood, 50) - 28) / 44),
    hunger: eats,
    grief: clamp(num(mine?.grief) / 24),
    unrest: clamp(num(mine?.unrest)),
    feast: !!(c.feast || c.house?.feast || mine?.feast),
    danger,
    last: num(c.last_war) > 1,
    march: !!o.march,
    near,
    ...calmFight,
  };
  if (F) {
    m.battle = 1;
    m.heat = F.heat;
    m.tide = F.tide;
    m.men = F.men;
    m.blows = F.hit;
    m.feet = F.walk;
    m.you = o.fight.battle.you;
  } else m.heat = danger;
  m.floor = floor(c.land);
  if (c.full) rulers(m, c, pl);
  return m;
}
// Who a ruler is, for sound.talk(): sex and years are heard, and the wire of his age
export const speaker = (c, id) => {
  const n = num(c.age_of?.(id), 1);
  return { sex: c.lords?.get(id)?.leader?.sex, years: king(id, n)?.age, age: n };
};
// Whose land you look at, how many capitals of others are yours, and hard words to you: 'cross:sea:..' a war, 'gloating:sea:..' a taunt. The list is a new one only when something is new
let last = [];
function rulers(m, c, pl) {
  m.lord = pl && c.lords?.has(pl.owner) ? pl.owner : '';
  m.tops = 0;
  for (const id of KINGDOM_IDS) if (id !== c.me && c.places.get(id)?.owner === ME) m.tops++;
  const L = [];
  for (const l of c.lords?.values() ?? []) {
    if (l.alive === false || !rel(c, ME, l.id)?.met) continue;
    if (at_war(c, ME, l.id)) L.push('cross:' + l.id);
    if (l.goal?.to === ME && l.goal.sign) L.push(`gloating:${l.id}:${Math.round(l.goal.sign)}`);
  }
  m.words = last.length === L.length && L.every((x, i) => x === last[i]) ? last : (last = L);
  m.who = (id) => speaker(c, id);
}
// what a foot or a body falls on: '' grass or earth, 'mud', 'hard'
export const floor = (w) => (p) => {
  const t = w.tile?.(p) ?? -1;
  if (t < 0) return '';
  const g = w.ground[t];
  return g === 4 || g === 3 || g === 6 || g === 5 ? 'mud' : g === 2 || g === 7 || g === 8 ? 'hard' : '';
};
// What happened on the land since the last look (c.shown, FULL.md 8.3): kind -> [name, loudness, more]. A launch tells the age of its gun.
const SHOWN = {
  launch: ['ship_guns', 0.7],
  strike: ['burst', 0.7],
  blast: ['big', 0.9, { hold: true }],
  nuke: ['nuke'],
  sink: ['crash', 0.5, { pitch: 0.7 }],
  board: ['ship_bell', 0.4],
  wall_hit: ['boulder', 0.6],
  wall_falls: ['crash', 0.8],
  fire: ['whoosh', 0.6],
  quake: ['crash', 0.9, { pitch: 0.55, hold: true }],
  era_up: ['bell', 0.5],
};
export function land_news(sound, c, cam) {
  if (sound.landOf !== c) {
    sound.landOf = c;
    sound.landN = c.shown?.n ?? 0;
    sound.new_land?.();
    return;
  }
  if (!c.shown || sound.landN === c.shown.n) return;
  const at = ear(cam);
  let n = 0;
  sound.landN = shown_since(c, sound.landN, (o) => {
    const fly = o.e === 'launch' && c.air?.missions?.find((m) => m.p0?.x === o.x && m.p0?.y === o.y), // no gun: a machine leaves its field
      q = fly ? (fly.role === 'missile' || fly.role === 'sat' ? ['gun_rocket', 0.8] : ['plane', 0.5]) : SHOWN[o.e];
    if (!q) return;
    if (o.e === 'nuke' || (o.e === 'blast' && o.a === 4)) {
      if (sound.nukeT !== c.t) sound.cue('nuke'); // told twice, heard once
      sound.nukeT = c.t;
      return;
    }
    if (n > 5) return; // the great blow above is heard however busy the moment is
    const [g, pan, r] = at(o);
    if (g < 0.03) return;
    n++;
    sound.shot(q[0], {
      bus: 'battle',
      v: q[1] * Math.min(1, g * 1.6),
      pan,
      far: clamp((r - 15) / 75),
      delay: n * 0.09,
      age: (o.e === 'launch' && o.n) || undefined,
      ...q[2],
    });
  });
}
// the castle game: no seasons, a small garrison town
export function castle(g) {
  const w = g.world,
    cam = g.stage?.cam ?? {},
    N = new Near(cam);
  if (!w?.pieces) return { state: g.state };
  land(N, w, cam);
  pieces(N, w);
  const k = w.keep?.()?.p;
  if (k) N.add('homes', k, 0.35);
  let homes = 0;
  for (const q of w.pieces.values()) if (q.kind === 'house' && !q.dead) homes++;
  const L = g.sound?.sky || '',
    b = g.battle,
    m = {
      state: g.state,
      full: 0,
      age: 1,
      here: 1,
      hour: L === 'night' ? 22 : L === 'evening' ? 18.6 : 13,
      night: L === 'night',
      weather: L === 'rain' ? 'rain' : L === 'mist' ? 'mist' : 'clear',
      height: num(cam.dist, 40),
      people: 24 + homes * 9,
      cheer: 0.7,
      hunger: 0,
      grief: 0,
      feast: false,
      last: g.army?.n === 12,
      near: N.done(),
      ...calmFight,
      you: 0,
      floor: floor(w),
      danger: g.state === 'seen' ? 0.3 : 0,
    };
  m.heat = m.danger;
  if (b && g.state === 'siege') {
    const F = brawl(b, 0),
      close = num(g.sound?.near);
    Object.assign(m, {
      men: F.men,
      blows: F.hit,
      feet: F.walk,
      tide: F.tide,
      danger: Math.max(0.25, 0.3 + 0.6 * close),
      heat: Math.max(F.heat, num(g.sound?.danger) * 0.9),
    });
    if (F.since < 14) m.battle = 1;
    else m.heat = 0.2 + 0.6 * close;
  }
  return m;
}
