// Test players for the campaign. They use only do(), like everybody. bot.turn(c) gives at most `orders` orders.
import { bot_upgrade, horses } from './upgrade.js';
import { power, count } from './campaign.js';
import { stands, needs } from './city.js';
import { terms_of } from './war.js';
import { best_research, two_at_once, has } from './research.js';
import { KINDS, WONDERS, building } from './wonders.js';

const V = (x, y) => ({ x, y }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// every = seconds between looks, orders = most orders in one look
export const STYLES = {
  tall: { every: 5, orders: 2, army: 0.42, start: 420, city: 0.9, wall: 1, war: 1, guard: 0.28, diet: 'grain' },
  wide: { every: 5, orders: 2, army: 0.42, start: 420, city: 1.35, wall: 1, war: 1, guard: 0.28 },
  steady: { every: 5, orders: 2, army: 0.42, start: 420, city: 1, wall: 1, war: 1, guard: 0.28 },
  warlord: { every: 5, orders: 3, army: 0.55, start: 300, city: 0.8, wall: 1, war: 1.5, guard: 0.2, rule: 'hard', tax: 2, diet: 'wild' },
  builder: { every: 5, orders: 2, army: 0.38, start: 700, city: 1.4, wall: 2, war: 0.8, guard: 0.35, gifts: 1, castle_at: 3600, diet: 'herds' },
  peaceful: { every: 5, orders: 2, army: 0.3, start: 700, city: 1.3, wall: 2, war: 0, guard: 1, gifts: 2, diet: 'grain' },
  slow: { every: 20, orders: 1, diet: 'grain', army: 0.4, start: 420, city: 1, wall: 1, war: 1, guard: 0.3 },
  idle: { every: 60, orders: 0 },
  turtle: { every: 5, orders: 2, army: 0.1, start: 400, city: 0.5, wall: 3, war: 0, guard: 1 },
  archers: { every: 5, orders: 2, army: 0.4, start: 420, city: 1, wall: 0, war: 1, guard: 0.3, only: 'archer', plain: 1 },
  spears: { every: 5, orders: 2, army: 0.4, start: 420, city: 1, wall: 0, war: 1, guard: 0.3, only: 'spear', plain: 1 },
  farms: { every: 5, orders: 2, only_build: ['farm', 'house'], army: 0, city: 1, wall: 0, war: 0 },
  walls: { every: 5, orders: 2, only_build: [], army: 0, city: 0, wall: 3, war: 0 },
};
const VALUE = { castle: 24, village: 3, ruin: 4, site: 1 };
const MIX = { archer: 0.4, spear: 0.3, swords: 0.3 };

export class Bot {
  constructor(style = 'steady', change = {}) { this.style = style; this.s = { ...STYLES[style], ...change }; this.at = 0; this.done = 0; this.bad = {}; this.wait = {}; }
  turn(c) {
    if (c.t < this.at || c.over === 'lost') return;
    this.at = c.t + this.s.every;
    for (let i = 0; i < this.s.orders; i++) if (!this.next(c)) break;
  }
  say(c, cmd) { const r = c.do(cmd); if (r.ok) this.done++; else this.bad[cmd.do + ': ' + (r.why || '').replace(/\d+/g, '#')] = (this.bad[cmd.do + ': ' + (r.why || '').replace(/\d+/g, '#')] || 0) + 1; return r; }
  yes(c, cmd) { return this.say(c, cmd).ok; }
  soon(c, key, secs) { if ((this.wait[key] || 0) > c.t) return false; this.wait[key] = c.t + secs; return true; }
  next(c) { const h = c.places.get('home'); return this.letters(c, h) || this.family(c, h) || this.rule(c) || this.keep_house(c, h) || this.learn(c) || this.great(c, h) || this.war_arts(c, h) || this.armies(c, h) || this.raise(c, h) || this.build(c, h) || this.words(c, h) || this.others(c); }

  // What the scholars study next: the aims in turn. A great work as soon as the stores can bear it.
  // For comparing: {no_learn: 1} learns nothing, {skip: ['longbow']} never that one, {first: ['longbow']} that one first, {no_work: 1 | ['palace']}, {only_work: 'arena'}
  learn(c) {
    const s = this.s, R = c.research; if (s.plain || s.only_build || s.no_learn || !s.orders || (R.now && (R.queue.length || !two_at_once(c))) || !this.soon(c, 'learn', 15)) return false;
    const aims = s.aims || (s.war > 1.2 ? ['war', 'wealth', 'war', 'food'] : s.city > 1.2 ? ['building', 'food', 'wealth', 'learning'] : ['wealth', 'food', 'war', 'building', 'learning']), skip = new Set(s.skip || []);
    const id = (s.first || []).find(k => !has(c, k) && c.preview({ do: 'research', id: k }).ok) || best_research(c, aims[(R.done.length + R.queue.length) % aims.length], skip);
    return !!id && this.yes(c, { do: 'research', id });
  }
  great(c, h) {
    const s = this.s, S = h.store; if (s.plain || s.only_build || s.no_work === 1 || !s.city || h.siege || c.last_war === 2 && s.war <= 1.2 || building(c) || S.stone < 170 || S.wood < 170 || S.gold < 170 || h.people < 90 || !this.soon(c, 'great', 40)) return false;
    for (const k of s.only_work ? [s.only_work] : s.war > 1.2 ? ['arena', 'tower', 'harbour', 'palace', 'library', 'cathedral'] : s.city > 1.2 ? ['cathedral', 'library', 'harbour', 'palace', 'arena', 'tower'] : ['arena', 'cathedral', 'harbour', 'library', 'palace', 'tower']) {
      if (c.wonders.some(W => W.kind === k) || s.no_work?.includes?.(k) || !WONDERS[k].needs.every(n => has(c, n)) || (this.wait['no' + k] || 0) > c.t) continue;
      const p = c.spot(h, k, { keep_out: s.wall ? this.keep_out(h) : null, outer: 60 }); if (p) return this.yes(c, { do: 'build', place: 'home', cmd: { do: 'house', kind: k, p, angle: 0 } }); this.wait['no' + k] = c.t + 900;
    }
    return false;
  }

  letters(c, h) {
    for (const q of c.asks) {
      const l = c.lords.get(q.lord), first = q.options[0], last = q.options.at(-1);
      let want = first;
      if (q.tale) { const can = q.options.filter(o => !o.cost || Object.keys(o.cost).every(k => h.store[k] >= o.cost[k] * 1.5)), L = can.length ? can : [last]; want = this.s.pick ? this.s.pick(c, q, L) : L[(q.id * 7 + c.seed * 3 + q.tale.length) % L.length]; }
      if (l && q.kind === 'demand') want = h.store.gold > q.gold * 2 && this.s.war < 1.2 && c.share < 0.3 ? first : last;
      if (l && q.kind === 'help') want = h.store.gold > 200 ? first : last;
      if (l && q.kind === 'peace') want = this.s.war > 1.2 && !q.gold ? last : first;
      if (!l && !q.tale && first.cost) for (const k in first.cost) if (h.store[k] < first.cost[k] * 1.6) want = last;
      return this.yes(c, { do: 'answer', ask: q.id, pick: want.id }) || this.yes(c, { do: 'answer', ask: q.id, pick: last.id });
    }
    return false;
  }
  // The family: an heir, a feast in autumn or in the middle of the winter, a word for the bitter ones. A warlord rides with his army.
  family(c, h) {
    const H = c.house; if (!H || !this.soon(c, 'family', 20)) return false;
    const heir = c.folk.get(H.heir), kids = H.tree.map(e => c.folk.get(e.id)).filter(p => p && !p.dead && !p.gone && !p.turned_away && p.of?.includes(H.ruler)).sort((a, b) => a.born - b.born);
    if ((!heir || heir.dead) && kids[0] && c.day > 50 && this.yes(c, { do: 'heir', who: kids[0].id })) return true;
    if ((c.season === 2 || c.season === 3) && h.food_days > (c.season === 3 ? 12 : 9) && this.soon(c, 'feast', 1200) && this.yes(c, { do: 'feast', reason: c.season === 2 ? 'harvest' : 'midwinter', food: 1, guests: [], aim: '' })) return true;
    const low = [...c.folk.values()].find(p => !p.dead && !p.gone && p.mood < 30); if (low && h.store.gold > 200 && this.yes(c, { do: 'person', what: 'grant', who: low.id, gold: 40 })) return true;
    if (this.style === 'warlord' && !H.lead && this.soon(c, 'lead', 700)) { const a = [...c.armies.values()].find(q => q.owner === 'you' && count(q.units) > 14); if (a) return this.yes(c, { do: 'lead', army: a.id }); }
    return false;
  }
  rule(c) {
    for (const pl of c.mine()) {
      if (pl.id === 'home' || pl.kind === 'site') continue;
      const gold = c.places.get('home').store.gold;
      if (pl.rule === '') { const how = this.s.rule || (gold > 260 ? 'buy' : 'local'); if (this.yes(c, { do: 'rule', place: pl.id, how })) return true; if (this.yes(c, { do: 'rule', place: pl.id, how: 'local' })) return true; }
      if (pl.unrest > 0.5 && this.soon(c, 'calm' + pl.id, 120)) { if (pl.rule === 'hard') return this.yes(c, { do: 'rule', place: pl.id, how: gold > 120 ? 'buy' : 'local' }); if (gold > 30 && pl.kind === 'village') return this.yes(c, { do: 'talk', place: pl.id, what: 'gift', gold: 20 }); }
    }
    return false;
  }
  keep_house(c, h) {
    const S = h.store, mouths = h.people + count(h.garrison);
    const thin = S.food < mouths * 1.2 && h.flow.food < 0 ? 0 : S.food > mouths * 2 || h.flow.food > 5 ? 1 : h.rations ?? 1;      // small meals until there is more again
    if (thin !== (h.rations ?? 1) && this.soon(c, 'rations', 60)) return this.yes(c, { do: 'rations', place: 'home', level: thin });
    for (const pl of c.mine()) if ((pl.kind === 'home' || pl.kind === 'castle') && this.soon(c, 'tax' + pl.id, 60)) {
      const want = pl.mood < 40 ? Math.max(0, pl.tax - 1) : pl.aim > 50 && S.gold < 150 && pl.tax < (this.s.tax ?? 2) ? pl.tax + 1 : pl.aim > 84 && pl.tax === 2 ? 3 : pl.aim < 46 && pl.tax > 1 ? pl.tax - 1 : pl.tax < 2 && pl.aim > 60 ? 2 : pl.tax;
      if (want !== pl.tax) return this.yes(c, { do: 'tax', place: pl.id, level: want });
    }
    if (!this.s.only_build && stands(c, h).n.market) {
      const lasts = c.season === 3 ? 1.5 : c.season === 2 ? 1 : 1.6;
      if (S.food < mouths * lasts && S.gold > 40 && this.soon(c, 'food', 20)) return this.yes(c, { do: 'trade', place: 'home', good: 'food', n: Math.min(90, Math.floor(S.gold * 0.5 / 0.7)) });
      for (const g of ['stone', 'wood', 'iron']) if (S[g] > h.cap.goods * 0.92 && this.soon(c, 'sell', 30)) return this.yes(c, { do: 'trade', place: 'home', good: g, n: -Math.floor(h.cap.goods * 0.25) });
      if (S.iron < 40 && S.gold > 260 && this.soon(c, 'iron', 60) && !this.s.only) return this.yes(c, { do: 'trade', place: 'home', good: 'iron', n: 40 });
      if (S.stone < 30 && S.gold > 300 && this.soon(c, 'stone', 60)) return this.yes(c, { do: 'trade', place: 'home', good: 'stone', n: 80 });
    }
    if (!h.mending && !h.siege && this.soon(c, 'mend', 90) && c.preview({ do: 'mend', place: 'home' }).ok) return this.yes(c, { do: 'mend', place: 'home' });
    return false;
  }

  // ------------------------------------------------------------ war
  // Prisoners, better weapons, a word before the gate.
  war_arts(c, h) {
    const s = this.s, S = h.store;
    if (s.plain || s.only_build) return false;
    for (const P of c.prisoners || []) for (const how of s.war > 1.2 ? ['recruit', 'ransom', 'release'] : s.gifts ? ['release'] : ['ransom', 'recruit', 'release']) if (c.preview({ do: 'prisoners', lord: P.lord, how }).ok) return this.yes(c, { do: 'prisoners', lord: P.lord, how });
    if (s.war && !h.siege && S.iron > 90 && S.gold > 260 && count(h.garrison) > 30 && this.soon(c, 'gear', 120)) for (const what of (h.gear?.weapon || 0) > (h.gear?.armour || 0) ? ['armour'] : ['weapon', 'armour']) if (c.preview({ do: 'gear', place: 'home', what }).ok) return this.yes(c, { do: 'gear', place: 'home', what });
    for (const a of c.armies.values()) if (a.owner === 'you' && !a.fight && a.order?.do === 'surround' && this.soon(c, 'terms' + a.id, 30)) {
      const pl = c.places.get(a.order.place), offer = pl?.siege && ['spare', 'leave', ...(S.gold > 300 ? ['pay'] : [])].find(o => { const T = terms_of(c, a, pl, o); return T.ok && T.yes; });
      if (offer) return this.yes(c, { do: 'terms', army: a.id, place: pl.id, offer });
    }
    return false;
  }
  threat(c) { let p = 0; for (const a of c.armies.values()) if (a.owner !== 'you' && a.seen && c.hostile(a.owner, 'you') && c.places.get(a.order?.place)?.owner === 'you' && a.order.do !== 'home') p += power(a.units); return p; }
  armies(c, h) {
    const s = this.s, mine = [...c.armies.values()].filter(a => a.owner === 'you' && !a.fight);
    for (const a of mine) {
      const q = a.order?.place ? c.places.get(a.order.place) : null, f = power(a.units, {}, a.hero && c.heroes.get(a.hero));
      const danger = [...c.armies.values()].find(b => b.owner !== 'you' && b.seen && c.hostile(b.owner, 'you') && b.owner !== 'robbers' && c.places.get(b.order?.place)?.id === 'home' && b.order.do !== 'home');
      if (danger && a.order.do !== 'home' && !a.follow && dist(a.p, h.p) < 200) return this.yes(c, { do: 'home', army: a.id, place: 'home' });
      if (a.path.length || a.order.do === 'home') continue;
      if (a.food < 1.3) return this.yes(c, { do: 'home', army: a.id });
      const T = this.target && c.places.get(this.target.id);
      if (!T || T.owner === 'you' || this.target.army !== a.id) {
        const t = s.war && f > 14 ? this.choose(c, f * 0.92, a.p) : null;
        if (t && a.food > 2.5) { this.target = { id: t.id, army: a.id, t: c.t }; return this.yes(c, { do: t.kind === 'castle' ? 'march' : 'storm', army: a.id, place: t.id }); }
        this.target = null; return this.yes(c, { do: 'home', army: a.id });
      }
      if (a.order.do === 'surround') { if (T.siege && f > c.strength_at(T) * 1.15 && !a.making) return this.yes(c, { do: 'storm', army: a.id, place: T.id }); if (f < power(T.garrison) * 0.9) return this.yes(c, { do: 'home', army: a.id }); continue; }
      if (T.kind !== 'castle') { this.target = null; return this.yes(c, { do: 'home', army: a.id }); }
      // before a castle
      if (!a.making && !count(a.engines) && !this.target.built && !s.plain) { this.target.built = 1; if (this.yes(c, { do: 'engine', army: a.id, kind: 'ladder', n: 4 })) { this.say(c, { do: 'engine', army: a.id, kind: 'ram', n: 1 }); return true; } }
      if (a.making) continue;
      const need = c.strength_at(T);
      if (f > need * 0.95) return this.yes(c, { do: 'storm', army: a.id, place: T.id });
      if (f > power(T.garrison) * 1.02) return this.yes(c, { do: 'surround', army: a.id, place: T.id });
      this.target = null; return this.yes(c, { do: 'home', army: a.id });
    }
    if (mine.length || !this.soon(c, 'go', 12)) return false;
    const all = power(h.garrison);
    if (all < 14 || (c.t > 2400 && all < 24 + 14 * c.year) || this.threat(c) > 0 || h.siege || c.last_war === 1 && c.league.start - c.t < 420) return false;
    // robbers on the road first
    const rob = [...c.armies.values()].find(a => a.owner === 'robbers' && dist(a.p, h.p) < 150);
    if (rob && (s.war || s.gifts) && all * 0.7 > power(rob.units) * 1.4) { const id = this.go(c, h, 0.7); if (id) return this.yes(c, { do: 'march', army: id, to: rob.id }); }
    if (!s.war || c.last_war === 2 && c.league.stage !== 'rest') return false;
    const send = Math.min(1 - s.guard * (c.year > 1 ? 1 : 0.6), c.t > 2400 ? 1 - (8 + 6 * c.year) / all : 1), t = this.choose(c, all * send, h.p);
    if (!t || h.store.food < h.people * 1.2) return false;
    const id = this.go(c, h, send);
    if (!id) return false;
    this.target = { id: t.id, army: id, t: c.t };
    return this.yes(c, { do: t.kind === 'castle' ? 'march' : 'storm', army: id, place: t.id });
  }
  go(c, h, share) {
    const u = {}; for (const k in h.garrison) if (k !== 'mason') { const n = Math.floor(h.garrison[k] * share); if (n > 0) u[k] = n; }
    const hero = ['ysolt', 'wren', 'bram'].find(k => { const x = c.heroes.get(k); return !x.dead && !x.hurt && x.place === 'home'; }) || '';
    const r = this.say(c, { do: 'army', place: 'home', units: u, hero }); return r.ok ? r.id : 0;
  }
  choose(c, f, from) {
    let best = null, bv = 0;
    for (const q of c.places.values()) {
      if (q.owner === 'you') continue;
      const l = c.lords.get(q.owner);
      if (l && l.truce > c.t && this.s.war < 1.2) continue;
      if (q.kind === 'castle' && (c.t < (this.s.castle_at || 0) || f < 30)) continue;
      const need = c.strength_at(q) * (q.kind === 'castle' ? 0.68 : 1.3), r = f / Math.max(4, need);
      if (r < 1) continue;
      const v = VALUE[q.kind] * Math.min(r, 2) / (30 + dist(q.p, from)) * (q.kind === 'castle' ? 2.2 : q.kind === 'ruin' && this.lost_ruin?.[q.id] ? 0.3 : 1) * (l && !l.at_war ? 0.7 : 1);
      if (v > bv) { bv = v; best = q; }
    }
    return best;
  }
  raise(c, h) {
    const s = this.s;
    if (!s.army || c.t < s.start || h.queue.length > 1 || h.siege) return false;
    let have = count(h.garrison) + h.queue.reduce((x, j) => x + j.n, 0); for (const a of c.armies.values()) if (a.owner === 'you') have += count(a.units);
    const want = Math.min((h.people + have) * s.army * (c.last_war ? 1.25 : 1), 260);
    if (have >= want) return false;
    const S = h.store, k0 = s.only || (S.iron > 50 && horses(stands(c, h)) > this.sum(c, 'knight') + 3 ? 'knight' : S.iron > 24 && this.sum(c, 'swords') < have * MIX.swords ? 'swords' : this.sum(c, 'archer') < this.sum(c, 'spear') ? 'archer' : 'spear');
    const more = s.only || s.plain || have < 30 ? '' : S.iron > 40 && stands(c, h).n.smithy && this.sum(c, 'crossbow') < have * 0.12 ? 'crossbow' : [...c.lords.values()].some(l => l.at_war && l.id === 'vale') && this.sum(c, 'pike') < have * 0.12 ? 'pike' : this.sum(c, 'scout') < 2 && c.t > 3000 ? 'scout' : '';
    if (S.gold < 45 + (s.war < 1.2 ? 20 : 0)) return false;
    if (c.room_left() < 4) { if (this.soon(c, 'beds', 20)) return this.place(c, h, 'barracks'); return false; }
    if (!s.plain && c.heroes && this.sum(c, 'mason') < 3 && have > 24 && this.soon(c, 'mason', 200)) return this.yes(c, { do: 'raise', place: 'home', kind: 'mason', n: 2 });
    if (!s.plain && this.sum(c, 'crew') < 4 && have > 40 && this.soon(c, 'crew', 200)) return this.yes(c, { do: 'raise', place: 'home', kind: 'crew', n: 4 });
    if (more && this.soon(c, 'more', 40) && c.preview({ do: 'raise', place: 'home', kind: more, n: more === 'scout' ? 2 : 4 }).ok) return this.yes(c, { do: 'raise', place: 'home', kind: more, n: more === 'scout' ? 2 : 4 });
    return this.soon(c, 'raise', 6) && this.yes(c, { do: 'raise', place: 'home', kind: k0, n: k0 === 'knight' ? 2 : Math.max(4, Math.min(16, c.room_left(), Math.floor(want - have), Math.floor((S.gold - 40) / 28))) });
  }
  sum(c, k) { let n = 0; for (const q of c.mine()) { n += q.garrison[k] || 0; for (const j of q.queue) if (j.kind === k) n += j.n; } for (const a of c.armies.values()) if (a.owner === 'you') n += a.units[k] || 0; return n; }

  // ------------------------------------------------------------ building
  build(c, h) {
    const s = this.s, S = h.store, n = stands(c, h).n;
    if (h.siege) return false;
    if (s.no_walls !== 1 && s.wall && (s.wall > 1 || c.t > 1300) && this.ring(c, h)) return true;
    if (s.only_build) { for (const k of s.only_build) if ((k !== 'house' || h.people > h.room - 6) && this.place(c, h, k)) return true; return false; }
    if (!s.city) return false;
    if (bot_upgrade(this, c, h)) return true;
    const list = needs(c, h, s.diet).filter(k => k !== s.never);
    for (const k of list) { if (this.place(c, h, k)) return true; if (this.poor) return false; }
    const more = [['barracks', c.year + s.army * 2 > (n.barracks || 0) && s.army > 0.2], ['smithy', !n.smithy && h.people > 80], ['scriptorium', !n.scriptorium && h.people > 70 && !s.plain && !s.no_learn || (n.scriptorium || 0) < 2 && h.people > 200 && s.city > 1.2], ['yard', !n.yard && h.people > 90], ['watchtower', !n.watchtower && c.t > 1500], ['bell', !n.bell && c.t > 4200 && s.wall > 0 && !s.plain], ['stable', h.people > 130 && (n.stable || 0) < 2 && !s.plain], ['granary', (n.granary || 0) < h.people / 90]];
    for (const [k2, ok] of more) if (ok && s.never !== k2 && this.place(c, h, k2)) return true;
    const st = stands(c, h).stage;
    if (st < 3 && S.stone > (st === 1 ? 240 : 380) && h.people > 90 * st && this.soon(c, 'keep', 60)) return this.yes(c, { do: 'build', place: 'home', cmd: { do: 'keep', stage: st + 1 } });
    if (h.room < h.people + 25 && s.city > 0.9) return this.place(c, h, 'house');
    return false;
  }
  place(c, pl, k) {
    this.poor = false; if (k === this.s.never) return false;
    if (!this.soon(c, 'no' + k + pl.id, 0)) return false;
    if (this.style === 'tall' && pl.id === 'home') {
      if (pl.upgrades?.some(id => c.land.pieces.get(id)?.sub === k)) return false;
      if (bot_upgrade(this, c, pl, k)) return true;
    }
    const ring = pl.id === 'home' && this.s.wall ? this.keep_out(pl) : null;
    const T = c.preview({ do: 'build', place: pl.id, cmd: { do: 'house', kind: k, p: pl.p } });
    for (const g of ['stone', 'wood', 'gold']) if ((T.cost?.[g] || COST(k)[g]) > pl.store[g]) { this.poor = true; return false; }
    const p = c.spot(pl, k, { keep_out: ring, outer: 60 });
    if (!p) { this.wait['no' + k + pl.id] = c.t + 300; return false; }
    return this.yes(c, { do: 'build', place: pl.id, cmd: { do: 'house', kind: k, p, angle: 0 } });
  }
  keep_out(pl) { return (p, T) => { const x = p.x - pl.p.x, y = p.y - pl.p.y, r = Math.max(T.w, T.d) / 2 + 2.5; const dx = Math.max(-20 - x, x - 20), dy = Math.max(-18 - y, y - 22), d = Math.max(dx, dy); return Math.abs(d) < r || (x > 0 && Math.abs(y) < 5); }; }
  ring(c, h) {
    const w = this.walls ||= { k: 0 }, P = h.p, at = (x, y) => V(P.x + x, P.y + y), S = h.store, s = this.s;
    const C = [at(-20, -18), at(20, -18), at(20, 22), at(-20, 22)], stone = s.wall > 1;
    if (w.k >= 40 || (w.t || 0) > c.t) return false;
    const go = cmd => { const r = this.say(c, { do: 'build', place: 'home', cmd }); if (r.ok || !/^Not enough/.test(r.why)) w.k++; else w.t = c.t + 25; return r.ok; };
    if (w.k < 4) { if (S[stone ? 'stone' : 'wood'] < (stone ? 150 : 110)) return false; return go({ do: 'wall', a: C[w.k], b: C[(w.k + 1) % 4], mat: stone ? 'stone' : 'wood', h: 2.6, top: stone && s.wall > 2 ? 'battlements' : 'plain' }); }
    if (w.k === 4) return S.stone > 30 && S.wood > 60 && go({ do: 'gate', p: at(20, 0), style: 'plain' });
    if (w.k < 9) return S.stone > 80 && S.wood > 60 && c.t > 1500 && go({ do: 'tower', p: C[w.k - 5], shape: 'round', h: 6, roof: 'open', arm: 'archers' });
    if (c.t < 3600 || S.stone < 200 || S.wood < 120) return false;
    if (!stone && !w.up) { w.up = 1; const ids = c.land.of_place('home').filter(q => q.kind === 'wall' && q.mat === 'wood').map(q => q.id); this.up = ids; }
    if (this.up?.length) { const id = this.up.pop(); return c.land.pieces.has(id) && this.yes(c, { do: 'build', place: 'home', cmd: { do: 'change', id, set: { mat: 'stone', top: 'battlements' } } }); }
    const more = [[0, -18], [0, 22], [-20, 2], [20, 11], [20, -9], [-20, 12], [-20, -8], [10, -18], [-10, -18], [10, 22], [-10, 22]], i = w.k - 9;
    if (i >= more.length || i > (s.wall > 1 ? 11 : 4)) return false;
    return go({ do: 'tower', p: at(...more[i]), shape: i % 3 === 0 ? 'wide' : 'round', h: 6, roof: 'open', arm: i % 3 === 0 ? 'thrower' : i % 3 === 1 ? 'crossbow' : 'archers' });
  }

  // ------------------------------------------------------------ words, and the other places
  words(c, h) {
    const s = this.s, S = h.store;
    if (!this.soon(c, 'words', 50) || c.last_war === 2) return false;
    if (s.gifts || (s.war && s.war < 1.2 && S.gold > 420)) {
      for (const v of c.places.values()) if (v.kind === 'village' && !v.owner && dist(v.p, h.p) < 130 && s.gifts) {
        if (v.feel >= 45) { if (S.gold > 60 + 25 * c.mine('village').length + 30) return this.yes(c, { do: 'talk', place: v.id, what: 'join' }); }
        else if (S.gold > 90 && c.t > (v.talked || 0)) return this.yes(c, { do: 'talk', place: v.id, what: 'gift', gold: 30 });
      }
      const L = [...c.lords.values()].filter(l => l.alive).sort((a, b) => a.feel - b.feel);
      for (const l of L) if (l.at_war && S.gold > 200 && (s.gifts || c.share < 0.3)) return this.yes(c, { do: 'talk', lord: l.id, what: 'truce' });
      for (const l of L) if (S.gold > 180 && l.feel < 20 && l.truce < c.t) return this.yes(c, { do: 'talk', lord: l.id, what: 'gift', gold: 50 });
    }
    return false;
  }
  // A village of ours: homes, then work for them, a barracks and a few soldiers, a tower.
  village(c, pl) {
    const n = stands(c, pl).n, old = pl.old || {}, more = k => (n[k] || 0) - (old[k] || 0), S = pl.store;
    const want = pl.people > pl.room - 3 && more('house') < 7 ? 'house' : more('house') >= 1 && more('farm') < 2 ? 'farm' : more('house') >= 2 && more('woodcutter') < 1 ? 'woodcutter' : more('house') >= 3 && !more('barracks') ? 'barracks' : more('house') >= 4 && !more('tavern') ? 'tavern' : more('house') >= 5 && more('quarry') < 1 ? 'quarry' : '';
    if (want && want !== this.s.never) { const p = this.wait['v' + want + pl.id] > c.t ? null : c.spot(pl, want, { inner: 7, outer: 25 }); if (p) return this.yes(c, { do: 'build', place: pl.id, cmd: { do: 'house', kind: want, p, angle: 0 } }); this.wait['v' + want + pl.id] = c.t + 400; }
    if (more('barracks') && count(pl.garrison) + pl.queue.reduce((x, j) => x + j.n, 0) < 12 && S.gold > 160 && pl.people > 34) return this.yes(c, { do: 'raise', place: pl.id, kind: this.s.only || 'spear', n: 4 });
    return false;
  }
  others(c) {          // the other places: build a little there, raise a guard
    if (!this.soon(c, 'others', 25) || !this.s.city) return false;
    const h = c.places.get('home');
    for (const pl of c.mine()) {
      if (pl.kind === 'village' && !pl.siege && count(pl.garrison) > 22) {      // soldiers who fell back to a village come home
        const u = {}; for (const k in pl.garrison) { const n = Math.floor(pl.garrison[k] * 0.6); if (n) u[k] = n; }
        const r = this.say(c, { do: 'army', place: pl.id, units: u }); if (r.ok) return this.yes(c, { do: 'home', army: r.id, place: 'home' });
      }
      if (pl.kind === 'village' && !pl.siege && !this.s.plain && this.s.city >= 1 && !this.s.only_build && h.store.wood > 260 && h.store.stone > 90 && this.village(c, pl)) return true;
      if ((pl.kind !== 'castle' && pl.kind !== 'ruin') || pl.siege) continue;
      if (pl.kind === 'castle' && count(pl.garrison) + pl.queue.reduce((x, j) => x + j.n, 0) < 26 && pl.store.gold > 60 && pl.people > 30 && this.yes(c, { do: 'raise', place: pl.id, kind: this.s.only || 'spear', n: 4 })) return true;
      if (!pl.mending && this.soon(c, 'mend' + pl.id, 200) && pl.kind === 'castle' && c.preview({ do: 'mend', place: pl.id }).ok) return this.yes(c, { do: 'mend', place: pl.id });
      const k = pl.people > 25 && pl.kind === 'castle' ? needs(c, pl, this.s.diet)[0] : '';
      if (k && k !== this.s.never && this.place(c, pl, k)) return true;
    }
    return false;
  }
}
import { Defs } from './defs.js';
const COST = k => Defs.HOUSE[k].cost;
// Plays until it is over or `hours` of 1x time have passed.
export function play(c, bot, hours = 10, each = null) { const end = hours * 3600; while (c.t < end && !c.over) { c.step(); if (c.n % 20 === 10) { bot.turn(c); if (each) each(c); } } return c; }
