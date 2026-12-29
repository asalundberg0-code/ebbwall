// Wars: why they start, how they stand, how they end; kings who kneel, their oaths, and the league against the strongest. Contract: docs/full/power.md 6, 7.4, 14.4.
//   war_start(c, a, b, {key, text})     a goes to war with b. No key: the best reason there is; kings are never without one, you may be (key 'none')
//   war_of(c, a, b)  at_war(c, a, b)
//   causes(c, a, b)                     every reason a has now, best first: [{key, text}]. war_reason = the first or null. For the brain and for "is this fair?"
//   score_for(c, w, id)                 -100..100 seen by id
//   terms_score(c, w, from, to, terms)  {n, rows}: would `to` agree? over 0 = yes. terms: give and want as in a deal, or
//                                       {places:[ids], gold, goods, tribute:{gold,days}, vassal:id, prisoners:1}. Whose a place is says who gives it; gold over 0 is paid by `to`
//   vassals_of(c, id)  over_of(c, id)  on_call(c, id)  may_swallow(c, by, to)  league_of(c)
// One side of a war has always one member only, so a member of the other side can make peace alone. Kings decide here about peace and kneeling, never about starting.
// w = { id, a:[ids], b:[ids], t, why:{key,text}, aim:{a,b}, score: over 0 for a, last, fights, taken:[{place,from,to,t}], over:'', terms: null | an open offer to kneel {by,to,t,until},
//       had:{id: land at the start}, ask:{'id|foe': when he thinks of peace again} }
import { onward_step } from '../onward.js';
import { Defs } from '../defs.js';
import { house, n_many } from '../leaf.js';
import { count } from '../city.js';
import { KEYS } from '../goods_table.js';
import { cost_of_age } from '../eras.js';
import { hard } from '../difficulty.js';
import { on_slot, on_event, power_event } from '../slots.js';
import { ask_player, add_ask } from '../decide.js';
import { crowns, sundering } from './turn.js';
import { KINGDOMS, KINGDOM_IDS, kingdom_of, say_line } from './kingdoms.js';
import { places_of, seat_of, strength, weight_of } from './realms.js';
import { proof_of } from './spies.js';
import { allies, alone, fear_of, feel_add2, hand, hand_over, rel, worth } from './relations.js';

const DAY = Defs.CITY.day,
  KEEP = 12, // wars that are over
  LONG = 6, // days
  OFFER = 3, // days an offer to kneel stands
  GREAT = 0.15, // part of all his soldiers that falls in a great fight
  CALM = { oath: 55, land: 55, spare: 65, end: 35 },
  STAY = { land: 1 / 3, spare: 1 / 2, end: 1 / 3 }, // of his men take your pay and hold the places
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why });

const holder = (c, id) => (id === 'you' ? c.you : c.lords.get(id));
const alive = (c, id) => id === 'you' || !!c.lords.get(id)?.alive;
const everyone = (c) => ['you', ...c.lords.keys()];
const met = (c, id) => id === 'you' || !!rel(c, 'you', id).met;
const name = (c, id) => (id === 'you' ? 'you' : c.who(id));
const Name = (c, id) => (id === 'you' ? 'You' : c.who(id));
const age = (c, id) => c.age_of(id);
const real = (c, id) => places_of(c, id).filter((q) => q.kind !== 'site');
const land_of = (c, id) => places_of(c, id).reduce((n, q) => n + weight_of(q), 0);
const running = (c) => c.wars.filter((w) => !w.over);
const side = (w, id) => (w.a.includes(id) ? 'a' : w.b.includes(id) ? 'b' : '');
const other = (w, id) => w[side(w, id) === 'a' ? 'b' : 'a'];
const wars_of = (c, id) => running(c).filter((w) => side(w, id));

// ---------------------------------------------------------------- who fights whom
export const war_of = (c, a, b) =>
  c.wars?.find((w) => !w.over && ((w.a.includes(a) && w.b.includes(b)) || (w.a.includes(b) && w.b.includes(a)))) || null;
export const at_war = (c, a, b) => !!war_of(c, a, b);
// who joins later has a count of his own, w.own: what the others won or lost before him is not his
export const score_for = (c, w, id) => w.own?.[id] ?? (side(w, id) === 'b' ? -w.score : w.score);
const purse = (c, id) => (id === 'you' ? seat_of(c, 'you')?.store.gold : c.lords.get(id).gold) || 0;

// ---------------------------------------------------------------- oaths
export const over_of = (c, id) => (holder(c, id)?.state === 'vassal' ? holder(c, id).over : '');
export const vassals_of = (c, id) => [...c.lords.keys()].filter((o) => alive(c, o) && over_of(c, o) === id);
// strength a vassal sends when he is called
export const on_call = (c, id) => (over_of(c, id) ? strength(c, id) * 0.25 : 0);
const set_free = (c, id) => Object.assign(holder(c, id), { state: 'free', over: '' });
// Kings beaten by kings bend the knee first. One crown an age may be swallowed for good, none in the first.
export function may_swallow(c, by, to) {
  if (by === 'you' || to === 'you') return true;
  const n = age(c, by);
  return n > 1 && !!c.lords.get(to)?.knelt && ![...c.lords.values()].some((l) => l.ate === n);
}

// ---------------------------------------------------------------- reasons
export const WHY = {
  land: 'Close borders',
  good: 'A good they lack',
  revenge: 'Old blood',
  oath: 'A friend called',
  ring: 'Help for a surrounded capital',
  betray: 'A broken friendship',
  fear: 'Fear of the strongest',
  faith_broken: 'A broken word',
  heir: 'A claim through marriage',
  free: 'No more oath',
  crisis: 'The trouble of these days',
  great: 'The great war of this age',
  none: 'For no reason',
};
export function causes(c, a, b) {
  const L = [],
    r = rel(c, a, b),
    put = (key, text) => L.push({ key, text }),
    bad = (k) => -(r.rows[k]?.n || 0),
    mine = real(c, a),
    his = places_of(c, b),
    folk = a === 'you' ? c.me : a;
  if (over_of(c, a) === b) put('free', 'Wants to be free again');
  const friend = allies(c, a).find((o) => o !== b && at_war(c, b, o));
  if (friend) put('oath', `Swore to help ${name(c, friend)}`);
  if (a === 'you' && proof_of(c, b, 'fire')) put('revenge', 'Their agents set fires here');
  if (bad('word') >= 10) put('faith_broken', 'A word was broken');
  if (a === 'you' && kingdom_of(c, 'you').near[0] === b && his.some((q) => q.kind !== 'site')) put('revenge', 'The stolen crown');
  else if (his.some((q) => q.kind !== 'site' && q.folk_of === folk)) put('revenge', 'Wants the old land back');
  else if (bad('took') + bad('raid') + bad('blood') >= 15) put('revenge', 'Blood was spilled');
  if (fear_of(c, a, b) > 45) put('fear', `${Name(c, b)} ${b === 'you' ? 'grow' : 'grows'} too strong`);
  const good = lacking(c, a, b);
  if (good) put('good', `Needs ${KEYS[good].name.toLowerCase()}`);
  let near = 0;
  for (const q of his) if (q.kind !== 'site' && mine.some((p) => dist(p.p, q.p) < 90)) near++;
  if (near >= 2 || (a !== 'you' && r.feel < 0 && KINGDOMS[a].near.includes(b === 'you' ? c.me : b))) put('land', 'A quarrel over the border');
  return L;
}
export const war_reason = (c, a, b) => causes(c, a, b)[0] || null;
// a key good that b digs and a has not. You have this reason only when he will not sell to you.
const digs = (q, g) => q.good === g || !!q.deposit?.includes?.(g);
function lacking(c, a, b) {
  if (rel(c, a, b).pact.trade > c.t || (a === 'you' && !(rel(c, b, a).embargo > c.t))) return '';
  for (const g in KEYS) if (KEYS[g].age <= age(c, a) && places_of(c, b).some((q) => digs(q, g)) && !places_of(c, a).some((q) => digs(q, g))) return g;
  return '';
}
function aim_of(c, a, b, key) {
  if (a === 'you') return { kind: 'open', places: [], text: 'What you make of it' };
  if (key === 'free') return { kind: 'free', places: [], text: 'To owe nobody anything' };
  if (key === 'fear' || key === 'oath' || key === 'crisis' || key === 'great') return { kind: 'weaken', places: [], text: 'To make them smaller' };
  const at = seat_of(c, a)?.p,
    good = key === 'good' && lacking(c, a, b),
    seat = seat_of(c, b),
    worth = (q) => (q.folk_of === a ? -300 : 0) + (good && digs(q, good) ? -600 : 0) + (at ? dist(q.p, at) : 0),
    L = places_of(c, b)
      .filter((q) => q !== seat && (q.kind !== 'site' || (good && digs(q, good))))
      .sort((x, y) => worth(x) - worth(y) || (x.id < y.id ? -1 : 1))
      .slice(0, 3);
  if (!L.length && seat) L.push(seat);
  return { kind: 'take', places: L.map((q) => q.id), text: good ? `To have ${KEYS[good].name.toLowerCase()}` : 'To move the border' };
}

// ---------------------------------------------------------------- a war begins
export function war_start(c, a, b, why = {}) {
  const old = war_of(c, a, b);
  if (old || !c.full || a === b || !holder(c, a) || !holder(c, b) || !alive(c, a) || !alive(c, b)) return old;
  let reason = Object.hasOwn(WHY, why?.key || '') ? { key: why.key, text: why.text || WHY[why.key] } : war_reason(c, a, b);
  reason ||= a === 'you' ? { key: 'none', text: WHY.none } : { key: 'land', text: 'A quarrel over the border' };
  if (over_of(c, a) === b) set_free(c, a);
  if (over_of(c, b) === a) set_free(c, b);
  // beside a friend who fights him already, if he stands alone
  const L = league_of(c),
    friend = (o) => allies(c, a).includes(o) || over_of(c, a) === o || over_of(c, o) === a || (L && L.members.includes(a) && L.members.includes(o));
  let w = running(c).find((x) => {
    const s = side(x, b);
    return s && x[s].length === 1 && other(x, b).some(friend);
  });
  const joined = !!w;
  if (w) {
    other(w, b).push(a);
    (w.own ||= {})[a] = 0;
  } else {
    w = {
      id: c.next++,
      a: [a],
      b: [b],
      t: c.t,
      why: reason,
      aim: { a: aim_of(c, a, b, reason.key), b: { kind: 'hold', places: [], text: 'To keep what is theirs' } },
      score: 0,
      last: c.t,
      fights: 0,
      taken: [],
      over: '',
      terms: null,
      had: { [b]: land_of(c, b) },
      ask: {},
    };
    c.wars.push(w);
    for (let i = 0; c.wars.filter((x) => x.over).length > KEEP; i++) if (c.wars[i].over) c.wars.splice(i--, 1);
  }
  w.had[a] = land_of(c, a);
  for (const [x, y] of [
    [a, b],
    [b, a],
  ])
    w.ask[x + '|' + y] = c.t + (3 + 2 * (kingdom_of(c, x).n?.pride ?? 0.5)) * DAY;
  if (b === 'you') c.tell('war', `${c.who(a)} is at war with you. ${reason.text}. "${say_line(c, a, 'war')}"`, null, 'bad');
  else if (a === 'you') c.tell('war', `You are at war with ${c.who(b)}.`, null, '', 1);
  else if (met(c, a) && met(c, b)) c.tell('war', `${c.who(a)} is at war with ${c.who(b)}. ${reason.text}.`, null, '');
  power_event(c, { kind: 'war', by: a, to: b, n: w.id, x: { key: reason.key, text: reason.text, joined } });
  if (reason.key !== 'free') followers(c, a, b);
  return w;
}
// Who swore an oath fights the wars of his lord, and a lord stands before those who swore to him.
function followers(c, a, b) {
  for (const [lord, foe] of [
    [a, b],
    [b, a],
  ])
    for (const v of vassals_of(c, lord))
      if (v !== foe && over_of(c, foe) !== lord) war_start(c, v, foe, { key: 'oath', text: `Fights for ${name(c, lord)}` });
  const lord = over_of(c, b);
  if (!lord || lord === a || at_war(c, lord, a) || !alive(c, lord)) return;
  if (lord !== 'you') return void war_start(c, lord, a, { key: 'oath', text: `Protects ${name(c, b)}` });
  if (a === 'you') return;
  // answered in relations.js, like any other promise
  const asked = ask_player(c, {
    kind: 'oath',
    lord: b,
    size: 3,
    text: `${c.who(a)} attacks ${c.who(b)}, who kneels to you and asks for help.`,
    x: { friend: b, foe: a },
    options: [
      { id: 'yes', text: 'Protect them', help: `War with ${c.who(a)}. Your word is worth more: +6.` },
      { id: 'no', text: 'Stay at home', help: 'Your word is worth less: -15.' },
    ],
  });
  if (!asked) alone(c, a, b); // no letter has room
}

// ---------------------------------------------------------------- a war ends
// x and y fight no more. He of the two who does not stand alone leaves, the others go on.
function part(c, w, x, y, how) {
  const leaves = other(w, x).length > 1 ? y : x,
    s = side(w, leaves);
  if (w[s].length > 1) w[s] = w[s].filter((id) => id !== leaves);
  else close(c, w, how);
  if (w.terms && [w.terms.by, w.terms.to].includes(leaves)) w.terms = null;
}
function close(c, w, how) {
  w.over = how;
  w.ended = c.t;
  w.terms = null;
  w.ask = {};
}
const make_peace = (c, x, y, days = 6, more = {}) =>
  at_war(c, x, y) && power_event(c, { kind: 'peace', by: x, to: y, n: days, x: { truce: days, ...more } });

// The great war of this age between you and your sworn enemy is under way (great.js)
export const great_with = (c, x, y) => c.brain?.great?.stage === 'on' && (x === 'you' || y === 'you') && [x, y].includes(c.brain.great.who);

// ---------------------------------------------------------------- would he agree?
const PLACE = { village: 8, site: 6, castle: 22, ruin: 8 };
const strong = (c, id) => Math.max(5, strength(c, id));
const might = (c, a, b) => clamp(18 * Math.log2(strong(c, a) / strong(c, b)), -36, 36);
// m: how much stronger `from` is, for who asks many times in a row
export function terms_score(c, w, from, to, terms = {}, m = might(c, from, to)) {
  if (!w || !side(w, from) || !side(w, to)) return { n: 0, rows: [] };
  terms ||= {};
  const rows = [],
    put = (text, n) => (n = Math.round(n)) && rows.push({ text, n }),
    pride = kingdom_of(c, to).n?.pride ?? 0.5,
    s = score_for(c, w, to),
    kneels = terms.vassal === from, // then how strong he stands is no reason to go on: he gets it all
    gold = 5 / (100 * cost_of_age(age(c, to))),
    seat = seat_of(c, to);
  // Peace has its price for whoever broke his word to him: the first gold or land goes to make that good. A beaten king no longer asks for it.
  const wrong = w.wrong?.[to + '|' + from] || 0,
    price = kneels ? 0 : (wrong ? 6 + 6 * wrong : from === 'you' && w.why?.key === 'none' && side(w, from) === 'a' ? 5 : 0) * clamp(1 + s / 60),
    hate = kneels ? 0 : house.hate(c, from), // on his knees he is no danger any more: that way out stays open
    no = hate ? `Nobody makes peace with whoever used the great bomb, ${n_many(house.hate_days(c, from), 'day')} more.` : wrong && !kneels && s > 15 && c.t - w.t < 6 * DAY ? `${Name(c, to)} is winning, and does not talk to somebody who broke his word.` : '';
  put('Used the great bomb', hate);
  if (!kneels || s < 0) put(s < 0 ? 'They are losing this war' : 'They are winning this war', -s * 0.6);
  put('Tired of war', (c.weary?.[to] || 0) * 0.5);
  if (!kneels || m > 0) put(m > 0 ? 'You are stronger' : 'You are weaker', m);
  put('Too proud to give in', -12 * pride);
  if (seat?.siege && [from, ...w[side(w, from)]].includes(seat.siege.by)) put('Their capital is under siege', 35);
  put('This war drags on', clamp(2 * ((c.t - w.t) / DAY - LONG), 0, 30));
  const L = league_of(c);
  if (L && L.against === from && L.members.includes(to)) put('Swore an oath to the league', -20);
  if (great_with(c, from, to) && !kneels) put('This war is to be fought to its end', -80); // great.js ends it
  if (from === 'you' && w.why?.key === 'fear' && L?.members.includes(to) && !kneels)
    put('They have only just set out', -60 * clamp(3 - (c.t - w.t) / DAY, 0, 1)); // nobody swears an oath, and goes home the same evening
  if (from === 'you' && crowns(c).have >= 6) put('Nearly all crowns are yours', 20);
  const free = rows.reduce((n, r) => n + r.n, 0) + price;
  if (price && free > 0)
    put(
      wrong > 1
        ? `You broke your word ${wrong} times: pay for it, in gold or land`
        : wrong
          ? 'You broke your word: pay for it, in gold or land'
          : 'You began this war without a reason',
      -free,
    );
  const list = new Set([...(Array.isArray(terms.places) ? terms.places : []), terms.give?.place, terms.want?.place]);
  for (const id of list) {
    const q = id && c.places.get(id);
    if (!q) continue;
    const v = PLACE[q.kind] || 60;
    if (q.owner === to) put(`You ask for ${q.name}`, -v);
    else if (q.owner === from) put(`You give ${q.name}`, v);
  }
  const money = +terms.gold || (terms.want?.gold || 0) - (terms.give?.gold || 0);
  put(money > 0 ? `You ask for ${Math.round(money)} gold` : `You give ${Math.round(-money)} gold`, -money * gold);
  // nobody believes in more than you have
  const pay = Math.max((+terms.tribute?.gold || 0) * clamp(+terms.tribute?.days || 6, 1, 12), -purse(c, from));
  put(pay > 0 ? 'You ask for gold every day' : 'You give gold every day', -pay * gold);
  for (const g in terms.want?.goods || terms.goods || {})
    put(`You ask for ${KEYS[g]?.name.toLowerCase() || g}`, -(+(terms.want?.goods || terms.goods)[g] || 0) * worth(c, to, g) * gold);
  for (const g in terms.give?.goods || {}) put(`You give ${KEYS[g]?.name.toLowerCase() || g}`, (+terms.give.goods[g] || 0) * worth(c, to, g) * gold);
  put('You ask for soldiers', -(terms.want?.men || 0) * 0.5);
  put('You give soldiers', (terms.give?.men || 0) * 0.5);
  if (terms.vassal === to) put('To kneel is hard', -60 * pride);
  else if (kneels) put('You kneel', 60 * pride);
  if (terms.prisoners) {
    const held = (x) => (x === 'you' ? 0 : count(c.prisoners.find((P) => P.lord === x)?.units || {}));
    put('Their men come home', clamp(held(to) * 0.5, 0, 15));
    put('You want your men back', -clamp(held(from) * 0.5, 0, 15));
  }
  rows.sort((x, y) => Math.abs(y.n) - Math.abs(x.n));
  return { n: rows.reduce((n, r) => n + r.n, 0), rows, no };
}

// ---------------------------------------------------------------- a king thinks about peace
// From much for him to much for the other: the first that he likes and that the other should like too.
function think(c, id, w, foe) {
  if (great_with(c, id, foe)) return; // great.js ends it
  const key = id + '|' + foe;
  // who is losing against you does not wait for the day he had set himself
  const early = foe === 'you' && !w.early?.[id] && c.t - w.t > DAY && score_for(c, w, id) <= -30;
  if (c.t < (w.ask[key] ?? 0) && !early) return;
  if (early) (w.early ||= {})[id] = 1;
  w.ask[key] = c.t + (foe === 'you' ? 3 : 0.5) * DAY;
  const lord = over_of(c, id);
  if (lord && at_war(c, lord, foe)) return; // his lord decides
  const m = might(c, id, foe),
    likes = (give, want) => {
      const t = terms_score(c, w, foe, id, { give: want, want: give }, -m);
      return t.n > 0 && !t.no;
    };
  if (terms_score(c, w, foe, id, {}, -m).n < -45) return;
  const five = (n) => Math.floor(n / 5) * 5,
    near = (x, y, kind) => {
      // a place of x that y would like
      const at = seat_of(c, y),
        seat = seat_of(c, x),
        L = places_of(c, x).filter((q) => q.kind === kind && q !== seat && !q.siege);
      return at ? L.sort((p, q) => dist(p.p, at.p) - dist(q.p, at.p) || (p.id < q.id ? -1 : 1))[0]?.id || '' : '';
    },
    s = score_for(c, w, id),
    his = { gold: five(purse(c, foe) * 0.4), v: near(foe, id, 'village'), k: near(foe, id, 'castle') },
    mine = { gold: five(purse(c, id) * 0.6), v: near(id, foe, 'village'), k: near(id, foe, 'castle') };
  const tries = [];
  if (s >= 60 && his.k) tries.push([{}, { place: his.k }]);
  if (s >= 25) tries.push([{}, { place: his.v, gold: his.gold }], [{}, { place: his.v }], [{}, { gold: his.gold }]);
  tries.push([{}, {}]);
  if (s < 25) tries.push([{ gold: mine.gold }, {}]);
  if (s <= -20) tries.push([{ place: mine.v }, {}], [{ place: mine.v, gold: mine.gold }, {}]);
  if (s <= -60 && mine.k) tries.push([{ place: mine.k }, {}]);
  const ask = ([give, want]) => c.do({ do: 'deal', by: id, to: foe, kind: 'peace', give, want, days: s < 0 ? 10 : 6 }).ok;
  for (const t of tries) if (likes(...t) && terms_score(c, w, id, foe, { give: t[0], want: t[1] }, m).n > 0 && ask(t)) return;
  // what you would say he cannot know: he writes the best he can bear
  if (foe === 'you') for (const t of tries.reverse()) if (likes(...t) && ask(t)) return;
}

// ---------------------------------------------------------------- a king kneels
// Is he beaten by foe? The proud and the brave hold out longer.
export function beaten(c, w, id, foe) {
  const l = c.lords.get(id),
    n = KINGDOMS[id].n,
    seat = seat_of(c, id),
    land = land_of(c, id),
    late = foe === 'you' && crowns(c).have >= 6 ? 0.15 : 0;
  if (over_of(c, id)) return false;
  // only to one who has the better of him: not to a dwarf who is at war with him as well
  const pressed = score_for(c, w, id) < 0 || strength(c, foe) > strength(c, id);
  if (pressed && land < 0.1 * (l.best || 0) && seat?.id !== id) return true;
  if (pressed && foe !== 'you' && real(c, id).length <= 1 && !may_swallow(c, foe, id)) return true;
  return (
    score_for(c, w, id) <= -50 &&
    (!!seat?.siege || land <= (w.had[id] || 0) / 2) &&
    strength(c, id) < (0.35 + late - 0.12 * clamp(n.courage + n.pride - 1, -1, 1)) * strength(c, foe)
  );
}
function offer(c, w, id, foe) {
  if (w.terms || c.t < (w.wait || 0)) return;
  if (foe !== 'you') return kneel(c, id, foe, may_swallow(c, foe, id) ? 'land' : 'oath');
  w.terms = { by: id, to: 'you', t: c.t, until: c.t + OFFER * DAY };
  c.tell('yield', `${c.who(id)} gives up and asks for your terms. "${say_line(c, id, 'yield')}"`, seat_of(c, id)?.p || null, 'good');
  ask_yield(c, w, id);
}
function ask_yield(c, w, id) {
  w.terms.asked = ask_player(c, {
    kind: 'yield',
    lord: id,
    size: 3,
    text: `${c.who(id)} gives up and asks for your terms.`,
    x: { war: w.id },
    options: [
      { id: 'oath', text: PICKS.oath.name, help: PICKS.oath.help, cmd: { do: 'yield', to: id, pick: 'oath' } },
      { id: 'spare', text: PICKS.spare.name, help: PICKS.spare.help, cmd: { do: 'yield', to: id, pick: 'spare' } },
      { id: 'no', text: 'Fight on', help: 'They will not ask again for two days.' },
    ],
  });
}
const offer_of = (c, id) => running(c).find((w) => w.terms?.by === id && w.terms.to === 'you' && w.terms.until > c.t);
const refuse = (c, w) => {
  w.terms = null;
  w.wait = c.t + 2 * DAY;
};
add_ask('yield', {
  never: true,
  answer(c, q, o) {
    const w = o.id === 'no' && offer_of(c, q.lord);
    if (w) refuse(c, w);
  },
  late() {}, // the offer stands on his page until its days are over
  gone: (c, q) => !offer_of(c, q.lord),
});
// What you can make of a king who kneels. The page of the kings shows all four, the letter the two kindest.
export const PICKS = {
  oath: { name: 'Take their oath', help: 'They pay a fifth of their gold and fight beside you. They may rise again.' },
  land: { name: 'Take the land', help: 'Everything they own is yours. They go into exile, and may come back for it.' },
  spare: { name: 'Let them rule for you', help: 'All is yours, and they serve you. Skilled, but not very loyal.' },
  end: { name: 'Prison', help: 'They never come back. Everybody likes you less, their friends most of all.' },
};
export function kneel(c, id, to, pick) {
  const l = c.lords.get(id),
    foes = wars_of(c, id).flatMap((w) => other(w, id)),
    friends = everyone(c).filter((o) => o !== id && o !== to && rel(c, o, id).feel >= 25),
    x = { pick };
  if (pick === 'oath') {
    for (const o of new Set(foes)) make_peace(c, id, o, o === to ? 12 : 6, { told: o === to });
    for (const v of vassals_of(c, id)) set_free(c, v);
    Object.assign(l, { state: 'vassal', over: to, knelt: 1, goal: null });
  } else {
    const all = places_of(c, id),
      seat = seat_of(c, id),
      men = new Map(all.map((q) => [q, { ...q.garrison }]));
    all.sort((p, q) => (p === seat) - (q === seat)); // the capital last, or the court would move from place to place
    quietly(c, () => {
      for (const q of all) {
        hand_over(c, q.id, to);
        if (q.kind === 'site') continue;
        q.calm = CALM[pick];
        for (const k in men.get(q)) {
          const n = Math.ceil(men.get(q)[k] * STAY[pick]);
          if (n > 0) q.garrison[k] = (q.garrison[k] || 0) + n;
        }
      }
    });
    if (pick === 'spare') Object.assign(l, { state: 'governor', over: to, loyal: 45, skill: 7 + Math.floor(c.rnd() * 3) });
    if (pick === 'end') {
      l.state = 'prison';
      for (const o of c.lords.keys())
        if (o !== id && o !== to) feel_add2(c, o, to, 'cruel', 'Locks up a king who knelt', friends.includes(o) ? -30 : -15);
    }
    if (pick === 'land' && c.rnd() < 0.35) {
      x.angry = 1; // nemesis.js may make more of it
      for (const q of all) if (q.kind !== 'site') q.calm -= 15;
    }
    if (to !== 'you') c.lords.get(to).ate = age(c, to);
  }
  if (to === 'you') {
    const text = {
      oath: 'kneels. A fifth of the gold is yours, and the soldiers fight beside you',
      land: `goes into exile. All the land is yours${x.angry ? ', but people there whisper the old name' : ''}`,
      spare: 'rules on in your name and joins your council',
      end: 'goes to prison. The other kings are shocked',
    }[pick];
    c.tell('peace', `${c.who(id)} ${text}.`, null, 'good', 3); // the greatest moment: never a small line
  }
  power_event(c, { kind: 'yielded', by: id, to, n: 0, x });
}
// The eighth crown is yours: every king who has not sworn to you lays down arms, his places are yours, and he serves you. Answers their names; whoever calls it says it in one sentence.
export function lay_down(c) {
  const L = [...c.lords.keys()].filter((id) => alive(c, id) && over_of(c, id) !== 'you');
  quietly(c, () => {
    for (const id of L) if (alive(c, id)) kneel(c, id, 'you', 'spare');
  });
  return L.map((id) => c.lords.get(id).name);
}
// Twenty places in one moment are one piece of news, told by whoever calls this.
function quietly(c, fn) {
  const own = Object.getOwnPropertyDescriptor(c, 'tell');
  Object.defineProperty(c, 'tell', { value: () => {}, configurable: true, enumerable: false, writable: true });
  try {
    fn();
  } finally {
    if (own) Object.defineProperty(c, 'tell', own);
    else delete c.tell;
  }
}

// ---------------------------------------------------------------- the order: { to, pick } a king kneels to you, { to, as:'oath' } you kneel to him
function yield_(c, cmd, by) {
  const l = c.lords.get(cmd.to);
  if (cmd.as !== undefined) return give_up(c, cmd, by);
  if (by !== 'you' || !l) return no('Nobody has offered to kneel.');
  const w = offer_of(c, cmd.to);
  if (!w) return no(`${l.name} has not given up. Win fights, take places, or besiege the capital.`);
  if (cmd.pick === 'no') return { ok: true, why: 'The war goes on.', act: () => refuse(c, w) };
  if (!Object.hasOwn(PICKS, cmd.pick || '')) return no('Choose what should become of them.');
  const all = places_of(c, cmd.to);
  return {
    ok: true,
    why: PICKS[cmd.pick].help,
    detail: { places: cmd.pick === 'oath' ? [] : all.map((q) => q.id), calm: cmd.pick === 'oath' ? 0 : CALM[cmd.pick] },
    act: () => kneel(c, cmd.to, 'you', cmd.pick),
  };
}
function give_up(c, cmd, by) {
  const to = cmd.to,
    w = holder(c, to) && war_of(c, by, to);
  if (cmd.as !== 'oath') return no('You can only offer your oath.');
  if (!w) return no('You are not at war with them.');
  if (by !== 'you') return no('Kings kneel when they are beaten.');
  const seat = seat_of(c, by),
    at = seat_of(c, to)?.p || seat?.p,
    near = (q) => dist(q.p, at) - (q.folk_of === to ? 500 : 0),
    L = places_of(c, by).filter((q) => q !== seat && !q.siege),
    lost = L.sort((p, q) => near(p) - near(q) || (p.id < q.id ? -1 : 1)).slice(0, Math.floor(L.length / 2)),
    s = terms_score(c, w, by, to, { vassal: by, places: lost.map((q) => q.id) });
  if (s.n <= 0) return { ...no(`${c.who(to)} wants all or nothing now. ${s.rows.find((r) => r.n < 0)?.text || ''}.`), detail: s };
  return {
    ok: true,
    why: `You keep your capital and ${L.length - lost.length} more places, pay a fifth of your gold, and don’t have to fight for them. You can rise again later.`,
    detail: { ...s, places: lost.map((q) => q.id) },
    act: () => {
      quietly(c, () => {
        for (const q of lost) {
          hand_over(c, q.id, to);
          if (q.kind !== 'site') q.calm = CALM.oath;
        }
      });
      make_peace(c, by, to, 12, { told: 1 });
      Object.assign(c.you, { state: 'vassal', over: to });
      c.tell(
        'peace',
        `You kneel before ${c.who(to)}. ${n_many(lost.length, 'place is', 'places are')} lost, the rest is safe for now.`,
        null,
        'bad',
        2,
      );
      power_event(c, { kind: 'yielded', by, to, n: 0, x: { pick: 'oath' } });
    },
  };
}
export const WARS_ops = { weight: { yield: 3 }, yield: yield_ };

// ---------------------------------------------------------------- the league against the strongest. One at a time, in c.league:
// { name, against, lead, at: place where they meet, members:[ids], t, start: when they march, begun, calm: seconds without fear, lost, last, shaky:[ids], over:'', ended }
export const league_of = (c) => (c.league && !c.league.over ? c.league : null);
const afraid = (c, y) =>
  [...c.lords.keys()].filter((x) => x !== y && alive(c, x) && !over_of(c, x) && rel(c, x, y).met && over_of(c, y) !== x && fear_of(c, x, y) > 45);
export function league_check(c, dt = 8) {
  const L = league_of(c),
    last = crowns(c).have >= 6;
  if (L) return league_turn(c, L, dt, last);
  if (last) {
    const rest = [...c.lords.keys()].filter((x) => alive(c, x) && !over_of(c, x));
    if (rest.length >= 2) return swear(c, 'you', rest, true);
  }
  if (c.league && c.t - c.league.ended < 6 * DAY) return;
  let best = null;
  // against the strongest, or one who is nearly that: nobody swears a great oath against a beggar who broke his word
  const land = (id) => (id === 'you' ? c.share : c.lords.get(id).share) || 0,
    most = Math.max(...everyone(c).map((y) => (alive(c, y) ? land(y) : 0)));
  const left = [...c.lords.keys()].filter((x) => alive(c, x) && !over_of(c, x)).length;
  for (const y of everyone(c)) {
    if (!alive(c, y) || land(y) < 0.75 * most) continue;
    const who = afraid(c, y);
    // three, or both when no more are left
    if (who.length >= Math.min(3, Math.max(2, left - (y === 'you' ? 0 : 1))) && who.length > (best?.who.length || 0)) best = { y, who };
  }
  if (best) swear(c, best.y, best.who);
}
function swear(c, against, members, last = false) {
  const lead = [...members].sort((p, q) => strength(c, q) - strength(c, p) || (p < q ? -1 : 1))[0],
    seat = seat_of(c, lead),
    at = places_of(c, lead, 'castle').find((q) => q !== seat) || seat;
  c.league = {
    name: `League of ${KINGDOMS[lead].name}`,
    against,
    lead,
    at: at?.id || '',
    members: [...members],
    t: c.t,
    start: c.t + (hard(c).league || 3) * DAY,
    begun: false,
    calm: 0,
    lost: 0,
    last,
    shaky: members.filter((id) => KINGDOMS[id].n.courage < 0.5), // one lost battle and they go home
    over: '',
    ended: 0,
  };
  const known = members.filter((id) => met(c, id)),
    list = known.map((id) => c.who(id)).join(', ') + (known.length < members.length ? `${known.length ? ' and ' : ''}others you do not know` : '');
  if (against === 'you')
    c.tell(
      'league',
      `${list} have sworn to stop you together. They march in ${n_many(hard(c).league || 3, 'day')}. A good offer may win one of them over.`,
      null,
      'warn',
    );
  else if (met(c, against) && known.length) c.tell('league', `${list} have formed a league against ${c.who(against)}.`, null, '');
  return c.league;
}
function league_turn(c, L, dt, last) {
  L.last ||= last && L.against === 'you';
  L.members = L.members.filter((id) => alive(c, id) && !over_of(c, id));
  if (!L.members.includes(L.lead)) L.lead = L.members[0] || '';
  if (!alive(c, L.against)) return league_end(c, 'fallen');
  if (L.members.length < 2) return league_end(c, 'left');
  const kings = L.members.filter((id) => id !== 'you'),
    fear = kings.reduce((n, id) => n + fear_of(c, id, L.against), 0) / Math.max(1, kings.length);
  L.calm = fear < 30 && !L.last ? L.calm + dt : 0;
  if (L.calm >= 3 * DAY) return league_end(c, 'calm');
  if (c.t < L.start) return;
  const first = !L.begun;
  L.begun = true;
  // who has promised quiet waits until the days are over; you go to war when you want to
  for (const id of kings)
    if (!at_war(c, id, L.against) && !(rel(c, id, L.against).truce > c.t))
      war_start(c, id, L.against, { key: 'fear', text: `Sworn to the ${L.name}` });
  // that they have set out is said once and by name: it changes what you must do today (docs/full/play.md 6.7)
  const on = kings.filter((id) => at_war(c, id, L.against));
  if (first && L.against === 'you' && on.length) {
    const text = `The ${L.name} has marched: ${on.map((id) => c.who(id)).join(', ')} ${on.length > 1 ? 'are' : 'is'} at war with you from today.`;
    c.tell('league', text, null, 'bad', 3);
    if (c.news.at(-1)?.text === text) c.news.at(-1).stop = 'league';
  }
}
function league_end(c, how) {
  const L = c.league;
  L.over = how;
  L.ended = c.t;
  const text = {
    calm: 'nobody is afraid anymore',
    beaten: 'they have lost too many battles',
    left: 'too many have left it',
    fallen: 'its enemy has fallen',
  }[how];
  if (L.against === 'you' || L.members.includes('you') || L.members.some((id) => met(c, id)))
    c.tell('league', `The ${L.name} is no more: ${text}.`, null, L.against === 'you' ? 'good' : '', L.against === 'you' ? 2 : 1);
}
function leave_league(c, id) {
  const L = league_of(c);
  if (!L?.members.includes(id)) return;
  L.members = L.members.filter((o) => o !== id);
  // Your men stand on his land or are on the way there: he can only ask for peace. (He came out of High Crown, lost, left the league, and the siege was over
  // without a word of yours.)
  const pressed = L.against === 'you' && at_war(c, id, 'you') && c.ops?.some((o) => o.by === 'you' && !o.result && c.places.get(o.to)?.owner === id);
  if (pressed && !house.hate(c, 'you')) c.do({ do: 'deal', by: id, to: 'you', kind: 'peace', give: {}, want: {}, days: 6 });
  else if (!pressed && alive(c, L.against) && !house.hate(c, L.against)) power_event(c, { kind: 'peace', by: id, to: L.against, n: 6, x: { truce: 6, told: L.against === 'you' } }); // quiet, also when no blow has fallen yet
  if (L.members.length < 2) league_end(c, 'left');
  else if (L.lead === id) L.lead = L.members[0];
}

// ---------------------------------------------------------------- what they hear
function points(c, w, id, foe, n) {
  if (id in (w.own || {})) w.own[id] = clamp(w.own[id] + n, -100, 100);
  if (foe in (w.own || {})) w.own[foe] = clamp(w.own[foe] - n, -100, 100);
  w.score = clamp(w.score + (side(w, id) === 'a' ? n : -n), -100, 100);
  w.last = c.t;
}
const HEAR = {
  fight_end(c, e) {
    const w = war_of(c, e.by, e.to);
    if (!w) return;
    // part of all the soldiers he had
    const fell = e.x?.dead?.[1 - e.x.win] || 0;
    let men = fell;
    for (const q of places_of(c, e.to)) men += count(q.garrison);
    for (const a of c.armies.values()) if (a.owner === e.to) men += count(a.units);
    const share = fell / Math.max(1, men),
      great = share >= GREAT;
    points(c, w, e.by, e.to, clamp(32 * share, 2, 20));
    w.fights++;
    const L = league_of(c);
    if (!great || !L || e.by !== L.against || !L.members.includes(e.to)) return;
    if (++L.lost >= 3 && !L.last) return league_end(c, 'beaten');
    if (L.shaky.includes(e.to) && !L.last) {
      if (met(c, e.to)) c.tell('league', `${c.who(e.to)} has seen enough and leaves the league.`, null, L.against === 'you' ? 'good' : '', 1);
      leave_league(c, e.to);
    }
  },
  taken(c, e) {
    const L = league_of(c),
      w = war_of(c, e.by, e.to);
    if (L && e.place === L.at && e.by === L.against && !e.x?.asked && ++L.lost >= 3 && !L.last) league_end(c, 'beaten');
    if (!w || e.x?.asked) return;
    points(c, w, e.by, e.to, e.n || 3);
    const was = w.taken.find((x) => x.place === e.place);
    w.taken = w.taken.filter((x) => x.place !== e.place);
    if (was?.from !== e.by) w.taken.push({ place: e.place, from: was?.from || e.to, to: e.by, t: c.t });
    if (w.taken.length > 20) w.taken.shift();
    // before a king could take the last place of another
    if (e.to !== 'you' && alive(c, e.to) && beaten(c, w, e.to, e.by) && e.by !== 'you') offer(c, w, e.to, e.by);
    if (e.to === 'you' && !real(c, 'you').length) for (const v of vassals_of(c, 'you')) set_free(c, v);
  },
  blockade: (c, e) => blow(c, e),
  burnt: (c, e) => blow(c, e),
  orbit: (c, e) => e.to && blow(c, e),
  raid: (c, e) => blow(c, e),
  peace(c, e) {
    const w = war_of(c, e.by, e.to),
      x = e.x || {},
      { by, to } = e;
    if (!w) return;
    // one who fought beside you leaves you alone with his enemy
    const mine = side(w, 'you') ? w[side(w, 'you')] : [],
      left = mine.length > 1 && [by, to].find((id) => id !== 'you' && mine.includes(id)),
      foe = left && (left === by ? to : by);
    if (x.give) hand(c, by, to, x.give);
    if (x.want) hand(c, to, by, x.want);
    const given = [x.give?.place, x.want?.place];
    for (const id of Array.isArray(x.places) ? x.places : []) {
      const q = c.places.get(id);
      if (!q || id === x.want?.place || id === x.give?.place || ![by, to].includes(q.owner) || q === seat_of(c, q.owner)) continue;
      hand_over(c, id, q.owner === by ? to : by);
      given.push(id);
    }
    for (const id of given) if (id && c.places.get(id).kind !== 'site') c.places.get(id).calm = CALM.oath;
    const gold = Math.round(+x.tribute?.gold || 0);
    if (gold) {
      const [a, b] = gold > 0 ? [to, by] : [by, to];
      c.rel[a + '|' + b].flow.push({ gold: Math.abs(gold), goods: {}, until: c.t + clamp(+x.tribute.days || 6, 1, 12) * DAY });
    }
    if (x.prisoners) for (const id of [by, to]) send_home(c, id);
    part(c, w, by, to, 'peace');
    if (x.told) {
      // whoever made it has said so
    } else if (left && ![by, to].includes('you') && met(c, foe)) {
      c.tell(
        'peace',
        `${c.who(left)} fought beside you and has made peace with ${c.who(foe)}, without you. Will you talk as well, or fight on?`,
        null,
        'warn',
        2,
        `world:kings:${foe}:talk:peace`,
      );
    } else if (by === 'you' || to === 'you') c.tell('peace', `Peace with ${c.who(by === 'you' ? to : by)}.`, null, 'good', 2);
    else if (met(c, by) && met(c, to)) c.tell('peace', `${c.who(by)} and ${c.who(to)} have made peace.`, null, '');
    if ([by, to].includes('you')) house.captive(c, by === 'you' ? to : by); // is one of his in your prison?
    // who fought only for one of the two stops as well
    for (const [lord, foe] of [
      [by, to],
      [to, by],
    ])
      for (const v of vassals_of(c, lord)) make_peace(c, v, foe, x.truce || e.n || 6);
    const kneels = [by, to].includes(x.vassal) && x.vassal,
      lord = kneels && (kneels === by ? to : by);
    if (kneels && kneels !== 'you') kneel(c, kneels, lord, 'oath');
    else if (kneels) {
      Object.assign(c.you, { state: 'vassal', over: lord });
      power_event(c, { kind: 'yielded', by: 'you', to: lord, n: 0, x: { pick: 'oath' } });
    }
  },
  // a crown won by a claim, not by war (relations.js has made him a vassal already)
  yielded(c, e) {
    if (e.x?.key !== 'claim') return;
    for (const o of new Set(wars_of(c, e.by).flatMap((w) => other(w, e.by)))) make_peace(c, e.by, o, 6);
    for (const v of vassals_of(c, e.by)) if (v !== e.to) set_free(c, v);
    if (e.by !== 'you') Object.assign(c.lords.get(e.by), { knelt: 1, goal: null });
  },
  fallen(c, e) {
    for (const w of wars_of(c, e.to)) {
      const s = side(w, e.to);
      if (w[s].length > 1) w[s] = w[s].filter((id) => id !== e.to);
      else close(c, w, 'fallen');
      if (w.terms?.by === e.to) w.terms = null;
    }
    for (const v of vassals_of(c, e.to)) set_free(c, v);
    if (over_of(c, 'you') === e.to) {
      set_free(c, 'you');
      c.tell('peace', 'The king you knelt to is gone. You owe nobody anything.', null, 'good', 2);
    }
  },
  deal(c, e) {
    const L = league_of(c),
      kind = e.x?.kind;
    if (kind === 'leave_league') leave_league(c, e.to);
    if (kind !== 'league') return;
    if (!L) {
      const kings = [e.by, e.to].filter((id) => id !== 'you');
      swear(c, e.x.about, kings);
      if (kings.length < 2) c.league.members.push('you');
    } else if (L.against === e.x.about) L.members.push(...[e.by, e.to].filter((id) => !L.members.includes(id)));
  },
};
const blow = (c, e) => {
  const w = war_of(c, e.by, e.to);
  if (w) points(c, w, e.by, e.to, 1);
};
function send_home(c, id) {
  const i = c.prisoners.findIndex((P) => P.lord === id),
    seat = i >= 0 && seat_of(c, id);
  if (!seat) return;
  for (const k in c.prisoners[i].units) seat.garrison[k] = (seat.garrison[k] || 0) + c.prisoners[i].units[k];
  c.prisoners.splice(i, 1);
}
on_event('wars', (c, e) => HEAR[e.kind]?.(c, e));

// ---------------------------------------------------------------- one king a second, each every eight
export function war_step(c) {
  onward_step(c); // the army that beat you goes on
  const i = Math.floor(c.n / 20) % KINGDOM_IDS.length,
    id = KINGDOM_IDS[i];
  if (i === 0) {
    league_check(c, KINGDOM_IDS.length);
    sundering(c);
  }
  if (id === c.me) return your_oath(c, KINGDOM_IDS.length);
  const l = c.lords.get(id);
  if (!l?.alive) return;
  l.best = Math.max(l.best || 0, land_of(c, id));
  for (const w of wars_of(c, id)) {
    if (w.terms?.by === id && c.t >= w.terms.until) refuse(c, w);
    else if (w.terms?.by === id && w.terms.asked === 0) ask_yield(c, w, id); // no letter had room when he gave up
    for (const foe of [...other(w, id)]) {
      if (w.over || !l.alive || !at_war(c, id, foe)) break;
      if (beaten(c, w, id, foe)) offer(c, w, id, foe);
      else if (!w.terms) think(c, id, w, foe);
    }
  }
}
// A fifth of what your places earn goes to the king you knelt to.
function your_oath(c, dt) {
  const l = c.lords.get(over_of(c, 'you')),
    seat = l && seat_of(c, 'you');
  if (!seat) return;
  let gold = 0;
  for (const q of places_of(c, 'you')) gold += q.flow?.gold || 0;
  const n = clamp((gold * 0.2 * dt) / DAY, 0, seat.store.gold);
  seat.store.gold -= n;
  l.gold += n;
}
on_slot('war_step', war_step);

// ---------------------------------------------------------------- what a sensible player does here, one order a call
const TAKES = { diplomat: 'oath', raider: 'land', gambler: 'spare', delegator: 'spare', builder: 'oath' };
export function bot_wars(c, style = 'steady') {
  for (const w of wars_of(c, 'you')) {
    if (w.terms?.to === 'you' && offer_of(c, w.terms.by)) return c.do({ do: 'yield', to: w.terms.by, pick: TAKES[style] || 'land' });
    const s = score_for(c, w, 'you');
    if (style === 'raider' || (s > 10 && style !== 'builder' && style !== 'diplomat')) continue;
    for (const foe of other(w, 'you')) {
      if (c.ops?.some((o) => o.by === 'you' && !o.result && c.places.get(o.to)?.owner === foe)) continue; // nobody signs a peace while his own men march there
      const gold = Math.floor((seat_of(c, 'you')?.store.gold || 0) * 0.3);
      for (const give of [{}, { gold }]) {
        const cmd = { do: 'deal', to: foe, kind: 'peace', give },
          o = c.preview(cmd);
        if (o.ok && o.yes) return c.do(cmd);
      }
      // he kneels only when little is left, and to one king: in a war against five he knelt to each in turn and gave 17 of 22 places away in a minute
      if (s <= -70 && c.you.state !== 'vassal' && places_of(c, 'you').length < 8 && c.preview({ do: 'yield', to: foe, as: 'oath' }).ok) return c.do({ do: 'yield', to: foe, as: 'oath' });
    }
  }
  return null;
}
