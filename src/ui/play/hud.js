// The screen of the full game: four doors below, one card on the left, news on the right, the clock and the round map. Chosen by c.full in ui.js.
// The strip and the next line are bar.js, the card is card.js (what it says: sim/cards.js).
// It keeps from CityHud what other files call (tools, ghosts, good spots, the bar of a fight, news lines) and leaves away its bars, pages and corners.
import { great_stop } from './stop.js';
import { CityHud } from '../city.js';
import { Clock } from '../clock.js';
import { FightHud } from '../fight_hud.js';
import { Jumps } from '../jumps.js';
import { Reasons } from '../stats.js';
import { h, btn, ic } from '../dom.js';
import { tab_of } from '../../sim/cards.js';
import { DOORS, PageFrame, badge, stops } from './pages.js';
import { TopBar } from './bar.js';
import { OpeningShow } from './opening_show.js';
import { Teach } from './teach.js';
import { CardView } from './card.js';
import { dress_play } from './css.js';
import { age_mark } from './learn_tab.js';
import { jump_watch } from './jump.js';
import { left_watch } from './ending.js';
import './exile_card.js';
import '../../sim/home_cards.js';
import '../../sim/project_card.js';
import './cities.js';
import './siege_card.js';
import './army_lines.js';
import { NameTags } from './name_tags.js';
import './map_tab.js';
import './trade_tab.js';
import './house2.js';
import { crownless } from '../pics.js';
import './news_page.js';
import './crisis_page.js';
import '../power/kings_tab.js';
import '../power/council_tab.js';
import '../plan.js';
import * as Defs from '../../sim/defs.js';
import './drawer_build.js';
import './way_tool.js';
import './paint.js';
import './drawer_army.js';
const no = () => {},
  // parts of the old screen that other files still ask for
  none = { act: no, hit: () => false, stop: no, begin: no, refresh: no, frame: no, show: no, open: no, done: no, made: no, sheet: () => null };

// the old way in: hud.why.open('food') shows the reasons in the card of the place you look at
class Why extends Reasons {
  open(what, id) {
    const u = this.u;
    if (what === 'lord') return this.ui.go('world:kings:' + id);
    if (!u.hit) u.showCard({ place: u.c.places.has(id) ? id : u.k.here().id });
    u.card.open(what, id === 'all' ? '' : id);
  }
}

export class PlayHud extends CityHud {
  static stops = stops; // for tests
  make() {
    dress_play();
    this.k = this.g.camp;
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
    this.id = 0;
    this.whole = false;
    this.rev = -1;
    this.lines = [];
    this.tabs = {};
    this.stew = this.upg = this.study = none;
    this.why = new Why(this);
    this.story = new OpeningShow(this);
    this.teach = new Teach(this);
    this.top = new TopBar(this);
    this.card = new CardView(this);
    this.jumps = new Jumps(this, true);
    this.gb = new FightHud(this.ui);
    this.doors = {};
    this.bar = h(
      'div.doors',
      {},
      ...DOORS.map((d, i) => {
        const b = btn(d.name, 'oak', { cls: 'door ' + d.id, key: i + 1, n: 'door-' + d.id }, () => this.ui.page(d.id));
        b.append((b.pic = h('i.medal', {}, ic(d.ic, 34))), (b.n = h('i.badge', { hidden: true })));
        return (this.doors[d.id] = b);
      }),
    );
    this.foot = h('div.foot', {}, this.bar, this.gb.el);
    this.drawer = h('div.drawer.board.col', { hidden: true });
    this.cardEl = this.card.el;
    this.tray = h('div.tray.wide.board.col', { hidden: true });
    this.panel = h('div.panel.sheet.col', { hidden: true });
    this.looks = h('div.looks.sheet.col', { hidden: true });
    this.piece = h('div.piece.sheet.col', { hidden: true });
    this.float = h('div.float.board', { hidden: true });
    this.cards = h('div.cards');
    this.newsEl = h('div.newslines');
    this.right = h('div.right.land', {}, this.cards, this.newsEl);
    this.speedEl = h('div.speeds');
    this.el = h(
      'div.hud',
      {},
      this.top.el,
      this.cardEl,
      this.foot,
      this.drawer,
      this.tray,
      this.panel,
      this.right,
      this.speedEl,
      this.looks,
      this.piece,
      this.float,
    );
    this.clock();
    this.refresh();
  }
  clock() {
    (this.ck ??= new Clock(this.ui, this.speedEl)).draw();
  }
  // still = only time has passed: the card asks many rules, so it is worked out again when a second of the land is over, or two of yours
  refresh(still) {
    this.rev = this.g.world.rev;
    for (const d of DOORS) {
      const e = this.doors[d.id].n,
        n = badge(d.id, this.c);
      if (e.n === n) continue;
      e.n = n;
      e.textContent = n;
      e.hidden = !n;
    }
    age_mark(this.doors.kingdom, this.c);
    jump_watch(this.ui);
    left_watch(this.ui);
    if (this.tab && this.tab !== 'remove' && this.trayAt !== this.trayKey()) this.fillTray();
    const sec = Math.floor(this.c.n / 20),
      now = performance.now();
    if (this.hit && !(still && sec === this.cardSec && now - this.cardAt < 2000)) {
      this.cardSec = sec;
      this.cardAt = now;
      this.showCard(this.hit, this.sheetIs);
    }
    this.top.refresh();
    this.ruler();
  }
  // the ring that shows a good spot lies on the land, under the panels
  spot(p, wall) {
    super.spot(p, wall);
    if (this.spotEl) this.ui.root.prepend(this.spotEl);
  }
  // the face of whoever rules looks out of the third door
  ruler() {
    const id = this.c.house?.ruler,
      P = this.ui.folk?.pics;
    const is = id + crownless(this.c); // the crown comes back to the picture too
    if (!id || !P || is === this.rulerIs) return;
    this.rulerIs = is;
    this.doors.kingdom.pic.replaceChildren(P.pic(id, { size: 50 }));
  }
  frame() {
    const n = performance.now();
    this.ck.tell();
    if (n > this.t) {
      this.t = n + 400;
      this.refresh(true);
    }
    this.open_?.frame(n);
    this.story.frame(n);
    this.teach.frame(n);
    this.spotFrame();
    this.gb.frame();
    (this.tags_ ??= new NameTags(this)).frame(n);
    this.lines = this.lines.filter((l) => n <= l.end || l.b.remove());
  }

  // ----- Build and Army: a drawer over the doors, the clock goes on -----
  toggleDrawer(name, x) {
    const same = this.open_?.name === name && x === undefined;
    this.shut();
    if (same) return;
    this.choose('');
    this.closeCard();
    this.drawer.hidden = false;
    this.open_ = new PageFrame(this.ui, this.drawer, name, x);
    this.doors[name].classList.add('on');
    this.g.sound.play('page', 0.4);
  }
  // true if there was something to shut
  shut() {
    const o = this.open_;
    if (!o) return false;
    this.open_ = null;
    o.close();
    this.drawer.replaceChildren();
    this.drawer.hidden = true;
    this.doors[o.name].classList.remove('on');
    return true;
  }
  // a tool in the hand: the Build drawer stays open and shows it (drawer_build.js)
  choose(t) {
    if (t === 'soldiers') return this.ui.page('army', 'raise');
    if (t && !this.k.fight && this.open_?.name !== 'build') this.toggleDrawer('build', t);
    if (t) this.closeCard();
    super.choose(t);
    if (!t) this.open_?.part?.draw?.();
  }
  fillTray() {
    this.trayAt = this.trayKey();
    this.tray.hidden = true;
    this.open_?.part?.draw?.();
  }

  // ----- the one card: hit = { piece | place | army | p }, what it says comes from card_of (sim/cards.js) -----
  showCard(hit, x) {
    if (!this.card.show(hit, x)) return this.closeCard();
    this.hit = hit;
    this.sheetIs = x;
  }
  closeCard() {
    const was = !!this.hit;
    this.hit = this.sheetIs = null;
    this.card.close();
    this.id = 0;
    this.left = '';
    return was;
  }
  // where a button or the next line leads: all of ui.go, and what only this screen knows
  follow(to) {
    const [what, a = '', ...r] = to.split(':'),
      rest = r.join(':'),
      c = this.c;
    if (what === 'card') return this.showCard(this.hit, a);
    if (what === 'why') {
      // the reasons stand inside a card: from the line at the top there is none yet
      if (!this.hit) this.showCard({ place: c.places.has(rest) ? rest : this.k.here().id });
      return this.card.open(a, rest);
    }
    if (what === 'jump') return this.ui.page('jump');
    if (what === 'great') {
      const s = great_stop(c);
      return s ? this.ui.openStop(s) : this.ui.go('world:kings');
    }
    if (what === 'rail') return this.ui.go('rail');
    if (what === 'aim') {
      this.ui.orders.aim = 'land-' + a;
      this.ui.say('Click where they should go. Esc: not now.');
      if (a !== 'go') return;
      // the place may lie far off the screen: the whole land takes the click too (map_tab.js begin)
      const e = this.ui.noteEl;
      e.append(btn('On the map', 'parch', { ic: 'map', icSize: 16, cls: 'sm noteb', n: 'aim-map', tip: 'Shows the whole land. Click there where they should go' }, () => (e.remove(), this.ui.page('world', 'map'))));
      this.ui.noteT += 9000;
      return;
    }
    if (what === 'place' && c.places.has(a)) {
      this.k.fly(c.places.get(a).p, 46);
      return this.showCard({ place: a }, rest || undefined);
    }
    if (what === 'army' && c.armies.has(+a)) return this.k.pick(+a, true);
    if (what === 'build' && !this.opt[a] && Defs.HOUSE[a]) return this.ui.go(`build:${tab_of(a)}:${a}`);
    if (what === 'build' && this.opt[a] && !rest) return this.ui.go('build:' + a);
    const ALIAS = { learn: 'kingdom:learning', age: 'kingdom:learning', project: 'kingdom:learning', ship: 'kingdom:learning', kings: 'world:kings' };
    this.ui.go(ALIAS[what] ? ALIAS[what] + (a ? ':' + a : '') : to);
  }
  openPiece(id) {
    this.id = id;
    this.showCard({ piece: id });
  }
  closePiece() {
    if (this.hit?.piece) this.closeCard();
    this.id = 0;
  }
  showPlace(id) {
    this.showCard({ place: id });
  }
  showArmy() {
    const a = this.k.armyNow();
    if (a) this.showCard({ army: a.id });
    else if (this.hit?.army) this.closeCard();
  }
  closeLeft() {
    if (this.hit && !this.hit.piece) this.closeCard();
    this.left = '';
  }
  fillPanel() {
    if (this.hit) this.showCard(this.hit, this.sheetIs);
  }
  sheetOf(id) {
    this.openPiece(id);
  }
  // questions wait in the Now strip and are never put up by themselves
  fillCards() {}
  strength() {}
  setFight(f) {
    if (f) {
      this.shut();
      this.closeCard();
    }
    super.setFight(f);
  }
}
