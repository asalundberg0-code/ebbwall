// The long campaign: one land, your city, rival lords. step() is one twentieth of a second. do() is the one door for everybody.
import { upgrade_ops, upgrade_step, upgrade_history, restore_builders, change_owner, horses, watch } from './upgrade.js';
import { RULES, VALLEY } from './marches.js';
import { Defs } from './defs.js';
import { GOODS, make_place, city_step, all_trades, flows, alone, stands, beds, count, plural, store0, advice, take_food } from './city.js';
import { make_lords, lord_step, fresh, talk, answer, lords_after_fight, lords_after_take, feel_add, power, league_step, share_step } from './lords.js';
import { goal_step, happen_step, GOALS } from './goals.js';
import { find } from './first.js';
import { makeLand, loadLand } from './land.js';
import { build_castle } from './castles.js';
import { shoot_second, stand_off, before, HOLDS } from './watch.js';
import { resolve, works, Q } from './quick.js';
import { record } from './explain.js';
import { make_folk, person_order, folk_price } from './people.js';
import { folk_step, folk_after_fight, marry_order, raise_order, heir_order, lead_order } from './family.js';
import { feast_order } from './feast.js';
import { tales0 } from './tales.js';
import { even, even_all, rests, FIELDS } from './food.js';
import { link, relink, joined, linked, limits, olds, extras, VILLAGE } from './realm.js';
import { far_young, far_begin, far_step, far_battle, far_plus, far_show, far_ready, far_behind, far_pack, set_off, GAP as APART } from './far.js';
import * as Walls from './walls.js';
import { roads_step, set_free, roads_new, redo_of, barred, no_way, at_door, raid_outside, near_field, stand_points, cart_stuck, cart_way, cart_in } from './roads.js';
import { council_step, council_order, council_wake } from './council.js';
import { hard, level_order } from './difficulty.js';
import { endless_step, is_host, foe_name } from './endless.js';
import { research_new, research_step, research_ops, spoils_of, carried_home, cart_speed, buy_price, sell_price, ART, has as knows } from './research.js';
import { wonder_step, wonder_ops, wonder_limits, wonder_sync, wonder_cart, wonder_fight, wonder_of } from './wonders.js';
import { war_ops, raid_target, side_war, vet_move, vet_drop, vet_after, vet_tidy, gear_mix, gear0, army_new, war_new, supply_second, watch_second, fall_back, after_raid, fight_report, guess_of, prisoners_step, place_war, spotted, brought, gives_way, KEEPS, LEARN } from './war.js';

const C = Defs.CITY, DT = 0.05, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), V = (x, y) => ({ x, y });
export { power, count, GOALS };
// What the campaign is made of. Tests may put other things in here.
// far: your own fights are fought out of sight (far.js) when nobody watches; without it, and for the lords among themselves, the sums of quick.js decide.
export const parts = { makeLand, loadLand, build_castle, resolve, Battle: null, far: true };

export const WEIGHT = RULES.weight;
export const NEAR = 32;                      // tiles: an enemy this close to a place is a danger to it
const SOLDIERS = ['archer', 'spear', 'swords', 'knight', 'mason', 'crew', 'crossbow', 'pike', 'rider', 'scout', 'sapper'];
const HEROES = [
  { id: 'ysolt', name: 'Ysolt', skill: 'The captain', help: 'Soldiers near her hold their nerve.' },
  { id: 'bram', name: 'Bram', skill: 'The builder', help: 'Engines are built twice as fast, and walls are mended sooner.' },
  { id: 'wren', name: 'Wren', skill: 'The scout', help: 'Sees armies from far away and leads attacks at night.' }];
const add = (into, from, m = 1) => { for (const k in from) if (from[k]) into[k] = (into[k] || 0) + from[k] * m; return into; };
const clean = u => { for (const k in u) if (!(u[k] > 0)) delete u[k]; return u; };
const no = why => ({ ok: false, why });

export class Campaign {
  constructor(seed = 1, blank = false) {
    this.seed = seed; this.n = 0; this.t = 0; this._rng = (seed * 2654435761) >>> 0;
    this.next = 1; this.day = 0; this.weather = 'clear'; this.weather_t = 300;
    this.places = new Map(); this.armies = new Map(); this.carts = new Map(); this.lords = new Map(); this.heroes = new Map();
    this.fights = []; this.works = []; this.asks = []; this.news = []; this.flags = {}; this.league = null;
    this.count = { raised: 0, better: 0, won: 0, lost: 0, taken: 0, fell: 0, robbed: 0, carts: 0, stormed: 0, starved: 0, joined: 0, gifts: 0 };
    this.goal_n = 0; this.goals_done = {}; this.goal = null; this.share = 0; this.last_war = 0; this.over = ''; this.play_on = false; this.auto = false; this.before_fight = null; this.held = { castles: 0, of: 0 };
    this.prisoners = []; this.reports = []; this.mercy = 0; this.council = null; this.level = 'normal'; this.endless = null; this.wonders = []; research_new(this);
    this._fresh();
    if (blank) return;
    this.land = parts.makeLand(seed);
    for (const q of this.land.places.values()) this.places.set(q.id, make_place(q));
    for (const h of HEROES) this.heroes.set(h.id, { ...h, level: 1, xp: 0, hurt: 0, dead: false, army: 0, place: 'home' });
    const h = this.places.get('home');
    h.owner = h.first = 'you'; h.people = 40; h.mood = 60; h.garrison = { archer: 6, spear: 6, mason: 1 }; h.hero = 'ysolt';
    h.store = { food: 230, wood: 260, stone: 160, iron: 12, gold: 180 };
    for (const pl of this.places.values()) if (pl.kind === 'village') pl.old = olds(this, pl);
    this._own(h, 'you');
    make_lords(this);
    this.tales = tales0(this); make_folk(this);
    share_step(this); goal_step(this);
    for (const pl of this.places.values()) this._place_step(pl, 0.001);
    this.tell('goal', 'A small keep, a few huts, forty people. Make it grow.', h.p, 'good');
    this._warm();
  }
  // in_parts: the game asks for it. A fight that becomes a real one is then set up over a few pictures, see make().
  _fresh() { this._stands = new Map(); this._grid = null; this._look = null; this._rim_at = -1; this.in_parts = false; this.making = null; this._in_step = false; this._far = new Map(); }

  // ---------------------------------------------------------------- small helpers
  rnd() { const a = this._rng = (this._rng + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.rnd(); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  get hour() { return (this.t / C.day * 24 + C.start_hour) % 24; }
  get season() { return Math.floor(this.day / C.season) % 4; }
  get season_name() { return C.seasons[this.season]; }
  get year() { return Math.floor(this.day / (C.season * 4)) + 1; }
  get night() { const h = this.hour; return h < 5.5 || h > 20.5; }
  tell(e, text, p = null, kind = '') { this.news.push({ e, text, p: p ? V(p.x, p.y) : null, kind, good: kind === 'good', t: this.t }); if (this.news.length > 300) this.news.shift(); this.last_news = this.t; }
  who(owner) { return owner === 'you' ? 'You' : this.lords.get(owner)?.name || is_host(owner) && foe_name(this, owner) || 'Robbers'; }
  mine(kind) { return [...this.places.values()].filter(q => q.owner === 'you' && (!kind || q.kind === kind)); }
  hostile(a, b) {
    if (a === b) return false;
    if (a === 'robbers' || b === 'robbers' || is_host(a) || is_host(b)) return true;
    if (!a || !b) return false;
    if (a === 'you' || b === 'you') { const l = this.lords.get(a === 'you' ? b : a); return !!l && l.at_war; }
    if (this.last_war === 2) return false;
    return (this.lords.get(a)?.foes[b] || 0) > 0;
  }
  // How much its walls are worth to the defenders: 1 = open ground, 5 and more = a great castle.
  wall_of(pl) {
    const key = this.land.rev;
    this._walls ||= new Map();
    const o = this._walls.get(pl.id);
    if (o && o.key === key) return o.v;
    const v = this.worth_of(works(this.land, pl.id));
    this._walls.set(pl.id, { key, v });
    return v;
  }
  worth_of(w) { const S = Q.storm; return w.len < 25 ? 1 : clamp(Math.exp((w.reinforced || 0) + S.wall + S.stone * w.stone + S.high * (w.high - 2.2) + S.tower * Math.min(16, w.towers) + S.trap * w.traps - 0.45), 1, 12); }      // the same sums as quick.js, for a comer who brings ladders and a ram
  strength_at(pl) { let u = add({}, pl.garrison), h = pl.hero; for (const a of this.armies.values()) if (a.owner === pl.owner && a.owner && !a.fight && Walls.beside(this.land, pl, a.p)) { add(u, a.units); h ||= a.hero; } add(u, { spear: this.levy_of(pl) }); return power(u, {}, h && this.heroes.get(h)) * this.wall_of(pl); }
  // When a city of yours is stormed, some of its people take up spears and stand on the walls.
  // A lord's own household does the same for him.
  levy_of(pl) { if (pl.kind === 'castle' && pl.owner === pl.id && !pl.levy) return 12 + 4 * (pl.level || 1); return pl.owner === 'you' && (pl.kind === 'home' || pl.kind === 'castle' || pl.kind === 'village' && extras(pl) > 6) && pl.people > 30 && !pl.levy ? Math.min(90, Math.floor(pl.people * (pl.mood > 35 ? 0.1 : 0.04) * (1 + (stands(this, pl).up?.levy || 0) / 100))) : 0; }
  danger_near(pl) { for (const a of this.armies.values()) if (a.seen && this.hostile(a.owner, pl.owner) && (dist(a.p, pl.p) < NEAR || before(this, pl, a.p))) return true; return false; }
  // Where an army stands when it leaves or reaches a place: where the road begins, outside; before a real gate, the nearest to `from`, when walls stand round that spot.
  gate_of(pl, from = null, owner = pl.owner) { return Walls.before(this.land, pl, from, owner); }
  // Never through a wall. When there is no way it ends as near as they get, and .blocked is set.
  way(from, to, owner = 'you') { if (Walls.has_ways(this.land)) return Walls.way(this.land, from, to, owner); const w = this.land.road_path(from, to, owner) || []; const o = w.map(q => V(q.x, q.y)); while (o.length && dist(o[0], from) < 0.5) o.shift(); if (!o.length || dist(o.at(-1), to) > 0.6) o.push(V(to.x, to.y)); return o; }
  // The same as the way of an army or a cart from now on. a.blocked = it does not get them there.
  _walk(a, to) { set_free(this, a); const w = this.way(a.p, to, a.owner); if (w.blocked) a.blocked = 1; else if (a.blocked) a.blocked = 0; return a.path = w; }
  _clear(p, q, owner = null) { return !Walls.has_ways(this.land) || (this.land.ways(), Walls.clear(this.land, p, q, owner)); }
  _sight(p, q) { return !Walls.has_ways(this.land) || (this.land.ways(), Walls.sight(this.land, p, q)); }
  static length(from, path) { let l = 0, p = from; for (const q of path) { l += dist(p, q); p = q; } return l; }
  eta(a) { return Campaign.length(a.p, a.path) / Math.max(0.3, a.speed || 1.7); }

  // The first look for a way is slow. It is done while the game loads, not while it runs.
  _warm() { const at = this.gate_of(this.places.get('home')); for (const pl of this.places.values()) if (pl.kind === 'castle') this.land.road_path(at, this.gate_of(pl), 'you'); }

  // ---------------------------------------------------------------- one step
  step() {
    if (this.over === 'lost' || (this.over && !this.play_on)) return;
    this.make(); this._in_step = true;
    this._step(); link(this); even_all(this);
    this._in_step = false;
  }
  _step() {
    const n = ++this.n; this.t = n * DT;
    roads_step(this);
    for (const a of this.armies.values()) this._move(a);
    for (const k of this.carts.values()) this._move_cart(k);
    for (const f of this.fights) if (f.battle) this._fight_step(f); else if (this.making?.f === f) this.making.owed++; else if (f.far && !f.ready) f.ready = far_step(this, f);
    upgrade_step(this);
    const k = n % 20;
    if (k === 0) { this._clock(); record(this); }
    else if (k === 1) { folk_step(this); prisoners_step(this); }
    else if (k === 3 || k === 13) this._meet();
    else if (k === 5) { for (const a of [...this.armies.values()]) this._army_second(a); }
    else if (k === 6) research_step(this);
    else if (k === 8) wonder_step(this);
    else if (k === 7) this._fights();
    else if (k === 9) this._see();
    else if (k === 11) { share_step(this); league_step(this); goal_step(this); }
    else if (k === 14) shoot_second(this);
    else if (k === 15) { happen_step(this); council_step(this); endless_step(this); }
    else if (k === 4 || k === 16) this.land.ready();
    if (k === 12 && !this.fights.length) this.land.ready_gap?.();
    else if (k === 17) this._auto_carts();
    if (n % 4 === 1 && this.works.length) this._work();
    // places in turn, each every two seconds; lords every four
    if (n % 2 === 0) { const i = (n % 40) / 2, pl = this._list()[i]; if (pl) this._place_step(pl, 2); const j = i + 20; if (this._list()[j]) this._place_step(this._list()[j], 2); }
    if (n % 20 === 19) {
      const L = this._llist ||= [...this.lords.values()];
      for (let i = Math.floor(n / 20) % 4; i < L.length; i += 4) lord_step(this, L[i], 4);
    }
  }
  _fight_step(f) { f.battle.step(); if (f.battle.over !== '') f.ready = true; else if (f.battle.tick % 100 === 0) this._still(f); }
  // A lord's castle grows stone by stone: build_castle says what to do, and _work does one of those orders at a time.
  build_up(pl) {
    const land = this.land, list = [];
    land.do = cmd => { list.push(cmd); return { ok: true, pieces: [], gone: [] }; };
    try { parts.build_castle(land, pl.id, null, pl.level); } finally { delete land.do; }
    this.works.push({ place: pl.id, owner: pl.owner, list });
  }
  _work() {
    const w = this.works[0], pl = this.places.get(w.place);
    if (!w.list.length || pl.owner !== w.owner) { this.works.shift(); return; }
    if (this.fights.some(f => f.place === pl.id)) return;
    this.land.do(w.list.shift());
    this.land._edits = this.land._edits.filter(e => e.place !== pl.id);
  }
  _list() { return this._pl ||= [...this.places.values()]; }

  _clock() {
    const d = Math.floor((this.t + C.start_hour / 24 * C.day) / C.day);
    if (d !== this.day) {
      const was = this.season;
      this.day = d; this.land.after_siege(this.pick(this.mine().filter(q => q.kind !== 'site')).id); this.land.regrow(1);
      for (const h of this.heroes.values()) if (h.hurt > 0) { h.hurt--; if (!h.hurt && !h.dead) this.tell('hero', `${h.name} is well again.`, null, 'good'); }
      if (this.season !== was) {
        const S = this.season;
        this.tell('season', ['Spring is here. Seeds go into the ground.', 'Summer. The roads are dry: a good time to march.', 'Autumn. The harvest comes in now, and only now.', 'Winter. Nothing grows and every home burns wood.'][S], null, S === 3 ? 'warn' : '');
        const h = this.places.get('home');
        if (S === 3 && h.food_days < 3) this.tell('warn', 'Your food will not last the winter. Buy some, or send hungry soldiers to eat elsewhere.', h.p, 'warn');
      } else if (this.day % 3 === 2 && this.season === 2) {
        const h = this.places.get('home'); let need = 0; for (const q of joined(this, h) ? linked(this) : [h]) if (q.kind !== 'site') need -= flows(this, q, stands(this, q), null, 3).f.food;      // what winter work cannot bring
        if (h.store.food < need * 3) this.tell('warn', `Winter comes tomorrow. You have food for ${Math.max(0, h.store.food / need).toFixed(0)} days and winter lasts three. Small rations would stretch it.`, h.p, 'warn');
      }
    }
    if (this.t > this.weather_t) {
      const S = this.season, r = this.rnd(), was = this.weather;
      this.weather = was !== 'clear' ? 'clear' : S === 3 ? (r < 0.7 ? 'snow' : 'mist') : S === 1 ? (r < 0.75 ? 'rain' : 'mist') : r < 0.6 ? 'rain' : 'mist';
      this.weather_t = this.t + (this.weather === 'clear' ? this.range(200, 420) : this.range(60, 130));
      if (this.weather === 'snow') this.tell('snow', 'It is snowing. Everyone marches slower.', null);
    }
  }

  _place_step(pl, dt) {
    if (pl.owner === 'you') city_step(this, pl, dt);
    else {
      const d = dt / C.day;
      if (pl.kind === 'village') { pl.people = Math.min(34, pl.people + d); if (!pl.owner && !pl.siege) { const cap = pl.militia, u = pl.garrison; if (count(u) < cap && this.rnd() < d * 4) u[this.rnd() < 0.5 ? 'spear' : 'archer'] = (u[this.rnd() < 0.5 ? 'spear' : 'archer'] || 0) + 1; } pl.mood += clamp(58 - pl.mood, -20 * d, 20 * d); }
    }
    this._siege_step(pl, dt);
    this._unrest(pl, dt);
    vet_tidy(pl); if (pl.owner === 'you') place_war(this, pl, dt);
  }

  _siege_step(pl, dt) {
    const s = pl.siege;
    if (!s) return;
    const a = this.armies.get(s.army), d = dt / C.day;
    if (!a || a.order?.do !== 'surround' || (!Walls.by(this.land, pl, a.p, 14) && !before(this, pl, a.p))) { if (!a?.fight) { pl.siege = null; if (s.by === 'you' || pl.owner === 'you') this.tell('siege', `${pl.name} is no longer surrounded.`, pl.p, pl.owner === 'you' ? 'good' : ''); } return; }
    if (a.fight) return;
    s.food -= d;
    pl.food_days = pl.owner === 'you' ? pl.food_days : Math.max(0, s.food);
    const inside = power(pl.garrison), out = power(a.units);
    if (count(pl.garrison) > 5 && pl.owner !== 'you' && inside > out * 0.95 && this.rnd() < d * 3) return this._begin('sally', pl, [a], [], a.p, true);
    if (pl.owner === 'you' ? (pl.id !== 'home' && pl.hungry > 0.4) : s.food <= 0) {
      this.tell('taken', pl.owner === 'you' ? `${pl.name} had nothing left to eat and opened its gate.` : `${pl.name} is starving. The gate opens without a fight.`, pl.p, pl.owner === 'you' ? 'bad' : 'good');
      this.count.starved++;
      const lost = pl.garrison; pl.garrison = {}; pl.siege = null;
      if (this.lords.has(pl.owner)) for (const k in lost) lost[k] = 0;
      this._take(pl, a.owner, a);
    }
  }

  // Places ruled hard, or badly, rise in the end. A local in charge may change sides.
  _unrest(pl, dt) {
    if (pl.owner !== 'you' || pl.id === 'home' || pl.kind === 'site' || pl.siege) return;
    if (wonder_of(this, 'palace')) { pl.unrest = 0; pl.warned = false; return; }
    const d = dt / C.day, men = count(pl.garrison);
    if (pl.rule === 'local') {
      const pull = [...this.lords.values()].find(l => l.alive && l.at_war && l.id === pl.first);
      if (pl.mood < 38 || (pull && men < 4)) pl.unrest += d * 0.22; else pl.unrest = Math.max(0, pl.unrest - d * 0.3);
    } else if (pl.mood < 28 && men * 4 < pl.people) pl.unrest += d * (pl.rule === 'hard' ? 0.55 : 0.35);
    else pl.unrest = Math.max(0, pl.unrest - d * 0.35);
    if (pl.unrest > 0.45 && !pl.warned) { pl.warned = true; this.tell('warn', pl.rule === 'local' ? `The headman of ${pl.name} talks to your enemies. Send soldiers or a gift.` : `${pl.name} is close to revolt. More soldiers, lower tax or a kinder rule would calm it.`, pl.p, 'warn'); }
    if (pl.unrest < 0.2) pl.warned = false;
    if (pl.unrest < 1) return;
    pl.unrest = 0.3;
    if (pl.rule === 'local') {
      const to = this.lords.get(pl.first)?.alive ? pl.first : '';
      this.tell('revolt', `${pl.name} has gone over to ${to ? this.who(to) : 'nobody but itself'}. Your headman opened the gate.`, pl.p, 'bad');
      this._lose(pl, to); return;
    }
    const rebels = { spear: Math.round(pl.people * 0.22), archer: Math.round(pl.people * 0.1) };
    if (power(rebels) * this.range(0.7, 1.3) > power(pl.garrison) * 1.25) { this.tell('revolt', `${pl.name} rose against you and threw your soldiers out.`, pl.p, 'bad'); this._lose(pl, ''); }
    else { pl.grief += 12; pl.unrest = 0; pl.people = Math.max(10, pl.people - 4); for (const k in pl.garrison) pl.garrison[k] = Math.floor(pl.garrison[k] * 0.8); this.tell('revolt', `${pl.name} rose against you. Your soldiers put it down.`, pl.p, 'bad'); }
  }
  _lose(pl, to) { this._free_hero(pl); this._own(pl, to); pl.garrison = to ? { spear: 8, archer: 4 } : { spear: 7, archer: 5 }; pl.rule = ''; pl.siege = null; pl.queue = []; this.count.fell++; share_step(this); }
  _free_hero(pl) { if (pl.hero) { const h = this.heroes.get(pl.hero); h.place = 'home'; h.hurt = Math.max(h.hurt, 1); pl.hero = ''; } }
  _own(pl, owner) { if (pl.owner !== owner) change_owner(this, pl); pl.owner = owner; const q = this.land.places.get(pl.id); if (q) q.owner = owner; link(this); for (const x of this.land.pieces.values()) if (x.place === pl.id) { this.land.rev++; break; } }

  // ---------------------------------------------------------------- armies on the land
  _move(a) {
    a.q.x = a.p.x; a.q.y = a.p.y;
    if (a.fight || !a.path.length || a.hold > this.t) return;
    let left = a.speed * DT;
    while (left > 0 && a.path.length) {
      const g = a.path[0], d = dist(a.p, g);
      if (d <= left) { a.p.x = g.x; a.p.y = g.y; a.path.shift(); left -= d; } else { const m = left / d; a.p.x += (g.x - a.p.x) * m; a.p.y += (g.y - a.p.y) * m; left = 0; }
      if (barred(this, a)) return;
    }
    if (!a.path.length && !no_way(this, a)) this._arrive(a);
  }
  speed_of(a) {
    const u = a.units, foot = Object.keys(u).some(k => u[k] > 0 && k !== 'knight' && k !== 'rider'), e = a.engines, heavy = e.tower || e.thrower ? 0.7 : e.ram ? 0.82 : 1;
    let v = 1.6 * (foot ? 1 : 2) * (count(e) ? heavy : 1);
    const g = this.land.ground_at(a.p);
    if (g === 7 || g === 8) v *= RULES.road; else if (g === 4) v *= 0.6;
    if (this.season === 3) v *= 0.85; if (this.weather === 'snow') v *= 0.85; if (this.weather === 'rain') v *= 0.93;
    if (a.hero === 'wren') v *= 1.12;
    v *= 1 - Defs.WAR.supply.speed * (1 - (a.supply ?? 1));
    return v;
  }
  _arrive(a) {
    const o = a.order || {}, pl = o.place ? this.places.get(o.place) : null;
    a.camp = true;
    if (a.step) { a.step = 0; if (o.do === 'camp' || o.do === 'surround') return; }       // they only stepped out of bowshot
    if (o.do === 'home') return this._go_in(a, pl);
    if (o.do === 'storm' && pl) return this._storm(a, pl);
    if (o.do === 'surround' && pl) return this._surround(a, pl);
    if (o.do === 'raid' && pl) { a.raid_t = 0; return; }
    if (o.do === 'patrol' || o.do === 'guard' || o.do === 'night') return;      // watch_second goes on
    if (pl && pl.kind === 'site' && pl.owner !== a.owner && !count(pl.garrison)) return this._claim(a, pl);
    if (pl && pl.kind === 'ruin' && pl.owner === '' && !count(pl.garrison)) return this._claim(a, pl);
    a.order = { do: 'camp', place: o.place || '', p: V(a.p.x, a.p.y) };
    if (o.why) a.order.why = o.why;
    if (a.owner === 'you') this.tell('arrive', `${a.name} has arrived${pl ? ' at ' + pl.name : ''}.`, a.p);
  }
  _claim(a, pl) {
    this.tell('taken', a.owner === 'you' ? `Your banner flies over ${pl.name}.` : `${this.who(a.owner)} has taken ${pl.name}.`, pl.p, a.owner === 'you' ? 'good' : '');
    this._take(pl, a.owner, a);
  }
  _go_in(a, pl) {
    if (pl && pl.owner === a.owner && !at_door(this, a, pl)) { this._walk(a, this.gate_of(pl, a.p)); if (!a.path.length) no_way(this, a); return; }
    if (!pl || pl.owner !== a.owner) { a.order = { do: 'camp', p: V(a.p.x, a.p.y) }; return; }
    vet_move(a, pl, a.units); add(pl.garrison, a.units);
    if (a.hero) { const h = this.heroes.get(a.hero); h.army = 0; h.place = pl.id; pl.hero ||= a.hero; }
    if (a.loot) { add(a.owner === 'you' ? pl.store : (this.lords.get(a.owner) || pl.store), a.owner === 'you' ? a.loot : { gold: a.loot.gold + (a.loot.food + a.loot.wood) * 0.3 }); }
    if (a.owner === 'you') { pl.store.food += Math.max(0, a.food) * count(a.units); this.tell('army', `${a.name} is home at ${pl.name}.`, pl.p); }
    this.armies.delete(a.id);
  }
  _army_second(a) {
    if (!this.armies.has(a.id)) return;
    if (!a.vet) army_new(a);
    a.speed = this.speed_of(a);
    if (a.fight) return;
    const men = count(a.units), o = a.order || {};
    if (!men) { this._end_army(a); return; }
    supply_second(this, a);
    if (!this.armies.has(a.id)) return;
    if (a.making) {
      const m = a.making, crew = (a.units.crew || 0) + (a.units.sapper || 0) * 0.6 + 2 + men * 0.05;
      m.t -= clamp(crew / 7, 0.4, 2.5) * (a.hero === 'bram' ? 2 : 1) * (a.path.length ? 0 : 1);
      m.left = clamp(m.t / m.of, 0, 1);
      if (m.t <= 0) { a.engines[m.kind] = (a.engines[m.kind] || 0) + 1; if (a.owner === 'you') this.flags.engines = 1; m.n--; if (m.n > 0) { m.t += m.of; m.left = 1; } else { a.making = a.plans.shift() || null; if (a.owner === 'you') this.tell('build', `${a.name}: ${a.making ? 'one more machine is' : 'the machines are'} ready.`, a.p, 'good'); } }
    }
    if (a.follow) { const b = this.armies.get(a.follow); if (!b) { a.follow = 0; a.path = []; a.order = { do: 'camp', p: V(a.p.x, a.p.y), why: 'Those they followed are gone.' }; } else if (dist(b.p, a.p) > 2 && (dist(b.p, a.p) < 14 || !a.path.length && !a.blocked || (Math.floor(this.n / 20) + a.id) % 5 === 0)) this._to(a, b.p); }
    if (a.join) { const b = this.armies.get(a.join); if (!b || b.owner !== a.owner) a.join = a.follow = 0; else if (dist(b.p, a.p) < 2.5 && !b.fight && this._sight(a.p, b.p)) this._merge(a, b); }
    if (o.do === 'raid' && !a.path.length && !a.blocked) this._raid_second(a, this.places.get(o.place));
    watch_second(this, a);
    if (a.fight || !this.armies.has(a.id)) return;
    for (const k of this.carts.values()) if (k.owner !== a.owner && dist(k.p, a.p) < 4 && !(a.rob_t > this.t) && (this.hostile(a.owner, k.owner) || (k.owner === '' && o.do === 'raid')) && this._sight(a.p, k.p)) this._rob(a, k);
  }
  // straight to somebody close by, else by the roads
  _to(a, p) { if (dist(p, a.p) < 14 && this._clear(a.p, p, a.owner)) { a.path = [V(p.x, p.y)]; if (a.blocked) a.blocked = 0; } else this._walk(a, p); }
  _merge(a, b) {
    const n = count(a.units), m = count(b.units);
    vet_move(a, b, a.units); b.gear = gear_mix(a.gear, n, b.gear, m); b.fed = ((a.fed ?? 0.5) * n + (b.fed ?? 0.5) * m) / Math.max(1, n + m);
    b.food = (a.food * n + b.food * m) / Math.max(1, n + m);
    add(b.units, a.units); add(b.engines, a.engines);
    if (a.hero) { const h = this.heroes.get(a.hero); if (!b.hero) { b.hero = a.hero; h.army = b.id; } else { h.army = 0; h.place = 'home'; } }
    this.armies.delete(a.id);
    if (b.owner === 'you') this.tell('army', `${a.name} joined ${b.name}.`, b.p);
  }
  _raid_second(a, pl) {
    a.raid_t = (a.raid_t || 0) + 1;
    if (!pl || pl.owner === a.owner) return this._home(a);
    if (a.raid_t === 1) {
      if (pl.owner === 'you') this.tell('raid', `${this.who(a.owner)}'s men are burning fields at ${pl.name}!`, pl.p, 'bad');
      // soldiers inside come out when they are strong enough
      if (count(pl.garrison) > 3 && power(pl.garrison) > power(a.units) * 0.9) return this._begin('sally', pl, [a], [], a.p, true);
    }
    a.loot ||= store0();
    const shut = Walls.has_ways(this.land) && Walls.works_of(this.land, pl.id) && !Walls.reaches(this.land, a.p, this.land.door ? this.land.door(pl.id) : pl.p, a.owner);
    if (shut) { if (a.raid_t % 8 === 0) raid_outside(this, a, pl); } else if (a.raid_t % 8 === 0) {
      const safe = pl.owner === 'you' ? 1 - (stands(this, pl).up?.shelter || 0) / 100 : 1;      // the bell: people and goods get inside
      // in a village they find what waits for the cart, and a little of the common stores
      for (const [S, m] of pl.yard ? [[pl.yard, 16], [pl.store, 5]] : [[pl.store, 16]]) for (const k of ['food', 'wood', 'gold']) { const g = Math.min((S[k] || 0) * (S === pl.yard ? 0.25 : 0.07), m) * safe; S[k] -= g; a.loot[k] += g; }
      if (pl.owner === '' || this.lords.has(pl.owner)) a.loot.gold += 4;
      pl.grief += 1; pl.mood = Math.max(0, pl.mood - 1);
      const farms = [...this.land.pieces.values()].filter(q => FIELDS.includes(q.sub) && !q.dead && q.place === pl.id && dist(q.p, a.p) < 60);
      if (farms.length && a.raid_t % 16 === 0) { farms.sort((x, y) => dist(x.p, a.p) - dist(y.p, a.p) || x.id - y.id); const q = farms[0]; q.hp = 0; q.dead = true; this.land.rev++; this._stands.delete(pl.id); }
    }
    if (!this.armies.has(a.id) || a.fight || a.order.do !== 'raid') return;
    if (a.raid_t > 44) { if (a.owner === 'you') this.tell('raid', `${a.name} took what it could carry from ${pl.name}.`, pl.p, 'good'); this._home(a); }
  }
  _rob(a, k) {
    this.carts.delete(k.id); a.rob_t = this.t + 240;       // they have their hands full for a while
    a.loot = add(a.loot || store0(), k.goods);
    if (k.owner === 'you') { this.count.robbed++; this.tell('robbed', `${this.who(a.owner)}${a.owner === 'robbers' ? '' : "'s men"} robbed a cart from ${this.places.get(k.from)?.name || 'the road'}.`, k.p, 'bad'); }
    else if (a.owner === 'you') { this.tell('robbed', `You took a cart full of goods.`, k.p, 'good'); if (k.owner) feel_add(this, k.owner, 'cart', 'You robbed his carts', -8); }
  }
  _home(a) {
    let best = null, bd = 1e9;
    for (const pl of this.places.values()) if (pl.owner === a.owner && !pl.siege && (pl.kind !== 'site' || a.owner === 'robbers')) { const d = dist(pl.p, a.p) * (pl.kind === 'home' ? 1 : pl.kind === 'castle' ? 1.3 : 6); if (d < bd) { bd = d; best = pl; } }
    if (!best) { if (a.owner === 'robbers' || !this.lords.get(a.owner)?.alive) { this.armies.delete(a.id); return null; } a.path = []; a.order = { do: 'camp', p: V(a.p.x, a.p.y), why: 'They have no open place of yours to go home to.' }; return null; }
    a.order = { do: 'home', place: best.id }; a.camp = false; a.follow = a.join = 0;
    if (at_door(this, a, best)) { a.path = [V(a.p.x, a.p.y)]; a.blocked = 0; } else this._walk(a, this.gate_of(best, a.p));
    if (!a.path.length) a.path = [V(a.p.x, a.p.y)];      // so that they arrive in the next step
    return best;
  }
  _end_army(a) { if (a.hero) { const h = this.heroes.get(a.hero); h.army = 0; h.place = 'home'; } this.armies.delete(a.id); }

  // Which foreign armies you can see, and fair warning of those that come for you.
  // How far your people see now: [[where, how many tiles]]. The map draws the same.
  eyes() {
    const eyes = [], dim = (this.night ? 0.8 : 1) * (this.weather === 'mist' ? 0.65 : 1);
    for (const pl of this.places.values()) if (pl.owner === 'you') eyes.push([pl.p, (pl.rim + watch(stands(this, pl)) + (pl.hero === 'wren' ? 22 : pl.garrison.scout > 0 ? 12 : 0)) * dim]);
    for (const a of this.armies.values()) if (a.owner === 'you') eyes.push([a.p, (a.hero === 'wren' ? 44 : a.units.scout > 0 ? 40 : 24) * dim]);
    return eyes;
  }
  _see() {
    const eyes = this.eyes(), high = !!wonder_of(this, 'tower');
    for (const a of this.armies.values()) {
      if (a.owner === 'you') { a.seen = true; continue; }
      a.seen = high || a.hid ? high || spotted(this, a, 'you') : eyes.some(([p, r]) => dist(p, a.p) < r);
      if (a.order?.do === 'night' && !a.heard) { const b = this.armies.get(a.order.target); if (b && b.owner === 'you' && dist(a.p, b.p) < 34 && (b.units.scout > 0 || b.hero === 'wren')) { a.heard = 1; a.seen = true; this.tell('warn', `The scouts of ${b.name} hear men in the dark. A night attack is coming.`, a.p, 'warn'); } }
      if (a.heard) a.seen = true;
      const o = a.order || {}, pl = o.place && this.places.get(o.place);
      if (!pl || pl.owner !== 'you' || a.warned === pl.id || !['storm', 'surround', 'raid', 'siege'].includes(o.do)) continue;
      const left = this.eta(a) + Math.max(0, (a.hold || 0) - this.t);
      if (left > 95 && !a.seen) continue;
      a.warned = pl.id; a.warned_t = this.t; a.seen = true;
      const n = count(a.units), about = n < 20 ? n : Math.round(n / 5) * 5;
      this.tell('warn', `${this.who(a.owner)} is coming to ${pl.name} with about ${about} men. ${left > 25 ? `They are ${left > 135 ? `${Math.round(left / 60)} minutes` : left > 100 ? 'two minutes' : left > 75 ? 'a minute and a half' : 'a minute'} away.` : 'They are close.'}`, a.p, 'warn');
    }
  }

  // ---------------------------------------------------------------- fights
  _meet() {
    const L = [...this.armies.values()];
    for (const f of this.fights) this._help(f, L);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j];
      if (a.fight || b.fight || a.safe > this.t || b.safe > this.t || !this.hostile(a.owner, b.owner) || dist(a.p, b.p) > (a.hid || b.hid ? 9 : 6) || !this._sight(a.p, b.p)) continue;
      const lie = a.hid ? a : b.hid ? b : null, prey = lie === a ? b : a;
      if (lie && dist(a.p, b.p) > 4 && power(lie.units) < power(prey.units) * 0.6) { if (lie.owner === 'you' && lie.let !== prey.id) { lie.let = prey.id; this.tell('army', `${lie.name} lets them pass. They are too many.`, lie.p); } continue; }
      const still = lie || (b.path.length ? a : b), go = still === a ? b : a;
      const near = (x, side) => L.filter(q => !q.fight && q.owner === x.owner && (q === x || dist(q.p, x.p) < 12 && this._sight(q.p, x.p)) && !(q.safe > this.t));
      this._begin('field', null, near(still), near(go), V((a.p.x + b.p.x) / 2, (a.p.y + b.p.y) / 2), false, lie ? { ambush: 0 } : null);
      if (lie && lie.owner === 'you') this.tell('fight', `${lie.name} breaks out of the wood!`, lie.p, 'good');
      else if (lie && prey.owner === 'you') this.tell('fight', `${prey.name} walked into an ambush!`, prey.p, 'warn');
    }
  }
  // side 0 stands or holds the place, side 1 comes. out = the garrison comes out and is side 1.
  _begin(kind, pl, side0, side1, p, out = false, more = null) {
    const f = { id: this.next++, kind, place: pl ? pl.id : '', p: V(p.x, p.y), off: V(Math.round(p.x), Math.round(p.y)), a: [side0.map(a => a.id), side1.map(a => a.id)], out, t0: this.t, seed: Math.floor(this.rnd() * 1e9), battle: null, owner: ['', ''], from: 0, ...more };
    f.owner[0] = kind === 'storm' ? pl.owner : side0[0].owner;
    f.owner[1] = out ? pl.owner : side1[0].owner;
    if (kind === 'storm') { f.levy = this.levy_of(pl); pl.levy = f.levy; if (pl.owner === 'you') pl.people -= f.levy; if (f.levy) pl.garrison.spear = (pl.garrison.spear || 0) + f.levy; f.spears = pl.garrison.spear || 0; }
    const come = side1[0] || side0[0], c = side1[0] ? come.q : pl.p;
    const at = kind === 'storm' ? pl.p : f.p;
    f.from = Math.atan2(c.x - at.x, c.y - at.y);
    const size = this._units(f, 0), other = this._units(f, 1);
    if (f.owner.includes('you')) f.guess = guess_of(this, f);
    f.t1 = this.t + clamp(24 + (count(size) + count(other)) * 0.45, 25, 110) * (kind === 'storm' ? 1.3 : 0.8);
    if (f.owner.includes('you') && parts.far) far_begin(this, f);
    if (f.owner.includes('you') && parts.Battle && this._look && dist(this._look, f.p) < 60) this._make_real(f);
    for (const s of f.a) for (const id of s) { const a = this.armies.get(id); a.fight = f.id; a.camp = false; }
    this.fights.push(f);
    if (f.owner.includes('you')) {
      const foe = this.who(f.owner[0] === 'you' ? f.owner[1] : f.owner[0]);
      const s = f.owner[0] === 'you' ? 1 : 0, news = brought(this, this.lords.get(f.owner[s]), this._units(f, s)) + (kind !== 'storm' && parts.far ? ' Your captain leads until you do.' : '');
      this.tell('fight', (kind === 'storm' ? (f.owner[1] === 'you' ? `Your soldiers storm ${pl.name}!` : `${foe} ${/s$/.test(foe) && !/'s$/.test(foe) ? 'storm' : 'storms'} ${pl.name}!${pl.owner === 'you' && f.levy > 4 ? ` ${f.levy} townspeople take up spears beside your soldiers.` : ''}`) : kind === 'sally' ? (out && f.owner[1] === 'you' ? `Your soldiers ride out from ${pl.name}.` : `They come out of ${pl.name} to fight you.`) : `A fight with ${f.owner.includes('') ? 'the locals' : foe}!`) + news, f.p, 'fight');
    }
    return f;
  }
  _parts_of(f, side) {
    const out = f.a[side].map(id => this.armies.get(id)).filter(Boolean);
    const pl = this.places.get(f.place);
    if (pl && ((f.kind === 'storm' && side === 0) || (f.out && side === 1))) out.push(pl);
    return out;
  }
  _units(f, side) { const u = {}; for (const x of this._parts_of(f, side)) add(u, x.kind ? x.garrison : x.units); return clean(u); }
  _field_args(f) {
    const sides = [0, 1].map(s => {
      const list = this._parts_of(f, s), e = {}; let hero = '';
      for (const x of list) { if (x.engines) add(e, x.engines); hero ||= x.hero; }
      return { owner: f.owner[s], control: f.owner[s] === 'you' ? 'player' : 'ai', units: this._units(f, s), engines: clean(e), hero: hero || '', from: s ? f.from : f.from + Math.PI, home: f.kind === 'storm' && s === 0, ...(f.owner[s] !== 'you' && this.day < LEARN ? { plain: true } : null), ...(f.kind === 'storm' && s === 0 && f.owner[0] === 'you' ? { wood: Math.floor(this.places.get(f.place).store.wood) } : null), ...side_war(this, list), ...(this.lords.get(f.owner[s])?.learned && f.owner[s] === 'vale' ? { form: { knight: 'wedge', rider: 'wedge' } } : null), ...(f.ambush === s ? { ambush: true } : null), ...(f.raid && s === 1 ? { raid: true } : null) };
    });
    const p = f.kind === 'storm' ? this.places.get(f.place).p : f.p;
    return { world: this.land, land: this.land, place: f.kind === 'storm' ? f.place : '', p: V(p.x, p.y), off: f.off, sides, night: this.night, rain: this.weather === 'rain', mist: this.weather === 'mist', snow: this.weather === 'snow', seed: f.seed };
  }
  // Friends who come near a running fight join it.
  _help(f, L) {
    if (f.battle ? f.battle.over !== '' : this.making?.f !== f && (f.ready || !f.far && this.t > f.t1 - 2)) return;
    if (f.far && far_young(this, f)) return;       // they are still forming up: whoever comes waits a moment, so that nothing has to be made ready in one step
    const pl = f.kind === 'storm' ? this.places.get(f.place) : null, r = pl ? Math.max(20, pl.rim + 12) : 20;
    for (const a of L) {
      if (a.fight || a.safe > this.t || !a.owner || !count(a.units) || !this.armies.has(a.id) || !(dist(a.p, f.p) <= r || pl && near_field(a.p, f.off) && Walls.by(this.land, pl, a.p, 12)) || !pl && !this._sight(a.p, f.p)) continue;
      const s = f.owner.indexOf(a.owner);
      if (s < 0 || (f.quit || []).includes(s) || (a.order?.do === 'home' && a.order.place !== f.place)) continue;
      if (this.making?.f === f) this.make();
      if (f.battle) {
        const b = f.battle, h = a.hero && this.heroes.get(a.hero), was = b.sides[s].hero;
        this._settle(f, s);
        if (h) b.sides[s].hero = { id: h.id, level: h.level || 1 };
        const g = b.add(s, { ...a.units, ...clean({ ...a.engines }), ...(h ? { ['hero_' + h.id]: 1 } : {}) }, V(a.p.x - f.off.x, a.p.y - f.off.y));
        b.sides[s].hero = was;
        if (!g.length) continue;
        f.in[s].push({ id: a.id, u: { ...a.units }, now: { ...a.units }, g, late: true });
        if (a.owner === 'you') this._set_off(f, s, g);
      } else if (f.far) {
        const h = a.hero && this.heroes.get(a.hero), b = far_battle(this, f); if (b.over !== '') continue;
        this._settle(f, s, b.tally[s]);
        const g = far_plus(this, f, { s, units: { ...a.units, ...clean({ ...a.engines }), ...(h ? { ['hero_' + h.id]: 1 } : {}) }, x: a.p.x - f.off.x, y: a.p.y - f.off.y, hero: h ? { id: h.id, level: h.level || 1 } : null, go: a.owner === 'you' && f.kind });
        if (!g.length) continue;
        f.in[s].push({ id: a.id, u: { ...a.units }, now: { ...a.units }, g, late: true });
      }
      f.a[s].push(a.id); (f.late ||= []).push(a.id); a.fight = f.id; a.camp = false;
      if (f.owner.includes('you')) this.tell('fight', `${a.owner === 'you' ? a.name : `More of ${this.who(a.owner)}'s men`} ${a.owner === 'you' ? 'has joined' : 'have joined'} the fight${pl ? ' at ' + pl.name : ''}.`, a.p, a.owner === 'you' ? 'good' : 'warn');
    }
  }
  // Your soldiers begin with what you told them on the land. You can order otherwise at any time.
  _set_off(f, s, groups) { set_off(f.battle, f.kind, s, groups); }
  // Who of a side has fallen so far, shared out among those who were there.
  _settle(f, s, T = f.battle.tally[s]) {
    const gone = f.gone[s];
    for (const k of new Set([...Object.keys(T.dead), ...Object.keys(T.fled)])) {
      if (k.startsWith('hero_')) continue;
      const lost = (T.dead[k] || 0) + (T.fled[k] || 0) - Math.round((T.fled[k] || 0) * 0.6), who = f.in[s].filter(x => x.now[k] > 0);
      let more = Math.max(0, lost - (gone[k] || 0)), all = who.reduce((n, x) => n + x.now[k], 0);
      gone[k] = Math.max(lost, gone[k] || 0); more = Math.min(more, all);
      for (const x of who) { const n = x === who.at(-1) ? Math.min(more, x.now[k]) : Math.min(x.now[k], Math.round(more * x.now[k] / all)); all -= x.now[k]; x.now[k] -= n; more -= n; }
      for (const x of who) if (more > 0) { const n = Math.min(more, x.now[k]); x.now[k] -= n; more -= n; }
    }
  }
  // Nobody falls and nothing breaks for a long while: whoever came goes home.
  _still(f) {
    const b = f.battle; let v = 0;
    for (let i = 0; i < b.n; i++) v += b.hp[i];
    for (const q of b.w.pieces.values()) if (!q.dead) v += q.hp;
    v = Math.round(v);
    if (f.sum === undefined || Math.abs(v - f.sum) > 1) { f.sum = v; f.sum_t = b.t; f.told = 0; return; }
    const you = f.owner[1] === 'you', at = f.place ? ` at ${this.places.get(f.place).name}` : '';
    if (b.t - f.sum_t > 90 && !f.told) { f.told = 1; this.tell('warn', you ? `Nobody is fighting${at}. Give your soldiers an order, or they go home in a minute.` : `The enemy${at} has lost heart. They will leave soon.`, f.p, 'warn'); }
    if (b.t - f.sum_t > 150 && !(f.quit || []).includes(1)) { (f.quit ||= []).push(1); b.leave(1); }
  }
  // Where the two sides of a fight stand on the land when it begins: as near as can be to where they were.
  _points(f) {
    if (Walls.has_ways(this.land) && this.land.keep) return stand_points(this, f, f.out ? APART.out : APART.field);
    const L = this.land, nav = L.ways?.(); if (!nav || !L.bridge) return [null, null];
    const out = nav.reach(L.bridge), H = L.HALF, N = L.N, o = f.off, pl = this.places.get(f.place);
    const find = (p, ok) => {
      let best = null, bd = Infinity;
      for (let y = Math.max(-H, Math.floor(o.y - 56)); y < Math.min(H, o.y + 56); y++) for (let x = Math.max(-H, Math.floor(o.x - 56)); x < Math.min(H, o.x + 56); x++) {
        const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2, t = (y + H) * N + x + H;
        if (d < bd && nav.walkable(t) && out[t] && ok(x + 0.5, y + 0.5)) { bd = d; best = V(x + 0.5, y + 0.5); }
      }
      return best;
    };
    const first = s => f.a[s].map(id => this.armies.get(id)).find(Boolean)?.p;
    if (f.kind === 'storm') {
      const p = first(1), walls = []; for (const q of L.pieces.values()) if (q.place === pl.id && !q.dead && ['wall', 'tower', 'gate'].includes(q.kind)) walls.push(q.p);
      const far = r => (x, y) => Math.hypot(x - pl.p.x, y - pl.p.y) >= 26 && walls.every(q => Math.hypot(q.x - x, q.y - y) >= r);
      return [null, find(p, far(19)) || find(p, far(12))];
    }
    let a = first(0) || (f.out ? null : pl?.p), b = f.out ? this.gate_of(pl) : first(1);
    if (!a || !b) return [null, null];
    let d = dist(a, b); const GAP = f.out ? APART.out : APART.field;
    if (f.out && d < GAP) { const l = dist(a, pl.p), ux = l > 0.1 ? (pl.p.x - a.x) / l : 0, uy = l > 0.1 ? (pl.p.y - a.y) / l : 1; b = V(a.x + ux * GAP, a.y + uy * GAP); d = GAP; }       // they come out of the place; who was there already stays put
    if (d < GAP) { const ux = d > 0.1 ? (b.x - a.x) / d : Math.sin(f.from), uy = d > 0.1 ? (b.y - a.y) / d : Math.cos(f.from), m = (GAP - d) / 2; a = V(a.x - ux * m, a.y - uy * m); b = V(b.x + ux * m, b.y + uy * m); }
    return [find(a, () => true), find(b, () => true)];
  }
  // After a real fight an army stands where its soldiers stand.
  _stay(f, s, x, a) {
    const b = f.battle, others = new Set(f.in[s].filter(y => y.late && y !== x).flatMap(y => y.g)), mine = x.late ? new Set(x.g) : null;
    let n = 0, sx = 0, sy = 0, home = null;
    for (const g of b.groups) {
      if (g.side !== s || (mine ? !mine.has(g.id) : others.has(g.id))) continue;
      if (g.men.length) home ||= g.home;
      for (const i of g.men) if (b.act[i] < 10) { n++; sx += b.px[i]; sy += b.py[i]; }
    }
    const q = n ? V(sx / n, sy / n) : home; if (!q) return;
    const nav = this.land.ways?.(), out = nav && this.land.bridge ? Walls.ground_of(this.land, a.p) : null, in_ = f.kind === 'storm' && (s === 0 || b.over === 1);
    const at = this.land.centre_free ? this.land.centre_free(V(q.x + f.off.x, q.y + f.off.y), t => nav.walkable(t) && (in_ || out[t])) : null;
    if (!at) return;
    const far = dist(at, a.p); a.p = V(at.x, at.y); a.q = V(at.x, at.y);
    if (a.path.length && far > 2) this._walk(a, a.path.at(-1));
  }
  // Sets up a real fight, all at once or in parts. While a part is still to come nothing on the land may change: step(), do() and
  // toDict() finish it first, so that it comes out the same to the last man.
  _make_real(f) {
    this.make();
    const m = this.making = { f, owed: 0, read: false, run: null };
    m.run = this._real_parts(m, this.in_parts);
    if (!this.in_parts) return this.make();
    this._make_part(m);
    if (this._in_step || this.fights.some(x => x.battle)) this._read_land();
  }
  // What is read from the land has to be read before a step goes on, before another fight on it does, and before anybody builds.
  _read_land() { const m = this.making; if (m) while (!m.read && !this._make_part(m)); }
  // Goes on with it to the end, or until enough() says so after a part. True while there is more to do.
  make(enough = null) {
    const m = this.making;
    if (!m) return false;
    do if (this._make_part(m)) return false; while (!enough?.());
    return true;
  }
  _make_part(m) {
    let done = true;
    try { done = m.run.next().done; } finally { if (done) this.making = null; }
    if (done && m.f.battle) for (; m.owed > 0; m.owed--) this._fight_step(m.f);
    return done;
  }
  *_real_parts(m, later) {
    const f = m.f; let land = null;
    if (!this.before_fight) { this.before_fight = this._dict(null); land = this.before_fight; }
    yield;
    if (land) { land.land = JSON.parse(JSON.stringify(this.land.toDict())); yield; }
    if (!f.far && !far_begin(this, f)) return;
    m.read = true; yield;
    const run = far_ready(this, f); while (!run.next().done) { if (later) yield; }
    far_show(this, f);
  }
  // Where the player looks. A fight of his that he comes to see becomes a real one.
  watch(p) {
    this._look = p;
    if (this.making) return;
    const old = this.in_parts && this.fights.find(f => f.far && !f.ready && far_behind(this, f));       // just loaded: his fights are fought again up to now over a few pictures, nothing else goes on meanwhile
    if (old) { this.making = { f: old, owed: 0, read: true, run: far_ready(this, old) }; return; }
    if (!parts.Battle || !p) return;
    for (const f of this.fights) if (!f.battle && !f.ready && f.owner.includes('you') && dist(p, f.p) < 45 && (f.far || this.t - f.t0 < 0.7 * (f.t1 - f.t0))) this._make_real(f);
  }
  _fights() {
    for (const f of [...this.fights]) {
      if (f.battle) { if (f.ready) { if (f.win && this.land.take_back) this.land.take_back(f.win); this._finish(f, f.battle.report()); } continue; }
      if (f.far) { if (f.ready) { far_show(this, f); if (this.land.take_back) this.land.take_back(f.win); this._finish(f, f.battle.report()); } continue; }
      if (this.t >= f.t1) this._finish(f, parts.resolve(this._field_args(f)));
    }
  }
  _finish(f, r) {
    this.fights.splice(this.fights.indexOf(f), 1);
    const pl = this.places.get(f.place), win = r.over === 1 || r.over === 'taken' ? 1 : 0, yours = f.owner.indexOf('you'), real = !!f.battle;
    if (!this.making && !this.fights.some(x => x.battle)) this.before_fight = null;
    if (!real) for (const b of r.broke || []) { const q = this.land.pieces.get(b.id); if (q) { if (b.dead) { q.hp = 0; if (!q.dead) { q.dead = true; if (Walls.is_work(q)) this.land.plan_rev++; } } else q.hp = Math.min(q.hp, b.hp); this.land.rev++; this._stands.delete(q.place); } }
    const dead = [0, 0], was = [this._units(f, 0), this._units(f, 1)];
    const list = [this._parts_of(f, 0), this._parts_of(f, 1)], had = list.map(L => L.map(x => ({ ...(x.kind ? x.garrison : x.units) })));
    for (const s of [0, 1]) {
      const left = r.left[s], total = {}, fell = f.kind === 'storm' && s === 0 && win === 1;
      if (real && f.in) {
        this._settle(f, s, r.sides[s]);
        for (const x of f.in[s]) {
          const h = list[s].find(y => y.id === x.id); if (!h) continue;
          const u = h.kind ? h.garrison : h.units, live = fell && !x.late ? {} : x.now;
          for (const k in x.u) { const n = Math.min(u[k] || 0, x.u[k] - (live[k] || 0)); dead[s] += n; u[k] = (u[k] || 0) - n; }
          if (!h.kind) this._stay(f, s, x, h);
        }
      } else for (const x of list[s]) {
        if (!(fell && f.late?.includes(x.id))) { add(total, x.kind ? x.garrison : x.units); continue; }
        for (const k in x.units) { const n = x.units[k] - Math.round(x.units[k] * 0.45); dead[s] += n; x.units[k] -= n; }          // help outside a fallen place gets away in part
      }
      for (const k in total) {
        const keep = clamp(Math.round(left[k] || 0), 0, total[k]); dead[s] += total[k] - keep;
        let give = keep; const holders = list[s].filter(x => (x.kind ? x.garrison : x.units)[k] > 0 && !(fell && f.late?.includes(x.id)));
        holders.forEach((x, i) => { const u = x.kind ? x.garrison : x.units, g = i === holders.length - 1 ? give : Math.min(give, Math.round(keep * u[k] / total[k])); u[k] = Math.min(u[k], g); give -= u[k]; });
      }
      const el = r.engines_left?.[s];
      for (const x of list[s]) { clean(x.kind ? x.garrison : x.units); if (x.engines) x.engines = win === s && f.kind !== 'storm' ? x.engines : this._tools_left(x.engines, el); }
      const hs = list[s].map(x => x.hero).filter(Boolean), fate = r.heroes?.[s] || '';
      for (const id of hs) {
        const h = real && f.battle.heroes?.[s]?.[id];
        this._hero_after(id, real ? (!h ? '' : h.state === 'dead' ? 'dead' : h.state !== 'well' || f.battle.hp[h.i] < 0.35 * f.battle.u_hp[f.battle.kind[h.i]] ? 'hurt' : '') : id === hs[0] ? fate : '', win === s, f);
      }
    }
    for (const x of list[0].concat(list[1])) if (!x.kind) { x.fight = 0; x.camp = true; }
    if (yours >= 0 && knows(this, 'hospital')) { const u = {}; list[yours].forEach((x, i) => { const now = x.kind ? x.garrison : x.units; for (const k in had[yours][i]) u[k] = (u[k] || 0) + had[yours][i][k] - (now[k] || 0); }); if (f.levy && f.owner[0] === 'you') delete u.spear; f.saved = u; }
    wonder_fight(this, f, win);
    for (const s of [0, 1]) list[s].forEach((x, i) => vet_after(this, x, had[s][i], count(was[1 - s]), count(was[s])));
    fight_report(this, f, r, win, dead, was);
    if (f.raid) after_raid(this, f, r, win, list);
    if (pl && r.spent?.wood && pl.owner === 'you') pl.store.wood = Math.max(0, pl.store.wood - r.spent.wood);
    if (yours >= 0) { const w = win === yours; this.count[w ? 'won' : 'lost']++; const h = this.places.get('home'); h.grief += dead[yours] * 14 / Math.max(40, h.people) * (w ? 0.6 : 1); if (w) { h.joy = Math.min(16, h.joy + 5); h.joy_why = 'A victory'; }
      this.tell(w ? 'won' : 'lost', `${w ? 'You won' : 'You lost'}${pl ? ' at ' + pl.name : ' the fight'}. ${dead[yours]} of yours fell, and ${dead[1 - yours]} of theirs.${r.note ? ' ' + r.note : ''}`, f.p, w ? 'good' : 'bad'); }
    if (f.levy) { const g = pl.garrison, back = Math.min(f.levy, Math.round((g.spear || 0) * f.levy / Math.max(1, f.spears))); g.spear = (g.spear || 0) - back; clean(g); if (pl.owner === 'you') pl.people += back; }
    if (pl) { pl.levy = 0; if (f.kind === 'storm' && win === 0 && pl.kind === 'castle' && this.lords.has(pl.owner)) pl.mending = true; }
    lords_after_fight(this, f, win, dead, was); folk_after_fight(this, f, win, dead);
    const lost = list[1 - win], won = list[win];
    for (const x of lost) if (!x.kind) {
      if (count(x.units) < 3) { this._end_army(x); continue; }
      if (f.raid && win === 1) continue;                // a camp that was raided stays where it is
      x.safe = this.t + 60; x.order = { do: 'camp', p: V(x.p.x, x.p.y) };
      if (x.owner === 'you') { const h = fall_back(this, x) || this._home(x); if (h) this.tell('army', `What is left of ${x.name} is falling back to ${h.name}.`, x.p, 'bad'); } else this._home(x);
    }
    for (const x of won) if (!x.kind) { x.safe = 0; if (!count(x.units)) this._end_army(x); else if (KEEPS.has(x.order?.do) && f.kind !== 'storm') { x.path = []; x.order.chase = 0; } else if (!['surround'].includes(x.order?.do) || f.kind === 'storm') { if (x.path.length === 0 || (f.kind === 'storm' && !f.late?.includes(x.id))) { x.path = []; x.order = { do: 'camp', p: V(x.p.x, x.p.y), place: f.place, why: 'They won the fight here and wait for your next order.' }; } } }
    if (f.saved) this._saved = [f.p, f.saved];
    if (f.kind === 'storm' && win === 1) { this.count.stormed++; const a = won.find(x => !x.kind && this.armies.has(x.id)); this.tell('taken', f.owner[1] === 'you' ? `${pl.name} is yours!` : `${this.who(f.owner[1])} has taken ${pl.name}.`, pl.p, f.owner[1] === 'you' ? 'good' : pl.owner === 'you' ? 'bad' : ''); this._take(pl, f.owner[1], a); }
    else if (f.out && win === 1 && pl.siege) { pl.siege = null; if (pl.owner === 'you') this.tell('siege', `${pl.name} is free again.`, pl.p, 'good'); }
    if (this._saved) { const [p, u] = this._saved; this._saved = null; if (this.over !== 'lost') carried_home(this, p, u); }
  }
  _tools_left(had, el) { const e = {}; for (const k in had) { const n = Math.min(had[k], el?.[k] || 0); if (n > 0) { e[k] = n; el[k] -= n; } } return e; }
  _hero_after(id, fate, won, f) {
    const h = this.heroes.get(id);
    if (!h || h.dead) return;
    if (fate === 'dead') {
      h.dead = true; h.army = 0; h.place = '';
      for (const a of this.armies.values()) if (a.hero === id) a.hero = '';
      for (const q of this.places.values()) if (q.hero === id) q.hero = '';
      this.places.get('home').grief += 14; this.tell('hero', `${h.name} is dead. There will never be another.`, f.p, 'bad'); return;
    }
    if (fate === 'hurt') { h.hurt = Math.max(h.hurt, 3); this.tell('hero', `${h.name} is wounded and needs three days of rest.`, f.p, 'bad'); }
    h.xp += won ? 2 : 1;
    if (h.xp >= h.level * 4 && h.level < 5) { h.xp = 0; h.level++; this.tell('hero', `${h.name} has learned from the fighting (level ${h.level}).`, f.p, 'good'); }
  }
  _storm(a, pl) {
    if (pl.owner === a.owner) { a.order = { do: 'camp', place: pl.id, p: V(a.p.x, a.p.y) }; return null; }
    if (a.owner !== 'you' && pl.kind === 'village' && fresh(this, pl)) { this._home(a); return null; }       // it has just changed hands and is held: not again so soon
    if (a.owner !== 'you' && pl.owner === 'you' && a.warned !== pl.id) {      // he set out for somebody else's place, and now it is yours
      a.warned = pl.id; a.warned_t = this.t; this.tell('warn', `${this.who(a.owner)} stands before ${pl.name} and gets ready to storm it.`, a.p, 'warn');
    }
    if (a.owner !== 'you' && pl.owner === 'you' && a.warned_t > this.t - 60) { a.hold = 0; a.order.again = a.warned_t + 62; return null; }       // always a minute between the warning and the storm
    if (this.fights.some(f => f.place === pl.id && f.kind === 'storm')) { a.path = [V(a.p.x, a.p.y)]; a.hold = this.t + 4; a.order = { ...a.order, do: 'storm', place: pl.id }; return null; }       // somebody else is at it: wait and see who wins
    this._war(a.owner, pl);
    const inside = [...this.armies.values()].filter(b => b.owner && b.owner === pl.owner && !b.fight && Walls.beside(this.land, pl, b.p));
    const with_ = [...this.armies.values()].filter(b => b.owner === a.owner && !b.fight && (b === a || (['storm', 'surround', 'camp'].includes(b.order?.do) && dist(b.p, a.p) < 14 && b.order?.place === pl.id)));
    if (!count(pl.garrison) && !inside.length) { this.tell('taken', a.owner === 'you' ? `Nobody holds ${pl.name}. You walk in.` : `${this.who(a.owner)} walks into ${pl.name}. Nobody held it.`, pl.p, a.owner === 'you' ? 'good' : pl.owner === 'you' ? 'bad' : ''); this._take(pl, a.owner, a); return null; }
    const few = gives_way(this, pl, inside, with_);
    if (few) { this.tell('taken', a.owner === 'you' ? `${few} men in ${pl.name} saw you coming and slipped away. You walk in without a fight.` : pl.owner === 'you' ? `Your ${few} men in ${pl.name} were far too few and slipped away. ${this.who(a.owner)} walks in.` : `${this.who(a.owner)} walks into ${pl.name}.`, pl.p, a.owner === 'you' ? 'good' : pl.owner === 'you' ? 'bad' : ''); this._take(pl, a.owner, a); return null; }
    return this._begin('storm', pl, inside, with_, pl.p);
  }
  _surround(a, pl) {
    if (pl.owner === a.owner) return;
    this._war(a.owner, pl);
    if (pl.siege) return;
    pl.siege = { by: a.owner, army: a.id, t: this.t, food: pl.kind === 'village' ? this.range(0.7, 1.1) : 1.5 + 0.22 * (pl.level || 1) + this.range(0, 0.4) };
    if (a.owner === 'you') this.tell('siege', `${pl.name} is surrounded. Nothing goes in. They may last ${pl.kind === 'village' ? 'four' : 'ten'} minutes, or come out and fight.`, pl.p, 'good');
    else if (pl.owner === 'you') this.tell('siege', `${this.who(a.owner)} has surrounded ${pl.name}. Nothing goes in or out.`, pl.p, 'bad');
  }
  _war(by, pl) {
    const o = pl.owner;
    if (by === 'you' && this.lords.has(o)) { const l = this.lords.get(o); if (l.truce > this.t) { feel_add(this, o, 'word', 'You broke your word', -45); for (const x of this.lords.values()) if (x !== l) feel_add(this, x.id, 'word', 'You broke your word to another', -14); l.truce = 0; } if (!l.at_war) { l.at_war = true; this.tell('war', `You are at war with ${l.name}.`, pl.p, 'bad'); } }
    else if (o === 'you' && this.lords.has(by)) { const l = this.lords.get(by); if (!l.at_war) { l.at_war = true; this.tell('war', `${l.name} is at war with you.`, pl.p, 'bad'); } }
    else if (this.lords.has(by) && this.lords.has(o)) { this.lords.get(by).foes[o] = 1; this.lords.get(o).foes[by] = 1; }
  }
  _take(pl, by, a) {
    const was = pl.owner;
    if (was === by) return;
    if (pl.id === 'home' && by !== 'you') {
      const back = this.mine('castle');
      this._own(pl, by); this.over = 'lost'; this.tell('lost', 'Your home keep has fallen. The story ends here.', pl.p, 'bad'); return;
    }
    this._free_hero(pl);
    this._own(pl, by); pl.siege = null; pl.queue = []; pl.garrison = {}; pl.vet = {}; pl.names = {}; pl.unrest = 0; pl.mending = false; pl.rule = by === 'you' && pl.kind !== 'site' ? '' : 'held'; pl.rule_t = this.t; pl.tax = 2;
    if (was === 'you') this.count.fell++; if (by === 'you') this.count.taken++;
    pl.mood = Math.min(pl.mood, 42); pl.grief += pl.kind === 'site' ? 0 : 6;
    if (a && this.armies.has(a.id)) {
      let need = pl.kind === 'site' ? HOLDS.site : pl.kind === 'village' ? HOLDS.village : by === 'you' ? HOLDS.castle : 26;
      if (pl.kind === 'village' && by !== 'you') need = 10;
      need = Math.min(need, Math.floor(count(a.units) * (by === 'you' ? HOLDS.share : 0.45)));
      if (by === 'you') need = Math.max(1, need);       // somebody always stays to hold it
      const hold = need;
      for (const k of ['militia', 'raider', 'spear', 'footman', 'pike', 'archer', 'bowman', 'crossbow', 'swords', 'armoured', 'rider', 'knight', 'scout', 'sapper', 'mason', 'crew']) while (need > 0 && a.units[k] > 0) { vet_move(a, pl, { [k]: 1 }); a.units[k]--; pl.garrison[k] = (pl.garrison[k] || 0) + 1; need--; }
      clean(a.units); a.order = { do: 'camp', place: pl.id, p: V(a.p.x, a.p.y) }; a.path = [];
      if (by === 'you') { const n = hold - need, left = count(a.units); a.order.why = `They took ${pl.name}. ${n} stay there to hold it, and the rest wait for your next order.`; this.tell('hold', `${n} ${n === 1 ? 'stays' : 'stay'} to hold ${pl.name}. ${left ? `${a.name} waits for you.` : `That was all of ${a.name}.`}`, a.p, 'good'); }
      if (!count(a.units)) this._end_army(a);
    }
    if (by === 'you' && pl.kind === 'castle' && !pl.people) {
      pl.people = 55 + pl.level * 8;
      const own = { fen: { woodcutter: 2 }, crag: { quarry: 2 }, vale: { farm: 2 }, ember: { mine: 1 }, mere: { fisher: 2 }, holt: { hunter: 2 }, tor: { quarry: 1, mine: 1 } }[pl.id] || {};
      pl.base = { house: 7, farm: 3, market: 1, ...own }; if (pl.id === 'vale') pl.base.farm = 5;
      const l = this.lords.get(pl.id); add(pl.store, { food: 180, wood: 120, stone: 140, iron: 30, gold: Math.min(420, 90 + (l?.gold || 0) * 0.5) });
    }
    if (by === 'you' && pl.kind === 'ruin' && !pl.people) { pl.people = 14; pl.base = { house: 2, farm: 1 }; add(pl.store, { food: 60, wood: 60, stone: 80 }); }
    if (by === 'you' && pl.kind === 'village') { const g = Math.min(40, 14 + pl.people); pl.store.gold += g; }
    if (by === 'you' && pl.kind !== 'site') this.tell('rule', `How will you rule ${pl.name}? Hard, bought off, or with one of their own in charge.`, pl.p, 'ask');
    link(this); this._stands.delete(pl.id);
    lords_after_take(this, pl, was, by, !a);
    if (by === 'you' && pl.kind === 'castle' && was === pl.id) spoils_of(this, pl.id);
    share_step(this);
  }

  // ---------------------------------------------------------------- carts
  _move_cart(k) {
    k.q.x = k.p.x; k.q.y = k.p.y;
    let left = k.speed * DT;
    while (left > 0 && k.path.length) { const g = k.path[0], d = dist(k.p, g); if (d <= left) { k.p.x = g.x; k.p.y = g.y; k.path.shift(); left -= d; } else { const m = left / d; k.p.x += (g.x - k.p.x) * m; k.p.y += (g.y - k.p.y) * m; left = 0; } if (barred(this, k)) return; }
    if (k.path.length || cart_stuck(this, k)) return;
    const to = this.places.get(k.to), l = this.lords.get(k.owner); if (to?.owner === k.owner && !cart_in(this, k, to)) return;
    this.carts.delete(k.id);
    if (to.owner !== k.owner) return;
    if (k.work) return wonder_cart(this, k);
    if (l) { l.gold += k.goods.gold + (k.goods.food + k.goods.wood + k.goods.stone) * 0.25 + k.goods.iron; return; }
    this.count.carts++;
    for (const g in k.goods) {      // what the stores cannot hold is sold at the gate for a little
      const cap = g === 'food' ? to.cap.food : g === 'gold' ? 1e9 : to.cap.goods, room = Math.max(0, cap - to.store[g]), in_ = Math.min(room, k.goods[g]), over = k.goods[g] - in_;
      to.store[g] += in_; if (over > 0) to.store.gold += over * C.price[g][1] * 0.6;
    }
    if (k.told) this.tell('cart', `A cart from ${this.places.get(k.from)?.name || 'the road'} has reached ${to.name}.`, to.p, 'good');
  }
  send_cart(from, to, goods, told = false) {
    const b0 = this.gate_of(to), a = this.gate_of(from, b0), b = this.gate_of(to, a), k = { id: this.next++, owner: from.owner, from: from.id, to: to.id, goods: { ...store0(), ...goods }, p: V(a.x, a.y), q: V(a.x, a.y), path: this.way(a, b, from.owner), speed: 2.1 * cart_speed(this, from.owner), told };
    if (k.path.blocked) k.blocked = 1;
    this.carts.set(k.id, k); return k;
  }
  // Villages and sites send what they made to your nearest castle by themselves.
  _auto_carts() {
    const L = this._list(), pl = L[Math.floor(this.n / 20) % L.length];
    if (!pl.owner || pl.owner === 'robbers' || (pl.kind !== 'village' && pl.kind !== 'site') || pl.siege || this.t - pl.sent < (pl.owner === 'you' && knows(this, 'collar') ? ART.collar.wait : 130)) return;
    if (pl.owner !== 'you') { pl.sent = this.t; const l = this.lords.get(pl.owner), to = l && this.places.get(l.id); if (to && to.owner === pl.owner && !to.siege && cart_way(this, pl, to)) this.send_cart(pl, to, { food: 10, wood: 8, gold: 5 }); return; }
    const S = pl.yard ||= store0(), g = store0(); let n = 0;
    for (const k of GOODS) { const v = Math.floor(Math.max(0, S[k])); g[k] = v; n += v * (k === 'gold' || k === 'iron' ? 3 : 1); }
    if (n < 24) return;
    let best = null, bd = 1e9;
    for (const q of L) if (q.owner === 'you' && (q.kind === 'home' || q.kind === 'castle') && !q.siege) { const d = dist(q.p, pl.p); if (d < bd) { bd = d; best = q; } }
    if (!best) return;
    pl.sent = this.t; if (!cart_way(this, pl, best)) return;
    for (const k in g) S[k] -= g[k];
    this.send_cart(pl, best, g);
  }
  pay_from(pl, gold) { let n = gold; for (const q of this._list()) if (q.owner === 'you' && q.store.gold > 0 && n > 0) { const g = Math.min(n, q.store.gold); q.store.gold -= g; n -= g; } if (n > 0.001 && pl) { this._unpaid(pl, n); } }
  _unpaid(pl, n) { pl.unpaid = (pl.unpaid || 0) + n; if (pl.unpaid > 6) { pl.unpaid = 0; const k = Object.keys(pl.garrison).filter(x => pl.garrison[x] > 0)[0]; if (k) { pl.garrison[k]--; if (!this._broke_t || this.t - this._broke_t > 120) { this._broke_t = this.t; this.tell('warn', 'You cannot pay your soldiers. Some are walking home.', pl.p, 'bad'); } } } }
  // Many soldiers cost more than twice as many as half of them: bread, boots and captains.
  wage_rise() { return (1 + this.soldiers() / 160) * hard(this).pay; }
  // One kind only gets dear: above six in ten of all your soldiers, the next one costs more, up to three times as much.
  dear(kind) {
    let all = 0, k = 0; const put = u => { for (const x in u) { all += u[x]; if (x === kind) k += u[x]; } };
    for (const q of this._list()) if (q.owner === 'you') { put(q.garrison); for (const j of q.queue) put({ [j.kind]: j.n }); }
    for (const a of this.armies.values()) if (a.owner === 'you') put(a.units);
    return all < 30 || kind === 'mason' || kind === 'crew' ? 1 : 1 + 2 * clamp((k / all - 0.6) / 0.3, 0, 1);
  }
  wealth(k) { let n = 0; for (const S of new Set(this._list().filter(q => q.owner === 'you').map(q => q.store))) n += S[k]; return n; }

  // ---------------------------------------------------------------- orders
  preview(cmd) { const r = this._plan(cmd); return { ok: r.ok, why: r.why || '', cost: r.cost || {}, pieces: r.pieces || [], gone: r.gone || [], tiles: r.tiles || [], cmd: cmd.cmd, ...r.detail, ...(r.paths && { paths: r.paths }) }; }
  do(cmd) {
    if (this.over === 'lost') return no('The story is over.');
    this.make();
    const r = this._plan(cmd);
    if (!r.ok || !r.act) return r;
    const out = r.act() || {}; link(this); even_all(this);
    return { ok: true, why: r.why || '', cost: r.cost || {}, ...r.detail, ...out };
  }
  _plan(cmd) {
    const by = cmd.by || 'you', op = Object.hasOwn(OPS, cmd.do) ? OPS[cmd.do] : null;      // by = who gives the order, never anything else
    if (!op) return no('Nobody knows that order.');
    const odd = odd_number(cmd);
    if (odd) return no(odd);
    let pl = cmd.place ? this.places.get(cmd.place) : null, a = cmd.army ? this.armies.get(cmd.army) : null;
    if (cmd.army) { if (!a) return no('That army is gone.'); if (a.owner !== by) return no('That army is not yours.'); if (a.fight && cmd.do !== 'home' && cmd.do !== 'hero') return no('They are in the middle of a fight.'); }
    if (cmd.place && !pl) return no('No such place.');
    if (HOLD.has(cmd.do) && (!pl || pl.owner !== by)) return no(pl ? `${pl.name} is not yours.` : 'Choose a place first.');
    return op(this, cmd, by, pl, a);
  }
  _pay(pl, cost) {
    for (const k in cost) if (cost[k] > 0 && pl.store[k] < cost[k]) return no(`Not enough ${k}${joined(this, pl) ? '' : ` in ${pl.name}`}: it takes ${Math.ceil(cost[k])} and you have ${Math.floor(pl.store[k])}.`);
    return null;
  }
  land_do(pl, cmd, only_look = false) {
    this._read_land();
    const L = this.land, S = pl.store;
    L.bag = { stone: Math.floor(S.stone), wood: Math.floor(S.wood), gold: Math.floor(S.gold) };
    const c = { ...cmd, place: pl.id };
    if (only_look) return L.preview(c);
    const r = L.do(c);
    if (r.ok) { for (const k in r.cost) S[k] = Math.max(0, S[k] - r.cost[k]); this._stands.delete(pl.id); stands(this, pl); }
    return r;
  }
  can_undo(place = 'home') { return !this.fights.some(f => f.place === place) && this.land.can_undo(place); }
  can_redo(place = 'home') { return !this.fights.some(f => f.place === place) && this.land.can_redo(place); }
  _hist(pl, back) {
    if (pl.owner !== 'you' || !(back ? this.can_undo(pl.id) : this.can_redo(pl.id))) return no(back ? 'Nothing to take back.' : 'Nothing to do again.');
    const upgrade = upgrade_history(this, pl, back); if (upgrade) return upgrade;
    return { ok: true, act: () => { const B = this.land.bag = { stone: Math.floor(pl.store.stone), wood: Math.floor(pl.store.wood), gold: Math.floor(pl.store.gold) }, was = { ...B }; if (this.land[back ? 'undo' : 'redo'](pl.id)) for (const k in was) pl.store[k] = Math.max(0, pl.store[k] + this.land.bag[k] - was[k]); this._stands.delete(pl.id); stands(this, pl); wonder_sync(this); } };
  }
  room_left() { let n = 0; for (const q of this._list()) if (q.owner === 'you') { n += beds(this, q) - count(q.garrison); for (const j of q.queue) n -= j.n; } for (const a of this.armies.values()) if (a.owner === 'you') n -= count(a.units); return n; }
  away() { let n = 0; for (const a of this.armies.values()) if (a.owner === 'you') n += count(a.units); return n; }
  soldiers() { let n = 0; for (const q of this._list()) if (q.owner === 'you') n += count(q.garrison); for (const a of this.armies.values()) if (a.owner === 'you') n += count(a.units); return n; }
  // A free spot for a building near a point, best ground first. For the test players and a "place it for me" button.
  spot(pl, kind, opt = {}) {
    const re = kind === 'woodcutter' || kind === 'quarry' || kind === 'mine' || kind === 'hunter' || kind === 'fisher' || FIELDS.includes(kind), T = Defs.HOUSE[kind];
    if (re) { const q = this._best_ground(pl, kind, opt); if (q !== undefined) return q; }
    const near = opt.near || pl.p, inner = opt.inner ?? 14, outer = opt.outer ?? 46; let best = null, bv = -1e9, tries = 0;
    for (let r = inner; r < outer; r += 3) {
      const n = Math.max(6, Math.floor(r * 0.9)), turn = (r * 1.7) % 1;
      for (let i = 0; i < n; i++) {
        const an = (i + turn) / n * Math.PI * 2, p = V(Math.round(near.x + Math.sin(an) * r), Math.round(near.y + Math.cos(an) * r));
        if (opt.keep_out && opt.keep_out(p, T)) continue;
        if (this.land.ground_at(p) !== 0 && this.land.ground_at(p) !== 1) continue;
        const v = -r;
        if (v <= bv) continue;
        const pv = this.land_do(pl, { do: 'house', kind, p, angle: 0 }, true);
        tries++;
        if (pv.ok || /^Not enough/.test(pv.why || '')) { return p; }
        if (tries > (opt.tries || 500)) return best;
      }
      if (best && !re) return best;
      if (best && bv > 26 - r - 3) return best;
    }
    return best;
  }
  // Trades that hang on the ground: every tile block of the place's land is priced quickly, the best few are tried.
  _best_ground(pl, kind, opt) {
    const L = this.land, box = new Map(), list = [], far = opt.outer ?? 46, T = Defs.HOUSE[kind];
    const put = q => { const k = Math.floor(q.x / 4) * 1000 + Math.floor(q.y / 4); box.set(k, (box.get(k) || 0) + 1); };
    if (kind === 'woodcutter' || kind === 'hunter') L.trees_near(pl.p, far + 16).forEach(put);
    else if (kind === 'fisher') for (let y = -far; y <= far; y++) for (let x = -far; x <= far; x++) { const p = V(pl.p.x + x, pl.p.y + y), g = L.ground_at(p); if (g === 3 || g === 5) put(p); }
    else if (kind === 'mine') L.ore.forEach(put);
    else if (kind === 'quarry') for (let y = -far; y <= far; y += 2) for (let x = -far; x <= far; x += 2) { const p = V(pl.p.x + x, pl.p.y + y); if (L.ground_at(p) === 2) put(p); }
    for (let y = -far; y <= far; y += 3) for (let x = -far; x <= far; x += 3) {
      const p = V(Math.round(pl.p.x + x), Math.round(pl.p.y + y)), r = Math.hypot(x, y);
      if (r < (opt.inner ?? 14) || r > far || L.zone(L.tile(p)) !== pl.id || L.ground_at(p) > 1 || (opt.keep_out && opt.keep_out(p, T))) continue;
      let n = 0;
      if (!FIELDS.includes(kind)) { const i = Math.floor(p.x / 4), j = Math.floor(p.y / 4), R = kind === 'woodcutter' || kind === 'hunter' ? 2 : 1; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) n += box.get((i + a) * 1000 + j + b) || 0; if (!n) continue; n = Math.min(1.2, n / (kind === 'woodcutter' || kind === 'hunter' || kind === 'fisher' ? 26 : kind === 'mine' ? 12 : 6)); } else n = L.yield_at('farm', p);
      if (kind === 'hunter' || kind === 'fisher') { n *= alone(this, kind, p, stands(this, pl).ids[kind]); if (n < 0.25) continue; }
      list.push([n * 30 - r * 0.5, p]);
    }
    list.sort((a, b) => b[0] - a[0] || a[1].x - b[1].x || a[1].y - b[1].y);
    for (const [, p] of list.slice(0, 90)) { const pv = this.land_do(pl, { do: 'house', kind, p, angle: 0 }, true); if (pv.ok || /^Not enough/.test(pv.why || '')) return p; }
    return null;
  }
  advice(id = 'home') { return advice(this, this.places.get(id)); }

  // ---------------------------------------------------------------- saving
  toDict() {
    this.make();
    if (this.fights.some(f => f.battle) && this.before_fight) return this.before_fight;
    return this._dict(this.land.toDict());
  }
  // The same as text, for a save in the middle of play: made once and not copied twice.
  toText() { this.make(); return this.fights.some(f => f.battle) && this.before_fight ? JSON.stringify(this.before_fight) : JSON.stringify(this._plain(this.land.toDict())); }
  _dict(land) { return JSON.parse(JSON.stringify(this._plain(land))); }
  _plain(land) {
    const d = { v: 1, plus: 1, land };
    for (const k of PLAIN) d[k] = this[k];
    d.redo = redo_of(this);
    for (const k of MAPS) d[k] = [...this[k].values()];
    d.carts = d.carts.map(k => ({ ...k, path: k.path.flatMap(q => [q.x, q.y]) }));      // long ways, as plain numbers: a third of the room
    d.places = d.places.map(q => { if (!joined(this, q)) return q; const o = { ...q, store: null }; delete o.larder; return o; });      // theirs are in the vault
    d.fights = this.fights.map(f => ({ ...f, battle: null, win: null, in: f.far ? f.in : undefined, gone: f.far ? f.gone : undefined, far: f.far ? far_pack(this, f) : undefined }));
    return d;
  }
  static fromDict(d) {
    d = JSON.parse(JSON.stringify(d));
    const c = new Campaign(d.seed, true);
    c.land = parts.loadLand(d.land);
    for (const k of PLAIN) c[k] = d[k];
    c.council ||= null; c.level ||= 'normal'; c.endless ||= null;
    for (const k of d.carts || []) if (typeof k.path?.[0] === 'number') k.path = k.path.flatMap((x, i, L) => i % 2 ? [] : [V(x, L[i + 1])]);
    for (const k of MAPS) c[k] = new Map((d[k] || []).map(x => [x.id, x]));
    for (const pl of c.places.values()) if (!pl.store) { pl.store = c.vault.store; if (pl.kind !== 'site') pl.larder = c.vault.larder; }
    c.fights = d.fights; roads_new(c, d);
    if (d.land.n === VALLEY) {
      const added = new Set(), state = c._rng;
      for (const q of c.land.places.values()) if (!c.places.has(q.id)) {
        added.add(q.id); c.places.set(q.id, make_place(q));
      }
      make_lords(c, added);
      if (c.last_war) for (const id of added) { const l = c.lords.get(id); if (l) l.apart = true; }      // the last war was sworn before they were heard of: it goes on without them
      for (const id of added) c._place_step(c.places.get(id), .001);
      c._rng = state;
      share_step(c);
      if (c.goal && ['ready', 'win'].includes(c.goal.id)) {
        const { text, help } = GOALS.find(g => g.id === c.goal.id);
        Object.assign(c.goal, { text, help });
      }
    }
    for (const pl of c.places.values()) { const q = c.land.places.get(pl.id); if (q) q.owner = pl.owner; if (pl.id === 'home') pl.hist ||= []; }
    if (!d.plus) for (const pl of c.places.values()) if (pl.owner === 'you' && pl.want?.farm === 1) delete pl.want.farm;      // older saves: plus in winter had pinned the farmers at 1
    const hm = c.places.get('home'), old = hm?.owner === 'you' && !('larder' in hm);      // a home that has fallen has none either
    for (const pl of c.places.values()) { if (pl.order) all_trades(pl.order); even(pl); }      // older saves: all food becomes mixed stores
    relink(c);
    if (old) c.goal_n = 0;      // new goals stand early in the list: those done are passed over at once
    c.works ||= []; c.wonders ||= []; research_new(c); war_new(c); c._fresh(); restore_builders(c); if (!c.tales) c.tales = tales0(c); if (!c.house) make_folk(c, true); c._warm(); council_wake(c); return c;
  }
}
const PLAIN = ['research', 'wonders', 'works', 'seed', 'n', 't', '_rng', 'next', 'day', 'weather', 'weather_t', 'asks', 'flags', 'league', 'count', 'goal_n', 'goals_done', 'goal', 'share', 'last_war', 'over', 'play_on', 'held', 'last_news', '_broke_t', 'happen', 'house', 'annals', 'tales', 'prisoners', 'reports', 'mercy', 'vault', 'council', 'level', 'reign_levels', 'endless'];
const MAPS = ['places', 'armies', 'carts', 'lords', 'heroes', 'folk'];
import { suits as suits_ } from './city.js';

// No order may carry a number that is missing or is no number: one of them in a store would spoil the whole game.
const NUMBERS = { jobs: ['n'], raise: ['n'], trade: ['n'], engine: ['n'], tax: ['level'], rations: ['level'], answer: ['ask'] };
const POINTS = { house: ['p'], tower: ['p'], gate: ['p'], trap: ['p'], wall: ['a', 'b'], paint: ['from', 'to'] };
const real = x => typeof x === 'number' && Number.isFinite(x), point = q => !!q && real(q.x) && real(q.y);
function odd_number(cmd) {
  const WHY = 'That order has a number missing.';
  for (const k of NUMBERS[cmd.do] || []) if (!real(cmd[k]) || !Number.isInteger(cmd[k])) return WHY;
  if (cmd.do === 'talk' && cmd.what === 'gift' && !real(cmd.gold)) return WHY;
  if (cmd.gold !== undefined && cmd.gold !== null && !real(cmd.gold)) return WHY;
  for (const t of ['units', 'engines']) for (const k in cmd[t] || {}) if (!Number.isInteger(cmd[t][k]) || cmd[t][k] < 0) return WHY;
  for (const k in cmd.goods || {}) if (!real(cmd.goods[k]) || cmd.goods[k] < 0) return WHY;
  if (cmd.p !== undefined && cmd.p !== null && !point(cmd.p)) return WHY;
  const x = cmd.cmd;
  if (cmd.do === 'build') {
    if (!x) return 'Build what?';
    for (const k of POINTS[x.do] || []) if (!point(x[k])) return WHY;
    if (x.do === 'paint' && !real(x.r)) return WHY;
  }
  const deep = o => { for (const k in o) { const v = o[k]; if (typeof v === 'number' ? !Number.isFinite(v) : v && typeof v === 'object' && deep(v)) return true; } return false; };
  return deep(cmd) ? WHY : '';
}
const HOLD = new Set(['build', 'raise', 'army', 'tax', 'rations', 'jobs', 'rule', 'mend', 'trade', 'gear']);
const OPS = {
  ...upgrade_ops, ...research_ops, ...wonder_ops,
  build(c, cmd, by, pl) {
    const x = cmd.cmd || {};
    const full = limits(c, pl, x) || wonder_limits(c, pl, x); if (full) return no(full);
    if (x.do === 'hire') return no('Raise soldiers with the soldiers button.');
    if (pl.siege || c.fights.some(f => f.place === pl.id)) return no('Not while enemies are at the gate.');
    const at = x.p || x.a || x.from;
    if (at && x.do !== 'sell' && x.do !== 'change') for (const a of c.armies.values()) if (c.hostile(a.owner, by) && dist(a.p, at) < 18) return no('Enemies are less than 18 tiles away. Nobody can build here now.');
    const r = c.land_do(pl, x, true);
    if (!r.ok) return r;
    return { ...r, act: () => { const o = c.land_do(pl, x); if (x.do === 'house' || x.do === 'sell') wonder_sync(c); return o; } };
  },
  undo(c, cmd, by, pl) { return c._hist(pl || c.places.get('home'), true); },
  redo(c, cmd, by, pl) { return c._hist(pl || c.places.get('home'), false); },
  mend(c, cmd, by, pl) {
    let hurt = 0; for (const q of c.land.pieces.values()) if (q.place === pl.id && !q.sound()) hurt++;
    if (!hurt) return no('Nothing needs mending.');
    return { ok: true, why: `${hurt} pieces to mend. Masons make it quicker.`, act: () => { pl.mending = true; } };
  },
  raise(c, cmd, by, pl) {
    const { kind, n = 1 } = cmd, C_ = C.raise[kind];
    if (!C_ || !SOLDIERS.includes(kind)) return no('Nobody like that to raise.');
    if (n < 0) { const m = Math.min(-n, pl.garrison[kind] || 0); return m ? { ok: true, act: () => { vet_drop(pl, { [kind]: m }); pl.garrison[kind] -= m; clean(pl.garrison); pl.people += m; } } : no('You do not have any of them here.'); }
    if (pl.kind === 'site') return no('Nobody lives here to take up arms. Send soldiers from another place.');
    if (pl.kind === 'village' && !stands(c, pl).n.barracks) return no('Build a barracks here first.');
    if (pl.siege) return no('Not while the place is surrounded.');
    if (kind === 'rider' || kind === 'knight') { const horse = u => (u.knight || 0) + (u.rider || 0), room = horses(stands(c, pl)); let k = 0; for (const q of c._list()) if (q.owner === 'you') { k += horse(q.garrison); for (const j of q.queue) if (j.kind === 'knight' || j.kind === 'rider') k += j.n; } for (const a of c.armies.values()) if (a.owner === 'you') k += horse(a.units); let all = 0; for (const q of c._list()) if (q.owner === 'you') all += horses(stands(c, q)); if (!room) return no(`${kind === 'rider' ? 'Riders' : 'Knights'} need a stable. One has room for 8 horses.`); if (k + n > all) return no(`Your stables have room for ${all} horses and you have ${k}. Build another stable.`); }
    if (c.room_left() < n) return no(`No beds for ${n} more soldiers: ${Math.max(0, c.room_left())} are free. A barracks has 12.`);
    const stay = pl.kind === 'village' ? 24 : 15; if (pl.people - n < stay) return no(`Only ${Math.floor(pl.people)} people live here, and ${stay} must stay to work.`);
    const dear = c.dear(kind), cost = {}; for (const k in C_) cost[k] = Math.ceil(C_[k] * n * (!stands(c, pl).n.smithy ? 1 : k === 'iron' ? 0.5 : k === 'gold' ? 0.85 : 1) * (k === 'gold' ? folk_price(c, pl) : 1) * dear);
    return c._pay(pl, cost) || { ok: true, why: dear > 1.15 ? `You have so many ${plural(kind)} that good ones are hard to find. Other soldiers are cheaper now.` : '', cost, act: () => { for (const k in cost) pl.store[k] -= cost[k]; pl.people -= n; const last = pl.queue.at(-1); if (last && last.kind === kind) last.n += n; else pl.queue.push({ kind, n, t: C.raise_time[kind] }); } };
  },
  army(c, cmd, by, pl) {
    const u = clean({ ...cmd.units }), e = cmd.engines || {};
    if (!count(u)) return no('Choose who goes.');
    for (const k in u) if ((pl.garrison[k] || 0) < u[k]) return no(`Only ${pl.garrison[k] || 0} ${plural(k)} here.`);
    const h = cmd.hero ? c.heroes.get(cmd.hero) : null;
    if (cmd.hero) { if (!h || h.dead) return no('That hero is gone.'); if (h.place !== pl.id) return no(`${h.name} is not here.`); if (h.hurt) return no(`${h.name} is still wounded.`); }
    return { ok: true, act: () => {
      const own = { units: {}, vet: {}, names: {} }; vet_move(pl, own, u); let fed = 0.5;
      for (const k in u) pl.garrison[k] -= u[k]; clean(pl.garrison);
      const p = c.gate_of(pl), men = count(u); const bag = by === 'you' && knows(c, 'train') ? ART.train.bag : 6; let food = 6;
      if (by === 'you') { food = Math.min(bag, Math.max(0, pl.store.food * 0.7) / men); fed = take_food(c, pl, food * men).good; }
      const id = c.next++; c.army_n = (c.army_n || 0);
      const n = c.flags['armies_' + by] = (c.flags['armies_' + by] || 0) + 1;
      const a = { id, owner: by, name: cmd.name || (by === 'you' ? (h ? `${h.name}'s army` : ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][(n - 1) % 8] + ' army') : `${c.who(by)}'s men`), units: u, engines: clean({ ...e }), making: null, plans: [], hero: h ? h.id : '', p: V(p.x, p.y), q: V(p.x, p.y), path: [], order: { do: 'camp', place: pl.id, p: V(p.x, p.y) }, food, camp: true, fight: 0, speed: 1.6, seen: by === 'you', warned: '', warned_t: 0, hold: 0, safe: 0, follow: 0, join: 0, loot: null, from: pl.id, vet: own.vet, names: own.names, gear: { ...gear0(), ...pl.gear }, supply: clamp(food / 2.5, 0, 1), fed }; army_new(a);
      if (h) { h.army = id; h.place = ''; if (pl.hero === h.id) pl.hero = ''; }
      if (a.owner === 'you') a.back ??= null; c.armies.set(id, a); a.speed = c.speed_of(a);
      if (by === 'you') c.tell('army', `${a.name} stands ready outside ${pl.name}: ${men} soldiers.`, p, 'good');
      return { id };
    } };
  },
  march(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    const b = cmd.to ? c.armies.get(cmd.to) : null;
    if (!pl && !cmd.p && !b) return no('Where to?');
    return { ok: true, act: () => c.send(a, { do: 'march', place: pl?.id || '', p: cmd.p, to: b?.id }) };
  },
  camp(c, cmd, by, pl, a) { if (!a) return no('Choose an army.'); return { ok: true, act: () => { a.path = []; a.follow = a.join = 0; a.camp = true; a.order = { do: 'camp', p: V(a.p.x, a.p.y), place: '', why: 'You told them to camp here.' }; } }; },
  home(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    if (a.fight) {
      const f = c.fights.find(x => x.id === a.fight);
      if (f?.battle || f?.far) return { ok: true, act: () => { const s = f.a[0].includes(a.id) ? 0 : 1; (f.quit ||= []).push(s); if (f.battle) f.battle.leave?.(s); else far_plus(c, f, { leave: s }); } };
      return { ok: true, why: 'They break off. Some will not get away.', act: () => { for (const k in a.units) a.units[k] = Math.floor(a.units[k] * 0.75); a.engines = {}; c._leave(f, a); } };
    }
    if (pl && pl.owner !== by) return no(`${pl.name} is not yours.`);
    return { ok: true, act: () => { a.follow = a.join = 0; if (pl) { a.order = { do: 'home', place: pl.id }; a.camp = false; a.stay_t = 0; if (at_door(c, a, pl)) { a.path = []; a.blocked = 0; } else c._walk(a, c.gate_of(pl, a.p)); if (!a.path.length && !no_way(c, a)) c._arrive(a); } else if (c._home(a) && !a.path.length) c._arrive(a); } };
  },
  storm(c, cmd, by, pl, a) { return c._go_at('storm', cmd, by, pl, a); },
  surround(c, cmd, by, pl, a) { return c._go_at('surround', cmd, by, pl, a); },
  raid(c, cmd, by, pl, a) { return cmd.target !== undefined ? raid_target(c, cmd, by, pl, a) : c._go_at('raid', cmd, by, pl, a); },
  split(c, cmd, by, pl, a) {
    const u = clean({ ...cmd.units });
    if (!a) return no('Choose an army.');
    if (!count(u) || count(u) >= count(a.units)) return no('Both halves need at least one soldier.');
    for (const k in u) if ((a.units[k] || 0) < u[k]) return no(`Only ${a.units[k] || 0} ${plural(k)} here.`);
    if (cmd.hero && a.hero !== cmd.hero) return no('That hero does not lead this army.');
    return { ok: true, act: () => {
      const own = { units: {}, vet: {}, names: {} }; vet_move(a, own, u);
      for (const k in u) a.units[k] -= u[k]; clean(a.units);
      const e = clean({ ...cmd.engines }); for (const k in e) { e[k] = Math.min(e[k], a.engines[k] || 0); a.engines[k] -= e[k]; } clean(a.engines); clean(e);
      const id = c.next++, n = c.flags['armies_' + by] = (c.flags['armies_' + by] || 0) + 1, p = V(a.p.x + 2.5, a.p.y + 1); if (!c._clear(a.p, p, a.owner)) { p.x = a.p.x; p.y = a.p.y; }
      const b = { ...a, id, name: ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][(n - 1) % 8] + ' army', units: u, engines: e, making: null, plans: [], hero: cmd.hero || '', p, q: V(p.x, p.y), path: [], order: { do: 'camp', p: V(p.x, p.y), place: '' }, loot: null, camp: true, follow: 0, join: 0, vet: own.vet, names: own.names, gear: { ...gear0(), ...a.gear }, line: null, hid: false, back: a.back ? { ...a.back } : null };
      if (cmd.hero) { a.hero = ''; c.heroes.get(cmd.hero).army = id; }
      c.armies.set(id, b); return { id };
    } };
  },
  join(c, cmd, by, pl, a) { const b = c.armies.get(cmd.to); if (!a || !b || a === b || b.owner !== by) return no('Choose two armies of yours.'); return { ok: true, act: () => { c.send(a, { do: 'march', to: b.id }); a.join = b.id; if (dist(a.p, b.p) < 2.5 && c._sight(a.p, b.p)) c._merge(a, b); } }; },
  engine(c, cmd, by, pl, a) {
    const E = C.engine[cmd.kind], n = cmd.n || 1;
    if (!a || !E) return no('Choose an army and a machine.');
    const lord = by !== 'you';
    let best = null, bd = 1e9;
    if (!lord) for (const q of c._list()) if (q.owner === 'you' && q.kind !== 'site' && !q.siege && q.store.wood >= E.wood * n) { const d = dist(q.p, a.p); if (d < bd) { bd = d; best = q; } }
    if (!lord && !best) return { ...no(`No place of yours has ${E.wood * n} wood to send.`), cost: { wood: E.wood * n } };
    if ((a.units.crew || 0) < 1 && ['tower', 'thrower'].includes(cmd.kind)) return no('Only a siege crew can build that. Bring some.');
    return { ok: true, cost: { wood: E.wood * n }, act: () => { if (best) best.store.wood -= E.wood * n; const m = { kind: cmd.kind, n, t: E.time, of: E.time, left: 1 }; if (a.making) a.plans.push(m); else a.making = m; } };
  },
  cart(c, cmd, by) {
    const A = c.places.get(cmd.from), B = c.places.get(cmd.to);
    if (!A || !B || A === B || A.owner !== by || B.owner !== by) return no('Carts go between two places of yours.');
    if (A.siege || B.siege) return no('The road is closed. A place is surrounded.');
    if (A.store === B.store) return no('All your places share one store now. There is nothing to send.');
    const g = {}; let n = 0; for (const k of GOODS) { const v = Math.floor(cmd.goods?.[k] || 0); if (v > 0) { if (A.store[k] < v) return no(`Not enough ${k} in ${A.name}: you want to send ${v} and have ${Math.floor(A.store[k])}.`); g[k] = v; n += v; } }
    if (!n) return no('Load something first.');
    return { ok: true, act: () => { for (const k in g) A.store[k] -= g[k]; return { id: c.send_cart(A, B, g, true).id }; } };
  },
  tax(c, cmd, by, pl) { return C.tax[cmd.level] ? { ok: true, act: () => { pl.tax = cmd.level; } } : no('No such tax.'); },
  rations(c, cmd, by, pl) { return pl.kind === 'site' ? no('Nobody lives here.') : C.rations[cmd.level] ? { ok: true, act: () => { pl.rations = cmd.level; city_step(c, pl, 0); } } : no('Small, normal or generous?'); },
  jobs(c, cmd, by, pl) {
    const j = pl.jobs.find(x => x.id === cmd.trade);
    if (!j) return no('Nobody does that here yet.');
    const lim = pl.want[j.id] ?? j.max, rest = rests(j.id, c.season);      // they stand still in winter: plus and minus count from the limit, not from the nobody at work
    return { ok: true, act: () => { pl.want[j.id] = clamp((rest ? lim : cmd.n > 0 ? j.n : Math.min(j.n, lim)) + cmd.n, 0, j.max); if (cmd.n > 0) { pl.order.splice(pl.order.indexOf(j.id), 1); pl.order.unshift(j.id); if (pl.want[j.id] >= j.max) delete pl.want[j.id]; } city_step(c, pl, 0); } };
  },
  trade(c, cmd, by, pl) {
    const P = Object.hasOwn(C.price, cmd.good || '') && [buy_price(c, cmd.good), sell_price(c, cmd.good)], n = Math.floor(cmd.n || 0);
    if (!P || !n) return no('Buy or sell what?');
    if (!stands(c, pl).n.market) return no('You need a market to buy and sell.');
    const m = c.season === 3 && cmd.good === 'food' ? 1.4 : 1;
    if (n > 0) { const g = P[0] * n * m; return c._pay(pl, { gold: g }) || { ok: true, cost: { gold: g }, act: () => { pl.store.gold -= g; pl.store[cmd.good] += n; } }; }
    if (pl.store[cmd.good] < -n) return no(`You want to sell ${-n} ${cmd.good} and have ${Math.floor(pl.store[cmd.good])}.`);
    return { ok: true, cost: { gold: P[1] * n * m }, act: () => { pl.store[cmd.good] += n; pl.store.gold += -n * P[1] * m; } };
  },
  rule(c, cmd, by, pl) {
    if (pl.id === 'home' || pl.kind === 'site') return no('This place needs no ruler but you.');
    if (!['hard', 'buy', 'local'].includes(cmd.how)) return no('Hard, buy or local?');
    if (cmd.how === pl.rule) return no('That is how it is ruled now.');
    const cost = cmd.how === 'buy' ? { gold: pl.kind === 'village' ? 45 : 160 } : {}, from = pl.store.gold >= (cost.gold || 0) ? pl : c.places.get('home');
    return (cost.gold && c._pay(from, cost)) || { ok: true, cost, act: () => {
      if (cost.gold) from.store.gold -= cost.gold;
      pl.rule = cmd.how; pl.rule_t = c.t; pl.unrest = 0;
      if (cmd.how === 'buy') { pl.joy = 16; pl.joy_why = 'Your gifts'; pl.mood = Math.max(pl.mood, 50); }
      if (cmd.how === 'local') pl.mood = Math.max(pl.mood, 46);
      if (cmd.how === 'hard') for (const l of c.lords.values()) feel_add(c, l.id, 'hard', 'You rule hard', -4);
      c.tell('rule', { hard: `${pl.name} is ruled hard. More gold, and hate in every window.`, buy: `Gifts are handed out in ${pl.name}. They settle down.`, local: `A headman of their own runs ${pl.name} for you.` }[cmd.how], pl.p, cmd.how === 'hard' ? '' : 'good');
    } };
  },
  hero(c, cmd, by, pl, a) {
    const h = c.heroes.get(cmd.hero);
    if (!h || h.dead) return no('That hero is gone.');
    if (h.army && c.armies.get(h.army)?.fight) return no(`${h.name} is fighting.`);
    if (a) { if (h.hurt) return no(`${h.name} is still wounded.`); if (a.hero) return no(`${c.heroes.get(a.hero).name} leads them already.`); const at = h.army ? c.armies.get(h.army).p : c.places.get(h.place).p; if (dist(at, a.p) > 32) return no(`${h.name} is ${Math.round(dist(at, a.p))} tiles away. Bring them within 32 first.`); }
    else if (!pl || pl.owner !== by) return no('Send the hero to a place or an army of yours.');
    return { ok: true, act: () => { if (h.army) { const o = c.armies.get(h.army); if (o) o.hero = ''; } for (const q of c.places.values()) if (q.hero === h.id) q.hero = ''; h.army = a ? a.id : 0; h.place = a ? '' : pl.id; if (a) a.hero = h.id; else pl.hero = h.id; } };
  },
  talk(c, cmd, by, pl) { return talk(c, cmd, pl); },
  answer(c, cmd) { return answer(c, cmd); },
  person(c, cmd, by) { return person_order(c, cmd, by); },
  marry(c, cmd, by) { return marry_order(c, cmd, by); },
  raise_child(c, cmd, by) { return raise_order(c, cmd, by); },
  heir(c, cmd, by) { return heir_order(c, cmd, by); },
  feast(c, cmd, by) { return feast_order(c, cmd, by); },
  lead(c, cmd, by, pl, a) { return lead_order(c, cmd, by, a); },
  ...war_ops,
  council: (c, cmd, by) => council_order(c, cmd, by), level: (c, cmd, by) => level_order(c, cmd, by),
  find: (c, cmd) => find(c, cmd),
};
Object.assign(Campaign.prototype, {
  send(a, o) {
    a.follow = o.to || 0; a.join = 0; a.camp = false; a.hold = 0;
    const pl = o.place ? this.places.get(o.place) : null, b = o.to ? this.armies.get(o.to) : null;
    const to = pl ? this.gate_of(pl, a.p, a.owner) : b ? b.p : o.p;
    a.order = { do: o.do, place: o.place || '', p: V(to.x, to.y) }; a.warned = ''; a.stay_t = 0;
    this._walk(a, to); a.step = 0;
    if (pl && pl.owner && pl.owner !== a.owner && (o.do === 'siege' || o.do === 'surround' || o.do === 'march')) stand_off(this, a, pl);
    if (pl && (pl.kind === 'village' || pl.kind === 'site' && this.land.keep(pl.id)) && pl.owner !== a.owner) this._stop_short(a, pl.p, pl.rim + 3);
    if ((dist(a.p, to) < 2 || !a.path.length) && !b) { a.path = []; if (!no_way(this, a)) this._arrive(a); }
  },
  _stop_short(a, p, r) {          // they halt outside, not in the middle of the green
    if (dist(a.p, p) <= r) { a.path = []; return; }
    let from = a.p;
    for (let i = 0; i < a.path.length; i++) {
      const to = a.path[i];
      if (dist(to, p) < r) { let lo = 0, hi = 1; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (dist(V(from.x + (to.x - from.x) * m, from.y + (to.y - from.y) * m), p) < r) hi = m; else lo = m; } a.path.length = i; a.path.push(V(from.x + (to.x - from.x) * lo, from.y + (to.y - from.y) * lo)); return; }
      from = to;
    }
  },
  _go_at(what, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    if (!pl) return no('Choose a place.');
    if (pl.owner === by) return no(`${pl.name} is already ${by === 'you' ? 'yours' : 'held'}.`);
    if (what === 'surround' && pl.kind === 'site') return no('There is nothing to surround. Just march in.');
    const l = this.lords.get(pl.owner), word = by === 'you' && l && l.truce > this.t ? `You gave ${l.name} your word. Breaking it will be remembered.` : '';
    return { ok: true, why: word, act: () => { if (Walls.by(this.land, pl, a.p, 9) || before(this, pl, a.p)) { a.path = []; a.blocked = 0; a.step = 0; a.camp = true; a.follow = a.join = 0; a.order = { do: what, place: pl.id, p: V(a.p.x, a.p.y) }; if (what === 'storm') this._storm(a, pl); else if (what === 'surround') this._surround(a, pl); else a.raid_t = 0; } else this.send(a, { do: what, place: pl.id }); } };
  },
  _leave(f, a) {
    for (const s of f.a) { const i = s.indexOf(a.id); if (i >= 0) s.splice(i, 1); }
    a.fight = 0; a.safe = this.t + 60; const h = fall_back(this, a) || this._home(a);
    if (!f.a[1].length && !f.out) { this.fights.splice(this.fights.indexOf(f), 1); for (const id of f.a[0]) { const b = this.armies.get(id); if (b) b.fight = 0; } }
    else if (!f.a[0].length && f.kind !== 'storm') { this.fights.splice(this.fights.indexOf(f), 1); for (const id of f.a[1]) { const b = this.armies.get(id); if (b) b.fight = 0; } }
    if (a.owner === 'you') this.tell('army', `${a.name} breaks off and falls back${h ? ' to ' + h.name : ''}.`, a.p, 'bad');
  },
});

