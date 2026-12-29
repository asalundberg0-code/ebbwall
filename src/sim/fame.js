// People and units with a name: heroes, famous units, and the marshals of the kings, who remember you (docs/full/war.md 8.4).
//   h.fame[kind] = { name, kind, since, fights, kills, honours: [{ t, at, for }], from }     beside h.names, which says where a unit is
//   c.legend = { n, units: { name: record }, fallen: [record + { where, day, by }], deeds: [{ day, text }], stone: [heroes of old], said: {} }
//   hero    { id: 'rider:12', name, role, level, xp, traits, hurt, dead, army, place, sex, age, face, record: { won, lost, saved } }
//   lord.marshal = { id: 'm:ember', name, sex, age, face, seed, role, traits, level, skill, strat, state: 'free' | 'away' | 'caught', army, place, moved, back,
//                    hate, escapes, won, lost, slew: [names], flags: [names], marks: [], kin }
// The battle side (great deeds, duel) is in leaders.js.
import { Defs } from './defs.js';
import { V, dist, clamp } from './piece.js';
import { on_slot, turn_is } from './slots.js';
import { seat, seat_id } from './seat.js';
import { save_key } from './save.js';
import { add_news } from './news.js';
import { add_ask, ask_player } from './decide.js';
import { face } from './face.js';
import { KINGDOMS } from './power/kingdoms.js';
import { feel_add2 } from './power/relations.js';
import { cost_of_age } from './eras.js';
import { escape_chance, SIEGE } from './siege.js';
import { STRATS, strat_ok } from './strategy.js';
import { role_of, upgrade_to } from './units.js';
import { plural, count } from './city.js';
import { BYNAMES, DARK, HERO_ROLES, MARKS, NOT_BOTH, SPEECH, STYLE_ROLE, TRAITS, legend, strength_of, unit_name } from './fame_words.js';
import { marshal_at } from './leaders.js';
import { POWER, hero_fig, FIG_ROLE, house, n_many } from './leaf.js';
import { hero_offer } from './hero_offer.js';
import { great, hero_scene } from './scenes.js';

add_news({ unitlost: { w: 1, bad: 2, must: 1 }, rival: { w: 1, bad: 2, cat: 'wars' }, duel: { w: 1, cat: 'wars' } });
const DAY = Defs.CITY.day,
  YEAR = 12; // days
export const FAME = {
  heroes: 6,
  level: 8,
  chance: 0.25, // of a new hero when a unit becomes famous
  honours: 6,
  fallen: 12,
  deeds: 40,
  least: 3, // fewer men than this are no unit any more
  mourn: 4,
  grudge: 8,
  away: [2, 5], // days until a beaten marshal is back
  escape: 0.7,
  again: 0.25, // every escape makes the next one harder
  riders: 4, // so many of the winner's riders close an open field
  move: 60, // seconds between two journeys of a marshal
};
save_key('legend', { fresh: () => ({ n: 0, units: {}, fallen: [], deeds: [], stone: [], said: {} }) });

export { HERO_ROLES, TRAITS, SPEECH, strength_of, unit_name };
const say = (c, key, more = {}) => {
  const S = legend(c).said,
    i = (S[key] = (S[key] || 0) + 1) - 1,
    L = SPEECH[key];
  return L[(i + (c.seed % L.length)) % L.length].replace(/\{(\w+)\}/g, (_, k) => more[k] ?? '');
};

// ---------------------------------------------------------------- helpers
const units_of = (h) => (h.garrison && !h.units ? h.garrison : h.units) || {},
  holders = (c) => [...c.places.values(), ...c.armies.values()],
  pick = (c, L) => L[Math.min(L.length - 1, Math.floor(c.rnd() * L.length))];
function near_name(c, p) {
  let best = '',
    d = 1e9;
  for (const q of c.places.values()) {
    const e = dist(q.p, p);
    if (q.name && e < d) {
      d = e;
      best = q.name;
    }
  }
  return best;
}
export const spot = (c, f) => c.places.get(f.place)?.name || near_name(c, f.p);
function deed(c, text) {
  const D = legend(c).deeds;
  D.push({ day: c.day, text });
  if (D.length > FAME.deeds) D.shift();
}
export const deeds_of = (c) => [...(c.legend?.deeds || [])].reverse();
function mourn(c, n) {
  const h = seat(c);
  if (h) h.grief = (h.grief || 0) + n;
}
// ---------------------------------------------------------------- famous units
const record = (c, name, kind, h) => ({ name, kind, since: c.day, fights: 0, kills: 0, honours: [], from: h.name || '' });
const weight = (r) => r.honours.length * 10 + r.fights + (r.since ? 1 / r.since : 1);
// Two famous units of one kind in one army march under one flag from then on: the one with more to tell.
function join(c, h, k, a, b) {
  const [keep, gone] = weight(b) > weight(a) ? [b, a] : [a, b];
  keep.fights = Math.max(keep.fights, gone.fights);
  keep.kills += gone.kills;
  honour(c, keep, `Took in the ${gone.name}`, h.name || '');
  h.fame[k] = keep;
  h.names[k] = keep.name;
  delete legend(c).units[gone.name];
  if (h.owner === 'you') c.tell('rank', `The ${gone.name} and the ${keep.name} march under one flag now: the ${keep.name}.`, h.p, '', 1);
}
// Names say where a unit is; the record follows them, whoever moved them (refit, a fight, a change of hands).
function tidy(c, h) {
  if (!h.fame) h.fame = {};
  const N = h.names || {};
  for (const k in h.fame) {
    const r = h.fame[k];
    if (N[k] === r.name) continue;
    delete h.fame[k];
    const to = Object.keys(N).find((j) => N[j] === r.name);
    const next = to || units_of(h)[k] > 0 ? '' : upgrade_to(c, h.owner, k);
    if (next && N[next]) (h.fame_two ||= []).push({ ...r, kind: next }); // refitted into a kind that has a flag already
    if (to) {
      r.kind = to;
      const other = h.fame[to];
      h.fame[to] = r;
      if (other && other.name !== r.name && N[to] !== other.name) (h.fame_two ||= []).push(other);
    }
  }
  for (const r of h.fame_two || []) {
    const k = r.kind;
    if (h.fame[k] && N[k]) join(c, h, k, h.fame[k], r);
    else if (units_of(h)[k] > 0) {
      h.fame[k] = r;
      (h.names ||= {})[k] = r.name;
    }
  }
  delete h.fame_two;
  for (const k in h.names) {
    h.fame[k] ||= legend(c).units[h.names[k]] ? { ...legend(c).units[h.names[k]], kind: k } : record(c, h.names[k], k, h);
    legend(c).units[h.names[k]] = h.fame[k];
  }
}
function honour(c, r, text, at) {
  if (r.honours.some((x) => x.for === text)) return false;
  r.honours.push({ t: c.day, at, for: text });
  if (r.honours.length > FAME.honours) r.honours.splice(1, 1); // the first one is never forgotten
  return true;
}
function unit_lost(c, h, k, r, f, by) {
  const L = legend(c),
    at = spot(c, f);
  delete h.fame?.[k];
  delete h.names?.[k];
  delete L.units[r.name];
  L.fallen.push({ ...r, where: at, day: c.day, by });
  if (L.fallen.length > FAME.fallen) L.fallen.shift();
  mourn(c, FAME.mourn);
  const last = r.honours.at(-1);
  c.tell('unitlost', `The ${r.name} are no more. They fell at ${at}.${last ? ` People still tell of them: ${last.for}.` : ''}`, f.p, 'bad');
  deed(c, `The ${r.name} fell at ${at}.`);
}
// A unit with a name out of nothing: { name, kind, n, rank, from }. It stands in `place` (your home when empty).
export function fame_new(c, o = {}) {
  const pl = c.places.get(o.place) || seat(c),
    k = o.kind,
    n = o.n || 20;
  if (!pl || !k) return null;
  const old = pl.garrison[k] || 0;
  pl.garrison[k] = old + n;
  (pl.vet ||= {})[k] = Math.max(pl.vet[k] || 0, 5 * n);
  if (o.rank !== undefined && o.rank < 3) pl.vet[k] = Math.max((pl.vet[k] || 0) - 5 * n, [0, 1, 2.5][o.rank] * n);
  const name = String(o.name || unit_name(c, k)).replace(/^The /, '');
  tidy(c, pl);
  const r = record(c, name, k, { name: o.from || pl.name });
  (pl.names ||= {})[k] ||= name;
  if (pl.fame[k]) join(c, pl, k, pl.fame[k], r);
  else pl.fame[k] = r;
  tidy(c, pl);
  return pl.fame[k];
}
// All flags: the living first, then the hall. Changes nothing.
export function fame_of(c) {
  const out = [];
  for (const h of holders(c))
    if (h.owner === 'you')
      for (const k in h.names) {
        const r = Object.values(h.fame || {}).find((x) => x.name === h.names[k]) || c.legend?.units[h.names[k]];
        out.push({
          name: h.names[k],
          kind: k,
          n: units_of(h)[k] || 0,
          where: h.name,
          id: h.id,
          honours: r?.honours || [],
          fights: r?.fights || 0,
          kills: Math.round(r?.kills || 0),
          since: r?.since ?? c.day,
          lost: false,
        });
      }
  for (const x of c.legend?.fallen || []) {
    const by = [...c.lords.values()].find((l) => l.marshal?.flags.includes(x.name));
    out.push({ ...x, kills: Math.round(x.kills), n: 0, id: '', lost: true, held: by ? by.marshal.name : '' });
  }
  return out;
}

// ---------------------------------------------------------------- heroes
export const living = (c) => [...c.heroes.values()].filter((h) => !h.dead);
export const hero_role = (h) => h?.role || FIG_ROLE[h?.id] || 'captain';
export function traits(c) {
  const all = Object.keys(TRAITS),
    a = pick(c, all),
    b = pick(
      c,
      all.filter((t) => t !== a && NOT_BOTH[a] !== t && NOT_BOTH[t] !== a),
    );
  return [a, b];
}
export function person_name(c, kingdom, sex, last) {
  const N = KINGDOMS[kingdom]?.names || KINGDOMS.crown.names,
    used = new Set([...c.heroes.values()].map((h) => h.name).concat([...c.lords.values()].map((l) => l.marshal?.name || '')));
  let s = '';
  for (let i = 0; i < 12; i++) {
    s = `${pick(c, N[sex])} ${pick(c, last)}`;
    if (!used.has(s)) break;
  }
  return s;
}
export const roles_now = (c) => Object.keys(HERO_ROLES).filter((r) => HERO_ROLES[r].age <= c.age_of('you'));
// o: { role, name, place, age, sex, traits, level, face, why }. null when there is no room. `why` is told.
export function hero_new(c, o = {}) {
  if (living(c).length >= FAME.heroes) return null;
  const role = HERO_ROLES[o.role] ? o.role : pick(c, roles_now(c)),
    sex = o.sex || (c.rnd() < 0.5 ? 'f' : 'm'),
    R = HERO_ROLES[role],
    h = {
      id: `${role}:${++legend(c).n}`,
      name: o.name || person_name(c, c.me, sex, BYNAMES),
      role,
      skill: R.name,
      help: R.help,
      level: o.level || (c.schools?.includes(role) ? 3 : 1),
      xp: 0,
      traits: o.traits || traits(c),
      hurt: 0,
      dead: false,
      army: 0,
      place: c.places.has(o.place) ? o.place : seat_id(c),
      sex,
      age: o.age || 20 + Math.floor(c.rnd() * 16),
      face: o.face || face(Math.floor(c.rnd() * 1e9)),
      record: { won: 0, lost: 0, saved: 0 },
    };
  c.heroes.set(h.id, h);
  if (o.why !== '') c.tell('hero', `${h.name}, ${R.name.toLowerCase()}, joins you${o.why ? ': ' + o.why : '.'}`, c.places.get(h.place)?.p, 'good');
  return h;
}
export const schools_of = (c) =>
  (c.schools || []).map((r) => ({ role: r, name: HERO_ROLES[r]?.name || r, words: 'New heroes of this kind start at level 3.' }));
// The world turns an age: one of them goes with you, an old master who learns no more. The others stay behind in stone and leave a school.
export function heroes_age(c, keep = '') {
  const L = living(c);
  if (!L.length) return;
  const one = L.find((h) => h.id === keep) || L.reduce((a, h) => (h.level > a.level ? h : a)),
    stone = L.filter((h) => h !== one);
  one.old = true;
  let left = null;
  for (const h of stone) {
    if (h.army && c.armies.get(h.army)) c.armies.get(h.army).hero = '';
    for (const q of c.places.values()) if (q.hero === h.id) q.hero = '';
    Object.assign(h, { dead: true, stone: true, army: 0, place: '' });
    legend(c).stone.push({ name: h.name, role: hero_role(h), level: h.level, day: c.day });
    if (!left || h.level > left.level) left = h;
  }
  if (left) {
    const role = hero_role(left);
    if (!(c.schools ||= []).includes(role)) c.schools.push(role);
    c.tell('hero', `An age ends. ${one.name} goes on with you. ${left.name} leaves a school behind, and new heroes will learn there.`, null, 'good');
    hero_new(c, { role, why: `the first from the school of ${left.name}.` });
  }
}
// What a leader brings into a battle: the figure he is shown as, and who he is.
const card = (h) => ({
  id: hero_fig(h.id),
  who: h.id,
  name: h.name,
  level: h.level || 1,
  role: hero_role(h),
  traits: h.traits || [],
  call: h.traits?.includes('bold') ? 1 : 0,
});
export const hero_card = card;
// From campaign.js after a fight, full game only.
export function hero_after(c, h, fate, won, f) {
  const R = (h.record ||= { won: 0, lost: 0, saved: 0 });
  R[won ? 'won' : 'lost']++;
  if (fate !== 'dead') return;
  (f.fell ||= []).push(h.name); // whoever leads them remembers it
  const at = spot(c, f);
  deed(c, `${h.name} fell at ${at}.`);
  const led = R.won + R.lost,
    text = `${h.name} is dead. ${led > 1 ? `${n_many(led, 'fight')}, ${R.won} of them won. ` : ''}The last was at ${at}.`,
    asked = hero_scene(c, h, text, f.p);
  if (asked) c.tell('hero', text, f.p, 'bad', 0);
  else great(c, 'mourn', text, f.p, 'bad', { who: h.id });
}

// ---------------------------------------------------------------- marshals
const base_skill = (c) => ({ easy: 3, normal: 5, hard: 7 })[c.level] || 5;
export function marshal_new(c, id, o = {}) {
  const l = c.lords.get(id),
    K = KINGDOMS[id];
  if (!l || !K) return null;
  const sex = c.rnd() < 0.4 ? 'f' : 'm',
    taken = [...c.lords.values()].map((x) => x.marshal?.name.split(' ').at(-1)),
    last = o.kin ? [o.kin.split(' ').at(-1)] : DARK.filter((n) => !taken.includes(n)),
    seed = Math.floor(c.rnd() * 1e6);
  l.marshal = {
    id: 'm:' + id,
    name: person_name(c, id, sex, last),
    sex,
    age: 28 + Math.floor(c.rnd() * 26),
    seed, // the picture: person_of(id, { era, marshal: seed }) of ui/faces.js
    role: STYLE_ROLE[K.style?.from] || 'captain',
    traits: traits(c),
    level: 2 + Math.floor(c.rnd() * 2) + (c.age_of(id) > 3 ? 1 : 0),
    skill: base_skill(c),
    strat: '',
    state: 'free',
    army: 0,
    place: '',
    moved: 0,
    back: 0,
    hate: o.hate || 0,
    escapes: 0,
    won: 0,
    lost: 0,
    slew: [],
    flags: [],
    marks: [],
    met: 0,
    kin: o.kin || '',
  };
  return l.marshal;
}
const grudge = (m) => m.hate + m.slew.length * 2 + m.flags.length * 1.5 + m.escapes + m.won;
// A king who has sworn to see you fall leads his armies himself: then lord.marshal is he (marshal.king = 1, no seed: his own face).
// What becomes of him is told and decided in power/nemesis.js: { rival, fled, caught, fell, back }. var: it may come while this file is still being loaded
var him;
export function rival_is(fns) {
  him = fns;
}
// Your one enemy. The nemesis if there is one, else the marshal who has done most to you, or to whom you have: { lord, king, ...marshal, grudge, line }.
// self: he is the king himself. null = nobody yet. Changes nothing.
export function rival_of(c) {
  const n = him?.rival(c);
  if (n) return n;
  let best = null;
  for (const l of c.lords.values())
    if (l.marshal && l.marshal.met && grudge(l.marshal) > 0 && (!best || grudge(l.marshal) > best.grudge))
      best = { lord: l.id, king: l.name, ...l.marshal, grudge: grudge(l.marshal), line: rival_line(l.marshal) };
  return best;
}
function rival_line(m) {
  const L = [];
  if (m.slew.length) L.push(`Killed ${m.slew.join(' and ')}.`);
  if (m.flags.length) L.push(`Holds the flag of the ${m.flags.join(' and the ')}.`);
  if (m.won) L.push(m.won === 1 ? 'Beat you once.' : `Beat you ${m.won} times.`);
  if (m.escapes) L.push(m.escapes === 1 ? 'Got away from you once.' : `Got away from you ${m.escapes} times.`);
  if (m.marks.length) L.push(`You know them by ${m.marks.join(' and ')}.`);
  if (m.strat && m.met > 1) L.push(`Likes to fight like this: ${STRATS[m.strat].name}.`);
  return L.join(' ');
}
// The leaders come onto the field: called once by far.js when a fight is set up, before the plans are made.
export function leaders_in(c, f, sides) {
  f.lead = ['', ''];
  sides.forEach((s, x) => {
    // the heroes of armies on this side; two who look the same cannot stand in one fight, so only one of them does
    for (const k in s.units) if (k.startsWith('hero_')) delete s.units[k];
    const id = typeof s.hero === 'string' ? s.hero : s.hero?.id,
      H = f.a[x].map((a) => c.heroes.get(c.armies.get(a)?.hero)).filter((h) => h && !h.dead),
      first = c.heroes.get(id) || H[0],
      m = marshal_at(c, f, x);
    if (first) s.hero = card(first);
    for (const h of H) if (h !== first && hero_fig(h.id) !== hero_fig(first.id)) s.units['hero_' + hero_fig(h.id)] = 1;
    if (first) f.lead[x] = first.id;
    if (!m) return;
    f.lead[x] = m.id;
    s.hero = { ...card(m), call: m.hate >= 2 || m.traits.includes('bold') ? 1 : 0 };
    if (m.strat) s.strat = m.strat;
    if (f.owner[1 - x] !== 'you') return;
    m.met++;
    const more = { me: m.name, place: spot(c, f), n: m.escapes, hero: m.slew.at(-1), unit: m.flags.at(-1) },
      key =
        m.kin && m.met === 1
          ? 'kin'
          : m.met === 1
            ? 'meet'
            : m.flags.length && m.met % 2
              ? 'flag'
              : m.slew.length
                ? 'hero'
                : m.escapes
                  ? 'again'
                  : 'meet';
    if (key === 'kin') more.hero = m.kin;
    c.tell('rival', `${m.name} leads them. "${say(c, key, more)}"`, f.p, 'warn');
  });
}
// How likely a beaten marshal gets away: only through a gap. b = the battle, win = the side that won.
export function gap(c, f, m, win, riders, b = null) {
  const pl = c.places.get(f.place);
  if (f.kind === 'storm' && win === 1) return Math.max(0, escape_chance(c, pl) - (m.king ? 0 : FAME.again * m.escapes)); // his returns are in it already
  const held = b?.choices?.some((x) => x.id === 'chase' && x.side === win && x.a === 1);
  if (riders >= FAME.riders && !c.night && !held) return 0;
  return clamp(FAME.escape - FAME.again * m.escapes, 0, 1);
}
const free_marshal = (m) => Object.assign(m, { army: 0, place: '' });
function marshal_lost(c, f, l, m, state, win, riders, b) {
  m.lost++;
  const at = spot(c, f);
  // what he took from you comes home
  if (f.owner[win] === 'you')
    for (const name of m.flags.splice(0)) {
      const h = seat(c);
      h.joy = Math.min(16, (h.joy || 0) + 4);
      h.joy_why = 'A flag came home';
      c.tell('rival', `The flag of the ${name} is yours again. It hangs in your hall.`, f.p, 'good');
      deed(c, `The flag of the ${name} came home from ${at}.`);
      f.flag = name;
    }
  if (state === 'dead') {
    if (m.slew.length) great(c, 'avenged', `${m.name} is dead, at ${at}. ${m.slew.at(-1)} is avenged.`, f.p, 'good', { lord: l.id });
    else c.tell('rival', `${m.name} is dead, at ${at}.`, f.p, 'good');
    deed(c, `${m.name} fell at ${at}.`);
    heir_of(c, l, m);
    return;
  }
  if (c.rnd() < gap(c, f, m, win, riders, b)) {
    m.escapes++;
    m.hate = Math.min(FAME.grudge, m.hate + 2);
    m.state = 'away';
    m.back = c.t + DAY * (FAME.away[0] + c.rnd() * (FAME.away[1] - FAME.away[0]));
    free_marshal(m);
    if (m.king) return him.fled(c, l, m, f);
    c.tell('rival', `${m.name} got away through a gap. "${say(c, 'fled')}"`, f.p, 'warn');
    return;
  }
  free_marshal(m);
  m.state = 'caught';
  if (m.king) return him.caught(c, l, m, f);
  m.back = c.t + DAY * 6; // if nothing is decided until then, his people get him out
  c.tell('rival', `${m.name} is your prisoner.`, f.p, 'good');
  deed(c, `${m.name} was taken at ${at}.`);
  ask_marshal(c, l, m);
}
// He is dead: one of his own blood takes his place, and has a reason.
function heir_of(c, l, m) {
  if (m.king) return him.fell(c, l, m);
  const x = marshal_new(c, l.id, { kin: m.name, hate: 3 });
  if (!x) return;
  x.state = 'away';
  x.back = c.t + DAY * 3;
}
const price_of_him = (c, m) => Math.round((60 + 40 * m.level) * cost_of_age(c.age_of('you')));
// There is peace and his marshal still sits in your prison: he does not vanish, you are asked what becomes of him
house.captive = (c, id) => {
  const l = c.lords.get(id),
    m = l?.marshal;
  if (!m || m.state !== 'caught' || m.king) return;
  c.tell('rival', `There is peace with ${l.name}, and ${m.name} is still your prisoner. Sell, free, keep or worse: it is for you to say.`, null, 'good', 2);
  m.back = Math.max(m.back, c.t + DAY * 3);
  if (![...c.asks, ...(c.play?.wait || [])].some((q) => q.kind === 'marshal' && q.lord === id)) ask_marshal(c, l, m);
};
function ask_marshal(c, l, m) {
  const gold = price_of_him(c, m);
  m.asked = ask_player(c, {
    kind: 'marshal',
    lord: l.id,
    size: 3,
    ttl: DAY * 2,
    x: { name: m.name },
    never: true,
    text: `${m.name} stands before you in chains. "${say(c, 'caught')}"`,
    options: [
      { id: 'ransom', text: 'Sell', help: `${l.name} pays ${gold} gold. You will meet again.`, say: '' },
      { id: 'free', text: 'Let go', help: 'No more grudge, and their king thinks better of you.', say: '' },
      { id: 'kill', text: 'Execute', help: 'Never comes back. The family will, and their king will not forgive it.', say: '' },
      { id: 'keep', text: 'Lock up', help: 'Their armies have nobody to lead them for six days.', say: '' },
    ],
  });
}
add_ask('marshal', {
  answer(c, q, o) {
    const l = c.lords.get(q.lord),
      m = l?.marshal;
    if (!m || m.state !== 'caught' || m.name !== q.x.name) return;
    if (o.id === 'keep') return;
    if (o.id === 'kill') {
      feel_add2(c, 'you', l.id, 'marshal', `You put ${m.name} to death`, -25);
      deed(c, `${m.name} was put to death.`);
      heir_of(c, l, m);
      return;
    }
    m.state = 'away';
    m.back = c.t + DAY * 2;
    if (o.id === 'ransom') {
      seat(c).store.gold += price_of_him(c, m);
      m.hate = Math.min(FAME.grudge, m.hate + 1);
    } else {
      m.hate = 0;
      feel_add2(c, 'you', l.id, 'marshal', `You let ${m.name} go`, 12);
    }
  },
  gone: (c, q) => c.lords.get(q.lord)?.marshal?.state !== 'caught',
});
// The strategy he comes back with: one that beats what you did last.
function new_way(c, l, m) {
  const mine = l.saw?.strat,
    age = c.age_of(l.id),
    L = Object.keys(STRATS).filter((s) => s !== m.strat && strat_ok(s, age, 'field'));
  const good = L.filter((s) => mine && STRATS[s].beats.includes(mine));
  m.strat = pick(c, good.length ? good : L) || '';
}
// Where he goes: to an army of his king that comes for you, to a place you lie before while there is still a way in, else to his king.
function marshal_go(c, l, m) {
  const A = m.army && c.armies.get(m.army);
  if (A && (A.fight || (A.owner === l.id && c.t < m.moved + FAME.move))) return;
  if (m.army && (!A || A.owner !== l.id)) m.army = 0;
  if (m.place && c.places.get(m.place)?.owner !== l.id) m.place = '';
  const under = m.place && c.places.get(m.place).siege;
  if (under && under.ring >= SIEGE.shut) return; // he is shut in with them
  if (c.t < m.moved + FAME.move && (m.army || m.place)) return;
  let best = null,
    top = 0;
  for (const a of c.armies.values()) {
    if (a.owner !== l.id || a.fight || count(a.units) < 8) continue;
    const to = c.places.get(a.order?.place),
      v = strength_of(a.units) * (to?.owner === 'you' ? 4 : 1);
    if (v > top) {
      top = v;
      best = a;
    }
  }
  let home = null;
  for (const q of c.places.values())
    if (q.owner === l.id && q.siege?.by === 'you' && q.siege.ring < 0.5 && !(best && top > 4 * strength_of(q.garrison))) home = q;
  if (!best && !home) for (const q of c.places.values()) if (q.owner === l.id && (!home || (q.level || 0) > (home.level || 0))) home = q;
  const army = home ? 0 : best?.id || 0,
    place = home?.id || '';
  if (army === m.army && place === m.place) return;
  Object.assign(m, { army, place, moved: c.t });
}

// ---------------------------------------------------------------- after a fight
// One call of campaign.js, when ranks are given and before anybody goes home. list = who fought, had = how many they were.
export function fame_fight(c, f, r, win, dead, was, list, had) {
  if (!c.full) return;
  const s = f.owner.indexOf('you'),
    b = f.battle || null,
    at = spot(c, f);
  if (s >= 0) {
    const won = win === s,
      foe = f.owner[1 - s],
      king = c.lords.get(foe),
      m = marshal_at(c, f, 1 - s),
      mine = Math.max(1, strength_of(was[s])),
      out = strength_of(was[1 - s]) / mine,
      kept = 1 - dead[s] / Math.max(1, count(was[s])),
      broke = dead[1 - s] / Math.max(1, count(was[1 - s]));
    let first = null;
    list[s].forEach((h, i) => {
      const names = { ...h.names };
      for (const k in h.fame || {}) names[k] ??= h.fame[k].name; // war.js has crossed out those of whom nobody is left
      const known = new Set(Object.values(h.fame || {}).map((x) => x.name));
      for (const k in names) {
        const n = units_of(h)[k] || 0,
          old = had[s][i][k] || 0,
          rec = Object.values(h.fame || {}).find((x) => x.name === names[k]) || record(c, names[k], k, h);
        if (!old) continue;
        rec.fights++;
        rec.kills += (dead[1 - s] * old * (POWER[k] ?? 1)) / mine;
        if (n < FAME.least) {
          unit_lost(c, h, k, rec, f, m?.id || foe);
          if (m && !won) {
            m.flags.push(rec.name);
            c.tell('rival', `${m.name} has taken the flag of the ${rec.name}.`, f.p, 'bad');
          }
          continue;
        }
        const own = n / old;
        let text = '';
        if (won && f.kind === 'storm') text = s === 1 ? `Took ${at}` : `Held ${at}`;
        else if (won && m) text = `Beat ${m.name}`;
        else if (won && broke > 0.7 && king) text = `Broke the men of ${king.name}`;
        else if (!won && own > kept + 0.25 && own > 0.5) text = `The last to leave ${at}`;
        if (won && out > 1.5) text = `Won against more at ${at}`;
        if (f.flag) text = `Brought home the flag of the ${f.flag}`;
        (h.fame ||= {})[k] = rec;
        (h.names ||= {})[k] = rec.name;
        if (text && honour(c, rec, text, at) && known.has(rec.name) && !first) first = [rec, text];
        if (!known.has(rec.name)) {
          deed(c, `The ${rec.name} got their name at ${at}.`);
          if (c.rnd() < FAME.chance) {
            const roles = roles_now(c).filter((x) => HERO_ROLES[x].of.includes(role_of(k)));
            hero_offer(c, { role: roles.length ? pick(c, roles) : '', place: h.kind ? h.id : seat_id(c), unit: rec.name });
          }
        }
      }
      tidy(c, h);
    });
    if (first) c.tell('rank', `The ${first[0].name} have a new line on their flag: ${first[1]}.`, f.p, 'good', 1);
    if (won)
      for (const x of list[s])
        if (c.heroes.get(x.hero)) (c.heroes.get(x.hero).record ||= { won: 0, lost: 0, saved: 0 }).saved += dead[1 - s] > dead[s] ? 1 : 0;
  }
  for (const d of b?.duels || []) {
    if (s < 0) break;
    const [us, them] = [d.names[s], d.names[1 - s]];
    if (d.win < 0)
      c.tell(
        'duel',
        d.no === s ? `${us} would not fight ${them}. They have seen it.` : `${them} would not fight ${us}.`,
        f.p,
        d.no === s ? 'bad' : 'good',
        1,
      );
    else {
      c.tell('duel', `${d.names[d.win]} beat ${d.names[1 - d.win]} in a duel${d.dead ? ', to the death' : ''}.`, f.p, d.win === s ? 'good' : 'bad');
      deed(c, `${d.names[d.win]} beat ${d.names[1 - d.win]} in a duel at ${at}.`);
    }
  }
  for (const x of [0, 1]) {
    const m = marshal_at(c, f, x),
      l = c.lords.get(f.owner[x]);
    if (!m || (f.lead && f.lead[x] !== m.id)) continue; // he came too late for this one
    const h = b?.heroes?.[x]?.[hero_fig(m.id)],
      state = h && h.who === m.id ? h.state : 'well';
    if (x !== win) {
      if (f.owner[win] !== 'you') {
        // other people's quarrels cost him time, no more
        m.lost++;
        m.state = 'away';
        m.back = c.t + DAY * 2;
        free_marshal(m);
        continue;
      }
      const riders = list[win].reduce((n, q) => {
        const u = units_of(q);
        for (const k in u) if (['shock', 'raider'].includes(role_of(k))) n += u[k];
        return n;
      }, 0);
      marshal_lost(c, f, l, m, state, win, riders, b);
      continue;
    }
    if (state === 'dead') {
      c.tell('rival', `They won, but ${m.name} is dead.`, f.p, s >= 0 ? 'good' : '');
      heir_of(c, l, m);
      continue;
    }
    if (s < 0) continue;
    m.won++;
    m.skill = Math.min(10, m.skill + 0.5);
    m.level = Math.min(FAME.level, m.level + (m.won % 2 ? 0 : 1));
    for (const name of f.fell || []) if (!m.slew.includes(name)) m.slew.push(name);
    c.tell('rival', `${m.name}: "${say(c, 'won')}"`, f.p, 'bad', 1);
  }
}

// ---------------------------------------------------------------- now and then
export function fame_step(c) {
  if (!c.full) return;
  const L = legend(c),
    seen = new Set();
  for (const h of holders(c)) {
    if (h.owner === 'you') {
      if (Object.keys(h.names || {}).length || Object.keys(h.fame || {}).length || h.fame_two) {
        tidy(c, h);
        for (const k in h.names) seen.add(h.names[k]);
      }
    } else if (h.fame && Object.keys(h.fame).length) h.fame = {};
  }
  for (const name in L.units)
    if (!seen.has(name)) {
      const r = L.units[name];
      delete L.units[name];
      L.fallen.push({ ...r, where: '', day: c.day, by: '' });
      if (L.fallen.length > FAME.fallen) L.fallen.shift();
      c.tell('unitlost', `The ${name} are disbanded. Their flag goes to your hall.`, null, '', 1);
    }
  if (c.day > (L.day ?? c.day)) {
    const D = L.deeds.find((d) => c.day > d.day && (c.day - d.day) % YEAR === 0);
    if (D) {
      const y = (c.day - D.day) / YEAR;
      c.tell('tale', `${y === 1 ? 'A year' : y + ' years'} ago today: ${D.text}`, null, '', 1);
    }
  }
  L.day = c.day;
  for (const l of c.lords.values()) {
    if (!l.alive) continue;
    const m = l.marshal || marshal_new(c, l.id);
    if (!m) continue;
    if (m.state === 'caught' && m.asked === 0 && !m.king && c.t < m.back) ask_marshal(c, l, m); // no letter had room when he was taken
    if (m.state !== 'free' && c.t >= m.back) {
      if (m.state === 'caught') {
        m.hate = Math.min(FAME.grudge, m.hate + 1);
        c.tell('rival', `${m.name} escaped from your prison.`, null, 'bad');
      } else if ((m.met && m.lost) || m.king) {
        const mark = MARKS[((m.seed || 0) + m.escapes) % MARKS.length];
        if (m.escapes && !m.marks.includes(mark) && m.marks.length < 3) m.marks.push(mark);
        m.skill = Math.min(10, m.skill + 0.5);
        m.level = Math.min(FAME.level, m.level + 1);
        if (m.king) him.back(c, l, m);
        else c.tell('rival', `${m.name} is back in the service of ${l.name}${m.marks.length ? `, with ${m.marks.at(-1)}` : ''}.`, null, 'warn');
      } else if (m.kin) c.tell('rival', `${m.name} leads the armies of ${l.name} now, and has a grave to think of.`, null, 'warn');
      m.state = 'free';
      new_way(c, l, m);
    }
    if (m.state === 'free') marshal_go(c, l, m);
  }
}
turn_is({ heroes_age, marshal_new }); // power/turn.js cannot import this module: loading order
on_slot('fame_step', fame_step);
export const FAME_ops = {};
