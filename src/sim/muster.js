// Who lays down his tools when soldiers are raised, and where the men of a village that joined you sleep.
//   leave_work(c, pl, n)          n people of pl become soldiers: { order, gold, food } - the order of the trades in which the least useful work ends first,
//                                 and what a day changes. Those without work go before anybody. Wishes (pl.want) stay as they are: when people come, the empty jobs fill again
//   raise_day(c, pl, kind, n, crew) the same with the pay: { gold: [now, then], food: [now, then], text }, '' when nothing changes that one would notice
//   lodge(c, pl), lodge_second(c) pl.lodge: men who came with their village keep their own houses. It shrinks as your men fall or are let go
import { Defs } from './defs.js';
import { stands, count, beds } from './city.js';
import { sums, flow_all } from './explain.js';
import { joined } from './realm.js';
import { pay_more } from './worth.js';

// Work whose use is all in the numbers of the day. A tavern, a smithy or a school is never emptied because its gold is 0
const PLAIN = new Set(['farm', 'mill', 'bakery', 'butcher', 'pasture', 'hunter', 'fisher', 'orchard', 'dairy', 'woodcutter', 'quarry', 'mine', 'market']),
  WORTH = { gold: 1, food: 0.5, wood: 0.6, stone: 0.9, iron: 2.4 }; // as in the shops (CITY.price)
const worth = (pl, f, cap) => {
  let v = 0;
  for (const k in WORTH) v += f[k] * WORTH[k] * (k !== 'gold' && f[k] > 0 && cap?.[k] && pl.store[k] >= cap[k] * 0.97 ? 0.1 : 1); // what no longer fits is worth little
  return v + Math.min(0, f.food) * 1.5; // hunger is worse than an empty purse
};
export function leave_work(c, pl, n, look = null) {
  const s = stands(c, pl),
    a = sums(c, pl, s),
    at = (order) => sums(c, pl, s, { people: pl.people - n, order });
  let order = [...pl.order],
    b = at(order),
    v = worth(pl, b.f, b.cap);
  const fewer = () => a.jobs.some((j) => j.n > (b.jobs.find((x) => x.id === j.id)?.n || 0));
  if (n > 0 && fewer())
    for (let i = 0, front = 0; i < 3; i++) {
      // one trade more goes to the end of the line, or just before those that are there already
      let best = null;
      for (const j of a.jobs) {
        if (!j.n || !PLAIN.has(j.id) || !order.includes(j.id) || order.indexOf(j.id) >= order.length - front) continue;
        const o = order.filter((k) => k !== j.id);
        o.splice(o.length - front, 0, j.id);
        const x = at(o),
          w = worth(pl, x.f, x.cap);
        if (w > v + 0.05) [best, v] = [{ o, x }, w];
      }
      if (!best) break;
      order = best.o;
      b = best.x;
      front++;
    }
  const hands = (x) => x.jobs.reduce((m, j) => m + (look.includes(j.id) ? j.n : 0), 0); // look: so many work in these trades, before and after
  return { order, gold: b.f.gold - a.f.gold, food: b.f.food - a.f.food, ...(look && { hands: [hands(a), hands(b)] }) };
}
const kept = new WeakMap(); // the drawer asks for every kind of soldier: the work they leave is the same. Only for showing
function shown(c, pl, n) {
  const now = [pl.id, Math.floor(c.t / 2), pl.people, pl.order, JSON.stringify(pl.want)].join();
  let K = kept.get(c);
  if (K?.now !== now) kept.set(c, (K = { now, by: new Map() }));
  return K.by.get(n) || K.by.set(n, leave_work(c, pl, n)).get(n);
}
export function raise_day(c, pl, kind, n, crew = 1) {
  const L = shown(c, pl, n * crew),
    now = joined(c, pl) ? flow_all(c) : sums(c, pl).f,
    gold = [now.gold, now.gold + L.gold - pay_more(c, kind, n)].map(Math.round),
    food = [now.food, now.food + L.food - n * Defs.CITY.eats].map(Math.round),
    sign = (x) => (x > 0 ? '+' : x < 0 ? '\u2212' : '') + Math.abs(x),
    said = [
      gold[0] !== gold[1] && `gold ${sign(gold[0])} to ${sign(gold[1])}`,
      Math.abs(food[0] - food[1]) >= 3 && `food ${sign(food[0])} to ${sign(food[1])}`,
    ].filter(Boolean);
  return { gold, food, text: said.length ? `A day: ${said.join(', ')}.` : '' };
}
export const lodge = (c, pl) => {
  pl.lodge = count(pl.garrison);
  pl.lodge_of = c.soldiers();
};
export function lodge_second(c) {
  let S = -1;
  for (const q of c._list()) {
    if (!q.lodge) continue;
    if (S < 0) S = c.soldiers();
    if (S < q.lodge_of) q.lodge *= S / q.lodge_of;
    q.lodge_of = S;
    if (q.lodge < 1) {
      delete q.lodge;
      delete q.lodge_of;
    }
  }
}
// beds of a village that its own men have in their houses, on top of the beds anybody may use
export const own_beds = (c, q) => (q.lodge ? Math.max(0, Math.round(q.lodge) - beds(c, q)) : 0);
export function no_beds(c, n) {
  const at = c.mine().map((q) => own_beds(c, q)).reduce((a, b) => a + b, 0),
    free = Math.max(0, c.room_left()),
    all = c.soldiers() - at, // those who sleep in the beds for everybody
    away = c.away();
  return `No beds for ${n} more soldier${n === 1 ? '' : 's'}: ${free} are free. ${all} men sleep in them${away ? `, the ${away} on the march too` : ''}${at ? `; ${at} more live in their own village` : ''}. A barracks has 12.`;
}
