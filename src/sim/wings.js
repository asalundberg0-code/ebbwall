// The wings of your army. Guards belong to a place and never leave it to attack; field armies rest at home (or in a strong castle near the enemy) and go out to fight.
// Nearly nothing is saved: K.force = { attack } and K.wings = { n: how many field armies, base: { 2: place } }. Who is a guard is worked out from the garrison each time,
// a field army that is out is the army with its name. So nothing can go out of step, and old saves need nothing. Works without a council: then it is advice.
//   split(c, T)                 { T, attack, guards: Map place -> { min, want }, G, F }: how T soldiers should be shared out
//   guard_need(c, pl, P)        { units, power, want } that must stay.   free_men(c, pl, P): the kinds that may leave
//   resting(c, P)               the field armies that are in a garrison now: [{ n, name, place, units, men, power }]
//   wings(c)                    everything for the screen.   targets(c): what is to be taken.   attack_plan(c, place, bold, P): who goes, or what is missing
//   wings_step(c)               the general looks how many field armies there should be and where they live
import { n_many, about_min } from './leaf.js';
import { Defs } from './defs.js';
import { count, beds } from './city.js';
import { power } from './lords.js';
import { rank_of, rank_name, forecast, known } from './war.js';
import { watch_share } from './watch.js';
import { later_foot } from './units.js';
import * as Council from './council.js';
import { aim_of } from './council/jobs.js';
import { seat, seat_id } from './seat.js';

const DAY = Defs.CITY.day,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  no = (why) => ({ ok: false, why });
export const NAMES = ['First Army', 'Second Army', 'Third Army'];
export const BOWS = ['archer', 'crossbow', ...later_foot('shot', 'line', 'pierce')],
  POLES = ['spear', 'pike', ...later_foot('hunter')];
const INLAND = 100; // so far around a place there is only land of yours: it needs a watch, no guard
const STAYS = ['mason'],
  LAST = ['swords', 'scout', 'rider', 'knight', 'crew', 'sapper']; // guards are bows and spears; the best and the machines go out
const UP = [130, 280],
  DOWN = [90, 210]; // so many field men make a second and a third army, and below so many it is given up again
// In the full game it is what the row Defense of the council works for, whoever does it, you too (council/jobs.js): a guard everywhere, strong borders, or a small watch.
const FORCE = { all: 50, border: 65, cheap: 80 };
export const force_of = (c) => (c.full ? FORCE[aim_of(c, 'guard')] || 50 : clamp(Math.round((c.council?.force?.attack ?? 50) / 10) * 10, 0, 100));
export const guard_name = (pl, c) => (pl.id === seat_id(c) ? 'Home Guard' : `${pl.name} Guard`);
const say_of = (c) => c.council?.seat?.general?.say || 'all',
  off = (c, pl) => !!c.council?.off?.[pl.id];
const add = (a, b) => {
  for (const k in b) if (b[k] > 0) a[k] = (a[k] || 0) + b[k];
  return a;
};
const mine_out = (c) => [...c.armies.values()].filter((a) => a.owner === 'you' && !a.sea);

// ---------------------------------------------------------------- how many stay where
// extra: men of the defence share whose places have too few still: they count as guards at home until they are sent there. Only for the soldiers there are now.
export function split(c, aim = 0, A = force_of(c)) {
  const T = aim || c.soldiers();
  const s = A <= 50 ? 1.5 - A / 100 : 1 - ((A - 50) / 50) * 0.6,
    say = say_of(c),
    K = c.council,
    L = [],
    guards = new Map(),
    far = say === 'border' ? 1.45 : 1,
    low = say === 'few' ? 0.6 : 1;
  const foes = [...c.lords.values()]
    .filter((l) => l.alive && l.at_war)
    .map((l) => c.places.get(l.id))
    .filter((q) => q && q.owner !== 'you');
  // Who lives next to somebody else: free land, a king. An army of an enemy in sight counts as well. The others need only a watch.
  const others = [];
  for (const q of c.places.values()) if (q.owner !== 'you' && q.kind !== 'site') others.push(q.p);
  for (const a of c.armies.values()) if (a.owner && a.owner !== 'you' && a.seen && c.hostile(a.owner, 'you')) others.push(a.p);
  const inland = (p) => {
    for (const q of others) if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < INLAND * INLAND) return false;
    return true;
  };
  for (const pl of c.places.values())
    if (pl.owner === 'you') {
      const near = foes.some((q) => dist(q.p, pl.p) < 110) ? 1.4 : 1,
        fort = K?.seat?.[pl.id]?.say === 'fort' ? 1.3 : 1;
      let min,
        w,
        cap = 1e9;
      if (pl.kind === 'site') {
        min = 3;
        w = 0;
        cap = 3;
      } else if (pl.id === seat_id(c)) {
        const walls = K?.orders?.some((o) => o.kind === 'walls' && !o.paused) ? 1.35 : 1;
        min = (c.t < 2400 ? 8 : Math.min(10 + 6 * c.year, 28 + T * 0.06)) * walls * (say === 'few' ? 0.8 : 1);
        w = c.t < 2400 ? 1 : (3 + pl.people / 250) * walls;
      } else {
        const v = pl.kind === 'village',
          b = v ? 9 : pl.kind === 'castle' ? 20 : 11;
        min = b * fort * far * low * (inland(pl.p) && fort === 1 ? 0.45 : 1);
        w = (v ? 0.7 + Math.min(1, pl.people / 90) : 2.5 + pl.people / 120) * near * fort * far;
        cap = Math.max(v ? 24 : 30, beds(c, pl));
      }
      min = pl.kind === 'site' ? 3 : Math.max(pl.id === seat_id(c) ? 6 : 3, Math.round(min * s));
      L.push({ pl, min: Math.min(min, cap), w, cap });
    }
  const B = Math.round(T * (1 - A / 100));
  let M = 0;
  for (const x of L) {
    M += x.min;
    x.want = x.min;
  }
  for (let i = 0, rest = B - M; i < 3 && rest >= 1; i++) {
    let W = 0;
    for (const x of L) if (x.want < x.cap) W += x.w;
    if (!W) break;
    const part = rest;
    for (const x of L)
      if (x.want < x.cap) {
        const n = Math.min(Math.floor((part * x.w) / W), x.cap - x.want, rest);
        x.want += n;
        rest -= n;
      }
  }
  let G = 0;
  for (const x of L) {
    G += x.want;
    guards.set(x.pl.id, { min: x.min, want: x.want });
  }
  let extra = 0;
  if (!aim && !seat(c).siege) {
    let have = 0;
    for (const x of L) have += x.pl.id === seat_id(c) ? x.want : Math.min(x.want, count(x.pl.garrison));
    for (const a of c.armies.values()) if (K?.armies?.[a.id]?.job === 'move') have += count(a.units);
    extra = Math.max(0, B - have);
  }
  return { T, attack: A, guards, G, extra, F: Math.max(0, T - G) };
}
// The choice of the row Defense in men: {all, border, cheap} = so many of T are free to march
export function free_by_aim(c) {
  const out = { T: c.soldiers() };
  for (const k in FORCE) out[k] = split(c, 0, FORCE[k]).F;
  return out;
}
// the general works towards more than there are now: so many he wants in all
export function wanted_men(c) {
  const T = c.soldiers(),
    S = c.council?.seat?.general;
  return S ? Math.max(T, Math.round(Council.wanted?.(c, S.say) || 0)) : T;
}

export function guard_need(c, pl, P = split(c)) {
  const G = pl.garrison || {},
    u = {},
    want = (P.guards.get(pl.id)?.want ?? 0) + (pl.id === seat_id(c) ? P.extra : 0);
  if (off(c, pl)) {
    const all = add({}, G);
    return { units: all, power: power(all), want: count(all) };
  } // you keep this place in your own hands: nobody takes men from it
  let n = want;
  const take = (k, m) => {
    m = Math.min(m, (G[k] || 0) - (u[k] || 0));
    if (m > 0) {
      u[k] = (u[k] || 0) + m;
      n -= m;
    }
  };
  for (const o of c.council?.orders || [])
    if (o.kind === 'keep' && !o.paused && (o.place === pl.id || (o.place === 'every' && pl.kind === 'village'))) take(o.unit, o.n);
  for (const k of STAYS) take(k, 1e9);
  const share = (L, m) => {
    let left = Math.min(m, n);
    for (const k of L) {
      const was = n;
      take(k, left);
      left -= was - n;
    }
  }; // in a fixed order: who is a guard does not change when others leave
  share(BOWS, Math.ceil(n * 0.55));
  share(POLES, n);
  share(BOWS, n);
  for (const k of [...LAST, ...Object.keys(G)]) if (n > 0) take(k, n);
  return { units: u, power: power(u), want };
}
export function free_men(c, pl, P = split(c)) {
  const u = {},
    N = guard_need(c, pl, P).units;
  for (const k in pl.garrison) {
    const n = Math.floor(pl.garrison[k] - (N[k] || 0));
    if (n > 0) u[k] = n;
  }
  return u;
}

// ---------------------------------------------------------------- the field armies
const field_n = (c, P) => c.council?.wings?.n || (P.F >= UP[1] ? 3 : P.F >= UP[0] ? 2 : 1);
export function base_of(c, n) {
  const id = c.council?.wings?.base?.[n],
    pl = id && c.places.get(id);
  return pl && pl.owner === 'you' && !pl.siege && !off(c, pl) ? pl : seat(c);
}
// the army that is out under this name: the oldest, if there are two
export const out_of = (c, n) => {
  const w = NAMES[n - 1].toLowerCase();
  for (const a of c.armies.values()) if (a.owner === 'you' && a.name?.toLowerCase() === w) return a;
  return null;
};
export function resting(c, P = split(c)) {
  const at = new Map(),
    L = [];
  for (let n = 1; n <= field_n(c, P); n++)
    if (!out_of(c, n)) {
      const b = base_of(c, n);
      if (b.owner !== 'you') continue;
      at.has(b) ? at.get(b).push(n) : at.set(b, [n]);
    }
  for (const [pl, ns] of at) {
    const free = free_men(c, pl, P),
      W = ns.map((n) => ({ n, name: NAMES[n - 1], place: pl.id, units: {} })),
      m = W.length;
    for (const k in free) {
      if (k === 'crew' || k === 'sapper') {
        W[0].units[k] = free[k];
        continue;
      }
      const q = Math.floor(free[k] / m);
      let r = free[k] - q * m;
      W.forEach((w, i) => {
        const x = q + (k === 'rider' || k === 'knight' ? (i >= m - r ? 1 : 0) : i < r ? 1 : 0);
        if (x) w.units[k] = x;
      });
    }
    for (const w of W) {
      w.men = count(w.units);
      w.power = power(w.units);
      L.push(w);
    }
  }
  return L.sort((a, b) => a.n - b.n);
}
export function wings_step(c) {
  const K = c.council;
  if (!K) return;
  const F = split(c).F,
    W = (K.wings ||= { n: F >= UP[1] ? 3 : F >= UP[0] ? 2 : 1, base: {} });
  if (W.n < 3 && F >= UP[W.n - 1]) W.n++;
  else if (W.n > 1 && F < DOWN[W.n - 2] && !out_of(c, W.n)) {
    delete W.base[W.n];
    W.n--;
  }
  // the second and the third may live in a strong castle that stands nearer to the enemy than home does
  const h = seat(c);
  for (let n = 2; n <= W.n; n++) {
    const b = W.base[n] && c.places.get(W.base[n]);
    if (W.base[n] && b?.owner !== 'you') delete W.base[n];
  }
  if (W.n > 1 && !W.base[2]) {
    let best = null,
      bd = 1e9;
    const foe = [...c.places.values()].filter((q) => q.kind === 'castle' && q.owner && q.owner !== 'you'),
      near = (p) => Math.min(...foe.map((q) => dist(q.p, p.p)));
    if (foe.length)
      for (const pl of c.mine('castle')) {
        if (pl.siege || off(c, pl) || beds(c, pl) < 60) continue;
        const d = near(pl);
        if (d < bd && d < near(h) - 20) {
          bd = d;
          best = pl;
        }
      }
    if (best) W.base[2] = best.id;
  }
}

// ---------------------------------------------------------------- what is to be taken, and who goes
export function targets(c) {
  const K = c.council,
    L = [];
  if (!K) return L;
  const put = (id, o) => {
    const q = c.places.get(id);
    if (q && q.owner !== 'you' && !L.some((x) => x.place === id)) L.push({ place: id, id: o.id });
  };
  for (const o of K.goals || []) if (o.kind === 'take' && !o.paused) put(o.place, o);
  for (const o of K.orders || []) if (o.kind === 'take' && !o.paused) put(o.place, o);
  return L;
}
export const need_for = (c, q, bold = 1) =>
  Math.max(q.kind === 'castle' ? Math.max(30, c.strength_at(q) * 0.72 * bold) : Math.max(4, c.strength_at(q) * 1.35) * bold, beaten_need(c, q));
// Where an attack of the council failed (K.tries, kept for twelve days) it takes clearly more than the last time, or an enemy who has become clearly weaker.
// After a storm that failed the general may still go with another plan: to surround a castle, if he is stronger than the men in it.
export const tried = (c, id) => {
  const F = c.council?.tries?.[id];
  return F && c.t - F.t < DAY * 12 ? F : null;
};
export const stronger = (c, q, F, f) => !F || F.how === 'way' || f >= F.pw * 1.3 || c.strength_at(q) <= F.foe * 0.7;
export function beaten_need(c, q) {
  const F = tried(c, q.id);
  return !F || stronger(c, q, F, 0) ? 0 : F.how === 'storm' && q.kind === 'castle' ? power(q.garrison) * 1.15 : F.pw * 1.3;
}
const GROUPS = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]];
// The nearest single army that is strong enough, else the fewest that are strong enough together. { need, can, go: [resting] or [] }
export function attack_plan(c, place, bold = 1, P = split(c), R = resting(c, P)) {
  const q = c.places.get(place),
    need = need_for(c, q, bold);
  let can = 0;
  for (const w of R) can += w.power;
  let best = null,
    bv = 1e9;
  if (can >= need)
    for (const g of GROUPS) {
      if (g.at(-1) >= R.length) continue;
      let p = 0,
        d = 0;
      for (const i of g) {
        p += R[i].power;
        d = Math.max(d, dist(c.places.get(R[i].place).p, q.p));
      }
      if (p < need) continue;
      const v = g.length * 1e4 + d + R[g[0]].n;
      if (v < bv) {
        bv = v;
        best = g;
      }
    }
  return { need, can, go: best ? best.map((i) => R[i]) : [], R };
}
export const both = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
export const the = (L) => (L.length ? `the ${both(L.map((w) => w.name))}` : 'nobody');

// ---------------------------------------------------------------- the order { do:'council', what:'force', attack }
export function force_order(c, cmd, mk) {
  const a = cmd.attack;
  if (!Number.isInteger(a) || a < 0 || a > 100 || a % 10) return no('How much for attack? 0 to 100, in steps of 10.');
  return mk((k) => {
    k.force = { ...k.force, attack: a };
    const S = k.seat.general;
    if (S) S.at = Math.min(S.at, c.t + 1);
    for (const x of ['spread', 'go']) delete k.wait['general:' + x];
  });
}

// ---------------------------------------------------------------- for the screen
const LOW = { bow: 'archer', pole: 'spear', sword: 'swordsman', crew: 'siege crew man' },
  HIGH = { bow: 'archers', pole: 'spearmen', sword: 'swordsmen', crew: 'siege crew men' };
const sort_of = (k) => (BOWS.includes(k) ? 'bow' : POLES.includes(k) ? 'pole' : k === 'crew' || k === 'sapper' ? 'crew' : 'sword'),
  words = (k, n) => `${n} more ${(n === 1 ? LOW : HIGH)[k]}`;
const MIX = { guard: { bow: 0.55, pole: 0.45 }, field: { bow: 0.3, pole: 0.3, sword: 0.4 } };
// the kind that is missing most: { kind, n } or null
export function lacks(units, want, sort, crew = 0) {
  const have = { bow: 0, pole: 0, sword: 0, crew: 0 },
    n = want - count(units);
  for (const k in units) have[sort_of(k)] += units[k];
  if (n < 1) return crew && !have.crew ? { kind: 'crew', n: crew } : null;
  let best = '',
    bv = 0;
  for (const k in MIX[sort]) {
    const d = want * MIX[sort][k] - have[k];
    if (d > bv) {
      bv = d;
      best = k;
    }
  }
  return { kind: best || 'pole', n: Math.min(n, Math.max(1, Math.ceil(bv))), all: n };
}
const veteran = (h) => {
  let n = 0,
    r = 0;
  const u = h.kind ? h.garrison : h.units;
  for (const k in u)
    if (u[k] > 0) {
      n += u[k];
      r += u[k] * rank_of(h, k);
    }
  return n ? Math.round(r / n) : 0;
};
const queue_n = (pl, bows = null) => (pl.queue || []).reduce((x, j) => x + (bows === null || BOWS.includes(j.kind) === bows ? j.n : 0), 0);
const says = (L, t) => (t ? L.push(t) : 0);
export function doing(c, a) {
  const o = a.order || {},
    q = c.places.get(o.place),
    way = a.path?.length ? (c.eta(a) < 14 ? 'nearly there' : about_min(c.eta(a))) : '',
    J = c.council?.armies?.[a.id],
    far = way === 'nearly there' ? way : way && way + ' to go';
  if (a.fight) return ['fight', `Fighting${q && q.owner !== 'you' ? ` at ${q.name}` : ''} now.`];
  if (o.do === 'home') return ['back', `Coming ${!q || q.id === seat_id(c) ? 'home' : `to ${q.name}`}${far ? `, ${far}` : ''}.`];
  if (o.do === 'surround' && !way) return ['siege', `Around ${q?.name}. Nobody gets food in.`];
  if (a.follow)
    return [
      'march',
      `Riding out against ${c.armies.get(a.follow) ? c.who(c.armies.get(a.follow).owner).replace(/^Robbers$/, 'robbers') : 'the enemy'}.`,
    ];
  if (way) return ['march', `Marching${q ? ` to ${q.name}` : ''}, ${far}.`];
  if (
    J?.job === 'take' &&
    Object.entries(c.council.armies).some(([id, j]) => +id !== a.id && j.job === 'take' && j.place === J.place && c.armies.get(+id)?.path.length)
  )
    return ['camp', `Before ${c.places.get(J.place)?.name}. They wait for the other army.`];
  const op = c.ops?.find((x) => !x.result && x.by === a.owner && x.armies.includes(a.id)), // its attack says what they wait for (power/ops.js)
    now = op?.stages?.find((x) => x.state === 'now');
  if (now && !a.making) return ['camp', `${now.text}${q ? `, near ${q.name}` : ''}.`];
  return ['camp', a.making ? 'In camp. They build siege machines.' : q ? `In camp near ${q.name}.` : 'In camp.'];
}
// everything at once: the guards by worth, then the field armies. Every soldier stands in exactly one row, but for those on the road to a guard (road).
export function wings(c) {
  const P = split(c),
    Q = split(c, Math.max(1, wanted_men(c))),
    K = c.council,
    out = [],
    led = !!K?.seat?.general,
    home = seat(c),
    used = new Set(),
    road = new Map();
  const bases = new Set();
  const nF = field_n(c, P);
  for (let n = 1; n <= nF; n++) bases.add(base_of(c, n));
  for (const a of mine_out(c)) {
    const J = K?.armies?.[a.id];
    if (J?.job === 'move' && c.places.get(J.to)?.owner === 'you') {
      used.add(a.id);
      road.set(J.to, (road.get(J.to) || 0) + count(a.units));
    }
  }
  const R = resting(c, P),
    spare = {};
  for (const pl of c.mine()) {
    const isB = bases.has(pl),
      need = guard_need(c, pl, P),
      units = isB ? need.units : add({}, pl.garrison),
      men = count(units),
      want = off(c, pl) ? men : pl.kind === 'site' ? 3 : Q.guards.get(pl.id).want,
      T = [],
      train = isB && pl.id === seat_id(c) ? Math.min(queue_n(pl), Math.max(0, want - men)) : queue_n(pl),
      on = road.get(pl.id) || 0;
    const w = watch_share(c, pl),
      up = Math.min(men, count(w.up));
    let state = up ? 'walls' : 'rest';
    if (c.fights.some((f) => f.place === pl.id)) {
      state = 'fight';
      says(T, `Fighting for ${pl.name} now.`);
    } else if (pl.siege) {
      state = 'siege';
      says(T, `Enemies are all around ${pl.name}. They hold it.`);
    } else if (!men) {
      state = 'none';
      says(T, `Nobody guards ${pl.name}.`);
    } else
      says(
        T,
        up
          ? `On the walls of ${pl.name}${up < men ? `: ${up} up, ${men - up} at rest` : ''}.`
          : pl.kind === 'site'
            ? 'They keep the camp safe.'
            : `They watch over ${pl.name}.`,
      );
    if (off(c, pl)) says(T, 'You look after this place yourself.');
    else {
      const l = pl.kind === 'site' ? (men < 3 ? { kind: 'pole', n: 3 - men, all: 3 - men } : null) : lacks(units, want, 'guard');
      if (l && (men < want * 0.9 || train || on))
        says(
          T,
          `Needs ${l.n < l.all ? `${n_many(l.all, 'more man', 'more men')}, most of all ${HIGH[l.kind]}` : words(l.kind, l.n)}${train || on ? `: ${[train && `${train} in training`, on && `${on} on the road`].filter(Boolean).join(', ')}` : ''}.`,
        );
      else if (pl.id === seat_id(c) && P.extra > 3 && led) says(T, `${P.extra} of them are for other places that have too few.`);
      else if (!isB && men > want + 6 && led) says(T, `${men - want} more than needed. They can join the field armies.`);
    }
    out.push({
      id: 'g:' + pl.id,
      name: guard_name(pl, c),
      kind: 'guard',
      place: pl.id,
      army: 0,
      men,
      want,
      units,
      state,
      text: T.join(' '),
      road: on,
      train,
      rank: veteran(pl),
      min: P.guards.get(pl.id).min,
    });
    if (isB && !R.some((r) => r.place === pl.id)) spare[pl.id] = free_men(c, pl, P);
  }
  const order = { home: 0, castle: 1, ruin: 2, village: 3, site: 4 };
  out.sort((a, b) => order[c.places.get(a.place).kind] - order[c.places.get(b.place).kind] || b.men - a.men || (a.place < b.place ? -1 : 1));
  const wantF = Q.F,
    tq = Math.max(0, queue_n(home) - (out.find((w) => w.place === seat_id(c))?.train || 0)),
    G = targets(c)[0],
    T = G && c.places.get(G.place);
  for (let n = 1; n <= Math.max(nF, 3); n++) {
    const a = out_of(c, n),
      r = R.find((x) => x.n === n),
      b = base_of(c, n);
    if (!a && n > nF) continue;
    const want = Math.floor(wantF / nF) + (n <= wantF % nF ? 1 : 0);
    if (a) {
      used.add(a.id);
      const [state, text] = doing(c, a),
        yours = !K?.armies?.[a.id];
      out.push({
        id: 'f' + n,
        name: NAMES[n - 1],
        kind: 'field',
        place: a.order?.place || '',
        army: a.id,
        men: count(a.units),
        want: Math.max(n <= nF ? want : 0, 0) || count(a.units),
        units: a.units,
        state,
        text: (yours && seat ? 'You lead them. ' : '') + text,
        yours,
        rank: veteran(a),
        base: b.id,
      });
      continue;
    }
    const men = r?.men || 0,
      l = lacks(r?.units || {}, want, 'field', n === 1 && T?.kind === 'castle' ? 4 : 0),
      short = l && (men < want * 0.9 || l.kind === 'crew'),
      tr = Math.min(l?.all || l?.n || 0, Math.ceil(tq / Math.max(1, R.length))),
      at = b.id === seat_id(c) ? 'at home' : `in ${b.name}`;
    out.push({
      id: 'f' + n,
      name: NAMES[n - 1],
      kind: 'field',
      place: b.id,
      army: 0,
      men,
      want,
      units: r?.units || {},
      state: force_of(c) === 0 && !men ? 'none' : short ? 'train' : 'rest',
      yours: false,
      rank: men ? veteran(b) : 0,
      base: b.id,
      train: tr,
      text:
        force_of(c) === 0 && !men
          ? 'Nobody is meant for attack now.'
          : !men
            ? `No men yet.${tr ? ` ${tr} in training.` : ''}`
            : short
              ? `Resting ${at}. Needs ${l.kind === 'crew' ? words(l.kind, l.n) : l.n < l.all ? `${n_many(l.all, 'more man', 'more men')}, most of all ${HIGH[l.kind]}` : words(l.kind, l.n)}${tr ? `, ${tr} in training` : ''}.`
              : `Resting ${at}, ready.`,
    });
  }
  const left = add(
    {},
    Object.values(spare).reduce((x, u) => add(x, u), {}),
  );
  if (count(left))
    out.push({
      id: 'f0',
      name: 'Reserve',
      kind: 'field',
      place: Object.keys(spare)[0],
      army: 0,
      men: count(left),
      want: 0,
      units: left,
      state: 'rest',
      yours: false,
      rank: 0,
      base: seat_id(c),
      text: 'Resting at home. They fill the gaps when the field armies come back.',
    });
  for (const a of mine_out(c))
    if (!used.has(a.id)) {
      const [state, text] = doing(c, a),
        J = K?.armies?.[a.id];
      out.push({
        id: 'a' + a.id,
        name: a.name || 'Your army',
        kind: 'field',
        place: a.order?.place || '',
        army: a.id,
        men: count(a.units),
        want: count(a.units),
        units: a.units,
        state,
        text: (J ? '' : 'You lead them. ') + text + (J ? '' : ' Sent home, they go back to their wings.'),
        yours: !J,
        rank: veteran(a),
        base: seat_id(c),
      });
    }
  return out;
}
export const rank_word = (r) => rank_name(r);
// the numbers over the list
export function force_now(c, L = wings(c)) {
  let guard = 0,
    field = 0,
    road = 0;
  for (const w of L)
    if (w.kind === 'guard') {
      guard += w.men;
      road += w.road;
    } else field += w.men;
  return {
    attack: force_of(c),
    guard: guard + road,
    field,
    places: L.filter((w) => w.kind === 'guard').length,
    aim: split(c, Math.max(1, wanted_men(c))),
  };
}
// the next attacks, honestly: what it takes, who goes, and what a fight would bring
export function attacks(c) {
  const P = split(c),
    R = resting(c, P),
    K = c.council,
    h = seat(c);
  return targets(c).map((t) => {
    const q = c.places.get(t.place),
      away = Object.entries(K.armies)
        .filter(([id, j]) => j.job === 'take' && j.place === q.id && c.armies.has(+id))
        .map(([id]) => c.armies.get(+id)),
      x = { place: q.id, name: q.name, kind: q.kind };
    if (away.length)
      return {
        ...x,
        state: 'out',
        ok: true,
        names: away.map((a) => a.name),
        text: `The ${both(away.map((a) => a.name))} ${away.length > 1 ? 'are' : 'is'} on it. ${doing(c, away[0])[1]}`,
      };
    if (!K.seat.general)
      return { ...x, state: 'wait', ok: false, names: [], text: 'You have no General. Lead an army there yourself, or choose one.' };
    const M = attack_plan(c, q.id, 1, P, R),
      r = Council.ready_for(c, q.id, 1, P),
      go = M.go.length ? M.go : R,
      u = {};
    for (const w of go) add(u, w.units);
    let F = null;
    const pw = power(u),
      wall = q.kind === 'castle' && pw < c.strength_at(q) * 0.95 ? ' They would surround it first and starve them out.' : '';
    if (count(u)) {
      const who = { units: u, hero: '', owner: 'you', from: seat_id(c), engines: q.kind === 'castle' ? { ladder: 4, ram: 1 } : {}, p: h.p };
      F = forecast(c, who, q, known(c, q).sure ? {} : { rough: true });
    }
    return {
      ...x,
      state: r.ok ? 'ready' : 'wait',
      ok: r.ok,
      names: go.map((w) => w.name),
      men: count(u),
      need: Math.round(M.need),
      can: Math.round(M.can),
      win: F ? F.win : null,
      rough: !!F?.rough,
      foe: F?.foe || 0,
      losses: F?.losses,
      short: M.go.length === 0,
      text: r.ok ? `The ${both(go.map((w) => w.name))} ${go.length > 1 ? 'go' : 'goes'}: ${n_many(count(u), 'man', 'men')}.${wall}` : r.why,
    };
  });
}
