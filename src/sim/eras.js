// Every number that grows with the ages. Nobody writes a price, a time or a size by age anywhere else (docs/FULL.md 4.1). Data only.
// Ages count from 1 to 7; tables that start at 0 use era = age - 1.
import { Defs } from './defs.js';
export const AGE_IDS = ['medieval', 'gunpowder', 'industrial', 'worldwar', 'modern', 'future', 'space'];
export const AGE_LEN = 16000; // game seconds
export const AGE_PAR = (n) => (n - 1) * AGE_LEN; // when age n starts on normal
export const YEARS = [1080, 1520, 1840, 1915, 1985, 2045, 2120];
// The year that stands everywhere: in the strip, on a saved game, on the news sheet, in the book. An age begins in the year its page names, and counts from there.
const FULL_YEAR = Defs.CITY.season * 4, // days
  year_at = (t) => Math.floor((t / Defs.CITY.day + Defs.CITY.start_hour / 24) / FULL_YEAR); // whole years of play at second t
export const year_on = (c, t, n) => YEARS[Math.min(n, YEARS.length) - 1] + Math.max(0, year_at(t) - year_at(c.play?.arc?.age_t?.[n - 1] || 0));
export const year_of = (c) => year_on(c, c.t, c.age_of('you'));
export const ERA = {
  ids: ['medieval', 'gunpowder', 'industrial', 'worldwar', 'modern', 'future', 'space'],
  rate: [1, 1.6, 2.6, 4.2, 6.8, 11, 18], // output of a modernized work place
  mat: [1, 1.7, 2.8, 4.5, 7, 11, 17], // stone, wood, iron in prices (a little under rate, so building gets easier)
  cost: [1, 1.6, 2.4, 3.4, 4.6, 6, 7.5], // gold in prices, wages, trade. THE SAME table as AGE_GOLD and PRICE_AGE
  purse: [1, 1.1, 1.2, 1.25, 1.3, 1.4, 1.5], // tax for each head
  cap: [1, 2, 4, 8, 14, 24, 40], // room in stores
  larder: [1, 2, 2.5, 2.6, 3, 4.6, 6.5], // room for food: about ten days of eating in every age, a winter and a bit
  room: [12, 16, 20, 24, 30, 36, 40], // best house
  block: [0, 32, 48, 70, 100, 130, 160], // people in one full block of homes
  grow: [1, 1.5, 2.5, 4, 6, 9, 12],
  calm: [60, 120, 260, 500, 900, 1400, 2000],
  learn: [1, 1.5, 2.2, 3.2, 4.6, 6.5, 9],
  power: [0, 0, 1, 2, 3, 4, 5], // power one modern work place needs
  crowd: [160, 160, 200, 330, 620, 700, 780], // so many soldiers make each of them twice as dear: armies grow with the ages
};
// A big realm keeps a part of its gold for itself: streets, schools, clerks. Under `free` people nothing; above it what is left falls slowly,
// so that more people always bring more gold, but forty cities do not make everything free. Fitted to the incomes of world.md 6 (test/economy_run.mjs prices).
export const TOWN = { free: 600, part: 0.36 };
export const town_keeps = (people) => 1 - Math.min(1, (TOWN.free / Math.max(1, people)) ** TOWN.part);
// The great works of the later ages are what a rich realm saves for: each 30 to 60 minutes of what is left after the soldiers
// are paid when the age begins, paid load by load (test/economy_run.mjs prices).
export const WORK_GOLD = [1, 1, 1, 12, 20, 11, 5, 4];
export const cost_of_age = (n) => ERA.cost[n - 1]; // gold in prices, wages and income
export const AGE_K = 1.16; // hp and harm of soldiers, for each age
export const AGE_CAP = (n) => 1.35 ** (n - 1); // strength a land can keep
// What a building of old turns into: its name and model in each era. The sub never changes, so saves and rules stay.
// The last eight keep their name; their look changes at eras 2 and 4.
export const SKIN = {
  house: ['Timber house', 'Brick house', 'Terrace', 'Apartments', 'Apartment house', 'Green tower', 'Sky home'],
  farm: ['Farm', 'Enclosed farm', 'Steam farm', 'Tractor farm', 'Crop hall', 'Robot farm', 'Grow tower'],
  pasture: ['Pasture', 'Dairy meadow', 'Cattle yard', 'Cattle farm', 'Stock farm', 'Protein farm', 'Culture tanks'],
  mill: ['Mill', 'Tower mill', 'Steam mill', 'Flour works', 'Food plant', 'Food printer', 'Synthesizer'],
  bakery: ['Bakery', 'Bakehouse', 'Bread factory', 'Cafeteria', 'Supermarket', 'Meal hub', 'Meal hub'],
  woodcutter: ['Woodcutter', 'Sawyer', 'Sawmill', 'Timber works', 'Tree farm', 'Fiber farm', 'Fiber farm'],
  quarry: ['Quarry', 'Deep quarry', 'Cement works', 'Concrete works', 'Concrete plant', 'Printer yard', 'Matter yard'],
  mine: ['Iron mine', 'Pumped mine', 'Coal and iron pit', 'Ore works', 'Open pit', 'Robot mine', 'Asteroid dock'],
  market: ['Market', 'Exchange', 'Department store', 'Stores', 'Shopping center', 'Delivery hub', 'Orbital market'],
  tavern: ['Tavern', 'Coffee house', 'Music hall', 'Movie theater', 'Stadium bar', 'Holo hall', 'Sky lounge'],
  chapel: ['Chapel', 'Church', 'Town church', 'Memorial hall', 'Community center', 'Quiet garden', 'Star chapel'],
  scriptorium: ['Scriptorium', 'College', 'Institute', 'Laboratory', 'Research park', 'Mind lab', 'Star academy'],
  granary: ['Granary', 'Grain hall', 'Silo', 'Cold store', 'Food depot', 'Smart store', 'Smart store'],
  storehouse: ['Storehouse', 'Warehouse', 'Freight shed', 'Depot', 'Logistics hub', 'Auto depot', 'Auto depot'],
  smithy: ['Smithy', 'Gunsmith', 'Machine shop', 'Arms factory', 'Defense plant', 'Drone works', 'Orbital works'],
  barracks: ['Barracks', 'Barracks', 'Drill hall', 'Army camp', 'Base', 'Robot base', 'Drop base'],
  stable: ['Stable', 'Stable', 'Horse depot', 'Motor pool', 'Tank hall', 'Mech hall', 'Mech hall'],
  well: ['Well', 'Pump', 'Water tower', 'Waterworks', 'Waterworks', 'Recycler', 'Recycler'],
  watchtower: ['Watchtower', 'Signal tower', 'Telegraph', 'Radio tower', 'Radar', 'Drone nest', 'Orbital eye'],
  fisher: ['Fisher', 'Fisher', 'Fisher', 'Fisher', 'Fisher', 'Fisher', 'Fisher'],
  hunter: ['Hunter', 'Hunter', 'Hunter', 'Hunter', 'Hunter', 'Hunter', 'Hunter'],
  orchard: ['Orchard', 'Orchard', 'Orchard', 'Orchard', 'Orchard', 'Orchard', 'Orchard'],
  dairy: ['Dairy', 'Dairy', 'Dairy', 'Dairy', 'Dairy', 'Dairy', 'Dairy'],
  butcher: ['Butcher', 'Butcher', 'Butcher', 'Butcher', 'Butcher', 'Butcher', 'Butcher'],
  smokehouse: ['Smokehouse', 'Smokehouse', 'Smokehouse', 'Smokehouse', 'Smokehouse', 'Smokehouse', 'Smokehouse'],
  hopfield: ['Hop field', 'Hop field', 'Hop field', 'Hop field', 'Hop field', 'Hop field', 'Hop field'],
  brewery: ['Brewery', 'Brewery', 'Brewery', 'Brewery', 'Brewery', 'Brewery', 'Brewery'],
};
// The fourteen big new things of each age. An id means the invention; if there is none, the building, then the way, then the project.
export const BIG = {
  1: ['garden', 'three', 'collar', 'quay', 'stirrup', 'workshop', 'crane', 'shipyard', 'windlass', 'trebuchet', 'court', 'bellows', 'paper', 'great_bell'],
  2: [
    'matchlock',
    'town_plan',
    'coffee',
    'casting',
    'telescope',
    'coach',
    'banking',
    'star',
    'bayonet',
    'charter',
    'playhouse',
    'broadside',
    'pumps',
    'engine',
  ],
  3: [
    'steam_mill',
    'rifling',
    'railway',
    'factory',
    'canning',
    'breech',
    'steel',
    'telegraph',
    'bridge',
    'gatling',
    'ironclad',
    'firehouse',
    'electric',
    'crossline',
  ],
  4: [
    'trench',
    'assembly',
    'radio',
    'tank',
    'airfields',
    'flight',
    'refining',
    'submarine',
    'grid',
    'radar',
    'medicine',
    'carrier',
    'atom',
    'valley',
  ],
  5: [
    'highway',
    'computer',
    'mbt',
    'television',
    'jets',
    'reactors',
    'airport',
    'towers',
    'missiles',
    'wind',
    'stadium',
    'satellite',
    'network',
    'mindnet',
  ],
  6: [
    'drones',
    'printing3',
    'robots',
    'ai',
    'vertical',
    'exo',
    'maglev',
    'cyber',
    'weather',
    'railgun',
    'fusion',
    'people_first',
    'rockets',
    'skyladder',
  ],
  7: [
    'dropship',
    'station',
    'spires',
    'asteroid',
    'laser',
    'deep_wells',
    'lance',
    'orbital_farm',
    'dome',
    'one_people',
    'sleep',
    'drive',
    'star_map',
    'colony',
  ],
};
