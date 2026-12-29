// The huge projects: one in every age, five steps, and the way into the next age. docs/full/world.md 7.4. The projects themselves are data in ages/*.js.
// c.projects[owner] = {
//   id, step 0..4, p 0..1 (of this step), done     how far. Five steps of 720 s, a fifth of `whole` for each; hurried a quarter quicker, that step's gold +60%
//   place                                          where they work now and where the carts go
//   spots: [{place, x, y, id?, part?}]             what stands on the land; id = the piece. A network and the colony ship have one spot for each step
//   p2, stops, ways                                a line: its far end, the places it runs through, its entry in c.ways
//   got, more, road                                goods brought; gold beyond `whole`; carts under way {cart id: {keys, goods, x, y}}
//   paused, hurry, until, slow, fast               rest; hurry; standing still until; how much longer this step takes; three times as fast until (boon.js may set it)
//   trouble '' | 'open' | 'done', ask, way         the letter in the third step and what was answered (its `gives` count once all stands, see ages.js)
//   lost, raids, leaked, wait, t0, king, past      in whose hands, what raiders burnt, is a hidden one known, why it stands still, since when, a king's, all older ones }
// Kings: race.js gives {do:'project', what:'start', by: id}. Theirs takes 2,000 s at their seat, wants two of the three key goods, sends one cart in each step,
//   and stands still a day after every harm: burn it (spies), raid or besiege the seat, rob the cart, cut off a good.
//   project_pull(c, owner)     0..0.8: how much it is worth to others to stop it
//   project_share(c, owner)    0..1 of the whole
//   project_view(c, owner)     all a page wants to show
//   works_shown(c)             all huge projects and far great works for the drawer: [{owner, id, kind, x, y, stage 1..9, ...}]
import { Defs } from './defs.js';
import { G } from './world.js';
import { AGE } from './ages/all.js';
import { KEY_GOODS, KEYS, MAKERS } from './goods_table.js';
import { need_key, take_key, name_of } from './goods.js';
import { ask_player, add_ask } from './decide.js';
import { on_slot, power_event, show } from './slots.js';
import { add_news } from './news.js';
import { save_key } from './save.js';
import { TECH, has, spoils_of } from './research.js';
import { stands } from './city.js';
import { joined } from './realm.js';
import { net_view, learns, LEARNS } from './net.js';
import { tier_of } from './growth.js';
import { block_limit } from './districts.js';
import { forget } from './upgrade.js';
import { water, harbour_of } from './waters.js';
import { seat_of } from './power/realms.js';
import { rel, feel_add2, cut_off } from './power/relations.js';
import { net_of } from './power/spies.js';
import { over_of } from './power/wars.js';
import { wonder_hands, wonder_limits, WONDERS, works_for, building, give, stage_of } from './wonders.js';
import { KIN, n_many } from './leaf.js';
import { ERA } from './eras.js';

const DAY = Defs.CITY.day,
  STEP = 720, // seconds
  STEPS = 5,
  EVERY = 10, // project_step comes once in so many seconds
  HURRY = { time: 0.75, gold: 0.6 },
  FAST = 3,
  KING = 400, // seconds of a king's step
  RAID = { bite: 0.0375, most: 0.15 }, // of the whole, every ten seconds and for one raid
  STORM = 0.05,
  LOST = 0.5, // of what stood, when the place falls
  ONE = 0.2, // one city, one yard or one stop of many
  DRAWINGS = 0.1, // of the whole: what the drawings of another are worth to you if you build the same
  LOOT = 0.1,
  KEEP = { stone: 60, wood: 70, gold: 60 }, // what builders leave in the store
  SEA = 12, // half the side of the open water it wants
  KNOWN = 40; // spies at his court from which on nothing is hidden
export const PROJECT_RISK = { raid: RAID.most, lost: LOST, one: ONE }; // for the page that tells what can go wrong
const no = (why) => ({ ok: false, why }),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  low = (s) => s[0].toLowerCase() + s.slice(1),
  bare = (name) => name.replace(/^The /, ''),
  list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`),
  basic = new Set(['food', 'wood', 'stone', 'iron', 'gold']),
  good_name = (k) => (basic.has(k) ? k : name_of(k).toLowerCase()),
  pct = (n) => Math.round(n * 100);

export const PROJECT = Object.fromEntries(AGE.map((A) => [A.project.id, { ...A.project, age: A.age, keys: A.keys }]));
// one spot, one for each step, or no piece of its own on the land
const MANY = { network: [6, 6, 10], orbit: [14, 12, 18] },
  BARE = { sea: 1, line: 1 };
for (const A of Object.values(PROJECT)) {
  if (BARE[A.kind] || Defs.HOUSE[A.id]) continue;
  const [w, d, h] = MANY[A.kind] || A.size;
  Object.defineProperty(Defs.HOUSE, A.id, {
    value: {
      name: bare(A.name),
      help: 'The huge project of its age. Without it the next age does not begin.',
      cost: { stone: 0, wood: 0, gold: 0 },
      whole: {},
      wonder: true, // grows by steps 1 to 9 and is never modernized
      project: true,
      room: 0,
      gold: 0,
      mend: 0,
      city: true,
      hp: 700,
      w,
      d,
      h,
    },
    enumerable: false,
    configurable: true,
  });
}
add_news({ project: { w: 1, cat: 'mine', good: 2, bad: 2, warn: 2 }, rival_project: { w: 1, cat: 'kings', warn: 2 } });
save_key('works_hold', { fresh: () => ({}) });

// ---------------------------------------------------------------- how far
const total = (P) => (P.done ? STEPS : P.step + P.p);
const kind_of = (P) => (P.king ? 'building' : PROJECT[P.id].kind);
export const project_share = (c, owner = 'you') => (c.projects?.[owner] ? total(c.projects[owner]) / STEPS : 0);
const secret = (c, owner) => {
  const P = c.projects[owner];
  return !!PROJECT[P.id].hidden && !P.leaked && !P.done;
};
// Do you know of a king's project?
export const project_known = (c, owner) =>
  !!c.projects?.[owner] && (owner === 'you' || net_of(c, 'you', owner) >= KNOWN || (!!rel(c, 'you', owner).met && !secret(c, owner)));
export function project_pull(c, owner) {
  const P = c.projects?.[owner];
  return !P || P.done || secret(c, owner) ? 0 : 0.2 + 0.15 * P.step;
}
const need_of = (P, k) => (PROJECT[P.id].whole[k] * total(P)) / STEPS + (k === 'gold' ? P.more : 0);
const on_road = (P, k) => {
  let n = 0;
  for (const id in P.road) n += (P.road[id].goods[k] || 0) + (P.road[id].keys[k] || 0);
  return n;
};
// Part of the whole is gone, and the goods that were in it. The step that shows can fall back.
function knock(P, share) {
  const was = total(P),
    now = Math.max(0, was - share * STEPS),
    A = PROJECT[P.id];
  P.step = Math.min(STEPS - 1, Math.floor(now + 1e-9));
  P.p = Math.max(0, now - P.step);
  if (!P.king) for (const k in A.whole) P.got[k] = Math.max(0, (P.got[k] || 0) - (A.whole[k] * (was - now)) / STEPS);
  return (was - now) / STEPS;
}
const credit = (P, share) => {
  for (const k in PROJECT[P.id].whole) P.got[k] = (P.got[k] || 0) + PROJECT[P.id].whole[k] * share;
};

// ---------------------------------------------------------------- where it may stand
const sworn = (c, q) => !!q.owner && c.lords.has(q.owner) && over_of(c, q.owner) === 'you'; // the colony ship may stand with a king who knelt
const own = (c) => c._list().filter((q) => q.owner === 'you');
const by_people = (a, b) => b.people - a.people || (a.id < b.id ? -1 : 1);
const border = (c, pl) => {
  let d = Infinity;
  for (const q of c._list()) if (c.lords.has(q.owner)) d = Math.min(d, dist(q.p, pl.p));
  return d;
};
// open water for the ladder, the nearest to the port: only every fourth tile is looked at
function open_water(c, from, far) {
  const L = c.land,
    wet = (x, y) => water(L, L.tile({ x, y }));
  for (let r = 8; r <= far; r += 6)
    for (let i = 0, n = Math.ceil(r); i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        x = Math.round(from.x + Math.sin(a) * r),
        y = Math.round(from.y + Math.cos(a) * r);
      let ok = wet(x, y);
      for (let j = -SEA; ok && j <= SEA; j += 4) for (let i = -SEA; ok && i <= SEA; i += 4) ok = wet(x + i, y + j);
      if (ok) return { x, y };
    }
  return null;
}
// The places of a line from your seat to `to`: those of yours nearest to the straight way first, more of them until it is long enough.
function line_to(c, A, to) {
  const from = seat_of(c, 'you'),
    d = dist(from.p, to.p) || 1,
    ux = (to.p.x - from.p.x) / d,
    uy = (to.p.y - from.p.y) / d,
    along = (q) => (q.p.x - from.p.x) * ux + (q.p.y - from.p.y) * uy,
    rest = own(c)
      .filter((q) => q !== from && q !== to)
      .sort((a, b) => dist(from.p, a.p) + dist(a.p, to.p) - dist(from.p, b.p) - dist(b.p, to.p) || (a.id < b.id ? -1 : 1)),
    len = (L) => L.reduce((n, q, i) => n + (i ? dist(q.p, L[i - 1].p) : 0), 0);
  let best = null;
  for (let n = A.where.through - 1; n <= Math.min(rest.length, 12); n++) {
    const L = [from, ...rest.slice(0, n).sort((a, b) => along(a) - along(b) || (a.id < b.id ? -1 : 1)), to];
    best = { stops: L.map((q) => q.id), len: len(L) };
    if (best.len >= A.where.far) break;
  }
  return best;
}
// How much of your stores the carts may take, the player says it on the card. keep = how often the reserve of the town stays, load = how big a cart
export const PACE = {
  slow: { name: 'Slowly', keep: 3, load: 0.5, line: 'Small carts, and much stays in the storehouse.' },
  normal: { name: 'As usual', keep: 1, load: 1, line: 'What the town needs for the next days stays.' },
  all: { name: 'Everything', keep: 0, load: 1, line: 'Nearly all goes to the work. The town must wait.' },
};
export const pace_of = (P) => PACE[P?.pace] || PACE.normal;
const STAYS = { stone: 120, wood: 150, iron: 40, gold: 150 }, // of the first age
  STAY_DAYS = 3; // of wages and all else, when more goes out than comes in
// what stays in the stores for the town, whatever the work wants: { stone, wood, iron, gold }
export function project_keep(c, P) {
  const way = pace_of(P),
    o = {},
    F = {},
    L = own(c).filter((q) => joined(c, q)),
    room = Math.max(...L.map((q) => q.cap?.goods || 0), 0) || Infinity;
  for (const q of L) for (const k in STAYS) F[k] = (F[k] || 0) + (q.flow?.[k] || 0);
  for (const k in STAYS) {
    const n = STAYS[k] * ERA.cost[c.age_of('you') - 1] + STAY_DAYS * Math.max(0, -(F[k] || 0));
    o[k] = Math.round(Math.max(KEEP[k] ?? 40, way.keep * n));
    if (k !== 'gold') o[k] = Math.min(o[k], Math.max(KEEP[k] ?? 40, Math.round(room * 0.6))); // more than fits in can never be there
  }
  return o;
}
// SITES[kind](c, A, k, P) -> the places where step k may be built, the best first: [{place, ...}]. Tests may put others in.
export const SITES = {
  building: (c, A) => {
    const s = seat_of(c, 'you'),
      good = A.where.site;
    return [s, ...own(c).filter((q) => q !== s && good && q.kind === 'site' && q.good === good)]
      .filter((q) => q?.owner === 'you')
      .map((q) => ({ place: q.id }));
  },
  secret: (c, A) =>
    own(c)
      .filter((q) => A.where.kinds.includes(q.kind))
      .map((q) => ({ place: q.id, far: border(c, q) }))
      .filter((q) => q.far >= A.where.border)
      .sort((a, b) => b.far - a.far || (a.place < b.place ? -1 : 1)),
  sea: (c, A) => {
    const out = [];
    for (const q of own(c).sort(by_people)) {
      const h = harbour_of(c, q),
        w = h && open_water(c, h.sea, A.where.port);
      if (w) out.push({ place: q.id, ...w });
      if (out.length >= 3) break;
    }
    return out;
  },
  line: (c, A) =>
    own(c)
      .filter((q) => q !== seat_of(c, 'you') && (c.land.places.get(q.id)?.harbour || border(c, q) <= 110))
      .map((q) => ({ place: q.id, ...line_to(c, A, q) }))
      .filter((x) => x.stops && x.len >= A.where.far)
      .sort((a, b) => a.len - b.len || (a.place < b.place ? -1 : 1))
      .slice(0, 6),
  // the regions one still lacks come first; the last cities must bring the number of regions up
  network: (c, A, k, P) => {
    const used = (P?.spots || []).map((s) => s.place),
      seen = new Set(used.map((id) => c.places.get(id).region)),
      left = A.where.hubs - used.length,
      must = A.where.regions - seen.size >= left;
    return own(c)
      .filter(
        (q) =>
          q.kind !== 'site' && !used.includes(q.id) && tier_of(q) >= A.where.tier && learns(c, q, A.where.learn) && (!must || !seen.has(q.region)),
      )
      .sort((a, b) => seen.has(a.region) - seen.has(b.region) || by_people(a, b))
      .map((q) => ({ place: q.id }));
  },
  // any part that has a yard to stand in, those whose invention is known first
  orbit: (c, A, k, P) => {
    const used = (P?.spots || []).map((s) => s.part),
      out = [];
    for (const x of A.parts)
      if (!used.includes(x.id)) {
        const q = [...own(c), ...c._list().filter((q) => sworn(c, q))]
          .filter((q) => q.kind !== 'site' && x.regions.includes(q.region) && (q.calm ?? 100) >= A.where.calm)
          .sort((a, b) => sworn(c, a) - sworn(c, b) || by_people(a, b))
          .slice(0, 3);
        q.forEach((y, i) => out.push({ place: y.id, part: x.id, late: has(c, x.needs) ? 0 : 1, i }));
      }
    return out.sort((a, b) => a.late - b.late || a.i - b.i);
  },
};
const WANTS = {
  building: () => 'It must stand in your capital.',
  secret: (A) => `It needs a village or open land of yours at least ${A.where.border} tiles from every other kingdom.`,
  sea: (A) => `It needs a port of yours with open water within ${A.where.port} tiles.`,
  line: (A) => `It needs a line of ${A.where.far} tiles through ${A.where.through} places of yours, to a coast or to a border.`,
  network: (A, c) => {
    const x = c && net_view(c)?.next;
    return `It needs another city of 300 people with a science park or 4 full learning blocks. In all ${A.where.hubs} cities in ${A.where.regions} regions.${x ? ` The nearest: ${x.name} ${x.text}.` : ''}`;
  },
  orbit: () => 'Each of its five parts needs a calm place of yours in the right region.',
};

// ---------------------------------------------------------------- on the land
const main = (c, P) => c.places.get(P.place);
function put_piece(c, P, s, p = null, angle = 0) {
  const A = PROJECT[P.id],
    pl = c.places.get(s.place);
  if (BARE[A.kind] || P.king) return;
  const at = p || c.spot(pl, A.id, { inner: pl.kind === 'site' || pl.kind === 'village' ? 0 : 14, outer: pl.kind === 'home' ? 64 : 46, tries: 160 }),
    r = at && c.land_do(pl, { do: 'house', kind: A.id, p: at, angle, free: true });
  if (r?.ok) {
    s.id = r.pieces[0].id;
    s.x = r.pieces[0].p.x;
    s.y = r.pieces[0].p.y;
  } else {
    // no room: it stands beside the place, and nobody can walk into it
    s.x = Math.round(pl.p.x + (pl.r || 12) + 12);
    s.y = Math.round(pl.p.y);
  }
}
function drop_piece(c, s) {
  if (!s.id || !c.land.pieces.has(s.id)) return;
  const pl = c.places.get(s.place);
  c.land_do(pl, { do: 'sell', id: s.id, free: true, force: true });
  forget(c.land, new Set([s.id]), true);
  c._stands.delete(pl.id);
}
const places_of = (P) => (P.stops && !P.king ? P.stops : P.spots.map((s) => s.place));
const now_spot = (P) => (MANY[kind_of(P)] ? P.spots[P.step] : P.spots[0]);
// 1 to 9 like the great works
const stage = (P, s) => {
  if (P.done) return 9;
  if (!MANY[kind_of(P)]) return stage_of(total(P) / STEPS);
  const i = P.spots.indexOf(s);
  return i < P.step ? 9 : i > P.step ? 1 : stage_of(P.p);
};
function grow(c, P) {
  for (const s of P.spots) {
    const q = s.id && c.land.pieces.get(s.id),
      lv = stage(P, s);
    if (!q || q.dead || q.level === lv) continue;
    forget(c.land, new Set([s.id]), true);
    c.land.set_level(s.id, lv);
    c._stands.delete(s.place);
  }
  const w = P.ways && c.ways?.find((x) => x.id === P.ways[0]);
  if (w) w.p = P.done ? 1 : Math.min(0.99, total(P) / STEPS);
}
export function works_shown(c) {
  const out = [];
  for (const owner in c.projects || {}) {
    const P = c.projects[owner];
    for (const X of [P, ...(P.past || [])]) {
      const A = PROJECT[X.id];
      if (!A || (X === P && !project_known(c, owner))) continue;
      for (const s of X.spots)
        out.push({
          ...{ owner, id: X.id, kind: A.kind, place: s.place, x: s.x, y: s.y, part: s.part || '', piece: s.id || 0 },
          ...{ stage: X === P ? stage(P, s) : 9, way: X.way || '', stops: X.stops || null },
        });
    }
  }
  for (const W of c.wonders || [])
    if (W.bare)
      out.push({ owner: c.places.get(W.place).owner, id: W.kind, kind: 'work', place: W.place, x: W.bare.x, y: W.bare.y, piece: 0, stage: 9 });
  return out;
}

// ---------------------------------------------------------------- goods and carts
const chest = (c, owner) => (owner === 'you' ? (c.vault.keys ||= {}) : c.lords.has(owner) ? (c.lords.get(owner).keys ||= {}) : {});
const put_keys = (c, owner, keys, share = 1) => {
  const K = chest(c, owner);
  for (const k in keys) K[k] = (K[k] || 0) + keys[k] * share;
};
function send(c, P, owner, from, to, goods, keys) {
  const k = c.send_cart(from, to, goods);
  k.work = 'project';
  P.road[k.id] = { keys, goods, x: k.p.x, y: k.p.y };
}
const senders = (c, pl) => own(c).filter((q) => q !== pl && !q.siege && joined(c, q) && dist(q.p, pl.p) < 320);
// from where to where its next cart goes, so that the way is searched before (campaign.js _auto_carts): only looks
export function project_road(c) {
  const P = c.projects?.you,
    pl = P && PROJECT[P.id] && !P.done && !P.lost && !P.paused ? main(c, P) : null,
    t = (P?.turn || 0) + 1;
  if (!pl || t % 3 === 0) return null;
  const from = senders(c, pl);
  return from.length ? [from[t % from.length], pl] : null;
}
// As for a great work: every ten seconds a load, two of three from another place of yours, so the roads to it matter. At most one step ahead.
function load(c, P, A, pl) {
  if (!joined(c, pl)) return 'It is cut off: nothing comes in';
  const S = c.vault.store,
    goods = {},
    keys = {},
    most = Math.min(STEPS, total(P) + 1) / STEPS,
    stay = project_keep(c, P),
    way = pace_of(P);
  let n = 0,
    left = 0;
  for (const k in A.whole) {
    const want = A.whole[k] * most + (k === 'gold' ? P.more : 0) - (P.got[k] || 0) - on_road(P, k);
    if (want < 0.01) continue;
    if (basic.has(k)) {
      left += want;
      const x = Math.min(Math.ceil(want), Math.ceil(Math.max(40, A.whole[k] / 110) * way.load), Math.floor(Math.max(0, S[k] - (stay[k] ?? 40))));
      if (x > 0) n += goods[k] = x;
    } else {
      let x = Math.min(want, Math.max(1, A.whole[k] / 60) * way.load);
      if (!need_key(c, k, x).ok) x = Math.min(x, chest(c, 'you')[k] || 0) * 0.9;
      if (x > 0.05 && take_key(c, k, x)) keys[k] = x;
    }
  }
  const some = Object.keys(keys).length > 0;
  if (!some && (n < 1 || n < Math.min(8, left))) return '';
  for (const k in goods) S[k] -= goods[k];
  if (!P.first) {
    // from now on it takes goods by itself: said once
    P.first = 1;
    const what = [...Object.entries(goods), ...Object.entries(keys)].map(([k, x]) => `${Math.ceil(x)} ${good_name(k)}`);
    c.tell(
      'project',
      `The first carts for ${the(A)}: ${list(what)} out of your storehouse. More follow until it stands; ${list(['stone', 'wood', 'gold'].map((k) => `${stay[k]} ${k}`))} always stay for the town. You can pause it on its card.`,
      now_spot(P) || pl.p,
      '',
    );
  }
  P.turn = (P.turn || 0) + 1;
  const from = senders(c, pl);
  if (from.length && P.turn % 3 !== 0) send(c, P, 'you', from[P.turn % from.length], pl, goods, keys);
  else for (const o of [goods, keys]) for (const k in o) P.got[k] = (P.got[k] || 0) + o[k];
  return '';
}
// a cart has come in, wonders.js
function cart_in(c, k) {
  const P = c.projects?.[k.owner],
    r = P?.road?.[k.id];
  if (!r) return k.owner === 'you' ? give(c, c.places.get(k.to), k.goods) : undefined;
  delete P.road[k.id];
  if (P.king) return;
  for (const o of [r.goods, r.keys]) for (const g in o) P.got[g] = (P.got[g] || 0) + o[g];
}
// Carts that are gone and never came in: robbed, or turned back.
function watch_carts(c, P, owner) {
  for (const id in P.road) {
    const k = c.carts.get(+id),
      r = P.road[id];
    if (k) {
      r.x = k.p.x;
      r.y = k.p.y;
      continue;
    }
    delete P.road[id];
    let who = null,
      d = 90;
    for (const a of c.armies.values())
      if (a.owner !== owner && a.rob_t > c.t + DAY - EVERY - 1 && dist(a.p, r) < d) {
        d = dist(a.p, r);
        who = a;
      }
    if (!who) {
      if (!P.king) put_keys(c, owner, r.keys); // his were never taken out of a chest
      continue;
    }
    const A = PROJECT[P.id],
      what = Object.keys(r.keys).filter((g) => r.keys[g] >= 0.5);
    put_keys(c, who.owner, r.keys);
    if (P.king) {
      knock(P, 0.04);
      harm(c, P);
    }
    if (owner === 'you' && what.length)
      c.tell(
        'project',
        `The cart carried ${list(what.map((g) => `${Math.round(r.keys[g])} ${good_name(g)}`))} for ${the(A)}. Guard the road.`,
        r,
        'bad',
      );
    if (who.owner === 'you')
      c.tell(
        'project',
        `The cart was meant for ${the(A)} of ${c.who(owner)}. ${what.length ? `You have ${list(what.map((g) => `${Math.round(r.keys[g])} ${good_name(g)}`))} of it now.` : ''}`.trim(),
        r,
        'good',
      );
    power_event(c, { kind: 'cart_robbed', by: who.owner, to: owner, place: P.place, x: { project: P.id } });
  }
}
const the = (A) => 'the ' + bare(A.name);
const harm = (c, P) => {
  if (P.king) P.until = Math.max(P.until || 0, c.t + DAY);
};
const lacks = (P, A) => {
  let worst = '',
    v = 1e-6;
  for (const k in A.whole) {
    const need = Math.min(need_of(P, k) + A.whole[k] * 0.003, A.whole[k] + (k === 'gold' ? P.more : 0)) - (P.got[k] || 0),
      d = need / A.whole[k];
    // no cart is sent for a crumb (load), so nobody waits for one
    if (d > v && need > 0.05) {
      v = d;
      worst = k;
    }
  }
  return worst;
};

// ---------------------------------------------------------------- harm
function watch_raids(c, P, owner) {
  const at = places_of(P);
  P.raids ||= {};
  // on the water whoever is at war with you and lies beside it
  const by_sea = (a) => kind_of(P) === 'sea' && a.sea && c.hostile(a.owner, owner) && dist(a.p, P.spots[0]) < 30;
  for (const id in P.raids) {
    const a = c.armies.get(+id);
    if (!a || (a.order?.do !== 'raid' && !by_sea(a))) delete P.raids[id];
  }
  for (const a of c.armies.values()) {
    if (a.owner === owner) continue;
    const land = a.order?.do === 'raid' && a.raid_t > 0 && !a.path?.length && at.includes(a.order.place),
      sea = by_sea(a);
    if (!land && !sea) continue;
    const had = P.raids[a.id] || 0;
    if (had >= RAID.most - 1e-9) continue;
    P.raids[a.id] = had + RAID.bite;
    knock(P, RAID.bite);
    harm(c, P);
    if (had) continue;
    const A = PROJECT[P.id];
    if (owner === 'you') c.tell('project', `${c.who(a.owner)} burns the scaffolds of ${the(A)}. Drive them off.`, a.p, 'bad');
    else if (a.owner === 'you') c.tell('project', `Your men set ${the(A)} of ${c.who(owner)} back.`, a.p, 'good');
  }
}
// a storm at the place, wonders.js
function storm(c, f) {
  for (const owner in c.projects || {}) {
    const P = c.projects[owner];
    if (P.done || !places_of(P).includes(f.place)) continue;
    knock(P, STORM);
    harm(c, P);
  }
}
// Who takes the place finds goods and drawings.
function plunder(c, by, from, P, share = 1) {
  const A = PROJECT[P.id],
    M = c.projects[by],
    keys = {};
  for (const k in A.whole) if (!basic.has(k)) keys[k] = A.whole[k] * LOOT * share;
  put_keys(c, by, keys);
  const same = M && M.id === P.id && !M.done;
  if (same) M.king ? (M.p = Math.min(1, M.p + DRAWINGS * STEPS * share)) : credit(M, DRAWINGS * share);
  if (by === 'you')
    c.tell(
      'project',
      `Beside ${the(A)} you find ${list(Object.keys(keys).map((k) => `${Math.round(keys[k])} ${good_name(k)}`))}${same ? ', and drawings that save you a tenth of the goods for yours' : ''}.`,
      main(c, P).p,
      'good',
    );
}
function watch_places(c, P, owner) {
  const A = PROJECT[P.id],
    kind = kind_of(P);
  if (P.king) {
    const l = c.lords.get(owner),
      pl = main(c, P);
    if (pl?.owner === owner) return;
    knock(P, LOST * project_share(c, owner));
    if (pl?.owner) plunder(c, pl.owner, owner, P);
    P.place = l?.seat || '';
    P.until = c.t + 2 * DAY;
    const to = main(c, P);
    if (to) P.spots = [king_spot(c, to, A)];
    return;
  }
  if (kind === 'line') {
    const cut = P.stops.find((id) => c.places.get(id)?.owner !== owner) || '';
    if (cut && !P.lost) {
      knock(P, ONE);
      const by = c.places.get(cut).owner;
      if (by) plunder(c, by, owner, P, 0.4);
      c.tell(
        'project',
        `${c.places.get(cut).name} is lost, and with it a piece of ${the(A)}. Take it back, or begin the line somewhere else.`,
        c.places.get(cut).p,
        'bad',
      );
    }
    P.lost = cut;
    return;
  }
  if (MANY[kind]) {
    for (const s of [...P.spots]) {
      const pl = c.places.get(s.place);
      if (pl.owner === owner || sworn(c, pl)) continue;
      const i = P.spots.indexOf(s);
      P.spots.splice(i, 1);
      if (i < P.step) {
        P.step--;
        for (const k in A.whole) P.got[k] = Math.max(0, (P.got[k] || 0) - A.whole[k] * ONE);
      } else if (i === P.step) P.p = 0;
      if (pl.owner) plunder(c, pl.owner, owner, P, 0.4);
      c.tell('project', `${pl.name} is lost, and with it a fifth of ${the(A)}. Another place must take over.`, pl.p, 'bad');
    }
    return;
  }
  const pl = main(c, P);
  if (pl.owner !== owner) {
    if (!P.lost) {
      const n = knock(P, LOST * project_share(c, owner));
      if (pl.owner) plunder(c, pl.owner, owner, P);
      c.tell(
        'project',
        `${pl.name} is lost, and ${the(A)} with it: ${pct(n)}% of the work is gone. You still have the plans. Take it back, or build it somewhere else.`,
        pl.p,
        'bad',
      );
    }
    P.lost = pl.id;
  } else if (P.lost) {
    P.lost = '';
    c.tell('project', `${pl.name} is yours again. The work on ${the(A)} goes on.`, pl.p, 'good');
  }
}

// ---------------------------------------------------------------- the trouble in the third step
const YEARS = { nuke: 'nuclear weapons', reactor: 'reactors, early and cheaper' };
const odds = (n) => (n < 0.3 ? 'One chance in four' : 'One chance in three');
// what an answer means, in words
export function way_text(A, w) {
  const out = [];
  if (w.wait) out.push(`The work stands still for ${w.wait / DAY === 1 ? 'a day' : `${n_many(w.wait / DAY, 'day')}`}.`);
  if (w.saves) out.push(`He saves ${pct(w.saves)}% of the goods of this step.`);
  if (w.longer) out.push(`This step takes ${pct(w.longer - 1)}% longer.`);
  if (w.faster) out.push(`This step takes ${pct(1 - w.faster)}% less time.`);
  if (w.fail && w.again) out.push(`${odds(w.fail)} that it fails, and the step begins again at half the price.`);
  else if (w.fail) out.push(`${odds(w.fail)} that ${pct(w.loses)}% of the whole work is lost.`);
  if (w.calm) out.push(`Calm ${w.calm > 0 ? '+' : ''}${w.calm} ${A.kind === 'line' ? 'along the line' : 'in all your places'}.`);
  if (w.feel > 0) out.push('Two kings like you better.');
  if (w.feel < 0) out.push('When it is known, every king thinks worse of you.');
  if (w.leak) out.push('One chance in two that others hear of it.');
  for (const id of w.gives?.opens || []) out.push(`Opens ${YEARS[id] || id}.`);
  if (w.gives?.secret) out.push('You learn one invention of another king.');
  if (w.help) out.push(w.help);
  if (!out.length) out.push(w.price ? 'It is safe.' : 'It costs nothing.');
  return out.join(' ');
}
export const ways_of = (c, A) => A.trouble.ways.filter((w) => !w.needs || has(c, w.needs));
// the careful answer comes last: that is what silence means
const dare = (w) => (w.fail ? 4 : 0) + (w.leak ? 3 : 0) + (w.feel < 0 ? 3 : 0) + (w.calm < 0 ? 2 : 0) + (w.price ? 1 : 0);
add_ask('project', { never: true, gone: (c) => c.projects.you?.trouble !== 'open' });
const asked = (c, id) => [...c.asks, ...(c.play?.wait || [])].some((q) => q.id === id);
function ask(c, P, A) {
  if (P.trouble === 'done' || P.step !== A.trouble.at - 1 || P.p < 0.2) return false;
  if (P.trouble === 'open' && asked(c, P.ask)) return true;
  P.trouble = '';
  const wait = P.p >= 0.6; // so far they go on without you
  if (P.asked && c.t - P.asked < DAY / 4) return wait;
  P.trouble = 'open'; // before the letter: its reason must be there
  const safe = ways_of(c, A).sort((a, b) => dare(b) - dare(a)),
    L = safe.length > 3 ? safe.slice(-3) : safe;
  P.ask = ask_player(c, {
    kind: 'project',
    text: `${A.name}: ${A.trouble.text}`,
    size: 3,
    p: main(c, P).p,
    options: L.map((w) => ({
      id: w.id,
      text: w.text,
      help: way_text(A, w),
      ...(w.price && { cost: w.price }),
      cmd: { do: 'project', what: 'pick', way: w.id },
    })),
  });
  P.asked = c.t;
  if (P.ask) return true;
  P.trouble = '';
  return wait;
}
const kings = (c) => [...c.lords.values()].filter((l) => l.alive && rel(c, 'you', l.id).met);
// how others take the answer, once they know
function hear(c, P) {
  const w = PROJECT[P.id].trouble.ways.find((x) => x.id === P.way);
  if (P.heard || !(w?.feel < 0)) return;
  P.heard = 1;
  for (const l of kings(c)) feel_add2(c, l.id, 'you', 'project', `Afraid of your ${bare(PROJECT[P.id].name)}`, w.feel);
}
function leak(c, P, A, chance) {
  const pl = main(c, P);
  let men = 0;
  for (const k in pl.garrison) men += pl.garrison[k];
  if (!A.hidden || P.leaked || c.rnd() >= chance * (men >= 20 ? 0.5 : 1)) return;
  P.leaked = 1;
  c.tell('project', `Somebody has talked. The kings know of ${the(A)} now. Expect visitors at ${pl.name}.`, pl.p, 'bad');
  power_event(c, { kind: 'project_start', by: 'you', place: P.place, x: { id: A.id, leaked: 1 } });
  hear(c, P);
}
function answer(c, P, A, w) {
  const pl = main(c, P);
  for (const k in w.price || {}) basic.has(k) ? (pl.store[k] -= w.price[k]) : take_key(c, k, w.price[k]);
  P.trouble = 'done';
  P.way = w.id;
  if (w.wait) P.until = c.t + w.wait;
  if (w.longer) P.slow = w.longer;
  if (w.faster) P.slow = w.faster;
  if (w.saves) credit(P, w.saves / STEPS);
  if (w.calm) for (const q of A.kind === 'line' ? P.stops.map((id) => c.places.get(id)) : own(c)) q.calm = clamp((q.calm ?? 100) + w.calm, 0, 100);
  if (w.feel > 0)
    for (const l of kings(c)
      .sort((a, b) => rel(c, b.id, 'you').feel - rel(c, a.id, 'you').feel || (a.id < b.id ? -1 : 1))
      .slice(0, 2))
      feel_add2(c, l.id, 'you', 'project', `A part of your ${bare(A.name)}`, w.feel);
  if (P.leaked) hear(c, P);
  if (w.leak) leak(c, P, A, w.leak);
  if (w.fail) {
    if (c.rnd() < w.fail) {
      if (w.again) {
        for (const k in A.whole) P.got[k] = Math.max(0, (P.got[k] || 0) - (A.whole[k] / STEPS) * w.again);
        P.p = 0;
        c.tell('project', `It has failed. "${A.steps[P.step]}" begins again, at half the price.`, pl.p, 'bad');
      } else {
        knock(P, w.loses);
        c.tell('project', `It went wrong: ${pct(w.loses)}% of ${the(A)} is lost.`, pl.p, 'bad');
      }
      return;
    }
    c.tell('project', 'It holds! Your builders cheer.', pl.p, 'good');
  }
  if (w.gives?.secret) {
    const l = kings(c).find((l) =>
      Object.keys(TECH).some((k) => TECH[k].n <= A.age && !has(c, k) && TECH[k].needs.every((n) => has(c, n)) && has(c, k, l.id)),
    );
    if (l) spoils_of(c, l.id);
  }
}

// ---------------------------------------------------------------- the work
const gate_text = (c, P, A) => {
  if (P.step >= 2) {
    const miss = A.keys.filter((k) => !has(c, k));
    if (miss.length) return `For this step your builders must know ${list(miss.map((k) => low(TECH[k].name)))}`;
  }
  const part = A.parts?.find((x) => x.id === now_spot(P)?.part);
  return part && P.p >= 0.4 && !has(c, part.needs) ? `The yard is ready. Now you must know ${low(TECH[part.needs].name)}` : '';
};
function why_not(c, P, A) {
  if (P.paused) return 'You told them to rest';
  if (P.lost) return `${c.places.get(P.lost).name} is not yours`;
  if (!now_spot(P)) return WANTS[A.kind](A, c);
  const pl = main(c, P);
  if (P.until > c.t) return 'They wait a day, as you chose';
  if (pl.siege) return 'Nobody builds while you are surrounded';
  if (c.fights.some((f) => f.place === pl.id)) return 'They have taken up arms';
  const q = now_spot(P).id && c.land.pieces.get(now_spot(P).id);
  if (q && (q.dead || q.share() < 0.5)) return 'It must be mended first';
  if (A.kind === 'line' && c.ways?.find((w) => w.id === P.ways?.[0])?.hp < 0.5) return 'The line is cut';
  if (A.kind === 'sea')
    for (const a of c.armies.values()) if (a.sea && c.hostile(a.owner, 'you') && dist(a.p, P.spots[0]) < 45) return 'Enemy ships lie around it';
  if (P.hold && P.p >= 0.8) return P.hold; // ship.js: the last fifth of each part is something to do
  return gate_text(c, P, A);
}
// a network or the colony ship looks for its next place; a line works at the next stop
function next_spot(c, P, A) {
  if (A.kind === 'line') {
    P.place = P.stops[Math.min(P.step, P.stops.length - 1)];
    return;
  }
  if (!MANY[A.kind]) return;
  const old = now_spot(P),
    want = P.next?.at === P.step ? P.next : null, // you said where
    same = (x) => x.place === want.place && (x.part || '') === (want.part || ''),
    move = old && want && P.p === 0 && !same(old);
  if (old && !move) {
    // the yard waits for its invention, and another part can be built already
    const part = A.parts?.find((x) => x.id === old.part);
    if (!part || P.p > 0 || has(c, part.needs)) {
      P.place = old.place;
      return;
    }
  }
  const L = SITES[A.kind](c, A, P.step, move ? { ...P, spots: P.spots.filter((s) => s !== old) } : P),
    x = (want && L.find(same)) || L[0];
  if (want) delete P.next;
  if (!x || (old && !move && x.late)) return;
  if (old) {
    drop_piece(c, old);
    P.spots.splice(P.step, 1);
  }
  const s = { place: x.place, x: 0, y: 0, ...(x.part && { part: x.part }) };
  P.spots.splice(P.step, 0, s);
  P.place = s.place;
  put_piece(c, P, s);
}
// Where the next part goes, while there is a choice: the one that is not begun yet, else the one after it. null: nothing to choose
export function next_sites(c, P) {
  const A = P && PROJECT[P.id];
  if (!A || !MANY[A.kind] || P.king || P.done || P.lost) return null;
  const now = P.p === 0 && P.spots[P.step],
    at = now || !P.spots[P.step] ? P.step : P.step + 1;
  if (at >= STEPS) return null;
  const L = SITES[A.kind](c, A, at, now ? { ...P, spots: P.spots.filter((s) => s !== now) } : P),
    is = (x, y) => x.place === y.place && (x.part || '') === (y.part || ''),
    mine = P.next?.at === at ? P.next : null,
    on = (mine && L.find((x) => is(x, mine))) || (now && L.find((x) => is(x, now))) || L[0];
  return { at, need: L.length ? '' : WANTS[A.kind](A, c), list: L.map((x) => ({ place: x.place, part: x.part || '', late: x.late ? 1 : 0, on: x === on ? 1 : 0, name: c.places.get(x.place).name, step: x.part ? A.steps[A.parts.findIndex((y) => y.id === x.part)] : '' })) };
}
const step_name = (P, A) => (A.parts && now_spot(P)?.part ? A.steps[A.parts.findIndex((x) => x.id === now_spot(P).part)] : A.steps[P.step]);
function yours(c, P, dt) {
  const A = PROJECT[P.id];
  watch_places(c, P, 'you');
  watch_raids(c, P, 'you');
  watch_carts(c, P, 'you');
  if (!P.lost) next_spot(c, P, A);
  P.wait = why_not(c, P, A);
  if (!P.lost && !P.paused && !now_spot(P)) {
    // no place for the next step: said after a day and every four days, like a missing good
    P.dry ||= c.t;
    if (c.t - P.dry > DAY && c.t - (P.told || 0) > 4 * DAY) {
      const x = net_view(c)?.next;
      P.told = c.t;
      c.tell('project', x ? `${A.name} stands still: it needs another city. The nearest is ${x.name}: it ${x.text}.` : `${A.name} stands still. ${P.wait}`, main(c, P)?.p || null, 'warn', undefined, x?.go || 'project');
    }
  }
  if (!P.wait || (P.until > c.t && !P.paused && !P.lost)) {
    const cut = load(c, P, A, main(c, P));
    if (!P.wait) {
      const miss = lacks(P, A),
        open = ask(c, P, A);
      if (open) P.wait = 'They wait for your answer';
      else if (miss) {
        P.wait = cut || `They wait for ${good_name(miss)}`;
        P.dry ||= c.t;
        if (c.t - P.dry > DAY && c.t - (P.told || 0) > 4 * DAY) {
          P.told = c.t;
          c.tell(
            'project',
            `Work on ${the(A)} has stopped: ${cut ? low(cut) : `there is not enough ${good_name(miss)}`}.`,
            main(c, P).p,
            'warn',
            undefined,
            cut ? undefined : 'world:trade:' + miss,
          );
        }
      }
    }
  }
  if (!P.wait) {
    P.dry = 0;
    const dp = (dt * KIN.works_pace(c)) / (STEP * (P.slow || 1) * (P.hurry ? HURRY.time : 1) * (P.fast > c.t ? 1 / FAST : c.ship?.rule ? 0.5 : 1)); // rule: eight peoples build it (ship.js)
    if (P.hurry) P.more += ((HURRY.gold * A.whole.gold) / STEPS) * Math.min(dp, 1 - P.p);
    P.p += dp;
    if (P.p >= 1) up(c, P, A);
  }
  grow(c, P);
}
function up(c, P, A) {
  const pl = main(c, P),
    was = step_name(P, A);
  P.slow = 1;
  if (P.step >= STEPS - 1) return finish(c, P, A, 'you');
  P.step++;
  P.p = 0;
  c.tell(
    'project',
    `${A.name}: "${was}" is done. ${STEPS - P.step === 1 ? 'One step is' : `${n_many(['', '', 'Two', 'Three', 'Four'][STEPS - P.step], 'step is', 'steps are')}`} left.`,
    pl.p,
    'good',
  );
  leak(c, P, A, A.leak || 0);
  if (P.step === 2 && !secret(c, 'you')) {
    // half of it stands: now they fear it. The one who likes you least says so; project_pull tells his planner
    const l = kings(c).sort((a, b) => rel(c, a.id, 'you').feel - rel(c, b.id, 'you').feel || (a.id < b.id ? -1 : 1))[0];
    if (l && rel(c, l.id, 'you').feel < 40) {
      feel_add2(c, l.id, 'you', 'project', `Afraid of your ${bare(A.name)}`, -10);
      c.tell('project', `${l.name} wants ${the(A)} stopped. Raiders, spies or an army may come. Put soldiers at ${pl.name}.`, pl.p, 'warn');
    }
  }
}
function finish(c, P, A, owner) {
  P.step = STEPS - 1;
  P.p = 1;
  Object.assign(P, { done: true, done_t: c.t, wait: '', road: {}, raids: {}, lost: '' });
  const at = P.spots.at(-1);
  show(c, 'era_up', at.x, at.y, 0, A.age);
  if (owner === 'you') {
    hear(c, P);
    for (const q of own(c))
      if (q.kind !== 'site') {
        q.joy = 20;
        q.joy_why = `The feast for ${the(A)}`;
      }
    c.count.projects = (c.count.projects || 0) + 1;
    c.tell(
      'wonder_done',
      `${A.name} is finished. The whole kingdom feasts.${A.age < AGE.length ? ' The way to the next age is open here.' : ''}`,
      at,
      'good',
    );
  }
  power_event(c, { kind: 'project_done', by: owner, place: P.place, x: { id: A.id } });
}

// ---------------------------------------------------------------- kings
// A king digs beside his seat, west of it if it can be: on dry, free, level ground. If nowhere is level, the flattest dry pad.
const pad_half = (A) => Math.ceil(Math.max(A.size?.[0] || 14, A.size?.[1] || 14) / 2) + 2;
// how far from flat the pad is; Infinity = wet, rock, a road, or somebody's
function uneven(c, x, y, half) {
  const L = c.land;
  let lo = Infinity,
    hi = -Infinity;
  for (let j = -half; j <= half; j += 2)
    for (let i = -half; i <= half; i += 2) {
      const t = L.tile({ x: x + i, y: y + j });
      if (t < 0 || (L.ground[t] !== G.GRASS && L.ground[t] !== G.DIRT)) return Infinity;
      const h = L.hmap[(Math.floor(y + j) + L.HALF) * (L.N + 1) + Math.floor(x + i) + L.HALF];
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
  for (const q of c._list()) if (Math.abs(q.p.x - x) < half + (q.r || 0) && Math.abs(q.p.y - y) < half + (q.r || 0)) return Infinity;
  for (const q of L.pieces.values()) if (Math.abs(q.p.x - x) < half + q.w / 2 && Math.abs(q.p.y - y) < half + q.w / 2) return Infinity;
  return hi - lo;
}
function king_spot(c, pl, A) {
  const half = pad_half(A);
  let best = { place: pl.id, x: Math.round(pl.p.x - (pl.r || 20) - 14), y: Math.round(pl.p.y) },
    least = Infinity;
  for (let out = 14; out <= 70 && least > 1.2; out += 8)
    for (let k = 0; k < 16 && least > 1.2; k++) {
      const a = Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8),
        r = (pl.r || 20) + half + out - 8,
        x = Math.round(pl.p.x + Math.cos(a) * r),
        y = Math.round(pl.p.y + Math.sin(a) * r),
        n = uneven(c, x, y, half);
      if (n < least) ((least = n), (best = { place: pl.id, x, y }));
    }
  return best;
}
// no trees grow through his pad, also not the young ones of later years
function clear_pads(c, P) {
  for (const X of [P, ...(P.past || [])]) {
    const half = pad_half(PROJECT[X.id]);
    for (const s of X.spots || [])
      c.land._cut_down(c.land.trees_near(s, half * 1.5).filter((q) => Math.abs(q.x - s.x) <= half && Math.abs(q.y - s.y) <= half));
  }
}
// the two key goods he cannot dig at home
export const king_goods = (c, id, age) => KEY_GOODS[age].filter((k) => !KEYS[k]?.dep?.[id]).slice(0, 2);
function theirs(c, id, P, dt) {
  const A = PROJECT[P.id],
    l = c.lords.get(id);
  if (!l?.alive) return void delete c.projects[id];
  clear_pads(c, P);
  watch_places(c, P, id);
  watch_raids(c, P, id);
  watch_carts(c, P, id);
  const pl = main(c, P),
    two = king_goods(c, id, A.age),
    dp = dt / (KING * (A.parts ? 3 : 1)), // a ship to the stars: 6,000 s
    cut = two.map((k) => cut_off(c, id, k)).find(Boolean);
  P.wait = !pl
    ? 'He has no capital'
    : P.until > c.t
      ? 'They clear the ruins'
      : pl.siege || c.fights.some((f) => f.place === pl.id)
        ? 'They have taken up arms'
        : cut || '';
  if (P.wait) return;
  let slow = 1;
  for (const k of two) if (!take_key(c, k, (A.whole[k] / STEPS) * dp * 0.5, id)) slow = 0.75; // he finds some elsewhere, but it takes longer
  l.gold -= Math.min(l.gold * 0.3, (A.whole.gold / STEPS) * dp * 0.3);
  if (P.sent !== P.step && P.p > 0.25) {
    // once in each step a cart with key goods comes from another place of his: it can be robbed
    P.sent = P.step;
    const from = c._list().filter((q) => q.owner === id && q !== pl && !q.siege && dist(q.p, pl.p) < 320)[0];
    if (from) {
      const keys = {};
      for (const k of two) keys[k] = (A.whole[k] / STEPS) * 0.25;
      send(c, P, id, from, pl, { stone: 20, wood: 20, gold: 15 }, keys);
      if (project_known(c, id) && own(c).some((q) => dist(q.p, from.p) < 160))
        c.tell('rival_project', `A cart with ${list(two.map(good_name))} for ${the(A)} has left ${from.name} for ${pl.name}.`, from.p, '');
    }
  }
  const was = total(P);
  P.p += dp * slow;
  if (P.p >= 1) {
    if (P.step >= STEPS - 1) return finish(c, P, A, id);
    P.step++;
    P.p -= 1;
    if (P.step === A.trouble.at - 1) {
      // they have their troubles too, and their own answers: who is bold or greedy takes the dangerous one
      const n = l.leader?.n || {},
        L = A.trouble.ways.filter((w) => !w.needs).sort((a, b) => dare(a) - dare(b));
      P.way = L[c.rnd() * 2 < (n.courage || 0) + (n.greed || 0) ? L.length - 1 : 0].id;
      if (c.rnd() < 0.25) P.until = c.t + DAY;
    }
  }
  if (was < 2.5 && total(P) >= 2.5 && !P.half) {
    P.half = 1;
    if (project_known(c, id))
      c.tell(
        'rival_project',
        `${A.name} of ${l.name} is half done. Be quicker, or stop it: raid ${pl.name}, rob the carts or send a spy.`,
        pl.p,
        'warn',
      );
  }
}

export function project_step(c, dt = EVERY) {
  if (!c.full || !c.projects) return;
  for (const id in c.projects) {
    const P = c.projects[id];
    if (P.done || !PROJECT[P.id]) continue;
    fill(c, P, id);
    if (id === 'you') yours(c, P, dt);
    else theirs(c, id, P, dt);
  }
}
// A project somebody else laid down with less in it (tests, race.js): the rest by default.
function fill(c, P, id) {
  P.more ||= 0;
  P.got ||= {};
  P.road ||= {};
  P.p ||= 0;
  P.step ||= 0;
  P.trouble ||= '';
  if (id !== 'you') P.king = 1;
  P.place ||= seat_of(c, id)?.id || '';
  P.spots ||= P.place ? [P.king ? king_spot(main(c, P)) : { place: P.place, x: main(c, P).p.x, y: main(c, P).p.y }] : [];
}
on_slot('project_step', project_step);
wonder_hands({ keys: { take: take_key, need: need_key, name: name_of }, huge: { cart: cart_in, fight: storm, road: project_road } });

// ---------------------------------------------------------------- orders: {do:'project', what:'start', place?, p?} | rest | go | hurry | pick, way | stop
const old_ones = (P) =>
  !P
    ? []
    : [
        ...(P.past || []),
        ...(P.done ? [{ id: P.id, way: P.way || '', place: P.place, spots: P.spots, stops: P.stops, ways: P.ways, t: P.done_t || 0 }] : []),
      ];
function start(c, cmd, by) {
  const A = PROJECT[AGE[c.age_of(by) - 1].project.id],
    P = c.projects[by],
    now = P && P.id === A.id;
  if (by !== 'you') {
    const pl = seat_of(c, by);
    if (!c.lords.get(by)?.alive || !pl) return no('He has no capital.');
    if (now) return no('It is under way.');
    return {
      ok: true,
      act: () => {
        c.projects[by] = blank(c, A, pl.id, old_ones(P), { king: 1, spots: [king_spot(c, pl, A)] });
        clear_pads(c, c.projects[by]);
        if (project_known(c, by))
          c.tell('rival_project', `At ${pl.name} they dig a hole as big as a town: ${c.who(by)} has begun ${the(A)}.`, pl.p, '');
        if (!A.hidden) power_event(c, { kind: 'project_start', by, place: pl.id, x: { id: A.id } });
      },
    };
  }
  if (now && P.done) return no(`${A.name} is already built.`);
  if (now && !P.lost) return no(`You are already building ${the(A)}.`);
  if (A.keys.length && !A.keys.some((k) => has(c, k))) return no(`First learn one of these: ${list(A.keys.map((k) => low(TECH[k].name)))}.`);
  const L = SITES[A.kind](c, A, 0, null),
    x = cmd.place ? L.find((s) => s.place === cmd.place && (!cmd.part || s.part === cmd.part)) : L[0];
  if (!x) return { ...no(WANTS[A.kind](A, c)), detail: { places: L.map((s) => s.place) } };
  const pl = c.places.get(x.place);
  if (pl.siege || c.fights.some((f) => f.place === pl.id)) return no('Not while enemies are at the gate.');
  let land = null;
  if (cmd.p && !BARE[A.kind]) {
    land = c.land_do(pl, { do: 'house', kind: A.id, p: cmd.p, angle: cmd.angle || 0, free: true }, true);
    if (!land.ok) return { ...no(land.why), pieces: land.pieces, tiles: land.tiles };
  }
  return {
    ok: true,
    cost: {},
    why: `Five steps, at least ${Math.round((STEP * STEPS) / DAY)} days. Carts bring the goods; the plans stay yours, whatever happens.`,
    detail: {
      places: [...new Set(L.map((s) => s.place))],
      rows: Object.keys(A.whole).map((k) => ({ text: basic.has(k) ? k[0].toUpperCase() + k.slice(1) : name_of(k), n: A.whole[k] })),
      ...(x.stops && { stops: x.stops, len: Math.round(x.len) }),
      ...(land && { pieces: land.pieces || [], tiles: land.tiles || [], gone: land.gone || [] }),
    },
    act: () => {
      const s = { place: pl.id, x: x.x ?? pl.p.x, y: x.y ?? pl.p.y, ...(x.part && { part: x.part }) };
      let N = P;
      if (now) {
        // the same project at another place: what was saved goes on there
        for (const o of N.spots) if (c.places.get(o.place).owner === 'you') drop_piece(c, o);
        if (N.ways) c.ways = c.ways.filter((w) => !N.ways.includes(w.id));
        Object.assign(N, { place: pl.id, spots: [s], lost: '' });
      } else N = c.projects.you = blank(c, A, pl.id, old_ones(P), { spots: [s] });
      put_piece(c, N, s, cmd.p, cmd.angle || 0);
      if (x.stops) lay_line(c, N, x);
      grow(c, N);
      c.tell(
        'project',
        `The ground for ${the(A)} is staked out at ${pl.name}. ${A.hidden ? 'Nobody must hear of it.' : 'Every king will hear of it.'}`,
        s,
        'good',
      );
      if (!now && !A.hidden) power_event(c, { kind: 'project_start', by: 'you', place: pl.id, x: { id: A.id } });
    },
  };
}
const blank = (c, A, place, past, more) => ({
  ...{
    id: A.id,
    step: 0,
    p: 0,
    done: false,
    place,
    spots: [],
    got: {},
    more: 0,
    road: {},
    raids: {},
    paused: false,
    hurry: false,
    until: 0,
    slow: 1,
  },
  ...{ trouble: '', ask: 0, way: '', lost: '', wait: '', t0: c.t, past },
  ...more,
});
// The line is a rail of its own in c.ways that grows with the project. ways.js lays its tiles; project: 1 = its own crew stays away.
function lay_line(c, P, x) {
  const pts = [];
  for (let i = 0; i < x.stops.length; i++) {
    const q = c.places.get(x.stops[i]).p;
    pts.push({ x: Math.round(q.x), y: Math.round(q.y) });
  }
  const w = {
    ...{ id: c.next++, kind: 'rail', a: x.stops[0], b: x.stops.at(-1), pts, len: Math.round(x.len), p: 0, hp: 1, owner: 'you', lv: 1, gaps: [], up: null, project: 1 },
  };
  (c.ways ||= []).push(w);
  Object.assign(P, { stops: x.stops, ways: [w.id], p2: pts.at(-1), place: x.stops[0] });
}
export const PROJECTS_ops = {
  weight: { project: 2 },
  project(c, cmd, by) {
    if (!c.full || !c.projects) return no('Nobody knows that order.');
    if (cmd.what === 'start') return start(c, cmd, by);
    const P = c.projects[by],
      A = P && PROJECT[P.id];
    if (by !== 'you') return no('Kings do it their own way.');
    if (!P || P.done) return no('You have no huge project under way.');
    switch (cmd.what) {
      case 'rest':
        return P.paused
          ? no('They are already resting.')
          : { ok: true, cost: {}, act: () => Object.assign(P, { paused: true, wait: 'You told them to rest' }) && undefined };
      case 'go':
        if (P.paused) return { ok: true, cost: {}, act: () => Object.assign(P, { paused: false, wait: '' }) && undefined };
        return P.hurry ? { ok: true, cost: {}, why: 'At the usual pace again.', act: () => void (P.hurry = false) } : no('They are at work.');
      case 'hurry':
        return P.hurry
          ? no('They are already hurrying.')
          : {
              ok: true,
              cost: {},
              why: `A quarter quicker, for ${Math.round((HURRY.gold * A.whole.gold) / STEPS)} gold more in each step.`,
              act: () => void Object.assign(P, { hurry: true, paused: false }),
            };
      case 'site': {
        const N = next_sites(c, P),
          x = N?.list.find((y) => y.place === cmd.place && y.part === (cmd.part || ''));
        if (!N) return no('There is nothing to choose now.');
        if (!x) return no(N.need || 'It cannot stand there.');
        return { ok: true, cost: {}, why: `${x.step || 'The next part'} goes to ${x.name}.`, act: () => void (P.next = { at: N.at, place: x.place, ...(x.part && { part: x.part }) }) };
      }
      case 'pace':
        if (!Object.hasOwn(PACE, cmd.to || '')) return no('There is no such pace.');
        return pace_of(P) === PACE[cmd.to]
          ? no('They do it like that already.')
          : { ok: true, cost: {}, why: PACE[cmd.to].line, act: () => void (P.pace = cmd.to) };
      case 'pick': {
        const w = ways_of(c, A).find((x) => x.id === cmd.way),
          pl = main(c, P);
        if (P.trouble !== 'open') return no('Nobody has asked you anything.');
        if (!w) return no('There is no such answer.');
        const price = w.price || {},
          keys = Object.fromEntries(Object.entries(price).filter(([k]) => !basic.has(k))),
          gold = Object.fromEntries(Object.entries(price).filter(([k]) => basic.has(k))),
          out = c._pay(pl, gold),
          r = need_key(c, keys);
        if (out) return out;
        if (!r.ok) return no(r.why);
        return { ok: true, cost: price, why: way_text(A, w), act: () => void answer(c, P, A, w) };
      }
      case 'stop': {
        const pl = main(c, P);
        if (pl.siege) return no('Not while enemies are at the gate.');
        return {
          ok: true,
          cost: {},
          why: 'What stands is taken down, and half of the goods come back.',
          act: () => {
            for (const s of P.spots) if (c.places.get(s.place).owner === 'you') drop_piece(c, s);
            if (P.ways) c.ways = c.ways.filter((w) => !P.ways.includes(w.id));
            for (const id in P.road) put_keys(c, 'you', P.road[id].keys);
            give(c, seat_of(c, 'you') || pl, P.got, 0.5);
            const last = P.past?.at(-1); // the one of the age before stands on
            if (last)
              c.projects.you = {
                ...blank(c, PROJECT[last.id], last.place, P.past.slice(0, -1), last),
                step: STEPS - 1,
                p: 1,
                done: true,
                done_t: last.t,
              };
            else delete c.projects.you;
          },
        };
      }
    }
    return no('What should they do?');
  },
};

// ---------------------------------------------------------------- for the pages
export function project_view(c, owner = 'you') {
  const n = c.age_of(owner),
    A = PROJECT[AGE[n - 1].project.id],
    P = c.projects?.[owner]?.id === A.id ? c.projects[owner] : null;
  if (owner !== 'you' && !project_known(c, owner)) return null;
  if (!P)
    return {
      id: A.id,
      name: A.name,
      on: false,
      at: A.at[0].toUpperCase() + A.at.slice(1) + '.',
      steps: A.steps,
      whole: A.whole,
      share: 0,
      step: 0,
      p: 0,
      can: owner === 'you' ? c.preview({ do: 'project', what: 'start' }) : null,
    };
  const each = P.king ? KING : STEP * (P.hurry ? HURRY.time : 1) * (c.ship?.rule ? 0.5 : 1);
  return {
    ...{
      id: A.id,
      name: A.name,
      on: true,
      done: !!P.done,
      steps: A.steps,
      step: P.step,
      p: P.p,
      share: total(P) / STEPS,
      step_name: P.king ? A.steps[P.step] : step_name(P, A),
    },
    ...{
      place: P.place,
      spots: P.spots,
      wait: P.wait || '',
      paused: !!P.paused,
      hurry: !!P.hurry,
      trouble: P.trouble === 'open' ? P.ask : 0,
      whole: A.whole,
    },
    pace: PACE[P.pace] ? P.pace : 'normal',
    keep: owner === 'you' ? project_keep(c, P) : {},
    next: owner === 'you' ? next_sites(c, P) : null,
    left: P.done ? 0 : Math.round((STEPS - total(P)) * each),
    rows: P.king
      ? []
      : Object.keys(A.whole).map((k) => ({
          key: k,
          name: basic.has(k) ? k : name_of(k),
          need: Math.round(A.whole[k] + (k === 'gold' ? P.more : 0)),
          have: Math.floor(P.got[k] || 0),
          road: Math.round(on_road(P, k)),
        })),
  };
}

function bot_hubs(c, id) {
  // a net wants a school of its kind in so many cities, spread over regions: they are built one after the other
  const W = PROJECT[id].where;
  if (PROJECT[id].kind === 'network') {
    const k = Object.keys(LEARNS).find((b) => LEARNS[b] >= W.learn && Defs.HOUSE[b]?.age === c.age_of('you')),
      T = own(c).filter((q) => q.kind !== 'site' && !q.siege && tier_of(q) >= W.tier),
      coming = (q) => learns(c, q, W.learn) || [...c.land.pieces.values()].some((x) => x.sub === k && !x.dead && Math.hypot(x.p.x - q.p.x, x.p.y - q.p.y) < 80),
      have = T.filter(coming),
      seen = new Set(have.map((q) => q.region));
    if (k && (have.length < W.hubs || seen.size < W.regions))
      for (const pl of T.filter((q) => !coming(q)).sort((a, b) => seen.has(a.region) - seen.has(b.region) || by_people(a, b))) {
        if (have.length >= W.hubs && seen.has(pl.region)) continue;
        const p = c.spot(pl, k, { outer: 60, tries: 160 }),
          cmd = p && { do: 'build', place: pl.id, cmd: { do: 'house', kind: k, p, angle: 0 } };
        if (cmd && c.preview(cmd).ok) return c.do(cmd);
      }
    // full cities have no ground for a science park: a block of the market makes room for one of learning, until there are four
    if (k && (have.length < W.hubs || seen.size < W.regions)) {
      const all = (q, kind) => (c.districts || []).filter((d) => d.place === q.id && d.kind === kind),
        n = (q) => all(q, 'learning').reduce((m, d) => m + d.blocks.length, 0),
        full = (q) => (c.districts || []).reduce((m, d) => m + (d.place === q.id ? d.blocks.length : 0), 0) > block_limit(q); // it lost people: what is pulled down there is not built again
      if (T.some((q) => !learns(c, q, W.learn) && n(q) >= 4)) return; // they are being built
      for (const pl of T.filter((q) => !coming(q) && !full(q) && all(q, 'market').length).sort(
        (a, b) => seen.has(a.region) - seen.has(b.region) || n(b) - n(a) || by_people(a, b),
      )) {
        if (have.length >= W.hubs && seen.has(pl.region)) continue;
        const D = all(pl, 'market')[0],
          b = D.blocks.at(-1),
          r = c.do({ do: 'district', id: D.id, clear: [b] });
        if (r.ok) return c.do({ do: 'district', place: pl.id, kind: 'learning', blocks: [b] });
      }
    }
  }
}
// ---------------------------------------------------------------- a test player: the project as soon as it can begin, one great work of his age beside it
export function bot_projects(c, style = 'steady') {
  if (!c.full || style === 'idle') return;
  const P = c.projects.you,
    id = AGE[c.age_of('you') - 1].project.id,
    S = c.vault.store;
  if (!P || P.id !== id || P.lost) {
    if (c.preview({ do: 'project', what: 'start' }).ok) {
      const r = c.do({ do: 'project', what: 'start' });
      c.do({ do: 'project', what: 'pace', to: 'all' });
      return r;
    }
    const hub = bot_hubs(c, id);
    if (hub) return hub;
  } else if (!P.done) {
    // one city is enough to begin the net: the others are built while it goes on, or it stands still for the whole age
    const hub = bot_hubs(c, id);
    if (hub) return hub;
    if (P.trouble === 'open') {
      const L = ways_of(c, PROJECT[id])
        .sort((a, b) => dare(a) - dare(b))
        .map((w) => ({ do: 'project', what: 'pick', way: w.id }));
      if (style === 'gambler' || style === 'raider') L.reverse();
      const x = L.find((cmd) => c.preview(cmd).ok);
      if (x) return c.do(x);
    }
    // a key good is missing: the simple works that make it, two at most
    const miss = P.wait.startsWith('They wait for') && lacks(P, PROJECT[id]),
      poor = miss && (KEYS[miss]?.poor || Object.keys(MAKERS).find((b) => Defs.HOUSE[b] && MAKERS[b].out?.[miss]));
    if (poor)
      for (const pl of own(c)) {
        if (pl.kind === 'site' || pl.kind === 'village' || pl.siege) continue;
        const p = (stands(c, pl).n[poor] || 0) < 2 && c.spot(pl, poor, { outer: 60, tries: 160 }),
          cmd = p && { do: 'build', place: pl.id, cmd: { do: 'house', kind: poor, p, angle: 0 } };
        if (cmd && c.preview(cmd).ok) return c.do(cmd);
      }
    // plain goods can be bought for gold
    const W = PROJECT[id].whole,
      lack = ['iron', 'stone'].find((g) => S[g] < W[g] / 10);
    if (lack && S.gold > W.gold * 0.3 && c.do({ do: 'trade', place: seat_of(c, 'you')?.id, good: lack, n: Math.ceil(W[lack] / 10) }).ok) return;
    const rich = S.gold > W.gold * 0.5;
    if (rich && !P.hurry && style !== 'turtle') return c.do({ do: 'project', what: 'hurry' });
    if (!rich && P.hurry && S.gold < PROJECT[id].whole.gold * 0.1) return c.do({ do: 'project', what: 'go' });
  }
  if (style === 'turtle' || building(c) || (c._no_work || 0) > c.t) return;
  const pl = seat_of(c, 'you');
  if (!pl) return;
  for (const k of works_for(c)) {
    const X = WONDERS[k];
    if (!X.age || c.wonders.some((W) => W.kind === k) || Object.keys(X.cost).some((g) => S[g] < X.cost[g] * 3)) continue;
    if (wonder_limits(c, pl, { do: 'house', kind: k })) continue;
    const p = c.spot(pl, k, { outer: 60, tries: 160 });
    if (p && c.preview({ do: 'build', place: pl.id, cmd: { do: 'house', kind: k, p, angle: 0 } }).ok)
      return c.do({ do: 'build', place: pl.id, cmd: { do: 'house', kind: k, p, angle: 0 } });
  }
  c._no_work = c.t + 900; // only this player's own patience, no state of the game
}
