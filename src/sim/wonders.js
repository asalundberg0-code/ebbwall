// The great works: six buildings, one of a kind each, that take a kingdom years. Each is a house-kind piece on the land (so ghost, walls around it, fire,
// masons and saves know it already); its `level` 1..9 is how far it stands: 1 pegged out, 2 footings, 3-6 walls between scaffolds, 7 roof timbers, 8 roof, 9 finished.
// c.wonders = [{ kind, id, place, p 0..1, got, paused, done, ... }]. One is built at a time. Whoever holds the place holds the work and what it gives.
import { Defs } from './defs.js';
import { store0 } from './city.js';
import { joined } from './realm.js';
import { has, ART, TECH } from './research.js';
import { forget } from './upgrade.js';

let feel_add = () => {}; export const wonder_feel = f => { feel_add = f; };          // lords.js hands it in: an import would close a ring of modules
const C = Defs.CITY, clamp = (v, a, b) => v < a ? a : v > b ? b : v, no = why => ({ ok: false, why }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const w = (id, name, needs, days, whole, cost, w_, d, h, gives, line, why) => ({ id, name, needs, days, whole, cost, w: w_, d, h, gives, line, why });
// days = with all hands and goods; whole = all goods of the work; cost = what the first stones cost (from the store, when you choose the ground)
export const WONDERS = Object.fromEntries([
  w('tower', 'Great Tower', ['crane'], 9, { stone: 520, wood: 200, gold: 110 }, { stone: 60, wood: 40, gold: 30 }, 9, 9, 33, 'You see the whole land: every army, every ambush, and an enemy the moment he sets out.', 'Two hundred and twelve steps. The watchmen are paid by the step.', 'No more surprises'),
  w('arena', 'Grand Arena', ['crane', 'guilds'], 10, { stone: 460, wood: 340, gold: 160 }, { stone: 50, wood: 60, gold: 40 }, 20, 17, 7, 'Games in every season: six fighters join you without pay for their training, and everybody cheers for days.', 'Oval, so that nobody can say he sat in the corner.', 'Soldiers for free'),
  w('harbour', 'Great Harbour', ['cog'], 11, { stone: 480, wood: 460, gold: 170 }, { stone: 50, wood: 80, gold: 40 }, 18, 15, 15, 'Every morning ships bring 45 of the good you have least of, also when you are surrounded.', 'Its light is seen by ships that are not even lost.', 'You never run dry'),
  w('library', 'Great Library', ['glasses'], 12, { stone: 520, wood: 380, gold: 300 }, { stone: 50, wood: 50, gold: 60 }, 15, 13, 17, 'Your scholars study two inventions at once, each at full speed.', 'Forty thousand books, and one cat for the mice.', 'Learn twice as fast'),
  w('palace', 'Royal Palace', ['buttress'], 14, { stone: 760, wood: 420, gold: 420 }, { stone: 70, wood: 50, gold: 80 }, 22, 15, 15, 'Nobody rises against you, and every weaker lord at peace with you pays 12 gold a day.', 'One window for every day of the year. Somebody has to clean them.', 'Weaker lords pay you'),
  w('cathedral', 'Cathedral', ['arch'], 17, { stone: 980, wood: 420, gold: 320 }, { stone: 90, wood: 50, gold: 60 }, 14, 25, 30, 'The peace of God: no lord marches against you in winter. Grief is soon healed, and pilgrims bring 18 gold a day.', 'Those who laid its first stone never saw the last one.', 'Safe winters'),
].map(x => [x.id, x]));
export const KINDS = Object.keys(WONDERS), STAGES = 9, HANDS = 8, RESERVE = { stone: 60, wood: 70, gold: 60 }, MOST = { stone: 45, wood: 40, gold: 40 };
const GUESTS = 10;                       // gold a day from people who come to look at any finished work
for (const x of Object.values(WONDERS)) if (!Defs.HOUSE[x.id]) Object.defineProperty(Defs.HOUSE, x.id, { value: { name: x.name, help: x.gives, cost: x.cost, whole: x.whole, wonder: true, room: 0, gold: 0, mend: 0, city: true, hp: 520, w: x.w, d: x.d, h: x.h, ...(x.id === 'harbour' && { near: 'water' }) }, enumerable: false, configurable: true });
export const is_wonder = k => Object.hasOwn(WONDERS, k || '');
export const STEP = ['', 'The ground is pegged out', 'The footings', 'The walls rise', 'The walls rise', 'The walls rise', 'The walls are up', 'The roof timbers', 'The roof', 'Finished'];
export const stage_of = p => p >= 1 ? 9 : 1 + Math.min(7, Math.floor(p * 8));

export const piece_of = (c, W) => c.land.pieces.get(W.id);
export const owner_of = (c, W) => c.places.get(W.place)?.owner || '';
export const whole_of = (c, kind) => { const o = {}, m = has(c, 'buttress') ? ART.buttress.cost : 1; for (const k in WONDERS[kind].whole) o[k] = Math.round(WONDERS[kind].whole[k] * m); return o; };
export const days_of = (c, kind) => WONDERS[kind].days * (has(c, 'buttress') ? ART.buttress.time : 1);
export const firm = (c, W) => { const q = piece_of(c, W); return !!q && !q.dead && q.share() >= 0.5; };          // below half its strength it gives nothing until it is mended
// the finished work of this kind, if it is yours and stands firm: the one question the rules ask
export function wonder_of(c, kind) { const L = c.wonders; if (!L || !L.length) return null; for (const W of L) if (W.kind === kind && W.done && owner_of(c, W) === 'you' && firm(c, W)) return W; return null; }
export const building = c => c.wonders?.find(W => !W.done && owner_of(c, W) === 'you') || null;
// people who are at work there and at no other work
export function work_hands(c, pl) { const L = c.wonders; if (!L || !L.length) return 0; for (const W of L) if (!W.done && !W.paused && W.place === pl.id) return Math.min(HANDS, Math.floor(pl.people * 0.2)); return 0; }

// '' = the ground may be chosen, else why not. Asked for {do:'build', cmd:{do:'house', kind}}.
export function wonder_limits(c, pl, x) {
  if (x.do !== 'house' || !is_wonder(x.kind)) return '';
  const X = WONDERS[x.kind], old = c.wonders.find(W => W.kind === x.kind), now = building(c), miss = X.needs.filter(k => !has(c, k));
  if (old) return owner_of(c, old) === 'you' ? `Your ${X.name} stands at ${c.places.get(old.place).name}. There is only one.` : `The ${X.name} stands at ${c.places.get(old.place).name}. Take it.`;
  if (miss.length) return `Your builders must learn ${miss.map(k => TECH[k].name.toLowerCase()).join(' and ')} first.`;
  if (now) return `First finish your ${WONDERS[now.kind].name}. One great work at a time.`;
  if (pl.kind !== 'home' && pl.kind !== 'castle') return 'A great work stands at your home or at a castle of yours.';
  return '';
}
// The list and the land say the same again: after building, undo, redo, a sale.
export function wonder_sync(c) {
  for (const W of [...c.wonders]) if (!c.land.pieces.has(W.id)) { c.wonders.splice(c.wonders.indexOf(W), 1); const pl = c.places.get(W.place); if (pl.owner === 'you' && !W.done) for (const k in W.got) pl.store[k] += Math.max(0, W.got[k] - WONDERS[W.kind].cost[k] * (1 - W.p) - whole_of(c, W.kind)[k] * W.p); }
  for (const q of c.land.pieces.values()) if (q.kind === 'house' && is_wonder(q.sub) && !c.wonders.some(W => W.id === q.id)) {
    const F = WONDERS[q.sub].cost; c.wonders.push({ kind: q.sub, id: q.id, place: q.place, p: (q.level - 1) / 8, got: { stone: F.stone, wood: F.wood, gold: F.gold }, paused: false, done: q.level >= 9, t0: c.t, sent: 0, turn: 0, rival: '', rival_t: 0, told: 0, wait: '' });
    if (q.level < 9) c.tell('wonder', `The ground for your ${WONDERS[q.sub].name} is pegged out at ${c.places.get(q.place).name}. Carts will bring what it needs.`, q.p, 'good');
  }
}

// ---------------------------------------------------------------- goods and carts
function load_up(c, W, pl) {
  const S = pl.store, need = whole_of(c, W.kind), g = {}; let n = 0, left = 0;
  if (!joined(c, pl)) return 'It is cut off: nothing comes in';
  for (const k in need) { const free = S[k] - RESERVE[k], miss = need[k] - W.got[k] - road_of(c, W, k), ahead = need[k] * (W.p + 0.22) - W.got[k] - road_of(c, W, k); g[k] = Math.floor(clamp(Math.min(miss, MOST[k], Math.max(0, ahead)), 0, Math.max(0, free))); if (miss < 1) g[k] = 0; else left += miss; n += g[k]; }
  if (n < Math.min(8, left) || n < 1) return '';        // the last few stones may come on a small cart
  // the places of the kingdom take turns, so that the roads are full of carts; what comes from this very place is carried over the yard
  const from = c._list().filter(q => q !== pl && q.owner === 'you' && !q.siege && joined(c, q) && dist(q.p, pl.p) < 260);
  for (const k in g) S[k] -= g[k];
  W.turn = (W.turn || 0) + 1;
  if (from.length && W.turn % 3 !== 0) { const q = from[W.turn % from.length], k = c.send_cart(q, pl, g); k.work = W.id; } else for (const k in g) W.got[k] += g[k];
  return '';
}
function road_of(c, W, g) { let n = 0; for (const k of c.carts.values()) if (k.work === W.id) n += k.goods[g] || 0; return n; }
// a cart with stones for the work has come in
export function wonder_cart(c, k) { const W = c.wonders.find(x => x.id === k.work), to = c.places.get(k.to), S = !W || W.done ? to.store : W.got; for (const g in k.goods) if (k.goods[g]) S[g] = (S[g] || 0) + k.goods[g]; }
// the good it waits for, or ''
export function lacks(c, W) { const need = whole_of(c, W.kind); let worst = '', v = 1e-6; for (const k in need) { const d = need[k] * Math.min(1, W.p + 0.004) - W.got[k]; if (d > v) { v = d; worst = k; } } return worst; }
export function speed_of(c, W) { const pl = c.places.get(W.place), h = work_hands(c, pl) / HANDS; return W.paused || W.done || pl.siege || !firm(c, W) ? 0 : h * (c.season === 3 ? 0.7 : 1) * (pl.hero === 'bram' ? 1.25 : 1); }
// seconds until it stands, if goods come in time
export const time_left = (c, W) => { const v = speed_of(c, W); return v > 0 ? (1 - W.p) * days_of(c, W.kind) * C.day / v : Infinity; };

// ---------------------------------------------------------------- once a second
export function wonder_step(c) {
  if (!c.wonders.length) return;
  for (const W of [...c.wonders]) {
    const q = piece_of(c, W), pl = c.places.get(W.place), X = WONDERS[W.kind]; if (!q) { wonder_sync(c); continue; }
    if (W.owner !== pl.owner) { if (W.owner !== undefined && W.done) c.tell('wonder', pl.owner === 'you' ? `The ${X.name} of ${pl.name} is yours now.` : `The ${X.name} of ${pl.name} belongs to ${c.who(pl.owner)} now.`, q.p, pl.owner === 'you' ? 'good' : 'bad'); W.owner = pl.owner; }
    if (pl.owner !== 'you') { const l = c.lords.get(pl.owner); if (l && W.done) l.gold += 24 / C.day; continue; }
    const ok = firm(c, W);
    if (ok) W.hurt = 0; else if (!W.hurt) { W.hurt = 1; c.tell('wonder', `Your ${X.name} is badly damaged. ${W.done ? 'It gives nothing' : 'The work stands still'} until it is mended.`, q.p, 'bad'); }
    if (W.done) { if (ok) power_step(c, W, pl, q); continue; }
    envy_step(c, W, pl, q);
    if (W.paused || pl.siege || !ok || c.fights.some(f => f.place === pl.id)) { W.wait = W.paused ? 'You told them to rest' : pl.siege ? 'Nobody builds while you are surrounded' : !ok ? 'It must be mended first' : 'They have taken up arms'; continue; }
    if (c.t - W.sent >= 11) { W.sent = c.t; W.cut = load_up(c, W, pl); }
    const v = speed_of(c, W), miss = lacks(c, W);
    W.wait = miss ? W.cut || `They wait for ${miss}` : v <= 0 ? 'Nobody is free to work there' : '';
    if (miss) { if (!W.wait_t) W.wait_t = c.t; if (c.t - W.wait_t > C.day && c.t - (W.told || 0) > 3 * C.day) { W.told = c.t; c.tell('wonder', `The work on your ${X.name} stands still: there is not enough ${miss}.`, q.p, 'warn'); } continue; }
    W.wait_t = 0; if (v <= 0) continue;
    const was = stage_of(W.p); W.p = Math.min(1, W.p + v / (days_of(c, W.kind) * C.day)); const now = stage_of(W.p);
    if (now !== was) rise(c, W, pl, now);
  }
}
function rise(c, W, pl, lv) {
  const X = WONDERS[W.kind]; forget(c.land, new Set([W.id]), true); c.land.set_level(W.id, lv); c._stands.delete(pl.id); const q = piece_of(c, W);
  if (lv < 9) { if ([3, 7].includes(lv)) c.tell('wonder', lv === 3 ? `The walls of your ${X.name} rise at ${pl.name}. People stop to look.` : `Your ${X.name} gets its roof.`, q.p, 'good'); return; }
  W.done = true; W.done_t = c.t; W.wait = ''; W.got = store0(); c.count.wonders = (c.count.wonders || 0) + 1;
  for (const o of c._list()) if (o.owner === 'you' && o.kind !== 'site') { o.joy = 20; o.joy_why = `The feast for the ${X.name}`; }
  for (const l of c.lords.values()) if (l.alive) feel_add(c, l.id, 'work', `Came to see your ${X.name}`, 6);
  c.tell('wonder_done', `Your ${X.name} is finished. The whole kingdom feasts. ${X.gives}`, q.p, 'good'); c.news.at(-1).wonder = W.kind;
}
// Those who look on with envy: one lord says it aloud, and a day later he may come.
export const ENVY = { at: 0.4, wait: 1, long: 4 };      // days
function envy_step(c, W, pl, q) {
  if (W.rival || W.p < ENVY.at || c.last_war === 2) return;
  let best = null, v = 25; for (const l of c.lords.values()) { if (!l.alive || l.truce > c.t || c.places.get(l.id)?.owner !== l.id) continue; const x = l.feel + dist(c.places.get(l.id).p, pl.p) * 0.12; if (x < v) { v = x; best = l; } }
  W.rival = best ? best.id : '-'; W.rival_t = c.t;
  if (best) { feel_add(c, best.id, 'envy', `Envious of your ${WONDERS[W.kind].name}`, -14); c.tell('warn', `${best.name} cannot bear to look at your ${WONDERS[W.kind].name}. In a day or two there may be an army at ${pl.name}. A gift or a truce would calm things.`, q.p, 'warn'); }
}
// How much more a lord wants this place because of what stands or rises there. lords.js asks.
export function wonder_pull(c, l, q) { for (const W of c.wonders || []) if (W.place === q.id) { if (W.done) return 1.25; const t = c.t - W.rival_t; return W.rival === l.id && t > ENVY.wait * C.day && t < (ENVY.wait + ENVY.long) * C.day ? 2.6 : 1.3; } return 1; }
export const wonder_angry = (c, l, q) => (c.wonders || []).some(W => W.place === q.id && !W.done && W.rival === l.id && c.t - W.rival_t > ENVY.wait * C.day && c.t - W.rival_t < (ENVY.wait + ENVY.long) * C.day);
export const holy_peace = c => c.season === 3 && c.last_war !== 2 && !!wonder_of(c, 'cathedral');

// ---------------------------------------------------------------- what the finished ones do
export const ARENA = { men: 6, joy: 12 }, SHIP = 45, TRIBUTE = 12;
function power_step(c, W, pl, q) {
  if (W.kind === 'arena') { const s = Math.floor(c.day / C.season); if (W.season === undefined) W.season = s; if (s !== W.season) { W.season = s;
    const n = Math.min(ARENA.men, Math.max(0, c.room_left())), kinds = c.year > 2 ? ['swords', 'spear', 'archer'] : ['spear', 'archer', 'swords'], u = {};
    for (let i = 0; i < n; i++) u[kinds[i % 3]] = (u[kinds[i % 3]] || 0) + 1; for (const k in u) { pl.garrison[k] = (pl.garrison[k] || 0) + u[k]; pl.vet ||= {}; pl.vet[k] = (pl.vet[k] || 0) + u[k] * Defs.WAR.rank.from[1]; }
    for (const o of c._list()) if (o.owner === 'you' && o.kind !== 'site') { if (o.joy < ARENA.joy) { o.joy = ARENA.joy; o.joy_why = 'The games in the arena'; } }
    c.tell('games', n ? `The games of ${c.season_name} at ${pl.name}: ${n} fighters ask to serve you.` : 'The games are held, and everybody cheers. Fighters would join you, but there are no beds for them.', q.p, 'good'); } }
  if (W.kind === 'harbour') { if (W.day === undefined) W.day = c.day; if (c.day !== W.day) { W.day = c.day; const S = pl.store, cap = k => k === 'food' ? pl.cap.food : pl.cap.goods; let g = 'wood', v = 9; for (const k of ['food', 'wood', 'stone', 'iron']) { const x = S[k] / Math.max(1, cap(k)) + (k === 'iron' && S.iron > 60 ? 1 : 0); if (x < v) { v = x; g = k; } } const n = Math.min(SHIP, Math.max(0, cap(g) - S[g])); S[g] += n; W.good = g; W.brought = (W.brought || 0) + n; } }
}
// the part of a day's sums that great works add: city.js flows()
export function wonder_flow(c, pl, f, R, note) {
  const L = c.wonders; if (!L || !L.length || pl.kind === 'site') return;
  const put = (text, n) => { if (!n) return; f.gold += n; if (R) note(R, 'gold', text, n); };
  for (const W of L) if (W.done && W.place === pl.id && firm(c, W) && !pl.siege) { put(`People come to see the ${WONDERS[W.kind].name}`, GUESTS); if (W.kind === 'cathedral') put('Pilgrims', 18); if (W.kind === 'palace') { const n = vassals(c).length; put(`${n} ${n === 1 ? 'lord pays' : 'lords pay'} you respect`, n * TRIBUTE); } }
}
export function vassals(c) { const mine = your(c), L = []; for (const l of c.lords.values()) if (l.alive && !l.at_war && c.places.get(l.id)?.owner === l.id) { let n = 0; for (const k in c.places.get(l.id).garrison) n += c.places.get(l.id).garrison[k]; for (const a of c.armies.values()) if (a.owner === l.id) for (const k in a.units) n += a.units[k]; if (n < mine) L.push(l.id); } return L; }
const your = c => c.soldiers();
export function wonder_mood(c, pl, add) { const L = c.wonders; if (!L || !L.length) return; for (const W of L) if (W.done && W.place === pl.id && firm(c, W)) add(`Proud of the ${WONDERS[W.kind].name}`, 5); }
// more people settle where there is something to see
export function wonder_grow(c, pl) { let n = 0; for (const W of c.wonders || []) if (W.done && W.place === pl.id && firm(c, W)) n += 3; return n; }
// A storm at the place leaves its marks on the work, on scaffolds more than on stone.
export function wonder_fight(c, f, win) {
  if (f.kind !== 'storm') return;
  for (const W of c.wonders || []) if (W.place === f.place) { const q = piece_of(c, W); if (!q || q.dead) continue; q.hp = Math.max(q.hp_max * 0.05, q.hp - q.hp_max * (win === 1 ? 0.3 : 0.12) * (W.done ? 0.6 : 1.3)); c.land.rev++; if (!W.done) W.p = Math.max(0, W.p - 0.02); if (win === 0 && owner_of(c, W) === 'you') c.places.get(f.place).mending = true; }
}

// ---------------------------------------------------------------- orders: {do:'wonder', kind, what: 'rest' | 'go' | 'stop'}
export const wonder_ops = {
  wonder(c, cmd, by) {
    const W = by === 'you' && c.wonders.find(x => x.kind === cmd.kind && owner_of(c, x) === 'you');
    if (!W) return no('You have no great work like that.');
    if (W.done) return no('It is finished.');
    if (cmd.what === 'rest') return W.paused ? no('They rest already.') : { ok: true, cost: {}, act: () => { W.paused = true; W.wait = 'You told them to rest'; } };
    if (cmd.what === 'go') return !W.paused ? no('They are at work.') : { ok: true, cost: {}, act: () => { W.paused = false; W.wait = ''; } };
    if (cmd.what === 'stop') { const pl = c.places.get(W.place); if (pl.siege || c.fights.some(f => f.place === pl.id)) return no('Not while enemies are at the gate.'); const r = c.land_do(pl, { do: 'sell', id: W.id }, true); if (!r.ok) return r; return { ok: true, why: 'What stands is taken down. About half of its goods come back.', cost: r.cost, act: () => { c.land_do(pl, { do: 'sell', id: W.id }); forget(c.land, new Set([W.id]), true); wonder_sync(c); } }; }
    return no('What shall they do?');
  },
};
