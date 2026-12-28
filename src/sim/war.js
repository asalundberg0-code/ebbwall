// War on the land, outside a fight: ranks and names, gear, supply, orders that wait and watch, what a fight would bring, terms, prisoners,
// the report, and what the lords have learned. campaign.js calls in here at its own places; the fight itself is in field.js and quick.js.
// Holders: h is an army {units} or a place {garrison}. vet = all points of all men of a kind together, so new men water it down by themselves.
import { by, beside, reaches, has_ways } from './walls.js';
import { before } from './watch.js';
import { forge } from './upgrade.js';
import { lady } from './marches.js';
import { war_arts, has, ART } from './research.js';
import { Defs } from './defs.js';
import { count, plural, stands, take_food, beds } from './city.js';
import { power, feel_add, LORDS } from './lords.js';
import { odds, works, Q } from './quick.js';
import { sums } from './reasons.js';

const C = Defs.CITY, W = Defs.WAR, clamp = (v, a, b) => v < a ? a : v > b ? b : v, V = (x, y) => ({ x, y });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), no = why => ({ ok: false, why });
export const reach_of = c => has(c, 'train') ? ART.train.reach : REACH, bag_of = c => has(c, 'train') ? ART.train.bag : BAG;
export const REACH = 95, BAG = 6;                 // how far carts bring food to an army of yours, and how many days it carries
export const NEW = ['crossbow', 'pike', 'rider', 'scout', 'sapper'];
export const units_of = h => h.kind ? h.garrison : h.units;
export const gear0 = () => ({ weapon: 0, armour: 0 });
const he = l => lady(l) ? 'she' : 'he';

// ---------------------------------------------------------------- ranks, names, gear
const FROM = W.rank.from, MOST = 9;
export function rank_of(h, k) { const n = units_of(h)[k] || 0, p = n ? (h.vet?.[k] || 0) / n : 0; let r = 0; while (r < 3 && p >= FROM[r + 1] - 1e-9) r++; return r; }
export const rank_name = r => W.rank.names[r];
// u of the men of `from` go over to `to`: call it before the numbers change
export function vet_move(from, to, u) {
  const had = units_of(from);
  for (const k in u) {
    if (!(u[k] > 0) || !(had[k] > 0)) continue;
    const s = Math.min(1, u[k] / had[k]), p = (from.vet?.[k] || 0) * s;
    if (p > 0) { from.vet[k] -= p; (to.vet ||= {})[k] = (to.vet[k] || 0) + p; }
    if (from.names?.[k] && s > 0.6) { (to.names ||= {})[k] ||= from.names[k]; delete from.names[k]; }
  }
}
export function vet_drop(h, u) { vet_move(h, {}, u); }
export function vet_tidy(h) { if (h.vet || h.names) vet_trim(h); }
function vet_trim(h) { const u = units_of(h); for (const k in h.vet) if (!(u[k] > 0)) delete h.vet[k]; else h.vet[k] = Math.min(h.vet[k], MOST * u[k]); for (const k in h.names) if (!(u[k] > 0)) delete h.names[k]; }
export function gear_mix(a, n, b, m) { const o = gear0(); for (const k in o) o[k] = Math.round(((a?.[k] || 0) * n + (b?.[k] || 0) * m) / Math.max(1, n + m)); return o; }
const NAMES = {
  shoot: ['Grey Geese', 'Long Shadows', 'Ash Bows', 'Quiet Rain'], hold: ['Old Oaks', 'Iron Hedge', 'Stubborn Ones', 'Last Wall'],
  blade: ['Red Gloves', 'Ember Cats', 'Broken Bells', 'Night Smiths'], ride: ['Winter Foxes', 'Thunder Mares', 'White Spurs', 'Long Riders'], work: ['Moles', 'Lucky Hands', 'Mud Kings', 'Lantern Men'] };
const SORT = { archer: 'shoot', bowman: 'shoot', crossbow: 'shoot', spear: 'hold', pike: 'hold', footman: 'hold', knight: 'ride', rider: 'ride', scout: 'ride', swords: 'blade', armoured: 'blade', raider: 'blade' };
function fame(c, h, k) { const L = NAMES[SORT[k] || 'work'], used = new Set(); for (const x of [...c.places.values(), ...c.armies.values()]) for (const j in x.names) used.add(x.names[j]); const at = Math.floor(c.seed * 7 + c.n) % L.length; for (let i = 0; i < 4; i++) { const s = L[(at + i) % 4]; if (!used.has(s)) return s; } return L[at]; }
// Those who live have learned. had = who they were before the fight, foe = how many stood against all of them, all = how many they were.
export function vet_after(c, h, had, foe, all) {
  const u = units_of(h), gain = clamp(foe / Math.max(1, all) * 1.25, 0.15, 1);
  for (const k in had) {
    const n = u[k] || 0; if (!n || !(had[k] > 0)) continue;
    const was = rank_of({ units: { [k]: had[k] }, vet: h.vet }, k);
    (h.vet ||= {})[k] = Math.min(MOST * n, (h.vet[k] || 0) * Math.min(1, n / had[k]) + n * gain);
    const now = rank_of(h, k);
    if (h.owner !== 'you' || now <= was || n < 3) continue;
    if (now === 3) { const s = (h.names ||= {})[k] ||= fame(c, h, k); c.tell('rank', `Songs are sung about the ${plural(k)} of ${h.name}. People call them the ${s}.`, h.p, 'good'); }
    else if (now === 2) c.tell('rank', `The ${plural(k)} of ${h.name} are veterans now. They hit harder and do not run easily.`, h.p, 'good');
  }
  vet_trim(h);
}
// Better weapons and armour from the smithy
export const GEAR = { weapon: [null, { iron: 30, gold: 60, time: 90 }, { iron: 70, gold: 150, time: 150 }], armour: [null, { iron: 40, gold: 50, time: 90 }, { iron: 90, gold: 130, time: 150 }] };
export function gear_plan(c, cmd, pl) {
  const L = GEAR[cmd.what]; if (!L) return no('Weapons or armour?');
  if (pl.kind === 'village' || pl.kind === 'site') return no('There is no smithy here.');
  if (!stands(c, pl).n.smithy) return no('You need a smithy for that.');
  const have = pl.gear?.[cmd.what] || 0, T = L[have + 1];
  if (!T) return no('Nobody makes better than this.');
  if (pl.forge) return { ...no(`The smiths are busy for ${Math.ceil(pl.forge.t / forge(stands(c, pl)))} seconds more.`), cost: { iron: T.iron, gold: T.gold } };
  const cost = { iron: T.iron, gold: T.gold };
  return { ...(c._pay(pl, cost) || { ok: true, act: () => { for (const k in cost) pl.store[k] -= cost[k]; pl.forge = { what: cmd.what, t: T.time, of: T.time }; } }), cost };
}
// every two seconds for a place of yours
export function place_war(c, pl, dt) {
  const f = pl.forge;
  if (!f) return;
  if (pl.siege) return;
  f.t -= dt * forge(stands(c, pl));
  if (f.t > 0) return;
  pl.forge = null; (pl.gear ||= gear0())[f.what]++;
  c.tell('gear', `The smiths of ${pl.name} have made ${W.gear[f.what].names[pl.gear[f.what]].toLowerCase()}. Everybody there carries them now, and armies that rest there will.`, pl.p, 'good');
}

// what the fight wants to know about a side made of these holders
export function side_war(c, list) {
  const o = { rank: {}, gear: gear0(), supply: 1, fed: 0.5 }, n = {}, v = {}; let all = 0, sup = 0, fed = 0; const g = gear0();
  for (const h of list) {
    const u = units_of(h); let m = 0;
    for (const k in u) { n[k] = (n[k] || 0) + u[k]; v[k] = (v[k] || 0) + (h.vet?.[k] || 0); m += u[k]; }
    all += m; for (const k in g) g[k] += (h.gear?.[k] || 0) * m;
    sup += m * (h.kind ? h.siege ? clamp((h.owner === 'you' ? h.food_days : h.siege.food) / 0.8, 0, 1) : h.hungry > 0.05 ? 0.4 : 1 : h.supply ?? 1); fed += m * (h.fed ?? 0.5);
  }
  if (!all) return o;
  for (const k in n) { const r = rank_of({ units: { [k]: n[k] }, vet: { [k]: v[k] } }, k); if (r) o.rank[k] = r; }
  for (const k in g) o.gear[k] = Math.round(g[k] / all);
  const arts = war_arts(c, list[0].owner); if (arts) o.arts = arts;
  o.supply = clamp(sup / all, 0, 1); o.fed = clamp(fed / all, 0, 1);
  return o;
}

// ---------------------------------------------------------------- bread on the road
export const days_left = a => Math.max(0, a.food);
function find_line(c, a) {
  const you = a.owner === 'you'; let from = null, bd = you ? reach_of(c) : 1e9;
  for (const pl of c._list()) {
    if (pl.owner !== a.owner || pl.siege || (you ? pl.kind === 'site' || pl.store.food < 30 : pl.kind !== 'castle')) continue;
    const d = dist(pl.p, a.p); if (d < bd) { bd = d; from = pl; }
  }
  if (!from) return void (a.line = null);
  const L = a.line;
  if (!L || L.from !== from.id || dist(L.at, a.p) > 6) {
    const g = c.gate_of(from, a.p), way = c.way(g, a.p, a.owner), pts = [Math.round(g.x), Math.round(g.y)]; let last = g, len = 0, p = g;
    for (const q of way) { len += dist(p, q); p = q; if (dist(last, q) > 5) { const m = Math.ceil(dist(last, q) / 6); for (let i = 1; i <= m; i++) pts.push(Math.round(last.x + (q.x - last.x) * i / m), Math.round(last.y + (q.y - last.y) * i / m)); last = q; } }
    if (way.blocked) return void (a.line = null);
    a.line = { from: from.id, at: V(a.p.x, a.p.y), len: Math.round(len), pts, cut: L?.from === from.id ? L.cut : 0 };
  }
  cut_line(c, a, from);
}
function cut_line(c, a, from) {
  const L = a.line, P = L.pts; let cut = 0;
  for (const b of c.armies.values()) {
    if (b.fight || b.path.length && b.order?.do === 'home' || !c.hostile(a.owner, b.owner) || count(b.units) < 4 || dist(b.p, a.p) < 11 || dist(b.p, from.p) < from.rim + 6) continue;
    let near = false; for (let i = 0; i < P.length && !near; i += 2) near = Math.hypot(P[i] - b.p.x, P[i + 1] - b.p.y) < 7;
    if (!near) continue;
    let kept = false; for (const g of c.armies.values()) if (g !== a && g.owner === a.owner && !g.fight && ['patrol', 'guard'].includes(g.order?.do) && dist(g.p, b.p) < 14) { kept = true; break; }
    if (!kept) { cut = b.id; break; }
  }
  if (cut && !L.cut) {
    if (a.owner === 'you') c.tell('supply', `${c.who(c.armies.get(cut).owner)}${c.armies.get(cut).owner === 'robbers' ? ' stand' : "'s men stand"} on the road behind ${a.name}. No bread comes through. They carry food for ${Math.max(1, Math.round(a.food))} days.`, c.armies.get(cut).p, 'warn');
    else if (c.armies.get(cut).owner === 'you' && a.seen) c.tell('supply', `Your men stand on the road behind ${c.who(a.owner)}'s army. No bread reaches it.`, a.p, 'good');
  } else if (!cut && L.cut && a.owner === 'you') c.tell('supply', `The road to ${a.name} is open again.`, a.p, 'good');
  L.cut = cut;
}
// once a second for an army that does not fight
export function supply_second(c, a) {
  const men = count(a.units), you = a.owner === 'you', sec = Math.floor(c.n / 20);
  a.food -= 1 / C.day;
  if (a.owner === 'robbers' || (!you && c.last_war === 2)) { a.food = Math.max(a.food, 1); a.supply = 1; a.line = null; return; }
  if ((sec + a.id) % 5 === 0) find_line(c, a);
  const L = a.line, take = (pl, g, waste = 1) => { const t = take_food(c, pl, g * men * waste), got = t.n / men / waste; if (got > 0) { a.fed = ((a.fed ?? 0.5) * Math.max(0, a.food) + t.good * got) / (Math.max(0, a.food) + got); a.food += got; } };
  if (!you) {
    a.food = L?.cut ? Math.max(0, Math.min(a.food, 1.2)) : Math.max(1.2, a.food); a.supply = clamp(a.food / 0.8, 0, 1);
    if (a.food <= 0) { if (sec % 12 === 0) { const k = Object.keys(a.units).filter(x => a.units[x] > 0)[0]; if (k) { vet_drop(a, { [k]: 1 }); a.units[k]--; } } a.dry = (a.dry || 0) + 1; if (a.dry > 40 && a.order?.do !== 'home') { if (a.seen) c.tell('supply', `${c.who(a.owner)}'s army has eaten its last bread and turns for home.`, a.p, 'good'); c._home(a); } } else a.dry = 0;
    return;
  }
  let near = null; if (a.food < bag_of(c) - 0.5) for (const pl of c.places.values()) if (pl.owner === 'you' && !pl.siege && by(c.land, pl, a.p, 10) && pl.store.food > 8) { near = pl; break; }
  if (near) { take(near, Math.min(bag_of(c) - a.food, near.store.food / men, 0.35)); }
  else if (L && !L.cut && a.food < bag_of(c) - 0.5) { const pl = c.places.get(L.from); if (pl.owner === 'you' && pl.store.food > 30) take(pl, 3 / C.day, 1 + L.len / 200); }
  for (const pl of c.places.values()) if (pl.owner === 'you' && pl.gear && !a.path.length && by(c.land, pl, a.p, 10)) { a.gear ||= gear0(); for (const k in a.gear) a.gear[k] = Math.max(a.gear[k], pl.gear[k]); }
  a.supply = clamp(a.food / 2.5, 0, 1);
  if (a.food < 1.2 && !a.told) { a.told = 1; c.tell('warn', `${a.name} has food for one more day. ${L?.cut ? 'Open the road behind them, or bring' : 'Bring'} them near a place of yours to eat.`, a.p, 'warn'); }
  if (a.food > 2) a.told = 0;
  if (a.food <= 0) { a.food = 0; if (c.rnd() < 0.05) { const k = Object.keys(a.units).filter(x => a.units[x] > 0)[0]; vet_drop(a, { [k]: 1 }); a.units[k]--; if (!a.hungry_t || c.t - a.hungry_t > 60) { a.hungry_t = c.t; c.tell('starve', `${a.name} is starving. Men are slipping away.`, a.p, 'bad'); } } }
}
// how an army is fed, for the screens
export function supply_say(c, a) {
  const L = a.line, d = Math.floor(a.food * 10) / 10, from = L && c.places.get(L.from), carry = `They carry food for ${d >= 1 ? `${Math.round(d)} ${Math.round(d) === 1 ? 'day' : 'days'}` : 'less than a day'}.`;
  for (const pl of c.places.values()) if (pl.owner === 'you' && !pl.siege && by(c.land, pl, a.p, 10) && pl.store.food > 8) return { word: 'Well fed', ok: true, text: `They eat from ${pl.name}. ${carry}` };
  if (L?.cut) return { word: 'Road cut', ok: false, text: `Enemies stand on the road from ${from.name}. ${carry} Drive them off, or put a guard or patrol on the road.` };
  if (L) return { word: 'Fed by carts', ok: true, text: `Carts from ${from.name} bring bread, ${L.len} tiles of road. ${carry} Enemies on that road would cut it.` };
  return { word: d < 1.2 ? 'Nearly out of food' : 'On their own', ok: d >= 2.5, text: `Too far for carts: they come up to ${reach_of(c)} tiles from your home or a castle with food. ${carry} Below 3 days they get slower and lose spirit, at 0 men leave.` };
}

// ---------------------------------------------------------------- orders that wait and watch
const WOOD = 8;
export function in_woods(c, p) { let n = 0; for (const q of c.land.trees_near(p, 6)) if (Math.abs(q.x - p.x) < 6 && Math.abs(q.y - p.y) < 6 && ++n >= WOOD) return true; return false; }
// Shut in or shut out: they do not look for a way again every second.
const again = (c, a) => !a.blocked || (Math.floor(c.n / 20) + a.id) % 12 === 0;
const gets_to = (c, a, p) => !has_ways(c.land) || reaches(c.land, a.p, p, a.owner);
export const KEEPS = new Set(['patrol', 'guard']);      // orders that go on after a fight that was won
const eyes = u => (u.scout || 0) > 0;
// b has no idea that a is there
export const hidden = a => !!a.hid;
// May somebody of `owner` know about army a? For the lords, who play by the same rules.
export function spotted(c, a, owner) { if (!a.hid) return true; for (const b of c.armies.values()) if (b.owner === owner && dist(b.p, a.p) < (eyes(b.units) ? 24 : 5)) return true; return false; }
export function watch_second(c, a) {
  const o = a.order || {};
  a.hid = o.do === 'ambush' && !a.path.length && c.t - o.t > 8 && !a.making;
  if (o.do === 'night') return night_second(c, a, o);
  if (o.do !== 'patrol' && o.do !== 'guard') return;
  const g = o.do === 'guard' ? o.to ? c.armies.get(o.to) : c.places.get(o.place) : null;
  if (o.do === 'guard' && (!g || g.owner !== a.owner)) { a.follow = 0; a.path = []; a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: 'What they guarded is gone.' }; if (a.owner === 'you') c.tell('army', `${a.name} has nothing left to guard and makes camp.`, a.p); return; }
  // whoever comes near and is not too strong is driven off
  const post = g ? g.p : a.p, far = o.do === 'guard' ? (g.kind ? g.rim + 14 : 20) : 20, mine = power(a.units, {}, a.hero && c.heroes.get(a.hero)); let foe = null, bd = far;
  for (const b of c.armies.values()) { if (b.fight || b.safe > c.t || (a.owner === 'you' && !b.seen) || !c.hostile(a.owner, b.owner) || power(b.units) > mine * 0.95) continue; const d = Math.min(dist(b.p, post), g?.kind && by(c.land, g, b.p, 14) ? far - 1 : 1e9); if (d < bd && gets_to(c, a, b.p)) { bd = d; foe = b; } }
  if (foe) { if (o.chase !== foe.id) { o.chase = foe.id; a.follow = 0; if (a.owner === 'you') c.tell('army', `${a.name} rides against ${c.who(foe.owner)}${foe.owner === 'robbers' ? '' : "'s men"}.`, a.p); } a.camp = false; c._to(a, foe.p); return; }
  if (o.chase) { o.chase = 0; a.path = []; }
  if (a.path.length) return;
  if (o.do === 'patrol') { const p = o.pts[o.i]; if (dist(p, a.p) < 3) { o.i = (o.i + 1) % o.pts.length; o.rest = c.t + 6; } if (!(o.rest > c.t)) { a.camp = false; if (!again(c, a)) return; c._walk(a, o.pts[o.i]); if (a.blocked && !a.path.length) o.i = (o.i + 1) % o.pts.length; } else a.camp = true; return; }
  if (g.kind) { const at = c.gate_of(g, a.p); if (dist(at, a.p) > 4) { a.camp = false; if (again(c, a)) c._walk(a, at); } else a.camp = true; }
  else if (dist(g.p, a.p) > 5) { a.camp = false; const q = V(g.p.x + 3, g.p.y + 1); if (dist(g.p, a.p) < 14 && c._clear(a.p, q, a.owner)) a.path = [q]; else if (again(c, a)) c._walk(a, g.p); } else a.camp = true;
}
function night_second(c, a, o) {
  const cart = c.carts.get(o.target), b = cart || c.armies.get(o.target), done = text => { a.path = []; a.order = { do: 'camp', place: '', p: V(a.p.x, a.p.y), why: text }; if (a.owner === 'you') c.tell('army', text, a.p); };
  if (!b || b.owner === a.owner) return done(`${a.name} finds nobody there any more.`);
  if (b.fight) return;
  const d = dist(a.p, b.p);
  if (cart) { a.camp = false; if (d < 4 && c._sight(a.p, b.p)) { c._war(a.owner, { owner: b.owner, p: b.p }); c._rob(a, cart); return done(`${a.name} has the cart.`); } if (again(c, a)) c._to(a, b.p); return; }
  if (!c.night && d < 17) { a.path = []; a.camp = true; if (!o.wait) { o.wait = 1; if (a.owner === 'you') c.tell('army', `${a.name} lies low and waits for the dark.`, a.p); } return; }
  a.camp = false;
  if (d < 8 && c._sight(a.p, b.p)) {
    if (b.safe > c.t) return;
    c._war(a.owner, { owner: b.owner, p: b.p });
    const side = [...c.armies.values()].filter(x => !x.fight && x.owner === b.owner && dist(x.p, b.p) < 12 && c._sight(x.p, b.p));
    a.path = []; c._begin('field', null, side, [a], b.p, false, { raid: 1 }); return;
  }
  if (!a.path.length || (Math.floor(c.n / 20) + a.id) % 4 === 0) if (again(c, a)) c._to(a, b.p);
}
// a beaten army goes where you told it to
export function fall_back(c, a) {
  if (!a.back) return null;
  a.follow = a.join = 0; a.camp = false; a.order = { do: 'march', place: '', p: V(a.back.x, a.back.y) }; c._walk(a, a.back);
  return { name: 'the place you chose' };
}
// what happened in the camp of the raided
export function after_raid(c, f, r, win, list) {
  const raider = list[1].find(x => !x.kind), camp = list[0].find(x => !x.kind);
  const burnt = clamp(r.burnt ?? r.burned ?? (win === 1 ? 1 : 0.3), 0, 1);
  if (camp && c.armies.has(camp.id) && count(camp.units)) { camp.food = Math.max(0, camp.food - (camp.owner === 'you' ? 4 : 1.2) * burnt); camp.supply = clamp(camp.food / (camp.owner === 'you' ? 2.5 : 0.8), 0, 1); if (burnt > 0.5) camp.engines = {}; }
  if (raider && c.armies.has(raider.id) && count(raider.units)) raider.safe = c.t + 45;
  const you = f.owner.indexOf('you');
  if (you >= 0) c.tell('raid', burnt > 0.5 ? you === 1 ? 'Their tents and food are burning.' : `${camp ? camp.name : 'Your camp'} has lost its tents and most of its food.` : you === 1 ? 'They were awake. Little burned.' : 'The camp was awake in time. Little burned.', f.p, (burnt > 0.5) === (you === 1) ? 'good' : 'bad');
}

const OP = {
  gear: (c, cmd, by, pl) => gear_plan(c, cmd, pl),
  patrol(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    const P = Array.isArray(cmd.pts) ? cmd.pts : [];
    if (!P.length || P.length > 8) return no('Point at the places they should walk between, eight at most.');
    if (P.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return no('That order has a number missing.');
    const pts = P.map(p => V(p.x, p.y)); if (pts.length === 1) pts.unshift(V(a.p.x, a.p.y));
    if (pts.length === 2 && dist(pts[0], pts[1]) < 8) return no('That is too short for a patrol. Point farther away.');
    return { ok: true, act: () => { a.follow = a.join = 0; a.camp = false; a.hold = 0; a.order = { do: 'patrol', place: '', p: pts.at(-1), pts, i: P.length === 1 ? 1 : 0, chase: 0 }; c._walk(a, pts[a.order.i]); } };
  },
  guard(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    const b = cmd.army_to ? c.armies.get(cmd.army_to) : null;
    if (b ? b === a || b.owner !== by : !pl || pl.owner !== by) return no('Guard a place or another army of yours.');
    return { ok: true, act: () => { a.follow = a.join = 0; a.camp = false; a.hold = 0; a.order = { do: 'guard', place: b ? '' : pl.id, to: b ? b.id : 0, p: V((b || pl).p.x, (b || pl).p.y), chase: 0 }; const at = b ? b.p : c.gate_of(pl, a.p); if (dist(a.p, at) > (b ? 5 : 4)) c._walk(a, at); else a.path = []; } };
  },
  ambush(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    if (a.path.length) return no('They are on the march. Let them stop first.');
    if (!in_woods(c, a.p)) return no('They can only hide in a wood. March to one next to a road first.');
    if (count(a.engines)) return no('Nobody hides a siege engine.');
    return { ok: true, act: () => { a.follow = a.join = 0; a.path = []; a.camp = true; a.order = { do: 'ambush', place: '', p: V(a.p.x, a.p.y), t: c.t }; } };
  },
  fallback(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    if (cmd.p && !(Number.isFinite(cmd.p.x) && Number.isFinite(cmd.p.y))) return no('That order has a number missing.');
    return { ok: true, act: () => { a.back = cmd.p ? V(cmd.p.x, cmd.p.y) : null; } };
  },
  terms(c, cmd, by, pl, a) {
    const T = terms_of(c, a, pl, cmd.offer); if (!T.ok) return T;
    return { ...T, act: () => {
      const l = c.lords.get(pl.owner);
      if (!T.yes) { pl.talk_t = c.t + 90; c.tell('terms', `${pl.name}: ${T.score < -35 ? 'they laugh at your offer from the wall.' : 'they say no, but they took their time.'} ${T.need}`, pl.p, 'bad'); return { yes: false }; }
      const u = pl.garrison, n = count(u); pl.garrison = {}; if (T.cost.gold) { const S = c.places.get('home').store; S.gold -= T.cost.gold; if (l) l.gold += T.cost.gold; }
      const was = pl.owner;
      if (l && cmd.offer === 'spare') take_prisoners(c, l.id, u);
      else if (l && n) walk_home(c, pl, u, l);
      else pl.people = Math.min(34, pl.people + Math.round(n * 0.5));
      c.count.terms = (c.count.terms || 0) + 1; c.mercy = clamp((c.mercy || 0) + 2, -12, 12);
      c.tell('terms', `${pl.name} takes your offer. ${cmd.offer === 'spare' ? `${n} men lay down their arms.` : `${n} men walk out with their heads up.`} The gate is open.`, pl.p, 'good');
      c._take(pl, by, a); pl.mood = Math.max(pl.mood, 48);
      if (l && was && l.alive) feel_add(c, l.id, 'word_kept', 'You kept your word at the gate', 8);
      return { yes: true };
    } };
  },
  prisoners(c, cmd) {
    const P = c.prisoners.find(x => x.lord === cmd.lord), l = c.lords.get(cmd.lord); if (!P) return no('You hold nobody of theirs.');
    const w = prisoner_worth(c, P), n = count(P.units), drop = () => { c.prisoners.splice(c.prisoners.indexOf(P), 1); };
    if (cmd.how === 'ransom') { if (!l?.alive) return no('Nobody is left who would pay for them.'); if (w.ransom < 5) return no(`${l.short} has no gold to pay with.`); return { ok: true, act: () => { drop(); l.gold -= w.ransom; c.places.get('home').store.gold += w.ransom; for (const k in P.units) P.units[k] = Math.ceil(P.units[k] * 0.5); const q = c.places.get(l.id); if (q.owner === l.id) for (const k in P.units) q.garrison[k] = (q.garrison[k] || 0) + P.units[k]; feel_add(c, l.id, 'ransom', 'You sold his men back'.replace('his', lady(l) ? 'her' : 'his'), 3); c.tell('prisoners', `${l.name} pays ${w.ransom} gold for ${n} men.`, null, 'good'); } }; }
    if (cmd.how === 'recruit') { const m = count(w.join); if (!m) return no(n < 2 ? 'There are too few of them.' : 'No beds are free. Build a barracks first.'); return { ok: true, act: () => { drop(); const h = c.places.get('home'); for (const k in w.join) h.garrison[k] = (h.garrison[k] || 0) + w.join[k]; c.mercy = clamp((c.mercy || 0) - 2, -12, 12); if (l) feel_add(c, l.id, 'turned', 'You turned prisoners against them', -8); c.tell('prisoners', `${m} of ${n} prisoners take your bread and stay. The others slip away.`, h.p, 'good'); } }; }
    if (cmd.how === 'release') return { ok: true, act: () => { drop(); c.mercy = clamp((c.mercy || 0) + 3, -12, 12); if (l) feel_add(c, l.id, 'mercy', 'You let prisoners go', w.feel, 30); c.places.get('home').joy = Math.min(16, c.places.get('home').joy + 2); c.tell('prisoners', `${n} prisoners walk home and tell everybody who let them go.`, null, 'good'); } };
    return no('Ransom, take in or let go?');
  },
};
export const war_ops = OP;
// raid with a target: a camp at night, or a cart
export function raid_target(c, cmd, by, pl, a) {
  if (!a) return no('Choose an army.');
  const cart = c.carts.get(cmd.target), b = cart || c.armies.get(cmd.target);
  if (!b || (by === 'you' && !cart && !b.seen)) return no('Nobody is there.');
  if (b.owner === by || !b.owner) return no('That is not an enemy.');
  if (count(a.engines)) return no('Not with siege engines. Leave them behind first.');
  const l = c.lords.get(b.owner), word = by === 'you' && l && l.truce > c.t ? `You gave ${l.name} your word. Breaking it will be remembered.` : by === 'you' && l && !l.at_war ? `This starts a war with ${l.name}.` : '';
  return { ok: true, why: word, act: () => { a.follow = a.join = 0; a.hold = 0; a.camp = false; a.order = { do: 'night', target: b.id, place: '', p: V(b.p.x, b.p.y) }; c._walk(a, b.p); } };
}

// ---------------------------------------------------------------- what would happen
const HOW = [[0.85, 'You should win'], [0.65, 'You will probably win'], [0.42, 'It could go either way'], [0.18, 'You will probably lose'], [-1, 'You would lose']];
export const word_of = p => HOW.find(x => p >= x[0])[1];
const near_army = (c, a, r) => [...c.armies.values()].filter(b => b.owner === a.owner && !b.fight && (b === a || dist(b.p, a.p) < r));
const sum_units = list => { const u = {}; for (const h of list) for (const k in units_of(h)) if (units_of(h)[k] > 0) u[k] = (u[k] || 0) + units_of(h)[k]; return u; };
// ---- what you know of them. sure: somebody of yours is near enough to tell a pike from a spear; else only a rough number of heads.
const EYES = { scout: 44, tower: 54, post: 36 };       // tiles: an army with a scout or with Wren, a watchtower beyond the rim of its place, a place with scouts in it
export function known(c, t) {
  let sure = t.owner === 'you';
  for (const a of c.armies.values()) if (!sure && a.owner === 'you' && (a.units.scout > 0 || a.hero === 'wren') && dist(a.p, t.p) < EYES.scout) sure = true;
  for (const q of c.places.values()) if (!sure && q.owner === 'you') { const d = dist(q.p, t.p) - q.rim; sure = d < EYES.post && (q.garrison?.scout > 0 || q.hero === 'wren') || d < EYES.tower && stands(c, q).n.watchtower > 0; }
  const n = count(units_of(t)) + (t.kind ? c.levy_of(t) : 0);
  return { sure, n: sure ? n : about(n), tip: sure ? '' : 'Nobody of yours has seen them close. Bring an army with a scout near, or build a watchtower, and you will know what men they are.' };
}
export const about = n => n < 1 ? 0 : n < 8 ? 5 : n < 43 ? Math.round(n / 5) * 5 : n < 95 ? Math.round(n / 10) * 10 : Math.round(n / 25) * 25;
export const heads = n => n < 1 ? 'nobody' : n < 8 ? 'a handful of men' : `about ${n} men`;
// The foe as you would guess him: so many heads, of the kinds his lord is known for. Nothing in here tells more than the panel does.
function guessed(c, t, s, n) { const m = LORDS[t.owner]?.mix || (t.owner === 'robbers' ? { raider: 3, bowman: 1 } : { spear: 3, archer: 2 }), all = count(m), u = {}; for (const k in m) u[k] = Math.max(1, Math.round(n * m[k] / all)); s.units = u; s.rank = {}; s.gear = gear0(); s.supply = 1; s.fed = 0.5; if (s.hero) s.hero = ''; s.ambush = undefined; }

// who = an army (or its id, or {units, hero, engines, p}), target = a place or an army (or its id). how: {raid: true, ambush: true, rough: true (only what you know of them)}
export function fight_args(c, who, target, how = {}) {
  const a = typeof who === 'object' ? who : c.armies.get(who), t = typeof target === 'object' ? target : c.places.get(target) || c.armies.get(target);
  if (!a || !t || !count(a.units)) return null;
  const come = a.id && !a.kind ? [a, ...near_army(c, a, 12).filter(b => b !== a && b.order?.place && b.order.place === t.id)] : [{ gear: c.places.get(a.from || 'home')?.gear, ...a }];
  const stay = t.kind ? [t, ...[...c.armies.values()].filter(b => b.owner && b.owner === t.owner && !b.fight && beside(c.land, t, b.p))] : near_army(c, t, 12);
  const side = list => { const e = {}; let hero = ''; for (const h of list) { for (const k in h.engines || {}) e[k] = (e[k] || 0) + h.engines[k]; hero ||= h.hero || ''; } return { units: sum_units(list), engines: e, hero, ...side_war(c, list) }; };
  const s0 = side(stay), s1 = side(come); s0.owner = t.owner; s1.owner = a.owner || 'you'; s0.home = !!t.kind && (t.kind !== 'site' || !!c.land.keep?.(t.id));
  if (t.kind) { const levy = c.levy_of(t); if (levy) s0.units.spear = (s0.units.spear || 0) + levy; s0.levy = levy; }
  if (how.rough && count(s0.units)) guessed(c, t, s0, about(count(s0.units)));
  if (c.day < LEARN) for (const q of [s0, s1]) if (q.owner !== 'you') q.plain = true;
  if (how.raid) s1.raid = true; if (how.ambush) s1.ambush = true; if (!t.kind && t.hid && !how.rough) s0.ambush = true;
  return { world: c.land, land: c.land, place: t.kind ? t.id : '', p: t.p, sides: [s0, s1], night: how.raid ? true : c.night, rain: c.weather === 'rain', mist: c.weather === 'mist', snow: c.weather === 'snow', seed: 1 };
}
const bad_odds = x => !Number.isFinite(x) ? 0 : x, chance = x => 1 / (1 + Math.exp(-bad_odds(x)));
// Not knowing them makes every number less certain: nearer to even, and the losses may be anything between.
export function unsure(F) {
  const win = Math.round((0.5 + (F.win - 0.5) * 0.75) * 100) / 100, miss = Math.round(win * 100) - 50 - F.why.reduce((n, r) => n + r.n, 0), why = F.why.map(r => ({ ...r }));
  if (miss) why.push({ text: 'We do not know their men', n: miss });
  return { ...F, rough: true, win, word: `A guess: ${word_of(win).toLowerCase()}`, why, losses: [Math.floor(F.losses[0] * 0.6), Math.min(F.mine, Math.ceil(F.losses[1] * 1.5))] };
}
export function forecast(c, who, target, how = {}) {
  const f = fight_args(c, who, target, how); if (!f) return null;
  const [d, s] = f.sides, at = d.home ? works(f.world, f.place) : null, n1 = count(s.units), n0 = count(d.units);
  if (!n0) return { win: 1, word: 'Nobody is there to stop you', why: [{ text: 'It is empty', n: 100 }], losses: [0, 0], mine: n1, foe: 0 };
  // the reasons lead from an even fight to the chance: together they are win - 50. scry.js finds better ones with real fights
  const x = odds(f, at), win = clamp(chance(x), 0.01, 0.99), why = sums(f, win, h => c.heroes.get(h.id || h)?.name || '');
  const walls = at && at.len >= 25, L = Q.lose[walls ? 'storm' : 'field'], share = win >= 0.42 ? clamp(L[0] * (d.home ? 1.25 : 1) * Math.exp(-Math.max(-1.2, x) / 3 * L[1]), 0, 0.85) : clamp(L[2], 0, 1);
  if (how.rough) return unsure({ win, word: word_of(win), why, losses: [Math.round(n1 * share * 0.7), Math.min(n1, Math.ceil(n1 * share * 1.3))], mine: n1, foe: n0 });
  return { win, word: word_of(win), why, losses: [Math.round(n1 * share * 0.7), Math.min(n1, Math.ceil(n1 * share * 1.3))], mine: n1, foe: n0 };
}

// ---------------------------------------------------------------- terms
export const OFFERS = { leave: { name: 'Let them go', help: 'They walk home with their weapons, and you will meet them again.' }, spare: { name: 'Lay down arms', help: 'Their lives are spared and they are your prisoners. Harder to accept.' }, pay: { name: 'Pay them to go', help: 'Gold for an open gate. The easiest to accept.' } };
export function terms_of(c, a, pl, offer) {
  if (!a) return no('Choose an army.');
  if (!pl) return no('Choose a place.');
  if (!Object.hasOwn(OFFERS, offer)) return no('Offer them what?');
  if (pl.owner === a.owner) return no(`${pl.name} is yours.`);
  if (pl.kind === 'site') return no('Nobody there has a gate to open.');
  if (!by(c.land, pl, a.p, 16) && !before(c, pl, a.p)) return no(`Stand before ${pl.name} first. They only talk to an army they can see.`);
  if (pl.talk_t > c.t) return no(`They will not talk again for ${Math.ceil(pl.talk_t - c.t)} seconds.`);
  if (c.last_war === 2 && pl.kind === 'castle') return no('In the last war no lord opens his gate.');
  const l = c.lords.get(pl.owner), why = [], put = (text, n) => { n = Math.round(n); if (n) why.push({ text, n }); }, mine = near_army(c, a, 14).reduce((n, b) => n + power(b.units, {}, b.hero && c.heroes.get(b.hero)), 0), his = Math.max(3, c.strength_at(pl)), r = Math.log2(mine / his);
  put(l ? pl.kind === 'castle' ? `The castle of ${l.short}: pride` : `They serve ${l.short}` : 'It is their own village', l ? pl.kind === 'castle' ? -(25 + 40 * LORDS[l.id].pride) : -22 : -24);
  put(r > 0.3 ? 'You are far stronger' : r < -0.3 ? 'They feel safe behind their walls' : 'You are about as strong as they are', clamp(r * 26, -45, 42));
  if (pl.siege && pl.siege.by === a.owner) put(pl.siege.food < 0.5 ? 'Their bread is almost gone' : 'Nothing comes in any more', clamp((2 - pl.siege.food) / 2, 0.08, 1) * 48); else put('They are not surrounded', -12);
  for (const b of c.armies.values()) if (b.owner && b.owner === pl.owner && !b.fight && dist(b.p, pl.p) < 70 && b.path.length && b.order?.do !== 'home') { put('Help is on the way to them', -15); break; }
  if (offer === 'leave') put('They may go free', 12); if (offer === 'pay') put('Your gold', 22);
  if (c.mercy) put(c.mercy > 0 ? 'They have heard that you keep your word' : 'They have heard what happens to your prisoners', c.mercy);
  const score = why.reduce((n, x) => n + x.n, 0), cost = offer === 'pay' ? { gold: Math.round((20 + power(pl.garrison) * 3) / 5) * 5 } : {}, S = c.places.get('home').store;
  if (cost.gold && a.owner === 'you' && S.gold < cost.gold) return { ...no(`You need ${cost.gold} gold at home for that.`), cost, why, score };
  const worst = [...why].sort((x, y) => x.n - y.n)[0];
  return { ok: true, yes: score >= 0, score, rows: why, cost, why: '', word: score >= 0 ? 'They would open the gate now' : score > -15 ? 'Not yet, but they are close' : score > -35 ? 'They would say no' : 'They would laugh at you', need: !pl.siege ? 'Surround them first: hunger makes people listen.' : pl.siege.food > 0.5 ? 'Wait. Hunger makes people listen.' : worst.n < -20 && r < 0 ? 'Bring more soldiers.' : 'A better offer may do it.' };
}
// A handful before a whole army does not die for a village or a mine: they slip out at the back and walk home. The same for your men and a lord's.
const GIVES = { men: 12, times: 3 };
export function gives_way(c, pl, inside, with_) {
  const n = count(pl.garrison), o = pl.owner; if (pl.kind === 'castle' || pl.kind === 'home' || inside.length || pl.hero || n > GIVES.men || !n) return false;
  if (with_.reduce((s, a) => s + power(a.units), 0) < GIVES.times * power(pl.garrison)) return false;
  const u = { ...pl.garrison }, l = c.lords.get(o); pl.garrison = {}; if (!o) { if (pl.kind === 'village') pl.people = (pl.people || 0) + n; return n; }       // nobody's village: they put their spears away and are villagers again
  walk_home(c, pl, u, l || { id: o, name: pl.name, home: 'home' }); return n;
}
function walk_home(c, pl, u, l) {
  const p = c.gate_of(pl), id = c.next++;
  const b = { id, owner: l.id, name: `${l.name}'s men`, units: u, engines: {}, making: null, plans: [], hero: '', p: V(p.x, p.y), q: V(p.x, p.y), path: [], order: { do: 'camp', place: '', p: V(p.x, p.y) }, food: 2, camp: false, fight: 0, speed: 1.6, seen: true, warned: '', warned_t: 0, hold: 0, safe: c.t + 200, follow: 0, join: 0, loot: null, from: pl.id, vet: {}, gear: gear0(), supply: 1, fed: 0.5 };
  const to = c.places.get(l.home || l.id); if (to?.owner !== l.id || to === pl) return;      // nowhere to go: they scatter
  c.armies.set(id, army_new(b)); b.speed = c.speed_of(b); c._home(b);
}

// ---------------------------------------------------------------- prisoners and the report
const TURN = { raider: 'spear', footman: 'spear', bowman: 'archer', armoured: 'swords', digger: 'sapper' };
export function take_prisoners(c, lord, u) {
  if (!count(u) || !c.lords.has(lord)) return;
  const P = c.prisoners.find(x => x.lord === lord) || (c.prisoners.push({ lord, units: {}, t: c.t }), c.prisoners.at(-1));
  for (const k in u) if (u[k] > 0) P.units[k] = (P.units[k] || 0) + u[k]; P.t = c.t;
}
export function prisoner_worth(c, P) {
  const l = c.lords.get(P.lord), join = {}; let room = c.room_left();
  for (const k in P.units) { const n = Math.min(Math.floor(P.units[k] * 0.5), Math.max(0, room)); if (n > 0) { const x = TURN[k] || k; join[x] = (join[x] || 0) + n; room -= n; } }
  return { ransom: l?.alive ? Math.round(Math.min(power(P.units) * 4, l.gold * 0.4)) : 0, join, feel: Math.round(clamp(4 + count(P.units) * 0.8, 4, 20)) };
}
export function prisoners_step(c) {      // nobody keeps them for ever
  for (const P of [...c.prisoners]) if (c.t - P.t > C.day * 3) { c.prisoners.splice(c.prisoners.indexOf(P), 1); c.tell('prisoners', `${count(P.units)} prisoners slipped away at night. You waited too long.`, null, 'bad'); }
}
// After a fight of yours: what it was, why it went so, who was taken. f.guess is what the same sums said when it began.
// Reasons (n in men) as hundredths that lead to the outcome; what none of them explains stands under 'Everything else'.
export function add_up(why, total) {
  const L = why.filter(x => x.n).slice(0, 4), P = L.reduce((n, x) => n + Math.max(0, x.n), 0), N = L.reduce((n, x) => n - Math.min(0, x.n), 0), S = P - N;
  if (!L.length) return total ? [{ text: total > 0 ? 'Your men stood longer.' : 'Their men stood longer.', n: total }] : [];
  const big = Math.max(P, N), k = S * total > 0 && Math.abs(total / S) * big <= 60 ? total / S : Math.min(60, Math.max(15, Math.abs(total))) / big;
  const out = L.map(x => ({ text: x.text, n: Math.round(x.n * k) || Math.sign(x.n) })), miss = total - out.reduce((n, x) => n + x.n, 0);
  if (Math.abs(miss) >= 4) { if (out.length > 3) out.pop(); const m = total - out.reduce((n, x) => n + x.n, 0); if (m) out.push({ text: 'Everything else.', n: m }); } else if (miss) { const q = out.filter(x => x.n * miss > 0 || Math.abs(x.n) > Math.abs(miss) + 1)[0]; if (q) q.n += miss; else out.push({ text: 'Everything else.', n: miss }); }
  return out.filter(x => x.n);
}
export function fight_report(c, f, r, win, dead, was) {
  const you = f.owner.indexOf('you'); if (you < 0) return null;
  const won = win === you, foe = f.owner[1 - you], pl = c.places.get(f.place), taken = {};
  if (won && c.lords.has(foe) && !f.raid) {
    if (r.taken) Object.assign(taken, r.taken); else { const share = f.kind === 'storm' && you === 1 ? 0.2 : 0.12; for (const k in was[1 - you]) { const n = Math.floor(was[1 - you][k] * Math.min(1, dead[1 - you] / Math.max(1, count(was[1 - you]))) * share + 0.35); if (n > 0) taken[k] = n; } }
    if (count(taken) < 4 && !c.prisoners.some(x => x.lord === foe)) for (const k in taken) delete taken[k];      // one or two are not worth a question
    take_prisoners(c, foe, taken);
  }
  // the reasons were counted in the fight itself, in men; here they are hundredths, and together they are the outcome: 50 for a win that cost nothing, near 0 for one that cost as much as it took
  const share = s => Math.min(1, dead[s] / Math.max(1, count(was[s]))), total = Math.round(((won ? 1 : -1) + share(1 - you) - share(you)) * 25), rows = add_up(Array.isArray(r.why) ? r.why : [], total);
  const R = { id: c.next++, t: c.t, won, where: pl ? pl.name : 'in the open', kind: f.raid ? 'raid' : f.kind, p: V(f.p.x, f.p.y), foe, had: [count(was[you]), count(was[1 - you])], fell: [dead[you], dead[1 - you]], why: rows, total, taken, tip: !won && c.day >= LEARN && BEAT[foe] || '', guess: f.guess ? Math.round((you === 1 ? f.guess.win : 1 - f.guess.win) * 100) : null };
  c.reports.push(R); if (c.reports.length > 4) c.reports.shift();
  return R;
}
export function guess_of(c, f) { try { const g = c._field_args(f), x = odds(g, g.sides[0].home ? works(g.world, g.place) : null); return { win: Math.round(clamp(chance(x), 0.01, 0.99) * 100) / 100 }; } catch { return null; } }

// ---------------------------------------------------------------- what the lords have learned
export const LEARN = 6;            // from this day on (two seasons) they fight in their own new ways
// one clear answer to each of them (test/brain.mjs lords); told after a fight he has won
const BEAT = {
  fen: 'Lady Maud lets you walk through her arrows. Bring more archers than she has, or horsemen beside your spears.',
  crag: 'Lord Aldous stands in shields and waits. Swords with archers behind them open his ranks.',
  vale: 'Sir Rowan lives by his horsemen. Pikes and spears stop them, with crossbows behind.',
  ember: 'Morrec comes fast and goes for your archers. Put swords or a wall of spears before them.',
  mere: 'Lady Beatrice hides her crossbows behind spears. Bring as many archers as spears of your own; a wall of spears alone gets stuck.',
  holt: 'Hester steps back and keeps shooting. Horses reach her bows before they are gone; crossbows are too slow for her.',
  tor: 'Dunstan has few men, but nearly all in mail. Crossbows go through it, with pikes to hold them off.' };
// his men from that day on: a kind named here takes the place of the number in LORDS
const MORE = { fen: { crossbow: 2 }, crag: { pike: 1.5 }, vale: { rider: 1.5 }, ember: { sapper: 0.6, crossbow: 0.25 }, mere: { crossbow: 2.5, rider: 0.7, bowman: 3.5, pike: 0.5, armoured: 0.5 }, holt: { crossbow: 0.7, pike: 0.5 }, tor: { crossbow: 1.2, pike: 1 } };
// What the last fight with you taught him: what you brought most of, and what he hires against it. Small: about one man in six.
const AGAINST = {
  horse: { fen: { pike: 2 }, crag: { pike: 1.5 }, vale: { pike: 2 }, ember: { footman: 3 }, mere: { pike: 2 }, holt: { pike: 2 }, tor: { pike: 1 }, saw: 'your horses' },
  bows: { fen: { rider: 1 }, crag: { armoured: 1 }, vale: { rider: 1 }, ember: { raider: 3 }, mere: { rider: 1 }, holt: { rider: 1 }, tor: { armoured: 1 }, saw: 'your arrows' },
  spears: { fen: { crossbow: 1.5 }, crag: { bowman: 2 }, vale: { bowman: 2 }, ember: { bowman: 1.5 }, mere: { crossbow: 1.5 }, holt: { crossbow: 1.5 }, tor: { crossbow: 1 }, saw: 'your spears' },
  swords: { fen: { crossbow: 2 }, crag: { crossbow: 1.5 }, vale: { crossbow: 1.5 }, ember: { footman: 2 }, mere: { crossbow: 1.5 }, holt: { crossbow: 1.5 }, tor: { crossbow: 1 }, saw: 'your swords' } };
const BROUGHT = { horse: ['pike', 'footman'], bows: ['rider', 'raider', 'armoured'], spears: ['crossbow', 'bowman'], swords: ['crossbow', 'footman'] };
const NAME = { pike: 'pikes', rider: 'fast riders', armoured: 'more armoured men', raider: 'more raiders', crossbow: 'crossbows', bowman: 'more bows', footman: 'more footmen' };
export function lesson(u) {
  const n = count(u); if (n < 8) return '';
  const s = (...k) => k.reduce((a, q) => a + (u[q] || 0), 0) / n;
  return s('knight', 'rider') >= 0.2 ? 'horse' : s('swords') >= 0.35 ? 'swords' : s('archer', 'crossbow') >= 0.5 ? 'bows' : s('spear', 'pike') >= 0.5 ? 'spears' : '';
}
// After a fight with you. One word about it, and not again for the same thing.
export function remember(c, l, units) {
  if (c.day < LEARN || !l.alive) return; const what = lesson(units); if (!what || l.saw?.what === what) return;
  if (l.saw && c.t - l.saw.t < 600) return;       // he does not change his whole army every ten minutes
  const hires = NAME[BROUGHT[what].find(q => AGAINST[what][l.id]?.[q])]; if (!hires) return;       // a lord with no answer of his own learns nothing
  l.saw = { what, t: c.t, told: false }; c.tell('lords', `${l.name} remembers ${AGAINST[what].saw} and hires ${hires}.`, c.places.get(l.id).p);
}
// "They have brought pikes this time." once, when it can be seen in the fight
export function brought(c, l, units) {
  if (!l?.saw || l.saw.told) return ''; const k = BROUGHT[l.saw.what].find(q => AGAINST[l.saw.what][l.id]?.[q] && units[q] >= 2); if (!k) return '';
  l.saw.told = true; return ` They have brought ${NAME[k]} this time.`;
}
export function mix_of(c, id) { const m = LORDS[id].mix; if (c.day < LEARN) return m; const o = { ...m, ...MORE[id] }, w = AGAINST[c.lords?.get(id)?.saw?.what]?.[id] || {}; for (const k in w) o[k] = (o[k] || 0) + w[k]; return o; }
const FIRST = {
  fen: 'Lady Maud has given crossbows to her men, and they learn to hide in the woods beside the roads. Send a scout with every army.',
  crag: 'Lord Aldous drives stakes into the ground before his gate and hangs a kettle of oil over it. His pikemen wait for your horses.',
  vale: 'Sir Rowan is buying fast horses. His riders will look for the road your bread comes on. A patrol or a guard keeps it open.',
  ember: 'Morrec Ember teaches his men to walk without a sound. Armies that camp near him should not sleep without scouts.',
  mere: 'Lady Beatrice has spent her tolls on crossbows and a few fast horses. They stand behind her spears and wait for you.',
  holt: 'Hester Holt sends her archers to lie in the woods beside your roads. Send a scout with every army.',
  tor: 'Dunstan Barrow has bought pikes and crossbows to go with his men in mail. They are few, and they do not step back.' };
export function lord_learns(c, l) {
  if (c.day < LEARN || l.learned) return false;
  if (!l.learn_t) { l.learn_t = c.t + [...c.lords.keys()].indexOf(l.id) * 70 + 10; return false; }
  if (c.t < l.learn_t || !l.alive) return false;
  l.learned = 1; c.tell('lords', FIRST[l.id], c.places.get(l.id).p, 'warn');
  if (l.id === 'crag') works_at_gate(c, c.places.get('crag'));
  return true;
}
// oil over the gate, stakes and a ditch before it, done by his masons one after the other
export function works_at_gate(c, pl) {
  const list = [];
  for (const g of c.land.pieces.values()) {
    if (g.place !== pl.id || g.dead || g.kind !== 'gate') continue;
    const f = g.f(), s = g.side(), side = (g.p.x - pl.p.x) * f.x + (g.p.y - pl.p.y) * f.y >= 0 ? 1 : -1, at = (out, over) => V(g.p.x + f.x * side * out + s.x * over, g.p.y + f.y * side * out + s.y * over);
    list.push({ do: 'trap', kind: 'oil', p: at(-2.5, 1.5), angle: 0 });
    for (const o of [-6, 6]) list.push({ do: 'trap', kind: 'stakes', p: at(7, o), angle: g.angle });
  }
  if (list.length) c.works.push({ place: pl.id, owner: pl.owner, list: list.map(x => ({ ...x, place: pl.id, owner: pl.owner, free: true, force: true })) });
}
// New plans against an army of yours that is out: [what, weight, army, point]
export function war_plans(c, l) {
  if (!l.learned || !l.at_war || l.id === 'crag' || c.last_war) return [];
  const pl = c.places.get(l.id), out = [];
  for (const a of c.armies.values()) {
    if (a.owner !== 'you' || a.fight || dist(a.p, pl.p) > 130 || count(a.units) < 8) continue;
    const P = a.line?.pts;
    if (l.id === 'ember' && !a.path.length) out.push(['night', 1.1, a.id, null]);
    if ((l.id === 'vale' || l.id === 'fen' || l.id === 'holt') && P?.length > 12) {
      const at = s => { const i = Math.floor(P.length / 2 * s) * 2; return V(P[i], P[i + 1]); };
      if (l.id === 'vale') { if (!a.line.cut) out.push(['cut', 1.1, a.id, at(0.5)]); }
      else for (const s of [0.5, 0.35, 0.65, 0.8]) { const w = wood_near(c, at(s)); if (w) { out.push(['lie', 1.1, a.id, w]); break; } }
    }
  }
  // a small party has to get round your army, not into it
  for (const x of out) if (x[0] === 'night' || !x[3] || clear_way(c, c.gate_of(pl, x[3]), x[3], l.id)) return [x];
  return [];
}
function clear_way(c, from, to, owner) {
  const foes = [...c.armies.values()].filter(a => a.owner !== owner && a.owner !== 'robbers' && c.hostile(a.owner, owner)); let p = from;
  for (const q of c.way(from, to, owner)) { const m = Math.max(1, Math.ceil(dist(p, q) / 5)); for (let i = 1; i <= m; i++) { const x = p.x + (q.x - p.x) * i / m, y = p.y + (q.y - p.y) * i / m; for (const a of foes) if (Math.hypot(a.p.x - x, a.p.y - y) < 13) return false; } p = q; }
  return true;
}
function wood_near(c, p) { let best = null, bd = 13; for (let i = 0; i < 24; i++) { const r = 4 + (i % 3) * 4, an = i / 24 * Math.PI * 2, q = V(Math.round(p.x + Math.sin(an) * r), Math.round(p.y + Math.cos(an) * r)); if (r < bd && c.land.ground_at(q) <= 1 && in_woods(c, q)) { bd = r; best = q; } } return best; }
export function plan_go(c, l, plan) {      // plan = one of war_plans; the army is already made
  const [what, , id, p] = plan, a = c.armies.get(l.plan.army);
  if (what === 'night') c.do({ do: 'raid', army: a.id, target: id, by: l.id }); else c.send(a, { do: 'march', p });
  l.plan.far = what; l.plan.p = p; l.plan.on = id;
}
export function plan_far(c, l, a, end) {
  const p = l.plan, away = () => { c._home(a); end(); };
  if (c.t - p.t > (p.far === 'night' ? 700 : 520) || !c.armies.has(p.on) && p.far !== 'lie') return away();
  if (p.far === 'night') { if (a.order.do !== 'night') away(); return; }
  if (a.path.length) return;
  if (p.far === 'lie' && a.order.do !== 'ambush' && !p.lay) { p.lay = 1; if (!c.do({ do: 'ambush', army: a.id, by: l.id }).ok) away(); return; }
  if (p.far === 'lie' && a.order.do !== 'ambush') return away();
}
export const PLAN_TEXT = { night: 'Wants to burn a camp of yours at night', cut: 'Wants to cut the road your bread comes on', lie: 'Has men hidden in a wood' };

// defaults for what was not there before
export function war_new(c) { c.prisoners ||= []; c.reports ||= []; c.mercy ||= 0; for (const a of c.armies.values()) army_new(a); }
export function army_new(a) { a.vet ||= {}; a.gear ||= gear0(); a.supply ??= 1; a.fed ??= 0.5; if (a.owner === 'you' && a.back === undefined) a.back = null; return a; }
