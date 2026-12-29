// The ranked goals of the kingdom, and what the council makes of them.
// c.council.goals = [{ id, kind, place? }], best first. The whole council works from the top down; what a higher goal waits for is kept back for it, the rest goes to the next.
//   goals_step(c)            once a second, before anybody thinks: finished goals, the food outlook, what each office makes of the list
//   goal_order(c, cmd)       goal_add, goal_drop, goal_move, give_back
//   build_goals(M, c, pl)    what M builds in this place; work_hands_out: who works where; feed(): buying food; soldiers(): the army of the goals
//   status(c)                what everybody really does or waits for
//   K.hold                   single things the player decided by hand; K.eye = the food of the coming year; K.trade = what the market brings in a day
import { Defs } from './defs.js';
import { stands, count, plural, pace, crowd_of } from './city.js';
import { power } from './lords.js';
import { bot_upgrade, horses, upgrade_queue, service } from './upgrade.js';
import { ahead, food_needs, rests, eats } from './food.js';
import { FOOD_TRADES, n_many } from './leaf.js';
import { linked, built, room_for, mouths } from './realm.js';
import { home, folk_pace } from './people.js';
import { buy_price, wait_for, TECH } from './research.js';
import { flow_all } from './explain.js';
import { hard } from './difficulty.js';
import { mode_of } from './council/jobs.js';
import { full_council } from './slots.js';
import * as Wings from './wings.js';
import { afford, helps, soldiers_pay, FEW } from './worth.js';
import {
  who,
  log,
  raise_house,
  build_home,
  build_place,
  men_of,
  home_guard,
  guard_of,
  wanted,
  ready_for,
  under_attack,
  hands_off,
  danger,
} from './council.js';
import { seat_id } from './seat.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  DAY = C.day,
  no = (why) => ({ ok: false, why }),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  sum = (L, f) => {
    let n = 0;
    for (const x of L) n += f(x);
    return n;
  };
const some = (n, w) => `${n} ${n === 1 ? w : w + 's'}`,
  low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const GOALS = {
  food: ['Food for everybody', 'Fields, mills, a full storehouse. Nobody goes hungry.'],
  grow: ['Grow the people', 'Homes, and work for everybody who comes.'],
  army: ['A strong army', 'More soldiers, beds and better weapons.'],
  take: ['Take a place', 'Everybody helps until we are strong enough. Then the army marches.'],
  gold: ['Fill the chest', 'Markets, trade and fair taxes.'],
  happy: ['Happy people', 'Taverns, chapels, feasts and low taxes.'],
  walls: ['Strong walls', 'Walls, gates and towers, and men to hold them.'],
};
export const GOAL_KINDS = Object.keys(GOALS),
  DEFAULTS = ['food', 'grow', 'army', 'gold'],
  MOST = 8;
export const goal_name = (c, g) => (g.kind === 'take' ? `Take ${c.places.get(g.place)?.name}` : GOALS[g.kind][0]);
export const has_goals = (c) => !!c.council?.goals?.length;
const at = (c, ...kinds) => {
    const i = c.council.goals.findIndex((g) => kinds.includes(g.kind));
    return i < 0 ? 99 : i;
  },
  goal_id = (c, kind) => c.council.goals.find((g) => g.kind === kind)?.id || 0;
export const take_goal = (c) => c.council?.goals?.find((g) => g.kind === 'take') || null;

// ---------------------------------------------------------------- the list
const fresh_goal = (K, kind, place) => ({ id: K.next++, kind, ...(place && { place }) });
export function first_goals(K) {
  if (!K.goals) K.goals = DEFAULTS.map((k) => fresh_goal(K, k));
}
// The general reads his marching orders in K.orders: a goal to take a place stands there too, with the number of its goal.
function mirror(c, K) {
  for (let i = K.orders.length - 1; i >= 0; i--) {
    const o = K.orders[i];
    if (o.goal && !K.goals.some((g) => g.id === o.goal)) K.orders.splice(i, 1);
  }
  for (const g of K.goals)
    if (g.kind === 'take' && !K.orders.some((o) => o.goal === g.id)) {
      const o = K.orders.find((o) => o.kind === 'take' && o.place === g.place);
      if (o) o.goal = g.id;
      else K.orders.push({ id: K.next++, kind: 'take', place: g.place, goal: g.id });
    }
  const n = (o) => (o.goal ? K.goals.findIndex((g) => g.id === o.goal) : -1),
    T = K.orders.filter((o) => o.goal).sort((a, b) => n(a) - n(b));
  let i = 0;
  K.orders.forEach((o, k) => {
    if (o.goal) K.orders[k] = T[i++];
  });
}
export const own_orders = (K) => (K?.orders || []).filter((o) => !o.goal);
export function add_goal(c, K, kind, place) {
  K.goals ||= [];
  const g = fresh_goal(K, kind, place);
  // a place to take is what you want now: it goes to the top, only bread stays above it
  if (kind === 'take') {
    let i = K.goals[0]?.kind === 'food' ? 1 : 0;
    while (K.goals[i]?.kind === 'take') i++;
    K.goals.splice(i, 0, g);
  } else K.goals.push(g);
  mirror(c, K);
  rethink(c, K);
  return g;
}
const rethink = (c, K) => {
  if (c.full) return;
  say_all(c, K);
  for (const id in K.seat) {
    const S = K.seat[id];
    S.at = Math.min(S.at, c.t + 1);
    S.need = '';
  }
};
export function goal_order(c, cmd, mk) {
  const K = c.council,
    w = cmd.what;
  if (w === 'goal_add') {
    if (!Object.hasOwn(GOALS, cmd.kind ?? '')) return no('Which goal?');
    const L = K?.goals || [],
      q = c.places.get(cmd.place);
    if (cmd.kind === 'take') {
      if (!q) return no('Which place?');
      if (q.owner === 'you') return no(`${q.name} is yours already.`);
    }
    if (L.some((g) => g.kind === cmd.kind && (g.kind !== 'take' || g.place === cmd.place))) return no('That goal is on your list already.');
    if (L.length >= MOST) return no('Eight goals are enough. Take one away first.');
    const l = cmd.kind === 'take' && c.lords.get(q.owner);
    return {
      ...mk((k) => ({ id: add_goal(c, k, cmd.kind, cmd.kind === 'take' ? cmd.place : '').id })),
      why: l && !l.at_war ? `This will start a war with ${l.name}.` : '',
    };
  }
  if (w === 'give_back') {
    const key = cmd.key;
    if (typeof key !== 'string' || !K?.hold || !Object.hasOwn(K.hold, key)) return no('Nothing to give back.');
    return mk((k) => {
      give_back(c, k, key);
    });
  }
  const i = K?.goals ? K.goals.findIndex((g) => g.id === cmd.id) : -1;
  if (i < 0) return no('That goal is gone.');
  if (w === 'goal_drop')
    return mk((k) => {
      k.goals.splice(i, 1);
      mirror(c, k);
      rethink(c, k);
    });
  if (!Number.isInteger(cmd.to) || cmd.to < 0 || cmd.to >= K.goals.length) return no('It cannot go further.');
  return mk((k) => {
    const [g] = k.goals.splice(i, 1);
    k.goals.splice(cmd.to, 0, g);
    mirror(c, k);
    rethink(c, k);
  });
}

// ---------------------------------------------------------------- what you decided by hand
export const held = (c, topic, place = seat_id(c), trade = '') => !!c.council?.hold?.[topic + ':' + place + (trade && ':' + trade)];
const cities = (c) => c.mine().filter((p) => p.kind === 'home' || p.kind === 'castle');
export function hold_text(c, key) {
  const [topic, place, trade] = key.split(':'),
    pl = c.places.get(place),
    n = pl?.name || 'a place that is gone';
  if (topic === 'jobs') {
    const j = pl?.jobs?.find((x) => x.id === trade),
      w = pl?.want?.[trade],
      T = C.trade[trade]?.name || trade;
    return w === undefined ? `${T} in ${n}: all the jobs are open` : `${T} in ${n}: no more than ${w}${j ? ` of ${j.max}` : ''}`;
  }
  return topic === 'tax'
    ? `${pl?.tax === 0 ? 'No' : C.tax[pl?.tax ?? 2].name} tax in ${n}`
    : topic === 'rations'
      ? `${C.rations[pl?.rations ?? 1].name} meals in ${n}`
      : `The walls and gates of ${n}`;
}
export function hold(c, key, x = {}) {
  const K = c.council;
  (K.hold ||= {})[key] = { t: Math.round(c.t), text: hold_text(c, key), ...x };
}
function give_back(c, K, key) {
  const [topic, place, trade] = key.split(':');
  delete K.hold[key];
  if (topic === 'jobs') {
    const pl = c.places.get(place);
    if (pl?.want) delete pl.want[trade];
  }
  if (!c.full) for (const id in K.seat) K.seat[id].at = Math.min(K.seat[id].at, c.t + 1);
  for (const k in K.wait) if (/jobs|tax|rations/.test(k)) delete K.wait[k];
}
export function topic_order(c, K, topic) {
  // a whole matter at once, as older buttons and tests do it
  const mine = Object.keys((K.hold ||= {})).filter((k) => k.startsWith(topic + ':'));
  if (mine.length) {
    for (const k of mine) give_back(c, K, k);
    return;
  }
  if (topic === 'jobs') {
    for (const pl of c.mine()) for (const j of pl.jobs || []) hold(c, `jobs:${pl.id}:${j.id}`);
    return;
  }
  for (const pl of topic === 'tax' ? cities(c) : topic === 'walls' ? c.mine() : [home(c)]) if (pl && pl.kind !== 'site') hold(c, `${topic}:${pl.id}`);
}
export function hand_holds(c, cmd) {
  const K = c.council,
    place = cmd.place || seat_id(c),
    x = cmd.cmd || {};
  if (cmd.do === 'tax' || cmd.do === 'rations') hold(c, `${cmd.do}:${place}`);
  if (cmd.do === 'jobs') {
    const pl = c.places.get(place),
      w = pl?.want?.[cmd.trade],
      j = pl?.jobs?.find((x) => x.id === cmd.trade),
      key = `jobs:${place}:${cmd.trade}`;
    if (w === undefined || (j && w >= j.max)) delete K.hold?.[key];
    else hold(c, key);
  } // all jobs open again: nothing is held
  if (cmd.do === 'build' && (x.do === 'wall' || x.do === 'gate' || (x.do === 'change' && x.set)) && !K.walls[place]?.k) hold(c, 'walls:' + place);
}

// ---------------------------------------------------------------- a council from an older save
export function council_wake(c) {
  const K = c.council;
  if (!K || K.v >= 2) return;
  K.v = 2;
  K.hold = {};
  const say = (K.tell = []),
    t = (k) => ({ t: K.left[k] === true ? 0 : K.left[k] || 0, old: 1 });
  if (K.left.tax) for (const pl of cities(c)) hold(c, 'tax:' + pl.id, t('tax'));
  if (K.left.rations) hold(c, 'rations:home', t('rations'));
  if (K.left.walls)
    for (const pl of c.mine())
      if (pl.id === seat_id(c) || (!K.walls[pl.id]?.k && c.land.of_place(pl.id).some((q) => q.kind === 'wall' && !q.dead)))
        hold(c, 'walls:' + pl.id, t('walls'));
  for (const pl of c.mine()) for (const k in pl.want || {}) if (C.trade[k]) hold(c, `jobs:${pl.id}:${k}`, t('jobs'));
  for (const k of ['tax', 'rations', 'walls', 'jobs']) delete K.left[k];
  if (!Object.keys(K.seat).length) return;
  const G = K.seat.home;
  if (G) {
    delete K.seat.home;
    if (K.seat.steward) {
      const n = who(c, G.who, 'home')?.name;
      say.push(
        `${n || 'The governor'} no longer rules ${home(c)?.name}: two people built there, and got in each other's way. The steward builds there now.`,
      );
    } else {
      K.seat.steward = { ...G, say: 'grow' };
      say.push(`${who(c, G.who, 'steward')?.name || 'The governor'} of ${home(c)?.name} is now your steward.`);
    }
  }
  if (!K.goals && Object.keys(K.seat).length) {
    K.goals = [fresh_goal(K, 'food')];
    for (const o of K.orders)
      if (o.kind === 'take' && !o.paused && c.places.get(o.place) && c.places.get(o.place).owner !== 'you' && K.goals.length < 5)
        K.goals.push(fresh_goal(K, 'take', o.place));
    for (const k of ['army', 'grow', 'gold']) K.goals.push(fresh_goal(K, k));
    mirror(c, K);
    say.push(
      `Your council now works by a ranked list of goals. First: ${K.goals
        .slice(0, 3)
        .map((g) => low(goal_name(c, g)))
        .join(', then ')}. Change it on the council page.`,
    );
  }
  say_all(c, K);
}

// ---------------------------------------------------------------- once a second
export function goals_step(c, K) {
  if (K.tell) {
    for (const t of K.tell) c.tell('council', t, home(c)?.p || null);
    delete K.tell;
  }
  if (!K.goals && Object.keys(K.seat).length) {
    first_goals(K);
    say_all(c, K);
  }
  for (const key in K.hold || {}) if (c.places.get(key.split(':')[1])?.owner !== 'you') delete K.hold[key];
  const T = (K.trade ||= { day: c.day, g: 0, avg: 0 });
  if (T.day !== c.day) {
    T.avg = Math.round(T.avg ? T.avg * 0.5 + T.g * 0.5 : T.g);
    T.g = 0;
    T.day = c.day;
  }
  if (!K.goals) return;
  const n = K.goals.length;
  for (const g of [...K.goals])
    if (g.kind === 'take' && c.places.get(g.place)?.owner === 'you') {
      K.goals.splice(K.goals.indexOf(g), 1);
      const next = K.goals[0],
        t = `${c.places.get(g.place).name} is yours`;
      log(c, 'general', t);
      c.tell('council', `${t}: that goal is reached.${next ? ` Now first: ${low(goal_name(c, next))}.` : ''}`, c.places.get(g.place).p, 'good');
    }
  mirror(c, K);
  if (n !== K.goals.length) say_all(c, K);
  if (!K.goals.length) return;
  if (!K.eye || c.t >= K.eye.t + 45) look_ahead(c, K);
}
// The food of the next twelve days: what is eaten, what is made on average, the lowest point and when it comes.
export function look_ahead(c, K = c.council) {
  const h = home(c);
  if (!h?.larder) return;
  const a = ahead(c, h),
    eat = sum(linked(c), (q) => mouths(q) * eats(q)) + c.away() * 0.6;
  let lo = h.store.food,
    day = 0;
  for (const x of a.days)
    if (x.left < lo) {
      lo = x.left;
      day = x.day;
    }
  const zero = a.days.find((x) => x.left < eat * 0.25);
  K.eye = {
    t: Math.round(c.t),
    low: Math.round(lo),
    low_day: day,
    out: zero ? zero.day : 0,
    made: Math.round(a.made),
    eat: Math.round(eat),
    short: Math.round(eat * 1.12 - a.made),
  };
}
const falls = (c) => {
  const f = flow_all(c).food;
  return f < 0 ? -f : 0;
};
export const starving = (c) => {
  const h = home(c),
    f = falls(c);
  return f > 0 && h.store.food / f < 2;
}; // people would go hungry within two days
const lean = (c) => {
  const E = c.council.eye;
  return !!E && (E.short > 0 || E.low < E.eat);
};
// the list as it is worked through now: bread comes first when it is nearly gone, whatever the list says
export function in_order(c) {
  const L = c.council.goals;
  if (L[0]?.kind === 'food' || !starving(c)) return L;
  return [L.find((g) => g.kind === 'food') || { id: 0, kind: 'food' }, ...L.filter((g) => g.kind !== 'food')];
}

// What each office would have been told: the rest of the council reads it.
function say_all(c, K) {
  if (c.full) return; // chairs belong to rows there, and each row has its aim
  if (!K.goals?.length) {
    for (const id in K.seat) {
      const S = K.seat[id];
      if (S.own) {
        S.say = S.own;
        delete S.own;
      }
    }
    return;
  }
  const war = at(c, 'take', 'army', 'walls'),
    top = K.goals[0].kind,
    city = at(c, 'food', 'grow', 'gold', 'happy');
  for (const id in K.seat) {
    const S = K.seat[id];
    S.own ||= S.say;
    S.say =
      id === 'steward'
        ? { food: 'grow', happy: 'fair' }[top] || 'grow'
        : id === 'general'
          ? at(c, 'take', 'army') < 2
            ? 'big'
            : at(c, 'walls') < 2
              ? 'border'
              : 'all'
          : id === 'treasurer'
            ? top === 'gold'
              ? 'fill'
              : at(c, 'happy') < at(c, 'gold', 'take', 'army')
                ? 'happy'
                : 'even'
            : id === 'scholar'
              ? war === 0 || (war === 1 && top === 'food')
                ? 'war'
                : war === 99 && city < 99
                  ? 'city'
                  : 'even'
              : S.own === 'leave'
                ? 'leave'
                : at(c, 'walls') < 2
                  ? 'fort'
                  : 'grow';
  }
}
export { say_all };

// ---------------------------------------------------------------- money
const wage_sum = (c) => {
  let n = 0;
  const put = (u) => {
    for (const k in u) n += u[k] * (C.wage[k] || 0);
  };
  for (const q of c.mine()) {
    if (q.kind !== 'site') put(q.garrison);
    for (const j of q.queue) put({ [j.kind]: j.n });
  }
  for (const a of c.armies.values()) if (a.owner === 'you') put(a.units);
  return n;
};
export const income = (c) => flow_all(c).gold + (c.council.trade?.avg || 0);
const back_up = (c) => Math.round(clamp(wage_sum(c) * 2, 60, 1200)); // gold that is never spent on wishes: the pay of two quiet days
// How many more soldiers the chest can carry for `days` days.
export function purse_for(c, days, most) {
  const W = wage_sum(c),
    N = c.soldiers(),
    g = home(c).store.gold - back_up(c),
    inc = income(c) - Math.max(0, c.council.eye?.short || 0) * 0.55,
    pay = hard(c).pay;
  let n = 0;
  while (n < most) {
    const m = n + 8,
      more = pay * ((W + m * 0.55) * (1 + (N + m) / crowd_of(c)) - W * (1 + N / crowd_of(c))),
      left = g - m * 17;
    if (left < 0 || left + days * Math.min(0, inc - more) < 0) break;
    n = m;
  }
  return Math.min(n, afford(c, most, Math.max(20, days))); // and never more than what comes in can carry
}

// ---------------------------------------------------------------- the army the goals ask for
const free_power = (c, K, S, place) => {
  const h = home(c);
  if (Wings.attack_plan) return Wings.attack_plan(c, place).can || 0;
  if (Wings.free_men) return sum(c.mine(), (p) => power(Wings.free_men(c, p) || {}));
  return power(h.garrison) - home_guard(c, K, S || { say: 'all' });
};
export function take_need(c, place) {
  const K = c.council,
    q = c.places.get(place),
    castle = q.kind === 'castle',
    need = Math.max(castle ? 30 : 4, c.strength_at(q) * (castle ? 0.72 : 1.35), Wings.beaten_need(c, q)) * 1.06,
    have = Math.max(0, free_power(c, K, K.seat.general, place));
  const out = Object.keys(K.armies).some((id) => K.armies[id].job === 'take' && K.armies[id].place === place && c.armies.has(+id));
  return { need: Math.round(need), have: Math.round(have), lack: out ? 0 : Math.max(0, Math.round(need - have)), out };
}
let plan_key = '',
  plan_v = null;
export function army_plan(c) {
  const key = c.n + '/' + c.council.goals.map((g) => g.id).join();
  if (plan_v && plan_v.c === c && plan_key === key) return plan_v;
  plan_key = key;
  const K = c.council,
    have = men_of(c),
    all = sum(c.mine(), (p) => p.people) + have,
    S = K.seat.general,
    base = Math.round(wanted(c, S?.say || 'all')),
    T = take_goal(c),
    ti = at(c, 'take'),
    ai = at(c, 'army'),
    t = T && take_need(c, T.place);
  let want = base,
    goal = goal_id(c, 'army') || T?.id || 0;
  const most = Math.max(0, Math.floor(all * 0.42) - have);
  let cap = 0;
  if (t?.lack > 0) {
    cap = purse_for(c, ti < 2 ? 8 : 3, most);
    want = Math.max(want, have + Math.min(cap, Math.ceil(t.lack / 1.45 / (Wings.free_men ? clamp((K.force?.attack ?? 50) / 100 + 0.2, 0.4, 1) : 1))));
    goal = T.id;
  } else if (ai < 99 && c.t > 2400) {
    const most = Math.floor(all * (0.34 + (home(c).store.gold > 2500 ? clamp((sum(c.mine(), idle_of) / all) * 0.6, 0, 0.1) : 0))) - have;
    cap = purse_for(c, 40, most);
    if (home(c).store.gold > 700) want = Math.max(want, have + Math.min(cap, 24));
  }
  if (want > have) want = have + Math.min(want - have, purse_for(c, t?.lack > 0 && ti < 2 ? 8 : 40, Math.ceil(want - have))); // what nobody can pay is not raised, whoever asks for it
  return (plan_v = {
    c,
    want,
    have,
    base,
    lack: Math.max(0, want - have),
    beds: c.room_left(),
    t,
    goal,
    poor: (!!t?.lack && cap < 8) || (base > have && want - have < 2),
  });
}
const TOO_DEAR = (c) => {
  const p = soldiers_pay(c);
  return `More gold: ${n_many(p.men, 'soldier')} cost ${Math.round(p.all)} a day, and income can’t cover any more.`;
};
const idle_of = (pl) => pl.idle || 0,
  workers = (pl) => Math.max(1, pl.people * C.workers);
function pick_kind(c, pl, have) {
  const s = pl.store,
    st = stands(c, pl),
    n = (k) => men_of(c, k),
    share = (k) => n(k) / Math.max(30, have);
  if (horses(st) && s.iron > 30 && s.food > pl.people && c.preview({ do: 'raise', place: pl.id, kind: 'knight', n: 2 }).ok) return ['knight', 2];
  if (s.iron > 45 && share('swords') < 0.5) return ['swords', 16];
  if (s.iron > 30 && share('crossbow') < 0.2) return ['crossbow', 12];
  return [share('archer') < share('spear') ? 'archer' : 'spear', 16];
}
const stay = (c, pl) => Math.max(30, pl.room * (pl.id === seat_id(c) ? 0.88 : 0.75)); // so many always stay at home, or the place dies out
// Raises what is missing where hands are idle, and calls home who stands too far away to help.
export function soldiers(M, c, K, S, h) {
  if (!has_goals(c) || at(c, 'take', 'army') === 99 || c.t < 900 || (c.last_war === 2 && c.league.stage !== 'rest' && !c.over && h.store.gold < 4000))
    return false;
  const P = army_plan(c),
    T = P.t,
    mark = () => {
      M.goal = P.goal;
      M.topic = 'soldiers';
    };
  if (
    T?.lack > 0 &&
    !Wings.free_men &&
    !danger(c) &&
    !Object.values(K.armies).some((j) => j.from) &&
    h.store.food > (K.eye?.eat || 0) * 1.1 &&
    M.soon(c, 'gather', 15)
  )
    for (const pl of c.mine()) {
      if (pl.id === seat_id(c) || pl.kind === 'site' || pl.siege || hands_off(c, pl) || Object.values(K.armies).some((j) => j.from === pl.id)) continue;
      const spare = count(pl.garrison) - guard_of(c, pl, K.seat[pl.id]?.say === 'fort' ? 'border' : S.say) - 2;
      if (spare < 5 || h.store.food < (K.eye?.eat || 0) * 0.8 + spare * 6) continue;
      if (
        K.orders.some(
          (o) => !o.paused && (o.kind === 'keep' || o.kind === 'send') && (o.place === pl.id || (o.place === 'every' && pl.kind === 'village')),
        )
      )
        continue;
      const u = {};
      let left = spare;
      for (const k of ['swords', 'knight', 'crossbow', 'pike', 'rider', 'crew', 'archer', 'spear']) {
        const n = Math.min(left, pl.garrison[k] || 0);
        if (n > 0) {
          u[k] = n;
          left -= n;
        }
      }
      mark();
      if (
        count(u) &&
        M.give({ do: 'army', place: pl.id, units: u, hero: '', name: `Men from ${pl.name}` }, `Called ${n_many(count(u), 'soldier')} from ${pl.name}`)
      ) {
        const id = M.out.id;
        K.armies[id] = { job: 'move', to: seat_id(c), from: pl.id };
        M.give({ do: 'home', army: id, place: seat_id(c) }, '');
        return true;
      }
    }
  if (P.lack < 2) {
    if (P.poor) {
      mark();
      M.need = TOO_DEAR(c);
    }
    return false;
  }
  mark();
  if (falls(c) && h.store.food < (K.eye?.eat || 0) * 0.8) {
    M.need = 'More food before more soldiers';
    return false;
  }
  if (P.beds < 2) {
    M.need = 'Beds for more soldiers: barracks are being built';
    return false;
  }
  if (P.poor) {
    M.need = TOO_DEAR(c);
    return false;
  }
  if (
    T?.lack > 0 &&
    men_of(c, 'crew') < 4 &&
    M.soon(c, 'crew', 120) &&
    M.give({ do: 'raise', place: seat_id(c), kind: 'crew', n: 4 }, 'Raised a siege crew')
  )
    return true;
  if (!M.soon(c, 'more_men', 6)) return false;
  // who comes from idle hands costs no work: the place with the most of them first
  const L = c
    .mine()
    .filter(
      (p) =>
        (p.id === seat_id(c) || (p.kind === 'village' && stands(c, p).n.barracks) || (Wings.free_men && p.kind === 'castle')) &&
        !p.siege &&
        !hands_off(c, p) &&
        p.queue.length < 2 &&
        (p.id === seat_id(c) || idle_of(p) > 8) &&
        p.people >= stay(c, p) + 1,
    )
    .sort((a, b) => idle_of(b) - idle_of(a) || (a.id < b.id ? -1 : 1));
  for (const pl of L) {
    const [k, n0] = pick_kind(c, pl, P.have),
      n = Math.min(n0, P.lack, P.beds, idle_of(pl) > 8 ? idle_of(pl) : 4, Math.floor(pl.people - stay(c, pl)));
    if (n < 1) continue;
    if (M.give({ do: 'raise', place: pl.id, kind: k, n }, `Raised ${plural(k)}`, pl, `More soldiers (${P.have} of ${Math.round(P.want)})`)) {
      M.need = '';
      return true;
    }
  }
  return false;
}
// while a place is to be taken nobody is sent out to idle in the villages
export const gathering = (c) => has_goals(c) && at(c, 'take') < 99 && take_need(c, take_goal(c).place).lack > 0;

// ---------------------------------------------------------------- who works where
const TRIM = ['quarry', 'woodcutter'],
  GOOD_OF = { quarry: 'stone', woodcutter: 'wood' };
export function work_out(M, c, K) {
  if (!M.soon(c, 'jobs', 12)) return false;
  const E = K.eye,
    need = E && ((falls(c) > 0 && c.season !== 3 && lean(c)) || starving(c) || E.short > 0);
  for (const pl of c.mine()) {
    if (pl.kind === 'site' || pl.siege || hands_off(c, pl) || !pl.jobs?.length) continue;
    if (c.full && mode_of(c, 'food', pl.id) !== 'do') continue; // workers are yours until you tick food
    const free = idle_of(pl),
      opened = [];
    for (const k in pl.want) {
      const j = pl.jobs.find((x) => x.id === k),
        key = `jobs:${pl.id}:${k}`,
        H_ = K.hold?.[key],
        w = pl.want[k];
      if (H_) {
        if (!(H_.old && need && FOOD_TRADES.includes(k) && j && w < j.max)) continue;
        const f = Math.round(falls(c));
        delete K.hold[key];
        delete pl.want[k];
        const n = j.max - w;
        M.goal = goal_id(c, 'food');
        M.topic = 'food';
        log(c, M.id, `Opened ${n_many(n, 'job')} for ${low(j.name)}`, null, pl.id);
        M.S.act = act(c, M, `Opened ${n_many(n, 'job')} for ${low(j.name)} in ${pl.name}`, pl.id);
        c.tell(
          'council',
          `${f ? `We lose ${f} food a day` : 'The food will not last the year'}, and an old limit of ${w} kept ${n_many(n, 'job')} for ${low(j.name)} in ${pl.name} shut. The steward has opened them.`,
          pl.p,
          'good',
        );
        continue;
      }
      const g = GOOD_OF[k];
      if (g && free < 2 && pl.store[g] > pl.cap.goods * 0.6) continue; // his own cut, still of use
      delete pl.want[k];
      if (j && w < j.max && free > 0) opened.push(j.name);
    }
    if (opened.length) {
      M.goal = 0;
      M.topic = 'jobs';
      log(c, M.id, `Opened jobs for ${low(opened.slice(0, 3).join(', '))}`, null, pl.id);
      M.S.act = act(c, M, `Opened jobs for ${low(opened[0])} in ${pl.name}`, pl.id);
    }
    if (!need) continue;
    // hands go to food first, and when there are none left they come from stores that are full
    let short = 0;
    for (const j of pl.jobs)
      if (FOOD_TRADES.includes(j.id) && !rests(j.id, c.season) && !held(c, 'jobs', pl.id, j.id) && j.n < j.max) {
        short += j.max - j.n;
        if (pl.order[0] !== j.id) {
          pl.order.splice(pl.order.indexOf(j.id), 1);
          pl.order.unshift(j.id);
        }
      }
    if (short && free < 2)
      for (const k of TRIM) {
        const j = pl.jobs.find((x) => x.id === k);
        if (j && j.n > 3 && !held(c, 'jobs', pl.id, k) && pl.store[GOOD_OF[k]] > pl.cap.goods * 0.7) {
          pl.want[k] = Math.ceil(j.n / 2);
          short -= j.n - pl.want[k];
          if (short <= 0) break;
        }
      }
    if (short > 3 && M.soon(c, 'moved' + pl.id, DAY / 2)) {
      M.goal = goal_id(c, 'food');
      M.topic = 'food';
      log(c, M.id, 'Sent more hands to the fields and kitchens', null, pl.id);
      M.S.act = act(c, M, `Sent more hands to the fields in ${pl.name}`, pl.id);
    }
  }
  return false;
}
export const act = (c, M, text, place = '') => ({ t: Math.round(c.t), text, place, goal: M.goal || 0, topic: M.topic || 'build' });

// ---------------------------------------------------------------- buying food
// an army takes bread along: it lies ready before it leaves
const bags = (c) => {
  const T = take_goal(c),
    t = T && take_need(c, T.place);
  return t && !t.out && t.lack < t.need * 0.4 ? bread_for(c, T.place) : 0;
};
export const bread_for = (c, place) =>
  !has_goals(c) ? 0 : Math.min(home(c).cap.food * 0.6, (take_need(c, place).need / 1.4) * 8 + (c.council.eye?.eat || 0) * 0.6);
export function feed(M, c, K, h) {
  const E = K.eye,
    s = h.store;
  if (!E || !stands(c, h).n.market || K.left.trade || !M.soon(c, 'food', 15)) return false;
  const f = falls(c),
    full = s.food > h.cap.food * 1.1;
  M.goal = goal_id(c, 'food');
  M.topic = 'food';
  const O = K.orders.find((o) => o.kind === 'food' && !o.paused),
    aim = Math.max(E.eat * (c.season === 3 ? 1.7 : c.season === 2 ? 2.2 : 1.8), O ? Math.min(h.cap.food * 0.9, E.eat * O.n) : 0, bags(c) * 1.05);
  const now = s.food < aim && (f > 0 || O || bags(c) > s.food),
    later = !full && c.season < 3 && E.low < E.eat * 0.8 && E.out && E.out < 8 && s.gold > back_up(c) + 500;
  if (!now && !later) return false;
  const p = buy_price(c, 'food') * (c.season === 3 ? 1.4 : 1),
    want = now ? Math.max(100, aim - s.food) : E.eat - E.low,
    buy = Math.round(Math.min(want, Math.max(150, E.eat * 0.35), (Math.max(0, s.gold - (starving(c) ? 20 : 80)) * 0.5) / p));
  if (buy < 12) {
    if (now && f) M.need = 'Gold, to buy food';
    return false;
  }
  if (M.give({ do: 'trade', place: seat_id(c), good: 'food', n: buy }, 'Bought food', h, 'Food from the market')) {
    if (later) E.low += buy;
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- what is built, goal by goal
const full_up = (c, pl) => room_for(pl) > 0 && built(c, pl) >= room_for(pl),
  many_idle = (pl) => idle_of(pl) > Math.max(6, workers(pl) * 0.12);
export const no_homes = (c, pl) =>
  has_goals(c) && c.t > 1800 && pl.people > 60 && (many_idle(pl) || c.council.eye?.short > c.council.eye?.eat * 0.12); // work first, then more people
function improve(M, c, pl, kinds) {
  if (pl.upgrades || pl.mending || pl.siege || c.t < 900) return false;
  const more = M.more || {},
    s = pl.store;
  if (s.stone < 90 + (more.stone || 0) || s.iron < 16 + (more.iron || 0)) return false;
  for (const k of kinds) if ((!K_held(c, pl) || !['gate', 'tower', 'wall'].includes(k)) && tall(M, c, pl, k)) return true;
  return false;
}
const tall = (M, c, pl, k) => {
  M.style = 'tall';
  const r = bot_upgrade(M, c, pl, k);
  M.style = 'steady';
  return r;
}; // the sort of builder who improves what he is told to
const K_held = (c, pl) => held(c, 'walls', pl.id);
function tries(M, c, pl, L) {
  if (full_up(c, pl)) return false;
  for (const [k, yes] of L)
    if (yes && H[k] && !(pl.kind === 'village' && Defs.REALM.village.not.includes(k))) {
      M.poor = false;
      if (raise_house(M, c, pl, k)) return true;
      if (M.lack || M.looked > 2) return false;
    }
  return false;
}
const STEP = {
  food(M, c, pl) {
    const E = M.K.eye,
      st = stands(c, pl),
      n = (k) => st.n[k] || 0;
    if (!E) return false;
    const need = E.short > 0 || E.low < E.eat;
    if ((M.K.wait['cap'] || 0) <= c.t && pl.cap.food < E.eat * 3.4 + 200 && c.t > 1200 && tries(M, c, pl, [['granary', n('granary') < 14]])) {
      M.K.wait['cap'] = Math.round(c.t + 40);
      return true;
    }
    if (!need) return false;
    if (improve(M, c, pl, ['farm', 'mill', 'fisher', 'bakery', 'pasture', 'hunter', 'butcher', 'granary'])) return true;
    if (idle_of(pl) < 3 || E.short <= 0) return false;
    const F = food_needs(c, Object.assign(Object.create(pl), { people: 5000 }), st, 'mixed'),
      late = F.later.filter((k) => k !== 'hopfield' && k !== 'brewery');
    if (
      tries(M, c, pl, [
        ...late.map((k) => [k, true]),
        ['fisher', n('fisher') < 1 + n('farm') / 3],
        ...F.first.map((k) => [k, true]),
        ['orchard', true],
        ['hunter', n('hunter') < 6],
        ['pasture', true],
        ['fisher', n('fisher') < 8],
      ])
    ) {
      E.short -= 35;
      return true;
    }
    return false;
  },
  grow(M, c, pl) {
    if (pl.id === seat_id(c)) return build_home(M, c, pl, 'grow') || jobs_for(M, c, pl);
    if ((pl.kind === 'village' && !no_homes(c, pl) && build_place(M, c, pl, 'grow')) || (pl.kind === 'castle' && build_place(M, c, pl, 'grow')))
      return true;
    return jobs_for(M, c, pl);
  },
  army(M, c, pl) {
    const P = army_plan(c),
      n = stands(c, pl).n,
      s = pl.store;
    if (P.lack < 2 && !P.poor) return false;
    if (
      P.beds < Math.min(P.lack, 30) &&
      (improve(M, c, pl, ['barracks']) || tries(M, c, pl, [['barracks', pl.kind !== 'village' || (n.barracks || 0) < 3]]))
    )
      return true;
    return (
      tries(M, c, pl, [
        ['smithy', !n.smithy && pl.id === seat_id(c)],
        ['mine', s.iron < 120 && idle_of(pl) > 3 && (n.mine || 0) < 3],
        ['stable', pl.id === seat_id(c) && s.iron > 200 && (n.stable || 0) < 1 + pl.people / 200],
        ['market', P.poor && idle_of(pl) > 2 && helps(c, pl, 'market').ok],
      ]) || improve(M, c, pl, [...(P.poor ? ['market'] : []), 'smithy', 'mine'])
    );
  },
  take(M, c, pl, g) {
    return take_need(c, g.place).lack > 0 && STEP.army(M, c, pl);
  },
  gold(M, c, pl) {
    return (idle_of(pl) > 2 && tries(M, c, pl, [['market', helps(c, pl, 'market').ok]])) || improve(M, c, pl, ['market', 'mine', 'quarry']);
  },
  happy(M, c, pl) {
    const st = stands(c, pl),
      n = st.n;
    if (pl.mood > 85) return false;
    return (
      tries(M, c, pl, [
        ['well', !n.well],
        ['tavern', service(st, 'tavern') < pl.people],
        ['chapel', service(st, 'chapel') < pl.people],
      ]) || improve(M, c, pl, ['tavern', 'chapel', 'well'])
    );
  },
  walls(M, c, pl) {
    const n = stands(c, pl).n;
    return (
      c.t > 1500 &&
      (tries(M, c, pl, [
        ['watchtower', !n.watchtower],
        ['bell', !n.bell && pl.id === seat_id(c)],
      ]) ||
        improve(M, c, pl, ['gate', 'tower', 'wall']))
    );
  },
};
const TOPIC = { food: 'food', grow: 'build', army: 'soldiers', take: 'soldiers', gold: 'gold', happy: 'mood', walls: 'build' };
// Places to work for those who have none, of the sort that serves the list.
function jobs_for(M, c, pl) {
  if (idle_of(pl) < 4 || c.t < 900) return false;
  const st = stands(c, pl),
    n = (k) => st.n[k] || 0,
    s = pl.store,
    cap = pl.cap.goods,
    E = M.K.eye,
    was = M.topic;
  M.topic = 'jobs';
  const L = [
    ['farm', E && E.short > -60],
    ['woodcutter', s.wood < cap * 0.4],
    ['quarry', s.stone < cap * 0.4],
    ['mine', s.iron < cap * 0.3 && n('mine') < 3],
    ['market', n('market') < 1 + pl.people / 50],
    ['tavern', service(st, 'tavern') < pl.people],
    ['chapel', service(st, 'chapel') < pl.people],
    ['scriptorium', c.research && n('scriptorium') < pl.people / 130],
    ['farm', E && E.short > -400],
    ['orchard', E && E.short > -400 && n('orchard') < pl.people / 40],
    ['fisher', E && E.short > -400 && n('fisher') < pl.people / 40],
    ['woodcutter', n('woodcutter') < 2 + pl.people / 20],
    ['quarry', n('quarry') < 2 + pl.people / 30],
    ['hunter', n('hunter') < 6],
  ];
  const r = tries(M, c, pl, L);
  if (!r) M.topic = was;
  else if (E && L[0][1] && /farm/.test(M.S.act?.text || '')) E.short -= 30;
  return r;
}
export function build_goals(M, c, pl) {
  if (under_attack(c, pl) || pl.kind === 'site') return false;
  M.more = {};
  M.looked ||= 0;
  for (const g of in_order(c)) {
    M.goal = g.id;
    M.topic = TOPIC[g.kind];
    M.lack = null;
    M.poor = false;
    const need = M.need;
    M.need = '';
    if (STEP[g.kind](M, c, pl, g)) {
      M.need = need;
      return true;
    }
    if (M.need) {
      M.S.wants = { goal: g.id, topic: M.topic, place: pl.id };
    }
    if (need) M.need = need;
    // what this goal waits for stays untouched by the next ones, but not for ever: after two days they may have it
    if (M.lack) {
      const W = M.K.wait,
        k = 'save' + pl.id + g.id;
      if (!(W[k] > c.t - DAY)) W[k] = Math.round(c.t + DAY * 2);
      if (W[k] > c.t) for (const x in M.lack) M.more[x] = (M.more[x] || 0) + M.lack[x];
    }
    if (M.looked > 2) return false;
  }
  M.goal = 0;
  M.topic = 'build';
  M.lack = null;
  if (at(c, 'grow') === 99 && ((pl.id === seat_id(c) && build_home(M, c, pl, 'save')) || jobs_for(M, c, pl))) return true;
  // the stores are filling: everything gets better
  const s = pl.store,
    cap = pl.cap.goods;
  if (s.stone > cap * 0.4 && s.iron > 60 && !M.more.stone && M.soon(c, 'better' + pl.id, 20))
    return improve(M, c, pl, [
      ...in_order(c).flatMap(
        (g) =>
          ({
            food: ['farm', 'mill', 'granary'],
            take: ['barracks', 'smithy'],
            army: ['barracks', 'stable'],
            gold: ['market', 'mine'],
            happy: ['tavern', 'chapel'],
            walls: ['gate', 'tower'],
            grow: ['well'],
          })[g.kind],
      ),
      'market',
      'tavern',
      'chapel',
      'mine',
      'quarry',
      'scriptorium',
      'storehouse',
      'bakery',
      'fisher',
      'pasture',
      'orchard',
      'gate',
      'tower',
    ]);
  return false;
}
// what the market must not sell, because the first goals need it
export function keep_goods(c) {
  const o = { wood: 0, stone: 0, iron: 0 };
  if (!has_goals(c)) return o;
  const P = at(c, 'take', 'army') < 3 ? army_plan(c) : null;
  o.wood = 300;
  o.stone = 250;
  if (P?.lack) {
    o.wood += Math.ceil(Math.max(0, P.lack - P.beds) / 12) * 50 + P.lack * 3;
    o.stone += Math.ceil(Math.max(0, P.lack - P.beds) / 12) * 20;
    o.iron = 60 + P.lack * 2;
  }
  return o;
}

// ---------------------------------------------------------------- the truth about what they do
const FOODS = new Set([...FOOD_TRADES, 'granary']);
const kinds_of = (L) => {
  const n = {};
  for (const u of L) n[u.name] = (n[u.name] || 0) + 1;
  return Object.entries(n)
    .slice(0, 3)
    .map(([k, v]) => (v > 1 ? `${v} × ${low(k)}` : low(k)))
    .join(', ');
};
export function status(c) {
  const K = c.council,
    out = [];
  if (!K) return out;
  if (c.full) return full_council().status(c);
  const G = K.goals || [],
    gid = (...k) => G.find((g) => k.includes(g.kind))?.id || 0,
    E = K.eye,
    h = home(c),
    late = c.t - DAY / 2;
  const put = (id, topic, place, doing, blocked, eta, goal) =>
    out.push({
      office: id,
      name: who(c, K.seat[id].who, id)?.name || '',
      topic,
      place,
      doing,
      blocked: blocked ? (/[.]$/.test(blocked) ? blocked : blocked + '.') : '',
      eta: eta == null || !Number.isFinite(eta) ? null : Math.max(0, Math.round(eta)),
      goal: goal || 0,
    });
  const last = (S) => (S.act && S.act.t > late ? S.act : null),
    wants = (S) => (S.need ? `Needs ${low(S.need)}` : ''),
    works = (id, places) => {
      // the builders, with the time they still take
      const S = K.seat[id],
        food = [],
        other = [],
        a = last(S),
        w = S.wants,
        f = (topic) => (w && S.need && (w.topic === 'food') === (topic === 'food') ? wants(S) : '');
      let tf = 0,
        to = 0,
        pf = '',
        po = '';
      for (const pl of places)
        for (const u of upgrade_queue(c, pl))
          if (FOODS.has(u.kind)) {
            food.push(u);
            tf = Math.max(tf, u.ready);
            pf ||= pl.id;
          } else {
            other.push(u);
            to = Math.max(to, u.ready);
            po ||= pl.id;
          }
      const line = (L, t, p, topic) => {
        const mine = a && (a.topic === 'food') === (topic === 'food') ? a : null;
        if (!L.length && !mine && !f(topic)) return;
        put(
          id,
          topic === 'food' ? 'food' : mine?.topic || (L.length ? 'build' : w.topic),
          p || mine?.place || (w && f(topic) ? w.place : '') || places[0]?.id || seat_id(c),
          [mine && !(L.length && /^Improved/.test(mine.text)) && `${mine.text}`, L.length && `Improving: ${kinds_of(L)}`]
            .filter(Boolean)
            .map((t) => t + '.')
            .join(' '),
          f(topic),
          L.length ? t : null,
          mine?.goal || (topic === 'food' ? gid('food') : w && f(topic) ? w.goal : gid('grow')),
        );
      };
      line(food, tf, pf, 'food');
      line(other, to, po, 'build');
    };
  for (const id in K.seat) {
    const S = K.seat[id],
      n0 = out.length;
    if (id === 'steward') {
      works(
        id,
        c.mine().filter((p) => !K.seat[p.id] && p.kind !== 'site' && !K.off[p.id]),
      );
      const men = sum(c.mine(), (p) => idle_of(p)),
        all = sum(c.mine(), (p) => p.people);
      if (G.length && men > all * 0.08 + 6)
        put(
          id,
          'jobs',
          seat_id(c),
          '',
          `${n_many(men, 'person has', 'people have')} no work. ${full_all(c) ? 'Most places have no room for more workplaces; the general takes some as soldiers' : 'New workplaces are built one after the other'}`,
          null,
          gid('grow'),
        );
      if (G.length && E && lean(c) && !out.slice(n0).some((x) => x.topic === 'food'))
        put(
          id,
          'food',
          seat_id(c),
          E.short > 0 ? 'Looks for more food: new fields, and buying when the storehouse runs low.' : 'Fills the storehouse for the winter.',
          '',
          null,
          gid('food'),
        );
      if (gid('food') && E && !out.slice(n0).some((x) => x.topic === 'food'))
        put(
          id,
          'food',
          seat_id(c),
          E.out ? `There is food for about ${some(E.out, 'day')}.` : 'There is enough food for the whole year.',
          '',
          null,
          gid('food'),
        );
      if (c.mine().some((p) => p.mending)) {
        const p = c.mine().find((p) => p.mending);
        put(id, 'order', p.id, `The masons are mending ${p.name}.`, p.mend_why || '', null, 0);
      }
      if (out.length === n0)
        put(
          id,
          'build',
          seat_id(c),
          E ? `All is well. Food for ${E.out ? `${E.out} days` : 'the whole year'}.` : 'Looks after the city.',
          wants(S),
          null,
          gid('grow'),
        );
    } else if (id === 'general') {
      const T = take_goal(c);
      if (T) {
        const t = take_need(c, T.place),
          n = c.places.get(T.place).name,
          A = t.out && Object.entries(K.armies).find(([, j]) => j.job === 'take' && j.place === T.place),
          a = A && c.armies.get(+A[0]);
        if (a)
          put(
            id,
            'soldiers',
            T.place,
            a.fight ? `Fighting for ${n}.` : a.path.length ? `The army marches on ${n}.` : `The army stands before ${n}.`,
            '',
            a.path.length ? (dist(a.p, c.places.get(T.place).p) * 1.2) / Math.max(0.5, a.speed) : null,
            T.id,
          );
        else {
          const r = ready_for(c, T.place),
            P = G.length ? army_plan(c) : null,
            q = c.mine().some((p) => p.queue.length);
          put(
            id,
            'soldiers',
            T.place,
            t.lack ? `Gathers men for ${n}: strength ${t.have} of ${t.need}.` : `Ready to march on ${n}.`,
            t.lack ? (!q ? wants(S) : '') || (!q && P?.poor ? 'More gold for soldiers' : '') : r.ok ? '' : r.why,
            t.lack && q && P && !P.poor ? raise_time(c, t.lack) : null,
            T.id,
          );
        }
      }
      const Q = c.mine().filter((p) => p.queue.length);
      if (Q.length) {
        let m = 0,
          t = 0;
        for (const p of Q) {
          m += sum(p.queue, (j) => j.n);
          t = Math.max(t, queue_time(c, p));
        }
        put(id, 'soldiers', Q[0].id, `Trains ${some(m, 'new soldier')}.`, '', t, gid('army') || T?.id);
      }
      const D = danger(c);
      if (D) put(id, 'order', D.order.place, `Watches ${c.who(D.owner)}'s men on the road to ${c.places.get(D.order.place).name}.`, '', null, 0);
      if ((gid('army') && !out.slice(n0).some((x) => x.topic === 'soldiers')) || out.length === n0) {
        const P = G.length ? army_plan(c) : null;
        put(
          id,
          'soldiers',
          seat_id(c),
          P && P.lack < 2
            ? `Has ${P.have} soldiers, as many as we can feed and pay.`
            : last(S)
              ? last(S).text + '.'
              : `Keeps ${men_of(c)} soldiers ready.`,
          wants(S),
          null,
          gid('army'),
        );
      }
    } else if (id === 'treasurer') {
      const a = last(S),
        f = Math.round(income(c)),
        p = soldiers_pay(c),
        dear = f < 0 && p.men >= FEW && p.all > -f;
      put(
        id,
        'gold',
        seat_id(c),
        dear
          ? `The army costs too much: ${n_many(p.men, 'soldier')} cost ${Math.round(p.all)} gold a day, and ${-f} more goes out than comes in.`
          : a
            ? a.text + '.'
            : `Watches the chest: ${f >= 0 ? `about ${f} gold comes in` : `${-f} gold goes out`} each day.`,
        wants(S),
        null,
        gid('gold'),
      );
    } else if (id === 'scholar') {
      const R = c.research,
        t = R?.now && wait_for(c, R.now);
      put(
        id,
        'study',
        seat_id(c),
        R?.now ? `Studies ${low(TECH[R.now].name)}.` : '',
        R?.now ? '' : wants(S) || 'Nothing left to study now',
        t || null,
        0,
      );
    } else {
      const pl = c.places.get(id);
      if (!pl) continue;
      if (K.off[id]) put(id, 'build', id, '', 'You keep this place in your own hands', null, 0);
      else {
        works(id, [pl]);
        if (out.length === n0)
          put(
            id,
            'build',
            id,
            last(S) ? last(S).text + '.' : full_up(c, pl) ? `${pl.name} is full. Everything stands and works.` : 'Nothing to do just now.',
            wants(S),
            null,
            gid('grow'),
          );
      }
    }
  }
  return out;
}
const full_all = (c) => {
  let a = 0,
    b = 0;
  for (const p of c.mine()) if (idle_of(p) > 3) full_up(c, p) ? (a += idle_of(p)) : (b += idle_of(p));
  return a > b;
};
const queue_time = (c, pl) => {
  const s = stands(c, pl),
    f = folk_pace(c, pl);
  let t = 0;
  for (const j of pl.queue) {
    const [a, b] = pace(s, j.kind);
    t += (Math.max(0, j.t) + (j.n - 1) * C.raise_time[j.kind]) / a / b / f;
  }
  return t;
};
const raise_time = (c, lack) => {
  const h = home(c),
    [a, b] = pace(stands(c, h), 'swords');
  return queue_time(c, h) + ((lack / 1.45) * C.raise_time.swords) / a / b / folk_pace(c, h);
};
