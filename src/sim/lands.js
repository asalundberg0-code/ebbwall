// The eight regions: what grows there, what the ground does, weather, dangers, style (world.md 3.1, 4, 8.8). A region's id is its kingdom's id.
import { PLACES, LAND_K } from './atlas.js';
import { KEYS } from './goods_table.js';

// What a city of a region keeps through all ages. roof and plan: shapes for the drawers · accent: the kingdom's colour · plants, stone: what stands and lies there (stone: a key of Defs.LOOKS.stones)
export const STYLE = {
  frost: { roof: 'steep', plan: 'ring', accent: '#A9C9D6', plants: ['pine', 'birch'], stone: 'grey' },
  stone: { roof: 'stepped', plan: 'terraces', accent: '#6E7F96', plants: ['pine', 'heather'], stone: 'dark' },
  horse: { roof: 'round_tent', plan: 'wide_star', accent: '#C98F2B', plants: ['long_grass', 'poplar'], stone: 'honey' },
  star: { roof: 'flat_dome', plan: 'shaded_grid', accent: '#5A4B9A', plants: ['palm', 'thorn'], stone: 'white' },
  crown: { roof: 'gable', plan: 'lanes_to_square', accent: '#D9B23C', plants: ['oak', 'apple'], stone: 'honey' },
  ember: { roof: 'terraced', plan: 'round_spring', accent: '#B23A1E', plants: ['olive', 'cypress'], stone: 'red' },
  fen: { roof: 'overhanging', plan: 'canals', accent: '#3F6F4A', plants: ['willow', 'alder'], stone: 'grey' },
  sea: { roof: 'hull', plan: 'quay', accent: '#2F86A6', plants: ['sea_pine', 'gorse'], stone: 'white' },
};
// The art kits speak of ground, the game of kingdoms.
export const KIT_REGION = {
  frost: 'north',
  stone: 'mountain',
  horse: 'plains',
  star: 'desert',
  crown: 'empire',
  ember: 'inventors',
  fen: 'forest',
  sea: 'coast',
};

// foods, goods: [first, second] · ground: words for the player · gift: the same as numbers, for whoever holds the ground ·
// sky: weather by season, a kind that stands twice comes twice as often · dangers: ids of danger.js that belong here (those of cities and ages can strike anywhere)
// worked out below from PLACES and KEYS: capital (id), castles, villages, sites, ruin, free (id or ''), keys (key goods that can lie here)
export const REGIONS = {
  horse: {
    name: 'the Long Grass',
    foods: ['lamb', 'mares_milk'],
    goods: ['felt', 'saddles'],
    ground: 'Wind farms are twice as good; pastures need half the ground',
    gift: { wind: 2, pasture_ground: 0.5 },
    dangers: ['drought', 'locusts'],
    sky: { spring: ['rain', 'clear'], summer: ['heat', 'storm'], autumn: ['clear', 'storm'], winter: ['snow', 'clear'] },
  },
  stone: {
    name: 'the High Steps',
    foods: ['mountain_cheese', 'honey'],
    goods: ['silver', 'bells'],
    ground: 'Mines and quarries give 20% more',
    gift: { mine: 1.2, quarry: 1.2 },
    dangers: ['blizzard', 'avalanche', 'quake'],
    sky: { spring: ['rain', 'mist'], summer: ['clear', 'storm'], autumn: ['rain', 'snow'], winter: ['snow', 'snow', 'mist'] },
  },
  sea: {
    name: 'the Thousand Docks',
    foods: ['oysters', 'crab'],
    goods: ['pearls', 'sailcloth'],
    ground: 'Twice as many fish; houses hold 15% more',
    gift: { fish: 2, room: 1.15 },
    dangers: ['storm_surge', 'plague'],
    sky: { spring: ['storm', 'rain'], summer: ['clear', 'mist'], autumn: ['storm', 'storm'], winter: ['storm', 'rain'] },
  },
  fen: {
    name: 'the Wet Woods',
    foods: ['mushrooms', 'eels'],
    goods: ['dyes', 'amber'],
    ground: 'Trees regrow twice as fast; sickness harms half as much',
    gift: { trees: 2, sick: 0.5 },
    dangers: ['flood', 'marsh_fever', 'wildfire'],
    sky: { spring: ['mist', 'mist', 'rain'], summer: ['rain', 'mist'], autumn: ['mist', 'mist', 'rain'], winter: ['snow', 'mist'] },
  },
  ember: {
    name: 'the Smoke Hills',
    foods: ['olives', 'figs'],
    goods: ['tiles', 'bronze'],
    ground: 'Ash makes fields 30% richer for 6 days; hot springs cheer people in winter',
    gift: { ash: 1.3, spring_mood: 2 },
    dangers: ['eruption', 'quake', 'wildfire'],
    sky: { spring: ['rain', 'ashfall'], summer: ['heat', 'storm'], autumn: ['rain', 'rain'], winter: ['rain', 'mist'] },
  },
  star: {
    name: 'the Dry Terraces',
    foods: ['dates', 'spices'],
    goods: ['glass', 'salt'],
    ground: 'Wells serve twice as many; solar farms produce twice as much',
    gift: { well: 2, sun: 2 },
    dangers: ['drought', 'locusts', 'quake'],
    sky: { spring: ['dust', 'clear'], summer: ['heat', 'heat', 'dust'], autumn: ['clear', 'dust'], winter: ['clear', 'rain'] },
  },
  frost: {
    name: 'the White North',
    foods: ['salmon', 'cloudberries'],
    goods: ['furs', 'lamp_oil'],
    ground: 'People work in snow; snow costs the fields nothing more than winter does',
    gift: { snow_work: 1 },
    dangers: ['blizzard', 'avalanche', 'storm_surge'],
    sky: { spring: ['snow', 'mist'], summer: ['clear', 'rain'], autumn: ['snow', 'storm'], winter: ['snow', 'snow', 'snow', 'storm'] },
  },
  crown: {
    name: 'the Old Fields',
    foods: ['white_bread', 'apples'],
    goods: ['wine', 'linen'],
    ground: 'Rich ground everywhere',
    gift: { rich: 1 },
    dangers: ['flood', 'drought', 'wildfire'],
    sky: { spring: ['rain', 'rain', 'clear'], summer: ['clear', 'clear', 'rain'], autumn: ['mist', 'rain'], winter: ['snow', 'mist'] },
  },
};
export const REGION_IDS = Object.keys(REGIONS);
for (const id of REGION_IDS) {
  const of = (kind) => (PLACES[id] || []).filter((p) => p[2] === kind).map((p) => p[0]);
  Object.assign(REGIONS[id], {
    id,
    style: STYLE[id],
    capital: of('capital')[0] || '',
    castles: of('castle'),
    villages: of('village'),
    sites: of('site'),
    ruin: of('ruin')[0] || '',
    free: of('free')[0] || '',
    keys: Object.keys(KEYS).filter((k) => KEYS[k].dep?.[id]),
  });
}

// ---- where the key goods lie: drawn once from the seed, the same land for whoever plays
export const NEAR = 260; // tiles: so near to the border of every kingdom lies each key good it lacks (from age 2 on)
const HOME = {}; // region -> places of its king at the most, without the free city
for (const id of REGION_IDS) HOME[id] = PLACES[id].filter((p) => p[2] !== 'free');
export const region_by_id = {}; // atlas id -> region
for (const id of REGION_IDS) for (const p of PLACES[id]) region_by_id[p[0]] = id;
// tiles from a place (atlas row) to the nearest place of a region
export const border = (p, region) => Math.min(...HOME[region].map((q) => Math.hypot(p[3] - q[3], p[4] - q[4]))) * LAND_K;
const RICH = [0.8, 1, 1.3];

// [{ key, place, rich, found: false }], place = atlas id (never a capital). Two at most in a place; sites first, then villages, then the ruin.
export function draw_deposits(seed) {
  for (let turn = 0; turn < 200; turn++) {
    const L = draw(chance(Math.abs(seed | 0) * 40503 + turn * 7907 + 17));
    if (L) return L;
  }
  throw new Error('draw_deposits: no draw keeps its promise');
}
// numbers 0 <= x < 1 out of a seed; its own, so that this file needs nothing but tables
function chance(n) {
  let a = (n % 2147483646) + 1;
  for (let i = 0; i < 4; i++) a = (a * 48271) % 2147483647;
  return () => (a = (a * 48271) % 2147483647) / 2147483647;
}
function draw(rnd) {
  const out = [],
    held = {},
    put = (key, place) => {
      held[place] = (held[place] || 0) + 1;
      out.push({ key, place, rich: RICH[Math.floor(rnd() * RICH.length)], found: false });
    };
  for (const key in KEYS) for (const id of KEYS[key].at || []) put(key, id);
  for (const key in KEYS) {
    const K = KEYS[key];
    if (K.at || K.made) continue;
    let got = null;
    for (let i = 0; i < 40 && !got; i++) {
      got = [];
      for (const region in K.dep)
        for (let n = 0; n < K.dep[region]; n++) {
          const free = (kind) => PLACES[region].filter((p) => p[2] === kind && (held[p[0]] || 0) < 2 && !got.includes(p)),
            L = ['site', 'village', 'ruin'].map(free).find((l) => l.length);
          got.push(L[Math.floor(rnd() * L.length)]);
        }
      if (!REGION_IDS.every((r) => K.dep[r] || got.some((p) => border(p, r) <= NEAR))) got = null;
    }
    if (!got) return null;
    for (const p of got) put(key, p[0]);
  }
  return out;
}
