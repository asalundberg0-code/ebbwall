// The powers of your house: docs/full/play.md 10.5. The first proud moment and then every new age bring three to choose from, you keep one of them for ever, and after each use it rests for days.
//   {do:'house_power', pick: id}               takes one of the three an age offers
//   {do:'house_power', power: id, target}      uses it. target: id of a place, a king, a building, an army or a fight; or {id, other, path, place}
//   boon(c, id, x)      how strong a power works now on x: 0 = not. Other files ask this (upgrade.js, wonders.js, relations.js, spies.js)
//   boon_ready(c, id)   yours and rested
//   boon_offers(c)      { age, list } the choice that is open, or null
//   boon_view(c)        { offer, rows } everything for the page of the house
//   boon_acts(c, kind, hit), boon_king(c, id), boon_fight(c, f)   what stands on a card, on a king's page, on the bar of a fight: only what can be done now
//   boon_flow, boon_mood   goods and mood of a place while a power works there; boon_put(b, x): a power inside a battle, written down in f.far.plus
// Nothing in here makes men, goods or gold: who comes goes home again, and what doubles is paid for or rests afterwards.
// c.boon = { have, ready: {id: time}, on: [{id, until, ...}], picks: {age: id}, last: {king: offer he refused}, asked }
import { count, stands } from './city.js';
import { eats } from './food.js';
import { mouths } from './realm.js';
import { pick_kind } from './units.js';
import { cost_of_age } from './eras.js';
import { on_slot, show, pc } from './slots.js';
import { save_key } from './save.js';
import { add_ask, ask_player } from './decide.js';
import { add_news } from './news.js';
import { seat } from './seat.js';
import { known_place } from './fog.js';
import { UPGRADES, kind_of, busy, next_price, forget } from './upgrade.js';
import { WONDERS } from './wonders.js';
import { rel, faith_add, feel_add2, deal_score, DEALS } from './power/relations.js';
import { war_of, at_war } from './power/wars.js';
import { seat_of, calm_step } from './power/realms.js';
import { op_of } from './power/ops.js';
import { far_plus } from './far.js';
import { house, n_many } from './leaf.js';

const DAY = 240,
  EVERY = 4, // seconds between two looks
  STEEL = 3;
// age: the turn that offers it. on: where it stands. wait: days. help: one line for the choice.
export const BOONS = [
  // the small ones, after the first proud moment of the first age
  ['barn_raising', 1, 'Barn Raising', 'city', 8, 'hammer', 'Neighbors help: improvements in one city go twice as fast for a day. They want a meal.'],
  ['war_cry', 1, 'The War Cry', 'fight', 6, 'swords', 'In a fight: fleeing troops rally, and none flee for 12 seconds.'],
  ['good_word', 1, 'A Good Word', 'king', 12, 'heart', 'One king likes you 10 more right away. Costs a small present.'],
  ['oath_call', 2, 'The Old Oath', 'city', 20, 'swords', 'One in twelve of a city takes up arms at once. After 3 days, the same number go home.'],
  ['open_barns', 2, 'Open the Barns', 'city', 15, 'gift', 'Food of a city grows 50% faster for 2 days, mood +10. Costs a quarter of your food.'],
  ['kings_peace', 2, "The King's Peace", 'king', 25, 'dove', 'One king starts nothing against you for 4 days.'],
  ['great_effort', 3, 'All Hands', 'piece', 12, 'hammer', 'One building or great work goes three times as fast for a day. Mood -5.'],
  ['grand_bribe', 3, 'The Grand Bribe', 'foreign', 20, 'coinbag', 'Half the guards of an enemy city look away for 3 days. Costs gold.'],
  ['new_law', 3, 'The New Law', 'city', 18, 'book', 'Calm +15 at once in one region.'],
  ['iron_will', 4, 'Iron Will', 'fight', 8, 'shield', 'In a fight none of your troops flee for 40 seconds.'],
  ['full_steam', 4, 'Full Steam', 'city', 15, 'mason', 'Wood, stone and iron of a city come twice as fast for 2 days, then half as fast for a day.'],
  ['red_letter', 4, 'The Red Letter', 'king', 15, 'cart', 'A king answers your last offer again, 20 kinder.'],
  ['airlift', 5, 'Airlift', 'army', 10, 'flag', 'One army moves to one of your airfields right away.'],
  ['red_telephone', 5, 'The Red Telephone', 'king', 30, 'crownlord', 'One call, and a king calls off an attack on you.'],
  ['never_here', 5, 'We Were Never Here', 'king', 10, 'scout', 'Your next secret mission there leaves no trace.'],
  ['override', 6, 'Override', 'fight', 12, 'split', 'In a fight all enemy machines stand still for 20 seconds.'],
  ['print_shop', 6, 'The Print Shop', 'piece', 6, 'rank', 'The next step of one building is done at once, for double the price.'],
  ['old_debt', 6, 'An Old Debt', 'king', 30, 'army', 'A friend sends you a third of the palace guard for 6 days.'],
  ['deep_lie', 7, 'The Deep Lie', 'king', 25, 'swords', 'Two kings like each other 40 less. 1 in 4 chance they learn who lied.'],
  ['one_voice', 7, 'One Voice', 'city', 25, 'heart', 'A region stays calm for 3 days, whatever it thinks. Win it over in that time.'],
  ['scorched', 7, 'Scorched Earth', 'siege', 20, 'siege', 'Whoever besieges you loses food and siege engines. You lose a fifth of the city.'],
].map(([id, age, name, on, wait, ic, help]) => ({ id, age, name, on, wait, ic, help }));
const ROW = Object.fromEntries(BOONS.map((r) => [r.id, r])),
  AGES = [...new Set(BOONS.map((r) => r.age))];
const N = {
  raising: { more: 1, days: 1, meal: 4 }, // one load of food for so many people
  cry: 12,
  word: { feel: 10, gold: 20, most: 60 },
  proud: 2400, // seconds of play: the first choice comes then at the latest
  oath: { part: 12, days: 3 },
  barns: { k: 0.5, days: 2, mood: 10, store: 0.25 },
  peace: { days: 4, faith: -30 },
  effort: { more: 2, days: 1, mood: -5 },
  bribe: { part: 0.5, days: 3, gold: 150 },
  law: { calm: 15 },
  will: 40,
  steam: { days: 2, rest: 1 },
  letter: { more: 20, days: 6 },
  halt: 20,
  secret: { days: 10 },
  print: 2,
  debt: { part: 0.3, days: 6, least: 6 },
  lie: { feel: -40, luck: 4, mine: -20, faith: -10 },
  voice: { calm: 60, days: 3 },
  scorch: 0.2,
  first: 20, // seconds of a new age before the letter comes
  again: 2 * DAY, // and so long until it comes once more
};

save_key('boon', { fresh: () => ({ have: [], ready: {}, on: [], picks: {}, last: {}, asked: 0 }) });
add_news({ boon: { w: 2 } });

const clean = (u) => {
    for (const k in u) if (!(u[k] > 0)) delete u[k];
    return u;
  },
  no = (why) => ({ ok: false, why, cost: {} }),
  days = (s) => {
    const n = Math.max(1, Math.ceil(s / DAY - 1e-6));
    return `${n} day${n === 1 ? '' : 's'}`;
  },
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  book = (c) => c.boon || {},
  running = (c) => book(c).on || [],
  put = (c, o) => void c.boon.on.push(o),
  drop = (c, o) => void c.boon.on.splice(c.boon.on.indexOf(o), 1),
  tell = (c, text, p = null, good = 'good') => c.tell('boon', text, p && { x: p.x, y: p.y }, good, 2),
  ring = (c, e, p, n = 0) => show(c, e, p.x, p.y, 0, n),
  mine_in = (c, region) => c._list().filter((q) => q.owner === 'you' && q.region === region && q.kind !== 'site'),
  fight_at = (c, pl) => c.fights.some((f) => f.place === pl.id);

// ---------------------------------------------------------------- asked by others
export function boon(c, id, x) {
  if (!c.full || !c.boon?.on) return 0;
  if (id === 'great_effort' && x !== undefined) {
    // the neighbours of a barn raising help with every improvement of their city, not with the great works
    const q = c.boon.on.some((o) => o.id === 'barn_raising') && c.land.pieces.get(x);
    if (q?.job && !c.boon.on.some((o) => o.id === id && o.at === x && o.until > c.t)) return boon(c, 'barn_raising', q.place) * N.raising.more;
  }
  if (id === 'red_letter') return c._red === x && x ? N.letter.more : 0;
  for (const o of c.boon.on)
    if (o.id === id && !(o.until <= c.t) && (x === undefined || o.at === x)) return id === 'great_effort' ? N.effort.more : 1;
  return 0;
}
export const boon_ready = (c, id) => !!c.boon?.have?.includes(id) && !(c.boon.ready[id] > c.t);
// an offer of yours that a king has just refused: relations.js
export function offer_kept(c, to, d) {
  if (c.boon?.last && DEALS[d.kind]) c.boon.last[to] = { t: c.t, deal: JSON.parse(JSON.stringify(d)) };
}
// spies.js, when a mission of yours ends there: true once
export function unseen(c, to) {
  const o = running(c).find((x) => x.id === 'never_here' && x.at === to && x.until > c.t);
  if (o) drop(c, o);
  return !!o;
}
export function boon_flow(c, pl, x, R, note, f) {
  if (pl.owner !== 'you') return f;
  for (const o of running(c)) {
    if (o.at !== pl.id) continue;
    const add = (g, n, text) => {
      if (!n) return;
      f[g] = (f[g] || 0) + n;
      note(R, g, text, n);
    };
    if (o.id === 'open_barns' && o.until > c.t) add('food', Math.max(0, x.f.food) * N.barns.k, 'The barns stand open');
    if (o.id === 'full_steam') {
      const k = o.until > c.t ? 1 : -0.5;
      for (const g of ['wood', 'stone', 'iron']) add(g, Math.max(0, x.f[g]) * k, k > 0 ? 'Full steam' : 'Worn out after full steam');
    }
  }
  return f;
}
export function boon_mood(c, pl) {
  const out = [];
  if (pl.owner !== 'you') return out;
  for (const o of running(c)) {
    if (o.place !== pl.id || o.until <= c.t) continue;
    if (o.id === 'open_barns') out.push({ text: 'The barns stand open', n: N.barns.mood });
    if (o.id === 'great_effort') out.push({ text: 'Everybody has to help', n: N.effort.mood });
  }
  return out;
}
// Inside a battle, live and when it is fought again from the save: far.js calls it. s = the side that calls.
export function boon_put(b, x) {
  const s = x.s,
    foes = x.boon === 'override',
    L = b.groups.filter((g) => g.alive > 0 && !g.quit && g.state !== 'rout' && (g.side === s) !== foes && (!foes || machines(b, g)));
  if (foes) for (const g of L) g.halt = b.t + N.halt;
  else {
    b.will ||= [0, 0];
    b.will[s] = Math.max(b.will[s], b.t + (x.boon === 'war_cry' ? N.cry : N.will));
    for (const g of L) {
      if (g.state === 'back') b.rally(g);
      g.nerve = Math.max(g.nerve, (g.nerve0 || 0.6) * 0.7);
    }
  }
  const at = L.length ? L.reduce((a, g) => ({ x: a.x + g.p.x / L.length, y: a.y + g.p.y / L.length }), { x: 0, y: 0 }) : null;
  b.events.push({ e: 'power', power: x.boon, side: s, n: L.length, ...(at && { p: at }) });
  return { ok: true, why: '' };
}
const machines = (b, g) => g.men.length > 0 && b.u_body[b.kind[g.men[0]]] === STEEL;

// ---------------------------------------------------------------- the choice of an age
// the first won fight, the first village, or 40 minutes of play
const proud = (c) => c.age_of('you') > 1 || c.count.won > 0 || c.count.taken > 0 || c.count.joined > 0 || pc(c) >= N.proud;
export function boon_offers(c) {
  const B = c.boon;
  if (!c.full || !B?.picks) return null;
  const age = AGES.find((n) => n <= c.age_of('you') && !B.picks[n] && (n > 1 || proud(c)));
  return age ? { age, list: BOONS.filter((r) => r.age === age) } : null;
}
function pick(c, id) {
  const r = ROW[id],
    O = boon_offers(c);
  if (!r) return no('Choose one of the three powers.');
  if (c.boon.have.includes(id)) return no(`${r.name} is yours already.`);
  if (c.boon.picks[r.age]) return no(`From that age you took ${ROW[c.boon.picks[r.age]].name}. The others are gone.`);
  if (!O) return no(r.age === 1 ? 'Win a fight or capture a village first. Then your house may choose.' : 'The next age brings the next choice.');
  if (O.age !== r.age)
    return no(r.age > c.age_of('you') ? 'That comes with a later age.' : `First choose one of ${O.list.map((x) => x.name).join(', ')}.`);
  return {
    ok: true,
    why: r.help,
    act: () => {
      c.boon.picks[r.age] = id;
      c.boon.have.push(id);
      c.asks = c.asks.filter((q) => q.kind !== 'boon' || q.x.age !== r.age);
      tell(c, `Your house has a new power: ${r.name}. ${r.help}`, seat(c)?.p);
      if (seat(c)) ring(c, 'era_up', seat(c).p);
    },
  };
}
add_ask('boon', { never: true, late: () => {}, gone: (c, q) => !!c.boon.picks[q.x.age] });
// each age asks in its own words
const ASKS = {
  1: 'They sing about your house. Choose its first power.',
  2: 'Your house has a painter now, and he wants to know what to paint. Choose a second power.',
  3: 'Smoke, wheels and a new motto over the door. Choose what your house can do in the age of steam.',
  4: 'The old swords hang on the wall, and the telephone rings. Choose a power for harder times.',
  5: 'Your house is in the papers every day. Choose what it can do that is not in the papers.',
  6: 'Machines think for everybody, but your house still thinks for itself. Choose its new power.',
  7: 'Your name is written on the hull of a ship. Choose the last power of your house.',
};
function offer(c) {
  const O = boon_offers(c),
    B = c.boon;
  if (!O || c.t - (c.you.tech?.at || 0) < N.first || (B.asked && c.t - B.asked < N.again)) return;
  if (c.asks.some((q) => q.kind === 'boon') || c.play?.wait.some((q) => q.kind === 'boon')) return;
  const id = ask_player(c, {
    ...{ kind: 'boon', size: 3, never: true, x: { age: O.age }, p: seat(c)?.p || null },
    text: `${ASKS[O.age]} You keep one of the three forever.`,
    options: O.list.map((r) => ({
      id: r.id,
      text: r.name,
      help: `${r.help} Ready again after ${n_many(r.wait, 'day')}.`,
      cmd: { do: 'house_power', pick: r.id },
    })),
  });
  if (id) B.asked = c.t;
}

// ---------------------------------------------------------------- what each one does. x = target, made plain by aim()
// Each answers no(...) or {ok, why, cost, act}. The rest after use begins in use().
const own_city = (c, x) => {
  const pl = c.places.get(x.id);
  return !pl || pl.owner !== 'you' || pl.kind === 'site' ? null : pl;
};
const king_of = (c, x) => {
  const l = c.lords.get(x.id);
  return !l || l.alive === false || !rel(c, 'you', x.id).met ? null : l;
};
const NO_CITY = 'Choose a city of yours.',
  NO_KING = 'Choose a king you have met.',
  OP_ENDS = ['storm', 'surround', 'raid'];
// armies of `by` on their way against a place of `to`
const against = (c, by, to) =>
  [...c.armies.values()].filter((a) => a.owner === by && !a.fight && OP_ENDS.includes(a.order?.do) && c.places.get(a.order.place)?.owner === to);
const alive_ops = (c, by, to) => (c.ops || []).filter((o) => o.by === by && !o.result && c.places.get(o.to)?.owner === to);
const at_once = (c, a) => {
  a.path = [];
  a.blocked = 0;
};
// gold comes from the seat, the rest from the place itself
const pay = (S, cost) => {
  for (const k in cost) S[k] -= cost[k];
};
const lack = (S, cost) => Object.keys(cost).find((k) => (S[k] || 0) < cost[k]);

const DO = {
  oath_call(c, x) {
    const pl = own_city(c, x);
    if (!pl) return no(NO_CITY);
    const n = Math.floor(pl.people / N.oath.part),
      k = pick_kind(c, 'you', 'line');
    if (n < 3) return no('Too few people live here. Call it where at least 36 live.');
    if (fight_at(c, pl)) return no('The fight has begun. Call them before it does.'); // in a siege they still come: that is what an oath is for
    return {
      ok: true,
      why: `${n_many(n, 'man stands', 'men stand')} ready in ${pl.name} at once. After ${N.oath.days} days, the same number go home. Until then their work waits.`,
      act: () => {
        pl.people -= n;
        pl.garrison[k] = (pl.garrison[k] || 0) + n;
        put(c, { id: 'oath_call', at: pl.id, place: pl.id, kind: k, n, until: c.t + N.oath.days * DAY });
        tell(c, `The old oath is called. ${n_many(n, 'man', 'men')} of ${pl.name} take up arms.`, pl.p);
        ring(c, 'rising', pl.p, n);
      },
    };
  },
  open_barns(c, x) {
    const pl = own_city(c, x);
    if (!pl) return no(NO_CITY);
    if (pl.siege) return no('Not while enemies surround it. Nothing comes in from the fields.');
    const cost = { food: Math.ceil(Math.max((pl.store.food || 0) * N.barns.store, (mouths(pl) * eats(pl)) / 2)) };
    if (lack(pl.store, cost)) return { ...no(`The barns are nearly empty. It takes ${cost.food} food. More farms, or buy some.`), cost };
    return {
      ok: true,
      why: `Mood +${N.barns.mood} and 50% more food for ${N.barns.days} days.`,
      cost,
      act: () => {
        pay(pl.store, cost);
        put(c, { id: 'open_barns', at: pl.id, place: pl.id, until: c.t + N.barns.days * DAY });
        pl.mood = Math.min(100, pl.mood + N.barns.mood);
        tell(c, `The barns of ${pl.name} stand open. Everybody eats.`, pl.p);
        ring(c, 'trophy_up', pl.p);
      },
    };
  },
  kings_peace(c, x) {
    const l = king_of(c, x);
    if (!l) return no(NO_KING);
    if (against(c, 'you', x.id).length || alive_ops(c, 'you', x.id).length) return no('Your own men march against them. Call them back first.');
    if (c.armies && [...c.armies.values()].some((a) => a.owner === x.id && a.fight && c.fights.find((f) => f.id === a.fight)?.owner.includes('you')))
      return no('You are fighting them now. Wait until it ends.');
    if (rel(c, 'you', x.id).truce > c.t + N.peace.days * DAY) return no('They have given you their word for longer than that already.');
    return {
      ok: true,
      why: `${N.peace.days} days without an attack from there. Strike first, and your word is worth 30 less.`,
      act: () => {
        const until = c.t + N.peace.days * DAY;
        send_back(c, x.id);
        for (const r of [rel(c, 'you', x.id), rel(c, x.id, 'you')]) r.truce = Math.max(r.truce || 0, until);
        put(c, { id: 'kings_peace', at: x.id, until, war: war_of(c, 'you', x.id)?.id || 0 });
        tell(c, `The king's peace: ${c.who(x.id)} does nothing against you for ${N.peace.days} days.`, seat_of(c, x.id)?.p);
      },
    };
  },
  great_effort(c, x) {
    const q = c.land.pieces.get(x.id),
      pl = q && c.places.get(q.place),
      P = c.projects?.you,
      W = q && c.wonders?.find((w) => w.id === q.id),
      huge = P && !P.done && (x.id === 'project' || (q && P.spots?.some((s) => s.id === q.id)));
    if (!huge && (!q || pl?.owner !== 'you')) return no('Choose a building of yours that is being improved, or your huge project.');
    if (huge && (P.paused || P.trouble === 'open')) return no('The work rests. Let it go on first.');
    if (!huge && !q.job && !(W && !W.done)) return no('Nobody works there now. Begin an improvement first.');
    if (!huge && busy(c, pl)) return no('Wait until the siege is over.');
    if (W && W.paused) return no('The work rests. Let it go on first.');
    const home = huge ? c.places.get(P.place) : pl;
    return {
      ok: true,
      why: `Three times as fast for a day. Mood ${N.effort.mood} in ${home.name}.`,
      act: () => {
        const until = c.t + N.effort.days * DAY;
        if (huge) P.fast = until;
        put(c, { id: 'great_effort', at: huge ? 'project' : q.id, place: home.id, until });
        home.mood = Math.max(0, home.mood + N.effort.mood);
        const p = q?.p || P?.spots?.[0] || home.p;
        tell(c, `All hands to the work in ${home.name}!`, p);
        ring(c, 'block_up', p);
      },
    };
  },
  grand_bribe(c, x) {
    const pl = c.places.get(x.id),
      cost = { gold: N.bribe.gold * cost_of_age(c.age_of('you')) },
      S = seat(c)?.store || {};
    if (!pl || !c.lords.has(pl.owner)) return no('Choose a city of another king.');
    if (!known_place(c, pl.id)) return no('None of your people have been there. Send a scout first.');
    if (fight_at(c, pl)) return no('The fight has begun. It is too late for gold.');
    if (running(c).some((o) => o.id === 'grand_bribe' && o.at === pl.id)) return no('They have your gold already.');
    const g = Object.fromEntries(Object.entries(pl.garrison).map(([k, n]) => [k, Math.floor(n * N.bribe.part)])),
      n = count(g);
    if (n < 2) return no('Hardly anybody stands guard there. Keep your gold.');
    if (lack(S, cost)) return { ...no(`It takes ${cost.gold} gold.`), cost };
    return {
      ok: true,
      why: `Half the guards of ${pl.name} look away for ${N.bribe.days} days, or until a fight there is over.`,
      cost,
      act: () => {
        pay(S, cost);
        for (const k in g) pl.garrison[k] -= g[k];
        clean(pl.garrison);
        clean(g);
        put(c, { id: 'grand_bribe', at: pl.id, by: pl.owner, units: g, until: c.t + N.bribe.days * DAY });
        tell(c, `Your gold works. Half the guards of ${pl.name} have business elsewhere.`, pl.p);
        ring(c, 'camp', pl.p, n);
      },
    };
  },
  new_law(c, x) {
    const pl = own_city(c, x);
    if (!pl) return no(NO_CITY);
    const L = mine_in(c, pl.region).filter((q) => (q.calm ?? 100) < 100);
    if (!L.length) return no('This region is as calm as it can be. Use it on land you have just taken.');
    return {
      ok: true,
      why: `Calm +${N.law.calm} at once in ${L.length === 1 ? L[0].name : `${L.length} places of this region`}.`,
      act: () => {
        for (const q of L) {
          q.calm = Math.min(100, (q.calm ?? 100) + N.law.calm);
          ring(c, 'trophy_up', q.p);
        }
        tell(c, `A new law is read out on every square around ${pl.name}. Calm +${N.law.calm}.`, pl.p);
      },
    };
  },
  barn_raising(c, x) {
    const pl = own_city(c, x);
    if (!pl) return no(NO_CITY);
    if (busy(c, pl)) return no('Wait until the siege is over.');
    if (!pl.upgrades?.length) return no('Nothing is being improved here. Begin an improvement first.');
    const cost = { food: Math.max(5, Math.ceil(pl.people / N.raising.meal)) };
    if (lack(pl.store, cost)) return { ...no(`The helpers want a meal: ${cost.food} food.`), cost };
    return {
      ok: true,
      why: `Improvements in ${pl.name} go twice as fast for a day.`,
      cost,
      act: () => {
        pay(pl.store, cost);
        put(c, { id: 'barn_raising', at: pl.id, place: pl.id, until: c.t + N.raising.days * DAY });
        const p = c.land.pieces.get(pl.upgrades[0])?.p || pl.p;
        tell(c, `Neighbors come from all around ${pl.name}, with hammers and ropes.`, p);
        ring(c, 'block_up', p);
      },
    };
  },
  war_cry: (c, x) => in_fight(c, x, 'war_cry', () => `Fleeing troops rally, and none flee for ${N.cry} seconds.`),
  good_word(c, x) {
    if (!king_of(c, x)) return no(NO_KING);
    const S = seat(c)?.store || {},
      cost = { gold: N.word.gold * cost_of_age(c.age_of('you')) };
    if (at_war(c, 'you', x.id)) return no('Not while at war with them. Make peace first.');
    if (rel(c, x.id, 'you').feel >= N.word.most) return no('They are your friend already.');
    if (lack(S, cost)) return { ...no(`The present costs ${cost.gold} gold.`), cost };
    return {
      ok: true,
      why: `${c.who(x.id)} likes you ${N.word.feel} more at once.`,
      cost,
      act: () => {
        pay(S, cost);
        feel_add2(c, x.id, 'you', 'word_good', 'A good word from your house', N.word.feel, 20);
        tell(c, `${c.who(x.id)} has heard a good word about you, and smiles.`, seat_of(c, x.id)?.p);
      },
    };
  },
  iron_will: (c, x) => in_fight(c, x, 'iron_will', () => `None of your men run for ${N.will} seconds, and those who ran come back to the line.`),
  full_steam(c, x) {
    const pl = own_city(c, x);
    if (!pl) return no(NO_CITY);
    if (pl.siege) return no('Not while enemies surround it.');
    if (running(c).some((o) => o.id === 'full_steam' && o.at === pl.id)) return no('They are worn out from last time. Wait until they recover.');
    if (['wood', 'stone', 'iron'].every((g) => !(pl.flow?.[g] > 0.1)))
      return no('No wood, stone or iron comes from here. Choose a city with workshops.');
    return {
      ok: true,
      why: `Twice the wood, stone and iron for ${N.steam.days} days. Then a day at half.`,
      act: () => {
        const until = c.t + N.steam.days * DAY;
        put(c, { id: 'full_steam', at: pl.id, place: pl.id, until, rest: until + N.steam.rest * DAY });
        tell(c, `Full steam in ${pl.name}: every workshop runs day and night.`, pl.p);
        ring(c, 'way_up', pl.p);
      },
    };
  },
  red_letter(c, x) {
    if (!king_of(c, x)) return no(NO_KING);
    const L = c.boon.last[x.id];
    if (!L || c.t - L.t > N.letter.days * DAY) return no('They have refused nothing of late. First make an offer.');
    // he looks at the same offer once more: the same order, only kinder
    const again = (fn) => {
      const r = rel(c, 'you', x.id),
        was = r.talked;
      c._red = x.id;
      r.talked = -999;
      try {
        return fn();
      } finally {
        delete c._red;
        if (r.talked === -999) r.talked = was;
      }
    };
    const cmd = { do: 'deal', ...L.deal, to: x.id },
      s = again(() => deal_score(c, 'you', x.id, L.deal)),
      p = again(() => c.preview({ ...cmd }));
    if (!p.ok) return no(p.why);
    if (!s.yes) return { ...no(`Even so the answer would be no: ${1 - s.n} short. Send a gift or offer more first.`), detail: { rows: s.rows } };
    return {
      ok: true,
      why: `${DEALS[L.deal.kind].name}: this time ${c.who(x.id)} says yes.`,
      cost: p.cost,
      detail: { rows: s.rows, n: s.n, yes: true },
      act: () => {
        delete c.boon.last[x.id];
        again(() => c.do(cmd));
        tell(c, `The red letter: ${c.who(x.id)} has read your offer again, and says yes.`, seat_of(c, x.id)?.p);
      },
    };
  },
  airlift(c, x) {
    const a = c.armies.get(x.id);
    if (!a || a.owner !== 'you') return no('Choose an army of yours.');
    if (a.sea) return no('They are at sea. Land them first.');
    if (a.fight) return no('They are fighting now. Wait until it ends.');
    const L = c._list().filter((q) => q.owner === 'you' && !q.siege && ['airport', 'airfield'].some((k) => stands(c, q).n[k]));
    if (!L.length) return no('You have no airport. Build an airport or an airfield first.');
    // where they are needed: near the place they march to, else at a place in danger, else the one farthest from here
    const goal = c.places.get(a.order?.place),
      need = goal && goal.owner !== 'you' ? goal : c._list().find((q) => q.owner === 'you' && q.siege),
      d = (q, p) => Math.hypot(q.p.x - p.x, q.p.y - p.y),
      pl = x.place ? L.find((q) => q.id === x.place) : L.sort((p, q) => (need ? d(p, need.p) - d(q, need.p) : d(q, a.p) - d(p, a.p)))[0];
    if (!pl) return no('There is no airport of yours there.');
    if (d(pl, a.p) < 25) return no('They stand there already.');
    return {
      ok: true,
      why: `${a.name} stands at ${pl.name} at once${goal && goal.owner !== 'you' ? `, and marches on to ${goal.name}` : ''}.`,
      act: () => {
        const p = c.gate_of(pl),
          o = a.order;
        ring(c, 'launch', a.p);
        a.p = { x: p.x, y: p.y };
        a.q = { x: p.x, y: p.y };
        at_once(c, a);
        a.order = { do: 'camp', place: pl.id, p: { x: p.x, y: p.y } };
        a.camp = true;
        a.follow = a.join = 0;
        if (goal && goal.owner !== 'you' && OP_ENDS.includes(o.do)) c.send(a, { do: o.do, place: goal.id });
        tell(c, `${a.name} has landed at ${pl.name}.`, p);
        ring(c, 'way_up', p);
      },
    };
  },
  red_telephone(c, x) {
    if (!king_of(c, x)) return no(NO_KING);
    const bomb = house.launch(c, x.id); // the great bomb, before it leaves (nuke.js)
    if (bomb)
      return {
        ok: true,
        why: `${c.who(x.id)} steps back from the switch. Nothing flies to ${bomb.at}.`,
        act: () => {
          bomb.stop();
          tell(c, `One call at night, and ${c.who(x.id)} puts the great bomb away. ${bomb.at} sleeps on.`, bomb.p);
        },
      };
    // only what you know of: a sign was told, or somebody sees his men
    const seen = (o) => o.signs?.some(Boolean) || o.armies.some((id) => c.armies.get(id)?.seen),
      ops = alive_ops(c, x.id, 'you').filter((o) => seen(o) && !o.armies.some((id) => c.armies.get(id)?.fight)),
      men = against(c, x.id, 'you').filter((a) => a.seen),
      to = c.places.get(ops[0]?.to || men[0]?.order.place);
    if (!to) return no('You know of no attack from there. Keep the call until one comes.');
    return {
      ok: true,
      why: `${c.who(x.id)} calls off the attack on ${to.name}.`,
      act: () => {
        if (ops[0]) c.do({ do: 'op', id: ops[0].id, what: 'stop', by: x.id });
        for (const a of against(c, x.id, 'you')) if (a.order.place === to.id) c._home(a);
        tell(c, `One call at night, and ${c.who(x.id)} calls off the attack on ${to.name}.`, to.p);
        ring(c, 'camp', to.p);
      },
    };
  },
  never_here(c, x) {
    if (!king_of(c, x)) return no(NO_KING);
    if (!(c.spies?.agents || []).some((a) => a.of === 'you' && !a.held)) return no('You have no spy who is free. Hire one first.');
    return {
      ok: true,
      why: `Your next spy mission there won’t get caught and leaves no trace. It waits ${N.secret.days} days for you.`,
      act: () => {
        put(c, { id: 'never_here', at: x.id, until: c.t + N.secret.days * DAY });
        tell(c, `Your next mission against ${c.who(x.id)} never happened.`, seat_of(c, x.id)?.p);
      },
    };
  },
  override: (c, x) =>
    in_fight(c, x, 'override', (b, s) => {
      const n = b.groups.filter((g) => g.side !== s && g.alive > 0 && g.state !== 'rout' && !g.quit && machines(b, g)).length;
      return n ? `${many(n, 'group')} of machines stand still for ${N.halt} seconds.`.replace(/^(1 group.*) stand /, '$1 stands ') : '';
    }),
  print_shop(c, x) {
    const q = c.land.pieces.get(x.id),
      pl = q && c.places.get(q.place);
    if (!q || q.dead || pl?.owner !== 'you') return no('Choose a building of yours.');
    if (q.kind !== 'house' || !UPGRADES[kind_of(q)] || kind_of(q) === 'house')
      return no('Only a workshop or an ordinary public building can be printed.');
    if (busy(c, pl)) return no('Wait until the siege is over.');
    if (!q.sound()) return no('Mend it first.');
    // begun already: its price is paid once and now once more. Else both at once
    const cmd = { do: 'upgrade', id: q.id, ...(x.path && { path: x.path }) },
      p = q.job ? { ok: true, cost: next_price(q) } : c.preview(cmd),
      base = p.cost,
      cost = Object.fromEntries(Object.entries(base).map(([k, n]) => [k, n * (q.job ? 1 : N.print)]));
    if (!p.ok) return { ...no(p.why), cost };
    const miss = lack(pl.store, cost);
    if (miss) return { ...no(`You need ${cost[miss]} ${miss}. You have ${Math.floor(pl.store[miss] || 0)}.`), cost };
    return {
      ok: true,
      why: `Step ${q.level + 1} stands at once, for double the price.`,
      cost,
      act: () => {
        if (!q.job) c.do(cmd);
        const now = c.land.pieces.get(q.id);
        pay(pl.store, base);
        if (pl.upgrades[0] !== q.id) c.do({ do: 'move_upgrade', id: q.id, to: 'first' });
        now.job[1] = 1e6; // the builders look at it in the next step, and find it done
        ring(c, 'block_up', q.p);
        tell(c, `Printed overnight: the next step at ${pl.name} stands.`, q.p);
      },
    };
  },
  old_debt(c, x) {
    const l = king_of(c, x);
    if (!l) return no(NO_KING);
    if (at_war(c, 'you', x.id)) return no('You are at war with them.');
    const r = rel(c, x.id, 'you'),
      P = rel(c, 'you', x.id).pact || {};
    if (!(P.ally > c.t || P.defend > c.t || (r.rows?.gift?.n || 0) > 0))
      return no('They owe you nothing. Send a gift, or promise to help each other.');
    const pl = seat_of(c, x.id);
    if (!pl || pl.siege || fight_at(c, pl)) return no('They need every man themselves now.');
    const units = clean(Object.fromEntries(Object.entries(pl.garrison).map(([k, n]) => [k, Math.floor(n * N.debt.part)]))),
      n = count(units);
    if (n < N.debt.least) return no('They have too few men themselves.');
    return {
      ok: true,
      why: `${n} of their men follow you for ${N.debt.days} days. Then they go home.`,
      act: () => {
        const got = c.do({ do: 'army', place: pl.id, units, name: `${l.short || l.name}'s men`, by: x.id }),
          a = c.armies.get(got.id);
        if (!a) return;
        a.owner = 'you';
        a.seen = true;
        a.food = Math.max(a.food, N.debt.days);
        a.back = null;
        put(c, { id: 'old_debt', at: x.id, army: a.id, units: { ...units }, n, out: 0, until: c.t + N.debt.days * DAY });
        tell(c, `${c.who(x.id)} pays an old debt: ${n_many(n, 'man stands', 'men stand')} ready for you at ${pl.name}.`, a.p);
        ring(c, 'camp', a.p, n);
      },
    };
  },
  deep_lie(c, x) {
    if (!king_of(c, x)) return no(NO_KING);
    const L = [...c.lords.values()].filter((o) => o.id !== x.id && o.alive !== false && rel(c, 'you', o.id).met && !at_war(c, x.id, o.id)),
      feel = (o) => rel(c, x.id, o.id).feel + rel(c, o.id, x.id).feel,
      o = x.other ? L.find((q) => q.id === x.other) : L.sort((p, q) => feel(q) - feel(p) || (p.id < q.id ? -1 : 1))[0];
    if (!o)
      return no(
        x.other
          ? 'Choose another king you have met, one who is not at war with the first.'
          : 'There is no second king you know who is still at peace with this one.',
      );
    return {
      ok: true,
      why: `${c.who(x.id)} and ${c.who(o.id)} think ${-N.lie.feel} worse of each other. One time in four they learn it was you.`,
      act: () => {
        feel_add2(c, x.id, o.id, 'lie', 'Heard a terrible thing about them', N.lie.feel);
        feel_add2(c, o.id, x.id, 'lie', 'Heard a terrible thing about them', N.lie.feel);
        const out = Math.floor(c.rnd() * N.lie.luck) === 0;
        if (out) {
          for (const id of [x.id, o.id]) feel_add2(c, id, 'you', 'lie', 'Lied about a friend', N.lie.mine);
          faith_add(c, 'you', N.lie.faith, 'The deep lie came out');
        }
        tell(
          c,
          out
            ? `${c.who(x.id)} and ${c.who(o.id)} quarrel, but they know now who began it. Your word is worth ${-N.lie.faith} less.`
            : `${c.who(x.id)} and ${c.who(o.id)} no longer speak to each other. Nobody asks why.`,
          seat_of(c, x.id)?.p,
          out ? 'bad' : 'good',
        );
      },
    };
  },
  one_voice(c, x) {
    const pl = own_city(c, x);
    if (!pl) return no(NO_CITY);
    const L = mine_in(c, pl.region).filter((q) => (q.calm ?? 100) < N.voice.calm);
    if (!L.length) return no(`Calm is ${N.voice.calm} or more here already. Use it on land you have just taken.`);
    return {
      ok: true,
      why: `Calm ${N.voice.calm} at least for ${N.voice.days} days. What you do for them in that time is what stays.`,
      act: () => {
        const had = {};
        for (const q of L) {
          had[q.id] = q.calm;
          q.calm = N.voice.calm;
          ring(c, 'trophy_up', q.p);
        }
        put(c, { id: 'one_voice', at: pl.region, had, until: c.t + N.voice.days * DAY });
        tell(c, `One voice speaks in every house around ${pl.name}. All is quiet for ${N.voice.days} days.`, pl.p);
      },
    };
  },
  scorched(c, x) {
    const pl = own_city(c, x);
    if (!pl) return no(NO_CITY);
    if (!pl.siege) return no('No enemy surrounds this city.');
    if (fight_at(c, pl)) return no('The fight has begun.');
    const L = [...c.armies.values()].filter(
        (a) =>
          a.owner === pl.siege.by &&
          !a.sea &&
          (a.id === pl.siege.army || (a.order?.place === pl.id && Math.hypot(a.p.x - pl.p.x, a.p.y - pl.p.y) < 80)),
      ),
      H = c.land.of_place(pl.id).filter((q) => q.kind === 'house' && !q.dead && q.sub !== 'hall' && !WONDERS[q.sub]),
      far = (q) => Math.hypot(q.p.x - pl.p.x, q.p.y - pl.p.y),
      lost = H.sort((a, b) => far(b) - far(a) || a.id - b.id).slice(0, Math.ceil(H.length * N.scorch));
    return {
      ok: true,
      why: `Their food and siege engines burn. So do ${many(lost.length, 'house')} of yours.`,
      act: () => {
        for (const a of L) {
          a.food = 0;
          a.supply = 0;
          a.engines = {};
          a.making = null;
          ring(c, 'fire', a.p);
        }
        for (const q of lost) {
          q.hp = 0;
          q.dead = true;
          ring(c, 'fire', q.p);
        }
        c.land.rev++;
        c._stands.delete(pl.id);
        forget(c.land, new Set(lost.map((q) => q.id)), true); // no undo brings them back
        const gone = Math.floor(pl.people * N.scorch);
        pl.people -= gone;
        pl.mood = Math.max(0, pl.mood - 5);
        tell(c, `The fields around ${pl.name} burn. The enemy has no bread and no siege engines, and you have lost a fifth of the city.`, pl.p);
      },
    };
  },
};
function in_fight(c, x, id, words) {
  const f = c.fights.find((q) => q.id === x.id);
  if (!f || !f.owner?.includes('you')) return no('Only in a fight of your own.');
  if (f.sea || f.battle?.sea) return no('It does not work at sea.');
  if (!f.far) return no('Wait until the fight has begun.');
  const b = f.battle;
  if (!b) return no('Go to the fight first.');
  if (b.over !== '') return no('This fight is over.');
  const s = f.owner.indexOf('you'),
    why = words(b, s);
  if (!why) return no('They have no machines here. Keep it for tanks and robots.');
  return { ok: true, why, act: () => void far_plus(c, f, { s, boon: id }) };
}

// ---------------------------------------------------------------- the order
const aim = (t) => (t && typeof t === 'object' ? { ...t, id: t.id ?? t.place ?? t.king ?? t.piece ?? t.army ?? t.fight } : { id: t });
export const BOON_ops = {
  weight: { house_power: 2 },
  house_power(c, cmd, by) {
    if (by !== 'you') return no('These powers are yours alone.');
    if (!c.full || !c.boon) return no('Your house has no such powers.');
    if (cmd.pick !== undefined) return pick(c, cmd.pick);
    const r = Object.hasOwn(ROW, cmd.power || '') ? ROW[cmd.power] : null;
    if (!r) return no('Which power?');
    if (!c.boon.have.includes(r.id))
      return no(c.boon.picks[r.age] ? 'You took another power in that age.' : 'Your house does not have this power yet.');
    const left = (c.boon.ready[r.id] || 0) - c.t;
    if (left > 0) return no(`It rests. Ready again in ${days(left)}.`);
    const p = DO[r.id](c, aim(cmd.target));
    if (!p.ok) return p;
    return {
      ...p,
      detail: { ...p.detail, wait: r.wait },
      act: () => {
        c.boon.ready[r.id] = c.t + r.wait * DAY;
        p.act();
      },
    };
  },
};

// ---------------------------------------------------------------- what runs, and how it ends
// as many of yours of one kind go home: first from where they stood, then from the armies, then from anywhere
function send_home(c, kinds, n, first, not = null) {
  const L = [c.places.get(first)?.garrison, ...[...c.armies.values()].filter((a) => a.owner === 'you' && a !== not && !a.fight).map((a) => a.units)];
  for (const pl of c._list()) if (pl.owner === 'you' && pl.id !== first && !fight_at(c, pl)) L.push(pl.garrison);
  const got = {};
  for (const u of L)
    for (const k of kinds) {
      const m = Math.min(n, u?.[k] || 0);
      if (!m) continue;
      u[k] -= m;
      if (!u[k]) delete u[k];
      got[k] = (got[k] || 0) + m;
      n -= m;
    }
  for (const a of [...c.armies.values()]) if (a.owner === 'you' && a !== not && !a.fight && !a.sea && !count(a.units)) c._end_army(a);
  return got;
}
const add_to = (g, u) => {
  for (const k in u) g[k] = (g[k] || 0) + u[k];
};
function send_back(c, king) {
  for (const o of alive_ops(c, king, 'you')) c.do({ do: 'op', id: o.id, what: 'stop', by: king });
  for (const a of against(c, king, 'you')) c._home(a);
}
const END = {
  // a fight at the place takes its share of them before they can go
  oath_call(c, o) {
    const pl = c.places.get(o.place),
      f = pl && fight_at(c, pl);
    if (f && o.g === undefined) o.g = o.was || count(pl.garrison);
    if (!f) {
      if (o.g !== undefined) {
        o.n = Math.round(o.n * Math.min(1, count(pl.garrison) / Math.max(1, o.g)));
        delete o.g;
      }
      o.was = count(pl.garrison);
    }
    if (f || (o.until > c.t && pl.owner === 'you')) return;
    drop(c, o);
    if (pl.owner !== 'you') return; // the city is lost, and they with it
    const n = count(send_home(c, [o.kind], o.n, pl.id));
    pl.people = Math.max(pl.people, Math.min(pl.people + n, Math.max(pl.room || 0, pl.people)));
    if (n)
      tell(c, `The oath is kept: ${n === 1 ? 'one man' : `${n_many(n, 'man', 'men')}`} of ${pl.name} ${n === 1 ? 'goes' : 'go'} home.`, pl.p, '');
  },
  kings_peace(c, o) {
    const w = war_of(c, 'you', o.at),
      l = c.lords.get(o.at),
      new_war = w && w.id !== o.war;
    if (!l || l.alive === false || o.until <= c.t) return drop(c, o);
    const you = new_war ? w.a.includes('you') : against(c, 'you', o.at).length || alive_ops(c, 'you', o.at).some((q) => q.gone);
    if (!you) return void (new_war && drop(c, o));
    // a new war has cost 25 already, for the broken truce (relations.js)
    faith_add(c, 'you', N.peace.faith + (new_war ? 25 : 0), "You broke the king's peace");
    for (const r of [rel(c, 'you', o.at), rel(c, o.at, 'you')]) r.truce = 0;
    drop(c, o);
    tell(c, `You broke the king's peace with ${c.who(o.at)}. Your word is worth ${-N.peace.faith} less.`, null, 'bad');
  },
  grand_bribe(c, o) {
    const pl = c.places.get(o.at),
      f = fight_at(c, pl);
    if (f) o.fought = 1;
    if (f || (!o.fought && o.until > c.t && pl.owner === o.by)) return;
    drop(c, o);
    const home = pl.owner === o.by ? pl : seat_of(c, o.by);
    if (home && home.owner === o.by) add_to(home.garrison, o.units);
  },
  // who disappeared outside a fight stands somewhere else with you, and goes home too
  old_debt(c, o) {
    const a = c.armies.get(o.army),
      n = a ? count(a.units) : 0;
    if (n < o.n && !o.fought && !a?.fight) o.out += o.n - n;
    if (n !== o.n && a) o.n = n;
    if (!a) o.n = 0;
    o.fought = a?.fight ? 1 : 0;
    if (a?.fight || a?.sea || (o.until > c.t && (a || o.out))) return;
    drop(c, o);
    const home = seat_of(c, o.at),
      with_it = a ? Object.keys(o.units).reduce((m, k) => m + Math.min(o.units[k], a.units[k] || 0), 0) : 0,
      gone = Math.min(o.out, count(o.units) - with_it),
      back = gone > 0 ? send_home(c, Object.keys(o.units), gone, '', a) : {};
    if (home?.owner === o.at) add_to(home.garrison, back);
    if (!a) return;
    // men of yours who joined them stay with you
    const own = {};
    for (const k in a.units) {
      const more = a.units[k] - (o.units[k] || 0);
      if (more > 0) own[k] = more;
    }
    for (const k in own) a.units[k] -= own[k];
    clean(a.units);
    if (count(own) && seat(c)) add_to(seat(c).garrison, own);
    const op = op_of(c, a.id);
    if (op) op.armies = op.armies.filter((id) => id !== a.id);
    if (a.hero) {
      const h = c.heroes.get(a.hero);
      h.army = 0;
      h.place = seat(c)?.id || '';
      a.hero = '';
    }
    tell(c, `The debt is paid. ${c.who(o.at)}'s men go home.`, a.p, '');
    if (!count(a.units) || !c.lords.get(o.at)?.alive) return void c.armies.delete(a.id);
    a.owner = o.at;
    c._home(a);
  },
  full_steam(c, o) {
    if (o.rest <= c.t) return drop(c, o);
    if (o.until <= c.t && !o.told) {
      o.told = 1;
      tell(c, `The workshops of ${c.places.get(o.at).name} rest for a day.`, c.places.get(o.at).p, '');
    }
  },
  one_voice(c, o, dt) {
    for (const id in o.had) {
      const pl = c.places.get(id);
      if (pl.owner !== 'you') {
        delete o.had[id];
        continue;
      }
      // calm you give them meanwhile is theirs to keep (the slow drift of the city is far less than this in one look)
      const given = pl.calm - (o.last?.[id] ?? pl.calm);
      if (given >= 5) o.had[id] = Math.min(100, o.had[id] + given);
      // what they truly think goes its own way in the meantime
      o.had[id] = Math.max(0, Math.min(100, o.had[id] + (calm_step(c, { ...pl, calm: o.had[id] }, 0).n * dt) / DAY));
      pl.calm = o.until <= c.t ? o.had[id] : Math.max(N.voice.calm, o.had[id]);
      (o.last ||= {})[id] = pl.calm;
    }
    if (o.until > c.t) return;
    drop(c, o);
    const L = Object.keys(o.had).map((id) => c.places.get(id));
    if (L.length)
      tell(c, `They may speak again around ${L[0].name}. Calm there is ${Math.round(L[0].calm)} now.`, L[0].p, L[0].calm < 60 ? 'warn' : 'good');
  },
};
export function boon_step(c, dt = EVERY) {
  if (!c.full || !c.boon?.on) return;
  for (const o of [...c.boon.on]) {
    if (END[o.id]) END[o.id](c, o, dt);
    else if (o.until <= c.t) drop(c, o);
  }
  for (const id in c.boon.last) if (c.t - c.boon.last[id].t > N.letter.days * DAY) delete c.boon.last[id];
  offer(c);
}
on_slot('boon_step', boon_step);
Object.assign(house, { boon, offer_kept, unseen, flow: boon_flow, mood: boon_mood, put: boon_put, acts: (c, kind, hit) => boon_acts(c, kind, hit) }); // see leaf.js

// ---------------------------------------------------------------- where they stand
const ON_CARD = { city: ['city', 'siege'], taken: ['city'], foreign: ['foreign', 'king'], army: ['army'], work: ['piece'] },
  PIECES = ['building', 'home', 'market', 'soldiers', 'school', 'wall'];
const act_of = (c, r, target) => {
  const cmd = { do: 'house_power', power: r.id, target },
    p = c.preview(cmd);
  return p.ok ? { n: 'power-' + r.id, t: r.name, s: p.why, ic: r.ic, cmd } : null;
};
const ready_on = (c, on) => (c.full && c.boon?.have ? BOONS.filter((r) => on.includes(r.on) && boon_ready(c, r.id)) : []);
// Buttons for a card, at most two, and none that would only say no.
export function boon_acts(c, kind, hit) {
  const L = ready_on(c, ON_CARD[kind] || (PIECES.includes(kind) ? ['piece'] : []));
  if (!L.length) return [];
  const pl = hit.place || c.land.pieces.get(hit.piece)?.place,
    king = c.places.get(pl)?.owner,
    at = (r) => (r.on === 'king' ? king : r.on === 'army' ? hit.army : r.on === 'piece' ? hit.piece : pl);
  return L.map((r) => act_of(c, r, at(r)))
    .filter(Boolean)
    .slice(0, 2);
}
export const boon_king = (c, id) =>
  ready_on(c, ['king'])
    .map((r) => act_of(c, r, id))
    .filter(Boolean)
    .slice(0, 2);
// for the bar of a fight: the same shape as the powers of a battle
export function boon_fight(c, f) {
  if (!c.full || !f || !c.boon?.have) return [];
  return BOONS.filter((r) => r.on === 'fight' && c.boon.have.includes(r.id)).map((r) => {
    const cmd = { do: 'house_power', power: r.id, target: f.id },
      p = c.preview(cmd);
    return { id: r.id, name: r.name, words: r.help, ok: p.ok, why: p.why, wait: 0, left: boon_ready(c, r.id) ? 1 : 0, good: false, house: cmd };
  });
}
export function boon_view(c) {
  const B = c.boon;
  return {
    offer: boon_offers(c),
    rows: (B?.have || []).map((id) => {
      const r = ROW[id],
        left = Math.max(0, (B.ready[id] || 0) - c.t);
      return { ...r, ready: !left, left, text: left ? `Ready again in ${days(left)}` : 'Ready', now: running(c).filter((o) => o.id === id).length };
    }),
  };
}

// ---------------------------------------------------------------- a test player: takes what fits him, and uses one when it helps
const LIKES = {
  warlord: ['war_cry', 'oath_call', 'grand_bribe', 'iron_will', 'airlift', 'override', 'scorched'],
  peaceful: ['good_word', 'kings_peace', 'new_law', 'full_steam', 'old_debt'],
};
export function bot_boon(c, style = 'steady') {
  const O = boon_offers(c);
  if (O) {
    const r = O.list.find((x) => LIKES[style]?.includes(x.id)) || O.list[(c.seed + O.age) % O.list.length];
    return c.do({ do: 'house_power', pick: r.id }).ok;
  }
  const use = (power, target) =>
      boon_ready(c, power) && c.preview({ do: 'house_power', power, target }).ok && c.do({ do: 'house_power', power, target }).ok,
    L = c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
    low = L.reduce((a, q) => ((q.calm ?? 100) < (a?.calm ?? 45) ? q : a), null),
    f = c.fights.find((q) => q.owner?.includes('you') && q.battle);
  for (const q of L) if (q.siege && (use('oath_call', q.id) || (count(q.garrison) < 20 && use('scorched', q.id)))) return true;
  if (f && (use('override', f.id) || use('iron_will', f.id) || use('war_cry', f.id))) return true;
  if (low && (use('new_law', low.id) || use('one_voice', low.id))) return true;
  for (const l of c.lords.values()) {
    if (use('good_word', l.id)) return true;
    if (use('red_telephone', l.id) || use('red_letter', l.id)) return true;
    if (at_war(c, 'you', l.id) && (use('kings_peace', l.id) || use('deep_lie', l.id))) return true;
  }
  const S = seat(c);
  if (S && (use('full_steam', S.id) || (S.store.food > 200 && use('open_barns', S.id)))) return true;
  for (const q of L) if (use('barn_raising', q.id)) return true;
  for (const id of L.flatMap((q) => q.upgrades || [])) if (use('great_effort', id) || use('print_shop', id)) return true;
  return false;
}
