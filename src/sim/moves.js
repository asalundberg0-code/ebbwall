// Orders that send an army or a fleet on its way: {do, army} or {do, fleet}.
import { wet } from './fleet.js';
const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why });

export const MOVES_ops = {
  march(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    const b = cmd.to ? c.armies.get(cmd.to) : null;
    if (!pl && !cmd.p && !b) return no('Where to?');
    if (cmd.p && !(Number.isFinite(cmd.p.x) && Number.isFinite(cmd.p.y))) return no('That order has a number missing.');
    if (a.landing) return no('They are landing men.');
    if (a.sea && cmd.p && !pl && !wet(c, cmd.p)) return no('There is no water for ships there.');
    return { ok: true, act: () => c.send(a, { do: 'march', place: pl?.id || '', p: cmd.p, to: b?.id }) };
  },
  patrol(c, cmd, by, pl, a) {
    if (!a) return no('Choose an army.');
    if (a.landing) return no('They are landing men.');
    const P = Array.isArray(cmd.pts) ? cmd.pts : [];
    if (!P.length || P.length > 8) return no('Point at the places they should walk between, eight at most.');
    if (P.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return no('That order has a number missing.');
    const pts = P.map((p) => (a.sea ? wet(c, p) : V(p.x, p.y)));
    if (pts.some((p) => !p)) return no('There is no water for ships there.');
    if (pts.length === 1) pts.unshift(V(a.p.x, a.p.y));
    if (pts.every((p) => dist(p, pts[0]) < 8)) return no('That is too short for a patrol. Point farther away.');
    return {
      ok: true,
      act: () => {
        a.follow = a.join = 0;
        a.camp = a.lies = false;
        a.hold = 0;
        a.order = { do: 'patrol', place: '', p: pts.at(-1), pts, i: P.length === 1 ? 1 : 0, chase: 0 };
        c._walk(a, pts[a.order.i]);
      },
    };
  },
};
