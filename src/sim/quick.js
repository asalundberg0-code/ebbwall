// A fight nobody watches, decided in an instant. resolve(the argument of Battle.field) -> the report of a battle, quick: true.
// The numbers come from some thousand real fights (test/field.mjs quick compares the two). Same seed, same answer.

import { firmness, is_fort } from './upgrade.js';
import { WAR } from './defs.js';
import { why_of, taken_of, side_of, form_of } from './deeds.js';

// 0 shoots, 1 spear, 2 blade, 3 light, 4 horse
const CLASS = { archer: 0, bowman: 0, spear: 1, footman: 1, raider: 3, mason: 3, crew: 3, digger: 3, knight: 4, crossbow: 0, pike: 1, rider: 4, scout: 3, sapper: 3 };
export const Q = {
  worth: { archer: 0.97, bowman: 1.19, spear: 1.04, footman: 0.62, swords: 1.84, armoured: 2.42, raider: 0.61, knight: 3.18, captain: 2.6, guard: 3, redlord: 9, lord: 4, crew: 0.35, digger: 0.45, mason: 0.12 },
  // how well one kind does against another in the open
  match: [[0.06, 0.73, 1.04, 1.32, 0.74], [0.78, 0.96, 1.07, 0.59, 1.52], [0.61, 0.95, 0.83, 1.58, 0.95], [1.28, 0.64, 0.57, 0.99, 0.81], [1.1, 0.78, 1.39, 1.45, 1.04]],
  field: { k: 6.47, home: -0.14, mix: -0.1, hero: [0.24, 0.12, 0.18] },
  storm: { k: 2.69, bare: -1, wall: -0.12, stone: 0.41, high: 0.8, tower: 0.1, trap: 0.12, bows: 1.15, ladder: 0.22, ram: 0.2, big: 0.12, none: -0.39, horse: 0.73, hero: [0.32, 0.2, 0.15], home_hero: [0.13, 0, 0.15] },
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
    field: [{ k: 1.41, c: -0.36, come: { fen: 0.56, crag: -0.14, vale: 1.35, ember: 2, mere: -2.1, holt: -1.43, tor: -0.79 }, stand: { fen: -0.08, crag: 1.36, vale: -1.06, ember: -0.68, mere: 2.64, holt: 2.52, tor: 1.12 } },
      { k: 1.54, c: 0.51, come: { fen: 1.56, crag: -0.46, vale: 0.5, ember: 0.15, mere: -0.36, holt: -1.07, tor: -0.88 }, stand: { fen: -1.85, crag: 0.3, vale: -0.81, ember: -0.51, mere: -0.23, holt: 0.98, tor: -0.07 } }],
    storm: [{ k: 2.13, c: -0.81, come: { fen: 1.35, crag: 0.48, vale: 0.05, ember: 0.95, mere: -0.72, holt: -0.83, tor: -1.07 }, stand: { fen: 0.82, crag: 1.74, vale: -0.25, ember: -3.13, mere: -0.91, holt: 4.38, tor: -0.1 } },
      { k: 1.87, c: -0.38, come: { fen: 0.43, crag: -0.68, vale: -0.5, ember: 0.25, mere: -0.82, holt: -1.19, tor: -1.94 }, stand: { fen: -0.05, crag: 2.35, vale: -0.46, ember: -2.22, mere: -3.31, holt: 2.53, tor: -0.44 } }],
  },
  // the winner's losses in an even fight, how fast they shrink with a better one, the loser's losses
  lose: { field: [0.4, 0.57, 0.8], storm: [0.36, 0.95, 0.85] },
};
const HERO = { ysolt: 0, bram: 1, wren: 2 };
const heroId = h => !h ? '' : String(typeof h === 'string' ? h : h.id || h.name).replace('hero_', '').toLowerCase();

const count = u => { let n = 0; for (const k in u) n += u[k] || 0; return n; };
function strength(u, foe, horse = 1, plain = false) {
  const n = count(foe) || 1, share = [0, 0, 0, 0, 0], more = [];
  for (const k in foe) if (Q.kind[k]) more.push(k); else share[CLASS[k] ?? 2] += foe[k] / n;
  let s = 0;
  for (const k in u) {
    const c = CLASS[k] ?? 2, K = Q.kind[k], out = K ? K.out : Q.match[c]; let m = 1;
    if (!plain) { m = 0; for (let j = 0; j < 5; j++) m += share[j] * out[j]; for (const q of more) m += foe[q] / n * out[CLASS[q]] * Q.kind[q].in[c]; }
    s += (u[k] || 0) * (K ? K.worth : Q.worth[k] ?? 1) * m * (c === 4 ? horse : 1);
  }
  return Math.max(s, 0.01);
}
// What shapes, rank, gear, supply and food add to one side against the other, part by part, in the log of its strength.
function extra(a, b, plain) {
  const o = { form: 0, breaks: 0, rank: 0, gear: 0, hunger: 0, fed: 0 }, n = count(a.units) || 1, m = side_of(a), W = Q.war;
  if (m) {
    for (const k in a.units) { const r = m.rank(k), f = a.units[k] / n; o.rank += f * Math.log((1 + WAR.rank.harm * r) * (1 + WAR.rank.health * r)); }
    o.rank *= W.rank; o.gear = W.gear * Math.log(m.gear * m.coat); for (const k in a.units) o.gear += W.gear * a.units[k] / n * Math.log(m.art(k) * m.hide(k)); o.hunger = W.supply * Math.log(m.harm);
    o.fed = W.fed * ((Number.isFinite(+a.fed) ? Math.max(0, Math.min(1, +a.fed)) : 0.5) - 0.5) * 2;
  }
  if (a.form && !plain) {
    const foe = [0, 0, 0], nf = count(b.units) || 1; let wall = 0;
    for (const k in b.units) { const c = CLASS[k] ?? 2; foe[c === 0 ? 0 : c === 4 ? 2 : 1] += b.units[k] / nf; if (b.form && form_of(b, k) === 'shields') wall += b.units[k] / nf; }
    for (const k in a.units) { const f = form_of(a, k), F = Q.form[f], w = a.units[k] / n; if (!F) continue; for (let j = 0; j < 3; j++) o.form += w * foe[j] * F[j]; if (f === 'wedge') o.breaks += w * wall * Q.form.breaks; }
  }
  return o;
}
// Several kinds together are more than their sum. 0 one kind .. 1 four alike.
function mixed(u) { const n = count(u) || 1, c = [0, 0, 0, 0]; for (const k in u) { const x = CLASS[k] ?? 2; c[x === 4 ? 3 : x === 3 ? 2 : x] += u[k] / n; } return (1 - c.reduce((a, v) => a + v * v, 0)) / 0.75; }

// What stands in the way at a place.
export function works(world, place) {
  const o = { len: 0, stone: 0, high: 0, towers: 0, traps: 0, gates: [], keep: null, oil: 0, stakes: 0, ditch: 0 };
  if (!world || !world.pieces) return o;
  let stronger = 0, length = 0;
  for (const q of world.pieces.values()) {
    if (q.dead || (place && q.place && q.place !== place)) continue;
    if (is_fort(q)) { const w = q.kind === 'wall' ? q.w : 6; length += w; stronger += w * (firmness(q) - 1) * (q.share?.() ?? 1); }
    if (q.kind === 'wall') { o.len += q.w; if (q.mat === 'stone') o.stone += q.w; o.high += q.h * q.w; }
    else if (q.kind === 'tower') o.towers++; else if (q.kind === 'trap') { if (WAR.work[q.sub]) o[q.sub]++; else o.traps++; } else if (q.kind === 'gate') o.gates.push(q);
  }
  if (place && o.len && world.wide_open?.(place)) o.len = length = 0;
  o.reinforced = length ? 0.45 * stronger / length : 0;
  o.high = o.len ? o.high / o.len : 0; o.stone = o.len ? o.stone / o.len : 0;
  return o;
}
// The balance of a fight: above 0 the comer is the stronger. In units of e: the chance is 1 / (1 + exp(-x)).
// who they are: nothing when no lord is in it
function manner(f, kind, x) {
  const [a, b] = f.sides, L = Q.lord[kind][a.plain || b.plain ? 0 : 1], known = L.stand[a.owner] !== undefined || L.come[b.owner] !== undefined;
  return known ? L.k * x + L.c + (L.stand[a.owner] || 0) + (L.come[b.owner] || 0) : x;
}
export function odds(f, at = null, parts = null) {
  const [a, b] = f.sides, h0 = HERO[heroId(a.hero)], h1 = HERO[heroId(b.hero)], W = Q.war, note = (k, v) => { if (parts) parts[k] = (parts[k] || 0) + v; return v; };
  const plus = plain => { const p = extra(a, b, plain), q = extra(b, a, plain); let v = 0; for (const k in p) v += note(k, q[k] - p[k]); return v; };
  if (!a.home || !(at = at || works(f.world, f.place)).len || at.len < 25) {
    const F = Q.field, x = Math.log(strength(b.units, a.units) / strength(a.units, b.units)) + F.mix * (mixed(b.units) - mixed(a.units));
    let y = plus(false);
    if (!a.home) {
      if (a.ambush || b.ambush) { const s = a.ambush ? 1 : 0, eyes = (f.sides[s].units.scout || 0) > 0 ? WAR.ambush.eyes : 1; y += note('ambush', (s ? -1 : 1) * W.ambush * eyes); }
      else if (b.raid) y += note('raid', W.raid * ((a.units.scout || 0) > 0 ? WAR.raid.eyes : 1));
    }
    return manner(f, 'field', F.k * (x + y + (h1 !== undefined ? F.hero[h1] : 0) - (h0 !== undefined ? F.hero[h0] : 0)) + (a.home ? Q.storm.bare : F.home));
  }
  const S = Q.storm, e = b.engines || {}, n1 = count(b.units), eng = Math.min(1.5, ((e.ladder || 0) + (e.long_ladder || 0)) / Math.max(2, n1 / 14)), men = (a.units.archer || 0) + (a.units.bowman || 0);
  let x = Math.log(strength(b.units, a.units, S.horse, true) / strength(a.units, b.units, 1, true));
  x -= (at.reinforced || 0) + S.wall + S.stone * at.stone + S.high * (at.high - 2.2) + S.tower * Math.min(16, at.towers) + S.trap * at.traps + S.bows * (men / Math.max(1, count(a.units)) - 0.4);
  x += S.ladder * eng + S.ram * Math.min(2, e.ram || 0) + S.big * Math.min(3, (e.tower || 0) + (e.thrower || 0) * (b.arts?.stone || 1)) - (count(e) ? 0 : S.none);
  const share = c => { let n = 0; for (const k in b.units) if ((CLASS[k] ?? 2) === c) n += b.units[k]; return n / Math.max(1, n1); };
  x += plus(true) - note('oil', W.oil * Math.min(2, at.oil || 0)) * 1 - W.stakes * share(4) * Math.min(1, (at.stakes || 0) / 4) - note('ditch', W.ditch * Math.min(3, at.ditch || 0)) + note('sap', !(at.ditch || at.stakes) ? 0 : W.sapper * Math.min(1, (b.units.sapper || 0) / Math.max(1, n1) * 5));
  return manner(f, 'storm', S.k * (x + (h1 !== undefined ? S.hero[h1] : 0) - (h0 !== undefined ? S.home_hero[h0] : 0)));
}

export function resolve(f) {
  let s = ((f.seed || 1) ^ 0x5bd1e995) >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  rnd();
  const [a, b] = f.sides, home = !!a.home, at = home ? works(f.world, f.place) : null, walls = home && at.len >= 25;
  const x = !count(a.units) ? 50 : !count(b.units) ? -50 : odds(f, at), over = rnd() < 1 / (1 + Math.exp(-x)) ? 1 : 0;
  // the closer, the dearer; a win against the odds is dearest
  const edge = over ? x : -x, L = Q.lose[walls ? 'storm' : 'field'], win = Math.min(0.85, L[0] * (home && over ? 1.25 : 1) * Math.exp(-Math.max(-1.2, edge) / 3 * L[1])) * (0.75 + 0.5 * rnd()), beat = Math.min(1, L[2] * (0.85 + 0.3 * rnd()));
  const share = [0, 0]; share[over] = win; share[1 - over] = over && home ? 1 : beat;
  const side = (u, sh, kinds = {}) => { for (const k in u) { let n = 0; const frail = CLASS[k] === 0 || k === 'crew' ? 0.8 : k === 'knight' ? 0.85 : 1.1; for (let j = 0; j < u[k]; j++) if (rnd() >= Math.min(1, sh >= 1 ? 1 : sh * frail)) n++; if (n) kinds[k] = n; } return kinds; };
  const left = [side(a.units, share[0]), side(b.units, share[1])];
  const heroes = f.sides.map((q, i) => { if (!q.hero) return ''; const r = rnd(); return r < (i === over ? 0.01 : 0.07) ? 'dead' : r < (i === over ? 0.12 : 0.45) ? 'hurt' : ''; });
  const engines_left = f.sides.map((q, i) => { const e = {}; for (const k in q.engines || {}) { let n = 0; for (let j = 0; j < q.engines[k]; j++) if (rnd() < (i !== over ? 0 : k === 'ladder' ? 0.3 : 0.5)) n++; if (n) e[k] = n; } return e; });
  // what an attack leaves behind on the walls
  const broke = [];
  if (walls) {
    const e = b.engines || {}, hit = over ? 1 : 0.5;
    for (const g of at.gates) if (rnd() < (e.ram || e.thrower ? 0.6 : 0.4) * hit / firmness(g)) broke.push({ id: g.id, hp: 0, dead: true }); else if (rnd() < 0.5) broke.push({ id: g.id, hp: Math.round(g.hp * (0.4 + 0.5 * rnd())), dead: false });
    const p = 0.02 + 0.06 * Math.min(3, e.thrower || 0) + (over ? 0.03 : 0);
    for (const q of f.world.pieces.values()) if (!q.dead && (!f.place || !q.place || q.place === f.place) && (q.kind === 'wall' || q.kind === 'tower') && rnd() < p / firmness(q)) broke.push({ id: q.id, hp: rnd() < 0.5 ? 0 : Math.round(q.hp * 0.5), dead: false });
    for (const q of broke) if (q.hp <= 0) q.dead = true;
  }
  const sides = f.sides.map((q, i) => { const dead = {}, came = { ...q.units }; for (const k in came) if (came[k] - (left[i][k] || 0) > 0) dead[k] = came[k] - (left[i][k] || 0); return { owner: q.owner, came, dead, fled: {}, left: { ...left[i] }, engines: engines_left[i], hero: q.hero ? { id: heroId(q.hero), state: heroes[i] === 'dead' ? 'dead' : heroes[i] ? 'wounded' : 'well' } : null }; });
  // what the sums say won it, as deeds of each side; prisoners; the wood under the oil; a burnt camp
  const parts = {}, deed = [{}, {}], n = f.sides.map(q => count(q.units)), big = Math.min(n[0], n[1]);
  if (n[0] && n[1]) {
    odds(f, at, parts);
    const put = (v, key, less = key) => { if (Math.abs(v) > 0.02) deed[v > 0 ? 1 : 0][v > 0 ? key : less] = Math.abs(v) * big; };
    for (const [k, v] of Object.entries(parts)) {
      if (k === 'form') for (const i of [0, 1]) { const d = extra(f.sides[i], f.sides[1 - i], walls), best = f.sides[i].form && ['shields', 'loose', 'wedge'].find(z => Object.keys(f.sides[i].units).some(q => form_of(f.sides[i], q) === z)); if (best && d.form > 0.02) deed[i][best] = d.form * big; }
      else if (k === 'breaks') put(v, 'wedge'); else if (k === 'oil' || k === 'ditch') { if (v > 0.02) deed[0][k] = v * big; } else if (k !== 'fed') put(v, k);
    }
    if (walls) deed[0].walls = 0.3 * big;
    for (const i of [0, 1]) if (n[i] > n[1 - i] * 1.25) deed[i].number = n[i] - n[1 - i];
    const m = f.sides.map((q, i) => strength(q.units, f.sides[1 - i].units, 1, walls) / strength(q.units, f.sides[1 - i].units, 1, true)), v = Math.log(m[1] / m[0]);
    if (!walls) put(v, 'kinds');
    f.sides.forEach((q, i) => { if (q.hero) deed[i].hero = 0.15 * big; });
  }
  const you = f.sides.findIndex(q => q.control === 'player' || q.owner === 'you'), why = why_of(deed, you, over, n);
  const lost = 1 - over, gone = {}, lw = left[over];
  for (const k in f.sides[lost].units) { const v = (f.sides[lost].units[k] - (left[lost][k] || 0)) * Q.war.taken; if (v > 0) gone[k] = v; }
  const taken = taken_of(gone, (lw.rider || 0) + (lw.knight || 0) > 3, home && over === 1);
  for (const k in taken) taken[k] = Math.min(taken[k], sides[lost].dead[k] || 0);
  const wood = walls && at.oil ? Math.min(a.wood ?? 6 * WAR.work.oil.wood, WAR.work.oil.wood * (1 + Math.floor(rnd() * 3)) * Math.min(2, at.oil)) : 0, spent = { wood: Math.floor(wood / WAR.work.oil.wood) * WAR.work.oil.wood };
  const burnt = !home && b.raid && !a.ambush && !b.ambush ? Math.round(Math.min(1, over ? 0.7 + 0.5 * rnd() : 0.6 * rnd() * ((a.units.scout || 0) > 0 ? 0.5 : 1)) * 100) / 100 : 0;
  return { over, quick: true, left, engines_left, heroes, broke, note: '', why, taken, spent, burnt, t: 0, place: f.place || '', sides, keep: home && over ? 0 : 1, best: [], plans: [] };
}
