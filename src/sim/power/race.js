// Rivals in the ages, and the forces of the crisis of each age. Contract: docs/full/power.md 10.
//   race_step(c)                  one king a second: his part of the age (l.tech.part, 0..1), his great project, his next age
//   pace_of(c, id)                { n: part a day, rows: [{text, k}] }: why he is fast or slow. Only looks
//   crisis_force(c, id, stage)    { armies: [{by, to, place, share, pw}], realms: [ids], why }. id: the age, 1 to 7, or '' for yours.
//                                 stage 'go' sends them: goals, wars and orders. Any other stage only looks
// It goes by the clock (AGE_PAR), never by how far you are: waiting slows nobody down.
// c.race = { first: {age: who} }
import { Defs } from '../defs.js';
import { AGE_LEN, AGE_PAR } from '../eras.js';
import { AGE, age_begin } from '../ages.js';
import { hard } from '../difficulty.js';
import { on_slot } from '../slots.js';
import { WONDERS, building } from '../wonders.js';
import { KINGDOMS, KINGDOM_IDS, kingdom_of, perk } from './kingdoms.js';
import { places_of, seat_of, strength } from './realms.js';
import { allies, rel } from './relations.js';
import { at_war, over_of, war_start } from './wars.js';

const DAY = Defs.CITY.day,
  LAST = 7,
  START = 0.7, // of the age: then the great project begins
  AHEAD = 1400, // seconds before the clock: learning gets hard where nobody was before
  LATE = 1500, // and after it: the others show how it is done
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const everyone = (c) => ['you', ...c.lords.keys()];
const alive = (c, id) => id === 'you' || !!c.lords.get(id)?.alive;
const part_of = (c, id) => c.age_of(id) + Math.min(1, c.lords.get(id)?.tech.part || 0);

function learning_share(l, war) {
  const k = l.goal?.kind;
  if (k === 'race' || k === 'ship') return 0.5;
  if (k === 'hold') return 0.1;
  return war || (k && !['friend', 'squeeze'].includes(k)) ? 0.15 : 0.25;
}
const fought_over = (c, l) => places_of(c, l.id).some((q) => q.siege) || l.mem.some((m) => m.key === 'burnt' && c.t - m.t < 2 * DAY);

export function pace_of(c, id) {
  const l = c.lords.get(id),
    n = kingdom_of(c, id).n,
    rows = [],
    put = (text, k) => (k !== 1 && rows.push({ text, k }), k);
  let mean = 0,
    kings = 0;
  for (const o of everyone(c))
    if (alive(c, o)) {
      mean += strength(c, o);
      kings++;
    }
  mean /= kings;
  const war = everyone(c).some((o) => o !== id && at_war(c, id, o)),
    m =
      put('Gold for scholars', 0.75 + learning_share(l, war)) *
      put('How strong the realm is', clamp(strength(c, id) / Math.max(1, mean), 0.9, 1.1)) *
      put('How curious the king is', 0.85 + 0.3 * n.curious) *
      put('How hard this land is', hard(c).race ?? 1),
    late = c.t - AGE_PAR(1) - (part_of(c, id) - 1) * AGE_LEN,
    ages = everyone(c)
      .filter((o) => alive(c, o))
      .map((o) => c.age_of(o))
      .sort((a, b) => b - a);
  let k = clamp(m, 0.78, 1.1) * put('Good at learning', perk(c, id, 'learn')); // after the bounds: else a curious king had nothing from it
  if (fought_over(c, l)) k *= put('War in the land', 0.7);
  if (late > LATE || ages[0] > c.age_of(id)) k *= put('Others show how it is done', late > 2 * LATE || (ages[2] || 0) > c.age_of(id) + 1 ? 1.6 : 1.3);
  if (late < -AHEAD) k *= put('Nobody has been there before', 0.85);
  return { n: (DAY / AGE_LEN) * k, rows };
}

// ---------------------------------------------------------------- his great project and his great works
// projects.js builds the project once he has given the order; wonders.js builds the works. When he begins one of those he settled at the dawn of the
// age, and here he stops waiting: when learning is his goal, or when you are at one of the same age.
function vie(c, l, n) {
  const w = l.work;
  if (!w || w.age !== n || w.id || w.at <= c.t) return;
  if (l.goal?.kind === 'race' || WONDERS[building(c)?.kind]?.age === n) w.at = c.t;
}

export function race_step(c) {
  const id = KINGDOM_IDS[Math.floor(c.n / 20) % KINGDOM_IDS.length],
    dt = KINGDOM_IDS.length,
    l = c.lords.get(id),
    seat = l?.alive && seat_of(c, id);
  if (!seat || !l.tech) return;
  const T = l.tech,
    n = c.age_of(id);
  T.part = Math.min(1, (T.part || 0) + (pace_of(c, id).n * dt) / DAY);
  vie(c, l, n);
  if (n >= LAST) return;
  const P = c.projects[id],
    now = P?.id === AGE[n - 1].project.id;
  if (!now && T.part >= START) c.do({ do: 'project', what: 'start', by: id });
  if (now && P.done && T.part >= 1) age_begin(c, id, n + 1);
}
on_slot('race_step', race_step);

// called by brain.js, which has the ear of both
export const race_hear = (c, e) => {
  if (e.kind === 'age' && c.race) c.race.first[e.n] ||= e.by;
};

// ---------------------------------------------------------------- the crisis of each age: who comes
const free_kings = (c) => [...c.lords.keys()].filter((id) => alive(c, id) && !over_of(c, id));
const most = (c, L, f) => L.reduce((b, id) => (b === '' || f(id) > f(b) ? id : b), '');
const knows_you = (c) => free_kings(c).filter((id) => rel(c, 'you', id).met);
const near_you = (c) => {
  const home = seat_of(c, 'you')?.p || { x: 0, y: 0 },
    d = (id) => Math.hypot(seat_of(c, id).p.x - home.x, seat_of(c, id).p.y - home.y);
  return most(c, free_kings(c), (id) => -d(id));
};
const force = (c, by, to, share, place = seat_of(c, to)?.id || '') => ({ by, to, place, share, pw: Math.round(strength(c, by) * share) });
const goal = (c, id, kind, to, text) => {
  const l = c.lords.get(id);
  l.goal = { kind, to, place: '', t: c.t, u: 100, why: [{ text, n: 100 }], prog: c.t, won: 0, fail: 0, step: 0, sign: 0 };
};
const march = (c, A) => {
  // in a crisis each has a turn of his own (call_step in crisis.js): one war plan in a step
  if (c.crisis?.stage === 'on') return void (c.crisis.x.go = [...(c.crisis.x.go || []), ...A.armies.map((a) => ({ by: a.by, to: a.place, text: A.why }))]);
  for (const a of A.armies)
    c.do({
      do: 'op_go',
      by: a.by,
      kind: 'siege',
      to: a.place,
      reason: { key: 'crisis', text: A.why },
    });
};
const war = (c, a, b, text) => war_start(c, a, b, { key: 'crisis', text });
// look(c) -> {armies, realms, why}; go(c, F): what they do then
const CRISIS = {
  1: {
    look(c) {
      const foe = alive(c, c.nemesis?.who) && c.nemesis?.who !== 'you' && c.nemesis?.who ? c.nemesis.who : near_you(c),
        friend =
          foe &&
          most(
            c,
            free_kings(c).filter((id) => id !== foe && !allies(c, id).includes('you')),
            (id) => rel(c, id, foe).feel,
          );
      return {
        realms: [foe, friend].filter(Boolean),
        armies: [foe && force(c, foe, 'you', 0.6), friend && force(c, friend, 'you', 0.4)].filter(Boolean),
        why: 'They think winter will open your gates',
      };
    },
    go(c, F) {
      for (const id of F.realms) war(c, id, 'you', F.why);
      march(c, F);
    },
  },
  2: {
    look(c) {
      const L = knows_you(c).filter((id) => kingdom_of(c, id).n.trust < 0.8 && !at_war(c, id, 'you')),
        id = most(c, L, (o) => rel(c, o, 'you').feel);
      return { realms: id ? [id] : [], armies: [], why: 'The best friend stands nearest to your back' };
    },
    go: (c, F) => F.realms[0] && goal(c, F.realms[0], 'betray', 'you', F.why),
  },
  3: {
    look(c) {
      const id = most(
        c,
        free_kings(c).filter((o) => !allies(c, o).includes('you')),
        (o) => kingdom_of(c, o).n.cunning,
      );
      return { realms: id ? [id] : [], armies: [], why: 'Somebody pays your workers to stay at home' };
    },
    go() {}, // crisis.js counts what it costs you: no soldier moves
  },
  4: {
    look(c) {
      // everybody stands with whom he likes better: you, or the strongest who is not your friend
      const L = free_kings(c),
        head = most(
          c,
          L.filter((id) => !allies(c, id).includes('you')),
          (id) => strength(c, id),
        ),
        them = L.filter((id) => id !== head && head && !allies(c, id).includes('you') && rel(c, id, head).feel >= rel(c, id, 'you').feel);
      return {
        realms: head ? [head, ...them] : [],
        armies: head ? [head, ...them].map((id) => force(c, id, 'you', 0.35)) : [],
        why: 'The world has split in two',
      };
    },
    go(c, F) {
      const [head] = F.realms;
      if (!head) return;
      war(c, head, 'you', F.why);
      for (const id of free_kings(c)) if (!F.realms.includes(id)) war(c, id, head, F.why);
      for (const id of F.realms.slice(1)) war(c, id, 'you', F.why);
    },
  },
  5: {
    look(c) {
      const L = free_kings(c).filter((id) => c.lords.get(id).nukes > 0),
        id = most(c, L.length ? L : free_kings(c), (o) => kingdom_of(c, o).n.pride);
      return { realms: id ? [id] : [], armies: id ? [force(c, id, 'you', 0)] : [], why: 'A proud king has a hand on the great switch' };
    },
    go() {}, // the strike stands ready for six days: crisis.js and nuke.js
  },
  6: {
    look(c) {
      const id = most(c, free_kings(c), (o) => kingdom_of(c, o).n.curious);
      return { realms: id ? [id] : [], armies: [], why: 'They know most about the machines that fell silent' };
    },
    go() {},
  },
  7: {
    look: (c) => ({
      realms: free_kings(c),
      armies: free_kings(c).map((id) => force(c, id, 'you', 0.5)),
      why: 'Everybody who is left stands together once more',
    }),
    go(c, F) {
      for (const id of F.realms) war(c, id, 'you', F.why);
    },
  },
};
export function crisis_force(c, id, stage = '') {
  const K = CRISIS[id || c.age_of('you')];
  if (!K) return { armies: [], realms: [], why: '' };
  const F = K.look(c);
  if (stage === 'go') K.go(c, F);
  return F;
}
