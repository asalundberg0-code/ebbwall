// Your nemesis: one king who has sworn to see you fall. docs/full/power.md 9.
// Until he is named, stage 'rival' is the king who stole your crown (opening.js sends the event `raid` with x.stole). Then he is 'sworn' and leads his armies himself:
// he becomes the marshal of his kingdom (fame.js), so the ring round a castle, the duel, the escape and the new plan he brings are those of every marshal.
//   c.nemesis = { who, name, stage: 'none' | 'rival' | 'sworn' | 'exile' (no land left) | 'last' (in chains, you decide), since, hate 0..100, back: escapes, next: when he may act or return,
//                 loot: [what he holds], stole: the last of it, met: [{ t, what, place }], score: { king: { reason: points } }, host: the strength he had, seat, gone: [old enemies], after, end }
//   nemesis_view(c)   all a page shows of him, or null    ·   nemesis_card(c)   the big moment: he is named, or it is over
// What he does to you comes through the pace keeper (row `nemesis` of BEATS: once in 900 s, six in an age). Only his flight, his return and his end tell themselves.
import { n_many } from '../leaf.js';
import { Defs } from '../defs.js';
import { AGE_LEN, cost_of_age } from '../eras.js';
import { place } from '../atlas.js';
import { on_slot, on_event, power_event, show } from '../slots.js';
import { add_source, in_fight, words_for, words_used } from '../pace.js';
import { ask_player, add_ask } from '../decide.js';
import { add_news } from '../news.js';
import { hard } from '../difficulty.js';
import { seat } from '../seat.js';
import { count } from '../city.js';
import { sway } from '../people.js';
import { king, kin_face, face } from '../face.js';
import { great } from '../scenes.js';
import { fame_new, marshal_new, rival_is } from '../fame.js';
import { legend } from '../fame_words.js';
import { known_place } from '../fog.js';
import { harbour_open, SIEGE } from '../siege.js';
import { one, join_pool, chair_of } from '../council/members.js';
import { KINGDOMS, say_line } from './kingdoms.js';
import { levy, places_of, seat_of, strength } from './realms.js';
import { faith_add, feel_add2, meet, rel } from './relations.js';
import { at_war, over_of } from './wars.js';

add_news({ nemesis: { w: 2, cat: 'kings', bad: 3, stop: 'nemesis' } });
const DAY = Defs.CITY.day,
  FIRST = 2700,
  BAR = 40,
  AHEAD = 1.6,
  SURE = 1.75 * AGE_LEN, // by now there is one, whoever leads the list
  RETURNS = 3,
  AWAY = [2, 5], // days
  REST = 0.6 * AGE_LEN, // after one is gone
  TAUNT = 900,
  MET = 12,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  coin = (c) => cost_of_age(c.age_of('you')),
  lord = (c, id) => c.lords.get(id),
  is_open = (n) => n.stage === 'sworn' || n.stage === 'exile' || n.stage === 'last',
  fem = (l) => l?.leader?.sex === 'f',
  // {he} {him} {his} {He} in a text
  fit = (l, t, more = {}) => {
    const f = fem(l),
      W = {
        name: l.name,
        he: f ? 'she' : 'he',
        him: f ? 'her' : 'him',
        his: f ? 'her' : 'his',
        He: f ? 'She' : 'He',
        His: f ? 'Her' : 'His',
        ...more,
      };
    return t.replace(/\{(\w+)\}/g, (_, k) => W[k] ?? '');
  };

// ---------------------------------------------------------------- words
// one oath for each kingdom: what he says on the day he is named
const OATH = {
  horse: 'I have named my horse after you. I use the whip on her every morning.',
  stone: 'I have had your name cut into my floor. I walk on it every day.',
  sea: 'You are in my book now, dear. On the page I never close.',
  fen: 'I have told the marsh your name. It does not forget, and it is patient.',
  ember: 'I have cut your name into my table. I eat over it.',
  star: 'I have removed one star from my map. It was the one they named after you.',
  frost: 'I swore on the ice today. Only one of us will see it melt.',
  crown: 'We have had your portrait painted. We needed something to throw knives at.',
};
const TREASURE = {
  crown: 'the crown of your house',
  sword: "your grandfather's sword",
  book: 'the book of your house',
  bell: 'the silver bell of your hall',
  cup: 'the wedding cup of your house',
};
const THEFT = [
  '{name} has sent a flower seller to your hall. She asks three times where {what} hangs.',
  'Your cook found a rope behind the stove. It is just long enough for the window beside {what}.',
  'A man with a false beard measures the wall of your hall. He says he paints. He works for {name}.',
  'The dogs in your yard are fat and friendly today. Somebody from {name} has fed them, near {what}.',
  'A letter was found on the road: "Thursday, by the kitchen. Take only {what}. {name}"',
].map((say) => ({ say }));
const BRIBE = [
  '{who} lays a purse on your table. It came from {name}, with a note: "There is more."',
  '{name} has offered {who} a house with a view, for a small favor in the dark.',
  '{who} got a ring from {name} and does not know where to look.',
  'Somebody saw {who} at the mill with a rider of {name}. They talked for an hour.',
].map((say) => ({ say }));
const CLAIM = [
  '{name} has found an old paper. It says your chair belongs to {his} family, and your children to the kitchen.',
  '{name} has it read aloud in every market: your house has no right to rule, and never had.',
  'A play is on the road, paid for by {name}. The fool in it wears your clothes and your nose.',
  '{name} has written to the priests that your birth was entered in the book twice, and with two fathers.',
].map((say) => ({ say }));
const RAID = [
  '{name} writes: "I hear {place} is doing well. I shall come and see for myself."',
  '{name} writes: "You are proud of {place}. That is why I chose it."',
  '{name} sends you a box of ash. On the lid is written: {place}.',
  '{name} writes: "Tell the people of {place} to keep their shoes on tonight."',
  '{name} has drawn you a map. Only {place} is on it, and it is crossed out.',
].map((say) => ({ say }));
const FLED = [
  'You left the door open. I took it as an invitation.',
  'Look at my back. You will not see it often.',
  'Keep the place. I am keeping the grudge.',
  'So close! Think of it when you cannot sleep.',
];
const BACK = [
  'Did you light a candle for me? Blow it out.',
  'I was cold, I was hungry, and I thought of you.',
  'You should have looked in every barn. I was in the third.',
  'They told you I was finished. They told me too.',
];
const TAUNTS = [
  'I hope the smoke did not get into your curtains.',
  'Send more next time. My men are getting fat.',
  'I shall tell this one at supper, slowly.',
  'You fight like somebody who has read about it.',
  'Was that your best? Say yes. It would make me so happy.',
  'I have kept you a place in my cellar. It has a window.',
];
const next = (n, key, L, seed) => {
  const S = (n.said ||= {}),
    i = (S[key] = (S[key] || 0) + 1) - 1;
  return L[(i + seed) % L.length];
};

// ---------------------------------------------------------------- what lies between you
const note = (c, n, what, place = '') => {
  n.met.push({ t: Math.round(c.t), what, place: c.places.get(place)?.name || '' });
  if (n.met.length > MET) n.met.splice(1, 1); // how it began is never forgotten
};
// one reason more. Before he is named every king has his own list, afterwards only his counts
function add(c, id, text, pts, cap = 40) {
  const n = c.nemesis;
  if (!lord(c, id)) return;
  if (is_open(n)) {
    if (id === n.who) n.hate = clamp(n.hate + pts, 0, 100);
    return;
  }
  const S = ((n.score ||= {})[id] ||= {});
  S[text] = Math.min(cap, (S[text] || 0) + pts);
}
const CROWN = 'The stolen crown';
export function rows_of(c, id) {
  const S = c.nemesis.score?.[id] || {},
    r = rel(c, id, 'you'),
    L = Object.keys(S).map((text) => ({ text, n: S[text] })),
    put = (text, n) => n >= 1 && L.push({ text, n });
  put('Words you exchanged', -(r.rows?.crown?.n || 0) / 2);
  put('Cannot stand you', -Math.min(0, r.feel || 0) / 5);
  return L.sort((a, b) => b.n - a.n);
}
const sum = (L) => L.reduce((n, r) => n + r.n, 0);
const may_be = (c, l) =>
  l.alive && !over_of(c, l.id) && rel(c, 'you', l.id).met && !c.nemesis.gone?.includes(l.name) && l.marshal?.state !== 'caught';

function choose(c) {
  const n = c.nemesis;
  if (c.t < Math.max(FIRST, n.after || 0) || c.play?.open?.on || c.play?.exile || in_fight(c)) return;
  const L = [...c.lords.values()]
    .filter((l) => may_be(c, l))
    .map((l) => ({ l, n: sum(rows_of(c, l.id)) }))
    .sort((a, b) => b.n - a.n || (a.l.id < b.l.id ? -1 : 1));
  if (!L.length) return;
  const from = Math.max(FIRST, n.after || 0), // the longer it stays quiet, the less it takes
    late = clamp((c.t - from) / (Math.max(SURE, from + REST) - from), 0, 1),
    two = L[1]?.n || 0;
  if (L[0].n >= BAR * (1 - late) && L[0].n >= two * (AHEAD - (AHEAD - 1) * late)) name(c, L[0].l);
}
// The great war of an age (great.js) needs an enemy with a name: is there none yet, it is the king who begins it
export function swear(c, id) {
  const n = c.nemesis,
    l = lord(c, id);
  if (n && l && !is_open(n) && c.t >= (n.after || 0) && may_be(c, l)) name(c, l);
}
function name(c, l) {
  const n = c.nemesis,
    why = rows_of(c, l.id);
  if (n.who !== l.id) {
    Object.assign(n, { met: [], loot: [], stole: '' });
  }
  Object.assign(n, {
    who: l.id,
    name: l.name,
    stage: 'sworn',
    since: c.t,
    hate: clamp(Math.round(sum(why)), BAR, 100),
    back: 0,
    next: c.t + 300,
    score: {},
  });
  n.why = why.slice(0, 3).map((r) => ({ text: r.text, n: Math.round(r.n) }));
  n.host = strength(c, l.id);
  n.seat = l.seat;
  n.end = null;
  note(c, n, 'named');
  lead_himself(c, l);
  feel_add2(c, l.id, 'you', 'nemesis', 'Has sworn to see you fall', -25);
  c.tell('nemesis', `${l.name} has sworn to see you fall. "${OATH[l.id]}"`, null, 'bad');
}
// The king takes his armies from his marshal. What the old one held of yours hangs in the king's hall now.
function lead_himself(c, l) {
  const old = l.marshal || marshal_new(c, l.id),
    m = marshal_new(c, l.id);
  Object.assign(m, {
    king: 1,
    name: l.name,
    sex: l.leader.sex,
    traits: [KINGDOMS[l.id].n.courage >= 0.5 ? 'bold' : 'patient', 'sworn'],
    level: Math.max(m.level, old.level),
    skill: Math.max(m.skill, old.skill),
    hate: 3,
    flags: [...old.flags],
    army: old.army,
    place: old.place,
    moved: old.moved,
    // away: he stays away until his time, and comes back the usual way
    ...(old.state === 'away' && { state: old.state, back: old.back, strat: old.strat }),
  });
  delete m.seed; // his own face, not that of a soldier
  delete m.age;
  return m;
}

// ---------------------------------------------------------------- he gets away, and comes back
const WHY_GAP = (c, m, f) => {
  const pl = c.places.get(f.place),
    s = pl?.siege;
  if (f.kind === 'storm' && f.owner[1] === 'you')
    return !s
      ? 'Nobody had closed a ring around the walls'
      : s.ring >= SIEGE.shut
        ? 'The harbor was open'
        : `Your ring was only ${Math.round(s.ring * 100)}% closed${harbour_open(c, pl) ? ', and the harbor was open' : ''}`;
  if (c.night) return 'It was dark, and nobody saw the way {he} took';
  const held = f.battle?.choices?.some((x) => x.id === 'chase' && x.a === 1);
  return held ? 'You held your men back when they wanted to ride after {him}' : 'You had too few riders to close the field';
};
function away(c, l, m) {
  const n = c.nemesis;
  n.back++;
  n.out = c.t;
  n.hate = Math.min(100, n.hate + 15);
  n.next = m.back;
  m.escapes = n.back;
}
function fled(c, l, m, f) {
  away(c, l, m);
  note(c, c.nemesis, 'fled', f.place);
  const mark = c.nemesis.back === 1;
  if (mark) scar(c, l);
  c.tell('rival', fit(l, `{name} got away. ${WHY_GAP(c, m, f)}. "${next(c.nemesis, 'fled', FLED, c.seed)}"`), f.p, 'warn');
}
// What you did to him can be seen from now on.
function scar(c, l) {
  const k = king(l.id, c.age_of(l.id));
  l.leader.face = face(l.leader.face?.n ? l.leader.face : k.face, { mark: 'scar' });
}
// Men lent by a king who likes him, or old soldiers and robbers from the roads: with these he is as strong as part of you. Never out of nothing where there is a friend.
function lend(c, l, q) {
  const n = c.nemesis,
    want = strength(c, 'you') * (0.25 + 0.12 * n.back),
    friend = friend_of(c, l);
  let got = Math.min(want * 0.7, 500);
  if (friend) {
    const all = Math.max(1, strength(c, friend.id)),
      left = (got = Math.min(want, all * 0.3, 500));
    for (const p of places_of(c, friend.id))
      for (const k in p.garrison) if (p.garrison[k] > 0) p.garrison[k] = Math.max(1, Math.round(p.garrison[k] * (1 - left / all)));
  }
  const men = levy(c, l.id, Math.max(20, got));
  for (const k in men) q.garrison[k] = (q.garrison[k] || 0) + men[k];
  return { n: count(men), from: friend };
}
function friend_of(c, l) {
  let best = null,
    top = -0.5;
  for (const o of c.lords.values()) {
    if (o === l || !o.alive || over_of(c, o.id) || at_war(c, o.id, l.id)) continue;
    const v = rel(c, o.id, l.id).feel - rel(c, o.id, 'you').feel * 0.5;
    if (v > top) {
      top = v;
      best = o;
    }
  }
  return best;
}
// fame.js calls this when his days of hiding are over, and here when he has found a roof again.
function back(c, l, m) {
  const n = c.nemesis,
    q = seat_of(c, l.id);
  if (!is_open(n) || n.who !== l.id || !q) return;
  n.stage = 'sworn';
  n.next = Math.max(n.next, c.t + 300);
  note(c, n, 'back', q.id);
  const x = lend(c, l, q);
  feel_add2(c, l.id, 'you', 'nemesis', 'Has sworn to see you fall', -20);
  great(
    c,
    'back',
    fit(
      l,
      `{name} is back${m.marks.length ? `, with ${m.marks.at(-1)}` : ''}, and ${n_many(x.n, 'man', 'men')} ${x.from ? `lent by ${x.from.name}` : 'from the roads'}. "${next(n, 'back', BACK, c.seed)}"`,
    ),
    known_place(c, q.id) ? q.p : null,
    'warn',
    { lord: l.id },
  );
}
// A roof for a king without land: a place of his friend, else one nobody holds. Not under your windows.
function roof(c, l) {
  const n = c.nemesis,
    at = c.places.get(n.seat)?.p || seat(c).p,
    mine = c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
    free = (q) => (q.kind === 'village' || q.kind === 'castle') && !q.siege && !c.fights.some((f) => f.place === q.id),
    far = (q) => mine.every((p) => dist(p.p, q.p) > 45),
    by = (L) => L.sort((a, b) => dist(a.p, at) - dist(b.p, at) || (a.id < b.id ? -1 : 1)),
    o = friend_of(c, l),
    his = o ? by(places_of(c, o.id).filter((q) => free(q) && q.id !== o.seat)) : [];
  if (his.length > 1) return his[0];
  const wild = by(c._list().filter((q) => (!q.owner || q.owner === 'robbers') && free(q)));
  return wild.find(far) || wild[0] || his[0] || null;
}
function comes_home(c, l) {
  const n = c.nemesis,
    q = l.alive ? null : roof(c, l);
  if (!l.alive && !q) return void (n.next = c.t + DAY);
  const m = l.marshal?.king ? l.marshal : lead_himself(c, l);
  m.escapes = n.back;
  if (!l.alive) {
    c._free_hero(q);
    c._stands.delete(q.id);
    c._own(q, l.id);
    q.garrison = levy(c, l.id, clamp(0.2 * (n.host || 0), 20, 400)); // those who went with him
    Object.assign(q, { rule: 'held', rule_t: c.t, calm: 80, queue: [], names: {}, vet: {} });
    Object.assign(l, {
      alive: true,
      state: 'free',
      over: '',
      seat: q.id,
      gold: Math.max(l.gold || 0, 60 * cost_of_age(c.age_of(l.id))),
      goal: null,
      plan: null,
    });
  }
  n.seat = l.seat;
  n.stage = 'sworn';
  Object.assign(m, { state: 'away', back: c.t, army: 0, place: '' }); // fame.js gives him his mark and a new plan in its next turn, and calls back()
}

// ---------------------------------------------------------------- the end
const PRICE = { free: 10 };
function caught(c, l, m, f = null) {
  const n = c.nemesis;
  n.stage = 'last';
  m.state = 'caught';
  m.back = c.t + 1e7; // no way out of this one
  note(c, n, 'caught');
  c.tell('rival', `${l.name} is your prisoner.`, f?.p || seat(c).p, 'good'); // the letter comes with the next step, when it is known what land is left
}
const has_land = (c, l) => l.alive && places_of(c, l.id).some((q) => q.kind !== 'site');
function ask_end(c, l) {
  const heir = has_land(c, l) ? ' An heir takes {his} chair.' : '';
  c.nemesis.letter = ask_player(c, {
    kind: 'nemesis_end',
    lord: l.id,
    fallen: 1,
    size: 3,
    ttl: 600,
    never: true,
    stop: 'captive',
    text: fit(
      l,
      `{name} stands in your hall in chains, and looks at your chair for a long time. "${say_line(c, l.id, 'yield')}" It is very quiet. Everybody looks at you.`,
    ),
    options: [
      { id: 'council', text: 'Give {him} a chair at your table', help: `Skill 9 in war. ${fem(l) ? 'She' : 'He'} may never love you.${heir}` },
      { id: 'free', text: 'Take off the chains', help: `Your word is worth ${PRICE.free} more. One chance in two: a friend for life.` },
      { id: 'prison', text: 'Lock the door for good', help: `Nobody will ever hear of {him} again.${heir}` },
    ].map((o) => ({ ...o, text: fit(l, o.text), help: fit(l, o.help) })),
  });
}
add_ask('nemesis_end', {
  never: true,
  gone: (c, q) => c.nemesis.stage !== 'last' || c.nemesis.who !== q.lord,
  answer(c, q, o) {
    const l = lord(c, q.lord);
    if (l && c.nemesis.stage === 'last') finish(c, l, o.id);
  },
});
const LAST = {
  council: '{name} sits at your table now. The first evening nobody eats.',
  free: '{name} rubs {his} wrists and walks out. At the gate {he} turns around once.',
  friend: '{name} rubs {his} wrists and shakes your hand. "Nobody has ever done that. Whoever comes for you comes for me."',
  prison: 'The door closes behind {name}. The key goes into the river.',
  peace: 'The list burns slowly. {name} warms both hands over it, and so do you.',
  dead: '{name} is dead. For a while nobody on the field knows what to do.',
};
function finish(c, l, how) {
  const n = c.nemesis,
    land = has_land(c, l),
    was = l.name,
    m = l.marshal,
    h = seat(c),
    facts = story(n, l), // before another sits in his chair
    friend = how === 'free' && c.rnd() < 0.5;
  const K = king(l.id, c.age_of(l.id)),
    who = {
      id: `n:${l.id}${Math.round(c.t)}`,
      name: was,
      sex: l.leader.sex,
      age: K.age,
      face: l.leader.face?.n ? l.leader.face : K.face,
      job: K.job,
    }; // his picture for the last card
  const last = fit(l, LAST[friend ? 'friend' : how]);
  bring_home(c, l);
  for (const f of m?.flags || []) c.tell('rival', `The flag of the ${f} is yours again. It hangs in your hall.`, h.p, 'good', 1);
  if (how === 'council')
    join_pool(c, {
      name: was,
      sex: l.leader.sex,
      face: who.face,
      as: { king: l.id, sex: who.sex, age: who.age, face: who.face, job: who.job },
      skill: 7,
      mood: 30,
      traits: ['proud', 'brave'],
      age: 45,
      line: 'Was your worst enemy.',
      arts: { sword: 9, wall: 8 },
    });
  if (how === 'free') faith_add(c, 'you', PRICE.free, `Let ${was} go`);
  if (friend && land) {
    delete rel(c, l.id, 'you').rows?.nemesis;
    feel_add2(c, l.id, 'you', 'spared', 'You took off the chains', 60);
    if (at_war(c, 'you', l.id)) power_event(c, { kind: 'peace', by: l.id, to: 'you', n: 24, x: { truce: 24, told: 1 } });
  }
  l.marshal = null; // fame.js finds a new one
  if (!land) {
    if (!['prison', 'governor'].includes(l.state)) l.state = 'fallen'; // nobody waits for him any more
  } else if (how === 'peace') feel_add2(c, l.id, 'you', 'spared', 'Burned the old list with you', 35);
  else if (how !== 'free') heir(c, l, how === 'dead');
  // what is left of his men has no lord, and you are the only one who ever beat them
  const kind = KINGDOMS[l.id].unit.kind,
    flag = [...Object.keys(legend(c).units), ...legend(c).fallen.map((x) => x.name)].includes('Broken Banner') ? `Banner of ${l.leader.family || l.short}` : 'Broken Banner', // a second enemy brought to his end
    r = fame_new(c, { name: flag, kind, n: 20, rank: 3, from: was });
  if (r) r.honours.push({ t: c.day, at: h.name, for: `Fought for ${was} to the end` });
  h.joy = Math.min(16, (h.joy || 0) + 10);
  h.joy_why = `The end of ${was}`;
  const D = legend(c).deeds;
  D.push({ day: c.day, text: `It ended with ${was}.` });
  if (D.length > 40) D.shift();
  c.nemesis = {
    ...{ who: '', name: '', pid: 0, since: c.t, hate: 0, met: [], stage: 'none', stole: '', back: 0, next: 0, loot: [], score: {} },
    ...{
      gone: [...(n.gone || []), was].slice(-7),
      after: c.t + REST,
      said: n.said,
      end: { who: l.id, name: was, how: friend ? 'friend' : how, facts, t: c.t, face: who },
    },
  };
  show(c, 'trophy_up', h.p.x, h.p.y);
  // told in the next step: what a letter does happens between two steps, and stop.js would not see it
  c.nemesis.end.tell = `${last} ${r ? `Twenty of the old guard ask to carry the ${flag === 'Broken Banner' ? 'broken banner' : flag} for you.` : ''}`.trim();
  power_event(c, { kind: 'trophy', by: 'you', to: l.id, x: { id: 'broken_banner', name: was } });
}
// killed in a duel or in the press of a battle
function fell(c, l) {
  const n = c.nemesis;
  if (n.who !== l.id || !is_open(n)) {
    l.marshal = null;
    return;
  }
  note(c, n, 'dead');
  finish(c, l, 'dead');
}
// The next of his house: another name, another face.
function heir(c, l, dead) {
  const K = KINGDOMS[l.id],
    sex = c.rnd() < 0.5 ? 'f' : 'm',
    L = K.names[sex].filter((x) => x !== l.short),
    first = L[Math.min(L.length - 1, Math.floor(c.rnd() * L.length))],
    look = l.leader.face?.n ? l.leader.face : king(l.id, c.age_of(l.id)).face;
  if (dead) power_event(c, { kind: 'ruler_dead', by: l.id, to: 'you', x: { grown: true } });
  l.leader = { ...l.leader, name: first, full: `${first} ${l.leader.family}`, sex, face: kin_face(look, Math.floor(c.rnd() * 1e6)) };
  l.name = l.leader.full;
  l.short = first;
  delete rel(c, l.id, 'you').rows?.nemesis;
  feel_add2(c, l.id, 'you', 'heir', 'Has a chair because of you', 15);
}
// What he holds of yours comes home.
// The crown is where turn.js says (crowns()): in the capital of the thief, and with nobody else.
function bring_home(c, l, how = '') {
  const n = c.nemesis,
    crown = (how === 'oath' || how === 'taken') && n.loot?.includes('crown'),
    L = (n.loot || []).filter((k) => k !== 'crown'),
    h = seat(c);
  if (crown) {
    c.tell(
      'rival',
      how === 'oath'
        ? `${l.name} puts the crown of your house on your table, and does not look up.`
        : `There it is: the crown of your house, on a nail in the hall of ${l.name}. It comes home when the streets there are calm.`,
      h.p,
      'good',
    );
    n.loot = L;
  }
  if (L.length) {
    n.loot = n.loot.filter((k) => k === 'crown');
    c.tell(
      'rival',
      `${list(L)} ${L.length > 1 ? 'are' : 'is'} home again.`.replace(/^./, (x) => x.toUpperCase()),
      h.p,
      'good',
      how ? 2 : 1,
    );
  }
  if (!L.length && !crown) return;
  n.stole = n.loot.at(-1) || '';
  h.joy = Math.min(16, (h.joy || 0) + 6);
  h.joy_why = 'What was stolen is found';
}
const list = (L) => L.map((k) => TREASURE[k] || k).join(' and ');

// ---------------------------------------------------------------- what he does to you
const awake = (c) => {
  const n = c.nemesis,
    l = n.stage === 'sworn' && lord(c, n.who);
  return l && l.alive && l.marshal?.state === 'free' && c.t >= n.next ? l : null;
};
const nature = (l) => KINGDOMS[l.id].n;
const left_to_steal = (c) => Object.keys(TREASURE).filter((k) => k !== 'crown' && !c.nemesis.loot?.includes(k));
const trap = (c, l) => clamp(0.4 + Math.min(100, count(seat(c).garrison)) / 250 - 0.25 * nature(l).cunning, 0.15, 0.8);
function steal(c, l, what) {
  const n = c.nemesis,
    h = seat(c);
  (n.loot ||= []).push(what);
  n.stole = what;
  h.grief = (h.grief || 0) + 5;
  note(c, n, 'theft');
  const at = seat_of(c, l.id);
  c.tell(
    'rival',
    fit(
      l,
      `The hook on the wall is empty. ${TREASURE[what].replace(/^./, (x) => x.toUpperCase())} hangs in the hall of {name} now. Take {his} capital, and it is yours again.`,
    ),
    at && known_place(c, at.id) ? at.p : null,
    'bad',
  );
}
const letter = (c, l, id, q) => ask_player(c, { kind: 'nemesis_' + id, key: 'nemesis:' + id, lord: l.id, size: 2, never: true, ...q });

add_source({
  id: 'nemesis:theft',
  when(c) {
    const l = awake(c);
    return l && !seat(c).siege && (nature(l).cunning >= 0.5 || c.nemesis.hate >= 55) ? left_to_steal(c)[0] || null : null;
  },
  make(c, what) {
    const l = awake(c),
      W = words_for(c, 'nem_theft', THEFT);
    if (!W) return 0;
    const id = letter(c, l, 'theft', {
      x: { what },
      text: fit(l, W.say, { what: TREASURE[what] }),
      options: [
        { id: 'guard', text: 'Double the guard', help: 'Nothing will be stolen.', cost: { gold: Math.round(30 * coin(c)) } },
        {
          id: 'trap',
          text: 'Leave the window open and wait',
          help: `${Math.round(100 * trap(c, l))} in 100 chance to catch the thief. More soldiers at home help.`,
        },
        { id: 'sleep', text: 'Go to bed', help: `By morning ${TREASURE[what]} will be gone.` },
      ],
    });
    if (id) words_used(c, 'nem_theft');
    return id;
  },
});
add_ask('nemesis_theft', {
  gone: (c, q) => c.nemesis.stage !== 'sworn' || c.nemesis.who !== q.lord,
  answer(c, q, o) {
    const l = lord(c, q.lord);
    if (o.id === 'guard') return;
    if (o.id === 'trap' && c.rnd() < trap(c, l)) {
      const gold = Math.round(60 * coin(c));
      seat(c).store.gold += gold;
      add(c, l.id, 'A thief you caught', 5);
      c.tell(
        'rival',
        fit(l, `The thief ran straight into your arms. {name} pays ${gold} gold to have him back, and does not say please.`),
        seat(c).p,
        'good',
      );
      return;
    }
    steal(c, l, q.x.what);
  },
});

add_source({
  id: 'nemesis:raid',
  sign: 1,
  when(c) {
    const l = awake(c);
    if (!l || c.nemesis.hate < 45 || c.t < (hard(c).first?.[0] ?? 640) || rel(c, l.id, 'you').truce > c.t || over_of(c, l.id) || c.play?.exile)
      return null;
    if (c.ops.some((o) => o.by === l.id && !o.result)) return null;
    // no second war of somebody's choice in the first two ages
    if (!at_war(c, l.id, 'you') && c.wars.filter((w) => !w.over && w.b.includes('you')).length >= (hard(c).wars || [1, 2])[c.age < 3 ? 0 : 1])
      return null;
    // what you have built or won last, and not walled yet
    const L = c
      ._list()
      .filter((q) => q.owner === 'you' && q.kind === 'village' && !q.siege)
      .sort((a, b) => (b.rule_t || 0) - (a.rule_t || 0) || (a.id < b.id ? -1 : 1));
    return L.length ? L.slice(0, 2).map((q) => q.id) : null;
  },
  make(c, L) {
    const l = awake(c),
      W = words_for(c, 'nem_raid', RAID);
    if (!W) return 0;
    for (const to of L) {
      const r = c.do({ do: 'op_go', by: l.id, kind: 'raid', to, mode: 'leave', start: 'now', reason: { key: 'revenge', text: 'An old hatred' } });
      if (!r.ok) continue;
      words_used(c, 'nem_raid');
      const q = c.places.get(to);
      c.tell('rival', fit(l, W.say, { place: q.name }), q.p, 'warn');
      return 1;
    }
    return 0;
  },
});

// whoever at your table likes you least
function weakest(c) {
  let best = null;
  for (const pid of Object.values(c.council?.seat || {})) {
    const o = pid && one(c, pid);
    if (o?.person && !o.hero && (!best || o.mood < best.mood)) best = o;
  }
  return best && best.mood < 70 ? best.id : null;
}
add_source({
  id: 'nemesis:bribe',
  when(c) {
    const l = awake(c);
    return l && (nature(l).cunning >= 0.4 || c.nemesis.hate >= 60) ? weakest(c) : null;
  },
  make(c, pid) {
    const l = awake(c),
      W = words_for(c, 'nem_bribe', BRIBE),
      p = one(c, pid);
    if (!W || !p) return 0;
    const gold = Math.round(40 * coin(c)),
      id = letter(c, l, 'bribe', {
        who: pid,
        x: { gold },
        text: fit(l, W.say, { who: p.name }),
        options: [
          { id: 'more', text: 'Pay more than that', help: `${p.name} will remember it.`, cost: { gold } },
          { id: 'lie', text: 'Take the gold and tell lies', help: `You get ${gold} gold. ${p.name} does not like the game.` },
          { id: 'trust', text: 'Say that you trust them', help: `Costs nothing. ${p.name} had hoped for more.` },
        ],
      });
    if (id) words_used(c, 'nem_bribe');
    return id;
  },
});
add_ask('nemesis_bribe', {
  gone: (c, q) => c.nemesis.stage !== 'sworn' || c.nemesis.who !== q.lord || !chair_of(c, q.who),
  answer(c, q, o) {
    const p = c.folk.get(q.who);
    if (!p) return;
    if (o.id === 'more') sway(c, p, 'purse', 'You paid more than your enemy', 14);
    if (o.id === 'trust') sway(c, p, 'purse', 'Your enemy offered more', -8);
    if (o.id === 'lie') {
      seat(c).store.gold += q.x.gold;
      sway(c, p, 'purse', 'Had to lie for you', -14);
      add(c, q.lord, 'Lies you sold', 6);
    }
  },
});

add_source({
  id: 'nemesis:claim',
  when(c) {
    const l = awake(c);
    return l && (nature(l).pride >= 0.5 || c.nemesis.hate >= 50) ? l.id : null;
  },
  make(c) {
    const l = awake(c),
      W = words_for(c, 'nem_claim', CLAIM);
    if (!W) return 0;
    const id = letter(c, l, 'claim', {
      text: fit(l, W.say),
      options: [
        { id: 'book', text: 'Have the true story read', help: 'Your word is worth 4 more.', cost: { gold: Math.round(25 * coin(c)) } },
        { id: 'laugh', text: 'Send back a better joke', help: fit(l, 'Your people love it. {name} will hate you more.') },
        { id: 'quiet', text: 'Say nothing', help: 'Some will believe it. Your people are uneasy for a while.' },
      ],
    });
    if (id) words_used(c, 'nem_claim');
    return id;
  },
});
add_ask('nemesis_claim', {
  gone: (c, q) => c.nemesis.stage !== 'sworn' || c.nemesis.who !== q.lord,
  answer(c, q, o) {
    const h = seat(c);
    if (o.id === 'book') faith_add(c, 'you', 4, 'The true story was read');
    if (o.id === 'laugh') {
      h.joy = Math.min(16, (h.joy || 0) + 5);
      h.joy_why = 'Your joke about an enemy';
      add(c, q.lord, 'A joke of yours', 10);
    }
    if (o.id === 'quiet') h.grief = (h.grief || 0) + 4;
  },
});

// ---------------------------------------------------------------- what he hears
const mine = (e) => (e.by === 'you' ? e.to : e.to === 'you' ? e.by : '');
const HEAR = {
  raid(c, e, id) {
    const n = c.nemesis;
    if (e.x?.stole && e.to === 'you' && lord(c, id) && n.stage === 'none') {
      Object.assign(n, { who: id, name: lord(c, id).name, stage: 'rival', since: c.t, stole: e.x.stole, seat: lord(c, id).seat });
      n.loot = [e.x.stole];
      add(c, id, CROWN, 25);
      note(c, n, 'crown');
    } else add(c, id, 'Raids and fire', 3);
  },
  burnt: (c, e, id) => add(c, id, 'Raids and fire', 4),
  cart_robbed: (c, e, id) => add(c, id, 'Raids and fire', 1),
  spy_caught: (c, e, id) => add(c, id, 'Spies', 3),
  deal_broken: (c, e, id) => add(c, id, 'Broken promises', 8),
  fight_end(c, e, id) {
    const n = c.nemesis,
      l = lord(c, id);
    add(c, id, 'Blood', 1 + 6 * clamp(e.n || 0, 0, 1));
    if (id !== n.who) return;
    if (e.n > 0.3) note(c, n, e.by === 'you' ? 'beat' : 'lost', e.place);
    // if he led them himself he has spoken already (fame.js)
    if (e.by === 'you' || !is_open(n) || c.t < (n.taunt || 0) || c.news.some((x) => x.e === 'rival' && x.t === c.t)) return;
    n.taunt = c.t + TAUNT;
    c.tell('rival', `${l.name}: "${next(n, 'taunt', TAUNTS, c.seed)}"`, null, 'bad', 1);
  },
  taken(c, e, id) {
    const n = c.nemesis;
    if (e.x?.asked && e.by !== 'you') return;
    const pl = c.places.get(e.place);
    add(c, id, 'Land taken', pl?.kind === 'site' ? 2 : pl?.kind === 'village' ? 4 : 9);
    // his old hall, taken from whoever holds it by now, still holds your crown
    if (e.by === 'you' && id !== n.who && n.loot?.includes('crown') && e.place === place(c, n.who)?.id) bring_home(c, lord(c, n.who), 'taken');
    if (id !== n.who) return;
    if (pl?.kind !== 'site' && n.stage !== 'last') note(c, n, e.by === 'you' ? 'won' : 'took', e.place);
    // the hall where he keeps what is yours. His court has moved already when this is heard (realms.js), so x.seat says whether it was here
    const capital = e.place === place(c, id)?.id;
    if (e.by === 'you' && lord(c, id) && (capital || e.x?.seat)) bring_home(c, lord(c, id), capital ? 'taken' : 'roof');
  },
  trophy(c, e) {
    if (e.by !== 'you' && e.x?.id === 'salt_crown') add(c, e.by, 'Pride', 5);
  },
  peace(c, e, id) {
    if (is_open(c.nemesis)) add(c, id, 'Peace', -15);
  },
  fallen(c, e) {
    const n = c.nemesis,
      l = lord(c, e.to);
    if (!l || e.to !== n.who || n.stage === 'last' || n.stage === 'none') return;
    if (n.stage === 'rival') {
      // the thief lost everything before he had sworn anything: now he has a reason
      name(c, l);
      n.host = Math.max(n.host, strength(c, 'you') * 0.5);
    }
    n.stage = 'exile';
    const m = l.marshal;
    if (!m) return;
    if (!(c.t - (n.out ?? -99) < 5)) {
      m.back = c.t + DAY * (AWAY[0] + c.rnd() * (AWAY[1] - AWAY[0]));
      m.lost++;
      away(c, l, m);
      note(c, n, 'fled');
    }
    Object.assign(m, { state: 'away', army: 0, place: '' });
    n.next = m.back;
  },
  // he knelt to you: what you made of him (wars.js)
  yielded(c, e) {
    const n = c.nemesis,
      l = lord(c, e.by);
    if (!l || e.to !== 'you' || e.by !== n.who || n.stage === 'none') return;
    const pick = e.x?.pick;
    if (pick === 'oath') {
      bring_home(c, l, 'oath');
      n.hate *= 0.5;
    } else if ((pick === 'end' || pick === 'spare') && is_open(n)) finish(c, l, pick === 'end' ? 'prison' : 'council');
  },
};
export function nemesis_event(c, e) {
  if (!c.nemesis) return;
  const id = mine(e);
  if (e.kind === 'fallen' || e.kind === 'yielded' || e.kind === 'trophy' || lord(c, id)) HEAR[e.kind]?.(c, e, id);
}
on_event('nemesis', nemesis_event);

// ---------------------------------------------------------------- another sits in his chair: an age has turned, or he died in his bed
function inherits(c, l) {
  const n = c.nemesis,
    was = n.name;
  n.name = l.name;
  // turn.js has taken a fifth of the hate, and put a pupil in the place of the marshal
  if (!l.marshal?.king && l.marshal?.state !== 'caught') lead_himself(c, l);
  Object.assign(l.marshal, { name: l.name, sex: l.leader.sex, marks: [], slew: [], escapes: n.back });
  const asked =
    n.hate < BAR &&
    letter(c, l, 'heir', {
      size: 3,
      text: `${l.name} writes: "${was} left me a chair, a sword, and a list with your name on it. The chair is hard and the sword is too long. What should I do with the list?"`,
      options: [
        { id: 'burn', text: 'Burn it together', help: 'The old hatred ends here. Your word is worth 5 more.' },
        { id: 'keep', text: 'Keep it', help: 'You like to know where your enemies are.' },
      ],
    });
  if (!asked)
    c.tell(
      'rival',
      `${l.name} ${l.alive ? 'has the chair' : 'wants the chair'} of ${was} ${l.alive ? 'now' : 'back'}. "I have the old list, and I can read."`,
      null,
      'warn',
    );
}
add_ask('nemesis_heir', {
  gone: (c, q) => c.nemesis.who !== q.lord || !is_open(c.nemesis),
  answer(c, q, o) {
    if (o.id !== 'burn') return;
    faith_add(c, 'you', 5, 'Burned an old list');
    finish(c, lord(c, q.lord), 'peace');
  },
});

// ---------------------------------------------------------------- every six seconds
export function nemesis_step(c) {
  const n = c.nemesis;
  if (!c.full || !n || c.over === 'lost') return;
  if (n.end?.tell) {
    c.tell('nemesis', n.end.tell, null, 'good', 3);
    delete n.end.tell;
  }
  const l = lord(c, n.who);
  if (!is_open(n)) {
    // the thief has knelt or is a friend: he may still be named, if he earns it
    if (l) n.seat = l.seat;
    return choose(c);
  }
  if (!l) return;
  if (l.name !== n.name && n.stage !== 'last') return inherits(c, l);
  if (n.stage === 'last') {
    // a letter nobody has seen goes away; this one comes back
    if (![...c.asks, ...c.play.wait].some((q) => q.kind === 'nemesis_end')) ask_end(c, l);
    return;
  }
  if (n.stage === 'exile') {
    if (l.alive) return comes_home(c, l); // his old capital rose for him (realms.js)
    if (c.t < n.next || in_fight(c)) return;
    if (n.back > RETURNS) {
      // no friend, no barn, no road left
      c.tell('rival', fit(l, 'Nobody opened a door for {name} anymore. Shepherds bring {him} to your gate, asleep on a cart.'), seat(c).p, 'good');
      return caught(c, l, l.marshal || lead_himself(c, l));
    }
    return comes_home(c, l);
  }
  n.host = Math.max((n.host || 0) * 0.998, strength(c, l.id));
  n.seat = l.seat;
  if (!l.marshal?.king && l.marshal?.state !== 'caught') lead_himself(c, l);
}
on_slot('nemesis_step', nemesis_step);

// ---------------------------------------------------------------- for pages. These change nothing
const TOLD = {
  crown: () => 'Stole the crown of your house',
  beat: (x) => `You beat {him}${x}`,
  lost: (x) => `{He} beat you${x}`,
  won: (x) => `You took ${x.slice(4)}`,
  took: (x) => `{He} took ${x.slice(4)}`,
  theft: () => '{He} robbed your hall',
  fled: (x) => `{He} got away${x}`,
  back: () => '{He} came back',
  caught: () => 'You caught {him}',
  dead: () => '{He} fell',
};
// his story, one line each. Fights in a row are one line
const story = (n, l) => {
  const L = [];
  for (const x of n.met) {
    if (!TOLD[x.what]) continue;
    const last = L.at(-1);
    if (last?.what === x.what && (x.what === 'beat' || x.what === 'lost')) {
      last.k++;
      last.text = fit(l, `${TOLD[x.what]('')} ${last.k === 2 ? 'twice' : last.k + ' times'}`);
    } else L.push({ what: x.what, k: 1, text: fit(l, TOLD[x.what](x.place ? ' at ' + x.place : '')) });
  }
  return L.map((x) => x.text);
};
const line_of = (c, l, m) => {
  const n = c.nemesis,
    L = [];
  if (n.loot?.length) L.push(`Has ${list(n.loot)}.`);
  if (m?.slew?.length) L.push(`Killed ${m.slew.join(' and ')}.`);
  if (m?.flags?.length) L.push(`Holds the flag of the ${m.flags.join(' and the ')}.`);
  if (n.back) L.push(n.back === 1 ? 'Got away from you once.' : `Got away from you ${n.back} times.`);
  if (m?.marks?.length) L.push(`You know ${fem(l) ? 'her' : 'him'} by ${m.marks.join(' and ')}.`);
  if (is_open(n)) L.push('Leads in person, and the men with {him} fight 10% harder.');
  return fit(l, L.join(' '));
};
// the same with its days, for his page: { what, text, days ago, good for you }
const GOOD = ['beat', 'won', 'caught', 'dead'];
const tale = (c, n, l) => {
  const T = { ...TOLD, named: () => '{He} swore to see you fall' };
  return n.met
    .filter((x) => T[x.what])
    .map((x) => ({
      what: x.what,
      text: fit(l, T[x.what](x.place ? ' at ' + x.place : '')),
      days: Math.max(0, Math.round((c.t - x.t) / DAY)),
      good: GOOD.includes(x.what) ? 1 : 0,
    }));
};
// the last thing he said to you
function word_of(c, n, l) {
  if (n.stage === 'last') return 'Look at me when you decide. I looked at you every time.';
  if (n.stage === 'rival') return n.loot?.includes('crown') ? 'It fits me better than it ever fit you.' : 'Mind your walls. I do.';
  const S = n.said || {},
    said = (k, L) => L[(S[k] - 1 + c.seed) % L.length],
    at = (...k) => n.met.findLast((x) => k.includes(x.what))?.t ?? -1;
  if (S.taunt && at('lost') > at('back', 'named')) return said('taunt', TAUNTS);
  if (S.back && at('back') > at('fled')) return said('back', BACK);
  if (S.fled && at('fled') >= 0) return said('fled', FLED);
  return OATH[l.id];
}
const TIE = { rival: 'stole your crown', sworn: 'your sworn enemy', exile: 'your sworn enemy, without land', last: 'your prisoner' };
// what fame.js gives to everybody who asks for your rival
function rival(c) {
  const n = c.nemesis,
    l = n && n.stage !== 'none' && lord(c, n.who);
  if (!l) return null;
  const m = l.marshal?.king
    ? l.marshal
    : {
        id: 'k:' + l.id,
        sex: l.leader?.sex,
        state: 'free',
        army: 0,
        place: l.seat,
        back: 0,
        met: 0,
        won: 0,
        lost: 0,
        escapes: 0,
        slew: [],
        flags: [],
        marks: [],
        traits: [],
      };
  return {
    lord: l.id,
    king: l.name,
    ...m,
    name: l.name,
    self: true,
    tie: TIE[n.stage],
    how: m.state === 'caught' ? 'Your word is awaited.' : '',
    grudge: n.hate || sum(rows_of(c, l.id)),
    line: line_of(c, l, m),
  };
}
rival_is({ rival, fled, caught, fell, back });

export function nemesis_view(c) {
  const r = c.nemesis && rival(c),
    n = c.nemesis;
  if (!r) return null;
  const l = lord(c, n.who),
    d = Math.max(1, Math.round((n.next - c.t) / DAY)),
    s = seat_of(c, l.id);
  return {
    ...{ lord: r.lord, name: l.name, stage: n.stage, hate: Math.round(is_open(n) ? n.hate : r.grudge), line: r.line, marks: r.marks },
    loot: (n.loot || []).map((k) => ({ id: k, name: TREASURE[k] || k })),
    back: n.back,
    left: Math.max(0, RETURNS - n.back),
    story: story(n, l),
    tale: tale(c, n, l),
    word: word_of(c, n, l),
    since: Math.max(0, Math.round((c.t - n.since) / DAY)),
    slew: l.marshal?.king ? [...(l.marshal.slew || [])] : [],
    flags: l.marshal?.king ? [...(l.marshal.flags || [])] : [],
    how: fit(
      l,
      {
        rival: 'Take {his} capital, and what {he} stole is yours again.',
        sworn:
          'To end it: close the ring around the walls where {he} is, harbor too, or beat {him} in the open by day with riders. Then nobody gets out.',
        exile: `Has no land left. Back in about ${d === 1 ? 'a day' : d + ' days'}.`,
        last: 'In chains, in your hall. Your word is awaited.',
      }[n.stage],
    ),
    place: s && known_place(c, s.id) ? s.id : '',
  };
}
export function nemesis_card(c) {
  const n = c.nemesis,
    l = lord(c, n.who || n.end?.who);
  if (!l) return null;
  if (n.stage === 'last') return { title: `${l.name}, in chains`, lord: l.id, facts: [] };
  if (n.end && !n.who)
    return {
      title: `The end of ${n.end.name}`,
      face: n.end.face,
      facts: n.end.facts.filter((x, i, L) => i === 0 || i >= L.length - 4).map((x) => ({ t: x })),
    };
  if (!is_open(n)) return null;
  return {
    title: 'You have a sworn enemy',
    lord: l.id,
    facts: [
      ...(n.why || []).map((r) => ({ t: r.text, bad: 1 })),
      { t: fit(l, '{He} leads {his} armies in person now, and the men with {him} fight 10% harder') },
    ],
  };
}
