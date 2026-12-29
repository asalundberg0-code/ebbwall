// The slow making of the big land, in slices, before a new or a saved game is opened: the land, its trees and finds, the plans of all places, the ways between them.
//   ready_steps(seed, me)   for (const _ of ready_steps(..)) or a few turns in each picture. Everything is kept and found again by the campaign of that seed
// Nothing depends on it: a campaign that finds nothing ready makes the same itself, in one go.
import { bare_steps } from './land.js';
import { plan_steps } from './towns.js';
import { lay_sea, coast_steps } from './waters.js';
import { plan_attack } from './power/ops.js';
import { theft_ahead } from './opening.js';
import { square_ahead } from './trophies.js';
import { Battle } from './battle.js';
import { problems_soon } from './problems.js';
import { sources_now } from './pace.js';
import { known_place } from './fog.js';
import { field_at, has_ways } from './walls.js';

export function* ready_steps(seed, me = 'crown') {
  const land = yield* bare_steps(seed, me);
  lay_sea({ land, sea: { ice: 0, said: 0, shut: {}, jobs: [] } });
  yield;
  yield* coast_steps(land);
  yield* plan_steps(land);
  for (const id of land.places.keys()) {
    land.road_len(id, 'home'); // the way from each place to all others
    yield;
  }
}
// Code that runs for the first time is several times slower: the first war plan of a king took 35 ms, the next ones 5. So some are made while the game opens.
// Plans only look; nothing in the campaign changes.
export function* think_steps(c) {
  if (!c.full) return;
  yield* theft_ahead(c);
  square_ahead(c);
  yield;
  const kings = [...c.lords.values()].filter((l) => l.alive);
  for (const l of kings)
    for (const q of c
      ._list()
      .filter((x) => !x.owner && x.kind !== 'site')
      .slice(0, 3)) {
      plan_attack(c, l.id, q.id);
      yield;
    }
  // the first plan of an attack and its chance, for the plan page
  const seat = c.places.get(c.play?.seat || 'home');
  for (const q of seat
    ? c
        ._list()
        .filter((x) => x.owner && x.owner !== 'you' && x.kind === 'castle' && known_place(c, x.id))
        .sort((a, b) => Math.hypot(a.p.x - seat.p.x, a.p.y - seat.p.y) - Math.hypot(b.p.x - seat.p.x, b.p.y - seat.p.y))
        .slice(0, 2)
    : []) {
    plan_attack(c, 'you', q.id, { way: 'storm' });
    yield;
  }
  // what the pace keeper asks all its sources: they only look
  for (const x of sources_now().values()) {
    x.when(c);
    yield;
  }
  // the first list of what goes wrong, for the first card and the Build drawer
  for (let i = 0; i < 400 && !problems_soon(c); i++) yield;
  yield* fight_ahead(c);
}
// A small fight before your own walls that nobody sees, on a copy of the ground: the first real one took twice as long to begin as the next ones.
function* fight_ahead(c) {
  const pl = c.mine().find((q) => q.kind !== 'site');
  if (!pl || !c.land.window) return;
  const how = has_ways(c.land) ? { off: field_at(c.land, pl, null), seal: true } : null,
    world = c.land.window(pl.p, pl.id, how);
  yield;
  const side = (owner, home, from) => ({ owner, control: 'ai', units: { archer: 12, spear: 12, swords: 6 }, engines: {}, hero: '', from, home }),
    b = Battle.field(
      { full: true, world, place: pl.id, p: { x: pl.p.x, y: pl.p.y }, off: world.off, sides: [side('you', true, 0), side('', false, Math.PI)], seed: 1 },
      true,
    );
  yield;
  if (b.setting) yield* b.setting;
  for (let i = 0; i < 60 && b.over === ''; i++) {
    b.step();
    yield;
  }
}
