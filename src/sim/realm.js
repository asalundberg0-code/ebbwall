// One treasury for all you hold. Every place of yours that is not surrounded points at the same stores: pl.store === c.vault.store, pl.larder === c.vault.larder.
// A surrounded place is cut off with its share, and gives back what is left when the road is open again.
// What villages and camps make by themselves lies in pl.yard until a cart brings it in (campaign.js _auto_carts), so roads stay worth guarding.
import { Defs } from './defs.js';
import { count, store0, GOODS } from './city.js';
import { LARDER, EAT } from './food.js';

const R = Defs.REALM, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const VILLAGE = R.village.people;                            // so many live off the village itself, as they always did
export const joined = (c, pl) => !!c.vault && pl.store === c.vault.store;
export const linked = c => c._list().filter(q => joined(c, q));
export const extras = pl => pl.kind === 'village' ? Math.max(0, pl.people - VILLAGE) : pl.people;       // whom the city's rules feed, tax and put to work
export const mouths = (pl, men = count(pl.garrison)) => pl.kind === 'site' ? 0 : men + (pl.kind === 'village' && !pl.siege ? extras(pl) : pl.people);
const weight = pl => (pl.people + count(pl.garrison)) * (pl.kind === 'village' ? 0.5 : pl.kind === 'site' ? 0.25 : 1) + 0.01;
const sum = L => { let n = 0; for (const k of EAT) n += L[k]; return n; };
const empty = () => Object.fromEntries(LARDER.map(k => [k, 0]));

function join(c, pl) {
  const V = c.vault, S = pl.store, L = pl.larder;
  for (const k of GOODS) if (k !== 'food') V.store[k] += Math.max(0, S[k] || 0);
  if (L) for (const k of LARDER) V.larder[k] += L[k] || 0; else V.larder.plain += Math.max(0, S.food || 0);
  V.store.food = sum(V.larder);
  pl.store = V.store;
  if (pl.kind === 'site') delete pl.larder; else { pl.larder = V.larder; pl.ate ||= {}; pl.halt ||= {}; pl.planted ||= {}; pl.rations ??= 1; }
  if (pl.kind === 'village' || pl.kind === 'site') pl.yard ||= store0();
}
function cut(c, pl) {
  const V = c.vault, all = linked(c).reduce((n, q) => n + weight(q), 0), part = Math.min(1, weight(pl) / all) * (pl.id === 'home' ? 1 : R.keeps), S = store0(), L = empty();
  let food = part;
  if (pl.id !== 'home' && V.store.food > 0) food = Math.min(part, R.reserve * Math.max(4, mouths({ ...pl, siege: true })) / V.store.food);
  for (const k of GOODS) if (k !== 'food') { S[k] = V.store[k] * part; V.store[k] -= S[k]; }
  for (const k of LARDER) { L[k] = V.larder[k] * food; V.larder[k] -= L[k]; }
  V.store.food = sum(V.larder); S.food = sum(L);
  pl.store = S; pl.others = null;
  if (pl.owner === 'you' && pl.kind !== 'site') pl.larder = L; else delete pl.larder;
}
// Puts every place on the right side of the door. Cheap: called in every step and after every order.
export function link(c) {
  const V = c.vault ||= { store: store0(), larder: empty() };
  for (const pl of c._list()) {
    const mine = pl.owner === 'you', at = pl.store === V.store;
    if (mine && !pl.siege && !at) join(c, pl); else if (at && (!mine || pl.siege)) cut(c, pl);
  }
  if (c._rim_at !== c.land.plan_rev) { c._rim_at = c.land.plan_rev; rims(c); }
}
// A save holds the same stores many times: after loading they are one again.
export function relink(c) {
  const V = c.vault; if (V) for (const pl of c.places.values()) if (pl.owner === 'you' && !pl.siege) { pl.store = V.store; if (pl.kind !== 'site') pl.larder = V.larder; }
  for (const pl of c.places.values()) if (pl.kind === 'village') pl.old ||= olds(c, pl);
  link(c);
}
// Armies halt outside the walls of a village or a camp, wherever these stand.
const RIM = { village: 13, site: 8 };
function rims(c) {
  const far = new Map();
  for (const q of c.land.pieces.values()) if (!q.dead && (q.kind === 'wall' || q.kind === 'tower' || q.kind === 'gate')) { const pl = c.places.get(q.place); if (pl && RIM[pl.kind]) for (const p of [q.a, q.b, q.p]) if (p) far.set(pl.id, Math.max(far.get(pl.id) || 0, dist(p, pl.p) + 3)); }
  for (const pl of c.places.values()) if (RIM[pl.kind]) pl.rim = Math.max(RIM[pl.kind], Math.ceil(far.get(pl.id) || 0));
}

// What the other places add to a sum about this one: room, mouths, food a day, people. Kept in the place, so that "what if" sums know it too.
export function share_out(c, pl) {
  const o = { food: 0, goods: 0, net: 0, eat: 0, people: 0, mouths: 0 };
  if (joined(c, pl)) for (const q of c._list()) if (q !== pl && q.own && joined(c, q)) for (const k in o) o[k] += q.own[k] || 0;
  pl.others = o;
}
export const part_of = pl => { const o = pl.others, m = mouths(pl); return o?.mouths > 0 ? m / Math.max(0.01, m + o.mouths) : 1; };      // its part of what goes bad in the common stores
export function totals(c) {          // for the screens: a day of all your places together
  const flow = store0(); let people = 0, men = 0;
  for (const q of c._list()) if (q.owner === 'you') { people += q.people; men += count(q.garrison); if (joined(c, q)) for (const k of GOODS) flow[k] += q.flow?.[k] || 0; }
  for (const a of c.armies.values()) if (a.owner === 'you') men += count(a.units);
  return { store: c.vault.store, larder: c.vault.larder, flow, people: Math.floor(people), men };
}

// ---------------------------------------------------------------- building in villages and camps
export function olds(c, pl) { const n = {}; for (const q of c.land.pieces.values()) if (q.place === pl.id && q.kind === 'house') n[q.sub] = (n[q.sub] || 0) + 1; return n; }
export function built(c, pl) { let n = 0; for (const q of c.land.pieces.values()) if (q.place === pl.id && q.kind === 'house') n++; for (const k in pl.old || {}) n -= pl.old[k]; return Math.max(0, n); }
export const room_for = pl => pl.kind === 'village' ? R.village.buildings : pl.kind === 'site' ? R.site.buildings : 0;       // 0 = as many as the land holds
export const may_stand = (pl, kind) => pl.kind === 'village' ? !R.village.not.includes(kind) : pl.kind === 'site' ? R.site.only.includes(kind) : true;
// '' = go on, else why not
export function limits(c, pl, x) {
  const site = pl.kind === 'site';
  if (!site && pl.kind !== 'village') return '';
  if (x.do === 'keep') return site ? 'A camp has no keep. Its barracks is its heart.' : 'A village has a hall, and no keep.';
  if (x.do === 'house') {
    if (!may_stand(pl, x.kind)) return site ? 'At a camp you can build a barracks, a watchtower, a well and a storehouse.' : 'Only a city or a castle can have one of these.';
    if (built(c, pl) >= room_for(pl)) return `${pl.name} is full: ${site ? 'a camp' : 'a village'} has room for ${room_for(pl)} buildings of yours.`;
  }
  if (site && !c.land.keep(pl.id) && !(x.do === 'house' && x.kind === 'barracks')) return 'Build a barracks first. It is the heart of a guarded camp.';
  return '';
}
// The village as it was, and what came later: [old, new], each like stands() gives it.
export function halves(pl, s) {
  const old = { ...s, n: {}, good: {}, work: {} }, more = { ...s, n: {}, good: {}, work: {} };
  for (const k in s.n) { const n = s.n[k], a = Math.min(n, pl.old?.[k] || 0), m = n ? a / n : 0; for (const [o, v, f] of [[old, a, m], [more, n - a, 1 - m]]) if (v > 0) { o.n[k] = v; o.good[k] = (s.good[k] || 0) * f; o.work[k] = (s.work[k] || 0) * f; } }
  return [old, more];
}
// 0..1: how much there is to take in a village of yours. The lords look at this.
export const riches = (c, q) => q.owner === 'you' && q.kind === 'village' ? Math.min(1, extras(q) / 70 + built(c, q) / 24) : 0;
