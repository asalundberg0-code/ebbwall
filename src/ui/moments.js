// Turning points as short scenes in the real city: the eye goes there, two bars and a few words, and a click or a key gives everything back. Six seconds at the most; can be switched off.
import { h } from './dom.js';
import { age, alive, kin_word, JOBS } from '../sim/people.js';
import { when_was } from '../sim/family.js';

// the first thing people say about somebody new in the chair
const SAID = {
  kind: '\u201cAsked after my knee,\u201d says the baker, to everybody.',
  brave: '\u201cWalked in without the guards,\u201d they say at the well.',
  careful: '\u201cCounted the steps on the way up,\u201d says the mason, and approves.',
  clever: '\u201cHad read the accounts already,\u201d says the steward, a little pale.',
  patient: '\u201cListened to my whole story,\u201d says a man nobody has ever listened to.',
  merry: '\u201cLaughed at the oath,\u201d says the priest. \u201cIn the right place.\u201d',
  proud: '\u201cDid not look down once,\u201d says the cobbler, who had hoped for a word on the shoes.',
  hot: '\u201cSwore at the crown when it slipped,\u201d says a child, delighted.',
  hard: '\u201cNo speech,\u201d says the smith. \u201cGood. Or not good.\u201d',
  gloomy: '\u201cSaid it looked like rain,\u201d they say. It does.',
  greedy: '\u201cAsked what the crown weighs,\u201d says the goldsmith.',
  generous: '\u201cPaid for the candles,\u201d says the chandler, who has framed the coin.',
  faithful: '\u201cKept hold of my hand,\u201d says the oldest woman in the street.',
  strong: '\u201cCarried the chair in alone,\u201d they say at the well.',
  sickly: '\u201cSat down early,\u201d they say, and count on their fingers.',
};
export const FIRST = (c, a) =>
  !a
    ? ''
    : age(c, a) < 18
      ? `\u201cThe crown goes around twice,\u201d says the hatter. ${a.name} is ${age(c, a)}.`
      : a.traits.map((t) => SAID[t]).find(Boolean) || '\u201cWe shall see,\u201d says the whole street.';
const LONG = 6.2,
  RIDE = 11, // the first train takes longer: it leaves, and the eye goes with it
  cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export class Scenes {
  constructor(ui) {
    this.ui = ui;
    this.Q = [];
    this.on = null;
    this.seen = new Set();
    this.shown = [];
  }
  get k() {
    return this.ui.game.camp;
  }
  busy() {
    return !!this.on;
  }
  key(r) {
    return r.kind + r.t0 + r.who[0];
  }
  // everything that is already going on when a save is opened has been seen
  start() {
    this.stop(true);
    this.Q = [];
    this.seen.clear();
    for (const r of this.k.c.house?.rites || []) this.seen.add(this.key(r));
    const T = this.k.c.play?.train;
    if (T && this.k.c.t > T.t + 5) this.seen.add('train' + T.t); // saved in the second it left: it is still shown
  }
  allowed() {
    return this.ui.game.settings.scenes !== false && !this.off;
  }
  words(r) {
    const c = this.k.c,
      H = c.house,
      n = (id) => c.folk.get(id)?.name || 'somebody',
      a = c.folk.get(r.who[0]),
      look = r.who.slice(0, 3);
    if (r.kind === 'train') {
      const w = c.ways.find((x) => x.id === r.way),
        at = (id) => c.places.get(id)?.name || '';
      return { t: 'The first train', s: `It leaves ${at(w?.a)} for ${at(w?.b)}, late, loud and full of people. The cows look up. An army rides it eight times as fast as it walks over open ground.`, w: [] };
    }
    if (r.kind === 'funeral') {
      const s = H.statues?.find((s) => s.id === r.who[0]);
      return {
        t: r.ruler ? `${n(r.who[0])} ${s?.word || ''}`.trim() : `Farewell, ${n(r.who[0])}`,
        s: r.ruler
          ? `Dead at ${age(c, a)}. The city stands still, and the bell does not stop.`
          : `${cap((a.kin ? kin_word(c, a) : '') || (a.job ? `your ${JOBS[a.job].word}` : 'one of yours'))}, dead at ${age(c, a)}. People come to the doors.`,
        w: look.slice(0, 1),
      };
    }
    if (r.kind === 'wedding') return { t: `${n(r.who[0])} and ${n(r.who[1])}`, s: 'Married before the whole city.', w: look };
    if (r.kind === 'birth')
      return {
        t: `${n(r.who[0])} is born`,
        s: r.ruler || r.who.includes(H.ruler) ? `${a?.sex === 'f' ? 'A girl' : 'A boy'} for the house of ${H.name}.` : 'One more for the family.',
        w: look.slice(1),
      };
    if (r.kind === 'age')
      return {
        t: `${n(r.who[0])} is grown`,
        s: `Eighteen years old, ${a?.traits.length ? a.traits.join(' and ') : 'and ready'}. Now there is a grown ${a?.sex === 'f' ? 'daughter' : 'son'} to give a post, a wedding or the house.`,
        w: look,
      };
    if (r.kind === 'crown') {
      const s = H.statues?.find((s) => s.id === r.who[1]);
      return { t: `${n(r.who[0])} of ${H.name}`, s: `${FIRST(c, a)} ${s ? `${s.name} stays with us in stone.` : ''}`.trim(), w: look.slice(0, 1) };
    }
    if (r.kind === 'feast')
      return {
        t: 'The tables are laid',
        s: 'Come and eat. How it goes, you hear when the plates are empty.',
        w: [H.ruler, ...(H.table?.guests || [])].slice(0, 4),
      };
    if (r.kind === 'greet')
      return {
        t: `${n(H.ruler)} of ${H.name}`,
        s: r.old ? 'So that is who it was, all this time.' : `Your people have come to see you. It is the ${when_was(c, c.day)}.`,
        w: [H.ruler],
      };
    return { t: '', s: '', w: look };
  }
  at_of(r) {
    const st = this.ui.game.stage;
    return r.kind === 'train' ? st.ways?.ride_of(r.way) : st.rites?.scene_of(r);
  }
  add(r) {
    const k = this.key(r);
    if (this.seen.has(k)) return;
    this.seen.add(k);
    if (r.kind === 'crown' && this.k.c.t - (this.k.c.you?.tech?.at ?? -999) < 90) return; // the scene of the new age has just shown who sits in the chair
    if (this.allowed()) this.Q.push(r);
  }
  // may it begin now? Never in a fight, over a menu or while something is being built
  free() {
    const u = this.ui,
      g = u.game,
      k = this.k;
    return (
      g.state === 'land' &&
      !u.menu &&
      !u.big &&
      !g.paused &&
      !k.warNow() &&
      !k.skip &&
      !u.hands.busy() &&
      !u.hands.tool &&
      !u.folk.tale.open &&
      !u.root.classList.contains('photo')
    );
  }
  frame(dt) {
    const c = this.k.c,
      now = performance.now();
    for (const r of c.house?.rites || []) if (c.t >= r.t0 && c.t < r.t1) this.add(r);
    const T = c.play?.train;
    if (T && !this.seen.has('train' + T.t)) {
      this.seen.add('train' + T.t);
      if (this.allowed()) this.Q.unshift({ kind: 'train', way: T.way, t0: T.t, t1: c.t + 400, who: [] });
    }
    const R = this.ui.game.stage.rites;
    if (this.on) {
      const s = this.on;
      if (this.k.warNow() || this.ui.menu) return this.stop();
      if (now > s.end) return this.stop();
      const w = this.at_of(s.r);
      if (w) {
        const cam = this.ui.game.stage.cam,
          u = (now - s.at) / 1000;
        if (!s.sure && w.sure) {
          s.sure = true;
          s.yaw = w.yaw;
        }
        cam.to.x = w.x;
        cam.to.y = w.y;
        cam.to.dist = w.dist * (1.12 - u * 0.03);
        const y = s.yaw + 0.16 - u * 0.05,
          d = y - cam.to.yaw;
        cam.to.yaw += (d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI) * Math.min(1, dt * 3);
      }
      return;
    }
    if (!this.allowed()) {
      this.Q.length = 0;
      return;
    }
    while (this.Q.length) {
      const r = this.Q[0],
        t = R ? R.now(r) : c.t;
      if (t < r.t0 + ({ funeral: 9, wedding: (r.t1 - r.t0) * 0.42 + 3, age: 5, feast: 3 }[r.kind] || 1.5)) {
        this.Q.push(this.Q.shift());
        return;
      }
      if (t > r.t1 - 8) {
        this.Q.shift();
        continue;
      }
      if (!this.free() || now < (this.rest || 0)) return;
      this.Q.shift();
      this.show(r);
      return;
    }
  }
  show(r) {
    const u = this.ui,
      g = u.game,
      cam = g.stage.cam,
      R = g.stage.rites,
      w = this.words(r),
      pics = u.folk.pics;
    this.shown.push(r.kind);
    if (r.kind === 'train') g.stage.ways?.depart(r.way);
    const at = this.at_of(r) || {};
    this.on = {
      r,
      at: performance.now(),
      end: performance.now() + (r.kind === 'train' ? RIDE : LONG) * 1000,
      yaw: at.yaw ?? cam.to.yaw,
      sure: at.sure,
      back: { x: cam.to.x, y: cam.to.y, dist: cam.to.dist, yaw: cam.to.yaw },
      was: cam.on,
    };
    cam.on = false;
    u.tipDrop();
    u.root.classList.add('filming');
    this.el = h(
      'div.scene',
      {
        onpointerdown: (e) => {
          e.stopPropagation();
          this.skip();
        },
      },
      h('i.bar0', { style: 'top:0' }),
      h('i.bar0', { style: 'bottom:0' }),
      h(
        'div.cap.board',
        {},
        h(
          'div.row',
          { style: 'gap:18px;margin:0;justify-content:center' },
          ...w.w.filter((id) => this.k.c.folk.has(id) || this.k.c.lords.has(id)).map((id) => pics.pic(id, { size: w.w.length > 2 ? 66 : 84 })),
          h('div', { style: 'text-align:left;margin:0' }, h('h2', {}, w.t), h('div', {}, w.s)),
        ),
      ),
      h('div.hint', {}, 'Click to go on'),
    );
    u.root.append(this.el);
  }
  // a scene runs at the pace of life, whatever the clock is set to
  rate() {
    return this.on ? 1 / Math.max(1, this.ui.game.speed) : 1;
  }
  skip() {
    if (!this.on || performance.now() - this.on.at < 250) return !!this.on;
    this.stop();
    return true;
  }
  stop(quiet) {
    const s = this.on;
    if (!s) return;
    this.on = null;
    this.el?.remove();
    this.el = null;
    const u = this.ui,
      cam = u.game.stage.cam;
    cam.on = s.was !== false;
    u.root.classList.remove('filming');
    this.rest = performance.now() + 900;
    if (!quiet && !this.k?.warNow()) {
      cam.to.x = s.back.x;
      cam.to.y = s.back.y;
      cam.to.dist = s.back.dist;
      const d = s.back.yaw - cam.to.yaw;
      cam.to.yaw += d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    }
  }
}
export { alive };
