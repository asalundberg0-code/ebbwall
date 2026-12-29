// The great works on the screen: one page with all six, the tool that sets one on the ground, and the card when one is finished. The rules are in src/sim/wonders.js.
import { h, btn, ic, fill } from './dom.js';
import { costEl } from './opt.js';
import { Small } from '../view/small.js';
import {
  WONDERS,
  KINDS,
  STEP,
  stage_of,
  whole_of,
  days_of,
  time_left,
  owner_of,
  firm,
  building,
  wonder_limits,
  piece_of,
  vassals,
  TRIBUTE,
} from '../sim/wonders.js';
import { TECH, has } from '../sim/research.js';
import { span, style as base } from './research.js';
import { ask2 } from './steward.js';
const CSS = `
.wgrid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); grid-template-rows:repeat(2,minmax(0,1fr)); gap:11px; align-self:stretch; flex:1; min-height:0; } .wcard { padding:10px 13px 11px !important; display:grid; grid-template-columns:47% 1fr; grid-template-rows:auto 1fr auto; gap:3px 12px; min-height:0; overflow:hidden; font-size:16px; line-height:1.2; }
.wcard h3 { font-size:21px; line-height:1.05; } .wcard .wpic { grid-row:1 / span 2; border-radius:5px; border:1.5px solid #6a4320; background:linear-gradient(#a9c3cb,#e6d6a8 62%,#9aa564 63%,#7f8f4c); overflow:hidden; position:relative; min-height:0; } .wcard .wpic canvas { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; } .wcard.shut .wpic canvas { filter:saturate(.45) opacity(.8); }
.wcard .wsay { display:flex; flex-direction:column; gap:5px; min-height:0; } .wcard .line { font-style:italic; color:var(--ink2); font-size:15px; } .wcard .wneed { font-size:15px; color:var(--ink2); } .wcard .wneed b.got { color:#33500c; } .wcard .wneed b.no { color:#7a1a10; } .wcard .wfoot { grid-column:1 / -1; display:flex; flex-direction:column; gap:6px; border-top:1px solid rgba(110,70,30,.3); padding-top:7px; } .wcard .wfoot .row { gap:7px; flex-wrap:wrap; align-items:center; } .wcard .bad { color:#7a1a10; } .wcard .ok { color:#33500c; font-weight:700; } .wcard.on { box-shadow:0 0 0 3px #2f7f95, 0 3px 12px rgba(30,14,2,.5); } .wcard.stands { box-shadow:0 0 0 3px #d9a63c, 0 3px 12px rgba(30,14,2,.5); } .wcard .row b.cost { font-weight:400; }
.donecard { width:520px !important; grid-template-columns:230px 1fr !important; } .donecard .wpic { height:190px; grid-row:1 / span 2; border-radius:5px; border:1.5px solid #6a4320; background:linear-gradient(#7d86a5,#eaa878 62%,#8a8f54 63%,#6f7a42); overflow:hidden; } .donecard .wpic canvas { width:100%; height:100%; object-fit:cover; display:block; }
@media (max-height:840px) { .wcard { font-size:15.5px; } .wcard .wsay { gap:4px; } }
`;
let styled = false;
const style = () => {
  base();
  if (!styled) {
    styled = true;
    document.head.append(h('style', {}, CSS));
  }
};
// one maker of small pictures for the whole game; the first picture costs, so they come one after the other
let maker = null,
  todo = [],
  busy = false;
const next = () => {
  busy = false;
  const f = todo.shift();
  if (!f) return;
  busy = true;
  f();
  setTimeout(next, 30);
};
export function picture(ui, kind, level, w, hh) {
  const e = h('div.wpic');
  todo.push(() => {
    if (!e.isConnected) return;
    maker ??= new Small(ui.game.stage);
    if (maker.stage !== ui.game.stage) maker = new Small(ui.game.stage);
    maker.look = ui.game.world.look;
    const c = maker.draw({ build: kind, level }, w, hh),
      v = document.createElement('canvas');
    v.width = c.width;
    v.height = c.height;
    v.getContext('2d').drawImage(c, 0, 0);
    e.append(v);
  });
  if (!busy) {
    busy = true;
    setTimeout(next, 40);
  }
  return e;
}

const mine = (c) => c._list().filter((p) => p.owner === 'you' && (p.kind === 'home' || p.kind === 'castle')),
  bill = (o) => costEl(o);
// what a finished one has done for you, in the numbers of the land
function given(c, W) {
  const pl = c.places.get(W.place);
  if (!firm(c, W)) return 'Badly damaged: it gives nothing until it is mended.';
  if (W.kind === 'harbour')
    return W.brought ? `The ships have brought ${Math.round(W.brought)} goods so far.` : 'The first ships come tomorrow morning.';
  if (W.kind === 'palace') {
    const n = vassals(c).length;
    return n
      ? `${n} ${n === 1 ? 'lord pays' : 'lords pay'} you ${n * TRIBUTE} gold a day.`
      : 'No lord is weaker than you yet, or they are all at war with you.';
  }
  if (W.kind === 'arena') return `The next games are held when the season changes, at ${pl.name}.`;
  return 'It stands, and people come to see it.';
}

export class WondersPage {
  constructor(ui, box) {
    style();
    this.ui = ui;
    this.box = box;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.sure = false;
    box.classList.add('rpage');
    this.draw();
  }
  give(cmd) {
    const r = this.k.act(cmd);
    this.ui.game.sound.play(r.ok ? 'page' : 'no', 0.5);
    if (r.ok) this.ui.game.stage.update_world();
    this.sure = false;
    this.draw();
    this.ui.hud?.study?.refresh(true);
  }
  draw() {
    const c = this.c,
      n = KINDS.filter((k) => c.wonders.some((W) => W.kind === k && W.done && owner_of(c, W) === 'you')).length;
    fill(
      this.box,
      h(
        'div.row.htop',
        {},
        h('h1', {}, 'Great works'),
        h(
          'div.grow',
          { style: 'font-size:17px;line-height:1.2' },
          'Each stands only once in the whole land, takes years, and changes how you rule. ',
          h('span.dim', {}, n ? `${n} of ${KINDS.length} are yours.` : 'One at a time, at your home or at a castle of yours.'),
        ),
        ask2(this.ui, 'wonders'),
        btn('What you learn', 'brass', { ic: 'book', icSize: 20, n: 'to-research' }, () => this.ui.openResearch()),
        btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'wonders-close' }, () => this.ui.closeMenu()),
      ),
      h('div.wgrid', {}, ...KINDS.map((k) => this.card(k))),
    );
  }
  card(kind) {
    const c = this.c,
      X = WONDERS[kind],
      W = c.wonders.find((w) => w.kind === kind),
      own = W && owner_of(c, W) === 'you',
      why = W ? '' : wonder_limits(c, this.k.home(), { do: 'house', kind }),
      S = this.k.home().store,
      whole = whole_of(c, kind),
      poor = Object.keys(X.cost).filter((g) => S[g] < X.cost[g]),
      needs = X.needs.map((k) => h('b' + (has(c, k) ? '.got' : '.no'), {}, TECH[k].name)),
      foot = [];
    if (W && W.done)
      foot.push(
        h(
          'div.row',
          {},
          h(
            'span.grow' + (own && firm(c, W) ? '.ok' : ''),
            {},
            own ? given(c, W) : `It stands at ${c.places.get(W.place).name} and belongs to ${c.who(owner_of(c, W))}.`,
          ),
          btn('Look at it', 'parch', { cls: 'sm', n: 'see-' + kind }, () => this.see(W)),
        ),
      );
    else if (W) {
      const t = time_left(c, W),
        paused = W.paused;
      foot.push(
        h(
          'div.row',
          {},
          h('b.grow', {}, `${STEP[stage_of(W.p)]}: ${Math.floor(W.p * 100)} of 100`),
          h('span' + (W.wait ? '.bad' : ''), {}, W.wait || (Number.isFinite(t) ? `${span(t)} left` : '')),
        ),
        h('div.prog' + (W.wait ? '.halt' : ''), {}, h('div', { style: `width:${W.p * 100}%` })),
      );
      if (own)
        foot.push(
          h(
            'div.row',
            {},
            h(
              'span.grow',
              { style: 'font-size:15px' },
              `Brought: ${['stone', 'wood', 'gold'].map((g) => `${Math.min(whole[g], Math.round(W.got[g]))} of ${whole[g]} ${g}`).join(', ')}`,
            ),
          ),
          h(
            'div.row',
            {},
            btn('Look at it', 'parch', { cls: 'sm', n: 'see-' + kind }, () => this.see(W)),
            btn(
              paused ? 'Go on' : 'Let them rest',
              'parch',
              { cls: 'sm', n: paused ? 'work-go' : 'work-rest', tip: paused ? '' : 'No goods and no workers go there until you say so' },
              () => this.give({ do: 'wonder', kind, what: paused ? 'go' : 'rest' }),
            ),
            btn(
              this.sure ? 'Yes, take it down' : 'Give it up',
              'parch',
              {
                cls: 'sm' + (this.sure ? '.red' : ''),
                n: this.sure ? 'work-stop-yes' : 'work-stop',
                tip: 'What stands is taken down. About half of its goods come back.',
              },
              () => {
                if (this.sure) return this.give({ do: 'wonder', kind, what: 'stop' });
                this.sure = true;
                this.draw();
              },
            ),
          ),
        );
    } else {
      foot.push(
        h(
          'div.row',
          { style: 'justify-content:space-between' },
          h('span', {}, 'In all: ', h('b.cost', {}, bill(whole))),
          h('span.dim', { style: 'color:var(--ink2)' }, `about ${Math.round(days_of(c, kind))} days`),
        ),
      );
      foot.push(
        h(
          'div.row',
          {},
          ...(why
            ? [
                h('span.bad.grow', { 'data-n': 'why-' + kind }, why),
                X.needs.some((k) => !has(c, k))
                  ? btn('Learn it', 'parch', { cls: 'sm', n: 'learn-' + kind }, () => {
                      this.k.act({ do: 'research', id: X.needs.find((k) => !has(c, k)) });
                      this.ui.openResearch();
                    })
                  : null,
              ]
            : [
                h(
                  'span.grow' + (poor.length ? '.bad' : ''),
                  {},
                  poor.length ? `Not enough ${poor.join(' and ')} to begin. ` : 'To begin: ',
                  bill(X.cost),
                ),
                ...mine(c)
                  .slice(0, 3)
                  .map((p, i) =>
                    btn(
                      i ? p.name : mine(c).length > 1 ? 'At home' : 'Choose the ground',
                      'brass',
                      { cls: 'sm', off: !!poor.length, n: `ground-${kind}-${i}`, tip: `Choose the ground at ${p.name}` },
                      () => this.ground(kind, p),
                    ),
                  ),
              ]),
        ),
      );
    }
    return h(
      'div.sheet.wcard' + (W?.done ? (own ? '.stands' : '.shut') : W ? '.on' : why ? '.shut' : ''),
      { 'data-n': 'work-' + kind },
      picture(this.ui, kind, W && !W.done ? stage_of(W.p) : 9, ...(innerHeight > 1000 ? [380, 480] : [360, 500])),
      h('h3', {}, X.name),
      h(
        'div.wsay',
        {},
        h('div', {}, X.gives),
        h('div.line', {}, X.line),
        W ? null : h('div.wneed', {}, 'Needs ', ...needs.flatMap((e, i) => (i ? [' and ', e] : [e]))),
      ),
      h('div.wfoot', {}, ...foot),
    );
  }
  see(W) {
    this.ui.closeMenu();
    const q = piece_of(this.c, W);
    if (q) this.k.fly(q.p, Math.max(34, q.w * 1.5 + q.h));
  }
  ground(kind, p) {
    this.ui.closeMenu();
    this.ui.hud.greatAt(kind, p);
  }
}
// ----- the tool: like any house, but with its own tray, and a ring on ground that is good -----
export function greatAt(hud, kind, pl) {
  hud.opt.great = { kind, place: pl.id };
  hud.k.fly(pl.p, 74);
  hud.choose('great');
  const p = hud.c.spot(pl, kind, { inner: pl.kind === 'home' ? 14 : 10, outer: 72 });
  if (!p)
    return hud.ui.say(
      kind === 'harbour'
        ? `There is no room by the water near ${pl.name}. Try another place, or dig with Moat, under Ground.`
        : `There is no free ground big enough near ${pl.name}. Clear some first.`,
      true,
    );
  hud.k.fly({ x: (p.x * 1.3 + pl.p.x * 0.7) / 2, y: (p.y * 1.3 + pl.p.y * 0.7) / 2 }, Math.max(66, Math.hypot(p.x - pl.p.x, p.y - pl.p.y) * 1.6));
  hud.spot(p);
}
export function fillGreat(hud) {
  const X = WONDERS[hud.opt.great.kind];
  hud.say = h('div.info');
  fill(
    hud.tray,
    h('h3', { style: 'color:var(--gold)' }, X.name),
    h('div.info', {}, X.gives),
    h('div.row', { style: 'gap:8px' }, h('span', { style: 'white-space:nowrap' }, 'To begin'), costEl(X.cost)),
    hud.say,
    h(
      'div.row',
      {},
      btn('Another one', 'oak', { cls: 'sm', n: 'great-other' }, () => {
        hud.choose('');
        hud.ui.openWonders();
      }),
      btn('Not now', 'oak', { cls: 'sm', n: 'great-no' }, () => hud.choose('')),
    ),
  );
  hud.info(`It needs ${X.w} by ${X.d} tiles. Click the ground to mark it out. R turns it.`);
}
// ----- finished -----
export function doneCard(ui, kind, shut) {
  style();
  const c = ui.game.camp.c,
    W = c.wonders.find((w) => w.kind === kind),
    X = WONDERS[kind];
  return h(
    'div.sheet.madecard.donecard',
    { 'data-n': 'done-work' },
    picture(ui, kind, 9, 420, 350),
    h('h3', {}, `The ${X.name} is finished`),
    h('div.say1', {}, 'The whole kingdom feasts. ', X.gives),
    h(
      'div.row',
      {},
      h('span.it.grow', { style: 'font-size:15px' }, X.line),
      btn('Look at it', 'brass', { cls: 'sm', n: 'done-see' }, () => {
        shut();
        const q = W && piece_of(c, W);
        if (q) ui.game.camp.fly(q.p, Math.max(34, q.w * 1.5 + q.h));
      }),
      btn('Good', 'parch', { cls: 'sm', n: 'done-close' }, shut),
    ),
  );
}
