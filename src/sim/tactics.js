// How a lord leads his men in the open: finds good ground, keeps bows behind spears, sends horses round, and breaks off a lost fight.
// Every order goes through Battle.order(), the same door the player has. Once a second. Four styles that fight differently.
import { N, HALF, V, dist, clamp } from './piece.js';
import { WAR } from './defs.js';

const cls = (b) => (g) => b._cls(g);
const WORTH = {
  archer: 11,
  bowman: 10,
  spear: 9,
  footman: 11,
  swords: 20,
  armoured: 26,
  raider: 9,
  knight: 48,
  captain: 30,
  guard: 36,
  redlord: 120,
  lord: 50,
  crew: 3,
  digger: 4,
  mason: 2,
  hero_ysolt: 50,
  hero_bram: 40,
  hero_wren: 45,
  crossbow: 17,
  pike: 12,
  rider: 24,
  scout: 5,
  sapper: 7,
};
// wait: seconds of shooting before the foot goes in · press: how much stronger he must be to leave good ground · near: how close he lets them come
// kite: bows fall back from foot · flank: horses go round (else straight in) · rush: everybody runs in, no line · brave: below this share of their strength he leaves
export const STYLE = {
  // hold: seconds a reserve waits · steps: how often bows give ground · back: his foot gives ground too while the bows still shoot · round: every second band runs round the line at the bows
  // loose: his bows stand far apart under arrows · wall: men who came in a shield wall keep it up to the last steps
  // again: horses who are stuck ride out and charge once more · leave: below this share of their strength he goes home in order
  '': { wait: 18, press: 1.5, near: 8, kite: true, flank: true, rush: false, brave: 0.22 },
  you: { wait: 18, press: 1.5, near: 8, kite: true, flank: true, rush: false, brave: 0.12 }, // your captain, while you do not lead
  // out: when his garrison comes out: how many guards at an engine for one of his men he still dares, and from which second. 0: his gate stays shut
  fen: { out: 0, wait: 70, press: 2.4, near: 6, kite: true, flank: true, rush: false, brave: 0.35, steps: 4, back: true, leave: 0.5 }, // marsh and bows: makes you come to him
  crag: {
    out: 1.1,
    from: 30,
    wait: 26,
    press: 1.8,
    near: 7,
    kite: false,
    flank: true,
    rush: false,
    brave: 0.15,
    hold: 7,
    stand: 24,
    pikes: true,
    leave: 0.3,
  }, // a slow tight line behind his throwers
  vale: {
    out: 1.5,
    from: 15,
    wait: 5,
    press: 1.0,
    near: 12,
    kite: true,
    flank: true,
    rush: false,
    wide: true,
    brave: 0.25,
    again: false,
    leave: 0.4,
  }, // horses on both wings, at once
  ember: { out: 1.3, from: 10, wait: 0, press: 0.7, near: 18, kite: false, flank: true, rush: true, brave: 0.1, round: true, leave: 0.4 }, // everything at a run
  mere: { wait: 30, press: 1.5, near: 7, kite: true, flank: true, rush: false, brave: 0.35, steps: 2, wall: true, out: 1.6, from: 40, leave: 0.35 }, // spears in a wall of shields, bows and crossbows behind, and home before it gets dear
  holt: {
    wait: 60,
    press: 1.6,
    near: 10,
    kite: true,
    flank: true,
    rush: false,
    brave: 0.35,
    steps: 5,
    back: true,
    loose: true,
    out: 1.4,
    from: 20,
    leave: 0.45,
  }, // bows far apart that keep stepping back
  tor: { wait: 0, press: 1.2, near: 6, kite: false, flank: false, rush: false, brave: 0.08, out: 1.2, from: 25, leave: 0.12 }, // few, in mail: straight in, and they stay
};

export class Tactics {
  constructor(b, side, style) {
    this.b = b;
    this.side = side;
    this.s = STYLE[style] || STYLE[''];
    this.name = STYLE[style] && style !== 'you' ? style : '';
    this.wise = !!this.name && !b.sides[side].plain; // the lords have learned their trade (from day six on)
    this.mode = 'form';
    this.since = 0;
    this.spot = null;
    this.told = new Map();
    this.shot_at = 0;
    this.sally = null;
    this.tired_of = 0;
  }
  mine() {
    return this.b.groups.filter((g) => g.side === this.side && g.alive > 0 && g.state !== 'rout' && !g.quit);
  }
  foes() {
    return this.b.groups.filter((g) => g.side !== this.side && g.alive > 0 && g.state !== 'rout' && !g.quit);
  }
  // Whose strength counts when he weighs himself against them (general.js).
  whole(M) {
    return M;
  }
  power(gs) {
    let v = 0;
    for (const g of gs) v += g.alive * (WORTH[g.kind] || 10) * (0.5 + 0.5 * Math.min(1, g.nerve / (g.nerve0 || 0.6)));
    return v;
  }
  // Gives an order unless the group already has it.
  tell(gs, o, key) {
    gs = gs.filter((g) => this.told.get(g.id) !== key || (g.order.do === 'hold' && o.do !== 'hold'));
    if (!gs.length) return;
    for (const g of gs) this.told.set(g.id, key);
    this.b.order({ ...o, groups: gs.map((g) => g.id) }, this.side);
  }
  joined(gs) {
    for (const g of gs) this.told.delete(g.id);
    if (this.mode === 'stand') this.mode = 'form';
  }
  middle(gs) {
    let x = 0,
      y = 0,
      n = 0;
    for (const g of gs) {
      x += g.p.x * g.alive;
      y += g.p.y * g.alive;
      n += g.alive;
    }
    return V(x / Math.max(1, n), y / Math.max(1, n));
  }
  near(p, gs) {
    let best = null,
      bd = Infinity;
    for (const g of gs) {
      const d = dist(g.p, p);
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    return best;
  }
  gap(a, bs) {
    let d = Infinity;
    for (const g of a) for (const e of bs) d = Math.min(d, dist(g.p, e.p) - (g.wide + e.wide) * 0.25);
    return d;
  }

  tick() {
    const b = this.b,
      side = this.side;
    if (b.over !== '') return;
    if (b.home) {
      // a storm that is lost: he takes his men home while he still has some, unless they already stand at the door
      if (side === 1 && this.wise && !this.stays && b.t > 40 && b.up && b.up[1] < b._first * 0.35 && b.up[1] < b.up[0] * 0.7 && !b._around(b.door, 9).length) {
        b.leave(1);
        return;
      }
      side === 0 ? this.castle() : this.horse_guard();
      return;
    }
    const M = this.mine(),
      F = this.foes();
    if (!M.length || !F.length) return;
    const pm = this.power(this.whole(M)),
      pf = this.power(F),
      S = this.s,
      k = cls(b);
    if (!this.stays && b.t > 25 && pm < pf * (this.wise ? S.leave : S.brave) && this.gap(M, F) > (this.wise ? 3 : 5)) {
      b.leave(side);
      return;
    }
    const foot = M.filter(
        (g) =>
          !g.engine &&
          k(g) > 0 &&
          k(g) < 4 &&
          g.kind !== 'mason' &&
          g.kind !== 'crew' &&
          g.kind !== 'scout' &&
          g.kind !== 'sapper' &&
          !g.kind.startsWith('hero_'),
      ),
      bows = M.filter((g) => !g.engine && k(g) === 0 && g.kind !== 'hero_wren'),
      horse = M.filter((g) => k(g) === 4),
      lobs = M.filter((g) => g.kind === 'thrower'),
      lead = M.filter((g) => g.kind.startsWith('hero_'));
    const c = this.middle(foot.length ? foot : M),
      e = this.middle(F),
      gap = this.gap(M, F),
      dir = b._to(c, e),
      t = b.t - this.since;
    const set = (m) => {
      if (this.mode !== m) {
        this.mode = m;
        this.since = b.t;
        this.told.clear();
      }
    };
    // being shot at with no answer is no good
    const range = 16,
      theirs = F.filter((g) => k(g) === 0 && dist(g.p, c) < range + 4).reduce((a, g) => a + g.alive, 0),
      ours = bows.reduce((a, g) => a + g.alive, 0) + lobs.length * 12;
    if (theirs > ours * 1.3) this.shot_at++;
    else this.shot_at = Math.max(0, this.shot_at - 1);
    this.shape(M, F, k);
    this.sap(M, F);
    if (b.first === side && this.mode === 'form') {
      set('clash');
      for (const g of M) if (!g.engine && k(g) !== 0) this.tell([g], { do: 'charge' }, 'spring');
    } // out of the wood at a run
    if (b.sleep && side === 1 && this.raid(M, F, pm, pf)) return;
    const waits = side === 0 && pm < pf * S.press && !(b.t > 200 && b.t - b.quiet > 90);

    if (this.mode === 'form') {
      if (waits) {
        this.spot = this.spot || this.ground(c, e);
        const f = b._to(this.spot, e);
        if (b.t > 1) {
          b.order({ groups: M.map((g) => g.id), do: 'go', p: this.spot, face: f, width: S.wide ? 26 : 0 }, side);
          this.ahead(bows, foot, this.spot, f, S);
          set('stand');
        }
        return;
      }
      const guns = F.filter((g) => k(g) === 0).reduce((a, g) => a + g.alive, 0);
      if ((S.rush && gap < 18) || (S.flank && M.every((g) => k(g) === 4)) || (guns > ours * 1.2 && foot.length + horse.length && gap < 24)) {
        set('clash');
      } else {
        // walk up to bowshot as one line
        const l = dist(c, e),
          arm = bows.concat(lobs),
          there = arm.length
            ? Math.min(...arm.map((g) => dist(g.p, this.near(g.p, F).p) - (g.kind === 'thrower' ? 22 : b._range(g) * 0.92)))
            : gap - 12,
          lead = !S.rush && foot.length && bows.length ? dist(c, this.near(c, F).p) - b._range(bows[0]) * 0.92 - 4.5 : there,
          step = Math.max(0, lead),
          p = V(c.x + dir.x * step, c.y + dir.y * step);
        const key = 'up' + Math.round(p.x / 4) + ',' + Math.round(p.y / 4);
        if (step > 0.5 && gap > S.near * 0.7) {
          const all = M.filter((g) => k(g) !== 4 || !S.flank);
          if (this.told.get(all[0]?.id) !== key) {
            this.tell(all, { do: 'go', p, face: dir, run: false }, key);
            this.ahead(bows, foot, p, dir, S);
          }
        } else set('shoot');
        if (S.flank) this.ride(horse, F, c, e, dir, false);
      }
    }
    if (this.mode === 'stand') {
      if (!waits || this.shot_at > ((this.wise && S.stand) || (this.name === 'fen' ? 14 : 5)) || gap < S.near * 0.6) {
        set('clash');
      } else {
        if (gap < 11) for (const g of foot) this.tell([g], { do: 'hold' }, 'brace');
        this.shoot(bows, lobs, foot, F);
        if (gap < 16 || foot.length) this.ride(horse, F, c, e, dir, gap < 16, foot.length ? foot : null);
        return;
      }
    }
    if (this.mode === 'shoot') {
      this.shoot(bows, lobs, foot, F);
      const good = ours > 6 && this.shot_at < 4 && t < S.wait;
      if (!good || gap < S.near) set('clash');
      else {
        if (S.flank) this.ride(horse, F, c, e, dir, t > S.wait * 0.5, foot.length ? foot : null);
        return;
      }
    }
    if (this.mode === 'clash') {
      const pairs = new Map();
      if (!foot.length && !horse.length && !bows.length) this.tell(M, { do: 'attack' }, 'last');
      const busy = this.wise ? this.wits(foot, bows, F, c, e, dir, t) : null;
      for (const g of foot) {
        if (busy && busy.has(g.id)) continue;
        let best = null,
          bv = -Infinity;
        for (const h of F) {
          const a = k(g),
            d = k(h),
            v =
              -dist(g.p, h.p) -
              (pairs.get(h.id) || 0) * 7 +
              (a === 1 && d === 4 ? 8 : 0) +
              (a === 2 && d === 1 ? 5 : 0) +
              (d === 0 ? (this.name === 'ember' ? 8 : 2) : 0) -
              (d === 4 && a !== 1 ? 5 : 0) -
              (h.engine ? 3 : 0) +
              (g.target === h.id ? 6 : 0);
          if (v > bv) {
            bv = v;
            best = h;
          }
        }
        pairs.set(best.id, (pairs.get(best.id) || 0) + 1);
        this.tell([g], { do: S.rush || (b.first === side && b.t < WAR.ambush.time) ? 'charge' : 'attack', group: best.id }, 'at' + best.id);
      }
      this.shoot(bows, lobs, foot, F);
      this.ride(horse, F, c, e, dir, true, foot.length ? foot : null);
      if (foot.length && gap > 24 && t > 25 && !S.rush) set('form');
    }
    for (const g of lead) {
      if (g.kind === 'hero_wren') {
        const w = bows[0];
        if (w && dist(w.p, g.p) > 6)
          this.tell(
            [g],
            { do: 'go', p: V(w.p.x - dir.x * 2, w.p.y - dir.y * 2), face: dir },
            'by' + Math.round(w.p.x / 4) + ',' + Math.round(w.p.y / 4),
          );
      } else if (gap < 14 && foot.length && g.nerve > 0) {
        const w = this.near(g.p, foot),
          p = V(w.p.x - dir.x * 3.5, w.p.y - dir.y * 3.5);
        if (dist(p, g.p) > 4) this.tell([g], { do: 'go', p, face: dir }, 'by' + Math.round(p.x / 3) + ',' + Math.round(p.y / 3));
      } else if (!foot.length) this.tell([g], { do: 'attack' }, 'alone');
    }
  }

  // What a lord thinks of besides walking at them. The groups that have something better to do than to go straight in.
  wits(foot, bows, F, c, e, dir, t) {
    const b = this.b,
      k = cls(b),
      S = this.s,
      used = new Set(),
      free = foot.filter((g) => g.busy < 0.15);
    // somebody runs at the bows: the nearest men go between, spears first against horses
    for (const h of F) {
      if (k(h) === 0 || h.engine || h.busy > 0.2) continue;
      const w = this.near(h.p, bows);
      if (!w || dist(w.p, h.p) > (k(h) === 4 ? 17 : 11)) continue;
      const g = free
        .filter((q) => !used.has(q.id) && dist(q.p, w.p) < 18)
        .sort((x, y) => dist(x.p, h.p) - (k(h) === 4 && k(x) === 1 ? 9 : 0) - dist(y.p, h.p) + (k(h) === 4 && k(y) === 1 ? 9 : 0))[0];
      if (g) {
        used.add(g.id);
        this.tell([g], { do: 'attack', group: h.id }, 'save' + h.id);
      }
    }
    // pikes stay by the bows until horses come or the lines have met
    if (S.pikes)
      for (const g of free)
        if (g.kind === 'pike' && !used.has(g.id) && bows.length) {
          const h = F.find((q) => k(q) === 4 && q.busy < 0.25 && dist(q.p, g.p) < 20);
          if (h) {
            used.add(g.id);
            this.tell([g], { do: 'attack', group: h.id }, 'pike' + h.id);
            continue;
          }
          if (foot.some((q) => q.kind !== 'pike' && q.busy > 0.2)) this.met ||= b.t;
          if (foot.every((q) => q.kind === 'pike') || (this.met && b.t - this.met > 3) || this.gap([g], F) < 5) continue;
          used.add(g.id);
          const w = this.near(g.p, bows),
            p = V(w.p.x + dir.x * 3 - dir.y * 5, w.p.y + dir.y * 3 + dir.x * 5);
          if (dist(p, g.p) > 5) this.tell([g], { do: 'go', p, face: dir }, 'by' + Math.round(p.x / 4) + ',' + Math.round(p.y / 4));
        }
    // his best men wait behind the line, and go where it bends
    if (S.hold && foot.length > 3 && !this.gone_in) {
      const best = foot.filter((g) => !used.has(g.id) && g.busy < 0.1).sort((x, y) => (WORTH[y.kind] || 0) - (WORTH[x.kind] || 0))[0],
        line = foot.filter((g) => g !== best);
      const bent = line.find((g) => g.alive < g.n0 * 0.7 || g.nerve < 0.3),
        met = line.some((g) => g.busy > 0.2);
      if (met) this.met ||= b.t;
      if (best && !bent && !(this.met && b.t - this.met > S.hold) && t < 60) {
        used.add(best.id);
        const m = this.middle(line),
          p = V(m.x - dir.x * 6, m.y - dir.y * 6);
        if (dist(p, best.p) > 3.5) this.tell([best], { do: 'go', p, face: dir }, 'wait' + Math.round(p.x / 3) + ',' + Math.round(p.y / 3));
      } else if (best) {
        this.gone_in = true;
        const at = bent ? F.filter((h) => h.busy > 0.1).sort((x, y) => dist(x.p, bent.p) - dist(y.p, bent.p))[0] : null;
        if (at) {
          used.add(best.id);
          this.tell([best], { do: 'charge', group: at.id }, 'bend' + at.id);
        }
      }
    }
    // every second band of raiders runs round the end of the line at whoever shoots
    if (S.round) {
      const shy = F.filter((h) => k(h) === 0 && !h.engine),
        run = foot.filter((g) => k(g) === 3 && g.busy < 0.2);
      if (shy.length)
        run.forEach((g, i) => {
          if ((i % 2 === 0 && run.length > 1) || used.has(g.id)) return;
          const h = this.near(g.p, shy),
            told = this.told.get(g.id) || '',
            sd = (g.p.x - e.x) * -dir.y + (g.p.y - e.y) * dir.x > 0 ? 1 : -1;
          used.add(g.id);
          if (!told.startsWith('round') && !told.startsWith('at bows') && F.some((s) => s !== h && k(s) !== 0 && this.between(g.p, h.p, s.p) < 5)) {
            this.tell(
              [g],
              { do: 'go', p: V(clamp(h.p.x - dir.y * 13 * sd - dir.x * 2, -57, 57), clamp(h.p.y + dir.x * 13 * sd - dir.y * 2, -57, 57)), run: true },
              'round' + h.id,
            );
            return;
          }
          if (told.startsWith('round') && !g.order.done && g.way) return;
          this.tell([g], { do: 'charge', group: h.id }, 'at bows' + h.id);
        });
    }
    // gives ground while the bows still shoot
    if (S.back && bows.length && (this.gave || 0) < 2) {
      const h = this.near(
          c,
          F.filter((q) => k(q) !== 0 && k(q) !== 4),
        ),
        d = h ? dist(h.p, c) : 99,
        idle = foot.filter((g) => g.busy < 0.05 && !used.has(g.id));
      if (h && d < 13 && d > 6 && h.way && idle.length === foot.length && Math.max(Math.abs(c.x), Math.abs(c.y)) < 44) {
        this.gave = (this.gave || 0) + 1;
        this.gave_t = b.t;
        for (const g of idle) this.told.set(g.id, 'give' + this.gave);
        b.order({ groups: idle.map((g) => g.id), do: 'back', p: V(c.x - dir.x * 11, c.y - dir.y * 11) }, this.side);
      }
      if (b.t - (this.gave_t ?? -99) < 5) for (const g of idle) used.add(g.id);
    }
    return used;
  }

  // A shape for every group, each lord in his way. Others keep their line.
  shape(M, F, k) {
    const b = this.b,
      S = b.sides[this.side];
    if (!this.name || S.plain || b.t < 1) return;
    const can = (g, f) => WAR.form[f].who.includes(g.kind),
      bows = F.filter((g) => k(g) === 0);
    for (const g of M) {
      if (g.engine || !g.free || b.t < g.form_t + 4 || g.wake > b.t) continue;
      const e = this.near(g.p, F),
        d = dist(e.p, g.p) - (g.wide * g.gap + e.wide * e.gap) * 0.25,
        c = k(g),
        shot = b.t - g.shot < 4 || bows.some((h) => dist(h.p, g.p) < b._range(h) + 3);
      let want = g.form;
      if (c === 0) {
        const cut = F.some((h) => k(h) !== 0 && dist(h.p, g.p) < 13);
        want = shot && !cut && (this.name === 'fen' || this.name === 'ember' || this.s.loose) ? 'loose' : 'line';
      } else if (c === 4)
        want = g.order.do === 'charge' && (this.name === 'vale' || this.name === 'ember' || e.form === 'shields') ? 'wedge' : 'line';
      else if (g.busy < 0.1 && !['attack', 'charge'].includes(g.order.do) && d > 6) {
        // they stand or walk up: what matters is the arrows
        const horses = c === 1 && F.some((h) => k(h) === 4 && h.busy < 0.2 && dist(h.p, g.p) < 22);
        want = !shot || horses ? 'line' : can(g, 'shields') && this.name !== 'ember' ? 'shields' : d > 14 ? 'loose' : 'line';
      } else
        want =
          d < 11 && can(g, 'wedge') && (e.form === 'shields' || (c === 2 && this.name === 'ember' && k(e) !== 0 && d > 4)) && g.busy < 0.3
            ? 'wedge'
            : g.form === 'wedge' && g.busy > 0.1
              ? 'wedge'
              : g.form === 'shields' && d > 9 && (this.name === 'crag' || this.s.wall)
                ? 'shields'
                : 'line';
      if (want !== g.form) b.order({ groups: [g.id], do: 'form', form: want }, this.side);
    }
  }
  // Sappers go for engines that stand badly guarded.
  sap(M, F) {
    for (const g of M)
      if (g.kind === 'sapper' && g.free) {
        const e = F.filter((h) => h.engine && !F.some((o) => !o.engine && dist(o.p, h.p) < 9))[0];
        if (e) this.tell([g], { do: 'charge', group: e.id }, 'burn' + e.id);
      }
  }
  // A night raid: at the sleepers, then burn, then away before all of them are up.
  raid(M, F, pm, pf) {
    const b = this.b,
      c = b.camp;
    if (b.t < 1) return true;
    if ((c.burnt >= 1 && pm < pf * 1.3) || (b.t > 30 && pm < pf * 0.55) || (this.few && b.t > 13)) {
      b.leave(this.side);
      return true;
    }
    if (this.few === undefined) this.few = pm < pf * 0.6; // a handful comes for the tents, not for a fight
    for (const g of M) {
      const e =
        this.near(
          g.p,
          F.filter((h) => h.wake > b.t),
        ) || this.near(g.p, F);
      if (g.kind === 'sapper' || this.few)
        this.tell([g], { do: 'go', p: (this.edge ||= V(c.p.x + b._to(c.p, g.p).x * 6, c.p.y + b._to(c.p, g.p).y * 6)), run: true }, 'camp');
      else this.tell([g], { do: b._cls(g) === 0 ? 'loose' : 'charge', group: e.id }, 'raid' + e.id);
    }
    return true;
  }
  // Bows go before the line while nobody is near, and slip back behind it later.
  ahead(bows, foot, p, dir, S) {
    if (!S.rush && foot.length && bows.length)
      this.b.order({ groups: bows.map((g) => g.id), do: 'go', p: V(p.x + dir.x * 4.5, p.y + dir.y * 4.5), face: dir, run: false }, this.side);
  }

  // Bows choose whom an arrow hurts most, and step back from men with blades.
  shoot(bows, lobs, foot, F) {
    const b = this.b,
      k = cls(b),
      val = [6, 9, 2, 8, 4];
    for (const g of bows) {
      const r = b._range(g),
        close = this.near(
          g.p,
          F.filter((h) => k(h) !== 0),
        ),
        cd = close ? dist(close.p, g.p) - close.wide * 0.4 : 99;
      const line = close && foot.some((f) => dist(f.p, close.p) < dist(g.p, close.p) - 1.5 && dist(f.p, g.p) < 14); // our own foot stands between
      if (
        this.s.kite &&
        !line &&
        (g.steps || 0) < ((this.wise && this.s.steps) || 2) &&
        cd < (foot.length ? 11 : 7.5) &&
        close.busy < 0.25 &&
        g.tired < 0.85 &&
        k(close) !== 4
      ) {
        const o = b._to(close.p, g.p),
          wall = foot.filter((f) => dist(f.p, g.p) < 22 && f.busy < 0.3)[0];
        let p = V(g.p.x + o.x * 13, g.p.y + o.y * 13);
        if (wall) {
          const q = b._to(close.p, wall.p);
          p = V(wall.p.x + q.x * 5, wall.p.y + q.y * 5);
        }
        if (Math.max(Math.abs(p.x), Math.abs(p.y)) > 56) {
          const l = Math.hypot(p.x, p.y),
            s = g.id % 2 ? 1 : -1;
          p = V(clamp(g.p.x - o.y * 14 * s - (p.x / l) * 3, -56, 56), clamp(g.p.y + o.x * 14 * s - (p.y / l) * 3, -56, 56));
        }
        if (g.order.do !== 'back' || g.order.done) {
          g.steps = (g.steps || 0) + 1;
          this.told.set(g.id, 'back' + b.t);
          b.order({ groups: [g.id], do: 'back', p }, this.side);
        }
        continue;
      }
      if (g.order.do === 'back' && !g.order.done) continue;
      let best = null,
        bv = -Infinity;
      for (const h of F) {
        const d = dist(h.p, g.p),
          v = val[k(h)] - Math.max(0, d - r * 0.9) * 1.2 - d * 0.15 - (h.busy > 0.3 ? 2 : 0) + (g.focus === h.id ? 1.5 : 0);
        if (v > bv) {
          bv = v;
          best = h;
        }
      }
      const d = dist(best.p, g.p);
      if (d < r) this.tell([g], { do: 'loose', group: best.id }, 'shoot' + best.id);
      else if (this.mode !== 'stand') this.tell([g], { do: 'attack', group: best.id }, 'go' + best.id);
    }
    for (const g of lobs) {
      const h = this.near(g.p, F);
      if (h && dist(h.p, g.p) > 23 && this.mode !== 'stand') this.tell([g], { do: 'attack', group: h.id }, 'go' + h.id);
    }
  }

  // Horses: first the bows nobody guards, then the backs of men who are busy; not into standing spears.
  ride(horse, F, c, e, dir, now, foot) {
    const b = this.b,
      k = cls(b);
    horse.forEach((g, x) => {
      const sd = this.s.wide ? (x % 2 ? 1 : -1) : (g.p.x - c.x) * -dir.y + (g.p.y - c.y) * dir.x > 0 ? 1 : -1;
      if (this.wise && this.s.again) {
        // stuck among them: out, and in again with a run
        if (g.busy > 0.2) g.stuck = (g.stuck || 0) + 1;
        else if (!this.told.get(g.id)?.startsWith('out')) g.stuck = 0;
        const h = b.groups[g.target];
        if (g.stuck > 5 && (g.outs || 0) < 3 && h && h.alive > g.alive * 0.5) {
          g.outs = (g.outs || 0) + 1;
          g.stuck = 0;
          const o = b._to(h.p, g.p);
          this.tell([g], { do: 'go', p: V(clamp(g.p.x + o.x * 13, -57, 57), clamp(g.p.y + o.y * 13, -57, 57)), run: true }, 'out' + g.outs);
          g.out_t = b.t;
          return;
        }
        if (this.told.get(g.id)?.startsWith('out') && b.t - g.out_t < 6 && !g.order.done) return;
      }
      if (g.busy > 0.2 && this.told.get(g.id)?.startsWith('in')) return;
      // never stand and wait for spears
      const by = foot && F.filter((s) => k(s) === 1 && s.busy < 0.2 && dist(s.p, g.p) - s.wide * 0.4 < 9)[0];
      const shy = () => {
        if (!by) return;
        const o = b._to(by.p, g.p),
          p = V(clamp(g.p.x + o.x * 12 - dir.y * 8 * sd, -57, 57), clamp(g.p.y + o.y * 12 + dir.x * 8 * sd, -57, 57));
        this.tell([g], { do: 'go', p, run: true }, 'shy' + Math.floor(b.t / 3));
      };
      if (!now) {
        if (by) {
          shy();
          return;
        }
        const p = V(c.x - dir.y * 19 * sd + dir.x * 4, c.y + dir.x * 19 * sd + dir.y * 4);
        if (dist(p, g.p) > 7) this.tell([g], { do: 'go', p, face: dir }, 'wing' + Math.round(p.x / 6) + ',' + Math.round(p.y / 6));
        return;
      }
      let best = null,
        bv = -Infinity;
      for (const h of F) {
        const d = k(h),
          guard = F.filter((s) => s !== h && k(s) === 1 && s.busy < 0.2 && dist(s.p, h.p) < 7).length;
        const lt = g.kind === 'rider',
          v =
            (d === 0 ? 26 : d === 3 ? 18 : d === 2 ? (lt ? 0 : 9) : d === 4 ? 6 : h.busy > 0.2 ? 14 : -14) +
            h.busy * 12 -
            guard * (this.s.flank ? 6 : 2) -
            dist(h.p, g.p) * 0.35 +
            (h.engine ? -6 : 0) +
            (g.target === h.id ? 5 : 0) -
            (h.kind === 'pike' && h.busy < 0.2 ? 12 : 0);
        if (v > bv) {
          bv = v;
          best = h;
        }
      }
      if (bv < -12 && b.t - this.since < 45) {
        shy();
        return;
      }
      // together with the foot, not before it, unless bows stand open
      if (k(best) !== 0 && b.t - this.since < 40 && foot && !foot.some((o) => o.busy > 0.15) && dist(best.p, g.p) > 9 && this.name !== 'vale') {
        shy();
        return;
      }
      // round the line first when somebody stands between
      if (this.s.flank && k(best) !== 4 && g.busy < 0.1 && !this.told.get(g.id)?.startsWith('in')) {
        const line = F.some((s) => s !== best && k(s) === 1 && s.busy < 0.2 && this.between(g.p, best.p, s.p) < 6);
        if (line && !this.told.get(g.id)?.startsWith('round')) {
          const p = V(best.p.x - dir.y * 17 * sd + dir.x * 5, best.p.y + dir.x * 17 * sd + dir.y * 5);
          this.tell([g], { do: 'go', p, run: true }, 'round' + best.id);
          return;
        }
        if (this.told.get(g.id)?.startsWith('round') && !g.order.done && g.way) return;
      }
      this.tell([g], { do: 'charge', group: best.id }, 'in' + best.id);
    });
  }
  between(a, c, p) {
    const x = c.x - a.x,
      y = c.y - a.y,
      l = x * x + y * y || 1,
      s = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / l, 0, 1);
    return s < 0.05 || s > 0.95 ? 99 : Math.hypot(a.x + x * s - p.x, a.y + y * s - p.y);
  }

  // Where to stand: behind a bridge or ford, behind marsh, or up a slope, not far from here.
  ground(c, e) {
    const b = this.b,
      dir = b._to(c, e),
      way = b.way(b._free_near(e), b._free_near(c), false) || [];
    let best = c,
      bv = -Infinity;
    const open = (x, y) => b.shut[b.tile(x, y)] === 0;
    const wet = (p, d) => {
      let v = 0;
      for (let k = 4; k < 13; k++) {
        const x = p.x + d.x * k,
          y = p.y + d.y * k;
        if (Math.abs(x) > 61 || Math.abs(y) > 61) break;
        const f = b.foot[b.tile(x, y)];
        if (f > 0 && f < 0.7) v++;
      }
      return v;
    };
    // the last narrow place on their way to us
    let gate = null;
    for (let k = 0; k < way.length - 1; k++) {
      const p = way[k],
        q = way[Math.min(way.length - 1, k + 2)],
        d = b._to(p, q);
      let w = 0;
      for (const s of [-1, 1]) for (let j = 1; j < 9 && open(p.x - d.y * j * s, p.y + d.x * j * s); j++) w++;
      if (w <= 5 && dist(p, c) < 34) gate = { p, d };
    }
    if (gate) {
      const p = b._free_near(V(gate.p.x + gate.d.x * 7, gate.p.y + gate.d.y * 7));
      if (b._joins(1, p, b._free_near(c))) return p;
    }
    for (let j = -16; j <= 16; j += 4)
      for (let i = -16; i <= 16; i += 4) {
        const p = V(clamp(c.x + i, -56, 56), clamp(c.y + j, -56, 56));
        if (!open(p.x, p.y) || !b._joins(1, p, b._free_near(c))) continue;
        const d = b._to(p, e);
        let room = 0;
        for (let k = -6; k <= 6; k += 2) if (open(clamp(p.x - d.y * k, -61, 61), clamp(p.y + d.x * k, -61, 61))) room++;
        const up = b._h(p.x, p.y) - b._h(clamp(p.x + d.x * 9, -61, 61), clamp(p.y + d.y * 9, -61, 61));
        const v =
          clamp(up, -3, 4) * (this.name === 'crag' ? 3.4 : 2.4) +
          Math.min(6, wet(p, d)) * (this.name === 'fen' ? 2 : 1) +
          room * 0.8 -
          Math.hypot(i, j) * 0.13 -
          (i * dir.x + j * dir.y > 8 ? 2 : 0);
        if (v > bv) {
          bv = v;
          best = p;
        }
      }
    return best;
  }

  // The garrison finds its own posts. Its best men come out when a thrower or ram stands badly guarded, or help has come.
  castle() {
    const b = this.b,
      F = this.foes(),
      out = b.groups.filter((g) => g.side === 0 && g.free && g.alive && g.state !== 'rout' && g.by !== 'you'),
      help = out.filter((g) => g !== this.sally?.g);
    for (const g of help) {
      const e = this.near(g.p, F);
      if (e && (!b.bare || dist(e.p, b.door) < 24 || g.busy > 0.1))
        this.tell([g], { do: b._cls(g) === 4 ? 'charge' : 'attack', group: e.id }, 'help' + e.id);
    }
    if (this.sally) {
      const { g, e, t } = this.sally,
        near = F.filter((h) => dist(h.p, g.p) < 9).reduce((a, h) => a + h.alive, 0);
      if (!g.alive || !g.free) this.sally = null;
      else if (
        b.t - t > 40 ||
        !e.alive ||
        g.alive < g.n0 * 0.55 ||
        near > g.alive * 2.2 ||
        !b.engines.some((x) => x.group === e.id && x.state !== 'dead')
      ) {
        b.order({ groups: [g.id], do: 'post' }, 0);
        this.sally = null;
        this.tired_of = b.t;
      }
      return;
    }
    const dare = this.wise ? (this.s.out ?? 1.1) : 1.1;
    if (!dare) return;
    if (b.bare || b.t < (this.wise ? (this.s.from ?? 30) : 30) || b.t - this.tired_of < 35 || !b._gates.some((q) => !q.dead)) return;
    const best = b.groups
      .filter(
        (g) =>
          g.side === 0 &&
          !g.free &&
          g.by !== 'you' &&
          g.alive >= 6 &&
          (b._cls(g) === 2 || b._cls(g) === 4 || (this.name === 'ember' && this.wise && b._cls(g) === 3)) &&
          g.nerve > 0.4 &&
          g.men.every((i) => b.foe[i] < 0),
      )
      .sort((a, c) => (b._cls(c) === 4) - (b._cls(a) === 4) || c.alive - a.alive)[0];
    if (!best) return;
    for (const e of b.engines) {
      if (e.state === 'dead' || (e.kind !== 'thrower' && e.kind !== 'ram') || dist(e.p, b.door) > 40) continue;
      const h = b.groups[e.group],
        guard = b.own.length ? b._around(e.p, 9).length : 0;
      if (!h.alive || h.state === 'rout' || guard > best.alive * dare) continue;
      const r = b.order({ groups: [best.id], do: b._cls(best) === 4 ? 'charge' : 'attack', group: h.id }, 0);
      if (r.ok && !r.why) this.sally = { g: best, e: h, t: b.t };
      else b.order({ groups: [best.id], do: 'post' }, 0);
      return;
    }
  }
  // Horses of an army that storms: they ride down whoever comes out, and go in when a way is open.
  horse_guard() {
    const b = this.b,
      H = this.mine().filter((g) => g.free),
      F = this.foes().filter((g) => g.free && b._joins(1, b._free_near(g.p), b._free_near(this.b.groups[0].home || g.p)));
    if (!H.length) return;
    if (!this.stays && b.up && b.up[1] < b.up[0] * 0.15) {
      b.leave(1);
      return;
    }
    for (const g of H) {
      const e = this.near(g.p, F);
      if (e && dist(e.p, g.p) < 60) {
        this.tell([g], { do: 'charge', group: e.id }, 'out' + e.id);
        continue;
      }
      const main = b.groups.find((o) => o.side === 1 && !o.free && o.alive && o.state !== 'rout');
      if (b._joins(1, b._free_near(g.p), b._free_near(b.door)) || !main) {
        this.tell([g], { do: 'charge' }, 'in');
        if (g.order.done || g.order.do === 'hold') b.order({ groups: [g.id], do: 'go', p: b.door }, 1);
      } else if (dist(main.p, g.p) > 16 && g.order.done) {
        const d = b._to(b.door, main.p);
        b.order({ groups: [g.id], do: 'go', p: V(clamp(main.p.x + d.x * 9, -58, 58), clamp(main.p.y + d.y * 9, -58, 58)), face: V(-d.x, -d.y) }, 1);
      }
    }
  }
}
