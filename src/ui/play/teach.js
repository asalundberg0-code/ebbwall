// The lessons of sim/lessons.js on the page: the real button glows, also inside an open page; a press on the line leads there, and one dry sentence says that it is done.
// In a fight the next line is hidden: then the lesson stands under the names of the two armies. PlayHud makes one Teach and calls frame(); the top bar asks now(), go(l) and away(l).
import { h, btn } from '../dom.js';
import { lesson_now, lesson_well, saw_open } from '../../sim/lessons.js';
import { saveSettings } from '../../app/session.js';
import { Lights } from '../show.js';

const PRAISE = 6000, // a sentence of praise stays so long
  CSS = `
.nextbox.well .nextline > i { color:#39530f; } .nextbox.well { box-shadow:0 0 0 1px rgba(74,41,12,.75); }
.hud .lit, .veil .lit { outline:3px solid #ffd76a; outline-offset:-3px; }
.teachline { position:absolute; left:50%; top:112px; transform:translateX(-50%); z-index:4; display:flex; align-items:center; gap:10px; max-width:min(600px,calc(100vw - 620px)); padding:7px 8px 8px 16px; box-sizing:border-box; border-radius:9px; color:var(--ink); background:var(--parch) 0 0/420px 420px; box-shadow:0 0 0 1px rgba(74,41,12,.75),0 0 16px rgba(255,214,120,.55),0 5px 12px rgba(12,5,0,.42); font:600 16.5px/1.2 Palatino,serif; }
.teachline i { font:400 17px/1 Luminari,Palatino,serif; color:#39530f; } .teachline .k { flex:none; min-height:30px; padding:0 10px; }`;
let on = false;
// what the page shows when a lesson is only about looking
const SAW = {
  plan: (u, ui) => ui.paged?.name === 'plan' && !!ui.menu,
  why: (u) => !!u.card.why,
  unrest: (u, ui) =>
    !!ui.menu?.querySelector('[data-n="view-unrest"].picked, [data-n="view-unrest"].on, [data-n="view-unrest"][aria-pressed="true"]'),
};

export class Teach {
  constructor(hud) {
    this.hud = hud;
    this.ui = hud.ui;
    this.k = hud.k;
    this.c = hud.c;
    this.lights = new Lights(hud);
    this.t = 0;
    this.key = '';
    this.wk = this.well_key();
    this.till = 0;
    if (!on) {
      on = true;
      document.head.append(h('style', {}, CSS));
    }
    // what you learned in an earlier game is not taught again
    const ids = this.ui.game.settings?.taught;
    if (this.c.play && ids?.length && !this.c.play.teach) this.k.act({ do: 'learn', ids, how: 'known' }, true);
  }
  well_key() {
    const w = lesson_well(this.c);
    return w ? w.id + w.at : '';
  }
  // the line at the top: a lesson, or for a moment how you did
  now() {
    const l = lesson_now(this.c);
    if (l) return l.fight ? null : l;
    const w = this.till > performance.now() && !this.k.fight ? lesson_well(this.c) : null;
    return w ? { id: 'well', say: w.say, well: 1, light: [], go: '' } : null;
  }
  frame(now) {
    if (now > this.t) {
      this.t = now + 250;
      this.look(now);
    }
    this.lights.frame(now);
  }
  look(now) {
    const l = this.hud.top?.threat && !this.k.fight ? null : lesson_now(this.c), // one advice at a time: they are coming
      key = l ? l.id + l.say : '';
    if (key !== this.key) {
      this.key = key;
      this.lights.set(l ? { n: l.light, at: l.at, deep: 1 } : null);
      this.line(l?.fight ? l : null);
    }
    for (const r of saw_open(this.c)) if (SAW[r.saw]?.(this.hud, this.ui)) this.k.act({ do: 'learn', id: r.id, how: 'done' }, true);
    const w = this.well_key();
    if (w !== this.wk) {
      this.wk = w;
      if (w) this.done(now);
    }
    if (this.till > now && this.ui.menu) this.till = now + PRAISE; // a page hides the line
  }
  done(now) {
    this.till = now + PRAISE;
    const S = this.ui.game.settings,
      id = lesson_well(this.c).id;
    if (!S || S.taught?.includes(id)) return;
    S.taught = [...(S.taught || []), id];
    saveSettings(this.ui.game.saves.store, S);
  }
  line(l) {
    this.el?.remove();
    this.el = l
      ? h(
          'div.teachline',
          { 'data-n': 'teach' },
          h('i', {}, 'Learn'),
          h('span.grow', {}, l.say),
          btn('Later', 'parch', { cls: 'sm', n: 'teach-later' }, () => this.away(l)),
        )
      : null;
    if (l) this.hud.el.append(this.el);
  }
  // the x beside the line
  away(l) {
    if (l.well) this.till = 0;
    else this.k.act({ do: 'learn', id: l.id, how: 'skip' }, true);
    this.key = '-';
    this.t = 0;
  }
  // the line was pressed
  go(l) {
    if (l.well) return void (this.till = 0);
    const [what, a = '', id = ''] = l.go.split(':'),
      u = this.hud;
    if (what === 'aims') {
      this.k.act({ do: 'learn', id: l.id, how: 'done' }, true);
      this.till = 0;
      this.wk = this.well_key();
      u.top.nextRefresh();
      return u.top.open ? undefined : u.top.side();
    }
    if (what === 'kind') {
      const kinds = a.split(','),
        q = [...this.c.land.of_place(id)].find((q) => !q.dead && kinds.includes(q.sub));
      return q ? this.piece(q) : u.follow('place:' + id);
    }
    if (what === 'piece') {
      const q = this.c.land.pieces.get(+a) || this.c.land.pieces.get(a);
      return q && !q.dead && this.piece(q);
    }
    if (l.go) return u.follow(l.go);
    const e = l.light.map((n) => this.ui.root.querySelector(`[data-n="${window.CSS.escape(n)}"]`)).find((e) => e && !e.disabled && e.offsetParent);
    e?.click();
  }
  piece(q) {
    this.k.fly(q.p, 34);
    this.hud.openPiece(q.id);
  }
}
