// The World Net of the modern age wants five cities of a kind in three regions. Which are ready, and which is the nearest to being the next one: read by projects.js, the line on top, the page of the age and the council.
// It leans on tables and rules of cities alone, so that the council may read it while projects.js is still being loaded.
import { AGE } from './ages/all.js';
import { Defs } from './defs.js';
import { stands } from './city.js';
import { built, room_for } from './realm.js';
import { tier_of } from './upgrade.js';
import { SCHOOL_BLOCKS, block_word, ground_key, learn_way, to_city } from './districts.js';
import { opened } from './ages.js';

const own = (c) => c._list().filter((q) => q.owner === 'you'),
  by_people = (a, b) => b.people - a.people || (a.id < b.id ? -1 : 1);
export const learns = (c, pl, n) => Object.keys(stands(c, pl).n).some((k) => LEARNS[k] >= n) || learn_blocks(c, pl) >= 4;
export const LEARNS = {};
for (const A of AGE) for (const b of A.buildings) if (b.fx.learn) LEARNS[b.id] = b.fx.learn;
const learn_blocks = (c, pl) =>
  (c.districts || []).reduce(
    (n, d) => n + (d.place === pl.id && d.kind === 'learning' ? (d.blocks || []).filter((_, i) => d.fill?.[i] >= 1).length : 0),
    0,
  );

// Is there ground for this building in the place? Looked at again only when something on the land has changed.
const grounds = new WeakMap();
function fits(c, q, kind) {
  if (q.siege || !opened(c, kind)) return true; // nobody can say it now
  const M = grounds.get(c) || grounds.set(c, new Map()).get(c),
    key = kind + ground_key(c, q),
    was = M.get(q.id);
  if (was?.key === key) return was.ok;
  const ok = !!c.spot(q, kind, { inner: 7, tries: 120 });
  M.set(q.id, { key, ok });
  return ok;
}

// The cities of a network, from the first day of its age: which are ready, and what is nearest to being the next one.
// { ready, of, lands, regions, rows: [{ id, name, ok, text, go }], next: a row that is not ready or null }     text: what is missing there. go: the button that brings it
export function net_view(c) {
  const A = AGE[c.age_of('you') - 1].project;
  if (A.kind !== 'network') return null;
  const P = c.projects?.you?.id === A.id ? c.projects.you : null,
    W = A.where,
    school = Object.keys(LEARNS).find((b) => LEARNS[b] >= W.learn && Defs.HOUSE[b]?.age === c.age_of('you')),
    used = P?.done ? null : (P?.spots || []).map((s) => s.place),
    L = own(c).filter((q) => q.kind !== 'site');
  if (!used || !school) return null;
  const big = (q) => tier_of(q) >= W.tier,
    taught = (q) => learns(c, q, W.learn),
    fine = (q) => used.includes(q.id) || (big(q) && taught(q)),
    full = (q) => !taught(q) && ((room_for(q) && built(c, q) >= room_for(q)) || (big(q) && !fits(c, q, school))),
    laid = (q) => (c.districts || []).reduce((n, d) => n + (d.place === q.id && d.kind === 'learning' ? d.blocks.length : 0), 0),
    soon = (q) => laid(q) >= SCHOOL_BLOCKS && !taught(q); // its learning blocks are painted and being built
  // the best five of those that are ready: new regions first
  const good = [],
    seen = new Set(),
    pool = L.filter(fine).sort((a, b) => used.includes(b.id) - used.includes(a.id) || by_people(a, b));
  while (good.length < W.hubs) {
    const left = W.hubs - good.length,
      must = W.regions - seen.size >= left,
      q = pool.find((q) => !good.includes(q) && (used.includes(q.id) || !seen.has(q.region))) || (must ? null : pool.find((q) => !good.includes(q)));
    if (!q) break;
    good.push(q);
    seen.add(q.region);
  }
  const must = W.regions - seen.size >= W.hubs - good.length,
    // how near a place is to being the next: a city that lacks a park alone, then the people. A full village must take something down first, a siege comes before everything, a new region is welcome
    near = (q) => (big(q) ? 1e6 : 0) + (q.siege ? -2e6 : 0) + (full(q) ? (big(q) ? -5e5 + laid(q) * 1e4 : -80) : 0) + (seen.has(q.region) ? 0 : 50) + q.people,
    row = (q) => {
      const o = { id: q.id, name: q.name, ok: false };
      if (big(q)) {
        const W = learn_way(c, q);
        if (W && soon(q))
          return { ...o, soon: 1, text: `is building its learning blocks: ${W.full} of ${W.of} are full`, more: 'Four full learning blocks count like a science park. They need free hands.', go: `at:${q.id}:build:districts` };
        if (!full(q)) return { ...o, text: 'needs a science park', go: `at:${q.id}:build:${school}` };
        const n = W && (W.free.length ? 'free' : W.turn.length ? 'turn' : '');
        if (!n) return { ...o, text: 'has no room for a science park, and one building must go to make room', go: `at:${q.id}:tool:remove` };
        return {
          ...o,
          paint: n,
          kind: W.kinds[0],
          text: `has no room for a science park. ${n === 'free' ? 'Paint a learning block there' : `Turn ${block_word(W.kinds[0])} into a learning block there`}: ${W.laid} of ${W.of}`,
          more: `${W.of} full learning blocks count like a science park. ${q.name} has ${W.laid}.`,
          go: `at:${q.id}:build:districts:learning`,
        };
      }
      const x = to_city(c, q, true),
        n = `has ${Math.floor(q.people)} of ${x.need} people`;
      return { ...o, text: n + (taught(q) ? '' : full(q) ? ' and needs a science park in place of another building' : ' and needs a science park'), more: x.text, go: x.go ? `at:${q.id}:${x.go}` : `why:people:${q.id}` };
    },
    rest =
      good.length < W.hubs
        ? L.filter((q) => !fine(q) && (!must || !seen.has(q.region)))
            .sort((a, b) => near(b) - near(a) || by_people(a, b))
            .slice(0, Math.max(3, W.hubs - good.length))
            .map(row)
        : [];
  return {
    ready: good.length,
    of: W.hubs,
    lands: seen.size,
    regions: W.regions,
    far: must && good.length < W.hubs, // the next one must lie in a region that is not in the net yet
    rows: [...good.map((q) => ({ id: q.id, name: q.name, ok: true, text: used.includes(q.id) ? 'is in the net' : 'is ready', go: '' })), ...rest],
    next: (good.length + rest.filter((x) => x.soon).length < W.hubs && rest.find((x) => !x.soon)) || rest[0] || null,
  };
}
