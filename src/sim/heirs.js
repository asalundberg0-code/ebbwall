// The family of the full game: one ruler, a marriage, up to three children, and those who carry the house into the next age. docs/full/play.md 10, power.md 14.
// The old valley keeps family.js as it was; here nobody is ill, nobody dies of old age before LIFE years (an age is 22 years long, so a ruler lasts at least two ages), and there are at most five letters an age.
//   skills_of(c, pid)       { war, words, works } 1..10; skill_you(c, 'war') asks the ruler, for a child the one who rules beside it
//   house_view(c)           all a page needs: { people: [{ id, name, age, role, skills, best, doing, loyal, heir }], letters, left }
//   descendants(c, n)       the three who could rule in age n, one line each from your family. Writes nothing, the same answer whenever it is asked
//   house_turns(c, n, L, id)  the quiet years: the old family is history, one of L sits in the chair. ages.js calls it: { do: 'age', what: 'begin', heir: 'd1' }
//   follow(c, dead, how)    your ruler died: who comes after him. family.js calls it
//   after_fight, lead_full  leading in person, the only common way to die. The order says the risk before
//   ruler_struck(c, risk, how)   for bombs and worse: the ruler may die of it. Not in the cellar
//   envoy_to(c, king)       { name, n } the child of yours who lives at his court, or null
//   raises_like(c, king)    may you raise his soldiers at home, because you married into his house
// Orders: marry {who, to: 'house' | 'gold' | 'clever'}, raise_child {child, how: 'war' | 'words' | 'works'}, heir {who}, lead {army, who?} or {off, who?},
//   person {what: 'post', who, job} | {what: 'envoy', who, to} | {what: 'recall', who} | {what: 'ransom', who}
// State, c.house2 = { skills: {pid: {..}}, wed: {who, of, t, n, kind, lord}, asked: letters in this age, last: when the last one came, age, offers, tries, danger: 1 = the letter
//   about a danger came, shame: 1 = you attacked the house you married into, plot: {by, t}, rest: no riding out until, held: {pid: {by, t}}, led: {pid: {army, join}}, envoy: {pid: king}, bomb, open: 1 = not in the cellar,
//   sulk: {pid: t}, kings: {id: {n, t, grown, said}} }
import {
  person_order,
  rnd,
  between,
  pick,
  home,
  season_n,
  age,
  grown,
  alive,
  person,
  join,
  tell_of,
  tie,
  wife_of,
  sway,
  fade,
  feel_now,
  leaf,
} from './people.js';
import { settle_home, take_post, leave_post, open_posts, ruler, he, him, his, He, child_word, TRAITS, JOBS, FOUND, free_name } from './people.js';
import { RISK, annal, open_annal, close_annal, how_died, entry, rite, statue_spot, die, heirs, children, name_heir, regent_for } from './family.js';
import { KIN } from './leaf.js';
import { Defs } from './defs.js';
import { AGE_LEN, AGE_CAP, cost_of_age } from './eras.js';
import { AGE } from './ages.js';
import { child_face, kin_face, king } from './face.js';
import { on_slot, power_event } from './slots.js';
import { add_ask, ask_player } from './decide.js';
import { add_source } from './pace.js';
import { KINGDOMS, title_for } from './power/kingdoms.js';
import { rel, feel_add2, faith_add, add_up } from './power/relations.js';
import { at_war } from './power/wars.js';
import { throne_scene } from './scenes.js';
import { net_of } from './power/spies.js';
import { levy } from './power/realms.js';
import { MEMBERS_ops, chair_of, one, arts_of } from './council/members.js';

const DAY = Defs.CITY.day,
  no = (why) => ({ ok: false, why }),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  coin = (c) => cost_of_age(c.age);
export const HEIR = {
  start: 1800, // the first age belongs to the opening so long
  short: 600, // for those who have played before
  wed: 600, // after the dawn of an age, or
  again: 900, // after a new ruler sat down
  wed_most: 60, // years: whoever is older gets no offers any more
  births: [700, 2200, 3700], // after the wedding
  learn: 6, // years
  late: 14,
  grown: 15,
  gap: 900, // between two letters
  patience: 300, // so long the pace keeper may look for a good moment
  letters: 5, // in an age
  most: 5, // people under your roof
  plot: 6000, // not before this second of an age
  held: 12 * DAY, // a prisoner nobody pays for comes home after so long
};
export const SKILLS = {
  war: { name: 'War', does: 'Leads soldiers. The general in a fight is as good as this number.' },
  words: { name: 'Words', does: 'Each point makes every king 1 readier for a deal, and your spies 2% safer.' },
  works: { name: 'Works', does: 'Each point: repairs, great works and huge projects 1.5% faster, learning 1% faster.' },
};
const KEYS = Object.keys(SKILLS);
export const house_new = () => ({
  skills: {},
  wed: null,
  asked: 0,
  last: -9999,
  due: 0,
  age: 1,
  offers: null,
  tries: 0,
  danger: 0,
  shame: 0,
  plot: null,
  rest: 0,
  held: {},
  led: {},
  envoy: {},
  bomb: 0,
  open: 0,
  sulk: {},
  kings: {},
});

// a number 0..1 out of words, for looks and previews, which must never use up chance
function dice(...w) {
  let h = 2166136261;
  for (const ch of w.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- what somebody can do
const BENT = { brave: 'war', hard: 'war', hot: 'war', kind: 'words', merry: 'words', patient: 'words', careful: 'works', clever: 'works' };
const TALK = { patient: 1, proud: -1, hot: -1 }; // what a temper does to Words, in the place of "every lord likes you more"
function natural(c, p) {
  const best = BENT[p.traits.find((t) => BENT[t])] || KEYS[Math.floor(dice(c.seed, p.id) * 3)],
    rest = KEYS.filter((k) => k !== best),
    turn = dice(c.seed, p.id, 'second') < 0.5;
  return { [best]: 5, [rest[turn ? 0 : 1]]: 4, [rest[turn ? 1 : 0]]: 3 };
}
export function skills_of(c, pid) {
  const p = c.folk?.get(pid);
  return c.house2?.skills[pid] || (p ? natural(c, p) : { war: 1, words: 1, works: 1 });
}
export const best_of = (s) => KEYS.reduce((a, k) => (s[k] > s[a] ? k : a), KEYS[0]);
export function skill_you(c, what) {
  const r = c.full && ruler(c);
  if (!r) return 1;
  const own = skills_of(c, r.id)[what] || 1,
    talk = what === 'words' ? r.traits.reduce((n, t) => n + (TALK[t] || 0), 0) : 0;
  if (!grown(c, r)) {
    const g = c.house.regent && one(c, c.house.regent),
      a = g && arts_of(c, g);
    if (a) return clamp(Math.max(own, { war: a.sword, words: a.tongue, works: a.craft }[what]), 1, 10);
  }
  return clamp(own + talk, 1, 10);
}
const learn = (c, p, k, n) => {
  const s = (c.house2.skills[p.id] ||= { ...skills_of(c, p.id) });
  s[k] = clamp(s[k] + n, 1, 10);
  p.skill = Math.round((s.war + s.words + s.works) / 3);
};
export const works_pace = (c, owner = 'you') => (c.full && owner === 'you' ? 1 + 0.015 * skill_you(c, 'works') : 1);
export function envoy_to(c, id) {
  const E = c.house2?.envoy;
  for (const pid in E || {}) {
    const p = c.folk.get(pid);
    if (E[pid] === id && alive(p)) return { id: pid, name: p.name, n: skills_of(c, pid).words };
  }
  return null;
}
export const raises_like = (c, id) =>
  !!c.full && c.house2?.wed?.lord === id && c.house2.wed.of === c.house?.ruler && alive(c.folk.get(c.house2.wed.who));

// ---------------------------------------------------------------- who lives in the house
export const family = (c) => c.house.tree.map((e) => c.folk.get(e.id)).filter((p) => alive(p) && !p.apart);
const kids_of = (c) => children(c, ruler(c)).filter((p) => alive(p));
function short_of_room(c) {
  // room for five: a brother or sister takes a roof of his own when the children come. He stays of the blood, and may keep his office
  const r = ruler(c);
  let L = family(c);
  while (L.length > HEIR.most) {
    const p =
      L.find((q) => q !== r && q.id !== c.house.heir && !q.of?.includes(r.id) && q.id !== c.house.spouse) ||
      L.filter((q) => q !== r && q.id !== c.house.spouse).at(-1);
    p.apart = 1;
    c.tell('family', `${p.name} has taken a house in the town now, two doors from the bakery.`, home(c).p, '', 0);
    L = family(c);
  }
}
// The first family of a full game: you, and a brother or a sister of seventeen.
export function first_house(c, r) {
  const sex = rnd(c) < 0.5 ? 'm' : 'f',
    s = person(c, { sex, age: 17, skill: 4, name: name_for(c, sex) });
  s.kin = 'sibling';
  s.grown = 1;
  s.face = kin_face(r.face, s.face.s ?? 3);
  join(c, s);
  tell_of(c, s, `Grew up in the shadow of ${r.name}, and does not always mind.`);
  return s;
}
const name_for = (c, sex) => {
  const used = new Set([...c.folk.values()].filter(alive).map((p) => p.name)),
    L = (KINGDOMS[c.me]?.names[sex] || []).filter((n) => !used.has(n));
  return L.length ? pick(c, L) : free_name(c, sex);
};
const doing = (c, p) => {
  const H2 = c.house2,
    job = chair_of(c, p.id),
    a = H2.led[p.id] || (c.house.ruler === p.id && c.house.lead);
  if (H2.held[p.id]) return `A prisoner of ${c.who(H2.held[p.id].by)}`;
  if (H2.envoy[p.id]) return `Speaks for you at the court of ${c.who(H2.envoy[p.id])}`;
  if (a) return `Leads ${c.armies.get(a.army)?.name || 'an army'}`;
  if (p.ill) return 'Wounded, and in bed';
  if (job) return 'Sits on your council';
  if (p.id === c.house.ruler) return grown(c, p) ? 'Rules' : 'Rules, with help';
  if (grown(c, p)) return p.id === c.house.spouse ? 'Runs the house' : 'Waits for something to do';
  return p.raised ? `Learns ${SKILLS[p.raised]?.name || 'a little of all'}` : 'Plays in the yard';
};
export function house_view(c) {
  const H = c.house,
    r = ruler(c);
  if (!r || !c.full) return { people: [], letters: 0, left: 0 };
  const word = (m, f) => (p) => (p.sex === 'f' ? f : m),
    ROLE = { sibling: word('Brother', 'Sister'), spouse: word('Widower', 'Widow'), cousin: () => 'Cousin', child: word('Brother', 'Sister') },
    role = (p) =>
      p === r
        ? 'Ruler'
        : p.id === H.spouse
          ? word('Husband', 'Wife')(p)
          : p.of?.includes(r.id)
            ? word('Son', 'Daughter')(p)
            : ROLE[p.kin]?.(p) || 'Of your family';
  return {
    people: family(c)
      .sort((a, b) => (b === r) - (a === r) || (b.id === H.spouse) - (a.id === H.spouse) || a.born - b.born)
      .map((p) => {
        const skills = { ...skills_of(c, p.id) };
        return {
          id: p.id,
          name: p.name,
          age: age(c, p),
          role: role(p),
          skills,
          best: best_of(skills),
          doing: doing(c, p),
          loyal: Math.round(p.mood),
          heir: p.id === H.heir,
        };
      }),
    letters: c.house2.asked,
    left: HEIR.letters - c.house2.asked,
  };
}

// ---------------------------------------------------------------- letters
const picked = (c, text) => {
  const L = c.play.arc.picks;
  L.push({ age: c.age, text });
  if (L.length > 14) L.shift();
};
function letter(c, x, q) {
  const H2 = c.house2;
  if (H2.asked >= HEIR.letters || c.t - H2.last < HEIR.gap || c.play.open.on) return false;
  if (!ask_player(c, { kind: 'house', p: home(c).p, x, ...q })) return false;
  H2.asked++;
  H2.last = c.t;
  return true;
}
const waiting = (c, what) => [...c.asks, ...c.play.wait].some((q) => q.kind === 'house' && (!what || q.x.kind === what));
add_ask('house', {
  never: true,
  gone(c, q) {
    const x = q.x,
      p = c.folk.get(x.who);
    if (x.age !== c.age) return true;
    if (x.kind === 'wed') return x.who !== c.house.ruler || !!wife_of(c, p);
    if (x.kind === 'learn') return !alive(p) || !!p.raised || age(c, p) >= HEIR.late;
    if (x.kind === 'ransom') return !c.house2.held[x.who];
    return x.who !== c.house.ruler;
  },
  answer(c, q, o) {
    const x = q.x,
      H2 = c.house2;
    if (x.kind === 'plot') {
      if (o.id === 'bait') H2.plot = { by: x.by, t: c.t + DAY / 2 };
      if (o.id === 'eggs') H2.rest = c.t + 3 * DAY;
      c.tell(
        'family',
        o.id === 'guard'
          ? 'The kitchen has new locks, and a cook with an honest face. Nobody tries again.'
          : o.id === 'bait'
            ? 'You sit down to supper as always. Six people pretend not to watch the soup.'
            : 'Three days of boiled eggs. The poisoner gives up before you do.',
        home(c).p,
        '',
        1,
      );
    }
    if (x.kind === 'bomb') {
      H2.open = o.id === 'stay' ? 1 : 0;
      if (H2.open) home(c).joy = Math.min(20, home(c).joy + 6);
      if (H2.open) home(c).joy_why = 'You stayed with them';
      picked(c, H2.open ? 'You stayed with your people under the bombs' : 'You ruled from a cellar');
    }
  },
});

// ---------------------------------------------------------------- marriage
const daily = (c) => c._list().reduce((n, q) => n + (q.owner === 'you' ? q.flow?.gold || 0 : 0), 0);
function court(c) {
  // the king who would give a child: he knows you, is not your enemy and likes you best
  return (
    [...c.lords.values()]
      .filter((l) => l.alive && rel(c, l.id, 'you').met && !rel(c, l.id, 'you').wed && !at_war(c, 'you', l.id) && l.feel > -25)
      .sort((a, b) => b.feel - a.feel || (a.id < b.id ? -1 : 1))[0] || null
  );
}
function suitors(c, r) {
  const l = court(c),
    sex = r.sex === 'm' ? 'f' : 'm',
    a = clamp(age(c, r) + Math.round(between(c, -10, 2)), 20, 32),
    out = [],
    put = (kind, skills, more = {}) => {
      const p = person(c, { sex, age: a + out.length, not: out.map((o) => o.person.name), ...more.p });
      p.skill = 5;
      out.push({ kind, person: p, skills, lord: more.lord || '', gold: more.gold || 0 });
    };
  if (l) {
    const L = KINGDOMS[l.id].names[sex].filter((n) => ![...c.folk.values()].some((p) => p.name === n));
    put(
      'house',
      { war: 4, words: 5, works: 3 },
      { lord: l.id, p: { ...(L.length ? { name: pick(c, L) } : {}), face: kin_face(l.leader?.face ?? 5, Math.floor(rnd(c) * 1000)) } },
    );
  }
  put('gold', { war: 3, words: 4, works: 5 }, { gold: Math.max(20, Math.round((6 * Math.max(daily(c), 12 * coin(c))) / 10) * 10) });
  const k = pick(c, KEYS);
  put('clever', { war: 4, words: 4, works: 4, [k]: 7 });
  return out;
}
const fresh_offers = (c, r) => {
  const O = c.house2.offers;
  if (O?.who === r.id && O.list.every((o) => !o.lord || (c.lords.get(o.lord)?.alive && !at_war(c, 'you', o.lord) && !rel(c, o.lord, 'you').wed)))
    return O;
  return (c.house2.offers = { who: r.id, list: suitors(c, r) });
};
export function match_text(c, o) {
  if (o.kind === 'house') {
    const K = KINGDOMS[o.lord];
    return `${c.who(o.lord)} likes you 20 more. You can raise their special soldiers at home. A war between you would shame you.`;
  }
  if (o.kind === 'gold') return `${o.gold} gold today, as much as you earn in six days.`;
  return `Every child is 1 better at what they do best.`;
}
function wed_question(c, r) {
  const H2 = c.house2;
  if (waiting(c, 'wed')) return;
  const O = fresh_offers(c, r);
  if (H2.tries >= 2 || H2.asked >= HEIR.letters) return void c.do({ do: 'marry', who: r.id, to: 'clever', hand: 'answer' });
  const head = {
    house: (o) => `${o.person.name}, of the house of ${KINGDOMS[o.lord].name || c.who(o.lord)}`,
    gold: (o) => `${o.person.name}, of a rich house`,
    clever: (o) => `${o.person.name}, the cleverest in town`,
  };
  if (
    letter(
      c,
      { kind: 'wed', who: r.id, age: c.age },
      {
        who: r.id,
        size: 2,
        text: `The house needs children. ${O.list.length === 3 ? 'Three' : 'Two'} people would marry you, ${r.name}. Who should it be?`,
        options: O.list.map((o) => ({ id: o.kind, text: head[o.kind](o), help: match_text(c, o), cmd: { do: 'marry', who: r.id, to: o.kind } })),
      },
    )
  ) {
    H2.tries++;
    return true;
  }
}
export function marry_full(c, cmd, by) {
  if (by !== 'you') return no('This is your house.');
  const r = ruler(c),
    O = c.house2.offers,
    o = O?.who === r?.id && O.list.find((x) => x.kind === cmd.to);
  if (!r || cmd.who !== r.id) return no('Only the ruler marries for the house. The children choose for themselves.');
  if (!grown(c, r)) return no(`${r.name} is ${age(c, r)}. Nobody marries before ${HEIR.grown} here.`);
  if (wife_of(c, r)) return no(`${r.name} is married.`);
  if (!o) return no('Nobody has asked yet. The first letters come some days after a ruler takes power.');
  if (o.lord && (!c.lords.get(o.lord)?.alive || at_war(c, 'you', o.lord))) return no('Not while their house is your enemy.');
  return {
    ok: true,
    cost: {},
    why: match_text(c, o),
    act: () => wed(c, r, o),
  };
}
function wed(c, r, o) {
  const H = c.house,
    H2 = c.house2,
    p = o.person,
    h = home(c);
  if (!c.folk.has(p.id)) join(c, p);
  p.kin = 'spouse';
  p.married_in = 1;
  if (o.lord) p.from = o.lord;
  H2.skills[p.id] = { ...o.skills };
  tie(c, r, p, 'wed', 75);
  H.tree.push(leaf(p));
  entry(c, r)?.wed.push(p.id);
  entry(c, p).wed.push(r.id);
  H.spouse = p.id;
  H.wed = c.day;
  H2.wed = { who: p.id, of: r.id, t: c.t, n: 0, kind: o.kind, lord: o.lord };
  H2.offers = null;
  H2.tries = 0;
  h.joy = Math.min(20, h.joy + 6);
  h.joy_why = 'The wedding';
  if (o.gold) h.store.gold += o.gold;
  const of = o.lord ? ` of the house of ${KINGDOMS[o.lord].name || c.who(o.lord)}` : '';
  tell_of(c, r, `Married ${p.name}${of}.`);
  tell_of(c, p, `Married ${r.name}.`);
  annal(c, `Married ${p.name}${of}.`, 3.5);
  picked(c, `You married ${p.name}${of}`);
  c.tell('wedding', `You are married to ${p.name}. The whole town came, and most of it stayed.`, h.p, 'good');
  rite(c, 'wedding', [r.id, p.id], 11, 90);
  if (o.lord && !rel(c, o.lord, 'you').wed) {
    power_event(c, { kind: 'wedding', by: 'you', to: o.lord });
    feel_add2(c, o.lord, 'you', 'kin', 'You sit at our table', 5);
  }
  short_of_room(c);
}
// A marriage made with a king on his page (a deal) needs somebody who marries: you if you are free, else it is a cousin far away.
function wed_by_deal(c, r) {
  if (wife_of(c, r) || !grown(c, r)) return;
  for (const l of c.lords.values())
    if (l.alive && rel(c, 'you', l.id).wed && !c.house.tree.some((e) => c.folk.get(e.id)?.from === l.id)) {
      const sex = r.sex === 'm' ? 'f' : 'm',
        p = person(c, {
          sex,
          age: clamp(age(c, r) - 4, 20, 32),
          name: KINGDOMS[l.id].names[sex].find((n) => ![...c.folk.values()].some((q) => q.name === n)),
        });
      return wed(c, r, { kind: 'house', person: p, skills: { war: 4, words: 5, works: 3 }, lord: l.id, gold: 0 });
    }
}

// ---------------------------------------------------------------- children
function born(c) {
  const H2 = c.house2,
    W = H2.wed,
    r = ruler(c);
  if (!W || W.of !== r.id || W.n >= HEIR.births.length || c.t < W.t + HEIR.births[W.n]) return;
  const q = c.folk.get(W.who);
  if (!alive(q) || kids_of(c).length >= 3) return;
  W.n++;
  const sex = rnd(c) < 0.5 ? 'm' : 'f',
    b = person(c, { sex, age: 0, skill: 2, traits: [], name: name_for(c, sex) }),
    A = skills_of(c, r.id),
    B = skills_of(c, q.id),
    s = {};
  b.face = child_face(r.face, q.face, Math.floor(rnd(c) * 1000));
  b.kin = 'child';
  b.of = [r.id, q.id];
  const gift = pick(c, KEYS); // everybody is born good at something, and brothers and sisters differ
  for (const k of KEYS) s[k] = clamp(Math.round((A[k] + B[k]) / 2 - 1 + between(c, -1.5, 1.5) + (k === gift ? 1.6 : 0)), 2, 6);
  if (W.kind === 'clever') s[best_of(s)]++;
  join(c, b);
  H2.skills[b.id] = s;
  c.house.tree.push(leaf(b, b.of));
  c.house.born = c.day;
  home(c).joy = Math.min(20, home(c).joy + 6);
  home(c).joy_why = 'A child in the keep';
  for (const p of [r, q]) tell_of(c, p, `${b.name} was born.`);
  const old = [r, q].find((p) => p.sex === 'f' && age(c, p) > 45);
  c.tell(
    'birth',
    old ? `You have taken in a child of the family. ${b.name} is your ${child_word(b)} now.` : `You have a ${child_word(b)}: ${b.name}.`,
    home(c).p,
    'good',
    2,
    'kingdom:house:' + b.id,
  );
  annal(c, `${b.name} was born.`, 2);
  rite(c, 'birth', [b.id, r.id, q.id], 9, 60, true);
  short_of_room(c);
}
function learn_question(c, p) {
  const s = skills_of(c, p.id),
    best = best_of(s),
    n = age(c, p);
  if (waiting(c, 'learn')) return;
  if (c.house2.asked >= HEIR.letters || n >= HEIR.late - 1) return teach(c, p, best);
  const HOW = { war: 'War, with the captain', words: 'Words, at your own table', works: 'Works, with the builders' };
  return letter(
    c,
    { kind: 'learn', who: p.id, age: c.age },
    {
      who: p.id,
      text: `${p.name} is ${n} and asks about everything. What should ${he(p)} learn?`,
      options: KEYS.filter((k) => k !== best)
        .concat(best)
        .map((k) => ({
          id: k,
          text: HOW[k],
          help: `${SKILLS[k].name} ${s[k]} becomes ${Math.min(10, s[k] + 2)}.`,
          cmd: { do: 'raise_child', child: p.id, how: k },
        })),
    },
  );
}
function teach(c, p, how) {
  p.raised = how;
  learn(c, p, how, 2);
  tell_of(
    c,
    p,
    {
      war: 'Follows the captain everywhere, with a wooden sword.',
      words: 'Sits under the table when guests come, and remembers all of it.',
      works: 'Knows every ladder in the town.',
    }[how],
  );
}
export function raise_full(c, cmd, by) {
  if (by !== 'you') return no('This is your house.');
  const p = c.folk.get(cmd.child);
  if (!p || !p.of || !alive(p) || !p.kin) return no('Which child?');
  const n = age(c, p);
  if (!Object.hasOwn(SKILLS, cmd.how ?? '')) return no('War, Words or Works?');
  if (n >= HEIR.late || p.grown) return no(`${p.name} is ${n} and does not listen anymore.`);
  if (n < HEIR.learn) return no(`${p.name} is ${n}. Wait until ${he(p)} is six.`);
  if (p.raised) return no(`${p.name} learns ${SKILLS[p.raised]?.name || 'something'} already.`);
  const v = skills_of(c, p.id)[cmd.how];
  return {
    ok: true,
    cost: {},
    why: `${SKILLS[cmd.how].name} ${v} becomes ${Math.min(10, v + 2)}. ${SKILLS[cmd.how].does}`,
    act: () => {
      teach(c, p, cmd.how);
      picked(c, `${p.name} learned ${SKILLS[cmd.how].name}`);
    },
  };
}
function grow_up(c, p) {
  if (!p.raised) teach(c, p, best_of(skills_of(c, p.id)));
  const good = FOUND.good.filter((t) => BENT[t] === p.raised),
    a = pick(c, good.length ? good : FOUND.good),
    b = pick(
      c,
      FOUND.but.filter((t) => TRAITS[a].not !== t && TRAITS[t].not !== a),
    ),
    s = skills_of(c, p.id),
    k = best_of(s);
  p.grown = 1;
  p.traits = [a, b];
  feel_now(c, p);
  tell_of(c, p, `Grew up ${TRAITS[a].name.toLowerCase()} and ${TRAITS[b].name.toLowerCase()}.`);
  if (p.id === c.house.ruler) return;
  rite(c, 'age', [p.id], 10, 60);
  c.tell(
    'family',
    `${p.name} is ${HEIR.grown} and grown, ${TRAITS[a].name.toLowerCase()} and ${TRAITS[b].name.toLowerCase()}. Best at ${SKILLS[k].name}: ${s[k]} of 10. ${He(p)} can lead, speak or sit on your council.`,
    home(c).p,
    'good',
    2,
  );
}

// ---------------------------------------------------------------- the heir
// somebody of the blood is always there: a cousin comes when the house is empty
function never_empty(c) {
  if (heirs(c).length) return;
  const r = ruler(c),
    sex = rnd(c) < 0.5 ? 'm' : 'f',
    p = join(c, person(c, { sex, age: Math.round(between(c, 19, 27)), skill: 3, name: name_for(c, sex) }));
  p.kin = 'cousin';
  p.grown = 1;
  p.face = kin_face(r.face, Math.floor(rnd(c) * 1000));
  c.house2.skills[p.id] = { war: 2, words: 3, works: 2 };
  c.house.tree.push(leaf(p));
  tell_of(c, p, 'Arrived with two trunks and a letter proving everything.');
  c.tell('family', `Your house has no heir. ${p.name}, a cousin, has come with two trunks and a letter.`, home(c).p, 'warn', 1);
  short_of_room(c);
}
// Those who were passed over and have had enough: a sign first, then two days in which a gift or an office can turn it.
function sulking(c) {
  const S = c.house2.sulk;
  for (const p of family(c)) {
    if (p.id === c.house.ruler || p.away || !(p.feels['!passed']?.n < -8) || p.mood >= 25) {
      delete S[p.id];
      continue;
    }
    if (S[p.id] === undefined) {
      S[p.id] = c.t;
      c.tell(
        'family',
        `${p.name} no longer comes to your table, and foreign riders wait at ${his(p)} door. A gift or an office would help.`,
        home(c).p,
        'warn',
        2,
      );
      return;
    }
    if (c.t - S[p.id] < 2 * DAY) continue;
    delete S[p.id];
    const l = [...c.lords.values()].filter((x) => x.alive && rel(c, 'you', x.id).met).sort((a, b) => a.feel - b.feel || (a.id < b.id ? -1 : 1))[0];
    p.turned_away = 1;
    p.apart = 1;
    if (chair_of(c, p.id)) c.do({ do: 'member', what: 'dismiss', who: p.id, hand: 'answer' });
    if (c.house.heir === p.id) c.house.heir = '';
    p.gone = c.day;
    for (const q of c._list()) if (q.owner === 'you' && q.region === c.me) q.calm = clamp((q.calm ?? 100) - 10, 0, 100);
    if (l) feel_add2(c, l.id, 'you', 'cousin', `${p.name} tells stories about you`, -10);
    tell_of(c, p, `Left the house${l ? ` and went to ${l.name}` : ''}.`);
    annal(c, `${p.name} left the house in anger.`, 4);
    c.tell(
      'family',
      `${p.name} has left you${l ? ` and rides to ${l.name}` : ''}. Your people talk of nothing else: calm falls by 10 at home.`,
      home(c).p,
      'bad',
      2,
    );
    return;
  }
}
// Your ruler is dead. The heir takes the chair at once, a child with somebody beside it. Never the end.
export function follow(c, dead, how) {
  const H = c.house,
    H2 = c.house2,
    h = home(c),
    a = age(c, dead);
  close_annal(c, `${how_died(how, a)} at ${a}.`);
  const e0 = entry(c, dead);
  if (e0?.ruled) e0.ruled[1] = c.day;
  const word = c.annals.at(-1).word,
    grown_heir = heirs(c).some((p) => grown(c, p)); // asked before the chair changes
  let next = c.folk.get(H.heir),
    named = alive(next);
  if (!named) {
    never_empty(c);
    const L = heirs(c);
    next = L[0];
  }
  const stranger = next.kin === 'cousin' && !named,
    young = !grown(c, next);
  if (!young) back_home(c, next);
  if (chair_of(c, next.id)) c.do({ do: 'member', what: 'dismiss', who: next.id, hand: 'answer' });
  delete next.feels['!council'];
  delete next.feels['!passed'];
  delete next.apart;
  delete H2.led[next.id];
  if (next.job) leave_post(c, next);
  H.lead = null;
  H.ruler = next.id;
  H.heir = '';
  H.spouse = wife_of(c, next)?.id || '';
  H.regent = young ? regent(c)?.id || '' : '';
  next.crowned = c.day;
  next.crowned_t = c.t;
  next.wear = king(c.me, c.age)?.job;
  H2.offers = null;
  H2.tries = 0;
  H2.plot = null;
  H2.rest = 0;
  H2.open = 0;
  const e = entry(c, next);
  if (e) e.ruled = [c.day, 0];
  H.shock = {
    t: c.t,
    days: 6,
    n: stranger ? -12 : young ? -8 : named ? -4 : -7,
    tax: stranger ? 0.2 : young ? 0.1 : 0,
    text: stranger ? `Nobody chose ${next.name}` : young ? 'A child sits in the chair' : `${dead.name} is gone`,
  };
  const g = c.folk.get(H.regent);
  c.tell(
    'dead',
    `${dead.name} ${word} is dead at ${a}. ${{ age: 'It was in the night, with the window open.', battle: 'It was in the front rank, as promised.', poison: 'It was the cup.', bomb: 'It was the last bomb of the night.' }[how] || ''} ${next.name}, ${age(c, next)}, sits in the chair now.${g ? ` ${g.name} rules beside ${him(next)} until ${he(next)} is ${HEIR.grown}.` : ''}`,
    h.p,
    'bad',
    3,
  );
  tell_of(c, next, `Followed ${dead.name} at ${age(c, next)}.`);
  open_annal(c);
  annal(c, stranger ? 'Came to the chair because there was nobody else.' : `Followed ${dead.name} at ${age(c, next)}.`, 5);
  for (const p of heirs(c))
    if (grown(c, p) && p.of && next.of && p.of[0] === next.of[0] && p.born < next.born)
      sway(c, p, '!passed', `${next.name} sits where ${he(p)} should`, -20);
  rite(c, 'crown', [next.id, dead.id], 18, 60, false, 100);
  stone(c, dead, word, a);
  short_of_room(c);
  never_empty(c);
  // sent last: the kings hear of a house without a grown heir, and those who married into it may claim the crown (relations.js)
  power_event(c, { kind: 'ruler_dead', by: 'you', x: { grown: grown_heir } });
}
const regent = (c) => {
  const L = [...c.folk.values()].filter((p) => alive(p) && !p.away && grown(c, p) && chair_of(c, p.id)),
    top = (p) => Math.max(...Object.values(arts_of(c, one(c, p.id))));
  return L.sort((a, b) => top(b) - top(a) || (a.id < b.id ? -1 : 1))[0] || regent_for(c);
};
function stone(c, p, word, a) {
  const S = (c.house.statues ||= []);
  S.push({ id: p.id, name: p.name, word, sex: p.sex, face: p.face, age: a, day: c.day, traits: [...p.traits], p: statue_spot(c) });
  if (S.length > 12) S.shift();
}

// ---------------------------------------------------------------- riding out in person
const danger_of = (c, p) =>
  (p.traits.includes('brave') ? 1.25 : p.traits.includes('careful') ? 0.75 : 1) *
  (p.traits.includes('strong') ? 0.7 : p.traits.includes('sickly') ? 1.3 : 1);
export function lead_full(c, cmd, by, a) {
  const H = c.house,
    H2 = c.house2,
    r = ruler(c),
    p = cmd.who ? c.folk.get(cmd.who) : r;
  if (by !== 'you') return no('This is your house.');
  if (!p || !(p === r || heirs(c).includes(p))) return no('Only somebody of your house can lead in your name.');
  const you = p === r,
    now = you ? H.lead : H2.led[p.id];
  if (cmd.off)
    return now
      ? {
          ok: true,
          why: `${you ? 'You ride' : p.name + ' rides'} home.`,
          act: () => {
            if (you) H.lead = null;
            else delete H2.led[p.id];
          },
        }
      : no(`${you ? 'You lead' : p.name + ' leads'} no army.`);
  if (!a || a.owner !== 'you') return no('Choose an army.');
  if (a.sea) return no('Admirals do that at sea.');
  if (!grown(c, p)) return no(`${you ? 'You are' : p.name + ' is'} ${age(c, p)}. The soldiers would not allow it.`);
  if (p.ill) return no(`${you ? 'You are' : p.name + ' is'} wounded, and cannot sit on a horse yet.`);
  if (p.away) return no(`${p.name} is far away.`);
  if (you && c.t < H2.rest) return no('Not while somebody wants to poison you. Wait a day or two.');
  if (now?.army === a.id) return no(`${you ? 'You lead' : p.name + ' leads'} them already.`);
  if (leader_in(c, a.id)) return no(`${leader_in(c, a.id).name} leads them already.`);
  if (dist(a.p, home(c).p) > home(c).rim + 32) return no('They are too far from home. Join them before they leave.');
  const m = danger_of(c, p),
    in_ = (n) => `1 in ${Math.round(1 / (n * m))}`,
    v = skill_lead(c, p);
  return {
    ok: true,
    cost: {},
    why: `They fight as under a general of skill ${v}. ${
      you
        ? `The risk in each fight: ${in_(RISK.lose[0])} that you fall if it is lost, ${in_(RISK.win[0])} if it is won.`
        : `If a fight is lost, ${in_(RISK.lose[0])} that ${he(p)} falls or is taken. If it is won, ${in_(RISK.win[0])}.`
    }`,
    act: () => {
      if (you) H.lead = { army: a.id, join: 0 };
      else H2.led[p.id] = { army: a.id, join: 0 };
      const heir = c.folk.get(H.heir);
      c.tell(
        'family',
        you
          ? `You ride with ${a.name}. ${alive(heir) ? `${heir.name} stood at the gate and did not wave.` : 'You have not named an heir.'}`
          : `${p.name} rides with ${a.name}, and has polished everything.`,
        a.p,
        you && !alive(heir) ? 'warn' : '',
      );
    },
  };
}
const skill_lead = (c, p) => (p.id === c.house.ruler ? skill_you(c, 'war') : skills_of(c, p.id).war);
// Who of the house rides with this army: { id, name, skill } or null. general.js asks.
export function leader_in(c, army) {
  if (!c.full || !c.house) return null;
  let p = c.house.lead?.army === army ? ruler(c) : null;
  for (const id in c.house2.led) if (c.house2.led[id].army === army) p ||= c.folk.get(id);
  return alive(p) ? { id: p.id, name: p.name, skill: skill_lead(c, p) } : null;
}
// armies are joined and end: whoever rode with them follows
function riders(c) {
  const L = c.house2.led;
  for (const id in L) {
    const x = L[id],
      a = c.armies.get(x.army);
    if (!alive(c.folk.get(id))) delete L[id];
    else if (a) x.join = a.join || 0;
    else if (x.join && c.armies.get(x.join)) Object.assign(x, { army: x.join, join: 0 });
    else delete L[id];
  }
}
export function after_fight(c, f, win) {
  const H = c.house,
    H2 = c.house2,
    s = f.owner.indexOf('you'),
    won = win === s,
    foe = f.owner[1 - s],
    king_ = c.lords.get(foe),
    at = f.place ? ` at ${c.places.get(f.place).name}` : '',
    R = won ? RISK.win : RISK.lose;
  if (won) for (const id in H2.held) if (H2.held[id].by === foe) set_free(c, id, `You beat them, and ${c.folk.get(id).name} walked out of the camp.`);
  const L = [];
  if (H.lead && f.a[s].includes(H.lead.army)) L.push(ruler(c));
  for (const id in H2.led) if (f.a[s].includes(H2.led[id].army)) L.push(c.folk.get(id));
  for (const p of L.filter(alive)) {
    const you = p.id === H.ruler,
      m = danger_of(c, p),
      x = rnd(c);
    if (x < R[0] * m && season_n(c) > H.safe) {
      if (!you && king_?.alive && x < (R[0] * m) / 2) {
        taken(c, p, foe, at);
        continue;
      }
      if (you) annal(c, `Rode with the army${at}, and did not come back.`, 6);
      delete H2.led[p.id];
      die(c, p, 'battle');
      continue;
    }
    p.led = (p.led || 0) + (won ? 1 : 0);
    if (won) {
      home(c).joy = Math.min(20, home(c).joy + (you ? 5 : 2));
      home(c).joy_why = you ? 'You won it yourself' : `${p.name} won it`;
      if (p.led % 3 === 0 && skills_of(c, p.id).war < 9) {
        learn(c, p, 'war', 1);
        c.tell('family', `${you ? 'You have' : p.name + ' has'} learned something about war: ${skills_of(c, p.id).war} of 10 now.`, f.p, 'good', 1);
      }
    }
    if (you) annal(c, `Led the army and ${won ? 'won' : 'lost'}${at}.`, 4);
    tell_of(c, p, won ? `Won${at || ' in the open'}, in front.` : `Lost${at || ' in the open'}, and came back quiet.`);
    if (x < (R[0] + R[1]) * m) {
      p.ill = { what: 'wound', t: 2, p: 0 }; // in bed for two days, and it heals: the sign to stay at home for a while
      if (you) H.lead = null;
      else delete H2.led[p.id];
      c.tell(
        'ill',
        `${you ? 'You are' : p.name + ' is'} wounded, and in bed for two days. ${you ? 'Next time it may be worse.' : ''}`,
        f.p,
        'warn',
        you ? 2 : 1,
      );
    }
  }
}

// ---------------------------------------------------------------- prisoners, envoys
const price_of = (c) => Math.round(120 * coin(c));
function taken(c, p, by, at) {
  const H2 = c.house2;
  delete H2.led[p.id];
  delete H2.envoy[p.id];
  if (p.job) leave_post(c, p);
  p.away = by;
  H2.held[p.id] = { by, t: c.t };
  tell_of(c, p, `Was taken prisoner${at}.`);
  annal(c, `${p.name} was taken by ${c.who(by)}.`, 4);
  c.tell(
    'family',
    `${c.who(by)} holds ${p.name}${at ? ', taken' + at : ''}. Beat an army of theirs, make peace or pay, and ${he(p)} is free.`,
    home(c).p,
    'bad',
    2,
  );
}
function set_free(c, id, why) {
  const p = c.folk.get(id);
  delete c.house2.held[id];
  back_home(c, p);
  tell_of(c, p, 'Came home from prison, thinner, with better stories.');
  c.tell('family', `${why} ${He(p)} is home.`, home(c).p, 'good', 2);
}
function back_home(c, p) {
  delete c.house2.held[p.id];
  delete c.house2.envoy[p.id];
  p.away = '';
}
function far_from_home(c) {
  const H2 = c.house2;
  for (const id in H2.envoy) {
    const by = H2.envoy[id],
      p = c.folk.get(id);
    if (!alive(p)) delete H2.envoy[id];
    else if (!c.lords.get(by)?.alive) {
      back_home(c, p);
      c.tell('family', `${p.name} is home. There is no court left to speak at.`, home(c).p, '', 1);
    } else if (at_war(c, 'you', by)) return taken(c, p, by, '');
  }
  for (const id in H2.held) {
    const x = H2.held[id],
      p = c.folk.get(id);
    if (!alive(p)) delete H2.held[id];
    else if (!c.lords.get(x.by)?.alive) return set_free(c, id, 'The prison stands open.');
    else if (!at_war(c, 'you', x.by) && c.t - x.t > DAY / 4) return set_free(c, id, `There is peace, and ${c.who(x.by)} let ${p.name} go.`);
    else if (c.t - x.t > HEIR.held) return set_free(c, id, `${p.name} climbed out of a window at last.`);
    else if (!x.asked && !H2.danger && !waiting(c)) {
      const gold = price_of(c);
      if (
        letter(
          c,
          { kind: 'ransom', who: id, age: c.age },
          {
            who: id,
            lord: x.by,
            size: 2,
            text: `${c.who(x.by)} holds ${p.name} and wants gold for ${him(p)}.`,
            options: [
              {
                id: 'pay',
                text: `Pay ${gold} gold`,
                help: `${p.name} is home today.`,
                cost: { gold },
                cmd: { do: 'person', what: 'ransom', who: id },
              },
              { id: 'fight', text: 'Not a coin', help: `${He(p)} is free when you beat an army of theirs, make peace, or after twelve days.` },
            ],
          },
        )
      )
        x.asked = H2.danger = 1;
      return;
    }
  }
}

// ---------------------------------------------------------------- dangers at home
function plots(c, r) {
  const H2 = c.house2;
  if (H2.plot && c.t >= H2.plot.t) {
    const by = H2.plot.by,
      x = rnd(c);
    H2.plot = null;
    if (x < 0.1) return die(c, r, 'poison');
    if (x > 0.8) return c.tell('family', 'Nobody touched the soup. Whoever it was has left the town.', home(c).p, '', 1);
    faith_add(c, by, -15, 'Sent a poisoner');
    for (const l of c.lords.values()) if (l.alive && l.id !== by && rel(c, l.id, by).met) feel_add2(c, l.id, by, 'cup', 'Sends poisoners', -10);
    annal(c, `Caught a poisoner sent by ${c.who(by)}.`, 4);
    return c.tell(
      'family',
      `You have the poisoner, with the bottle still in his hand. Every king knows now who paid: ${c.who(by)}.`,
      home(c).p,
      'good',
      2,
    );
  }
  if (H2.danger || c.t - dawn(c) < HEIR.plot || waiting(c) || c.t - H2.last < HEIR.gap || !grown(c, r)) return;
  const L = [...c.lords.values()].filter(
    (l) => l.alive && rel(c, 'you', l.id).met && ((l.feel < -35 && net_of(c, l.id, 'you') >= 30) || (at_war(c, 'you', l.id) && l.feel < -60)),
  );
  if (!L.length || rnd(c) > 0.03) return;
  const l = L.sort((a, b) => a.feel - b.feel || (a.id < b.id ? -1 : 1))[0],
    gold = Math.round(60 * coin(c));
  if (
    letter(
      c,
      { kind: 'plot', who: r.id, by: l.id, age: c.age },
      {
        who: r.id,
        size: 2,
        text: `The dog that ate your supper is dead. Somebody in the kitchen takes gold from ${l.name}.`,
        options: [
          { id: 'guard', text: `New locks and a new cook`, help: 'Nobody reaches you.', cost: { gold } },
          { id: 'bait', text: 'Eat as always, and watch', help: '7 in 10 that you catch them, and all kings hear who paid. 1 in 10 that you die.' },
          { id: 'eggs', text: 'Only boiled eggs for three days', help: 'Safe. You cannot lead an army until then.' },
        ],
      },
    )
  )
    H2.danger = 1;
}
// Bombs on your capital: the first raid is the sign, and you decide where you sleep. AIR writes pl.bombed = { by, n, t }.
function bombs(c, r) {
  const H2 = c.house2,
    b = home(c).bombed;
  if (!b || b.t <= H2.bomb) return;
  const first = !H2.bomb;
  H2.bomb = b.t;
  if (H2.open) return void ruler_struck(c, 1 / 12, 'bomb');
  if (!first || H2.danger || H2.asked >= HEIR.letters) return;
  if (
    letter(
      c,
      { kind: 'bomb', who: r.id, age: c.age },
      {
        who: r.id,
        size: 2,
        text: 'Bombs fell two streets from your bed. They will come again. Where do you sleep?',
        options: [
          { id: 'stay', text: 'Upstairs, like everybody', help: 'Mood +6 for some days. Each raid on this city: 1 in 12 that you die.' },
          { id: 'cellar', text: 'In the cellar', help: 'Safe from bombs.' },
        ],
      },
    )
  )
    H2.danger = 1;
  else H2.bomb = 0; // no time for letters now: the next raid asks
}
export function ruler_struck(c, risk, how = 'bomb') {
  const r = c.full && ruler(c);
  if (!r || r.away || c.house.lead || rnd(c) >= risk) return false;
  die(c, r, how);
  return true;
}

// You attacked the family you married into.
function shame(c) {
  const H2 = c.house2,
    id = H2.wed?.lord;
  if (!id || H2.shame || !c.wars.some((w) => !w.over && w.a.includes('you') && w.b.includes(id))) return;
  H2.shame = 1;
  const q = c.folk.get(H2.wed.who);
  faith_add(c, 'you', -5, 'You attacked your own family');
  home(c).joy = Math.max(0, home(c).joy - 8);
  if (alive(q)) sway(c, q, '!war', 'You attacked my family', -30);
  c.tell(
    'family',
    `You attack the family you married into. ${alive(q) ? `${q.name} eats alone. ` : ''}Your word is worth 5 less.`,
    home(c).p,
    'bad',
    2,
  );
}

// ---------------------------------------------------------------- the houses of the kings
// At most one king in two dies within an age, never without a word two days before. When nobody grown follows, a claim opens for those who married into the house.
function kings(c) {
  const K = c.house2.kings;
  for (const l of c.lords.values()) {
    const k = K[l.id];
    if (!l.alive) continue;
    if (k?.n !== c.age) {
      K[l.id] = { n: c.age, t: rnd(c) < 0.4 ? Math.round(c.t + between(c, 0.25, 0.85) * AGE_LEN) : 0, grown: rnd(c) < 0.6 ? 1 : 0, said: 0 };
      continue;
    }
    if (!k.t || c.t < k.t - 2 * DAY) continue;
    const met = rel(c, 'you', l.id).met;
    if (!k.said) {
      k.said = 1;
      if (k.t < c.t + DAY) k.t = c.t + DAY;
      if (met)
        c.tell(
          'lords',
          `${l.name} fell from a horse, traders say, and has not been seen since.${k.grown ? '' : ' The children are small.'}`,
          null,
          '',
          1,
        );
      return;
    }
    if (c.t < k.t || c.nemesis.who === l.id || c.fights.some((f) => f.owner.includes(l.id))) continue;
    k.t = 0;
    return king_dies(c, l, k.grown, met);
  }
}
function king_dies(c, l, grown_, met) {
  const was = l.name,
    N = KINGDOMS[l.id].names,
    sex = rnd(c) < 0.5 ? 'm' : 'f',
    name = pick(
      c,
      N[sex].filter((n) => n !== l.leader?.name),
    ),
    family_ = l.leader?.family || was.split(' ').at(-1),
    full = `${name} ${family_}`;
  const words = `${was} is dead. ${full}, ${grown_ ? 'a grown' : 'still a'} ${grown_ ? child_word({ sex }) : 'child'}, sits in the chair.`,
    like = rel(c, l.id, 'you').feel,
    bond = !met ? '' : at_war(c, l.id, 'you') || like <= -50 ? 'foe' : like >= 50 ? 'friend' : '';
  if (met) c.tell('lords', words, null, '', bond ? 0 : 2);
  power_event(c, { kind: 'ruler_dead', by: l.id, x: { grown: !!grown_ } });
  const n = {};
  for (const k in KINGDOMS[l.id].n) n[k] = clamp(KINGDOMS[l.id].n[k] + between(c, -0.12, 0.12), 0.05, 0.95);
  const old = l.leader?.face || king(l.id, c.age_of(l.id)).face;
  Object.assign(l, { name: full, short: name });
  l.leader = {
    ...l.leader,
    name,
    full,
    sex,
    title: title_for(l.id, c.age_of(l.id), sex),
    traits: [pick(c, FOUND.good), pick(c, ['greedy', 'hard', 'gloomy'])],
    face: kin_face(old, Math.floor(rnd(c) * 1000)),
    n,
  };
  // half forgotten: the love and the hate of the old one
  for (const o of ['you', ...c.lords.keys()]) {
    const r = o !== l.id && c.rel[l.id + '|' + o];
    if (!r) continue;
    for (const k in r.rows) if (!r.rows[k].now) r.rows[k].n *= 0.6;
    add_up(r);
  }
  if (bond && !throne_scene(c, l, words, !grown_, bond)) c.tell('throne', words, null, '', 3);
}

// ---------------------------------------------------------------- once in seven seconds, and once a day
const dawn = (c) => (c.age === 1 ? 0 : (c.play.arc.age_t[c.age - 1] ?? c.t));
const clock = (c) => (c.age === 1 ? (c.play.open.short ? HEIR.short : HEIR.start) : dawn(c));
export const LIFE = [84, 16]; // years: nobody dies of age before the first, everybody within so many after it
const last_year = (c, p) => LIFE[0] + Math.floor(dice(c.seed, p.id, 'last') * LIFE[1]);
// Who has lived long enough goes in the night, and the heir follows. True when that was the ruler.
function old_go(c, r) {
  const L = [...c.folk.values()].filter((p) => alive(p) && age(c, p) >= LIFE[0]);
  for (const p of L) {
    const a = age(c, p);
    if (a >= LIFE[0] + LIFE[1]) {
      // games begun before anybody could die of age: Queen Hawise was 185. She is as old as she looks again
      const less = a - 62 - Math.floor(dice(c.seed, p.id, 'mend') * 12);
      p.born += less;
      for (const y of c.annals) if (y.ruler === p.id) y.age = Math.max(16, y.age - less);
      const e = entry(c, p);
      if (e) e.born = p.born;
      continue;
    }
    if (a < last_year(c, p) || p.away || c.house2.held[p.id] || c.house2.led[p.id] || in_scene(c)) continue;
    if (p === r) {
      const next = c.folk.get(c.house.heir) || heirs(c)[0];
      if (next && !grown(c, next) && a < LIFE[0] + LIFE[1] - 1) continue; // stays until the child is grown, if it can be
    }
    die(c, p, 'age');
    return p === r; // one funeral at a time
  }
  return false;
}
const in_scene = (c) => c.fights.some((f) => f.owner?.includes('you')) || !!c.play?.exile;
export function heirs_step(c) {
  if (c.full && !c.house2.kings) c.house2 = { ...house_new(), ...c.house2 }; // games begun before this
  const H = c.house,
    H2 = c.house2,
    r = H && ruler(c);
  if (!c.full || !r || c.over === 'lost') return;
  if (H2.age !== c.age) Object.assign(H2, { age: c.age, asked: 0, danger: 0, tries: 0, bomb: 0, open: 0 });
  for (const p of family(c)) H2.skills[p.id] ||= natural(c, p);
  riders(c);
  never_empty(c);
  // games from before: a man called Rider-Queen, because the title stayed when the ruler changed
  for (const l of c.lords.values())
    if (l.leader?.title && (l.leader.sex === 'f' ? ['Rider-King', 'Lord'] : ['Rider-Queen', 'Lady']).includes(l.leader.title)) l.leader.title = title_for(l.id, c.age_of(l.id), l.leader.sex);
  if (old_go(c, r)) return;
  plots(c, r);
  if (ruler(c) !== r) return;
  bombs(c, r);
  if (ruler(c) !== r) return;
  far_from_home(c);
  shame(c);
  kings(c);
  born(c);
  wed_by_deal(c, r);
  for (const p of family(c)) if (p.of && !p.grown && age(c, p) >= HEIR.grown) grow_up(c, p);
  // the pace keeper picks the moment; after a while the question comes all the same
  const q = pending(c);
  if (!q) H2.due = 0;
  else {
    H2.due ||= c.t;
    if (c.t - H2.due > HEIR.patience || !room_for(c)) ask(c, q);
  }
  if (H.regent && grown(c, r)) {
    const g = c.folk.get(H.regent);
    H.regent = '';
    H.shock = null;
    annal(c, 'Of age, and ruled alone.', 3);
    c.tell(
      'family',
      `${r.name} is ${HEIR.grown} and rules alone from today.${alive(g) ? ` ${g.name} handed over the seal and looked ten years younger.` : ''}`,
      home(c).p,
      'good',
      1,
    );
  }
  if (H.regent && !alive(c.folk.get(H.regent))) H.regent = regent(c)?.id || '';
}
on_slot('heirs_step', heirs_step);
// what the family wants to know from you now: { wed: ruler } or { learn: child }, or null
function pending(c) {
  const r = ruler(c);
  if (grown(c, r) && age(c, r) < HEIR.wed_most && !wife_of(c, r) && c.t >= Math.max(clock(c) + HEIR.wed, (r.crowned_t ?? -HEIR.again) + HEIR.again)) return { wed: r };
  const p = family(c).find((x) => x.of && !x.grown && !x.raised && age(c, x) >= HEIR.learn);
  return p ? { learn: p } : null;
}
const room_for = (c) => c.house2.asked < HEIR.letters;
const ask = (c, q) => (q.wed ? wed_question(c, q.wed) : learn_question(c, q.learn));
add_source({
  id: 'house',
  when: (c) =>
    (c.full && c.house && room_for(c) && c.house2.kings && c.t - c.house2.last >= HEIR.gap && !c.play.open.on && !waiting(c) && pending(c)) || null,
  make: (c, q) => ask(c, q),
});
Object.assign(KIN, {
  first_house,
  works_pace,
  skill_you,
  leader_in,
  raises_like,
  house_new,
  descendants,
  house_turns,
  house_day,
  marry_full,
  raise_full,
  lead_full,
  after_fight,
  follow,
});

// family.js calls this in the place of its own day: no fevers, no feuds, no lovers, no letters about posts.
export function house_day(c) {
  const H = c.house;
  for (const p of [...c.folk.values()]) {
    if (!alive(p)) continue;
    fade(p);
    settle_home(c, p);
    if (p.ill && --p.ill.t <= 0) {
      p.ill = null;
      c.tell('ill', `${p.id === H.ruler ? 'You are' : p.name + ' is'} well again.`, home(c).p, 'good', p.kin ? 1 : 0);
    }
    feel_now(c, p);
    // whoever has no office and no blood goes his way after a while, and pupils take the place of old teachers at once
    if (!p.kin && !p.job && !chair_of(c, p.id)) {
      p.free ??= season_n(c);
      if (p.turned_away || season_n(c) - p.free > 3) p.gone = c.day;
    } else delete p.free;
  }
  if (H.shock && c.t > H.shock.t + H.shock.days * DAY) H.shock = null;
  for (const p of [...c.folk.values()])
    if (!p.kin && !entry(c, p) && (p.dead || p.gone !== undefined) && c.day - (p.gone ?? p.dead.day) > 12) {
      c.folk.delete(p.id);
      for (const q of c.folk.values()) q.ties = q.ties.filter((t) => t.to !== p.id);
    }
  // a door somebody has to open: posts are filled without asking you
  const job = open_posts(c)[0];
  if (job) take_post(c, join(c, person(c, { job: '', skill: 5, age: Math.round(between(c, 25, 45)) })), job, true);
  sulking(c);
}

// ---------------------------------------------------------------- the next age
const TIES = {
  guard: (c) => ({ text: 'Grew up in the barracks', does: 'A band of old soldiers joins the guards of your capital.' }),
  court: (c, l) => ({ lord: l.id, text: `Grew up at the court of ${l.name}`, does: `That kingdom likes you 10 more.` }),
  guild: (c) => ({ gold: 0, text: 'Grew up among the guilds', does: 'Three days of income as a gift.' }),
};
export function descendants(c, n = c.age + 1) {
  if (!c.full || !c.house) return [];
  const H = c.house,
    r = ruler(c),
    heir = c.folk.get(H.heir),
    L = [...new Set([alive(heir) ? heir : null, ...heirs(c), r].filter(Boolean))],
    used = new Set([...c.folk.values()].filter(alive).map((p) => p.name)),
    friend = [...c.lords.values()]
      .filter((l) => l.alive && rel(c, 'you', l.id).met)
      .sort((a, b) => (H2wed(c) === b.id) - (H2wed(c) === a.id) || b.feel - a.feel || (a.id < b.id ? -1 : 1))[0],
    goods = [],
    kinds = [],
    out = [];
  for (let i = 0; i < 3; i++) {
    const a = L[i % L.length],
      self = i === 0 && a === heir, // the one you named by hand stands here in person: name, face and gifts
      d = (k) => dice(c.seed, n, i, a.id, k),
      sex = self ? a.sex : d('sex') < 0.5 ? 'm' : 'f',
      names = (KINGDOMS[c.me]?.names[sex] || []).filter((x) => !used.has(x)),
      name = self ? a.name : names.length ? names[Math.floor(d('name') * names.length)] : `${a.name} II`,
      own = skills_of(c, a.id),
      top = best_of(own),
      skills = {};
    used.add(name);
    for (const k of KEYS) skills[k] = Math.max(self ? Math.min(9, own[k]) : 0, clamp(Math.round(own[k] * 0.5 + 1.2 + d(k) * 2), 2, 8));
    skills[top] = clamp(skills[top] + (i ? 1 : 2), 2, 9); // the line of your heir was brought up for it
    const best = best_of(skills),
      g = (self && FOUND.good.find((t) => a.traits.includes(t))) || [...FOUND.good].sort((x, y) => (BENT[y] === best) - (BENT[x] === best)).find((t) => !goods.includes(t)),
      B = FOUND.but.filter((t) => TRAITS[g].not !== t && TRAITS[t].not !== g),
      flaw = (self && B.find((t) => a.traits.includes(t))) || B[Math.floor(d('flaw') * B.length)],
      want = { war: 'guard', words: 'court', works: 'guild' }[best],
      kind = [want, 'court', 'guild', 'guard'].find((k) => !kinds.includes(k) && (k !== 'court' || friend));
    goods.push(g);
    kinds.push(kind);
    const how = a === r ? 'your' : `${a.name}'s`;
    out.push({
      id: 'd' + (i + 1),
      from: a.id,
      name,
      sex,
      age: self ? clamp(age(c, a), 20, 29) : 20 + Math.floor(d('age') * 9),
      face: self ? a.face : child_face(a.face, wife_of(c, a)?.face || null, Math.floor(d('face') * 1000)),
      skills,
      best,
      traits: [g, flaw],
      heir: self,
      line: self ? 'The heir you named, brought up to rule.' : `Of ${how} line.`,
      tie: { kind, ...TIES[kind || 'guild'](c, friend) },
    });
  }
  return out;
}
const H2wed = (c) => c.house2.wed?.lord || '';
export function house_turns(c, n, L, id = '') {
  const H = c.house,
    d = L?.find((x) => x.id === id) || L?.[0];
  if (!c.full || !d) return null;
  const old = ruler(c),
    h = home(c),
    s = season_n(c),
    rest = L.filter((x) => x !== d);
  close_annal(c, `Died old, in the quiet years.`);
  const word = c.annals.at(-1).word,
    e0 = entry(c, old);
  if (e0?.ruled) e0.ruled[1] = c.day;
  stone(c, old, word, Math.max(68, age(c, old)));
  for (const e of H.tree) {
    const p = c.folk.get(e.id);
    if (!alive(p)) continue;
    if (p.job) leave_post(c, p);
    p.dead = { day: c.day, s: Math.max(s, p.born + 64 + Math.floor(dice(c.seed, p.id, 'end') * 20)), how: 'age' };
    p.ill = null;
    p.away = '';
    p.feels = {};
    e.died = p.dead.s;
  }
  // the town has new faces too: the same trades, the next hands
  for (const p of [...c.folk.values()])
    if (alive(p) && !p.kin && p.job && !chair_of(c, p.id)) {
      const job = p.job;
      leave_post(c, p);
      p.gone = c.day;
      const q = person(c, { skill: p.skill, age: Math.round(between(c, 24, 42)), face: kin_face(p.face, Math.floor(rnd(c) * 1000)) });
      take_post(c, join(c, q), job, true);
      tell_of(c, q, `Learned the work from ${p.name}'s children.`);
    }
  const make = (x, kin, a) => {
    const p = join(c, person(c, { name: x.name, sex: x.sex, age: a, face: x.face, traits: [...x.traits] }));
    p.kin = kin;
    p.of = [x.from];
    p.grown = 1;
    p.raised = x.best;
    c.house2.skills[p.id] = { ...x.skills };
    p.skill = Math.round((x.skills.war + x.skills.words + x.skills.works) / 3);
    H.tree.push(leaf(p, [x.from]));
    return p;
  };
  c.house2 = { ...house_new(), age: n, last: c.t, kings: c.house2.kings };
  const r = make(d, 'ruler', d.age),
    named = rest.find((x) => x.heir), // the heir you had named and passed over stays by your side, as old as the page said, and is still named
    sib = make(named || rest[0], 'sibling', named ? named.age : 17);
  r.wear = king(c.me, n)?.job;
  r.crowned = c.day;
  Object.assign(H, {
    ruler: r.id,
    spouse: '',
    heir: named ? sib.id : '',
    regent: '',
    lead: null,
    shock: null,
    toll: null,
    offers: {},
    asked_heir: undefined,
    safe: s,
  });
  entry(c, r).ruled = [c.day, 0];
  const age_name = AGE[n - 1]?.name || 'the new age';
  tell_of(c, r, `${d.tie.text}. Took the chair on the first morning of ${low(age_name)}.`);
  tell_of(c, sib, `Wanted the chair a little, and will never say so.`);
  open_annal(c);
  annal(c, `Carried the house into ${low(age_name)}.`, 6);
  rite(c, 'crown', [r.id], 10, 60);
  if (d.tie.kind === 'guard') {
    const u = levy(c, 'you', 8 * AGE_CAP(n));
    for (const k in u) h.garrison[k] = (h.garrison[k] || 0) + u[k];
  } else if (d.tie.kind === 'court') feel_add2(c, d.tie.lord, 'you', 'raised', 'Grew up at our court', 10);
  else h.store.gold += Math.round(3 * Math.max(daily(c), 12 * coin(c)));
  c.tell(
    'family',
    `${r.name}, ${d.age}, carries the house of ${H.name} on. ${TRAITS[d.traits[0]].name}, and best at ${SKILLS[d.best].name}.`,
    h.p,
    'good',
    1,
  );
  power_event(c, { kind: 'heir', by: 'you', x: { who: r.id, n } });
  return r;
}
const low = (s) => s[0].toLowerCase() + s.slice(1);

// ---------------------------------------------------------------- orders about one person
const grown_kin = (c, p) => {
  if (!p || !alive(p) || !p.kin) return 'Who should go?';
  if (p.id === c.house.ruler) return 'You are needed here.';
  if (p.id === c.house.spouse) return `${p.name} runs the house, and that is work enough.`;
  if (!heirs(c).includes(p)) return `${p.name} is not of your house.`;
  if (!grown(c, p)) return `${p.name} is ${age(c, p)}. Wait until ${he(p)} is ${HEIR.grown}.`;
  if (c.house2.held[p.id]) return `${p.name} is a prisoner of ${c.who(c.house2.held[p.id].by)}.`;
  return '';
};
const WHAT = {
  post(c, cmd, by, p) {
    const bad = grown_kin(c, p);
    if (bad) return no(bad);
    if (p.away) return no(`${p.name} is far away. Call ${him(p)} home first.`);
    const r = MEMBERS_ops.member(c, { do: 'member', what: 'seat', job: cmd.job, who: p.id }, by);
    return r;
  },
  envoy(c, cmd, by, p) {
    const bad = grown_kin(c, p),
      l = c.lords.get(cmd.to);
    if (bad) return no(bad);
    if (!l?.alive || !rel(c, 'you', l.id).met) return no('To which king? You must have met.');
    if (at_war(c, 'you', l.id)) return no(`Not into a war. ${l.name} would keep ${him(p)}.`);
    if (p.away) return no(`${p.name} is far away already.`);
    if (envoy_to(c, l.id)) return no(`${envoy_to(c, l.id).name} speaks for you there already.`);
    const n = skills_of(c, p.id).words;
    return {
      ok: true,
      cost: {},
      why: `${l.name} is ${n} more open to deals. If war comes, ${he(p)} is a prisoner there.`,
      act: () => {
        if (chair_of(c, p.id)) c.do({ do: 'member', what: 'dismiss', who: p.id, hand: 'answer' });
        delete p.feels['!council'];
        delete c.house2.led[p.id];
        p.away = l.id;
        c.house2.envoy[p.id] = l.id;
        tell_of(c, p, `Went to the court of ${l.name} to speak for the house.`);
        c.tell('family', `${p.name} has gone to the court of ${l.name}, with one good coat and your seal.`, home(c).p, 'good');
      },
    };
  },
  recall(c, cmd, by, p) {
    if (!p || !c.house2.envoy[p.id]) return no('Nobody is away at a court.');
    return { ok: true, cost: {}, why: `${p.name} comes home today.`, act: () => back_home(c, p) };
  },
  ransom(c, cmd, by, p) {
    const x = p && c.house2.held[p.id],
      gold = price_of(c);
    if (!x) return no('None of your people is in prison.');
    if (home(c).store.gold < gold) return { ...no(`They want ${gold} gold.`), cost: { gold } };
    return {
      ok: true,
      cost: { gold },
      why: `${p.name} is home today.`,
      act: () => {
        home(c).store.gold -= gold;
        const l = c.lords.get(x.by);
        if (l) l.gold = (l.gold || 0) + gold;
        set_free(c, p.id, `The gold is counted twice, and ${c.who(x.by)} opens the door.`);
      },
    };
  },
};
export const HEIRS_ops = {
  weight: { person: 1 },
  person(c, cmd, by) {
    if (c.full && Object.hasOwn(WHAT, cmd.what ?? ''))
      return by === 'you' ? WHAT[cmd.what](c, cmd, by, c.folk.get(cmd.who)) : no('These are your people.');
    return person_order(c, cmd, by);
  },
};

// ---------------------------------------------------------------- a test player: names the best grown child, gives everybody something to do
export function bot_heirs(c, style = 'steady') {
  if (!c.full || !c.house || style === 'idle') return;
  const H = c.house,
    sum = (p) => KEYS.reduce((n, k) => n + skills_of(c, p.id)[k], 0),
    L = heirs(c).filter((p) => grown(c, p) && !p.apart),
    kids = L.filter((p) => p.of?.includes(H.ruler)).sort((a, b) => sum(b) - sum(a) || a.born - b.born);
  if (kids[0] && !alive(c.folk.get(H.heir)) && c.do({ do: 'heir', who: kids[0].id }).ok) return;
  const sad = L.find((p) => c.house2.sulk[p.id] !== undefined);
  if (sad && c.do({ do: 'person', what: 'grant', who: sad.id, gold: 40 }).ok) return;
  const p = L.find((q) => q.id !== H.heir && !q.away && !chair_of(c, q.id) && !c.house2.led[q.id]);
  if (!p) return;
  const k = best_of(skills_of(c, p.id));
  if (k === 'words') {
    const l = [...c.lords.values()].filter((x) => x.alive && rel(c, 'you', x.id).met && x.feel > 0).sort((a, b) => b.feel - a.feel)[0];
    if (l) c.do({ do: 'person', what: 'envoy', who: p.id, to: l.id });
  } else if (k === 'war' && style !== 'turtle') {
    const a = [...c.armies.values()].find((x) => x.owner === 'you' && !leader_in(c, x.id));
    if (a) c.do({ do: 'lead', who: p.id, army: a.id });
  }
}
