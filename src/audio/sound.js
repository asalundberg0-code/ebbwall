// All sound of the game. Nothing is loaded: synth.js makes every sound, score.js holds the music, band.js plays it, town.js is the city and the land, hear.js tells what is going on.
// The game needs: mood({..}) or mood(state, danger), play(name, loudness, pitch, side), cue(name), play_events(events, focus, dist, yaw), tick(dt). An unknown name does nothing.
import { Bank, synth, aged } from './bank.js';
import { Band } from './band.js';
import { Town } from './town.js';
import { AgeBank, AgeMusic, SOUNDS, STAND_IN, GAIN, VOICES, MUSIC, id_of, gun_of } from './age_sound.js';
import { Voices } from './voices.js';
import { KINDS } from '../sim/battle.js';
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  R = Math.random,
  pick = (...L) => L[(R() * L.length) | 0];
export const NAMES = Object.keys(synth.TAKES);
const LIMIT = { battle: 26, city: 12, screen: 8 },
  BEASTS = new Set(['moo', 'baa', 'pig', 'hen', 'cock', 'dog', 'bakebell', 'bubble']),
  HORNS = new Set(['horn_near', 'horn_far', 'danger', 'retreat', 'horn_raid', 'horn_win', 'horn_lose']);
// old names that other parts still use
const ALIAS = { sword: 'sword', arrow: 'arrow', thud: 'thud', hammer: 'hammer', xbow: 'xbow', alarm: 'alarm', build: 'place' };
const kinds = (...L) => new Set(L.map((n) => KINDS.indexOf(n))),
  HEAVY = kinds('armoured', 'captain', 'guard', 'redlord', 'lord', 'knight', 'hero_ysolt', 'hero_bram'),
  SPEARS = kinds('spear', 'pike', 'rider'),
  AXES = kinds('raider', 'digger', 'crew', 'sapper', 'mason'),
  KNIVES = kinds('archer', 'bowman', 'crossbow', 'scout', 'hero_wren');
// how many of a kind may be heard in a second, and at once: the rest is in the din
const FLOW = { hit: [4.5, 4], arrow: [2.2, 3], shot: [3.4, 4], death: [1.1, 2], wall: [2, 3], other: [6, 4] };
const NUM = new Set([
  'season',
  'hour',
  'height',
  'people',
  'cheer',
  'hunger',
  'grief',
  'unrest',
  'danger',
  'heat',
  'tide',
  'battle',
  'men',
  'blows',
  'feet',
  'fires',
  'age',
  'here',
  'foe',
  'full',
  'fighting',
  'letter',
  'tops',
]);
export const CUES = [
  'nuke',
  'orbital',
  'wedding',
  'birth',
  'funeral',
  'heir',
  'feast_start',
  'harvest_home',
  'murder',
  'choice',
  'page_turn',
  'victory',
  'defeat',
];

// what a ship fires -> [name, loudness, more]; the other kinds (arrows, stones) sound as on land
const SEA_SHOT = {
  ball: ['ship_guns', 0.8],
  bomb: ['ship_guns', 0.9, { pitch: 0.85 }],
  shell: ['ship_guns', 0.9],
  missile: ['gun_rocket', 0.7],
  rail: ['gun_beam', 0.7, { pitch: 0.7 }],
  lance: ['gun_beam', 0.8, { pitch: 0.85 }],
  planes: ['plane', 0.6],
};

export class Sound {
  constructor(ctx = null) {
    this.vol = { master: 0.8, sfx: 0.8, music: 0.35, air: 0.7, voice: 0.6 };
    this.voices = [];
    this.lastTake = {};
    this.lastAt = {};
    this.M = { state: 'title', danger: 0 };
    this.danger = 0;
    this.near = 0;
    this.night = this.rain = false;
    this.sky = '';
    this.flow = {};
    this.slow = 0;
    this.hornAt = -9;
    this.A = ctx;
    this.offline = !!ctx?.startRendering;
    this.bank = new Bank();
    this.ages = new AgeBank(this.bank);
    this.still = -9;
    this.going = []; // cut sounds that still fade for a moment
    if (ctx) this.graph();
  }
  // ----- starting: ready() builds the desk silently while the game loads; the browser allows sound only after a press, the Mac app at once
  bake(only) {
    return this.bank.bake(only);
  }
  ready() {
    if (!this.A) {
      const C = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!C) return;
      this.A = new C();
      this.graph();
    }
  }
  wake() {
    this.ready();
    if (!this.A) return;
    if (this.A.state === 'suspended' && !this.hushed) this.A.resume();
  }
  hush(on) {
    this.hushed = on;
    if (this.A) on ? this.A.suspend() : this.A.resume();
  }
  runs() {
    return !!this.A && (this.offline || this.A.state === 'running');
  }
  now() {
    return this.A?.currentTime ?? 0;
  }
  // ----- the desk: four groups (music, battle, city, screen) behind the three sliders and the master; a limiter, and an edge that nothing passes
  graph() {
    const A = (this.bank.A = this.A),
      gain = (to, v = 1) => {
        const g = A.createGain();
        g.gain.value = v;
        if (to) g.connect(to);
        return g;
      },
      low = (f, to) => {
        const b = A.createBiquadFilter();
        b.type = 'lowpass';
        b.frequency.value = f;
        b.Q.value = 0.4;
        if (to) b.connect(to);
        return b;
      },
      rooms = (this.bank.rooms = {}),
      room = (n, to, v) => {
        const c = A.createConvolver(),
          k = `r:${n}:${A.sampleRate}`;
        c.normalize = false;
        c.connect(gain(to, v));
        rooms[k] = c;
        if (this.offline) {
          const g = synth.make(k);
          this.bank.cook(k, g.next().value);
        }
        return c;
      };
    const edge = A.createWaveShaper(),
      n = 2048,
      cv = new Float32Array(n * 2 + 1);
    for (let i = -n; i <= n; i++) {
      const x = (i / n) * 1.5,
        q = Math.abs(x);
      cv[i + n] = Math.sign(x) * (q < 0.6 ? q : 0.6 + 0.27 * Math.tanh((q - 0.6) / 0.27));
    }
    edge.curve = cv;
    const into = gain(edge, 1 / 1.5),
      lim = A.createDynamicsCompressor();
    lim.threshold.value = -8;
    lim.knee.value = 7;
    lim.ratio.value = 9;
    lim.attack.value = 0.003;
    lim.release.value = 0.22;
    const trim = gain(into, 0.76);
    lim.connect(trim);
    edge.connect(A.destination);
    this.master = gain(lim);
    this.sfx = gain(this.master);
    this.music = gain(this.master);
    this.air = gain(this.master);
    this.mouth = gain(this.master); // the rulers
    // each group has a second handle, for stepping back when something great happens; the sliders are never touched by it
    this.fight = gain(this.sfx, 1.15);
    this.din = gain(this.fight, 0.7);
    this.screen = gain(this.sfx, 0.62);
    this.step = { music: gain(this.music), city: gain(this.air), din: this.din };
    this.under = gain(this.step.music); // no music under a letter, nor after the great blow
    this.band0 = gain(this.under, 1.08);
    this.cityLow = low(16000, this.step.city);
    this.city = gain(this.cityLow, 0.72);
    const hall = room('hall', this.band0, 0.85),
      yard = room('yard', this.fight, 0.9),
      lane = room('lane', this.city, 0.7);
    const way = (to, hz, dry, echo, wet) => {
      const f = low(hz),
        d = gain(to, dry),
        w = gain(echo, wet);
      f.connect(d);
      f.connect(w);
      return f;
    };
    this.ways = {
      battle: [way(this.fight, 5500, 1, yard, 0.08), way(this.fight, 3600, 0.95, yard, 0.22), way(this.fight, 1300, 0.8, yard, 0.75)],
      city: [way(this.city, 6000, 1, lane, 0.2), way(this.city, 3200, 0.85, lane, 0.45), way(this.city, 1500, 0.7, lane, 0.9)],
      screen: [this.screen, this.screen, this.screen],
    };
    this.band = new Band(A, this.bank, this.band0, hall);
    this.town = new Town(this);
    this.tune = new AgeMusic(this, gain(this.under, MUSIC));
    this.kings = new Voices(this, this.mouth);
    this.bank.take(A);
    this.set_volumes(this.vol);
  }
  set_volumes(v) {
    for (const k in this.vol) if (v?.[k] !== undefined) this.vol[k] = +v[k];
    if (this.A)
      for (const [n, k] of [
        [this.master, 'master'],
        [this.sfx, 'sfx'],
        [this.music, 'music'],
        [this.air, 'air'],
        [this.mouth, 'voice'],
      ])
        this.offline ? (n.gain.value = this.vol[k] ** 2) : n.gain.setTargetAtTime(this.vol[k] ** 2, this.A.currentTime, 0.04);
  }
  // everything else steps back for `sec`, so that a great moment has room
  room(deep = 1, sec = 1.2) {
    const t = this.now();
    if (t < (this.roomTill || 0) - sec * 0.5) return;
    this.roomTill = t + sec;
    if (deep >= 1) this.aweTill = t + sec * 0.8;
    for (const [k, db] of [
      ['music', -10],
      ['city', -14],
      ['din', -12],
    ]) {
      const g = this.step[k].gain,
        base = k === 'din' ? 0.7 : 1;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(base * 10 ** ((db * deep) / 20), t, 0.025);
      g.setTargetAtTime(base, t + sec, 0.55);
    }
  }
  hushCity(f, up) {
    this.cityLow.frequency.setTargetAtTime(Math.min(f, 16000 * (1 - up) + 2600 * up), this.now(), 0.6);
  }
  busy(bus) {
    let n = 0;
    const t = this.now();
    for (const x of this.voices) if (x.bus === bus && x.at <= t + 0.1) n++;
    return n;
  }
  // ----- one sound. Never the same take twice running, never quite the same pitch or strength. far 0..1: duller and more echo
  shot(name, o = {}) {
    if (!this.runs()) return false;
    // the sound of the age you live in (or that of the gun, o.age), once it is made; else what stands in for it
    const live = this.live,
      own = live || SOUNDS[name] ? id_of(name, o.age ?? this.M.age ?? 1, this.bank) : '';
    if (own) name = `s:${own}:0`;
    else if (STAND_IN[name]) name = STAND_IN[name];
    const raw = name.includes(':'),
      n = raw ? 1 : Object.hasOwn(synth.TAKES, name) ? synth.TAKES[name] : 0;
    if (!n) return false;
    let v = (o.v ?? 1) * (own ? (GAIN[own] ?? 1) : 1) * (raw && !own ? 1 : 0.93 + 0.14 * R()),
      bus = o.bus ?? 'screen';
    if (!(v >= 0.01)) return false;
    if (bus === 'battle' && !o.hold && this.now() < (this.aweTill || 0)) v *= 0.4;
    let k = 0;
    if (n > 1) {
      k = (R() * n) | 0;
      if (k === this.lastTake[name]) k = (k + 1 + ((R() * (n - 1)) | 0)) % n;
      this.lastTake[name] = k;
    }
    const S = this.bank.buf.get(raw ? name : `s:${name}:${k}`);
    if (!S) return false;
    const A = this.A,
      rate = (o.pitch ?? 1) * (raw && !own ? 1 : 0.965 + 0.07 * R());
    let t = A.currentTime + (o.delay || 0);
    if (live) {
      const got = this.place(t, S.b.duration / rate, v, bus === 'screen' || o.hold);
      if (got < 0) return false;
      t = got;
    } else {
      const all = this.voices.filter((x) => x.bus === bus),
        L = all.filter((x) => !x.hold);
      if (o.hold && all.length >= LIMIT[bus] + 22) return false;
      if (!o.hold && L.length >= LIMIT[bus]) {
        let q = null;
        for (const x of L) if (!q || x.v < q.v) q = x;
        if (q.v >= v) return false;
        this.cut(q);
      }
    }
    const s = A.createBufferSource(),
      g = A.createGain(),
      p = A.createStereoPanner(),
      far = o.far || 0;
    s.buffer = S.b;
    s.playbackRate.value = rate;
    g.gain.value = v;
    p.pan.value = clamp(o.pan || 0, -1, 1) * 0.85;
    s.connect(g);
    g.connect(p);
    p.connect(this.ways[bus][far < 0.22 ? 0 : far < 0.58 ? 1 : 2]);
    const x = { s, g, v, bus, at: t, end: t + S.b.duration / rate, hold: o.hold, first: bus === 'screen' };
    s.onended = () => {
      s.disconnect();
      g.disconnect();
      p.disconnect();
      const i = this.voices.indexOf(x);
      if (i >= 0) this.voices.splice(i, 1);
    };
    this.voices.push(x);
    s.start(t);
    return true;
  }
  cut(q, sec = 0.08) {
    const t = this.A.currentTime;
    q.g.gain.setTargetAtTime(0, t, sec / 4);
    try {
      q.s.stop(t + sec);
    } catch {}
    q.end = Math.min(q.end, t + sec);
    if (this.live && q.at < q.end) this.going.push(q);
    this.voices.splice(this.voices.indexOf(q), 1);
  }
  // ----- the full game: VOICES sounds at once, all together. What is nearest (loudest) stays; a touch of the screen and a great moment always find room
  get live() {
    return !!this.M.full && this.M.state === 'land';
  }
  // sources that go on: loops of the city and the music of an age
  others() {
    return this.town.sources() + this.tune.sources() + this.kings.sources();
  }
  // most shots that sound together at any moment between a and z
  peak(a, z) {
    let most = 0;
    const V = this.voices,
      G = this.going,
      now = this.A.currentTime;
    for (let i = G.length - 1; i >= 0; i--) if (G[i].end <= now) G.splice(i, 1);
    for (let i = -1; i < V.length; i++) {
      const t = i < 0 ? a : V[i].at;
      if (t < a || t >= z) continue;
      let n = 0;
      for (const x of V) if (x.at <= t && x.end > t) n++;
      for (const x of G) if (x.at <= t && x.end > t) n++;
      if (n > most) most = n;
    }
    return most;
  }
  // when a sound of this strength may begin; -1 = there is no room for it
  place(t, len, v, must) {
    const room = VOICES - this.others(),
      now = this.A.currentTime;
    // what is as good as over is waited for, not cut and not counted against the new one
    const dying = this.voices.some((x) => x.at <= now && x.end < now + 0.03);
    if ((dying || this.going.length) && this.peak(t, t + len) >= room) t = Math.max(t, now + (dying ? 0.031 : 0.021));
    for (let k = 0; this.peak(t, t + len) >= room; k++) {
      let q = null;
      for (const x of this.voices)
        if (
          x.at < t + len &&
          x.end > t &&
          !(x.at <= now && x.end < now + 0.03) &&
          (!q || (x.first || x.hold ? 9 : 0) + x.v < (q.first || q.hold ? 9 : 0) + q.v)
        )
          q = x;
      if (!q || k > VOICES || (!must && (q.first || q.hold || q.v >= v))) return -1;
      this.cut(q, 0.02);
      t = Math.max(t, now + 0.021);
    }
    return t;
  }
  // room for a loop or a piece of music that begins SOON (0.03 s) after this, when what was cut is silent
  make_way() {
    if (!this.live) return true;
    if (this.others() >= VOICES) return false;
    const now = this.A.currentTime;
    while (this.peak(now + 0.021, 1e9) > VOICES - this.others() - 1) {
      let q = null;
      // the same order as place(): a touch or a horn goes last, and only what still sounds then is worth cutting
      for (const x of this.voices)
        if (x.end > now + 0.021 && (!q || (x.first || x.hold ? 9 : 0) + x.v < (q.first || q.hold ? 9 : 0) + q.v)) q = x;
      if (!q) break;
      this.cut(q, 0.02);
    }
    return true;
  }
  // the call the screens have always used
  play(name, v = 1, pitch = 1, pan = 0, far = false) {
    if (!this.runs() || typeof name !== 'string') return false;
    const short = name.replace(/\d$/, ''),
      nm = Object.hasOwn(ALIAS, short) ? ALIAS[short] : name,
      t = this.now();
    if (!(v >= 0.02)) return false;
    if (nm === 'song_win') return (this.live && this.M.age > 1 && this.kings.house()) || this.cue('victory');
    if (nm === 'song_loss') return this.cue('defeat');
    if (nm === 'drum_far' || nm === 'drum_near') return this.drums(v, nm === 'drum_far' || far);
    if (t - (this.lastAt[nm] ?? -9) < 0.04) return false;
    this.lastAt[nm] = t;
    if (HORNS.has(nm)) return this.horn(nm, v, pan, far || nm === 'horn_far' ? 0.6 : 0.1);
    return this.shot(nm, { v, pitch, pan, bus: BEASTS.has(nm) ? 'city' : 'screen', far: far ? 0.7 : 0 });
  }
  // horns speak one at a time. A won or lost battle is told by its music too
  horn(nm, v, pan = 0, far = 0.1) {
    const t = this.now(),
      end = nm === 'horn_win' || nm === 'horn_lose';
    if (t - this.hornAt < (end ? 0.5 : 2.6)) return false;
    if (!this.shot(nm, { v, pan, bus: 'battle', far, hold: true })) return false;
    this.hornAt = t;
    this.room(0.6, 1.4);
    if (end && t - (this.toldAt ?? -999) > 150) {
      this.toldAt = t;
      this.band.ask(nm === 'horn_win' ? 'victory' : 'defeat', nm === 'horn_win' ? 3.4 : 4);
    }
    return true;
  }
  drums(v, far) {
    let k = (R() * 4) | 0;
    for (const [t, q] of [
      [0, 1],
      [0.55, 0.55],
      [0.82, 0.6],
      [1.1, 1],
      [1.65, 0.6],
    ])
      this.shot(`i:war:${k++ % 4}`, { v: v * q * 0.9, bus: 'battle', far: far ? 0.7 : 0.1, delay: t, hold: true });
    return true;
  }
  // a ruler says something (voices.js): not a word of it can be understood. His theme comes after it, if it has not been heard for long
  talk(id, o) {
    if (!this.runs()) return false;
    const said = this.kings.talk(id, o);
    if (o?.theme) this.kings.theme(id);
    return said;
  }
  // ----- moments with a name. Others call these; a name that is not here does nothing
  cue(name) {
    try {
      if (!this.runs() || !CUES.includes(name)) return false;
      const t = this.now();
      if (t - (this.lastAt['cue' + name] ?? -99) < (name === 'page_turn' || name === 'choice' ? 0.12 : 20)) return false;
      this.lastAt['cue' + name] = t;
      const ring = (L, gap, v) =>
          L.forEach((m, i) =>
            this.shot('i:bells:' + m, {
              v: v * (0.8 + 0.3 * R()),
              bus: 'city',
              far: 0.3,
              delay: i * gap + R() * 0.02,
              pan: ((i % 4) - 1.5) * 0.25,
              hold: true,
            }),
          ),
        toll = (n, gap, v) => {
          for (let i = 0; i < n; i++) this.shot('i:toll:0', { v, bus: 'city', far: 0.3, delay: i * gap, hold: true });
        };
      switch (name) {
        case 'page_turn':
          return this.shot('page', { v: 0.6 });
        case 'choice':
          this.room(0.35, 1.2);
          return this.shot('choice', { v: 0.5 });
        case 'wedding':
          ring([77, 72, 67, 62, 77, 67, 72, 62, 77, 72, 67, 62, 72, 77, 62, 67], 0.36, 0.3);
          this.shot('cheer', { v: 0.26, bus: 'city', far: 0.3, delay: 3.2 });
          return (this.band.ask('wedding', 5.6), true);
        case 'birth':
          this.shot('i:bells:77', { v: 0.24, bus: 'city', far: 0.3, hold: true });
          this.shot('baby', { v: 0.17, bus: 'city', delay: 1.3, far: 0.2 });
          return (this.band.ask('birth', 3.4), true);
        case 'funeral':
          this.room(0.5, 8);
          toll(3, 3.4, 0.55);
          return (this.band.ask('funeral', 8.5), true);
        case 'heir':
          toll(1, 1, 0.42);
          return (this.band.ask('heir', 2.2), true);
        case 'feast_start':
          this.shot('cheer', { v: 0.4, bus: 'city', far: 0.1 });
          for (let i = 0; i < 8; i++) this.shot(`i:clap:${i % 4}`, { v: 0.3 + 0.03 * i, bus: 'city', delay: 1.1 + i * 0.27, hold: true });
          return (this.band.ask('feast', 3.2), true);
        case 'harvest_home':
          this.shot('cart', { v: 0.34, bus: 'city' });
          ring([62, 67, 72, 77, 72, 67], 0.3, 0.26);
          this.shot('cheer', { v: 0.42, bus: 'city', far: 0.1, delay: 0.9 });
          return (this.band.ask('feast', 3.6), true);
        case 'murder':
          this.room(1, 3.2);
          return this.shot('murder', { v: 0.8, bus: 'battle', hold: true });
        // the great blows (docs/full/war.md 14): the world goes quiet, then one long low sound
        case 'nuke':
          this.room(1, 7);
          this.still = t + 40;
          return this.shot('nuke', { v: 1, bus: 'battle', hold: true });
        case 'orbital':
          this.room(1, 2.6);
          return this.shot('orbital', { v: 1, bus: 'battle', hold: true, delay: 1 });
        case 'victory':
          return (this.band.ask('victory'), true);
        case 'defeat':
          return (this.band.ask('defeat'), true);
      }
    } catch {}
    return false;
  }
  // another game is on the screen (hear.js): no cooldown or silence of the last one holds
  new_land() {
    this.lastAt = {};
    this.still = this.hornAt = -9;
    this.toldAt = this.nukeT = undefined;
    this.roomTill = this.aweTill = 0;
  }
  // ----- what is going on. One object from hear.js; or, as before, a state and how much danger there is
  mood(m, danger = 0) {
    if (m && typeof m === 'object') {
      for (const k in m) {
        let v = m[k];
        if (NUM.has(k) && v !== undefined && !Number.isFinite((v = +v))) continue;
        if (k === 'season' && v !== undefined) v = (((v | 0) % 4) + 4) % 4;
        this.M[k] = k === 'near' ? v || {} : v;
      }
      return;
    }
    this.M.state = String(m);
    if (m === 'title') delete this.M.floor, delete this.M.who, (this.landOf = undefined); // they hold the whole game that was left
    this.danger = clamp(+danger || 0);
    if (m !== 'land') {
      if (m !== 'siege') Object.assign(this.M, { battle: 0, blows: 0, men: 0, feet: 0 });
      this.M.danger = m === 'seen' ? 0.3 : this.danger;
      this.M.heat = Math.max(this.danger, m === 'seen' ? 0.25 : 0);
    }
  }
  scene(o) {
    if (o && typeof o === 'object') this.mood({ season: o.season, last: o.last, march: o.march });
  }
  set_air(night, rain, sky) {
    this.night = !!night;
    this.rain = !!rain;
    this.sky = sky ?? (night ? 'night' : rain ? 'rain' : '');
    if (this.M.state !== 'land') {
      this.M.night = this.night;
      this.M.weather = rain ? 'rain' : this.sky === 'mist' ? 'mist' : 'clear';
    }
  }
  approach(n) {
    this.near = clamp(+n || 0);
  } // 0 the army is far off .. 1 it is at the walls
  fires(n) {
    this.M.fires = +n || 0;
  }
  // ----- a fight, blow by blow. The nearest are heard, each by its weapon, what it met and where it fell; the crowd behind them is the din of town.js
  may(f) {
    const [rate, most] = FLOW[f] ?? FLOW.other,
      t = this.now(),
      o = (this.flow[f] ??= { n: most, t });
    o.n = Math.min(most, o.n + (t - o.t) * rate);
    o.t = t;
    if (o.n < 1) return false;
    o.n--;
    return true;
  }
  play_events(evs, focus = { x: 0, y: 0 }, dist = 40, yaw = 0) {
    if (!this.runs() || !evs?.length) return;
    const rx = Math.cos(yaw),
      ry = -Math.sin(yaw),
      up = dist * 0.42,
      you = this.M.you ?? 0,
      L = [];
    for (const e of evs) {
      const p = e.p || e.to || focus,
        dx = p.x - focus.x,
        dy = (p.z ?? p.y) - focus.y,
        r = Math.hypot(dx, dy, up);
      L.push([r, (dx * rx + dy * ry) / (14 + up * 0.5), e]);
    }
    L.sort((a, b) => a[0] - b[0]);
    for (const [r, pan0, e] of L) {
      const g = 1 / (1 + (r / 30) ** 2),
        far = clamp((r - 15) / 75),
        pan = clamp(pan0, -1, 1),
        wait = Math.min(0.22, r / 200) + R() * 0.045,
        on = (n, v, x = {}) =>
          this.shot(n, { bus: 'battle', v: v * (x.flat ?? g * (x.hold ? 1 : 0.55)), pan, far, ...x, delay: wait + (x.delay || 0) }),
        fam = (f) => this.may(f);
      switch (e.e) {
        case 'hit':
        case 'strike':
        case 'clash':
          if (e.kind && e.kind !== 'melee') {
            if (!fam('arrow')) break;
            on('thud', 0.42);
            if (R() < 0.35) on('flesh', 0.3);
            break;
          }
          if (!fam('hit')) break;
          {
            const ground = e.p ? (this.M.floor?.({ x: e.p.x, y: e.p.z ?? e.p.y }) ?? '') : '', // only a blow asks what it falls on
              w = e.w ?? -1,
              iron = e.f !== undefined ? HEAVY.has(e.f) : R() < 0.25,
              n = SPEARS.has(w)
                ? iron
                  ? pick('mail', 'spear')
                  : 'spear'
                : AXES.has(w)
                  ? pick('axe', 'axe', 'shield')
                  : KNIVES.has(w)
                    ? pick('flesh', 'thud')
                    : iron
                      ? pick('sword', 'sword', 'mail')
                      : pick('shield', 'sword', 'flesh', 'shield'),
              pitch = ground === 'hard' ? 1.05 : ground === 'mud' ? 0.94 : 1;
            on(n, 0.62, { pitch });
            if (iron && n !== 'sword') on('sword', 0.2, { pitch: 1.1 });
            if (R() < 0.12) on('grunt', 0.24, { delay: 0.03, pitch: 0.94 + 0.14 * R() });
            if (ground === 'mud' && R() < 0.3) on('splash', 0.14, { pitch: 1.4 });
          }
          break;
        case 'shot':
        case 'shoot':
        case 'arrow':
        case 'loose':
          if (e.j !== undefined && SEA_SHOT[e.kind]) {
            if (fam('shot')) on(...SEA_SHOT[e.kind]);
            break;
          }
          if (e.kind === 'shell' || e.kind === 'flame') break; // their guns speak in 'salvo'
          if (!fam('shot')) break;
          e.kind === 'bolt'
            ? on('bolt', 0.7)
            : e.kind === 'stone'
              ? on('sling', 0.8)
              : e.kind === 'pot' || e.kind === 'fire'
                ? on('sling', 0.4, { pitch: 1.35 })
                : on(e.quarrel ? 'xbow' : 'arrow', e.quarrel ? 0.5 : 0.42);
          break;
        case 'death':
          if (!fam('death')) break;
          on('cry', 0.3, { pitch: 0.86 + 0.24 * R(), far: Math.max(far, 0.3) });
          on('fall', 0.42, { delay: 0.24 });
          break;
        // guns, shells and machines of the later ages
        case 'salvo': {
          if (!fam('shot')) break;
          const G = gun_of(e);
          on(far > 0.6 && G.name === 'gun_shell' ? 'far_guns' : G.name, G.v * Math.min(1.25, 0.8 + 0.04 * (e.n || 1)), {
            age: G.age || undefined,
            pitch: G.pitch,
          });
          break;
        }
        case 'shell':
          if (!fam('wall')) break;
          e.kind === 'flame'
            ? on('whoosh', 0.7)
            : on((e.r || 1) < 1.5 ? 'grenade' : 'burst', Math.min(1.1, 0.55 + 0.2 * (e.r || 1)), {
                pitch: clamp(1.25 - 0.12 * (e.r || 1), 0.75, 1.15),
              });
          break;
        case 'charge':
          if (fam('other')) on('shout', 0.6);
          break;
        case 'line_break':
          on('panic', 0.6, { flat: 0.2 + 0.45 * g });
          break;
        case 'rally':
          this.tell(e.side === you ? 'horn_near' : 'horn_far', 0.4, 0.05);
          on('cheer', 0.45, { flat: 0.2 + 0.35 * g, delay: 0.5 });
          break;
        case 'mark':
          on('whistle_in', 0.5, { flat: 0.2 + 0.4 * g, hold: true });
          break;
        case 'flyby':
          this.room(0.4, 1.2);
          on('plane', 0.8, { flat: 0.6, hold: true });
          break;
        case 'orbital':
          this.cue('orbital');
          break;
        case 'nuke':
          this.cue('nuke');
          break;
        case 'wreck':
        case 'burn_house':
          if (fam('wall')) on(e.e === 'wreck' ? 'burst' : 'whoosh', 0.9);
          break;
        // ships
        case 'ship_hit':
          if (fam('wall')) on('splinter', 0.6, { pitch: 0.8 });
          break;
        case 'ship_fire':
        case 'blaze':
          if (fam('other')) on('whoosh', 0.7);
          break;
        case 'torpedo':
          on('splash', 0.6, { pitch: 0.7 });
          on('sonar', 0.3, { delay: 0.3 });
          break;
        case 'sink':
          on('crash', 0.7, { pitch: 0.7, hold: true });
          on('splash', 0.8, { pitch: 0.6, delay: 0.5 });
          break;
        case 'board':
          on('splinter', 0.7);
          on('shout', 0.6, { delay: 0.2 });
          break;
        case 'taken_ship':
          on('ship_bell', 0.5, { flat: 0.4, hold: true });
          on(e.by !== undefined && e.side !== you ? 'cheer' : 'panic', 0.4, { flat: 0.3, delay: 0.6 });
          break;
        case 'crash_in':
          this.room(0.4, 1);
          on('spear', 0.8);
          on('splinter', 0.4, { delay: 0.05 });
          on('whinny', 0.45, { delay: 0.18 });
          on('panic', 0.4, { delay: 0.3 });
          break;
        case 'volley_land':
          if (fam('arrow')) {
            on('thud', 0.5);
            on('thud', 0.38, { delay: 0.07 });
          }
          break;
        case 'flag_down':
          on('shout', 0.4, { pitch: 0.86 });
          break;
        case 'flag_up':
          on('shout', 0.5);
          break;
        case 'recoil':
          on('creak', 0.55, { pitch: 0.7 });
          break;
        case 'cheer':
          on('cheer', 0.5, { flat: 0.25 + 0.4 * g });
          break;
        case 'stone_hit':
          on('boulder', 0.95, { hold: true });
          break;
        case 'pit':
          on('splinter', 0.5);
          on('cry', 0.6, { pitch: 0.85, delay: 0.15 });
          on('cry', 0.4, { delay: 0.4 });
          break;
        case 'wall_hit':
        case 'gate_hit':
        case 'keep_hit':
          if (e.by === 'ram') {
            on('ram', 1.15, { hold: true });
            break;
          }
          if (!fam('wall')) break;
          on(e.by === 'axe' ? 'axe' : (e.dmg ?? 0) > 40 ? 'boulder' : e.e === 'gate_hit' ? 'axe' : 'stone', (e.dmg ?? 0) > 40 ? 0.95 : 0.6);
          break;
        case 'ram':
          on('ram', 1.1);
          break;
        case 'breach':
        case 'collapse':
          this.room(1, 2.2);
          on('crash', 1, { flat: Math.min(1.3, 0.6 + 1.6 * g), pitch: e.e === 'collapse' ? 0.9 : 1, hold: true });
          on('i:war:0', 1, { flat: 0.35 + 0.5 * g, hold: true, pitch: 0.8 });
          on(you === 1 ? 'cheer' : 'panic', 0.5, { flat: 0.2 + 0.4 * g, delay: 1.7 });
          this.tell(you === 1 ? 'horn_near' : 'danger', 0.42, 2.4);
          break;
        case 'gate_down':
        case 'keep':
          this.room(1, 1.9);
          on('gatefall', 1, { flat: Math.min(1.7, 0.7 + 2.1 * g), hold: true });
          on('splinter', 0.8, { flat: 0.3 + 0.7 * g, hold: true });
          on('shout', 0.55, { flat: 0.25 + 0.4 * g, delay: 0.9 });
          this.tell(you === 1 ? 'horn_near' : 'danger', 0.45, 2);
          break;
        case 'ladder_up':
          on('ladder', 0.8);
          on('shout', 0.42, { delay: 0.2 });
          break;
        case 'tower_up':
          on('ladder', 1, { pitch: 0.62 });
          on('creak', 0.7, { pitch: 0.6 });
          on('shout', 0.6, { delay: 0.4 });
          break;
        case 'ladder_down':
          on('creak', 0.6);
          on('ladder', 0.8, { delay: 0.7, pitch: 0.9 });
          on('cry', 0.5, { delay: 0.35 });
          break;
        case 'engine_down':
          on('splinter', 1, { flat: 0.25 + 0.7 * g, hold: true });
          break;
        case 'stuck':
          on('creak', 0.6, { pitch: 0.7 });
          break;
        case 'bridge':
          on('creak', 0.8, { pitch: 0.55 });
          if (e.down) on('gatefall', 0.35, { delay: 0.8 });
          break;
        case 'leader': {
          const mine = e.side === you && e.side !== undefined;
          on(mine ? 'panic' : 'cheer', 0.6, { flat: 0.3 + 0.3 * g, delay: 0.4 });
          if (mine) this.tell('danger', 0.35, 1.2);
          break;
        }
        case 'rout': {
          const mine = (e.team ?? 1) === you;
          on('panic', 0.7, { flat: 0.2 + 0.5 * g });
          if (mine) this.tell('retreat', 0.42, 0.6);
          else on('cheer', 0.5, { flat: 0.18 + 0.4 * g, delay: 1 });
          break;
        }
        case 'retreat':
          this.tell('retreat', 0.45, 0.1, e.side === you ? 0.1 : 0.65);
          if (e.side !== you) this.shot('cheer', { v: 0.4, bus: 'battle', far: 0.2, delay: 1.4 });
          break;
        case 'help':
          this.tell(e.side === you ? 'horn_near' : 'danger', 0.45, 0.1, 0.6);
          if (e.side === you) this.shot('cheer', { v: 0.34, bus: 'battle', far: 0.3, delay: 1.8 });
          break;
        case 'yield':
        case 'end':
          this.shot(e.e === 'yield' || e.side === you ? 'cheer' : 'panic', { v: 0.42, bus: 'battle', far: 0.2, delay: 0.4 });
          break;
        case 'hero':
          on('cry', 0.8, { flat: 0.6, pitch: 0.86 });
          if (e.state === 'dead') this.shot('i:toll:0', { v: 0.4, bus: 'battle', far: 0.4, delay: 0.8, hold: true });
          break;
        case 'splash':
        case 'fill':
        case 'filled':
          if (fam('other')) on('splash', 0.6);
          break;
        case 'pour':
          this.room(0.5, 1.2);
          on('oil', 0.85, { flat: 0.3 + 0.55 * g });
          on('cry', 0.6, { delay: 0.8 });
          on('cry', 0.5, { delay: 1.1, pitch: 1.15 });
          break;
        case 'ditch':
        case 'burn':
        case 'tar':
        case 'fire':
        case 'pot':
          if (fam('other')) {
            on('whoosh', 0.9, { flat: 0.25 + 0.7 * g });
            if (e.e === 'tar') on('cry', 0.55, { delay: 0.6 });
          }
          break;
        case 'stakes':
          on('spear', 0.7);
          on('whinny', 0.3, { delay: 0.1 });
          break;
        case 'ambush':
          this.horn('horn_raid', 0.5, pan * 0.5, 0.2);
          on('shout', 0.6, { flat: 0.4 });
          break;
        case 'wake':
          on('shout', 0.45);
          this.shot('alarm', { v: 0.24, bus: 'battle', far: 0.5, delay: 0.5 });
          break;
        case 'sap':
          on(pick('pick', 'mallet'), 0.4, { pitch: 0.62 });
          break;
        case 'horn':
          if ((this.lastAt.battleHorn ?? -99) < this.now() - 60) {
            this.lastAt.battleHorn = this.now();
            this.tell(you === 1 ? 'horn_near' : 'danger', 0.5, 0.1, 0.45);
          } else this.tell('horn_far', 0.4, 0.1, 0.6);
          break;
      }
    }
  }
  // a horn that comes a little later, if none has spoken by then
  tell(nm, v, delay, far = 0.25) {
    const t = this.now();
    if (t + delay - this.hornAt < 2.6) return false;
    this.hornAt = t + delay;
    return this.shot(nm, { v, bus: 'battle', far, delay, hold: true });
  }
  // ----- each picture
  tick(dt) {
    if (!this.runs()) return;
    const M = this.M,
      live = this.live;
    this.ages.tick(dt, live ? M : null);
    this.tune.tick(dt, live ? M : null);
    this.kings.tick(dt, live ? M : null);
    this.band.tick(dt, live ? this.tune.for_band(M) : M);
    const low = live && (M.letter || this.now() < this.still) ? 1 : 0;
    if (low !== this.low) {
      this.low = low;
      this.under.gain.setTargetAtTime(low ? 0 : 1, this.now(), low ? 0.25 : 0.9);
    }
    this.slow += dt;
    if (this.slow >= 0.1) {
      this.town.tick(this.slow, this.M);
      this.slow = 0;
    }
  }
}
