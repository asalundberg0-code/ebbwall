// The great works: six buildings, one of a kind each, that take a kingdom years. Each is a house-kind piece on the land (so ghost, walls around it, fire,
// masons and saves know it already); its `level` 1..9 is how far it stands: 1 pegged out, 2 footings, 3-6 walls between scaffolds, 7 roof timbers, 8 roof, 9 finished.
// c.wonders = [{ kind, id, place, p 0..1, got, paused, done, ... }]. One is built at a time. Whoever holds the place holds the work and what it gives.
// Full game: the works of the later ages (ages/*.js) stand once in the whole world, c.works_taken = {id: owner}. Kings build them too, unseen, as lord.work;
// a finished one of theirs is an entry with bare: {x, y} and no piece. The first in an age may keep one for himself: c.works_hold = {age: {id, who, until}}.
import { hero_does, house, KIN } from './leaf.js';
import { Defs } from './defs.js';
import { AGE } from './ages/all.js';
import { G } from './world.js';
import { FERRIES, STRAITS, LAND_K } from './atlas.js';
import { store0 } from './city.js';
import { WORK_GOLD } from './eras.js';
import { joined } from './realm.js';
import { has, ART, TECH } from './research.js';
import { forget } from './upgrade.js';
import { feel_add } from './lords.js';
import { upgrade_to } from './units.js';

let keys = null, // { take, need, name }: key goods, goods.js
  huge = null; // { cart, fight, road }: the huge projects, projects.js. Both handed in by projects.js for the same reason
export const wonder_hands = (o) => {
  keys = o.keys;
  huge = o.huge;
};
const C = Defs.CITY,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  no = (why) => ({ ok: false, why }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const w = (id, name, needs, days, whole, cost, w_, d, h, gives, line, why) => ({ id, name, needs, days, whole, cost, w: w_, d, h, gives, line, why });
// days = with all hands and goods; whole = all goods of the work; cost = what the first stones cost (from the store, when you choose the ground)
export const WONDERS = Object.fromEntries(
  [
    w(
      'tower',
      'Great Tower',
      ['crane'],
      9,
      { stone: 520, wood: 200, gold: 110 },
      { stone: 60, wood: 40, gold: 30 },
      9,
      9,
      33,
      'You see the whole land: every army, every ambush, and an enemy the moment he sets out.',
      'Two hundred and twelve steps. The watchmen are paid by the step.',
      'No more surprises',
    ),
    w(
      'arena',
      'Grand Arena',
      ['crane', 'guilds'],
      10,
      { stone: 460, wood: 340, gold: 160 },
      { stone: 50, wood: 60, gold: 40 },
      20,
      17,
      7,
      'Games in every season: six fighters join you without pay for their training, and everybody cheers for days.',
      'Oval, so that nobody can say he sat in the corner.',
      'Soldiers for free',
    ),
    w(
      'harbour',
      'Great Harbor',
      ['cog'],
      11,
      { stone: 480, wood: 460, gold: 170 },
      { stone: 50, wood: 80, gold: 40 },
      18,
      15,
      15,
      'Every morning ships bring 45 of the good you have least of, even when you are surrounded.',
      'Its light is seen by ships that are not even lost.',
      'You never run dry',
    ),
    w(
      'library',
      'Great Library',
      ['glasses'],
      12,
      { stone: 520, wood: 380, gold: 300 },
      { stone: 50, wood: 50, gold: 60 },
      15,
      13,
      17,
      'Your scholars study two inventions at once, each at full speed.',
      'Forty thousand books, and one cat for the mice.',
      'Learn twice as fast',
    ),
    w(
      'palace',
      'Royal Palace',
      ['buttress'],
      14,
      { stone: 760, wood: 420, gold: 420 },
      { stone: 70, wood: 50, gold: 80 },
      22,
      15,
      15,
      'Nobody rises against you, and every weaker lord at peace with you pays 12 gold a day.',
      'One window for every day of the year. Somebody has to clean them.',
      'Weaker lords pay you',
    ),
    w(
      'cathedral',
      'Cathedral',
      ['arch'],
      17,
      { stone: 980, wood: 420, gold: 320 },
      { stone: 90, wood: 50, gold: 60 },
      14,
      25,
      30,
      'The peace of God: no lord marches against you in winter. Grief is soon healed, and pilgrims bring 18 gold a day.',
      'Those who laid its first stone never saw the last one.',
      'Safe winters',
    ),
  ].map((x) => [x.id, x]),
);
export const KINDS = Object.keys(WONDERS), // the six of the first age
  HANDS = 8,
  RESERVE = { stone: 60, wood: 70, gold: 60 },
  MOST = { stone: 45, wood: 40, gold: 40 };
// The works of the later ages: an eighth of the stone, wood and gold is what the first stones cost
for (const A of AGE)
  for (const x of A.works) {
    const cost = {},
      whole = { ...x.whole, ...(x.whole.gold && { gold: x.whole.gold * WORK_GOLD[A.age] }) }; // a king pays the old price: his chest is small
    for (const k of ['stone', 'wood', 'gold']) cost[k] = Math.round((whole[k] || 0) / 8);
    const [fw, fd] = x.at?.foot || [x.w, x.d];
    WONDERS[x.id] = { ...x, whole, name: x.name.replace(/^The /, ''), cost, w: fw, d: fd, gives: x.does, line: '', why: x.does, age: A.age, at: x.at || {} };
  }
// the works one can think of now: six in the old valley, in the full game also those of your ages
export const works_for = (c) => (c.full ? Object.keys(WONDERS).filter((k) => (WONDERS[k].age || 1) <= c.age_of('you')) : KINDS);
const GUESTS = 10; // gold a day from people who come to look at any finished work
for (const x of Object.values(WONDERS))
  if (!Defs.HOUSE[x.id])
    Object.defineProperty(Defs.HOUSE, x.id, {
      value: {
        name: x.name,
        help: x.gives,
        cost: x.cost,
        whole: x.whole,
        wonder: true,
        room: 0,
        gold: 0,
        mend: 0,
        city: true,
        hp: 520,
        w: x.w,
        d: x.d,
        h: x.h,
        ...((x.id === 'harbour' || (x.at?.near && x.at.near !== 'strait')) && { near: 'water' }),
      },
      enumerable: false,
      configurable: true,
    });
export const is_wonder = (k) => Object.hasOwn(WONDERS, k || '');
export const STEP = [
  '',
  'The ground is staked out',
  'The footings',
  'The walls rise',
  'The walls rise',
  'The walls rise',
  'The walls are up',
  'The roof timbers',
  'The roof',
  'Finished',
];
export const stage_of = (p) => (p >= 1 ? 9 : 1 + Math.min(7, Math.floor(p * 8)));

export const piece_of = (c, W) => c.land.pieces.get(W.id);
export const spot_of = (c, W) => W.bare || piece_of(c, W)?.p || c.places.get(W.place).p;
export const owner_of = (c, W) => c.places.get(W.place)?.owner || '';
export const whole_of = (c, kind) => {
  const o = {},
    m = has(c, 'buttress') ? ART.buttress.cost : 1;
  for (const k in WONDERS[kind].whole) o[k] = Math.round(WONDERS[kind].whole[k] * m);
  return o;
};
export const days_of = (c, kind) => WONDERS[kind].days * (has(c, 'buttress') ? ART.buttress.time : 1);
export const firm = (c, W) => {
  if (W.bare) return true;
  const q = piece_of(c, W);
  return !!q && !q.dead && q.share() >= 0.5;
}; // below half its strength it gives nothing until it is mended
// the finished work of this kind, if it is yours and stands firm: the one question the rules ask
export function wonder_of(c, kind) {
  const L = c.wonders;
  if (!L || !L.length) return null;
  for (const W of L) if (W.kind === kind && W.done && owner_of(c, W) === 'you' && firm(c, W)) return W;
  return null;
}
export const building = (c) => c.wonders?.find((W) => !W.done && owner_of(c, W) === 'you') || null;
// people who are at work there and at no other work
export function work_hands(c, pl) {
  const L = c.wonders;
  if (!L || !L.length) return 0;
  for (const W of L) if (!W.done && !W.paused && W.place === pl.id) return Math.min(HANDS, Math.floor(pl.people * 0.2));
  return 0;
}

// '' = the ground may be chosen, else why not. Asked for {do:'build', cmd:{do:'house', kind}}.
export function wonder_limits(c, pl, x) {
  if (x.do !== 'house') return '';
  if (Defs.HOUSE[x.kind]?.project) return 'That is the huge project of its age. Begin it on the Learning page.';
  if (!is_wonder(x.kind)) return '';
  const X = WONDERS[x.kind],
    old = c.wonders.find((W) => W.kind === x.kind),
    now = building(c),
    miss = X.needs.filter((k) => !has(c, k));
  if (old)
    return owner_of(c, old) === 'you'
      ? `Your ${bare(X.name)} stands at ${c.places.get(old.place).name}. There is only one.`
      : `The ${bare(X.name)} stands at ${c.places.get(old.place).name}. Take it.`;
  if (X.age && !c.full) return 'Nobody can build that yet.';
  const his = X.age && (c.works_taken?.[x.kind] || held(c, x.kind));
  if (his && his !== 'you')
    return c.works_taken[x.kind]
      ? `${c.who(his)} has built the ${bare(X.name)}. There is only one in the world.`
      : `${c.who(his)} was first in this age and has first claim to the ${bare(X.name)} until day ${Math.ceil(c.works_hold[X.age].until / C.day)}.`;
  if (miss.length) return `Your builders must learn ${miss.map((k) => TECH[k].name.toLowerCase()).join(' and ')} first.`;
  if (now) return `First finish your ${WONDERS[now.kind].name}. One great work at a time.`;
  if (pl.kind !== 'home' && pl.kind !== 'castle' && !(c.full && pl.kind !== 'site' && pl.people >= CITY))
    return c.full
      ? `A great work stands in your capital, in a castle of yours or in a city of ${CITY} people.`
      : 'A great work stands at your home or at a castle of yours.';
  if (X.at?.near && x.p && !beside(c, x.p, X.at.near)) return NEAR[X.at.near];
  return '';
}
const CITY = 300,
  bare = (name) => name.replace(/^The /, ''),
  NEAR = { water: 'It must stand at the water.', river: 'It must stand at a river.', strait: 'It must stand at a strait or where a ferry crosses.' };
// Water within 20 tiles, a strait or a ferry within 70
function beside(c, p, what) {
  if (what === 'strait') {
    const at = Object.values(STRAITS).map(([x, y]) => ({ x: x * LAND_K, y: y * LAND_K }));
    for (const [a, b] of FERRIES) for (const id of [a, b]) if (c.places.has(id)) at.push(c.places.get(id).p);
    return at.some((q) => dist(p, q) < 70);
  }
  const L = c.land,
    ok = what === 'river' ? [G.RIVER] : [G.RIVER, G.SEA, G.MOAT];
  let n = 0;
  for (let y = -20; y <= 20; y += 2)
    for (let x = -20; x <= 20; x += 2)
      if (x * x + y * y <= 400) {
        const t = L.tile({ x: p.x + x, y: p.y + y });
        if (t >= 0 && ok.includes(L.ground[t])) n++;
      }
  return n >= 6;
}

// ---------------------------------------------------------------- once in the world
export const HOLD = 12; // days the first in an age has one work for himself
const held = (c, id) => {
  const h = c.works_hold?.[WONDERS[id].age];
  return h && h.id === id && h.until > c.t ? h.who : '';
};
// Was this one the first of all to enter age n?
export function first_in(c, who, n) {
  const at = (id) => (id === 'you' ? c.you : c.lords.get(id)).tech?.at || 0;
  if (c.age_of(who) !== n) return false;
  for (const id of ['you', ...c.lords.keys()])
    if (id !== who && (c.age_of(id) > n || (c.age_of(id) === n && (at(id) < at(who) || (at(id) === at(who) && id === 'you'))))) return false;
  return true;
}
const basic = new Set(['food', 'wood', 'stone', 'iron', 'gold']);
// goods back into the stores, key goods into the strong house
export function give(c, pl, goods, share = 1) {
  for (const k in goods) {
    const n = Math.max(0, goods[k] * share);
    if (!n) continue;
    if (basic.has(k)) pl.store[k] += n;
    else c.vault.keys[k] = (c.vault.keys[k] || 0) + n;
  }
}
// A king was quicker: what stands is taken down, and half of all that was brought comes back.
function beaten(c, W, who) {
  const pl = c.places.get(W.place),
    X = WONDERS[W.kind],
    p = spot_of(c, W);
  c.wonders.splice(c.wonders.indexOf(W), 1);
  c.land_do(pl, { do: 'sell', id: W.id, free: true, force: true });
  forget(c.land, new Set([W.id]), true);
  give(c, pl, W.got, 0.5);
  c._stands.delete(pl.id);
  c.tell('wonder', `${c.who(who)} has finished the ${bare(X.name)} before you. Yours is taken down, and half of its goods come back.`, p, 'bad');
}
// Kings and the works of their age. Whether one wants a work, which and when, he settles once in an age.
const RIVAL = { every: 40, slow: 1.6, first: 2500, spread: 5000 };
const met = (c, id) => !!c.rel?.['you|' + id]?.met;
function rival_works(c) {
  for (const l of c.lords.values()) {
    const age = l.tech?.age || 1;
    if (!l.alive || age < 2) continue;
    const w = l.work;
    if (!w || w.age !== age) {
      const n = l.leader?.n || {},
        want = c.rnd() < 0.12 + 0.2 * (n.pride || 0) + 0.12 * (n.curious || 0);
      l.work = { age, id: '', p: 0, place: '', at: want ? (l.tech.at || 0) + RIVAL.first + c.rnd() * RIVAL.spread : 0 };
      continue;
    }
    const free = (k) => !WONDERS[k].at.near && !c.works_taken[k] && !(held(c, k) && held(c, k) !== l.id);
    if (!w.id) {
      if (!w.at || c.t < w.at) continue;
      const pl = c.places.get(l.seat || l.id),
        L = AGE[age - 1].works.map((x) => x.id).filter(free);
      if (pl?.owner !== l.id || !L.length) continue;
      w.id = L[Math.floor(c.rnd() * L.length)];
      w.place = pl.id;
      if (!c.works_hold?.[age] && c.works_hold && first_in(c, l.id, age)) c.works_hold[age] = { id: w.id, who: l.id, until: c.t + HOLD * C.day };
      if (met(c, l.id)) {
        const mine = building(c)?.kind === w.id;
        c.tell(
          'wonder',
          `${l.name} has begun the ${bare(WONDERS[w.id].name)}${mine ? ', like you. Only the first one stands' : ''}.`,
          null,
          mine ? 'warn' : '',
          mine ? 2 : 1,
        );
      }
      continue;
    }
    const X = WONDERS[w.id],
      pl = c.places.get(w.place);
    if (w.p >= 1) continue;
    if (c.works_taken[w.id] || pl?.owner !== l.id) {
      w.id = '';
      w.at = 0; // no second try in this age
      continue;
    }
    const d = RIVAL.every / (X.days * C.day * RIVAL.slow),
      gold = (X.whole.gold / (WORK_GOLD[X.age || 1] || 1)) * d;
    if (pl.siege || l.gold < gold) continue;
    l.gold -= gold;
    w.p += d;
    if (w.p >= 0.5 && !w.half) {
      w.half = 1;
      if (building(c)?.kind === w.id) c.tell('wonder', `The ${bare(X.name)} of ${l.name} is half done.`, null, 'warn', 2);
    }
    if (w.p < 1) continue;
    w.p = 1;
    c.works_taken[w.id] = l.id;
    const W = building(c),
      a = ((c.next * 137) % 360) * (Math.PI / 180);
    if (W?.kind === w.id) beaten(c, W, l.id);
    else if (met(c, l.id)) c.tell('wonder', `${l.name} has finished the ${bare(X.name)}. Who takes ${pl.name} has it.`, null, '', 1);
    c.wonders.push({
      ...{ kind: w.id, id: c.next++, place: pl.id, owner: l.id, p: 1, done: true, done_t: c.t, got: {}, paused: false, wait: '', t0: c.t },
      bare: { x: Math.round(pl.p.x + Math.sin(a) * ((pl.r || 20) + 14)), y: Math.round(pl.p.y + Math.cos(a) * ((pl.r || 20) + 14)) },
    });
  }
}
// The list and the land say the same again: after building, undo, redo, a sale.
export function wonder_sync(c) {
  for (const W of [...c.wonders])
    if (!W.bare && !c.land.pieces.has(W.id)) {
      c.wonders.splice(c.wonders.indexOf(W), 1);
      const pl = c.places.get(W.place),
        need = whole_of(c, W.kind),
        back = {};
      for (const k in W.got) back[k] = Math.max(0, W.got[k] - (WONDERS[W.kind].cost[k] || 0) * (1 - W.p) - (need[k] || 0) * W.p);
      if (pl.owner === 'you' && !W.done) give(c, pl, back);
    }
  for (const q of c.land.pieces.values())
    if (q.kind === 'house' && is_wonder(q.sub) && !c.wonders.some((W) => W.id === q.id)) {
      const F = WONDERS[q.sub].cost;
      c.wonders.push({
        kind: q.sub,
        id: q.id,
        place: q.place,
        p: (q.level - 1) / 8,
        got: { stone: F.stone, wood: F.wood, gold: F.gold },
        paused: false,
        done: q.level >= 9,
        t0: c.t,
        sent: 0,
        turn: 0,
        rival: '',
        rival_t: 0,
        told: 0,
        wait: '',
      });
      if (q.level < 9)
        c.tell(
          'wonder',
          `The ground for your ${WONDERS[q.sub].name} is staked out at ${c.places.get(q.place).name}. Carts will bring what it needs.`,
          q.p,
          'good',
        );
    }
}

// ---------------------------------------------------------------- goods and carts
const senders = (c, pl) => c._list().filter((q) => q !== pl && q.owner === 'you' && !q.siege && joined(c, q) && dist(q.p, pl.p) < 260);
export const huge_road = (c) => huge?.road?.(c) || null;
// from where to where the next cart of a work goes, so that the way is searched before (campaign.js _auto_carts): only looks
export function wonder_road(c) {
  const W = c.wonders?.find((w) => !w.done && !w.paused && c.t - w.sent > 7),
    pl = W && c.places.get(W.place),
    t = (W?.turn || 0) + 1;
  if (!pl || pl.owner !== 'you' || t % 3 === 0) return null;
  const from = senders(c, pl);
  return from.length ? [from[t % from.length], pl] : null;
}
function load_up(c, W, pl) {
  const S = pl.store,
    need = whole_of(c, W.kind),
    g = {};
  let n = 0,
    left = 0;
  if (!joined(c, pl)) return 'It is cut off: nothing comes in';
  for (const k in need) {
    const got = (W.got[k] ||= 0);
    if (!basic.has(k)) {
      // key goods come straight from the strong house, a little at a time
      const x = Math.min(need[k] - got, need[k] * (W.p + 0.22) - got, need[k] / 20),
        r = x > 0.01 && keys ? keys.need(c, k, x) : null;
      if (r?.ok && keys.take(c, k, x)) W.got[k] += x;
      continue;
    }
    const free = S[k] - (RESERVE[k] ?? 40),
      miss = need[k] - got - road_of(c, W, k),
      ahead = need[k] * (W.p + 0.22) - got - road_of(c, W, k);
    g[k] = Math.floor(clamp(Math.min(miss, Math.max(MOST[k] || 40, need[k] / 90), Math.max(0, ahead)), 0, Math.max(0, free)));
    if (miss < 1) g[k] = 0;
    else left += miss;
    n += g[k];
  }
  if (n < Math.min(8, left) || n < 1) return ''; // the last few stones may come on a small cart
  // the places of the kingdom take turns, so that the roads are full of carts; what comes from this very place is carried over the yard
  const from = senders(c, pl);
  for (const k in g) S[k] -= g[k];
  W.turn = (W.turn || 0) + 1;
  if (from.length && W.turn % 3 !== 0) {
    const q = from[W.turn % from.length],
      k = c.send_cart(q, pl, g);
    k.work = W.id;
  } else for (const k in g) W.got[k] += g[k];
  return '';
}
function road_of(c, W, g) {
  let n = 0;
  for (const k of c.carts.values()) if (k.work === W.id) n += k.goods[g] || 0;
  return n;
}
// a cart with stones for the work has come in
export function wonder_cart(c, k) {
  if (k.work === 'project') return huge?.cart(c, k);
  const W = c.wonders.find((x) => x.id === k.work),
    to = c.places.get(k.to),
    S = !W || W.done ? to.store : W.got;
  for (const g in k.goods) if (k.goods[g]) S[g] = (S[g] || 0) + k.goods[g];
}
// the good it waits for, or ''
export function lacks(c, W) {
  const need = whole_of(c, W.kind);
  let worst = '',
    v = 1e-6;
  for (const k in need) {
    const d = need[k] * Math.min(1, W.p + 0.004) - (W.got[k] || 0);
    if (d > v) {
      v = d;
      worst = k;
    }
  }
  return worst;
}
export function speed_of(c, W) {
  const pl = c.places.get(W.place),
    h = work_hands(c, pl) / HANDS;
  return W.paused || W.done || pl.siege || !firm(c, W) ? 0 : h * (c.season === 3 ? 0.7 : 1) * (hero_does(pl.hero, 'builder') ? 1.25 : 1) * KIN.works_pace(c, pl.owner);
}
// seconds until it stands, if goods come in time
export const time_left = (c, W) => {
  const v = speed_of(c, W);
  return v > 0 ? ((1 - W.p) * days_of(c, W.kind) * C.day) / v : Infinity;
};

// ---------------------------------------------------------------- once a second
export function wonder_step(c) {
  if (c.full && Math.floor(c.n / 20) % RIVAL.every === 7) rival_works(c);
  if (!c.wonders.length) return;
  for (const W of [...c.wonders]) {
    const q = piece_of(c, W),
      pl = c.places.get(W.place),
      X = WONDERS[W.kind];
    if (!q && !W.bare) {
      wonder_sync(c);
      continue;
    }
    if (W.owner !== pl.owner) {
      if (W.owner !== undefined && W.done)
        c.tell(
          'wonder',
          pl.owner === 'you' ? `The ${X.name} of ${pl.name} is yours now.` : `The ${X.name} of ${pl.name} belongs to ${pl.owner ? c.who(pl.owner) : 'nobody'} now.`,
          spot_of(c, W),
          pl.owner === 'you' ? 'good' : 'bad',
        );
      W.owner = pl.owner;
    }
    if (pl.owner !== 'you') {
      const l = c.lords.get(pl.owner);
      if (l && W.done) l.gold += 24 / C.day;
      continue;
    }
    if (W.bare) continue;
    const ok = firm(c, W);
    if (ok) W.hurt = 0;
    else if (!W.hurt) {
      W.hurt = 1;
      c.tell('wonder', `Your ${X.name} is badly damaged. ${W.done ? 'It gives nothing' : 'The work stands still'} until it is mended.`, q.p, 'bad');
    }
    if (W.done) {
      if (ok) power_step(c, W, pl, q);
      continue;
    }
    envy_step(c, W, pl, q);
    if (W.paused || pl.siege || !ok || c.fights.some((f) => f.place === pl.id)) {
      W.wait = W.paused
        ? 'You told them to rest'
        : pl.siege
          ? 'Nobody builds while you are surrounded'
          : !ok
            ? 'It must be mended first'
            : 'They have taken up arms';
      continue;
    }
    if (c.t - W.sent >= 11) {
      W.sent = c.t;
      W.cut = load_up(c, W, pl);
    }
    const v = speed_of(c, W),
      miss = lacks(c, W);
    W.wait = miss ? W.cut || `They wait for ${name_of(miss)}` : v <= 0 ? 'Nobody is free to work there' : '';
    if (miss) {
      if (!W.wait_t) W.wait_t = c.t;
      if (c.t - W.wait_t > C.day && c.t - (W.told || 0) > 3 * C.day) {
        W.told = c.t;
        c.tell('wonder', `The work on your ${X.name} stands still: there is not enough ${name_of(miss)}.`, q.p, 'warn');
      }
      continue;
    }
    W.wait_t = 0;
    if (v <= 0) continue;
    const was = stage_of(W.p);
    W.p = Math.min(1, W.p + (v * (1 + house.boon(c, 'great_effort', W.id))) / (days_of(c, W.kind) * C.day));
    const now = stage_of(W.p);
    if (now !== was) rise(c, W, pl, now);
  }
}
const name_of = (k) => (basic.has(k) || !keys ? k : keys.name(k).toLowerCase());
function rise(c, W, pl, lv) {
  const X = WONDERS[W.kind];
  forget(c.land, new Set([W.id]), true);
  c.land.set_level(W.id, lv);
  c._stands.delete(pl.id);
  const q = piece_of(c, W);
  if (lv < 9) {
    if ([3, 7].includes(lv))
      c.tell(
        'wonder',
        lv === 3 ? `The walls of your ${X.name} rise at ${pl.name}. People stop to look.` : `Your ${X.name} gets its roof.`,
        q.p,
        'good',
      );
    return;
  }
  W.done = true;
  W.done_t = c.t;
  W.wait = '';
  W.got = store0();
  if (X.age && c.works_taken) c.works_taken[W.kind] = 'you';
  c.count.wonders = (c.count.wonders || 0) + 1;
  for (const o of c._list())
    if (o.owner === 'you' && o.kind !== 'site') {
      o.joy = 20;
      o.joy_why = `The feast for the ${X.name}`;
    }
  for (const l of c.lords.values()) if (l.alive) feel_add(c, l.id, 'work', `Came to see your ${X.name}`, 6);
  c.tell('wonder_done', `Your ${X.name} is finished. The whole kingdom feasts. ${X.gives}`, q.p, 'good');
  const n = c.news.at(-1); // empty when told in silence
  if (n) n.wonder = W.kind;
}
// Those who look on with envy: one lord says it aloud, and a day later he may come.
export const ENVY = { at: 0.4, wait: 1, long: 4 }; // days
function envy_step(c, W, pl, q) {
  if (W.rival || W.p < ENVY.at || c.last_war === 2) return;
  let best = null,
    v = 25;
  for (const l of c.lords.values()) {
    if (!l.alive || l.truce > c.t || c.places.get(l.id)?.owner !== l.id) continue;
    const x = l.feel + dist(c.places.get(l.id).p, pl.p) * 0.12;
    if (x < v) {
      v = x;
      best = l;
    }
  }
  W.rival = best ? best.id : '-';
  W.rival_t = c.t;
  if (best) {
    feel_add(c, best.id, 'envy', `Envious of your ${WONDERS[W.kind].name}`, -14);
    c.tell(
      'warn',
      `${best.name} cannot bear to look at your ${WONDERS[W.kind].name}. In a day or two there may be an army at ${pl.name}. A gift or a truce would calm things.`,
      q.p,
      'warn',
    );
  }
}
// How much more a lord wants this place because of what stands or rises there. lords.js asks.
export function wonder_pull(c, l, q) {
  for (const W of c.wonders || [])
    if (W.place === q.id) {
      if (W.done) return 1.25;
      const t = c.t - W.rival_t;
      return W.rival === l.id && t > ENVY.wait * C.day && t < (ENVY.wait + ENVY.long) * C.day ? 2.6 : 1.3;
    }
  return 1;
}
export const wonder_angry = (c, l, q) =>
  (c.wonders || []).some(
    (W) =>
      W.place === q.id && !W.done && W.rival === l.id && c.t - W.rival_t > ENVY.wait * C.day && c.t - W.rival_t < (ENVY.wait + ENVY.long) * C.day,
  );
export const holy_peace = (c) => c.season === 3 && c.last_war !== 2 && !!wonder_of(c, 'cathedral');

// ---------------------------------------------------------------- what the finished ones do
export const ARENA = { men: 6, joy: 12 },
  SHIP = 45,
  TRIBUTE = 12;
function power_step(c, W, pl, q) {
  if (W.kind === 'arena') {
    const s = Math.floor(c.day / C.season);
    if (W.season === undefined) W.season = s;
    if (s !== W.season) {
      W.season = s;
      const n = Math.min(ARENA.men, Math.max(0, c.room_left())),
        kinds = c.year > 2 ? ['swords', 'spear', 'archer'] : ['spear', 'archer', 'swords'],
        u = {};
      for (let i = 0; i < n; i++) {
        const k = upgrade_to(c, 'you', kinds[i % 3]) || kinds[i % 3]; // soldiers of your own age
        u[k] = (u[k] || 0) + 1;
      }
      for (const k in u) {
        pl.garrison[k] = (pl.garrison[k] || 0) + u[k];
        pl.vet ||= {};
        pl.vet[k] = (pl.vet[k] || 0) + u[k] * Defs.WAR.rank.from[1];
      }
      for (const o of c._list())
        if (o.owner === 'you' && o.kind !== 'site') {
          if (o.joy < ARENA.joy) {
            o.joy = ARENA.joy;
            o.joy_why = 'The games in the arena';
          }
        }
      c.tell(
        'games',
        n
          ? `The games of ${c.season_name} at ${pl.name}: ${n} fighters ask to serve you.`
          : 'The games are held, and everybody cheers. Fighters would join you, but there are no beds for them.',
        q.p,
        'good',
      );
    }
  }
  if (W.kind === 'harbour') {
    if (W.day === undefined) W.day = c.day;
    if (c.day !== W.day) {
      W.day = c.day;
      const S = pl.store,
        cap = (k) => (k === 'food' ? pl.cap.food : pl.cap.goods);
      let g = 'wood',
        v = 9;
      for (const k of ['food', 'wood', 'stone', 'iron']) {
        const x = S[k] / Math.max(1, cap(k)) + (k === 'iron' && S.iron > 60 ? 1 : 0);
        if (x < v) {
          v = x;
          g = k;
        }
      }
      const n = Math.min(SHIP, Math.max(0, cap(g) - S[g]));
      S[g] += n;
      W.good = g;
      W.brought = (W.brought || 0) + n;
    }
  }
}
// the part of a day's sums that great works add: city.js flows()
export function wonder_flow(c, pl, f, R, note) {
  const L = c.wonders;
  if (!L || !L.length || pl.kind === 'site') return;
  const put = (text, n) => {
    if (!n) return;
    f.gold += n;
    if (R) note(R, 'gold', text, n);
  };
  for (const W of L)
    if (W.done && W.place === pl.id && firm(c, W) && !pl.siege) {
      put(`People come to see the ${WONDERS[W.kind].name}`, GUESTS);
      if (W.kind === 'cathedral') put('Pilgrims', 18);
      if (W.kind === 'palace') {
        const n = vassals(c).length;
        put(`${n} ${n === 1 ? 'lord pays' : 'lords pay'} you respect`, n * TRIBUTE);
      }
    }
}
export function vassals(c) {
  const mine = your(c),
    L = [];
  for (const l of c.lords.values())
    if (l.alive && !l.at_war && c.places.get(l.id)?.owner === l.id) {
      let n = 0;
      for (const k in c.places.get(l.id).garrison) n += c.places.get(l.id).garrison[k];
      for (const a of c.armies.values()) if (a.owner === l.id) for (const k in a.units) n += a.units[k];
      if (n < mine) L.push(l.id);
    }
  return L;
}
const your = (c) => c.soldiers();
export function wonder_mood(c, pl, add) {
  const L = c.wonders;
  if (!L || !L.length) return;
  for (const W of L) if (W.done && W.place === pl.id && firm(c, W)) add(`Proud of the ${WONDERS[W.kind].name}`, 5);
}
// more people settle where there is something to see
export function wonder_grow(c, pl) {
  let n = 0;
  for (const W of c.wonders || []) if (W.done && W.place === pl.id && firm(c, W)) n += 3;
  return n;
}
// A storm at the place leaves its marks on the work, on scaffolds more than on stone.
export function wonder_fight(c, f, win) {
  if (f.kind !== 'storm') return;
  if (c.full) huge?.fight(c, f, win);
  for (const W of c.wonders || [])
    if (W.place === f.place) {
      const q = piece_of(c, W);
      if (!q || q.dead) continue;
      q.hp = Math.max(q.hp_max * 0.05, q.hp - q.hp_max * (win === 1 ? 0.3 : 0.12) * (W.done ? 0.6 : 1.3));
      c.land.rev++;
      if (!W.done) W.p = Math.max(0, W.p - 0.02);
      if (win === 0 && owner_of(c, W) === 'you') c.places.get(f.place).mending = true;
    }
}

// The first in an age may keep one of its works for himself for some days.
function reserve(c, kind, by) {
  const X = is_wonder(kind) && WONDERS[kind];
  if (!c.full || !X?.age) return no('That needs no first right.');
  if (!first_in(c, by, X.age)) return no('Only the first kingdom of an age has first claim to one of its works.');
  if (c.works_hold[X.age]) return no('You have chosen already.');
  if (c.works_taken[kind]) return no('It stands already.');
  return {
    ok: true,
    cost: {},
    why: `For ${HOLD} days nobody else may begin the ${bare(X.name)}. You can choose only one work in each age.`,
    act: () => {
      c.works_hold[X.age] = { id: kind, who: by, until: c.t + HOLD * C.day };
      for (const l of c.lords.values()) if (l.id !== by && l.work?.id === kind && l.work.p < 1) Object.assign(l.work, { id: '', at: 0 });
    },
  };
}
// ---------------------------------------------------------------- orders: {do:'wonder', kind, what: 'rest' | 'go' | 'stop' | 'reserve'}
export const wonder_ops = {
  wonder(c, cmd, by) {
    if (cmd.what === 'reserve') return reserve(c, cmd.kind, by);
    const W = by === 'you' && c.wonders.find((x) => x.kind === cmd.kind && owner_of(c, x) === 'you');
    if (!W) return no('You have no great work like that.');
    if (W.done) return no('It is finished.');
    if (cmd.what === 'rest')
      return W.paused
        ? no('They rest already.')
        : {
            ok: true,
            cost: {},
            act: () => {
              W.paused = true;
              W.wait = 'You told them to rest';
            },
          };
    if (cmd.what === 'go')
      return !W.paused
        ? no('They are at work.')
        : {
            ok: true,
            cost: {},
            act: () => {
              W.paused = false;
              W.wait = '';
            },
          };
    if (cmd.what === 'stop') {
      const pl = c.places.get(W.place);
      if (pl.siege || c.fights.some((f) => f.place === pl.id)) return no('Not while enemies are at the gate.');
      const r = c.land_do(pl, { do: 'sell', id: W.id }, true);
      if (!r.ok) return r;
      return {
        ok: true,
        why: 'What stands is taken down. About half of its goods come back.',
        cost: r.cost,
        act: () => {
          c.land_do(pl, { do: 'sell', id: W.id });
          forget(c.land, new Set([W.id]), true);
          wonder_sync(c);
        },
      };
    }
    return no('What should they do?');
  },
};
