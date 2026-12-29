// Who stands where, and what they mean to do (docs/full/war.md 6). One shape for every fight, for you, for kings and for the council:
//   Plan = { v, kind: field storm hold sea land, strat, put: [{z, k, n, form}], front: ['f2', 'f1'], hero, leave, ask, sup, by, to, ways: [{id, piece, x, y}] }
//     z zone (ZONES), k kind of soldier, n men, form '' = as usual · front: ways in, the main one first · leave: go home below this share of men, 0 = to the last
//     to: the place or army it is meant for · ways: where the ways in are, for the battle; plan_fix keeps it up to date
//   plan_new(c, who, target, kind)          what the general proposes. who = an owner, an army (or its id), or {owner, units, engines, hero, foe}
//   plan_auto(c, who, target, kind, skill, how)   the same with a skill 1 to 10. how: {strat: this one, front: these ways}
//   plan_best(c, who, target, kind, skill, n)     the n best strategies [{strat, score, plan}], the general's own first: the cards of the planning screen, or for scry.js to play
//   plan_can(c, who, target, kind)          every strategy of this age: [{strat, why}], why = '' or the sentence what is missing
//   plan_open(c, op)                        plan of an attack that has not started; fills op.battle
//   plan_fix(c, plan, units)                the plan for the men who are there now. Answers a new one, never changes the old
//   plan_check(c, plan, who, target)        at most three [{bad, text, fix}], worst first. fix: a plan in which this is mended, or null
//   plan_side(plan)                         what goes into Battle.field as sides[s].plan
//   plan_for(c, f, s, side, foe)            far.js asks this when a fight begins
//   plan_after(c, f, r, win, was)           campaign._finish: what was tried, and what the kings remember of you
//   plan_roles(plan), plan_from(saved, units)   a layout without names of soldiers, for another fight or age. Order plan_keep {n, plan, name} -> c.play.plans[n]
//   fronts(c, pl, side)                     ways in: [{id, p, face, piece, words, wall, h, gate, towers, water, guns, cost, hard 1..5, known, need}]
// Nothing here throws dice of the campaign: the same question has the same answer.
import { hero_fig, n_many, old_words } from './leaf.js';
import { V, dist } from './piece.js';
import { G } from './world.js';
import { Defs } from './defs.js';
import { STRATS, ZONES, LIKES, strat_ok, strats_for, zones_of } from './strategy.js';
import { SEA_STRATS, sea_plan, sea_check, age_of_fleet, strats_at_sea } from './sea.js';
import { role_of, row_of, SPECIAL } from './units.js';
import { FORTPLAN } from './atlas.js';
import { Commander } from './commander.js';
import { works_of, of_place, is_work, has_ways } from './walls.js';
import { town_of } from './towns.js';
import { known } from './war.js';
import { GROUNDS, men_need } from './siege.js';
import { lands } from './siege_late.js';
import { kingdom_of } from './power/kingdoms.js';
import * as Members from './council/members.js';
import * as Intel from './intel.js';

const DAY = Defs.CITY.day,
  KEEP = 40, // targets remembered
  AGAIN = 12 * DAY, // so long a plan that failed is not tried again unchanged
  MORE = 1.25, // unless they are this much stronger
  LEAVE = { you: 0.35, storm: 0.3 },
  SEEN = 0.45, // share of his men that shows a role is what he is about
  sum = (u) => Object.values(u || {}).reduce((a, n) => a + (n > 0 ? n : 0), 0),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  is_hero = (k) => k.startsWith('hero_'),
  soldiers = (u) => Object.keys(u || {}).filter((k) => u[k] > 0 && role_of(k) && !is_hero(k)),
  no = (why) => ({ ok: false, why });
export const shares = (u) => {
  const out = {},
    all = soldiers(u),
    n = all.reduce((a, k) => a + u[k], 0) || 1;
  for (const k of all) out[role_of(k)] = (out[role_of(k)] || 0) + u[k] / n;
  return out;
};
const worth = (u) => soldiers(u).reduce((a, k) => a + u[k] * (row_of(k)?.price || 10), 0);
// 0 to 1, the same for the same words: a general may be wrong, but not differently every time he is asked
function toss(...x) {
  let h = 2166136261;
  for (const ch of x.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- the ways in
const DIRS = ['south', 'southeast', 'east', 'northeast', 'north', 'northwest', 'west', 'southwest'],
  WET = new Set([G.RIVER, G.MOAT, G.SEA]),
  WAY_AT = { back: 2, cliff: 2, far: 2, rafts: 2, ford: 1, goats: 1, beach: 1, stairs: 1, mill: 1 }, // ways without a gate: 2 = behind, 1 = at the side
  tools = { men: 40, axe: 18, ram: 1, ladder: 3.4, ladders: 3, tower: 1, thrower: 1, fill: 1 },
  mind = {
    b: {
      men_on: () => 0,
      soft: (q, how) =>
        q.kind === 'wall'
          ? Defs.WALL[q.mat][how]
          : q.kind === 'gate'
            ? { axe: 0.16, ram: 1, stone: 0.8 }[how]
            : q.kind === 'tower'
              ? (how === 'axe' ? 0.06 : 1) * Defs.TOWER[q.shape].blunt
              : 1,
    },
  },
  price = (q) => Math.min(...['axe', 'ram', 'ladder', 'thrower'].map((f) => Commander.prototype.price.call(mind, q, f, tools)));
// The pieces of a place, also of one nobody has touched yet, where they are only worked out (towns.js): their ids are below 0.
const standing = (c, pl) => {
  const L = [...of_place(c.land, pl.id)].filter((q) => q.place === pl.id && !q.dead);
  return c.land.earth && !pl.town && pl.id !== 'home' && !L.some(is_work) ? town_of(c, pl).pieces : L;
};
const memo = new WeakMap(); // campaign -> {rev, at}: a shortcut, never saved
export function fronts(c, pl, side = 'you') {
  if (!pl?.p) return [];
  let M = memo.get(c);
  if (!M || M.rev !== c.land.plan_rev) memo.set(c, (M = { rev: c.land.plan_rev, at: new Map() }));
  let L = M.at.get(pl.id);
  if (!L) M.at.set(pl.id, (L = find_fronts(c, pl)));
  const known = side === pl.owner || Intel.intel_of(c, side, pl.id)?.lvl > 1 || (Intel.STUB === 1 && side !== 'you') || seen_by_you(c, side, pl);
  return L.map((f) => ({ ...f, known, ...(known ? null : { towers: 0, guns: 0 }) }));
}
const seen_by_you = (c, side, pl) => side === 'you' && !!known(c, pl)?.sure;
function find_fronts(c, pl) {
  const land = c.land,
    all = standing(c, pl).filter(is_work),
    towers = all.filter((q) => q.kind === 'tower'),
    out = [],
    at = (q) => Math.atan2(q.x - pl.p.x, q.y - pl.p.y),
    wet = (p) => WET.has(land.ground_at?.(p)),
    turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const put = (q, a) => {
    const f = V(Math.sin(a), Math.cos(a)),
      near = towers.filter((t) => Math.abs(t.p.x - q.p.x) < 15 && dist(t.p, q.p) < 15),
      ground = [2, 3, 4, 5, 6].map((k) => V(q.p.x + f.x * (q.d / 2 + k), q.p.y + f.y * (q.d / 2 + k))),
      deep = ground.filter(wet).length,
      marsh = ground.some((p) => land.ground_at?.(p) === G.MARSH);
    out.push({
      ...{ id: '', p: V(q.p.x + f.x * (q.d / 2 + 3), q.p.y + f.y * (q.d / 2 + 3)), face: a, piece: q.id, words: '', need: null },
      ...{ wall: q.kind === 'wall' ? q.mat : q.kind, h: q.h || 0, hp: q.dead ? 0 : q.hp, gate: q.kind === 'gate', towers: near.length },
      ...{ water: deep > 0, marsh, guns: near.filter((t) => t.arm && t.arm !== 'archers').length },
      cost: Math.round(price(q) + deep * 9 + (marsh ? 10 : 0) + near.length * 7),
    });
  };
  if (all.length < 4) {
    // no walls to speak of: they walk up from where their road ends, or from any side
    const q = land.places?.get(pl.id)?.at || pl.p,
      a = dist(q, pl.p) > 1 ? at(q) : 0;
    for (const [k, w] of [
      [0, 'Straight up the road'],
      [2.1, 'Around one side'],
      [-2.1, 'Around the other side'],
    ])
      out.push({
        ...{ id: '', p: V(pl.p.x + Math.sin(a + k) * 14, pl.p.y + Math.cos(a + k) * 14), face: a + k, piece: 0, words: w, need: null },
        ...{ wall: '', h: 0, gate: false, towers: 0, water: false, marsh: false, guns: 0, cost: 5, hard: 1 },
      });
    return out.map((f, i) => ({ ...f, id: 'f' + (i + 1) }));
  }
  // the outer ring: of everything in one direction the farthest
  const rim = new Map();
  for (const q of all) {
    const k = Math.round(at(q.p) / (Math.PI / 12)),
      d = dist(q.p, pl.p);
    rim.set(k, Math.max(rim.get(k) || 0, d));
  }
  const outer = (q) => dist(q.p, pl.p) > (rim.get(Math.round(at(q.p) / (Math.PI / 12))) || 0) - 5;
  // where the wall is down already one walks in: no piece to break, one way for each hole
  const holes = [];
  for (const q of of_place(c.land, pl.id)) {
    if (q.place !== pl.id || !q.dead || !['wall', 'gate'].includes(q.kind) || !outer(q)) continue;
    if (holes.some((f) => dist(f.p, q.p) < 14)) continue;
    put(q, at(q.p));
    Object.assign(out.at(-1), { piece: 0, wall: 'gap', h: 0, gate: false });
    out.at(-1).cost = 4 + out.at(-1).towers * 3;
    holes.push(out.pop());
  }
  for (const q of all) if (q.kind === 'gate' && outer(q)) put(q, at(q.p));
  const gates = out.splice(0).sort((a, b) => a.cost - b.cost),
    walls = new Map();
  for (const q of all) {
    if (q.kind !== 'wall' || !outer(q)) continue;
    const k = Math.round(at(q.p) / (Math.PI / 4)) & 7;
    put(q, at(q.p));
    const f = out.pop();
    if (!walls.has(k) || f.cost < walls.get(k).cost) walls.set(k, f);
  }
  const L = holes.sort((a, b) => a.cost - b.cost).slice(0, 2).concat(gates.slice(0, 3));
  for (const f of [...walls.values()].sort((a, b) => a.cost - b.cost || Math.abs(a.piece) - Math.abs(b.piece)))
    if (L.length < 5 && L.every((o) => dist(o.p, f.p) > 11)) L.push(f);
  // words: what the ground plan calls it, else what one sees
  const spot = land.places?.get(pl.id),
    P = FORTPLAN[spot?.plan],
    line = land.wall_of?.(pl.id),
    front = line ? line.front : L[0]?.face || 0,
    left = P ? P.ways.slice() : [],
    taken = (id) => {
      const i = left.findIndex((w) => w[0] === id);
      return i < 0 ? null : left.splice(i, 1)[0];
    };
  for (const f of L) {
    let w = null;
    const g = f.gate && line?.gates.find((x) => dist(x, f.p) < 9);
    if (g) w = taken(g.name);
    else if (f.gate && !line) w = left.length && !WAY_AT[left[0][0]] ? left.shift() : null;
    if (!w && !f.gate) {
      const o = turn(f.face, front),
        id = left.find((x) => WAY_AT[x[0]] === (o > 1.9 ? 2 : o > 0.8 ? 1 : 0))?.[0];
      w = id ? taken(id) : null;
    }
    const place = DIRS[Math.round(((f.face + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
    if (f.wall === 'gap') {
      f.words = `Through the breach in the ${place}`;
      f.need = null;
      f.hard = 1;
      continue;
    }
    f.words = w
      ? w[2]
      : f.gate
        ? `The ${place} gate`
        : `The ${f.h < 2.2 ? 'low ' : f.h > 3 ? 'high ' : ''}${f.wall === 'wood' ? 'wood' : 'stone'} wall in the ${place}${f.water ? ', behind water' : ''}`;
    f.need = w?.[3] || null;
    f.hard = w ? w[1] : clamp(Math.round(f.cost / 22), 1, 5);
  }
  return L.map((f, i) => ({ ...f, id: 'f' + (i + 1) }));
}

// ---------------------------------------------------------------- who asks, and about whom
const find = (c, t) => (t && typeof t === 'object' ? t : c.places.get(t) || c.armies.get(t) || null);
const near_army = (c, p, owner, r) => [...c.armies.values()].filter((a) => a.owner === owner && dist(a.p, p) < r);
// Everything a general weighs: {owner, units, engines, hero, age, foe: {owner, units, sure}, pl, night, wood, hill, fire, keep, friends}
export function sight_of(c, who, target, kind) {
  const t = find(c, target),
    pl = t?.kind ? t : null,
    a = typeof who === 'object' ? who : c.armies.get(who),
    owner = a ? a.owner || 'you' : who,
    me = { owner, units: {}, engines: {}, hero: '' };
  const add = (x) => {
    const u = x.kind ? x.garrison : x.units;
    for (const k in u || {}) if (u[k] > 0) me.units[k] = (me.units[k] || 0) + u[k];
    for (const k in x.engines || {}) if (x.engines[k] > 0) me.engines[k] = (me.engines[k] || 0) + x.engines[k];
    me.hero ||= (typeof x.hero === 'string' ? x.hero : x.hero?.id) || '';
  };
  if (a?.kind) {
    add(a);
    if (c.levy_of) me.units.spear = (me.units.spear || 0) + c.levy_of(a);
  } else if (a) add(a);
  else if (kind === 'hold' && pl) {
    add(pl);
    if (c.levy_of) me.units.spear = (me.units.spear || 0) + c.levy_of(pl);
  } else if (t) {
    const L = [...c.armies.values()].filter((x) => x.owner === owner && !x.sea);
    let go = L.filter((x) => x.order?.place && x.order.place === t.id);
    if (!go.length) go = L.filter((x) => dist(x.p, t.p) < 40 && x !== t);
    go.forEach(add);
  }
  // whom he will meet
  const foe = { owner: '', units: {}, engines: {}, sure: true, hidden: false };
  if (a?.foe) Object.assign(foe, { owner: a.foe.owner || '', units: a.foe.units || {}, engines: a.foe.engines || {} });
  else if (t && kind !== 'hold') {
    foe.owner = t.owner || '';
    foe.units = { ...(t.kind ? t.garrison : t.units) };
    foe.engines = t.engines || {};
    if (t.kind && c.levy_of) foe.units.spear = (foe.units.spear || 0) + c.levy_of(t);
    const K = owner === 'you' && !c.full ? known(c, t) : null,
      I = c.full ? Intel.intel_of(c, owner, t) : null;
    foe.sure = K ? K.sure : !I || I.lvl > 1;
    if (I) foe.units = I.units;
    else if (!foe.sure) foe.units = guessed(c, foe.owner, K ? K.n : Math.round(sum(foe.units) / 10) * 10);
  } else if (kind === 'hold' && pl) {
    const by = pl.siege
      ? [c.armies.get(pl.siege.army)]
      : [...c.armies.values()].filter((x) => x.order?.place === pl.id && x.owner !== owner && dist(x.p, pl.p) < 90);
    for (const x of by.filter(Boolean)) {
      foe.owner ||= x.owner;
      for (const k in x.units) foe.units[k] = (foe.units[k] || 0) + x.units[k];
      for (const k in x.engines || {}) foe.engines[k] = (foe.engines[k] || 0) + x.engines[k];
    }
  }
  const p = a?.p && kind !== 'storm' ? a.p : t?.p || V(0, 0),
    S = shares(me.units);
  const o = {
    ...me,
    age: c.age_of?.(owner) || 1,
    foe,
    pl,
    t,
    kind,
    p,
    roles: S,
    theirs: shares(foe.units),
    n: sum(me.units),
    night: a?.night ?? !!c.night,
    sat: c.air?.sats?.length > 0,
  };
  o.wood = kind === 'storm' || kind === 'hold' ? false : wood_near(c, p);
  o.hill = kind === 'field' ? up(c, p, t?.p || p) : 0;
  if (kind === 'storm' && pl && c.full && o.age < 4) {
    const W = fronts(c, pl, o.owner).map((f) => f.hp ?? 0);
    o.wall = Math.min(...W, Infinity);
    o.walled = W.some((h) => h > 0);
  }
  if (kind === 'storm' && pl) o.dig = GROUNDS[c.land.places?.get(pl.id)?.plan]?.mine;
  if (kind === 'hold' && pl) {
    const L = standing(c, pl);
    o.fire = L.some((q) => q.kind === 'trap' && ['oil', 'ditch'].includes(q.sub));
    o.keep = L.some((q) => q.kind === 'keep') && L.filter((q) => q.kind === 'tower').length > 1;
    o.friends = near_army(c, pl.p, owner, 130).some((x) => dist(x.p, pl.p) > pl.rim + 14);
  }
  return o;
}
// What is not known is taken from what this kingdom is known for.
function guessed(c, owner, n) {
  const m = kingdom_of(c, owner).mix || {},
    use = sum(m) ? m : { line: 3, shot: 2 },
    all = sum(use),
    u = {};
  for (const r in use) {
    const k = OLD[r] || 'spear';
    u[k] = (u[k] || 0) + Math.max(1, Math.round((n * use[r]) / all));
  }
  return u;
}
const OLD = {
  line: 'spear',
  shot: 'archer',
  assault: 'swords',
  shock: 'knight',
  hunter: 'pike',
  pierce: 'crossbow',
  raider: 'rider',
  scout: 'scout',
  engineer: 'sapper',
};
function wood_near(c, p) {
  if (!c.land.trees_near) return false;
  let n = 0;
  for (const q of c.land.trees_near(p, 32)) if (dist(q, p) > 8 && dist(q, p) < 32 && ++n >= 24) return true;
  return false;
}
const up = (c, p, q) => (c.land.height && dist(p, q) > 1 ? clamp((c.land.height(p) - c.land.height(q)) / 3, -1, 1) : 0);

// '' = these men can do it, else what is missing
const lacks = (o, id) => old_words(lacks_plain(o, id), o.age || 1);
// What one stone thrower, cannon or howitzer takes off a wall while a storm lasts: played before three castles, about 0.45 a second
const ONE_GUN = 200;
function lacks_plain(o, id) {
  const R = o.roles,
    E = o.engines,
    n = (r) => Math.round((R[r] || 0) * o.n), // whole men: 1 / 49 * 49 is less than 1
    ladders = (E.ladder || 0) + (E.long_ladder || 0),
    horse = n('shock') + n('raider');
  switch (id) {
    case 'anvil':
    case 'wings':
      return horse < Math.max(4, o.n * 0.08) ? 'You have too few riders for that.' : '';
    case 'trap':
      return horse + n('assault') < Math.max(4, o.n * 0.12) ? 'You need riders or swordsmen to close on them.' : '';
    case 'shoot':
      return n('shot') + n('pierce') + n('gun') < o.n * 0.25 ? 'You have too few men who shoot.' : '';
    case 'wait':
      return !o.wood ? 'There are no woods to hide in.' : '';
    case 'split':
      return n('shock') + n('assault') < Math.max(5, o.n * 0.12) ? 'You need knights or swordsmen for the wedge.' : '';
    case 'volley':
      return n('line') + n('shot') < o.n * 0.35 ? 'You have too few men with guns.' : '';
    case 'creep':
      return n('gun') < 2 ? 'You have no guns.' : '';
    case 'depth':
      return o.n < 20 ? 'You have too few men for two lines.' : '';
    case 'through':
      return n('shock') < 3 ? 'You have no tanks.' : '';
    case 'drop':
    case 'inside':
      return !Object.keys(o.units).some((k) => o.units[k] > 0 && lands(row_of(k))) ? 'You have nobody who can land from the air.' : '';
    case 'ladders':
      return ladders + (E.tower || 0) < 2 ? 'That takes two ladders or towers.' : '';
    case 'night':
      return !o.night ? 'Only for a fight that starts at night.' : !n('scout') ? 'You need a scout to lead them.' : !ladders ? 'You have no ladders.' : '';
    case 'feint':
      return o.n < 30 ? 'You have too few men to split.' : '';
    case 'breach':
    case 'blast': {
      const guns = n('gun') + n('siege') + (E.thrower || 0),
        need = o.wall < Infinity ? Math.ceil(o.wall / ONE_GUN) : 1;
      if (!guns) return 'You have nothing that breaks a wall from far off.';
      return guns < need ? `Their weakest wall takes ${need} guns or stone throwers in one storm. You have ${guns}.` : '';
    }
    case 'mine':
      if (o.dig === 0) return 'Nobody can dig here: rock or water.';
      return n('engineer') < 10 ? 'That takes ten men who can dig.' : ''; // fewer are not through before the hour of the storm
    case 'dome':
      return n('siege') < 1 ? 'You have no gravity ram.' : '';
    case 'skyfall':
      return o.sat ? '' : 'You have no strike satellite.';
    case 'burn':
      return o.fire ? '' : 'You have no oil and no fire ditch.';
    case 'second':
      return o.keep ? '' : 'There is no inner wall to go back to.';
    case 'relief':
      return o.friends ? '' : 'No friends are near.';
    case 'sally':
      return horse + n('assault') + n('line') < 10 ? 'You have too few men to go out.' : '';
  }
  return '';
}
export const plan_can = (c, who, target, kind) => {
  if (kind === 'sea') {
    const u = sight_of(c, who, target, kind).units,
      can = strats_at_sea(age_of_fleet(u), u);
    return Object.keys(SEA_STRATS)
      .filter((id) => SEA_STRATS[id].from <= age_of_fleet(u) && SEA_STRATS[id].to >= age_of_fleet(u))
      .map((strat) => ({ strat, why: can.includes(strat) ? '' : 'You have no ships for that.' }));
  }
  const o = sight_of(c, who, target, kind);
  return strats_for(kind, o.age).map((strat) => ({ strat, why: lacks(o, strat) }));
};

// ---------------------------------------------------------------- choosing
// What he expects of the other side: {strategy: how sure}
function expects(c, o) {
  const E = {},
    foe = o.foe.owner;
  if (foe === 'you') {
    const s = c.lords.get(o.owner)?.saw;
    if (s?.strat) E[s.strat] = s.n > 1 ? 1.6 : 0.4;
  } else {
    const seen = o.t && Intel.intel_of(c, o.owner, o.t.id);
    if (seen?.lvl > 3 && seen.strat) return { [seen.strat]: 1.6 };
    const L = LIKES[style_of(c, foe)] || {};
    for (const k in L) E[k] = L[k] * 0.6;
    // who has counted the men behind the walls can tell which defence suits them
    if (o.kind === 'storm' && seen?.lvl > 1 && c.full) {
      let best = '',
        most = 0;
      for (const id of strats_for('hold', o.age)) {
        let v = 0;
        for (const r in STRATS[id].use) v += STRATS[id].use[r] * (o.theirs[r] || 0);
        if (!STRATS[id].quiet && v > most + 1e-9) [best, most] = [id, v];
      }
      if (best) E[best] = (E[best] || 0) + 0.8;
    }
  }
  return E;
}
const style_of = (c, owner) => kingdom_of(c, owner).style?.from || (LIKES[owner] ? owner : '');
// Where he lost not long ago, and how. {t, strat, front, units, why, n} or null
export function tried(c, owner, target) {
  const x = owner === 'you' ? c.tried?.[target] : c.lords.get(owner)?.tried?.[target];
  return x && c.t - x.t < AGAIN ? x : null;
}
export const same_again = (T, plan, units) =>
  !!T && T.strat === plan.strat && (plan.front?.[0] || '') === (T.front?.[0] || '') && worth(units) < T.pw * MORE;

// What a ground plan is weak and strong against (atlas.js), as our strategies call it.
const FITS = {
  mine: ['mine'],
  guns: ['breach', 'blast'],
  ram: ['gate'],
  storm: ['gate', 'ladders'],
  ladders: ['ladders', 'night'],
  night: ['night'],
  climb: ['night', 'feint'],
  split: ['feint', 'ladders'],
};
// What 115 storms of ages 1 to 3 said in which one plan won and another lost, the same men before the same walls: by itself, and by who stands inside (share, at most SEEN).
// One hard blow is the best first thought; against horsemen all the more, for they ride down small groups; against swordsmen noise at one side. By the general's old
// score alone he chose the winner in half of them, like a coin, so it counts half. Trial fights know more than any table: planning page and attack page make them.
const AT_WALLS = {
  gate: { by: 0.6, shock: 1, raider: 1 },
  ladders: { by: 0.1, shot: 0.6, pierce: -1, shock: -0.8 },
  feint: { by: 1, assault: 1.6, raider: -1.5, shock: -0.5, pierce: 0.4 }, // a part of it only takes back what is taken off below
  breach: { by: 0, shot: 1, shock: -0.6, raider: -0.6 },
};
function at_walls(o, id) {
  const A = AT_WALLS[id];
  let v = A?.by || 0;
  for (const r in A) if (r !== 'by') v += A[r] * Math.min(o.theirs[r] || 0, SEEN);
  return v;
}
function weigh(c, o, skill) {
  const E = expects(c, o),
    like = LIKES[style_of(c, o.owner)] || {},
    T = tried(c, o.owner, o.t?.id),
    fort = o.kind === 'storm' ? FORTPLAN[c.land.places?.get(o.pl?.id)?.plan] : null,
    out = [];
  for (const id of strats_for(o.kind, o.age)) {
    const S = STRATS[id];
    if (S.quiet || lacks(o, id)) continue;
    let v = 0;
    for (const r in S.use) v += S.use[r] * (o.roles[r] || 0);
    for (const e in o.engines) if (['thrower', 'ram', 'tower'].includes(e) && S.use.siege) v += Math.min(3, o.engines[e]) * 0.12 * S.use.siege;
    for (const r in S.vs) v += S.vs[r] * Math.min(o.theirs[r] || 0, SEEN);
    if (S.like.wood && o.wood) v += S.like.wood * 0.5;
    if (S.like.hill) v += S.like.hill * o.hill;
    if (S.like.night && o.night) v += S.like.night * 0.5;
    for (const e in E) v += E[e] * ((S.beats.includes(e) ? 0.6 : 0) - (STRATS[e]?.beats.includes(id) ? 0.6 : 0));
    v += (like[id] || 0) * 0.5;
    if (fort) v += (FITS[fort.best]?.includes(id) ? 0.4 : 0) - (FITS[fort.bad]?.includes(id) ? 0.4 : 0);
    if (id === 'gate' && o.age === 3 && o.pl?.siege?.own?.ice?.ready) v += 3; // riflemen shoot whoever climbs or trickles in; over the ice all go at the door together
    if (T?.strat === id) v -= 3;
    if (id === 'feint' && o.kind === 'storm' && o.age < 4) v -= 0.6; // two small storms one after the other: played, it won 28 of 42 where one hard blow won 37
    v += (0.5 * (10 - skill) * (toss(o.owner, o.t?.id, T?.strat || '', id) - 0.5)) / 9; // his own taste; it changes when he was beaten, not with the day: what was forecast is what happens
    if (o.walled && T?.strat !== id && !(id === 'gate' && v > 2.5)) v = 0.5 * v + at_walls(o, id);
    out.push({ strat: id, score: Math.round(v * 1000) / 1000 });
  }
  if (!out.length) out.push({ strat: { storm: 'gate', hold: 'walls' }[o.kind] || 'press', score: 0 });
  return out.sort((a, b) => b.score - a.score || (a.strat < b.strat ? -1 : 1));
}
// Ways in for a strategy: easy ones first; where he was beaten off comes last.
function ways_for(c, o, id, want) {
  if (o.kind !== 'storm' && o.kind !== 'hold') return [];
  const L = o.pl ? fronts(c, o.pl, o.owner) : [];
  if (want?.length) return want.map((q) => L.find((f) => f.id === q)).filter(Boolean);
  const T = tried(c, o.owner, o.pl?.id),
    ram = (o.engines.ram || 0) > 0,
    bars = { ships: true, half: true, open: true },
    v = (f) =>
      f.cost +
      (id === 'gate' ? (f.gate ? -40 : 0) : id === 'ladders' || id === 'night' ? (f.gate ? 25 : 0) + f.h * 4 : !ram && f.gate ? 14 : 0) +
      (f.need && Object.keys(f.need).some((k) => bars[k] || (k === 'night' && !o.night) || (k === 'season' && c.season !== 3)) ? 60 : 0) +
      (T && T.front?.[0] === f.id ? 30 : 0);
  L.sort((a, b) => v(a) - v(b) || (a.id < b.id ? -1 : 1));
  return L.slice(0, o.kind === 'hold' ? 3 : 2);
}
// A storm that names no way in, or one that is not there any more, looks for itself: through a hole, else the ram to a gate, else ladders to the lowest wall
function own_choice(L, engines, night) {
  const v = (f) => (f.wall === 'gap' ? -200 : engines.ram > 0 && f.gate ? -100 : f.gate ? 30 : f.h * 10) + f.cost / 10 + (f.need && !(f.need.night && night) ? 60 : 0);
  return [...L].sort((a, b) => v(a) - v(b) || (a.id < b.id ? -1 : 1)).slice(0, 2).map((f) => f.id);
}
const as_way = (f) => ({ id: f.id, piece: f.piece, x: Math.round(f.p.x * 10) / 10, y: Math.round(f.p.y * 10) / 10 });

// Who stands where when nobody has said anything: the rows of the strategy, shared out evenly.
const LEAST = 4; // men in a zone, unless a kind has fewer altogether
function deal(n, zones) {
  const Z = zones.slice(0, Math.max(1, Math.floor(n / LEAST))),
    each = new Map();
  Z.forEach((z, i) => each.set(z, (each.get(z) || 0) + Math.floor(n / Z.length) + (i < n % Z.length ? 1 : 0)));
  return [...each].filter((x) => x[1] > 0);
}
function lay(id, units) {
  const S = STRATS[id],
    put = [];
  for (const k of soldiers(units)) {
    const r = role_of(k);
    for (const [z, n] of deal(units[k], S.put[r] || ['RS'])) put.push({ z, k, n, form: S.form[r] || '' });
  }
  return put;
}
function make(c, o, id, by, how = {}) {
  const W = ways_for(c, o, id, how.front);
  return {
    ...{ v: 1, kind: o.kind, strat: id, put: lay(id, o.units), front: W.map((f) => f.id), hero: STRATS[id].hero || '' },
    ...{
      leave: o.owner === 'you' ? (o.kind === 'storm' ? LEAVE.storm : LEAVE.you) : Math.min(0.5, kingdom_of(c, o.owner).style?.leave ?? 0.3),
      ask: true,
      sup: [],
      by,
    },
    ...{ to: o.t?.id ?? '', ways: W.map(as_way) },
  };
}
const by_of = (owner) => (owner === 'you' ? 'general' : 'rival');
export function plan_best(c, who, target, kind, skill = 3, n = 3) {
  const o = sight_of(c, who, target, kind);
  if (kind === 'sea') {
    const first = at_sea(c, o, skill);
    return [first.strat, ...strats_at_sea(age_of_fleet(o.units), o.units).filter((s) => s !== first.strat)]
      .slice(0, n)
      .map((strat, i) => ({ strat, score: -i, plan: at_sea(c, o, skill, strat) }));
  }
  return weigh(c, o, skill)
    .slice(0, n)
    .map((x) => ({ ...x, plan: make(c, o, x.strat, by_of(o.owner)) }));
}
function at_sea(c, o, skill, strat = '') {
  const s = o.owner !== 'you' && o.foe.owner === 'you' ? c.lords.get(o.owner)?.saw : null,
    p = sea_plan(o.units, o.foe.units, {
      strat,
      saw: SEA_STRATS[s?.strat] ? s.strat : '',
      skill,
      by: by_of(o.owner),
      dice: () => toss(o.owner, o.t?.id),
    });
  return { ...p, to: o.t?.id ?? '', ways: [] };
}
export function plan_auto(c, who, target, kind, skill = 3, how = {}) {
  const o = sight_of(c, who, target, kind);
  if (!soldiers(o.units).length && kind !== 'sea') return null;
  if (kind === 'sea') return sum(o.units) ? at_sea(c, o, skill, how.strat) : null;
  const id = how.strat && strat_ok(how.strat, o.age, kind) ? how.strat : weigh(c, o, skill)[0].strat;
  return make(c, o, id, by_of(o.owner), how);
}
const general = (c, owner) =>
  owner === 'you' && Members.STUB !== 1 ? Members.skill_of(c, c.council?.seat?.war || '', 'war') || 3 : c.lords.get(owner)?.skill || 5;
export const plan_new = (c, who, target, kind) => {
  const a = typeof who === 'object' ? who : c.armies.get(who);
  return plan_auto(c, who, target, kind, general(c, a ? a.owner || 'you' : who));
};
export function plan_open(c, op) {
  if (!op) return null;
  const kind = op.kind === 'landing' ? 'land' : op.kind === 'blockade' ? 'sea' : c.places.get(op.to) && op.way !== 'relief' ? 'storm' : 'field',
    who = { owner: op.by, units: { ...op.units }, engines: { ...op.engines }, hero: op.hero || '' };
  if (!sum(who.units))
    for (const id of op.armies || []) {
      const a = c.armies.get(id);
      for (const k in a?.units || {}) who.units[k] = (who.units[k] || 0) + a.units[k];
      for (const k in a?.engines || {}) who.engines[k] = Math.max(who.engines[k] || 0, a.engines[k]);
      who.p ||= a?.p;
      who.hero ||= a?.hero || '';
    }
  if (op.battle?.kind === kind) op.battle = plan_fix(c, op.battle, who.units);
  else op.battle = plan_new(c, who, op.to, kind);
  return op.battle;
}

// ---------------------------------------------------------------- fitting
// Keeps who stood where by shares: new men of a kind go where that kind stood, else where men of the same job stood, else where the strategy puts them.
export function plan_fix(c, plan, units) {
  if (!plan) return null;
  const out = { ...plan, put: [], front: [...(plan.front || [])], sup: [...(plan.sup || [])], ways: [...(plan.ways || [])] };
  if (plan.kind === 'sea') return fix_sea(plan, units, out);
  const S = STRATS[plan.strat],
    ok = new Set(zones_of(plan.kind)),
    rows = (plan.put || []).filter((q) => ok.has(q.z) && q.n > 0);
  for (const k of soldiers(units)) {
    const r = role_of(k);
    let from = rows.filter((q) => q.k === k);
    if (!from.length) from = rows.filter((q) => role_of(q.k) === r);
    if (!from.length) {
      for (const [z, n] of deal(
        units[k],
        (S?.put[r] || ['RS']).filter((z) => ok.has(z)),
      ))
        out.put.push({ z, k, n, form: S?.form[r] || '' });
      continue;
    }
    const at = new Map();
    for (const q of from) {
      const x = at.get(q.z) || { n: 0, form: q.form || '' };
      x.n += q.n;
      at.set(q.z, x);
    }
    share(
      units[k],
      [...at].map(([z, x]) => ({ z, k, n: x.n, form: x.form })),
    ).forEach((q) => out.put.push(q));
  }
  const pl = c?.places?.get(plan.to);
  if (pl && (plan.kind === 'storm' || plan.kind === 'hold')) {
    const L = fronts(c, pl, pl.owner),
      W = out.front.map((id) => L.find((f) => f.id === id)).filter(Boolean);
    if (!W.length) W.push(...[...L].sort((a, b) => a.cost - b.cost).slice(0, plan.kind === 'hold' ? 3 : 2)); // the walls have changed since
    out.front = W.map((f) => f.id);
    out.ways = W.map(as_way);
  }
  return out;
}
// n men in the proportions of the rows, whole men, the largest rest first
function share(n, rows) {
  const all = rows.reduce((a, q) => a + q.n, 0),
    out = rows.map((q) => ({ ...q, n: Math.floor((q.n * n) / all), rest: ((q.n * n) / all) % 1 }));
  let left = n - out.reduce((a, q) => a + q.n, 0);
  for (const q of [...out].sort((a, b) => b.rest - a.rest)) if (left-- > 0) q.n++;
  return out.filter((q) => q.n > 0).map(({ rest, ...q }) => q);
}
function fix_sea(plan, units, out) {
  const base = sea_plan(units, {}, { strat: plan.strat, leave: plan.leave, by: plan.by });
  for (const k in units) {
    if (!(units[k] > 0)) continue;
    const from = (plan.put || []).filter((q) => q.k === k && q.n > 0);
    out.put.push(...(from.length ? share(units[k], from) : base.put.filter((q) => q.k === k)));
  }
  if (!SEA_STRATS[plan.strat]) out.strat = base.strat;
  return out;
}
// Only what the battle reads. The hero gets a row of his own, so that he stands where the plan says.
export function plan_side(plan) {
  if (!plan) return null;
  const { v, kind, strat, put, hero, leave, ask, sup, by, ways, script } = plan;
  return {
    v,
    kind,
    strat,
    put: put.map((q) => ({ ...q })),
    hero,
    leave,
    ask,
    sup: sup || [],
    by,
    ways: (ways || []).map((w) => ({ ...w })),
    ...(script && { script }),
  };
}
// The plan somebody made for this fight: yours, that of the army, of the attack it belongs to or of the place. null: the general makes one
export function given_plan(c, f, s) {
  const kind = f.kind === 'storm' ? (s ? 'storm' : 'hold') : f.kind === 'sea' ? 'sea' : 'field',
    owner = f.owner[s],
    target = f.kind === 'storm' ? f.place : f.a[1 - s][0],
    // the fight on a beach is one in the open: a plan for a landing at this place is meant for it
    fits = (p) =>
      p && !STRATS[p.strat]?.quiet && (p.kind === kind ? kind === 'field' || !p.to || p.to === target : p.kind === 'land' && kind === 'field' && p.to === f.place) ? p : null,
    mine = f.a[s].map((id) => c.armies.get(id)).filter(Boolean),
    op = c.ops?.find((o) => !o.result && o.by === owner && o.to === f.place && o.armies?.some((id) => f.a[s].includes(id)));
  return (
    (owner === 'you' && fits(f.wait?.plan)) || mine.map((a) => fits(a.plan)).find(Boolean) || fits(op?.battle) || (kind === 'hold' && fits(c.places.get(f.place)?.plan)) || null
  );
}
// The plan of side s when fight f begins: the one you gave, that of the army, of the attack it belongs to or of the place, else what its general makes of it.
export function plan_for(c, f, s, side, foe) {
  const kind = f.kind === 'storm' ? (s ? 'storm' : 'hold') : f.kind === 'sea' ? 'sea' : 'field',
    owner = f.owner[s],
    target = f.kind === 'storm' ? f.place : f.a[1 - s][0],
    mine = f.a[s].map((id) => c.armies.get(id)).filter(Boolean);
  const units = { ...side.units };
  let plan = given_plan(c, f, s);
  if (!plan) {
    const who = {
      owner,
      units,
      engines: side.engines || {},
      hero: side.hero,
      p: mine[0]?.p,
      night: !!c.night,
      foe: { owner: foe.owner, units: foe.units, engines: foe.engines },
    };
    // a strategy that a spy of the other side has read is kept: what he told them is what they meet. Not with you: your page has shown you the plan of all who go,
    // and a spy may have read an old one of a few of them, made for another town
    const strat = side.strat || (c.full && owner !== 'you' ? Intel.told(c, owner, kind === 'hold' ? [f.place] : f.a[s]) : '');
    plan = plan_auto(c, who, target || c.places.get(f.place), kind, side.skill ?? general(c, owner), strat ? { strat } : {});
    const l = c.lords.get(owner),
      w = l?.saw;
    if (plan && foe.owner === 'you' && w?.n > 1 && w.strat && !w.said && STRATS[plan.strat]?.beats.includes(w.strat)) {
      w.said = true;
      c.tell(
        'lords',
        `${l.name} has seen "${STRATS[w.strat].name}" from you ${w.n > 2 ? 'often' : 'twice'}. This time there is an answer to it.`,
        f.p,
      );
    }
  } else {
    const pl = kind === 'storm' && c.places.get(f.place);
    if (pl) {
      const L = fronts(c, pl, owner);
      if (!plan.front?.some((id) => L.some((w) => w.id === id))) plan = { ...plan, front: own_choice(L, side.engines || {}, !!c.night) };
    }
    plan = plan_fix(c, plan.to || !f.place ? plan : { ...plan, to: f.place }, units);
  }
  if (!plan) return null;
  if (kind !== 'sea') {
    const z = zones_of(kind).includes(plan.hero) ? plan.hero : 'RS';
    for (const k in units) if (is_hero(k) && units[k] > 0) plan.put.push({ z, k, n: 1, form: '' });
    const h = hero_fig(typeof side.hero === 'string' ? side.hero : side.hero?.id);
    if (h && !units['hero_' + h]) plan.put.push({ z, k: 'hero_' + h, n: 1, form: '' });
  }
  return plan_side(plan);
}

// ---------------------------------------------------------------- what is wrong with it
export function plan_check(c, plan, who, target) {
  if (!plan) return [{ bad: 100, text: 'There is no plan yet.', fix: plan_new(c, who, target, 'field') }];
  const o = sight_of(c, who, target ?? plan.to, plan.kind);
  if (plan.kind === 'sea') return sea_check(plan, o.units, o.foe.units).map((x) => ({ ...x, fix: null }));
  const out = [],
    S = STRATS[plan.strat],
    put = plan.put || [],
    say = (bad, text, fix = null) => out.push({ bad, text: old_words(text, o.age || 1), fix }),
    at = (zones, ...roles) => put.reduce((a, q) => a + (zones.includes(q.z) && (!roles.length || roles.includes(role_of(q.k))) ? q.n : 0), 0),
    n = (...roles) => at(Object.keys(ZONES), ...roles),
    all = n() || 1,
    move = (ok, z) => ({ ...plan, put: put.map((q) => (ok(q) ? { ...q, z } : q)) }),
    other = (id) => make(c, o, id, plan.by),
    best = () => make(c, o, weigh(c, o, 9)[0].strat, plan.by),
    storm = plan.kind === 'storm',
    names = { archer: 'archers', shot: 'shooters', gun: 'guns' };
  if (!S || !S.kinds.includes(plan.kind)) say(100, 'Choose how to fight.', best());
  else if (!strat_ok(plan.strat, o.age, plan.kind)) say(95, `Your people do not know "${S.name}" yet.`, best());
  else {
    const why = lacks(o, plan.strat);
    if (why) say(85, why, best());
  }
  const have = sum(Object.fromEntries(soldiers(o.units).map((k) => [k, o.units[k]])));
  if (have > 0 && put.some((x) => x.n > 0 && !is_hero(x.k) && put.reduce((a, q) => a + (q.k === x.k ? q.n : 0), 0) > (o.units[x.k] || 0)))
    say(60, 'Some of these men are not there anymore.', plan_fix(c, plan, o.units));
  else if (have > n() + 3) say(40, `${n_many(have - n(), 'man has', 'men have')} no place yet.`, plan_fix(c, plan, o.units));
  const T = tried(c, o.owner, plan.to || o.t?.id);
  if (same_again(T, plan, o.units)) {
    const next = weigh(c, o, 9).find((x) => x.strat !== plan.strat);
    say(80, `This failed here on day ${T.day}${T.why ? `: ${T.why}` : ''}.`, next ? other(next.strat) : null);
  }
  if (plan.kind === 'field' || plan.kind === 'land') {
    const shooters = n('shot', 'pierce', 'gun'),
      front = ['FL', 'FC', 'FR'],
      guards = at(['FL', 'FC', 'FR', 'BL', 'BC', 'BR', 'WL', 'WR'], 'line', 'assault', 'hunter');
    const word =
      names[put.find((q) => names[q.k])?.k] || names[role_of(put.find((q) => ['shot', 'gun'].includes(role_of(q.k)))?.k || '')] || 'shooters';
    if (shooters >= 6 && guards < shooters * 0.25 && n('line', 'assault', 'hunter') > 0)
      say(
        70,
        `Nobody guards your ${word}.`,
        move((q) => ['line', 'hunter'].includes(role_of(q.k)) && q.z === 'RS', 'FC'),
      );
    else if (shooters >= 6 && plan.strat !== 'shoot' && plan.strat !== 'volley' && o.age < 2 && at(front, 'shot', 'pierce') > shooters * 0.5)
      say(
        55,
        `Your ${word} stand before your own line.`,
        move((q) => ['shot', 'pierce'].includes(role_of(q.k)) && front.includes(q.z), 'BC'),
      );
    if (
      at(['WL'], 'line', 'hunter') + at(['WR'], 'line', 'hunter') === 0 &&
      (o.theirs.shock || 0) + (o.theirs.raider || 0) > 0.2 &&
      n('hunter') > 5 &&
      plan.strat === 'hold'
    )
      say(45, 'Their riders can go around you.', {
        ...plan,
        put: put.flatMap((q) => (role_of(q.k) === 'hunter' ? deal(q.n, ['WL', 'WR']).map(([z, m]) => ({ ...q, z, n: m })) : [q])),
      });
    if ((o.theirs.shock || 0) > 0.15 && n('hunter') + n('line') < all * 0.12) say(50, 'Nobody here can stop their horsemen.');
    if (at(front) === 0 && all > 8) say(65, 'Nobody stands in front.', best());
  }
  if (storm && S) {
    const horses = at(['S1', 'S2'], 'shock', 'raider'),
      E = o.engines,
      L = o.pl ? fronts(c, o.pl, o.owner) : [],
      W = (plan.front || []).map((id) => L.find((f) => f.id === id)).filter(Boolean),
      tall = W.find((f) => !f.gate && f.h > 3.4);
    if (horses > 0 && o.age < 4 && W.some((f) => f.piece))
      say(
        75,
        'Horses cannot climb walls.',
        move((q) => ['shock', 'raider'].includes(role_of(q.k)) && q.z !== 'RS', 'RS'),
      );
    if (W.some((f) => f.piece && f.wall !== 'wood') && !sum(E) && !n('gun', 'siege') && !n('engineer'))
      say(78, `You have no ladders, rams or ${o.age < 2 ? 'stone throwers' : 'guns'} for that wall.`);
    if (tall && (E.ladder || 0) > 0 && !E.long_ladder && !E.tower && ['ladders', 'night'].includes(plan.strat))
      say(
        58,
        'That wall is too high for your ladders.',
        W.length < L.length
          ? {
              ...plan,
              front: L.filter((f) => f.h <= 3.4 || f.gate)
                .slice(0, 2)
                .map((f) => f.id),
            }
          : null,
      );
    if (['ladders', 'feint', 'night'].includes(plan.strat) && W.length < 2 && L.length > 1) say(48, 'Choose a second way in.', other(plan.strat));
    const bar = W[0]?.need;
    if (bar?.night && !o.night) say(52, 'That way only works at night.');
    if (bar?.season && c.season !== 3) say(52, 'That way only works in winter.');
    if (bar?.men && at(['S1']) < bar.men) say(52, `That way takes ${n_many(bar.men, 'man', 'men')}.`);
    if (o.pl && W.length && all < 20) say(30, 'These are few men for a storm.');
    if (c.full && storm && o.pl && all >= 20) {
      const N = men_need(c, o.pl, o.owner, [put.reduce((u, q) => ((u[q.k] = (u[q.k] || 0) + q.n), u), {})]);
      if (N.few) say(47, `${N.words}.`);
    }
  }
  if (plan.kind === 'hold' && o.pl) {
    const L = fronts(c, o.pl, o.owner).filter((f) => f.gate),
      held = new Set((plan.front || []).slice(0, 3)),
      open = L.filter((f) => !held.has(f.id));
    if (L.length > 1 && open.length)
      say(
        46,
        `${open.length === 1 ? 'One' : 'Two'} of ${['', 'one', 'two', 'three', 'four', 'five'][L.length]} gates ${open.length === 1 ? 'is' : 'are'} open to them.`,
        {
          ...plan,
          front: [...L.map((f) => f.id), ...(plan.front || []).filter((id) => !L.some((f) => f.id === id))].slice(0, 3),
        },
      );
    if (n('shot', 'pierce') && !at(['P1', 'P2', 'P3'], 'shot', 'pierce'))
      say(
        66,
        'Nobody shoots from the walls.',
        move((q) => ['shot', 'pierce'].includes(role_of(q.k)), 'P1'),
      );
  }
  const own = put.reduce((a, q) => a + (row_of(q.k)?.trick ? q.n : 0), 0);
  if (own > all * SPECIAL.most + 1) say(42, 'Special soldiers can be a quarter of an army, not more.');
  return out.sort((a, b) => b.bad - a.bad).slice(0, 3);
}

// ---------------------------------------------------------------- what stays after a fight
export function plan_after(c, f, r, win, was) {
  const S = f.battle?.sides || f.far?.args?.sides;
  if (!c.full || !S) return;
  for (const s of [0, 1]) {
    const plan = S[s].plan,
      owner = f.owner[s],
      target = f.kind === 'storm' ? f.place : '';
    if (!plan || !owner) continue;
    if (target && s === 1) {
      const M = owner === 'you' ? (c.tried ||= {}) : c.lords.get(owner) ? (c.lords.get(owner).tried ||= {}) : {};
      if (win === s) delete M[target];
      else {
        const T = M[target],
          why = (r?.cause_text || '').toLowerCase();
        M[target] = {
          t: Math.round(c.t),
          day: Math.floor(c.day),
          strat: plan.strat,
          front: (plan.ways || []).map((w) => w.id),
          units: { ...was[s] },
          pw: worth(was[s]),
          why,
          n: (T?.n || 0) + 1,
        };
        const all = Object.keys(M);
        if (all.length > KEEP) delete M[all.sort((a, b) => M[a].t - M[b].t)[0]];
      }
    }
    if (owner === 'you') {
      const l = c.lords.get(f.owner[1 - s]);
      if (!l || plan.kind === 'hold') continue;
      const w = (l.saw ||= { what: '', t: -1e6, told: true });
      if (w.strat === plan.strat) w.n++;
      else Object.assign(w, { strat: plan.strat, n: 1, said: false });
    }
  }
}
// A layout by jobs, for another army or another age.
export function plan_roles(plan) {
  const at = {};
  for (const q of plan.put || []) {
    const r = role_of(q.k);
    if (!r || is_hero(q.k)) continue;
    const x = ((at[r] ||= {})[q.z] ||= { n: 0, form: q.form || '' });
    x.n += q.n;
  }
  return { kind: plan.kind, strat: plan.strat, hero: plan.hero, leave: plan.leave, ask: plan.ask, at };
}
export function plan_from(saved, units, now = {}) {
  const put = [];
  for (const k of soldiers(units)) {
    const at = saved.at[role_of(k)];
    if (at)
      put.push(
        ...share(
          units[k],
          Object.keys(at).map((z) => ({ z, k, n: at[z].n, form: at[z].form })),
        ),
      );
  }
  const p = {
    v: 1,
    front: [],
    sup: [],
    by: 'you',
    to: '',
    ways: [],
    ...now,
    kind: saved.kind,
    strat: saved.strat,
    put,
    hero: saved.hero,
    leave: saved.leave,
    ask: saved.ask,
  };
  return plan_fix(null, p, units);
}

// ---------------------------------------------------------------- orders
const clean = (c, x, who, units) => {
  if (!x || typeof x !== 'object' || !Array.isArray(x.put) || (x.kind !== 'sea' && !STRATS[x.strat])) return null;
  const p = {
    ...{
      v: 1,
      kind: x.kind,
      strat: x.strat,
      front: (x.front || []).slice(0, 3).map(String),
      hero: x.hero || '',
      leave: clamp(+x.leave || 0, 0, 0.9),
      ask: x.ask !== false,
    },
    ...{ sup: (x.sup || []).slice(0, 4), by: x.by === 'general' || x.by === 'rival' ? x.by : 'you', to: x.to ?? '', ways: [] },
    put: x.put.slice(0, 80).map((q) => ({
      z: String(q.z),
      k: String(q.k),
      n: Math.max(0, Math.floor(+q.n || 0)),
      form: ['line', 'wedge', 'shields', 'loose'].includes(q.form) ? q.form : '',
    })),
  };
  if (Array.isArray(x.script)) p.script = x.script.slice(0, 40).map((q) => [String(q[0]), String(q[1]), String(q[2]), ...q.slice(3, 4)]); // steps in an order of your own (ui/plan.js)
  return plan_fix(c, p, units);
};
export const PLAN_ops = {
  // {do:'plan', army | fleet | place, target, plan}. plan: null forgets it
  plan(c, cmd, by, pl, a) {
    const own = a || pl || c.armies.get(cmd.fleet);
    if (!own || own.owner !== by) return no('Choose an army or a place of yours first.');
    if (cmd.plan === null) return { ok: true, act: () => void (own.plan = null) };
    const target = cmd.target ?? cmd.plan?.to ?? (own.kind ? own.id : ''),
      o = sight_of(c, own, target, cmd.plan?.kind),
      p = clean(c, { ...cmd.plan, to: target }, own, o.units);
    if (!p) return no('That is no plan.');
    if (p.kind === 'hold' && !own.kind) return no('Only a place can be held from its walls.');
    const wrong = plan_check(c, p, own, target)[0];
    if (wrong && (wrong.bad >= 85 || (cmd.hand === 'council' && wrong.bad >= 80))) return no(wrong.text); // the council never tries the same again
    if (own.kind && ['lead', 'watch'].includes(cmd.how)) p.how = cmd.how; // when they come (far.js)
    return {
      ok: true,
      why: wrong?.text || '',
      act: () => {
        own.plan = p;
        // "Let them go hungry. No storm" for men who are on their way to storm it: they close the ring
        if (STRATS[p.strat]?.quiet && !own.kind && !own.fight && own.order?.do === 'storm' && own.order.place === target) {
          const r = c._go_at('surround', {}, by, c.places.get(target), own);
          if (r.ok) r.act();
        }
      },
    };
  },
  // {do:'plan_keep', n: 1..3, plan, name}. plan: null throws it away
  plan_keep(c, cmd, by) {
    if (by !== 'you' || !(cmd.n >= 1 && cmd.n <= 3)) return no('There is room for three plans of your own.');
    if (cmd.plan !== null && (!Array.isArray(cmd.plan?.put) || !(STRATS[cmd.plan.strat] || SEA_STRATS[cmd.plan.strat])))
      return no('That is no plan.');
    return {
      ok: true,
      act() {
        const P = ((c.play ||= {}).plans ||= [null, null, null]);
        P[cmd.n - 1] = cmd.plan ? { name: String(cmd.name || `My plan ${cmd.n}`).slice(0, 24), ...plan_roles(cmd.plan) } : null;
      },
    };
  },
};

// A test player: gives his armies a plan of their own before they storm, and never the one that failed there.
const TASTE = { bold: ['rush', 'gate', 'ladders', 'wings'], turtle: ['hold', 'shoot', 'breach'], steady: ['press', 'anvil', 'breach'] };
export function bot_plan(c, style = 'steady') {
  for (const a of c.armies.values()) {
    if (a.owner !== 'you' || a.fight || a.sea || !a.order?.place || a.plan?.to === a.order.place) continue;
    const t = c.places.get(a.order.place);
    if (!t || t.owner === 'you' || dist(a.p, t.p) > 80) continue;
    const L = plan_best(c, a, t.id, 'storm', 6, 4),
      like = TASTE[style] || TASTE.steady,
      x = L.find((q) => like.includes(q.strat) && q.score > L[0].score - 0.3) || L[0];
    if (x) c.do({ do: 'plan', army: a.id, target: t.id, plan: { ...x.plan, by: 'you' } });
  }
}

Intel.planner?.(plan_new); // intel.js asks it what the other side would do
