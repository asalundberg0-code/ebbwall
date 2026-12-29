// The one screen of the Long Campaign: goods on top, the goal under them, tools below, one panel at a time on the left, news on the right.
import { n_many } from '../sim/leaf.js';
import { spent } from '../view/budget.js';
import { Jumps } from './jumps.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { BuildHud } from './build.js';
import { Defs, PIC, cap, cost, costEl, price, many, list, nameOf } from './opt.js';
import { GOODS, SEASONS, ME, total, seasonOf } from '../app/campaign_game.js';
import { GroupBar } from './orders.js';
import { Clock } from './clock.js';
import { Reasons, num } from './stats.js';
import { offerCard, offer_due, barRoom } from './council.js';
import { HOSTS } from '../sim/endless.js';
import { suits } from '../sim/city.js';
import { whereTo, toName, goalKey, setOut } from './send.js';
import { marchers, wing_name, guardSay } from './wings.js';
import { fillArmy, menRow, gearRow, reportCard, prisonCard, lookFrame } from './war.js';
import { known, heads } from '../sim/war.js';
import { watch_words } from '../sim/watch.js';
import { CHAIN } from '../sim/food.js';
import { StewardCard, ask2 } from './steward.js';
import { page_for, page_of_piece } from '../sim/guide.js';
import { page_of_left } from './guide.js';
import { ground } from '../sim/steward.js';
import { joined, linked, built, room_for, may_stand, VILLAGE, extras } from '../sim/realm.js';
import { flow_all, on_the_way, fits, gap, GAP, lasts } from '../sim/explain.js';
import { household } from '../sim/first.js';
import { Upgrades } from './upgrade.js';
import { Study } from './research.js';
import { greatAt, fillGreat } from './wonders.js';
import { ProblemMark } from './problems.js';
import { seat_id } from '../sim/seat.js';
import { KINGDOMS } from '../sim/power/kingdoms.js';

export const GROUPS = {
  homes: ['house', 'well', 'tavern', 'chapel', 'scriptorium'],
  food: ['farm', 'mill', 'bakery', 'pasture', 'butcher', 'dairy', 'smokehouse', 'hunter', 'fisher', 'orchard', 'hopfield', 'brewery', 'granary'],
  work: ['woodcutter', 'quarry', 'mine', 'market', 'storehouse'],
  war: ['barracks', 'yard', 'smithy', 'stable', 'watchtower', 'bell'],
  great: ['tower', 'arena', 'harbour', 'library', 'palace', 'cathedral'],
};
export const LTABS = [
  ['homes', 'Homes', 'house'],
  ['food', 'Food', 'farm'],
  ['work', 'Work', 'woodcutter'],
  ['war', 'War', 'barracks'],
  ['walls', 'Walls', 'wall'],
  ['towers', 'Towers', 'tower'],
  ['gates', 'Gates', 'gate'],
  ['ground', 'Ground', 'moat'],
  ['soldiers', 'Soldiers', 'swords'],
];
// the food tools stand in rows, a row for a chain: an arrow means that the first feeds the next
const FOODROWS = [
  ['Bread', ['farm', '>', 'mill', '>', 'bakery']],
  ['Herds', ['pasture', '>', 'butcher', 'dairy', 'smokehouse']],
  ['Wild and fruit', ['hunter', 'fisher', 'orchard']],
  ['Beer', ['hopfield', '>', 'brewery']],
  ['Store', ['granary']],
];
export const LORD_COL = { fen: '#3f7a52', crag: '#5b6b86', vale: '#c7962e', ember: '#a8321c', mere: '#6fa3c7', holt: '#cc6a27', tor: '#26232a' };
export const ownerCol = (c, o) => (o === ME ? '#2f5fa8' : o ? (c.lords.get(o)?.colour ?? (c.full ? KINGDOMS[o]?.look.hex[0] : null) ?? LORD_COL[o] ?? HOSTS[o]?.col ?? '#a8321c') : '#8a7a60');
const KINDS = ['archer', 'spear', 'swords', 'knight', 'mason', 'crew', 'crossbow', 'pike', 'rider', 'scout', 'sapper'],
  HERO = { ysolt: 'Ysolt', bram: 'Bram', wren: 'Wren' },
  r0 = (v) => Math.round(v || 0);
const kindName = (k) => cap(many(k, 2)),
  houseDef = (k) => {
    const d = Defs.HOUSE[k] ?? { name: cap(k), help: '', cost: {} };
    return { name: d.name, cost: d.cost, help: HELP[k] ?? d.help };
  };
// buildings the sieges know too do something else here
const HELP = {
  mill: 'Grinds grain into flour: 40% more meals. One mill serves four farms.',
  house: 'A home for five people. Happy people make it bigger by themselves.',
  well: 'Fires near it go out sooner.',
  market: 'Earns gold every day, and lets you buy and sell.',
  barracks: 'Beds for 12 more soldiers.',
  yard: 'Mending costs less and goes faster.',
};
const moodWord = (m) => (m >= 75 ? 'Happy' : m >= 55 ? 'Content' : m >= 40 ? 'Uneasy' : m >= 25 ? 'Angry' : 'Leaving'),
  moodCol = (m) => (m >= 55 ? '#5f7d35' : m >= 40 ? '#c08a2a' : '#a63324');
export const days = (n) =>
  !Number.isFinite(n) || n > 99 ? 'plenty' : `${Math.max(0, n) < 10 ? Math.max(0, Math.round(n * 10) / 10) : Math.round(n)} days`;

export class CityHud extends BuildHud {
  make() {
    const g = this.g;
    this.k = g.camp;
    this.c = this.k.c;
    this.opt.homes ??= { kind: 'house' };
    this.opt.food ??= { kind: 'farm' };
    this.opt.work ??= { kind: 'woodcutter' };
    this.opt.war ??= { kind: 'barracks' };
    this.opt.ground ??= { what: 'marsh', r: 1.6, kind: 'spikes' };
    this.opt.great ??= { kind: 'tower' };
    this.left = '';
    this.sendMen = null;
    this.t = 0;
    this.moreOrders = this.askTerms = false;
    this.seenReport = this.c.reports?.at(-1)?.id || 0;
    this.why = new Reasons(this);
    const ask = (e, what, to) => {
      e.classList.add('num');
      e.dataset.n = 'num-' + what;
      e.addEventListener('click', () => (to ? to() : this.why.open(what)));
    };
    // goods, people, the day
    this.stores = {};
    this.nameB = btn(' ', 'brass', { cls: 'sm', tip: 'People, work and tax', n: 'place', style: 'min-width:112px' }, () =>
      this.showPlace(this.k.here().id, true),
    );
    const st = (this.goodsBox = h(
      'div.stores.land.board.row',
      {},
      this.nameB,
      (this.ownB = btn('All', 'brass', { cls: 'sm', tip: 'Everything you own, in one list (Z)', n: 'own' }, () => this.ui.openStats('places'))),
    ));
    for (const q of GOODS) {
      const e = h('div.row', {}, ic(q, 23), (this.stores[q] = h('b')));
      e.classList.add('good');
      st.append(e);
      this.stores[q].tip = e;
      ask(e, q);
    }
    this.stores.people = h('b');
    this.stores.mood = h('b');
    this.stores.men = h('b');
    this.pe = h('div.row', {}, ic('men', 21), this.stores.people);
    this.mo = h('div.row.good', {}, ic('heart', 20), this.stores.mood);
    ask(this.pe, 'people', () => this.ui.openWorkers(this.k.here().id));
    ask(this.mo, 'mood');
    this.dayEl = h('div.row.day');
    st.append((this.bar2 = h('span.bar1')), this.pe, this.mo, h('span.bar1'), this.dayEl);
    this.goal = h('button.goal.board', { type: 'button', 'data-n': 'goal' });
    this.goal.tabIndex = -1;
    this.goal.addEventListener('click', () => this.showGoal());
    // tools
    this.tabs = {};
    this.bar = h('div.bar.board.nails.land');
    LTABS.forEach(([id, name, pic], i) => {
      this.bar.append(
        (this.tabs[id] = btn(name, 'oak', { ic: pic, icSize: 31, cls: 'tab', key: i + 1, n: 'tab-' + id }, () =>
          this.choose(this.tab === id ? '' : id),
        )),
      );
      if (id === 'war') this.bar.append(h('span.bar1'));
    });
    this.bar.append(
      h(
        'div.col',
        { style: 'gap:6px' },
        (this.un = btn('', 'oak', { ic: 'undo', icSize: 18, cls: 'sq.un', tip: 'Undo (Cmd Z)', n: 'undo' }, () => g.undo())),
        (this.re = btn('', 'oak', { ic: 'redo', icSize: 18, cls: 'sq.un', tip: 'Redo (Shift Cmd Z)', n: 'redo' }, () => g.redo())),
      ),
      (this.tabs.remove = btn('Remove', 'oak', { ic: 'remove', icSize: 31, cls: 'tab', key: 'X', n: 'tab-remove' }, () =>
        this.choose(this.tab === 'remove' ? '' : 'remove'),
      )),
      (this.lk = btn('Looks', 'oak', { ic: 'looks', icSize: 31, cls: 'tab', n: 'looks' }, () => this.toggleLooks())),
      btn('Lords', 'oak', { ic: 'crownlord', icSize: 31, cls: 'tab', n: 'lords' }, () => this.ui.openLords()),
      (this.co = btn('Council', 'oak', { ic: 'men', icSize: 31, cls: 'tab', key: '0', n: 'council' }, () => this.ui.openCouncil())),
      btn('Stats', 'oak', { ic: 'stats', icSize: 31, cls: 'tab', key: 'T', n: 'stats' }, () => this.ui.openStats()),
    );
    barRoom();
    this.gb = new GroupBar(this.ui);
    this.foot = h('div.foot', {}, this.bar, this.gb.el);
    this.tray = h('div.tray.wide.board.col', { hidden: true });
    this.panel = h('div.panel.sheet.col', { hidden: true });
    this.looks = h('div.looks.sheet.col', { hidden: true });
    this.piece = h('div.piece.sheet.col', { hidden: true });
    this.float = h('div.float.board', { hidden: true });
    this.army = h('div');
    this.cards = h('div.cards');
    this.newsEl = h('div.newslines');
    this.stew = new StewardCard(this);
    this.right = h('div.right.land', {}, this.stew.el, this.cards, this.newsEl);
    this.speedEl = h('div.speeds');
    this.lines = [];
    this.problemSign = new ProblemMark(this);
    this.el = h(
      'div.hud',
      {},
      st,
      this.goal,
      this.problemSign.el,
      this.foot,
      this.tray,
      this.panel,
      this.right,
      this.speedEl,
      this.looks,
      this.piece,
      this.float,
    );
    this.jumps = new Jumps(this);
    this.el.append(this.jumps.el, this.jumps.box);
    this.id = 0;
    this.whole = false;
    this.rev = -1;
    this.clock();
    this.upg = new Upgrades(this);
    this.el.append(this.upg.chip);
    this.study = new Study(this);
    this.el.append(this.study.el);
    this.refresh();
  }

  // ----- numbers on top, a few times a second -----
  refresh() {
    const c = this.c,
      p = this.k.here(),
      w = this.g.world;
    if (!p) return;
    this.rev = w.rev;
    const set = (e, t) => {
      if (e.textContent !== t) e.textContent = t;
    };
    set(this.nameB.querySelector('span'), p.name);
    set(this.ownB.querySelector('span'), this.k.mine().length > 1 ? `All ${this.k.mine().length}` : 'All');
    const one = joined(c, p),
      n1 = one ? linked(c).length : 1,
      F = one ? flow_all(c) : p.flow || {},
      W = one ? on_the_way(c) : {},
      far_ = one ? '' : `\n${p.name} is surrounded and cut off. It lives on a storehouse of its own.`;
    this.goodsBox.classList.toggle('cut', !one);
    for (const q of GOODS) {
      const n = r0(p.store[q]),
        f = F[q] || 0;
      set(this.stores[q], String(n));
      this.stores[q].style.color = q === 'food' && f < 0 && n < -f * 3 ? '#ff9c7d' : '';
      this.stores[q].tip.dataset.tip =
        `${cap(q)}: ${f >= 0 ? '+' : ''}${Math.round(f * 10) / 10} a day${q !== 'gold' && p.cap ? `, room for ${r0(p.cap[q === 'food' ? 'food' : 'goods'])}` : ''}.${n1 > 1 ? `\nOne storehouse, shared by all your ${n_many(n1, 'place')}.` : far_}${W[q] >= 1 ? `\n${Math.floor(W[q])} more wait in villages and camps for a cart.` : ''}\nClick to see why.`;
    }
    const camp = p.kind === 'site';
    this.pe.hidden = this.mo.hidden = this.bar2.hidden = camp;
    set(this.stores.people, `${r0(p.people)} / ${r0(p.room)}`);
    this.pe.dataset.tip = `People of ${p.name}, and room in the houses. Click to see who works where, and how more people come. ( ] )`;
    set(this.stores.mood, String(r0(p.mood)));
    this.mo.style.color = p.mood < 40 ? '#ff9c7d' : '';
    this.mo.dataset.tip = `${moodWord(p.mood)}. ${(p.why || [])
      .slice(0, 3)
      .map((x) => `${x.text} ${x.n > 0 ? '+' : ''}${r0(x.n)}`)
      .join(', ')}. Click to see why.`;
    const s = seasonOf(c),
      hr = c.hour ?? 12,
      night = hr < 5.5 || hr > 20.5,
      dk = `${s}${Math.floor(c.day)}${night}${c.weather}${c.year}`;
    if (dk !== this.dk) {
      this.dk = dk;
      const inS = (Math.floor(c.day) % (Defs.CITY.season || 3)) + 1;
      fill(
        this.dayEl,
        ic(SEASONS[s], 21),
        h('span', {}, `${cap(SEASONS[s])}, day ${inS}`),
        ic(night ? 'moon' : c.weather === 'rain' ? 'rain' : c.weather === 'mist' ? 'mist' : c.weather === 'snow' ? 'winter' : 'sun', 20),
      );
      this.dayEl.dataset.tip = `Year ${c.year || 1}. ${['Farms grow slowly.', 'Farms grow well.', 'Harvest: most food comes now.', 'Fields rest. Homes burn wood.'][s]}`;
    }
    this.un.disabled = !this.g.canUndo();
    this.re.disabled = !this.g.canRedo();
    const G = c.goal,
      wa = this.k.fight;
    const war = wa && wa.battle.you >= 0;
    if (war) this.strength(wa.battle);
    else if (G) {
      this.goalKey !== (this.goalKey = G.id + G.done) &&
        fill(this.goal, h('i', {}, 'Next:'), (this.goalB = h('b', {}, G.text)), G.of > 1 ? h('span.dim', {}, `${r0(G.done)} of ${G.of}`) : null);
      this.goal.hidden = false;
      const say = this.why.goal();
      if (this.goalB && this.goalB.dataset.tip !== say) this.goalB.dataset.tip = say;
    } else this.goal.hidden = true;
    if (this.tab === 'soldiers') this.fillTray();
    else if (this.tab && this.tab !== 'remove' && this.trayAt !== this.trayKey()) {
      const was = JSON.stringify(this.tool());
      this.fillTray();
      if (JSON.stringify(this.tool()) !== was || !this.tool()) this.ui.hands.set(this.tool());
    } else this.why.tray();
    if (!this.looks.hidden && this.lookRev !== JSON.stringify(this.lookNow())) {
      this.lookRev = JSON.stringify(this.lookNow());
      this.fillLooks();
    }
    if (this.id) this.openPiece(this.id);
    if (this.left) this.fillPanel();
    this.fillCards();
    this.trim();
    this.redden();
    this.goal.classList.toggle('call', !war && !!G && G.id !== 'free' && performance.now() - this.ui.actT > 40000);
    this.problemSign.refresh();
    this.stew.refresh();
  }
  strength(b) {
    this.goalKey = '';
    const n = [0, 0],
      ran = [0, 0];
    for (const g of b.groups) {
      const s = g.side ?? g.team;
      if (s > 1 || g.kind === 'mason') continue;
      (g.state === 'rout' || g.quit ? ran : n)[s] += g.alive;
    }
    if (this.most?.b !== b) this.most = { b, m: [1, 1] };
    const m = this.most.m;
    for (const s of [0, 1]) m[s] = Math.max(m[s], n[s] + ran[s]);
    const runs = (s) => (ran[s] ? h('span.dim', {}, `${ran[s]} running`) : null);
    const you = b.you,
      meter = (s, col) => h('span.mini', {}, h('i', { style: `width:${(100 * n[s]) / Math.max(1, m[s])}%;background:${col}` }));
    fill(
      this.goal,
      h('b', {}, `Your men ${n[you]}`),
      meter(you, '#4a78b0'),
      runs(you),
      h('b', { style: 'margin-left:14px' }, `Theirs ${n[1 - you]}`),
      meter(1 - you, '#b03a28'),
      runs(1 - you),
    );
    this.goal.hidden = false;
  }
  frame() {
    this.ck.tell();
    lookFrame(this);
    const n = performance.now();
    this.jumps.frame(n);
    this.stew.frame(n);
    this.problemSign.frame();
    if ((n > this.t || (this.g.world.rev !== this.rev && n > this.t - 250)) && (spent() < 6 || n > this.t + 90)) {
      this.t = n + 400;
      if (!this.busyHover) this.refresh();
      this.upg.frame();
      this.study.frame();
    }
    if (this.id) this.follow();
    this.spotFrame();
    this.gb.frame();
    for (const l of [...this.lines])
      if (n > l.end) {
        l.b.remove();
        this.lines.splice(this.lines.indexOf(l), 1);
      }
  }
  clock() {
    (this.ck ??= new Clock(this.ui, this.speedEl)).draw();
  }

  // ----- the goal line: a click opens the right tool and shows a good spot -----
  showGoal() {
    const G = this.c.goal,
      k = this.k;
    if (!G || (k.fight && k.fight.battle.you >= 0)) return;
    this.spot(null);
    const near = (f) => {
        const o = k.home().p;
        return [...this.c.places.values()]
          .filter((p) => p.id !== seat_id(this.c) && f(p))
          .sort((a, b) => Math.hypot(a.p.x - o.x, a.p.y - o.y) - Math.hypot(b.p.x - o.x, b.p.y - o.y))[0];
      },
      go = (p) => {
        if (!p) return this.ui.toggleMap();
        k.fly(p.p, 60);
        this.showPlace(p.id);
      },
      men = () => {
        k.fly(k.home().p, 55);
        this.sendMen = null;
        this.choose('soldiers');
      },
      n = (kind) => [...this.g.world.pieces.values()].some((q) => q.place === seat_id(this.c) && q.sub === kind && !q.dead);
    const build = {
      wood: 'woodcutter',
      farm: 'farm',
      bread: n('farm') ? (n('mill') ? 'bakery' : 'mill') : 'farm',
      table: n('pasture') ? (n('orchard') ? (n('dairy') ? 'bakery' : 'dairy') : 'orchard') : 'pasture',
      homes: 'house',
      stone: 'quarry',
      people55: 'house',
      well: 'well',
      market: 'market',
      barracks: 'barracks',
      people100: 'house',
      winter: 'granary',
      cheer: n('tavern') ? 'chapel' : 'tavern',
      people200: 'house',
      streets: 'house',
      people400: 'house',
      knights: n('stable') ? '' : 'stable',
    }[G.id];
    if (build) return this.offer(build);
    if (G.id === 'wall') {
      k.fly(k.home().p, 62);
      this.choose('walls');
      this.spot(this.goodSpot({ do: 'gate', style: 'plain' }, 12, 22) ?? this.goodSpot({ do: 'house', kind: 'house' }, 12, 22), true);
      return;
    }
    if (['men20', 'men70', 'knights'].includes(G.id)) return men();
    if (G.id === 'keep') {
      k.fly(k.home().p, 40);
      return this.showPlace(seat_id(this.c));
    }
    if (['village', 'villages3', 'villages5'].includes(G.id)) return go(near((p) => p.kind === 'village' && p.owner !== ME));
    if (G.id === 'site') return go(near((p) => p.kind === 'site' && p.owner !== ME));
    if (G.id === 'ruin') return go(near((p) => p.kind === 'ruin' && p.owner !== ME));
    if (G.id === 'rule') return go(near((p) => p.owner === ME && p.kind !== 'site' && !p.rule));
    if (['ladders', 'castle', 'castle2', 'win'].includes(G.id)) return go(near((p) => p.kind === 'castle' && p.owner !== ME));
    this.ui.openLords();
  }
  offer(kind, at = this.k.home()) {
    const near = at.id === seat_id(this.c) ? 'your keep' : at.name;
    if (!fits(this.c, at, kind)) {
      this.k.fly(at.p, 50);
      return this.ui.say(
        this.k.ask({ do: 'build', place: at.id, cmd: { do: 'house', kind, p: at.p, angle: 0 } }).why || 'That cannot stand here.',
        true,
      );
    }
    const tab = Object.keys(GROUPS).find((t) => GROUPS[t].includes(kind));
    this.opt[tab].kind = kind;
    this.k.fly(at.p, 62);
    this.choose(tab);
    const p =
      this.goodSpot({ do: 'house', kind }, at.kind === 'site' ? 5 : 7, at.kind === 'site' ? 14 : at.kind === 'village' ? 25 : 32, at.p) ??
      (room_for(at) ? null : ground(this.c, at, kind));
    if (p) {
      const h0 = at.p;
      this.k.fly({ x: (p.x * 1.4 + h0.x * 0.6) / 2, y: (p.y * 1.4 + h0.y * 0.6) / 2 }, Math.max(46, Math.hypot(p.x - h0.x, p.y - h0.y) * 1.7));
      this.spot(p);
    } else {
      const b = this.k.ask({ do: 'build', place: at.id, cmd: { do: 'house', kind, p: at.p, angle: 0 } }),
        c = houseDef(kind).cost,
        S = this.purse(),
        no = Object.keys(c).find((x) => c[x] > (S[x] || 0));
      this.ui.say(
        no
          ? `Not enough ${no} yet.`
          : kind === 'fisher'
            ? `There is no water near ${near}. Dig a pond with Moat, under Ground, and build beside it.`
            : kind === 'hunter'
              ? `There are no thick woods near ${near}.`
              : `There is no room to build near ${near}.`,
        true,
      );
    }
  }
  // the keep would stand before it, as one looks now
  behind(p, o) {
    const cam = this.g.stage.cam,
      x = cam.focus.x - cam.camera.position.x,
      y = cam.focus.y - cam.camera.position.z,
      l = Math.hypot(x, y) || 1,
      far = ((p.x - o.x) * x + (p.y - o.y) * y) / l;
    return far > 2 && far < 17 && Math.abs((p.x - o.x) * y - (p.y - o.y) * x) / l < 8;
  }
  // the best free ground round the keep: rich for its trade, not far, not on the edge of what fits
  goodSpot(cmd, near, far, o = this.k.home().p) {
    const L = [];
    for (let r = near; r <= far; r += 2.5)
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10 + r,
          p = { x: o.x + Math.sin(a) * r, y: o.y + Math.cos(a) * r },
          y = cmd.do === 'house' ? (this.k.land.yield_at?.(cmd.kind, p) ?? 1) : 1;
        L.push([y - r * 0.012 - (this.behind(p, o) ? 0.3 : 0), p]);
      }
    L.sort((a, b) => b[0] - a[0]);
    for (const [, p] of L) if (this.k.preview({ ...cmd, p, angle: 0 }).ok) return p;
    return null;
  }
  spot(p, wall) {
    this.spotEl?.remove();
    this.spotEl = null;
    this.spotAt = p;
    if (!p) return;
    this.spotRev = JSON.stringify(this.tool());
    this.spotN = [...this.g.world.pieces.values()].length;
    this.spotT = performance.now() + 45000;
    this.spotMoves = this.c.full ? 3 : 0;
    this.spotEl = h('div.ringmark.on.goodspot');
    this.ui.root.append(this.spotEl);
  }
  spotFrame() {
    if (!this.spotAt) return;
    if (performance.now() > this.spotT || JSON.stringify(this.tool()) !== this.spotRev || this.g.world.pieces.size !== this.spotN || this.ui.menu)
      return this.spot(null);
    const s = this.g.stage.screen_of(this.spotAt, 0.3);
    if (this.spotMoves && s && !s.behind) this.spotClear(s);
    this.spotEl.style.visibility = s && !s.behind ? '' : 'hidden';
    if (s) this.spotEl.style.transform = `translate(${s.x | 0}px,${s.y | 0}px)`;
  }

  // the camera has arrived and the drawer lies over the ring: it draws back until the ring stands in the free part above
  spotClear(s) {
    const cam = this.g.stage.cam,
      d = this.ui.root.querySelector('.drawer:not([hidden])')?.getBoundingClientRect();
    if (Math.hypot(cam.to.x - cam.focus.x, cam.to.y - cam.focus.y) > 0.6 || Math.abs(cam.to.dist - cam.dist) > 1) return;
    if (!d?.height || (s.y < d.top - 34 && s.y > 100)) {
      if (performance.now() > this.spotT - 43000) this.spotMoves = 0; // the drawer has its full height by now
      return;
    }
    this.spotMoves--;
    const eye = cam.camera.position,
      l = Math.hypot(eye.x - cam.focus.x, eye.z - cam.focus.y) || 1,
      // so many tiles is one pixel up or down, measured where the ring is
      q = this.g.stage.screen_of({ x: this.spotAt.x + (eye.x - cam.focus.x) / l, y: this.spotAt.y + (eye.z - cam.focus.y) / l }, 0.3),
      m = Math.max(-40, Math.min(40, (s.y - (90 + d.top) / 2) / Math.max(4, q.y - s.y)));
    cam.jump({ x: cam.focus.x + ((eye.x - cam.focus.x) / l) * m, y: cam.focus.y + ((eye.z - cam.focus.y) / l) * m });
  }

  // ----- tools -----
  greatAt(kind, pl) {
    greatAt(this, kind, pl);
  }
  choose(t) {
    if (this.k.fight && this.k.fight.battle.you >= 0) t = '';
    this.ui.tipOver?.(t);
    this.tab = t;
    this.clearing = false;
    for (const k in this.tabs) this.tabs[k].classList.toggle('on', k === t);
    if (t && !this.looks.hidden) this.toggleLooks();
    this.tray.hidden = !t;
    if (t) {
      this.closePiece();
      this.closeLeft();
      this.sendMen = null;
      this.k.pick(0);
      this.fillTray();
    }
    this.ui.hands.set(this.tool());
  }
  purse() {
    return this.k.here().store;
  }
  tool() {
    if (this.bare(this.tab)) return null;
    const o = this.opt;
    if (GROUPS[this.tab]) return this.tab === 'great' && Defs.HOUSE[o.great.kind]?.project ? { do: 'house', kind: o.great.kind } : may_stand(this.k.here(), o[this.tab].kind) ? { do: 'house', kind: o[this.tab].kind } : null;
    if (this.tab === 'ground')
      return o.ground.what === 'trap' ? { do: 'trap', kind: o.ground.kind } : { do: 'paint', g: o.ground.what, r: o.ground.r };
    if (this.tab === 'soldiers') return null;
    return super.tool();
  }
  // a camp without its barracks: nothing else can be built yet
  bare(t) {
    const p = this.k.here();
    return p.kind === 'site' && ['walls', 'towers', 'gates', 'ground'].includes(t) && !this.c.land.keep(p.id);
  }
  // what may stand in this tab here; in a village or a camp not everything can
  able(t) {
    const p = this.k.here(),
      L = GROUPS[t].filter((k) => may_stand(p, k));
    if (L.length && !L.includes(this.opt[t].kind)) this.opt[t].kind = L[0];
    return L;
  }
  trayKey() {
    const p = this.k.here();
    return [p.id, room_for(p) && built(this.c, p), !!this.c.land.keep(p.id), this.tab].join();
  }
  // under the title of the tools: where this is, and how much room it has left
  roomLine() {
    const p = this.k.here(),
      max = room_for(p);
    if (!max) return null;
    const n = built(this.c, p),
      camp = p.kind === 'site',
      heart = !camp || this.c.land.keep(p.id);
    return h(
      'div.roomline',
      { 'data-n': 'room-left' },
      h('b', {}, `${p.name}: ${n} of ${max} buildings`),
      h(
        'span',
        {},
        !heart
          ? this.tab === 'war' && this.opt.war.kind === 'barracks'
            ? 'The barracks comes first. It is the heart of a guarded camp.'
            : 'Build a barracks first, under War. It is the heart of a guarded camp.'
          : n >= max
            ? `No room for more buildings.${camp ? '' : ' You can improve those that stand.'}`
            : camp
              ? `Up to ${Defs.REALM.site.reach} tiles from the middle. Walls, towers and gates do not count.`
              : `Up to ${Defs.REALM.village.reach} tiles from the middle. Walls and towers do not count.`,
      ),
    );
  }
  fillTray() {
    this.trayAt = this.trayKey();
    if (GROUPS[this.tab]) this.able(this.tab);
    this.fillTool();
    const room = GROUPS[this.tab] ? this.roomLine() : null;
    if (room) {
      const top = this.tray.querySelector(':scope > h3');
      top ? top.after(room) : this.tray.prepend(room);
    }
    this.why.tray();
    if (this.tab && this.tab !== 'soldiers' && !this.tray.querySelector('.ask2')) {
      const t = this.tab,
        o = this.opt[t],
        b = ask2(this.ui, () =>
          GROUPS[t]
            ? page_for(`${t}-${o.kind}`)
            : t === 'ground'
              ? o.what === 'trap'
                ? 'traps'
                : 'moat'
              : t === 'towers'
                ? 't_' + o.shape
                : page_for('tab-' + t),
        );
      t === 'food' ? this.tray.querySelector('.row > b.grow')?.after(b) : this.tray.append(b);
    }
  }
  fillFood() {
    const o = this.opt.food,
      at = this.why.known(this.k.here()),
      n = {},
      stop = {};
    for (const q of this.g.world.pieces.values())
      if (q.kind === 'house' && !q.dead && q.place === at.id) {
        n[q.sub] = (n[q.sub] || 0) + 1;
        if (at.halt?.[q.id]) stop[q.sub] ??= at.halt[q.id].why;
      }
    this.say = h('div.info');
    this.foodKey = JSON.stringify([n, stop]);
    const tile = (k) => {
      const d = houseDef(k),
        b = btn('', 'oak', { cls: 'fp', picked: o.kind === k, n: 'food-' + k }, () => {
          o.kind = k;
          this.fillTray();
          this.ui.hands.set(this.tool());
        });
      b.replaceChildren(
        ic(k, 25),
        h('span', k === 'smokehouse' ? { style: 'letter-spacing:-.045em' } : {}, { hunter: 'Hunter', fisher: 'Fishing' }[k] ?? d.name),
        n[k] ? h('i' + (stop[k] ? '.stop' : ''), {}, stop[k] ? '!' : n[k]) : '',
      );
      b.addEventListener(
        'pointerover',
        () =>
          (b.dataset.tip = [d.name + (n[k] ? `, you have ${n[k]}` : ''), stop[k] ? `One stands still. ${stop[k]}.` : '', this.why.words(k)]
            .filter(Boolean)
            .join('\n')),
      );
      return b;
    };
    const d = houseDef(o.kind),
      X = CHAIN[o.kind];
    fill(
      this.tray,
      ...FOODROWS.map(([t, L]) =>
        h(
          'div.frow',
          {},
          h('span.lab', {}, t),
          h('div.row', { style: 'gap:3px' }, ...L.map((k) => (k === '>' ? h('b.arr', {}, '\u203a') : tile(k)))),
        ),
      ),
      h('div.row', { style: 'gap:8px;align-items:center' }, h('b.grow', { style: 'color:var(--gold)' }, d.name), costEl(d.cost)),
      X ? h('div.chainline', {}, ...(X.takes ? ['Takes ', h('b', {}, X.takes), '. '] : []), 'Makes ', h('b', {}, X.makes), '.') : null,
      this.say,
    );
    this.info('');
  }
  fillTool() {
    const t = this.tab,
      D = Defs,
      o = this.opt;
    if (!t) return;
    if (this.bare(t)) {
      const p = this.k.here();
      this.say = null;
      fill(
        this.tray,
        h('h3', { style: 'color:var(--gold)' }, LTABS.find((x) => x[0] === t)[1]),
        h('div.info', {}, `${p.name} needs a barracks first. It is the heart of a guarded camp. Then you can add walls, towers, gates and ditches.`),
        btn('Build a barracks', 'brass', { ic: 'barracks', icSize: 18, n: 'heart' }, () => this.offer('barracks', p)),
      );
      return;
    }
    if (GROUPS[t] && !this.able(t).length) {
      const p = this.k.here();
      this.say = null;
      fill(
        this.tray,
        h('h3', { style: 'color:var(--gold)' }, LTABS.find((x) => x[0] === t)[1]),
        h(
          'div.info',
          {},
          `None of these can be built at a camp. ${p.name} can have a barracks and a watchtower, under War, a well, under Homes, and a storehouse, under Work.`,
        ),
      );
      return;
    }
    if (t === 'food') return this.fillFood();
    if (t === 'great') return fillGreat(this);
    if (GROUPS[t]) {
      this.say = h('div.info');
      const L = this.able(t);
      fill(
        this.tray,
        h('h3', { style: 'color:var(--gold)' }, LTABS.find((x) => x[0] === t)[1]),
        ...L.map((k) => {
          const d = houseDef(k);
          return btn('', 'oak', { cls: 'pickrow', picked: o[t].kind === k, n: `${t}-${k}`, html: '' }, () => {
            o[t].kind = k;
            this.fillTray();
            this.ui.hands.set(this.tool());
          });
        }),
        this.say,
      );
      [...this.tray.querySelectorAll('.pickrow')].forEach((b, i) => {
        const d = houseDef(L[i]);
        b.replaceChildren(ic(L[i], 27), h('div', {}, h('b', {}, d.name), h('div.c', {}, costEl(d.cost))));
        b.addEventListener('pointerover', () => (b.dataset.tip = this.why.words(L[i])));
      });
      this.info('');
      return;
    }
    if (t === 'ground') {
      this.say = h('div.info');
      const g = o.ground,
        set = (k, v) => () => {
          g[k] = v;
          this.fillTray();
          this.ui.hands.set(this.tool());
        },
        row = (name, k, items) =>
          h(
            'div',
            {},
            h('div.lab', {}, name),
            h(
              'div.row.wrap',
              { style: 'gap:5px' },
              ...items.map(([v, n]) => btn(n, 'oak', { cls: 'sm', picked: g[k] === v, n: `ground-${k}-${v}` }, set(k, v))),
            ),
          );
      fill(
        this.tray,
        h('h3', { style: 'color:var(--gold)' }, 'Ground'),
        row('Make', 'what', [
          ['marsh', 'Marsh'],
          ['moat', 'Moat'],
          ['clear', 'Dry it out'],
          ['trap', 'Traps'],
        ]),
        g.what === 'trap'
          ? row(
              'Kind',
              'kind',
              [...Object.keys(D.TRAP), ...Object.keys(D.WAR.work)].map((k) => [k, D.TRAP[k].name]),
            )
          : row('Brush', 'r', [
              [1, 'Small'],
              [1.6, 'Medium'],
              [2.5, 'Large'],
              [4, 'Huge'],
            ]),
        this.say,
      );
      this.info('');
      return;
    }
    if (t === 'soldiers') return this.sendMen ? this.fillSend() : this.fillRaise();
    super.fillTray();
  }
  info(t) {
    if (!this.say) return;
    if (GROUPS[this.tab]) {
      const k = this.opt[this.tab].kind,
        d = houseDef(k);
      this.say.textContent = t || d.help;
      this.redden();
      return;
    }
    if (this.tab === 'ground') {
      const g = this.opt.ground,
        d = g.what === 'trap' ? Defs.TRAP[g.kind] : Defs.PAINT[g.what];
      this.priced(
        d ? d.cost : {},
        t || (d ? `${cost(d.cost)}${g.what === 'trap' ? '' : ' a tile'}. ${d.help}` : 'Drag to make it dry ground again.'),
      );
      return;
    }
    super.info(t);
  }

  // ----- soldiers of the place you look at -----
  hover(q, t) {
    return (on) => {
      this.busyHover = on;
      if (!q) return;
      q.textContent = on ? t : q.rest || '';
      const H = (this.sayH ??= {}),
        k = innerWidth + 'x' + innerHeight,
        n = q.offsetHeight;
      if (n > (H[k] || 0)) H[k] = n;
      q.style.minHeight = H[k] + 'px';
    };
  }
  fillRaise() {
    const p = this.k.here();
    if (p.kind === 'site') {
      const key = 'camp' + p.id + JSON.stringify(p.garrison);
      if (this.raiseKey === key) return;
      this.raiseKey = key;
      this.tray.dataset.is = 'raise';
      this.tray.classList.remove('many');
      fill(
        this.tray,
        h('h3', { style: 'color:var(--gold)' }, p.name),
        h(
          'div.info',
          {},
          'Nobody lives at a camp, so nobody can be trained here. Send an army from another place and let it stay: three soldiers keep the work at full speed.',
        ),
        this.men(p.garrison),
        this.sendOut(p),
      );
      return;
    }
    const key =
      p.id +
      JSON.stringify([
        p.garrison,
        p.gear,
        p.forge && r0(p.forge.t / 5),
        r0(p.store.gold / 4),
        r0(p.store.iron),
        r0(p.store.wood / 4),
        p.beds,
        p.queue,
      ]);
    if (this.raiseKey === key && this.tray.dataset.is === 'raise') return;
    this.raiseKey = key;
    this.tray.dataset.is = 'raise';
    this.tray.classList.add('many');
    const say = (this.say = h('div.info'));
    say.rest = `${total(p.garrison)} of ${n_many(r0(p.beds), 'bed is', 'beds are')} full. Soldiers eat and cost gold every day. ${watch_words(this.c, p)}`;
    say.textContent = say.rest;
    say.style.minHeight = (this.sayH?.[innerWidth + 'x' + innerHeight] || 108) + 'px';
    const R = Defs.CITY?.raise,
      rows = KINDS.map((k) => {
        const n = p.garrison[k] || 0,
          u = Defs.UNIT[k],
          ask = (m) => this.k.ask({ do: 'raise', place: p.id, kind: k, n: m }),
          one = ask(1),
          help = `${u?.help ?? 'Fast riders. They break men in the open.'} ${cost(R?.[k] ?? one.cost)} each.${one.ok ? '' : ' ' + one.why} ${this.why.words({ do: 'raise', kind: k }).replaceAll('\n', ' ')}`,
          b = (txt, pic, m) => {
            const a = m === 1 ? one : ask(m);
            return btn(txt, 'oak', { ic: pic, icSize: 13, cls: 'sq.sm', off: !a.ok, hover: this.hover(say, help), n: `raise-${k}-${m}` }, () => {
              this.raiseKey = '';
              if (this.k.act({ do: 'raise', place: p.id, kind: k, n: m }).ok) this.g.sound.play('coin', 0.5);
            });
          };
        const wait = (p.queue || []).filter((x) => x.kind === k).reduce((a, x) => a + (x.n || 1), 0);
        const e = h(
          'div.raise',
          {},
          ic(PIC[k] ?? k, 20),
          h('span.grow', {}, kindName(k)),
          h('b', {}, n, wait ? h('i.dim', {}, `+${wait}`) : null),
          b('', 'minus', -1),
          b('', 'plus', 1),
          b('+5', null, 5),
        );
        return e;
      });
    fill(this.tray, h('h3', { style: 'color:var(--gold)' }, p.name), ...rows, gearRow(this, p), say, this.sendOut(p));
  }
  sendOut(p) {
    return h(
      'div.row',
      { style: 'gap:6px' },
      this.sendBtn(p),
      btn('Your army', 'oak', { cls: 'sm', n: 'army-page', tip: 'Guards and field armies (;)' }, () => this.ui.openArmy()),
    );
  }
  sendBtn(p) {
    return btn('Send an army out', 'brass', { cls: 'grow', off: !total(p.garrison), n: 'send' }, () => {
      const m = marchers(this.c, p);
      this.sendMen = { place: p.id, m, hero: [...this.c.heroes.values()].find((x) => x.place === p.id && !x.dead && !x.hurt)?.id || '' };
      this.fillTray();
    });
  }
  fillSend() {
    const S = this.sendMen,
      p = this.c.places.get(S.place),
      key = JSON.stringify([S, p.garrison, goalKey(this, p)]);
    if (this.sendKey === key && this.tray.dataset.is === 'send') return;
    this.sendKey = key;
    this.tray.dataset.is = 'send';
    this.tray.classList.add('many');
    const free = [...this.c.heroes.values()].filter((x) => !x.dead && x.place === p.id),
      a = this.k.ask({ do: 'army', place: p.id, units: S.m, engines: {}, hero: S.hero }),
      step = (k, d) => () => {
        S.m[k] = Math.max(0, Math.min(p.garrison[k] || 0, (S.m[k] || 0) + d));
        this.fillTray();
      };
    fill(
      this.tray,
      h('h3', { style: 'color:var(--gold)' }, 'Who marches?'),
      ...KINDS.filter((k) => p.garrison[k]).map((k) =>
        h(
          'div.raise',
          {},
          ic(PIC[k] ?? k, 20),
          h('span.grow', {}, kindName(k)),
          h('b', {}, `${S.m[k] || 0} of ${p.garrison[k]}`),
          btn('', 'oak', { ic: 'minus', icSize: 13, cls: 'sq.sm', off: !S.m[k], n: 'send-less-' + k }, step(k, -1)),
          btn('', 'oak', { ic: 'plus', icSize: 13, cls: 'sq.sm', off: (S.m[k] || 0) >= p.garrison[k], n: 'send-more-' + k }, step(k, 1)),
        ),
      ),
      free.length
        ? h(
            'div',
            {},
            h('div.lab', {}, 'Led by'),
            h(
              'div.row.wrap',
              { style: 'gap:5px' },
              ...free.map((x) =>
                btn(
                  x.name,
                  'oak',
                  { ic: x.id, icSize: 16, cls: 'sm', picked: S.hero === x.id, off: x.hurt > 0, tip: `${x.skill}. ${x.help}`, n: 'lead-' + x.id },
                  () => {
                    S.hero = S.hero === x.id ? '' : x.id;
                    this.fillTray();
                  },
                ),
              ),
              btn('Nobody', 'oak', { cls: 'sm', picked: !S.hero, n: 'lead-none' }, () => {
                S.hero = '';
                this.fillTray();
              }),
            ),
          )
        : null,
      guardSay(this.c, p, S.m),
      ...whereTo(this, S, p),
      h('div.info', { style: 'min-height:40px' }, a.ok ? `${total(S.m)} go, ${total(p.garrison) - total(S.m)} stay at home.` : a.why),
      h(
        'div.row',
        {},
        btn(toName(this, S, p), 'brass', { ic: 'army', cls: 'grow', off: !a.ok, n: 'march-out' }, () => {
          const r = this.k.act({ do: 'army', place: p.id, units: { ...S.m }, engines: {}, hero: S.hero, name: wing_name(this.c, p) });
          if (r.ok) {
            this.g.sound.play('feet', 0.6);
            this.choose('');
            const id = r.id ?? this.k.armies().at(-1)?.id;
            this.k.pick(id, true);
            setOut(this, S, id);
          }
        }),
        btn('Back', 'oak', { n: 'send-back' }, () => {
          this.sendMen = null;
          this.raiseKey = '';
          this.fillTray();
        }),
      ),
    );
  }

  // ----- one panel on the left: a place or an army -----
  closeLeft() {
    if (!this.left) return;
    this.left = '';
    this.panel.hidden = true;
    this.panelKey = '';
  }
  showPlace(id, flip) {
    const w = this.left;
    if (flip && w === 'place:' + id) return this.closeLeft();
    if (this.tab) this.choose('');
    if (!this.looks.hidden) this.toggleLooks();
    this.closePiece();
    this.k.army = 0;
    this.left = 'place:' + id;
    this.panelKey = '';
    this.fillPanel();
  }
  showArmy() {
    const a = this.k.armyNow();
    if (!a) {
      if (this.left === 'army') this.closeLeft();
      return;
    }
    if (this.tab) this.choose('');
    if (!this.looks.hidden) this.toggleLooks();
    this.closePiece();
    this.left = 'army';
    this.panelKey = '';
    this.fillPanel();
  }
  head(name, sub, f) {
    return h(
      'div.row',
      {},
      h('div.grow', {}, h('h3', {}, name), h('div.it', { style: 'font-size:15px' }, sub)),
      ask2(this.ui, () => page_of_left(this.left)),
      btn('', 'parch', { ic: 'cross', icSize: 12, cls: 'sq.sm', tip: 'Close (Esc)', n: 'panel-close' }, f),
    );
  }
  men(u, e = {}) {
    const L = [...Object.entries(u || {}), ...Object.entries(e || {})].filter(([, n]) => n > 0);
    return L.length
      ? h(
          'div.row.wrap',
          { style: 'gap:4px 12px' },
          ...L.map(([k, n]) => h('span.row', { style: 'gap:4px', 'data-tip': kindName(k) }, ic(PIC[k] ?? k, 19), h('b', {}, Math.round(n)))),
        )
      : h('div.it', {}, 'Nobody.');
  }
  // who stands there: every kind when somebody of yours has seen them close, else a rough number and how to learn more
  guards(p) {
    const K = known(this.c, p);
    return K.sure
      ? [
          h(
            'div.row',
            {},
            h('b.grow', {}, 'On its walls'),
            num('How strong?', 'p-strength', () => this.why.open('strength', p.id)),
          ),
          this.men(p.garrison),
        ]
      : [
          h('b', {}, 'On its walls'),
          h('div', { 'data-n': 'rough' }, K.n ? `${heads(K.n)[0].toUpperCase()}${heads(K.n).slice(1)}.` : 'Nobody.'),
          K.n ? h('div.it', { style: 'font-size:15px' }, K.tip) : null,
        ];
  }
  fillPanel() {
    if (this.left === 'army') return this.fillArmy();
    if (this.left.startsWith('work:')) return this.upg.panel(this.left.slice(5));
    if (this.left.startsWith('why:')) return this.why.fill();
    const p = this.c.places.get(this.left.slice(6));
    if (!p) return this.closeLeft();
    const key = JSON.stringify([
      p.owner,
      r0(p.people),
      r0(p.mood),
      p.jobs,
      p.tax,
      p.rations,
      p.garrison,
      p.owner === ME && total(p.garrison) && watch_words(this.c, p),
      p.owner !== ME && known(this.c, p).sure,
      p.hero,
      p.rule,
      p.siege && 1,
      p.mending,
      p.upgrades,
      r0(lasts(this.c, p)),
      (p.why || []).map((x) => [x.text, r0(x.n)]),
      p.known,
      room_for(p) && [built(this.c, p), gap(this.c, p), this.c.land.plan_rev, p.kind === 'village' ? null : Math.floor(p.yard?.[p.good] || 0)],
      r0(p.room),
      r0(p.idle),
      r0(p.feel / 5),
      this.k.ask({ do: 'talk', place: p.id, what: 'gift', gold: 25 }).ok,
    ]);
    if (key === this.panelKey) return;
    this.panelKey = key;
    const E = this.panel,
      own = p.owner === ME,
      lord = this.c.lords.get(p.owner);
    E.hidden = false;
    if (!own) {
      fill(
        E,
        this.head(
          p.name,
          p.kind === 'ruin'
            ? 'An old fort. Anyone may build here.'
            : lord
              ? `${lord.name} holds it.`
              : p.kind === 'village'
                ? 'A free village.'
                : 'Nobody holds it.',
          () => this.closeLeft(),
        ),
        rule(),
        h(
          'div',
          {},
          `${r0(p.people)} people.${p.kind === 'village' && !p.owner ? ` They ${p.feel >= 45 ? 'trust you' : p.feel >= 20 ? 'like you' : p.feel > -10 ? 'hardly know you' : 'do not trust you'}.` : ''}`,
        ),
        ...this.guards(p),
        h(
          'div.it',
          {},
          lord && !lord.at_war ? 'Taking it means war.' : 'To take it: send an army here. Choose it and right-click this place, and they go in.',
        ),
        h(
          'div.row',
          {},
          btn('Go there', 'parch', { n: 'fly' }, () => this.k.fly(p.p, 44)),
          ...(p.kind === 'village' && !p.owner
            ? [
                this.word(p, 'gift', 'Gift of 25 gold', 'gift', 25, 'They remember who is kind to them.'),
                this.word(p, 'join', 'Ask them to join you', 'dove', 0, 'A feast, and they are yours without a fight.'),
              ]
            : []),
          lord ? btn('Speak to them', 'parch', { n: 'speak' }, () => this.ui.openLords(lord.id)) : null,
        ),
      );
      return;
    }
    if (p.kind === 'site') return this.campPanel(p);
    const small = p.kind === 'village',
      J = (p.jobs || []).filter((j) => j.max > 0 || j.n > 0),
      few = J.length > 3 ? { cls: 'sm' } : {},
      tax = Defs.CITY?.tax ?? [{ name: 'None' }, { name: 'Light' }, { name: 'Fair' }, { name: 'Heavy' }],
      idle = r0(p.idle),
      hurt = this.k.ask({ do: 'mend', place: p.id }),
      hero = this.c.heroes.get(p.hero),
      W = (t, what) => num(t, 'p-' + what, () => this.why.open(what, p.id));
    fill(
      E,
      this.head(
        p.name,
        p.siege
          ? ['Surrounded! It lives on a storehouse of its own. ', W(p.food_days >= 99 ? 'Plenty of food' : `Food for ${days(p.food_days)}`, 'food'), '.']
          : [
              W(`${r0(p.people)} people`, 'people'),
              ', ',
              W(`room for ${r0(p.room)}`, 'homes'),
              ...(idle > 0 ? [', ', num(`${idle} without work`, 'p-work', () => this.ui.openWorkers(p.id))] : []),
              '. ',
              W(lasts(this.c, p) >= 99 || !Number.isFinite(lasts(this.c, p)) ? 'Plenty of food' : `Food for ${days(lasts(this.c, p))}`, 'food'),
              '.',
            ],
        () => this.closeLeft(),
      ),
      h(
        'div',
        {},
        h('div.row', {}, h('b.grow', {}, `Mood: ${moodWord(p.mood)}`), h('b', {}, W(r0(p.mood), 'mood'))),
        h('div.health', {}, h('div', { style: `width:${p.mood}%;background:${moodCol(p.mood)}` })),
        h(
          'div.whys',
          {},
          ...(p.why || [])
            .filter((x) => r0(x.n))
            .sort((a, b) => Math.abs(b.n) - Math.abs(a.n))
            .slice(0, 3)
            .map((x) =>
              h(
                'div.row',
                {},
                h('span.grow', {}, x.text),
                h('b', { style: `color:${x.n > 0 ? '#33500c' : '#7a1a10'}` }, `${x.n > 0 ? '+' : ''}${r0(x.n)}`),
              ),
            ),
        ),
      ),
      h(
        'div.lv',
        {},
        h(
          'div.row',
          {},
          h(
            'b.grow',
            small ? { 'data-tip': `The first ${VILLAGE} people live as the village always did. Whoever comes later pays your tax.` } : {},
            small ? `Tax, from ${n_many(r0(extras(p)), 'new person', 'new people')}` : 'Tax',
          ),
          W('Gold a day', 'gold'),
        ),
        h(
          'div.row',
          { style: 'gap:5px;margin-top:3px' },
          ...tax.map((t, i) =>
            btn(
              t.name,
              'parch',
              {
                cls: 'sm.grow',
                picked: p.tax === i,
                tip: `${t.gold ? `${t.gold} gold a day from ten people`.replace(String(t.gold), String(Math.round(t.gold * 100) / 10)) : 'No gold'}. Mood ${t.mood > 0 ? '+' : ''}${t.mood ?? 0}`,
                n: 'tax-' + i,
              },
              () => {
                this.panelKey = '';
                this.k.act({ do: 'tax', place: p.id, level: i });
              },
            ),
          ),
        ),
      ),
      small ? this.landRow(p) : this.why.rations(p),
      J.length
        ? h(
            'div',
            {},
            h(
              'div.row',
              {},
              h('b.grow', {}, 'Work'),
              num('Who works where', 'p-work', () => this.ui.openWorkers(p.id)),
            ),
            J.length > 8 && innerHeight < 880
              ? h('div', {}, `${J.reduce((n, j) => n + r0(j.n), 0)} of ${J.reduce((n, j) => n + r0(j.max), 0)} jobs filled in ${J.length} trades.`)
              : h(
                  'div' + (J.length > 4 ? '.jobs2' : ''),
                  {},
                  ...J.map((j) => {
                    const b = (pic, by) =>
                      btn(
                        '',
                        'parch',
                        {
                          ic: pic,
                          icSize: 11,
                          cls: 'sq.job',
                          off: !this.k.ask({ do: 'jobs', place: p.id, trade: j.id, n: by }).ok,
                          tip: by > 0 ? 'More hands' : 'Fewer hands',
                          n: `job-${j.id}-${by}`,
                        },
                        () => {
                          this.panelKey = '';
                          this.k.act({ do: 'jobs', place: p.id, trade: j.id, n: by });
                        },
                      );
                    return h(
                      'div.row',
                      { style: 'gap:5px;margin-top:1px' },
                      h('span.grow', {}, j.name),
                      h('b', {}, J.length > 4 ? `${r0(j.n)}/${r0(j.max)}` : `${r0(j.n)} of ${r0(j.max)}`),
                      b('minus', -1),
                      b('plus', 1),
                    );
                  }),
                ),
          )
        : h(
            'div.it',
            {},
            small ? 'The village works its own fields. Build here to give new people work.' : 'No work yet. Build a farm or a woodcutter.',
          ),
      h(
        'div',
        {},
        h('div.row', {}, h('b.grow', {}, 'Soldiers'), W('Beds', 'beds'), W('Strength', 'strength')),
        menRow(p, p.garrison),
        total(p.garrison) ? h('div.it', { style: 'font-size:15px', 'data-n': 'watch' }, watch_words(this.c, p)) : null,
        hero ? h('div.row.it', { style: 'gap:6px' }, ic(hero.id, 18), `${hero.name} is here${hero.hurt > 0 ? ', wounded' : ''}.`) : null,
      ),
      gap(this.c, p) ? h('b', { style: 'color:var(--red)', 'data-n': 'gap' }, GAP) : null,
      h(
        'div.row.wrap',
        { style: J.length > 4 ? 'gap:5px' : 'gap:7px' },
        small
          ? btn('Build here', 'parch', { ...few, ic: 'hammer', icSize: 17, n: 'build-here' }, () => {
              this.k.fly(p.p, 50);
              this.choose('homes');
            })
          : null,
        btn('Soldiers', 'parch', { ...few, ic: 'swords', icSize: 17, n: 'p-soldiers' }, () => this.choose('soldiers')),
        (p.jobs || []).some((j) => j.id === 'market')
          ? btn('Buy and sell', 'parch', { ...few, ic: 'market', icSize: 18, n: 'market' }, () => this.ui.openMarket(p.id))
          : null,
        p.mending
          ? h('div.it', {}, 'Masons are mending.')
          : hurt.ok
            ? btn('Mend the walls', 'parch', { ...few, ic: 'hammer', icSize: 17, n: 'mend' }, () => {
                this.panelKey = '';
                if (this.k.act({ do: 'mend', place: p.id }).ok) {
                  this.g.sound.play('hammer1', 0.6);
                  this.g.stage.update_world();
                }
              })
            : null,
        this.keepOf(p)
          ? btn('The keep', 'parch', { ...few, ic: 'keep', icSize: 18, n: 'keep-sheet' }, () => {
              const id = this.keepOf(p).id;
              this.closeLeft();
              this.k.fly(p.p, 40);
              super.openPiece(id);
            })
          : null,
        this.upg.row(p),
      ),
    );
  }
  // what a village or a camp makes by itself, what waits for the next cart, and how many buildings of yours it holds
  landRow(p) {
    const n = built(this.c, p),
      max = room_for(p),
      Y = Object.entries(p.yard || {}).filter(([, v]) => v >= 1),
      makes = GOODS.filter((g) => Math.abs(p.flow?.[g] || 0) >= 0.05);
    return h(
      'div.col',
      { style: 'gap:2px', 'data-n': 'land-row' },
      h('div.row', {}, h('b.grow', {}, 'Your buildings'), h('b', {}, `${n} of ${max}`)),
      h(
        'div.row',
        { style: 'gap:11px;flex-wrap:wrap' },
        h('b', {}, 'A day:'),
        ...(makes.length
          ? makes.map((g) =>
              h(
                'span.row',
                { style: 'gap:3px' },
                ic(g, 18),
                num(`${p.flow[g] > 0 ? '+' : ''}${Math.round(p.flow[g] * 10) / 10}`, 'p-' + g, () => this.why.open(g, p.id)),
              ),
            )
          : [h('span.it', {}, 'nothing')]),
      ),
      Y.length
        ? h(
            'div.row',
            {
              style: 'gap:11px;flex-wrap:wrap',
              'data-tip':
                'What the village or the camp makes by itself lies here until a cart brings it to your storehouse. Robbers can take it on the road.',
            },
            h('span.it', {}, 'Waits for a cart:'),
            ...Y.map(([g, v]) => h('span.row', { style: 'gap:3px' }, ic(g, 17), Math.floor(v))),
          )
        : null,
    );
  }
  campPanel(p) {
    const c = this.c,
      heart = c.land.keep(p.id),
      n = total(p.garrison),
      hurt = this.k.ask({ do: 'mend', place: p.id });
    fill(
      this.panel,
      this.head(
        p.name,
        p.siege
          ? 'Surrounded! No work gets done, and no cart leaves.'
          : `${heart ? 'Your guarded camp' : 'Your camp'}. It makes ${p.good || 'stone'}.`,
        () => this.closeLeft(),
      ),
      this.landRow(p),
      n < 3
        ? h('div.down', { 'data-n': 'half' }, `Half speed: ${n ? `only ${n} of 3 soldiers stand guard` : 'three soldiers must stand guard here'}.`)
        : h('div', {}, 'Full speed: enough soldiers stand guard.'),
      h(
        'div',
        {},
        h(
          'div.row',
          {},
          h('b.grow', {}, 'Soldiers'),
          num('Beds', 'p-beds', () => this.why.open('beds', p.id)),
          num('Strength', 'p-strength', () => this.why.open('strength', p.id)),
        ),
        menRow(p, p.garrison),
      ),
      gap(c, p) ? h('b', { style: 'color:var(--red)', 'data-n': 'gap' }, GAP) : null,
      heart
        ? null
        : h('div.it', {}, 'A barracks makes it a guarded camp. Then you can add walls, towers, gates, a watchtower, a well and a storehouse.'),
      h(
        'div.row.wrap',
        { style: 'gap:7px' },
        btn(heart ? 'Build here' : 'Build a barracks', 'parch', { ic: heart ? 'hammer' : 'barracks', icSize: 17, n: 'build-here' }, () =>
          heart ? (this.k.fly(p.p, 42), this.choose('walls')) : this.offer('barracks', p),
        ),
        btn('Soldiers', 'parch', { ic: 'swords', icSize: 17, n: 'p-soldiers' }, () => {
          this.k.fly(p.p, 42);
          this.choose('soldiers');
        }),
        p.mending
          ? h('div.it', {}, 'Masons are mending.')
          : hurt.ok
            ? btn('Mend the walls', 'parch', { ic: 'hammer', icSize: 17, n: 'mend' }, () => {
                this.panelKey = '';
                if (this.k.act({ do: 'mend', place: p.id }).ok) {
                  this.g.sound.play('hammer1', 0.6);
                  this.g.stage.update_world();
                }
              })
            : null,
        btn('Go there', 'parch', { n: 'fly' }, () => this.k.fly(p.p, 40)),
      ),
    );
  }
  word(p, what, t, pic, gold, help) {
    const a = this.k.ask({ do: 'talk', place: p.id, what, gold });
    return btn(
      t,
      'parch',
      { ic: pic, icSize: 17, off: !a.ok, tip: a.ok ? `${help} ${total(a.cost) ? cost(a.cost) + '.' : ''}` : a.why, n: 'v-' + what },
      () => {
        this.panelKey = '';
        if (this.k.act({ do: 'talk', place: p.id, what, gold }).ok) this.g.sound.play('coin', 0.5);
      },
    );
  }
  keepOf(p) {
    for (const q of this.g.world.pieces.values()) if (q.kind === 'keep' && !q.dead && (q.place ? q.place === p.id : p.id === 'home')) return q;
    return null;
  }
  fillArmy() {
    fillArmy(this);
  }

  // ----- questions wait on the right -----
  fillCards() {
    const c = this.c,
      Q = [];
    for (const p of this.k.mine())
      if (p.rule === '' && p.id !== seat_id(c) && p.kind !== 'site' && !(c.council?.seat.steward && !c.council.off[p.id]))
        Q.push(['r' + p.id, () => this.ruleCard(p)]);
    for (const a of c.asks || []) {
      if (this.ui.folk.tale.ask === a) continue;
      Q.push(['a' + a.id, () => this.ui.folk.tale.card(a)]);
    }
    const R = c.reports?.at(-1);
    if (R && R.id > this.seenReport && c.t - R.t < 240) Q.push(['f' + R.id, () => reportCard(this, R)]);
    for (const P of c.prisoners || []) Q.push(['p' + P.lord + total(P.units), () => prisonCard(this, P)]);
    if (!Q.length && offer_due(c)) Q.push(['council', () => offerCard(this)]);
    const q = Q[0],
      key = q ? q[0] + Q.length : '';
    if (key === this.cardKey) return;
    this.cardKey = key;
    if (!q) {
      this.cards.replaceChildren();
      return;
    }
    fill(this.cards, q[1]());
    this.trim();
    this.g.sound.play('page', 0.6);
  }
  ruleCard(p) {
    const O = [
      ['hard', 'Rule hard', 'More gold. They hate it and may rise.'],
      ['buy', 'Win them over', 'Costs gold now. Calm from the first day.'],
      ['local', 'Leave it to a local', 'Less gold for you. May turn some day.'],
    ];
    return h(
      'div.sheet.col.ask',
      {},
      h('h3', {}, `${p.name} is yours`),
      h('div.it', {}, 'How will you hold it?'),
      ...O.map(([k, t, help]) => {
        const a = this.k.ask({ do: 'rule', place: p.id, how: k });
        const e = btn('', 'parch', { cls: 'choice', off: !a.ok, n: 'rule-' + k }, () => {
          this.k.act({ do: 'rule', place: p.id, how: k });
          this.cardKey = 'x';
          this.fillCards();
        });
        e.append(h('span', {}, h('b', {}, t + (a.ok && total(a.cost) ? ` (${cost(a.cost)})` : '')), h('br'), a.ok ? help : a.why));
        return e;
      }),
      btn('Go there', 'parch', { cls: 'sm', n: 'rule-fly' }, () => this.k.fly(p.p, 44)),
    );
  }
  askCard(a) {
    const l = this.c.lords.get(a.lord),
      able = (o) => this.k.ask({ do: 'answer', ask: a.id, pick: o.id });
    const e = h(
      'div.sheet.col.ask',
      {},
      h('h3', {}, l?.name ?? 'A word for you'),
      h('div', {}, a.text),
      ...(a.options || []).map((o) => {
        const b = btn('', 'parch', { cls: 'choice', off: !able(o).ok, n: 'answer-' + o.id }, () => {
          this.k.act({ do: 'answer', ask: a.id, pick: o.id });
          this.cardKey = 'x';
          this.fillCards();
        });
        b.append(h('span', {}, h('b', {}, o.text), o.help ? h('br') : null, able(o).ok ? o.help || '' : able(o).why));
        return b;
      }),
    );
    return e;
  }
  happen(key, words, p, bad) {
    this.jumps.heard(words, p, bad);
    const n = performance.now(),
      old = this.lines.find((l) => l.words === words);
    if (old) {
      old.end = n + 26000;
      return;
    }
    const b = btn(words, bad ? 'red' : 'oak', { cls: 'line', tip: p ? 'Go there' : undefined, n: 'event' }, () => p && this.k.fly(p, 38));
    this.newsEl.append(b);
    this.lines.push({ words, b, end: n + (bad ? 40000 : 26000) });
    while (this.lines.length > 5) this.lines.shift().b.remove();
    this.trim();
  }
  // old lines go when the column is full
  trim() {
    const r = this.right;
    while (this.lines.length && r.scrollHeight > r.clientHeight + 1) this.lines.shift().b.remove();
  }

  // how good the ground is, beside the price
  ghost(pv, m) {
    const k = pv?.cmd?.kind;
    if (pv?.ok && ['farm', 'woodcutter', 'quarry', 'mine', 'pasture', 'hunter', 'fisher', 'orchard', 'hopfield'].includes(k)) {
      const y = this.g.world.yield_at?.(k, pv.cmd.p) ?? 1;
      pv.word = y > 1.05 ? 'Rich ground' : y > 0.7 ? 'Good ground' : y > 0.4 ? 'Fair ground' : 'Poor ground';
      if (k === 'hunter') pv.word = pv.word.replace('ground', 'woods');
      if (k === 'fisher') pv.word = pv.word.replace('ground', 'water');
      pv.word += `, ${Math.round(suits(this.c, k, pv.cmd.p) * 100)} of 100`;
    }
    super.ghost(pv, m);
    const e = pv && this.why.ghost(pv);
    if (e) {
      this.float.append(e);
      this.place(this.float, m);
    }
  }

  // ----- fight or city -----
  setFight(f) {
    this.goalKey = '';
    if (f) {
      if (this.tab) this.choose('');
      this.closePiece();
      this.closeLeft();
    }
    this.bar.hidden = !!f;
    this.ui.root.classList.toggle('war', !!f);
    this.gb.set(f);
    this.refresh();
  }
  showGroups() {
    this.gb.key = '';
    this.gb.frame();
    if (this.left === 'army') {
      this.panelKey = '';
      this.fillPanel();
    }
  }
  orders_aim() {
    return this.ui.orders?.aim || '';
  }
  // the sheet beside a piece: only for pieces of your own; the keep and halls open their place
  openPiece(id) {
    const p = this.g.world.pieces.get(id);
    if (!p) return this.closePiece();
    const at = p.place ?? this.k.placeAt(p.p),
      P = this.c.places.get(at);
    if ((P && P.owner !== ME) || ((p.kind === 'keep' || p.sub === 'hall') && this.id !== id)) return this.showPlace(at);
    if (this.id !== id) {
      this.closeLeft();
      this.k.army = 0;
    }
    const isNew = this.id !== id;
    super.openPiece(id);
    const pg = this.id === id && page_of_piece(p);
    if (pg) this.piece.firstChild?.lastChild?.before(ask2(this.ui, pg));
    const fam = this.id === id && p.sub === 'house' && household(this.c, id);
    if (fam)
      this.piece.children[1].after(h('div', { style: 'max-width:300px;font-size:16px;line-height:1.25' }, h('b', {}, fam.line), ' ', fam.more));
    const e = this.id === id && this.why.about(p);
    if (e) this.piece.children[1].after(e);
    const f = this.id === id && this.ui.folk.about(p);
    if (f) this.piece.append(f);
    const s = this.id === id && p.sub === 'smithy' && P?.owner === ME && gearRow(this, P);
    if (s) this.piece.append(s);
    const g = this.id === id && P && this.upg.sheet(p);
    if (g) {
      const E = this.piece,
        top = E.firstChild,
        L = [...E.children].slice(1),
        R = this.upg.split(p, L);
      g.append(...R);
      E.replaceChildren(top, h('div.upgrid', {}, h('div.col', {}, ...L.filter((e) => !R.includes(e))), g));
      if (isNew) {
        this.upg.clear(p);
        this.pos = null;
        this.follow();
      }
    }
  }
  // the line under the stores stays free when the sheet can stand below it
  follow() {
    super.follow();
    const q = this.pos,
      H = this.piece.offsetHeight;
    if (!this.id || !q || q.y >= 104 || innerHeight - H - 112 < 104) return;
    q.y = 104;
    this.piece.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
  }
  // the sheet of any piece, the hall too
  sheetOf(id) {
    this.closeLeft();
    if (this.tab) this.choose('');
    this.closePiece();
    super.openPiece(id);
    this.openPiece(id);
    const q = this.g.world.pieces.get(id);
    if (q && this.id === id) {
      this.upg.clear(q);
      this.pos = null;
      this.follow();
    }
  }
  lookNow() {
    const w = this.g.world;
    return w.places?.get(this.k.here().id)?.look ?? w.look;
  }
  helpOf(p) {
    return p.kind === 'keep'
      ? 'The heart of your home. If it falls, the story is over.'
      : p.kind === 'trap'
        ? Defs.TRAP[p.sub].help
        : houseDef(p.sub).help;
  }
  card() {}
  mendLine() {}
}
