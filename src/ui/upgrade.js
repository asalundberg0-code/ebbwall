// Upgrades on the screen: the right half of a building's sheet, the builders' list on the left, the small sign while they work, and the Levels tab of the Stats.
// Every number and rule comes from src/sim/upgrade.js. This file only draws them and gives the orders.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { costEl, cost, poor } from './opt.js';
import { ME } from '../app/campaign_game.js';
import { UPGRADES, SLOW, kind_of, is_fort, upgrade_info, upgrade_queue, level_counts, compare, builders } from '../sim/upgrade.js';
import { ask2 } from './steward.js';

const CSS = `
.piece:has(.upg) { width:780px; } .upgrid { display:grid; grid-template-columns:362px 1fr; gap:0 26px; align-items:start; } .upgrid > .col { min-width:0; gap:9px; } .upg { padding-left:22px; border-left:1px solid rgba(110,70,30,.38); font-size:16px; line-height:1.24; } .piece:has(.upg) .say { min-height:38px; }
.lvl { display:inline-flex; gap:6px; align-items:center; } .lvl i { width:14px; height:14px; transform:rotate(45deg); border:1.5px solid #6b4a26; background:rgba(90,54,20,.16); border-radius:2px; } .lvl i.on { background:linear-gradient(135deg,#f6d98f,#c98f33); border-color:#5d3b12; box-shadow:0 0 0 1px rgba(255,238,190,.5) inset; } .lvl i.next { background:repeating-linear-gradient(90deg,#e4bd6c 0 3px,transparent 3px 6px); }
.upg h3 { font-size:19px; line-height:1.15; } .cmp { display:grid; grid-template-columns:1fr auto auto auto; gap:2px 8px; align-items:baseline; } .cmp .lab { width:auto !important; color:var(--ink2); padding:0; } .cmp b,.cmp .now { text-align:right; font-variant-numeric:tabular-nums; } .cmp .to { color:#8a5a10; } .cmp b { color:#33500c; font-size:17px; } .cmp b.same { color:inherit; font-weight:400; font-size:16px; }
.upg .here { font-size:15px; line-height:1.24; } .upg .here b { color:#33500c; } .upg .here b.bad { color:#7a1a10; } .upg .no { color:#7a1a10; font-size:15.5px; line-height:1.24; } .upg .bill { gap:7px; align-items:baseline; } .upg .bill .it { font-size:15px; }
.paths { display:grid; grid-template-columns:1fr 1fr; gap:10px; } .path { display:flex; flex-direction:column; gap:6px; padding:9px 11px 11px; border:1px solid #a27a45; border-radius:6px; background:rgba(255,244,214,.36); min-width:0; } .path h4 { margin:0; font:700 17px/1.15 Palatino,serif; } .path .line { font-size:15px; line-height:1.2; font-style:italic; color:var(--ink2); min-height:54px; } .path .cmp { grid-template-columns:1fr; gap:4px; font-size:15px; } .path .cmp > div { display:flex; flex-wrap:wrap; gap:0 7px; align-items:baseline; } .path .cmp .lab { flex:1 0 100%; font-size:14px; line-height:1.1; } .path .here { flex:1; } .path .k { padding-left:6px; padding-right:6px; }
.prog { height:13px; border:1px solid #6b4a26; border-radius:3px; background:#c6ab7c; overflow:hidden; } .prog > div { height:100%; background:linear-gradient(#e0ac4a,#b07722); } .prog.halt > div { background:#8a7a60; }
.allof { display:flex; flex-direction:column; gap:6px; padding-top:9px; border-top:1px solid rgba(110,70,30,.33); font-size:15px; line-height:1.24; }
.panel:has(.works):not([hidden]) { width:452px; gap:8px; top:104px; } .works { display:flex; flex-direction:column; gap:0; margin-bottom:4px; border-bottom:1px solid rgba(90,54,20,.5); box-shadow:inset 0 -9px 8px -9px rgba(70,35,8,.55); max-height:calc((100vh - 372px)*.53); overflow-y:auto; overscroll-behavior:contain; } .works .job1 { display:grid; grid-template-columns:20px 26px 1fr auto; gap:1px 8px; align-items:center; padding:6px 0 7px; border-bottom:1px solid rgba(110,70,30,.28); font-size:16px; } .works .job1 .it { font-size:14.5px; line-height:1.15; } .works .job1 .prog { grid-column:3; height:9px; margin-top:3px; } .works .btns { display:flex; gap:4px; grid-row:1 / span 3; grid-column:4; } .works .no { color:#7a1a10; }
.kinds { max-height:calc((100vh - 372px)*.47); overflow-y:auto; overscroll-behavior:contain; display:grid; grid-template-columns:1fr 1fr; gap:0 18px; } .kind1 { all:unset; box-sizing:border-box; display:grid; grid-template-columns:23px 1fr auto; gap:0 7px; align-items:center; padding:3px 4px 4px; cursor:pointer; border-bottom:1px solid rgba(110,70,30,.2); font:15px/1.15 Palatino,serif; color:var(--ink); } .kind1:hover { background:rgba(255,244,214,.6); } .kind1 .tri { display:flex; gap:7px; font-variant-numeric:tabular-nums; } .kind1 .tri span { min-width:12px; text-align:right; } .kind1 .nil { opacity:.42; }
.workchip { position:absolute; left:16px; top:112px; display:flex; align-items:center; gap:9px; padding:6px 13px 7px 10px; font:15px/1.15 Palatino,serif; color:var(--cream); border-width:2px; cursor:pointer; text-align:left; animation:in .3s; max-width:300px; } .workchip[hidden] { display:none; } .workchip .prog { height:6px; margin-top:4px; background:rgba(255,230,170,.18); border-color:#8d673a; } .workchip b { color:var(--gold); } .workchip small { font-size:14px; opacity:.92; } .workchip.done { animation:upglow 1.5s ease-in-out 3; border-color:#ffe49a; } @keyframes upglow { 50% { box-shadow:0 0 0 3px rgba(255,214,120,.5),0 0 26px 7px rgba(255,205,90,.6); } }
.lvtab td .lvl { vertical-align:middle; }
@media (max-height:840px) { .panel:has(.job) { padding-top:9px; padding-bottom:11px; gap:6px; } .upgrid > .col { gap:7px; } .upg { font-size:15.5px; } .path .line { min-height:36px; } }
`;
let styled = false;
const style = () => {
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
export const long = (s) =>
  s < 100 ? `${Math.max(1, Math.round(s))} ${Math.round(s) === 1 ? 'second' : 'seconds'}` : `${Math.round(s / 6) / 10} minutes`;
const t1 = (n) => Math.round(n * 10) / 10,
  D = (o) => o.detail || o,
  BEST = 3;
const PIC = { wall: 'wall', tower: 'tower', gate: 'gate', hall: 'keep' },
  pic = (k, s) => ic(PIC[k] || k, s);
export const pips = (level, next) =>
  h(
    'span.lvl',
    { 'data-tip': `Level ${level} of ${BEST}` },
    ...Array.from({ length: BEST }, (_, i) => h('i' + (i < level ? '.on' : next && i === level ? '.next' : ''))),
  );

// What it would do to the whole place, in a few words. Only what the rows above do not say already.
const GOODS = ['food', 'wood', 'stone', 'iron', 'gold'];
function here(ch, kind) {
  const L = [],
    put = (n, t, good = n > 0) => {
      if (t1(n)) L.push([`${n > 0 ? '+' : ''}${t1(n)} ${t}`, good]);
    };
  for (const g of GOODS) put(ch[g] || 0, `${g} a day`);
  if (kind !== 'house') put(ch.room || 0, 'people housed');
  put(Math.round(ch.mood || 0), 'mood');
  if (t1(ch.spoils || 0)) L.push([`${t1(Math.abs(ch.spoils))} ${ch.spoils < 0 ? 'less' : 'more'} food spoils a day`, ch.spoils < 0]);
  const S = Object.entries(ch)
    .filter(([k, n]) => /Seconds$/.test(k) && n < 0)
    .sort((a, b) => a[1] - b[1])[0];
  if (S && Math.round(-S[1])) L.push([`soldiers ready up to ${long(-S[1])} sooner`, true]);
  return L.slice(0, 4);
}
function hereEl(o, q, name) {
  const L = here(D(o).change || {}, kind_of(q)),
    r = UPGRADES[kind_of(q)];
  if (L.length) return h('div.here', {}, `For ${name}: `, ...L.flatMap(([t, g], i) => [i ? ', ' : '', h('b' + (g ? '' : '.bad'), {}, t)]), '.');
  return r[2].gain.rate && D(o).items ? h('div.here.it', {}, 'Today it would bring no more: it lacks hands or goods to work with.') : null;
}
const rows = (R, small) =>
  small
    ? h(
        'div.cmp',
        {},
        ...R.filter((r) => !r.same).map((r) =>
          h('div', {}, h('span.lab', {}, r.name), h('span.now', {}, r.now), h('span.to', {}, '\u203a'), h('b', {}, r.next)),
        ),
      )
    : h(
        'div.cmp',
        {},
        ...R.flatMap((r) => [
          h('span.lab', {}, r.name),
          h('span.now', {}, r.now),
          h('span.to', {}, '\u203a'),
          h('b' + (r.same ? '.same' : ''), {}, r.next),
        ]),
      );
const slower = (q) =>
  is_fort(q)
    ? `While they build it is ${Math.round((1 - SLOW.fort) * 100)}% weaker.`
    : `While they build it gives ${Math.round(SLOW.work * 100)}% of its work.`;

export class Upgrades {
  constructor(hud) {
    style();
    this.hud = hud;
    this.k = hud.k;
    this.c = hud.c;
    this.chip = h('button.workchip.board', {
      type: 'button',
      hidden: true,
      'data-n': 'works',
      'data-tip': 'What the builders do, and what waits (I)',
      onclick: () => this.open(this.at),
    });
    this.chip.tabIndex = -1;
    this.memo = null;
    this.glow = 0;
  }
  // walls, towers and gates have long sheets: their colours move under the level
  split(q, L) {
    return is_fort(q) ? L.filter((e) => e.querySelector?.('.k.sw')) : [];
  }
  // ----- orders -----
  give(cmd, sound = 'hammer1') {
    const u = this.hud;
    u.busyHover = false;
    this.memo = null;
    u.panelKey = '';
    const r = this.k.act(cmd);
    if (r.ok) {
      this.k.g.sound.play(sound, 0.6);
      this.k.g.stage.update_world();
      this.k.lastPlace = cmd.place || this.c.land.pieces.get(cmd.id)?.place || this.k.lastPlace;
    }
    u.refresh();
    return r;
  }
  info(q) {
    const n = performance.now(),
      P = this.c.places.get(q.place),
      key = [q.id, q.level, q.hp | 0, this.c.land.rev, (P.upgrades || []).length].join();
    if (!q.job && this.memo?.key === key && n - this.memo.t < 1500) return this.memo.v;
    const v = upgrade_info(this.c, q.id);
    this.memo = { key, t: n, v };
    return v;
  }
  hover(b) {
    b.addEventListener('pointerenter', () => (this.hud.busyHover = true));
    b.addEventListener('pointerleave', () => (this.hud.busyHover = false));
    return b;
  }
  b(...a) {
    return this.hover(btn(...a));
  }

  ask() {
    const b = ask2(this.hud.ui, 'upgrades');
    b.className = 'ask3';
    b.dataset.n = 'up-guide';
    b.dataset.tip = 'How improving works';
    return b;
  }
  // The sheet is wide. When it would hide the very building it speaks of, the land moves a little to the side.
  clear(q) {
    const k = this.k.g.stage.cam,
      t = k.to,
      W = this.hud.piece.offsetWidth;
    if (!t || k.move || k.eye || k.man || innerWidth < W + 300) return;
    const yaw = t.yaw,
      rx = Math.cos(yaw),
      ry = -Math.sin(yaw),
      dx = q.p.x - t.x,
      dy = q.p.y - t.y,
      near = Math.max(5, t.dist - (dx * Math.sin(yaw) + dy * Math.cos(yaw)) * 0.8),
      px = innerHeight / (2 * near * Math.tan((k.camera.fov * Math.PI) / 360)),
      s = innerWidth / 2 + (dx * rx + dy * ry) * px,
      right = innerWidth - 340;
    let x = s + 76;
    if (x + W > right) x = s - 76 - W;
    x = Math.max(14, Math.min(x, right - W));
    if (s < x - 30 || s > x + W + 40) return;
    const by = ((x + W + innerWidth) / 2 - s) / px;
    t.x -= rx * by;
    t.y -= ry * by;
  }

  // ----- the right half of the sheet -----
  sheet(q) {
    const e = this.half(q);
    if (e) poor(e, this.c.places.get(q.place).store);
    return e;
  }
  half(q) {
    if (!UPGRADES[kind_of(q)] || q.dead) return null;
    const i = this.info(q),
      P = this.c.places.get(q.place);
    if (P?.owner !== ME) return null;
    const path = UPGRADES[i.kind].paths?.[q.path]?.name;
    const top = h(
        'div.row',
        { style: 'gap:9px' },
        h('h3.grow', {}, `Level ${q.level}${path ? `, ${path}` : ''}`),
        pips(q.level, !!q.job),
        this.ask(),
      ),
      box = (...L) => h('div.col.upg', { 'data-kind': i.kind }, top, ...L.filter(Boolean));
    if (q.job) return box(...this.working(q, i));
    if (q.level >= BEST)
      return box(h('div', {}, 'As good as it gets. The builders take their hats off when they pass.'), this.table(q), this.others(q, i));
    const two = i.options.length > 1,
      o = i.options[0],
      d = D(o),
      time = d.time || 0,
      wait = d.wait || 0;
    const when = d.items
      ? time
        ? wait
          ? `${long(time)} of work. The builders are busy for ${long(wait)} more.`
          : `${long(time)} of work. The builders are free.`
        : 'The family does it at once.'
      : '';
    const bill = d.items
        ? h(
            'div',
            {},
            two ? null : h('div.row.bill', {}, h('span.lab', { style: 'width:auto' }, 'Costs'), h('b', {}, costEl(o.cost))),
            h('div.it', { style: 'font-size:15px;margin-top:2px' }, when),
          )
        : null,
      why = o.ok ? null : h('div.no', { 'data-n': 'up-why' }, o.why);
    if (two)
      return box(
        h('div', {}, 'Choose how to finish it. It stays that way.'),
        h('div.paths', {}, ...i.options.map((x) => this.card(q, x, P))),
        bill,
        why,
        time ? h('div.it', { style: 'font-size:15px' }, slower(q)) : null,
        this.all(q, i),
      );
    return box(
      rows(compare(q, o.order.path)),
      hereEl(o, q, P.name),
      bill,
      this.b(`Improve to level ${q.level + 1}`, 'brass', { ic: 'hammer', icSize: 19, off: !o.ok, n: 'up-go' }, () => this.give(o.order)),
      why,
      time ? h('div.it', { style: 'font-size:15px' }, slower(q)) : null,
      this.all(q, i),
    );
  }
  // one of the two ways to finish
  card(q, o, P) {
    const d = D(o),
      path = UPGRADES[kind_of(q)].paths[o.order.path];
    return h(
      'div.path',
      { 'data-path': o.order.path },
      h('h4', {}, path.name),
      h('div.line', {}, path.line),
      rows(compare(q, o.order.path), true),
      hereEl(o, q, P.name) || h('div.here'),
      h('b', { style: 'font-size:15px' }, costEl(o.cost)),
      this.b('Choose', 'brass', { off: !o.ok, n: 'up-path-' + o.order.path, tip: o.ok ? `${cost(o.cost)}, ${long(d.time)}` : o.why }, () =>
        this.give(o.order),
      ),
    );
  }
  // what a finished one gives now
  table(q) {
    const R = compare(q),
      L = R.filter((r) => r.key !== 'hp');
    return h('div.cmp', { style: 'grid-template-columns:1fr auto' }, ...L.flatMap((r) => [h('span.lab', {}, r.name), h('b', {}, r.now)]));
  }
  others(q, i) {
    const n = this.c.land.of_place(q.place).filter((x) => kind_of(x) === i.kind && x.level < BEST && !x.dead).length;
    return n
      ? h(
          'div.allof',
          {},
          h('span', {}, `${n} more of this kind ${n === 1 ? 'is' : 'are'} not at the last level yet.`),
          this.b('Show me one', 'parch', { cls: 'sm', n: 'up-other' }, () =>
            this.show(
              this.c.land
                .of_place(q.place)
                .filter((x) => kind_of(x) === i.kind && x.level < BEST && !x.dead)
                .sort((a, b) => a.level - b.level)[0].id,
            ),
          ),
        )
      : null;
  }
  // all that stand at the same level
  all(q, i) {
    const A = i.all || [],
      a = A[0],
      d = a && D(a);
    if (!d?.items || d.of < 2) return null;
    const n = d.items.length,
      of = d.of,
      some = n < of,
      t = d.time;
    const line =
      a.ok && some
        ? [`All ${of} at level ${q.level} cost `, costEl(d.whole), `. You can pay for ${n} now: `, costEl(a.cost), t ? `, ${long(t)}.` : '.']
        : [`All ${of} at level ${q.level}: `, costEl(d.whole), a.ok && t ? `, ${long(t)}, one after another.` : '.'];
    const word = a.ok && some ? (n === 1 ? 'Improve one' : `Improve ${n} of ${of}`) : `Improve all ${of}`;
    return h(
      'div.allof',
      { 'data-n': 'up-all-words' },
      h('div', {}, ...line),
      h(
        'div.row',
        { style: 'gap:10px' },
        ...A.map((x) => {
          const p = x.order.path,
            name = p && UPGRADES[i.kind].paths[p].name;
          return this.b(
            p ? `${a.ok && some ? n : 'All ' + of}: ${name}` : word,
            'parch',
            { cls: 'sm.grow', off: !x.ok, tip: x.ok ? (p ? `${word}: ${name}` : undefined) : x.why, n: 'up-all' + (p ? '-' + p : '') },
            () => this.give(x.order),
          );
        }),
      ),
    );
  }
  // the builders have it
  working(q, i) {
    const next = UPGRADES[i.kind].paths?.[i.nextPath],
      sound = q.sound(),
      P = this.c.places.get(q.place),
      C = i.cancel,
      n = (P.upgrades || []).length,
      back = D(C).refund || {};
    const where = !sound
      ? i.why
      : P.siege
        ? 'Work waits for peace.'
        : i.active
          ? `Ready in ${long(i.time)}.`
          : `Number ${i.position} in line. They come in about ${long(i.wait)} and need ${long(i.time)}.`;
    return [
      h(
        'div',
        {},
        h('b', {}, i.active && sound ? 'The builders are here' : i.done > 0.004 ? 'The work is put aside' : 'It waits for the builders'),
        `, for level ${q.level + 1}${next ? `, ${next.name}` : ''}.`,
      ),
      h('div.prog' + (i.active && sound ? '' : '.halt'), { 'data-n': 'up-bar' }, h('div', { style: `width:${(i.done * 100).toFixed(1)}%` })),
      h('div' + (sound ? '' : '.no'), {}, where),
      rows(compare(q, i.nextPath || undefined)),
      i.active ? h('div.it', { style: 'font-size:15px' }, `${slower(q)} ${n_many(builders(P), 'person is', 'people are')} away from their work to build.`) : null,
      h(
        'div.row.wrap',
        { style: 'gap:8px' },
        i.position > 1
          ? this.b('Do this first', 'parch', { cls: 'sm', ic: 'hammer', icSize: 16, n: 'up-first' }, () =>
              this.give({ do: 'move_upgrade', id: q.id, to: 'first' }),
            )
          : null,
        this.b('Stop the work', 'red', { cls: 'sm', off: !C.ok, n: 'up-stop' }, () => this.give(C.order, 'undo')),
        this.b(n > 1 ? `All ${n} works` : 'The builders', 'parch', { cls: 'sm', n: 'up-list' }, () => this.open(q.place)),
      ),
      h('div.it', { style: 'font-size:15px' }, C.ok ? `If you stop, ${given(back)}.` : C.why),
    ];
  }

  // ----- the builders' list -----
  open(id = this.k.here().id, flip) {
    const u = this.hud,
      w = 'work:' + id;
    if (!this.c.places.has(id)) return;
    if (flip && u.left === w) return u.closeLeft();
    if (u.tab) u.choose('');
    if (!u.looks.hidden) u.toggleLooks();
    u.closePiece();
    this.k.army = 0;
    u.left = w;
    u.panelKey = '';
    u.fillPanel();
  }
  panel(id) {
    const u = this.hud,
      P = this.c.places.get(id);
    if (!P || P.owner !== ME) return u.closeLeft();
    const Q = upgrade_queue(this.c, P),
      key = JSON.stringify([Q.map((x) => [x.id, x.active, x.sound, x.peace, Math.round(x.done * 50), Math.round(x.ready)]), level_counts(this.c, P)]);
    if (key === u.panelKey) return;
    u.panelKey = key;
    const was = u.panel.querySelector('.works')?.scrollTop || 0,
      was2 = u.panel.querySelector('.kinds')?.scrollTop || 0;
    u.panel.hidden = false;
    const T = Q.filter((x) => x.sound).reduce((a, x) => a + x.time, 0),
      K = level_counts(this.c, P).sort((a, b) => a.best - b.best || a.name.localeCompare(b.name)),
      up = (x, to, turn, tip, off) => {
        const b = this.b('', 'parch', { ic: 'right', icSize: 12, cls: 'sq.sm', off, tip, n: `q-${to}-${x.id}` }, () =>
          this.give({ do: 'move_upgrade', id: x.id, to }, 'click'),
        );
        b.querySelector('.ico').style.transform = `rotate(${turn}deg)`;
        return b;
      };
    fill(
      u.panel,
      u.head(
        `The builders of ${P.name}`,
        Q.length ? `${Q.length} ${Q.length === 1 ? 'work' : 'works'}, ${long(T)} in all. One at a time.` : 'They sit in the sun and wait for you.',
        () => u.closeLeft(),
      ),
      rule(),
      h(
        'div.works',
        {},
        ...(Q.length
          ? Q.map((x, i) =>
              h(
                'div.job1',
                { 'data-id': x.id },
                h('b', {}, x.n),
                pic(x.kind, 24),
                h('span.num', { 'data-n': 'q-go-' + x.id, 'data-tip': 'Show it', onclick: () => this.show(x.id) }, `${x.name}, to level ${x.level}`),
                h(
                  'span.btns',
                  {},
                  Q.length > 2 && i
                    ? this.b('First', 'parch', { cls: 'sm', tip: 'Do this first', n: 'q-first-' + x.id }, () =>
                        this.give({ do: 'move_upgrade', id: x.id, to: 'first' }, 'click'),
                      )
                    : null,
                  up(x, 'up', -90, 'One place forward', !i),
                  up(x, 'down', 90, 'One place back', i === Q.length - 1),
                  this.b('', 'parch', { ic: 'cross', icSize: 12, cls: 'sq.sm', tip: this.backWords(x.id), n: 'q-stop-' + x.id }, () =>
                    this.give({ do: 'cancel_upgrade', id: x.id }, 'undo'),
                  ),
                ),
                h(
                  'span.it' + (x.sound ? '' : '.no'),
                  { style: 'grid-column:3' },
                  [
                    x.path,
                    !x.sound
                      ? 'damaged, mend it first'
                      : !x.peace
                        ? 'waits for peace'
                        : x.active
                          ? `ready in ${long(x.ready)}`
                          : x.done > 0.004
                            ? `put aside, ready in ${long(x.ready)}`
                            : `ready in ${long(x.ready)}`,
                  ]
                    .filter(Boolean)
                    .join(': '),
                ),
                x.done > 0.004 || x.active
                  ? h('div.prog' + (x.active ? '' : '.halt'), {}, h('div', { style: `width:${(x.done * 100).toFixed(1)}%` }))
                  : null,
              ),
            )
          : [h('div', { style: 'padding:3px 0 6px' }, 'Choose a building below, or click one on the land, to improve it.')]),
      ),
      h(
        'div.row',
        { style: 'align-items:baseline' },
        h('b.grow', {}, 'What stands at which level'),
        h('span.it', { style: 'font-size:14.5px' }, 'first, second, last'),
      ),
      h(
        'div.kinds',
        {},
        ...K.map((o) =>
          h(
            'button.kind1',
            {
              type: 'button',
              tabindex: -1,
              'data-n': 'k-' + o.kind,
              'data-tip': o.best < BEST ? 'Show me one to improve' : 'All at the last level',
              onclick: () => this.show(o.first),
            },
            pic(o.kind, 20),
            h('span', {}, o.name),
            h('span.tri', {}, ...o.levels.map((n) => h('span' + (n ? '' : '.nil'), {}, n))),
          ),
        ),
      ),
    );
    u.panel.querySelector('.works').scrollTop = was;
    u.panel.querySelector('.kinds').scrollTop = was2;
  }
  backWords(id) {
    const a = this.k.ask({ do: 'cancel_upgrade', id });
    return a.ok ? `Stop it: ${given(D(a).refund || {})}` : a.why;
  }
  // fly to a building and open its sheet; the hall too, which else opens its place
  show(id) {
    const q = this.c.land.pieces.get(id);
    if (!q) return;
    this.hud.busyHover = false;
    this.k.fly(q.p, 40);
    this.hud.sheetOf(id);
  }

  // ----- the small sign on the land -----
  frame() {
    const n = performance.now(),
      u = this.hud,
      M = this.k.mine().filter((p) => p.upgrades?.length),
      P = M.find((p) => p.id === this.k.here().id) || M[0];
    if (this.glow && n > this.glow) {
      this.glow = 0;
      this.key = '';
    }
    const room = !u.left && !u.tab && !u.id && u.looks.hidden && !this.k.fight && !this.k.armyNow();
    if (!room || (!P && !this.glow)) {
      this.chip.hidden = true;
      return;
    }
    this.chip.hidden = false;
    if (this.glow) return;
    this.at = P.id;
    const L = upgrade_queue(this.c, P),
      x = L.find((x) => x.active) || L[0],
      more = L.length - 1,
      key = [x.id, Math.round(x.time), L.length, x.sound, x.peace].join();
    if (key === this.key) return;
    this.key = key;
    this.chip.classList.remove('done');
    fill(
      this.chip,
      pic(x.kind, 25),
      h(
        'span',
        {},
        h('span', {}, h('b', {}, x.name), ` to level ${x.level}`),
        h('br'),
        h(
          'small',
          {},
          !x.sound
            ? 'damaged, mend it first'
            : !x.peace
              ? 'waits for peace'
              : long(x.time) + (more ? `, ${more} more wait${more === 1 ? 's' : ''}` : ''),
        ),
        h('div.prog', {}, h('div', { style: `width:${(x.done * 100).toFixed(1)}%` })),
      ),
    );
  }
  // the good moment: the sign shines for some seconds. The news line and the sound come from the news.
  done(n) {
    this.glow = performance.now() + 4600;
    this.memo = null;
    this.chip.classList.remove('done');
    void this.chip.offsetWidth;
    this.chip.classList.add('done');
    fill(
      this.chip,
      ic('hammer', 25),
      h('span', {}, h('b', {}, n.text.split('. ')[0].replace(/\.$/, '')), h('br'), h('small', {}, n.text.split('. ').slice(1).join('. '))),
    );
  }
  // the button in the panel of a place
  row(P) {
    const Q = upgrade_queue(this.c, P),
      x = Q.find((x) => x.active) || Q[0];
    return btn(
      x ? `Builders: ${x.name.toLowerCase()}${Q.length > 1 ? `, ${Q.length - 1} more` : ''}` : 'Builders',
      'parch',
      { cls: 'sm', ic: 'hammer', icSize: 16, n: 'p-builders', tip: 'What they build, what waits, and what could be better (I)' },
      () => this.open(P.id),
    );
  }
}
const given = (b) => {
  const L = Object.entries(b)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${k}`);
  return L.length ? `${L.join(' and ')} come back` : 'nothing comes back';
};

// ----- the Levels tab of the Stats -----
export function levelsTab(page) {
  style();
  const mine = page.k.mine(),
    c = page.c,
    M = new Map(),
    at = mine.find((p) => p.id === page.at),
    P = at ? [at] : mine,
    O = ['', ...mine.map((p) => p.id)],
    i = O.indexOf(page.at),
    step = (d) => () => {
      page.at = O[(i + d + O.length) % O.length];
      page.draw();
    };
  for (const p of P)
    for (const o of level_counts(c, p)) {
      const m = M.get(o.kind) || M.set(o.kind, { ...o, levels: [0, 0, 0], paths: {}, work: 0, best: 9, place: '' }).get(o.kind);
      o.levels.forEach((n, j) => (m.levels[j] += n));
      m.work += o.work;
      for (const k in o.paths) m.paths[k] = (m.paths[k] || 0) + o.paths[k];
      if (o.best < m.best) {
        m.best = o.best;
        m.first = o.first;
      }
    }
  const L = [...M.values()].sort((a, b) => a.name.localeCompare(b.name)),
    all = L.reduce((a, o) => a + o.levels[0] + o.levels[1] + o.levels[2], 0),
    up = L.reduce((a, o) => a + o.levels[1] + 2 * o.levels[2], 0),
    work = L.reduce((a, o) => a + o.work, 0),
    go = (id) => () => {
      page.ui.closeMenu();
      page.ui.hud.upg.show(id);
    },
    half = Math.ceil(L.length / 2),
    ends = L.flatMap((o) => Object.entries(o.paths).map(([t, n]) => `${t} (${o.name.toLowerCase()}) ${n}`));
  const tab = (R) =>
    h(
      'table.lvtab',
      {},
      h('tr', {}, ...['Kind', 'First', 'Second', 'Last', 'In work'].map((t) => h('th', {}, t))),
      ...R.map((o) =>
        h(
          'tr',
          {},
          h(
            'td',
            {},
            h(
              'span.row',
              {},
              pic(o.kind, 21),
              h(
                'span.num',
                {
                  'data-n': 'stats-level-' + o.kind,
                  'data-tip': Object.keys(o.paths).length
                    ? Object.entries(o.paths)
                        .map(([k, n]) => `${k}: ${n}`)
                        .join('\n')
                    : 'Show me one',
                  onclick: go(o.first),
                },
                o.name,
              ),
            ),
          ),
          ...o.levels.map((n) => h('td', {}, n ? h('b', {}, n) : h('span.dim', {}, '0'))),
          h('td', {}, o.work || ''),
        ),
      ),
    );
  return [
    h(
      'div.row',
      {},
      h('h3.grow', {}, at ? at.name : mine.length > 1 ? `All ${n_many(mine.length, 'place')} together` : (mine[0]?.name ?? '')),
      ...(mine.length > 1
        ? [
            btn('', 'parch', { ic: 'left', icSize: 14, cls: 'sq', tip: 'The place before', n: 'stats-before' }, step(-1)),
            btn('', 'parch', { ic: 'right', icSize: 14, cls: 'sq', tip: 'The next place', n: 'stats-next' }, step(1)),
          ]
        : []),
    ),
    h(
      'div.scroll',
      {},
      h(
        'div',
        { style: 'display:grid;grid-template-columns:1fr 1fr;gap:0 36px;align-items:start' },
        tab(L.slice(0, half)),
        L.length > 1 ? tab(L.slice(half)) : null,
      ),
    ),
    ends.length ? h('div', { 'data-n': 'stats-ends' }, h('b', {}, 'How the best were finished: '), ends.join(', '), '.') : null,
    h(
      'div.it',
      {},
      `${all} buildings and pieces of wall, ${up} ${up === 1 ? 'level' : 'levels'} built onto them, ${work} in progress. Click a name to go to the one that needs it most.`,
    ),
  ];
}
