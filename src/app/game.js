// The whole flow of play, with no page in it: title, build, seen, siege, after. Buttons, keys and tests all call these functions.
// `stage`, `sound` and `ui` are handed in; the tests hand in ones that do nothing.
import { World } from '../sim/world.js';
import { Battle, KINDS } from '../sim/battle.js';
import { Armies } from '../sim/armies.js';
import { Session, saveSettings, DEFAULTS } from './session.js';
import { build } from './samples.js';
import { castle } from '../audio/hear.js';
import { CampaignGame, ME } from './campaign_game.js';
import { Defs, RES, light, many, cap, list, side, cost, nameOf } from '../ui/opt.js';
import { seat } from '../sim/seat.js';
import { ready_steps, think_steps } from '../sim/ready.js';
import { OPENING } from '../sim/leaf.js';

export const STEP = 0.05,
  SPEEDS = [1, 2, 4, 8, 16];
const LORD = KINDS.indexOf('lord'),
  HOME = { x: 0, y: 5 },
  FAR = 60; // the first view: a ring 26 across fits with room round it
const near = (a, b) => Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05;
const mute = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : mute()), apply: () => undefined });
export const nobody = mute;

const SLICE = 26; // ms of slow work in one picture while a loading picture is up: the picture then changes 30 times a second, its bar runs without the page
// a hidden window gets a tick or two a second: then it works in big bites, nobody is looking
const slice = () => (typeof document !== 'undefined' && document.hidden ? 600 : SLICE);
const next_picture = () =>
  new Promise((f) => {
    const t = setTimeout(f, 200); // a window nobody sees gets no pictures
    requestAnimationFrame(() => {
      clearTimeout(t);
      f();
    });
  });
// Runs a generator to its end without ever stopping the page for long. Without a page all at once.
export async function in_slices(it) {
  const page = typeof requestAnimationFrame === 'function';
  for (let done = false; !done;) {
    if (page) await next_picture();
    const t = performance.now(),
      bite = slice();
    while (!done && (!page || performance.now() - t < bite)) {
      const r = it.next();
      done = r.done;
      if (r.value === 'later') break; // it waits for somebody else
    }
  }
}

export class Game {
  constructor({ stage = mute(), sound = mute(), ui = mute(), saves, settings = structuredClone(DEFAULTS), random = Math.random }) {
    Object.assign(this, { stage, sound, ui, saves, settings, random });
    if (saves && typeof requestAnimationFrame === 'function') saves.ready = (seed, me) => this.slowly(ready_steps(seed, me));
    this.state = '';
    this.session = null;
    this.world = null;
    this.battle = null;
    this.army = null;
    this.story = null;
    this.speed = 1;
    this.paused = false;
    this.held = false;
    this.freeSky = '';
    this.acc = 0;
    this.saveT = 0;
    this.savedRev = -1;
    this.overT = 0;
    this.stepMs = 0;
    this.auto = true;
    this.camp = null;
    this.pace = { t: 0, s: 0, at: 0, v: 0 };
  }

  // ----- title -----
  async title() {
    await this.saveNow();
    if (this.battle) {
      this.stage.end_battle();
      this.battle = null;
    }
    this.state = 'title';
    this.session = null;
    this.camp = null;
    this.army = null;
    this.paused = false;
    this.ui.tool(null);
    // behind the title stands what you played last; campaigns of the earlier game are left alone
    this.places = await this.saves.all('full');
    this.others = await this.saves.others();
    const last = [...this.places, ...this.others].filter((p) => p.saved).sort((a, b) => b.saved - a.saved)[0],
      s = last ? await this.saves.load(last.slot) : null;
    if (s?.note) this.saves.problem = s.note; // said on the title: this first look at the file is the one that finds the damage
    let w = s?.world;
    const big = s?.camp;
    if (!w || (!big && w.pieces.size < 14)) {
      w = new World(7);
      build(w, 'show');
    }
    this.world = w;
    if (big && s.camp === big && w === big.land) {
      await this.prepare(big);
      this.stage.show_campaign ? this.stage.show_campaign(big) : this.stage.show_world(w);
      const h = (seat(big) ?? { p: { x: 0, y: 0 } }).p;
      this.stage.cam.set?.(h.x, h.y + 3, 50, 0);
    } else {
      this.stage.show_world(w);
      this.stage.cam.set?.(0, 3, 46, 0);
    }
    this.light('evening', 0);
    this.sound.mood('title', 0);
    if (last && !s) {
      this.places = await this.saves.all('full');
      this.others = await this.saves.others();
    }
    this.ui.screen('title');
  }
  // slot 'full1' to 'full3' = the full game, 'more1' to 'more3' = the Twelve Sieges and Free Build, 1 to 3 = older versions; opts: Session.start
  async newGame(slot, mode, opts) {
    if (mode === 'campaign') await this.ui.wait('A new land is being made');
    await this.saveNow();
    if (!(await this.saves.peek(slot)).empty) await this.saves.clear(slot);
    const seed = 1 + ((this.random() * 99999) | 0);
    if (mode === 'campaign') {
      await this.newLand(slot, seed, opts);
      await this.saves.save(this.session);
      return;
    }
    this.session = Session.start(slot, mode, seed, opts);
    this.world = this.session.world;
    this.enterBuild(true);
    await this.saves.save(this.session);
    this.ui.tip('start');
  }
  // Makes a new land and goes there. All in slices; the loading picture stays until the page answers.
  async newLand(slot, seed, opts) {
    const off = this.covered();
    try {
      if (opts?.full) await this.slowly(ready_steps(seed, opts.kingdom));
      OPENING.sliced = true;
      try {
        this.session = Session.start(slot, 'campaign', seed, opts);
      } finally {
        OPENING.sliced = false;
      }
      this.world = this.session.world;
      await this.prepare(this.session.camp);
      this.enterLand();
      await this.settled();
    } finally {
      off();
    }
  }
  // The loading picture of ui.wait() stays up until the function that comes back is called.
  covered() {
    this.cover = (this.cover || 0) + 1;
    return () => {
      if (!--this.cover) this.ui.uncover?.();
    };
  }
  // Waits until the page has drawn six pictures one after the other without a stop: only then would it answer a click at once.
  async settled() {
    if (typeof requestAnimationFrame !== 'function') return;
    this.held = true;
    const end = performance.now() + (typeof document !== 'undefined' && document.hidden ? 0 : 10000); // no pictures to wait for in a hidden window
    let last = performance.now();
    for (let n = 0; n < 6 && performance.now() < end;) {
      await next_picture();
      const t = performance.now();
      n = t - last < 50 ? n + 1 : 0;
      last = t;
    }
    this.held = !!this.ui.menu || !!this.ui.folk?.tale?.open;
  }
  // The land is laid out for the eye a little in each picture, behind the loading picture. enterLand() then finds it done.
  async prepare(c) {
    if (c.to_warm) await this.slowly(c.to_warm);
    c.to_warm = null;
    if (typeof requestAnimationFrame === 'function') await this.slowly(think_steps(c));
    if (typeof requestAnimationFrame === 'function' && this.stage.prepare) await this.slowly(this.stage.prepare(c));
  }
  // The game that was open before stands still meanwhile.
  async slowly(it) {
    this.opening = (this.opening || 0) + 1;
    try {
      await in_slices(it);
    } finally {
      this.opening--;
    }
  }
  enterLand() {
    this.camp = this.session.flow = new CampaignGame(this, this.session);
    this.camp.enter();
  }
  async openGame(slot) {
    if (this.places?.find((p) => p.slot === slot)?.mode === 'campaign' || this.session?.mode === 'campaign')
      await this.ui.wait('The land is waking up');
    const off = this.covered();
    try {
      const r = await this.open_slot(slot);
      await globalThis.mac?.gc?.(); // the loading has left much behind: cleaned up while the picture still covers it (mac/main.swift)
      return r;
    } finally {
      off();
    }
  }
  async open_slot(slot) {
    let s;
    OPENING.sliced = true;
    try {
      s = await this.saves.load(slot);
    } finally {
      OPENING.sliced = false;
    }
    if (!s) {
      this.places = await this.saves.all('full');
      this.others = await this.saves.others();
      this.ui.screen('title');
      return false;
    }
    await this.go_in(s);
    if (s.note) {
      this.ui.say(s.note, true);
      s.note = '';
    }
    return true;
  }
  // the button "Go back to before the fight" (before.js)
  async goBack() {
    const m = this.camp?.c.play?.before,
      slot = this.session?.slot;
    if (!m || this.cover) return false;
    const was = this.paused;
    this.paused = true;
    await this.ui.wait('Back to before the fight');
    const off = this.covered();
    try {
      let s;
      OPENING.sliced = true;
      try {
        s = await this.saves.kept(slot, m.at);
      } finally {
        OPENING.sliced = false;
      }
      if (!s) {
        this.camp.c.play.before = null;
        this.paused = was;
        this.ui.clock();
        this.ui.say('The save from before the fight could not be opened. Your game is as it was.', true);
        return false;
      }
      s.camp.play.before = { ...m, last: m.at, f: s.camp.fights.filter((f) => f.owner.includes('you')).map((f) => f.id) };
      await this.go_in(s);
      if (!this.paused) this.pause();
      await this.saves.save(s); // from now on this is your game
      this.ui.say('You are back before the fight. The game is paused until you say go.');
      return true;
    } finally {
      off();
    }
  }
  async go_in(s) {
    if (s.camp) await this.prepare(s.camp);
    this.session = s;
    this.world = s.world;
    if (s.camp) {
      this.enterLand();
      await this.settled();
    } else this.enterBuild(true);
  }

  // ----- build -----
  enterBuild(fresh) {
    this.battle = null;
    this.paused = false;
    this.state = 'build';
    this.nextArmy();
    this.stage.show_world(this.world);
    this.light(this.session.siege % 3 ? 'day' : 'evening', fresh ? 0 : 2);
    if (fresh) {
      this.stage.cam.set?.(HOME.x, HOME.y, FAR, 0);
      this.stage.cam.jump(HOME, FAR);
    }
    this.sound.mood('build', 0);
    this.sound.approach(0);
    this.saveT = 0;
    this.savedRev = this.world.rev;
    this.ui.screen('build');
  }
  nextArmy() {
    const s = this.session;
    if (s.mode === 'free') {
      const a = (this.army = structuredClone(Armies.siege(s.freeN)));
      a.reward = {};
      if (this.freeSky) for (const k of ['night', 'rain', 'mist']) a[k] = k === this.freeSky;
    } else this.army = Armies.siege(s.siege);
  }
  pickArmy(n) {
    this.session.freeN = Math.max(1, Math.min(40, n));
    this.freeSky = '';
    this.nextArmy();
    this.ui.card();
  }
  pickSky(k) {
    this.freeSky = k;
    this.nextArmy();
    this.ui.card();
    this.light(light(this.army), 1.5);
  }
  look() {
    if (this.state !== 'build') return;
    this.ui.tool(null);
    this.ui.close();
    this.state = 'seen';
    this.ui.card();
    this.ui.tip('army');
    this.sound.play('horn_far', 0.8, 1, 0, true);
    this.sound.mood('seen', 0.2);
    const a = this.army.from[0];
    this.stage.cam.jump({ x: Math.sin(a) * 36, y: Math.cos(a) * 36 }, 58);
    this.light(light(this.army), 2.5);
  }
  keepBuilding() {
    if (this.state !== 'seen') return;
    this.state = 'build';
    this.ui.card();
    this.stage.cam.jump(HOME, FAR);
    this.sound.mood('build', 0);
    this.light('day', 2);
  }

  // every change to the castle comes through here
  preview(cmd) {
    return this.camp ? this.camp.preview(cmd) : this.world.preview(cmd);
  }
  order(cmd, quiet = false) {
    if (this.camp) return this.camp.order(cmd, quiet);
    if (!this.world || !['build', 'seen', 'after'].includes(this.state)) return { ok: false, why: 'Not now.' };
    const r = this.world.do(cmd);
    if (r.ok) {
      this.stage.update_world();
      this.ui.made(cmd, r);
      this.dryBridge(cmd);
    } else if (!quiet) {
      this.ui.say(r.why, true);
      this.sound.play('no', 0.4);
    }
    return r;
  }
  // a drawbridge with nothing to cross
  dryBridge(c) {
    let q = null;
    if (c.do === 'gate' && c.style === 'bridge') {
      let d = 9;
      for (const g of this.world.pieces.values())
        if (g.kind === 'gate') {
          const e = Math.hypot(g.p.x - c.p.x, g.p.y - c.p.y);
          if (e < d) {
            d = e;
            q = g;
          }
        }
    } else if (c.do === 'change' && c.set?.style === 'bridge') q = this.world.pieces.get(c.ids?.[0] ?? c.id);
    if (q && q.sub === 'bridge' && !this.world.bridge_tiles(q).length) this.ui.say('Paint a moat in front and the bridge will rise.');
  }
  canUndo() {
    if (this.camp) return this.camp.can('undo');
    return !!this.world && ['build', 'seen'].includes(this.state) && this.world.can_undo();
  }
  canRedo() {
    if (this.camp) return this.camp.can('redo');
    return !!this.world && ['build', 'seen'].includes(this.state) && this.world.can_redo();
  }
  undo() {
    if (this.camp) return this.camp.back('undo');
    if (this.canUndo() && this.world.undo()) {
      this.ui.stopHands();
      this.stage.update_world();
      this.sound.play('undo', 0.5);
      this.ui.refresh();
    }
  }
  redo() {
    if (this.camp) return this.camp.back('redo');
    if (this.canRedo() && this.world.redo()) {
      this.ui.stopHands();
      this.stage.update_world();
      this.sound.play('undo', 0.5, 1.2);
      this.ui.refresh();
    }
  }
  hire(kind, n) {
    return this.order({ do: 'hire', kind, n });
  }
  setLook(k, v) {
    return this.order({ do: 'look', set: { [k]: v } });
  }
  change(id, set, whole = false) {
    return this.order({ do: 'change', ids: whole ? this.joined(id) : [id], set });
  }
  // what may be taken away of these: { ids, name, back, why, heed: [what to think of first] }. Only your own, only of one place, never its heart
  heart(q) {
    return q.kind === 'keep' || (!!this.camp && q.id === this.world.places.get(q.place)?.keep);
  }
  taking(list) {
    const w = this.world,
      k = this.camp,
      out = { ids: [], name: '', back: '', why: '', heed: [], pieces: [] };
    let L = list.map((i) => w.pieces.get(i)).filter(Boolean);
    if (!L.length) return out;
    const one = L.length === 1 ? L[0] : null,
      name = (q) => (q.dead ? `Rubble: ${nameOf(q).toLowerCase()}` : nameOf(q));
    out.name = one ? name(one) : '';
    const own = (q) => !k || k.c.places.get(q.place)?.owner === ME;
    if (one && !own(one)) {
      out.why = 'This is not yours.';
      return out;
    }
    if (one && this.heart(one)) {
      out.why = one.kind === 'keep' ? 'The keep cannot be removed.' : 'The heart of a place cannot be removed.';
      return out;
    }
    L = L.filter((q) => own(q) && !this.heart(q));
    if (k && L.length) {
      const n = {};
      for (const q of L) n[q.place] = (n[q.place] || 0) + 1;
      const at = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
      L = L.filter((q) => q.place === at);
    }
    if (!L.length) return out;
    let pv = this.preview({ do: 'sell', ids: L.map((q) => q.id) });
    if (!pv.ok && !one) {
      const M = L.filter((q) => q.kind !== 'house' || q.dead || !Defs.HOUSE[q.sub].room),
        p2 = M.length && M.length < L.length ? this.preview({ do: 'sell', ids: M.map((q) => q.id) }) : null;
      if (p2?.ok) {
        out.note = 'The barracks stay: your soldiers sleep there.';
        L = M;
        pv = p2;
      }
    }
    out.name = L.length === 1 ? name(L[0]) : `${L.length} pieces`;
    out.pieces = L;
    if (!pv.ok) {
      out.why = pv.why;
      return out;
    }
    out.ids = L.map((q) => q.id);
    const c = pv.cost || {};
    out.back = !k && w.free ? '' : Object.values(c).some((v) => Math.round(v)) ? cost(c) : 'Gives nothing back';
    if (pv.why) out.heed.push(pv.why);
    const up = L.filter((q) => !q.dead),
      sub = (M, s) => M.filter((q) => q.sub === s && q.kind === 'house');
    if (up.some((q) => q.kind === 'gate')) out.heed.push('A gate goes with it.');
    if (k) {
      const at = L[0].place,
        all = [...w.pieces.values()].filter((q) => q.place === at && !q.dead),
        farms = sub(up, 'farm').length;
      if (farms && farms === sub(all, 'farm').length) out.heed.push(farms > 1 ? 'These are your last farms.' : 'This is your last farm.');
    }
    const men = k ? Object.values(k.c.places.get(L[0].place)?.garrison || {}).reduce((a, b) => a + b, 0) : w.soldiers();
    if (men && sub(up, 'barracks').length) out.heed.push('Soldiers sleep in the barracks.');
    return out;
  }
  takeAway(ids) {
    const r = this.order({ do: 'sell', ids });
    if (r.ok) this.ui.close();
    return r;
  }
  mend() {
    const r = this.order({ do: 'mend' });
    if (r.ok) {
      this.sound.play('hammer1', 0.7);
      this.sound.play('hammer2', 0.5);
      if (r.why) this.ui.say(r.why);
      if (this.state === 'after') this.ui.screen('after');
    }
    return r;
  }
  hurt() {
    for (const p of this.world.pieces.values()) if (!p.sound()) return true;
    return this.world.ground.includes(6);
  }
  // every length of wall that hangs together with this one
  joined(id) {
    const P = this.world.pieces,
      p = P.get(id);
    if (!p || p.kind !== 'wall') return [id];
    const key = (e) => Math.round(e.x * 20) + ',' + Math.round(e.y * 20),
      by = new Map();
    for (const q of P.values())
      if (q.kind === 'wall' || q.kind === 'gate')
        for (const e of [q.a, q.b]) {
          const k = key(e);
          if (!by.has(k)) by.set(k, []);
          by.get(k).push(q);
        }
    const seen = new Set([id]),
      out = [p];
    for (let i = 0; i < out.length; i++)
      for (const e of [out[i].a, out[i].b])
        for (const q of by.get(key(e)))
          if (!seen.has(q.id)) {
            seen.add(q.id);
            out.push(q);
          }
    return out.filter((q) => q.kind === 'wall' && !q.dead).map((q) => q.id);
  }
  endsAt(e) {
    let n = 0;
    for (const p of this.world.pieces.values()) if ((p.kind === 'wall' || p.kind === 'gate') && (near(p.a, e) || near(p.b, e))) n++;
    return n;
  }

  // ----- siege -----
  letThemCome() {
    if (!['seen', 'build'].includes(this.state)) return;
    const s = this.session;
    this.ui.tool(null);
    this.ui.close();
    s.before = this.world.toDict();
    s.tries++;
    s.world = this.world;
    const saved = this.saves.save(s); // if the power goes in the fight, you wake up here
    this.state = 'siege';
    this.speed = 1;
    this.paused = false;
    this.acc = this.overT = 0;
    this.log = [];
    this.tally = { breach: 0, collapse: 0, gate_down: 0, tar: 0 };
    this.battle = new Battle(this.world, this.army, s.seed * 131 + this.army.n * 17 + s.tries);
    this.first = null;
    this.first = this.counts();
    this.stage.start_battle(this.battle);
    this.light(light(this.army), 2);
    this.sound.mood('siege', 0);
    this.sound.approach(0);
    this.sound.play('horn_near', 0.6);
    this.ui.screen('siege');
    if (this.settings.arrive) this.arrive();
    else {
      this.stage.cam.jump({ x: 0, y: 0 }, 64);
      this.ui.tip('siege');
    }
    return saved;
  }
  // the eye glides out to the biggest band, stays while the drums beat, and comes home; any key or press ends it
  arrive() {
    const g = this.battle.groups.reduce((a, b) => (b.alive > (a?.alive ?? -1) ? b : a), null),
      c = this.stage.cam;
    if (!g) return;
    const n = (v, d) => (typeof v === 'number' ? v : d);
    this.show = { t: 0, g, x: n(c.focus?.x, 0), y: n(c.focus?.y, 0), d: n(c.dist, 58) };
    this.sound.play('drum_near', 0.9);
  }
  skip() {
    if (!this.show) return false;
    this.show = null;
    this.stage.cam.jump({ x: 0, y: 0 }, 64);
    this.ui.tip('siege');
    return true;
  }
  glide(dt) {
    const s = this.show,
      a = s.t;
    s.t += dt;
    if (a < 1.7 && s.t >= 1.7) this.sound.play('drum_near', 0.9);
    if (s.t >= 4.6) return this.skip();
    const e = (v) => {
        v = Math.max(0, Math.min(1, v));
        return v * v * (3 - 2 * v);
      },
      u = e(s.t / 1.1),
      v = e((s.t - 3.6) / 1),
      mix = (p, q, r) => (p + (q - p) * u) * (1 - v) + r * v;
    this.stage.cam.jump({ x: mix(s.x, s.g.p.x, 0), y: mix(s.y, s.g.p.y, 0) }, mix(s.d, 26, 64));
  }
  pause() {
    if (this.state !== 'siege' && this.state !== 'land') return;
    if (this.camp?.skip) return this.camp.endSkip('');
    this.paused = !this.paused;
    this.pace.at = 0;
    this.ui.clock();
  }
  // the full game has three speeds; the old games keep all five
  get speeds() {
    return this.camp?.c?.full ? SPEEDS.slice(0, 3) : SPEEDS;
  }
  setSpeed(n) {
    if (!this.speeds.includes(n)) return;
    this.camp?.chose(n);
    this.speed = n;
    this.paused = false;
    this.pace.at = 0;
    this.ui.clock();
  }
  // F goes round, + and - stop at the ends
  faster() {
    if (!this.camp?.skip) this.setSpeed(this.speeds[(this.speeds.indexOf(this.speed) + 1) % this.speeds.length]);
  }
  shift(d) {
    if (!this.camp?.skip) this.setSpeed(this.speeds[Math.max(0, Math.min(this.speeds.length - 1, this.speeds.indexOf(this.speed) + d))]);
  }
  // how fast the time really went, measured over most of a second; 0 = not known yet
  measure(steps, go) {
    const p = this.pace,
      n = performance.now();
    if (!go || !p.at || n - p.at > 1000) {
      p.t = p.s = p.v = 0;
      p.at = go ? n : 0;
      return;
    }
    p.t += n - p.at;
    p.at = n;
    p.s += steps * STEP;
    if (p.t > 700) {
      p.v = (p.s / p.t) * 1000;
      p.t = p.s = 0;
    }
  }
  realSpeed() {
    const p = this.pace;
    if (this.camp?.slow || this.camp?.rush) p.t = p.s = p.v = 0; // slow on purpose, and the first moment after it: nothing to tell
    return p.v;
  }
  giveUp() {
    if (this.state === 'siege') this.finish(false);
  }

  giveUpQuietly() {
    if (this.state !== 'siege') return;
    this.show = null;
    this.stage.end_battle();
    this.battle = null;
    this.world = World.fromDict(this.session.before);
    this.session.world = this.world;
    this.state = 'build';
  } // leaving: the castle goes back to just before the siege

  // men left on each side, how bold they feel (0..1), and how near the enemy has come
  counts() {
    const b = this.battle,
      c = { us: 0, them: 0, run: 0, usHurt: 0, near: 99 };
    const k = this.world.keep().p;
    let hp = 0;
    for (let i = 0; i < b.n; i++) {
      const a = b.act[i];
      if (a >= 10) continue;
      if (b.team[i] === 0) {
        if (b.kind[i] === LORD) continue;
        c.us++;
        hp += b.hp[i];
      } else if (a === 9) c.run++;
      else {
        c.them++;
        const d = Math.hypot(b.px[i] - k.x, b.py[i] - k.y);
        if (d < c.near) c.near = d;
      }
    }
    const f = this.first;
    c.us0 = Math.max(f?.us0 ?? 0, c.us);
    c.them0 = Math.max(f?.them0 ?? 0, c.them + c.run);
    if (f) {
      f.us0 = c.us0;
      f.them0 = c.them0;
    }
    c.usHeart = c.us / Math.max(1, c.us0);
    c.themHeart = (c.them - c.run * 0.5) / Math.max(1, c.them0);
    return c;
  }
  frame(dt) {
    if (this.opening) return;
    if (this.session && this.state !== 'title') this.session.played += dt;
    if (this.state === 'build' || this.state === 'seen') {
      this.saveT += dt;
      if (this.saveT > 60 && this.auto) {
        this.saveT = 0;
        if (this.savedRev !== this.world.rev) {
          this.savedRev = this.world.rev;
          this.saveNow();
        }
      }
    }
    if (this.state === 'land') return this.camp.frame(dt);
    this.earT = (this.earT ?? 0) - dt;
    if (this.earT <= 0 && this.world) {
      this.earT = 0.3;
      this.sound.mood(castle(this));
    }
    if (this.state === 'siege') {
      if (this.show && !this.held) this.glide(dt);
      this.fight(dt);
    }
  }
  fight(dt) {
    const b = this.battle,
      go = !this.paused && !this.held;
    let n = 0;
    if (go) {
      this.acc = Math.min(this.acc + dt * this.speed, Math.max(0.6, dt * this.speed + STEP));
      const t0 = performance.now();
      while (this.acc >= STEP && !b.over) {
        b.step();
        n++;
        this.acc -= STEP;
        if (performance.now() - t0 > 14) {
          this.acc = Math.min(this.acc, STEP);
          break;
        }
      }
      this.stepMs = performance.now() - t0;
    }
    this.measure(n, go && !b.over);
    const evs = b.events.slice();
    this.stage.draw_battle(b, Math.min(1, this.acc / STEP), go ? dt * this.speed : 0);
    b.events.length = 0;
    const cues = this.stage.fv?.take?.();
    if (Array.isArray(cues)) evs.push(...cues);
    if (evs.length) {
      this.sound.play_events(evs, this.stage.cam.focus, this.stage.cam.dist, this.stage.cam.yaw);
      this.news(evs);
    }
    if (go) {
      this.moodT = (this.moodT ?? 0) - dt;
      if (this.moodT <= 0) {
        this.moodT = 0.3;
        const c = this.counts(),
          n = Math.max(0, Math.min(1, 1 - (c.near - 14) / 40));
        this.sound.approach(n);
        this.sound.fires(b.fires.length);
        this.sound.mood(
          'siege',
          Math.min(1, n * 0.55 + (1 - c.usHeart) * 0.5 + (this.tally.breach + this.tally.gate_down + this.tally.collapse ? 0.2 : 0)),
        );
      }
    }
    if (b.over) {
      this.overT += dt;
      if (this.overT > 2.4 || !this.auto) this.finish(b.over === 'held');
    }
  }
  // what the player should hear about, in words; key keeps one trouble from filling the list
  news(evs) {
    const w = this.world,
      at = (e) => {
        const p = e.p;
        return p ? { x: p.x, y: p.z ?? p.y } : null;
      },
      where = (p) => (p ? side(Math.atan2(p.x - w.keep().p.x, p.y - w.keep().p.y)) : '');
    for (const e of evs) {
      const p = at(e),
        s = where(p);
      if (e.e in this.tally) this.tally[e.e]++;
      let t = null,
        bad = true;
      switch (e.e) {
        case 'breach':
          t = `The ${s} wall is broken`;
          break;
        case 'gate_down':
          t = `The ${s} gate is down`;
          break;
        case 'collapse':
          t = `A tower has fallen in the ${s}`;
          break;
        case 'ladder_up':
          t = `Ladders on the ${s} wall`;
          break;
        case 'ladder_down':
          t = `Ladder pushed off the ${s} wall`;
          bad = false;
          break;
        case 'tower_up':
          t = `A siege tower has reached the ${s} wall`;
          break;
        case 'engine_down':
          t = `${cap(many(e.kind, 1))} destroyed in the ${s}`;
          bad = false;
          break;
        case 'stuck':
          t = `${cap(many((w && this.battle.engines?.find?.((q) => q.id === e.id)?.kind) || 'ram', 1))} stuck in the mud`;
          bad = false;
          break;
        case 'tar':
          t = 'The tar is burning';
          bad = false;
          break;
        case 'pit':
          t = `They fell into a pit in the ${s}`;
          bad = false;
          break;
        case 'rout':
          t = `They are fleeing in the ${s}`;
          bad = false;
          break;
        case 'keep_hit':
          t = 'They are at the keep door';
          break;
        case 'plan':
          if (this.battle.t > 2) {
            t = `They turn to ${(e.why || '').split(': ')[0]}`;
          }
          break;
        case 'leader':
          t = e.red ? 'The Red Lord has fallen' : 'Their captain has fallen';
          bad = false;
          break;
      }
      if (t) {
        this.log.push({ t: this.battle.t, words: t });
        this.ui.happen(e.e + s, t, p, bad);
      }
    }
  }

  // ----- after -----
  finish(won) {
    this.show = null;
    const b = this.battle,
      s = this.session,
      c = this.counts(),
      stopped = !b.over;
    const rep = b.report?.() ?? {};
    this.story = this.tell(won, rep, c, stopped);
    this.stage.end_battle();
    if (this.world.locked) this.world.end_siege();
    s.history.push({ n: this.army.n, name: this.army.name, held: won, killed: c.them0 - c.them - c.run, lost: c.us0 - c.us });
    if (s.history.length > 80) s.history.shift();
    if (won) {
      if (this.world.free) {
        this.world.garrison = { ...s.before.garrison };
      } else {
        const pay = this.world.income(),
          r = this.army.reward;
        this.story.reward = { stone: r.stone, wood: r.wood, gold: r.gold };
        this.story.rent = pay;
        for (const k of RES) this.world.bag[k] += r[k];
        this.world.bag.gold += pay;
        this.losses(rep, c);
        s.siege++;
      }
      s.tries = 0;
      this.world.rev++;
    } else {
      this.world = World.fromDict(s.before);
      s.world = this.world;
    }
    this.battle = null;
    this.state = 'after';
    this.paused = false;
    this.lastSave = this.saves.save(s);
    this.sound.play(won ? 'horn_win' : 'horn_lose', 0.9);
    this.sound.mood('after', 0);
    this.sound.fires(0);
    this.stage.show_world(this.world);
    this.light(won ? 'evening' : 'day', 2.5);
    this.ui.screen('after');
    this.stage.cam.jump({ x: -9, y: 0 }, 58);
    this.ui.tip(won ? 'after' : 'lost');
  }
  // the fallen are gone from the garrison; your lord always gets up again
  losses(rep) {
    const g = this.world.garrison;
    for (const k in g) g[k] = Math.max(0, g[k] - (rep.losses?.[k] || 0));
  }
  // the siege in plain words: [picture, what, why]
  tell(won, rep, c, stopped) {
    const L = [],
      of = (o, skip = []) => Object.entries(o).filter(([k, n]) => n > 0 && !skip.includes(k)),
      split = (t) => {
        const i = t.indexOf(': ');
        return i < 0 ? [t, ''] : [t.slice(0, i), cap(t.slice(i + 2)) + '.'];
      };
    const plans = rep.plans.filter((p) => p.why),
      first = plans.find((p) => p.main) ?? plans[0],
      last = plans.findLast((p) => p.res === 'it worked') ?? plans.findLast((p) => p.main && p.target !== first?.target);
    if (first) {
      const [a, b] = split(first.why);
      L.push(
        a.startsWith('an open way') ? ['flag', `They found ${a}`, 'No wall stood in their way. Close the gap.'] : ['flag', `They came at ${a}`, b],
      );
    }
    if (last && last !== first) {
      const [a, b] = split(last.why);
      const open = a.startsWith('an open way');
      if (a !== split(first.why)[0] && !(open && first.why.startsWith('an open way')))
        L.push(open ? ['ram', `Then they found ${a}`, b] : ['ram', `Then they turned to ${a}`, b]);
    }
    const moat = rep.broke.filter((b) => b.what.includes(' of moat')).reduce((n, b) => n + parseInt(b.what), 0),
      fell = rep.broke.filter((b) => !b.what.includes(' of moat')),
      names = [...new Set(fell.map((b) => b.what))];
    const by = [...new Set(fell.map((b) => b.how))];
    if (fell.length)
      L.push([
        'hammer',
        `Broken: ${names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : list(names)}`,
        `By ${list(by.slice(0, 3))}.${moat ? ` They also filled ${moat} ${moat === 1 ? 'tile' : 'tiles'} of moat.` : ''}`,
      ]);
    else L.push(['wall', 'Nothing fell down', moat ? `But they filled ${moat} ${moat === 1 ? 'tile' : 'tiles'} of moat.` : '']);
    const kills = of(rep.kills, ['captured']).sort((a, b) => b[1] - a[1]),
      top = rep.best[0];
    if (kills.length)
      L.push([
        {
          spears: 'spear',
          swords: 'swords',
          tar: 'tar',
          pits: 'pit',
          'fire pots': 'firepot',
          'giant crossbows': 'crossbow',
          'stone throwers': 'thrower',
        }[kills[0][0]] ?? 'archer',
        `Most fell to ${kills[0][0].startsWith('your') ? '' : 'your '}${kills[0][0]}: ${kills[0][1]} of ${rep.dead}`,
        top && top.kills > 1 ? `The best place was ${top.name}, with ${top.kills}.` : '',
      ]);
    else L.push(['archer', 'None of them fell', '']);
    const lost = of(rep.losses, ['lord']),
      n = lost.reduce((a, [, v]) => a + v, 0);
    if (won)
      L.push([
        'men',
        n ? `You lost ${list(lost.map(([k, v]) => `${v} ${many(k, v)}`))}` : 'You lost no one',
        n ? (this.world.free ? 'In Free Build they come back.' : 'Hire more under Soldiers.') : '',
      ]);
    const ran = rep.fled;
    return {
      won,
      stopped,
      lines: L,
      reward: null,
      title: stopped ? 'You stopped the siege' : won ? 'Your castle held' : 'The keep has fallen',
      line: stopped
        ? `${c.them + c.run} of ${c.them0} were still fighting.`
        : won
          ? `${rep.came} came. ${rep.dead} fell${ran > 0 ? ` and ${ran} ran home` : ''}.`
          : `${rep.came} came and ${rep.dead} fell, but the rest got through your door.`,
    };
  }
  next() {
    if (this.state === 'after') this.enterBuild(false);
  }

  // ----- saving and settings -----
  async saveNow() {
    if (this.camp && this.session) {
      if (this.camp.c.over === 'lost') return true;
      const ok = await this.saves.save(this.session);
      if (!ok) this.ui.say('The game could not be saved. Is the disk full?', true);
      return ok;
    }
    if (!this.session || this.state === 'title' || this.state === 'siege') {
      await this.saves.line;
      return true;
    }
    this.session.world = this.world;
    const ok = await this.saves.save(this.session);
    if (!ok) this.ui.say('The castle could not be saved. Is the disk full?', true);
    return ok;
  }
  set(k, v) {
    this.settings[k] = v;
    if (k === 'tips' && v) this.settings.seen = [];
    saveSettings(this.saves.store, this.settings);
    this.sound.set_volumes(this.settings);
    this.ui.settings(k);
  }
  light(n, sec) {
    this.stage.set_light(n, sec);
    this.sound.set_air(n === 'night', n === 'rain');
  }
}
