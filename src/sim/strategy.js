// Strategies are data: small scripts the general runs (docs/full/war.md 6.2), and Script, which runs them. The plan itself is in plan.js.
//   STRATS[id] = { name, words, kinds, from, to, beats, put, form, hero, script, use, vs, like, odds, arrows }
//     kinds: field storm hold land · from, to: ages · beats: the strategies it is an answer to (the row of answers of war.md 6.2, read backwards)
//     put: role -> zones its men are shared out to · form: role -> shape · hero: his zone
//     use, vs: what a share of 1 of a role on our side, on theirs is worth to it, for plan_auto · like: ground it wants (hill wood night)
//     arrows: [from zone, how, to], for the picture on the planning screen. how: walk run round wait shoot back · to: FL FC FR (theirs), BC, f1 f2 (ways in), keep
//   script: steps [when, who, do, more], each once, in any order.
//     when: start · t:30 · gap:20 (somebody nearer than) · shot:15 (we have shot so long) · hold:20 (our front has been hand to hand so long) ·
//           weak or weak:L (a foe group shaken; L M R as we look) · broke (a foe line ran) · hit or hit:FC (one of ours shaken) · open (a way through the wall) ·
//           foe:raider (that job is seen) · win (1.5 times as strong) · engine:12 (their engine so near to a wall of ours) · help (friends came)
//     who:  a zone, a role, an engine, front back wings men engines (all but throwers) all hero; several with +
//     do:   what they keep doing until another step tells them otherwise, see DUTY below
// To the left and right are always as this side looks at the other.
import { V, dist, clamp } from './piece.js';
import { role_of, row_of, wheel, heads } from './units.js';
import { WAITING, wait_bank } from './forts.js';

// ---------------------------------------------------------------- where men can stand
// x tiles along the front to the right, y backwards. hide: looks for a wood of its own (stand_at). way: at the way in of that number. kinds: which plans use it.
const Z = (name, x, y, kinds, more = {}) => ({ name, x, y, kinds: kinds.split(' '), ...more });
export const ZONES = {
  FL: Z('Front left', -14, 0, 'field land'),
  FC: Z('Front middle', 0, 0, 'field land'),
  FR: Z('Front right', 14, 0, 'field land'),
  WL: Z('Far left', -30, 3, 'field land'),
  WR: Z('Far right', 30, 3, 'field land'),
  BL: Z('Behind, left', -13, 8, 'field land'),
  BC: Z('Behind, middle', 0, 8, 'field land'),
  BR: Z('Behind, right', 13, 8, 'field land'),
  S1: Z('At the main way in', -9, 0, 'storm', { way: 0 }),
  S2: Z('At the second way in', 12, 0, 'storm', { way: 1 }),
  G1: Z('With the engines', 0, 7, 'storm'),
  P1: Z('On the walls, main way', 0, 0, 'hold', { way: 0 }),
  P2: Z('On the walls, second way', 0, 0, 'hold', { way: 1 }),
  P3: Z('On the walls, third way', 0, 0, 'hold', { way: 2 }),
  YD: Z('In the yard', 0, 0, 'hold'),
  RS: Z('Reserve', 0, 18, 'field storm hold land'),
  HD: Z('Hidden', -24, 2, 'field land hold', { hide: 34 }),
};
export const zones_of = (kind) => Object.keys(ZONES).filter((z) => ZONES[z].kinds.includes(kind));
// Where a zone lies in this battle, as ZONES says it. Hidden men look for a wood of their own, or a fold in the ground, not before our line; else they stand far out.
export function zone_at(b, z, p, dir) {
  const o = ZONES[z];
  if (!o.hide) return o;
  const trees = b.w.trees || [],
    F = trees.filter((q) => dist(q, p) < o.hide + 6);
  let best = null,
    bv = -Infinity;
  for (let y = -12; y <= 14; y += 4)
    for (let x = -o.hide; x <= o.hide; x += 4) {
      if (Math.abs(x) < 14 || Math.hypot(x, y) > o.hide) continue;
      const q = V(p.x - dir.y * x - dir.x * y, p.y + dir.x * x - dir.y * y);
      if (Math.max(Math.abs(q.x), Math.abs(q.y)) > 54) continue;
      let n = 0;
      for (const t of F) if (Math.abs(t.x - q.x) < 5 && Math.abs(t.y - q.y) < 5) n++;
      const deep = b.w.height ? b.w.height(p) - b.w.height(q) : 0,
        v = n + (deep > 1.2 ? 5 : 0) - Math.abs(x) * 0.1 - Math.abs(y) * 0.1;
      if ((n > 5 || deep > 1.2) && v > bv) {
        bv = v;
        best = { x, y };
      }
    }
  return best || o;
}
const FRONT = ['FL', 'FC', 'FR'],
  BACK = ['BL', 'BC', 'BR'],
  WINGS = ['WL', 'WR'];

// ---------------------------------------------------------------- the strategies
// Where a job stands if a strategy does not say otherwise.
const FIELD = {
    ...{
      line: ['FC', 'FL', 'FR'],
      assault: ['FC', 'RS'],
      hunter: ['FL', 'FR'],
      shot: ['BC', 'BL', 'BR'],
      pierce: ['BL', 'BR'],
      shock: ['WL', 'WR'],
      raider: ['WL', 'WR'],
    },
    ...{ scout: ['BC'], engineer: ['BC'], gun: ['BC'], siege: ['BC'], sky: ['BC'] },
  },
  STORM = {
    ...{ line: ['S1', 'S2'], assault: ['S1', 'S2'], hunter: ['S1', 'RS'], shot: ['G1'], pierce: ['G1'], shock: ['RS'], raider: ['RS'] },
    ...{ scout: ['G1'], engineer: ['S1'], gun: ['G1'], siege: ['G1'], sky: ['G1'] },
  },
  HOLD = {
    ...{
      line: ['P1', 'P2', 'YD'],
      assault: ['YD', 'RS'],
      hunter: ['YD'],
      shot: ['P1', 'P2', 'P3'],
      pierce: ['P1', 'P2'],
      shock: ['YD'],
      raider: ['YD'],
    },
    ...{ scout: ['RS'], engineer: ['RS'], gun: ['P1', 'P2'], siege: ['RS'], sky: ['RS'] },
  };
const row = (name, words, o) => ({
  kinds: ['field', 'land'],
  from: 1,
  to: 7,
  beats: [],
  form: {},
  edge: 1,
  hero: 'RS',
  use: {},
  vs: {},
  like: {},
  arrows: [],
  ...o,
  name,
  words,
});
const S = (name, words, o) => row(name, words, { ...o, put: { ...FIELD, ...o.put } }),
  T = (name, words, o) => row(name, words, { kinds: ['storm'], ...o, put: { ...STORM, ...o.put } }),
  H = (name, words, o) => row(name, words, { kinds: ['hold'], hero: 'YD', ...o, put: { ...HOLD, ...o.put } });

export const STRATS = {
  // ------------------------------------------------ in the open
  hold: S('Hold the line', 'Let them come. Best on a hill.', {
    beats: ['wings', 'rush', 'trap'],
    put: { hunter: ['WL', 'WR'], assault: ['FC', 'RS'], shock: ['RS'], raider: ['WL', 'WR'] },
    form: { line: 'shields', assault: 'shields' },
    hero: 'FC',
    edge: 0.95,
    script: [
      ['start', 'front', 'stand'],
      ['start', 'back', 'shoot', 'stay'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['hit', 'RS', 'plug'],
      ['hold:16', 'front', 'form', 'line'],
      ['hold:6', 'RS', 'attack'],
      ['hold:9', 'wings', 'charge', 'side'],
      ['win', 'all', 'attack'],
    ],
    use: { line: 0.5, hunter: 0.6, shot: 0.2 },
    vs: { shock: 0.6, raider: 0.4, shot: -0.8 },
    like: { hill: 0.4 },
    arrows: [
      ['FC', 'wait', 'FC'],
      ['BC', 'shoot', 'FC'],
    ],
  }),
  press: S('Walk in', 'Slow and sure, all together.', {
    beats: ['oneside'],
    form: { line: 'shields', assault: 'shields' },
    script: [
      ['start', 'front', 'walk', 14],
      ['start', 'back', 'shoot'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 10],
      ['shot:15', 'front', 'attack'],
      ['gap:9', 'front', 'attack'],
      ['shot:15', 'front', 'form', 'line'],
      ['gap:9', 'front', 'form', 'line'],
      ['hold:5', 'RS', 'attack'],
      ['hold:7', 'wings', 'charge', 'side'],
    ],
    use: { line: 0.4, assault: 0.5 },
    vs: { line: 0.2 },
    arrows: [
      ['FL', 'walk', 'FL'],
      ['FC', 'walk', 'FC'],
      ['FR', 'walk', 'FR'],
    ],
  }),
  anvil: S('Hammer and anvil', 'The front holds them, the wings strike their back.', {
    beats: ['press'],
    edge: 1.06,
    script: [
      ['start', 'front', 'walk', 10],
      ['start', 'back', 'shoot'],
      ['start', 'wings', 'wing'],
      ['start', 'RS', 'follow', 9],
      ['gap:11', 'front', 'attack'],
      ['hold:3', 'wings', 'round'],
      ['hold:9', 'RS', 'attack'],
    ],
    use: { shock: 0.9, raider: 0.8, line: 0.3 },
    vs: { hunter: -0.5, shot: 0.3 },
    arrows: [
      ['FC', 'walk', 'FC'],
      ['WL', 'round', 'BC'],
      ['WR', 'round', 'BC'],
    ],
  }),
  wings: S('Both wings', 'Horses first, at their archers.', {
    beats: ['anvil', 'shoot'],
    edge: 0.94,
    script: [
      ['start', 'wings', 'charge', 'shot'],
      ['start', 'front', 'run', 18],
      ['start', 'back', 'shoot'],
      ['start', 'RS', 'follow', 9],
      ['gap:18', 'front', 'attack'],
      ['hold:8', 'RS', 'attack'],
    ],
    use: { shock: 1, raider: 1 },
    vs: { shot: 0.8, gun: 0.8, hunter: -0.9 },
    arrows: [
      ['WL', 'run', 'BC'],
      ['WR', 'run', 'BC'],
      ['FC', 'walk', 'FC'],
    ],
  }),
  oneside: S('One strong side', 'Mass on one side, the other hangs back.', {
    put: { line: ['FR', 'FC', 'FR', 'FL'], assault: ['FR'], hunter: ['FL'], shot: ['BR', 'BC'], pierce: ['BR'], shock: ['WR'], raider: ['WR', 'WL'] },
    script: [
      ['start', 'FR', 'walk', 13],
      ['gap:14', 'FR', 'attack'],
      ['start', 'BR+BC', 'shoot'],
      ['start', 'WR', 'wing'],
      ['start', 'FC', 'walk', 10],
      ['start', 'FL+WL+BL', 'refuse', 8],
      ['start', 'RS', 'follow', 9],
      ['hold:4', 'WR', 'charge', 'side'],
      ['hold:7', 'FC+RS', 'attack'],
      ['weak:R', 'all', 'attack'],
      ['hold:14', 'all', 'attack'],
    ],
    use: { assault: 0.6, line: 0.3 },
    vs: { line: 0.4 },
    arrows: [
      ['FR', 'run', 'FR'],
      ['WR', 'round', 'FR'],
      ['FL', 'wait', 'FL'],
    ],
  }),
  trap: S('Step back', 'Give ground, then close on them.', {
    beats: ['rush', 'split'],
    put: { assault: ['HD', 'RS'], shock: ['BL', 'BR'], raider: ['BL', 'BR'] },
    form: { line: 'shields', assault: 'line' },
    script: [
      ['start', 'front', 'stand'],
      ['start', 'back', 'shoot', 'stay'],
      ['start', 'shock+raider', 'follow', 11],
      ['start', 'HD', 'hide'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['gap:24', 'front+shot+pierce', 'back', 10],
      ['hold:3', 'wings+HD+shock+raider', 'charge', 'side'],
      ['hold:3', 'RS+front', 'attack'],
      ['hold:14', 'front', 'form', 'line'],
      ['broke', 'all', 'attack'],
    ],
    use: { shock: 0.4, raider: 0.4, assault: 0.3 },
    vs: { shock: 0.4, assault: 0.5, shot: -0.7 },
    like: { wood: 0.3 },
    arrows: [
      ['FC', 'back', 'FC'],
      ['WL', 'run', 'FL'],
      ['WR', 'run', 'FR'],
    ],
  }),
  shoot: S('Shoot first', 'Stay away and wear them down.', {
    beats: ['hold', 'trap'],
    put: { shot: ['FL', 'FC', 'FR'], pierce: ['FL', 'FR'], line: ['BL', 'BC', 'BR'], hunter: ['BL', 'BR'], assault: ['BC'], gun: ['BC'] },
    form: { shot: 'loose' },
    edge: 1.12,
    script: [
      ['start', 'front', 'shoot', 'far'],
      ['start', 'back', 'follow', 6],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['gap:15', 'back+RS', 'attack'],
      ['hold:4', 'wings', 'charge', 'side'],
      ['t:75', 'back+wings+RS', 'attack'],
      ['broke', 'back+wings+RS', 'attack'],
    ],
    use: { shot: 1, pierce: 0.6, gun: 0.8 },
    vs: { shock: -0.7, raider: -0.8, line: 0.6 },
    arrows: [
      ['FC', 'shoot', 'FC'],
      ['FL', 'shoot', 'FL'],
      ['FR', 'shoot', 'FR'],
    ],
  }),
  rush: S('All at once', 'Run in before they are ready.', {
    beats: ['shoot'],
    put: { assault: ['FC', 'FL', 'FR'], line: ['FL', 'FR', 'FC'], hunter: ['FC'] },
    form: { line: 'loose' },
    hero: 'FC',
    edge: 0.95,
    script: [
      ['start', 'men', 'run', 26],
      ['start', 'back', 'shoot'],
      ['start', 'wings', 'wing'],
      ['gap:26', 'men', 'charge'],
      ['gap:26', 'wings', 'charge', 'side'],
    ],
    use: { assault: 0.8, shock: 0.4 },
    vs: { shot: 0.9, gun: 0.7, line: -0.4 },
    arrows: [
      ['FL', 'run', 'FL'],
      ['FC', 'run', 'FC'],
      ['FR', 'run', 'FR'],
    ],
  }),
  split: S('Break the middle', 'A wedge through the center.', {
    beats: ['oneside', 'hold'],
    put: { assault: ['FC'], shock: ['FC'], line: ['FL', 'FR', 'RS'], raider: ['RS'] },
    form: { assault: 'wedge', shock: 'wedge' },
    hero: 'FC',
    edge: 1.07,
    script: [
      ['start', 'FC', 'walk', 14],
      ['start', 'FL+FR', 'walk', 16],
      ['start', 'back', 'shoot'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 8],
      ['gap:16', 'FC', 'charge', 'mid'],
      ['hold:3', 'RS', 'charge', 'mid'],
      ['hold:8', 'FL+FR+wings', 'attack'],
    ],
    use: { shock: 0.8, assault: 0.7 },
    vs: { line: 0.3, hunter: -0.4 },
    arrows: [
      ['FC', 'run', 'FC'],
      ['RS', 'run', 'BC'],
    ],
  }),
  wait: S('Lie in wait', 'Hide and strike first. Needs woods.', {
    beats: ['press', 'wings', 'oneside'],
    put: { line: ['FC', 'FL', 'FR'], assault: ['HD'], shock: ['HD'], raider: ['HD', 'WR'] },
    script: [
      ['start', 'front', 'stand'],
      ['start', 'back', 'shoot', 'stay'],
      ['start', 'HD', 'hide'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['hold:3', 'HD', 'charge', 'side'],
      ['hold:12', 'all', 'attack'],
    ],
    use: { assault: 0.5, shock: 0.4 },
    vs: { scout: -9 },
    like: { wood: 1 },
    arrows: [
      ['HD', 'run', 'FL'],
      ['FC', 'wait', 'FC'],
    ],
  }),
  volley: S('Rolling volleys', 'Rank after rank fires.', {
    from: 2,
    beats: ['rush', 'split', 'hold'],
    put: { line: ['FC', 'FL', 'FR'], shot: ['FL', 'FR'] },
    script: [
      ['start', 'front', 'walk', 13],
      ['start', 'back', 'shoot'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['gap:15', 'front', 'volley'],
      ['weak', 'RS+wings', 'charge'],
      ['broke', 'all', 'attack'],
    ],
    use: { line: 1, shot: 0.4 },
    vs: { gun: -0.8, assault: 0.3 },
    arrows: [
      ['FC', 'shoot', 'FC'],
      ['FL', 'shoot', 'FL'],
      ['FR', 'shoot', 'FR'],
    ],
  }),
  creep: S('Creeping fire', 'Shells walk ahead of your men.', {
    from: 3,
    beats: ['depth', 'hold', 'volley'],
    script: [
      ['start', 'gun', 'shoot'],
      ['start', 'back', 'shoot'],
      ['start', 'front', 'walk', 22],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 10],
      ['shot:18', 'front', 'attack'],
      ['hold:10', 'RS+wings', 'attack'],
    ],
    use: { gun: 1, line: 0.3 },
    vs: { gun: 0.3 },
    arrows: [
      ['BC', 'shoot', 'FC'],
      ['FC', 'walk', 'FC'],
    ],
  }),
  depth: S('Defense in depth', 'Thin front, strong second line.', {
    from: 3,
    beats: ['split', 'through', 'press', 'anvil'],
    put: { line: ['RS', 'FC', 'RS'], assault: ['RS'], hunter: ['BL', 'BR'] },
    script: [
      ['start', 'front', 'dig'],
      ['start', 'back', 'shoot', 'stay'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'dig'],
      ['hit', 'front', 'back', 14],
      ['hold:10', 'RS+wings', 'attack'],
      ['win', 'all', 'attack'],
    ],
    use: { line: 0.5, hunter: 0.6, engineer: 0.6 },
    vs: { shock: 0.6, gun: -0.6 },
    arrows: [
      ['FC', 'back', 'FC'],
      ['RS', 'run', 'FC'],
    ],
  }),
  through: S('Breakthrough', 'Tanks punch a hole, the fast ones pour in.', {
    from: 4,
    beats: ['hold', 'creep', 'volley'],
    put: { shock: ['FC'], raider: ['RS'], line: ['FL', 'FR'] },
    script: [
      ['start', 'FC', 'attack', 'mid'],
      ['start', 'back', 'shoot'],
      ['start', 'FL+FR', 'walk', 16],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['hold:5', 'RS', 'round'],
      ['weak', 'all', 'attack'],
      ['t:50', 'FL+FR+wings', 'attack'],
    ],
    use: { shock: 1.2, raider: 0.5 },
    vs: { hunter: -1, line: 0.5 },
    arrows: [
      ['FC', 'run', 'FC'],
      ['RS', 'round', 'BC'],
    ],
  }),
  drop: S('From above', 'Land behind them.', {
    from: 5,
    beats: ['shoot', 'creep', 'depth'],
    put: { assault: ['RS'] },
    script: [
      ['start', 'front', 'walk', 16],
      ['start', 'back', 'shoot'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['t:3', 'RS', 'drop'], // they land while the lines still walk: later, the front of ages 6 and 7 was dead before they came
      ['t:9', 'front+wings', 'attack'],
    ],
    use: { assault: 1 },
    vs: { gun: 0.8, sky: -1 },
    arrows: [
      ['RS', 'run', 'BC'],
      ['FC', 'walk', 'FC'],
    ],
  }),
  swarm: S('Swarm', 'Many small attacks everywhere.', {
    from: 6,
    beats: ['through', 'depth', 'oneside'],
    form: { line: 'loose', assault: 'loose' },
    script: [
      ['start', 'all', 'swarm'],
      ['win', 'all', 'attack'],
    ],
    use: { raider: 0.6, assault: 0.4, line: 0.3 },
    vs: { shock: 0.5, shot: -0.4 },
    arrows: [
      ['FL', 'run', 'FL'],
      ['FC', 'run', 'FC'],
      ['FR', 'run', 'FR'],
    ],
  }),
  skyfall: S('Star fall', 'Strike from orbit, then walk in.', {
    from: 7,
    beats: ['hold', 'press', 'volley'],
    script: [
      ['start', 'front', 'walk', 20],
      ['start', 'back', 'shoot'],
      ['start', 'wings', 'guard'],
      ['start', 'RS', 'follow', 9],
      ['t:3', 'all', 'power:orbital'],
      ['t:9', 'RS', 'drop'],
      ['t:14', 'front+wings', 'attack'],
    ],
    use: { assault: 0.5 },
    arrows: [
      ['RS', 'run', 'BC'],
      ['FC', 'walk', 'FC'],
    ],
  }),

  // ------------------------------------------------ against walls
  gate: T('Straight in', 'One hard blow at the way in.', {
    beats: ['guns'],
    put: { line: ['S1'], assault: ['S1', 'RS'], hunter: ['S1'] },
    form: { line: 'shields', assault: 'shields' },
    script: [
      ['start', 'S1+ram+tower+ladder', 'storm', 0],
      ['start', 'G1+thrower', 'batter', 0],
      ['start', 'RS+S2', 'near', 0],
      ['open', 'all', 'in'],
      ['t:90', 'RS+S2', 'storm', 0],
    ],
    use: { assault: 0.6, line: 0.3 },
    arrows: [['S1', 'run', 'f1']],
  }),
  ladders: T('Two walls at once', 'Ladders on two sides: they cannot be everywhere.', {
    beats: ['walls', 'sally'],
    form: { line: 'shields', assault: 'shields' },
    script: [
      ['start', 'S1+ram+ladder', 'storm', 0],
      ['start', 'S2+tower+long_ladder', 'storm', 1],
      ['start', 'G1+thrower', 'batter', 0],
      ['start', 'RS', 'near', 0],
      ['open', 'all', 'in'],
      ['t:80', 'RS', 'storm', 1],
    ],
    use: { line: 0.4, assault: 0.6 },
    arrows: [
      ['S1', 'run', 'f1'],
      ['S2', 'run', 'f2'],
    ],
  }),
  breach: T('Through the breach', 'Guns open the wall first. Then everybody in.', {
    beats: ['walls', 'burn', 'second'],
    put: { line: ['S1'], assault: ['S1'] },
    script: [
      ['start', 'G1+thrower', 'batter', 0],
      ['start', 'S1+S2+RS+engines', 'near', 0],
      ['engine:0', 'S1', 'storm', 0],
      ['open', 'all', 'in'],
      ['t:240', 'S1+S2+ram+tower+ladder', 'storm', 0],
      ['t:255', 'RS', 'storm', 0], // the reserve too, or it stands in the field for the whole fight
    ],
    use: { gun: 1.2, siege: 1.5 },
    arrows: [
      ['G1', 'shoot', 'f1'],
      ['S1', 'run', 'f1'],
    ],
  }),
  mine: T('Under the wall', 'Dig, and it falls on its own. Needs men who dig.', {
    beats: ['walls', 'yard', 'guns'],
    put: { line: ['S1'], assault: ['S1'], engineer: ['S1'] },
    script: [
      ['start', 'S1+S2+RS+engines', 'near', 0],
      ['start', 'G1+thrower', 'batter', 1],
      ['start', 'engineer', 'mine', 260],
      ['open', 'all', 'in'],
      ['t:210', 'S1+S2+ram+tower+ladder', 'storm', 0],
      ['t:225', 'RS', 'storm', 0],
    ],
    use: { engineer: 4 },
    arrows: [
      ['S1', 'back', 'f1'],
      ['S1', 'run', 'f1'],
    ],
  }),
  feint: T('Noise at one side', 'A few make noise, the rest go in where nobody stands.', {
    beats: ['yard', 'relief', 'sally'],
    put: { line: ['S2', 'S1'], assault: ['S1'], hunter: ['S2'] },
    form: { line: 'shields', assault: 'shields' },
    script: [
      ['start', 'S2+long_ladder', 'storm', 1],
      ['start', 'S1+RS+ram+ladder+tower', 'near', 0],
      ['start', 'G1+thrower', 'batter', 1],
      ['t:50', 'S1+ram+ladder+tower', 'storm', 0], // while the noise still holds their men, or it is two small storms one after the other
      ['t:60', 'RS', 'storm', 0],
      ['open', 'all', 'in'],
    ],
    use: { line: 0.5 },
    arrows: [
      ['S2', 'walk', 'f2'],
      ['S1', 'run', 'f1'],
    ],
  }),
  night: T('At night', 'Quiet ladders in the dark. Needs a scout.', {
    beats: ['burn', 'guns', 'walls'],
    form: { line: 'loose', assault: 'loose' },
    script: [
      ['start', 'S1+ladder', 'storm', 0],
      ['start', 'S2+long_ladder+tower', 'storm', 1],
      ['start', 'G1+RS+ram+thrower', 'near', 0],
      ['t:25', 'G1+thrower', 'batter', 0],
      ['t:40', 'RS+ram', 'storm', 0],
      ['open', 'all', 'in'],
    ],
    use: { assault: 0.6, scout: 2 },
    like: { night: 1 },
    arrows: [
      ['S1', 'walk', 'f1'],
      ['S2', 'walk', 'f2'],
    ],
  }),
  // no fight: the siege goes on (siege.js). It stands in the list so that the screen can offer it.
  starve: T('Let them go hungry', 'No storm. Close every road and wait.', {
    quiet: true,
    script: [],
    arrows: [
      ['S1', 'wait', 'f1'],
      ['S2', 'wait', 'f2'],
    ],
  }),
  blast: T('Guns, then tanks', 'Everything that shoots first. Then the heavy ones roll in.', {
    from: 4,
    beats: ['walls', 'sally', 'guns'],
    put: { shock: ['S1'], line: ['S1', 'S2'] },
    script: [
      ['start', 'G1+thrower', 'batter', 0],
      ['start', 'S1+S2+RS+engines', 'near', 0],
      ['open', 'all', 'in'],
      ['t:60', 'shock+S1+engines', 'storm', 0],
      ['t:80', 'S2+RS', 'storm', 1],
    ],
    use: { gun: 1, shock: 0.8 },
    arrows: [
      ['G1', 'shoot', 'f1'],
      ['S1', 'run', 'f1'],
    ],
  }),
  inside: T('Into the yard', 'Drop in behind the wall and open the gate.', {
    from: 5,
    beats: ['walls', 'burn', 'second'],
    put: { assault: ['RS'], line: ['S1'] },
    script: [
      ['start', 'G1+thrower', 'batter', 0],
      ['start', 'S1+S2+engines', 'near', 0],
      ['t:20', 'RS', 'drop'],
      ['open', 'all', 'in'],
      ['t:45', 'S1+S2+engines', 'storm', 0],
      ['t:60', 'RS', 'storm', 0],
    ],
    use: { assault: 1.2 },
    arrows: [
      ['RS', 'run', 'keep'],
      ['S1', 'run', 'f1'],
    ],
  }),
  dome: T('Break the dome', 'The gravity ram first, everybody else after it.', {
    from: 7,
    beats: ['second', 'walls'],
    script: [
      ['start', 'siege+G1', 'batter', 0],
      ['start', 'S1+S2+RS+engines', 'near', 0],
      ['open', 'all', 'in'],
      ['t:90', 'S1+S2+RS+engines', 'storm', 0],
    ],
    use: { siege: 2 },
    arrows: [
      ['G1', 'shoot', 'f1'],
      ['S1', 'run', 'f1'],
    ],
  }),

  // ------------------------------------------------ behind walls
  walls: H('Everybody on the walls', 'Nobody gets a foot over the top.', {
    beats: ['gate', 'feint'],
    script: [['open', 'YD+RS', 'yard']],
    use: { shot: 0.8, line: 0.3 },
    arrows: [
      ['P1', 'shoot', 'f1'],
      ['P2', 'shoot', 'f2'],
    ],
  }),
  sally: H('Run out', 'When their engines come close, out of the gate and at them.', {
    beats: ['breach', 'blast', 'mine'],
    put: { line: ['P1', 'YD'], assault: ['YD'], hunter: ['YD'] },
    script: [
      ['engine:14', 'YD', 'sally', 40],
      ['open', 'YD+RS', 'yard'],
    ],
    use: { assault: 0.6, shock: 0.9, raider: 0.9 },
    vs: { gun: 0.6, siege: 1 },
    arrows: [
      ['P1', 'shoot', 'f1'],
      ['YD', 'run', 'f1'],
    ],
  }),
  yard: H('Let them in', 'Give up the gate and kill them in the yard.', {
    beats: ['gate', 'inside', 'night'],
    put: { line: ['YD'], assault: ['YD'], hunter: ['YD'], shot: ['P1', 'P2', 'P3'] },
    script: [
      ['open', 'YD+RS', 'yard'],
      ['hold:12', 'all', 'yard'],
    ],
    use: { line: 0.5, assault: 0.7, hunter: 0.4 },
    vs: { shock: 0.5 },
    arrows: [
      ['YD', 'wait', 'f1'],
      ['P1', 'shoot', 'f1'],
    ],
  }),
  burn: H('Fire and oil', 'Oil over the gate, fire in the ditch.', {
    beats: ['ladders', 'gate', 'feint'],
    need: 'fire',
    script: [
      ['engine:9', 'all', 'burn'],
      ['t:45', 'all', 'burn'],
      ['open', 'YD+RS', 'yard'],
    ],
    use: { shot: 0.3 },
    vs: { siege: 0.4 },
    arrows: [['P1', 'shoot', 'f1']],
  }),
  second: H('Back to the keep', 'Give up the outer wall and hold the inner one.', {
    beats: ['mine', 'ladders'],
    need: 'keep',
    put: { line: ['P1', 'RS'], assault: ['RS'], hunter: ['RS'], shot: ['P1', 'P2', 'RS'] },
    script: [
      ['open', 'all', 'keep'],
      ['hold:25', 'all', 'keep'],
    ],
    use: { shot: 0.3 },
    arrows: [
      ['P1', 'back', 'keep'],
      ['RS', 'wait', 'keep'],
    ],
  }),
  guns: H('Shoot at their engines', 'Every arrow at the men who serve their engines.', {
    beats: ['breach', 'blast', 'ladders'],
    script: [
      ['engine:40', 'shot+pierce+gun', 'guns'],
      ['open', 'YD+RS', 'yard'],
    ],
    use: { shot: 0.8, pierce: 0.4, gun: 1 },
    vs: { gun: 0.6, siege: 1 },
    arrows: [
      ['P1', 'shoot', 'f1'],
      ['P2', 'shoot', 'f1'],
    ],
  }),
  relief: H('Hold on for help', 'Give nothing away until friends strike them from behind.', {
    beats: ['starve', 'breach'],
    need: 'friends',
    put: { line: ['P1', 'P2', 'RS'], assault: ['RS'], shock: ['YD'], raider: ['YD'] },
    script: [
      ['help', 'YD+RS', 'sally', 90],
      ['open', 'YD+RS', 'yard'],
    ],
    use: { line: 0.3, shot: 0.3 },
    arrows: [
      ['P1', 'shoot', 'f1'],
      ['YD', 'run', 'f1'],
    ],
  }),
};
for (const id in STRATS) STRATS[id].id = id;

// ---------------------------------------------------------------- the ages
// What a fight of an age is about (war.md 11). strats, forms and help grow with the ages; a side always uses those of its own age.
const age = (n, name, decides, question, works, walls, help) => ({
  age: n,
  name,
  decides,
  question,
  works,
  walls,
  help,
  forms: ['line', 'wedge', 'shields', 'loose'],
});
export const AGE_WAR = {
  1: age(1, 'Medieval', 'charge, shield, wall', 'Which wall, and who guards the archers?', ['stakes', 'ditch', 'oil', 'traps'], 'castle', []),
  2: age(2, 'Gunpowder', 'volley, cannon', 'Where do the cannon stand?', ['bank', 'gunpit', 'starditch'], 'star fort', ['volley']),
  3: age(3, 'Industrial', 'range, rail, first machines', 'Dig in or go around?', ['riflepit', 'wire', 'blockhouse'], 'brick fort', [
    'volley',
    'smoke',
    'barrage',
  ]),
  4: age(
    4,
    'World Wars',
    'trench, shells, tank, plane',
    'Where do I break through?',
    ['trench', 'wire', 'mines', 'bunker', 'tankditch'],
    'bunker line',
    ['smoke', 'barrage', 'airstrike'],
  ),
  5: age(5, 'Modern', 'movement, missiles, air', 'Who rules the sky first?', ['quicktrench', 'mines'], 'city', [
    'smoke',
    'barrage',
    'airstrike',
    'paradrop',
    'missile',
  ]),
  6: age(6, 'Near Future', 'drones, robots, rail guns', 'Can they see me?', ['jammer', 'smartmines'], 'laser wall', [
    'smoke',
    'barrage',
    'airstrike',
    'missile',
    'drones',
  ]),
  7: age(7, 'Space', 'orbit, domes, drops', 'Break the dome or drop beside it?', ['dome', 'fence'], 'dome', [
    'smoke',
    'barrage',
    'airstrike',
    'missile',
    'drones',
    'orbital',
  ]),
};
for (const n in AGE_WAR) AGE_WAR[n].strats = Object.keys(STRATS).filter((id) => STRATS[id].from <= +n && STRATS[id].to >= +n);

// May this age use it at all, in this kind of fight? Whether it makes sense with these men is plan_check's question.
export const strat_ok = (id, age = 1, kind = '') =>
  !!STRATS[id] && STRATS[id].from <= age && STRATS[id].to >= age && (!kind || STRATS[id].kinds.includes(kind));
export const strats_for = (kind, age = 1) => Object.keys(STRATS).filter((id) => strat_ok(id, age, kind));

// For the sums of quick.js: STRAT_ODDS[a][b] = log strength that a gets out of its plan against b. FORECAST may fit it.
export const STRAT_ODDS = {};
for (const a in STRATS) {
  STRAT_ODDS[a] = {};
  for (const b in STRATS) STRAT_ODDS[a][b] = (STRATS[a].beats.includes(b) ? 0.25 : 0) - (STRATS[b].beats.includes(a) ? 0.25 : 0);
}
// Which plans the kings like, by the style of tactics.js they grew out of. For plan_auto.
export const LIKES = {
  vale: { wings: 0.7, anvil: 0.4, gate: 0.2, sally: 0.5 },
  crag: { hold: 0.5, press: 0.4, breach: 0.4, walls: 0.3 },
  fen: { shoot: 0.6, wait: 0.5, trap: 0.4, night: 0.4, walls: 0.3 },
  holt: { shoot: 0.6, trap: 0.4, wait: 0.5, night: 0.4, guns: 0.3 },
  ember: { rush: 0.7, split: 0.3, ladders: 0.4, sally: 0.4 },
  mere: { hold: 0.5, press: 0.3, ladders: 0.2, second: 0.3 },
  tor: { split: 0.5, press: 0.4, gate: 0.5, yard: 0.4 },
};

// ---------------------------------------------------------------- running a script
// general.js makes one for a side that has a plan and calls tick(mind) once a second. mind = its General: tell, near, gap, power, shoot, ride of tactics.js.
//   DUTY, in the open: stand walk n · run n · attack how · charge how · shoot (stay, far) · volley · follow n · refuse n · wing · guard · round · hide · back n ·
//     plug · dig · swarm · drop. how: shot mid side. At once, changing no duty: power:x · form shape · burn
//   DUTY, at walls: storm way · batter way · near way · in · mine seconds | yard · sally seconds · guns · keep · burn
// Groups the player has taken (g.by = 'you') are left alone; back in the general's hands they go on with what they were told.
export const SCRIPT = {
  vain: 25, // from this second on they know whether the tunnel will be through in time
  aim: 90, // so long a gun may take to find the wall before they stop waiting for it
  dug: 270, // by then a tunnel has to be through, or nobody waits for it
  split: 85, // men it takes to climb in two places at once: with fewer each half is too weak alone
  apart: 9, // steps between two places where ladders go up
  crowd: 5, // so many to one of theirs, and they do not go home while a wall still gives under their axes
  lost: 30, // so long nothing changes and nobody can get in: they go home
  slow: 0.25, // seconds a general of skill 1 is slower for every point he lacks to 10
  winded: { ran: 9, k: 0.8, secs: 30 }, // men on foot who ran so many seconds without a stop strike weaker for a while
  idle: 24, // so long nothing may happen before everybody goes in
  bored: [28, 13, 9], // from this second on: who has not struck, shot or moved for so long goes in, and does so for at least so long
  look: 14, // seconds a group that stands looks on while others fight
  patience: 38, // and lets itself be shot at
  late: 170, // after this many seconds nobody holds back any more
  cheer: 6, // men who come out of hiding or close a trap strike harder for so long
  hard: 1.3,
  brace: { k: 1.25, after: 4, near: 7, secs: 20 }, // men who stood ready when others come running strike harder at first
  pace: 0.72, // harm in the open, x: two armies that follow a plan hit each other all at once
  answer: 1.36, // an army whose plan is an answer to theirs (beats) knows what to do: so much more harm
  answer4: 1.24, // from age 4 on, where few machines make a small lead count for more
  weary: { from: 240, per: 80, most: 4 }, // from age 4 on, in the open: after this second all harm grows, or two walkers wrestle until dawn
  dare: 0.3, // courage it takes to leave a wall for the breach
  gate: 120, // from this second on the ladders go up beside a gate that still holds against the ram
  stones: 480, // until then they wait for stone throwers that are opening the wall
  gather: 70, // seconds a storm waits for its slowest engine
  near: 11, // so near a hidden band is found, with a scout twice as far
};
const LATE_HOLE = { from: 4, range: 7, near: 24, secs: 60, least: 30, few: 0.3, go: 0.55 }; // near: tiles round the hole that count
const SPREAD = ['WL', 'WR', 'HD'],
  DROP = 7, // seconds from the order until men land
  SHOCK = { k: 1.7, secs: 16 }; // and how hard they strike at first
const right = (d) => V(-d.y, d.x);
const role = (g) => (g.engine ? g.kind : role_of(g.kind) || '');
const horse = (g) => ['shock', 'raider'].includes(role(g)) && g.kind !== 'raider' && !g.engine; // robbers go on foot: counted as horses, they turned back at every wall after 12 seconds
const steel = (g) => role(g) === 'shock' && row_of(g.kind)?.body === 'steel';
const shooter = (g) => ['shot', 'pierce', 'gun', 'siege'].includes(role(g)) || g.kind === 'thrower';
const covers = (g, age) => (age >= LATE_HOLE.from ? shooter(g) && !['gun', 'siege'].includes(role(g)) : role(g) === 'shot' || (role(g) === 'line' && (row_of(g.kind)?.range || 0) >= 18)); // in the third age all foot men have guns: only these stay outside and shoot. From the fourth on see fire_first
const hero = (g) => g.kind.startsWith('hero_');

// What keeps the plans in the open even with each other, where an age needs another number than the plan's own `edge`: harm x, by the age of most of the men.
// Fitted by letting all of them fight each other in turn, war_strat field looks after it.
export const EDGES = {
  1: {
    hold: 0.84,
    press: 1.01,
    anvil: 1.05,
    wings: 0.95,
    oneside: 1.2,
    trap: 0.95,
    shoot: 1.07,
    rush: 0.9,
    split: 1.02,
    wait: 0.88,
    gate: 1.04,
    ladders: 0.99,
    breach: 0.93,
    mine: 1.0,
    feint: 1.02,
    walls: 0.97,
    sally: 1.03,
    yard: 1.09,
    burn: 1.01,
    second: 0.99,
    guns: 1.0,
  },
  2: { hold: 0.98, press: 0.98, anvil: 0.93, wings: 1.02, oneside: 1.02, trap: 1.12, shoot: 0.90, rush: 0.94, split: 1.26, wait: 0.91, volley: 0.93 },
  3: {
    hold: 1.0,
    press: 1.00,
    anvil: 1.04,
    wings: 1.05,
    oneside: 1.07,
    trap: 0.94,
    shoot: 0.89,
    rush: 1.09,
    split: 1.08,
    wait: 0.96,
    volley: 0.96,
    creep: 0.89,
    depth: 1.00,
    gate: 0.9,
    ladders: 0.9,
    breach: 0.94,
    mine: 1.12,
    feint: 1.15,
    walls: 1.14,
    sally: 1.14,
    yard: 1.09,
    burn: 0.92,
    second: 0.89,
  },
  6: { hold: 0.97, press: 1.12, anvil: 1.05, wings: 1.00, oneside: 0.93, trap: 0.93, shoot: 1.03, rush: 1.14, split: 1.06, wait: 0.95, volley: 1.03, creep: 0.99, depth: 1.04, through: 0.97, drop: 0.95, swarm: 0.85, gate: 0.93, ladders: 0.96, breach: 0.96, mine: 1.00, feint: 1.08, blast: 1.04, inside: 1.04, walls: 1.12, sally: 1.01, yard: 0.94, burn: 0.89, second: 1.13, guns: 0.94 },
  4: { hold: 1.02, press: 1.02, anvil: 1.06, wings: 1.04, oneside: 0.99, trap: 0.86, shoot: 0.94, rush: 1.22, split: 1.05, wait: 0.97, volley: 1.10, creep: 1.00, depth: 0.95, through: 0.85, gate: 0.91, ladders: 0.93, breach: 1.07, mine: 1.01, feint: 0.97, blast: 1.12, walls: 1.01, sally: 0.97, yard: 0.98, burn: 1.10, second: 1.04, guns: 0.91 },
  5: { hold: 0.98, press: 1.03, anvil: 1.09, wings: 0.93, oneside: 1.07, trap: 0.95, shoot: 0.99, rush: 1.00, split: 1.05, wait: 0.89, volley: 1.05, creep: 1.04, depth: 0.95, through: 0.88, drop: 1.08, gate: 1.00, ladders: 0.94, breach: 0.93, mine: 1.07, feint: 1.02, blast: 1.08, inside: 0.97, walls: 1.15, sally: 1.05, yard: 0.91, burn: 0.90, second: 1.06, guns: 0.95 },
  7: { hold: 1.0, press: 1.03, anvil: 1.13, wings: 0.95, oneside: 1.12, trap: 0.86, shoot: 1.09, rush: 1.08, split: 1.01, wait: 0.89, volley: 1.15, creep: 1.08, depth: 0.99, through: 0.87, drop: 1.0, swarm: 0.88, skyfall: 0.98, gate: 1.08, ladders: 0.86, breach: 0.99, mine: 1.01, feint: 1.13, blast: 0.93, inside: 0.99, dome: 1.03, walls: 0.98, sally: 1.02, yard: 0.91, burn: 1.01, second: 1.04, guns: 1.05 },
};
// Guns that fire many times a second end a fight before anybody can think: from age 4 on both sides do less harm, in the open and at walls. By the age of most of the men.
export const CALM = { 4: { field: 0.75, wall: 0.3 }, 5: { field: 0.75, wall: 0.3 }, 6: { field: 0.75, wall: 0.3 }, 7: { field: 0.75, wall: 0.3 } };
export const calm = (age, wall) => CALM[age]?.[wall ? 'wall' : 'field'] ?? 1;
export const edge_of = (id, age = 0) => EDGES[age]?.[id] ?? STRATS[id].edge;

export class Script {
  constructor(b, side, plan, { skill = 3 } = {}) {
    this.b = b;
    this.side = side;
    this.plan = plan;
    this.id = STRATS[plan.strat] ? plan.strat : side && plan.kind === 'storm' ? 'gate' : plan.kind === 'hold' ? 'walls' : 'press';
    this.M = this.F = []; // the field may ask before the general has looked round for the first time
    this.steps = (plan.script || STRATS[this.id].script).map((q) => ({ q, since: -1, done: false }));
    this.lag = Math.max(0, 10 - skill) * SCRIPT.slow;
    const most = b.groups
      .filter((g) => g.side === side && !g.engine && row_of(g.kind))
      .sort((x, y) => (y.n0 || y.alive) - (x.n0 || x.alive) || x.id - y.id)[0];
    this.age = most ? row_of(most.kind).age : 1;
    this.edge = (plan.kind === 'field' ? SCRIPT.pace : 1) * calm(this.age, plan.kind !== 'field') * edge_of(this.id, this.age); // times the harm of our men (spirit_of in field.js)
    this.duty = new Map(); // group id -> {do, x, t, ...}
    this.held = 0; // seconds our front has been hand to hand
    this.shots = 0; // seconds we have shot
    this.n0 = 0;
    this.axis = null;
    this.did = 0; // for the camera, the screen and the test: the last step that ran
  }
  // ways in of the plan, on the ground of this battle
  way(i) {
    const W = this.plan.ways || [],
      w = W[Math.min(i, W.length - 1)],
      o = this.b.off || V(0, 0);
    return w ? { piece: w.piece, p: V(w.x - o.x, w.y - o.y) } : null;
  }

  tick(mind) {
    const b = this.b,
      M = mind.mine(),
      F = mind.foes().filter((g) => !g.hid);
    if (b.over !== '' || !M.length) return;
    this.mind = mind;
    this.M = M;
    this.F = F;
    const ours = b.groups.filter((g) => g.side === this.side && !g.engine);
    this.n0 = Math.max(
      this.n0,
      ours.reduce((a, g) => a + g.n0 * heads(g.kind), 0),
    );
    this.found(mind);
    if (!F.length && !this.walls()) return;
    this.edge =
      (this.walls() ? 1 : SCRIPT.pace) *
      calm(this.age, this.walls()) *
      (this.walls() && !this.side ? b.sides[0].awake || 1 : 1) *
      edge_of(this.id, this.age) *
      (STRATS[this.id].beats.includes(b.minds[1 - this.side]?.script?.id) ? (this.age > 3 ? SCRIPT.answer4 : SCRIPT.answer) : 1) *
      (this.age > 3 && !this.walls() ? clamp(1 + (b.t - SCRIPT.weary.from) / SCRIPT.weary.per, 1, SCRIPT.weary.most) : 1);
    this.look(M, F);
    if (b.sleep && this.side === 1 && !this.walls() && mind.raid(M, F, this.pm, this.pf)) return; // a night raid on a camp has its own way
    if (b.first === this.side && !this.sprang) {
      // out of the wood at a run: no script is quicker than that
      this.sprang = true;
      for (const s of this.steps) s.done = true;
      this.give(
        M.filter((g) => !hero(g) && !shooter(g)),
        'charge',
        'side',
      );
      this.give(
        M.filter((g) => shooter(g)),
        'shoot',
      );
    }
    if (this.leave(mind, M, F)) return;
    for (const s of this.steps) {
      if (s.done) continue;
      const [when, who, what, x] = s.q;
      if (s.since < 0 && what === 'storm' && when.startsWith('t:') && (this.falls_soon() || b.t + this.tunnel_in() < SCRIPT.dug)) continue; // the hour has come, but the stones are opening the wall: nobody runs at it before
      if (s.since < 0 && (this.now(when) || (what === 'storm' && when.startsWith('t:') && this.in_vain()))) s.since = b.t;
      if (s.since < 0 || (when !== 'start' && b.t < s.since + this.lag)) continue;
      s.done = true;
      this.did = this.steps.indexOf(s) + 1;
      this.give(this.pick(who), what, x);
    }
    if (this.walls()) this.siege(mind, M, F);
    else this.open(mind, M, F);
  }
  walls() {
    return !!this.b.home;
  }

  // ---- what is going on
  look(M, F) {
    const b = this.b,
      m = this.mind,
      line = M.filter((g) => FRONT.includes(g.zone) && !hero(g)),
      body = line.length ? line : M;
    this.c = m.middle(body);
    this.e = F.length ? m.middle(F) : this.c;
    const d = b._to(this.c, this.e);
    if (!this.axis || (this.axis.x * d.x + this.axis.y * d.y < 0.8 && b.t > 3)) {
      // which way is forward: kept until the fight has turned a good deal
      this.axis = d;
      const r = right(d);
      for (const g of M)
        g.lat =
          b.t < 3 && ZONES[g.zone]?.x !== undefined && !ZONES[g.zone].hide
            ? (g.p.x - this.c.x) * r.x + (g.p.y - this.c.y) * r.y
            : (g.lat ?? (g.p.x - this.c.x) * r.x + (g.p.y - this.c.y) * r.y);
      this.mid = 0;
      this.o = this.c;
    }
    this.space = m.gap(
      M.filter((g) => !g.hid),
      F,
    );
    if ((this.walls() ? M : body).some((g) => g.busy > 0.2)) this.held++;
    let any = false;
    for (const g of M)
      if (g.men.some((i) => b.act[i] === 4)) {
        g.fired = b.t; // muskets too; but only those whose job it is count for `shot`
        any ||= shooter(g);
      }
    if (any) this.shots++;
    this.pm = m.power(M);
    this.pf = m.power(F);
  }
  // forward and sideways of a point, from where we began
  ahead(p) {
    return (p.x - this.o.x) * this.axis.x + (p.y - this.o.y) * this.axis.y;
  }
  aside(p) {
    return -(p.x - this.o.x) * this.axis.y + (p.y - this.o.y) * this.axis.x;
  }
  spot(f, s) {
    return V(clamp(this.o.x + this.axis.x * f - this.axis.y * s, -57, 57), clamp(this.o.y + this.axis.y * f + this.axis.x * s, -57, 57));
  }
  now(when) {
    const [w, x] = when.split(':'),
      n = +x,
      b = this.b;
    switch (w) {
      case 'start':
        return true;
      case 't':
        return b.t >= n;
      case 'gap':
        return this.space < n;
      case 'shot':
        return this.shots >= n;
      case 'hold':
        return this.held >= n;
      case 'weak':
        return this.F.some((g) => !g.engine && g.mood >= 1 && this.is_at(g, x));
      case 'broke':
        return b.groups.some((g) => g.side !== this.side && !g.engine && g.n0 > 3 && (g.state === 'back' || g.state === 'rout' || g.quit));
      case 'hit':
        return (x ? this.pick(x) : this.M).some((g) => g.mood >= 1 && !g.engine);
      case 'win':
        return b.t > 20 && this.pm > this.pf * 1.5;
      case 'foe':
        return this.F.some((g) => role(g) === x);
      case 'open':
        return this.breached();
      case 'engine':
        return n === 0 ? !b.engines.some((e) => e.kind === 'thrower' && e.state !== 'dead' && !e.spent) && b.t > 20 : this.engine_near(n);
      case 'help':
        return b.groups.some((g) => g.side === this.side && g.late);
    }
    return false;
  }
  is_at(g, x) {
    if (!x) return true;
    const s = this.aside(g.p);
    return x === 'L' ? s < -6 : x === 'R' ? s > 6 : Math.abs(s) <= 9;
  }
  pick(who) {
    const out = new Set();
    for (const w of who.split('+'))
      for (const g of this.M) {
        const z = g.zone;
        if (hero(g) && w !== 'hero') continue;
        if (
          w === 'all' ||
          w === z ||
          (w === 'front' && FRONT.includes(z)) ||
          (w === 'back' && BACK.includes(z)) ||
          (w === 'wings' && WINGS.includes(z)) ||
          (w === 'men' && FRONT.includes(z) && !shooter(g)) ||
          (w === 'engines' && g.engine && g.kind !== 'thrower') ||
          (w === 'hero' && hero(g)) ||
          w === role(g)
        )
          out.add(g);
      }
    return [...out];
  }
  give(gs, what, x) {
    const b = this.b;
    if (what.startsWith('power:')) return void b.order({ do: 'power', power: what.slice(6), p: this.e, auto: true }, this.side);
    if (what === 'burn') return this.burn();
    if (what === 'form') return void (gs.length && b.order({ do: 'form', groups: gs.map((g) => g.id), form: x, auto: true }, this.side));
    for (const g of gs) {
      const was = this.duty.get(g.id);
      if (was?.do === 'mine' && what === 'storm' && b.t + this.tunnel_in() < SCRIPT.dug) continue; // they are nearly through
      if (was?.do === 'hide' && what !== 'hide') this.spring(g);
      if (was?.do === 'in' && what === 'storm') continue; // there is a hole: nobody goes back to a wall that stands
      this.duty.set(g.id, { do: what, x, t: b.t, at: V(g.p.x, g.p.y), k: 0 });
      this.mind.told.delete(g.id);
    }
  }
  joined(gs) {
    for (const g of gs) {
      g.late = true;
      this.duty.delete(g.id);
    }
  }

  // ---- hiding
  spring(g) {
    g.hid = false;
    g.boost = { k: SCRIPT.hard, until: this.b.t + SCRIPT.cheer * 2 };
    this.b.events.push({ e: 'sprung', group: g.id, p: V(g.p.x, g.p.y) });
  }
  // they come too near: the hidden men jump up before their time
  found(mind) {
    const b = this.b,
      eyes = b.sides?.[1 - this.side]?.wise || this.b.groups.some((g) => g.side !== this.side && g.alive > 0 && role(g) === 'scout');
    for (const g of this.M) {
      if (!g.hid) continue;
      if (!b.groups.some((e) => e.side !== this.side && e.alive > 0 && dist(e.p, g.p) < SCRIPT.near * (eyes ? 2 : 1))) continue;
      this.spring(g);
      if (eyes) g.boost = null;
      this.duty.set(g.id, { do: this.walls() && !this.side ? 'help' : 'attack', x: '', t: b.t, at: g.p, k: 0 });
    }
  }
  // Home before all is lost: under the share of the plan and clearly weaker.
  leave(mind, M, F) {
    const b = this.b,
      L = this.plan.leave ?? 0.3;
    if (!L || b.t < 25 || this.gone || (this.walls() && this.side === 0)) return false;
    // everybody counts, also those you lead yourself
    const all = b.groups.filter((g) => g.side === this.side && g.alive),
      n = all.filter((g) => !g.engine).reduce((a, g) => a + g.alive * heads(g.kind), 0);
    if (n >= this.n0 * L || mind.power(all) > this.pf * 0.75 || (this.walls() ? b._around(b.door, 9).length > 0 : this.space < 2.5)) return false;
    this.gone = true;
    b.leave(this.side);
    return true;
  }

  // ---- in the open
  open(mind, M, F) {
    const b = this.b,
      T = b.t,
      dull = T - Math.max(b.quiet || 0, 22) > SCRIPT.idle + (this.side ? 0 : 8) || T > SCRIPT.late;
    const foot = M.filter((g) => !shooter(g) && !horse(g) && !g.engine && !hero(g)),
      line = M.filter(
        (g) =>
          FRONT.includes(g.zone) &&
          !hero(g) &&
          ['walk', 'run', 'stand', 'attack', 'volley', 'dig', 'back', 'shoot'].includes(this.duty.get(g.id)?.do),
      );
    const body = line.length ? line : M.filter((g) => !hero(g) && !g.hid);
    this.front = body.length
      ? Math.max(
          ...[
            body.reduce((a, g) => a + this.ahead(g.p) * g.alive, 0) /
              Math.max(
                1,
                body.reduce((a, g) => a + g.alive, 0),
              ),
          ],
        )
      : 0;
    this.pairs = new Map();
    for (const g of M) {
      if (hero(g)) {
        this.lead(g, M, F);
        continue;
      }
      let D = this.duty.get(g.id);
      if (!D) this.duty.set(g.id, (D = { do: 'attack', x: '', t: T, at: g.p, k: 0 })); // came later, or stands where the script says nothing
      if (dull && !['attack', 'charge'].includes(D.do) && !(shooter(g) && D.do === 'shoot' && D.x !== 'stay')) {
        if (D.do === 'hide') this.spring(g);
        this.duty.set(g.id, (D = { do: shooter(g) ? 'shoot' : 'attack', x: '', t: T, at: g.p, k: 0 }));
      }
      this.brace(g, F);
      if (this.bored(g, D, F)) continue;
      this.act(g, D, F, foot);
    }
  }
  // Nobody stands about while there is a fight: the field is not so wide that he could not help.
  bored(g, D, F) {
    const T = this.b.t,
      [from, most, long] = SCRIPT.bored;
    if (g.goes_in > T && g.state !== 'back') return true;
    if (g.busy > 0.05 || g.state === 'back' || T - (g.fired ?? -99) < 12 || !g.seat || dist(g.seat, g.p) > 1.5) {
      g.seat = V(g.p.x, g.p.y);
      g.sat = T;
      return false;
    }
    if (T < from || T - g.sat < 4 || g.engine) return false;
    const e = this.mind.near(g.p, F);
    if (!e) return false;
    // nearer than its shells can fall: to the clearest spot around, the edge of the field may be behind it
    const least = this.b.u_min[this.b.kind[g.men[0]]] || 0;
    if (least && !this.walls() && dist(e.p, g.p) < least + 2) {
      const L = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => V(g.p.x + Math.sin((i * Math.PI) / 4) * 14, g.p.y + Math.cos((i * Math.PI) / 4) * 14)),
        free = (p) => (Math.abs(p.x) > 34 || Math.abs(p.y) > 34 ? -1 : Math.min(...F.map((q) => dist(q.p, p))));
      g.goes_in = T + long;
      g.sat = T;
      this.tell(g, { do: 'go', p: L.reduce((m, p) => (free(p) > free(m) + 0.01 ? p : m)), face: this.axis, run: true }, 'out of reach' + Math.round(T));
      return true;
    }
    if (T - g.sat < most) return false;
    if (D.do === 'hide') this.spring(g);
    if (!shooter(g)) D.do = 'attack';
    else D.x = '';
    g.goes_in = T + long;
    g.sat = T;
    D.dull = (D.dull || 0) + 1;
    if (shooter(g) && D.dull > 1) {
      // still no shot: who has to keep away goes back a little, everybody else goes in among them
      if (['gun', 'siege'].includes(role(g))) return (this.go(g, this.spot(this.ahead(g.p) - 9, (g.lat ?? 0) + (g.id % 2 ? 6 : -6))), true);
      D.do = 'attack';
    }
    // 'out': said once, so it must not wait for the beat of a slow general (general.js tell)
    this.tell(g, { do: 'attack', group: e.id }, 'out bored' + e.id + '.' + Math.round(T));
    return true;
  }
  brace(g, F) {
    if (this.walls()) return; // stairs and towers are another matter
    const B = SCRIPT.brace,
      T = this.b.t;
    if (g.way || g.engine || g.order.do === 'charge' || g.order.do === 'attack') g.stood = T;
    if (!horse(g) && !g.engine) {
      const W = SCRIPT.winded;
      if (g.busy > 0.2) {
        if (g.ran > W.ran) g.boost = { k: W.k, until: T + W.secs };
        g.ran = 0;
      } else if (g.way && (g.run || g.order.do === 'charge')) g.ran = (g.ran || 0) + 1;
      else g.ran = Math.max(0, (g.ran || 0) - 2);
    }
    if (T - (g.stood ?? 0) < B.after || g.busy > 0.1 || g.set_t > T - 40 || shooter(g) || horse(g)) return;
    if (!F.some((e) => e.way && !shooter(e) && dist(e.p, g.p) - (e.wide * e.gap + g.wide * g.gap) * 0.25 < B.near)) return;
    g.set_t = T;
    if (!(g.boost?.until > T)) g.boost = { k: B.k, until: T + B.secs };
  }
  tell(g, o, key) {
    if (o.do === 'charge' && steel(g)) o = { ...o, do: 'attack' }; // a tank fights with its gun, not by pushing men about
    this.mind.tell([g], o, key);
  }
  go(g, p, run = false, face = this.axis) {
    if (dist(p, g.p) < 2.2) return;
    this.tell(g, { do: 'go', p, face, run }, (run ? 'run' : 'go') + Math.round(p.x / 3) + ',' + Math.round(p.y / 3));
  }
  // in their way already: whoever is in a fight fights it out
  busy(g, F, r = 5) {
    if (g.busy < 0.15 && this.b.t - (g.hurt_t || -9) > 2) {
      const e = this.mind.near(g.p, F);
      if (!e || dist(e.p, g.p) - (g.wide * g.gap + e.wide * e.gap) * 0.25 > r) return false;
    } else if (g.busy < 0.15) return false;
    this.strike(g, F, '', false);
    return true;
  }
  act(g, D, F, foot) {
    const b = this.b,
      m = this.mind,
      lat = g.lat ?? 0;
    if (g.state === 'back') return;
    switch (D.do) {
      case 'stand': {
        if (shooter(g)) return this.fire(g, F, foot, true);
        // the fight is somewhere else, or they only shoot at us: nobody stands and looks on for long
        if (g.busy < 0.1 && (this.held > 0 || b.t - (b.quiet || -9) < 3) && !F.some((e) => !shooter(e) && dist(e.p, g.p) < 16 && e.busy < 0.1)) D.k++;
        if (D.k > (this.held > 0 ? SCRIPT.look : SCRIPT.patience)) return void (D.do = 'attack');
        // whoever comes to blows with them is fought with everything, but they do not run after him
        const e = this.mind.near(g.p, F);
        if (e && (g.busy > 0.1 || dist(e.p, g.p) - (e.wide * e.gap + g.wide * g.gap) * 0.25 < 3) && dist(e.p, D.at) < 15)
          return void this.tell(g, { do: 'attack', group: e.id }, 'meet' + e.id);
        return void this.tell(g, { do: 'hold' }, 'stand');
      }
      case 'dig':
        if (D.k++ === 0) b.order({ groups: [g.id], do: 'dig' }, this.side);
        else if (shooter(g)) this.fire(g, F, foot, true);
        return;
      case 'walk':
      case 'run': {
        if (this.busy(g, F, 4)) return;
        if (shooter(g) && D.do === 'walk') return this.fire(g, F, foot, false);
        const e = m.near(g.p, F),
          d = dist(e.p, g.p);
        if (d <= D.x) return void this.tell(g, { do: 'hold' }, 'near');
        // the line keeps together: nobody more than a few steps before the middle
        const f = Math.min(this.ahead(g.p) + Math.min(9, d - D.x + 1), this.front + (D.do === 'run' ? 14 : 8));
        return this.go(g, this.spot(f, lat), D.do === 'run');
      }
      case 'attack':
        if (shooter(g)) return this.fire(g, F, foot, false);
        return this.strike(g, F, D.x, false);
      case 'charge':
        if (shooter(g)) return this.fire(g, F, foot, false);
        return this.strike(g, F, D.x, true, D);
      case 'swarm':
        if (shooter(g)) return this.fire(g, F, foot, false);
        if (g.mood >= 1 && g.busy > 0.2 && (D.k = (D.k || 0) + 1) < 3) {
          const o = b._to(this.e, g.p);
          return this.go(g, V(clamp(g.p.x + o.x * 12, -57, 57), clamp(g.p.y + o.y * 12, -57, 57)), true);
        }
        return this.strike(g, F, 'spread', false);
      case 'shoot':
        return this.fire(g, F, foot, D.x === 'stay', D.x === 'far');
      case 'volley': {
        if (this.busy(g, F, 2)) return;
        const e = m.near(g.p, F),
          r = b._range(g);
        if (!(r > 3)) return this.strike(g, F, '', false);
        if (dist(e.p, g.p) > r * 0.8) return this.go(g, this.spot(this.ahead(g.p) + 5, lat));
        return void this.tell(g, { do: 'loose', group: e.id }, 'volley' + e.id);
      }
      case 'follow':
      case 'refuse': {
        if (this.busy(g, F, D.do === 'refuse' ? 5 : 3.5)) return;
        if (shooter(g)) return this.fire(g, F, foot, true);
        return this.go(g, this.spot(this.front - D.x, lat));
      }
      case 'wing': {
        const h = F.find((e) => horse(e) && dist(e.p, g.p) < 15);
        if (h) return void this.tell(g, { do: 'charge', group: h.id }, 'meet' + h.id);
        if (this.busy(g, F, 3)) return;
        return this.go(g, this.spot(Math.min(this.front + 3, this.ahead(this.e) - 12), Math.sign(lat || 1) * Math.max(26, Math.abs(lat))));
      }
      case 'guard': {
        // who comes near our side or our shooters is met
        const ward = this.M.filter((x) => shooter(x) && x.state !== 'back'),
          h = F.filter((e) => (dist(e.p, g.p) < 13 || ward.some((w) => dist(e.p, w.p) < 11)) && dist(e.p, g.p) < 30 && !e.engine)
            .map((e) => [e, dist(e.p, g.p) - (horse(e) ? 8 : 0) + (horse(g) && role(e) === 'hunter' && e.busy < 0.2 ? 30 : 0)])
            .sort((x, y) => x[1] - y[1])[0];
        if (h && h[1] < 30) return void this.tell(g, { do: horse(g) ? 'charge' : 'attack', group: h[0].id }, 'ward' + h[0].id);
        if (g.busy > 0.15) return;
        return this.go(g, this.spot(this.front - (SPREAD.includes(g.zone) ? 1 : 4), lat));
      }
      case 'drop':
        if (this.flies(g) && this.drop(g, D, F)) return;
      // falls through: who cannot fly walks round
      case 'round':
        if (D.k === 0) {
          D.k = 1;
          return void b.order({ groups: [g.id], do: 'round', side: lat < 0 ? 'L' : 'R' }, this.side);
        }
        if (g.order.do === 'round' && !g.order.done && b.t - D.t < 26) return;
        D.do = 'charge';
        D.x = 'shot';
        return;
      case 'hide':
        if (!D.k++) g.hid = true;
        return void this.tell(g, { do: 'hold' }, 'hide');
      case 'back': {
        if (!D.k++) {
          D.p = this.spot(this.ahead(g.p) - D.x, lat);
          b.order({ groups: [g.id], do: 'back', p: D.p }, this.side);
          return;
        }
        if ((g.order.do === 'back' && !g.order.done && b.t - D.t < 9) || g.state === 'back') return;
        D.do = shooter(g) ? 'shoot' : 'stand';
        D.x = 'stay';
        D.at = V(g.p.x, g.p.y);
        D.k = 0;
        this.mind.told.delete(g.id);
        return;
      }
      case 'plug': {
        const w = this.M.filter((x) => x.mood >= 1 && x.busy > 0.1).sort((x, y) => dist(x.p, g.p) - dist(y.p, g.p))[0],
          e = w && m.near(w.p, F);
        if (e && g.busy < 0.15) return void this.tell(g, { do: 'charge', group: e.id }, 'plug' + e.id);
        if (!e) return this.strike(g, F, '', false);
        return;
      }
    }
    this.strike(g, F, '', false);
  }
  // Paratroopers and drop troopers bring their own machines; from age 6 on robots are thrown out of them too.
  flies(g) {
    const r = row_of(g.kind);
    return !g.engine && !!r && (!!r.drop || (r.age >= 6 && r.role === 'assault'));
  }
  // From the air behind who shoots at us, or into the yard. powers.js lets them land, and their sky guns shoot at them on the way. true: they are coming down
  drop(g, D, F) {
    const b = this.b;
    if (D.land) {
      if (b.t < D.land + 1) return true;
      if (!(g.boost?.until > b.t)) g.boost = { k: SHOCK.k, until: b.t + SHOCK.secs }; // nobody expected them there
      this.duty.set(g.id, { do: this.walls() ? 'in' : 'charge', x: this.walls() ? 0 : 'shot', t: b.t, at: V(g.p.x, g.p.y), k: 0 });
      return true;
    }
    if (D.k || (g.busy > 0.3 && !this.walls())) return false;
    let p = b.door;
    if (!this.walls()) {
      const near = (e) => Math.min(...this.M.map((m) => dist(m.p, e.p))),
        e = F.filter((h) => shooter(h)).sort((x, y) => near(y) - near(x))[0] || this.mind.near(this.e, F);
      if (!e) return false;
      p = V(clamp(e.p.x + this.axis.x * 5, -56, 56), clamp(e.p.y + this.axis.y * 5, -56, 56));
    }
    D.land = b.t + DROP;
    const x = { do: 'paradrop', side: this.side, p: V(p.x, p.y), r: 5, at: D.land, n: 1, hit: 0, groups: [g.id] };
    (b.strikes ||= []).push(x);
    b.events.push({ e: 'mark', do: 'paradrop', side: this.side, p: x.p, r: x.r, at: x.at });
    return true;
  }
  // Whom to go for. how: shot = who shoots, side = who is in a fight already, mid = the middle of their line, spread = everybody somebody else
  strike(g, F, how, rush, D = null) {
    const b = this.b,
      ride = horse(g),
      me = role(g);
    if (ride && D) {
      // stuck among them: out, and in again with a run
      if (D.out > b.t) return;
      const h = b.groups[g.target];
      D.stuck = g.busy > 0.2 ? (D.stuck || 0) + 1 : 0;
      if (D.stuck > 6 && (D.outs || 0) < 3 && h && h.alive > g.alive * 0.5 && h.mood < 2) {
        const o = b._to(h.p, g.p);
        D.outs = (D.outs || 0) + 1;
        D.out = b.t + 5;
        D.stuck = 0;
        return void this.tell(g, { do: 'go', p: V(clamp(g.p.x + o.x * 14, -57, 57), clamp(g.p.y + o.y * 14, -57, 57)), run: true }, 'out' + D.outs);
      }
    }
    const now = b.groups[g.target];
    if (g.busy > 0.25 && now?.alive && now.state !== 'back' && now.state !== 'rout') return;
    let best = null,
      bv = -Infinity;
    for (const e of F) {
      const r = role(e),
        d = dist(e.p, g.p),
        n = this.pairs.get(e.id) || 0;
      let v =
        -d * (ride ? 0.45 : 1) -
        n * (how === 'spread' ? 14 : 6) +
        (Math.min(3, wheel(me, r, this.age)) - 1) * 14 +
        (e.id === g.target ? 5 : 0) -
        (e.engine ? 5 : 0);
      if (ride) v += e.busy * 10 - (r === 'hunter' && e.busy < 0.2 ? 26 : 0) - (r === 'line' && e.busy < 0.2 ? 9 : 0);
      if (how === 'shot') v += ['shot', 'gun', 'pierce', 'siege'].includes(r) ? 20 : 0;
      if (how === 'side') v += e.busy * 14;
      if (how === 'mid') v -= Math.abs(this.aside(e.p) - this.aside(this.e)) * 0.8;
      if (v > bv) {
        bv = v;
        best = e;
      }
    }
    if (!best) return;
    this.pairs.set(best.id, (this.pairs.get(best.id) || 0) + g.alive / Math.max(6, best.alive));
    const d = dist(best.p, g.p),
      // round whoever stands between with set spears
      wall =
        ride &&
        d > 14 &&
        F.find((s) => s !== best && ['hunter', 'line'].includes(role(s)) && s.busy < 0.2 && this.mind.between(g.p, best.p, s.p) < 6);
    if (wall) {
      const sd = this.aside(g.p) >= this.aside(wall.p) ? 1 : -1;
      return void this.go(g, this.spot(this.ahead(wall.p) + 4, this.aside(wall.p) + sd * 18), true, b._to(g.p, best.p));
    }
    const run = rush || (ride && d < 24) || (g.boost && g.boost.until > b.t);
    this.tell(g, { do: run && d < 30 ? 'charge' : 'attack', group: best.id }, (run && d < 30 ? 'in' : 'at') + best.id);
  }
  // Who shoots: at whom it hurts most, from behind our own line, and away from men with blades. stay: only what comes into range. far: gives ground sooner
  fire(g, F, foot, stay, far = false) {
    const b = this.b,
      gun = g.engine || ['gun', 'siege'].includes(role(g)),
      r = g.engine ? 23 : Math.max(4, b._range(g));
    const close = this.mind.near(
        g.p,
        F.filter((h) => !shooter(h)),
      ),
      cd = close ? dist(close.p, g.p) - close.wide * 0.4 : 99;
    if (g.busy > 0.25) return;
    if (g.order.do === 'back' && !g.order.done) return;
    const screen = close && foot.some((f) => dist(f.p, close.p) < dist(g.p, close.p) - 1.5 && dist(f.p, g.p) < 14);
    if (!gun && !screen && close && !horse(close) && cd < (far ? 12 : 9) && close.busy < 0.25 && (g.steps || 0) < (far ? 5 : 2) && g.tired < 0.85) {
      const wall = foot.filter((f) => dist(f.p, g.p) < 24 && f.busy < 0.3)[0],
        o = b._to(close.p, wall ? wall.p : g.p),
        from = wall ? wall.p : g.p,
        l = wall ? 5 : 13,
        p = V(clamp(from.x + o.x * l, -56, 56), clamp(from.y + o.y * l, -56, 56));
      g.steps = (g.steps || 0) + 1;
      this.mind.told.set(g.id, 'back' + b.t);
      b.order({ groups: [g.id], do: 'back', p }, this.side);
      return;
    }
    let best = null,
      bv = -Infinity;
    for (const h of F) {
      const d = dist(h.p, g.p),
        v =
          (Math.min(3, wheel(role(g), role(h), this.age)) - 1) * 9 -
          Math.max(0, d - r * 0.9) * 1.2 -
          d * 0.15 -
          (h.busy > 0.3 ? 2 : 0) +
          (g.focus === h.id ? 1.5 : 0) -
          (h.engine ? 3 : 0);
      if (v > bv) {
        bv = v;
        best = h;
      }
    }
    if (!best) return;
    const d = dist(best.p, g.p);
    if (d < r) {
      // no clear shot, or no arrows left: nearer, and in the end with whatever they have in hand
      g.aimed ??= b.t;
      g.dull = 0;
      const dry = b.t - Math.max(g.fired || 0, g.aimed);
      if (dry > 16 && !gun) return void this.tell(g, { do: 'charge', group: best.id }, 'dry' + best.id);
      if (dry > 8) return this.go(g, this.spot(this.ahead(g.p) + 5, (g.lat ?? 0) + (g.id % 2 ? 4 : -4)));
      return void this.tell(g, { do: 'loose', group: best.id }, 'shoot' + best.id);
    }
    g.aimed = null;
    // nothing comes into range any more while the others fight: after them
    g.dull = this.held > 0 ? (g.dull || 0) + 1 : 0;
    if (stay && g.dull < SCRIPT.look) return this.duty.get(g.id)?.do === 'follow' ? this.go(g, this.spot(this.front - 6, g.lat ?? 0)) : undefined;
    if (gun) return void this.tell(g, { do: 'attack', group: best.id }, 'go' + best.id);
    // up to bowshot, a little before our own line but never alone
    const f = Math.min(this.ahead(g.p) + Math.min(9, d - r * 0.9 + 1), foot.length && !far ? this.front + 5 : 1e9);
    this.go(g, this.spot(f, g.lat ?? 0));
  }
  // A hero goes with the men of his zone, a few steps behind them; without men he fights.
  lead(g, M, F) {
    if (g.by === 'you') return;
    const men = M.filter((x) => !hero(x) && !x.engine && x.state !== 'back'),
      own = men.filter((x) => x.zone === g.zone && !x.hid),
      w = (own.length ? own : men.filter((x) => !shooter(x))).sort((x, y) => y.alive - x.alive)[0] || men[0];
    if (!w) return void this.tell(g, { do: 'attack' }, 'alone');
    const p = V(w.p.x - this.axis.x * 3.5, w.p.y - this.axis.y * 3.5);
    if (g.busy < 0.2 || g.mood > 0) if (dist(p, g.p) > 4) this.go(g, p, dist(p, g.p) > 16);
  }

  // ---- at walls
  breached() {
    const b = this.b;
    return !b.home || b.bare || b.t - (this.open_t || 0) < 0 || this.is_open();
  }
  // A gap: a man could walk to the door without breaking anything.
  is_open() {
    if (this.opened) return true;
    if (this.side && this.b.home && !this.b.bare) {
      // a hole where the plan wants to go in is enough, whatever stands behind it
      const w = this.way(0);
      if (w && (!w.piece || this.b.w.pieces.get(w.piece)?.dead)) return (this.opened = true);
    }
    if (Math.floor(this.b.t) % 3) return false;
    const b = this.b,
      from = (this.side ? this.M : this.F) || [], // they are counted with the first look of the captain: a fight may be judged before it
      g = from.find((x) => !x.engine) || from[0];
    return (this.opened = !!g && !!b.door && b._joins(1, b._free_near(g.home || g.p), b._free_near(b.door)));
  }
  engine_near(n) {
    const b = this.b;
    return b.engines.some((e) => e.state !== 'dead' && e.kind !== 'ladder' && (b.door ? this.wall_gap(e.p) : 99) < n);
  }
  wall_gap(p) {
    let d = 99;
    for (const q of this.b.w.pieces.values())
      if (!q.dead && ['wall', 'gate', 'tower'].includes(q.kind) && this.b._its?.(q.id)) d = Math.min(d, q.dist(p));
    return d;
  }
  siege(mind, M, F) {
    this.side ? this.attackers(mind, M, F) : this.garrison(mind, M, F);
  }
  attackers(mind, M, F) {
    const b = this.b;
    // bows and horses alone take no castle
    if (this.is_open() || b.groups.some((g) => g.side === 1 && g.alive && g.state !== 'rout' && !g.quit && !horse(g) && (!shooter(g) || g.engine)))
      this.alone = 0;
    else if ((this.alone = (this.alone || 0) + 1) > 12) return void b.leave(1);
    if (this.no_way()) {
      b.timed = 'tools';
      return void b.leave(1);
    }
    const men_first = b.bare && this.age < LATE_HOLE.from && F.some((e) => !e.engine && e.state !== 'rout' && e.alive);
    // whole parties at once: whoever carries ladders and whoever climbs them go together
    const parties = new Map();
    for (const g of M) {
      let D = this.duty.get(g.id);
      if (hero(g) && !D) {
        const w = M.filter((x) => !x.engine && !hero(x) && !shooter(x)).sort((x, y) => y.alive - x.alive)[0];
        D = { ...((w && this.duty.get(w.id)) || { do: 'near', x: 0, t: b.t }), k: 0 };
        this.duty.set(g.id, D);
      }
      if (!D) this.duty.set(g.id, (D = { do: this.is_open() ? 'in' : 'storm', x: 0, t: b.t, k: 0 }));
      if (b.t > 260 && ['near', 'batter'].includes(D.do) && !shooter(g) && !this.falls_soon()) D.do = 'storm'; // nobody waits for ever
      if (D.do === 'mine') {
        this.dig(g, D);
        continue;
      }
      if (D.do === 'drop') {
        if (this.flies(g) && this.drop(g, D, F)) continue;
        D = { do: this.is_open() ? 'in' : 'near', x: 0, t: b.t, k: 0 };
        this.duty.set(g.id, D);
      }
      if (steel(g) && ['storm', 'batter'].includes(D.do) && !this.is_open()) {
        this.batter(g, D, F); // tanks and walkers shoot the wall down
        continue;
      }
      if (b.hot && g.kind === 'ram' && D.do === 'storm') {
        // a ram is for the gate: at a stone wall it would knock for a quarter of an hour
        const at = (x) => b.w.pieces.get(this.way(x)?.piece),
          k = (this.plan.ways || []).findIndex((z, x) => at(x)?.kind === 'gate' && !at(x).dead);
        if (k >= 0 && at(D.x || 0)?.kind === 'wall') D.x = k;
      }
      if (horse(g)) {
        // at whoever comes out, and in when there is a gap
        const h = F.filter((e) => e.free && dist(e.p, g.p) < 60 && b._joins(1, b._free_near(e.p), b._free_near(g.p))).sort(
          (x, y) => dist(x.p, g.p) - dist(y.p, g.p),
        )[0];
        if (h) this.tell(g, { do: 'charge', group: h.id }, 'out' + h.id);
        else if (this.is_open()) this.tell(g, { do: 'go', p: b.door, run: true }, 'in');
        else this.wait_at(g, D.x || 0, F);
        continue;
      }
      if (men_first && ['storm', 'in', 'batter'].includes(D.do) && !g.engine && this.meet(g, F)) continue;
      if (D.do === 'in' && !g.engine && this.fire_first(F)) {
        this.at_hole(g, F);
        continue;
      }
      if (D.do === 'in' && !g.engine && this.age >= LATE_HOLE.from && b._range(g) > LATE_HOLE.range && this.clear(g, F)) continue;
      if (D.do === 'in' && !g.engine && covers(g, this.age) && this.cover_in()) {
        this.batter(g, D, F);
        continue;
      }
      if (D.do === 'in' && !g.engine && this.age < LATE_HOLE.from && ['gun', 'siege'].includes(role(g))) {
        // guns do not go in with the men: from where they stand they shoot at whoever holds the hole
        const e = this.mind.near(this.way(0)?.p || b.door, F);
        if (e) this.tell(g, { do: 'loose', group: e.id }, 'shoot' + Math.floor(b.t / 12));
        continue;
      }
      const key = D.do + (D.x ?? 0);
      if (!parties.has(key)) parties.set(key, []);
      parties.get(key).push(g);
    }
    for (const gs of parties.values()) {
      const D = this.duty.get(gs[0].id);
      if (D.do === 'near') for (const g of gs) this.wait_at(g, D.x, F);
      else if (D.do === 'batter') for (const g of gs) this.batter(g, D, F);
      else if (['storm', 'in'].includes(D.do) && !this.gathered(gs, D)) for (const g of gs) this.wait_at(g, D.x, F);
      else this.assault(gs, D);
    }
  }
  // From age 4 on nobody runs into a hole that guns look at: everybody who can shoot does so from outside until those behind it are few, or too much time has gone.
  fire_first(F) {
    const b = this.b,
      w = this.way(0);
    if (this.age < LATE_HOLE.from || !w || !this.is_open() || this.fired_in) return false;
    this.hole_t ??= b.t;
    const near = F.filter((g) => dist(g.p, w.p) < LATE_HOLE.near).reduce((n, g) => n + g.alive, 0),
      ours = this.M.filter((g) => dist(g.p, w.p) < LATE_HOLE.near * 1.6 && !g.engine).reduce((n, g) => n + g.alive, 0);
    if (b.t - this.hole_t > LATE_HOLE.secs || (b.t - this.hole_t > LATE_HOLE.least && near < ours * LATE_HOLE.few)) this.fired_in = true;
    return !this.fired_in;
  }
  // A village without walls: its men stand before the hall, and whoever ran past them to the door was shot in the back. So the men come first, the door after them.
  meet(g, F) {
    const b = this.b,
      bow = shooter(g),
      r = b._range(g);
    let best = null,
      bd = 1e9;
    for (const e of F) {
      if (e.engine || e.state === 'rout' || !e.alive) continue;
      const d = dist(e.p, g.p) - (bow ? 0 : shooter(e) ? 5 : 0); // hand to hand rather with those who shoot
      if (d < bd) ((best = e), (bd = d));
    }
    if (!best) return false;
    const quiet = b.t - Math.max(b.last_blow || 0, 20);
    if (quiet > 40) return false; // nobody finds them: to the door
    const near = bow && bd < r * 0.9 && quiet < 12; // a house stands between: they go there
    this.tell(g, near ? { do: 'loose', group: best.id } : { do: 'attack', group: best.id }, (near ? 'clear' : 'to') + best.id);
    return true;
  }
  // Inside they do not run past men who shoot at them: whoever stands on the ground near them is fought first, with everything they have.
  clear(g, F) {
    const b = this.b,
      n = (L) => L.reduce((a, x) => a + (x.engine || x.state === 'rout' ? 0 : x.alive), 0);
    if (n(F) < n(this.M) * LATE_HOLE.go) return !(g.rush = true); // so few are left: straight to the door
    let best = null,
      bd = b._range(g) + 6;
    for (const e of F) {
      const d = dist(e.p, g.p);
      if (!e.engine && e.state !== 'rout' && d < bd) ((best = e), (bd = d));
    }
    if (!best) return false;
    const near = bd < b._range(g) * 0.9;
    this.tell(g, near ? { do: 'loose', group: best.id } : { do: 'attack', group: best.id }, (near ? 'clear' : 'to') + best.id);
    return true;
  }
  at_hole(g, F) {
    const b = this.b,
      w = this.way(0),
      e = this.mind.near(w.p, F);
    if (!e) return;
    const r = b._range(g) * 0.8,
      o = b._to(b.door, w.p),
      far = ['gun', 'siege'].includes(role(g)) || steel(g),
      k = far ? Math.max(8, r * 0.6) : 3, // men close under the wall beside the hole, where those on top of it hardly see them
      s = far ? ((g.id % 5) - 2) * 4 : (g.id % 2 ? 1 : -1) * (4 + (g.id % 3) * 3),
      p = V(clamp(w.p.x + o.x * k - o.y * s, -57, 57), clamp(w.p.y + o.y * k + o.x * s, -57, 57));
    if (dist(p, g.p) > (far ? 7 : 3.5) && (!far || dist(g.p, e.p) > r)) return void this.tell(g, { do: 'go', p, face: V(-o.x, -o.y) }, 'hole');
    this.tell(g, { do: 'loose', group: e.id }, 'hole' + e.id + Math.floor(b.t / 12));
  }
  // The bows shoot from outside at whoever stands by the hole, until half of the foot men are inside.
  cover_in() {
    const b = this.b,
      w = this.way(0);
    if (!w || !b.door || b.t > SCRIPT.late) return false;
    const foot = this.M.filter((g) => !g.engine && !covers(g, this.age) && !['gun', 'siege'].includes(role(g)) && !horse(g) && !hero(g)),
      r = dist(w.p, b.door) - 3,
      n = foot.reduce((a, g) => a + g.alive, 0);
    const inside = (p) => (b.yard_ ? !!b.yard_[b.tile(p.x, p.y)] : dist(p, b.door) < r); // through every ring, not only the first
    return n > 0 && foot.filter((g) => inside(g.p)).reduce((a, g) => a + g.alive, 0) < n / 2;
  }
  // Men and engines of one storm start together: whoever is slow is waited for, but not for ever.
  gathered(gs, D) {
    const w = this.way(D.x || 0),
      b = this.b;
    if (gs.some((g) => !g.free) || !w) return true;
    D.met ??= b.t;
    if (b.t - D.met > SCRIPT.gather) return true;
    const p = this.shelter(w);
    // through a hole they go together too, unless some are at the wall already
    if (this.is_open() && this.M.some((g) => !shooter(g) && dist(g.p, w.p) < dist(p, w.p) - 6)) return true;
    return gs.every((g) => dist(g.p, p) < 17 || dist(g.p, w.p) < dist(p, w.p));
  }
  // Stone throwers and guns are opening the way they are to go in by, and at this pace it falls in time. Looked at every ten seconds.
  falls_soon() {
    const b = this.b,
      w = this.side && b.home && !b.bare && this.way(0),
      q = w?.piece ? b.w.pieces.get(w.piece) : null;
    if (!q || q.dead || b.t > SCRIPT.stones || this.is_open()) return false;
    const S = this.stones;
    if (S?.id === q.id && b.t < S.t + 10) return S.is;
    const L = S?.id === q.id ? [...S.L, [b.t, q.hp]].slice(-7) : [[b.t, q.hp]], // the last minute
      [t0, h0] = L[0],
      pace = b.t > t0 ? (h0 - q.hp) / (b.t - t0) : 0,
      at_it = this.M.some((g) => g.alive > 0 && this.duty.get(g.id)?.do === 'batter' && (g.kind === 'thrower' || ['gun', 'siege'].includes(role(g))));
    this.stones = { id: q.id, t: b.t, L, is: at_it && pace > 0 && b.t + q.hp / pace < SCRIPT.stones + 60 };
    return this.stones.is;
  }
  diggers() {
    return this.M.reduce((n, g) => n + (g.alive > 0 && g.state !== 'rout' && this.duty.get(g.id)?.do === 'mine' ? g.alive : 0), 0);
  }
  // seconds until the tunnel is through, at the pace of those who dig now
  tunnel_in() {
    const D = this.M.map((g) => this.duty.get(g.id)).find((d) => d?.do === 'mine'),
      rate = Math.min(1.5, this.diggers() / 8) * (this.b.sides[0].dig ?? 1);
    return D && rate ? (D.x - (this.tunnel?.k || 0)) / rate : Infinity;
  }
  // so many seconds until those who wait go: the tunnel is through, the next hour comes, or they see that waiting is no use
  wait_left() {
    const t = this.b.t,
      dig = this.tunnel_in();
    if (dig < Infinity && t + dig < SCRIPT.dug) return dig;
    const s = Math.min(...this.steps.filter((x) => !x.done && x.q[0].startsWith('t:')).map((x) => +x.q[0].slice(2) - t));
    return this.id === 'mine' && t < SCRIPT.vain ? Math.min(s, SCRIPT.vain - t) : s;
  }
  // They wait for a wall that will not fall: too few men dig to be through in time, or no gun hits it. Then the hour of the storm is now, not in three minutes.
  in_vain() {
    const id = this.id,
      b = this.b;
    if (!this.side || !b.home || !['mine', 'breach'].includes(id) || this.is_open()) return false;
    if (id === 'mine') return b.t >= SCRIPT.vain && b.t + this.tunnel_in() > SCRIPT.dug;
    const guns = this.M.some((g) => g.alive > 0 && g.state !== 'rout' && (g.kind === 'thrower' || ['gun', 'siege'].includes(role(g))));
    return b.t >= (guns ? SCRIPT.aim : SCRIPT.vain) && !this.falls_soon();
  }
  // Nobody can get in, and nothing they do changes that: no ladder, ram or tower is left, no tunnel comes through, and no wall falls in this storm at the pace it is hit.
  no_way() {
    const b = this.b;
    if (!b.hot || b.bare || b.t < 40 || b.groups.some((g) => g.side === 1 && g.alive && g.by === 'you')) return false; // whom you lead yourself, you also call back
    const n = b.groups.reduce((a, g) => a + g.alive, 0),
      foes = b.groups.reduce((a, g) => a + (g.side === 0 && g.state !== 'rout' ? g.alive : 0), 0),
      crowd = n - foes >= SCRIPT.crowd * foes, // hardly anybody is left inside: they hack on at the wall as long as it gives
      I = (this.idle ||= { n, t: b.t, hp: new Map(), at: b.t, goes: true });
    if (b.t >= I.at + 20) {
      I.goes = false;
      const hp = new Map();
      for (const q of b.w.pieces.values())
        if (!q.dead && q.hp < q.hp_max - 0.5 && b._its?.(q.id)) {
          hp.set(q.id, q.hp);
          const lost = (I.hp.get(q.id) ?? q.hp_max) - q.hp;
          if (lost > 0 && (crowd || b.t + (q.hp * (b.t - I.at)) / lost < SCRIPT.stones + 60)) I.goes = true;
        }
      I.hp = hp;
      I.at = b.t;
    }
    if (
      n !== I.n ||
      I.goes ||
      (!b.last_blow && b.t < 120) || // still on their way
      this.is_open() ||
      this.falls_soon() ||
      b.t + this.tunnel_in() < SCRIPT.dug ||
      this.M.some((g) => g.alive && this.flies(g)) ||
      b.engines.some((e) => ['ladder', 'long_ladder', 'tower', 'ram'].includes(e.kind) && e.state !== 'dead' && !e.spent && b.groups[e.group]?.alive)
    )
      ((I.n = n), (I.t = b.t));
    return b.t - I.t > SCRIPT.lost;
  }
  // The ram is broken, or the gate is too strong for it: whoever does not serve it takes the ladders up the wall beside the gate.
  climbers(gs, q) {
    if (this.falls_soon()) return [];
    const E = this.b.engines.filter((e) => e.state !== 'dead' && !e.spent),
      at = (e) => gs.some((g) => g.id === e.group);
    if (!E.some((e) => e.kind === 'ladder' && e.state !== 'up' && at(e))) return [];
    const busy = gs.filter((g) => E.some((e) => e.group === g.id && !['ladder', 'shield'].includes(e.kind)));
    if (busy.length && !(this.b.t > SCRIPT.gate && q.share() > 0.3)) return [];
    return gs.filter((g) => !busy.includes(g));
  }
  // the nearest wall that their ladders reach over; for a second party one further along or round the corner
  climbable(p, off = null) {
    const b = this.b,
      reach = Math.max(0, ...b.engines.filter((e) => e.kind === 'ladder' && e.state !== 'dead').map((e) => e.reach));
    let best = null,
      bd = off ? 60 : 30;
    for (const q of b.w.pieces.values())
      if (q.kind === 'wall' && !q.dead && q.h <= reach && b._its(q.id) && q.dist(p) < bd && (!off || q.dist(off) > SCRIPT.apart)) {
        bd = q.dist(p);
        best = q;
      }
    return best;
  }
  // With many men against few the ladders go up in two places: whoever is inside cannot be at both. Who goes to the second one, and where it is.
  second(gs, p) {
    const b = this.b,
      own = (g) => b.engines.some((e) => e.group === g.id && e.kind === 'ladder' && e.state !== 'dead'),
      sum = (side) => b.groups.reduce((a, g) => a + (g.side === side && g.state !== 'rout' ? g.alive : 0), 0) * (b.scale || 1);
    if (!b.hot || b.bare || this.is_open()) return null;
    if (!this.two) {
      const bear = gs.filter((g) => g.kind === 'ladder' && own(g));
      if (bear.length < 2 || sum(1) < SCRIPT.split || sum(1) < SCRIPT.crowd * sum(0)) return null;
      const wall = this.climbable(p, p);
      if (!wall) return null;
      const men = gs.filter((g) => !g.engine && !shooter(g) && !hero(g) && !bear.includes(g)).sort((x, y) => y.alive - x.alive);
      this.two = { wall, who: new Set([...bear, ...men].filter((g, i) => (i < bear.length ? i : i - bear.length) % 2).map((g) => g.id)) };
    }
    const { wall, who } = this.two,
      us = gs.filter((g) => who.has(g.id));
    return !wall.dead && us.some(own) ? [wall, us] : null; // their ladders are gone: back to the others
  }
  climb(us, wall) {
    const b = this.b,
      key = 'up' + wall.id;
    if (us.some((g) => this.mind.told.get(g.id) !== key || (g.free && b.t - (g.sent || 0) > 8 && g.busy < 0.1)))
      if (b.order({ do: 'ladder', groups: us.map((g) => g.id), piece: wall.id, auto: true }, 1).ok)
        for (const g of us) {
          this.mind.told.set(g.id, key);
          g.sent = b.t;
        }
    return (g) => this.mind.told.get(g.id) !== key;
  }
  assault(gs, D) {
    const b = this.b,
      w = this.way(D.x || 0),
      q = D.do === 'storm' && w?.piece ? b.w.pieces.get(w.piece) : null,
      far = q && !q.dead ? this.second(gs, w.p) : null;
    if (far) {
      const rest = this.climb(far[1], far[0]);
      gs = gs.filter(rest);
      if (!gs.length) return;
    }
    const up = q && !q.dead && q.kind === 'gate' ? this.climbers(gs, q) : [],
      wall = up.length ? this.climbable(w.p) : null;
    if (wall) {
      gs = gs.filter(this.climb(up, wall));
      if (!gs.length) return;
    }
    const key = D.do + (q && !q.dead ? q.id : 'keep'),
      need = gs.filter((g) => this.mind.told.get(g.id) !== key || (g.free && b.t - (g.sent || 0) > 8 && g.busy < 0.1));
    if (!need.length) return;
    for (const g of gs) {
      this.mind.told.set(g.id, key);
      g.sent = b.t;
    }
    const groups = gs.map((g) => g.id),
      r = q && !q.dead ? b.order({ do: 'storm', groups, piece: q.id, auto: true }, 1) : null;
    if (r?.ok) return;
    if (b.keep && b.order({ do: 'storm', groups, piece: b.keep.id, auto: true }, 1).ok) return;
    b.order({ do: 'attack', groups, auto: true }, 1);
  }
  // Out of bowshot before their way in, and at whoever comes out.
  wait_at(g, x, F) {
    const b = this.b,
      w = this.way(x),
      h = F.find((e) => e.free && dist(e.p, g.p) < 16);
    if (h && !g.engine && !shooter(g)) return void this.tell(g, { do: 'attack', group: h.id }, 'out' + h.id);
    if (!w) return;
    const o = b._to(b.door, w.p),
      s = ((g.id % 5) - 2) * 5,
      p = this.shelter(w, s);
    if (dist(p, g.p) > 6) {
      g.stood = b.t;
      this.round(g, p, o, 'near' + x);
    } else if (!g.engine && !g.banked && b.hot && b.t - (g.stood ??= b.t) > WAITING.after) wait_bank(b, g);
  }
  // To p, round the castle outside bowshot, a part of the way at a time.
  round(g, p, o, key) {
    const b = this.b,
      now = Math.atan2(g.p.x - b.door.x, g.p.y - b.door.y),
      turn = Math.atan2(p.x - b.door.x, p.y - b.door.y) - now,
      t = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(t) < 0.8) return void this.tell(g, { do: 'go', p, face: V(-o.x, -o.y) }, key);
    const n = Math.round(now / 0.6) + Math.sign(t),
      r = Math.max(dist(p, b.door), Math.min(52, dist(g.p, b.door)));
    this.tell(g, { do: 'go', p: V(clamp(b.door.x + Math.sin(n * 0.6) * r, -57, 57), clamp(b.door.y + Math.cos(n * 0.6) * r, -57, 57)) }, 'way' + n);
  }
  // The nearest place before a way in, s steps to its side, where neither bows nor machines on the towers reach.
  shelter(w, s = 0) {
    const b = this.b,
      o = b._to(b.door, w.p);
    let p = null;
    for (let d = this.safe(); d < 62; d += 2) {
      const q = V(w.p.x + o.x * d - o.y * s, w.p.y + o.y * d + o.x * s);
      if (p && (Math.abs(q.x) > 57 || Math.abs(q.y) > 57)) break;
      p = V(clamp(q.x, -57, 57), clamp(q.y, -57, 57));
      if (!b.guns.some((u) => !u.dead && u.arm !== 'beacon' && dist(u.p, p) < b.reach_of(u.range, u.h, false) + 3)) break;
    }
    return p;
  }
  // Steps from a wall that its bows do not reach.
  safe() {
    return (this.far_ ||= 7 + Math.max(12, ...this.F.filter((g) => !g.engine && shooter(g)).map((g) => Math.min(30, this.b._range(g)))));
  }
  other_wall(g) {
    let best = null;
    for (const q of this.b.w.pieces.values())
      if (!q.dead && ['wall', 'gate'].includes(q.kind) && this.b._its?.(q.id) && (!best || q.dist(g.p) < best.dist(g.p))) best = q;
    return best;
  }
  // Guns at the wall; bows at who stands on it.
  batter(g, D, F) {
    const b = this.b,
      w = this.way(D.x || 0),
      left = !(this.plan.ways || []).some((z) => z.piece && !b.w.pieces.get(z.piece)?.dead) && !this.is_open(),
      q = left ? this.other_wall(g) : w?.piece ? b.w.pieces.get(w.piece) : null; // all we aimed at has fallen, and still nobody gets in
    if (!g.engine && !['gun', 'siege'].includes(role(g)) && !steel(g)) {
      const e = w && this.mind.near(w.p, F);
      if (!e) return;
      // not before others are at the wall: behind battlements they shoot better than we do
      if (!(this.mind.in_ > b.t) && !this.is_open() && !this.M.some((x) => !x.free && !shooter(x) && dist(x.p, w.p) < 14)) return this.wait_at(g, D.x, F);
      const r = Math.max(6, b._range(g)) * 0.8,
        o = b._to(b.door, w.p),
        p = V(clamp(w.p.x + o.x * r * 0.75, -57, 57), clamp(w.p.y + o.y * r * 0.75, -57, 57));
      // through the hole they shoot first, if the general says so; then they go in with the others
      if (this.is_open() && !(this.mind.in_ > b.t) && !this.cover_in()) return void this.tell(g, { do: 'attack', group: e.id }, 'in');
      if (dist(p, g.p) > 8 && dist(g.p, w.p) > r) return void this.tell(g, { do: 'go', p, face: V(-o.x, -o.y) }, 'up');
      return void this.tell(g, { do: 'loose', group: e.id }, 'shoot' + Math.floor(b.t / 12));
    }
    if (!q || q.dead) {
      const next = (this.plan.ways || []).findIndex((z) => z.piece && !b.w.pieces.get(z.piece)?.dead);
      if (next >= 0 && next !== D.x) D.x = next;
      return;
    }
    if (g.engine) return void this.tell(g, { do: 'storm', piece: q.id, auto: true }, 'batter' + q.id);
    const r = Math.max(8, b._range(g)) * 0.8;
    if (q.dist(g.p) > r) {
      const at = left ? q.p : w.p,
        o = b._to(b.door, at);
      return void this.tell(
        g,
        { do: 'go', p: V(clamp(at.x + o.x * r * 0.9, -57, 57), clamp(at.y + o.y * r * 0.9, -57, 57)), face: V(-o.x, -o.y) },
        'gun' + q.id,
      );
    }
    this.tell(g, { do: 'loose', piece: q.id }, 'wall' + q.id);
  }
  // Eight men and more dig x seconds from where nobody can shoot at them to the wall; then it falls.
  dig(g, D) {
    const at = this.b.w.pieces.get(this.way(0)?.piece);
    if (!at || at.dead) D.x = 0; // nothing left to dig at: the seconds in x are no way
    const b = this.b,
      w = this.way(0),
      q = w?.piece ? b.w.pieces.get(w.piece) : null;
    if (!q || q.dead) return void (D.do = 'near');
    // they go into the ground where nobody can shoot at them
    const o = b._to(b.door, w.p),
      p = this.shelter(w);
    if (dist(p, g.p) > 7) return void this.round(g, p, o, 'mine');
    // one tunnel for all who dig, not one for each group; at twelve men it is full
    if (this.tunnel?.id !== q.id) this.tunnel = { id: q.id, k: 0 };
    this.tunnel.k += (g.alive / 8) * Math.min(1, 12 / this.diggers()) * (b.sides[0].dig ?? 1);
    if (this.tunnel.k < D.x) return;
    b.events.push({ e: 'mine', p: V(q.p.x, q.p.y), id: q.id });
    b._strike_piece(q, 1e6, 'stone', p); // however thick, and whatever a storm takes off
    D.do = 'near';
    D.x = 0;
  }

  // ---- behind walls
  garrison(mind, M, F) {
    const b = this.b;
    for (const g of M) {
      let D = this.duty.get(g.id);
      if (!D && (g.zone === 'HD' || (g.late && g.free))) this.duty.set(g.id, (D = { do: g.zone === 'HD' ? 'hide' : 'help', x: '', t: b.t, k: 0 }));
      // the wall is open: foot men on a quiet stretch come down to the breach, if they still have the courage
      if (b.hot && b.home && !D && g.zone?.[0] === 'P' && !shooter(g) && !g.engine && !hero(g) && g.nerve > SCRIPT.dare && this.breached() && !b._around(g.p, 9).length)
        this.duty.set(g.id, (D = { do: 'yard', x: '', t: b.t, k: 0 }));
      if (!D) continue;
      switch (D.do) {
        case 'hide': {
          if (!D.k++) g.hid = true;
          // out of the wood when their men are at the walls
          if (this.breached() || b.t > 60 || this.engine_near(8)) {
            this.spring(g);
            D.do = 'help';
          }
          break;
        }
        case 'help': {
          const e = mind.near(g.p, F);
          if (e) this.tell(g, { do: horse(g) ? 'charge' : 'attack', group: e.id }, 'help' + e.id);
          break;
        }
        case 'sally':
          this.go_out(g, D, F);
          break;
        case 'guns': {
          // at engines that can hurt a wall, while they are in range; else everybody shoots from his post as he sees fit
          const r = b._range(g) + 4,
            e = b.engines
              .filter((x) => x.state !== 'dead' && x.kind !== 'ladder' && b.groups[x.group]?.alive && (!b.hot || dist(x.p, g.p) < r))
              .sort((x, y) => dist(x.p, g.p) - dist(y.p, g.p))[0];
          if (e) this.tell(g, { do: 'loose', group: e.group }, 'guns' + e.group);
          else if (b.hot) {
            if (g.free && this.mind.told.get(g.id) !== 'post') b.order({ do: 'post', groups: [g.id], auto: true }, 0);
            this.mind.told.set(g.id, 'post');
          } else if (F.length) this.tell(g, { do: 'loose' }, 'any');
          break;
        }
        case 'keep': {
          if (shooter(g) && !g.free) break;
          const e = mind.near(b.door, F),
            near = e && dist(e.p, b.door) < 11;
          if (near) this.tell(g, { do: 'attack', group: e.id }, 'door' + e.id);
          else if (dist(g.p, b.door) > 6) this.tell(g, { do: 'go', p: b.door, run: true }, 'keep');
          break;
        }
        case 'yard': {
          // at whoever is inside; nobody runs out of the gate
          if (g.zone[0] === 'P' && shooter(g)) break;
          const e = F.filter((x) => !x.engine && dist(x.p, b.door) < 34 && b._joins(0, b._free_near(x.p), b._free_near(b.door))).sort(
            (x, y) => dist(x.p, g.p) - dist(y.p, g.p),
          )[0];
          if (e) this.tell(g, { do: horse(g) ? 'charge' : 'attack', group: e.id }, 'yard' + e.id);
          else if (g.free && g.busy < 0.1 && dist(g.p, b.door) > 9) this.tell(g, { do: 'go', p: b.door }, 'back');
        }
      }
    }
    if (!this.steps.some((s) => s.q[2] === 'sally')) mind.castle(); // without a sally in the script the general still looks for his chance
  }
  go_out(g, D, F) {
    const b = this.b;
    if (D.over) return;
    const e = b.engines
        .filter((x) => x.state !== 'dead' && b.groups[x.group]?.alive && dist(x.p, b.door) < 46)
        .sort((x, y) => dist(x.p, g.p) - dist(y.p, g.p))[0],
      foe = e
        ? b.groups[e.group]
        : this.mind.near(
            g.p,
            F.filter((x) => dist(x.p, b.door) < 40),
          );
    if (!foe || b.t - D.t > D.x || g.alive < g.n0 * 0.5 || g.mood >= 2) {
      D.over = true;
      D.do = 'yard';
      b.order({ do: 'post', groups: [g.id] }, 0);
      return;
    }
    this.tell(g, { do: horse(g) ? 'charge' : 'attack', group: foe.id }, 'sally' + foe.id);
  }
  burn() {
    for (const o of ['pour', 'light']) this.b.order({ do: o, auto: true }, this.side);
  }
}
// Whom _garrison of field.js puts where: null without a plan, else (kind, who-th man of it) -> {z, p}: his zone and, on the walls, the way in he looks after.
export function posts(b) {
  const plan = b.sides[0].plan;
  if (!plan?.put || !STRATS[plan.strat]) return null;
  const by = {},
    off = b.off || V(0, 0);
  for (const q of plan.put) (by[q.k] ||= []).push({ z: q.z, left: Math.ceil(q.n / b.scale) });
  return (k) => {
    const q = by[k]?.find((x) => x.left > 0);
    if (!q) return { z: 'YD', p: null };
    q.left--;
    const w = ZONES[q.z]?.way !== undefined && q.z[0] === 'P' ? plan.ways?.[ZONES[q.z].way] || plan.ways?.[0] : null;
    return { z: q.z, p: w ? V(w.x - off.x, w.y - off.y) : null };
  };
}
// A wood outside the walls for hidden men, or null.
export function hide_out(b, dir) {
  const p = b.door,
    trees = b.w.trees || [];
  let best = null,
    bv = 5;
  for (let y = -52; y <= 52; y += 4)
    for (let x = -52; x <= 52; x += 4) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < 20 || b.shut[b.tile(x, y)]) continue;
      let n = 0;
      for (const t of trees) if (Math.abs(t.x - x) < 5 && Math.abs(t.y - y) < 5) n++;
      const v = n - Math.abs(d - 34) * 0.2 - Math.max(0, ((x - p.x) * dir.x + (y - p.y) * dir.y) / d) * 4;
      if (n > 5 && v > bv) {
        bv = v;
        best = V(x, y);
      }
    }
  return best;
}
