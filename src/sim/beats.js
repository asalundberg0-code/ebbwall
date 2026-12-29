// What the pace keeper (pace.js) sees of the world, and the sources whose cause exists already. Kings, wars, spies, dangers, crises, bets and the nemesis bring
// theirs from their own files with add_source. Every source has a real cause in the state and at least two answers somebody sensible might choose.
import { add_source, pace_hands, words_for, words_used } from './pace.js';
import { ask_player, add_ask } from './decide.js';
import { pc } from './slots.js';
import { seat_id } from './seat.js';
import { tale_when, tale_make, small_when, small_make } from './goals.js';
import { TECH, open, price, best_research } from './research.js';
import { next_new } from './ages.js';
import { AGE } from './ages/all.js';
import { STEPS as OPENING } from './opening.js';
import { sellers, name_of, key_room } from './goods.js';
import { KEY_GOODS } from './goods_table.js';
import { rel, feel_add2, faith_add } from './power/relations.js';
import { strength } from './power/realms.js';
import { lord_power } from './lords.js';
import { kingdom_of } from './power/kingdoms.js';
import { weather_at } from './sky.js';
import { water } from './waters.js';
import { row_of } from './units.js';
import { count } from './city.js';

const low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  living = (c) => [...c.lords.values()].filter((l) => l.alive !== false && l.state !== 'fallen'),
  yours = (c) => c._list().filter((p) => p.owner === 'you'),
  city = (p) => p.kind !== 'site';

// ---------------------------------------------------------------- what the keeper asks
const power_of = (c, l) => strength(c, l.id) || lord_power(c, l);
const best = (L, f) => L.reduce((a, x) => (f(x) > (a ? f(a) : 0) ? x : a), null);
const wants = (l, kinds) => (kinds.includes(l.goal?.kind) ? l.goal.u || 1 : 0);
pace_hands({
  resting: (c) => OPENING.length > 0 && !!c.play.open.on,
  near(c) {
    const L = yours(c).filter(city);
    return {
      near: L.some((p) => c.danger_near(p)),
      war: living(c).some((l) => l.at_war),
      siege: c._list().some((p) => p.siege && (p.owner === 'you' || p.siege.by === 'you')) || c.fights.some((f) => f.owner.includes('you')),
      trouble: L.some((p) => p.hungry > 0.4 || p.calm < 25),
      op: (c.ops || []).some((o) => o.by === 'you' && !o.result),
    };
  },
  owns: (c) => yours(c).filter(city).length,
  // new things so far: inventions, their first drawings (half way), kings you met
  learned(c) {
    const R = c.research,
      half = R.now && R.points >= price(c, R.now) / 2 ? 1 : 0;
    return R.done.length * 2 + half + living(c).filter((l) => rel(c, 'you', l.id).met).length;
  },
  eta: (c) => next_new(c)?.eta ?? null,
  // who has a reason to come: he wants something of yours, or cannot stand you
  grudge: (c) =>
    best(living(c), (l) => {
      const r = rel(c, l.id, 'you');
      return !r.met || (r.truce || 0) > c.t ? 0 : Math.max(0, -r.feel) + (l.goal?.to === 'you' ? wants(l, ['conquer', 'avenge', 'raid']) : 0);
    })?.id || '',
  restless: (c) => best(living(c), (l) => (l.goal?.to === 'you' ? 0 : wants(l, ['conquer', 'avenge'])))?.id || '',
  far_war: (c) => (c.wars || []).some((w) => !w.over && ![...(w.a || []), ...(w.b || [])].includes('you')),
  strongest: (c) =>
    best(
      living(c).filter((l) => rel(c, 'you', l.id).met),
      (l) => power_of(c, l),
    )?.id || '',
  weak: (c, id, n) => feel_add2(c, id, 'you', 'weak', 'You look weak', n),
  siege_event,
});

// ---------------------------------------------------------------- stories and small events: goals.js, tales.js
add_source({ id: 'tale', when: tale_when, make: tale_make });
add_source({ id: 'small', when: small_when, make: small_make });

// ---------------------------------------------------------------- what to learn next: two roads, and the scholars sit idle
const FORK = [
  (a, b) => `Your scholars have closed their books and look at you. ${a} or ${b}?`,
  (a, b) => `Two tables, two quarrels: one half wants ${low(a)}, the other ${low(b)}.`,
  (a, b) => `The candles are lit and nobody knows what to study. ${a}, or ${low(b)}?`,
  (a, b) => `A teacher will stay with you if you choose today: ${low(a)} or ${low(b)}.`,
  (a, b) => `The masters have drawn lots and do not like the result. You decide: ${low(a)} or ${low(b)}.`,
];
add_source({
  id: 'fork',
  every: 300,
  when(c) {
    const R = c.research;
    if (R.now || R.queue.length) return null;
    const a = best_research(c),
      b = a && best_research(c, '', new Set([a]));
    return a && b && open(c, a) && open(c, b) ? [a, b] : null;
  },
  make(c, [a, b]) {
    const n = c.play.beat.n_age.fork || 0,
      option = (id) => ({ id, text: TECH[id].name, help: TECH[id].does, cmd: { do: 'research', id } });
    return ask_player(c, {
      kind: 'fork',
      key: `fork:${a}:${b}`,
      size: 2,
      never: true,
      text: FORK[n % FORK.length](TECH[a].name, TECH[b].name),
      options: [option(a), option(b), { id: 'later', text: 'I will think about it', help: 'Nobody studies anything until you choose.' }],
    });
  },
});

// ---------------------------------------------------------------- a trader with a key good you are short of
const LOAD = 4,
  SHORT = 12,
  ROB = 'Robbed a trader';
const CARAVAN = [
  (n, g, w) => `Mules from ${w} stand at your gate with ${n} ${g}. The guards are two boys and a dog.`,
  (n, g, w) => `A merchant of ${w} spreads his cloth in your yard. On it: ${n} ${g}.`,
  (n, g, w) => `Carts from ${w} want to cross your land with ${n} ${g}. You have hardly any.`,
  (n, g, w) => `"${n} ${g}, and I am in a hurry," says a trader from ${w}. It is getting dark.`,
].map((say) => ({ say }));
add_source({
  id: 'caravan',
  about: (c, x) => x.key,
  when(c) {
    if (c.t < 900) return null;
    for (const key of KEY_GOODS[c.age]) {
      if ((c.vault.keys[key] || 0) >= SHORT || key_room(c) < LOAD) continue;
      const s = sellers(c, key).find((x) => x.n >= LOAD && !x.king && !x.dealer);
      if (s && c.vault.store.gold >= s.price * LOAD) return { key, from: s.id };
    }
    return null;
  },
  make(c, x) {
    const W = words_for(c, 'caravan', CARAVAN),
      name = low(name_of(x.key)),
      from = c.places.get(x.from).name,
      cmd = { do: 'buy_key', key: x.key, n: LOAD, from: x.from };
    if (!W) return 0;
    const id = ask_player(c, {
      kind: 'caravan',
      key: 'caravan:' + x.key,
      x: { key: x.key, from: x.from },
      text: W.say(LOAD, name, from),
      options: [
        { id: 'buy', text: `Buy ${LOAD} ${name}`, help: `${from} gets the gold, you get the ${name}.`, cost: c.preview(cmd).cost, cmd },
        { id: 'rob', text: 'Take them', help: `You pay nothing. Your word is worth 12 less, and ${from} will sell you nothing for a long time.` },
        { id: 'no', text: 'Let him pass', help: 'Nothing changes.' },
      ],
    });
    if (id) words_used(c, 'caravan');
    return id;
  },
});
add_ask('caravan', {
  answer(c, q, o) {
    if (o.id !== 'rob') return;
    const { key, from } = q.x,
      pl = c.places.get(from);
    c.vault.keys[key] = Math.min(key_room(c), (c.vault.keys[key] || 0) + LOAD);
    faith_add(c, 'you', -12, ROB);
    if (pl) pl.feel = Math.min(pl.feel || 0, 0) - 40;
    for (const l of living(c)) if (rel(c, 'you', l.id).met) feel_add2(c, l.id, 'you', 'robber', ROB, -4, 20);
    c.tell('robbed', `${LOAD} ${low(name_of(key))} are yours. ${pl?.name || 'His town'} has closed its gate to you.`, pl?.p || null, 'good');
  },
});

// ---------------------------------------------------------------- a place you took and that has had enough
const UNCALM = [
  (p) => `Tools go missing in ${p}. Every evening more men stand in the lanes and stop talking when a guard comes.`,
  (p) => `Somebody has hung your banner upside down over the well of ${p}.`,
  (p) => `In ${p} they sing the old king's song again, with the windows open.`,
  (p) => `The headman of ${p} asks for a word. He does not take off his hat.`,
  (p) => `Your tax man came back from ${p} on foot. He had a horse this morning.`,
  (p) => `The smiths of ${p} work at night, and nobody has ordered anything.`,
].map((say) => ({ say }));
const RULES = [
  ['buy', 'Pay them', 'Gold for the headmen. They grow calm.'],
  ['local', 'One of their own shall rule', 'They like it. He may change sides one day.'],
  ['hard', 'More guards, hard laws', 'It holds for now. They will hate you more.'],
];
add_source({
  id: 'uncalm',
  about: (c, x) => x,
  when: (c) =>
    yours(c)
      .filter((p) => city(p) && p.id !== seat_id(c) && p.calm < 25 && !p.siege)
      .sort((a, b) => a.calm - b.calm)[0]?.id || null,
  make(c, id) {
    const pl = c.places.get(id),
      W = words_for(c, 'uncalm', UNCALM),
      L = RULES.map(([how, text, help]) => ({ id: how, text, help, cmd: { do: 'rule', place: id, how } })).filter((o) => c.preview(o.cmd).ok);
    if (!W || !L.length) return 0;
    for (const o of L) o.cost = c.preview(o.cmd).cost;
    const n = ask_player(c, {
      kind: 'uncalm',
      key: 'uncalm:' + id,
      size: 2,
      p: pl.p,
      x: { place: id },
      text: W.say(pl.name),
      options: [...L.slice(0, 2), { id: 'wait', text: 'Wait and see', help: 'If nothing changes, they will rise against you.' }],
    });
    if (n) words_used(c, 'uncalm');
    return n;
  },
});

// ---------------------------------------------------------------- what happens while you lie before a place
// c.siege_seen: the ids of each of your last sieges and of this one, newest last. pl.siege.next: when the next one may come, on the player's clock.
const SIEGES = 4,
  EVERY = [60, 90];
const any = (o, f) => Object.keys(o || {}).some((k) => o[k] > 0 && f(k));
const between = (v, [a, b]) => v >= a && v <= b;
function wet(c, pl) {
  const L = c.land;
  for (let y = -14; y <= 14; y += 2)
    for (let x = -14; x <= 14; x += 2) {
      const tx = Math.floor(pl.p.x + x + L.HALF),
        ty = Math.floor(pl.p.y + y + L.HALF);
      if (tx >= 0 && ty >= 0 && tx < L.N && ty < L.N && water(L, ty * L.N + tx)) return true; // past the edge is no water
    }
  return false;
}
const HOLDS = {
  way: (c, pl, s, a, v) => s.way === v,
  men: (c, pl, s, a, v) => count(a?.units || {}) >= v,
  season: (c, pl, s, a, v) => c.season_name === v,
  sky: (c, pl, s, a, v) => v.includes(c.weather) || v.includes(weather_at(c, pl.p).kind),
  star: (c, pl) => between(c.age_of(pl.owner), [2, 4]),
  guns: (c, pl, s, a) => any(a?.engines, () => true) || any(a?.units, (k) => row_of(k)?.body === 'gun'),
  rail: (c, pl) => (c.ways || []).some((w) => w.kind === 'rail' && (w.from === pl.id || w.to === pl.id)),
  coast: (c, pl) => !!c.land.places.get(pl.id)?.coast,
  relief: (c, pl) => s_friends(c, pl),
  spirit: (c, pl, s, a, v) => between(s.spirit ?? 100, v),
  ring: (c, pl, s, a, v) => between(s.ring ?? 0, v),
  until: (c, pl, s, a, v) => c.age <= v,
  his: (c, pl, s, a, v) => c.age_of(pl.owner) >= v,
  machines: (c, pl, s, a) => any(a?.units, (k) => row_of(k)?.body === 'steel'),
  water: (c, pl) => wet(c, pl),
};
// his king has another army, or men elsewhere
const s_friends = (c, pl) =>
  c.lords.has(pl.owner) &&
  ([...c.armies.values()].some((a) => a.owner === pl.owner) || c._list().some((q) => q !== pl && q.owner === pl.owner && count(q.garrison) > 20));
export const fits = (c, pl, when) => Object.keys(when || {}).every((k) => HOLDS[k]?.(c, pl, pl.siege, c.armies.get(pl.siege.army), when[k]));
function siege_event(c, pl) {
  const s = pl.siege,
    now = pc(c);
  if (!s || s.by !== 'you' || c.busy_fight || c.fights.some((f) => f.place === pl.id)) return null;
  if (s.next === undefined) {
    s.next = now + c.range(...EVERY);
    c.siege_seen.push([]);
    while (c.siege_seen.length > SIEGES) c.siege_seen.shift();
  }
  if (now < s.next) return null;
  s.next = now + c.range(...EVERY);
  const seen = new Set([...c.siege_seen.flat(), ...(s.seen || [])]),
    age = c.age,
    L = [];
  // those of this age count three times, the king's own twice, older ones that still make sense once
  AGE.slice(0, age).forEach((A, i) => {
    for (const row of A.sieges) if (!seen.has(row.id) && fits(c, pl, row.when)) for (let n = i + 1 === age ? 3 : 1; n; n--) L.push(row);
  });
  const his = c.lords.has(pl.owner) && kingdom_of(c, pl.owner)?.siege;
  if (his && !seen.has(his.id) && fits(c, pl, his.when)) L.push(his, his);
  // where little is left, the next sieges need some of it
  if (!L.length || (s.seen?.length >= 2 && new Set(L).size <= 4)) return null;
  const row = c.pick(L),
    fill = (t) => t.replaceAll('{place}', pl.name).replaceAll('{king}', c.who(pl.owner) || 'their king');
  (s.seen ||= []).push(row.id);
  c.siege_seen.at(-1)?.push(row.id);
  return { ...row, text: fill(row.text), answers: row.answers.map(([t, x]) => [fill(t), x]) };
}
