// The house that rules: who sits in the chair, marriages, children, the heir, illness and death, what a ruler leaves behind (c.annals).
// folk_step runs once a second, day_turn once a day. A season is a year of life: 38 at the start, so most first rulers die in the fifth year of the game.
import { lady } from './marches.js';
import { Defs } from './defs.js';
import { stands, count } from './city.js';
import { feel_add } from './lords.js';
import {
  rnd,
  pick,
  between,
  home,
  season_n,
  age,
  grown,
  alive,
  ADULT,
  adult,
  person,
  join,
  tell_of,
  tie,
  untie,
  tie_of,
  wife_of,
  feud_of,
  sway,
  fade,
  feel_now,
  leaf,
  face_of,
  free_name,
  turn,
  rename,
  some_traits,
  holder,
  work_of,
  take_post,
  leave_post,
  settle_home,
  ruler,
  reign,
  TRAITS,
  JOBS,
  JOB_IDS,
  he,
  him,
  his,
  He,
  the,
  child_word,
  kin_word,
  soldiers_home,
} from './people.js';
import { ask_soon, later } from './tales.js';
import { feast_step } from './feast.js';
import { seat_id } from './seat.js';
import { power_event } from './slots.js';
import { great } from './scenes.js';
import { KIN, n_many } from './leaf.js';

const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  no = (why) => ({ ok: false, why }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const RISK = { win: [0.02, 0.08], lose: [0.12, 0.3] }; // [falls, is wounded] when the ruler leads, by how the fight ends
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
export const kin_of = (c) => c.house.tree.map((e) => c.folk.get(e.id)).filter(alive);
export const children = (c, p) =>
  kin_of(c)
    .filter((q) => q.of?.includes(p.id))
    .sort((a, b) => a.born - b.born);
export const entry = (c, p) => c.house.tree.find((e) => e.id === p.id);
export const when_was = (c, day) => `${C.seasons[Math.floor(day / C.season) % 4]} of year ${Math.floor(day / (C.season * 4)) + 1}`;

// ---------------------------------------------------------------- the chronicle
export function annal(c, text, w = 1) {
  let A = c.annals.at(-1);
  if (!A || !text) return;
  if (A.lines.some((l) => l.text === text && c.day - l.day < 12)) return;
  A.lines.push({ day: c.day, text, w });
  if (A.lines.length > 16) {
    let k = 0;
    A.lines.forEach((l, i) => {
      if (l.w < A.lines[k].w) k = i;
    });
    A.lines.splice(k, 1);
  }
}
export function open_annal(c) {
  const r = ruler(c),
    h = home(c);
  c.annals.push({
    ruler: r.id,
    name: r.name,
    from: c.day,
    age: age(c, r),
    to: 0,
    died: 0,
    end: '',
    word: '',
    lines: [],
    had: { people: Math.floor(h.people), won: c.count.won, lost: c.count.lost, taken: c.count.taken, fell: c.count.fell },
  });
}
export function close_annal(c, how) {
  if (!c.annals.length) open_annal(c); // a new age before the first step of the house
  const A = c.annals.at(-1),
    r = c.folk.get(A.ruler),
    h = home(c),
    q = A.had,
    years = age(c, r) - A.age,
    t = (k) => r.traits.includes(k);
  A.to = c.day;
  A.died = age(c, r);
  A.end = how;
  A.word =
    years < 4
      ? 'the Brief'
      : c.held.castles && c.count.won - q.won > 8
        ? 'the Bold'
        : c.count.fell - q.fell > 3
          ? 'the Unlucky'
          : h.people > q.people * 3 && h.people > 150
            ? 'the Builder'
            : A.died > 64
              ? 'the Old'
              : t('kind')
                ? 'the Kind'
                : t('greedy')
                  ? 'the Tight-fisted'
                  : t('merry')
                    ? 'the Merry'
                    : t('hard')
                      ? 'the Hard'
                      : t('patient')
                        ? 'the Patient'
                        : t('hot')
                          ? 'the Loud'
                          : 'the Steady';
}
// What the ruler lived through, read off the state of the campaign, so that nothing else has to report it.
function watch(c) {
  const H = c.house,
    mine = c
      ._list()
      .filter((q) => q.owner === 'you')
      .map((q) => q.id),
    war = [...c.lords.values()].filter((l) => l.alive && l.at_war).map((l) => l.id),
    h = home(c);
  if (!H.seen) {
    H.seen = {
      mine,
      war,
      top: [100, 250, 500, 1000, 2000].filter((n) => h.people >= n).length,
      last: c.last_war,
      over: c.over,
      won: c.count.won,
      lost: c.count.lost,
    };
    return;
  }
  const S = H.seen;
  for (const id of mine)
    if (!S.mine.includes(id)) {
      const q = c.places.get(id),
        big = q.kind === 'castle';
      annal(
        c,
        q.kind === 'village' && q.rule === 'local' && count(q.garrison) > 14 ? `${q.name} joined of its own will.` : `Took ${q.name}.`,
        big ? 6 : q.kind === 'site' ? 1 : 2.5,
      );
      if (big)
        for (const p of c.folk.values()) if (alive(p) && p.from === id) sway(c, p, '!home', `You took ${q.name}, where ${he(p)} was born`, -40);
    }
  for (const id of S.mine)
    if (!mine.includes(id)) {
      annal(c, `Lost ${c.places.get(id).name}.`, c.places.get(id).kind === 'castle' ? 5 : 2);
      H.fell = c.day;
    }
  for (const id of war)
    if (!S.war.includes(id)) {
      if (!c.last_war) annal(c, `War with ${c.lords.get(id).short}.`, 1.5);
      for (const p of c.folk.values())
        if (alive(p)) {
          if (p.from === id && !p.away) sway(c, p, '!war', `You are at war with ${his(p)} family`, -14);
          if (p.away === id && !c.full) sent_home(c, p, id);
        }
    }
  for (const id of S.war) if (!war.includes(id) && c.lords.get(id).alive && !c.last_war) annal(c, `Peace with ${c.lords.get(id).short}.`, 1.5);
  const top = [100, 250, 500, 1000, 2000].filter((n) => h.people >= n).length;
  if (top > S.top) {
    annal(
      c,
      [
        '',
        'A hundred people lived here, and most of them knew each other.',
        'There were 250 people, and the first two who had never met.',
        'Five hundred people. The gate had to be made wider.',
        'A thousand people. Somebody drew a map of the streets, and got lost with it.',
        'Two thousand people lived here.',
      ][top],
      3,
    );
    S.top = top;
  }
  if (c.last_war !== S.last && c.last_war === 2) annal(c, 'The last war began.', 6);
  if (c.over === 'won' && S.over !== 'won') annal(c, 'The land bowed to the house of ' + H.name + '.', 9);
  if (c.count.won > S.won) H.won = c.day;
  if (c.count.lost > S.lost) H.lost = c.day;
  if (c.season === 3 && h.hungry > 0.3 && S.hungry !== c.year) {
    S.hungry = c.year;
    annal(c, `A hungry winter in year ${c.year}.`, 4);
  }
  Object.assign(S, { mine, war, last: c.last_war, over: c.over, won: c.count.won, lost: c.count.lost });
}
// The whole story as lines of text, for the end of the game.
export function saga(c) {
  const out = [];
  for (const A of c.annals) {
    const p = c.folk.get(A.ruler),
      kids = p ? c.house.tree.filter((e) => e.of.includes(p.id)) : [];
    out.push({
      head: `${A.name}${A.word ? ' ' + A.word : ''}`,
      sub: A.to ? `Ruled from ${when_was(c, A.from)} to ${when_was(c, A.to)}. ${A.end}` : `Has ruled since ${when_was(c, A.from)}.`,
      lines: A.lines.map((l) => ({ when: when_was(c, l.day), text: l.text })),
      kids: kids.map((e) => e.name),
    });
  }
  return out;
}

// ---------------------------------------------------------------- once a second, once a day
export function folk_step(c) {
  const H = c.house;
  if (!H) return;
  if (!c.annals.length) open_annal(c);
  watch(c);
  lead_step(c);
  feast_step(c);
  H.rites = H.rites.filter((r) => c.t < r.t1);
  if (H.day !== c.day) {
    H.day = c.day;
    if (c.full) KIN.house_day(c);
    else day_turn(c);
  }
}
function day_turn(c) {
  const H = c.house,
    D = c.day % C.season;
  for (const p of [...c.folk.values()]) {
    if (!alive(p)) continue;
    fade(p);
    settle_home(c, p);
    if (p.ill) ill_day(c, p);
  }
  for (const p of c.folk.values()) if (alive(p)) feel_now(c, p);
  if (H.shock && c.t > H.shock.t + H.shock.days * C.day) H.shock = null;
  if (H.toll && c.t > H.toll.until) H.toll = null;
  if (D === 0) year_turn(c);
  else if (D === 1) meet(c);
  else sick(c);
  const kin = kin_of(c);
  if (H.regent && grown(c, ruler(c))) {
    const g = c.folk.get(H.regent);
    H.regent = '';
    c.tell(
      'family',
      `${ruler(c).name} is ${ADULT} and rules alone from today.${alive(g) ? ` ${g.name} handed over the seal and looked ten years younger.` : ''}`,
      home(c).p,
      'good',
    );
    annal(c, `Of age, and ruled alone.`, 3);
    H.shock = null;
  }
  if (H.regent && !alive(c.folk.get(H.regent))) H.regent = regent_for(c)?.id || '';
  if (!kin.length) return;
}

function year_turn(c) {
  const H = c.house,
    r = ruler(c),
    h = home(c),
    S = season_n(c);
  for (const p of [...c.folk.values()]) {
    if (!alive(p)) continue;
    const a = age(c, p);
    if (p.job && a < 55 && p.skill < 9 && rnd(c) < 0.13) p.skill++;
    if (p === r && a < 60 && p.skill < 8 && rnd(c) < 0.22) {
      p.skill++;
      p.learned = (p.learned || 0) + 1;
      if (p.learned === 1) tell_of(c, p, 'Learned something about ruling, mostly by getting it wrong.');
      if (p.learned === 3) tell_of(c, p, 'Began to be good at it.');
    }
    if (p.of && a >= 7 && a < 14 && !p.raised) ask_soon(c, 'raise', { a: p.id }, 1);
    if (p.kin && a >= 15 && p.raised === undefined) p.raised = 'home';
    if (p.of && !p.grown && a >= ADULT) come_of_age(c, p);
    if (
      S > H.safe &&
      a >= (p === r ? 46 : 54) &&
      !p.ill &&
      rnd(c) <
        Math.min(0.6, 0.05 * Math.exp(0.13 * (a - (p === r ? 46 : 54)))) * (p.traits.includes('strong') ? 0.5 : p.traits.includes('sickly') ? 1.6 : 1)
    )
      fall_ill(c, p, 'age');
    if (p.free !== undefined && !p.job && !p.kin && S - p.free > 3) {
      p.gone = c.day;
      if (p.feels['!post']) later(c, 'old_servant', 8, 16, { a: p.id, n: p.name, sex: p.sex });
    }
    if (!p.job && !p.kin && p.free === undefined) p.free = S;
  }
  births(c);
  offers_turn(c);
  if (r && !H.regent && !alive(c.folk.get(H.heir)) && age(c, r) >= 42 && heirs(c).length > 1 && S - (H.asked_heir ?? -9) > 4) {
    H.asked_heir = S;
    ask_soon(c, 'heir', {}, 1);
  }
  for (const p of kin_of(c))
    if (p !== r && p.feels['!passed'] && p.feels['!passed'].n < -14 && p.mood < 45 && grown(c, p) && !p.away && !p.turned && rnd(c) < 0.5) {
      p.turned = 1;
      ask_soon(c, 'passed_over', { a: p.id }, 1);
    }
  // somebody with a deep grudge, close to your table
  if (r && S > H.safe + 2 && !H.cup)
    for (const p of c.folk.values())
      if (alive(p) && p !== r && !p.away && p.mood < 24 && grown(c, p) && Object.keys(p.feels).some((k) => k[0] === '!') && rnd(c) < 0.4) {
        H.cup = S;
        ask_soon(c, 'cup', { a: p.id }, 2);
        break;
      }
  if (H.cup && S - H.cup > 6) H.cup = 0;
  // those who are long gone, and nobody of the family, are forgotten
  for (const p of [...c.folk.values()])
    if (!p.kin && !entry(c, p) && ((p.dead && S - p.dead.s > 6) || (p.gone && c.day - p.gone > 40))) {
      c.folk.delete(p.id);
      for (const q of c.folk.values()) q.ties = q.ties.filter((t) => t.to !== p.id);
    }
  for (const p of c.folk.values()) if (p.dead && p.feels && Object.keys(p.feels).length) p.feels = {};
}
// How people come to like each other, or not.
function meet(c) {
  const L = [...c.folk.values()].filter((p) => alive(p) && grown(c, p) && !p.away && p.id !== c.house.ruler);
  if (L.length < 4) return;
  for (const a of L)
    for (const t of a.ties)
      if (t.kind === 'feud') {
        t.n -= 2.5;
        if (t.n < 6) {
          const b = c.folk.get(t.to);
          if (b) untie(a, b, 'feud');
          break;
        }
      }
  const a = pick(c, L),
    b = pick(
      c,
      L.filter((x) => x !== a && !(a.of && x.of && a.of.some((q) => x.of.includes(q))) && !tie_of(a, x.id)),
    );
  if (!b) return;
  const x = rnd(c),
    free = !wife_of(c, a) && !wife_of(c, b),
    hot = (p) => p.traits.includes('hot') || p.traits.includes('proud') || p.traits.includes('greedy');
  if (free && a.sex !== b.sex && !a.kin && !b.kin && Math.abs(age(c, a) - age(c, b)) < 14 && x < 0.5) {
    tie(c, a, b, 'love', 60);
    tell_of(c, a, `Is seen a good deal with ${the(b)}.`);
    tell_of(c, b, `Is seen a good deal with ${the(a)}.`);
  } else if (x < 0.32 + (hot(a) || hot(b) ? 0.2 : 0) && c.house.day > 4) {
    const why = pick(c, [
      'a ladder that was lent and not returned',
      'a seat in the chapel',
      'who said what at the last market',
      'a dog',
      'the price of candles',
      'a song with too many verses',
      'a goose',
      'which of them is the taller',
      'a debt of two pennies',
      'a joke at a funeral',
      'the right way to stack wood',
      'something their grandfathers did',
      'a borrowed hat',
      'a pie',
    ]);
    tie(c, a, b, 'feud', 40);
    for (const [p, q] of [
      [a, b],
      [b, a],
    ])
      tell_of(c, p, `Fell out with ${the(q)} over ${why}.`);
    if (a.job && b.job) c.tell('people', `${the(a)} and ${the(b)} are not speaking. It is about ${why}. Both do worse work for it.`, home(c).p);
  } else if (x > 0.6) {
    tie(c, a, b, 'friend', 50);
  }
  // lovers with a post marry, and the town gets an evening out of it
  for (const p of L) {
    const t = p.ties.find((q) => q.kind === 'love' && q.n >= 60 && !p.kin),
      q = t && c.folk.get(t.to);
    if (q && alive(q) && !q.kin && !wife_of(c, p) && !wife_of(c, q) && p !== a && q !== a && rnd(c) < 0.5) {
      marry_folk(c, p, q);
      break;
    }
  }
}
export function marry_folk(c, p, q) {
  untie(p, q, 'love');
  tie(c, p, q, 'wed', 75);
  tell_of(c, p, `Married ${the(q)}.`);
  tell_of(c, q, `Married ${the(p)}.`);
  c.tell(
    'wedding',
    `${the(p)} and ${the(q)} are married. ${turn(c, 'wedfolk', ['Nobody pretended to be surprised.', 'The dancing went on until the fiddler sat down.', 'It rained, and they stood in it.', 'Both mothers have been heard to say it was their idea.', 'He forgot the words, and she said them for him.', 'The cake leaned, and was eaten from the high side.', 'Half the guests had bets on it.'])}`,
    home(c).p,
    'good',
  );
  home(c).joy = Math.min(20, home(c).joy + 3);
  home(c).joy_why ||= 'A wedding';
  c.house.rites.push({ kind: 'wedding', who: [p.id, q.id], t0: c.t, t1: c.t + 90 });
}

// ---------------------------------------------------------------- illness and death
const HEAL = (c) => {
  const p = holder(c, 'healer');
  return p && !p.ill ? 1 - 0.06 * (work_of(c, p) - 5) : 1.15;
};
function sick(c) {
  const H = c.house,
    h = home(c);
  if (season_n(c) <= H.safe) return;
  const base = 0.011 * (c.season === 3 ? 1.8 : 1) * (h.hungry > 0.2 ? 2 : 1) * (!stands(c, h).n.well && h.people > 80 ? 1.4 : 1) * HEAL(c);
  let n = 0;
  for (const p of [...c.folk.values()])
    if (
      alive(p) &&
      !p.ill &&
      grown(c, p) &&
      !p.away &&
      n < 2 &&
      rnd(c) < base * (age(c, p) > 50 ? 2 : 1) * (p.traits.includes('sickly') ? 2 : p.traits.includes('strong') ? 0.5 : 1)
    ) {
      n++;
      fall_ill(c, p, 'fever');
    }
}
export function fall_ill(c, p, what) {
  if (!alive(p) || (p.ill && what !== 'wound')) return;
  if (c.full) {
    // nobody dies in bed there: two days, and well again (heirs.js)
    p.ill = { what, t: 2, p: 0 };
    c.tell('ill', `${p.id === c.house.ruler ? 'You are' : p.name + ' is'} ${what === 'wound' ? 'wounded' : 'ill'}, and in bed for two days.`, home(c).p, 'warn', 1);
    return;
  }
  p.ill = {
    what,
    t: what === 'age' ? 4 : what === 'poison' ? 2 : 3,
    p: clamp(
      { age: 0.8, fever: 0.26, wound: 0.12, poison: 0.5 }[what] *
        (what === 'age' ? 1 : HEAL(c)) *
        (p.traits.includes('strong') ? 0.7 : p.traits.includes('sickly') ? 1.3 : 1),
      0.02,
      0.95,
    ),
  };
  const you = p.id === c.house.ruler;
  if (you) {
    c.house.warned = c.day;
    if (!alive(c.folk.get(c.house.heir)) && heirs(c).length > 1) ask_soon(c, 'heir', { ill: 1 }, 2);
    ask_soon(c, 'ill', { a: p.id, what }, 2);
  }
  const who = you ? 'You' : the(p);
  c.tell(
    'ill',
    what === 'wound'
      ? `${who} ${you ? 'are' : 'is'} wounded, and the healer has sent everybody out of the room.`
      : what === 'poison'
        ? 'You put the cup down, and then the floor came up.'
        : what === 'fever'
          ? `${who} ${you ? 'have' : 'has'} a fever. ${turn(c, 'fever', ['Three days will tell.', 'The window is shut and the soup is sent back.', 'The healer goes in and out, and says nothing.'])}`
          : you
            ? turn(c, 'oldyou', [
                'You have been slow on the stairs this week, and everybody is being polite about it.',
                'You have started to give things away. People have noticed, and some have asked for the chair.',
                'You did not finish your supper, three nights running.',
              ])
            : `${who} ${turn(c, 'old', ['has been slow on the stairs this week', 'has started to give things away', 'did not finish supper, three nights running', 'sleeps in the chair now', 'has begun to tell the same story twice', 'needs the fire lit in June', "has started calling people by their fathers' names", 'sat down halfway across the green, and called it admiring the view'])}.`,
    home(c).p,
    'warn',
  );
}
function ill_day(c, p) {
  if (--p.ill.t > 0) return;
  const I = p.ill;
  p.ill = null;
  if (rnd(c) < I.p) die(c, p, I.what);
  else {
    c.tell(
      'ill',
      I.what === 'age'
        ? `${p.id === c.house.ruler ? 'You are' : the(p) + ' is'} up again${turn(c, 'up', [', and grumpy about the fuss', ', and wants to know who moved the chairs', ', and wants soup, and then different soup'])}.`
        : `${p.id === c.house.ruler ? 'You are' : the(p) + ' is'} well again.`,
      home(c).p,
      'good',
    );
    tell_of(
      c,
      p,
      I.what === 'wound'
        ? 'Lived through a bad wound.'
        : I.what === 'fever'
          ? 'Lived through a fever.'
          : 'Given up for dead, and got back up.',
    );
  }
}
const HOW = { age: 'Died of old age', fever: 'Died of a fever', wound: 'Died of a wound', poison: 'Was poisoned', battle: 'Fell in battle', bomb: 'Died under the bombs' };
export const how_died = (how, a) => (how === 'age' && a < 58 ? 'Fell asleep one night and did not wake,' : HOW[how] || 'Died');
export function die(c, p, how, more = '') {
  if (p.dead) return;
  const H = c.house,
    was = p.job,
    a = age(c, p),
    you = p.id === H.ruler,
    w = wife_of(c, p),
    h = home(c);
  p.dead = { day: c.day, s: season_n(c), how };
  p.ill = null;
  if (was) leave_post(c, p);
  tell_of(c, p, `${how_died(how, a)} at ${a}.`);
  const e = entry(c, p);
  if (e) e.died = p.dead.s;
  p.ties = p.ties.filter((t) => t.kind === 'wed');
  if (w) {
    sway(c, w, 'widow', `Mourns ${p.name}`, -12);
    tell_of(c, w, `Lost ${p.name}.`);
  }
  if (H.spouse === p.id) H.spouse = '';
  const heir = H.heir === p.id;
  if (heir) H.heir = '';
  rite(c, 'funeral', [p.id], 8, you ? 100 : 80, you);
  h.grief += you ? 11 : p.kin ? 6 : 3;
  if (!you) {
    const text = `${was ? `${p.name} the ${JOBS[was].word}` : p.name} ${{ age: 'died in the night', fever: 'has died of the fever', wound: 'has died of the wound', battle: 'fell in battle' }[how] || 'is dead'}, ${n_many(a, 'year')} old.${more ? ' ' + more : ''}`;
    if (c.full && p.kin) great(c, 'mourn', text, h.p, 'bad', { who: p.id, heir: heir && !H.heir });
    else c.tell('death', text, h.p, 'bad');
    if (p.kin) annal(c, `Buried ${p.name}, ${a}.`, 3);
  }
  if (was) {
    H.empty ||= {};
    H.empty[was] = p.id;
  }
  if (you) (c.full ? KIN.follow : succeed)(c, p, how);
}

// ---------------------------------------------------------------- who comes after
export function heirs(c) {
  // everybody of the family who could follow, the nearest first
  const r = ruler(c);
  if (!r) return [];
  const K = kin_of(c).filter((p) => p !== r && !p.married_in && !p.turned_away),
    mine = children(c, r),
    rank = (p) =>
      (mine.includes(p)
        ? 0
        : p.of?.some((x) => mine.some((m) => m.id === x))
          ? 2
          : p.kin === 'sibling' || p.of?.some((x) => r.of?.includes(x))
            ? 1
            : 3) *
        1000 +
      (grown(c, p) ? 0 : 500) +
      p.born;
  return K.sort((a, b) => rank(a) - rank(b));
}
export function regent_for(c) {
  const r = ruler(c),
    w = c.house.tree.map((e) => c.folk.get(e.id)).filter((p) => alive(p) && p !== r && grown(c, p) && !p.away);
  return w.find((p) => r.of?.includes(p.id)) || w[0] || holder(c, 'steward') || holder(c, 'captain') || null;
}
function succeed(c, dead, how) {
  const H = c.house,
    h = home(c),
    A_ = age(c, dead);
  close_annal(c, `${how_died(how, A_)} at ${A_}.`);
  const e0 = entry(c, dead);
  if (e0?.ruled) e0.ruled[1] = c.day;
  const word = c.annals.at(-1).word;
  let L = heirs(c),
    next = c.folk.get(H.heir),
    kind = alive(next) ? 'named' : 'found';
  if (kind === 'found') next = L[0];
  if (H.lead) H.lead = null;
  if (!next) {
    const cap = holder(c, 'captain');
    kind = 'stranger';
    if (cap && cap.mood > 45) {
      next = cap;
      leave_post(c, cap);
      cap.kin = 'chosen';
      H.tree.push(leaf(cap));
      tell_of(c, cap, `Took the chair when nobody of the house was left.`);
    } else {
      next = join(c, person(c, { age: Math.round(between(c, 24, 38)), skill: 3 }));
      next.kin = 'cousin';
      H.tree.push(leaf(next));
      tell_of(c, next, 'Arrived with two trunks and a letter proving everything.');
    }
  }
  const young = !grown(c, next);
  H.ruler = next.id;
  H.heir = '';
  H.asked_heir = undefined;
  next.away = '';
  if (next.job) leave_post(c, next);
  if (next.of && !next.grown && !young) come_of_age(c, next, true);
  H.spouse = wife_of(c, next)?.id || '';
  H.regent = young ? regent_for(c)?.id || '' : '';
  const e = entry(c, next);
  if (e) e.ruled = [c.day, 0];
  next.crowned = c.day;
  H.shock = {
    t: c.t,
    days: 12,
    n: kind === 'stranger' ? -12 : young ? -8 : kind === 'named' ? -4 : -7,
    tax: kind === 'stranger' ? 0.2 : young ? 0.1 : 0,
    text: kind === 'stranger' ? `Nobody chose ${next.name}` : young ? 'A child sits in the chair' : `${dead.name} is gone`,
  };
  if (kind === 'stranger') {
    const l = [...c.lords.values()].filter((x) => x.alive).sort((a, b) => a.feel - b.feel)[0];
    if (l) {
      feel_add(c, l.id, 'weak', 'A stranger rules, and that looks like a chance', -16);
      if (l.truce > c.t && l.truce < c.t + 1e5) l.truce = Math.min(l.truce, c.t + C.day * 2);
    }
  }
  c.tell(
    'death',
    `${dead.name} ${word} is dead at ${A_}. ${{ age: 'It was in the night, with the window open.', fever: 'The fever did not break.', wound: 'The wound would not close.', poison: 'It was the cup.', battle: 'It was in the front rank, as promised.' }[how] || ''} The bells have not stopped since.`,
    h.p,
    'bad',
  );
  c.tell(
    'family',
    kind === 'stranger'
      ? `No child, no brother, no sister. ${next.kin === 'cousin' ? `A cousin called ${next.name} has ridden in with two trunks and a letter` : `${next.name}, who held the watch, holds everything now`}. A rough year lies ahead.`
      : young
        ? `${next.name} is ${age(c, next)}, and rules. ${H.regent ? `${c.folk.get(H.regent).name} signs for ${him(next)} until ${he(next)} is ${ADULT}.` : ''}`
        : `${next.name}, ${age(c, next)}, sits in the chair. It is too big, or looks it.`,
    h.p,
    'warn',
  );
  tell_of(c, next, `Followed ${dead.name} at ${age(c, next)}.`);
  open_annal(c);
  annal(c, kind === 'stranger' ? `Came to the chair because there was nobody else.` : `Followed ${dead.name} at ${age(c, next)}.`, 5);
  for (const p of kin_of(c))
    if (p !== next && grown(c, p) && next.of && p.of && p.of.some((x) => next.of.includes(x)) && p.born < next.born)
      sway(c, p, '!passed', `${next.name} sits where ${he(p)} should`, -20);
  for (const k of ['!passed', '!forbid']) delete next.feels[k];
  rite(c, 'crown', [next.id, dead.id], 18, 60, false, 100);
  const st = { id: dead.id, name: dead.name, word, sex: dead.sex, face: dead.face, age: A_, day: c.day, traits: [...dead.traits], p: statue_spot(c) };
  (H.statues ||= []).push(st);
  if (H.statues.length > 12) H.statues.shift();
  H.offers = {};
  ask_soon(c, 'first_day', { a: next.id, old: dead.name, said: next.said || '', day: next.said_day || 0 }, 1);
}
// Where the stone one will stand: free ground near the keep, away from the others. The view looks for the next free spot when somebody builds there later.
// What the city does together is held by daylight, one thing after the other: it begins at the given hour, at once if it is that time of day already.
export function rite(c, kind, who, hour, dur, ruler = false, after = 0) {
  const now = c.t + after,
    h = ((((now / C.day) * 24 + C.start_hour) % 24) + 24) % 24,
    late = h - hour;
  let t0 = now + (late >= 0 && late < 4 ? 0 : ((late < 0 ? -late : 24 - late) / 24) * C.day);
  for (let i = 0; i < 9; i++) {
    const r = c.house.rites.find((r) => t0 < r.t1 + 2 && t0 + dur > r.t0);
    if (!r) break;
    t0 = r.t1 + 2;
  }
  c.house.rites.push({ kind, who, ruler, t0, t1: t0 + dur });
}
export function statue_spot(c) {
  const o = home(c).p,
    S = c.house.statues || [];
  for (let r = 6; r < 26; r += 1.5)
    for (let i = 0; i < 16; i++) {
      const a = 0.35 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.39,
        p = { x: o.x + Math.sin(a) * r, y: o.y + Math.cos(a) * r };
      if (S.every((s) => !s.p || dist(s.p, p) > 3) && c.land.preview?.({ do: 'house', kind: 'well', p, angle: 0, place: seat_id(c), free: true }).ok)
        return { x: +p.x.toFixed(2), y: +p.y.toFixed(2) };
    }
  return null;
}
export function name_heir(c, p) {
  const H = c.house,
    r = ruler(c),
    was = c.folk.get(H.heir);
  H.heir = p.id;
  tell_of(c, p, 'Was named heir.');
  annal(c, `Named ${p.name} as heir.`, 2);
  sway(c, p, 'heir', 'You named an heir well', 16);
  for (const q of passed_by(c, p)) {
    sway(c, q, '!passed', `Passed over for ${p.name}`, c.full ? -20 : q === was ? -44 : -34);
    tell_of(c, q, `Was passed over for ${p.name}.`);
  }
  if (c.full) power_event(c, { kind: 'heir', by: 'you', x: { who: p.id } });
  if (r) c.tell('family', `${p.name} is to follow you. It has been written down, and read out twice.`, home(c).p, 'good');
}
const passed_by = (c, p) => {
  const r = ruler(c),
    was = c.folk.get(c.house.heir);
  return heirs(c).filter((q) => q !== p && grown(c, q) && (q === was || (q.of?.includes(r.id) && (q.born < p.born || !p.of?.includes(r.id)))));
};
export function heir_order(c, cmd, by) {
  if (by !== 'you') return no('This is your house.');
  const p = c.folk.get(cmd.who);
  if (!p) return no('Nobody here has that name.');
  if (!alive(p)) return no(`${p.name} is dead.`.replace('dead', p.dead ? 'dead' : 'gone'));
  if (p.id === c.house.ruler) return no('You cannot follow yourself.');
  if (p.id === c.house.heir) return no(`${p.name} is your heir already.`);
  if (p.turned_away) return no(`${p.name} has left your house for good.`);
  if (!heirs(c).includes(p) && (c.full || !(p.job && grown(c, p)))) return no(`${p.name} is not of your house and has no post. Nobody would follow ${him(p)}.`);
  const L = passed_by(c, p),
    // where it leaves each of them, in the words of the page (loyal_word of council/members.js)
    after = L.map((q) => ({ id: q.id, name: q.name, mood: q.mood - (c.full ? 20 : 34) * (q.traits.includes('proud') ? 1.25 : q.traits.includes('faithful') ? 0.65 : 1) })),
    gone = after.filter((x) => x.mood < 32),
    hurt = after.filter((x) => x.mood >= 32);
  return {
    ok: true,
    detail: { passed: after },
    why: `${grown(c, p) ? '' : `${p.name} is ${age(c, p)}: until ${adult(c)} somebody else would rule. `}${[gone.length ? `${list(gone.map((x) => x.name))} will be close to leaving your house.` : '', hurt.length ? `${list(hurt.map((x) => x.name))} will take it hard.` : ''].filter(Boolean).join(' ') || 'Nobody is passed over.'}`,
    act: () => {
      if (!entry(c, p)) {
        p.kin = 'chosen';
        c.house.tree.push(leaf(p));
      }
      name_heir(c, p);
    },
  };
}

// ---------------------------------------------------------------- children
function births(c) {
  const H = c.house,
    r = ruler(c);
  if (!r || c.house.tree.length > 42) return;
  for (const p of kin_of(c)) {
    if (p.sex !== 'f' && !p.married_in) {
      const w = wife_of(c, p);
      if (w && w.sex === 'f' && (w.married_in || entry(c, w))) birth_try(c, w, p);
    } else if (p.sex === 'f' && !p.married_in) {
      const m = wife_of(c, p);
      if (m) birth_try(c, p, m);
    }
  }
}
function birth_try(c, mother, father) {
  const a = age(c, mother),
    t = tie_of(mother, father.id, 'wed'),
    all = c.house.tree.filter((e) => e.of.includes(mother.id)),
    near = [mother, father].some((p) => p.id === c.house.ruler || p.id === c.house.heir),
    cap = near ? 4 : 2;
  if (a < 19 || a > 41 || mother.away || father.away || mother.ill || all.length >= cap || all.some((e) => season_n(c) - e.born < 2)) return;
  if (rnd(c) > (t.n > 55 ? 0.42 : 0.24) * (near ? 1 : 0.5) * (a > 36 ? 0.6 : 1)) return;
  const sex = rnd(c) < 0.5 ? 'm' : 'f',
    b = person(c, { sex, age: 0, skill: 2, traits: [], face: face_of(c, sex, mother.face, father.face) });
  b.kin = 'child';
  b.of = [mother.married_in ? father.id : mother.id, mother.married_in ? mother.id : father.id];
  join(c, b);
  c.house.tree.push(leaf(b, b.of));
  t.n = Math.min(100, t.n + 8);
  for (const p of [mother, father]) tell_of(c, p, `${b.name} was born.`);
  const you = [mother, father].some((p) => p.id === c.house.ruler);
  c.tell(
    'birth',
    you ? `You have a ${child_word(b)}.` : `${mother.married_in ? father.name : mother.name} has a ${child_word(b)}, ${b.name}.`,
    home(c).p,
    'good',
    you ? 2 : undefined,
    'kingdom:house:' + b.id,
  );
  home(c).joy = Math.min(20, home(c).joy + (you ? 6 : 3));
  home(c).joy_why = 'A child in the keep';
  c.house.born = c.day;
  rite(c, 'birth', [b.id, mother.id, father.id], 9, you ? 60 : 45, you);
  if (you) ask_soon(c, 'birth', { a: b.id }, 1);
  annal(c, `${b.name} was born.`, you ? 2 : 1);
}
// how a child is brought up: what it gives, and what it costs
export const RAISE = {
  captain: { trait: 'brave', skill: 1, gold: 0, words: 'Grows up brave. Learns a little of ruling: skill +1' },
  steward: { trait: 'clever', skill: 3, gold: 25, words: 'Grows up clever. Learns to rule best of all: skill +3' },
  priest: { trait: 'kind', skill: 2, gold: 10, words: 'Grows up kind. Learns some of ruling: skill +2' },
  lord: { trait: 'patient', skill: 2, gold: 0, words: 'Grows up patient, far away until 18: skill +2' },
  home: { trait: 'merry', skill: 1, gold: 0, words: 'Grows up merry, and fond of you: skill +1' },
};
export function raise_order(c, cmd, by) {
  if (c.full) return KIN.raise_full(c, cmd, by);
  if (by !== 'you') return no('This is your house.');
  const p = c.folk.get(cmd.child),
    how = cmd.how,
    h = home(c);
  if (!p || !p.kin) return no('Which child?');
  if (!alive(p)) return no(`${p.name} is gone.`);
  const a = age(c, p);
  if (a >= 14) return no(`${p.name} is ${a} and does not listen anymore.`);
  if (a < 5) return no(`${p.name} is ${a}. Wait until ${he(p)} is five.`);
  if (!Object.hasOwn(RAISE, how ?? '')) return no('With the captain, the steward, the priest, a lord, or at home?');
  if (p.raised === how) return no('That is how it is now.');
  if (p.away) return no(`${p.name} is far away.`);
  if (JOBS[how] && !holder(c, how)) return no(`You have no ${JOBS[how].word}.`);
  const l = how === 'lord' ? c.lords.get(cmd.lord) || foster_lord(c) : null;
  if (how === 'lord' && !l) return no('No lord likes you well enough to take a child in.');
  if (l && (!l.alive || l.at_war || l.feel < 0)) return no(`${l.short} would not take your child in.`);
  const g = RAISE[how].gold;
  if (h.store.gold < g) return { ...no(`You need ${g} gold at home for books.`), cost: { gold: g } };
  return {
    ok: true,
    cost: g ? { gold: g } : {},
    why: RAISE[how].words + '.',
    act: () => {
      h.store.gold -= g;
      raise_child(c, p, how, l);
    },
  };
}
export const foster_lord = (c) => [...c.lords.values()].filter((l) => l.alive && !l.at_war && l.feel >= 0).sort((a, b) => b.feel - a.feel)[0] || null;
export function raise_child(c, p, how, l = null) {
  p.raised = how;
  const t = holder(c, how);
  if (l) {
    p.away = l.id;
    feel_add(c, l.id, 'foster', `${p.name} grows up in ${lady(l) ? 'her' : 'his'} house`, 18);
    tell_of(c, p, `Was sent to ${l.name} to grow up.`);
    annal(c, `Sent ${p.name} to grow up with ${l.short}.`, 2);
  } else {
    if (t) sway(c, t, 'teach', 'You trust your child to them'.replace('them', him(t)), 10);
    tell_of(c, p, t ? `Follows ${the(t)} everywhere.` : 'Grows up in the kitchen, the stable and the way.');
    if (how === 'home') sway(c, p, 'near', 'You were there', 20);
  }
}
function sent_home(c, p, id) {
  p.away = '';
  if (age(c, p) < ADULT) {
    p.raised = 'back';
    sway(c, p, '!back', 'You started a war with the people who raised me'.replace('me', him(p)), -16);
    c.tell(
      'family',
      `${c.lords.get(id).name} has sent ${p.name} home, with a good coat and a cold letter. It is war, and ${he(p)} liked it there.`,
      home(c).p,
      'warn',
    );
    tell_of(c, p, 'Was sent home when the war came.');
  }
}
function come_of_age(c, p, quiet = false) {
  const R = RAISE[p.raised] || { trait: '', skill: 1 },
    par = (p.of || []).map((x) => c.folk.get(x)).filter(Boolean),
    own = p.traits.slice(0, 2);
  p.grown = 1;
  const t = [];
  for (const x of [...own, R.trait, ...par.flatMap((q) => q.traits), ...some_traits(c, 3)])
    if (x && t.length < 2 && !t.includes(x) && !t.some((y) => TRAITS[y].not === x || TRAITS[x].not === y)) t.push(x);
  p.traits = t;
  p.skill = clamp(p.skill + R.skill + (rnd(c) < 0.4 ? 1 : 0), 1, 8);
  feel_now(c, p);
  if (p.away) {
    const l = p.away;
    p.away = '';
    ask_soon(c, 'foster_home', { a: p.id, lord: l }, 1);
  }
  tell_of(c, p, `Came of age: ${t.map((x) => TRAITS[x].name.toLowerCase()).join(' and ')}.`);
  if (!quiet && p.id !== c.house.ruler) rite(c, 'age', [p.id], 10, 60);
  if (!quiet && p.id !== c.house.ruler)
    c.tell(
      'family',
      `${p.name} is ${ADULT}: ${t.map((x) => TRAITS[x].name.toLowerCase()).join(' and ')}${turn(c, 'grown', [', and taller than the pantry door', '. There was cake', '. Nobody can say where the years went', ', and has thrown out all the old shoes', '. The mark on the door frame has been painted over, with care', ', and has asked for a key', ', and has stopped sliding down the banister, by day'])}.`,
      home(c).p,
      'good',
    );
}

// ---------------------------------------------------------------- marriage
export const single = (c, p) => alive(p) && grown(c, p) && !wife_of(c, p) && !p.away && !p.married_in && age(c, p) < 52;
// Once a year those who could marry hear from those who would. Offers stay for four seasons.
function offers_turn(c) {
  if (c.full) return; // FULL.md 6.2: no suitor lists, heirs.js asks
  const H = c.house,
    S = season_n(c),
    r = ruler(c);
  for (const id in H.offers) {
    const p = c.folk.get(id);
    if (!p || !single(c, p) || S - H.offers[id].s >= 4) delete H.offers[id];
  }
  const L = kin_of(c)
    .filter((p) => single(c, p) && !H.offers[p.id])
    .sort((a, b) => (b === r) - (a === r) || (b.id === H.heir) - (a.id === H.heir) || a.born - b.born)
    .slice(0, 2);
  for (const p of L) {
    if (p !== r && S - (p.asked ?? -9) < 4) continue;
    make_offers(c, p);
    p.asked = S;
    ask_soon(c, 'proposal', { a: p.id }, 0);
  }
}
export function make_offers(c, p, half = '') {
  const H = c.house,
    a = age(c, p),
    sex = p.sex === 'm' ? 'f' : 'm',
    out = [],
    put = (kind, o, q) => {
      const b = person(c, {
        sex,
        age: clamp(a + Math.round(between(c, -8, 5) * (a > 28 ? 1 : 0.4)), ADULT, sex === 'f' ? Math.max(ADULT, Math.min(a, 34)) : 50),
        not: out.map((x) => x.person.name),
        ...o,
      });
      out.push({ id: b.id, kind, lord: '', cost: 0, dowry: 0, ...q, person: b });
      return b;
    };
  const l = [...c.lords.values()]
    .filter((x) => x.alive && !x.at_war && (x.feel > -25 || x.id === half))
    .sort((x, y) => (y.id === half) - (x.id === half) || y.feel - x.feel + between(c, -12, 12))[0];
  if (l) {
    const price = Math.round(((75 + Math.max(0, 30 - l.feel) * 1.2 + home(c).people * 0.12) * (l.id === half ? 0.5 : 1)) / 5) * 5,
      b = put(
        'house',
        {
          skill: 5,
          traits: some_traits(c, 2, [
            { fen: 'patient', crag: 'proud', vale: 'merry', ember: 'hot', mere: 'greedy', holt: 'careful', tor: 'faithful' }[l.id],
          ]),
        },
        { lord: l.id, cost: price },
      );
    b.line = {
      fen: 'Says little, and all of it later turns out to matter.',
      crag: 'Brought a list.',
      vale: 'Can be heard two rooms away, laughing.',
      ember: 'Rides better than your captain and has told him so.',
      mere: 'Cannot row, and does math for fun.',
      holt: 'Shoots true and snores little.',
      tor: 'Can carry a calf upstairs. Mind your temper.',
    }[l.id];
  }
  const g = put(
    'gold',
    { skill: 6, traits: some_traits(c, 2, [turn(c, 'goldtrait', ['greedy', 'clever', 'proud', 'careful', 'generous'])]) },
    { dowry: Math.round(clamp(80 + home(c).people * 0.25, 90, 200) / 10) * 10 },
  );
  g.line = turn(c, 'goldline', [
    'Looked at the curtains first.',
    'Knows what everything in this room cost.',
    'Has brought a chest, and the key to it, and has kept the key.',
    'Asked how old the roof was.',
    'Yawned once, and priced the tapestry.',
  ]);
  const known = [...c.folk.values()]
    .filter(
      (q) =>
        alive(q) &&
        !q.kin &&
        q.sex === sex &&
        grown(c, q) &&
        !wife_of(c, q) &&
        Math.abs(age(c, q) - a) < 13 &&
        q.mood > 40 &&
        !tie_of(p, q.id, 'feud'),
    )
    .sort((x, y) => Math.abs(age(c, x) - a) - Math.abs(age(c, y) - a))[0];
  if (known && rnd(c) < 0.6) out.push({ id: known.id, kind: 'love', lord: '', cost: 20, dowry: 0, person: null });
  else {
    const b = put('love', { skill: 5, traits: some_traits(c, 2, [pick(c, ['kind', 'merry', 'generous'])]) }, { cost: 20 });
    b.line = turn(
      c,
      'loveline',
      [
        'Mends nets by the mill bridge. You have gone a long way around to pass there.',
        'Keeps bees. Has never once called you by your title.',
        'Beat you at drafts, twice, and did not apologize.',
        'Sings in the bakehouse, not well, and means every word.',
        'Can whistle with two fingers. You have heard it from the tower.',
      ].map((t) =>
        p.id === H.ruler
          ? t
          : t
              .replace('You have gone', `${p.name} has gone`)
              .replace('You have heard', `${p.name} has heard`)
              .replace('called you by your', `called ${p.name} by ${his(p)}`)
              .replace('Beat you', `Beat ${p.name}`),
      ),
    );
  }
  H.offers[p.id] = { s: season_n(c), list: out };
}
export function match_says(c, p, o) {
  // what an offer brings and costs, for everybody who shows it
  const l = c.lords.get(o.lord);
  if (o.kind === 'house')
    return `${l.short} likes you 15 more, plus 12 while married. A truce for half a year. The other lords like you 4 less. A war with ${lady(l) ? 'her' : 'him'} would be a war at your own table`;
  if (o.kind === 'gold')
    return `+${o.dowry} gold. ${o.dowry ? 'Her father' : ''} takes a fifth of your market gold for two years. Mood -4: they say it was bought. Fewer children`.replace(
      'Her',
      (o.person || c.folk.get(o.id))?.sex === 'm' ? 'His' : 'Her',
    );
  return `Mood +10 for some days, and more children. Every lord likes you 5 less: it was beneath you${o.person ? '' : `. The post of ${JOBS[c.folk.get(o.id)?.job]?.word || 'nobody'} falls empty`.replace('. The post of nobody falls empty', '')}`;
}
export function marry_order(c, cmd, by) {
  if (c.full) return KIN.marry_full(c, cmd, by);
  if (by !== 'you') return no('This is your house.');
  const H = c.house,
    p = c.folk.get(cmd.who),
    h = home(c);
  if (!p || !p.kin) return no('Who should marry?');
  if (!alive(p)) return no(`${p.name} is gone.`);
  if (!grown(c, p)) return no(`${p.name} is ${age(c, p)}. Nobody marries before ${ADULT} here.`);
  if (wife_of(c, p)) return no(`${p.name} is married.`);
  if (p.away) return no(`${p.name} is far away.`);
  const o = H.offers[p.id]?.list.find((x) => x.id === cmd.to);
  if (!o)
    return no(
      H.offers[p.id]
        ? 'That is not one of those who asked.'
        : `Nobody has asked for ${p.name} this year. In spring, summer, autumn or winter the next letters may come.`
            .replace('In spring, summer, autumn or winter the', 'The')
            .replace('may come', 'come with a new season'),
    );
  const q = o.person || c.folk.get(o.id);
  if (!alive(q) || wife_of(c, q)) return no('That is over.');
  const l = c.lords.get(o.lord);
  if (o.kind === 'house' && (!l?.alive || l.at_war)) return no(`Not while ${l ? l.short : 'their house'} is your enemy.`);
  if (h.store.gold < o.cost) return { ...no(`The wedding costs ${o.cost} gold at home.`), cost: { gold: o.cost } };
  return {
    ok: true,
    cost: o.cost ? { gold: o.cost } : {},
    why: match_says(c, p, o) + '.',
    act: () => {
      h.store.gold -= o.cost;
      wed(c, p, q, o);
    },
  };
}
export function wed(c, p, q, o) {
  const H = c.house,
    h = home(c),
    love = o.kind === 'love',
    l = c.lords.get(o.lord),
    you = p.id === H.ruler;
  delete H.offers[p.id];
  if (!c.folk.has(q.id)) join(c, q);
  if (q.job) {
    H.empty ||= {};
    leave_post(c, q);
  }
  q.kin ||= 'spouse';
  q.married_in = 1;
  if (o.lord) q.from = o.lord;
  tie(c, p, q, 'wed', love ? 85 : o.kind === 'gold' ? 35 : 52);
  if (!entry(c, q)) H.tree.push(leaf(q));
  entry(c, p)?.wed.push(q.id);
  entry(c, q).wed.push(p.id);
  if (you) H.spouse = q.id;
  h.joy = Math.min(20, h.joy + (love ? 10 : 6));
  h.joy_why = 'The wedding';
  rite(c, 'wedding', [p.id, q.id], 11, 90);
  H.wed = c.day;
  if (o.kind === 'house' && l) {
    feel_add(c, l.id, 'married', `${p.name} married into the family`, 15);
    l.truce = Math.max(l.truce, c.t + C.day * 6);
    for (const x of c.lords.values()) if (x !== l) feel_add(c, x.id, 'beside', `You married into the house of ${l.short}`, -4);
  }
  if (o.kind === 'gold') {
    h.store.gold += o.dowry;
    H.toll = { name: q.name, part: 0.2, until: c.t + C.day * 24 };
    h.joy = Math.max(0, h.joy - 6);
    h.mood = clamp(h.mood - 4, 0, 100);
  }
  if (love) {
    for (const x of c.lords.values()) feel_add(c, x.id, 'beneath', 'A marriage beneath your house', -5);
    sway(c, p, 'love', 'You did not stand in the way', you ? 0 : 20);
  }
  tell_of(c, p, `Married ${q.name}${l ? ` of ${l.short}'s house` : o.kind === 'gold' ? ', and a good deal of money' : ', for love'}.`);
  tell_of(c, q, `Married ${p.name}.`);
  annal(
    c,
    `${you ? 'Married' : `${p.name} married`} ${q.name}${l ? ` of ${l.short}'s house` : o.kind === 'gold' ? `, with ${o.dowry} gold` : ', for love'}.`,
    3.5,
  );
  c.tell(
    'wedding',
    `${you ? 'You are' : `${p.name} is`} married to ${q.name}. ${love ? turn(c, 'wedlove', ['Everybody cried, and somebody dropped the ring.', 'They left their own feast early, by the back stairs.', 'The whole town came, and most of it stayed.', 'It was a small wedding, until people heard about it.', 'The old ones held hands and pretended not to.']) : l ? `${l.short} sent a ${l.id === 'fen' ? 'boat' : l.id === 'crag' ? 'clock' : l.id === 'vale' ? 'horse' : 'knife'}.` : turn(c, 'wedgold', ['The father counted the guests, and the spoons.', 'The chest came in first, and the family after it.', 'The vows took a minute, and the contract an hour.', 'There was a toast to love, and somebody coughed.', 'The ring was weighed twice, by both sides.'])}`,
    h.p,
    'good',
  );
}

// ---------------------------------------------------------------- leading an army
export function lead_order(c, cmd, by, a) {
  if (c.full) return KIN.lead_full(c, cmd, by, a);
  const H = c.house,
    r = ruler(c);
  if (by !== 'you') return no('This is your house.');
  if (cmd.off)
    return H.lead
      ? {
          ok: true,
          why: 'You ride home.',
          act: () => {
            H.lead = null;
          },
        }
      : no('You lead no army.');
  if (!a) return no('Choose an army.');
  if (!r) return no('Nobody rules.');
  if (!grown(c, r)) return no(`You are ${age(c, r)}, so the soldiers will not let you lead.`);
  if (r.ill) return no('You are not well enough to sit on a horse.');
  if (H.lead?.army === a.id) return no('You lead them already.');
  if (dist(a.p, home(c).p) > home(c).rim + 32) return no('They are too far from home. Join them before they leave.');
  const m = lead_risk(c, r),
    more = c.day - H.guard >= 12;
  return {
    ok: true,
    why: `${more ? 'Four sworn swordsmen ride with you, once a year. ' : ''}A victory cheers the city twice as much. The risk each time you fight: 1 in ${Math.round(1 / (RISK.lose[0] * m))} to fall if it is lost, 1 in ${Math.round(1 / (RISK.win[0] * m))} if it is won.`,
    act: () => {
      if (more) {
        H.guard = c.day;
        a.units.swords = (a.units.swords || 0) + 4;
      }
      H.lead = { army: a.id, join: 0 };
      c.tell(
        'family',
        `You ride with ${a.name}. ${alive(c.folk.get(H.heir)) ? `${c.folk.get(H.heir).name} stood at the gate and did not wave.` : 'You have not named an heir.'}`,
        a.p,
        alive(c.folk.get(H.heir)) ? '' : 'warn',
      );
    },
  };
}
const lead_risk = (c, r) => (r.traits.includes('brave') ? 1.25 : r.traits.includes('careful') ? 0.75 : 1) * (age(c, r) > 55 ? 1.4 : 1);
function lead_step(c) {
  const L = c.house.lead;
  if (!L) return;
  const a = c.armies.get(L.army);
  if (a) {
    L.join = a.join || 0;
    return;
  }
  if (L.join && c.armies.get(L.join)) {
    L.army = L.join;
    L.join = 0;
  } else c.house.lead = null;
}
export function folk_after_fight(c, f, win, dead) {
  const H = c.house;
  if (!H) return;
  const r = ruler(c),
    s = f.owner.indexOf('you');
  if (s < 0) return;
  if (dead[s] > 0) H.fallen = c.day;
  if (c.full) return KIN.after_fight(c, f, win);
  if (!H.lead || !r || !f.a[s].includes(H.lead.army)) return;
  const won = win === s,
    m = lead_risk(c, r),
    x = rnd(c),
    R = won ? RISK.win : RISK.lose,
    safe = season_n(c) <= H.safe,
    at = f.place ? ` at ${c.places.get(f.place).name}` : '';
  if (x < R[0] * m && !safe) {
    annal(c, `Rode with the army${at}, and did not come back.`, 6);
    die(c, r, 'battle');
    return;
  }
  if (won) {
    const h = home(c);
    h.joy = Math.min(20, h.joy + 5);
    h.joy_why = 'You won it yourself';
    annal(c, `Led the army and won${at}.`, 4);
    tell_of(c, r, `Won${at || ' in the open'}, leading from the front.`);
  } else {
    annal(c, `Led the army and lost${at}.`, 4);
    tell_of(c, r, `Lost${at || ' in the open'}, and came back quiet.`);
  }
  if (x < (R[0] + R[1]) * m) {
    fall_ill(c, r, 'wound');
    H.lead = null;
  }
}
export { feud_of, soldiers_home };
