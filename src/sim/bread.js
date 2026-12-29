// What men of yours take with them when they march: one sum for the order `army`, the plan of an attack, the Army drawer and orders to many places at once.
//   days_for(c, there, camp)   how many days of food a way asks for (seconds on the road, seconds before the walls). At least FEW, at most what a man can carry (war.js bag_of)
//   pack_of(c, pl, men, days)  the food that leaves the stores of pl for them. Never more than 7 in 10 of what lies there
//   takes(c, rows, more)       rows [{pl, men, food}] and more {wood, gold ..}: {goods: {food, wood ..}, left: {food, wood ..}, days, short, text} in words for the player
import { Defs } from './defs.js';
import { bag_of } from './war.js';
import { n_many } from './leaf.js';
import { seat } from './seat.js';

const DAY = Defs.CITY.day,
  FULL = 2.5, // days of food below which men get slower and lose heart (war.js, supply)
  SOON = 2; // days: when less is left at home, it is said
export const FEW = 4;
export const days_for = (c, there, camp = 0) => Math.min(bag_of(c), Math.max(FEW, (there + camp) / DAY + FULL, (2 * there + camp) / DAY + 0.5));
export const pack_of = (c, pl, men, days = FEW) => (men > 0 ? Math.min(Math.min(days, bag_of(c)) * men, Math.max(0, pl.store.food * 0.7)) : 0);

const list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
// home: the place whose stores pay when no row says one (the men have their food already)
export function takes(c, rows, more = {}, home = null) {
  const at = new Map(), // stores that many places share count once
    o = { goods: { food: 0 }, left: {}, days: 99, short: '', text: '' },
    G = o.goods;
  for (const k in more) G[k] = Math.round(more[k]);
  for (const r of rows) {
    const s = r.pl.store,
      x = at.get(s) || at.set(s, { pl: r.pl, food: 0, men: 0 }).get(s),
      n = Math.min(r.food, Math.max(0, s.food - x.food));
    x.food += n;
    x.men += r.men;
    G.food += n;
  }
  for (const [s, x] of at) {
    // those who have gone no longer eat at home
    let flow = x.men * Defs.CITY.eats;
    for (const q of c._list()) if (q.owner === 'you' && q.store === s) flow += q.flow?.food || 0;
    const left = s.food - x.food,
      d = flow >= 0 ? 99 : left / -flow;
    if (d < o.days) {
      o.days = d;
      if (d < SOON) o.short = `${x.pl.name} then has food for ${d < 1 ? 'less than a day' : n_many(Math.floor(d), 'day')}.`;
    }
  }
  const main = [...at.values()].sort((a, b) => b.food - a.food)[0]?.pl || rows[0]?.pl || home || seat(c);
  G.food = Math.ceil(G.food - 1e-9);
  const W = Object.keys(G).filter((k) => G[k] >= 1);
  for (const k of W) o.left[k] = Math.max(0, Math.floor((main?.store[k] || 0) - G[k]));
  if (W.length) o.text = `Taken now: ${list(W.map((k) => `${G[k]} ${k}`))}. ${list(W.map((k) => `${o.left[k]} ${k}`))} ${W.length === 1 ? 'stays' : 'stay'} at home.${o.short ? ' ' + o.short : ''}`;
  return o;
}
