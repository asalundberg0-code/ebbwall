// ===== EBBWALL: every number that sets difficulty lives here =====
export const TUNE = {
  raiderHp: 1.1, raiderCount: 1.6, lighthouseHp: 900, keepRange: 4.5, keepCd: 1.2, keepDmg: 5,
  // seconds
  calmTime: 150, highTime: 52, ebbTime: 6, lowTime: 40, floodTime: 7, bellLead: 10, dawdle: 4, spawnGap: 1.0, neapExtra: 14,
  driftwood: 8, salvage: 2, floodWear: .3, drownDepth: .3, wadeDepth: .12,
  // town
  councilEvery: 10,     // seconds between tax, meals and mood changes
  eats: .085,           // food each person eats per council at full rations
  arriveEvery: 5, leaveEvery: 8, keepRoom: 10, cottageRoom: 6, regrow: 170,
  groundBow: .35, innServes: 14, chapelServes: 18,
  roadOwn: 1.6, roadRaider: 1.3, levelRoom: 3, levelTax: 3, // each cottage level: more beds, and the tax of so many more people
  knightEats: .3,       // wheat each knight's horse eats per council
  // fire, per second
  fireGrow: .035, fireBurn: .028, fireSpread: .03, douse: .04, dousers: 4, wellReach: 5.5, wellHelp: .05, rain: .03,
  pitchR: 2.4, pitchTime: 9, pitchDps: 13, pitchRefill: 4, torches: 3,
  // happenings
  askTime: 40, stormTime: 40, feastTime: 40, hulkLoads: 6, hulkWood: 6,
};
export const LEVEL = { low: -0.62, high: 0.95, kingLow: -1.4, kingHigh: 1.6, neapHigh: 0.9 };
export const START = { gold:90, wood:70, stone:20, apples:34 };
export const GOODS = { // buy and sell prices, for one
  wood:{n:'Wood',buy:3,sell:1}, stone:{n:'Stone',buy:6,sell:3}, wheat:{n:'Wheat',buy:5,sell:2}, flour:{n:'Flour',buy:8,sell:3}, hops:{n:'Hops',buy:6,sell:3}, ale:{n:'Ale',buy:12,sell:6}, salt:{n:'Salt',buy:12,sell:6},
  apples:{n:'Apples',buy:4,sell:2,food:1}, bread:{n:'Bread',buy:5,sell:2,food:1}, cockles:{n:'Cockles',buy:4,sell:2,food:1}, fish:{n:'Fish',buy:4,sell:2,food:1}, wool:{n:'Wool',buy:7,sell:3}, cloth:{n:'Cloth',buy:18,sell:9}, bows:{n:'Bows',buy:20,sell:10}, spears:{n:'Spears',buy:14,sell:7} };
export const FOODS = ['apples','bread','cockles','fish'];
export const RATIONS = [ {n:'None',eat:0,mood:-8}, {n:'Half',eat:.5,mood:-3}, {n:'Full',eat:1,mood:0}, {n:'Extra',eat:1.5,mood:3} ];
export const TAXES = [ {n:'None',gold:0,mood:1}, {n:'Low',gold:.16,mood:-1}, {n:'Fair',gold:.3,mood:-3}, {n:'High',gold:.5,mood:-7} ];
// z tiles wide. on: ground it needs. jobs: workers. in -> out after `work` seconds, then carried to the store.
export const B = {
  orchard:{ name:'Orchard', tab:'food', z:3, cost:{wood:9}, hp:70, on:'g-', jobs:1, work:24, out:{apples:4}, open:1, crop:1, desc:'Apples need no cooking. Quick to start, but it feeds few.' },
  wheat:  { name:'Wheat field', tab:'food', z:3, cost:{wood:11}, hp:60, on:'g', jobs:1, work:30, out:{wheat:4}, open:1, crop:1, desc:'Grows wheat for the mill. One field, milled and baked, feeds more than two orchards.' },
  mill:   { name:'Windmill', tab:'food', z:2, cost:{wood:22,stone:4}, hp:150, on:'g-', jobs:1, work:7, in:{wheat:2}, out:{flour:2}, desc:'Grinds wheat into flour. One mill keeps up with four fields.' },
  bakery: { name:'Bakery', tab:'food', z:2, cost:{wood:16,stone:4}, hp:140, on:'g-', jobs:1, work:12, in:{flour:1}, out:{bread:5}, desc:'Bakes flour into bread, five loaves a sack.' },
  hops:   { name:'Hop garden', tab:'food', z:3, cost:{wood:12}, hp:60, on:'g', jobs:1, work:30, out:{hops:3}, open:1, crop:1, desc:'Hops for the brewery.' },
  cockle: { name:'Cockle bed', tab:'food', z:2, cost:{wood:9}, hp:80, on:'c', jobs:1, work:9, out:{cockles:5}, sand:1, open:1, desc:'The richest food there is, on the shell sand. Only while the tide is out.' },
  fishery:{ name:'Fishery', tab:'food', z:2, cost:{wood:14}, hp:110, on:'-', jobs:1, work:15, out:{fish:4}, fish:1, desc:'Fish at every tide, but not in a storm. It stands on the open beach, where raiders land.' },
  pasture:{ name:'Sheep pasture', tab:'food', z:3, cost:{wood:10}, hp:70, on:'g', jobs:1, work:26, out:{wool:3}, open:1, desc:'Sheep give wool for the weaver. Needs plenty of grass.' },
  wood:   { name:'Woodcutter', tab:'work', z:2, cost:{wood:5}, hp:110, on:'g-', jobs:1, work:3, tree:1, out:{wood:7}, desc:'Fells the nearest tree and saws it. Build it close to the woods.' },
  quarry: { name:'Quarry', tab:'work', z:2, cost:{wood:16}, hp:150, on:'q', jobs:2, work:20, out:{stone:4}, desc:'Cuts stone for walls. Goes on the grey stone.' },
  pan:    { name:'Salt pan', tab:'work', z:2, cost:{wood:12}, hp:80, on:'s', jobs:1, work:10, out:{salt:3}, sand:1, open:1, desc:'Salt sells high at the market. Only while the tide is out, on the white crust.' },
  brewery:{ name:'Brewery', tab:'work', z:2, cost:{wood:18,stone:4}, hp:140, on:'g-', jobs:1, work:12, in:{hops:1}, out:{ale:1}, desc:'Turns hops into ale for the inn.' },
  weaver: { name:'Weaver', tab:'work', z:2, cost:{wood:16,stone:4}, hp:140, on:'g-', jobs:1, work:14, in:{wool:2}, out:{cloth:1}, desc:'Weaves wool into cloth. Sell it, or use it to make cottages bigger.' },
  bowyer: { name:'Bowyer', tab:'work', z:2, cost:{wood:14,gold:10}, hp:140, on:'g-', jobs:1, work:20, in:{wood:2}, out:{bows:1}, desc:'Makes bows. Each bow arms one bowman.' },
  spear:  { name:'Spear shop', tab:'work', z:2, cost:{wood:12,gold:8}, hp:140, on:'g-', jobs:1, work:15, in:{wood:2}, out:{spears:1}, desc:'Makes spears. Each spear arms one spearman.' },
  cottage:{ name:'Cottage', tab:'town', z:2, cost:{wood:14}, hp:130, on:'g-', desc:'Room for 6 more people. Cloth and stone make it bigger later.' },
  market: { name:'Market', tab:'town', z:2, cost:{wood:14}, hp:120, on:'g-', jobs:1, man:1, desc:'Buy and sell anything in the town book.' },
  inn:    { name:'Inn', tab:'town', z:2, cost:{wood:20,gold:30}, hp:150, on:'g-', jobs:1, inn:1, work:3, in:{ale:1}, out:{}, desc:'Pours ale. Lifts the mood of 14 people.' },
  chapel: { name:'Chapel', tab:'town', z:2, cost:{stone:14,gold:40}, hp:220, on:'g-', jobs:1, man:1, desc:'Comforts 18 people and softens grief.' },
  garden: { name:'Maypole', tab:'town', z:1, cost:{gold:16,wood:4}, hp:50, on:'g-', desc:'A little joy. The first three count.' },
  well:   { name:'Well', tab:'town', z:1, cost:{stone:6}, hp:120, on:'g-', desc:'Fires close to a well go out much faster.' },
  road:   { name:'Road', tab:'town', z:1, cost:{stone:1}, hp:60, on:'g-.', open:1, road:1, flat:1, desc:'Everybody walks faster on it. So do raiders.' },
  fence:  { name:'Fence', tab:'castle', z:1, cost:{wood:2}, hp:85, on:'g-.', wall:1, desc:'Cheap delay. The sea wears it down on sand.' },
  wall:   { name:'Stone wall', tab:'castle', z:1, cost:{stone:2}, hp:300, on:'g-.', wall:1, desc:'Strong delay. The sea cannot hurt it.' },
  gate:   { name:'Gatehouse', tab:'castle', z:1, cost:{wood:6,stone:4}, hp:340, on:'g-.', wall:1, gate:1, desc:'Your people walk through. Raiders must break it.' },
  tower:  { name:'Tower', tab:'castle', z:2, cost:{wood:10,stone:12}, hp:520, on:'g-', posts:3, wall:1, desc:'Holds 3 bowmen, who shoot further from the top. Useless empty.' },
  stair:  { name:'Wall stair', tab:'castle', z:1, cost:{wood:4,stone:7}, hp:320, on:'g-.', wall:1, posts:2, high:5.6, desc:'A piece of wall with steps. 2 bowmen stand on it, but see less far than from a tower.' },
  stable: { name:'Stable', tab:'castle', z:3, cost:{wood:26,stone:10,gold:20}, hp:200, on:'g', horses:2, desc:'Keeps 2 knights. Their horses eat wheat, or they grow weak.' },
  pitch:  { name:'Pitch trench', tab:'castle', z:1, cost:{wood:8,gold:6}, hp:80, on:'g-.', open:1, flat:1, desc:'Set it alight under raiders. It burns your own fences and soldiers too. New pitch costs 4 wood.' },
  snare:  { name:'Kelp snare', tab:'castle', z:1, cost:{wood:3}, hp:70, on:'.', snare:1, open:1, desc:'Tangled kelp on the sand. Raiders cross it at a crawl.' },
  harpoon:{ name:'Harpoon', tab:'castle', z:2, cost:{wood:24,stone:8,gold:20}, hp:240, on:'g-', jobs:1, man:1, range:9, dmg:52, cd:3.4, boats:1, desc:'Needs one worker. Aims for rafts, then the biggest raider.' },
  sluice: { name:'Sluice', tab:'castle', z:1, cost:{wood:12,stone:8}, hp:220, on:'-.', desc:'Open it once each tide: a burst of sea sweeps the sand and beach around it.' },
  stock:  { name:'Stockpile', z:2, hp:400, on:'g', desc:'Goods are carried here. Build workshops close to it.', cost:{} },
  granary:{ name:'Granary', z:2, hp:400, on:'g', desc:'Food is carried here. Build farms and bakeries close to it.', cost:{} },
};
export const F = {
  bow:   { name:'Bowman', arm:'bows', gold:18, hp:42, dmg:6.5, cd:1.2, range:3.6, high:6.6, speed:1.2, desc:'Takes a bow, 18 gold and one idle villager. Deadly on a tower, weak on the ground.' },
  pike:  { name:'Spearman', arm:'spears', gold:12, hp:60, dmg:4, cd:.9, range:1.0, speed:1.25, seek:2.7, leash:4.8, desc:'Takes a spear, 12 gold and one idle villager. Holds raiders at the wall.' },
  knight:{ name:'Knight', arm:'spears', gold:40, hp:135, dmg:10, cd:.9, range:1.15, speed:2.3, seek:5.5, leash:8.5, horse:1, desc:'Takes a spear, 40 gold, one idle villager and room in a stable. Fast and strong, and rides out to meet raiders.' },
};
export const R = {
  rover:  { name:'Rover', hp:50, speed:.95, bd:6, td:6, tip:'Takes the quickest way in and wrecks what he passes.' },
  thief:  { name:'Thief', hp:32, speed:1.35, bd:7, td:4, loot:1, tip:'Fast. Goes for farms, beds and pans first.' },
  board:  { name:'Boardback', hp:105, speed:.78, bd:8, td:8, armor:.5, tip:'His shield halves arrows.' },
  torch:  { name:'Torchman', hp:38, speed:1.05, bd:4, td:5, fire:1, tip:'Sets buildings on fire. Keep a well close, and stop him early.' },
  ram:    { name:'Ram crew', hp:340, speed:.62, bd:34, td:0, armor:.6, ram:1, big:1, tip:'Breaks walls fast, but it is slow. Let the sea have it.' },
  gannet: { name:'Old Gannet', hp:1300, speed:.6, bd:42, td:22, armor:.6, ram:1, big:1, tip:'The raid captain. He cannot swim either.' },
};
// What fire cannot touch: stone, sand things, the stores
export const NOBURN = new Set(['stock','granary','road','well','wall','stair','tower','gate','sluice','pitch','snare','cockle','pan','quarry','pasture']);
