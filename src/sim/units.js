// Soldiers of all ages: twelve jobs, the 70 kinds from age 2 on and the 56 special kinds of the kingdoms (war.md 3).
// The 23 old kinds keep their rows in defs.js and armies.js. With them there are 149 kinds.
import { Armies } from './armies.js';
import { Defs } from './defs.js';
import { AGE_K, AGE_CAP, cost_of_age } from './eras.js';
import { POWER } from './leaf.js';
import { perk } from './power/kingdoms.js';

// The order is the number of a role in the battle (u_role) and never changes. old: the kind of age 1 · train: seconds · at: which tag of a building trains them
// need: key goods for one man, [metal, powder, fuel, high], in the goods of the age (goods_of_age)
export const ROLES = {
  line: {
    name: 'Line',
    words: 'Holds ground. Cheap.',
    wins: 'hunters, pierce, raiders',
    loses: 'assault, shot',
    old: 'spear',
    train: 6,
    at: 'drill',
    need: [1, 1, 0, 0],
  },
  shot: {
    name: 'Shooters',
    words: 'Shoots far. Weak up close.',
    wins: 'line, hunters',
    loses: 'raiders, shock',
    old: 'archer',
    train: 8,
    at: 'drill',
    need: [1, 2, 0, 1],
  },
  assault: {
    name: 'Storm troops',
    words: 'Breaks men up close.',
    wins: 'line, shot',
    loses: 'pierce, a charge',
    old: 'swords',
    train: 10,
    at: 'drill',
    need: [2, 2, 0, 1],
  },
  shock: {
    name: 'Shock',
    words: 'Charges. Costs a lot.',
    wins: 'shot, guns, assault',
    loses: 'hunters, pierce',
    old: 'knight',
    train: 16,
    at: 'mounts',
    need: [18, 3, 8, 4],
  },
  hunter: {
    name: 'Hunters',
    words: 'Stops horses and tanks.',
    wins: 'shock, raiders',
    loses: 'line, shot, assault',
    old: 'pike',
    train: 9,
    at: 'drill',
    need: [4, 2, 1, 2],
  },
  pierce: {
    name: 'Piercers',
    words: 'Goes through armor.',
    wins: 'shock, assault',
    loses: 'line, raiders',
    old: 'crossbow',
    train: 9,
    at: 'drill',
    need: [1, 2, 0, 1],
  },
  raider: {
    name: 'Raiders',
    words: 'Fast. Goes around.',
    wins: 'shot, guns, pierce',
    loses: 'line, hunters',
    old: 'rider',
    train: 12,
    at: 'mounts',
    need: [5, 1, 3, 1],
  },
  scout: {
    name: 'Scouts',
    words: 'Sees. Spoils ambushes.',
    wins: 'other scouts',
    loses: 'everybody',
    old: 'scout',
    train: 8,
    at: 'drill',
    need: [1, 1, 0, 0],
  },
  engineer: {
    name: 'Engineers',
    words: 'Digs, bridges, blows up.',
    wins: 'walls, wire, traps',
    loses: 'everybody',
    old: 'sapper',
    train: 10,
    at: 'works',
    need: [1, 2, 0, 1],
  },
  gun: {
    name: 'Guns',
    words: 'Hits from far off. Opens walls slowly.',
    wins: 'men dug in, walls, guns',
    loses: 'raiders, shock',
    old: '',
    train: 22,
    at: 'works',
    need: [10, 5, 1, 2],
  },
  siege: { name: 'Siege guns', words: 'Opens great walls.', wins: 'walls', loses: 'everybody', old: '', train: 45, at: 'works', need: [22, 9, 2, 4] },
  sky: {
    name: 'Sky guns',
    words: 'Shoots down aircraft (from the world wars on).',
    wins: 'aircraft',
    loses: 'everybody',
    old: '',
    train: 16,
    at: 'works',
    need: [4, 2, 1, 2],
  },
};
// roles of the old kinds; the lords and heroes count as men who break others up close
const ROLE1 = {
  archer: 'shot',
  bowman: 'shot',
  spear: 'line',
  footman: 'line',
  swords: 'assault',
  armoured: 'assault',
  guard: 'assault',
  captain: 'assault',
  lord: 'assault',
  redlord: 'assault',
  hero_ysolt: 'assault',
  hero_bram: 'assault',
  hero_wren: 'shot',
  knight: 'shock',
  pike: 'hunter',
  crossbow: 'pierce',
  rider: 'raider',
  raider: 'raider',
  scout: 'scout',
  sapper: 'engineer',
  digger: 'engineer',
  mason: 'engineer',
  crew: 'engineer',
};
// harm multiplied: WHEEL[attacker][target]
export const WHEEL = {
  line: {
    line: 1,
    shot: 1,
    assault: 0.9,
    shock: 1.45,
    hunter: 1.7,
    pierce: 1.1,
    raider: 1.1,
    scout: 1.3,
    engineer: 1.2,
    gun: 1.1,
    siege: 1.1,
    sky: 1.2,
  },
  shot: {
    line: 2,
    shot: 1,
    assault: 1.15,
    shock: 0.65,
    hunter: 2.1,
    pierce: 1.5,
    raider: 0.65,
    scout: 1.2,
    engineer: 1.2,
    gun: 0.8,
    siege: 0.8,
    sky: 0.9,
  },
  assault: {
    line: 1.75,
    shot: 1.7,
    assault: 1,
    shock: 0.6,
    hunter: 1.3,
    pierce: 1,
    raider: 0.6,
    scout: 1.2,
    engineer: 1.3,
    gun: 1.5,
    siege: 1.5,
    sky: 1.4,
  },
  shock: {
    line: 0.7,
    shot: 1.5,
    assault: 1.7,
    shock: 1,
    hunter: 0.3,
    pierce: 0.45,
    raider: 1.2,
    scout: 1.4,
    engineer: 1.4,
    gun: 1.7,
    siege: 1.7,
    sky: 1.7,
  },
  hunter: {
    line: 0.25,
    shot: 0.22,
    assault: 0.6,
    shock: 4.5,
    hunter: 0.9,
    pierce: 0.75,
    raider: 2.4,
    scout: 1,
    engineer: 0.8,
    gun: 0.9,
    siege: 0.9,
    sky: 0.9,
  },
  pierce: {
    line: 0.5,
    shot: 0.5,
    assault: 3.4,
    shock: 4,
    hunter: 0.8,
    pierce: 1,
    raider: 0.75,
    scout: 0.9,
    engineer: 0.9,
    gun: 1,
    siege: 1,
    sky: 1,
  },
  raider: {
    line: 0.7,
    shot: 1.7,
    assault: 0.75,
    shock: 0.65,
    hunter: 0.5,
    pierce: 1.7,
    raider: 1,
    scout: 1.5,
    engineer: 1.4,
    gun: 1.8,
    siege: 1.8,
    sky: 1.6,
  },
  scout: {
    line: 0.7,
    shot: 0.7,
    assault: 0.7,
    shock: 0.7,
    hunter: 0.7,
    pierce: 0.7,
    raider: 0.7,
    scout: 1,
    engineer: 0.7,
    gun: 0.7,
    siege: 0.7,
    sky: 0.7,
  },
  engineer: {
    line: 0.7,
    shot: 0.7,
    assault: 0.7,
    shock: 0.7,
    hunter: 0.7,
    pierce: 0.7,
    raider: 0.7,
    scout: 0.7,
    engineer: 0.7,
    gun: 1.6,
    siege: 1.6,
    sky: 1.6,
  },
  gun: { line: 0.5, shot: 0.5, assault: 1, shock: 0.6, hunter: 0.7, pierce: 0.6, raider: 0.5, scout: 0.9, engineer: 1.1, gun: 1, siege: 1, sky: 1 },
  siege: {
    line: 0.35,
    shot: 0.35,
    assault: 0.35,
    shock: 0.35,
    hunter: 0.35,
    pierce: 0.35,
    raider: 0.35,
    scout: 0.35,
    engineer: 0.35,
    gun: 0.35,
    siege: 0.35,
    sky: 0.35,
  },
  sky: {
    line: 0.35,
    shot: 0.35,
    assault: 0.35,
    shock: 0.35,
    hunter: 0.35,
    pierce: 0.35,
    raider: 0.35,
    scout: 0.35,
    engineer: 0.35,
    gun: 0.35,
    siege: 0.35,
    sky: 0.35,
  },
};
// Where an age differs from WHEEL, by the age of the attacker: swords and bows have other habits and other strengths behind them than muskets.
// Tuned in real fights so that a counter wins at equal gold and is even when the other side brings a quarter to three quarters more (test/war_age3.mjs).
export const WHEELS = {
  1: {
    line: { hunter: 1, pierce: 0.5, raider: 1.45 },
    shot: { line: 5.2, assault: 1.9, shock: 0.8, hunter: 1.6, raider: 1.2 },
    assault: { line: 1.6, shot: 1.1 },
    shock: { shot: 0.75, assault: 1.75 },
    hunter: { line: 0.6, shot: 0.4, shock: 2.5, raider: 2.2 },
    pierce: { line: 1.1, shock: 6.2, assault: 6, raider: 1.8 },
    raider: { shot: 0.7, pierce: 0.7 },
  },
  2: {
    line: { raider: 1.05 },
    shot: { line: 1.8, shock: 0.75, hunter: 1.9 },
    assault: { line: 1.4 },
    shock: { shot: 1, assault: 1.1, gun: 1 },
    hunter: { shock: 2.4, raider: 1.2 },
    pierce: { shock: 4.4 },
    raider: { gun: 1.4 },
  },
  3: {
    line: { hunter: 1.5, raider: 1.25 },
    shot: { line: 1.75, hunter: 1.4 },
    assault: { line: 1.35 },
    shock: { assault: 1.4, gun: 1 },
    hunter: { shock: 2.3, raider: 1.2 },
    raider: { gun: 1.3 },
  },
  4: {
    line: { hunter: 0.92, pierce: 1.13, raider: 1.65, shot: 0.99, assault: 0.98 },
    hunter: { line: 0.35, shot: 0.34, shock: 1.19, raider: 1.69 },
    pierce: { line: 0.49, shock: 2.35, assault: 2.07, raider: 0.84, shot: 0.65 },
    raider: { line: 0.56, hunter: 0.6, shot: 1.35, gun: 0.34, pierce: 1.38 },
    shot: { line: 1.74, hunter: 0.91, assault: 0.93, shock: 0.62, raider: 0.58, pierce: 1.1 },
    assault: { line: 1.5, shot: 1.59, shock: 0.77, pierce: 1.31 },
    shock: { shot: 0.48, assault: 1.07, gun: 0.76, hunter: 0.61, pierce: 0.6 },
    gun: { shock: 0.92, raider: 1.22 },
  },
  5: {
    line: { hunter: 0.91, pierce: 1.09, raider: 1.44, shot: 1.02, assault: 0.88 },
    hunter: { line: 0.35, shot: 0.29, shock: 1.13, raider: 1.34 },
    pierce: { line: 0.5, shock: 2.5, assault: 2.05, raider: 0.83, shot: 0.65 },
    raider: { line: 0.61, hunter: 0.68, shot: 1.38, gun: 0.32, pierce: 1.4 },
    shot: { line: 1.63, hunter: 1.27, assault: 0.79, shock: 0.68, raider: 0.58, pierce: 1.1 },
    assault: { line: 1.82, shot: 2.13, shock: 0.99, pierce: 1.46 },
    shock: { shot: 0.41, assault: 0.67, gun: 0.35, hunter: 0.63, pierce: 0.58 },
    gun: { line: 1.1, shot: 0.6, shock: 1.4, raider: 1.26 },
  },
  6: {
    line: { hunter: 0.86, pierce: 1.02, raider: 1.44, shot: 1.07, assault: 0.92 },
    hunter: { line: 0.36, shot: 0.33, shock: 1.32, raider: 1.47 },
    pierce: { line: 0.52, shock: 3.53, assault: 2.09, raider: 0.87, shot: 0.65 },
    raider: { line: 0.61, hunter: 0.65, shot: 1.49, gun: 0.27, pierce: 1.3 },
    shot: { line: 1.49, hunter: 1.01, assault: 0.83, shock: 0.63, raider: 0.55, pierce: 1.1 },
    assault: { line: 1.68, shot: 1.95, shock: 0.64, pierce: 1.3 },
    shock: { shot: 0.46, assault: 1.52, gun: 0.74, hunter: 0.58, pierce: 0.48 },
    gun: { line: 0.85, shot: 0.6, shock: 0.94, raider: 1.39 },
  },
  7: {
    line: { hunter: 0.96, pierce: 1.15, raider: 1.61, shot: 1.01, assault: 1.03 },
    hunter: { line: 0.34, shot: 0.29, shock: 1.15, raider: 1.66 },
    pierce: { line: 0.55, shock: 2.88, assault: 2.36, raider: 0.87, shot: 0.65 },
    raider: { line: 0.57, hunter: 0.61, shot: 2.21, gun: 0.22, pierce: 1.28 },
    shot: { line: 1.67, hunter: 1.28, assault: 0.89, shock: 0.59, raider: 0.42, pierce: 1.1 },
    assault: { line: 1.6, shot: 2.13, shock: 0.38, pierce: 1.22 },
    shock: { shot: 0.51, assault: 3.94, gun: 0.65, hunter: 0.62, pierce: 0.54 },
    gun: { line: 1.5, shot: 0.8, shock: 1.01, raider: 1.54 },
  },
};
// A machine of steel against men of an age before it: their rifles hardly scratch it, and it does more to them. Guns, bolts and charges stop it as ever.
// Two of the same age go by the wheel alone (test/machines.mjs).
// How many a figure counts for when a side asks how many of it are left: a tank is no single man (its side gave up beside eight whole tanks).
export const heads = (kind) => (row_of(kind)?.body === 'steel' ? Math.max(4, row_of(kind).crew || 0) : 1);
export const NEW = { hurt: 0.3, harm: 1.4, stops: ['hunter', 'pierce', 'gun', 'siege', 'engineer'] };
export const newer = (role, age, steel, his_age, his_steel) =>
  (his_steel && his_age > age && !steel && !NEW.stops.includes(role) ? NEW.hurt : 1) * (steel && age > his_age ? NEW.harm : 1);
export const wheel = (a, d, age = 0) => WHEELS[age]?.[a]?.[d] ?? WHEEL[a]?.[d] ?? 1;
// what a weapon does to things that are not men in the open: share left against cover, walls, aircraft, ships; how much it pins
// The odd skills of single kinds, in words for a card. What they do, like the tricks above, stands in traits.js.
export const SKILLS = {
  hover: 'Floats over mud, wire and mines.',
  legs: 'Walks over ditches, wire and mud.',
  dome: 'Its dome stops every other shell.',
  mend: 'Mends machines beside it.',
  drop: 'Can land from the air.',
};
// What he can do that others cannot, '' = nothing.
export const trick_words = (kind) => [KITS[row_of(kind)?.kit]?.words, SKILLS[skill_of(kind)]].filter(Boolean).join(' ');
export const skill_of = (kind) => Object.keys(SKILLS).find((k) => row_of(kind)?.[k]) || '';
export const WEAPON = {
  blade: { cover: 0.8, wall: 0, air: 0, ship: 0.3, pin: 0 },
  ball: { cover: 0.5, wall: 0.01, air: 0.2, ship: 0.1, pin: 0.3 },
  burst: { cover: 0.4, wall: 0.02, air: 0.7, ship: 0.2, pin: 1 },
  shell: { cover: 0.9, wall: 1, air: 0, ship: 0.7, pin: 0.8 },
  bolt: { cover: 0.5, wall: 0.25, air: 0.5, ship: 1.2, pin: 0.2 },
  flame: { cover: 1.6, wall: 0.3, air: 0, ship: 0.5, pin: 0.8 },
  beam: { cover: 0.7, wall: 0.4, air: 1.3, ship: 0.9, pin: 0.4 },
};
// id: [name, age, role, body, weapon, [hp, speed, run, dmg, every, range, reach, melee, armour, nerve, axe], price, extra]
// Values in the scale of age 1. extra: splash radius · min nearest range · crew people in one figure · pierce share of armour ignored · fill · eye sight of a scout ·
// rad half its width in tiles · call directs guns · drop lands from the air · hover crosses water and wire · legs crosses trenches · hidden not seen beyond 12 tiles · mend hp a second to machines near · dome stops shells
export const UNITS = {
  musket: ['Musketeer', 2, 'line', 'foot', 'ball', [60, 1.55, 2.6, 20, 5.5, 15, 1.3, 7.5, 0.1, 0.6, 2], 9, {}],
  ranger: ['Ranger', 2, 'shot', 'foot', 'ball', [42, 1.7, 2.8, 26, 6, 22, 0.8, 4, 0.05, 0.5, 1.5], 8, {}],
  grenadier: ['Grenadier', 2, 'assault', 'foot', 'shell', [100, 1.55, 2.7, 22, 7, 7, 1, 15, 0.3, 0.8, 6], 16, { splash: 1.2 }],
  cuirassier: ['Cuirassier', 2, 'shock', 'horse', 'blade', [122, 3.2, 5.4, 0, 0, 0, 1.3, 20, 0.5, 0.8, 3], 39, {}],
  halberd: ['Halberdier', 2, 'hunter', 'foot', 'blade', [60, 1.45, 2.4, 0, 0, 0, 2.1, 11, 0.25, 0.7, 3], 14, {}],
  heavymusket: ['Heavy musketeer', 2, 'pierce', 'foot', 'bolt', [50, 1.4, 2.3, 28, 6.5, 16, 0.8, 5, 0.15, 0.55, 2], 10, { pierce: 0.8 }],
  dragoon: ['Dragoon', 2, 'raider', 'horse', 'ball', [80, 3.7, 6.1, 15, 5, 11, 1.2, 12, 0.15, 0.6, 1.5], 14, {}],
  outrider: ['Outrider', 2, 'scout', 'horse', 'ball', [48, 3.9, 6.4, 10, 5, 10, 0.9, 6, 0.05, 0.5, 1], 8, {}],
  miner: ['Miner', 2, 'engineer', 'foot', 'blade', [60, 1.55, 2.5, 0, 0, 0, 0.8, 8, 0.15, 0.6, 16], 10, { fill: 12 }],
  cannon: ['Field cannon', 2, 'gun', 'gun', 'shell', [170, 0.95, 1.3, 55, 9, 32, 1, 6, 0.2, 0.6, 0], 43, { splash: 1.6, min: 5, crew: 4 }],
  bombard: ['Bombard', 2, 'siege', 'gun', 'shell', [220, 0.6, 0.6, 190, 16, 38, 1, 6, 0.2, 0.6, 0], 61, { splash: 1.4, min: 10, crew: 6 }],
  rifle: ['Rifleman', 3, 'line', 'foot', 'ball', [58, 1.6, 2.7, 15, 3.4, 18, 1.3, 7, 0.05, 0.6, 2], 11, {}],
  sharpshooter: ['Sharpshooter', 3, 'shot', 'foot', 'ball', [42, 1.7, 2.8, 24, 5, 25, 0.8, 4, 0.05, 0.55, 1], 9, {}],
  stormgren: ['Storm grenadier', 3, 'assault', 'foot', 'shell', [105, 1.65, 2.9, 24, 7, 9, 1.1, 16, 0.25, 0.85, 8], 19, { splash: 1.3 }],
  lancer: ['Lancer', 3, 'shock', 'horse', 'blade', [94, 3.6, 6, 0, 0, 0, 2, 18, 0.25, 0.8, 2], 42, {}],
  gatling: ['Gatling crew', 3, 'hunter', 'gun', 'burst', [95, 1.1, 1.5, 8, 0.5, 17, 1, 5, 0.15, 0.65, 0], 20, { crew: 3 }],
  wallrifle: ['Wall rifle team', 3, 'pierce', 'foot', 'bolt', [56, 1.35, 2.2, 40, 6, 22, 0.8, 5, 0.1, 0.55, 3], 14, { pierce: 0.8, crew: 2 }],
  hussar: ['Hussar', 3, 'raider', 'horse', 'ball', [80, 4, 6.7, 12, 3.5, 12, 1.3, 13, 0.1, 0.6, 1.5], 14, {}],
  courier: ['Balloon scout', 3, 'scout', 'foot', 'ball', [45, 1.9, 3.2, 10, 4, 14, 0.8, 4, 0.05, 0.5, 1], 8, { eye: 1.3 }],
  pioneer: ['Pioneer', 3, 'engineer', 'foot', 'shell', [62, 1.55, 2.5, 30, 10, 6, 0.8, 8, 0.1, 0.6, 20], 11, { splash: 1, fill: 14 }],
  howitzer: ['Field howitzer', 3, 'gun', 'gun', 'shell', [165, 1, 1.4, 60, 8, 40, 1, 6, 0.15, 0.6, 0], 51, { splash: 1.9, min: 7, crew: 4 }],
  siegemortar: ['Siege mortar', 3, 'siege', 'gun', 'shell', [210, 0.6, 0.6, 230, 16, 46, 1, 6, 0.2, 0.6, 0], 74, { splash: 2, min: 14, crew: 6 }],
  infantry: ['Infantryman', 4, 'line', 'foot', 'ball', [58, 1.65, 2.9, 12, 2.4, 18, 1.3, 8, 0.08, 0.6, 3], 10, {}],
  machinegun: ['Machine gunner', 4, 'shot', 'foot', 'burst', [52, 1.3, 2.1, 7, 0.5, 22, 0.8, 4, 0.1, 0.65, 1], 17, { crew: 2 }],
  raidtroop: ['Trench raider', 4, 'assault', 'foot', 'flame', [105, 1.75, 3.1, 11, 1, 8, 1.1, 16, 0.25, 0.85, 8], 28, { splash: 0.8 }],
  tank: ['Tank', 4, 'shock', 'steel', 'shell', [420, 2, 2.6, 58, 5.5, 18, 1.6, 24, 0.6, 0.85, 30], 85, { splash: 1.3, crew: 4 }],
  antitank: ['Anti-tank gun', 4, 'hunter', 'gun', 'bolt', [120, 1, 1.4, 85, 5.5, 26, 1, 5, 0.2, 0.65, 5], 29, { pierce: 0.9, crew: 3 }],
  rocketman: ['Rocket team', 4, 'pierce', 'foot', 'bolt', [60, 1.55, 2.6, 62, 8, 13, 0.8, 5, 0.08, 0.6, 10], 12, { pierce: 0.9, crew: 2 }],
  armcar: ['Armored car', 4, 'raider', 'horse', 'burst', [190, 3.9, 5.6, 7, 0.6, 15, 1.2, 10, 0.35, 0.65, 3], 34, { crew: 2 }],
  pathfinder: ['Pathfinder', 4, 'scout', 'foot', 'ball', [48, 2, 3.4, 11, 2.6, 16, 0.8, 5, 0.05, 0.55, 2], 9, { call: 1 }],
  combateng: ['Combat engineer', 4, 'engineer', 'foot', 'shell', [66, 1.6, 2.7, 40, 10, 6, 0.8, 8, 0.1, 0.65, 30], 14, { splash: 1.2, fill: 18 }],
  heavygun: ['Heavy howitzer', 4, 'gun', 'gun', 'shell', [170, 0.9, 1.2, 85, 9, 52, 1, 6, 0.15, 0.6, 0], 63, { splash: 2.4, min: 10, crew: 5 }],
  railwaygun: ['Railway gun', 4, 'siege', 'gun', 'shell', [320, 0.5, 0.5, 420, 22, 60, 1, 6, 0.3, 0.6, 0], 129, { splash: 3, min: 20, crew: 8 }],
  flak: ['Flak gun', 4, 'sky', 'gun', 'burst', [130, 1.1, 1.5, 16, 0.8, 30, 1, 5, 0.2, 0.6, 0], 29, { crew: 3 }],
  mechrifle: ['Rifle squad', 5, 'line', 'foot', 'ball', [58, 1.65, 2.9, 12, 2.4, 18, 1.3, 8, 0.08, 0.6, 3], 10, {}],
  marksman: ['Marksman team', 5, 'shot', 'foot', 'ball', [52, 1.3, 2.1, 34, 4.2, 27, 0.8, 4, 0.1, 0.65, 1], 15, { crew: 2 }],
  paratroop: ['Paratrooper', 5, 'assault', 'foot', 'burst', [105, 1.75, 3.1, 9, 0.7, 11, 1.1, 16, 0.25, 0.85, 8], 26, { drop: 1 }],
  maintank: ['Battle tank', 5, 'shock', 'steel', 'shell', [420, 2.6, 3.6, 58, 5.5, 18, 1.6, 24, 0.6, 0.85, 30], 85, { splash: 1.3, crew: 4 }],
  tankhunter: ['Missile carrier', 5, 'hunter', 'gun', 'bolt', [120, 2, 2.8, 112, 7, 30, 1, 5, 0.2, 0.65, 5], 31, { pierce: 0.9, crew: 3 }],
  guidedteam: ['Guided missile team', 5, 'pierce', 'foot', 'bolt', [60, 1.55, 2.6, 75, 9, 22, 0.8, 5, 0.08, 0.6, 10], 16, { pierce: 0.9, crew: 2 }],
  buggy: ['Fast buggy', 5, 'raider', 'horse', 'burst', [165, 4.4, 6.6, 7, 0.6, 15, 1.2, 10, 0.35, 0.65, 3], 37, { crew: 2 }],
  recon: ['Recon team', 5, 'scout', 'foot', 'ball', [48, 2, 3.4, 11, 2.6, 16, 0.8, 5, 0.05, 0.55, 2], 9, { call: 1, eye: 1.5 }],
  bridger: ['Army engineer', 5, 'engineer', 'foot', 'shell', [66, 1.6, 2.7, 40, 10, 6, 0.8, 8, 0.1, 0.65, 30], 14, { splash: 1.2, fill: 18 }],
  launcher: ['Rocket launcher', 5, 'gun', 'gun', 'shell', [170, 1.8, 2.6, 46, 7, 62, 1, 6, 0.15, 0.6, 0], 58, { splash: 3.2, min: 10, crew: 5 }],
  bunkerbuster: ['Bunker breaker', 5, 'siege', 'gun', 'shell', [320, 0.5, 0.5, 460, 22, 66, 1, 6, 0.3, 0.6, 0], 135, { splash: 3, min: 20, crew: 8 }],
  skymissile: ['Sky missile', 5, 'sky', 'gun', 'bolt', [130, 1.1, 1.5, 85, 5, 46, 1, 5, 0.2, 0.6, 0], 29, { crew: 3 }],
  exo: ['Exo soldier', 6, 'line', 'foot', 'ball', [74, 1.9, 3.4, 12, 2.4, 18, 1.3, 8, 0.08, 0.6, 3], 11, {}],
  raillance: ['Rail rifle', 6, 'shot', 'foot', 'bolt', [52, 1.3, 2.1, 46, 5, 30, 0.8, 4, 0.1, 0.65, 1], 14, { crew: 2 }],
  breachbot: ['Breach robot', 6, 'assault', 'foot', 'flame', [140, 1.75, 3.1, 11, 1, 8, 1.1, 16, 0.4, 1, 8], 38, { splash: 0.8 }],
  strider: ['Strider', 6, 'shock', 'steel', 'shell', [460, 2.4, 3.4, 58, 5.5, 18, 1.6, 24, 0.6, 0.85, 30], 88, { splash: 1.3, crew: 4, legs: 1 }],
  coilcrawler: ['Coil crawler', 6, 'hunter', 'gun', 'bolt', [120, 1.9, 2.5, 85, 5.5, 30, 1, 5, 0.2, 0.65, 5], 30, { pierce: 0.9, crew: 3 }],
  swarmteam: [
    'Swarm team',
    6,
    'pierce',
    'foot',
    'bolt',
    [60, 1.55, 2.6, 18, 2, 20, 0.8, 5, 0.08, 0.6, 10],
    18,
    { pierce: 0.9, crew: 2, splash: 0.8 },
  ],
  hoverbike: ['Hover bike', 6, 'raider', 'horse', 'burst', [120, 4.8, 7.4, 7, 0.6, 15, 1.2, 10, 0.35, 0.65, 3], 30, { crew: 2, hover: 1 }],
  dronehand: ['Drone handler', 6, 'scout', 'foot', 'ball', [48, 2, 3.4, 11, 2.6, 16, 0.8, 5, 0.05, 0.55, 2], 9, { call: 1, eye: 1.8 }],
  builderbot: ['Builder robot', 6, 'engineer', 'foot', 'shell', [85, 1.6, 2.7, 40, 10, 6, 0.8, 8, 0.1, 1, 30], 16, { splash: 1.2, fill: 18 }],
  longgun: ['Long gun', 6, 'gun', 'gun', 'shell', [170, 0.9, 1.2, 92, 9, 72, 1, 6, 0.15, 0.6, 0], 66, { splash: 2.4, min: 10, crew: 5 }],
  drill: ['Drill crawler', 6, 'siege', 'steel', 'shell', [420, 1, 1.2, 240, 5, 3, 1, 6, 0.3, 0.6, 0], 160, { splash: 3, min: 0, crew: 8 }],
  laserguard: ['Laser guard', 6, 'sky', 'gun', 'beam', [130, 1.1, 1.5, 11, 0.5, 36, 1, 5, 0.2, 0.6, 0], 32, { crew: 3 }],
  voidmarine: ['Void marine', 7, 'line', 'foot', 'beam', [84, 1.9, 3.4, 12, 2.4, 18, 1.3, 8, 0.08, 0.6, 3], 12, {}],
  beamrifle: ['Beam rifle', 7, 'shot', 'foot', 'beam', [52, 1.3, 2.1, 9, 0.8, 32, 0.8, 4, 0.1, 0.65, 1], 16, { crew: 2 }],
  droptroop: ['Drop trooper', 7, 'assault', 'foot', 'flame', [130, 1.75, 3.1, 11, 1, 8, 1.1, 16, 0.35, 0.85, 8], 32, { splash: 0.8, drop: 1 }],
  titan: [
    'Titan',
    7,
    'shock',
    'steel',
    'shell',
    [900, 2.2, 3, 110, 5.5, 18, 1.6, 50, 0.6, 0.85, 30],
    170,
    { splash: 1.3, crew: 8, legs: 1, rad: 2.2 },
  ],
  lancecrawler: ['Lance crawler', 7, 'hunter', 'gun', 'beam', [120, 1, 1.4, 98, 5.5, 32, 1, 5, 0.2, 0.65, 5], 33, { pierce: 0.9, crew: 3 }],
  plasmateam: [
    'Plasma team',
    7,
    'pierce',
    'foot',
    'bolt',
    [60, 1.55, 2.6, 66, 8, 18, 0.8, 5, 0.08, 0.6, 10],
    16,
    { pierce: 0.9, crew: 2, splash: 0.6 },
  ],
  skiff: ['Skiff', 7, 'raider', 'horse', 'beam', [150, 5, 7.8, 7, 0.6, 15, 1.2, 10, 0.35, 0.65, 3], 32, { crew: 2, hover: 1 }],
  ghost: ['Ghost probe', 7, 'scout', 'foot', 'ball', [48, 2, 3.4, 11, 2.6, 16, 0.8, 5, 0.05, 0.55, 2], 9, { call: 1, eye: 2.2, hidden: 1 }],
  nanite: ['Nanite crew', 7, 'engineer', 'foot', 'shell', [66, 1.6, 2.7, 40, 10, 6, 0.8, 8, 0.1, 0.65, 30], 14, { splash: 1.2, fill: 18, mend: 6 }],
  starmortar: ['Star mortar', 7, 'gun', 'gun', 'shell', [170, 0.9, 1.2, 110, 9, 80, 1, 6, 0.15, 0.6, 0], 77, { splash: 3, min: 10, crew: 5 }],
  gravram: ['Gravity ram', 7, 'siege', 'gun', 'shell', [320, 0.5, 0.5, 600, 22, 20, 1, 6, 0.3, 0.6, 0], 130, { splash: 3, min: 0, crew: 8 }],
  domeguard: ['Dome guard', 7, 'sky', 'gun', 'beam', [130, 1.1, 1.5, 12, 0.5, 36, 1, 5, 0.2, 0.6, 0], 33, { crew: 3, dome: 9 }],
};
// One trick for each kit, the same through all ages. rule: what the battle does with it.
export const KITS = {
  horse: {
    words: 'They ride out and charge again.',
    rule: 'After 6 s of fight a shock or raider group breaks off 14 tiles and charges again, up to 3 times; no nerve lost',
  },
  stone: { words: 'They dig in at once.', rule: 'Holding for 3 s = cover .45 from the front' },
  sea: { words: 'Water is no obstacle.', rule: 'No penalty on landing, in fords and marsh; harm +15% within 25 tiles of water' },
  wild: { words: 'Nobody sees them in the woods.', rule: 'Hidden in wood or marsh until 9 tiles; first volley +50%' },
  iron: { words: 'They do not run.', rule: 'Never rout while a quarter of them stands; run speed -10%', col: { run: 0.9 } },
  fire: { words: 'What they hit burns.', rule: 'Hits on houses, engines, wire start fires; burning men lose twice the nerve' },
  craft: {
    words: 'Their machines get up again.',
    rule: 'Guns and machines lost: 40% are back after the fight; reload 10% faster',
    col: { every: 0.9 },
  },
  vow: { words: 'Friends near them take heart.', rule: 'Groups within 14 tiles +.08 nerve, rally twice as fast' },
};
// SPECIALS[kit][age] = [id, name, base role]
export const SPECIALS = {
  horse: {
    1: ['windrider', 'Wind Rider', 'raider'],
    2: ['thunderhorse', 'Thunder Horse', 'shock'],
    3: ['longlancer', 'Long Lancer', 'shock'],
    4: ['ironcolt', 'Iron Colt', 'raider'],
    5: ['dustrunner', 'Dust Runner', 'raider'],
    6: ['galebike', 'Gale Bike', 'raider'],
    7: ['cometskiff', 'Comet Skiff', 'raider'],
  },
  stone: {
    1: ['gateward', 'Gate Ward', 'line'],
    2: ['hillcannon', 'Hill Cannon', 'gun'],
    3: ['tunneller', 'Tunneler', 'engineer'],
    4: ['bunkerguard', 'Bunker Guard', 'line'],
    5: ['cragtank', 'Crag Tank', 'shock'],
    6: ['stonedrill', 'Stone Drill', 'siege'],
    7: ['bastionwalker', 'Bastion Walker', 'shock'],
  },
  sea: {
    1: ['deckaxe', 'Deck Axe', 'assault'],
    2: ['boarder', 'Boarder', 'assault'],
    3: ['marine', 'Marine Rifle', 'line'],
    4: ['shoreraider', 'Shore Raider', 'assault'],
    5: ['wavetrooper', 'Wave Trooper', 'assault'],
    6: ['tideexo', 'Tide Exo', 'line'],
    7: ['surfdropper', 'Surf Dropper', 'assault'],
  },
  wild: {
    1: ['reedbow', 'Reed Bow', 'shot'],
    2: ['mossranger', 'Moss Ranger', 'shot'],
    3: ['fenshot', 'Fen Shot', 'shot'],
    4: ['bograider', 'Bog Raider', 'assault'],
    5: ['leafmark', 'Leaf Marksman', 'shot'],
    6: ['mistrifle', 'Mist Rifle', 'shot'],
    7: ['ghosthunter', 'Ghost Hunter', 'pierce'],
  },
  iron: {
    1: ['mailbrother', 'Mail Brother', 'assault'],
    2: ['blackrider', 'Black Rider', 'shock'],
    3: ['steelguard', 'Steel Guard', 'assault'],
    4: ['breaker', 'Breaker Tank', 'shock'],
    5: ['anviltank', 'Anvil Tank', 'shock'],
    6: ['hammerstrider', 'Hammer Strider', 'shock'],
    7: ['oldtitan', 'Old Titan', 'shock'],
  },
  fire: {
    1: ['torchrider', 'Torch Rider', 'raider'],
    2: ['firegrenadier', 'Fire Grenadier', 'assault'],
    3: ['rocketcart', 'Rocket Cart', 'gun'],
    4: ['flametank', 'Flame Tank', 'shock'],
    5: ['ashlauncher', 'Ash Launcher', 'gun'],
    6: ['emberswarm', 'Ember Swarm', 'pierce'],
    7: ['sunfall', 'Sunfall Mortar', 'gun'],
  },
  craft: {
    1: ['greatbow', 'Great Bow Crew', 'pierce'],
    2: ['clockcannon', 'Clock Cannon', 'gun'],
    3: ['twingatling', 'Twin Gatling', 'hunter'],
    4: ['quickgun', 'Quick Gun', 'hunter'],
    5: ['twinlauncher', 'Twin Launcher', 'gun'],
    6: ['sentrybot', 'Sentry Robot', 'line'],
    7: ['lancedrone', 'Lance Drone', 'hunter'],
  },
  vow: {
    1: ['bellspear', 'Bell Spear', 'line'],
    2: ['bannerhalberd', 'Banner Halberd', 'hunter'],
    3: ['oathrifle', 'Oath Rifle', 'line'],
    4: ['lanternman', 'Lantern Infantry', 'line'],
    5: ['vowtrooper', 'Vow Trooper', 'assault'],
    6: ['choirexo', 'Choir Exo', 'line'],
    7: ['starwarden', 'Star Warden', 'line'],
  },
};
export const SPECIAL = { hp: 1.15, dmg: 1.1, nerve: 0.1, price: 1.35, most: 0.25 }; // what makes a special better than its base; most: share of an army

// The kinds of later ages and the special ones, war.md 16: by their price, and stronger with each age.
for (const k in UNITS) POWER[k] ??= (UNITS[k][6] / 13) * POWER.archer * AGE_CAP(UNITS[k][1]);
for (const kit in SPECIALS)
  for (const age in SPECIALS[kit]) {
    const [id, , role] = SPECIALS[kit][age],
      base = age === '1' ? ROLES[role].old : Object.keys(UNITS).find((k) => UNITS[k][1] === +age && UNITS[k][2] === role);
    POWER[id] ??= POWER[base] * SPECIAL.price;
  }

const COLS = ['hp', 'speed', 'run', 'dmg', 'every', 'range', 'reach', 'melee', 'armour', 'nerve', 'axe'];
const KIT_OF = {},
  BASE = {}; // BASE[age][role] = kind of the roster
for (const kit in SPECIALS)
  for (const age in SPECIALS[kit]) KIT_OF[SPECIALS[kit][age][0]] = { kit, age: +age, name: SPECIALS[kit][age][1], role: SPECIALS[kit][age][2] };
for (const id in UNITS) (BASE[UNITS[id][1]] ||= {})[UNITS[id][2]] = id;
BASE[1] = Object.fromEntries(Object.entries(ROLES).flatMap(([r, x]) => (x.old ? [[r, x.old]] : [])));

const rows = new Map();
// Everything about one kind as an object, with the strength of its age already in it; null if there is no such kind. Shared: do not change it.
export function row_of(kind) {
  if (rows.has(kind)) return rows.get(kind);
  let o = null;
  const u = Object.hasOwn(UNITS, kind) && UNITS[kind],
    s = Object.hasOwn(KIT_OF, kind) && KIT_OF[kind];
  if (u) {
    const k = AGE_K ** (u[1] - 1);
    o = { id: kind, name: u[0], age: u[1], role: u[2], body: u[3], weapon: u[4], crew: 1, price: u[6], ...u[7] };
    COLS.forEach((c, i) => (o[c] = u[5][i]));
    for (const c of ['hp', 'dmg', 'melee']) o[c] *= k;
  } else if (s) {
    const b = row_of(BASE[s.age][s.role]);
    o = { ...b, id: kind, name: s.name, kit: s.kit, base: b.id, price: b.price * SPECIAL.price };
    o.hp *= SPECIAL.hp;
    o.dmg *= SPECIAL.dmg;
    o.melee *= SPECIAL.dmg;
    o.nerve = Math.min(1, o.nerve + SPECIAL.nerve);
    for (const k in KITS[s.kit].col) o[k] *= KITS[s.kit].col[k]; // the part of the trick that is a number of his row
  } else if (Object.hasOwn(ROLE1, kind)) {
    const r = Armies.row('UNIT', kind),
      role = ROLE1[kind];
    o = {
      axe: 1,
      ...r,
      id: kind,
      age: 1,
      role,
      body: r.horse ? 'horse' : 'foot',
      weapon: r.range > 0 ? 'bolt' : 'blade',
      crew: 1,
      price: (Defs.CITY.raise[kind] || r.cost)?.gold || 0,
    };
  }
  rows.set(kind, o);
  return o;
}
export const role_of = (kind) => row_of(kind)?.role || '';

// ---------------------------------------------------------------- in a battle
// The kinds after the 23 old ones, in the order of their numbers: saves know a man by his number, so nothing is ever put in between, only at the end.
export const later_kinds = () => [...Object.keys(UNITS), ...Object.keys(KIT_OF)];
// Whose habits a role has in the old rules that speak of one kind: light riders strike once and turn, pikes stop horses, scouts see, sappers dig.
export const LIKE = { raider: 'rider', hunter: 'pike', scout: 'scout', engineer: 'sapper' };
// The row a battle, a page or a forecast reads, in the shape of Defs.UNIT. null: no such kind.
export function battle_row(kind) {
  const r = row_of(kind);
  if (!r) return null;
  const o = { name: r.name, help: [trick_words(kind), ROLES[r.role].words].filter(Boolean).join(' '), team: 0, cost: {} };
  for (const k of COLS) o[k] = r[k];
  for (const k of ['fill', 'pierce', 'crew', 'kit']) if (r[k]) o[k] = r[k];
  if (r.body === 'horse') o.horse = 1;
  return o;
}
// What one of a later kind counts for when somebody asks who is stronger; a spearman counts 9.
export const worth_of = (kind) => {
  const r = row_of(kind);
  return r ? r.price * 1.2 * AGE_K ** (2 * (r.age - 1)) : 0;
};

// ---------------------------------------------------------------- who can be had
// May the owner have this kind: opened() of ages.js, which cannot be imported here (a circle), so the campaign hands it on. A special goes with its base.
export function known(c, owner, kind) {
  const r = row_of(kind);
  if (!r || r.age > (c.age_of?.(owner) || 1)) return false;
  return r.age === 1 || !c.opened || c.opened(r.base || kind, owner);
}
// The newest kind of this role that the owner knows how to raise; '' if there is none yet.
export function pick_kind(c, owner, role) {
  for (let a = c.age_of?.(owner) || 1; a > 0; a--) if (BASE[a][role] && known(c, owner, BASE[a][role])) return BASE[a][role];
  return '';
}
// The special kind of a kit, the newest whose base he knows.
export function pick_special(c, owner, kit) {
  for (let a = c.age_of?.(owner) || 1; a > 0; a--) if (known(c, owner, SPECIALS[kit][a][0])) return SPECIALS[kit][a][0];
  return '';
}
// Nobody learns it any more once the next age but one has come.
// The kinds of age 2 and on and the special ones; and of those, the men on foot who do one of these jobs.
export const LATER = [...Object.keys(UNITS), ...Object.keys(KIT_OF)];
export const later_foot = (...roles) => LATER.filter((k) => row_of(k).body === 'foot' && roles.includes(row_of(k).role));
// Who of these men stays to hold a place, first to last: fighters on foot, riders, guns, machines; scouts, engineers and crews go on with the army.
const HOLD_OLD = ['militia', 'raider', 'spear', 'footman', 'pike', 'archer', 'bowman', 'crossbow', 'swords', 'armoured', 'rider', 'knight'],
  HOLD_REST = ['scout', 'sapper', 'mason', 'crew'];
export function hold_order(units) {
  const after = (k) => ['scout', 'engineer'].includes(row_of(k).role),
    body = (k) => ['foot', 'horse', 'gun', 'steel'].indexOf(row_of(k).body),
    late = Object.keys(units)
      .filter((k) => !HOLD_OLD.includes(k) && !HOLD_REST.includes(k) && LATER.includes(k))
      .sort((a, b) => body(a) - body(b) || row_of(a).price - row_of(b).price);
  return [...HOLD_OLD, ...late.filter((k) => !after(k)), ...HOLD_REST, ...late.filter(after)];
}

export const is_old = (c, owner, kind) => row_of(kind)?.age + 2 <= (c.age_of?.(owner) || 1);
// Whom to raise when somebody asks for a kind nobody learns any more: the newest of the same role. Members of the council still think in bows and spears.
export const now_kind = (c, kind) => (c.full && is_old(c, 'you', kind) && pick_kind(c, 'you', row_of(kind).role)) || kind;
// What a man of this kind becomes when he is refitted, '' if he is up to date. A special becomes the special of the same kit.
export function upgrade_to(c, owner, kind) {
  const r = row_of(kind);
  if (!r) return '';
  const to = r.kit ? pick_special(c, owner, r.kit) : pick_kind(c, owner, r.role);
  return to && row_of(to).age > r.age ? to : '';
}
// what his kingdom makes of the gold for a soldier
export function dear_k(c, owner, kind) {
  const r = row_of(kind);
  let k = perk(c, owner, 'soldier_cost');
  if (r?.role === 'raider') k *= perk(c, owner, 'fast_cost');
  if (r?.role === 'shock' || r?.armour >= 0.4) k *= perk(c, owner, 'heavy_cost');
  return k;
}
// {gold, [good]: n} for one figure.
export function price_of(c, owner, kind) {
  const r = row_of(kind);
  if (!r) return { gold: 0 };
  let k = dear_k(c, owner, kind);
  if (r.age === 1) {
    // the old kinds pay what a city pays today
    const o = {},
      cost = Defs.CITY.raise[r.base || kind] || Armies.row('UNIT', r.base || kind).cost || {},
      more = r.kit ? SPECIAL.price : 1;
    for (const g in cost) if (cost[g]) o[g] = Math.round(cost[g] * more * (g === 'gold' ? k : 1));
    return { ...o, gold: o.gold || 0 };
  }
  if (r.role === 'gun' || r.role === 'siege') k *= 1 + (c.fx?.('price.guns', owner) || 0) / 100;
  if (r.body === 'steel') k *= Math.max(0.2, 1 + (c.fx?.('price.tanks', owner) || 0) / 100);
  const o = { gold: Math.round(r.price * cost_of_age(r.age) * k) },
    g = c.goods_of_age?.(r.age) || {},
    [metal, powder, fuel, high] = ROLES[r.role].need,
    horse = r.body === 'horse' && r.age <= 3, // from age 4 on the fast ones have wheels
    add = (id, n) => id && n && (o[id] = (o[id] || 0) + n);
  if (horse) add('food', r.role === 'shock' ? 10 : 8);
  add(g.metal, horse ? (r.role === 'shock' ? 5 : 0) : metal);
  add(g.powder, powder / (1 + (c.fx?.('war.powder', owner) || 0) / 100));
  if (!horse) add(g.fuel, fuel);
  add(g.high, high);
  // Men of the line can always be had: what of the rare goods is not there, dealers bring, for more gold.
  const miss = short_of(c, owner, kind, o);
  for (const k of miss) {
    o.gold += Math.round(o[k] * DEALER * cost_of_age(c.age_of(owner)));
    delete o[k];
  }
  return o;
}
const DEALER = 8, // gold for one load, in the money of the first age: more than any market asks
  SQUAD = 8; // with less than so many men need, your own store counts as empty
// what the dealers take for one man's worth of a good that you lack
export function dealer_gold(c, owner, kind, key) {
  const r = row_of(kind),
    g = c.goods_of_age?.(r.age) || {},
    [metal, powder] = ROLES[r.role].need;
  return Math.max(1, Math.round((key === g.metal ? metal : powder / (1 + (c.fx?.('war.powder', owner) || 0) / 100)) * DEALER * cost_of_age(c.age_of(owner))));
}
// The rare goods of a plain man of the line that you lack: [ids]
export function short_of(c, owner, kind, price = null) {
  const r = row_of(kind);
  if (!c.full || owner !== 'you' || !r || r.age === 1 || r.kit || r.role !== 'line' || !c.vault?.keys) return [];
  if (!price) {
    const g = c.goods_of_age?.(r.age) || {},
      [metal, powder] = ROLES.line.need;
    price = {};
    if (g.metal) price[g.metal] = metal;
    if (g.powder) price[g.powder] = powder;
  }
  return Object.keys(price).filter((k) => k !== 'gold' && k !== 'food' && !(k in (c.vault.store || {})) && (c.vault.keys[k] || 0) < price[k] * SQUAD);
}
// What refitting n men of a kind costs: 45% of what the new kind costs more, nothing for what it does not need more of.
export const REFIT = { cost: 0.45, time: 1 / 3 };
export function refit_price(c, owner, from, to, n = 1) {
  const a = price_of(c, owner, from),
    b = price_of(c, owner, to),
    o = {};
  for (const k in b) {
    const more = (b[k] - (a[k] || 0)) * REFIT.cost * n;
    if (more > 0) o[k] = Math.ceil(more - 1e-9);
  }
  return o;
}

// ---------------------------------------------------------------- fronts
// Which front an army belongs to: the region it is ordered to, else the one it stands in. '' = no regions on this land.
export function front_of(c, army) {
  const at = army.order?.place && c.places.get(army.order.place);
  if (at?.region) return at.region;
  let best = '',
    bd = Infinity;
  for (const pl of c.places.values()) {
    const d = (pl.p.x - army.p.x) ** 2 + (pl.p.y - army.p.y) ** 2;
    if (pl.region && d < bd) {
      bd = d;
      best = pl.region;
    }
  }
  return best;
}

// ---------------------------------------------------------------- what the city reads
// Seconds to train one, and his wage a day, stand beside those of the old kinds. The wage is in the money of the first age: what gold is worth
// in later ages is counted once for everybody, by wage_of_age (worldsum.js). Not enumerable: lists of all soldiers of old stay as they are.
const WAGE = 0.03; // of the price
const beside = (o, k, value) => Object.defineProperty(o, k, { value, enumerable: false, configurable: true, writable: true });
export const WORDS = {}; // kind -> many of them, in small letters; plural() of city.js finds them as CITY.words
beside(Defs.CITY, 'words', WORDS);
const MANY = {
  raidtroop: 'trench raiders',
  lanternman: 'lantern infantry',
  buggy: 'fast buggies',
  mailbrother: 'mail brothers',
  ghost: 'ghost probes',
  marine: 'marine rifles',
};
for (const kind of later_kinds()) {
  const s = KIT_OF[kind],
    base = s ? BASE[s.age][s.role] : kind,
    u = UNITS[base], // none in the first age
    name = (s?.name || u[0]).toLowerCase(),
    more = s ? SPECIAL.price : 1;
  WORDS[kind] = MANY[kind] || (/[a-z]man$/.test(name) ? name.slice(0, -3) + 'men' : /(ch|sh|s|x)$/.test(name) ? name + 'es' : name + 's');
  beside(Defs.CITY.raise_time, kind, !u ? Defs.CITY.raise_time[base] : u[2] === 'shock' && u[3] === 'steel' ? 26 : ROLES[u[2]].train);
  beside(Defs.CITY.wage, kind, +((u ? u[6] * WAGE : Defs.CITY.wage[base]) * more).toFixed(2));
}
