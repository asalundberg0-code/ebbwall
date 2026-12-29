// The hidden map: what you have seen of the land, what is in sight now, scouts who go and look (docs/full/play.md 9.3).
//   fog_at(c, p)            0 never seen, 1 known, 2 in sight now. The 2 is only for pictures: it is worked out in turns and not saved. Rules ask sees()
//   sees(c, owner, p)       is p in sight of his places, armies, carts, or of his ally's. The same for you and for kings
//   known_place(c, id)      may its name be shown to you? Kings have lived here for ever and know where every place lies
//   flag_of(c, id)          { owner, sure }: whose banner you saw there last; sure = it is in sight now
//   reveal(c, p, r, how)    opens the land round p; p may also be the id of a region. how: who found it, words for the news (false = say nothing)
//   fog_rev(c)              another number whenever the picture has changed
//   fog_map(c)              { w, h, size, at }: at[y * w + x] = 0, 1, 2 for each cell. Only to read
//   rumours(c)              [{ id, p, text }] about lands nobody of yours has seen, for the paper of the map
//   veil(c, o)              news.js asks for each line: takes the names of unknown places out. false = you cannot know of it at all
//   veil_text(c, text)      the same for any other words
//   order explore { p, army | scout: place }: goes there and to two dark corners nearby. A scout comes home, an army waits. Without either somebody near is sent.
//     An explorer's a.order = { do: 'explore', p, pts, i, home }
// c.known = { w, h, s, at, flag, lands }: s run lengths of dark and known cells in turn, at = whose eyes are next, flag = {place: owner seen last}, lands = regions entered
// On the old valley, which has no regions, everything is known.
import { on_slot, power_event } from './slots.js';
import { rel, allies } from './power/relations.js';
import { wonder_of } from './wonders.js';
import { ERA } from './eras.js';
import { count } from './city.js';
import { waits } from './roads.js';
import { REGIONS } from './lands.js';
import { KEYS } from './goods_table.js';
import { goods_known } from './goods.js';
import { price as best_price } from './research.js';
import { add_news, set_veil } from './news.js';

export const FOG = 16; // tiles a cell
const EYES = 40, // so many eyes a step, the others next time
  SIGHT = { cart: 20, spy: 60, tower: 120, plane: [0, 0, 60, 110, 110, 110, 110] }, // tiles
  OPEN_SEA = -24, // so far from the shore the sea of your own region is dark too
  FIND = 14, // so near an army has to come to one of the hidden things
  OUT = 3, // scouts of this kind on their way at once
  LEFT = 4; // men who stay behind when one is sent off

// Each land: what traders say while it is dark, and the line when the first of yours comes there
const LANDS = {
  horse: ['Traders speak of grass without end, and of more horses than people.', 'Grass to the edge of the sky, and hoofprints everywhere.'],
  stone: ['Traders speak of steps cut into mountains, and of bells above the clouds.', 'The road climbs, and somewhere above you a bell rings.'],
  sea: ['Traders speak of a coast with more boats than houses.', 'The wind smells of salt and tar.'],
  fen: ['Traders speak of a forest that stands in water, and of lights at night.', 'The ground is soft, and something watches from the reeds.'],
  ember: ['Traders speak of red hills, and of workshops that never sleep.', 'Smoke stands over red hills.'],
  star: ['Traders speak of a white city in the sand where they count the stars.', 'The green ends here. Sand runs over the road.'],
  crown: ['Traders speak of golden fields, and of a crown that everybody wants.', 'Wide golden fields, and a good road between them.'],
  frost: ['Traders speak of long nights, and of ships frozen into the sea.', 'The breath of your men turns white.'],
};
const GOOD = { food: 'good soil', wood: 'old woods', stone: 'good stone', iron: 'iron in the ground', gold: 'gold in the ground' };

add_news({ found: { w: 1, cat: 'mine', grp: 'found' }, land: { w: 1, cat: 'mine' } });

const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why }),
  esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------------------------------------------------------------- the cells
// c._fog = { w, h, all, on: known, seen: when an eye was on it last, map: 0 1 2, rev, places: cell -> ids }. All of it comes from c.known, the land and where eyes are
function cells(c) {
  let F = c._fog;
  if (F && F.land === c.land) return F;
  const L = c.land,
    w = Math.ceil(L.N / FOG),
    K = c.known;
  F = c._fog = { land: L, w, h: w, all: !L.region, on: new Uint8Array(w * w), seen: new Float64Array(w * w).fill(-1e9), map: new Uint8Array(w * w) };
  F.rev = 1;
  F.places = new Map();
  for (const pl of c._list()) {
    const i = cell(F, pl.p);
    if (!F.places.has(i)) F.places.set(i, []);
    F.places.get(i).push(pl.id);
  }
  if (F.all) {
    F.on.fill(1);
    F.map.fill(2);
    return F;
  }
  if (K.s && K.w === w) {
    let i = 0,
      v = 0;
    for (const n of K.s.split('.')) {
      const m = parseInt(n, 36);
      if (v) F.on.fill(1, i, i + m);
      i += m;
      v = 1 - v;
    }
  } else home_land(c, F, c.me); // the beginning: your own region, and nothing else
  const known = F.on.slice();
  for (const e of my_eyes(c)) mark(F, e, c.t);
  F.on.set(known); // only fog_see opens land: a loaded game must not be ahead of one that was never closed
  paint(c, F);
  return F;
}
// The first write into the save. Not in cells(): that one runs for the page too, and looking changes nothing.
function begin(c, F) {
  const K = c.known;
  if (F.all || K.s) return;
  for (const pl of c._list()) if (F.on[cell(F, pl.p)]) K.flag[pl.id] = pl.owner;
  K.lands[c.me] = 1;
  keep(c, F);
}
function keep(c, F) {
  c.known.w = F.w;
  c.known.h = F.h;
  c.known.s = pack(F.on);
}
const cell = (F, p) => {
  const H = F.land.N / 2,
    x = Math.floor((p.x + H) / FOG),
    y = Math.floor((p.y + H) / FOG);
  return x < 0 || y < 0 || x >= F.w || y >= F.h ? -1 : y * F.w + x;
};
const middle = (F, i) => V(((i % F.w) + 0.5) * FOG - F.land.N / 2, (Math.floor(i / F.w) + 0.5) * FOG - F.land.N / 2);

function pack(on) {
  const out = [];
  let v = 0,
    n = 0;
  for (let i = 0; i < on.length; i++) {
    if (on[i] !== v) {
      out.push(n.toString(36));
      v = on[i];
      n = 0;
    }
    n++;
  }
  out.push(n.toString(36));
  return out.join('.');
}
// The cells of a region: most of its ground, and wherever a place of it lies. Returns those that were dark.
function home_land(c, F, id) {
  const L = c.land,
    seat = [...L.places.values()].find((q) => q.region === id),
    out = [];
  if (!seat) return out;
  const r = L.region[L.tile(seat.p)]; // the regions of the land are numbers
  const open = (i) => {
    if (i < 0 || F.on[i]) return;
    F.on[i] = 1;
    out.push(i);
  };
  for (let i = 0; i < F.on.length; i++) {
    if (F.on[i]) continue;
    const x0 = (i % F.w) * FOG,
      y0 = Math.floor(i / F.w) * FOG;
    let n = 0;
    for (let y = y0 + 2; y < y0 + FOG; y += 4)
      for (let x = x0 + 2; x < x0 + FOG; x += 4) if (x < L.N && y < L.N && L.region[y * L.N + x] === r && L.coast[y * L.N + x] > OPEN_SEA) n++;
    if (n >= 8) open(i);
  }
  for (const pl of c._list())
    if (pl.region === id)
      for (const [x, y] of [
        [0, 0],
        [12, 0],
        [-12, 0],
        [0, 12],
        [0, -12],
      ])
        open(cell(F, V(pl.p.x + x, pl.p.y + y)));
  return out;
}

// ---------------------------------------------------------------- eyes: [where, how far, who]
const has_eye_up = (c, owner) => (c.air?.sats || []).some((s) => s.owner === owner && s.kind === 'eye');
function eyes_of(c, owner) {
  const L = c.eyes(owner).map(([p, r]) => [p, r, '']);
  for (const k of c.carts.values()) if (k.owner === owner) L.push([k.p, SIGHT.cart, 'cart']);
  for (const pl of c._list()) if (pl.owner === owner && pl.air?.eye > 0) L.push([pl.p, SIGHT.plane[c.age_of(owner) - 1], 'plane']);
  if (owner === 'you') {
    const W = wonder_of(c, 'tower'),
      at = W && (W.p || c.places.get(W.place)?.p);
    if (at) L.push([at, SIGHT.tower, 'tower']);
    for (const a of c.spies?.agents || []) {
      const pl = a.of === 'you' && a.place && c.places.get(a.place);
      if (pl) L.push([pl.p, SIGHT.spy, 'spy']);
    }
  }
  return L;
}
const friends = (c, owner) => (c.full ? allies(c, owner).filter((o) => o !== owner && (rel(c, owner, o).pact.ally || 0) > c.t) : []);
function all_eyes(c, owner) {
  const L = eyes_of(c, owner);
  for (const o of friends(c, owner)) for (const e of eyes_of(c, o)) L.push([e[0], e[1], 'ally']);
  return L;
}
const LAND_FIGHT = 60; // a battlefield with its castle: no cloud lies over men of yours who fight
const SEA_FIGHT = 62; // half as wide as the water a sea fight needs: all of it is in sight for who fights there
const my_eyes = (c) => {
  const L = all_eyes(c, 'you');
  for (const f of c.fights) if (f.kind !== 'sea' && f.owner?.includes('you')) L.push([f.p, LAND_FIGHT, '']);
  for (const f of c.fights) if (f.kind === 'sea' && f.a.flat().some((id) => c.armies.get(id)?.owner === 'you')) L.push([f.p, SEA_FIGHT, '']);
  return L;
};

export function sees(c, owner, p) {
  if (!p || !c.eyes || has_eye_up(c, owner)) return !!p;
  // within one step the answer is worked out once for each owner; between steps (orders, the page) anew, or a loaded game would hear another one
  let L;
  if (c._in_step) {
    if (c._sees?.n !== c.n) c._sees = { n: c.n, by: new Map() };
    L = c._sees.by.get(owner);
    if (!L) c._sees.by.set(owner, (L = all_eyes(c, owner)));
  } else L = all_eyes(c, owner);
  return L.some(([q, r]) => dist(q, p) < r);
}

// Every cell the circle touches, so that what is in sight never stands in the dark. Returns those that were dark.
function mark(F, [p, r], t, out = null) {
  const H = F.land.N / 2,
    X = p.x + H,
    Y = p.y + H,
    x1 = Math.min(F.w - 1, Math.floor((X + r) / FOG)),
    y1 = Math.min(F.h - 1, Math.floor((Y + r) / FOG));
  for (let y = Math.max(0, Math.floor((Y - r) / FOG)); y <= y1; y++)
    for (let x = Math.max(0, Math.floor((X - r) / FOG)); x <= x1; x++) {
      const dx = Math.max(x * FOG - X, 0, X - (x + 1) * FOG),
        dy = Math.max(y * FOG - Y, 0, Y - (y + 1) * FOG);
      if (dx * dx + dy * dy >= r * r) continue;
      const i = y * F.w + x;
      F.seen[i] = t;
      if (F.on[i]) continue;
      F.on[i] = 1;
      out?.push(i);
    }
  return out;
}
// the picture: another number when something in it has changed
function paint(c, F, turns = 1) {
  let same = true;
  for (let i = 0; i < F.map.length; i++) {
    const v = F.on[i] ? (c.t - F.seen[i] < turns + 0.5 ? 2 : 1) : 0;
    if (v !== F.map[i]) {
      F.map[i] = v;
      same = false;
    }
  }
  if (!same) F.rev++;
}

// ---------------------------------------------------------------- once a second
export function fog_see(c) {
  const F = cells(c);
  tours(c);
  if (F.all) return;
  begin(c, F);
  const K = c.known;
  for (const o of friends(c, 'you'))
    if (!K.lands['ally_' + o]) {
      K.lands['ally_' + o] = 1; // he shows you his maps
      opened(c, F, home_land(c, F, o), 'ally');
    }
  if (has_eye_up(c, 'you') && F.on.includes(0)) {
    const L = [];
    for (let i = 0; i < F.on.length; i++) if (!F.on[i]) L.push((F.on[i] = 1) && i);
    opened(c, F, L, 'sat');
  }
  const L = my_eyes(c),
    n = Math.min(EYES, L.length),
    P = c._list();
  let at = K.at < L.length ? K.at : 0;
  F.looked = n; // for the test
  for (let k = 0; k < n; k++, at = (at + 1) % L.length) {
    const e = L[at],
      dark = mark(F, e, c.t, []);
    if (dark.length) opened(c, F, dark, e[2]);
    for (const pl of P) if (dist(pl.p, e[0]) < e[1]) K.flag[pl.id] = pl.owner;
  }
  K.at = L.length > EYES ? at : 0;
  paint(c, F, Math.ceil(L.length / EYES));
  for (const a of c.armies.values()) {
    if (a.owner !== 'you') {
      if (a.seen && F.on[cell(F, a.p)]) met(c, a.owner);
      continue;
    }
    for (const f of c.land.finds || []) if (!c.finds[f.id] && dist(f, a.p) < FIND) found(c, f, a);
  }
}
on_slot('fog_see', fog_see);

function met(c, id) {
  if (c.lords.get(id)?.alive && !rel(c, 'you', id).met) power_event(c, { kind: 'met', by: 'you', to: id });
}
const WHO = {
  cart: 'Your carters',
  ally: 'Your friends',
  spy: 'Your spy',
  plane: 'Your airmen',
  tower: 'The watch on the great tower',
  sat: 'The eye in the sky',
  '': 'Your people',
};
const what_is = (c, pl) => {
  const q = c.land.places.get(pl.id) || pl;
  if (q.capital) return `the capital of ${c.lords.has(pl.owner) ? c.who(pl.owner) : 'a kingdom'}`;
  if (q.free) return 'a free city';
  return { castle: 'a castle', village: 'a village', ruin: 'an old ruin' }[pl.kind] || GOOD[q.good] || 'open ground';
};
const region_name = (id) => REGIONS[id]?.name || 'a far land';

// Dark cells that have just been opened: what lies there gets its name, a new land its line, a king is met.
function opened(c, F, dark, how) {
  if (!dark.length) return;
  F.names = null;
  F.rev++;
  keep(c, F);
  const K = c.known,
    fresh = [],
    kings = new Set();
  for (const i of dark)
    for (const id of F.places.get(i) || []) {
      const pl = c.places.get(id);
      K.flag[id] = pl.owner;
      fresh.push(pl);
      if (pl.owner && pl.owner !== 'you') kings.add(pl.owner);
    }
  const who = WHO[how] || how || WHO[''],
    many = ['cart', 'ally', 'plane', ''].includes(how || '');
  for (const pl of fresh)
    if (pl.region && !K.lands[pl.region]) {
      K.lands[pl.region] = 1;
      if (how !== false) c.tell('land', `A new land: ${region_name(pl.region)}. ${LANDS[pl.region]?.[1] || ''}`.trim(), pl.p, 'good');
    }
  if (fresh.length && how !== false) {
    const L = fresh.slice(0, 3).map((pl) => `${pl.name} (${what_is(c, pl)})`);
    if (fresh.length > 3) L.push(`${fresh.length - 3} more`);
    c.tell(
      'found',
      `${who} ${many ? 'have' : 'has'} found ${L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L.at(-1)}` : L[0]}.`,
      fresh[0].p,
      'good',
    );
  }
  for (const pl of fresh) power_event(c, { kind: 'found', by: 'you', place: pl.id, x: 'place' });
  for (const id of kings) met(c, id);
  if (fresh.length && c.play?.beat) c.play.beat.seen = c.t;
}

// ---------------------------------------------------------------- questions
export function fog_at(c, p) {
  if (!c.full) return 2;
  const F = cells(c),
    i = cell(F, p);
  return i < 0 ? (F.all ? 2 : 0) : F.map[i];
}
export function known_place(c, id, owner = 'you') {
  if (!c.full || owner !== 'you') return true;
  const pl = c.places.get(id);
  if (!pl) return false;
  if (pl.owner === 'you') return true;
  const F = cells(c);
  return F.all || !!F.on[cell(F, pl.p)];
}
export function flag_of(c, id) {
  const pl = c.places.get(id);
  if (!pl) return { owner: '', sure: false };
  const sure = !c.full || pl.owner === 'you' || fog_at(c, pl.p) === 2;
  return { owner: sure ? pl.owner : (c.known.flag[id] ?? pl.owner), sure };
}
export const fog_rev = (c) => (c.full ? cells(c).rev : 0);
export function fog_map(c) {
  const F = cells(c);
  return { w: F.w, h: F.h, size: FOG, at: F.map, all: F.all };
}
export function reveal(c, p, r = 24, how = '') {
  if (!c.full || !p) return 0;
  const F = cells(c);
  if (F.all) return 0;
  begin(c, F);
  const dark = typeof p === 'string' ? home_land(c, F, p) : [],
    was = F.seen.slice();
  if (typeof p !== 'string') mark(F, [p, r], c.t, dark);
  F.seen.set(was); // shown on a map, not in sight
  opened(c, F, dark, how);
  paint(c, F);
  return dark.length;
}
export function rumours(c) {
  if (!c.full) return [];
  const F = cells(c),
    out = [];
  if (F.all) return out;
  for (const id in LANDS) {
    if (id === c.me || c.known.lands[id]) continue;
    let x = 0,
      y = 0,
      n = 0;
    for (const pl of c.land.places.values())
      if (pl.region === id) {
        x += pl.p.x;
        y += pl.p.y;
        n++;
      }
    if (n) out.push({ id, p: V(Math.round(x / n / 50) * 50 + 0, Math.round(y / n / 50) * 50 + 0), text: c.age_of('you') < 3 ? LANDS[id][0] : LANDS[id][0].replace('Traders speak of', 'Word has come of') });
  }
  return out;
}

// ---------------------------------------------------------------- words
function hidden_names(c, F) {
  if (F.names) return F.names;
  const L = c
    ._list()
    .filter((pl) => pl.owner !== 'you' && !F.on[cell(F, pl.p)])
    .map((pl) => pl.name)
    .sort((a, b) => b.length - a.length);
  return (F.names = { any: L.length > 0, find: new RegExp(`(^|[.!?] )?(?<![\\w])(?:${L.map(esc).join('|')})(?![\\w])`, 'g') });
}
export function veil_text(c, text) {
  if (!c.full || !text || !c.land) return text;
  const F = cells(c),
    N = F.all ? null : hidden_names(c, F);
  return N?.any ? text.replace(N.find, (_, start) => (start === undefined ? 'a far place' : `${start}A far place`)) : text;
}
set_veil(veil);
const RUMOUR = new Set(['taken', 'fell', 'war', 'peace', 'age', 'wonder', 'lords', 'yield']); // of these one hears even from far away
export function veil(c, o) {
  if (!c.full || !c.land || !c.known) return true;
  const F = cells(c);
  if (F.all) return true;
  const dark = o.p && !F.on[cell(F, o.p)],
    text = veil_text(c, o.text);
  if (dark && o.w < 2) {
    if (!RUMOUR.has(o.e)) return false;
    o.w = 0;
  }
  if (dark) o.p = null;
  o.text = text;
  return true;
}

// ---------------------------------------------------------------- the hidden things: an army or a scout has to come close
const FOUND = {
  ruin(c, f) {
    const g = Math.round(60 * ERA.cost[c.age - 1]);
    seat_of(c).store.gold += g;
    return `${f} found a ruin nobody remembers, and ${g} gold under its floor.`;
  },
  hermit(c, f) {
    const R = c.research,
      n = R.now ? Math.round(best_price(c, R.now) * 0.12) : 0;
    if (R.now) R.points += n;
    return `${f} found a hermit. ${n ? 'What he told them helps your scribes along.' : 'He talked until dark and asked for nothing.'}`;
  },
  wreck(c, f) {
    const K = goods_known(c).filter((k) => KEYS[k]),
      k = K[Math.floor(c.rnd() * K.length)];
    if (k) c.vault.keys[k] = (c.vault.keys[k] || 0) + 20;
    else seat_of(c).store.iron += 30;
    return `${f} found a wreck on the shore, with ${k ? `20 loads of ${(KEYS[k].name || k).toLowerCase()}` : '30 iron'} in her belly.`;
  },
  spring(c, f) {
    for (const pl of c.mine()) if (pl.kind !== 'site') pl.mood = Math.min(100, pl.mood + 3);
    return `${f} found a hot spring. Everybody at home wants to go there.`;
  },
  old_road(c, f, a) {
    reveal(c, a.p, 70, 'The old road');
    return `${f} found an old road under the grass. Its stones show the land far ahead.`;
  },
  treasure(c, f) {
    const g = Math.round(110 * ERA.cost[c.age - 1]);
    seat_of(c).store.gold += g;
    return `${f} found a chest behind a waterfall: ${g} gold, and a crown too small for anybody.`;
  },
};
const seat_of = (c) => c.places.get(c.play?.seat || 'home');
function found(c, f, a) {
  c.finds[f.id] = { t: c.t, how: 'army' };
  const text = FOUND[f.kind]?.(c, a.name, a);
  if (!text) return;
  c.tell('land', text, V(f.x, f.y), 'good');
  power_event(c, { kind: 'found', by: 'you', n: 1, x: f.id });
  if (c.play?.beat) c.play.beat.seen = c.t;
}

// ---------------------------------------------------------------- explore
const SHUT = new Set([2, 3, 5, 9, 15, 16]); // rock, river, moat, sea, ferry, wall: numbers of G in world.js
// The nearest ground one can stand on, by widening circles, on a piece of land that some road or ferry leads to
function footing(c, p) {
  const L = c.land,
    M = L.mass,
    on = M && (L._trod ||= new Set([...L.places.values()].map((q) => M[L.tile(q.at || q.p)]))),
    lim = L.N / 2 - 6,
    m = V(Math.max(-lim, Math.min(lim, p.x)), Math.max(-lim, Math.min(lim, p.y)));
  for (let r = 0; r <= 40; r += 4)
    for (let i = 0; i < Math.max(1, r * 2); i++) {
      const a = (i / Math.max(1, r * 2)) * Math.PI * 2,
        q = V(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r);
      if (Math.abs(q.x) > lim || Math.abs(q.y) > lim) continue;
      const t = L.tile(q);
      if (!SHUT.has(L.ground[t]) && (!on || on.has(M[t]))) return q;
    }
  return null;
}
// where they go: there, and then to the two darkest sides of it
function round_trip(c, p) {
  const F = cells(c),
    dark = (q) => {
      let n = 0;
      for (let y = -24; y <= 24; y += 16) for (let x = -24; x <= 24; x += 16) if (F.on[cell(F, V(q.x + x, q.y + y))] === 0) n++;
      return n;
    },
    L = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      q = footing(c, V(p.x + Math.cos(a) * 36, p.y + Math.sin(a) * 36));
    if (q) L.push([dark(q) - dist(q, p) / 200, q]);
  }
  L.sort((a, b) => b[0] - a[0]);
  const more = L.slice(0, 1).map((x) => x[1]);
  for (const [, q] of L) if (more.length < 2 && more[0] && dist(q, more[0]) > 30) more.push(q);
  return [p, ...more];
}
const touring = (c, by) => [...c.armies.values()].filter((a) => a.owner === by && a.order?.do === 'explore' && a.order.home);
const spare = (pl) => ['scout', 'rider', 'spear', 'archer', ...Object.keys(pl.garrison).sort()].find((k) => pl.garrison[k] > 0 && k !== 'mason');
function set_off(c, a, pts, home) {
  a.follow = a.join = 0;
  a.camp = false;
  a.hold = 0;
  a.order = { do: 'explore', place: '', p: pts[0], pts, i: 0, home };
  c._walk(a, pts[0]);
}
export const FOG_ops = {
  weight: { explore: 1 },
  explore(c, cmd, by, _, a) {
    const p = cmd.p;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return no('Where to?');
    if (a) {
      const q = footing(c, p);
      if (!q) return no('Nobody can walk there. A ship may find a way.');
      return { ok: true, act: () => void set_off(c, a, round_trip(c, q), '') };
    }
    const mine = c._list().filter((q) => q.owner === by && !q.siege && (!cmd.scout || q.id === cmd.scout)),
      can = mine.filter((q) => count(q.garrison) > LEFT && spare(q)).sort((x, y) => dist(x.p, p) - dist(y.p, p)),
      pl = can.find((q) => q.garrison.scout > 0 && dist(q.p, p) < 160) || can[0];
    if (cmd.scout && !mine.length) return no('That place is not yours.');
    if (!pl) return no(`Nobody can be spared. ${LEFT} men have to stay at the walls: raise some more.`);
    if (touring(c, by).length >= OUT) return no(`${OUT} scouts are out already. Wait until one is home.`);
    const q = footing(c, p);
    if (!q) return no('Nobody can walk there. A ship may find a way.');
    const look = by === 'you' ? c.preview({ do: 'army', by, place: pl.id, units: { [spare(pl)]: 1 } }) : null;
    return {
      ok: true,
      cost: look?.ok ? look.cost : {},
      act: () => {
        const names = ['Scout', 'Second scout', 'Third scout'],
          used = new Set(touring(c, by).map((x) => x.name)),
          r = c.do({ do: 'army', by, hand: cmd.hand, place: pl.id, units: { [spare(pl)]: 1 }, name: names.find((n) => !used.has(n)) || names[0] }),
          m = r.ok && c.armies.get(r.army ?? r.id);
        if (m) set_off(c, m, round_trip(c, q), pl.id);
        return m ? { army: m.id } : {};
      },
    };
  },
};
// once a second: whoever stands at one of his points goes on to the next
function tours(c) {
  for (const a of [...c.armies.values()]) {
    const o = a.order;
    if (o?.do !== 'explore' || a.path.length || a.fight || waits(a)) continue;
    if (++o.i < o.pts.length) {
      o.p = o.pts[o.i];
      a.camp = false;
      a.blocked = 0;
      c._walk(a, o.p);
      continue;
    }
    if (o.home) {
      const to = c.places.get(o.home)?.owner === a.owner ? c.places.get(o.home) : c._list().find((q) => q.owner === a.owner && q.kind !== 'site');
      if (to && c.do({ do: 'home', by: a.owner, army: a.id, place: to.id }).ok) continue;
    }
    a.camp = true;
    a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y) };
    if (a.owner === 'you') c.tell('arrive', `${a.name} has seen the land there and waits.`, a.p);
  }
}

// ---------------------------------------------------------------- a test player: now and then somebody looks at the nearest dark ground
export function bot_fog(c, style = 'steady') {
  if (style === 'idle' || (style === 'turtle' && c.t < 3000) || c.t < 500) return null;
  const F = cells(c);
  if (F.all || touring(c, 'you').length >= (style === 'raider' || style === 'gambler' ? 2 : 1)) return null;
  const h = seat_of(c);
  if (!h || h.owner !== 'you' || count(h.garrison) < 12) return null;
  let best = null;
  for (let i = 0; i < F.on.length; i++) {
    if (F.on[i]) continue;
    const m = middle(F, i),
      d = dist(m, h.p);
    if (c.land.coast[c.land.tile(m)] < 4) continue;
    if (!best || d < best.d) best = { d, m };
  }
  return best && best.d < 420 ? c.do({ do: 'explore', p: best.m }) : null;
}
