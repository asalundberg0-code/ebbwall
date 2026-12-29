// The ending of the full game: the ship leaves (a click skips it), then the book of the house with the map growing through the ages. Also the sad one, when all is lost for good.
//   full_ending(ui, how)     how: 'won' | 'lost'. ui.ending() calls it
//   open_book(ui, how)       only the book. how 'now': the game goes on, so it has no last page yet
//   grow_film(c)             the map growing from the first picture to the last, for the card of the eighth crown (stop.js)
// What it tells comes from story(c) and snap_at(c, i) in sim/ship.js. No rules in here.
import { h, btn, fill } from '../dom.js';
import { crest } from '../icons.js';
import { KINGDOMS } from '../../sim/power/kingdoms.js';
import { story, snap_at } from '../../sim/ship.js';
import { YEARS } from '../../sim/eras.js';
import { seat_id } from '../../sim/seat.js';
import { AGE } from '../../sim/ages/all.js';
import { earthMap, realms, hash } from './map_sheet.js';
import { portrait } from './letter.js';
import { vista } from '../research_art.js';
import { FILM } from './stop.js';
import { LastShip } from '../../view/last_ship.js';

const TAU = Math.PI * 2,
  clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  ease = (k) => k * k * (3 - 2 * k),
  part = (t, a, b) => ease(clamp((t - a) / (b - a)));
const CSS = `
#ui.flying > *:not(.lastfly) { opacity:0 !important; pointer-events:none !important; }
.lastfly { position:absolute; inset:0; z-index:30; cursor:pointer; overflow:hidden; } .lastfly i { position:absolute; inset:0; background:#05060c; } .lastfly u { position:absolute; left:0; right:0; bottom:0; height:26%; background:linear-gradient(transparent,rgba(4,5,12,.5)); }
.lastfly p { position:absolute; left:50%; bottom:5%; transform:translateX(-50%); width:min(860px,86vw); margin:0; text-align:center; font-size:26px; line-height:1.35; color:#fff6df; text-shadow:0 2px 10px #000,0 0 3px #000; z-index:1; }
.lastfly small { z-index:1; position:absolute; right:24px; bottom:20px; font-size:15px; color:#fff6dfcc; text-shadow:0 1px 4px #000; }
.endbook { width:min(1220px,95vw); height:min(790px,93vh); box-sizing:border-box; } .endbook .ebtwo { flex:1; min-height:0; width:100%; display:grid; grid-template-rows:minmax(0,1fr); grid-template-columns:minmax(0,1fr) minmax(0,1.08fr); gap:26px; }
.endbook .ebside { display:flex; flex-direction:column; gap:10px; min-height:0; align-items:center; } .endbook .ebmap { flex:1; min-height:0; width:100%; display:grid; place-items:center; }
.endbook canvas.ebgrow { border-radius:6px; box-shadow:0 0 0 3px #6b4a26,0 4px 16px rgba(40,20,0,.4); }
.endbook .ebcap { font-size:17px; text-align:center; } .endbook .ebtxt { overflow-y:auto; min-height:0; font-size:17px; line-height:1.42; padding-right:10px; }
.endbook h1 { font-size:36px; line-height:1.1; margin:0; text-align:left; } .endbook h2 { font-size:19px; margin:14px 0 4px; } .endbook .ebtxt p { margin:0 0 8px; }
.endbook .ebtop { display:flex; gap:14px; align-items:center; margin-bottom:10px; } .endbook .ebtop .ebvis { width:128px; height:88px; flex:none; border-radius:5px; overflow:hidden; box-shadow:0 0 0 2px #6b4a26; } .endbook .ebtop .ebvis svg { width:100%; height:100%; display:block; }
.endbook .ebwho { display:flex; gap:12px; align-items:center; margin:4px 0 8px; } .endbook .ebking { display:flex; gap:12px; align-items:center; padding:5px 0; border-bottom:1px solid rgba(90,60,20,.25); }
.endbook .ebsums { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin:10px 0; } .endbook .ebsums div { text-align:center; font-size:14px; line-height:1.2; } .endbook .ebsums b { display:block; font-size:24px; }
.endbook .said i { display:block; } .endbook .ebdots { display:flex; gap:7px; } .endbook .ebdots b { width:11px; height:11px; border-radius:50%; background:currentColor; opacity:.3; } .endbook .ebdots b.on { background:#d8562f; opacity:1; }
.endbook .ebfoot { display:flex; gap:12px; align-items:center; justify-content:center; width:100%; flex-wrap:wrap; }
.endbook.sad canvas.ebgrow { filter:sepia(.55) brightness(.86); }`;
const css = () => document.getElementById('ending-css') || document.head.append(h('style', { id: 'ending-css', 'data-keep': true }, CSS));

// ---------------------------------------------------------------- the painted map at one moment
class Growing {
  constructor(c, px) {
    this.c = c;
    this.px = px;
    this.M = earthMap(c.land);
    this.base = null;
    this.kept = new Map();
  }
  // the land without owners, once. false = the painter is not ready yet
  ready(ms = 8) {
    if (this.base) return true;
    if (!this.M.done) this.M.work(ms);
    if (!this.M.done) return false;
    const N = this.c.land.N,
      s = this.px / N,
      cv = (this.base = document.createElement('canvas')),
      g = cv.getContext('2d');
    cv.width = cv.height = this.px;
    g.scale(s, s);
    this.M.base(g);
    this.M.water(g, 1 / s);
    return true;
  }
  sheet(i) {
    let cv = this.kept.get(i);
    if (cv) return cv;
    const { c, M } = this,
      N = c.land.N,
      s = this.px / N,
      who = snap_at(c, i),
      of = (p) => who.get(p.id) || '',
      cap = of({ id: 'home' }) === 'you' ? 'home' : seat_id(c), // you ruled from there as long as it was yours
      mine = KINGDOMS[c.me].look.hex[0];
    cv = document.createElement('canvas');
    cv.width = cv.height = this.px;
    const g = cv.getContext('2d');
    g.drawImage(this.base, 0, 0);
    g.scale(s, s);
    M.owned(c, of, true);
    realms(
      g,
      M,
      c,
      {
        of,
        wash: 0.42,
        col: (o) => (o === 'you' || o === 'oath' ? mine : o === 'rebels' ? '#5b4a3a' : KINGDOMS[o]?.look.hex[0]),
        mark: (o) => (o === 'you' ? 'you' : ''),
      },
      1 / s,
    );
    M.signs_in(g, s, [0, 0, N, N]);
    g.fillStyle = '#fff3c4';
    g.strokeStyle = '#3a2410';
    g.lineWidth = 1.2 / s;
    for (const p of c.places.values()) {
      if (of(p) !== 'you' || p.kind === 'site' || p.kind === 'village') continue;
      g.beginPath();
      g.arc(p.p.x + N / 2, p.p.y + N / 2, (p.id === cap ? 5.5 : 3) / s, 0, TAU);
      g.fill();
      g.stroke();
    }
    this.kept.set(i, cv);
    if (this.kept.size > 12) this.kept.delete(this.kept.keys().next().value);
    return cv;
  }
  drop() {
    this.kept.clear();
    this.base = null;
  }
}

// ---------------------------------------------------------------- the ship leaves
// of = 'you': the end of the story. of = a king: the night on which his ship was first
function fly(ui, then, of = 'you') {
  const g = ui.game,
    c = g.camp.c,
    root = ui.root,
    sad = of !== 'you',
    say = h('p', {}, ''),
    veil = h('i', {}),
    e = h('div.lastfly', { 'data-n': 'lastfly', role: 'status' }, h('u', {}), say, veil, h('small', {}, 'Click to go on')),
    crew = c.ship.crew || [],
    words = sad
      ? [
          [0.8, `That night a light stands over ${c.places.get(c.lords.get(of)?.seat)?.name || 'the hills'}.`],
          [5.2, `${KINGDOMS[of]?.name || 'Another king'} is first among the stars.`],
          [11.6, 'Nobody in your streets says a word.'],
        ]
      : [
          [0.6, 'Nobody in the crowd speaks.'],
          [2.6, crew[0]?.name ? `${crew[0].name} turns around once more, and goes in.` : 'The last one turns around once more, and goes in.'],
          [6.4, c.ship.first ? 'And then she flies.' : 'She is the second. She flies all the same.'],
          [12.8, 'One city by the water. It began with that.'],
          [17.4, c.ship.stay ? `"${c.ship.stay}"` : ''],
        ];
  let on = true,
    said = -1,
    ship = null,
    t0 = 0;
  const key = (x) => {
      if (['Shift', 'Meta', 'Control', 'Alt'].includes(x.key)) return;
      x.preventDefault();
      x.stopImmediatePropagation();
      end();
    },
    end = (dropped) => {
      if (!on) return;
      on = false;
      removeEventListener('keydown', key, true);
      ship?.clear();
      root.classList.remove('flying');
      e.remove();
      if (dropped !== true || sad) then(); // true: another save or the title, no book over it; the sad one only lets the game go on
    },
    draw = () => {
      if (!on) return;
      if (!e.isConnected || g.camp?.c !== c || g.state === 'title') return end(true);
      if (ship) {
        const t = ship.t,
          k = words.findLastIndex((x) => t >= x[0]);
        if (t >= ship.long) return end();
        if (k !== said && k >= 0) say.textContent = words[(said = k)][1];
        const next = words[k + 1]?.[0] ?? ship.long;
        say.style.opacity = k < 0 ? 0 : Math.min(part(t, words[k][0], words[k][0] + 0.7), 1 - part(t, next - 0.6, next - 0.05));
        veil.style.opacity = Math.max(1 - part(t, 0.05, 1), part(t, ship.long - 1.1, ship.long - 0.1));
      } else if (!t0 || (map && !map.ready(10)))
        t0 ||= 1; // the land is painted behind the dark
      else
        try {
          ship = new LastShip(g.stage, c, { of, map: map?.sheet(Math.max(0, c.ship.book.S.length - 1)) });
          ship.still = !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
          map?.drop();
          for (const [s, name, v] of sad
            ? [[1.6, 'far_guns', 0.5]]
            : [
                [3.4, 'gun_rocket', 1],
                [5.2, 'gun_rocket', 0.8],
              ])
            setTimeout(() => on && g.sound.play(name, v, 0.6), s * 1000);
        } catch (x) {
          console.error(x); // without the picture the story still has its end
          return end();
        }
      requestAnimationFrame(draw);
    },
    map = sad ? null : new Growing(c, 1400);
  addEventListener('keydown', key, true);
  e.addEventListener('click', end);
  root.classList.add('flying');
  root.append(e);
  requestAnimationFrame(draw);
  return end;
}
// The ship of a king was first: it is shown once, in the hour it happens. Games that are opened later do not show it again.
const left = new WeakMap(); // game -> who had gone when it was last looked at
export function left_watch(ui) {
  const c = ui.game.camp?.c,
    gone = c?.ship?.gone || '';
  if (!c) return;
  if (!left.has(c)) return void left.set(c, gone);
  if (left.get(c) === gone) return;
  if (gone && gone !== 'you' && c.lords.has(gone)) {
    if (ui.menu || ui.hud?.tab || ui.game.held || ui.game.camp.fight || ui.game.camp.making) return; // as soon as nothing else is going on
    css();
    ui.game.held = true;
    fly(ui, () => (ui.game.held = !!ui.menu || !!ui.folk?.tale?.open), gone);
  }
  left.set(c, gone);
}

// ---------------------------------------------------------------- the book
const face = (ui, who, size) => {
  try {
    return who ? portrait(ui, who, size) : null;
  } catch {
    return null; // a face that cannot be drawn any more leaves its place empty
  }
};
const sign_of = (id, size) => h('span', { html: crest(KINGDOMS[id].look, size) });
function age_page(ui, A) {
  const c = ui.game.camp.c,
    R = A.ruler,
    p = R && c.folk.get(R.id);
  return [
    h('div.ebtop', {}, h('div.ebvis', { html: vista(AGE[A.n - 1].id) }), h('div', {}, h('div', {}, `The year ${A.year}`), h('h1', {}, A.name))),
    R &&
      h(
        'div.ebwho',
        {},
        face(ui, p, 64),
        h(
          'div',
          {},
          h('b', {}, R.name + (R.word ? `, ${R.word}` : '')),
          R.end ? h('div', {}, R.end) : null,
          R.more.length ? h('div', {}, `After that: ${R.more.join(', ')}.`) : null,
        ),
      ),
    ...A.lines.map((x) => h('p', {}, x)),
    h('h2', {}, 'War and stone'),
    ...A.facts.map((x) => h('p', {}, x)),
    A.said.length ? h('h2', {}, 'What you were asked') : null,
    ...A.said.map((x) => h('p.said', {}, h('i', {}, x.q), `Your answer: ${x.a}`)),
    A.trophies.length ? h('h2', {}, 'On the square') : null,
    A.trophies.length ? h('p', {}, `${A.trophies.map((x) => x.name + (x.from ? ` (${x.from})` : '')).join(', ')}.`) : null,
  ];
}
const kings_page = (ui, S) => [
  h('h1', {}, 'The others'),
  ...S.kings.map((k) =>
    h(
      'div.ebking',
      {},
      face(ui, k.id, 58),
      sign_of(k.id, 26),
      h('div', {}, h('b', {}, k.name), ` of ${k.land}${k.hate ? ', who hated you most' : ''}`, h('div', {}, k.text + (k.when ? ` (${k.when})` : ''))),
    ),
  ),
];
const last_page = (S) => [
  h('h1', {}, S.last.title),
  h('div', { style: 'height:8px' }),
  ...S.last.lines.map((x) => h('p', {}, x)),
  h('div.ebsums', {}, ...S.sums.map(([n, w]) => h('div', {}, h('b', {}, n), w))),
  S.best ? h('p', {}, h('b', {}, 'Your finest day. '), S.best) : null,
];
export function open_book(ui, how) {
  css();
  const G = ui.game,
    c = G.camp.c,
    S = story(c),
    slot = G.session?.slot,
    pics = c.ship.book.S,
    map = new Growing(c, 720),
    pages = [...S.ages.map((A) => ({ A, make: () => age_page(ui, A) })), { make: () => kings_page(ui, S) }, ...(how === 'now' ? [] : [{ last: 1, make: () => last_page(S) }])];
  let at = 0,
    shown = 0,
    from = 0,
    t0 = 0,
    drawn = '',
    capped = -1,
    L = null; // the pictures of this page
  const cv = h('canvas.ebgrow', { width: 720, height: 720 }),
    g = cv.getContext('2d'),
    cap = h('div.ebcap', {}, ''),
    txt = h('div.ebtxt', { 'data-n': 'end-text' }),
    dots = h('div.ebdots'),
    foot = h('div.ebfoot'),
    boxed = h('div.ebmap', {}, cv);
  // pictures of the page: those of its age; the last pages run through the whole game
  const reel = () => (pages[at].A ? pages[at].A.pics : pages[at].last ? pics.map((_, i) => i) : pics.length ? [pics.length - 1] : []);
  const go = (n) => {
    at = clamp(n, 0, pages.length - 1);
    L = null;
    from = shown;
    t0 = 0;
    fill(txt, ...pages[at].make().filter(Boolean));
    txt.scrollTop = 0;
    fill(dots, ...pages.map((_, i) => h(i === at ? 'b.on' : 'b')));
    const last = at === pages.length - 1;
    fill(
      foot,
      at ? btn('Back', 'oak', { n: 'end-back' }, () => go(at - 1)) : null,
      dots,
      last ? null : btn('Turn the page', 'brass', { cls: 'big', n: 'end-next' }, () => go(at + 1)),
      last ? null : btn('To the last page', 'oak', { n: 'end-last' }, () => go(pages.length - 1)),
      last && how === 'now' ? btn('Close the book', 'brass', { cls: 'big', n: 'book-close' }, () => ui.closeMenu()) : null,
      last && how !== 'lost' && how !== 'now'
        ? btn('Go on ruling', 'brass', { cls: 'big', n: 'play-on' }, () => {
            if (c.ship?.closed && !c.ship.flew) G.camp.act({ do: 'ship', what: 'on' }); // the ages go on, and the ship may still fly
            else c.play_on = true;
            ui.closeMenu();
          })
        : null,
      last && how === 'lost'
        ? btn('Go back to my last save', 'brass', { cls: 'big', n: 'go-back' }, () => {
            ui.closeMenu();
            G.openGame(slot);
          })
        : null,
      last && how !== 'now'
        ? btn('To the title', 'oak', { cls: 'big', n: 'end-title' }, () => {
            ui.closeMenu();
            G.title();
          })
        : null,
    );
  };
  const step = (now) => {
    if (!cv.isConnected) return map.drop();
    const size = Math.floor(Math.min(boxed.clientWidth, boxed.clientHeight) - 8);
    if (size > 50 && cv.style.width !== size + 'px') cv.style.width = cv.style.height = size + 'px';
    if (map.ready(8) && pics.length) {
      t0 ||= now;
      L ||= reel();
      const each = Math.max(420, Math.min(1300, 9000 / L.length)),
        q = (now - t0) / each,
        i = L.length ? L[Math.min(L.length - 1, Math.floor(q))] : from,
        k = q >= L.length ? 1 : clamp((q % 1) * 2);
      if (i !== shown) {
        from = shown;
        shown = i;
      }
      const now_ = `${from} ${shown} ${k}`;
      if (now_ !== drawn) {
        drawn = now_;
        g.globalAlpha = 1;
        g.drawImage(map.sheet(from), 0, 0);
        g.globalAlpha = k;
        g.drawImage(map.sheet(shown), 0, 0);
        g.globalAlpha = 1;
      }
      if (shown !== capped) {
        capped = shown;
        const n = [...pics[shown][2]].filter((x) => x === 'y').length,
          v = [...pics[shown][2]].filter((x) => x === 'v').length;
        const y = `${AGE[pics[shown][1] - 1].name}, ${YEARS[pics[shown][1] - 1]}: ${n} ${n === 1 ? 'place' : 'places'} yours${v ? `, ${v} sworn to you` : ''}`;
        if (cap.textContent !== y) cap.textContent = y;
      }
    }
    requestAnimationFrame(step);
  };
  ui.sheet(
    '.endbook' + (how === 'lost' ? '.sad' : ''),
    (box) => {
      box.dataset.n = 'endbook';
      fill(
        box,
        h('div', { style: 'font-size:18px' }, `The book of the house${S.name ? ` of ${S.name}` : ''}`),
        h('div.ebtwo', {}, h('div.ebside', {}, boxed, cap), txt),
        foot,
      );
      go(0);
    },
    true,
  );
  requestAnimationFrame(step);
  return { go, pages: pages.length };
}
export function grow_film(c, px = 300, long = 7000) {
  css();
  const cv = h('canvas.ebgrow', { width: px * 2, height: px * 2, style: `width:${px}px;height:${px}px;align-self:center;border-radius:6px;box-shadow:0 0 0 3px #6b4a26`, 'data-n': 'grow-film' }),
    g = cv.getContext('2d'),
    map = new Growing(c, px * 2),
    n = c.ship?.book?.S.length || 0;
  let t0 = 0,
    drawn = '';
  const step = (now) => {
    if (!cv.isConnected) return map.drop();
    if (map.ready(8)) {
      t0 ||= now;
      const q = Math.min(n - 1, ((now - t0) / long) * (n - 1)),
        i = Math.floor(q),
        k = Math.round((q - i) * 8) / 8;
      if (drawn !== `${i} ${k}`) {
        drawn = `${i} ${k}`;
        g.globalAlpha = 1;
        g.drawImage(map.sheet(i), 0, 0);
        if (k) {
          g.globalAlpha = k;
          g.drawImage(map.sheet(i + 1), 0, 0);
        }
      }
      if (q >= n - 1) return map.drop();
    }
    requestAnimationFrame(step);
  };
  if (!n) return null;
  setTimeout(() => requestAnimationFrame(step)); // it stands on the card by then
  return cv;
}
Object.assign(FILM, { make: (c, px) => grow_film(c, px), book: (ui) => open_book(ui, 'now') });
export function full_ending(ui, how) {
  css();
  ui.closeMenu();
  const then = () => open_book(ui, how);
  if (how === 'won' && ui.game.camp.c.ship.flew) return fly(ui, then);
  then();
}
