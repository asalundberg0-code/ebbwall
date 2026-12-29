// Orders in a fight, and picking things on the land. GroupBar is the bar of the old campaign; the full game has fight_hud.js in its place. Left: click, box, double click. Right: go, line, attack, storm.
import { h, btn, ic, fill } from './dom.js';
import { PIC, cap, many } from './opt.js';
import { ME } from '../app/campaign_game.js';
import { fightTools, landAim } from './war.js';
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ENG = (g) =>
  typeof g.engine === 'string' && g.engine ? g.engine : ['ram', 'ladder', 'long_ladder', 'tower', 'thrower', 'shield'].includes(g.kind) ? g.kind : '';

export class GroupBar {
  constructor(ui) {
    this.ui = ui;
    this.g = ui.game;
    this.k = this.g.camp;
    this.cards = h('div.gcards');
    this.acts = h('div.bar.board.nails.acts');
    this.shapes = h('div.shapes');
    this.el = h('div.col.gbar', { hidden: true }, this.cards, this.shapes, this.acts);
    this.key = '';
    this.t = 0;
  }
  set(f) {
    this.f = f;
    this.el.hidden = !f;
    this.key = '';
    this.ui.orders.aim = '';
    if (f) this.frame();
  }
  // which button does what; the last three want a place to do it
  get list() {
    const k = this.k,
      s = k.sort(),
      no = (kind, t) => (s === 'storm' && !k.has(kind) ? t : '');
    const L = [
      ['hold', 'Hold', 'stand', 'Stand and do not give ground'],
      ['loose', 'Loose', 'archer', 'Bows shoot at will, others fight whoever comes near'],
      ['charge', 'Charge', 'charge', 'Run at the nearest enemy'],
      ['back', 'Fall back', 'back', s === 'walls' ? 'Go back to their posts' : 'Draw back, away from the enemy'],
      ...(s === 'walls' ? [] : [['back-to', 'Back to', 'flag', 'Draw back to a point: then click it', 1]]),
      ...(s === 'storm' ? [['storm', 'Storm', 'keep', 'Take the place. They choose the way and the tools']] : []),
      ...(s === 'storm' && k.walled()
        ? [
            ['ladder', 'Ladder', 'ladder', 'Then click the wall to climb', 1, no('ladder', 'They have no ladder. Build one in camp first')],
            ['ram', 'Ram here', 'ram', 'Then click a gate or a wall', 1, no('ram', 'They have no ram. Build one in camp first')],
            ['fill', 'Fill moat', 'moat', 'Then click the water', 1],
          ]
        : []),
    ];
    if (s === 'walls') L[3][1] = 'To posts';
    return L;
  }
  frame() {
    if (!this.f) return;
    const n = performance.now();
    if (n < this.t && this.key) return;
    this.t = n + 200;
    const k = this.k,
      L = k.groups(),
      sel = k.sel,
      sort = k.sort(),
      key =
        sort +
        k.has('ladder') +
        k.has('ram') +
        L.map((g) => g.id + ':' + g.state + g.alive + ':' + Math.round((g.nerve ?? 1) * 5) + (sel.has(g.id) ? '*' : '')).join() +
        this.ui.orders.aim +
        Object.values(k.keys).length +
        (this.tl = fightTools(this)).map((q) => q.id + !!q.on + !!q.off).join();
    for (const i of [...sel]) if (!L.some((g) => g.id === i && g.state !== 'rout')) sel.delete(i);
    if (key === this.key) return;
    const fresh = this.key === '';
    this.key = key;
    fill(
      this.cards,
      ...L.slice(0, 12).map((g, i) => {
        const e = ENG(g),
          num = k.num(g.id, i) || '';
        const b = btn(
          '',
          'oak',
          {
            cls: 'gcard' + (g.state === 'rout' ? ' ran' : ''),
            off: g.state === 'rout',
            picked: sel.has(g.id),
            tip: g.state === 'rout' ? 'They are running' : `${cap(many(e || g.kind, 2))}${(g.nerve ?? 1) < 0.35 ? ', close to running' : ''}`,
            n: 'group-' + i,
          },
          (ev) => {
            k.toggle([g.id], ev.shiftKey);
          },
        );
        b.append(
          h('i.key', {}, num),
          ic(e ? PIC[e] : (PIC[g.kind] ?? g.kind.replace('hero_', '')), 26),
          h('b', {}, g.alive),
          h('span.nerve', {}, h('i', { style: `width:${Math.round(100 * Math.max(0, Math.min(1, g.nerve ?? 1)))}%` })),
        );
        b.addEventListener('dblclick', () =>
          k.toggle(
            k
              .able()
              .filter((q) => q.kind === g.kind && ENG(q) === e)
              .map((q) => q.id),
          ),
        );
        return b;
      }),
    );
    const sk = this.tl.map((q) => q.id + !!q.on + !!q.off).join();
    if (fresh || this.shapeWas !== sk) {
      this.shapeWas = sk;
      this.shapes.hidden = !this.tl.length;
      fill(
        this.shapes,
        ...this.tl.map((q) =>
          btn(
            q.name,
            q.id.startsWith('work') ? 'brass' : 'oak',
            { ic: q.pic, icSize: 16, cls: 'sm', tip: q.tip, picked: /^(form|eye)/.test(q.id) ? !!q.on : undefined, off: q.off, n: q.id },
            () => {
              q.run();
              this.key = '';
            },
          ),
        ),
      );
    }
    const tools = k.sort() + k.has('ladder') + k.has('ram');
    if (fresh || this.toolsWas !== tools || this.aimWas !== this.ui.orders.aim || this.anyWas !== !!sel.size) {
      this.toolsWas = tools;
      this.aimWas = this.ui.orders.aim;
      this.anyWas = !!sel.size;
      fill(
        this.acts,
        btn('All', 'oak', { ic: 'men', icSize: 26, cls: 'tab', tip: 'Choose everybody (A)', n: 'all' }, () => k.toggle(k.able().map((g) => g.id))),
        h('span.bar1'),
        ...this.list.map(([id, t, pic, tip, aim, no]) =>
          btn(
            t,
            id === 'storm' ? 'brass' : 'oak',
            { ic: pic, icSize: 26, cls: 'tab', tip: no || tip, picked: this.ui.orders.aim === id, off: !sel.size || !!no, n: 'order-' + id },
            () => {
              if (aim) {
                this.ui.orders.aim = this.ui.orders.aim === id ? '' : id;
                this.key = '';
              } else k.tell(id === 'storm' ? { do: id, p: k.fight.battle.door ?? { x: 0, y: 0 } } : { do: id });
            },
          ),
        ),
        sort === 'walls' ? null : h('span.bar1'),
        sort === 'walls'
          ? null
          : btn('Leave', 'red', { ic: 'flag', icSize: 26, cls: 'tab', tip: 'Leave the field. Those who get away stay with you', n: 'retreat' }, () =>
              this.ui.sure('Leave the field?', 'Your men break off and run. Some will not get away.', 'Leave', () => k.leave()),
            ),
      );
    }
  }
}

export class Orders {
  constructor(ui) {
    this.ui = ui;
    this.g = ui.game;
    this.aim = '';
    this.box = null;
    this.l = null;
    this.r = null;
    this.boxEl = h('div.boxsel', { hidden: true });
    this.lineEl = h('div.dragline', { hidden: true });
    ui.root.append(this.boxEl, this.lineEl);
    this.lastT = 0;
    this.lastG = -1;
  }
  get k() {
    return this.g.camp;
  }
  war() {
    const f = this.k?.fight;
    return f && f.battle.you >= 0 ? f : null;
  }
  on() {
    return this.g.state === 'land' && !this.ui.menu && !this.ui.hands.tool;
  }
  // your men or theirs near the pointer
  // the shield under the pointer: it stands a little above the place it marks
  pin(m, mine) {
    const st = this.g.stage,
      L = st.orders?.pins,
      c = st.cam?.camera?.position;
    if (!L || !c) return null;
    for (const p of [...L].reverse()) {
      if (p.mine !== mine) continue;
      const s = st.screen_of({ x: p.x, y: p.z }, p.y - this.g.world.height({ x: p.x, y: p.z }));
      if (!s || s.behind) continue;
      const k = (p.s * innerHeight) / (0.768 * Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z));
      if (Math.abs(m.x - s.x) < k && Math.abs(m.y - (s.y - 1.45 * k)) < 1.36 * k) return p.id;
    }
    return null;
  }
  man(m, mine, reach = 22) {
    const f = this.war(),
      b = f?.battle;
    if (!b) return null;
    const pin = this.pin(m, mine),
      pg = pin === null ? null : b.groups.find((g) => g.id === pin);
    if (pg?.alive > 0 && (!mine || pg.state !== 'rout')) return pg;
    let best = null,
      d = reach;
    for (const g of b.groups)
      if (g && g.alive > 0 && ((g.side ?? g.team) === b.you) === mine)
        for (const s of this.spots(g, b, 12)) {
          const e = Math.min(far(s, m), Math.hypot(s.x - m.x, s.y - 12 - m.y));
          if (e < d) {
            d = e;
            best = g;
          }
        }
    return best;
  }
  spots(g, b, most = 99) {
    const out = [],
      M = g.men || [],
      step = Math.max(1, Math.ceil(M.length / most)),
      st = this.g.stage,
      w = this.g.world;
    for (let i = 0; i < M.length; i += step) {
      const j = typeof M[i] === 'number' ? M[i] : M[i].i;
      if (b.act && b.act[j] >= 10) continue;
      const p = this.k.world({ x: b.px[j], y: b.py[j] }),
        s = st.screen_of(p, Math.max(0, (b.pz?.[j] || 0) - w.height(p)));
      if (s && !s.behind) out.push(s);
    }
    if (!out.length && g.p) {
      const s = st.screen_of(this.k.world(g.p), 0.5);
      if (s && !s.behind) out.push(s);
    }
    return out;
  }
  armyAt(m) {
    const u = this.g.stage.under?.(m);
    if (u?.army) return u.army;
    let best = 0,
      d = 34;
    for (const a of this.k.c.armies.values()) {
      if (a.owner !== ME && a.seen === false) continue;
      const s = this.g.stage.screen_of(a.p, 1);
      if (!s || s.behind) continue;
      const e = Math.hypot(s.x - m.x, s.y - m.y);
      if (e < d) {
        d = e;
        best = a.id;
      }
    }
    return best;
  }
  hit(m) {
    const u = this.g.stage.under?.(m);
    const army = this.armyAt(m);
    if (army) return { army };
    if (u?.place && !u.piece) return { place: u.place };
    const id = this.g.stage.piece_at(m),
      q = id && this.g.world.pieces.get(id);
    if (q) return { piece: id, place: q.place ?? null, kind: q.kind };
    const at = this.g.stage.ground_at(m);
    if (at)
      for (const p of this.k.c.places.values())
        if (p.kind !== 'site' && far(p.p, at) < (p.kind === 'castle' || p.kind === 'home' ? 9 : 6)) return { place: p.id };
    return {};
  }

  busy() {
    return !!(this.l || this.r || this.box);
  }
  // each returns true when it keeps the event for itself
  down(m, e) {
    if (e.button === 0) {
      this.l = { m, shift: e.shiftKey };
      if (this.aim) return true;
      if (this.war()) {
        this.box = m;
        return true;
      }
      return false;
    }
    if (e.button === 2) {
      if (this.aim) {
        this.aim = '';
        this.ui.hud.showGroups();
        return true;
      }
      this.r = m;
      return !!this.war() && this.k.sel.size > 0;
    }
    return false;
  }
  move(m) {
    if (this.box && far(m, this.box) > 5) {
      const a = this.box;
      this.boxEl.hidden = false;
      this.boxEl.style.cssText = `left:${Math.min(a.x, m.x)}px;top:${Math.min(a.y, m.y)}px;width:${Math.abs(a.x - m.x)}px;height:${Math.abs(a.y - m.y)}px`;
    }
    if (this.r && this.war() && this.k.sel.size) {
      const L = far(m, this.r);
      if (L > 10) {
        const a = this.r;
        this.lineEl.hidden = false;
        this.lineEl.style.cssText = `left:${a.x}px;top:${a.y}px;width:${L}px;transform:rotate(${Math.atan2(m.y - a.y, m.x - a.x)}rad)`;
        const st = this.g.stage,
          p = st.ground_at(a),
          q = st.ground_at(m);
        this.k.lineP = p && q ? { a: p, b: q } : null;
      }
      return true;
    }
    return !!this.box;
  }
  up(m, e) {
    if (e.button === 0) {
      const l = this.l,
        box = this.box;
      this.l = this.box = null;
      this.boxEl.hidden = true;
      if (!l) return false;
      if (this.aim) {
        this.shoot(m);
        return true;
      }
      if (box && far(m, box) > 5) {
        const b = this.war()?.battle;
        if (b) {
          const x0 = Math.min(box.x, m.x),
            x1 = Math.max(box.x, m.x),
            y0 = Math.min(box.y, m.y),
            y1 = Math.max(box.y, m.y);
          const L = this.k
            .able()
            .filter((g) => this.spots(g, b, 24).some((s) => s.x > x0 && s.x < x1 && s.y > y0 - 6 && s.y < y1 + 6))
            .map((g) => g.id);
          this.k.toggle(L, l.shift);
          if (L.length) this.g.sound.play('click', 0.5);
        }
        return true;
      }
      if (far(m, l.m) < 6) this.click(m, l.shift);
      return !!box;
    }
    if (e.button === 2) {
      const r = this.r;
      this.r = null;
      this.lineEl.hidden = true;
      if (!r) return false;
      if (this.war() && this.k.sel.size) {
        this.right(r, m);
        this.k.lineP = null;
        return true;
      }
      if (this.ui.full && this.war()) {
        if (far(r, m) < 6) this.ui.say('Choose some of your men first: click them, or drag a box.');
        return true;
      }
      if (far(r, m) < 6 && this.k.armyNow()) {
        const at = this.g.stage.ground_at(m);
        if (at) this.k.send(at, this.hit(m));
        return true;
      }
    }
    return false;
  }
  stop() {
    this.box = this.l = this.r = null;
    this.boxEl.hidden = this.lineEl.hidden = true;
  }
  click(m, shift) {
    const k = this.k,
      now = performance.now(),
      who = this.g.ui.folk?.at(m);
    const fv = this.g.stage.fv;
    if (fv && (fv.watching || fv.follow_i >= 0) && this.pin(m, true) === null) {
      const i = fv.man_at(m, 34);
      if (i >= 0) {
        fv.follow(i);
        this.g.sound.play('click', 0.4);
        return;
      }
    }
    if (who) {
      this.g.ui.folk.house(who);
      return;
    }
    if (this.war()) {
      const g = this.man(m, true);
      if (g) {
        const twice = now - this.lastT < 380 && this.lastG === g.id;
        this.lastT = now;
        this.lastG = g.id;
        k.toggle(
          twice
            ? k
                .able()
                .filter((q) => q.kind === g.kind && ENG(q) === ENG(g))
                .map((q) => q.id)
            : [g.id],
          shift,
        );
        this.g.sound.play('click', 0.5);
      } else if (!shift) k.toggle([]);
      return;
    }
    const t = this.hit(m),
      a = t.army && k.c.armies.get(t.army);
    if (a) {
      if (a.owner === ME) shift && this.ui.full && k.armyNow() && k.army !== a.id ? this.ui.hud.showCard({ army: k.army }, 'join.' + a.id) : k.pick(a.id);
      else if (this.ui.full) this.ui.hud.showCard({ army: a.id });
      else {
        const l = k.c.lords.get(a.owner);
        this.ui.say(
          `${l ? l.name.split(' ').slice(-2).join(' ') : 'Robbers'}: about ${Math.max(5, Math.round(Object.values(a.units).reduce((x, y) => x + y, 0) / 5) * 5)} men.`,
        );
      }
      return;
    }
    if (t.piece) return this.ui.select(t.piece);
    if (t.place) return this.ui.hud.showPlace(t.place);
    const bare = this.ui.full && !this.ui.hud.hit && !k.armyNow() && this.g.stage.ground_at(m);
    this.ui.hud.closePiece();
    this.ui.hud.closeLeft();
    k.pick(0);
    if (bare) this.ui.hud.showCard({ p: bare });
  }
  right(a, b) {
    const k = this.k,
      st = this.g.stage;
    if (far(a, b) > 10) {
      const p = st.ground_at(a),
        q = st.ground_at(b);
      if (!p || !q) return;
      k.lines = (k.lines || 0) + 1;
      const dx = q.x - p.x,
        dy = q.y - p.y,
        w = Math.hypot(dx, dy);
      return k.tell({ do: 'go', p: k.local(p), to: k.local(q), width: w, face: Math.atan2(dy, -dx) });
    } // dragging left to right on the screen faces away from you
    const id = st.piece_at(b),
      q = id && this.g.world.pieces.get(id),
      wall = k.sort() === 'storm' && q && !q.dead && ['wall', 'gate', 'tower', 'keep'].includes(q.kind),
      foe = wall ? null : this.man(b, false);
    if (foe) return k.tell({ do: 'attack', group: foe.id });
    if (q && ['wall', 'gate', 'tower', 'keep'].includes(q.kind) && !q.dead) {
      const P = k.c.places.get(q.place);
      if (!P || P.owner !== ME) return k.tell({ do: 'storm', piece: id });
      return k.tell({ do: 'post', piece: id, p: k.local(st.ground_at(b) ?? q.p) });
    }
    const p = st.ground_at(b);
    if (p) k.tell({ do: 'go', p: k.local(p) });
  }
  shoot(m) {
    const what = this.aim === 'back-to' ? 'back' : this.aim,
      st = this.g.stage;
    if (what.startsWith('power:')) return this.ui.hud.gb.aimed(m); // it clears the aim itself
    this.aim = '';
    if (what.startsWith('land-')) return landAim(this.ui.hud, what.slice(5), m, this);
    const id = st.piece_at(m),
      p = st.ground_at(m);
    this.k.tell({ do: what, ...(id ? { piece: id } : {}), ...(p ? { p: this.k.local(p) } : {}) });
    this.ui.hud?.showGroups?.();
  }
}
