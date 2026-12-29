// The war in the line at the top: what threatens you now, and the war you are in. Looks only: takes no chance and keeps nothing.
//   comers(c, a)     the armies that come together with army a: whoever names the size of an attack counts them all
//   threat_line(c)   an enemy you can see comes to a place of yours, or stands around it -> { id, text, go, p, hot, tag } | null
//                    a place of yours is being attacked now comes first: { fight: its number }
//   war_line(c)      you are at war: a place of theirs is weak now, or they have more men than you and you can raise some
//   crown_line(c)    late in the game: how many of the eight crowns are yours, and which one is next
//   gold_line(c, on) the gold runs out: the best way out, with its number. on = it was said a moment ago, so it stays a little longer
//   gate_line(c)     all three conditions of the next age are fulfilled
//   rest_line(c)     when nothing else is to be said: there is always one next step
import { n_many } from './leaf.js';
import { count } from './city.js';
import { Defs } from './defs.js';
import { seat } from './seat.js';
import { known, about } from './war.js';
import { at_war } from './power/wars.js';
import { strength } from './power/realms.js';
import { crowns } from './power/turn.js';
import { place } from './atlas.js';
import { known_place } from './fog.js';
import { op_at } from './power/ops.js';
import { old_buildings, old_price } from './growth.js';
import { pick_kind } from './units.js';
import { guard_need } from './wings.js';
import { stands } from './city.js';
import { sell_price, sales_left } from './research.js';
import { gold_flow, gold_now, send_home } from './worth.js';
import { AGE, age_door } from './ages.js';
import { net_view } from './net.js';
import { hold_odds, holders, fight_odds } from './hold_odds.js';

const COMING = new Set(['storm', 'surround', 'raid', 'siege']),
  LATE = 300, // seconds: farther away it can wait
  IN_LAND = 60, // tiles from a place of yours: so near an enemy army is in your land
  NEAR = 240, // tiles from a place of yours
  WALLS = 3, // so many of yours for each of theirs behind walls
  OPEN = 2,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  mine = (c) => c._list().filter((q) => q.owner === 'you'),
  cap = (s) => s[0].toUpperCase() + s.slice(1),
  men = (n) => n_many(n, 'man', 'men'),
  who = (c, id) => (id === 'robbers' ? 'Raiders' : id === 'rebels' ? 'Rebels' : cap(c.who(id))),
  // all you know of those who come together, as one number
  known_all = (c, a) => {
    const L = comers(c, a).filter((b) => b === a || b.seen).map((b) => known(c, b));
    return { n: L.reduce((n, K) => n + K.n, 0), sure: L.every((K) => K.sure) };
  },
  some = (c, a) => {
    const K = known_all(c, a);
    return K.sure ? men(K.n) : `about ${men(Math.max(5, K.n))}`;
  },
  can_raise = (c, pl) => ['line', 'shot'].some((r) => c.preview({ do: 'raise', place: pl.id, kind: pick_kind(c, 'you', r), n: 1 }).ok);
// Whoever comes with this army: the armies of its owner that go for the same place and are near it. A storm joins them all, so one of three is not the attack.
export const comers = (c, a) => [...c.armies.values()].filter((b) => b === a || (b.owner === a.owner && !b.sea && !!a.order?.place && b.order?.place === a.order.place && dist(b.p, a.p) < 40));
const when = (s) => (s < 25 ? 'almost here' : s < 90 ? 'a minute away' : `${Math.round(s / 60)} minutes away`);

// a fight at a place of yours that you do not lead: at any chance, for as long as it lasts
function under_attack(c) {
  let best = null;
  for (const f of c.fights) {
    const pl = c.places.get(f.place),
      s = f.owner.indexOf('you');
    if (pl?.owner !== 'you' || s < 0 || f.owner[1 - s] === '') continue;
    const n = count(c._units(f, 1 - s));
    if (n && (!best || n > best.n)) best = { f, pl, n };
  }
  if (!best) return null;
  const { f, pl } = best;
  return {
    id: 'war:fight:' + f.id,
    fight: f.id,
    text: `${pl.name} is attacked. ${f.how === 'lead' ? 'They wait for your orders' : 'Lead them'}${fight_odds(c, f) ? `: ${fight_odds(c, f).say} to win` : ''}.`,
    go: '',
    p: f.p,
    ...{ at: 0, of: 1, hot: true, tag: 'War' },
  };
}
export function threat_line(c) {
  if (!c.full) return null;
  const now = under_attack(c);
  if (now) return now;
  const ring = mine(c).find((q) => q.siege && q.siege.by !== 'you');
  let best = null;
  for (const a of c.armies.values()) {
    if (a.owner === 'you' || !a.seen || a.fight || !COMING.has(a.order?.do) || !c.hostile('you', a.owner)) continue;
    const pl = c.places.get(a.order.place);
    if (pl?.owner !== 'you' || pl.siege) continue;
    const s = c.eta(a) + Math.max(0, (a.hold || 0) - c.t);
    if (s < LATE && (!best || s < best.s)) best = { a, pl, s };
  }
  if (best) {
    const { a, pl, s } = best,
      n = holders(c, pl),
      O = hold_odds(c, pl, a), // the chance stands on the warning, not only in the report afterwards
      them = known_all(c, a).n,
      weak = O ? O.win < 0.6 : n < them,
      // a handful of men against a full wall needs no page: the line only shows them. Everybody else leads to "If they come"
      harmless = !!O && O.win >= 0.9 && n >= 2 * them;
    return {
      id: 'war:come:' + a.id,
      text: `${who(c, a.owner)} ${when(s)}: ${some(c, a)}. ${pl.name} has ${n ? men(n) : 'no guard'}${O ? `, ${O.say} to hold` : ''}.`,
      go: count(pl.garrison) && !harmless ? 'plan:' + pl.id : !weak ? 'army:' + a.id : can_raise(c, pl) ? 'army:raise:' + pl.id : 'army:send:' + pl.id,
      p: weak ? pl.p : a.p,
      ...{ at: 0, of: 1, hot: true, tag: 'War' },
    };
  }
  if (!ring) return null;
  return {
    id: 'war:ring:' + ring.id,
    text: `${ring.name} is surrounded by ${ring.siege.by === 'robbers' ? 'raiders' : c.who(ring.siege.by)}. Attack them from behind.`,
    go: 'army:send:' + ring.id,
    p: ring.p,
    ...{ at: 0, of: 1, hot: true, tag: 'War' },
  };
}

// A place whose soldiers are the hands that are missing: the line leads to the page where you let some go
// Kings have sworn together against you and have not marched yet: until they do, or the league breaks, the way to win one over stands on top
export function league_line(c) {
  const L = c.full && c.league;
  if (!L || L.against !== 'you' || L.over || L.begun || !L.members || c.t >= L.start) return null;
  const d = Math.ceil((L.start - c.t) / Defs.CITY.day);
  return { id: 'league', text: `${n_many(L.members.length, 'king')} have sworn against you and march in ${n_many(d, 'day')}. Win one of them over.`, go: 'world:kings', at: 0, of: 1, hot: true, tag: 'League' };
}
// ---- what changes what you should do now: it stands on top for as long as it is so, whatever the cards and the lines had room for (docs/full/play.md 6.7)
// The great war of this age is announced: who, in how many days, by which places
export function great_line(c) {
  const G = c.full && c.brain?.great,
    l = G && G.stage === 'word' && c.lords.get(G.who);
  if (!l?.alive) return null;
  const d = Math.max(1, Math.ceil((G.start - c.t) / Defs.CITY.day)),
    first = c.places.get(G.front?.[0]);
  return { id: 'great', text: `The great war begins in ${n_many(d, 'day')}: ${l.name} comes${first ? ` by ${first.name} first` : ''}. Get ready.`, go: 'great', p: first?.p || null, at: 0, of: 1, hot: true, tag: 'War' };
}
// It is on: how it stands, for as long as it lasts, as the first row in the list of your aims. The place is the one the letter named.
export function great_score(c) {
  const G = c.full && c.brain?.great,
    l = G && G.stage === 'on' && c.lords.get(G.who);
  if (!l?.alive) return null;
  const to = G.op && c.places.get(G.to);
  return { id: 'great', text: `The great war with ${l.name}: ${G.yours} to ${G.his}`, why: to ? `The battle now is for ${to.name}. Whoever wins two has won the war.` : 'Whoever wins two of three battles has won the war.', go: 'great', p: to?.p || null };
}
// The league has marched: for two days the line says who is at war with you now
export function march_line(c) {
  const L = c.full && c.league;
  if (!L || L.against !== 'you' || L.over || !L.members || c.t < L.start || c.t - L.start > 2 * Defs.CITY.day) return null;
  const n = L.members.filter((id) => id !== 'you' && at_war(c, 'you', id)).length;
  return n ? { id: 'league:on', text: `The league has marched: ${n_many(n, 'king')} ${n > 1 ? 'are' : 'is'} at war with you now. See where they come.`, go: 'world:map', at: 0, of: 1, hot: true, tag: 'League' } : null;
}
// Help comes for a place you besiege
export function relief_line(c) {
  if (!c.full) return null;
  for (const q of c._list()) {
    const a = q.siege?.by === 'you' && q.siege.relief?.army && c.armies.get(q.siege.relief.army);
    if (!a) continue;
    const K = a.seen ? known(c, a) : null,
      own = c.armies.get(q.siege.army);
    return {
      id: 'relief:' + q.id,
      text: `Help for ${q.name} is on the way${K?.n ? `: ${K.sure ? '' : 'about '}${men(K.sure ? K.n : about(K.n))}, ${when(c.eta(a))}` : ''}. Storm now, meet them, or go home.`,
      go: own ? 'army:' + own.id : 'place:' + q.id,
      p: q.p,
      ...{ at: 0, of: 1, hot: true, tag: 'War' },
    };
  }
  return null;
}
// A king gathers men against you and the camp has been seen (ops.js sign): until they set out
export function gather_line(c) {
  if (!c.full) return null;
  for (const o of c.ops?.values?.() || c.ops || []) {
    const S = !o.result && o.by !== 'you' && o.stage === 'gather' && c.places.get(o.to)?.owner === 'you' && o.signs?.[1];
    if (S) return { id: 'gather:' + o.id, text: `${S.text} They may come for you: look at your guards.`, go: 'kingdom:cities', p: null, at: 0, of: 1, hot: true, tag: 'War' };
  }
  return null;
}
// Enemies you can see stand in your land and go for no place of yours yet (a landing that marches past)
export function land_line(c) {
  if (!c.full) return null;
  const own = mine(c).filter((q) => q.kind !== 'site');
  let best = null;
  for (const a of c.armies.values()) {
    if (a.owner === 'you' || !a.seen || a.sea || a.fight || !c.lords.has(a.owner) || !at_war(c, 'you', a.owner)) continue;
    for (const q of own) {
      const d = dist(a.p, q.p);
      if (d < IN_LAND && (!best || d < best.d)) best = { a, q, d };
    }
  }
  if (!best) return null;
  const { a, q } = best,
    K = known(c, a);
  return { id: 'war:in:' + a.id, text: `${who(c, a.owner)} ${c.lords.has(a.owner) ? 'has' : 'have'} ${K.sure ? '' : 'about '}${men(K.sure ? K.n : Math.max(5, about(K.n)))} in your land near ${q.name}.`, go: 'army:send:' + q.id, p: a.p, at: 0, of: 1, hot: true, tag: 'War' };
}
// All of them in their order: a danger goes before a chance (war_line "X is weak: take it")
export const alarm_line = (c) => great_line(c) || league_line(c) || march_line(c) || relief_line(c) || gather_line(c) || land_line(c);
// The World Net wants five cities of a kind, and a city takes hours: the nearest one is named from the first day of the age, one day in three.
// When the work stands still for want of it, two days in three.
function net_line(c) {
  const N = net_view(c);
  if (!N?.next) return null;
  const still = c.projects?.you?.id === 'mindnet' && !c.projects.you.spots[c.projects.you.step];
  if (still ? c.day % 3 === 2 : c.day % 3 !== 0) return null;
  const x = N.next;
  return { id: 'net', text: `${still ? 'The World Net stands still' : 'The World Net'}: ${N.ready} of ${N.of} cities. ${x.name} ${x.text}.`, go: x.go, p: null, at: 0, of: 1, hot: false, tag: 'Age' };
}
// A key invention has opened the huge project of the age and nobody has begun it: for two days it stands before the smaller aims
export function project_line(c) {
  const A = c.full && c.research && AGE[c.age_of('you') - 1],
    R = c.research;
  if (!A?.project) return null;
  const net = net_line(c);
  if (net) return net;
  if (c.projects?.you?.id === A.project.id || !A.keys.includes(R.last) || c.t - (R.last_t ?? -1e9) > 2 * Defs.CITY.day) return null;
  const X = A.techs.find((x) => x.id === R.last);
  return { id: 'project', text: `${X?.name || 'A key invention'} is known now: you can begin ${A.project.name}.`, go: 'project', p: null, at: 0, of: 1, hot: false, tag: 'Age' };
}
export function hands_line(c) {
  if (!c.full) return null;
  for (const q of mine(c)) {
    const men = count(q.garrison);
    if (q.kind === 'site' || q.siege || men < 12 || men < q.people * 0.6) continue;
    const empty = (q.jobs || []).reduce((n, j) => n + Math.max(0, Math.min(j.max, q.want?.[j.id] ?? j.max) - j.n), 0);
    if (empty < (men > q.people ? 1 : 5) || men - guard_need(c, q).want < 3) continue;
    return { id: 'hands:' + q.id, text: `${q.name} has ${n_many(men, 'soldier', 'soldiers')} and only ${Math.floor(q.people)} people to work. Let some soldiers go.`, go: `army:raise:${q.id}:less`, at: 0, of: 1, hot: true, tag: 'Work' };
  }
  return null;
}
// From the fifth crown on, or in the last age: the nearest capital that is missing. One that is yours already and only needs calm goes first.
export function crown_line(c) {
  if (!c.full || !seat(c)) return null;
  const K = crowns(c);
  if (K.have >= K.of || (K.have < 5 && c.age < 7)) return null;
  const home = seat(c),
    L = K.rows
      .filter((r) => !r.how)
      .map((r) => ({ r, q: place(c, r.id) }))
      .filter((x) => x.q),
    calm = L.filter((x) => x.r.calm > 0).sort((a, b) => b.r.calm - a.r.calm)[0],
    x = calm || L.filter((x) => x.q.owner !== 'you').sort((a, b) => dist(a.q.p, home.p) - dist(b.q.p, home.p))[0];
  if (!x) return null;
  return {
    id: 'crown:' + x.r.id,
    text: `${K.have} of ${K.of} crowns: next ${x.q.name}${calm ? `, calm ${x.r.calm} of 60` : ''}`,
    go: (calm ? 'place:' : 'plan:') + x.q.id,
    p: x.q.p,
    ...{ at: 0, of: 1, hot: false },
  };
}
export function war_line(c) {
  if (!c.full || !seat(c)) return null;
  const foes = [...c.lords.values()].filter((l) => l.alive && at_war(c, 'you', l.id));
  if (!foes.length) return null;
  const own = mine(c),
    ids = new Set(foes.map((l) => l.id)),
    home = seat(c);
  // two thirds of those who sit in your places, and every army that has nothing to do
  let free = own.reduce((n, q) => n + (q.kind === 'site' || q.siege ? 0 : Math.floor((count(q.garrison) * 2) / 3)), 0);
  for (const a of c.armies.values()) if (a.owner === 'you' && !a.fight && !a.sea && [undefined, 'camp', 'home'].includes(a.order?.do)) free += count(a.units);
  let best = null;
  for (const q of c._list()) {
    if (!ids.has(q.owner) || q.siege || !known_place(c, q.id) || op_at(c, q.id) || !own.some((o) => dist(o.p, q.p) < NEAR)) continue;
    const K = known(c, q);
    if (!K.lvl) continue; // nobody has looked: nothing is promised
    const need = Math.max(8, K.n * (q.kind === 'castle' || q.kind === 'capital' || q.kind === 'home' ? WALLS : OPEN)),
      v = free / need - dist(q.p, home.p) / 1000;
    if (free >= need && (!best || v > best.v)) best = { q, K, v };
  }
  if (best)
    return {
      id: 'war:weak:' + best.q.id,
      text: `${best.q.name} is weak now: ${best.K.n ? (best.K.sure ? '' : 'about ') + men(best.K.sure ? best.K.n : about(best.K.n)) : 'nobody'} there. Take it.`,
      go: 'plan:' + best.q.id,
      p: best.q.p,
      ...{ at: 0, of: 1, hot: false, tag: 'War' },
    };
  const l = foes.reduce((a, b) => (strength(c, b.id) > strength(c, a.id) ? b : a));
  if (strength(c, l.id) <= strength(c, 'you') || !can_raise(c, home)) return null;
  return {
    id: 'war:raise:' + l.id,
    text: `${cap(c.who(l.id))} has more soldiers than you, and you are at war. Raise some.`,
    go: 'army:raise:' + home.id,
    p: null,
    ...{ at: 0, of: 1, hot: false, tag: 'War' },
  };
}

//   renew_line(c)   much of the capital is from an older age, the castle with it, and some of it can be paid now: houses change by themselves, the rest waits for a word
export function renew_line(c) {
  const pl = c.full && seat(c);
  if (!pl || !(c.age_of('you') > 1) || pl.siege || pl.modern?.length) return null;
  const o = old_buildings(c, pl),
    n = o.n,
    forts = (o.kinds.wall || 0) + (o.kinds.keep || 0);
  let all = 0;
  for (const q of c.land.pieces.values()) if (q.place === pl.id && !q.dead && q.kind !== 'trap' && q.sub !== 'house') all++;
  if (n < 5 || (n < all * 0.25 && forts < 8)) return null;
  const P = old_price(c, pl);
  if (!P.can) return null;
  return {
    id: 'renew',
    text: `${forts > n / 2 ? `The walls of ${pl.name} are` : `Much of ${pl.name} is`} from an older age. Make all new: ${Math.round(P.cost.gold).toLocaleString('en-US')} gold`,
    n,
    go: 'kingdom:cities:old:' + pl.id,
    p: null,
    at: 0,
    of: 1,
    hot: false,
  };
}
const SOON = [2.5, 4], // days of gold left: from here on it is said, up to there it stays
  KEEP = { wood: 100, stone: 100, iron: 40 }; // so much is never offered for sale
export function gold_line(c, on = false) {
  const h = seat(c);
  if (!c.full || h?.owner !== 'you' || h.siege) return null;
  let f = gold_flow(c);
  if (f < 0) f = gold_now(c); // right after an order the old number would say it once more
  const have = h.store.gold;
  if (f > -0.5 || have / -f >= SOON[+on]) return null;
  const say = (id, text, go) => ({ id: 'gold:' + id, text: `${have < 1 ? 'The gold is gone' : 'Gold runs out'}: ${text}.`, go, p: null, at: 0, of: 1, hot: true, tag: 'Gold' }),
    market = stands(c, h).n.market;
  if (market) {
    // enough for three days, in fifties
    let best = null;
    for (const g in KEEP) {
      const p = sell_price(c, g),
        n = Math.floor(Math.min(h.store[g] - KEEP[g], sales_left(c) / p, Math.ceil((-f * 3) / p / 50) * 50) / 50) * 50,
        gold = Math.floor(n * p);
      if (n > 0 && gold >= 5 && (!best || gold > best.gold)) best = { g, n, gold };
    }
    if (best) return say('sell', `sell ${best.n} ${best.g} for ${best.gold}`, 'world:trade');
  }
  const H = send_home(c, -f);
  if (H) {
    // the page lets them go in one place: the one with most of them
    const by = new Map();
    for (const x of H.L) by.set(x.pl, (by.get(x.pl) || 0) + x.n);
    const [pl, n] = [...by].reduce((a, b) => (b[1] > a[1] ? b : a));
    return say('men', `let ${n_many(n, 'soldier', 'soldiers')} go in ${pl.name}`, `army:raise:${pl.id}:less`);
  }
  if (!market) return say('market', 'build a market', 'build:work:market');
  return say('why', 'see where it goes', 'why:gold:' + h.id);
}

// the gate to the next age is open: it stands there until you go through
export function gate_line(c) {
  if (!c.full || !age_door(c).ok) return null;
  return { id: 'gate', text: `${AGE[c.age_of('you')].name} can begin. Look at it, and choose who rules`, go: 'jump', p: null, at: 0, of: 1, hot: true, tag: 'New age' };
}
export const rest_line = (c) => ({ id: 'rest', text: `See what ${seat(c)?.name || 'your city'} needs most`, go: 'build', p: null, at: 0, of: 1, hot: false });
