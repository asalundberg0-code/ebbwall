// A letter: whose it is, its words, its answers with what each does, and what came of it. Long ones and stories open as a sheet, only on a click (docs/full/play.md 6.3).
//   open_letter(ui, id)            the sheet of one question; short ones unfold in the strip instead (feed.js)
//   portrait(ui, who, size)        a king by his id with his colours, or anybody else pics.js knows
//   option(ui, q, o, act)          one answer as a button: words, price, what it does; greyed with the reason
import { h, btn, ic, fill, good_icon } from '../dom.js';
import { cannot, silent } from '../../sim/decide.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { rel } from '../../sim/power/relations.js';
import { king_mood, is_face } from '../../sim/face.js';
import { king_pic, person_of, painted } from '../faces.js';
import { speaker } from '../../audio/hear.js';

const CSS = `
#ui.play .right.land { top:64px; right:16px; width:320px; gap:8px; }
.nowbox { display:flex; flex-direction:column; gap:5px; width:320px; } .nowbox[hidden], .right.land .aside { display:none; }
.nowitem { position:relative; background:linear-gradient(90deg,rgba(120,72,26,.3),transparent 14px),var(--parch) 0 0/420px 420px; color:var(--ink); --shade:rgba(58,32,10,.55); --hole:#f0dcb2; border-radius:7px; box-shadow:0 0 0 1px rgba(74,41,12,.8),0 4px 11px rgba(12,5,0,.45); overflow:hidden; } .nowitem.new { animation:nowin .35s cubic-bezier(.2,.9,.3,1.1); } @keyframes nowin { from { transform:translateX(12px); opacity:0; } }
.nowitem.glow, .k.none.feedline.glow { animation:nowin .35s,feedglow 1.2s ease-in-out .35s 5; } @keyframes feedglow { 50% { box-shadow:0 0 0 3px #ffe49a,0 0 20px 5px rgba(255,208,100,.7); } }
.k.none.nowline { width:100%; min-height:44px; padding:4px 8px 6px 6px; gap:9px; text-align:left; white-space:normal; font:600 15px/1.16 Palatino,serif; } .nowline .grow { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; } .nowline:hover { background:rgba(255,248,226,.55); } .nowline .ngo { flex:none; margin:0; } .nowitem.open .ngo { transform:rotate(90deg); }
.nowface { flex:none; width:36px; height:36px; display:grid; place-items:center; } .nowface .fpic, .nowface .kpic { border-radius:3px; box-shadow:0 0 0 1px rgba(60,32,8,.8); } .nowsign { width:34px; height:34px; border-radius:50%; display:grid; place-items:center; color:#fff1d2; --hole:#6b1c12; background:radial-gradient(circle at 38% 28%,#c8503a,#8f2518 70%); box-shadow:inset 0 0 0 2px rgba(80,10,4,.45),0 1px 3px rgba(40,16,2,.6); }
.kpic { position:relative; display:block; flex:none; overflow:hidden; } .kpic canvas { position:absolute; left:0; top:0; width:100% !important; height:100% !important; }
.nowtime { position:absolute; left:0; bottom:0; height:3px; background:#a63324; opacity:.75; }
.nowmore { padding:3px 12px 13px; display:flex; flex-direction:column; gap:8px; } .nowtext { font:400 16px/1.27 Palatino,serif; } .nowwhy { font:400 15px/1.25 Palatino,serif; color:var(--ink2); } .nowwhy::before { content:""; display:inline-block; width:6px; height:6px; margin:0 8px 2px 1px; transform:rotate(45deg); background:#a9803f; }
.nowopts { display:flex; flex-direction:column; gap:6px; align-self:stretch; } .k.opt { justify-content:flex-start; width:100%; box-sizing:border-box; min-height:40px; padding:6px 11px 7px; gap:10px; white-space:normal; text-align:left; font-size:16px; } .opt small { display:block; margin-top:2px; font:400 14.5px/1.18 Palatino,serif; } .opt:disabled { filter:none; background:rgba(120,80,36,.14); box-shadow:none; border-color:rgba(120,80,36,.45); color:rgba(47,32,19,.8); } .opt small.off { color:#7a1a10; }
.optcost { flex:none; display:flex; gap:7px; font:700 15px/1 Palatino,serif; } .optcost > span { display:inline-flex; align-items:center; gap:3px; } .k.opt .optcost.poor { color:#8a1f12; }
.nowfoot { display:flex; align-items:center; gap:10px; justify-content:space-between; font:italic 14.5px/1.2 Palatino,serif; color:var(--ink2); } .nowfoot .k { flex:none; }
.nowrest { align-self:flex-end; padding:2px 9px 3px; border-radius:6px; font:600 14px/1.1 Palatino,serif; color:#fff0cf; background:rgba(30,16,6,.72); }

.feedline .nact { flex:none; align-self:center; padding:2px 7px 3px; border-radius:4px; font:600 14px/1.1 Palatino,serif; white-space:nowrap; background:rgba(255,236,200,.16); } .feedbox { display:flex; flex-direction:column; gap:5px; align-items:stretch; width:320px; } .k.none.feedline { width:100%; min-height:32px; padding:6px 11px 7px 13px; gap:9px; border-radius:6px; text-align:left; white-space:normal; font:400 15px/1.2 Palatino,serif; color:#fff2d6; text-shadow:0 1px 1px rgba(0,0,0,.6); background:linear-gradient(90deg,rgba(26,13,4,.9),rgba(38,20,7,.8)); box-shadow:inset 3px 0 0 #b98a43,0 2px 6px rgba(10,4,0,.35); animation:nowin .3s; } .feedline:hover { background:linear-gradient(90deg,rgba(58,32,11,.96),rgba(58,32,11,.88)); }
.k.none.feedline.good { box-shadow:inset 3px 0 0 #94b956,0 2px 6px rgba(10,4,0,.35); } .k.none.feedline.bad { box-shadow:inset 4px 0 0 #ff8a68,0 2px 8px rgba(10,4,0,.45); background:linear-gradient(90deg,rgba(116,26,14,.95),rgba(88,24,12,.88)); font-weight:600; } .k.none.feedline.bad:hover { background:linear-gradient(90deg,rgba(146,38,22,.98),rgba(110,32,18,.95)); } .feedline.out { opacity:0; transition:opacity .4s; } .feedline .ngo { color:#f0cd85; margin:0; font-size:20px; flex:none; }
.nowbox:has(.open) + .feedbox { display:none; } .nowmore { max-height:calc(100vh - 336px); overflow-y:auto; } @media (max-height:790px) { .nowbox:has(.open) > :not(.open) { display:none; } }
#ui.play.photo :is(.nowbox,.feedbox), #ui.play.war .nowbox, #ui.play.war .feedline:not(.bad) { display:none; }

.veil .board.stopcard { width:min(600px,calc(100vw - 60px)); box-sizing:border-box; padding:24px 28px 26px; gap:16px !important; align-items:stretch !important; animation:rise .3s cubic-bezier(.2,.8,.3,1); } .stophead { display:flex; gap:20px; align-items:center; } .stophead h1 { text-align:left; font-size:31px; line-height:1.08; margin:0 0 7px; text-wrap:balance; } .stopcard .stoptext { text-align:left; max-width:none; font-size:18px; line-height:1.32; text-wrap:pretty; } .stopalso { margin-top:8px; padding-top:8px; border-top:1px solid rgba(240,205,133,.35); font-size:16px; line-height:1.28; }
.stopcut { height:128px; overflow:hidden; border-radius:5px; background:#eadbb4; box-shadow:0 0 0 2px #d9ab57,0 4px 12px rgba(10,4,0,.5); } .stopcut svg { display:block; width:100%; height:100%; } .stopcut.big { height:200px; } @media (max-height:700px) { .stopcut { height:88px; } .stopcut.big { height:130px; } }
.stopsign { flex:none; width:104px; height:104px; border-radius:50%; display:grid; place-items:center; color:#fff1d2; --hole:#5a150c; background:radial-gradient(circle at 38% 28%,#c2482f,#7d1e12 70%); box-shadow:0 0 0 3px #f0cd85,0 0 0 5px #6b4518,0 5px 14px rgba(10,4,0,.6); } .st-age .stopsign, .st-yield .stopsign { --hole:#17363d; background:radial-gradient(circle at 38% 28%,#3f8b9a,#1f535e 70%); } .stophead .kpic, .stophead .fpic { box-shadow:0 0 0 2.5px #d9ab57,0 5px 14px rgba(10,4,0,.6); }
.stopfacts { display:flex; flex-direction:column; gap:5px; padding:9px 14px 10px; border-radius:6px; background:rgba(12,5,0,.32); font-size:17px; line-height:1.25; } .stopfacts > div::before { content:""; display:inline-block; width:7px; height:7px; margin:0 10px 2px 0; transform:rotate(45deg); background:#d9ab57; } .stopfacts .bad { color:#ffc3ae; } .stopfacts .bad::before { background:#ff8a68; }
.stopacts { display:flex; flex-wrap:wrap; gap:10px; } .stopacts .k { flex:1 1 150px; min-height:54px; white-space:normal; font-size:18px; line-height:1.1; padding:8px 12px 9px; } .stopacts small { display:block; margin-top:3px; font:400 14.5px/1.15 Palatino,serif; }

.veil .board.letterbox { background:none; border:0; box-shadow:none; padding:0; } .letterbox::before, .letterbox::after { display:none !important; } .letterbox .letter { margin:0; } .letter .kpic, .letter .fpic { box-shadow:0 0 0 2px #d9ab57,0 0 0 3.5px #4a2a0c,0 4px 9px rgba(50,24,4,.5); } .letter .words h2 { font:400 25px/1.1 Luminari,Palatino,serif; color:#3b1d08; margin:0 0 6px; }
`;
let on = false;
export function dress_feed() {
  if (on || typeof document === 'undefined') return;
  on = true;
  document.head.append(h('style', {}, CSS));
}

// ---------------------------------------------------------------- faces
export function portrait(ui, who, size) {
  const c = ui.game.camp.c,
    l = typeof who === 'string' && KINGDOMS[who] ? c.lords.get(who) : null;
  if (!l) return ui.folk.pics.pic(who, { size });
  const f = l.leader?.face,
    R = rel(c, who, 'you'),
    p = person_of(who, {
      era: c.age_of(who),
      name: l.name,
      sex: l.leader?.sex,
      mood: king_mood({ like: R?.feel || 0, fear: 0, won: false }),
      face: is_face(f) ? f : undefined,
    }),
    O = { size, px: 2 },
    e = h('span.kpic', { style: `width:${size}px;height:${size}px` }),
    put = () => e.replaceChildren(king_pic(p, KINGDOMS[who].look, O));
  put(); // a shape in the dark until the painter is done
  if (!painted(p, O)) {
    let n = 0;
    const look = () => {
      if (painted(p, O)) put();
      else if (++n < 100 && (n < 5 || e.isConnected)) setTimeout(look, 80);
    };
    setTimeout(look, 40);
  }
  return e;
}
const SIGNS = { prop: 'men', op: 'swords', op_trouble: 'swords', small: 'house', tale: 'book' };
// the small picture of a line in the strip: the king, the person, or a seal with a sign
export function small_face(ui, q, x) {
  const who = q && (q.lord || q.who || q.faces?.find((f) => f.face) || q.heroes?.[0]);
  if (who && (typeof who !== 'string' || ui.folk.pics.who(who)))
    return h('span.nowface', {}, portrait(ui, (typeof who === 'object' && ui.game.camp.c.folk.get(who.id)) || who, 36));
  const name = SIGNS[q?.tale ? 'tale' : x.kind] || 'bell';
  return h('span.nowface', {}, h('span.nowsign', {}, ic(name, 21)));
}

// ---------------------------------------------------------------- answers
const GOODS = ['food', 'wood', 'stone', 'iron', 'gold'],
  dot = (t) => (/[.!?]"?$/.test(t) ? t : t + '.');
export function price(cost, poor) {
  const L = Object.entries(cost || {}).filter(([, n]) => n >= 0.5);
  return L.length
    ? h('span.optcost' + (poor ? '.poor' : ''), {}, ...L.map(([g, n]) => h('span', {}, ic(good_icon(g), 16), Math.ceil(n))))
    : null;
}
export function option(ui, q, o, act) {
  const c = ui.game.camp.c,
    r = c.preview({ do: 'answer', ask: q.id, pick: o.id }),
    // a price that stands in the words already is not said again
    takes = o.cost || (o.cmd && c.preview({ ...o.cmd, hand: 'answer' }).cost) || {}, // an answer that gives an order costs what the order costs
    men = o.cmd?.do === 'raise' && o.cmd.n > 0 ? `${o.cmd.n} of your workers become soldiers` : '',
    said = Object.entries(takes).every(([g, n]) => new RegExp(`\\b${Math.round(n)} ${g}\\b`).test(o.help || '')),
    cost = said ? null : price(takes, !r.ok);
  return choice(
    o.text,
    o.odds && o.help?.startsWith(o.odds) ? o.help : [o.odds, o.help, men].filter(Boolean).join('. '),
    r.ok ? '' : cannot(c, q, o) || r.why,
    cost,
    'answer-' + o.id,
    act,
    0,
    o.who && portrait(ui, o.who, 46),
  );
}
export function choice(text, help, off, cost, n, act, gold, face) {
  const b = btn('', gold ? 'brass' : 'parch', { cls: 'opt', off: !!off, n }, act),
    say = off || help;
  b.append(face || '', h('span.grow', {}, h('span', {}, text), say ? h('small' + (off ? '.off' : ''), {}, dot(say)) : null), cost || '');
  return b;
}

// what else stands under the answers of a letter: kind -> (ui) => element or null
export const more_answers = new Map();
// ---------------------------------------------------------------- the sheet
export const is_long = (q) => !!q.tale || q.text.length > 230 || q.options.length > 3;
export function open_letter(ui, id) {
  dress_feed();
  const k = ui.game.camp,
    c = k.c,
    q = c.asks.find((x) => x.id === id);
  if (!q) return;
  const S = innerHeight < 840 ? 118 : 140,
    who = q.lord || q.who,
    F = who ? [who] : [...(q.faces || []).filter((f) => f.face).map((f) => c.folk.get(f.id) || f), ...(q.heroes || [])].slice(0, 2),
    faces = () => (F.length ? h('div.faces', {}, ...F.map((f) => portrait(ui, f, F.length > 1 ? S - 20 : S))) : null),
    name = c.lords.get(q.lord)?.name || '';
  ui.sheet('.letterbox', (box) => {
    const pick = (o) => {
      const said = ui.hud.feed.answer(q, o, true);
      if (said === null) return; // refused, and told why
      if (!said) return ui.closeMenu();
      fill(
        sheet,
        h(
          'div.ask1',
          {},
          faces(),
          h('div.words', {}, h('div.it', { style: 'font-size:17px;margin-bottom:8px' }, dot(o.text)), h('div.said', {}, said)),
        ),
        h(
          'div.nowfoot',
          {},
          h('span'),
          btn('Go on', 'brass', { cls: 'big', n: 'letter-on' }, () => ui.closeMenu()),
        ),
      );
    };
    const sheet = h(
      'div.sheet.letter',
      { 'data-n': 'letter' },
      h('div.ask1', {}, faces(), h('div.words', {}, name ? h('h2', {}, name) : null, q.text)),
      h('div.nowopts', {}, ...q.options.map((o) => option(ui, q, o, () => pick(o))), more_answers.get(q.kind)?.(ui)),
      h(
        'div.nowfoot',
        {},
        h('span', {}, silence(q)),
        btn('Later', 'parch', { tip: 'Esc', n: 'letter-later' }, () => ui.closeMenu()),
      ),
    );
    box.append(sheet);
  });
  ui.game.sound.play('page', 0.6);
  if (q.lord) ui.game.sound.talk?.(q.lord, { ...speaker(c, q.lord), mood: king_mood({ like: rel(c, q.lord, 'you')?.feel || 0 }) });
}
export const silence = (q, how) => how ?? `If you say nothing: ${dot(silent(q).text)}`;
