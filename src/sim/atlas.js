// The one map: 140 places in eight regions, the sea, straits, mountains, rivers, and the nine ground plans of walled places. Data only, never changed by a seed.
// Coordinates count from the middle of the land, +y is south, at LAND_K 1. Whoever puts them on the ground multiplies by LAND_K (places_for does it), never the radii.
// The capital of the player is `home` on the land, so an id out of any table goes through place(c, id).
export const LAND_K = 1;

export const CHANNELS = {
  // [x, y, half width]
  needle: [
    [-150, 60, 30],
    [-235, 105, 15],
    [-300, 120, 8],
    [-365, 118, 14],
    [-440, 140, 34],
  ],
  firth: [
    [-40, -110, 34],
    [-55, -190, 16],
    [-40, -262, 8],
    [-62, -330, 14],
    [-50, -420, 30],
    [-60, -500, 48],
  ],
  sound: [
    [110, 110, 34],
    [150, 190, 16],
    [172, 255, 8],
    [165, 330, 16],
    [185, 410, 32],
    [190, 500, 50],
  ],
  horn: [
    [150, 40, 40],
    [215, 75, 28],
    [285, 92, 18],
    [330, 100, 10],
  ],
};
export const ISLANDS = [
  [0, 0, 98, 60],
  [-124, -66, 38, 30],
  [112, -84, 40, 28],
  [-98, 84, 36, 26],
  [118, 72, 36, 28],
]; // x, y, rx, ry
// What makes the coast worth sailing along. [x, y, radius] of bays; [x, y, half width] along capes and inlets.
export const BAYS = [
  ...[
    [-446, -390, 36],
    [-444, -236, 32],
    [-452, -64, 34],
    [-452, 52, 30],
    [-448, 287, 30],
    [-444, 384, 34],
  ],
  ...[
    [-345, 455, 34],
    [-188, 458, 32],
    [82, 456, 24],
    [312, 458, 38],
    [440, 456, 34],
  ],
  ...[
    [84, -146, 22],
    [34, 148, 22],
    [-172, -14, 20],
  ],
];
export const CAPES = [
  ...[
    [
      [-425, -326, 14],
      [-478, -346, 7],
    ],
    [
      [-425, 14, 16],
      [-480, 26, 7],
    ],
    [
      [-405, 428, 16],
      [-472, 456, 8],
    ],
  ],
  ...[
    [
      [-62, 436, 20],
      [-82, 482, 8],
    ],
    [
      [354, 436, 20],
      [366, 484, 8],
    ],
    [
      [-424, -112, 22],
      [-452, -104, 14],
    ],
  ],
];
// The first one is the harbour mouth of Ebbhaven, between Gullwatch and the lighthouse. The next four are the basins before the other harbour walls.
export const INLETS = [
  ...[
    [
      [34, 3, 10],
      [54, 5, 7],
      [104, 10, 13],
    ],
    [
      [-136, -494, 15],
      [-110, -487, 13],
      [-60, -484, 18],
    ],
    [
      [283, 112, 13],
      [283, 98, 12],
    ],
  ],
  ...[
    [
      [152, 411, 9],
      [170, 411, 14],
    ],
    [
      [-421, -84, 10],
      [-430, -66, 16],
    ],
    [
      [-268, -500, 12],
      [-282, -462, 7],
      [-272, -442, 4],
    ],
  ],
];

// small ones without a place
export const ISLETS = [
  ...[
    [-472, -88, 11],
    [-470, 168, 13],
    [-472, -432, 10],
    [-22, 478, 10],
    [252, 478, 13],
    [-468, 330, 8],
  ],
  ...[
    [2, -96, 12],
    [58, 104, 11],
    [172, -6, 12],
    [-178, 24, 10],
    [-52, -420, 9],
    [178, 424, 10],
  ],
];
// ground water inside the land: name, x, y, rx, ry
export const LAKES = [
  ...[
    ['The Mirror', -352, -352, 24, 17],
    ['The Tarn', 250, -402, 13, 18],
    ['The Still Eye', 400, -140, 24, 13],
    ['The Oasis', 432, 270, 15, 9],
  ],
  ...[
    ['Swan Mere', -20, 260, 13, 18],
    ['The Dark Mere', -360, 36, 22, 13],
    ['Chapel Water', -182, -96, 15, 10],
  ],
];
// the narrow spots, always open
export const STRAITS = { needle: [-300, 120], firth: [-40, -262], sound: [172, 255] };
export const RIDGES = [
  // name, line, half width, passes
  [
    'The Crown Wall',
    [
      [20, -215],
      [120, -222],
      [215, -235],
      [330, -300],
      [480, -350],
    ],
    11,
    [
      [160, -228],
      [372, -314],
    ],
  ],
  [
    'The Old Teeth',
    [
      [95, -470],
      [110, -400],
      [95, -325],
    ],
    9,
    [[104, -370]],
  ],
  [
    'The Long Step',
    [
      [300, -490],
      [285, -425],
      [310, -370],
    ],
    9,
    [],
  ],
  [
    'The White Back',
    [
      [-420, -235],
      [-330, -212],
      [-220, -222],
      [-105, -190],
    ],
    9,
    [
      [-285, -216],
      [-160, -206],
    ],
  ],
  [
    'The Ash Wall',
    [
      [-122, 165],
      [-135, 230],
      [-150, 330],
      [-160, 415],
    ],
    8,
    [
      [-129, 200],
      [-147, 312],
      [-157, 392],
    ],
  ],
  [
    'The Horn Rocks',
    [
      [396, 112],
      [494, 124],
    ],
    8,
    [],
  ],
  [
    'The Red Step',
    [
      [290, 425],
      [375, 392],
      [450, 404],
    ],
    8,
    [[335, 407]],
  ],
];
export const VOLCANO = { name: 'Old Cinder', at: [-228, 205], r: 20 };
export const RIVERS = [
  // 2.6 tiles to each side, bent by 5 * warp(3x, 3y)
  [
    'The Rime',
    [
      [-405, -300],
      [-330, -285],
      [-170, -285],
      [-95, -300],
      [-55, -300],
    ],
  ],
  [
    'The Silver',
    [
      [130, -425],
      [143, -335],
      [60, -272],
      [-20, -225],
      [-45, -220],
    ],
  ],
  [
    'The Long Water',
    [
      [470, -230],
      [400, -150],
      [300, -130],
      [240, -60],
      [180, -30],
    ],
  ],
  [
    'The Green Dee',
    [
      [-425, -165],
      [-340, -135],
      [-240, -115],
      [-175, -55],
      [-150, -30],
    ],
  ],
  [
    'The Sedge',
    [
      [-420, 45],
      [-300, 25],
      [-215, 30],
      [-165, 45],
    ],
  ],
  [
    'The Broadwater',
    [
      [-90, 405],
      [-30, 290],
      [25, 230],
      [10, 140],
    ],
  ],
  [
    'The Little Broad',
    [
      [105, 425],
      [88, 335],
      [140, 300],
      [170, 290],
    ],
  ],
  [
    'The Kettle',
    [
      [-225, 250],
      [-300, 215],
      [-335, 170],
      [-340, 118],
    ],
  ],
  [
    'The Thread',
    [
      [485, 345],
      [400, 268],
      [325, 240],
      [240, 238],
      [170, 235],
    ],
  ],
];
// two ends of each ferry
export const FERRIES = [
  ['needle', 'lantern_fen'],
  ['firth', 'frozen_abbey'],
  ['sound', 'threadford'], // the three straits
  ['anchor_bay', 'millbrook'],
  ['tidewall', 'fernhollow'],
  ['shellwick', 'kettleford'],
  ['lobster_cove', 'duneguard'], // islands to land
  ['saltreach', 'tidewall'],
  ['netmend', 'stormhaven'],
  ['gullwatch', 'lobster_cove'],
  ['gullwatch', 'shellwick'], // between islands
];

// [id, name, kind, x, y, radius, coast (1 = may have a quay), good of a site or ground plan of a walled place]
export const PLACES = {
  frost: [
    ['frost', 'Winterhall', 'capital', -250, -345, 46, 0, 'hill'],
    ['rimegard', 'Rimegard', 'castle', -123, -465, 20, 1, 'harbour'],
    ['whalefort', 'Whalefort', 'castle', -101, -337, 20, 0, 'cliff'],
    ['frozen_abbey', 'The Frozen Abbey', 'ruin', -106, -259, 15, 0],
    ['snowcote', 'Snowcote', 'village', -416, -277, 13, 1],
    ['hollow_ice', 'Hollow Ice', 'village', -417, -325, 13, 1],
    ['sealwick', 'Sealwick', 'village', -98, -418, 13, 1],
    ['drift_end', 'Drift End', 'village', -375, -457, 13, 0],
    ['bearfold', 'Bearfold', 'village', -180, -434, 13, 0],
    ['candlewick', 'Candlewick', 'village', -329, -420, 13, 0],
    ['northlight', 'Northlight', 'village', -174, -183, 13, 0],
    ['thawby', 'Thawby', 'village', -163, -356, 13, 0],
    ['long_pines', 'The Long Pines', 'site', -311, -242, 9, 0, 'wood'],
    ['fur_grounds', 'The Fur Grounds', 'site', -128, -170, 9, 0, 'furs'],
    ['salmon_weirs', 'The Salmon Weirs', 'site', -250, -416, 9, 0, 'food'],
    ['grey_shelf', 'The Gray Shelf', 'site', -156, -227, 9, 0, 'stone'],
    ['black_seep', 'The Black Seep', 'site', -222, -251, 9, 0, 'wood'],
  ],
  stone: [
    ['stone', 'High Crown', 'capital', 200, -350, 46, 0, 'terrace'],
    ['firth', 'Firthgate', 'free', -12, -258, 15, 1, 'bridge'],
    ['greywatch', 'Greywatch', 'castle', 0, -436, 20, 1, 'cliff'],
    ['hammerhall', 'Hammerhall', 'castle', 119, -285, 20, 0, 'river'],
    ['broken_stair', 'The Broken Stair', 'ruin', 209, -171, 15, 0],
    ['stairfoot', 'Stairfoot', 'village', 35, -166, 13, 1],
    ['bellhow', 'Bellhow', 'village', -23, -311, 13, 1],
    ['lampwell', 'Lampwell', 'village', -6, -382, 13, 1],
    ['goatfell', 'Goatfell', 'village', 126, -140, 13, 1],
    ['ironcote', 'Ironcote', 'village', 29, -314, 13, 0],
    ['slatewick', 'Slatewick', 'village', 215, -434, 13, 0],
    ['high_barrow', 'High Barrow', 'village', 393, -385, 13, 0],
    ['snowgate', 'Snowgate', 'village', 421, -300, 13, 0],
    ['deepvein', 'Deepvein', 'site', 74, -371, 9, 0, 'iron'],
    ['kings_quarry', 'The Kings Quarry', 'site', 78, -183, 9, 0, 'stone'],
    ['silver_adit', 'The Silver Adit', 'site', 278, -367, 9, 0, 'silver'],
    ['cold_shaft', 'The Cold Shaft', 'site', 262, -210, 9, 0, 'iron'],
    ['eagle_ledge', 'Eagle Ledge', 'site', 401, -423, 9, 0, 'stone'],
  ],
  horse: [
    ['horse', 'Grasscourt', 'capital', 360, -60, 46, 0, 'ring'],
    ['windhold', 'Windhold', 'castle', 224, -21, 20, 1, 'river'],
    ['spearfield', 'Spearfield', 'castle', 462, -162, 20, 0, 'star'],
    ['horse_stones', 'The Horse Stones', 'ruin', 330, -174, 15, 0],
    ['dunmare', 'Dunmare', 'village', 274, 43, 13, 1],
    ['saddleby', 'Saddleby', 'village', 325, 68, 13, 1],
    ['kettleford', 'Kettleford', 'village', 183, -83, 13, 1],
    ['skylark_end', 'Skylark End', 'village', 374, -206, 13, 0],
    ['longgrass', 'Longgrass', 'village', 183, -133, 13, 0],
    ['thistledown', 'Thistledown', 'village', 432, -79, 13, 0],
    ['redbarrow', 'Redbarrow', 'village', 433, -234, 13, 0],
    ['hawkmoor', 'Hawkmoor', 'village', 460, 40, 13, 0],
    ['great_herds', 'The Great Herds', 'site', 423, 6, 9, 0, 'horses'],
    ['sweet_meadows', 'The Sweet Meadows', 'site', 458, -44, 9, 0, 'food'],
    ['kite_hills', 'The Kite Hills', 'site', 392, -237, 9, 0, 'stone'],
    ['salt_lick', 'The Salt Lick', 'site', 419, 67, 9, 0, 'horses'],
    ['felt_yards', 'The Felt Yards', 'site', 282, -13, 9, 0, 'felt'],
  ],
  star: [
    ['star', 'Noonspire', 'capital', 325, 315, 46, 0, 'ring'],
    ['horn', 'Hornfoot', 'free', 368, 114, 15, 1, 'cliff'],
    ['saltgate', 'Saltgate', 'castle', 283, 135, 20, 1, 'harbour'],
    ['duneguard', 'Duneguard', 'castle', 178, 127, 20, 1, 'hill'],
    ['buried_court', 'The Buried Court', 'ruin', 409, 227, 15, 0],
    ['palmwell', 'Palmwell', 'village', 246, 424, 13, 1],
    ['amberdune', 'Amberdune', 'village', 386, 419, 13, 1],
    ['threadford', 'Threadford', 'village', 198, 253, 13, 1],
    ['lizard_rock', 'Lizard Rock', 'village', 256, 257, 13, 0],
    ['spicewick', 'Spicewick', 'village', 454, 339, 13, 0],
    ['noonstead', 'Noonstead', 'village', 234, 167, 13, 0],
    ['miragewell', 'Miragewell', 'village', 246, 325, 13, 0],
    ['potters_rest', 'Potters Rest', 'village', 406, 158, 13, 0],
    ['salt_pans', 'The Salt Pans', 'site', 406, 312, 9, 0, 'salt'],
    ['glass_sands', 'The Glass Sands', 'site', 332, 141, 9, 0, 'glass'],
    ['date_groves', 'The Date Groves', 'site', 461, 377, 9, 0, 'food'],
    ['red_cliffs', 'The Red Cliffs', 'site', 212, 197, 9, 0, 'stone'],
    ['old_pits', 'The Old Pits', 'site', 212, 341, 9, 0, 'stone'],
  ],
  crown: [
    ['crown', 'Kingsbrook', 'capital', 45, 345, 46, 0, 'river'],
    ['sound', 'Soundhold', 'free', 143, 250, 15, 1, 'bridge'],
    ['swanhold', 'Swanhold', 'castle', 128, 411, 20, 1, 'harbour'],
    ['oakenshaw', 'Oakenshaw', 'castle', -80, 423, 20, 1, 'ring'],
    ['queens_folly', 'The Queens Folly', 'ruin', -113, 249, 15, 0],
    ['millbrook', 'Millbrook', 'village', -31, 171, 13, 1],
    ['barleycombe', 'Barleycombe', 'village', 37, 427, 13, 1],
    ['applewick', 'Applewick', 'village', 95, 174, 13, 1],
    ['larkham', 'Larkham', 'village', -38, 383, 13, 0],
    ['broadford', 'Broadford', 'village', 61, 215, 13, 0],
    ['honeydown', 'Honeydown', 'village', -112, 315, 13, 0],
    ['ashby_green', 'Ashby Green', 'village', -100, 160, 13, 0],
    ['wheatley_end', 'Wheatley End', 'village', 52, 266, 13, 0],
    ['golden_acres', 'The Golden Acres', 'site', -129, 418, 9, 0, 'food'],
    ['kingswood', 'Kingswood', 'site', -24, 418, 9, 0, 'wood'],
    ['chalk_downs', 'The Chalk Downs', 'site', -61, 230, 9, 0, 'stone'],
    ['vineyards', 'The Vineyards', 'site', -58, 294, 9, 0, 'wine'],
    ['flax_fields', 'The Flax Fields', 'site', -1, 217, 9, 0, 'linen'],
  ],
  ember: [
    ['ember', 'Emberhall', 'capital', -315, 300, 46, 0, 'star'],
    ['needle', 'Needle', 'free', -300, 147, 15, 1, 'bridge'],
    ['blackforge', 'Blackforge', 'castle', -419, 246, 20, 1, 'cliff'],
    ['emberwatch', 'Emberwatch', 'castle', -188, 158, 20, 0, 'hill'],
    ['sunken_gate', 'The Sunken Gate', 'ruin', -397, 427, 15, 0],
    ['cinderwick', 'Cinderwick', 'village', -422, 327, 13, 1],
    ['hotwell', 'Hotwell', 'village', -243, 138, 13, 1],
    ['smokeford', 'Smokeford', 'village', -154, 115, 13, 1],
    ['obsidian_row', 'Obsidian Row', 'village', -250, 383, 13, 0],
    ['fig_terrace', 'Fig Terrace', 'village', -336, 382, 13, 0],
    ['anvil_bay', 'Anvil Bay', 'village', -160, 250, 13, 0],
    ['ashmeadow', 'Ashmeadow', 'village', -293, 403, 13, 0],
    ['kilnby', 'Kilnby', 'village', -219, 317, 13, 0],
    ['bronze_pits', 'The Bronze Pits', 'site', -224, 422, 9, 0, 'stone'],
    ['olive_terraces', 'The Olive Terraces', 'site', -259, 197, 9, 0, 'food'],
    ['brimstone_vents', 'The Brimstone Vents', 'site', -359, 138, 9, 1, 'stone'],
    ['tile_kilns', 'The Tile Kilns', 'site', -178, 319, 9, 0, 'tiles'],
    ['red_ore', 'The Red Ore', 'site', -376, 384, 9, 0, 'iron'],
  ],
  fen: [
    ['fen', 'Thornwater', 'capital', -320, -50, 46, 0, 'marsh'],
    ['thornkeep', 'Thornkeep', 'castle', -421, -109, 20, 1, 'harbour'],
    ['reedhall', 'Reedhall', 'castle', -260, 57, 20, 1, 'river'],
    ['drowned_chapel', 'The Drowned Chapel', 'ruin', -151, -135, 15, 1],
    ['mossley', 'Mossley', 'village', -428, -22, 13, 1],
    ['lantern_fen', 'Lantern Fen', 'village', -302, 90, 13, 1],
    ['eelbrook', 'Eelbrook', 'village', -348, 92, 13, 1],
    ['otterham', 'Otterham', 'village', -268, -154, 13, 0],
    ['deepwood', 'Deepwood', 'village', -215, 11, 13, 1],
    ['willowend', 'Willowend', 'village', -407, 74, 13, 0],
    ['fernhollow', 'Fernhollow', 'village', -208, -59, 13, 1],
    ['toadstool', 'Toadstool', 'village', -350, -170, 13, 0],
    ['old_oaks', 'The Old Oaks', 'site', -415, 18, 9, 0, 'wood'],
    ['dye_gardens', 'The Dye Gardens', 'site', -298, -190, 9, 0, 'dyes'],
    ['amber_shore', 'The Amber Shore', 'site', -392, -205, 9, 0, 'amber'],
    ['boar_woods', 'The Boar Woods', 'site', -240, -86, 9, 0, 'food'],
    ['bog_iron', 'The Bog Iron', 'site', -332, -116, 9, 0, 'iron'],
  ],
  sea: [
    ['sea', 'Ebbhaven', 'capital', 0, 0, 34, 1, 'harbour'], // 34, not 40: it covered Anchor Bay
    ['gullwatch', 'Gullwatch', 'castle', 52, 32, 15, 1, 'cliff'],
    ['tidewall', 'Tidewall', 'castle', -128, -59, 15, 1, 'ring'],
    ['lost_lighthouse', 'The Lost Lighthouse', 'ruin', 65, -16, 10, 1],
    ['shellwick', 'Shellwick', 'village', 114, -73, 10, 1],
    ['anchor_bay', 'Anchor Bay', 'village', 5, 46, 10, 1],
    ['lobster_cove', 'Lobster Cove', 'village', 102, 67, 10, 1],
    ['netmend', 'Netmend', 'village', -30, 43, 10, 1],
    ['saltreach', 'Saltreach', 'village', -32, -41, 10, 1],
    ['pearl_row', 'Pearl Row', 'village', -8, -50, 10, 1],
    ['stormhaven', 'Stormhaven', 'village', -110, 89, 10, 1],
    ['low_harbour', 'Low Harbor', 'village', -76, -7, 10, 1],
    ['pearl_beds', 'The Pearl Beds', 'site', -121, -85, 9, 1, 'pearls'],
    ['shipwood', 'Shipwood', 'site', 133, 70, 9, 1, 'wood'],
    ['oyster_banks', 'The Oyster Banks', 'site', 29, -47, 9, 1, 'food'],
    ['white_cliffs', 'The White Cliffs', 'site', -64, -34, 9, 1, 'stone'],
    ['wreck_fields', 'The Wreck Fields', 'site', -88, 81, 9, 1, 'iron'],
  ],
};

// share of the land a place counts for; all together 896
export const WEIGHT = { capital: 30, free: 14, castle: 14, ruin: 5, village: 4, site: 2 };

// Nine shapes for the 28 walled places, never the same twice in a region.
// { name, words, ground, rings, gates, ways: [[approach, how hard 1..5, words, only if?]], best, bad, tip, high? }
// ground: mound terraces river quay flat rock marsh strait banks · high: tiles the inner ground stands above the outer (terraces: each step)
// only if: { night, season, ships, wood, engineers, men, open: 'wall' (the guns must have opened one), half: 1 (one half is yours) }
// best, bad: ring guns mine storm (ways of a siege) or fleet climb winter half ram split · tip: the two sentences on the card once it is scouted
export const FORTPLAN = {
  hill: {
    name: 'Hill keep',
    words: 'High on a mound, one winding road',
    ground: 'mound',
    high: 9,
    rings: 2,
    gates: 1,
    ways: [
      ['road', 4, 'Up the winding road to the gate'],
      ['back', 3, 'The steep back, ladders only'],
      ['under', 2, 'Under the hill', { engineers: 1 }],
    ],
    best: 'mine',
    bad: 'ram',
    tip: 'Dig under the hill. Horses and rams are no use on that road.',
  },
  terrace: {
    name: 'Steps',
    words: 'Three terraces, each higher than the last',
    ground: 'terraces',
    high: 4,
    rings: 3,
    gates: 2,
    ways: [
      ['lower', 2, 'The lower gate'],
      ['stairs', 4, 'Up the stairs, once the lower gate is yours'],
      ['goats', 3, 'The goat path around the side'],
    ],
    best: 'guns',
    bad: 'storm',
    tip: 'Guns work well, one terrace at a time. One quick assault will not take it.',
  },
  river: {
    name: 'River bend',
    words: 'Water on three sides',
    ground: 'river',
    rings: 1,
    gates: 1,
    ways: [
      ['neck', 4, 'The short wall across the neck'],
      ['ford', 3, 'Through the water at night', { night: 1 }],
      ['mill', 2, 'The mill gate'],
    ],
    best: 'guns',
    bad: 'ring',
    tip: 'Guns work well. Starving them out works poorly: the river feeds them.',
  },
  harbour: {
    name: 'Harbor wall',
    words: 'Half the ring is a dock',
    ground: 'quay',
    rings: 1,
    gates: 2,
    ways: [
      ['land', 3, 'The land gate'],
      ['sea', 2, 'The sea wall, from ships', { ships: 1 }],
      ['beach', 3, 'Along the beach at low tide'],
    ],
    best: 'fleet',
    bad: 'ring',
    tip: 'Close it by land and by sea together. Without your ships outside, nobody here goes hungry.',
  },
  ring: {
    name: 'Double ring',
    words: 'Two walls on open ground',
    ground: 'flat',
    rings: 2,
    gates: 2,
    ways: [
      ['outer', 2, 'The outer gate'],
      ['run', 5, 'The run between the walls to the inner gate'],
      ['breach', 3, 'A breach through both walls', { open: 'wall' }],
    ],
    best: 'ring',
    bad: 'storm',
    tip: 'Starving them out and guns work well. Do not rush in after the first gate: the second one stands somewhere else.',
  },
  cliff: {
    name: 'Cliff back',
    words: 'A high wall in front, a cliff behind',
    ground: 'rock',
    high: 6,
    rings: 1,
    gates: 1,
    ways: [
      ['front', 5, 'The high front wall'],
      ['cliff', 2, 'Up the cliff at night, twenty climbers', { night: 1, men: 20 }],
    ],
    best: 'climb',
    bad: 'ram',
    tip: 'Climb the cliff by night, or let them go hungry. Rams and towers break on the front.',
  },
  marsh: {
    name: 'Marsh causeway',
    words: 'Marsh all around, one dam',
    ground: 'marsh',
    rings: 1,
    gates: 1,
    ways: [
      ['dam', 5, 'Along the narrow dam'],
      ['rafts', 3, 'On rafts and bundles of reeds', { wood: 60 }],
      ['ice', 1, 'Over the frozen marsh', { season: 'winter' }],
    ],
    best: 'winter',
    bad: 'guns',
    tip: 'Come in winter, when the marsh is ice, or bring fire. Armored soldiers and siege machines sink.',
  },
  bridge: {
    name: 'Bridge town',
    words: 'Two halves, water between',
    ground: 'strait',
    rings: 2,
    gates: 2,
    ways: [
      ['near', 3, 'The half on this side'],
      ['far', 3, 'The half on the other side'],
      ['bridge', 2, 'Over the bridge from inside', { half: 1 }],
    ],
    best: 'half',
    bad: 'split',
    tip: 'Take the weaker half first, then cross the bridge. Do not divide a small army.',
  },
  star: {
    name: 'Star banks',
    words: 'Low banks of earth, no blind spots',
    ground: 'banks',
    rings: 1,
    gates: 1,
    ways: [
      ['point', 4, 'Any point of the star'],
      ['open', 2, 'A point the guns have opened', { open: 'wall' }],
    ],
    best: 'mine',
    bad: 'ladders',
    tip: 'Mines and guns work well. Ladders without guns only cost men.',
  },
};

// Which way the land gate of each walled place looks. Its back lies to the water, the river or the rock that its plan needs.
export const FACING = {
  ...{
    frost: 'S',
    rimegard: 'S',
    whalefort: 'W',
    stone: 'S',
    firth: 'E',
    greywatch: 'E',
    hammerhall: 'S',
    horse: 'W',
    windhold: 'E',
    spearfield: 'S',
  },
  ...{ star: 'W', horn: 'W', saltgate: 'S', duneguard: 'E', crown: 'W', sound: 'W', swanhold: 'W', oakenshaw: 'N', ember: 'E', needle: 'S' },
  ...{ blackforge: 'E', emberwatch: 'W', fen: 'E', thornkeep: 'N', reedhall: 'S', sea: 'W', gullwatch: 'W', tidewall: 'S' },
};

// Every place of the land for this player: [{ id, atlas, region, name, kind, x, y, r, coast, good, plan, free }].
// His capital is `home`; the capitals of the others and the free cities are castles, as in all older code. atlas = id in PLACES.
export function places_for(kingdom, k = LAND_K) {
  const out = [];
  for (const region in PLACES)
    for (const [id, name, kind, x, y, r, coast, x7 = ''] of PLACES[region]) {
      const walled = kind === 'capital' || kind === 'castle' || kind === 'free',
        mine = id === kingdom && kind === 'capital';
      out.push({
        id: mine ? 'home' : id,
        atlas: id,
        region,
        name,
        kind: mine ? 'home' : walled ? 'castle' : kind,
        capital: kind === 'capital',
        free: kind === 'free',
        x: x * k,
        y: y * k,
        r,
        coast: !!coast,
        good: walled ? '' : x7,
        plan: walled ? x7 : '',
      });
    }
  return out;
}
// The place a table means.
export const place = (c, id) => c.places.get(id && id === c.me ? 'home' : id) || null;
// Atlas id of the strong castle of the player's own region, the first real siege: the one without a coast, else the farther one.
export function first_siege(c) {
  const all = PLACES[c.me];
  if (!all) return '';
  const cap = all.find((p) => p[2] === 'capital'),
    far = (p) => Math.hypot(p[3] - cap[3], p[4] - cap[4]);
  return all.filter((p) => p[2] === 'castle').sort((a, b) => a[6] - b[6] || far(b) - far(a))[0][0];
}
