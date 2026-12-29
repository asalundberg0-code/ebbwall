// The guided start: one small thing at a time, done in the real game. The steps are data; what is done is read from the land itself.
// State: c.flags.start = { at, marks, on, t, done, skipped }. Never in the way: it only looks, and lights a button.
import { Defs } from './defs.js';
import { stands, count } from './city.js';
import { RAID, n_many } from './leaf.js';
import { can_raid, raid, raid_army } from './first.js';
import { seat, seat_id } from './seat.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  home = (c) => seat(c);
const have = (c, k) => stands(c, home(c)).n[k] || 0,
  wall = (c) => {
    let l = 0;
    for (const q of c.land.pieces.values()) if (q.kind === 'wall' && !q.dead && q.place === seat_id(c)) l += q.w;
    return Math.floor(l);
  };
const gates = (c) => {
  let n = 0;
  for (const q of c.land.pieces.values()) if (q.kind === 'gate' && !q.dead && q.place === seat_id(c)) n++;
  return n;
};
const men = (c) => {
  const h = home(c);
  let n = count(h.garrison);
  for (const j of h.queue) n += j.n;
  return n;
};
const word = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  num = (n) => word[n] ?? String(n),
  Cap = (s) => s[0].toUpperCase() + s.slice(1);
const price = (k) =>
  Object.keys(H[k].cost)
    .filter((g) => H[k].cost[g])
    .map((g) => `${H[k].cost[g]} ${g}`)
    .join(' and ');
const lacks = (c, cost) => {
  const S = home(c).store,
    k = Object.keys(cost).find((g) => S[g] < cost[g]);
  return k ? `We are ${Math.ceil(cost[k] - S[k])} ${k} short. It is on its way: make time go faster with the arrows at the right.` : '';
};
export const NEED = { woodcutter: 2, farm: 3, house: 7, wall: 25, men: RAID.garrison + 7 };
// the side of the wall the steward proposes, around the place where the gate goes
// Where the first wall may stand: a straight line beside the keep that the rules allow. It is remembered, and looked for again only when something stands in the way.
const LINES = [20, 24, 29].flatMap((r) => [
  [r, -16, r, 16],
  [-r, -16, -r, 16],
  [-16, r, 16, r],
  [-16, -r, 16, -r],
]);
export function side(c) {
  const P = home(c).p,
    S = c.flags.start || {},
    at = (i) => {
      const [a, b, d, e] = LINES[i],
        A = { x: P.x + a, y: P.y + b },
        B = { x: P.x + d, y: P.y + e };
      return { a: A, b: B, gate: { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 } };
    };
  const free = (q) => {
    const v = c.preview({ do: 'build', place: seat_id(c), cmd: { do: 'wall', a: q.a, b: q.b, mat: 'wood', h: 'normal', top: 'plain' } });
    return v.ok || Object.keys(v.cost).length > 0;
  };
  const walls = [...c.land.pieces.values()].filter((q) => q.kind === 'wall' && q.place === seat_id(c) && !q.dead && q.a && q.b);
  if (walls.length) {
    const L = at(S.side || 0),
      near = (q) => Math.hypot((q.a.x + q.b.x) / 2 - L.gate.x, (q.a.y + q.b.y) / 2 - L.gate.y),
      w = walls.sort((x, y) => near(x) - near(y))[0],
      far = near(w) > 7;
    return far ? { ...L, gate: { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 } } : L;
  }
  if (S.side === undefined || !free(at(S.side))) {
    const i = LINES.findIndex((_, n) => free(at(n)));
    S.side = Math.max(0, i);
  }
  return at(S.side);
}

// say: the words now. done: read from the land, or a mark that the screen set. light: what glows. wait: words when it cannot be done yet. ok: words of a button that ends the step.
export const STEPS = [
  {
    id: 'look',
    name: 'Look around',
    say: (c, M) =>
      !M.marks.move
        ? `${home(c).name === 'Home' ? 'This is your home' : `This is ${home(c).name}`}. Hold the mouse button on the grass and pull, and the land moves with you.`
        : 'Good. Now turn the wheel, or slide two fingers, to go closer. People live down there.',
    done: (c, M) => M.marks.move && M.marks.zoom,
    light: () => null,
  },
  {
    id: 'find',
    name: 'A glint',
    say: () => 'See that glint? Somebody lost something, or hid it. Click on it.',
    done: (c, M) => M.marks.find || !c.flags.first?.finds?.some((x) => !x.got),
    light: (c) => {
      const h = home(c).p,
        x = [...(c.flags.first?.finds || [])]
          .filter((q) => !q.got)
          .sort((a, b) => Math.hypot(a.p.x - h.x, a.p.y - h.y) - Math.hypot(b.p.x - h.x, b.p.y - h.y))[0];
      return x ? { at: x.p } : null;
    },
  },
  {
    id: 'wood',
    name: 'Wood',
    say: (c) => `Everything here begins with wood. Build a second woodcutter where the trees are thick. It costs ${price('woodcutter')}.`,
    done: (c) => have(c, 'woodcutter') >= NEED.woodcutter,
    light: () => ({ build: 'woodcutter' }),
    wait: (c) => lacks(c, H.woodcutter.cost),
  },
  {
    id: 'food',
    name: 'Food',
    say: (c) =>
      `${Math.floor(home(c).people)} people eat ${Math.floor(home(c).people)} food a day, and nothing grows in winter. Lay out one more farm on open ground.`,
    done: (c) => have(c, 'farm') >= NEED.farm,
    light: () => ({ build: 'farm' }),
    wait: (c) => lacks(c, H.farm.cost),
  },
  {
    id: 'homes',
    name: 'Homes',
    say: (c) => {
      const n = NEED.house - have(c, 'house');
      return `People move here by themselves when a home stands empty. Build ${n === 1 ? 'one more house' : num(Math.max(1, n)) + ' houses'}. Each has room for ${num(C.house[1])}.`;
    },
    done: (c) => have(c, 'house') >= NEED.house,
    light: () => ({ build: 'house' }),
    wait: (c) => lacks(c, H.house.cost),
  },
  {
    id: 'speed',
    name: 'Time',
    say: () => 'They are building now, and wood takes its time. Make the hours go faster: press 4x.',
    done: (c, M) => M.marks.speed,
    light: () => ({ n: ['speed-4'] }),
  },
  {
    id: 'skip',
    name: 'Skip ahead',
    say: (c, M) =>
      M.marks.skipping
        ? 'Off we go. It stops by itself if anybody needs you.'
        : 'There is a quicker way. Open Skip ahead and choose the next morning.',
    done: (c, M) => M.marks.skip,
    light: () => ({ n: ['skip-morning', 'skip'] }),
  },
  {
    id: 'go',
    name: 'The clock',
    say: () => 'The game is paused, so that you can look around. Press the gold button to go on. Space does the same.',
    done: (c, M) => M.marks.go,
    light: () => ({ n: ['pause'] }),
    off: (c) => c.flags.start.skipped.includes('skip'),
  },
  {
    id: 'mood',
    name: 'How they feel',
    say: (c, M) => {
      const h = home(c);
      return !M.marks.place
        ? `The heart at the top is the mood: ${Math.round(h.mood)} of 100. Click the name ${h.name}, beside it, to see why.`
        : `Each line adds or takes. Above 40, new people come. Tax takes the most: change it and watch, or leave it as it is.`;
    },
    done: (c, M) => M.marks.tax,
    light: (c, M) => (M.marks.place ? { n: ['tax-1', 'tax-2', 'tax-0', 'place'] } : { n: ['place'] }),
    ok: (c, M) => (M.marks.place ? 'I see. Leave the tax' : ''),
    okay: 'tax',
  },
  {
    id: 'wall',
    name: 'A wall',
    say: (c) =>
      wall(c)
        ? `${wall(c)} tiles stand. A wall counts in a fight from ${NEED.wall} tiles on.`
        : 'Now something to stand behind. Press Walls, click one glowing spot, then the other. Wood is quick, and good enough today.',
    done: (c) => wall(c) >= NEED.wall,
    light: (c) => {
      const s = side(c);
      return { tool: 'walls', at: s.a, to: s.b };
    },
    wait: (c) =>
      home(c).store.wood < 60
        ? `A wall eats wood, and we have ${Math.floor(home(c).store.wood)}. Let time run a little faster until there are 60.`
        : '',
  },
  {
    id: 'gate',
    name: 'A gate',
    say: () => 'Now a gate, or we have locked ourselves in. Choose Gates and put it into the wall.',
    done: (c) => gates(c) > 0,
    light: (c) => ({ tool: 'gates', at: side(c).gate }),
    wait: (c) => lacks(c, Defs.GATE.plain.cost || {}),
  },
  {
    id: 'men',
    name: 'Soldiers',
    say: (c) =>
      `We have ${n_many(men(c), 'soldier')}. Raise a few spearmen: ${C.raise.spear.gold} gold and ${C.raise.spear.wood} wood each, and they eat like everybody. ${NEED.men} would let me sleep.`,
    done: (c) => men(c) >= NEED.men,
    light: () => ({ raise: 'spear' }),
    wait: (c) => lacks(c, C.raise.spear),
  },
  {
    id: 'raid',
    name: 'Visitors',
    say: (c) => {
      const a = raid_army(c);
      if (a?.fight) {
        const t = c.t - (c.flags.raid.at || c.t);
        return t < 9
          ? 'There they are. The archers shoot by themselves, and nobody needs to be sent. You may simply watch.'
          : t < 30
            ? 'If you like: click a group of ours, then right-click a robber, and they go for him.'
            : 'Good. If a group runs too far, press Hold and it stays.';
      }
      return a
        ? `${n_many(Cap(num(count(a.units))), 'robber')}, and we have ${num(count(home(c).garrison))}. Stay behind the wall and let them come. Nobody needs to be clever today.`
        : 'Wait. Is that dust on the road?';
    },
    done: (c) => !!c.flags.raid?.won,
    light: (c) => {
      const a = raid_army(c);
      return a && !a.fight ? { at: a.p, foe: 1 } : null;
    },
    off: (c) =>
      !c.flags.raid && !can_raid(c) && men(c) - home(c).queue.reduce((n, j) => n + j.n, 0) >= RAID.garrison && c.t > (c.flags.start?.t || 0) + 60,
  },
];
export const start_of = (c) => (c.flags.start?.on ? c.flags.start : null);
export function start_begin(c) {
  c.flags.start = { on: 1, at: 0, marks: {}, t: Math.round(c.t), t0: Math.round(c.t), done: [], skipped: [], early: [] };
  start_tick(c, true);
  return c.flags.start;
}
export function start_stop(c) {
  const S = (c.flags.start ||= {});
  S.on = 0;
  S.asked = 1;
}
export function start_mark(c, k) {
  const S = start_of(c);
  if (S) S.marks[k] = 1;
}
export function start_skip(c) {
  const S = start_of(c),
    q = S && STEPS[S.at];
  if (!q) return;
  S.skipped.push(q.id);
  step(c, S);
}
function step(c, S) {
  S.at++;
  S.t = Math.round(c.t);
  if (S.at >= STEPS.length) {
    S.on = 0;
    S.over = 1;
    S.asked = 1;
  }
}
// Is the thing done? Then on to the next. What was done before anybody asked is ticked off without a word.
export function start_tick(c, fresh = false) {
  const S = start_of(c);
  let n = 0;
  while (S && S.on && n < 20) {
    const q = STEPS[S.at];
    if (q.off?.(c)) {
      S.skipped.push(q.id);
      step(c, S);
    } else if (q.done(c, S)) {
      (n || fresh ? S.early : S.done).push(q.id);
      step(c, S);
      n++;
    } else break;
  }
  return n;
}
// from the campaign's own clock: only the raid needs it
export function start_second(c) {
  const S = start_of(c);
  if (S && STEPS[S.at].id === 'raid' && !c.flags.raid && c.t > S.t + 6 && can_raid(c)) raid(c);
  start_tick(c);
}
export function start_view(c) {
  const S = start_of(c);
  if (!S) return null;
  const q = STEPS[S.at],
    wait = q.wait?.(c) || '';
  return {
    id: q.id,
    name: q.name,
    n: S.at + 1,
    of: STEPS.length,
    say: q.say(c, S),
    wait,
    light: q.light?.(c, S) || null,
    ok: q.ok?.(c, S) || '',
    okay: q.okay || '',
    ids: STEPS.map((x) => x.id),
  };
}
// said when a step is done, dry but pleased
export const PRAISE = {
  look: 'There. Everybody down there has a name. I have a list.',
  find: 'Finders keepers. That is the law, and I wrote it down.',
  wood: 'Good. He is complaining about his axe already.',
  food: 'That will be a field by autumn.',
  homes: 'Somebody will hear about it on the road, and come.',
  speed: 'Time flies when somebody else does the work.',
  skip: 'See? Hours gone, and nothing burned.',
  go: 'On we go.',
  mood: 'They noticed. They always notice.',
  wall: 'Now that is a wall. My knees feel safer.',
  gate: 'A door. How civilized.',
  men: 'They stand up straight. Mostly.',
  raid: 'They ran! Did you see them run? I beg your pardon. Well done.',
};
// the last words, when it is over
export const start_end = (c) => {
  const S = c.flags.start;
  return `That is most of it. ${S?.skipped?.length ? 'What we left out is in the Guide. ' : ''}I will stand in this corner, and speak up when something matters. You can tell me to be quiet, or talk more, in Settings.`;
};
