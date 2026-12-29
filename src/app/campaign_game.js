// The Long Campaign as the screens see it. Every call into src/sim/campaign.js sits in this file. No page in here: tests drive it too.
import { n_many } from '../sim/leaf.js';
import { STEP } from './game.js';
import { saveSettings } from './session.js';
import { Before } from './before.js';
import { listen, land_news } from '../audio/hear.js';
import { Defs } from '../ui/opt.js';
import { dropped, catch_seat } from '../ui/play/stop.js';
import { noticed } from '../sim/steward.js';
import { PROJECT } from '../sim/projects.js';
import { by_hand, before_hand } from '../sim/council.js';
import { joined, linked } from '../sim/realm.js';
import { fits, lasts } from '../sim/explain.js';
import { send } from '../ui/send.js';
import { before } from '../sim/watch.js';
import { stops, page_of } from '../ui/play/pages.js';
import { is_told } from '../ui/play/stop.js';
import { Feed } from '../ui/play/feed.js';
import { now_list } from '../sim/decide.js';
import { year_of } from '../sim/eras.js';
import { seat, seat_id } from '../sim/seat.js';
import { age_moment } from '../ui/play/age_moment.js';
export const GOODS = ['food', 'wood', 'stone', 'iron', 'gold'],
  SEASONS = ['spring', 'summer', 'autumn', 'winter'],
  ME = 'you';
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  num = (v, d = 0) => (typeof v === 'number' ? v : d);
export const total = (u) => Object.values(u || {}).reduce((a, b) => a + b, 0);
export const seasonOf = (c) => (typeof c.season === 'number' ? c.season : Math.max(0, SEASONS.indexOf(c.season)));
export const age_of = (c, o = ME) => num(o === ME ? c.age : c.age_of?.(o), 1);
const BIG = new Set(['wonder_done', 'taken', 'lost', 'fell', 'won', 'fight', 'league', 'peace', 'war', 'season']),
  TUNE = { wedding: 'wedding', birth: 'birth', death: 'funeral', feast: 'feast_start', harvest: 'harvest_home' };

export class CampaignGame {
  constructor(game, session) {
    this.g = game;
    this.s = session;
    this.c = session.camp;
    this.before = new Before(this);
    this.army = 0;
    this.sel = new Set();
    this.keys = {};
    this.acc = 0;
    this.saveT = 0;
    this.view = 'city';
    this.fight = null;
    this.led = 0;
    this.slow = false;
    this.photo = false;
    this.lineP = null;
    this.did = {};
    this.hourKey = '';
    this.moodT = 0;
    this.shown = this.c.over === 'won' && this.c.play_on ? 'won' : 0; // who chose to play on has seen the last page: it does not open again with every load, over the questions that wait
    this.bad = null;
    this.snap = null;
    this.due = null;
    this.skip = null;
    this.rush = null; // the battle that runs on to its first shot
    this.told = new Map();
    this.c.in_parts = true;
    if (game.stage) game.stage.toll = () => game.sound.play('alarm', 0.32);
  }
  get land() {
    return this.c.land;
  }
  home() {
    return seat(this.c) || null;
  }
  mine() {
    return [...this.c.places.values()].filter((p) => p.owner === ME);
  }
  armies() {
    return [...this.c.armies.values()].filter((a) => a.owner === ME);
  }
  armyNow() {
    const a = this.c.armies.get(this.army);
    if (!a || a.owner !== ME) {
      this.army = 0;
      return null;
    }
    return a;
  }
  // the place whose people and stores are on show: the held one you look at, else home
  here() {
    const f = this.focus();
    let best = null,
      d = 70;
    for (const p of this.mine()) {
      const e = far(p.p, f);
      if (e < d) {
        d = e;
        best = p;
      }
    }
    return best ?? this.home();
  }
  focus() {
    const f = this.g.stage.cam.focus;
    return { x: num(f?.x), y: num(f?.y) };
  }

  enter() {
    const g = this.g,
      st = g.stage,
      h = this.home().p,
      k = this.s.cam;
    g.state = 'land';
    g.battle = null;
    g.army = null;
    g.world = this.land;
    g.paused = false;
    g.speed = 1;
    g.auto = g.auto;
    if (this.land) {
      st.show_campaign ? st.show_campaign(this.c) : st.show_world(this.land);
    }
    const v = k ?? [h.x, h.y + 5, 60, 0];
    st.cam.set?.(...v);
    st.cam.jump({ x: v[0], y: v[1] }, v[2]);
    this.hourKey = '';
    this.sky(true);
    this.age = 0;
    this.tempo_ = num(this.c.play?.beat?.tempo, 1);
    g.ui.screen('land');
    this.feed = globalThis.document && g.ui.full && g.ui.hud?.right ? new Feed(g.ui.hud) : null;
    this.years();
  }
  // your age has changed: the light and the skin of the buttons follow
  years() {
    const n = age_of(this.c),
      was = this.age;
    if (n === was) return;
    this.age = n;
    this.g.stage.set_age?.(n, was ? 4 : 0);
    if (this.c.full && was && n === was + 1 && this.c.t - (this.c.you.tech.at ?? -99) < 5 && !this.fight) age_moment(this.g.ui, n);
    if (this.c.full && this.g.ui.root?.dataset) this.g.ui.root.dataset.age = n;
  }
  // the player's clock counts real time, so the rules must know how fast the game runs. An order, so that it is in the save; Skip counts as 4
  tempo() {
    if (!this.c.full) return;
    const to = this.skip || this.rush ? 4 : clamp(this.g.speed, 1, 4);
    if (to === this.tempo_) return;
    this.tempo_ = to;
    this.c.do({ do: 'tempo', to });
  }
  // after each step of the full game: is this a moment for which the clock stops by itself? m = how much news there was before it. What counts is said in ui/play (on_stop)
  stop_after(m) {
    if (!this.c.full) return false;
    const b = this.fight?.battle,
      u = this.g.ui,
      hands = !!(u.hud?.tab || u.hud?.open_ || u.hud?.feed?.open || u.orders?.aim || u.hands?.tool || u.hands?.busy?.()),
      s = stops.after(this.c, m, { how: this.g.settings?.halt, looking: !!b && b.you >= 0, reading: !!u.hud?.hit, hands, eye: this.focus() });
    if (!s) return false;
    if (s.slow && s.id === 'leave' && this.g.speed > 1) this.g.setSpeed(1); // a great fight never begins faster
    if (s.id === 'leave') return void this.c.do(s.cmd); // a fight nobody wants to be asked about: the general has it
    if (this.skip) this.endSkip('', null, true);
    this.acc = 0;
    if (s.id === 'fight' && page_of('plan'))
      this.g.ui.page('plan', 'f' + s.fight); // the planning screen is this stop, never a second card
    else {
      if ((s.id === 'seat' || s.id === 'castle') && s.p) this.fly(s.p, 46); // the place that fell is what you look at behind its card
      this.g.ui.openStop(s);
    }
    return true;
  }
  ask(cmd) {
    try {
      return this.c.preview?.(cmd) ?? { ok: true, why: '', cost: {} };
    } catch {
      return { ok: false, why: '', cost: {} };
    }
  }
  // an order that no hand gave (a letter was seen, a plan is drawn): nothing is said, but a save that is being written is ended first, or it would hold two moments
  note(cmd) {
    this.before.finish();
    return this.c.do(cmd);
  }
  act(cmd, quiet) {
    this.before.finish();
    const know = noticed(this.c, cmd),
      sold = before_hand(this.c, cmd);
    const r = this.c.do(cmd);
    if (r.ok) {
      know();
      sold();
      by_hand(this.c, cmd);
      this.g.ui.hud?.stew?.act(cmd, true);
    }
    if (r.ok) this.did[cmd.do] = (this.did[cmd.do] || 0) + 1;
    else if (!quiet && r.why) {
      this.g.ui.say(r.why, true);
      this.g.sound.play('no', 0.4);
    }
    if (r.ok && r.why) this.g.ui.say(r.why);
    this.g.ui.refresh();
    return r;
  }

  // ----- building -----
  prices() {
    return Defs.CITY.price;
  }
  // whose ground this is: a camp of yours has a circle of its own, whoever holds the land around it; a village of yours reaches a little over its border; else the place the land belongs to.
  // cmd = what shall stand there: what a camp cannot have goes to the city whose land it is.
  placeAt(p, cmd = null) {
    const z = this.land.place_at?.(p),
      R = Defs.REALM,
      own = z && z.owner === ME && z.kind !== 'site' ? z : null,
      near_ = (kind, d) => {
        let a = null;
        for (const q of this.mine())
          if (q.kind === kind) {
            const e = far(q.p, p);
            if (e <= d) {
              d = e;
              a = q;
            }
          }
        return a;
      };
    const s = near_('site', R.site.reach);
    if (s) {
      const free = !cmd || cmd.do === 'house' ? !cmd || fits(this.c, s, cmd.kind) : cmd.do !== 'keep' && !!this.land.keep(s.id);
      if (!own || (free && far(own.p, p) > far(s.p, p))) return s.id;
    }
    if (own) return own.id;
    const v = near_('village', 20);
    if (v) return v.id;
    let best = null,
      d = 1e9;
    for (const q of this.mine())
      if (q.kind !== 'village' && q.kind !== 'site') {
        const e = far(q.p, p);
        if (e < d) {
          d = e;
          best = q;
        }
      }
    return best?.id ?? seat_id(this.c);
  }
  wrap(cmd) {
    let p = cmd.p ?? cmd.to ?? cmd.a;
    if (cmd.do === 'house' && cmd.kind && PROJECT[cmd.kind])
      return { do: 'project', what: 'start', place: this.great_place(cmd.kind, p, cmd), p, angle: cmd.angle || 0 }; // the huge project is begun, not bought
    const id = cmd.ids?.[0] ?? cmd.id;
    if (!p && id) {
      const q = this.land.pieces.get(id);
      if (q?.place) return { do: 'build', place: q.place, cmd };
      p = q?.p;
    }
    return { do: 'build', place: p ? this.placeAt(p, cmd) : this.here().id, cmd };
  }
  // the ground of the huge project: the city under your hand if it may stand there, else the one you chose
  great_place(kind, p, cmd) {
    const at = this.placeAt(p, cmd);
    return this.ask({ do: 'project', what: 'start' }).places?.includes(at) ? at : this.g.ui.hud?.opt?.great?.place || at;
  }
  preview(cmd) {
    const w = this.wrap(cmd),
      r = this.ask(w);
    return w.do === 'project' && r.ok ? { ...r, cost: PROJECT[cmd.kind].whole } : r; // the whole price stands at the hand, though carts bring it bit by bit
  }
  order(cmd, quiet) {
    const w = this.wrap(cmd),
      r = this.act(w, quiet);
    if (r.ok) {
      if (cmd.do === 'house') this.did['b_' + cmd.kind] = (this.did['b_' + cmd.kind] || 0) + 1;
      this.did['b_' + cmd.do] = 1;
      this.lastPlace = w.place;
      if (w.do === 'project') {
        const hud = this.g.ui.hud;
        hud?.choose?.('');
        if (hud?.open_) hud.toggleDrawer(hud.open_.name); // there is only one of it: out of the way
      }
      this.g.stage.update_world();
      this.g.ui.made(cmd, r);
      this.g.dryBridge(cmd);
    }
    return r;
  }
  can(k) {
    return !!this.c['can_' + k]?.(this.lastPlace ?? seat_id(this.c));
  }
  back(k) {
    if (this.can(k) && this.act({ do: k, place: this.lastPlace ?? seat_id(this.c) }, true).ok) {
      this.g.stage.update_world();
      this.g.sound.play('undo', 0.5);
      this.g.ui.refresh();
    }
  }

  // ----- armies on the land -----
  pick(id, fly) {
    this.army = id || 0;
    this.g.stage.select?.(0);
    const a = this.armyNow();
    if (a && fly) this.fly(a.p, 40);
    this.g.ui.hud?.showArmy?.();
    if (a) this.g.sound.play('news', 0.35, 1.5);
  }
  nextArmy() {
    const L = this.armies();
    if (!L.length) {
      this.g.ui.say('You have no army out. Send one from Soldiers.');
      return;
    }
    const i = L.findIndex((a) => a.id === this.army);
    this.pick(L[(i + 1) % L.length].id, true);
  }
  // a right click: enemy place, army, own place, or bare ground
  send(p, hit = {}, then) {
    const a = this.armyNow();
    return a ? send(this, a, p, hit, then) : undefined;
  } // to a place that is not yours = go and take it (ui/send.js)
  targets(a) {
    return [...this.c.places.values()]
      .filter((q) => q.owner !== ME && (far(q.p, a.p) < (q.r || 14) + 22 || (!!q.owner && before(this.c, q, a.p))))
      .sort((x, y) => this.worth(x, a) - this.worth(y, a));
  }
  worth(q, a) {
    return far(q.p, a.p) + (a.order?.place === q.id ? -40 : 0) + (q.kind === 'site' || !total(q.garrison) ? 30 : 0);
  } // whom your orders are about: where they were sent, then who holds a place, empty ones last
  fly(p, d, now) {
    if (!p) return;
    const u = this.g.ui;
    u.closeBig?.();
    u.hud?.jumps?.leave(p);
    this.g.stage.cam.jump({ x: p.x, y: p.y }, d, now);
  }

  // ----- a fight -----
  // the running fight you look at; side = yours, or -1 when others fight
  near() {
    if (!this.c.fights.length) return null;
    const f = this.focus(),
      d = num(this.g.stage.cam.dist, 40);
    let best = null,
      m = (this.fight ? 52 : 40) + d * 0.45;
    for (const x of this.c.fights)
      if (x.battle) {
        const e = far(x.p, f);
        if (e < m) {
          m = e;
          best = x;
        }
      }
    return best;
  }
  local(p) {
    const o = this.fight.off ?? this.fight.battle.off;
    return { x: p.x - o.x, y: p.y - o.y };
  }
  world(p) {
    const o = this.fight.off ?? this.fight.battle.off;
    return { x: p.x + o.x, y: p.y + o.y };
  }
  groups() {
    const b = this.fight?.battle;
    return b && b.you >= 0
      ? b.groups.filter((g) => g && (g.side ?? g.team) === b.you && g.alive > 0 && g.kind !== 'lord' && g.kind !== 'mason' && !g.quit)
      : [];
  }
  able() {
    return this.groups().filter((g) => g.state !== 'rout');
  }
  // what this fight is: you hold the walls, you storm them, or it is in the open
  sort() {
    const b = this.fight?.battle;
    return !b ? '' : b.home ? (b.you === 0 ? 'walls' : 'storm') : 'open';
  }
  walled() {
    const f = this.fight;
    if (!f?.place) return false;
    if (this.wallKey !== f.id) {
      this.wallKey = f.id;
      this.wallIs = [...this.land.pieces.values()].some((q) => q.place === f.place && !q.dead && ['wall', 'gate', 'tower'].includes(q.kind));
    }
    return this.wallIs;
  }
  has(kind) {
    const b = this.fight?.battle;
    return !!b && b.engines.some((e) => e.kind === kind && e.state !== 'dead' && !e.spent && (b.groups[e.group]?.side ?? 1) === b.you);
  }
  toggle(ids, add) {
    if (!add) this.sel.clear();
    for (const i of ids) add && this.sel.has(i) && ids.length === 1 ? this.sel.delete(i) : this.sel.add(i);
    if (this.g.ui.hud?.gb) this.g.ui.hud.gb.selWas = ''; // chosen anew: the eye goes to them (fight_hud.js follow)
    this.g.ui.hud?.showGroups?.();
  }
  tell(cmd) {
    const b = this.fight?.battle,
      L = this.able()
        .map((g) => g.id)
        .filter((i) => this.sel.has(i));
    if (!b) return { ok: false, why: '' };
    if (!L.length) {
      this.g.ui.say('Choose some of your men first.');
      return { ok: false, why: '' };
    }
    this.lastOrder = cmd;
    const r = b.order({ groups: L, ...cmd }) ?? { ok: true };
    if (!r.ok) {
      if (r.why) this.g.ui.say(r.why, true);
    } else {
      if (r.why) this.g.ui.say(r.why);
      this.did.order = (this.did.order || 0) + 1;
      this.g.sound.play(cmd.do === 'charge' ? 'shout' : 'hoof', 0.4, 1 + Math.random() * 0.1);
      if (cmd.p) this.g.ui.ping?.(this.world(cmd.p), cmd.do !== 'go');
    }
    return r;
  }
  leave() {
    const b = this.fight?.battle;
    if (!b || b.you < 0) return;
    const r = b.leave(b.you);
    if (r && !r.ok) this.g.ui.say(r.why, true);
    else this.did.leave = 1;
  }
  // both sides in one picture, yours at the bottom; everybody is chosen, so the first order needs one click
  meet() {
    const b = this.fight.battle,
      mid = (s) => {
        let x = 0,
          y = 0,
          n = 0;
        for (const g of b.groups)
          if ((g.side ?? g.team) === s && g.alive > 0) {
            x += g.p.x * g.alive;
            y += g.p.y * g.alive;
            n += g.alive;
          }
        return n ? { x: x / n, y: y / n } : { x: 0, y: 0 };
      },
      u = mid(b.you),
      t = mid(1 - b.you),
      d = far(u, t),
      k = this.g.stage.cam;
    if (this.sort() !== 'walls') for (const g of this.able()) this.sel.add(g.id);
    if ((b.t || 0) > 4 || d < 1 || this.g.settings.fightcam === false) return;
    if (k.glide) {
      if (!this.g.ui.orders?.busy?.() && !this.g.ui.menu && !this.g.ui.big) this.g.stage.fv.meet(b, this.sort() === 'walls');
      return;
    }
    const a = this.sort() === 'walls' ? 0.8 : 0.74;
    this.fly(this.world({ x: u.x * a + t.x * (1 - a), y: u.y * a + t.y * (1 - a) }), clamp(30 + d * 0.9, 42, 76));
    if (k.to) {
      const w = Math.atan2(u.x - t.x, u.y - t.y) - k.to.yaw;
      k.to.yaw += Math.atan2(Math.sin(w), Math.cos(w));
    }
  }
  // what happens to people with names is told while it happens
  words(f, e) {
    const b = f.battle,
      o = f.off ?? b.off,
      at = (p) => ({ x: p.x + o.x, y: p.y + o.y });
    const u = this.g.ui,
      n = e.name || (e.id && this.c.heroes.get(e.id)?.name);
    if (e.e === 'hero' && n && e.side === b.you)
      u.happen('hero' + e.id, e.state === 'dead' ? `${n} has fallen.` : `${n} is badly hurt and is carried off.`, at(e.p), true);
    else if (e.e === 'help')
      u.happen('help' + e.side, e.side === b.you ? `Help has come: ${n_many(e.n, 'man', 'men')}.` : `${e.n} more of them arrive.`, e.p && at(e.p), e.side !== b.you);
    else if (e.e === 'yield') u.happen('yield', 'They have had enough and open the doors.', at(e.p));
    else if (e.e === 'retreat' && e.side !== b.you) u.happen('retreat', 'They give up and run.', null);
  }
  // the number on a card is the number on the shield over the men; 0 = no number
  num(id, i) {
    const k = Object.keys(this.keys).find((q) => this.keys[q].includes(id));
    return k ? +k : i < 9 ? i + 1 : 0;
  }
  numbers() {
    const b = this.fight?.battle,
      o = {};
    if (!b || b.you < 0) return o;
    const L = this.groups();
    L.forEach((g, i) => (o[this.num(g.id, i)] ||= []).push(g.id));
    for (const g of b.groups) if ((g.side ?? g.team) === b.you && !L.includes(g)) (o[0] ||= []).push(g.id);
    return o;
  }
  store(k) {
    this.keys[k] = [...this.sel];
    this.g.ui.say(`These are now number ${k}.`);
  }
  recall(k) {
    const L = this.groups(),
      saved = this.keys[k]?.filter((i) => L.some((g) => g.id === i));
    const ids = saved?.length ? saved : L[k - 1] ? [L[k - 1].id] : [];
    if (!ids.length) return;
    const same = ids.length === this.sel.size && ids.every((i) => this.sel.has(i));
    this.toggle(ids);
    if (same) {
      const p = L.find((g) => g.id === ids[0]).p;
      this.fly(this.world(p), 30);
    }
  }

  // slow motion, and a scene, which runs at the pace of life
  pace() {
    return (this.slow ? 0.25 : this.rush ? 16 / Math.max(1, this.g.speed) : 1) * (this.g.ui.folk?.scenes?.rate?.() ?? 1);
  }
  // on to the first shot (fight_hud.js walk): over when somebody is hit, the general asks, or the fight is not there any more
  rushed() {
    const b = this.rush;
    if (this.fight?.battle === b && b.over === '' && b.last_blow === 0 && !b.minds?.[b.you]?.question?.()) return false;
    this.rush = null;
    this.acc = 0;
    return true;
  }
  // ----- each picture -----
  // A real fight is set up over a few pictures, so that none of them takes long. The clock of the land waits for that blink, and the picture goes on.
  frame(dt) {
    const g = this.g,
      c = this.c,
      go = !(!c.making && this.before.step()) && !g.paused && !g.held && !this.photo && !(c.over && !c.play_on);
    let n = 0;
    if (c.making) {
      g.measure(0, go);
      const t0 = performance.now();
      c.make(() => performance.now() - t0 >= 4);
      const mix = Math.min(1, this.acc / STEP),
        t = go ? dt * g.speed * this.pace() : 0;
      g.stage.draw_campaign?.(c, mix, t);
      if (this.fight) g.stage.draw_battle(this.fight.battle, mix, t);
      return;
    }
    const eye = this.focus();
    c.watch?.(eye);
    // the eye is asked before every step, not once a picture: so a fight becomes a real one at the same step at any speed
    if (go) {
      this.tempo();
      const v = dt * g.speed * this.pace();
      this.acc = Math.min(this.acc + v, Math.max(0.5, v + STEP));
      const t0 = performance.now();
      while (this.acc >= STEP) {
        c.watch?.(eye);
        if (c.making) break;
        this.keepBefore();
        const m = c.news.length;
        c.step();
        n++;
        this.acc -= STEP;
        this.before.look();
        for (const f of c.fights) if (f.battle?.events.length) this.hear(f);
        if (this.rush && this.rushed()) break;
        if (this.stop_after(m)) break;
        if (this.skip && this.skipStep(m)) break;
        if (c.making || this.before.run) break;
        if (performance.now() - t0 > 13) {
          this.acc = Math.min(this.acc, STEP);
          break;
        }
      }
      g.stepMs = performance.now() - t0;
    }
    g.measure(n, go && !!g.speed && !g.paused);
    // the clock shows whether skipping is possible
    const war = this.warNow();
    if (war !== !!this.war) {
      this.war = war;
      g.ui.clock();
    }
    if (this.due) {
      const f = this.due;
      this.due = null;
      if (f === this.fight) g.ui.fight?.(f);
    } // its buttons come one picture after the fight itself
    const was = this.fight?.id;
    this.fight = this.near();
    if (this.fight?.id !== was) {
      this.sel.clear();
      this.keys = {};
      const b = this.fight?.battle;
      this.due = null;
      if (b && b.you >= 0) {
        this.meet();
        this.due = this.fight;
      } else g.ui.fight?.(null);
    }
    if (this.land !== g.world) {
      g.world = this.land;
    }
    // a fight you lead yourself begins at 1x, however fast the land went; after that the speed is yours again
    if (this.fight?.how === 'lead' && !this.fight.wait && this.led !== this.fight.id) {
      this.led = this.fight.id;
      if (g.speed > 1) {
        const still = g.paused;
        g.setSpeed(1);
        g.paused = still;
        g.ui.clock();
      }
    }
    this.lineP = this.sel.size || this.army ? this.lineP : null;
    const mix = Math.min(1, this.acc / STEP),
      t = go ? dt * g.speed * this.pace() : 0;
    g.stage.draw_campaign?.(c, mix, t);
    if (this.fight) {
      g.stage.draw_battle(this.fight.battle, mix, t);
      this.fight.battle.events.length = 0;
    } else if (was !== undefined) g.stage.end_battle?.();
    const cues = g.stage.fv?.take();
    if (cues?.length) g.sound.play_events(cues, g.stage.cam.focus, g.stage.cam.dist, g.stage.cam.yaw);
    for (const f of c.fights) if (f !== this.fight && f.battle) f.battle.events.length = 0;
    this.heardN = 0;
    g.stage.set_orders?.({ selected: [...this.sel], army: this.army, line: this.lineP, keys: this.numbers() });
    this.sky(false);
    this.years();
    if (c.news.length) {
      catch_seat(c, c.news, g.settings?.halt);
      this.news(c.news.splice(0));
    }
    if (this.feed && c.full) for (const n of dropped(c)) this.feed.news(n);
    this.feed?.frame();
    this.moodT -= dt;
    if (this.moodT <= 0) {
      this.moodT = 0.4;
      this.music();
    }
    this.saveT += dt;
    if (this.saveT > 60 && g.auto && !g.held) {
      this.saveT = 0;
      g.saveNow();
    }
    if (!c.over) this.shown = 0;
    if (c.over && c.over !== this.shown) {
      this.shown = c.over;
      g.sound.play(c.over === 'won' ? 'song_win' : 'song_loss', 0.8);
      g.ui.ending?.(c.over);
      if (c.over === 'won') g.saveNow();
    }
  }
  warNow() {
    return this.c.fights.some((f) => f.owner?.includes(ME));
  }
  // nothing but the player changes the speed, in a fight or out of it
  chose() {
    if (this.skip) this.endSkip('', null, true);
  }

  // ----- skipping ahead -----
  noSkip(what) {
    return this.c.over && !this.c.play_on
      ? 'The story is over.'
      : this.warNow()
        ? 'Not during a fight of yours.'
        : what === 'harvest' && seasonOf(this.c) === 2
          ? 'It is harvest time now.'
          : '';
  }
  // the hour is (t / day * 24 + start_hour) % 24, and the days change at midnight
  skipTo(what) {
    const g = this.g,
      c = this.c,
      C = Defs.CITY,
      no = this.noSkip(what);
    if (no) {
      g.ui.say(no, true);
      return;
    }
    const on = (C.start_hour / 24) * C.day,
      year = C.season * 4,
      d = Math.floor((c.t + on) / C.day),
      s = (this.skip = {
        what,
        old: this.skip?.old ?? g.speed,
        known: new Set(this.calls().keys()),
        open: new Set(c.full ? now_list(c, 99).map((x) => x.key) : []),
        mine: new Set(this.mine().map((p) => p.id)),
        at: Infinity,
      });
    if (what === 'morning') {
      s.at = (d + 6 / 24) * C.day - on;
      if (s.at <= c.t + 1) s.at += C.day;
    } else if (what === 'harvest') {
      let e = d + 1;
      while (e % year !== C.season * 2) e++;
      s.at = e * C.day - on;
    }
    this.slow = false;
    g.speed = 16;
    g.paused = false;
    g.pace.at = 0;
    g.ui.clock();
  }
  skipWords() {
    const s = this.skip,
      n = Math.ceil((s.at - this.c.t) / Defs.CITY.day);
    return s.what === 'morning' ? 'On to morning' : s.what === 'harvest' ? `On to the harvest${n > 1 ? `, ${n_many(n, 'day')}` : ''}` : 'Until you are needed';
  }
  // everything that asks for you now: key -> [words, place]
  calls() {
    const c = this.c,
      M = new Map(),
      mine = this.mine(),
      who = (o) => c.lords.get(o)?.name || 'Robbers';
    for (const f of c.fights)
      if (f.owner?.includes(ME))
        M.set('fight' + f.id, [`Your soldiers are fighting${c.places.get(f.place) ? ` at ${c.places.get(f.place).name}` : ''}.`, f.p]);
    for (const a of c.armies.values()) {
      if (a.owner === ME) continue;
      const to = c.places.get(a.order?.place);
      if (to?.owner === ME && ['storm', 'surround', 'raid', 'siege'].includes(a.order.do) && (a.seen || a.warned === to.id))
        M.set(`foe${a.id}${to.id}`, [`${who(a.owner)}: soldiers are coming to ${to.name}.`, a.p]);
      if (a.seen && c.hostile(a.owner, ME)) {
        const p = mine.find((p) => far(p.p, a.p) < 32);
        if (p) M.set('near' + a.id, [a.owner === 'robbers' ? `Robbers are near ${p.name}.` : `${who(a.owner)}: soldiers are near ${p.name}.`, a.p]);
      }
    }
    for (const r of c.house?.rites || [])
      if (r.kind === 'funeral' && r.ruler && c.t < r.t1) M.set('dead' + r.who[0], [`${c.folk.get(r.who[0])?.name || 'The ruler'} is dead.`, null]);
    for (const a of c.asks || []) M.set('ask' + a.id, [a.lord ? `${who(a.lord)} waits for an answer.` : 'Your people wait for an answer.', null]);
    // one store for all: one warning. Only a place cut off by a siege goes hungry by itself.
    const one = linked(c).find((p) => p.kind !== 'site'),
      left = one ? lasts(c, one) : 99;
    if (left <= 1) {
      const n = linked(c).length,
        at = this.home()?.owner === ME ? this.home().p : one.p;
      M.set('food', [n > 1 ? 'Your food will last less than a day.' : `${one.name} has food for less than a day.`, at]);
      if (num(one.store?.food) < 1) M.set('empty', [n > 1 ? 'You have no food left.' : `${one.name} has nothing left to eat.`, at]);
    }
    for (const p of mine) {
      if (p.kind !== 'site' && !joined(c, p) && p.food_days <= 1) {
        M.set('food' + p.id, [`${p.name} has food for less than a day.`, p.p]);
        if (num(p.store?.food) < 1) M.set('empty' + p.id, [`${p.name} has nothing left to eat.`, p.p]);
      }
      if (p.rule === '' && p.id !== seat_id(c) && p.kind !== 'site') M.set('rule' + p.id, [`${p.name} is yours. How will you hold it?`, p.p]);
    }
    return M;
  }
  // after each step: is there a reason to stop? m = how much news there was before it
  skipStep(m) {
    const s = this.skip,
      c = this.c,
      L = c.news.slice(m);
    if (c.full) return this.skipFull(s, L);
    if (c.over && !c.play_on) return this.endSkip(c.over === 'won' ? 'The land is yours.' : 'Your home has fallen.');
    let hit = null;
    for (const id of s.mine) {
      const p = c.places.get(id);
      if (p.owner !== ME) {
        s.mine.delete(id);
        hit ??= [L.find((n) => ['taken', 'lost', 'revolt'].includes(n.e) && n.text.includes(p.name))?.text ?? `${p.name} is lost.`, p.p];
      }
    }
    for (const p of this.mine()) s.mine.add(p.id);
    for (const [k, v] of this.calls())
      if (!s.known.has(k)) {
        s.known.add(k);
        hit ??= k.startsWith('foe') ? [L.find((n) => n.e === 'warn')?.text ?? v[0], v[1]] : v;
      }
    // an army that arrives, and warnings; the same warning stops you once a day
    for (const n of L)
      if (
        n.e === 'arrive' ||
        (n.e === 'army' && / is home at /.test(n.text)) ||
        ['warn', 'starve'].includes(n.e) ||
        (['raid', 'siege', 'revolt', 'hero'].includes(n.e) && n.kind === 'bad')
      ) {
        const again = !['arrive', 'army'].includes(n.e) && c.t - (this.told.get(n.text) ?? -1e9) < Defs.CITY.day;
        if (!again) hit ??= [n.text, n.p];
        this.told.set(n.text, c.t);
      }
    if (hit) return this.endSkip(...hit);
    return c.t >= s.at - STEP / 2 ? this.endSkip(s.what === 'morning' ? 'It is morning.' : 'Autumn. The harvest comes in now.') : false;
  }
  // The full game: a stop ends it (stop_after); else a new decision, news that stay, an army that has arrived, robbers nearby. What it was shines where it stands and is not said a second time.
  skipFull(s, L) {
    const c = this.c,
      end = (show) => {
        this.endSkip('');
        this.g.sound.play('bell', 0.5);
        show?.();
        return true;
      };
    if (c.over && !c.play_on) return this.endSkip('');
    const x = now_list(c, 99).find((x) => !s.open.has(x.key));
    if (x) return end(() => this.feed?.glow(x.key));
    const n = L.find((n) => !is_told(n) && (n.w >= 2 || n.e === 'arrive'));
    // its card comes in a moment, or waits until your hands are free: the days no longer race past it
    if (!n && L.some((n) => is_told(n) && n.w >= 2)) {
      this.endSkip('', null, true);
      return true;
    }
    if (n) return end(() => this.feed?.point(n) && (this.pointed = n)); // news() still does the rest of what it does
    if (c.t >= s.at - STEP / 2) return this.endSkip(s.what === 'morning' ? 'It is morning.' : 'Autumn. The harvest comes in now.');
    for (const [k, v] of this.calls())
      if (!s.known.has(k)) {
        s.known.add(k);
        if (/^(near|rule|food)/.test(k))
          return end(() => this.feed?.point({ e: 'near', text: v[0], p: v[1], kind: k.startsWith('rule') ? '' : 'bad' }));
      }
    return false;
  }
  // always the same end: the clock stands still, and goes on at the speed you had before
  endSkip(t, p, go) {
    const g = this.g,
      s = this.skip;
    if (!s) return false;
    this.skip = null;
    this.acc = 0;
    g.speed = s.old;
    g.paused = !go;
    g.pace.at = 0;
    g.ui.clock();
    if (t) {
      g.ui.stopped(t, p);
      g.sound.play('bell', 0.5);
    }
    return true;
  }
  // the land as it was before a fight is what gets saved; if the campaign does not keep it, keep it here
  keepBefore() {
    if ('before_fight' in this.c) return;
    if (this.c.fights.length === 0) this.snap = null;
  }
  hear(f) {
    if (f !== this.near()) return;
    const o = f.off ?? f.battle.off,
      cam = this.g.stage.cam;
    const L = f.battle.events.slice(this.heard === f.battle ? this.heardN || 0 : 0);
    this.heard = f.battle;
    this.heardN = f.battle.events.length;
    for (const e of L) if (f.battle.you >= 0 && !this.g.ui.hud?.gb?.heard?.(e, f)) this.words(f, e);
    if (L.length)
      this.g.sound.play_events(
        L.map((e) => (e.p ? { ...e, p: { x: e.p.x + o.x, y: (e.p.z ?? e.p.y) + o.y } } : e)),
        cam.focus,
        cam.dist,
        cam.yaw,
      );
  }
  sky(now) {
    const c = this.c,
      st = this.g.stage,
      s = seasonOf(c),
      own = this.show_hour, // the scene of a new age shows an hour of its own (jump.js)
      h = num(own ?? c.hour, 12);
    if (st.set_hour) st.set_hour(h, s, own === undefined ? c.weather : 'clear');
    st.weather?.hear(this.g.sound);
    const night = h < 5.5 || h > 20.5,
      k = night ? 'night' : c.weather === 'rain' ? 'rain' : c.weather === 'mist' ? 'mist' : h > 17.5 || h < 7.5 ? 'evening' : 'day';
    if (k !== this.hourKey) {
      this.hourKey = k;
      if (!st.set_hour) st.set_light(k, now ? 0 : 4);
      this.g.sound.set_air(night, c.weather === 'rain');
    }
  }
  music() {
    const f = this.near(),
      a = this.armyNow(),
      cam = this.g.stage.cam;
    this.g.sound.fires(f?.battle.fires?.length || 0);
    land_news(this.g.sound, this.c, { focus: this.focus(), dist: num(cam.dist, 40), yaw: num(cam.yaw) });
    this.g.sound.mood(
      listen(
        this.c,
        { focus: this.focus(), dist: num(cam.dist, 40), yaw: num(cam.yaw) },
        { fight: f, march: !!(a && a.path?.length), letter: !!this.g.ui.menu?.querySelector?.('.letterbox') },
      ),
    );
  }
  news(L) {
    const g = this.g;
    for (const n of L) {
      if (!n.text || n.e === 'ask' || n.kind === 'ask') {
        if (n.w > 0) this.feed?.news(n);
        continue;
      }
      if (this.feed) {
        if (n !== this.pointed) this.feed.news(n);
        g.sound.cue(TUNE[n.e]);
      } else this.oldNews(n);
      if (n.e === 'raid' && n.kind === 'bad' && n.p) g.stage.ring?.(n.p, 12);
      if (n.e === 'upgraded') {
        g.ui.hud?.upg?.done(n);
        g.sound.play('coin', 0.4);
      }
      if (n.e === 'invent' || n.e === 'wonder_done') {
        g.stage.rev = -1;
        g.ui.hud?.study?.made(n.tech || n.wonder);
      }
      if (BIG.has(n.e) && g.auto) this.saveT = Math.max(this.saveT, 59);
    }
  }
  // the old campaign: every piece of news is a line with a sound
  oldNews(n) {
    const g = this.g;
    g.ui.happen(
      n.e + n.text,
      n.text,
      n.p,
      ['bad', 'warn'].includes(n.kind) ||
        (['lost', 'raid', 'robbed', 'starve', 'revolt', 'war', 'betray', 'warn', 'league', 'fell'].includes(n.e) && !n.good),
    );
    if (!g.sound.cue(TUNE[n.e]))
      g.sound.play(
        {
          taken: 'horn_win',
          lost: 'horn_lose',
          season: 'bell',
          harvest: 'bell',
          goal: 'coin',
          raise: 'hammer1',
          upgraded: 'hammer1',
          wonder: n.kind === 'good' ? 'hammer1' : 'news',
          games: 'horn_win',
          warn: 'horn_near',
          war: 'horn_near',
          league: 'horn_near',
          raid: n.kind === 'bad' ? 'horn_raid' : 'news',
          shoot: n.kind === 'good' ? 'horn_far' : 'horn_near',
        }[n.e] ?? 'news',
        n.e === 'build' ? 0 : 0.45,
      );
  }

  // ----- saving -----
  toDict() {
    const c = this.c;
    return c.toDict(); // sim/save.js knows when the land before a fight is the one to keep
  }
  toText() {
    const c = this.c;
    return c.toText();
  }
  sum() {
    const c = this.c,
      h = this.home();
    return {
      day: Math.floor(num(c.day)) + 1,
      season: seasonOf(c),
      year: num(c.year, 1),
      people: Math.round(this.mine().reduce((n, p) => n + num(p.people), 0)),
      castles: this.mine().filter((p) => p.kind === 'castle').length,
      places: this.mine().length,
      look: this.land.look,
      name: h?.name,
      ...(c.full ? { me: c.me, age: age_of(c), at: year_of(c) } : {}),
    };
  }
  cam() {
    const f = this.focus(),
      k = this.g.stage.cam;
    return [f.x, f.y, num(k.dist, 60), num(k.yaw)].map((v) => +v.toFixed(2));
  }
}
