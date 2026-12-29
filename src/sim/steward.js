// The steward: one person who looks at the city and says the one thing that matters most now, with the real numbers of the rules.
// Pure: no page, no clock, no chance. What the steward remembers lives in c.flags.steward and is saved with the campaign.
//   steward(c)            who speaks (the one place where a real person of the city is put in)
//   advise(c)             everything worth saying now, most important first
//   voice(c, talk, busy)  what is said now, or null; keeps the memory
//   leave(c, note)        "leave it": not again until it is clearly worse
//   noticed(c, cmd)       the player gave an order: what he knows, and what he chose on purpose
import { n_many } from './leaf.js';
import { of_place } from './walls.js';
import { age as age_of } from './people.js';
import { Defs } from './defs.js';
import { helps } from './worth.js';
import { stands, needs, count, plural } from './city.js';
import { rests } from './food.js';
import { UPGRADES } from './upgrade.js';
import { sums, food_ahead, tenth, effects, flow_all } from './explain.js';
import { joined, linked, mouths as eaters, riches, built } from './realm.js';
import { power } from './lords.js';
import { forecast } from './war.js';
import { seat, seat_id } from './seat.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  V = (x, y) => ({ x, y });
const LV = { danger: 0, problem: 1, chance: 2, next: 3 };
export const TALK = [
  ['chatty', 'Chatty'],
  ['normal', 'Normal'],
  ['danger', 'Only danger'],
  ['silent', 'Silent'],
];

// ---------------------------------------------------------------- who
export const ALDITH = { id: 'aldith', name: 'Aldith Marrow', short: 'Aldith', sex: 'f', age: 58, job: 'steward', seed: 58, face: null };
// If the city has named people (c.folk, c.house.posts), the steward is one of them; `face` is what the portrait painter wants.
export function steward(c) {
  const id = c?.house?.posts?.steward,
    p = (id !== undefined && c.folk?.get?.(id)) || (c?.folk?.values ? [...c.folk.values()].find((x) => x.job === 'steward' && !x.dead) : null);
  if (!p) return ALDITH;
  return {
    id: p.id,
    name: p.name,
    short: String(p.name).split(' ')[0],
    sex: p.sex,
    age: p.age ?? (p.born !== undefined ? age_of(c, p) : 50),
    job: 'steward',
    seed: p.id,
    face: p.face || null,
    person: p,
  };
}

// ---------------------------------------------------------------- memory
export function memory(c) {
  const M = (c.flags.steward ||= {});
  M.said ||= {};
  M.left ||= {};
  M.known ||= {};
  M.chose ||= {};
  M.now ||= '';
  return M;
}

// ---------------------------------------------------------------- small helpers
const some = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
const days = (n) => (n < 0.75 ? 'half a day' : n < 1.5 ? 'a day' : `${Math.round(n)} days`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const both = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
const NAME = (k) => (H[k]?.name || k).toLowerCase(),
  an = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const yours = (c) => [...c.armies.values()].filter((a) => a.owner === 'you' && !a.sea);
export function all_men(c) {
  let n = 0;
  for (const q of c._list())
    if (q.owner === 'you') {
      n += count(q.garrison);
      for (const j of q.queue) n += j.n;
    }
  for (const a of yours(c)) n += count(a.units);
  return n;
}
// good ground for a building: the nearest of a fair kind; remembered until something is built
const SPOTS = new WeakMap();
export function ground(c, pl, kind) {
  let m = SPOTS.get(c);
  const rev = c.land.rev + '|' + c.land.tree_rev;
  if (!m || m.rev !== rev) SPOTS.set(c, (m = { rev, k: {} }));
  const key = pl.id + kind;
  if (m.k[key] !== undefined) return m.k[key];
  return (m.k[key] = c.spot(pl, kind, { outer: 60, keep_out: keep_out(pl) }) || c.spot(pl, kind, { outer: 60 }) || null);
}
// the ring the steward has in mind for the first wall, kept free of houses
const RING = [V(-20, -18), V(20, -18), V(20, 22), V(-20, 22)];
const keep_out = (pl) =>
  pl.id !== 'home'
    ? null
    : (p, T) => {
        const x = p.x - pl.p.x,
          y = p.y - pl.p.y,
          r = Math.max(T.w, T.d) / 2 + 2.5,
          d = Math.max(-20 - x, x - 20, -18 - y, y - 22);
        return Math.abs(d) < r || (x > 0 && Math.abs(y) < 5);
      };
const lack = (pl, cost) => {
  const o = {};
  for (const k in cost) if (pl.store[k] < cost[k]) o[k] = Math.ceil(cost[k] - pl.store[k]);
  return Object.keys(o).length ? o : null;
};

// ---------------------------------------------------------------- what stands on his list
// A note: { id, level, bad 1..3, say, why: [{text, n?}], show, order, fix, wait, facts }
//   show   what "Show me" opens (as in explain.js, and {at: point} or {place: id})
//   order  the exact commands that do it, for the test player; facts: the numbers it stands on, for the tests
export function advise(c, pl = seat(c)) {
  const out = [],
    put = (n) => {
      n.level ||= 'problem';
      n.bad ||= 1;
      n.why ||= [];
      out.push(n);
      return n;
    };
  if (c.over === 'lost' || !pl || pl.owner !== 'you') return out;
  // one store for all: what the other places add and use belongs to every sum about it
  const s = stands(c, pl),
    with_ = joined(c, pl) ? linked(c).filter((q) => q !== pl) : [],
    oth = {},
    all = with_.length ? flow_all(c) : null;
  for (const g in NAME_OF) oth[g] = all ? all[g] - (pl.flow?.[g] || 0) : 0;
  const count_all = (more, season) => {
    const r = sums(c, pl, s, more, season);
    for (const g in oth)
      r.f[g] += season === undefined || season === c.season ? oth[g] : with_.reduce((n, q) => n + sums(c, q, undefined, null, season).f[g], 0);
    return r;
  };
  const a = count_all(),
    S = pl.store,
    men = count(pl.garrison),
    mouths = Math.floor(with_.reduce((n, q) => n + eaters(q), pl.people + men)),
    year = C.season * 4;
  const M = c.flags.steward || {},
    chose = (k) => (M.chose?.[k] || -1e9) > c.t - C.day * year;
  // building something: with its place, its price, and what it changes
  let near_foe = !!pl.siege;
  for (const q of c.armies.values()) if (q.owner !== 'you' && c.hostile(q.owner, 'you') && dist(q.p, pl.p) < pl.rim + 26) near_foe = true;
  const build = (kind, o) => {
    const p = near_foe ? null : ground(c, pl, kind);
    if (!p) return null;
    const cost = H[kind].cost,
      w = lack(pl, cost),
      why = [...(o.why || [])],
      cmd = { do: 'build', place: pl.id, cmd: { do: 'house', kind, p, angle: 0 } };
    if (!w && !c.preview(cmd).ok) return null;
    if (!o.bare)
      for (const e of effects(c, kind, p, pl)
        .filter((e) => e.good !== false)
        .slice(0, 2))
        why.push({ text: e.text });
    return put({ show: { build: kind }, order: [cmd], fix: `Build ${an(NAME(kind))}`, wait: w, kind, ...o, why });
  };

  // ---- danger: enemies on their way
  let foe = null,
    fp = 0;
  for (const q of c.armies.values()) {
    if (q.owner === 'you' || !q.seen || q.fight || !c.hostile(q.owner, 'you') || q.order?.do === 'home') continue;
    const to = c.places.get(q.order?.place),
      at = to?.owner === 'you' ? to : dist(q.p, pl.p) < 60 && q.owner !== 'robbers' ? pl : null;
    if (!at) continue;
    const f = power(q.units);
    if (f > fp) {
      fp = f;
      foe = { q, at, f, n: count(q.units) };
    }
  }
  if (foe) {
    const have = c.strength_at(foe.at),
      far = Math.round(dist(foe.q.p, foe.at.p)),
      who = foe.q.owner === 'robbers' ? 'Robbers' : `${c.who(foe.q.owner)}'s men`;
    if (foe.f > have * 0.55) {
      const k = S.gold > 60 ? 'spear' : '',
        n = k ? Math.min(6, Math.max(0, c.room_left()), Math.floor(S.gold / 12), Math.floor(S.wood / 5), Math.floor(pl.people) - 15) : 0;
      put({
        id: 'foe' + foe.q.id,
        level: 'danger',
        bad: foe.f > have ? 3 : 2,
        say: `${who} are ${n_many(far, 'step')} from ${foe.at.name}: ${some(foe.n, 'soldier')}.`,
        why: [
          { text: 'What they are worth in a fight', n: -Math.round(foe.f) },
          { text: `What we are worth at ${foe.at.name}, walls counted`, n: Math.round(have) },
        ],
        show: { at: { x: foe.q.p.x, y: foe.q.p.y } },
        fix: foe.f > have ? 'Bring everybody home and raise whoever will stand' : 'We should hold. Keep the soldiers home',
        order: n > 1 && foe.at === pl && !pl.siege ? [{ do: 'raise', place: pl.id, kind: k, n }] : [],
        facts: { foe: foe.q.id, f: foe.f, have },
      });
    }
  }

  // ---- food: gone, or going
  const L = food_ahead(c, pl, year),
    end = L.find((x) => x.left <= 0),
    left = end ? end.day : 99,
    f = a.f.food;
  const food =
    needs(c, pl).find(
      (k) =>
        ['farm', 'mill', 'bakery', 'pasture', 'hunter', 'butcher', 'smokehouse', 'fisher', 'orchard', 'dairy'].includes(k) &&
        !lack(pl, H[k].cost) &&
        ground(c, pl, k),
    ) || (ground(c, pl, 'farm') ? 'farm' : '');
  if (pl.hungry > 0.05 || (f < 0 && a.days < 1.6 && left < 99) || left <= 5) {
    // thin, and the count ahead does run out: that is no "it will do"
    const now = pl.hungry > 0.05 || (f < 0 && a.days < 1.6 && left < 4),
      bad = pl.hungry > 0.05 ? 3 : now ? 2 : 1,
      id = 'food';
    const why = [
      { text: 'Food in the storehouse', n: Math.floor(S.food) },
      { text: 'Change in a day', n: tenth(f) },
      { text: `Mouths to feed, soldiers counted`, n: mouths },
    ];
    const say =
      pl.hungry > 0.05
        ? 'People are going hungry.'
        : now
          ? `The food is gone in ${days(a.days)}.`
          : `At this pace the last food is eaten in ${days(left)}, in ${C.seasons[end.season]}.`;
    const facts = { left, days: a.days, hungry: pl.hungry },
      buy = Math.min(120, Math.floor(((S.gold - 10) * 0.8) / C.price.food[0])),
      lv = now ? 'danger' : 'problem';
    const fresh = M.meal !== undefined && c.t - M.meal < C.day * 0.75;
    if (now && s.n.market && buy >= 20)
      put({
        id,
        level: lv,
        bad,
        say,
        why: [...why, { text: `${buy} food for our gold, at the market`, n: buy }],
        fix: 'Buy food at the market',
        show: { market: 1 },
        order: [{ do: 'trade', place: pl.id, good: 'food', n: buy }],
        facts,
      });
    else if (now && (pl.rations ?? 1) > 0)
      put({
        id,
        level: lv,
        bad,
        say,
        why: [...why, { text: 'Saved per day with small meals', n: tenth(count_all({ rations: 0 }).f.food - f) }],
        fix: 'Smaller meals until the next harvest',
        show: { why: 'food' },
        order: [{ do: 'rations', place: pl.id, level: 0 }],
        facts,
      });
    else if (food && !fresh) build(food, { id, level: lv, bad, say, why, facts, bare: 0 });
    else if (food) build(food, { id, level: lv, bad, say, why, facts });
  } else if (f < 0 && a.days < 1.6) {
    // the number at the top is red, and yet it holds
    put({
      id: 'close',
      level: 'chance',
      say: `It looks thin, ${Math.floor(S.food)} food and going down, but it will do. The fields help us before the last sack is empty.`,
      why: [{ text: 'Change in a day', n: tenth(f) }],
      fix: 'Sell none of it, and raise nobody today',
      show: { why: 'food' },
      order: [],
      facts: { left, food: S.food },
    });
  } else if ((pl.rations ?? 1) === 0 && !chose('rations') && left > 11 && S.food > mouths * 2) {
    const g = count_all({ rations: 1 });
    put({
      id: 'meals',
      say: 'Everybody still eats small meals, and we have food for better ones.',
      why: [
        { text: 'Food in the storehouse', n: Math.floor(S.food) },
        { text: 'What small meals do to the mood', n: C.rations[0].mood },
        { text: 'Change in a day with full meals', n: tenth(g.f.food) },
      ],
      fix: 'Full meals again',
      show: { why: 'food' },
      order: [{ do: 'rations', place: pl.id, level: 1 }],
      facts: { food: S.food, mouths },
    });
  }

  // ---- firewood
  if (c.season >= 2) {
    const w = count_all(null, 3).f.wood,
      go = c.season === 3 ? C.season - ((c.day - 1) % C.season) : C.season,
      need = -w * go;
    if (pl.cold || (w < 0 && S.wood < need)) {
      const why = [
        { text: 'Wood in the storehouse', n: Math.floor(S.wood) },
        { text: 'Change in a winter day', n: tenth(w) },
      ];
      build('woodcutter', {
        id: 'fire',
        level: pl.cold ? 'danger' : 'problem',
        bad: pl.cold ? 3 : 1,
        say: pl.cold ? 'There is no firewood, and it is winter.' : `Our firewood lasts ${days(S.wood / -w)} of winter, and ${go} are coming.`,
        why,
        facts: { cold: pl.cold, w, wood: S.wood, go },
      });
    }
  }

  // ---- soldiers without pay
  if (a.f.gold < 0 && S.gold / -a.f.gold < 2.5) {
    const up = pl.tax < 2 ? pl.tax + 1 : -1,
      g = up > 0 ? count_all({ tax: up }) : null,
      why = [
        { text: 'Gold', n: Math.floor(S.gold) },
        { text: 'Change in a day', n: tenth(a.f.gold) },
      ],
      facts = { gold: S.gold, f: a.f.gold };
    const say =
      S.gold < 1
        ? 'The chest is empty and the soldiers want their pay.'
        : `The gold is gone in ${days(S.gold / -a.f.gold)}. After that, soldiers walk home.`;
    if (g && g.mood > 38)
      put({
        id: 'pay',
        bad: 2,
        say,
        why: [
          ...why,
          { text: `${C.tax[up].name} tax brings, in a day`, n: tenth(g.f.gold - a.f.gold) },
          { text: 'and the mood goes to', n: Math.round(g.mood) },
        ],
        fix: `${C.tax[up].name} tax`,
        show: { place: 1 },
        order: [{ do: 'tax', place: pl.id, level: up }],
        facts,
      });
    else if (!(helps(c, pl, 'market').ok && build('market', { id: 'pay', bad: 2, say, why, facts })) && men > 12) {
      const k = Object.keys(pl.garrison).sort((x, y) => pl.garrison[y] - pl.garrison[x])[0];
      put({
        id: 'pay',
        bad: 2,
        say,
        why,
        fix: `Send a few ${plural(k)} home`,
        show: { place: 1 },
        order: [{ do: 'raise', place: pl.id, kind: k, n: -Math.min(4, pl.garrison[k]) }],
        facts,
      });
    }
  }

  // ---- mood: the biggest thing that can be changed
  if (Math.min(pl.mood, a.mood) < 42) {
    const to = (m) => Math.round(m) - Math.round(a.mood),
      ways = [],
      w1 = a.why.filter((x) => x.n < 0).sort((x, y) => x.n - y.n),
      it = (gain, o) => {
        if (gain > 1) ways.push({ gain, ...o });
      };
    if (pl.tax > 0 && a.f.gold > (C.tax[pl.tax].gold - C.tax[pl.tax - 1].gold) * pl.people * 0.6 + 2 && !(chose('tax') && pl.mood > 28))
      it(to(count_all({ tax: pl.tax - 1 }).mood), {
        fix: `${C.tax[pl.tax - 1].name} tax`,
        show: { place: 1 },
        order: [{ do: 'tax', place: pl.id, level: pl.tax - 1 }],
      });
    if ((pl.rations ?? 1) === 0 && left > 8)
      it(-C.rations[0].mood, { fix: 'Full meals again', show: { why: 'food' }, order: [{ do: 'rations', place: pl.id, level: 1 }] });
    for (const k of ['tavern', 'chapel', 'well', 'house']) {
      if ((k === 'well' && s.n.well) || (k === 'house' && pl.people <= pl.room + 1)) continue;
      const n = Math.max(1, pl.people),
        T = C.trade[k],
        gain =
          k === 'well'
            ? 3 + (n > 80 ? 7 : 0)
            : k === 'house'
              ? Math.min(20, 4 + (n / pl.room - 1) * 60)
              : (k === 'tavern' ? 10 : 8) * (Math.min(1, (((s.n[k] || 0) + 1) * T.serves) / n) - Math.min(1, ((s.n[k] || 0) * T.serves) / n));
      if (gain > 1.5) it(gain, { build: k });
    }
    ways.sort((x, y) => y.gain - (y.build && lack(pl, H[y.build].cost) ? 4 : 0) - (x.gain - (x.build && lack(pl, H[x.build].cost) ? 4 : 0)));
    const o = {
      id: 'mood',
      bad: a.mood < 25 ? 3 : pl.mood < 32 ? 2 : 1,
      say:
        a.mood < pl.mood - 2
          ? `The mood is ${Math.round(pl.mood)} and sinking to ${Math.round(a.mood)}.`
          : `The mood is only ${Math.round(pl.mood)}. New people stay away below 40.`,
      facts: { mood: pl.mood, aim: a.mood },
    };
    for (const w of ways) {
      const why = [
        ...w1.slice(0, 2).map((x) => ({ text: x.text, n: x.n })),
        { text: w.build ? `${cap(an(NAME(w.build)))} would change that by` : `${w.fix} would change that by`, n: Math.round(w.gain) },
      ];
      if (w.build ? build(w.build, { ...o, why, bare: 1 }) : put({ ...o, ...w, build: undefined, why })) break;
    }
  }

  // ---- homes
  const room = Math.round(pl.room),
    n = Math.floor(pl.people);
  if (n >= room - 2 && left > 3 && !pl.siege)
    build('house', {
      id: 'homes',
      say: n > room ? `${n_many(n, 'person', 'people')}, and homes for ${room}.` : `${n_many(n, 'person lives', 'people live')} here and there is room for ${room}. Nobody new can come.`,
      facts: { n, room },
      why: [],
    });

  // ---- hands without work
  // Places the player holds back, and fields that sleep: in winter those hands are only waiting for spring.
  const back = (pl.jobs || []).filter((j) => !rests(j.id, c.season) && (pl.want[j.id] ?? j.max) < j.max),
    sleep = (pl.jobs || []).reduce((x, j) => x + (rests(j.id, c.season) ? (pl.want[j.id] ?? j.max) : 0), 0),
    idle = Math.max(0, Math.round(a.idle) - sleep);
  if (idle > 7 && back.length && !pl.siege && !chose('jobs')) {
    const j = back.sort((x, y) => y.max - (pl.want[y.id] ?? y.max) - (x.max - (pl.want[x.id] ?? x.max)))[0],
      free = Math.min(idle, j.max - (pl.want[j.id] ?? j.max));
    put({
      id: 'hands',
      level: 'chance',
      say: `${some(idle, 'pair')} of hands have nothing to do, and we leave jobs unfilled.`,
      why: [{ text: `Open jobs: ${j.name.toLowerCase()}`, n: j.max - (pl.want[j.id] ?? j.max) }],
      fix: `More ${j.name.toLowerCase()}, press +`,
      show: { place: 1 },
      order: [{ do: 'jobs', place: pl.id, trade: j.id, n: free }],
      facts: { idle, job: j.id },
    });
  } else if (idle > Math.max(7, n * 0.15) && !pl.siege) {
    const jobs = ['quarry', 'woodcutter', 'market']
        .filter((k) => (s.n[k] || 0) < 2 + n / 45 && helps(c, pl, k).ok)
        .sort((x, y) => (s.n[x] || 0) - (s.n[y] || 0)),
      k = needs(c, pl).find((x) => C.trade[x]) || jobs[0];
    if (k) build(k, { id: 'idle', level: 'chance', say: `${some(idle, 'pair')} of hands have nothing to do.`, facts: { idle }, why: [] });
  }
  // ---- everything waits for wood
  if (S.wood < 70 && S.stone > 60 && !near_foe && (s.n.woodcutter || 0) < 3 + n / 40 && a.f.wood < 30 + n * 0.35 && idle > 1)
    build('woodcutter', {
      id: 'slow',
      level: 'chance',
      say: `Everything here waits for wood. We have ${Math.floor(S.wood)}, and ${tenth(a.f.wood)} a day.`,
      facts: { wood: S.wood, f: a.f.wood },
      why: [],
    });
  // ---- stores that run over
  for (const g of ['wood', 'stone'])
    if (S[g] > pl.cap.goods * 0.96 && a.f[g] > 1) {
      const much = Math.floor(pl.cap.goods * 0.25),
        o = {
          id: 'full' + g,
          level: 'chance',
          say: `There is no more room for ${g}. ${Math.round(a.f[g])} ${g} a day goes to waste.`,
          facts: { have: S[g], cap: pl.cap.goods, f: a.f[g] },
        };
      const old =
        g === 'stone' && !near_foe
          ? [...of_place(c.land, pl.id)].filter((q) => q.place === pl.id && !q.dead && q.kind === 'wall' && q.mat === 'wood')
          : [];
      if (old.length) {
        const list = [];
        let left_ = S.stone * 0.8;
        for (const q of old) {
          const x = { do: 'build', place: pl.id, cmd: { do: 'change', id: q.id, set: { mat: 'stone' } } },
            v = c.preview(x),
            k = v.cost?.stone || 0;
          if (v.ok && k < left_) {
            left_ -= k;
            list.push(x);
          }
          if (list.length > 7) break;
        }
        if (list.length) {
          put({
            ...o,
            why: [{ text: 'Pieces of our wall that are still wood', n: old.length }],
            fix: 'Turn the wooden wall into stone',
            show: { piece: old[0].id },
            order: list,
          });
          break;
        }
      }
      if (s.n.market && S.gold < 400)
        put({
          ...o,
          why: [{ text: `Selling ${much} ${g} brings, in gold`, n: Math.floor(much * C.price[g][1]) }],
          fix: `Sell some ${g}`,
          show: { market: 1 },
          order: [{ do: 'trade', place: pl.id, good: g, n: -much }],
        });
      else build('storehouse', { ...o, why: [] });
      break;
    }

  // ---- the next steps
  if (near_foe) return sort(out);
  const have = all_men(c),
    days_in = c.t / C.day,
    want = days_in < 1.7 ? 0 : Math.round((n + have) * Math.min(0.36, 0.2 + days_in * 0.012)),
    near = foe ? 1 : 0;
  if (have < want && !pl.queue.length && !near && !out.some((x) => x.id === 'close')) {
    const u = pl.garrison,
      k = S.iron > 24 && (u.swords || 0) < have * 0.3 ? 'swords' : (u.archer || 0) <= (u.spear || 0) ? 'archer' : 'spear',
      cost = C.raise[k],
      bedsfree = c.room_left(),
      m = Math.min(
        6,
        want - have + 1,
        bedsfree,
        ...Object.keys(cost).map((g) => Math.floor((S[g] - (g === 'gold' ? 30 : 10)) / (cost[g] * 1.2))),
        n - 20,
      );
    const o = {
      id: 'men',
      level: 'next',
      facts: { have, n, want },
      say: `${some(have, 'soldier')} for ${n_many(n, 'person', 'people')}. I would sleep better with ${want}.`,
    };
    if (bedsfree < 2) build('barracks', { ...o, id: 'beds', say: `Every bed for soldiers is taken: ${have} of them.` });
    else if (m >= 2)
      put({
        ...o,
        why: [
          { text: `${m} ${plural(k)} cost, in gold`, n: m * cost.gold },
          { text: 'and their pay, each day', n: -tenth(m * C.wage[k] * c.wage_rise()) },
        ],
        fix: `Raise ${m} ${plural(k)}`,
        show: { raise: k },
        order: [{ do: 'raise', place: pl.id, kind: k, n: m }],
      });
  }
  for (const v of c.mine())
    if (v.id !== seat_id(c) && v.kind !== 'site' && v.rule === '')
      put({
        id: 'rule' + v.id,
        level: 'problem',
        say: `${v.name} is ours, and waits to hear how we will rule.`,
        why: [
          { text: 'Waiting to hear how you will rule', n: -10 },
          { text: 'One of their own in charge', n: 12 },
        ],
        fix: 'Say how you will rule',
        show: { place: v.id },
        order: [{ do: 'rule', place: v.id, how: 'local' }],
        facts: { rule: v.id },
      });
  // an army that stands about, or runs out of bread
  for (const q of yours(c))
    if (!q.fight && !q.path.length && q.order?.do === 'camp' && !q.making) {
      const T = c.places.get(q.order.place),
        done = !T || T.owner === 'you';
      if (dist(q.p, pl.p) < pl.rim + 8) {
        put({
          id: 'camp' + q.id,
          level: 'next',
          say: `${q.name} camps outside our own door.`,
          why: [],
          fix: 'Send them inside',
          show: { army: q.id },
          order: [{ do: 'home', army: q.id, place: seat_id(c) }],
          facts: { army: q.id },
        });
        continue;
      }
      if (q.food < 1.5 || done)
        put({
          id: 'army' + q.id,
          level: q.food < 1.5 ? 'problem' : 'next',
          say: q.food < 1.5 ? `${q.name} has bread for ${days(q.food)}.` : `${q.name} has nothing left to do out there.`,
          why: [{ text: 'Days of food they carry', n: tenth(q.food) }],
          fix: 'Call them home',
          show: { army: q.id },
          order: [{ do: 'home', army: q.id, place: seat_id(c) }],
          facts: { army: q.id },
        });
    }
  for (const k of needs(c, pl)) {
    if ((k === 'house' && out.some((x) => x.id === 'homes')) || chose('no_' + k)) continue;
    if (build(k, { id: 'b_' + k, level: 'next', say: NEXT[k]?.(c, pl, s, a) || `Next I would build ${an(NAME(k))}.`, facts: { need: k } })) break;
  }
  if (days_in > 4.5 && !near) ring(c, pl, S, put);
  guard(c, S, put);
  // gold that sleeps, a mood that can carry more
  if (pl.tax < 2 && a.mood > 58 && !chose('tax')) {
    const g = count_all({ tax: pl.tax + 1 });
    if (g.mood > 50)
      put({
        id: 'tax',
        level: 'chance',
        say: `The people are content. They would carry ${C.tax[pl.tax + 1].name.toLowerCase()} tax.`,
        why: [
          { text: 'More gold in a day', n: tenth(g.f.gold - a.f.gold) },
          { text: `The mood goes to ${Math.round(g.mood)}, from`, n: Math.round(a.mood) },
        ],
        fix: `${C.tax[pl.tax + 1].name} tax`,
        show: { place: 1 },
        order: [{ do: 'tax', place: pl.id, level: pl.tax + 1 }],
        facts: { mood: g.mood },
      });
  }
  weak(c, pl, have, foe, put);
  for (const [k, yes, say] of [
    ['barracks', n > 90 && !s.n.barracks, `Soldiers sleep in the hall. A barracks has beds for ${H.barracks.room} more, and trains them faster.`],
    ['smithy', n > 80 && !s.n.smithy, 'A smithy makes soldiers cheaper and faster to train.'],
    ['yard', n > 90 && !s.n.yard, 'A mason’s yard mends our walls faster.'],
    ['watchtower', days_in > 6 && !s.n.watchtower, 'A watchtower sees an army long before it sees us.'],
    ['granary', (s.n.granary || 0) < n / 90, 'More room for the harvest is never wrong.'],
  ])
    if (yes && !chose('no_' + k)) build(k, { id: 'b_' + k, level: 'next', say, facts: {} });
  if (s.stage < 3 && n > 90 * s.stage) {
    const o = { do: 'build', place: pl.id, cmd: { do: 'keep', stage: s.stage + 1 } },
      v = c.preview(o);
    if (v.ok)
      put({
        id: 'keep',
        level: 'chance',
        say: 'We could make the keep bigger. More beds, more height, more respect.',
        why: Object.keys(v.cost || {}).map((k) => ({ text: cap(k), n: -v.cost[k] })),
        fix: 'A greater keep',
        show: { tab: 'war' },
        order: [o],
        facts: {},
      });
  }
  if (M.now === 'better' || !out.some((x) => LV[x.level] <= LV.chance)) better(c, pl, s, a, M, put);
  return sort(out);
}
const sort = (L) =>
  L.map((x, i) => [x, i])
    .sort(
      (a, b) =>
        LV[a[0].level] - LV[b[0].level] ||
        (a[0].level === 'danger' || a[0].level === 'problem' ? b[0].bad - a[0].bad : 0) ||
        (LV[a[0].level] === 3 ? !!a[0].wait - !!b[0].wait : 0) ||
        a[1] - b[1],
    )
    .map((x) => x[0]);

// why this building, in a sentence that is true now
const NEXT = {
  farm: (c, pl) => `${Math.floor(pl.people)} people eat, and the fields are too few for the year.`,
  woodcutter: (c, pl, s, a) => `${tenth(a.f.wood)} wood a day is thin. Everything here begins with wood.`,
  quarry: (c, pl, s) =>
    s.n.quarry ? 'One more quarry, and stone stops holding us back.' : 'We have no quarry. The stone we have is all the stone there is.',
  well: () => 'There is no well. Clean water, and something to throw on a fire.',
  market: (c, pl, s) =>
    s.n.market ? 'The market is crowded. A second one would earn its place.' : 'No market yet. It earns gold, and we can buy what we lack.',
  mill: () => 'Our grain is eaten as it comes. A mill makes more of it.',
  bakery: () => 'Flour is not bread. A bakery makes it feed more, and people like it better.',
  tavern: (c, pl, s) =>
    s.n.tavern
      ? 'One tavern no longer holds them all.'
      : `${Math.floor(pl.people)} people and nowhere to sit in the evening. A tavern lifts the mood.`,
  chapel: () => 'People ask for a chapel. It cheers them, and grief passes faster.',
  granary: (c, pl) => `The storehouse holds ${Math.round(pl.cap.food)} food. A good harvest will not fit.`,
  storehouse: (c, pl) => `There is room for ${Math.round(pl.cap.goods)} of each good, and we are at the limit.`,
  house: (c, pl) => `Room for ${Math.max(0, Math.round(pl.room - pl.people))} more people. A few houses ahead is a good habit.`,
};
// An improvement, only when it is truly the next thing: nothing else presses, and what it brings pays for it soon. Either there are no hands
// for one more building, or stone and iron lie about in plenty. Looked for twice a day; the note stands while it is true.
const BETTER = new WeakMap(),
  WORTH = { stores: 2.2, rich: 6, days: 7, soon: 3, rest: 3 }; // prices in the store (hands short, or not), days until it has paid for itself, days of rest after an order or a word about it
function better(c, pl, s, a, M, put) {
  const S = pl.store,
    idle = Math.round(a.idle),
    slot = Math.floor((c.t / C.day) * 2);
  if (
    pl.upgrades ||
    pl.mending ||
    pl.siege ||
    c.t < C.day * 4 ||
    c.t - (M.chose?.upgrade ?? -1e9) < C.day * WORTH.rest ||
    (M.now !== 'better' && c.t - (M.told ?? -1e9) < C.day * WORTH.rest)
  )
    return;
  let m = BETTER.get(c);
  if (m?.slot !== slot || m.place !== pl.id) {
    m = { slot, place: pl.id, best: null, todo: Object.keys(C.trade) };
    BETTER.set(c, m);
  }
  if (m.todo.length) {
    // one kind at each look, so that no look is long
    while (m.todo.length) {
      const k = m.todo.pop();
      const T = C.trade[k],
        hands = T.jobs || 0;
      if (!UPGRADES[k] || !s.ids[k]?.length) continue;
      const q = s.ids[k]
        .map((id) => c.land.pieces.get(id))
        .filter((q) => q.sound() && !q.job && (q.level === 1 || (q.level === 2 && !UPGRADES[k].paths)))
        .sort((x, y) => x.level - y.level || (pl.yields[y.id] || 1) - (pl.yields[x.id] || 1))[0];
      if (!q) continue;
      const cost = UPGRADES[k][q.level + 1].cost,
        few = idle < hands;
      if (Object.keys(cost).some((g) => S[g] < cost[g] * (few ? WORTH.stores : WORTH.rich))) continue;
      const v = c.preview({ do: 'upgrade', id: q.id });
      if (!v.ok) continue;
      let day = (v.change.mood || 0) * 2;
      for (const g in NAME_OF)
        if (g === 'gold' || ((few || !cost[g]) && S[g] < pl.cap[g === 'food' ? 'food' : 'goods'] * 0.7))
          day += (v.change[g] || 0) * (C.price[g]?.[0] || 1); // more of what overflows is no gain
      const price = Object.keys(cost).reduce((n, g) => n + cost[g] * (C.price[g]?.[0] || 1), 0),
        val = day / price;
      if (day > 0 && val * (few ? WORTH.days : WORTH.soon) >= 1 && !(m.best && val <= m.best.val)) m.best = { val, id: q.id, k, hands, few };
      break;
    }
    if (m.todo.length) return;
  }
  const b = m.best,
    q = b && c.land.pieces.get(b.id),
    v = q && !q.job && c.preview({ do: 'upgrade', id: b.id });
  if (!v?.ok || (b.few && idle >= b.hands) || (!b.few && Object.keys(v.cost).some((g) => S[g] < v.cost[g] * WORTH.rich))) return;
  const up = Object.keys(NAME_OF)
    .filter((g) => tenth(v.change[g] || 0))
    .map((g) => ({ text: `${NAME_OF[g]}, in a day`, n: tenth(v.change[g]) }));
  if (tenth(v.change.mood || 0)) up.push({ text: 'Mood', n: tenth(v.change.mood) });
  if (up.length)
    put({
      id: 'better',
      level: 'chance',
      say: b.few
        ? `We have no hands for one more ${NAME(b.k)}. Let us make ${s.n[b.k] > 1 ? 'one of ours' : 'the one we have'} better.`
        : `${Object.keys(v.cost)
            .map((g) => `${Math.floor(S[g])} ${g}`)
            .join(' and ')} lie in the storehouse. A better ${NAME(b.k)} would put some of it to use.`,
      why: [...up.slice(0, 2), ...Object.keys(v.cost).map((g) => ({ text: NAME_OF[g], n: -v.cost[g] }))],
      fix: `Improve the ${NAME(b.k)}`,
      show: { piece: b.id },
      order: [{ do: 'upgrade', id: b.id }],
      facts: { idle, hands: b.hands, few: b.few, id: b.id, cost: v.cost, rich: WORTH.rich },
    });
}
const NAME_OF = { food: 'Food', wood: 'Wood', stone: 'Stone', iron: 'Iron', gold: 'Gold' };
// the first wall: four sides, a gate, then towers
function ring(c, pl, S, put) {
  const P = pl.p,
    at = (q) => V(P.x + q.x, P.y + q.y),
    Q = [...of_place(c.land, pl.id)].filter((q) => q.place === pl.id && !q.dead),
    len = Q.reduce((n, q) => n + (q.kind === 'wall' ? q.w : 0), 0),
    gates = Q.filter((q) => q.kind === 'gate').length,
    towers = Q.filter((q) => q.kind === 'tower').length;
  const near = (p) => Q.some((q) => q.kind === 'wall' && q.a && Math.hypot((q.a.x + q.b.x) / 2 - p.x, (q.a.y + q.b.y) / 2 - p.y) < 5),
    show = { tool: 'wall' },
    go = (o, n) => {
      const v = c.preview(o);
      if (v.ok || (v.cost && lack(pl, v.cost))) {
        const w = v.ok ? null : lack(pl, v.cost);
        put({ level: 'next', order: [o], show, wait: w, why: [...(n.why || [])], facts: { len }, ...n, why2: 0 });
        return true;
      }
      return false;
    };
  if (len < 100)
    for (let i = 0; i < 4; i++) {
      const a = at(RING[i]),
        b = at(RING[(i + 1) % 4]);
      if (near(V((a.x + b.x) / 2, (a.y + b.y) / 2))) continue;
      if (
        go(
          { do: 'build', place: pl.id, cmd: { do: 'wall', a, b, mat: 'wood', h: 2.6, top: 'plain' } },
          {
            id: 'wall',
            say:
              len < 1
                ? 'We have no wall at all. Wood is quick, and better than hope.'
                : `${Math.round(len)} tiles of wall, and a wall with a hole is a fence.`,
            why: [{ text: 'Walls count in a fight once they are 25 tiles long. We have', n: Math.round(len) }],
            fix: 'Raise the next side of the wall',
          },
        )
      )
        return;
    }
  if (len > 25 && !gates)
    return void go(
      { do: 'build', place: pl.id, cmd: { do: 'gate', p: at(V(20, 0)), style: 'plain' } },
      { id: 'gate', say: 'A wall without a gate keeps us in as well.', why: [], fix: 'Set a gate into the wall', show: { tool: 'gate' } },
    );
  if (len > 60 && towers < 4 && S.stone > 90)
    for (const q of RING) {
      const p = at(q);
      if (Q.some((x) => x.kind === 'tower' && dist(x.p, p) < 4)) continue;
      if (
        go(
          { do: 'build', place: pl.id, cmd: { do: 'tower', p, shape: 'round', h: 6, roof: 'open', arm: 'archers' } },
          {
            id: 'tower',
            level: 'next',
            say: 'A corner without a tower is where they will come.',
            why: [{ text: 'Towers now', n: towers }],
            fix: 'A tower on the corner',
            show: { tool: 'tower' },
          },
        )
      )
        return;
    }
}
// a village worth robbing, and nobody to guard it: one at a time, the richest first
const RICH = 0.4;
function guard(c, S, put) {
  let v = null,
    best = RICH;
  for (const q of c.mine('village')) {
    const r = riches(c, q);
    if (r >= best && !q.siege && !q.queue?.length && count(q.garrison) < 3) {
      best = r;
      v = q;
    }
  }
  if (!v) return;
  const home_ = !!stands(c, v).n.barracks,
    p = home_ ? null : ground(c, v, 'barracks'),
    cost = C.raise.spear,
    n = 4;
  const order = home_
    ? { do: 'raise', place: v.id, kind: 'spear', n }
    : p && { do: 'build', place: v.id, cmd: { do: 'house', kind: 'barracks', p, angle: 0 } };
  if (!order) return;
  const need = home_ ? Object.fromEntries(Object.keys(cost).map((g) => [g, cost[g] * n])) : H.barracks.cost;
  put({
    id: 'guard' + v.id,
    level: 'chance',
    say: `${v.name} has grown rich, and ${count(v.garrison) ? 'hardly anybody guards' : 'nobody guards'} it. The lords can count too.`,
    why: [
      { text: 'People there', n: Math.floor(v.people) },
      { text: 'Buildings of ours', n: built(c, v) },
      { text: 'Soldiers there', n: count(v.garrison) },
    ],
    fix: home_ ? `Raise ${n_many(n, 'guard')} there` : 'A barracks there first, then soldiers and a closed wall',
    wait: lack({ store: S }, need),
    show: { place: v.id },
    order: [order],
    facts: { guard: v.id, rich: best },
  });
}
// somebody we could win
function weak(c, pl, have, foe, put) {
  if (foe || yours(c).length || c.t < C.day * 4 || c.last_war === 2) return;
  const u = {};
  for (const k in pl.garrison)
    if (k !== 'mason') {
      const m = Math.floor(pl.garrison[k] * 0.72);
      if (m > 0) u[k] = m;
    }
  if (count(u) < 14) return;
  const hero =
    ['ysolt', 'wren', 'bram'].find((k) => {
      const x = c.heroes.get(k);
      return x && !x.dead && !x.hurt && x.place === seat_id(c);
    }) || '';
  let best = null;
  for (const v of c.places.values()) {
    if (v.owner || (v.kind !== 'village' && v.kind !== 'site' && v.kind !== 'ruin')) continue;
    const d = dist(v.p, pl.p);
    if (d > 150 || c.strength_at(v) > power(u) * 1.1) continue;
    const g = forecast(c, { units: u, hero, engines: {}, p: pl.p, from: seat_id(c), owner: 'you' }, v);
    if (!g || g.win < 0.8) continue;
    const val = ((v.kind === 'village' ? 3 : v.kind === 'ruin' ? 2 : 1) * g.win) / (30 + d);
    if (!best || val > best.val) best = { v, g, val, d };
  }
  if (!best) return;
  const { v, g } = best;
  put({
    id: 'take' + v.id,
    level: 'chance',
    say: `${v.name} has no lord. I think we would win it ${Math.floor(g.win * 10)} times in 10.`,
    why: [
      { text: 'Soldiers we can spare', n: count(u) },
      { text: 'Who would stand against them', n: g.foe },
      { text: 'We might lose about', n: Math.round((g.losses[0] + g.losses[1]) / 2) },
    ],
    show: { place: v.id },
    fix: `March to ${v.name}, or send gifts until they join`,
    order: [
      { do: 'army', place: pl.id, units: u, hero },
      { do: 'storm', army: '$', place: v.id },
    ],
    facts: { win: g.win, place: v.id },
  });
}

// ---------------------------------------------------------------- speaking
const KEEP = 40; // seconds a said thing rests before the next one is said (danger does not wait)
// Called about once a second. busy: a fight, a question, the menu or the guided start has the word.
export function voice(c, talk = 'normal', busy = false, list = null) {
  const M = memory(c),
    t = c.t;
  if (talk === 'silent' || busy) return null;
  const L = (list || advise(c)).filter((n) => {
    if (talk === 'danger') return n.level === 'danger';
    if (n.level === 'next' && talk !== 'chatty' && (M.known[n.id] || 0) >= 3) return false; // he does that by himself
    const l = M.left[n.id];
    if (l && !(n.bad > l.bad) && !(l.until && t > l.until)) return false;
    return true;
  });
  const now = L.find((n) => n.id === M.now),
    best = L.find((n) => {
      const q = M.said[n.id];
      return !q || n.bad > q.bad || t > q.again;
    });
  if (now && !M.put && !(best && LV[best.level] < LV[now.level] && best.id !== now.id)) {
    M.at ??= t;
    return now;
  }
  if (M.now && !now) {
    delete M.said[M.now];
    M.now = '';
    M.put = 0;
    M.at = undefined;
    M.rest = t + (talk === 'chatty' ? 4 : 10);
  } // it is solved: the way is free
  if (!best || (best.level !== 'danger' && t < (M.rest || 0))) return null;
  if (best.id === 'better') M.told = t;
  M.now = best.id;
  M.put = 0;
  M.at = t;
  const q = M.said[best.id];
  M.said[best.id] = {
    bad: best.bad,
    n: (q?.n || 0) + 1,
    again: t + C.day * (best.level === 'danger' ? 0.5 : best.level === 'problem' ? 2 : 4) * ((q?.n || 0) + 1),
  };
  return best;
}
// heard, folded away: not again until its time has come
export function hush(c) {
  const M = memory(c);
  M.put = 1;
  M.rest = c.t + KEEP;
}
// "leave it": on purpose. Danger may come back after a day, the rest only when it is clearly worse, or after a year.
export function leave(c, n) {
  const M = memory(c);
  M.left[n.id] = { bad: n.bad, until: c.t + C.day * (n.level === 'danger' ? 1 : C.season * 4) };
  M.now = '';
  M.put = 0;
  M.rest = c.t + KEEP / 2;
}
// an order: asked before it is given (a sold house is still there then); the answer is a function to call when it worked
export function noticed(c, cmd) {
  const q = cmd.cmd || {},
    know = [],
    want = [];
  if (cmd.do === 'tax') want.push('tax');
  else if (cmd.do === 'rations') want.push('rations');
  else if (cmd.do === 'jobs') want.push('jobs');
  else if (cmd.do === 'raise' && cmd.n > 0) know.push('men');
  else if (cmd.do === 'upgrade' || cmd.do === 'upgrade_all') want.push('upgrade');
  else if (cmd.do === 'build') {
    if (q.do === 'house') {
      know.push('b_' + q.kind);
      if (q.kind === 'house') know.push('homes');
    } else if (['wall', 'gate', 'tower'].includes(q.do)) know.push(q.do);
    else if (q.do === 'sell')
      for (const id of q.ids || [q.id]) {
        const p = c.land.pieces.get(id);
        if (p?.sub) want.push('no_' + p.sub);
      }
  }
  return () => {
    const M = memory(c);
    for (const id of know) if (M.now !== id) M.known[id] = (M.known[id] || 0) + 1;
    for (const k of want) M.chose[k] = c.t;
    if (cmd.do === 'rations') M.meal = c.t;
  };
}
