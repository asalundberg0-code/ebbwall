// Outside the old valley. Keep its boundary fixed even if another land is added later.
import { G, smooth, makeNoise, makeRng } from './world.js';

export const VALLEY = 248;
export const SIZE = 496;
export const RULES = {
  weight: { home: 12, castle: 28, village: 2, ruin: 3, site: 1 },
  leaguePercent: 37, earliest: 7800, years: 5, yearsWithoutCastle: 7.5, warningDays: 3,
  road: 2,
  // Shares of the land at which the lords change their ways (in every 100 fields).
  uneasy: 15, hiring: 20, bold: 25, noTruce: 30,
  // The last war was made for four lords. With more of them each sends fewer men, and each that falls frightens the rest less.
  gather: 330, host: n => n <= 4 ? .62 - .065 * n : 1.44 / n, fright: (gone, of) => gone * 4 / of
};

// Lords who are ladies, and what the three new lords say. The words follow their own nature, so they stand beside them.
const LADIES = new Set(['fen', 'mere', 'holt']);
export const lady = l => LADIES.has(l.id);
const SAYS = {
  mere: { gift: 'Your clerk writes well. Bring wool by barge and I will keep the gate cheap.', scorn: 'Your coffers rattle like pebbles in a tin cup. Shall I lend you a coin?', war: 'Chains are drawn across the weir, so send boats only if you swim well.', lost: 'Take the toll book, friend. Mind the blue page; those debtors pay.' },
  holt: { gift: 'Keep to the wide path when you visit, for the east moss hides pits.', scorn: 'How can a host clang so loud and still get lost by a hedge?', war: 'Bring lanterns and loud drums. My lads enjoy an easy mark in the brush.', lost: 'You won the clearing, fairly enough; keep your carts off my ash grove.' },
  tor: { gift: 'Bring thick cloaks if you ride up here. My roof leaks only when it rains.', scorn: 'Soft boots, soft lard, soft words. Does anyone below walk uphill?', war: 'Count the stairs, lowlander; my boys are few, yet they stand still.', lost: 'You climbed past good iron. Have the hall, just do not burn my dairy shed.' },
};
export const said = (l, what) => SAYS[l.id] ? ` "${SAYS[l.id][what]}"` : '';

const castle = (id, name, x, y, front) => ({ id, name, kind: 'castle', at: [x, y], r: 24, front, w: 18, owner: id, lord: id, style: id });
const village = (id, name, x, y) => ({ id, name, kind: 'village', at: [x, y], r: 13, w: 0 });
const site = (id, name, x, y, r, good) => ({ id, name, kind: 'site', at: [x, y], r, good });
export const OUTER = [
  castle('mere', 'Weirhouse', -180, 182, Math.PI),
  castle('holt', 'Coppice Hall', -103, -188, 0),
  castle('tor', 'Saddlewall', 208, -14, -Math.PI / 2),
  village('charwell', 'Charwell', -209, -151),
  village('brambly', 'Brambly', -88, -140),
  village('flaxham', 'Flaxham', -46, -205),
  village('tallowbrook', 'Tallowbrook', -211, 12),
  village('rushford', 'Rushford', -141, -25),
  village('millcroft', 'Millcroft', -104, 174),
  village('oatfold', 'Oatfold', 61, 175),
  village('butterhill', 'Butterhill', 105, -174),
  village('kilnhead', 'Kilnhead', 202, -125),
  village('rookton', 'Rookton', 203, 133),
  site('blackwood', 'Blackwood', -139, -190, 22, 'wood'),
  site('vein', 'Iron Steps', 181, -76, 8, 'iron'),
  site('scar', 'The White Scar', 134, 76, 10, 'stone'),
  site('downs', 'Barley Downs', 100, 204, 18, 'food')
];
export const NEW_LINKS = [
  ['charwell','blackwood'], ['blackwood','holt'], ['charwell','forest'], ['forest','brambly'],
  ['brambly','holt'], ['holt','flaxham'], ['flaxham','sedge'], ['brambly','sedge'],
  ['flaxham','butterhill'], ['butterhill','northmere'], ['butterhill','hills'], ['hills','iron'],
  ['charwell','tallowbrook'], ['tallowbrook','rushford'], ['rushford','harrowby'], ['rushford','forest'],
  ['tallowbrook','mere'], ['mere','millcroft'], ['millcroft','home'], ['millcroft','oatfold'],
  ['oatfold','southwold'], ['oatfold','downs'], ['downs','scar'], ['scar','redfield'], ['scar','farmland'],
  ['butterhill','kilnhead'], ['kilnhead','vein'], ['vein','tor'], ['vein','hills'],
  ['tor','rookton'], ['rookton','scar'], ['rookton','downs']
];
export const FIELDS = [[100,204,32,.5], [59,179,35,.4], [-88,191,32,.4], [98,-177,27,.35]];
export const PASSES = [-94, 88], FORDS = [-192, 26], SPANS = [-118, -12];
export const brook = y => -173 + 5 * Math.sin(y * .045) + 2 * Math.cos(y * .1);
export const ridge = y => 153 + 5 * Math.cos(y * .06) + 2 * Math.sin(y * .14);
const rocks = [[137,88,6], [183,65,9], [-217,-68,10], [63,-207,12], [-79,214,6]];
const ore = [[181,-76,5], [216,88,5], [-132,-150,4], [-134,194,4]];

// Fill only the added rows and columns. The same waterline shapes the banks and the bed.
export function outside(w, river, fine) {
  const N = w.N, H = w.HALF, edge = VALLEY / 2, hill = makeNoise(36, .03);
  const clearings = OUTER.filter(p => p.kind !== 'site');
  for (let j = 0; j <= N; j++) {
    const y = j - H, stream = brook(y), spine = ridge(y), ford = FORDS.some(v => Math.abs(v - y - .5) < 2);
    const span = SPANS.some(v => Math.abs(v - y - .5) < 2), bridge = Math.abs(Math.abs(y + .5) - 174) < 2;
    const pass = Math.min(...PASSES.map(v => Math.abs(y - v)));
    const shape = i => {
      const x = i - H, e = Math.max(Math.abs(x), Math.abs(y)), t = j * N + i;
      if (e < edge) return;
      const ripple = fine(x, y), d = Math.abs(x - spine), peak = smooth(4, 18, pass) * (1 - smooth(0, 18, d));
      const lake = (Math.sqrt(((x + 181) / 42) ** 2 + ((y - 94) / 50) ** 2) - 1) * 42 + ripple * 4;
      const branch = y < 80 ? Math.abs(x - stream) : Infinity, main = Math.abs(x - river[j]);
      const water = Math.min(main, branch, lake + 2.6);
      if (e > edge) {
        let h = 1.6 + 2.6 * hill(x, y) + .5 * ripple + 4 * (1 - smooth(edge, edge + 23, e));
        for (const q of clearings) {
          const dx = x - q.at[0], dy = y - q.at[1];
          if (Math.abs(dx) < q.r + 16 && Math.abs(dy) < q.r + 16) h *= smooth(q.r, q.r + 16, Math.sqrt(dx * dx + dy * dy));
        }
        h += peak * (14 + 6 * ripple);
        w.hmap[j * (N + 1) + i] = h * smooth(3, 16, water) - 1.3 * (1 - smooth(1.4, 3.8, water));
      }
      if (i === N || j === N || Math.max(Math.abs(x + .5), Math.abs(y + .5)) < edge) return;
      let g = G.GRASS;
      if (Math.abs(x + .5 - (river[j] + river[j + 1]) / 2) < 2.6) g = bridge ? G.BRIDGE : G.RIVER;
      else if (lake < 0) g = G.RIVER;
      else if (y < 80 && Math.abs(x + .5 - stream) < 2.6) g = span ? G.BRIDGE : ford ? G.MARSH : G.RIVER;
      else if (pass > 4 && d < 7 + 4 * ripple || rocks.some(q => Math.abs(x-q[0]) < 1.4 * q[2] && Math.abs(y-q[1]) < 1.4 * q[2] && (x-q[0])**2 + (y-q[1])**2 < (q[2] * (1 + .4 * ripple))**2)) g = G.ROCK;
      else if (ore.some(([a,b,r]) => (x-a)**2 + (y-b)**2 < r*r)) w.ore.push({ x: x + .5, y: y + .5 });
      w.ground[t] = g;
    };
    for (let i = 0; i <= N; i++) shape(i);
  }
  for (const y of [-174,174,...SPANS]) w.bridges.push({ p: { x: SPANS.includes(y) ? brook(y) : river[y + H], y }, angle: Math.PI / 2, len: 6 });
}

// Independent stream so every old tree keeps its index, including stumps.
export function forest(w, taken) {
  const rnd = makeRng(w.seed * 547 + 51), noise = makeNoise(732, .034);
  for (let i = 0; i < 65000; i++) {
    const x = Math.round((rnd() - .5) * (w.N - 2) * 100) / 100, y = Math.round((rnd() - .5) * (w.N - 2) * 100) / 100;
    if (Math.max(Math.abs(x), Math.abs(y)) <= VALLEY / 2 || w.ground_at({x,y}) !== G.GRASS) continue;
    const deep = ((x + 122) / 106) ** 2 + ((y + 175) / 75) ** 2;
    const luck = rnd(), wood = .92 * (1 - smooth(.42,1,deep));
    if (luck > .04 + .22 + wood || luck > .04 + .22 * smooth(.1,.5,noise(x,y)) + wood) continue;
    if (FIELDS.some(([a,b,r]) => (x-a)**2 + (y-b)**2 < r*r)) continue;
    if (OUTER.some(q => q.kind !== 'site' && (x-q.at[0])**2 + (y-q.at[1])**2 < q.r*q.r)) continue;
    const cell = Math.floor(x / 1.5) * 1000 + Math.floor(y / 1.5);
    if (taken.has(cell)) continue;
    taken.add(cell);
    w.spots.push({x, y, i: w.spots.length, g: 100, s: 1});
  }
}
