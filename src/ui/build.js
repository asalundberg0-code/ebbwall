// The build screen: stores on top, the board of pieces below, the next army on the right, looks on the left, and the sheet beside a chosen piece.
import { n_many } from '../sim/leaf.js';
import { is_wonder } from '../sim/wonders.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { sign, banner } from './icons.js';
import { Defs, RES, PIC, cap, colour, lookName, many, sides, parts, men, sky, light, skyIcon, cost, costEl, poor, price, nameOf } from './opt.js';

export const TABS = [
  ['walls', 'Walls', 'wall'],
  ['towers', 'Towers', 'tower'],
  ['gates', 'Gates', 'gate'],
  ['marsh', 'Marsh', 'marsh'],
  ['moat', 'Moat', 'moat'],
  ['traps', 'Traps', 'trap'],
  ['inside', 'Inside', 'inside'],
  ['soldiers', 'Soldiers', 'swords'],
];
const table = (t, now) => Object.keys(t).map((k) => [k, t[k].name, t[k].help, k === now]);
export const cloth = (l, size) => banner(l.banner, l.sign, colour('colours', l.c1), colour('colours', l.c2), size);

export class BuildHud {
  constructor(ui) {
    this.ui = ui;
    this.g = ui.game;
    this.tab = '';
    this.clearing = false;
    this.opt = ui.opt;
    const g = this.g;
    this.make();
  }
  make() {
    const g = this.g;
    this.stores = {};
    const st = h('div.stores.board.row');
    for (const k of RES) st.append(h('div.row', { 'data-tip': cap(k) }, ic(k, 26), (this.stores[k] = h('b'))));
    st.append(h('div.row', { 'data-tip': 'Soldiers, and how many you have beds for' }, ic('men', 24), (this.stores.men = h('b'))));
    this.tabs = {};
    const bar = h('div.bar.board.nails');
    TABS.forEach(([id, name, pic], i) =>
      bar.append(
        (this.tabs[id] = btn(name, 'oak', { ic: pic, icSize: 34, cls: 'tab', key: i + 1, n: 'tab-' + id }, () =>
          this.choose(this.tab === id ? '' : id),
        )),
      ),
    );
    bar.append(
      h(
        'div.col',
        { style: 'margin-left:5px;gap:6px' },
        (this.un = btn(
          '',
          'oak',
          { ic: 'undo', icSize: 19, cls: 'sq', tip: 'Undo (Cmd Z)', style: 'width:46px;height:33px;min-height:0', n: 'undo' },
          () => g.undo(),
        )),
        (this.re = btn(
          '',
          'oak',
          { ic: 'redo', icSize: 19, cls: 'sq', tip: 'Redo (Shift Cmd Z)', style: 'width:46px;height:33px;min-height:0', n: 'redo' },
          () => g.redo(),
        )),
      ),
      (this.tabs.remove = btn('Remove', 'oak', { ic: 'remove', icSize: 34, cls: 'tab', key: 'X', n: 'tab-remove' }, () =>
        this.choose(this.tab === 'remove' ? '' : 'remove'),
      )),
      (this.lk = btn('Looks', 'oak', { ic: 'looks', icSize: 34, cls: 'tab', n: 'looks' }, () => this.toggleLooks())),
    );
    this.tray = h('div.tray.board.col', { hidden: true });
    this.army = h('div.army.sheet.col');
    this.looks = h('div.looks.sheet.col', { hidden: true });
    this.piece = h('div.piece.sheet.col', { hidden: true });
    this.float = h('div.float.board', { hidden: true });
    this.el = h(
      'div.hud',
      {},
      st,
      (this.foot = h('div.foot', {}, bar)),
      this.tray,
      (this.right = h('div.right', {}, this.army)),
      this.looks,
      this.piece,
      this.float,
    );
    this.id = 0;
    this.whole = false;
    this.rev = -1;
    this.card();
    this.refresh();
  }

  refresh() {
    const w = this.g.world;
    this.rev = w.rev;
    for (const k of RES) {
      this.stores[k].textContent = w.free ? 'plenty' : w.bag[k];
      this.stores[k].style.fontSize = w.free ? '16px' : '';
    }
    this.stores.men.textContent = `${w.soldiers()} / ${w.room()}`;
    this.un.disabled = !this.g.canUndo();
    this.re.disabled = !this.g.canRedo();
    if (this.tab === 'soldiers') this.fillTray();
    if (!this.looks.hidden) this.fillLooks();
    if (this.id) this.openPiece(this.id);
    this.mendLine();
    this.redden();
  }
  frame() {
    if (this.g.world.rev !== this.rev) this.refresh();
    if (this.id) this.follow();
  }

  // ----- the board of pieces -----
  choose(t) {
    if (t && this.g.state !== 'build') return;
    this.ui.tipOver(t);
    this.tab = t;
    this.clearing = false;
    for (const k in this.tabs) this.tabs[k].classList.toggle('on', k === t);
    if (t && !this.looks.hidden) this.toggleLooks();
    this.tray.hidden = !t;
    if (t) {
      this.closePiece();
      this.fillTray();
    }
    this.ui.hands.set(this.tool());
    if (t === 'walls') this.ui.tip('wall');
    else if (t === 'towers') this.ui.tip('tower');
    else if (t === 'marsh' || t === 'moat') this.ui.tip('paint');
  }
  tool() {
    const o = this.opt;
    switch (this.tab) {
      case 'walls':
        return { do: 'wall', ...o.walls };
      case 'towers':
        return { do: 'tower', ...o.towers };
      case 'gates':
        return { do: 'gate', ...o.gates };
      case 'marsh':
      case 'moat':
        return { do: 'paint', g: this.clearing ? 'clear' : this.tab, r: o[this.tab].r };
      case 'traps':
        return { do: 'trap', ...o.traps };
      case 'inside':
        return { do: 'house', ...o.inside };
      case 'remove':
        return o.remove.what === 'ground' ? { do: 'paint', g: 'clear', r: o.remove.r } : { do: 'remove' };
    }
    return null;
  }
  // some choices rule others out
  fit() {
    const o = this.opt.towers,
      T = Defs.TOWER;
    if (Defs.ARM[o.arm].heavy && !T[o.shape].heavy) o.shape = 'wide';
    if (o.h > T[o.shape].h_max) o.h = T[o.shape].h_max;
    if (Defs.ARM[o.arm].open) o.roof = 'open';
  }
  pick(name, key, items) {
    const o = this.opt[this.tab];
    return h(
      'div',
      {},
      h('div.lab', {}, name),
      h(
        'div.row.wrap',
        { style: 'gap:5px' },
        ...items.map(([v, t, help]) =>
          btn(t, 'oak', { cls: 'sm', picked: o[key] === v, n: `${this.tab}-${key}-${v}`, hover: (on) => this.info(on ? help : '') }, () => {
            const before = { ...o };
            o[key] = v;
            this.clearing = false;
            if (this.tab === 'towers') {
              if (key === 'shape' && !Defs.TOWER[v].heavy && Defs.ARM[o.arm].heavy) o.arm = 'archers';
              if (key === 'roof' && v !== 'open' && Defs.ARM[o.arm].open) o.arm = 'archers';
              this.fit();
            }
            this.fillTray();
            this.ui.hands.set(this.tool());
          }),
        ),
      ),
    );
  }
  fillTray() {
    const row = (...k) => h('div.col', { style: 'gap:8px' }, ...k),
      gap = () => null,
      t = this.tab,
      D = Defs;
    this.say = h('div.info');
    let rows = [];
    if (t === 'walls')
      rows = [
        row(
          this.pick('Made of', 'mat', [
            ['wood', 'Wood', D.WALL.wood.help],
            ['stone', 'Stone', D.WALL.stone.help],
          ]),
          gap(),
          this.pick('Height', 'h', table(D.WALL_H)),
        ),
        row(this.pick('Top', 'top', table(D.TOP))),
      ];
    else if (t === 'towers')
      rows = [
        row(
          this.pick(
            'Shape',
            'shape',
            [
              ['round', 'Round'],
              ['square', 'Square'],
              ['eight', 'Eight-sided'],
              ['wide', 'Wide'],
            ].map(([k, n]) => [k, n, D.TOWER[k].help]),
          ),
          gap(),
          this.pick(
            'Height',
            'h',
            D.TOWER_H.filter((x) => x <= D.TOWER[this.opt.towers.shape].h_max).map((x) => [
              x,
              String(x),
              `Higher sees and shoots farther. ${x} is about ${x * 2} meters.`,
            ]),
          ),
        ),
        row(this.pick('Weapon', 'arm', table(D.ARM))),
        row(this.pick('Roof', 'roof', table(D.ROOF))),
      ];
    else if (t === 'gates') rows = [row(this.pick('Style', 'style', table(D.GATE)))];
    else if (t === 'traps') rows = [row(this.pick('Kind', 'kind', table(D.TRAP)))];
    else if (t === 'inside') rows = [row(this.pick('Kind', 'kind', table(D.HOUSE)))];
    else if (t === 'remove')
      rows = [
        row(
          this.pick('What', 'what', [
            ['pieces', 'Buildings and walls', ''],
            ['ground', 'Moat and marsh', ''],
          ]),
          this.opt.remove.what === 'ground'
            ? this.pick('Brush', 'r', [
                [1, 'Small', ''],
                [1.6, 'Middle', ''],
                [2.5, 'Large', ''],
                [4, 'Huge', ''],
              ])
            : null,
        ),
      ];
    else if (t === 'marsh' || t === 'moat')
      rows = [
        row(
          this.pick('Brush', 'r', [
            [1, 'Small', 'One or two tiles wide.'],
            [1.6, 'Middle', 'Three tiles wide.'],
            [2.5, 'Large', 'Five tiles wide.'],
            [4, 'Huge', 'Eight tiles wide.'],
          ]),
          gap(),
          btn('Dry it out', 'oak', { ic: 'clear', icSize: 18, cls: 'sm', picked: this.clearing, n: 'dry' }, () => {
            this.clearing = !this.clearing;
            this.fillTray();
            this.ui.hands.set(this.tool());
          }),
        ),
      ];
    else if (t === 'soldiers') {
      const w = this.g.world;
      rows = [
        h(
          'div.col',
          { style: 'gap:12px' },
          ...['archer', 'spear', 'swords', 'mason'].map((k) => {
            const u = D.UNIT[k],
              n = w.garrison[k],
              can = (c) => this.g.preview({ do: 'hire', kind: k, n: c }),
              hover = (on) => this.info(on ? `${u.help} ${cost(u.cost)} each.` : ''),
              b = (txt, pic, c) => {
                const pv = can(c);
                return btn(txt, 'oak', { ic: pic, icSize: 14, cls: 'sq', off: !pv.ok, hover, n: `hire-${k}-${c}` }, () => this.g.hire(k, c));
              };
            return h(
              'div.col',
              { style: 'gap:5px' },
              h('div.row', {}, ic(PIC[k], 22), h('b', {}, cap(many(k, 2)))),
              h(
                'div.row',
                { style: 'gap:6px' },
                b('', 'minus', -1),
                h('b', { style: 'width:30px;text-align:center;font-size:20px' }, n),
                b('', 'plus', 1),
                b('+5', null, 5),
              ),
            );
          }),
        ),
      ];
    }
    fill(this.tray, h('h3', { style: 'color:var(--gold)' }, TABS.find((x) => x[0] === t)?.[1] ?? 'Remove'), rows, this.say);
    this.info('');
  }
  info(t) {
    if (!this.say) return;
    if (t) {
      this.say.textContent = t;
      return;
    }
    const pay = price(this.tool() ?? {}),
      c = cost(pay),
      o = this.opt,
      D = Defs;
    this.priced(
      pay,
      {
        walls: () => `${c} for ten tiles. Drag on the ground, or click from corner to corner.`,
        towers: () => `${c}. ${D.ARM[o.towers.arm].help}`,
        gates: () => `${c}. ${D.GATE[o.gates.style].help} Put it on a wall.`,
        traps: () => `${c}. ${D.TRAP[o.traps.kind].help}`,
        inside: () => `${c}. ${D.HOUSE[o.inside.kind].help}`,
        remove: () =>
          o.remove.what === 'ground'
            ? 'Drag over moat or marsh to make it dry ground again.'
            : 'Click a piece, or drag a box over many. You get the full price back, or half after a siege. Undo brings them back.',
        marsh: () => (this.clearing ? 'Drag to make it dry ground again.' : `${c} a tile. ${D.PAINT.marsh.help}`),
        moat: () => (this.clearing ? 'Drag to make it dry ground again.' : `${c} a tile. ${D.PAINT.moat.help}`),
        soldiers: () => 'They find their own posts. Barracks and a bigger keep make room for more.',
      }[this.tab]?.() ?? '',
    );
  }
  // a line that begins with its price; what the store cannot pay is red
  priced(pay, t) {
    const c = cost(pay);
    if (t.startsWith(c)) fill(this.say, costEl(pay), t.slice(c.length));
    else this.say.textContent = t;
    this.redden();
  }
  purse() {
    const w = this.g.world;
    return w.free ? null : w.bag;
  }
  redden() {
    if (!this.tray.hidden) poor(this.tray, this.purse());
  }
  // price at the pointer, and the reason when it cannot go there
  ghost(pv, m) {
    const f = this.float;
    if (!pv) {
      f.hidden = true;
      return;
    }
    const w = this.g.world,
      c = w.free ? (pv.ok ? 'Free' : '') : Object.values(pv.cost).some(Boolean) || pv.ok ? cost(pv.cost) : '';
    f.classList.toggle('go', !!pv.word);
    fill(
      f,
      pv.word ? h('div', { style: 'color:var(--gold);font-size:18px' }, pv.word) : null,
      c ? h('div', {}, c) : null,
      pv.ok ? null : h('div.why', {}, pv.why),
    );
    f.hidden = !f.childNodes.length;
    if (f.hidden) return;
    this.place(f, m);
  }
  // beside the pointer while something is being chosen for removal
  mark(T, m) {
    const f = this.float;
    if (!T) {
      f.hidden = true;
      return;
    }
    f.classList.remove('go');
    const free = !this.g.camp && this.g.world.free;
    fill(
      f,
      T.name ? h('div', {}, T.name) : null,
      T.why ? h('div.why', {}, T.why) : h('div', { style: 'color:var(--gold)' }, T.back || (free ? 'Free Build: nothing to pay back' : '')),
      T.note ? h('div.why', {}, T.note) : null,
    );
    f.hidden = false;
    this.place(f, m);
  }
  // low on the screen the note stands above the pointer, clear of the bar and the map
  place(f, m) {
    const r = f.getBoundingClientRect(),
      low = m.y + 18 + r.height > innerHeight - 110;
    f.style.transform = `translate(${Math.min(m.x + 22, innerWidth - r.width - 8) | 0}px,${Math.max(60, low ? m.y - r.height - 14 : m.y + 18) | 0}px)`;
  }

  // ----- the next army -----
  card() {
    const g = this.g,
      a = g.army,
      open = g.state === 'seen';
    this.foot.hidden = open;
    this.army.classList.toggle('wide', open && parts(a).length > 7);
    const free = g.world.free,
      n = g.session.freeN;
    const top = free
      ? [
          h('div.it', {}, 'Choose an army'),
          h(
            'div.row',
            {},
            btn('', 'parch', { ic: 'left', icSize: 15, cls: 'sq', off: n <= 1, tip: 'Smaller', n: 'army-less' }, () => g.pickArmy(n - 1)),
            h('h3.grow', { style: 'text-align:center' }, a.name),
            btn('', 'parch', { ic: 'right', icSize: 15, cls: 'sq', off: n >= 40, tip: 'Bigger', n: 'army-more' }, () => g.pickArmy(n + 1)),
          ),
          h(
            'div.row',
            { style: 'gap:6px' },
            ...[
              ['day', 'sun', 'By day'],
              ['night', 'moon', 'At night'],
              ['rain', 'rain', 'In rain'],
              ['mist', 'mist', 'In mist'],
            ].map(([k, p, t]) =>
              btn('', 'parch', { ic: p, icSize: 20, cls: 'sq.grow', tip: t, picked: light(a) === k, n: 'sky-' + k }, () => g.pickSky(k)),
            ),
          ),
        ]
      : [h('div', {}, h('div.it', {}, `Army ${a.n}${a.n <= 12 ? ' of 12' : ''}`), h('h2', {}, a.name))];
    fill(
      this.army,
      ...top,
      h('div.row', {}, ic(skyIcon(a), 22), h('span', {}, `${n_many(men(a), 'man', 'men')} from ${sides(a)}, ${sky(a)}.`)),
      ...(open
        ? [
            h('div.it', {}, a.line),
            rule(),
            h(
              'div.parts' + (parts(a).length > 7 ? '.two' : ''),
              {},
              ...parts(a).map(([k, c]) =>
                h(
                  'div.row.part',
                  { 'data-tip': (Defs.UNIT[k] ?? Defs.ENGINE[k])?.help },
                  h('b', {}, c),
                  ic(PIC[k], 19),
                  h('span', {}, k === 'redlord' ? 'The Red Lord' : cap(many(k, c))),
                ),
              ),
            ),
            rule(),
            h(
              'div.' + (parts(a).length > 7 ? 'row' : 'col'),
              {},
              btn('Let them come', 'red', { ic: 'swords', icSize: 24, cls: 'big.grow', n: 'come' }, () => g.letThemCome()),
              btn('Keep building', 'parch', { n: 'keep', style: parts(a).length > 7 ? 'min-height:48px' : '' }, () => g.keepBuilding()),
            ),
          ]
        : [btn('Look at the next army', 'brass', { style: 'min-height:44px;font-size:17px', n: 'look' }, () => g.look())]),
    );
    this.mendLine();
  }
  mendLine() {
    this.mb?.remove();
    this.mb = null;
    const g = this.g;
    if (!g.hurt()) return;
    const pv = g.preview({ do: 'mend' });
    this.mb = btn(
      pv.ok ? `Mend all: ${cost(pv.cost)}` : 'Mend all',
      'parch',
      { ic: 'hammer', icSize: 19, off: !pv.ok, n: 'mend', style: 'white-space:normal' },
      () => g.mend(),
    );
    this.army.append(this.mb, ...(pv.ok ? [] : []));
    if (!pv.ok) this.mb.append(h('i', {}, pv.why));
  }

  lookNow() {
    return this.g.world.look;
  }
  // ----- looks for the whole castle -----
  toggleLooks() {
    this.looks.hidden = !this.looks.hidden;
    this.lk.classList.toggle('on', !this.looks.hidden);
    if (!this.looks.hidden) {
      if (this.tab) this.choose('');
      this.closePiece();
      this.fillLooks();
    }
  }
  swatches(name, key, now, f) {
    const t = Defs.LOOK_KEYS[key];
    return h(
      'div.row',
      { style: 'align-items:flex-start' },
      h('span.lab', { style: 'padding-top:4px' }, name),
      h(
        'div.row.wrap',
        { style: 'gap:5px' },
        ...Object.keys(Defs.LOOKS[t]).map((k) =>
          btn(
            '',
            'parch',
            {
              cls: 'sw',
              tip: lookName(t, k),
              picked: k === now,
              n: `${key}-${k}`,
              style: `background:linear-gradient(rgba(255,255,255,.22),transparent 45%,rgba(0,0,0,.16)),${colour(t, k)}`,
            },
            () => f(k),
          ),
        ),
      ),
    );
  }
  fillLooks() {
    const g = this.g,
      l = this.lookNow(),
      set = (k) => (v) => g.setLook(k, v);
    const pics = (name, key, draw) =>
      h(
        'div.row',
        { style: 'align-items:flex-start' },
        h('span.lab', { style: 'padding-top:10px' }, name),
        h(
          'div.row.wrap',
          { style: 'gap:5px' },
          ...Object.keys(Defs.LOOKS[Defs.LOOK_KEYS[key]]).map((k) =>
            btn(
              '',
              'parch',
              {
                cls: 'sq',
                html: draw(k),
                picked: l[key] === k,
                tip: lookName(Defs.LOOK_KEYS[key], k),
                n: `${key}-${k}`,
                style: 'width:52px;height:48px',
              },
              () => set(key)(k),
            ),
          ),
        ),
      );
    const words = (name, key) =>
      h(
        'div.row',
        { style: 'align-items:flex-start' },
        h('span.lab', { style: 'padding-top:5px' }, name),
        h(
          'div.row.wrap',
          { style: 'gap:5px' },
          ...Object.keys(Defs.LOOKS[Defs.LOOK_KEYS[key]]).map((k) =>
            btn(
              lookName(Defs.LOOK_KEYS[key], k)
                .replace(/ (teeth|rim|slits)$/, '')
                .replace('Tall and lit', 'Tall'),
              'parch',
              { cls: 'sm', tip: lookName(Defs.LOOK_KEYS[key], k), style: 'padding:3px 8px 4px', picked: l[key] === k, n: `${key}-${k}` },
              () => set(key)(k),
            ),
          ),
        ),
      );
    fill(
      this.looks,
      h(
        'div.row',
        { style: 'gap:16px' },
        h('span.ico', { html: cloth(l, 66) }),
        h('div.grow', {}, h('h2', {}, 'Your castle\u2019s looks'), h('div.it', { style: 'font-size:15px' }, 'Free. Change them any time.')),
        btn('', 'parch', { ic: 'cross', icSize: 13, cls: 'sq.sm', tip: 'Close', n: 'looks-close' }, () => this.toggleLooks()),
      ),
      rule(),
      this.swatches('Stone', 'stone', l.stone, set('stone')),
      this.swatches('Timber', 'timber', l.timber, set('timber')),
      this.swatches('Roofs', 'roof', l.roof, set('roof')),
      this.swatches('Main color', 'c1', l.c1, set('c1')),
      this.swatches('Second color', 'c2', l.c2, set('c2')),
      pics('Banner', 'banner', (k) => cloth({ ...l, banner: k }, 38)),
      h(
        'div.row',
        { style: 'gap:4px' },
        ...Object.keys(Defs.LOOKS.signs)
          .filter((k) => !Defs.LOOKS.signs[k].king || k === l.sign)
          .map((k) =>
            btn(
              '',
              'parch',
              { cls: 'sq', html: sign(k, 27), picked: l.sign === k, tip: lookName('signs', k), n: `sign-${k}`, style: 'width:42px;height:42px' },
              () => set('sign')(k),
            ),
          ),
      ),
      words('Wall tops', 'crown'),
      words('Windows', 'window'),
    );
  }

  // ----- the sheet beside a chosen piece -----
  openPiece(id) {
    const g = this.g,
      w = g.world,
      p = w.pieces.get(id);
    if (!p || p.dead) return this.closePiece();
    const first = this.id !== id;
    this.id = id;
    if (first) this.whole = false;
    const E = this.piece,
      D = Defs,
      all = () => this.whole && p.kind === 'wall';
    const set = (s) => g.change(id, s, all());
    const say = h('div.say.it'),
      tell = (t) => (say.textContent = t);
    const row = (name, items, cmd) =>
      h(
        'div.row',
        { style: 'align-items:flex-start' },
        h('span.lab', { style: 'padding-top:6px' }, name),
        h(
          'div.row.wrap',
          { style: 'gap:5px' },
          ...items.map(([v, t, help, on]) => {
            const c = cmd(v),
              pv = on ? null : g.preview(c);
            return btn(
              t,
              'parch',
              {
                cls: 'sm',
                picked: on,
                off: !on && !pv.ok,
                n: `piece-${name}-${v}`,
                hover: (q) => tell(q ? `${help} ${on ? '' : pv.ok ? cost(pv.cost) + '.' : pv.why}` : ''),
              },
              () => {
                if (!on) g.order(c);
              },
            );
          }),
        ),
      );
    const ch = (key) => (v) => ({ do: 'change', ids: all() ? g.joined(id) : [id], set: { [key]: v } });
    const kids = [],
      wear = p.share(),
      run = p.kind === 'wall' ? g.joined(id).length : 1;
    kids.push(
      h(
        'div.row',
        {},
        h('h3.grow', {}, nameOf(p)),
        btn('', 'parch', { ic: 'cross', icSize: 12, cls: 'sq.sm', tip: 'Close (Esc)', n: 'piece-close' }, () => this.closePiece()),
      ),
      h(
        'div.health',
        { 'data-tip': wear > 0.99 ? 'Sound' : `${Math.round(wear * 100)} of 100 left` },
        h('div', { style: `width:${wear * 100}%;background:${wear > 0.66 ? '#5f7d35' : wear > 0.33 ? '#c08a2a' : '#a63324'}` }),
      ),
    );
    if (run > 1)
      kids.push(
        h(
          'div.row',
          { style: 'gap:6px' },
          ...[
            [false, 'This length'],
            [true, 'Whole wall'],
          ].map(([v, t]) =>
            btn(t, 'parch', { cls: 'sm.grow', picked: this.whole === v, n: 'whole-' + v }, () => {
              this.whole = v;
              this.openPiece(id);
            }),
          ),
        ),
      );
    if (p.kind === 'wall')
      kids.push(
        row(
          'Height',
          Object.keys(D.WALL_H).map((k) => [D.WALL_H[k].h, D.WALL_H[k].name, D.WALL_H[k].help, Math.abs(D.WALL_H[k].h - p.h) < 0.01]),
          ch('h'),
        ),
        row('Top', table(D.TOP, p.top), ch('top')),
        row(
          'Made of',
          [
            ['wood', 'Wood', D.WALL.wood.help, p.mat === 'wood'],
            ['stone', 'Stone', D.WALL.stone.help, p.mat === 'stone'],
          ],
          ch('mat'),
        ),
      );
    else if (p.kind === 'tower')
      kids.push(
        row(
          'Height',
          D.TOWER_H.map((x) => [x, String(x), 'Higher sees and shoots farther.', Math.abs(x - p.h) < 0.01]),
          ch('h'),
        ),
        row(
          'Shape',
          [
            ['round', 'Round'],
            ['square', 'Square'],
            ['eight', 'Eight'],
            ['wide', 'Wide'],
          ].map(([k, n]) => [k, n, D.TOWER[k].help, p.shape === k]),
          ch('shape'),
        ),
        row('Weapon', table(D.ARM, p.arm), ch('arm')),
        row('Roof', table(D.ROOF, p.roof), ch('roof')),
      );
    else if (p.kind === 'gate') kids.push(row('Style', table(D.GATE, p.sub), ch('style')));
    else if (p.kind === 'keep') {
      kids.push(h('div.it', {}, this.helpOf(p)));
      if (p.stage < 3) {
        const c = { do: 'keep', stage: p.stage + 1, style: p.sub },
          pv = g.preview(c),
          nx = D.KEEP.stages[p.stage];
        kids.push(
          btn(`Build it up: ${nx.name}`, 'brass', { off: !pv.ok, n: 'keep-up' }, () => g.order(c)),
          h('div', { style: 'font-size:15px' }, `${nx.help} ${pv.ok ? cost(pv.cost) + '.' : pv.why}`),
        );
      }
      kids.push(row('Style', table(D.KEEP.styles, p.sub), (v) => ({ do: 'keep', stage: p.stage, style: v })));
    } else kids.push(h('div.it', {}, this.helpOf(p)));
    const l = w.look_of(p),
      cols =
        {
          wall: p.mat === 'stone' ? ['stone'] : ['timber'],
          tower: ['stone', 'roof'],
          gate: ['stone', 'roof'],
          keep: ['stone', 'roof'],
          house: is_wonder(p.sub) ? [] : ['timber', 'roof'],
        }[p.kind] || [];
    if (is_wonder(p.sub)) kids.push(btn('Great works', 'parch', { ic: 'wonder', icSize: 18, n: 'to-wonders' }, () => this.ui.openWonders()));
    for (const k of cols) kids.push(this.swatches({ stone: 'Stone', timber: 'Timber', roof: 'Roof' }[k], k, l[k], (v) => set({ look: { [k]: v } })));
    const foot = h('div.row', { style: 'gap:8px' });
    if (['wall', 'tower', 'gate'].includes(p.kind))
      foot.append(
        btn(
          'Hold here',
          'parch',
          { ic: 'hold', icSize: 18, picked: p.hold, n: 'hold', hover: (q) => tell(q ? 'Your reserve goes to this place first.' : '') },
          () => set({ hold: !p.hold }),
        ),
      );
    let gives = '';
    if (p.kind !== 'keep') {
      const ids = all() ? g.joined(id) : [id],
        T = g.taking(ids);
      foot.append(btn('Remove', 'red', { ic: 'remove', icSize: 18, off: !T.ids.length, n: 'remove' }, () => this.ui.remove(ids)));
      gives = T.why || T.back;
    }
    fill(E, ...kids, say, foot, gives ? h('div.it.gives', {}, gives + (/\.$/.test(gives) ? '' : '.')) : null);
    E.hidden = false;
    if (first) {
      g.stage.select(id);
      this.pos = null;
      this.follow();
    }
  }
  helpOf(p) {
    return p.kind === 'keep' ? 'If they take it, the siege is lost.' : (p.kind === 'trap' ? Defs.TRAP : Defs.HOUSE)[p.sub].help;
  }
  closePiece() {
    if (!this.id) return;
    this.id = 0;
    this.piece.hidden = true;
    this.g.stage.select(0);
  }
  follow() {
    const p = this.g.world.pieces.get(this.id);
    if (!p || p.dead) return this.closePiece();
    let s = this.g.stage.screen_of(p.p, p.h * 0.6);
    if (!s || s.behind) s = { x: innerWidth / 2, y: innerHeight / 2 };
    const W = this.piece.offsetWidth,
      H = this.piece.offsetHeight,
      right = innerWidth - 340;
    let x = s.x + 76;
    if (x + W > right) x = s.x - 76 - W;
    x = Math.max(14, Math.min(x, right - W));
    let y = Math.max(66, Math.min(s.y - H / 2, innerHeight - H - 112));
    y = Math.max(8, y);
    const q = (this.pos ??= { x, y });
    q.x += (x - q.x) * 0.25;
    q.y += (y - q.y) * 0.25;
    this.piece.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
  }
}
