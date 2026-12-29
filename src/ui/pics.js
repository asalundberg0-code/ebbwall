// Portraits for the page, painted ahead of need and a little in each picture, so that no panel makes the game stand still.
import { h, ic } from './dom.js';
import { framed, warm, painter_state, painted, known as lord_face, view_of } from './faces.js';
import { season_n, ruler, hero_person, JOB_IDS } from '../sim/people.js';

// the colours, sign and banner of your own place
export const lookOf = (c) => c.land.places?.get('home')?.look || c.land.look;
// The crown of your house was stolen on the first night: until it hangs in your hall again, whoever rules is bareheaded
export const crownless = (c) => !!c?.full && !c.trophies?.some((x) => x.id === 'crown_' + c.me);
export class Pics {
  constructor(ui) {
    this.ui = ui;
    this.Q = [];
    this.ready = false;
    this.warmed = warm()
      .then(() => {
        this.ready = true;
      })
      .catch(() => {
        this.ready = true;
      });
    this.ahead = [];
    this.t = 0;
    this.most = 0;
  }
  get c() {
    return this.ui.game.camp?.c;
  }
  // anybody you can meet: a person of the city, a hero, a lord, or a face in a question
  who(q) {
    const c = this.c;
    let p = typeof q === 'string' ? c?.folk.get(q) || c?.lords.get(q) || hero_person(c, q) : q;
    if (!p) return null;
    const K = lord_face(p.id);
    if (K) return { id: p.id, name: p.name, sex: K.sex, age: K.age, face: K.face, job: K.job, mood: p.face_mood };
    if (p.as) return { id: 'k' + p.id, name: p.name, sex: p.as.sex, age: p.as.age, face: p.as.face, job: p.as.job }; // a king who serves you now looks as he did on his throne
    return p;
  }
  // o: size, stone (the dead in stone), plus everything framed() knows
  opts(o = {}) {
    const c = this.c;
    return {
      size: o.size || 64,
      px: Math.min(2, Math.max(1.5, globalThis.devicePixelRatio || 1)),
      ...(c ? { now: season_n(c), ruler: c.house.ruler, heir: c.house.heir, look: lookOf(c), season: c.season, bare: crownless(c) } : {}),
      ...o,
    };
  }
  // an empty frame now, the picture in it as soon as it is painted
  pic(q, o = {}) {
    const p = this.who(q),
      O = this.opts(o),
      e = h('span.fpic.wait', { style: `width:${O.size}px;height:${O.size}px` });
    if (p) this.Q.push({ e, p, O });
    return e;
  }
  // a portrait that is a button with a name under it
  face(q, o = {}, act) {
    const p = this.who(q),
      b = h(
        'button.face' + (o.cls ? '.' + o.cls : '') + (o.on ? '.on' : ''),
        {
          type: 'button',
          'data-n': o.n,
          'data-tip': o.tip,
          style: o.style,
          'aria-pressed': o.on === undefined ? undefined : String(!!o.on),
          'aria-label': o.words ? undefined : p?.name,
        },
        this.pic(q, o),
        o.words ? h('b', {}, o.words) : null,
        o.under ? h('i', {}, o.under) : null,
      );
    b.tabIndex = -1;
    b.disabled = !!o.off;
    if (act)
      b.addEventListener('click', (e) => {
        b.blur();
        this.ui.game.sound.play('click', 0.45);
        act(e);
      });
    return b;
  }
  paint(j) {
    const t0 = performance.now();
    try {
      j.e?.replaceChildren(framed(null, j.p, j.O));
      if (!j.e) framed(null, j.p, j.O);
    } catch (x) {
      console.error(x);
    }
    j.e?.classList.remove('wait');
    const t = performance.now() - t0;
    if (t > this.most) this.most = t;
  }
  // called once a picture: what is on the screen first, then what will be wanted soon
  frame() {
    if (!this.ready && !painter_state().bad) return;
    const t0 = performance.now(),
      later = [];
    while (this.Q.length) {
      const j = this.Q.shift();
      if (!j.e.isConnected) {
        if ((j.n = (j.n || 0) + 1) < 240) later.push(j);
        continue;
      }
      // the worker paints it; it goes on the page as soon as it is there
      if (!painted(j.p, j.O)) {
        later.push(j);
        continue;
      }
      this.paint(j);
      if (performance.now() - t0 > 5) break;
    }
    this.Q.push(...later);
    if (++this.t % 9 === 0 && this.ahead.length && !this.Q.length) {
      const j = this.ahead.shift();
      if (painted(j.p, j.O)) this.paint(j);
    }
    if (this.t % 600 === 30) this.plan();
  }
  // the sizes the corner, the house and the questions use
  plan() {
    const c = this.c;
    if (!c?.house || this.ahead.length) return;
    const r = ruler(c),
      add = (p, ...S) => {
        for (const size of S) if (p) this.ahead.push({ e: null, p, O: this.opts({ size }) });
      };
    add(r, 78, 128);
    for (const id of c.lords.keys()) add(this.who(id), 64, 128);
    for (const e of c.house.tree) {
      const p = c.folk.get(e.id);
      if (p && !p.gone) add(p, 72, 128);
    }
    for (const j of JOB_IDS) add(c.folk.get(c.house.posts[j]), 44, 128);
    this.ahead.sort((a, b) => a.O.size - b.O.size);
  } // one size after the other: a new size is what costs time
}
export { view_of, ic };
