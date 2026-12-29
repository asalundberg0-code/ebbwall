// Everything the player sees of the people of the city, in one place: the ruler in the corner, the pages, questions, scenes, names over heads. ui.folk is made once in UI.start().
import { h, btn, ic, fill } from './dom.js';
import { dress } from './people_css.js';
import { Pics, lookOf } from './pics.js';
import { HousePage, waits } from './house.js';
import { Moment } from './tale.js';
import { FeastPage } from './feast.js';
import { Chronicle } from './chronicle.js';
import { Founder } from './founder.js';
import { Scenes } from './moments.js';
import { JOBS, age, alive, grown, kin_word, open_posts, ruler, unfounded } from '../sim/people.js';

const SOUND = {
  feast: ['feast_start', 'coin'],
  wedding: ['wedding', 'bell'],
  funeral: ['funeral', 'bell'],
  bell: ['', 'bell'],
  birth: ['birth', 'bell'],
  crowning: ['heir', 'horn_win'],
  age: ['heir', 'horn_far'],
  greet: ['heir', 'bell'],
};
export class Folk {
  constructor(ui) {
    dress();
    this.ui = ui;
    ui.folk = this;
    this.pics = new Pics(ui);
    this.tale = new Moment(ui);
    this.scenes = new Scenes(ui);
    this.founding = null;
    this.fol = '';
    this.t = 0;
    this.key0 = '';
    this.names = new Map();
    const Q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
    this.test = Q.has('scene') || Q.has('test');
    this.scenes.off = this.test && !Q.has('scenes');
    this.askFirst = !this.test || Q.has('found');
  }
  get k() {
    return this.ui.game.camp;
  }
  get c() {
    return this.k?.c;
  }
  get land() {
    return this.ui.game.state === 'land' && !!this.c?.house;
  }
  // a sound of the new set if there is one, else an old one
  cue(name, old, vol = 0.6) {
    const s = this.ui.game.sound;
    if (name && typeof s.cue === 'function') s.cue(name);
    else if (old) s.play(old, vol);
  }

  // ----- a screen begins -----
  screen(s) {
    this.scenes.stop(true);
    this.tale.close(true);
    this.founding = null;
    this.fol = '';
    for (const e of this.names.values()) e.remove();
    this.names.clear();
    this.layer?.remove();
    this.layer = this.box = this.folEl = null;
    if (s !== 'land' || !this.c?.house) return;
    this.tale = new Moment(this.ui);
    this.pics.ahead = [];
    this.pics.plan();
    this.scenes.start();
    this.layer = h('div.names3');
    this.ui.root.prepend(this.layer);
    this.box = h('div.crownbox');
    this.ui.hud.el.append(this.box);
    this.key0 = '';
    const R = this.ui.game.stage.rites;
    if (R) {
      R.on = (n, p, r) => this.event(n, p, r);
      R.told.clear?.();
    }
    if (unfounded(this.c) && this.askFirst && !this.k.warNow()) this.begin();
  }
  // names for sound and anybody else who listens: feast bell wedding funeral birth crowning age greet
  event(n, p, r) {
    this.last = n;
    (this.heard ??= []).push(n);
    if (this.heard.length > 60) this.heard.shift();
    const s = SOUND[n];
    if (!s) return;
    const f = this.ui.game.stage.cam,
      d = Math.hypot(p.x - f.focus.x, p.y - f.focus.y);
    if (this.k.skip || (d > 70 && n === 'bell')) return;
    if (n === 'bell') {
      this.ui.game.sound.play('bell', 0.38);
      const st = this.ui.game.stage;
      st.tolled = Math.max(st.tolled || 0, st.t + 8);
      st.ring?.(p, 7, 60);
      return;
    }
    if (n === 'funeral' && !r?.ruler) return this.cue('funeral', 'bell', 0.4);
    if (['wedding', 'birth', 'funeral', 'feast'].includes(n) && typeof this.ui.game.sound.cue === 'function') return;
    this.cue(s[0], s[1], 0.45);
  }

  // ----- the first day, or the first day somebody asks -----
  begin() {
    const c = this.c,
      old = c.day >= 1 || (c.house.annals?.length || 0) > 1;
    this.founding = { old };
    this.ui.sheet(
      '',
      (box) => {
        this.found = new Founder(this.ui, box, old);
      },
      true,
    );
  }
  founded(old) {
    this.founding = null;
    this.found = null;
    this.ui.closeMenu();
    this.key0 = '';
    this.ui.refresh();
    const R = this.ui.game.stage.rites;
    if (R) {
      const r = R.play({ kind: 'greet', who: [this.c.house.ruler], old }, 36);
      this.scenes.add(r);
    }
    if (this.ui.game.auto) this.ui.game.saveNow();
  }

  // ----- pages -----
  house(id) {
    if (!this.land) return;
    if (this.ui.full) return this.ui.page('kingdom', 'house' + (id ? ':' + id : ''));
    this.ui.closeBig();
    this.ui.sheet('.wideb', (box) => {
      this.page = new HousePage(this.ui, box, id);
    });
    this.ui.game.sound.play('page', 0.6);
  }
  feast() {
    if (!this.land) return;
    this.ui.sheet('.wideb', (box) => new FeastPage(this.ui, box));
    this.ui.game.sound.play('page', 0.6);
  }
  chronicle(at, end) {
    if (!this.c) return;
    this.ui.sheet(
      '.wideb',
      (box) => {
        this.book = new Chronicle(this.ui, box, at, end);
      },
      !!end,
    );
    this.cue('page_turn', 'page');
  }
  closed() {
    this.page = null;
    this.book = null;
  }
  back() {
    return !!(this.ui.menu && this.page?.back());
  }

  // ----- the ruler in the corner -----
  corner() {
    const c = this.c,
      H = c.house,
      r = ruler(c);
    if (!r || !this.box) return;
    const war = this.k.warNow(),
      a = age(c, r),
      hr = c.folk.get(H.heir),
      heir = alive(hr) ? hr : null,
      need = H.tree.map((e) => c.folk.get(e.id)).filter((p) => p && waits(c, p)),
      open = open_posts(c),
      lead = H.lead;
    let line,
      bad = false,
      tip;
    if (r.ill) {
      const d = Math.max(0, Math.ceil((r.ill.t - c.t) / 240));
      line = r.ill.what === 'age' ? 'Failing' : r.ill.what === 'wound' ? 'Wounded' : 'Ill';
      bad = true;
      tip = `${r.name} is ill: ${Math.max(1, Math.round(r.ill.p * 10))} in 10 die of it. We will know in ${d} ${d === 1 ? 'day' : 'days'}.`;
    } else if (lead) {
      line = 'With the army';
      tip = `${r.name} rides with the army.`;
    } else if (a >= 58) {
      line = 'Growing old';
      tip = `${r.name} is ${a}. Think of who comes after.`;
    } else {
      line = heir ? '' : 'No heir';
      tip = heir ? `${heir.name}, ${age(c, heir)}, comes after you.` : 'Nobody is named to come after you.';
    }
    const key = [
      r.id,
      r.name,
      a,
      line,
      heir?.id,
      need.map((p) => p.id),
      open.length,
      lookOf(c).c1,
      lookOf(c).c2,
      lookOf(c).sign,
      war,
      H.ruler,
      Math.round(r.mood / 12),
      Math.round((document.querySelector('.stores.land')?.getBoundingClientRect().left || 0) / 6),
    ].join();
    if (key === this.key0) return;
    this.key0 = key;
    const wide = innerWidth >= 1360,
      S = wide ? 84 : 76;
    const me = this.pics.face(r, { size: S, n: 'house', cls: 'me' + (r.ill ? '.ill' : ''), tip: `${tip} Click for the house (U).` }, () =>
      this.house(),
    );
    const hung = [];
    if (need.length || open.length) hung.push(h('span.drop', {}, ic(need.length ? 'heart' : 'plus', 14)));
    hung.push(h('span.age', {}, a));
    const hb =
      heir && !war
        ? this.pics.face(
            heir,
            { size: 40, n: 'heir', tip: `${heir.name}, ${age(c, heir)}, ${(kin_word(c, heir) || 'chosen').replace(/^Your/, 'your')} and heir` },
            () => this.house(heir.id),
          )
        : null;
    const room = Math.max(84, (document.querySelector('.stores.land')?.getBoundingClientRect().left || 240) - 14 - S - 8 - 10);
    fill(
      this.box,
      h('div.mebox', {}, me, ...hung),
      h(
        'div.you',
        { style: `--room:${room | 0}px` },
        h('span.tagline', {}, r.name),
        line || !heir ? h('span.tagline' + (bad ? '.bad' : ''), { style: 'font-weight:400;font-size:14px' }, line || 'No heir') : null,
        hb
          ? h(
              'div.heir1',
              line ? { style: 'margin-top:2px' } : {},
              hb,
              h('span.tagline', { style: 'font-weight:400;font-size:14px;max-width:180px' }, heir.name + ', heir'),
            )
          : null,
      ),
    );
  }

  // ----- people in the streets -----
  follow(id) {
    const R = this.ui.game.stage.rites,
      p = this.c.folk.get(id),
      s = R?.whereis(id);
    if (!p || !s) return this.ui.say('Not to be found now.');
    this.fol = id;
    this.k.fly(s, s.inside ? 20 : 13);
    this.bar();
  }
  unfollow() {
    if (!this.fol) return false;
    this.fol = '';
    this.folEl?.remove();
    this.folEl = null;
    return true;
  }
  // the next one of them; N
  next() {
    const R = this.ui.game.stage.rites,
      L = R ? R.names().map((p) => p.id) : [];
    if (!L.length) return this.ui.say('Nobody is out in the streets.');
    this.follow(L[(L.indexOf(this.fol) + 1) % L.length]);
  }
  bar() {
    this.folEl?.remove();
    const c = this.c,
      p = c.folk.get(this.fol);
    if (!p) return;
    const w = this.ui.game.stage.rites?.whereis(p.id);
    this.folIn = !!w?.inside;
    this.folEl = h(
      'div.board.followed',
      {},
      h(
        'span',
        {},
        h('b', {}, p.name),
        `, ${p.job ? JOBS[p.job].word : p.id === c.house.ruler ? 'you' : (kin_word(c, p) || '').replace(/^Your/, 'your')}${this.folIn ? ', at home' : ''}`,
      ),
      btn('Open', 'oak', { cls: 'sm', n: 'fol-open' }, () => this.house(this.fol)),
      btn('Next', 'oak', { cls: 'sm', tip: 'N', n: 'fol-next' }, () => this.next()),
      btn('', 'oak', { ic: 'cross', icSize: 12, cls: 'sq.sm', tip: 'Stop following (Esc)', n: 'fol-stop' }, () => this.unfollow()),
    );
    this.ui.hud.el.append(this.folEl);
  }
  toStatue(id) {
    const s = this.ui.game.stage.rites?.stat.places(this.c).find((s) => s.id === id);
    if (s) {
      this.unfollow();
      this.ui.game.stage.cam.to.yaw = s.a + 0.3;
      this.k.fly(s.p, 9);
    }
  }
  // who stands under the pointer
  at(m) {
    const st = this.ui.game.stage;
    if (!this.land || st.cam.dist > 46 || this.k.warNow()) return '';
    let best = '',
      bd = 17;
    for (const s of st.rites?.spots() || []) {
      const v = st.screen_of(s, 0.5);
      if (v.behind) continue;
      const d = Math.hypot(v.x - m.x, v.y - m.y);
      if (d < bd) {
        bd = d;
        best = s.id;
      }
    }
    return best;
  }
  labels() {
    const st = this.ui.game.stage,
      c = this.c,
      R = st.rites,
      used = new Set();
    if (!R || !this.layer) return;
    const cam = st.cam,
      show = cam.dist < 34 && !this.ui.menu;
    const S = this.ui.hud?.id && this.ui.hud.piece?.getBoundingClientRect();
    const put = (k, cls, t, p, y, f) => {
      const v = st.screen_of(p, y);
      if (S && v.x > S.left - 40 && v.x < S.right + 40 && v.y > S.top - 6 && v.y < S.bottom + 30) return;
      /* under an open sheet */ if (v.behind || v.x < -60 || v.y < 110 || v.x > innerWidth + 60 || v.y > innerHeight - 150) return;
      used.add(k);
      let e = this.names.get(k);
      if (!e) {
        e = h('button' + cls, { type: 'button', tabindex: -1, 'data-n': 'name-' + k }, t);
        e.addEventListener('click', () => {
          e.blur();
          f();
        });
        this.layer.append(e);
        this.names.set(k, e);
        e.w = e.offsetWidth;
      }
      if (e.textContent !== t) {
        e.textContent = t;
        e.w = e.offsetWidth;
      }
      e.classList.toggle('fol', k === this.fol);
      const x = Math.round(v.x - e.w / 2);
      if ((x < 300 && v.y < 160) || x < 4 || x + e.w > innerWidth - 4) {
        e.style.visibility = 'hidden';
        return;
      }
      const Y = Math.round(v.y - 26);
      for (const q of this.placed)
        if (Math.abs(q[0] - x) < (q[2] + e.w) / 2 + 4 && Math.abs(q[1] - Y) < 24 && k !== this.fol) {
          e.style.visibility = 'hidden';
          return;
        }
      e.style.visibility = '';
      this.placed.push([x, Y, e.w]);
      e.style.transform = `translate(${x}px,${Y}px)`;
    };
    this.placed = [];
    if (show) {
      const f = cam.focus,
        L = R.spots().sort(
          (a, b) => (b.id === this.fol) - (a.id === this.fol) || Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y),
        );
      for (const s of L.slice(0, 14)) {
        const p = c.folk.get(s.id);
        if (cam.dist < 26 || p.id === this.fol || p.id === c.house.ruler) put(s.id, '', p.name, s, s.top, () => this.house(s.id));
      }
      for (const s of R.stat.L)
        if (Math.hypot(s.p.x - f.x, s.p.y - f.y) < 26)
          put('st' + s.id, '.st', `${s.name} ${s.word || ''}`.trim(), s.p, 2.7, () => this.chronicle(s.id));
      if (cam.dist < 24)
        for (const [id, L] of this.homes()) {
          const q = c.land.pieces.get(id);
          if (q && !q.dead && Math.hypot(q.p.x - f.x, q.p.y - f.y) < 16)
            put('h' + id, '.hm', this.homeWords(L), R.door(id), 1.15, () => this.house(L[0].id));
        }
    }
    for (const [k, e] of this.names)
      if (!used.has(k)) {
        e.remove();
        this.names.delete(k);
      }
  }
  // house -> the named people who live there (0, the keep, is left out: it is yours)
  homes() {
    const M = new Map();
    if (!this.c?.house) return M;
    for (const p of this.c.folk.values()) if (alive(p) && !p.away && p.home) (M.get(p.home) || M.set(p.home, []).get(p.home)).push(p);
    return M;
  }
  homeWords(L) {
    return `Home of ${L.slice(0, 2)
      .map((p) => p.name)
      .join(' and ')}`;
  }
  // one line in the window of a house
  about(piece) {
    if (!this.c?.house) return null;
    const L = this.homes().get(piece.id);
    if (!L) return null;
    return h(
      'div.row',
      { style: 'gap:10px' },
      ...L.slice(0, 3).map((p) => this.pics.face(p, { size: 52, words: p.name, n: 'home-' + p.id }, () => this.house(p.id))),
      h('div.it', { style: 'font-size:15px' }, this.homeWords(L)),
    );
  }

  // ----- each picture -----
  frame(dt) {
    this.pics.frame();
    if (!this.land) return;
    const n = performance.now();
    this.scenes.frame(dt);
    this.tale.frame();
    if (n > this.t) {
      this.t = n + 250;
      this.corner();
      if (this.fol) {
        const p = this.c.folk.get(this.fol);
        if (!alive(p)) this.unfollow();
      }
    }
    if (this.fol && !this.scenes.on) {
      const cam = this.ui.game.stage.cam,
        s = this.ui.game.stage.rites?.whereis(this.fol);
      if (cam.drag || ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((k) => cam.keys.has(k)))
        this.unfollow();
      else if (s) {
        cam.to.x = s.x;
        cam.to.y = s.y;
        if (this.folIn !== !!s.inside) this.bar();
      }
    }
    this.labels();
  }
  // keys that belong to these screens; true when the key is used up
  key(e, k) {
    if (this.scenes.on) {
      if (!e.repeat) this.scenes.skip();
      e.preventDefault();
      return true;
    }
    if (!this.land) return false;
    if (this.tale.open && !this.ui.menu) return this.tale.key(e, k);
    if (this.book && this.ui.menu) return this.book.key(k);
    if (this.found && this.ui.menu) {
      if (k === 'enter') {
        this.found.go();
        return true;
      }
      return false;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return false;
    if (this.ui.menu) {
      if (this.page && k === 'u') {
        this.ui.closeMenu();
        return true;
      }
      return false;
    }
    if (k === 'escape' && this.fol && !this.ui.hands.tool && !this.ui.big) return this.unfollow();
    if (this.ui.root.classList.contains('photo') || (this.k.warNow() && (k === 'b' || this.ui.orders.war()))) return false;
    if (k === 'u') this.house();
    else if (k === 'k') this.chronicle();
    else if (k === 'b') this.feast();
    else if (k === 'n' && (this.fol || !this.ui.hud?.stew?.cur)) this.next();
    else return false;
    return true;
  }
}
export { grown };
