// One engine for all seven ages. The ages themselves are data in ages/a1_medieval.js to a7_space.js; nothing here knows one of them by name.
//   fx(c, key, owner, pl)   the sum of a small effect (world.md 7.1) over inventions, great works, huge projects and buildings; fx_rows says where it comes from
//   opened(c, id, owner)    may this building, soldier, ship, plane, way, district or comfort be had
//   age_door, age_begin     the way into the next age; order {do:'age', what:'begin'}
//   next_new(c)             the soonest new thing; other files add theirs with on_new
// An owner is 'you' or a king's id. Your age stands in c.you.tech.age, his in l.tech.age, the second it began in tech.at.
import { Defs } from './defs.js';
import { AGE } from './ages/all.js';
import { ERA, AGE_K } from './eras.js';
import { UNITS } from './units.js';
import { SHIPS } from './ships.js';
import { COMFORTS } from './goods_table.js';
import { stands } from './city.js';
import { home } from './people.js';
import { TECH, has, done_of, wait_for, learn_rate, price, best_research, open, path_to } from './research.js';
import { WONDERS, building, days_of, speed_of, firm, owner_of } from './wonders.js';
import { rel } from './power/relations.js';
import { turn_world } from './power/turn.js';
import { power_event, part_of } from './slots.js';
import { KIN, n_many } from './leaf.js';
import { dawn_house, dawn_spot } from './growth.js';
import { seat } from './seat.js';

export { AGE };
const no = (why) => ({ ok: false, why }),
  C = Defs.CITY,
  LAST = AGE.length,
  KNOWN = 11, // inventions of an age that open the door behind it; the first age says its own number
  DAWN = 12, // buildings of your seat that are new on the first morning of an age
  STEP_S = 720; // seconds of one step of a huge project, world.md 7.4

// ---------------------------------------------------------------- the tables
// The buildings of the ages become kinds of the `house` command. Not enumerable, like all that came after the first towns.
const BUILD = {}; // id -> { fx, name }
for (const A of AGE)
  for (const b of A.buildings) {
    const era = A.age - 1,
      cost = {};
    for (const k in b.price) if (b.price[k] || k !== 'iron') cost[k] = Math.round(b.price[k] * (k === 'gold' ? ERA.cost : ERA.mat)[era]);
    BUILD[b.id] = b;
    if (!Defs.HOUSE[b.id])
      Object.defineProperty(Defs.HOUSE, b.id, {
        value: {
          name: b.name,
          help: b.does,
          cost: { stone: 0, wood: 0, gold: 0, ...cost },
          age: A.age,
          jobs: b.jobs,
          most: b.most,
          room: 0,
          gold: 0,
          mend: 0,
          city: true,
          hp: Math.round((160 + 1.5 * (b.price.stone || 0)) * AGE_K ** era),
          w: b.w,
          d: b.d,
          h: A.look.tall?.[0] || 4,
          ...(b.tag && { tag: b.tag }),
          ...(b.at?.near && { near: b.at.near }),
        },
        enumerable: false,
        configurable: true,
        writable: true,
      });
  }
const WORK = {}; // great works of the later ages: id -> row
for (const A of AGE) for (const w of A.works) WORK[w.id] = w;
const OPENER = {}; // thing -> the inventions that open it, one is enough
for (const A of AGE) for (const t of A.techs) for (const id of t.fx.opens || []) (OPENER[id] ||= []).push(t.id);

const LISTS = [];
// the inventions of an age, the same rows for everybody: { id, name, line, col, needs, fx, does, story, cost, n, key }
export function techs_of(age) {
  return (LISTS[age] ||= (AGE[age - 1]?.techs || []).map((x) => (x.line === 'stone' ? { ...TECH[x.id], line: 'build' } : TECH[x.id])));
}
export const STEP_SECONDS = STEP_S; // for pages that say how long a huge project still takes
export const age_of = (c, owner = 'you') => (owner === 'you' ? c.you : c.lords?.get(owner))?.tech?.age || 1;

// ---------------------------------------------------------------- may this be had
const PLANE = /^(?:eye|fighter|strike|bomber|sat):(\d)$/;
const age_of_thing = (id) => Defs.HOUSE[id]?.age || UNITS[id]?.[1] || SHIPS[id]?.[1] || COMFORTS[id]?.age || +(id.match(PLANE)?.[1] || 1);
export function opened(c, id, owner = 'you') {
  const by = OPENER[id];
  if (BY_WAY.has(id)) {
    if (chosen(c, owner).some((g) => g.opens?.includes(id))) return true;
    if (!by) return false;
  }
  return by ? by.some((t) => has(c, t, owner)) : age_of(c, owner) >= age_of_thing(id);
}
// What the answers in the trouble of finished huge projects give: [gives]. Such a thing (nuclear weapons) comes from nothing else unless an invention opens it too.
const BY_WAY = new Set(AGE.flatMap((A) => A.project.trouble.ways.flatMap((w) => w.gives?.opens || [])));
function chosen(c, owner) {
  const P = c.projects?.[owner],
    out = [];
  for (const X of P ? [...(P.past || []), ...(P.done ? [P] : [])] : []) {
    const g = X.way && AGE.find((A) => A.project.id === X.id)?.project.trouble.ways.find((w) => w.id === X.way)?.gives;
    if (g) out.push(g);
  }
  return out;
}
// '' or what is missing, in words for the player
// the invention that opens a thing for you soonest, or '' if it is open already or comes another way
export const opener_of = (c, id) => (opened(c, id, 'you') ? '' : (OPENER[id] || []).find((t) => TECH[t].n <= age_of(c, 'you')) || '');
export function needs_text(c, id, owner = 'you') {
  if (opened(c, id, owner)) return '';
  const by = OPENER[id];
  if (!by && BY_WAY.has(id)) return `That comes only out of ${AGE.find((A) => A.project.trouble.ways.some((w) => w.gives?.opens?.includes(id))).project.name}.`;
  return by ? `Needs: ${by.map((t) => TECH[t].name).join(' or ')}.` : `That comes with ${low(AGE[age_of_thing(id) - 1].name)}.`;
}
const low = (s) => s[0].toLowerCase() + s.slice(1),
  name_of = (id) => Defs.HOUSE[id]?.name || UNITS[id]?.[0] || SHIPS[id]?.[0] || COMFORTS[id]?.name || '';
// names of what an invention opens, those that have one
export const opens_of = (tech) => (TECH[tech]?.fx.opens || []).map(name_of).filter(Boolean);

// '' = a building of the ages may stand here, else why not. Asked for {do:'build', cmd:{do:'house', kind}}
export function age_limits(c, pl, x) {
  const b = x.do === 'house' && Object.hasOwn(BUILD, x.kind || '') && BUILD[x.kind];
  if (!b) return '';
  const miss = needs_text(c, b.id),
    n = stands(c, pl).n,
    at = b.at || {};
  if (miss) return miss;
  if (b.most && (n[b.id] || 0) >= b.most)
    return b.most === 1 ? `${pl.name} has one already. More would not help.` : `${pl.name} has ${b.most} already. More would not help.`;
  if (at.in === 'castle' && !['home', 'capital', 'castle'].includes(pl.kind)) return 'It must stand in a castle or a capital.';
  if (at.in === 'free' && pl.kind !== 'free') return 'It can only stand in a free city.';
  if (at.with && !n[at.with]) return `First build this here: ${low(Defs.HOUSE[at.with].name)}.`;
  if (at.one)
    for (const q of c._list())
      if (q.owner === 'you' && stands(c, q).n[b.id]) return `Yours stands in ${q.name}. One is enough for the whole kingdom.`;
  return '';
}

// ---------------------------------------------------------------- small effects
// A building gives some things only where it stands, some to its region; places, power and the like add up over all of them;
// a percent for the whole kingdom counts once for each kind, however many cities have one.
const scope = (key) =>
  /^(mood|learn|sight|room|ready\.|rate\.)/.test(key) ? 'place' : key === 'calm' ? 'region' : key === 'reach' || key === 'power' ? 'sum' : 'once';

// Everything that fx reads, as one number. It is looked at once a step, and again when you learn or build in between.
function print_of(c) {
  for (const pl of c._list()) stands(c, pl);
  let h = c._stands.rev | 0;
  const add = (n) => (h = (Math.imul(h, 31) + n) | 0),
    word = (s) => {
      for (let i = 0; i < s.length; i++) add(s.charCodeAt(i));
    },
    man = (id) => {
      const P = c.projects?.[id];
      add(age_of(c, id) * 1000 + done_of(c, id).length);
      if (P) add(stood(c, id) ? 7 : 3);
    };
  man('you');
  add(c.trophies?.length || 0);
  for (const l of c.lords.values()) man(l.id);
  for (const pl of c._list()) word(pl.owner || '-');
  for (const W of c.wonders) if (W.done) add(W.id * 2 + (firm(c, W) ? 1 : 0));
  return h;
}
export function fx_rev(c) {
  const D = c.research?.done,
    M = (c._fx ||= { rev: 0, rows: new Map(), tally: new Map() });
  if (M.n === c.n && M.D === D && M.len === D?.length && M.plan === c.land.plan_rev) return M.rev;
  const p = print_of(c);
  if (p !== M.print || M.D !== D) {
    M.rev++;
    M.rows.clear();
    M.tally.clear();
  }
  M.print = p;
  M.n = c.n;
  M.D = D;
  M.len = D?.length;
  M.plan = c.land.plan_rev;
  return M.rev;
}
// how many buildings of each kind an owner has, in all or in one region
function tally(c, owner, region = '') {
  const M = c._fx,
    id = owner + '|' + region;
  let T = M.tally.get(id);
  if (T) return T;
  M.tally.set(id, (T = {}));
  for (const pl of c._list())
    if (pl.owner === owner && pl.kind !== 'site' && (!region || pl.region === region)) {
      const n = stands(c, pl).n;
      for (const k in n) if (BUILD[k] && n[k]) T[k] = (T[k] || 0) + n[k];
    }
  return T;
}
function from_buildings(n, key, once, rows) {
  for (const k in n) {
    const v = BUILD[k]?.fx[key];
    if (v && n[k]) rows.push({ text: BUILD[k].name, n: v * (once ? 1 : n[k]) });
  }
}
const EMPTY = Object.freeze([]);
// [{ text, n }], largest first; they add up to fx(). With a place also what stands there or in its region. Do not change the list, it is kept.
export function fx_rows(c, key, owner = 'you', pl = null) {
  fx_rev(c);
  const s = scope(key),
    here = pl && (s === 'place' || s === 'region') ? pl : null,
    id = `${key}|${owner}|${here ? here.id : ''}`,
    M = c._fx.rows;
  let R = M.get(id);
  if (R) return R;
  R = [];
  const now = age_of(c, owner),
    put = (text, v) => {
      if (typeof v === 'number' && v) R.push({ text, n: v });
    };
  if (owner !== 'you') for (let a = 1; a < now; a++) for (const x of AGE[a - 1].techs) put(x.name, x.fx[key]);
  for (const k of done_of(c, owner)) if (TECH[k]) put(TECH[k].name, TECH[k].fx[key]);
  for (const W of c.wonders) if (W.done && WORK[W.kind] && owner_of(c, W) === owner && firm(c, W)) put(WORK[W.kind].name, WORK[W.kind].fx[key]);
  for (let a = 1; a <= now; a++) if (a < now || stood(c, owner)) put(AGE[a - 1].project.name, AGE[a - 1].project.gives?.[key]);
  for (const g of chosen(c, owner)) put('What you chose for the huge project', g[key]);
  if (owner === 'you' && c.trophies?.length) for (const r of part_of('trophies.js').trophy_fx(c, key)) put(r.text, r.n);
  if (s === 'sum' || s === 'once') from_buildings(tally(c, owner), key, s === 'once', R);
  else if (here && s === 'place') from_buildings(stands(c, here).n, key, false, R);
  else if (here && here.region) from_buildings(tally(c, owner, here.region), key, true, R);
  R = R.length ? R.sort((a, b) => Math.abs(b.n) - Math.abs(a.n) || (a.text < b.text ? -1 : 1)) : EMPTY;
  M.set(id, R);
  return R;
}
export function fx(c, key, owner = 'you', pl = null) {
  let n = 0;
  for (const r of fx_rows(c, key, owner, pl)) n += r.n;
  return n;
}
// only what the buildings of this one place give
export function fx_at(c, key, pl) {
  const n = stands(c, pl).n;
  let v = 0;
  for (const k in n) if (BUILD[k]?.fx[key]) v += BUILD[k].fx[key] * n[k];
  return v;
}

// ---------------------------------------------------------------- the next age
// does the huge project of the age he lives in stand
function stood(c, owner) {
  const P = c.projects?.[owner];
  return !!P && P.id === AGE[age_of(c, owner) - 1].project.id && !!(P.done || (P.step >= 4 && P.p >= 1));
}
// The three conditions with how far each is. rows: { text, n, of, miss: ids of the key inventions you lack }
export function age_door(c, owner = 'you') {
  const n = age_of(c, owner),
    A = AGE[n - 1];
  if (n >= LAST) return { ok: false, rows: [] };
  const miss = A.keys.filter((k) => !has(c, k, owner)),
    known = A.techs.filter((x) => has(c, x.id, owner)).length,
    of = A.known || KNOWN,
    P = c.projects?.[owner],
    up = stood(c, owner),
    rows = [
      { text: 'Key inventions', n: A.keys.length - miss.length, of: A.keys.length, miss },
      { text: 'Inventions of this age', n: Math.min(known, of), of },
      { text: A.project.name, n: up ? 5 : P?.id === A.project.id ? Math.min(4, P.step || 0) : 0, of: 5 },
    ];
  return { ok: rows.every((r) => r.n >= r.of), rows };
}
const tech_of = (c, who) => {
  if (who === 'you') return ((c.you ||= { faith: 60 }).tech ||= { age: 1, part: 0, done: [], project: null });
  const l = c.lords.get(who);
  return l && (l.tech ||= { age: 1, part: 0, done: [], project: null });
};
// Somebody enters age n. Places, armies, ways and stocks stay; houses, prices and deposits follow the new age by themselves.
export function age_begin(c, who, n) {
  const T = tech_of(c, who),
    A = AGE[n - 1];
  if (!T || !A || n <= T.age) return false;
  Object.assign(T, { age: n, part: 0, project: null, at: c.t });
  if (who === 'you') {
    if (c.play?.arc) (c.play.arc.age_t ||= [0])[n - 1] = c.t;
    c._stands.clear();
    c._learn = null;
    c.tell('age', `${A.name} begins. ${A.dawn}`, home(c)?.p || null, 'good', 3);
  } else {
    T.done = [];
    const l = c.lords.get(who);
    c.tell(
      'age',
      rel(c, 'you', who).met ? `${l.name} has entered ${low(A.name)}.` : `Travelers tell of a land where ${low(A.name)} has begun.`,
      null,
      '',
      2,
    );
  }
  if (c._fx) c._fx.n = -1;
  power_event(c, { kind: 'age', by: who, n });
  return true;
}
export const AGES_ops = {
  weight: { age: 3 },
  // {do:'age', what:'begin', heir: the id of one of descendants(c), heirs.js, hero: who goes on as an old master}
  // {do:'age', what:'dawn'} right after it: one building of your seat is new, at most DAWN. The scene (ui/play/jump.js) gives them one after the other, `at` = where
  age(c, cmd, by) {
    if (by !== 'you') return no('Kings turn by their own clock.');
    if (cmd.what === 'dawn') {
      const T = c.play?.arc?.turn,
        pl = seat(c);
      if (!pl || !T || c.t - T.t > C.day || (T.dawn || 0) >= DAWN) return no('The first morning is over.');
      return {
        ok: true,
        why: '',
        cost: {},
        act: () => {
          T.at ||= dawn_spot(c, pl);
          const q = dawn_house(c, pl, T.at);
          T.dawn = q ? (T.dawn || 0) + 1 : DAWN;
          return q ? { at: { x: q.p.x, y: q.p.y } } : {};
        },
      };
    }
    if (cmd.what !== 'begin') return no('There is no such thing in this game.');
    const n = age_of(c) + 1,
      D = age_door(c),
      miss = D.rows.find((r) => r.n < r.of);
    if (n > LAST) return no('There is no age after this one.');
    if (miss)
      return {
        ...no(
          miss.miss
            ? `First learn ${miss.miss.map((k) => low(TECH[k].name)).join(' and ')}.`
            : miss.of === 5
              ? `First finish this: ${miss.text}.`
              : `Learn ${n_many(miss.of - miss.n, 'more invention')} of this age first.`,
        ),
        detail: { rows: D.rows },
      };
    return {
      ok: true,
      why: '',
      cost: {},
      detail: { rows: D.rows },
      act: () => {
        const L = KIN.descendants(c, n); // before anything changes: the three you were shown
        // a fight of yours goes on through the change, as it began: its men, guns and leaders are written down in it. The general has it, so that nothing pulls you away
        for (const f of [...c.fights]) if (f.owner.includes('you') && (f.wait || (f.how && f.how !== 'leave'))) c.do({ do: 'fight', id: f.id, how: 'leave', hand: 'answer' });
        age_begin(c, 'you', n);
        turn_world(c, n, cmd); // hero: who goes on with you as an old master
        KIN.house_turns(c, n, L, cmd.heir);
      },
    };
  },
};

// ---------------------------------------------------------------- the soonest new thing
const SOURCES = new Map();
// f(c) -> { name, eta: seconds from now, kind } or null. For signs of deposits, first blocks, city tiers, better soldiers ...
export const on_new = (id, f) => SOURCES.set(id, f);
on_new('study', (c) => {
  const id = c.research?.now;
  return id ? { name: TECH[id].name, eta: wait_for(c, id), kind: 'study' } : null;
});
on_new('sketch', (c) => {
  const id = c.research?.now,
    left = id ? price(c, id) / 2 - c.research.points : 0,
    v = learn_rate(c) / C.day;
  return left > 0 && v > 0 ? { name: `First drawings: ${low(TECH[id].name)}`, eta: left / v, kind: 'sketch' } : null;
});
on_new('project', (c) => {
  const P = c.projects?.you,
    A = AGE[age_of(c) - 1].project;
  if (!P || P.id !== A.id || P.paused || stood(c, 'you')) return null;
  return { name: A.steps[P.step || 0], eta: (1 - (P.p || 0)) * STEP_S * (P.hurry ? 0.75 : 1), kind: 'project' };
});
on_new('work', (c) => {
  const W = building(c),
    v = W && WONDERS[W.kind] ? speed_of(c, W) : 0;
  if (!v) return null;
  const q = Math.min(4, Math.floor(W.p * 4 + 1e-6) + 1);
  return {
    name: `${WONDERS[W.kind].name}, ${['', 'a quarter', 'half', 'three quarters', 'all'][q]} done`,
    eta: ((q / 4 - W.p) * days_of(c, W.kind) * C.day) / v,
    kind: 'work',
  };
});
export function next_new(c) {
  let best = null;
  for (const f of SOURCES.values()) {
    const x = f(c);
    if (x && Number.isFinite(x.eta) && (!best || x.eta < best.eta)) best = x;
  }
  return best;
}

// ---------------------------------------------------------------- a test player: studies his way to the door, with a taste of his own, and goes through it
const TASTE = { turtle: 'building', steady: 'food', builder: 'building', raider: 'war', diplomat: 'wealth', delegator: 'learning', gambler: 'war' };
export function bot_ages(c, style = 'steady') {
  if (style === 'idle') return;
  const R = c.research;
  if (R && !R.now && !R.queue.length) {
    // two for the door, then one for himself
    const P = c.projects?.you,
      part = P && !P.done && AGE[c.age - 1].project.parts?.find((x) => x.id === P.spots?.[P.step]?.part && !has(c, x.needs)), // the ship waits for this one
      id =
      (part && path_to(c, part.needs)[0]) ||
      best_research(c, R.done.length % 3 === 2 ? TASTE[style] || 'food' : 'age') || AGE.flatMap((A) => A.techs).find((x) => open(c, x.id))?.id;
    if (id) c.do({ do: 'research', id });
  }
  if (age_door(c).ok) c.do({ do: 'age', what: 'begin' });
}
