// A test player who does only what the steward says: nothing else, and never two things at once.
import { voice, advise, hush, memory } from './steward.js';
export class Follower {
  constructor(o = {}) {
    Object.assign(this, { talk: 'chatty', every: 6, at: 0, done: 0, refused: [], notes: {}, stuck: 0 }, o);
  }
  turn(c, look = null) {
    if (c.t < this.at || c.over === 'lost') return;
    this.at = c.t + this.every;
    const busy = c.fights.some((f) => f.sides?.some((s) => s.owner === 'you')) || false,
      n = voice(c, this.talk, busy);
    if (!n) return;
    if (this.last !== n.id) {
      this.last = n.id;
      this.since = c.t;
      this.notes[n.id.replace(/\d+$/, '')] = (this.notes[n.id.replace(/\d+$/, '')] || 0) + 1;
      look?.(c, n);
    }
    if (n.wait) {
      if (c.t - this.since > 200) {
        hush(c);
        this.last = '';
      }
      return;
    }
    let id = '',
      ok = n.order.length > 0;
    for (const o of n.order) {
      const r = c.do({ ...o, ...(o.army === '$' && { army: id }) });
      if (r.id) id = r.id;
      if (r.ok) this.done++;
      else {
        ok = false;
        this.refused.push(`${n.id} ${o.do} ${r.why}`);
        break;
      }
    }
    if (!ok || c.t - this.since > 60) {
      hush(c);
      this.last = '';
    }
  }
}
