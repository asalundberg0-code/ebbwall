// After the victory, for whoever plays on: the land stays yours as long as you can hold it. What comes grows from time to time, always with a
// name, a banner, a warning and a reward. Nothing here runs before c.play_on, and c.endless is null until then.
//   endless_step(c)   once a second (campaign.js)      reign(c)   the score, in rows      foe_name(c, owner), HOSTS   for names and banners
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { POWER, power, feel_add, siege_step, lord_power, men } from './lords.js';
import { hard } from './difficulty.js';
import { count } from './city.js';
import { ruler, home } from './people.js';
import { annal } from './family.js';
import { army_new } from './war.js';
import { seat_id } from './seat.js';

const C = Defs.CITY,
  DAY = C.day,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Peoples from over the borders. who = the leaders, one after the other; after the last one they begin again, "the Younger".
export const HOSTS = {
  x_north: {
    people: 'Norrland',
    from: 'from the northern passes',
    mix: { raider: 5, armoured: 3, bowman: 2 },
    col: '#4d8fa3',
    who: ['King Halvard', 'Queen Sigrun', 'Jarl Orm Redhand'],
    word: 'They burn what they cannot carry.',
  },
  x_east: {
    people: 'the Grass Sea',
    from: 'over the eastern hills',
    mix: { rider: 4, bowman: 5, footman: 2 },
    col: '#b98b2f',
    who: ['Temuk Khan', 'Lady Oyun', 'Batar the Gray'],
    word: 'They count wealth in horses, and want yours.',
  },
  x_south: {
    people: 'Carrow',
    from: 'up the southern road',
    mix: { pike: 4, crossbow: 3, swords: 3, crew: 1 },
    col: '#7b4a8c',
    who: ['Duke Ottavin', 'Duchess Livia', 'Captain Renaud'],
    word: 'Paid soldiers, good boots, and great machines.',
  },
  x_claim: {
    people: 'the old crown',
    from: 'out of the far villages',
    mix: { spear: 4, archer: 3, swords: 2, knight: 1 },
    col: '#8c1f3f',
    who: ['Edric the Lost', 'Rosamund the True', 'Piers Goldenhair'],
    word: 'Says your chair was always his, and has papers.',
  },
};
const TURNS = ['x_north', 'rebel', 'x_east', 'winter', 'x_claim', 'x_south', 'rebel', 'x_north', 'winter', 'x_claim', 'x_east', 'x_south'];
export const MOST = 360,
  HOSTS_MOST = 2; // soldiers in one host, hosts at once: more would make the land stutter
const SHAPE = { rebel: 0.8, x_claim: 0.9 };
export const is_host = (o) => typeof o === 'string' && o.startsWith('x_');
export const foe_name = (c, o) => c.endless?.names?.[o] || HOSTS[o]?.who[0] || '';

export function endless_step(c) {
  if (!c.over || c.over === 'lost' || !c.play_on) return;
  const E = (c.endless ||= begin(c));
  if (E.ruler !== c.house.ruler) {
    E.reigns.push(fresh(c));
    E.ruler = c.house.ruler;
  }
  if (!E.told && c.t > E.t0 + 20) {
    E.told = 1;
    c.tell(
      'endless',
      'The land is yours, and the news travels. Beyond the borders people begin to look at your valley. How long can you hold it?',
      home(c).p,
      'good',
    );
  }
  for (const w of [...E.now]) (w.kind === 'winter' ? winter : w.kind === 'rebel' ? rebel : host)(c, E, w);
  tidy_gone(c, E);
  if (c.t > E.next && E.now.filter((w) => w.kind !== 'winter').length < (E.wave >= 9 ? HOSTS_MOST : 1)) start(c, E);
}
const fresh = (c) => ({ who: c.house.ruler, name: ruler(c)?.name || '', from: c.day, beaten: 0, lost: 0, score: 0 });
function begin(c) {
  return {
    t0: c.t,
    day0: c.day,
    wave: 0,
    next: c.t + DAY * 1.5,
    now: [],
    beaten: 0,
    winters: 0,
    rebels: 0,
    gave: 0,
    names: {},
    met: {},
    deeds: 0,
    log: [],
    frost: 0,
    cold: 1,
    ruler: c.house.ruler,
    reigns: [fresh(c)],
    people: 0,
    fell0: c.count.fell,
  };
}
// how strong the next one is, in soldiers of the common sort
export const strength_of = (c, n) => Math.round((95 + 42 * n + 2.2 * n * n) * hard(c).invade);
const days = (n) => (n <= 1 ? 'one day' : `${n_many(n, 'day')}`);

function start(c, E) {
  let kind = TURNS[E.wave % TURNS.length],
    l = null;
  const n = ++E.wave,
    wait = DAY * clamp(3.2 - n * 0.1, 1.6, 3) * (hard(c).warn >= 80 ? 1 : 0.85);
  E.next = c.t + wait + DAY * clamp(4.2 - n * 0.2, 1.6, 4) * hard(c).rest;
  if (kind === 'rebel') {
    const L = [...c.lords.values()]
      .filter((x) => x.alive && c.places.get(x.id).owner === x.id && !E.now.some((w) => w.lord === x.id))
      .sort((a, b) => a.feel - b.feel || (a.id < b.id ? -1 : 1));
    l = L[0];
    if (!l) kind = 'x_claim';
  }
  if (kind === 'winter') {
    // the next winter, or the one after it when that is too near
    let d = c.day + 1;
    const s = (x) => Math.floor(x / C.season) % 4;
    while (s(d) !== 3) d++;
    if (d - c.day < 2) {
      while (s(d) === 3) d++;
      while (s(d) !== 3) d++;
    }
    E.now.push({ kind, n, day: d, cold: 2 + Math.min(1.5, n * 0.08), stage: 'warn' });
    c.tell(
      'endless',
      `Old people look at the geese and shake their heads. The next winter will be a hard one. Every fire will burn ${Math.round((2 + Math.min(1.5, n * 0.08)) * 10) / 10} times the wood. Fill your storehouse.`,
      home(c).p,
      'warn',
    );
    return;
  }
  if (kind === 'rebel') {
    E.now.push({ kind, n, lord: l.id, stage: 'warn', at: c.t + wait });
    c.tell(
      'endless',
      `${l.name} has stopped sending news, and buys iron. In ${days(Math.round(wait / DAY))} the oath will be broken.`,
      c.places.get(l.id).p,
      'warn',
    );
    return;
  }
  const H = HOSTS[kind],
    m = (E.met[kind] = (E.met[kind] || 0) + 1),
    lead = H.who[(m - 1) % H.who.length] + (m > H.who.length ? ' the Younger' : '');
  E.names[kind] = lead;
  const goal = aim(c, n);
  E.now.push({ kind, n, name: lead, stage: 'warn', at: c.t + wait, goal: goal.id, size: strength_of(c, n) * (SHAPE[kind] || 1) });
  const about = Math.min(MOST, Math.round(size_of(kind, strength_of(c, n) * (SHAPE[kind] || 1)) / 10) * 10);
  c.tell(
    'endless',
    `${lead} of ${H.people} is coming ${H.from} with about ${n_many(about, 'man', 'men')}. ${H.word} They mean to have ${goal.name}. You have ${days(Math.round(wait / DAY))}.`,
    goal.p,
    'warn',
  );
}
// where they go: a castle or a village that lies outside, and from time to time your home
function aim(c, n) {
  const L = c
    .mine()
    .filter((q) => q.kind !== 'site' && q.id !== seat_id(c))
    .sort((a, b) => worth(b) - worth(a) || (a.id < b.id ? -1 : 1));
  return n % 3 === 0 || !L.length ? home(c) : L[Math.floor(c.rnd() * Math.min(4, L.length))];
}
const worth = (q) => (q.kind === 'castle' ? 40 : 0) + q.people;
const size_of = (k, p) => {
  const M = HOSTS[k].mix;
  let all = 0,
    n = 0;
  for (const u in M) {
    all += M[u] * POWER[u];
    n += M[u];
  }
  return (p / all) * n;
};
function units(k, p) {
  const M = HOSTS[k].mix;
  let all = 0,
    n = 0;
  for (const u in M) {
    all += M[u] * POWER[u];
    n += M[u];
  }
  const f = Math.min(p / all, MOST / n),
    U = {};
  for (const u in M) U[u] = Math.max(1, Math.round(M[u] * f));
  return U;
}

// ---------------------------------------------------------------- a host from over the border
const EDGE = 238;
function entry(c, kind, goal) {
  const want = { x_north: [0, -1], x_east: [1, 0], x_south: [0, 1], x_claim: [-1, 0] }[kind],
    g = c.gate_of(goal),
    L = [];
  for (const q of c.places.values())
    if ((q.kind !== 'site' && q.owner !== 'you') || q.kind === 'village') {
      const r = Math.hypot(q.p.x, q.p.y);
      if (r < 110 || dist(q.p, goal.p) < 70) continue;
      L.push([((q.p.x * want[0] + q.p.y * want[1]) / r) * 100 + (q.owner === 'you' ? 0 : 15), q]);
    }
  L.sort((a, b) => b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1));
  for (const [, q] of L.slice(0, 5)) {
    const at = c.gate_of(q),
      r = Math.hypot(at.x, at.y);
    for (const m of [40, 26, 14]) {
      const p = { x: Math.round(clamp(at.x + (at.x / r) * m, -EDGE, EDGE)), y: Math.round(clamp(at.y + (at.y / r) * m, -EDGE, EDGE)) },
        gr = c.land.ground_at(p);
      if (gr > 1 && gr !== 7) continue;
      const w = c.way(p, g, kind);
      if (w.length > 2) return p;
    }
  }
  const q = L[0]?.[1] || [...c.places.values()].find((x) => x.kind === 'village');
  return { ...c.gate_of(q) };
}
function army(c, E, w) {
  const goal = c.places.get(w.goal),
    p = entry(c, w.kind, goal),
    id = c.next++,
    u = units(w.kind, w.size),
    H = HOSTS[w.kind],
    g = Math.min(3, Math.floor(w.n / 5));
  // men beyond the greatest number come as better weapons and armour instead
  const a = {
    id,
    owner: w.kind,
    name: `The host of ${w.name}`,
    units: u,
    engines: {},
    making: null,
    plans: [],
    hero: '',
    p: { ...p },
    q: { ...p },
    path: [],
    order: { do: 'camp', place: '', p: { ...p } },
    food: 9,
    camp: true,
    fight: 0,
    speed: 1.6,
    seen: true,
    warned: '',
    warned_t: 0,
    hold: 0,
    safe: 0,
    follow: 0,
    join: 0,
    loot: null,
    from: '',
    born: c.t,
  };
  c.armies.set(id, a);
  army_new(a);
  if (a.gear) for (const k in a.gear) a.gear[k] = Math.max(a.gear[k], g);
  w.army = id;
  w.men = count(u);
  w.stage = 'come';
  w.t = c.t;
  w.took = 0;
  c.send(a, { do: 'siege', place: goal.id });
  a.order.do = 'siege';
  c.tell('endless', `${w.name} has crossed the border ${H.from}: ${n_many(w.men, 'man', 'men')}, marching on ${goal.name}.`, a.p, 'warn');
}
function host(c, E, w) {
  if (w.stage === 'warn') {
    if (c.t >= w.at) {
      if (c.places.get(w.goal).owner !== 'you') w.goal = aim(c, w.n).id;
      army(c, E, w);
    }
    return;
  }
  const a = c.armies.get(w.army);
  if (!a) return won(c, E, w, `${w.name} is beaten. What is left of the host goes home over the border, and tells everybody.`);
  a.food = Math.max(a.food, 3);
  a.seen = true;
  if (a.fight) return;
  const q = c.places.get(w.goal);
  if (count(a.units) < w.men * 0.22) {
    c.armies.delete(a.id);
    return won(c, E, w, `${w.name} has too few left to fight. They go home over the border.`);
  }
  const on = c.mine().filter((x) => x.kind !== 'site');
  if (q.owner !== 'you') {
    // taken: a little rest, then the next one
    if (q.owner === w.kind && !w.rest) {
      w.rest = c.t + DAY * 0.6;
      w.took++;
      E.reigns.at(-1).lost++;
    }
    if (c.t < (w.rest || 0)) return;
    w.rest = 0;
    const next = on.sort((x, y) => dist(x.p, a.p) - dist(y.p, a.p))[0];
    if (!next) return;
    w.goal = next.id;
    w.plan = null;
    c.send(a, { do: 'siege', place: next.id });
    a.order.do = 'siege';
    c.tell('endless', `${w.name} marches on, to ${next.name}.`, a.p, 'warn');
    return;
  }
  // later hosts do not count the cost: they storm walls that others would only look at
  w.plan ||= { stage: 'go', t: c.t };
  const dare = clamp(0.8 - w.n * 0.035, 0.3, 0.8);
  if (!a.path.length && w.plan.stage === 'camp' && c.t - w.plan.t2 > 175 && !a.making && power(a.units) > c.strength_at(q) * dare) {
    c.do({ do: 'storm', army: a.id, place: q.id, by: w.kind });
    w.plan.stage = 'storm';
    return;
  }
  if (!a.path.length && a.order.do === 'camp' && w.plan.stage === 'storm') {
    w.plan = { stage: 'camp', t2: c.t, t: c.t };
    w.tried = (w.tried || 0) + 1;
    if (w.tried > 2) return away(c, E, w, a);
    return;
  }
  if (Math.floor(c.t) % 4 === 0) siege_step(c, a, q, w.plan, w.kind, () => away(c, E, w, a));
  if (c.t - w.t > DAY * 11) away(c, E, w, a);
}
function away(c, E, w, a) {
  // it could not be done: they turn round. You held.
  w.stage = 'leave';
  const p = entry(c, w.kind, home(c));
  a.order = { do: 'march', place: '', p };
  a.camp = false;
  a.path = c.way(a.p, p, a.owner);
  a.safe = c.t + 20;
  if (!w.took) won(c, E, w, `${w.name} has seen enough of your walls and turns around. You held.`, 0.6);
  else {
    E.gave++;
    drop(E, w);
    c.tell('endless', `${w.name} goes home with what the host has taken. The places they hold are still there to be won back.`, a.p);
  }
  (E.gone ||= []).push([w.army, c.t + 900]); // the men who walk home are looked after until they are gone
}
const drop = (E, w) => {
  E.now = E.now.filter((x) => x !== w);
};
function won(c, E, w, text, part = 1) {
  const n = w.n,
    g = Math.round(((140 + 45 * n) * part) / 10) * 10,
    S = home(c).store;
  S.gold += g;
  if (part === 1) S.iron += 20 + 5 * n;
  home(c).joy = Math.min(20, home(c).joy + 8);
  home(c).joy_why = 'The foe is gone';
  E.beaten++;
  E.deeds += Math.round((40 + 20 * n) * part);
  E.reigns.at(-1).beaten++;
  const who = w.name || c.lords.get(w.lord)?.name || 'The hard winter';
  E.log.push({ n, day: c.day, who, kind: w.kind, how: part === 1 ? 'beaten' : 'turned away' });
  if (E.log.length > 30) E.log.shift();
  c.tell(
    'endless',
    `${text} ${part === 1 ? `Their chests hold ${g} gold and ${20 + 5 * n} iron.` : `The villages bring ${g} gold in thanks.`}`,
    home(c).p,
    'good',
  );
  annal(c, `${who} was ${part === 1 ? 'beaten' : 'turned away'}.`, 6);
  drop(E, w);
}

// ---------------------------------------------------------------- a great lord who breaks his oath
function rebel(c, E, w) {
  const l = c.lords.get(w.lord),
    pl = c.places.get(w.lord);
  if (w.stage === 'warn') {
    if (!l.alive || pl.owner !== l.id) return drop(E, w);
    if (c.t < w.at) return;
    const u = men(c, l.id, Math.max(30, strength_of(c, w.n) * SHAPE.rebel - lord_power(c, l) * 0.6));
    let n = 0;
    for (const k in u) n += u[k];
    const f = Math.min(1, MOST / n);
    for (const k in u) pl.garrison[k] = (pl.garrison[k] || 0) + Math.round(u[k] * f);
    l.knelt = false;
    l.truce = 0;
    l.at_war = true;
    l.war_t = c.t;
    l.gold += 200 + 40 * w.n;
    l.next = c.t + 5;
    l.plan = null;
    feel_add(c, l.id, 'oath', 'Knelt once, and hated it', -45);
    w.stage = 'war';
    w.t = c.t;
    w.lost = l.lost;
    c.tell('endless', `${l.name} breaks the oath and raises the old banner at ${pl.name}, with ${n_many(count(pl.garrison), 'man', 'men')}.`, pl.p, 'warn');
    return;
  }
  if (!l.alive || pl.owner !== l.id) return won(c, E, w, `${l.name} has lost ${pl.name}. No other lord will try that soon.`);
  if (!l.at_war || l.truce > c.t) return won(c, E, w, `${l.name} has made peace and kneels again.`, 0.6);
  if (c.t - w.t > DAY * 9 || (lord_power(c, l) < 26 && c.t - w.t > DAY)) {
    l.at_war = false;
    l.truce = c.t + DAY * 48;
    l.knelt = true;
    for (const a of c.armies.values()) if (a.owner === l.id && !a.fight) c._home(a);
    l.plan = null;
    return won(c, E, w, `${l.name} has nothing left to fight with, and kneels a second time.`, 0.6);
  }
}
// ---------------------------------------------------------------- a hard winter
function winter(c, E, w) {
  if (w.stage === 'warn') {
    if (c.day >= w.day) {
      w.stage = 'now';
      E.cold = w.cold;
      E.frost = c.t + DAY * C.season;
      w.bad = 0;
      c.tell('endless', 'The hard winter is here. Rivers freeze and every fire eats wood.', home(c).p, 'warn');
    }
    return;
  }
  if (home(c).cold || home(c).hungry > 0.1) w.bad++;
  if (c.t < E.frost) return;
  drop(E, w);
  if (w.bad < 40) {
    E.winters++;
    w.name = 'The hard winter';
    won(c, E, w, 'The hard winter is over, and nobody froze or starved.', 0.7);
  } else {
    home(c).grief += 6;
    c.tell('endless', 'The hard winter is over. It took the weak and the old.', home(c).p, 'bad');
  }
}

// ---------------------------------------------------------------- how far you got
export function reign(c) {
  const E = c.endless;
  if (!E) return null;
  const y = (c.day - E.day0) / (C.season * 4),
    rows = [],
    put = (text, n, each) => rows.push({ text, n, points: Math.round(n * each) });
  put('Years held after the victory', Math.floor(y * 10) / 10, 100);
  put('Foes beaten or turned away', E.beaten, 0);
  rows.at(-1).points = E.deeds;
  put('Places under your banner', c.mine().length, 5);
  put('People in your city', Math.floor(home(c).people), 0.1);
  put('Places lost since', c.count.fell - E.fell0, -10);
  let sum = 0;
  for (const r of rows) sum += r.points;
  const L = E.reigns.at(-1);
  L.score = Math.max(0, Math.round(sum));
  L.to = c.day;
  return {
    rows,
    score: Math.max(0, Math.round(sum)),
    wave: E.wave,
    years: Math.floor(y * 10) / 10,
    beaten: E.beaten,
    now: E.now,
    reigns: E.reigns,
    log: E.log,
    next: E.next,
  };
}
// what is coming, in words, for the window
export function coming(c) {
  const E = c.endless;
  if (!E) return [];
  return E.now.map((w) => {
    const d = Math.max(0, (w.at || 0) - c.t) / DAY,
      l = c.lords.get(w.lord),
      when = d < 0.5 ? 'within hours' : d < 1.5 ? 'in a day' : `in ${Math.round(d)} days`;
    return {
      owner: w.kind === 'rebel' ? w.lord : w.kind,
      name: w.kind === 'winter' ? 'A hard winter' : l ? l.name : `${w.name} of ${HOSTS[w.kind].people}`,
      place: w.goal || w.lord || '',
      text:
        w.kind === 'winter'
          ? w.stage === 'warn'
            ? `Comes in ${Math.max(1, w.day - c.day)} days. Fires will burn ${Math.round(w.cold * 10) / 10} times the wood.`
            : 'It is here. Keep the wood coming.'
          : w.stage === 'warn'
            ? l
              ? `Will break the oath ${when}.`
              : `Crosses the border ${when}, about ${Math.round(size_of(w.kind, w.size) > MOST ? MOST : size_of(w.kind, w.size))} men, to ${c.places.get(w.goal).name}.`
            : l
              ? `At war with you, from ${c.places.get(l.id).name}.`
              : `On the march to ${c.places.get(w.goal).name}.`,
    };
  });
}
function tidy_gone(c, E) {
  if (!E.gone?.length) return;
  E.gone = E.gone.filter(([id, t]) => {
    const a = c.armies.get(id);
    if (!a) return false;
    if (a.fight) return true;
    if (!a.path.length || c.t > t) {
      c.armies.delete(id);
      return false;
    }
    a.food = 5;
    return true;
  });
}
