// A siege as a small campaign (docs/full/war.md 11.2): the ring, the guns, the mine, the way that only this ground has, talk, storm.
// Shapes for pages and other packages: docs/built-siege.md. The old valley (no c.full) keeps its simple siege: old_step.
//   pl.siege = { by, army, t, food: days, way, ring 0..1, spirit 0..100, seen, mine, relief, last }   always there
//              + { why, front, own, stop, wait, half, nerve, calm, open, fell, hold, dug, ask, look }  as they are needed, all plain data
import { Defs } from './defs.js';
import { V, dist, clamp } from './piece.js';
import { count } from './city.js';
import { power } from './lords.js';
import { before } from './watch.js';
import * as Walls from './walls.js';
import { on_slot, power_event, show, part_of } from './slots.js';
import { town_real } from './towns.js';
import { fronts } from './plan.js';
import { FORTPLAN } from './atlas.js';
import { role_of, UNITS } from './units.js';
import { perk } from './power/kingdoms.js';
import { ERA } from './eras.js';
import { old_words, n_many } from './leaf.js';
import { harbour_of } from './waters.js';
import { intel_set, intel_of } from './intel.js';
import { siege_event } from './pace.js';
import { ask_player, add_ask } from './decide.js';
import { feel_add2, faith_add } from './power/relations.js';
import { gate_of, use_gate } from './power/spies.js';
import { take_prisoners, walk_home, vet_drop } from './war.js';
import { seat, seat_id } from './seat.js';
import { flat, kind_at } from './sky.js';
import { LATE_WAYS } from './late_ways.js';
import { late_here, late_fit, late_need, late_pace, late_done } from './siege_late.js';

const C = Defs.CITY,
  no = (why) => ({ ok: false, why });

// How many times their strength (townsfolk under arms counted) a storm needs, after the right work and through the right way in. Measured: test/storms.mjs
export const NEED = { great: 9, less: 1.3, more: 1.7, rifles: 0.2 }; // great: c.wall_of from which a castle is one of the strongest; rifles: more from the third age on
export const need_of = (wall, age) => Math.round((NEED[wall < NEED.great ? 'less' : 'more'] + (age > 2 ? NEED.rifles : 0)) * 10) / 10;
export function men_need(c, pl, by = 'you', units = null) {
  const wall = pl.siege?.need || c.wall_of(pl),
    I = intel_of(c, by, pl),
    n = need_of(wall, I.lvl > 1 ? Math.max(1, ...Object.keys(I.units).map((k) => UNITS[k]?.[1] || 1)) : c.age_of(by)),
    foe = I.lvl > 1 && power(I.units),
    U = units || (pl.siege?.by === by ? ringers(c, pl).map((a) => a.units) : []),
    have = foe > 0 && U.length ? U.reduce((x, u) => x + power(u), 0) / foe : null;
  return {
    n,
    have,
    few: have !== null && have < n * 0.93,
    words: `This wall needs about ${n} times their strength${have === null ? '' : `, you have ${have < 10 ? have.toFixed(1) : 'far more'}`}`,
  };
}
export const SIEGE = {
  close: 60, // seconds until the ring is closed, with men enough
  men: 1.2, // times the garrison = men enough
  tight: 0.7, // below this food and messengers slip in
  shut: 0.9, // from here on nobody gets out
  gun: 0.002, // share of a wall that one gun breaks in a second
  answer: 0.002, // how often a second one of their machines hits one of the guns; half as often when engineers keep them behind banks
  guns: 10, // more than this many find no room
  wide: 3, // pieces of the wall the guns take down before they are done
  dig: 140, // seconds for a mine, with eight engineers; in the middle of a storm it takes nearly twice as long (strategy.js)
  engineers: 4,
  brace: 60, // seconds those inside need for a second line behind the weak wall (forts.js, BRACE)
  fewer: [1, 1, 1, 0.7, 0.5, 0.4, 0.25, 0.1], // by age: one soldier of a late age does the work of many, and an army has fewer of them
  found: 0.4, // how often their engineers find the tunnel
  talks: 25, // spirit at which they ask for terms themselves
  listen: 40, // and at which they take yours
  again: 60, // seconds between two talks
  relief: 40, // with less spirit nobody believes in help any more
  next: 360, // seconds until their lord sends help again, if he has an army for it: whoever only waits has to beat more than one
};
// How many it takes in the age of whoever does it.
const hands = (c, by, n) => Math.max(1, Math.ceil(n * (SIEGE.fewer[c.age_of?.(by) || 1] ?? 1)));
// What the ground does to hunger, guns and digging. 0 = not possible here.
export const GROUNDS = {
  hill: { hunger: 1, guns: 0.5, mine: 1.8 },
  terrace: { hunger: 0.9, guns: 1.6, mine: 0.3 },
  river: { hunger: 0.35, guns: 1.4, mine: 0.25 },
  harbour: { hunger: 0.9, guns: 0.9, mine: 0.6 },
  ring: { hunger: 1.6, guns: 1.2, mine: 0.8 },
  cliff: { hunger: 1.2, guns: 0.5, mine: 0 },
  marsh: { hunger: 0.7, guns: 0.15, mine: 0 },
  bridge: { hunger: 0.6, guns: 1, mine: 0.5 },
  star: { hunger: 1, guns: 1.3, mine: 1.4 },
};
const FLAT = { hunger: 1, guns: 1, mine: 1 };
// The ways every siege has.
export const WAYS = {
  ring: { name: 'Close the ring', words: 'Nothing goes in, nobody comes out. Hunger does the rest.' },
  guns: { name: 'Guns at the wall', words: 'They break one piece of the wall after another.' },
  mine: { name: 'Dig a mine', words: 'When you storm, that wall falls.' },
  talk: { name: 'Offer terms', words: 'They go free and leave you the place as it stands.' },
  storm: { name: 'Storm it now', words: 'With all that is ready by now.' },
};
// The ways only one kind of ground has. secs: to get ready · men, wood, ships, season: what it needs · night: works only in a storm by night
// gift: what it does when the storm begins: gate (a gate is opened from inside), wall (a wall on the far side is taken), nerve (their spirit in the fight)
// spirit: points when it is ready · hunger: times as hungry from then on · sea: the harbor is closed as well
export const GROUND_WAYS = {
  back: {
    at: 'hill',
    name: 'Up the steep back',
    words: 'Twelve men with ropes. By night they open the gate from inside.',
    secs: 80,
    men: 12,
    night: 1,
    gift: { gate: 1 },
  },
  goats: { at: 'terrace', name: 'The goat path', words: 'A few men come out above them when you storm.', secs: 80, men: 15, gift: { nerve: -0.12 } },
  ford: {
    at: 'river',
    name: 'Through the water',
    words: 'By night to the mill gate, up to the neck in water.',
    secs: 180,
    men: 20,
    night: 1,
    gift: { gate: 1 },
  },
  fleet: {
    at: 'harbour',
    name: 'Ships blocking the harbor',
    words: 'Now the ring is closed on the water as well.',
    secs: 30,
    ships: 1,
    spirit: -10,
    hunger: 1.6,
    sea: 1,
    gift: { wall: 1 },
  },
  beach: { at: 'harbour', name: 'Along the beach', words: 'At low water around the end of the wall.', secs: 90, men: 25, gift: { nerve: -0.12 } },
  climb: {
    at: 'cliff',
    name: 'Climb the cliff',
    words: 'Twenty climbers. By night they open the gate from inside.',
    secs: 45,
    men: 20,
    night: 1,
    gift: { gate: 1 },
  },
  rafts: {
    at: 'marsh',
    name: 'Rafts and reeds',
    words: 'Over the marsh to the side where nobody stands.',
    secs: 75,
    wood: 60,
    not: 3,
    gift: { wall: 1 },
  },
  ice: {
    at: 'marsh',
    name: 'Over the ice',
    words: 'In winter the marsh carries men. Then all at the gate together.',
    secs: 20,
    season: 3,
    gift: { wall: 1, nerve: -0.1 },
  },
  smoke: {
    at: 'marsh',
    name: 'Burn the reeds',
    words: 'Smoke for days, and no more boats with bread.',
    secs: 60,
    men: 10,
    dry: 1,
    spirit: -14,
    hunger: 1.5,
    gift: { nerve: -0.06 },
  },
  half: {
    at: 'bridge',
    name: 'Take the weaker half',
    words: 'Then the others are alone, and you come over the bridge.',
    secs: 60,
    men: 40,
    spirit: -14,
    hunger: 1.8,
    gift: { gate: 1 },
  },
  ...LATE_WAYS, // from age 4 on, on any ground
};
// What the lord of a place can do while others stand round it.
export const HOLD_WAYS = {
  hold: { name: 'Hold out', words: 'Everybody gets his share. They keep their spirit.' },
  ration: { name: 'Half rations', words: 'The food lasts 50% longer, but they lose heart.' },
  sally: { name: 'Run out', words: 'Your soldiers come out and fight those before the gate.' },
  dig: { name: 'Dig against the mine', words: 'Your engineers listen, dig and fight below.' },
  brace: { name: 'Block the breach', words: 'Behind the weak wall they pile up a second line. The hole stays narrow, and it gives cover and courage.' },
  friends: { name: 'Call your armies', words: 'The nearest army of yours comes back.' },
  burn: { name: 'Burn the outer town', words: 'No roof is left for them there. The ring gets loose.' },
};

// ---------------------------------------------------------------- who and what is there
const ground = (c, pl) => c.land.places?.get(pl.id)?.plan || '',
  G = (c, pl) => GROUNDS[ground(c, pl)] || FLAT,
  stays = (a) => ['surround', 'storm'].includes(a?.order?.do),
  // or as far out as the bows on the wall make them stand (watch.js stand_off; ops.js sends them there)
  close = (c, pl, a) =>
    Walls.by(c.land, pl, a.p, 14) || before(c, pl, a.p) || (a.order?.do === 'surround' && a.order.place === pl.id && !a.path.length && Walls.by(c.land, pl, a.p, 24)),
  at_it = (c, pl, a) => !!a && a.owner === pl.siege.by && count(a.units) > 0 && stays(a) && close(c, pl, a),
  fighting = (c, pl) => c.fights.some((f) => f.place === pl.id);
const ringers = (c, pl, by = pl.siege.by) => [...c.armies.values()].filter((a) => a.owner === by && !a.fight && !a.sea && count(a.units) && close(c, pl, a));
const lead_of = (c, pl) => c.armies.get(pl.siege.army) || ringers(c, pl).find(stays); // between two looks the army may have fallen
const roles = (L, ...r) => {
  let n = 0;
  for (const a of L) for (const k in a.units) if (r.includes(role_of(k))) n += a.units[k];
  return n;
};
const units_n = (u, ...r) => roles([{ units: u }], ...r),
  men_of = (L) => L.reduce((n, a) => n + count(a.units), 0),
  guns_of = (L) => L.reduce((n, a) => n + (a.engines?.thrower || 0), 0) + roles(L, 'siege') + roles(L, 'gun') * 0.5;
const ships = (c, pl, by) => [...c.armies.values()].some((a) => a.owner === by && a.sea && !a.fight && dist(a.p, pl.p) < 45);
// Can bread and people still come and go by water?
export const harbour_open = (c, pl) => {
  const q = c.land.places?.get(pl.id),
    s = pl.siege;
  if (!q || !(q.plan === 'harbour' || (q.coast && harbour_of(c, pl)?.piece))) return false;
  return !(s && ships(c, pl, s.by));
};
const said = (c, pl, text, tone = '') => {
  const s = pl.siege;
  if (s) s.last = text;
  if (s?.by === 'you' || pl.owner === 'you') c.tell('siege', text, pl.p, tone);
};
// Spirit changes, with the reason beside it.
function heart(s, n, text) {
  const was = s.spirit;
  s.spirit = clamp(was + n, 0, 100);
  const d = s.spirit - was;
  if (!d) return;
  s.why ||= {};
  s.why[text] = (s.why[text] || 0) + d;
}

// ---------------------------------------------------------------- hunger and spirit: what happens each minute, with reasons
function eats(c, pl) {
  const s = pl.siege,
    done = Object.keys(s.own || {}).filter((k) => s.own[k].ready),
    rows = [];
  let k = G(c, pl).hunger;
  if (harbour_open(c, pl)) return { k: 0, why: 'Ships bring them bread. Block the harbor too.' };
  for (const id of done) k *= GROUND_WAYS[id].hunger || 1;
  if (s.hold === 'ration' || (pl.owner !== 'you' && s.food < 0.8)) {
    k *= 0.67;
    rows.push('They live on half rations.');
  }
  if (s.ring < SIEGE.tight) {
    k *= (s.ring / SIEGE.tight) * 0.5;
    rows.push('Food still slips through the ring.');
  }
  if (G(c, pl).hunger < 0.6) rows.push('The river feeds them.');
  return { k, why: rows[0] || 'Nothing comes in anymore.' };
}
export function spirit_rows(c, pl) {
  const s = pl.siege,
    L = ringers(c, pl),
    out = power(L.reduce((u, a) => add(u, a.units), {})),
    ins = Math.max(1, power(pl.garrison)),
    rows = [],
    put = (text, n) => rows.push({ text, n });
  if (s.ring >= SIEGE.shut) put('Nobody gets out anymore', -2);
  if (pl.owner === 'you' ? pl.hungry > 0.4 : s.food < 0.25) put('They are starving', -16);
  else if (pl.owner !== 'you' && s.food < 0.7) put('They are hungry', -6);
  if (out > ins * 3) put('There are so many of you', -2);
  if (s.hold === 'ration') put('Half rations', -3);
  if (s.relief && s.spirit > SIEGE.relief) put('Help is on the way', 6);
  if (pl.hero) put('A hero stands among them', 1.5);
  return rows;
}
const add = (u, x) => {
  for (const k in x) u[k] = (u[k] || 0) + x[k];
  return u;
};

// ---------------------------------------------------------------- the ways of the besieger
// Seconds until this way is ready, or how long hunger takes; null = it never ends that way.
function way_time(c, pl, id, L, by) {
  const s = pl.siege || { ring: 0, food: 1.9, own: {}, spirit: 100 },
    g = G(c, pl);
  if (id === 'ring') {
    if (harbour_open(c, pl)) return null;
    const own = Object.keys(s.own || {}).reduce((k, w) => k * ((s.own[w].ready && GROUND_WAYS[w].hunger) || 1), 1);
    return Math.round(((1 - s.ring) * SIEGE.close) / 2 + bread(s.food) / (g.hunger * own));
  }
  if (id === 'guns') {
    const v = Math.min(SIEGE.guns, guns_of(L)) * SIEGE.gun * g.guns;
    return v > 0 ? Math.round((perk(c, by, 'siege_time') * perk(c, pl.owner, 'wall_hp')) / v) : null;
  }
  if (id === 'mine') return g.mine ? Math.round((SIEGE.dig / g.mine / dig_speed(L)) * (1 - (s.mine?.k || 0)) * perk(c, by, 'siege_time')) : null;
  const W = GROUND_WAYS[id];
  return W ? Math.round((W.secs / late_pace(c, pl, id, L, by)) * (1 - (s.own?.[id]?.k || 0)) * perk(c, by, 'siege_time')) : 0;
}
// Seconds this food lasts at the usual pace: near the end they eat half rations.
const bread = (days) => (Math.max(0, days - 0.8) + Math.min(days, 0.8) / 0.67) * C.day;
const dig_speed = (L) => clamp(roles(L, 'engineer') / 8, 0.5, 2);
// Why this way is not possible now, or ''.
function way_need(c, pl, id, L, by) {
  const s = pl.siege || {},
    g = G(c, pl);
  if (s.stop?.[id]) return 'That way is closed for good.';
  if (id === 'guns') {
    if (!guns_of(L)) return 'You have nothing here that breaks a wall. Build a thrower or bring ' + (c.age < 2 ? 'engines.' : 'guns.');
    if ((s.fell || 0) >= SIEGE.wide) return 'The wall is open wide enough. Storm it.';
  }
  if (id === 'mine') {
    if (!g.mine) return ground(c, pl) === 'marsh' ? 'Every hole fills with water here.' : 'This is hard rock. Nobody digs through it.';
    if (s.mine?.ready) return 'The mine is ready. It goes off when you storm.';
    const n = hands(c, by, SIEGE.engineers);
    if (roles(L, 'engineer') < n) return `That needs ${n} engineer${n > 1 ? 's' : ''}. You have ${roles(L, 'engineer')} here.`;
  }
  if (id === 'talk') {
    if (pl.talk_t > c.t) return `They will not talk again for ${n_many(Math.ceil(pl.talk_t - c.t), 'second')}.`;
  }
  const W = GROUND_WAYS[id];
  if (!W) return '';
  if (W.from && !s.own?.[id]?.ready) return late_need(c, pl, id, L, by);
  if (s.own?.[id]?.ready) return 'That is ready. It works when you storm.';
  if (W.ships && !ships(c, pl, by)) return 'You need ships blocking the harbor for that.';
  if (W.season !== undefined && c.season !== W.season) return 'That works only in winter, when the marsh is ice.';
  if (W.not !== undefined && c.season === W.not) return 'There is ice now. Walk over it.';
  if (W.dry && ['rain', 'snow'].includes(flat(kind_at(c, pl.p)))) return 'Wet reeds do not burn. Wait for a dry day.';
  if (W.men && men_of(L) < hands(c, by, W.men * 2)) return `That needs ${hands(c, by, W.men * 2)} men here, so that enough stay with you.`;
  if (W.wood && !s.own?.[id] && by === 'you' && (seat(c).store.wood || 0) < W.wood) return `That needs ${W.wood} wood at home.`;
  return '';
}
// All ways into this place: [{ id, name, words, ok, why, secs, cost, now, ready, best, bad, hard }]
export function ways_in(c, pl, by = 'you') {
  const s = pl.siege?.by === by ? pl.siege : null,
    L = ringers(c, pl, by),
    P = FORTPLAN[ground(c, pl)],
    mine = Object.keys(GROUND_WAYS).filter((k) => GROUND_WAYS[k].at === ground(c, pl) || late_here(c, by, k)),
    good = { winter: 'ice', fleet: 'fleet', climb: 'climb', half: 'half' }[P?.best] || P?.best;
  return ['ring', 'guns', 'mine', ...mine, 'talk', 'storm'].map((id) => {
    const W = WAYS[id] || GROUND_WAYS[id],
      why = way_need(c, pl, id, L, by),
      ready = id === 'mine' ? !!s?.mine?.ready : id === 'guns' ? !!s?.fell : !!s?.own?.[id]?.ready;
    return {
      ...{ id, name: id === 'guns' && c.age < 2 ? 'Engines at the wall' : W.name, words: late_fit(c, pl, id) < 0 ? W.hard : W.words, ok: !why, why, ready, night: !!W.night },
      secs: ['talk', 'storm'].includes(id) ? 0 : way_time(c, pl, id, L, by),
      cost: W.wood && !s?.own?.[id] ? { wood: W.wood } : {},
      now: s?.way === id,
      best: id === good || late_fit(c, pl, id) > 0,
      bad: id === P?.bad || late_fit(c, pl, id) < 0,
    };
  }).filter((w) => !LATE_WAYS[w.id] || w.ok || w.ready || w.now || w.best); // of the later ways only those one can take, or ought to prepare for
}
export function best_way(c, pl, by) {
  const L = ways_in(c, pl, by).filter((w) => w.ok && !w.ready && !['talk', 'storm'].includes(w.id) && w.secs !== null);
  const weak = (w) => GROUND_WAYS[w.id] && !GROUND_WAYS[w.id].gift.gate && !GROUND_WAYS[w.id].gift.wall, // it helps, but it opens nothing
    at = (w) => w.secs * (w.best ? 0.4 : 1) + (w.id === 'ring' ? 60 : 0) + (w.night && !c.night ? 25 : 0) + (weak(w) ? 150 : 0);
  return L.sort((a, b) => at(a) - at(b))[0]?.id || 'ring';
}

// ---------------------------------------------------------------- the wall comes down
const at_wall = (c, id) => {
  const q = c.land.pieces.get(id);
  return q && !q.dead && q.hp > 0 ? q : null;
};
// The piece the guns shoot at: the chosen one, then its neighbours.
function target(c, pl) {
  const s = pl.siege,
    old = at_wall(c, s.front);
  if (old) return old;
  const was = s.front && c.land.pieces.get(s.front);
  let best = null,
    bd = Infinity;
  if (was) {
    for (const q of Walls.of_place(c.land, pl.id)) {
      if (q.place !== pl.id || q.dead || !['wall', 'gate', 'tower'].includes(q.kind)) continue;
      const d = dist(q.p, was.p) + (q.kind === 'tower' ? 6 : 0);
      if (d < bd || (d === bd && q.id < best.id)) {
        bd = d;
        best = q;
      }
    }
  } else
    for (const f of fronts(c, pl, s.by)) {
      const q = at_wall(c, f.piece);
      if (q && f.cost < bd) {
        bd = f.cost;
        best = q;
      }
    }
  s.front = best?.id || 0;
  return best;
}
function harm(c, pl, q, share) {
  const s = pl.siege;
  q.hp = Math.max(0, q.hp - (q.hp_max * share) / perk(c, pl.owner, 'wall_hp'));
  c.land.rev++;
  c._stands?.delete(pl.id);
  show(c, 'wall_hit', q.p.x, q.p.y, q.id);
  if (q.hp > 0) return false;
  q.dead = true;
  c.land.plan_rev++;
  s.fell = (s.fell || 0) + 1;
  heart(s, -9, 'Their wall has fallen');
  show(c, 'wall_falls', q.p.x, q.p.y, q.id);
  said(
    c,
    pl,
    s.fell >= SIEGE.wide ? `The wall of ${pl.name} lies open. Storm it when you like.` : `A piece of the wall of ${pl.name} comes down.`,
    s.by === 'you' ? 'good' : 'bad',
  );
  return true;
}
function shoot(c, pl, L, dt) {
  const s = pl.siege;
  if ((s.fell || 0) >= SIEGE.wide) return void (s.way = 'ring');
  const n = Math.min(SIEGE.guns, guns_of(L));
  if (!n) return void change(c, pl, 'ring', 'The guns are gone.');
  const q = target(c, pl);
  if (!q) return void (s.way = 'ring');
  harm(c, pl, q, n * SIEGE.gun * G(c, pl).guns * dt * (s.half > c.t ? 0.5 : 1));
  // their own guns answer
  let foe = 0;
  for (const t of Walls.of_place(c.land, pl.id))
    if (!t.dead && ((t.kind === 'tower' && t.arm && t.arm !== 'archers' && t.arm !== 'beacon') || Defs.HOUSE_GUNS[t.sub]) && dist(t.p, q.p) < 22) foe++;
  if (foe && c.rnd() < SIEGE.answer * Math.min(4, foe) * dt * (roles(L, 'engineer') >= hands(c, pl.siege.by, SIEGE.engineers) ? 0.5 : 1)) {
    const a = L.find((x) => x.engines?.thrower);
    if (a) {
      a.engines.thrower--;
      if (!a.engines.thrower) delete a.engines.thrower;
      said(c, pl, 'A shot from their tower hit one of the throwers.', s.by === 'you' ? 'bad' : 'good');
    } else lose(c, L, 0.01);
  }
}
function dig(c, pl, L, dt) {
  const s = pl.siege,
    M = (s.mine ||= { k: 0, piece: 0, ready: 0, met: 0 });
  if (roles(L, 'engineer') < hands(c, pl.siege.by, SIEGE.engineers)) return void change(c, pl, 'ring', 'Too few engineers are left to dig.');
  if (!at_wall(c, M.piece)) M.piece = target(c, pl)?.id || 0;
  M.k += (dt / SIEGE.dig) * G(c, pl).mine * dig_speed(L);
  if (!M.met && M.k > 0.5) {
    M.met = 1;
    const his = units_n(pl.garrison, 'engineer');
    if (his >= 3 && c.rnd() < (s.hold === 'dig' ? 0.75 : SIEGE.found)) {
      M.k = 0;
      M.met = 0;
      lose(c, L, 0.25, 'engineer');
      heart(s, 6, 'They found your mine');
      return said(c, pl, 'They dug against the mine and it fell in. You have to start over.', s.by === 'you' ? 'bad' : 'good');
    }
  }
  if (M.k < 1) return;
  M.k = 1;
  M.ready = 1;
  s.way = 'ring';
  heart(s, -6, 'They hear that the mine is ready');
  said(c, pl, `The mine under ${pl.name} is ready. That wall falls when the storm begins.`, s.by === 'you' ? 'good' : 'warn');
}
function prepare(c, pl, id, dt) {
  const s = pl.siege,
    W = GROUND_WAYS[id],
    o = ((s.own ||= {})[id] ||= { k: 0, ready: 0 }),
    why = way_need(c, pl, id, ringers(c, pl), s.by);
  if (why) return void change(c, pl, 'ring', s.by === 'you' ? why : ''); // what is done stays done
  o.k = Math.min(1, o.k + (dt / W.secs) * late_pace(c, pl, id, ringers(c, pl), s.by));
  if (o.k < 1) return;
  o.ready = 1;
  if (W.from) late_done(c, pl, id, s.by);
  s.way = 'ring';
  if (W.spirit) heart(s, W.spirit, W.name);
  if (s.by === 'you') said(c, pl, `${W.name}: ready. ${W.night ? 'It works when you storm by night.' : W.words}`, 'good');
}
function change(c, pl, way, why = '') {
  const s = pl.siege;
  s.way = way;
  if (why) said(c, pl, why, s.by === 'you' ? 'bad' : '');
}
// A share of men is lost, of one role or of all.
function lose(c, L, share, role = '') {
  let n = 0;
  for (const h of L) {
    const u = h.units || h.garrison,
      gone = {};
    for (const k in u)
      if (!k.startsWith('hero_') && (!role || role_of(k) === role)) {
        const x = Math.min(u[k], Math.floor(u[k] * share + c.rnd()));
        if (x > 0) gone[k] = x;
      }
    if (count(u) - count(gone) < 1) {
      const k = Object.keys(gone)[0]; // one always stays
      if (k && !--gone[k]) delete gone[k];
    }
    if (count(gone)) vet_drop(h, gone);
    for (const k in gone) {
      u[k] -= gone[k];
      n += gone[k];
      if (!u[k]) delete u[k];
    }
  }
  return n;
}

// ---------------------------------------------------------------- how it ends
function over(c, pl, won) {
  const s = pl.siege;
  // the ring was opened by a fight, not the gate: whoever closes it again soon finds them as hungry as they were, less what came in meanwhile
  if (!won && c.full && pl.owner !== 'you') pl.ring_was = { by: s.by, t: c.t, food: s.food, spirit: s.spirit, called: s.called || 0 };
  else delete pl.ring_was;
  pl.siege = null;
  power_event(c, { kind: won ? (won === 'hunger' ? 'starved' : 'siege_end') : 'siege_end', by: s.by, to: pl.owner, place: pl.id, x: { won: !!won } });
}
// They open the gate. free: the soldiers march home; else they are your prisoners.
function give_up(c, pl, a, free, why) {
  const s = pl.siege,
    was = pl.owner,
    u = pl.garrison,
    l = c.lords.get(was);
  c.tell('taken', why, pl.p, was === 'you' ? 'bad' : s.by === 'you' ? 'good' : '');
  if (s.food <= 0) c.count.starved++;
  pl.garrison = {};
  const calm = (s.calm || 0) + (free ? 8 : 0);
  over(c, pl, s.food <= 0 ? 'hunger' : 'talk');
  if (count(u)) {
    if (free) walk_home(c, pl, u, l || { id: was, name: pl.name, home: 'home' });
    else if (a.owner === 'you') take_prisoners(c, was, u);
  }
  c._take(pl, a.owner, a);
  if (calm && pl.calm !== undefined) pl.calm = clamp(pl.calm + calm, 0, 100);
}
export function siege_step(c, pl, dt) {
  if (!c.full) return old_step(c, pl, dt);
  const s = pl.siege;
  if (!s) return;
  let a = c.armies.get(s.army);
  if (a?.fight || fighting(c, pl)) return;
  if (!at_it(c, pl, a)) {
    a = ringers(c, pl).find((b) => stays(b));
    if (!a) {
      if (!s.peace && (s.by === 'you' || pl.owner === 'you')) c.tell('siege', `${pl.name} is no longer surrounded.`, pl.p, pl.owner === 'you' ? 'good' : ''); // peace: great.js has said it
      return over(c, pl, false);
    }
    s.army = a.id;
  }
  if (s.why === undefined) begin(c, pl);
  const L = ringers(c, pl),
    men = men_of(L),
    foes = count(pl.garrison),
    m = dt / 60;
  // the ring
  const full = clamp(men / Math.max(10, foes * SIEGE.men), 0.2, 1) * (harbour_open(c, pl) ? 0.75 : 1);
  if (s.ring < full)
    s.ring = Math.min(full, s.ring + (dt / SIEGE.close) * (s.way === 'ring' ? 1 : 0.5) * Math.min(1.5, men / Math.max(10, foes * SIEGE.men)));
  else s.ring = Math.max(full, s.ring - dt / SIEGE.close);
  if (!s.shut && s.ring >= SIEGE.shut) {
    s.shut = 1;
    if (s.by === 'you') said(c, pl, `The ring around ${pl.name} is closed. Nobody gets out.`, 'good');
  }
  if (s.hold === 'brace' && (s.brace || 0) < SIEGE.brace) {
    s.brace = (s.brace || 0) + dt;
    if (s.brace >= SIEGE.brace && pl.owner === 'you') said(c, pl, `The second line in ${pl.name} stands.`, 'good');
  }
  // bread and spirit
  s.food = Math.max(0, s.food - (dt / C.day) * eats(c, pl).k);
  if (pl.owner !== 'you') pl.food_days = s.food;
  for (const r of spirit_rows(c, pl)) heart(s, r.n * m, r.text);
  if (s.hero && !pl.hero) {
    s.hero = '';
    heart(s, -15, 'Their hero is gone');
  }
  // the work
  if (!(s.wait > c.t)) {
    const w = dt / perk(c, s.by, 'siege_time');
    if (s.way === 'guns') shoot(c, pl, L, w);
    else if (s.way === 'mine') dig(c, pl, L, w);
    else if (GROUND_WAYS[s.way]) prepare(c, pl, s.way, w);
  }
  relief(c, pl, L);
  if (s.by !== 'you') king_way(c, pl);
  // they come out
  const out = power(L.reduce((u, x) => add(u, x.units), {}));
  if (foes > 5 && pl.owner !== 'you' && power(pl.garrison) > out * 0.95 && c.rnd() < (dt / C.day) * 3) return c._begin('sally', pl, L, [], a.p, true);
  // it ends
  if (pl.owner !== 'you' && s.food <= 0) return give_up(c, pl, a, false, `${pl.name} is starving. The gate opens without a fight.`);
  if (s.spirit <= 0 && pl.id !== seat_id(c))
    return give_up(
      c,
      pl,
      a,
      pl.owner === 'you',
      pl.owner === 'you'
        ? `${pl.name} could bear no more and opened its gate. Your soldiers were let go.`
        : `${pl.name} has lost all hope and gives up.`,
    );
  if (s.spirit < SIEGE.talks && pl.owner !== 'you' && !s.asked) {
    if (s.by !== 'you') return give_up(c, pl, a, true, `${pl.name} has opened its gate for terms.`);
    if (ask_terms(c, pl)) s.asked = 1;
  }
  if (s.by === 'you') event(c, pl);
}
function begin(c, pl) {
  const s = pl.siege;
  s.why = {};
  s.hero = pl.hero || '';
  if (c.land.earth) town_real(c, pl); // from here on its walls are real and can be broken
  s.need = Math.round(c.wall_of(pl) * 10) / 10; // as it stood before the work began
}
// A king who besieges looks every 40 seconds for what the ground asks for.
function king_way(c, pl) {
  const s = pl.siege;
  if (s.look > c.t) return;
  s.look = c.t + 40;
  if (s.way === 'ring') s.way = best_way(c, pl, s.by);
}
// The lord of the place sends the nearest army he has, when it is worth it and they still believe in it.
function relief(c, pl, L) {
  const s = pl.siege;
  if (s.relief) {
    if (!c.armies.has(s.relief.army) || c.t - s.relief.t > C.day) s.relief = { ...s.relief, army: 0 };
    if (!s.relief.army) s.relief = null;
    return;
  }
  if (pl.owner === 'you' || !c.lords.has(pl.owner) || (s.helped && c.t - s.helped < SIEGE.next) || s.spirit <= SIEGE.relief || c.t - s.t < 60) return;
  const need = power(L.reduce((u, a) => add(u, a.units), {})) / 2,
    a = [...c.armies.values()]
      .filter(
        (b) =>
          b.owner === pl.owner &&
          !b.fight &&
          !b.sea &&
          (b.order?.do === 'camp' || b.order?.do === 'home') &&
          power(b.units) > need &&
          dist(b.p, pl.p) < 160,
      )
      .sort((x, y) => dist(x.p, pl.p) - dist(y.p, pl.p) || x.id - y.id)[0],
    foe = c.armies.get(s.army);
  if (!a || !foe) return;
  s.helped = c.t;
  c._to(a, foe.p);
  if (!a.path.length) return;
  a.order = { do: 'march', p: V(foe.p.x, foe.p.y), why: `To help ${pl.name}` };
  s.relief = { army: a.id, t: c.t };
  said(c, pl, `Help for ${pl.name} is on the way.`, s.by === 'you' ? 'warn' : '');
}

// ---------------------------------------------------------------- questions: terms, and what happens meanwhile
function ask_terms(c, pl) {
  return ask_player(c, {
    ...{ kind: 'siege_terms', size: 2, ttl: 60, p: pl.p, key: 'siege_terms', x: { place: pl.id }, never: true },
    text: `${pl.name} asks for terms.`,
    options: [
      { id: 'free', text: 'Let them go home', help: 'You get the place whole, and its people are calmer.' },
      { id: 'down', text: 'Put down your arms', help: 'They become prisoners. Half of the time they fight on.' },
      { id: 'no', text: 'No terms', help: 'The siege goes on.' },
    ],
  });
}
const still = (c, q) => c.places.get(q.x.place)?.siege?.by !== 'you';
add_ask('siege_terms', {
  never: true,
  gone: still,
  answer(c, q, o) {
    const pl = c.places.get(q.x.place),
      s = pl.siege,
      a = c.armies.get(s?.army);
    if (!s || !a || fighting(c, pl)) return;
    if (o.id === 'free') return give_up(c, pl, a, true, `${pl.name} opens its gate. Its soldiers go home.`);
    if (o.id !== 'down') return;
    if (c.rnd() < 0.5) return give_up(c, pl, a, false, `${pl.name} lays down its arms.`);
    heart(s, 15, 'They would rather fight than be prisoners');
    said(c, pl, `${pl.name} would rather fight.`, 'bad');
  },
});
const BASIC = new Set(['food', 'wood', 'stone', 'iron']);
const goods = (c, o = {}) => {
  const k = (c.age_of?.('you') || 1) - 1,
    out = {};
  for (const g in o) out[g] = Math.round(o[g] * (g === 'gold' ? ERA.cost[k] : BASIC.has(g) ? ERA.mat[k] : 1)); // key goods are never multiplied
  return out;
};
function event(c, pl) {
  const s = pl.siege,
    e = (s.ask ||= siege_event(c, pl) || null);
  if (!e) return;
  const id = ask_player(c, {
    ...{ kind: 'siege', size: 2, ttl: 60, p: pl.p, key: 'siege:' + e.id, never: true, text: old_words(e.text, c.age) },
    x: { place: pl.id, fx: e.answers.map((x) => x[1]) },
    options: e.answers.map((x, i) => ({ id: String(i), text: old_words(x[0], c.age), cost: goods(c, x[1].price), help: fx_words(x[1]) })),
  });
  if (id) s.ask = null;
}
add_ask('siege', {
  never: true,
  gone: still,
  answer(c, q, o) {
    const pl = c.places.get(q.x.place);
    if (pl?.siege) siege_effect(c, pl, q.x.fx[+o.id] || {});
  },
});
// What an answer does, in words: only what one can know beforehand.
export function fx_words(e) {
  const out = [],
    pc = (x) => Math.round(Math.abs(x) * 100) + ' percent',
    put = (x, t) => x && out.push(t);
  put(e.chance, `Works ${Math.round((e.chance?.p || 0) * 100)} times in 100.${e.chance?.no && fx_words(e.chance.no) ? ` If it fails: ${fx_words(e.chance.no)}` : ''}`);
  put(e.wait, `Work stands still for ${n_many(e.wait, 'second')}.`);
  put(e.stop, 'That way is closed for good.');
  put(e.half, `Guns work at half speed for ${n_many(e.half, 'second')}.`);
  put(e.lose, `Costs ${pc(e.lose || 0)} of your men.`);
  put(e.guns, `Costs ${pc(e.guns || 0)} of your engines.`);
  put(e.foe, `They lose ${pc(e.foe || 0)} of their men.`);
  put(e.spirit, e.spirit < 0 ? `Their spirit falls by ${-e.spirit}.` : `Their spirit rises by ${e.spirit}.`);
  put(e.ring, e.ring > 0 ? 'The ring gets tighter.' : 'The ring gets looser.');
  put(e.food, e.food > 0 ? `They get food for ${n_many(e.food, 'second')}.` : `They lose food for ${n_many(-e.food, 'second')}.`);
  put(e.wall, 'Breaks a part of the wall.');
  put(e.nerve, e.nerve > 0 ? 'Your men take heart.' : 'Your men lose heart.');
  put(e.fight, 'There will be a fight.');
  put(e.storm, 'The storm begins at once.');
  put(e.end, 'You march off.');
  put(e.calm, e.calm > 0 ? 'Its people will be calmer under you.' : 'Its people will remember it.');
  return out.slice(0, 3).join(' ');
}
// One effect of an event. The price is paid by whoever asked.
export function siege_effect(c, pl, e) {
  const s = pl.siege,
    a = c.armies.get(s?.army);
  if (!s || !a) return;
  const by = s.by,
    foe = pl.owner,
    L = ringers(c, pl);
  if (e.chance) {
    const yes = c.rnd() < e.chance.p,
      men = () => L.reduce((n, x) => n + (c.armies.has(x.id) ? count(x.units) : 0), 0),
      had = men(),
      heart0 = s.spirit;
    siege_effect(c, pl, (yes ? e.chance.yes : e.chance.no) || {});
    // "It went wrong." and no more was the worst ending of the best letter: what it cost is said with it
    if (by === 'you') {
      const fell = had - men(),
        up = Math.round(s.spirit - heart0);
      (pl.siege ? said : (c, pl, text, tone) => c.tell('siege', text, pl.p, tone))(c, pl, yes ? 'It worked.' : `It went wrong.${fell > 0 ? ` ${n_many(fell, 'man', 'men')} of yours did not come back.` : ''}${up > 0 ? ` Those inside take heart: their spirit rises by ${up}.` : ''}`, yes ? 'good' : 'bad');
    }
    if (pl.siege !== s) return;
  }
  if (e.gain) {
    const g = goods(c, e.gain),
      S = by === 'you' ? seat(c).store : c.lords.get(by);
    for (const k in g) if (S && S[k] !== undefined) S[k] += g[k];
  }
  if (e.wait) s.wait = c.t + e.wait;
  if (e.half) s.half = c.t + e.half;
  if (e.stop) {
    (s.stop ||= {})[e.stop] = 1; // the way it names: the work may have changed since the question came
    if (e.stop === 'mine') s.mine = null;
    if (s.way === e.stop) s.way = 'ring';
  }
  if (e.spirit) heart(s, e.spirit, e.spirit < 0 ? 'What happened in the siege' : 'They took heart');
  if (e.ring) s.ring = clamp(s.ring + e.ring, 0, 1);
  if (e.food) s.food = Math.max(0, s.food + e.food / C.day);
  if (e.nerve) s.nerve = clamp((s.nerve || 0) + e.nerve, -30, 30);
  if (e.calm) s.calm = (s.calm || 0) + e.calm;
  if (e.lose) lose(c, L, e.lose);
  if (e.foe) lose(c, [pl], e.foe);
  if (e.guns)
    for (const x of L) {
      if (x.engines?.thrower) x.engines.thrower = Math.max(0, x.engines.thrower - Math.ceil(x.engines.thrower * e.guns));
      if (x.engines && !x.engines.thrower) delete x.engines.thrower;
      lose(c, [x], e.guns, 'siege');
    }
  if (e.wall) {
    const q = target(c, pl);
    if (q) harm(c, pl, q, e.wall);
  }
  if (e.intel) intel_set(c, by, pl.id, e.intel);
  if (e.faith) faith_add(c, by, e.faith, `The siege of ${pl.name}`);
  if (e.feel) for (const l of c.lords.values()) if (l.id !== by && l.id !== foe) feel_add2(c, l.id, by, 'siege', `The siege of ${pl.name}`, e.feel);
  if (e.open) s.open = e.open;
  if (e.end) {
    a.order = { do: 'camp', p: V(a.p.x, a.p.y), place: '' };
    for (const x of L) if (x.order?.do === 'surround') x.order = { do: 'camp', p: V(x.p.x, x.p.y), place: '' };
    return over(c, pl, false);
  }
  if (e.fight === 'sally' || e.fight === 'night') {
    if (count(pl.garrison) > 5) return void c._begin('sally', pl, L.length ? L : [a], [], a.p, true);
  }
  if (e.fight === 'relief') {
    const h = [...c.armies.values()]
      .filter((b) => b.owner === foe && !b.fight && !b.sea && count(b.units) && dist(b.p, a.p) < 60)
      .sort((x, y) => dist(x.p, a.p) - dist(y.p, a.p) || x.id - y.id)[0];
    if (h) return void c._begin('field', null, L.length ? L : [a], [h], V((a.p.x + h.p.x) / 2, (a.p.y + h.p.y) / 2));
    lose(c, L, 0.03);
    heart(s, -8, 'The help they saw turned back');
  }
  if (e.storm) {
    const r = c._go_at('storm', { place: pl.id }, by, pl, a);
    if (r.ok) r.act();
    else said(c, pl, r.why, 'bad');
  }
}

// ---------------------------------------------------------------- the storm uses what is ready
const works = (c, pl, W, by) => (!W.night || c.night) && (W.season === undefined || c.season === W.season) && (!W.ships || ships(c, pl, by));
// Rows for the forecast, in hundredths: what the siege has done for a storm that begins now.
export function siege_edge(c, pl, by = 'you') {
  const s = pl.siege?.by === by ? pl.siege : null,
    rows = [],
    put = (text, n) => n && rows.push({ text, n: Math.round(n) });
  if (gate_of(c, by, pl.id)) put('Your spy opens a gate', 18);
  if (part_of('fate.js').heart(c, pl, by)) put('It was yours, and people there still love you', 12);
  if (!s) return rows;
  put(s.spirit < 50 ? 'Their spirit is low' : 'They are tired of the siege', (100 - s.spirit) * 0.3);
  if (s.mine?.ready) put('The mine brings a wall down', 14);
  for (const id in s.own || {}) {
    const W = GROUND_WAYS[id];
    if (s.own[id].ready && (W.night || works(c, pl, W, by)))
      put(W.night && !c.night ? `${W.name}: only by night` : W.name, W.night && !c.night ? 0 : W.gift.gate || W.gift.wall ? 14 : 7);
  }
  if (s.open) put(s.open === 'gate' ? 'A gate stands open' : 'A gap stands open', 14);
  if (s.nerve) put(s.nerve > 0 ? 'Your men are in good heart' : 'Your men are shaken', s.nerve / 2);
  return rows;
}
// far.js, once, when a storm begins: what falls and who loses heart, written down as entries of f.far.plus (n = step of the battle, 20 a second).
// bought: scry.js asks what would happen and says itself whether a gate is bought, so that asking never uses it up.
export function storm_gifts(c, f, bought) {
  const pl = c.places.get(f.place),
    by = f.owner[1];
  if (f.kind !== 'storm' || !pl) return [];
  const s = pl.siege?.by === by ? pl.siege : null,
    out = [],
    ways = fronts(c, pl, by).filter((w) => w.piece),
    hit = (n, piece, how) =>
      piece && at_wall(c, piece) && !out.some((x) => x.hit?.piece === piece) && out.push({ n, hit: { piece, share: 1, by: how } }),
    gate = () => (ways.find((w) => w.gate) || ways[0])?.piece,
    far = () => ways.filter((w) => !w.gate && w.piece !== s?.front).at(-1)?.piece || ways.at(-1)?.piece;
  if (s?.open === 'gate' || (at_wall(c, gate()) && (bought ?? use_gate(c, by, pl.id)))) hit(1, gate(), 'gate');
  const H = part_of('fate.js').heart(c, pl, by);
  if (H) out.push({ n: 1, s: 0, nerve: H.guards }, { n: 1, s: 1, nerve: H.nerve });
  if (!s) return out;
  if (s.open === 'wall') hit(1, s.front || far(), 'stone');
  let nerve = -Math.max(0, 90 - s.spirit) / 200;
  for (const id in s.own || {}) {
    const W = GROUND_WAYS[id];
    if (!s.own[id].ready || !works(c, pl, W, by)) continue;
    if (W.gift.gate) hit(300, gate(), 'gate');
    if (W.gift.wall) hit(240, far(), 'stone');
    if (W.gift.guns) for (const q of Walls.of_place(c.land, pl.id)) if ((q.kind === 'tower' && q.arm && q.arm !== 'archers' && q.arm !== 'beacon') || Defs.HOUSE_GUNS[q.sub]) hit(1, q.id, 'stone');
    nerve += W.gift.nerve || 0;
  }
  if (s.mine?.ready) {
    hit(200, at_wall(c, s.mine.piece) ? s.mine.piece : ways[0]?.piece, 'mine');
    if (bought === undefined) s.mine = null; // it goes off once; asking leaves it where it is
  }
  if (nerve < -0.01) out.push({ n: 1, s: 0, nerve: Math.max(-0.5, nerve) });
  if (s.nerve) out.push({ n: 1, s: 1, nerve: s.nerve / 100 });
  return out.sort((a, b) => a.n - b.n);
}

// Before every storm (campaign.js _storm): its walls are real from now on. Between two kings, where only sums decide, what the siege has made ready happens on the land.
export function storm_ready(c, by, pl) {
  if (!c.full) return;
  if (c.land.earth) town_real(c, pl);
  if (by === 'you' || pl.owner === 'you') return;
  const s = pl.siege?.by === by ? pl.siege : null;
  for (const x of storm_gifts(c, { kind: 'storm', place: pl.id, owner: [pl.owner, by] })) {
    const q = x.hit && at_wall(c, x.hit.piece);
    if (!q) continue;
    q.hp = 0;
    q.dead = true;
    c.land.rev++;
    c.land.plan_rev++;
    c._stands?.delete(pl.id);
  }
  if (s) lose(c, [pl], Math.max(0, 90 - s.spirit) / 300); // who has no hope runs away before it begins
}

// ---------------------------------------------------------------- who gets out
export function escape_chance(c, pl) {
  const s = pl?.siege;
  if (!s) return 0.7;
  const sea = harbour_open(c, pl);
  if (s.ring >= SIEGE.shut && !sea) return 0;
  return clamp(Math.min(0.7, 0.7 * (1 - s.ring) + (sea ? 0.3 : 0)) - 0.25 * (pl.owner === c.nemesis?.who ? c.nemesis.back : 0), 0, 0.7);
}

// ---------------------------------------------------------------- for the page
export function siege_view(c, pl, who = 'you') {
  const s = pl?.siege;
  if (!s) return null;
  const P = FORTPLAN[ground(c, pl)],
    L = ringers(c, pl),
    e = eats(c, pl),
    q = s.front ? c.land.pieces.get(s.front) : null,
    p = escape_chance(c, pl),
    sea = harbour_open(c, pl),
    ring = Math.round(s.ring * 100);
  return {
    ...{ place: pl.id, by: s.by, side: who === s.by ? 'out' : who === pl.owner ? 'in' : '', secs: Math.round(c.t - s.t), way: s.way, last: s.last },
    ground: P ? { name: P.name, words: P.words, tip: old_words(P.tip, c.age) } : null,
    ring: s.ring,
    closed: s.ring >= SIEGE.shut && !sea,
    slip: p ? `He can slip out: ring ${ring}%, harbor ${sea ? 'open' : 'closed'}.` : 'Nobody gets out.',
    escape: p,
    food: { days: s.food, secs: e.k > 0 ? Math.round((s.food * C.day) / e.k) : null, why: e.why },
    spirit: Math.round(s.spirit),
    spirit_why: Object.entries(s.why || {})
      .map(([text, n]) => ({ text, n: Math.round(n) }))
      .filter((r) => r.n),
    spirit_now: spirit_rows(c, pl),
    men: men_of(L),
    foes: count(pl.garrison),
    front: q ? { piece: q.id, p: V(q.p.x, q.p.y), left: q.dead ? 0 : q.hp / q.hp_max } : null,
    fell: s.fell || 0,
    mine: s.mine ? { part: s.mine.k, ready: !!s.mine.ready } : null,
    wait: s.wait > c.t ? Math.ceil(s.wait - c.t) : 0,
    relief: s.relief ? { army: s.relief.army } : null,
    ways: who === s.by ? ways_in(c, pl, who) : [],
    hold: who === pl.owner ? hold_ways(c, pl) : [],
    edge: siege_edge(c, pl, s.by),
    need: who === s.by ? men_need(c, pl, who) : null,
  };
}

// ---------------------------------------------------------------- those inside
function hold_need(c, pl, id) {
  const s = pl.siege;
  if (id === 'sally' && count(pl.garrison) < 6) return 'Too few soldiers are inside to run out and attack.';
  if (id === 'sally' && !ringers(c, pl).length) return 'Nobody stands before the gate right now.';
  if (id === 'dig') {
    if (units_n(pl.garrison, 'engineer') < 3) return 'That needs 3 engineers inside.';
    if (s.mine?.ready) return 'Too late: their mine is ready.';
  }
  if (id === 'brace' && units_n(pl.garrison, 'engineer') < 3) return 'That needs 3 engineers inside.';
  if (id === 'friends' && !helper(c, pl)) return 'You have no free army that could come.';
  if (id === 'burn' && s.burnt) return 'The outer town has burned already.';
  return '';
}
const helper = (c, pl) =>
  [...c.armies.values()]
    .filter((a) => a.owner === pl.owner && !a.fight && !a.sea && count(a.units) && !close(c, pl, a))
    .sort((x, y) => dist(x.p, pl.p) - dist(y.p, pl.p) || x.id - y.id)[0];
export const hold_ways = (c, pl) =>
  Object.keys(HOLD_WAYS).map((id) => {
    const why = hold_need(c, pl, id);
    return { id, ...HOLD_WAYS[id], ok: !why, why, now: (pl.siege.hold || 'hold') === id };
  });
function inside(c, pl, way) {
  const s = pl.siege;
  if (!Object.hasOwn(HOLD_WAYS, way)) return no('Those inside cannot do that.');
  const why = hold_need(c, pl, way);
  if (why) return no(why);
  return {
    ok: true,
    why: HOLD_WAYS[way].words,
    act: () => {
      if (way === 'sally') return void c._begin('sally', pl, ringers(c, pl), [], lead_of(c, pl).p, true);
      if (way === 'burn') {
        s.burnt = 1;
        s.ring = Math.max(0, s.ring - 0.35);
        pl.grief = (pl.grief || 0) + 6;
        heart(s, -5, 'Their own houses burned');
        lose(c, ringers(c, pl), 0.03);
        return void said(c, pl, `The houses outside ${pl.name} are burning.`, 'warn');
      }
      if (way === 'friends') {
        const a = helper(c, pl),
          foe = lead_of(c, pl);
        c._to(a, foe.p);
        if (!a.path.length) return void said(c, pl, `${a.name} finds no way to ${pl.name}.`, 'bad');
        a.order = { do: 'march', p: V(foe.p.x, foe.p.y), why: `To help ${pl.name}` };
        s.relief = { army: a.id, t: s.relief?.army === a.id ? s.relief.t : c.t };
        return void said(c, pl, `${a.name} is on its way to ${pl.name}.`, 'good');
      }
      s.hold = way;
    },
  };
}
export const SIEGE_ops = {
  // siege { place, way, front? }   the besieger: a key of WAYS or GROUND_WAYS; front = id of a front of fronts(). The lord of the place: a key of HOLD_WAYS
  siege(c, cmd, by, pl) {
    pl ||= c.places.get(cmd.place);
    const s = pl?.siege;
    if (!pl) return no('Choose a place.');
    if (!s) return no(`Nobody stands around ${pl.name}. Surround it first.`);
    if (fighting(c, pl)) return no('They are fighting there right now.');
    if (!lead_of(c, pl)) return no(`Nobody stands around ${pl.name} anymore.`);
    if (pl.owner === by) return inside(c, pl, cmd.way || 'hold');
    if (s.by !== by) return no('That is not your siege.');
    const way = cmd.way || s.way,
      W = [WAYS, GROUND_WAYS].find((T) => Object.hasOwn(T, way))?.[way],
      L = ringers(c, pl),
      a = lead_of(c, pl);
    if (!W || (W.at && W.at !== ground(c, pl))) return no('That is not possible on this ground.');
    const why = way_need(c, pl, way, L, by);
    if (why) return no(why);
    const f = cmd.front ? fronts(c, pl, by).find((x) => x.id === cmd.front) : null;
    if (cmd.front && !f) return no('There is no such way in.');
    if (way === 'storm') {
      const r = c._go_at('storm', { ...cmd, do: 'storm' }, by, pl, a);
      return r.ok ? { ...r, rows: siege_edge(c, pl, by) } : r;
    }
    const secs = way_time(c, pl, way, L, by),
      cost = W.wood && !s.own?.[way] && by === 'you' ? { wood: W.wood } : {};
    return {
      ok: true,
      cost,
      why:
        way === 'talk'
          ? s.spirit <= SIEGE.listen
            ? 'They would listen now.'
            : `They still have spirit: ${Math.round(s.spirit)}. At ${SIEGE.listen} they listen.`
          : secs === null
            ? eats(c, pl).why
            : W.words,
      secs,
      act: () => {
        if (way === 'talk') {
          if (s.spirit <= SIEGE.listen) return give_up(c, pl, a, true, `${pl.name} opens its gate. Its soldiers go home.`);
          pl.talk_t = c.t + SIEGE.again;
          return void said(c, pl, `${pl.name} says no. They still believe in their walls.`, 'bad');
        }
        for (const k in cost) seat(c).store[k] -= cost[k];
        if (W.at || W.from) (s.own ||= {})[way] ||= { k: 0, ready: 0 };
        if (f?.piece) s.front = f.piece;
        s.way = way;
        if (by === 'you') s.hand = 1; // you lead this siege: your men do not storm by themselves (power/ops.js stay)
      },
    };
  },
};
// A test player's siege: what the ground asks for, then the storm, by night if that is needed.
export function bot_siege(c, style = 'steady') {
  for (const pl of c._list()) {
    const s = pl.siege;
    if (!s || fighting(c, pl)) continue;
    if (pl.owner === 'you') {
      const way = s.mine && !s.mine.ready ? 'dig' : 'brace';
      if (s.hold !== way) c.do({ do: 'siege', place: pl.id, way });
      continue;
    }
    if (s.by !== 'you') continue;
    if (s.spirit <= SIEGE.listen && c.do({ do: 'siege', place: pl.id, way: 'talk' }).ok) continue;
    const edge = siege_edge(c, pl).reduce((n, r) => n + r.n, 0);
    if (edge >= (style === 'bold' ? 18 : 30) && power(c.armies.get(s.army)?.units || {}) * (1 + edge / 100) > c.strength_at(pl)) {
      c.do({ do: 'siege', place: pl.id, way: 'storm' });
      continue;
    }
    if (s.way === 'ring') {
      const w = best_way(c, pl, 'you');
      if (w !== 'ring') c.do({ do: 'siege', place: pl.id, way: w });
    }
  }
}

// ---------------------------------------------------------------- it begins
const GRANARY = 1.2; // from the second age on a king keeps bread for so many days more in his capital: time for help to come
const AGAIN = 1; // days of bread that come in through an open ring in one day
export function surround(c, a, pl) {
  if (pl.owner === a.owner) return;
  c._war(a.owner, pl);
  if (pl.siege) return;
  pl.siege = {
    by: a.owner,
    army: a.id,
    t: c.t,
    food: pl.kind === 'village' ? c.range(0.7, 1.1) : 1.5 + 0.22 * (pl.level || 1) + c.range(0, 0.4) + (c.full && c.age >= 2 && c.lords.get(pl.owner)?.seat === pl.id ? GRANARY : 0),
  };
  if (c.full) {
    Object.assign(pl.siege, {
      way: 'ring',
      ring: 0,
      spirit: clamp(74 + 4 * (pl.level || 1) + (pl.hero ? 8 : 0), 0, 100),
      seen: [],
      mine: null,
      relief: null,
      last: '',
    });
    const H = pl.ring_was,
      again = H && H.by === a.owner && pl.owner !== 'you' && c.t - H.t < C.day;
    if (again) {
      const s = pl.siege;
      s.food = Math.min(s.food, H.food + (AGAIN * (c.t - H.t)) / C.day);
      s.spirit = Math.min(s.spirit, H.spirit + 5);
      if (H.called) s.called = H.called;
    }
    delete pl.ring_was;
    begin(c, pl);
    power_event(c, { kind: 'siege_start', by: a.owner, to: pl.owner, place: pl.id });
    const P = FORTPLAN[ground(c, pl)];
    if (a.owner === 'you') return void c.tell('siege', `${pl.name} is surrounded. ${P ? old_words(P.tip, c.age) : 'Choose how to take it.'}`, pl.p, 'good');
  }
  if (a.owner === 'you')
    c.tell(
      'siege',
      `${pl.name} is surrounded. Nothing goes in. They may last ${pl.kind === 'village' ? 'four' : 'ten'} minutes, or come out and fight.`,
      pl.p,
      'good',
    );
  else if (pl.owner === 'you') c.tell('siege', `${c.who(a.owner)} has surrounded ${pl.name}. Nothing goes in or out.`, pl.p, 'bad');
}
// The old valley: hunger alone.
function old_step(c, pl, dt) {
  const s = pl.siege;
  if (!s) return;
  const a = c.armies.get(s.army),
    d = dt / C.day;
  if (!a || a.order?.do !== 'surround' || (!Walls.by(c.land, pl, a.p, 14) && !before(c, pl, a.p))) {
    if (!a?.fight) {
      pl.siege = null;
      if (s.by === 'you' || pl.owner === 'you') c.tell('siege', `${pl.name} is no longer surrounded.`, pl.p, pl.owner === 'you' ? 'good' : '');
    }
    return;
  }
  if (a.fight) return;
  s.food -= d;
  pl.food_days = pl.owner === 'you' ? pl.food_days : Math.max(0, s.food);
  const inside = power(pl.garrison),
    out = power(a.units);
  if (count(pl.garrison) > 5 && pl.owner !== 'you' && inside > out * 0.95 && c.rnd() < d * 3) return c._begin('sally', pl, [a], [], a.p, true);
  if (pl.owner === 'you' ? pl.id !== seat_id(c) && pl.hungry > 0.4 : s.food <= 0) {
    c.tell(
      'taken',
      pl.owner === 'you' ? `${pl.name} had nothing left to eat and opened its gate.` : `${pl.name} is starving. The gate opens without a fight.`,
      pl.p,
      pl.owner === 'you' ? 'bad' : 'good',
    );
    c.count.starved++;
    const lost = pl.garrison;
    pl.garrison = {};
    pl.siege = null;
    if (c.lords.has(pl.owner)) for (const k in lost) lost[k] = 0;
    c._take(pl, a.owner, a);
  }
}
on_slot('siege_step', siege_step); // the full game: every 5 s, for every place under siege
