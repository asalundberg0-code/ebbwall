// What the members of the council do in the full game: one member a second has one thought, and may give one order. docs/full/power.md 11.
// A thought: the rules below say what would help (IDEAS[job]), he judges it with his own error, looks at a few of them, and takes the best to the gate (gate.js act_for).
// What the gate refuses rests for a while, and he goes on to his next idea. So nothing is asked again and again, and one refused order never stops the others.
// Later the end of it is looked at (due_step), and he learns from it (members.js learn_from).
//   council_second(c)        once a second, from council_step, while at least one row is ticked
//   add_ideas(job, fn)       more ideas for a job, from other parts of the game: fn(c, { job, aim, place, knows(key), judge(n, key) }) -> [idea]
//   ideas_of(c, job, place)  the list a member would choose from now (looks only)
// An idea: { act, worth 0..100, why: { id, text, say, ask, bad, gain, key, benefit, like, other }, spot?: kind (its site is searched only when it is chosen),
//            slip?: a key of KNOW (only who does not know better has it), due?: { what, days, ... } (looked at later) }
// council.work[job] = { at, turn, need, now: {t, text}, rest: { key: until }, lost }
import { n_many } from '../leaf.js';
import { Defs } from '../defs.js';
import { stands, needs, count, plural } from '../city.js';
import { council_is } from '../slots.js';
import { sums, flow_all } from '../explain.js';
import { rests, FOOD_TRADES } from '../food.js';
import { helps, afford, soldiers_pay } from '../worth.js';
import { best_research, buy_price, sales_left, sell_price, two_at_once, TECH, has } from '../research.js';
import { age_door } from '../ages.js';
import { net_view } from '../net.js';
import { block_word, learn_order } from '../districts.js';
import { built, room_for, may_stand } from '../realm.js';
import { split } from '../wings.js';
import { of_place } from '../walls.js';
import { now_kind, price_of } from '../units.js';
import { deposits_of, key_room, lacking, makers_of, need_key, sellers, name_of } from '../goods.js';
import { key_fixes } from '../problems_full.js';
import { rel } from '../power/relations.js';
import { MISSIONS, next_spy } from '../power/spies.js';
import { site_for, ring_step } from '../council_plan.js';
import { goals_step, look_ahead } from '../council_goals.js';
import { JOBS8, JOB, mode_of, aim_of, letter_for, is_open } from './jobs.js';
import { LIMIT, act_for, army_of, reserve_of, may_house } from './gate.js';
import {
  LIST,
  one,
  sits,
  skill_of,
  effects_of,
  judged,
  knows_how,
  shaken,
  note,
  learn_from,
  chairs_step,
  members_day,
  beg_step,
  works,
} from './members.js';
import { AGE } from '../ages/all.js'; // the table, not projects.js: that one needs the council while it loads
import { seat_id } from '../seat.js';
import { ERA } from '../eras.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  DAY = C.day,
  low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s),
  an = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w,
  house = (k) => low(H[k]?.name || k),
  seat = (c) => c.places.get(c.play?.seat || 'home') || c.places.get('home'),
  chest = (c) => seat(c).store,
  trouble = (c, pl) => !!pl.siege || c.danger_near(pl) || c.fights.some((f) => f.place === pl.id);
// What the next days need of wood, stone and iron, and is never sold: one soldier in four must be armed anew, what the huge project still lacks, and what a running attack waits for.
const RENEW = 0.25,
  A_DAY = 0.25; // so much of a store is sold in one day at the most
export function needs_soon(c) {
  const out = { wood: 0, stone: 0, iron: 0 },
    men = {},
    P = c.projects?.you,
    whole = P && !P.done && !P.lost && AGE.find((A) => A.project.id === P.id)?.project.whole;
  for (const u of [...c._list().filter((q) => q.owner === 'you').map((q) => q.garrison), ...[...c.armies.values()].filter((a) => a.owner === 'you').map((a) => a.units)])
    for (const k in u) men[k] = (men[k] || 0) + u[k];
  for (const k in men) {
    const p = price_of(c, 'you', k);
    for (const g in out) out[g] += (p[g] || 0) * men[k] * RENEW;
  }
  for (const g in out) {
    if (whole) out[g] += Math.max(0, (whole[g] || 0) - (P.got?.[g] || 0));
    for (const id in c.council.need || {}) out[g] += c.council.need[id][g] || 0;
    out[g] = Math.ceil(out[g]);
  }
  return out;
}
const sold_today = (c, g) => (c.council.log || []).reduce((n, l) => n + (Math.floor(l.day) === Math.floor(c.day) ? l.sold?.[g] || 0 : 0), 0);
// so long a refused idea rests, by the reason of the gate
const REST = { later: 20, money: 30, works: 30, step: 120, hands: 40, ask: 60, failed: 120, held: 300, cannot: 90, no_site: 300 },
  TRIES = 5,
  URGENT = 80;

// ---------------------------------------------------------------- one second of the council
export function council_second(c) {
  const K = c.council;
  if (!K || K.dark > c.t) return; // a crisis: nobody of them does anything (crisis.js)
  goals_step(c, K); // what you set by hand in lost places, and what the market brought
  if (!K.eye || c.t >= K.eye.t + 45) return look_ahead(c, K);
  if (chairs_step(c)) return;
  if (K.paid !== c.day) {
    if (K.paid !== undefined) {
      members_day(c);
      verdicts(c);
    }
    K.paid = c.day;
    return;
  }
  if (due_step(c)) return;
  beg_step(c);
  const n = JOBS8.length;
  K.turn = (K.turn || 0) % n;
  for (let i = 0; i < n; i++) {
    const k = (K.turn + i) % n,
      job = JOBS8[k].id;
    if (!sits(c, job) || !is_open(c, job) || !works(c, job) || (K.work?.[job]?.at || 0) > c.t) continue;
    K.turn = (k + 1) % n;
    think(c, job);
    return;
  }
}
function think(c, job) {
  const K = c.council,
    pid = sits(c, job),
    o = one(c, pid),
    E = effects_of(skill_of(c, pid, job)),
    W = ((K.work ||= {})[job] ||= { at: 0, turn: 0, need: '', now: null, rest: {}, lost: 0 }),
    P = JOB[job].city ? c._list().filter((q) => q.owner === 'you' && q.kind !== 'site' && mode_of(c, job, q.id) !== 'me') : [seat(c)];
  for (const k in W.rest) if (W.rest[k] <= c.t) delete W.rest[k];
  const pl = P[W.turn++ % Math.max(1, P.length)],
    wait = E.wait * (o.mood < 32 ? 2 : 1);
  W.at = c.t + wait;
  if (!pl) return;
  const did = pl && try_out(c, job, pl, W, E);
  if (!did && P.length > 1) W.at = c.t + Math.min(wait, 3); // nothing to do here: on to the next place
}
export function ideas_of(c, job, place = seat(c).id) {
  const pl = c.places.get(place),
    look = { job, aim: aim_of(c, job), place, knows: (key) => knows_how(c, job, key), judge: (n, key) => judged(c, job, n, key) },
    L = [...letters(c, job, look), ...(IDEAS[job]?.(c, pl, look) || [])];
  for (const fn of add_ideas[job] || []) L.push(...(fn(c, look) || []));
  const calm = shaken(c, job);
  return L.filter((x) => x && (!x.slip || !look.knows(x.slip)) && (!calm || x.why.bad >= URGENT || x.sure)).map((x) => ({
    ...x,
    see: x.why.bad >= URGENT ? 200 + x.why.bad : look.judge(x.worth, x.why.key || x.why.say),
  }));
}
// a function with its own lists: other files call it while this one is still loading
export function add_ideas(job, fn) {
  (add_ideas[job] ||= []).push(fn);
}

function try_out(c, job, pl, W, E) {
  // a good one looks at many ways, a poor one at the few that lie on top
  const L = ideas_of(c, job, pl.id)
    .filter((x, i) => i < E.looks || x.why.bad >= URGENT) // what burns everybody sees
    .sort((a, b) => b.see - a.see);
  // what he needed most and could not get stays on the page until he has tried again, not only for the second in which he was refused
  if (W.lack && W.lack.until <= c.t) delete W.lack;
  W.need = '';
  let tries = 0,
    looked = false;
  for (const x of L) {
    const key = x.why.key,
      rest = (s, why) => {
        if (Object.keys(W.rest).length < 240) W.rest[key] = Math.round(c.t + s);
        W.need ||= why || '';
        if (why && x.why.bad >= URGENT && !(W.lack && W.lack.bad > x.why.bad && W.lack.key !== key))
          W.lack = { key, bad: x.why.bad, place: pl.id, until: Math.round(c.t + s + 30), why: `${x.why.text} ${why}` };
      };
    if (W.rest[key] > c.t) continue;
    if (++tries > TRIES) break;
    let act = x.act;
    if (x.spot) {
      const bad = may_house(c, pl, x.spot);
      if (bad) {
        rest(REST[bad.code] || 60, bad.why);
        continue;
      }
      if (looked) continue; // one search for a site is enough for a thought
      looked = true;
      const at = site_for(c, pl, x.spot);
      if (!at) {
        rest(REST.no_site, `There is no room for ${an(house(x.spot))} in ${pl.name}.`);
        continue;
      }
      act = { do: 'build', place: pl.id, cmd: { do: 'house', kind: x.spot, p: { x: at.p.x, y: at.p.y }, angle: at.angle || 0 } };
    }
    const r = act_for(c, job, act, x.why);
    if (r.did) {
      if (W.lack?.key === key) delete W.lack;
      done(c, job, pl, W, E, x, act, r);
      return true;
    }
    if (r.asked) {
      if (W.lack?.key === key) delete W.lack;
      W.rest[key] = Math.round(c.t + REST.ask);
      W.need ||= r.why;
      return true;
    }
    rest(REST[r.code] || 60, r.why);
  }
  return false;
}
function done(c, job, pl, W, E, x, act, r) {
  const m = c.council.mem[sits(c, job)],
    S = (c.places.get(act.place) || seat(c)).store,
    R = E.waste ? reserve_of(c) : null;
  let lost = 0;
  for (const k of ['gold', 'wood', 'stone', 'iron'])
    if (r.cost?.[k] > 0 && E.waste) {
      const n = Math.min(Math.max(0, (S[k] || 0) - (R[k] || 0)), r.cost[k] * E.waste); // never out of what must stay
      S[k] -= n;
      lost += n;
    }
  W.lost = Math.round(((W.lost || 0) + lost) * 10) / 10;
  if (job !== 'gold') m.rec.gold -= Math.round(r.cost?.gold || 0);
  W.now = { t: Math.round(c.t), text: x.why.say };
  note(c, job, x.why.say, x.why.text);
  x.done?.(r);
  if (x.due) {
    const id = x.spot ? c.council.gate.built.at(-1)?.id || 0 : 0,
      { days = 1, ...due } = x.due;
    m.due.push({ t: Math.round(c.t + days * DAY), job, place: pl.id, say: x.why.say, try: x.why.key, ...(x.spot && { kind: x.spot, id }), ...due });
    if (m.due.length > LIST.due) m.due.shift();
  }
}

// ---------------------------------------------------------------- how it ended. One thing a second
const ENDS = {
  // does somebody work there, or live there?
  house(c, d, pl) {
    if (!c.land.pieces.get(d.id) || c.land.pieces.get(d.id).dead || trouble(c, pl)) return null; // the enemy did that, not he
    if (d.kind === 'house')
      return pl.room > 0 && pl.people / pl.room < 0.8 ? { key: 'build:rooms', text: 'The new homes stand empty.' } : { ok: true };
    const j = pl.jobs?.find((q) => q.id === d.kind);
    if (!j?.max || rests(d.kind, c.season)) return { ok: true };
    return j.n / j.max >= LIMIT.staffed ? { ok: true } : { key: 'build:hands', text: `Nobody works in the new ${house(d.kind)}.` };
  },
  tax: (c, d, pl) => (pl.mood >= 40 ? { ok: true } : { key: 'gold:mood', text: `The mood in ${pl.name} fell to ${Math.round(pl.mood)}.` }),
  sold: (c, d, pl) => (pl.store[d.good] >= 60 ? { ok: true } : { key: 'gold:sold', text: `Now there is too little ${d.good}.` }),
  meals: (c, d, pl) => (pl.food_days > 2 ? { ok: true } : { key: 'food:winter', text: 'The storehouse is nearly empty.' }),
  paid: (c, d) => (chest(c).gold >= 5 ? { ok: true } : { key: `${d.job}:pay`, text: 'There is no gold left to pay them.' }),
  known(c, d) {
    const R = c.research;
    if (has(c, d.id)) return { ok: true };
    return R?.now === d.id || R?.queue?.includes(d.id) ? 'later' : null;
  },
};
function due_step(c) {
  for (const { id: job } of JOBS8) {
    const m = c.council.mem?.[sits(c, job)],
      i = m ? m.due.findIndex((d) => d.t <= c.t) : -1;
    if (i < 0) continue;
    const d = m.due[i],
      pl = c.places.get(d.place),
      r = pl?.owner === 'you' ? ENDS[d.what]?.(c, d, pl) : null;
    if (r === 'later') {
      d.t = Math.round(c.t + DAY);
      return true;
    }
    m.due.splice(i, 1);
    if (r) learn_from(c, job, { ok: !!r.ok, key: r.key, text: r.text, what: d.say, try: d.try });
    return true;
  }
  return false;
}
// what cannot be seen in one act is judged by the days
function verdicts(c) {
  const mine = (job) => c._list().filter((q) => q.owner === 'you' && q.kind !== 'site' && mode_of(c, job, q.id) === 'do'),
    sat = (job) => sits(c, job) && works(c, job);
  if (sat('food')) {
    const L = mine('food'),
      hungry = L.find((q) => q.hungry > 0.05 && !q.siege);
    if (hungry) learn_from(c, 'food', { ok: false, what: `Hunger in ${hungry.name}`, text: 'There was not enough food.' });
    else if (L.length && c.day % C.season === 0) learn_from(c, 'food', { ok: true, what: 'A season without hunger' });
  }
  if (sat('gold') && c.day % C.season === 1) {
    const L = mine('gold');
    if (L.length) {
      const sad = L.find((q) => q.mood < 45),
        poor = chest(c).gold < reserve_of(c).gold;
      learn_from(c, 'gold', {
        ok: !sad && !poor,
        what: poor ? 'The chest is too empty' : sad ? `Bad mood in ${sad.name}` : 'A full chest and a good mood',
      });
    }
  }
  if (sat('guard') && c.day % C.season === 2 && mine('guard').length) learn_from(c, 'guard', { ok: true, what: 'A season without losing a place' });
}

// ---------------------------------------------------------------- the ideas, job by job. Cheap sums only: this runs inside a step
// The storehouse of the capital runs dry within four days: food from the market, three days of what is missing, a hundred at least if there is gold.
// One load at a time: then he looks ahead again, and buys more only if it still runs dry.
function buys_food(c, pl) {
  const E = c.council.eye;
  if (!(E?.out > 0 && E.out <= 4)) return [];
  const S = chest(c),
    room = Math.floor(((pl.cap?.food || 0) - S.food) / 10) * 10,
    price = buy_price(c, 'food') * (c.season === 3 ? 1.4 : 1),
    can = Math.floor(Math.max(0, S.gold - reserve_of(c).gold) / price / 10) * 10;
  if (room < 20) return []; // more would not fit
  const n = Math.max(20, Math.min(can, room, Math.max(100, Math.ceil((E.short * 3) / 10) * 10)));
  // without a market or gold the order is refused, and the page says why
  return [{ act: { do: 'trade', place: pl.id, good: 'food', n }, worth: 90, why: { id: 'food', text: `The food is gone in ${n_many(E.out, 'day')}.`, bad: 85, key: 'buy:food', say: `Bought ${n} food`, benefit: `+${n} food` }, done: () => look_ahead(c) }]; // prettier-ignore
}
const IDEAS = {
  food(c, pl, { aim, knows, judge }) {
    const out = [],
      E = c.council.eye,
      days = judge(pl.food_days ?? 99, 'days:' + pl.id),
      soon = E?.out > 0 && E.out <= 6,
      short = (E?.short || 0) > 0 || (pl.flow?.food || 0) < 0,
      bad = pl.hungry > 0.05 ? 95 : soon ? 80 : short ? 55 : 0,
      text =
        pl.hungry > 0.05
          ? `People in ${pl.name} go hungry.`
          : soon
            ? `The food is gone in ${n_many(E.out, 'day')}.`
            : `More food is eaten than made.`;
    if (bad) {
      const L = (pl.jobs || [])
        .filter((j) => FOOD_TRADES.includes(j.id) && j.n < j.max && !rests(j.id, c.season))
        .sort((a, b) => b.max - b.n - (a.max - a.n) || (a.id < b.id ? -1 : 1))
        .slice(0, 3);
      const f0 = L.length ? sums(c, pl).f.food : 0;
      for (const j of L) {
        const n = j.max - j.n,
          with_ = { want: { ...pl.want }, order: [j.id, ...(pl.order || []).filter((k) => k !== j.id)] };
        delete with_.want[j.id];
        const more = sums(c, pl, undefined, with_).f.food - f0;
        if (more < 1) continue;
        out.push({
          act: { do: 'jobs', place: pl.id, trade: j.id, n },
          worth: bad * Math.min(1, 0.4 + more / 20),
          why: { id: 'food', text, bad, gain: Math.min(1, more / Math.max(5, E?.short || 5)), key: `jobs:${pl.id}:${j.id}`, say: `Sent people to work: ${house(j.id)} in ${pl.name}`, ask: `More people to the ${house(j.id)} in ${pl.name}`, benefit: `+${Math.round(more)} food a day` }, // prettier-ignore
        });
      }
    }
    if (pl === seat(c) && !pl.siege) out.push(...buys_food(c, pl));
    const lv = pl.rations ?? 1,
      meals = (level, worth, bad, text, x = {}) =>
        out.push({
          act: { do: 'rations', place: pl.id, level },
          worth,
          why: { id: 'food', text, bad, key: `meals:${pl.id}:${level}`, say: `${['Small', 'Normal', 'Generous'][level]} meals in ${pl.name}` },
          ...x,
        });
    if (lv > 0 && (soon || days < 2.5) && short) meals(lv - 1, 60, bad, text);
    else if (lv === 0 && days > 6 && !soon) meals(1, 50, 30, `There is food for ${Math.floor(days)} days.`);
    else if (lv === 1 && aim === 'cheap' && days < 5) meals(0, 25, 20, 'You want it cheap.');
    else if (lv === 1 && aim === 'kinds' && days > 14 && !soon)
      meals(2, 35, 25, `There is food for ${Math.floor(days)} days.`, { due: { what: 'meals', days: 3 } });
    else if (lv === 1 && days > 7 && c.season === 2) meals(2, 30, 20, 'The harvest is in.', { slip: 'food:winter', due: { what: 'meals', days: 3 } });
    else if (lv === 2 && (days < 8 || (c.season > 1 && knows('food:winter') && aim !== 'kinds')))
      meals(1, 45, 35, 'The food must last through the winter.');
    return out;
  },

  build(c, pl, { aim, judge }) {
    if (trouble(c, pl)) return [];
    const out = [],
      s = stands(c, pl),
      n = s.n,
      E = c.council.eye,
      idle = judge(pl.idle || 0, 'idle:' + pl.id),
      hungry = (E?.short || 0) > 0 || (pl.food_days ?? 99) < 4,
      village = pl.kind === 'village',
      fair = new Set(['tavern', 'chapel', 'well', 'orchard']);
    const put = (kind, worth, bad, text, x = {}) => {
      if (out.some((o) => o.spot === kind) || !H[kind] || !may_stand(pl, kind)) return;
      if (aim === 'fair' && fair.has(kind)) worth += 20;
      if (aim === 'grow' && (kind === 'house' || H[kind].jobs)) worth += 12;
      out.push({
        spot: kind,
        worth,
        why: { id: 'build', text, bad, key: `house:${pl.id}:${kind}`, say: `Built ${an(house(kind))} in ${pl.name}`, ask: `${an(house(kind)).replace(/^a/, 'A')} in ${pl.name}`, like: { many: plural_of(kind), tail: `in ${pl.name}` } }, // prettier-ignore
        due: { what: 'house', days: 2 },
        ...x,
      });
    };
    // a good nobody sells, wanted for soldiers: a works on a deposit, or the building that makes it. The same cure the problem page shows
    const W = c.council.want;
    if (c.full && !village && W && c.t - W.t < DAY && !(c.vault.keys[W.key] > 20)) {
      const f = key_fixes(c, W.key).find((x) => x.build || x.cmd?.do === 'dig_works'),
        name = name_of(W.key).toLowerCase(),
        why = `Nobody sells ${name}, and soldiers need it.`;
      if (f?.build?.place === pl.id) put(f.build.kind, 65, 55, why);
      else if (f?.cmd)
        out.push({ act: f.cmd, worth: 65, why: { id: 'build', text: why, bad: 55, key: `dig:${f.cmd.place}`, say: `Began to dig for ${name}` } });
    }
    if (village) {
      if (room_for(pl) && built(c, pl) >= room_for(pl)) return [];
      if (hungry) put('farm', 60, 55, 'More food is eaten than made.');
      if (pl.people > pl.room - 3) put('house', 45, 30, 'There is no room for more people.');
      if (idle > 3) for (const k of ['farm', 'woodcutter']) put(k, 25, 15, 'People there have no work.');
    } else {
      const L = needs(c, pl, aim === 'fair' ? 'herds' : 'mixed').filter((k) => H[k] && k !== 'none');
      L.forEach((k, i) =>
        put(
          k,
          Math.max(20, 70 - i * 8) + (hungry && FOOD_TRADES.includes(k) ? 25 : 0),
          hungry && FOOD_TRADES.includes(k) ? 60 : 40 - Math.min(20, i * 4),
          k === 'house'
            ? 'There is no room for more people.'
            : FOOD_TRADES.includes(k)
              ? 'The city needs more food.'
              : `${pl.name} lacks ${an(house(k))}.`,
        ),
      );
      if (pl.people > 60 && !n.scriptorium) put('scriptorium', 28, 20, 'Without one nobody learns much.');
      if (pl.people > 80 && !n.smithy) put('smithy', 26, 18, 'Tools and weapons get cheaper.');
      if (c.room_left() < 4 && mode_of(c, 'guard', pl.id) !== 'me') put('barracks', 34, 25, 'There is no bed for another soldier.');
      // a key good runs out: a mine where it lies under your own ground, else the works that make it
      for (const [key] of c.full ? lacking(c).slice(0, 2) : []) {
        const text = `${name_of(key)} runs out.`,
          x = deposits_of(c).find((q) => q.key === key && q.place?.owner === 'you' && !q.works);
        if (x) {
          const act = { do: 'dig_works', place: x.place.id };
          if (c.preview(act).ok)
            out.push({
              act,
              worth: 58,
              why: {
                id: 'build',
                text,
                bad: 45,
                key: `dig:${x.place.id}`,
                say: `Dug for ${low(name_of(key))} in ${x.place.name}`,
                ask: `Dig for ${low(name_of(key))} in ${x.place.name}`,
              },
            });
        }
        if (idle > 3) for (const kind of makers_of(c, key).slice(0, 2)) put(kind, 56, 40, text);
      }
      if (aim === 'grow' && pl.room < pl.people + 14 && pl.food_days > 3) put('house', 50, 25, 'More people can come.');
    }
    // the next city of the World Net: a science park, or homes until it is a city
    const net = !hungry && net_view(c)?.next;
    if (net?.id === pl.id) {
      if (/:hightech$/.test(net.go)) put('hightech', 58, 40, `The World Net needs one in ${pl.name}.`);
      else if (net.paint) {
        const act = learn_order(c, pl);
        if (act)
          out.push({
            act,
            worth: 58,
            why: {
              ...{ id: 'build', bad: 40, key: `learnblock:${pl.id}` },
              text: `${pl.name} has no room for a science park. ${net.more}`,
              say: act.turn ? `Turned ${block_word(net.kind)} into a learning block in ${pl.name}` : `Painted a learning block in ${pl.name}`,
              ask: act.turn ? `Turn ${block_word(net.kind)} into a learning block in ${pl.name}` : `Paint a learning block in ${pl.name}`,
              benefit: c.preview(act).why?.replace(/^[^.]*\. ?/, '') || undefined,
            },
          });
      } else if (/build:homes/.test(net.go) && pl.room < pl.people + 14) put('house', 52, 30, `The World Net needs ${pl.name} as a city of 300 people.`);
    }
    // beginners build a workplace though everybody has work already. The gate still allows one at a time and only two a day
    if (idle < 2 && !hungry) put(n.quarry ? 'woodcutter' : 'quarry', 48, 15, 'More goods are always good.', { slip: 'build:hands' });
    if (!village && pl.upgrades === undefined && !out.some((x) => x.worth > 60)) out.push(...greater(c, pl, s));
    return out;
  },

  gold(c, pl, { aim, judge }) {
    const out = [],
      S = chest(c),
      R = reserve_of(c),
      flow = flow_all(c).gold,
      poor = S.gold < R.gold || (flow < 0 && S.gold < -flow * 8),
      floor = { even: 48, fill: 42, happy: 60 }[aim] || 48;
    if (pl.kind !== 'village' && pl.tax !== undefined && !pl.siege) {
      const now = sums(c, pl),
        step = (level) => {
          const o = sums(c, pl, undefined, { tax: level });
          return { gold: o.f.gold - now.f.gold, mood: judge(o.mood, `mood:${pl.id}:${level}`), real: o.mood };
        },
        name = (l) => `${C.tax[l].name === 'None' ? 'No' : C.tax[l].name} tax in ${pl.name}`;
      if (pl.tax < C.tax.length - 1) {
        const u = step(pl.tax + 1),
          act = { do: 'tax', place: pl.id, level: pl.tax + 1 },
          why = { id: 'gold', text: poor ? 'The chest is nearly empty.' : 'The people can carry it.', bad: poor ? 65 : 25, key: `tax:${pl.id}:${pl.tax + 1}`, say: name(pl.tax + 1), benefit: `+${Math.round(u.gold)} gold a day, mood ${Math.round(u.real - now.mood)}` }; // prettier-ignore
        if (u.gold >= 1 && (poor || aim === 'fill' || (aim === 'even' && flow < 10))) {
          if (u.mood >= floor) out.push({ act, worth: poor ? 70 : 40, why, due: { what: 'tax' } });
          else if (u.real >= 28) out.push({ act, worth: 45, why, slip: 'gold:mood', due: { what: 'tax' } });
        }
      }
      if (pl.tax > 0 && (pl.mood < floor - 8 || now.mood < floor - 10) && !(poor && now.mood > 34)) {
        const d = step(pl.tax - 1);
        if (d.real > now.mood + 1)
          out.push({
            act: { do: 'tax', place: pl.id, level: pl.tax - 1 },
            worth: 60,
            why: { id: 'mood', text: `The mood in ${pl.name} is ${Math.round(pl.mood)}.`, bad: 60, key: `tax:${pl.id}:${pl.tax - 1}`, say: name(pl.tax - 1) }, // prettier-ignore
          });
      }
    }
    if (pl.rule === '' && pl.id !== seat_id(c))
      for (const how of S.gold > 4 * R.gold ? ['buy', 'local'] : ['local'])
        out.push({
          act: { do: 'rule', place: pl.id, how },
          worth: how === 'buy' ? 60 : 55,
          why: { id: 'rule', text: `${pl.name} waits to hear how you will rule.`, bad: 58, key: `rule:${pl.id}:${how}`, say: how === 'buy' ? `Gifts for the people of ${pl.name}` : `${pl.name} is ruled by its own people` }, // prettier-ignore
        });
    if (pl === seat(c) && !pl.siege && mode_of(c, 'food', pl.id) === 'me') out.push(...buys_food(c, pl)); // else whoever looks after the food does it
    if (pl === seat(c) && stands(c, pl).n.market && !pl.siege) {
      // the great project stands still for want of something that the market sells
      const g = /^They wait for (wood|stone|iron)$/.exec(c.projects?.you?.wait || '')?.[1],
        n = g ? Math.min(600, Math.floor((Math.max(0, S.gold - R.gold) * 0.3) / buy_price(c, g) / 10) * 10) : 0;
      if (n >= 20) out.push({ act: { do: 'trade', place: pl.id, good: g, n }, worth: 65, why: { id: 'gold', text: `The huge project waits for ${g}.`, bad: 40, key: 'buy:' + g, say: `Bought ${n} ${g}` } }); // prettier-ignore
      // key goods that run out are bought, a tenth of what is above the reserve at a time
      for (const [key, lack] of c.full ? lacking(c).slice(0, 2) : []) {
        const x = sellers(c, key)[0],
          have = c.vault.keys[key] || 0,
          m = x ? Math.min(x.n, Math.ceil(lack * 3), Math.floor(key_room(c) - have), Math.floor((Math.max(0, S.gold - R.gold) * 0.1) / x.price)) : 0,
          name = low(name_of(key));
        if (m >= 1)
          out.push({
            act: { do: 'buy_key', key, n: m, from: x.id },
            worth: have < lack ? 85 : 60,
            why: { id: 'gold', text: `${name_of(key)} runs out.`, bad: 40, key: `buy:${key}`, say: `Bought ${m} ${name}`, benefit: `${m} ${name}` },
          });
      }
      const soon = c.full ? needs_soon(c) : {};
      for (const g of ['wood', 'stone', 'iron']) {
        const base = aim === 'fill' ? 200 : Math.max(300, pl.cap.goods * 0.35),
          keep = Math.max(base, soon[g] || 0),
          gone = c.full ? sold_today(c, g) : 0,
          part = c.full ? (S[g] + gone) * A_DAY - gone : S[g], // a part of the store in a day, however often he looks at it
          n = Math.floor(Math.min(S[g] - keep, part, sales_left(c) / sell_price(c, g)) / 10) * 10, // the shops buy only so much a day
          sell = (n, x) => {
            const gold = Math.round(n * sell_price(c, g));
            if (gold >= 8) out.push({ act: { do: 'trade', place: pl.id, good: g, n: -n }, worth: Math.min(60, 20 + gold / 3) + (poor ? 15 : 0), why: { id: 'gold', text: poor ? 'The chest is nearly empty.' : `More ${g} lies there than we use.`, bad: poor ? 60 : 20, key: 'sell:' + g, say: `Sold ${n} ${g}`, benefit: `+${gold} gold` }, ...x }); // prettier-ignore
          };
        if (n >= 40) sell(Math.min(200, n), {});
        // who has not learned it yet forgets the builders, but never what is needed soon
        else if (S[g] > 160 && sales_left(c) / sell_price(c, g) >= S[g] && (!c.full || Math.min(part, S[g] - (soon[g] || 0)) >= 10))
          sell(Math.floor(Math.min(S[g] - LIMIT.keep - 20, c.full ? Math.min(part, S[g] - (soon[g] || 0)) : 1e9) / 10) * 10, { slip: 'gold:sold', due: { what: 'sold', good: g } });
      }
    }
    return out;
  },

  learn(c, pl, { aim }) {
    const R = c.research;
    if (!R || (R.now && (R.queue.length || !two_at_once(c)))) return [];
    const out = [],
      skip = new Set(),
      put = (id, worth, text) =>
        id &&
        TECH[id] &&
        !skip.has(id) &&
        skip.add(id) &&
        out.push({
          act: { do: 'research', id },
          worth,
          why: { id: 'learn', text, bad: 20, key: 'learn:' + id, say: `Study: ${TECH[id].name}`, ask: `Study ${low(TECH[id].name)}` },
          due: { what: 'known', id, days: 1 },
        });
    if (aim === 'age') for (const id of (age_door(c).rows[0]?.miss || []).slice(0, 2)) put(id, 70, 'The next age needs it.');
    const best = aim === 'war' ? 'war' : aim === 'city' ? ((c.council.eye?.short || 0) > 0 ? 'food' : 'building') : '';
    for (let i = 0; i < 3; i++) put(best_research(c, best, skip), 55 - i * 8, i ? 'It is of some use.' : 'It is of the most use now.');
    return out;
  },

  guard(c, pl, { aim, judge }) {
    const out = [],
      P = split(c),
      G = P.guards.get(pl.id) || { min: 3, want: 3 },
      foe = trouble(c, pl),
      many = Math.max(G.want, Math.round(pl.people / 12)) * (aim === 'cheap' ? 0.6 : aim === 'border' ? (foe || near(c, pl) ? 1.4 : 0.8) : 1),
      want = Math.min(Math.round(judge(many, 'guards:' + pl.id)), Math.round(pl.people / 4)),
      have = count(pl.garrison) + pl.queue.reduce((x, j) => x + j.n, 0);
    if (have < want && pl.queue.length < 2 && !pl.siege)
      out.push(...men(c, pl, 'guard', Math.min(5, want - have), foe ? 88 : 35, `${pl.name} has ${have} of ${n_many(want, 'guard')}.`));
    if (!foe && !pl.mending && of_place(c.land, pl.id).some((q) => q.place === pl.id && !q.sound()))
      out.push({
        act: { do: 'mend', place: pl.id },
        worth: 50,
        sure: 1,
        why: { id: 'guard', text: 'Something there is broken.', bad: 40, key: 'mend:' + pl.id, say: `Mends the walls of ${pl.name}` },
      });
    if (!foe && pl.kind !== 'village' && c.t > 900 && !out.some((x) => x.worth > 60)) out.push(ring(c, pl));
    return out;
  },

  war(c, pl) {
    const out = [],
      T = c.soldiers();
    for (const a of c.armies.values())
      if (a.owner === 'you' && !a.fight && army_of(c, a.id) === 'war' && a.food < 1.2 && a.order?.do !== 'home')
        out.push({
          act: { do: 'home', army: a.id, place: pl.id },
          worth: 95,
          sure: 1,
          why: { id: 'war', text: `${a.name} is short of food.`, bad: 85, key: 'bread:' + a.id, say: `Called ${a.name} home` },
        });
    const folk = c._list().reduce((n, q) => n + (q.owner === 'you' && q.kind !== 'site' ? q.people : 0), 0),
      want = Math.round(folk * (aim_of(c, 'war') === 'yours' ? 0.2 : 0.3));
    if (T < want && !pl.siege && pl.queue.length < 2)
      out.push(...men(c, pl, 'war', Math.min(5 * c.age_of('you'), want - T), 30, `You have ${n_many(T, 'soldier')}. The kingdom can feed ${want}.`));
    return out;
  },

  words(c, pl, { aim }) {
    const out = [],
      L = [...c.lords.values()].filter((l) => l.alive && rel(c, 'you', l.id).met && c.t - rel(c, 'you', l.id).talked > 240);
    if (!L.length) return out;
    const l = L[Math.floor(c.t / 7) % L.length],
      S = chest(c),
      R = reserve_of(c),
      kinds = { peace: ['truce', 'trade'], ally: ['trade', 'defend', 'ally', 'truce'], split: ['trade', 'truce'] }[aim] || ['trade'];
    kinds.forEach((kind, i) => {
      const act = { do: 'deal', to: l.id, kind },
        o = c.preview(act),
        why = { id: 'words', text: `${l.name} would sign it.`, bad: 25, key: `deal:${l.id}:${kind}`, say: `Wrote to ${l.name}: ${DEAL[kind]}` };
      if (!o.ok) return;
      const sign = {
        done: (r) =>
          learn_from(c, 'words', {
            ok: !!r.yes || rel(c, 'you', l.id).pact?.[kind] !== undefined,
            key: 'words:ask',
            what: why.say,
            text: `${l.name} said no.`,
            try: why.key,
          }),
      };
      if (o.yes) out.push({ act, worth: 60 - i * 8, why, ...sign });
      else if (o.fix?.gold && o.fix.gold < (S.gold - R.gold) * 0.2)
        out.push({
          act: { ...act, give: { gold: o.fix.gold } },
          worth: 45 - i * 8,
          why: { ...why, text: `${l.name} would sign it for ${o.fix.gold} gold.` },
          ...sign,
        });
      else out.push({ act, worth: 50 - i * 8, why: { ...why, text: `Perhaps ${l.name} will sign it.` }, slip: 'words:ask', ...sign });
    });
    return out;
  },

  spies(c, pl, { aim, knows }) {
    const act = next_spy(c, aim, knows('spies:odds') ? 50 : 25);
    if (!act) return [];
    const w = spy_words(c, act);
    return [{ act, worth: 50, why: { id: 'spies', text: w.why, ask: w.ask, bad: 25, key: `spy:${act.what}:${act.id}`, say: SPY[act.what] || w.say } }];
  },
};
// Which mission, against whom, and what may go wrong. The numbers are those of the page of the spies
export function spy_words(c, act) {
  const D = c.preview(act),
    A = c.spies.agents.find((a) => a.id === act.id) || c.spies.offer.find((o) => o.id === act.id),
    n = A?.name || 'a spy',
    M = MISSIONS[act.what],
    who = c.lords.has(act.to || A?.held || A?.at) ? c.who(act.to || A.held || A.at) : '';
  if (act.what === 'hire') return { ask: `Hire ${n} as a spy`, why: `Skill ${Math.round(A?.skill || 0)} of 10. Whoever gets caught later sits in a foreign prison.` };
  if (act.what === 'guard') return { ask: `Let ${n} hunt spies at home`, why: `${M.line} There is no risk.` };
  if (act.what === 'swap') return { ask: `Get ${n} back from ${who}`, why: `A swap: ${D.line || 'one prisoner for another.'}` };
  if (act.what === 'ransom') return { ask: `Buy ${n} back from ${who}`, why: `${n} was caught and sits in prison there.` };
  if (act.what === 'send')
    return { ask: `Send ${n} to spy on ${who}`, why: `${n} only watches there. The danger of being caught is ${D.risk} in 100 each day.` };
  return {
    ask: `${M.name}: ${n} against ${who}`,
    say: `${M.name}: ${n} against ${who}`,
    why: `${M.line} The chance is ${D.chance} in 100. The danger that ${n} is caught is ${D.caught} in 100, and then ${who} likes you ${-D.feel} less.`,
  };
}
const DEAL = { truce: 'a truce', trade: 'a trade pact', defend: 'help against attackers', ally: 'an alliance' },
  SPY = {
    hire: 'Hired a spy',
    send: 'Sent a spy abroad',
    guard: 'A spy watches at home',
    swap: 'Exchanged a captured spy',
    ransom: 'Bought a captured spy back',
  },
  MANY = { house: 'homes', bakery: 'bakeries', dairy: 'dairies', brewery: 'breweries', quarry: 'quarries', granary: 'granaries', smithy: 'smithies' },
  plural_of = (k) => MANY[k] || house(k) + (/s$/.test(house(k)) ? '' : 's');
const near = (c, pl) =>
  [...c.lords.values()].some(
    (l) => l.alive && l.at_war && c.places.get(l.id) && Math.hypot(c.places.get(l.id).p.x - pl.p.x, c.places.get(l.id).p.y - pl.p.y) < 110,
  );

// soldiers we can feed and pay; who does not know better raises them without counting the gold
function men(c, pl, job, n, bad, text) {
  // the kinds of today: nobody learns the bow any more when rifles are there, and an order for it is refused for ever
  const shot = now_kind(c, 'archer'),
    line = now_kind(c, 'spear'),
    first = (pl.garrison[shot] || 0) <= (pl.garrison[line] || 0) ? shot : line,
    lack = (k) => (c.full ? Object.entries(price_of(c, 'you', k)).find(([g, m]) => !(g in pl.store) && !need_key(c, g, m).ok) : null),
    kind = lack(first) ? (first === shot ? line : shot) : first, // no powder for the one: the other
    room = Math.min(n, Math.floor(c.room_left()), Math.floor(pl.people - (pl.kind === 'village' ? 28 : 20))),
    paid = Math.min(room, afford(c, room)),
    idea = (m, x) => ({
      act: { do: 'raise', place: pl.id, kind, n: m },
      worth: bad + 10,
      why: {
        id: job,
        text,
        bad,
        key: `raise:${pl.id}:${job}`,
        say: `Raised ${m} ${plural(kind)} in ${pl.name}`,
        benefit: `${n_many(m, 'more soldier')}`,
      },
      due: { what: 'paid', days: 2 },
      ...x,
    });
  if (room < 1) return [];
  const none = lack(kind);
  if (none) {
    // for neither: buy a load of what is missing, as much as is sold and a tenth of the chest pays
    const key = none[0],
      s = sellers(c, key)[0],
      m = s ? Math.min(s.n, Math.ceil(none[1] * 20), Math.floor((chest(c).gold * 0.1) / s.price)) : 0,
      name = name_of(key).toLowerCase();
    if (m < 1) {
      c.council.want = { key, t: Math.round(c.t) }; // the member who builds sees to it
      return [];
    }
    return [
      {
        act: { do: 'buy_key', key, n: m, from: s.id },
        worth: bad + 10,
        why: { id: job, text: `${text} There is no ${name} for more.`, bad, key: `buy:${key}`, say: `Bought ${m} ${name}`, benefit: `${m} ${name}` },
      },
    ];
  }
  return paid >= 1 ? [idea(paid, {})] : soldiers_pay(c).men < 80 ? [idea(Math.min(2, room), { slip: `${job}:pay` })] : [];
}
// the next piece of a wall round the city. Where you have begun one yourself, it stays yours
function ring(c, pl) {
  const W = ((c.council.walls ||= {})[pl.id] ||= { k: 0 });
  if (W.skip || W.t > c.t || c.council.hold?.['walls:' + pl.id]) return null;
  const r = ring_step(c, pl, W, (cmd) => c.preview({ do: 'build', place: pl.id, cmd }));
  if (!r) return null;
  if (r.wait) {
    W.t = Math.round(c.t + r.wait);
    return null;
  }
  return {
    act: { do: 'build', place: pl.id, cmd: r.cmd },
    worth: 38,
    why: {
      id: 'guard',
      text: `${pl.name} has no whole wall.`,
      bad: 30,
      key: `ring:${pl.id}`,
      say: `${r.text} in ${pl.name}`,
      ask: `${r.name} in ${pl.name}`,
    },
    done: () => r.done?.(),
  };
}
// a full store and nothing missing: make a workplace that is full of people greater
function greater(c, pl, s) {
  const S = pl.store;
  if (S.stone < 140 || S.gold < 150) return [];
  const j = (pl.jobs || []).filter((q) => q.max && q.n >= q.max && s.ids[q.id]?.length).slice(0, 3);
  for (const q of j)
    for (const id of s.ids[q.id].slice(0, 2)) {
      const act = { do: 'upgrade', place: pl.id, id };
      if (c.preview(act).ok)
        return [{ act, worth: 30, why: { id: 'build', text: `The ${house(q.id)} is full of people.`, bad: 15, key: `up:${pl.id}:${q.id}`, say: `A better ${house(q.id)} in ${pl.name}` } }]; // prettier-ignore
    }
  return [];
}

// ---------------------------------------------------------------- letters: the one whose row it is answers them. Those only you answer never come here (jobs.js)
// Only the best answer: if the store does not pay for it, he leaves the letter to you instead of giving a worse one.
function letters(c, job, { aim }) {
  const out = [];
  for (const q of c.asks || []) {
    if (!q.options?.length || !letter_for(c, q).includes(job)) continue;
    const who = q.lord ? c.who(q.lord) : '',
      L = q.options.map((o) => ({ o, n: good_of(c, q, o, aim) })).filter((x) => x.n !== null),
      best = L.reduce((a, b) => (a && a.n >= b.n ? a : b), null);
    if (!best) continue;
    const { o } = best;
    out.push({
      act: { do: 'answer', ask: q.id, pick: o.id },
      worth: 80,
      sure: 1,
      why: { id: 'letter', text: q.text, bad: 60, key: `letter:${q.id}:${o.id}`, say: `Answered${who ? ` ${who}` : ''}: ${o.text}` },
    });
  }
  return out;
}
// What an answer is worth in gold, by what it does. null = not an answer he may give
function good_of(c, q, o, aim) {
  const S = chest(c),
    h = seat(c),
    age = ERA.cost[c.age - 1];
  if (q.kind === 'deal') {
    const d = q.x || {},
      times = d.kind === 'goods' ? d.days || 1 : 1, // every day the same
      v = (side(c, d.give) - side(c, d.want)) * times,
      spare = Math.max(0, S.gold - reserve_of(c).gold),
      friend = ['truce', 'trade', 'defend', 'ally'].includes(d.kind), // letter_for has asked whether he may promise help
      yes = (d.want?.gold || 0) * times <= spare && (v > 0 || (friend && v >= -spare * 0.05));
    return o.id === 'yes' ? (yes ? 1 : -1) : 0;
  }
  if (q.kind === 'spy_held') {
    const caught = c.spies?.agents?.some((a) => a.of === 'you' && a.held === q.lord); // theirs for ours: the spy page can swap them
    return { keep: caught ? 3 : 0, sell: 2, free: 1 }[o.id] ?? null;
  }
  // the small ones of goals.js: o.gives is what comes of it, o.cost what it takes
  const g = o.gives || {},
    hungry = (h.food_days ?? 99) < 5 || (c.council.eye?.out > 0 && c.council.eye.out <= 6),
    price = (k, n) => (k === 'gold' ? n : n * (C.price[k]?.[0] || 1) * (k === 'food' && hungry ? 4 : 1)),
    all = (x) => Object.entries(x || {}).reduce((n, [k, v]) => n + price(k, v), 0),
    mood = (h.mood < 45 ? 4 : h.mood < 65 ? 2 : 0.7) * (aim === 'happy' ? 2 : 1) * age;
  return (
    all(g.gain) -
    all(o.cost) * (S.gold < reserve_of(c).gold ? 1.5 : 1) +
    ((g.mood || 0) + (g.joy || 0) - (g.grief || 0) * 0.7) * mood +
    (g.people || 0) * (g.people > 0 && hungry ? -4 : 5) * age +
    Object.values(g.men || {}).reduce((n, m) => n + m, 0) * (split(c).guards.get(h.id)?.want > count(h.garrison) ? 14 : 6) * age
  );
}
const side = (c, s) =>
  (s?.gold || 0) +
  Object.entries(s?.goods || {}).reduce((n, [k, v]) => n + v * (C.price[k] ? sell_price(c, k) : 2 * ERA.cost[c.age - 1]), 0) +
  (s?.men || 0) * 15;
council_is({ second: council_second });
