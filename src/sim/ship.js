// The last act: the last throw of the last kings, the way to the stars, the colony ship, and the book of the whole game. docs/full/power.md 14.4 and 14.5, play.md 12.
//   ship_step(c)          every two seconds: the deed in the last fifth of each part, the help of eight crowns, the last throw, the end in exile
//   ship_race(c)          a king's own ship: when it begins, its three signs, and what happens when it leaves first
//   parts(c)              the five parts for a page: [{id, name, place, p 0..1, on, done, deed}]
//   ship_view(c)          { ready, can, why, crowned, deed, rival, leap, stars, lead } for the pages. Only looks
//   {do:'ship', what:'launch'} | 'stars' (all crowns before age 7: age after age, one decision each) | 'together' | 'end' (in exile: lay the crown down)
//   story(c)              the pages of the book, from what really happened: { how, name, ages: [...], kings: [...], sums: [...], last: {title, lines} }
//   snap_at(c, i)         who held what when: Map of place id -> 'you' | 'oath' | kingdom | ''
// The work itself (goods, carts, yards, raids) is the huge project of age 7 in projects.js. This file holds P.hold, a reason why the last fifth waits.
// c.ship = { parts: {id: {place, t}}, gone: '' | 'you' | king, rival: null | {id, t0, sign, asked}, deed: null | {part, place, way, need, until, tries}, how: {part: answer},
//   lead: {pid, name, sex, face, what}, crew: [the same], world, late, ready, flew, first, crowned: since when, asked, leap: {n}, rule, throw: null | {id, stage, t, army, to, men},
//   book: { r: last report, S: [[t, age, who holds each place, one letter each]], A: {age: {won, lost, took, fell, best, worst}}, K: {king: {how, t}}, said: [[t, age, question, answer]], T: next picture } }
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { AGE_PAR, YEARS, cost_of_age } from './eras.js';
import { AGE } from './ages/all.js';
import { TECH, has, path_to } from './research.js';
import { on_slot, on_event, power_event, show } from './slots.js';
import { ask_player, add_ask, hand_in } from './decide.js';
import { add_news, new_words } from './news.js';
import { count } from './city.js';
import { PROJECT, project_share } from './projects.js';
import { age_door, techs_of } from './ages.js';
import { reveal } from './fog.js';
import { heirs } from './family.js';
import { ruler, alive as lives } from './people.js';
import { one, sits } from './council/members.js';
import { KINGDOMS, KINGDOM_IDS } from './power/kingdoms.js';
import { places_of, seat_of, strength } from './power/realms.js';
import { feel_add2, meet, rel } from './power/relations.js';
import { crowns } from './power/turn.js';
import { at_war, kneel, lay_down, over_of, war_start } from './power/wars.js';
import { seat_id } from './seat.js';

const DAY = Defs.CITY.day,
  HOLD = 0.8, // of each part: from here on it is something to do
  WATCH = 200, // seconds a yard must be held
  RIVAL = { from: AGE_PAR(8), tired: 0.7, feel: 40 },
  BANDS = 4, // so many bands lost in exile, and nobody comes any more
  EVERY = 2000, // seconds between two pictures of the map
  PICS = 48,
  no = (why) => ({ ok: false, why }),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  gold = (c, n) => Math.round((n * cost_of_age(c.age)) / 10) * 10,
  list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`),
  open_kings = (c) => [...c.lords.values()].filter((l) => l.alive && !over_of(c, l.id));
export const PARTS = PROJECT.colony.parts.map((x, i) => ({ ...x, name: PROJECT.colony.steps[i] }));
add_news({
  ship: { w: 2, cat: 'mine', good: 2 },
  ship_big: { w: 3, cat: 'mine', stop: 'crisis' },
  eighth: { w: 3, cat: 'mine', stop: 'eighth' }, // the moment of the game: a card of its own, never joined, never late (ui/play/stop.js)
});
const state = (c) => {
  const S = c.ship;
  S.how ||= {};
  S.book ||= { r: 0, S: [], A: {}, K: {}, said: [], T: 0 };
  return S;
};
const yours = (c) => (c.projects?.you?.id === 'colony' ? c.projects.you : null);
const part_now = (P) => P?.spots?.[P.step]?.part || '';
const asked = (c, kind) => [...c.asks, ...(c.play?.wait || [])].some((q) => q.kind === kind);
const at_home = (c) => seat_of(c, 'you')?.p || null;
// where she stands: the place of her last part, not the old castle
export const ship_at = (c) => {
  const s = c.projects?.you?.spots?.filter((x) => x.part).at(-1),
    pl = s && c.places.get(s.place);
  return s && Number.isFinite(s.x) ? { x: s.x, y: s.y } : pl?.p || at_home(c);
};

// ---------------------------------------------------------------- the last fifth of each part: something to do in its place
// text(c, q), and ways: { id, text, help(c, q), cost(c), need(c, q) -> { men | calm, secs }, slow, calm, hurt, story }. The last way costs nothing.
const guard = (c, pl) => Math.max(20, Math.round((count(pl.garrison) * 0.5 + 30) / 10) * 10);
export const DEEDS = {
  hull: {
    text: (c, q) =>
      `The hull stands at ${q.name}, higher than any tower. Last night somebody cut the cables. People who fear the ship are gathering outside the yard.`,
    ways: [
      {
        id: 'guard',
        text: 'Put soldiers around the yard',
        help: (c, q) =>
          `Have ${n_many(guard(c, q), 'soldier')} in ${q.name} and hold it for half a day. Too few at the end, and part of the hull burns.`,
        need: (c, q) => ({ men: guard(c, q), secs: WATCH }),
      },
      {
        id: 'pay',
        text: 'Give them bread and work',
        help: () => 'They build with you from tomorrow.',
        cost: (c) => ({ gold: gold(c, 90) }),
        calm: 5,
        story: 'Those who had come to burn the hull were paid to finish it.',
      },
      { id: 'day', text: 'Work only by daylight', help: () => 'Safe, but the rest of the hull takes twice as long.', slow: 1 },
    ],
  },
  life: {
    text: (c, q) => `The gardens of the ship need water, and so does ${q.name}. The people there stand at the pumps and do not move.`,
    ways: [
      {
        id: 'win',
        text: 'Win the town over',
        help: (c, q) => `Bring the calm in ${q.name} to 75. A feast, a kinder rule or more food does it. It is ${Math.round(q.calm ?? 100)} now.`,
        need: () => ({ calm: 75, secs: 0 }),
      },
      {
        id: 'buy',
        text: 'Bring water from the sea',
        help: () => 'Tankers, day and night. Nobody goes thirsty.',
        cost: (c) => ({ gold: gold(c, 110) }),
      },
      {
        id: 'take',
        text: 'The ship drinks first',
        help: (c, q) => `Calm 25 lower in ${q.name}. They will not forget it.`,
        calm: -25,
        story: 'The gardens were filled with water a thirsty town had wanted.',
      },
    ],
  },
  sleep: {
    text: () => 'The beds of glass are ready. Two thousand will sleep for a hundred years, and somebody must wake first. Who leads them?',
    ways: [], // made from the people you have, see leaders()
  },
  drive: {
    text: (c, q) => `The drive at ${q.name} runs, and it eats more than anybody reckoned. The tanks are not full.`,
    ways: [
      {
        id: 'fuel',
        text: 'Fill them to the top',
        help: () => 'Every well in the land works for the ship.',
        cost: (c) => ({ gold: gold(c, 140) }),
        story: 'She left with full tanks.',
      },
      {
        id: 'men',
        text: 'Open the old wells yourself',
        help: (c, q) => `Have ${n_many(guard(c, q), 'soldier')} in ${q.name} for half a day. They dig, carry and keep thieves away.`,
        need: (c, q) => ({ men: guard(c, q), secs: WATCH }),
        story: 'Soldiers dug for her fuel with their own hands.',
      },
      {
        id: 'thin',
        text: 'Fly with what there is',
        help: () => 'It costs nothing today. They will be under way for twice as many years.',
        late: 1,
        story: 'She left with half-empty tanks and all the time in the world.',
      },
    ],
  },
  map: {
    text: () => 'The map of stars is finished. Three worlds are in reach, and she can only go to one. Where should they wake?',
    ways: [
      { id: 'green', text: 'The green world', help: () => 'Forests to the horizon. Something may live there already.', world: 'green' },
      { id: 'sea', text: 'The world of water', help: () => 'One warm ocean, ten thousand islands.', world: 'sea' },
      { id: 'red', text: 'The red world', help: () => 'Bare and quiet, and nobody to take it from.', world: 'red' },
    ],
  },
};
const WORLDS = {
  green: 'a green world, where the first morning was full of birds nobody had a name for',
  sea: 'a world of water, where they tied the ship to an island and called it a harbor',
  red: 'a red world, where nobody had to be driven out',
};
const face_of = (p, what) => ({ pid: p.id, name: p.name, sex: p.sex, face: p.face, what });
const as_person = (h) => ({ pid: h.id, name: h.name, sex: h.sex || '', face: h.face || null, what: 'hero' });
// Who could lead them: the heir, the best hero, the most faithful of the council. Always at least one.
function leaders(c) {
  const out = [],
    r = ruler(c),
    kid = [c.folk.get(c.house?.heir), ...heirs(c)].find((p) => lives(p) && p !== r),
    h = [...c.heroes.values()].filter((o) => !o.dead && !o.old).sort((a, b) => (b.level || 0) - (a.level || 0) || (a.id < b.id ? -1 : 1))[0],
    m = [...new Set(['steward', 'scholar', 'general', 'treasurer'].map((j) => sits(c, j)))]
      .map((id) => one(c, id)?.person)
      .filter((p) => lives(p) && p !== kid && p !== r)
      .sort((a, b) => b.mood - a.mood || (a.id < b.id ? -1 : 1))[0];
  if (kid)
    out.push({
      ...face_of(kid, 'heir'),
      id: 'heir',
      text: `${kid.name}, your heir`,
      help: 'Your own blood wakes first. Somebody else will have to sit in your chair.',
    });
  if (h)
    out.push({ ...as_person(h), id: 'hero', text: `${h.name}, who won your battles`, help: 'Whatever waits out there, this one has seen worse.' });
  if (m) out.push({ ...face_of(m, 'council'), id: 'council', text: `${m.name} of your council`, help: 'Knows how to keep two thousand people fed.' });
  if (!out.length)
    out.push({ pid: 0, name: '', what: 'lots', id: 'lots', text: 'Let them draw lots', help: 'All who sleep there have the same right.' });
  return out;
}
function ways_of(c, part, pl) {
  if (part === 'sleep') return leaders(c).map((x) => ({ id: x.id, text: x.text, help: () => x.help, lead: x }));
  return DEEDS[part].ways;
}
function ask_deed(c, P, part) {
  if (asked(c, 'ship_deed')) return;
  const pl = c.places.get(P.place);
  if (!pl) return;
  ask_player(c, {
    kind: 'ship_deed',
    size: 3,
    ttl: 240,
    p: pl.p,
    text: new_words(
      c,
      ['', 'The same trouble again. ', 'And once more. '].map((w) => w + DEEDS[part].text(c, pl)),
    ),
    x: { part },
    options: ways_of(c, part, pl).map((w) => ({ id: w.id, text: w.text, help: w.help(c, pl), ...(w.cost && { cost: w.cost(c) }) })),
  });
}
add_ask('ship_deed', {
  never: true,
  gone: (c, q) => part_now(yours(c)) !== q.x.part || !!c.ship.how?.[q.x.part] || !!c.ship.deed,
  answer(c, q, o) {
    const S = state(c),
      P = yours(c),
      part = q.x.part,
      pl = P && c.places.get(P.place);
    if (!pl) return;
    const w = ways_of(c, part, pl).find((x) => x.id === o.id) || ways_of(c, part, pl).at(-1);
    if (w.need) {
      const n = w.need(c, pl);
      S.deed = { part, place: pl.id, way: w.id, men: n.men || 0, calm: n.calm || 0, until: n.secs ? c.t + n.secs : 0, t: c.t };
      return;
    }
    settle(c, P, part, w, pl);
  },
});
function settle(c, P, part, w, pl) {
  const S = state(c);
  S.deed = null;
  S.how[part] = w.id;
  if (w.calm) pl.calm = clamp((pl.calm ?? 100) + w.calm, 0, 100);
  if (w.slow) P.slow = 2;
  if (w.late) S.late = 1;
  if (w.world) S.world = w.world;
  if (w.lead) {
    const { id: _, text: __, help: ___, ...x } = w.lead;
    S.lead = x;
  }
  P.hold = '';
  c.tell(
    'ship',
    w.lead
      ? w.lead.name
        ? `${w.lead.name} will wake first. The others clap until their hands hurt.`
        : 'The lots are drawn.'
      : `${pl.name} goes back to work. Nothing stands in the way of this part now.`,
    pl.p,
    'good',
  );
}
const left = (s) => (s > DAY * 0.8 ? 'a day' : s > 60 ? `${Math.max(1, Math.round(s / 60))} minutes` : 'a moment');
function deed_text(c, D) {
  const pl = c.places.get(D.place);
  return D.men
    ? `Hold ${pl.name} with ${D.men} soldiers for ${left(D.until - c.t)}. ${count(pl.garrison)} are there`
    : `Bring the calm in ${pl.name} to ${D.calm}. It is ${Math.floor(pl.calm ?? 100)}`;
}
function deed_step(c, P) {
  const S = state(c),
    part = part_now(P);
  if (S.deed && (S.deed.part !== part || S.deed.place !== P.place)) S.deed = null;
  if (!part || S.how[part]) return void (P.hold = '');
  const D = S.deed;
  P.hold = D ? deed_text(c, D) : 'They wait for your answer'; // projects.js looks at it only in the last fifth
  if (P.p < HOLD) return;
  if (!D) return ask_deed(c, P, part);
  const pl = c.places.get(D.place),
    w = DEEDS[part].ways.find((x) => x.id === D.way);
  if (D.calm) {
    if ((pl.calm ?? 100) >= D.calm) settle(c, P, part, w, pl);
    else if (c.t - D.t > 3 * DAY) S.deed = null; // they ask again
    return;
  }
  if (c.t < D.until) return;
  if (count(pl.garrison) >= D.men) return settle(c, P, part, w, pl);
  S.deed = null;
  P.p = HOLD - 0.15;
  show(c, 'ring', pl.p.x, pl.p.y, 10, 6);
  c.tell(
    'ship',
    `There were only ${n_many(count(pl.garrison), 'soldier')} in ${pl.name}. The yard has burned, and part of the work must be done again.`,
    pl.p,
    'bad',
  );
}

// ---------------------------------------------------------------- eight crowns: everybody helps
// All peoples bring what is missing, their scholars solve the last riddles, and the work goes three times as fast. So the end is never a waiting room.
function crowned_help(c, P) {
  const A = PROJECT.colony,
    done = P.step + P.p;
  P.fast = c.t + 30;
  for (const k in A.whole) {
    const want = (A.whole[k] * Math.min(5, done + 0.2)) / 5 + (k === 'gold' ? P.more : 0);
    if ((P.got[k] || 0) < want) P.got[k] = want;
  }
  const x = A.parts.find((q) => q.id === part_now(P));
  if (!x || P.p < 0.4 || has(c, x.needs)) return;
  for (const id of [...path_to(c, x.needs).filter((id) => id !== x.needs && !has(c, id)), x.needs])
    if (!has(c, id)) {
      c.research.done.push(id);
      c._known = null;
    }
  c._stands.clear();
  c.tell(
    'ship',
    `Scholars of eight peoples sat at one table, and in the morning they had it: ${TECH[x.needs].name.toLowerCase()}.`,
    at_home(c),
    'good',
  );
}
const and = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
function eight(c) {
  const S = state(c),
    all = crowns(c).have >= 8;
  if (!all) {
    S.crowned = 0;
    return false;
  }
  // a fight you lead or watch comes to its end first
  if (!S.crowned && !c.fights.some((f) => f.owner.includes('you') && !f.wait && ['lead', 'watch'].includes(f.how))) {
    // no mopping up: who is left gives up now, so that no border is left when it is said
    const L = lay_down(c);
    S.crowned = c.t;
    picture(c, S.book);
    if (S.eighth && !L.length) return true; // one was uneasy for a while: that is no news
    c.tell(
      S.eighth ? 'ship' : 'eighth',
      [
        S.eighth ? 'All eight crowns are yours again.' : 'The eighth crown is yours.',
        L.length ? `${and(L)} ${L.length > 1 ? 'lay' : 'lays'} down arms, and all their land is yours.` : '',
        'No border is left on the map.',
        c.age < 7
          ? ''
          : yours(c)?.done
            ? 'The ship is waiting.'
            : 'All eight peoples send their best to the ship now: she grows three times as fast, and nobody asks for goods or gold.',
      ]
        .filter(Boolean)
        .join(' '),
      at_home(c),
      'good',
    );
    S.eighth ||= Math.round(c.t);
  }
  return true;
}

// ---------------------------------------------------------------- all crowns before the space age
// What the years in between ask of you: one decision for each age that is left. gold in incomes of the age, calm in all places.
const LEAP = {
  2: {
    text: 'Peace, and gunpowder in every cellar. What should become of it?',
    ways: [
      ['mines', 'Open the mountains with it', { stone: 400, iron: 200 }, 'Stone and iron come home by the cart.'],
      ['sky', 'Fire it into the sky', { calm: 8 }, 'A feast in every town. Calm 8 higher everywhere.'],
    ],
  },
  3: {
    text: 'The first machines do the work of a hundred. The hundred stand before your door.',
    ways: [
      ['schools', 'Build schools for them', { calm: 10, gold: -80 }, 'Costs gold. Calm 10 higher everywhere.'],
      ['faster', 'More machines, faster', { gold: 200, calm: -8 }, 'Gold pours in. Calm 8 lower everywhere.'],
    ],
  },
  4: {
    text: 'Half the generals of the world are out of work, and they still have their maps.',
    ways: [
      ['melt', 'Melt the guns', { iron: 500, calm: 6 }, 'Iron for your storehouse, and calm 6 higher.'],
      ['keep', 'Keep them, just in case', { calm: -4, men: 1 }, 'More guards in your capital. Calm 4 lower.'],
    ],
  },
  5: {
    text: 'Everybody can talk to everybody now, and everybody does. Who should decide what is true?',
    ways: [
      ['free', 'Let them talk', { calm: 5 }, 'Loud, but calm 5 higher in the end.'],
      ['one', 'One voice for all', { gold: 150, calm: -6 }, 'Orderly and rich. Calm 6 lower.'],
    ],
  },
  6: {
    text: 'The machines have begun to ask questions. The first one was: "What is it all for?"',
    ways: [
      ['stars', 'Show them the stars', { calm: 6 }, 'They begin to draw a ship. Calm 6 higher.'],
      ['work', 'Tell them to go on working', { gold: 200 }, 'They do. Gold for the chest.'],
    ],
  },
};
add_ask('stars', {
  never: true,
  late: () => {},
  gone: (c) => c.age >= 7 || crowns(c).have < 8 || !!c.ship.leap,
  answer(c, q, o) {
    const S = state(c);
    S.asked = c.t;
    if (o.id === 'now') return begin_leap(c);
    if (o.id === 'end') {
      const r = c.do({ do: 'ship', what: 'close', hand: 'answer' });
      if (r.ok) return;
      c.tell('ship', `Not yet. ${r.why} The story goes on.`, at_home(c), 'warn');
    }
    rule_on(c);
  },
});
add_ask('leap', {
  never: true,
  gone: (c, q) => c.age !== q.x.n || !c.ship.leap,
  answer(c, q, o) {
    const X = LEAP[q.x.n],
      w = X?.ways.find((x) => x[0] === o.id) || X?.ways.at(-1),
      E = w?.[2] || {},
      s = c.vault.store;
    for (const k of ['stone', 'iron']) if (E[k]) s[k] += E[k] * Math.sqrt(cost_of_age(c.age));
    if (E.gold) s.gold = Math.max(0, s.gold + gold(c, E.gold));
    if (E.calm) for (const pl of places_of(c, 'you')) pl.calm = clamp((pl.calm ?? 100) + E.calm, E.calm < 0 ? Math.min(pl.calm ?? 100, 60) : 0, 100); // a loss stops at 60 and never lifts
    const h = seat_of(c, 'you');
    if (E.men && h) for (const k of Object.keys(h.garrison).slice(0, 1)) h.garrison[k] += 40;
    state(c).leap = { n: q.x.n + 1 };
  },
});
// "On to the stars": the ages go on, twice as fast, and now and then somebody wants a crown back (pretender in power/turn.js)
function rule_on(c) {
  const S = state(c);
  if (!S.rule)
    c.tell('ship', 'On to the stars, then. All eight peoples learn and build together: both go twice as fast. But not everybody has forgotten the old crowns.', at_home(c), 'good');
  S.rule = 1;
}
// "End the story here": the book closes over a whole land. Who turns the last page may still go on
function close_story(c) {
  const S = state(c);
  picture(c, S.book);
  S.closed = c.t;
  c.play.wait.length = 0;
  c.over = 'won';
  c.tell('won', 'The whole land is one. The story of your house is written down.', at_home(c), 'good', 0);
}
function begin_leap(c) {
  const S = state(c);
  S.leap = { n: c.age };
  if (c.you.eight) c.you.eight.done = 1; // nobody breaks away from people who look up
  c.tell('ship', 'To the stars, then. The years go by like pages.', at_home(c), 'good');
}
// c.ship.leap.n = the age that is answered for. One above c.age: the next age may begin.
function leap_step(c) {
  const S = state(c),
    n = c.age;
  if (n >= 7) return void (S.leap = null);
  if (S.leap.n > n) {
    if (c.fights.some((f) => f.owner?.includes('you'))) return;
    const A = AGE[n - 1],
      R = c.research,
      P = c.projects.you;
    for (const x of A.techs) if (!has(c, x.id)) R.done.push(x.id);
    Object.assign(R, { now: '', queue: [], points: 0 });
    c._known = null;
    c._stands.clear();
    if (P?.id === A.project.id)
      Object.assign(P, { step: 4, p: 1, done: true, done_t: c.t, wait: '', road: {}, raids: {}, lost: '', trouble: 'done' });
    else {
      const past = P
        ? [...(P.past || []), { id: P.id, way: P.way || '', place: P.place, spots: P.spots || [], stops: P.stops, ways: P.ways, t: P.done_t || 0 }]
        : [];
      c.projects.you = {
        ...{
          id: A.project.id,
          step: 4,
          p: 1,
          done: true,
          done_t: c.t,
          place: seat_of(c, 'you')?.id || 'home',
          spots: [],
          got: {},
          more: 0,
          road: {},
          raids: {},
        },
        ...{ trouble: 'done', ask: 0, way: '', lost: '', wait: '', until: 0, slow: 1, t0: c.t, past },
      };
    }
    if (age_door(c).ok) c.do({ do: 'age', what: 'begin', hand: 'answer' });
    return;
  }
  const X = LEAP[n];
  if (!X) return void (S.leap.n = n + 1);
  if (asked(c, 'leap')) return;
  ask_player(c, {
    kind: 'leap',
    size: 3,
    ttl: 300,
    text: `The year ${YEARS[n - 1]} and after. ${X.text}`,
    x: { n },
    options: X.ways.map(([id, text, , help]) => ({ id, text, help })),
  });
}
function ask_stars(c) {
  const S = state(c);
  if (S.asked || !S.crowned || asked(c, 'stars')) return; // not before it is said that the eighth is yours
  ask_player(c, {
    kind: 'stars',
    size: 3,
    ttl: 600,
    text: `All eight crowns are yours, and the space age is still ${7 - c.age === 1 ? 'one age' : `${7 - c.age} ages`} away. What do you do with a whole world?`,
    options: [
      { id: 'end', text: 'End the story here', help: 'You have won. The book of your house closes over one whole land.' },
      {
        id: 'rule',
        text: 'On to the stars',
        help: 'The ages go on until your ship flies. Learning and huge projects go twice as fast. Now and then a region will rise with an army of its own.',
      },
    ], // silence means: on
  });
}

// ---------------------------------------------------------------- the last throw: a king with his back to the wall bets everything
// Not in the middle of a crisis, and once in a game. He calls in the guards of all his places, so his land lies open while he marches.
const THROW = { crowns: 5, kings: 2, call: 2 * DAY, most: 9 * DAY };
const big = (c) => {
  const s = seat_of(c, 'you'),
    P = yours(c),
    y = P && !P.done && P.step + P.p > 1 ? c.places.get(P.place) : null;
  return y?.owner === 'you' ? y : s; // the yard of the ship, else your capital
};
function throw_begins(c) {
  const S = state(c),
    K = open_kings(c);
  if (S.throw || S.eighth || c.play?.exile || !K.length || K.length > THROW.kings || crowns(c).have < THROW.crowns) return;
  if ((c.crisis && c.crisis.stage !== 'after') || asked(c, 'throw')) return;
  const l = K.sort((a, b) => strength(c, b.id) - strength(c, a.id) || (a.id < b.id ? -1 : 1))[0],
    to = big(c),
    s = seat_of(c, l.id);
  if (!to || !s || s.siege || c.fights.some((f) => f.place === s.id) || rel(c, l.id, 'you').truce > c.t) return;
  meet(c, 'you', l.id);
  const all = places_of(c, l.id).reduce((n, q) => n + count(q.garrison), 0),
    other = K[1];
  S.throw = { id: l.id, stage: 'sign', t: c.t, army: 0, to: to.id, men: all, way: '', other: other?.id || '' };
  if (!ask_throw(c)) c.tell('ship_big', throw_words(c), s.p, 'warn');
}
const throw_words = (c) => {
  const T = c.ship.throw,
    l = c.lords.get(T.id),
    other = c.lords.get(T.other),
    left = Math.round((T.t + THROW.call - c.t) / DAY);
  return `${l.name} has nothing left to lose. Every gate in the land stands open, and every man who guarded one is on the road to ${seat_of(c, l.id).name}${other ? `. ${other.name} sends gold for it` : ''}. ${left > 1 ? 'In two days' : left ? 'Within a day' : 'Any hour now'} all of them march on ${c.places.get(T.to).name}.`;
};
// asked as soon as a letter has room
function ask_throw(c) {
  const T = c.ship.throw,
    l = c.lords.get(T.id),
    to = c.places.get(T.to),
    all = T.men;
  return (T.asked = ask_player(c, {
    kind: 'throw',
    lord: l.id,
    size: 3,
    ttl: 240,
    stop: 'crisis',
    p: seat_of(c, l.id).p,
    text: throw_words(c),
    options: [
      { id: 'wait', text: `Hold ${to.name}`, help: `About ${Math.round((all * 0.85) / 10) * 10} men will come. Put your own behind the walls now.` },
      {
        id: 'strike',
        text: 'Strike while the gates are open',
        help: 'You learn of every place that stands empty. Take them before they turn around.',
      },
      {
        id: 'word',
        text: 'Offer a seat at your table',
        help: `${gold(c, 150)} gold, and one chance in two that ${l.name} kneels and keeps the crown.`,
        cost: { gold: gold(c, 150) },
      },
    ].sort((a, b) => (a.id === 'wait') - (b.id === 'wait')), // silence means: hold
  }));
}
add_ask('throw', {
  never: true,
  gone: (c, q) => c.ship.throw?.stage !== 'sign' || !c.lords.get(q.lord)?.alive,
  answer(c, q, o) {
    const T = state(c).throw,
      l = c.lords.get(T.id);
    T.way = o.id;
    if (o.id === 'word') {
      if (c.rnd() < 0.5 + rel(c, l.id, 'you').feel / 400) {
        T.stage = 'over';
        T.how = 'table';
        T.t = c.t;
        return kneel(c, l.id, 'you', 'oath');
      }
      c.tell('ship', `${l.name} sends your gold on to the soldiers. They drink to you.`, seat_of(c, l.id)?.p, 'bad');
    }
  },
});
function throw_step(c) {
  const T = c.ship.throw;
  if (!T) return throw_begins(c);
  if (T.stage === 'over') return void (T.plea === 0 && ask_plea(c, T));
  const l = c.lords.get(T.id),
    end = (how, text, good) => {
      Object.assign(T, { stage: 'over', how, t: c.t });
      if (text) c.tell('ship_big', text, seat_of(c, 'you')?.p || null, good ? 'good' : 'warn');
    };
  if (!l.alive || over_of(c, l.id)) return end(l.alive ? 'knelt' : 'fell');
  if (T.stage === 'sign') {
    if (T.asked === 0) ask_throw(c);
    if (c.t - T.t < THROW.call) return;
    const s = seat_of(c, l.id);
    if (s.siege || c.fights.some((f) => f.place === s.id)) return c.t - T.t > THROW.most ? end('shut in') : undefined;
    for (const q of places_of(c, l.id)) {
      if (q === s || q.siege || c.fights.some((f) => f.place === q.id)) continue;
      for (const k in q.garrison) {
        const n = Math.floor(q.garrison[k] * 0.8);
        if (n < 1) continue;
        q.garrison[k] -= n;
        s.garrison[k] = (s.garrison[k] || 0) + n;
      }
    }
    const units = {};
    for (const k in s.garrison) if (s.garrison[k] > 1) units[k] = Math.floor(s.garrison[k] * 0.85);
    if (!count(units)) return end('stayed'); // nobody to send: no war either
    if (!at_war(c, l.id, 'you')) war_start(c, l.id, 'you', { key: 'crisis', text: 'All or nothing' });
    const r = c.do({ do: 'army', place: s.id, units, by: l.id, name: 'The last host' }),
      a = r.ok && c.armies.get(r.id);
    if (!a) return end('stayed');
    a.food = 14;
    const to = c.places.get(T.to)?.owner === 'you' ? c.places.get(T.to) : seat_of(c, 'you'),
      go = to && c.do({ do: 'storm', army: a.id, place: to.id, by: l.id });
    if (!go?.ok) {
      c.do({ do: 'home', army: a.id, by: l.id });
      return end('stayed');
    }
    Object.assign(T, { stage: 'march', t: c.t, army: a.id, to: to.id, men: count(units) });
    if (T.way === 'strike') for (const q of places_of(c, l.id)) reveal(c, q.p, 20);
    c.tell(
      'ship_big',
      `The last host is on the road: ${T.men} men under ${l.name}, and ${to.name} is where they mean to go. Behind them the gates stand open.`,
      a.p,
      'warn',
    );
    return;
  }
  const a = c.armies.get(T.army),
    pl = c.places.get(T.to);
  if (pl?.owner === l.id)
    return end(
      'won',
      `${pl.name} has fallen to the last host. ${l.name} did not expect to be alive tonight. Take it back before they find their feet.`,
      false,
    );
  const strong = !!a && a.owner === l.id && count(a.units) > T.men * 0.25;
  if (strong && c.t - T.t < THROW.most) return;
  if (a?.fight) return;
  if (c.t - T.t >= THROW.most && a) c.do({ do: 'home', army: a.id, by: l.id });
  // out of time with a whole army: it turns back, it is not beaten
  if (strong) return end('stayed', `The last host never reached ${pl?.name || 'its mark'}. It has turned for home.`, true);
  end(
    'lost',
    `The last host is no more. ${l.name} has a crown, a few guards and no soldiers. Nothing stands between you and the end of the map.`,
    true,
  );
  l.tired = (l.tired || 0) + 40;
  // who bet everything and lost has nothing left to bargain with
  ask_plea(c, T);
}
function ask_plea(c, T) {
  const l = c.lords.get(T.id);
  if (!l?.alive || over_of(c, l.id)) return void delete T.plea;
  if (!asked(c, 'throw_end'))
    T.plea = ask_player(c, {
      kind: 'throw_end',
      lord: l.id,
      size: 3,
      ttl: 240,
      text: `${l.name} stands before your gate alone, on foot. "I had one throw. You may have the crown. I would like to keep my name."`,
      options: [
        { id: 'oath', text: 'Take the oath', help: 'Kneels to you, keeps the land and sends a fifth of the gold.' },
        { id: 'land', text: 'Take everything', help: 'All the land is yours at once. The ruler goes into exile.' },
        { id: 'no', text: 'Say nothing', help: 'You take what is left with your own hands.' },
      ],
    });
}
add_ask('throw_end', {
  never: true,
  gone: (c, q) => !c.lords.get(q.lord)?.alive || !!over_of(c, q.lord),
  answer(c, q, o) {
    if (o.id !== 'no') kneel(c, q.lord, 'you', o.id);
  },
});

// ---------------------------------------------------------------- a king's own ship
export function ship_race(c) {
  const S = state(c),
    R = S.rival;
  if (S.gone) return;
  if (!R) {
    if (c.t < RIVAL.from || crowns(c).have >= 8) return;
    const L = open_kings(c).filter((l) => c.age_of(l.id) >= 7 && l.tech.part >= RIVAL.tired && !c.projects[l.id]?.lost);
    L.sort((a, b) => (b.goal?.kind === 'ship') - (a.goal?.kind === 'ship') || strength(c, b.id) - strength(c, a.id) || (a.id < b.id ? -1 : 1));
    const l = L.find((x) => c.do({ do: 'project', what: 'start', by: x.id }).ok);
    if (!l) return;
    meet(c, 'you', l.id);
    S.rival = { id: l.id, t0: c.t, sign: 1 };
    return void c.tell(
      'ship_big',
      `${l.name} has fenced off a whole valley at ${seat_of(c, l.id).name}. Inside stands the rib of a ship as high as a hill. If she leaves before yours, the stars will not remember your name first.`,
      seat_of(c, l.id).p,
      'warn',
    );
  }
  const l = c.lords.get(R.id),
    P = c.projects[R.id];
  if (!l.alive || over_of(c, R.id) || P?.id !== 'colony') {
    if (!P || P.id === 'colony') delete c.projects[R.id];
    S.rival = null;
    c.tell('ship', `The ship of ${l.name} will never fly. Children play between her ribs.`, null, 'good');
    return;
  }
  const w = project_share(c, R.id),
    s = seat_of(c, R.id);
  if (R.pen === 0) ask_together(c, R, l); // no letter had room
  if (R.sign < 2 && w >= 0.4) {
    R.sign = 2;
    ask_together(c, R, l);
    c.tell('ship_big', `Half a ship stands at ${s.name}. Raid the yard, cut off the goods, send a spy with fire, or be quicker.`, s.p, 'warn');
  } else if (R.sign < 3 && w >= 0.75) {
    R.sign = 3;
    c.tell('ship_big', `They are filling the tanks at ${s.name}. This is the last sign: soon she goes, unless somebody stops her.`, s.p, 'warn');
  }
}
function ask_together(c, R, l) {
  if (rel(c, R.id, 'you').feel >= RIVAL.feel && !asked(c, 'together'))
    R.pen = ask_player(c, {
      kind: 'together',
      lord: R.id,
      size: 3,
      ttl: 300,
      text: `${l.name} writes: "You build a ship. I build a ship. There is one sky. Shall we be fools, or shall we go together?"`,
      options: [
        {
          id: 'yes',
          text: 'We go together',
          help: 'One ship, two peoples. The crown there is sworn to you, and a fifth of the goods comes with it.',
        },
        { id: 'no', text: 'Mine will be faster', help: 'The race goes on.' },
      ],
    });
}
add_ask('together', {
  never: true,
  gone: (c, q) => c.ship.rival?.id !== q.lord || !c.lords.get(q.lord)?.alive,
  answer(c, q, o) {
    if (o.id === 'yes') c.do({ do: 'ship', what: 'together', hand: 'answer' });
  },
});
function they_left(c, id) {
  const S = state(c),
    l = c.lords.get(id);
  if (S.gone) return;
  S.gone = id;
  S.rival = null;
  S.book.K[id] = { how: 'stars', t: Math.round(c.t) };
  ((c.dangers ||= {}).on ||= []).push({
    id: 'left',
    all: 1,
    way: 1,
    k: 1,
    t: c.t,
    until: c.t + 12 * DAY,
    x: { mood: -10, text: 'They left without us' },
  });
  c.tell(
    'ship_big',
    `They left without you. All night a light climbed over ${seat_of(c, id)?.name || 'the hills'}, and nobody in your streets said a word. Your own ship can still fly, but she will be the second.`,
    seat_of(c, id)?.p || null,
    'bad',
  );
  power_event(c, { kind: 'ship', by: id, n: 1 });
  if (l) feel_add2(c, id, 'you', 'stars', 'Was first among the stars', 10);
}

// ---------------------------------------------------------------- the end in exile
// Four bands are lost. Then only one question is left, and after it nobody comes any more.
function last_night(c) {
  const x = c.play?.exile;
  if (!x || x.bands < BANDS) return;
  if ([...c.armies.values()].some((a) => a.owner === 'you' && !a.sea)) return;
  if (x.end) return x.end > 1 ? fall(c) : undefined; // 1: they are on their way, 2: the last who followed you are dead
  x.gone = c.t; // nobody comes while you think
  if (asked(c, 'last_night')) return;
  ask_player(c, {
    kind: 'last_night',
    stop: 'end',
    size: 3,
    ttl: 600,
    text: `Four times they came to you, and four times you led them to their graves. Tonight nobody knocks. There is one old song left, and one fire.`,
    options: [
      { id: 'once', text: 'One last time', help: 'The last few who love you follow you. After them nobody will come.' },
      { id: 'down', text: 'Lay down the crown', help: 'The story of your house ends here, and is written down.' },
    ].reverse(), // silence means: once more
  });
}
add_ask('last_night', {
  never: true,
  gone: (c) => !c.play.exile,
  answer(c, q, o) {
    if (o.id === 'down') return fall(c);
    const x = c.play.exile;
    x.end = 1;
    x.gone = c.t - DAY; // fate.js brings them with its next step
  },
});
function fall(c) {
  if (c.over) return;
  const S = state(c);
  picture(c, S.book);
  S.fell = c.t;
  c.over = 'lost';
  c.tell('lost', 'The fire is out. The story of your house ends here.', null, 'bad', 0);
}

// ---------------------------------------------------------------- the launch
const LINES = {
  heir: ['Somebody must water the garden here.', 'I will look up every evening.', 'Take the old straw roof with you, a handful of it.'],
};
const why_not = (c) => {
  const S = c.ship || {},
    P = yours(c),
    K = crowns(c).have;
  if (S.flew) return 'She has flown already.';
  if (!P?.done) return 'The ship is not finished yet.';
  if (K < 8) return `She flies when all eight crowns are yours. ${K} are.`;
  if (c.fights.some((f) => f.owner?.includes('you'))) return 'Not while a battle of yours is being fought.';
  return '';
};
function crew_of(c) {
  const L = [
      state(c).lead,
      ...leaders(c)
        .filter((x) => x.pid)
        .map(({ id: _, text: __, help: ___, ...x }) => x),
    ].filter((x) => x?.name),
    out = [];
  for (const x of L) if (!out.some((o) => o.pid === x.pid)) out.push(x);
  const more = [...c.folk.values()]
    .filter((p) => lives(p) && p !== ruler(c) && !out.some((o) => o.pid === p.id))
    .sort((a, b) => (b.kin ? 1 : 0) - (a.kin ? 1 : 0) || b.skill - a.skill || (a.id < b.id ? -1 : 1));
  for (const p of more) if (out.length < 5) out.push(face_of(p, p.kin ? 'family' : 'council'));
  return out.slice(0, 5);
}
function launch(c) {
  const S = state(c);
  S.crew = crew_of(c);
  S.stay = LINES.heir[Math.floor(c.rnd() * LINES.heir.length)];
  S.flew = c.t;
  S.first = !S.gone;
  S.gone ||= 'you';
  S.rival = null;
  picture(c, S.book);
  c.play.wait.length = 0;
  c.over = 'won';
  c.tell('won', 'She flies.', ship_at(c), 'good', 0);
  power_event(c, { kind: 'ship', by: 'you', n: S.first ? 1 : 2 });
}
add_ask('launch', {
  never: true,
  late: () => {},
  gone: (c) => !!why_not(c) && !/battle/.test(why_not(c)),
  answer(c, q, o) {
    if (o.id === 'wait') state(c).asked_go = c.t + 2 * DAY;
  },
});
function ready_step(c, P) {
  const S = state(c);
  if (!S.ready) {
    S.ready = c.t;
    for (const x of P.spots) if (x.part) S.parts[x.part] ||= { place: x.place, t: Math.round(c.t) };
    if (crowns(c).have < 8)
      c.tell(
        'ship_big',
        `The ship is whole. She stands on her legs in the evening sun and waits. She flies on the day the eighth crown is yours.`,
        ship_at(c),
        'good',
      );
  }
  if (why_not(c) || asked(c, 'launch') || c.t < (S.asked_go || 0)) return;
  ask_player(c, {
    kind: 'launch',
    stop: 'end',
    size: 3,
    ttl: 600,
    p: ship_at(c),
    text: new_words(c, [
      `Everything is ready. ${S.lead?.name ? `${S.lead.name} has said goodbye twice. ` : ''}The square before the old castle is full of people, and nobody speaks. She waits for your word.`,
      'The ship is ready, and the tanks are full. The people in the square have brought blankets and soup. Shall she fly?',
      'She still stands there, every morning a little more beautiful. The crew asks: today?',
    ]),
    options: [
      { id: 'go', text: 'Let her fly', help: 'The great last act of your house. Afterwards you can play on.', cmd: { do: 'ship', what: 'launch' } },
      { id: 'wait', text: 'Not yet', help: 'She waits. They will ask you again in two days.' },
    ],
  });
}

export const SHIP_ops = {
  weight: { ship: 3 },
  ship(c, cmd, by) {
    if (!c.full || by !== 'you') return no('Only you can say that.');
    if (cmd.what === 'launch') {
      const why = why_not(c);
      return why ? no(why) : { ok: true, cost: {}, act: () => launch(c) };
    }
    if (cmd.what === 'stars') {
      if (c.age >= 7) return no('The space age is here.');
      if (crowns(c).have < 8) return no('First all eight crowns must be yours.');
      if (c.ship.leap) return no('The years are going by already.');
      return { ok: true, cost: {}, why: 'One decision for each age, then the ship.', act: () => begin_leap(c) };
    }
    if (cmd.what === 'close') {
      if (c.over) return no('The story is over.');
      if (c.age >= 7) return no('Now the story ends when the ship flies.');
      if (crowns(c).have < 8) return no('First all eight crowns must be yours.');
      if (c.fights.some((f) => f.owner?.includes('you'))) return no('Not while a battle of yours is being fought.');
      return { ok: true, cost: {}, act: () => close_story(c) };
    }
    if (cmd.what === 'on') {
      if (!c.ship.closed || c.over !== 'won' || c.ship.flew) return no('The story goes on already.');
      return {
        ok: true,
        cost: {},
        act() {
          c.over = '';
          c.ship.closed = 0;
          rule_on(c);
        },
      };
    }
    if (cmd.what === 'together') {
      const id = c.ship.rival?.id;
      if (!id) return no('Nobody else builds a ship.');
      if (rel(c, id, 'you').feel < RIVAL.feel) return no(`${c.who(id)} does not trust you enough.`);
      return {
        ok: true,
        cost: {},
        act() {
          const P = yours(c),
            S = state(c);
          delete c.projects[id];
          S.rival = null;
          S.mates = id;
          kneel(c, id, 'you', 'oath');
          if (P && !P.done) for (const k in PROJECT.colony.whole) P.got[k] = (P.got[k] || 0) + PROJECT.colony.whole[k] / 5;
        },
      };
    }
    if (cmd.what === 'end')
      return c.play?.exile
        ? { ok: true, cost: {}, why: 'The story of your house ends here.', act: () => fall(c) }
        : no('You still have a land to rule.');
    return no('What should they do?');
  },
};

// ---------------------------------------------------------------- every two seconds
export function ship_step(c) {
  if (!c.full || !c.ship || !c.play || c.play.open?.on) return;
  const S = state(c),
    P = yours(c);
  read_reports(c, S.book);
  if (c.t >= S.book.T) picture(c, S.book);
  if (S.flew || c.over) return;
  last_night(c);
  if (c.play.exile || c.over) return;
  throw_step(c);
  const all = eight(c);
  if (c.age < 7) {
    if (S.leap && all) leap_step(c);
    else if (S.leap) S.leap = null;
    else if (all) ask_stars(c);
    return;
  }
  S.leap = null;
  S.rule = 0;
  ship_race(c);
  if (!P) return;
  if (P.done) return ready_step(c, P);
  for (let i = 0; i < P.step; i++) if (P.spots[i]?.part) S.parts[P.spots[i].part] ||= { place: P.spots[i].place, t: Math.round(c.t) };
  for (const k in S.parts) if (!P.spots.some((x, i) => x.part === k && i < P.step)) delete S.parts[k]; // the place is lost, and the part with it
  if (all) crowned_help(c, P);
  deed_step(c, P);
}
on_slot('ship_step', ship_step);

// ---------------------------------------------------------------- the book: what is written down while it happens
const LETTER = (c, o) => (!o ? '0' : o === 'you' ? 'y' : c.lords.has(o) ? (over_of(c, o) === 'you' ? 'v' : String(KINGDOM_IDS.indexOf(o) + 1)) : 'r');
function picture(c, B) {
  B.T = c.t + EVERY;
  const s = c
    ._list()
    .map((q) => LETTER(c, q.owner))
    .join('');
  if (B.S.at(-1)?.[2] === s && B.S.at(-1)[1] === c.age) return;
  B.S.push([Math.round(c.t), c.age, s]);
  if (B.S.length <= PICS) return;
  // the one that is least missed goes: the shortest time to the one before, never the first of an age
  let k = 1;
  for (let i = 2; i < B.S.length - 1; i++)
    if (B.S[i][1] === B.S[i - 1][1] && (B.S[k][1] !== B.S[k - 1][1] || B.S[i][0] - B.S[i - 1][0] < B.S[k][0] - B.S[k - 1][0])) k = i;
  B.S.splice(k, 1);
}
export function snap_at(c, i) {
  const x = c.ship.book?.S[i],
    out = new Map();
  if (x) c._list().forEach((q, j) => out.set(q.id, { 0: '', y: 'you', v: 'oath', r: 'rebels' }[x[2][j]] ?? KINGDOM_IDS[+x[2][j] - 1] ?? ''));
  return out;
}
const page = (B, n) => (B.A[n] ||= { won: 0, lost: 0, took: [], fell: [], best: null, worst: null });
// c.reports keeps six fights: each is read once
function read_reports(c, B) {
  for (const R of c.reports) {
    if (R.id <= B.r) continue;
    B.r = R.id;
    const A = page(B, c.age),
      x = { where: R.where, foe: R.foe, had: [...R.had], fell: [...R.fell], guess: R.guess ?? null, t: Math.round(R.t), kind: R.kind };
    R.won ? A.won++ : A.lost++;
    // the best win is the one nobody would have bet on; without a guess the numbers say it
    const odds = (y) => y.guess ?? Math.round((100 * y.had[0]) / Math.max(1, y.had[0] + y.had[1]));
    if (R.won && R.had[1] >= 8 && (!A.best || odds(x) < odds(A.best))) A.best = x;
    if (!R.won && (!A.worst || x.fell[0] > A.worst.fell[0])) A.worst = x;
  }
}
const ENDS = { oath: 'oath', land: 'exile', spare: 'governor', end: 'prison' };
on_event('book', (c, e) => {
  if (!c.ship || !c.full) return;
  const S = state(c),
    B = S.book,
    A = () => page(B, c.age),
    put = (L, x, most = 8) => {
      if (!L.includes(x)) L.push(x);
      if (L.length > most) L.shift();
    };
  if (e.kind === 'age' && e.by === 'you') picture(c, B);
  else if (e.kind === 'taken') {
    const q = c.places.get(e.place);
    if (!q || q.kind === 'site' || q.kind === 'village') return;
    if (e.by === 'you') put(A().took, q.id);
    else if (e.to === 'you') put(A().fell, q.id);
  } else if (e.kind === 'fallen' || e.kind === 'yielded') {
    // who fell: by or to, whichever is a king that no longer rules freely
    const id = [e.by, e.to].find((o) => c.lords.has(o) && (e.kind === 'yielded' ? o === e.by : !c.lords.get(o).alive)),
      over = e.kind === 'yielded' ? e.to : [e.by, e.to].find((o) => o !== id) || '';
    if (id) B.K[id] = { how: e.kind === 'yielded' ? ENDS[e.x?.pick] || 'oath' : 'fell', by: over, t: Math.round(c.t) };
  } else if (e.kind === 'project_done' && e.x?.id === 'colony' && e.by !== 'you') they_left(c, e.by);
});
// decide.js hands in what you answered to a big question
function written(c, q, o) {
  if (!c.full || !c.ship || (q.size || 1) < 3 || q.kind === 'launch') return;
  const B = state(c).book,
    first = (q.text.match(/^[^.!?]+[.!?]/) || [q.text])[0];
  B.said.push([Math.round(c.t), c.age, q.lord ? `${c.who(q.lord)}: ${first}` : first, o.text]);
  // three for each age are enough
  const same = B.said.filter((x) => x[1] === c.age);
  if (same.length > 3) B.said.splice(B.said.indexOf(same[1]), 1);
}
hand_in({ written });

// ---------------------------------------------------------------- for the pages
export function parts(c) {
  const P = yours(c);
  return PARTS.map((x) => {
    const i = P ? P.spots.findIndex((s) => s.part === x.id) : -1,
      done = !!P && i >= 0 && (P.done || i < P.step);
    return {
      ...{ id: x.id, name: x.name, regions: x.regions, place: i >= 0 ? P.spots[i].place : '', done, on: i >= 0 && !done },
      p: done ? 1 : i === P?.step ? P.p : 0,
      deed: i === P?.step && P?.p >= HOLD && !done ? P.hold || '' : '',
    };
  });
}
export function ship_view(c) {
  const S = c.ship || {},
    why = why_not(c);
  return {
    ...{ ready: !!yours(c)?.done, can: !why, why, crowned: !!S.crowned, flew: !!S.flew, lead: S.lead || null },
    rival: S.rival ? { id: S.rival.id, share: project_share(c, S.rival.id) } : null,
    stars: c.age < 7 && !S.leap && !!S.rule && crowns(c).have >= 8,
  };
}
const many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`;
const name_of = (c, id) => c.places.get(id)?.name || 'a place';
const line_best = (c, b) =>
  `${b.where[0].toUpperCase()}${b.where.slice(1)}: ${many(b.had[0], 'man', 'men')} of yours beat ${b.had[1]}${c.lords.has(b.foe) ? ` of ${KINGDOMS[b.foe].name}` : ''}${b.guess !== null && b.guess < 50 ? `. Only ${b.guess} in 100 would have bet on you` : ''}.`;
const KING_END = {
  fell: (c, l, x) => (x.by === 'you' ? 'Lost everything to you.' : `Was swallowed by ${c.who(x.by)}.`),
  oath: (c, l, x) => (x.by === 'you' ? 'Knelt before you and kept the crown.' : `Knelt before ${c.who(x.by)}.`),
  exile: () => 'Went into exile with one trunk and no answer.',
  governor: () => 'Ruled on in your name.',
  prison: () => 'Died in your prison, and was never spoken of at your table.',
  stars: () => 'Left for the stars before anybody else.',
};
// An age without a battle has its own news: what was learned, who was born, what was built. Never an empty page
function quiet_age(c, n, t0, t1) {
  const some = (L, k) => (L.length > k ? `${L.slice(0, k).join(', ')} and ${L.length - k} more` : list(L)),
    learned = techs_of(n).filter((t) => has(c, t.id)).map((t) => t.name), // prettier-ignore
    s0 = Math.floor(t0 / Defs.CITY.day / Defs.CITY.season),
    s1 = Math.floor(t1 / Defs.CITY.day / Defs.CITY.season),
    kin = (c.house?.tree || []).map((e) => c.folk.get(e.id)).filter(Boolean),
    born = kin.filter((p) => p.born >= Math.max(1, s0) && p.born <= s1).map((p) => p.name),
    built = new Map();
  for (const q of c.land.pieces.values()) {
    const H = q.kind === 'house' && !q.dead && Object.hasOwn(Defs.HOUSE, q.sub) && Defs.HOUSE[q.sub];
    if (H && (H.age || 1) === n && n > 1 && c.places.get(q.place)?.owner === 'you') built.set(H.name, (built.get(H.name) || 0) + 1);
  }
  const L = [
    learned.length ? `Learned: ${some(learned, 5)}.` : '',
    born.length ? `Born in the house: ${some(born, 5)}.` : '',
    built.size ? `Built: ${some([...built].sort((a, b) => b[1] - a[1]).map(([t, k]) => (k > 1 ? `${t} (${k})` : t)), 5)}.` : '', // prettier-ignore
  ].filter(Boolean);
  if (!L.length) L.push(`${Math.round(places_of(c, 'you').reduce((s, q) => s + (q.people || 0), 0)).toLocaleString('en-US')} people lived, worked and grew old in your land.`);
  return L;
}
export function story(c) {
  const S = c.ship,
    B = S.book || { S: [], A: {}, K: {}, said: [] },
    won = c.over === 'won' || !!S.flew,
    H = c.house,
    at = c.play.arc.age_t,
    ages = [];
  for (let n = 1; n <= c.age; n++) {
    const t0 = at[n - 1] ?? 0,
      t1 = n < c.age ? (at[n] ?? c.t) : c.t,
      d0 = Math.floor(t0 / DAY),
      d1 = Math.floor(t1 / DAY),
      A = B.A[n] || { won: 0, lost: 0, took: [], fell: [], best: null, worst: null },
      R = c.annals.filter(
        (x) =>
          x.from <= d1 &&
          (!x.to || x.to >= d0) &&
          (x.from >= d0 - 1 || n === 1 || c.annals.filter((y) => y.from >= d0 - 1 && y.from <= d1).length === 0),
      ),
      who = R[0],
      lines = R.flatMap((x) => x.lines.filter((l) => l.day >= d0 && l.day <= d1).map((l) => ({ ...l, who: x.name })))
        .sort((a, b) => b.w - a.w || a.day - b.day)
        .slice(0, 4)
        .sort((a, b) => a.day - b.day),
      P = [...(c.projects?.you?.past || []), c.projects?.you].filter(Boolean).find((x) => PROJECT[x.id]?.age === n && (x.done || x.t !== undefined)),
      pics = B.S.map((x, i) => [x, i])
        .filter(([x]) => x[1] === n)
        .map(([, i]) => i);
    ages.push({
      ...{ n, name: AGE[n - 1].name, year: YEARS[n - 1], pics },
      ruler: who ? { id: who.ruler, name: who.name, word: who.word || '', end: who.end || '', more: R.slice(1).map((x) => x.name) } : null,
      lines: lines.map((l) => l.text),
      said: B.said.filter((x) => x[1] === n).map((x) => ({ q: x[2], a: x[3] })),
      facts: [
        ...(A.won + A.lost ? [`${many(A.won, 'battle')} won, ${A.lost} lost.`] : ['Peace: no battle worth the name.', ...quiet_age(c, n, t0, t1)]),
        A.best ? line_best(c, A.best) : '',
        A.took.length ? `Taken: ${list(A.took.slice(0, 5).map((id) => name_of(c, id)))}.` : '',
        A.fell.length ? `Lost: ${list(A.fell.slice(0, 4).map((id) => name_of(c, id)))}.` : '',
        !A.best && A.worst ? `The worst day was at ${A.worst.where}: ${many(A.worst.fell[0], 'man', 'men')} did not come home.` : '',
        P && !P.lost ? `${PROJECT[P.id].name} was built.` : '',
      ].filter(Boolean),
      trophies: (c.trophies || []).filter((x) => x.age === n).map((x) => ({ id: x.id, name: x.name, from: x.from || '' })),
    });
  }
  const kings = [...c.lords.values()].map((l) => {
    const x = B.K[l.id],
      free = l.alive && !over_of(c, l.id),
      met = rel(c, 'you', l.id).met;
    return {
      ...{ id: l.id, name: l.name, land: KINGDOMS[l.id].name, hate: c.nemesis?.who === l.id },
      text:
        !met && free && !x
          ? 'Never met you.'
          : free && x?.how !== 'stars'
            ? won
              ? 'Was free to the last day.'
              : 'Still rules.'
            : x
              ? KING_END[x.how](c, l, x)
              : l.alive
                ? KING_END.oath(c, l, { by: over_of(c, l.id) })
                : 'Is gone, and nobody wrote down how.',
      when: x ? `year ${1 + Math.floor(x.t / DAY / (Defs.CITY.season * 4))}` : '',
    };
  });
  const own = places_of(c, 'you').filter((q) => q.kind !== 'site'),
    best = Object.values(B.A)
      .map((A) => A.best)
      .filter(Boolean)
      .sort((a, b) => (a.guess ?? 100) - (b.guess ?? 100))[0],
    W = Object.values(B.A).reduce((n, A) => [n[0] + A.won, n[1] + A.lost], [0, 0]),
    people = Math.round(own.reduce((n, q) => n + q.people, 0));
  const sums = [
    [`${many(Math.max(1, Math.round((c.play.beat.pc / 3600) * 10) / 10), 'hour')}`, 'of your own time'],
    [String(W[0]), 'battles won'],
    [String(W[1]), 'battles lost'],
    [String(c.count.taken), 'places taken'],
    [String(c.count.fell), 'places lost'],
    [String(c.annals.length), c.annals.length === 1 ? 'ruler' : 'rulers of one house'],
    [String((c.trophies || []).length), 'trophies in the square'],
    [people.toLocaleString('en-US'), 'people call it home'],
  ];
  return {
    how: won ? (S.first ? 'first' : S.flew ? 'second' : 'won') : 'lost',
    name: H?.name || '',
    me: c.me,
    ages,
    kings,
    sums,
    best: best ? line_best(c, best) : '',
    last: last_page(c, won, people),
  };
}
function last_page(c, won, people) {
  const S = c.ship,
    L = [],
    N = c.nemesis?.who && c.lords.get(c.nemesis.who);
  if (!won) {
    const x = c.play.exile,
      r = ruler(c);
    L.push(
      `${r?.name || 'The last of the house'} died in a borrowed bed${x?.at ? `, not far from ${name_of(c, x.at)}` : ''}. There was a spear in the corner and nobody to carry it.`,
      c.trophies?.length
        ? `The trophies were sold one by one. ${c.trophies[0].name} went for the price of a goose.`
        : 'There was not much to divide.',
      N?.alive ? `${N.name} asked for a moment of silence, and is said to have kept it.` : 'The kings who are left still argue about the borders.',
      `In ${name_of(c, seat_id(c))} they say the gate is never quite shut at night. Just in case.`,
    );
    return { title: 'The gate that stays open', lines: L };
  }
  if (!S.flew) {
    const r = ruler(c);
    L.push(
      `In the year ${YEARS[c.age - 1]} ${r?.name || 'the last ruler'} tried on eight crowns, one after the other, and then put them all in one chest. They were heavy.`,
      'The border stones were dug out and used for a bridge. It is a good bridge.',
    );
    if (N) L.push(N.alive ? `${N.name} came to dinner that winter, said nothing all evening, and asked for more soup.` : `${N.name} is a name in a song now. The song is kinder than the war was.`);
    if (c.trophies?.length) L.push(`${c.trophies[0].name} still stands on the square, and children ask what it was for.`);
    L.push(
      'Nobody had touched the stars. They were left for somebody else to count.',
      `${people.toLocaleString('en-US')} people went to bed without looking at the gate. Somebody had to feed the geese in the morning.`,
    );
    return { title: 'One land', lines: L };
  }
  const M = S.lead,
    he = M?.sex === 'f' ? 'She' : 'He';
  L.push(
    S.first
      ? 'She was the first ship that ever left this world, and she carried your sign.'
      : `She was the second ship. ${c.lords.get(S.gone)?.name || 'Another'} had gone before her, and the first page of the book is not yours.`,
  );
  if (M?.name)
    L.push(
      M.what === 'heir'
        ? `${M.name} led them, and took a handful of straw from the roof of the old castle.`
        : `${M.name} led them. ${he} did not look back, and everybody saw that ${he.toLowerCase()} wanted to.`,
    );
  const way = yours(c)?.way;
  L.push(
    way === 'draw'
      ? 'They had drawn lots, so there were bakers on board, and thieves, and one very old horse trader.'
      : way === 'best'
        ? 'Only the best had been chosen. They argued for the first forty years.'
        : 'Two thousand went. Ten times as many had asked.',
  );
  for (const k of ['hull', 'life', 'drive']) {
    const w = DEEDS[k].ways.find((x) => x.id === S.how?.[k]);
    if (w?.story) L.push(w.story);
  }
  if (S.mates) L.push(`Two flags were painted on her side: yours, and that of ${KINGDOMS[S.mates].name}.`);
  L.push(`They slept for ${S.late ? 'two hundred and twelve' : 'a hundred and four'} years and woke above ${WORLDS[S.world] || WORLDS.green}.`);
  L.push(`Behind them ${people.toLocaleString('en-US')} people went back to work. Somebody had to feed the geese.`);
  return { title: S.first ? 'The first ship' : 'The second ship', lines: L };
}

// ---------------------------------------------------------------- a test player: the letters are answered elsewhere; here is what the deeds need
export function bot_ship(c, style = 'steady') {
  if (!c.full || style === 'idle') return null;
  const S = c.ship,
    D = S.deed;
  if (ship_view(c).stars) return c.do({ do: 'ship', what: 'stars' });
  if (!why_not(c) && !asked(c, 'launch')) return c.do({ do: 'ship', what: 'launch' });
  if (!D) return null;
  const pl = c.places.get(D.place);
  if (D.men && count(pl.garrison) < D.men) {
    const a = [...c.armies.values()]
      .filter((x) => x.owner === 'you' && !x.sea && !x.fight && x.order?.place !== pl.id)
      .sort((x, y) => Math.hypot(x.p.x - pl.p.x, x.p.y - pl.p.y) - Math.hypot(y.p.x - pl.p.x, y.p.y - pl.p.y))[0];
    if (a) return c.do({ do: 'home', army: a.id, place: pl.id });
  }
  return null;
}
