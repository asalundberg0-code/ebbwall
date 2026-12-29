// The 27 trophies and the square of memory where they stand: docs/full/play.md 13.1, docs/full/world.md 6.8.
// Each one is for a deed, none for waiting. What it gives is small and for ever, and nobody can take it away again.
//   c.trophies = [{id, name, age, from, t, spot}]   those you have, in the order they were won. spot 0..26 on the square
//   c.memory   = { at: {place: {x, y, a} | 0}, place, lost: {place: 1} }   where the square lies in each place you have ruled from; cities taken from you by force
//   trophy_spot(c, i)      { x, y, a } of spot i, null when there is no square (yet)
//   square_of(c)           { place, x, y, a } its middle, or null
//   trophy_view(c)         { have, of, rows } all 27 for the shelf in Kingdom > House; those you lack say how to win them
//   trophy_at(c, p)        the row of the trophy that stands at p, or null
//   trophy_fx, trophy_perk what they give: asked by fx_rows() in ages.js and perk() in kingdoms.js
//   {do:'trophy_move', id, spot}   two trophies change places when the spot is taken
// Who else hands out trophies sends power_event {kind:'trophy', by:'you', x:{id}}: salt_crown (relations.js), broken_banner (nemesis.js),
// far_thing (an expedition that came home), and a crisis you came through with its trophy's id or x: {crisis: age}.
import { on_slot, on_event, power_event, show, part_of } from './slots.js';
import { save_key } from './save.js';
import { seat, seat_id } from './seat.js';
import { SHIPS } from './ships.js';
import { G } from './world.js';

const AGES = [
  '',
  'the middle ages',
  'the age of gunpowder',
  'the industrial age',
  'the age of the world wars',
  'the modern age',
  'the near future',
  'the space age',
];
const PI = Math.PI,
  SOME = 2; // lines on the flag of a unit whose end is remembered

// fx: added to the sums of ages.js. perk: percent on a gift of kingdoms.js. feel: how much better every king thinks of you
const crown = (of, name, model, does, gives, story) => ({ id: 'crown_' + of, of, name, model, does, ...gives, story, group: 'crown' }),
  crisis = (age, id, name, how, does, gives, story) => ({ id, age, name, model: id, how, does, ...gives, story, group: 'crisis' }),
  dawn = (n, id, name, does, gives, story) => ({
    ...{ id, n, name, model: id, does, ...gives, story, group: 'dawn' },
    how: `Be the first ruler in the world to enter ${AGES[n]}.`,
  }),
  deed = (id, name, how, does, gives, story) => ({ id, name, model: id, how, does, ...gives, story, group: 'deed' });
export const TROPHIES = [
  crown(
    'horse',
    'The Golden Bridle',
    'bridle',
    'Your armies march 5% faster.',
    { fx: { 'war.march': 5 } },
    'It was never on a horse that lost. Now it hangs where children can reach it.',
  ),
  crown(
    'stone',
    'The First Stone',
    'stone',
    'Your quarries give 5% more.',
    { fx: { 'rate.quarry': 5 } },
    'Every wall in the high country was said to rest on it. The walls still stand. So much for that.',
  ),
  crown(
    'sea',
    'The Harbor Bell',
    'bell',
    'Markets and trade bring you 5% more gold.',
    { perk: { trade: 5 } },
    'It rang for every ship that came home. It has a crack from the day it rang for you.',
  ),
  crown(
    'fen',
    'The Heron Mask',
    'mask',
    'Your agents succeed a little more often.',
    { perk: { spy: 5 } },
    'Whoever wore it had no name for a night. It is empty now, and still looks at you.',
  ),
  crown(
    'ember',
    'The Black Hammer',
    'hammer',
    'Soldiers cost you 5% less gold.',
    { perk: { soldier_cost: -5 } },
    'No fire has ever made it red. The smiths ask to touch it before a hard piece of work.',
  ),
  crown(
    'star',
    'The Great Lens',
    'lens',
    'You learn 5% faster.',
    { fx: { learn: 5 } },
    'They looked through it at the moon and wrote down what they saw. The last page is about you.',
  ),
  crown(
    'frost',
    'The Bear Crown',
    'bearcrown',
    'Your men strike 5% harder hand to hand.',
    { fx: { 'war.melee': 5 } },
    'Too heavy to wear for long. That was the point of it.',
  ),
  crown(
    'crown',
    'The Oath Book',
    'book',
    'Every ruler likes you 3 more.',
    { feel: 3 },
    'Four hundred promises in it, nine of them kept. Somebody has left room on the last page.',
  ),

  crisis(
    1,
    'frozen_arrow',
    'The Frozen Arrow',
    'Come through the Winter Siege.',
    'Your people eat 5% less.',
    { fx: { 'price.food_use': -5 } },
    'It stuck in the gate all winter. In spring nobody wanted to pull it out.',
  ),
  crisis(
    2,
    'knife',
    'The Knife',
    'Come through the plot against your life.',
    'Your agents are caught a little less often.',
    { perk: { spy_hide: 5 } },
    'A small, plain knife. The hand that held it had cut your bread.',
  ),
  crisis(
    3,
    'strike_drum',
    'The Strike Drum',
    'Come through the Great Strike.',
    'All workshops and trades produce 3% more.',
    { fx: { 'rate.all': 3 } },
    'For five days it was the only machine that ran. They gave it to you themselves.',
  ),
  crisis(
    4,
    'shelter_lamp',
    'The Shelter Lamp',
    'Come through the Night Raids.',
    'Room for 5% more people in every house.',
    { fx: { room: 5 } },
    'It lit the same forty faces under the ground every night. All forty came to see it put up.',
  ),
  crisis(
    5,
    'six_day_clock',
    'The Six-Day Clock',
    'Come through the Six Days.',
    'Places you took grow calm a little faster.',
    { fx: { calm: 5 } },
    'It was wound for six days. On the seventh nobody wound it, and that was the best day of all.',
  ),
  crisis(
    6,
    'stopped_watch',
    'The Stopped Watch',
    'Come through the Quiet Morning.',
    'You learn 5% faster.',
    { fx: { learn: 5 } },
    'It stopped with all the others. It is the only one that nobody set right again.',
  ),
  crisis(
    7,
    'torn_pact',
    'The Torn Pact',
    'Come through the Last Pact.',
    'Your men strike 5% harder hand to hand.',
    { fx: { 'war.melee': 5 } },
    'All of them signed it against you. The tear goes through every name.',
  ),

  dawn(
    2,
    'bronze_mortar',
    'The Bronze Mortar',
    'Guns cost you 5% less gold.',
    { fx: { 'price.guns': -5 } },
    'The first shot went over the hill. The second was heard in seven kingdoms.',
  ),
  dawn(
    3,
    'brass_whistle',
    'The Brass Whistle',
    'Workshop districts produce 5% more.',
    { fx: { 'rate.works': 5 } },
    'At six in the morning it woke the town, and then the century.',
  ),
  dawn(
    4,
    'propeller',
    'The Propeller',
    'Your places see 3 tiles farther.',
    { fx: { sight: 3 } },
    'It flew for eleven seconds. Every man there says he held the wing.',
  ),
  dawn(
    5,
    'silver_dish',
    'The Silver Dish',
    'Market districts give 5% more gold.',
    { fx: { 'rate.market': 5 } },
    'It heard a voice from the other side of the sea. The voice asked about the weather.',
  ),
  dawn(
    6,
    'glass_hand',
    'The Glass Hand',
    'Comforts please your people 5% more.',
    { fx: { 'rate.comfort': 5 } },
    'The first thing it did was pick up an egg. The second was to give it back.',
  ),
  dawn(
    7,
    'star_compass',
    'The Star Compass',
    'Your word reaches 3 places farther.',
    { fx: { reach: 3 } },
    'It has no north. It points at the place you want to go.',
  ),

  deed(
    'broken_banner',
    'The Broken Banner',
    'Bring your sworn enemy to his end.',
    'Your men shoot 5% faster.',
    { fx: { 'war.reload': 5 } },
    'He carried it against you for half a life. You put it up yourself, the right way around.',
  ),
  deed(
    'salt_crown',
    'The Salt Crown',
    'Hold 60% of one good in the world.',
    'Rare goods cost you 5% less.',
    { fx: { 'price.keys': -5 } },
    'The merchants made it as a joke. Then they saw the prices.',
  ),
  deed(
    'far_thing',
    'The Far Thing',
    'Send out an expedition, and see it come home.',
    'Mood +3 in all your cities.',
    { fx: { mood: 3 } },
    'Nobody can say what it is. The one who brought it only says that there are more.',
  ),
  deed(
    'last_flag',
    'The Last Flag',
    'A famous unit with two deeds on its flag stays on the field to the last man.',
    'Your armies carry 5% more food.',
    { fx: { 'war.supply': 5 } },
    'They were told to hold. Nobody was left to tell them they had.',
  ),
  deed(
    'flagship_wheel',
    "The Flagship's Wheel",
    'Take or sink the largest warship of a king.',
    'Ships cost you 5% less gold.',
    { fx: { 'price.ships': -5 } },
    'It still turns. Old sailors give it a push when they walk by, always to port.',
  ),
  deed(
    'old_key',
    'The Old Key',
    'Win back a city that was taken from you by force.',
    'Places you took grow calm a little faster.',
    { fx: { calm: 5 } },
    'An old woman kept it in her shoe the whole time. The lock had been changed. She did not care.',
  ),
];
const ROW = Object.fromEntries(TROPHIES.map((r) => [r.id, r])),
  CROWN = Object.fromEntries(TROPHIES.filter((r) => r.of).map((r) => [r.of, r])),
  has = (c, id) => c.trophies.some((x) => x.id === id);

save_key('memory', { fresh: () => ({ at: {}, place: 'home', lost: {} }), lay: (c) => lay_square(c) });

// ---------------------------------------------------------------- the square: 9 x 3 spots of 3 x 3 tiles
const COLS = 9,
  LINES = 3,
  STEP = 3,
  HALF_W = (COLS * STEP) / 2,
  HALF_D = (LINES * STEP) / 2;
// the first ones stand in the middle of the front row, then they grow to both sides and to the back
const ORDER = Array.from({ length: COLS * LINES }, (_, i) => i).sort((a, b) => rank(a) - rank(b) || a - b);
function rank(i) {
  return Math.abs((i % COLS) - (COLS - 1) / 2) + 2 * (LINES - 1 - Math.floor(i / COLS));
}
export const SQUARE = { cols: COLS, lines: LINES, step: STEP };
export function square_of(c) {
  const M = c.memory,
    q = M?.at[M.place];
  return q ? { place: M.place, ...q } : null;
}
// a = where they look; the front row (the last nine numbers) stands on that side
export function trophy_spot(c, i) {
  const q = square_of(c);
  if (!q || !(i >= 0 && i < COLS * LINES)) return null;
  const e = ((i % COLS) - (COLS - 1) / 2) * STEP,
    d = (Math.floor(i / COLS) - (LINES - 1) / 2) * STEP,
    s = Math.sin(q.a),
    o = Math.cos(q.a);
  return { x: q.x + o * e + s * d, y: q.y - s * e + o * d, a: q.a };
}
function* tiles_of(land, q) {
  const wide = Math.abs(Math.cos(q.a)) > 0.5, // it lies along x
    w = wide ? HALF_W : HALF_D,
    d = wide ? HALF_D : HALF_W;
  for (let y = q.y - d + 0.5; y < q.y + d; y++) for (let x = q.x - w + 0.5; x < q.x + w; x++) yield land.tile({ x, y });
}
// Nothing is built on it: land.js and districts.js ask land.square.
function lay_square(c) {
  const q = square_of(c);
  c.land.square = q ? new Set(tiles_of(c.land, q)) : null;
}
// The nearest free ground to the keep. Lying across the picture is best: then one sees all of them at a glance.
const WIN = 144; // tiles of the window around the keep that is looked at
let sites = null; // where it could lie, seen from the keep, the best first; [e, r, turn]
function make_sites() {
  const L = [];
  for (let k = 0; k < 4; k++)
    for (let r = 10; r <= 44; r += 2)
      for (let e = -24; e <= 24; e += 2) L.push({ k, r, e, n: r + Math.abs(e) * 0.6 + (k % 2 ? 5 : 0) + (k === 0 ? 3 : 0) });
  return L.sort((a, b) => a.n - b.n || a.k - b.k || a.e - b.e);
}
function find(c, pl) {
  const L = c.land,
    round = Math.round,
    x0 = Math.floor(pl.p.x) - WIN / 2,
    y0 = Math.floor(pl.p.y) - WIN / 2,
    at = (x, y) => (y - y0) * WIN + (x - x0),
    kx = x0 + L.HALF,
    ky = y0 + L.HALF,
    bad = new Uint8Array(WIN * WIN), // 1 never, 2 a tree
    front = round((pl.front ?? L.places.get(pl.id)?.front ?? 0) / (PI / 2));
  for (let j = 0, i = 0; j < WIN; j++)
    for (let k = 0; k < WIN; k++, i++) {
      const a = kx + k,
        b = ky + j,
        t = b * L.N + a,
        g = L.ground[t];
      if (a < 3 || b < 3 || a > L.N - 4 || b > L.N - 4 || (g !== G.GRASS && g !== G.DIRT) || L.zone(t) !== pl.id) bad[i] = 1;
    }
  const mark = (x, y, v) => {
    const a = Math.floor(x) - x0,
      b = Math.floor(y) - y0;
    if (a >= 0 && b >= 0 && a < WIN && b < WIN) bad[b * WIN + a] = v === 1 ? 1 : bad[b * WIN + a] || v; // a building shuts a tile for good, a tree only at first
  };
  for (const q of L.spots || []) if (Math.abs(q.x - pl.p.x) < WIN / 2 && Math.abs(q.y - pl.p.y) < WIN / 2) mark(q.x, q.y, 2);
  for (const q of L._around(x0, y0, x0 + WIN, y0 + WIN))
    if (!q.dead)
      for (const t of q.tiles()) {
        const p = L.centre(t);
        mark(p.x, p.y, 1);
      }
  // sums from the corner: whether anything stands in a rectangle is then four numbers
  const W = WIN + 1,
    sum = [new Int32Array(W * W), new Int32Array(W * W)];
  const [all, firm] = sum;
  for (let j = 0, i = 0; j < WIN; j++) {
    let a = 0,
      b = 0;
    for (let k = 0, o = (j + 1) * W + 1; k < WIN; k++, i++, o++) {
      if (bad[i]) a++;
      if (bad[i] === 1) b++;
      all[o] = all[o - W] + a;
      firm[o] = firm[o - W] + b;
    }
  }
  for (const s of [0, 1])
    for (const o of (sites ||= make_sites())) {
      const b = ((front + o.k) * PI) / 2,
        u = round(Math.sin(b)),
        v = round(Math.cos(b)),
        x = round(pl.p.x + u * o.r + v * o.e) + 0.5,
        y = round(pl.p.y + v * o.r - u * o.e) + 0.5,
        a = v ? 0 : u > 0 ? -PI / 2 : PI / 2,
        hw = v ? HALF_W : HALF_D,
        hd = v ? HALF_D : HALF_W,
        i0 = x - hw - x0,
        i1 = x + hw - x0,
        j0 = y - hd - y0,
        j1 = y + hd - y0;
      if (i0 < 0 || j0 < 0 || i1 > WIN || j1 > WIN) continue;
      const S = sum[s];
      if (S[j1 * W + i1] - S[j0 * W + i1] - S[j1 * W + i0] + S[j0 * W + i0]) continue;
      let lo = Infinity,
        hi = -Infinity;
      for (const t of tiles_of(L, { x, y, a })) {
        const h = L.hmap[((t / L.N) | 0) * (L.N + 1) + (t % L.N)];
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
        if (hi - lo > (s ? 4 : 1.6)) break;
      }
      if (hi - lo <= (s ? 4 : 1.6)) return { x, y, a };
    }
  return 0;
}
// Looked for while the game opens, and remembered until something is built: the search is 10 ms of work, 22 in a big city.
const ahead = new WeakMap(); // campaign -> { key, at }
const key_of = (c, pl) => `${pl.id} ${c.land.rev} ${c.land.plan_rev} ${c.land.ground_rev}`;
export function square_ahead(c) {
  const pl = c.memory && seat(c);
  if (pl?.owner === 'you' && !c.memory.at[pl.id]) ahead.set(c, { key: key_of(c, pl), at: find(c, pl) });
}
// It lies in your capital: the trophies travel with the court.
function keep_square(c) {
  const M = c.memory,
    id = seat_id(c),
    pl = c.places.get(id);
  if (!pl || pl.owner !== 'you') return;
  const moved = M.place !== id;
  if (!moved && M.at[id]) return;
  if (!moved && M.at[id] === 0 && c.t < (M.next || 0)) return; // no room: look again after a day
  M.place = id;
  if (!M.at[id]) {
    const A = ahead.get(c);
    M.at[id] = A?.key === key_of(c, pl) ? A.at : find(c, pl);
    ahead.delete(c);
    if (!M.at[id]) M.next = c.t + 240;
  }
  lay_square(c);
  if (moved && c.trophies.length) c.tell('trophy', `Your trophies are carried to ${pl.name}.`, square_of(c) || pl.p, '', 1);
}

// ---------------------------------------------------------------- won
const free_spot = (c) => ORDER.find((i) => !c.trophies.some((x) => x.spot === i));
// heard = somebody else has sent the event already
export function trophy_win(c, id, from = '', heard = false) {
  const T = ROW[id];
  if (!c.full || !T || has(c, id)) return false;
  keep_square(c);
  const o = { id, name: T.name, age: c.age, from, t: Math.round(c.t), spot: free_spot(c) },
    own = T.of === c.me;
  c.trophies.push(o);
  const p = trophy_spot(c, o.spot) || seat(c)?.p;
  if (p) show(c, 'trophy_up', p.x, p.y, 0, o.spot);
  c.tell('trophy', `${own ? `The stolen crown of your house is home: ${T.name}` : T.name}. ${T.does}`, p ? { x: p.x, y: p.y } : null, 'good', 2);
  if (T.feel) liked(c);
  if (!heard) power_event(c, { kind: 'trophy', by: 'you', x: { id } });
  return true;
}
// The feeling of others fades by itself; the book stays open.
function liked(c) {
  const R = part_of('power/relations.js'),
    n = c.trophies.reduce((a, x) => a + (ROW[x.id]?.feel || 0), 0);
  if (n)
    for (const l of c.lords.values()) {
      const r = l.alive && R.rel(c, l.id, 'you');
      if (r && r.met) R.feel_add2(c, l.id, 'you', 'trophy', 'They have read the Oath Book', n - (r.rows.trophy?.n || 0), n);
    }
}

const kings = () => part_of('power/kingdoms.js').KINGDOMS;
function crown_of(c, id, from) {
  if (CROWN[id] && id !== c.me) trophy_win(c, 'crown_' + id, from);
}
const hp = (k) => SHIPS[k]?.[3] || 0;
function sank(c, king, sunk) {
  const big = Math.max(
    0,
    ...Object.keys(sunk || {})
      .filter((k) => sunk[k] > 0 && ['main', 'carrier'].includes(SHIPS[k]?.[2]))
      .map(hp),
  );
  if (!big) return false;
  const rest = (u) => Object.keys(u || {}).some((k) => u[k] > 0 && hp(k) > big);
  for (const a of c.armies.values()) if (a.owner === king && a.sea && rest(a.units)) return false;
  for (const pl of c._list()) if (pl.owner === king && rest(pl.ships)) return false;
  return true;
}
const HEAR = {
  taken(c, e) {
    const pl = c.places.get(e.place),
      M = c.memory;
    if (!pl) return;
    const city = pl.kind !== 'site' && pl.kind !== 'village';
    if (e.to === 'you' && e.by && !e.x?.asked && city) M.lost[pl.id] = 1;
    if (e.by !== 'you') return;
    if (M.lost[pl.id]) {
      delete M.lost[pl.id];
      if (!e.x?.asked) trophy_win(c, 'old_key', pl.name);
    }
    if (CROWN[pl.id]) crown_of(c, pl.id, pl.name);
  },
  yielded(c, e) {
    if (e.to === 'you' && e.x?.pick === 'oath') crown_of(c, e.by, c.who(e.by));
  },
  age(c, e) {
    const T = e.by === 'you' && TROPHIES.find((r) => r.n === e.n);
    if (T && ![...c.lords.values()].some((l) => (l.tech?.age || 1) >= e.n)) trophy_win(c, T.id, '');
  },
  fight_end(c, e) {
    const s = e.x?.win;
    if (!e.x?.sunk || (e.by !== 'you' && e.to !== 'you')) return;
    const king = e.by === 'you' ? e.to : e.by;
    if (c.lords.has(king) && sank(c, king, e.x.sunk[e.by === 'you' ? 1 - s : s])) trophy_win(c, 'flagship_wheel', c.who(king));
  },
  trophy(c, e) {
    if (e.by !== 'you') return;
    const id = e.x?.crisis ? TROPHIES.find((r) => r.group === 'crisis' && r.age === e.x.crisis)?.id : e.x?.id;
    trophy_win(c, id, e.x?.name || '', true);
  },
};
export function trophy_event(c, e) {
  if (c.memory && c.trophies) HEAR[e.kind]?.(c, e);
}
// Every seven seconds: what nobody sends an event for.
export function trophy_step(c) {
  if (!c.full || !c.memory) return;
  keep_square(c);
  // your own crown is home when the page of the crowns says so: crowns() in turn.js, the one place that knows who holds which
  const own = 'crown_' + c.me;
  if (
    !has(c, own) &&
    part_of('power/turn.js')
      .crowns(c)
      .rows.find((r) => r.id === c.me)?.how
  )
    trophy_win(c, own, '');
  // bets.js keeps what became of a bet
  const far = !has(c, 'far_thing') && Array.isArray(c.bets) && c.bets.find((b) => b.kind === 'far_expedition' && b.state === 'won');
  if (far) trophy_win(c, 'far_thing', far.x?.name || '');
  if (!has(c, 'last_flag')) {
    const r = c.legend?.fallen.find((x) => x.by && x.honours.length >= SOME);
    if (r) trophy_win(c, 'last_flag', `the ${r.name}, ${r.where}`);
  }
  liked(c);
}

// ---------------------------------------------------------------- what they give
export const trophy_fx = (c, key) => (c.trophies || []).filter((x) => ROW[x.id]?.fx?.[key]).map((x) => ({ text: x.name, n: ROW[x.id].fx[key] }));
export const trophy_perk = (c, key) => c.trophies.reduce((k, x) => k + (ROW[x.id]?.perk?.[key] || 0) / 100, 1);

// ---------------------------------------------------------------- for pages
function how_of(c, T) {
  if (!T.of) return T.how;
  const K = kings(),
    who = T.of === c.me ? part_of('power/turn.js').thief(c) : T.of,
    met = c.lords.has(who) && part_of('power/relations.js').rel(c, 'you', who).met;
  if (T.of === c.me)
    return `Bring home what was stolen on the first night.${met ? ` It lies in ${K[who].capital}: take the city and calm it, or make ${c.who(who)} swear to you.` : ''}`;
  return met
    ? `Take ${K[who].capital}, or make ${c.who(who)} swear to you.`
    : 'Take the capital of a kingdom you have not met yet, or make its ruler swear to you.';
}
const row_of = (c, T) => {
  const o = c.trophies.find((x) => x.id === T.id);
  return {
    ...{ id: T.id, name: T.name, group: T.group, model: T.model, does: T.does, how: how_of(c, T), have: !!o },
    ...(o ? { story: T.story, from: o.from, age: o.age, t: o.t, spot: o.spot, p: trophy_spot(c, o.spot) } : {}),
  };
};
export const trophy_view = (c) => ({ have: c.trophies?.length || 0, of: TROPHIES.length, rows: c.trophies ? TROPHIES.map((T) => row_of(c, T)) : [] });
export function trophy_at(c, p) {
  if (!c.trophies?.length || !square_of(c)) return null;
  for (const x of c.trophies) {
    const q = trophy_spot(c, x.spot);
    if (Math.abs(q.x - p.x) < STEP / 2 && Math.abs(q.y - p.y) < STEP / 2) return row_of(c, ROW[x.id]);
  }
  return null;
}
// a fact on a card ends without a full stop
const fact = (t) => t.replace(/\.$/, '');
// Its card (cards.js): the story, what it does, and a way to move it. The card goes along when it moves.
export function trophy_card(c, hit) {
  const o = hit.trophy ? c.trophies.find((x) => x.id === hit.trophy) : null,
    r = o ? row_of(c, ROW[o.id]) : trophy_at(c, hit.p);
  if (!r) return null;
  hit.trophy = r.id;
  const k = r.spot % COLS,
    l = Math.floor(r.spot / COLS),
    to = (t, yes, spot) => yes && { t, on: false, cmd: { do: 'trophy_move', id: r.id, spot } };
  return {
    key: 'trophy:' + r.id,
    title: r.name,
    sub: `Won in ${AGES[r.age]}${r.from ? `: ${r.from}` : ''}`,
    pic: 'rank',
    facts: [{ t: fact(r.story) }, { t: fact(r.does), good: 1 }],
    acts: [
      {
        n: 'trophy-move',
        t: 'Move it',
        pick: [
          to('Left', k > 0, r.spot - 1),
          to('Right', k < COLS - 1, r.spot + 1),
          to('Front', l < LINES - 1, r.spot + COLS),
          to('Back', l > 0, r.spot - COLS),
        ].filter(Boolean),
      },
    ],
  };
}
export const TROPHY_ops = {
  weight: { trophy_move: 0 },
  trophy_move(c, cmd, by) {
    const o = by === 'you' && c.trophies?.find((x) => x.id === cmd.id);
    if (!o) return { ok: false, why: 'You have no such trophy.', cost: {} };
    if (!Number.isInteger(cmd.spot) || cmd.spot < 0 || cmd.spot >= COLS * LINES) return { ok: false, why: 'Choose a spot on the square.', cost: {} };
    const other = c.trophies.find((x) => x.spot === cmd.spot);
    if (other === o) return { ok: false, why: 'It stands there already.', cost: {} };
    return {
      ok: true,
      cost: {},
      why: other ? `It changes places with ${other.name.replace(/^The /, 'the ')}.` : '',
      act: () => {
        if (other) other.spot = o.spot;
        o.spot = cmd.spot;
      },
    };
  },
};

on_slot('trophy_step', trophy_step);
on_event('trophies', trophy_event);
