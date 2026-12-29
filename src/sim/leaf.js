// Plain constants that other modules need while they are being loaded (a spread, new Set, a table). No imports here, ever: that is what makes it safe.
// Modules of src/sim import each other in circles, so a name used at the top level must come from a module like this one. test/loads.mjs watches it.
// The old homes pass the names on: piece.js N HALF, city.js GOODS, food.js FIELDS FOOD_TRADES, first.js RAID, marches.js RULES, lords.js POWER.
export const N = 124,
  HALF = N / 2;
// The game sets sliced while it opens a land behind the loading picture: the ways of the first messengers are then left to warm_steps().
export const OPENING = { sliced: false };
export const GOODS = ['food', 'wood', 'stone', 'iron', 'gold'];
export const FIELDS = ['farm', 'pasture', 'orchard', 'hopfield'];
export const FOOD_TRADES = ['farm', 'mill', 'bakery', 'pasture', 'hunter', 'butcher', 'smokehouse', 'fisher', 'orchard', 'dairy'];
// the first little raid (first.js)
export const RAID = { men: { raider: 4 }, need: 3, garrison: 10 };
// the rules of the land outside the old valley (marches.js)
export const RULES = {
  weight: { home: 12, castle: 28, village: 2, ruin: 3, site: 1 },
  leaguePercent: 37,
  earliest: 7800,
  years: 5,
  yearsWithoutCastle: 7.5,
  warningDays: 3,
  road: 2,
  // Shares of the land at which the lords change their ways (in every 100 fields).
  uneasy: 15,
  hiring: 20,
  bold: 25,
  noTruce: 30,
  // The last war was made for four lords. With more of them each sends fewer men, and each that falls frightens the rest less.
  gather: 330,
  host: (n) => (n <= 4 ? 0.62 - 0.065 * n : 1.44 / n),
  fright: (gone, of) => (gone * 4) / of,
};
// What one soldier is worth in a fight, next to a spearman (lords.js). units.js adds the kinds of later ages.
export const POWER = {
  archer: 1,
  spear: 1,
  swords: 1.8,
  knight: 3.3,
  mason: 0.15,
  crew: 0.35,
  raider: 0.5,
  bowman: 1.05,
  footman: 0.78,
  armoured: 1.8,
  captain: 2.5,
  guard: 2.9,
  digger: 0.5,
  crossbow: 1.35,
  pike: 1,
  rider: 1.7,
  scout: 0.3,
  sapper: 0.45,
};
// Which of the three hero figures of a battle stands for a leader: ids are 'ysolt', 'bram', 'wren', 'rider:12' (role and number) or 'm:ember' (the marshal of a king).
const FIG = { captain: 'ysolt', rider: 'ysolt', builder: 'bram', gunner: 'bram', admiral: 'bram', engineer: 'bram', m: 'bram', scout: 'wren', flyer: 'wren' };
export const hero_fig = (id) => {
  const s = String(id || '').replace('hero_', '').toLowerCase();
  return FIG[s.split(':')[0]] || s;
};
export const FIG_ROLE = { ysolt: 'captain', bram: 'builder', wren: 'scout' };
// Does this hero do this work: hero_does(a.hero, 'scout')
export const hero_does = (id, role) => !!id && (FIG_ROLE[id] === role || id.startsWith(role + ':'));
// The family of the full game (heirs.js) hands its functions in here, because people.js, wonders.js and others are loaded before it and need them only later.
export const KIN = { works_pace: () => 1, skill_you: () => 1, leader_in: () => null, raises_like: () => false };

// The powers of the house (boon.js) as others ask for them. Many of those files are loaded long before boon.js can be, so it puts its functions in here.
export const house = {
  captive: () => {}, // peace with a king whose marshal is in your prison: fame.js
  boon: () => 0,
  offer_kept: () => {},
  unseen: () => false,
  flow: (c, pl, x, R, note, f) => f,
  mood: () => [],
  put: () => ({ ok: false, why: '' }),
  acts: () => [],
  // nuke.js: '' or why nothing can be built there · points of a peace with who used the bomb · points of a threat · a strike on you that has not left
  barred: () => '',
  hate: () => 0,
  // nuke.js, for who has used it: the part of all gold he does without · points of calm a day in places of another people
  hate_days: () => 0,
  shut: () => 0,
  bitter: () => 0,
  slow: () => 1,
  threat: () => 0,
  launch: () => null,
};
// one of the seven crises is under way (crisis.js): then no danger comes and no bet can be dared
export const crisis_now = (c) => !!c.crisis && c.crisis.stage !== 'after';
// what key goods cost you while a danger lasts (danger.js), for goods.js
export const danger_price = (c) => (c.dangers?.on || []).reduce((n, e) => (e.x.price ? n * (1 + e.x.price) : n), 1);
// What an improvement adds to a piece's strength and worth: upgrade.js fills it when it loads. piece.js and world.js must import nothing but leaves,
// so that G, V and Piece exist for everybody who needs them while loading.
export const WORTH = {};
// Doors into rebels.js for realms.js, which loads long before it: rebels.js fills them.
export const REBEL = {};
// One clock for every way and every wait of an army: minutes of play at 1x.
export const about_min = (s) => (s < 50 ? 'less than a minute' : `about ${n_many(Math.max(1, Math.round(s / 60)), 'minute')}`);
// There are no guns before age 2: a text written for all ages says "siege engines" until then.
const NO_GUNS = [
  [/\bHeavy guns\b/g, 'Heavy stone throwers'],
  [/\bsiege guns\b/gi, 'siege engines'],
  [/\bguns\b/g, 'siege engines'],
  [/\bGuns\b/g, 'Siege engines'],
  [/\bgunners\b/g, 'crews'],
  [/\b(a|A) gun\b/g, '$1 siege engine'],
];
// And nobody carries a bow or a spear from age 3 on, and nobody rides from age 4 on. Whole phrases first, single words after them.
const NO_BOWS = [
    [/\bArchers first\b/g, 'Fire first'],
    [/\bthe spears and pikes of\b/g, 'the bayonets of'],
    [/\btake up spears\b/g, 'take up rifles'],
    [/\bhangs a kettle of oil over it\b/g, 'puts guns behind it'],
    [/\bin (chain )?mail\b/g, 'in heavy armor'],
    [/\bBolts from afar\b/g, 'Heavy fire from afar'],
    [/\bpikemen\b/g, 'riflemen'],
    [/\bPikes\b/g, 'Guns'],
    [/\bCrossbow bolts\b/g, 'Heavy bullets'],
    [/\bcrossbows\b/g, 'heavy rifles'],
    [/\bcrossbowmen\b/g, 'marksmen'],
    [/\b([Tt]he|[Yy]our|[Tt]heir) shield wall\b/g, '$1 front line'],
    [/\bStones thrown by\b/g, 'Shells of'],
    [/\bstone throwers\b/g, 'heavy guns'],
    [/\b([Tt]heir) throwers\b/g, '$1 guns'],
    [/\bBoiling oil\b/g, 'Fire'],
    [/\bboiling oil\b/g, 'fire at the gate'],
    [/\bfire at the gate stopped you at the gate\b/g, 'fire stopped you at the gate'],
    [/\bstakes\b/g, 'wire'],
    [/\bArchers\b/g, 'Shooters'],
    [/\barchers\b/g, 'shooters'],
    [/\b([Ee]very) arrow\b/g, '$1 shot'],
    [/\bArrows\b/g, 'Bullets'],
    [/\barrows\b/g, 'bullets'],
    [/\bspearmen\b/g, 'riflemen'],
    [/\bswordsmen\b/g, 'assault troops'],
    [/\bknights\b/g, 'heavy troops'],
    [/\bswords\b/g, 'men'],
    [/\bBows\b/g, 'Shooters'],
  ],
  BAYONETS = [[/\b(spears|pikes)\b/g, 'bayonets']],
  NO_HORSES = [
    [/\b(spears|pikes|bayonets)\b/g, 'guns'],
    [/\b(Her|His) (fast )?riders\b/g, '$1 drivers'],
    [/\bride around\b/g, 'drive around'],
    [/\bRiders\b/g, 'Vehicles'],
    [/\briders\b/g, 'fast vehicles'],
    [/\bHorses\b/g, 'Vehicles'],
    [/\bhorses\b|\bhorsemen\b/g, 'vehicles'],
  ];
const by_age = (age) => (age <= 1 ? NO_GUNS : age === 2 ? [] : [...NO_BOWS, ...(age === 3 ? BAYONETS : NO_HORSES)]);
export const old_words = (s, age = 1) => (s ? by_age(age || 1).reduce((t, [a, b]) => t.replace(a, b), s) : s);
// 1 man, 3 men: every number in a text that can be one
// 'Men from Kilnby' is the name of an army, and they are many: "Men from Kilnby see", "First Army sees"
export const verb = (name, one, many) => (/^Men from /.test(name) ? many : one);
const MANY = { has: 'have', is: 'are', was: 'were', sees: 'see', marches: 'march', makes: 'make', waits: 'wait', stands: 'stand', holds: 'hold', takes: 'take', goes: 'go', comes: 'come' };
export const agree = (t) =>
  t.replace(/(^|[.:] )(Men from [A-Z][\w']*(?: [A-Z][\w']*)*(?:, \d+\w+ group)?) (\w+)([^.]*)/g, (all, a, n, v, w) =>
    MANY[v] ? `${a}${n} ${MANY[v]}${w.replace(/ and (makes|waits|marches)\b/, (x, k) => ` and ${MANY[k]}`)}` : all,
  );
export const n_many = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
