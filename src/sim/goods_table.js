// Foods, comforts and key goods. Data only. Basic goods stay food, wood, stone, iron, gold.
// Two foods and two comforts for each region; n: 1 is what its villages send and its first kitchen garden grows, 2 comes from a second garden.
export const FOODS = {
  salmon: { name: 'Salmon', region: 'frost', n: 1 },
  cloudberries: { name: 'Cloudberries', region: 'frost', n: 2 },
  mountain_cheese: { name: 'Mountain cheese', region: 'stone', n: 1 },
  honey: { name: 'Honey', region: 'stone', n: 2 },
  lamb: { name: 'Lamb', region: 'horse', n: 1 },
  mares_milk: { name: "Mare's milk", region: 'horse', n: 2 },
  dates: { name: 'Dates', region: 'star', n: 1 },
  spices: { name: 'Spices', region: 'star', n: 2 },
  white_bread: { name: 'White bread', region: 'crown', n: 1 },
  apples: { name: 'Apples', region: 'crown', n: 2 },
  olives: { name: 'Olives', region: 'ember', n: 1 },
  figs: { name: 'Figs', region: 'ember', n: 2 },
  mushrooms: { name: 'Mushrooms', region: 'fen', n: 1 },
  eels: { name: 'Eels', region: 'fen', n: 2 },
  oysters: { name: 'Oysters', region: 'sea', n: 1 },
  crab: { name: 'Crab', region: 'sea', n: 2 },
};
// from: site = the site with this good in atlas.js; workshop = made in a workshop on the ground of its region; works = a works district, the new comfort of an age (region '')
export const COMFORTS = {
  furs: { name: 'Furs', region: 'frost', from: 'site', age: 1 },
  lamp_oil: { name: 'Lamp oil', region: 'frost', from: 'workshop', age: 1 },
  silver: { name: 'Silver', region: 'stone', from: 'site', age: 1 },
  bells: { name: 'Bells', region: 'stone', from: 'workshop', age: 1 },
  felt: { name: 'Felt', region: 'horse', from: 'site', age: 1 },
  saddles: { name: 'Saddles', region: 'horse', from: 'workshop', age: 1 },
  glass: { name: 'Glass', region: 'star', from: 'site', age: 1 },
  salt: { name: 'Salt', region: 'star', from: 'site', age: 1 },
  wine: { name: 'Wine', region: 'crown', from: 'site', age: 1 },
  linen: { name: 'Linen', region: 'crown', from: 'site', age: 1 },
  tiles: { name: 'Painted tiles', region: 'ember', from: 'site', age: 1 },
  bronze: { name: 'Bronze', region: 'ember', from: 'workshop', age: 1 },
  dyes: { name: 'Dyes', region: 'fen', from: 'site', age: 1 },
  amber: { name: 'Amber', region: 'fen', from: 'site', age: 1 },
  pearls: { name: 'Pearls', region: 'sea', from: 'site', age: 1 },
  sailcloth: { name: 'Sailcloth', region: 'sea', from: 'workshop', age: 1 },
  soap: { name: 'Soap', region: '', from: 'works', age: 3 },
  radio: { name: 'Radios', region: '', from: 'works', age: 4 },
  cars: { name: 'Cars', region: '', from: 'works', age: 5 },
  home_robot: { name: 'Home robots', region: '', from: 'works', age: 6 },
  orbital_goods: { name: 'Orbital goods', region: '', from: 'works', age: 7 },
};
// dep: deposits in each region · at: fixed places (atlas ids) · made: from what, null = dug · poor: the building that makes 2 a day without a deposit
export const KEYS = {
  horses: {
    name: 'Horses',
    age: 1,
    dep: { horse: 2, crown: 1, star: 1 },
    at: ['great_herds', 'salt_lick', 'wheatley_end', 'noonstead'],
    made: null,
    poor: 'stud',
    use: 'Knights, riders, dragoons, fast carts',
  },
  copper: {
    name: 'Copper',
    age: 2,
    dep: { ember: 2, frost: 1, crown: 1, horse: 1 },
    made: null,
    poor: 'scrap',
    use: 'Cannon and bells, later wires',
  },
  saltpetre: { name: 'Saltpeter', age: 2, dep: { star: 2, fen: 2, sea: 1 }, made: null, poor: 'nitre', use: 'Powder for every gunner and gun you raise' },
  coal: { name: 'Coal', age: 3, dep: { stone: 2, horse: 2, frost: 1, crown: 1 }, made: null, poor: 'kiln', use: 'Power, steel, rails, steamships' },
  rubber: { name: 'Rubber', age: 3, dep: { sea: 2, fen: 1, ember: 1, star: 1 }, made: null, poor: 'refinery', use: 'Motors, wires, tires' },
  steel: { name: 'Steel', age: 3, dep: {}, made: { iron: 1, coal: 1 }, poor: '', use: 'Rails, guns, ships, towers' },
  oil: { name: 'Oil', age: 4, dep: { star: 2, horse: 2, frost: 1, fen: 1 }, made: null, poor: 'coal_oil', use: 'Tanks, planes, ships, power' },
  aluminium: { name: 'Aluminum', age: 4, dep: { ember: 2, stone: 1, crown: 1, sea: 1 }, made: null, poor: 'scrap', use: 'Planes, cars, rockets' },
  uranium: { name: 'Uranium', age: 5, dep: { stone: 1, fen: 1, star: 1, horse: 1 }, made: null, poor: '', use: 'Reactors and the bomb' },
  rare: { name: 'Rare earths', age: 5, dep: { ember: 1, frost: 1, crown: 1, sea: 1 }, made: null, poor: 'recycle', use: 'Chips and motors' },
  chips: { name: 'Chips', age: 5, dep: {}, made: { rare: 0.5 }, poor: '', use: 'Drones, the net, everything after' }, // without rare earths half as many
  lithium: {
    name: 'Lithium',
    age: 6,
    dep: { star: 2, crown: 1, frost: 1, horse: 1 },
    made: null,
    poor: 'seawater',
    use: 'Robots, batteries, drones',
  },
  titanium: { name: 'Titanium', age: 6, dep: { stone: 2, ember: 1, fen: 1, sea: 1 }, made: null, poor: '', use: 'Spacecraft and armor' },
  deuterium: {
    name: 'Deuterium',
    age: 7,
    dep: {},
    at: ['needle', 'firth', 'sound', 'horn'],
    made: null,
    poor: '',
    use: 'Fusion, orbital weapons, the colony ship',
  },
};
// The three goods of each great project, index = age; never two from the deposits of one region.
export const KEY_GOODS = [
  [],
  ['bronze', 'silver', 'linen'],
  ['copper', 'saltpetre', 'silver'],
  ['coal', 'rubber', 'steel'],
  ['oil', 'aluminium', 'steel'],
  ['uranium', 'rare', 'chips'],
  ['lithium', 'titanium', 'chips'],
  ['deuterium', 'titanium', 'chips'],
];
// What soldiers, ships and planes of an age are paid in, index = age; '' costs nothing.
export const GOODS_OF_AGE = [
  null,
  { metal: 'iron', powder: '', fuel: '', high: '' },
  { metal: 'iron', powder: 'saltpetre', fuel: '', high: '' },
  { metal: 'steel', powder: 'saltpetre', fuel: 'coal', high: '' },
  { metal: 'steel', powder: 'saltpetre', fuel: 'oil', high: '' },
  { metal: 'steel', powder: '', fuel: 'oil', high: '' },
  { metal: 'aluminium', powder: '', fuel: 'lithium', high: 'chips' },
  { metal: 'titanium', powder: '', fuel: 'deuterium', high: 'chips' },
];

// Buildings that make or burn key goods. A day of one building with all its hands; the order counts: what stands first feeds what comes later.
// in: takes · out: makes · later: from that age on makes this instead · bare: this share without the key goods it wants, else it stands still without them
// burn: a user (power). Without its fuel it runs at half, never less; how well it runs is run_of(c, id)
export const MAKERS = {
  stud: { name: 'Stud farms', out: { horses: 2 } },
  nitre: { name: 'Niter beds', out: { saltpetre: 2 }, later: { 4: { saltpetre: 6 }, 5: { saltpetre: 10 } } },
  scrap: { name: 'Scrap yards', out: { copper: 2 }, later: { 4: { aluminium: 2 } } },
  recycle: { name: 'Recycling yards', out: { rare: 2, aluminium: 2 } },
  seawater: { name: 'Sea water plants', out: { lithium: 2 } },
  skydock: { name: 'Sky docks', out: { titanium: 4 } },
  kiln: { name: 'Charcoal kilns', in: { wood: 12 }, out: { coal: 2 } },
  coal_oil: { name: 'Coal to oil plants', in: { coal: 6 }, out: { oil: 2 } },
  refinery: { name: 'Refineries', in: { oil: 2 }, out: { rubber: 2 }, more: { oil: 1 / 3 } },
  coalplant: { name: 'Coal power plants', in: { coal: 3 }, burn: true },
  oilplant: { name: 'Oil power plants', in: { oil: 3 }, burn: true },
  reactor: { name: 'Reactors', in: { uranium: 1 }, burn: true },
  fusion: { name: 'Fusion plants', in: { lithium: 1 }, burn: true },
  steelworks: { name: 'Steelworks', in: { iron: 10, coal: 10 }, out: { steel: 10 } },
  chipworks: { name: 'Chip works', in: { rare: 3 }, out: { chips: 6 }, bare: 0.5 },
  steel_block: { name: 'Steel districts', in: { iron: 6, coal: 6 }, out: { steel: 6 } },
  chips_block: { name: 'Chip districts', in: { rare: 1.5 }, out: { chips: 3 }, bare: 0.5 },
};
