// The general (docs/full/war.md 7 and 8.2): one battle, three ways to be there. Leave, watch and lead are the same Battle, the same plan, the same dice.
// With a plan its Script (strategy.js) says who does what, once a second; he adds how fast he sees and acts, the reserve, the powers, the way home, and the questions. Without a plan he IS the old Tactics.
// Skill 1 to 10 changes when and how well he decides, never how hard anybody strikes.
//   groups with g.by === 'you' are yours: he leaves them alone, and takes back who stands idle under fire
//   moments: he asks two or three times. Event {e:'moment', id, z, until, best, text, a, b, side, p}; answer {do:'moment', id, a: 0 | 1}; silence = he decides
//   question() = what stands on the screen now, b.choices = what was chosen, by whom, and how it stood
// The orders of the campaign (fight, take, give, moment) stand at the end; the doors into a running battle are in far.js.
import { heads } from './units.js';
import './world.js'; // first: piece.js and world.js need each other, and only this way round does it load on its own
import { V, dist, clamp } from './piece.js';
import { Tactics, STYLE } from './tactics.js';
import { Script, STRATS } from './strategy.js';
import * as Powers from './powers.js';
import { duel_answer, marshal_at } from './leaders.js';
import { KIN, old_words } from './leaf.js';

// What stands higher up and must not be imported from here (a battle loads this file): the doors of far.js, and who sits in the council (save.js).
// var and a function, because far.js may fill it before this line runs
var up = { fight_begin: null, fight_order: null, mode_of: () => 'me', skill_of: () => 0, ...up };
export function general_knows(o) {
  up = Object.assign(up || {}, o);
}

// By skill, in between straight lines. wait: seconds until he acts on what he sees. doubt: how often he takes the worse of two answers. beat: seconds between two new orders to the same men.
export const GEN = {
  at: [1, 3, 5, 7, 10],
  wait: [7, 5.5, 4, 2.5, 1],
  doubt: [0.35, 0.25, 0.16, 0.08, 0],
  beat: [5, 4, 3, 2, 1],
  late: [16, 11, 6, 3, 0], // seconds more until he sends his reserve
  calm: [16, 11, 8, 7, 4], // seconds between two looks at whether his bows still shoot: after 8 the script moves them up, after 16 they run in with knives
  none: 3, // nobody leads
  ask: { most: 3, apart: 25, secs: 6, from: 8 },
  idle: 25, // seconds one of your groups stands under fire before he takes it back
  leave: 0.35,
};
export const by_skill = (row, k) => {
  const A = GEN.at;
  k = clamp(k, 1, 10);
  let i = 0;
  while (i < A.length - 2 && k > A[i + 1]) i++;
  return row[i] + ((row[i + 1] - row[i]) * (k - A[i])) / (A[i + 1] - A[i]);
};
// [what he says, first answer, second answer]
export const MOMENTS = {
  gap: ['{Their} is wavering.', 'Send the reserve', 'Keep it back'],
  break: ['{Our} gives way.', 'Reserve to them', 'Fall back in order'],
  round: ['Their shooters stand alone.', 'Riders at them', 'Guard our own side'],
  wall: ['The wall is down.', 'Everybody in', 'Shoot first, then in'],
  sally: ['Their engine has few guards.', 'Run out', 'Stay on the walls'],
  chase: ['They run.', 'After them', 'Hold the ground'],
  lost: ['We are losing this.', 'Fight on', 'Take them home'],
  fire: ['They are close to our men.', 'Fire now', 'Wait'],
  duel: ['Their leader calls ours out.', 'Fight', 'Refuse'],
};
const PART = { L: 'left', M: 'middle', R: 'right' },
  GROUPS = {
    front: ['FL', 'FC', 'FR', 'S1', 'S2', 'P1', 'P2', 'P3'],
    back: ['BL', 'BC', 'BR', 'G1'],
    wings: ['WL', 'WR'],
  },
  no = (why) => ({ ok: false, why }),
  hero = (g) => g.kind.startsWith('hero_'),
  // shaken and breaking, by the steps of ranged.js where they are counted, else by what is left of a group's spirit
  mood = (g) => (g.mood !== undefined ? g.mood : g.nerve < 0.25 * g.nerve0 ? 2 : g.nerve < 0.5 * g.nerve0 ? 1 : 0),
  soft = (g) => g.state === 'back' || mood(g) > 0 || g.alive < g.n0 * 0.6;

export class General extends Tactics {
  constructor(b, side, { style = '', skill = GEN.none, plan = null } = {}) {
    super(b, side, typeof style === 'string' ? style : style.from || '');
    this.skill = clamp(skill || GEN.none, 1, 10);
    this.plan = plan;
    if (!plan) return;
    if (typeof style === 'object') this.s = { ...this.s, ...style };
    this.wise = this.skill >= 5;
    this.stays = true; // when to go home is a question of the plan
    this.wait = by_skill(GEN.wait, this.skill);
    this.beat = Math.max(1, Math.round(by_skill(GEN.beat, this.skill)));
    this.script = new Script(b, side, plan, { skill: this.skill });
    this.script.lag = this.wait;
    this.script.leave = () => false; // see _leave
    this.n = 0;
    this.left = new Map(); // group -> its order when he last looked
    this.known = new Set(); // groups he has seen: who is not in it came later
    this.back = 0;
    this.asked = [];
    this.now = null; // the question that stands: {id, until, best, own, ...}
    this.last = -99;
    this.wants = {}; // reason -> second from which it has stood
    this.idle = new Map();
    b.choices ||= [];
  }

  // ---------------------------------------------------------------- who is there
  all() {
    return super.mine();
  }
  // Groups the player has taken for himself are not his to lead.
  mine() {
    return super.mine().filter((g) => g.by !== 'you');
  }
  led() {
    return this.mine().filter((g) => g.state !== 'back');
  }
  // A slow general: the same men hear something new from him only every few seconds.
  tell(gs, o, key) {
    if (this.plan && this.beat > 1 && !key?.startsWith?.('out')) gs = gs.filter((g) => (this.n + g.id) % this.beat === 0 || !this.told.has(g.id));
    if (gs.length) super.tell(gs, o, key);
  }
  whole(M) {
    return this.plan ? this.all() : M;
  }
  zone(g) {
    return g.zone || (this.b._cls(g) === 4 ? 'WR' : 'FC');
  }
  who(w, L = this.led()) {
    return L.filter((g) => !hero(g) && (w === 'all' || GROUPS[w].includes(g.zone)));
  }
  does(g) {
    return this.script.duty.get(g.id)?.do || '';
  }
  reserve() {
    return this.led().filter(
      (g) => g.zone === 'RS' && !hero(g) && g.busy < 0.15 && !['attack', 'charge', 'plug', 'storm', 'in', 'drop'].includes(this.does(g)),
    );
  }
  // From our middle to theirs, and across it to our right.
  axis(F = this.foes()) {
    const L = this.all(),
      c = this.middle(L.length ? L : [{ p: V(0, 0), alive: 1 }]),
      e = this.middle(F.length ? F : [{ p: V(0, 0), alive: 1 }]),
      d = this.b._to(c, e);
    return { c, e, d, r: V(-d.y, d.x) };
  }
  // Left, middle or right of the enemy, as we look at him.
  part(g, A) {
    const v = (g.p.x - A.e.x) * A.r.x + (g.p.y - A.e.y) * A.r.y;
    return v > 7 ? 'R' : v < -7 ? 'L' : 'M';
  }
  share(s) {
    let n = 0,
      a = 0;
    for (const g of this.b.groups)
      if (g.side === s) {
        n += g.n0 * heads(g.kind);
        if (g.state !== 'rout' && !g.quit) a += g.alive * heads(g.kind);
      }
    return n ? a / n : 0;
  }
  even() {
    return this.power(this.all()) / Math.max(1, this.power(this.foes()));
  }

  // ---------------------------------------------------------------- once a second
  tick() {
    if (!this.plan) return super.tick();
    const b = this.b;
    if (b.over !== '' || !this.all().length) return;
    if (!this.n++) for (const g of this.all()) this.known.add(g.id);
    this._idle();
    if (this.foes().length) this._question();
    // g.aimed = when he last saw them shoot (g.shot is when they were shot at). A poor general looks away too long, thinks they have run dry and sends them in.
    const calm = Math.max(1, Math.round(by_skill(GEN.calm, this.skill)));
    for (const g of this.led())
      if ((this.n + g.id * 5) % calm === 0 && !g.engine && b._cls(g) === 0 && g.men.some((i) => b.act[i] < 10 && b.cool[i] > b.t)) g.aimed = b.t;
    this.script.tick(this);
    // whom you told to storm: the way and the tools stay their business (field.js)
    if (this.side === 1 && b.home && b.hot) {
      const L = super.mine().filter((g) => g.by === 'you' && g.bid === 'any');
      if (L.length) b._storm_on(L);
    }
    if (this.foes().length) {
      this._late_reserve();
      this._buttons();
      this._leave();
    }
    for (const g of this.mine()) this.left.set(g.id, g.order);
  }
  // What some of his men shall do from now on, in the words of the scripts.
  give(gs, act, x = '') {
    if (gs.length) this.script.give(gs, act, x);
  }
  // His own orders, also when he gives them because of a word of yours: they do not make a group yours.
  own(fn) {
    const b = this.b,
      was = b._mind;
    b._mind = true;
    fn();
    b._mind = was;
  }
  joined(gs) {
    super.joined(gs);
    if (this.plan) this.own(() => this._joined(gs));
  }
  // New men go where the script sends them. Those you gave back go on with what they were told.
  _joined(gs) {
    const fresh = gs.filter((g) => !this.known.has(g.id));
    for (const g of gs) {
      this.known.add(g.id);
      this.idle.delete(g.id);
      if (g.order !== this.left.get(g.id)) this.told.delete(g.id); // who still does what he told them is not told again: a ram would begin anew
    }
    if (fresh.length) this.script.joined(fresh);
  }
  // One of yours who stands still under fire and is not told anything: he takes them back.
  _idle() {
    const b = this.b;
    if (this.side !== b.you) return;
    for (const g of super.mine()) {
      if (g.by !== 'you') continue;
      const hit = b.t - Math.max(g.shot, g.hurt_t) < 4,
        o = g.order,
        still = !g.way && g.busy < 0.1 && (o.done || o.do === 'hold');
      const n = still ? (this.idle.get(g.id) || 0) + (hit ? 1 : 0) : 0;
      this.idle.set(g.id, n);
      if (n < GEN.idle) continue;
      g.by = '';
      this.joined([g]);
      b.events.push({ e: 'gave_back', group: g.id, side: this.side, p: V(g.p.x, g.p.y) });
    }
  }

  _tell(gs, o) {
    return gs.length ? this.b.order({ ...o, groups: gs.map((g) => g.id) }, this.side) : no('');
  }
  open() {
    return !!this.b.home && this.script.breached();
  }

  // ---------------------------------------------------------------- the reserve and the four powers
  // The reason must have stood as long as he needs to see it.
  stood(id, is, more = 0) {
    if (!is) {
      this.wants[id] = 0;
      return false;
    }
    this.wants[id] ||= this.b.t;
    return this.b.t - this.wants[id] >= this.wait + more;
  }
  power_of(id, o = {}) {
    if (!Powers.power_ready(this.b, this.side, id)) return false;
    return !!this.b.order({ do: 'power', power: id, ...o }, this.side)?.ok;
  }
  // The reserve goes to a place: as the power where there is one, else at a run.
  send(at) {
    const R = this.reserve();
    if (!R.length) return false;
    const e = this.near(at || this.middle(this.all()), this.foes());
    const go = this.power_of('reserve', { groups: R.map((g) => g.id), p: at, group: e?.id });
    this.give(R, this.b.home ? (this.side ? 'storm' : 'yard') : 'charge', this.b.home && this.side ? 0 : 'side');
    if (!go && e && !this.b.home) this._tell(R, { do: 'charge', group: e.id });
    return true;
  }
  _weak_of_ours() {
    return this.b.groups
      .filter(
        (g) =>
          g.side === this.side &&
          g.n0 > 1 &&
          this.zone(g) !== 'RS' &&
          g.alive &&
          g.state !== 'rout' &&
          !g.quit &&
          soft(g) &&
          (g.busy > 0.1 || g.state === 'back'),
      )
      .sort((x, y) => x.nerve - y.nerve || x.id - y.id)[0];
  }
  _late_reserve() {
    if (!this.reserve().length || this.now?.id === 'break' || this.now?.id === 'gap' || this.kept_ > this.b.t) return;
    const w = this._weak_of_ours(),
      alone = !this.all().some((g) => this.zone(g) !== 'RS' && !hero(g) && this.b._cls(g) > 0);
    if (alone || this.stood('reserve', !!w, by_skill(GEN.late, this.skill))) this.send(w?.p);
  }
  // Rally from skill 1, charge from 3, the reserve at the right moment from 5, the fourth button from 7. powers.js says how good a moment it is (wish: 1 and more = do it).
  _buttons() {
    const b = this.b,
      s = this.side,
      K = this.skill,
      four = K >= 7 ? b.powers?.(s)?.[3] : null,
      ids = ['rally', 'charge', 'reserve'].slice(0, K >= 5 ? 3 : K >= 3 ? 2 : 1);
    for (const id of four ? [...ids, four.id] : ids) {
      if (id === 'reserve' && (this.now?.id === 'break' || this.now?.id === 'gap' || this.kept_ > b.t)) continue;
      const w = this._wish(id);
      if (!this.stood('p_' + id, !!w && w.v >= 1, b.hand_ && s === b.you ? 8 : 0)) continue; // whoever presses himself has the first eight seconds
      if (id === 'reserve') this.send(this._weak_of_ours()?.p);
      else if (id === four?.id && four.strike && w.p && this._close(w.p) && !this._may(id, w)) continue;
      else this.power_of(id, { ...(w.groups && id !== 'charge' ? { groups: w.groups } : null), p: w.p });
      this.wants['p_' + id] = 0;
    }
  }
  // {v, p?, groups?}: how good a moment it is for a power, null while it is not ready.
  _wish(id) {
    return Powers.power_ready(this.b, this.side, id) ? Powers.wish?.(this.b, this.side, id) || { v: 0 } : null;
  }
  // A strike so near that it may hit our own men: asked once. "Wait" holds for the whole fight, until they are clear of it.
  _may(id, w) {
    if (this.now || this.hold_) return false;
    const best = w.v >= 1.5 ? 0 : 1;
    if (!this.asked.includes('fire')) {
      if (this._ask('fire', best, { power: id, p: w.p })) return false;
      if (this.asked.length < GEN.ask.most) return false; // he may ask soon
    }
    return !best;
  }
  _close(p) {
    return this.all().some((g) => dist(g.p, p) < 12);
  }

  // ---------------------------------------------------------------- moments: a line with two buttons
  _leave() {
    const b = this.b,
      s = this.side,
      L = this.plan.leave ?? GEN.leave;
    if (!L || (b.home && s === 0) || this.stay_ || this.now || b.t < 20) return;
    if (this.share(s) >= L || this.even() > 0.8) return;
    if (this.asked.includes('lost') || !this._ask('lost', 1, {})) b.leave(s);
  }
  _ask(id, best, more) {
    const b = this.b,
      G = GEN.ask;
    if (this.now || (id !== 'lost' && id !== 'duel' && (this.asked.length >= G.most || b.t - this.last < G.apart))) return false;
    const own = b.rnd() < by_skill(GEN.doubt, this.skill) ? 1 - best : best,
      p = more.p || more.e?.p || more.g?.p || this.axis().c;
    this.asked.push(id);
    this.last = b.t;
    this.now = { id, until: b.t + G.secs, best, own, ...more, p: V(p.x, p.y), z: more.z || (more.g ? this.zone(more.g) : '') };
    // a village without a wall: he decides without a word (all else, also the seconds he thinks, stays as it was)
    if (id === 'wall' && !this._fell()) this.now.mute = true;
    if (this.side === b.you && this.plan.ask !== false && !this.now.mute) b.events.push({ e: 'moment', side: this.side, ...this.question() });
    return true;
  }
  // Their leader calls ours out (leaders.js). False: not now.
  duel_ask(best, more) {
    return this._ask('duel', best, more);
  }
  question() {
    const q = this.now;
    if (!q || q.mute || this.plan?.ask === false) return null;
    const [text, a, b] = MOMENTS[q.id].map((t) => old_words(t, this.b.age || 1));
    return {
      id: q.id,
      z: q.z,
      until: q.until,
      best: q.own,
      ...(q.odds !== undefined && { odds: q.odds }),
      text: (q.text || (q.id === 'wall' ? this._way_in(text) : text))
        .replace('{Their}', 'Their ' + (PART[q.part] || 'line'))
        .replace('{Our}', 'Our ' + this._words(q.z)),
      a,
      b,
      p: q.p,
    };
  }
  // what lies open: many a village has no wall that could fall
  _way_in(text) {
    return this._fell() === 'gate' ? 'The gate is broken.' : text;
  }
  _fell() {
    const L = (this.b.broke || []).map((x) => this.b.w.pieces.get(x.id)?.kind);
    return L.includes('wall') || L.includes('tower') ? 'wall' : L.includes('gate') ? 'gate' : '';
  }
  _words(z) {
    return /[FBW]L/.test(z) ? 'left' : /[FBW]R/.test(z) ? 'right' : 'middle';
  }
  // The answer to a moment, {do:'moment', id, a}.
  answer(id, a) {
    if (!this.now || this.now.id !== id) return no('Nobody asked.');
    this.b.word_ = true; // powers.js: your word, not his
    this.own(() => this._act(a ? 1 : 0, 'you'));
    this.b.word_ = false;
    return { ok: true, why: '' };
  }
  _act(a, by) {
    const b = this.b,
      s = this.side,
      q = this.now,
      Q = this.question() || { text: old_words(MOMENTS[q.id][0], b.age || 1) };
    this.now = null;
    if (!q.mute)
      b.choices.push({
        t: Math.round(b.t),
        id: q.id,
        a,
        by,
        side: s,
        text: Q.text,
        did: old_words(MOMENTS[q.id][1 + a], b.age || 1),
        line: [this.share(0), this.share(1)].map((v) => Math.round(v * 100) / 100),
      });
    if (!q.mute) b.events.push({ e: 'answer', id: q.id, a, by, side: s });
    const his = q.g?.alive && q.g.by !== 'you' && q.g.state !== 'rout' && !q.g.quit, // still there, and still his to lead
      front = this.who('front'),
      riders = this.led().filter((g) => b._cls(g) === 4 && g.busy < 0.3);
    if (by === 'you' && !['duel', 'lost'].includes(q.id)) Powers.answered?.(b, s, q.p, a === q.best);
    switch (q.id) {
      case 'gap':
        if (!a) this.send(q.p);
        else this.kept_ = b.t + 20;
        break;
      case 'break':
        if (!a) this.send(q.p);
        else if (his) this.give([q.g], 'back', 10);
        break;
      case 'round':
        if (!a) this.give(riders, 'charge', 'shot');
        else this.give(riders, 'guard');
        break;
      case 'wall':
        if (!a) this.give(this.who('all'), 'in');
        else {
          this.give(front, 'near', 0);
          this.give(
            this.who('all').filter((g) => b._cls(g) === 0 && !g.engine),
            'batter',
            0,
          );
          this.in_ = b.t + 20;
        }
        break;
      case 'sally':
        if (!a && his) this.give([q.g], 'sally', 40);
        break;
      case 'chase':
        if (!a) this.give(this.who('all'), 'attack');
        else this.give(front.concat(this.who('back')), 'guard');
        break;
      case 'duel':
        duel_answer(b, s, a);
        break;
      case 'lost':
        if (a) b.leave(s);
        else this.stay_ = true;
        break;
      case 'fire':
        if (!a) this.power_of(q.power, { p: q.p });
        else this.hold_ = true;
    }
  }
  _question() {
    const b = this.b,
      s = this.side,
      q = this.now;
    if (q) {
      if (b.t >= q.until) this._act(q.own, 'general');
      return;
    }
    if (this.in_ && b.t > this.in_) {
      this.in_ = 0;
      this.give(this.who('all'), 'in');
    }
    if (b.t < GEN.ask.from || this.asked.length >= GEN.ask.most || b.t - this.last < GEN.ask.apart) return;
    const has = (id) => this.asked.includes(id),
      F = this.foes(),
      A = this.axis(F),
      R = this.reserve(),
      even = this.even(),
      storm = b.home && s === 1,
      hold = b.home && s === 0;
    if (!has('chase') && !hold && !storm && b.groups.some((g) => g.side !== s && g.state === 'rout' && g.alive) && this.share(1 - s) < 0.5)
      return void this._ask('chase', even > 1.1 ? 0 : 1, {});
    if (storm) {
      if (!has('wall') && b.t > 20 && !this.was_open && this.open())
        return void this._ask('wall', b.own.length > this.led().reduce((n, g) => n + g.alive, 0) * 0.5 ? 1 : 0, { p: b.door });
      return;
    }
    if (hold) {
      if (has('sally')) return;
      const e = F.find((g) => g.engine && g.kind !== 'ladder' && dist(g.p, b.door) < 34 && F.filter((h) => h !== g && dist(h.p, g.p) < 9).length < 2),
        g =
          e &&
          this.led()
            .filter((x) => !x.free && x.alive > 5 && (b._cls(x) === 2 || b._cls(x) === 4))
            .sort((x, y) => y.alive - x.alive || x.id - y.id)[0];
      // out only at those who are alone: everybody of theirs who stands near counts
      if (g) this._ask('sally', g.alive > 1.2 * b._around(e.p, 12).length ? 0 : 1, { g, e, z: this.zone(g) });
      return;
    }
    const w = this._weak_of_ours();
    if (!has('break') && w && R.length && w.busy > 0.1) return void this._ask('break', even > 0.35 ? 0 : 1, { g: w });
    if (!has('gap') && R.length) {
      const e = F.filter((g) => !hero(g) && !g.engine && b._cls(g) !== 0 && g.busy > 0.1 && soft(g)).sort(
        (x, y) => x.nerve - y.nerve || x.id - y.id,
      )[0];
      if (e) return void this._ask('gap', even > 0.9 ? 0 : 1, { e, part: this.part(e, A) });
    }
    if (!has('round')) {
      const horse = this.led().filter((g) => b._cls(g) === 4 && g.busy < 0.15 && g.alive > 2),
        shy =
          horse.length &&
          F.find(
            (g) =>
              b._cls(g) === 0 && !g.engine && g.busy < 0.2 && g.alive > 3 && !F.some((h) => b._cls(h) === 1 && h.busy < 0.2 && dist(h.p, g.p) < 11),
          );
      if (shy) {
        const threat = F.some((h) => b._cls(h) === 4 && h.busy < 0.2 && this.who('back').some((q) => dist(q.p, h.p) < 16));
        this._ask('round', threat ? 1 : 0, { e: shy, g: horse[0] });
      }
    }
  }
}

// ---------------------------------------------------------------- test players who lead
// Call it once a second with the battle; it gives its orders through b.order like a person. M = its memory, {} at first.
//   'leader': what the page offers him: the answer that glows, and each of the four powers when it glows; his groups stay with the general.
//      With letters in M.x he also moves groups by hand: r reserve, h riders, f foot, a bows, b step back, w all in. Measured over 200 fights: that no longer adds anything · 'clumsy': any order to one group every ten seconds, any answer
export function lead_bot(b, style = 'leader', M = {}) {
  const s = b.you,
    mind = b.minds[s];
  if (b.over !== '' || s < 0 || !mind) return M;
  const q = mind.question?.(),
    L = b.groups.filter((g) => g.side === s && g.alive > 0 && g.state !== 'rout' && g.state !== 'back' && !g.quit),
    F = b.groups.filter((g) => g.side !== s && g.alive > 0 && g.state !== 'rout' && !g.quit);
  M.n = (M.n || 0) + 1;
  if (!L.length || !F.length) return M;
  const say = (gs, o) => gs.length && b.order({ ...o, groups: gs.map((g) => g.id) }, s);
  if (style === 'clumsy') {
    let r = (M.seed = Math.imul((M.seed || 7) + M.n, 1103515245) & 0x7fffffff);
    const any = (n) => ((r = (Math.imul(r, 48271) + 11) & 0x7fffffff), (r >> 8) % n);
    if (q) b.order({ do: 'moment', id: q.id, a: any(2) }, s);
    if (M.n % 10) return M;
    const gs = [L[any(L.length)]],
      o = [
        { do: 'attack', group: F[any(F.length)].id },
        { do: 'charge', group: F[any(F.length)].id },
        { do: 'go', p: V(any(80) - 40, any(80) - 40) },
        { do: 'hold' },
        { do: 'back' },
      ][any(5)];
    say(gs, o);
    return M;
  }
  const busy = L.filter((g) => g.busy > 0.15),
    near = (p, G) => G.slice().sort((x, y) => dist(x.p, p) - dist(y.p, p) || x.id - y.id)[0],
    power = (G) => mind.power(G),
    even = power(L) / Math.max(1, power(F)),
    foot = (g) => !g.engine && !hero(g) && b._cls(g) > 0 && b._cls(g) < 4;
  if (q)
    b.order(
      {
        do: 'moment',
        id: q.id,
        a: q.best, // the answer that glows
      },
      s,
    );
  for (const w of b.powers?.(s) || []) if (w.ok && w.good && !(w.id === 'reserve' && M.x?.includes('r'))) b.order({ do: 'power', power: w.id }, s); // the gold line
  if (b.home) return M; // at walls he leaves the storm to the general
  // Whoever has done what he was told goes back to the general.
  const back = L.filter((g) => {
    const h = b.groups[g.target],
      gone = !h || !h.alive || h.state === 'rout' || h.state === 'back';
    return g.by === 'you' && b.t - (M[g.id] || 0) > 3 && (g.order.done || (['charge', 'attack'].includes(g.order.do) && gone));
  });
  say(back, { do: 'give' });
  M.met = (M.met || 0) + (busy.length > 1 ? 1 : 0); // how long the lines have been at it
  const X = M.x || '',
    order = (gs, o) => {
      say(gs, o);
      for (const g of gs) M[g.id] = b.t;
    };
  // the reserve: not before the lines have met, then to the first of ours who bends, else against the first of theirs who does
  const R = L.filter((g) => g.zone === 'RS' && !hero(g) && g.busy < 0.1 && !M['r' + g.id]);
  if (X.includes('r') && R.length && M.met > 8) {
    const low = (G) => G.sort((x, y) => x.nerve - y.nerve || x.id - y.id)[0],
      weak = low(F.filter((g) => g.busy > 0.1 && mood(g) > 0 && !g.engine)),
      bent = low(L.filter((g) => g.zone !== 'RS' && g.busy > 0.1 && mood(g) > 0)),
      at = weak || bent;
    if (at) {
      const e = near(at.p, F);
      if (!b.order({ do: 'power', power: 'reserve', p: V(at.p.x, at.p.y) }, s)?.ok) order(R, { do: 'charge', group: e.id });
      for (const g of R) M['r' + g.id] = 1;
    }
  }
  // riders into the back of men who are in a fight, out again, and in again
  if (X.includes('h') && M.met > 4)
    for (const g of L) {
      if (b._cls(g) !== 4 || g.engine || g.zone === 'RS') continue;
      const T = (M['h' + g.id] ||= { t: -99, in: 0 });
      if (g.busy > 0.2) {
        const h = b.groups[g.target];
        if (++T.in > 5 && h && h.alive > 4 && mood(h) < 2) {
          const o = b._to(h.p, g.p);
          order([g], { do: 'go', p: V(clamp(g.p.x + o.x * 13, -57, 57), clamp(g.p.y + o.y * 13, -57, 57)), run: true });
          T.in = 0;
          T.t = b.t;
        }
        continue;
      }
      if (b.t - T.t < 5) continue;
      const prey = F.filter((h) => !h.engine && h.busy > 0.15).sort((x, y) => dist(x.p, g.p) - dist(y.p, g.p) || x.id - y.id)[0];
      if (!prey) continue;
      const side = dist(g.p, prey.p) > 26 ? b.order({ do: 'round', groups: [g.id] }, s) : null;
      if (side?.ok) M[g.id] = b.t;
      else order([g], { do: 'charge', group: prey.id });
      T.t = b.t + (side?.ok ? 12 : 0);
    }
  // bows: all at the one who is nearest to giving way
  if (X.includes('a') && M.n % 4 === 0) {
    const bows = L.filter((g) => !g.engine && b._cls(g) === 0 && g.busy < 0.1);
    for (const g of bows) {
      const h = F.filter((x) => !x.engine && dist(x.p, g.p) < b._range(g) * 0.95).sort(
        (x, y) => x.nerve / x.nerve0 - y.nerve / y.nerve0 || x.id - y.id,
      )[0];
      if (h && g.focus !== h.id) order([g], { do: 'loose', group: h.id });
    }
  }
  // who is about to break steps out of it while others stand beside him
  if (X.includes('b'))
    for (const g of L)
      if (foot(g) && mood(g) === 2 && g.alive > 4 && !M['b' + g.id] && busy.length > 2) {
        order([g], { do: 'back' });
        M['b' + g.id] = 1;
      }
  // clearly stronger: everybody in
  if (X.includes('w') && M.met > 10 && even > 1.25 && M.n % 5 === 0)
    for (const g of L) {
      if (!foot(g) || g.busy > 0.1 || g.by === 'you') continue;
      const e = near(g.p, F);
      if (dist(e.p, g.p) < 40) order([g], { do: 'charge', group: e.id });
    }
  // foot of ours who has nobody before him turns into the side of the nearest fight
  if (X.includes('f') && M.met > 4 && M.n % 3 === 0)
    for (const g of L) {
      if (!foot(g) || g.busy > 0.1 || g.zone === 'RS') continue;
      const e = near(
        g.p,
        F.filter((h) => h.busy > 0.15 && !h.engine),
      );
      if (e && dist(e.p, g.p) < 26 && (g.target !== e.id || g.order.done)) order([g], { do: 'charge', group: e.id });
    }
  return M;
}

// ---------------------------------------------------------------- the campaign
// Who leads a side: a hero on the field, else your general (council), else nobody much. {name, skill, who}
const HEROES = { ysolt: 8, wren: 6, bram: 5 };
export function general_of(c, f, s) {
  const o = f.owner[s],
    h = f.a[s].map((id) => c.heroes?.get(c.armies.get(id)?.hero)).find(Boolean);
  if (o === 'you') {
    const pid = c.council?.seat?.war,
      id = typeof pid === 'object' ? pid?.who : pid,
      m =
        id && up.mode_of(c, 'war') !== 'me'
          ? { name: c.folk?.get(id)?.name || c.heroes?.get(id)?.name || 'Your general', skill: up.skill_of(c, id, 'war') || GEN.none, who: id }
          : null,
      kin = f.a[s].map((id) => KIN.leader_in(c, id)).find(Boolean), // somebody of your house rides with them (heirs.js)
      x = h ? { name: h.name, skill: clamp((h.lead ?? HEROES[h.id] ?? 5) + ((h.level || 1) - 1) / 2, 1, 10), who: h.id } : null;
    if (kin && kin.skill >= Math.max(x?.skill || 0, m?.skill || 0)) return { name: kin.name, skill: kin.skill, who: kin.id };
    return x && (!m || x.skill >= m.skill) ? x : m || { name: 'The oldest sergeant', skill: GEN.none, who: '' };
  }
  const l = c.lords?.get(o);
  if (!l) return { name: '', skill: 2, who: '' };
  const m = marshal_at(c, f, s); // he leads only where he is
  return { name: m?.name || l.name || '', skill: m?.skill || { easy: 3, normal: 5, hard: 7 }[c.level] || 5, who: o };
}
const yours = (c, cmd) => {
  const id = cmd.fight ?? (cmd.do === 'fight' ? cmd.id : undefined),
    L = c.fights.filter((f) => f.owner.includes('you'));
  return id !== undefined
    ? L.find((f) => f.id === id)
    : L.find((f) => f.how === 'lead') || L.find((f) => f.how === 'watch') || L.find((f) => f.far) || L[0];
};
const inside = (make) => (c, cmd, by) => {
  const f = yours(c, cmd);
  if (by !== 'you' || !f) return no('You are not in a fight.');
  if (!f.far) return no('It has not begun yet.');
  const o = make(cmd, f);
  return typeof o === 'string' ? no(o) : { ok: true, act: () => up.fight_order(c, f, o) };
};
export const GENERAL_ops = {
  weight: { fight: 2, moment: 2, take: 0, give: 0 },
  // Answers a fight that waits, or changes the way later. plan: another one than the general's, only before it begins.
  fight(c, cmd, by) {
    const f = yours(c, cmd);
    if (by !== 'you' || !f) return no('That fight is over.');
    if (!['lead', 'watch', 'leave'].includes(cmd.how)) return no('Lead, watch or leave it to the general?');
    if (cmd.plan && STRATS[cmd.plan.strat]?.quiet) return no('They stand face to face already. Call them back, or choose how they fight.');
    if (cmd.plan && !f.wait) return no('It has begun. Now you can only give orders.');
    return {
      ok: true,
      act: () => {
        f.how = cmd.how;
        if (f.wait) up.fight_begin(c, f, cmd.plan);
        else if (cmd.how !== 'lead' && f.far) up.fight_order(c, f, { do: 'give', groups: 'all' });
      },
    };
  },
  take: inside((cmd) => (cmd.groups === 'all' || cmd.groups?.length ? { do: 'take', groups: cmd.groups } : 'Choose some of your men first.')),
  give: inside((cmd) => (cmd.groups === 'all' || cmd.groups?.length ? { do: 'give', groups: cmd.groups } : 'Choose some of your men first.')),
  moment: inside((cmd) => (typeof cmd.id === 'string' ? { do: 'moment', id: cmd.id, a: cmd.a ? 1 : 0 } : 'Which question?')),
};
