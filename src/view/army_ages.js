// Soldiers of the later ages and the special men of the eight kingdoms: what they wear, what they carry, how they hold it.
// LOOKS: one row a kind (age, coat, hat, weapon, hold, things worn, more) · ageFolk(S, kind, K): cuts him (called by folk() in folk_wear.js, K = its helpers) · ownPart(S, kit, B, K): what men of a kingdom wear over it
// ageAct(kind, T, X, o, flags): how he holds and fires it (called by act() in folk_move.js; -1 = as everybody does) · as(kind): the man of the first age whose moves he shares
// A new kind needs a row here and nothing else. A row may name another one: {like: 'rifle', kit: 'sea'} is the same man with the sea people's own part.
import * as THREE from 'three';
import { part } from './models.js';
import { body, head, hair, shell, wrap, cuff, HAND, ss, clamp, mixf as mix } from './folk_mesh.js';
import { grip, both, duck } from './folk_move.js';
const PI = Math.PI,
  H = PI / 2,
  W = '#ffffff',
  [HX, GY, GZ] = HAND,
  RX = -HX,
  box = (a, b, c) => new THREE.BoxGeometry(a, b, c),
  cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n),
  STEEL = '#858d94',
  GUNM = '#34373b',
  BRASS = '#c39a3c',
  LEA = '#6e4a2e',
  LEA2 = '#3a2a1e',
  BLACK = '#201e1f',
  WALNUT = '#6a4124',
  WEB = '#5d573f',
  BONE = '#ddd5c0';

// ---- coats: options of body(). Side colours: 1 first, 2 second; a tint after the 1 makes it darker, as later uniforms are
const FROCK = {
    coat: [1, W, 6],
    sleeve: [1, W, 6],
    hose: [0, BONE, 3],
    boot: [0, BLACK, 5],
    bootTop: 0.19,
    hem: 0.25,
    flare: 0.02,
    cuff: [2, W, 6],
    trim: [2, W, 6],
    belt: [0, BONE, 5],
    glove: null,
  },
  TUNIC = {
    ...FROCK,
    hose: [0, '#4a4a52', 6],
    bootTop: 0.1,
    hem: 0.3,
    flare: 0.01,
    leg: 1.12,
    belt: [0, BLACK, 5],
    trim: null,
  },
  FIELD = {
    ...TUNIC,
    coat: [1, '#b3b0a4', 6],
    sleeve: [1, '#b3b0a4', 6],
    hose: [1, '#7e7c74', 6],
    boot: [0, '#33281f', 5],
    bootTop: 0.15,
    cuff: null,
    leg: 1.2,
    belt: [0, WEB, 5],
    hem: 0.31,
  },
  COMBAT = { ...FIELD, bootTop: 0.105, hem: 0.345, flare: 0, leg: 1.28, boot: [0, '#4b4031', 5], glove: [0, '#3b3a36', 5], loose: 0.005 },
  SUIT = {
    ...COMBAT,
    coat: [0, '#4a4e55', 3],
    sleeve: [0, '#4a4e55', 3],
    hose: [0, '#4a4e55', 3],
    boot: [0, '#2b2e33', 9],
    bootTop: 0.15,
    glove: [0, '#2b2e33', 9],
    big: 1.08,
    arm: 1.12,
    hem: 0.36,
    belt: [0, '#2b2e33', 9],
  },
  VOID = {
    ...SUIT,
    coat: [0, '#d5d8da', 3],
    sleeve: [1, '#d0d0d0', 3],
    hose: [0, '#d5d8da', 3],
    boot: [1, '#c8c8c8', 9],
    glove: [1, '#c8c8c8', 9],
    belt: [0, '#3a3f46', 9],
    leg: 1.42,
    arm: 1.2,
  },
  BOT = { ...SUIT, coat: [0, '#5b6067', 9], sleeve: [0, '#5b6067', 9], hose: [0, '#3b3f45', 9], leg: 1.05, arm: 1.05, belt: null, big: 1.12 };
let lg = 1; // how wide the trousers of the man in work are
const COATS = { frock: FROCK, tunic: TUNIC, field: FIELD, combat: COMBAT, suit: SUIT, void: VOID, bot: BOT };

// ---- the table. [age, coat, hat, weapon, hold, [worn], more about the body]. hold: how his arms work, see HOLD
const L = {},
  row = (id, age, coat, hat, gun, hold, on = '', o = {}) => (L[id] = { age, coat, hat, gun, hold, on: on ? on.split(' ') : [], o });
// powder: white belts, coloured facings, muskets with bayonets
row('musket', 2, 'frock', 'tricorn', 'musket', 'long', 'facing cross knapsack');
row('ranger', 2, 'frock', 'slouch', 'longrifle', 'long', 'cape horn', {
  coat: [1, '#9a9a88', 5],
  sleeve: [1, '#9a9a88', 5],
  hose: [0, '#7a6244', 5],
  cuff: [0, LEA, 5],
  trim: [0, LEA, 5],
  belt: [0, LEA2, 5],
});
row('grenadier', 2, 'frock', 'mitre', 'bomb', 'throw', 'facing cross bombbag', { big: 1.12, arm: 1.12 });
row('cuirassier', 2, 'frock', 'crested', 'sabre', 'rider', 'cuirass', { big: 1.08, bootTop: 0.215, glove: [0, BONE, 5], hem: 0.29 });
row('halberd', 2, 'frock', 'morion', 'halberd', 'pole', 'cuirass sash2', { hose: [2, W, 6], bootTop: 0.12, hem: 0.29, loose: 0.012 });
row('heavymusket', 2, 'frock', 'cavalier', 'heavymusket', 'long', 'cuirass bottles', { hose: [0, '#6b5a40', 6], big: 1.07, loose: 0.01, hem: 0.28 });
row('dragoon', 2, 'frock', 'crested2', 'carbine', 'horsegun', 'facing cross', { bootTop: 0.215, hem: 0.28 });
row('outrider', 2, 'frock', 'furcap', 'carbine', 'horsegun', 'cloak roll', {
  coat: [0, '#8a7350', 6],
  sleeve: [1, W, 6],
  cuff: [0, LEA, 5],
  bootTop: 0.215,
  hem: 0.29,
});
row('miner', 2, 'frock', 'softcap', 'pick', 'tool', 'apron keg', {
  coat: [0, '#8b7a5c', 6],
  hose: [0, '#5c4d38', 6],
  cuff: [0, LEA, 5],
  trim: null,
  bootTop: 0.12,
});
row('gunner2', 2, 'frock', 'bicorne', 'rammer', 'pole', 'facing', { coat: [1, '#8f8f8f', 6], sleeve: [0, BONE, 3], cuff: null });
// steam: dark trousers, short coats, breech loaders
row('rifle', 3, 'tunic', 'kepi', 'breech', 'long', 'facing2 roll pouches', { hose: [2, '#8c8c8c', 6] });
row('sharpshooter', 3, 'tunic', 'slouch2', 'scoped', 'long', 'cape bandolier', { coat: [1, '#8d9084', 6], sleeve: [1, '#8d9084', 6], cuff: null });
row('stormgren', 3, 'tunic', 'spiked', 'stickbomb', 'throw', 'cuirass2 bombbag', { big: 1.1, arm: 1.1, bootTop: 0.19 });
row('lancer', 3, 'tunic', 'czapka', 'lance', 'knight', 'plastron cross', { bootTop: 0.2 });
row('gunner3', 3, 'tunic', 'pillbox', 'rammer', 'pole', 'cross', { sleeve: [0, BONE, 3], cuff: null });
row('wallrifle', 3, 'tunic', 'pith', 'wallrifle', 'long', 'apron pouches', { big: 1.08 });
row('hussar', 3, 'tunic', 'busby', 'carbine', 'horsegun', 'braids pelisse', { bootTop: 0.2 });
row('courier', 3, 'tunic', 'flyer', 'pistol', 'pistol', 'scarf glassbag', {
  coat: [0, '#7a5230', 5],
  sleeve: [0, '#7a5230', 5],
  cuff: [0, '#d8c9a4', 10],
  hem: 0.27,
  bootTop: 0.2,
});
row('pioneer', 3, 'tunic', 'kepi', 'felling', 'throwtool', 'apron2 satchel shovel', { beard: 1, sleeve: [0, BONE, 3], cuff: null });
// engines: steel helmets, webbing, side colour on helmet and sleeves
row('infantry', 4, 'field', 'steelhat', 'boltrifle', 'long', 'webbing pack4 patch');
row('machinegun', 4, 'field', 'steelhat', 'mg', 'hip', 'belts pack4 patch', { big: 1.07 });
row('raidtroop', 4, 'field', 'gasmask', 'flamer', 'hip', 'webbing tanks patch', { big: 1.08, bootTop: 0.19, coat: [0, '#cbbd96', 6] });
row('rocketman', 4, 'field', 'steelhat', 'bazooka', 'shoulder', 'webbing rockets patch');
row('pathfinder', 4, 'field', 'beret', 'smg', 'short', 'smock glasses', { coat: [0, '#6e6b4b', 6] });
row('combateng', 4, 'field', 'steelhat', 'shovel', 'throwtool', 'webbing satchel cutters patch', { coat: [0, '#6b6249', 6] });
row('crew4', 4, 'field', 'padded', 'shell', 'crew', 'patch', { coat: [1, '#8d8a80', 5], sleeve: [1, '#8d8a80', 5], hem: 0.36 });
// circuits: vests, round helmets, pouches, optics
row('mechrifle', 5, 'combat', 'ballistic', 'assault', 'short', 'vest kneepads pack5 patch');
row('marksman', 5, 'combat', 'ghillie', 'sniper', 'long', 'vest netting', { coat: [1, '#7d8064', 7], sleeve: [1, '#7d8064', 7] });
row('paratroop', 5, 'combat', 'beret2', 'smg5', 'short', 'vest harness kneepads', { big: 1.08, arm: 1.12 });
row('guidedteam', 5, 'combat', 'ballistic', 'guided', 'shoulder', 'vest tube5 patch');
row('recon', 5, 'combat', 'capset', 'assault', 'short', 'vest2 radio');
row('bridger', 5, 'combat', 'hardhat', 'shovel', 'throwtool', 'hivis satchel kneepads');
row('crew5', 5, 'combat', 'headset', 'tablet', 'crew', 'vest2 patch');
// coils: frames of steel round the limbs, closed helmets
row('exo', 6, 'suit', 'visor', 'coil', 'short', 'plates frame spine', { big: 1.12 });
row('raillance', 6, 'suit', 'visor1', 'rail', 'long', 'plates cape6 cell', { big: 1.02 });
row('swarmteam', 6, 'suit', 'visor', 'swarm', 'shoulder', 'plates hive');
row('dronehand', 6, 'suit', 'goggles', 'tablet', 'pistol', 'plates2 drone');
row('crew6', 6, 'suit', 'headset', 'tablet', 'crew', 'plates2');
row('breachbot', 6, 'bot', 'botheavy', 'torch6', 'hip', 'botplates botshield', { big: 1.24, arm: 1.3, leg: 1.3 });
row('builderbot', 6, 'bot', 'botlamp', 'cutter', 'throwtool', 'botplates crane', { big: 1.12 });
row('sentrybot', 6, 'bot', 'boteye', 'coil', 'short', 'botplates spine');
// stars: white suits, bright visors, light in the weapons
row('voidmarine', 7, 'void', 'dome', 'beam', 'short', 'plates7 air');
row('beamrifle', 7, 'void', 'dome1', 'longbeam', 'long', 'plates7 cape6', { big: 1.02 });
row('droptroop', 7, 'void', 'domeheavy', 'plasma', 'hip', 'plates7h jets', { big: 1.2, arm: 1.3 });
row('plasmateam', 7, 'void', 'dome', 'orb', 'shoulder', 'plates7 air');
row('ghost', 7, 'suit', 'shade', 'pistol7', 'pistol', 'cloak7 probe', {
  coat: [0, '#2a2f38', 3],
  sleeve: [0, '#2a2f38', 3],
  hose: [0, '#2a2f38', 3],
});
row('nanite', 7, 'void', 'dome', 'emitter', 'throwtool', 'plates7 vat');
row('crew7', 7, 'void', 'bubble', 'tablet', 'crew', 'plates2');
// men who serve a gun or drive: the machine itself is drawn by others
const CREWS = {
  gunner2: 'cannon bombard hillcannon clockcannon',
  gunner3: 'gatling howitzer siegemortar rocketcart twingatling',
  crew4: 'tank antitank armcar heavygun railwaygun flak ironcolt breaker flametank quickgun',
  crew5: 'maintank tankhunter buggy launcher bunkerbuster skymissile dustrunner cragtank anviltank ashlauncher twinlauncher',
  crew6: 'strider coilcrawler hoverbike longgun drill laserguard galebike stonedrill hammerstrider',
  crew7: 'titan lancecrawler skiff starmortar gravram domeguard cometskiff bastionwalker oldtitan sunfall lancedrone',
};
// the special men: whose clothes they wear, and whose own part they add
const KITS = {
  horse: 'thunderhorse:cuirassier longlancer:lancer ironcolt dustrunner galebike cometskiff windrider:rider',
  stone: 'hillcannon tunneller:pioneer bunkerguard:infantry cragtank stonedrill bastionwalker gateward:spear',
  sea: 'boarder:grenadier marine:rifle shoreraider:raidtroop wavetrooper:paratroop tideexo:exo surfdropper:droptroop deckaxe:swords',
  wild: 'mossranger:ranger fenshot:sharpshooter bograider:raidtroop leafmark:marksman mistrifle:raillance ghosthunter:plasmateam reedbow:archer',
  iron: 'blackrider:cuirassier steelguard:stormgren breaker anviltank hammerstrider oldtitan mailbrother:swords',
  fire: 'firegrenadier:grenadier rocketcart flametank ashlauncher emberswarm:swarmteam sunfall torchrider:rider',
  craft: 'clockcannon twingatling quickgun twinlauncher sentrybot:sentrybot lancedrone greatbow:crossbow',
  vow: 'bannerhalberd:halberd oathrifle:rifle lanternman:infantry vowtrooper:paratroop choirexo:exo starwarden:voidmarine bellspear:spear',
};
// small differences of special men beside the own part
const EXTRA = {
  lanternman: ['lantern'],
  bannerhalberd: ['pennon'],
  boarder: ['hatchet'],
  tunneller: ['headlamp'],
  bellspear: ['bell'],
};
for (const c in CREWS) for (const k of CREWS[c].split(' ')) L[k] = { ...L[c] };
const OLD = {}; // special men of the first age: the old man and the own part
for (const kit in KITS)
  for (const s of KITS[kit].split(' ')) {
    const [k, like = k] = s.split(':');
    if (L[like]) L[k] = { ...L[like], kit, extra: EXTRA[k] };
    else OLD[k] = { like, kit, extra: EXTRA[k] };
  }
export const LOOKS = L,
  FIRST = OLD;
export const later = (kind) => L[kind] !== undefined || OLD[kind] !== undefined;
export const MOVES = {};
for (const k in OLD) MOVES[k] = OLD[k].like;
for (const k in L) MOVES[k] = { rider: 'rider', knight: 'knight', pole: 'armoured', tool: 'crew', crew: 'mason' }[L[k].hold] || '';
// whose moves he shares; '' for those with a hold of their own
export const as = (kind) => MOVES[kind] || kind;
export const shoots = (kind) => HOLD[L[kind]?.hold] !== undefined;
// kinds in the saddle (from age 4 on they sit in machines)
export const MOUNTED = [...Object.keys(L).filter((k) => L[k].age < 4 && /^(rider|knight|horsegun)$/.test(L[k].hold)), 'windrider', 'torchrider'];
export const SHIELDED = Object.keys(OLD).filter((k) => /^(spear|swords|rider)$/.test(OLD[k].like));
export const LONGARMS = [...Object.keys(OLD).filter((k) => OLD[k].like === 'spear'), 'halberd', 'bannerhalberd'];
export const SIZES = {},
  WIDTHS = {};
{
  const big = {
      breachbot: [1.2, 1.14],
      builderbot: [1.1, 1.04],
      sentrybot: [1.12, 1.02],
      droptroop: [1.17, 1.12],
      surfdropper: [1.17, 1.12],
      grenadier: [1.09, 1.06],
      stormgren: [1.09, 1.06],
      machinegun: [1.07, 1.08],
      raidtroop: [1.08, 1.08],
      cuirassier: [1.08, 1.06],
      ranger: [1.02, 0.97],
      sharpshooter: [1.02, 0.97],
      ghost: [1.02, 0.94],
    },
    of = { boarder: 'grenadier', firegrenadier: 'grenadier', steelguard: 'stormgren', shoreraider: 'raidtroop', bograider: 'raidtroop' },
    age = [0, 1, 1.05, 1.05, 1.05, 1.07, 1.12, 1.1];
  for (const k in L) {
    const b = big[k] || big[of[k]];
    SIZES[k] = b ? b[0] : age[L[k].age];
    WIDTHS[k] = b ? b[1] : [0, 1, 1.02, 1.02, 1.05, 1.08, 1.06, 1.08][L[k].age];
  }
}

// ---- hats. K: the helpers of folk_wear.js. Skull: brow .766, crown .80
const HEADW = { w: () => [1, 0, 0, 0] },
  FIXED = { w: () => [0, 0, 0, 0] };
let K = null;
const dome = (S, role, c, m, y, k, h) => {
  S.use(1, role, c, m);
  K.ring(S, [
    [y, 0.0445 * k, 0.0485 * k, 0.0565 * k],
    [y + h * 0.35, 0.0435 * k, 0.047 * k, 0.055 * k],
    [y + h * 0.7, 0.034 * k, 0.037 * k, 0.043 * k],
    [y + h * 0.92, 0.019 * k, 0.021 * k, 0.025 * k],
    [y + h, 0.0005],
  ]);
};
const band = (S, role, c, m, y, h, k = 1) => {
  if (!S.q) return;
  S.use(1, role, c, m);
  K.ring(S, [
    [y, 0.0452 * k, 0.0492 * k, 0.0572 * k],
    [y + h * 0.5, 0.0462 * k, 0.0502 * k, 0.0582 * k],
    [y + h, 0.0448 * k, 0.0486 * k, 0.0566 * k],
  ]);
};
// a peak over the eyes, or behind
const peak = (S, c, y, out, a = 1.05, back = 0, drop = 0.012) => {
  const n = [3, 5, 8, 10][S.q];
  S.use(1, 0, c, 5);
  S.grid(
    n,
    1,
    (i, j) => {
      const t = back * PI + ((i / n) * 2 - 1) * a,
        f = Math.max(0, Math.cos(t - back * PI) - Math.cos(a)) / (1 - Math.cos(a));
      return [Math.sin(t) * (0.0445 + j * out * f * 0.55), y - j * drop * f, -0.004 + Math.cos(t) * ((back ? 0.056 : 0.048) + j * out * f)];
    },
    { inside: true, flip: true, ...HEADW },
  );
};
// a brim turned up between its corners: 3 for the tricorn, 2 for the bicorne
const cocked = (S, corners, turn, r0, up) => {
  const n = [9, 15, 24, 30][S.q],
    f = (t) => Math.pow(0.5 + 0.5 * Math.cos(corners * (t - turn)), 1.5);
  const at = (i, j, d = 0) => {
    const t = (i / n) * 2 * PI,
      p = f(t),
      r = j ? r0 + (corners > 2 ? 0.036 : 0.05) * p + d : 0.043;
    return [Math.sin(t) * r, 0.772 + (j ? up * (1 - p) + 0.004 : 0), -0.004 + Math.cos(t) * (r + 0.006)];
  };
  S.use(1, 0, BLACK, 6);
  S.grid(n, 1, at, { close: true, inside: true, ...HEADW });
  if (S.q) {
    S.use(1, 2, W, 6);
    S.grid(
      n,
      1,
      (i, j) => {
        const p = at(i, 1, 0.001);
        return [p[0], p[1] + (j ? 0.003 : -0.006), p[2]];
      },
      { close: true, inside: true, ...HEADW },
    );
  }
  dome(S, 0, BLACK, 6, 0.77, 0.98, 0.042);
};
const face = (S, o = {}) => head(S, { face: 'm', k: 1.05, hair: 'short', under: 1, ...o, beard: o.beard ? [['full', 0]] : K.beards() });
// the helmet of a soldier of the engines: a bowl with a skirt that comes down behind
const helmet = (S, role, c, m, o = {}) => {
  const k = o.k || 1,
    dn = o.down ?? 0.014,
    fl = o.flare ?? 0.008;
  S.use(1, role, c, m);
  K.ring(
    S,
    [
      [0.762, 0.0465 * k + fl, 0.0515 * k + fl, 0.0595 * k + fl],
      [0.769, 0.0485 * k, 0.053 * k, 0.061 * k],
      [0.788, 0.0455 * k, 0.049 * k, 0.057 * k],
      [0.805, 0.035 * k, 0.038 * k, 0.044 * k],
      [0.815, 0.019 * k, 0.021 * k, 0.025 * k],
      [0.819, 0.0005],
    ],
    { lift: (t, y) => (y < 0.77 ? -dn * ss(0.35, -0.35, Math.cos(t)) : 0), ao: (x, y) => (y < 0.764 ? 0.7 : 1) },
  );
  if (S.q > 1) {
    S.use(1, 0, LEA2, 5);
    for (const s of [-1, 1])
      S.tube(
        [
          [s * 0.0455, 0.762, 0.004, 0.0018, 0.004],
          [s * 0.041, 0.715, 0.018, 0.0018, 0.004],
          [s * 0.014, 0.686, 0.034, 0.0018, 0.004],
        ],
        4,
        HEADW,
      );
  }
};
// a closed helmet with a window; glass: its colour, a: how far round it goes
const closed = (S, role, c, glass, o = {}) => {
  const k = o.k || 1;
  S.use(1, role, c, o.m ?? 9);
  K.ring(S, [
    [0.672, 0.036, 0.04, 0.042],
    [0.684, 0.046 * k, 0.053 * k, 0.053 * k],
    [0.72, 0.0525 * k, 0.062 * k, 0.062 * k],
    [0.76, 0.0525 * k, 0.061 * k, 0.063 * k],
    [0.795, 0.041 * k, 0.046 * k, 0.05 * k],
    [0.815, 0.022 * k, 0.024 * k, 0.027 * k],
    [0.821, 0.0005],
  ]);
  const y0 = o.y0 ?? 0.734,
    y1 = o.y1 ?? 0.764,
    a = o.a ?? 1.0;
  S.use(1, 0, glass, 0);
  S.loft(
    [
      [y0, 0.0535 * k, 0.063 * k, 0.06],
      [(y0 + y1) / 2, 0.0545 * k, 0.0645 * k, 0.06],
      [y1, 0.0535 * k, 0.062 * k, 0.06],
    ],
    [3, 5, 8, 10][S.q],
    { arc: [-a, a], more: 0, ...HEADW },
  );
  if (S.q)
    for (const s of [-1, 1])
      S.geo(part(cyl(0.012, 0.014, 0.014, S.q > 1 ? 10 : 6), GUNM + '|9', [s * 0.054 * k, 0.725, -0.006], [0, 0, H]), 1, 0, 0, HEADW);
};
const goggles = (S, y, z, glass) => {
  S.use(1, 0, LEA2, 5);
  K.ring(S, [
    [y - 0.005, 0.0462, 0.0502, 0.0582],
    [y + 0.005, 0.0462, 0.0502, 0.0582],
  ]);
  if (S.q)
    for (const s of [-1, 1]) {
      const n = S.q > 1 ? 10 : 6;
      S.geo(part(cyl(0.0135, 0.0145, 0.012, n), GUNM + '|9', [s * 0.0175, y, z], [H, 0, 0]), 1, 0, 0, HEADW);
      S.geo(part(cyl(0.0105, 0.0105, 0.003, n), glass + '|0', [s * 0.0175, y, z + 0.007], [H, 0, 0]), 1, 0, 0, HEADW);
    }
};
// the head of a robot: a block with one bright eye or a bar
const block = (S, w, h, d, eye, role = 1) => {
  const F = (g, r = 0) => S.geo(g, 1, r, 0, HEADW);
  F(part(cyl(0.02, 0.026, 0.05, S.q > 1 ? 10 : 5), GUNM + '|9', [0, 0.685, -0.002]));
  F(part(box(w, h, d), '#c4c4c4|9', [0, 0.705 + h / 2, 0.002]), role);
  F(part(box(w * 1.06, h * 0.3, d * 0.8), GUNM + '|9', [0, 0.705 + h * 0.52, 0.018]));
  if (eye === 'bar') F(part(box(w * 0.86, h * 0.13, 0.01), '#ffcf62|0', [0, 0.705 + h * 0.54, d / 2 + 0.008]));
  else F(part(cyl(h * 0.17, h * 0.17, 0.012, S.q > 1 ? 12 : 6), '#7fe3ff|0', [0, 0.705 + h * 0.54, d / 2 + 0.008], [H, 0, 0]));
};
const hatOf = {
  tricorn: (S) => (face(S, { hair: 'short', under: 1 }), queue(S), cocked(S, 3, 0, 0.053, 0.034)),
  bicorne: (S) => (face(S, { under: 1 }), cocked(S, 2, H, 0.05, 0.046)),
  slouch: (S) => (face(S), K.brimHat(S, 0, '#4d3b28', 5, 0.092, 0.768, 0.052, 1.08), feather(S, 2)),
  slouch2: (S) => (face(S), K.brimHat(S, 0, '#5b543f', 6, 0.088, 0.768, 0.056, 1.08), band(S, 2, W, 6, 0.777, 0.012, 1.01)),
  cavalier: (S) => (face(S, { beard: 0 }), K.brimHat(S, 0, '#2d2622', 6, 0.1, 0.768, 0.05, 1.08), K.plume(S, 2, W, {}, 1.0)),
  mitre: (S) => {
    face(S);
    S.use(1, 1, W, 6);
    K.ring(S, [
      [0.766, 0.0465, 0.052, 0.058],
      [0.8, 0.045, 0.049, 0.05],
      [0.85, 0.034, 0.036, 0.028, 0.004],
      [0.893, 0.014, 0.014, 0.011, 0.01],
      [0.9, 0.001, 0.001, 0.001, 0.012],
    ]);
    S.use(1, 0, BRASS, 9);
    S.loft(
      [
        [0.768, 0.048, 0.055, 0.05, 0, -0.003],
        [0.81, 0.043, 0.05, 0.05, 0, 0],
        [0.865, 0.02, 0.03, 0.03, 0, 0.007],
      ],
      [2, 4, 6, 8][S.q],
      { arc: [-0.8, 0.8], more: 0, ...HEADW },
    );
    S.geo(part(new THREE.SphereGeometry(0.011, S.q > 1 ? 8 : 4, S.q > 1 ? 6 : 3), W + '|6', [0, 0.905, 0.008]), 1, 2, 0, HEADW);
  },
  crested: (S) => {
    face(S);
    dome(S, 0, '#aab2b8', 9, 0.764, 1.05, 0.058);
    peak(S, '#8b9298', 0.768, 0.026);
    peak(S, '#8b9298', 0.768, 0.02, 1, 1, 0.022);
    K.crest(S, 2, W, 0, 0, [
      [0, 0.812, 0.03, 0.005],
      [0, 0.846, 0.012, 0.012],
      [0, 0.85, -0.02, 0.014],
      [0, 0.82, -0.058, 0.014],
      [0, 0.76, -0.08, 0.012],
      [0, 0.7, -0.085, 0.003],
    ]);
  },
  crested2: (S) => {
    face(S);
    dome(S, 0, BRASS, 9, 0.764, 1.05, 0.056);
    peak(S, BLACK, 0.768, 0.026);
    K.comb(S, 1, W);
  },
  morion: (S) => {
    face(S, { covered: 1 });
    S.use(1, 0, '#a9b2b8', 9);
    K.ring(S, [
      [0.766, 0.044, 0.048, 0.056],
      [0.757, 0.062, 0.082, 0.09],
      [0.761, 0.063, 0.083, 0.091],
      [0.772, 0.045, 0.049, 0.057],
      [0.805, 0.034, 0.04, 0.045],
      [0.832, 0.0005],
    ]);
    K.comb(S, 2, W);
  },
  furcap: (S) => (face(S), dome(S, 0, '#6b5236', 10, 0.756, 1.16, 0.062), band(S, 2, W, 6, 0.8, 0.01, 0.98)),
  softcap: (S) => (face(S, { beard: 1 }), dome(S, 0, '#5a4a38', 6, 0.762, 1.06, 0.056)),
  kepi: (S) => {
    face(S);
    S.use(1, 1, W, 6);
    K.ring(S, [
      [0.764, 0.0455, 0.0495, 0.0575],
      [0.785, 0.0445, 0.0475, 0.0555],
      [0.815, 0.04, 0.042, 0.048, 0.002],
      [0.82, 0.037, 0.039, 0.044, 0.003],
      [0.8195, 0.0005, 0.0005, 0.0005, 0.003],
    ]);
    band(S, 2, W, 6, 0.764, 0.015, 1.02);
    peak(S, BLACK, 0.767, 0.032);
  },
  pillbox: (S) => {
    face(S);
    S.use(1, 1, W, 6);
    K.ring(S, [
      [0.768, 0.045, 0.049, 0.057],
      [0.8, 0.045, 0.049, 0.057],
      [0.803, 0.0005],
    ]);
    band(S, 2, W, 6, 0.768, 0.013, 1.02);
  },
  spiked: (S) => {
    face(S);
    dome(S, 0, '#2d2f33', 9, 0.76, 1.06, 0.058);
    peak(S, '#2d2f33', 0.765, 0.026);
    peak(S, '#2d2f33', 0.765, 0.022, 1, 1, 0.02);
    S.geo(part(new THREE.ConeGeometry(0.0075, 0.05, S.q > 1 ? 8 : 4), BRASS + '|9', [0, 0.84, -0.004]), 1, 0, 0, HEADW);
    if (S.q) S.geo(part(cyl(0.013, 0.013, 0.005, 8), BRASS + '|9', [0, 0.785, 0.045], [H + 0.25, 0, 0]), 1, 0, 0, HEADW);
  },
  czapka: (S) => {
    face(S);
    dome(S, 0, BLACK, 5, 0.762, 1.03, 0.046);
    peak(S, BLACK, 0.767, 0.026);
    S.geo(part(new THREE.CylinderGeometry(0.057, 0.034, 0.056, 4), W + '|6', [0, 0.822, -0.004], [0, 0, 0]), 1, 1, 0, HEADW);
    S.geo(part(new THREE.CylinderGeometry(0.058, 0.058, 0.006, 4), W + '|6', [0, 0.853, -0.004]), 1, 2, 0, HEADW);
    feather(S, 2, 0.03);
  },
  pith: (S) => {
    face(S);
    K.brimHat(S, 0, '#d9cfae', 3, 0.076, 0.764, 0.066, 1.1);
    band(S, 2, W, 6, 0.775, 0.012, 1.06);
  },
  busby: (S) => {
    face(S);
    S.use(1, 0, '#2c211b', 10);
    K.ring(S, [
      [0.762, 0.047, 0.051, 0.058],
      [0.79, 0.052, 0.056, 0.062],
      [0.84, 0.051, 0.054, 0.06],
      [0.856, 0.036, 0.038, 0.042],
      [0.858, 0.0005],
    ]);
    S.geo(part(cyl(0.004, 0.011, 0.07, S.q > 1 ? 7 : 4), W + '|6', [0.02, 0.885, 0.03]), 1, 2, 0, HEADW);
    if (S.q) S.geo(part(new THREE.ConeGeometry(0.02, 0.08, 5), W + '|6', [-0.056, 0.82, -0.004], [PI, 0, -0.2], [0.5, 1, 1]), 1, 1, 0, HEADW);
  },
  flyer: (S) => {
    face(S);
    S.use(1, 0, '#5a3820', 5);
    shell(S, { h0: 0.05, off: 0.0085, open: K.win(-0.3, 0.72, 1.0), inside: true });
    goggles(S, 0.782, 0.05, '#ffd98a');
  },
  steelhat: (S) => (face(S), helmet(S, 1, '#9d9b90', 9), S.q && band(S, 2, W, 6, 0.774, 0.009, 1.07)),
  gasmask: (S) => {
    face(S, { covered: 1 });
    helmet(S, 1, '#9d9b90', 9);
    S.use(1, 0, '#4a4337', 5);
    S.loft(
      [
        [0.688, 0.028, 0.038, 0.03, 0, -0.002],
        [0.715, 0.04, 0.052, 0.03, 0, -0.002],
        [0.762, 0.045, 0.053, 0.03, 0, -0.003],
      ],
      [3, 6, 9, 12][S.q],
      { arc: [-1.35, 1.35], more: 0, ...HEADW },
    );
    const n = S.q > 1 ? 10 : 5;
    S.geo(part(cyl(0.017, 0.017, 0.03, n), '#3a3d38|9', [0, 0.703, 0.06], [H + 0.35, 0, 0]), 1, 0, 0, HEADW);
    if (S.q)
      for (const s of [-1, 1]) S.geo(part(cyl(0.0125, 0.0125, 0.006, n), '#ffc56a|0', [s * 0.0185, 0.742, 0.05], [H, 0, -s * 0.25]), 1, 0, 0, HEADW);
  },
  beret: (S) => beret(S, 1),
  beret2: (S) => beret(S, 2),
  padded: (S) => {
    face(S);
    S.use(1, 0, '#4b3524', 5);
    shell(S, { h0: 0.1, off: 0.011, open: K.win(-0.3, 0.74, 1.0), inside: true });
    goggles(S, 0.786, 0.052, '#d7e2e4');
  },
  ballistic: (S) => {
    face(S);
    helmet(S, 1, '#8f8f7e', 3, { k: 1.06, down: 0.024, flare: 0.001 });
    band(S, 2, W, 3, 0.772, 0.008, 1.12);
    if (S.q) S.geo(part(box(0.018, 0.016, 0.014), GUNM + '|9', [0, 0.79, 0.053]), 1, 0, 0, HEADW);
  },
  ghillie: (S) => {
    face(S);
    K.hoodUp(S, 0, 1, '#777a5a', 7, 0.6);
    tufts(S);
  },
  capset: (S) => {
    face(S);
    dome(S, 1, '#8f8f7e', 3, 0.766, 1.03, 0.046);
    peak(S, '#4d4c3b', 0.77, 0.036);
    phones(S);
  },
  headset: (S) => (face(S), dome(S, 1, '#8f8f88', 3, 0.768, 1.02, 0.044), phones(S)),
  hardhat: (S) => {
    face(S);
    dome(S, 0, '#e0a92c', 0, 0.764, 1.07, 0.06);
    peak(S, '#e0a92c', 0.767, 0.026);
    band(S, 1, W, 3, 0.768, 0.01, 1.08);
  },
  visor: (S) => closed(S, 1, '#c6c6c6', '#ffb545'),
  visor1: (S) => (closed(S, 1, '#c6c6c6', '#ff6d4a', { a: 0.42, y0: 0.732, y1: 0.772 }), K.hoodCape(S, 0, 1, '#a8a8a0', 3, 0.6, 0.95)),
  goggles: (S) => {
    face(S);
    dome(S, 1, '#9d9d98', 3, 0.768, 1.04, 0.046);
    goggles(S, 0.748, 0.05, '#7fe3ff');
    phones(S, 1);
  },
  botheavy: (S) => block(S, 0.085, 0.08, 0.085, 'bar'),
  botlamp: (S) => (block(S, 0.07, 0.075, 0.075, 'eye'), S.geo(part(box(0.05, 0.016, 0.03), '#ffe9a8|0', [0, 0.792, 0.02]), 1, 0, 0, HEADW)),
  boteye: (S) => block(S, 0.066, 0.092, 0.08, 'eye'),
  dome: (S) => closed(S, 0, '#e3e6e8', '#ffb23a', { k: 1.12, y0: 0.712, y1: 0.782, a: 1.15 }),
  dome1: (S) => (closed(S, 0, '#e3e6e8', '#59e0ff', { k: 1.06, y0: 0.735, y1: 0.77, a: 0.9 }), S.q && band(S, 1, W, 9, 0.782, 0.012, 1.02)),
  domeheavy: (S) => closed(S, 1, '#d0d0d0', '#ff8a3a', { k: 1.18, y0: 0.73, y1: 0.762, a: 1.25 }),
  bubble: (S) => closed(S, 1, '#d0d0d0', '#ffd27a', { k: 1.06, y0: 0.705, y1: 0.785, a: 1.2 }),
  shade: (S) => (closed(S, 0, '#20242c', '#8df0ff', { a: 0.75, y0: 0.744, y1: 0.756 }), K.hoodUp(S, 0, 1, '#c4c8d2', 3, 0.7)),
};
const queue = (S) => {
  if (!S.q) return;
  S.use(1, 0, '#e4ddcf', 2);
  S.tube(
    [
      [0, 0.735, -0.06, 0.009],
      [0, 0.69, -0.07, 0.008],
      [0, 0.65, -0.078, 0.004],
    ],
    5,
    { w: (x, y) => [ss(0.62, 0.7, y), 0, 0, 0] },
  );
};
const feather = (S, role, z = -0.01) =>
  K.crest(S, role, W, 0, 0, [
    [0.042, 0.785, z, 0.003],
    [0.05, 0.83, z - 0.02, 0.011, 0.003],
    [0.052, 0.87, z - 0.05, 0.011, 0.003],
    [0.05, 0.885, z - 0.085, 0.002],
  ]);
const beret = (S, role) => {
  face(S);
  S.use(1, role, W, 6);
  K.ring(
    S,
    [
      [0.77, 0.0445, 0.0485, 0.0565],
      [0.784, 0.053, 0.054, 0.062],
      [0.798, 0.049, 0.05, 0.06],
      [0.806, 0.0005],
    ],
    { lift: (t, y) => (y > 0.775 ? -0.016 * Math.sin(t) : 0) },
  );
  if (S.q) S.geo(part(cyl(0.008, 0.008, 0.004, 6), BRASS + '|9', [0.022, 0.785, 0.049], [H, 0, 0]), 1, 0, 0, HEADW);
};
const phones = (S, one) => {
  if (!S.q) return;
  for (const s of one ? [1] : [-1, 1])
    S.geo(part(cyl(0.017, 0.017, 0.014, S.q > 1 ? 10 : 6), GUNM + '|9', [s * 0.05, 0.74, -0.006], [0, 0, H]), 1, 0, 0, HEADW);
  if (S.q > 1)
    S.use(1, 0, GUNM, 9).tube(
      [
        [0.052, 0.733, 0, 0.002],
        [0.046, 0.71, 0.03, 0.002],
        [0.018, 0.7, 0.05, 0.003],
      ],
      4,
      HEADW,
    );
};
const tufts = (S, n = S.q > 1 ? 16 : S.q ? 9 : 4) => {
  for (let i = 0; i < n; i++) {
    const a = ((i * 0.618) % 1) * 2 * PI,
      r = 0.1 + 0.02 * (i % 3),
      y = 0.615 + 0.012 * (i % 4);
    S.geo(
      part(
        new THREE.ConeGeometry(0.02, 0.12, 3),
        ['#6d7038', '#8a8450', '#555c33'][i % 3] + '|7',
        [Math.sin(a) * r, y - 0.03, Math.cos(a) * r * 0.66],
        [PI - 0.35 * Math.cos(a), 0, 0.35 * Math.sin(a)],
        [1, 1, 0.5],
      ),
      14,
      0,
      0,
      FIXED,
    );
  }
};

// ---- things worn. B: the trunk they lie on
const put = (S, g, role = 0, limb = 14) => S.geo(g, limb, role, 0, FIXED);
const cross = (S, c, both = 1) => {
  K.strap(S, 0, c, 5, 1, { w: 0.0095, off: 0.009 });
  if (both) K.strap(S, 0, c, 5, -1, { w: 0.0095, off: 0.0115 });
};
// a plate on both shoulders that goes with the arm
const shoulders = (S, role, c, k, m = 9) => {
  for (const s of [-1, 1]) {
    S.use(s > 0 ? 2 : 3, role, c, m);
    cuff(
      S,
      0,
      s,
      [
        [0.575, 0.037 * k],
        [0.6, 0.041 * k],
        [0.635, 0.039 * k],
        [0.662, 0.024 * k],
        [0.67, 0.0005],
      ].filter((r, i) => S.q > 1 || i !== 1),
      { dx: 0 },
    );
  }
};
const breast = (S, B, role, c, m, y0 = 0.485, y1 = 0.63, off = 0.012) => {
  S.use(0, role, c, m);
  wrap(S, B, y0, y1, (t, y) => off * (0.6 + 0.4 * ss(y0, y0 + 0.05, y)), { rows: S.q > 1 ? 6 : S.q ? 3 : 1, taper: () => 1 });
};
const boxes = (S, list, limb = 0) => {
  for (const [x, y, z, a, b, c, col] of list) put(S, part(box(a, b, c), col, [x, y, z]), 0, limb);
};
// something that lies round a leg, d over the cloth however wide the trousers are
const HOSE = [
  [0.15, 0.025, 0.0245, 0.031],
  [0.195, 0.0235, 0.026, 0.025],
  [0.222, 0.024, 0.0275, 0.024],
  [0.262, 0.0285, 0.031, 0.029],
  [0.33, 0.0325, 0.034, 0.035],
  [0.405, 0.03, 0.032, 0.036],
];
const onLeg = (S, s, ys, d) =>
  cuff(
    S,
    1,
    s,
    ys.map((y, i) => {
      let k = 0;
      while (k < HOSE.length - 2 && HOSE[k + 1][0] < y) k++;
      const t = clamp((y - HOSE[k][0]) / (HOSE[k + 1][0] - HOSE[k][0]), 0, 1);
      return [y, ...[1, 2, 3].map((j) => mix(HOSE[k][j], HOSE[k + 1][j], t) * lg + (d[i] ?? d))];
    }),
  );
const pads = (S, c, thigh) => {
  if (S.q)
    for (const s of [-1, 1]) {
      S.use(s > 0 ? 4 : 5, 0, c, 5);
      onLeg(S, s, [0.193, 0.215, 0.24, 0.262], [0.003, 0.009, 0.009, 0.003]);
      if (thigh) S.geo(part(box(0.02, 0.06, 0.045), GUNM + '|9', [s * 0.088, 0.35, 0]), s > 0 ? 4 : 5, 0, 0, { w: () => [0, 1, 0, 0] });
    }
};
// a rod along each leg and arm: the frame that carries an exo soldier
const frame = (S, c) => {
  const w = S.q ? 0.012 : 0.018;
  for (const s of [-1, 1]) {
    const l = s > 0 ? 4 : 5,
      a = s > 0 ? 2 : 3;
    S.geo(part(box(w, 0.17, w * 1.5), c, [s * 0.083, 0.315, 0]), l, 0, 0, { w: () => [0, 1, 0, 0] });
    S.geo(part(box(w, 0.19, w * 1.5), c, [s * 0.079, 0.125, 0]), l, 0, 0, { w: () => [1, 1, 0, 0] });
    if (S.q) {
      const n = S.q > 1 ? 10 : 6;
      for (const [y, L1, W1] of [
        [0.222, l, [0.5, 1, 0, 0]],
        [0.4, 0, [0, 0, 0, 0]],
      ])
        S.geo(part(cyl(0.02, 0.02, 0.02, n), GUNM + '|9', [s * 0.088, y, 0], [0, 0, H]), L1, 0, 0, { w: () => W1 });
      S.geo(part(box(w, 0.11, w * 1.3), c, [s * 0.128, 0.565, -0.004]), a, 0, 0, { w: () => [0, 1, 0, 0] });
      S.geo(part(box(w, 0.1, w * 1.3), c, [s * 0.14, 0.445, 0]), a, 0, 0, { w: () => [1, 1, 0, 0] });
    }
  }
};
const cape = (S, role, c, m, len, o = {}) => K.cloak(S, role, c, m, len, { clasp: 0, ...o });
const bottle = (S, x, y, z, r, h, c, m = 9, tilt = 0) => put(S, part(cyl(r, r, h, S.q > 1 ? 10 : S.q ? 7 : 4), c + '|' + m, [x, y, z], [tilt, 0, 0]));
const wearOf = {
  // the turned back front of the coat, in the second colour: tells the side from the front
  facing: (S, B) => {
    S.use(0, 2, W, 6);
    wrap(S, B, 0.5, 0.65, 0.006, { arc: [-0.62, 0.62], taper: (y) => 0.55 + 0.45 * ss(0.5, 0.6, y) - 0.35 * ss(0.62, 0.655, y) });
    if (S.q) {
      S.use(0, 0, BONE, 3);
      wrap(S, B, 0.46, 0.61, 0.0085, { arc: [-0.22, 0.22] });
    }
    if (S.q > 1) buttons(S, 0.03);
  },
  facing2: (S, B) => {
    S.use(14, 2, W, 6);
    S.loft(
      [
        [0.655, 0.05, 0.043, 0.05],
        [0.682, 0.039, 0.036, 0.042],
      ],
      [5, 8, 12, 16][S.q],
      { ...FIXED, more: 0 },
    );
    if (S.q > 2) buttons(S, 0);
  },
  plastron: (S, B) => {
    S.use(0, 2, W, 6);
    wrap(S, B, 0.49, 0.645, 0.006, { arc: [-0.75, 0.75], taper: (y) => 0.6 + 0.4 * ss(0.5, 0.62, y) });
    if (S.q > 2) buttons(S, 0.035);
  },
  braids: (S, B) => {
    if (!S.q) return;
    S.use(0, 0, BRASS, 6);
    for (let i = 0; i < (S.q > 1 ? 6 : 4); i++) {
      const y = 0.51 + (0.12 * i) / (S.q > 1 ? 5 : 3);
      wrap(S, B, y - 0.004, y + 0.004, 0.0075, { arc: [-0.6, 0.6], rows: 1 });
    }
  },
  pelisse: (S) => {
    cape(S, 2, W, 6, 0.26, { wide: 1.12 });
    K.mantle(S, '#2c211b');
  },
  cross: (S) => (cross(S, BONE), S.q && put(S, part(box(0.06, 0.05, 0.03), BLACK + '|5', [-0.085, 0.41, -0.035]))),
  knapsack: (S) => {
    put(S, part(box(0.125, 0.115, 0.05), '#8a6f4c|10', [0, 0.565, -0.098]));
    put(S, part(cyl(0.024, 0.024, 0.15, S.q > 1 ? 10 : S.q ? 5 : 3), '#a9a08c|6', [0, 0.64, -0.098], [0, 0, H]));
  },
  roll: (S) => {
    // a blanket over one shoulder
    S.use(14, 0, '#8f8874', 6);
    const n = [5, 8, 16, 20][S.q],
      P = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 * PI,
        u = Math.cos(a);
      P.push([0.03 - 0.085 * u * -1 - 0.02, 0.56 + 0.105 * u, Math.sin(a) * 0.083, 0.02, 0.018]);
    }
    S.tube(P, S.q > 1 ? 7 : S.q ? 4 : 3, { ...FIXED, open: true });
  },
  cape: (S) => K.hoodCape(S, 0, 1, '#b8b8a8', 6, 0.57, 1.02),
  cape6: (S) => cape(S, 1, '#b8b8b4', 3, 0.3),
  cloak: (S) => cape(S, 1, W, 6, 0.36),
  cloak7: (S) => (cape(S, 1, '#d0d4de', 3, 0.5, { wide: 1.1 }), K.scarf(S, 2)),
  smock: (S, B) => (K.scarf(S, 2), K.strap(S, 0, WEB, 5, 1), tufts(S, S.q > 1 ? 6 : S.q ? 4 : 0)),
  horn: (S) => {
    K.strap(S, 0, LEA, 5, -1);
    if (S.q) put(S, part(new THREE.TorusGeometry(0.036, 0.011, S.q > 1 ? 5 : 3, S.q > 1 ? 9 : 5, PI * 1.1), '#e4d3ae|0', [-0.095, 0.44, 0.04], [0, 0.6, -0.4]));
    if (S.q) boxes(S, [[0.1, 0.42, 0.01, 0.03, 0.07, 0.06, LEA + '|5']], 14);
  },
  bombbag: (S) => {
    K.strap(S, 0, LEA, 5, 1, { w: 0.016 });
    put(S, part(box(0.05, 0.085, 0.09), LEA + '|5', [-0.108, 0.42, 0.0]));
  },
  bottles: (S) => {
    K.strap(S, 0, LEA, 5, 1, { w: 0.016, off: 0.012 });
    for (let i = 0; i < (S.q > 1 ? 6 : S.q ? 4 : 2); i++) {
      const u = i / (S.q > 1 ? 5 : S.q ? 3 : 1);
      bottle(S, mix(-0.05, 0.062, u), mix(0.615, 0.49, u), 0.09, 0.0085, 0.034, '#8c5a30', 1);
    }
  },
  bandolier: (S) => {
    K.strap(S, 0, LEA, 5, 1, { w: 0.02, off: 0.003 });
    if (S.q > 1) for (let i = 0; i < 8; i++) bottle(S, mix(-0.045, 0.062, i / 7), mix(0.625, 0.495, i / 7), 0.078, 0.004, 0.026, BRASS);
  },
  cuirass: (S, B) => (K.plate(S, B, '#a9b2b8', { tassets: 0 }), K.scarf(S, 2)),
  cuirass2: (S, B) => (K.plate(S, B, '#565c63', { tassets: 0 }), S.q && shoulders(S, 0, '#565c63', 1.0), K.strap(S, 2, W, 6, -1, { w: 0.014, off: 0.012 })),
  sash2: (S) => sash(S, 2, W, 0.018),
  scarf: (S) => (K.scarf(S, 2), cape(S, 2, W, 6, 0.17, { wide: 0.45 })),
  apron: (S, B) => K.apron(S, B, 0, LEA, 5, { y0: 0.23, bib: 1 }),
  apron2: (S, B) => K.apron(S, B, 0, '#d8ccb0', 5, { y0: 0.21, bib: 1 }),
  keg: (S) => {
    put(S, part(cyl(0.042, 0.042, 0.15, S.q > 1 ? 12 : 6), '#80603a|1', [0, 0.57, -0.11], [0, 0, H]));
    if (S.q) for (const x of [-0.05, 0.05]) put(S, part(cyl(0.0445, 0.0445, 0.012, S.q > 1 ? 12 : 6), GUNM + '|9', [x, 0.57, -0.11], [0, 0, H]));
  },
  pouches: (S) =>
    S.q &&
    boxes(
      S,
      [-1, 1].map((s) => [s * 0.042, 0.468, 0.076, 0.042, 0.036, 0.024, BLACK + '|5']),
    ),
  glassbag: (S) => {
    K.strap(S, 0, LEA2, 5, 1);
    put(S, part(cyl(0.014, 0.018, 0.1, S.q > 1 ? 8 : 5), BRASS + '|9', [0.105, 0.44, 0.02], [0.2, 0, 0.1]));
  },
  satchel: (S) => {
    K.strap(S, 0, WEB, 5, -1, { w: 0.013 });
    put(S, part(box(0.05, 0.08, 0.1), '#7c7050|5', [-0.115, 0.42, -0.02]));
  },
  shovel: (S) =>
    S.q && (bottle(S, 0.03, 0.57, -0.085, 0.007, 0.26, WALNUT, 1), boxes(S, [[0.03, 0.71, -0.085, 0.06, 0.08, 0.008, STEEL + '|9']], 14)),
  cutters: (S) => S.q && (bottle(S, 0.05, 0.55, -0.088, 0.006, 0.2, '#a33a22', 0), bottle(S, 0.03, 0.55, -0.088, 0.006, 0.2, '#a33a22', 0)),
  webbing: (S) => {
    K.strap(S, 0, WEB, 5, 1, { w: 0.01 });
    K.strap(S, 0, WEB, 5, -1, { w: 0.01, off: 0.002 });
    if (S.q)
      boxes(
        S,
        [-0.062, -0.03, 0.03, 0.062].map((x) => [x, 0.468, Math.abs(x) > 0.05 ? 0.062 : 0.074, 0.027, 0.034, 0.024, WEB + '|5']),
      );
  },
  belts: (S) => {
    // cartridge belts over both shoulders
    for (const s of [1, -1]) K.strap(S, 0, BRASS, 9, s, { w: 0.017, off: s > 0 ? 0.003 : 0.006 });
    if (S.q) boxes(S, [[0.105, 0.44, 0.02, 0.05, 0.065, 0.075, '#5b6048|9']], 14);
  },
  pack4: (S) => {
    put(S, part(box(0.12, 0.13, 0.055), '#6f6749|5', [0, 0.56, -0.1]));
    if (S.q) put(S, part(cyl(0.02, 0.02, 0.15, S.q > 1 ? 8 : 5), '#8b8468|6', [0, 0.636, -0.1], [0, 0, H]));
    if (S.q > 1) bottle(S, 0.075, 0.44, -0.055, 0.024, 0.07, '#5b6048');
  },
  // the side's second colour on both upper arms
  patch: (S) => {
    for (const s of [-1, 1]) {
      S.use(s > 0 ? 2 : 3, 2, W, 6);
      cuff(S, 0, s, [
        [0.553, 0.0285, 0.032, 0.031],
        [0.592, 0.0305, 0.034, 0.033],
      ]);
    }
  },
  tanks: (S) => {
    for (const s of [-1, 1]) {
      put(S, part(cyl(0.034, 0.034, 0.19, S.q > 1 ? 12 : S.q ? 7 : 4), '#b4b8b0|9', [s * 0.037, 0.565, -0.112]));
      if (S.q) put(S, part(new THREE.SphereGeometry(0.034, S.q > 1 ? 10 : 6, 4), '#b4b8b0|9', [s * 0.037, 0.66, -0.112], [0, 0, 0], [1, 0.6, 1]));
    }
    if (S.q > 1) {
      S.use(14, 0, BLACK, 5);
      S.tube(
        [
          [-0.05, 0.47, -0.12, 0.008],
          [-0.11, 0.43, -0.06, 0.008],
          [-0.115, 0.43, 0.02, 0.008],
        ],
        6,
        FIXED,
      );
    }
  },
  rockets: (S) => {
    put(S, part(box(0.11, 0.15, 0.05), '#6f6749|5', [0, 0.55, -0.1]));
    for (const x of S.q ? [-0.033, 0, 0.033] : [0]) put(S, part(new THREE.ConeGeometry(0.015, 0.07, S.q > 1 ? 8 : 4), '#b7b08c|9', [x, 0.655, -0.1]));
  },
  glasses: (S) => S.q && boxes(S, [[0, 0.55, 0.082, 0.05, 0.034, 0.026, BLACK + '|5']]),
  vest: (S, B) => vest(S, B, '#4c4938'),
  vest2: (S, B) => {
    vest(S, B, '#4c4938');
    K.scarf(S, 2, '#d8d8d8');
  },
  hivis: (S, B) => {
    breast(S, B, 0, '#e08a22', 3, 0.47, 0.64, 0.01);
    if (S.q)
      for (const y of [0.51, 0.575]) {
        S.use(0, 0, '#e9e6cf', 0);
        wrap(S, B, y - 0.007, y + 0.007, 0.0135, { rows: 1 });
      }
  },
  kneepads: (S) => pads(S, '#35342e'),
  pack5: (S) => {
    put(S, part(box(0.13, 0.17, 0.065), '#5c5a42|5', [0, 0.565, -0.108]));
    if (S.q) boxes(S, [[0, 0.52, -0.148, 0.1, 0.07, 0.03, '#4c4938|5']], 14);
    if (S.q > 1) bottle(S, 0.055, 0.72, -0.11, 0.002, 0.16, BLACK, 0);
  },
  netting: (S) => (tufts(S, S.q > 1 ? 26 : S.q ? 14 : 6), cape(S, 1, '#7d8064', 7, 0.3)),
  harness: (S) => {
    put(S, part(box(0.135, 0.13, 0.075), '#a89f7c|5', [0, 0.59, -0.112]));
    for (const s of [1, -1]) K.strap(S, 2, '#e8e8e8', 5, s, { w: 0.012, off: 0.013 });
    boxes(S, [[0, 0.44, 0.088, 0.11, 0.055, 0.04, '#6b674c|5']]);
  },
  tube5: (S) => {
    put(S, part(cyl(0.032, 0.032, 0.36, S.q > 1 ? 12 : S.q ? 7 : 4), '#6a6d52|9', [0.02, 0.6, -0.115], [0, 0, 0.5]));
    if (S.q)
      for (const k of [-1, 1])
        put(S, part(cyl(0.036, 0.036, 0.03, S.q > 1 ? 12 : 7), BLACK + '|9', [0.02 - k * 0.082, 0.6 + k * 0.15, -0.115], [0, 0, 0.5]));
  },
  radio: (S) => {
    put(S, part(box(0.11, 0.13, 0.055), '#4c4f3c|9', [0, 0.575, -0.102]));
    put(S, part(cyl(0.002, 0.004, 0.42, 4), BLACK + '|0', [0.045, 0.85, -0.11], [-0.08, 0, -0.06]));
  },
  plates: (S, B) => {
    breast(S, B, 1, '#d2d2d2', 9, 0.5, 0.635, 0.017);
    shoulders(S, 1, '#d2d2d2', 1.12);
    if (S.q) {
      S.use(0, 2, W, 9);
      wrap(S, B, 0.565, 0.585, 0.0205, { arc: [-0.5, 0.5], rows: 1 });
      pads(S, '#33363b');
    }
  },
  plates2: (S, B) => (breast(S, B, 1, '#d2d2d2', 9, 0.51, 0.63, 0.012), K.scarf(S, 2)),
  frame: (S) => frame(S, '#a7adb3|9'),
  spine: (S) => {
    put(S, part(box(0.1, 0.16, 0.05), '#3b3f45|9', [0, 0.565, -0.095]));
    put(S, part(box(0.02, 0.12, 0.012), '#ffb545|0', [0, 0.565, -0.124]));
  },
  cell: (S) => {
    put(S, part(cyl(0.035, 0.035, 0.14, S.q > 1 ? 12 : 6), '#3b3f45|9', [0, 0.57, -0.1]));
    put(S, part(cyl(0.0365, 0.0365, 0.03, S.q > 1 ? 12 : 6), '#ff6d4a|0', [0, 0.57, -0.1]));
  },
  hive: (S) => {
    // a box of small tubes over the shoulders
    put(S, part(box(0.17, 0.12, 0.09), '#4a4e55|9', [0, 0.655, -0.115], [-0.35, 0, 0]));
    const n = S.q ? 3 : 1;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < (S.q > 1 ? 2 : 1); j++)
        put(
          S,
          part(
            cyl(0.017, 0.017, 0.02, S.q > 1 ? 9 : 5),
            '#ff9a3d|0',
            [(i - (n - 1) / 2) * 0.052, 0.725 - 0.012 * j, -0.12 + 0.036 * j - 0.02],
            [-0.35, 0, 0],
          ),
        );
  },
  drone: (S) => {
    put(S, part(box(0.1, 0.12, 0.05), '#3b3f45|9', [0, 0.57, -0.095]));
    const y = 0.9,
      z = -0.13;
    put(S, part(cyl(0.004, 0.004, 0.26, 4), GUNM + '|9', [0, 0.76, z + 0.02]));
    put(S, part(box(0.06, 0.022, 0.06), W + '|9', [0, y, z]), 1);
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      put(S, part(cyl(0.032, 0.032, 0.006, S.q > 1 ? 10 : S.q ? 6 : 4), GUNM + '|9', [a * 0.055, y + 0.012, z + b * 0.05]));
  },
  botplates: (S, B) => {
    breast(S, B, 1, '#d6d6d6', 9, 0.5, 0.64, 0.02);
    shoulders(S, 1, '#d6d6d6', 1.2);
    for (const s of [-1, 1])
      if (S.q) {
        S.use(s > 0 ? 4 : 5, 1, '#c8c8c8', 9);
        cuff(S, 1, s, [
          [0.06, 0.03, 0.035, 0.034],
          [0.17, 0.035, 0.038, 0.04],
        ]);
        cuff(S, 1, s, [
          [0.27, 0.036, 0.04, 0.038],
          [0.36, 0.04, 0.044, 0.042],
        ]);
        for (const y of [0.222, 0.39])
          S.geo(part(cyl(0.026, 0.026, 0.075, S.q > 1 ? 10 : 6), GUNM + '|9', [s * 0.045, y, 0], [0, 0, H]), s > 0 ? 4 : 5, 0, 0, {
            w: () => (y < 0.3 ? [0.5, 1, 0, 0] : [0, 1, 0, 0]),
          });
      }
    S.use(0, 2, W, 9);
    wrap(S, B, 0.565, 0.59, 0.0235, { arc: [-0.45, 0.45], rows: 1 });
  },
  botshield: (S) => {
    // a thick plate on the left arm
    S.geo(part(box(0.02, 0.24, 0.17), '#d6d6d6|9', [0.165, 0.45, 0.02]), 2, 1, 0, { w: () => [1, 1, 0, 0] });
    if (S.q) S.geo(part(box(0.006, 0.2, 0.03), W + '|9', [0.178, 0.45, 0.02]), 2, 2, 0, { w: () => [1, 1, 0, 0] });
  },
  crane: (S) => {
    put(S, part(box(0.12, 0.13, 0.07), '#e0a92c|9', [0, 0.57, -0.105]));
    put(S, part(box(0.022, 0.2, 0.026), '#e0a92c|9', [0.05, 0.74, -0.11], [0.1, 0, 0]));
    put(S, part(box(0.018, 0.022, 0.16), '#e0a92c|9', [0.05, 0.835, -0.05]));
  },
  plates7: (S, B) => space(S, B, 1.12),
  plates7h: (S, B) => (space(S, B, 1.38), pads(S, '#3a3f46', 1)),
  air: (S) => {
    put(S, part(box(0.14, 0.17, 0.07), '#d8d8d8|9', [0, 0.57, -0.112]), 1);
    if (S.q) for (const s of [-1, 1]) put(S, part(box(0.012, 0.11, 0.01), '#ffb23a|0', [s * 0.045, 0.575, -0.15]));
  },
  jets: (S) => {
    for (const s of [-1, 1]) {
      const n = S.q > 1 ? 12 : S.q ? 7 : 4;
      put(S, part(cyl(0.036, 0.048, 0.2, n), W + '|9', [s * 0.075, 0.59, -0.125], [0.1, 0, s * 0.12]), 1);
      put(S, part(cyl(0.03, 0.02, 0.04, n), '#ff8a3a|0', [s * 0.062, 0.475, -0.137], [0.1, 0, s * 0.12]));
    }
    put(S, part(box(0.1, 0.12, 0.05), '#3a3f46|9', [0, 0.59, -0.105]));
  },
  probe: (S) => {
    // a small eye that floats beside him
    const n = S.q > 1 ? 12 : S.q ? 7 : 4;
    put(S, part(new THREE.SphereGeometry(0.034, n, S.q > 1 ? 8 : 4), '#c9ced4|9', [0.2, 0.86, 0.02]), 0);
    put(S, part(cyl(0.017, 0.017, 0.01, n), '#8df0ff|0', [0.2, 0.86, 0.053], [H, 0, 0]));
  },
  vat: (S) => {
    const n = S.q > 1 ? 14 : S.q ? 8 : 5;
    put(S, part(cyl(0.056, 0.056, 0.15, n), '#6de0b0|0', [0, 0.59, -0.125]));
    for (const y of [0.505, 0.675]) put(S, part(cyl(0.062, 0.062, 0.03, n), '#3a3f46|9', [0, y, -0.125]));
  },
  // the little things of special men
  lantern: (S) => {
    put(S, part(cyl(0.022, 0.026, 0.055, S.q > 1 ? 8 : 4), '#ffd36a|0', [0.115, 0.42, 0.045]));
    put(S, part(cyl(0.028, 0.028, 0.012, S.q > 1 ? 8 : 4), BRASS + '|9', [0.115, 0.455, 0.045]));
    if (S.q) put(S, part(cyl(0.028, 0.028, 0.01, S.q > 1 ? 8 : 4), BRASS + '|9', [0.115, 0.388, 0.045]));
  },
  pennon: () => {},
  hatchet: () => {},
  headlamp: (S) => S.geo(part(cyl(0.014, 0.011, 0.02, S.q > 1 ? 9 : 5), '#ffe08a|0', [0, 0.795, 0.052], [H, 0, 0]), 1, 0, 0, HEADW),
  bell: (S) => {
    S.geo(part(cyl(0.014, 0.036, 0.055, S.q > 1 ? 10 : 5), BRASS + '|9', [RX, GY + 0.6, GZ + 0.03]), 11);
  },
};
const buttons = (S, x) => {
  for (let i = 0; i < 5; i++)
    for (const s of x ? [-1, 1] : [1])
      S.geo(
        part(cyl(0.0045, 0.0045, 0.004, 6), BRASS + '|9', [s * x, 0.515 + 0.025 * i, 0.069 + 0.0022 * i - 0.0007 * i * i], [H, 0, 0]),
        0,
        0,
        0,
        FIXED,
      );
};
const vest = (S, B, c) => {
  breast(S, B, 0, c, 5, 0.475, 0.63, 0.013);
  if (S.q)
    boxes(
      S,
      (S.q > 1 ? [-0.045, 0, 0.045] : [-0.03, 0.03]).map((x) => [x, 0.51, 0.09 - Math.abs(x) * 0.15, 0.034, 0.05, 0.026, '#5f5b45|5']),
    );
};
const space = (S, B, k) => {
  breast(S, B, 1, '#e2e2e2', 9, 0.51, 0.645, 0.019);
  shoulders(S, 1, '#e2e2e2', k);
  if (S.q) {
    S.use(0, 2, W, 9);
    wrap(S, B, 0.572, 0.59, 0.0225, { arc: [-0.55, 0.55], rows: 1 });
    put(S, part(box(0.034, 0.018, 0.01), '#7fe3ff|0', [0, 0.545, 0.092]), 0, 0);
    for (const s of [-1, 1]) {
      S.use(s > 0 ? 4 : 5, 1, '#e2e2e2', 9);
      onLeg(S, s, [0.262, 0.3, 0.345], [0.006, 0.006, 0.006]);
    }
  }
};
// a band from the right shoulder to the left hip, broad enough to be seen from afar
const sash = (S, role, c, w) => {
  if (S.q) {
    K.strap(S, role, c, 6, 1, { w, off: 0.013 });
    S.use(0, role, c, 6, { fold: 1 });
    S.grid(
      1,
      S.q > 1 ? 5 : 2,
      (i, j) => {
        const v = j / (S.q > 1 ? 5 : 2);
        return [0.098 + 0.006 * Math.sin(v * 5), 0.475 - 0.16 * v, 0.012 + (i ? 0.036 : -0.004) - 0.01 * v];
      },
      { inside: true, w: (x, y) => [ss(0.48, 0.3, y) * 0.5, 0, 0, 0] },
    );
    return;
  }
  S.use(14, role, c, 6);
  for (const f of [1, -1])
    S.grid(
      2,
      1,
      (i, j) => {
        const u = i / 2;
        return [mix(-0.075, 0.09, u) + (j ? 0.012 : -0.012), mix(0.655, 0.47, u) + (j ? w : -w), f * (0.079 + 0.012 * Math.sin(u * PI))];
      },
      { flip: f > 0, inside: true, ...FIXED },
    );
};

// ---- the own part of the men of each kingdom: worn over the clothes of any age (power.md 2.5)
const KIT = {
  horse: (S) => {
    // a long tail of horse hair from the top of the helmet
    S.use(1, 0, '#e8dcc0', 2);
    S.tube(
      [
        [0, 0.812, -0.012, 0.007],
        [0, 0.862, -0.03, 0.012],
        [0, 0.862, -0.07, 0.02],
        [0, 0.8, -0.115, 0.025],
        [0, 0.7, -0.13, 0.022],
        [0, 0.6, -0.125, 0.004],
      ],
      [4, 5, 7, 9][S.q],
      { w: (x, y) => [ss(0.56, 0.72, y), 0, 0, 0], up: [1, 0, 0] },
    );
    S.geo(part(cyl(0.012, 0.015, 0.024, S.q > 1 ? 8 : 4), BRASS + '|9', [0, 0.825, -0.012]), 1, 0, 0, HEADW);
  },
  stone: (S) => {
    // square slabs on the shoulders
    for (const s of [-1, 1]) {
      const l = s > 0 ? 2 : 3,
        o = { w: () => [0, 0.55, 0, 0] };
      S.geo(part(box(0.1, 0.026, 0.115), '#a39d92|9', [s * 0.118, 0.672, -0.002], [0, 0, s * -0.12]), l, 0, 0, o);
      S.geo(part(box(0.024, 0.09, 0.115), '#8f897e|9', [s * 0.16, 0.63, -0.002]), l, 0, 0, o);
      if (S.q > 1) for (const z of [-0.04, 0.036]) S.geo(part(cyl(0.007, 0.007, 0.008, 6), GUNM + '|9', [s * 0.174, 0.63, z], [0, 0, H]), l, 0, 0, o);
    }
  },
  sea: (S) => {
    cape(S, 0, '#2f78b0', 6, 0.2, { wide: 1.2 });
    S.use(14, 0, '#2f78b0', 6);
    S.loft(
      [
        [0.612, 0.128, 0.083, 0.084],
        [0.645, 0.098, 0.068, 0.072],
        [0.672, 0.046, 0.043, 0.05],
      ],
      [6, 10, 13, 18][S.q],
      { ...FIXED, more: 0 },
    );
    if (S.q) {
      S.use(14, 0, '#eef0ea', 6);
      S.loft(
        [
          [0.608, 0.13, 0.085, 0.086],
          [0.616, 0.127, 0.083, 0.084],
        ],
        [6, 10, 13, 18][S.q],
        { ...FIXED, more: 0 },
      );
    }
  },
  wild: (S) => {
    // a hood of reeds with loose ends
    S.use(1, 0, '#8d8a48', 14);
    shell(S, { h0: 0.28, off: (t, h) => 0.021 + 0.008 * ss(0.6, 0.2, h), open: K.win(-0.2, 0.74, 1.05), inside: true });
    const m = S.q > 1 ? 18 : S.q ? 11 : 6;
    for (let i = 0; i < m; i++) {
      const a = ((i + 0.5) / m) * 2 * PI,
        r = 0.108;
      put(
        S,
        part(
          new THREE.ConeGeometry(S.q > 1 ? 0.017 : 0.026, 0.15 + 0.04 * ((i * 0.618) % 1), 3),
          ['#a8955a', '#857f45', '#6d7038'][i % 3] + '|2',
          [Math.sin(a) * r, 0.59, Math.cos(a) * r * 0.7],
          [PI - 0.4 * Math.cos(a), 0, 0.4 * Math.sin(a)],
          [1, 1, 0.6],
        ),
      );
    }
    for (let i = 0; i < (S.q ? 4 : 2); i++)
      S.geo(
        part(cyl(0.003, 0.006, 0.17, 4), '#9a9a4c|2', [0.03 - 0.02 * i, 0.87 - 0.012 * i, -0.03 - 0.006 * i], [-0.35 - 0.1 * i, 0, 0.35 - 0.24 * i]),
        1,
        0,
        0,
        HEADW,
      );
  },
  fire: (S) => {
    // a pot of embers on the belt
    const n = S.q > 1 ? 12 : S.q ? 7 : 4;
    put(S, part(cyl(0.036, 0.026, 0.07, n), '#2b2021|9', [0.118, 0.435, 0.03]));
    put(S, part(cyl(0.033, 0.036, 0.022, n), '#ff7a1e|0', [0.118, 0.478, 0.03]));
    put(S, part(new THREE.ConeGeometry(0.024, 0.05, n), '#ffc545|0', [0.118, 0.508, 0.03]));
    if (S.q) put(S, part(cyl(0.0385, 0.0375, 0.012, n), '#ff7a1e|0', [0.118, 0.43, 0.03]));
    K.strap(S, 0, '#6b2c18', 5, 1, { w: 0.014, off: 0.014 });
  },
  craft: (S) => {
    // an eye of brass, and the band that holds it
    const n = S.q > 1 ? 14 : S.q ? 8 : 5,
      Z = 0.066;
    S.geo(part(cyl(0.017, 0.0195, 0.034, n), BRASS + '|9', [-0.0195, 0.748, Z - 0.004], [H, 0, 0]), 1, 0, 0, HEADW);
    S.geo(part(cyl(0.0125, 0.0125, 0.004, n), '#8ff0ff|0', [-0.0195, 0.748, Z + 0.0145], [H, 0, 0]), 1, 0, 0, HEADW);
    S.use(1, 0, BRASS, 9);
    K.ring(S, [
      [0.758, 0.0545, 0.06, 0.0665],
      [0.768, 0.0545, 0.06, 0.0665],
    ]);
  },
  iron: (S) => K.mantle(S, '#6f5f50'),
  vow: (S) => {
    sash(S, 0, '#f6ecd0', 0.021);
    if (S.q) put(S, part(cyl(0.017, 0.017, 0.006, S.q > 1 ? 10 : 6), BRASS + '|9', [0.004, 0.572, 0.094], [H, 0, 0]));
  },
};
export function ownPart(S, kit, B) {
  KIT[kit]?.(S, B);
}

// ---- weapons. They stand up along +y from the right hand; pointed ahead, +z is below. Sizes in men of .80; about half as thick again as real ones, or nobody would see them
// b butt, m muzzle, s end of the wood, c colour of the stock, r barrel, mag [y, length, lean], bay bayonet, scope
const gun = (S, o) => {
  const q = S.q,
    P = (y, z, rz, rx) => [RX, GY + y, GZ + z, rz, rx],
    n = q > 1 ? 7 : 4,
    A = (g) => S.geo(g, 11);
  S.use(11, 0, o.c || WALNUT, o.sm ?? 1);
  S.tube(
    [
      P(o.b, 0.02, 0.022, 0.0085),
      ...(q ? [P(o.b * 0.5, 0.013, 0.015, 0.008)] : []),
      P(-0.012, 0.003, 0.012, 0.009),
      ...(q ? [P(0.05, -0.006, 0.0145, 0.0105)] : []),
      P(o.s, -0.012, 0.009, 0.008),
    ],
    n,
    { up: [1, 0, 0] },
  );
  const r = o.r || 0.0072;
  A(part(cyl(r * 0.9, r, o.m - 0.02, q > 1 ? 8 : q ? 5 : 3), (o.bc || GUNM) + '|9', [RX, GY + (o.m + 0.02) / 2, GZ - 0.019]));
  if (o.body)
    A(part(box(0.021, o.body[1] - o.body[0], o.body[2] || 0.036), (o.gc || GUNM) + '|9', [RX, GY + (o.body[0] + o.body[1]) / 2, GZ - 0.01]));
  if (o.mag) A(part(box(0.014, 0.026, o.mag[1]), (o.gc || GUNM) + '|9', [RX, GY + o.mag[0], GZ + o.mag[1] / 2], [o.mag[2] || 0, 0, 0]));
  if (o.scope) A(part(cyl(0.0085, 0.0085, 0.1, q > 1 ? 8 : 4), BLACK + '|9', [RX, GY + 0.06, GZ - 0.043]));
  if (o.bay) A(part(new THREE.ConeGeometry(0.0085, o.bay, 4), '#c4ccd2|9', [RX, GY + o.m + o.bay / 2 - 0.01, GZ - 0.012]));
  if (o.bipod && q)
    for (const s of [-1, 1]) A(part(cyl(0.0035, 0.0035, 0.12, 4), GUNM + '|9', [RX + s * 0.022, GY + o.m - 0.09, GZ + 0.03], [H, 0, s * 0.35]));
  if (q > 1 && !o.body) {
    A(part(box(0.024, 0.045, 0.016), (o.bc || STEEL) + '|9', [RX, GY + 0.03, GZ - 0.012]));
    A(part(new THREE.TorusGeometry(0.012, 0.0022, 4, 8, PI), BRASS + '|9', [RX, GY + 0.012, GZ + 0.012], [0, H, -H]));
  }
  if (q > 1 && o.bands) for (const y of o.bands) A(part(cyl(0.0135, 0.0135, 0.008, 7), BRASS + '|9', [RX, GY + y, GZ - 0.015]));
};
const right = (S, g, role = 0) => S.geo(g, 11, role),
  left = (S, g, role = 0) => S.geo(g, 10, role);
// a tube that lies on the shoulder: the hand holds it from below
const tube = (S, a, b, r, c, m = 9, dz = -0.052) =>
  right(S, part(cyl(r, r, b - a, S.q > 1 ? 12 : S.q ? 7 : 5), c + '|' + m, [RX, GY + (a + b) / 2, GZ + dz]));
const collar = (S, y, r, h, c, m = 9, dz = -0.052) => right(S, part(cyl(r, r, h, S.q > 1 ? 12 : S.q ? 7 : 5), c + '|' + m, [RX, GY + y, GZ + dz]));
const handle = (S) => right(S, part(box(0.016, 0.022, 0.05), BLACK + '|5', [RX, GY, GZ - 0.018]));
const weaponOf = {
  musket: (S) => gun(S, { b: -0.16, m: 0.47, s: 0.4, bay: 0.17, bands: [0.16, 0.28, 0.39] }),
  longrifle: (S) => gun(S, { b: -0.15, m: 0.57, s: 0.5, c: '#80512b', bands: [0.2, 0.45] }),
  heavymusket: (S) => gun(S, { b: -0.17, m: 0.56, s: 0.5, r: 0.012, c: '#56331d', bands: [0.2, 0.36, 0.49] }),
  carbine: (S) => gun(S, { b: -0.14, m: 0.29, s: 0.2 }),
  breech: (S) => gun(S, { b: -0.16, m: 0.4, s: 0.3, bay: 0.18, bands: [0.18, 0.29] }),
  scoped: (S) => gun(S, { b: -0.16, m: 0.5, s: 0.3, scope: 1 }),
  wallrifle: (S) => gun(S, { b: -0.18, m: 0.66, s: 0.3, r: 0.0125, bipod: 1, body: [-0.01, 0.1, 0.034] }),
  boltrifle: (S) => gun(S, { b: -0.16, m: 0.36, s: 0.31, bay: 0.13, mag: [0.05, 0.02] }),
  smg: (S) => gun(S, { b: -0.13, m: 0.22, s: 0.08, r: 0.009, body: [-0.02, 0.1], mag: [0.07, 0.085] }),
  assault: (S) => gun(S, { b: -0.14, m: 0.27, s: 0.17, c: '#2d2e2b', sm: 5, body: [-0.03, 0.1], mag: [0.06, 0.075, 0.25], scope: 1 }),
  smg5: (S) => gun(S, { b: -0.11, m: 0.19, s: 0.13, c: '#2d2e2b', sm: 5, r: 0.011, body: [-0.03, 0.09], mag: [0.05, 0.095] }),
  sniper: (S) => gun(S, { b: -0.17, m: 0.52, s: 0.22, c: '#6a6b4c', sm: 5, r: 0.0085, scope: 1, bipod: 1, body: [-0.02, 0.1, 0.03] }),
  mg: (S) => {
    gun(S, { b: -0.14, m: 0.42, s: 0.1, r: 0.013, body: [-0.03, 0.15, 0.045], bipod: 1 });
    right(S, part(box(0.05, 0.05, 0.05), '#5b6048|9', [RX + 0.03, GY + 0.06, GZ + 0.03]));
  },
  flamer: (S) => {
    gun(S, { b: -0.05, m: 0.3, s: 0.05, c: BLACK, sm: 5, r: 0.012, body: [-0.03, 0.12] });
    right(S, part(cyl(0.018, 0.018, 0.05, S.q > 1 ? 9 : 5), GUNM + '|9', [RX, GY + 0.31, GZ - 0.019]));
    right(S, part(new THREE.ConeGeometry(0.012, 0.04, 5), '#ffb02a|0', [RX, GY + 0.355, GZ - 0.019]));
  },
  coil: (S) => {
    gun(S, { b: -0.13, m: 0.31, s: 0.1, c: '#2b2e33', sm: 9, r: 0.012, body: [-0.03, 0.17, 0.05], gc: '#4a4e55' });
    for (const y of S.q ? [0.2, 0.24, 0.28] : [0.24]) right(S, part(cyl(0.02, 0.02, 0.014, S.q > 1 ? 10 : 5), '#ffb545|0', [RX, GY + y, GZ - 0.019]));
  },
  rail: (S) => {
    // two rails with light between them
    gun(S, { b: -0.17, m: 0.12, s: 0.1, c: '#2b2e33', sm: 9, body: [-0.03, 0.14, 0.05], gc: '#4a4e55', scope: 1 });
    for (const z of [-0.036, -0.004]) right(S, part(box(0.014, 0.52, 0.012), '#8d949b|9', [RX, GY + 0.38, GZ + z]));
    right(S, part(box(0.007, 0.5, 0.018), '#ff6d4a|0', [RX, GY + 0.37, GZ - 0.02]));
  },
  torch6: (S) => {
    gun(S, { b: -0.05, m: 0.28, s: 0.05, c: '#2b2e33', sm: 9, r: 0.02, body: [-0.03, 0.14, 0.06], gc: '#4a4e55' });
    right(S, part(cyl(0.028, 0.02, 0.06, S.q > 1 ? 10 : 5), '#2b2e33|9', [RX, GY + 0.31, GZ - 0.019]));
    right(S, part(cyl(0.022, 0.022, 0.012, S.q > 1 ? 10 : 5), '#ff9a3d|0', [RX, GY + 0.342, GZ - 0.019]));
  },
  beam: (S) => {
    gun(S, { b: -0.12, m: 0.33, s: 0.1, c: '#3a3f46', sm: 9, r: 0.01, body: [-0.03, 0.2, 0.045], gc: '#dfe3e6' });
    right(S, part(box(0.024, 0.13, 0.014), '#ff7a5a|0', [RX, GY + 0.11, GZ - 0.03]));
    right(S, part(cyl(0.015, 0.015, 0.018, S.q > 1 ? 10 : 5), '#ff7a5a|0', [RX, GY + 0.33, GZ - 0.019]));
  },
  longbeam: (S) => {
    gun(S, { b: -0.16, m: 0.62, s: 0.12, c: '#3a3f46', sm: 9, r: 0.009, body: [-0.03, 0.18, 0.04], gc: '#dfe3e6', scope: 1 });
    right(S, part(cyl(0.0125, 0.0125, 0.34, S.q > 1 ? 8 : 4), '#ff7a5a|0', [RX, GY + 0.37, GZ - 0.019]));
    right(S, part(cyl(0.018, 0.014, 0.05, S.q > 1 ? 10 : 5), '#dfe3e6|9', [RX, GY + 0.61, GZ - 0.019]));
  },
  plasma: (S) => {
    gun(S, { b: -0.06, m: 0.2, s: 0.05, c: '#3a3f46', sm: 9, r: 0.024, body: [-0.04, 0.14, 0.07], gc: '#dfe3e6' });
    right(S, part(cyl(0.036, 0.024, 0.09, S.q > 1 ? 12 : 6), '#3a3f46|9', [RX, GY + 0.24, GZ - 0.019]));
    right(S, part(cyl(0.03, 0.03, 0.012, S.q > 1 ? 12 : 6), '#ff8a3a|0', [RX, GY + 0.288, GZ - 0.019]));
  },
  bazooka: (S) => (handle(S), tube(S, -0.26, 0.4, 0.024, '#6c6f50'), collar(S, 0.39, 0.03, 0.03, GUNM), collar(S, -0.26, 0.031, 0.03, GUNM)),
  guided: (S) => {
    handle(S);
    tube(S, -0.2, 0.36, 0.034, '#6a6d52');
    collar(S, 0.36, 0.043, 0.07, '#4c4f3c');
    collar(S, -0.21, 0.043, 0.07, '#4c4f3c');
    right(S, part(box(0.05, 0.075, 0.05), GUNM + '|9', [RX - 0.045, GY + 0.08, GZ - 0.05]));
  },
  swarm: (S) => {
    handle(S);
    right(S, part(box(0.085, 0.34, 0.085), '#d0d0d0|9', [RX, GY + 0.05, GZ - 0.065]), 1);
    for (const x of S.q ? [-0.021, 0.021] : [0])
      for (const z of S.q > 1 ? [-0.021, 0.021] : [0])
        right(S, part(cyl(0.016, 0.016, 0.01, S.q > 1 ? 9 : 5), '#ff9a3d|0', [RX + x, GY + 0.223, GZ - 0.065 + z]));
  },
  orb: (S) => {
    const n = S.q > 1 ? 14 : S.q ? 8 : 5;
    handle(S);
    tube(S, -0.18, 0.2, 0.034, '#dfe3e6');
    right(S, part(new THREE.SphereGeometry(0.05, n, S.q > 1 ? 9 : 5), '#7fe8ff|0', [RX, GY + 0.27, GZ - 0.052]));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 2 * PI;
      right(S, part(box(0.012, 0.15, 0.012), '#3a3f46|9', [RX + Math.sin(a) * 0.055, GY + 0.26, GZ - 0.052 + Math.cos(a) * 0.055]));
    }
  },
  pistol: (S) => (
    right(S, part(box(0.015, 0.03, 0.045), WALNUT + '|1', [RX, GY, GZ + 0.012])),
    right(S, part(cyl(0.0085, 0.0095, 0.13, S.q > 1 ? 8 : 4), GUNM + '|9', [RX, GY + 0.07, GZ - 0.012]))
  ),
  pistol7: (S) => (
    right(S, part(box(0.018, 0.1, 0.03), '#3a3f46|9', [RX, GY + 0.05, GZ - 0.008])),
    right(S, part(cyl(0.008, 0.008, 0.06, 5), '#8df0ff|0', [RX, GY + 0.12, GZ - 0.012]))
  ),
  tablet: (S) => {
    left(S, part(box(0.11, 0.012, 0.075), '#2b2e33|9', [HX - 0.02, GY + 0.01, GZ + 0.03]));
    left(S, part(box(0.095, 0.004, 0.06), '#7fe3ff|0', [HX - 0.02, GY + 0.018, GZ + 0.03]));
  },
  shell: (S) => right(S, part(cyl(0.004, 0.02, 0.09, S.q > 1 ? 8 : 5), BRASS + '|9', [RX, GY + 0.05, GZ])),
  rammer: (S, T) => {
    T.R(T.staff(-0.4, 0.62, 0.0095));
    T.R(part(cyl(0.024, 0.024, 0.08, S.q > 1 ? 9 : 5), '#c9bda2|10', [RX, GY + 0.62, GZ]));
  },
  halberd: (S, T, e) => {
    T.R(T.staff(-0.42, 0.74, 0.0105));
    T.axe(0.64, 1.15);
    T.R(T.tip(0.74, 0.17, 0.018, '#c4ccd2'));
    T.R(part(new THREE.ConeGeometry(0.014, 0.08, 4), STEEL + '|9', [RX, GY + 0.65, GZ - 0.045], [-H, 0, 0]));
    if (e?.includes('pennon')) T.pennon(0.6, 0.36, 0.26, 1);
    else if (S.q) T.R(part(new THREE.ConeGeometry(0.02, 0.06, 6), W + '|6', [RX, GY + 0.56, GZ]), 2);
  },
  sabre: (S, T) => {
    // a curved blade
    const n = S.q > 1 ? 7 : S.q ? 4 : 2,
      P = [];
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      P.push([RX, GY + 0.035 + 0.43 * v, GZ + 0.012 - 0.06 * v * v + 0.02 * v, 0.0135 * (1 - 0.75 * v * v), 0.003]);
    }
    S.use(11, 0, '#c4ccd2', 9);
    S.tube(P, 4, { up: [1, 0, 0] });
    T.hilt(1.15);
  },
  lance: (S, T) => {
    T.R(T.staff(-0.34, 0.78, 0.0105));
    T.R(T.tip(0.78, 0.13, 0.02, '#c4ccd2'));
    T.pennon(0.76, 0.66, 0.17, 2);
    T.pennon(0.66, 0.56, 0.17, 1);
  },
  bomb: (S, T, e) => {
    const n = S.q > 1 ? 10 : S.q ? 6 : 4;
    if (e?.includes('hatchet')) (T.R(T.staff(-0.08, 0.25, 0.0095)), T.axe(0.2, 0.75));
    else (T.blade(0.3, 0.018, '#c4ccd2'), T.hilt(1));
    left(S, part(new THREE.SphereGeometry(0.029, n, S.q > 1 ? 7 : 4), '#232528|9', [HX, GY + 0.012, GZ + 0.012]));
    left(S, part(cyl(0.003, 0.004, 0.03, 4), '#c9b68c|6', [HX, GY + 0.05, GZ + 0.012]));
    left(S, part(new THREE.SphereGeometry(0.0085, 5, 3), '#ffb02a|0', [HX, GY + 0.068, GZ + 0.012]));
  },
  stickbomb: (S, T) => {
    T.R(T.staff(-0.08, 0.26, 0.0095));
    T.axe(0.2, 0.8);
    left(S, part(cyl(0.0085, 0.0085, 0.11, 5), '#b08a58|1', [HX, GY + 0.02, GZ]));
    left(S, part(cyl(0.021, 0.021, 0.06, S.q > 1 ? 9 : 5), '#4d5248|9', [HX, GY + 0.1, GZ]));
  },
  pick: (S, T) => {
    T.R(T.staff(-0.22, 0.34, 0.0115));
    S.use(11, 0, STEEL, 9);
    S.tube(
      [
        [RX, GY + 0.3, GZ - 0.135, 0.002],
        [RX, GY + 0.335, GZ - 0.06, 0.01, 0.007],
        [RX, GY + 0.345, GZ, 0.013, 0.011],
        [RX, GY + 0.335, GZ + 0.06, 0.01, 0.007],
        [RX, GY + 0.3, GZ + 0.135, 0.002],
      ],
      S.q > 1 ? 6 : 4,
      { up: [1, 0, 0] },
    );
  },
  felling: (S, T) => (T.R(T.staff(-0.2, 0.32, 0.0115)), T.axe(0.27, 0.95), charge(S)),
  shovel: (S, T) => {
    T.R(T.staff(-0.2, 0.34, 0.0105));
    T.R(part(box(0.085, 0.11, 0.009), STEEL + '|9', [RX, GY + 0.38, GZ]));
    charge(S);
  },
  cutter: (S) => {
    right(S, part(box(0.03, 0.12, 0.04), '#e0a92c|9', [RX, GY + 0.05, GZ]));
    right(S, part(cyl(0.055, 0.055, 0.01, S.q > 1 ? 14 : S.q ? 9 : 5), '#c4ccd2|9', [RX, GY + 0.15, GZ + 0.01], [0, 0, H]));
    charge(S);
  },
  emitter: (S) => {
    const n = S.q > 1 ? 12 : S.q ? 7 : 4;
    right(S, part(cyl(0.03, 0.022, 0.12, n), '#dfe3e6|9', [RX, GY + 0.05, GZ]));
    right(S, part(cyl(0.031, 0.031, 0.014, n), '#6de0b0|0', [RX, GY + 0.115, GZ]));
    left(S, part(new THREE.SphereGeometry(0.03, n, S.q > 1 ? 7 : 4), '#6de0b0|0', [HX, GY + 0.01, GZ + 0.015]));
  },
};
// a packet of blasting charges with a cord, in the left hand
const charge = (S) => {
  left(S, part(box(0.06, 0.07, 0.035), '#a8462c|3', [HX, GY + 0.0, GZ + 0.01]));
  if (S.q) left(S, part(box(0.064, 0.012, 0.039), LEA2 + '|5', [HX, GY + 0.0, GZ + 0.01]));
};

// ---- the whole man
export function ageFolk(S, kind, helpers) {
  K = helpers;
  const l = L[kind],
    o = { ...COATS[l.coat], ...l.o },
    B = body(S, o);
  lg = o.leg || 1;
  hatOf[l.hat](S, l.o);
  for (const w of l.on) wearOf[w](S, B);
  if (l.kit) KIT[l.kit](S, B);
  if (l.extra) for (const w of l.extra) wearOf[w](S, B);
  weaponOf[l.gun]?.(S, K.tools(S), l.extra);
}
// the special men of the first age: the old man is made as before, this comes over him
export function firstPart(S, kind, B, helpers) {
  K = helpers;
  const l = OLD[kind];
  KIT[l.kit](S, B);
  if (l.extra) for (const w of l.extra) wearOf[w](S, B);
}

// ---- how they move. far: how far up the weapon the left hand is · port: he carries it across the breast, else over the shoulder · ram: he loads from the muzzle · kick
const HOLD = {
  long: { far: 0.17, over: 1 },
  short: { far: 0.13 },
  hip: { far: 0.15, hip: 1 },
  shoulder: { far: 0.09, tube: 1 },
  throw: { throws: 1 },
  throwtool: { throws: 1, tool: 1 },
  pistol: { one: 1 },
  horsegun: { far: 0.13, ride: 1 },
};
// kinds with the same answer move alike: all that ageAct() and ageRide() ask of a kind
export const moves_like = (kind) => {
  const l = L[kind];
  return l ? [l.hold, Math.min(5, l.age), l.gun === 'mg' || l.gun === 'tablet' ? l.gun : '', as(kind)].join() : as(kind);
};
// kneeling to shoot: left foot ahead, right knee on the ground
const kneel = (T, X, k) => {
  T[0] = mix(T[0], 1.36, k);
  T[2] = mix(T[2], 1.42, k);
  T[1] = mix(T[1], -0.1, k);
  T[3] = mix(T[3], 1.42, k);
  X[0] = mix(X[0], 0, k);
  X[5] = mix(X[5], 0, k);
  X[6] = mix(X[6], 0.85, k);
};
const stance = (T, X) => {
  T[0] = 0.3;
  T[2] = 0.22;
  T[1] = -0.26;
  T[3] = 0.08;
  X[0] = 0.02;
  X[5] = 0;
  X[6] = 0.12;
};
// eye, barrel and target in one line: the trunk turned to the right, the stock in the shoulder. kick 0..1, low 0..1 brings it down
const aim = (T, X, far, kick, low) => {
  T[13] = -0.62;
  T[16] = 0.5;
  T[14] = 0.1 + 0.1 * low;
  T[12] = 0.09 - 0.07 * kick;
  both(T, X, -0.036, 0.672 - 0.1 * low, 0.108 - 0.022 * kick, H - 0.05 * kick + 0.16 * low, 0.62, far, 0.75, 0.3);
};
// gives the bits of the hands, or -1: he moves as everybody does (climbing, carrying, pushing, running away)
export function ageAct(kind, T, X, o, flags, FISTS) {
  const l = L[kind],
    h = l && HOLD[l.hold],
    A = o.act;
  if (!h || A > 4) return -1;
  const { t, sd, s2, run, ph } = o,
    mv = o.m > 0.35,
    sw = Math.cos(2 * PI * (ph - 0.05)) * o.m * (1 - run * 0.4),
    f = flags | FISTS;
  if (A === 4) {
    const c = clamp(o.since / o.every, 0, 1),
      quick = o.every < 1.1,
      kick = quick ? 0.35 * (1 - ss(0, 0.5, c)) : 1 - ss(0, 0.16 / o.every, c),
      kn = o.ride ? 0 : o.kneel ? 1 : 0;
    if (h.throws) return hurl(T, X, h, c, f, l.gun);
    stance(T, X);
    if (kn) kneel(T, X, 1);
    if (h.one) {
      T[13] = 0.42;
      T[16] = -0.36;
      grip(T, X, 1, -0.075, 0.668 + 0.02 * kick, 0.218, 0.2);
      T[11] = H - 0.35 * kick;
      X[3] = -0.42;
      grip(T, X, 0, 0.075, 0.46, 0.11, 0.2);
      return f;
    }
    if (h.hip) {
      const s = 0.2 * Math.sin(c * 2 * PI) * (l.age === 4 && l.gun === 'mg' ? 0.3 : 1);
      T[13] = -0.4 + s;
      T[16] = 0.4 - s;
      T[12] = 0.06 - 0.05 * kick;
      both(T, X, -0.1, 0.475, 0.03 - 0.012 * kick, H - 0.06 + 0.02 * kick, 0.42, h.far, 0.3, 0.25);
      return f;
    }
    if (h.tube) {
      const low = ss(0.25, 0.4, c) * (1 - ss(0.72, 0.86, c));
      T[13] = -0.2;
      T[16] = 0.2;
      T[12] = 0.04 - 0.1 * kick + 0.12 * low;
      both(T, X, -0.1, 0.645 - 0.06 * low, 0.105, H - 0.05 * kick - 0.45 * low, 0.2, h.far, 0.5, 0.5);
      return f;
    }
    if (l.age === 2 && !h.ride) {
      // from the muzzle: butt down, powder and ball, the rod, and up again
      const ld = ss(0.09, 0.17, c) * (1 - ss(0.74, 0.86, c));
      if (ld > 0.02) {
        const rod = Math.sin((c - 0.2) * PI * 2 * 4),
          y = kn ? 0.1 : 0;
        if (!kn) {
          T[0] = 0.12;
          T[1] = -0.1;
          T[2] = T[3] = 0.1;
        }
        aim(T, X, h.far, 0, 0);
        const a = [T[4], T[5], T[6], T[8], T[9], T[10], T[11], T[12], T[13], T[14], T[16]],
          x1 = X[1],
          x2 = X[2],
          x3 = X[3];
        grip(T, X, 1, -0.045, 0.375 + y, 0.17, 0.2);
        T[11] = 0.1;
        X[3] = 0.1;
        grip(T, X, 0, -0.02, 0.655 + 0.055 * rod, 0.19, 0.5);
        T[12] = 0.1;
        T[13] = -0.12;
        T[14] = 0.32;
        T[16] = 0;
        [4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 16].forEach((j, i) => (T[j] = mix(a[i], T[j], ld)));
        X[1] = mix(x1, X[1], ld);
        X[2] = mix(x2, X[2], ld);
        X[3] = mix(x3, X[3], ld);
        return f;
      }
    }
    // the bolt, or a look over the sights
    aim(T, X, h.far, kick, quick ? 0 : 0.75 * ss(0.16, 0.28, c) * (1 - ss(0.45, 0.6, c)));
    return f;
  }
  if (A === 3) {
    const { wu, hit } = o;
    stance(T, X);
    T[0] = 0.42 + 0.14 * hit;
    T[2] = 0.46 + 0.14 * hit;
    T[1] = -0.3 - 0.12 * hit;
    X[6] = 0.35;
    T[17] = 0.25 + 0.3 * hit;
    if (h.throws || h.one) return -1;
    if (h.over || h.ride) {
      // the bayonet: from the hip, with the whole weight behind it
      T[13] = -0.55 - 0.12 * wu + 0.38 * hit;
      T[16] = 0.45 - 0.3 * hit;
      T[12] = 0.1 + 0.2 * hit;
      both(T, X, -0.085, 0.5 + 0.045 * hit, 0.02 - 0.055 * wu + 0.15 * hit, 1.42 + 0.08 * hit, 0.5 - 0.3 * hit, h.far, 0.35, 0.25);
    } else {
      // the butt, from the right and below
      T[13] = -0.55 * wu + 0.6 * hit;
      T[12] = 0.06 + 0.2 * hit;
      both(T, X, -0.07 + 0.05 * hit, 0.46 + 0.14 * hit, 0.1 - 0.05 * wu + 0.13 * hit, 1.15 - 1.5 * hit + 0.2 * wu, 1.0, h.far, 0.4, 0.3);
    }
    return f;
  }
  // standing, walking, running
  if (h.throws) {
    if (h.tool && !mv) {
      grip(T, X, 1, -0.1, 0.41, 0.12, 0.16);
      T[11] = -0.42;
    } else {
      grip(T, X, 1, -0.13, 0.385 + 0.08 * run, 0.055 + 0.05 * sw, 0.18);
      T[11] = h.tool ? 0.7 : 1.2 - 0.6 * run;
    }
    grip(T, X, 0, 0.112, 0.43 + 0.04 * run, 0.1 - 0.03 * sw, 0.2);
    T[7] = 0.1;
    if (o.duck > 0) duck(T, X, o, mv, sw);
    return f;
  }
  if (h.one) {
    if (l.gun === 'tablet') {
      grip(T, X, 0, 0.04, 0.51, 0.135, 0.2);
      T[7] = 0.25;
      if (!mv) {
        grip(T, X, 1, -0.02, 0.535, 0.15, 0.3);
        T[14] = 0.3;
        T[16] *= 0.3;
      }
    } else if (run > 0.5) {
      grip(T, X, 1, -0.12, 0.5, 0.1 + 0.04 * sw, 0.25);
      T[11] = 0.5;
    } else {
      grip(T, X, 1, -0.125, 0.375, 0.04 + 0.04 * sw, 0.14);
      T[11] = 2.75;
    }
    if (o.duck > 0) duck(T, X, o, mv, sw);
    return f;
  }
  const dk = o.duck > 0 && !o.ride;
  if (dk) duck(T, X, o, mv, sw);
  if (h.tube) {
    // it lies on the shoulder all the time
    both(T, X, -0.105, 0.63 + 0.004 * sw, 0.1, 1.28 - 0.1 * run, 0.06, h.far, 0.4, 0.5);
    if (!mv && s2 > 0.5) grip(T, X, 0, 0.112, 0.4, 0.05, 0.12);
  } else if (h.hip) both(T, X, -0.105, 0.45, 0.045 + 0.012 * sw, 1.62 - 0.5 * run, 0.7, h.far, 0.25, 0.2);
  else if (dk && o.duck > 0.4) both(T, X, -0.075, 0.52, 0.09, mv ? 1.1 : 1.42, 0.55, h.far, 0.3, 0.25);
  else if (h.ride) {
    grip(T, X, 1, -0.13, 0.46, 0.1, 0.2);
    T[11] = 0.2;
  } else if (h.over) {
    if (run > 0.5) both(T, X, -0.09, 0.415, 0.115 + 0.012 * sw, 0.72, 1.2, h.far, 0.2, 0.18);
    else if (mv || l.age < 4) {
      // on the shoulder, or upright beside it
      const up = !mv && s2 < 0.6;
      grip(T, X, 1, up ? -0.118 : -0.098, up ? 0.385 : 0.405, up ? 0.085 : 0.12 + 0.01 * sw, 0.16);
      T[11] = up ? -0.1 : -0.44;
      X[3] = up ? 0 : -0.1;
    } else both(T, X, -0.075, 0.43, 0.115, 0.85, 1.15, h.far, 0.2, 0.18);
  } else if (run > 0.5) both(T, X, -0.085, 0.45, 0.115 + 0.012 * sw, 0.95, 1.15, h.far, 0.22, 0.2);
  else if (!mv && s2 > 0.72) both(T, X, -0.08, 0.5, 0.1, 0.55, 1.1, h.far, 0.25, 0.2);
  // ready: muzzle down and to the left
  else both(T, X, -0.088, 0.5, 0.075 + 0.006 * sw, 2.12, 0.75, h.far, 0.3, 0.2);
  return f;
}
// thrown with the left hand; the right one keeps blade or tool. It leaves the hand at 0
function hurl(T, X, h, c, f) {
  const back = ss(0.8, 0.93, c) * (1 - ss(0.95, 1, c)),
    go = c > 0.5 ? ss(0.94, 1, c) : 1 - ss(0.02, 0.14, c),
    ready = ss(0.62, 0.8, c);
  T[0] = 0.12 - 0.42 * go;
  T[1] = 0.12 + 0.4 * go;
  T[2] = 0.12 + 0.2 * back;
  T[3] = 0.16 + 0.35 * go;
  X[5] = 0.35 * go;
  X[6] = 0;
  X[0] = 0;
  T[13] = 0.62 * back - 0.5 * go;
  T[16] = -0.5 * back + 0.4 * go;
  T[12] = 0.02 - 0.16 * back + 0.3 * go;
  T[14] = -0.05;
  grip(
    T,
    X,
    0,
    mix(0.115, mix(0.17, 0.05, go), Math.max(back, go)),
    mix(0.44 + 0.08 * ready, mix(0.74, 0.7, go), Math.max(back, go)),
    mix(0.1, mix(-0.12, 0.24, go), Math.max(back, go)),
    0.5,
  );
  T[7] = -0.2 * back + 0.9 * go;
  grip(T, X, 1, -0.14, 0.43, 0.06 + 0.05 * go, 0.3);
  T[11] = h.tool ? 0.9 : 1.1;
  return c < 0.45 ? f | 1 : f;
}
// in the saddle, with a gun
export function ageRide(kind, T, X, o) {
  if (L[kind]?.hold !== 'horsegun') return false;
  const { act: A, wu, hit } = o,
    ch = ss(2.6, 3.6, o.sp);
  if (A === 3) {
    grip(T, X, 1, -0.14 - 0.04 * wu + 0.03 * hit, 0.53 + 0.22 * wu - 0.05 * hit, 0.09 - 0.08 * wu + 0.14 * hit, 0.45);
    T[11] = 0.35 - 0.8 * wu + 1.35 * hit;
    T[13] = -0.4 * wu + 0.4 * hit;
    T[12] = 0.05 + 0.22 * hit;
  } else {
    grip(T, X, 1, -0.135, 0.445 + 0.05 * ch, 0.095, 0.24);
    T[11] = 0.12 + 0.5 * ch;
  }
  return true;
}
