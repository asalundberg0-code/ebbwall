// The lords: what they own, what they feel about you and why, what they plan, how they talk, and the league of the last war.
import { lodge } from './muster.js';
import { riches } from './realm.js';
import { lord_upgrade } from './upgrade.js';
import { RULES, POWER, n_many } from './leaf.js';
import { lady, said } from './marches.js';
import { Defs } from './defs.js';
import { holy_peace, wonder_angry, wonder_pull } from './wonders.js';
import { plural, stands, mend_step } from './city.js';
import { folk_feel } from './people.js';
import { tale_answer } from './tales.js';
import { answered, cannot, hand_in, purse } from './decide.js';
import { hard as hard_of } from './difficulty.js';
import { make_realms, levy, strength, cap_of as realm_cap, realm_share, realm_taken, realm_fought, seat_of } from './power/realms.js';
import { feel_add2 } from './power/relations.js';
import { mix_of, lord_learns, remember, war_plans, plan_go, plan_far, spotted, PLAN_TEXT } from './war.js';

const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const no = (why) => ({ ok: false, why });
const count = (u) => {
  let n = 0;
  for (const k in u) n += u[k];
  return n;
};
export { POWER };
// A village that has changed hands within a season and is held by soldiers is left alone by the lords.
export const fresh = (c, q) => !!q.owner && q.rule_t > 0 && c.t - q.rule_t < 3 * C.day && count(q.garrison) > 0;
export function power(u, engines = null, hero = null) {
  let p = 0;
  for (const k in u) p += u[k] * (POWER[k] ?? 1);
  return p * (hero ? 1.06 + 0.03 * (hero.level || 1) : 1);
}

export const LORDS = {
  fen: {
    name: 'Lady Maud Fenwick',
    short: 'Lady Maud',
    line: 'Patient and proud. Hides behind her marsh and never forgets a favor.',
    greed: 0.35,
    courage: 0.35,
    pride: 0.5,
    trust: 0.85,
    base: 4,
    mix: { bowman: 5, footman: 4 },
  },
  crag: {
    name: 'Lord Aldous Crag',
    short: 'Lord Aldous',
    line: 'Cold and careful. Counts stones, coins and insults.',
    greed: 0.6,
    courage: 0.45,
    pride: 0.9,
    trust: 0.55,
    base: -4,
    mix: { armoured: 2, footman: 5, bowman: 4 },
  },
  vale: {
    name: 'Sir Rowan Vale',
    short: 'Sir Rowan',
    line: 'Rich, loud and generous. Loves a brave enemy more than a dull friend.',
    greed: 0.4,
    courage: 0.75,
    pride: 0.65,
    trust: 0.7,
    base: 8,
    mix: { knight: 2, footman: 5, bowman: 2 },
  },
  ember: {
    name: 'Morrec Ember',
    short: 'Morrec',
    line: 'Always hungry. His word is good until the next moon.',
    greed: 0.95,
    courage: 0.85,
    pride: 0.4,
    trust: 0.15,
    base: -16,
    mix: { raider: 6, footman: 3, bowman: 2 },
  },
  mere: {
    name: 'Lady Beatrice Pike',
    short: 'Lady Beatrice',
    line: 'Measures friends, foes and weather by the toll they bring her gates.',
    greed: 0.78,
    courage: 0.4,
    pride: 0.35,
    trust: 0.7,
    base: 6,
    mix: { spear: 5, bowman: 3, swords: 1 },
  },
  holt: {
    name: 'Hester Holt',
    short: 'Hester',
    line: 'Speaks softly and counts your horses. Her archers wait beside the road.',
    greed: 0.45,
    courage: 0.7,
    pride: 0.45,
    trust: 0.55,
    base: -2,
    mix: { bowman: 7, footman: 2 },
  },
  tor: {
    name: 'Dunstan Barrow',
    short: 'Dunstan',
    line: 'Likes salt beef, plain oaths and short sieges. Few men, all in mail.',
    greed: 0.25,
    courage: 0.8,
    pride: 0.85,
    trust: 0.9,
    base: 2,
    mix: { armoured: 4, guard: 1 },
  },
};
// Who rules there: in the full game a king out of KINGDOMS ('fen' and 'ember' are ids there as well), else a lord of the old valley.
const KINGS = {};
export const ruler_row = (c, id) => (c.full && KINGDOMS[id] ? (KINGS[id] ||= king_row(KINGDOMS[id])) : LORDS[id]);
const king_row = (K) => ({
  name: K.ruler,
  short: K.ruler,
  line: K.motto,
  base: 0,
  ...K.n,
  mix: Object.fromEntries(Object.entries(K.mix).map(([r, n]) => [ROLES[r]?.old ?? r, n])),
});

export function make_lords(c, added = null) {
  if (c.full) return make_realms(c);
  const land = c.land.places,
    free = [...c.places.values()].filter((q) => q.kind === 'village' && (!added || added.has(q.id)));
  for (const id in LORDS) {
    const L = LORDS[id],
      pl = c.places.get(id);
    if (!pl || (added && !added.has(id))) continue;
    const l = {
      id,
      name: L.name,
      short: L.short,
      line: L.line,
      alive: true,
      feel: L.base,
      why: [],
      reasons: {},
      truce: 0,
      at_war: false,
      gold: 90,
      plan: null,
      next: 420 + c.range(0, 240),
      foes: {},
      talked: -999,
      asked: 200 + c.range(0, 300),
      grown: 0,
      share: 0,
      lost: 0,
      tired: 0,
      war_t: 0,
      raids: 0,
      broke_word: 0,
    };
    if (added) {
      l.next += c.t;
      l.asked += c.t;
    }
    c.lords.set(id, l);
    pl.owner = pl.first = id;
    pl.level = pl.level || 1;
    pl.rule = 'held';
    pl.food_days = 8;
    pl.garrison = men(c, id, 54);
    land.get(id).owner = id;
  }
  const given = free.some((v) => v.owner && v.owner !== 'you');
  if (!given)
    for (const id of c.lords.keys()) {
      // each lord starts with the village next to him
      if (added && !added.has(id)) continue;
      const at = c.places.get(id).p,
        home = seat(c).p;
      const v = free.filter((q) => !q.owner).sort((x, y) => dist(x.p, at) - dist(y.p, at))[0];
      if (v && dist(v.p, at) < dist(v.p, home)) {
        v.owner = v.first = id;
        land.get(v.id).owner = id;
      }
    }
  for (const l of c.lords.values()) if (!added || added.has(l.id)) feel_step(c, l, 0);
  const crafts = ['food', 'wood', 'stone', 'gold', 'iron'];
  free.forEach((v, i) => {
    v.craft = v.craft || crafts[i % 5];
    v.people = 24 + Math.floor(c.rnd() * 8);
    v.feel = 0;
    v.rule = v.owner ? 'held' : '';
    const far = dist(v.p, seat(c).p);
    v.militia = Math.round(clamp(21 + far / 13, 25, 32));
    v.garrison = v.owner ? men(c, v.owner, 18) : { spear: Math.ceil(v.militia * 0.6), archer: Math.floor(v.militia * 0.4) };
  });
}
// Soldiers of a lord's own sort worth about this much.
export function men(c, id, worth) {
  if (c.full && c.lords.has(id)) return levy(c, id, worth);
  const mix = mix_of(c, id);
  let each = 0;
  for (const k in mix) each += mix[k] * POWER[k];
  const u = {};
  for (const k in mix) {
    const n = Math.round((worth / each) * mix[k]);
    if (n > 0) u[k] = n;
  }
  if (!count(u)) u[Object.keys(mix).at(-1)] = 1;
  return u;
}
const own = (c, id, kind) => c._list().filter((q) => q.owner === id && (!kind || q.kind === kind));
const armies = (c, id) => [...c.armies.values()].filter((a) => a.owner === id);
export function lord_power(c, l) {
  if (c.full) return strength(c, l.id);
  let p = 0;
  for (const q of own(c, l.id)) p += power(q.garrison);
  for (const a of armies(c, l.id)) p += power(a.units);
  return p;
}
export function your_power(c) {
  if (c.full) return strength(c, 'you');
  let p = 0;
  for (const q of own(c, 'you')) p += power(q.garrison);
  for (const a of armies(c, 'you')) p += power(a.units, {}, a.hero && c.heroes.get(a.hero));
  return p;
}

// ---------------------------------------------------------------- feelings, always with a reason
export function feel_add(c, id, key, text, n, cap = 60) {
  if (c.full) return feel_add2(c, id, 'you', key, text, n, cap);
  const l = c.lords.get(id);
  if (!l || !l.alive) return;
  const r = (l.reasons[key] ||= { text, n: 0 });
  r.text = text;
  r.n = clamp(r.n + n, -cap, cap);
}
function feel_step(c, l, d) {
  const L = ruler_row(c, l.id),
    w = [];
  for (const k in l.reasons) {
    const r = l.reasons[k];
    r.n *= Math.pow(r.n < 0 ? 0.93 + 0.03 * L.pride : 0.95, d);
    if (Math.abs(r.n) < 1) delete l.reasons[k];
    else w.push({ text: r.text, n: Math.round(r.n) });
  }
  const put = (text, n) => {
    n = Math.round(n);
    if (n) w.push({ text, n });
  };
  put(L.base < 0 ? 'Never liked you much' : 'Curious about you', L.base);
  const pl = c.places.get(l.id),
    near = own(c, 'you').filter((q) => q.kind !== 'site' && q.id !== seat_id(c) && dist(q.p, pl.p) < 75).length;
  put('Your banners are close to his'.replace('his', lady(l) ? 'hers' : 'his'), -5 * near);
  if (c.share > RULES.uneasy / 100) put('You are growing too strong', -(c.share - RULES.uneasy / 100) * 110);
  if (seat(c).store.gold > 500) put('Your gold makes others hungry', -8 * L.greed);
  for (const o of c.lords.values())
    if (o !== l && o.alive && o.at_war && (l.foes[o.id] || 0) > 0) {
      put(`You both fight ${o.short}`, 16);
      break;
    }
  if (seat(c).people > 120 && !l.at_war) put('Your traders are welcome', 5);
  if (l.truce > c.t) put('You have a truce', 8);
  if (hard_of(c).feel) put(hard_of(c).feel > 0 ? 'A gentle land (your choice)' : 'A hard land (your choice)', hard_of(c).feel);
  folk_feel(c, l, put);
  let n = 0;
  for (const x of w) n += x.n;
  w.sort((a, b) => Math.abs(b.n) - Math.abs(a.n));
  l.why = w;
  l.feel = clamp(Math.round(n), -100, 100);
}

// ---------------------------------------------------------------- one turn of a lord, dt seconds
export function lord_step(c, l, dt) {
  if (!l.alive || c.full) return; // the full game: power/realms.js, brain.js, ops.js
  const d = dt / C.day,
    L = ruler_row(c, l.id),
    pl = c.places.get(l.id),
    vs = own(c, l.id, 'village'),
    hard = 1 + 0.1 * (c.year - 1);
  feel_step(c, l, d);
  if (pl.owner !== l.id) return;
  const cap = cap_of(c, l),
    now = lord_power(c, l);
  // The lake toll stops when the water gate falls or the town is surrounded.
  const toll = l.id === 'mere' && !pl.siege && c.land.of_place(pl.id).some((q) => q.kind === 'gate' && q.sub === 'bridge' && !q.dead) ? 12 : 0;
  l.gold += d * (36 + toll + 12 * pl.level + 9 * vs.length + 7 * own(c, l.id, 'site').length) * hard * (pl.siege ? 0.2 : 1) * hard_of(c).gold;
  // more than he can feed: they go home to their fields
  if (now > cap * 1.15 && c.rnd() < d * 6) for (const k in pl.garrison) pl.garrison[k] -= Math.floor(pl.garrison[k] * 0.05 + c.rnd());
  for (const k in pl.garrison) if (pl.garrison[k] <= 0) delete pl.garrison[k];
  // new soldiers
  if (now < cap && l.gold > 6 && !pl.siege) {
    l.recruit = (l.recruit || 0) + d * (9 + 3 * pl.level + 2 * vs.length) * (now < cap * 0.5 ? 1.35 : 1);
    if (l.recruit >= 3) {
      const u = men(c, l.id, l.recruit);
      for (const k in u) pl.garrison[k] = (pl.garrison[k] || 0) + u[k];
      l.gold -= power(u) * 5;
      l.recruit = 0;
    }
  }
  for (const v of own(c, l.id))
    if (v.kind !== 'castle' && !v.siege && count(v.garrison) < (v.kind === 'site' ? 4 : 9 + c.year) && c.rnd() < d * 2.5) {
      const k = c.rnd() < 0.5 ? 'footman' : 'bowman';
      v.garrison[k] = (v.garrison[k] || 0) + 1;
    }
  // masons put the castle right after a fight, at your prices and your pace
  if (pl.mending) {
    const S = pl.store,
      P = C.price;
    for (const k of ['stone', 'wood']) {
      const n = Math.min(60 - S[k], (l.gold - 40) / P[k][0]);
      if (S[k] < 60 && n > 0) {
        S[k] += n;
        l.gold -= n * P[k][0];
      }
    }
    mend_step(c, pl, stands(c, pl), dt);
  }
  lord_upgrade(c, l, pl);
  // the castle grows
  l.grown += d;
  const price = 170 + 150 * pl.level;
  if (pl.level < 5 && l.gold > price + 40 && l.grown > 13 && !pl.siege && !c.fights.length) {
    l.gold -= price;
    l.grown = 0;
    pl.level++;
    c.build_up(pl);
    c.tell('build', `${l.name} has made ${pl.name} stronger.`, pl.p);
  }
  pl.food_days = pl.siege ? pl.food_days : 8;
  if (c.last_war === 2) {
    // the league thinks for all of them; who is not with it goes home
    for (const a of armies(c, l.id)) if (!a.fight && !a.path.length && a.order.do === 'camp' && !c.league.men?.includes(a.id)) c._home(a);
    return;
  }
  lord_learns(c, l);
  defend(c, l, pl);
  if (l.plan) plan_step(c, l, pl);
  else {
    for (const a of armies(c, l.id)) if (!a.fight && a.order.do === 'camp' && !a.path.length) c._home(a);
    if (c.t > l.next) make_plan(c, l, pl, now, cap);
  }
  ask_step(c, l, now, cap);
}
export function cap_of(c, l) {
  if (c.full) return realm_cap(c, l.id);
  const pl = c.places.get(l.id);
  const gone = [...c.lords.values()].filter((o) => !o.alive).length;
  return (
    (36 + 15 * (pl.level - 1) + 6 * own(c, l.id, 'village').length + 6 * (c.year - 1)) *
    (1 + 0.6 * RULES.fright(gone, c.lords.size)) *
    (c.held.castles ? 1.6 : 1) *
    (1 + 1.2 * Math.max(0, c.share - RULES.hiring / 100)) *
    (l.id === 'crag' ? 1.05 : 1) *
    (l.learned && c.year > 1 ? 1.2 : 1) *
    hard_of(c).men
  );
}

function defend(c, l, pl) {
  let foe = null;
  for (const a of c.armies.values())
    if (c.hostile(a.owner, l.id) && a.owner !== 'robbers' && dist(a.p, pl.p) < pl.rim + 30 && spotted(c, a, l.id)) {
      foe = a;
      break;
    }
  l.threat = foe ? foe.id : 0;
  if (!foe) return;
  for (const a of armies(c, l.id)) {
    if (a.fight || a.follow === foe.id || (l.plan?.far && l.plan.army === a.id)) continue;
    if (l.plan && l.plan.army === a.id && l.plan.do !== 'relief') {
      l.plan = null;
      l.next = c.t + 120;
    }
    if (power(a.units) + power(pl.garrison) * 0.5 > power(foe.units) * 0.95) c.do({ do: 'march', army: a.id, to: foe.id, by: l.id });
    else if (a.order.do !== 'home') c._home(a);
  }
}

function free_men(c, l, pl, share) {
  // whom he can send while the rest guards the castle
  const u = {};
  for (const k in pl.garrison) {
    const n = Math.floor(pl.garrison[k] * share);
    if (n > 0) u[k] = n;
  }
  return u;
}
function make_plan(c, l, pl, now, cap) {
  const L = ruler_row(c, l.id),
    t = c.t,
    rest = (a, b) => {
      l.next = t + c.range(a, b) * (1.5 - 0.6 * L.courage) * (c.year === 1 ? 1.25 : 1) * hard_of(c).rest;
    };
  const tricks = pl.siege ? [] : war_plans(c, l),
    door = !!l.threat && tricks.length > 0; // with an army of yours at his door he still sends a few men round you
  if (pl.siege || (l.threat && !door)) return rest(30, 60);
  const send = free_men(c, l, pl, Math.min(0.55 + 0.12 * L.courage, 1 - (16 + 5 * c.year) / Math.max(1, power(pl.garrison)))),
    force = power(send),
    list = [];
  if (force < 9) return rest(60, 120);
  const angry = l.at_war || l.feel < -28;
  if (!door)
    for (const q of c._list()) {
      if (q.owner === l.id || q.siege) continue;
      const far = dist(q.p, pl.p);
      if (far > 175) continue;
      if (q.owner && q.kind !== 'castle' && q.kind !== 'home' && t > 1200 && t - q.rule_t < 2400 && c.rnd() < 0.88) continue; // a place that has just changed hands is left alone for a while
      if (q.kind === 'village' && fresh(c, q)) continue;
      const rich = riches(c, q); // a village you built up is a prize: they come for it more often, and with more men
      const need = c.strength_at(q) * (1.4 - 0.3 * L.courage),
        can = force / Math.max(4, need),
        close = clamp(1.5 - far / 130, 0.2, 1.3);
      if (q.owner === '') {
        if (
          q.kind === 'village' &&
          can > 1 &&
          own(c, l.id, 'village').length < 1 + Math.floor((c.year + 1) / 2) &&
          (t > 3300 || dist(q.p, seat(c).p) > 95)
        )
          list.push(['take', q, 1.1 * close * (0.6 + L.greed)]);
        if (q.kind === 'site' && t > 900 && own(c, l.id, 'site').length < 1) list.push(['take', q, 0.5 * close]);
        if (q.kind === 'ruin' && t > 3600) list.push(['take', q, 0.25 * close]);
      } else if (q.owner === 'you') {
        if (holy_peace(c)) continue;
        const envy = wonder_angry(c, l, q),
          pull = wonder_pull(c, l, q);
        if (l.truce > t) {
          if (!(L.trust < 0.3 && l.feel < -10 && now > cap * 0.75 && l.truce - t < 1200)) continue;
        }
        const big = q.kind === 'home' || q.kind === 'castle';
        if (t > 640 && (angry || L.greed > 0.8) && (q.kind === 'home' || q.kind === 'village') && l.feel < 12)
          list.push(['raid', q, (0.5 + L.greed * 0.7) * close * (angry ? 1.3 : 0.7) * (1 + rich)]);
        if (t < 1100 || (big && t < 2400) || (q.kind === 'home' && t < 4300 && c.share < RULES.bold / 100)) continue;
        if (!angry && !envy && !(L.greed > 0.8 && l.feel < -5)) continue;
        if (q.kind === 'site' && c.rnd() < 0.7) continue;
        if (q.kind === 'ruin' && c.rnd() < 0.65) continue;
        if (can > (big ? 0.95 : 1))
          list.push([
            big ? 'siege' : 'take',
            q,
            (big ? 0.75 * L.courage + 0.3 : 1.1) * close * (1 + -l.feel / 90) * clamp(can, 0.8, 1.7) * (1 + 1.5 * rich) * pull,
          ]);
      } else {
        const o = c.lords.get(q.owner);
        if (!o) continue;
        const fight = (l.foes[q.owner] || 0) > 0,
          big = q.kind === 'castle';
        if (q.kind === 'site' && c.rnd() < 0.8) continue;
        if (!fight && c.rnd() > 0.2 + 0.25 * L.greed) continue;
        if (can > (big ? 1.15 : 1.05))
          list.push([big ? 'siege' : 'take', q, (big ? 0.28 : 0.7) * close * (fight ? 1.4 : 0.6) * clamp(can, 0.8, 1.5)]);
      }
    }
  for (const w of tricks) list.push([w[0], pl, w[1], w]);
  list.push(['rest', null, 0.45]);
  let sum = 0;
  for (const x of list) sum += x[2];
  let r = c.rnd() * sum,
    got = list.at(-1);
  for (const x of list) {
    r -= x[2];
    if (r <= 0) {
      got = x;
      break;
    }
  }
  const [what, q, , far] = got;
  if (what === 'rest') return rest(60, 170);
  // no more than two lords at your throat in the first two years
  if (q.owner === 'you') {
    let busy = 0;
    for (const o of c.lords.values()) if (o !== l && o.plan && c.places.get(o.plan.place)?.owner === 'you') busy++;
    if (busy >= (c.year < 3 ? 1 : 2) + hard_of(c).more) return rest(60, 120);
  }
  let units = send;
  if (far) {
    units = men(c, l.id, clamp(10 + c.t / 300, 12, Math.min(34, force)));
  } else if (what === 'raid')
    units = men(c, l.id, clamp((6 + c.t / 420) * (1 + 0.6 * riches(c, q)) * hard_of(c).raid, 7, Math.min(24 + 14 * riches(c, q), force)));
  else if (q.kind === 'site') units = men(c, l.id, Math.min(force, 12));
  else if (q.kind !== 'castle' && q.kind !== 'home') {
    const want = c.strength_at(q) * (1.9 + 0.5 * riches(c, q)) + 8;
    if (force > want) for (const k in units) units[k] = Math.ceil((units[k] * want) / force);
  }
  for (const k in units) {
    units[k] = Math.min(units[k], pl.garrison[k] || 0);
    if (!units[k]) delete units[k];
  }
  if (!count(units)) return rest(40, 80);
  const o = c.do({ do: 'army', place: pl.id, units, by: l.id });
  if (!o.ok) return rest(40, 80);
  if (q.owner === 'you' && l.truce > t) {
    l.truce = 0;
    l.at_war = true;
    c.tell(
      'betray',
      `${l.name} has broken the truce. His word lasted until it was worth something.`.replace('His', lady(l) ? 'Her' : 'His'),
      pl.p,
      'warn',
    );
  }
  l.plan = {
    do: what,
    place: q.id,
    army: o.id,
    stage: 'go',
    t,
    text: PLAN_TEXT[what] || { raid: `Wants to burn fields at ${q.name}`, take: `Wants ${q.name}`, siege: `Marches on ${q.name}` }[what],
  };
  const a = c.armies.get(o.id);
  if (far) {
    plan_go(c, l, far);
    return rest(200, 420);
  }
  c.send(a, { do: what === 'raid' ? 'raid' : what === 'siege' ? 'siege' : 'storm', place: q.id });
  const eta = c.eta(a);
  if (q.owner === 'you' && eta < hard_of(c).warn) a.hold = c.t + hard_of(c).warn - eta; // they gather outside first: you always have time
  if (q.owner === 'you' && what !== 'raid' && !l.at_war) {
    l.at_war = true;
    l.war_t = c.t;
    c.tell('war', `${l.name} is at war with you. ${l.why[0] ? l.why.find((x) => x.n < 0)?.text + '.' : ''}${said(l, 'war')}`, pl.p, 'warn');
  }
  if (what === 'raid') l.raids++;
  rest(200, 420);
}
function plan_step(c, l, pl) {
  const p = l.plan,
    a = c.armies.get(p.army),
    q = c.places.get(p.place),
    end = () => {
      l.plan = null;
      l.next = Math.max(l.next, c.t + 90);
    };
  if (!a) return end();
  if (a.fight) return;
  if (a.order.do === 'home') return end();
  if (p.far) return plan_far(c, l, a, end);
  if (q.owner === l.id) {
    c._home(a);
    return end();
  }
  if (c.t - p.t > 1500) {
    c._home(a);
    return end();
  }
  if (p.do !== 'siege') {
    if (!a.path.length && a.order.do === 'camp') {
      c._home(a);
      end();
    } else if (a.order.again && c.t > a.order.again) {
      a.order.again = 0;
      c.do({ do: 'storm', army: a.id, place: q.id, by: l.id });
    }
    return;
  }
  siege_step(c, a, q, p, l.id, () => {
    c._home(a);
    end();
  });
}
// An army of a lord before a castle: camp, build, then storm or starve.
export function siege_step(c, a, q, p, id, leave) {
  if (a.path.length) return;
  if (p.stage === 'go') {
    p.stage = 'camp';
    p.t2 = c.t;
    const n = count(a.units);
    for (const [k, m] of [
      ['ladder', 1 + Math.floor(n / 25)],
      ['ram', n > 30 ? 1 : 0],
      ['tower', n > 90 ? 1 : 0],
    ])
      if (m > 0) {
        if (k === 'tower') a.units.crew = (a.units.crew || 0) + 4;
        c.do({ do: 'engine', army: a.id, kind: k, n: m, by: id });
      }
    if (q.owner === 'you')
      c.tell('siege', `${c.who(id)} makes camp before ${q.name}. They are building ladders${n > 30 ? ' and a ram' : ''}.`, a.p, 'warn');
    return;
  }
  const f = power(a.units),
    in_ = c.strength_at(q);
  if (p.stage === 'camp') {
    if (a.making && c.t - p.t2 < 170) return;
    if (c.t - p.t2 < 50) return;
    if (f > in_ * 0.82 || (c.last_war === 2 && f > in_ * 0.78)) {
      c.do({ do: 'storm', army: a.id, place: q.id, by: id });
      if (q.owner !== id && !a.fight) return;
      p.stage = 'storm';
      return;
    }
    if (f > power(q.garrison) * 1.05) {
      c.do({ do: 'surround', army: a.id, place: q.id, by: id });
      p.stage = 'starve';
      p.t3 = c.t;
      return;
    }
    if (q.owner === 'you') c.tell('siege', `${c.who(id)} looks at your walls at ${q.name} for a long time, and goes home.`, a.p, 'good');
    return leave();
  }
  if (p.stage === 'starve') {
    if (c.t - p.t3 > 620 || f < power(q.garrison)) {
      if (f > in_ * 0.7 && !p.again) {
        p.again = 1;
        p.stage = 'storm';
        c.do({ do: 'storm', army: a.id, place: q.id, by: id });
      } else {
        if (q.owner === 'you') c.tell('siege', `${c.who(id)} gives up before ${q.name} and goes home.`, a.p, 'good');
        leave();
      }
    } else if (f > in_ * 0.95) c.do({ do: 'storm', army: a.id, place: q.id, by: id });
    return;
  }
  if (p.stage === 'storm' && a.order.do === 'camp') leave();
}

// ---------------------------------------------------------------- what they ask of you
function ask_step(c, l, now, cap) {
  if (c.t < l.asked || c.asks.length || c.over || c.t < c.tales.hush) return;
  const L = ruler_row(c, l.id),
    mine = your_power(c),
    he = lady(l) ? 'She' : 'He';
  l.asked = c.t + c.range(420, 900);
  const gold = seat(c).store.gold,
    put = (text, options, kind, more = {}) => {
      c.asks.push({ id: c.next++, lord: l.id, kind, text, options, until: c.t + 150, ...more });
      c.tell('ask', `${l.name} sends a rider with a message.`, seat(c).p, 'ask');
    };
  if (l.at_war) {
    if (now < cap * 0.55 || (c.t - l.war_t > 1500 && l.feel > -45 && c.rnd() < 0.6)) {
      const g = Math.round(clamp(l.gold * 0.4, 20, 120));
      put(
        now < cap * 0.55
          ? `"Enough. My soldiers are tired and so am I. Take ${g} gold and let us have peace."`
          : `"This war feeds nobody but crows. Shall we stop?"`,
        [
          { id: 'yes', text: 'Make peace', help: now < cap * 0.55 ? `You get ${g} gold. No attacks for a year.` : 'No attacks for half a year.' },
          { id: 'no', text: 'Fight on', help: `${he} will be angry.` },
        ],
        'peace',
        { gold: now < cap * 0.55 ? g : 0 },
      );
    }
    return;
  }
  if (c.t < 600) return;
  const foe = Object.keys(l.foes).find((k) => l.foes[k] > 0 && c.lords.get(k)?.alive);
  if (l.feel > 14 && foe && c.rnd() < 0.5) {
    const f = c.lords.get(foe);
    return put(
      `"${f.short} burns my villages. Send me 60 gold for soldiers and I will remember it."`,
      [
        { id: 'yes', text: 'Send 60 gold', help: `${l.short} will like you more. ${f.short} will not.` },
        { id: 'no', text: 'Stay out of it', help: 'Nothing changes much.' },
      ],
      'help',
      { foe },
    );
  }
  if (l.feel > 12 && l.truce < c.t && c.rnd() < 0.7)
    return put(
      `"You keep a tidy valley. Shall we promise to leave each other alone for a year?"`,
      [
        { id: 'yes', text: 'Promise', help: 'No attacks for a year. Breaking it is remembered by everyone.' },
        { id: 'no', text: 'Keep your hands free', help: 'A small insult.' },
      ],
      'pact',
    );
  if (l.feel < 10 && now > mine * 0.7 && c.t > 1000 && c.rnd() < 0.3 + L.greed * 0.6 && l.truce < c.t) {
    const g = Math.round(clamp(30 + gold * 0.22, 30, 220) / 5) * 5;
    return put(
      `"Your valley is rich and your walls are thin. ${g} gold, and my men stay at home."`,
      [
        { id: 'yes', text: `Pay ${g} gold`, help: 'No attacks for half a year.' },
        { id: 'no', text: 'Refuse', help: `${he} may come and take it.` },
      ],
      'demand',
      { gold: g },
    );
  }
  if (l.feel > 34) {
    const g = Math.round(c.range(30, 70));
    l.asked += 300;
    seat(c).store.gold += g;
    return c.tell('gift', `${l.name} sends you ${g} gold and good wishes.`, seat(c).p, 'good');
  }
}
export function answer(c, cmd) {
  const q = c.asks.find((x) => x.id === cmd.ask);
  if (!q) return no('That message is old now.');
  const o = q.options.find((x) => x.id === cmd.pick);
  if (!o) return no('Choose an answer.');
  const stop = cannot(c, q, o);
  if (stop) return no(stop);
  const home = seat(c),
    l = c.lords.get(q.lord),
    pay = (!o.cmd && o.cost) || (cmd.pick === 'yes' && (q.kind === 'demand' ? { gold: q.gold } : q.kind === 'help' ? { gold: 60 } : null)) || {};
  for (const k in pay) if (!((purse(c, k)[k] || 0) >= pay[k])) return no(`You need ${pay[k]} ${k} at home.`);
  return {
    ok: true,
    cost: pay,
    act: () => {
      c.asks.splice(c.asks.indexOf(q), 1);
      for (const k in pay) purse(c, k)[k] -= pay[k];
      settle(c, q, o, l, home);
    },
  };
}
export function settle(c, q, o, l, home) {
  c.tales.hush = c.t + 70;
  if (answered(c, q, o)) return;
  if (q.tale) {
    tale_answer(c, q, o);
    return;
  }
  if (!l) {
    happen_answer(c, q, o, home);
    return;
  }
  if (!l.alive) return;
  const yes = o.id === 'yes',
    y = C.day * 6;
  if (q.kind === 'peace') {
    if (yes) {
      peace(c, l, y);
      home.store.gold += q.gold || 0;
      feel_add(c, l.id, 'peace', 'You gave peace', 14);
    } else feel_add(c, l.id, 'peace', 'You refused peace', -8);
  }
  if (q.kind === 'pact') {
    if (yes) {
      l.truce = c.t + 2 * y;
      feel_add(c, l.id, 'pact', 'You promised friendship', 10);
      c.tell('peace', `You and ${l.name} have a truce for a year.`, null, 'good');
    } else feel_add(c, l.id, 'pact', 'You turned down a promise', -5);
  }
  if (q.kind === 'demand') {
    if (yes) {
      l.truce = c.t + y;
      l.gold += q.gold;
      feel_add(c, l.id, 'paid', 'You paid when asked', 6);
    } else {
      feel_add(c, l.id, 'paid', 'You refused to pay', -14);
      l.next = Math.min(l.next, c.t + c.range(60, 200));
    }
  }
  if (q.kind === 'help') {
    if (yes) {
      l.gold += 60;
      feel_add(c, l.id, 'helped', 'You helped in a hard year', 20);
      feel_add(c, q.foe, 'helped', `You paid for ${l.short}'s soldiers`, -9);
    }
  }
}
hand_in({ settle });
export function peace(c, l, secs) {
  if (c.full) return; // wars.js
  l.at_war = false;
  l.truce = c.t + secs;
  c.tell('peace', `Peace with ${l.name}.`, c.places.get(l.id).p, 'good');
  for (const a of armies(c, l.id))
    if (!a.fight) {
      const q = c.places.get(a.order.place);
      if (!q || q.owner === 'you') c._home(a);
    }
  for (const a of armies(c, 'you')) {
    const q = c.places.get(a.order?.place);
    if (q && q.owner === l.id && !a.fight) c.do({ do: 'camp', army: a.id });
  }
  if (l.plan && c.places.get(l.plan.place)?.owner === 'you') l.plan = null;
}

// ---------------------------------------------------------------- what you say to them
export function talk(c, cmd, pl) {
  const home = seat(c),
    S = home.store;
  if (pl && !cmd.lord) return talk_village(c, cmd, pl, S);
  const l = c.lords.get(cmd.lord),
    what = cmd.what;
  if (!l) return no('Talk to whom?');
  if (!l.alive) return no(`${l.name} rules nothing anymore.`);
  if (c.full) return no('Write to them on the page of the kings.');
  if (c.last_war === 2) return no('The last war has begun. No lord listens anymore.');
  const L = ruler_row(c, l.id),
    wait = Math.ceil(l.talked + 45 - c.t);
  const gold = Math.max(0, Math.floor(cmd.gold ?? (what === 'gift' ? 40 : 0))),
    mine = your_power(c),
    his = lord_power(c, l),
    him = lady(l) ? 'She' : 'He';
  if (wait > 0) return no(`Your rider is still on the road. Wait ${n_many(wait, 'second')}.`);
  const go = (cost, f) => {
    if (cost.gold && S.gold < cost.gold) return { ...no(`You need ${cost.gold} gold at home.`), cost };
    return {
      ok: true,
      cost,
      act: () => {
        l.talked = c.t;
        if (cost.gold) S.gold -= cost.gold;
        return f();
      },
    };
  };
  if (what === 'gift') {
    if (gold < 10) return no('A gift should be at least 10 gold.');
    return go({ gold }, () => {
      l.gold += gold;
      c.count.gifts++;
      feel_add(c, l.id, 'gift', 'Your gifts', (gold / 5) * (0.7 + 0.5 * L.trust) * (l.at_war ? 0.5 : 1), 34);
      c.tell('gift', `${l.name} thanks you for ${gold} gold.${said(l, 'gift')}`, null, 'good');
      return { yes: true };
    });
  }
  if (what === 'peace') {
    if (!l.at_war) return no('You are not at war.');
    return go({ gold }, () => {
      const s = l.feel * 0.4 + (mine / Math.max(10, his) - 1) * 26 + gold / 5 - 12 * L.pride + 8 + l.tired;
      if (s > 0) {
        l.gold += gold;
        peace(c, l, C.day * 6);
        feel_add(c, l.id, 'peace', 'You made peace', 12);
        return { yes: true };
      }
      S.gold += gold;
      l.tired += 4;
      c.tell('peace', `${l.name} will not hear of peace${gold < 80 ? '. More gold might help, or a victory' : ' yet'}.`, null, 'bad');
      return { yes: false };
    });
  }
  if (what === 'truce') {
    if (c.share > RULES.noTruce / 100 && l.feel < 0)
      return no(
        `You hold ${Math.round(c.share * 100)} of every 100 fields. Above ${RULES.noTruce}, ${l.short} makes no truce unless ${him.toLowerCase()} likes you.`,
      );
    const price = Math.round(((50 + his * 0.9 + Math.max(0, -l.feel) * 1.6 + S.gold * 0.12) * (1 + c.share * 2)) / 5) * 5;
    if (l.truce > c.t + 600) return no('You have a truce already.');
    return go({ gold: price }, () => {
      l.gold += price;
      peace(c, l, C.day * 6);
      return { yes: true };
    });
  }
  if (what === 'help') {
    if (l.feel < 28) return no(`${l.short} does not like you enough: ${Math.round(l.feel)} now, and it takes 28. Gifts help.`);
    const foe = [...c.lords.values()].find((o) => o.alive && o.at_war && o !== l);
    if (!foe) return no('You have no war to help with.');
    return go({ gold: 60 }, () => {
      l.foes[foe.id] = 1;
      foe.foes[l.id] = 1;
      l.next = c.t;
      feel_add(c, l.id, 'asked', 'You asked for soldiers', -8);
      c.tell('gift', `${l.name} will march against ${foe.short}.`, null, 'good');
      return { yes: true };
    });
  }
  if (what === 'threat')
    return go({}, () => {
      if (mine > his * (1.25 + 0.5 * L.pride) && c.rnd() < 0.85) {
        const g = Math.round(clamp(l.gold * 0.35, 15, 110));
        l.gold -= Math.min(l.gold, g);
        S.gold += g;
        l.truce = Math.max(l.truce, c.t + C.day * 4);
        feel_add(c, l.id, 'threat', 'You threatened', -16);
        c.tell('gift', `${l.name} looks at your soldiers and sends ${g} gold.`, null, 'good');
        return { yes: true };
      }
      feel_add(c, l.id, 'threat', 'You threatened', -14);
      c.tell('war', `${l.name} laughs at your threat. ${him} will remember it.${said(l, 'scorn')}`, null, 'bad');
      return { yes: false };
    });
  return no('Say what?');
}
function talk_village(c, cmd, pl, S) {
  if (pl.kind !== 'village') return no('There is nobody to talk to.');
  if (pl.owner === 'you') {
    if (cmd.what !== 'gift') return no('They are already yours.');
    if (S.gold < 20) return { ...no('You need 20 gold at home.'), cost: { gold: 20 } };
    return {
      ok: true,
      cost: { gold: 20 },
      act: () => {
        S.gold -= 20;
        pl.joy = Math.min(18, pl.joy + 10);
        pl.joy_why = 'Your gifts';
        if (c.full) pl.calm = Math.min(100, pl.calm + 6);
        else pl.unrest = Math.max(0, pl.unrest - 0.4);
        c.tell('gift', `${pl.name} drinks to your health.`, pl.p, 'good');
      },
    };
  }
  if (pl.owner) return no(`${pl.name} belongs to ${c.who(pl.owner)}.`);
  if (cmd.what === 'gift') {
    const g = Math.max(15, Math.floor(cmd.gold ?? 25));
    if (S.gold < g) return { ...no(`You need ${g} gold at home.`), cost: { gold: g } };
    if (c.t < (pl.talked || 0)) {
      const h = Math.max(1, Math.ceil(((pl.talked - c.t) / C.day) * 24));
      return no(`They are still busy with your last gift. Again in ${h === 1 ? 'an hour' : h + ' hours'}.`);
    }
    return {
      ok: true,
      cost: { gold: g },
      act: () => {
        S.gold -= g;
        pl.talked = c.t + 120;
        pl.feel = clamp(pl.feel + Math.min(16, g * 0.45), -100, 100);
        c.tell('gift', `${pl.name} is glad of your gift.`, pl.p, 'good');
      },
    };
  }
  if (cmd.what === 'join') {
    const need = 45,
      cost = { gold: 60 + 25 * own(c, 'you', 'village').length };
    if (pl.feel < need)
      return {
        ...no(
          `${pl.name} does not trust you enough yet: ${Math.round(pl.feel)}, and it takes ${need}. A gift of 25 gold adds about 11, and driving off robbers helps too.`,
        ),
        cost,
      };
    if (S.gold < cost.gold) return { ...no(`You need ${cost.gold} gold at home for the feast.`), cost };
    return {
      ok: true,
      cost,
      why: pl.store.gold + village_chest(pl) >= 1 ? `They bring ${Math.round(pl.store.gold + village_chest(pl))} gold of their own.` : '',
      act: () => {
        S.gold -= cost.gold;
        const g = pl.garrison,
          bring = Math.round(pl.store.gold + village_chest(pl));
        c._take(pl, 'you', null);
        pl.garrison = g;
        lodge(c, pl); // they keep their houses
        pl.rule = 'local';
        pl.mood = 66;
        c.count.joined++;
        c.tell('taken', `${pl.name} joins you of its own will${bring > 0 ? `, and brings ${bring} gold` : ''}.`, pl.p, 'good');
      },
    };
  }
  return no('Say what?');
}

// ---------------------------------------------------------------- after fights and takings
export function lords_after_fight(c, f, win, dead, was) {
  if (c.full) realm_fought(c, f, win, dead, was);
  else for (const s of [0, 1]) {
    const l = c.lords.get(f.owner[s]);
    if (!l) continue;
    l.lost += dead[s];
    if (f.owner[1 - s] === 'you') {
      feel_add(c, l.id, 'blood', 'You killed soldiers of theirs', -Math.min(14, 3 + dead[s] * 0.3));
      if (win !== s) l.tired += 5;
      remember(c, l, was[1 - s]);
    }
    if (c.league && c.last_war === 2 && f.owner[1 - s] === 'you') c.league.dead += dead[s];
  }
  if (f.owner.includes('robbers') && f.owner[win] === 'you') {
    c.count.robbers = (c.count.robbers || 0) + 1;
    const g = 25 + Math.floor(c.rnd() * 25);
    seat(c).store.gold += g;
    for (const q of c._list()) if (q.kind === 'village' && !q.owner && dist(q.p, f.p) < 90) q.feel = clamp(q.feel + 18, -100, 100);
    c.tell('gift', `The robbers are gone. Their chest held ${g} gold, and the villages thank you.`, f.p, 'good');
  }
}
export const village_chest = (pl) => Math.min(40, 14 + pl.people); // what lies in the chest of a village that becomes yours
export function lords_after_take(c, pl, was, by, asked = false) {
  if (c.full) return realm_taken(c, pl, was, by, asked);
  const l = c.lords.get(was),
    k = c.lords.get(by);
  if (by === 'you' && !asked)
    for (const o of c.lords.values())
      if (o.id === was) feel_add(c, o.id, 'took', `You took ${pl.name}`, pl.kind === 'castle' ? -60 : -26);
      else if (pl.kind !== 'site') feel_add(c, o.id, 'grab', 'You take what you like', pl.kind === 'castle' ? -12 : was ? -3 : -4);
  if (k && l) {
    l.foes[by] = 1;
    k.foes[was] = 1;
  }
  if (l && pl.id === l.id && l.alive) {
    l.alive = false;
    l.plan = null;
    l.at_war = false;
    for (const a of armies(c, l.id))
      if (!a.fight) {
        c._end_army(a);
      } else {
        a.units = Object.fromEntries(Object.entries(a.units));
        a.lost_lord = 1;
      }
    for (const q of own(c, l.id)) {
      c._own(q, '');
      q.rule = '';
      q.militia = q.militia || 12;
      q.feel = by === 'you' ? 8 : 0;
    }
    c.tell(
      'fell',
      `${l.name} has lost everything. ${by === 'you' ? 'The castle is yours, and the villages wait to see what you do.' + said(l, 'lost') : `${c.who(by)} sits in ${pl.name} now.`}`,
      pl.p,
      by === 'you' ? 'good' : 'warn',
    );
    const left = [...c.lords.values()].filter((o) => o.alive);
    if (by === 'you' && c.last_war < 2 && left.length) {
      // the others take fright and fill their castles
      for (const o of left) {
        const q = c.places.get(o.id),
          u = men(c, o.id, 44 + 8 * c.year);
        for (const x in u) q.garrison[x] = (q.garrison[x] || 0) + u[x];
      }
      c.tell(
        'league',
        `${left.length > 1 ? 'The other lords have' : `${left[0].name} has`} heard what happened at ${pl.name}. They are hiring soldiers and closing their gates.`,
        null,
        'warn',
      );
    }
    if (c.last_war === 2 && !left.length) c.league.done = true;
  }
}

// ---------------------------------------------------------------- how much is whose, and the last war
export const WEIGHT = RULES.weight;
export function share_step(c) {
  if (c.full) return realm_share(c);
  let all = 0,
    you = 0,
    castles = 0;
  const of = {};
  for (const q of c._list()) {
    const w = WEIGHT[q.kind] || 0;
    all += w;
    if (q.owner === 'you') {
      you += w;
      if (q.kind === 'castle') castles++;
    } else if (q.owner) of[q.owner] = (of[q.owner] || 0) + w;
  }
  c.held.of = c.lords.size;
  c.share = you / all;
  c.held.castles = castles;
  for (const l of c.lords.values()) l.share = (of[l.id] || 0) / all;
  if (c.held.of && castles >= c.held.of && !c.over) {
    c.over = 'won';
    c.tell('won', 'All the castles fly your banner. The land is yours.', seat(c).p, 'good');
  }
}
export function league_step(c) {
  if (c.full) return; // wars.js
  const left = [...c.lords.values()].filter((l) => l.alive && !l.apart);
  if (c.over) return;
  if (c.last_war === 0) {
    const late = c.t > C.day * 12 * (c.held.castles ? RULES.years : RULES.yearsWithoutCastle),
      home = seat(c);
    if (((c.share >= RULES.leaguePercent / 100 && c.t > RULES.earliest) || late) && left.length) {
      c.last_war = 1;
      c.league = { warn: c.t, start: c.t + C.day * hard_of(c).league, t: 0, dead: 0, beaten: 0, at: 0, host: 0, stage: 'wait', next: 0, next_t: 0 };
      const who = left.map((l) => l.short),
        list = who.length > 1 ? who.slice(0, -1).join(', ') + ' and ' + who.at(-1) : who[0];
      c.tell(
        'league',
        `${list} ${who.length > 1 ? 'have sworn to stop you together' : 'has sworn to stop you'}${late && c.share < RULES.leaguePercent / 100 ? `. ${home.people} people and full barns are more than they can bear to look at` : '. They fear how much land you hold'}. They come in ${n_many(hard_of(c).league, 'day')}.`,
        home.p,
        'warn',
      );
    }
    return;
  }
  const G = c.league;
  if (c.last_war === 1) {
    if (c.t < G.start) {
      const days = Math.ceil((G.start - c.t) / C.day);
      if (days < Math.min(3, hard_of(c).league) && G.said !== days) {
        G.said = days;
        c.tell('league', days === 1 ? 'The last war starts tomorrow. Walls, food, soldiers: now.' : 'Two days until the last war.', null, 'warn');
      }
      if (!left.length) G.done = true;
      return;
    }
    c.last_war = 2;
    G.all = 0;
    const sworn = [...c.lords.values()].filter((l) => !l.apart).length;
    for (const l of left) {
      l.at_war = true;
      l.truce = 0;
      l.plan = null;
      l.foes = {};
      const pl = c.places.get(l.id),
        u = men(c, l.id, 14 + 5 * c.year + 13 * RULES.fright(sworn - left.length, sworn));
      for (const k in u) pl.garrison[k] = (pl.garrison[k] || 0) + u[k];
      for (const a of armies(c, l.id)) if (!a.fight) c._home(a);
      G.all += lord_power(c, l);
    }
    G.stage = 'rest';
    G.next_t = c.t + 20;
    c.tell('league', 'The last war has begun. Their armies are gathering.', null, 'warn');
    return;
  }
  if (!left.length || G.done) return win(c, 'The last lord is gone. The last war is won.');
  let now = 0;
  for (const l of left) now += lord_power(c, l);
  if (G.beaten >= 3)
    return win(c, `Their armies are broken. ${left.map((l) => l.short).join(', ')} ${left.length > 1 ? 'kneel' : 'kneels'} before your keep.`);
  if (G.stage === 'rest') {
    if (c.t < G.next_t) return;
    G.men = [];
    G.hosts = (G.hosts || 0) + 1;
    // they meet at the castle nearest to your home, then come as one
    const home = seat(c),
      exposed = c._list().filter((q) => q.owner === 'you' && q.kind === 'castle');
    const goal = G.hosts % 2 === 1 && exposed.length ? exposed[Math.floor(c.rnd() * exposed.length)] : home;
    const lead = left
      .filter((l) => c.places.get(l.id).owner === l.id)
      .sort((a, b) => dist(c.places.get(a.id).p, goal.p) - dist(c.places.get(b.id).p, goal.p))[0];
    if (!lead) return;
    G.goal = goal.id;
    G.lead = lead.id;
    G.at = c.gate_of(c.places.get(lead.id));
    G.at = { x: G.at.x, y: G.at.y };
    // as many as they need to be sure, not every man they have: about a third more than you
    let could = 0;
    for (const l of left) if (!c.places.get(l.id).siege) could += power(c.places.get(l.id).garrison);
    const part = Math.min(
      RULES.host(left.length),
      Math.max((100 + 25 * c.year) * hard_of(c).host, your_power(c) * 1.35 * hard_of(c).host) / Math.max(1, could),
    );
    for (const l of left) {
      const pl = c.places.get(l.id),
        u = {};
      for (const k in pl.garrison) {
        const n = Math.floor(pl.garrison[k] * part);
        if (n > 0) u[k] = n;
      }
      if (!count(u) || pl.siege) continue;
      const o = c.do({ do: 'army', place: pl.id, units: u, by: l.id, name: `${l.name}'s banners` });
      if (o.ok) {
        G.men.push(o.id);
        c.send(c.armies.get(o.id), { do: 'march', p: { x: G.at.x + G.men.length, y: G.at.y + 1 } });
      }
    }
    // an army of one kind is easy to plan for
    const one = ['archer', 'spear', 'swords', 'knight'].find((k) => c.dear(k) > 1.3),
      first = c.armies.get(G.men[0]);
    if (one && first) {
      for (const k of G.men.map((id) => c.armies.get(id).units)) for (const x in k) k[x] = Math.ceil(k[x] * 2.7);
    }
    if (!G.men.length) {
      G.next_t = c.t + 60;
      G.hosts--;
      return;
    }
    G.stage = 'gather';
    G.t = c.t;
    G.sent = 0;
    c.tell(
      'league',
      `The lords gather their armies at ${c.places.get(lead.id).name}. They mean to march on ${goal.name}.${one ? ` They know you have hardly anything but ${plural(one)}, and bring many who are good against them.` : ''}`,
      G.at,
      'warn',
    );
    return;
  }
  const host = G.men.map((id) => c.armies.get(id)).filter(Boolean);
  if (!host.length) {
    G.beaten++;
    G.stage = 'rest';
    G.next_t = c.t + 1260;
    c.tell(
      'league',
      G.beaten >= 3 ? 'Their last army is gone.' : 'Their army is broken. They will try once more when they have found new men.',
      null,
      'good',
    );
    return;
  }
  if (G.stage === 'gather') {
    if (host.some((a) => a.path.length || a.fight) && c.t - G.t < RULES.gather) return;
    const big = host[0];
    for (const a of host.slice(1))
      if (!a.fight) {
        for (const k in a.units) big.units[k] = (big.units[k] || 0) + a.units[k];
        c.armies.delete(a.id);
      }
    big.name = 'The army of the lords';
    G.men = [big.id];
    G.stage = 'march';
    G.plan = { stage: 'go', t: c.t };
    G.size = count(big.units);
    if (!big.fight) c.send(big, { do: 'siege', place: G.goal });
    return;
  }
  const a = host[0],
    q = c.places.get(G.goal);
  if (a.fight) return;
  const over = () => {
    c._home(a);
    G.stage = 'rest';
    G.men = [];
    G.next_t = c.t + 1200;
    const lost = count(a.units) < G.size * 0.5;
    if (lost || q.owner === 'you') {
      G.beaten++;
      c.tell(
        'league',
        lost ? 'Their army goes home, half of it missing.' : `Their army goes home with nothing. ${q.name} was too strong for them.`,
        a.p,
        'good',
      );
    }
  };
  if (a.order.do === 'home') return over();
  if (q.owner !== 'you') {
    if (c.t - G.t > 60) return over();
    return;
  }
  if (count(a.units) < G.size * 0.4) return over();
  if (Math.floor(c.t) % 4 === 0) siege_step(c, a, q, G.plan, a.owner, over);
}
function win(c, text) {
  c.over = 'won';
  c.last_war = 3;
  for (const l of c.lords.values())
    if (l.alive && !l.apart) {
      l.at_war = false;
      l.truce = c.t + 1e6;
      l.knelt = true;
    }
  for (const a of [...c.armies.values()]) if (a.owner !== 'you' && !a.fight && !c.lords.get(a.owner)?.apart) c._home(a);
  c.tell('won', text, seat(c).p, 'good');
}

import { happen_answer } from './goals.js';
import { seat, seat_id } from './seat.js';
import { KINGDOMS } from './power/kingdoms.js';
import { ROLES } from './units.js';
