// The first half hour (docs/full/play.md 9.2). One small thing after another, done in the real game, and a thief with a face. Then the first siege.
// STEPS is the story. A step: { id, wait, late, short, start(c, x), done(c, x), end(c, x, late), line(c, x) }
//   wait = seconds of quiet before it, late = seconds after which it goes on by itself, short = also told to whoever knows the game
//   line = what stands at the top of the screen: { say, go | cmd | tool, light: [names of buttons], at, to, foe }, or null
// State: c.play.open = { at, t, on, short, x }. at = which step, t = when it begins or began, x = what happened. Nothing here waits for ever.
//   opening_line(c)     the line now, with id and n; null = the opening has nothing to say
//   opening_sack(c, pl, a)   campaign.js asks: robbers have won your home. true = they plunder it and go, the story goes on
//   opening_keeps(c, id)     power/brain.js asks: the castle of your first siege, which no king may take yet
//   order open { what: 'seen' | 'later' | 'all' }   the pictures are over; leave this step out; end the opening and take what it would have given
import { lodge } from './muster.js';
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { count, stands } from './city.js';
import { on_slot, power_event } from './slots.js';
import { ask_player, add_ask } from './decide.js';
import { add_aims } from './aims.js';
import { add_news } from './news.js';
import { first_siege, place } from './atlas.js';
import { hard } from './difficulty.js';
import { TECH, best_research, has } from './research.js';
import { KINGDOMS } from './power/kingdoms.js';
import { feel_add2, meet, rel } from './power/relations.js';
import { reveal, sees } from './fog.js';
import { choices_of } from './council/members.js';
import { open_row } from './council/jobs.js';
import { seat, seat_id } from './seat.js';
import { beat, add_source } from './pace.js';
import { plan_attack, road_before, op_at, op_view } from './power/ops.js';
import { known } from './war.js';
import { war_of } from './power/wars.js';
import { far_battle, far_plus } from './far.js';
// the same count of a camp that the planning page shows: exact once somebody has counted them, else "About"
const said = (c, q) => {
  const K = known(c, q);
  return K.sure ? String(K.n) : `About ${K.n}`;
};
export { opening_sack, opening_keeps } from './opening_home.js';

const DAY = Defs.CITY.day,
  H = Defs.HOUSE,
  V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  no = (why) => ({ ok: false, why }),
  mid = (g) => V((g.a.x + g.b.x) / 2, (g.a.y + g.b.y) / 2);

// ---------------------------------------------------------------- small questions
const P = (c, id) => (id ? c.places.get(id) : null),
  thief = (c) => KINGDOMS[c.me].near[0],
  king = (c) => c.who(thief(c)),
  he = (c) => (c.lords.get(thief(c))?.leader?.sex === 'f' ? 'She' : 'He'),
  low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  have = (c, kind) => stands(c, seat(c)).n[kind] || 0,
  give = (c, goods) => {
    for (const k in goods) seat(c).store[k] = Math.max(0, seat(c).store[k] + goods[k]);
  },
  join = (c, units) => {
    const g = seat(c).garrison;
    for (const k in units) g[k] = (g[k] || 0) + units[k];
  },
  asked = (c, x, kind) => !!x[kind + '_q'] && !c.asks.some((q) => q.id === x[kind + '_q']) && !c.play.wait.some((q) => q.id === x[kind + '_q']),
  letter = (c, x, kind, q) => {
    x[kind + '_q'] = ask_player(c, { kind, size: 3, never: true, ttl: 150, ...q });
    x.again = x[kind + '_q'] ? null : { kind, q }; // no room: opening_step tries again
  },
  unanswered = (c, x, kind) => {
    const q = c.asks.find((q) => q.id === x[kind + '_q']);
    return q ? `now-ask-${q.id}` : '';
  };
export const men_of = (c) => {
  let n = 0;
  for (const q of c._list()) if (q.owner === 'you') n += count(q.garrison);
  for (const a of c.armies.values()) if (a.owner === 'you') n += count(a.units);
  return n;
};
const night = (c) => c.hour > 19 || c.hour < 6;
const at_home = (c) => count(seat(c).garrison) - (seat(c).garrison.mason || 0);
const road = (c, a, b) => {
  const w = c.way(a, b, 'you');
  let n = 0;
  for (let i = 1; i < w.length; i++) n += dist(w[i - 1], w[i]);
  return w.length ? n : Infinity;
};
// the hole in the wall: shut when wood stands along most of it
export function gap_shut(c) {
  const g = c.play.open.x.gap;
  if (!g) return true;
  const m = mid(g),
    len = dist(g.a, g.b);
  let w = 0;
  for (const q of c.land.of_place(seat_id(c))) if (!q.dead && (q.kind === 'wall' || q.kind === 'gate') && dist(q.p, m) < len / 2) w += q.w;
  return w >= len - 2.5;
}
const WALL = (g) => ({ do: 'wall', a: { ...g.a }, b: { ...g.b }, mat: 'wood', h: 'normal', top: 'plain' });

// ---------------------------------------------------------------- bands of robbers in his pay
// They come out of the country on his side, walk to a place of yours and storm it. far = tiles they start away
function band_way(c, x, to, far) {
  const from = place(c, thief(c)).p,
    aim = Math.atan2(from.x - to.p.x, from.y - to.p.y),
    door = to.id === seat_id(c) && x.gap && !gap_shut(c) ? mid(x.gap) : null;
  let p = null,
    path = [],
    keep = null,
    short = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = aim + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.26,
      r = far * (1 - (i % 4) * 0.16),
      q = V(to.p.x + Math.sin(a) * r, to.p.y + Math.cos(a) * r);
    if (Math.abs(q.x) > c.land.HALF - 8 || Math.abs(q.y) > c.land.HALF - 8 || c.land.ground_at(q) > 1) continue;
    path = c.way(q, door || c.gate_of(to, q, 'robbers'), 'robbers');
    if (!path.length) continue;
    // not the long way round over some bridge: the first that is near enough, else the shortest
    const n = path.reduce((n, v, i) => n + (i ? dist(path[i - 1], v) : 0), 0);
    if (n > far * 1.35 && !(n < short)) continue;
    short = n;
    keep = { q, path };
    if (n <= far * 1.35) break;
  }
  if (keep) ({ q: p, path } = keep);
  return { p, path };
}
function band(c, x, units, to, far, name = 'Raiders') {
  const { p, path } = band_way(c, x, to, far);
  if (!p) return 0;
  const id = c.next++;
  c.armies.set(id, {
    ...{ id, owner: 'robbers', name, units: { ...units }, engines: {}, making: null, plans: [], hero: '' },
    ...{ p, q: { ...p }, path, order: { do: 'storm', place: to.id }, food: 9, camp: false, fight: 0, speed: 1.6, seen: true },
    ...{ warned: to.id, warned_t: c.t - 61, hold: 0, safe: 0, follow: 0, join: 0, loot: null, from: '', born: c.t },
    ...{ vet: {}, names: {}, gear: { weapon: 0, armour: 0 }, supply: 1, fed: 0.5 },
  });
  return id;
}
const some = (c, n) => {
  const m = Math.max(4, Math.round(n * hard(c).robbers)),
    b = Math.floor(m / 4);
  return { raider: m - b, bowman: b };
};
// still on their way or fighting?
const coming = (c, id) => {
  const a = c.armies.get(id);
  return a && (a.fight || a.order?.do === 'storm') ? a : null;
};
const drop = (c, id) => {
  const a = c.armies.get(id);
  if (a && !a.fight) c.armies.delete(id);
};

// The first fight is a small real one, not a wait behind a wall. x.bar = the gate whose old bar gave way under their axes; x.turn = your men ran at them there by your order. Then they run for good as soon as they waver; without it they come once more.
const BAR = 11; // seconds under their axes
function raid_goes(c, x) {
  const f = c.fights.find((f) => f.a[1].includes(x.raid) && !f.wait && f.far?.n > 0);
  if (!f || x.fled) return;
  const b = far_battle(c, f);
  if (b.over !== '') return;
  if (!x.bar) {
    const q = [...b.w.pieces.values()].find((q) => q.kind === 'gate' && !q.dead && b.t - (b._hit_t.get(q.id) ?? -9) < 3);
    x.hack = (x.hack || 0) + (q ? 1 : 0);
    if (!q || x.hack < BAR) return;
    x.bar = q.id;
    return void far_plus(c, f, { hit: { piece: q.id, share: 1, by: 'axe' } });
  }
  const foe = b.groups.filter((g) => g.side === 1),
    left = foe.reduce((n, g) => n + g.alive, 0),
    out = (g) => g.side === 0 && g.by === 'you' && g.alive > 0 && ['attack', 'charge'].includes(g.order?.do) && foe.some((e) => e.alive && dist(e.p, g.p) < 6);
  if (b.groups.some(out)) x.turn = 1;
  if (left > 0 && left < b._first * (x.turn && foe.some((g) => g.state === 'back') ? 0.85 : 0.62)) {
    x.fled = 1;
    far_plus(c, f, { leave: 1 });
  }
}

// ---------------------------------------------------------------- the letters
const ask_men = 'open_men',
  RAIDER = 'open_raider',
  LEARN = 'open_learn',
  VILLAGE = 'open_village',
  KING = 'open_king',
  NAME = 'open_name',
  FARMS = 'open_farms';
const X = (c) => c.play.open.x;
add_ask(RAIDER, {
  answer(c, q, o) {
    X(c).raider = o.id;
    if (o.id === 'talk') {
      join(c, { archer: 2 });
      c.tell('open', 'He talked. Two of his friends have left the robbers: 2 archers more in your guard.', seat(c).p, 'good', 1);
    }
    if (o.id === 'work') seat(c).people += 1;
    if (o.id === 'go') feel_add2(c, thief(c), 'you', 'spared', 'You let his man go', 4);
  },
});
add_ask(ask_men, { answer: (c, q, o) => void (X(c).men = o.id) });
add_ask(LEARN, { answer: (c, q, o) => void (X(c).learn = o.id) });
add_ask(VILLAGE, {
  gone: (c, q) => P(c, q.x.at)?.owner !== '',
  answer(c, q, o) {
    const v = P(c, q.x.at);
    X(c).deal = o.id;
    if (o.id === 'food') v.feel = 45;
    if (o.id === 'road') {
      v.feel = Math.max(v.feel, 30);
      give(c, { gold: 45 });
    }
    if (o.id === 'threat') comes_over(c, v, 30);
  },
});
add_ask(KING, {
  answer(c, q, o) {
    const t = thief(c),
      x = X(c);
    x.king = o.id;
    if (o.id === 'pay') {
      for (const [a, b] of [
        [t, 'you'],
        ['you', t],
      ])
        rel(c, a, b).truce = c.t + 12 * DAY;
      seat(c).mood = Math.max(5, seat(c).mood - 4);
      const l = c.lords.get(t);
      l.gold = (l.gold || 0) + 80;
    } else feel_add2(c, t, 'you', 'crown', o.id === 'rude' ? 'You laughed at a stolen crown' : 'You would not pay', o.id === 'rude' ? -16 : -8);
    if (o.id === 'rude') {
      const h = seat(c);
      h.joy = Math.min(16, h.joy + 5);
      h.joy_why = 'Your answer to the thief';
    }
  },
});
add_ask(NAME, {
  answer(c, q, o) {
    const x = X(c),
      r = c.house?.ruler;
    x.name = o.id;
    if (r) {
      const s = (c.house2.skills[r] ||= { war: 3, words: 3, works: 3 });
      s[o.id] = Math.min(10, (s[o.id] || 3) + 1);
    }
    if (o.id === 'war') join(c, { spear: 4 });
    if (o.id === 'works') give(c, { wood: 80, stone: 60 });
    if (o.id === 'words') for (const v of c._list()) if (v.kind === 'village' && !v.owner && v.region === c.me) v.feel = Math.min(100, v.feel + 15);
  },
});
add_ask(FARMS, { answer: (c, q, o) => void (X(c).farms = o.id) });
add_news({ cause: { w: 3, cat: 'wars', stop: 'cause' }, open: { w: 2, cat: 'mine', good: 1 }, comes: { w: 2, cat: 'wars', must: 1 } });

function comes_over(c, v, mood) {
  if (v.owner) return;
  const g = { ...v.garrison };
  c._take(v, 'you', null);
  v.garrison = g;
  lodge(c, v); // they keep their houses
  v.rule = 'local';
  v.mood = mood;
  c.count.joined++;
  X(c).joined = v.id;
  c.tell('taken', `${v.name} is yours now: its people, its fields and its ${count(g)} spears.`, v.p, 'good');
}
// {want} of a kind stand there, or they are given
function built(c, kind, want) {
  for (let i = have(c, kind); i < want; i++) {
    const p = c.spot(seat(c), kind, { outer: 60 });
    if (!p) return;
    give(c, H[kind].cost);
    c.do({ do: 'build', place: seat_id(c), hand: 'opening', cmd: { do: 'house', kind, p, angle: 0 } });
  }
}
function close_gap(c) {
  const g = X(c).gap;
  if (!g || gap_shut(c)) return;
  give(c, { wood: 60 });
  const w = seat(c).store.wood,
    r = c.do({ do: 'build', place: seat_id(c), hand: 'opening', cmd: WALL(g) });
  give(c, { wood: r.ok ? Math.max(0, w - seat(c).store.wood) - 60 : -60 });
}
const BUILD = (kind, more, go, say) => ({
  id: kind,
  wait: 2,
  late: 110,
  start: (c, x) => void (x['n_' + kind] = have(c, kind) + more),
  done: (c, x) => have(c, kind) >= x['n_' + kind],
  skip: (c, x) => built(c, kind, x['n_' + kind] ?? have(c, kind) + more),
  line(c, x) {
    const left = x['n_' + kind] - have(c, kind),
      S = seat(c).store,
      lack = Object.keys(H[kind].cost).find((g) => S[g] < H[kind].cost[g]);
    return lack
      ? { say: `${Math.ceil(H[kind].cost[lack] - S[lack])} ${lack} short for the next one. Time brings it: press 4x.`, light: ['speed-4'] }
      : { say: say(left), go, build: kind };
  },
});

// Where the thieves may hide and who is hungry: the nearest places of the region nobody holds
const near_free = (c, h, kind) =>
  c
    ._list()
    .filter((q) => q.owner === '' && q.region === c.me && dist(q.p, h.p) < 260 && q.kind === kind)
    .sort((a, b) => dist(a.p, h.p) - dist(b.p, h.p))
    .slice(0, 5);
const ride_out = (g, h) => V(g.x + (g.x - h.p.x) * 0.35, g.y + (g.y - h.p.y) * 0.35);
// The first step of the story asks for some 17 roads, 50 ms of work: they are searched while the game opens, and the land keeps them. Changes nothing.
export function* theft_ahead(c) {
  const O = c.play?.open;
  if (!O?.on || O.at || O.x.went) return;
  const h = seat(c);
  // first those that are asked for last, the land keeps only the newest
  if (O.x.gap) {
    const { p } = band_way(c, O.x, h, 70);
    yield;
    if (p) c.way(ride_out(mid(O.x.gap), h), { ...p }, 'robbers');
    yield;
  }
  for (const kind of ['site', 'ruin', 'village'])
    for (const q of near_free(c, h, kind)) {
      road(c, h.p, q.p);
      yield;
    }
}

// ---------------------------------------------------------------- the story
export const STEPS = [
  {
    id: 'theft',
    late: 26,
    short: 1,
    start(c, x) {
      const h = seat(c),
        t = thief(c);
      Object.assign(x, { thief: t, castle: first_siege(c) });
      // the nearest ground nobody holds is where they hide; the nearest village is hungry
      const by_road = (kind) =>
          near_free(c, h, kind)
            .map((q) => [road(c, h.p, q.p), q])
            .filter((q) => q[0] < 420)
            .sort((a, b) => a[0] - b[0])[0]?.[1];
      const den = by_road('site') || by_road('ruin'),
        v = by_road('village');
      x.den = den?.id || '';
      x.village = v?.id || '';
      const id = x.gap ? band(c, x, { raider: 6 }, h, 70, 'The thieves') : 0, // before the den changes hands: then the land still knows the roads
        a = c.armies.get(id),
        out = a && ride_out(mid(x.gap), h),
        path = a && c.way(out, { ...a.p }, 'robbers');
      if (den) {
        den.garrison = some(c, 10);
        c._own(den, 'robbers');
      }
      power_event(c, { kind: 'raid', by: t, to: 'you', place: seat_id(c), n: 6, x: { stole: 'crown' } });
      if (c.happen)
        c.happen.robbers = Math.max(c.happen.robbers || 0, 2600); // no others until this is told
      else c.happen = { next: 0, last: '', robbers: 2600, n: 0 };
      // the riders with the crown, on their way out
      if (a) {
        const to = { ...a.p };
        a.p = out;
        a.path = path;
        a.q = { ...a.p };
        a.speed = 3;
        a.safe = c.t + 60;
        a.order = { do: 'camp', place: '', p: to };
        x.riders = id;
      }
    },
    done: (c, x) => !!x.seen,
    end(c, x) {
      drop(c, x.riders);
      c.tell('raid', `${king(c)} has stolen the crown of your house. ${he(c)} wears it in ${KINGDOMS[thief(c)].land}.`, null, 'bad', 1);
    },
    line: () => null,
  },
  {
    id: 'gap',
    late: 75,
    done: gap_shut,
    skip: close_gap,
    end(c, x, late) {
      if (!late) c.tell('open', 'The wall is whole again. The masons breathe out.', mid(x.gap), 'good', 1);
    },
    line: (c, x) => ({
      say: 'They come back tonight. Close the hole in your wall: drag from one light to the other.',
      tool: 'walls',
      at: x.gap.a,
      to: x.gap.b,
    }),
  },
  {
    id: 'raider',
    late: 60,
    start: (c, x) =>
      letter(c, x, RAIDER, {
        text: 'One of the thieves fell off his horse. He sits in your yard with his hands tied and asks for soup.',
        options: [
          { id: 'talk', text: 'Make him talk', help: 'He names two friends who are tired of robbing. You get 2 archers' },
          { id: 'work', text: 'Put him to work', help: 'One more pair of hands. He may run' },
          { id: 'go', text: 'Let him go', help: 'His king hears of it and is a little less angry' },
        ],
      }),
    done: (c, x) => asked(c, x, RAIDER),
    line: (c, x) => ({ say: 'You caught one of them. What should be done with him? Answer on the right.', light: [unanswered(c, x, RAIDER)] }),
  },
  {
    id: 'men',
    wait: 1,
    late: 60,
    start: (c, x) =>
      letter(c, x, ask_men, {
        text: 'They come at nightfall. There is time to train five men before that, no more. Which five?',
        options: [
          {
            id: 'archer',
            text: 'Five archers',
            help: 'They shoot down from the wall',
            cmd: { do: 'raise', place: seat_id(c), kind: 'archer', n: 5 },
          },
          { id: 'spear', text: 'Five spearmen', help: 'They hold a gate, or a hole', cmd: { do: 'raise', place: seat_id(c), kind: 'spear', n: 5 } },
          { id: 'none', text: 'Nobody', help: 'Keep the gold and trust the wall' },
        ],
      }),
    done: (c, x) => asked(c, x, ask_men),
    skip: (c) => join(c, { archer: 5 }),
    line: (c, x) => ({ say: 'Five men can be ready before dark. Archers or spears? Answer on the right.', light: [unanswered(c, x, ask_men)] }),
  },
  BUILD('woodcutter', 1, 'build:woodcutter', () => 'There is light left for work. Everything begins with wood: build a woodcutter near the trees.'),
  BUILD('house', 2, 'build:house', (n) => `People come where a roof is free. Build ${n > 1 ? 'two houses' : 'one more house'}.`),
  {
    id: 'raid',
    late: 260,
    short: 1,
    start(c, x) {
      x.raid = band(c, x, some(c, 16), seat(c), 52);
      const a = c.armies.get(x.raid);
      if (a)
        c.tell(
          'comes',
          `Bells! ${count(a.units)} raiders walk ${night(c) ? 'out of the dark' : 'out of the hills'} toward ${seat(c).name}.`,
          a.p,
          'warn',
        );
    },
    done: (c, x) => !coming(c, x.raid),
    tick: raid_goes,
    skip: (c, x) => drop(c, x.raid),
    end(c, x) {
      drop(c, x.raid);
      const q = x.bar && c.land.pieces.get(x.bar);
      if (q?.dead && !x.sacked) {
        q.dead = false; // the town hangs it again the same evening, with a better bar
        q.hp = q.hp_max;
        c.land.rev++;
        c.land.plan_rev++;
        c.tell('open', 'The gate hangs again, with a new bar of oak.', q.p, 'good');
      }
      // the cross stands on your own map from now on (cross_at), and "Go" leads there
      const den = P(c, x.den),
        map = den?.owner === 'robbers' ? 'a map with a red cross on it. It is on your map now' : '';
      if (map) x.map = 1;
      if (!x.sacked) {
        give(c, { gold: 60 });
        c.tell('open', `They ran, and left a chest: 60 gold${map && `, and ${map}`}.`, map ? den.p : seat(c).p, 'good', map ? 2 : undefined, map ? 'world:map:cross' : undefined);
      } else if (map) c.tell('open', `They dropped ${map}.`, den.p, 'good', 2, 'world:map:cross');
    },
    line(c, x) {
      const a = c.armies.get(x.raid);
      return a?.fight ? null : { say: `${count(a?.units)} raiders come for you. Stay behind the wall and let them come.`, at: a?.p, foe: 1 };
    },
  },
  {
    id: 'guests',
    wait: 6,
    late: 1,
    start(c) {
      seat(c).people += 6;
      c.tell('open', 'Six people come up the road with a cart and a goat. They heard there are roofs here.', seat(c).p, 'good');
    },
    done: () => true,
    line: () => null,
  },
  BUILD('farm', 1, 'build:farm', () => 'More mouths now, and nothing grows in winter. Lay out one more farm on open ground.'),
  {
    id: 'learn',
    wait: 5,
    late: 90,
    start(c, x) {
      const L = [];
      for (const aim of ['food', 'war', 'building', 'wealth', 'learning']) {
        const k = best_research(c, aim, new Set(L));
        if (k && L.length < 3 && c.preview({ do: 'research', id: k }).ok) L.push(k);
      }
      if (!L.length || c.research.now) return void (x[LEARN + '_q'] = -1);
      letter(c, x, LEARN, {
        text: 'Three old people here can read. What should they find out first?',
        options: L.map((k) => ({ id: k, text: TECH[k].name, help: TECH[k].does, cmd: { do: 'research', id: k } })),
      });
    },
    done: (c, x) => asked(c, x, LEARN),
    line: (c, x) => ({ say: 'Three old people here can read. Choose what they find out first.', light: [unanswered(c, x, LEARN)] }),
  },
  {
    id: 'scout',
    wait: 6,
    late: 130,
    off: (c, x) => !x.den || P(c, x.den).owner !== 'robbers',
    done(c, x) {
      const q = P(c, x.den);
      return [...c.armies.values()].some((a) => a.owner === 'you' && dist(a.p, q.p) < 46);
    },
    end(c, x) {
      const q = P(c, x.den);
      reveal(c, q.p, 44, false);
      c.tell(
        'open',
        `The cross is ${q.name}. ${said(c, q)} raiders sit there on your grain, with six people from your village tied up.`,
        q.p,
        'good',
        2, // it stays, and it stops a clock that runs ahead
        'place:' + q.id,
      );
    },
    line(c, x) {
      const q = P(c, x.den),
        out = [...c.armies.values()].some((a) => a.owner === 'you' && a.order?.do === 'explore');
      return out
        ? { say: 'Your scout is on his way to the cross on the map. Meanwhile: build, or raise men.', at: q.p }
        : { say: 'The map shows where they hide. Press here to send a scout.', cmd: { do: 'explore', p: { ...q.p } }, at: q.p };
    },
  },
  {
    id: 'village',
    wait: 8,
    late: 100,
    off: (c, x) => !x.village || P(c, x.village).owner !== '',
    start(c, x) {
      const v = P(c, x.village);
      letter(c, x, VILLAGE, {
        x: { at: v.id },
        p: v.p,
        text: `${v.name} lies on the way. The raiders were there too, and ${Math.round(v.people)} people have nothing to eat. How do you greet them?`,
        options: [
          { id: 'food', text: 'Give 40 food', help: 'They remember it, and will join you soon', cost: { food: 40 } },
          { id: 'threat', text: 'Bow or burn', help: 'They join now, and hate it' },
          { id: 'road', text: 'Offer to trade', help: '45 gold now. They stay free, and may join later' },
        ],
      });
    },
    done: (c, x) => asked(c, x, VILLAGE),
    line: (c, x) => ({
      say: `${P(c, x.village).name} is hungry. Bread, trade or threats? Answer on the right.`,
      light: [unanswered(c, x, VILLAGE)],
      at: P(c, x.village).p,
    }),
  },
  {
    id: 'den',
    wait: 4,
    late: 420,
    short: 1,
    off: (c, x) => !x.den || !['robbers', 'you'].includes(P(c, x.den).owner),
    done: (c, x) => P(c, x.den).owner !== 'robbers',
    end(c, x, late) {
      const q = P(c, x.den);
      if (late || q.owner !== 'you') return void (x.den_left = 1);
      den_open(c, x, q);
    },
    line(c, x) {
      const q = P(c, x.den),
        n = known(c, q).n,
        A = [...c.armies.values()].filter((a) => a.owner === 'you' && a.order?.do !== 'explore'),
        out = A.some((a) => a.order?.place === q.id) || c.ops?.some((o) => o.by === 'you' && o.to === q.id && !o.result);
      if (A.some((a) => a.fight)) return null;
      if (out) return { say: `${on_it(c, q) || `Your men march to ${q.name}`}. Meanwhile build, or press 4x.`, ...(op_at(c, q.id) && { go: 'army:op:' + op_at(c, q.id).id }), at: q.p };
      return at_home(c) < n + 10 && c.preview({ do: 'raise', place: seat_id(c), kind: 'spear', n: 1 }).ok
        ? {
            say: `${said(c, q)} raiders sit in ${q.name}. Raise ${n_many(n + 10 - at_home(c), 'more man', 'more men')} first, then go and get your grain.`,
            go: 'army:raise:home',
            light: ['door-army'],
          }
        : { say: `${said(c, q)} raiders sit in ${q.name} on your grain. Plan your first attack.`, go: 'plan:' + q.id, at: q.p, foe: 1 };
    },
  },
  {
    id: 'king',
    wait: 14,
    late: 120,
    short: 1,
    start(c, x) {
      const t = thief(c);
      meet(c, 'you', t);
      letter(c, x, KING, {
        lord: t,
        stop: 'meet',
        text: `A rider brings a letter from ${king(c)}. "The crown of your house suits me. I wear it at breakfast. Send 80 gold, and I forget that you exist."`,
        options: [
          { id: 'pay', text: 'Pay', help: `${he(c)} leaves you alone for 12 days. Your people are ashamed`, cost: { gold: 80 } },
          { id: 'rude', text: 'Send back a rude drawing', help: `Your people love it. ${he(c)} will not` },
          { id: 'refuse', text: 'Refuse', help: `${he(c)} will send somebody` },
        ],
      });
    },
    done: (c, x) => asked(c, x, KING),
    line: (c, x) => ({ say: `${king(c)} has written to you. Answer the letter on the right.`, light: [unanswered(c, x, KING)] }),
  },
  {
    // what you did with him comes back
    id: 'back',
    wait: 40,
    late: 1,
    start(c, x) {
      const h = seat(c);
      if (x.raider === 'talk') {
        join(c, { scout: 1 });
        c.tell('open', 'The raider who talked wants to stay. He knows every path to his old king. You have a scout now.', h.p, 'good');
      } else if (x.raider === 'work' && c.rnd() < 0.5) {
        const g = Math.min(25, Math.floor(h.store.gold));
        give(c, { gold: -g });
        h.people = Math.max(10, h.people - 1);
        c.tell('raid', `The raider you put to work is gone, and ${g} gold with him. He left the broom.`, h.p, 'bad');
      } else if (x.raider === 'work') {
        h.people += 1;
        h.joy = Math.min(16, h.joy + 4);
        h.joy_why = 'A wedding in the yard';
        c.tell('open', 'The raider you put to work marries the cook. He says he always wanted to be a gardener.', h.p, 'good');
      } else {
        x.warned = 1;
        join(c, { spear: 2 });
        c.tell(
          'open',
          `The raider you let go stands at your gate, with a friend and two spears. "${king(c)} sends more men soon," he says.`,
          h.p,
          'good',
        );
      }
    },
    done: () => true,
    line: () => null,
  },
  {
    // the village that was fed comes over
    id: 'joins',
    wait: 20,
    late: 1,
    start(c, x) {
      const v = P(c, x.village);
      if (v && v.owner === '' && x.deal === 'food') comes_over(c, v, 66);
    },
    done: () => true,
    line: () => null,
  },
  {
    id: 'winter',
    wait: 25,
    late: 120,
    off: (c) => seat(c).food_days >= 9,
    start: (c, x) => void (x.food = seat(c).food_days),
    done: (c, x) => seat(c).food_days >= 9 || seat(c).food_days > x.food + 2.5,
    line: (c) => ({
      say: `Food for ${Math.max(0, Math.floor(seat(c).food_days))} days, and winter is ${Defs.CITY.season} days long. Build a farm or a hunter's hut.`,
      go: 'build:food',
    }),
  },
  {
    id: 'name',
    wait: 10,
    late: 120,
    short: 1,
    start: (c, x) =>
      letter(c, x, NAME, {
        text: 'Around the fires they talk about you. What should your rule be known for?',
        options: [
          { id: 'war', text: 'War', help: 'You lead better in a fight. 4 men join today' },
          { id: 'words', text: 'Words', help: 'Kings listen longer. Every free village near you likes you more' },
          { id: 'works', text: 'Works', help: 'You build better. 80 wood and 60 stone today' },
        ],
      }),
    done: (c, x) => asked(c, x, NAME),
    line: (c, x) => ({ say: 'Your people want to know what you stand for. Answer on the right.', light: [unanswered(c, x, NAME)] }),
  },
  {
    // the price of your answer to the king
    id: 'column',
    wait: 30,
    late: 420,
    start(c, x) {
      const mine = c._list().filter((q) => q.owner === 'you' && q.id !== seat_id(c)),
        to = P(c, x.joined)?.owner === 'you' ? P(c, x.joined) : mine.find((q) => q.kind === 'village') || mine[0] || seat(c),
        paid = x.king === 'pay',
        n = to.id === seat_id(c) ? (paid ? 9 : 16) : Math.min(paid ? 10 : 24, Math.max(6, count(to.garrison) + (paid ? -2 : 4)));
      x.target = to.id;
      x.column = band(c, x, some(c, n), to, 165);
      const a = c.armies.get(x.column);
      if (!a) return;
      c.tell(
        'comes',
        paid
          ? `Word goes around that you pay. ${n_many(count(a.units), 'robber wants', 'robbers want')} their share, and walk to ${to.name}.`
          : `${n_many(count(a.units), 'man', 'men')} without a banner walk to ${to.name}. Everybody knows whose they are.`,
        a.p,
        'warn',
      );
    },
    done: (c, x) => !coming(c, x.column),
    skip: (c, x) => drop(c, x.column),
    end(c, x) {
      drop(c, x.column);
      const to = P(c, x.target);
      if (!x.column || to.owner !== 'you') return;
      give(c, { gold: 50 });
      c.tell('open', `${to.name} stands. ${king(c)} has lost good men, and you found 50 gold on them.`, to.p, 'good');
    },
    line(c, x) {
      const a = c.armies.get(x.column),
        to = P(c, x.target);
      if (!a || a.fight) return null;
      const g = count(to.garrison),
        n = count(a.units);
      return {
        say: `${n_many(n, 'man', 'men')} march on ${to.name}, ${g} guard it. ${g >= n * 1.3 ? 'That should do.' : 'Send help, or give it up.'}`,
        go: 'place:' + to.id,
        at: a.p,
        foe: 1,
      };
    },
  },
  {
    id: 'farms',
    wait: 12,
    late: 120,
    short: 1,
    start(c, x) {
      open_row(c, 'food');
      const L = choices_of(c, 'food').slice(0, 2);
      if (!L.length) return void (x[FARMS + '_q'] = -1);
      letter(c, x, FARMS, {
        text: 'The place has grown. Somebody should look after the farms every day. It can be you.',
        options: [
          ...L.map((m, i) => ({
            id: 'm' + i,
            text: m.name,
            help: `${m.line || ''} Skill ${m.skill ?? '?'} of 10`.trim(),
            cmd: { do: 'open', what: 'farms', who: m.id },
          })),
          { id: 'me', text: 'I do it myself', help: 'Nobody builds or changes anything without you' },
        ],
      });
    },
    done: (c, x) => asked(c, x, FARMS),
    line: (c, x) => ({ say: 'Who looks after the farms? You can change it under Kingdom, Council.', light: [unanswered(c, x, FARMS)] }),
  },
];
const LIST = { 0: STEPS, 1: STEPS.filter((s) => s.short) },
  steps = (c) => LIST[c.play.open.short ? 1 : 0];

// whoever knows the game gets at once what the other steps give
function short_start(c, x) {
  join(c, { archer: 5 });
  built(c, 'woodcutter', have(c, 'woodcutter') + 1);
  built(c, 'house', have(c, 'house') + 2);
  built(c, 'farm', have(c, 'farm') + 1);
  seat(c).people = Math.max(60, seat(c).people);
  const v = P(c, x.village),
    id = best_research(c, 'food'),
    R = c.research;
  if (v && !v.owner) v.feel = Math.max(45, v.feel);
  if (id && !R.now) {
    c.do({ do: 'research', id, hand: 'opening' });
    if (R.now) R.points = Math.max(R.points, 12);
  }
  x.raider = 'talk';
}

function go_on(c, late) {
  const O = c.play.open,
    s = steps(c)[O.at];
  O.x.went = 0;
  s.end?.(c, O.x, late);
  O.at++;
  const n = steps(c)[O.at];
  O.t = Math.round(c.t) + (n?.wait || 0);
  if (!n) finish(c);
}
function finish(c, now = false) {
  const O = c.play.open;
  if (!O.on) return;
  // one castle a second is looked at: two war plans in one step were 20 ms
  const todo = !now && near_castles(c).find((x) => O.x.weighed?.[x.id] === undefined);
  if (todo) return void ((O.x.weighed ||= {})[todo.id] = reckon(c, todo));
  const q = easiest(c, O.x.weighed) || place(c, O.x.castle);
  delete O.x.weighed;
  O.on = 0;
  if (q) O.x.castle = q.id;
  O.x.over = Math.round(c.t);
  drop(c, O.x.riders);
  open_row(c, 'food');
  beat(c, 'open');
  if (q && q.owner !== 'you') {
    c.play.aims = c.play.aims.filter((a) => a.group !== 'world');
    c.play.aims.push({ group: 'world', id: 'first_siege', x: { id: q.id, t0: Math.round(c.t) }, from: 0 });
    O.x.oath = q.id;
    c.tell('cause', `${q.name} swore to follow your mother, and has forgotten it. You wrote to its headman. He laughed so loud that they heard it here.`, q.p, 'bad');
  }
}

// Behind the door of their hiding place: your grain and the six, whether there was a fight or not, and however late you come
function den_open(c, x, q) {
  if (x.den_free) return;
  x.den_free = 1;
  x.den_left = 0;
  give(c, { food: 120 });
  seat(c).people += 6;
  c.tell('open', `Your 120 grain is back, and six people walk home. They sat tied up in ${q.name}. In the chest lies a letter: ${king(c)} paid for all of it.`, q.p, 'good', 2, 'place:' + q.id);
}
// campaign.js _take: the story had gone on, but the six still sat there
export function den_taken(c, pl) {
  const x = c.play?.open?.x;
  if (x?.den === pl.id && x.den_left && pl.owner === 'you') den_open(c, x, pl);
}
// do six of your people sit there, tied up?
export const den_holds = (c, id) => {
  const x = c.play?.open?.x;
  return !!x && x.den === id && !x.den_free && P(c, id)?.owner === 'robbers';
};
// the red cross on the robbers' map: their hiding place, until it is taken
export function cross_at(c) {
  const x = c.play?.open?.x,
    q = x?.map ? P(c, x.den) : null;
  return q?.owner === 'robbers' ? q : null;
}
// why you would fight for this place, in one line, or ''
export function why_war(c, pl) {
  const x = c.play?.open?.x;
  if (!pl?.owner && x?.castle === pl?.id && x?.over) return 'they swore to follow your mother, and laughed at your letter';
  const t = pl?.owner && pl.owner !== 'you' ? war_of(c, 'you', pl.owner)?.why?.text : '';
  return t ? t.charAt(0).toLowerCase() + t.slice(1).replace(/\.$/, '') : '';
}
const RAID_FROM = 112, // the first raid does not come before dusk
  DUSK = 128, // ... and what was to be built before it does not keep them away any longer
  mine_fights = (c) => c.fights.some((f) => f.owner.includes('you'));
export function opening_step(c, dt = 1) {
  const O = c.play?.open;
  if (!O || c.over === 'lost') return;
  if (!O.on) return castle_step(c, O.x);
  for (let i = 0; i < 4 && O.on; i++) {
    const s = steps(c)[O.at];
    if (!s) return finish(c);
    if (c.t < O.t || (s.id === 'raid' && !O.short && c.t < RAID_FROM)) return;
    if (!O.x.went) {
      if (s.off?.(c, O.x)) {
        O.x.went = 1;
        O.at++;
        O.x.went = 0;
        O.t = Math.round(c.t) + (steps(c)[O.at]?.wait || 0);
        continue;
      }
      O.x.went = 1;
      O.t = Math.round(c.t);
      if (s.id === 'theft' && O.short) close_gap(c); // before the riders are there: nobody builds beside an enemy
      s.start?.(c, O.x);
      if (s.id === 'theft' && O.short) short_start(c, O.x);
      if (s.late > 1) return;
    }
    if (mine_fights(c)) O.t += dt; // nobody is hurried in a fight
    if (O.x.again) letter(c, O.x, O.x.again.kind, O.x.again.q);
    s.tick?.(c, O.x);
    if (s.done(c, O.x)) go_on(c, false);
    else if (['woodcutter', 'house'].includes(s.id) && c.t >= DUSK) go_on(c, true); // they said tonight, so tonight it is
    else if (c.t - O.t >= s.late) go_on(c, true);
    else return;
  }
}
on_slot('opening_step', opening_step);

export function opening_line(c) {
  const O = c.play?.open,
    s = O?.on && steps(c)[O.at];
  if (!s) return null;
  const l = O.x.went ? s.line(c, O.x) : null;
  if (l) return { id: 'open_' + s.id, step: s.id, n: O.at + 1, of: steps(c).length, ...l, light: (l.light || []).filter(Boolean) };
  if (s.id === 'theft' || mine_fights(c)) return null;
  // between two steps: what all of it is for. Never an aim nobody has explained yet
  const say =
    s.id === 'raid'
      ? 'The sun goes down. They will come soon. Look at your wall.'
      : `${king(c)} wears your crown in ${KINGDOMS[thief(c)].land}. Grow strong, and fetch it.`;
  return {
    id: 'open_wait',
    step: 'wait',
    n: O.at + 1,
    of: steps(c).length,
    say,
    light: [],
    ...(s.id === 'raid' ? { at: { ...seat(c).p } } : { go: 'world:kings:' + thief(c) }),
  };
}
// this step is left out: what it would have given is given
export function opening_skip(c, all = false) {
  const O = c.play?.open;
  if (!O?.on) return false;
  do {
    const s = steps(c)[O.at];
    if (!s) break;
    if (!O.x.went) {
      if (s.id === 'theft') s.start(c, O.x);
      O.x.went = 1;
    }
    const kind = 'open_' + ({ den: '', scout: '' }[s.id] ?? s.id),
      q = c.asks.find((q) => q.id === O.x[kind + '_q']) || c.play.wait.find((q) => q.id === O.x[kind + '_q']);
    if (q) {
      c.asks = c.asks.filter((y) => y !== q);
      c.play.wait = c.play.wait.filter((y) => y !== q);
    }
    if (s.skip && !s.done(c, O.x)) s.skip(c, O.x);
    if (all && ['guests', 'joins', 'back'].includes(s.id)) s.start(c, O.x);
    const quiet = ['raid', 'column', 'den', 'scout'].includes(s.id) && !s.done(c, O.x);
    if (quiet) {
      if (s.id === 'den') O.x.den_left = 1;
      O.x.went = 0;
      O.at++;
      O.t = Math.round(c.t) + (steps(c)[O.at]?.wait || 0);
      if (!steps(c)[O.at]) finish(c);
    } else go_on(c, true);
  } while (all && O.on && steps(c)[O.at]);
  if (all && O.on) finish(c, true);
  return true;
}

// ---------------------------------------------------------------- the first siege: the strong castle of your own region
// men that are missing for a fair chance, by the same reckoning as the planning table; worked out every five seconds
function on_it(c, q) {
  const op = op_at(c, q.id);
  return op ? `${q.name}: ${op_view(c, op).text.replace(/^They /, 'your men ')}` : '';
}
function reckon(c, q) {
  const p = plan_attack(c, 'you', q.id),
    m = p?.needs.find((r) => r.key === 'men');
  return !m || m.ok ? 0 : Math.max(1, Math.ceil((m.need - m.have) / Math.max(0.8, m.have / Math.max(1, p.men || 1))));
}
// The goal's words are saved, so the number in them is too (x.short), and only castle_step works it out. Whoever only looks changes nothing
const short_of = (c, q) => {
  const k = c.play.open.x.short;
  return k?.id === q.id ? k.n : reckon(c, q);
};
// the free castle of your own region that is easiest to take now: the first siege must be one you can win
const near_castles = (c) => c._list().filter((q) => q.kind === 'castle' && q.owner === '' && q.region === c.me);
const easiest = (c, n = {}) =>
  near_castles(c)
    .map((q) => [n[q.id] ?? reckon(c, q), count(q.garrison), q])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2].id < b[2].id ? -1 : 1))[0]?.[2];
const LATE = 1410; // seconds after the opening: then they come and take a cart
add_aims({
  first_siege: {
    group: 'world',
    w: 40,
    when(c) {
      const q = place(c, c.play.open.x.castle);
      return q && !c.play.open.on && c.play.open.x.over && q.owner === '' ? { id: q.id } : null;
    },
    still: (c, x) => ['', 'you'].includes(P(c, x.id)?.owner),
    hot: () => true,
    text(c, x) {
      const q = P(c, x.id);
      if (q.owner === 'you') return `Take ${q.name}`; // done: this line is kept, so nothing remembered goes into it
      const n = short_of(c, q);
      if (q.siege?.by === 'you') return `Take ${q.name}: your ring is closed`;
      if (op_at(c, q.id)) return `Take ${on_it(c, q)}`;
      return n > 0 ? `Take ${q.name}: about ${n_many(n, 'more man is', 'more men are')} needed` : `Take ${q.name}: you are strong enough. Plan it`;
    },
    why(c, x) {
      const q = P(c, x.id);
      return `${n_many(count(q.garrison), 'man', 'men')} behind real walls. They swore to follow your house. Look closely first, then raise men, then ladders and a ram, or patience. The planning table does all three.`;
    },
    at: (c, x) => (P(c, x.id)?.owner === 'you' ? 1 : 0),
    of: () => 1,
    big: 1,
    go: (c, x) => 'plan:' + x.id,
    p: (c, x) => P(c, x.id)?.p || null,
  },
});
function castle_step(c, x) {
  if (!x.over || x.siege_done) return;
  const q = place(c, x.castle);
  if (!q || q.owner) {
    if (q && x.oath === q.id) {
      // how the story of the broken oath ends
      x.oath = '';
      if (q.owner === 'you') c.tell('open', `The headman of ${q.name} is not laughing now. He swears again, to you, and this time he kneels.`, q.p, 'good', 2);
      else c.tell('open', `${c.who(q.owner)} was faster: ${q.name} is taken. The headman who laughed at you kneels before somebody else.`, q.p, 'bad', 2);
    }
    // taken, by you or by somebody: the next one that is still free
    const n = easiest(c);
    if (n) x.castle = n.id;
    else x.siege_done = 1;
    return;
  }
  // every fifth second, by the saved clock alone; the roads for the plan are searched in the seconds before, one at a time
  const turn = Math.round(c.t) % 5;
  if (x.short?.id !== q.id || turn === 4) x.short = { id: q.id, n: reckon(c, q) };
  else road_before(c, 'you', q.id);
  if (!x.siege && (q.siege?.by === 'you' || c.fights.some((f) => f.place === q.id && f.owner[1] === 'you'))) x.siege = Math.round(c.t);
}
// whoever waits too long is reminded: the pace keeper picks the moment
add_source({
  id: 'war_thing:first_siege',
  sign: 1,
  every: 1200,
  max: 3,
  when(c) {
    const x = c.play.open.x,
      q = x.over && !x.siege && !x.siege_done && c.t > x.over + LATE && place(c, x.castle);
    return q && !q.owner && !c.ops?.some((o) => o.by === 'you' && o.to === q.id && !o.result) ? q : null;
  },
  make(c, q) {
    const S = seat(c).store,
      f = Math.min(30, Math.floor(S.food / 4)),
      w = Math.min(30, Math.floor(S.wood / 4)),
      n = reckon(c, q); // this line is kept, so nothing remembered goes into it
    give(c, { food: -f, wood: -w });
    c.tell(
      'robbed',
      `Men from ${q.name} took a cart of yours: ${f} food, ${w} wood. ${n ? `About ${n_many(n, 'more man', 'more men')}, and you could go and get it.` : 'You are strong enough. Go and get it.'}`,
      q.p,
      'warn',
    );
    return 1;
  },
});

// ---------------------------------------------------------------- orders
export const OPENING_ops = {
  weight: { open: 0 },
  open(c, cmd, by) {
    const O = c.play?.open;
    if (!O || by !== 'you') return no('That is over.');
    if (cmd.what === 'farms') {
      if (!choices_of(c, 'food').some((m) => m.id === cmd.who)) return no('Nobody like that is free.');
      return {
        ok: true,
        act() {
          const r = c.do({ do: 'member', what: 'seat', job: 'food', who: cmd.who });
          if (r.ok) c.do({ do: 'row', job: 'food', mode: 'do' });
          return r.ok ? {} : { ok: false, why: r.why };
        },
      };
    }
    if (!O.on) return no('The beginning is over.');
    if (cmd.what === 'seen') return { ok: true, act: () => void (O.x.seen = 1) };
    if (cmd.what === 'later' && !steps(c)[O.at]) return no('That was the last step.'); // only the castles near you are still weighed (finish)
    if (cmd.what === 'later' || cmd.what === 'all') {
      if (mine_fights(c)) return no('After the fight.');
      return { ok: true, act: () => void opening_skip(c, cmd.what === 'all') };
    }
    return no('Later, or leave all of it out?');
  },
};

// ---------------------------------------------------------------- a test player: does what the line says, then goes for the castle
export function bot_opening(c, style = 'steady') {
  const O = c.play.open,
    x = O.x;
  if (style === 'idle') return null;
  if (!O.on) return bot_castle(c, x, style);
  const s = steps(c)[O.at];
  if (!s || !x.went || mine_fights(c)) return null;
  if (s.id === 'theft') return c.do({ do: 'open', what: 'seen' });
  if (s.id === 'gap' && !gap_shut(c)) return c.do({ do: 'build', place: seat_id(c), cmd: WALL(x.gap) });
  if (['woodcutter', 'house', 'farm'].includes(s.id) && !s.done(c, x)) {
    const p = c.spot(seat(c), s.id, { outer: 60 });
    return p ? c.do({ do: 'build', place: seat_id(c), cmd: { do: 'house', kind: s.id, p, angle: 0 } }) : null;
  }
  const l = opening_line(c);
  if (l?.cmd) return c.do(l.cmd);
  if (s.id !== 'den' || !l || ['turtle', 'builder'].includes(style)) return null;
  if (l.go?.startsWith('army')) return c.do({ do: 'raise', place: seat_id(c), kind: 'spear', n: 5 });
  if (!l.go) return null;
  return c.do({ do: 'op_go', to: x.den, start: 'now', mode: 'leave' });
}
function bot_castle(c, x, style) {
  const q = place(c, x.castle);
  if (!q || q.owner || !x.over || ['turtle', 'builder', 'diplomat'].includes(style) || c.ops?.some((o) => o.by === 'you' && !o.result)) return null;
  if ((x.bot_t || 0) > c.t) return null;
  x.bot_t = Math.round(c.t) + 15;
  const m = plan_attack(c, 'you', q.id)?.needs.find((r) => r.key === 'men');
  if (m && !m.ok) {
    const n = seat(c).garrison;
    return c.do({ do: 'raise', place: seat_id(c), kind: (n.archer || 0) * 2 < (n.spear || 0) ? 'archer' : 'spear', n: 5 });
  }
  return c.do({ do: 'op_go', to: q.id, start: 'ready', mode: 'leave' });
}
