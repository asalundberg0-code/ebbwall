// What your kingdom learns. An age is a list of inventions in clear lines; each one changes a rule, opens a choice or makes a better soldier.
// c.research = { now, queue, done, points, part, purse, lords }   now = the invention in work, points = learning put into it so far.
// A later age is one more entry in AGES (its techs, and `needs` = how many inventions of the age before open its door) plus pictures in ui/research.js.
// Hooks: has(c, id) is the only question the rest of the game asks. Numbers that a rule needs stand in ART.
import { Defs } from './defs.js';
import { stands, flows, count, mood_of, aim_of } from './city.js';
import { holder, work_of, reign } from './people.js';
import { wonder_of, WONDERS } from './wonders.js';

const C = Defs.CITY, clamp = (v, a, b) => v < a ? a : v > b ? b : v, no = why => ({ ok: false, why });
// The numbers of the inventions, in one place.
export const ART = {
  plough: { hands: 1 }, three: { spring: 15 }, collar: { speed: 1.5, wait: 80 }, saw: { wood: 16 }, fodder: { meat: 6, milk: 3 },
  barrow: { speed: 1.5 }, jetty: { room: 2 }, crane: { mend: 1.5 }, arch: { mood: 4 }, stones: { harm: 1.18 }, buttress: { time: 0.75, cost: 0.8 }, rings: { coat: 1.18, nerve: 0.2 },
  guilds: { gold: 2.5 }, loom: { gold: 6 }, bellows: { iron: 7 }, bills: { buy: 0.8, sell: 1.5 }, clock: { workers: 0.07 }, cog: { gold: 14 },
  stirrup: { harm: 1.25 }, longbow: { harm: 1.22 }, train: { reach: 140, bag: 9 }, windlass: { harm: 1.35 }, trebuchet: { stone: 1.6 }, plate: { coat: 1.25 },
  survey: { mood: 5 }, hospital: { back: 0.25 }, paper: { known: 0.6 }, glasses: { rate: 1.5 }, university: { each: 6 }, printing: { rate: 1.4, mood: 4 },
};
export const COST = [0, 22, 58, 110, 180, 260, 350];                 // learning, by how far along the tree it stands
const t = (id, name, line, col, lane, needs, does, story) => ({ id, name, line, col, lane, needs, cost: COST[col], does, story });
export const AGES = [
  { id: 'medieval', name: 'The Middle Ages', needs: 0,
    lines: [['food', 'Land and food'], ['stone', 'Building and stone'], ['trade', 'Craft and trade'], ['war', 'War'], ['mind', 'Learning']],
    techs: [
      t('plough', 'Heavy plough', 'food', 1, 0, [], 'A farm needs three farmers, no longer four, for the same harvest.', 'An iron blade that turns the heavy soil over, instead of only scratching it.'),
      t('three', 'Three fields', 'food', 2, 0, ['plough'], 'Peas and beans in spring: a farm brings 28 food a day then, no longer 13.', 'One field for wheat, one for beans, one to rest. Next year they change places.'),
      t('collar', 'Horse collar', 'food', 3, 0, ['three'], 'Your carts drive half as fast again and leave villages and camps sooner.', 'It lies on the shoulders and lets the horse breathe. One horse now pulls what four pulled.'),
      t('fodder', 'Hay for the winter', 'food', 4, 1, ['three'], 'Pastures give as much in winter as in summer.', 'Meadows are mown twice and the hay is stacked. The herd no longer goes to the butcher in autumn.'),
      t('saw', 'Mill gears', 'food', 4, 0, ['collar'], 'Every mill also saws wood: 16 a day from spring to autumn.', 'Wooden teeth turn the wheel\'s slow walk into work for a saw, a hammer or a stone.'),
      t('barrow', 'Wheelbarrow', 'stone', 1, 0, [], 'Your builders improve buildings half as fast again.', 'One man and one wheel instead of two men and a stretcher.'),
      t('jetty', 'Leaning houses', 'stone', 2, 1, ['barrow'], 'Timber and stone houses have room for 2 more people each.', 'The upper floor leans out over the street, where nobody pays for the ground.'),
      t('crane', 'Treadwheel crane', 'stone', 3, 0, ['barrow'], 'Opens the Great Tower and the Grand Arena. Masons mend half as fast again.', 'Two men walk inside a wheel and lift what sixty could not.'),
      t('arch', 'Pointed arch', 'stone', 4, 0, ['crane'], 'Opens the Cathedral. A chapel lifts the mood of its place by 4 more.', 'Two curves that meet in a point carry more than a round one, and let the light in.'),
      t('stones', 'Murder holes', 'stone', 4, 1, ['crane'], 'Defenders on your walls do 18% more harm.', 'A gallery on stone brackets, with holes in its floor. What falls through them is not friendly.'),
      t('buttress', 'Flying buttress', 'stone', 5, 0, ['arch'], 'Opens the Royal Palace. Great works take a quarter less time and a fifth less of all goods.', 'A stone arm that holds the wall from outside, so that the wall can be all window.'),
      t('rings', 'Rings of walls', 'stone', 5, 1, ['stones'], 'Defenders behind your walls stand 18% more, and are slow to lose heart.', 'A lower wall before a higher one. Who climbs the first stands in the light of the second.'),
      t('guilds', 'Guilds', 'trade', 1, 0, [], 'Your market earns 2.5 gold a day more for every kind of craft in the place.', 'Bakers, smiths and brewers swear to do good work, and to each other.'),
      t('loom', 'Horizontal loom', 'trade', 2, 0, ['guilds'], 'Wool is sold as cloth: every pasture earns 6 gold a day.', 'With the feet on the treadles both hands are free, and the cloth grows three times as fast.'),
      t('bellows', 'Water bellows', 'trade', 3, 1, ['guilds'], 'Every smithy also makes 7 iron a day, without a mine.', 'A water wheel breathes for the fire. Even poor red earth gives iron now.'),
      t('bills', 'Bills of exchange', 'trade', 3, 0, ['loom'], 'At the market you buy a fifth cheaper and sell for half as much again.', 'A letter that says who owes whom. Robbers cannot spend it.'),
      t('clock', 'Tower clock', 'trade', 5, 1, ['bellows'], '77 of 100 people can work, no longer 70: everybody knows the hour.', 'A falling weight, a wheel that stops it sixty times a minute, and a bell.'),
      t('cog', 'Cogs and compass', 'trade', 5, 0, ['bills'], 'Opens the Great Harbour. Your home market earns 14 more gold a day.', 'A round ship with one big sail, and a needle that knows north in the fog.'),
      t('longbow', 'Longbow', 'war', 1, 0, [], 'Your archers do 22% more harm.', 'Yew, as tall as the man. It takes ten years to learn, so boys begin early.'),
      t('stirrup', 'Stirrup and lance', 'war', 2, 0, [], 'Your riders and knights do 25% more harm.', 'With his feet held, a rider strikes with the weight of the horse.'),
      t('train', 'Baggage train', 'war', 2, 1, ['longbow'], 'Carts reach your armies up to 140 tiles away, no longer 95, and an army carries food for 9 days.', 'Ovens on wheels, spare shoes, and a clerk who counts them.'),
      t('windlass', 'Crossbow windlass', 'war', 3, 1, ['longbow'], 'Your crossbowmen do 35% more harm.', 'A crank bends a steel bow no arm could bend.'),
      t('trebuchet', 'Trebuchet', 'war', 4, 1, ['windlass', 'crane'], 'Your stone throwers hit walls and towers 60% harder.', 'A falling box of earth throws a stone as heavy as a man, and hits the same place twice.'),
      t('plate', 'Plate armour', 'war', 5, 0, ['stirrup', 'bellows'], 'Your swordsmen and knights stand 25% more.', 'Forty plates, each made for one man. An arrow slides off.'),
      t('survey', 'The great survey', 'mind', 1, 0, [], 'Every tax is easier to bear: the mood rises by 5 wherever people pay.', 'Every field, ox and mill is written down once. Nobody is asked to pay twice.'),
      t('hospital', 'Hospital', 'mind', 2, 0, ['survey'], 'One in four of your fallen lives, and comes back to the nearest place of yours.', 'Clean linen, wine on the wound, and a bed for each.'),
      t('paper', 'Paper', 'mind', 3, 0, ['survey'], 'What another lord knows already costs you 40% less learning.', 'Rags, water and a sieve. A letter no longer costs a sheep.'),
      t('glasses', 'Spectacles', 'mind', 4, 0, ['paper'], 'Opens the Great Library. Scriptoria teach half as much again.', 'Two ground stones on the nose, and an old scribe reads for twenty years more.'),
      t('university', 'University', 'mind', 5, 0, ['glasses'], 'Your home and every castle of yours bring 6 learning a day.', 'Masters and pupils swear an oath together and argue until dark.'),
      t('printing', 'Printing', 'mind', 6, 0, ['university', 'bellows'], 'All learning goes 40% faster, and people are glad of the news: mood 4 up.', 'Letters cast in lead, ink that sticks, and a press that once made wine.'),
    ] },
  { id: 'gunpowder', name: 'The age of gunpowder', needs: 24, lines: [], techs: [], door: 'Beyond: the age of gunpowder' },
];
export const TECH = {}; for (const A of AGES) for (const x of A.techs) { TECH[x.id] = x; x.age = A.id; }
export const LINES = Object.fromEntries(AGES.flatMap(A => A.lines));
export const QUEUE = 3, PURSE = 45;                                  // so much learning waits when nobody has said what to study

export const research0 = () => ({ now: '', queue: [], done: [], points: 0, part: {}, purse: 10, lords: {} });
export function research_new(c) { const R = c.research ||= research0(); R.queue ||= []; R.done ||= []; R.part ||= {}; R.points ||= 0; R.purse ||= 0; R.lords ||= {}; c._known = null; return R; }
// The one question. Kept as a set, made again when the list has grown.
export function has(c, id) { const D = c.research?.done; if (!D || !D.length) return false; let K = c._known; if (!K || K.of !== D || K.n !== D.length) { K = c._known = new Set(D); K.of = D; K.n = D.length; } return K.has(id); }
export const knows = (c, owner, id) => owner === 'you' ? has(c, id) : !!c.research?.lords[owner]?.done.includes(id);
export const price = (c, id) => Math.round(TECH[id].cost * (has(c, 'paper') && Object.entries(c.research.lords).some(([k, l]) => c.lords.get(k)?.alive && l.done.includes(id)) ? ART.paper.known : 1));
const put_in = (c, id) => { const R = c.research; return id === R.now ? R.points : R.part[id] || 0; };
export const got_of = (c, id) => c.research ? put_in(c, id) : 0;
export const open = (c, id) => !!TECH[id] && !has(c, id) && TECH[id].needs.every(n => has(c, n));
// everything that must come first, the nearest first, itself last
export function path_to(c, id) { const out = [], go = k => { if (has(c, k) || out.includes(k)) return; for (const n of TECH[k].needs) go(n); out.push(k); }; go(id); return out; }

// ---------------------------------------------------------------- where learning comes from, a day. The rows add up to the sum.
export function learning(c, rows = null) {
  let all = 0; const put = (text, n, place = '') => { if (!n) return; all += n; if (rows) rows.push({ text, n, place }); };
  put('Talk at your court', 5);
  for (const pl of c._list()) {
    if (pl.owner !== 'you' || pl.kind === 'site') continue;
    const s = stands(c, pl), full = k => { const j = pl.jobs.find(x => x.id === k); return j && j.max ? j.n / j.max : 0; }, shut = pl.siege ? 0.5 : 1, n = s.n.scriptorium || 0;
    if (n) put(n > 1 ? `Scriptoria of ${pl.name}` : `The scriptorium of ${pl.name}`, (s.up?.learn || 0) * (1 + (n - 1) * 0.5) / n * full('scriptorium') * shut * (has(c, 'glasses') ? ART.glasses.rate : 1), pl.id);       // a second one in the same place finds fewer who can read
    if (s.n.chapel) put(`${s.n.chapel > 1 ? 'Chapels' : 'The chapel'} of ${pl.name}`, Math.min(4, 2 + s.n.chapel) * (pl.kind === 'village' ? 0.5 : Math.max(0.3, full('chapel'))) * shut, pl.id);
    if (has(c, 'university') && (pl.kind === 'home' || pl.kind === 'castle')) put(`The masters of ${pl.name}`, ART.university.each * shut, pl.id);
  }
  const p = holder(c, 'priest'); if (p) put(`${p.name} the priest teaches`, work_of(c, p) * 0.4);
  const r = c.house && reign(c); if (r?.traits?.includes('clever')) put(`${r.name} is clever`, 3);
  if (has(c, 'printing')) put('Printed books', all * (ART.printing.rate - 1));
  return all;
}
export const learn_rate = c => c._learn && c._learn.n === c.n ? c._learn.v : (c._learn = { n: c.n, v: learning(c) }).v;
export const two_at_once = c => !!wonder_of(c, 'library');
// seconds until it is known, at the pace of today; those before it in the row count too
export function wait_for(c, id) {
  const R = c.research, v = learn_rate(c) / C.day; if (v <= 0) return Infinity;
  const L = [R.now, ...R.queue].filter(Boolean), i = L.indexOf(id), rest = k => Math.max(0, price(c, k) - put_in(c, k));
  if (i < 0) return rest(id) / v; if (two_at_once(c)) return rest(id) / v + (i > 1 ? rest(L[i - 1]) / v : 0);
  let n = 0; for (let k = 0; k <= i; k++) n += rest(L[k]); return n / v;
}

function next_one(c) { const R = c.research; while (!R.now && R.queue.length) { const id = R.queue.shift(); if (!open(c, id)) continue; R.now = id; R.points = R.part[id] || 0; delete R.part[id]; } if (R.now && R.purse > 0) { R.points += R.purse; R.purse = 0; } }
// It is known from now on. how = where it came from, when it was not your own scholars
export function invent(c, id, how = '') {
  const R = c.research, X = TECH[id]; if (!X || has(c, id)) return;
  R.done.push(id); c._known = null; delete R.part[id]; R.queue = R.queue.filter(k => k !== id); if (R.now === id) { R.purse += Math.max(0, R.points - price(c, id)); R.now = ''; R.points = 0; }
  c._stands.clear(); R.last = id; R.last_t = c.t;
  c.tell('invent', how || `${X.name}. ${X.does}`, c.places.get('home').p, 'good'); c.news.at(-1).tech = id;
  next_one(c);
}
// once a second
export function research_step(c) {
  const R = c.research, d = 1 / C.day, v = learn_rate(c) * d;
  if (R.now) { R.points += v; if (two_at_once(c) && R.queue[0] && open(c, R.queue[0])) { const k = R.queue[0]; R.part[k] = (R.part[k] || 0) + v; if (R.part[k] >= price(c, k)) invent(c, k); } if (R.now && R.points >= price(c, R.now)) invent(c, R.now); }
  else { R.purse = Math.min(PURSE, R.purse + v); if (R.purse >= 20 && c.t > (R.asked || 0) && AGES[0].techs.some(x => open(c, x.id))) { R.asked = c.t + 2 * C.day; c.tell('learn', 'Your scholars wait to hear what they shall study.', c.places.get('home').p, ''); } }
  // the lords learn too, each in his own order
  if (c.n % 200 < 20) for (const l of c.lords.values()) if (l.alive) {
    const o = R.lords[l.id] ||= { n: 0, done: [] }, pl = c.places.get(l.id); if (pl?.owner !== l.id) continue;
    let own = 0; for (const q of c._list()) if (q.owner === l.id && q.kind === 'village') own++;
    o.n += 10 * d * (LORD.rate + LORD.level * pl.level + own) * (pl.siege ? 0.3 : 1);
    const id = lord_next(c, l.id, o); if (id && o.n >= TECH[id].cost) { o.n -= TECH[id].cost; o.done.push(id); if (WARLIKE.has(id)) c.tell('learn', `${l.name} has learned something new: ${TECH[id].name.toLowerCase()}.`, pl.p, ''); }
  }
}
const LORD = { rate: 8, level: 2 }, WARLIKE = new Set(['longbow', 'stirrup', 'windlass', 'trebuchet', 'plate', 'stones', 'rings']);
// what each lord cares for most; the rest he takes by price
const LEAN = { fen: ['longbow', 'plough', 'windlass'], crag: ['crane', 'stones', 'rings'], vale: ['stirrup', 'collar', 'plate'], ember: ['bellows', 'windlass', 'trebuchet'], mere: ['guilds', 'loom', 'bills'], holt: ['longbow', 'hospital', 'saw'], tor: ['bellows', 'plate', 'crane'] };
export function lord_next(c, id, o = c.research.lords[id]) {
  const D = o.done, free = AGES[0].techs.filter(x => !D.includes(x.id) && x.needs.every(n => D.includes(n))); if (!free.length) return '';
  const want = new Set(); for (const k of LEAN[id] || []) { const go = q => { if (D.includes(q)) return; want.add(q); TECH[q].needs.forEach(go); }; go(k); }
  return free.sort((a, b) => (a.cost - (want.has(a.id) ? 60 : 0)) - (b.cost - (want.has(b.id) ? 60 : 0)) || (a.id < b.id ? -1 : 1))[0].id;
}
// Who is ahead: you and every living lord, the most learned first.
export function standings(c) { const L = [{ id: 'you', name: 'You', n: c.research.done.length, done: c.research.done }]; for (const l of c.lords.values()) if (l.alive) { const o = c.research.lords[l.id]; L.push({ id: l.id, name: l.name, n: o?.done.length || 0, done: o?.done || [] }); } return L.sort((a, b) => b.n - a.n || (a.id === 'you' ? -1 : 1)); }
// A castle taken: in its chests you find one thing its lord knew and you did not.
export function spoils_of(c, id) { const o = c.research.lords[id]; if (!o) return; const x = AGES[0].techs.filter(k => o.done.includes(k.id) && open(c, k.id)).sort((a, b) => b.cost - a.cost || (a.id < b.id ? -1 : 1))[0]; if (x) invent(c, x.id, `In the chests of ${c.lords.get(id)?.name || 'the castle'} you find how it is done: ${x.name.toLowerCase()}. ${x.does}`); }

// ---------------------------------------------------------------- orders: {do:'research', id}  {.., first:true}  {.., drop:true}
export const research_ops = {
  research(c, cmd, by) {
    if (by !== 'you') return no('Only you decide what your scholars study.');
    const R = c.research, id = cmd.id, X = Object.hasOwn(TECH, id || '') ? TECH[id] : null;
    if (!X) return no('Nobody has heard of that.');
    if (has(c, id)) return no('You know this already.');
    const row = [R.now, ...R.queue].filter(Boolean), at = row.indexOf(id);
    const lay = L => { if (R.now && L[0] !== R.now) { R.part[R.now] = R.points; R.now = ''; R.points = 0; } R.queue = L.filter(k => k !== R.now); next_one(c); };
    if (cmd.drop) { if (at < 0) return no('Nobody is studying that.'); return { ok: true, act: () => { const gone = new Set([id]); for (const k of row) if (path_to(c, k).some(n => gone.has(n))) gone.add(k); lay(row.filter(k => !gone.has(k))); } }; }
    const way = path_to(c, id), new_ = way.filter(k => !row.includes(k));
    if (cmd.first) { const L = [...way, ...row.filter(k => !way.includes(k))]; if (L.length > QUEUE + 1) return no(`Your scholars can keep ${QUEUE + 1} things in mind. Take one away first.`); return { ok: true, cost: {}, why: '', act: () => lay(L) }; }
    if (at >= 0) return no(at ? 'It waits in the row already.' : 'They are studying it now.');
    if (new_.length > QUEUE + 1 || row.length + new_.length > QUEUE + 1) return no(new_.length > 1 && new_.length > QUEUE + 1 - row.length ? `First learn ${TECH[way[0]].name.toLowerCase()}.` : `The row is full: one in work and ${QUEUE} that wait.`);
    return { ok: true, cost: {}, why: '', act: () => lay([...row, ...new_]) };
  },
};

// ---------------------------------------------------------------- what the rules read
export const jobs_in = (c, k) => C.trade[k].jobs - (k === 'farm' && has(c, 'plough') ? ART.plough.hands : 0);
export const farm_day = (c, season) => C.trade.farm.season[season] + (season === 0 && has(c, 'three') ? ART.three.spring : 0);
export const herd_day = (c, season, milk) => { const T = C.trade.pasture, F = season === 3 && has(c, 'fodder'); return milk ? T.milk[season] + (F ? ART.fodder.milk : 0) : T.season[season] + (F ? ART.fodder.meat : 0); };
export const work_share = c => C.workers + (has(c, 'clock') ? ART.clock.workers : 0);
export const rooms_more = (c, lv) => lv > 1 && has(c, 'jetty') ? ART.jetty.room : 0;
export const cart_speed = (c, owner) => knows(c, owner, 'collar') ? ART.collar.speed : 1;
export const buy_price = (c, k) => C.price[k][0] * (has(c, 'bills') ? ART.bills.buy : 1);
export const sell_price = (c, k) => C.price[k][1] * (has(c, 'bills') ? ART.bills.sell : 1);
const CRAFTS = ['bakery', 'butcher', 'smokehouse', 'dairy', 'brewery', 'smithy', 'mill', 'tavern', 'stable', 'scriptorium'];
export const crafts_of = s => CRAFTS.filter(k => s.n[k]);
// what inventions add to a day of a place: the part of city.js flows() that belongs here
export function art_flow(c, s, j, f, out, season, R, note) {
  if (s.up?.books && j.scriptorium) { const n = s.up.books * j.scriptorium.n / j.scriptorium.max * out; f.gold += n; if (R) note(R, 'gold', 'Fine books are sold', n); }
  const D = c.research?.done; if (!D || !D.length) return;
  const put = (g, text, n) => { if (!n) return; f[g] += n * out; if (R) note(R, g, text, n * out); }, share = k => j[k] ? j[k].n / Math.max(1, j[k].max) * (s.n[k] || 0) : 0;
  if (has(c, 'saw')) put('wood', 'Your mills saw wood', share('mill') * ART.saw.wood);
  if (has(c, 'bellows')) put('iron', 'Water bellows in the smithies', share('smithy') * ART.bellows.iron);
  if (has(c, 'loom')) put('gold', 'Cloth from the wool of your sheep', share('pasture') * ART.loom.gold);
  if (j.market) { const m = Math.min(1, j.market.n / Math.max(1, j.market.max)); if (has(c, 'guilds')) put('gold', `Guilds of ${crafts_of(s).length} crafts`, crafts_of(s).length * ART.guilds.gold * m); if (has(c, 'cog')) put('gold', 'Ships that trade far away', ART.cog.gold * m); }
}
export function art_mood(c, pl, s, add) {
  if (!c.research?.done.length) return;
  if (has(c, 'survey') && pl.tax > 0) add('Nobody is asked to pay twice', ART.survey.mood);
  if (has(c, 'arch') && s.n.chapel) add('Light in the chapel', ART.arch.mood);
  if (has(c, 'printing')) add('Everybody reads the news', ART.printing.mood);
}
// What the soldiers of one side know, for the real fights and for the quick sums: deeds.js side_of reads it.
export function war_arts(c, owner) {
  const o = {}, put = (k, harm, coat = 1) => { const a = o[k] ||= [1, 1]; a[0] *= harm; a[1] *= coat; }, K = id => knows(c, owner, id);
  if (!c.research) return null;
  if (K('longbow')) { put('archer', ART.longbow.harm); put('bowman', ART.longbow.harm); }
  if (K('stirrup')) { put('rider', ART.stirrup.harm); put('knight', ART.stirrup.harm); }
  if (K('windlass')) put('crossbow', ART.windlass.harm);
  if (K('plate')) for (const k of ['swords', 'knight', 'armoured']) put(k, 1, ART.plate.coat);
  if (K('stones')) o.wall = [ART.stones.harm, 1, 0]; if (K('rings')) o.wall = [o.wall?.[0] || 1, ART.rings.coat, ART.rings.nerve];
  if (K('trebuchet')) o.stone = ART.trebuchet.stone;
  return Object.keys(o).length ? o : null;
}
// A quarter of your fallen are carried off alive. dead = {kind: n} of yours in this fight
export function carried_home(c, p, dead) {
  if (!has(c, 'hospital')) return 0;
  let best = null, bd = 1e9; for (const pl of c._list()) if (pl.owner === 'you' && !pl.siege && pl.kind !== 'site') { const d = Math.hypot(pl.p.x - p.x, pl.p.y - p.y); if (d < bd) { bd = d; best = pl; } }
  if (!best) return 0; let n = 0, rest = 0;
  for (const k of Object.keys(dead).sort()) { if (k === 'militia' || !(dead[k] > 0)) continue; rest += dead[k] * ART.hospital.back; const m = Math.min(dead[k], Math.floor(rest)); if (m > 0) { rest -= m; best.garrison[k] = (best.garrison[k] || 0) + m; n += m; } }
  if (n) c.tell('army', `${n} of your wounded ${n === 1 ? 'lives and is' : 'live and are'} back at ${best.name}.`, best.p, 'good');
  return n;
}

// ---------------------------------------------------------------- what an invention would do for this kingdom, in numbers of its own sums
const YEAR = [0, 1, 2, 3];
function sum_all(c) {
  const o = { food: 0, wood: 0, stone: 0, iron: 0, gold: 0, idle: 0, room: 0, mood: 0, learn: 0 }; let n = 0;
  for (const pl of c._list()) { if (pl.owner !== 'you' || pl.kind === 'site') continue;
    const s = stands(c, pl), q = Object.create(pl); for (const k of YEAR) { const x = flows(c, q, s, null, k); for (const g of ['food', 'wood', 'stone', 'iron', 'gold']) o[g] += x.f[g] / 4; if (k === c.season) { q.jobs = x.jobs; q.idle = x.idle; q.room = x.room; o.idle += x.idle; o.room += x.room; } }
    o.mood += aim_of(mood_of(c, q, s, count(pl.garrison))) * pl.people; n += pl.people; }
  o.mood /= Math.max(1, n); o.learn = learning(c); return o;
}
function trial(c, id, f) { const R = c.research, D = R.done, S = c._stands, K = c._known; R.done = [...D, id]; c._stands = new Map(); c._known = null; try { return f(); } finally { R.done = D; c._stands = S; c._known = K; } }
const men = (c, ...L) => { let n = 0; const u = x => { for (const k of L) n += x[k] || 0; }; for (const q of c._list()) if (q.owner === 'you') u(q.garrison); for (const a of c.armies.values()) if (a.owner === 'you') u(a.units); return n; };
const tenth = n => Math.abs(n) >= 20 ? Math.round(n) : Math.round(n * 10) / 10, sign = n => `${n > 0 ? '+' : ''}${tenth(n)}`;
export function gains(c, id) {
  const out = [], put = (text, good = true) => out.push({ text, good }); if (has(c, id)) return out;
  const a = sum_all(c), b = trial(c, id, () => sum_all(c)), d = k => b[k] - a[k];
  for (const g of ['food', 'wood', 'stone', 'iron', 'gold']) if (Math.abs(d(g)) >= 0.5) put(`${sign(d(g))} ${g} a day over the year`, d(g) > 0);
  if (d('idle') >= 1) put(`${Math.round(d('idle'))} pairs of hands free for other work`);
  if (d('room') >= 1) put(`Room for ${Math.round(d('room'))} more people`);
  if (Math.abs(d('mood')) >= 1) put(`Mood ${sign(d('mood'))}`, d('mood') > 0);
  if (d('learn') >= 0.3) put(`${sign(d('learn'))} learning a day`);
  const say = (n, what, none) => put(n ? `${n} ${what}` : none, n > 0);
  if (id === 'longbow') say(men(c, 'archer'), 'archers of yours shoot better at once', 'You have no archers now');
  if (id === 'stirrup') say(men(c, 'rider', 'knight'), 'horsemen of yours charge harder at once', 'You have no horsemen now');
  if (id === 'windlass') say(men(c, 'crossbow'), 'crossbowmen of yours shoot better at once', 'You have no crossbowmen now');
  if (id === 'plate') say(men(c, 'swords', 'knight'), 'swordsmen and knights are better protected at once', 'You have no swordsmen or knights now');
  if (id === 'stones' || id === 'rings') { const n = c.mine().filter(q => c.wall_of(q) > 1.01).length; say(n, `${n === 1 ? 'place' : 'places'} of yours with walls`, 'None of your places has walls yet'); }
  if (id === 'hospital') put(`You have ${c.soldiers()} soldiers to look after`);
  if (id === 'paper') { const n = AGES[0].techs.filter(x => !has(c, x.id) && x.id !== id && Object.values(c.research.lords).some(l => l.done.includes(x.id))).length; say(n, `${n === 1 ? 'invention' : 'inventions'} would be cheaper today`, 'The lords know nothing new to you'); }
  if (id === 'collar') { let n = 0; for (const k of c.carts.values()) if (k.owner === 'you') n++; put(n ? `${n} of your carts are on the road now` : `${Math.max(0, c.mine().length - 1)} of your places send carts`); }
  if (id === 'barrow' || id === 'crane') { let n = 0; for (const q of c.mine()) n += q.upgrades?.length || 0; if (id === 'barrow') put(n ? `${n} works wait for your builders now` : 'Your builders have nothing to do now', n > 0); }
  for (const X of Object.values(WONDERS)) if (X.needs.includes(id) && !c.wonders.some(w => w.kind === X.id)) { const more = X.needs.filter(k => k !== id && !has(c, k)); put(`Opens the ${X.name}${more.length ? `, with ${more.map(k => TECH[k].name.toLowerCase()).join(' and ')}` : ''}`); }
  if (id === 'buttress') { const W = c.wonders.find(w => !w.done); if (W) put(`Your ${WONDERS[W.kind].name} is done sooner`); }
  if (id === 'train') put(`Your armies carry food for ${ART.train.bag} days`);
  if (id === 'bills') put(`100 stone would sell for ${Math.round(C.price.stone[1] * ART.bills.sell * 100)} gold, not ${Math.round(C.price.stone[1] * 100)}`);
  if (id === 'jetty' && !out.length) put('Your homes are all small now. It counts from the second size on', false);
  if (id === 'trebuchet') { let n = 0; for (const a of c.armies.values()) if (a.owner === 'you') n += a.engines?.thrower || 0; say(n, `${n === 1 ? 'stone thrower' : 'stone throwers'} of yours hit harder at once`, 'You have no stone throwers with an army now'); }
  if (!out.length) put('Nothing changes today. It pays later', false);
  return out.slice(0, 4);
}

// ---------------------------------------------------------------- advice: the best invention to study now. aim: food | wealth | war | building | learning
const NONE = new Set(), AIM = {
  food: { plough: 3, three: 3, fodder: 2, saw: 1, collar: 1, jetty: 1 }, wealth: { guilds: 3, loom: 2.5, bills: 2, clock: 2.4, bellows: 1.6, cog: 1.5, survey: 1.6, plough: 1.5, saw: 1, collar: 1 },
  war: { longbow: 3, stirrup: 2, windlass: 1.6, hospital: 2.4, plate: 2.6, train: 1.2, trebuchet: 1.6, stones: 1.5, rings: 1.3, bellows: 1.4 }, building: { barrow: 3, crane: 3, jetty: 2.5, arch: 2.4, buttress: 2, stones: 1.4, rings: 1.2, saw: 1 }, learning: { survey: 2, paper: 2.5, glasses: 3, university: 3, printing: 2, hospital: 1 },
};
export function best_research(c, aim = '', skip = NONE) {
  const W = AIM[aim] || {}, R = c.research, row = new Set([R.now, ...R.queue]), v = {};
  for (const x of AGES[0].techs) {          // what a thing is worth flows back to what it needs
    if (has(c, x.id)) continue; const way = path_to(c, x.id).filter(k => !row.has(k)), cost = way.reduce((n, k) => n + Math.max(1, price(c, k) - put_in(c, k)), 0);
    if (!way.length || way.some(k => skip.has(k))) continue; const got = way.reduce((n, k) => n + (W[k] || 0.35), 0) / cost, first = way.find(k => open(c, k) || TECH[k].needs.every(n => has(c, n) || row.has(n))); if (first && (!(v[first] >= got))) v[first] = got;
  }
  const L = Object.keys(v).sort((a, b) => v[b] - v[a] || (a < b ? -1 : 1)); return L[0] || '';
}
