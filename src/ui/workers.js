// Who works where, why people have no work, and how more people come. Every word and number comes from src/sim/work.js.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { work_table, people_story, builds_for, house_for, makes_words, lived } from '../sim/work.js';
import { tenth } from '../sim/explain.js';
import { acted } from '../sim/problems.js';
import { ask2 } from './steward.js';
import { show_problem } from './problems.js';
import { seat_id } from '../sim/seat.js';

const COL = { work: '#5f7d35', idle: '#b8501f', sleep: '#7f97ab', build: '#c08a2a', teach: '#6b4a8a', kids: '#b59c6d', old: '#8f8154' };
const CSS = `
.workp { width:min(1180px,calc(100vw - 60px)); height:min(800px,calc(100vh - 90px)); padding:14px 18px 15px; gap:9px; box-sizing:border-box; } .workp .places { display:flex; flex-wrap:wrap; gap:5px; }
.pbar { display:flex; height:22px; border:1px solid #6b4a26; border-radius:3px; overflow:hidden; } .pbar i { display:block; height:100%; } .plegend { display:flex; flex-wrap:wrap; gap:3px 18px; font-size:16px; line-height:1.2; } .plegend span { display:flex; align-items:center; gap:6px; } .plegend i { width:12px; height:12px; border-radius:2px; box-shadow:0 0 0 1px rgba(58,32,12,.5); }
.workp .two { flex:1; min-height:0; display:grid; grid-template-columns:minmax(0,1fr) 350px; grid-template-rows:minmax(0,1fr); align-items:stretch; gap:18px; } .workp .trades { overflow-y:auto; min-height:0; padding-right:6px; } .workp .wside { overflow-y:auto; min-height:0; display:flex; flex-direction:column; gap:7px; font-size:15px; line-height:1.24; padding-right:5px; }
.trow { display:grid; grid-template-columns:26px 132px 118px minmax(0,1fr) auto; gap:2px 10px; align-items:center; padding:5px 0 6px; border-bottom:1px solid rgba(110,70,30,.3); font-size:16px; line-height:1.18; } .trow .fill { display:flex; align-items:center; gap:8px; font-variant-numeric:tabular-nums; } .trow .fill u { flex:none; width:44px; height:8px; border:1px solid #6b4a26; background:#c6ab7c; } .trow .fill u i { display:block; height:100%; background:#5f7d35; } .trow .mk small { font-size:14.500px; color:var(--ink2); } .trow .notes { grid-column:2 / -1; font-size:15px; color:#6b2f12; display:flex; align-items:center; gap:8px; flex-wrap:wrap; } .trow .notes.calm { color:var(--ink2); } .trow .pm { display:flex; gap:5px; }
.workp .click { min-height:20px; font-size:15px; font-style:italic; color:var(--ink2); } .workp .wside h3 { margin:0; } .workp .hold { display:grid; grid-template-columns:20px 1fr; gap:6px; align-items:start; } .workp .hold b.y { color:#33500c; } .workp .hold b.n { color:#a3240f; } .workp .bl { display:flex; gap:8px; align-items:center; } .workp .bl .k { flex:none; } .workp .did { color:#33500c; font-weight:700; }`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};

export class WorkersPage {
  constructor(ui, box, id) {
    style();
    this.ui = ui;
    this.u = ui.hud;
    this.k = this.u.k;
    this.c = this.k.c;
    this.box = box;
    const L = lived(this.c);
    this.id = id === 'all' || L.some((p) => p.id === id) ? id : L.some((p) => p.id === this.k.here()?.id) ? this.k.here().id : seat_id(this.c);
    if (this.id === 'all' && L.length < 2) this.id = L[0]?.id || seat_id(this.c);
    this.said = '';
    this.paint();
  }
  paint() {
    const c = this.c,
      one = this.id !== 'all',
      t = work_table(c, this.id),
      s = people_story(c, this.id),
      L = lived(c),
      keep = ['.trades', '.wside'].map((q) => this.box.querySelector(q)?.scrollTop || 0);
    this.click = h(
      'div.click',
      {},
      one ? 'Rest the pointer on plus or minus: it says what one click does.' : 'Choose a place above to move people there.',
    );
    fill(
      this.box,
      h(
        'div.sheet.col.workp',
        {},
        h(
          'div.row',
          { style: 'gap:8px' },
          h('h2.grow', {}, one && L.length > 1 ? `Who works where: ${t.name}` : 'Who works where'),
          ask2(this.ui, 'workers'),
          btn('What goes wrong', 'parch', { cls: 'sm', n: 'to-problems' }, () => this.ui.openProblems()),
          btn('', 'parch', { ic: 'cross', icSize: 13, cls: 'sq', tip: 'Close', n: 'workers-close' }, () => this.ui.closeMenu()),
        ),
        L.length > 1
          ? h(
              'div.places',
              {},
              btn('All', 'parch', { cls: 'sm', picked: !one, n: 'workers-all' }, () => this.go('all')),
              ...L.map((p) => btn(p.name, 'parch', { cls: 'sm', picked: this.id === p.id, n: 'workers-' + p.id }, () => this.go(p.id))),
            )
          : null,
        rule(),
        h(
          'div',
          {},
          h(
            'div.row',
            { style: 'align-items:baseline;gap:8px;margin-bottom:4px' },
            h('b', { style: 'font-size:18px' }, `${t.people} people`),
            h('span.it', {}, `${t.men} ${t.men === 1 ? 'soldier' : 'soldiers'} besides them`),
          ),
          h(
            'div.pbar',
            {},
            ...t.bar
              .filter((b) => b.n)
              .map((b) =>
                h('i', { style: `width:${(100 * b.n) / Math.max(1, t.people)}%;background:${COL[b.id]}`, 'data-tip': `${b.text}: ${b.n}` }),
              ),
          ),
        ),
        h('div.plegend', {}, ...t.bar.map((b) => h('span', {}, h('i', { style: `background:${COL[b.id]}` }), b.text, h('b', {}, String(b.n))))),
        h(
          'div.two',
          {},
          h(
            'div.col',
            { style: 'min-height:0;gap:3px' },
            h(
              'div.trades',
              { style: 'flex:1' },
              ...(t.trades.length ? t.trades.map((x) => this.row(x, one)) : [h('div.it', {}, 'No workplaces yet. Build a farm or a woodcutter.')]),
            ),
            this.click,
          ),
          this.side(t, s, one),
        ),
      ),
    );
    ['.trades', '.wside'].forEach((q, i) => {
      const e = this.box.querySelector(q);
      if (e) e.scrollTop = keep[i];
    });
  }
  go(id) {
    this.id = id;
    this.said = '';
    this.paint();
  }
  row(x, one) {
    const notes = x.notes.slice(0, one ? 3 : 2),
      rest = x.notes.length - notes.length,
      key = `jobs:${this.id}:${x.id}`;
    const pm = (o, n) => {
      const b = btn('', 'parch', { ic: n > 0 ? 'plus' : 'minus', icSize: 12, cls: 'sq.job', off: !o.ok, n: `work-${x.id}-${n}` }, () =>
          this.act({ do: 'jobs', place: this.id, trade: x.id, n }),
        ),
        w = h('span', { 'data-tip': o.text }, b);
      w.addEventListener(
        'pointerenter',
        () => (this.click.textContent = `${x.name}: ${o.text.charAt(0).toLowerCase()}${o.text.slice(1)}${/[.]$/.test(o.text) ? '' : '.'}`),
      );
      return w;
    };
    return h(
      'div.trow',
      { 'data-n': 'trade-' + x.id },
      ic(x.id, 22),
      h('b', {}, x.name),
      h(
        'span.fill',
        { 'data-tip': `${x.n} of ${n_many(x.max, 'job')} filled` },
        h('u', {}, h('i', { style: `width:${x.max ? (100 * x.n) / x.max : 0}%` })),
        `${x.n} of ${x.max}`,
      ),
      h(
        'span.mk',
        {},
        x.rest
          ? 'Rests now'
          : x.unit === '' || x.unit === 'mood'
            ? makes_words({ ...x, where: x.where && 1 })
            : h('span', {}, `${makes_words(x)} a day`, x.each ? h('small', {}, `, ${tenth(x.each)} each`) : null),
      ),
      one ? h('span.pm', {}, pm(x.minus, -1), pm(x.plus, 1)) : h('span'),
      notes.length
        ? h(
            'div.notes' + (x.rest && !x.shut ? '.calm' : ''),
            {},
            h('span', {}, notes.join(' ') + (rest > 0 ? ` And ${rest} more.` : '')),
            one && x.shut && x.set === 'you'
              ? btn('Let the steward decide', 'parch', { cls: 'sm', n: 'free-' + x.id }, () => this.free(x, key))
              : null,
          )
        : null,
    );
  }
  // takes the limit away: the council gets the number back when it keeps a list of what you set
  free(x, key) {
    const c = this.c;
    this.act(
      c.council?.hold?.[key] ? { do: 'council', what: 'give_back', key } : { do: 'jobs', place: this.id, trade: x.id, n: x.max },
      `${x.name}: no limit anymore.`,
    );
  }
  act(cmd, words = '') {
    const r = this.k.act(cmd, true);
    this.said = r.ok ? words : r.why || 'That cannot be done now.';
    acted(this.c);
    this.paint();
  }
  build(b) {
    const r = this.k.act(b.cmd, true);
    this.said = r.ok ? `Built. ${b.text}` : r.why;
    if (r.ok) {
      this.ui.game.stage.update_world();
      this.ui.game.sound.play('coin', 0.5);
    }
    acted(this.c);
    this.paint();
  }
  side(t, s, one) {
    const c = this.c,
      B = t.idle ? builds_for(c, this.id) : [],
      P = c.places.get(this.id),
      house = one ? (s.stop?.id === 'room' || s.free < 4 ? house_for(c, P) : null) : null,
      lack = (b) =>
        b.lack
          ? `Needs ${Object.entries(b.lack)
              .map(([k, n]) => `${n} more ${k}`)
              .join(' and ')}`
          : '';
    const bl = (b, n) =>
      h(
        'div.bl',
        {},
        h('span.grow', {}, b.text, b.lack ? h('i', {}, ` ${lack(b)}.`) : null),
        btn('Build', 'brass', { cls: 'sm', off: !!b.lack, n }, () => this.build(b)),
      );
    return h(
      'div.wside',
      {},
      this.said ? h('div.did', { 'data-n': 'workers-said' }, this.said) : null,
      h('h3', {}, 'Why people have no work'),
      ...t.why.map((x) => h('div', {}, x)),
      B.length ? h('b', {}, 'Build workplaces, best first') : null,
      ...B.map((b, i) => bl(b, 'work-build-' + i)),
      rule(),
      h('h3', {}, 'How you get more people'),
      h('div', {}, `${s.lately}.`),
      h('b', {}, s.stop ? 'Nobody new comes now.' : s.say),
      ...s.holds.map((x) => h('div.hold', {}, h('b.' + (x.ok ? 'y' : 'n'), {}, x.ok ? '✓' : '✗'), h('span', {}, x.text))),
      one && s.rows.length && !s.stop
        ? h(
            'div.it',
            {},
            `What brings them: ${s.rows
              .filter((r) => Math.round(r.n))
              .map((r) => `${r.text.charAt(0).toLowerCase()}${r.text.slice(1)} ${r.n > 0 ? '+' : ''}${Math.round(r.n)}`)
              .join(', ')}.`,
          )
        : null,
      s.stop && s.stop.id !== 'room' && s.stop.show
        ? btn('Show me why', 'parch', { cls: 'sm', n: 'workers-why' }, () => {
            this.ui.closeMenu();
            show_problem(this.ui, s.stop.show, this.id);
          })
        : null,
      house ? bl(house, 'work-house') : null,
    );
  }
}
