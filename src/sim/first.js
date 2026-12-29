// The first days: people with names, small things that happen, small things to find, and the first little raid.
// Its own chance (a hash of the campaign's seed), so nothing else in the campaign changes its dice. State: c.flags.first, saved with the rest.
import { RAID, n_many } from './leaf.js';
import { count, stands } from './city.js';
import { power } from './lords.js';
import { seat, seat_id } from './seat.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  home = (c) => seat(c);
const dice = (c, k) => {
  let h = (Math.floor((c.seed || 1) * 7919) ^ Math.imul(k + 11, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const of = (c, k, L) => L[Math.floor(dice(c, k) * L.length) % L.length];
const M = ['Wat', 'Hob', 'Perkin', 'Tobias', 'Ned', 'Giles', 'Rafe', 'Odo', 'Martin', 'Tam', 'Piers', 'Hugh', 'Adam', 'Jankin', 'Simon', 'Will'];
const F = ['Edith', 'Joan', 'Alys', 'Mabel', 'Nell', 'Agnes', 'Tilda', 'Emma', 'Marian', 'Goda', 'Avice', 'Lucy', 'Hild', 'Bridget', 'Annot', 'Ida'];
const LAST = [
  'Reed',
  'Tanner',
  'Oakes',
  'Miller',
  'Pike',
  'Hedges',
  'Sparrow',
  'Fletcher',
  'Brook',
  'Underhill',
  'Carter',
  'Moss',
  'Weaver',
  'Barley',
  'Crabtree',
  'Finch',
];
const WORK = {
  farm: 'works in the fields',
  woodcutter: 'cuts wood',
  quarry: 'breaks stone',
  market: 'has a stall at the market',
  mill: 'grinds the flour',
  bakery: 'bakes before sunrise',
  tavern: 'pours the ale',
  pasture: 'keeps the sheep',
  hunter: 'hunts in the woods',
  fisher: 'fishes',
  smithy: 'hammers at the smithy',
  mine: 'digs for iron',
  butcher: 'cuts the meat',
  chapel: 'rings the bell',
};
const HABIT = [
  'sings while working, badly',
  'has never been farther than the next village',
  'knows every bird by its call',
  'owes half the street a loaf',
  'swears the keep is haunted',
  'wants to see the sea once',
  'grows the best onions here',
  'talks to the horses',
  'counts the stars and gets a new number each night',
  'has not lost an argument in years',
  'is afraid of geese',
  'carves small wooden boats',
  'remembers the last lord, and says little about him',
  'saves a chair for anybody who knocks',
];
// who lives in a house: always the same people for the same house
export function household(c, id) {
  const q = c.land.pieces.get(id);
  if (!q || q.sub !== 'house') return null;
  const pl = c.places.get(q.place || seat_id(c)),
    s = pl ? stands(c, pl).n : {},
    L = Object.keys(WORK).filter((k) => s[k]),
    k = id * 17,
    last = of(c, k, LAST),
    a = of(c, k + 1, M),
    b = of(c, k + 2, F),
    kids = Math.floor(dice(c, k + 3) * 4),
    job = L.length ? of(c, k + 4, L) : '',
    who = dice(c, k + 5) < 0.5 ? a : b;
  const child = of(c, k + 7, dice(c, k + 8) < 0.5 ? M : F);
  return {
    last,
    a,
    b,
    kids,
    child: child === a || child === b ? '' : child,
    line: `${a} and ${b} ${last}${kids ? `, with ${kids === 1 ? 'one child' : `${n_many(['', '', 'two', 'three'][kids], 'children', 'children')}`}` : ''}.`,
    more: `${who} ${job && who === a ? WORK[job] : of(c, k + 6, HABIT)}.`,
  };
}

// ---------------------------------------------------------------- things to find near the keep
const FINDS = [
  ['pot', 'A pot under a stone. Somebody meant to come back for it.', { gold: 12 }],
  ['hen', 'A hen, very annoyed, on five eggs. She comes along.', { food: 8 }],
  ['berries', 'A thicket full of berries. The children are sent out with baskets.', { food: 14 }],
  ['stack', 'Old cut logs under the ferns, still dry.', { wood: 16 }],
  ['tools', 'A broken cart with good iron on its wheels.', { iron: 4 }],
  ['stone', 'Square stones in the grass. Something stood here before us.', { stone: 14 }],
];
export function finds(c) {
  const f = c.flags.first;
  return f && c.t < 1500 ? f.finds.filter((x) => !x.got) : [];
}
function lay(c) {
  const h = home(c),
    out = [];
  for (let i = 0; i < 40 && out.length < 5; i++) {
    const a = ((out.length + dice(c, 100 + i)) / 5) * Math.PI * 2,
      r = 15 + dice(c, 200 + i) * 19,
      p = { x: Math.round(h.p.x + Math.sin(a) * r), y: Math.round(h.p.y + Math.cos(a) * r) },
      g = c.land.ground_at(p);
    if (g > 1 || out.some((q) => dist(q.p, p) < 9)) continue;
    out.push({ id: out.length, k: (Math.floor(dice(c, 300) * 6) + out.length) % 6, p, got: 0 });
  }
  return out;
}
// the order {do: 'find', id}
export function find(c, cmd) {
  const x = c.flags.first?.finds.find((q) => q.id === cmd.id && !q.got);
  if (!x) return { ok: false, why: 'Nothing is there anymore.' };
  return {
    ok: true,
    act: () => {
      x.got = 1;
      const [, text, gain] = FINDS[x.k],
        S = home(c).store;
      for (const k in gain) S[k] += gain[k];
      c.tell(
        'find',
        `${text} ${Object.keys(gain)
          .map((k) => `${gain[k]} ${k}`)
          .join(' ')} for your storehouse.`,
        x.p,
        'good',
      );
    },
  };
}

// ---------------------------------------------------------------- small things that happen
const a_house = (c, k) => {
  const L = stands(c, home(c)).ids.house || [];
  return L.length ? L[Math.floor(dice(c, k) * L.length)] : 0;
};
const at_house = (c, k, f) => {
  const id = a_house(c, k),
    w = id && household(c, id);
  if (w) c.tell('small', f(w), c.land.pieces.get(id).p, 'good');
};
const joy = (c, n, why) => {
  const h = home(c);
  h.joy = Math.min(20, h.joy + n);
  h.joy_why = why;
};
const ask = (c, kind, text, opts) => {
  if (c.asks.length || c.fights.length) return false;
  c.asks.push({
    id: c.next++,
    lord: '',
    kind,
    text,
    until: c.t + 150,
    options: opts.map(([id, t, help, gives]) => ({ id, text: t, help, cost: null, gives })),
  });
  c.tell('ask', text, home(c).p, 'ask');
  return true;
};
const DOGS = ['Cookie', 'Bishop', 'Thunder', 'Mud', 'Baron', 'Turnip'];
const SMALL = [
  [
    18,
    (c) => {
      at_house(c, 1, (w) => `${w.a} ${w.last} props his door open and waves up at the keep.`);
    },
  ],
  [
    62,
    (c) => {
      at_house(c, 2, (w) =>
        c.flags.first.finds.some((x) => x.got)
          ? `${w.b} ${w.last} heard that you pick things up in the grass. She says there is more out there.`
          : `${w.b} ${w.last} says something glints in the grass outside. Nobody has looked yet.`,
      );
    },
  ],
  [
    118,
    (c) => {
      const i = Math.floor(dice(c, 40) * 6),
        A = DOGS[i],
        B = DOGS[(i + 2) % 6];
      return ask(c, 'dog', 'A stray dog has slept at your gate for three nights. The children want to keep it, and they cannot agree on a name.', [
        [A, `Call it ${A}`, 'Half the children cheer.', { joy: 3, why: 'The dog at the gate' }],
        [B, `Call it ${B}`, 'The other half cheers.', { joy: 3, why: 'The dog at the gate' }],
      ]);
    },
  ],
  [
    205,
    (c) => {
      at_house(c, 3, (w) => `${w.a} ${w.last} has built a bench in front of the house. It leans. Everybody sits on it.`);
    },
  ],
  [
    330,
    (c) => {
      const s = dice(c, 50) < 0.5 ? F : M,
        i = Math.floor(dice(c, 51) * 16),
        A = s[i],
        B = s[(i + 5) % 16],
        C = s[(i + 9) % 16];
      return ask(
        c,
        'child',
        'The first child under your rule was born last night. The mother asks you for a name.',
        [A, B, C].map((n) => [n, n, '', { joy: 3, why: 'A child was born' }]),
      );
    },
  ],
  [
    455,
    (c) => {
      const d = c.flags.first.dog;
      if (d) c.tell('small', `${d} has stolen a sausage from the guard room, and shows no regret.`, home(c).p, 'good');
    },
  ],
  [
    560,
    (c) => {
      at_house(c, 4, (w) => `${w.b} and ${w.a} ${w.last} danced in the lane last night. There was no music.`);
    },
  ],
  [
    980,
    (c) => {
      const k = c.flags.first.child;
      if (k) c.tell('small', `Little ${k} smiled for the first time. Three people claim it was at them.`, home(c).p, 'good');
    },
  ],
  [
    1500,
    (c) => {
      const d = c.flags.first.dog;
      if (d) c.tell('small', `${d} now walks the rounds with the night guard. They say the dog is in charge.`, home(c).p, 'good');
    },
  ],
  [
    2900,
    (c) => {
      const k = c.flags.first.child;
      if (k) c.tell('small', `Little ${k} is a year old and walks. Mostly into things.`, home(c).p, 'good');
    },
  ],
];
export function named(c, q, o) {
  const f = c.flags.first;
  if (f && (q.kind === 'dog' || q.kind === 'child')) f[q.kind] = o.id;
}

// ---------------------------------------------------------------- the first raid: only when the guided start asks for it, and only when you are far stronger
export { RAID };
export const raid_army = (c) => (c.flags.raid?.id ? c.armies.get(c.flags.raid.id) || null : null);
export function can_raid(c) {
  const h = home(c),
    foe = [...c.armies.values()].some((a) => a.owner !== 'you' && a.seen && c.hostile(a.owner, 'you') && dist(a.p, h.p) < 90);
  return (
    !c.flags.raid &&
    !foe &&
    !h.siege &&
    !c.fights.length &&
    c.t < 2900 &&
    count(h.garrison) >= RAID.garrison &&
    c.strength_at(h) > power(RAID.men) * RAID.need
  );
}
export function raid(c) {
  if (!can_raid(c)) return false;
  const h = home(c),
    g = c.gate_of(h);
  let p = null;
  for (let i = 0; i < 24 && !p; i++) {
    const a = Math.atan2(g.x - h.p.x, g.y - h.p.y) + (i % 2 ? 1 : -1) * i * 0.13,
      r = 62,
      q = { x: h.p.x + Math.sin(a) * r, y: h.p.y + Math.cos(a) * r };
    if (c.land.ground_at(q) <= 1 && c.way(q, g, 'robbers').length) p = q;
  }
  if (!p) return false;
  const id = c.next++;
  c.flags.raid = { id, t: Math.round(c.t), won: 0 };
  c.armies.set(id, {
    id,
    owner: 'robbers',
    name: 'Robbers',
    units: { ...RAID.men },
    engines: {},
    making: null,
    plans: [],
    hero: '',
    p,
    q: { ...p },
    path: c.way(p, g, 'robbers'),
    order: { do: 'storm', place: 'home' },
    food: 9,
    camp: false,
    fight: 0,
    speed: 1.6,
    seen: true,
    warned: 'home',
    warned_t: c.t - 61,
    hold: 0,
    safe: 0,
    follow: 0,
    join: 0,
    loot: null,
    from: '',
    born: c.t,
    vet: {},
    names: {},
    gear: { weapon: 0, armour: 0 },
    supply: 1,
    fed: 0.5,
  });
  c.tell('warn', `Four robbers come out of the woods and walk toward ${h.name}. They have seen the smoke, not the soldiers.`, p, 'warn');
  return true;
}
function raid_watch(c) {
  const R = c.flags.raid;
  if (!R || R.won) return;
  const a = raid_army(c),
    h = home(c);
  if (!a) {
    R.won = 1;
    return;
  }
  if (a.fight) {
    R.at ??= Math.round(c.t);
    return;
  }
  if (c.strength_at(h) < power(a.units) * 2 || c.t - R.t > 400) {
    c.armies.delete(a.id);
    R.won = 2;
    c.tell('small', 'The robbers have thought better of it and are gone.', a.p, 'good');
  }
}

// once a second, from happen_step
export function first_step(c) {
  if (!c.flags.first) {
    if (c.t > 60) return raid_watch(c);
    c.flags.first = { n: 0, finds: lay(c), dog: '', child: '' };
  } // old saves: no first days for them
  const f = c.flags.first,
    q = SMALL[f.n];
  raid_watch(c);
  if (q && c.t >= q[0] && c.over !== 'lost') {
    if (c.t > q[0] + 240 || q[1](c) !== false) f.n++;
  }
}
