// The eight rows of the council: who does a job, you or somebody else. docs/FULL.md 3.2, 7 and docs/full/power.md 11.
// The one rule: a row on "I do it" (me) is yours alone. gate.js holds everybody to it inside c.do itself.
//   mode_of(c, job, place)   'do' they do it | 'ask' they ask first | 'me' I do it. The city's own tick goes before that of the kingdom
//   aim_of(c, job)           key of what they work for
//   rows_of(c)               the page: every row with its ticks, its cities, and `open` (only open rows are shown)
//   presets_of(c)            the line on top; none is on = "Your own mix"
//   job_of(c, cmd)           which rows an order belongs to: [] = never the council's, whatever is ticked
//   open_row(c, job)         puts a row on the page (always on "I do it")
// State in c.council: mode {job}, aim {job}, city {place:{job}}, keep (gold, wood and stone nobody else may touch), open {job: second}.
import { stands } from '../city.js';
import { rel } from '../power/relations.js';
import { is_fort } from '../upgrade.js';

export const MODES = { do: 'They do it', ask: 'Ask me', me: 'I do it' };
// city: may differ from city to city. aims: [key, words, what it means]; the first is the default. opens: when the row comes on the page, words for its news
export const JOBS8 = [
  {
    id: 'food',
    title: 'Steward',
    name: 'Food',
    art: 'land',
    does: 'Food, workers, meals',
    city: true,
    aims: [
      ['winter', 'Enough for winter', 'A full storehouse before the cold comes.'],
      ['kinds', 'Many kinds', 'Different dishes. People like it.'],
      ['cheap', 'Cheap', 'As few hands and as little gold as possible.'],
    ],
    opens: 'who looks after the food',
  },
  {
    id: 'build',
    title: 'Builder',
    name: 'Building',
    art: 'craft',
    does: 'Homes, trades, roads',
    city: true,
    aims: [
      ['need', 'What is missing', 'Only what the place lacks.'],
      ['grow', 'Grow fast', 'Homes and work ahead of the people.'],
      ['fair', 'Beautiful', 'Taverns, chapels and gardens first.'],
    ],
    opens: 'who builds',
  },
  {
    id: 'gold',
    title: 'Treasurer',
    name: 'Gold',
    art: 'coin',
    does: 'Taxes, market, tolls',
    city: true,
    aims: [
      ['even', 'Balanced', 'As high as people will accept.'],
      ['fill', 'Fill the chest', 'High taxes, and sell what we can.'],
      ['happy', 'Happy people', 'Low taxes and feasts.'],
    ],
    opens: 'who looks after the gold',
  },
  {
    id: 'learn',
    title: 'Scholar',
    name: 'Learning',
    art: 'mind',
    does: 'What is studied',
    aims: [
      ['age', 'Next age', 'What the next age needs.'],
      ['city', 'City', 'Food, building and trade first.'],
      ['war', 'War', 'Soldiers and walls first.'],
    ],
    opens: 'who chooses what is studied',
  },
  {
    id: 'guard',
    title: 'Warden',
    name: 'Defense',
    art: 'wall',
    does: 'Walls, guards, answers attacks',
    city: true,
    aims: [
      ['all', 'Everywhere', 'A guard and a wall in every place.'],
      ['border', 'Borders', 'Strong where enemies are near.'],
      ['cheap', 'Cheap', 'Walls and a small watch.'],
    ],
    opens: 'who guards your places',
  },
  {
    id: 'war',
    title: 'General',
    name: 'War',
    art: 'sword',
    does: 'Armies, plans, attacks',
    aims: [
      ['yours', 'Your plans only', 'Starts no war and no attack by himself.'],
      ['weak', 'Take weak places', 'Attacks where it is easy.'],
      ['strong', 'Weaken the strongest', 'Attacks whoever grows too big.'],
    ],
    opens: 'who leads the armies',
  },
  {
    id: 'words',
    title: 'Envoy',
    name: 'Letters',
    art: 'tongue',
    does: 'Small letters and deals',
    aims: [
      ['peace', 'Keep peace', 'Truces and trade, and friendly answers.'],
      ['ally', 'Find allies', 'Also alliances and promises of help. Those can call you into a war.'],
      ['split', 'Split them', 'Trade first, and gold rather than friends.'],
    ],
    opens: 'who writes to the other kings',
  },
  {
    id: 'spies',
    title: 'Spymaster',
    name: 'Spies',
    art: 'shadow',
    does: 'Agents, traitors',
    aims: [
      ['watch', 'Watch', 'Only looks and listens.'],
      ['steal', 'Steal', 'Plans, goods and inventions.'],
      ['harm', 'Harm', 'Fires, lies and open gates.'],
    ],
    opens: 'who leads your spies',
  },
];
export const JOB = Object.fromEntries(JOBS8.map((j) => [j.id, j]));
const mix = (s) => Object.fromEntries(s.split(' ').map((m, i) => [JOBS8[i].id, m]));
export const PRESETS = {
  alone: { name: 'I rule alone', rows: mix('me me me me me me me me') },
  help: { name: 'Help with the basics', rows: mix('do me ask me do me ask me') },
  general: { name: 'I am the general', rows: mix('do do do do do me ask ask') },
  builder: { name: 'I am the builder', rows: mix('do me do me do do ask do') },
  big: { name: 'Only the big things', rows: mix('do do do ask do ask ask ask') },
};
export const KEEPS = [0, 50, 100, 200, 400, 1000];
export const NOT_THEIRS = 'Always yours, whatever you check: big letters, peace, your sworn enemy, your heir, a new age, giving up, the great bomb, bets, great works.';

const no = (why) => ({ ok: false, why });
export const is_open = (c, job) => c.council?.open?.[job] !== undefined;
export const kingdom_mode = (c, job) => (JOB[job] && MODES[c.council?.mode?.[job]] ? c.council.mode[job] : 'me');
export function mode_of(c, job, place = '') {
  const own = place && JOB[job]?.city && c.council?.city?.[place]?.[job];
  return MODES[own] ? own : kingdom_mode(c, job);
}
export const aim_of = (c, job) => {
  const A = JOB[job]?.aims || [];
  return (A.find((a) => a[0] === c.council?.aim?.[job]) || A[0])?.[0] || '';
};
export const may_start_wars = (c) => kingdom_mode(c, 'war') === 'do' && aim_of(c, 'war') !== 'yours';
// Is anything at all ticked? If not, nobody of the council even thinks.
export function anybody(c) {
  const K = c.council;
  if (!K) return false;
  for (const j of JOBS8) if (kingdom_mode(c, j.id) !== 'me') return true;
  for (const p in K.city) for (const j in K.city[p]) if (K.city[p][j] !== 'me') return true;
  return false;
}
// which preset the ticks are now, '' = your own mix
export function preset_now(c) {
  const L = JOBS8.filter((j) => is_open(c, j.id));
  if (L.every((j) => kingdom_mode(c, j.id) === 'me')) return 'alone';
  return Object.keys(PRESETS).find((k) => L.every((j) => PRESETS[k].rows[j.id] === kingdom_mode(c, j.id))) || '';
}
export const presets_of = (c) => {
  const on = preset_now(c);
  return Object.entries(PRESETS).map(([id, p]) => ({ id, name: p.name, on: id === on }));
};
const cities = (c) => c._list().filter((pl) => pl.owner === 'you' && pl.kind !== 'site');
export function rows_of(c) {
  const K = c.council || {},
    L = cities(c);
  return JOBS8.map((j) => {
    const mode = kingdom_mode(c, j.id),
      aim = aim_of(c, j.id);
    return {
      ...j,
      open: is_open(c, j.id),
      mode,
      aim,
      aim_text: j.aims.find((a) => a[0] === aim)[1],
      warn: j.id === 'war' && may_start_wars(c) ? 'May start wars.' : '',
      cities: j.city
        ? L.map((pl) => ({
            place: pl.id,
            name: pl.name,
            mode: mode_of(c, j.id, pl.id),
            own: !!K.city?.[pl.id]?.[j.id],
            differs: mode_of(c, j.id, pl.id) !== mode,
          }))
        : [],
    };
  });
}

// ---------------------------------------------------------------- which row an order belongs to
// Two names: either may give it, and says which one he is (cmd.job). What is not here, and [], is never the council's.
const WALLS = new Set(['wall', 'gate', 'tower', 'moat', 'stairs']);
const by_piece = (c, id) => {
  const q = c.land.pieces.get(id);
  return q && is_fort(q) ? ['guard'] : ['build'];
};
const SMALL = {
  refugees: 'food',
  fever: 'food',
  feast: 'gold',
  trader: 'gold',
  buyer: 'gold',
  tax_men: 'gold',
  tools: 'build',
  smith: 'guard',
  volunteers: 'guard',
};
// Letters. Only what stands here is ever theirs, everything else comes to you: whatever is big (size 3) or new each time (never), your sworn enemy,
// war and peace, a wedding, an heir, a bet, an oath, a league, soldiers or a place that change hands.
const SMALL_DEALS = ['truce', 'trade', 'pass', 'goods', 'secret', 'sorry'],
  BOUND = ['defend', 'ally']; // these can call you into a war: only for an envoy whom you told to find allies
export const deal_theirs = (c, kind) => SMALL_DEALS.includes(kind) || (BOUND.includes(kind) && aim_of(c, 'words') === 'ally');
const costs_more = (d) => !!(d?.give?.place || d?.want?.place || d?.want?.men || d?.terms?.vassal);
export function letter_for(c, q) {
  if (!q || q.council || (q.size || 1) >= 3 || q.never || q.x?.place) return [];
  if (q.kind === 'deal') return deal_theirs(c, q.x?.kind) && !costs_more(q.x) ? ['words'] : [];
  if (q.kind === 'spy_held') return ['spies'];
  return !q.lord && Object.hasOwn(SMALL, q.kind) ? [SMALL[q.kind]] : [];
}
const either = ['war', 'guard'];
const BELONGS = {
  jobs: ['food'],
  rations: ['food'],
  build(c, cmd) {
    const x = cmd.cmd || {},
      ids = x.ids || (x.id ? [x.id] : []);
    if (WALLS.has(x.do)) return ['guard'];
    if (!ids.length) return ['build'];
    const L = ids.map((id) => by_piece(c, id)[0]);
    return L.every((j) => j === L[0]) ? [L[0]] : [];
  },
  upgrade: (c, cmd) => by_piece(c, cmd.id),
  upgrade_all: (c, cmd) => (WALLS.has(cmd.kind) ? ['guard'] : ['build']),
  cancel_upgrade: (c, cmd) => by_piece(c, cmd.id),
  move_upgrade: (c, cmd) => by_piece(c, cmd.id),
  answer: (c, cmd) =>
    letter_for(
      c,
      c.asks.find((a) => a.id === cmd.ask),
    ),
  deal: (c, cmd) => (deal_theirs(c, cmd.kind) && !costs_more(cmd) ? ['words'] : []),
  ...Object.fromEntries(['way', 'dig_works', 'district', 'role', 'modernize'].map((k) => [k, ['build']])),
  ...Object.fromEntries(['tax', 'cart', 'feast', 'rule'].map((k) => [k, ['gold']])),
  trade: (c, cmd) => (cmd.good === 'food' && cmd.n > 0 ? ['food', 'gold'] : ['gold']), // whoever looks after the food may buy it
  research: ['learn'],
  ...Object.fromEntries(['mend', 'ready', 'uprising'].map((k) => [k, ['guard']])),
  ...Object.fromEntries('raise army march patrol camp home guard split join hero gear refit fleet'.split(' ').map((k) => [k, either])),
  ...Object.fromEntries(
    'storm surround raid engine ambush fallback siege plan scout feign dig load unload blockade land bombard air op_plan op_go op op_choice'
      .split(' ')
      .map((k) => [k, ['war']]),
  ),
  ...Object.fromEntries(['talk', 'talk_camp', 'prisoners'].map((k) => [k, ['words']])),
  buy_key: ['gold', ...either], // powder and steel for his soldiers
  spy: ['spies'],
};
export function job_of(c, cmd) {
  const b = Object.hasOwn(BELONGS, cmd?.do ?? '') ? BELONGS[cmd.do] : null;
  return typeof b === 'function' ? b(c, cmd) : b || [];
}

// ---------------------------------------------------------------- when a row comes on the page: one at a time, and not before it matters
export function open_row(c, job) {
  const K = c.council;
  if (!K || !JOB[job] || is_open(c, job)) return false;
  (K.open ||= {})[job] = Math.round(c.t);
  delete K.mode[job]; // it always begins as yours
  c.tell('council', `New on the council page: ${JOB[job].opens}. You do it, until you check something else.`, null, '', 1);
  return true;
}
const AFTER = [0, 750, 1690, 2820, 4230], // seconds after the first row; later ones only keep GAP between them
  GAP = 300,
  OPENING = 2000; // the opening opens the first row itself; should it never end, the rows come all the same
const has_house = (c, kind) => cities(c).some((pl) => stands(c, pl).n[kind]);
const MATTERS = {
  food: () => true,
  build: () => true,
  guard: (c) => c.soldiers() >= 20,
  gold: (c) => has_house(c, 'market'),
  learn: (c) => has_house(c, 'scriptorium'),
  war: (c) => c.count.taken > 0,
  words: (c) => [...c.lords.keys()].filter((id) => rel(c, 'you', id).met).length >= 2,
  spies: (c) => c.spies?.agents?.length > 0,
};
export function rows_step(c) {
  const K = c.council,
    O = (K.open ||= {}),
    t = Object.values(O);
  if (t.length === JOBS8.length || (c.play?.open?.on && c.t < OPENING)) return;
  if (t.length) {
    if (c.t < Math.min(...t) + (AFTER[t.length] ?? 0) || c.t < Math.max(...t) + GAP) return;
  }
  const j = JOBS8.find((x) => O[x.id] === undefined && MATTERS[x.id](c));
  if (j) open_row(c, j.id);
}

// ---------------------------------------------------------------- orders
var ticked; // var, no value here: gate.js may fill it before this line runs
export function when_ticked(fn) {
  ticked = fn;
}
function set(c, K, job, mode, place = '') {
  const was = mode_of(c, job, place);
  if (place) (K.city[place] ||= {})[job] = mode;
  else K.mode[job] = mode;
  if (was !== mode) ticked(c, job, mode, place, was);
}
export const JOBS_ops = {
  weight: { row: 1 },
  // {job, mode, place?} | {job, place, same:true} | {job, aim} | {preset} | {keep} | {job:'war', army}: the general may lead it again
  row(c, cmd, by) {
    if (by !== 'you') return no('This is your council.');
    const K = c.council;
    if (!K || !c.full) return no('There is no council yet.');
    const yes = (fn) => ({
      ok: true,
      act: () => {
        fn();
        K.preset = preset_now(c);
      },
    });
    if (cmd.preset !== undefined) {
      if (!Object.hasOwn(PRESETS, cmd.preset)) return no('Choose one of the five ways to rule.');
      return yes(() => {
        for (const j of JOBS8) if (is_open(c, j.id)) set(c, K, j.id, PRESETS[cmd.preset].rows[j.id]);
      });
    }
    if (cmd.keep !== undefined && !cmd.job) {
      if (!Number.isInteger(cmd.keep) || cmd.keep < 0 || cmd.keep > 100000) return no('How much should always stay in the storehouse?');
      return yes(() => void (K.keep = cmd.keep));
    }
    const J = Object.hasOwn(JOB, cmd.job ?? '') ? JOB[cmd.job] : null;
    if (!J) return no('Choose a job first.');
    if (!is_open(c, J.id)) return no(`${J.name} comes on this page when it first matters. Until then you do it.`);
    if (cmd.army !== undefined) {
      const a = c.armies.get(cmd.army);
      if (J.id !== 'war') return no('Only the general leads armies.');
      if (a?.owner !== 'you') return no('That army is not yours.');
      if (kingdom_mode(c, 'war') === 'me') return no('You lead all armies yourself. Check another box under War first.');
      return yes(() => ticked(c, 'war', 'army', a.id, ''));
    }
    if (cmd.aim !== undefined) {
      if (!J.aims.some((a) => a[0] === cmd.aim)) return no(`Tell the ${J.title.toLowerCase()} something he knows.`);
      return yes(() => void (K.aim[J.id] = cmd.aim));
    }
    let pl = null;
    if (cmd.place !== undefined) {
      pl = c.places.get(cmd.place);
      if (!J.city) return no(`${J.name} is one job for the whole kingdom.`);
      if (!pl) return no('No such place.');
      if (pl.owner !== 'you') return no(`${pl.name} is not yours.`);
    }
    if (cmd.same) {
      if (!pl) return no('Choose a city first.');
      return yes(() => {
        const was = mode_of(c, J.id, pl.id),
          o = K.city[pl.id];
        if (o) {
          delete o[J.id];
          if (!Object.keys(o).length) delete K.city[pl.id];
        }
        const now = mode_of(c, J.id, pl.id);
        if (was !== now) ticked(c, J.id, now, pl.id, was);
      });
    }
    if (!Object.hasOwn(MODES, cmd.mode ?? '')) return no('They do it, they ask you, or you do it. Check one.');
    return yes(() => set(c, K, J.id, cmd.mode, pl?.id || ''));
  },
};
