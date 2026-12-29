// How long it really is to the next age. No page in it; w = way_to(c) of learn_tab.js.
//   age_time(w)      seconds of play at 1x. Learning grows while you play, so today's pace alone would say far too much
//   grown(s)         the same for any stretch of learning
//   time_words(s)    the same in hours
//   sooner(c, w)     the one thing that shortens it most: { kind, name, less: seconds, go, text } or null
import { learning } from './research.js';
import { opened } from './ages.js';
import { SKIN } from './eras.js';
import { stands } from './city.js';
import { with_one } from './explain.js';
import { Defs } from './defs.js';

// Measured in whole games: with this growth the sum says 200 to 263 minutes at every moment of a first age that takes 210 to 257
const GROWS = 1.2e-4,
  WORTH = 300; // seconds: less than five minutes is no advice
// s: seconds at today's pace. k: so many times today's learning, from now on; the growth to come stays what it was, or a new school would count twice
export const grown = (s, k = 1) => (Number.isFinite(s) ? (Math.sqrt(k * k + 2 * GROWS * s) - k) / GROWS : s);
export const age_time = (w, k = 1) => (w.ok ? 0 : Math.max(grown(w.learn, k), grown(w.first, k) + w.steps));
export function time_words(s) {
  if (!Number.isFinite(s)) return 'paused';
  const m = Math.max(5, Math.round(s / 300) * 5),
    h = Math.floor(m / 60),
    r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${m} min`;
}
export function sooner(c, w) {
  if (!w || w.ok) return null;
  const now = age_time(w),
    all = learning(c),
    many = c._list().filter((q) => q.owner === 'you' && q.kind !== 'site').length > 1;
  let best = null;
  for (const kind of ['scriptorium', 'chapel']) {
    if (!opened(c, kind)) continue;
    for (const pl of c._list()) {
      if (pl.owner !== 'you' || pl.kind === 'site' || pl.siege || (pl.kind === 'village' && kind === 'scriptorium')) continue;
      const more = learning(c, null, (c, q) => (q === pl ? with_one(stands(c, q), kind) : stands(c, q))),
        less = now - age_time(w, more / Math.max(1, all));
      if (less >= WORTH && (!best || less > best.less + 60)) {
        const name = SKIN[kind]?.[c.age - 1] || Defs.HOUSE[kind].name;
        best = { kind, place: pl.id, name, less, go: `at:${pl.id}:build:homes:${kind}`, text: `${/^[aeiou]/i.test(name) ? 'An' : 'A'} ${name.toLowerCase()}${many ? ` in ${pl.name}` : ''}: ${time_words(less)} sooner` };
      }
    }
  }
  return best;
}
