// What a king wants, why, and what he does about it. Contract: docs/full/power.md 4.
//   GOALS[kind]                      { name, sign, base, nature(n), to: '' | 'king', factors, act }
//   score_goal(c, id, kind, to)      0..100 and more: how much he wants this now. Writes nothing, takes no chance
//   rate_goal(c, id, kind, to)       the same with { u, place, why:[{text,n}] }; the rows add up to u, the telling ones first
//   react(c, id)                     his answer to an army at his door, every eight seconds
//   signs_of(c, id)                  what anybody could see of it lately: [{t, text}], the newest last
// l.goal = { kind, to: king or 'you' or '', place, t, u, why, prog: last success, won, fail, step, sign: when the first sign was given }
// c.brain = { q: [{who, i, L: what is left to weigh, best, shock}], at, sec: the second he last looked round in, you: {t, gap}: the last blow on you and the rest after it, k: {id: {want, act, turn, guess, op, blow, asked, seen, no: {place: when it could not be done}}} }
// Orders to the planner (ops.js): op_go {by, kind, to: place, reason: {key, text} of the war} and op {by, id, what:'stop'}. It gives the signs of an army
// that gathers and the time you are owed, and calls war_start when they set out. The words before it, and who and when at all, are decided here.
// One step of the brain weighs at most SLICE goals, or lets one king act. All is counted, nothing is timed.
import { house, n_many } from '../leaf.js';
import { Defs } from '../defs.js';
import { power } from '../lords.js';
import { hard } from '../difficulty.js';
import { sees } from '../fog.js';
import { cost_of_age, AGE_CAP, AGE_LEN, AGE_PAR } from '../eras.js';
import { KEYS, KEY_GOODS } from '../goods_table.js';
import { price_key } from '../goods.js';
import { believed, intel_of, intel_set, strength_seen } from '../intel.js';
import { guard_of, road_before, odds_before } from './ops.js';
import { on_slot, on_event, power_event, pc } from '../slots.js';
import { KINGDOM_IDS, kingdom_of, say_line } from './kingdoms.js';
import { cap_of, hold_of, places_of, seat_of, strength } from './realms.js';
import { allies, deal_score, dep, faith_of, fear_of, has_claim, rel } from './relations.js';
import { project_pull } from '../projects.js';
import { race_hear } from './race.js';
import { opening_keeps } from '../opening_home.js';
import { quiet } from './turn.js';
import { great_step, great_of, great_hear } from './great.js';
import { at_war, causes, league_of, may_swallow, over_of, war_of, war_start } from './wars.js';

const DAY = Defs.CITY.day,
  SLICE = 12, // goals weighed in one step
  WANT = 240, // seconds between two thoughts
  ACT = 24, // and between two acts
  STAY = 720, // so long he keeps to a goal, if nothing happens to him
  LEAST = 25, // what is worth less is not worth getting up for
  KEEP = 1.3, // what he does already
  LONG = 6 * DAY, // without success he gives up
  HALF = 12 * DAY, // a memory fades by half
  MEM = 24,
  NEAR = 60, // tiles: an army at the door
  FAR = 330, // tiles of road; the roads of the big land are about twice the straight line
  LOOK = 210, // free land farther away is none of his business
  WARS = 3, // among kings at once, besides those of an oath
  QUIET = 2400, // kings among themselves keep still for so long
  ASLEEP = 5 * DAY, // a war without a blow for so long
  GROUPS = 4, // places that send men for one attack, as in ops.js
  clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const alive = (c, id) => id === 'you' || !!c.lords.get(id)?.alive;
const everyone = (c) => ['you', ...c.lords.keys()];
const met = (c, id) => id === 'you' || !!rel(c, 'you', id).met;
const Name = (c, id) => (id === 'you' ? 'You' : c.who(id));
const s_ = (id) => (id === 'you' ? '' : 's');
const is_seat = (c, pl) => !!pl.owner && seat_of(c, pl.owner) === pl;
const walled = (pl) => pl.kind === 'castle' || pl.kind === 'home' || pl.kind === 'capital';
const running = (c) => c.wars.filter((w) => !w.over);
const foes_of = (c, id) => everyone(c).filter((o) => o !== id && at_war(c, id, o));
const ops_of = (c, id) => [...(c.ops?.values?.() || [])].filter((o) => o.by === id && !o.result);
const mind = (c, id) => ((c.brain.k ||= {})[id] ||= { want: 0, act: 0, turn: -STAY, guess: {}, op: 0, blow: 0, asked: 0, seen: 0, no: {} });
// Rules of the level, docs/full/power.md 4.4
const fair = (c) => {
  const h = hard(c);
  return { wars: h.wars || [1, 2], first: h.first || [640, 1100, 4300], margin: h.margin ?? 1.25, guess: h.guess ?? 0.18 };
};

// ---------------------------------------------------------------- what he knows
// His estimate of the soldiers of another. Armies he does not see are not in it.
function known(c, id, to) {
  let n = strong(c, to);
  for (const a of c.armies.values()) if (a.owner === to && !sees(c, id, a.p)) n -= power(a.units);
  return Math.max(5, n * (1 + (c.brain.k?.[id]?.guess[to] || 0)));
}
const ratio = (c, id, to) => clamp(0.5 + Math.log2(Math.max(5, strong(c, id)) / known(c, id, to)) / 4);
// about what the planner will ask for, by what his scouts have told him
const need_for = (c, id, q) => once(`need ${id} ${q.id}`, () => need_now(c, id, q));
const need_now = (c, id, q) =>
  Math.max(walled(q) ? 30 : 4, strength_seen(c, id, q) * (walled(q) ? 1.1 : 1.35)) *
  fair(c).margin *
  (1 + ((q.owner && c.brain.k?.[id]?.guess[q.owner]) || 0));
// Robbers climb no walls: they burn the fields, empty what stands outside and go. They only need to be more than would come out against them (the same sum in ops.js).
const RAID = { more: 1.2, least: 8, most: 30 };
const raid_need = (c, id, q) => {
  const k = AGE_CAP(c.age_of(id)),
    n = power(believed(c, id, [q]).units) * RAID.more * (1 + ((q.owner && c.brain.k?.[id]?.guess[q.owner]) || 0));
  return n > RAID.most * k ? Infinity : Math.max(RAID.least * k, n);
};
// Too dear at a glance: its soldiers alone, without the walls and the armies beside it, already ask for more than he has. Only for those who drop the place then:
// it says yes only where need_for would say so too, and saves working out a town nobody can take.
const too_dear = (c, id, q, can) =>
  Math.max(walled(q) ? 30 : 4, 0.55 * power(q.garrison) * (walled(q) ? 1.1 : 1.35)) * // the lowest guess of somebody who has never looked (intel.js)
    fair(c).margin *
    (1 + ((q.owner && c.brain.k?.[id]?.guess[q.owner]) || 0)) >
  can;
// While goals are weighed nothing in the campaign changes: what the same king asks again in that step is remembered until its end.
let kept = null;
function once(key, fn) {
  if (!kept) return fn();
  let v = kept.get(key);
  if (v === undefined) kept.set(key, (v = fn()));
  return v;
}
const strong = (c, id) => once('all ' + id, () => strength(c, id));
// the strength he can send at once
const field = (c, id) => once('field ' + id, () => field_now(c, id));
function field_now(c, id) {
  const L = [];
  for (const q of places_of(c, id)) if (!q.siege && q.kind !== 'site') L.push(power(q.garrison) - guard_of(c, id, q));
  let n = 0;
  for (const x of L.sort((a, b) => b - a).slice(0, GROUPS)) if (x >= 4) n += x;
  return n;
}
const from_home = (c, id, q) => {
  const by = once('home ' + id, () => ({ from: places_of(c, id).filter((p) => p.kind !== 'site'), d: new Map() }));
  let d = by.d.get(q.id);
  if (d === undefined) {
    d = Infinity;
    for (const p of by.from) d = Math.min(d, c.land.road_len(p.id, q.id));
    by.d.set(q.id, d);
  }
  return d;
};
const failed_at = (c, l, q) => {
  if (c.t - (c.brain.k?.[l.id]?.no[q.id] ?? -LONG) < 2 * DAY) return true;
  const L = l.fails.filter((f) => f.to === q.id && c.t - f.t < HALF);
  return L.length > 1 || L.some((f) => c.t - f.t < 2 * DAY);
};
const good_there = (c, q) => (c.deposits || []).find((d) => d.place === q.id)?.key || (KEYS[q.good] ? q.good : '');
const lacks = (c, id) => {
  const age = c.age_of(id),
    have = c.lords.get(id).keys || {};
  return new Set(Object.keys(KEYS).filter((g) => KEYS[g].age <= age && !(have[g] >= 10)));
};
// So many kings as the level allows are at war with you by their own choice
function crowded(c) {
  const chosen = running(c).filter(
    (w) =>
      !['oath', 'fear', 'crisis', 'free'].includes(w.why.key) &&
      w.a.some((o) => o !== 'you') &&
      w.b.includes('you') &&
      c.t - Math.max(w.t, w.last) < ASLEEP, // behind a war in which nobody fights you are not safe from the others
  );
  return chosen.length >= fair(c).wars[c.age_of('you') < 3 ? 0 : 1];
}
// May he strike you there already? The first weeks are yours, and not all come at once.
function may_strike(c, id, kind, q) {
  const F = fair(c),
    first = kind === 'raid' ? (walled(q) ? 2 * F.first[1] : F.first[0]) : F.first[walled(q) ? 2 : 1];
  if (!met(c, id) || c.t < first || c.t < (c.play?.safe || 0)) return false;
  if (at_war(c, id, 'you')) return true;
  return !crowded(c);
}
// Nobody is too far away for you to hear of him: a long road, or the sea, costs him time and pleasure, but does not forbid it.
const nearness = (d, to) => Math.max(clamp(1.4 - d / FAR), to === 'you' ? 0.15 : 0);
// The place of another that is worth most to him for what it costs, or null
function target(c, id, to, kind) {
  const l = c.lords.get(id),
    can = field(c, id),
    want = kind === 'raid' ? null : lacks(c, id),
    all = places_of(c, to),
    real = all.filter((q) => q.kind !== 'site').length,
    busy = new Set(ops_of(c, id).map((o) => o.to)),
    // where their great project rises, and who holds a place has the great work that stands there
    pull = project_pull(c, to),
    prize = (q) =>
      (pull && c.projects[to].spots?.some((x) => x.place === q.id) ? 4 * pull : 0) + (c.wonders?.some((W) => W.place === q.id && W.done) ? 2 : 0);
  let best = null,
    top = 0;
  // a crown is not wiped out in passing: around the last places every farmer fights, four of them in the first two ages, later one (guns care little for farmers).
  // The very last only when his time has come, and one crown in the length of an age
  const core = c.age_of(id) < 3 ? 4 : 1,
    spared = to !== 'you' && real <= core && !(may_swallow(c, id, to) && c.t - (c.brain.fell ?? -AGE_LEN) >= AGE_LEN);
  for (const q of all) {
    if (spared && q.kind !== 'site' && kind !== 'raid') continue;
    if (q.siege && q.siege.by !== id) continue;
    if (busy.has(q.id) || failed_at(c, l, q)) continue;
    if (kind === 'raid' && walled(q) && (to !== 'you' || !is_seat(c, q))) continue;
    if (is_seat(c, q) && real > 3) continue;
    if (to === 'you' && !may_strike(c, id, kind, q)) continue;
    const d = from_home(c, id, q),
      near = nearness(d, to);
    if (!near) continue;
    if (kind !== 'raid' && too_dear(c, id, q, can)) continue;
    const need = kind === 'raid' ? raid_need(c, id, q) : need_for(c, id, q);
    if (need > can) continue;
    const worth =
        (walled(q) ? 3 : q.kind === 'village' ? 1.6 : 0.7) +
        (q.folk_of === id ? 2 : 0) +
        (want?.has(good_there(c, q)) ? 3 : 0) +
        prize(q) +
        (kind === 'raid' ? (q.people || 0) / 60 : 0),
      v = (worth * near) / (1 + need / can);
    if (v > top) {
      top = v;
      best = q;
    }
  }
  return best && { q: best, near: nearness(from_home(c, id, best), to) };
}
// Free places he can take
function unclaimed(c, id) {
  const can = field(c, id),
    l = c.lords.get(id),
    home = seat_of(c, 'you')?.p,
    L = [];
  for (const q of c._list()) {
    if (q.owner || q.siege || (home && c.t < QUIET && dist(q.p, home) < 70) || opening_keeps(c, q.id)) continue; // the ground before your door is yours at first
    const d = from_home(c, id, q);
    if (d < LOOK && !failed_at(c, l, q) && !too_dear(c, id, q, can) && need_for(c, id, q) < can)
      L.push({ q, v: ((walled(q) ? 3 : q.kind === 'village' ? 2 : 1) + (q.folk_of === id ? 1 : 0)) * (1.4 - d / FAR) });
  }
  return L.sort((a, b) => b.v - a.v || (a.q.id < b.q.id ? -1 : 1));
}
const bad_rows = (r) => Object.keys(r.rows).filter((k) => k !== 'favour' && r.rows[k].n < 0);
const worst = (c, id, to) => bad_rows(rel(c, id, to)).reduce((w, k) => (rel(c, id, to).rows[k].n < (w?.n ?? 0) ? rel(c, id, to).rows[k] : w), null);
// what he remembers of somebody, on top of what he feels
function memory(c, l, to, place, kind) {
  let n = 0;
  for (const m of l.mem) {
    if (m.who !== to) continue;
    const old = 0.5 ** ((c.t - m.t) / HALF);
    if (m.key === 'burnt' && (kind === 'avenge' || kind === 'conquer')) n += 0.1 * old;
    if (m.key === 'helped' && AGAINST.has(kind)) n -= 0.15 * old;
    if (m.key === 'helped' && kind === 'friend') n += 0.15 * old;
    if (m.key === 'beat' && m.place === place && AGAINST.has(kind)) n -= 0.2 * old;
  }
  return clamp(n, -0.6, 0.6);
}
const AGAINST = new Set(['conquer', 'raid', 'avenge', 'league', 'squeeze', 'betray', 'free']);
const BLOWS = new Set(['conquer', 'raid', 'avenge', 'league', 'betray', 'free']);
const truce = (c, a, b) => rel(c, a, b).truce > c.t;
const sworn = (c, a, b) => allies(c, a).includes(b);
// Three wars among kings at once are enough for one world. Yours are counted apart (may_strike): their wars do not keep you safe.
const stage = (c, to) => {
  if (to === 'you') return 1;
  const n = running(c).filter((w) => w.why.key !== 'oath' && !w.a.includes('you') && !w.b.includes('you')).length;
  return n >= WARS ? 0 : n > 1 ? 0.5 : 1;
};
// Who holds more than he can look after wants no more of it, whoever it belongs to. Your land is another matter: it is always worth a try.
const room_for = (c, id, to = '') => (to === 'you' ? 1 : clamp(1.5 - places_of(c, id).length / hold_of(c, id)));
const others = (c, id, to) => clamp(1 - 0.4 * foes_of(c, id).filter((o) => o !== to).length);
// how far he is behind the first in learning, in ages
const learned = (c, id) => {
  const T = id === 'you' ? c.you?.tech : c.lords.get(id)?.tech;
  return (T?.age || 1) + (id === 'you' ? 0 : Math.min(1, T?.part || 0));
};
const behind = (c, id) =>
  Math.max(
    0,
    ...everyone(c)
      .filter((o) => alive(c, o))
      .map((o) => learned(c, o) - learned(c, id)),
  );
const threat_of = (c, id) => {
  let n = 0,
    who = '';
  for (const o of everyone(c)) {
    if (o === id || !alive(c, o) || !(at_war(c, id, o) || (rel(c, id, o).feel < -40 && !truce(c, id, o)))) continue;
    let d = Infinity;
    const seat = seat_of(c, o);
    if (seat) d = from_home(c, id, seat);
    const x = known(c, id, o) * clamp(1.5 - d / FAR) * (at_war(c, id, o) ? 1 : 0.45);
    if (x > n) {
      n = x;
      who = o;
    }
  }
  return { n, who };
};

// ---------------------------------------------------------------- the goals
// factors(c, id, to) -> null when it cannot be, else { k: [[why, 0..1, 1 = a reason that only lets him], ...], place }. The reason is what he would say, about a rival or about you.
const share_of = (c, id) => (id === 'you' ? c.share : c.lords.get(id)?.share) || 0;
const far_ahead = (c) => everyone(c).find((id) => alive(c, id) && share_of(c, id) > 0.4) || '';
function blow(c, id, to, kind) {
  if (over_of(c, id) || over_of(c, to) === id || truce(c, id, to) || sworn(c, id, to)) return null;
  const war = at_war(c, id, to);
  if (!war && to !== 'you' && c.t < QUIET) return null;
  const t = target(c, id, to, kind);
  if (!t) return null;
  // Late in the world, when one holds two fifths of it: whoever fights another weakens himself for that one, and against him it is enough to be stronger at one gate
  const top = c.age_of(id) > 2 ? far_ahead(c) : '',
    r = ratio(c, id, to);
  return {
    t,
    war,
    r: to === top || house.hate(c, to) ? Math.max(r, 0.5) : r, // nor does anybody wait until he is the stronger one against who used the great bomb
    room: (war ? 1 : stage(c, to)) * (top && top !== to && top !== id && !sworn(c, id, top) ? 0.2 : 1),
  };
}
export const GOALS = {
  spread: {
    name: 'Take free land',
    sign: 'sends men to look over the free villages',
    base: 0.6,
    to: '',
    nature: (n) => 0.6 + 0.8 * n.greed,
    factors(c, id) {
      const L = unclaimed(c, id);
      if (!L.length || foes_of(c, id).length > 1) return null;
      return {
        place: L[0].q.id,
        k: [
          ['Free land lies near', clamp(L.length / 3)],
          ['Can still look after more land', room_for(c, id), 1],
          ['Has soldiers to spare', clamp((strength(c, id) / Math.max(1, cap_of(c, id)) - 0.4) / 0.4)],
        ],
      };
    },
    act: (c, l, g) => {
      const q = unclaimed(c, l.id)[0]?.q;
      if (!q) return done(c, l, 'no free land is left within reach');
      go(c, l, g, 'take', q);
    },
  },
  conquer: {
    name: 'Take land from another',
    sign: 'calls the soldiers together',
    base: 0.7,
    to: 'king',
    nature: (n) => 0.4 + 0.6 * n.courage + 0.3 * n.greed,
    factors(c, id, to) {
      const b = blow(c, id, to, 'conquer');
      if (!b || b.r < 0.5) return null;
      const good = good_there(c, b.t.q),
        lack = good && lacks(c, id).has(good),
        land = clamp(places_of(c, to).filter((q) => q.kind !== 'site').length / 6);
      return {
        place: b.t.q.id,
        k: [
          [`${b.t.q.name} lies near`, b.t.near],
          [`Stronger than ${to === 'you' ? 'you' : c.who(to)}`, b.r + 0.2],
          [lack ? `Needs ${KEYS[good].name.toLowerCase()}` : 'Wants more land', 0.25 + (lack ? 0.4 : 0) + 0.3 * land + (is_seat(c, b.t.q) ? 0.3 : 0)],
          ['No other war to fight', others(c, id, to), 1],
          ['Can still look after more land', room_for(c, id, to), 1],
          [`${Name(c, to)} ${to === 'you' ? 'are' : 'is'} busy elsewhere`, foes_of(c, to).some((o) => o !== id) ? 1 : 0.7],
          ['Does not like you', clamp(0.75 - rel(c, id, to).feel / 120, 0.15)],
          ['The world is quiet enough', b.room, 1],
        ],
      };
    },
    act: strike_out,
  },
  raid: {
    name: 'Rob the villages',
    sign: 'gathers riders with empty sacks',
    base: 0.45,
    to: 'king',
    nature: (n) => 0.3 + 0.9 * n.greed,
    factors(c, id, to) {
      const b = blow(c, id, to, 'raid');
      if (!b) return null;
      const q = b.t.q,
        gold = to === 'you' ? seat_of(c, 'you')?.store.gold || 0 : c.lords.get(to).gold,
        rich = clamp(gold / (250 * cost_of_age(c.age_of(to))) + (project_pull(c, to) ? 0.3 : 0), 0.2);
      return {
        place: q.id,
        k: [
          [`${q.name} lies near`, b.t.near],
          [project_pull(c, to) ? 'A great work stands open there' : 'There is gold to take', rich],
          ['Few guards there', clamp(field(c, id) / (4 * Math.max(4, raid_need(c, id, q))), 0.1)],
          ['Does not like you', clamp(0.7 - rel(c, id, to).feel / 100, 0.1)],
          ['The world is quiet enough', b.room, 1],
        ],
      };
    },
    act: strike_out,
  },
  hold: {
    name: 'Keep what is there',
    sign: 'puts more guards on the walls',
    base: 0.9,
    to: '',
    nature: (n) => 1.1 - 0.3 * n.courage,
    factors(c, id) {
      const T = threat_of(c, id),
        seat = seat_of(c, id);
      if (!T.who) return null;
      return {
        about: T.who,
        k: [[`Afraid of ${T.who === 'you' ? 'you' : c.who(T.who)}`, clamp(seat?.siege ? 1 : (0.55 * T.n) / Math.max(5, strength(c, id)))]],
      };
    },
    act(c, l, g) {
      const id = l.id,
        T = threat_of(c, id);
      if (!T.who) return done(c, l, 'the danger is over');
      const q = places_of(c, id).find((p) => p.siege) || null;
      if (q && !ops_of(c, id).some((o) => o.kind === 'relief')) go(c, l, g, 'relief', q);
      // the enemy of his enemy
      const friend = everyone(c)
        .filter(
          (o) =>
            o !== id && o !== T.who && alive(c, o) && (o !== 'you' || met(c, id)) && !at_war(c, id, o) && !sworn(c, id, o) && !sworn(c, o, T.who),
        )
        .sort((a, b) => rel(c, id, b).feel - rel(c, b, T.who).feel - (rel(c, id, a).feel - rel(c, a, T.who).feel) || (a < b ? -1 : 1))[0];
      if (!at_war(c, id, T.who) && !truce(c, id, T.who) && talk(c, l, T.who, { kind: 'truce' })) return;
      if (friend) talk(c, l, friend, { kind: 'defend' });
    },
  },
  race: {
    name: 'Reach the next age',
    sign: 'pays scholars better than soldiers',
    base: 0.55,
    to: '',
    nature: (n) => 0.4 + n.curious,
    factors(c, id) {
      if (c.age_of(id) >= 7) return null;
      const b = behind(c, id);
      return {
        k: [
          [b > 0.05 ? 'Others know more' : 'Wants to stay ahead', clamp(0.5 + b)],
          ['Peace at home', foes_of(c, id).length ? 0.5 : 1, 1],
        ],
      };
    },
    act: buy_goods,
  },
  avenge: {
    name: 'Pay back an old wrong',
    sign: 'speaks of old debts at the table',
    base: 0.65,
    to: 'king',
    nature: (n) => 0.3 + n.pride,
    factors(c, id, to) {
      const w = worst(c, id, to);
      if (!w || w.n > -12) return null;
      const b = blow(c, id, to, 'avenge');
      if (!b || b.r < 0.4) return null;
      return {
        place: b.t.q.id,
        k: [
          [w.text, clamp(-w.n / 60)],
          ['Strong enough', b.r + 0.25],
          ['Can still look after more land', room_for(c, id, to), 1],
          [`${b.t.q.name} lies near`, b.t.near],
          ['The world is quiet enough', b.room, 1],
        ],
      };
    },
    act: strike_out,
  },
  friend: {
    name: 'Make a friend',
    sign: 'sends riders with gifts',
    base: 0.5,
    to: 'king',
    nature: (n) => 0.3 + 0.5 * n.trust,
    factors(c, id, to) {
      if (at_war(c, id, to) || (to === 'you' && !met(c, id)) || !next_pact(c, id, to)) return null;
      const r = rel(c, id, to);
      if (r.feel < -10) return null;
      const foe = everyone(c).find((o) => o !== id && o !== to && alive(c, o) && rel(c, id, o).feel < -25 && rel(c, to, o).feel < -25),
        fear = Math.max(0, ...everyone(c).map((o) => (o === id || o === to || !alive(c, o) ? 0 : fear_of(c, id, o)))),
        weak = strength(c, id) < 0.35 * mean(c) ? 1.4 : 1;
      return {
        about: foe,
        k: [
          [foe ? `You both have trouble with ${foe === 'you' ? 'you' : c.who(foe)}` : 'Good neighbors are worth something', foe ? 1 : 0.45],
          [fear > 20 ? 'Afraid to stand alone' : 'Nobody likes to stand alone', clamp((0.4 + fear / 80) * weak)],
          ['Likes you', clamp(0.55 + r.feel / 80)],
        ],
      };
    },
    act(c, l, g) {
      const kind = next_pact(c, l.id, g.to);
      if (!kind) return done(c, l, 'they are friends now');
      if (talk(c, l, g.to, { kind })) return void (g.prog = c.t);
      // gold opens doors
      const gold = Math.ceil(12 * cost_of_age(c.age_of(g.to)));
      if (l.gold > gold * 4 && rel(c, g.to, l.id).feel < 30 && c.t - (g.gift || -LONG) > 2 * DAY) {
        g.gift = c.t;
        c.do({ do: 'deal', by: l.id, to: g.to, kind: 'gift', give: { gold } });
      }
    },
  },
  league: {
    name: 'Stop the strongest together',
    sign: 'writes to all the others',
    base: 0.8,
    to: 'king',
    nature: (n) => 0.7 + 0.3 * n.cunning,
    factors(c, id, to) {
      if (over_of(c, id) || over_of(c, to) === id || sworn(c, id, to) || (to === 'you' && !met(c, id))) return null;
      const s = to === 'you' ? c.share : c.lords.get(to).share,
        fear = fear_of(c, id, to),
        L = league_of(c);
      if (s <= 0.22 || (L && L.against !== to)) return null;
      if (!L && c.league && c.t - c.league.ended < 6 * DAY) return null; // the last one is hardly over: nobody swears again so soon
      return {
        k: [
          [`${Name(c, to)} hold${s_(to)} too much of the land`, clamp((s - 0.22) * 4 + 0.15)],
          [`Afraid of ${to === 'you' ? 'you' : c.who(to)}`, clamp(fear / 60)],
        ],
      };
    },
    act(c, l, g) {
      const L = league_of(c);
      if (L?.against === g.to && at_war(c, l.id, g.to)) return strike_out(c, l, g);
      const next = [...c.lords.keys()]
        .filter((o) => o !== l.id && o !== g.to && alive(c, o) && !over_of(c, o) && !L?.members.includes(o) && !at_war(c, l.id, o))
        .sort((a, b) => fear_of(c, b, g.to) - fear_of(c, a, g.to) || (a < b ? -1 : 1))[0];
      if (next) talk(c, l, next, { kind: 'league', x: g.to });
    },
  },
  squeeze: {
    name: 'Starve them of goods',
    sign: 'counts every cart at the border',
    base: 0.45,
    to: 'king',
    nature: (n) => 0.3 + 0.7 * n.cunning,
    factors(c, id, to) {
      if (at_war(c, id, to) || rel(c, id, to).feel > 10 || (to === 'you' && !met(c, id))) return null;
      let most = 0,
        what = '';
      for (const g in KEYS) {
        const d = dep(c, to, g, id);
        if (d > most) {
          most = d;
          what = g;
        }
      }
      if (most < 0.2) return null;
      return {
        k: [
          [`${Name(c, to)} need${s_(to)} their ${KEYS[what].name.toLowerCase()}`, most],
          ['Not strong enough for a war', clamp(1.3 - ratio(c, id, to))],
        ],
      };
    },
    act(c, l, g) {
      g.step ||= 0;
      if (g.step === 0) {
        g.step = 1;
        g.wait = c.t + DAY;
        return void c.do({ do: 'deal', by: l.id, to: g.to, kind: 'toll', x: 25 });
      }
      if (g.step === 1 && c.t > g.wait) {
        g.step = 2;
        g.wait = c.t + 4 * DAY;
        return void c.do({ do: 'deal', by: l.id, to: g.to, kind: 'shut' });
      }
      if (g.step === 2 && c.t > g.wait) {
        done(c, l, 'the merchants complained');
      }
    },
  },
  betray: {
    name: 'Turn on a friend',
    sign: 'laughs a little too loud at your jokes',
    base: 0.55,
    to: 'king',
    nature: (n) => (1 - n.trust) * (0.4 + 0.8 * n.cunning) * 2,
    factors(c, id, to) {
      if (at_war(c, id, to) || over_of(c, id) || !(sworn(c, id, to) || truce(c, id, to)) || c.t < QUIET) return null;
      const t = target(c, id, to, 'conquer');
      if (!t) return null;
      let home = 0;
      for (const q of places_of(c, to)) home += power(q.garrison);
      const open = clamp((known(c, id, to) - home) / known(c, id, to) + (foes_of(c, to).length ? 0.5 : 0) + 0.15);
      return {
        place: t.q.id,
        k: [
          [`${to === 'you' ? 'Your soldiers are' : `The soldiers of ${c.who(to)} are`} far from home`, open],
          [`${t.q.name} is worth more than a promise`, clamp(0.4 + 0.3 * ratio(c, id, to) + (walled(t.q) ? 0.3 : 0))],
          ['Has little reputation to lose', clamp(1.15 - faith_of(c, id) / 100)],
          ['The world is quiet enough', stage(c, to), 1],
        ],
      };
    },
    act(c, l, g) {
      if (at_war(c, l.id, g.to)) return strike_out(c, l, g);
      if (!g.step) {
        // the sign that can be seen: warm words, and his men stay away
        g.step = 1;
        g.sign = now_for(c, g.to);
        note(c, l, g.to, `The men of ${l.name} no longer train beside ${g.to === 'you' ? 'yours' : `those of ${c.who(g.to)}`}.`, 1);
        return;
      }
      if (now_for(c, g.to) - g.sign < 60) return;
      strike_out(c, l, g);
    },
  },
  free: {
    name: "Be nobody's servant",
    sign: 'pays late, and does not say sorry',
    base: 0.75,
    to: 'king',
    nature: (n) => n.pride + 0.2,
    factors(c, id, to) {
      if (over_of(c, id) !== to) return null;
      const r = ratio(c, id, to),
        weak = r > 0.43,
        siege = !!seat_of(c, to)?.siege,
        feel = rel(c, id, to).feel;
      if (!weak && !siege && feel >= -40) return null;
      return {
        k: [
          [
            siege ? `The capital of ${to === 'you' ? 'their lord' : c.who(to)} is under siege` : weak ? 'The lord has grown weak' : 'Hates to kneel',
            siege ? 1 : weak ? clamp(r + 0.35) : clamp(-feel / 70),
          ],
        ],
      };
    },
    act(c, l, g) {
      if (!at_war(c, l.id, g.to)) {
        if (!g.sign) {
          g.sign = now_for(c, g.to);
          note(c, l, g.to, `${l.name} has sent no gold this week.`, 1);
        }
        if (now_for(c, g.to) - g.sign < 120) return;
        war_start(c, l.id, g.to, { key: 'free' });
      }
      strike_out(c, l, g);
    },
  },
  ship: {
    name: 'Leave for the stars first',
    sign: 'has fenced off a whole valley',
    base: 0.95,
    to: '',
    nature: (n) => 0.5 + 0.5 * n.curious,
    factors: (c, id) =>
      c.age_of(id) < 7 || c.lords.get(id).tech.part < 0.7 || c.t < AGE_PAR(8) ? null : { k: [['The great ship can be built', 1]] },
    act: buy_goods,
  },
};
const mean = (c) => {
  let n = 0,
    k = 0;
  for (const o of everyone(c))
    if (alive(c, o)) {
      n += strong(c, o);
      k++;
    }
  return n / k;
};
const LADDER = ['trade', 'truce', 'defend', 'ally', 'marriage'];
const next_pact = (c, a, b) => {
  const { truce, pact, wed } = rel(c, a, b),
    has = {
      truce: truce > c.t || pact.defend > c.t,
      defend: pact.defend > c.t || pact.ally > c.t,
      marriage: wed || b === 'you', // your children marry when you say so (heirs.js)
    };
  return LADDER.find((k) => !(has[k] ?? pact[k] > c.t)) || '';
};

// What calls the neighbours to you, on top of the rest. Both are said among his reasons.
//   full stores behind few soldiers: up to 25 points, nothing for who is as strong as the others
//   a long quiet: nobody knows any more how good your soldiers are. From 1,800 s after the last blow, a point each minute and a half on normal, up to 30
function calls(c) {
  const poor = clamp(1.1 - strength(c, 'you') / (0.8 * mean(c))),
    rich = clamp((seat_of(c, 'you')?.store.gold || 0) / (250 * cost_of_age(c.age_of('you')))),
    quiet = c.t - (c.brain.you?.t ?? 0) - 1800;
  return [
    { text: 'You have few soldiers and a full storehouse', n: 25 * poor * (0.4 + 0.6 * rich) },
    { text: 'Nobody has tested your soldiers for a long time', n: clamp((quiet / 90) * (hard(c).itch ?? 1), 0, 30) },
  ].filter((r) => r.n > 0);
}

// While a crisis weakens you, kings without a part in it want your land more (power.md 10.4). A king who suffers it with you is hit as well.
const HIT = 1.3;
const hit = (c, id, to) => {
  const K = c.crisis;
  return !!K && K.stage === 'on' && !K.x.realms?.includes(id) && (to === 'you' || (K.x.realms || []).includes(to));
};

// U = 100 · base · G · nature · (1 + memory) · (what he does already: 1.3) + itch. G: the root of the product, so many reasons do not press a goal down
export function rate_goal(c, id, kind, to = '') {
  const G = GOALS[kind],
    l = c.lords.get(id),
    none = { u: 0, place: '', why: [] };
  if (!G || !l?.alive || (G.to && (!to || to === id || !alive(c, to)))) return none;
  const f = G.factors(c, id, to);
  if (!f || f.k.some((x) => !(x[1] > 0))) return none;
  let p = 1,
    all = 0;
  for (const x of f.k) {
    x[1] = clamp(x[1]);
    p *= x[1];
    all += x[1];
  }
  let u = 100 * G.base * p ** (1 / f.k.length) * G.nature(kingdom_of(c, id).n) * (1 + memory(c, l, to, f.place, kind));
  if (l.goal?.kind === kind && l.goal.to === to) u *= KEEP;
  if (kind === 'conquer' && hit(c, id, to)) {
    u *= HIT;
    f.k.push([`${Name(c, to)} ${to === 'you' ? 'have' : 'has'} enough trouble`, 1]);
    all += 1;
  }
  if (to === 'you' && AGAINST.has(kind)) u += l.itch || 0;
  const more = to === 'you' && ['raid', 'conquer', 'avenge'].includes(kind) ? calls(c) : [],
    told = u;
  for (const r of more) u += r.n;
  // the third of a row: it only lets him, and is said last
  f.k.sort((a, b) => (a[2] || 0) - (b[2] || 0) || b[1] - a[1]);
  const why = f.k.map(([text, k]) => ({
    text: to === 'you' || !G.to ? text : text.replace(/^(Does not like|Likes) you$/, `$1 ${c.who(to)}`),
    n: (told * k) / all,
  }));
  if (more.length) (why.push(...more), why.sort((a, b) => b.n - a.n));
  return { u, place: f.place || '', why };
}
export const score_goal = (c, id, kind, to = '') => rate_goal(c, id, kind, to).u;

// ---------------------------------------------------------------- thinking, a slice a step
const KINDS = Object.keys(GOALS);
function to_weigh(c, id) {
  const L = [];
  for (const kind of KINDS)
    if (!GOALS[kind].to) L.push([kind, '']);
    else for (const o of everyone(c)) if (o !== id && alive(c, o)) L.push([kind, o]);
  return L;
}
function think(c, id, shock = '') {
  const q = c.brain.q.find((j) => j.who === id);
  if (q) return void (q.shock ||= shock);
  const j = { who: id, i: 0, L: null, best: null, shock };
  shock ? c.brain.q.unshift(j) : c.brain.q.push(j);
}
function slice(c) {
  const Q = c.brain.q,
    j = Q[0],
    l = c.lords.get(j.who),
    m = mind(c, j.who);
  if (!l?.alive) return void Q.shift();
  if (!j.L) {
    j.L = to_weigh(c, j.who);
    // he is wrong by a little, and for this whole thought in the same way
    const g = fair(c).guess;
    for (const o of everyone(c)) if (o !== j.who) m.guess[o] = c.range(-g, g);
  }
  kept = new Map();
  try {
    for (let n = 0, blows = 0; n < SLICE && j.i < j.L.length; n++, j.i++) {
      const [kind, to] = j.L[j.i];
      if (BLOWS.has(kind) && ++blows > 4) break; // these look at every place of the other king: four fifths of the work
      c._scored = (c._scored || 0) + 1; // counted for the test, never saved
      if ((GOALS[kind].to && !alive(c, to)) || (m.off?.t > c.t && m.off.kind === kind && m.off.to === to)) continue;
      const r = rate_goal(c, j.who, kind, to);
      if (r.u > (j.best?.u || 0)) j.best = { kind, to, ...r };
      if (l.goal?.kind === kind && l.goal.to === to) j.now = r;
    }
  } finally {
    kept = null;
  }
  if (j.i < j.L.length) return;
  Q.shift();
  m.want = c.t;
  choose(c, l, m, j);
}
const WORD = 700; // seconds he stands by his words
const called = (c, g) => g.to === 'you' && g.sign && BLOWS.has(g.kind) && c.t - g.t < WORD;
function choose(c, l, m, j) {
  const g = l.goal,
    b = j.best && j.best.u >= LEAST ? j.best : null;
  if (g) {
    const same = b && b.kind === g.kind && b.to === g.to;
    // who has threatened you before all the world does not think better of it at the first doubt: only trouble of his own calls him home
    if (!same && called(c, g) && !['siege', 'lost', 'war', 'peace'].includes(j.shock)) return;
    if (same || (b && j.now?.u && !j.shock && c.t - m.turn < STAY)) {
      if (j.now?.u) Object.assign(g, { u: j.now.u, why: j.now.why.slice(0, 3), place: j.now.place });
      return;
    }
    if (!b) return j.now?.u ? undefined : done(c, l, 'there is nothing to win there now');
  }
  if (b) set_goal(c, l, b);
}
function set_goal(c, l, b) {
  const m = mind(c, l.id);
  if (l.goal) unsqueeze(c, l);
  m.op = 0; // what an old attack ends with says nothing about the new aim
  l.goal = { kind: b.kind, to: b.to, place: b.place, t: c.t, u: b.u, why: b.why.slice(0, 3), prog: c.t, won: 0, fail: 0, step: 0, sign: 0 };
  m.turn = c.t;
  m.act = Math.max(c.t + 4, m.act);
  if (b.kind !== 'betray') note(c, l, b.to, `${l.name} ${GOALS[b.kind].sign}.`, 0);
}
// A squeeze that ends in any way opens the roads again
function unsqueeze(c, l) {
  const g = l.goal;
  if (g?.kind !== 'squeeze' || !g.step) return;
  c.do({ do: 'deal', by: l.id, to: g.to, kind: 'open' });
  c.do({ do: 'deal', by: l.id, to: g.to, kind: 'toll', x: 0 });
}
// He stops, and says why.
function done(c, l, why) {
  const g = l.goal;
  if (!g) return;
  unsqueeze(c, l);
  l.goal = null;
  const m = mind(c, l.id);
  m.op = 0;
  m.turn = -STAY;
  m.off = { kind: g.kind, to: g.to, t: c.t + 2 * STAY }; // not the same again at once
  for (const o of ops_of(c, l.id)) if (BLOWS.has(g.kind) && c.places.get(o.to)?.owner === g.to) c.do({ do: 'op', by: l.id, id: o.id, what: 'stop' });
  if (BLOWS.has(g.kind) && met(c, l.id) && met(c, g.to) && (g.won || g.fail || g.sign))
    c.tell('lords', `${l.name} turns home: ${why}.`, seat_of(c, l.id)?.p || null, '', 1);
  if (BLOWS.has(g.kind) && at_war(c, l.id, g.to)) talk(c, l, g.to, { kind: 'peace' });
}
// Something anybody could have seen. About you it is a line, about others only a page in the book.
function note(c, l, to, text, w) {
  const S = (l.signs ||= []);
  S.push({ t: c.t, text });
  if (S.length > 4) S.shift();
  if (met(c, l.id) && (!to || met(c, to)))
    c.tell('lords', text, seat_of(c, l.id)?.p || null, to === 'you' && w ? 'warn' : '', to === 'you' ? Math.max(1, w) : 0);
}
export const signs_of = (c, id) => c.lords.get(id)?.signs || [];

// ---------------------------------------------------------------- doing
// Signs before a blow on you go by your clock, so they are as long at every speed.
// Too far for his scouts: merchants go everywhere. They cost gold, tell only about how many, and people remember who asked.
function ask_around(c, l, m, q) {
  const gold = Math.ceil(10 * cost_of_age(c.age_of(l.id)));
  if (l.gold < gold) return void (m.no[q.id] = c.t);
  l.gold -= gold;
  intel_set(c, l.id, q.id, 1);
  if (q.owner === 'you') note(c, l, 'you', `A merchant from ${l.name} asks in ${q.name} how many soldiers sleep there.`, 1);
}
const now_for = (c, to) => (to === 'you' && c.play?.beat?.pc ? pc(c) : c.t);
let looked = 0; // how many turns in a row he has looked for roads instead of going, set by act()
function go(c, l, g, kind, q, reason) {
  const m = mind(c, l.id);
  // nobody marches to where nobody has looked. One scout at a time; he comes back to it when that one has told him
  if (intel_of(c, l.id, q).lvl < 1) {
    if (!c.scouts?.some((s) => s.of === l.id) && !c.do({ do: 'scout', by: l.id, target: q.id }).ok) ask_around(c, l, m, q);
    return false;
  }
  // the roads for his plan first, one in a second: all of them and the plan in one step took over 20 ms
  // Always three turns, also when all roads are known: what is known is not saved, and a loaded game must do the same
  if (looked < 4) {
    if (looked < 3) road_before(c, l.id, q.id);
    else m.odds = { to: q.id, kind, of: odds_before(c, l.id, q.id, kind) };
    m.again = looked + 1;
    m.act = c.t + 1;
    return false;
  }
  const O = m.odds,
    odds = O?.to === q.id && O.kind === kind ? O.of : null;
  delete m.odds;
  const cmd = { do: 'op_go', by: l.id, kind, to: q.id, mode: 'leave', start: 'now', ...(reason && { reason }) };
  let r = c.do({ ...cmd, ...(odds && { odds }) });
  if (!r.ok && kind !== 'raid' && q.owner === 'you') r = c.do({ ...cmd, kind: 'landing' }); // no road: then in ships, if he has them
  if (!r.ok) {
    m.no[q.id] = c.t;
    for (const k in m.no) if (c.t - m.no[k] > 2 * DAY) delete m.no[k];
    return false;
  }
  g.place = q.id;
  m.op = r.id || 0;
  if (q.owner === 'you') {
    m.blow = c.t;
    c.brain.you = { t: c.t, gap: Math.round(c.range(...BREATH)) };
  }
  return true;
}
// What became of the last order
function look_back(c, l, g, m) {
  if (!m.op) return true;
  const o = [...(c.ops?.values?.() || [])].find((x) => x.id === m.op);
  if (o && !o.result) return false;
  m.op = 0;
  if (!o || !g) return true;
  if (o.result.won) {
    g.won++;
    g.prog = c.t;
  } else {
    g.fail++;
    g.cause = o.result.cause || '';
  }
  return true;
}
const CAUSE = {
  few: 'too few came back',
  walls: 'the walls were too high',
  hungry: 'the soldiers were hungry',
  dark: 'the night was against them',
  hero_fell: 'the captain fell',
};
// After a blow on you nobody comes again for a while, each time another while: the neighbours wait to see how it went. Who you attacked yourself does not wait,
// and a league that has sworn waits only half as long; against who used the great bomb a quarter.
const BREATH = [1000, 1900];
function breath(c, id) {
  const B = c.brain.you;
  if (!B || war_of(c, id, 'you')?.a.includes('you')) return 0;
  return B.t + B.gap * (hard(c).rest ?? 1) * (house.hate(c, 'you') ? 0.25 : league_of(c)?.against === 'you' ? 0.5 : 1);
}
// Who has bought flour for the Winter Siege does not come before it with another army.
const gathers = (c, id) => c.crisis?.id === 'winter' && c.crisis.stage !== 'after' && !!c.crisis.x.realms?.includes(id);
// War and what comes before it
function strike_out(c, l, g) {
  const { id } = l,
    { to } = g,
    m = mind(c, id),
    kind = g.kind === 'raid' ? 'raid' : 'conquer';
  if (g.fail >= 2) return done(c, l, CAUSE[g.cause] || 'it cost too much');
  if (g.kind === 'conquer' && g.won >= 3) return done(c, l, 'they have what they came for');
  if (g.kind === 'raid' && g.won >= 2) return done(c, l, 'the sacks are full');
  if (truce(c, id, to) && g.kind !== 'betray') return done(c, l, 'a promise stands in the way');
  // a league counts all its swords; and for a raid nobody has to be the stronger one
  const L_ = house.hate(c, to) ? [...c.lords.keys()].filter((o) => o === id || at_war(c, o, to)) : g.kind === 'league' && league_of(c)?.against === to ? league_of(c).members : [id],
    all_ = L_.reduce((n, x) => n + (alive(c, x) ? strong(c, x) : 0), 0);
  if (g.kind !== 'raid' && !(c.age_of(id) > 2 && far_ahead(c) === to) && clamp(0.5 + Math.log2(Math.max(5, all_) / known(c, id, to)) / 4) < 0.3)
    return done(c, l, 'the other side has grown too strong');
  if (ops_of(c, id).length) return;
  const t = target(c, id, to, kind);
  if (!t) return at_war(c, id, to) || c.t - g.t < (to === 'you' ? WORD : DAY) ? undefined : done(c, l, 'no way in was found');
  if (to === 'you') {
    if (gathers(c, id) || great_of(c) === id) return; // the winter is his attack, or the great war
    if (quiet(c) || (m.blow && c.t - m.blow < 400) || c.t < breath(c, id)) return;
    // words first; the soldiers gather after them, and that can be seen too
    if (!g.sign) {
      g.sign = now_for(c, to);
      return note(c, l, to, `A rider brings words from ${l.name}: "${say_line(c, id, 'taunt')}"`, 1);
    }
  }
  const L = causes(c, id, to),
    key = { avenge: 'revenge', league: 'fear' }[g.kind],
    reason =
      g.kind === 'betray' ? { key: 'betray', text: g.why[0].text } : L.find((x) => x.key === key) || L[0] || { key: 'land', text: g.why[0].text };
  if (go(c, l, g, kind === 'raid' ? 'raid' : walled(t.q) ? 'siege' : 'take', t.q, reason)) g.sign = 0; // the next blow has its own signs
}
// A word with another king. True when he agreed. You get a letter, not more often than every ten minutes from one king.
function talk(c, l, to, cmd) {
  const m = mind(c, l.id);
  if (to === 'you') {
    if (!met(c, l.id) || c.t - m.asked < 600) return false;
    m.asked = c.t;
    c.do({ do: 'deal', by: l.id, to, give: {}, want: {}, ...cmd });
    return true; // the letter is on its way: no second word beside it, and no grudge yet
  }
  if (!deal_score(c, l.id, to, { give: {}, want: {}, ...cmd }).yes) return false;
  const r = c.do({ do: 'deal', by: l.id, to, give: {}, want: {}, ...cmd });
  return !!(r.ok && r.yes);
}
// Who wants to learn needs the key goods of his age: he opens trade with those who have them, and buys.
function buy_goods(c, l) {
  const { id } = l,
    age = c.age_of(id),
    miss = (KEY_GOODS[age] || []).filter((k) => KEYS[k] && !(l.keys?.[k] >= 30));
  for (const k of miss)
    for (const o of c.lords.keys()) {
      const s = c.lords.get(o);
      if (o === id || !s.alive || at_war(c, id, o) || !(s.keys?.[k] >= 30)) continue;
      if (!(rel(c, id, o).pact.trade > c.t)) {
        if (talk(c, l, o, { kind: 'trade' })) return;
        continue;
      }
      if (rel(c, o, id).flow.some((f) => f.until > c.t && f.goods[k])) continue;
      const gold = Math.ceil(5 * price_key(c, k, id) * 1.5);
      if (l.gold > gold * 2 && talk(c, l, o, { kind: 'goods', give: { gold }, want: { goods: { [k]: 5 } }, days: 6 })) return;
    }
}
// A house he married into has no heir: he asks for the crown, and takes it badly when he does not get it.
function claim(c, l) {
  const to = everyone(c).find(
    (o) => o !== l.id && alive(c, o) && !over_of(c, o) && !at_war(c, l.id, o) && !l.claimed?.includes(o) && has_claim(c, l.id, o),
  );
  if (!to) return false;
  (l.claimed ||= []).push(to);
  if (!talk(c, l, to, { kind: 'claim' }) && to !== 'you') remember(c, l.id, to, 'burnt');
  return true;
}
// Beside all that: now and then a word with whom he likes best, or who has the same enemy.
function court(c, l, m) {
  if (c.t - (m.court || 0) < 2 * DAY || over_of(c, l.id)) return;
  m.court = c.t;
  const foe = foes_of(c, l.id),
    like = (o) => rel(c, l.id, o).feel + (foe.some((f) => at_war(c, o, f)) ? 40 : 0),
    L = everyone(c).filter(
      (o) =>
        o !== l.id && alive(c, o) && (o !== 'you' || met(c, l.id)) && !foe.includes(o) && l.goal?.to !== o && like(o) >= 0 && next_pact(c, l.id, o),
    ),
    to = L.sort((a, b) => like(b) - like(a) || (a < b ? -1 : 1))[0],
    kind = to && next_pact(c, l.id, to);
  // one sworn friend is enough: an oath to everybody means every war is his
  const oath = !everyone(c).some((o) => o !== l.id && o !== to && sworn(c, l.id, o));
  if (kind && (oath || kind === 'trade' || kind === 'truce')) talk(c, l, to, { kind: kind === 'truce' && oath && like(to) >= 40 ? 'defend' : kind });
}
function act(c, id) {
  const l = c.lords.get(id),
    m = mind(c, id),
    g = l.goal;
  m.act = c.t + ACT;
  const free = look_back(c, l, g, m);
  looked = m.again || 0;
  delete m.again;
  if (!looked) court(c, l, m);
  if ((!looked && claim(c, l)) || !g) return;
  if (g.to && !alive(c, g.to)) return done(c, l, 'there is nobody left to fight');
  if (c.t - Math.max(g.prog, g.t) > LONG) return done(c, l, BLOWS.has(g.kind) ? 'the soldiers want to see their fields' : 'nothing came of it');
  if (free || g.kind === 'hold') GOALS[g.kind].act(c, l, g);
}

// ---------------------------------------------------------------- an army at the door
export function react(c, id) {
  const l = c.lords.get(id);
  if (!l?.alive) return;
  const m = mind(c, id);
  if (c.t - m.seen < 60) return;
  let foe = null,
    near = null,
    d = NEAR;
  for (const a of c.armies.values()) {
    if (a.owner === id || !a.owner || !c.hostile(a.owner, id) || !sees(c, id, a.p)) continue;
    for (const q of places_of(c, id)) {
      const x = dist(q.p, a.p);
      if (x < d && q.kind !== 'site') {
        d = x;
        foe = a;
        near = q;
      }
    }
  }
  if (!foe) return;
  m.seen = c.t;
  const seat = is_seat(c, near);
  // whoever is far away comes home when it is about the capital
  if (seat && power(near.garrison) < power(foe.units))
    for (const o of ops_of(c, id)) if (o.kind !== 'relief' && o.kind !== 'fort') c.do({ do: 'op', by: id, id: o.id, what: 'stop' });
  if (ops_of(c, id).some((o) => (o.kind === 'relief' || o.kind === 'fort') && o.to === near.id)) return;
  c.do({ do: 'op_go', by: id, kind: near.siege ? 'relief' : 'fort', to: near.id, mode: 'leave', start: 'now' });
}

// ---------------------------------------------------------------- what they hear
function remember(c, id, who, key, place = '') {
  const l = c.lords.get(id);
  if (!l || !who || who === id) return;
  l.mem.push({ t: c.t, who, key, place });
  if (l.mem.length > MEM) l.mem.shift();
}
const shock = (c, id, why) => {
  if (c.lords.get(id)?.alive && c.t - mind(c, id).want > 20) think(c, id, why);
};
const settled = (c, a, b) => {
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const l = c.lords.get(x);
    if (l?.goal?.to === y && AGAINST.has(l.goal.kind)) {
      unsqueeze(c, l);
      l.goal = null;
      Object.assign(mind(c, x), { turn: -STAY, op: 0 });
      shock(c, x, 'peace');
    }
  }
};
const HEAR = {
  war(c, e) {
    if (e.x?.key === 'betray' && e.by !== 'you' && met(c, e.by) && met(c, e.to))
      c.tell(
        'betray',
        `${c.who(e.by)} has turned on ${e.to === 'you' ? 'you' : c.who(e.to)}. "${say_line(c, e.by, 'betray')}"`,
        seat_of(c, e.by)?.p || null,
        e.to === 'you' ? 'bad' : '',
      );
    shock(c, e.to, 'war');
    if (c.lords.get(e.by)?.goal?.to !== e.to) shock(c, e.by, 'war'); // called by an oath or a league
    for (const o of allies(c, e.to)) if (o !== 'you') shock(c, o, 'friend');
    // who does not like you looks at your open back
    for (const x of [e.by, e.to])
      if (x === 'you') for (const o of c.lords.keys()) if (o !== e.by && o !== e.to && rel(c, o, 'you').feel < -10) shock(c, o, 'open');
  },
  siege_start(c, e) {
    if (c.places.get(e.place) && is_seat(c, c.places.get(e.place))) shock(c, e.to, 'siege');
  },
  taken(c, e) {
    if (e.x?.asked) return;
    remember(c, e.to, e.by, 'burnt', e.place);
    shock(c, e.to, 'lost');
    const g = c.lords.get(e.by)?.goal;
    if (g) g.prog = c.t;
    if (e.by === 'you' && e.n >= 12) for (const o of c.lords.keys()) if (o !== e.to && rel(c, o, 'you').met) shock(c, o, 'strong');
  },
  fight_end: (c, e) => remember(c, e.to, e.by, 'beat', e.place),
  raid: (c, e) => remember(c, e.to, e.by, 'burnt', e.place),
  burnt: (c, e) => remember(c, e.to, e.by, 'burnt', e.place),
  orbit: (c, e) => e.to && e.to !== e.by && remember(c, e.to, e.by, 'burnt', e.place),
  cart_robbed: (c, e) => remember(c, e.to, e.by, 'burnt'),
  gift(c, e) {
    if (!e.x?.place) remember(c, e.to, e.by, 'helped');
  },
  deal(c, e) {
    const k = e.x?.kind;
    if (k === 'join_war') remember(c, e.by, e.to, 'helped');
    if (['truce', 'defend', 'ally', 'tribute'].includes(k)) settled(c, e.by, e.to);
  },
  peace: (c, e) => settled(c, e.by, e.to),
  yielded(c, e) {
    if (e.x?.pick !== 'oath') c.brain.fell = c.t;
    settled(c, e.by, e.to);
  },
  fallen(c, e) {
    c.brain.fell = c.t;
    for (const l of c.lords.values())
      if (l.goal?.to === e.to) {
        l.goal = null;
        mind(c, l.id).op = 0;
      }
  },
  ruler_dead: (c, e) => shock(c, e.by, 'heir'),
  age(c, e) {
    shock(c, e.by, 'age');
    for (const o of c.lords.keys()) if (o !== e.by && learned(c, o) < e.n - 0.5) shock(c, o, 'behind');
  },
  nuke(c, e) {
    for (const o of c.lords.keys()) if (o !== e.by) remember(c, o, e.by, 'burnt');
  },
};
on_event('brain', (c, e) => {
  if (!c.brain) return;
  HEAR[e.kind]?.(c, e);
  race_hear(c, e);
  great_hear(c, e);
});

// Who hides is found: after a while the nearest king who does not know you yet sends a rider.
// No world stays quiet. When nobody has come for a while, the king who likes you least of those who can reach you tries you with a small raid: a word first, men
// who gather, then the raid. It is smaller than what you have at home. Real wars and raids push it back; it never comes on top of one.
// c.brain.duty = { at: not before, by, place, sign: when he spoke, no: {king: when it could not be done} }
// Whoever only waits, or sits in one corner while the others take the land, is found out: then he comes to stay, if his general believes in it.
const PREY = [
  (v) =>
    `For ${n_many(v.days, 'day')} no order has come out of your hall, and in the land of ${v.king} they have noticed. Riders look at the road to ${v.place}.`,
  (v) => `"Is anybody at home in ${v.place}?" asks ${v.king}, and sends men to find out.`,
  (v) => `A traveler has told ${v.king} how high the grass grows at the gate of ${v.place}. Horses are being shod.`,
  (v) => `The robbers say ${v.place} is easy. ${v.king} says so too, and has more horses.`,
  (v) => `${v.king} no longer asks whether ${v.place} is worth a visit. Only how many sacks to bring.`,
  (v) => `Two scouts of ${v.king} have eaten their lunch on the wall of ${v.place}. Nobody asked them to leave.`,
];
const waits = (c) => pc(c) - (c.play?.beat?.order_t ?? 0) > 1200 || (c.t > 5000 && places_of(c, 'you').filter((q) => q.kind !== 'site').length <= 2);
const TRY = { gap: [600, 1100], word: 45, again: 1200, slow: 900, on: new Set(['burn', 'fight', 'stay']) };
function keep_awake(c) {
  const F = hard(c),
    D = (c.brain.duty ||= { at: Math.max(c.t + 300, c.range(...(F.test || [1600, 2600]))), by: '', place: '', sign: 0, no: {} });
  let on = false;
  for (const o of c.ops || [])
    if (!o.result && o.by !== 'you' && c.places.get(o.to)?.owner === 'you') {
      if (TRY.on.has(o.stage) || c.t - o.t < TRY.slow) on = true; // who does not get going does not count
      if (TRY.on.has(o.stage) && D.felt !== o.id) {
        D.felt = o.id;
        D.at = c.t + c.range(...TRY.gap) * (F.rest ?? 1);
      }
    }
  // his men never arrived: then somebody else, now
  if (D.op && !on && D.felt !== D.op && (c.ops || []).some((o) => o.id === D.op && o.result && !o.result.won)) D.at = c.t;
  if (!on) D.op = 0;
  if (on || great_of(c) || c.t < D.at || c.play?.exile || quiet(c) || c.t < (c.play?.safe || 0) || (c.crisis && c.crisis.stage !== 'after'))
    return void (D.by = '');
  if (D.by) {
    if (c.t - D.sign < TRY.word) return void (c.places.has(D.place) && road_before(c, D.by, D.place)); // the roads for his plan, one at a time
    const l = c.lords.get(D.by),
      q = c.places.get(D.place),
      can = l?.alive && q?.owner === 'you',
      m = can && mind(c, l.id),
      reason = { key: 'land', text: 'Wants to know how good your soldiers are' };
    D.by = '';
    if (!can) return;
    if (intel_of(c, l.id, q).lvl < 1) intel_set(c, l.id, q.id, 1);
    D.no[l.id] = c.t; // the next time it is another's turn, if there is another
    const cmd = { do: 'op_go', by: l.id, to: q.id, mode: 'leave', start: 'now', reason };
    let r = { ok: false };
    // from the third age on a war is a war: he takes what he believes he can take, whoever you are
    if (c.t >= fair(c).first[2] && (waits(c) || c.age_of('you') > 2))
      for (const kind of [walled(q) ? 'siege' : 'take', 'landing']) {
        const x = { ...cmd, kind };
        if (!r.ok && c.preview(x).plan?.odds.mid >= 0.6) r = c.do(x);
      }
    if (!r.ok) r = c.do({ ...cmd, kind: 'raid', small: 1 });
    if (!r.ok) return;
    m.op = D.op = r.id || 0;
    m.blow = c.t;
    c.brain.you = { t: c.t, gap: Math.round(c.range(...BREATH)) };
    D.at = c.t + c.range(...TRY.gap) * (F.rest ?? 1);
    D.last = q.id;
    return;
  }
  const at = { d: Infinity, q: null },
    full = crowded(c),
    L = [];
  for (const l of c.lords.values()) {
    if (!l.alive || !seat_of(c, l.id) || over_of(c, l.id) || truce(c, l.id, 'you') || sworn(c, l.id, 'you')) continue;
    if (full && !at_war(c, l.id, 'you')) continue;
    const ago = c.t - (D.no[l.id] ?? -LONG);
    if (ago < 200) continue;
    Object.assign(at, { d: Infinity, q: null });
    for (const q of places_of(c, 'you')) {
      if (q.kind === 'site' || q.siege || (walled(q) && !is_seat(c, q))) continue;
      const d = 2 * dist(seat_of(c, l.id).p, q.p) * (is_seat(c, q) ? 1.2 : 1) + (q.id === D.last ? 200 : 0); // not always the same fields
      if (d < at.d) Object.assign(at, { d, q });
    }
    if (at.q && at.d < Infinity)
      L.push({ l, q: at.q, v: rel(c, l.id, 'you').feel + at.d / 12 + (ops_of(c, l.id).length ? 40 : 0) + (ago < TRY.again ? 60 : 0) }); // far away counts like being liked: whoever is near comes first
  }
  if (!L.length) return void (D.at = c.t + 60);
  let { l, q } = L.sort((a, b) => a.v - b.v || (a.l.id < b.l.id ? -1 : 1))[0];
  if (c.age_of('you') > 2) q = target(c, l.id, 'you', 'conquer')?.q || q; // the place that is worth most to him, not only the nearest
  // He looks before he speaks: no threat that nobody carries out. The roads first, the plan the next time (a loaded game does the same: D.eye is saved)
  if (D.eye !== l.id + '|' + q.id) {
    D.eye = l.id + '|' + q.id;
    if (intel_of(c, l.id, q).lvl < 1) intel_set(c, l.id, q.id, 1);
    road_before(c, l.id, q.id);
    return;
  }
  D.eye = '';
  if (!c.preview({ do: 'op_go', by: l.id, kind: 'raid', to: q.id, mode: 'leave', start: 'now', small: 1 }).ok) return void (D.no[l.id] = c.t);
  if (!met(c, l.id)) power_event(c, { kind: 'met', by: l.id, to: 'you' });
  set_goal(c, l, { kind: 'raid', to: 'you', place: q.id, u: LEAST, why: [{ text: 'Nobody has tested your soldiers for a long time', n: LEAST }] });
  l.goal.sign = now_for(c, 'you');
  Object.assign(D, { by: l.id, place: q.id, sign: c.t });
  const days = Math.max(2, Math.round((pc(c) - (c.play?.beat?.order_t ?? 0)) / DAY)),
    text = waits(c)
      ? PREY[(D.said = (D.said ?? -1) + 1) % PREY.length]({ king: l.name, place: q.name, days })
      : `A rider brings words from ${l.name}: "${say_line(c, l.id, 'taunt')}"`;
  note(c, l, 'you', text, 1);
}

function find_you(c) {
  if (c.t < 1500 || c.t - (c.brain.at || 0) < 800) return;
  const home = seat_of(c, 'you');
  if (!home) return;
  const L = [...c.lords.values()].filter((l) => l.alive && seat_of(c, l.id)),
    news = L.filter((l) => !met(c, l.id)).sort(
      (a, b) => dist(seat_of(c, a.id).p, home.p) - dist(seat_of(c, b.id).p, home.p) || (a.id < b.id ? -1 : 1),
    );
  if (!news.length || (news.length < L.length && c.t < QUIET)) return;
  c.brain.at = c.t;
  power_event(c, { kind: 'met', by: news[0].id, to: 'you' });
}

export function brain_step(c) {
  if (!c.brain || c.over === 'lost' || c.crisis?.x.still > c.t) return; // the Quiet Morning: the kings stand still too
  const s = Math.floor(c.n / 20),
    turn = KINGDOM_IDS[s % KINGDOM_IDS.length];
  // once in the second that is this king's
  if (c.brain.sec !== s) {
    c.brain.sec = s; // not c.n % 20: slot 10 never comes at 0, and then no king answered an army and none found you
    if (turn !== c.me) react(c, turn);
    else {
      great_step(c);
      find_you(c);
      keep_awake(c);
    }
  }
  // 30 seconds apart, so that they do not all think at once
  for (let i = 0; i < KINGDOM_IDS.length; i++) {
    const id = KINGDOM_IDS[i];
    if (!c.lords.get(id)?.alive) continue;
    const m = c.brain.k?.[id];
    if (!m) mind(c, id).want = c.t - WANT + 30 * (i + 1);
    else if (c.t - m.want >= WANT) think(c, id);
  }
  if (c.brain.q.length) return slice(c);
  let next = '';
  for (const id of KINGDOM_IDS) if (c.lords.get(id)?.alive && mind(c, id).act <= c.t && (!next || mind(c, id).act < mind(c, next).act)) next = id;
  if (next) return act(c, next);
  for (const id of KINGDOM_IDS) {
    const g = c.lords.get(id)?.alive && c.lords.get(id).goal;
    if (g && g.place && (BLOWS.has(g.kind) || g.kind === 'spread') && mind(c, id).act - c.t < 5) return road_before(c, id, g.place);
  }
}
on_slot('brain_step', brain_step);
