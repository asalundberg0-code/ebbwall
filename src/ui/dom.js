import { icon, good_icon } from './icons.js';
export { good_icon };
// small makers for the screens
// a count of one takes a singular word, wherever the sentence was made
const ONE = { men: 'man', armies: 'army', days: 'day', places: 'place', soldiers: 'soldier', pieces: 'piece', minutes: 'minute', seconds: 'second', points: 'point', ships: 'ship', planes: 'plane', tiles: 'tile', years: 'year' };
export const one_of = (t) => (typeof t === 'string' ? t.replace(/(?<![\d.,])\b1 (men|armies|days|places|soldiers|pieces|minutes|seconds|points|ships|planes|tiles|years)\b/g, (m, w) => '1 ' + ONE[w]) : t);
export function h(tag, at = {}, ...kids) {
  const [t, ...c] = tag.split('.');
  const e = document.createElement(t || 'div');
  if (c.length) e.className = c.join(' ');
  for (const k in at) {
    const v = at[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === 'html') e.innerHTML = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : k === 'data-tip' ? one_of(v) : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(one_of(k));
  return e;
}
export const ic = (n, s = 24, cls = '') => h('span.ico' + (cls ? '.' + cls : ''), { html: icon(n, s) });
let click = () => {};
export const onClick = (f) => (click = f);
// kind: oak brass red parch. o: {ic, icSize, tip, cls, on, off, picked, key, style, hover}
export function btn(words, kind, o = {}, act) {
  const b = h(
    'button.k.' + kind + (o.cls ? '.' + o.cls : '') + (o.picked ? '.on' : ''),
    {
      type: 'button',
      'data-tip': o.tip,
      style: o.style,
      'aria-label': o.tip && !words ? o.tip : undefined,
      'data-n': o.n,
      'aria-pressed': o.picked === undefined ? undefined : String(!!o.picked),
    },
    o.ic ? ic(o.ic, o.icSize || 20) : null,
    o.html ? h('span.ico', { html: o.html }) : null,
    words ? h('span', {}, words) : null,
    o.key ? h('i.key', {}, o.key) : null,
  );
  b.disabled = !!o.off;
  b.tabIndex = -1;
  b.addEventListener('click', (e) => {
    b.blur();
    click();
    act?.(e);
  });
  if (o.hover) {
    b.addEventListener('pointerenter', () => o.hover(true));
    b.addEventListener('pointerleave', () => o.hover(false));
  }
  return b;
}
export const rule = () => h('div.rule');

// ---------------------------------------------------------------- nothing moves under the hand
// While the mouse is on a button, and for half a second after, no fill() that comes by itself (the clock, a timer) may move that button or give it another meaning.
// What was to be shown waits and comes when the mouse has gone. What the player does himself (a click, a key) is shown at once, and until he moves the mouse again so is all that follows from it.
const CALM = 500,
  late = new Map(); // element -> what it is to show
let over = null, // the button under the mouse
  was = null, // the one before, left at `left`
  left = 0,
  held = null, // where the mouse was at the last click or key
  mx = 0,
  my = 0;
const BY_HAND = new Set(['click', 'dblclick', 'contextmenu', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'keydown', 'keyup', 'input', 'change', 'wheel', 'drop']);
const by_hand = (e = globalThis.event) => !!e && (BY_HAND.has(e.type) || (e.type === 'pointermove' && e.buttons > 0));
if (globalThis.document && globalThis.addEventListener) {
  const move = (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (held && Math.hypot(mx - held.x, my - held.y) < 4) return;
      held = null;
      const b = e.target.closest?.('button') || null;
      if (b === over) return;
      if (over) [was, left] = [over, performance.now()];
      over = b;
    },
    act = (e) => {
      if (e.type === 'click' && e.detail) [mx, my] = [e.clientX, e.clientY];
      held = { x: mx, y: my };
      over = was = null;
    };
  for (const k of ['pointermove', 'pointerover']) addEventListener(k, move, true);
  for (const k of ['click', 'keydown']) addEventListener(k, act, true);
}
// the button that must stay as it is now, or null
export function resting() {
  const b = over || (performance.now() - left < CALM ? was : null);
  return b?.isConnected && b.getClientRects().length ? b : null;
}
// what a button means: its name and its words. Numbers in it may run on; a row of a list is known by its name alone.
const means = (b) => [b.dataset.n, b.classList.contains('arow') || b.textContent.replace(/\d[\d.,]*/g, '#')].join();
const scrolled = (e) => [e, ...e.querySelectorAll('*')].filter((x) => x.scrollTop > 0).map((x) => [x === e ? '' : x.className, x.scrollTop]);
const scroll_to = (e, L) => {
  for (const [c, y] of L) {
    const x = c === '' ? e : [...e.querySelectorAll('*')].find((q) => q.className === c);
    if (x) x.scrollTop = y;
  }
};
const later = () =>
  setTimeout(() => {
    if (resting()) return later();
    for (const [e, L] of late)
      if (e.isConnected) {
        const S = scrolled(e);
        e.replaceChildren(...L);
        scroll_to(e, S);
      }
    late.clear();
  }, 100);
export const fill = (e, ...kids) => {
  const L = kids.flat().filter(Boolean),
    b = e.isConnected && !by_hand() ? resting() : null;
  if (!b) {
    late.delete(e);
    e.replaceChildren(...L);
    return e;
  }
  const old = [...e.childNodes],
    S = scrolled(e),
    r = b.getBoundingClientRect(),
    m = means(b);
  e.replaceChildren(...L);
  scroll_to(e, S);
  const now = b.isConnected ? b : b.dataset.n && e.querySelector(`[data-n="${CSS.escape(b.dataset.n)}"]`),
    q = now && now.getBoundingClientRect();
  if (now && means(now) === m && Math.abs(q.left - r.left) < 1.5 && Math.abs(q.top - r.top) < 1.5) {
    late.delete(e);
    if (now !== b) {
      if (over === b) over = now;
      if (was === b) was = now;
    }
    return e;
  }
  e.replaceChildren(...old);
  scroll_to(e, S);
  if (!late.size) later();
  late.set(e, L);
  return e;
};
