// Fire of ages 2 to 7: cover, pinning, shells, ammunition, smoke; and FIGHT, the numbers that give a fight its length and its breaking points
// (docs/full/war.md 4 and 5). All of it works on a running Field battle b; field.js calls it, POWERS and STRATEGY may.
// Works for the player: cover saves men, fire pins men, pinned men can be taken from the side.
import { row_of, wheel, newer, WEAPON } from './units.js';
import { ROLE_IDS, WEAP_IDS } from './armies.js';
import { powder_k } from './sky.js';
import { N, HALF, V, clamp, fort_age, LADDER_BLAST } from './piece.js';
import { Defs } from './defs.js';
import { calm } from './strategy.js';
import { TRAIT, dome_stops, trait_hit, sets_fire } from './traits.js';

// Read only when a side has a plan (b.hot): fights without one are those of the old game, to the last man.
export const FIGHT = {
  harm: 0.085, // blows: THE knob for how long a fight lasts
  shot: 0.22, // arrows, bolts and balls: they have only the time it takes to walk up
  burst: 0.4, // what comes down at once: the first blow of a charge, shells, stones, oil, set spears
  storm: { harm: 0.075, shot: 0.24, burst: 0.26, slow: 0.68, wall: 0.1, breaks: 0.7, share: 0.3, yield: 0.25, low: 0.8, foot: 7, inside: [8, 34, 10], late: { from: 420, per: 90, most: 5 }, end: 570, quiet: [45, 120] }, // the same three at a castle, where men come up a few at a time; slow: times all three up to the third age; wall: harm to doors and walls; breaks: share left when a storming group falls back; yield: share of its men left when a castle gives up; late: from this second all harm grows by 1 x every per seconds; quiet: seconds without a blow after which storming men with no way in go home, and those still at work
  heart: 0.9, // nerve lost for each man lost, x the old game: a line gives way before it is dead
  start: { field: 42, raid: 15, ambush: 18, land: 30 }, // tiles between the two at the start
  figures: 1000, // most figures of both sides together
  small: 400, // and in every other fight that runs beside a big one of yours, or among kings (far.js)
  // courage: share of a group's own nerve below which it is Shaken and Breaking
  steps: [0.66, 0.33],
  shaken: 0.9, // harm it does from then on
  fall_back: 14, // tiles behind its own side
  rally_quiet: 12, // seconds without a man lost
  rally_share: 0.4, // of its men must stand
  rally_nerve: 0.45,
  back_nerve: 0.32, // what is left to them on the way back
  away: 0.25, // harm to men who fall back: they are off and spread out
  rally_most: 50, // seconds after which a group that found no quiet goes home
  shock_near: 10, // friends this near to a group that runs
  shock_nerve: 0.05, // lose this
  cheer: 0.05, // and foes gain this
  fresh_near: 12, // unless a fresh group stands this near
  // a charge that goes home: nerve lost by those who are struck from ahead, from the side, from behind; lost by horses that run onto set spears;
  // every: seconds until the same group can do it again; foot: share for men on foot; throw: tiles a man is thrown back
  crash: { front: 0.08, side: 0.2, behind: 0.3, stopped: 0.1, every: 9, foot: 0.5, throw: 1.1 },
  // pinned: k x share of the group's health a shot would take without FIGHT.harm x WEAPON.pin; calm: lost a second, near a hero or behind good cover calm2
  pin: { k: 3, calm: 0.08, calm2: 0.16, at: 0.5, speed: 0.45, shoot: 0.6, arrow: 0.1 },
  // spread: share of the distance a shell goes astray, x seen when a scout has the target in sight, x wall at walls; own: share of harm to one's own men
  shell: { spread: 0.045, seen: 0.5, wall: 0.4, own: 0.35, craters: 60, most: 400, eyes: 26 },
  ammo: { gun: 16, siege: 12, salvo: 14 },
  near: 0.6, // full harm up to this share of the range, falling to `far` at its end
  far: 0.6,
  smoke: 0.3, // share of shots that find their man through smoke
  dig: { time: 12, cover: 0.35 },
  hill: 0.5, // harm for each step a man stands above the other: a hill is worth holding
  hill_shot: 0.1, // the same for whoever shoots down at them, for each step up to 4
  round: 22, // tiles to the side when a group walks round
  aim: { field: [110, 210], storm: [240, 480], sea: [150, 270] }, // seconds, middle half of all fights
};
// Words for g.mood, 0 to 3.
export const MOODS = ['Steady', 'Shaken', 'Breaking', 'Running'];

// Cover of a tile, in hundredths. 50 and more helps from all sides, less only against fire from ahead.
export const COVER = { crater: 25, wood: 30, rubble: 40, house: 50, trench: 65, bunker: 80 };

const DIE = 10,
  T = N * N,
  GN = N / 2,
  FOOT = 0,
  HORSE = 1,
  STEEL = 3;
const tile = (x, y) => clamp(Math.floor(y + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1);

// What the columns of the battle do not have, by kind; made once.
const tables = new WeakMap();
const more = (b) => {
  const K = b.kinds_of();
  let t = tables.get(K);
  if (t && t.n === K.length) return t;
  const R = K.map(row_of);
  t = {
    n: K.length,
    age: R.map((r) => r?.age || 1),
    role: R.map((r) => r?.role || 'assault'),
    steel: R.map((r) => r?.body === 'steel'),
    pierce: R.map((r) => r?.pierce || 0),
    eyes: R.map((r) => !!r && (r.role === 'scout' || !!r.call)),
    ammo: R.map((r) =>
      !r || r.age < 2 ? 255 : r.role === 'siege' ? FIGHT.ammo.siege : r.role !== 'gun' ? 255 : r.splash > 3 ? FIGHT.ammo.salvo : FIGHT.ammo.gun,
    ), // the wide ones fire salvoes
    heavy: R.map((r) => !!r && r.age > 1 && (r.role === 'gun' || r.role === 'siege')),
  };
  tables.set(K, t);
  return t;
};
const weapon = (b, k) => WEAPON[WEAP_IDS[b.u_weap[k]]] || WEAPON.ball;
export const ammo_of = (b, k) => more(b).ammo[k]; // 255 = enough
export const is_heavy = (b, k) => more(b).heavy[k];
export { wheel, newer };
export const role_name = (b, k) => more(b).role[k] || ROLE_IDS[0];

// ---------------------------------------------------------------- cover

// Woods, houses and rubble of the field, laid out when somebody first asks.
function cover_map(b) {
  if (b.cover_) return b.cover_;
  const M = (b.cover_ = b.laid_?.slice() || new Uint8Array(T));
  for (const q of b.w.trees || []) M[tile(q.x, q.y)] = Math.max(M[tile(q.x, q.y)], COVER.wood);
  for (const q of b.w.pieces.values()) {
    if (q.kind === 'trap') continue;
    const c = q.dead ? COVER.rubble : q.kind === 'house' || q.kind === 'keep' ? COVER.house : 0;
    if (!c) continue;
    for (const t of q.tiles())
      if (q.dead) M[t] = Math.max(M[t], c);
      else
        for (const d of [1, -1, N, -N]) {
          const z = t + d;
          if (z < 0 || z >= T || (Math.abs(d) === 1 && Math.floor(z / N) !== Math.floor(t / N)) || b.shut[z] !== 0) continue;
          M[z] = Math.max(M[z], c);
        }
  }
  return M;
}
export function lay_cover(b, x, y, c) {
  const M = cover_map(b),
    t = tile(x, y);
  M[t] = Math.max(M[t], c);
  // craters and trenches are kept apart: the rest is laid out anew when a house falls
  const L = (b.laid_ ||= new Uint8Array(T));
  L[t] = Math.max(L[t], c);
}
export const cover_on = (b, x, y) => cover_map(b)[tile(x, y)];
// Share of a shot that man i's cover takes, 0 to 1. from: the man who shoots; without him the cover from ahead.
export function cover_at(b, i, from = -1) {
  if (b.at[i] > 0) return b.cov[i] * (b._burnt.has(b.at[i]) ? 0.35 : 1);
  let c = cover_map(b)[tile(b.px[i], b.py[i])];
  for (const q of b.works || []) if (q.def?.cover > c / 100 && q.state === 'ready' && b._in_work(q, i, 0.6)) c = q.def.cover * 100;
  if (c < TRAIT.dig.cover && b.traits && b.groups[b.group[i]]?.still >= TRAIT.dig.after) c = TRAIT.dig.cover;
  if (!c) return 0;
  if (c < 50 && from >= 0 && Math.cos(Math.atan2(b.px[from] - b.px[i], b.py[from] - b.py[i]) - b.face[i]) < 0) return 0;
  return c / 100;
}

// ---------------------------------------------------------------- smoke

// Hides what is behind it: {p, r} for `secs` seconds.
export function smoke(b, p, r = 9, secs = 20) {
  (b.smokes ||= []).push({ p: V(p.x, p.y), r, until: b.t + secs });
  b.events.push({ e: 'smoke', p: V(p.x, p.y), r, secs });
}
// Share of shots that get through from a to d.
export function haze(b, ax, ay, dx, dy) {
  const S = b.smokes;
  if (!S || !S.length) return 1;
  for (let k = S.length - 1; k >= 0; k--) if (S[k].until <= b.t) S.splice(k, 1);
  const x = dx - ax,
    y = dy - ay,
    l = x * x + y * y || 1;
  for (const s of S) {
    const u = clamp(((s.p.x - ax) * x + (s.p.y - ay) * y) / l, 0, 1);
    if (Math.hypot(ax + x * u - s.p.x, ay + y * u - s.p.y) < s.r * 0.8) return FIGHT.smoke;
  }
  return 1;
}

// ---------------------------------------------------------------- pinned

// Harm that falls on a group makes it keep its heads down. Horses cannot be pinned, machines half.
export function pin(b, j, harm, k) {
  const g = b.groups[b.group[j]],
    body = b.u_body[b.kind[j]];
  if (!g || !(k > 0) || body === HORSE || b.at[j] > 0 || g.steady?.until > b.t) return;
  const was = g.pin || 0;
  g.pin = Math.min(1, was + ((harm * k * FIGHT.pin.k) / Math.max(1, g.alive * b.u_hp[b.kind[j]])) * (body === STEEL ? 0.5 : 1));
  if (was <= FIGHT.pin.at && g.pin > FIGHT.pin.at) b.events.push({ e: 'pinned', group: g.id, side: g.side, p: V(g.p.x, g.p.y) });
}
export const pinned = (g) => (g.pin || 0) > FIGHT.pin.at;
// Twice a second for every group.
export function unpin(b, g) {
  if (!g.pin) return;
  const good = g.hero_near || (g.men.length > 0 && cover_on(b, g.p.x, g.p.y) >= COVER.trench);
  g.pin = Math.max(0, g.pin - (good ? FIGHT.pin.calm2 : FIGHT.pin.calm) / 2);
}

// ---------------------------------------------------------------- shots that strike at once

const fade = (b, k, d) => {
  const r = Math.max(1, b.u_range[k]),
    u = (d / r - FIGHT.near) / (1 - FIGHT.near);
  return u <= 0 ? 1 : 1 - (1 - FIGHT.far) * Math.min(1, u);
};
// Harm of man i's shot at man j at distance d, before cover.
function harm_of(b, i, j, d) {
  const t = more(b),
    k = b.kind[i],
    kf = b.kind[j];
  return (
    b.u_dmg[k] *
    b.lv[i] *
    wheel(t.role[k], t.role[kf], t.age[k]) *
    newer(t.role[k], t.age[k], t.steel[k], t.age[kf], t.steel[kf]) *
    fade(b, k, d) *
    (b.home ? 1 : 1 + FIGHT.hill_shot * clamp(b.pz[i] - b.pz[j], -4, 4)) *
    b.R(0.7, 1.3) *
    (1 - b.u_arm[kf] * (1 - t.pierce[k])) *
    powder_k(b, t.age[k]) *
    b.spirit_of(i) *
    b.surprise_of(i)
  );
}
// One flash for the eye and ear, not one for each man: at most two a second from a group.
function salvo(b, i, j) {
  const g = b.groups[b.group[i]];
  if (!g) return;
  g.salvo_n = (g.salvo_n || 0) + 1;
  if (b.t - (g.salvo_t ?? -9) < 0.5) return;
  b.events.push({
    e: 'salvo',
    group: g.id,
    to: b.group[j],
    n: g.salvo_n,
    weap: WEAP_IDS[b.u_weap[b.kind[i]]],
    kind: b.kind[i],
    p: V(b.px[i], b.py[i]),
    y: b.pz[i] + 0.6,
    q: V(b.px[j], b.py[j]),
    qy: b.pz[j] + 0.4,
  });
  g.salvo_t = b.t;
  g.salvo_n = 0;
}
// A ball, a burst, a bolt or a beam: no object flies, it strikes now.
export function fire(b, i, j) {
  const k = b.kind[i],
    w = weapon(b, k),
    side = b.team[i],
    x = b.px[j],
    y = b.py[j],
    d = Math.hypot(x - b.px[i], y - b.py[i]);
  b.face[i] = Math.atan2(x - b.px[i], y - b.py[i]);
  const all = harm_of(b, i, j, d) * haze(b, b.px[i], b.py[i], x, y),
    c = cover_at(b, j, i),
    h = all * (1 - c * (1 - w.cover)),
    hk = h * b.k_shot, // b.hurt and the count take FIGHT.harm off everything
    by = side ? 'theirs' : 'arrows';
  salvo(b, i, j);
  if (c > 0 && w.cover < 1) b._note(1 - side, 'cover', (all - h) * b.k_shot, b.kind[j]);
  b._note(side, 'shots', hk, b.kind[j]);
  pin(b, j, h, w.pin);
  const r = b.u_splash[k];
  if (r > 0) for (const q of men_near(b, 1 - side, x, y, r)) if (q !== j) b.hurt(q, hk * 0.5, by, b.at[i]);
  b._who = i;
  b.hurt(j, hk, by, b.at[i]);
  if (b.traits) trait_hit(b, i, j);
}

// ---------------------------------------------------------------- shells

// Living men of a side on the ground within r of a point.
export function men_near(b, side, x, y, r) {
  const out = [],
    h = b._head[side],
    c = (v) => clamp((v + HALF) >> 1, 0, GN - 1);
  for (let gy = c(y - r); gy <= c(y + r); gy++)
    for (let gx = c(x - r); gx <= c(x + r); gx++)
      for (let j = h[gy * GN + gx]; j >= 0; j = b._nxt[j]) if (b.act[j] < DIE && Math.hypot(b.px[j] - x, b.py[j] - y) < r) out.push(j);
  return out;
}
// Has the side a scout, or somebody who directs guns, with this place in sight?
export function seen_by(b, side, x, y) {
  const t = more(b);
  for (const g of b.groups) {
    if (g.side !== side || !g.alive || g.state === 'rout' || g.quit) continue;
    const i = g.men.find((m) => b.act[m] < DIE); // the dead stay in the list for half a second
    if (i === undefined || !t.eyes[b.kind[i]]) continue;
    if (Math.hypot(b.px[i] - x, b.py[i] - y) < FIGHT.shell.eyes && b._sees(b.px[i], b.py[i], b.pz[i] + 0.6, x, y, b._h(x, y) + 0.5)) return true;
  }
  return false;
}
// Man i sends a shell to a place. False when he has none left.
export function shell_at(b, i, x, y, { piece = 0, dmg = 0 } = {}) {
  if (b.ammo[i] === 0) return false;
  const k = b.kind[i],
    g = b.groups[b.group[i]],
    side = b.team[i],
    S = FIGHT.shell,
    d = Math.hypot(x - b.px[i], y - b.py[i]),
    heavy = is_heavy(b, k),
    off = d * S.spread * (piece ? S.wall : heavy && seen_by(b, side, x, y) ? S.seen : 1) * (g?.aimed > b.t ? 0.5 : 1),
    a = b.rnd() * Math.PI * 2,
    o = off * Math.sqrt(b.rnd()),
    p = V(clamp(x + Math.sin(a) * o, -61, 61), clamp(y + Math.cos(a) * o, -61, 61)),
    flame = WEAP_IDS[b.u_weap[k]] === 'flame';
  if (b.ammo[i] < 255 && --b.ammo[i] === 0 && g && !g.dry && g.men.every((m) => b.act[m] >= DIE || b.ammo[m] === 0)) {
    g.dry = 1;
    b.events.push({ e: 'empty', group: g.id, side, p: V(g.p.x, g.p.y) });
  }
  b.face[i] = Math.atan2(x - b.px[i], y - b.py[i]);
  const s = {
    kind: flame ? 'flame' : 'shell',
    from: { x: b.px[i], y: b.pz[i] + (heavy ? 1.1 : 0.7), z: b.py[i] },
    to: { x: p.x, y: b.w.height(p), z: p.y },
    t0: b.t,
    t1: b.t + (flame ? 0.3 : 0.3 + d / (heavy ? 24 : 40)),
    arc: flame ? 0.1 : heavy ? 1 + d * 0.16 : b.u_body[k] === FOOT ? 0.5 + d * 0.12 : 0.2,
    burst: true, // Field lands it, not Battle
    dmg: dmg || b.u_dmg[k] * b.lv[i] * b.R(0.8, 1.2) * b.spirit_of(i) * b.surprise_of(i),
    r: Math.max(0.6, b.u_splash[k]),
    k,
    side,
    piece,
    burns: sets_fire(b, k),
  };
  if (b.shots.length >= S.most) land(b, s);
  else b._shot(s);
  return true;
}
export function shell(b, i, j) {
  salvo(b, i, j);
  return shell_at(b, i, b.px[j], b.py[j]);
}
// The shells whose time has come. Called by Field before the arrows land.
export function land_shells(b) {
  const S = b.shots;
  for (let n = 0; n < S.length;) {
    const s = S[n];
    if (!s.burst || s.t1 > b.t) {
      n++;
      continue;
    }
    S[n] = S[S.length - 1];
    S.pop();
    land(b, s);
  }
}
const land = (b, s) =>
  (b.traits && s.kind !== 'flame' && dome_stops(b, s.side, V(s.to.x, s.to.z))) ||
  blast(b, V(s.to.x, s.to.z), {
    burns: s.burns,
    r: s.r,
    dmg: s.dmg,
    side: s.side,
    weapon: s.kind,
    role: more(b).role[s.k],
    age: more(b).age[s.k],
    steel: more(b).steel[s.k],
    pierce: more(b).pierce[s.k],
    piece: s.piece,
    // men fight more calmly in later ages (CALM), but walls are not to stand longer for it
    wall: s.piece && b.minds[s.side]?.script ? (WEAPON[s.kind] || WEAPON.shell).wall / calm(more(b).age[s.k], true) : null,
  });
// Something bursts at p: a shell, a bomb, help from outside. dmg in the scale of a soldier's (FIGHT.harm comes on top). side: whose it is, his own men get a share.
// weapon: row of WEAPON · role, age: for the wheel, '' = the same to all · wall: harm to pieces x (default the weapon's) · piece: the one it was meant for
export function blast(
  b,
  p,
  { r = 1.5, dmg = 40, side = 1, weapon: name = 'shell', role = '', age = 0, steel = false, pierce = 0, wall = null, piece = 0, own = FIGHT.shell.own, burns = false } = {},
) {
  const w = WEAPON[name] || WEAPON.shell,
    t = more(b),
    big = name !== 'flame' && r >= 1.2;
  let hit = 0;
  for (const s of [1 - side, side]) {
    const share = s === side ? own : 1;
    if (!share) continue;
    for (const j of men_near(b, s, p.x, p.y, r + 1.5)) {
      const kf = b.kind[j],
        d = Math.max(0, Math.hypot(b.px[j] - p.x, b.py[j] - p.y) - (b.u_body[kf] ? b.u_rad[kf] : 0));
      if (d > r || (b.at[j] > 0 && !piece && name === 'flame')) continue;
      const c = cover_at(b, j) * 0.5, // it comes from above
        all = dmg * share * (1 - (0.5 * d) / r) * (role ? wheel(role, t.role[kf], age) * newer(role, age, steel, t.age[kf], t.steel[kf]) : 1) * (1 - b.u_arm[kf] * (1 - pierce)) * b.R(0.8, 1.2),
        h = all * (1 - c * (1 - w.cover));
      if (s !== side) {
        hit++;
        b._note(side, 'shells', Math.min(h, b.hp[j] / (b.k_burst || 1)), kf);
      }
      pin(b, j, h, w.pin);
      b.hurt(j, h, 'burst', 0);
      if (burns && s !== side && b.groups[b.group[j]]) b.groups[b.group[j]].burn_t = b.t;
      if (big && b.act[j] < DIE) b.knock(j, p.x, p.y, 1.3 * (1 - d / r));
    }
  }
  for (const e of b.engines)
    if (e.state !== 'dead' && b.groups[e.group].side !== side && Math.hypot(e.p.x - p.x, e.p.y - p.y) < r + 0.6)
      b.hurt_engine(e, dmg * (b.hot && e.kind === 'ladder' ? LADDER_BLAST : 1), side ? 'theirs' : 'stone throwers', burns || name === 'flame');
  if (side === 1 && b.home) {
    const q = strikes(b, p, r, piece);
    if (q)
      b._strike_piece(
        q,
        dmg *
          (wall ?? w.wall) *
          (q.kind === 'house' ? 1 : (b.sides[0].hard ?? 1)) *
          (role === 'gun' && q.mat !== 'wood' && (q.kind !== 'house' || Defs.HOUSE_GUNS[q.sub]) ? Defs.FORT[fort_age(q)].field : 1),
        burns || name === 'flame' ? 'fire' : 'stone',
        p,
      );
  }
  let crater = false;
  if (big && b.shut[tile(p.x, p.y)] === 0 && (b.bangs = (b.bangs || 0) + 1) % 3 === 0) {
    crater = true;
    const C = (b.craters ||= []),
      c = { p: V(p.x, p.y), r: Math.min(2.2, r) };
    if (C.length < FIGHT.shell.craters) C.push(c);
    else C[(b.crater_n = ((b.crater_n ?? -1) + 1) % C.length)] = c;
    for (const [x, y] of [
      [0, 0],
      [0.9, 0],
      [-0.9, 0],
      [0, 0.9],
      [0, -0.9],
    ])
      lay_cover(b, p.x + x, p.y + y, COVER.crater);
  }
  b.events.push({ e: 'shell', p: V(p.x, p.y), y: b.w.height(p), r, kind: name, side, hit, crater });
  return hit;
}
// The piece a burst at p hurts: the one it was meant for if it is near enough, else whatever stands there.
function strikes(b, p, r, piece) {
  const q = piece && b.w.pieces.get(piece);
  if (q && !q.dead && q.dist(p) < r + 0.8) return q;
  const z = b.w.pieces.get(b.pid_at[tile(p.x, p.y)]);
  return z && !z.dead && z.kind !== 'trap' && b._its(z.id) ? z : null;
}
