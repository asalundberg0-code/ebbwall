// Every number of the game. Constants only. Import { Defs } or single tables. Times in seconds, lengths in tiles, speeds in tiles a second.

export const RES = ["stone", "wood", "gold"]
export const START = {stone: 700, wood: 500, gold: 400}
export const START_GARRISON = {archer: 6, spear: 6, swords: 0, mason: 1}

// ---- walls: cost and hp for one tile of length at normal height
export const WALL = {
	wood: {name: "Wooden wall", help: "Cheap and quick. Burns, and axes get through it.", cost: {stone: 0, wood: 2, gold: 0}, hp: 45.0, d: 0.6, ram: 1.3, stone: 1.4, axe: 1.0, burns: true},
	stone: {name: "Stone wall", help: "Strong. Only rams and stone throwers break it.", cost: {stone: 3, wood: 0, gold: 0}, hp: 130.0, d: 1.0, ram: 1.0, stone: 1.0, axe: 0.08, burns: false},
}
export const WALL_H = {
	low: {name: "Low", help: "Cheap. Any ladder reaches it.", h: 1.8, mul: 0.7},
	normal: {name: "Normal", help: "Archers see over it, ladders still reach.", h: 2.6, mul: 1.0},
	high: {name: "High", help: "Only long ladders and siege towers reach the top.", h: 3.6, mul: 1.55},
}
export const WALL_LEN = 4.0
export const POST_GAP = 0.9
// wall tops: cost for one tile of length. cover = share of arrows stopped
export const TOP = {
	plain: {name: "Plain", help: "Nothing to hide behind.", cost: {stone: 0, wood: 0, gold: 0}, cover: 0.1, burns: false},
	battlements: {name: "Battlements", help: "Stops about half the arrows.", cost: {stone: 1, wood: 0, gold: 0}, cover: 0.5, burns: false},
	roofed: {name: "Roofed walk", help: "Best cover for archers, but it burns.", cost: {stone: 0, wood: 2, gold: 0}, cover: 0.75, burns: true},
}

// ---- towers: cost and hp at height 4, both grow with height
export const TOWER = {
	round: {name: "Round tower", help: "Takes 30% less from rams and stones.", cost: {stone: 40, wood: 6, gold: 0}, hp: 900.0, w: 3.0, h_max: 10.0, places: 4, blunt: 0.7, heavy: false},
	square: {name: "Square tower", help: "Cheapest, with room for more archers.", cost: {stone: 32, wood: 6, gold: 0}, hp: 850.0, w: 3.0, h_max: 10.0, places: 5, blunt: 1.0, heavy: false},
	eight: {name: "Eight-sided tower", help: "A little of both: tougher than square, roomier than round.", cost: {stone: 38, wood: 6, gold: 4}, hp: 900.0, w: 3.2, h_max: 10.0, places: 5, blunt: 0.85, heavy: false},
	wide: {name: "Wide tower", help: "Room for a stone thrower or eight archers. Not above height 6.", cost: {stone: 62, wood: 12, gold: 0}, hp: 1400.0, w: 4.6, h_max: 6.0, places: 8, blunt: 1.0, heavy: true},
}
export const TOWER_H = [4.0, 6.0, 8.0, 10.0]
export const ROOF = {
	open: {name: "Open", help: "Every weapon fits. Little cover.", cost: {stone: 0, wood: 0, gold: 0}, cover: 0.4, places: 0, burns: false},
	cone: {name: "Cone roof", help: "Good cover. No room for a stone thrower or a beacon.", cost: {stone: 0, wood: 10, gold: 2}, cover: 0.65, places: -1, burns: true},
	pyramid: {name: "Pyramid roof", help: "Good cover. No room for a stone thrower or a beacon.", cost: {stone: 0, wood: 12, gold: 0}, cover: 0.6, places: 0, burns: true},
	hoarding: {name: "Hoarding", help: "A wooden gallery: two more archers, best cover, burns well.", cost: {stone: 0, wood: 18, gold: 0}, cover: 0.75, places: 2, burns: true},
}
// what stands on a tower. range in tiles on flat ground, more with height
export const ARM = {
	archers: {name: "Archers", help: "Two to eight places for your archers.", cost: {stone: 0, wood: 0, gold: 0}, crew: 0, range: 13.0, min: 0.0, dmg: 9.0, every: 2.4, splash: 0.0, pierce: 0, open: false, heavy: false},
	crossbow: {name: "Giant crossbow", help: "Long reach. Goes through several men and kills siege crews.", cost: {stone: 0, wood: 30, gold: 25}, crew: 2, range: 21.0, min: 2.0, dmg: 60.0, every: 5.5, splash: 0.0, pierce: 3, open: false, heavy: false},
	thrower: {name: "Stone thrower", help: "Very long reach and slow. For crowds. Needs a wide, open tower.", cost: {stone: 20, wood: 45, gold: 30}, crew: 3, range: 27.0, min: 8.0, dmg: 55.0, every: 9.0, splash: 1.8, pierce: 0, open: true, heavy: true},
	pots: {name: "Fire pots", help: "Short reach. Burns ladders, rams and whoever is at the foot.", cost: {stone: 0, wood: 10, gold: 20}, crew: 2, range: 6.0, min: 0.0, dmg: 22.0, every: 5.0, splash: 1.3, pierce: 0, open: false, heavy: false},
	beacon: {name: "Beacon", help: "Lights 14 tiles at night. Soldiers near it hold their nerve.", cost: {stone: 0, wood: 12, gold: 8}, crew: 1, range: 14.0, min: 0.0, dmg: 0.0, every: 0.0, splash: 0.0, pierce: 0, open: true, heavy: false},
}
export const HEIGHT_REACH = 0.9   // extra tiles of range for each unit of height above the target

export const GATE = {
	plain: {name: "Plain gate", help: "A gate in the wall. Opens for your own people only.", cost: {stone: 24, wood: 20, gold: 0}, hp: 480.0, w: 4.0, d: 2.4, h: 3.2, places: 3, cover: 0.45},
	twin: {name: "Twin-tower gate", help: "Two small towers guard the door. Much stronger.", cost: {stone: 70, wood: 26, gold: 10}, hp: 900.0, w: 4.0, d: 3.4, h: 4.4, places: 6, cover: 0.6},
	bridge: {name: "Drawbridge gate", help: "Crosses a moat in front, and is raised when the enemy comes.", cost: {stone: 50, wood: 44, gold: 18}, hp: 700.0, w: 4.0, d: 3.0, h: 3.8, places: 4, cover: 0.55},
}
export const BRIDGE_REACH = 5.0   // tiles of moat a drawbridge can cross

// stages 1 to 3 (index 0 to 2). cost is what that stage costs in all, counted from stage 1
export const KEEP = {
	stages: [
		{name: "Small keep", help: "Where you start.", cost: {stone: 0, wood: 0, gold: 0}, hp: 900.0, w: 7.0, h: 6.0, places: 4, room: 24},
		{name: "Great keep", help: "Stronger, taller, and room for 16 more soldiers.", cost: {stone: 220, wood: 90, gold: 80}, hp: 1700.0, w: 9.0, h: 8.0, places: 6, room: 40},
		{name: "Royal keep", help: "The strongest keep there is. Room for 60 soldiers.", cost: {stone: 560, wood: 220, gold: 260}, hp: 3000.0, w: 11.0, h: 10.0, places: 8, room: 60},
	],
	styles: {
		square: {name: "Old keep", help: "Square and heavy, four corner turrets."},
		round: {name: "Round keep", help: "A great drum of stone."},
		hall: {name: "Hall keep", help: "A tall hall with a steep roof."},
	},
	cover: 0.6,
}
export const DOOR_ROOM = 40       // free tiles that must stay reachable from the keep door

export const PAINT = {
	marsh: {name: "Marsh", help: "Soldiers go at half speed, heavy things at a quarter and may stick.", cost: {stone: 0, wood: 0, gold: 1}},
	moat: {name: "Moat", help: "Nobody crosses until it is filled in.", cost: {stone: 1, wood: 0, gold: 2}},
}
export const TRAP = {
	spikes: {name: "Spikes", help: "Slow and wound whoever walks in. Wear out.", cost: {stone: 0, wood: 12, gold: 0}, hp: 160.0, w: 2.0, dmg: 6.0, slow: 0.45, uses: 25},
	pit: {name: "Hidden pit", help: "Swallows the first few men. Works once.", cost: {stone: 0, wood: 8, gold: 6}, hp: 1.0, w: 2.0, dmg: 80.0, slow: 0.0, uses: 1},
	tar: {name: "Tar", help: "Your archers light it when it is crowded. Burns 12 seconds. Not in rain.", cost: {stone: 0, wood: 6, gold: 14}, hp: 1.0, w: 3.0, dmg: 11.0, slow: 0.7, uses: 1, burn: 12.0},
}
export const HOUSE = {
	barracks: {name: "Barracks", help: "Room for 12 more soldiers.", cost: {stone: 20, wood: 50, gold: 10}, hp: 260.0, w: 5.0, d: 3.0, h: 2.4, room: 12, gold: 0, mend: 0.0},
	yard: {name: "Mason's yard", help: "Mending costs a quarter less, and masons work faster.", cost: {stone: 30, wood: 40, gold: 15}, hp: 220.0, w: 4.0, d: 3.0, h: 2.0, room: 0, gold: 0, mend: 0.25},
	well: {name: "Well", help: "Fires within 12 tiles go out sooner.", cost: {stone: 15, wood: 5, gold: 5}, hp: 120.0, w: 2.0, d: 2.0, h: 1.2, room: 0, gold: 0, mend: 0.0, douse: 12.0},
	house: {name: "House", help: "A home. Pays 6 gold after each siege.", cost: {stone: 5, wood: 25, gold: 0}, hp: 140.0, w: 3.0, d: 3.0, h: 2.2, room: 0, gold: 6, mend: 0.0},
	market: {name: "Market", help: "Pays 18 gold after each siege.", cost: {stone: 15, wood: 45, gold: 20}, hp: 160.0, w: 5.0, d: 4.0, h: 2.0, room: 0, gold: 18, mend: 0.0},
}

// the heart of a village on the campaign's land: whoever holds it holds the village. Not for sale, so not listed
Object.defineProperty(HOUSE, 'hall', {value: {name: "Village hall", help: "The heart of a village. Whoever holds it holds the village.", cost: {stone: 40, wood: 60, gold: 20}, hp: 420.0, w: 5.0, d: 7.0, h: 3.4, room: 0, gold: 0, mend: 0.0, city: true}, enumerable: false})

// team 0 yours (can be hired), 1 theirs. armour = share of arrow and blade damage stopped. nerve 0..1
export const UNIT = {
	archer: {name: "Archer", help: "Shoots from walls and towers. Weak hand to hand.", team: 0, cost: {stone: 0, wood: 2, gold: 8}, hp: 40.0, speed: 1.7, run: 2.8, dmg: 9.0, every: 2.4, range: 12.0, reach: 0.8, melee: 4.0, armour: 0.05, nerve: 0.5},
	spear: {name: "Spearman", help: "Holds the wall and pushes ladders away.", team: 0, cost: {stone: 0, wood: 2, gold: 6}, hp: 60.0, speed: 1.6, run: 2.7, dmg: 9.0, every: 1.4, range: 0.0, reach: 1.4, melee: 9.0, armour: 0.2, nerve: 0.6},
	swords: {name: "Swordsman", help: "Your best fighter. Closes gaps and holds the door.", team: 0, cost: {stone: 0, wood: 0, gold: 16}, hp: 95.0, speed: 1.5, run: 2.5, dmg: 15.0, every: 1.3, range: 0.0, reach: 0.9, melee: 15.0, armour: 0.45, nerve: 0.8},
	mason: {name: "Mason", help: "Shores up walls nobody is hitting. Does not fight.", team: 0, cost: {stone: 0, wood: 0, gold: 12}, hp: 35.0, speed: 1.6, run: 2.6, dmg: 2.0, every: 1.6, range: 0.0, reach: 0.7, melee: 2.0, armour: 0.0, nerve: 0.4, mend: 2.0},
	raider: {name: "Raider", help: "An axe and little else. Chops at wood.", team: 1, cost: {}, hp: 48.0, speed: 1.7, run: 2.9, dmg: 9.0, every: 1.4, range: 0.0, reach: 0.8, melee: 9.0, armour: 0.05, nerve: 0.4, axe: 7.0},
	bowman: {name: "Bowman", help: "Shoots at the men on your walls.", team: 1, cost: {}, hp: 38.0, speed: 1.6, run: 2.7, dmg: 8.0, every: 2.7, range: 11.0, reach: 0.8, melee: 4.0, armour: 0.05, nerve: 0.45, axe: 1.5},
	footman: {name: "Footman", help: "Spear and shield. Climbs ladders.", team: 1, cost: {}, hp: 65.0, speed: 1.5, run: 2.5, dmg: 10.0, every: 1.4, range: 0.0, reach: 1.2, melee: 10.0, armour: 0.3, nerve: 0.6, axe: 2.5},
	armoured: {name: "Armoured man", help: "Arrows bounce off. Slow, and slower in marsh.", team: 1, cost: {}, hp: 110.0, speed: 1.2, run: 1.9, dmg: 15.0, every: 1.5, range: 0.0, reach: 0.9, melee: 15.0, armour: 0.6, nerve: 0.8, axe: 4.0},
	crew: {name: "Siege crew", help: "Pushes rams, carries ladders, works the throwers.", team: 1, cost: {}, hp: 45.0, speed: 1.5, run: 2.5, dmg: 6.0, every: 1.5, range: 0.0, reach: 0.7, melee: 6.0, armour: 0.15, nerve: 0.55, axe: 3.0},
	digger: {name: "Digger", help: "Carries bundles to fill your moat.", team: 1, cost: {}, hp: 50.0, speed: 1.6, run: 2.6, dmg: 5.0, every: 1.5, range: 0.0, reach: 0.7, melee: 5.0, armour: 0.15, nerve: 0.55, axe: 3.0, fill: 8.0},
	captain: {name: "Captain", help: "Leads them. When he falls, many run.", team: 1, cost: {}, hp: 170.0, speed: 1.5, run: 2.5, dmg: 18.0, every: 1.3, range: 0.0, reach: 1.0, melee: 18.0, armour: 0.5, nerve: 1.0, axe: 5.0},
	guard: {name: "Red Guard", help: "The Red Lord's own men. They do not run easily.", team: 1, cost: {}, hp: 150.0, speed: 1.45, run: 2.4, dmg: 19.0, every: 1.3, range: 0.0, reach: 1.0, melee: 19.0, armour: 0.6, nerve: 0.95, axe: 6.0},
	redlord: {name: "The Red Lord", help: "He comes himself.", team: 1, cost: {}, hp: 600.0, speed: 1.5, run: 2.5, dmg: 34.0, every: 1.2, range: 0.0, reach: 1.2, melee: 34.0, armour: 0.65, nerve: 1.0, axe: 14.0},
	// the campaign's newer soldiers (raised in a city: price in CITY.raise). pierce = share of armour an arrow of theirs goes through
	crossbow: {name: "Crossbowman", help: "His bolts go through armour. Slow to load, and helpless up close.", team: 0, cost: {}, hp: 44.0, speed: 1.55, run: 2.5, dmg: 26.0, every: 5.0, range: 12.5, reach: 0.8, melee: 4.0, armour: 0.15, nerve: 0.5, axe: 1.5, pierce: 0.8},
	pike: {name: "Pikeman", help: "Stops any horse and keeps swords at a distance. Slow to turn, and arrows find him.", team: 0, cost: {}, hp: 60.0, speed: 1.4, run: 2.2, dmg: 9.0, every: 1.5, range: 0.0, reach: 2.2, melee: 9.0, armour: 0.15, nerve: 0.65, axe: 1.5},
	rider: {name: "Light rider", help: "The fastest in the land. Rides down archers in the open and catches who runs. Bad against pikes and walls.", team: 0, cost: {}, hp: 80.0, speed: 3.9, run: 6.4, dmg: 12.0, every: 1.3, range: 0.0, reach: 1.2, melee: 12.0, armour: 0.2, nerve: 0.6, axe: 1.5, horse: 1},
	scout: {name: "Scout", help: "Sees far and finds men who hide. With him no ambush or night raid takes you unready. Hardly fights.", team: 0, cost: {}, hp: 45.0, speed: 2.1, run: 3.5, dmg: 7.0, every: 1.4, range: 0.0, reach: 0.9, melee: 7.0, armour: 0.05, nerve: 0.5, axe: 1.5},
	sapper: {name: "Sapper", help: "Digs under walls, hacks through gates, fills moats, clears stakes and burns engines. Hardly fights.", team: 0, cost: {}, hp: 55.0, speed: 1.6, run: 2.6, dmg: 7.0, every: 1.5, range: 0.0, reach: 0.8, melee: 7.0, armour: 0.15, nerve: 0.6, axe: 11.0, fill: 10.0},
}
// climb = highest walkway it reaches
export const ENGINE = {
	ram: {name: "Ram", help: "Breaks gates and walls under a wet roof.", hp: 420.0, speed: 0.75, crew: 6, min_crew: 2, dmg: 55.0, every: 3.0, range: 1.4, climb: 0.0, burn: 1.6, w: 1.6, d: 3.2},
	ladder: {name: "Ladder", help: "Reaches low and normal walls.", hp: 50.0, speed: 1.4, crew: 3, min_crew: 1, dmg: 0.0, every: 0.0, range: 0.8, climb: 2.8, burn: 2.0, w: 0.6, d: 3.0},
	long_ladder: {name: "Long ladder", help: "Reaches high walls too.", hp: 60.0, speed: 1.2, crew: 4, min_crew: 2, dmg: 0.0, every: 0.0, range: 0.8, climb: 3.8, burn: 2.0, w: 0.6, d: 4.2},
	tower: {name: "Siege tower", help: "Rolls to the wall and drops a bridge on it.", hp: 800.0, speed: 0.55, crew: 10, min_crew: 4, dmg: 0.0, every: 0.0, range: 1.2, climb: 4.6, burn: 1.4, w: 2.4, d: 2.8},
	thrower: {name: "Stone thrower", help: "Breaks walls from far off.", hp: 260.0, speed: 0.6, crew: 4, min_crew: 2, dmg: 80.0, every: 9.0, range: 24.0, climb: 0.0, burn: 1.6, w: 1.8, d: 2.8},
	shield: {name: "Big shield", help: "A wall of planks archers walk behind.", hp: 160.0, speed: 1.0, crew: 2, min_crew: 1, dmg: 0.0, every: 0.0, range: 0.0, climb: 0.0, burn: 1.8, w: 2.2, d: 0.4},
}

// ---- war: what the campaign adds to fights (owned by WAR-FIGHT, read in field.js, tactics.js and quick.js). The Twelve Sieges and Free Build never read it.
export const WAR = {
	kinds: ["archer", "spear", "swords", "knight", "mason", "crew", "crossbow", "pike", "rider", "scout", "sapper"],
	// ranks 0..3: from points = fights a man of the kind has lived through on average. harm, health: shares more. nerve: added
	rank: {names: ["Green", "Seasoned", "Veteran", "Famous"], from: [0, 1, 2.5, 5], harm: 0.05, health: 0.05, nerve: 0.05},
	// side.gear {weapon: 0..2, armour: 0..2}, for each step
	gear: {weapon: {names: ["Plain weapons", "Good weapons", "Fine weapons"], harm: 0.08}, armour: {names: ["Plain armour", "Good armour", "Fine armour"], health: 0.08}},
	// side.supply 0..1 (1 = all they need) and side.fed 0..1 (0.5 = plain food): what the worst takes away
	supply: {speed: 0.2, harm: 0.12, nerve: 0.18}, fed: {nerve: 0.12},
	// from: tiles between the two at the start. side.ambush: the other side stands surprised for `daze` seconds, and for `time` seconds the ambushers hit harder. struck: harm to men not yet awake to it. eyes: share left of it when the surprised side has a scout
	ambush: {from: 14, daze: 6, time: 18, harm: 0.4, struck: 1.5, nerve: 0.14, eyes: 0.3},
	// side.raid (side 1, at night, on a camp): the camp wakes little by little between wake[0] and wake[1] seconds, or `rise` seconds after somebody is upon them. burn: seconds for ten men to burn tents and food
	raid: {from: 15, wake: [7, 20], near: 0.5, rise: 3, struck: 2.2, nerve: 0.2, eyes: 0.35, burn: 14, r: 9},
	// shapes of a group. who: kinds that can. arrow, blow: share of harm taken from ahead; side: from the flank and behind; harm: dealt; speed; gap between men
	form: {
		time: 3,          // seconds until a new shape is worth anything
		line: {name: "Line", help: "The plain one. No strength, no weakness.", who: null, gap: 0.95, speed: 1, arrow: 1, blow: 1, side: 1, harm: 1},
		wedge: {name: "Wedge", help: "Breaks lines and shield walls. Weak at the sides.", who: ["spear", "swords", "knight", "rider", "footman", "armoured", "guard", "captain", "raider"], gap: 0.95, speed: 1.05, arrow: 1.25, blow: 0.95, side: 1.7, harm: 1.1, shields: 1.35, charge: 1.05},
		shields: {name: "Shield wall", help: "Stops most arrows from ahead. Slow. Loses to a wedge or a blow in the flank.", who: ["spear", "swords", "footman", "armoured", "guard", "captain"], gap: 0.88, speed: 0.68, arrow: 0.27, blow: 0.84, side: 1.4, harm: 0.9},
		loose: {name: "Loose", help: "Few arrows and stones hit. Weak hand to hand.", who: null, gap: 1.9, speed: 1.05, arrow: 0.7, blow: 1.15, side: 1.1, harm: 0.9, charged: 1.25},
	},
	// pieces that work in a fight, built with {do: 'trap', kind, p, angle}; bell with {do: 'house', kind: 'bell'}
	work: {
		oil: {name: "Boiling oil", help: "Over a gate. Pours on who stands before it. Needs a man at the gate and wood each time.", cost: {stone: 10, wood: 20, gold: 15}, hp: 60.0, w: 1.0, gate: 5, r: 3, crowd: 3, dmg: 95, every: 22, fear: 0.05, wood: 8, ram: 0.35, uses: 99, slow: 1},
		stakes: {name: "Stakes", help: "Stop horses dead. Men on foot get by slowly.", cost: {stone: 0, wood: 14, gold: 0}, hp: 120.0, w: 3.0, dmg: 45, slow: 0.75, horse: 0.25, uses: 30},
		ditch: {name: "Fire ditch", help: "Slows who crosses. Lit once, by hand or by archers, it burns 20 seconds. Not in rain.", cost: {stone: 0, wood: 16, gold: 12}, hp: 1.0, w: 6.0, d: 1.6, dmg: 13, slow: 0.6, crowd: 5, burn: 20, uses: 1},
	},
	bell: {name: "Alarm bell", help: "Calls people in before a storm: more of them take up arms, and robbers carry off less.", cost: {stone: 15, wood: 25, gold: 20}, hp: 160.0, w: 2.0, d: 2.0, h: 5.0},
	// of those of the beaten side who ran and were not seen again, how many are taken: on foot, with horses after them, in a taken castle
	taken: {foot: 0.35, horse: 0.7, castle: 0.5},
}
for (const k in WAR.work) Object.defineProperty(TRAP, k, {value: WAR.work[k], enumerable: false, configurable: true, writable: true})
if (!HOUSE.bell) Object.defineProperty(HOUSE, 'bell', {value: {room: 0, gold: 0, city: true, ...WAR.bell, mend: 0.0}, enumerable: false, configurable: true, writable: true})
// ---- end of war

export const MEND_RATE = 0.6      // share of the price paid to mend a piece from nothing
export const OLD_REFUND = 0.5     // share given back for a piece that has seen a siege
export const REDIG = { stone: 0, wood: 0, gold: 1 };   // digging out one filled moat tile
// ground speed: [soldiers, heavy things]; 0 = cannot stand there. Index is World.G
export const SPEED = [[1.0, 1.0], [1.05, 1.05], [0.0, 0.0], [0.0, 0.0], [0.5, 0.25], [0.0, 0.0], [0.8, 0.6], [1.15, 1.2], [1.1, 1.1]]

export const LOOKS = {
	stones: {honey: {name: "Honey", col: "#c9a873"}, grey: {name: "Field grey", col: "#9a978f"}, white: {name: "Chalk", col: "#d9d2c0"}, red: {name: "Red sandstone", col: "#a8664c"}, dark: {name: "Dark slate", col: "#5d626b"}},
	timbers: {oak: {name: "Oak", col: "#7a5535"}, pine: {name: "Pale pine", col: "#b08a5a"}, black: {name: "Tarred black", col: "#38302a"}},
	roofs: {clay: {name: "Clay red", col: "#a5492f"}, slate: {name: "Slate blue", col: "#4f6076"}, moss: {name: "Moss green", col: "#5f7046"}, straw: {name: "Straw", col: "#c39b4e"}, plum: {name: "Plum", col: "#6b3f55"}, copper: {name: "Old copper", col: "#5f9c8a"}},
	crowns: {square: {name: "Square teeth"}, swallow: {name: "Swallowtail"}, round: {name: "Round teeth"}, smooth: {name: "Smooth rim"}},
	windows: {slit: {name: "Arrow slits"}, cross: {name: "Cross slits"}, arch: {name: "Arched"}, lit: {name: "Tall and lit"}},
	banners: {long: {name: "Long"}, swallow: {name: "Swallowtail"}, square: {name: "Square"}, pennant: {name: "Pennant"}},
	signs: {heron: {name: "Heron"}, sun: {name: "Sun"}, tower: {name: "Tower"}, boar: {name: "Boar"}, reed: {name: "Reed"}, star: {name: "Star"}, fish: {name: "Fish"}, key: {name: "Key"}},
	colours: {crimson: "#9e2b2b", gold: "#d9a631", navy: "#26406e", forest: "#2f5d3a", white: "#ece4d0", black: "#26232a", teal: "#2b7f83", orange: "#cc6a27", violet: "#60407f", sky: "#6fa3c7", rose: "#c0677a", sand: "#c4ad7d"},
}
// look key -> LOOKS table it chooses from
export const LOOK_KEYS = {stone: "stones", timber: "timbers", roof: "roofs", crown: "crowns", window: "windows", banner: "banners", sign: "signs", c1: "colours", c2: "colours"}
export const LOOK_DEFAULT = {stone: "honey", timber: "oak", roof: "clay", crown: "square", window: "slit", banner: "long", sign: "heron", c1: "navy", c2: "gold"}

// ---- the campaign city (owned by the campaign helper). Everything "a day" is one day of the game, 4 minutes at 1x.
const TOWN = {
	farm: {name: "Farm", help: "Grows food. A little in spring and summer, most at harvest, none in winter. Best on rich farmland.", cost: {stone: 0, wood: 22, gold: 0}, hp: 90.0, w: 8.0, d: 6.0, h: 0.6, flat: true, near: "farmland"},
	mill: {name: "Mill", help: "Four farms near it give 40% more food.", cost: {stone: 15, wood: 45, gold: 10}, hp: 200.0, w: 3.0, d: 3.0, h: 4.5},
	woodcutter: {name: "Woodcutter", help: "Cuts wood. Build it where trees are thick.", cost: {stone: 0, wood: 15, gold: 0}, hp: 120.0, w: 4.0, d: 3.0, h: 2.0, near: "trees"},
	quarry: {name: "Quarry", help: "Cuts stone. Needs rock near by.", cost: {stone: 0, wood: 40, gold: 5}, hp: 180.0, w: 5.0, d: 4.0, h: 1.6, near: "rock"},
	mine: {name: "Iron mine", help: "Digs iron for swords and knights. Only where there is ore.", cost: {stone: 20, wood: 55, gold: 15}, hp: 200.0, w: 4.0, d: 4.0, h: 2.2, near: "ore"},
	smithy: {name: "Smithy", help: "Soldiers are ready twice as fast, cost less gold and need half the iron.", cost: {stone: 25, wood: 35, gold: 20}, hp: 200.0, w: 4.0, d: 3.0, h: 2.2},
	tavern: {name: "Tavern", help: "People love it. One serves 80.", cost: {stone: 10, wood: 45, gold: 15}, hp: 180.0, w: 5.0, d: 4.0, h: 2.6},
	chapel: {name: "Chapel", help: "Lifts hearts and heals grief after a war. One serves 120.", cost: {stone: 60, wood: 30, gold: 25}, hp: 320.0, w: 4.0, d: 6.0, h: 4.0},
	scriptorium: {name: "Scriptorium", help: "Scribes copy old books and write new ones: 9 learning a day, for your inventions.", cost: {stone: 40, wood: 45, gold: 30}, hp: 240.0, w: 5.0, d: 4.0, h: 3.2},
	granary: {name: "Granary", help: "Room for 500 more food. You want it before winter.", cost: {stone: 15, wood: 40, gold: 0}, hp: 200.0, w: 4.0, d: 4.0, h: 2.8},
	storehouse: {name: "Storehouse", help: "Room for 400 more wood, stone and iron.", cost: {stone: 10, wood: 45, gold: 0}, hp: 200.0, w: 5.0, d: 4.0, h: 2.6},
	stable: {name: "Stable", help: "Room for 8 knights. They ride twice as fast as men walk.", cost: {stone: 20, wood: 60, gold: 30}, hp: 200.0, w: 6.0, d: 4.0, h: 2.4},
	watchtower: {name: "Watchtower", help: "Sees armies 30 tiles farther, so you are warned sooner.", cost: {stone: 15, wood: 30, gold: 5}, hp: 220.0, w: 2.0, d: 2.0, h: 7.0},
	bakery: {name: "Bakery", help: "Bakes flour into bread: a quarter more meals, and people love it. Needs a mill.", cost: {stone: 20, wood: 35, gold: 5}, hp: 200.0, w: 4.0, d: 3.0, h: 2.4},
	pasture: {name: "Pasture", help: "Sheep and cows. Meat and milk all year, less in winter. Few hands, much room.", cost: {stone: 0, wood: 30, gold: 0}, hp: 90.0, w: 8.0, d: 6.0, h: 0.6, flat: true, near: "farmland"},
	hunter: {name: "Hunter's hut", help: "Brings game from the woods in every season. Two huts close together share it.", cost: {stone: 0, wood: 18, gold: 0}, hp: 120.0, w: 4.0, d: 3.0, h: 2.0, near: "trees"},
	butcher: {name: "Butcher", help: "Makes 60% more meals of the animals and the game that come in.", cost: {stone: 5, wood: 30, gold: 5}, hp: 180.0, w: 4.0, d: 3.0, h: 2.4},
	smokehouse: {name: "Smokehouse", help: "Smokes half the fresh meat and fish, and all that would go bad. Smoked food keeps for the winter.", cost: {stone: 10, wood: 30, gold: 0}, hp: 180.0, w: 4.0, d: 3.0, h: 2.6},
	fisher: {name: "Fishing hut", help: "Fish in every season. Needs water: the river, or a pond you dig with Moat, under Ground.", cost: {stone: 0, wood: 25, gold: 0}, hp: 120.0, w: 4.0, d: 4.0, h: 2.0, near: "water"},
	orchard: {name: "Orchard", help: "Fruit in summer and autumn for one pair of hands. The trees need a year to bear fully.", cost: {stone: 0, wood: 40, gold: 5}, hp: 90.0, w: 7.0, d: 5.0, h: 2.4, flat: true, near: "farmland"},
	dairy: {name: "Dairy", help: "Turns the milk of the pastures into cheese, which keeps.", cost: {stone: 10, wood: 35, gold: 0}, hp: 180.0, w: 4.0, d: 3.0, h: 2.4},
	hopfield: {name: "Hop field", help: "Hops for the brewery. They fill nobody.", cost: {stone: 0, wood: 28, gold: 0}, hp: 90.0, w: 7.0, d: 5.0, h: 2.4, flat: true, near: "farmland"},
	brewery: {name: "Brewery", help: "Makes beer from hops. A tavern with beer lifts the mood by 6 more. Beer fills nobody.", cost: {stone: 20, wood: 45, gold: 10}, hp: 200.0, w: 4.0, d: 3.0, h: 2.8},
}
for (const k in TOWN) if (!HOUSE[k]) Object.defineProperty(HOUSE, k, {value: {room: 0, gold: 0, mend: 0.0, city: true, ...TOWN[k]}, enumerable: false, configurable: true, writable: true})
export const CITY = {
	kinds: ["house", "farm", "woodcutter", "quarry", "mill", "mine", "market", "tavern", "chapel", "granary", "storehouse", "smithy", "barracks", "stable", "yard", "well", "watchtower", "bell", "bakery", "pasture", "hunter", "butcher", "smokehouse", "fisher", "orchard", "dairy", "hopfield", "brewery", "scriptorium"],
	day: 240, season: 3, seasons: ["spring", "summer", "autumn", "winter"], start_hour: 7,
	// jobs in one building, and what they make in a day when all are filled
	trade: {
		farm: {name: "Farmers", jobs: 4, good: "food", season: [13, 19, 52, 0], rich: 1.5, rest: true}, mill: {name: "Millers", jobs: 2, farms: 4, day: 300, more: 0.4, rest: true},
		woodcutter: {name: "Woodcutters", jobs: 3, good: "wood", day: 72}, quarry: {name: "Quarrymen", jobs: 4, good: "stone", day: 64},
		mine: {name: "Miners", jobs: 4, good: "iron", day: 26}, market: {name: "Traders", jobs: 3, good: "gold", day: 20, village: 4},
		smithy: {name: "Smiths", jobs: 2}, tavern: {name: "Innkeepers", jobs: 2, serves: 80}, chapel: {name: "Chaplains", jobs: 1, serves: 120}, scriptorium: {name: "Scribes", jobs: 3},
		// the food chains: day = most that goes in, more = what the work adds to it, rest = no work in winter
		bakery: {name: "Bakers", jobs: 3, day: 120, more: 0.25}, butcher: {name: "Butchers", jobs: 2, day: 60, more: 0.6}, smokehouse: {name: "Smokers", jobs: 2, day: 60, wood: 0.1},
		pasture: {name: "Herders", jobs: 2, season: [9, 10, 11, 5], milk: [6, 7, 6, 3]}, hunter: {name: "Hunters", jobs: 2, season: [10, 11, 13, 9], apart: 16}, fisher: {name: "Fishermen", jobs: 3, season: [18, 20, 18, 11], apart: 10},
		orchard: {name: "Fruit pickers", jobs: 1, season: [0, 9, 27, 0], grow: 12, rest: true}, dairy: {name: "Cheesemakers", jobs: 2, day: 30, more: 0.5},
		hopfield: {name: "Hop growers", jobs: 2, season: [0, 8, 18, 0], rest: true}, brewery: {name: "Brewers", jobs: 2, day: 12, beer: 5},
	},
	house: [0, 5, 8, 12], keep_room: 20, workers: 0.7, eats: 1, forage: 0.45, gather: 0.5, winter_wood: 0.12,
	// rations: how much of a full meal each gets, and what that does to the mood
	rations: [{name: "Small", eats: 0.75, mood: -10}, {name: "Normal", eats: 1, mood: 0}, {name: "Generous", eats: 1.3, mood: 6}],
	// what is in the larder: spoils = share lost in a day, like = how gladly it is taken, good 0..1 = how well it feeds the spirit. Hops and beer fill nobody.
	food: {bread: {name: "Bread", like: 2, good: 0.7}, meat: {name: "Fresh meat", like: 2, spoils: 0.25, good: 0.85}, fish: {name: "Fresh fish", like: 2, spoils: 0.3, good: 0.75}, fruit: {name: "Fruit", like: 1.5, spoils: 0.12, good: 0.65}, cheese: {name: "Cheese", like: 0.7, good: 0.75}, smoked: {name: "Smoked food", like: 0.7, good: 0.7},
		plain: {name: "Mixed stores", like: 0.6, good: 0.5}, flour: {name: "Flour", like: 0.3, good: 0.4}, grain: {name: "Grain", like: 0.3, good: 0.35}},
	variety: [0, 2, 4, 6, 8, 9, 10], beer: {mood: 6, drinks: 0.2, cap: 240},
	cap: {food: 360, goods: 400, granary: 500, storehouse: 400},
	tax: [{name: "None", gold: 0, mood: 8}, {name: "Light", gold: 0.3, mood: 3}, {name: "Fair", gold: 0.55, mood: -4}, {name: "Heavy", gold: 0.95, mood: -20}],
	price: {food: [0.5, 0.2], wood: [0.6, 0.25], stone: [0.9, 0.4], iron: [2.4, 1.1]},      // gold for one: [you buy, you sell], needs a market
	raise: {archer: {wood: 5, gold: 13}, spear: {wood: 4, gold: 9}, swords: {iron: 3, gold: 15}, knight: {iron: 5, gold: 27, food: 10}, mason: {gold: 10}, crew: {wood: 4, gold: 8}, crossbow: {wood: 5, iron: 2, gold: 13}, pike: {wood: 5, iron: 1, gold: 9}, rider: {iron: 1, wood: 2, gold: 15, food: 8}, scout: {gold: 14, food: 4}, sapper: {wood: 4, iron: 1, gold: 15}},
	raise_time: {archer: 7, spear: 6, swords: 10, knight: 16, mason: 8, crew: 7, crossbow: 10, pike: 8, rider: 12, scout: 8, sapper: 10},
	wage: {archer: 0.38, spear: 0.3, swords: 0.65, knight: 1.2, mason: 0.3, crew: 0.3, crossbow: 0.45, pike: 0.36, rider: 0.75, scout: 0.35, sapper: 0.45},
	engine: {ladder: {wood: 14, time: 12}, long_ladder: {wood: 24, time: 18}, ram: {wood: 60, time: 45}, tower: {wood: 120, time: 80}, thrower: {wood: 90, time: 60}, shield: {wood: 14, time: 10}},
}
// ---- end of the campaign city

// Places of yours besides cities and castles. reach: tiles from the middle where one may build. buildings: how many of yours.
// people: so many live off the old village itself; spare: hands they lend you. reserve: days of food a cut-off place keeps; keeps: how much of its share of all else. cap: what a village adds to the stores
const REALM = {village: {reach: 26, buildings: 20, people: 34, spare: 6, not: ["smithy", "stable", "scriptorium"]}, site: {reach: 15, buildings: 5, only: ["barracks", "watchtower", "well", "storehouse"]}, reserve: 4, keeps: 0.4, cap: 100}
export const Defs = { REALM, CITY, WAR, REDIG, RES, START, START_GARRISON, WALL, WALL_H, WALL_LEN, POST_GAP, TOP, TOWER, TOWER_H, ROOF, ARM, HEIGHT_REACH, GATE, BRIDGE_REACH, KEEP, DOOR_ROOM, PAINT, TRAP, HOUSE, UNIT, ENGINE, MEND_RATE, OLD_REFUND, SPEED, LOOKS, LOOK_KEYS, LOOK_DEFAULT };
