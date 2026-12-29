// Makes the sounds of synth.js away from the picture: in two Workers when the page may have them, else in slices of a few milliseconds here.
import { forge } from './synth.js';
import { PIECES, arrange } from './score.js';
export const synth = forge();
// the note that was made nearest to the one that is wanted
export const nearest = (ins, m) => {
  const I = synth.INST[ins];
  if (!I || I.takes) return 0;
  return Math.max(I.lo, Math.min(I.lo + Math.floor((I.hi - I.lo) / I.step) * I.step, I.lo + Math.round((m - I.lo) / I.step) * I.step));
};
export const sampleKey = (ins, m, take) => (synth.INST[ins].takes ? `i:${ins}:${take % synth.INST[ins].takes}` : `i:${ins}:${nearest(ins, m)}`);
// only notes that some piece really uses are made
let uses = null;
export function pieceKeys(id) {
  uses ??= new Map();
  if (uses.has(id)) return uses.get(id);
  const S = new Set(),
    n = PIECES[id].leads?.length || 1;
  for (let s = 0; s < n; s++)
    for (const b of arrange(id, s).bars)
      for (const e of b.ev) {
        const t = synth.INST[e.ins].takes;
        if (t) for (let k = 0; k < t; k++) S.add(sampleKey(e.ins, 0, k));
        else for (const d of [-2, 0, 2]) if (d === 0 || e.grace) S.add(sampleKey(e.ins, e.m + d));
      }
  uses.set(id, [...S]);
  return uses.get(id);
}
export function order() {
  const K = synth.KEYS,
    S = [],
    add = (L) => {
      for (const k of L) if (!S.includes(k)) S.push(k);
    },
    shots = (...n) => add(K.filter((k) => n.includes(k.split(':')[1]) && k[0] !== 'i')),
    P = (...n) => n.forEach((id) => add(pieceKeys(id)));
  shots('click', 'page', 'place', 'undo', 'no', 'coin', 'news', 'hammer');
  P('title');
  shots(
    'wind',
    'market',
    'few',
    'fire',
    'rain',
    'roofs',
    'leaves',
    'river',
    'crickets',
    'sparrow',
    'blackbird',
    'bell',
    'feet',
    'horn_far',
    'horn_near',
    'danger',
  );
  P('day', 'spring', 'night');
  shots('sword', 'shield', 'mail', 'flesh', 'arrow', 'thud', 'cry', 'grunt', 'stone', 'ram', 'roar', 'fray', 'column');
  P('near', 'battle', 'ended');
  add(K.filter((k) => k[0] !== 'i'));
  P(...Object.keys(PIECES));
  return S;
}

// Which sound stands for a name in a later age: AGE_SND[name][age 1..7] = a name of the kit (ages.js); filled by age_sound.js. An age without an entry takes the next older one; without any, the old sound stays.
export const AGE_SND = {};
export function aged(name, age, has = () => true) {
  const L = AGE_SND[name];
  if (L) for (let n = age | 0; n > 0; n--) if (L[n] && has(L[n])) return L[n];
  return '';
}

export class Bank {
  constructor() {
    this.A = null;
    this.raw = new Map();
    this.buf = new Map();
    this.todo = [];
    this.sent = new Set();
    this.how = '';
    this.onReady = null;
  }
  has(k) {
    return this.buf.has(k);
  }
  need(L) {
    const Q = L.filter((k) => !this.buf.has(k) && !this.raw.has(k) && !this.sent.has(k));
    if (!Q.length) return;
    const S = new Set(Q);
    this.todo = [...Q, ...this.todo.filter((k) => !S.has(k))];
    this.feed?.();
  }
  ready(L) {
    return L.every((k) => this.buf.has(k));
  }
  take(A) {
    this.A = A;
    for (const [k, s] of this.raw) this.cook(k, s);
    this.raw.clear();
  }
  keep(k, s) {
    this.sent.delete(k);
    if (this.A) this.cook(k, s);
    else this.raw.set(k, s);
  }
  // a room (r:name:rate) goes straight to the convolver that waits for it
  cook(k, s) {
    if (k[0] === 'r') {
      const n = s.a.length / 2,
        b = this.A.createBuffer(2, n, s.hz);
      b.copyToChannel(s.a.subarray(0, n), 0);
      b.copyToChannel(s.a.subarray(n), 1);
      const c = this.rooms?.[k];
      if (c) c.buffer = b;
      return;
    }
    const b = this.A.createBuffer(1, s.a.length, s.hz);
    b.copyToChannel(s.a, 0);
    this.buf.set(k, { b, loop: s.loop });
  }
  // resolves when everything is made
  bake(only = null) {
    this.todo = [...Object.keys(this.rooms || {}), ...(only || order())];
    return new Promise((done) => {
      const end = () => {
        if (!this.todo.length && !this.sent.size) {
          this.stop?.();
          done();
          return true;
        }
        return false;
      };
      let alive = 0,
        W = [];
      const slices = async () => {
        this.how = 'slices';
        this.feed = null;
        this.todo = [...this.sent, ...this.todo];
        this.sent.clear();
        let t = performance.now();
        while (this.todo.length) {
          const k = this.todo.shift(),
            g = synth.make(k);
          let s;
          do {
            s = g.next();
            if (performance.now() - t > 5) {
              await new Promise((r) => setTimeout(r, 6));
              t = performance.now();
            }
          } while (!s.done);
          this.keep(k, s.value);
        }
        end();
      };
      try {
        if (typeof Worker === 'undefined' || typeof Blob === 'undefined') throw 0;
        const url = URL.createObjectURL(
          new Blob(
            [
              `const F=(${forge.toString()})();onmessage=e=>{const g=F.make(e.data);let s;do s=g.next();while(!s.done);postMessage([e.data,s.value],[s.value.a.buffer])}`,
            ],
            { type: 'text/javascript' },
          ),
        );
        let fell = false;
        const fall = () => {
            if (fell || !W.length) return;
            fell = true;
            clearTimeout(watch);
            W.forEach((w) => w.terminate());
            W = [];
            slices();
          },
          give = (w) => {
            while (w.n < 2 && this.todo.length) {
              const k = this.todo.shift();
              this.sent.add(k);
              w.n++;
              w.postMessage(k);
            }
          };
        const watch = setTimeout(() => {
          if (!alive) fall();
        }, 5000);
        this.stop = () => {
          clearTimeout(watch);
          W.forEach((w) => w.terminate());
          W = [];
          URL.revokeObjectURL(url);
          this.feed = null;
        };
        for (let i = 0; i < 2; i++) {
          const w = new Worker(url);
          w.n = 0;
          w.onerror = fall;
          w.onmessage = (e) => {
            alive++;
            w.n--;
            this.keep(e.data[0], e.data[1]);
            give(w);
            end();
          };
          W.push(w);
        }
        this.how = 'workers';
        this.feed = () => W.forEach(give);
        this.feed();
        if (end()) return;
      } catch {
        slices();
      }
    });
  }
}
