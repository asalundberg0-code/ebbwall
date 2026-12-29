// The soldiers your scholars could open next. No page in it.
//   next_kinds(c, most)   [{ kind, name, role, tech, eta, state, cmd, text }] the kinds of your age that nobody of yours can raise yet: the plain foot soldier first, then the nearest.
//        tech = the invention that opens it, state = 'now' (it, or what comes before it, is studied) | 'row' (it waits in line) | '' , cmd = the order that studies it before all else, null when the line is full
import { n_many } from './leaf.js';
import { ROLES, UNITS, known, row_of } from './units.js';
import { opener_of } from './ages.js';
import { TECH, path_to, times_of } from './research.js';

const LEAST = 60, // seconds: less is never said
  low = (s) => s[0].toLowerCase() + s.slice(1);
export function next_kinds(c, most = 3) {
  const age = c.age_of('you');
  if (!c.full || !c.research || age < 2) return [];
  const R = c.research,
    row = [R.now, ...R.queue].filter(Boolean),
    front = (way) => [...way, ...row.filter((id) => !way.includes(id))], // the line after a press
    L = [];
  for (const kind in UNITS) {
    const r = row_of(kind),
      tech = r.age === age && !known(c, 'you', kind) && opener_of(c, kind);
    if (!tech || !ROLES[r.role]) continue;
    const way = path_to(c, tech),
      eta = times_of(c, row.includes(tech) ? row : front(way))[tech], // what stands before it in line is studied first
      state = way.includes(R.now) && way.every((id) => row.includes(id)) ? 'now' : row.includes(tech) ? 'row' : '';
    L.push({ kind, name: r.name, role: r.role, tech, eta, state, way });
  }
  L.sort((a, b) => (b.role === 'line') - (a.role === 'line') || a.eta - b.eta || (a.kind < b.kind ? -1 : 1));
  return L.slice(0, most).map(({ way, ...x }) => {
    // with all that comes before; if that is too much for the line, as far as it goes
    const cmds = x.state ? [] : [...way].reverse().flatMap((id) => [{ do: 'research', id, first: true }, { do: 'research', id }]),
      m = Math.max(LEAST, x.eta) / 60,
      time = Number.isFinite(x.eta) ? `about ${m < 90 ? `${Math.round(m)} min` : `${n_many(Math.round(m / 6) / 10, 'hour')}`} at 1x` : 'your scholars learn nothing now';
    return { ...x, cmd: cmds.find((q) => (q.first ? front(path_to(c, q.id)).join() !== row.join() : !row.includes(q.id)) && c.preview(q).ok) || null, text: `${x.state ? 'They study' : 'Learn'} ${low(TECH[x.tech].name)}${x.state ? '' : ' first'}, ${time}` };
  });
}
