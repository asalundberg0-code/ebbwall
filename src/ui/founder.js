// Who rules: the first screen of a new campaign, and the greeting in an old one. Everything has a good answer already, so one click begins.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, fill } from './dom.js';
import { cloth } from './build.js';
import { Defs, colour, lookName } from './opt.js';
import { lookOf } from './pics.js';
import { arms } from './faces.js';
import { FOUND, HOUSE_NAMES, NAMES, TRAITS, age, holder, ruler, JOBS } from '../sim/people.js';
import { face } from '../sim/face.js';
import { levelRow } from './council.js';
import { kin_face } from './faces.js';
import { KINGDOMS } from '../sim/power/kingdoms.js';
import { first_ruler } from '../app/session.js';

const C1 = ['navy', 'crimson', 'forest', 'teal', 'violet', 'black', 'orange', 'rose'],
  C2 = ['gold', 'white', 'sand', 'sky', 'crimson', 'navy'];
export class Founder {
  constructor(ui, box, old) {
    this.ui = ui;
    this.box = box;
    this.old = old;
    this.pics = ui.folk.pics;
    this.k = ui.game.camp;
    const c = (this.c = this.k.c),
      r = (this.r = ruler(c)),
      l = lookOf(c);
    box.classList.add('founder');
    this.roll = 0;
    this.o = { name: r.name, sex: r.sex, house: c.house.name, traits: [...r.traits], look: { c1: l.c1, c2: l.c2, sign: l.sign, banner: l.banner } };
    if (!FOUND.good.includes(this.o.traits[0]) || !FOUND.but.includes(this.o.traits[1])) this.o.traits = ['kind', 'proud'];
    this.faces = this.six();
    this.o.face = 0;
    this.short = !!old;
    this.draw();
  }
  // six faces to choose from; the first is the ruler as he came
  six() {
    const c = this.c,
      s = c.seed * 31 + this.roll * 977 + (this.o.sex === 'f' ? 5e5 : 0),
      first = !this.roll && this.o.sex === this.r.sex ? [this.r.face] : [];
    return [...first, ...Array.from({ length: 6 }, (_, i) => face(s + i * 13 + 1))].slice(0, 6);
  }
  who(i = this.o.face) {
    return {
      id: this.r.id,
      name: this.o.name,
      sex: this.o.sex,
      born: this.r.born,
      face: this.faces[i],
      traits: this.o.traits,
      mood: 70,
      kin: 'ruler',
    };
  }
  look() {
    return { ...lookOf(this.c), ...this.o.look };
  }
  names() {
    const L = NAMES[this.o.sex],
      used = new Set([...this.c.folk.values()].filter((p) => p !== this.r).map((p) => p.name));
    return L.filter((n) => !used.has(n));
  }
  other(list, now) {
    const i = list.indexOf(now);
    return list[(i + 1 + Math.floor(this.ui.game.random() * (list.length - 2))) % list.length];
  }
  cmd() {
    const o = this.o,
      r = this.r,
      x = { do: 'person', what: 'found', who: r.id, name: o.name.trim(), sex: o.sex, house: o.house.trim(), traits: [...o.traits] };
    if (this.faces[o.face] !== r.face) x.face = this.faces[o.face];
    return x;
  }
  save() {
    const i = this.box.querySelector('[data-n=ruler-name]'),
      j = this.box.querySelector('[data-n=house-name]');
    if (i) this.o.name = i.value;
    if (j) this.o.house = j.value;
  }
  set(k, v) {
    this.save();
    this.o[k] = v;
    if (k === 'sex') {
      this.roll = 0;
      this.faces = this.six();
      this.o.face = 0;
      this.o.name = v === this.r.sex ? this.r.name : this.names()[0];
    }
    this.draw();
  }
  // plain: begin with everything as it came
  go(plain) {
    this.save();
    const cmd = plain ? { do: 'person', what: 'found', who: this.r.id } : this.cmd(),
      r = this.k.act(cmd, true);
    if (!r.ok) {
      this.why = r.why;
      this.ui.game.sound.play('no', 0.5);
      this.draw();
      return false;
    }
    if (!plain) {
      const l = lookOf(this.c),
        set = {};
      for (const k in this.o.look) if (l[k] !== this.o.look[k]) set[k] = this.o.look[k];
      if (Object.keys(set).length) {
        const q = this.k.order({ do: 'look', set }, true);
        if (!q.ok) this.ui.say(q.why, true);
      }
    }
    this.ui.folk.founded(this.old);
    return true;
  }
  field(n, label, v) {
    const e = h('input.name', { value: v, maxlength: 14, 'aria-label': label, 'data-n': n, spellcheck: 'false' });
    e.addEventListener('keydown', (x) => {
      x.stopPropagation();
      if (x.key === 'Enter') this.go();
      else if (x.key === 'Escape') e.blur();
    });
    e.addEventListener('input', () => {
      this.why = '';
      const t = this.box.querySelector('.fme h2');
      if (n === 'ruler-name' && t) t.textContent = e.value || '\u2026';
    });
    return e;
  }
  draw() {
    const c = this.c,
      o = this.o,
      me = this.who(),
      S = innerHeight < 840 ? 236 : 264,
      T = o.traits,
      a = this.k.ask(this.cmd()),
      left = h(
        'div.fme',
        {},
        this.pics.pic(me, { size: S, look: this.look(), ruler: this.r.id, mood: 70 }),
        h('h2', {}, o.name),
        h(
          'div.it',
          { style: 'font-size:17px' },
          `${n_many(age(c, this.r), 'year')} old, ${TRAITS[T[0]].name.toLowerCase()} and ${TRAITS[T[1]].name.toLowerCase()}`,
        ),
        this.short
          ? null
          : h(
              'div.row',
              { style: 'gap:16px;height:84px' },
              arms(null, o.house || 'x', { look: this.look(), size: 62 }),
              h('span.ico', { html: cloth(this.look(), 78) }),
            ),
      );
    const chip = (t, on, n, f, tip) => btn(t, 'parch', { cls: 'sm', picked: on, n, tip }, f),
      sw = (k, v) =>
        btn(
          '',
          'oak',
          { cls: 'sw', picked: o.look[k] === v, tip: lookName('colours', v), style: `background:${colour('colours', v)}`, n: `${k}-${v}` },
          () => {
            this.save();
            o.look[k] = v;
            if (o.look.c1 === o.look.c2) o.look[k === 'c1' ? 'c2' : 'c1'] = k === 'c1' ? 'gold' : 'navy';
            this.draw();
          },
        ),
      row = (t, ...k) => h('div.r1', {}, h('span', {}, t), h('div.row.wrap', { style: 'gap:5px' }, ...k));
    if (this.short) {
      const P = ['steward', 'captain', 'reeve', 'huntsman', 'healer', 'builder'].map((j) => holder(c, j)).filter(Boolean);
      fill(
        this.box,
        h('h1', {}, 'They have come to see who you are'),
        h('div.greetrow', {}, ...P.map((p) => this.pics.face(p, { size: 84, words: p.name, under: JOBS[p.job].word.split(' ')[0], off: true }))),
        h(
          'div.fgrid',
          { style: 'grid-template-columns:304px 420px' },
          left,
          h(
            'div.sheet.fset',
            {},
            h(
              'div',
              { style: 'font-size:18px;line-height:1.35' },
              'This town has built, eaten and fought without ever asking your name. Now it wants to know.',
            ),
            row(
              'Your name',
              this.field('ruler-name', 'Your name', o.name),
              btn('Another', 'parch', { cls: 'sm', n: 'name-other' }, () => this.set('name', this.other(this.names(), o.name))),
            ),
            h('div.rulesaid', {}, `${TRAITS[T[0]].name}: ${TRAITS[T[0]].says}. ${TRAITS[T[1]].name}: ${TRAITS[T[1]].says}.`),
            h('div.it', {}, 'From now on people grow older, marry, quarrel and die, and one day somebody follows you.'),
            this.why || !a.ok ? h('div', { style: 'color:var(--red);font-weight:700' }, this.why || a.why) : null,
            h(
              'div.row',
              { style: 'margin-top:4px' },
              btn('That is me', 'brass', { cls: 'big.grow', n: 'found-go' }, () => this.go()),
              btn('Change more', 'parch', { cls: 'big', n: 'found-more' }, () => {
                this.save();
                this.short = false;
                this.draw();
              }),
            ),
          ),
        ),
      );
      return;
    }
    fill(
      this.box,
      h('h1', {}, this.old ? 'Who rules here?' : 'Who should rule Ebbwall?'),
      h(
        'div.fgrid',
        {},
        left,
        h(
          'div.sheet.fset',
          {},
          row(
            'Name',
            this.field('ruler-name', 'Name', o.name),
            btn('Another', 'parch', { cls: 'sm', n: 'name-other' }, () => this.set('name', this.other(this.names(), o.name))),
            h('span.grow'),
            chip('Lord', o.sex === 'm', 'sex-m', () => this.set('sex', 'm')),
            chip('Lady', o.sex === 'f', 'sex-f', () => this.set('sex', 'f')),
          ),
          row(
            'Face',
            h(
              'div.f6',
              {},
              ...this.faces.map((f, i) =>
                this.pics.face(this.who(i), { size: 60, on: o.face === i, look: this.look(), mood: 70, n: 'face-' + i }, () => this.set('face', i)),
              ),
            ),
          ),
          row(
            '',
            btn('Six other faces', 'parch', { cls: 'sm', n: 'faces-other' }, () => {
              this.save();
              this.roll++;
              this.faces = this.six();
              this.o.face = 0;
              this.draw();
            }),
          ),
          row(
            'Strength',
            ...FOUND.good.map((t) =>
              chip(
                TRAITS[t].name,
                T[0] === t,
                'good-' + t,
                () => {
                  const b = T[1],
                    bad = TRAITS[t].not === b || TRAITS[b].not === t;
                  this.set('traits', [t, bad ? FOUND.but.find((x) => TRAITS[t].not !== x && TRAITS[x].not !== t) : b]);
                },
                TRAITS[t].says,
              ),
            ),
          ),
          row(
            'Weakness',
            ...FOUND.but.map((t) =>
              chip(
                TRAITS[t].name,
                T[1] === t,
                'but-' + t,
                () => {
                  const g = T[0],
                    bad = TRAITS[t].not === g || TRAITS[g].not === t;
                  this.set('traits', [bad ? FOUND.good.find((x) => TRAITS[t].not !== x && TRAITS[x].not !== t) : g, t]);
                },
                TRAITS[t].says,
              ),
            ),
          ),
          h('div.rulesaid', {}, h('b', {}, TRAITS[T[0]].name), `: ${TRAITS[T[0]].says}. `, h('b', {}, TRAITS[T[1]].name), `: ${TRAITS[T[1]].says}.`),
          row(
            'House',
            this.field('house-name', 'House', o.house),
            btn('Another', 'parch', { cls: 'sm', n: 'house-other' }, () => this.set('house', this.other(HOUSE_NAMES, o.house))),
          ),
          row('Banner', ...C1.map((v) => sw('c1', v))),
          row('', ...C2.map((v) => sw('c2', v))),
          row(
            '',
            ...Object.keys(Defs.LOOKS.signs)
              .filter((v) => !Defs.LOOKS.signs[v].king || v === o.look.sign)
              .map((v) =>
                btn('', 'parch', { cls: 'sq.sm', picked: o.look.sign === v, tip: lookName('signs', v), html: signOf(v), n: 'sign-' + v }, () => {
                  this.save();
                  o.look.sign = v;
                  this.draw();
                }),
              ),
          ),
          ...(this.old
            ? []
            : levelRow(
                this.k,
                () => {
                  this.save();
                  this.draw();
                },
                row,
              )),
          this.why || !a.ok ? h('div', { style: 'color:var(--red);font-weight:700' }, this.why || a.why) : null,
        ),
      ),
      h(
        'div.row',
        { style: 'gap:12px' },
        btn('Begin', 'brass', { cls: 'big', style: 'min-width:210px', n: 'found-go' }, () => this.go()),
        this.old ? null : btn('Just start, all this can wait', 'oak', { cls: 'big', n: 'found-plain' }, () => this.go(true)),
      ),
    );
  }
}
// The same questions on the page of a new game, before there is a land (play/newgame.js). y: the ruler as first_ruler() made him; it is changed in place.
export class RulerForm {
  constructor(page, box, id, y) {
    this.page = page;
    this.box = box;
    this.id = id;
    this.y = y;
    this.roll = 0;
    this.faces = this.six(y.face);
    this.draw();
  }
  // the ruler of the kingdom and his relations, so that everybody looks like that people
  six(first) {
    const f = first_ruler(this.id),
      own = this.y.sex === f.sex && !this.roll ? [f.face] : [],
      L = [...own, ...Array.from({ length: 6 }, (_, i) => kin_face(f.face, i + 1 + this.roll * 6 + (this.y.sex === 'f' ? 500 : 0)))].slice(0, 6);
    if (first && !L.some((x) => JSON.stringify(x) === JSON.stringify(first))) L[0] = first;
    return L;
  }
  set(k, v, bar = true) {
    this.y[k] = v;
    this.y.changed = true;
    this.draw();
    if (bar) this.page.drawBar();
  }
  next(list, now) {
    return list[(list.indexOf(now) + 1) % list.length];
  }
  input(n, label, k) {
    const e = h('input.name', { value: this.y[k], maxlength: 14, 'aria-label': label, 'data-n': n, spellcheck: 'false' });
    e.addEventListener('keydown', (x) => {
      x.stopPropagation();
      if (x.key === 'Enter' || x.key === 'Escape') e.blur();
    });
    e.addEventListener('input', () => {
      this.y[k] = e.value;
      this.y.changed = true;
      this.page.named();
    });
    return e;
  }
  draw() {
    const y = this.y,
      K = KINGDOMS[this.id],
      again = (n, f) => btn('Another', 'parch', { cls: 'sm', n }, f),
      sex = (t, v) =>
        btn(t, 'parch', { cls: 'sm', picked: y.sex === v, n: 'sex-' + v }, () => {
          if (y.sex === v) return;
          y.sex = v;
          this.roll = 0;
          this.faces = this.six();
          y.face = this.faces[0];
          const f = first_ruler(this.id);
          this.set('name', f.sex === v ? f.name : K.names[v][0]);
        }),
      sw = (k, v) =>
        btn(
          '',
          'oak',
          { cls: 'sw', picked: y.look[k] === v, tip: lookName('colours', v), style: `background:${colour('colours', v)}`, n: `${k}-${v}` },
          () => {
            const l = { ...y.look, [k]: v };
            if (l.c1 === l.c2) l[k === 'c1' ? 'c2' : 'c1'] = k === 'c1' ? (v === 'white' ? 'navy' : 'white') : v === 'navy' ? 'crimson' : 'navy';
            this.set('look', l);
          },
        ),
      own = first_ruler(this.id).look,
      colours = (k, L) => h('div.row.wrap', { style: 'gap:5px' }, ...[own[k], ...L.filter((v) => v !== own[k])].slice(0, 8).map((v) => sw(k, v)));
    fill(
      this.box,
      h('div.nghead', {}, h('span.ico', { html: cloth(y.look, 62) }), h('h2', {}, 'Who rules here?')),
      h(
        'div.rform',
        {},
        h('span', {}, 'Name'),
        h(
          'div.row',
          {},
          this.input('ruler-name', 'Name', 'name'),
          again('name-other', () => this.set('name', this.next(K.names[y.sex], y.name))),
        ),
        h('span', {}, ''),
        h('div.row', {}, sex('Lord', 'm'), sex('Lady', 'f')),
        h('span', {}, 'Face'),
        h(
          'div.six',
          {},
          ...this.faces.map((f, i) => {
            const b = h(
              'button' + (y.face === f || JSON.stringify(y.face) === JSON.stringify(f) ? '.on' : ''),
              { type: 'button', 'data-n': 'face-' + i, 'aria-label': 'Face ' + (i + 1), onclick: () => this.set('face', f) },
              this.page.pic(this.id, { ...y, face: f }, 46),
            );
            b.tabIndex = -1;
            return b;
          }),
        ),
        h('span', {}, ''),
        h(
          'div.row',
          {},
          btn('Six other faces', 'parch', { cls: 'sm', n: 'faces-other' }, () => {
            this.roll++;
            this.faces = this.six();
            this.set('face', this.faces[0]);
          }),
        ),
        h('span', {}, 'House'),
        h(
          'div.row',
          {},
          this.input('house-name', 'House', 'house'),
          again('house-other', () => this.set('house', this.next([first_ruler(this.id).house, ...HOUSE_NAMES], y.house))),
        ),
        h('span', {}, 'Banner'),
        colours('c1', C1),
        h('span', {}, ''),
        colours('c2', C2),
      ),
    );
  }
}
import { sign } from './icons.js';
const signOf = (v) => sign(v, 22);
export { ic };
