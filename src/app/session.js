// One player's run, and keeping it safe.
// The full game has three places of its own, 'full1' to 'full3' (files full1-a ...), beside the old 1 to 3 and never mixed with them.
// Twelve Sieges and Free Build go into 'more1' to 'more3'; those already in the old 1 to 3 can still be opened there. Old campaigns stay in their files, untouched and not offered.
// Each of the three places has two files, slotN-a and slotN-b. A save always goes into the file that is NOT the newest whole one,
// and is read back before it counts, so a power cut can only ever hurt the file being written. Damaged and replaced castles are copied aside, never deleted.
import { World } from '../sim/world.js';
import { Campaign } from './which.js';
import { KINGDOMS, leader_of } from '../sim/power/kingdoms.js';
import { king } from '../sim/face.js';
import { rename, ruler, season_n } from '../sim/people.js';

const MAGIC = 'EBB4';
// two 32-bit sums (cyrb53 style): enough to notice any half-written or altered file
export function sum(s) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}
export const pack = (d) => {
  const s = d.camp_text
    ? JSON.stringify({ ...d, camp: 0, camp_text: undefined }).replace('"camp":0', () => '"camp":' + d.camp_text)
    : JSON.stringify(d);
  return `${MAGIC} ${s.length} ${sum(s)}\n${s}`;
};
export function unpack(t) {
  if (typeof t !== 'string' || !t) return null;
  const i = t.indexOf('\n'),
    m = /^EBB4 (\d+) ([0-9a-f]{16})$/.exec(t.slice(0, i));
  if (!m) return null;
  const s = t.slice(i + 1);
  if (s.length !== +m[1] || sum(s) !== m[2]) return null;
  try {
    const d = JSON.parse(s);
    return d && (d.world || d.camp) ? d : null;
  } catch {
    return null;
  }
}

export const SLOTS = { old: [1, 2, 3], full: ['full1', 'full2', 'full3'], more: ['more1', 'more2', 'more3'] };
const file = (slot) => (typeof slot === 'string' ? slot : 'slot' + slot);

// The first ruler of each kingdom: one trait that helps, one that costs.
export const NATURE = {
  horse: ['brave', 'hot'],
  stone: ['careful', 'proud'],
  sea: ['clever', 'greedy'],
  fen: ['patient', 'gloomy'],
  ember: ['brave', 'greedy'],
  star: ['clever', 'proud'],
  frost: ['brave', 'hard'],
  crown: ['kind', 'proud'],
};
const OLDEST = 42; // so old at the most are you on the first day: there are years to come
// Who you are when nothing was changed on the first page: { name, sex, house, face, age, job, look }
export function first_ruler(id) {
  const K = KINGDOMS[id],
    l = leader_of(id, 1),
    k = king(id, 1),
    look = {};
  for (const q of ['stone', 'timber', 'roof', 'crown', 'window', 'banner', 'sign', 'c1', 'c2']) look[q] = K.look[q];
  return { name: l.name, sex: l.sex, house: l.family, face: k.face, age: Math.min(OLDEST, k.age), job: k.job, look };
}
// Puts the chosen ruler on the seat before the first step. o: { name, sex, house, face, look, level, short }, all of them may be missing
export function seat_ruler(c, o = {}) {
  const f = first_ruler(c.me),
    r = ruler(c),
    name = o.name || f.name,
    twin = [...c.folk.values()].find((p) => p !== r && p.name === name),
    must = (cmd) => {
      const a = c.do(cmd);
      if (!a.ok) throw new Error(`${cmd.do}: ${a.why}`);
    };
  if (twin) {
    const free = KINGDOMS[c.me].names[twin.sex].find((n) => n !== name && ![...c.folk.values()].some((p) => p.name === n));
    if (free) rename(c, twin, free);
  }
  const sex = o.sex || f.sex;
  must({
    do: 'person',
    what: 'found',
    who: r.id,
    name,
    sex,
    house: o.house || f.house,
    face: o.face || (sex === f.sex ? f.face : r.face),
    traits: NATURE[c.me],
  });
  r.born = season_n(c) - f.age;
  r.wear = f.job; // the clothes of the kingdom
  for (const e of c.house.tree) if (e.id === r.id) e.born = r.born;
  // no order: it is no step you could undo
  const h = c.land.places.get('home');
  h.look = { ...h.look, ...f.look, ...o.look };
  c.land.look = { ...h.look };
  if (o.level && o.level !== c.level) must({ do: 'level', to: o.level });
  c.play.open.short = o.short ? 1 : 0;
  if (o.open === false) c.play.open.on = 0; // tests and pictures begin after the opening
}

export class Session {
  constructor(slot, mode, seed, world) {
    this.slot = slot;
    this.mode = mode;
    this.seed = seed;
    this.world = world;
    this.camp = null;
    this.flow = null;
    this.sum = null;
    this.siege = 1;
    this.before = null;
    this.history = [];
    this.freeN = 1;
    this.played = 0;
    this.saved = 0;
    this.n = 0;
    this.tries = 0;
    this.cam = null;
  }
  // opts = the full game: { full: true, kingdom, level, name, sex, house, face, look, short }
  static start(slot, mode, seed, opts) {
    if (mode === 'campaign') {
      const s = new Session(slot, mode, seed, null);
      s.camp = opts?.full ? new Campaign(seed, false, { ...opts, me: opts.kingdom }) : new Campaign(seed);
      if (opts?.full) seat_ruler(s.camp, opts);
      s.world = s.camp.land;
      return s;
    }
    const w = new World(seed);
    w.free = mode === 'free';
    return new Session(slot, mode, seed, w);
  }
  toDict() {
    if (this.mode === 'campaign') {
      if (this.flow) {
        this.cam = this.flow.cam();
        this.sum = this.flow.sum();
      }
      return {
        v: 1,
        mode: this.mode,
        seed: this.seed,
        camp: this.flow ? this.flow.toDict() : this.camp.toDict(),
        sum: this.sum,
        played: this.played,
        saved: this.saved,
        n: this.n,
        cam: this.cam,
      };
    }
    return {
      v: 1,
      mode: this.mode,
      seed: this.seed,
      siege: this.siege,
      world: this.world.toDict(),
      before: this.before,
      history: this.history,
      freeN: this.freeN,
      played: this.played,
      saved: this.saved,
      n: this.n,
      tries: this.tries,
      cam: this.cam,
    };
  }
  static fromDict(d, slot) {
    if (d.mode === 'campaign') {
      const s = new Session(slot, d.mode, d.seed, null);
      s.camp = Campaign.fromDict(d.camp);
      s.world = s.camp.land;
      for (const k of ['sum', 'played', 'saved', 'n', 'cam']) if (d[k] !== undefined) s[k] = d[k];
      return s;
    }
    const s = new Session(slot, d.mode, d.seed, World.fromDict(d.world));
    for (const k of ['siege', 'before', 'history', 'freeN', 'played', 'saved', 'n', 'tries', 'cam']) if (d[k] !== undefined) s[k] = d[k];
    return s;
  }
}

// for a save in the middle of play: the land goes in as text that is made only once (half the time of toDict)
const quick = (s) => {
  if (s.mode !== 'campaign' || !s.camp.toText || (s.flow && !s.flow.toText)) return s.toDict();
  if (s.flow) {
    s.cam = s.flow.cam();
    s.sum = s.flow.sum();
  }
  return {
    v: 1,
    mode: s.mode,
    seed: s.seed,
    camp: 0,
    camp_text: s.flow ? s.flow.toText() : s.camp.toText(),
    sum: s.sum,
    played: s.played,
    saved: s.saved,
    n: s.n,
    cam: s.cam,
  };
};

export class Saves {
  constructor(store, clock = () => Date.now()) {
    this.store = store;
    this.clock = clock;
    this.line = Promise.resolve();
    this.problem = '';
  }
  // reads and writes wait their turn
  queue(f) {
    const p = this.line.then(f);
    this.line = p.catch(() => {});
    return p;
  }
  async both(slot) {
    const out = [];
    for (const e of ['a', 'b']) {
      const name = `${file(slot)}-${e}`;
      let t = null;
      try {
        t = await this.store.read(name);
      } catch {}
      const d = unpack(t);
      out.push({ name, text: t, d, hurt: !!t && !d });
    }
    return out.sort((x, y) => (y.d?.n ?? -1) - (x.d?.n ?? -1));
  }
  save(s) {
    s.saved = this.clock();
    const d = quick(s); // taken now, written in turn
    return this.queue(async () => {
      try {
        const k = this.last?.slot === s.slot ? this.last : null;
        this.last = null;
        let name, n; // both files are read and checked once; after a whole save it is known which one is the newest
        if (k) {
          name = `${file(s.slot)}-${k.name.endsWith('a') ? 'b' : 'a'}`;
          n = k.n;
        } else {
          const [best, other] = await this.both(s.slot),
            to = best.d ? other : best;
          if (to.hurt) await this.aside(to, s.slot, 'damaged');
          name = to.name;
          n = best.d?.n ?? 0;
        }
        s.n = d.n = Math.max(s.n, n) + 1;
        const text = pack(d);
        await this.store.write(name, text);
        const ok = (await this.store.read(name)) === text;
        if (ok) this.last = { slot: s.slot, name, n: s.n };
        return ok;
      } catch {
        return false;
      }
    });
  }
  // the one save from just before a fight (before.js): one file, the older one is replaced
  keep(slot, d) {
    return this.queue(async () => {
      try {
        const name = `${file(slot)}-before`,
          text = pack(d);
        await this.store.write(name, text);
        return (await this.store.read(name)) === text;
      } catch {
        return false;
      }
    });
  }
  // at = the time in the land it was made; another one is not the one the button spoke of
  kept(slot, at) {
    return this.queue(async () => {
      try {
        const d = unpack(await this.store.read(`${file(slot)}-before`));
        if (d?.camp?.t !== at) return null;
        if (this.ready) await this.ready(d.camp.land.seed, d.camp.me);
        return Session.fromDict(d, slot);
      } catch (e) {
        console.warn('save from before the fight not opened:', e);
        return null;
      }
    });
  }
  aside(f, slot, why) {
    return this.store.write(`${file(slot)}-${why}-${this.clock()}-${f.name.slice(-1)}`, f.text);
  }
  load(slot) {
    return this.queue(async () => {
      this.last = null;
      const fs = await this.both(slot);
      let s = null,
        shut = ''; // whole, but this build cannot open it: that is not damage
      const hurt = fs.filter((f) => f.hurt),
        closed = [];
      for (const f of fs)
        if (f.d) {
          try {
            if (f.d.v > 1 || f.d.camp?.v > 1) throw new Error('newer');
            if (f.d.camp?.full && this.ready) await this.ready(f.d.camp.land.seed, f.d.camp.me); // the page makes the land in slices first
            s = Session.fromDict(f.d, slot);
            s.n = f.d.n;
            break;
          } catch (e) {
            closed.push(f);
            shut ||= e.message === 'newer' ? 'It was saved by a newer version of the game.' : 'This version of the game cannot read it.';
            if (e.message !== 'newer') console.warn('save not opened:', e);
          }
        }
      // what stands in the way of the one that opened goes aside, or the next two saves would write over it
      for (const f of s ? [...hurt, ...closed] : hurt) {
        try {
          await this.aside(f, slot, f.hurt ? 'damaged' : 'unopened');
          await this.store.write(f.name, '');
        } catch {}
      }
      const at = String(slot).replace(/\D/g, '');
      if (s && closed.length) s.note = `Your newest save could not be opened. ${shut} It has been put aside, not deleted. This is the one before it.`;
      else if (s && hurt.length) s.note = 'One save file was damaged and has been put aside. This is your newest good save.';
      if (!s && shut) this.problem = `The castle in slot ${at} could not be opened. ${shut} Its file is left as it is.`;
      else if (!s && hurt.length)
        this.problem = `The castle in slot ${at} was damaged and could not be read. It has been put aside, not deleted. You can start a new one there.`;
      return s;
    });
  }
  // for the title: nothing on disk changes
  peek(slot) {
    return this.queue(async () => {
      const [f, g] = await this.both(slot);
      if (!f.d) return f.hurt || g.hurt ? { slot, bad: true } : { slot, empty: true };
      const d = f.d;
      if (d.mode === 'campaign') return { slot, mode: d.mode, played: d.played, saved: d.saved, sum: d.sum, look: d.sum?.look, full: !!d.camp.full };
      return { slot, mode: d.mode, siege: d.siege, played: d.played, saved: d.saved, look: d.world.look, pieces: d.world.pieces.length };
    });
  }
  async all(kind = 'old') {
    const L = [];
    for (const s of SLOTS[kind]) L.push(await this.peek(s));
    return L;
  }
  // the places of the Twelve Sieges and Free Build: their own three, and what older versions left of them in 1 to 3
  async others() {
    const L = await this.all('more');
    for (const s of SLOTS.old) {
      const T = await Promise.all(['a', 'b'].map((e) => this.store.read(`${file(s)}-${e}`).catch(() => null)));
      if (!T.some(Boolean) || T.some((t) => t && t.slice(0, 120).includes('"mode":"campaign"'))) continue;
      const p = await this.peek(s);
      if (p.mode) L.push(p);
    }
    return L;
  }
  async latest(kind = 'old') {
    let b = 0,
      t = -1;
    for (const p of await this.all(kind))
      if (p.saved > t) {
        t = p.saved;
        b = p.slot;
      }
    return b;
  }
  // a replaced castle goes aside first
  clear(slot) {
    return this.queue(async () => {
      this.last = null;
      for (const f of await this.both(slot))
        if (f.text) {
          await this.aside(f, slot, 'old');
          await this.store.write(f.name, '');
        }
      if (await this.store.read(`${file(slot)}-before`).catch(() => null)) await this.store.write(`${file(slot)}-before`, '');
    });
  }
}

export const DEFAULTS = {
  master: 0.8,
  sfx: 0.8,
  music: 0.35,
  air: 0.7,
  voice: 0, // the rulers' made-up speech sounds like a machine: only for who wants it
  sharp: 'auto',
  cool: false,
  setv: 3,
  arrive: true,
  edge: false,
  calm: true,
  fightcam: true,
  shake: true,
  flash: true, // white flashes of great blasts; never more than 3 a second
  war: 1,
  men: 1000, // most figures in a battle of yours; more men than that and one stands for several (FIGHT.figures)
  halt: 'big', // for what the clock stops by itself: big, attacks, never (ui/play/stop.js)
  tips: true,
  talk: 'normal',
  scenes: true,
  planfull: false, // the planning page with everything on it (ui/plan.js, "More")
  planhow: {}, // lead, watch or leave it, for each kind of fight (ui/plan.js)
  nearmap: true,
  mapview: 'places',
  seen: [],
};
export async function loadSettings(store) {
  const out = structuredClone(DEFAULTS);
  try {
    const d = JSON.parse((await store.read('settings')) || '{}');
    for (const k in out) if (typeof d[k] === typeof out[k]) out[k] = d[k];
    if (!d.setv && out.sharp === 'low') out.sharp = 'auto';
    /* once: the soft picture was a cure for the old slowness */
    if ((d.setv || 0) < 2 && out.music === 0.6) out.music = 0.35;
    /* once: music is quiet now; who had moved the slider keeps his own */
    if ((d.setv || 0) < 3 && out.voice === 0.6) out.voice = 0;
    /* once: the rulers are silent unless asked */ out.setv = 3;
  } catch {}
  if (![1, 2, 4, 8, 16].includes(out.war)) out.war = 1;
  if (![600, 1000, 1500, 2000].includes(out.men)) out.men = 1000;
  return out;
}
export const saveSettings = (store, s) => Promise.resolve(store.write('settings', JSON.stringify(s))).catch(() => {});
