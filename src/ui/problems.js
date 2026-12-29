// What is wrong in the kingdom: the marker at the top and the page that opens from it. Every word and number comes from src/sim/problems.js.
import { spent } from '../view/budget.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { problems, problems_soon, acted, fix_cmd, think_all } from '../sim/problems.js';
import { showMe } from './show.js';
import { ask2 } from './steward.js';

const CSS = `
.alarmb { position:absolute; top:105px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:8px; padding:3px 14px 5px 9px; font:15px/1.2 Palatino,serif; color:var(--cream); border-width:2px; cursor:pointer; white-space:nowrap; } .alarmb[hidden] { display:none; } .goal[hidden] + .alarmb { top:67px; } .alarmb:hover { filter:brightness(1.12); }
.alarmb b { min-width:22px; height:22px; padding:0 5px; box-sizing:border-box; border-radius:11px; text-align:center; font:700 15px/22px Palatino,serif; background:#7a6238; color:#fff3d6; } .alarmb.mid b { background:#8a5210; } .alarmb.hi b { background:#b3301c; } .alarmb.hi { border-color:#e07a5a; }
#ui:not(.war):has(.alarmb:not([hidden])) .note { top:145px; } #ui:not(.war):not(.photo):has(.alarmb:not([hidden])) .followed { top:148px; } .war .alarmb, .photo .alarmb { display:none; } .hud:has(>.piece:not([hidden]):not(:empty)) .alarmb, #ui:has(.madecard) .alarmb { visibility:hidden; }
.probp { width:min(1080px,calc(100vw - 90px)); padding:15px 20px 17px; gap:10px; min-height:min(520px,calc(100vh - 170px)); box-sizing:border-box; } .probp .two { display:grid; grid-template-columns:330px 1fr; gap:20px; align-items:start; } .probp .list { display:flex; flex-direction:column; gap:5px; overflow-y:auto; max-height:calc(100vh - 250px); padding:2px; }
.pbt { all:unset; box-sizing:border-box; display:grid; grid-template-columns:9px 1fr; gap:10px; align-items:center; padding:8px 10px 9px 0; border-radius:4px; cursor:pointer; font:16px/1.18 Palatino,serif; color:#3a200c; background:rgba(255,246,218,.5); box-shadow:inset 0 0 0 1px rgba(110,70,30,.35); overflow:hidden; } .pbt:hover { background:#fff3d2; } .pbt.on { background:#fff8e2; box-shadow:inset 0 0 0 2px #8d5a22; font-weight:700; } .pbt i { align-self:stretch; margin:-8px 0 -9px; background:#8a7446; } .pbt.mid i { background:#c47d1c; } .pbt.hi i { background:#b3301c; }
.probd { display:flex; flex-direction:column; gap:9px; overflow-y:auto; max-height:calc(100vh - 250px); font-size:16px; line-height:1.25; padding-right:4px; } .probd ul { margin:0; padding-left:20px; display:flex; flex-direction:column; gap:4px; } .probd .fixr { display:flex; align-items:center; gap:10px; padding:6px 0 7px; border-bottom:1px solid rgba(110,70,30,.28); } .probd .fixr:last-child { border-bottom:0; } .probd .fixr .k { flex:none; min-width:96px; } .probd .lab2 { font-weight:700; margin-bottom:2px; } .probd .who2 { padding:7px 11px 8px; border-left:4px solid #5f7d35; background:rgba(95,125,53,.14); } .probd .did { color:#33500c; font-weight:700; }`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
const how = (b) => (b >= 70 ? 'hi' : b >= 40 ? 'mid' : 'lo');

export class ProblemMark {
  constructor(hud) {
    style();
    this.u = hud;
    this.key = '';
    this.el = h('button.alarmb.board', { type: 'button', 'data-n': 'problems', 'data-tip': 'What goes wrong, why, and what helps. ( [ )' });
    this.el.tabIndex = -1;
    this.el.addEventListener('click', () => hud.ui.openProblems());
    this.el.hidden = true;
  }
  refresh() {
    const c = this.u.c,
      war = this.u.k.warNow(),
      at = performance.now(),
      key0 = `${war}${c.over}${c.land.rev}`;
    if (this.key0 === key0 && at < this.next) return;
    this.key0 = key0;
    this.next = at + 900;
    // the list is thought out in the next pictures, one question in each: frame()
    if (war || (c.over && !c.play_on)) {
      this.due = false;
      this.show([]);
    } else this.due = true;
  }
  frame() {
    if (!this.due || spent() > 7) return;
    const L = problems_soon(this.u.c);
    if (!L) return;
    this.due = false;
    this.show(L);
  }
  show(L) {
    this.list = L;
    const top = L[0],
      key = top ? `${L.length}|${top.short}|${how(top.bad)}` : '';
    if (key === this.key) return;
    this.key = key;
    this.el.hidden = !top;
    if (!top) return;
    this.el.classList.remove('hi', 'mid', 'lo');
    this.el.classList.add(how(top.bad));
    fill(this.el, h('b', {}, String(L.length)), h('span', {}, top.short));
  }
}

export class ProblemsPage {
  constructor(ui, box, id) {
    style();
    this.ui = ui;
    this.u = ui.hud;
    this.k = this.u.k;
    this.c = this.k.c;
    this.box = box;
    this.id = id || '';
    this.all = false;
    this.said = '';
    acted(this.c);
    think_all(this.c);
    this.paint();
  }
  paint() {
    const L = problems(this.c),
      top = L.slice(0, this.all ? 99 : 8);
    let p = L.find((x) => x.id === this.id) || L[0];
    this.id = p?.id || '';
    this.L = L;
    const keep = this.box.querySelector('.probd')?.scrollTop || 0;
    fill(
      this.box,
      h(
        'div.sheet.col.probp',
        {},
        h(
          'div.row',
          { style: 'gap:8px' },
          h('h2.grow', {}, L.length ? `What goes wrong: ${L.length}` : 'Nothing goes wrong'),
          ask2(this.ui, 'problems'),
          btn('Who works where', 'parch', { cls: 'sm', n: 'to-workers' }, () => this.ui.openWorkers()),
          btn('', 'parch', { ic: 'cross', icSize: 13, cls: 'sq', tip: 'Close', n: 'problems-close' }, () => this.ui.closeMenu()),
        ),
        rule(),
        L.length
          ? h(
              'div.two',
              {},
              h(
                'div.list',
                {},
                ...top.map((x) => this.tab(x, x === p)),
                L.length > top.length
                  ? btn(`${L.length - top.length} more`, 'parch', { cls: 'sm', n: 'problems-more' }, () => {
                      this.all = true;
                      this.paint();
                    })
                  : null,
              ),
              this.detail(p),
            )
          : h(
              'div',
              {},
              ...(this.said ? [h('div.probd', {}, h('div.did', {}, this.said))] : []),
              h('p', {}, 'There is enough food, people have work, and nobody is on the way to you.'),
            ),
      ),
    );
    const d = this.box.querySelector('.probd');
    if (d) d.scrollTop = keep;
  }
  tab(p, on) {
    const b = h('button.pbt.' + how(p.bad) + (on ? '.on' : ''), { type: 'button', 'data-n': 'problem-' + p.id }, h('i'), h('span', {}, p.title));
    b.tabIndex = -1;
    b.addEventListener('click', () => {
      this.id = p.id;
      this.said = '';
      this.ui.game.sound.play('click', 0.45);
      this.paint();
      this.box.querySelector('.probd').scrollTop = 0;
    });
    return b;
  }
  detail(p) {
    const F = [p.fix, ...p.more].filter(Boolean);
    return h(
      'div.probd',
      {},
      this.said ? h('div.did', { 'data-n': 'problem-said' }, this.said) : null,
      h('h3', { style: 'font-size:21px' }, p.title),
      h('div', {}, h('div.lab2', {}, 'Why'), h('ul', {}, ...p.cause.map((t) => h('li', {}, t)))),
      h('div', {}, h('div.lab2', {}, 'When it hurts'), h('div', {}, p.when)),
      p.helper ? h('div.who2', { 'data-n': 'problem-helper' }, p.helper.text) : null,
      h('div', {}, h('div.lab2', {}, p.helper?.busy ? 'If you want to do it yourself' : 'What helps'), ...F.map((f, i) => this.fixRow(p, f, i))),
    );
  }
  fixRow(p, f, i) {
    const can = !!(f.cmd || f.build);
    return h(
      'div.fixr',
      {},
      h('span.grow', {}, f.text),
      f.show ? btn('Show me', 'parch', { cls: 'sm', n: 'problem-show-' + i }, () => this.show(p, f)) : null,
      can ? btn(f.build ? 'Build it' : 'Fix it', 'brass', { cls: 'sm', n: 'problem-fix-' + i }, () => this.fix(p, f)) : null,
    );
  }
  fix(p, f) {
    const r = fix_cmd(this.c, f);
    if (!r.cmd) {
      this.said = r.why || 'That cannot be done now.';
      this.ui.game.sound.play('no', 0.4);
      return this.paint();
    }
    const ok = this.k.act(r.cmd, true);
    if (ok.ok) for (const x of f.also || []) this.k.act(x, true);
    if (f.build && ok.ok) this.ui.game.stage.update_world();
    this.said = ok.ok ? `Done. ${f.text}` : ok.why || 'That cannot be done now.';
    if (ok.ok) this.ui.game.sound.play('coin', 0.5);
    acted(this.c);
    this.paint();
  }
  show(p, f) {
    this.ui.closeMenu();
    show_problem(this.ui, f.show, p.place);
  }
}
// "Show me" with the two shapes that are pages of their own
export function show_problem(ui, s, place) {
  if (s.work) return ui.openWorkers(s.work);
  if (s.council) return ui.openCouncil();
  showMe(ui.hud, s, place || undefined);
}
