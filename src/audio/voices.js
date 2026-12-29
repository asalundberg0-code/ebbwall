// The eight rulers by ear, and the tune of your house. A ruler speaks in made-up syllables (synth.talk: pitch, pace and colour stand in KINGDOMS[id].voice), has a short theme of his own
// (PIECES king_<id>), and the tune of the title comes back in the clothes of every age (HOUSE). Nothing is kept: a voice is made when he speaks, in slices of 2 ms, so no two are alike.
//   talk(id, {mood, sex, years, age, words})   at most once in GAP seconds, whoever it is
//   theme(id)                                  the same one at most once in THEME seconds
//   house()                                    a new age, a capital taken, the end; else now and then in a quiet hour
import { house as notes_of } from './score.js';
import { synth } from './bank.js';
import { AGE_IDS } from '../sim/eras.js';
import { KINGDOMS, leader_of } from '../sim/power/kingdoms.js';

export const GAP = 20,
  THEME = 480,
  REST = 100, // silence after a theme, at least
  SELDOM = 1200; // the tune of the house in a quiet hour
// In ages 4 and 5 a ruler talks to you over a wire: what is cut below and above
const WIRE = { 4: [330, 3000], 5: [190, 4600] },
  OPEN = [40, 15000];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// How this ruler speaks. The table of the kingdom is the voice of its first ruler; a man after a woman (or the other way round) has another throat, and years are heard
export function voice_of(id, o = {}) {
  const V = KINGDOMS[id]?.voice;
  if (!V) return null;
  const first = leader_of(id, 1).sex,
    sex = o.sex || first,
    years = o.years ?? 40,
    k = sex === first ? 1 : sex === 'f' ? 1.55 : 0.64;
  return {
    hz: V.hz * k * (years > 58 ? (sex === 'f' ? 0.95 : 1.04) : years < 32 ? 1.04 : 1),
    rate: V.rate * (years < 32 ? 1.05 : 1),
    colour: V.colour,
    tract: sex === first ? 1 : sex === 'f' ? 1.13 : 0.88,
    years,
    mood: o.mood || 'cool',
    n: Math.round(V.rate * clamp(0.6 + (o.words ?? 7) * 0.05, 0.65, 1.2)),
  };
}

export class Voices {
  constructor(S, out) {
    this.S = S;
    const A = S.A,
      cut = (type) => {
        const f = A.createBiquadFilter();
        f.type = type;
        f.Q.value = 0.5;
        return f;
      };
    this.under = cut('highpass');
    this.over = cut('lowpass');
    this.under.connect(this.over);
    const near = A.createGain();
    near.gain.value = 1.6; // a little over the sounds of the city
    this.over.connect(near);
    near.connect(out);
    this.jobs = [];
    this.now = null;
    this.talked = -99;
    this.themes = {};
    this.themeAt = -99;
    this.n = (Math.random() * 1e6) | 0;
    this.land = null;
    this.log = [];
    this.houseAt = 0;
    this.wants = null;
    this.key = '';
    this.lordT = 0;
  }
  sources() {
    return this.now ? 1 : 0;
  }
  note(x) {
    this.log.push([+this.S.now().toFixed(1), x]);
    if (this.log.length > 40) this.log.shift();
  }
  talk(id, o = {}) {
    const t = this.S.now(),
      V = voice_of(id, o);
    if (!V || t - this.talked < GAP || !(this.S.vol.voice > 0)) return false;
    this.talked = t;
    const f = WIRE[o.age] ?? OPEN;
    this.jobs.unshift({ g: synth.talk({ ...V, seed: this.n++ }), end: (s) => this.say(s, f, id), till: t + 3 });
    return true;
  }
  say(s, [lo, hi], id) {
    const S = this.S,
      A = S.A,
      b = A.createBuffer(1, s.a.length, s.hz);
    if (!S.make_way()) return;
    b.copyToChannel(s.a, 0);
    this.under.frequency.value = lo;
    this.over.frequency.value = hi;
    const q = A.createBufferSource();
    q.buffer = b;
    q.connect(this.under);
    q.onended = () => {
      q.disconnect();
      if (this.now === q) this.now = null;
    };
    this.now = q;
    q.start(A.currentTime + (S.live ? 0.03 : 0)); // when what made way is silent
    this.note('talk ' + id);
  }
  theme(id, delay = 1.8) {
    const t = this.S.now();
    if (!KINGDOMS[id] || t - this.themeAt < 60 || t - (this.themes[id] ?? -1e9) < THEME) return false;
    if (!this.S.band.ask('king_' + id, delay)) return false;
    this.themeAt = this.themes[id] = t;
    this.note('theme ' + id);
    return true;
  }
  house(delay = 0.5) {
    const S = this.S,
      t = S.now(),
      n = S.M.age || 1;
    this.houseAt = t;
    if (n < 2) return S.band.ask('house', delay);
    this.wants = { n, at: t + delay, till: t + 90 };
    const key = 'l:house_' + AGE_IDS[n - 1] + ':0';
    if (this.key && this.key !== key) this.drop();
    if (this.key) return true;
    this.key = key;
    this.jobs = this.jobs.filter((j) => !j.house);
    this.jobs.push({ g: synth.tune(notes_of(n, this.n++)), house: true, end: (s) => S.bank.keep(key, s), till: t + 90 });
    return true;
  }
  drop() {
    this.S.bank.buf.delete(this.key);
    this.key = '';
  }
  // it is one of the quiet pieces of its age (age_sound.js AgeMusic): danger, a fight, a letter end it like any other
  begin(t, M) {
    const W = this.wants,
      T = this.S.tune;
    if (t > W.till || (M.age || 1) !== W.n) {
      this.wants = null;
      return;
    }
    if (t < W.at || !this.S.bank.has(this.key) || M.letter || M.battle || M.danger >= 0.12 || T.close || T.age !== W.n || this.S.band.now || this.S.band.queue.length) return;
    if (!this.S.make_way()) return; // no room: the piece that plays goes on
    T.stop(2.5);
    if (T.begin('calm', this.key.split(':')[1], 1)) this.note('house ' + W.n);
    this.wants = null;
    this.houseAt = t;
  }
  tick(dt, M) {
    const S = this.S,
      t = S.now(),
      J = this.jobs[0];
    if (J) {
      const t0 = performance.now();
      let s;
      do s = J.g.next();
      while (!s.done && performance.now() - t0 < 2);
      if (s.done || t > J.till) {
        this.jobs.shift();
        if (s.done && t <= J.till) J.end(s.value);
      }
    }
    if (!M) {
      this.land = null;
      this.wants = null;
      this.jobs = this.jobs.filter((j) => !j.news); // what a king of that game had to say is not said over the title
      if (this.key && !this.jobs.length) this.drop();
      return;
    }
    // a loaded game is no news: what stands there at the first look is only remembered
    const words = M.words ?? [];
    if (this.land !== S.landOf) {
      this.land = S.landOf;
      // another game's kings have said nothing here
      this.themes = {};
      this.themeAt = this.talked = -99;
      this.lordT = 0;
      this.lord = '';
      this.jobs = this.jobs.filter((j) => !j.news);
      this.age = M.age;
      this.tops = M.tops;
      this.words = words;
      this.houseAt = t;
    }
    if (M.age > this.age) {
      if (S.band.now && !S.band.now.round) S.band.hush(2.5); // the last piece of the old age gives way
      this.house(1.2);
    } else if (M.tops > this.tops) this.house(5);
    this.age = M.age;
    this.tops = M.tops;
    if (words !== this.words) {
      for (const w of words)
        if (!this.words.includes(w)) {
          const [mood, id] = w.split(':');
          if (this.talk(id, { ...M.who?.(id), mood })) this.jobs[0].news = true;
        }
      this.words = words;
    }
    const mine = S.band.now && (S.band.now.id.startsWith('king_') || S.band.now.id === 'house');
    if (mine) S.tune.rest = Math.max(S.tune.rest, t + REST);
    if (this.wants) this.begin(t, M);
    else if (this.key && !this.jobs.length && !(S.tune.now && this.key.includes(S.tune.now.id))) this.drop();
    // over the land of a king who has not been heard for long, in place of a quiet piece
    this.lordT = M.lord && M.lord === this.lord ? this.lordT + dt : 0;
    this.lord = M.lord;
    const quiet = !M.battle && !M.letter && !(M.danger >= 0.12) && !S.band.now && !S.band.queue.length && !S.tune.now && !this.wants;
    if (!quiet) return;
    const free = (M.age || 1) < 2 ? S.band.rest : S.tune.rest;
    if (this.lordT > 6 && t > this.themeAt + REST + 60 && t > free - 60) this.theme(this.lord, 0);
    else if ((M.age || 1) > 1 && t - this.houseAt > SELDOM && t > free - 4) this.house(3);
  }
}
