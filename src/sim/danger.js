// Dangers of the land, of big cities and of later ages. docs/full/world.md 4.2, 8.10. One table, one flow: sign -> choice -> blow -> mending -> memory.
//   danger_next(c)            { id, place, region, army, pass, p, r } = what could come now where you are, or null. Looks only
//   danger_start(c, x)        its sign is seen: at most one letter, else a line of news. true, or false = not now. The pace keeper (source 'disaster') calls it
//   danger_step(c)            every ten seconds: counts down, strikes a part at a time, ends what lasted
//   ready_for(c, pl, id)      0..1, what stands here already against it; ready_rows gives the reasons, in percent. The harm is x (1 - 0.8 ready)
//   danger_line(c)            { id, text, p, hot } for the next line, or null     danger_card(c, pl, card)   the same on the card of a place, with its button
//   danger_flow danger_mood danger_gold danger_power danger_march danger_price    what lasts, for the sums of the others
//   { do:'ready', danger, place?, how? }   prepares while the sign stands; afterwards it mends what still goes on
//   { do:'avalanche', pass }               set one off yourself: five sappers near a pass, in the snow
// c.dangers = { now, last: {id: t, any: t}, seen: {id: n}, on: [what lasts], marsh: {army: seconds}, quiet: t }
//   now = { id, place, places, region, army, pass, p, r, t, at: when it strikes on the player's clock, did: [{how, at}], stage: 'sign' | 'blow', cur, n, care }
//   on  = { id, place | region | all | army, p, t, until, k: 0..1 how hard, x: {...}, way: 1 for the price of an answer }
// Signs are counted on the player's clock, everything that lasts on the clock of the game. Nothing here opens by itself or stops the clock.
import { Defs } from './defs.js';
import { REGIONS } from './lands.js';
import { VOLCANO, RIDGES, LAND_K } from './atlas.js';
import { ERA, cost_of_age } from './eras.js';
import { G } from './world.js';
import { stands, count, take_food } from './city.js';
import { has, farm_day, price, TECH } from './research.js';
import { fx_rows } from './ages.js';
import { KEY_GOODS } from './goods_table.js';
import { key_room, name_of } from './goods.js';
import { harbour_of } from './waters.js';
import { is_wonder } from './wonders.js';
import { blocks_in, block_hit } from './districts.js';
import { forget } from './upgrade.js';
import { role_of, row_of } from './units.js';
import { vet_drop } from './war.js';
import { set_free } from './roads.js';
import { ash_fell, kind_at } from './sky.js';
import { seat, seat_id } from './seat.js';
import { on_slot, pc, power_event, show } from './slots.js';
import { add_source, beat } from './pace.js';
import { ask_player, add_ask } from './decide.js';
import { add_news } from './news.js';
import { save_key } from './save.js';
import { crisis_now } from './leaf.js';
import { perk } from './power/kingdoms.js';
export { danger_price } from './leaf.js'; // goods.js loads before this file

const C = Defs.CITY,
  DAY = C.day,
  SEASON = C.season * DAY,
  FIRST = 1200, // none before
  APART = 2400, // seconds between two
  CALM = 300, // and so long after a fight for one of your cities
  AGAIN = 9600, // the same one is unlikely for so long
  LOOK = 12, // places looked at in one go
  PIECES = 40, // hurt or passed over in one step
  KEEP = 0.8, // the most that being ready takes away
  SAY = 60, // seconds a thing that has begun stands in the next line
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  cap = (s) => s.charAt(0).toUpperCase() + s.slice(1),
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  no = (why) => ({ ok: false, why });

// ---------------------------------------------------------------- where it can happen
const V = (x, y) => ({ x, y });
export const PASSES = RIDGES.flatMap(([name, , , list]) =>
  list.map((q, i) => ({
    id: `${name.replace(/^The /, '').replace(/ /g, '_').toLowerCase()}_${i + 1}`,
    name: `the pass over ${low(name)}`,
    p: V(q[0] * LAND_K, q[1] * LAND_K),
  })),
);
const PASS_R = 11;
// Is there ground of these kinds within r tiles
function lies_by(c, p, r, kinds, step = 2) {
  const L = c.land;
  for (let y = -r; y <= r; y += step)
    for (let x = -r; x <= r; x += step) {
      if (x * x + y * y > r * r) continue;
      const t = L.tile(V(p.x + x, p.y + y));
      if (t >= 0 && kinds.includes(L.ground[t])) return true;
    }
  return false;
}
const WET = [G.RIVER],
  wet_of = (region) => (region === 'fen' ? [G.RIVER, G.MARSH] : WET), // the fen rises everywhere
  SALT = [G.SEA];
const houses = (c, pl) => c.land.at_place(pl.id).filter((q) => q.kind === 'house' && !q.dead),
  n_of = (c, pl, k) => stands(c, pl).n[k] || 0,
  row_n = (units, f) => Object.keys(units || {}).reduce((n, k) => n + (units[k] > 0 && f(k) ? units[k] : 0), 0),
  thinks = (k) =>
    (row_of(k)?.age || 1) > 5 &&
    (['strider', 'builderbot', 'breachbot', 'dronehand', 'titan', 'ghost', 'drill'].includes(k) || row_of(k)?.body === 'steel'),
  robots = (c) => [...c._list().filter((q) => q.owner === 'you'), ...[...c.armies.values()].filter((a) => a.owner === 'you')],
  units_of = (h) => h.units || h.garrison;
// all = the whole kingdom: name says in which city it is seen
const at_place = (pl, more = {}) => ({
  ...(more.all && { name: pl.id }),
  place: pl.id,
  region: pl.region,
  p: V(pl.p.x, pl.p.y),
  r: pl.rim || 14,
  ...more,
});
// the largest of yours in each of its regions
function by_region(c, P, ok = () => true) {
  const best = {};
  for (const pl of P) if (ok(pl) && (!best[pl.region] || pl.people > best[pl.region].people)) best[pl.region] = pl;
  return Object.values(best).map((pl) => at_place(pl, { place: '', name: pl.id }));
}
function woods(c, pl) {
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + (pl.p.x % 3),
      p = V(pl.p.x + Math.sin(a) * 26, pl.p.y + Math.cos(a) * 26);
    if (c.land.tile(p) >= 0 && c.land.trees_near(p, 18).length >= 14) return p;
  }
  return null;
}
const pass_at = (c, i) => PASSES[i];

// ---------------------------------------------------------------- the table
// ages [from, to] · season 0..3 · of 1: only where REGIONS says so · warn: seconds of the sign · w: how likely beside the others
// find(c, P) -> places it could strike · sign: the letter, line: the next line, help: what helps · has { building: percent }, knows { invention: percent }
// ways: [{ id, text, help, cost, care: { what it saves: 0..1 }, need(c, D) -> '' or why not, secs, now(c, D), pays: { days, ... } }]
//   cost: gold x the price of the age, the rest x its materials, all x the size of the place · care.all is for everything
// hit: [{ near, r, kinds, share, harm, dead }] pieces · store, people, ships, men, robots: shares · on: { days, ...what lasts } · sky [kind, days]
// mend: { text, help, cost, done } ends what lasts · said: when it has struck · good(c, D, k): the good side, k = how hard it came
const luck = (text = 'Trust to luck', help = 'It costs nothing now.') => ({ id: 'luck', text, help });
export const DANGERS = {
  flood: {
    ...{ name: 'Flood', of: 1, season: 0, warn: 240, w: 1 },
    find: (c, P) => P.filter((pl) => lies_by(c, pl.p, (pl.rim || 14) + 8, wet_of(pl.region), 3)).map((pl) => at_place(pl)),
    sign: 'The river at {place} is brown and high. The old men move their beds upstairs. In a few minutes it will come over the bank.',
    ...{ line: 'The river rises at {place}', help: 'A dike holds it.' },
    ways: [
      {
        id: 'dyke',
        text: 'Raise a dike',
        help: 'It holds nearly everything back. No mud for the fields either.',
        cost: { wood: 40, gold: 15 },
        care: { all: 0.85 },
        secs: 30,
      },
      {
        id: 'move',
        text: 'Carry food and goods uphill',
        help: 'Food and goods are safe. The houses by the river are not.',
        cost: { gold: 12 },
        care: { store: 1, people: 1 },
        secs: 60,
      },
    ],
    hit: [{ near: 'river', r: 6, share: 0.25, harm: 0.5 }],
    ...{ store: 0.2, look: 'flood', said: 'The river has come over the bank at {place}.' },
    good(c, D, k) {
      if (k < 0.6) return '';
      lasts(c, D, { days: C.season * 4, farm: 0.2, text: 'River mud on the fields' });
      return 'The mud makes its fields richer for a year.';
    },
  },
  blizzard: {
    ...{ name: 'Blizzard', of: 1, season: 3, warn: 240, w: 1.2 },
    find: (c, P) => by_region(c, P),
    sign: 'The birds over {land} fly south, all of them, and the sky in the north is white. A great snow is coming. It will last a day.',
    ...{ line: 'A great snow comes over {land}', help: 'Wood and a roof for everybody.' },
    has: { shelter: 10 },
    ready: (c, pl) => (pl.store.wood > pl.people * 1.5 ? [{ text: 'Plenty of firewood', n: 20 }] : []),
    ways: [
      {
        id: 'wood',
        text: 'Stack wood and salt the roads',
        help: 'Warm houses, and roads you can still use.',
        cost: { gold: 25 },
        care: { all: 0.8 },
      },
      {
        id: 'in',
        text: 'Everybody stays inside',
        help: 'Nobody freezes. Hardly any work is done that day.',
        care: { men: 1, wood: 0.8 },
        pays: { days: 1, work: -0.6, text: 'Everybody sits by the fire' },
      },
    ],
    on: { days: 1, march: -0.7, burn: 1, work: -0.2, text: 'Snow up to the windows' },
    ...{ men: 0.08, sky: ['storm', 1], look: 'snow', said: 'The great snow is here. Over {land} nobody gets far today, friend or enemy.' },
    mend: {
      text: 'Clear the roads',
      help: 'Men with shovels open the roads at once.',
      cost: { gold: 20 },
      done: 'The roads of {land} are open again.',
    },
  },
  avalanche: {
    ...{ name: 'Avalanche', of: 1, season: 3, warn: 240, w: 1.2 },
    find: (c, P) =>
      PASSES.map((q, pass) => {
        const region = c.land.region_of(q.p);
        const mine =
          [...c.armies.values()].some((a) => a.owner === 'you' && !a.sea && (dist(a.p, q.p) < 34 || a.path.some((s) => dist(s, q.p) < 14))) ||
          P.some((pl) => dist(pl.p, q.p) < 80);
        return mine && !shut(c, pass) && { region, pass, p: { ...q.p }, r: PASS_R, place: '' };
      }).filter(Boolean),
    sign: 'A shepherd has seen cracks in the snow above {pass}. One loud word, he says, and all of it comes down.',
    ...{ line: 'The snow cracks above {pass}', help: 'Keep your men out of it.' },
    ready: (c, pl, D) =>
      D && [...c.land.pieces.values()].some((q) => q.sub === 'watchtower' && !q.dead && dist(q.p, D.p) < 20)
        ? [{ text: 'A watch post at the pass', n: 40 }]
        : [],
    ways: [
      {
        id: 'small',
        text: 'Bring it down in small pieces',
        help: 'Men with ropes and drums. The pass is shut for hours, not for days.',
        cost: { gold: 30 },
        care: { all: 0.85 },
      },
      {
        ...{
          id: 'out',
          text: 'Call our men out of the pass',
          help: 'They stop in front of it. The pass will be shut for three days.',
          care: { men: 1 },
        },
        need: (c, D) => (pass_men(c, D).length ? '' : 'None of your men are near it.'),
        now: (c, D) => pass_men(c, D).forEach((a) => step_back(c, a, D)),
      },
    ],
    ...{ men: 0.3, on: { days: 3, shut: 1 }, look: 'snowfall', said: 'The snow has come down. {pass} is shut.' },
    mend: { text: 'Dig the pass free', help: 'The way is open again at once.', cost: { gold: 35 }, done: '{pass} is open again.' },
  },
  drought: {
    ...{ name: 'Drought', of: 1, season: 1, warn: 240, w: 1 },
    find: (c, P) => by_region(c, P, (pl) => n_of(c, pl, 'farm') > 0),
    sign: 'It has not rained over {land} for weeks. In the wells of {place} the bucket comes up half full. The grain will not stand this.',
    ...{ line: 'The wells sink in {land}', help: 'Deep wells and full granaries.' },
    has: { granary: 10 },
    ready: (c, pl) =>
      c.land.at_place(pl.id).some((q) => q.sub === 'well' && !q.dead && (q.level > 2 || q.era > 1)) ? [{ text: 'A deep well', n: 40 }] : [],
    ways: [
      {
        id: 'dig',
        text: 'Dig deep wells and ditches',
        help: 'Most of the harvest is saved.',
        cost: { stone: 30, wood: 15, gold: 15 },
        care: { all: 0.85 },
      },
      {
        ...{ id: 'corn', text: 'Buy grain before prices climb', help: 'The fields dry up, but the granary is fuller today.', cost: { gold: 40 } },
        now: (c) => void put_food(c, 160 * ERA.mat[c.age - 1]),
      },
    ],
    on: { days: C.season, farm: -0.5, text: 'The fields are dry' },
    ...{ sky: ['heat', 1], look: 'dry', said: 'The fields of {land} are brown. Half the harvest is lost until the season turns.' },
    mend: {
      text: 'Bring water in carts',
      help: 'The fields drink again.',
      cost: { gold: 60, wood: 20 },
      done: 'Water carts roll through {land}. The fields turn green.',
    },
  },
  locusts: {
    ...{ name: 'Locusts', of: 1, season: [0, 1, 2], warn: 240, w: 1 },
    find: (c, P) => P.filter((pl) => n_of(c, pl, 'farm') > 0).map((pl) => at_place(pl, { r: 22 })),
    also: (c, D, P) => P.filter((q) => q.id !== D.place && q.region === D.region && n_of(c, q, 'farm') && dist(q.p, D.p) < 200).sort((a, b) => dist(a.p, D.p) - dist(b.p, D.p)).slice(0, 2), // prettier-ignore
    sign: 'A dark cloud stands over the land {wind} of {place}. It is no cloud. It hums, and it comes this way.',
    ...{ line: 'Locusts fly toward {place}', help: 'They hate smoke.' },
    ways: [
      { id: 'smoke', text: 'Light smoke fires at the fields', help: 'Most of them fly on.', cost: { wood: 30 }, per: 'farm', care: { all: 0.85 } },
      {
        ...{ id: 'reap', text: 'Cut the green grain now', help: 'Half a harvest today, and nothing left for them.', care: {} },
        now: (c, D) =>
          void put_food(
            c,
            targets(c, D).reduce((n, q) => n + n_of(c, q, 'farm') * 26, 0),
          ),
      },
    ],
    on: { days: 2, farm: -1, hunt: 0.5, text: 'Locusts have eaten the fields' },
    ...{ look: 'locusts', said: 'The locusts have come down on {place}. The fields are empty, and the hens have never been so fat.' },
    mend: {
      text: 'Sow again',
      help: 'Seed grain from your own storehouse. The fields work again.',
      cost: { gold: 20 },
      done: 'The fields of {place} are sown again.',
    },
  },
  wildfire: {
    ...{ name: 'Forest fire', of: 1, warn: 240, w: 1 },
    find: (c, P) =>
      P.filter((pl) => c.season === 1 || kind_at(c, pl.p) === 'heat')
        .map((pl) => ({ pl, p: woods(c, pl) }))
        .filter((x) => x.p)
        .map(({ pl, p }) => at_place(pl, { p, r: 18 })),
    sign: 'There is smoke in the woods beside {place}. The deer run past the houses. If the wind holds, the fire is here in a few minutes.',
    ...{ line: 'The woods burn beside {place}', help: 'Cut a gap it cannot cross.' },
    has: { well: 15 },
    ways: [
      {
        ...{ id: 'gap', text: 'Cut a wide gap', help: 'The houses are safe, and you keep the wood.', cost: { gold: 20 }, care: { all: 0.85 } },
        now: (c) => void put(c, 'wood', 30 * ERA.mat[c.age - 1]),
      },
      { id: 'pails', text: 'Buckets from every well', help: 'The houses are wet, the wood is lost. Work stops for half a day.', care: { build: 0.8 }, need: (c, D) => (n_of(c, here(c, D), 'well') ? '' : 'There is no well here.'), pays: { days: 0.5, work: -0.7, text: 'Everybody carries water' } }, // prettier-ignore
    ],
    hit: [{ near: 'spot', share: 0.45, harm: 0.7 }],
    ...{ trees: 1, look: 'fire', said: 'The forest fire has reached {place}.' },
    good(c, D, k) {
      if (k < 0.6) return '';
      lasts(c, D, { days: 6, farm: 0.15, text: 'Ash of the burned wood on the fields' });
      return 'Where the wood stood there is room to build now.';
    },
  },
  storm_surge: {
    ...{ name: 'Storm tide', of: 1, season: 2, warn: 240, w: 1.2 },
    find: (c, P) => P.filter((pl) => c.land.places.get(pl.id)?.coast && lies_by(c, pl.p, 30, SALT)).map((pl) => at_place(pl)),
    sign: 'At {place} the tide has not gone out. The gulls sit in the streets. The next one comes with a storm behind it.',
    ...{ line: 'The tide does not go out at {place}', help: 'A sea wall, and no ship at the dock.' },
    ready: (c, pl) =>
      c.land.at_place(pl.id).some((q) => ['quay', 'port'].includes(q.sub) && !q.dead && q.era > 1) ? [{ text: 'A new harbor of stone', n: 30 }] : [],
    ways: [
      {
        id: 'wall',
        text: 'Build up the sea wall',
        help: 'Houses, docks and ships stand behind it.',
        cost: { stone: 35, wood: 15, gold: 10 },
        care: { all: 0.85 },
      },
      { id: 'sea', text: 'Send the ships out to sea', help: 'They ride it out there. The docks take the blow.', cost: { gold: 8 }, care: { ships: 1 }, need: (c, D) => (count(here(c, D).ships || {}) ? '' : 'No ship lies here.') }, // prettier-ignore
      { id: 'move', text: 'Carry food and goods uphill', help: 'Food and goods are safe. The houses at the water are not.', cost: { gold: 12 }, care: { store: 1, people: 1 }, need: (c, D) => (count(here(c, D).ships || {}) ? 'The ships come first.' : '') }, // prettier-ignore
    ],
    hit: [{ near: 'sea', r: 8, share: 0.4, harm: 0.4 }],
    ...{ store: 0.1, ships: 0.4, sky: ['storm', 0.5], look: 'flood', said: 'The sea stands in the streets of {place}.' },
    good(c, D) {
      const n = gain_key(c, 4);
      return n ? `The storm has washed a wreck ashore: ${n}.` : '';
    },
  },
  eruption: {
    ...{ name: 'Eruption', of: 1, warn: 240, w: 0.7, once: 2 * 16000 },
    find: (c, P) => {
      const p = V(VOLCANO.at[0] * LAND_K, VOLCANO.at[1] * LAND_K);
      return by_region(c, P, (pl) => dist(pl.p, p) < FAR_FIRE).map((x) => ({ ...x, p, r: FAR_FIRE }));
    },
    also: (c, D, P) => P.filter((q) => q.id !== D.name && dist(q.p, D.p) < FAR_FIRE).sort((a, b) => dist(a.p, D.p) - dist(b.p, D.p)),
    sign: 'The hot springs of {land} boil, and the ground hums at night. Old Cinder is waking up. The shepherds give it a day.',
    ...{ line: 'Old Cinder wakes up', help: 'Leave in time, or prop up the roofs.' },
    ways: [
      {
        id: 'prop',
        text: 'Prop the roofs, sweep the ash',
        help: 'Roofs hold, and people have somewhere to hide.',
        cost: { wood: 45, gold: 20 },
        care: { all: 0.8 },
      },
      {
        id: 'leave',
        text: 'Everybody leaves for a day',
        help: 'Nobody dies. No work today, and the houses take what comes.',
        care: { people: 1 },
        pays: { days: 1, work: -0.9, farm: -0.5, text: 'They camp in the hills' },
      },
    ],
    hit: [{ near: 'cone', share: 0.3, harm: 0.5 }],
    on: { days: 1, farm: -0.5, work: -0.2, text: 'Ash lies on everything' },
    ...{ people: 0.05, sky: ['ashfall', 0.5], look: 'eruption', said: 'Old Cinder throws fire. Stones fall as far as {place}.' },
    mend: { text: 'Sweep the ash away', help: 'Everybody can work again.', cost: { gold: 25 }, done: 'The streets of {land} are swept.' },
    good(c, D) {
      ash_fell(c, D.region);
      const d = c.deposits?.find((q) => !q.found && REGIONS[D.region] && region_of_id(c, q.place) === D.region);
      if (d && c.rnd() < 0.5) d.rich = (d.rich || 1) * 1.25;
      return 'The ash makes every field of the land richer for six days.';
    },
  },
  quake: {
    ...{ name: 'Earthquake', of: 1, warn: 90, w: 1 },
    find: (c, P) => P.filter((pl) => c.land.at_place(pl.id).length > 5).map((pl) => at_place(pl, { r: 40 })),
    sign: 'All the dogs of {place} howl at once, and the water in the well shakes. The ground will move, and soon.',
    ...{ line: 'The dogs howl in {place}: an earthquake', help: 'Props for the walls, people outside.' },
    knows: { buttress: 25, steel: 25, concrete: 15 },
    ways: [
      { id: 'prop', text: 'Beams against walls and towers', help: 'Most of it will stand.', cost: { wood: 35 }, care: { all: 0.8 } },
      {
        id: 'out',
        text: 'Everybody into the fields',
        help: 'Nobody is under a roof when it comes. The walls take it alone.',
        care: { people: 1 },
        pays: { days: 0.25, work: -0.8, text: 'Everybody stands in the fields' },
      },
    ],
    hit: [
      { near: 'all', kinds: ['wall', 'gate', 'tower'], share: 0.7, harm: 0.3 },
      { near: 'all', kinds: ['work'], share: 1, harm: 0.1 },
      { near: 'all', share: 0.12, harm: 0.4 },
    ],
    ...{ people: 0.02, look: 'quake', said: 'The ground of {place} has moved.' },
  },
  plague: {
    ...{ name: 'Plague', warn: 240, w: 1 },
    find: (c, P) =>
      P.filter((pl) => pl.people > (REGIONS[pl.region]?.dangers.includes('plague') ? 150 : 500) && !n_of(c, pl, 'infirmary') && !has(c, 'sewers') && pl.people > (n_of(c, pl, 'well') * 180)).map((pl) => at_place(pl)), // prettier-ignore
    sign: 'In one house of {place} they are all sick, and the water carrier too. It has not spread. Not yet.',
    ...{ line: 'Sickness in one house of {place}', help: 'Clean water, or closed gates.' },
    has: { well: 10 },
    knows: { hospital: 20 },
    ready: (c, pl) => (pl.region === 'fen' ? [{ text: 'The herbs of the marsh', n: 50 }] : []),
    ways: [
      { id: 'heal', text: 'Healers and clean water', help: 'Few will die, and trade goes on.', cost: { gold: 45 }, care: { all: 0.85 } },
      {
        id: 'close',
        text: 'Close the gates',
        help: 'It stays in a few streets and goes nowhere else. No trade for four days.',
        care: { all: 0.75, spread: 1 },
        pays: { days: 4, trade: -1, text: 'The gates are closed' },
      },
    ],
    on: { days: 6, sick: 0.01, work: -0.25, spread: 1, text: 'The plague' },
    ...{ look: 'sick', said: 'The plague is in {place}. Every day people die, until somebody ends it.' },
    mend: {
      text: 'Send healers',
      help: 'The sickness ends.',
      cost: { gold: 60 },
      done: 'The last sick house of {place} opens its windows. The nurses are carried through the streets.',
      joy: 8,
      why: 'The nurses are heroes',
    },
  },
  marsh_fever: {
    ...{ name: 'Marsh fever', warn: 90, w: 2 },
    find: (c) =>
      c.me === 'fen'
        ? []
        : [...c.armies.values()]
            .filter((a) => a.owner === 'you' && !a.fight && (c.dangers.marsh?.[a.id] || 0) >= 1.5 * DAY)
            .map((a) => ({ army: a.id, place: '', region: c.land.region_of(a.p), p: V(a.p.x, a.p.y), r: 6 })),
    sign: 'The men of {army} cough all night. They have slept in the wet for too long. Soon it will be fever.',
    ...{ line: '{army} coughs in the marsh', help: 'Dry ground, or healers.' },
    ways: [
      {
        id: 'dry',
        text: 'March out of the marsh',
        help: 'They go home. On dry ground nobody falls ill.',
        care: { all: 1 },
        cmd: (c, D) => ({ do: 'home', army: D.army }),
      },
      { id: 'medic', text: 'Healers, dry boots, hot soup', help: 'They stay where they are and stay well.', cost: { gold: 25 }, care: { all: 0.9 } },
    ],
    on: { days: 6, fever: 0.03, text: 'Marsh fever' },
    ...{ look: 'sick', said: '{army} has the marsh fever. Every day three men in a hundred die while they stay in the wet.' },
    mend: { text: 'Send healers', help: 'The fever ends.', cost: { gold: 35 }, done: '{army} is well again.' },
  },
  city_fire: {
    ...{ name: 'Great fire', ages: [1, 4], warn: 120, w: 1 },
    find: (c, P) =>
      has(c, 'concrete')
        ? []
        : P.filter((pl) => pl.people > 140)
            .map((pl) => ({ pl, q: thick(c, pl) }))
            .filter((x) => x.q)
            .map(({ pl, q }) => at_place(pl, { p: V(q.p.x, q.p.y), r: 10 })),
    sign: 'A baker of {place} has lost his roof to the oven, and it still glows. It is dry, there is wind, and the houses stand close. All the bells ring.',
    ...{ line: 'Sparks over the roofs of {place}', help: 'Buckets, or a gap between the houses.' },
    has: { well: 15 },
    ways: [
      { id: 'watch', text: 'Buckets and a watch in every street', help: 'It burns out in one yard.', cost: { gold: 25 }, care: { all: 0.85 } },
      {
        id: 'gap',
        text: 'Pull down two houses',
        help: 'The fire cannot jump the gap. Two houses are lost for certain.',
        care: { all: 0.75 },
        now: (c, D) => pull_down(c, D, 2),
      },
    ],
    hit: [{ near: 'spot', share: 0.75, harm: 1, dead: 1 }],
    ...{ people: 0.01, blocks: 3, look: 'fire', said: 'Fire in {place}! It jumps from roof to roof.' },
    good(c, D) {
      if (!D.n) return '';
      const pl = here(c, D),
        n = Math.round(D.n * 5 * ERA.mat[c.age - 1]);
      if (pl) (put(c, 'wood', n), put(c, 'stone', n));
      return `The guilds give ${n} wood and ${n} stone toward the new houses.`;
    },
  },
  smog: {
    ...{ name: 'Smog', ages: [3, 7], warn: 240, w: 1 },
    find: (c, P) => P.filter((pl) => n_of(c, pl, 'coalplant') * 12 >= 12 && pl.people > 200).map((pl) => at_place(pl)),
    sign: 'The air over {place} is yellow at noon. Laundry hung out white comes in gray, and there is no wind in sight.',
    ...{ line: 'Yellow air over {place}', help: 'Less coal, or more trees.' },
    has: { garden: 10, wind: 15 },
    ways: [
      {
        id: 'trees',
        text: 'Plant parks and rows of trees',
        help: 'The air clears, the chimneys stay lit.',
        cost: { gold: 35, wood: 10 },
        care: { all: 0.85 },
      },
      {
        id: 'slow',
        text: 'Bank the fires for two days',
        help: 'Clean air, but only half the power.',
        care: { all: 0.9 },
        pays: { days: 2, power: -0.5, text: 'The power houses run at half' },
      },
    ],
    on: { days: 8, mood: -8, sick: 0.002, smog: 1, text: 'Yellow air' },
    ...{ look: 'smog', said: 'In {place} the lamps burn at noon. People cough and curse the chimneys.' },
    mend: { text: 'Plant parks', help: 'The air clears.', cost: { gold: 50, wood: 15 }, done: 'You can see the hills from {place} again.' },
  },
  strike: {
    ...{ name: 'Strike', ages: [3, 6], warn: 180, w: 1.2 },
    find: (c, P) => P.filter((pl) => pl.mood < 45 && (works_in(c, pl) >= 20 || pl.people > 350)).map((pl) => at_place(pl)),
    sign: 'A crowd stands at the gates of the factory in {place}. They want bread, shorter days and an answer. If they get none, every wheel stops.',
    ...{ line: 'Crowds at the factory in {place}', help: 'Pay, promise, or send the guards.' },
    ways: [
      {
        id: 'pay',
        text: 'Pay them more',
        help: 'Everybody goes back to work, and they will not forget it.',
        cost: { gold: 60 },
        care: { all: 1, sure: 1 },
        now: (c, D) => cheer(here(c, D), 8, 'Better pay'),
      },
      { id: 'force', text: 'Send the guards', help: 'The wheels turn. This city will be 20 less calm.', care: { all: 1, sure: 1 }, need: (c, D) => (count(here(c, D).garrison) >= 10 ? '' : 'It takes ten soldiers in the city.'), now: (c, D) => rough(c, here(c, D)) }, // prettier-ignore
    ],
    luck: ['Let them shout', 'They stop work for two days.'],
    on: { days: 2, work: -1, text: 'Nobody works: a strike' },
    ...{ look: 'crowd', said: 'No smoke over {place}. The factory stands still.' },
    mend: {
      text: 'Pay them more',
      help: 'They go back to work.',
      cost: { gold: 90 },
      done: 'The gates of {place} open, and the wheels turn.',
      joy: 5,
      why: 'Better pay',
    },
  },
  market_crash: {
    ...{ name: 'Market crash', ages: [3, 5], warn: 240, w: 1 },
    find: (c, P) => (seat(c) && P.some((pl) => n_of(c, pl, 'market')) ? [at_place(seat(c), { place: '', all: 1 })] : []),
    sign: 'Prices have climbed for two days. Even the coachmen buy shares now. Your banker has sold his own, and looks at the floor.',
    ...{ line: 'Prices climb far too fast', help: 'Lock away a reserve, or sell.' },
    has: { bank: 20 },
    ways: [
      {
        ...{
          id: 'save',
          text: 'Lock gold away in the bank',
          help: 'It keeps the shops open, and comes back in three days.',
          cost: { gold: 70 },
          care: { all: 0.85 },
        },
        now: (c, D, cost) => void c.dangers.on.push({ id: D.id, all: 1, way: 1, t: c.t, until: c.t + 3 * DAY, k: 1, x: { back: cost.gold } }),
      },
      { id: 'sell', text: 'Sell key goods while they are expensive', help: 'Half of what you hold, at a high price. The crash comes all the same.', need: (c) => (spare_keys(c) ? '' : 'You have too little to sell.'), now: (c) => sell_keys(c) }, // prettier-ignore
    ],
    on: { days: 3, gold: -0.4, text: 'Nobody buys: the market has crashed' },
    ...{ look: '', said: 'By noon nobody wants to buy anything. The shops earn little for three days.' },
    mend: {
      text: 'Buy from every shop',
      help: 'The crown buys, so others dare to buy again.',
      cost: { gold: 60 },
      done: 'The shops are full of people again.',
    },
    good(c, D) {
      lasts(c, D, { days: 3, price: -0.35 });
      return 'Whoever still has gold buys key goods for a third less.';
    },
  },
  reactor: {
    ...{ name: 'Reactor fire', ages: [5, 7], warn: 180, w: 2 },
    find: (c, P) =>
      P.map((pl) => ({ pl, q: houses(c, pl).find((q) => q.sub === 'reactor' && (q.share() < 0.85 || idle(pl, 'reactor'))) }))
        .filter((x) => x.q)
        .map(({ pl, q }) => at_place(pl, { p: V(q.p.x, q.p.y), r: 12 })),
    sign: 'A red lamp burns in the reactor of {place}. It is damaged, or nobody looks after it, and it gets hotter every minute.',
    ...{ line: 'A red lamp in the reactor of {place}', help: 'Cool it, or shut it down.' },
    ready: (c, pl) => (houses(c, pl).some((q) => q.sub === 'reactor' && q.level > 1) ? [{ text: 'A backup cooling system', n: 60 }] : []),
    ways: [
      {
        id: 'cool',
        text: 'Bring in a backup cooling system',
        help: 'The lamp goes out, the power stays on.',
        cost: { gold: 60, iron: 15 },
        care: { all: 0.95 },
      },
      {
        id: 'stop',
        text: 'Shut it down',
        help: 'Safe for certain. No power from it for two days.',
        care: { all: 1, sure: 1 },
        pays: { days: 2, power: -0.8, text: 'The reactor is shut down' },
      },
    ],
    hit: [{ near: 'spot', share: 1, harm: 1, dead: 1 }],
    ...{ people: 0.08, blocks: 6, on: { days: 66, mood: -6, sick: 0.001, text: 'Dead ground around the reactor' } },
    ...{ look: 'fire', said: 'The reactor of {place} burns. Nobody will live around it for a very long time.' },
    mend: {
      text: 'Clear the dead ground',
      help: 'A long, expensive job. People can come back.',
      cost: { gold: 160, stone: 60 },
      done: 'Birds are back at the reactor of {place}.',
    },
  },
  blackout: {
    ...{ name: 'Blackout', ages: [3, 7], warn: 180, w: 1.2 },
    find: (c, P) => P.filter((pl) => dark(pl)).map((pl) => at_place(pl)),
    sign: 'The lamps of {place} flicker every evening. The machines want more power than there is. One more, and all of it goes out.',
    ...{ line: 'The lamps flicker in {place}', help: 'More power, or fewer lamps.' },
    ways: [
      { id: 'spare', text: 'Set up spare engines', help: 'Loud, expensive, and it works.', cost: { gold: 45, iron: 8 }, care: { all: 0.9 } },
      {
        id: 'turns',
        text: 'Dark streets, one after another',
        help: 'The factories run. People sit in the dark for three days.',
        care: { all: 0.8 },
        pays: { days: 3, mood: -5, text: 'Dark streets in turns' },
      },
    ],
    on: { days: 6, work: -0.6, lit: 1, text: 'No power at all' },
    ...{ look: '', said: 'All the lights of {place} are out. The factories stand still until there is enough power.' },
    mend: {
      text: 'Set up spare engines',
      help: 'The lights go on again.',
      cost: { gold: 70, iron: 12 },
      done: 'The lights of {place} are on again.',
    },
  },
  virus: {
    ...{ name: 'New sickness', ages: [5, 6], warn: 240, w: 1 },
    find: (c, P) =>
      P.some((pl) => pl.people > 500)
        ? [
            at_place(
              P.reduce((a, b) => (b.people > a.people ? b : a)),
              { place: '', all: 1 },
            ),
          ]
        : [],
    sign: 'A strange cough, far away. The doctors there have shut their doors. Somebody from that town landed in {place} last week.',
    ...{ line: 'A strange cough far away', help: 'Doctors, or closed airports.' },
    ready: (c, pl) =>
      (n_of(c, pl, 'infirmary') ? [{ text: 'A hospital', n: 25 }] : []).concat(
        houses(c, pl).some((q) => q.sub === 'scriptorium' && q.era > 1) ? [{ text: 'A laboratory', n: 15 }] : [],
      ),
    ways: [
      { id: 'cure', text: 'Pay for a cure', help: 'The doctors work day and night. Trade goes on.', cost: { gold: 110 }, care: { all: 0.85 } },
      {
        id: 'close',
        text: 'Close ports and airports',
        help: 'Few fall ill. A third less gold for three days.',
        care: { all: 0.8 },
        pays: { days: 3, gold: -0.35, all: 1, text: 'Ports and airports are closed' },
      },
    ],
    on: { days: 4, sick: 0.02, work: -0.25, text: 'The new sickness' },
    ...{ look: 'sick', said: 'The new sickness is in every city of yours, and it is quick.' },
    mend: {
      text: 'Pay for a cure',
      help: 'It ends in all your cities.',
      cost: { gold: 160 },
      done: 'The cure works. In every city people hug strangers.',
      joy: 6,
      why: 'The sickness is over',
    },
    good: (c) => (learned(c, 0.5) ? 'Your doctors have learned a lot: half of what you study now is done.' : ''),
  },
  rogue: {
    ...{ name: 'Machines go wrong', ages: [6, 7], warn: 180, w: 1.5 },
    find: (c, P) => (robots(c).reduce((n, h) => n + row_n(units_of(h), thinks), 0) >= 30 ? [at_place(seat(c), { place: '', all: 1 })] : []),
    sign: 'This morning every robot you have stood still for one second. All of them, the same second. Nobody gave that order.',
    ...{ line: 'The robots stood still for a second', help: 'People in charge, or a guard program.' },
    ways: [
      { id: 'guard', text: 'Load a guard program', help: 'Most of them stay ours.', cost: { gold: 90 }, care: { all: 0.85 } },
      {
        id: 'hand',
        text: 'Put people in charge of every machine',
        help: 'Safe for certain. A fifth less work for two days.',
        care: { all: 0.95 },
        pays: { days: 2, work: -0.2, all: 1, text: 'People steer every machine' },
      },
    ],
    ...{ robots: 0.2, look: '', said: 'One robot in five has walked off or gone dark.' },
    good: (c, D, k) => (k > 0.5 && learned(c, 1) ? 'But their code is open now, and your scholars read it: what you study is as good as done.' : ''),
  },
  solar_storm: {
    ...{ name: 'Sun storm', ages: [7, 7], warn: 240, w: 1.2 },
    find: (c) => [at_place(seat(c), { place: '', all: 1 })],
    sign: 'Northern lights over every land, bright enough to read by. The sun has thrown something at us. It arrives in a day.',
    ...{ line: 'Lights in the sky: a sun storm comes', help: 'Shields, or everything off in time.' },
    has: { citydome: 30 },
    ways: [
      {
        id: 'shield',
        text: 'Shield the lines',
        help: 'The power stays on. Orbit is blind only for hours.',
        cost: { gold: 110, iron: 20 },
        care: { all: 0.85 },
      },
      {
        id: 'off',
        text: 'Shut everything down in time',
        help: 'Half a day in the dark, then all goes on as before.',
        care: { all: 0.85 },
        pays: { days: 0.5, power: -0.8, all: 1, text: 'Everything is switched off' },
      },
    ],
    on: { days: 2, power: -0.4, blind: 1, text: 'The sun storm' },
    ...{ look: 'lights', said: 'The storm of the sun is here. Nothing in orbit answers, not yours and not theirs.' },
    mend: { text: 'Mend the lines', help: 'The power is back.', cost: { gold: 90 }, done: 'The lines hum again.' },
    good: () => 'Their eyes in orbit are blind too: a good hour to march.',
  },
  meteor: {
    ...{ name: 'Falling star', ages: [7, 7], warn: 480, w: 0.8, once: 1e9 },
    find: (c, P) => P.filter((pl) => pl.kind !== 'site').map((pl) => at_place(pl, { r: 14, p: V(pl.p.x + 9, pl.p.y - 7) })),
    sign: 'A new star stands in the sky, and it grows. The sky watchers have worked it out three times: it will fall on {place}.',
    ...{ line: 'A star falls toward {place}', help: 'Shoot it, or get everybody out.' },
    ways: [
      { id: 'shoot', text: 'Shoot it out of the sky', help: 'Only dust comes down.', cost: { gold: 90 }, care: { all: 1, sure: 1 }, need: (c) => (has(c, 'lance') || has(c, 'laser') || has(c, 'missiles') ? '' : 'You have no weapon that reaches it.') }, // prettier-ignore
      {
        id: 'leave',
        text: 'Empty the city and prop it up',
        help: 'Nobody dies, and most houses stand. No work for a day.',
        cost: { gold: 45, stone: 25 },
        care: { people: 1, build: 0.85 },
        pays: { days: 1, work: -1, text: 'The city stands empty' },
      },
    ],
    hit: [{ near: 'spot', share: 0.85, harm: 0.9, dead: 1 }],
    ...{ people: 0.12, blocks: 4, look: 'meteor', said: 'The star has fallen on {place}.' },
    good: (c) => {
      const n = gain_key(c, 8, 'titanium');
      return n ? `In the crater lies ${n}.` : '';
    },
  },
};
const FAR_FIRE = 150; // stones of the fire mountain fly so far, fewer the farther
for (const id in DANGERS) DANGERS[id].id = id;
const region_of_id = (c, id) => (c.places.get(id === c.me ? 'home' : id) || {}).region;

// ---------------------------------------------------------------- small helpers of the rows
const here = (c, D) => c.places.get(D.place || D.name) || null;
const targets = (c, D) => [D.place || D.name, ...(D.places || [])].map((id) => c.places.get(id)).filter((q) => q && q.owner === 'you');
const works_in = (c, pl) => (c.districts || []).reduce((n, d) => n + (d.place === pl.id && d.kind === 'works' ? d.blocks.length : 0), 0);
const idle = (pl, k) => {
  const j = pl.jobs?.find((q) => q.id === k);
  return !!j && j.max > 0 && j.n < j.max * 0.5;
};
const dark = (pl) => pl.power?.need > 0 && pl.power.make < 0.75 * pl.power.need;
// the house with the most others within ten tiles, if they stand close
function thick(c, pl) {
  const L = houses(c, pl);
  if (L.length < 12) return null;
  let best = null,
    most = 5;
  for (let i = 0; i < L.length; i += Math.ceil(L.length / 12)) {
    const n = L.reduce((a, q) => a + (dist(q.p, L[i].p) < 10 ? 1 : 0), 0);
    if (n > most) [best, most] = [L[i], n];
  }
  return best;
}
const put = (c, k, n) => {
  const pl = seat(c);
  pl.store[k] = Math.max(pl.store[k], Math.min(k === 'gold' ? 1e9 : pl.cap.goods, pl.store[k] + Math.round(n)));
};
const put_food = (c, n) => {
  const pl = seat(c);
  if (pl.larder) pl.larder.plain = (pl.larder.plain || 0) + n;
  pl.store.food += n;
};
function cheer(pl, n, why) {
  pl.joy = Math.min(20, (pl.joy || 0) + n);
  pl.joy_why = why;
}
function rough(c, pl) {
  pl.calm = Math.max(0, (pl.calm ?? 100) - 20);
  pl.grief = Math.min(25, (pl.grief || 0) + 6);
}
function gain_key(c, n, key = '') {
  const L = KEY_GOODS[c.age] || [],
    k = key && (key in (c.vault.keys || {}) || L.includes(key)) ? key : L[(c.seed + Math.floor(c.t)) % L.length];
  if (!k) return '';
  const was = c.vault.keys[k] || 0,
    now = Math.max(was, Math.min(key_room(c), was + n));
  c.vault.keys[k] = now;
  return now > was + 0.5 ? `${Math.round(now - was)} ${low(name_of(k))}` : '';
}
const spare_keys = (c) => Object.values(c.vault.keys || {}).reduce((n, v) => n + (v >= 4 ? Math.floor(v / 2) : 0), 0);
function sell_keys(c) {
  const n = spare_keys(c);
  for (const k in c.vault.keys) if (c.vault.keys[k] >= 4) c.vault.keys[k] -= Math.floor(c.vault.keys[k] / 2);
  put(c, 'gold', n * 8 * cost_of_age(c.age));
}
function learned(c, part) {
  const R = c.research;
  if (!R?.now || !TECH[R.now]) return false;
  R.points = Math.max(R.points, part * price(c, R.now));
  return true;
}
const pass_men = (c, D) =>
  [...c.armies.values()].filter((a) => a.owner === 'you' && !a.sea && !a.fight && (dist(a.p, D.p) < 34 || a.path.some((s) => dist(s, D.p) < 14)));
// out of the snow, the way they came: who stands in it goes to its edge, who comes stops before it
function step_back(c, a, D) {
  a.path = [];
  a.follow = 0;
  a.order = { do: 'camp', p: V(a.p.x, a.p.y), why: 'They wait until the snow is down.' };
  const d = dist(a.p, D.p);
  if (d > 16) return;
  const u = d > 0.1 ? V((a.p.x - D.p.x) / d, (a.p.y - D.p.y) / d) : V(0, 1);
  c._to(a, V(D.p.x + u.x * 20, D.p.y + u.y * 20));
}
function pull_down(c, D, n) {
  const pl = here(c, D),
    L = houses(c, pl)
      .filter((q) => !is_wonder(q.sub))
      .sort((a, b) => dist(b.p, D.p) - dist(a.p, D.p) || a.id - b.id)
      .filter((q) => dist(q.p, D.p) < D.r + 3)
      .slice(0, n);
  for (const q of L) harm(c, pl, q, 1, true);
  if (L.length) c.land.plan_rev++;
}

// ---------------------------------------------------------------- how ready
export function ready_rows(c, pl, id, D = null) {
  const R = DANGERS[id],
    out = [];
  if (!R || !pl) return out;
  const n = stands(c, pl).n;
  for (const k in R.has || {}) if (n[k]) out.push({ text: Defs.HOUSE[k]?.name || cap(k), n: R.has[k] });
  for (const k in R.knows || {}) if (has(c, k)) out.push({ text: TECH[k].name, n: R.knows[k] });
  if (R.ready) out.push(...R.ready(c, pl, D));
  for (const key of ['ready.' + id, 'ready.all']) for (const r of fx_rows(c, key, 'you', pl)) out.push({ text: r.text, n: r.n });
  const sum = out.reduce((a, r) => a + r.n, 0);
  if (sum > 100) out.push({ text: 'Doing more won’t help', n: 100 - sum });
  return out.sort((a, b) => b.n - a.n);
}
export const ready_for = (c, pl, id, D = null) => clamp(ready_rows(c, pl, id, D).reduce((a, r) => a + r.n, 0) / 100, 0, 1);
// How hard it comes for one thing (houses, stores, people...): 1 = as bad as it can be. A sure way leaves nothing.
function hard_on(c, D, what, pl = here(c, D)) {
  const W = DANGERS[D.id].ways,
    did = D.did
      .filter((x) => pc(c) - x.at >= (W.find((w) => w.id === x.how)?.secs || 0) || D.stage === 'blow')
      .map((x) => W.find((w) => w.id === x.how)?.care || {});
  if (did.some((x) => x.sure || x[what] === 1)) return 0;
  const by = did.reduce((n, x) => Math.max(n, x[what] ?? x.all ?? 0), 0);
  return 1 - KEEP * clamp(ready_for(c, pl, D.id, D) + by, 0, 1);
}
const KINDS = ['build', 'store', 'people', 'work', 'wood', 'ships', 'men', 'spread'];

// ---------------------------------------------------------------- words
const WIND = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
function say(c, D, text) {
  const pl = here(c, D);
  return cap(
    text
      .replaceAll('{place}', pl?.name || 'your city')
      .replaceAll('{land}', REGIONS[D.region]?.name || 'your land')
      .replaceAll('{army}', c.armies.get(D.army)?.name || 'your army')
      .replaceAll('{pass}', PASSES[D.pass]?.name || 'the pass')
      .replaceAll('{wind}', WIND[(c.seed + Math.floor(D.t)) % 8]),
  ).replace(/([.?!] )([a-z])/g, (_, a, l) => a + l.toUpperCase());
}
const in_time = (s) => (s < 45 ? 'in less than a minute' : s < 90 ? 'in a minute' : `in ${Math.round(s / 60)} minutes`);
add_news({ danger: { w: 2, good: 1, cat: 'mine' } });
const tell = (c, D, text, kind = 'bad') => c.tell('danger', text, D.p, kind);

// ---------------------------------------------------------------- what could come now
// A number 0..1 out of what is known, so that looking twice gives the same and nothing is drawn.
function chance(c, ...a) {
  let h = (c.seed | 0) ^ 0x9e3779b9;
  for (const x of a) for (const s of String(x)) h = Math.imul(h ^ s.charCodeAt(0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const in_season = (R, c) => R.season === undefined || [].concat(R.season).includes(c.season);
const fits_age = (R, c) => !R.ages || (c.age >= R.ages[0] && c.age <= R.ages[1]);
export function danger_next(c) {
  const S = c.dangers;
  if (!c.full || !S || S.now || c.over || c.t < FIRST || crisis_now(c)) return null;
  if (c.t - (S.last.any ?? -1e9) < APART || c.t - (S.quiet ?? -1e9) < CALM || c.play?.exile) return null;
  const turn = Object.values(S.seen).reduce((a, b) => a + b, 0) + '/' + c.day,
    P = c
      ._list()
      .filter((q) => q.owner === 'you' && q.kind !== 'site' && !q.siege && !c.danger_near(q))
      .map((q) => [chance(c, turn, q.id) - (q.id === seat_id(c) ? 0.5 : 0), q])
      .sort((a, b) => a[0] - b[0])
      .slice(0, LOOK)
      .map((x) => x[1]);
  if (!P.length) return null;
  let best = null,
    most = 0;
  for (const id in DANGERS) {
    const R = DANGERS[id],
      ago = c.t - (S.last[id] ?? -1e9);
    if (!fits_age(R, c) || !in_season(R, c) || (R.once && ago < R.once) || S.on.some((e) => e.id === id && !e.way)) continue;
    const own = R.of ? P.filter((q) => REGIONS[q.region]?.dangers.includes(id)) : P;
    if (R.of && !own.length && id !== 'avalanche') continue;
    for (const x of R.find(c, own)) {
      if (R.of && !REGIONS[x.region]?.dangers.includes(id)) continue;
      const w =
        ((R.w * (R.of ? 1.5 : 1)) / (1 + (S.seen[id] || 0))) * (ago < AGAIN ? 0.1 : 1) * (0.6 + 0.8 * chance(c, turn, id, x.place || x.region));
      if (w > most) [best, most] = [{ id, ...x }, w];
    }
  }
  return best;
}

// ---------------------------------------------------------------- the sign
const size_of = (pl) => clamp((pl?.people || 40) / 160, 0.6, 5);
function cost_of(c, D, W, S = size_of(here(c, D))) {
  const out = {},
    k = W.per ? targets(c, D).reduce((n, q) => n + n_of(c, q, W.per), 0) || 1 : S;
  for (const g in W.cost || {}) out[g] = Math.max(1, Math.round(W.cost[g] * k * (g === 'gold' ? cost_of_age(c.age) : ERA.mat[c.age - 1])));
  return out;
}
const cmd_of = (D, how) => ({ do: 'ready', danger: D.id, ...(D.place && { place: D.place }), how });
export function danger_start(c, x) {
  const S = c.dangers,
    R = DANGERS[x?.id];
  if (!R || S.now) return false;
  const warn = R.warn * (has(c, 'almanac') ? 1.5 : 1),
    D = { places: [], army: 0, ...x, t: c.t, warn, at: pc(c) + warn, did: [], stage: 'sign', cur: 0, n: 0 };
  if (R.also)
    D.places = R.also(
      c,
      D,
      c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
    ).map((q) => q.id);
  const text = say(c, D, R.sign),
    ways = R.ways.filter((w) => !w.need?.(c, D)).slice(0, 2);
  D.price = Object.fromEntries(ways.map((w) => [w.id, cost_of(c, D, w)])); // what the card says is what is taken, though the town grows while it lies there
  S.now = D; // the previews of the answers look at it
  if (ways.length) {
    const L = R.luck ? luck(...R.luck) : luck(),
      id = ask_player(c, {
        ...{ kind: 'danger', key: 'danger:' + R.id, size: 2, never: true, p: D.p, ttl: warn, x: { danger: R.id, t: D.t } },
        text,
        options: [...ways.map((w) => ({ id: w.id, text: w.text, help: w.help, cost: D.price[w.id], cmd: cmd_of(D, w.id) })), L],
      });
    if (!id) {
      S.now = null;
      return false;
    }
  } else tell(c, D, `${text} ${R.help}`, 'warn');
  S.last.any = c.t;
  if (R.look) show(c, 'rising', D.p.x, D.p.y, 0, D.r);
  power_event(c, { kind: 'danger', to: 'you', place: D.place || D.name || '', x: { id: R.id, stage: 'sign' } });
  return true;
}
add_ask('danger', {
  never: true,
  gone: (c, q) => c.dangers.now?.t !== q.x.t || c.dangers.now.id !== q.x.danger || c.dangers.now.stage !== 'sign' || c.dangers.now.did.length > 0,
});
add_source({ id: 'disaster', when: danger_next, make: danger_start, about: (c, x) => x.id });

// ---------------------------------------------------------------- the blow
function harm(c, pl, q, share, dead) {
  if (q.dead) return;
  const least = q.kind === 'keep' || !dead ? 0.05 : 0;
  q.hp = Math.max(q.hp_max * least, q.hp - q.hp_max * share);
  if (q.hp <= 0) {
    q.hp = 0;
    q.dead = true;
  }
  c.land.rev++;
  c._stands?.delete(pl.id);
  forget(c.land, new Set([q.id]), true);
}
function bury(c, holder, share) {
  const u = units_of(holder),
    gone = {};
  for (const k in u) {
    if (k.startsWith('hero_')) continue;
    const n = Math.min(u[k], Math.floor(u[k] * share + c.rnd()));
    if (n > 0) gone[k] = n;
  }
  const n = Math.min(count(gone), count(u) - 1); // somebody always digs himself out
  if (n < 1) return 0;
  let over = count(gone) - n;
  for (const k in gone) {
    const m = Math.min(over, gone[k]);
    over -= m;
    if (!(gone[k] -= m)) delete gone[k];
  }
  vet_drop(holder, gone);
  for (const k in gone) if (!(u[k] -= gone[k])) delete u[k];
  return n;
}
function die(c, pl, share) {
  const n = Math.min(Math.max(0, Math.floor(pl.people) - 12), Math.floor(pl.people * share + c.rnd()));
  if (n < 1) return 0;
  pl.people -= n;
  pl.grief = Math.min(25, (pl.grief || 0) + Math.min(12, 3 + (60 * n) / (pl.people + n)));
  return n;
}
// what lasts: x = the row `on`, k = how hard
function lasts(c, D, x, k = 1, way = 0) {
  const { days, ...more } = x,
    on = c.dangers.on,
    who =
      x.all || D.all
        ? { all: 1 }
        : D.army
          ? { army: D.army }
          : D.pass !== undefined
            ? { pass: D.pass }
            : D.place
              ? { place: D.place }
              : { region: D.region };
  for (const w of who.place && D.places.length ? targets(c, D).map((q) => ({ place: q.id })) : [who])
    on.push({
      id: D.id,
      ...w,
      name: D.name || D.place || '',
      at: D.region,
      p: V(D.p.x, D.p.y),
      t: c.t,
      until: c.t + days * DAY,
      k,
      x: more,
      ...(way && { way: 1 }),
    });
  if (on.length > 24) on.splice(0, on.length - 24);
}
function make_sky(c, region, kind, days) {
  const s = (c.sky[region] ||= {});
  Object.assign(s, {
    now: kind,
    from: c.t,
    until: c.t + days * DAY,
    next: { kind: 'clear', len: 200 },
    wind: kind === 'storm' ? 1 : 0.4,
    a: s.a || 0,
  });
  delete s.made;
}
const pass_tiles = (c, i) => {
  const { p } = PASSES[i],
    out = [];
  for (let y = -PASS_R; y <= PASS_R; y++)
    for (let x = -PASS_R; x <= PASS_R; x++) if (x * x + y * y <= PASS_R * PASS_R) out.push(c.land.tile(V(p.x + x, p.y + y)));
  return out.filter((t) => t >= 0);
};
const shut = (c, i) => c.dangers.on.some((e) => e.pass === i && e.x.shut);
// Snow over the pass: ground as it was made becomes rock, and later what it was made as. What somebody dug or built there stays.
function shut_pass(c, i) {
  const L = c.land;
  L.set_ground(
    pass_tiles(c, i).filter((t) => L.ground[t] === L.base[t] && ![G.ROCK, G.RIVER, G.SEA, G.BRIDGE, G.WALL].includes(L.ground[t])),
    G.ROCK,
  );
}
function open_pass(c, i) {
  const L = c.land,
    by = new Map();
  for (const t of pass_tiles(c, i))
    if (L.ground[t] === G.ROCK && L.base[t] !== G.ROCK) by.has(L.base[t]) ? by.get(L.base[t]).push(t) : by.set(L.base[t], [t]);
  for (const [kind, tiles] of by) L.set_ground(tiles, kind);
}
function fall(c, p, share, D = null) {
  let mine = 0;
  for (const a of [...c.armies.values()]) {
    if (a.sea || a.fight || dist(a.p, p) > PASS_R + 1) continue;
    const n = bury(c, a, share * (a.owner === 'you' && D ? D.care.men : 1));
    if (a.owner === 'you') mine += n;
  }
  return mine;
}

function strike(c, D) {
  const R = DANGERS[D.id],
    S = c.dangers,
    P = targets(c, D),
    care = {};
  for (const k of KINDS) care[k] = Math.round(hard_on(c, D, k) * 1000) / 1000;
  D.care = care;
  D.stage = 'blow';
  D.said = [];
  const k = care.work;
  if (R.sky && care.work > 0) make_sky(c, D.region, ...R.sky);
  if (R.store && care.store > 0)
    for (const pl of P) {
      const own = pl.own || {},
        part = R.store * care.store;
      // of the common stores only what lies here
      take_food(c, pl, pl.store.food * part * clamp((own.food || 0) / Math.max(1, pl.cap.food), 0, 1));
      for (const g of ['wood', 'stone', 'iron']) pl.store[g] *= 1 - part * clamp((own.goods || 0) / Math.max(1, pl.cap.goods), 0, 1);
      if (pl.yard) for (const g in pl.yard) pl.yard[g] *= 1 - part;
    }
  let dead = 0,
    men = 0,
    ships = 0;
  if (R.people) for (const pl of P) dead += die(c, pl, R.people * care.people * (D.id === 'eruption' ? near_cone(D, pl.p) : 1));
  if (R.ships && care.ships > 0)
    for (const pl of P)
      for (const s in pl.ships || {}) {
        const n = Math.min(pl.ships[s], Math.floor(pl.ships[s] * R.ships * care.ships + c.rnd()));
        ships += n;
        if (!(pl.ships[s] -= n)) delete pl.ships[s];
      }
  if (D.pass !== undefined) men = fall(c, D.p, R.men, D);
  else if (R.men)
    for (const a of [...c.armies.values()]) {
      // who sleeps in the open. The people of the north know snow
      if (a.sea || a.fight || c.land.region_of(a.p) !== D.region || (a.owner === 'you' ? c.me : a.owner) === 'frost') continue;
      const n = bury(c, a, R.men * (a.owner === 'you' ? care.men : 1));
      if (a.owner === 'you') men += n;
    }
  if (R.robots) men += walk_off(c, D, R.robots * care.men);
  if (R.on && k > 0) lasts(c, D, R.on.shut ? { ...R.on, days: R.on.days * k } : R.on, k);
  if (D.pass !== undefined && k > 0) shut_pass(c, D.pass);
  if (R.blocks && care.build > 0) burn_blocks(c, D, Math.max(1, Math.round(R.blocks * care.build)));
  if (dead) D.said.push(`${many(dead, 'person').replace('persons', 'people')} died.`);
  if (men) D.said.push(D.id === 'rogue' ? `${many(men, 'machine')} are gone for now.` : `${many(men, 'soldier')} died.`);
  if (ships) D.said.push(`${many(ships, 'ship')} sank.`);
  if (R.look) show(c, { flood: 'flood', fire: 'fire', quake: 'quake', eruption: 'ash', meteor: 'blast' }[R.look] || 'rising', D.p.x, D.p.y, 0, D.r);
  tell(
    c,
    D,
    calm_blow(care, R) ? `${say(c, D, R.said).split('. ')[0].replace(/\.$/, '')}. ${thanks(D, R)}` : say(c, D, R.said),
    calm_blow(care, R) ? 'warn' : 'bad',
  );
  S.last[D.id] = S.last.any = c.t;
  S.seen[D.id] = (S.seen[D.id] || 0) + 1;
  beat(c, 'danger');
  power_event(c, {
    kind: 'danger',
    to: 'you',
    place: D.place || D.name || '',
    n: k,
    x: { id: D.id, stage: 'blow', ready: Math.round((1 - k) * 100) / 100 },
  });
}
const calm_blow = (care) => Math.max(care.build, care.work) < 0.5;
const thanks = (D, R) => (D.did.length ? `What you did holds: "${R.ways.find((w) => w.id === D.did.at(-1).how).text}".` : 'You were ready for it.');
const near_cone = (D, p) => clamp((FAR_FIRE - dist(p, D.p)) / (FAR_FIRE - 45), 0.15, 1);
function burn_blocks(c, D, n) {
  const box = { x0: D.p.x - D.r - 6, x1: D.p.x + D.r + 6, y0: D.p.y - D.r - 6, y1: D.p.y + D.r + 6 };
  const L = (blocks_in(c.land, box) || []).filter((b) => c.places.get(b.place)?.owner === 'you' && b.up);
  L.sort((a, b) => dist(a, D.p) - dist(b, D.p) || a.b - b.b);
  for (const b of L.slice(0, n)) if (block_hit(c, b.b, 1e9)?.fell) show(c, 'fire', b.x, b.y);
}
function walk_off(c, D, share) {
  let n = 0;
  const back = [];
  for (const h of robots(c)) {
    const u = units_of(h);
    for (const k in u) {
      if (!thinks(k)) continue;
      const m = Math.min(u[k], Math.floor(u[k] * share + c.rnd()));
      if (m < 1 || count(u) - m < 1) continue;
      u[k] -= m;
      vet_drop(h, { [k]: m });
      if (!u[k]) delete u[k];
      n += m;
      if (Math.floor(m / 2)) back.push([h.units ? h.id : '', h.units ? '' : h.id, k, Math.floor(m / 2)]);
    }
  }
  if (back.length) c.dangers.on.push({ id: D.id, all: 1, name: D.name || '', p: D.p, t: c.t, until: c.t + DAY, k: 1, x: { robots: back } });
  return n;
}

// does this piece lie where it strikes
function struck(c, D, h, q) {
  const kinds = h.kinds || ['house'],
    work = q.kind === 'house' && is_wonder(q.sub);
  if (work ? !kinds.includes('work') : !kinds.includes(q.kind)) return 0;
  if (h.near === 'river') return lies_by(c, q.p, h.r, wet_of(D.region)) ? 1 : 0;
  if (h.near === 'sea') return ['quay', 'shipyard', 'port'].includes(q.sub) ? 2 : lies_by(c, q.p, h.r, SALT) ? 1 : 0;
  if (h.near === 'spot') return dist(q.p, D.p) <= D.r + 2 ? 1 : 0;
  if (h.near === 'cone') return near_cone(D, q.p);
  return 1;
}
// One step of the blow: the next pieces in the order of their numbers, then the woods. true = all done.
function blow_on(c, D) {
  const R = DANGERS[D.id],
    k = D.care.build;
  let left = PIECES,
    died = 0;
  if (R.hit && k > 0) {
    const P = targets(c, D);
    while ((D.i || 0) < P.length && left > 0) {
      const pl = P[D.i || 0],
        L = c.land
          .of_place(pl.id)
          .filter((q) => q.place === pl.id && !q.dead && q.id > D.cur)
          .sort((a, b) => a.id - b.id)
          .slice(0, left);
      for (const q of L) {
        D.cur = q.id;
        left--;
        for (const h of R.hit) {
          const s = struck(c, D, h, q);
          if (!s) continue;
          // being ready saves houses from the fire that kills, and makes a blow lighter that only hurts
          const p = h.dead ? h.share * k : h.share;
          if (c.rnd() >= p * Math.max(s, s > 1 ? 9 : 0)) break;
          harm(c, pl, q, h.dead ? h.harm : h.harm * k, h.dead);
          show(c, R.look === 'quake' ? 'quake' : R.look === 'flood' ? 'flood' : 'fire', q.p.x, q.p.y, q.id);
          D.n++;
          if (q.dead) died++;
          break;
        }
      }
      if (left > 0) {
        D.i = (D.i || 0) + 1;
        D.cur = 0;
      }
    }
    if (died) c.land.plan_rev++;
    if ((D.i || 0) < P.length) return false;
  }
  if (R.trees && (D.wood || 0) < 6) {
    // from the middle outward
    D.wood = (D.wood || 0) + 1;
    const r = (D.r * D.wood) / 6,
      L = c.land
        .trees_near(D.p, r)
        .filter((q) => dist(q, D.p) <= r)
        .slice(0, 120);
    if (L.length) c.land._cut_down(L);
    for (let i = 0; i < 3; i++) {
      const a = c.rnd() * 6.283;
      show(c, 'fire', D.p.x + Math.sin(a) * r * 0.9, D.p.y + Math.cos(a) * r * 0.9);
    }
    return false;
  }
  return true;
}
function finish(c, D) {
  const R = DANGERS[D.id],
    k = Math.max(D.care.build, D.care.work),
    out = [...D.said];
  if (R.hit)
    out.unshift(D.n ? `${many(D.n, 'building')} ${D.n === 1 ? 'is' : 'are'} damaged in ${here(c, D)?.name || 'your cities'}.` : 'No building is hurt.');
  const good = k > 0 ? R.good?.(c, D, k) : '';
  if (good) out.push(good);
  if (D.n) out.push('Click the city and press "Mend what is broken".');
  c.dangers.now = null;
  c.dangers.hurt = D.n ? [...new Set(targets(c, D).map((q) => q.id))].slice(0, 6) : c.dangers.hurt || [];
  if (out.length) tell(c, D, out.join(' '), D.n || D.said.length ? 'warn' : 'good');
}

// ---------------------------------------------------------------- what lasts
const mine = (pl) => pl && pl.owner === 'you';
const holds = (e, pl) => (e.all ? true : e.place ? e.place === pl.id : e.region ? e.region === pl.region : false);
function ended(c, e, by = '') {
  if (e.pass !== undefined && e.x.shut) open_pass(c, e.pass);
  if (e.x.back) put(c, 'gold', e.x.back);
  if (e.x.robots) {
    let n = 0;
    for (const [a, id, k, m] of e.x.robots) {
      const h = a ? c.armies.get(a) : c.places.get(id);
      if (!h || h.owner !== 'you') continue;
      units_of(h)[k] = (units_of(h)[k] || 0) + m;
      n += m;
    }
    if (n) tell(c, e, `${many(n, 'machine')} answer again and are back in line.`, 'good');
  }
  if (by || e.way) return;
  const D = { ...e, region: e.region || e.at },
    M = DANGERS[e.id]?.mend; // saves of 28 December may hold a row of the great war without a name
  if (M && e.x.shut) tell(c, e, say(c, D, M.done), 'good');
  else if (M && !c.dangers.on.some((o) => o !== e && o.id === e.id && !o.way))
    tell(c, e, `${DANGERS[e.id].name}: it is over${e.name && !e.all && c.places.get(e.name) ? ` in ${c.places.get(e.name).name}` : ''}.`, 'good');
}
function on_step(c) {
  const S = c.dangers,
    d = 10 / DAY;
  for (const e of [...S.on]) {
    const pl = e.place ? c.places.get(e.place) : null;
    let over = c.t >= e.until || (e.place && !mine(pl));
    if (e.x.sick)
      for (const q of e.place ? [pl] : c._list().filter((q) => mine(q) && q.kind !== 'site' && holds(e, q)))
        if (mine(q)) {
          e.dead = (e.dead || 0) + q.people * e.x.sick * e.k * d;
          const n = Math.min(Math.floor(e.dead), Math.max(0, Math.floor(q.people) - 12));
          e.dead -= Math.floor(e.dead);
          if (n) {
            q.people -= n;
            q.grief = Math.min(25, (q.grief || 0) + 1);
          }
        }
    // along the roads to the next city, once a day
    if (
      e.x.spread &&
      !over &&
      e.k > 0.5 &&
      !S.on.some((o) => o.id === e.id && o.way && o.place === e.place) &&
      c.rnd() < d * 0.6 &&
      S.on.filter((o) => o.x.spread).length < 4
    ) {
      const to = c
        ._list()
        .filter((q) => mine(q) && q.kind !== 'site' && q.people > 60 && !S.on.some((o) => o.id === e.id && o.place === q.id) && dist(q.p, pl.p) < 220)
        .sort((a, b) => dist(a.p, pl.p) - dist(b.p, pl.p))[0];
      if (to) {
        S.on.push({ ...e, place: to.id, name: to.id, p: V(to.p.x, to.p.y), t: c.t, dead: 0, k: 1 - KEEP * ready_for(c, to, e.id), x: { ...e.x } });
        c.tell('danger', `A cart driver has brought the plague from ${pl.name} to ${to.name}.`, to.p, 'bad');
      }
    }
    if (e.x.fever) {
      const a = c.armies.get(e.army);
      if (!a || c.land.tag_near(a.p) !== 'marsh') over = true;
      else if (!a.fight) {
        e.dead = (e.dead || 0) + count(a.units) * e.x.fever * e.k * d;
        if (e.dead >= 1) {
          bury(c, a, Math.floor(e.dead) / Math.max(1, count(a.units)));
          e.dead %= 1;
        }
      }
    }
    if (e.x.smog && pl) pl.smog = over ? 0 : 1;
    if (e.x.lit && pl && !(pl.power?.need > 0 && pl.power.make < pl.power.need)) over = true;
    if (e.x.shut && c.t - e.t < 40)
      for (const a of [...c.armies.values(), ...c.carts.values()]) if (!a.sea && !a.fight && dist(a.p, e.p) <= PASS_R + 1) set_free(c, a);
    if (over) {
      S.on.splice(S.on.indexOf(e), 1);
      ended(c, e);
    }
  }
}
function marsh_step(c) {
  const M = c.dangers.marsh;
  for (const a of c.armies.values())
    if (a.owner === 'you' && !a.sea) {
      if (c.land.tag_near(a.p) === 'marsh') M[a.id] = (M[a.id] || 0) + 10;
      else if (M[a.id]) (M[a.id] -= 40) > 0 || delete M[a.id];
    }
  for (const id in M) if (!c.armies.has(+id)) delete M[id];
}
// the cause is gone before it struck: the army marched out, the city is lost, there is power again
function gone_by(c, D) {
  if (D.army) {
    const a = c.armies.get(D.army);
    if (!a) return ' ';
    if (c.land.tag_near(a.p) !== 'marsh') return `${a.name} is on dry ground. The cough goes away.`;
    D.p = V(a.p.x, a.p.y);
  }
  if (D.id === 'blackout' && !dark(here(c, D) || {})) return say(c, D, 'There is enough power in {place} again.');
  if (D.pass === undefined && !D.army && !targets(c, D).length) return ' ';
  return '';
}
export function danger_step(c, dt = 10) {
  const S = c.dangers;
  if (!c.full || !S) return;
  const war = c.fights.some((f) => f.place && c.places.get(f.place)?.owner === 'you') || c._list().some((q) => q.owner === 'you' && q.siege);
  if (war) S.quiet = c.t;
  marsh_step(c);
  if (S.on.length) on_step(c);
  const D = S.now;
  if (!D) return;
  if (D.stage === 'sign') {
    const why = gone_by(c, D);
    if (why) {
      S.now = null;
      if (why.trim()) tell(c, D, why, 'good');
      return;
    }
    // nobody can prepare while he leads a fight, and nothing strikes a city that is being stormed
    if (war || c.busy_fight) D.at += dt / (c.play.beat.tempo || 1);
    else if (pc(c) >= D.at) strike(c, D);
    return;
  }
  if (blow_on(c, D)) finish(c, D);
}
on_slot('danger_step', danger_step);
save_key('dangers', { fresh: () => ({ now: null, last: {}, seen: {}, on: [], marsh: {}, hurt: [], quiet: -1e9 }) });

// ---------------------------------------------------------------- the sums of the others
// what a crisis does for some days has the same shape (crisis.js)
// what lasts from elsewhere: a crisis, and a great war won or lost (power/great.js)
const others = (c) => [...(c.crisis?.x.on || []), ...(c.brain?.great?.on || []).filter((e) => c.t < e.until)];
const of = (c, pl, k) => [...(c.dangers?.on || []), ...others(c)].filter((e) => e.x[k] && holds(e, pl));
const word = (e) => e.x.text || DANGERS[e.id].name;
export function danger_flow(c, pl, x, R, note, f) {
  if ((!c.dangers?.on?.length && !others(c).length) || pl.owner !== 'you') return f;
  const add = (g, text, n) => {
      if (!n) return;
      f[g] = (f[g] || 0) + n;
      note(R, g, text, n);
    },
    T = C.trade;
  // what is made here, with the work of the districts
  const made = Object.fromEntries(['wood', 'stone', 'iron', 'gold'].map((g) => [g, Math.max(0, x.f[g] || 0) + Math.max(0, f[g] || 0)]));
  const field = x.jobs?.farm && x.s.n.farm ? x.jobs.farm.n * (x.s.good.farm / x.s.n.farm) * farm_day(c, x.season) * x.out / T.farm.jobs : 0, // prettier-ignore
    game = x.jobs?.hunter && x.s.n.hunter ? x.jobs.hunter.n * (x.s.good.hunter / x.s.n.hunter) * T.hunter.season[x.season] * x.out / T.hunter.jobs : 0; // prettier-ignore
  let less = 0;
  for (const e of of(c, pl, 'farm')) {
    const n = e.x.farm < 0 ? Math.max(e.x.farm * e.k, -1 - less) : e.x.farm * e.k;
    if (n < 0) less += n;
    add('food', word(e), field * n);
  }
  for (const e of of(c, pl, 'hunt')) add('food', 'Birds and game grow fat on the locusts', game * e.x.hunt * e.k);
  less = 0;
  for (const e of of(c, pl, 'work')) {
    const n = Math.max(e.x.work * e.k, -1 - less);
    less += n;
    for (const g in made) add(g, word(e), made[g] * n);
  }
  for (const e of of(c, pl, 'trade').slice(0, 1)) add('gold', word(e), made.gold * e.x.trade * e.k * (1 + less));
  for (const e of of(c, pl, 'burn')) add('wood', 'Fires day and night in the great snow', -pl.people * C.winter_wood * e.x.burn * e.k * perk(c, pl.owner, 'cold'));
  return f;
}
export const danger_mood = (c, pl) =>
  pl.owner === 'you' && pl.kind !== 'site' ? of(c, pl, 'mood').map((e) => ({ text: word(e), n: e.x.mood * (e.way ? 1 : e.k) })) : [];
// percent on what people pay, for world_gold
export const danger_gold = (c, pl) => of(c, pl, 'gold').map((e) => ({ text: word(e), n: 100 * e.x.gold * e.k }));
export const danger_power = (c, pl) => of(c, pl, 'power').reduce((n, e) => n * (1 + e.x.power * e.k), 1);
// how fast an army gets on. The people of the north walk through any snow.
export function danger_march(c, a) {
  let n = 1;
  for (const e of c.dangers?.on || [])
    if (e.x.march && !a.sea && c.land.region_of(a.p) === e.region && (a.owner === 'you' ? c.me : a.owner) !== 'frost')
      n *= 1 + e.x.march * (a.owner === 'you' ? e.k : 1);
  return n;
}
export const orbit_blind = (c) => (c.dangers?.on || []).some((e) => e.x.blind);

// ---------------------------------------------------------------- the next line and the card of a place
const to_mend = (c, id = '', place = '') =>
  (c.dangers?.on || []).find((e) => !e.way && DANGERS[e.id]?.mend && c.t < e.until && (!e.x.price && !(e.x.farm > 0)) && (!id || e.id === id) && (!place || e.place === place || (!e.place && !e.army && (e.name === place || e.all && place === seat_id(c))))); // prettier-ignore
export function danger_line(c) {
  const S = c.dangers,
    D = c.full && S?.now;
  if (D) {
    const R = DANGERS[D.id],
      left = D.at - pc(c);
    return {
      ...{ id: `danger:${D.id}:${Math.round(D.t)}:${D.stage}`, p: D.p, hot: 1 },
      text: D.stage === 'blow' ? say(c, D, R.said) : `${say(c, D, R.line)}, ${in_time(left)}. ${D.did.length ? 'You are ready for it.' : R.help}`,
    };
  }
  const e = c.full && S && to_mend(c);
  if (!e || c.t - e.t > SAY * (c.play.beat.tempo || 1)) return null;
  const M = DANGERS[e.id].mend;
  return {
    ...{ id: `danger:${e.id}:${Math.round(e.t)}:on`, p: e.p, hot: 1 },
    text: `${DANGERS[e.id].name}${e.name && c.places.get(e.name) && !e.all ? ` in ${c.places.get(e.name).name}` : ''}. Click the city: ${low(M.text)}.`,
  };
}
// The card of a city: its worst line says what threatens it, one button does what helps most for its price.
export function danger_card(c, pl, card) {
  const D = c.dangers?.now,
    sign = D?.stage === 'sign' && (D.place || D.name) === pl.id;
  let fact = '',
    act = null;
  if (sign) {
    const R = DANGERS[D.id],
      W = !D.did.length && R.ways.find((w) => !w.need?.(c, D));
    fact = `${say(c, D, R.line)}, ${in_time(D.at - pc(c))}`;
    if (W) act = { n: 'danger', t: W.text, s: W.help, ic: 'warning', cmd: cmd_of(D, W.id) };
  } else {
    const e = to_mend(c, '', pl.id);
    if (!e) return card;
    const M = DANGERS[e.id].mend;
    fact = `${DANGERS[e.id].name}: ${low(word(e))}`;
    act = { n: 'danger', t: M.text, s: M.help, ic: 'warning', cmd: { do: 'ready', danger: e.id, place: pl.id } };
  }
  const facts = [...card.facts],
    calm = facts.findLastIndex((f) => !f.bad);
  facts[calm < 0 ? facts.length - 1 : calm] = { t: fact, bad: 1 };
  return { ...card, facts, acts: act ? [...card.acts.slice(0, 3), act] : card.acts };
}

// ---------------------------------------------------------------- orders
function mend_plan(c, e) {
  const R = DANGERS[e.id],
    M = R.mend,
    pl = c.places.get(e.place || e.name) || seat(c),
    D = { ...e, places: [], region: e.region || e.at },
    cost = cost_of(c, D, M, size_of(pl)),
    poor = c._pay(seat(c), cost);
  if (poor) return { ...poor, cost };
  return {
    ...{ ok: true, cost, why: M.help, detail: { rows: [] } },
    act: () => {
      for (const k in cost) seat(c).store[k] -= cost[k];
      const S = c.dangers,
        off = S.on.filter(
          (o) => o.id === e.id && !o.way && !o.x.price && !(o.x.farm > 0) && (e.all || e.region ? 1 : o === e || (D.id === 'locusts' && o.t === e.t)),
        );
      S.on = S.on.filter((o) => !off.includes(o));
      for (const o of off) {
        if (o.x.smog && c.places.get(o.place)) c.places.get(o.place).smog = 0;
        ended(c, o, 'you');
      }
      if (M.joy) for (const q of off.length > 1 || e.all ? c._list().filter((q) => mine(q) && q.kind !== 'site') : [pl]) cheer(q, M.joy, M.why);
      tell(c, e, say(c, D, M.done), 'good');
    },
  };
}
export const DANGER_ops = {
  ready(c, cmd, by = 'you') {
    const id = Object.hasOwn(DANGERS, cmd.danger || '') ? cmd.danger : '',
      R = DANGERS[id],
      D = c.dangers?.now;
    if (by !== 'you' || !c.full) return no('That is not for you to order.');
    if (!R) return no('Against which danger?');
    const now = D && D.id === id && (!cmd.place || cmd.place === D.place || cmd.place === D.name) ? D : null;
    if (!now) {
      const e = to_mend(c, id, cmd.place || '');
      if (e) return mend_plan(c, e);
      return no(`There is no sign of it now. ${R.help}`);
    }
    if (now.stage !== 'sign') return no('It is too late for that. It is here.');
    const W = cmd.how ? R.ways.find((w) => w.id === cmd.how) : R.ways.find((w) => !w.need?.(c, now) && !now.did.some((x) => x.how === w.id));
    if (!W) return no(cmd.how ? 'Nobody knows how to do that.' : 'You have done all that helps.');
    if (now.did.some((x) => x.how === W.id)) return no('That is done already.');
    if (now.at - pc(c) < (W.secs || 5)) return no('There is not enough time left for that.');
    const miss = W.need?.(c, now);
    if (miss) return no(miss);
    const cost = { ...(now.price?.[W.id] || cost_of(c, now, W)) },
      poor = c._pay(seat(c), cost);
    if (poor) return { ...poor, cost };
    const go = W.cmd?.(c, now);
    if (go) {
      const r = c.preview({ ...go, hand: 'answer' });
      if (!r.ok) return no(r.why);
    }
    const rows = ready_rows(c, here(c, now), id, now);
    if (W.care?.all) rows.unshift({ text: W.text, n: Math.round(W.care.all * 100) });
    return {
      ...{ ok: true, cost, why: W.help, detail: { rows } },
      act: () => {
        for (const k in cost) seat(c).store[k] -= cost[k];
        now.did.push({ how: W.id, at: pc(c) });
        W.now?.(c, now, cost);
        if (W.pays) lasts(c, now, W.pays, 1, 1);
        if (go) c.do({ ...go, hand: 'answer' });
      },
    };
  },
  avalanche(c, cmd, by = 'you') {
    const i = PASSES.findIndex((q) => q.id === cmd.pass),
      q = PASSES[i];
    if (!c.full) return no('There are no passes here.');
    if (!q) return no('Which pass?');
    if (c.season !== 3 && !['snow', 'storm'].includes(kind_at(c, q.p))) return no('There is no snow up there now. Try in winter.');
    if (!REGIONS[c.land.region_of(q.p)]?.dangers.includes('avalanche'))
      return no('Not enough snow lies on that ridge. It works in the High Steps and the White North.');
    if (shut(c, i)) return no('That pass is buried already.');
    const crew = [...c.armies.values()].filter(
      (a) => a.owner === by && !a.fight && !a.sea && dist(a.p, q.p) < 34 && row_n(a.units, (k) => k === 'sapper' || role_of(k) === 'engineer') >= 5,
    );
    if (!crew.length) return no('It takes an army with five sappers near the pass.');
    const under = [...c.armies.values()].filter((a) => !a.sea && dist(a.p, q.p) <= PASS_R + 1);
    if (under.some((a) => a.owner === by)) return no('Your own men stand in the pass.');
    const friend = under.find((a) => !c.hostile(by, a.owner));
    if (friend) return no(`Men of ${c.who(friend.owner) || 'a peaceful town'} stand there, and you are at peace.`);
    return {
      ...{ ok: true, cost: {}, why: `${cap(q.name)} is shut for three days. Whoever is in it loses three men in ten.`, detail: { rows: [] } },
      act: () => {
        const D = { id: 'avalanche', pass: i, p: { ...q.p }, r: PASS_R, region: c.land.region_of(q.p), place: '', places: [], t: c.t };
        const hit = under.map((a) => [a.owner, bury(c, a, DANGERS.avalanche.men)]).filter((x) => x[1]);
        lasts(c, D, DANGERS.avalanche.on);
        shut_pass(c, i);
        show(c, 'rising', q.p.x, q.p.y, 0, PASS_R);
        const n = hit.reduce((a, x) => a + x[1], 0);
        if (by === 'you')
          tell(
            c,
            D,
            `The mountain comes down on ${q.name}.${n ? ` It buries ${many(n, 'man').replace('mans', 'men')}.` : ''} Nobody gets through for three days.`,
            'good',
          );
      },
    };
  },
  weight: { ready: 2, avalanche: 2 },
};

// ---------------------------------------------------------------- what a sensible player does
const DARES = { gambler: 1, idle: 2 };
export function bot_danger(c, style = 'steady') {
  if (!c.full || !c.dangers || DARES[style] === 2) return false;
  const S = c.dangers,
    D = S.now,
    does = (cmd) => {
      const r = c.preview(cmd);
      return r.ok && Object.keys(r.cost).every((k) => r.cost[k] <= seat(c).store[k] * 0.7) && c.do(cmd).ok;
    };
  if (D?.stage === 'sign' && !D.did.length && !DARES[style]) for (const w of DANGERS[D.id].ways) if (does(cmd_of(D, w.id))) return true;
  const e = to_mend(c);
  if (e && c.t - e.t > 30 && does({ do: 'ready', danger: e.id, ...(e.place && { place: e.place }) })) return true;
  for (const id of S.hurt || []) {
    const pl = c.places.get(id);
    if (mine(pl) && !pl.mending && c.land.at_place(id).some((q) => !q.dead && !q.sound()) && does({ do: 'mend', place: id })) return true;
  }
  return false;
}
