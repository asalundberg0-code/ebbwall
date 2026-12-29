// What your kingdom learns. An age is a list of inventions in clear lines; each one changes a rule, opens a choice or makes a better soldier.
// c.research = { now, queue, done, points, part, purse, lords }   now = the invention in work, points = learning put into it so far.
// The inventions stand in ages/a1_medieval.js to a7_space.js; what they open and their small effects are read by ages.js. Yours lie in c.research.done, a king's in his tech.done.
// Hooks: has(c, id, owner) is the only question the rest of the game asks. Numbers that a rule of the first age needs stand in ART.
import { Defs } from './defs.js';
import { stands, flows, count, mood_of, aim_of } from './city.js';
import { holder, work_of, reign } from './people.js';
import { wonder_of, WONDERS } from './wonders.js';
import { AGE } from './ages/all.js';
import { ERA } from './eras.js';
import { age_of, techs_of, fx, fx_at, fx_rows, opens_of } from './ages.js';
import { world } from './slots.js';
import { learn_push } from './pace.js';
import { seat } from './seat.js';
import { FIRST, great } from './scenes.js';
import { rel } from './power/relations.js';
import { row_of } from './units.js';
import { KINGDOMS, perk } from './power/kingdoms.js';
import { KIN, n_many } from './leaf.js';

const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  no = (why) => ({ ok: false, why });
// The numbers of the inventions, in one place.
export const ART = {
  plough: { hands: 1 },
  three: { spring: 15 },
  collar: { speed: 1.5, wait: 80 },
  saw: { wood: 16 },
  fodder: { meat: 6, milk: 3 },
  barrow: { speed: 1.5 },
  jetty: { room: 2 },
  crane: { mend: 1.5 },
  arch: { mood: 4 },
  stones: { harm: 1.18 },
  buttress: { time: 0.75, cost: 0.8 },
  rings: { coat: 1.18, nerve: 0.2 },
  guilds: { gold: 2.5 },
  loom: { gold: 6 },
  bellows: { iron: 7 },
  bills: { buy: 0.8, sell: 1.5 },
  clock: { workers: 0.07 },
  cog: { gold: 14 },
  stirrup: { harm: 1.25 },
  longbow: { harm: 1.22 },
  train: { reach: 140, bag: 9 },
  windlass: { harm: 1.35 },
  trebuchet: { stone: 1.6 },
  plate: { coat: 1.25 },
  survey: { mood: 5 },
  hospital: { back: 0.25 },
  paper: { cheap: 10 },
  glasses: { rate: 1.5 },
  university: { each: 6 },
  printing: { rate: 1.4, mood: 4 },
};
export const COST = [0, 22, 58, 110, 180, 260, 350]; // the first age: learning, by how far along the tree it stands
const BASE = [0, 0, 160, 310, 900, 1900, 2300, 2600], // later ages: base of the age x step of the column (world.md 7.2); set by played ages, so that each lasts about as long
  FAR = [0, 1, 1.6, 2.4, 3.4, 4.5];
// every invention of all ages: the row of its age file with cost, age (id), n (number of the age) and key
export const TECH = {};
for (const A of AGE)
  for (const x of A.techs)
    TECH[x.id] = { ...x, cost: A.age === 1 ? COST[x.col] : Math.round(BASE[A.age] * FAR[x.col]), age: A.id, n: A.age, key: A.keys.includes(x.id) };
const AGE1 = { ...AGE[0], needs: 0, techs: AGE[0].techs.map((x) => TECH[x.id]) };
// what the old learning page shows, until LEARNTAB makes the new one
export const AGES = [AGE1, { id: 'gunpowder', name: 'The age of gunpowder', needs: 24, lines: [], techs: [], door: 'Beyond: the age of gunpowder' }];
export const LINES = Object.fromEntries(AGES.flatMap((A) => A.lines));
export const QUEUE = 3,
  PURSE = 45; // so much learning waits when nobody has said what to study

export const research0 = () => ({ now: '', queue: [], done: [], points: 0, part: {}, purse: 10, lords: {} });
export function research_new(c) {
  const R = (c.research ||= research0());
  R.queue ||= [];
  R.done ||= [];
  R.part ||= {};
  R.points ||= 0;
  R.purse ||= 0;
  R.lords ||= {};
  c._known = null;
  return R;
}
// The one question. Yours is kept as a set, made again when the list has grown. A king knows all of the ages behind him.
export function has(c, id, owner = 'you') {
  if (owner !== 'you') return !!TECH[id] && (TECH[id].n < age_of(c, owner) || done_of(c, owner).includes(id));
  const D = c.research?.done;
  if (!D || !D.length) return false;
  let K = c._known;
  if (!K || K.of !== D || K.n !== D.length) {
    K = c._known = new Set(D);
    K.of = D;
    K.n = D.length;
  }
  return K.has(id);
}
export const knows = (c, owner, id) => has(c, id, owner);
// what somebody has learned; of a king in the full game only the age he lives in
const NOT = [];
export const done_of = (c, owner) =>
  (owner === 'you' ? c.research?.done : c.full ? c.lords.get(owner)?.tech?.done : c.research?.lords[owner]?.done) || NOT;
// Every realm that knows a thing makes it 6% cheaper for you, a trade partner 12%, at most 30%.
export function spread(c, id) {
  if (!c.full) return 0;
  let n = 0;
  for (const l of c.lords.values()) if (l.alive && has(c, id, l.id)) n += (rel(c, 'you', l.id).pact?.trade || 0) > c.t ? 12 : 6;
  return Math.min(30, n);
}
// what it costs you now, and why: rows in learning, the whole price first
export function price_rows(c, id) {
  const X = TECH[id],
    rows = [{ text: 'Learning it from nothing', n: X.cost }],
    s = spread(c, id);
  let n = X.cost;
  if (s) rows.push({ text: 'Others know it already', n: (-X.cost * s) / 100 });
  if (has(c, 'paper')) rows.push({ text: 'Paper', n: (-X.cost * ART.paper.cheap) / 100 });
  for (let i = 1; i < rows.length; i++) n += rows[i].n;
  if (c.full && X.n < age_of(c, 'you')) {
    rows.push({ text: 'It is of an older age', n: -n / 2 });
    n /= 2;
  }
  return { n: Math.round(n), rows };
}
export function price(c, id) {
  const X = TECH[id],
    n = X.cost * (1 - (spread(c, id) + (has(c, 'paper') ? ART.paper.cheap : 0)) / 100);
  return Math.round(c.full && X.n < age_of(c, 'you') ? n / 2 : n);
}
const put_in = (c, id) => {
  const R = c.research;
  return id === R.now ? R.points : R.part[id] || 0;
};
export const got_of = (c, id) => (c.research ? put_in(c, id) : 0);
export const open = (c, id) => !!TECH[id] && TECH[id].n <= age_of(c, 'you') && !has(c, id) && TECH[id].needs.every((n) => has(c, n));
// everything that must come first, the nearest first, itself last
export function path_to(c, id) {
  const out = [],
    go = (k) => {
      if (has(c, k) || out.includes(k)) return;
      for (const n of TECH[k].needs) go(n);
      out.push(k);
    };
  go(id);
  return out;
}

// ---------------------------------------------------------------- where learning comes from, a day. The rows add up to the sum.
// look: another way to see what stands in a place, for "and with one more?"
export function learning(c, rows = null, look = stands) {
  let all = 0;
  const put = (text, n, place = '') => {
    if (!n) return;
    all += n;
    if (rows) rows.push({ text, n, place });
  };
  put('Talk at your court', 5);
  const schools = {}; // place -> what is taught there a day
  if (c.full && age_of(c, 'you') > 1) put('Scholars who travel to you', TRAVEL * ERA.learn[age_of(c, 'you') - 1]);
  for (const pl of c._list()) {
    if (pl.owner !== 'you' || pl.kind === 'site') continue;
    const was = all,
      s = look(c, pl),
      full = (k) => {
        const j = pl.jobs.find((x) => x.id === k);
        return j && j.max ? j.n / j.max : +(look !== stands); // of a building that is only thought of
      },
      shut = pl.siege ? 0.5 : 1,
      n = s.n.scriptorium || 0;
    if (n)
      put(
        n > 1 ? `Scriptoria of ${pl.name}` : `The scriptorium of ${pl.name}`,
        (((s.up?.learn || 0) * (1 + (n - 1) * 0.5)) / n) * full('scriptorium') * shut * (has(c, 'glasses') ? ART.glasses.rate : 1), // how new the school is counts in s.up.learn already (upgrade.js)
        pl.id,
      ); // a second one in the same place finds fewer who can read
    if (s.n.chapel)
      put(
        `${s.n.chapel > 1 ? 'Chapels' : 'The chapel'} of ${pl.name}`,
        Math.min(4, 2 + s.n.chapel) * (pl.kind === 'village' ? 0.5 : Math.max(0.3, full('chapel'))) * shut,
        pl.id,
      );
    if (has(c, 'university') && BIG_PLACE.has(pl.kind))
      put(`The masters of ${pl.name}`, ART.university.each * shut * (c.full ? ERA.learn[age_of(c, 'you') - 1] : 1), pl.id);
    if (c.full) put(`Better schools in ${pl.name}`, ((all - was) * fx_at(c, 'learn', pl)) / 100, pl.id);
    schools[pl.id] = all - was;
  }
  const p = holder(c, 'priest');
  if (p && !c.full) put(`${p.name} the priest teaches`, work_of(c, p) * 0.4);
  const r = c.house && reign(c);
  if (r?.traits?.includes('clever')) put(`${r.name} is clever`, 3);
  if (c.full) {
    put(
      'Schools of the new age',
      world().world_learn(c, (text, n, place = '') => {
        put(text, n, place);
        if (place) schools[place] = (schools[place] || 0) + n;
      }),
    ); // it may put rows of its own and return the rest
    // The best school counts in full, each further one six tenths of the one before it: twenty cities do not run through an age in an hour.
    const L = Object.values(schools).sort((a, b) => b - a);
    put('Your cities teach much the same', L.reduce((n, x, i) => n - x * (1 - FURTHER ** i), 0));
  }
  const base = all;
  if (has(c, 'printing')) put('Printed books', base * (ART.printing.rate - 1));
  if (c.full) {
    for (const r of fx_rows(c, 'learn')) put(r.text, (base * r.n) / 100);
    put('Your people love to learn', all * (perk(c, 'you', 'learn') - 1));
  }
  if (c.full) put('Your ruler reads everything', base * 0.01 * KIN.skill_you(c, 'works'));
  if (c.full && c.ship?.rule) put('The long peace', all);
  if (c.full && learn_push(c) > 1) put('The scribes are close to something', all * (learn_push(c) - 1));
  return all;
}
const FURTHER = 0.6,
  TRAVEL = 8; // x ERA.learn: what a small land learns all the same
const BIG_PLACE = new Set(['home', 'castle', 'capital', 'free']);
export const learn_rate = (c) => (c._learn && c._learn.n === c.n ? c._learn.v : (c._learn = { n: c.n, v: learning(c) }).v);
export const two_at_once = (c) => !!wonder_of(c, 'library');
// Seconds until each of a row is known, at the pace of today: { id: seconds }. The same steps as research_step: with the library the second one is studied too, once it is open.
export function times_of(c, row) {
  const R = c.research,
    v = learn_rate(c) / C.day,
    two = two_at_once(c),
    L = [...row],
    left = {},
    out = {},
    can = (id) => TECH[id].needs.every((n) => has(c, n) || out[n] !== undefined);
  if (v <= 0) return Object.fromEntries(L.map((id) => [id, Infinity]));
  for (const id of L) left[id] = Math.max(0, price(c, id) - put_in(c, id));
  if (L.length && !R.now) left[L[0]] = Math.max(0, left[L[0]] - (R.purse || 0)); // what lies ready is put in at once
  for (let t = 0; L.length; ) {
    const both = two && L[1] && can(L[1]) ? [L[0], L[1]] : [L[0]],
      d = Math.min(...both.map((id) => left[id]));
    t += d / v;
    for (const id of both) if ((left[id] -= d) <= 1e-9) (out[id] = t), L.splice(L.indexOf(id), 1);
  }
  return out;
}
// seconds until it is known; those before it in the row count too
export function wait_for(c, id) {
  const R = c.research,
    L = [R.now, ...R.queue].filter(Boolean);
  return times_of(c, L.includes(id) ? L : [id])[id];
}

function next_one(c) {
  const R = c.research;
  while (!R.now && R.queue.length) {
    const id = R.queue.shift();
    if (!open(c, id)) continue;
    R.now = id;
    R.points = R.part[id] || 0;
    delete R.part[id];
  }
  if (R.now && R.purse > 0) {
    R.points += R.purse;
    R.purse = 0;
  }
}
// what an invention lets you make: "you can now build the coal power house. ..." and where that is done
export function new_things(id) {
  const X = TECH[id],
    L = X?.fx?.opens || [],
    m = /^(.*?)\bOpens (.+?)\.(.*)$/s.exec(X?.does || '');
  if (!L.length || !m) return { text: '' };
  const men = L.some((k) => row_of(k));
  return { text: `you can now ${L.every((k) => row_of(k)) ? 'raise' : men ? 'have' : 'build'} ${m[2]}. ${`${m[1]}${m[3].trim()}`.trim()}`.trim(), go: men ? 'army:raise' : Defs.HOUSE[L[0]] && L[0] !== 'rail' ? `build:${L[0]}` : 'build' };
}
// It is known from now on. how = where it came from, when it was not your own scholars
export function invent(c, id, how = '') {
  const R = c.research,
    X = TECH[id];
  if (!X || has(c, id)) return;
  R.done.push(id);
  c._known = null;
  delete R.part[id];
  R.queue = R.queue.filter((k) => k !== id);
  if (R.now === id) {
    R.purse += Math.max(0, R.points - price(c, id));
    R.now = '';
    R.points = 0;
  }
  c._stands.clear();
  R.last = id;
  R.last_t = c.t;
  const N = new_things(id),
    own = `${X.name}: ${N.text || X.does}`; // its name comes first: the newspaper has no title over it
  if (FIRST[id]) great(c, 'first', how || [own, X.story].filter(Boolean).join(' '), seat(c).p, 'good', { tech: id });
  else {
    c.tell('invent', how || own, seat(c).p, 'good', how ? 1 : 2, N.go);
    const n = c.news.at(-1); // told in silence while land changes hands: then there is none
    if (n?.e === 'invent' && n.t === c.t) n.tech = id;
  }
  next_one(c);
}
// once a second
export function research_step(c) {
  const R = c.research,
    d = 1 / C.day,
    v = learn_rate(c) * d;
  if (R.now) {
    R.points += v;
    if (two_at_once(c) && R.queue[0] && open(c, R.queue[0])) {
      const k = R.queue[0];
      R.part[k] = (R.part[k] || 0) + v;
      if (R.part[k] >= price(c, k)) invent(c, k);
    }
    if (R.now && R.points >= price(c, R.now)) invent(c, R.now);
  } else {
    R.purse = Math.min(PURSE, R.purse + v);
    if (R.purse >= 20 && c.t > (R.asked || 0) && AGE.some((A) => A.techs.some((x) => open(c, x.id)))) {
      R.asked = c.t + 2 * C.day;
      c.tell('learn', 'Your scholars wait to hear what they should study.', seat(c).p, '');
    }
  }
  // the lords learn too, each in his own order
  if (c.n % 200 < 20)
    for (const l of c.lords.values())
      if (c.full) king_learns(c, l);
      else if (l.alive) {
        const o = (R.lords[l.id] ||= { n: 0, done: [] }),
          pl = c.places.get(l.id);
        if (pl?.owner !== l.id) continue;
        let own = 0;
        for (const q of c._list()) if (q.owner === l.id && q.kind === 'village') own++;
        o.n += 10 * d * (LORD.rate + LORD.level * pl.level + own) * (pl.siege ? 0.3 : 1);
        const id = lord_next(c, l.id, o);
        if (id && o.n >= TECH[id].cost) {
          o.n -= TECH[id].cost;
          o.done.push(id);
          if (WARLIKE.has(id)) c.tell('learn', `${l.name} has learned something new: ${TECH[id].name.toLowerCase()}.`, pl.p, '');
        }
      }
}
const LORD = { rate: 8, level: 2 },
  WARLIKE = new Set(['longbow', 'stirrup', 'windlass', 'trebuchet', 'plate', 'stones', 'rings']);
// what each lord cares for most; the rest he takes by price
const LEAN = {
  fen: ['longbow', 'plough', 'windlass'],
  crag: ['crane', 'stones', 'rings'],
  vale: ['stirrup', 'collar', 'plate'],
  ember: ['bellows', 'windlass', 'trebuchet'],
  mere: ['guilds', 'loom', 'bills'],
  holt: ['longbow', 'hospital', 'saw'],
  tor: ['bellows', 'plate', 'crane'],
};
export function lord_next(c, id, o = c.research.lords[id]) {
  const D = o.done,
    free = AGES[0].techs.filter((x) => !D.includes(x.id) && x.needs.every((n) => D.includes(n)));
  if (!free.length) return '';
  const want = new Set();
  for (const k of LEAN[id] || []) {
    const go = (q) => {
      if (D.includes(q)) return;
      want.add(q);
      TECH[q].needs.forEach(go);
    };
    go(k);
  }
  return free.sort((a, b) => a.cost - (want.has(a.id) ? 60 : 0) - (b.cost - (want.has(b.id) ? 60 : 0)) || (a.id < b.id ? -1 : 1))[0].id;
}
// The full game: race.js moves a king's `tech.part` from 0 to 1, and what he knows follows it: four in five of the age when he turns, each king what suits him.
const LIKE = {
  food: () => 0.5,
  build: (n) => 1 - n.courage,
  stone: (n) => 1 - n.courage,
  trade: (n) => n.greed,
  war: (n) => n.courage,
  mind: (n) => n.curious,
};
function king_learns(c, l) {
  const T = l.tech,
    L = T && l.alive && techs_of(T.age);
  if (!L?.length) return;
  T.done ||= [];
  if (T.done.length >= Math.floor(Math.min(1, T.part || 0) * L.length * 0.8)) return;
  const n = KINGDOMS[l.id]?.n || { courage: 0.5, greed: 0.5, curious: 0.5 },
    worth = (x) => x.cost * (1.4 - LIKE[x.line](n)) * (x.key ? 0.7 : 1),
    free = L.filter((x) => !T.done.includes(x.id) && x.needs.every((k) => T.done.includes(k))).sort(
      (a, b) => worth(a) - worth(b) || (a.id < b.id ? -1 : 1),
    );
  if (!free.length) return;
  T.done.push(free[0].id);
  if (free[0].line === 'war' && rel(c, 'you', l.id).met)
    c.tell('learn', `${l.name} has learned something new: ${free[0].name.toLowerCase()}.`, null, '', 0);
}
// Who is ahead: you and every living lord, the most learned first.
export function standings(c) {
  const L = [{ id: 'you', name: 'You', n: c.research.done.length, done: c.research.done }];
  for (const l of c.lords.values())
    if (l.alive) {
      const D = done_of(c, l.id);
      let n = D.length;
      if (c.full) for (let a = 1; a < age_of(c, l.id); a++) n += techs_of(a).length;
      L.push({ id: l.id, name: l.name, n, done: D });
    }
  return L.sort((a, b) => b.n - a.n || (a.id === 'you' ? -1 : 1));
}
// A castle taken: in its chests you find one thing its lord knew and you did not.
export function spoils_of(c, id) {
  const x = Object.values(TECH)
    .filter((k) => open(c, k.id) && has(c, k.id, id))
    .sort((a, b) => b.cost - a.cost || (a.id < b.id ? -1 : 1))[0];
  if (x) invent(c, x.id, `In the chests of ${c.lords.get(id)?.name || 'the castle'} you find how it is done: ${x.name.toLowerCase()}. ${x.does}`);
}

// ---------------------------------------------------------------- orders: {do:'research', id}  {.., first:true}  {.., drop:true}
export const research_ops = {
  research(c, cmd, by) {
    if (by !== 'you') return no('Only you decide what your scholars study.');
    const R = c.research,
      id = cmd.id,
      X = Object.hasOwn(TECH, id || '') ? TECH[id] : null;
    if (!X) return no('Nobody has heard of that.');
    if (has(c, id)) return no('You know this already.');
    if (X.n > age_of(c, 'you')) return no('That belongs to a later age.');
    const row = [R.now, ...R.queue].filter(Boolean),
      at = row.indexOf(id);
    const lay = (L) => {
      if (R.now && L[0] !== R.now) {
        R.part[R.now] = R.points;
        R.now = '';
        R.points = 0;
      }
      R.queue = L.filter((k) => k !== R.now);
      next_one(c);
    };
    if (cmd.drop) {
      if (at < 0) return no('Nobody is studying that.');
      return {
        ok: true,
        act: () => {
          const gone = new Set([id]);
          for (const k of row) if (path_to(c, k).some((n) => gone.has(n))) gone.add(k);
          lay(row.filter((k) => !gone.has(k)));
        },
      };
    }
    const way = path_to(c, id),
      new_ = way.filter((k) => !row.includes(k));
    if (cmd.first) {
      const L = [...way, ...row.filter((k) => !way.includes(k))];
      if (L.length > QUEUE + 1) return no(`Your scholars can keep ${QUEUE + 1} things in mind. Take one away first.`);
      return { ok: true, cost: {}, why: '', act: () => lay(L) };
    }
    if (at >= 0) return no(at ? 'It is already waiting in line.' : 'They are studying it now.');
    if (new_.length > QUEUE + 1 || row.length + new_.length > QUEUE + 1)
      return no(
        new_.length > 1 && new_.length > QUEUE + 1 - row.length
          ? `First learn ${TECH[way[0]].name.toLowerCase()}.`
          : `The line is full: one in work and ${QUEUE} waiting.`,
      );
    return { ok: true, cost: {}, why: '', act: () => lay([...row, ...new_]) };
  },
};

// ---------------------------------------------------------------- what the rules read
export const jobs_in = (c, k) =>
  k !== 'farm'
    ? C.trade[k].jobs
    : Math.max(1, Math.round((C.trade.farm.jobs - (has(c, 'plough') ? ART.plough.hands : 0)) * (c.full ? 1 + fx(c, 'price.jobs_farm') / 100 : 1)));
export const farm_day = (c, season) => C.trade.farm.season[season] + (season === 0 && has(c, 'three') ? ART.three.spring : 0);
export const herd_day = (c, season, milk) => {
  const T = C.trade.pasture,
    F = season === 3 && has(c, 'fodder');
  return milk ? T.milk[season] + (F ? ART.fodder.milk : 0) : T.season[season] + (F ? ART.fodder.meat : 0);
};
export const work_share = (c) => C.workers + (has(c, 'clock') ? ART.clock.workers : 0);
export const rooms_more = (c, lv) => (lv > 1 && has(c, 'jetty') ? ART.jetty.room : 0);
export const cart_speed = (c, owner) => (knows(c, owner, 'collar') ? ART.collar.speed : 1);
// dearer in every age, as kings count it too (relations.js worth): else you buy iron here and swap it for their gold, for ever
export const buy_price = (c, k) => C.price[k][0] * (c.full ? ERA.cost[c.age - 1] || 1 : 1) * (has(c, 'bills') ? ART.bills.buy : 1);
export const sell_price = (c, k) => C.price[k][1] * (has(c, 'bills') ? ART.bills.sell : 1);
// How much gold the shops still pay for goods today: a third of a day's income. More would make a full store of grain worth more than all taxes.
const buys_a_day = (c) => Math.max(100 * (ERA.cost[c.age - 1] || 1), (c.vault.sum?.earns || 0) * 0.3);
export function sales_left(c) {
  if (!c.full || !c.vault) return 1e9;
  const V = c.vault.sold_now,
    most = buys_a_day(c);
  return V ? Math.max(0, Math.min(most, most - V.g + (most * (c.t - V.t)) / Defs.CITY.day)) : most;
}
export function sold_for(c, gold) {
  if (c.full && c.vault) c.vault.sold_now = { t: Math.round(c.t), g: Math.round(buys_a_day(c) - sales_left(c) + gold) };
}
const CRAFTS = ['bakery', 'butcher', 'smokehouse', 'dairy', 'brewery', 'smithy', 'mill', 'tavern', 'stable', 'scriptorium'];
export const crafts_of = (s) => CRAFTS.filter((k) => s.n[k]);
// what inventions add to a day of a place: the part of city.js flows() that belongs here
export function art_flow(c, s, j, f, out, season, R, note) {
  if (s.up?.books && j.scriptorium) {
    const n = ((s.up.books * j.scriptorium.n) / j.scriptorium.max) * out;
    f.gold += n;
    if (R) note(R, 'gold', 'Fine books are sold', n);
  }
  const D = c.research?.done;
  if (!D || !D.length) return;
  const put = (g, text, n) => {
      if (!n) return;
      f[g] += n * out;
      if (R) note(R, g, text, n * out);
    },
    share = (k) => (j[k] ? (j[k].n / Math.max(1, j[k].max)) * (s.n[k] || 0) : 0);
  if (has(c, 'saw')) put('wood', 'Your mills saw wood', share('mill') * ART.saw.wood);
  if (has(c, 'bellows')) put('iron', 'Water bellows in the smithies', share('smithy') * ART.bellows.iron);
  if (has(c, 'loom')) put('gold', 'Cloth from the wool of your sheep', share('pasture') * ART.loom.gold);
  if (j.market) {
    const m = Math.min(1, j.market.n / Math.max(1, j.market.max));
    if (has(c, 'guilds')) put('gold', `Guilds of ${crafts_of(s).length} crafts`, crafts_of(s).length * ART.guilds.gold * m);
    if (has(c, 'cog')) put('gold', 'Ships that trade far away', ART.cog.gold * m * (c.full ? 1 + (fx(c, 'rate.quay') + fx(c, 'rate.port')) / 100 : 1));
  }
}
export function art_mood(c, pl, s, add) {
  if (!c.full && !c.research?.done.length) return;
  if (has(c, 'survey') && pl.tax > 0) add('Nobody is asked to pay twice', ART.survey.mood);
  if (has(c, 'arch') && s.n.chapel) add('Light in the chapel', ART.arch.mood);
  if (has(c, 'printing')) add('Everybody reads the news', ART.printing.mood);
  if (c.full) for (const r of fx_rows(c, 'mood', 'you', pl)) add(r.text, r.n);
}
// What the soldiers of one side know, for the real fights and for the quick sums: deeds.js side_of reads it.
export function war_arts(c, owner) {
  const o = {},
    put = (k, harm, coat = 1) => {
      const a = (o[k] ||= [1, 1]);
      a[0] *= harm;
      a[1] *= coat;
    },
    K = (id) => knows(c, owner, id);
  if (!c.research) return null;
  if (K('longbow')) {
    put('archer', ART.longbow.harm);
    put('bowman', ART.longbow.harm);
  }
  if (K('stirrup')) {
    put('rider', ART.stirrup.harm);
    put('knight', ART.stirrup.harm);
  }
  if (K('windlass')) put('crossbow', ART.windlass.harm);
  if (K('plate')) for (const k of ['swords', 'knight', 'armoured']) put(k, 1, ART.plate.coat);
  if (K('stones')) o.wall = [ART.stones.harm, 1, 0];
  if (K('rings')) o.wall = [o.wall?.[0] || 1, ART.rings.coat, ART.rings.nerve];
  if (K('trebuchet')) o.stone = ART.trebuchet.stone;
  if (c.full)
    for (const k of ['melee', 'reload']) {
      const n = fx(c, 'war.' + k, owner); // bayonets, drill books: percent, read by side_of
      if (n) o[k] = n;
    }
  if (c.full && fx(c, 'war.guardian', owner)) {
    const w = o.wall || [1, 1, 0]; // the walking giant stands beside those on the walls
    o.wall = [w[0] * 1.2, w[1], w[2]];
  }
  const coat = c.full ? fx(c, 'war.armour', owner) : 0; // percent, read by side_of
  if (coat) o.armour = coat;
  const heart = c.full ? fx(c, 'war.nerve', owner) : 0; // percent, read by side_of
  if (heart) o.nerve = heart / 100;
  return Object.keys(o).length ? o : null;
}
// A quarter of your fallen are carried off alive. dead = {kind: n} of yours in this fight
export function carried_home(c, p, dead) {
  if (!has(c, 'hospital')) return 0;
  let best = null,
    bd = 1e9;
  for (const pl of c._list())
    if (pl.owner === 'you' && !pl.siege && pl.kind !== 'site') {
      const d = Math.hypot(pl.p.x - p.x, pl.p.y - p.y);
      if (d < bd) {
        bd = d;
        best = pl;
      }
    }
  if (!best) return 0;
  const back = Math.min(0.6, ART.hospital.back * (1 + (c.full ? fx(c, 'heal') : 0) / 100));
  let n = 0,
    rest = 0;
  for (const k of Object.keys(dead).sort()) {
    if (k === 'militia' || !(dead[k] > 0)) continue;
    rest += dead[k] * back;
    const m = Math.min(dead[k], Math.floor(rest));
    if (m > 0) {
      rest -= m;
      best.garrison[k] = (best.garrison[k] || 0) + m;
      n += m;
    }
  }
  if (n) c.tell('army', `${n} of your wounded ${n === 1 ? 'lives and is' : 'live and are'} back at ${best.name}.`, best.p, 'good');
  return n;
}

// ---------------------------------------------------------------- what an invention would do for this kingdom, in numbers of its own sums
const YEAR = [0, 1, 2, 3];
function sum_all(c) {
  const o = { food: 0, wood: 0, stone: 0, iron: 0, gold: 0, idle: 0, room: 0, mood: 0, learn: 0 };
  let n = 0;
  for (const pl of c._list()) {
    if (pl.owner !== 'you' || pl.kind === 'site') continue;
    const s = stands(c, pl),
      q = Object.create(pl);
    for (const k of YEAR) {
      const x = flows(c, q, s, null, k);
      for (const g of ['food', 'wood', 'stone', 'iron', 'gold']) o[g] += x.f[g] / 4;
      if (k === c.season) {
        q.jobs = x.jobs;
        q.idle = x.idle;
        q.room = x.room;
        o.idle += x.idle;
        o.room += x.room;
      }
    }
    o.mood += aim_of(mood_of(c, q, s, count(pl.garrison))) * pl.people;
    n += pl.people;
  }
  o.mood /= Math.max(1, n);
  o.learn = learning(c);
  return o;
}
function trial(c, id, f) {
  const R = c.research,
    D = R.done,
    S = c._stands,
    K = c._known;
  R.done = [...D, id];
  c._stands = new Map();
  c._known = null;
  try {
    return f();
  } finally {
    R.done = D;
    c._stands = S;
    c._known = K;
  }
}
const men = (c, ...L) => {
  let n = 0;
  const u = (x) => {
    for (const k of L) n += x[k] || 0;
  };
  for (const q of c._list()) if (q.owner === 'you') u(q.garrison);
  for (const a of c.armies.values()) if (a.owner === 'you') u(a.units);
  return n;
};
const tenth = (n) => (Math.abs(n) >= 20 ? Math.round(n) : Math.round(n * 10) / 10),
  sign = (n) => `${n > 0 ? '+' : ''}${tenth(n)}`;
export function gains(c, id) {
  const out = [],
    put = (text, good = true) => out.push({ text, good });
  if (has(c, id)) return out;
  const a = sum_all(c),
    b = trial(c, id, () => sum_all(c)),
    d = (k) => b[k] - a[k];
  for (const g of ['food', 'wood', 'stone', 'iron', 'gold']) if (Math.abs(d(g)) >= 0.5) put(`${sign(d(g))} ${g} a day over the year`, d(g) > 0);
  if (d('idle') >= 1) put(`${Math.round(d('idle'))} pairs of hands free for other work`);
  if (d('room') >= 1) put(`Room for ${Math.round(d('room'))} more people`);
  if (Math.abs(d('mood')) >= 1) put(`Mood ${sign(d('mood'))}`, d('mood') > 0);
  if (d('learn') >= 0.3) put(`${sign(d('learn'))} learning a day`);
  const say = (n, what, none) => put(n ? `${n} ${what}` : none, n > 0);
  if (id === 'longbow') say(men(c, 'archer'), 'archers of yours shoot better at once', 'You have no archers now');
  if (id === 'stirrup') say(men(c, 'rider', 'knight'), 'horsemen of yours charge harder at once', 'You have no horsemen now');
  if (id === 'windlass') say(men(c, 'crossbow'), 'crossbowmen of yours shoot better at once', 'You have no crossbowmen now');
  if (id === 'plate') say(men(c, 'swords', 'knight'), 'swordsmen and knights are better protected at once', 'You have no swordsmen or knights now');
  if (id === 'stones' || id === 'rings') {
    const n = c.mine().filter((q) => c.wall_of(q) > 1.01).length;
    say(n, `${n === 1 ? 'place' : 'places'} of yours with walls`, 'None of your places has walls yet');
  }
  if (id === 'hospital') put(`You have ${c.soldiers()} soldiers to look after`);
  if (id === 'paper') put(`Everything costs ${ART.paper.cheap}% less learning from now on`);
  if (id === 'collar') {
    let n = 0;
    for (const k of c.carts.values()) if (k.owner === 'you') n++;
    put(n ? `${n} of your carts are on the road now` : `${Math.max(0, c.mine().length - 1)} of your places send carts`);
  }
  if (id === 'barrow' || id === 'crane') {
    let n = 0;
    for (const q of c.mine()) n += q.upgrades?.length || 0;
    if (id === 'barrow') put(n ? `${n_many(n, 'job waits', 'jobs wait')} for your builders now` : 'Your builders have nothing to do now', n > 0);
  }
  for (const X of Object.values(WONDERS))
    if (X.needs.includes(id) && !c.wonders.some((w) => w.kind === X.id)) {
      const more = X.needs.filter((k) => k !== id && !has(c, k));
      put(`Opens the ${X.name}${more.length ? `, with ${more.map((k) => TECH[k].name.toLowerCase()).join(' and ')}` : ''}`);
    }
  if (id === 'buttress') {
    const W = c.wonders.find((w) => !w.done);
    if (W) put(`Your ${WONDERS[W.kind].name} is done sooner`);
  }
  if (id === 'train') put(`Your armies carry food for ${ART.train.bag} days`);
  if (id === 'bills')
    put(`100 stone would sell for ${Math.round(C.price.stone[1] * ART.bills.sell * 100)} gold, not ${Math.round(C.price.stone[1] * 100)}`);
  if (id === 'jetty' && !out.length) put('Your homes are all small now. It counts from the second size on', false);
  if (id === 'trebuchet') {
    let n = 0;
    for (const a of c.armies.values()) if (a.owner === 'you') n += a.engines?.thrower || 0;
    say(n, `${n === 1 ? 'stone thrower' : 'stone throwers'} of yours hit harder at once`, 'You have no stone throwers with an army now');
  }
  const new_ = opens_of(id);
  if (new_.length) put(`Opens ${new_.slice(0, 3).join(', ')}${new_.length > 3 ? ` and ${new_.length - 3} more` : ''}`);
  if (TECH[id].key && c.full) put('Key to the next age');
  if (!out.length) put(TECH[id].n > 1 ? TECH[id].does : 'Nothing changes today. It pays later', TECH[id].n > 1);
  return out.slice(0, 4);
}

// ---------------------------------------------------------------- advice: the best invention to study now. aim: food | wealth | war | building | learning | age (the way through the door)
const NONE = new Set(),
  LINE_OF = { food: 'food', wealth: 'trade', war: 'war', building: 'build', learning: 'mind' },
  AIM = {
    food: { plough: 3, three: 3, fodder: 2, saw: 1, collar: 1, jetty: 1 },
    wealth: { guilds: 3, loom: 2.5, bills: 2, clock: 2.4, bellows: 1.6, cog: 1.5, survey: 1.6, plough: 1.5, saw: 1, collar: 1 },
    war: { longbow: 3, stirrup: 2, windlass: 1.6, hospital: 2.4, plate: 2.6, train: 1.2, trebuchet: 1.6, stones: 1.5, rings: 1.3, bellows: 1.4 },
    building: { barrow: 3, crane: 3, jetty: 2.5, arch: 2.4, buttress: 2, stones: 1.4, rings: 1.2, saw: 1 },
    learning: { survey: 2, paper: 2.5, glasses: 3, university: 3, printing: 2, hospital: 1 },
  };
export function best_research(c, aim = '', skip = NONE) {
  const W = AIM[aim] || {},
    worth = (k) =>
      aim === 'age' ? (TECH[k].key ? 6 : 0.7) : TECH[k].n === 1 ? W[k] || 0.35 : TECH[k].line === LINE_OF[aim] ? 2 : TECH[k].key ? 1 : 0.35,
    R = c.research,
    row = new Set([R.now, ...R.queue]),
    v = {};
  for (const x of techs_of(age_of(c, 'you'))) {
    // what a thing is worth flows back to what it needs
    if (has(c, x.id)) continue;
    const way = path_to(c, x.id).filter((k) => !row.has(k)),
      cost = way.reduce((n, k) => n + Math.max(1, price(c, k) - put_in(c, k)), 0);
    if (!way.length || way.some((k) => skip.has(k))) continue;
    const got = way.reduce((n, k) => n + worth(k), 0) / cost,
      first = way.find((k) => open(c, k) || TECH[k].needs.every((n) => has(c, n) || row.has(n)));
    if (first && !(v[first] >= got)) v[first] = got;
  }
  const L = Object.keys(v).sort((a, b) => v[b] - v[a] || (a < b ? -1 : 1));
  return L[0] || '';
}
