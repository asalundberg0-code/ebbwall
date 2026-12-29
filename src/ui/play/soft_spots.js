// While a building is in the hand: a few places near the middle of the picture where it would fit glow softly. Only a look at the land, a little of it each frame.
import { h } from '../dom.js';
const FAR = 36, // tiles around the middle, the nearest first
  STEP = 3,
  APART = 5.5,
  MOST = 7,
  SLICE = 2, // ms of one frame
  CSS = `.softspot { position:absolute; left:0; top:0; width:44px; height:24px; margin:-12px 0 0 -22px; border-radius:50%; pointer-events:none !important; opacity:.8; background:radial-gradient(closest-side,rgba(214,245,160,.5),rgba(200,235,140,.2) 70%,transparent); box-shadow:0 0 0 1.5px rgba(226,250,184,.55); }`;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let on = false;
export class SoftSpots {
  constructor(ui) {
    this.ui = ui;
    this.L = [];
    this.key = '';
    if (!on) {
      on = true;
      document.head.append(h('style', {}, CSS));
    }
  }
  clear() {
    for (const s of this.L) s.e.remove();
    this.L = [];
    this.key = '';
    this.todo = null;
  }
  // q = the order as it would be given now, or null
  frame(q) {
    if (!q) return void (this.key && this.clear());
    const g = this.ui.game,
      f = g.stage.cam.focus,
      key = [q.do, q.kind, q.angle, g.world.rev, Math.round(f.x / 6), Math.round(f.y / 6)].join();
    if (key !== this.key) {
      this.clear();
      this.key = key;
      this.todo = [];
      for (let x = -FAR; x <= FAR; x += STEP)
        for (let y = -FAR; y <= FAR; y += STEP) if (Math.hypot(x, y) <= FAR) this.todo.push({ x: Math.round(f.x) + x, y: Math.round(f.y) + y });
      this.todo.sort((a, b) => dist(b, f) - dist(a, f)); // the nearest last: taken from the end
    }
    const end = performance.now() + SLICE;
    while (this.todo.length && this.L.length < MOST && performance.now() < end) {
      const p = this.todo.pop();
      if (this.L.some((s) => dist(s.p, p) < APART) || !g.preview({ ...q, p }).ok) continue;
      const e = h('div.softspot');
      this.ui.root.prepend(e); // on the land, under the panels
      this.L.push({ p, e });
    }
    for (const s of this.L) {
      const a = g.stage.screen_of(s.p, 0.1);
      s.e.style.visibility = a && !a.behind ? '' : 'hidden';
      if (a) s.e.style.transform = `translate(${a.x | 0}px,${a.y | 0}px)`;
    }
  }
}
