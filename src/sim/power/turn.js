// The turn of an age, the eight crowns, and what comes after the last one. Contract: docs/full/power.md 14.2 and 14.4.
//   turn_world(c, n, {hero})   you have entered age n: what the quiet years did to kings, words, soldiers, council and heroes. ages.js calls it, once a turn.
//                              Nothing built is lost, no border moves, nobody loses a man. What it did stays in c.play.arc.turn for the page of the jump:
//                              { n, t, men: {id: [before, after]}, kept: [ids], ended: [[a, b, what]], hero, council: [{job, name, was}], ask: region }
//   refill(c, id)              the one rule for all eight: [before, after] in strength
//   crowns(c)                  { have, of: 8, rows: [{id, how: 'capital' | 'oath' | '', calm, why}] }. Writes nothing
//   sundering(c)               every eight seconds from wars.js: with all eight crowns the last places follow; three days later uncalm regions break away, once
//   sunder_view(c)             { left: seconds, regions: [{id, name, calm, places}] } or null: who would go if nothing changes
//   quiet(c)                   seconds left in which no king attacks you: none is planned (ops.js says no), who was on the way goes home. A fight that runs is fought to its end
// c.you.eight = { t: when the last crown came (0 = not all yours now), done: it has come or passed }
import { n_many } from '../leaf.js';
import { Defs } from '../defs.js';
import { AGE_CAP, cost_of_age } from '../eras.js';
import { REGIONS } from '../lands.js';
import { count } from '../city.js';
import { place } from '../atlas.js';
import { power } from '../lords.js';
import { king } from '../face.js';
import { some_traits } from '../people.js';
import { add_ask, ask_player } from '../decide.js';
import { at_turn, power_event } from '../slots.js'; // at_turn(): heroes_age, marshal_new of fame.js, and what the council does
import { JOBS8 } from '../council/jobs.js';
import { KINGDOMS, leader_of, title_for } from './kingdoms.js';
import { CALM, cap_of, income_of, levy, places_of, realm_share, seat_of, strength, weight_of } from './realms.js';
import { add_up, deal_score, faith_add, faith_of, feel_add2, hand_over, meet, rel } from './relations.js';
import { at_war, league_of, over_of, war_start } from './wars.js';

const DAY = Defs.CITY.day,
  QUIET = 960, // seconds without a new attack on you
  FADE = 0.6, // what is left of love and hate
  FULL = 0.85, // of what the land can keep
  LOW = 0.5, // who has less than this comes back only to WEAK
  WEAK = 0.6,
  WAIT = 3 * DAY, // from the last crown to the sundering
  REST = 0.05, // so much of the land follows the eighth crown by itself
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  mean = (L) => L.reduce((n, q) => n + (q.calm ?? 100), 0) / Math.max(1, L.length);
const alive = (c, id) => id === 'you' || !!c.lords.get(id)?.alive;
const everyone = (c) => ['you', ...c.lords.keys()].filter((id) => alive(c, id));
const real = (c, id) => places_of(c, id).filter((q) => q.kind !== 'site');

// ---------------------------------------------------------------- a new face on every throne
// Name and face go by the years of the world, the clothes by the age his own land lives in.
function new_leader(c, l, n) {
  const L = leader_of(l.id, n),
    own = {},
    base = KINGDOMS[l.id].n;
  for (const k in base) own[k] = clamp(base[k] + c.range(-0.12, 0.12), 0.05, 0.95);
  Object.assign(l, { name: L.full, short: L.name });
  l.leader = { ...l.leader, ...L, face: king(l.id, n).face, traits: some_traits(c, 2), n: own };
}
// His marshal has a pupil: the same post, the same stolen flags, a smaller grudge.
function new_marshal(c, l) {
  const m = l.marshal;
  if (!m || (m.king && m.state === 'caught')) return; // your prisoner does not grow a pupil in his place
  const x = at_turn().marshal_new(c, l.id, { kin: m.name, hate: m.hate * 0.8 });
  for (const k of ['state', 'army', 'place', 'moved', 'back', 'strat', 'flags', 'skill', 'level']) x[k] = m[k];
}

// ---------------------------------------------------------------- what was promised
const PACTS = ['trade', 'pass', 'defend', 'ally'];
const NOW = ['truce', 'pact', 'trade']; // reasons that end with a promise; relations.js makes those anew that still hold
function words_end(c, out) {
  const had = []; // promises between you and somebody
  for (const id of everyone(c)) faith_add(c, id, (60 - faith_of(c, id)) * 0.3, 'Old promises are half forgotten');
  for (const key in c.rel) {
    const r = c.rel[key];
    for (const k in r.rows) if (!r.rows[k].now) r.rows[k].n *= FADE;
    add_up(r);
  }
  for (const key in c.rel) {
    const [a, b] = key.split('|'),
      r = c.rel[key],
      s = c.rel[b + '|' + a];
    if (!s || a > b) continue; // each pair once
    const on = PACTS.filter((k) => r.pact[k] > c.t || s.pact[k] > c.t),
      friends = on.includes('ally') && alive(c, a) && alive(c, b),
      // you speak for yourself: you can end it any day
      stay = friends && [a, b].every((x) => x === 'you' || deal_score(c, x === a ? b : a, x, { kind: 'ally', days: 12 }).yes);
    if (stay) out.kept.push(a === 'you' ? b : b === 'you' ? a : a + '|' + b);
    else if (on.length) out.ended.push([a, b, friends ? 'ally' : on.at(-1)]);
    if (on.length && (a === 'you' || b === 'you')) had.push({ id: a === 'you' ? b : a, on, stay, friends });
    for (const x of [r, s]) {
      x.truce = 0;
      x.flow = [];
      x.pact = stay ? { ally: c.t + 12 * DAY, pass: c.t + 12 * DAY } : {};
      for (const k of NOW) if (!stay || k !== 'pact') delete x.rows[k];
      add_up(x);
    }
  }
  for (const h of had)
    if (h.friends)
      c.tell(
        'deal',
        h.stay ? `${c.who(h.id)} stands by the alliance of your parents.` : `${c.who(h.id)} does not renew the alliance of your parents.`,
        seat_of(c, h.id)?.p || null,
        h.stay ? 'good' : 'warn',
        2,
      );
  return had.filter((h) => !h.stay);
}
// Whoever had a promise with you and still likes it writes at once: something to decide on the first morning.
function letters(c, had) {
  const like = (h) => rel(c, h.id, 'you').feel;
  for (const h of had.sort((a, b) => like(b) - like(a) || (a.id < b.id ? -1 : 1))) {
    if (!alive(c, h.id)) continue;
    const kind = ['defend', 'trade', 'pass'].find((k) => h.on.includes(k) && deal_score(c, 'you', h.id, { kind: k }).yes);
    if (kind) c.do({ do: 'deal', by: h.id, to: 'you', kind });
  }
}

// ---------------------------------------------------------------- the ranks fill
// k0: the cap he had when he was judged, as a part of the cap now: a new age makes your land larger, not your losses.
export function refill(c, id, k0 = 1) {
  const now = strength(c, id),
    cap = cap_of(c, id),
    to = cap * (now < cap * LOW * k0 ? WEAK : FULL),
    was = [now, now],
    open = real(c, id).filter((q) => !q.siege && !c.fights.some((f) => f.place === q.id)); // who fights there is counted already
  let left = to - now;
  if (left < 1 || !open.length) return was;
  const give = (q, worth) => {
    const u = levy(c, id, worth);
    for (const k in u) q.garrison[k] = (q.garrison[k] || 0) + u[k];
    left -= power(u);
  };
  // first where guards are missed most, the rest to the seat
  const k = AGE_CAP(c.age_of(id)),
    miss = open.map((q) => [q, (q.kind === 'village' ? 12 : 20) * k * FULL - power(q.garrison)]).filter((x) => x[1] > 1),
    all = miss.reduce((n, x) => n + x[1], 0),
    share = Math.min(1, (left * 0.7) / Math.max(1, all));
  for (const [q, n] of miss) if (n * share >= 1 && left >= 1) give(q, Math.min(left, n * share));
  const seat = seat_of(c, id);
  if (left >= 1) give(open.includes(seat) ? seat : open.reduce((a, q) => (power(q.garrison) > power(a.garrison) ? q : a)), left);
  return [now, strength(c, id)];
}

// ---------------------------------------------------------------- nobody comes in the quiet years
export const quiet = (c) => Math.max(0, (c.play?.arc?.turn?.t ?? -QUIET) + QUIET - c.t);
function hush(c) {
  const home = []; // whose men turned round before a place of yours
  for (const o of [...(c.ops || [])])
    if (o.by !== 'you' && !o.result && c.places.get(o.to)?.owner === 'you' && !o.armies.some((id) => c.armies.get(id)?.fight)) {
      if (o.armies.length && !home.includes(o.by)) home.push(o.by);
      c.do({ do: 'op', by: o.by, id: o.id, what: 'stop' }); // on the road or before the walls: they go home. A fight that runs is fought to its end, then ops_step sends them home
    }
  // the great war waits too
  const G = c.brain?.great;
  if (G?.stage === 'word') G.start = Math.max(G.start, c.t + QUIET);
  if (G?.stage === 'on') Object.assign(G, { t: G.t + QUIET, next: Math.max(G.next, c.t + QUIET) });
  // the book of a king where he could not strike (brain.js): there he looks again after two days, so the date lies ahead
  for (const id of c.lords.keys()) {
    const m = c.brain?.k?.[id];
    if (m) for (const q of places_of(c, 'you')) m.no[q.id] = c.t + QUIET - 2 * DAY;
  }
  const L = league_of(c);
  if (L?.against === 'you') L.start = Math.max(L.start, c.t + QUIET);
  return home;
}

// ---------------------------------------------------------------- the council: pupils of those who served
function pupils(c, had) {
  const { join_pool, note, one, seat_member } = at_turn(),
    out = [];
  for (const { job, o, art, rec } of had) {
    if (o.hero && one(c, o.id)) continue; // the old master who came with you
    const arts = {};
    for (const a in art) arts[a] = Math.max(Math.min(3, art[a]), art[a] - 1);
    const id = join_pool(c, {
      arts,
      skill: Math.max(...Object.values(arts)),
      age: 24 + Math.floor(c.rnd() * 16),
      line: `Learned the work from ${o.name}.`,
    });
    if (!id || !seat_member(c, job, id)) continue;
    if (o.person) o.person.turned_away = 1; // has served enough
    delete c.council.mem[o.id];
    note(c, job, `Learned from ${o.name}${rec.n ? `: ${rec.text.toLowerCase()} in those days` : ''}.`);
    out.push({ job, name: one(c, id).name, was: o.name });
  }
  if (out.length)
    c.tell(
      'council',
      `${out.length === 1 ? 'A pupil sits' : 'Pupils sit'} on your council now where ${out.length === 1 ? 'the teacher' : 'their teachers'} sat.`,
      null,
      '',
      1,
    );
  return out;
}

// ---------------------------------------------------------------- a people asks for its freedom
// The largest region of another people that somebody holds and that is not calm, or null
function restless(c, id) {
  const own = id === 'you' ? c.me : id,
    by = new Map();
  for (const q of real(c, id)) if (q.region && q.folk_of !== own) by.set(q.region, [...(by.get(q.region) || []), q]);
  const L = [...by].filter(([, P]) => P.length > 1 && mean(P) < CALM.safe).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
  return L.length ? { region: L[0][0], places: L[0][1] } : null;
}
const four_days = (c, id) => {
  const n = id === 'you' ? places_of(c, 'you').reduce((s, q) => s + (q.flow?.gold || 0), 0) : income_of(c, id).gold;
  return Math.round(4 * Math.max(n, 10 * cost_of_age(c.age_of(id))));
};
const soothe = (P) => P.forEach((q) => (q.calm = Math.min(100, q.calm + 20)));
// One fifth of them is about to rise, by the rule of realms.js: the sign comes at once, the rising a day later, and guards or a kinder rule still stop it.
function provoke(P) {
  const L = [...P].sort((a, b) => a.calm - b.calm || (a.id < b.id ? -1 : 1)).slice(0, Math.max(1, Math.round(P.length / 5)));
  for (const q of L) {
    q.calm = Math.min(q.calm, 5);
    q.low = DAY - 1;
  }
}
function freedom(c, id) {
  const R = restless(c, id);
  if (!R) return '';
  const gold = four_days(c, id),
    l = c.lords.get(id);
  if (l) {
    if (l.gold < gold) provoke(R.places);
    else {
      l.gold -= gold;
      soothe(R.places);
    }
    return R.region;
  }
  const n = R.places.length,
    name = REGIONS[R.region].name;
  return ask_player(c, {
    kind: 'freedom',
    size: 3,
    p: R.places[0].p,
    text: `The people of ${name} ask for their freedom. You hold ${n_many(n, 'place')} there, and few are calm.`,
    x: { region: R.region },
    options: [
      { id: 'pay', text: `Give them ${gold} gold`, help: 'All their places grow calmer by 20.', cost: { gold } },
      { id: 'free', text: 'Let them go', help: `You lose ${n_many(n, 'place')} and win a sworn friend.` },
      { id: 'no', text: 'Refuse', help: 'One place in five may rise tomorrow. More guards can stop it.' },
    ],
  })
    ? R.region
    : '';
}
const held = (c, region) => real(c, 'you').filter((q) => q.region === region && q.folk_of !== c.me);
add_ask('freedom', {
  never: true,
  gone: (c, q) => !held(c, q.x.region).length,
  answer(c, q, o) {
    const P = held(c, q.x.region),
      name = REGIONS[q.x.region].name;
    if (o.id === 'pay') {
      soothe(P);
      return c.tell('rule', `Your gold mends roofs in ${name}. The people there are calmer.`, P[0]?.p, 'good', 1);
    }
    if (o.id === 'no') {
      provoke(P);
      return c.tell('rule', `The people of ${name} go home without a word.`, P[0]?.p, 'warn', 1);
    }
    const id = q.x.region,
      seat = seat_of(c, 'you'),
      go = P.filter((x) => x !== seat && !x.siege);
    if (!go.length) return;
    crown_again(c, id, go);
    for (const x of go) {
      hand_over(c, x.id, id);
      const men = levy(c, id, 8 * AGE_CAP(c.age_of(id)));
      for (const k in men) x.garrison[k] = (x.garrison[k] || 0) + men[k];
      x.calm = CALM.joined;
    }
    meet(c, 'you', id);
    // nobody is sworn friend and enemy at once: freeing them ends a war there was
    if (at_war(c, 'you', id)) power_event(c, { kind: 'peace', by: 'you', to: id, n: 12, x: { truce: 12, told: 1 } });
    feel_add2(c, id, 'you', 'freed', 'Gave us our freedom', Math.max(0, 60 - rel(c, id, 'you').feel), 200);
    for (const r of [c.rel['you|' + id], c.rel[id + '|you']]) r.pact = { ...r.pact, ally: c.t + 12 * DAY, pass: c.t + 12 * DAY };
    power_event(c, { kind: 'deal', by: 'you', to: id, n: 12, x: { kind: 'ally' } });
    c.tell('peace', `${name} is free. ${c.who(id)} rules there and is your sworn friend.`, go[0].p, 'good', 2);
  },
});
// Somebody of the old house wears the crown of a region again. A king who still lives keeps his own.
export function crown_again(c, id, P) {
  const l = c.lords.get(id);
  if (l.alive) return;
  const n = c.age_of('you'),
    best = [...P].sort((a, b) => weight_of(b) - weight_of(a) || (a.id < b.id ? -1 : 1))[0];
  new_leader(c, l, (n % 7) + 1); // a cousin: the old ruler may sit in your prison or on your council
  Object.assign(l, { alive: true, state: 'free', over: '', seat: best.id, goal: null, plan: null, gold: 90 * cost_of_age(n), mem: [], fails: [] });
  l.leader.title = title_for(id, n, l.leader.sex);
  l.tech.age = Math.max(l.tech.age, n - 1); // they lived beside your people all the time
}

// ---------------------------------------------------------------- the turn
export function turn_world(c, n, o = {}) {
  if (!c.full) return null;
  const { arts_of, one, record_of, sits } = at_turn(),
    out = { n, t: c.t, men: {}, kept: [], ended: [], hero: '', council: [], ask: '' },
    served = JOBS8.map((j) => ({ job: j.id, o: one(c, sits(c, j.id)) }))
      .filter((x) => x.o)
      .map((x) => ({ ...x, art: { ...arts_of(c, x.o) }, rec: record_of(c, x.o.id) }));
  for (const l of c.lords.values()) {
    new_leader(c, l, n);
    new_marshal(c, l);
    l.tired = (l.tired || 0) / 2;
  }
  const had = words_end(c, out);
  for (const id of everyone(c)) out.men[id] = refill(c, id, id === 'you' ? AGE_CAP(n - 1) / AGE_CAP(n) : 1).map(Math.round);
  for (const w of c.wars) if (!w.over) w.name = 'the Long War';
  for (const k in c.weary) c.weary[k] /= 2;
  if (c.nemesis?.who) c.nemesis.hate *= 0.8;
  out.home = hush(c);
  // the nets of the spies halve by themselves (spies.js looks at your age), the lessons of the council too (members.js hears the event)
  at_turn().heroes_age(c, typeof o.hero === 'string' ? o.hero : '');
  out.hero = [...c.heroes.values()].find((h) => h.old && !h.dead)?.id || '';
  if (c.council) out.council = pupils(c, served);
  if (c.play?.arc) c.play.arc.turn = out;
  c.tell('age', 'In the quiet years both sides filled their ranks. No king marches against you for four days.', null, '', 1);
  for (const id of everyone(c)) {
    const r = freedom(c, id);
    if (id === 'you') out.ask = r;
  }
  letters(c, had);
  return out;
}

// ---------------------------------------------------------------- the crowns
// This is the only place that says who holds which crown; trophies.js and nemesis.js go by it.
// Your own was stolen: it lies with the neighbour who has it since the first night, and comes home with his.
export const thief = (c) => KINGDOMS[c.me].near[0];
export function crowns(c) {
  if (!c.full) return { have: 0, of: 8, rows: [] };
  const rows = [],
    look = (id) => {
      const q = place(c, id),
        l = c.lords.get(id);
      if (q?.owner === 'you') {
        const calm = Math.round(q.calm ?? 100),
          ok = calm >= CALM.safe;
        return {
          id,
          how: ok ? 'capital' : '',
          calm,
          why: ok ? `You hold ${q.name}.` : `${q.name} is yours, but not calm yet: ${calm} of ${CALM.safe}.`,
        };
      }
      if (l?.alive && over_of(c, id) === 'you') {
        const s = seat_of(c, id),
          calm = Math.round(s?.calm ?? 0),
          ok = calm >= CALM.safe;
        return {
          id,
          how: ok ? 'oath' : '',
          calm,
          why: ok ? `${l.name} has sworn to you.` : `${l.name} has sworn, but ${s?.name || 'the court'} is not calm yet.`,
        };
      }
      // held by a king who has sworn to you: it is as good as yours
      const v = c.lords.get(q?.owner);
      if (v?.alive && over_of(c, q.owner) === 'you') {
        const calm = Math.round(q.calm ?? 100),
          ok = calm >= CALM.safe;
        return { id, how: ok ? 'oath' : '', calm, why: ok ? `${v.name}, who has sworn to you, holds ${q.name}.` : `${v.name} holds ${q.name} for you, but it is not calm yet.` };
      }
      return { id, how: '', calm: 0, why: `Take ${q?.name || 'the capital'}, or make its ruler kneel.` };
    };
  for (const id of c.lords.keys()) rows.push(look(id));
  const t = rows.find((r) => r.id === thief(c)),
    home = place(c, c.me); // the capital of your own kingdom, wherever you rule from now
  rows.push(
    !t?.how
      ? { id: c.me, how: '', calm: 0, why: `Your own crown was stolen. It lies in ${place(c, thief(c))?.name || 'another land'}.` }
      : home?.owner !== 'you'
        ? { id: c.me, how: '', calm: 0, why: `Take ${home?.name || 'your old home'} back first.` }
        : { id: c.me, how: t.how, calm: Math.round(home.calm ?? 100), why: 'Your own crown is home again.' },
  );
  return { have: rows.filter((r) => r.how).length, of: 8, rows };
}

// ---------------------------------------------------------------- after the eighth
// What could break away: uncalm regions, the calmest last, three at most
function shaky(c) {
  const seat = seat_of(c, 'you'),
    L = [];
  for (const id of c.lords.keys()) {
    const P = real(c, 'you').filter((q) => q.region === id && q.folk_of === id && q !== seat);
    if (P.length && mean(P) < CALM.safe) L.push({ id, name: REGIONS[id].name, calm: Math.round(mean(P)), places: P.map((q) => q.id) });
  }
  return L.sort((a, b) => a.calm - b.calm || (a.id < b.id ? -1 : 1)).slice(0, 3);
}
export function sunder_view(c) {
  const E = c.you?.eight;
  return E?.t && !E.done ? { left: Math.max(0, E.t + WAIT - c.t), regions: shaky(c) } : null;
}
const names = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
export function sundering(c) {
  if (!c.full || !c.you) return;
  const E = c.you.eight;
  if (crowns(c).have < 8) {
    if (E?.who && !c.lords.get(E.who)?.alive) E.who = ''; // he is beaten, also while a capital is missing
    if (E && !E.done) E.t = 0; // one is lost again: the days are counted anew
    return;
  }
  follow(c);
  pretender(c);
  if (E?.done || (!E?.t && c.age >= 7)) return; // in the last age the ship is waiting
  if (!E?.t) {
    c.you.eight = { t: c.t, done: 0 };
    const L = shaky(c).map((r) => r.name);
    // that all eight crowns are yours is said by ship.js
    if (L.length)
      c.tell('power', `Not every region is calm. In 3 days ${names(L)} will break away, unless the places there are calm (${CALM.safe}) by then.`, seat_of(c, 'you')?.p || null, 'warn', 3);
    return;
  }
  if (c.t < E.t + WAIT) return;
  E.done = 1;
  const L = shaky(c);
  if (!L.length) return c.tell('power', 'Three days have passed, and every region stayed with you.', null, 'good', 2);
  for (const r of L) break_away(c, r);
  realm_share(c);
}
// ---------------------------------------------------------------- on to the stars: somebody wants a crown back
// The way to the stars chosen on the card of the eighth crown (ship.js, S.rule) stays a story with a danger in it: every few days, one at a time and only
// before the space age, a cousin of an old king rises in one region. The word goes round a day before; then a castle or a village and the two places next to it
// go over to the new ruler, and an army marches on the capital of the region. c.you.eight: next = when, sign = {id, t}, who = the one who has risen, last = the region before.
const RISE = { first: [5, 8], next: [9, 14], sign: DAY, share: 0.22, men: [60, 320], places: 3 };
const open_ = (c, q) => !q.siege && !c.fights.some((f) => f.place === q.id);
function rising(c, id) {
  const seat = seat_of(c, 'you'),
    P = real(c, 'you').filter((q) => q.region === id && q !== seat && q.id !== place(c, id)?.id && open_(c, q)),
    castles = P.filter((q) => q.kind !== 'village'),
    head = [...(castles.length ? castles : P)].sort((a, b) => (a.calm ?? 100) - (b.calm ?? 100) || (a.id < b.id ? -1 : 1))[0];
  return head
    ? [head, ...P.filter((q) => q !== head && q.kind === 'village').sort((a, b) => dist(a.p, head.p) - dist(b.p, head.p) || (a.id < b.id ? -1 : 1))].slice(0, RISE.places)
    : [];
}
function pretender(c) {
  const E = c.you.eight;
  if (!E?.done || !c.ship?.rule || c.ship.leap || c.age >= 7) return;
  if (E.who) {
    const l = c.lords.get(E.who);
    if (l?.alive && !over_of(c, E.who)) return;
    E.who = '';
    E.next = 0;
  }
  if (!E.next) return void (E.next = c.t + c.range(...(E.last ? RISE.next : RISE.first)) * DAY);
  if (E.sign) {
    if (c.t < E.sign.t + RISE.sign) return;
    const { id } = E.sign,
      P = rising(c, id);
    E.sign = null;
    E.next = 0;
    if (P.length && !c.lords.get(id).alive) rise(c, id, P);
    return;
  }
  if (c.t < E.next || c.fights.some((f) => f.owner?.includes('you') && !f.far)) return;
  // the least calm region first, but not always, and never twice the same
  const L = [...c.lords.values()]
    .filter((l) => !l.alive && l.id !== E.last && rising(c, l.id).length)
    .map((l) => ({ id: l.id, n: mean(rising(c, l.id)) + c.range(0, 30) }))
    .sort((a, b) => a.n - b.n || (a.id < b.id ? -1 : 1));
  if (!L.length) return void (E.next = c.t + 3 * DAY);
  const id = L[0].id,
    P = rising(c, id);
  E.sign = { id, t: c.t };
  c.tell(
    'power',
    `In ${REGIONS[id].name} people drink to the old crown again, and strangers buy spears near ${P[0].name}. Tomorrow somebody will wear it. Put more guards in ${place(c, id).name}.`,
    P[0].p,
    'warn',
    3,
  );
}
function rise(c, id, P) {
  const E = c.you.eight,
    l = c.lords.get(id),
    // a real army: a part of all you have, but never a handful, and never more than the land can show
    worth = Math.max(RISE.men[0] * AGE_CAP(c.age), strength(c, 'you') * RISE.share);
  E.who = E.last = id;
  crown_again(c, id, P);
  Object.assign(l, { state: 'free', over: '', seat: P[0].id, best: 0, tired: 0 });
  l.tech.age = Math.max(l.tech.age, c.age); // they buy what you buy
  to_him(c, P, id, 1);
  const host = levy(c, id, worth),
    n = count(host),
    k = Math.min(1, RISE.men[1] / Math.max(1, n)),
    s = P[0];
  for (const u in host) {
    host[u] = Math.max(1, Math.round(host[u] * k));
    s.garrison[u] = (s.garrison[u] || 0) + host[u];
  }
  const men = count(host);
  meet(c, 'you', id);
  c.tell(
    'flipped',
    `${l.name} puts on the old crown of ${REGIONS[id].name}. ${P.length > 1 ? `${P.length} places open their gates` : `${s.name} opens its gates`}, and ${n_many(men, 'soldier')} stand at ${s.name}. They want ${place(c, id).name}.`,
    s.p,
    'bad',
    3,
  );
  power_event(c, { kind: 'revolt', by: 'you', to: id, place: s.id, n: P.length });
  war_start(c, id, 'you', { key: 'free' });
  const r = c.do({ do: 'army', place: s.id, units: host, by: id, name: 'The old crown' }),
    a = r.ok && c.armies.get(r.id);
  if (a) {
    a.food = 14;
    const to = place(c, id).owner === 'you' ? place(c, id) : seat_of(c, 'you');
    if (!c.do({ do: 'storm', army: a.id, place: to.id, by: id }).ok) c.do({ do: 'home', army: a.id, by: id });
  }
  realm_share(c);
}
// places that change sides with the men in them
function to_him(c, P, id, k) {
  for (const q of P) {
    const men = {};
    for (const u in q.garrison) if (q.garrison[u] > 0) men[u] = Math.ceil(q.garrison[u] * k);
    c._free_hero(q);
    c._own(q, id);
    Object.assign(q, { garrison: men, rule: 'held', rule_t: c.t, calm: CALM.joined, low: 0, siege: null, queue: [] });
    c._stands.delete(q.id);
    c.count.fell++;
  }
}
function break_away(c, r) {
  const P = r.places.map((id) => c.places.get(id)).filter((q) => !c.fights.some((f) => f.place === q.id));
  if (!P.length) return;
  const l = c.lords.get(r.id);
  crown_again(c, r.id, P);
  Object.assign(l, { state: 'free', over: '' });
  to_him(c, P, r.id, 1.5);
  meet(c, 'you', r.id);
  c.tell('flipped', `${r.name} breaks away. ${l.name} wears the old crown there, and your guards switched sides.`, P[0].p, 'bad', 3);
  power_event(c, { kind: 'revolt', by: 'you', to: r.id, place: l.seat, n: P.length });
  war_start(c, r.id, 'you', { key: 'free' });
}
// No mopping up: when little is left, one place after the other opens its gates.
function follow(c) {
  let all = 0,
    rest = 0,
    next = null;
  const home = seat_of(c, 'you');
  for (const q of c._list()) {
    const w = weight_of(q);
    all += w;
    if (q.owner === 'you' || (q.owner && over_of(c, q.owner) === 'you')) continue;
    if (q.owner && q.owner === c.you.eight?.who) continue; // who has just risen opens no gates
    rest += w;
    if (!q.siege && !c.fights.some((f) => f.place === q.id) && (!next || dist(q.p, home.p) < dist(next.p, home.p))) next = q;
  }
  // with a king who still rules freely only the last twentieth follows; without one everything does (play.md 12.1)
  if (!next || (rest > all * REST && [...c.lords.values()].some((l) => l.alive && over_of(c, l.id) !== 'you'))) return;
  c._take(next, 'you', null);
  if (next.kind !== 'site') next.garrison = levy(c, 'you', 6);
  c.tell('peace', `${next.name} opens its gates to you.`, next.p, 'good', ['village', 'site'].includes(next.kind) ? 0 : 1);
}
