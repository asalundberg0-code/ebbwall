// The planning page: the only screen for an attack. The land itself is the table: your men stand on it, zones lie on it, arrows show what the strategy does.
//   ui.go('plan:crag')          an attack on a place · 'plan:crag:12' with army 12 · 'plan:home' (a place of yours) how it is defended
//   ui.go('plan:f7')            a fight that waits for your word (general.js) · 'plan:op5' another plan for an attack that is under way
//   ui.page('plan', { sea: { units, foe, p, from, name, fleet, fight } })   ships: the same page
// The general's plan is there from the start, so Go is one click away. Everything else is for whoever wants to do it himself.
// What it needs, who goes and how long it takes come from plan_attack (sim/power/ops.js); zones, strategies and warnings from sim/plan.js; the chance from real fights out of sight (sim/scry.js).
import { old_words, n_many } from '../sim/leaf.js';
import { h, btn, ic, fill, good_icon } from './dom.js';
import { add_page } from './play/pages.js';
import { PlanView } from '../view/plan_view.js';
import { warOf } from '../view/machine_kinds.js';
import { picture } from './play/drawer_build.js';
import { plan_attack, there_in, WAYS } from '../sim/power/ops.js';
import { plan_best, plan_auto, plan_can, plan_fix, plan_check, plan_side, plan_from, plan_new, fronts } from '../sim/plan.js';
import { STRATS, ZONES, zones_of } from '../sim/strategy.js';
import { SEA_STRATS, SEA_ZONES, SEA_FORMS, sea_plan, sea_check, sea_forecast, strats_at_sea, age_of_fleet, ship_row } from '../sim/sea.js';
import { role_of, row_of } from '../sim/units.js';
import { harbor_step } from './fleet.js';
import { known_place } from '../sim/fog.js';
import { seat } from '../sim/seat.js';
import { odds_ask, odds_more, range10, say_loss } from '../sim/scry.js';
import { name_men, still_best } from '../sim/reasons.js';
import * as Members from '../sim/council/members.js';
import { known, heads } from '../sim/war.js';
import { sky_words } from '../sim/sky.js';
import { folk_words } from '../sim/intel.js';
import { why_war } from '../sim/opening.js';

const MS = 13, // of a picture for the fights out of sight
  WAIT = [0, 20, 45, 75], // seconds: at once, second, third, last
  TURNS = ['At once', 'Second', 'Third', 'Last'],
  FORMS = { '': 'As usual', line: 'Line', wedge: 'Wedge', shields: 'Shields', loose: 'Loose' },
  FORM_IC = { '': 'swords', line: 'line', wedge: 'wedge', shields: 'shields', loose: 'loose', front: 'line' },
  HOW = [
    ['lead', 'Lead', 'You give the orders yourself'],
    ['watch', 'Watch', 'The general leads, you look on and may step in'],
    ['leave', 'Leave it', 'The general does it. You hear how it went'],
  ],
  WHERE = { FL: 'FL FC FR', BL: 'BL BC BR', WL: 'WL WR' },
  PIC = {
    line: 'spear',
    shot: 'archer',
    assault: 'swords',
    shock: 'knight',
    hunter: 'pike',
    pierce: 'crossbowman',
    raider: 'rider',
    scout: 'scout',
    engineer: 'sapper',
    gun: 'thrower',
    siege: 'siege',
    sky: 'gull',
  };
const WORK = { woodcutter: 'they cut wood for the engines', smithy: 'they forge', farm: 'they bring in food', quarry: 'they break stone', mine: 'they dig iron' };
const sum = (u) => Object.values(u || {}).reduce((a, n) => a + (n > 0 ? n : 0), 0),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  copy = (x) => JSON.parse(JSON.stringify(x)),
  cap = (t) => t.charAt(0).toUpperCase() + t.slice(1),
  many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`,
  zone_name = (z) => era_say(ZONES[z]?.name || SEA_ZONES[z]?.name || z),
  era_say = (t) => (typeof t === 'string' ? old_words(t, war_age) : t),
  strat_of = (id) => STRATS[id] || SEA_STRATS[id],
  wait_words = (s) => (s < 50 ? `${Math.max(5, Math.round(s / 5) * 5)} s` : s < 90 ? '1 min' : `${Math.round(s / 60)} min`);
const hull = (role) =>
  `<svg class="ic" width="24" height="24" viewBox="0 0 24 24"><path d="M2 14h20l-3.4 6H6z" fill="currentColor"/>${
    role === 'under'
      ? '<path d="M10 13V9h4v4z" fill="currentColor"/>'
      : role === 'carrier'
        ? '<path d="M3 10h18v2.6H3zM15 5h3v5h-3z" fill="currentColor"/>'
        : role === 'escort'
          ? '<path d="M11 3h1.6v10H11zM13.4 5l5 7h-5z" fill="currentColor"/>'
          : '<path d="M11 2h1.8v11H11zM4 11.6 10 4v7.6zM13.8 3.4 21 11.6h-7.2z" fill="currentColor"/>'
  }</svg>`;
const kind_pic = (k, s = 24) => {
  if (k === 'hero') return ic('crownlord', s);
  const ship = ship_row(k);
  return ship ? h('span.ico', { html: hull(ship.role) }) : ic(PIC[role_of(k)] || k, s);
};
// a gun, a tank or a robot shows itself: the picture of the Army drawer, made smaller
const real_pic = (ui, k, s) => {
  if (k === 'hero' || ship_row(k) || !warOf(k)) return kind_pic(k, s);
  const e = picture(ui, { unit: k }, 120, 50, PIC[role_of(k)] || 'men');
  e.style.cssText = `width:${Math.round(s * 2.4)}px;height:${s}px`;
  return e;
};
const kind_name = (k) => (k === 'hero' ? 'Your leader' : ship_row(k)?.name || row_of(k)?.name || cap(k));
// about 6 in 10
// The way with the best chance of those on the page; the general's own while one of them is not worked out yet
export const best_way = (ways, odds, general) => {
  const L = ways.map((s) => [s, odds(s)]);
  return L.length && L.every((x) => x[1] !== null) ? L.reduce((a, b) => (b[1] > a[1] + 0.005 ? b : a))[0] : general;
};
export const tens = (p) => (p > 0.965 ? 'almost sure' : p < 0.045 ? 'almost hopeless' : `about ${clamp(Math.round(p * 10), 1, 9)} in 10`);
const n10 = (p) => clamp(Math.round(p * 10), 0, 10);

// ---------------------------------------------------------------- the order of the steps
// When a zone goes in, by the script of its strategy: 0 at once .. 3 last
const GOES = new Set([
  'attack',
  'charge',
  'run',
  'swarm',
  'storm',
  'batter',
  'in',
  'round',
  'drop',
  'volley',
  'shoot',
  'walk',
  'wing',
  'mine',
  'sally',
]);
const parts_of = (who, zones) => {
  const out = [];
  for (const w of who.split('+')) {
    const g = { front: WHERE.FL, men: WHERE.FL, back: WHERE.BL, wings: WHERE.WL }[w];
    if (g) out.push(...g.split(' '));
    else if (w === 'all') out.push(...zones);
    else out.push(w);
  }
  return out;
};
function turn_of(id, z, zones) {
  for (const [when, who, what] of STRATS[id]?.script || []) {
    if (!GOES.has(what) || !parts_of(who, zones).includes(z)) continue;
    const [w, n] = when.split(':');
    return w === 'start'
      ? 0
      : w === 't'
        ? +n < 30
          ? 1
          : +n < 60
            ? 2
            : 3
        : ['gap', 'shot'].includes(w)
          ? 1
          : w === 'hold' || w === 'hit' || w === 'engine'
            ? 2
            : 3;
  }
  return 4; // only when it is needed
}
// The script of a strategy with some zones on another turn: they wait, then go. The others keep their steps.
export function script_of(id, turns, kind) {
  const zones = Object.keys(turns);
  if (!zones.length || !STRATS[id]) return null;
  const out = [];
  for (const [when, who, what, ...x] of STRATS[id].script) {
    const late = /^(open|win|broke)/.test(when),
      keep = late ? who.split('+') : parts_of(who, zones_of(kind)).filter((w) => !turns.hasOwnProperty(w));
    if (keep.length) out.push([when, keep.join('+'), what, ...x]);
  }
  for (const z of zones) {
    const s = WAIT[turns[z]],
      at = s ? 't:' + s : 'start';
    if (kind === 'storm') {
      const way = z === 'S2' ? 1 : 0;
      if (s) out.push(['start', z, 'near', way]);
      out.push([at, z, z === 'G1' ? 'batter' : 'storm', way]);
    } else {
      const shoots = WHERE.BL.includes(z);
      if (s) out.push(['start', z, shoots ? 'shoot' : 'stand', ...(shoots ? ['stay'] : [])]);
      out.push([at, z, shoots ? 'shoot' : WHERE.WL.includes(z) ? 'charge' : 'attack', ...(WHERE.WL.includes(z) ? ['side'] : [])]);
    }
  }
  return out;
}

// ---------------------------------------------------------------- the page
const drafts = new WeakMap(); // campaign -> Map(target -> what you had set): shut the page, look at something, come back
const HOLD_KEY = (t) => 'd:' + t;
// before gunpowder there are no guns, only engines
let war_age = 2;
const APART = 44; // px between two flags at the edge of the picture
class Table {
  constructor(ui, box, arg) {
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    war_age = this.c.age;
    this.box = box;
    this.known = new Map(); // plan -> its fights out of sight
    this.turns = {};
    this.can = [];
    this.pop = null;
    this.open = '';
    this.live = true;
    this.root = ui.root;
    this.root.classList.add('planning');
    ui.menu.classList.add('planveil');
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'plsvg');
    this.marks = h('div.plmarks');
    this.head = h('div.plhead.board');
    this.left = h('div.plleft.sheet');
    this.right = h('div.plright.sheet');
    this.low = h('div.pllow');
    this.side = h('div.plgo.board');
    this.over = h('div.plover');
    fill(box, this.svg, this.marks, this.head, this.left, this.right, this.low, this.side, this.over);
    this.view = new PlanView(ui.game.stage, this.c);
    if (this.c.night) this.k.show_hour = 14; // by night the plan is drawn by daylight: one has to see the place. What the night does to the fight stays
    this.why_not = this.read(arg) || '';
    if (!this.why_not) {
      this.first();
      this.lay(1.2);
    }
    this.draw(true);
    this.loop = () => {
      if (!this.live) return;
      this.tick();
      requestAnimationFrame(this.loop);
    };
    requestAnimationFrame(this.loop);
  }

  // ---- what it is about
  read(arg) {
    const c = this.c;
    if (arg && typeof arg === 'object' && arg.sea) {
      const s = arg.sea;
      Object.assign(this, {
        mode: 'sea',
        kind: 'sea',
        sea: s,
        name: s.name || 'the water',
        target: { p: s.p, rim: 14 },
        units: { ...s.units },
        engines: {},
        sure: s.sure !== false,
      });
      this.from = s.from;
      return '';
    }
    const [to, more] = String((typeof arg === 'object' ? (arg?.tab ?? arg?.to) : arg) || '').split(':');
    let m;
    if ((m = /^f(\d+)$/.exec(to))) {
      const f = c.fights.find((x) => x.id === +m[1]);
      if (!f || f.far || f.battle) return 'That fight has begun already.';
      return this.of_fight(f);
    }
    if ((m = /^op(\d+)$/.exec(to))) {
      const op = c.ops?.find((x) => x.id === +m[1] && !x.result);
      if (!op) return 'That attack is over.';
      this.op = op;
      this.to = op.to;
      this.way = op.way;
      this.opkind = op.kind;
      this.old = op.battle;
    } else this.to = to;
    const pl = c.places.get(this.to);
    if (!pl) return 'Choose a place on the land first.';
    if (!known_place(c, pl.id)) return 'None of your people have seen that land yet. Send somebody there to look first.';
    this.pl = this.target = pl;
    this.name = pl.name;
    if (pl.owner === 'you' && !this.op) {
      this.mode = 'hold';
      this.kind = 'hold';
      this.units = { ...pl.garrison };
      const levy = c.levy_of?.(pl) || 0;
      if (levy) this.units.spear = (this.units.spear || 0) + levy;
      this.engines = {};
      this.hero = pl.hero || '';
      this.old = pl.plan;
      if (!sum(this.units)) return `Nobody stands in ${pl.name}. Raise soldiers first.`;
      return '';
    }
    this.mode = this.op ? 'under' : 'op';
    const D = drafts.get(c)?.get(this.to);
    if (more && c.armies.has(+more)) this.armies = [+more];
    else if (D && !this.op)
      Object.assign(this, { armies: D.armies, way: D.way, opkind: D.opkind, bold: D.bold, old: D.plan, turns: D.turns, touched: D.touched });
    return '';
  }
  of_fight(f) {
    const c = this.c,
      s = f.owner.indexOf('you'),
      mine = f.a[s].map((id) => c.armies.get(id)).filter(Boolean),
      foe = f.a[1 - s].map((id) => c.armies.get(id)).filter(Boolean),
      pl = c.places.get(f.place);
    this.mode = 'fight';
    this.fight = f;
    this.kind = f.kind === 'storm' ? (s ? 'storm' : 'hold') : f.kind === 'sea' ? 'sea' : 'field';
    this.pl = this.kind === 'storm' || this.kind === 'hold' ? pl : null;
    this.target = this.pl || foe[0] || { p: f.p };
    this.to = this.target.id;
    this.name = this.pl?.name || (f.owner[1 - s] ? c.who(f.owner[1 - s]) : 'nobody');
    this.units = {};
    this.engines = {};
    const add = (u, e) => {
      for (const k in u || {}) if (u[k] > 0) this.units[k] = (this.units[k] || 0) + u[k];
      for (const k in e || {}) if (e[k] > 0) this.engines[k] = (this.engines[k] || 0) + e[k];
    };
    if (this.kind === 'hold') {
      add(pl.garrison);
      const levy = c.levy_of?.(pl) || 0;
      if (levy) add({ spear: levy });
    }
    for (const a of mine) add(a.units, a.engines);
    this.hero = mine.find((a) => a.hero)?.hero || (this.kind === 'hold' && pl.hero) || '';
    this.from = mine[0]?.p || pl?.p || f.p;
    if (!this.pl && this.from && far(this.from, this.target.p) < 2) this.from = { x: this.target.p.x, y: this.target.p.y + 10 };
    this.foe_from = foe[0]?.p;
    this.old = mine.map((a) => a.plan).find(Boolean) || f.wait?.plan;
    if (this.kind === 'sea') this.sea = { units: this.units, foe: foe[0]?.units || {}, p: f.p, from: this.from, fight: f.id };
    return sum(this.units) ? '' : 'None of your men are there.';
  }
  // The men, the time and what is missing, for an attack that has not started
  reckon() {
    if (this.mode !== 'op') {
      if (this.mode === 'under') {
        this.units = {};
        for (const id of this.op.armies)
          for (const [k, n] of Object.entries(this.c.armies.get(id)?.units || {})) this.units[k] = (this.units[k] || 0) + n;
        if (!sum(this.units)) this.units = { ...this.op.units };
        this.engines = { ...this.op.engines };
        this.hero = this.op.hero || '';
        this.from = this.c.armies.get(this.op.armies[0])?.p || seat(this.c).p;
        this.kind = 'storm';
      }
      return;
    }
    const o = { way: this.way, kind: this.opkind, armies: this.armies || null, bold: this.bold, strategy: this.plan?.strat },
      P = plan_attack(this.c, 'you', this.to, o);
    this.P = P;
    if (!P) return;
    this.way = P.way;
    this.kind = P.kind === 'landing' ? 'land' : P.way === 'relief' ? 'field' : 'storm';
    this.units = { ...P.units };
    this.engines = { ...P.engines };
    this.hero = P.hero || '';
    const g = P.go[0],
      hall = P.meet && this.c.places.get(P.meet.place), // many groups: they come from where they met
      a = g && (g.army ? this.c.armies.get(g.army) : this.c.places.get(g.place));
    this.from = hall?.p || a?.p || seat(this.c)?.p || { x: 0, y: 0 };
  }
  who() {
    return {
      owner: 'you',
      units: this.units,
      engines: this.engines,
      hero: this.hero,
      p: this.from,
      ...(this.mode === 'fight' && this.kind !== 'hold' ? { night: !!this.c.night } : {}),
    };
  }
  get skill() {
    return (Members.STUB !== 1 && Members.skill_of(this.c, this.c.council?.seat?.war || '', 'war')) || 3;
  }
  first() {
    this.reckon();
    if (!sum(this.units)) {
      this.plan = null;
      return;
    }
    this.base = this.fresh();
    this.plan = this.old && this.old.kind === this.kind ? plan_fix(this.c, copy(this.old), this.units) : copy(this.base);
    if (this.old && !this.touched) this.touched = !this.same(this.plan, this.base);
    this.best();
    this.ask();
  }
  same(a, b) {
    const f = (p) => p && JSON.stringify([p.strat, p.front, p.hero, p.script, [...p.put].map((q) => `${q.z}${q.k}${q.n}${q.form}`).sort()]);
    return f(a) === f(b);
  }
  fresh(how) {
    const t = this.kind === 'hold' ? this.pl.id : this.target;
    if (this.kind === 'sea')
      return sea_plan(this.units, this.sea.foe || {}, { strat: how?.strat || '', skill: this.skill, by: how ? 'you' : 'general' });
    return how ? { ...plan_auto(this.c, this.who(), t, this.kind, this.skill, how), by: 'you' } : plan_new(this.c, this.who(), t, this.kind);
  }
  // the three cards: the general's own first, and one that you chose from the others
  best() {
    if (this.kind === 'sea') {
      const all = strats_at_sea(age_of_fleet(this.units), this.units);
      this.stars = [this.base.strat, ...all.filter((s) => s !== this.base.strat)];
      this.can = Object.keys(SEA_STRATS)
        .filter((s) => age_of_fleet(this.units) >= SEA_STRATS[s].from && age_of_fleet(this.units) <= SEA_STRATS[s].to)
        .map((strat) => ({ strat, why: all.includes(strat) ? '' : 'You have no ships for that.' }));
      return;
    }
    const t = this.kind === 'hold' ? this.pl.id : this.target;
    this.stars = plan_best(this.c, this.who(), t, this.kind, this.skill, 3).map((x) => x.strat);
    this.can = plan_can(this.c, this.who(), t, this.kind);
  }
  // another number of men, other people, another way: the plan is kept as far as it goes
  again(fit = true) {
    const men_of = () => JSON.stringify([this.units, this.engines]), // with ladders other ways to fight open
      men = men_of(),
      kind = this.kind;
    this.reckon();
    if (!sum(this.units)) {
      this.plan = null;
      this.draw(true);
      return;
    }
    if (!this.plan || kind !== this.kind) return (this.first(), this.lay(0.8), this.draw(true));
    // whoever storms or raids does not sit and wait
    if (this.P && this.P.way !== 'starve' && STRATS[this.plan.strat]?.quiet) this.touched = false;
    if (men !== men_of() || (!this.touched && this.plan.strat !== this.base.strat)) {
      this.base = this.fresh();
      this.plan = this.touched && fit ? plan_fix(this.c, this.plan, this.units) : copy(this.base);
      this.best();
    }
    this.set();
  }
  // after every change of the plan
  set(p) {
    if (p) this.plan = p;
    this.plan.by = this.same(this.plan, this.base) ? 'general' : 'you';
    this.touched = this.plan.by === 'you';
    this.keep();
    this.ask();
    this.people();
    this.draw(true);
  }
  keep() {
    if (this.mode !== 'op') return;
    if (!drafts.has(this.c)) drafts.set(this.c, new Map());
    drafts.get(this.c).set(this.to, {
      ...{ plan: this.touched ? copy(this.plan) : null, armies: this.armies, way: this.way, opkind: this.opkind },
      ...{ bold: this.bold, turns: this.turns, touched: this.touched },
    });
  }

  // ---- the chance
  get blunt() {
    return this.P && (['starve', 'close', 'relief'].includes(this.P.way) || this.P.kind === 'raid' || this.kind === 'land');
  }
  foe_known() {
    if (this.kind === 'sea') return { sure: this.sure !== false, n: sum(this.sea.foe) };
    if (this.kind === 'hold') return { sure: true, n: 0 };
    return this.target.kind || this.target.units ? known(this.c, this.target) : { sure: true, n: 0 };
  }
  // your own place: who comes, not who guards it
  coming() {
    const f = !this.fight && this.question(this.plan)?.foe;
    return f ? h('div.plfoe', { 'data-n': 'plan-foe' }, ic('men', 18), h('span', {}, `${many(sum(f.units), 'man comes', 'men come')} at you.`)) : null;
  }
  // the question for scry.js: this plan, with these men
  question(plan) {
    const c = this.c;
    if (this.fight) return { fight: this.fight.id, plan };
    if (this.kind === 'hold') {
      // only who is really on the way and has been seen
      const foe = [...c.armies.values()].find((a) => a.owner !== 'you' && !a.fight && a.order?.place === this.to && a.seen);
      return foe ? { to: this.to, kind: 'hold', foe, plan } : null;
    }
    return {
      ...{ by: 'you', to: this.to, kind: this.kind, plan, units: this.units, engines: this.engines, hero: this.hero, p: this.from },
      more: this.P?.more || null,
      ...{ from: this.P?.go[0]?.place, armies: this.P ? this.P.go.map((g) => g.army).filter(Boolean) : this.op?.armies },
    };
  }
  fights(plan) {
    if (this.kind === 'sea' && !this.fight) return this.on_paper(plan);
    const q = this.question(plan);
    return q && odds_ask(this.c, q, () => performance.now());
  }
  // ships that wait for no fight yet: fought out here
  on_paper(plan) {
    const key = JSON.stringify([plan.strat, plan.put, this.units]),
      foe = this.sea.foe || {},
      any = sum(foe) > 0;
    let s = this.known.get(key);
    if (!s) {
      const o = {
        ...{ sea: true, world: null, seed: 7, wind: this.sea.wind || { a: 1, v: 0.3 } },
        sides: [
          { owner: 'you', control: 'ai', units: { ...this.units }, skill: 5, plan: plan_side(plan), from: 0 },
          { owner: this.sea.owner || 'mere', control: 'ai', units: { ...foe }, skill: 5, from: Math.PI },
        ],
      };
      s = { sea: any ? sea_forecast(o, 10, 0) : null, win: any ? 0.5 : 1, done: !any, loss: [0, 0] };
      this.known.set(key, s);
    }
    return s;
  }
  ask() {
    this.more = null;
    if (!this.plan) return void (this.now = this.was = null);
    this.now = this.blunt ? null : this.fights(this.plan);
    this.was = this.blunt || !this.touched ? null : this.fights(this.base);
    this.shown = '';
  }
  // {win, lo, hi, loss: [a, b], why, done}
  answer(s) {
    if (this.blunt) {
      const P = this.P;
      return { win: P.odds.mid, lo: P.odds.lo, hi: P.odds.hi, loss: P.loss, why: P.why, done: true, rough: true, guess: true };
    }
    if (!s) return null;
    if (!s.state) return { win: s.win, lo: s.done ? s.win : 0.1, hi: s.done ? s.win : 0.9, loss: s.loss, why: [], done: s.done, guess: !s.done };
    const r = s.state();
    const down = this.P?.odds?.down || 0; // so much lower it may be when more of theirs come in time
    // the fight on paper begins at the wall. How many get there, and who comes to help them, is in the plan (way_there in ops.js)
    const k = this.there();
    return r && { win: r.win * k, down, lo: Math.max(0.01, r.lo * k - down), hi: r.hi * k, loss: r.losses, why: this.plan?.strat === this.base?.strat ? still_best(r.why) : r.why, done: r.done, guess: !r.done && !r.settled, ends: r.ends, fights: r.fights };
  }
  step() {
    const s = [this.now, this.was].find((x) => x && !x.done);
    if (!s) return this.cards();
    if (s.sea) {
      const end = performance.now() + MS;
      while (performance.now() < end) {
        const r = s.sea.next();
        if (r.done) {
          const o = r.value;
          s.done = true;
          s.win = clamp(o.win, 0.02, 0.98);
          const n = sum(this.units);
          s.loss = [Math.floor(o.losses[0] * n * 0.7), Math.min(n, Math.ceil(o.losses[0] * n * 1.3))];
          break;
        }
      }
    } else s.step(MS);
  }

  // When the plan itself is known the other cards are worked out too, one after the other: the dot stands at the best of them
  cards() {
    if (this.blunt || this.kind === 'sea' || !this.now || !this.stars) return;
    const key = JSON.stringify([this.units, this.engines, this.hero, this.stars, this.P?.go.map((g) => g.key), this.foe_known().n]);
    if (this.deck?.key !== key) this.deck = { key, of: new Map() };
    const id = this.stars.slice(0, 3).find((s) => !this.deck.of.get(s)?.done);
    if (!id) return;
    let q = this.deck.of.get(id);
    if (!q) this.deck.of.set(id, (q = this.fights(id === this.base.strat ? this.base : this.fresh({ strat: id })) || { done: true, state: () => null }));
    else q.step(MS);
    if (q.done && !this.hover && !this.low.querySelector(':active')) this.draw_over();
  }
  card_odds(s) {
    const q = this.deck?.of.get(s),
      r = q?.done && q.state();
    return r ? r.win * this.there() : null;
  }
  // so much of the chance at the wall is left when the road and their helpers are counted
  there() {
    const O = this.P?.odds;
    return O?.wall ? Math.min(1, O.mid / O.wall) : 1;
  }
  // the best of the cards that are shown; before all are worked out, the one your general would take
  // another way on this page that wins clearly more often than the one that is chosen: {s, win}. What you chose stays until you say otherwise
  better(A) {
    const s = !A || A.guess || !this.plan ? '' : this.best_card(),
      win = s && s !== this.plan.strat ? this.card_odds(s) : null;
    return win !== null && win !== undefined && win - A.win >= 0.1 && n10(win) > n10(A.win) ? { s, win } : null;
  }
  best_card() {
    return best_way((this.stars || []).slice(0, 3), (s) => this.card_odds(s), this.base.strat);
  }

  // ---- the land
  lay(sec) {
    if (!this.plan) return;
    const L = this.pl ? fronts(this.c, this.pl, 'you') : [];
    this.ways = L;
    const W = (this.plan.front || []).map((id) => L.find((f) => f.id === id)).filter(Boolean),
      z = this.plan.put.some((q) => q.z === 'HD') || this.can.find((x) => x.strat === 'wait' && !x.why);
    this.view.lay({
      kind: this.kind,
      target: { p: this.target.p, rim: this.pl?.rim || this.pl?.r || 14 },
      from: this.from || { x: this.target.p.x, y: this.target.p.y + 20 },
      ways: W,
      flags: L.map((f) => f.p),
      hide: !!z,
      carry: this.kind === 'sea' && this.plan.put.some((q) => q.z === 'TR'),
    });
    if (sec) this.view.look(sec, this.free());
    this.people();
  }
  // the part of the screen that no board covers
  free() {
    return { x0: 300, x1: innerWidth - 306, y0: 74, y1: innerHeight - 152 };
  }
  people() {
    if (!this.plan) return this.view.men([]);
    this.view.men(
      this.hero && this.kind !== 'sea' ? [...this.plan.put, { z: this.plan.hero || 'RS', k: 'hero_' + this.hero, n: 1, form: '' }] : this.plan.put,
    );
    const K = this.foe_known();
    if (this.kind === 'field') this.view.foes(K.sure ? this.target.units : null, this.target.owner);
    this.view.seen = '';
  }
  tick() {
    this.step();
    const n = performance.now();
    if (n > (this.t_right || 0)) {
      this.t_right = n + 400;
      this.numbers();
    }
    if (this.plan && this.view.moved()) this.trace();
  }
  // zones, arrows and flags, where they are on the screen now
  trace() {
    const V = this.view,
      path = (L, shut) => {
        let d = '';
        for (const q of L) {
          if (q.behind) return '';
          d += (d ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1);
        }
        return d + (shut ? 'Z' : '');
      };
    let out =
      '<defs><radialGradient id="plz"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".34"/><stop offset=".75" stop-color="#ffd98a" stop-opacity=".2"/><stop offset="1" stop-color="#ffcf70" stop-opacity=".05"/></radialGradient><radialGradient id="plq"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".08"/><stop offset="1" stop-color="#ffcf70" stop-opacity=".02"/></radialGradient></defs>';
    for (const z in V.at) {
      const full = this.plan.put.some((q) => q.z === z) || (this.hero && this.plan.hero === z),
        hot = z === this.hot || z === this.pop_z;
      out += `<path class="plzone${full ? ' full' : ''}${hot ? ' hot' : ''}" d="${path(V.dots(V.ring(z)), true)}" fill="url(#${full || hot ? 'plz' : 'plq'})"/>`;
    }
    if (this.kind === 'sea') for (const q of this.ships()) out += `<path class="plship" d="${path(V.dots(q), true)}"/>`;
    const id = this.hover || this.plan.strat;
    for (const [from, how, to] of strat_of(id)?.arrows || this.sea_arrows(id)) {
      const L = V.line(from, how, to);
      if (!L) continue;
      const S = V.dots(L);
      if (S.some((q) => q.behind)) continue;
      const a = S[S.length - 1],
        b = S[S.length - 4],
        l = Math.hypot(a.x - b.x, a.y - b.y) || 1,
        u = { x: (a.x - b.x) / l, y: (a.y - b.y) / l },
        w = how === 'wait' ? 9 : 13,
        body = path([...S.slice(0, -1), { x: a.x - u.x * 2, y: a.y - u.y * 2 }]),
        tip = `M${a.x + u.x * w} ${a.y + u.y * w}L${a.x - u.y * w * 0.72} ${a.y + u.x * w * 0.72}L${a.x + u.y * w * 0.72} ${a.y - u.x * w * 0.72}Z`;
      out += `<g class="plarrow ${how}${this.hover ? ' try' : ''}"><path class="u" d="${body}"/><path class="l" d="${body}"/>${how === 'wait' ? '' : `<path class="t" d="${tip}"/>`}</g>`;
    }
    this.svg.innerHTML = out;
    const put = (e, q) => {
        e.hidden = q.behind || q.x < 0 || q.y < 40 || q.x > innerWidth || q.y > innerHeight;
        e.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`;
      },
      flags = [], // where a way in has its flag: no other flag may cover it
      late = [];
    for (const e of this.marks.children) {
      const p = e.dataset.z ? this.view.at[e.dataset.z] : e.p;
      if (!p) continue;
      const sx = Math.sin(V.stage.cam.yaw),
        sy = Math.cos(V.stage.cam.yaw),
        f = e.dataset.z === 'S2' && V.to.f2,
        k = !e.dataset.z ? 0 : f && (f.x - p.x) * sx + (f.y - p.y) * sy > 4 ? -0.9 * p.r : 0.8 * p.r, // behind the town: its name keeps clear of the flag
        q = V.dot({ x: p.x + sx * k, y: p.y + sy * k }, e.up || 0);
      if (e.edge && !q.behind) {
        // a way in beyond the picture waits at its edge
        const F = this.free(),
          x = clamp(q.x, F.x0 + 24, F.x1 - 24),
          y = clamp(q.y, F.y0 + 32, F.y1 - 20);
        if (x !== q.x || y !== q.y) {
          late.push([e, { ...q, x, y }, F]);
          continue;
        }
        flags.push(q);
      }
      put(e, q);
    }
    // two of them at the same spot of the edge: the second steps aside, or nobody could press the first
    for (const [e, q, F] of late) {
      const at = q.x,
        free = (x) => x >= F.x0 + 24 && x <= F.x1 - 24 && !flags.some((f) => Math.abs(f.x - x) < APART && Math.abs(f.y - q.y) < APART);
      for (let i = 0; i < 40; i++) {
        const x = at + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (APART / 4);
        if (!free(x)) continue;
        q.x = x;
        break;
      }
      flags.push(q);
      put(e, q);
    }
    if (this.pop && this.pop_z) this.pop_at();
  }
  sea_arrows(id) {
    const m = { duel: 'walk', board: 'run', ram: 'run', cross: 'round', strike: 'run', pass: 'run', guard: 'wait', screen: 'wait', hold: 'wait' },
      out = [];
    for (const [when, who, what] of SEA_STRATS[id]?.script || []) {
      if (!when.startsWith('start') || !m[what]) continue;
      const role = SEA_STRATS[id].put[who] ? who : '';
      for (const z of who === 'front' ? ['VN', 'LN', 'RR'] : who === 'wings' ? ['WW', 'LW'] : SEA_STRATS[id].put[role] || [])
        if (this.plan.put.some((q) => q.z === z)) out.push([z, m[what], z === 'VN' || z === 'LW' ? 'FL' : z === 'RR' || z === 'WW' ? 'FR' : 'FC']);
    }
    return out;
  }
  ships() {
    const V = this.view,
      out = [],
      f = V.face + Math.PI;
    for (const z in V.at) {
      const L = this.plan.put.filter((q) => q.z === z).flatMap((q) => Array.from({ length: Math.min(12, q.n) }, () => q.k));
      L.forEach((k, i) => {
        const big = { main: 1.5, carrier: 1.9, siege: 1.3, carry: 1.3, escort: 0.95, under: 0.8 }[ship_row(k).role] || 1,
          cols = Math.min(L.length, 3),
          row = Math.floor(i / cols),
          x = ((i % cols) - (Math.min(cols, L.length - row * cols) - 1) / 2) * 4.6,
          y = (row - (Math.ceil(L.length / cols) - 1) / 2) * 4.8,
          at = (a, b) => ({
            x: V.at[z].x + Math.sin(f) * (b - y) - Math.cos(f) * (x + a),
            y: V.at[z].y + Math.cos(f) * (b - y) + Math.sin(f) * (x + a),
          });
        out.push([at(0, 1.9 * big), at(0.6 * big, 0.8 * big), at(0.6 * big, -1.4 * big), at(-0.6 * big, -1.4 * big), at(-0.6 * big, 0.8 * big)]);
      });
    }
    return out;
  }

  // ---- drawing the boards
  draw(all) {
    if (!all && !this.why_not) {
      // once a second: only what the world outside may change
      if (this.mode === 'op' && !this.drag && !this.pop && !this.c.places.has(this.to)) this.why_not = 'That place is gone.';
      return;
    }
    // at first sight what a good attack needs and three ways to fight; "Place your men" brings the cards, the places on the land and the rest
    this.ui.menu.classList.toggle('plfull', !!this.ui.game.settings.planfull);
    this.draw_head();
    if (this.why_not || !this.plan) {
      this.draw_none();
      return;
    }
    this.draw_left();
    this.draw_right();
    this.draw_low();
    this.draw_go();
    this.draw_marks();
    this.view.seen = '';
  }
  draw_none() {
    const P = this.P,
      men = P?.needs.find((r) => r.key === 'men');
    this.svg.innerHTML = '';
    this.marks.replaceChildren();
    for (const e of [this.right, this.low, this.side]) e.hidden = true;
    fill(
      this.left,
      h('h3', {}, 'Not yet'),
      h('div', { 'data-n': 'plan-none' }, this.why_not || P?.wait || 'No soldiers are free.'),
      men?.fix ? this.need_row(men, 0) : null,
      P?.free.length ? this.who_rows() : null,
      btn('Back', 'parch', { n: 'plan-back' }, () => this.shut()),
    );
  }
  draw_head() {
    const c = this.c,
      at = this.target?.p,
      W = at && c.full ? sky_words(c, at).replace(/ now.*/, '').toLowerCase() : { clear: 'clear sky', rain: 'rain', mist: 'mist', snow: 'snow' }[c.weather] || c.weather,
      T = this.P?.time,
      title =
        {
          storm: `Storm of ${this.name}`,
          hold: `If they come to ${this.name}`,
          field: `Battle with ${this.name}`,
          land: `Landing at ${this.name}`,
          sea: `Battle on ${this.name}`,
        }[this.kind] ||
        this.name ||
        'Plan an attack',
      raid = this.P?.kind === 'raid' ? `Raid on ${this.name}` : this.P?.way === 'starve' ? `Siege of ${this.name}` : '';
    const main = this.ways?.find((f) => f.id === this.plan?.front?.[0]);
    fill(
      this.head,
      ic('flag', 24),
      h('h2', {}, raid || title),
      h('span.plsub', {}, [`${c.night ? 'Night, ' : ''}${W}`, main && this.kind === 'storm' ? era_say(main.words) : ''].filter(Boolean).join(' · ')),
      h('span.grow'),
      T && this.P.go.length
        ? h(
            'span.plsub',
            { 'data-n': 'plan-time', 'data-tip': 'So long is the road. What they build before the walls, and the fight, come after it' },
            `There in ${there_in(T)}`,
          )
        : null,
      btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'plan-close' }, () => this.shut()),
    );
  }
  have() {
    // of every kind, how many could go at most
    const u = {};
    if (this.P) for (const g of this.P.free) for (const k in g.units) u[k] = (u[k] || 0) + g.units[k];
    for (const k in this.units) u[k] = Math.max(u[k] || 0, this.units[k]);
    return u;
  }
  draw_left() {
    const H = this.have(),
      worth = (k) => (row_of(k)?.kit ? 1e4 : 0) + (this.units[k] || 0),
      kinds = Object.keys(H)
        .filter((k) => H[k] > 0 && (role_of(k) || ship_row(k)))
        .sort((a, b) => worth(b) - worth(a)),
      all = sum(this.units);
    fill(
      this.left,
      h('div.row', {}, h('h3.grow', {}, this.kind === 'sea' ? 'Your ships' : 'Your men'), h('b', { 'data-n': 'plan-men' }, all)),
      h(
        'div.plcards',
        {},
        this.hero ? this.card('hero', 1, 1) : null,
        kinds.map((k) => this.card(k, this.units[k] || 0, H[k])),
      ),
      h('div.plhint', {}, 'Drag a card to a place on the land'),
      this.P ? this.who_rows() : null,
      this.P
        ? [
            h('h3', {}, 'What it needs'),
            h(
              'div.plneeds',
              {},
              this.P.needs.map((r, i) => this.need_row(r, i)),
            ),
          ]
        : null,
      this.P?.go.length ? this.move_rows() : null,
      this.P?.stay.length
        ? h(
            'div.plstay',
            {},
            'Staying home: ',
            [...this.P.stay]
              .sort((a, b) => a.enough - b.enough)
              .slice(0, 4)
              .map((s, i) => h('span' + (s.enough ? '' : '.bad'), {}, `${i ? ', ' : ''}${s.men} in ${s.name}`)),
            this.P.stay.length > 4 ? h('span', {}, `, and guards in ${this.P.stay.length - 4} more places`) : null,
          )
        : null,
    );
  }
  card(k, n, of) {
    const b = btn(
      '',
      'parch',
      {
        cls: 'plcard' + (n ? '' : '.zero').replace('.', ' '),
        n: 'plan-card-' + k,
        tip: kind_name(k) + (k === 'hero' ? '' : `: ${row_of(k)?.role ? '' : ''}${n} go${of > n ? `, ${of - n} more could` : ''}`),
      },
      () => {
        if (this.dropped) return void (this.dropped = false);
        if (k !== 'hero') this.pop_kind(k);
      },
    );
    if (k !== 'hero' && row_of(k)?.kit) b.classList.add('famous');
    fill(
      b,
      real_pic(this.ui, k, 26),
      h('b', {}, k === 'hero' ? '' : n),
      h('small', {}, k === 'hero' ? 'Your leader' : ship_row(k) ? kind_name(k) + (n === 1 ? '' : 's') : cap(name_men(k, n || 2))),
    );
    this.draggable(b, k, '');
    return b;
  }
  who_rows() {
    const P = this.P,
      on = new Set(P.go.map((g) => g.key)),
      A = P.areas || [], // many small groups: one line for each side they come from
      joined = new Set(A.flatMap((a) => a.keys)),
      near = P.free.filter((g) => !joined.has(g.key)),
      call = (L) => {
        this.armies = L;
        this.again();
      },
      going = () => P.go.map((x) => ({ key: x.key, ...(x.army ? {} : { units: x.units }) })),
      everyone = P.free.filter((g) => !g.busy);
    if (!P.free.length) return null;
    return h(
      'div',
      {},
      h('h3', {}, 'Who goes'),
      h(
        'div.plwho',
        {},
        // more than two armies: at first sight only those that go, but every one of them, so that the lines add up to the number on the button
        (this.ui.game.settings.planfull || near.length <= 2 ? near : near.filter((g) => on.has(g.key)))
          .map((g) =>
            btn(
              '',
              'none',
              {
                cls: 'plrow',
                n: 'plan-who-' + g.key,
                picked: on.has(g.key),
                tip: on.has(g.key) ? 'They go. Press to leave them out' : 'They stay. Press to take them along',
              },
              () => {
                const L = P.go.map((x) => ({ key: x.key, ...(x.army ? {} : { units: x.units }) }));
                this.armies = on.has(g.key) ? L.filter((x) => x.key !== g.key) : [...L, { key: g.key }];
                if (!this.armies.length) return (void this.ui.say('Somebody has to go.', true), (this.armies = null));
                this.again();
              },
            ),
          )
          .map((b) => {
            const g = P.free.find((x) => 'plan-who-' + x.key === b.dataset.n);
            b.append(h('i.pltick' + (on.has(g.key) ? '.on' : '')), h('span.grow', {}, g.name + (g.busy ? ' ' : ''), g.busy ? h('small', { style: 'display:block' }, `${on.has(g.key) ? 'leaves' : 'now:'} ${g.busy}`) : null), h('b', {}, P.go.find((x) => x.key === g.key)?.men ?? g.men));
            return b;
          }),
        A.map((a) => {
          const all = a.on === a.keys.length,
            b = btn(
              '',
              'none',
              {
                cls: 'plrow',
                n: 'plan-area-' + a.side,
                picked: a.on > 0,
                tip: all ? 'They go. Press to leave them out' : a.on ? `${a.on} of ${a.keys.length} places send men. Press to call the others too` : 'They stay. Press to take them along',
              },
              () => {
                const L = going().filter((x) => !a.keys.includes(x.key));
                if (!all) L.push(...a.keys.map((key) => ({ key })));
                if (!L.length) return void this.ui.say('Somebody has to go.', true);
                call(L);
              },
            );
          b.append(
            h('i.pltick' + (a.on ? '.on' : '')),
            h('span.grow', {}, `From ${many(a.keys.length, 'place')} in the ${a.side}`, h('small', { style: 'display:block' }, `${P.meet ? `All at ${P.meet.name}` : 'All there'} in ${wait_words(a.eta)}`)),
            h('b', {}, a.men),
          );
          return b;
        }),
      ),
      on.size < everyone.length
        ? btn(`Take all ${everyone.reduce((n, g) => n + g.men, 0)}`, 'parch', { cls: 'sm', n: 'plan-everyone', tip: `${n_many(everyone.reduce((n, g) => n + g.men, 0), 'man', 'men')} from ${many(everyone.length, 'place')}. Guards stay everywhere` }, () =>
            call(everyone.map((g) => ({ key: g.key }))),
          )
        : null,
    );
  }
  // What goes with the men when you say Go: who is trained, who leaves which work, what the carts bring (plan.moves of sim/power/ops.js)
  move_rows() {
    const c = this.c,
      P = this.P,
      at = (id) => c.places.get(id)?.name || 'home',
      L = (P.moves || []).map((m) =>
        m.do === 'raise'
          ? ['swords', `${n_many(m.n, 'worker')} of ${at(m.place)} become${m.n === 1 ? 's' : ''} ${name_men(m.kind, m.n)}${m.gold ? `: ${m.gold} gold` : ''}`]
          : m.do === 'jobs'
            ? [m.trade, `${many(m.n, 'idle worker')} of ${at(m.place)}: ${WORK[m.trade] || 'to work'}`]
            : ['cart', `${many(P.supply.carts, 'cart')} with ${m.n} food from ${at(m.from)}`],
      );
    return h(
      'div',
      { 'data-n': 'plan-moves' },
      h('h3', {}, 'What goes with them'),
      h('div.plneeds', {}, L.length ? L.map(([pic, t]) => h('div.plneed.ok', {}, ic(pic, 16), h('span.grow', {}, t))) : h('div.plstay', {}, 'Only what they carry. No worker leaves his place.')),
    );
  }
  need_row(r, i) {
    const f = r.fix,
      look = r.key === 'scout' && !r.ok,
      nums = (r.ok && r.key === 'food') || r.key === 'men' || r.key === 'depot' || r.key === 'scout' || r.key === 'powder' ? '' : ` ${r.have} of ${r.need}`;
    return h(
      'div.plneed' + (r.ok ? '.ok' : r.soft ? '.soft' : '.bad'),
      { 'data-need': r.key },
      ic(r.ok ? 'tick' : r.good ? good_icon(r.good) : r.soft ? 'scout' : 'cross', 16),
      h('span.grow', {}, r.text + (r.ok && nums ? '' : nums), !r.ok && f && !f.cmd && !look ? h('small', {}, f.text) : null),
      !r.ok && !look && f?.cmd
        ? btn(r.good ? f.text : 'Fix', 'parch', { cls: 'sm', n: 'plan-need-' + i, tip: f.text + (f.eta ? `, ${wait_words(f.eta)}` : '') }, () => this.mend(f.cmd))
        : null,
    );
  }
  mend(cmd) {
    if (cmd.do === 'op_plan') this.bold = !!cmd.bold;
    else if (this.k.act(cmd).ok) this.ui.say('It is ordered.');
    else return;
    this.again();
  }
  // Somebody goes and looks first: the scouts of the spies' table when they can, else one rider who stays in sight of the place
  scouts() {
    const c = this.c,
      t = this.target,
      F = this.P?.needs.find((r) => r.key === 'scout' && !r.ok)?.fix,
      say = (r, words) => r?.ok && (this.ui.say(words), true),
      later = 'Close this page and let time run. Your plan is kept, and you get the real chance when he is there',
      tip = 'Then you see who is there, and get the real chance';
    if (
      c.scouts?.some((s) => s.of === 'you' && s.target === t.id) ||
      [...c.armies.values()].some((a) => a.owner === 'you' && a.units.scout > 0 && sum(a.units) < 4 && far(a.order?.p || a.p, t.p) < 60)
    )
      return { words: 'A scout is on his way', tip: later };
    if (F?.cmd)
      return {
        words: `Send scouts first (${wait_words(F.eta || 60)})`,
        tip,
        act: () => say(this.k.act(F.cmd), 'Scouts ride out. Your plan is kept.'),
      };
    const mine = [...c.places.values()].filter((p) => p.owner === 'you').sort((a, b) => far(a.p, t.p) - far(b.p, t.p)),
      pl = mine.find((p) => p.garrison.scout > 0 && c.preview({ do: 'army', place: p.id, units: { scout: 1 } }).ok);
    if (pl)
      return {
        ...{ words: 'Send a scout first', tip },
        act: () => {
          const r = this.k.act({ do: 'army', place: pl.id, units: { scout: 1 }, name: 'Scout' }),
            l = far(pl.p, t.p) || 1,
            k = Math.min(1, 38 / l),
            p = this.view.dry({ x: t.p.x + (pl.p.x - t.p.x) * k, y: t.p.y + (pl.p.y - t.p.y) * k });
          return (
            r.ok &&
            say(this.k.act({ do: 'march', army: r.army ?? r.id, p }), 'A scout rides out. Close this page and let time run: your plan is kept.')
          );
        },
      };
    const at = mine.find((p) => c.preview({ do: 'raise', place: p.id, kind: 'scout', n: 1 }).ok);
    if (at)
      return {
        ...{ words: 'Train a scout first', tip: `${at.name} has nobody who can look closely` },
        act: () => say(this.k.act({ do: 'raise', place: at.id, kind: 'scout', n: 1 }), `${at.name} trains a scout.`),
      };
    return { words: 'No scouts are free', tip: mine[0] ? c.preview({ do: 'raise', place: mine[0].id, kind: 'scout', n: 1 }).why : '' };
  }
  // the right board is made once for each change; numbers() fills in what the fights out of sight find
  draw_right() {
    this.right.hidden = false;
    const K = this.foe_known(),
      sea = this.P?.way === 'starve' && this.P.why.some((x) => /^Ships bring/.test(x.text)) ? harbor_step(this.k, this.target, () => this.again()) : null,
      scout = K.sure || this.kind === 'sea' || this.kind === 'hold' ? null : this.scouts();
    this.num = h('div.plnum', { 'data-n': 'plan-odds' });
    const warn =
      this.kind === 'sea'
        ? sea_check(this.plan, this.units, this.sea.foe || {})
        : this.blunt
          ? []
          : plan_check(this.c, this.plan, this.who(), this.kind === 'hold' ? this.pl.id : this.target);
    this.warn = warn;
    fill(
      this.right,
      this.kind !== 'hold' && this.target?.id && !['', 'for no reason'].includes(why_war(this.c, this.target) || '') ? h('div.it', { 'data-n': 'plan-why' }, `Why: ${why_war(this.c, this.target)}.`) : null,
      // what can be pressed stands above the number: that one grows when the captains are done
      this.kind === 'hold'
        ? this.coming()
        : h(
            'div.plfoe' + (K.sure ? '' : '.dark'),
            { 'data-n': 'plan-foe' },
            ic(K.sure ? 'men' : 'scout', 18),
            h(
              'span',
              {},
              K.sure
                ? K.n
                  ? `They have ${many(K.n, this.kind === 'sea' ? 'ship' : 'man', this.kind === 'sea' ? 'ships' : 'men')}${K.folk ? ': ' + folk_words(K.n, K.folk) : ''}.`
                  : 'Nobody guards it.'
                : `They have ${heads(K.n)}, but nobody has looked closely.`,
              this.P?.due && !this.op ? ` ${this.P.due.lo} to ${this.P.due.hi} when you arrive.` : null,
            ),
          ),
      this.op && K.sure && Math.abs(K.n - this.op.seen.men) >= Math.max(5, this.op.seen.men * 0.15)
        ? h(
            K.n > this.op.seen.men ? 'div.plwarn' : 'div.it',
            { 'data-n': 'plan-news' },
            `That is ${Math.abs(K.n - this.op.seen.men)} ${K.n > this.op.seen.men ? 'more' : 'fewer'} than you knew when they left.`,
          )
        : null,
      this.blunt && this.P.way !== 'relief' && this.P.kind !== 'raid' && this.kind === 'storm'
        ? h('div.it', {}, 'They close every road and wait. The plan is for when the attack starts.')
        : null,
      scout
        ? btn(
            scout.words,
            scout.act ? 'brass' : 'parch',
            { ic: 'scout', icSize: 19, cls: 'sm', n: 'plan-scout', off: !scout.act, tip: scout.tip },
            () => scout.act() && this.again(),
          )
        : null,
      sea,
      this.P && !this.P.repeat.ok
        ? h('div.plwarn', {}, h('span.grow', {}, this.P.repeat.why))
        : this.P?.repeat.why
          ? h('div.plgood', {}, this.P.repeat.why)
          : null,
      warn.map((w, i) =>
        h(
          'div.plwarn',
          { 'data-n': 'plan-warn-' + i },
          h('span.grow', {}, w.text),
          w.fix
            ? btn('Fix', 'parch', { cls: 'sm', n: 'plan-fix-' + i, tip: 'The general puts it right' }, () => {
                if (w.fix.strat !== this.plan.strat) this.turns = {};
                const front = JSON.stringify(this.plan.front);
                this.set(this.scripted({ ...copy(w.fix) }));
                if (front !== JSON.stringify(this.plan.front)) this.lay(0.8);
              })
            : null,
        ),
      ),
      h('h3', {}, 'What will happen'),
      this.num,
      this.helps(),
      (this.P?.risks || []).map((r) => h('div.plrisk', {}, ic('flag', 15), h('span', {}, r.text + '.'))),
    );
    this.shown = '';
    this.numbers();
  }
  helps() {
    if (!this.now?.state || (this.kind === 'hold' && this.mode === 'hold')) return null;
    if (!this.more)
      return btn('What would help?', 'parch', { cls: 'sm', n: 'plan-helps', tip: 'The general tries other ways, more men and better tools' }, () => {
        this.more = odds_more(this.c, this.question(this.plan)).filter((m) => m.x);
        this.draw_right();
      });
    return h(
      'div.plhelps',
      {},
      this.more.length ? h('div.lab', {}, 'What would help') : h('div.it', {}, 'Nothing would help much. It does not get better than this.'),
      this.more.map((m, i) =>
        h(
          'div.row',
          {},
          h('span.grow', {}, m.text, m.n > 0 ? h('b.up', {}, ` +${m.n}`) : null),
          m.x?.plan && ['strat', 'way'].includes(m.id)
            ? btn('Do it', 'parch', { cls: 'sm', n: 'plan-help-' + i, tip: `Then, by a rough guess, ${tens(m.win)}` }, () => {
                this.turns = {};
                this.set(plan_fix(this.c, copy(m.x.plan), this.units));
                this.lay(0.8);
              })
            : null,
        ),
      ),
    );
  }
  numbers() {
    if (!this.num || this.why_not || !this.plan) return;
    const A = this.answer(this.now),
      B = this.was && this.answer(this.was),
      key =
        A &&
        JSON.stringify([
          n10(A.win),
          n10(A.lo),
          n10(A.hi),
          Math.round(A.loss[0] / 2),
          Math.round(A.loss[1] / 2),
          A.why.map((x) => x.text),
          A.done,
          A.guess,
          A.guess && A.fights,
          A.ends,
          B && !B.guess && n10(B.win),
          this.better(A),
        ]);
    if (key === this.shown) return;
    this.shown = key;
    if (!A)
      return void fill(
        this.num,
        h('div', {}, this.kind === 'hold' ? 'Nobody is on the way now. Whoever comes finds your men where you put them.' : 'Nobody can say.'),
      );
    // Before the captains have fought it out on paper: the rough range, large, and beside it that it is one.
    if (A.guess && !A.rough)
      return void fill(
        this.num,
        h('div.plodds.wait', {}, h('b', { 'data-n': 'plan-busy' }, cap(range10(A.lo, A.hi))), h('i', { 'data-n': 'plan-guess' }, 'a rough guess')),
        h('div.pltries', {}, `Your captains still work it out${A.fights ? `: ${many(A.fights, 'fight')} on paper so far` : ''}. You can go at any time`),
      );
    const K = this.foe_known(),
      up = A.why
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .slice(0, 3),
      down = A.why
        .filter((x) => x.n < 0)
        .sort((a, b) => a.n - b.n)
        .slice(0, 2),
      sure = A.guess ? (A.lo >= 0.5 ? A.win : A.hi <= 0.5 ? A.win : 0.5) : A.win, // a guess that may go either way is no good news and no bad
      hue = sure >= 0.6 ? 'good' : sure >= 0.4 ? 'even' : 'poor';
    fill(
      this.num,
      h(
        'div.plodds.' + hue,
        {},
        h('b', {}, A.guess ? cap(range10(A.lo, A.hi)) : A.down >= 0.05 ? cap(range10(A.win - A.down, A.win)) : cap(tens(A.win))),
        A.guess ? h('i', { 'data-n': 'plan-guess' }, 'a rough guess') : null,
        B && !A.guess && !B.guess && n10(B.win) !== n10(A.win) ? h('i', { 'data-n': 'plan-was' }, `was ${n10(B.win)} in 10`) : null,
      ),
      h(
        'div.plbar',
        {},
        h('u', { style: `left:${clamp(A.lo, 0, 1) * 100}%;right:${100 - clamp(A.hi, 0, 1) * 100}%` }),
        A.guess ? null : h('i', { style: `left:${clamp(A.win, 0.01, 0.99) * 100}%` }),
      ),
      K.sure ? null : h('div.it', {}, A.guess || n10(A.lo) === n10(A.hi) ? 'Poorly scouted: it may be harder than it looks' : `${n10(A.lo)} to ${n10(A.hi)} in 10: poorly scouted`),
      A.loss[1] > 0
        ? h(
            'div',
            { 'data-n': 'plan-loss' },
            say_loss({ ends: A.ends, losses: A.loss }, sum(this.units), this.kind === 'sea' ? 'ships' : 'men'),
          )
        : null,
      h(
        'div.plwhy',
        {},
        A.done && up.map((x) => h('div', {}, h('b.up', {}, '+'), x.text)),
        A.done && down.map((x) => h('div', {}, h('b.down', {}, '\u2212'), x.text)),
      ),
      ((B2) =>
        B2 &&
        h(
          'div.plwarn',
          { 'data-n': 'plan-better' },
          h('span.grow', {}, `${strat_of(B2.s).name} is better here: ${tens(B2.win)}, not ${n10(A.win)}.`),
          btn('Do that', 'parch', { cls: 'sm', n: 'plan-better-do', tip: 'Your own plan stands until you press this' }, () => this.strategy(B2.s)),
        ))(this.better(A)),
      A.rough || A.done ? null : h('div.pltries', {}, 'Your captains still look for the reasons. You can go at any time'),
    );
  }

  // ---- strategies
  draw_low() {
    this.low.hidden = false;
    const id = this.plan.strat,
      full = !!this.ui.game.settings.planfull,
      L = this.stars.slice(0, 3); // three ways to fight stand there from the start, each with its chance once it is known
    if (!L.includes(id)) L[2] = id;
    const W = this.kind === 'storm' || this.P ? this.way_buttons() : null;
    fill(
      this.low,
      h(
        'div.row.pltop',
        {},
        W,
        h('span.grow'),
        full && this.P?.kind !== 'raid' ? this.tool('steps', 'Steps', 'light', 'Who goes in first, and when to go home') : null,
        full ? this.tool('save', 'My plans', 'book', 'Keep this plan, or use one you kept') : null,
        btn(full ? 'Less' : 'Place your men', full ? 'oak' : 'parch', { ic: full ? '' : 'men', icSize: 17, cls: 'sm', n: 'plan-all', picked: full || undefined, tip: full ? 'Only what an attack needs' : 'Drag your men where you want them, set the steps, keep the plan for later' }, () => {
          const g = this.ui.game;
          g.settings.planfull = !full;
          g.set('planfull', !full);
          this.open = '';
          this.shut_pop();
          this.draw(true);
        }),
      ),
      this.P?.kind === 'raid'
        ? h(
            'div.board.plraid',
            { 'data-n': 'plan-raid' },
            'They burn the fields, take what they can carry and come home. If somebody comes out to stop them, they stand as you see them here.',
          )
        : h(
            'div.plstrats',
            {},
            L.map((s) => this.strat_btn(s, this.no_ring(s))),
            this.can.length > 3
              ? btn(
                  'All ways',
                  'oak',
                  { cls: 'plmore', n: 'plan-more', picked: this.open === 'more', tip: 'Every way to fight that your people know' },
                  () => this.show('more'),
                )
              : null,
          ),
    );
  }
  tool(id, words, pic, tip) {
    return btn(words, 'oak', { ic: pic, icSize: 17, cls: 'sm', n: 'plan-' + id, picked: this.open === id, tip }, () => this.show(id));
  }
  way_buttons() {
    if (this.mode !== 'op' || !this.P) return null;
    const L = this.P.ways.map((w) => ({
      id: w.way,
      words: w.text,
      kind: this.P.kind,
      ok: w.ok,
      tip: `A rough guess: ${range10(w.odds - 0.22, w.odds + 0.22)}, ${many(Math.max(1, Math.round(w.days)), 'day')}`,
    }));
    if (this.raid === undefined)
      this.raid = this.P.kind === 'raid' || !!plan_attack(this.c, 'you', this.to, { kind: 'raid', armies: this.armies })?.can;
    if (this.raid && this.P.kind !== 'raid') L.push({ id: 'raid', words: 'Only a raid', kind: 'raid', ok: true, tip: 'Burn the fields and go home' });
    if (this.P.kind === 'raid') L.push({ id: 'storm', words: 'Take it', kind: undefined, ok: true, tip: 'Storm it and keep it' });
    return L.length < 2
      ? null
      : L.map((w) =>
          btn(w.words || WAYS[w.id], 'oak', { cls: 'sm', n: 'plan-way-' + w.id, picked: this.P.way === w.id, tip: w.tip }, () => {
            this.way = w.id;
            this.opkind = w.kind === 'siege' || w.kind === 'take' ? undefined : w.kind;
            this.again();
            this.draw(true);
          }),
        );
  }
  // To starve them needs a wall to close a ring around
  no_ring(s) {
    return this.mode === 'op' && this.P && STRATS[s]?.quiet && !this.P.ways.some((w) => w.way === 'starve') ? 'It has no wall to close a ring around.' : '';
  }
  strat_btn(s, why) {
    const S = strat_of(s),
      star = s === this.best_card(),
      win = this.card_odds(s),
      b = btn(
        '',
        'oak',
        {
          ...{ cls: 'plstrat', n: 'plan-strat-' + s, picked: s === this.plan.strat, off: !!why },
          hover: (on) => {
            if (this.hover === (on ? s : '')) return;
            this.hover = on ? s : '';
            this.view.seen = '';
          },
        },
        () => {
          this.hover = '';
          this.open = '';
          this.draw_over();
          this.strategy(s);
        },
      );
    fill(
      b,
      star ? h('span.plstar', { 'data-n': 'plan-star', 'data-tip': win === null ? 'What your general would do' : 'The best chance of these' }, ic('star', 17)) : null,
      h('b', {}, era_say(S.name)),
      h('small', {}, (win === null ? '' : `${cap(tens(win))}. `) + era_say(why || S.words)),
    );
    return b;
  }
  strategy(s) {
    if (this.no_ring(s)) return; // the button is grey and says why
    this.turns = {};
    // to starve them is another kind of attack, with another chance
    const quiet = !!STRATS[s]?.quiet;
    if (this.mode === 'op' && this.P && this.P.kind !== 'raid' && quiet !== !!STRATS[this.plan.strat]?.quiet) {
      const way = quiet ? 'starve' : this.P.way === 'starve' ? 'storm' : '';
      if (way && way !== this.P.way && this.P.ways.some((w) => w.way === way && w.ok)) {
        this.way = way;
        this.reckon();
        this.base = this.fresh();
        this.best();
      }
    }
    const chosen = this.front_by_hand ? this.plan.front : undefined,
      p = this.fresh({ strat: s, ...(chosen ? { front: chosen } : {}) }),
      front = JSON.stringify(this.plan.front);
    this.shut_pop();
    this.set({ ...(s === this.base.strat && !chosen ? copy(this.base) : p), leave: this.plan.leave, ask: this.plan.ask });
    if (front !== JSON.stringify(this.plan.front) || this.kind !== 'storm') this.lay(0.8);
  }
  scripted(p) {
    const s = script_of(p.strat, this.turns, p.kind);
    if (s) p.script = s;
    else delete p.script;
    return p;
  }

  // ---- the boards over the strategies: more, steps, my plans
  show(id) {
    this.shut_pop();
    this.open = this.open === id ? '' : id;
    this.draw_low();
    this.draw_over();
  }
  draw_over() {
    const make = { more: () => this.b_more(), steps: () => this.b_steps(), save: () => this.b_save() }[this.open];
    fill(
      this.over,
      make
        ? h(
            'div.sheet.plboard',
            { 'data-n': 'plan-board-' + this.open },
            make(),
            btn('', 'none', { ic: 'cross', icSize: 13, cls: 'plx', n: 'plan-board-close', tip: 'Close' }, () => this.show(this.open)),
          )
        : null,
    );
  }
  b_more() {
    return [
      h('h3', {}, 'How to fight'),
      h(
        'div.plall',
        {},
        this.can.map((x) => this.strat_btn(x.strat, this.no_ring(x.strat) || (x.strat === this.plan.strat ? '' : x.why))),
      ),
    ];
  }
  b_steps() {
    const p = this.plan,
      S = strat_of(p.strat),
      zones = Object.keys(this.view.at).filter((z) => p.put.some((q) => q.z === z)),
      free = !S.quiet && (this.kind === 'field' || this.kind === 'storm' || this.kind === 'land'),
      all = zones_of(this.kind),
      own = (z) => Math.min(3, turn_of(p.strat, z, all)),
      turn = (z) => this.turns[z] ?? own(z),
      put = (z, t) => {
        if (t < 0 || t > 3) return;
        if (t === own(z) && turn_of(p.strat, z, all) < 4) delete this.turns[z];
        else this.turns[z] = t;
        this.set(this.scripted({ ...p }));
        this.draw_over();
      };
    const cols = free
      ? h(
          'div.plturns',
          {},
          TURNS.map((t, i) =>
            h(
              'div.plturn',
              { 'data-turn': i },
              h('b', {}, t),
              h('small', {}, i ? `after ${WAIT[i]} s, or when it is time` : 'from the start'),
              zones
                .filter((z) => turn(z) === i)
                .map((z) => {
                  const e = h(
                    'div.plstep',
                    { 'data-n': 'plan-step-' + z },
                    btn('', 'none', { ic: 'left', icSize: 13, n: `plan-step-${z}-less`, tip: 'Earlier', off: !i }, () => put(z, i - 1)),
                    h(
                      'span.grow',
                      {},
                      zone_name(z),
                      this.turns[z] === undefined && turn_of(p.strat, z, all) > 3 ? h('small', {}, 'if needed') : null,
                    ),
                    btn('', 'none', { ic: 'right', icSize: 13, n: `plan-step-${z}-more`, tip: 'Later', off: i === 3 }, () => put(z, i + 1)),
                  );
                  this.carry(e, zone_name(z), (at) => {
                    const c = at?.closest?.('.plturn');
                    if (c) put(z, +c.dataset.turn);
                  });
                  return e;
                }),
            ),
          ),
        )
      : h('div', {}, era_say(S.words));
    const seg = (name, now, L, act) =>
      h(
        'div.row',
        {},
        h('span.grow', {}, name),
        h(
          'div.plseg',
          {},
          L.map(([v, t, n]) => btn(t, 'parch', { cls: 'sm', picked: Math.abs(now - v) < 0.06, n }, () => act(v))),
        ),
      );
    return [
      h('h3', {}, 'The order of the steps'),
      h(
        'div.it',
        {},
        free
          ? 'Drag a group to another column, or use its arrows.'
          : S.quiet
            ? 'Nobody is attacking, so there is no order.'
            : this.kind === 'sea'
              ? 'The ships follow the strategy by themselves.'
              : 'Your men on the walls act by themselves.',
      ),
      cols,
      seg(
        'Turn back after losing',
        p.leave,
        [
          [0, 'Never', 'plan-leave-0'],
          [0.35, 'Two thirds', 'plan-leave-35'],
          [0.5, 'Half', 'plan-leave-50'],
          [0.7, 'A third', 'plan-leave-70'],
        ],
        (v) => {
          this.set({ ...p, leave: v });
          this.draw_over();
        },
      ),
      seg(
        'Ask me at the big moments',
        p.ask === false ? 0 : 1,
        [
          [1, 'Yes', 'plan-ask-1'],
          [0, 'No', 'plan-ask-0'],
        ],
        (v) => {
          this.set({ ...p, ask: !!v });
          this.draw_over();
        },
      ),
      Object.keys(this.turns).length
        ? btn('As the strategy has it', 'parch', { cls: 'sm', n: 'plan-steps-back' }, () => {
            this.turns = {};
            this.set(this.scripted({ ...p }));
            this.draw_over();
          })
        : null,
    ];
  }
  b_save() {
    const L = this.c.play?.plans || [null, null, null];
    return [
      h('h3', {}, 'My plans'),
      h('div.it', {}, 'Who stands where, by the job of the soldiers. It fits other armies too.'),
      ...[0, 1, 2].map((i) => {
        const s = L[i],
          fits = s && s.kind === this.kind;
        return h(
          'div.row.plsave',
          {},
          h(
            'span.grow',
            {},
            h('b', {}, s ? s.name : `Place ${i + 1}`),
            h('small', {}, s ? `${strat_of(s.strat)?.name || ''}${fits ? '' : ', for another kind of fight'}` : 'empty'),
          ),
          s
            ? btn('Use', 'brass', { cls: 'sm', n: 'plan-use-' + (i + 1), off: !fits }, () => {
                this.turns = {};
                const units = Object.fromEntries(this.plan.put.map((q) => [q.k, this.units[q.k]]).filter((x) => x[1]));
                const p =
                  this.kind === 'sea'
                    ? sea_plan(this.units, this.sea.foe || {}, { strat: s.strat })
                    : plan_from(s, units, { to: this.plan.to, front: this.plan.front, ways: this.plan.ways, leave: s.leave });
                this.open = '';
                this.draw_over();
                this.set(plan_fix(this.c, p, this.units));
                this.lay(0);
              })
            : null,
          btn(s ? 'Write over' : 'Keep this one', 'parch', { cls: 'sm', n: 'plan-keep-' + (i + 1) }, () => {
            const r = this.k.act({ do: 'plan_keep', n: i + 1, plan: copy(this.plan), name: cap(this.name).slice(0, 24) });
            if (r.ok) this.draw_over();
          }),
        );
      }),
    ];
  }

  // ---- Go
  how_now() {
    const S = this.ui.game.settings;
    return S.planhow?.[this.kind] || (this.kind === 'hold' && this.mode === 'hold' ? '' : 'watch');
  }
  draw_go() {
    this.side.hidden = false;
    const now = this.how_now(),
      P = this.P,
      keep = this.mode === 'hold' || this.mode === 'under',
      go = !P || P.can || P.needs[0]?.fix,
      late = P && !P.ok,
      stay = late && (this.stay || !P.can); // they wait at home until all is there: only when you tick it, or when nobody could go
    fill(
      this.side,
      keep
        ? null
        : h(
            'div.plhow',
            {},
            HOW.map(([id, t, tip]) =>
              btn(t, 'oak', { cls: 'sm', n: 'plan-' + id, picked: now === id, tip }, () => {
                const g = this.ui.game;
                g.settings.planhow = { ...g.settings.planhow, [this.kind]: id };
                g.set('planhow', g.settings.planhow);
                this.draw_go();
              }),
            ),
          ),
      btn(
        keep ? (this.op?.stage === 'choose' ? 'Go on with this plan' : 'Keep this plan') : stay ? 'Get ready, then go' : late ? `Go now with ${sum(this.units)}` : 'Go',
        'brass',
        { ic: keep ? 'tick' : 'swords', icSize: 24, cls: 'big plgob', n: 'plan-go', off: !go },
        () => this.go(),
      ),
      late && P.can
        ? btn('Wait until all is ready', 'none', { cls: 'pltickb' + (this.stay ? ' on' : ''), n: 'plan-stay', tip: P.wait }, () => {
            this.stay = !this.stay;
            this.draw_go();
          })
        : null,
      !go || (stay && !P.can) ? this.cure() : null,
      h(
        'div.plnote',
        { 'data-n': 'plan-note' },
        !go
          ? P.wait
          : late
            ? stay
              ? `${P.wait} They go as soon as it is there.`
              : [...(P.now?.text || []), P.takes?.text].filter(Boolean).join(' ') || P.wait
            : this.mode === 'fight' && this.fight?.wait
              ? 'They wait for your word.'
              : P
                ? [P.meet && P.now?.text[0], P.takes?.text].filter(Boolean).join(' ') || P.now?.text.join(' ') || `${many(P.go.length, 'army', 'armies')}, ${n_many(sum(this.units), 'man', 'men')}`
                : keep
                  ? 'It counts from the next fight on.'
                  : '',
      ),
    );
  }
  // what stands in the way can be mended with one press
  cure() {
    const r = this.P?.needs.find((n) => !n.ok && !n.soft && n.fix?.cmd);
    return r
      ? btn(r.fix.text, 'parch', { cls: 'sm', n: 'plan-cure' }, () => this.mend(r.fix.cmd))
      : btn('Choose another place', 'parch', { cls: 'sm', n: 'plan-cure' }, () => (this.ui.closeMenu(), this.ui.page('army', 'plan')));
  }
  go() {
    const how = this.how_now(),
      plan = copy(this.plan),
      say = (r, t) => {
        if (!r?.ok) return false;
        drafts.get(this.c)?.delete(this.to);
        this.gone = true;
        this.ui.closeMenu();
        if (t) this.ui.say(t);
        return true;
      };
    if (this.mode === 'op') {
      const armies = this.armies || null,
        P = this.P,
        x = { to: this.to, way: P.way, kind: P.kind, bold: !!this.bold, armies };
      this.k.note({ do: 'op_plan', ...x }); // what stands on this page is what the attack may take: recruits, hands, carts
      const r = this.k.act({ do: 'op_go', ...x, ...{ strategy: plan.strat, mode: how, start: P.ok || (P.can && !this.stay) ? 'now' : 'ready', battle: plan } }, true),
        still = this.ui.game.paused ? ' The clock stands still: press space.' : '';
      if (say(r, `${P.now && (P.can && !this.stay) ? P.now.text.join(' ') : `They get ready. ${P.wait}`}${still}`)) {
        this.ui.game.sound.play('horn_near', 0.6);
        const a = this.c.ops.find((o) => o.id === r.id)?.armies[0];
        if (a) this.k.pick(a, true); // the eye goes to the men who set out, their road is drawn
        else this.ui.page('army', 'op:' + r.id);
      } else if (!r.ok) this.refused(r);
    } else if (this.mode === 'fight') {
      if (say(this.k.act({ do: 'fight', id: this.fight.id, how, plan }))) this.ui.game.sound.play('horn_near', 0.5);
    } else if (this.mode === 'hold')
      say(this.k.act({ do: 'plan', place: this.to, target: this.to, plan, how }), `${this.name} is held like that from now on.`);
    else if (this.mode === 'under') {
      let r = this.k.act({ do: 'op_choice', id: this.op.id, pick: 'plan', battle: plan });
      if (this.op.stage === 'choose' && r?.ok) r = this.k.act({ do: 'op_choice', id: this.op.id, pick: 'on' });
      say(r, STRATS[plan.strat]?.quiet ? 'They close the ring and wait. Nobody storms until you say so.' : r?.why ? `They have the new plan. ${r.why}` : 'They have the new plan.');
    } else {
      const s = this.sea,
        r = s.fight ? this.k.act({ do: 'fight', id: s.fight, how, plan }) : this.k.act({ do: 'plan', army: s.fleet, target: s.to ?? '', plan });
      say(r);
    }
  }

  // No is never the last word: why, and one press that helps
  refused(r) {
    this.ui.say(r.why || 'That cannot be done.', true);
    if (r.cure?.go) {
      this.ui.closeMenu();
      this.ui.go(r.cure.go);
    }
  }

  // ---- the marks on the land: a chip for each zone, a flag for each way in
  draw_marks() {
    const L = [];
    for (const z in this.view.at) {
      const rows = this.plan.put.filter((q) => q.z === z && q.n > 0),
        byk = {};
      for (const q of rows) byk[q.k] = (byk[q.k] || 0) + q.n;
      const boss = this.hero && this.kind !== 'sea' && (this.plan.hero || 'RS') === z,
        e = h(
          'div.plchip' + (rows.length || boss ? '.full' : ''),
          { 'data-z': z },
          h(
            'div.plchipin',
            {},
            btn(zone_name(z), 'none', { cls: 'plzn', n: 'plan-zone-' + z }, () => this.pop_zone(z)),
            rows.length || boss
              ? h(
                  'div.pltoks',
                  {},
                  boss ? this.token('hero', '', z) : null,
                  Object.keys(byk).map((k) => this.token(k, byk[k], z)),
                )
              : null,
          ),
        );
      L.push(e);
    }
    if (this.kind === 'storm' || this.kind === 'hold')
      this.ways.forEach((f) => {
        const i = this.plan.front.indexOf(f.id),
          b = btn('', 'none', { cls: 'plflag' + (i === 0 ? ' main' : i > 0 ? ' second' : ''), n: 'plan-front-' + f.id, tip: this.way_words(f) }, () =>
            this.choose_way(f.id),
          );
        fill(
          b,
          h('span.plpole', {}, i >= 0 ? String(i + 1) : ''),
          h('span.plhard', {}, f.known ? Array.from({ length: f.hard }, () => ic('shield', 14)) : h('b', {}, '?')),
        );
        const e = h('div.plway', {}, b);
        e.p = f.p;
        e.edge = true;
        e.up = this.kind === 'hold' ? 6.5 : 2.4;
        L.push(e);
      });
    if (this.kind === 'field' && !this.foe_known().sure) {
      const e = h('div.plway.plask', {}, '?');
      e.p = this.view.to.FC;
      e.up = 1;
      L.push(e);
    }
    fill(this.marks, L);
    this.view.seen = '';
  }
  way_words(f) {
    const hard = ['', 'easy', 'not hard', 'hard', 'very hard', 'almost impossible'][f.hard];
    return `${f.words}: ${f.known ? hard : 'nobody has looked closely'}${f.water ? ', water before it' : ''}${f.known && f.towers ? `, ${many(f.towers, 'tower')} beside it` : ''}${f.need?.night ? ', only at night' : ''}`;
  }
  choose_way(id) {
    const now = this.plan.front;
    if (now[0] === id) return;
    const n = Math.max(this.kind === 'hold' ? 3 : 2, 1);
    this.front_by_hand = true;
    this.set(plan_fix(this.c, { ...this.plan, front: [id, ...now.filter((x) => x !== id)].slice(0, n) }, this.units));
    this.lay(0.8);
  }
  token(k, n, z) {
    const b = btn('', 'none', { cls: 'pltok', n: `plan-men-${z}-${k}`, tip: `${kind_name(k)}. Drag them somewhere else` }, () => {
      if (this.dropped) return void (this.dropped = false);
      this.pop_zone(z);
    });
    b.append(kind_pic(k, 18), n === '' ? '' : h('b', {}, n));
    this.draggable(b, k, z);
    return b;
  }

  // ---- moving men
  move(k, z, n, from = '') {
    if (k === 'hero') return this.set({ ...this.plan, hero: z });
    const put = this.plan.put.map((q) => ({ ...q })),
      here = put.filter((q) => q.k === k && q.z === z).reduce((a, q) => a + q.n, 0),
      others = put.filter((q) => q.k === k && q.z !== z && (!from || q.z === from));
    let more = clamp(n, 0, here + others.reduce((a, q) => a + q.n, 0)) - here;
    if (more > 0) {
      const all = others.reduce((a, q) => a + q.n, 0),
        want = more;
      for (const q of others) {
        const t = Math.min(q.n, more, Math.ceil((q.n * want) / all));
        q.n -= t;
        more -= t;
      }
      const at = put.find((q) => q.k === k && q.z === z);
      if (at) at.n += want - more;
      else put.push({ z, k, n: want - more, form: others[0]?.form || '' });
    } else if (more < 0) {
      // fewer here: the rest goes to the reserve, or from there to the front
      const rest =
        z === 'RS' ? put.find((q) => q.k === k && q.z !== z)?.z || { field: 'FC', land: 'FC', storm: 'S1', hold: 'YD', sea: 'LN' }[this.kind] : 'RS';
      let left = -more;
      for (const q of put)
        if (q.k === k && q.z === z) {
          const t = Math.min(q.n, left);
          q.n -= t;
          left -= t;
        }
      const at = put.find((q) => q.k === k && q.z === rest);
      if (at) at.n += -more - left;
      else put.push({ z: rest, k, n: -more - left, form: '' });
    }
    this.set({ ...this.plan, put: put.filter((q) => q.n > 0) });
  }
  form(z, f) {
    this.set({ ...this.plan, put: this.plan.put.map((q) => (q.z === z ? { ...q, form: f } : q)) });
  }
  // how many of a kind go at all
  many_go(k, n) {
    const P = this.P,
      L = P.go.map((g) => ({ key: g.key, army: g.army, units: { ...g.units } })),
      fixed = L.filter((g) => g.army).reduce((a, g) => a + (g.units[k] || 0), 0);
    let need = Math.max(0, n - fixed);
    for (const f of P.free) {
      if (f.army) continue;
      const x = L.find((g) => g.key === f.key),
        t = Math.min(need, f.units[k] || 0);
      need -= t;
      if (x) x.units[k] = t;
      else if (t > 0) L.push({ key: f.key, units: { [k]: t } });
    }
    const out = L.filter((g) => g.army || sum(g.units)).map((g) => (g.army ? { key: g.key } : { key: g.key, units: g.units }));
    if (!out.length) return this.ui.say('Somebody has to go.', true);
    this.armies = out;
    this.touched ||= false;
    this.again();
  }

  // ---- small boards beside a card or a zone
  shut_pop() {
    this.pop?.remove();
    this.pop = null;
    this.pop_z = '';
    this.view.seen = '';
  }
  slider(max, now, name, act, min = 0) {
    const out = h('b.plval', {}, now),
      r = h('input', {
        ...{ type: 'range', min, max, value: now, step: 1, 'data-n': name, style: `--v:${(100 * (now - min)) / Math.max(1, max - min)}%` },
        oninput: () => {
          out.textContent = r.value;
          r.style.setProperty('--v', (100 * (r.value - min)) / Math.max(1, max - min) + '%');
        },
        onchange: () => {
          r.blur();
          act(+r.value);
        },
      });
    r.value = now;
    return h('div.row.plslide', {}, r, out);
  }
  pop_open(e, z = '') {
    this.shut_pop();
    if (this.open) this.show(this.open);
    e.append(btn('', 'none', { ic: 'cross', icSize: 13, cls: 'plx', n: 'plan-pop-close', tip: 'Close' }, () => this.shut_pop()));
    this.pop = e;
    this.pop_z = z;
    this.box.append(e);
    this.view.seen = '';
  }
  pop_at() {
    const e = this.pop,
      at = this.view.at[this.pop_z];
    if (!e || !at) return;
    const q = this.view.dot(at),
      w = e.offsetWidth,
      H = e.offsetHeight,
      x = q.x + 70 + w > innerWidth - 310 ? q.x - w - 70 : q.x + 70;
    e.style.left = clamp(x, 296, Math.max(296, innerWidth - w - 310)) + 'px';
    e.style.top = clamp(q.y - H / 2, 64, Math.max(64, innerHeight - H - 190)) + 'px';
  }
  pop_kind(k) {
    const n = this.units[k] || 0,
      of = this.have()[k] || n,
      stuck = this.P ? this.P.go.filter((g) => g.army).reduce((a, g) => a + (g.units[k] || 0), 0) : n,
      at = (z) => this.plan.put.filter((q) => q.k === k && q.z === z).reduce((a, q) => a + q.n, 0),
      R = row_of(k) || {},
      e = h(
        'div.sheet.plpop',
        { 'data-n': 'plan-pop' },
        h('div.row', {}, real_pic(this.ui, k, 24), h('h3.grow', {}, kind_name(k))),
        R.role
          ? h(
              'div.it',
              {},
              `${{ line: 'Holds ground.', shot: 'Shoots far, weak up close.', assault: 'Breaks men up close.', shock: 'Charges.', hunter: 'Stops riders.', pierce: 'Goes through armor.', raider: 'Fast, goes around.', scout: 'Sees far.', engineer: 'Digs and builds.', gun: 'Breaks walls.', siege: 'Breaks walls.' }[R.role] || ''}`,
            )
          : null,
        this.mode === 'op' && of > stuck
          ? [
              h('div.lab', {}, `How many go, of ${of}`),
              this.slider(of, n, 'plan-many', (v) => (this.many_go(k, v), this.units[k] && this.pop_kind(k)), stuck),
            ]
          : null,
        n ? h('div.lab', {}, 'Where they stand') : null,
        n
          ? h(
              'div.plplaces',
              {},
              Object.keys(this.view.at)
                .map((z) =>
                  btn('', 'parch', { cls: 'sm', n: `plan-put-${z}`, picked: at(z) > 0, tip: 'All of them here' }, () => {
                    this.move(k, z, n);
                    this.pop_kind(k);
                  }),
                )
                .map(
                  (b, i) => (
                    b.append(
                      h('span.grow', {}, zone_name(Object.keys(this.view.at)[i])),
                      at(Object.keys(this.view.at)[i]) ? h('b', {}, at(Object.keys(this.view.at)[i])) : '',
                    ),
                    b
                  ),
                ),
            )
          : null,
      );
    this.pop_open(e);
    e.style.left = '296px';
    e.style.top = '64px';
  }
  pop_zone(z) {
    const rows = {},
      all = (k) => this.units[k] || 0;
    let form = '';
    for (const q of this.plan.put)
      if (q.z === z) {
        rows[q.k] = (rows[q.k] || 0) + q.n;
        form ||= q.form || '';
      }
    const again = () => this.pop_zone(z),
      kinds = Object.keys(rows).filter((k) => rows[k] > 0),
      add = Object.keys(this.units).filter((k) => all(k) > 0 && !rows[k] && (role_of(k) || ship_row(k))),
      F = this.kind === 'sea' ? SEA_FORMS : FORMS,
      e = h(
        'div.sheet.plpop',
        { 'data-n': 'plan-pop' },
        h('h3', {}, zone_name(z)),
        kinds.length ? null : h('div.it', {}, 'Nobody stands here.'),
        kinds.map((k) =>
          h(
            'div.plkind',
            {},
            h(
              'div.row',
              {},
              real_pic(this.ui, k, 20),
              h('span.grow', {}, kind_name(k)),
              btn('Half', 'parch', { cls: 'sm', n: `plan-half-${k}` }, () => (this.move(k, z, Math.ceil(all(k) / 2)), again())),
              btn('All', 'parch', { cls: 'sm', n: `plan-all-${k}` }, () => (this.move(k, z, all(k)), again())),
            ),
            this.slider(all(k), rows[k], `plan-n-${k}`, (v) => (this.move(k, z, v), again())),
          ),
        ),
        add.length
          ? h(
              'div.row.pladd',
              {},
              h('span', {}, 'Bring here:'),
              add.map((k) => {
                const b = btn('', 'parch', { cls: 'sm', n: `plan-add-${k}`, tip: kind_name(k) }, () => (this.move(k, z, all(k)), again()));
                b.append(kind_pic(k, 18));
                return b;
              }),
            )
          : null,
        kinds.length && this.kind !== 'hold'
          ? [
              h('div.lab', {}, 'Shape'),
              h(
                'div.plseg',
                {},
                Object.keys(F).map((f) =>
                  btn(
                    F[f].name || F[f],
                    'parch',
                    { cls: 'sm', ic: FORM_IC[f], icSize: 15, n: 'plan-form-' + (f || 'usual'), picked: form === f },
                    () => (this.form(z, f), again()),
                  ),
                ),
              ),
            ]
          : null,
        kinds.length && z !== 'RS'
          ? btn('Take back to the reserve', 'parch', { cls: 'sm', ic: 'back', icSize: 16, n: 'plan-back-' + z }, () => {
              for (const k of kinds) this.move(k, z, 0);
              this.shut_pop();
            })
          : null,
      );
    this.pop_open(e, z);
    this.pop_at();
  }

  // ---- dragging
  carry(e, label, drop, over) {
    e.addEventListener('pointerdown', (d) => {
      if (d.button) return;
      const x0 = d.clientX,
        y0 = d.clientY;
      let ghost = null;
      const move = (m) => {
          if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
          if (!ghost) {
            ghost = h('div.plghost', {}, label.cloneNode ? label.cloneNode(true) : label);
            document.body.append(ghost);
            this.drag = true;
            this.box.classList.add('dragging');
          }
          ghost.style.transform = `translate(${m.clientX + 6}px,${m.clientY + 4}px)`;
          over?.({ x: m.clientX, y: m.clientY }, document.elementFromPoint(m.clientX, m.clientY));
        },
        end = (u) => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', end);
          removeEventListener('pointercancel', end);
          this.box.classList.remove('dragging');
          this.drag = false;
          if (!ghost) return;
          ghost.remove();
          this.dropped = true; // the click that comes after it is no click
          setTimeout(() => (this.dropped = false), 60);
          if (u.type === 'pointerup' && this.live) drop(document.elementFromPoint(u.clientX, u.clientY), { x: u.clientX, y: u.clientY });
        };
      addEventListener('pointermove', move);
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    });
  }
  // the zone under the pointer: its chip, or the ground of it
  zone_under(at, s) {
    const chip = at?.closest?.('.plchip')?.dataset.z;
    if (chip) return chip;
    if (at?.closest?.('.sheet,.board,.pllow')) return '';
    const r = this.ui.canvas.getBoundingClientRect();
    return this.view.zone_at({ x: s.x - r.left, y: s.y - r.top });
  }
  draggable(b, k, from) {
    const pic = h('span.plgh', {}, kind_pic(k, 24));
    this.carry(
      b,
      pic,
      (at, s) => {
        const z = this.zone_under(at, s);
        this.hot = '';
        this.view.seen = '';
        if (!z || z === from) return;
        const here = this.plan.put.filter((q) => q.k === k && q.z === z).reduce((a, q) => a + q.n, 0),
          n = from ? here + this.plan.put.filter((q) => q.k === k && q.z === from).reduce((a, q) => a + q.n, 0) : this.units[k] || 0;
        if (k !== 'hero' && !n) return this.ui.say('None are going. Click the card to choose how many.', true);
        this.move(k, z, n, from);
        if (k !== 'hero') this.pop_zone(z); // and there one can say: only half of them
      },
      (s, at) => {
        const z = this.zone_under(at, s);
        if (z === this.hot) return;
        this.hot = z;
        this.view.seen = '';
      },
    );
  }

  // ---- the end
  shut() {
    this.ui.closeMenu();
  }
  back() {
    if (this.pop) this.shut_pop();
    else if (this.open) this.show(this.open);
    else return false;
    return true;
  }
  close() {
    this.live = false;
    this.root.classList.remove('planning');
    this.k.show_hour = undefined;
    this.view.close(!this.gone);
    this.known.clear();
  }
}
add_page('plan', { title: '', make: (ui, box, arg) => new Table(ui, box, arg) });

const CSS = `
#ui.planning > :not(.veil):not(.note):not(#tt) { visibility:hidden; } #ui.planning > :not(.veil):not(.note) * { pointer-events:none; }
#ui.play .planveil > .board.pgframe { margin:0; width:auto; height:auto; padding:0; } #ui .planveil { background:none; display:block; pointer-events:none; } .planveil > .board.pgframe { position:absolute; inset:0; width:auto; height:auto; max-width:none; max-height:none; padding:0; border:0; background:none; box-shadow:none; display:block; pointer-events:none; } .planveil > .board::before, .planveil > .board::after { display:none; } .planveil .pghead { display:none; } .planveil .pgbody { position:absolute; inset:0; padding:0; margin:0; overflow:hidden; }
.plsvg { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; } .plmarks { position:absolute; inset:0; pointer-events:none; }
.plhead,.plleft,.plright,.plgo,.pllow .k,.plboard,.plpop { pointer-events:auto; }
.planveil:not(.plfull) :is(.plcards, .plhint, .plhow, [data-n^="plan-front-"], [data-n^="plan-zone-"], [data-n^="plan-men-"]:not([data-n="plan-men"]), [data-n="plan-helps"]) { display:none !important; }
.planveil .plhead { position:absolute; left:12px; right:12px; top:8px; height:44px; box-sizing:border-box; display:flex; align-items:center; gap:12px; padding:0 8px 0 16px; border-width:2px; z-index:3; } .plhead h2 { margin:0; font:400 25px/1 Luminari,Palatino,serif; color:var(--gold); } .plsub { font:16px/1 Palatino,serif; color:var(--cream2); }
.plleft,.plright { position:absolute; top:60px; box-sizing:border-box; display:flex; flex-direction:column; gap:6px; padding:13px 15px 14px; font:15.5px/1.22 Palatino,serif; overflow:auto; scrollbar-width:thin; } .plleft { left:12px; width:278px; max-height:calc(100vh - 72px); } .plright { right:12px; width:286px; max-height:calc(100vh - 236px); }
.plleft::before,.plright::before,.plboard::before,.plpop::before { filter:none; } .plleft h3,.plright h3,.plboard h3,.plpop h3 { margin:0; font:400 20px/1.1 Luminari,Palatino,serif; text-align:left; color:#3b1d08; }
.plcards { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; } .k.plcard { flex-direction:column; gap:0; padding:4px 0 5px; min-height:0; min-width:0; cursor:grab; touch-action:none; } .plcard b { font-size:18px; line-height:1.05; } .plcard small { font:600 14px/1.05 Palatino,serif; letter-spacing:-.35px; text-align:center; overflow-wrap:anywhere; } .plcard.zero { opacity:.6; } .plcard.famous { box-shadow:0 0 0 2px #d9a441,inset 0 1px 0 #fff6d8; }
.plhint { font:italic 14px/1.1 Palatino,serif; color:var(--ink2); } .plwho { display:flex; flex-direction:column; } .k.none.plrow { width:100%; padding:3px 4px; gap:8px; border-radius:5px; font-size:15.5px; text-align:left; } .plrow:hover { background:rgba(255,246,220,.6); } .pltick { flex:none; width:15px; height:15px; border:1.5px solid #7a5325; border-radius:3px; background:#f8ecce; } .pltick.on { background:#5f7d35; box-shadow:inset 0 0 0 2.5px #f8ecce; }
.plneeds { display:flex; flex-direction:column; gap:3px; } .plneed { display:flex; align-items:center; gap:7px; min-height:24px; line-height:1.15; } .plneed small { display:block; font-size:14px; color:var(--ink2); } .plneed.ok .ico { color:#4b6a1c; } .plneed.bad .ico { color:var(--red); } .plneed .k.sm { min-height:25px; padding:0 10px 2px; font-size:14.5px; } .plstay { font-size:14.5px; color:var(--ink2); } .plstay .bad { color:var(--red); font-weight:700; }
.plnum { display:flex; flex-direction:column; gap:4px; min-height:112px; } .plodds { display:flex; align-items:baseline; gap:9px; flex-wrap:wrap; } .plodds b { font:400 27px/1.05 Luminari,Palatino,serif; } .plodds.wait b { color:#5c4326; } .plodds i { font:italic 15px/1 Palatino,serif; color:#74573a; } .plodds.good b { color:#3d5a10; } .plodds.even b { color:#7a4a08; } .plodds.poor b { color:#8a2115; }
.plbar { position:relative; height:9px; border:1px solid #6b4a26; border-radius:5px; background:linear-gradient(90deg,#a63324,#cf9c49 50%,#5f7d35); } .plbar u { position:absolute; top:0; bottom:0; background:rgba(255,246,220,.5); } .plbar i { position:absolute; top:-4px; width:5px; height:17px; margin-left:-3px; border-radius:3px; background:#2f1a08; box-shadow:0 0 0 1.5px #fdf0cd; }
.plwhy > div { display:flex; gap:6px; } .plwhy b { width:11px; font-size:18px; line-height:1; } .plwhy .up { color:#3d5a10; } .plwhy .down { color:#8a2115; } .pltries { font:italic 14px/1.1 Palatino,serif; color:#74573a; }
.plfoe:first-child { border-top:0 !important; padding-top:0 !important; } .plfoe { display:flex; gap:7px; align-items:center; border-top:1px solid #a47d4a; padding-top:6px; } .plwarn { display:flex; align-items:center; gap:8px; padding:6px 8px; border-radius:6px; background:rgba(166,51,36,.13); border-left:3px solid #a63324; line-height:1.15; } .plwarn .k.sm { min-height:26px; padding:0 11px 2px; font-size:14.5px; } .plgood { padding:5px 8px; border-radius:6px; background:rgba(95,125,53,.18); border-left:3px solid #5f7d35; } .plrisk { display:flex; gap:7px; align-items:center; color:#6b3214; }
.pllow { position:absolute; left:296px; right:310px; bottom:10px; display:flex; flex-direction:column; gap:6px; } .pllow[hidden],.plright[hidden],.plgo[hidden] { display:none; } .pltop { gap:6px; } .pltop .k.sm { min-height:30px; padding:2px 10px 3px; font-size:15px; }
.plstrats { display:grid; grid-template-columns:1fr 1fr 1fr auto; gap:6px; } .k.oak.plstrat { position:relative; flex-direction:column; align-items:flex-start; justify-content:flex-start; gap:2px; padding:7px 11px 8px; min-height:74px; min-width:0; text-align:left; white-space:normal; box-shadow:0 4px 12px rgba(10,4,0,.5); } .plstrat b { font:400 18px/1.08 Luminari,Palatino,serif; color:var(--gold); padding-right:18px; } .plstrat small { font:14.5px/1.16 Palatino,serif; color:var(--cream); } .plstar { position:absolute; right:7px; top:5px; color:#ffd766; } .board.plraid { padding:12px 16px; border-width:2px; font:15.5px/1.25 Palatino,serif; color:var(--cream2); } .k.plmore { padding:4px 11px; grid-column:4; }
.plhelps { display:flex; flex-direction:column; gap:3px; border-top:1px solid #a47d4a; padding-top:5px; } .plhelps .lab { font-weight:700; } .plhelps .up { color:#3d5a10; } .plhelps .k.sm { min-height:25px; padding:0 10px 2px; font-size:14.5px; } .plstep small { display:block; font:italic 14px/1 Palatino,serif; color:#6b4518; }
.plgo { box-sizing:border-box; } .planveil .plgo { position:absolute; right:12px; bottom:10px; width:286px; padding:9px 11px 9px; border-width:2px; display:flex; flex-direction:column; gap:7px; } .planveil .plgo[hidden] { display:none; } .plhow { display:grid; grid-template-columns:repeat(3,1fr); gap:5px; } .plhow .k { padding:2px 4px 3px; font-size:15px; min-height:30px; } .k.plgob { width:100%; min-height:50px; font-size:22px; } .k.none.pltickb { align-self:center; padding:2px 6px; gap:7px; font:400 15.5px/1.1 Palatino,serif; color:var(--cream); } .pltickb::before { content:''; width:14px; height:14px; border:1.5px solid #e9bd68; border-radius:3px; } .pltickb.on::before { background:#8fb35a; box-shadow:inset 0 0 0 2px #2a1505; } .plnote { font:14.5px/1.15 Palatino,serif; color:var(--cream2); text-align:center; }

.plzone { stroke:rgba(255,232,170,.34); stroke-width:1.2; stroke-dasharray:4 6; } .plzone.full { stroke:rgba(255,232,170,.85); stroke-width:1.8; stroke-dasharray:none; } .plzone.hot { stroke:#fff3c4; stroke-width:3.5; stroke-dasharray:none; } .plship { fill:#5b3a1c; stroke:#ffe7b0; stroke-width:1.4; }
.plarrow path { fill:none; stroke-linecap:round; stroke-linejoin:round; } .plarrow .u { stroke:rgba(40,14,2,.6); stroke-width:9; } .plarrow .l { stroke:#f0b444; stroke-width:5; } .plarrow .t { fill:#f0b444; stroke:rgba(40,14,2,.7); stroke-width:1.5; } .plarrow.run .l,.plarrow.round .l { stroke:#e2572e; } .plarrow.run .t,.plarrow.round .t { fill:#e2572e; } .plarrow.shoot .l { stroke:#fdf0cd; stroke-width:3.5; stroke-dasharray:2 10; } .plarrow.shoot .u { stroke-width:6; opacity:.35; } .plarrow.shoot .t { fill:#fdf0cd; } .plarrow.wait .l { stroke:#cfe0ea; } .plarrow.try { opacity:.95; }
.plchip,.plway { position:absolute; left:0; top:0; width:0; height:0; } .plchipin { position:absolute; left:0; top:0; transform:translate(-50%,-50%); display:flex; flex-direction:column; align-items:center; gap:2px; pointer-events:auto; } .k.none.plzn { padding:2px 8px 3px; border-radius:9px; font:600 14px/1.1 Palatino,serif; color:#fbeecb; white-space:nowrap; background:rgba(30,14,3,.5); } .plchip.full .plzn { background:rgba(40,19,5,.86); } .plzn:hover { background:#7a4a1a !important; } .dragging .plzn { background:rgba(122,74,26,.95); }
.pltoks { display:flex; gap:3px; flex-wrap:wrap; justify-content:center; width:max-content; max-width:172px; } .k.none.pltok { gap:3px; padding:2px 6px 2px 4px; border-radius:8px; background:linear-gradient(#f6e6c0,#e2c896); color:#2f1a08; border:1px solid #6b4518; cursor:grab; touch-action:none; --hole:#f0dcb2; --shade:rgba(58,32,10,.5); } .pltok b { font:700 15px/1 Palatino,serif; } .pltok:hover { box-shadow:0 0 0 2px #ffdf94; }
.k.none.plflag { position:absolute; transform:translate(-50%,-100%); flex-direction:column; gap:2px; pointer-events:auto; } .plpole { display:grid; place-items:center; width:30px; height:30px; box-sizing:border-box; border-radius:50%; background:rgba(47,26,8,.88); border:2px solid #cdb487; color:#fff3d6; font:700 17px/1 Palatino,serif; } .plflag.main .plpole { background:#a8301c; border-color:#ffd9a8; width:36px; height:36px; font-size:20px; } .plflag.second .plpole { background:#b5762a; border-color:#ffe3b0; } .plflag:hover .plpole { box-shadow:0 0 0 3px #ffdf94; } .plhard { display:flex; gap:0; padding:1px 5px; border-radius:7px; background:rgba(40,19,5,.86); color:#f7e2ae; } .plhard b { font:700 16px/1 Palatino,serif; }
.plask { font:400 60px/1 Luminari,Palatino,serif; color:#e6dcc6; text-shadow:0 2px 6px #000; }
.plpop { position:absolute; z-index:4; width:282px; box-sizing:border-box; padding:13px 15px 14px; display:flex; flex-direction:column; gap:7px; font:15.5px/1.2 Palatino,serif; } .k.none.plx { position:absolute; right:8px; top:8px; padding:6px; } .plpop .lab { font-weight:700; } .plpop .k.sm,.plboard .k.sm { min-height:27px; padding:1px 9px 2px; font-size:14.5px; gap:4px; } .plslide { gap:9px; } .plslide input { flex:1; min-width:0; width:auto; } .plval { width:32px; text-align:right; font-size:17px; } .plplaces { display:grid; grid-template-columns:1fr 1fr; gap:4px; } .plplaces .k { justify-content:flex-start; text-align:left; white-space:normal; line-height:1.05; } .plseg { display:flex; flex-wrap:wrap; gap:4px; } .plkind { display:flex; flex-direction:column; gap:1px; } .pladd { gap:4px; flex-wrap:wrap; }
.plover { position:absolute; left:296px; right:310px; bottom:142px; pointer-events:none; z-index:4; } .plboard { position:relative; box-sizing:border-box; padding:14px 18px 15px; display:flex; flex-direction:column; gap:8px; font:15.5px/1.2 Palatino,serif; max-height:calc(100vh - 220px); overflow:auto; scrollbar-width:thin; } .plall { display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:6px; } .plall .plstrat { min-height:64px; } .plall .plstrat:disabled { opacity:.72; }
.plturns { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; } .plturn { display:flex; flex-direction:column; gap:4px; min-height:104px; padding:6px 7px; border-radius:7px; background:rgba(120,74,26,.16); } .plturn > b { font-size:16px; } .plturn > small { font-size:14px; line-height:1.05; color:var(--ink2); } .plstep { display:flex; align-items:center; gap:3px; padding:4px 3px; border-radius:7px; background:linear-gradient(#f6e6c0,#e2c896); border:1px solid #8d673a; font-size:14.5px; line-height:1.05; text-align:center; cursor:grab; touch-action:none; } .plstep .k.none { padding:4px; } .plstep .k.none:disabled { opacity:.25; } .plsave small { display:block; font-size:14px; color:var(--ink2); }
.plghost { position:fixed; left:0; top:0; z-index:99; pointer-events:none; padding:5px 9px; border-radius:9px; background:linear-gradient(#f6e6c0,#e2c896); border:1.5px solid #6b4518; color:#2f1a08; font:600 15px/1.1 Palatino,serif; box-shadow:0 5px 14px rgba(0,0,0,.5); }
@media (max-height:760px) { .plleft { font-size:15px; gap:4px; padding:10px 13px; } .k.oak.plstrat { min-height:66px; padding:5px 9px 6px; } .plover { bottom:132px; } }
`;
if (typeof document !== 'undefined') document.head.append(h('style', {}, CSS));
