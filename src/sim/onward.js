// A king's army that has beaten yours in the field does something you see and can answer: it goes on with its attack, takes the nearest thing of yours it can, or goes home.
// Never does it stand about. One line says which, and leads to the place. Whether he can is asked of power/ops.js, as for every attack of his.
import { n_many } from './leaf.js';
import { dist } from './piece.js';
import { count } from './city.js';
import { intel_of, intel_set } from './intel.js';
import { save_key } from './save.js';
import { add_news } from './news.js';

export const ONWARD = { rest: 4, every: 2, tries: 3, far: 170, most: 40 }; // seconds until he decides, between two tries, places he looks at, tiles, seconds until he goes home at the latest
save_key('onward', { fresh: () => [] });
add_news({ onward: { w: 1, cat: 'wars' } });

// c.onward: [{ id: army, t: when he looks again, t0, n: places tried }]
export function onward_from(c, f, win, won) {
  if (!c.full || f.owner[1 - win] !== 'you' || !c.lords.get(f.owner[win])?.alive || f.kind === 'storm' || f.kind === 'sea') return;
  for (const a of won) if (!a.kind && !a.sea && c.armies.has(a.id)) (c.onward ||= []).push({ id: a.id, t: c.t + ONWARD.rest, t0: c.t, n: 0 });
}
const op_with = (c, id) => c.ops?.find((o) => !o.result && o.armies.includes(id));
// Every second, one army at most: planning an attack costs a few thousandths of a second.
export function onward_step(c) {
  if (!c.onward?.length) return;
  c.onward = c.onward.filter((x) => c.armies.has(x.id));
  const x = c.onward.find((q) => c.t >= q.t),
    a = x && c.armies.get(x.id);
  if (!a || a.fight) return;
  const l = c.lords.get(a.owner),
    done = (text, p, kind = 'bad') => {
      c.onward = c.onward.filter((q) => !mates.includes(q));
      if (text) c.tell('onward', text, p, kind);
    },
    late = c.t - x.t0 > ONWARD.most;
  if (!l?.alive) return done('');
  const op = op_with(c, a.id),
    mates = c.onward.filter((q) => q === x || (op && op_with(c, q.id) === op)), // two armies on the same way are one line
    men = `The ${n_many(
      mates.reduce((n, q) => n + count(c.armies.get(q.id).units), 0),
      'man',
      'men',
    )} of ${l.name} who beat you`;
  x.t = c.t + ONWARD.every;
  if (a.path.length || !['camp', undefined].includes(a.order?.do)) {
    const o = a.order || {},
      pl = c.places.get(op && op.kind !== 'fort' && o.do !== 'home' ? op.to : o.place);
    if (o.do === 'home') return done(`${men} turn back and go home.`, a.p, '');
    if (pl)
      return done(
        `${men} ${pl.owner === 'you' ? (op?.kind === 'raid' ? 'come to plunder' : 'march on to') : 'march to'} ${pl.name}.`,
        pl.p,
        pl.owner === 'you' ? 'bad' : '',
      );
    return done(`${men} march on.`, a.p);
  }
  if (op && op.kind !== 'fort') {
    // the attack goes on by itself, after the warning that every attack on you gives (ops.js gathered)
    const q = c.places.get(op.to);
    if (a.order) a.order.why = `They won the fight here. Next they go to ${q.name}.`;
    return done(
      `${men} get ready to ${op.kind === 'raid' ? 'plunder' : op.kind === 'relief' ? 'help' : 'attack'} ${q.name}.`,
      q.p,
      q.owner === 'you' ? 'bad' : '',
    );
  }
  if (!op && !late && x.n < ONWARD.tries && c.hostile(a.owner, 'you')) {
    const q = [...c.places.values()]
      .filter((y) => y.owner === 'you' && dist(y.p, a.p) < ONWARD.far)
      .sort((y, z) => dist(y.p, a.p) - dist(z.p, a.p) || (y.id < z.id ? -1 : 1))[x.n++];
    // his riders have looked at it while the others rested
    if (q && intel_of(c, a.owner, q.id).lvl < 2) intel_set(c, a.owner, q.id, 2);
    if (q)
      return void c.do({
        do: 'op_go',
        by: a.owner,
        to: q.id,
        ...(q.kind === 'village' && { kind: 'raid' }),
        armies: [a.id],
        mode: 'leave',
        start: 'now',
      });
  }
  if (op) c.do({ do: 'op', by: a.owner, id: op.id, what: 'stop' });
  if (a.order?.do !== 'home' && !c._home(a)) return done(`${men} camp there and wait.`, a.p);
}
