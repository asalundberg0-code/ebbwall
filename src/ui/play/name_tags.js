// Names over the heads: heroes, famous units and the leaders of the other side, in a fight; and on the land your armies that have somebody to be proud of, and the rival when you see them.
// Who gets a name is worked out twice a second, a picture only moves what is there. new NameTags(hud).frame(now)
import { h, ic } from '../dom.js';
import { sees } from '../../sim/fog.js';
import { rival_of } from '../../sim/fame.js';
import { few, folk, pic_of } from '../fight_hud.js';
import { dress } from './heroes.js';

const MOST = 8,
  HIGH = 27, // one name above the other
  FAR = 120; // further away the names would lie over everything
export class NameTags {
  constructor(hud) {
    dress();
    this.hud = hud;
    this.g = hud.g;
    this.c = hud.c;
    this.k = hud.k;
    this.el = h('div.ntags');
    this.L = [];
    this.pool = [];
    this.t = 0;
  }
  frame(n) {
    if (this.el.parentNode !== this.hud.el) this.hud.el.prepend(this.el);
    if (n > this.t) {
      this.t = n + 500;
      this.L = (this.k.fight?.battle ? this.fight(this.k.fight) : this.land()).slice(0, MOST);
      this.write();
    }
    const st = this.g.stage,
      put = []; // what stands already: who comes later goes above it
    this.L.forEach((q, i) => {
      const p = q.at(),
        s = p && st.screen_of(p, q.y),
        show = s && !s.behind && s.x > 0 && s.y > (this.k.fight?.battle ? 126 : 60) && s.x < innerWidth && s.y < innerHeight - 90,
        e = this.pool[i];
      e.style.visibility = show ? '' : 'hidden';
      if (!show) return;
      const w = (e.wide ||= e.firstChild?.offsetWidth || 0) / 2;
      let y = s.y;
      for (const o of put) if (Math.abs(o.x - s.x) < o.w + w + 4 && Math.abs(o.y - y) < HIGH) y = o.y - HIGH;
      put.push({ x: s.x, y, w });
      put.sort((a, b) => b.y - a.y);
      e.style.transform = `translate(${s.x.toFixed(1)}px,${y.toFixed(1)}px)`;
    });
  }
  write() {
    while (this.pool.length < this.L.length) {
      const e = h('div.ntag');
      this.pool.push(e);
      this.el.append(e);
    }
    this.pool.forEach((e, i) => {
      const q = this.L[i];
      e.hidden = !q;
      if (!q || e.key === q.t + q.foe + q.pic + q.on) return;
      e.key = q.t + q.foe + q.pic + q.on;
      e.wide = 0;
      e.className = 'ntag' + (q.foe ? ' foe' : '') + (q.go ? ' go' : '') + (q.on ? ' on' : '');
      e.replaceChildren(h('span', q.go ? { 'data-n': 'tag-enemy', onclick: () => this.hud.follow(q.go) } : {}, ic(q.pic, 17), q.t));
    });
  }
  fight(f) {
    const b = f.battle,
      c = this.c,
      out = [];
    if (b.over !== '') return out;
    for (const s of [b.you, 1 - b.you])
      for (const x of Object.values(b.heroes?.[s] || {}))
        if (x.name && x.state === 'well' && b.act[x.i] < 9)
          out.push({ t: x.name, foe: s !== b.you, pic: 'crownlord', y: 2.6, at: () => this.k.fight && this.k.world({ x: b.px[x.i], y: b.py[x.i] }) });
    // whom you have chosen, and the few that are hard to find among many men
    const S = this.k.sel,
      own = b.groups.filter((g) => g.side === b.you && g.alive > 0 && !g.quit && !g.engine && g.state !== 'rout' && !g.kind.startsWith('hero_')),
      on = own.filter((g) => S.has(g.id));
    for (const g of [...(on.length < 4 ? on : []), ...own.filter((g) => few(g) && !(on.length < 4 && S.has(g.id)))])
      out.push({ t: folk(g.kind).replace(/^./, (x) => x.toUpperCase()), foe: false, on: S.has(g.id), pic: pic_of(g), y: 3.4, at: () => this.k.fight && this.k.world(g.p) });
    const hosts = [...(f.a?.[b.you] || []).map((id) => c.armies.get(id)), b.you === 0 && f.place ? c.places.get(f.place) : null];
    for (const a of hosts)
      for (const k in a?.names || {}) {
        if (out.some((q) => q.kind === k)) continue;
        const g = b.groups
          .filter((g) => g.side === b.you && g.kind === k && g.alive > 0 && !g.quit && g.state !== 'rout')
          .sort((x, y) => y.alive - x.alive)[0];
        if (g) out.push({ t: a.names[k], kind: k, foe: false, pic: 'flag', y: 4.2, at: () => this.k.fight && this.k.world(g.p) });
      }
    return out;
  }
  land() {
    const c = this.c,
      out = [];
    if (this.g.stage.cam.dist > FAR) return out;
    for (const a of c.armies.values())
      if (a.owner === 'you' && !a.fight) {
        const x = c.heroes.get(a.hero)?.name,
          u = Object.values(a.names || {})[0];
        if (x || u) out.push({ t: [x, u].filter(Boolean).join(' and the '), foe: false, pic: x ? 'crownlord' : 'flag', y: 4, at: () => a.p });
      }
    // what stands before a place of yours and waits for your word
    for (const s of c.play?.sights || []) {
      const q = c.places.get(s.place);
      if (q) out.push({ t: s.name, foe: false, pic: 'flag', y: 7, at: () => q.p, go: `place:${s.place}:sight` });
    }
    const m = rival_of(c),
      A = m?.army && c.armies.get(m.army);
    if (A && !A.fight && sees(c, 'you', A.p)) out.push({ t: m.name, foe: true, pic: 'crownlord', y: 4, at: () => A.p, go: c.nemesis?.who === m.lord ? 'world:kings:enemy' : '' });
    return out;
  }
}
