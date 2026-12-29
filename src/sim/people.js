// The people you know by name: who they are, what they are good at, how they feel, and what their work changes.
// Everything lies in c.folk (Map id -> person) and c.house. They have their own chance (c.house.rng), so the rest of the campaign runs as it always did.
// Everybody grows one year older each season. The family, marriages and heirs are in family.js, the events in tales.js, the feasts in feast.js.
import { hero_fig, KIN, house } from './leaf.js';
import { lady } from './marches.js';
import { Defs } from './defs.js';
import { face, child_face, kin_face, is_face } from './face.js';
import { stands, count } from './city.js';
import { seat, seat_id } from './seat.js';

const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const no = (why) => ({ ok: false, why });
export { seat, seat_id };
export const home = seat;
export const season_n = (c) => Math.floor(c.day / C.season);
export const ADULT = 18;
export const age = (c, p) => (p.dead ? p.dead.s : season_n(c)) - p.born;
export const adult = (c) => (c.full ? 15 : ADULT); // the full game has 22 years an age: whoever is fifteen counts
export const grown = (c, p) => age(c, p) >= adult(c);
export const alive = (p) => !!p && !p.dead && !p.gone;

// ---------------------------------------------------------------- chance of their own
export function rnd(c) {
  const H = c.house,
    a = (H.rng = (H.rng + 0x6d2b79f5) >>> 0);
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (c, l) => l[Math.floor(rnd(c) * l.length)];
export const between = (c, a, b) => a + (b - a) * rnd(c);
// Lines that may be needed more than once take turns, so that no joke is told twice running.
export function turn(c, key, l) {
  const R = (c.house.turns ||= {}),
    i = (R[key] = (R[key] ?? Math.floor(rnd(c) * l.length) - 1) + 1);
  return l[i % l.length];
}

// ---------------------------------------------------------------- words
export const NAMES = {
  m: [
    'Aldric',
    'Osric',
    'Edmund',
    'Godwin',
    'Hugh',
    'Wat',
    'Tobias',
    'Perkin',
    'Rafe',
    'Simon',
    'Cuthbert',
    'Dunstan',
    'Piers',
    'Gilbert',
    'Roger',
    'Walter',
    'Harold',
    'Ned',
    'Martin',
    'Giles',
    'Oswin',
    'Edric',
    'Tam',
    'Robin',
    'Miles',
    'Ansel',
    'Jocelin',
    'Hob',
    'Ralf',
    'Stephen',
    'Adam',
    'Barnaby',
    'Thurstan',
    'Lambert',
    'Kit',
    'Warin',
    'Odo',
    'Fulk',
    'Hamo',
    'Jankin',
    'Laurence',
    'Nicholas',
    'Otho',
    'Peregrine',
    'Theobald',
    'Will',
    'Alban',
    'Corin',
  ],
  f: [
    'Edith',
    'Hild',
    'Agnes',
    'Matilda',
    'Joan',
    'Alys',
    'Cecily',
    'Merewen',
    'Marian',
    'Rosamund',
    'Beatrix',
    'Emma',
    'Ida',
    'Elswyth',
    'Winifred',
    'Mabel',
    'Avice',
    'Sibyl',
    'Margery',
    'Nell',
    'Tilda',
    'Audrey',
    'Constance',
    'Gwen',
    'Hawise',
    'Juliana',
    'Lettice',
    'Isabel',
    'Eleanor',
    'Philippa',
    'Thea',
    'Clemence',
    'Amice',
    'Bridget',
    'Dorothy',
    'Ellen',
    'Frideswide',
    'Goda',
    'Helewise',
    'Jill',
    'Katherine',
    'Lucy',
    'Millicent',
    'Petronel',
    'Susanna',
    'Ursula',
    'Annot',
    'Maude',
  ],
};
const HOUSES = [
  'Ashdown',
  'Holloway',
  'Marsh',
  'Thorne',
  'Whitlock',
  'Harrow',
  'Fairfax',
  'Blackwood',
  'Ravenscroft',
  'Hartley',
  'Wainwright',
  'Mortlake',
];
export const he = (p) => (p?.sex === 'f' ? 'she' : 'he'),
  him = (p) => (p?.sex === 'f' ? 'her' : 'him'),
  his = (p) => (p?.sex === 'f' ? 'her' : 'his'),
  He = (p) => (p?.sex === 'f' ? 'She' : 'He');
export const child_word = (p) => (p.sex === 'f' ? 'daughter' : 'son');
export const sgn = (n) => (n > 0 ? '+' : '') + n;

// What people are like. rule = what it does when he or she rules, by number; the words say it on the sheet.
export const TRAITS = {
  brave: { name: 'Brave', line: 'Goes first.', rule: { pace: 0.06 }, says: 'Soldiers are ready 6% sooner', not: 'careful' },
  careful: { name: 'Careful', line: 'Counts the steps down as well as up.', rule: { mend: 0.12 }, says: 'Walls are mended 12% faster', not: 'brave' },
  kind: { name: 'Kind', line: 'Knows the names of the stable boys.', rule: { mood: 3 }, says: 'Mood +3', not: 'hard' },
  hard: { name: 'Hard', line: 'Says it once.', rule: { tax: 0.07, mood: -2 }, says: 'Taxes +7%, mood -2', not: 'kind' },
  greedy: { name: 'Greedy', line: 'Can hear a coin fall on straw.', rule: { tax: 0.1, mood: -3 }, says: 'Taxes +10%, mood -3', not: 'generous' },
  generous: {
    name: 'Open-handed',
    line: 'Lends things, and forgets to whom.',
    rule: { tax: -0.06, mood: 3 },
    says: 'Taxes -6%, mood +3',
    not: 'greedy',
  },
  proud: {
    name: 'Proud',
    line: 'Has never once been lost, only delayed.',
    rule: { lords: -4, pace: 0.05 },
    says: 'Lords like you 4 less, soldiers are ready 5% sooner',
    not: 'patient',
  },
  patient: { name: 'Patient', line: 'Lets other people finish.', rule: { lords: 4 }, says: 'Every lord likes you 4 more', not: 'hot' },
  hot: {
    name: 'Hot-tempered',
    line: 'Sorry by the evening, as a rule.',
    rule: { lords: -3, pace: 0.08 },
    says: 'Lords like you 3 less, soldiers are ready 8% sooner',
    not: 'patient',
  },
  merry: { name: 'Merry', line: 'Laughs before the end of the joke.', rule: { mood: 2 }, says: 'Mood +2, and feasts go better', not: 'gloomy' },
  gloomy: {
    name: 'Gloomy',
    line: 'Expects rain, and is often right.',
    rule: { mood: -1, mend: 0.08 },
    says: 'Mood -1, walls are mended 8% faster',
    not: 'merry',
  },
  clever: { name: 'Clever', line: 'Asks the second question.', rule: { trade: 0.12 }, says: 'Markets earn 12% more', not: '' },
  faithful: { name: 'Faithful', line: 'Will still be here.', rule: { mood: 1 }, says: 'Mood +1', not: '' },
  strong: { name: 'Strong', line: 'Has not been ill since childhood.', rule: {}, says: 'Lives longer', not: 'sickly' },
  sickly: { name: 'Sickly', line: 'Wears a scarf in June.', rule: {}, says: 'Falls ill easily', not: 'strong' },
};
// what a trait says on the sheet: some do another thing in the full game
const FULL_SAYS = {
  patient: 'Words +1',
  proud: 'Words -1, soldiers are ready 5% sooner',
  hot: 'Words -1, soldiers are ready 8% sooner',
  merry: 'Mood +2',
  strong: 'Comes home from battles more often',
  sickly: 'Every battle is a bigger risk',
};
export const trait_says = (c, t) => (c.full && FULL_SAYS[t]) || TRAITS[t]?.says || '';
// The posts. open = the building that has to stand first. per = what one point of skill above 6 (FAIR) is worth.
export const JOBS = {
  steward: { name: 'Steward', word: 'steward', per: 0.015, what: 'Taxes', at: '' },
  captain: { name: 'Captain of the watch', word: 'captain of the watch', per: 0.03, what: 'Soldiers are ready', at: 'barracks' },
  reeve: { name: 'Reeve', word: 'reeve', per: 0.015, what: 'Food from the land', at: 'farm' },
  huntsman: { name: 'Huntsman', word: 'huntsman', per: 0.5, what: 'Game for the pot', at: '' },
  healer: { name: 'Healer', word: 'healer', per: 0.12, what: 'Births and long lives', at: 'well' },
  builder: { name: 'Master builder', word: 'master builder', per: 0.06, what: 'Mending', at: 'yard' },
  priest: { name: 'Priest', word: 'priest', per: 0.5, what: 'Mood from the chapel', at: 'chapel', open: 'chapel' },
  brewer: { name: 'Brewer', word: 'brewer', per: 0.5, what: 'Mood from the tavern', at: 'tavern', open: 'tavern' },
  smith: { name: 'Smith', word: 'smith', per: 0.015, what: 'Gold for new soldiers', at: 'smithy', open: 'smithy' },
  trader: { name: 'Master of the market', word: 'market master', per: 0.015, what: 'Gold from the markets', at: 'market', open: 'market' },
};
export const JOB_IDS = Object.keys(JOBS);
export const the = (p) => (!p ? 'somebody' : p.job ? `${p.name} the ${JOBS[p.job].word}` : p.name);

// ---------------------------------------------------------------- making a person
function marks_of(c, sex, a = null, b = null) {
  const r = (n) => Math.floor(rnd(c) * n),
    one = (k, n) => (a && b && rnd(c) < 0.85 ? (rnd(c) < 0.5 ? a : b)[k] : a && !b && rnd(c) < 0.6 ? a[k] : r(n));
  return {
    skin: one('skin', 4),
    hair: one('hair', 6),
    eyes: one('eyes', 4),
    nose: one('nose', 5),
    jaw: one('jaw', 4),
    brow: one('brow', 3),
    cut: r(6),
    beard: sex === 'm' ? r(5) : 0,
    mark: rnd(c) < 0.3 ? 1 + r(4) : 0,
    seed: r(1000),
  };
}
// The marks are drawn first, so the chance of the campaign runs on as before; then they become the face the painter knows.
export function face_of(c, sex, a = null, b = null) {
  const m = marks_of(c, sex);
  return a && b ? child_face(a, b, m.seed) : a ? kin_face(a, m.seed) : face(m);
}
const used = (c) => {
  const s = new Set(['Ysolt', 'Bram', 'Wren', 'Maud', 'Aldous', 'Rowan', 'Morrec', 'Beatrice', 'Hester', 'Dunstan']);
  for (const p of c.folk.values()) s.add(p.name);
  return s;
};
export function free_name(c, sex, also = []) {
  const s = used(c);
  for (const n of also) s.add(n);
  let L = NAMES[sex].filter((n) => !s.has(n));
  if (!L.length) {
    const now = new Set(also);
    for (const p of c.folk.values()) if (alive(p)) now.add(p.name);
    L = NAMES[sex].filter((n) => !now.has(n));
  }
  return pick(c, L.length ? L : NAMES[sex]);
}
export function some_traits(c, n = 2, first = [], from = Object.keys(TRAITS)) {
  const out = [...first];
  let guard = 0;
  while (out.length < n && guard++ < 60) {
    const t = pick(c, from);
    if (!out.includes(t) && !out.some((x) => TRAITS[x].not === t || TRAITS[t].not === x)) out.push(t);
  }
  return out;
}
// A person who is not yet part of c.folk. join() puts him there.
export function person(c, o = {}) {
  const sex = o.sex || (rnd(c) < 0.5 ? 'm' : 'f'),
    a = o.age ?? Math.round(between(c, 24, 48));
  return {
    id: 'p' + c.house.next++,
    name: o.name || free_name(c, sex, o.not),
    sex,
    born: season_n(c) - a,
    face: o.face || face_of(c, sex),
    traits: o.traits || some_traits(c, 2),
    job: o.job || '',
    skill: clamp(Math.round(o.skill ?? between(c, 4, 7)), 1, 10),
    mood: 55,
    feels: {},
    ties: [],
    home: 0,
    story: [],
    ill: null,
    dead: null,
  };
}
export function join(c, p) {
  c.folk.set(p.id, p);
  settle_home(c, p);
  feel_now(c, p);
  return p;
}
export function tell_of(c, p, text) {
  if (!p || p.story.some((x) => x.text === text)) return;
  p.story.push({ day: c.day, text });
  if (p.story.length > 10) p.story.splice(1, 1);
}

// A new name, also in what has been written down about the birth.
export function rename(c, p, name) {
  const was = `${p.name} was born.`,
    now = `${name} was born.`;
  p.name = name;
  const e = c.house.tree.find((x) => x.id === p.id);
  if (e) e.name = name;
  for (const A of c.annals) {
    if (A.ruler === p.id) A.name = name;
    for (const l of A.lines) if (l.text === was) l.text = now;
  }
  for (const q of c.folk.values()) for (const l of q.story) if (l.text === was) l.text = now;
}

// Where he lives: his own trade's house, else one of the houses, else the keep (0).
export function settle_home(c, p) {
  if (!c.land) return;
  const s = stands(c, home(c)),
    at = JOBS[p.job]?.at,
    L = (at && s.ids[at]) || (p.kin ? null : s.ids.house);
  if (p.home && c.land.pieces.has(p.home) && !c.land.pieces.get(p.home).dead && L?.includes(p.home)) return;
  p.home = L?.length ? L[(p.face.seed || 0) % L.length] : 0;
}

// ---------------------------------------------------------------- ties and feelings
export function tie_of(p, to, kind = '') {
  return p?.ties.find((t) => t.to === to && (!kind || t.kind === kind)) || null;
}
export function tie(c, a, b, kind, n = 50) {
  if (!a || !b || a === b) return;
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const old = tie_of(x, y.id, kind);
    if (old) old.n = clamp(n, 0, 100);
    else {
      if (kind === 'feud' || kind === 'friend' || kind === 'love')
        x.ties = x.ties.filter((t) => !(t.to === y.id && ['feud', 'friend', 'love'].includes(t.kind)));
      x.ties.push({ to: y.id, kind, n });
    }
  }
}
export function untie(a, b, kind) {
  if (!a || !b) return;
  a.ties = a.ties.filter((t) => !(t.to === b.id && t.kind === kind));
  b.ties = b.ties.filter((t) => !(t.to === a.id && t.kind === kind));
}
export const wife_of = (c, p) => {
  const t = p?.ties.find((x) => x.kind === 'wed' && alive(c.folk.get(x.to)));
  return t ? c.folk.get(t.to) : null;
};
export const feud_of = (c, p) => {
  const t = p.ties.find((x) => x.kind === 'feud' && alive(c.folk.get(x.to)));
  return t ? c.folk.get(t.to) : null;
};

// A reason to like you or not. It fades, a grudge much slower.
export function sway(c, p, key, text, n) {
  if (!alive(p) || !n) return;
  const m = p.traits.includes('proud') && n < 0 ? 1.25 : p.traits.includes('faithful') ? (n < 0 ? 0.65 : 1.15) : 1,
    f = (p.feels[key] ||= { text, n: 0 });
  f.text = text;
  f.n = clamp(f.n + n * m, -60, 60);
  feel_now(c, p);
}
export function mood_rows(c, p) {
  const w = [],
    put = (text, n) => {
      n = Math.round(n);
      if (n) w.push({ text, n });
    },
    h = home(c);
  for (const k in p.feels) put(p.feels[k].text, p.feels[k].n);
  if (p.traits.includes('merry')) put('Merry by nature', 6);
  if (p.traits.includes('gloomy')) put('Gloomy by nature', -6);
  if (p.traits.includes('faithful')) put('Faithful', 8);
  const f = feud_of(c, p);
  if (f) put(`Quarrel with ${f.name}`, -8);
  const w_ = wife_of(c, p);
  if (w_) put(`Married to ${w_.name}`, tie_of(p, w_.id, 'wed').n > 55 ? 7 : 1);
  if (h.hungry > 0.1) put('The city is hungry', -12);
  if (p.ill) put('Ill', -6);
  return w;
}
export function feel_now(c, p) {
  let n = 50;
  for (const r of mood_rows(c, p)) n += r.n;
  p.mood = clamp(n, 0, 100);
}
export const fade = (p) => {
  for (const k in p.feels) {
    const f = p.feels[k];
    f.n *= f.n < 0 && k[0] === '!' ? 0.985 : 0.955;
    if (Math.abs(f.n) < 1) delete p.feels[k];
  }
};

// ---------------------------------------------------------------- what their work is worth
export function work_rows(c, p) {
  const w = [{ text: 'Skill', n: p.skill }],
    put = (text, n) => w.push({ text, n });
  if (p.mood >= 70) put('Content', 1);
  else if (p.mood < 26) put('Bitter', -2);
  const f = feud_of(c, p);
  if (f) put(`Quarrel with ${f.name}`, -1);
  if (p.ill) put('Ill', -2);
  if (age(c, p) > 62) put('Getting old', -1);
  return w;
}
export const work_of = (c, p) =>
  clamp(
    work_rows(c, p).reduce((a, r) => a + r.n, 0),
    0,
    10,
  );
export const holder = (c, job) => {
  const p = c.folk?.get(c.house?.posts[job]);
  return alive(p) && p.job === job ? p : null;
};
export const FAIR = 6; // the skill at which a post neither helps nor harms
const vacant = (c, job) => c.house?.posts[job] === 0; // there was somebody, and now there is nobody
const level = (c, job) => {
  const p = holder(c, job);
  return p ? work_of(c, p) : vacant(c, job) ? 3 : FAIR;
};
// In the full game the council does the work (council/members.js); those with a post are faces of the town, and change no number
const rate = (c, job) => ((c.full ? FAIR : level(c, job)) - FAIR) * JOBS[job].per;
export const ruler = (c) => c.folk?.get(c.house?.ruler) || null;
// who really decides: for a child somebody else does
export const reign = (c) => c.folk?.get(c.house?.regent) || ruler(c);
function trait_sum(c, k) {
  const r = c.house && reign(c);
  let n = 0;
  if (c.full && k === 'lords') return 0; // heirs.js: it counts for Words there
  if (r) for (const t of r.traits) n += TRAITS[t]?.rule[k] || 0;
  return n;
}
const by = (c, job) => {
  const p = holder(c, job);
  return p ? the(p) : `Nobody is ${JOBS[job].word}`;
};
const traits_text = (c, k) => {
  const r = reign(c),
    t = r.traits.filter((x) => TRAITS[x]?.rule[k]).map((x) => TRAITS[x].name.toLowerCase());
  return `${r.name} is ${t.join(' and ')}`;
};

// The doors through which the sums of the city read them. R and note as in city.js.
export function folk_flow(c, pl, f, tax, R, note) {
  if (pl.id !== seat_id(c) || !c.house) return;
  const put = (k, text, n) => {
      if (!n) return;
      f[k] += n;
      if (R) note(R, k, text, n);
    },
    trade = f.gold - tax,
    out = pl.siege ? 0.3 : 1;
  if (f.food > 0) put('food', by(c, 'reeve'), f.food * rate(c, 'reeve'));
  if (holder(c, 'huntsman')) put('food', by(c, 'huntsman'), (c.full ? FAIR : level(c, 'huntsman')) * JOBS.huntsman.per * out);
  put('gold', by(c, 'steward'), tax * rate(c, 'steward'));
  const t = trait_sum(c, 'tax');
  if (t) put('gold', traits_text(c, 'tax'), tax * t);
  if (c.house.shock?.tax) put('gold', 'Taxes come in late while nobody is sure', -tax * c.house.shock.tax * shock_left(c));
  if (trade > 0) {
    if (c.house.posts.trader !== undefined) put('gold', by(c, 'trader'), trade * rate(c, 'trader'));
    const m = trait_sum(c, 'trade');
    if (m) put('gold', traits_text(c, 'trade'), trade * m);
    if (c.house.toll && c.t < c.house.toll.until) put('gold', `The share of ${c.house.toll.name}'s father`, -trade * c.house.toll.part);
  }
}
export const shock_left = (c) => {
  const s = c.house?.shock;
  return s ? clamp(1 - (c.t - s.t) / (s.days * C.day), 0, 1) : 0;
};
export function folk_mood(c, pl, s, add) {
  const H = c.house;
  if (pl.id !== seat_id(c) || !H) return;
  if (!c.full && s.n.chapel && H.posts.priest !== undefined) add(by(c, 'priest'), (level(c, 'priest') - 5) * JOBS.priest.per);
  if (!c.full && s.n.tavern && H.posts.brewer !== undefined) add(by(c, 'brewer'), (level(c, 'brewer') - 5) * JOBS.brewer.per);
  const r = reign(c);
  if (!r) return;
  const t = trait_sum(c, 'mood');
  if (t) add(traits_text(c, 'mood'), t);
  if (H.regent) add(`${r.name} rules for a child`, -3);
  else if (!c.full) add(r.skill > 5 ? `${r.name} rules well` : `${r.name} is still learning to rule`, r.skill - 5);
  if (H.shock) add(H.shock.text, H.shock.n * shock_left(c));
}
export function folk_grow(c, pl, d, L, R, note) {
  if (pl.id !== seat_id(c) || !c.house || !L.length || !(L[0] > 0)) return;
  const n = c.full ? 0 : d * (level(c, 'healer') - FAIR) * JOBS.healer.per;
  if (n) {
    L[0] += n;
    if (R) note(R, 'grow', by(c, 'healer'), n);
  }
}
export const folk_pace = (c, pl) => (pl.id === seat_id(c) && c.house ? 1 + rate(c, 'captain') + trait_sum(c, 'pace') : 1) * house.slow(c, 'you'); // slow: after the great bomb, nuke.js
export const folk_mend = (c, pl) => (pl.id === seat_id(c) && c.house ? (1 + rate(c, 'builder') + trait_sum(c, 'mend')) * KIN.works_pace(c) : 1);
export const folk_price = (c, pl) => (pl.id === seat_id(c) && c.house?.posts.smith !== undefined ? 1 - rate(c, 'smith') : 1);
// How the lords see you because of who rules, and whom you married.
export function folk_feel(c, l, put) {
  if (!c.house || c.full) return; // power/relations.js knows it there
  const n = trait_sum(c, 'lords');
  if (n) put(traits_text(c, 'lords'), n);
  for (const e of c.house.tree) {
    const p = c.folk.get(e.id);
    if (p && p.from === l.id && alive(p) && wife_of(c, p)) {
      put(`${p.name}, of ${lady(l) ? 'her' : 'his'} own blood, lives with you`, 12);
      break;
    }
  }
}
// What a post gives now, in words with its number: for the sheet and for choosing.
export function job_says(job, v) {
  const n = (v - FAIR) * JOBS[job].per,
    pc = (x) => `${sgn(Math.round(x * 100))}%`;
  return {
    steward: `Taxes ${pc(n)}`,
    captain: `Soldiers are ready ${Math.abs(Math.round(n * 100))}% ${n < 0 ? 'later' : 'sooner'}`,
    reeve: `Food from the land ${pc(n)}`,
    huntsman: `${Math.round(v * 5) / 10} food a day from the woods`,
    healer: `People: ${sgn(Math.round(n * 10) / 10)} a day`,
    builder: `Mending ${pc(n)} speed`,
    priest: `Mood ${sgn(Math.round((v - 5) * 0.5))}`,
    brewer: `Mood ${sgn(Math.round((v - 5) * 0.5))}`,
    smith: `New soldiers cost ${pc(-n)} gold`,
    trader: `Gold from the markets ${pc(n)}`,
  }[job];
}

// ---------------------------------------------------------------- the first people
const START = [
  ['steward', 5],
  ['captain', 5],
  ['reeve', 5],
  ['huntsman', 5],
  ['healer', 5],
  ['builder', 5],
];
export function make_folk(c, old = false) {
  c.house = {
    v: 1,
    rng: (c.seed * 1597334677 + 77) >>> 0,
    next: 1,
    name: '',
    ruler: '',
    spouse: '',
    heir: '',
    regent: '',
    tree: [],
    posts: {},
    day: c.day,
    offers: {},
    rites: [],
    lead: null,
    guard: -99,
    shock: null,
    toll: null,
    table: null,
    fed: -99,
    safe: season_n(c) + (old ? 1 : 0),
    seen: null,
    since: c.day,
  };
  c.folk = new Map();
  c.annals = [];
  const H = c.house;
  H.name = pick(c, HOUSES);
  // the ruler: one thing that helps and one that costs, so that nobody starts ahead
  const sex = rnd(c) < 0.5 ? 'm' : 'f',
    good = pick(c, ['kind', 'brave', 'careful', 'clever', 'patient', 'merry']),
    but = pick(
      c,
      ['proud', 'hot', 'hard', 'gloomy', 'greedy'].filter((t) => TRAITS[t].not !== good && TRAITS[good].not !== t),
    );
  const r = person(c, { sex, age: 38, skill: 5, traits: [good, but] });
  r.kin = 'ruler';
  join(c, r);
  H.ruler = r.id;
  if (c.full) {
    H.tree.push(leaf(r));
    H.tree[0].ruled = [c.day, 0];
    H.tree.push(leaf(KIN.first_house(c, r)));
    tell_of(c, r, 'Came into a small keep, a few huts and forty people.');
    first_posts(c, old);
    for (const p of c.folk.values()) feel_now(c, p);
    return;
  }
  const gone = person(c, { sex: sex === 'm' ? 'f' : 'm', age: 33, traits: ['kind', 'sickly'] });
  gone.kin = 'spouse';
  join(c, gone);
  tie(c, r, gone, 'wed', 80);
  gone.born -= 3;
  gone.dead = { day: c.day, s: season_n(c) - 3, how: 'fever' };
  gone.story = [{ day: c.day, text: `Married ${r.name}, and died of a fever when their child was small.` }];
  const kid = person(c, { age: 7, skill: 2, traits: [], face: null });
  kid.kin = 'child';
  kid.of = [r.id, gone.id];
  kid.face = face_of(c, kid.sex, r.face, gone.face);
  join(c, kid);
  const sib = person(c, { age: 27, skill: 4 });
  sib.kin = 'sibling';
  sib.grown = 1;
  sib.face = face_of(c, sib.sex, r.face);
  join(c, sib);
  H.tree.push(leaf(r), leaf(gone), leaf(kid, [r.id, gone.id]), leaf(sib));
  H.tree[0].ruled = [c.day, 0];
  H.tree[0].wed = [gone.id];
  H.tree[1].wed = [r.id];
  tell_of(c, r, 'Came into a small keep, a few huts and forty people.'.replace('forty', old ? 'a few' : 'forty'));
  tell_of(c, sib, `Grew up in the shadow of ${r.name}, and does not always mind.`);
  tell_of(c, kid, `Born in the keep. ${He(kid)} knows every stair.`);
  first_posts(c, old);
  const L = JOB_IDS.map((j) => holder(c, j)).filter(Boolean);
  tie(c, L[0], L[2], 'feud', 30);
  tie(c, L[1], L[3], 'friend', 60);
  for (const p of c.folk.values()) if (!p.dead) feel_now(c, p);
}
function first_posts(c, old) {
  const s = stands(c, home(c));
  for (const [job, sk] of START)
    take_post(c, join(c, person(c, { job, skill: sk + (old ? 1 : 0) + (rnd(c) < 0.4 ? 1 : 0), age: Math.round(between(c, 27, 46)) })), job, true);
  if (old)
    for (const job of ['priest', 'brewer', 'smith', 'trader'])
      if (s.n[JOBS[job].open]) take_post(c, join(c, person(c, { job, skill: 6, age: Math.round(between(c, 27, 46)) })), job, true);
}
export const leaf = (p, of = []) => ({ id: p.id, name: p.name, sex: p.sex, born: p.born, died: null, of, wed: [], ruled: null });

const BEGAN = {
  steward: 'Keeps the keys and the counting table.',
  captain: 'Has the watch, and sleeps badly.',
  reeve: 'Walks the fields before anybody is up.',
  huntsman: 'Brings meat, and mud.',
  healer: 'Has seen most of the town with its shirt off.',
  builder: 'Taps every wall in passing.',
  priest: 'Has the chapel, and an opinion.',
  brewer: 'Brews what the town forgives you with.',
  smith: 'Lit the forge.',
  trader: 'Sets the stalls in rows.',
};
export function take_post(c, p, job, first = false) {
  const was = holder(c, job);
  if (was && was !== p) {
    was.job = '';
  }
  if (p.job && p.job !== job && c.house.posts[p.job] === p.id) c.house.posts[p.job] = 0;
  p.job = job;
  c.house.posts[job] = p.id;
  delete p.asked;
  settle_home(c, p);
  tell_of(c, p, first ? BEGAN[job] : `Became ${JOBS[job].word}.`);
}
export function leave_post(c, p) {
  if (p.job && c.house.posts[p.job] === p.id) c.house.posts[p.job] = 0;
  p.job = '';
}
// Two or three who could do it, each with something to be said against him. Nobody of them is in c.folk yet, except family.
export function candidates(c, job, dead = null) {
  const out = [],
    not = [],
    add = (o) => {
      const p = person(c, { ...o, job: '', not });
      not.push(p.name);
      out.push(p);
      return p;
    };
  if (dead && age(c, dead) > 38) {
    const k = add({
      age: Math.round(between(c, 18, Math.min(30, age(c, dead) - 19))),
      skill: 4,
      traits: ['faithful', some_traits(c, 1, [], ['kind', 'merry', 'careful', 'brave'])[0]],
    });
    k.face = face_of(c, k.sex, dead.face);
    k.line = `${dead.name}'s ${child_word(k)}. Learned it by watching.`;
    k.after = dead.id;
  }
  const a = add({
    age: Math.round(between(c, 30, 45)),
    skill: Math.round(between(c, 7, 8.4)),
    traits: [pick(c, ['greedy', 'hot', 'proud']), pick(c, ['clever', 'strong', 'hard'])],
  });
  a.line = turn(c, 'able', [
    `Very good, and the first to say so.`,
    `Left the last place after a disagreement. ${He(a)} was right, apparently.`,
    `The best for miles. Ask ${him(a)}.`,
    'Will work for you, as long as nobody explains anything.',
    `Two towns were sorry to lose ${him(a)}. One was glad.`,
    'Good hands. Watch them.',
  ]);
  const b = add({
    age: Math.round(between(c, 24, 52)),
    skill: Math.round(between(c, 5, 6.4)),
    traits: some_traits(
      c,
      2,
      [pick(c, ['kind', 'merry', 'patient', 'careful'])],
      ['kind', 'merry', 'patient', 'careful', 'generous', 'strong', 'gloomy', 'sickly'],
    ),
  });
  b.line = turn(c, 'plain', [
    `Nobody has a bad word for ${him(b)}, and nobody a loud one.`,
    'Turns up. Does it. Goes home.',
    `Fixed your door last winter and never mentioned it.`,
    'Asked twice whether you were sure.',
    'Not quick, but it stays done.',
    `Everybody's second choice, and nobody can say why not the first.`,
  ]);
  if (out.length < 3 && rnd(c) < 0.6) {
    const d = add({
      age: Math.round(between(c, 48, 53)),
      skill: Math.round(between(c, 7, 8)),
      traits: ['patient', pick(c, ['gloomy', 'sickly', 'careful'])],
    });
    d.line = turn(c, 'oldhand', [
      'Has done it for thirty years somewhere else. Needs two tries to get out of a chair.',
      'Has forgotten more about it than the others know, and says so.',
      'Came out of a quiet old age for this. It was too quiet.',
      'Taught two of the people who taught the others.',
    ]);
  }
  return out;
}
// Posts that open because the building stands now, or stand empty: for the questions in tales.js.
export function open_posts(c) {
  const s = stands(c, home(c));
  return JOB_IDS.filter((j) => (JOBS[j].open ? s.n[JOBS[j].open] > 0 : true) && !holder(c, j));
}

// ---------------------------------------------------------------- orders about one person
export function person_order(c, cmd, who_gives) {
  if (who_gives !== 'you') return no('These are your people.');
  const p = c.folk.get(cmd.who),
    what = cmd.what;
  if (!p) return no('Nobody here has that name.');
  if (!alive(p)) return no(p.dead ? `${p.name} is dead.` : `${p.name} has left.`);
  if (what === 'appoint') {
    if (!Object.hasOwn(JOBS, cmd.job ?? '')) return no('There is no such post.');
    if (JOBS[cmd.job].open && !stands(c, home(c)).n[JOBS[cmd.job].open]) return no(`Build a ${JOBS[cmd.job].open} first.`);
    if (p.job === cmd.job) return no(`${p.name} has that post already.`);
    if (!grown(c, p)) return no(`${p.name} is ${age(c, p)}. That is too young.`);
    if (p.away) return no(`${p.name} is far away.`);
    if (p.id === c.house.ruler) return no('You have enough to do.');
    const was = holder(c, cmd.job);
    return {
      ok: true,
      why: was ? `${was.name} loses the post and will not forget it.` : `${JOBS[cmd.job].name}: ${job_says(cmd.job, work_of(c, p))}.`,
      act: () => {
        if (was) dismiss(c, was);
        take_post(c, p, cmd.job);
        sway(c, p, 'post', 'You gave a post', 14);
        c.tell('people', `${p.name} is your new ${JOBS[cmd.job].word}.`, home(c).p, 'good');
      },
    };
  }
  if (what === 'dismiss') {
    if (!p.job) return no(`${p.name} has no post.`);
    return {
      ok: true,
      why: `${p.name} will not forget it. Somebody else must do the work.`,
      act: () => {
        const j = JOBS[p.job].word;
        dismiss(c, p);
        c.tell('people', `${p.name} is no longer your ${j}. ${He(p)} put the keys on the table and did not slam the door.`, home(c).p);
      },
    };
  }
  if (what === 'grant') {
    const g = cmd.gold;
    if (typeof g !== 'number' || !Number.isFinite(g) || !Number.isInteger(g)) return no('How much gold?');
    if (g < 10) return no('A gift should be at least 10 gold.');
    if (p.id === c.house.ruler) return no('It is your gold already.');
    if (!grown(c, p)) return no(`${p.name} is a child. A wooden horse would do.`);
    if (p.given !== undefined && c.t - p.given < C.day * C.season) return no(`${p.name} has had a gift this season.`);
    if (home(c).store.gold < g) return { ...no(`You need ${g} gold at home.`), cost: { gold: g } };
    const n = Math.round(Math.min(30, 6 + g / 3) * (p.traits.includes('greedy') ? 1.4 : p.traits.includes('proud') ? 0.7 : 1));
    return {
      ok: true,
      cost: { gold: g },
      why: `Mood of ${p.name} +${n} for a while.`,
      act: () => {
        home(c).store.gold -= g;
        p.given = c.t;
        sway(c, p, 'gift', 'Your gift', n);
        tell_of(c, p, `Was given ${g} gold.`);
      },
    };
  }
  if (what === 'name') {
    const t = typeof cmd.name === 'string' ? cmd.name.trim() : '';
    if (!/^[A-Za-z][A-Za-z' -]{1,13}$/.test(t)) return no('A name has 2 to 14 letters.');
    if (!p.kin) return no(`${p.name} has a name already.`);
    for (const q of c.folk.values()) if (q !== p && alive(q) && q.name === t) return no('Somebody here has that name.');
    return { ok: true, act: () => rename(c, p, t) };
  }
  if (what === 'found') return found(c, p, cmd);
  return no('Appoint, dismiss, grant or name?');
}
export function dismiss(c, p) {
  const j = p.job;
  if (!j) return;
  leave_post(c, p);
  p.free = season_n(c);
  sway(c, p, '!post', `You took the post of ${JOBS[j].word} away`, -34);
  tell_of(c, p, `Lost the post of ${JOBS[j].word}.`);
}

// The first ruler is chosen once: name, face, one trait that helps and one that costs, sex, the name of the house. Without any of it the ruler stays as he is.
export const FOUND = { good: ['kind', 'brave', 'careful', 'clever', 'patient', 'merry'], but: ['proud', 'hot', 'hard', 'gloomy', 'greedy'] };
export const HOUSE_NAMES = HOUSES;
export const unfounded = (c) => !!c.house && !c.house.greeted;
function found(c, p, cmd) {
  const H = c.house,
    T = cmd.traits;
  if (H.greeted) return no('That was settled on the first day.');
  if (p.id !== H.ruler) return no('Only the one who rules.');
  const name = cmd.name === undefined ? p.name : typeof cmd.name === 'string' ? cmd.name.trim() : '',
    house = cmd.house === undefined ? H.name : typeof cmd.house === 'string' ? cmd.house.trim() : '';
  if (!/^[A-Za-z][A-Za-z' -]{1,13}$/.test(name) || !/^[A-Za-z][A-Za-z' -]{1,13}$/.test(house)) return no('A name has 2 to 14 letters.');
  for (const q of c.folk.values()) if (q !== p && alive(q) && q.name === name) return no('Somebody here has that name.');
  if (cmd.sex !== undefined && cmd.sex !== 'm' && cmd.sex !== 'f') return no('A lord or a lady?');
  if (cmd.face !== undefined && !is_face(cmd.face)) return no('That is not a face.');
  if (T !== undefined && !(Array.isArray(T) && T.length === 2 && FOUND.good.includes(T[0]) && FOUND.but.includes(T[1])))
    return no('One trait that helps and one that costs.');
  if (T && (TRAITS[T[0]].not === T[1] || TRAITS[T[1]].not === T[0]))
    return no(`Nobody can be both ${TRAITS[T[0]].name.toLowerCase()} and ${TRAITS[T[1]].name.toLowerCase()}.`);
  return {
    ok: true,
    act: () => {
      const was = p.name,
        W = [...c.folk.values()],
        swap = (l) => {
          if (was !== name) l.text = l.text.replace(new RegExp(`\\b${was}\\b`, 'g'), name);
        };
      H.greeted = c.day + 1;
      if (house !== H.name) H.name = house;
      if (name !== was) {
        for (const q of W) q.story.forEach(swap);
        rename(c, p, name);
      }
      if (T) p.traits = [...T];
      if (cmd.sex && cmd.sex !== p.sex) {
        p.sex = cmd.sex;
        for (const t of p.ties)
          if (t.kind === 'wed') {
            const w = c.folk.get(t.to);
            if (w) {
              w.sex = p.sex === 'm' ? 'f' : 'm';
              const n = free_name(c, w.sex);
              rename(c, w, n);
              w.face = face_of(c, w.sex);
            }
          }
      }
      if (cmd.face) p.face = structuredClone(cmd.face);
      if (cmd.face || cmd.sex)
        for (const q of W)
          if (q.of?.includes(p.id)) q.face = face_of(c, q.sex, p.face, c.folk.get(q.of.find((x) => x !== p.id))?.face);
          else if (q.kin === 'sibling') q.face = face_of(c, q.sex, p.face);
      for (const e of H.tree) {
        const q = c.folk.get(e.id);
        if (q) {
          e.sex = q.sex;
          e.name = q.name;
        }
      }
      for (const q of c.folk.values()) if (alive(q)) feel_now(c, q);
    },
  };
}

// ---------------------------------------------------------------- for the sheets
export const mood_word = (n) => (n >= 75 ? 'devoted' : n >= 60 ? 'content' : n >= 42 ? 'well enough' : n >= 26 ? 'unhappy' : 'bitter');
export function kin_word(c, p) {
  const r = ruler(c);
  if (!p || !r) return '';
  if (p === r) return 'You';
  if (tie_of(p, r.id, 'wed')) return p.sex === 'f' ? 'Your wife' : 'Your husband';
  const f = p.sex === 'f',
    of = p.of || [],
    rof = r.of || [];
  if (of.includes(r.id)) return p.ward ? 'Your ward' : f ? 'Your daughter' : 'Your son';
  if (rof.includes(p.id)) return f ? 'Your mother' : 'Your father';
  if ((of.length && of.some((x) => rof.includes(x))) || (p.kin === 'sibling' && r.kin === 'ruler')) return f ? 'Your sister' : 'Your brother';
  if (of.some((x) => (c.folk.get(x)?.of || []).includes(r.id))) return f ? 'Your granddaughter' : 'Your grandson';
  if (
    rof.some((x) => {
      const q = c.folk.get(x);
      return q && (p.sib_of === q.id || (p.kin === 'sibling' && q.kin === 'ruler'));
    })
  )
    return f ? 'Your aunt' : 'Your uncle';
  if (r.kin === 'sibling' && of.some((x) => c.folk.get(x)?.kin === 'ruler')) return f ? 'Your niece' : 'Your nephew';
  if (p.kin === 'cousin') return 'Your cousin';
  const w = p.ties.find((t) => t.kind === 'wed'),
    q = w && c.folk.get(w.to);
  if (q && !p.of) {
    const k = kin_word_blood(c, q);
    return k ? `${f ? 'Wife' : 'Husband'} of ${q.name}` : '';
  }
  return p.kin ? 'Of your family' : '';
}
const kin_word_blood = (c, q) => !!q.kin;
const TIE = { wed: 'Married to', love: 'In love with', friend: 'Friend of', feud: 'Quarrels with', owes: 'Owes something to', kin: 'Kin of' };
export function about_person(c, id) {
  const p = c.folk.get(id) || hero_person(c, id);
  if (!p) return null;
  const w = p.job ? work_of(c, p) : 0;
  return {
    id: p.id,
    name: p.name,
    sex: p.sex,
    face: p.face,
    age: p.hero ? null : age(c, p),
    title: p.hero ? p.title : p.job ? JOBS[p.job].name : kin_word(c, p) || (p.dead ? 'Dead' : 'Townsfolk'),
    kin: p.hero ? '' : kin_word(c, p),
    rules: p.id === c.house.ruler,
    heir: p.id === c.house.heir,
    traits: (p.traits || []).map((t) => ({ id: t, name: TRAITS[t].name, line: TRAITS[t].line, rule: trait_says(c, t) })),
    skill: p.skill || 0,
    work: p.job ? job_says(p.job, w) : '',
    work_why: p.job ? work_rows(c, p) : [],
    mood: Math.round(p.mood ?? 60),
    mood_word: mood_word(p.mood ?? 60),
    mood_why: p.hero || p.dead ? [] : [{ text: 'Everybody begins at', n: 50 }, ...mood_rows(c, p)],
    ties: (p.ties || [])
      .filter((t) => c.folk.has(t.to))
      .map((t) => ({
        to: t.to,
        name: c.folk.get(t.to).name,
        kind: t.kind,
        n: Math.round(t.n),
        text: `${c.folk.get(t.to).dead && t.kind === 'wed' ? 'Was married to' : TIE[t.kind]} ${c.folk.get(t.to).name}`,
      })),
    story: p.story || [],
    ill: p.ill ? { what: p.ill.what, days: p.ill.t, danger: Math.round(p.ill.p * 100) } : null,
    dead: p.dead || null,
    away: p.away || '',
    home: p.home || 0,
  };
}
// The heroes are people you know too. They keep their own rules (c.heroes) and do not age.
const HERO_FACE = {
  ysolt: { sex: 'f', face: { skin: 1, hair: 2, eyes: 1, nose: 1, jaw: 2, brow: 1, cut: 1, beard: 0, mark: 1, seed: 11 } },
  bram: { sex: 'm', face: { skin: 2, hair: 4, eyes: 0, nose: 3, jaw: 3, brow: 2, cut: 3, beard: 4, mark: 0, seed: 22 } },
  wren: { sex: 'f', face: { skin: 0, hair: 1, eyes: 2, nose: 0, jaw: 0, brow: 0, cut: 4, beard: 0, mark: 2, seed: 33 } },
};
export function hero_person(c, id) {
  const h = c.heroes.get(id);
  return h
    ? {
        id: h.id,
        name: h.name,
        hero: true,
        title: h.skill,
        help: h.help,
        ...(HERO_FACE[id] || { sex: h.sex, face: h.face, age: h.age, wear: hero_fig(h.id) }),
        level: h.level,
        hurt: h.hurt,
        dead: h.dead ? { how: 'battle' } : null,
      }
    : null;
}
// Everybody you know, for a list: the family first, then the posts, then the heroes, then the rest.
export function known(c) {
  const fam = c.house.tree.map((e) => c.folk.get(e.id)).filter((p) => alive(p)),
    jobs = JOB_IDS.map((j) => holder(c, j)).filter((p) => p && !fam.includes(p)),
    rest = [...c.folk.values()].filter((p) => alive(p) && !fam.includes(p) && !jobs.includes(p));
  return {
    family: fam.map((p) => p.id),
    posts: jobs.map((p) => p.id),
    heroes: [...c.heroes.keys()],
    others: rest.map((p) => p.id),
    open: open_posts(c),
  };
}
export function explain_person(c, id) {
  const p = c.folk.get(typeof id === 'string' ? id : id?.id);
  if (!p || p.dead) return null;
  const rows = [{ text: 'Everybody begins at', n: 50 }, ...mood_rows(c, p)],
    sum = rows.reduce((a, r) => a + r.n, 0),
    now = Math.round(p.mood),
    tips = [];
  if (sum !== now)
    rows.push({ text: sum > now ? 'It cannot be above 100' : sum < 0 ? 'It cannot be below 0' : 'Changed since this morning', n: now - sum });
  const f = feud_of(c, p);
  if (f) tips.push({ text: `A feast with ${p.name} and ${f.name} at one table could end the quarrel, or feed it.` });
  if (now < 40) tips.push({ text: 'A gift helps for some days. A bitter person with a long memory is a danger.' });
  return {
    what: 'person',
    title: `How ${p.name} feels about you`,
    unit: 'of 100',
    now,
    why: rows.filter((r) => r.n),
    off: 0,
    head: `${p.name} is ${mood_word(now)}.`,
    go: p.job ? `${JOBS[p.job].name}, skill ${work_of(c, p)} of 10: ${job_says(p.job, work_of(c, p))}.` : '',
    tips: tips.slice(0, 2),
  };
}
export const soldiers_home = (c) => count(home(c).garrison);
