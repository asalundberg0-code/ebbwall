// A fight nobody watches, decided in an instant. resolve(the argument of Battle.field) -> the report of a battle, quick: true.
// The numbers come from some thousand real fights (test/field.mjs quick compares the two). Same seed, same answer.

import { hero_fig } from './leaf.js';
import { firmness, is_fort } from './upgrade.js';
import { WAR, HOUSE_GUNS } from './defs.js';
import { why_of, taken_of, side_of, form_of } from './deeds.js';
import { AGE_K } from './eras.js';
import { row_of, wheel, newer } from './units.js';
import { STRATS, STRAT_ODDS } from './strategy.js';

// 0 shoots, 1 spear, 2 blade, 3 light, 4 horse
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
export const Q = {
  worth: {
    archer: 0.97,
    bowman: 1.19,
    spear: 1.04,
    footman: 0.62,
    swords: 1.84,
    armoured: 2.42,
    raider: 0.61,
    knight: 3.18,
    captain: 2.6,
    guard: 3,
    redlord: 9,
    lord: 4,
    crew: 0.35,
    digger: 0.45,
    mason: 0.12,
  },
  // how well one kind does against another in the open
  match: [
    [0.06, 0.73, 1.04, 1.32, 0.74],
    [0.78, 0.96, 1.07, 0.59, 1.52],
    [0.61, 0.95, 0.83, 1.58, 0.95],
    [1.28, 0.64, 0.57, 0.99, 0.81],
    [1.1, 0.78, 1.39, 1.45, 1.04],
  ],
  field: { k: 6.47, home: -0.14, mix: -0.1, hero: [0.24, 0.12, 0.18] },
  storm: {
    k: 2.69,
    bare: -1,
    wall: -0.29, // since they wait for the stone throwers and send ladders beside the gate (150 storms: 60 of 100 won before small castles, 9 before great ones)
    stone: 0.41,
    high: 0.8,
    tower: 0.1,
    trap: 0.12,
    bows: 1.15,
    ladder: 0.22,
    ram: 0.2,
    big: 0.12,
    none: -0.39,
    horse: 0.73,
    hero: [0.32, 0.2, 0.15],
    home_hero: [0.13, 0, 0.15],
  },
  // the newer soldiers: worth, how well they do against each class, how well each class does against them
  kind: {
    crossbow: { worth: 1.24, out: [0.13, 0.51, 1.41, 0.89, 1.21], in: [3, 0.43, 1.2, 1.3, 1.43] },
    pike: { worth: 0.9, out: [0.72, 0.76, 1.2, 0.95, 1.7], in: [1.72, 0.35, 0.85, 0.86, 0.74] },
    rider: { worth: 1.75, out: [1.0, 1.63, 0.79, 1.1, 0.9], in: [0.9, 1.41, 0.74, 0.9, 1.1] },
    scout: { worth: 0.92, out: [0.93, 1.02, 0.67, 0.95, 0.86], in: [2.11, 0.84, 0.97, 1.08, 1.12] },
    sapper: { worth: 0.99, out: [0.77, 1.04, 0.56, 1.08, 0.76], in: [2.04, 0.75, 0.96, 0.93, 1.27] },
  },
  // shapes: how much better (in the log of strength) against those who shoot, those on foot, horse; a wedge against shields
  form: { wedge: [-0.19, 0.12, -0.09], shields: [0.13, 0.24, -0.03], loose: [0.13, -0.03, -0.27], breaks: 0.13 },
  war: { rank: 0.81, gear: 0.56, supply: 1.85, fed: 0.1, ambush: 0.28, raid: 0.26, oil: 0.3, stakes: 0.3, ditch: 0.16, sapper: 0.5, taken: 0.45 },
  // how each lord fights when he comes and when he stands, fitted to 1040 fights in the open and 600 storms (the three of the big land: 1826 and 726 more, k and c kept); [before he learned, since]. k: on all the sums above
  lord: {
    field: [
      {
        k: 1.41,
        c: -0.36,
        come: { fen: 0.56, crag: -0.14, vale: 1.35, ember: 2, mere: -2.1, holt: -1.43, tor: -0.79 },
        stand: { fen: -0.08, crag: 1.36, vale: -1.06, ember: -0.68, mere: 2.64, holt: 2.52, tor: 1.12 },
      },
      {
        k: 1.54,
        c: 0.51,
        come: { fen: 1.56, crag: -0.46, vale: 0.5, ember: 0.15, mere: -0.36, holt: -1.07, tor: -0.88 },
        stand: { fen: -1.85, crag: 0.3, vale: -0.81, ember: -0.51, mere: -0.23, holt: 0.98, tor: -0.07 },
      },
    ],
    storm: [
      {
        k: 2.13,
        c: -0.81,
        come: { fen: 1.35, crag: 0.48, vale: 0.05, ember: 0.95, mere: -0.72, holt: -0.83, tor: -1.07 },
        stand: { fen: 0.82, crag: 1.74, vale: -0.25, ember: -3.13, mere: -0.91, holt: 4.38, tor: -0.1 },
      },
      {
        k: 1.87,
        c: -0.38,
        come: { fen: 0.43, crag: -0.68, vale: -0.5, ember: 0.25, mere: -0.82, holt: -1.19, tor: -1.94 },
        stand: { fen: -0.05, crag: 2.35, vale: -0.46, ember: -2.22, mere: -3.31, holt: 2.53, tor: -0.44 },
      },
    ],
  },
  // the winner's losses in an even fight, how fast they shrink with a better one, the loser's losses
  lose: { field: [0.4, 0.57, 0.8], storm: [0.46, 0.95, 0.85] },
};
const HERO = { ysolt: 0, bram: 1, wren: 2 };
const heroId = (h) =>
  !h
    ? ''
    : String(typeof h === 'string' ? h : h.id || h.name)
        .replace('hero_', '')
        .toLowerCase();

const count = (u) => {
  let n = 0;
  for (const k in u) n += u[k] || 0;
  return n;
};
function strength(u, foe, horse = 1, plain = false) {
  const n = count(foe) || 1,
    share = [0, 0, 0, 0, 0],
    more = [];
  for (const k in foe)
    if (Q.kind[k]) more.push(k);
    else share[CLASS[k] ?? 2] += foe[k] / n;
  let s = 0;
  for (const k in u) {
    const c = CLASS[k] ?? 2,
      K = Q.kind[k],
      out = K ? K.out : Q.match[c];
    let m = 1;
    if (!plain) {
      m = 0;
      for (let j = 0; j < 5; j++) m += share[j] * out[j];
      for (const q of more) m += (foe[q] / n) * out[CLASS[q]] * Q.kind[q].in[c];
    }
    s += (u[k] || 0) * (K ? K.worth : (Q.worth[k] ?? 1)) * m * (c === 4 ? horse : 1);
  }
  return Math.max(s, 0.01);
}
// What shapes, rank, gear, supply and food add to one side against the other, part by part, in the log of its strength.
function extra(a, b, plain) {
  const o = { form: 0, breaks: 0, rank: 0, gear: 0, hunger: 0, fed: 0 },
    n = count(a.units) || 1,
    m = side_of(a),
    W = Q.war;
  if (m) {
    for (const k in a.units) {
      const r = m.rank(k),
        f = a.units[k] / n;
      o.rank += f * Math.log((1 + WAR.rank.harm * r) * (1 + WAR.rank.health * r));
    }
    o.rank *= W.rank;
    o.gear = W.gear * Math.log(m.gear * m.coat);
    for (const k in a.units) o.gear += ((W.gear * a.units[k]) / n) * Math.log(m.art(k) * m.hide(k));
    if (m.melee > 1 || m.reload > 1)
      for (const k in a.units) {
        const r = row_of(k); // a line that shoots does half of its harm with the blade
        if (r?.age > 1 && r.range > 0) o.gear += ((W.gear * a.units[k]) / n) * Math.log(m.reload * (r.role === 'line' ? (1 + m.melee) / 2 : 1));
      }
    if (m.heart !== 1) o.gear += W.gear * 0.5 * Math.log(m.heart);
    for (const k in a.units) o.gear += ((W.gear * 0.5 * a.units[k]) / n) * Math.log(m.range(k));
    o.hunger = W.supply * Math.log(m.harm);
    o.fed = W.fed * ((Number.isFinite(+a.fed) ? Math.max(0, Math.min(1, +a.fed)) : 0.5) - 0.5) * 2;
  }
  if (a.form && !plain) {
    const foe = [0, 0, 0],
      nf = count(b.units) || 1;
    let wall = 0;
    for (const k in b.units) {
      const c = CLASS[k] ?? 2;
      foe[c === 0 ? 0 : c === 4 ? 2 : 1] += b.units[k] / nf;
      if (b.form && form_of(b, k) === 'shields') wall += b.units[k] / nf;
    }
    for (const k in a.units) {
      const f = form_of(a, k),
        F = Q.form[f],
        w = a.units[k] / n;
      if (!F) continue;
      for (let j = 0; j < 3; j++) o.form += w * foe[j] * F[j];
      if (f === 'wedge') o.breaks += w * wall * Q.form.breaks;
    }
  }
  return o;
}
// Several kinds together are more than their sum. 0 one kind .. 1 four alike.
function mixed(u) {
  const n = count(u) || 1,
    c = [0, 0, 0, 0];
  for (const k in u) {
    const x = CLASS[k] ?? 2;
    c[x === 4 ? 3 : x === 3 ? 2 : x] += u[k] / n;
  }
  return (1 - c.reduce((a, v) => a + v * v, 0)) / 0.75;
}

// What stands in the way at a place.
export function works(world, place) {
  const o = { len: 0, stone: 0, high: 0, towers: 0, traps: 0, gates: [], keep: null, oil: 0, stakes: 0, ditch: 0, fallen: 0 };
  if (!world || !world.pieces) return o;
  let stronger = 0,
    length = 0;
  for (const q of world.pieces.values()) {
    if (place && q.place && q.place !== place) continue;
    if (q.dead) {
      if (q.kind === 'wall' || q.kind === 'gate') o.fallen++;
      continue;
    }
    if (is_fort(q)) {
      const w = q.kind === 'wall' ? q.w : 6;
      length += w;
      stronger += w * (firmness(q) - 1) * (q.share?.() ?? 1);
    }
    if (q.kind === 'wall') {
      o.len += q.w;
      if (q.mat === 'stone') o.stone += q.w;
      o.high += q.h * q.w;
    } else if (q.kind === 'tower') o.towers++;
    else if (q.kind === 'house') o.towers += HOUSE_GUNS[q.sub] || 0;
    else if (q.kind === 'trap') {
      if (q.sub in o) o[q.sub]++;
      else o.traps++;
    } else if (q.kind === 'gate') o.gates.push(q);
  }
  if (place && o.len && world.wide_open?.(place)) o.len = length = 0;
  o.reinforced = length ? (0.45 * stronger) / length : 0;
  o.high = o.len ? o.high / o.len : 0;
  o.stone = o.len ? o.stone / o.len : 0;
  return o;
}
// ---------------------------------------------------------------- the full game
// Every fight there has plans, lasts three times as long and is fought by some of 149 kinds: other sums, the same for all ages. A kind is worth its price (units.mjs keeps
// prices and worth together) times the strength of its age; who meets whom goes by the wheel. f.full or a plan on a side says that these are to be used.
// Everything is counted in the log of strength and multiplied by k at the end. Fitted to real fights by test/scry_plan.mjs fit.
export const H = {
  wheel: 1, // how much of the wheel is felt
  // field: in the open. village: houses and a hall, but no walls. storm: walls. worth: by role, where the price is not the whole truth
  field: {
    ...{ k: 8.39, c: 0, mix: 0.004, strat: 0.38, suit: 0, skill: 0, hero: 0.05 },
    worth: {
      ...{ line: 0.6, shot: 0.8, assault: 0.9, hunter: 1.55, raider: 1.3, gun: 1.3 },
      // by age, and by the trick of a special kind: fitted to some thousand fights of any soldiers against any (test/kings_even.mjs data)
      age: {
        1: { line: 0.82, shot: 0.55, assault: 1.3, hunter: 0.98, shock: 1.1, raider: 1.7, pierce: 0.85, gun: 1.3 },
        2: { line: 0.73, shot: 1.03, assault: 0.6, hunter: 2.27, shock: 1.42, raider: 0.81, pierce: 0.74, gun: 1.3 },
        3: { line: 0.59, shot: 0.9, assault: 0.83, hunter: 1.71, shock: 1.15, raider: 0.92, pierce: 1.21, gun: 1.19 },
        4: { line: 0.64, shot: 0.91, assault: 0.74, hunter: 1.44, shock: 1.13, raider: 1.52, pierce: 0.88, gun: 1.24 },
        5: { line: 0.73, shot: 0.85, assault: 0.88, hunter: 1.36, shock: 1.33, raider: 1.27, pierce: 0.91, gun: 1 },
        6: { line: 0.69, shot: 1, assault: 0.64, hunter: 1.38, shock: 1.28, raider: 1.66, pierce: 0.85, gun: 1.02 },
        7: { line: 0.78, shot: 1.05, assault: 0.79, hunter: 1.32, shock: 0.96, raider: 1.31, pierce: 0.84, gun: 1.27 },
      },
      kit: { horse: 1.1, stone: 0.78, sea: 1.19, wild: 0.72, iron: 0.76, fire: 0.85, craft: 0.81, vow: 0.78 },
    },
    pair: [
      // one for each age
      { line_assault: 0.73, line_hunter: -0.18, line_shock: -0.12, line_raider: 0.1, line_pierce: 0.55, shot_assault: -0.27, shot_hunter: -0.41, shot_raider: -0.16, shot_engineer: -0.11, assault_hunter: -0.16, assault_shock: 0.29, assault_raider: 0.45, assault_pierce: -0.17, assault_engineer: 0.13, hunter_shock: -0.44, hunter_raider: -0.33, shock_raider: -0.45, shock_pierce: 0.11 }, // 0
      { line_assault: 0.56, line_hunter: -0.13, line_shock: -0.24, line_raider: 0.38, line_gun: 0.28, shot_assault: 0.42, shot_hunter: 0.15, shot_shock: 0.22, shot_raider: 0.14, assault_hunter: -0.3, assault_shock: 0.31, assault_raider: 0.11, hunter_pierce: 0.09, hunter_gun: -0.2, shock_raider: 0.28, shock_pierce: 0.53, shock_gun: 0.35, raider_pierce: -0.32, raider_gun: -0.22, pierce_gun: -0.13 }, // 1
      { line_hunter: -0.44, line_shock: 0.36, line_pierce: 0.28, shot_assault: -0.21, shot_hunter: -0.27, shot_shock: 0.17, shot_pierce: 0.3, shot_gun: 0.15, assault_hunter: 0.26, assault_shock: 0.18, assault_gun: -0.25, hunter_shock: -0.11, hunter_raider: 0.35, hunter_pierce: -0.27, shock_raider: 0.28, shock_pierce: -0.36, shock_gun: 0.28, raider_pierce: -0.16, pierce_gun: -0.18 }, // 2
      { line_shot: 0.26, line_assault: -0.14, line_hunter: 0.27, line_shock: -0.11, line_raider: 0.14, line_gun: 0.15, shot_assault: -0.13, shot_raider: 0.98, shot_pierce: -0.09, shot_gun: -0.2, assault_hunter: -0.11, assault_shock: -0.17, assault_raider: -0.09, assault_pierce: 0.11, assault_gun: -0.59, hunter_shock: -0.43, hunter_gun: 0.15, shock_raider: -0.31, shock_pierce: -0.14, shock_gun: 0.36, shock_engineer: 0.1, raider_gun: 0.86, raider_engineer: 0.11, pierce_gun: -0.27 }, // 3
      { line_shot: 0.12, line_assault: 0.37, line_shock: -0.2, line_pierce: -0.26, line_gun: -0.29, shot_hunter: -0.12, shot_shock: 0.15, shot_raider: 0.3, shot_gun: -0.09, assault_shock: 0.19, assault_raider: 0.4, assault_pierce: -0.2, assault_gun: -0.15, hunter_raider: -0.11, hunter_gun: -0.43, shock_raider: -0.45, shock_pierce: 0.43, shock_gun: 0.88, raider_pierce: -0.23, raider_gun: 0.77, pierce_gun: -0.31 }, // 4
      { line_assault: 0.43, line_shock: -0.29, line_gun: -0.3, shot_assault: 0.14, shot_shock: -0.11, shot_raider: 0.52, shot_gun: -0.19, assault_shock: 0.32, assault_raider: 0.12, assault_pierce: -0.09, assault_gun: -0.29, hunter_shock: 0.22, hunter_raider: -0.2, hunter_pierce: 0.14, hunter_gun: -0.5, shock_raider: -0.25, shock_pierce: 0.12, shock_gun: 0.74, raider_pierce: -0.14, raider_gun: 1.09, pierce_gun: -0.21 }, // 5
      { line_assault: 0.13, line_shock: -0.39, line_gun: -0.16, shot_assault: 0.42, shot_hunter: 0.26, shot_shock: -0.44, shot_raider: 0.48, shot_pierce: -0.11, shot_gun: 0.13, assault_hunter: -0.18, assault_shock: 0.27, assault_gun: -0.18, hunter_shock: -0.13, hunter_gun: -0.11, shock_pierce: 0.22, shock_gun: 0.64, raider_gun: 0.43, pierce_gun: -0.22 }, // 6
    ],
  },
  // Fitted to 280 fights of 15 to 75 men for eight villages, with a leader and without (half to fit, half to check: off by 6 points). A leader and a clever plan add nothing
  // that shows in who wins there; before, he made 8 in 10 of a fight that was lost 15 times in 16.
  // Ages 1 to 3, since the comers fight the men before they go to the door (meet() in strategy.js): 330 fights for 14 villages. Even numbers are lost, half as many again nearly always win
  // 2026-12-29: 185 more, garrisons of every kind: k 7.7 said 3 in 10 where 8 in 10 were won. On fights not used it is now off by 2 to 16 points
  // Ages 1 to 3, 1177 villages in 2120 rows, 234 of them out of saved games (each fifth foretold from the others: said 7, 30, 49, 71, 95; won 8, 31, 45, 66, 96 of 100). What an army is made of counts in full here:
  // before, 38 with spears against 17 with spears and 10 with bows were said to win 66 of 100, and won none of 18.
  village_old: { k: 4.51, c: 0.32, night: 0.02, suit: 0.42, mix: 0.82, in_shot: -0.59, by_shot: -0.51, by_shock: -0.29, by_assault: -0.3, unshot: -0.58 },
  village: {
    ...{ k: 3.86, c: -0.04, mix: 0.08, strat: 0, suit: 0.95, skill: 0, hero: 0, night: -0.15 },
    worth: { shot: 0.6, assault: 1.1, shock: 1.6, pierce: 1.25 },
  },
  // Ages 5 to 7, over the row above: 458 villages, 1374 fights, landings and other plans (in five parts, each foretold from the four others). The row above was fitted to younger ages:
  // it said 50 where 5 to 35 of 100 were won, most of all to small armies. Even numbers are lost here too.
  // Not for landings of age 7: in 30 others the row above said 50 and 47 of 100 were won, this one 31.
  village_late: { k: 4.84, c: -0.464, mix: 0.665, suit: 0.236 },
  // Fitted to 3793 storms before 1187 garrisons of ages 1 to 3, 189 of them out of saved games (in five parts, each foretold from the four others: said 7, 30, 49, 69, 88; won 7, 33, 46, 72, 89 of 100). Garrisons of
  // every kind, 12 to 170 men, machines as the page counts them, walls open or whole. The old row knew only the garrisons of the first day: before great ones with an open wall it said 58, and 38 were won.
  // An open wall (hole) is worth much against few and little against many (gap); horsemen and guns inside are worth more than their price, bowmen less (in_..., as shares of their strength).
  // A low heart from hunger showed nothing in who won, so it no longer counts here: those who starve give up by themselves (siege.js).
  storm: {
    ...{ k: 2.46, c: -0.48, stone: 0.31, high: 0, tower: 0.04, trap: 0, ladder: 0, ram: 0.55, big: 0, none: 0, horse: 0.5, hard: 0 },
    ...{ mix: 0, strat: 0, suit: 0, skill: 0, hero: 0, breach: 0, feint: 0, nerve: 0, hole: 0.56, awake: 1 },
    ...{ in_shock: -0.19, in_raider: -0.66, in_gun: 0.91, in_shot: -1.37, in_assault: -0.7, crowd: -0.18, gap: 0.22, parted: 0.41, early: 0.28 },
    ...{ by_shot: -1.21, by_shock: -0.38, by_assault: -0.54, unshot: -1.2 },
    worth: { line: 0.85, shot: 0.8, assault: 1.15, shock: 1.05, pierce: 1.7, raider: 0.85 },
  },
  // Storms from age 4 on, over the row above: fitted to 639 of them (half against half: ages off by 2 points, plans by 6, bands of odds by 7). Used only when forts.js has said how worn the garrison is.
  late: { k: 1.45, stone: 0.69, tower: 0.076, ram: 0.3, none: 0, men: 2.43, c: -0.31, nerve: 0, hole: 0.86, fresh: 1.64, awake: 0, short: 1.4 },
  gate: 0.74, // a bought gate, in units of e: 18 points in an even fight (power.md 8)
  // part of them lost by the winner of an even fight, how fast that falls when it is clear, by a beaten comer, by those beaten at home
  lose: { field: [0.4, 1.2, 0.74, 0.74], village: [0.25, 1, 0.75, 1], storm: [0.27, 2, 0.56, 1] },
};
const SURE = 2.5; // a village sum never says more than 92 in 100 or less than 8: Smokeford was said to be 98 and won half its fights
const full = (f) => !!(f.full || f.sides[0].plan || f.sides[1].plan);
const men_of = (u) => Object.keys(u || {}).filter((k) => u[k] > 0 && !k.startsWith('hero_') && row_of(k));
export const worth_of = (k, W = H.field.worth) => {
  const r = row_of(k);
  return r ? (r.price || 6) * AGE_K ** (r.age - 1) * (W.age?.[r.age]?.[r.role] ?? W[r.role] ?? 1) * (W.kit?.[r.kit] ?? 1) : 1;
};
// what real fights say beside the wheel: a_b above 0 = a does better against b than its numbers promise
const told = (P, a, b) => Math.exp((P[a + '_' + b] ?? -(P[b + '_' + a] ?? 0)) / 2);
// What a role gives for its price in an age, against soldiers of these shares by role (none = against anybody). Kings buy by it: realms.js mix_now
export function value_of(role, age, foe) {
  const F = foe && Object.keys(foe),
    n = F?.reduce((a, r) => a + foe[r], 0);
  let m = n ? 0 : 1;
  if (n) for (const r of F) m += (foe[r] / n) * Math.sqrt(wheel(role, r, age) / wheel(r, role, age)) * told(H.field.pair[age - 1], role, r);
  return m * (H.field.worth.age[age]?.[role] ?? 1);
}
const fresh = (a, b) => newer(a.role, a.age, a.body === 'steel', b.age, b.body === 'steel');
// what these men are worth against those: by the wheel, both ways round
function force(u, foe, K = H.field) {
  const F = men_of(foe),
    n = F.reduce((a, k) => a + foe[k], 0) || 1;
  let s = 0;
  for (const k of men_of(u)) {
    const r = row_of(k);
    let m = F.length ? 0 : 1;
    for (const q of F) {
      const x = row_of(q).role;
      m += (foe[q] / n) * Math.sqrt((wheel(r.role, x, r.age) * fresh(r, row_of(q))) / (wheel(x, r.role, row_of(q).age) * fresh(row_of(q), r))) * (K.pair ? told(K.pair[r.age - 1], r.role, x) : 1);
    }
    s += u[k] * worth_of(k, K.worth) * m ** H.wheel * (r.body === 'horse' ? (K.horse ?? 1) : 1);
  }
  return Math.max(s, 0.01);
}
// how well a plan suits the men who are to do it and those it is meant for
const suits = (q, foe) => {
  const S = STRATS[q.plan?.strat],
    part = (u, w) => {
      const n = count(u) || 1;
      return men_of(u).reduce((a, k) => a + ((w?.[row_of(k).role] || 0) * u[k]) / n, 0);
    };
  return S ? part(q.units, S.use) + part(foe.units, S.vs) : 0;
};
const mix_of = (u) => {
  const n = count(u) || 1,
    by = {};
  for (const k of men_of(u)) by[row_of(k).role] = (by[row_of(k).role] || 0) + u[k] / n;
  return 1 - Object.values(by).reduce((a, v) => a + v * v, 0);
};
// Every part of the sum by name, not yet weighed. The fit reads it as well.
export function hot_parts(f, at = null) {
  const [a, b] = f.sides,
    storm = !!a.home && !!(at ||= works(f.world, f.place)).len && at.len >= 25,
    p = extra(a, b, true),
    q = extra(b, a, true),
    kind = storm ? 'storm' : a.home ? 'village' : 'field',
    K = H[kind],
    x = { storm, kind };
  x.men = Math.log(force(b.units, a.units, K) / force(a.units, b.units, { worth: K.worth }));
  x.war = ['rank', 'gear', 'hunger', 'fed'].reduce((n, k) => n + q[k] - p[k], 0);
  x.mix = mix_of(b.units) - mix_of(a.units);
  x.skill = (b.skill || 3) - (a.skill || 3);
  x.hero = (b.hero ? 1 : 0) - (a.hero ? 1 : 0);
  x.strat = STRAT_ODDS[b.plan?.strat]?.[a.plan?.strat] || 0;
  x.suit = suits(b, a) - suits(a, b);
  x.ambush = a.home ? 0 : a.ambush ? -1 : b.ambush ? 1 : 0;
  x.raid = !a.home && b.raid ? 1 : 0;
  x.night = f.night ? 1 : 0;
  const young = (b.age || 1) < 4,
    share = (u, ...R) => {
      // of their strength, not of their heads: 16 howitzers among 100 men are nearly half of it
      const cost = (k) => u[k] * (row_of(k).price || 6),
        all = men_of(u).reduce((n, k) => n + cost(k), 0) || 1;
      return men_of(u).reduce((n, k) => n + (R.includes(row_of(k).role) ? cost(k) : 0), 0) / all;
    },
    part = (...R) => share(a.units, ...R);
  if (a.home && young) {
    x.in_shot = -part('shot', 'pierce');
    x.by_shot = share(b.units, 'shot', 'pierce', 'gun');
    x.by_shock = share(b.units, 'shock', 'raider');
    x.by_assault = share(b.units, 'assault');
    x.unshot = x.by_shot < 0.12 ? -x.in_shot : 0; // nobody shoots back at their bowmen
  }
  if (!storm) return x;
  const e = b.engines || {},
    n1 = count(b.units);
  x.firm = -(at.reinforced || 0) - 0.5 * Math.log(a.gift?.walls || 1);
  x.stone = -at.stone;
  x.high = -(at.high - 2.2);
  x.tower = -Math.min(16, at.towers);
  x.trap = -(at.traps + (at.oil || 0) + (at.ditch || 0));
  x.ladder = Math.min(1.5, ((e.ladder || 0) + (e.long_ladder || 0)) / Math.max(2, n1 / 14));
  x.ram = Math.min((b.age || 1) > 3 ? 2 : 1, e.ram || 0); // one goes at the gate; a second only takes its place
  x.big = Math.min(
    3,
    (e.tower || 0) + (e.thrower || 0) + men_of(b.units).reduce((n, k) => n + (['gun', 'siege'].includes(row_of(k).role) ? b.units[k] : 0), 0),
  );
  x.none = x.ladder || x.ram || x.big ? 0 : 1;
  // walls that lie on the ground or fall as it begins: a way in for all of them
  x.hole = Math.min(3, (at.fallen || 0) + (f.plus ? f.plus.filter((z) => z.hit).length : f.hits || 0)) / 3;
  x.nerve = f.nerve || 0; // hungry and shaken men, from a siege
  x.hard = -((f.hard || 3) - 3);
  const late = (b.age || 1) > 3; // as in forts_in: it goes by the age of those who come
  x.fresh = late ? -(a.fresh ?? 1) : 0; // ages 4 to 7: 1 = no siege has worn this garrison down, 0.5 = the wrong one (AWAKE in forts.js)
  x.short = -Math.log(a.short || 1); // ages 4 to 7: their guns run short of shells
  x.awake = late ? 0 : -Math.log(a.awake || 1); // the same in ages 1 to 3
  x.breach = b.plan?.strat === 'breach' ? 1 : 0; // how these two do at walls, whatever they do inside
  x.feint = b.plan?.strat === 'feint' ? 1 : 0;
  x.ladders = b.plan?.strat === 'ladders' ? 1 : 0;
  if (!late) {
    // who stands inside: horsemen ride down whoever comes over the wall in small groups, guns shoot into the gap
    const all = count(a.units) || 1;
    x.in_shock = -part('shock');
    x.in_raider = -part('raider');
    x.in_gun = -part('gun', 'siege');
    x.in_assault = -part('assault');
    x.crowd = -Math.log(all / 40);
    x.gap = Math.max(0, -x.crowd) * -x.hole; // an open wall helps less against many
    x.early = (b.age || 1) < 2 ? 1 : 0; // no crossbows, howitzers or stone gates against them yet
    x.parted = b.plan && b.plan.strat !== 'gate' ? x.in_shock + x.in_raider : 0;
  }
  return x;
}
function hot(f, at, parts) {
  const x = hot_parts(f, at),
    age = Math.max(...f.sides.map((q) => q.age || 1)),
    young = age < 4,
    K = x.storm && (f.sides[1].age || 1) > 3 ? { ...H.storm, ...H.late } : x.kind === 'village' && young ? { ...H.village, ...H.village_old } : x.kind === 'village' && age > 4 && !(age > 6 && f.sides[1].plan?.strat === 'drop') ? { ...H.village, ...H.village_late } : H[x.kind],
    v = { number: (K.men || 1) * x.men, kinds: 0, hunger: x.war, ambush: Q.war.ambush * x.ambush, raid: Q.war.raid * x.raid };
  for (const k of [
    'night',
    'nerve',
    'hole',
    'awake',
    'short',
    'fresh',
    'breach',
    'feint',
    'mix',
    'skill',
    'hero',
    'strat',
    'suit',
    'firm',
    'stone',
    'high',
    'tower',
    'trap',
    'ladder',
    'ram',
    'big',
    'none',
    'hard',
    'ladders',
    'in_shock',
    'in_raider',
    'in_gun',
    'in_shot',
    'in_assault',
    'by_shot',
    'by_shock',
    'by_assault',
    'unshot',
    'crowd',
    'gap',
    'parted',
    'early',
  ])
    if (x[k]) v[k] = (K[k] ?? (k === 'firm' ? 1 : 0)) * x[k];
  let y = 0;
  for (const k in v) y += v[k];
  if (parts) Object.assign(parts, { hunger: v.hunger, ambush: v.ambush, raid: v.raid });
  if (x.kind === 'village' && young) return Math.max(-SURE, Math.min(SURE, K.k * (y + K.c)));
  return K.k * (y + K.c) + (f.gate && !x.hole ? H.gate : 0); // an open gate is a hole already
}

// The balance of a fight: above 0 the comer is the stronger. In units of e: the chance is 1 / (1 + exp(-x)).
// who they are: nothing when no lord is in it
function manner(f, kind, x) {
  const [a, b] = f.sides,
    L = Q.lord[kind][a.plain || b.plain ? 0 : 1],
    known = L.stand[a.style || a.owner] !== undefined || L.come[b.style || b.owner] !== undefined;
  return known ? L.k * x + L.c + (L.stand[a.style || a.owner] || 0) + (L.come[b.style || b.owner] || 0) : x;
}
export function odds(f, at = null, parts = null) {
  if (full(f)) return hot(f, at, parts);
  const [a, b] = f.sides,
    h0 = HERO[hero_fig(heroId(a.hero))],
    h1 = HERO[hero_fig(heroId(b.hero))],
    W = Q.war,
    note = (k, v) => {
      if (parts) parts[k] = (parts[k] || 0) + v;
      return v;
    };
  const plus = (plain) => {
    const p = extra(a, b, plain),
      q = extra(b, a, plain);
    let v = 0;
    for (const k in p) v += note(k, q[k] - p[k]);
    return v;
  };
  if (!a.home || !(at = at || works(f.world, f.place)).len || at.len < 25) {
    const F = Q.field,
      x = Math.log(strength(b.units, a.units) / strength(a.units, b.units)) + F.mix * (mixed(b.units) - mixed(a.units));
    let y = plus(false);
    if (!a.home) {
      if (a.ambush || b.ambush) {
        const s = a.ambush ? 1 : 0,
          eyes = (f.sides[s].units.scout || 0) > 0 || f.sides[s].wise ? WAR.ambush.eyes : 1;
        y += note('ambush', (s ? -1 : 1) * W.ambush * eyes);
      } else if (b.raid) y += note('raid', W.raid * ((a.units.scout || 0) > 0 || a.wise ? WAR.raid.eyes : 1));
    }
    return manner(
      f,
      'field',
      F.k * (x + y + (h1 !== undefined ? F.hero[h1] : 0) - (h0 !== undefined ? F.hero[h0] : 0)) + (a.home ? Q.storm.bare : F.home),
    );
  }
  const S = Q.storm,
    e = b.engines || {},
    n1 = count(b.units),
    eng = Math.min(1.5, ((e.ladder || 0) + (e.long_ladder || 0)) / Math.max(2, n1 / 14)),
    men = (a.units.archer || 0) + (a.units.bowman || 0);
  let x = Math.log(strength(b.units, a.units, S.horse, true) / strength(a.units, b.units, 1, true));
  x -=
    (at.reinforced || 0) +
    S.wall +
    S.stone * at.stone +
    S.high * (at.high - 2.2) +
    S.tower * Math.min(16, at.towers) +
    S.trap * at.traps +
    S.bows * (men / Math.max(1, count(a.units)) - 0.4);
  x +=
    S.ladder * eng +
    S.ram * Math.min(2, e.ram || 0) +
    S.big * Math.min(3, (e.tower || 0) + (e.thrower || 0) * (b.arts?.stone || 1)) -
    (count(e) ? 0 : S.none);
  const share = (c) => {
    let n = 0;
    for (const k in b.units) if ((CLASS[k] ?? 2) === c) n += b.units[k];
    return n / Math.max(1, n1);
  };
  x +=
    plus(true) -
    note('oil', W.oil * Math.min(2, at.oil || 0)) * 1 -
    W.stakes * share(4) * Math.min(1, (at.stakes || 0) / 4) -
    note('ditch', W.ditch * Math.min(3, at.ditch || 0)) +
    note('sap', !(at.ditch || at.stakes) ? 0 : W.sapper * Math.min(1, ((b.units.sapper || 0) / Math.max(1, n1)) * 5));
  return manner(f, 'storm', S.k * (x + (h1 !== undefined ? S.hero[h1] : 0) - (h0 !== undefined ? S.home_hero[h0] : 0)));
}

// f.even = [k, k]: so many times the men each side has by KINGDOMS.even (realms.js). Those numbers were set by fights really fought; this sum rates
// the kingdoms otherwise (test/kings_even.mjs), and with them a war between two kings, which only this sum decides, was 28 to 67 in 100 for whole
// kingdoms. So the sum counts the men as they were before: only for who wins, the dead are counted from the real numbers.
export function evened(f) {
  if (!f.even || f.even.every((k) => !k || k === 1)) return f;
  const cut = (u, k) => Object.fromEntries(Object.entries(u).map(([n, v]) => [n, v / (k || 1)]));
  return { ...f, sides: f.sides.map((q, i) => ({ ...q, units: cut(q.units, f.even[i]) })) };
}
export function resolve(f) {
  let s = ((f.seed || 1) ^ 0x5bd1e995) >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rnd();
  const [a, b] = f.sides,
    home = !!a.home,
    at = home ? works(f.world, f.place) : null,
    walls = home && at.len >= 25;
  const x = !count(a.units) ? 50 : !count(b.units) ? -50 : odds(evened(f), at),
    over = rnd() < 1 / (1 + Math.exp(-x)) ? 1 : 0;
  // the closer, the dearer; a win against the odds is dearest
  const edge = over ? x : -x,
    L = full(f) ? H.lose[walls ? 'storm' : home ? 'village' : 'field'] : Q.lose[walls ? 'storm' : 'field'],
    win = Math.min(0.85, L[0] * (home && over ? 1.25 : 1) * Math.exp((-Math.max(-1.2, edge) / 3) * L[1])) * (0.75 + 0.5 * rnd()),
    beat = Math.min(1, ((home && over ? L[3] : 0) || L[2]) * (0.85 + 0.3 * rnd()));
  const share = [0, 0];
  share[over] = win;
  share[1 - over] = over && home ? 1 : beat;
  const side = (u, sh, kinds = {}) => {
    for (const k in u) {
      let n = 0;
      const frail = CLASS[k] === 0 || k === 'crew' ? 0.8 : k === 'knight' ? 0.85 : 1.1;
      for (let j = 0; j < u[k]; j++) if (rnd() >= Math.min(1, sh >= 1 ? 1 : sh * frail)) n++;
      if (n) kinds[k] = n;
    }
    return kinds;
  };
  const left = [side(a.units, share[0]), side(b.units, share[1])];
  const heroes = f.sides.map((q, i) => {
    if (!q.hero) return '';
    const r = rnd();
    return r < (i === over ? 0.01 : 0.07) ? 'dead' : r < (i === over ? 0.12 : 0.45) ? 'hurt' : '';
  });
  const engines_left = f.sides.map((q, i) => {
    const e = {};
    for (const k in q.engines || {}) {
      let n = 0;
      for (let j = 0; j < q.engines[k]; j++) if (rnd() < (i !== over ? 0 : k === 'ladder' ? 0.3 : 0.5)) n++;
      if (n) e[k] = n;
    }
    return e;
  });
  // what an attack leaves behind on the walls
  const broke = [];
  if (walls) {
    const e = b.engines || {},
      hit = over ? 1 : 0.5;
    for (const g of at.gates)
      if (rnd() < ((e.ram || e.thrower ? 0.6 : 0.4) * hit) / firmness(g)) broke.push({ id: g.id, hp: 0, dead: true });
      else if (rnd() < 0.5) broke.push({ id: g.id, hp: Math.round(g.hp * (0.4 + 0.5 * rnd())), dead: false });
    const p = 0.02 + 0.06 * Math.min(3, e.thrower || 0) + (over ? 0.03 : 0);
    for (const q of f.world.pieces.values())
      if (!q.dead && (!f.place || !q.place || q.place === f.place) && (q.kind === 'wall' || q.kind === 'tower') && rnd() < p / firmness(q))
        broke.push({ id: q.id, hp: rnd() < 0.5 ? 0 : Math.round(q.hp * 0.5), dead: false });
    for (const q of broke) if (q.hp <= 0) q.dead = true;
  }
  const sides = f.sides.map((q, i) => {
    const dead = {},
      came = { ...q.units };
    for (const k in came) if (came[k] - (left[i][k] || 0) > 0) dead[k] = came[k] - (left[i][k] || 0);
    return {
      owner: q.owner,
      came,
      dead,
      fled: {},
      left: { ...left[i] },
      engines: engines_left[i],
      hero: q.hero ? { id: heroId(q.hero), state: heroes[i] === 'dead' ? 'dead' : heroes[i] ? 'wounded' : 'well' } : null,
    };
  });
  // what the sums say won it, as deeds of each side; prisoners; the wood under the oil; a burnt camp
  const parts = {},
    deed = [{}, {}],
    n = f.sides.map((q) => count(q.units)),
    big = Math.min(n[0], n[1]);
  if (n[0] && n[1]) {
    odds(f, at, parts);
    const put = (v, key, less = key) => {
      if (Math.abs(v) > 0.02) deed[v > 0 ? 1 : 0][v > 0 ? key : less] = Math.abs(v) * big;
    };
    for (const [k, v] of Object.entries(parts)) {
      if (k === 'form')
        for (const i of [0, 1]) {
          const d = extra(f.sides[i], f.sides[1 - i], walls),
            best =
              f.sides[i].form && ['shields', 'loose', 'wedge'].find((z) => Object.keys(f.sides[i].units).some((q) => form_of(f.sides[i], q) === z));
          if (best && d.form > 0.02) deed[i][best] = d.form * big;
        }
      else if (k === 'breaks') put(v, 'wedge');
      else if (k === 'oil' || k === 'ditch') {
        if (v > 0.02) deed[0][k] = v * big;
      } else if (k !== 'fed') put(v, k);
    }
    if (walls) deed[0].walls = 0.3 * big;
    for (const i of [0, 1]) if (n[i] > n[1 - i] * 1.25) deed[i].number = n[i] - n[1 - i];
    const m = f.sides.map((q, i) =>
        full(f)
          ? force(q.units, f.sides[1 - i].units) / force(q.units, {})
          : strength(q.units, f.sides[1 - i].units, 1, walls) / strength(q.units, f.sides[1 - i].units, 1, true),
      ),
      v = Math.log(m[1] / m[0]);
    if (!walls) put(v, 'kinds');
    f.sides.forEach((q, i) => {
      if (q.hero) deed[i].hero = 0.15 * big;
    });
  }
  const you = f.sides.findIndex((q) => q.control === 'player' || q.owner === 'you'),
    why = why_of(deed, you, over, n);
  const lost = 1 - over,
    gone = {},
    lw = left[over];
  for (const k in f.sides[lost].units) {
    const v = (f.sides[lost].units[k] - (left[lost][k] || 0)) * Q.war.taken;
    if (v > 0) gone[k] = v;
  }
  const taken = taken_of(gone, (lw.rider || 0) + (lw.knight || 0) > 3, home && over === 1);
  for (const k in taken) taken[k] = Math.min(taken[k], sides[lost].dead[k] || 0);
  const wood = walls && at.oil ? Math.min(a.wood ?? 6 * WAR.work.oil.wood, WAR.work.oil.wood * (1 + Math.floor(rnd() * 3)) * Math.min(2, at.oil)) : 0,
    spent = { wood: Math.floor(wood / WAR.work.oil.wood) * WAR.work.oil.wood };
  const burnt =
    !home && b.raid && !a.ambush && !b.ambush
      ? Math.round(Math.min(1, over ? 0.7 + 0.5 * rnd() : 0.6 * rnd() * ((a.units.scout || 0) > 0 ? 0.5 : 1)) * 100) / 100
      : 0;
  return {
    over,
    quick: true,
    left,
    engines_left,
    heroes,
    broke,
    note: '',
    why,
    taken,
    spent,
    burnt,
    t: 0,
    place: f.place || '',
    sides,
    keep: home && over ? 0 : 1,
    best: [],
    plans: [],
  };
}
