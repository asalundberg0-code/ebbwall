// How loud a piece of news is, and that nothing is said twice. docs/FULL.md 8.2, docs/full/play.md 6.1.
//   w     0 only in the News tab, 1 a line that goes by, 2 a line that stays, 3 a big moment that stops the clock
//   good, bad   the same for news marked good or bad for you, where that makes a difference
//   cat   mine, wars, kings, learning (the filter of the News tab)
//   must  it is shown at once however much was said: an attack on you, a fight of yours, hunger. All others are paced on your clock (feed.js)
//   stop  which stop of play.md 6.4 a line with w 3 is      grp  lines of one group within 20 seconds become one
import { Defs } from './defs.js';
import { on_event } from './slots.js';
import { rel } from './power/relations.js';

const DAY = Defs.CITY.day,
  KEEP = 120;

// var: other files may bring their rows while this one is still being loaded
export var NEWS = NEWS || {};
var veil; // the hidden map (fog.js) puts its question here, maybe before this file is read to its end
export function set_veil(f) {
  veil = f;
}
export function add_news(rows) {
  NEWS ||= {};
  for (const e in rows) NEWS[e] = { w: 1, cat: 'mine', ...NEWS[e], ...rows[e] };
}
export const weight_of = (e, kind = '') => {
  const r = NEWS[e];
  return r ? (r[kind] ?? r.w) : 1;
};

const M = (w, more = {}) => ({ w, cat: 'mine', ...more }),
  W = (w, more = {}) => ({ w, cat: 'wars', ...more }),
  K = (w, more = {}) => ({ w, cat: 'kings', ...more }),
  L = (w, more = {}) => ({ w, cat: 'learning', ...more });
add_news({
  ask: M(0), // it stands in the Now strip, that is enough
  goal: M(1),
  coin: M(0),
  small: M(0),
  tale: M(1),
  build: M(1, { good: 0, grp: 'build' }),
  upgraded: M(1, { grp: 'build' }),
  raise: M(1, { grp: 'raise' }),
  army: M(0, { bad: 2 }), // the echo of an order of yours; bad: they fall back
  arrive: M(1, { grp: 'army' }),
  cart: M(0, { warn: 1 }),
  find: M(1),
  gear: M(0),
  rule: M(0, { ask: 2 }),
  hold: M(0),
  feast: M(1),
  people: M(0),
  family: M(1),
  birth: M(1),
  wedding: M(1),
  ill: M(1),
  death: M(1),
  hero: M(1, { bad: 2 }),
  rank: M(1),
  council: M(0, { warn: 1, bad: 1 }),
  season: M(1, { grp: 'season' }),
  snow: M(1, { grp: 'season' }),
  harvest: M(1, { grp: 'season' }),
  ice: M(1),
  games: M(1),
  leave: M(2),
  starve: M(2, { must: 1 }),
  warn: M(2),
  supply: M(1, { warn: 2, must: 1 }),
  robbed: M(2, { good: 1 }),
  revolt: M(2, { must: 1 }),
  flipped: M(3, { stop: 'lost', must: 1 }),
  trophy: M(2),
  power: M(2),
  dead: M(3, { stop: 'dead' }),
  heir: M(1),
  exile: M(3, { stop: 'end' }),
  fight: W(1, { grp: 'fight' }),
  won: W(1),
  lost: W(3, { stop: 'lost', must: 1 }), // a place of yours
  beaten: W(2, { must: 1 }), // a fight of yours
  siege: W(1, { warn: 2, bad: 2, must: 1 }),
  shoot: W(0),
  raid: W(2, { good: 1, '': 0, must: 1 }),
  taken: W(1, { good: 2, bad: 3, stop: 'lost', grp: 'taken', must: 1 }), // by you; from you; between others
  terms: W(1),
  prisoners: W(1),
  attack: W(3, { stop: 'attack', must: 1 }),
  war: W(1, { bad: 3, stop: 'war', must: 1 }), // on you; between others
  peace: W(1),
  nuke: W(3, { stop: 'nuke', must: 1 }),
  league: K(1, { warn: 3, stop: 'war' }),
  meet: K(3, { stop: 'meet' }),
  betray: K(1, { bad: 3, stop: 'betray' }), // you; one of the others
  fell: K(3, { stop: 'fell' }),
  yield: K(3, { stop: 'yield' }),
  gift: K(1),
  deal: K(1),
  lords: K(1),
  spy: K(1, { bad: 2 }),
  age: K(2, { stop: 'age' }),
  invent: L(2, { must: 2 }), // your own scholars have finished: a box, it says what you can do now
  learn: L(0),
  wonder: M(1, { bad: 2 }),
  wonder_done: M(2, { must: 2 }), // 2: good news too
});

// ---------------------------------------------------------------- what must reach the player (docs/full/play.md 6.7)
// Whatever changes what you should do now is never in the News tab only. Each row: e, kind (and w where the teller gives it) = how it is told;
// stop = its card (ui/play/stop.js; one that is kept waits for free hands and for room in the hour, 'now' ones are a red line at once);
// box = a box at the right that waits for its place as long as it takes and then stays a minute (feed.js must);
// next = its line on top (next.js), which stands for as long as the thing is true. test/moments.mjs reach goes through this table.
export const REACH = {
  great: { what: 'The great war of the age is announced, with its day', e: 'war', kind: 'bad', w: 3, stop: 'great', next: 'great_line' },
  war: { what: 'A king declares war on you', e: 'war', kind: 'bad', stop: 'war', next: '' },
  league: { what: 'Kings swear together against you', e: 'league', kind: 'warn', stop: 'league', next: 'league_line' },
  march: { what: 'The league has marched', e: 'league', kind: 'bad', w: 3, stop: 'league', next: 'march_line' },
  gather: { what: 'A king gathers men against you and the camp is seen', e: 'lords', kind: 'warn', w: 2, stop: '', next: 'gather_line' },
  relief: { what: 'Help comes for a place you besiege', e: 'siege', kind: 'warn', stop: '', next: 'relief_line' },
  attack: { what: 'An army you can see comes for a place of yours', e: 'attack', kind: 'bad', stop: 'attack', next: 'threat_line' },
  landed: { what: 'Enemies you can see stand in your land', e: '', kind: '', stop: '', next: 'land_line' },
  lost: { what: 'A place of yours falls', e: 'lost', kind: 'bad', stop: 'lost', next: '' },
  flipped: { what: 'A place of yours breaks away', e: 'flipped', kind: 'bad', stop: 'lost', next: '' },
  first: { what: 'A key invention that opens new units or the huge project', e: 'first', kind: 'good', w: 3, stop: 'first', next: 'project_line' },
  seat: { what: "A king's seat or capital falls to you", e: 'taken', kind: 'good', w: 3, stop: 'seat', next: '' },
  captive: { what: 'A king who has sworn against you is your prisoner', e: '', kind: '', stop: 'captive', next: '' },
  won: { what: 'The great war is won', e: 'peace', kind: 'good', w: 3, stop: 'won', next: '' },
  lostwar: { what: 'The great war is lost', e: 'peace', kind: 'bad', w: 3, stop: 'lostwar', next: '' },
  battle: { what: 'A battle of the great war is over', e: 'war', kind: 'good', w: 2, stop: '', next: '', box: 1 },
  project: { what: 'Your great project is finished', e: 'wonder_done', kind: 'good', stop: '', next: 'gate_line', box: 1 },
  kingdom: { what: 'A kingdom you know is gone', e: 'fell', kind: '', stop: 'fell', next: '' },
  unit: { what: 'A unit of yours with a name is gone', e: 'unitlost', kind: 'bad', stop: '', next: '', box: 1 },
  dead: { what: 'Your ruler dies', e: 'dead', kind: 'bad', stop: 'dead', next: '' },
  nuke: { what: 'The great bomb is in the air', e: 'nuke', kind: 'bad', stop: 'nuke', next: '' },
};

// What was shown within the last hour of play: c.play.said = { mark of the words: when }
const mark = (s) => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  },
  span = (c) => 3600 * (c.play?.beat?.tempo || 1),
  said = (c, text) => c.t - (c.play?.said?.[mark(text)] ?? -1e9) < span(c);
// The first of these wordings that was not shown within the hour, else the last one. Only looks.
export const new_words = (c, list) => list.find((text) => !said(c, text)) ?? list.at(-1);
function note(c, text) {
  const S = (c.play.said ||= {});
  S[mark(text)] = Math.round(c.t);
  const K = Object.keys(S);
  if (K.length > 400) for (const k of K) if (c.t - S[k] >= span(c) || k === K[0]) delete S[k];
}

// campaign.js asks for every line before it is written down. false = the same words were said within a day.
// A big moment always gets through: a second army before your gate is no repetition.
export function heard(c, o) {
  if (veil && !veil(c, o)) return false; // nothing about places nobody of yours has seen
  const L = c.play?.log || [];
  if (o.e === 'ask' && c.play) note(c, o.text); // a letter stands in the strip
  if (o.w < 1) return true; // only the News tab has these, and no save
  // a small line with the same words within the hour is for the News tab only
  if (o.w < 2 && said(c, o.text)) {
    o.w = 0;
    return true;
  }
  if (o.w < 3) for (let i = L.length - 1; i >= 0 && c.t - L[i].t < DAY; i--) if (L[i].text === o.text) return false;
  if (c.play) note(c, o.text);
  L.push({ t: Math.round(o.t), e: o.e, text: o.text, p: o.p, w: o.w, cat: NEWS[o.e]?.cat || 'mine', ...(o.go !== undefined && { go: o.go }) });
  // in a big realm your own small lines would push all others out: they go first
  while (L.length > KEEP) {
    const own = L.reduce((n, l) => n + (l.cat === 'mine'), 0) > KEEP / 2;
    L.splice(own ? L.findIndex((l) => l.cat === 'mine') : 0, 1);
  }
  return true;
}

// ---------------------------------------------------------------- the world far away
// The news come last of all who hear an event. Whoever has better words says them before; then this is silent.
const FAR = {
  war: ['war', (a, b) => `${a} and ${b} are at war.`],
  peace: ['peace', (a, b) => `${a} and ${b} have made peace.`],
  yielded: ['peace', (a, b) => `${a} kneels before ${b}.`],
  fallen: ['fell', (a) => `The kingdom of ${a} is no more.`],
  age: ['age', (a) => `A new age has begun in the land of ${a}.`],
  project_done: ['wonder', (a) => `${a} has finished a huge project.`],
  ruler_dead: ['lords', (a) => `${a} is dead. An heir takes the throne.`],
};
on_event('news', (c, e) => {
  const F = FAR[e.kind];
  if (!F || !c.lords.has(e.by) || e.to === 'you') return; // what touches you is told by whoever knows more about it
  const [name, say] = F;
  for (let i = c.news.length - 1; i >= 0 && c.news[i].t === c.t; i--) if (c.news[i].e === name) return;
  const met = [e.by, e.to].every((id) => !c.lords.has(id) || rel(c, 'you', id).met),
    text = say(c.who(e.by), c.lords.has(e.to) ? c.who(e.to) : 'the others');
  if (!met) return c.tell(name, 'Traders say there is news from far away, but they do not know the names.', null, '', 0);
  const first = e.kind === 'age' && c.age < (e.n || 0) && ![...c.lords.values()].some((l) => l.id !== e.by && (l.tech?.age || 1) >= e.n);
  c.tell(name, text, null, '', first ? 3 : undefined);
});
