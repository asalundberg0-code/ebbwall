// The title: go on, begin anew, and the smaller games. The page where you choose a kingdom is play/newgame.js.
import { h, btn, rule, fill } from './dom.js';
import { cloth } from './build.js';
import { cap } from './opt.js';
import { SEASONS } from '../app/campaign_game.js';
import { KINGDOMS } from '../sim/power/kingdoms.js';
import { openNewGame, warm_land } from './play/newgame.js';
const AGES = ['', 'Medieval', 'Gunpowder', 'Industrial', 'World Wars', 'Modern', 'Near Future', 'Space'];
export class TitleHud {
  constructor(ui) {
    this.ui = ui;
    const g = (this.g = ui.game),
      P = (this.P = g.places),
      O = (this.O = g.others ?? []),
      live = [...P, ...O].filter((p) => p.saved).sort((a, b) => b.saved - a.saved)[0],
      b = (t, k, pic, f, n) => btn(t, k, { ic: pic, cls: 'big', n }, f);
    this.side = h('div.saves.sheet.col', { hidden: true, style: 'gap:10px' });
    this.el = h(
      'div.hud',
      {},
      h(
        'div.title',
        {},
        h('h1', {}, 'Ebbwall'),
        h('div.sub.it', {}, 'From a village to the stars.'),
        live ? b('Continue', 'brass', 'play', () => g.openGame(live.slot), 'continue') : null,
        b('New game', live ? 'oak' : 'brass', 'crownlord', () => this.fresh(), 'new-game'),
        P.some((p) => p.saved || p.bad) ? b('Saved games', 'oak', 'keep', () => this.slots(), 'castles') : null,
        b('Other games', 'oak', 'swords', () => this.other(), 'other-games'),
        b('The Guide', 'oak', 'guide', () => ui.openGuide(), 'guide'),
        b('Settings', 'oak', 'menu', () => ui.openMenu('settings'), 'settings'),
        window.mac ? b('Quit', 'oak', 'cross', () => window.mac.quit(), 'quit') : null,
      ),
      this.side,
    );
    warm_land(g);
    if (g.saves.problem) {
      this.tell(g.saves.problem);
      g.saves.problem = '';
    }
  }
  tell(t) {
    this.open(
      h('h2', {}, 'A word about your save'),
      rule(),
      h('div', { style: 'font-size:18px' }, t),
      btn('Good', 'brass', { n: 'side-close', style: 'align-self:flex-start;width:120px' }, () => (this.side.hidden = true)),
    );
  }
  open(...kids) {
    this.side.hidden = false;
    fill(this.side, ...kids);
  }
  shut() {
    return btn('Close', 'parch', { n: 'side-close', style: 'align-self:flex-start;width:110px' }, () => (this.side.hidden = true));
  }
  // a new game goes into the first empty place; only when all three are full must you choose
  fresh() {
    const e = this.P.find((p) => p.empty);
    if (e) openNewGame(this.ui, e.slot);
    else this.slots(true);
  }
  small(mode) {
    const e = this.O.find((p) => p.empty);
    if (e) this.g.newGame(e.slot, mode);
    else this.other(mode);
  }
  row(p, act) {
    act.style.width = '98px';
    act.style.minHeight = '42px';
    const on = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      s = p.sum ?? {},
      K = KINGDOMS[s.me],
      full = p.mode === 'campaign';
    return h(
      'div.row.slot',
      {},
      h('span.ico', { style: p.look ? '' : 'opacity:.25', html: cloth(p.look ?? { banner: 'long', sign: '', c1: 'sand', c2: 'sand' }, 64) }),
      h(
        'div.grow',
        {},
        ...(p.empty
          ? [h('div.it', { style: 'font-size:19px' }, 'Empty')]
          : p.bad
            ? [h('b', { style: 'font-size:19px;color:var(--red)' }, 'Damaged'), h('div.it', {}, 'It will be put aside, not deleted.')]
            : [
                h(
                  'b',
                  { style: 'font-size:19px' },
                  full ? (K?.name ?? 'Your kingdom') : p.mode === 'free' ? 'Free Build' : p.siege <= 12 ? 'The Twelve Sieges' : 'Beyond the twelve',
                ),
                h(
                  'div',
                  { style: 'color:var(--ink2)' },
                  full
                    ? `${AGES[s.age] ?? ''} age. ${cap(SEASONS[s.season ?? 0])}${s.at ? ' ' : ', year '}${s.at ?? s.year ?? 1}. ${s.people ?? 0} people, ${s.places ?? 1} ${s.places > 1 ? 'places' : 'place'}.`
                    : `${p.mode === 'free' ? '' : `Army ${p.siege} next. `}${p.pieces} ${p.pieces === 1 ? 'piece' : 'pieces'}.`,
                ),
                h('div', { style: 'color:var(--ink2);font-size:15px' }, on(p.saved)),
              ]),
      ),
      act,
    );
  }
  // the three places of the full game; full: a new game wants one of them
  slots(full) {
    this.open(
      h('h2', { style: 'font-size:28px' }, full ? 'All three places are full' : 'Saved games'),
      full ? h('div.it', {}, 'Choose the one to replace. The old game is put aside, not deleted.') : null,
      rule(),
      ...this.P.map((p) =>
        this.row(
          p,
          full
            ? btn('Replace', 'red', { n: 'replace-' + p.slot }, () => openNewGame(this.ui, p.slot))
            : p.empty || p.bad
              ? btn('New', 'parch', { n: 'slot-' + p.slot }, () => openNewGame(this.ui, p.slot))
              : btn('Open', 'brass', { n: 'slot-' + p.slot }, () => this.g.openGame(p.slot)),
        ),
      ),
      this.shut(),
    );
  }
  // the Twelve Sieges and Free Build. mode: a new one wants a place and all are full
  other(mode) {
    const g = this.g,
      L = this.O.filter((p) => (mode ? !p.empty && String(p.slot).startsWith('more') : p.mode || p.bad));
    this.open(
      h('h2', { style: 'font-size:28px' }, mode ? 'All three places are full' : 'Other games'),
      mode ? h('div.it', {}, 'Choose the one to replace. The old castle is put aside, not deleted.') : null,
      mode
        ? null
        : h(
            'div.pair',
            {},
            btn('The Twelve Sieges', 'brass', { cls: 'big', ic: 'swords', n: 'new-twelve' }, () => this.small('twelve')),
            btn('Free Build', 'brass', { cls: 'big', ic: 'wall', n: 'new-free' }, () => this.small('free')),
          ),
      mode ? null : h('div.it', {}, 'One castle against twelve armies, or build without paying.'),
      L.length ? rule() : null,
      ...L.map((p) =>
        this.row(
          p,
          mode
            ? btn('Replace', 'red', { n: 'replace-' + p.slot }, () => g.newGame(p.slot, mode))
            : p.bad
              ? btn('New', 'parch', { n: 'slot-' + p.slot }, () => g.newGame(p.slot, 'twelve'))
              : btn('Open', 'brass', { n: 'slot-' + p.slot }, () => g.openGame(p.slot)),
        ),
      ),
      this.shut(),
    );
  }
  frame() {}
}
