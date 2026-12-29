// The great war: one in every age from the second on, in its first third, by the king who has sworn to see you fall. brain.js calls great_step on your turn.
//   word    he says it, with the day and his way: three places of yours, one after the other (his front), and the place where he can be hurt most
//   on      he comes with the soldiers he has: up to three big attacks on that way, one after the other. No peace before it is decided
//   end     whoever has won two of them has won the war; his weak place, taken by you, counts as one. The loser pays: gold and land, and all the others see it
// c.brain.great = { age, at: when he speaks, who, stage: 'word' | 'on' | 'over', t, start, front: [ids], aim: his own weak place, n, op, next, host, yours, his, tries }
import { Defs } from '../defs.js';
import { AGE_LEN } from '../eras.js';
import { count } from '../city.js';
import { crisis_now, n_many } from '../leaf.js';
import { intel_of, intel_set } from '../intel.js';
import { power } from '../lords.js';
import { hard } from '../difficulty.js';
import { known_place, reveal } from '../fog.js';
import { power_event } from '../slots.js';
import { great } from '../scenes.js';
import { say_line } from './kingdoms.js';
import { places_of, seat_of, strength, income_of } from './realms.js';
import { feel_add2, rel } from './relations.js';
import { swear } from './nemesis.js';
import { quiet } from './turn.js';
import { at_war, over_of, war_start } from './wars.js';

const DAY = Defs.CITY.day,
  SPEAKS = [0.08, 0.2], // of the age: then he says it, somewhere in between
  WORD = 1.5, // days from his word to the first march
  REST = [300, 480], // seconds between two attacks
  APART = 3, // days of rest after a war before the next is called
  LONGEST = 0.3 * AGE_LEN, // then it ends as it stands
  NAMES = ['first', 'second', 'third'],
  NEAR = 90, // tiles round the named place that belong to its battle
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  walled = (q) => q.kind === 'castle' || q.kind === 'home',
  five = (n) => Math.floor(n / 5) * 5;

export const great_of = (c) => (['word', 'on'].includes(c.brain?.great?.stage) ? c.brain.great.who : '');

// The sworn enemy, if he can still fight; else whoever likes you least of those who can
function enemy(c) {
  const L = [...c.lords.values()].filter((l) => l.alive && !over_of(c, l.id) && seat_of(c, l.id)?.owner === l.id),
    most = Math.max(1, ...L.map((l) => strength(c, l.id))),
    sworn = c.nemesis?.stage === 'sworn' ? c.nemesis.who : '',
    home = seat_of(c, 'you');
  const v = (l) =>
    (l.id === sworn ? 80 : 0) +
    (100 * strength(c, l.id)) / most -
    rel(c, l.id, 'you').feel -
    dist(seat_of(c, l.id).p, home.p) / 8 -
    (rel(c, l.id, 'you').truce > c.t ? 60 : 0) -
    (rel(c, l.id, 'you').pact.ally > c.t || rel(c, l.id, 'you').pact.defend > c.t ? 150 : 0);
  return L.filter((l) => strength(c, l.id) > 0.45 * most).sort((a, b) => v(b) - v(a) || (a.id < b.id ? -1 : 1))[0];
}
// His way into your land: a place at the border, the castle behind it, and the best you have near there
function front_of(c, l) {
  const his = places_of(c, l.id).filter((q) => q.kind !== 'site'),
    far = (q) => his.reduce((d, p) => Math.min(d, dist(p.p, q.p)), Infinity),
    L = places_of(c, 'you')
      .filter((q) => q.kind !== 'site' && !q.siege)
      .map((q) => ({ q, d: far(q) }))
      .sort((a, b) => a.d - b.d || (a.q.id < b.q.id ? -1 : 1)),
    out = [];
  const take = (f) => {
    const x = L.find((y) => !out.includes(y.q.id) && f(y.q));
    if (x) out.push(x.q.id);
  };
  take((q) => !walled(q));
  take((q) => q.kind === 'castle');
  take((q) => walled(q) && (q !== seat_of(c, 'you') || L.length < 4));
  while (out.length < Math.min(3, L.length)) take(() => true);
  return out;
}
// Where he can be hurt: his castle nearest to you, not the capital
function aim_at(c, l) {
  const you = places_of(c, 'you').filter((q) => q.kind !== 'site'),
    far = (q) => you.reduce((d, p) => Math.min(d, dist(p.p, q.p)), Infinity),
    seat = seat_of(c, l.id),
    L = places_of(c, l.id).filter((q) => q !== seat && q.kind !== 'site');
  return L.sort((a, b) => walled(b) - walled(a) || far(a) - far(b) || (a.id < b.id ? -1 : 1))[0]?.id || '';
}
const name = (c, id) => c.places.get(id)?.name || '';

export function great_step(c) {
  const age = c.age_of('you'),
    G = (c.brain.great ||= { age: 1, stage: 'over' });
  if (G.stage === 'word') return word(c, G);
  if (G.stage === 'on') return war(c, G);
  if (age < 2 || G.age >= age || c.play?.exile || c.over) return;
  const t0 = c.play?.arc?.age_t?.[age - 1] ?? c.t;
  if (G.plan !== age) {
    G.plan = age;
    G.at = t0 + c.range(SPEAKS[0], SPEAKS[1]) * AGE_LEN;
  }
  if (c.t < (G.ended ?? -1e9) + APART * DAY) return; // a won war is over first, before the next is called
  if (c.t < G.at || crisis_now(c) || quiet(c) || c.t < (c.play?.safe || 0)) return;
  const l = enemy(c),
    front = l && front_of(c, l);
  if (!l || !front.length) return void (G.at = c.t + DAY);
  if (!rel(c, l.id, 'you').met) power_event(c, { kind: 'met', by: l.id, to: 'you' });
  swear(c, l.id);
  c.brain.great = {
    age,
    plan: age,
    stage: 'word',
    who: l.id,
    t: c.t,
    start: c.t + WORD * DAY * (hard(c).rest ?? 1),
    front,
    aim: aim_at(c, l),
    n: 0,
    yours: 0,
    his: 0,
    tries: 0,
  };
  // his next castle is no secret any more
  const goal = c.places.get(c.brain.great.aim);
  if (goal && !known_place(c, goal.id)) reveal(c, goal.p, 24, 'great');
  const way = front.map((id) => name(c, id)),
    G2 = c.brain.great;
  c.tell(
    'war',
    `${l.name} calls every soldier to the flag: "${say_line(c, l.id, 'war')}" The great war of this age begins in ${n_many(Math.round((G2.start - c.t) / DAY) || 1, 'day')}. The way leads by ${way.join(', then ')}.${G2.aim ? ` If ${name(c, G2.aim)} or the capital ${seat_of(c, l.id).name} falls to you, that counts as a battle won. Whoever wins two has won the war.` : ''}`,
    c.places.get(front[0])?.p || null,
    'bad',
    3,
    'great',
  );
  // a card of its own that waits for room (stop.js 'great'): as 'war' it named a king who is no enemy yet, and a card that had to wait was dropped
  const n = c.news.at(-1);
  if (n?.go === 'great' && n.t === c.t) Object.assign(n, { stop: 'great', lord: l.id });
}
function word(c, G) {
  const l = c.lords.get(G.who);
  if (!l?.alive || over_of(c, G.who)) return void Object.assign(G, { stage: 'over', how: 'gone' });
  if (c.t < G.start || c.play?.exile) return;
  // what else he has under way stops: every man is needed here
  for (const o of [...(c.ops || [])])
    if (o.by === l.id && !o.result && !['relief', 'fort'].includes(o.kind)) c.do({ do: 'op', by: l.id, id: o.id, what: 'stop' });
  if (!at_war(c, l.id, 'you')) war_start(c, l.id, 'you', { key: 'great', text: 'The great war of this age' });
  if (!at_war(c, l.id, 'you')) return void Object.assign(G, { stage: 'over', how: 'gone' });
  Object.assign(G, { stage: 'on', t: c.t, next: c.t });
}
// a battle of the great war that is over: its box waits for a place on the screen, however full the hour is (news.js REACH 'battle')
// what of his counts as a battle won when it falls to you: his weak place, and the capital he had when the war was called or has moved to (once)
export const prize = (c, G) => (G.capital ? { place: G.capital, won: true } : { place: seat_of(c, G.who)?.id || '', won: false });
function loud(c) {
  const n = c.news.at(-1);
  if (n?.t === c.t && n.e === 'war') n.must = 1;
}
function war(c, G) {
  const l = c.lords.get(G.who);
  if (!l?.alive || over_of(c, G.who)) return end(c, G, 'you');
  if (!at_war(c, l.id, 'you')) {
    // he was beaten and has offered terms, or the great bomb has ended it
    Object.assign(G, { stage: 'over', how: 'peace', ended: c.t });
    return void c.tell(
      'peace',
      `The great war of this age is over: there is peace between you and ${l.name}. It stood ${G.yours} to ${G.his}.`,
      null,
      'good',
      2,
    );
  }
  if (G.aim && G.aim === G.capital) G.aim = ''; // he had moved there: one place counts once
  if (G.aim && c.places.get(G.aim)?.owner === 'you') {
    const q = c.places.get(G.aim);
    G.aim = '';
    if (++G.yours < 2) {
      c.tell('war', `${q.name} is yours. That counts as a battle won in the great war: ${G.yours} to ${G.his}.`, q.p, 'good', 2);
      loud(c);
    }
  }
  if (G.capital && !G.counted) {
    // nothing he has is worth more to him: it weighs as much as a field
    G.counted = 1;
    if (++G.yours < 2) {
      c.tell('war', `${name(c, G.capital)}, the capital of ${l.name}, is yours. That counts as a battle won in the great war: ${G.yours} to ${G.his}.`, c.places.get(G.capital).p, 'good', 2, 'great');
      loud(c);
    }
  }
  if (G.yours >= 2) return end(c, G, 'you'); // two are enough: what he still has on the road can turn nothing round
  if (G.op) {
    const o = (c.ops || []).find((x) => x.id === G.op),
      q = c.places.get(G.to);
    // who lies before the walls has come, and a fight there is part of this battle, also when it is your relief that strikes him in the open
    if (q?.siege?.by === l.id) G.met = 1;
    if (o && !o.result) return;
    if (q && c.fights.some((f) => f.owner.includes(l.id) && f.owner.includes('you') && (f.place === q.id || dist(f.p, q.p) < NEAR))) return;
    G.op = 0;
    const lost = q?.owner === l.id;
    G.next = c.t + c.range(...REST) * (hard(c).rest ?? 1);
    // whoever turned round on the way has not fought: another place
    if (!lost && !G.met && G.tries++ < 3) return;
    G.n++;
    G[lost ? 'his' : 'yours']++;
    if (G.his < 2 && G.yours < 2 && G.n < 3) {
      c.tell(
        'war',
        `The ${NAMES[G.n - 1]} battle of the great war is ${lost ? `lost: ${q.name} is ${l.name}'s` : `won: ${q.name} has held`}. ${G.yours} to ${G.his}.`,
        q.p,
        lost ? 'bad' : 'good',
        2,
        'great',
      );
      loud(c);
    }
  }
  if (G.his >= 2 || G.yours >= 2 || G.n >= 3 || c.t - G.t > LONGEST) return end(c, G, G.yours > G.his ? 'you' : G.his > G.yours ? l.id : '');
  if (c.t >= G.next && !crisis_now(c)) march(c, G, l);
}
// One big attack on the next place of his way, with as many as he can send
function march(c, G, l) {
  const own = (id) => c.places.get(id)?.owner === 'you' && !c.places.get(id).siege,
    L = [...G.front.slice(G.n + (G.tries % 3)), ...G.front, ...front_of(c, l)].filter(own);
  G.next = c.t + 60;
  const q = c.places.get(L[0]);
  if (!q) return;
  if (intel_of(c, l.id, q).lvl < 2) intel_set(c, l.id, q.id, 2);
  // as many as make it a real battle: more than stand there, a third of all you have, never more than he can send
  G.host = Math.max(1.5 * power(q.garrison), 0.33 * strength(c, 'you'), 0.35 * strength(c, l.id)) * (hard(c).host ?? 1);
  const cmd = { do: 'op_go', by: l.id, to: q.id, mode: 'leave', start: 'now', reason: { key: 'great', text: 'The great war of this age' } };
  let r = { ok: false };
  for (const kind of [walled(q) ? 'siege' : 'take', 'landing']) if (!r.ok) r = c.do({ ...cmd, kind });
  if (!r.ok) return void (G.tries++, (G.why = r.why));
  // the battle is the same, the field is another: one line says why
  const old = G.at_n === G.n && G.to !== q.id && c.places.get(G.to),
    guards = (x) => count(x.garrison),
    why = !old
      ? ''
      : old.owner !== 'you'
        ? `${old.name} is not yours any more.`
        : guards(old) > guards(q)
          ? `${old.name} has ${n_many(guards(old), 'man', 'men')} on guard and ${q.name} only ${guards(q)}.`
          : `The march on ${old.name} came to nothing.`;
  Object.assign(G, { op: r.id, to: q.id, met: 0, at_n: G.n });
  c.tell('war', old ? `${l.name} turns from ${old.name} to ${q.name}. ${why} It is still the ${NAMES[G.n]} battle of the great war.` : `The ${NAMES[G.n]} battle of the great war: ${l.name} marches on ${q.name} with every soldier that can be spared.`, q.p, 'bad', 2, 'great');
}
export function great_hear(c, e) {
  const G = c.brain?.great;
  if (['word', 'on'].includes(G?.stage) && e.x?.seat && (e.kind === 'taken' ? e.by === 'you' && e.to === G.who : e.kind === 'revolt' && e.to === 'you' && e.by === G.who)) G.capital ||= e.place;
  if (G?.stage === 'on' && e.kind === 'fight_end' && [e.by, e.to].includes(G.who) && [e.by, e.to].includes('you')) G.met = 1;
}
// It ends, and one feels it: gold and land change hands, the people dance or are silent, and the other kings have seen it
function end(c, G, who) {
  const l = c.lords.get(G.who);
  Object.assign(G, { stage: 'over', how: who || 'even', ended: c.t });
  if (G.op) c.do({ do: 'op', by: G.who, id: G.op, what: 'stop' });
  if (!l?.alive || !at_war(c, G.who, 'you')) return;
  const mood = (n, text) => (G.on = [{ all: 1, k: 1, until: c.t + 4 * DAY, x: { mood: n, text } }]),
    kings = [...c.lords.values()].filter((o) => o.alive && o !== l && rel(c, o.id, 'you').met);
  if (who === 'you') {
    const seat = seat_of(c, G.who),
      land =
        G.aim && c.places.get(G.aim)?.owner === G.who && G.aim !== seat?.id && places_of(c, G.who).filter((q) => q.kind !== 'site').length > 2
          ? G.aim
          : '',
      gold = five(Math.min(l.gold, 4 * income_of(c, G.who).gold)),
      // the peace ends your sieges in his land: the one card says so, and the small lines of the same hour are left out
      rings = places_of(c, G.who).filter((q) => q.siege?.by === 'you' && q.id !== land),
      last = c.news.at(-1);
    for (const q of rings) q.siege.peace = 1;
    power_event(c, {
      kind: 'peace',
      by: G.who,
      to: 'you',
      n: 12,
      x: { truce: 12, give: { gold, goods: {}, place: land }, want: { gold: 0, goods: {}, place: '' }, told: 1 },
    });
    mood(8, 'The great war is won');
    for (const o of kings) feel_add2(c, o.id, 'you', 'great', `Beat ${l.short} in the great war`, 8);
    while (c.news.at(-1) !== last && c.news.at(-1)?.e === 'peace') c.news.pop(); // "Your soldiers turn back from his land"
    great(
      c,
      'peace',
      `The great war is won. ${l.name} pays ${gold} gold${land ? ` and gives up ${name(c, land)}` : ''}.${rings.length ? ` There is peace for 12 days, so your siege of ${rings.map((q) => q.name).join(' and ')} ends and your men come home.` : ''} In every place of yours they dance until the morning.`,
      null,
      'good',
      { stop: 'won', lord: G.who },
    );
  } else if (who) {
    const chest = seat_of(c, 'you')?.store.gold || 0,
      gold = five(0.25 * chest);
    power_event(c, {
      kind: 'peace',
      by: G.who,
      to: 'you',
      n: 6,
      x: { truce: 6, give: { gold: 0, goods: {}, place: '' }, want: { gold, goods: {}, place: '' }, told: 1 },
    });
    mood(-8, 'The great war is lost');
    c.tell(
      'peace',
      `The great war is lost. ${l.name} keeps what was taken, and carries ${gold} of your gold home. Nobody sings today.`,
      null,
      'bad',
      3,
    );
    // a loss needs the word as much as a win: its own card, with what it cost and what is left to do (stop.js 'lostwar')
    const n = c.news.at(-1);
    if (n?.t === c.t && n.text.startsWith('The great war is lost')) Object.assign(n, { stop: 'lostwar', lord: G.who, gold, score: [G.yours, G.his] });
  } else {
    power_event(c, { kind: 'peace', by: G.who, to: 'you', n: 6, x: { truce: 6, told: 1 } });
    c.tell('peace', `The great war ends as it began. Neither you nor ${l.name} can go on.`, null, '', 3);
  }
}
