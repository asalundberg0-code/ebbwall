// The great bomb of the Modern age: docs/full/war.md 13.1 and power.md 10.5. Possible, never clever by habit: six prices follow every use, whoever it was.
//   {do:'nuke', from?, target}            asks: opens a letter with all six prices. Only its first answer sends the bomb. target: a place or an army of a king
//   {do:'nuke', what:'build', from}       one more, a season of work, three at most
//   {do:'nuke', what:'open'}               the second way: whoever answered "For light" in the Quiet Valley can still turn it to the weapon, for gold, a season and the other kings' trust
//   {do:'nuke', what:'threat', to, kind:'truce'|'tribute', want?}   the deal with 25 more behind it. Costs 15 faith, whatever he says
//   {do:'nuke', what:'shelter', id} · {do:'nuke', what:'lift', id}   against a strike on you: people go below, or your siege ends and he puts it away
// nuke_preview(c, cmd)   the order looked at, with prices: [{id, text}]     nuke_prices(c, by, target)   the six alone
// nuke_view(c)           for a page: { open, have, making, most, cost, ok, why, used, grey, kings: [{id, n}], strikes }
// nuke_ground(c)         poisoned ground [{x, y, r, until}]     grey_year(c)   true while there is no sun     bright_shut(c)   the bright ending is closed
// nuke_words(c)          the sentence for the last page and the statue, or ''
// strike_now(c, by, target, why)     it has fallen, nobody could stop it: same ground, same six prices. For crisis.js (Six Days). { people, men, houses, places } or null
// strike_begin(c, by, target, why)   a king makes one ready before all eyes: two signs, two minutes, then it flies
// c.nuke = { poison, made: {owner: ready at}, told: {king: since when you know}, strikes: [{id, by, to, target, stage: 'sign' | 'ready' | 'out', go, m, why, siege, answer, shelter}],
//            fury: {owner: until}, low: {owner: until: his soldiers leave, his conquests seethe}, grey, sad, sure, threats: {king: t}, did: {king: 1}, day }.  How many somebody has: holder.nukes, how many he used: holder.used. c.air.ash = every use
// The flight itself is air.js: who gets through, shields, domes. On the land: c.shown blast {a: 4, n: 22} and nuke; the event 'nuke'.
import { PLANES, add_mission, fly, gets_through, plane_age, room_of } from './air.js'; // first: the circle of imports is entered as air.js does
import { Defs } from './defs.js';
import { SHIPS } from './ships.js';
import { cost_of_age, AGE_K } from './eras.js';
import { on_slot, power_event, show, pc } from './slots.js';
import { save_key } from './save.js';
import { house, n_many } from './leaf.js';
import { count } from './city.js';
import { of_place } from './walls.js';
import { town_real } from './towns.js';
import { block_hit, blocks_in } from './districts.js';
import { age_of, opened, needs_text } from './ages.js';
import { need_key, take_key } from './goods.js';
import { known_place, sees } from './fog.js';
import { power } from './lords.js';
import { sway } from './people.js';
import { annal } from './family.js';
import { ask_player, add_ask } from './decide.js';
import { on_card } from './cards.js';
import { rel, feel_add2, faith_add } from './power/relations.js';
import { war_start, over_of } from './power/wars.js';
import { folk_dies, folk_in, seat_of, places_of, income_of } from './power/realms.js';
import { kingdom_of } from './power/kingdoms.js';
import { JOBS8 } from './council/jobs.js';
import { sits, one, choices_of } from './council/members.js';
import './boon.js'; // it lays its part into leaf.js first, this file adds to it

const DAY = Defs.CITY.day,
  SEASON = DAY * Defs.CITY.season,
  { min, max, round, floor, ceil } = Math;
export const NUKE = {
  age: 5,
  gold: 900,
  uranium: 12,
  build: SEASON,
  most: 3,
  near: 22,
  far: 40,
  men: 0.7,
  people: 0.6,
  below: 0.3, // of the people when they are in the shelters
  houses: 0.45,
  fires: 0.1,
  keep: 0.1,
  poison: { r: 30, t: 6 * SEASON, loss: 0.02 },
  feel: -60,
  join: 8 * SEASON,
  answer: { hit: 0.9, other: 0.8, secs: 35 },
  mood: -25,
  sad: 4 * SEASON,
  bitter: { once: -25, day: -8 }, // calm in places of another people, at once and every day while the own people are sad
  leave: 0.05, // of all soldiers go home every day, just as long
  slow: 0.5, // so fast are new soldiers ready, just as long
  shut: 0.2, // of all gold, as long as nobody makes peace
  ash: 3,
  grey: 4 * SEASON,
  harvest: 0.35,
  bright: 2,
  along: 6, // machines that fly beside it, so that the one gets through; a boat brings its own four
  boat: 300, // reach of a boat with a silo
  sign: 60, // seconds of your own clock between the signs of a king
  turn: { gold: 3, time: SEASON, feel: -25 }, // the Quiet Valley turned to the weapon afterwards: gold as for so many bombs
  warn: 120, // and before it flies
  brave: 0.7,
  told: SEASON,
  sure: 300,
  threat: { might: 25, faith: -15, feel: -20, wait: 6 * DAY },
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why }),
  pct = (n) => `${round(n * 100)}%`,
  some = (n, w, more = w + 's') => `${n} ${n === 1 ? w : more}`,
  in_seasons = (t) => some(round(t / SEASON), 'season'),
  tenths = (x) => max(0, min(10, round(x * 10))),
  roll = (c, x) => floor(x) + (c.rnd() < x - floor(x) ? 1 : 0),
  holder = (c, id) => (id === 'you' ? c.you : c.lords.get(id)),
  alive = (c, id) => id === 'you' || !!c.lords.get(id)?.alive,
  everyone = (c) => ['you', ...c.lords.keys()],
  has = (c, id) => holder(c, id)?.nukes || 0,
  used = (c, id) => holder(c, id)?.used || 0,
  where = (c, id) => c.places.get(id) || c.armies.get(+id) || null,
  name_at = (t) => t?.name || 'the army',
  in_fight = (c, t) => !!t.fight || c.fights.some((f) => f.place === t.id || f.a.some((L) => L.includes(t.id))),
  met = (c, id) => id === 'you' || !!rel(c, 'you', id).met,
  book = (c) => c.nuke;

save_key('nuke', {
  fresh: () => ({ poison: [], made: {}, told: {}, strikes: [], fury: {}, low: {}, grey: 0, sad: 0, sure: null, threats: {}, did: {}, day: 0 }),
});

export const nuke_ground = (c) => (c.nuke?.poison || []).filter((q) => q.until > c.t);
export const grey_year = (c) => (c.nuke?.grey || 0) > c.t;
export const bright_shut = (c) => used(c, 'you') >= NUKE.bright;
export function nuke_words(c) {
  const n = c.full ? used(c, 'you') : 0;
  return !n ? '' : n === 1 ? 'Once you used the great bomb. The stone says so too.' : `You used the great bomb ${n === 2 ? 'twice' : n + ' times'}. No other line on the stone is cut as deep.`;
}

// ---------------------------------------------------------------- who can send one, and from where
// Every way to bring one there: [{from, role, p, d, X}], the surest first
function carriers(c, by, t, from = '') {
  const out = [],
    put = (id, role, p, reach, have, a = null, up = 0) => {
      const d = dist(p, t.p),
        n = min(NUKE.along, have),
        esc = role === 'bomber' ? min(4, up) : 0;
      if ((from !== '' && String(from) !== String(id)) || d > reach) return;
      out.push({ from: id, role, p, d, a, n, esc, X: gets_through(c, { by, to: t.owner, target: t.id, role, n, esc, p: t.p, nuke: 1 }) });
    };
  for (const pl of c._list())
    if (pl.owner === by)
      for (const role of pl.siege ? ['missile'] : ['missile', 'bomber']) // a silo needs no open road
        if (pl.air?.[role] > 0) put(pl.id, role, pl.p, PLANES[role].range[max(1, plane_age(c, by, role)) - 1], pl.air[role], null, pl.air.fighter || 0);
  for (const a of c.armies.values())
    if (a.sea && a.owner === by && !a.fight && Object.keys(a.units).some((k) => a.units[k] > 0 && SHIPS[k]?.[11]?.silo)) put(a.id, 'missile', a.p, NUKE.boat, 4, a);
  return out.sort((x, y) => y.X.through - x.X.through || x.d - y.d || (String(x.from) < String(y.from) ? -1 : 1));
}
// The largest city of somebody that one of `by` can reach. His own land is spared when there is a choice.
function city_of(c, by, of) {
  const L = places_of(c, of)
    .filter((q) => q.kind !== 'site' && !in_fight(c, q))
    .sort((a, b) => b.people - a.people || (a.id < b.id ? -1 : 1));
  const near = (q) => c._list().some((p) => p.owner === by && dist(p.p, q.p) < NUKE.poison.r);
  return L.find((q) => !near(q) && carriers(c, by, q).length) || L.find((q) => carriers(c, by, q).length) || null;
}
// The bomb leaves. ready: seconds of your own clock before it starts
function send(c, by, w, t, s) {
  const S = book(c),
    A = (c.air ||= { missions: [], sats: [], ash: [] }),
    ready = s.ready || 0;
  if (!has(c, by)) return null;
  let id = 0;
  if (w.a) {
    id = A.next = (A.next || 0) + 1;
    w.a.wing ||= { out: 0, lost: 0 };
    const M = { esc: 0, n: w.n, aim: '', of: by, from: w.from, role: 'missile', do: 'nuke', target: t.id, id, t0: c.t, known: 1 };
    A.missions.push({ ...M, p0: { x: w.p.x, y: w.p.y }, p: { x: t.p.x, y: t.p.y }, fly: max(10, round(w.d / 14)), stage: 'ready', go: pc(c) + ready, hit: 0 });
  } else id = fly(c, { of: by, from: w.from, role: w.role, n: w.n, ...(w.esc && { esc: w.esc }), do: 'nuke', target: t.id, p: t.p, known: 1, ...(ready && { ready }) });
  if (!id) return null;
  holder(c, by).nukes--;
  const o = { id: c.next++, by, to: t.owner, target: t.id, stage: ready ? 'ready' : 'out', go: pc(c) + ready, m: id, why: s.why || '', siege: s.siege || '', answer: s.answer ? 1 : 0, shelter: 0 };
  const old = S.strikes.indexOf(s);
  if (old >= 0) {
    o.id = s.id;
    o.shelter = s.shelter || 0;
    S.strikes[old] = o;
  } else S.strikes.push(o);
  return o;
}

// ---------------------------------------------------------------- the six prices
export function nuke_prices(c, by, target) {
  const t = where(c, target),
    you = by === 'you',
    kings = [...c.lords.keys()].filter((o) => o !== by && alive(c, o)),
    first = !everyone(c).some((o) => o !== by && used(c, o)),
    join = kings.filter((o) => over_of(c, o) !== by),
    armed = join.filter((o) => has(c, o) > 0 && c.nuke?.told[o]),
    n = (c.air?.ash?.length || 0) + 1,
    mine = used(c, by) + 1;
  return [
    { id: 'poison', text: `The land ${NUKE.poison.r} tiles around ${name_at(t)} is poisoned for 6 seasons. No food, no building, and every army there shrinks. Yours is not spared.` },
    {
      id: 'kings',
      text: `Every king thinks ${-NUKE.feel} worse of ${you ? 'you' : 'him'}${first ? `, and ${you ? 'your' : 'his'} word is worth 50 less` : ''}. All pacts and truces end.${first ? ` ${some(join.length, 'king')} who ${join.length === 1 ? 'does' : 'do'} not kneel to ${you ? 'you' : 'him'} go${join.length === 1 ? 'es' : ''} to war, and nobody makes peace for ${in_seasons(NUKE.join)}. As long nobody trades with ${you ? 'you' : 'him'}: ${pct(NUKE.shut)} less gold from every place.` : ''}`,
    },
    {
      id: 'answer',
      text: `Whoever has such a bomb answers within a minute, at ${you ? 'your' : 'his'} largest city in reach, 8 or 9 times in 10. ${armed.length ? `We know of ${armed.map((o) => c.who(o)).join(', ')}.` : 'We know of nobody who has one. That is not the same as nobody.'}`,
    },
    { id: 'people', text: `${you ? `Your own people: mood ${NUKE.mood} everywhere` : 'His own people turn from him'} for ${in_seasons(NUKE.sad)}. As long ${pct(NUKE.leave)} of all soldiers go home every day, new ones take ${1 / NUKE.slow} times as long, and places of other peoples lose ${-NUKE.bitter.once} calm at once and ${-NUKE.bitter.day} a day.${you ? ` The most loyal member of your council resigns (if nobody sits there, a friend at court turns away).` : ''}` },
    {
      id: 'ash',
      text: `Ash in the sky: this is number ${n} so far.${n >= NUKE.ash ? ` A gray year begins: every harvest -${pct(NUKE.harvest)}, yours too.` : ` With number ${NUKE.ash} comes a year without sun, every harvest -${pct(NUKE.harvest)}.`}`,
    },
    {
      id: 'end',
      text: `It is written on your statue and on the last page.${mine >= NUKE.bright ? ' The bright ending is closed for good.' : ' After a second one the bright ending is closed.'}`,
    },
  ];
}

// ---------------------------------------------------------------- it falls
const falls = (q, k) => {
  q.hp = 0;
  q.dead = true;
  return k;
};
function thin(c, u, share) {
  let n = 0;
  for (const k of Object.keys(u || {})) {
    const d = min(u[k], roll(c, u[k] * share));
    u[k] -= d;
    n += d;
    if (!(u[k] > 0)) delete u[k];
  }
  return n;
}
function burst(c, by, p, shelter) {
  const out = { men: 0, people: 0, houses: 0, places: [] };
  for (const pl of c._list()) {
    const d = dist(pl.p, p);
    if (d > NUKE.far + 60) continue;
    if (d < NUKE.near) town_real(c, pl, true);
    let hurt = 0;
    for (const q of [...of_place(c.land, pl.id)]) {
      if (q.place !== pl.id || q.dead || !(q.hp > 0)) continue;
      const e = dist(q.p, p);
      if (e > NUKE.far) continue;
      if (q.kind === 'keep' || q.sub === 'hall') {
        if (e < NUKE.near) q.hp = min(q.hp, max(1, q.hp_max * NUKE.keep));
      } else if (['wall', 'gate', 'tower'].includes(q.kind)) {
        if (e < NUKE.near) hurt += falls(q, 1);
      } else if (q.kind === 'house' && c.rnd() < (e < NUKE.near ? NUKE.houses : NUKE.fires)) {
        falls(q, 1);
        hurt++;
        out.houses++;
      }
    }
    if (hurt) c._stands?.delete(pl.id);
    if (d >= NUKE.near) continue;
    const dead = round(folk_in(pl) * (shelter ? NUKE.below : NUKE.people)),
      stays = (n) => n - roll(c, n * NUKE.men);
    folk_dies(pl, dead);
    out.people += dead;
    out.men += thin(c, pl.garrison, NUKE.men);
    for (const k in pl.air || {}) if (!((pl.air[k] = stays(pl.air[k])) > 0)) delete pl.air[k];
    if (pl.ships) thin(c, pl.ships, NUKE.men);
    pl.mood = max(0, (pl.mood ?? 50) - 40);
    pl.calm = max(0, (pl.calm ?? 100) - 40);
    pl.mending = false;
    for (const q of c._list()) if (q.owner === pl.owner && (q === pl || q.region === pl.region)) q.bombed = { by, n: 45, t: c.t };
    out.places.push(pl.id);
  }
  for (const b of blocks_in(c.land, { x0: p.x - NUKE.far, y0: p.y - NUKE.far, x1: p.x + NUKE.far, y1: p.y + NUKE.far })) {
    const e = dist(b, p);
    if (e < NUKE.far) block_hit(c, b.b, b.fill * (e < NUKE.near ? NUKE.houses : NUKE.fires) * 36 * 120 * AGE_K ** b.era);
  }
  for (const a of [...c.armies.values()]) {
    if (a.fight || dist(a.p, p) >= NUKE.near) continue;
    out.men += thin(c, a.units, NUKE.men);
    if (!count(a.units)) c._end_army(a);
  }
  c.land.rev++;
  c.land.plan_rev++;
  book(c).poison.push({ x: p.x, y: p.y, r: NUKE.poison.r, until: c.t + NUKE.poison.t, by });
  show(c, 'blast', p.x, p.y, 4, NUKE.near);
  show(c, 'nuke', p.x, p.y, 0, NUKE.near);
  return out;
}
// The most loyal one of the council goes, and says why.
const LEAVES = [
  'I carried your letters for years and never asked what was in them. Today I asked.',
  'I would have followed you anywhere. Not there.',
  'You will find somebody else for this chair. I hope he sleeps worse than I do.',
];
function resigns(c) {
  const K = c.council,
    L = JOBS8.map((j) => ({ job: j.id, o: sits(c, j.id) && one(c, sits(c, j.id)) }))
      .filter((x) => x.o)
      .sort((a, b) => b.o.mood - a.o.mood || (a.job < b.job ? -1 : 1));
  if (!K || !L.length) {
    // nobody has an office: the best friend among those who could have taken one turns away for good
    const o = K && choices_of(c, 'words').map((x) => one(c, x.id)).filter((x) => x?.person && !x.fresh).sort((a, b) => b.mood - a.mood || (a.id < b.id ? -1 : 1))[0];
    if (o) sway(c, o.person, '!bomb', 'You used the great bomb', -60);
    return void c.tell('people', o ? `${o.name} was the most loyal of your court. "${LEAVES[1]}"` : 'Your council is empty, and nobody at court meets your eye.', null, 'bad', 2);
  }
  const { job, o } = L[0],
    m = K.mem?.[o.id];
  if (m) m.due = (m.due || []).filter((d) => d.job !== job);
  delete K.seat[job];
  delete K.work?.[job];
  (K.empty ||= {})[job] = round(c.t);
  if (o.person) sway(c, o.person, '!bomb', 'You used the great bomb', -60);
  c.tell('people', `${o.name}, the most loyal of your council, lays down the office. "${LEAVES[c.day % LEAVES.length]}"`, null, 'bad', 2);
}
// What follows, always.
function pay(c, s, t, R, hit) {
  const S = book(c),
    { by, to } = s,
    H = holder(c, by),
    first = !everyone(c).some((o) => o !== by && used(c, o)),
    kings = [...c.lords.keys()].filter((o) => o !== by && alive(c, o));
  H.used = used(c, by) + 1;
  // 5. ash
  const ash = (c.air.ash ||= []);
  ash.push({ t: round(c.t), by });
  if (ash.length >= NUKE.ash) {
    S.grey = c.t + NUKE.grey;
    c.tell('warn', `The sky is gray and stays so. A year without sun: every harvest is ${pct(NUKE.harvest)} smaller, for everybody.`, null, 'bad', 2);
  }
  // 2. the kings. An answer to the first bomb is forgiven sooner.
  const row = {};
  for (const o of everyone(c)) if (o !== by) row[o] = [rel(c, by, o), rel(c, o, by)];
  power_event(c, { kind: 'nuke', by, to, place: t?.kind ? t.id : '', n: hit?.people || 0, x: { answer: s.answer, hit: !!hit } });
  if (!s.answer) {
    for (const o of kings) feel_add2(c, o, by, 'bomb', 'Used the bomb', NUKE.feel);
    for (const o in row)
      for (const r of row[o]) {
        if (Object.isFrozen(r)) continue;
        r.truce = 0;
        r.pact = {};
        r.flow = [];
      }
    if (first) {
      S.fury[by] = c.t + NUKE.join;
      for (const o of kings) if (over_of(c, o) !== by) war_start(c, o, by, { key: 'fear', text: 'Whoever uses the great bomb must be stopped' });
    }
  }
  // 4. his own people
  S.low[by] = c.t + NUKE.sad;
  for (const q of places_of(c, by)) if (q.kind !== 'site' && q.folk_of !== (by === 'you' ? c.me : by)) q.calm = max(0, (q.calm ?? 100) + NUKE.bitter.once);
  if (by === 'you') {
    S.sad = c.t + NUKE.sad;
    resigns(c);
    // 6. what stays
    annal(c, `Used the great bomb on ${name_at(t)}.`, 5);
    if (H.used === NUKE.bright) c.tell('warn', 'Twice now. Whatever ship leaves this land one day, not everybody will want to be aboard.', null, 'bad', 2);
  }
  // 3. the answer
  if (s.answer) return;
  for (const o of kings) {
    if (!has(c, o) || over_of(c, o) === by || S.strikes.some((x) => x.by === o)) continue;
    if (c.rnd() >= (o === to ? NUKE.answer.hit : NUKE.answer.other)) continue;
    const q = city_of(c, o, by),
      w = q && carriers(c, o, q)[0];
    if (!w) continue;
    if (!c.hostile(o, by)) war_start(c, o, by, { key: 'fear', text: 'An answer to the great bomb' });
    if (!c.hostile(o, by)) continue;
    const a = send(c, o, w, q, { ready: NUKE.answer.secs, answer: 1, why: `an answer to the bomb on ${name_at(t)}` });
    if (a && by === 'you') warn_you(c, a, q);
    else if (a && met(c, o)) c.tell('warn', `${c.who(o)} answers. A missile is made ready for ${q.name}.`, q.p, 'bad', 2);
  }
  if (to === 'you' && t) strike_back(c, by, t);
}
add_mission('nuke', (c, m, R, t, to) => {
  const S = book(c),
    s = S.strikes.find((x) => x.m === m.id) || { by: m.of, to, target: m.target, answer: 0 },
    i = S.strikes.indexOf(s),
    who = c.who(m.of);
  if (i >= 0) S.strikes.splice(i, 1);
  const hit = R.through > 0 && c.rnd() < R.through / max(1, R.n) ? burst(c, m.of, m.p, s.shelter) : null,
    at = name_at(t);
  c.tell(
    'nuke',
    hit
      ? `${who} used the great bomb on ${at}. ${some(hit.people, 'person', 'people')} and ${some(hit.men, 'soldier')} are gone. Nobody can live there for 6 seasons.`
      : `${who} sent the great bomb to ${at}. It was shot down and fell harmlessly. The kings saw it all the same.`,
    m.p,
    'bad',
    3,
  );
  pay(c, s, t, R, hit);
  return '';
});

// It falls at once and for certain. A bomb of his own is used up if he has one.
export function strike_now(c, by, target, why = '') {
  const t = where(c, target);
  if (!t) return null;
  c.air ||= { missions: [], sats: [], ash: [] };
  if (has(c, by)) holder(c, by).nukes--;
  const s = { by, to: t.owner, target: t.id, why, answer: 0 },
    hit = burst(c, by, t.p, 0);
  pay(c, s, t, null, hit);
  return hit;
}

// ---------------------------------------------------------------- letters
// Such a letter does not wait in line.
function letter(c, q) {
  const id = ask_player(c, { size: 3, never: 1, stop: 'nuke', urgent: 1, ...q }),
    W = c.play?.wait || [],
    i = W.findIndex((x) => x.id === id);
  if (i >= 0) {
    const o = W.splice(i, 1)[0];
    o.until = c.t + o.ttl;
    c.asks.push(o);
    c.tell('ask', o.text, o.p || null, 'ask');
  }
  return id;
}
const shelter = (s) => ({ id: 'shelter', text: 'Everybody below', help: 'Three of ten die where six would have.', cmd: { do: 'nuke', what: 'shelter', id: s.id } });
const gone = (c, q) => !c.nuke?.strikes.some((s) => s.id === q.x.s && waits(c, s));
add_ask('nuke_sure', { never: 1, gone: (c, q) => !c.nuke?.sure || c.nuke.sure.key !== q.x.key, answer: (c, q, o) => void (o.id === 'no' && (c.nuke.sure = null)) });
add_ask('nuke_sign', { never: 1, gone });
add_ask('nuke_back', { never: 1 });
function warn_you(c, s, q) {
  const left = max(1, round(s.go - pc(c))),
    boon = { do: 'house_power', power: 'red_telephone', target: s.by };
  letter(c, {
    kind: 'nuke_sign',
    key: 'nuke_sign:' + s.id,
    text: `${c.who(s.by)} makes the great bomb ready for ${q.name}. It flies in ${left < 90 ? `${n_many(left, 'second')}` : `${n_many(round(left / 60), 'minute')}`}. The reason: ${s.why}.`,
    lord: s.by,
    p: q.p,
    ttl: max(10, left - 5),
    x: { s: s.id },
    options: [
      ...(s.siege && c.places.get(s.siege)?.siege?.by === 'you'
        ? [{ id: 'lift', text: `End the siege of ${c.places.get(s.siege).name}`, help: 'Your men go home, and the bomb is put away.', cmd: { do: 'nuke', what: 'lift', id: s.id } }]
        : c.preview(boon).ok
          ? [{ id: 'call', text: 'The Red Telephone', help: 'One call, and it is put away.', cmd: boon }]
          : []),
      shelter(s),
      { id: 'on', text: 'Go on as always', help: 'Sky guns and shields must do.' },
    ],
  });
}
function strike_back(c, by, t) {
  const q = has(c, 'you') && city_of(c, 'you', by);
  letter(c, {
    kind: 'nuke_back',
    key: 'nuke_back:' + by,
    text: `${t.name || 'Your army'} is gone. ${c.who(by)} did it, and every other crown has turned away in horror.${q ? ' Your own bomb stands ready.' : ''}`,
    lord: by,
    p: t.p,
    ttl: 120,
    x: {},
    options: [
      ...(q ? [{ id: 'back', text: `Strike back at ${q.name}`, help: 'You confirm first and see the full cost.', cmd: { do: 'nuke', target: q.id } }] : []),
      { id: 'feed', text: 'Write it down', help: 'So that nobody can say later it was not so.' },
      { id: 'on', text: 'Bury the dead and go on', help: 'The others fight your war now.' },
    ],
  });
}

// ---------------------------------------------------------------- a king who has nothing left to lose
export function strike_begin(c, by, target, why, siege = '') {
  const S = book(c),
    t = where(c, target);
  if (!t || !has(c, by) || S.strikes.some((s) => s.by === by) || !carriers(c, by, t).length) return null;
  const s = { id: c.next++, by, to: t.owner, target: t.id, stage: 'sign', go: pc(c) + NUKE.sign, signs: 1, t: c.t, m: 0, why, siege, answer: 0, shelter: 0 };
  S.strikes.push(s);
  const text = `Trucks without lights leave the castles of ${c.who(by)}. A silo stands open. The reason: ${why}.`;
  if (t.owner === 'you' || met(c, by)) c.tell('warn', text, seat_of(c, by)?.p || null, 'bad', 2);
  return s;
}
const falling = (c, pl) => {
  const G = pl?.siege;
  if (!G) return false;
  const foe = [...c.armies.values()].reduce((n, a) => n + (a.owner === G.by && dist(a.p, pl.p) < 40 ? power(a.units) : 0), 0);
  return foe > 0 && ((G.spirit ?? 100) < 40 || foe > 1.5 * power(pl.garrison));
};
// Bombed or taken before it left: what stood ready is gone, and the bomb with it.
function burned(c, s) {
  if (s.stage !== 'ready') return false;
  const m = c.air?.missions.find((x) => x.id === s.m);
  if (!m) return true; // it never left, and nobody put it away: it burned on the ground
  if (m.stage !== 'ready') return false;
  const pl = c.places.get(m.from),
    b = pl || c.armies.get(+m.from);
  return !b || b.owner !== s.by || !!(pl && s.by === 'you' && m.role === 'missile' && !room_of(c, pl).missile);
}
function burn(c, s) {
  const S = book(c),
    M = c.air?.missions || [],
    i = M.findIndex((m) => m.id === s.m);
  if (i >= 0) M.splice(i, 1);
  S.strikes.splice(S.strikes.indexOf(s), 1);
  if (s.by === 'you') c.tell('warn', 'The great bomb was lost before it left. Its bunker is gone, and the bomb with it.', null, 'bad', 2);
  else if (s.to === 'you' || met(c, s.by)) c.tell('warn', `The great bomb of ${c.who(s.by)} burned before it left the ground.`, null, 'good', 2);
}
function put_away(c, s, back = true) {
  if (burned(c, s)) return burn(c, s), false;
  const S = book(c),
    M = c.air?.missions || [],
    i = M.findIndex((m) => m.id === s.m && m.stage === 'ready');
  if (s.stage === 'ready' && i < 0) return false;
  if (i >= 0) {
    const m = M.splice(i, 1)[0],
      pl = c.places.get(m.from);
    if (pl?.owner === s.by && m.esc) (pl.air ||= {}).fighter = (pl.air.fighter || 0) + m.esc;
    if (pl?.owner === s.by) (pl.air ||= {})[m.role] = (pl.air[m.role] || 0) + m.n;
    if (back) holder(c, s.by).nukes = has(c, s.by) + 1;
  }
  S.strikes.splice(S.strikes.indexOf(s), 1);
  return true;
}
function strikes_step(c) {
  for (const s of [...book(c).strikes]) {
    const t = where(c, s.target);
    if (burned(c, s)) {
      burn(c, s);
      continue;
    }
    if (s.stage === 'out' || s.stage === 'ready') {
      const m = c.air.missions.find((x) => x.id === s.m);
      if (m?.stage === 'out') s.stage = 'out';
      if (m && m.stage !== 'home') {
        if (s.stage === 'ready' && s.siege && !falling(c, c.places.get(s.siege)) && put_away(c, s)) calms(c, s);
        continue;
      }
      // it came home, or never left: nothing fell, nothing is paid
      book(c).strikes.splice(book(c).strikes.indexOf(s), 1);
      if (alive(c, s.by)) holder(c, s.by).nukes = min(NUKE.most, has(c, s.by) + 1);
      if (s.by === 'you') c.tell('warn', `The great bomb did not fall on ${name_at(t)}. It is back in its bunker.`, null, '', 2);
      continue;
    }
    if (!alive(c, s.by) || !has(c, s.by) || !t || t.owner !== s.to || (s.siege && !falling(c, c.places.get(s.siege)))) {
      if (put_away(c, s) && alive(c, s.by)) calms(c, s);
      continue;
    }
    if (pc(c) < s.go && c.t - s.t < 600) continue;
    const w = !in_fight(c, t) && carriers(c, s.by, t)[0];
    if (!w || !c.hostile(s.by, t.owner)) {
      put_away(c, s);
      continue;
    }
    const o = send(c, s.by, w, t, Object.assign(s, { ready: NUKE.warn }));
    if (!o) {
      put_away(c, s);
      continue;
    }
    book(c).did[s.by] = 1;
    if (s.to === 'you') {
      c.tell('warn', `The second sign: the radio of ${c.who(s.by)} plays only marches. In two minutes it flies to ${name_at(t)}.`, t.p, 'bad', 2);
      warn_you(c, o, t);
    } else if (met(c, s.by)) c.tell('warn', `${c.who(s.by)} makes the great bomb ready for ${name_at(t)}.`, t.p, 'bad', 2);
  }
}
const calms = (c, s) => (s.to === 'you' || met(c, s.by)) && c.tell('warn', `${c.who(s.by)} has put the great bomb away.`, null, 'good', 2);
// One king each time: does he want one, and must he use it?
function king_bomb(c, l) {
  if (!l?.alive || age_of(c, l.id) < NUKE.age) return;
  const S = book(c),
    n = kingdom_of(c, l.id).n;
  if (!has(c, l.id) && !S.made[l.id] && opened(c, 'nuke', l.id) && l.gold > 3 * price(c, l.id).gold) {
    const pl = places_of(c, l.id).find((q) => !q.siege && room_of(c, q).missile);
    if (pl) c.do({ do: 'nuke', what: 'build', by: l.id, from: pl.id });
  }
  if (!has(c, l.id)) return;
  // you hear of it, and a season has to pass from then on
  if (!S.told[l.id]) {
    S.told[l.id] = c.t;
    c.tell('warn', `A white light over the empty land of ${c.who(l.id)}, and glass where there was sand. One more crown has the great bomb now.`, seat_of(c, l.id)?.p || null, 'bad', 2);
    return;
  }
  if (!(n?.courage > NUKE.brave) || used(c, l.id) || S.did[l.id] || c.t - S.told[l.id] < NUKE.told) return;
  const castles = places_of(c, l.id).filter((q) => q.kind === 'castle' || q.kind === 'capital');
  if (castles.length !== 1 || !falling(c, castles[0])) return;
  const foe = castles[0].siege.by,
    q = holder(c, foe) && city_of(c, l.id, foe);
  if (q) strike_begin(c, l.id, q.id, `${castles[0].name} is his last castle, and it is about to fall`, castles[0].id);
}

// ---------------------------------------------------------------- what lasts
const poisoned = (c, p) => (c.nuke?.poison || []).find((q) => q.until > c.t && dist(q, p) < q.r) || null;
const until = (c, t) => {
  const n = ceil((t - c.t) / SEASON);
  return n <= 1 ? 'until the season ends' : `for ${n} more seasons`;
};
const ALWAYS = new Set(['sell', 'change', 'undo', 'redo']);
house.barred = (c, pl, x) => {
  if (!c.nuke?.poison.length || ALWAYS.has(x.do)) return '';
  for (const p of [x.p, x.a, x.b, x.from, x.to]) {
    const q = p && Number.isFinite(p.x) && poisoned(c, p);
    if (q) return `The ground here is poisoned ${until(c, q.until)}.`;
  }
  return '';
};
const FOODS = new Set(['farm', 'pasture', 'orchard', 'hunter', 'fisher', 'dairy', 'garden']);
// How much of the food of a place grows on poisoned ground, 0..1
function lost_food(c, pl) {
  if (!c.nuke.poison.some((q) => q.until > c.t && dist(q, pl.p) < q.r + 70)) return 0;
  let n = 0,
    bad = 0;
  for (const q of of_place(c.land, pl.id))
    if (q.place === pl.id && !q.dead && FOODS.has(q.sub)) {
      n++;
      if (poisoned(c, q.p)) bad++;
    }
  return n ? bad / n : poisoned(c, pl.p) ? 1 : 0;
}
const was_flow = house.flow,
  was_mood = house.mood;
house.flow = (c, pl, x, R, note, f) => {
  f = was_flow(c, pl, x, R, note, f);
  if (!c.nuke || pl.owner !== 'you') return f;
  const made = max(0, x.f.food || 0),
    bad = lost_food(c, pl),
    grey = grey_year(c) ? (1 - bad) * NUKE.harvest : 0;
  for (const [k, text] of [
    [bad, 'Poisoned fields'],
    [grey, 'A year without sun'],
  ])
    if (k > 0 && made > 0) {
      f.food = (f.food || 0) - made * k;
      note(R, 'food', text, -made * k);
    }
  return f;
};
house.mood = (c, pl) => {
  const L = was_mood(c, pl) || [];
  return pl.owner === 'you' && pl.kind !== 'site' && c.nuke?.sad > c.t ? [...L, { text: 'You used the great bomb', n: NUKE.mood, last: 1 }] : L;
};
// for wars.js: how little anybody wants peace with him
house.hate = (c, id) => ((c.nuke?.fury[id] || 0) > c.t ? -200 : 0);
house.hate_days = (c, id) => max(1, ceil(((c.nuke?.fury[id] || 0) - c.t) / DAY));
house.shut = (c, id) => (house.hate(c, id) ? NUKE.shut : 0); // city.js for you, realms.js for a king
house.slow = (c, id) => ((c.nuke?.low[id] || 0) > c.t ? NUKE.slow : 1); // people.js for you, realms.js for a king
house.bitter = (c, id) => ((c.nuke?.low[id] || 0) > c.t ? NUKE.bitter.day : 0); // realms.js
// for relations.js: the bomb on the table while you threaten with it
house.threat = (c, from, to) => (c._threat && c._threat[0] === from && c._threat[1] === to ? NUKE.threat.might : 0);
// for boon.js: a strike of this king on you that has not left yet
house.launch = (c, id) => {
  const s = c.nuke?.strikes.find((x) => x.by === id && x.to === 'you' && waits(c, x));
  return s ? { at: name_at(where(c, s.target)), p: where(c, s.target)?.p || null, stop: () => put_away(c, s) } : null;
};
export function nuke_step(c, dt = 4) {
  const S = c.nuke;
  if (!c.full || !S) return;
  if (S.study && S.study <= c.t) {
    S.own = 1;
    S.study = 0;
    c.tell('warn', 'Your scholars know how a great bomb is made. It needs uranium and a missile silo or an airfield. World, Kings shows the way.', null, '', 2);
  }
  for (const o in S.made) {
    if (!alive(c, o)) delete S.made[o];
    else if (S.made[o] <= c.t) {
      delete S.made[o];
      holder(c, o).nukes = min(NUKE.most, has(c, o) + 1);
      if (o === 'you') c.tell('warn', 'The great bomb lies ready in its bunker. The best use of it is to let it lie there.', null, '', 2);
    }
  }
  if (S.sure && c.t - S.sure.t > NUKE.sure * (c.play?.beat?.tempo || 1)) S.sure = null;
  if (S.strikes.length) strikes_step(c);
  if (S.poison.length) {
    S.poison = S.poison.filter((q) => q.until > c.t);
    const k = (NUKE.poison.loss * dt) / DAY;
    for (const a of [...c.armies.values()])
      if (!a.fight && poisoned(c, a.p)) {
        lose(c, a.units, k);
        if (!count(a.units)) c._end_army(a);
      }
    for (const pl of c._list()) if (pl.garrison && poisoned(c, pl.p) && !in_fight(c, pl)) lose(c, pl.garrison, k);
  }
  for (const o in S.low) {
    if (!(S.low[o] > c.t) || !alive(c, o)) delete S.low[o];
    else desert(c, o, (NUKE.leave * dt) / DAY);
  }
  const day = floor(c.t / DAY);
  if (day !== S.day) {
    S.day = day;
    if (S.poison.length || grey_year(c)) for (const l of c.lords.values()) if (l.alive) king_harvest(c, l);
  }
  const L = [...c.lords.keys()];
  king_bomb(c, c.lords.get(L[floor(c.n / 80) % max(1, L.length)]));
}
on_slot('nuke_step', nuke_step);
function lose(c, u, k) {
  let n = roll(c, count(u) * k);
  while (n-- > 0) {
    const big = Object.keys(u).sort((a, b) => u[b] - u[a] || (a < b ? -1 : 1))[0];
    if (!big) return;
    if (!(--u[big] > 0)) delete u[big];
  }
}
// Nobody goes in the middle of a fight, and no sailor leaves his ship at sea: only who is carried there does
function desert(c, id, k) {
  for (const a of [...c.armies.values()])
    if (a.owner === id && !a.fight) {
      const u = a.sea ? a.cargo?.units : a.units;
      if (u) lose(c, u, k);
      if (!a.sea && !count(a.units)) c._end_army(a);
    }
  for (const pl of c._list()) if (pl.owner === id && pl.garrison && !in_fight(c, pl)) lose(c, pl.garrison, k);
}
// Kings feel both in their gold: their farms are not counted one by one.
function king_harvest(c, l) {
  const I = income_of(c, l.id),
    land = I.rows.reduce((n, r) => n + (['Villages', 'Mines, woods and fields'].includes(r.text) ? r.n : 0), 0),
    mine = places_of(c, l.id),
    bad = mine.filter((q) => poisoned(c, q.p)).length / max(1, mine.length);
  l.gold = max(0, l.gold - max(0, land) * (grey_year(c) ? NUKE.harvest : 0) - max(0, I.gold) * bad);
}

// ---------------------------------------------------------------- orders
const price = (c, by) => ({ gold: round(NUKE.gold * cost_of_age(age_of(c, by))), ...(by === 'you' && { uranium: NUKE.uranium }) });
const valley_cost = (c) => ({ gold: round(NUKE.turn.gold * NUKE.gold * cost_of_age(age_of(c, 'you'))) });
const locked = (c, by) => (age_of(c, by) < NUKE.age ? 'That belongs to a later age.' : by === 'you' && !c.nuke.own && !opened(c, 'nuke', by) ? (c.nuke.study ? `Your scholars work on it: ${n_many(max(1, ceil((c.nuke.study - c.t) / DAY)), 'more day')}.` : 'Your scholars only made light in the Quiet Valley. They can still turn it to the weapon.') : by === 'you' || opened(c, 'nuke', by) ? '' : needs_text(c, 'nuke', by) || 'Nobody knows how.');
// not started yet. The missile's own word counts: it leaves up to four seconds before the strike hears of it
const waits = (c, s) => s.stage !== 'out' && c.air?.missions.find((m) => m.id === s.m)?.stage !== 'out';
const on_you = (c, id) => c.nuke.strikes.find((s) => s.id === id && s.to === 'you' && waits(c, s));
const DO = {
  open(c, cmd, by) {
    const cost = valley_cost(c);
    if (by !== 'you' || age_of(c, by) < NUKE.age) return no('That belongs to a later age.');
    if (!locked(c, by)) return no('Your scholars know how already.');
    if (c.nuke.study) return no(locked(c, by));
    const N = need_key(c, cost, 1, by);
    if (!N.ok) return { ...no(N.why), cost };
    return {
      ok: true,
      cost,
      why: `Takes ${n_many(NUKE.turn.time / DAY, 'day')}. Every king thinks ${-NUKE.turn.feel} less of you.`,
      act: () => {
        take_key(c, cost, 1, by);
        c.nuke.study = c.t + NUKE.turn.time;
        for (const l of c.lords.values()) if (l.alive && met(c, l.id)) feel_add2(c, l.id, 'you', 'valley', 'Turned the Quiet Valley to the weapon', NUKE.turn.feel);
      },
    };
  },
  build(c, cmd, by) {
    const S = c.nuke,
      pl = c.places.get(cmd.from || cmd.place),
      cost = price(c, by),
      why = locked(c, by);
    if (why) return { ...no(why), cost };
    if (!pl || pl.owner !== by) return no('Choose a place of yours.');
    const R = room_of(c, pl);
    if (!R.missile && !(by === 'you' ? R.field : R.planes)) return no('It needs a missile silo or an airfield here.');
    if (S.made[by]) return no('One is being made already. It takes a season.');
    if (has(c, by) >= NUKE.most) return no(`${NUKE.most} lie ready. Nobody has ever needed a fourth.`);
    const N = need_key(c, cost, 1, by);
    if (!N.ok) return { ...no(N.why), cost };
    return {
      ok: true,
      cost,
      why: 'Ready in a season. The kings will hear of it.',
      detail: { secs: NUKE.build },
      act: () => {
        take_key(c, cost, 1, by);
        S.made[by] = c.t + NUKE.build;
      },
    };
  },
  threat(c, cmd, by) {
    const T = NUKE.threat,
      l = c.lords.get(cmd.to),
      ask = { do: 'deal', by, to: cmd.to, kind: cmd.kind || 'truce', ...(cmd.want && { want: cmd.want }), ...(cmd.days && { days: cmd.days }) };
    if (by !== 'you') return no('Only you can say that.');
    if (!l?.alive) return no('Threaten whom?');
    if (!['truce', 'tribute'].includes(ask.kind)) return no('A truce, or gold every day?');
    if (!has(c, by)) return no('You have no such bomb, and he knows it.');
    if (c.t - (c.nuke.threats[cmd.to] ?? -1e9) < T.wait) return no('He has heard it. Said twice it sounds empty.');
    const with_it = (f) => {
        c._threat = [by, cmd.to];
        try {
          return f();
        } finally {
          c._threat = null;
        }
      },
      p = with_it(() => c.preview(ask));
    if (!p.ok) return no(p.why);
    return {
      ok: true,
      why: `Your word is worth ${-T.faith} less, whatever he says. ${p.why}`,
      detail: { yes: p.yes, n: p.n, rows: p.rows },
      act: () => {
        c.nuke.threats[cmd.to] = c.t;
        const r = with_it(() => c.do({ ...ask, hand: 'answer' }));
        faith_add(c, by, T.faith, 'Threatened with the great bomb');
        feel_add2(c, cmd.to, by, 'threat', 'Threatened him with the bomb', T.feel);
        return { yes: r.yes !== false };
      },
    };
  },
  shelter(c, cmd, by) {
    const s = by === 'you' && on_you(c, cmd.id);
    if (!s) return no('Nothing comes for you.');
    if (s.shelter) return no('They are below already.');
    return { ok: true, act: () => void (s.shelter = 1) };
  },
  lift(c, cmd, by) {
    const s = by === 'you' && on_you(c, cmd.id),
      pl = s && c.places.get(s.siege);
    if (!pl || pl.siege?.by !== 'you') return no('There is no siege of yours that he fears.');
    return {
      ok: true,
      act: () => {
        for (const a of [...c.armies.values()]) if (a.owner === 'you' && !a.fight && dist(a.p, pl.p) < 40) c._home(a);
        pl.siege = null;
        if (put_away(c, s)) calms(c, s);
      },
    };
  },
};
const flies = (c, w) => {
  const T = tenths(w.X.through),
    what = w.role === 'missile' ? 'missile' : 'plane';
  return `${w.n === 1 ? `One ${what} flies` : `${w.n} ${what}s fly; one of them carries it`}. ${w.X.sure ? '' : 'A guess: '}${w.X.sure ? 'About' : 'about'} ${T} in 10 that it gets through. The price is the same if it does not, only the ground stays clean.`;
};
function strike(c, cmd, by) {
  const S = c.nuke,
    t = where(c, cmd.target),
    why = locked(c, by);
  if (why) return no(why);
  if (!has(c, by)) return no(S.made[by] ? 'It is not ready yet.' : 'You have no such bomb.');
  if (!t || !t.owner) return no('Choose a city or an army of a king.');
  if (t.owner === by) return no('That is yours.');
  if (!holder(c, t.owner) || !alive(c, t.owner)) return no('Only against a kingdom.');
  if (t.kind ? !known_place(c, t.id, by) : !sees(c, by, t.p)) return no('Nobody knows where that is.');
  if (in_fight(c, t)) return no('A battle runs there.');
  const w = carriers(c, by, t, cmd.from ?? '')[0];
  if (!w) return no('No missile, bomber or boat of yours that is ready reaches it.');
  const prices = nuke_prices(c, by, t.id),
    key = `${t.id}|${w.from}`,
    detail = { prices, through: w.X.through, words: flies(c, w), rows: w.X.rows, sure: w.X.sure, from: w.from, role: w.role, n: w.n },
    foe = t.owner;
  // one question at a time: a second one took the first one's yes away (S.sure holds one)
  if (by === 'you' && !cmd.sure && c.asks.some((q) => q.kind === 'nuke_sure')) return no('First answer the letter about the great bomb that lies open.');
  if (by === 'you' && !cmd.sure)
    return {
      ok: true,
      why: 'You confirm first, with the full cost.',
      detail: { ...detail, asks: 1 },
      act: () => {
        S.sure = { key, target: t.id, from: w.from, t: c.t };
        const id = letter(c, {
          kind: 'nuke_sure',
          key: 'nuke_sure',
          text: `The great bomb on ${name_at(t)}? ${flies(c, w)} Within ${NUKE.near} tiles ${pct(NUKE.men)} of the soldiers, ${pct(NUKE.people)} of the people and all walls are gone. The price, always: ${prices.map((p, i) => `(${i + 1}) ${p.text}`).join(' ')}`,
          p: t.p,
          ttl: 180,
          x: { key, prices },
          options: [
            { id: 'yes', text: 'Do it', help: 'Nobody can call it back.', cmd: { do: 'nuke', target: t.id, from: w.from, sure: 1 } },
            { id: 'no', text: 'Let it lie', help: 'Nothing happens, and nobody hears of it.' },
          ],
        });
        if (!id) S.sure = null;
        return { ask: id };
      },
    };
  if (by === 'you' && (cmd.hand !== 'answer' || S.sure?.key !== key)) return no('You must confirm this first. Answer the letter.');
  return {
    ok: true,
    detail,
    act: () => {
      S.sure = null;
      c._war(by, t);
      // he who knelt to you, or a war that cannot be: nothing flies
      if (!c.hostile(by, foe)) return { id: 0 };
      const s = send(c, by, w, t, { why: '' });
      if (s && by === 'you') c.tell('warn', `It is on its way to ${name_at(t)}. Nobody speaks.`, t.p, 'bad', 2);
      return { id: s?.id || 0 };
    },
  };
}
export const NUKE_ops = {
  weight: { nuke: 3 },
  nuke(c, cmd, by = 'you') {
    if (!c.full || !c.nuke) return no('Nobody has heard of such a thing.');
    if (cmd.hand === 'council') return no('Nobody in the council may even ask for that.');
    if (cmd.what) return Object.hasOwn(DO, cmd.what) ? DO[cmd.what](c, cmd, by) : no('What should be done with it?');
    return strike(c, cmd, by);
  },
};
export function nuke_preview(c, cmd = {}) {
  if (!c?.full || !c.nuke) return { ok: false, why: '' };
  return c.preview({ do: 'nuke', ...cmd });
}
export function nuke_view(c) {
  const S = c.nuke,
    pl = c.mine().find((q) => room_of(c, q).missile || room_of(c, q).field),
    p = nuke_preview(c, { what: 'build', from: pl?.id });
  return {
    ...{ open: !locked(c, 'you'), have: has(c, 'you'), making: S.made.you ? max(0, S.made.you - c.t) : 0, most: NUKE.most, from: pl?.id || '' },
    ...{ cost: price(c, 'you'), ok: p.ok, why: p.why, used: used(c, 'you'), grey: max(0, S.grey - c.t), hated: max(0, (S.fury.you || 0) - c.t), low: max(0, (S.low.you || 0) - c.t) },
    ...{ late: age_of(c, 'you') >= NUKE.age, study: S.study ? max(1, S.study - c.t) : 0, turn: locked(c, 'you') ? nuke_preview(c, { what: 'open' }) : null },
    kings: [...c.lords.keys()].filter((o) => S.told[o] && alive(c, o) && has(c, o)).map((id) => ({ id, n: has(c, id) })),
    strikes: S.strikes.filter((s) => s.to === 'you' || s.by === 'you' || met(c, s.by)).map((s) => ({ ...s })),
  };
}

// ---------------------------------------------------------------- cards: one line more, only for who has one
const line = (c, hit, x, card, id) => {
  const t = where(c, id);
  if (x || !c.nuke || !has(c, 'you') || !t || !c.lords.has(t.owner) || (card.more || []).length > 3) return card;
  return { ...card, more: [...(card.more || []), { n: 'nuke', t: 'The great bomb', s: 'You confirm first, with the full cost', ic: 'swords', cmd: { do: 'nuke', target: t.id } }] };
};
for (const k of ['foreign', 'village']) on_card(k, (c, hit, x, card) => line(c, hit, x, card, hit.place || c.land.pieces.get(hit.piece)?.place));
on_card('foe', (c, hit, x, card) => line(c, hit, x, card, hit.army));
on_card('silo', (c, hit, x, card) => {
  const pl = c.places.get(c.land.pieces.get(hit.piece)?.place);
  if (x || !c.nuke || !pl || locked(c, 'you') || (card.more || []).length > 3) return card;
  return { ...card, more: [...(card.more || []), { n: 'nuke-build', t: 'Make a great bomb', s: `You have ${has(c, 'you')}. A season of work`, ic: 'hammer', cmd: { do: 'nuke', what: 'build', from: pl.id } }] };
});
