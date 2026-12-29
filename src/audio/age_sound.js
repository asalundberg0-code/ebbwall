// Sound by age (docs/full/play.md 14), only in the full game. Tables first: which name of the callers stands for which sound of the kit (ages.js) in which age,
// how loud each of them is, what a street of each age does. Then AgeBank, which makes the sounds of at most two ages beside the game, never during a fight, and AgeMusic.
import { AGE_IDS } from '../sim/eras.js';
import { KINDS } from '../sim/battle.js';
import { row_of } from '../sim/units.js';
import { AGE_SND, aged } from './bank.js';
import { AGE_SOUNDS, cityLevels, forge_age } from './ages.js';
import { forge } from './synth.js';

export const SOUNDS = AGE_SOUNDS,
  VOICES = 12, // sources at once in the full game: shots, loops and the music of an age together (the harp band of age 1 comes on top)
  LOOPS = 4, // of them loops
  TOP_MB = 40, // for the sounds of the ages
  MUSIC = 0.9, // the music of the ages against the band
  CROWD = 40; // men in a fight that is worth music
const each = (f) => Object.fromEntries(AGE_IDS.map((id, i) => [i + 1, f(id)]).slice(1));

// name -> { age: sound of the kit }. An age without an entry takes the next older one; before the first entry the old sound of the game stays
Object.assign(AGE_SND, {
  click: each((id) => 'click_' + id),
  page: { 5: 'click_modern', 6: 'click_future', 7: 'click_space' },
  bell: each((id) => 'chime_' + id),
  alarm: { 4: 'siren' },
  danger: { 4: 'siren' },
  horn_raid: { 4: 'siren' },
  horn_near: { 3: 'bugle', 5: 'call_tone' },
  horn_far: { 3: 'bugle', 5: 'call_tone' },
  retreat: { 3: 'officer_whistle' },
  // guns, by the age of the gun
  gun_few: { 2: 'rifle' },
  gun_ball: { 2: 'musket_volley', 3: 'rifle', 7: 'energy_weapon' },
  gun_burst: { 3: 'machine_gun' },
  gun_bolt: { 2: 'rifle', 4: 'cannon', 6: 'energy_weapon' },
  gun_beam: { 6: 'energy_weapon' },
  gun_flame: { 4: 'flamer' },
  gun_shell: { 2: 'cannon' },
  gun_rocket: { 3: 'missile_launch', 7: 'rocket_launch' },
  gun_swarm: { 6: 'drone_swarm' },
  far_guns: { 2: 'cannon', 3: 'artillery_far' },
  // what comes down
  grenade: { 2: 'shell_burst' },
  burst: { 2: 'shell_burst', 4: 'artillery_near' },
  whistle_in: { 4: 'shell_whistle' },
  big: { 3: 'shell_burst', 4: 'big_explosion' },
  nuke: { 4: 'nuclear_blast' },
  orbital: { 4: 'big_explosion', 7: 'orbital_strike' },
  // machines and ships
  plane: { 4: 'propeller_plane', 5: 'jet' },
  ship_guns: { 2: 'broadside', 3: 'cannon', 4: 'artillery_far', 5: 'missile_launch', 7: 'energy_weapon' },
  ship_bell: { 1: 'sail_bell' },
  ship_horn: { 3: 'steam_horn', 5: 'modern_horn' },
  sonar: { 4: 'sonar' },
});
// what the old sounds do for a new name as long as the kit is not made
export const STAND_IN = Object.assign(Object.create(null), {
  gun_few: 'bolt',
  gun_ball: 'bolt',
  gun_burst: 'bolt',
  gun_bolt: 'bolt',
  gun_beam: 'whoosh',
  gun_flame: 'whoosh',
  gun_shell: 'boulder',
  gun_rocket: 'whoosh',
  gun_swarm: 'whoosh',
  far_guns: 'boulder',
  grenade: 'boulder',
  burst: 'boulder',
  whistle_in: 'whoosh',
  big: 'crash',
  nuke: 'crash',
  orbital: 'crash',
  plane: 'whoosh',
  ship_guns: 'boulder',
  ship_bell: 'bell',
});
// loudness of a sound of the kit beside the old ones (measured with test/sound_full.mjs mix)
export const GAIN = {
  siren: 0.7,
  flamer: 0.55,
  shell_burst: 0.75,
  artillery_near: 0.75,
  officer_whistle: 0.28,
  bugle: 0.55,
  call_tone: 0.6,
  musket_volley: 1.2,
  cannon: 1.3,
  machine_gun: 1,
  rifle: 1.2,
  energy_weapon: 0.75,
  drone_swarm: 0.6,
  shell_whistle: 0.6,
  sonar: 0.5,
  propeller_plane: 0.8,
  nuclear_blast: 1.5,
  orbital_strike: 1.4,
  big_explosion: 1.2,
};
// Which gun fires in the event 'salvo' {weap, kind, n}: name, age of the gun, pitch, loudness
const ROCKETS = new Set([
    'rocketman',
    'tankhunter',
    'guidedteam',
    'launcher',
    'skymissile',
    'rocketcart',
    'twinlauncher',
    'ashlauncher',
    'plasmateam',
  ]),
  SWARMS = new Set(['swarmteam', 'emberswarm', 'lancedrone', 'dronehand']),
  GUN = { name: '', age: 0, pitch: 1, v: 1 };
export function gun_of(e) {
  const id = KINDS[e.kind],
    r = id ? row_of(id) : null,
    age = r?.age || 0,
    w = typeof e.weap === 'string' ? e.weap : 'ball',
    n = e.n || 1;
  GUN.age = age;
  GUN.v = w === 'shell' ? 1 : w === 'burst' ? 0.65 : 0.7;
  GUN.pitch =
    w === 'bolt' && age < 4 ? 0.78 : w === 'bolt' && age < 6 ? 1.3 : r?.role === 'siege' ? 0.78 : w === 'shell' && r?.body === 'foot' ? 1.4 : 1;
  GUN.name = ROCKETS.has(id)
    ? 'gun_rocket'
    : SWARMS.has(id)
      ? 'gun_swarm'
      : w === 'ball' && age === 2 && n < 4
        ? 'gun_few'
        : 'gun_' + (AGE_SND['gun_' + w] ? w : 'ball');
  if (GUN.name === 'gun_few') GUN.pitch = 0.82;
  return GUN;
}

// ----- the street. Rows of what happens now and then: [sound, times a minute, loudness, near what, far 0..1, when]; near '' = anywhere. when: day, eve, all, war (only while danger is near)
export const STREET = {
  2: [
    ['press', 2.4, 0.14, 'homes', 0.3, 'day'],
    ['coach', 3.4, 0.17, 'homes', 0.25, 'day'],
    ['harbour', 2.1, 0.3, 'water', 0.3, 'day'],
  ],
  3: [
    ['steam_engine', 2.7, 0.15, 'homes', 0.4, 'day'],
    ['factory', 2.4, 0.15, 'homes', 0.5, 'day'],
    ['train', 2.6, 0.2, 'homes', 0.6, 'all'],
    ['coach', 1.5, 0.13, 'homes', 0.3, 'day'],
  ],
  4: [
    ['truck', 3, 0.15, 'homes', 0.35, 'day'],
    ['street_radio', 2.4, 0.13, 'homes', 0.3, 'eve'],
    ['street_radio', 1.6, 0.12, 'homes', 0.4, 'day'],
    ['propeller_plane', 1.4, 0.16, '', 0.7, 'day'],
    ['radio_chatter', 1.5, 0.15, 'drill', 0.2, 'all'],
    ['artillery_far', 3, 0.2, '', 0.8, 'war'],
    ['siren', 1.4, 0.22, 'homes', 0.5, 'war'],
  ],
  5: [
    ['car_traffic', 5, 0.2, 'homes', 0.35, 'all'],
    ['crossing', 1.8, 0.07, 'homes', 0.3, 'day'],
    ['helicopter', 0.4, 0.12, '', 0.6, 'day'],
    ['jet', 0.25, 0.13, '', 0.8, 'all'],
    ['siren', 1.2, 0.2, 'homes', 0.5, 'war'],
  ],
  6: [
    ['tram', 3.4, 0.17, 'homes', 0.3, 'all'],
    ['drone_swarm', 0.8, 0.07, 'homes', 0.5, 'eve'],
    ['chime_future', 1.05, 0.12, 'homes', 0.4, 'day'],
    ['siren', 1, 0.18, 'homes', 0.5, 'war'],
  ],
  7: [
    ['tram', 2, 0.12, 'homes', 0.6, 'day'],
    ['rocket_launch', 0.7, 0.2, '', 0.95, 'all'],
    ['chime_space', 1.6, 0.1, 'homes', 0.5, 'day'],
  ],
};
// the last age in which an old sound is still heard in a street
const LAST = {
  cock: 4,
  hen: 3,
  pig: 3,
  smithy: 3,
  drill: 3,
  cart: 3,
  hoof: 3,
  snort: 3,
  whinny: 3,
  bakebell: 4,
  hawker: 4,
  baby: 6,
  cough: 5,
  moo: 5,
  baa: 5,
  wood: 5,
  treefall: 5,
};
const BIRDS = new Set(['blackbird', 'sparrow', 'lark', 'robin', 'swift', 'cuckoo', 'rooks', 'geese']);
const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
// E: rows of Town.events for age 1. Gives those of age n
export function street(E, M, n, bank) {
  if (n < 2) return E;
  const near = M.near ?? {},
    h = M.hour ?? 12,
    war = !!M.battle,
    low = 1 - 0.75 * ramp(M.height ?? 40, 24, 130),
    life = Math.sqrt(Math.min(1, Math.max(0.02, (M.people ?? 40) / 260))),
    time = {
      day: ramp(h, 5.8, 7.4) * (1 - ramp(h, 19, 20.8)),
      eve: ramp(h, 16.5, 18) * (1 - ramp(h, 22, 23.4)),
      all: M.night ? 0.35 : 1,
      war: M.danger > 0.3 ? 1 : 0,
    },
    out = E.filter((e) => (LAST[e[0]] ?? 9) >= n);
  // the more engines, the fewer birds
  if (n > 3) for (const e of out) if (BIRDS.has(e[0])) e[1] *= n > 6 ? 0.15 : 0.4;
  if (war) return out;
  for (const [id, rate, v, place, far, when] of STREET[n]) {
    const g = place ? (near[place]?.[0] ?? 0) : 0.6,
      q = rate * time[when] * Math.min(1, g * 1.6) * (place === 'homes' ? 0.3 + 0.7 * life : 1);
    if (q > 0.01 && bank.has('s:' + id + ':0'))
      out.push([id, q, v * low * Math.min(1, 0.4 + g), place ? (near[place]?.[1] ?? 0) : Math.random() * 1.7 - 0.85, { far, gap: 7 }]);
  }
  return out;
}
// The loops of age n in place of market, few and the clash of swords. W: loops of Town.want for age 1, changed on the spot
export function beds(W, M, n, war, bank) {
  const id = AGE_IDS[n - 1],
    homes = M.near?.homes ?? [0, 0],
    has = (k) => bank.has('l:' + k + ':0');
  if (n >= 2 && has('city_' + id)) {
    const [a, b] = cityLevels(M.people ?? 40),
      h = M.hour ?? 12,
      day = 0.3 + 0.7 * ramp(h, 5.4, 7.4) * (1 - ramp(h, 20, 22.5)),
      hide = M.battle ? 0.12 : M.danger > 0.55 ? 0.45 : 1,
      close = Math.min(1, homes[0] * 1.3) * hide * (n === 7 ? 0.85 : 1);
    W.market[0] *= 0.25;
    W.few[0] = 0;
    if (n > 4) W.tavern[0] *= 0.4;
    W['city_' + id] = [close * 0.6 * a * (0.5 + 0.5 * day), homes[1]];
    W['bustle_' + id] = [close * 0.55 * b * day * (1 - 0.7 * (M.hunger || 0)) * (0.4 + 0.6 * (M.cheer ?? 0.6)), homes[1]];
  }
  const w = AGE_IDS[war - 1];
  if (M.battle && war >= 2 && has('battle_' + w)) {
    W['battle_' + w] = [0.08 + 0.24 * Math.min(1, (M.blows || 0) / 40) * Math.min(1, 0.3 + (M.men || 0) / 200), 0];
    W.fray[0] *= war === 2 ? 0.5 : 0.12;
    W.roar[0] *= war < 4 ? 0.7 : 0.35;
  }
  return W;
}

// ----- which sounds an age needs
const key = (id) => (SOUNDS[id].kind === 'one' ? 's:' : 'l:') + id + ':0';
const needs = new Map();
export function needed(n) {
  if (needs.has(n)) return needs.get(n);
  const id = AGE_IDS[n - 1],
    S = new Set();
  // what is wanted first comes first: the finger, the guns, the street, the music
  for (const name in AGE_SND) {
    const x = aged(name, n);
    if (x) S.add(x);
  }
  if (n > 1) for (const k of ['battle_', 'city_', 'bustle_']) S.add(k + id);
  for (const r of STREET[n] || []) S.add(r[0]);
  if (n > 1) for (const k of ['music_', 'war_', 'near_', 'music2_', 'music3_']) S.add(k + id);
  else S.add('harbour');
  if (n === 3) S.add('steam_horn');
  const L = [...S].filter((x) => SOUNDS[x]);
  needs.set(n, L);
  return L;
}
export const id_of = (name, age, bank) => {
  const x = aged(name, age, (k) => bank.has('s:' + k + ':0'));
  return x || (SOUNDS[name] && bank.has('s:' + name + ':0') ? name : '');
};

export class AgeBank {
  constructor(bank) {
    this.bank = bank;
    this.have = [0, 0]; // your age, and the other one: an enemy who comes near, the land you look at, or the age you have just left
    this.asked = 0;
    this.askT = 0;
    this.keepT = 0;
    this.job = null;
    this.done = null;
    this.W = null;
    this.idle = 0;
    this.slow = false;
    this.wait = 0;
    this.made = 0;
  }
  bytes() {
    let n = 0;
    for (const id in SOUNDS) n += (this.bank.buf.get(key(id))?.b.length || 0) * 4;
    return n;
  }
  // the age whose streets can be heard for a place of age n
  near(n) {
    const [a, b] = this.have;
    return n < 2 || n === a || n === b ? n : a > 1 ? a : 1;
  }
  tick(dt, M) {
    if (!M) {
      if (this.have[0]) {
        this.have = [0, 0];
        this.sweep();
        this.rest();
      }
      return;
    }
    if (M.battle || M.fighting) return; // nothing is made, thrown away or taken in while you fight
    const now = M.age || 1,
      H = this.have;
    if (now !== H[0]) {
      if (H[0]) {
        H[1] = H[0]; // the age you leave is still heard for a minute
        this.keepT = 60;
      }
      H[0] = now;
      this.sweep();
    }
    this.keepT -= dt;
    const foe = M.foe > 0 && M.foe !== now ? M.foe : 0,
      other = foe || (M.here !== now ? M.here || 0 : 0);
    if (other !== this.asked) {
      this.asked = other;
      this.askT = 0;
    } else this.askT += dt;
    // a glance over a border changes nothing
    if (other !== H[1] && ((foe && this.askT > 1) || (this.keepT <= 0 && this.askT > (other ? 6 : 90)))) {
      H[1] = other;
      this.sweep();
    }
    if (H[1] === H[0]) H[1] = 0;
    this.work(dt);
  }
  missing() {
    for (const n of this.have) if (n) for (const id of needed(n)) if (!this.bank.has(key(id))) return id;
    return '';
  }
  sweep() {
    const keep = new Set(this.have.flatMap((n) => (n ? needed(n) : [])));
    for (const id in SOUNDS) if (!keep.has(id)) this.bank.buf.delete(key(id));
    if (this.done && !keep.has(this.done[0])) this.done = null;
  }
  take(id, s) {
    this.made++;
    if (this.have.some((n) => n && needed(n).includes(id))) this.bank.keep(key(id), s);
  }
  // one sound at a time, after the old sounds are made: in a Worker, or in slices of 2 ms where there is none
  work(dt) {
    const B = this.bank;
    if (this.done) {
      this.take(...this.done);
      this.done = null;
      return;
    }
    if (this.job) {
      this.job.t += dt;
      if (this.job.g) this.slice();
      else if (this.job.t > 12) {
        // the Worker never answered
        this.rest();
        this.slow = true;
      }
      return;
    }
    // the old sounds first, but a wish the bank can no longer fulfil does not block the ages for ever
    if (B.todo.length || B.sent.size) {
      if ((this.wait += dt) < 40) return;
    } else this.wait = 0;
    const id = this.missing();
    if (!id) {
      if (this.W && (this.idle += dt) > 5) this.rest();
      return;
    }
    this.idle = 0;
    if (!this.slow && !this.W) this.hire();
    this.job = { id, t: 0, g: this.W ? null : SOUNDS[id].make() };
    this.W?.postMessage(id);
  }
  slice() {
    const t = performance.now(),
      J = this.job;
    do {
      const s = J.g.next();
      if (s.done) {
        this.done = [J.id, s.value];
        this.job = null;
        return;
      }
    } while (performance.now() - t < 2);
  }
  hire() {
    let url = null;
    try {
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined') throw 0;
      url = URL.createObjectURL(
          new Blob(
            [
              `const G=(${forge_age})(${forge});onmessage=e=>{const g=G.SOUNDS[e.data].make();let s;do s=g.next();while(!s.done);postMessage([e.data,s.value],[s.value.a.buffer])}`,
            ],
            {
              type: 'text/javascript',
            },
          ),
        );
      const w = new Worker(url);
      w.onmessage = (e) => {
        if (this.W !== w) return;
        this.done = e.data;
        this.job = null;
      };
      w.onerror = () => {
        if (this.W !== w) return;
        this.rest();
        this.slow = true;
      };
      this.W = w;
      this.url = url;
    } catch {
      if (url && !this.url) URL.revokeObjectURL(url); // the worker never came: nothing else would give it back
      this.slow = true;
    }
  }
  rest() {
    this.W?.terminate();
    if (this.url) URL.revokeObjectURL(this.url);
    this.W = this.url = this.job = null;
    this.idle = 0;
  }
  // everything now, without waiting (tests)
  finish() {
    for (let id; (id = this.missing());) {
      const g = SOUNDS[id].make();
      let s;
      do s = g.next();
      while (!s.done);
      this.take(id, s.value);
    }
  }
}

// ----- the music of ages 2 to 7: one piece at a time from the kit. Three quiet ones with 90 to 180 s of silence between them, one while danger is near, one for a fight of CROWD men or more
export class AgeMusic {
  constructor(S, out) {
    this.S = S;
    this.out = out;
    this.now = null;
    this.old = [];
    this.rest = 9;
    this.last = '';
    this.age = 0;
    this.close = false;
    this.t = 0;
    this.warT = -9;
    this.mood = {};
    this.log = [];
  }
  sources() {
    return (this.now ? 1 : 0) + this.old.length;
  }
  // The band of the first age plays on for weddings, funerals and victories; its own quiet pieces, dangers and fights are for age 1
  for_band(M) {
    const m = Object.assign(this.mood, M);
    m.quiet = true;
    if (!((M.men || 0) >= CROWD)) m.battle = 0;
    if ((M.age || 1) > 1) {
      m.state = '';
      m.battle = m.danger = m.heat = 0;
      m.march = m.feast = false;
    }
    return m;
  }
  stop(sec) {
    const N = this.now,
      A = this.S.A;
    if (!N) return;
    this.now = null;
    N.g.gain.cancelScheduledValues(A.currentTime);
    N.g.gain.setTargetAtTime(0, A.currentTime, sec / 4);
    N.s.stop(A.currentTime + sec);
    this.old.push(N);
  }
  begin(kind, id, v) {
    const S = this.S,
      A = S.A,
      B = S.bank.buf.get('l:' + id + ':0');
    if (!B || !S.make_way()) return false;
    const s = A.createBufferSource(),
      g = A.createGain(),
      t = A.currentTime + 0.03,
      long = B.b.duration;
    s.buffer = B.b;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + (kind === 'calm' ? 1.2 : 0.25));
    s.connect(g);
    g.connect(this.out);
    const N = { s, g, kind, id, v };
    s.onended = () => {
      s.disconnect();
      g.disconnect();
      if (this.now === N) this.now = null;
      const i = this.old.indexOf(N);
      if (i >= 0) this.old.splice(i, 1);
    };
    if (kind === 'calm') {
      // once through, and it dies away
      g.gain.setValueAtTime(v, t + long - 5);
      g.gain.linearRampToValueAtTime(0, t + long);
      s.start(t);
      s.stop(t + long);
      this.rest = t + long + 90 + Math.random() * 90;
      this.last = id;
    } else {
      s.loop = true;
      s.start(t);
    }
    this.now = N;
    this.log.push([+t.toFixed(1), id]);
    if (this.log.length > 40) this.log.shift();
    return true;
  }
  tick(dt, M) {
    const S = this.S;
    let N = this.now;
    if (!M) {
      if (N) this.stop(2);
      this.age = 0;
    }
    // another game, or none: its danger, its fight and its last piece are over
    if (!M || this.land !== S.landOf) {
      this.land = M ? S.landOf : null;
      this.close = false;
      this.t = 0;
      this.warT = -9;
      this.last = '';
      if (!M) return;
      if (N) (this.stop(2), (N = null));
      this.age = 0;
    }
    const t = S.A.currentTime,
      n = M.age || 1;
    if (n !== this.age) {
      if (N) this.stop(4);
      this.rest = t + 9; // a new morning, a new sound
      this.age = n;
    }
    if (n < 2) return;
    // danger must last to be believed, and be gone for a while to be forgotten; a fight counts at once and ends after a breath
    const D = M.danger || 0;
    if (this.close ? D < 0.12 : D >= 0.2) {
      if ((this.t += dt) > (this.close ? 11 : 1.6)) {
        this.close = !this.close;
        this.t = 0;
      }
    } else this.t = 0;
    if (M.battle && M.men >= CROWD) this.warT = t;
    const band = S.band.now || S.band.queue.length,
      kind = band ? '' : t - this.warT < 2.5 ? 'war' : M.battle ? '' : this.close ? 'near' : 'calm';
    if (N && N.kind !== kind) {
      this.stop(kind === 'war' || band ? 1 : 3);
      if (N.kind !== 'calm') this.rest = Math.max(this.rest, t + 25);
    }
    if (band) this.rest = Math.max(this.rest, t + 30);
    if (this.now) {
      if (this.now.kind === 'war') this.now.g.gain.setTargetAtTime(0.7 + 0.3 * (M.heat || 0), t, 1.5);
      return;
    }
    const id = AGE_IDS[n - 1];
    if (kind === 'war') this.begin('war', 'war_' + id, 0.8);
    else if (kind === 'near') this.begin('near', 'near_' + id, 0.7);
    else if (kind === 'calm' && t >= this.rest && !M.battle && !M.letter) {
      const L = ['music_', 'music2_', 'music3_'].map((k) => k + id).filter((k) => k !== this.last && S.bank.has('l:' + k + ':0'));
      if (L.length) this.begin('calm', L[(Math.random() * L.length) | 0], 1);
    }
  }
}
