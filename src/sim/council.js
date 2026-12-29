// The council: people who run a part of the kingdom for you, each by one instruction and within a limit, and the standing orders.
// c.council is null until somebody is chosen: then nothing here runs and the campaign goes on exactly as before.
// They give the same orders as you, through c.do, look at each with c.preview first, and pay for them.
//   council_step(c)            once a second, right after the things that happen (campaign.js); at most one office thinks in one step
//   council_order(c, cmd, by)  the order { do:'council', what, ... }
//   by_hand(c, cmd)            the player did something himself: from now on that is his (campaign_game.js)
//   seats(c), kept(c, o), sentence(c, o), report_lines(c, R): what the screen reads
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { stands, needs, count, plural, beds } from './city.js';
import { power, lord_power } from './lords.js';
import { bot_upgrade, horses } from './upgrade.js';
import { terms_of } from './war.js';
import { joined, linked, built, room_for, extras } from './realm.js';
import { alive, grown, age, sway, candidates, join, holder, home, He, he, mood_word } from './people.js';
import { heirs } from './family.js';
import { site_for, ring_step, ring_of } from './council_plan.js';
import { buy_price, sales_left, sell_price, two_at_once } from './research.js';
import {
  has_goals,
  in_order,
  goals_step,
  goal_order,
  first_goals,
  add_goal,
  say_all,
  held,
  hold,
  hand_holds,
  topic_order,
  build_goals,
  no_homes,
  work_out,
  feed,
  soldiers,
  gathering,
  bread_for,
  keep_goods,
  act,
  income,
  army_plan,
  status,
  council_wake,
} from './council_goals.js';
import { full_council } from './slots.js';
import * as Wings from './wings.js';
import { now_kind } from './units.js';
import { afford, helps, steady, soldiers_pay, FEW } from './worth.js';
import { seat, seat_id } from './seat.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  DAY = C.day,
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const no = (why) => ({ ok: false, why }),
  some = (n, w) => `${n} ${n === 1 ? w : w + 's'}`,
  GOODS = ['food', 'wood', 'stone', 'iron', 'gold'];
const both = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)),
  an = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w,
  low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
export const price = (cost) => both(GOODS.filter((k) => cost?.[k] >= 0.5).map((k) => `${Math.round(cost[k])} ${k}`));

// ---------------------------------------------------------------- the offices and what you can tell them
export const OFFICES = {
  steward: {
    name: 'Steward',
    does: 'Builds, feeds, mends and improves.',
    def: 'grow',
    jobs: ['steward', 'builder', 'reeve'],
    says: {
      grow: ['Grow fast', 'Homes and work ahead of the people.'],
      save: ['Save up', 'Only what is needed. Supplies pile up.'],
      fed: ['Keep everyone fed', 'Fields, mills and granaries first.'],
      fair: ['Beautiful and happy', 'Taverns, chapels and feasts first.'],
    },
  },
  general: {
    name: 'General',
    does: 'Soldiers, walls and gates. Answers attacks.',
    def: 'all',
    jobs: ['captain', 'huntsman', 'smith'],
    says: {
      all: ['Defend everything', 'A fair army, walls, a guard in every place.'],
      big: ['Build a big army', 'As many soldiers as gold and bread allow.'],
      border: ['Hold the borders', 'Strong guards in the places far from home.'],
      few: ['Few soldiers, low cost', 'Walls and a small watch.'],
    },
  },
  treasurer: {
    name: 'Treasurer',
    does: 'Tax, trade, gifts and feasts.',
    def: 'even',
    jobs: ['trader', 'brewer', 'steward'],
    says: {
      fill: ['Fill the chest', 'High taxes, and sell what we can.'],
      happy: ['Keep people happy', 'Low taxes, feasts and gifts.'],
      even: ['Balanced', 'What the mood can carry, and no more.'],
    },
  },
  scholar: {
    name: 'Scholar',
    does: 'Chooses what is studied next.',
    def: 'even',
    jobs: ['healer', 'priest', 'smith'],
    says: {
      even: ['A bit of everything', 'What costs least comes first.'],
      city: ['Help the city', 'Food, building and trade first.'],
      war: ['Help the army', 'Soldiers and walls first.'],
    },
  },
};
export const OFFICE_IDS = Object.keys(OFFICES);
export const GOVERNOR = {
  name: 'Governor',
  does: 'Builds up one place.',
  def: 'grow',
  jobs: ['reeve', 'steward', 'builder', 'captain'],
  says: {
    grow: ['Grow', 'Homes, then work for them.'],
    feed: ['Feed the kingdom', 'Fields and herds.'],
    make: ['Make goods', 'Wood, stone and trades.'],
    fort: ['Fortress', 'Barracks, a wall and a strong guard.'],
    leave: ['Leave it as it is', 'Builds nothing. Mends what breaks.'],
  },
};
export const LIMITS = {
  small: ['A little', 'Each day up to a fifth of what you have.', 0.2],
  half: ['Half', 'Each day up to half of what you have.', 0.5],
  most: ['All but a reserve', 'Always leaves the reserve you set.', 1],
};
export const KEEPS = [0, 50, 100, 200, 400];
// the scholar has a chair only when there is something to study
export const offices = (c) => OFFICE_IDS.filter((id) => id !== 'scholar' || c.research);
export const office_of = (id) => OFFICES[id] || GOVERNOR;
export const title = (c, id) => OFFICES[id]?.name || (c.full && full_council().title(id)) || `Governor of ${c.places.get(id)?.name}`;
// what you may take back into your own hands
export const TOPICS = {
  tax: ['Taxes', 'treasurer'],
  rations: ['Meals', 'steward'],
  jobs: ['Who works where', 'steward'],
  trade: ['The market', 'treasurer'],
  walls: ['Walls and gates', 'general'],
};

// ---------------------------------------------------------------- who
// A hero has no birthday and no moods in the game: what he is like stands here.
const HERO = {
  ysolt: { traits: ['brave', 'faithful'], skill: { general: 8, scholar: 4, governor: 6 } },
  bram: { traits: ['careful', 'faithful'], skill: { steward: 8, governor: 7 } },
  wren: { traits: ['clever', 'patient'], skill: { general: 6, scholar: 7, treasurer: 6 } },
};
const MANNER = {
  careful: 'careful',
  patient: 'careful',
  gloomy: 'careful',
  brave: 'bold',
  hot: 'bold',
  proud: 'bold',
  kind: 'kind',
  generous: 'kind',
  merry: 'kind',
  greedy: 'greedy',
  hard: 'hard',
  clever: 'clever',
  faithful: 'faithful',
  strong: 'bold',
  sickly: 'careful',
};
export const MANNERS = {
  careful: 'Careful. Keeps more back.',
  bold: 'Bold. Acts sooner, keeps less back.',
  kind: 'Kind. Goes easy on people.',
  greedy: 'Greedy. Wastes nothing, taxes higher.',
  hard: 'Hard. Asks much of people.',
  clever: 'Clever. Finds cheaper ways.',
  faithful: 'Faithful. Does as you say.',
};
export function skill_at(c, p, id) {
  if (!p) return 0;
  const O = office_of(id);
  if (p.hero) return HERO[p.id].skill[OFFICES[id] ? id : 'governor'] || 5;
  return clamp(
    p.skill + (O.jobs.includes(p.job) ? 1 : 0) + (p.traits.includes('clever') ? 1 : 0) - (p.ill ? 2 : 0) - (age(c, p) > 62 ? 1 : 0),
    1,
    10,
  );
}
// a person of the city, or a hero, in one shape: { id, name, sex, skill, manner, mood, loyal, hero, person }
export function who(c, id, office) {
  const h = c.heroes.get(id),
    p = h ? (h.dead ? null : { id, hero: true }) : c.folk?.get(id);
  if (!p || (!p.hero && (!alive(p) || p.away))) return null;
  const traits = p.hero ? HERO[id].traits : p.traits,
    m = MANNER[traits.find((t) => MANNER[t])] || 'faithful',
    mood = p.hero ? 78 : p.mood,
    name = h ? h.name : p.name;
  return {
    id,
    name,
    hero: !!h,
    sex: h ? (id === 'bram' ? 'm' : 'f') : p.sex,
    skill: Math.round(skill_at(c, p, office)),
    manner: m,
    traits,
    mood,
    loyal: loyalty(mood),
    person: h ? null : p,
    job: h ? h.skill : p.job,
  };
}
export const loyalty = (m) => (m >= 70 ? 'Loyal to the bone' : m >= 48 ? 'Loyal' : m >= 32 ? 'Doubts you' : 'Close to leaving');
const busy = (c, id) => {
  const K = c.council;
  if (!K) return '';
  for (const k in K.seat) if (K.seat[k].who === id) return k;
  return '';
};
function free_people(c, id) {
  const L = [...c.folk.values()].filter((p) => alive(p) && grown(c, p) && !p.away && p.id !== c.house.ruler && !p.turned_away).map((p) => p.id);
  for (const h of c.heroes.values()) if (!h.dead) L.push(h.id);
  return L.filter((x) => !busy(c, x))
    .map((x) => who(c, x, id))
    .filter(Boolean);
}
const worth = (p, O) => p.skill + (p.mood - 50) / 25 + (p.hero ? 0.6 : 0) + (O.jobs.includes(p.job) ? 0.5 : 0);
// Three to choose from. Newcomers are only made when fewer than three of your own people are free.
function look_for(c, id) {
  const K = c.council,
    O = office_of(id),
    L = free_people(c, id).sort((a, b) => worth(b, O) - worth(a, O) || (a.id < b.id ? -1 : 1));
  const own = OFFICES[id] ? L.filter((p) => p.skill >= 4).slice(0, 3) : L.filter((p) => !p.hero && !p.job && p.skill >= 4).slice(0, 2),
    out = own.map((p) => ({ id: p.id }));
  if (out.length < 3) for (const p of candidates(c, 'steward')) if (out.length < 3) out.push({ id: p.id, new: p });
  K.look = { for: id, list: out };
  return out;
}
const TIE = { steward: 'You know the work.', general: 'Soldiers listen.', treasurer: 'Counts twice.', scholar: 'Reads by candlelight.' };
export function line_of(c, p, id) {
  const O = office_of(id),
    kin = c.house.tree.some((e) => e.id === p.id);
  if (p.hero)
    return {
      ysolt: 'Your captain. Has never lost a gate.',
      bram: 'Your builder. Measures everything twice.',
      wren: 'Your scout. Sees things coming.',
    }[p.id];
  if (kin) return 'Your own family. It stays at the table.';
  if (O.jobs.includes(p.job)) return `Your ${Defs_job(p.job)}. ${TIE[id] || 'Knows the place.'}`;
  return p.person?.line || (p.skill > 7 ? 'Very good, and knows it.' : p.mood > 65 ? 'Thinks well of you.' : 'Would like the chance.');
}
const Defs_job = (j) =>
  ({ steward: 'keeper of the keys', captain: 'captain of the watch', builder: 'master builder', trader: 'market master' })[j] || j;
// the three on the table, ready for the screen
export const on_table = (c, id) =>
  c.council?.look?.for === id
    ? c.council.look.list
        .map((x) => {
          const p = x.new && !c.folk.has(x.id) ? newcomer(c, x.new, id) : who(c, x.id, id);
          return p && { ...p, line: line_of(c, p, id), fresh: !!x.new && !c.folk.has(x.id) };
        })
        .filter(Boolean)
    : [];
const newcomer = (c, p, id) => ({
  id: p.id,
  name: p.name,
  hero: false,
  sex: p.sex,
  skill: Math.round(skill_at(c, p, id)),
  manner: MANNER[p.traits.find((t) => MANNER[t])] || 'faithful',
  traits: p.traits,
  mood: p.mood,
  loyal: loyalty(p.mood),
  person: p,
  job: '',
});

// ---------------------------------------------------------------- the state
const fresh_state = (c) => ({
  v: 2,
  seat: {},
  off: {},
  left: {},
  hold: {},
  small: true,
  orders: [],
  log: [],
  reports: [],
  next: 1,
  wait: {},
  armies: {},
  walls: {},
  look: null,
  sum: {},
  season: c.season,
  turn: 0,
  asked: 0,
});
// walls that stand already are the player's: they are left to him until he gives them away
export const council_new = (c) => {
  if (c.council) return c.council;
  const K = (c.council = fresh_state(c));
  if (c.land.of_place(seat_id(c)).some((q) => q.kind === 'wall' && !q.dead)) hold(c, 'walls:' + seat_id(c));
  return K;
};
const seat0 = (c, id, p, o = {}) => ({
  who: p.id,
  say: office_of(id).def,
  limit: 'most',
  keep: 50,
  auto: false,
  since: c.t,
  at: c.t + 2,
  day: -1,
  left: null,
  n: 0,
  cost: {},
  need: '',
  ...o,
});
export const seated = (c) => (c.council ? Object.keys(c.council.seat) : []);
function log(c, id, text, cost = null, place = '', deal = null) {
  const K = c.council,
    last = K.log.at(-1),
    S = K.seat[id];
  if (deal) return log_deal(c, K, id, deal, cost);
  if (last && last.by === id && last.text === text && last.place === place && c.t - last.t < DAY / 2) {
    last.n++;
    last.t = c.t;
    for (const k in cost || {}) last.cost[k] = (last.cost[k] || 0) + cost[k];
  } else {
    K.log.push({ t: Math.round(c.t), day: c.day, by: id, who: S?.who || '', text, cost: { ...cost }, place, n: 1 });
    if (K.log.length > 160) K.log.shift();
  }
  const s = (K.sum[id] ||= { n: 0, cost: {}, did: {} });
  s.n++;
  for (const k in cost || {}) s.cost[k] = (s.cost[k] || 0) + cost[k];
  const w = text.replace(/ in .*$/, '');
  s.did[w] = (s.did[w] || 0) + 1;
}

// The market has one line a day for what was sold and one for what was bought, so that the other acts stay in sight. d = { good, n, gold }: n below 0 = sold
function log_deal(c, K, id, d, cost) {
  const sold = d.n < 0,
    kind = sold ? 'sold' : 'bought';
  let x = null;
  for (let i = K.log.length - 1; i >= 0 && Math.floor(K.log[i].day) === Math.floor(c.day); i--)
    if (K.log[i].by === id && K.log[i][kind]) {
      x = K.log[i];
      break;
    }
  if (!x) {
    x = { t: Math.round(c.t), day: c.day, by: id, who: K.seat[id]?.who || '', text: '', cost: {}, place: '', n: 1, [kind]: {}, gold: 0 };
    K.log.push(x);
    if (K.log.length > 160) K.log.shift();
  }
  x.t = Math.round(c.t);
  x[kind][d.good] = (x[kind][d.good] || 0) + Math.abs(d.n);
  x.gold += d.gold;
  for (const k in cost || {}) x.cost[k] = (x.cost[k] || 0) + cost[k];
  x.text = `${sold ? 'Sold' : 'Bought'} ${both(GOODS.filter((k) => x[kind][k]).map((k) => `${x[kind][k]} ${k}`))} for ${Math.round(x.gold)} gold`;
  const s = (K.sum[id] ||= { n: 0, cost: {}, did: {} }),
    w = `${sold ? 'Sold' : 'Bought'} ${d.good}`;
  s.n++;
  for (const k in cost || {}) s.cost[k] = (s.cost[k] || 0) + cost[k];
  s.did[w] = (s.did[w] || 0) + 1;
}

// ---------------------------------------------------------------- the limit
// Every day a part of the stores is his to spend; what he leaves is added to the next day, up to that part once more.
function purse(c, S, pl) {
  const part = LIMITS[S.limit][2];
  if (part >= 1) return;
  if (S.day === c.day && S.left) return;
  const L = S.left || {},
    n = {};
  for (const k of GOODS) {
    const a = Math.max(0, pl.store[k]) * part;
    n[k] = Math.round(Math.min(a * 2, (L[k] || 0) + a));
  }
  S.left = n;
  S.day = c.day;
}
const reserve = (S, m) => (S.limit === 'most' ? S.keep * (m === 'careful' ? 1.25 : 1) : 0);
// what stands in the way of paying this: '' = nothing
function over(c, S, m, pl, cost, more = null) {
  // more = what higher goals wait for
  purse(c, S, pl);
  const keep = reserve(S, m);
  for (const k in cost)
    if (cost[k] > 0) {
      if (pl.store[k] < cost[k]) return `${Math.ceil(cost[k] - pl.store[k])} more ${k}`;
      if (more?.[k] && pl.store[k] - cost[k] < more[k]) return `${Math.ceil(cost[k] + more[k] - pl.store[k])} more ${k}, after what comes first`;
      if (keep && k !== 'food' && k !== 'iron' && pl.store[k] - cost[k] < keep)
        return `${Math.ceil(cost[k] + keep - pl.store[k])} more ${k}, to leave your reserve of ${keep}`;
      if (S.limit !== 'most' && cost[k] > S.left[k] + 0.01)
        return `a bigger limit: ${Math.ceil(cost[k])} ${k}, and ${Math.floor(S.left[k])} may be spent today`;
    }
  return '';
}
const thrift = (p) => Math.max(0, p.skill - 5) * 0.015 + (p.manner === 'clever' || p.manner === 'greedy' ? 0.02 : 0); // a good one wastes less: this part of the price comes back
export const thrift_words = (p) => {
  const n = Math.round(thrift(p) * 100);
  return n ? `Spends ${n}% less` : 'Pays the full price';
};

// One who thinks: the office, the person, and small helpers. The same shape as a test player, so that bot_upgrade can be used as it is.
class Mind {
  constructor(c, id) {
    this.c = c;
    this.K = c.council;
    this.id = id;
    this.S = this.K.seat[id];
    this.p = who(c, this.S.who, id);
    this.style = 'steady';
    this.s = {};
    this.need = '';
  }
  soon(c, key, secs) {
    const W = this.K.wait,
      k = this.id + ':' + key;
    if ((W[k] || 0) > c.t) return false;
    W[k] = Math.round(c.t + secs);
    return true;
  }
  can(cmd, pl = home(this.c)) {
    const r = this.c.preview(cmd);
    if (!r.ok) return { ok: false, why: r.why, cost: r.cost };
    const o = over(this.c, this.S, this.p.manner, pl, r.cost, this.more);
    return o ? { ok: false, why: o, cost: r.cost, short: true } : { ok: true, cost: r.cost };
  }
  // the one way to give an order that costs something
  give(cmd, text, pl = home(this.c), want = '') {
    const c = this.c,
      sells = cmd.do === 'trade' && cmd.n < 0;
    if (cmd.do === 'raise' && cmd.n > 0) {
      const k = now_kind(c, cmd.kind);
      text = text && text.replace(plural(cmd.kind), plural(k));
      cmd = { ...cmd, kind: k };
    }
    const
      r = sells ? c.preview(cmd) : this.can(cmd, pl);
    if (!r.ok) {
      if (want)
        this.need =
          `${want}: ${/^Not enough/.test(r.why) || /more \w+/.test(r.why) ? 'needs ' : ''}${/^Not enough/.test(r.why) ? r.why.replace(/^Not enough (\w+).*takes ([\d,]+) and you have ([\d,]+).*/, (m, k, a, b) => `${(a.replace(/,/g, '') - b.replace(/,/g, '')).toLocaleString('en-US')} more ${k}`) : low(r.why)}`.replace(
            /\.$/,
            '',
          );
      return false;
    }
    const E = c.land._edits.length,
      last = c.land._edits.at(-1),
      o = c.do(cmd);
    if (!o.ok) return false;
    const cost = {};
    for (const k in o.cost || {}) if (o.cost[k] && !sells) cost[k] = o.cost[k];
    if (cmd.do === 'build' && (c.land._edits.length > E || c.land._edits.at(-1) !== last)) c.land._edits.pop(); // "Undo" takes back what you did, not what they did
    const t = thrift(this.p);
    for (const k in cost) {
      const b = cost[k] * t;
      pl.store[k] += b;
      cost[k] -= b;
      if (this.S.left) this.S.left[k] -= cost[k];
    }
    const deal = cmd.do === 'trade' && { good: cmd.good, n: cmd.n, gold: Math.abs(o.cost?.gold || 0) };
    if (deal && K_trade(c)) c.council.trade.g += cmd.n < 0 ? deal.gold : -deal.gold;
    if (text) {
      log(c, this.id, text, cost, cmd.place && cmd.place !== seat_id(c) ? cmd.place : '', deal);
      this.S.act = act(
        c,
        this,
        deal
          ? `${cmd.n < 0 ? 'Sold' : 'Bought'} ${Math.abs(cmd.n)} ${cmd.good}`
          : text + (pl.id !== seat_id(c) && !text.includes(pl.name) ? ` in ${pl.name}` : ''),
        pl.id,
      );
    }
    this.S.n++;
    this.out = o;
    return true;
  }
  yes(c, cmd) {
    const q = cmd.do === 'upgrade' ? c.land.pieces.get(cmd.id) : null;
    const at = q && c.places.get(q.place);
    return this.give(
      at ? { ...cmd, place: at.id } : cmd,
      q ? `Improved the ${low(H[q.sub]?.name || (q.kind === 'gate' ? 'gate' : q.kind === 'wall' ? 'wall' : 'tower'))}` : 'Gave an order',
      at || undefined,
    );
  }
}
const food_price = (c) => buy_price(c, 'food') * (c.season === 3 ? 1.4 : 1);
const K_trade = (c) => (c.council.trade ||= { day: c.day, g: 0, avg: 0 });
const mine_ = (c, topic, place = seat_id(c)) => (topic === 'trade' ? !!c.council.left.trade : held(c, topic, place)); // the player holds this himself
const hands_off = (c, pl) => !!c.council.off[pl.id];
const chose_no = (c, kind) => (c.council.left['no_' + kind] || -1e9) > c.t - DAY * 12;
const gov = (c, pl) => c.council.seat[pl.id] || null;
const under_attack = (c, pl) => !!pl.siege || c.fights.some((f) => f.place === pl.id);

// ---------------------------------------------------------------- once a second
export function council_step(c) {
  const K = c.council;
  if (!K) return;
  if (c.full) return full_council().second(c); // eight rows, members, the gate: council/think.js. What follows is the council of the old valley
  goals_step(c, K);
  if (K.small) small_matters(c, K);
  if (K.season !== c.season) {
    season_report(c, K);
    return;
  }
  const ids = Object.keys(K.seat);
  if (!ids.length) return;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[(K.turn + i) % ids.length],
      S = K.seat[id];
    if (S.at > c.t) continue;
    K.turn = (K.turn + i + 1) % ids.length;
    if (!OFFICES[id] && c.places.get(id)?.owner !== 'you') {
      delete K.seat[id];
      log(c, id, `${c.places.get(id)?.name} is lost`);
      return;
    }
    const M = new Mind(c, id);
    if (!M.p) {
      empty_seat(c, K, id, S);
      return;
    }
    S.at = c.t + clamp(11 - M.p.skill * 0.7, 4, 10) * (M.p.mood < 32 ? 2 : 1) * (OFFICES[id] ? 1 : 1.6);
    THINK[OFFICES[id] ? id : 'governor'](M, c, K, S);
    if (M.on) S.at = c.t + 1; // not done looking: they go on, see raise_house
    S.need = M.need;
    return;
  }
}
const THINK = { steward, general, treasurer, scholar, governor };

// somebody died or left: the next one is found, or you are asked
function empty_seat(c, K, id, S) {
  delete K.seat[id];
  const old = c.folk.get(S.who) || c.heroes.get(S.who),
    L = look_for(c, id),
    T = title(c, id);
  if (S.auto || !L.length) {
    if (L.length) {
      take(c, K, id, L[0], { ...S, who: '' });
      c.tell('people', `${old?.name || 'Your ' + low(T)} can no longer serve. ${who(c, L[0].id, id).name} is your new ${low(T)}.`, null);
    }
    return;
  }
  const P = on_table(c, id).slice(0, 2);
  card(
    c,
    'seat',
    `${old?.name || 'Your ' + low(T)} can no longer be your ${T}. Who takes the chair?`,
    [
      ...P.map((p) => ({ id: p.id, text: p.name, help: `Skill ${p.skill}. ${MANNERS[p.manner]}` })),
      { id: 'none', text: 'Nobody for now', help: 'You do this work yourself.' },
    ],
    { office: id, old: { say: S.say, limit: S.limit, keep: S.keep } },
    P,
  );
}
function take(c, K, id, x, o = {}) {
  let p = who(c, x.id, id);
  if (!p && x.new) {
    join(c, x.new);
    p = who(c, x.id, id);
  }
  if (!p) return false;
  const was = busy(c, p.id);
  if (was) delete K.seat[was];
  const { say, limit, keep, auto } = o;
  K.seat[id] = seat0(c, id, p, {
    say: office_of(id).says[say] ? say : office_of(id).def,
    limit: LIMITS[limit] ? limit : 'most',
    keep: keep ?? 50,
    auto: !!auto,
  });
  if (!p.hero) sway(c, p.person, 'council', 'You trusted them with an office', 14);
  if (K.look?.for === id) K.look = null;
  if (!K.goals) first_goals(K);
  say_all(c, K);
  return true;
}

// ---------------------------------------------------------------- cards: rare, one at a time
function card(c, kind, text, options, x = {}, P = []) {
  const K = c.council;
  K.asked = c.t;
  c.asks.push({
    id: c.next++,
    lord: '',
    kind: 'council',
    council: kind,
    text,
    options,
    until: c.t + 150,
    x,
    faces: P.filter((p) => p.person).map((p) => ({
      id: p.id,
      name: p.name,
      face: p.person.face,
      sex: p.sex,
      born: p.person.born,
      skill: p.person.skill,
      traits: p.person.traits,
    })),
    heroes: P.filter((p) => p.hero).map((p) => p.id),
  });
  c.tell('ask', text, home(c).p, 'ask');
}
const may_ask = (c, K, wait = 300) => !c.asks.length && !c.fights.length && c.t - K.asked > wait && c.last_war !== 2;
export function council_answer(c, q, o) {
  const K = c.council,
    x = q.x || {};
  if (!K) return;
  if (q.council === 'seat') {
    if (o.id !== 'none') {
      const e = K.look?.for === x.office ? K.look.list.find((y) => y.id === o.id) : { id: o.id };
      if (e) take(c, K, x.office, e, x.old);
    }
    return;
  }
  if (q.council === 'heir' && o.id !== 'none') {
    c.do({ do: 'heir', who: o.id });
    return;
  }
  if (q.council === 'attack') {
    if (o.id === 'yes') {
      if (has_goals(c)) add_goal(c, K, 'take', x.place);
      else add_order(c, K, { kind: 'take', place: x.place });
    } else K.wait['no_attack' + x.place] = Math.round(c.t + DAY * 6);
    return;
  }
  if (q.council === 'bread' && o.id === 'yes') {
    const h = home(c);
    if (c.do({ do: 'trade', place: seat_id(c), good: 'food', n: x.n }).ok)
      log(c, 'steward', '', { gold: Math.round(food_price(c) * x.n) }, '', { good: 'food', n: x.n, gold: food_price(c) * x.n });
    return;
  }
  if (q.council === 'pay') {
    const S = K.seat[x.office],
      p = S && c.folk.get(S.who);
    if (!p) return;
    if (o.id === 'yes') sway(c, p, 'gift', 'You paid what was asked', 30);
    else if (o.id === 'go') {
      delete K.seat[x.office];
      sway(c, p, 'council', 'You let them go', -4);
    } else sway(c, p, 'refused', 'You refused', -8);
  }
}

// The little questions of every day. Whose matter it is answers them, within the limit.
const SMALL = {
  refugees: 'steward',
  feast: 'treasurer',
  trader: 'treasurer',
  buyer: 'treasurer',
  fever: 'steward',
  smith: 'general',
  tax_men: 'treasurer',
  volunteers: 'general',
  tools: 'steward',
};
function small_matters(c, K) {
  for (const q of c.asks) {
    const id = SMALL[q.kind];
    if (!id || q.lord || !K.seat[id]) continue;
    const M = new Mind(c, id);
    if (!M.p) return;
    const h = home(c),
      first = q.options[0],
      S = h.store,
      rich = (k) => (first.cost?.[k] || 0) * 2.2 < S[k];
    let want = first;
    if (over(c, M.S, M.p.manner, h, first.cost || {}) || Object.keys(first.cost || {}).some((k) => !rich(k))) want = q.options.at(-1);
    if (q.kind === 'refugees' && h.food_days < 4 && h.flow.food < 0) want = q.options.at(-1);
    if (q.kind === 'tax_men' && M.S.say === 'fill') want = q.options.at(-1);
    if (q.kind === 'volunteers' && (M.S.say === 'few' || h.food_days < 3)) want = q.options.at(-1);
    if (q.kind === 'fever' && S.gold >= 40 && !over(c, M.S, M.p.manner, h, first.cost || {})) want = first;
    const r = c.do({ do: 'answer', ask: q.id, pick: want.id });
    if (!r.ok) return;
    if (M.S.left) for (const k in want.cost || {}) M.S.left[k] -= want.cost[k];
    const n = c.news.findLastIndex((x) => x.e === 'ask' && x.text === q.text);
    if (n >= 0) c.news.splice(n, 1); // it never reached your door
    log(c, id, `${q.text.replace(/\.$/, '')}: ${low(want.text)}`, want.cost);
    return;
  }
}

// ---------------------------------------------------------------- the steward
const FOODS = new Set([
  'farm',
  'pasture',
  'hunter',
  'fisher',
  'orchard',
  'mill',
  'bakery',
  'butcher',
  'smokehouse',
  'dairy',
  'hopfield',
  'brewery',
  'granary',
]);
const mouths_of = (c, h) => h.people + count(h.garrison);
function raise_house(M, c, pl, kind, want = `${H[kind].name}`) {
  if (chose_no(c, kind) || !M.soon(c, 'no' + kind + pl.id, 0) || !helps(c, pl, kind).ok) return false; // one more of a kind only while it really helps, whoever asks for it
  const o = over(c, M.S, M.p.manner, pl, H[kind].cost, M.more);
  if (o) {
    M.poor = true;
    M.lack = H[kind].cost;
    M.need ||= `${want}${pl.id === seat_id(c) ? '' : ' in ' + pl.name}: needs ${o}`;
    return false;
  }
  // One search in a step. For the next one they think again a second later: `no` tells them then what was looked for in vain, `near` that only the streets were.
  const W = M.K.wait,
    near = M.id + ':near' + kind + pl.id,
    later = () => {
      M.looked = 3;
      M.poor = true;
      M.on = true;
      return false;
    };
  if (M.searched) return later();
  M.searched = true;
  M.looked = (M.looked || 0) + (FOODS.has(kind) ? 1.5 : 1);
  let at = null;
  if (W[near] > c.t) {
    delete W[near];
    const p = c.spot(pl, kind, { inner: 12, outer: 58, tries: 60 });
    if (p) at = { p, angle: 0 };
  } else {
    at = site_for(c, pl, kind);
    if (!at && has_goals(c) && pl.kind !== 'village' && kind !== 'house') {
      W[near] = Math.round(c.t + 30);
      return later();
    } // no room in the streets: anywhere near
  }
  if (!at) {
    M.K.wait[M.id + ':no' + kind + pl.id] = Math.round(c.t + 300);
    return false;
  }
  return M.give({ do: 'build', place: pl.id, cmd: { do: 'house', kind, p: at.p, angle: at.angle } }, `Built ${an(low(H[kind].name))}`, pl, want);
}
function steward(M, c, K, S) {
  const h = home(c),
    s = h.store,
    mouths = mouths_of(c, h),
    say = S.say;
  const aims = has_goals(c);
  if (aims) work_out(M, c, K);
  // meals: small ones until there is more again
  if (!mine_(c, 'rations')) {
    const a = h.rations ?? 1,
      thin = s.food < mouths * 1.2 && h.flow.food < 0 ? 0 : s.food > mouths * 2 || h.flow.food > 5 ? 1 : a,
      lean = aims && K.eye && (K.eye.short > 0 || K.eye.low < K.eye.eat * 1.5);
    if (
      (a === 1 && s.gold > 2500 && s.food > mouths * 3 && h.mood < 70 && !lean) ||
      (a === 2 && (lean || !(s.gold > 1500 && s.food > mouths * 1.8)))
    ) {
      const up = a === 1 ? 2 : 1;
      if (M.soon(c, 'rations', 60)) {
        M.give({ do: 'rations', place: seat_id(c), level: up }, up > 1 ? 'Generous meals' : 'Full meals again');
        return;
      }
    }
    if (thin !== a && a < 2 && M.soon(c, 'rations', 60)) {
      M.give({ do: 'rations', place: seat_id(c), level: thin }, thin ? 'Full meals again' : 'Small meals until there is more food');
      return;
    }
  }
  const n = stands(c, h).n,
    lasts = (c.season === 3 ? 1.5 : c.season === 2 ? 1 : 1.6) * (say === 'fed' || s.gold > 800 ? 1.5 : 1);
  const F = K.orders.find((o) => o.kind === 'food' && !o.paused),
    low_ = F && s.food < mouths * F.n && s.gold > 90 && s.food < h.cap.food * 0.9;
  if (aims && feed(M, c, K, h)) return;
  if (!aims && n.market && !mine_(c, 'trade') && ((s.food < mouths * lasts && h.flow.food < 8) || low_) && M.soon(c, 'food', 20)) {
    const buy = Math.min(Math.max(100, Math.round(mouths * 0.6)), Math.floor((s.gold * 0.5) / food_price(c)));
    if (buy >= 12 && M.give({ do: 'trade', place: seat_id(c), good: 'food', n: buy }, 'Bought food', h, 'Food from the market')) return;
    if (s.food < mouths * 0.5 && buy >= 20 && may_ask(c, K, 240)) {
      const g = Math.round(food_price(c) * buy);
      card(
        c,
        'bread',
        `We are almost out of bread, and my limit is spent. May I buy ${buy} food for ${g} gold?`,
        [
          { id: 'yes', text: 'Buy it', help: `${g} gold, this once.` },
          { id: 'no', text: 'No', help: 'People will go hungry.' },
        ],
        { n: buy },
        [M.p],
      );
      return;
    }
  }
  for (const pl of c.mine())
    if (
      !pl.mending &&
      !under_attack(c, pl) &&
      !hands_off(c, pl) &&
      (pl.id === seat_id(c) || !gov(c, pl)) &&
      M.soon(c, 'mend' + pl.id, 90) &&
      c.preview({ do: 'mend', place: pl.id }).ok
    ) {
      M.give({ do: 'mend', place: pl.id }, pl.id === seat_id(c) ? 'Sent the masons to mend' : `Sent masons to mend in ${pl.name}`, pl);
      return;
    }
  // a new place waits to hear how it is ruled
  for (const pl of c.mine())
    if (pl.id !== seat_id(c) && pl.kind !== 'site' && !hands_off(c, pl)) {
      if (pl.rule === '') {
        const buy = M.can({ do: 'rule', place: pl.id, how: 'buy' }, h);
        M.give(
          { do: 'rule', place: pl.id, how: buy.ok && s.gold > 260 ? 'buy' : 'local' },
          buy.ok && s.gold > 260 ? `Gave gifts in ${pl.name}` : `Put a headman in charge of ${pl.name}`,
          h,
        );
        return;
      }
      if (pl.unrest > 0.45 && M.soon(c, 'calm' + pl.id, 120)) {
        if (
          pl.kind === 'village'
            ? M.give({ do: 'talk', place: pl.id, what: 'gift', gold: 20 }, `Calmed ${pl.name} with gifts`, h)
            : M.give({ do: 'rule', place: pl.id, how: pl.rule === 'buy' ? 'local' : 'buy' }, `Changed the rule in ${pl.name}`, h)
        )
          return;
      }
    }
  if (aims) {
    // home and the places without a governor in turn; the governors do the rest
    const L = [h, ...c.mine().filter((pl) => pl.id !== seat_id(c) && pl.kind !== 'site' && !gov(c, pl))].filter((pl) => !hands_off(c, pl));
    M.looked = 0;
    const far = L.filter((pl) => pl !== h),
      one = far.length && M.soon(c, 'others', 11) ? far[(K.round = ((K.round || 0) + 1) % far.length)] : null;
    if (one && build_goals(M, c, one)) return;
    M.lack = null;
    if (L[0] === h) build_goals(M, c, h);
    return;
  }
  const G = gov(c, h),
    slow = M.soon(c, 'others', 22);
  if ((slow && !hands_off(c, h)) || !slow) {
    if (!hands_off(c, h) && !G && build_home(M, c, h, say)) return;
  }
  if (slow)
    for (const pl of c.mine())
      if (
        pl.id !== seat_id(c) &&
        pl.kind !== 'site' &&
        !gov(c, pl) &&
        !hands_off(c, pl) &&
        !under_attack(c, pl) &&
        say !== 'save' &&
        s.wood > 240 &&
        s.stone > 80 &&
        build_place(M, c, pl, say === 'fed' ? 'feed' : 'grow')
      )
        return;
}
// what the home city needs, in the order that fits the instruction
function build_home(M, c, h, say) {
  if (under_attack(c, h)) return false;
  const st = stands(c, h),
    n = st.n,
    s = h.store,
    people = h.people,
    danger = c.t > 1200 && !K_wall(c) && c.council.seat.general && !mine_(c, 'walls');
  let L = needs(c, h, { fed: 'mixed', fair: 'herds' }[say] || 'mixed').filter((k) => k !== 'none');
  const first = (k) => {
    L = [...L.filter((x) => k(x)), ...L.filter((x) => !k(x))];
  };
  if (say === 'fed') first((k) => FOODS.has(k));
  if (say === 'fair') first((k) => ['well', 'tavern', 'chapel'].includes(k) || (FOODS.has(k) && h.food_days < 4));
  if (say === 'save')
    L = L.filter(
      (k) =>
        (FOODS.has(k) && h.food_days < 8) ||
        ['well', 'market', 'storehouse'].includes(k) ||
        (k === 'house' && people > h.room - 2) ||
        (['woodcutter', 'quarry'].includes(k) && !n[k]),
    );
  if (say === 'make') first((k) => ['woodcutter', 'quarry', 'market', 'storehouse'].includes(k));
  if (say === 'fort') first((k) => k === 'barracks');
  const few = no_homes(c, h);
  if (few) L = L.filter((k) => k !== 'house');
  if (danger && L[0] !== 'house' && !FOODS.has(L[0]) && s.wood < 230) {
    M.need = 'Holds wood back for the wall';
    return false;
  } // the wall comes first now
  for (const k of L) {
    if (!H[k]) continue;
    if (raise_house(M, c, h, k)) return true;
    if (M.poor) return false;
  }
  if (say !== 'save' && M.S.limit !== 'small' && bot_upgrade(M, c, h)) return true;
  const beds_low = c.room_left() < 6;
  const more = [
    ['barracks', c.council.seat.general && beds_low && more_men(c) && c.t > 420 && people > 45 + 40 * (n.barracks || 0)],
    ['smithy', !n.smithy && people > 80],
    ['yard', !n.yard && people > 90],
    ['watchtower', !n.watchtower && c.t > 1500],
    ['bell', !n.bell && c.t > 4200],
    ['stable', people > 130 && (n.stable || 0) < 2 && say !== 'fair'],
    ['granary', (n.granary || 0) < people / (say === 'fed' ? 60 : 90)],
    ['orchard', say === 'fair' && people > 70 && (n.orchard || 0) < 1 + people / 150],
    [
      'farm',
      (say === 'fed' || c.council.orders.some((o) => o.kind === 'food' && !o.paused && food_days(c) < o.n)) &&
        h.food_days < 40 &&
        (n.farm || 0) < people / 12,
    ],
  ];
  if (say !== 'save') for (const [k, yes] of more) if (yes && raise_house(M, c, h, k)) return true;
  if (
    st.stage < 3 &&
    s.stone > (st.stage === 1 ? 260 : 400) &&
    people > 90 * st.stage &&
    say !== 'save' &&
    M.soon(c, 'keep', 60) &&
    M.give({ do: 'build', place: seat_id(c), cmd: { do: 'keep', stage: st.stage + 1 } }, 'Made the keep greater', h, 'A greater keep')
  )
    return true;
  if (say !== 'save' && !few && h.room < people + (say === 'grow' ? 26 : 14) && h.food_days > 2) return raise_house(M, c, h, 'house');
  return false;
}
// does the general want more soldiers than there are beds, and can they be paid?
const more_men = (c) =>
  has_goals(c) ? army_plan(c).lack > c.room_left() : wanted(c, c.council.seat.general.say) > men_of(c) + c.room_left() && afford(c, 8) > 4;
const K_wall = (c) => (c.council.walls.home?.k || 0) >= 4 || !!c.council.walls.home?.skip;
// A village, a ruin or a castle of ours.
function build_place(M, c, pl, say) {
  if (under_attack(c, pl) || say === 'leave') return false;
  const n = stands(c, pl).n,
    old = pl.old || {},
    more = (k) => (n[k] || 0) - (old[k] || 0),
    h = home(c);
  if (pl.kind !== 'village') {
    if (pl.kind === 'castle' && pl.people > 25) {
      const crowd = no_homes(c, pl),
        L = needs(c, pl, 'mixed').filter((k) => (k === 'house' ? !crowd : say !== 'feed' || FOODS.has(k)));
      if (L[0] && raise_house(M, c, pl, L[0])) return true;
    }
    return false;
  }
  if (room_for(pl) && built(c, pl) >= room_for(pl)) return false;
  const crowd = pl.people > pl.room - 3,
    g = (k) => more(k),
    W =
      {
        grow: [
          ['house', crowd && g('house') < 8],
          ['farm', g('house') >= 1 && g('farm') < 2],
          ['woodcutter', g('house') >= 2 && g('woodcutter') < 1],
          ['barracks', g('house') >= 3 && !g('barracks')],
          ['tavern', g('house') >= 4 && !g('tavern')],
          ['quarry', g('house') >= 5 && g('quarry') < 1],
          ['house', crowd && g('house') < 12],
        ],
        feed: [
          ['house', crowd && g('house') < 6],
          ['farm', g('farm') < 3 && g('house') >= g('farm')],
          ['pasture', g('house') >= 2 && g('pasture') < 2],
          ['farm', g('farm') < 5 && g('house') >= 3],
          ['barracks', g('farm') >= 3 && !g('barracks')],
          ['house', crowd && g('house') < 9],
        ],
        make: [
          ['house', crowd && g('house') < 7],
          ['woodcutter', g('house') >= 1 && g('woodcutter') < 2],
          ['quarry', g('house') >= 2 && g('quarry') < 2],
          ['barracks', g('house') >= 4 && !g('barracks')],
          ['house', crowd && g('house') < 10],
        ],
        fort: [
          ['barracks', !g('barracks')],
          ['watchtower', !g('watchtower')],
          ['house', crowd && g('house') < 6],
          ['farm', g('house') >= 2 && g('farm') < 1],
          ['barracks', g('barracks') < 2 && g('house') >= 3],
        ],
      }[say] || [];
  if (h.food_days < 2) return false;
  for (const [k, yes] of W)
    if (yes) {
      if (raise_house(M, c, pl, k)) return true;
      if (M.poor) return false;
    }
  return false;
}
function governor(M, c, K, S) {
  const pl = c.places.get(M.id);
  if (hands_off(c, pl)) {
    M.need = 'You keep this place in your own hands';
    return;
  }
  if (pl.id !== seat_id(c) && pl.rule === '' && pl.kind !== 'site') {
    M.give({ do: 'rule', place: pl.id, how: 'local' }, 'Took charge');
    return;
  }
  if (
    !pl.mending &&
    !under_attack(c, pl) &&
    M.soon(c, 'mend', 90) &&
    c.preview({ do: 'mend', place: pl.id }).ok &&
    M.give({ do: 'mend', place: pl.id }, 'Sent the masons to mend', pl)
  )
    return;
  if (pl.id === seat_id(c)) {
    build_home(M, c, pl, { grow: 'grow', feed: 'fed', make: 'make', fort: 'fort' }[S.say] || 'save');
    return;
  }
  if (S.say === 'fort' && pl.kind === 'village' && !mine_(c, 'walls', pl.id) && stands(c, pl).n.barracks && walls(M, c, pl)) return;
  if (S.say === 'leave') return;
  if (has_goals(c)) {
    build_goals(M, c, pl);
    return;
  }
  if (build_place(M, c, pl, S.say)) return;
  if (S.say === 'fort' && guard_up(M, c, pl, 20)) return;
}

// ---------------------------------------------------------------- the treasurer
function treasurer(M, c, K, S) {
  M.topic = 'gold';
  M.goal = K.goals?.find((g) => g.kind === 'gold')?.id || 0;
  const aims = has_goals(c),
    P =
      aims &&
      in_order(c)
        .slice(0, 3)
        .some((g) => g.kind === 'take' || g.kind === 'army')
        ? army_plan(c)
        : null,
    needy = !!P?.t?.lack,
    stay = keep_goods(c),
    flush = aims && !needy && K.goals[0].kind !== 'gold' && seat(c).store.gold > 4000 && steady(c) > 0; // a full chest that does not shrink: the people keep more of theirs
  const h = home(c),
    s = h.store,
    n = stands(c, h).n,
    say = S.say,
    m = M.p.manner,
    soft = m === 'kind' ? 5 : m === 'greedy' || m === 'hard' ? -4 : 0;
  for (const pl of c.mine())
    if (!mine_(c, 'tax', pl.id) && (pl.kind === 'home' || pl.kind === 'castle') && !hands_off(c, pl) && M.soon(c, 'tax' + pl.id, 60)) {
      const a = pl.aim ?? pl.mood,
        poor = s.gold < 150 && (h.flow.gold || 0) < 12,
        top = say === 'happy' ? (poor ? 2 : 1) : 3,
        t = pl.tax;
      const lo = (say === 'fill' ? 40 : say === 'happy' ? 56 : 46) + soft,
        hi = say === 'fill' ? 74 : say === 'happy' ? 70 : 84;
      const rich = s.gold > (needy ? 5000 : 1500) && say !== 'fill' && (h.flow.gold || 0) > 0 && steady(c) > 0;
      let w =
        rich && t > 0 && a < 75 && pl.mood < 75
          ? t - 1
          : rich
            ? t
            : pl.mood < 40
              ? Math.max(0, t - 1)
              : a < lo && t > (poor ? 1 : 0)
                ? t - 1
                : a > hi + soft && t === 2
                  ? 3
                  : t < 2 && a > 60 + soft
                    ? t + 1
                    : poor && a > 50 && t < 2
                      ? t + 1
                      : t;
      if (flush && w > 1) w = Math.max(1, t - 1);
      if (w > top) w = top;
      if (say === 'happy' && s.gold > 500 && t > 0 && pl.mood < 70) w = Math.min(w, t - 1);
      if (w !== t) {
        M.give({ do: 'tax', place: pl.id, level: w }, `${C.tax[w].name} tax in ${pl.name}`, pl);
        return;
      }
    }
  if (n.market && !mine_(c, 'trade')) {
    const at = say === 'fill' ? 0.6 : 0.92,
      part = say === 'fill' ? 0.2 : 0.25;
    for (const g of ['stone', 'wood', 'iron'])
      if (!flush && s[g] > h.cap.goods * at && !K.orders.some((o) => o.kind === 'buy' && o.good === g) && M.soon(c, 'sell', 30)) {
        const q = Math.floor(Math.min(h.cap.goods * part, s[g] - stay[g], sales_left(c) / sell_price(c, g)));
        if (q >= 10 && M.give({ do: 'trade', place: seat_id(c), good: g, n: -q }, `Sold ${g}`)) {
          K.sum.treasurer.got = (K.sum.treasurer.got || 0) + q * sell_price(c, g);
          return;
        }
      }
    if (
      ((s.gold > 260 && s.iron < 40) || (s.gold > 500 && s.iron < 110)) &&
      M.soon(c, 'iron', 60) &&
      M.give({ do: 'trade', place: seat_id(c), good: 'iron', n: 40 }, 'Bought iron')
    )
      return;
    if (
      P?.lack &&
      s.gold > 500 &&
      s.iron < 40 + P.lack * 2 &&
      s.iron < h.cap.goods &&
      M.soon(c, 'iron2', 30) &&
      M.give({ do: 'trade', place: seat_id(c), good: 'iron', n: 60 }, 'Bought iron')
    )
      return;
    if (aims && s.gold > 1500)
      for (const g of ['stone', 'wood'])
        if (
          s[g] < 250 &&
          !K.orders.some((o) => o.kind === 'sell' && o.good === g && o.n < 450) &&
          M.soon(c, g, 40) &&
          M.give({ do: 'trade', place: seat_id(c), good: g, n: 200 }, `Bought ${g}`)
        )
          return;
    if (s.gold > 300 && s.stone < 40 && M.soon(c, 'stone', 60) && M.give({ do: 'trade', place: seat_id(c), good: 'stone', n: 80 }, 'Bought stone'))
      return;
    if (s.gold > 420 && s.wood < 60 && M.soon(c, 'wood', 60) && M.give({ do: 'trade', place: seat_id(c), good: 'wood', n: 80 }, 'Bought wood')) return;
    for (const o of K.orders)
      if (!o.paused && ((o.kind === 'buy' && s[o.good] < o.n) || (o.kind === 'sell' && s[o.good] > o.n))) {
        const b = o.kind === 'buy',
          q = b
            ? Math.min(60, Math.ceil(o.n - s[o.good]) + 5)
            : -Math.min(aims ? Math.max(80, h.cap.goods * 0.1) : 80, Math.floor(s[o.good] - Math.max(o.n, aims ? stay[o.good] || 0 : 0))) | 0;
        if (
          Math.abs(q) > 3 &&
          (b || q < 0) &&
          M.soon(c, 'o' + o.id, aims ? 60 : 25) &&
          M.give(
            { do: 'trade', place: seat_id(c), good: o.good, n: q },
            `${b ? 'Bought' : 'Sold'} ${o.good}, as you ordered`,
            h,
            b ? `Your order for ${o.good}` : '',
          )
        )
          return;
      }
  }
  if (
    say !== 'fill' &&
    (c.season === 2 || c.season === 3) &&
    h.food_days > (c.season === 3 ? 12 : 9) &&
    !(aims && s.food < (K.eye?.eat || 0) * 1.5) &&
    M.soon(c, 'feast', flush ? 700 : 1200) &&
    M.give({ do: 'feast', reason: c.season === 2 ? 'harvest' : 'midwinter', food: 1, guests: [], aim: '' }, 'Held a feast')
  )
    return;
  if (M.soon(c, 'low', 90) && s.gold > 200) {
    const p = [...c.folk.values()].find((p) => alive(p) && !p.away && grown(c, p) && p.id !== c.house.ruler && p.mood < 30);
    if (p && M.give({ do: 'person', what: 'grant', who: p.id, gold: 40 }, `Gave ${p.name} a gift`)) return;
  }
  // words and gifts for the lords, but never to one you mean to attack
  // (in the full game the council writes to the kings through council/think.js)
  if (!c.full && c.last_war !== 2 && !c.over && s.gold > (say === 'happy' ? 220 : say === 'fill' ? 900 : 420) && M.soon(c, 'words', 60)) {
    const aim = new Set(K.orders.filter((o) => o.kind === 'take' && !o.paused).map((o) => c.places.get(o.place)?.owner)),
      L = [...c.lords.values()].filter((l) => l.alive && !aim.has(l.id)).sort((a, b) => a.feel - b.feel);
    for (const l of L) if (l.at_war && c.share < 0.3 && M.give({ do: 'talk', lord: l.id, what: 'truce' }, `Bought a truce with ${l.short}`)) return;
    for (const l of L)
      if (
        l.at_war &&
        s.gold > 700 &&
        M.soon(c, 'peace' + l.id, 400) &&
        M.give({ do: 'talk', lord: l.id, what: 'peace', gold: Math.round(clamp(s.gold * 0.2, 100, 400)) }, `Offered ${l.short} gold for peace`)
      )
        return;
    for (const l of L)
      if (l.feel < 20 && l.truce < c.t && M.give({ do: 'talk', lord: l.id, what: 'gift', gold: 50 }, `Sent ${l.short} a gift`)) return;
  }
  // rare questions
  const H_ = c.house,
    heir = c.folk.get(H_.heir);
  if ((!heir || !alive(heir)) && c.day > 30 && may_ask(c, K) && M.soon(c, 'heir', DAY * 6)) {
    const L = heirs(c)
      .filter((p) => c.preview({ do: 'heir', who: p.id }).ok)
      .slice(0, 3);
    if (L.length) {
      card(
        c,
        'heir',
        'Nobody knows who comes after you, and people begin to ask. Whom do you name?',
        [
          ...L.map((p) => ({ id: p.id, text: p.name, help: `${n_many(age(c, p), 'year')} old, skill ${p.skill}.` })),
          { id: 'none', text: 'Nobody yet', help: 'The city would take it harder.' },
        ],
        {},
        L.map((p) => ({ id: p.id, name: p.name, sex: p.sex, person: p })),
      );
      return;
    }
  }
  for (const id in K.seat) {
    const p = c.folk.get(K.seat[id].who);
    if (p && p.mood < 28 && may_ask(c, K) && M.soon(c, 'pay' + p.id, DAY * 3)) {
      card(
        c,
        'pay',
        `${p.name}, your ${low(title(c, id))}, feels badly treated and speaks of leaving.`,
        [
          { id: 'yes', text: 'Pay 40 gold', help: `${He(p)} stays and works gladly.`, cost: { gold: 40 } },
          { id: 'go', text: 'Let them go', help: 'The chair is empty.' },
          { id: 'no', text: 'Say nothing', help: 'The work goes slowly.' },
        ],
        { office: id },
        [who(c, p.id, id)],
      );
      return;
    }
  }
  if (!n.market) M.need = 'A market, to buy and sell';
  else if (men_of(c) >= FEW && income(c) < 0 && soldiers_pay(c).all > -income(c))
    M.need = 'Fewer soldiers, or more gold: the army costs more than comes in';
  else if ((h.flow.gold || 0) < 0 && s.gold < 120) M.need = 'More gold: the soldiers cost more than the taxes bring';
}

// ---------------------------------------------------------------- the scholar: works only where research stands in the game (research.js, order { do:'research', id })
// What he studies next, in the order that fits the instruction. A name the game does not know is passed over.
const STUDY = {
  city: [
    'plough',
    'survey',
    'guilds',
    'barrow',
    'three',
    'loom',
    'jetty',
    'bills',
    'paper',
    'collar',
    'fodder',
    'hospital',
    'glasses',
    'crane',
    'saw',
    'arch',
    'university',
    'bellows',
    'clock',
    'cog',
    'buttress',
    'printing',
    'longbow',
    'stirrup',
    'train',
    'stones',
    'rings',
    'windlass',
    'trebuchet',
    'plate',
  ],
  war: [
    'longbow',
    'stirrup',
    'train',
    'windlass',
    'plough',
    'barrow',
    'crane',
    'stones',
    'hospital',
    'trebuchet',
    'guilds',
    'bellows',
    'plate',
    'survey',
    'three',
    'arch',
    'rings',
    'loom',
    'bills',
    'paper',
    'collar',
    'fodder',
    'jetty',
    'glasses',
    'saw',
    'university',
    'clock',
    'cog',
    'buttress',
    'printing',
  ],
  even: [
    'plough',
    'longbow',
    'survey',
    'guilds',
    'barrow',
    'stirrup',
    'three',
    'loom',
    'paper',
    'train',
    'crane',
    'bills',
    'hospital',
    'jetty',
    'windlass',
    'glasses',
    'collar',
    'bellows',
    'arch',
    'stones',
    'university',
    'fodder',
    'plate',
    'rings',
    'saw',
    'clock',
    'trebuchet',
    'printing',
    'cog',
    'buttress',
  ],
};
export const studies = (c) => !!c.research;
function scholar(M, c, K, S) {
  M.topic = 'study';
  const R = c.research,
    h = home(c);
  if (!R) {
    M.need = 'Nothing can be studied yet';
    return;
  }
  if (
    H.scriptorium &&
    !hands_off(c, h) &&
    !under_attack(c, h) &&
    c.t > 1500 &&
    h.people > 80 &&
    !chose_no(c, 'scriptorium') &&
    (stands(c, h).n.scriptorium || 0) < 1 + (h.people > 400) &&
    raise_house(M, c, h, 'scriptorium')
  )
    return;
  if (R.now && (R.queue.length || !two_at_once(c))) return;
  for (const id of STUDY[S.say])
    if (c.preview({ do: 'research', id }).ok) {
      M.give({ do: 'research', id }, 'Chose what to study next');
      return;
    }
  M.need = 'Nothing left to study now';
}

// ---------------------------------------------------------------- the general
const SHARE = { all: 0.42, big: 0.52, border: 0.42, few: 0.2 };
const yours = (c) => [...c.armies.values()].filter((a) => a.owner === 'you' && !a.sea);
function men_of(c, k = '') {
  let n = 0;
  for (const q of c.mine()) {
    n += k ? q.garrison[k] || 0 : count(q.garrison);
    for (const j of q.queue) if (!k || j.kind === k) n += j.n;
  }
  for (const a of yours(c)) n += k ? a.units[k] || 0 : count(a.units);
  return n;
}
const queued = (pl) => pl.queue.reduce((x, j) => x + j.n, 0);
// how many he wants to leave at home whatever happens
function home_guard(c, K, S, P) {
  return Wings.guard_need(c, home(c), P).power;
}
function general(M, c, K, S) {
  M.topic = 'soldiers';
  const h = home(c),
    s = h.store,
    say = S.say,
    bold = M.p.manner === 'bold' ? 0.93 : M.p.manner === 'careful' ? 1.1 : 1;
  for (const id in K.armies)
    if (!c.armies.has(+id)) {
      beaten(M, c, K, K.armies[id]);
      delete K.armies[id];
    } // nobody of them is left
  for (const id in K.tries || {}) if (c.places.get(id)?.owner === 'you' || c.t - K.tries[id].t > DAY * 12) delete K.tries[id];
  Wings.wings_step(c);
  if (field(M, c, K, S, h, bold)) return;
  if (!under_attack(c, h)) {
    if (ride_out(M, c, K, S, h, bold)) return;
    if (take_places(M, c, K, S, h, bold)) return;
    if (!mine_(c, 'walls') && !hands_off(c, h) && c.t > 900 && walls(M, c, h)) return;
    // when the stores are full, the places far from home get walls of their own
    if (
      say !== 'few' &&
      s.stone > (say === 'border' ? 500 : 900) &&
      s.wood > 700 &&
      (K.walls.home?.k >= 10 || K.walls.home?.skip) &&
      M.soon(c, 'far', 8)
    ) {
      const pl = c
        .mine('village')
        .find(
          (pl) =>
            !hands_off(c, pl) &&
            !mine_(c, 'walls', pl.id) &&
            gov(c, pl)?.say !== 'leave' &&
            !under_attack(c, pl) &&
            c.t - (pl.rule_t || 0) > DAY &&
            !K.walls[pl.id]?.skip &&
            !(K.walls[pl.id]?.t > c.t),
        );
      if (pl && walls(M, c, pl)) return;
    } // one village at a time: looking costs
    if (arts(M, c, h, s)) return;
    if (spread(M, c, K, S, h)) return;
    if (soldiers(M, c, K, S, h)) return;
    if (raise(M, c, K, S, h)) return;
    if (suggest(M, c, K, S, h, bold)) return;
  } else if (M.soon(c, 'levy', 10)) return;
}
// enemies you know of that come for a place of yours
function danger(c) {
  let best = null,
    f = 0;
  for (const a of c.armies.values())
    if (
      a.owner !== 'you' &&
      a.owner !== 'robbers' &&
      a.seen &&
      c.hostile(a.owner, 'you') &&
      a.order?.do !== 'home' &&
      c.places.get(a.order?.place)?.owner === 'you'
    ) {
      const p = power(a.units);
      if (p > f) {
        f = p;
        best = a;
      }
    }
  return best;
}
// An attack of his has failed: he says why once, and remembers how strong he was (wings.js: need_for)
function beaten(M, c, K, J, how = 'storm') {
  const T = c.places.get(J.place);
  if (J.job !== 'take' || !T || T.owner === 'you' || (how === 'storm' && !J.hit)) return;
  const hit = J.hit;
  delete J.hit;
  const R = how === 'storm' && [...(c.reports || [])].reverse().find((r) => r.where === T.name && !r.won && r.t >= hit.t),
    low_ = R && R.why.filter((x) => x.n < 0).sort((a, b) => a.n - b.n)[0];
  if (how === 'storm' && !R && K.tries?.[T.id]?.t >= hit.t) return; // two armies went together: said already
  const pw = Math.round(hit?.pw || J.pw || 0),
    why =
      how === 'way'
        ? 'walls or water bar the way'
        : how === 'siege'
          ? 'those inside were too many for us'
          : low_
            ? low(low_.text).replace(/\.$/, '')
            : 'they were too strong for us';
  (K.tries ||= {})[T.id] = { t: Math.round(c.t), how, pw, foe: Math.round(hit?.foe || c.strength_at(T)), why };
  const text = how === 'way' ? `Found no way to ${T.name}: ${why}` : `The attack on ${T.name} failed: ${why}`;
  log(c, 'general', text);
  c.tell(
    'council',
    `${text}. ${how === 'way' ? 'The army comes home, and looks again in a day.' : how === 'storm' && T.kind === 'castle' ? 'The general will not storm it again until we are clearly stronger. He may surround it instead.' : 'The general waits until we are clearly stronger.'}`,
    T.p,
    'bad',
  );
}
// he storms: one line in the book for each attack, and what it was begun with
function strike(M, c, a, T, J, f) {
  const foe = c.strength_at(T);
  if (!M.give({ do: 'storm', army: a.id, place: T.id }, `Stormed ${T.name}`)) return false;
  J.hit = { t: Math.round(c.t * 100) / 100, pw: f, foe: Math.round(foe) };
  return true;
}
// what his own armies do. Armies you formed, or gave an order to, are yours.
function field(M, c, K, S, h, bold) {
  for (const id in K.armies) {
    const a = c.armies.get(+id),
      J = K.armies[id];
    if (!a || a.fight) continue;
    let f = power(a.units, {}, a.hero && c.heroes.get(a.hero));
    const foe = danger(c),
      back = (why, to = J.base && c.places.get(J.base)?.owner === 'you' && !c.places.get(J.base).siege ? J.base : seat_id(c)) => {
        J.job = 'home';
        delete J.hit;
        return M.give(
          { do: 'home', army: a.id, ...(J.to && c.places.get(J.to)?.owner === 'you' && !why ? { place: J.to } : { place: to }) },
          why || '',
        );
      };
    if (a.order.do === 'home' || a.order.wish?.do === 'home') {
      if (J.hit) beaten(M, c, K, J);
      continue;
    }
    if (
      foe &&
      J.job !== 'move' &&
      foe.order.place === seat_id(c) &&
      !a.follow &&
      dist(a.p, h.p) < 200 &&
      power(foe.units) > power(h.garrison) * 0.7
    )
      return back(`Called the ${a.name} home: enemies are coming`, seat_id(c));
    const F = foe && c.places.get(foe.order.place);
    if (
      F?.kind === 'castle' &&
      J.job !== 'move' &&
      !a.follow &&
      !F.siege &&
      dist(a.p, F.p) < 200 &&
      power(foe.units) > power(F.garrison) * 0.7 &&
      c.eta(foe) > dist(a.p, F.p) / 2.2
    )
      return back(`Called the ${a.name} to ${F.name}: enemies are coming`, F.id);
    if (a.path.length) continue;
    if (a.order.wish && J.job === 'take') {
      // walls bar their way. Is there one now? Else they come home
      const q = c.places.get(J.place),
        w = q && q.owner !== 'you' && a.order.wish.place === q.id && c.way(a.p, c.gate_of(q, a.p, 'you'), 'you');
      if (w && !w.blocked)
        return a.order.wish.do === 'storm' ? strike(M, c, a, q, J, f) : M.give({ do: a.order.wish.do, army: a.id, place: q.id }, '');
      if (w) {
        J.pw = f;
        beaten(M, c, K, J, 'way');
      }
      return back('');
    }
    if (J.job === 'move') return back('');
    if (a.food < 1.3) return back('Called the army home for bread');
    if (J.job === 'ride') {
      if (!a.follow || !c.armies.has(J.foe)) return back('Came home');
      continue;
    }
    const T = c.places.get(J.place),
      O = Wings.targets(c).find((o) => o.place === J.place);
    if (J.job !== 'take' || !T || T.owner === 'you' || !O) return back(T?.owner === 'you' ? `Came home from ${T.name}` : 'Came home');
    if (J.hit && a.order.do !== 'storm') beaten(M, c, K, J); // the storm is over, and it is not ours
    // two field armies at one place: they wait for each other, and then count together
    const mates =
      T.owner === 'you'
        ? []
        : Object.keys(K.armies)
            .filter((x) => +x !== a.id && K.armies[x].job === 'take' && K.armies[x].place === T.id)
            .map((x) => c.armies.get(+x))
            .filter((b) => b && !b.fight);
    let late = false;
    for (const b of mates)
      if (!b.path.length && dist(b.p, a.p) < 14) f += power(b.units, {}, b.hero && c.heroes.get(b.hero));
      else if (b.path.length && c.t - (J.t || 0) < DAY * 4) late = true;
    if (late || mates.some((b) => T.siege?.army === b.id)) continue;
    const may_storm = Wings.stronger(c, T, Wings.tried(c, T.id), f);
    if (a.order.do === 'surround') {
      const offer =
        T.siege &&
        M.soon(c, 'terms' + a.id, 30) &&
        ['spare', 'leave', ...(h.store.gold > 300 ? ['pay'] : [])].find((o) => {
          const t = terms_of(c, a, T, o);
          return t.ok && t.yes;
        });
      if (offer && M.give({ do: 'terms', army: a.id, place: T.id, offer }, `Offered terms at ${T.name}`)) return true;
      if (T.siege && f > c.strength_at(T) * 1.15 * bold && may_storm && !a.making) return strike(M, c, a, T, J, f);
      if (f < power(T.garrison) * 0.9) {
        J.pw = f;
        beaten(M, c, K, J, 'siege');
        return back('');
      }
      continue;
    }
    if (T.kind !== 'castle') {
      if (J.tries) return back(`Gave up before ${T.name}`);
      J.tries = 1;
      if (f > c.strength_at(T) * 1.1 && may_storm) return strike(M, c, a, T, J, f);
      return back(`${T.name} is too strong now`);
    }
    if (!a.making && !count(a.engines) && !J.built) {
      J.built = 1;
      if (M.give({ do: 'engine', army: a.id, kind: 'ladder', n: 4 }, 'Built ladders in camp')) {
        M.give({ do: 'engine', army: a.id, kind: 'ram', n: 1 }, 'Built a ram in camp');
        return true;
      }
    }
    if (a.making) continue;
    if (f > c.strength_at(T) * 0.95 * bold && may_storm) return strike(M, c, a, T, J, f);
    if (f > power(T.garrison) * 1.02) return M.give({ do: 'surround', army: a.id, place: T.id }, `Surrounded ${T.name}`);
    J.pw = f;
    beaten(M, c, K, J, 'siege');
    return back('');
  }
  return false;
}
// a field army (or a part of it) leaves its base under its own name; the guards are not in w.units
function form(M, c, K, w, share, job) {
  const u = {};
  for (const k in w.units) {
    const n = share >= 1 ? w.units[k] : k === 'crew' || k === 'sapper' ? 0 : Math.ceil(w.units[k] * share);
    if (n > 0) u[k] = n;
  }
  if (!count(u)) return 0;
  const hero =
    job.job === 'move'
      ? ''
      : ['ysolt', 'wren', 'bram'].find((k) => {
          const x = c.heroes.get(k);
          return !x.dead && !x.hurt && x.place === w.place;
        }) || '';
  if (!M.give({ do: 'army', place: w.place, units: u, hero, name: w.name }, '')) return 0;
  const id = M.out.id;
  K.armies[id] = { ...job, base: w.place, t: Math.round(c.t) };
  return id;
}
// robbers on the road, raiders in the fields, a siege that can be lifted
function ride_out(M, c, K, S, h, bold) {
  // an army that is out already turns round, when that is nearer
  const T = danger(c);
  if (T && !T.fight && T.order.place !== seat_id(c))
    for (const id in K.armies) {
      const J = K.armies[id],
        a = c.armies.get(+id);
      if (
        J.job !== 'take' ||
        !a ||
        a.fight ||
        a.order.do === 'surround' ||
        a.food < 2 ||
        dist(a.p, T.p) > 130 ||
        power(a.units, {}, a.hero && c.heroes.get(a.hero)) < power(T.units) * 1.3 * bold
      )
        continue;
      J.job = 'ride';
      J.foe = T.id;
      return M.give({ do: 'march', army: a.id, to: T.id }, `Turned the army against ${c.who(T.owner)}'s men`);
    }
  if (Object.values(K.armies).some((j) => j.job === 'ride')) return false;
  const R = Wings.resting(c).filter((w) => w.men),
    O = K.orders.some((o) => o.kind === 'ride' && !o.paused),
    all = R.reduce((x, w) => x + w.power, 0);
  if (all < 6 || (c.last_war === 1 && c.league.start - c.t < 300)) return false;
  let best = null,
    bd = 1e9;
  for (const a of c.armies.values()) {
    if (a.owner === 'you' || a.fight || (!a.seen && a.owner !== 'robbers') || !c.hostile(a.owner, 'you')) continue;
    const q = c.places.get(a.order?.place),
      rob = a.owner === 'robbers',
      d = dist(a.p, h.p);
    if (
      rob
        ? d > 150 || (!O && S.say === 'few')
        : !(q?.owner === 'you' && (a.order.do === 'raid' || a.order.do === 'surround' || q.id !== seat_id(c)) && a.order.do !== 'home') || d > 190
    )
      continue;
    if (all < power(a.units) * 1.4 * bold) continue;
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  if (!best) return false;
  const big = danger(c);
  if (big && big !== best && big.order.place === seat_id(c) && power(big.units) > power(h.garrison) * 0.4) return false;
  if (!M.soon(c, 'ride', 25)) return false;
  // the smallest that is strong enough goes, or a part of it; if none is, they go together
  const fp = power(best.units),
    one = R.filter((w) => w.power >= fp * 1.4 * bold).sort((a, b) => a.power - b.power)[0];
  let some_ = false;
  for (const w of one ? [one] : R) {
    const id = form(M, c, K, w, one ? clamp((fp * 1.9) / w.power, 0.35, 1) : 1, { job: 'ride', foe: best.id });
    if (id)
      some_ =
        M.give(
          { do: 'march', army: id, to: best.id },
          best.owner === 'robbers' ? 'Rode out against robbers' : `Rode out against ${c.who(best.owner)}'s men`,
        ) || some_;
  }
  return some_;
}
// can we take it now, and if not, why
export function ready_for(c, place, bold = 1, P = Wings.split(c)) {
  const h = home(c),
    q = c.places.get(place),
    l = c.lords.get(q.owner);
  if (l && l.truce > c.t)
    return { ok: false, why: `We have a truce with ${l.short} for ${some(Math.max(1, Math.round((l.truce - c.t) / DAY)), 'more day')}.` };
  if (c.last_war === 1 && c.league.start - c.t < 420) return { ok: false, why: 'The last war is about to start. Everybody stays at home.' };
  if (c.last_war === 2 && c.league.stage !== 'rest') return { ok: false, why: 'The armies of the lords are out. Everybody stays at home.' };
  const F = Wings.tried(c, place);
  if (F?.how === 'way' && (c.t - F.t < DAY || c.way(c.gate_of(h), c.gate_of(q, h.p, 'you'), 'you').blocked))
    return { ok: false, why: `We found no way to ${q.name}: walls or water bar it.` };
  const foe = danger(c);
  if (foe) return { ok: false, why: `Enemies are on the road to ${c.places.get(foe.order.place).name}. That comes first.` };
  if (under_attack(c, h)) return { ok: false, why: 'We are under attack.' };
  if (h.store.food < Math.max(h.people * 1.2, bread_for(c, place)))
    return {
      ok: false,
      why: `There is not enough food to send an army: ${Math.round(h.store.food)} of ${Math.round(Math.max(h.people * 1.2, bread_for(c, place)))}.`,
    };
  if (Wings.force_of(c) === 0) return { ok: false, why: 'All your soldiers are on defense. Assign some to attack.' };
  const { need, can, go, R } = Wings.attack_plan(c, place, bold, P);
  if (go.length) return { ok: true, need, can, go };
  const n = R.filter((w) => w.men),
    have = Math.max(0, Math.round(can)),
    who = n.length ? `${Wings.the(n)} ${n.length > 1 ? 'have' : 'has'} a strength of ${have}` : 'no field army is at home';
  return {
    ok: false,
    need,
    can,
    why: `${F && F.how !== 'way' ? `We failed there on day ${Math.floor(F.t / DAY) + 1}: ${F.why}. ` : ''}Waits for more soldiers: ${who}, and it takes about ${Math.round(need)}.`,
  };
}
function take_places(M, c, K, S, h, bold) {
  for (const o of K.orders)
    if (o.kind === 'take' && c.places.get(o.place)?.owner === 'you') {
      K.orders.splice(K.orders.indexOf(o), 1);
      log(c, 'general', `Took ${c.places.get(o.place).name}, as you ordered`);
      return true;
    }
  if (Object.values(K.armies).some((j) => j.job === 'ride') || !M.soon(c, 'go', 12)) return false;
  const P = Wings.split(c);
  for (const o of Wings.targets(c)) {
    if (Object.values(K.armies).some((j) => j.place === o.place && j.job === 'take')) continue;
    const r = ready_for(c, o.place, bold, P);
    if (!r.ok) continue;
    const T = c.places.get(o.place),
      all = T.kind === 'castle' || r.go.length > 1;
    let sent = 0;
    for (const w of r.go) {
      const id = form(M, c, K, w, all ? 1 : clamp((r.need * 1.7) / w.power, 0.4, 1), { job: 'take', place: T.id });
      if (id && M.give({ do: all ? 'march' : 'storm', army: id, place: T.id }, `Sent the ${w.name} to take ${T.name}`)) {
        sent++;
        if (!all) K.armies[id].hit = { t: Math.round(c.t * 100) / 100, pw: power(c.armies.get(id)?.units || {}), foe: c.strength_at(T) };
      }
    }
    return sent > 0;
  }
  return false;
}
// once in a while he sees a chance and asks. He never starts a war by himself.
const VALUE = { castle: 24, village: 3, ruin: 4, site: 1 };
function suggest(M, c, K, S, h, bold) {
  if (
    S.say === 'few' ||
    c.t < 1300 ||
    K.orders.some((o) => o.kind === 'take') ||
    Object.keys(K.armies).length ||
    !may_ask(c, K, DAY * 2.5) ||
    !M.soon(c, 'suggest', 45)
  )
    return false;
  let best = null,
    bv = 0;
  const P = Wings.split(c);
  for (const q of c.places.values())
    if (q.owner !== 'you' && !(K.wait['no_attack' + q.id] > c.t)) {
      const r = ready_for(c, q.id, bold * 1.1, P);
      if (!r.ok) continue;
      const l = c.lords.get(q.owner),
        v = (VALUE[q.kind] / (30 + dist(q.p, h.p))) * (l && !l.at_war ? 0.6 : 1);
      if (v > bv) {
        bv = v;
        best = q;
      }
    }
  if (!best) return false;
  const l = c.lords.get(best.owner);
  card(
    c,
    'attack',
    `We could take ${best.name} now${l ? `, from ${l.short}` : ''}. Shall I march?`,
    [
      {
        id: 'yes',
        text: `Take ${best.name}`,
        help: l ? (l.at_war ? 'We are at war already.' : `That means war with ${l.short}.`) : 'It belongs to nobody but itself.',
      },
      { id: 'no', text: 'Not now', help: 'I will not ask about it again for a while.' },
    ],
    { place: best.id },
    [M.p],
  );
  return true;
}
function arts(M, c, h, s) {
  for (const P of c.prisoners || [])
    for (const how of ['ransom', 'recruit', 'release'])
      if (c.preview({ do: 'prisoners', lord: P.lord, how }).ok)
        return M.give(
          { do: 'prisoners', lord: P.lord, how },
          { ransom: 'Sold prisoners back for gold', recruit: 'Took prisoners into the army', release: 'Let prisoners go' }[how],
        );
  if (s.iron > 90 && s.gold > 260 && count(h.garrison) > 30 && M.soon(c, 'gear', 120))
    for (const what of (h.gear?.weapon || 0) > (h.gear?.armour || 0) ? ['armour'] : ['weapon', 'armour'])
      if (
        c.preview({ do: 'gear', place: seat_id(c), what }).ok &&
        M.give({ do: 'gear', place: seat_id(c), what }, what === 'armour' ? 'Ordered better armor' : 'Ordered better weapons')
      )
        return true;
  return false;
}
function walls(M, c, pl) {
  const W = (M.K.walls[pl.id] ||= { k: 0 });
  if (W.skip || W.t > c.t) return false;
  const r = ring_step(c, pl, W, (cmd) => M.can({ do: 'build', place: pl.id, cmd }, pl));
  if (!r) return false;
  if (r.wait) {
    W.t = Math.round(c.t + r.wait);
    if (r.need) M.need ||= r.need;
    return false;
  }
  const first = W.k < 5;
  if (!M.give({ do: 'build', place: pl.id, cmd: r.cmd }, `${r.text}${pl.id === seat_id(c) ? '' : ' in ' + pl.name}`, pl, r.name)) {
    W.t = Math.round(c.t + (first ? 15 : 40));
    return false;
  }
  r.done?.();
  return true;
}
// who stands where: what your orders say, else a guard that fits the instruction
export function guard_of(c, pl, say, P = Wings.split(c)) {
  return P.guards.get(pl.id)?.want || 0;
}
function guard_up(M, c, pl, want, kind = '') {
  const have = kind ? (pl.garrison[kind] || 0) + pl.queue.reduce((x, j) => x + (j.kind === kind ? j.n : 0), 0) : count(pl.garrison) + queued(pl);
  if (have >= want) return false;
  const k = now_kind(c, kind || ((pl.garrison.archer || 0) < (pl.garrison.spear || 0) ? 'archer' : 'spear')),
    n = Math.min(4, want - have);
  if (!kind && men_of(c) >= FEW && afford(c, n) < n) return false; // what you ordered by name is raised all the same
  if (pl.queue.length < 2 && c.preview({ do: 'raise', place: pl.id, kind: k, n }).ok && pl.people - n > (pl.kind === 'village' ? 28 : 20))
    return M.give({ do: 'raise', place: pl.id, kind: k, n }, `Raised ${plural(k)}`, pl, `Soldiers for ${pl.name}`);
  return false;
}
const on_road = (K, id) => Object.values(K.armies).some((j) => j.job === 'move' && j.to === id);
function spread(M, c, K, S, h) {
  if ((c.last_war === 2 && c.league.stage !== 'rest') || danger(c) || !M.soon(c, 'spread', 18)) return false;
  const P = Wings.split(c),
    Q = Wings.split(c, Wings.wanted_men(c)),
    over = P.extra,
    free = Wings.free_men(c, h, { ...P, extra: 0 }),
    at_home = count(free),
    spare = () => at_home;
  // your orders first
  for (const o of K.orders)
    if (!o.paused && (o.kind === 'keep' || o.kind === 'send'))
      for (const pl of o.place === 'every' ? c.mine('village') : [c.places.get(o.place)]) {
        if (!pl || pl.owner !== 'you' || pl.siege || on_road(K, pl.id)) continue;
        if (o.kind === 'keep') {
          const have = (pl.garrison[o.unit] || 0) + pl.queue.reduce((x, j) => x + (j.kind === o.unit ? j.n : 0), 0);
          if (have >= o.n) continue;
          if (pl.id === seat_id(c)) {
            if (guard_up(M, c, pl, o.n, o.unit)) return true;
            continue;
          }
          const n = Math.min(o.n - have, free[o.unit] || 0);
          if (n > 0) {
            if (move(M, c, K, h, pl, { [o.unit]: n })) return true;
          }
          if (guard_up(M, c, pl, o.n, o.unit)) return true;
          if (!(h.garrison[o.unit] >= 1)) {
            if (guard_up(M, c, h, Math.min(8, o.n - have) + (h.garrison[o.unit] || 0), o.unit)) return true;
          }
        } else if (spare() > 9) {
          const u = {};
          let n = Math.min(10, Math.floor(spare() - 1));
          for (const k of ['spear', 'archer', 'pike', 'crossbow', 'swords'])
            while (n > 0 && (free[k] || 0) - (u[k] || 0) > 0) {
              u[k] = (u[k] || 0) + 1;
              n--;
              if (u[k] >= 5) break;
            }
          if (count(u) > 5 && beds_in(c, pl) > count(u) && move(M, c, K, h, pl, u)) return true;
        }
      }
  const bases = [1, 2, 3].map((n) => Wings.base_of(c, n).id),
    L = c
      .mine()
      .filter(
        (pl) =>
          pl.id !== seat_id(c) &&
          !pl.siege &&
          !hands_off(c, pl) &&
          !K.orders.some(
            (o) => !o.paused && (o.kind === 'keep' || o.kind === 'send') && (o.place === pl.id || (o.place === 'every' && pl.kind === 'village')),
          ),
      );
  // the emptiest first: every guard to its least number, then to its full one from the men the field armies do not need
  L.sort(
    (a, b) =>
      (count(a.garrison) - P.guards.get(a.id).min) / P.guards.get(a.id).min - (count(b.garrison) - P.guards.get(b.id).min) / P.guards.get(b.id).min ||
      (a.id < b.id ? -1 : 1),
  );
  const pick = (from, n) => {
    const u = {};
    let left = n;
    for (const G of [
      ['spear', 'pike'],
      ['archer', 'crossbow'],
      ['spear', 'pike', 'archer', 'crossbow', 'swords'],
    ]) {
      let m = G.length > 2 ? left : Math.min(left, Math.ceil(n / 2));
      for (const k of G) {
        const q = Math.min(m, (from[k] || 0) - (u[k] || 0));
        if (q > 0) {
          u[k] = (u[k] || 0) + q;
          m -= q;
          left -= q;
        }
      }
    }
    return u;
  };
  for (const pl of L) {
    const g = P.guards.get(pl.id),
      have = count(pl.garrison) + queued(pl),
      site = pl.kind === 'site',
      base = bases.includes(pl.id);
    // too many: they go to the field armies
    if (!site && !base && count(pl.garrison) > g.want + 8) {
      const u = Wings.free_men(c, pl, P);
      if (count(u) > 5 && M.give({ do: 'army', place: pl.id, units: u, name: `Men from ${pl.name}` }, `Called spare soldiers home from ${pl.name}`)) {
        K.armies[M.out.id] = { job: 'move', to: seat_id(c) };
        M.give({ do: 'home', army: M.out.id, place: seat_id(c) }, '');
        return true;
      }
    }
    if (!site && have < Q.guards.get(pl.id).want && guard_up(M, c, pl, Q.guards.get(pl.id).want)) return true;
    if (on_road(K, pl.id) || c.t - (pl.rule_t || 0) < 60) continue;
    const n = Math.min(at_home, have < (site ? 1 : g.min * 0.75) ? g.min - have : have < g.want * 0.85 ? Math.min(over, g.want - have) : 0);
    if (n < (site ? 1 : 4) || at_home < n + (site ? 12 : 4)) continue;
    const u = pick(free, n);
    if (count(u) >= (site ? 1 : 4) && move(M, c, K, h, pl, u)) return true;
  }
  // a field army that lives in a castle near the enemy gets its men there
  for (let n = 2; n <= (K.wings?.n || 1); n++) {
    const b = Wings.base_of(c, n);
    if (b.id === seat_id(c) || on_road(K, b.id) || Wings.out_of(c, n)) continue;
    const need = Math.floor(P.F / K.wings.n) - count(Wings.free_men(c, b, P)),
      m = Math.min(need, at_home - Math.floor(P.F / K.wings.n) * 0.8, beds_in(c, b));
    if (m < 12) continue;
    const u = {};
    for (const k in free)
      if (k !== 'crew' && k !== 'sapper') {
        const q = Math.floor((free[k] * m) / at_home);
        if (q > 0) u[k] = q;
      }
    if (count(u) > 8 && move(M, c, K, h, b, u, `Men for the ${Wings.NAMES[n - 1]}`)) return true;
  }
  return false;
}
const beds_in = (c, pl) => (pl.kind === 'site' ? 12 - count(pl.garrison) : Math.max(24, beds(c, pl)) - count(pl.garrison));
function move(M, c, K, h, pl, u, name = `Men for ${pl.name}`) {
  if (!M.give({ do: 'army', place: seat_id(c), units: u, hero: '', name }, '')) return false;
  const id = M.out.id;
  K.armies[id] = { job: 'move', to: pl.id };
  return M.give({ do: 'home', army: id, place: pl.id }, `Sent ${n_many(count(u), 'soldier')} to ${pl.name}`);
}
export const wanted = (c, say) => {
  const h = home(c),
    have = men_of(c);
  return Math.min((h.people + have) * (SHARE[say] || 0.3) * (c.last_war ? 1.25 : 1), most_men(c, say));
};
// How big the army may grow: more when the chest is full, and as big as the place you want to take asks for, if there is bread and gold for it.
function most_men(c, say) {
  const h = home(c),
    s = h.store,
    base = say === 'big' ? 420 : 340;
  if (say === 'few' || s.gold < 1500 || h.food_days < 4) return base;
  const A = Wings.force_of(c),
    T = Wings.targets(c)[0],
    ask = T && A ? Wings.need_for(c, c.places.get(T.place)) / (A / 100) : 0;
  return Math.min(700, Math.max(base + Math.min(160, (s.gold - 1500) / 40), ask));
}
function raise(M, c, K, S, h) {
  if (c.t < 420 || h.queue.length > 1) return false;
  const have = men_of(c),
    want = wanted(c, S.say),
    s = h.store;
  if (have >= want) return false;
  if (h.food_days < 1.5 && h.flow.food < 0) {
    M.need = 'More food before more soldiers';
    return false;
  }
  const can = afford(c, 16);
  if (have >= FEW && can < 1) {
    const p = soldiers_pay(c);
    M.need = `More gold: ${n_many(p.men, 'soldier')} cost ${Math.round(p.all)} a day, and your income cannot cover more`;
    return false;
  }
  if (h.flow.gold < -8 && s.gold / -h.flow.gold < 4) {
    M.need = 'More gold: there is no pay for more soldiers';
    return false;
  }
  const spear = men_of(c, 'spear'),
    archer = men_of(c, 'archer'),
    kn = s.iron > 60 && horses(stands(c, h)) > men_of(c, 'knight') + men_of(c, 'rider') + 3;
  if (c.room_left() < 4) {
    if (!K.seat.steward && M.soon(c, 'beds', 20)) return raise_house(M, c, h, 'barracks');
    M.need ||= 'Beds: one more barracks';
    return false;
  }
  if (men_of(c, 'mason') < 3 && have > 24 && M.soon(c, 'mason', 200) && M.give({ do: 'raise', place: seat_id(c), kind: 'mason', n: 2 }, 'Raised masons'))
    return true;
  if (
    men_of(c, 'crew') < 4 &&
    have > 40 &&
    S.say !== 'few' &&
    M.soon(c, 'crew', 200) &&
    M.give({ do: 'raise', place: seat_id(c), kind: 'crew', n: 4 }, 'Raised a siege crew')
  )
    return true;
  const P = Wings.split(c, want),
    lack =
      c.mine().reduce((n, pl) => n + (pl.kind === 'site' ? 0 : Math.max(0, P.guards.get(pl.id).want - count(pl.garrison))), 0) > (want - have) * 0.7,
    more =
      have < 30 || lack
        ? ''
        : s.iron > 40 && stands(c, h).n.smithy && men_of(c, 'crossbow') < have * 0.12
          ? 'crossbow'
          : c.lords.get('vale')?.at_war && men_of(c, 'pike') < have * 0.12
            ? 'pike'
            : men_of(c, 'scout') < 2 && c.t > 3000
              ? 'scout'
              : '';
  if (more && M.soon(c, 'more', 40) && M.give({ do: 'raise', place: seat_id(c), kind: more, n: more === 'scout' ? 2 : 4 }, `Raised ${plural(more)}`))
    return true;
  const k = kn && !lack ? 'knight' : s.iron > 26 && !lack && men_of(c, 'swords') < have * 0.3 ? 'swords' : archer < spear ? 'archer' : 'spear',
    keep = reserve(S, M.p.manner);
  const n =
    k === 'knight' ? 2 : Math.max(Math.min(4, can), Math.min(16, can, c.room_left(), Math.floor(want - have), Math.floor((s.gold - keep) / 20)));
  return (
    M.soon(c, 'raise', 6) &&
    M.give({ do: 'raise', place: seat_id(c), kind: k, n }, `Raised ${plural(k)}`, h, `More soldiers (${have} of ${Math.round(want)})`)
  );
}

// ---------------------------------------------------------------- standing orders
export const UNITS = ['archer', 'spear', 'swords', 'crossbow', 'pike', 'knight'];
export const ORDERS = {
  keep: { by: 'general', words: ['Keep', 'n', 'unit', 'in', 'place'] },
  send: { by: 'general', words: ['Send new soldiers to', 'place'] },
  take: { by: 'general', words: ['Take', 'foe', 'when we are strong enough'] },
  walls: { by: 'general', words: ['Always leave enough men for our walls and gates'] },
  ride: { by: 'general', words: ['If robbers come, ride out'] },
  mend: { by: 'steward', words: ['Rebuild what burns or breaks'] },
  food: { by: 'steward', words: ['Keep food for', 'count', 'days'] },
  buy: { by: 'treasurer', words: ['Buy', 'good', 'when we have less than', 'n'] },
  sell: { by: 'treasurer', words: ['Sell', 'good', 'when we have more than', 'n'] },
};
export const NUMBERS = { keep: [5, 10, 15, 20, 30, 40], buy: [25, 50, 100, 150, 200], sell: [100, 200, 300, 400, 600], food: [3, 5, 10, 15, 20] };
const pname = (c, id) => (id === 'every' ? 'every village' : c.places.get(id)?.name || 'a place that is gone');
export const word_for = (c, o, w) =>
  w === 'n'
    ? `${o.n}`
    : w === 'count'
      ? `${o.n}`
      : w === 'unit'
        ? plural(o.unit)
        : w === 'place' || w === 'foe'
          ? pname(c, o.place)
          : w === 'good'
            ? o.good
            : w;
export const sentence = (c, o) => ORDERS[o.kind].words.map((w) => word_for(c, o, w)).join(' ') + '.';
// is it being kept? { ok, why }
export function kept(c, o) {
  const K = c.council,
    by = ORDERS[o.kind].by,
    S = K.seat[by],
    h = home(c),
    good = (why) => ({ ok: true, why }),
    bad = (why) => ({ ok: false, why });
  if (o.paused) return { ok: false, off: true, why: 'Paused.' };
  if (!S) return bad(`You have no ${OFFICES[by].name}. Choose one, and it will be done.`);
  if (o.kind === 'keep') {
    const L = o.place === 'every' ? c.mine('village') : [c.places.get(o.place)];
    if (!L.length) return bad('You have no village yet.');
    let miss = null;
    for (const p of L) {
      if (!p || p.owner !== 'you') return bad(`${p?.name || 'It'} is not yours.`);
      const n = p.garrison[o.unit] || 0;
      if (n < o.n && (!miss || n < miss.n)) miss = { p, n };
    }
    if (!miss) return good('Kept.');
    return bad(
      `${miss.n} of ${o.n} in ${miss.p.name}. ${on_road(K, miss.p.id) ? 'More are on the road.' : miss.p.queue.length ? 'More are in training.' : miss.p.siege ? 'It is surrounded.' : c.room_left() < 1 ? 'There are no beds for more soldiers.' : S.need || 'It is being seen to.'}`,
    );
  }
  if (o.kind === 'send') {
    const p = c.places.get(o.place);
    if (p?.owner !== 'you') return bad(`${p?.name} is not yours.`);
    return beds_in(c, p) < 6
      ? bad(`${p.name} has no more beds.`)
      : good(on_road(K, o.place) ? 'Some are on the road now.' : 'Order kept. They go in groups, when home can spare them.');
  }
  if (o.kind === 'take') {
    const p = c.places.get(o.place);
    if (p.owner === 'you') return good('Done.');
    if (Object.values(K.armies).some((j) => j.job === 'take' && j.place === o.place)) return good('The army is on its way.');
    const r = ready_for(c, o.place);
    return r.ok ? good('Ready. They leave soon.') : bad(r.why);
  }
  if (o.kind === 'walls') {
    const n = count(h.garrison),
      w = guard_of(c, h, S.say);
    return n >= w ? good(`Kept: ${count(h.garrison)} at home.`) : bad(`Only ${count(h.garrison)} at home. New ones are being raised.`);
  }
  if (o.kind === 'ride') {
    const r = [...c.armies.values()].find((a) => a.owner === 'robbers' && dist(a.p, h.p) < 150);
    return !r
      ? good('Kept. No robbers near us.')
      : Object.values(K.armies).some((j) => j.foe === r.id)
        ? good('They are riding out now.')
        : bad('There are robbers, and we are not strong enough at home.');
  }
  if (o.kind === 'mend') {
    let n = 0;
    for (const pl of c.mine()) for (const q of c.land.of_place(pl.id)) if (!q.sound()) n++;
    return !n
      ? good('Kept. Everything stands.')
      : c.mine().some((p) => p.mending)
        ? good(`${n_many(n, 'piece')} left. The masons are at work.`)
        : bad(`${n_many(n, 'piece')} to mend. ${home(c).mend_why || 'The masons start soon.'}`);
  }
  if (o.kind === 'food') {
    const d = Math.min(99, food_days(c));
    return d >= o.n
      ? good(d >= 99 ? 'Kept. The storehouse is filling up.' : `Kept: ${Math.floor(d)} days.`)
      : bad(`Food for ${Math.max(0, Math.floor(d))} days. ${S.need || 'More is being bought and grown.'}`);
  }
  const v = Math.floor(h.store[o.good]);
  if (!stands(c, h).n.market) return bad('There is no market yet.');
  if (o.kind === 'buy')
    return v >= o.n ? good(`Kept: we have ${v}.`) : bad(`We have ${v}. ${h.store.gold < 40 ? 'There is no gold.' : 'More is being bought.'}`);
  return v <= o.n ? good(`Kept: we have ${v}.`) : bad(`We have ${v}. It is being sold.`);
}
export const food_days = (c) => {
  const h = home(c),
    m = mouths_of(c, h);
  return h.store.food / Math.max(1, m);
};
function check_order(c, o) {
  if (!Object.hasOwn(ORDERS, o.kind ?? '')) return 'Nobody knows that order.';
  const W = ORDERS[o.kind].words,
    P = c.places.get(o.place);
  if (W.includes('n') || W.includes('count')) if (!Number.isInteger(o.n) || o.n < 1 || o.n > 1000) return 'How many?';
  if (W.includes('unit') && !UNITS.includes(o.unit)) return 'Which soldiers?';
  if (W.includes('good') && !['food', 'wood', 'stone', 'iron'].includes(o.good)) return 'Which goods?';
  if (W.includes('place') && !(o.place === 'every' && o.kind === 'keep') && P?.owner !== 'you') return P ? `${P.name} is not yours.` : 'Which place?';
  if (o.kind === 'send' && o.place === seat_id(c)) return 'They are at home already.';
  if (W.includes('foe') && (!P || P.owner === 'you')) return P ? `${P.name} is yours already.` : 'Which place?';
  return '';
}
const same = (a, b) => a.kind === b.kind && a.place === b.place && a.unit === b.unit && a.good === b.good;
function add_order(c, K, o) {
  const x = { id: K.next++, kind: o.kind };
  for (const k of ['n', 'unit', 'good', 'place']) if (o[k] !== undefined) x[k] = o[k];
  const i = K.orders.findIndex((y) => same(x, y));
  if (i >= 0) {
    x.id = K.orders[i].id;
    K.orders[i] = x;
  } else K.orders.push(x);
  return x;
}

// ---------------------------------------------------------------- what you say to the council
// The orders of the old council page, in the full game: chairs belong to rows there (council/members.js), and what is done is ticked, not ordered.
const ROW_OF = { steward: 'food', general: 'war', treasurer: 'gold', scholar: 'learn' },
  ticks = () => no('Check who does what on the council page.'),
  as_member = (what) => (c, cmd) => full_council().order(c, { do: 'member', what, job: ROW_OF[cmd.office] || cmd.office, who: cmd.who }, 'you'),
  OLD_WAY = {
    seat: as_member('seat'),
    leave: as_member('dismiss'),
    auto: (c) => ({ ok: true, act: () => void full_council().seat_all(c) }),
    ...Object.fromEntries(['look', 'say', 'limit', 'order', 'force', 'attack'].map((k) => [k, ticks])),
  };
export function council_order(c, cmd, by) {
  if (by !== 'you') return no('This is your council.');
  if (c.full && OLD_WAY[cmd.what]) return OLD_WAY[cmd.what](c, cmd);
  const w = cmd.what,
    id = cmd.office,
    K = c.council,
    real = id && (OFFICES[id] || c.places.get(id)),
    S = K?.seat[id];
  const mk = (f) => ({
    ok: true,
    act: () => {
      const k = council_new(c);
      return f(k) || {};
    },
  });
  if ((['look', 'seat', 'leave', 'say', 'limit'].includes(w) || (w === 'auto' && id !== undefined)) && (!real || (id === 'scholar' && !c.research)))
    return no('There is no such office.');
  if (['look', 'seat', 'auto'].includes(w) && id && !OFFICES[id] && (c.places.get(id).owner !== 'you' || c.places.get(id).kind === 'site'))
    return no(c.places.get(id).kind === 'site' ? 'A camp needs no governor.' : `${c.places.get(id).name} is not yours.`);
  if (['leave', 'say', 'limit'].includes(w) && !S) return no('Nobody holds that office.');
  if (['look', 'seat', 'auto'].includes(w) && id === seat_id(c)) return no('The steward looks after your own city.');
  if (['goal_add', 'goal_drop', 'goal_move', 'give_back'].includes(w)) return goal_order(c, cmd, mk);
  if (w === 'look')
    return mk(() => {
      look_for(c, id);
    });
  if (w === 'seat') {
    const e = K?.look?.for === id ? K.look.list.find((x) => x.id === cmd.who) : null,
      p = e?.new || who(c, cmd.who, id);
    if (!p) return no('Choose somebody.');
    return {
      ...mk((k) => {
        const old = k.seat[id],
          o = c.folk.get(old?.who);
        if (o && o.id !== cmd.who) sway(c, o, 'council', 'You took the office away', -10);
        delete k.seat[id];
        take(c, k, id, e || { id: cmd.who }, old || {});
        c.tell('people', `${who(c, cmd.who, id).name} is now your ${title(c, id).replace('Governor', 'governor')}.`, home(c).p, 'good');
      }),
      why: busy(c, cmd.who) && busy(c, cmd.who) !== id ? `Then ${title(c, busy(c, cmd.who))} is empty.` : '',
    };
  }
  if (w === 'auto')
    return mk((k) => {
      const L = id ? [id] : offices(c);
      for (const x of L)
        if (id || !k.seat[x]) {
          const e = look_for(c, x)[0];
          if (e) take(c, k, x, e, { ...k.seat[x], auto: true });
        }
      k.look = null;
    });
  if (w === 'leave')
    return mk((k) => {
      const p = c.folk.get(S.who);
      if (p) sway(c, p, 'council', 'You took the office away', -10);
      delete k.seat[id];
      if (id === 'general')
        for (const a of Object.keys(k.armies)) if (c.armies.has(+a) && !c.armies.get(+a).fight) c.do({ do: 'home', army: +a, place: seat_id(c) });
      if (id === 'general') k.armies = {};
    });
  if (w === 'say') {
    if (!Object.hasOwn(office_of(id).says, cmd.say ?? '')) return no('Say what?');
    return mk((k) => {
      if (S.own) S.own = cmd.say;
      S.say = cmd.say;
      say_all(c, k);
      S.at = Math.min(S.at, c.t + 1);
      S.need = '';
    });
  }
  if (w === 'limit') {
    if (cmd.limit !== undefined && !Object.hasOwn(LIMITS, cmd.limit)) return no('How much?');
    if (cmd.keep !== undefined && !(Number.isInteger(cmd.keep) && cmd.keep >= 0 && cmd.keep <= 5000)) return no('How much?');
    return mk(() => {
      if (cmd.limit) {
        S.limit = cmd.limit;
        S.left = null;
        S.day = -1;
      }
      if (cmd.keep !== undefined) S.keep = cmd.keep;
    });
  }
  if (w === 'order') {
    const why = check_order(c, cmd.order || {});
    if (why) return no(why);
    if (cmd.order.kind === 'take' && has_goals(c)) {
      const g = goal_order(c, { what: 'goal_add', kind: 'take', place: cmd.order.place }, mk);
      return g.ok || !K.goals.some((g) => g.place === cmd.order.place)
        ? g
        : { ok: true, act: () => ({ id: K.goals.find((g) => g.place === cmd.order.place).id }) };
    }
    if (K && K.orders.filter((o) => !o.goal).length >= 12 && !K.orders.some((o) => same(o, cmd.order)))
      return no('Twelve orders are enough. Take one away first.');
    const l = cmd.order.kind === 'take' && c.lords.get(c.places.get(cmd.order.place).owner);
    return { ...mk((k) => ({ id: add_order(c, k, cmd.order).id })), why: l && !l.at_war ? `This will start a war with ${l.name}.` : '' };
  }
  if (w === 'pause' || w === 'remove') {
    const o = K?.orders.find((x) => x.id === cmd.id);
    if (!o) return no('That order is gone.');
    return mk((k) => {
      if (w === 'pause') o.paused = !o.paused;
      else {
        k.orders.splice(k.orders.indexOf(o), 1);
        if (o.goal) k.goals = k.goals.filter((g) => g.id !== o.goal);
      }
    });
  }
  if (w === 'off') {
    const p = c.places.get(cmd.place);
    if (p?.owner !== 'you') return no('Which place?');
    return mk((k) => {
      if (k.off[p.id]) delete k.off[p.id];
      else k.off[p.id] = 1;
    });
  }
  if (w === 'topic') {
    if (!Object.hasOwn(TOPICS, cmd.topic ?? '')) return no('What do you mean?');
    return mk((k) => {
      if (cmd.topic !== 'trade') topic_order(c, k, cmd.topic);
      else if (k.left[cmd.topic]) delete k.left[cmd.topic];
      else k.left[cmd.topic] = Math.round(c.t) || 1;
    });
  }
  if (w === 'small')
    return mk((k) => {
      k.small = !k.small;
    });
  if (w === 'force') return Wings.force_order(c, cmd, mk);
  return no('Say what?');
}
// The player gave this order himself. What he does by hand stays as he left it, until he gives it back.
export function by_hand(c, cmd) {
  const K = c.council;
  if (!K || cmd.do === 'council') return;
  hand_holds(c, cmd);
  if (cmd.army && K.armies[cmd.army]) {
    delete K.armies[cmd.army];
  } // that army is yours now
}
// what he is about to take away himself: they do not build it again for a year
export function before_hand(c, cmd) {
  const K = c.council,
    L = {},
    W = new Set();
  if (!K || cmd.do !== 'build' || cmd.cmd?.do !== 'sell') return () => {};
  for (const id of cmd.cmd.ids || [cmd.cmd.id]) {
    const q = c.land.pieces.get(id);
    if (q?.kind === 'house' && !q.dead) L['no_' + q.sub] = Math.round(c.t) || 1;
    else if (q && (q.kind === 'wall' || q.kind === 'gate' || q.kind === 'tower') && !q.dead) W.add(q.place);
  }
  return () => {
    Object.assign(K.left, L);
    for (const id of W) hold(c, 'walls:' + id);
  };
}

// ---------------------------------------------------------------- the report of a season
function season_report(c, K) {
  const was = K.season;
  K.season = c.season;
  const by = [];
  for (const id in K.sum)
    if (K.sum[id].n)
      by.push({
        id,
        who: K.seat[id]?.who || '',
        n: K.sum[id].n,
        cost: K.sum[id].cost,
        got: K.sum[id].got || 0,
        did: Object.entries(K.sum[id].did)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5),
        need: K.seat[id]?.need || '',
      });
  K.sum = {};
  if (!by.length) return;
  const h = home(c);
  K.reports.push({
    season: was,
    day: c.day,
    t: c.t,
    year: c.year,
    by,
    people: Math.floor(h.people),
    gold: Math.round(h.store.gold),
    food: Math.round(h.store.food),
    men: c.soldiers(),
  });
  if (K.reports.length > 8) K.reports.shift();
  for (const k in K.wait) if (K.wait[k] < c.t) delete K.wait[k];
  c.tell('council', `The council has written down what it did in ${C.seasons[was]}.`, null);
}
export const did_words = (r) => both(r.did.slice(0, 4).map(([t, n]) => (n > 1 ? `${low(t)} (${n} times)` : low(t))));
// for the screen: every office and every place, with who sits there
export function seats(c) {
  const K = c.council,
    L = offices(c).map((id) => ({ id, name: OFFICES[id].name, O: OFFICES[id] }));
  for (const pl of c.mine()) if (pl.kind !== 'site' && pl.id !== seat_id(c)) L.push({ id: pl.id, name: pl.name, O: GOVERNOR, place: pl });
  return L.map((x) => {
    const S = K?.seat[x.id];
    return { ...x, S, p: S ? who(c, S.who, x.id) : null };
  });
}
export { ring_of, mood_word, status, council_wake, log, raise_house, build_home, build_place, men_of, home_guard, under_attack, hands_off, danger };
