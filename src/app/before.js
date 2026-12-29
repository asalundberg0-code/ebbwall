// "Go back to before the fight": one save of its own for each place of the full game (file full1-before), made just before a fight on your own land, or one that waits for your word.
// The rules know nothing of it. The page keeps in the save which fights it covers: c.play.before = { at, pc, name, place, f: [ids of fights], last: when one of them last ran, a: [armies that already have their save] }, set only when the file is written and read back.
//   A save stays while one of its fights runs, and a minute longer for the same place: what begins meanwhile is covered by it too. In exile nothing new is kept: the way back to before the fall stays open.
//   The writing is cut in pieces; the clock of the land waits for them, the picture goes on. An order given meanwhile first ends the writing (finish).
import { text_parts } from '../sim/save.js';
import { can_go_back } from '../sim/difficulty.js';
import { pc } from '../sim/slots.js';

const FRESH = 60, // an attack that was seen coming, its fight, and the next one at the same place are one
  WIDE = 300, // seconds: a fight elsewhere goes with a save that is still in use and not older than this
  SOON = 20, // so many seconds before an army reaches a place of yours
  GONE = 60; // an army further away than this has left: when it comes again it gets a save again
const yours = (f) => f.owner?.includes('you');
export class Before {
  constructor(k) {
    this.k = k;
    this.c = k.c;
    this.seen = new Set(this.c.fights.map((f) => f.id));
    this.run = this.m = null;
  }
  // after every step
  look() {
    const c = this.c;
    if (!c.full || !this.k.g.saves?.keep || c.play.exile || c.over || !can_go_back(c.level)) return;
    const on = this.m || c.play.before,
      runs = (m) => m.f.some((id) => c.fights.some((x) => x.id === id)),
      same = (m, place) => m.place === place && c.t - (m.last ?? m.at) < FRESH;
    for (const f of c.fights) {
      if (this.seen.has(f.id)) continue;
      this.seen.add(f.id);
      if (!yours(f)) continue;
      const m = this.m || c.play.before,
        pl = c.places.get(f.place);
      if (m && (runs(m) || same(m, f.place) || (c.t - (m.last ?? m.at) < FRESH && c.t - m.at < WIDE))) m.f.push(f.id);
      else this.start(pl, [f.id]);
    }
    if (on && runs(on)) on.last = c.t;
    if (c.n % 20 || this.run) return;
    const m = this.m || c.play.before;
    if (m && runs(m)) return;
    const had = m?.a || [], // a camp around your walls stays for days: one save for each army that comes, not one a minute
      near = [];
    let to = null;
    for (const a of c.armies.values()) {
      const pl = a.owner !== 'you' && !a.fight && c.places.get(a.order?.place);
      if (!pl || pl.owner !== 'you' || !c.hostile(a.owner, 'you')) continue;
      const t = c.eta(a) + Math.max(0, (a.hold || 0) - c.t),
        old = had.includes(a.id);
      if (!(t < (old ? GONE : SOON))) continue;
      if (!old && m && same(m, pl.id)) continue; // still covered: its turn comes when that is over
      near.push(a.id);
      if (!old) to ||= pl;
    }
    if (to) this.start(to, [], near);
    else if (had.length > near.length) m.a = near;
  }
  start(pl, f, a = this.m?.a || this.c.play.before?.a || []) {
    this.finish();
    const c = this.c;
    this.m = { at: c.t, pc: pc(c), name: pl?.name || '', place: pl?.id || '', f, a };
    this.run = text_parts(c);
  }
  // a little more of it. True while there is more to do
  step(ms = 5) {
    if (!this.run) return false;
    const t = performance.now();
    do {
      const r = this.run.next();
      if (!r.done) continue;
      this.run = null;
      this.write(r.value);
      return false;
    } while (performance.now() - t < ms);
    return true;
  }
  finish() {
    if (this.run) this.step(Infinity);
  }
  write(text) {
    const s = this.k.s,
      m = this.m,
      c = this.c;
    c.play.before = null; // the older one is being replaced
    const d = {
      v: 1,
      mode: s.mode,
      seed: s.seed,
      camp: 0,
      camp_text: text,
      sum: this.k.sum(),
      played: s.played,
      saved: s.saved,
      n: s.n,
      cam: this.k.cam(),
    };
    this.done = this.k.g.saves.keep(s.slot, d).then((ok) => {
      if (this.m !== m) return;
      this.m = null;
      if (ok) c.play.before = m;
    });
  }
}
// What a button may offer: { name, mins } or null. fight = the id of a lost fight; without it any (the exile letter)
export function way_back(c, fight) {
  const m = c.full && can_go_back(c.level) && c.play?.before;
  if (!m || (fight !== undefined && !m.f.includes(fight))) return null;
  return { name: m.name, mins: Math.round(Math.max(0, pc(c) - m.pc) / 60) };
}
