// The rows of problems.js that only the full game knows: homes, hands, power, key goods, treats, old buildings, calm, and what other packages bring.
// Each names its first cause and one fix that is enough (cure() in advice.js). Looks only. FULL.md 4.5, world.md 11.
//   full_problems(c, was, out, put)   out = the rows found so far: what they say already is not said twice
import { n_many } from './leaf.js';
import { Defs } from './defs.js';
import { stands, count, PLANTS } from './city.js';
import { sums, with_one, fits } from './explain.js';
import { jobs_in } from './research.js';
import { ERA } from './eras.js';
import { KEYS, MAKERS } from './goods_table.js';
import { comforts_of, dry, sellers, deposits_of, name_of, missed, price_key } from './goods.js';
import { AGE, opened, needs_text } from './ages.js';
import { net_view } from './net.js';
import { old_buildings, house_wait, house_limit, era_of } from './growth.js';
import { calm_step, CALM } from './power/realms.js';
import { reach } from './hold.js';
import { sea_open } from './fleet.js';
import { ground } from './steward.js';
import { house, some, both, lived } from './work.js';
import { plant_power } from './worldsum.js';
import { seat } from './seat.js';
import { new_cost } from './worth.js';
import { now_kind, price_of } from './units.js';
import { cure, tried, on_trial } from './advice.js';

const C = Defs.CITY,
  H = Defs.HOUSE,
  r0 = Math.round,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  an = (w) => (/[^s]s$/.test(w) && !/(works|barracks)$/.test(w) ? '' : /^[aeiou]/.test(w) ? 'an ' : 'a ') + w,
  unsafe = (c, pl) => !!pl.siege || c.danger_near(pl);
const pays = (c, pl, kind) => Object.entries(new_cost(c, kind)).every(([k, v]) => pl.store[k] >= v);
// May this stand here now, and is there ground for it? The order itself is made by fix_cmd.
const can = (c, pl, kind) =>
  opened(c, kind) && !unsafe(c, pl) && !tried(c, kind, pl.id) && fits(c, pl, kind) && pays(c, pl, kind) && !!ground(c, pl, kind);
const build = (kind, pl) => ({ build: { kind, place: pl.id }, show: { build: kind } });

// One of these was built within the last day: first it has to show what it brings, then there is talk of a second one
const is_new = (c, L, kinds) => {
  for (const pl of L) for (const k of kinds) if (on_trial(c, k, pl.id)) return { text: `The new ${house(k)} in ${pl.name} is a day old at most. Wait until it shows what it brings.`, n: 0, show: { place: pl.id } };
  return null;
};
// What stands in the way of a building, as a fix: a store that can never hold its price comes first.
function instead(c, pl, kind) {
  const P = new_cost(c, kind),
    small = Object.keys(P).find((k) => k !== 'gold' && P[k] > pl.cap.goods);
  if (small && can(c, pl, 'storehouse'))
    return {
      text: `First build a storehouse in ${pl.name}: ${an(house(kind))} takes ${P[small]} ${small}, and your storehouse holds ${r0(pl.cap.goods)}.`,
      n: 0,
      ...build('storehouse', pl),
    };
  if (unsafe(c, pl) && !pl.siege)
    return { text: `Drive off the enemies near ${pl.name}, then build ${an(house(kind))}.`, n: 0, show: { place: pl.id } };
  const L = short_of(c, pl, kind);
  return { text: `Build ${an(house(kind))} in ${pl.name}${L.length ? ` as soon as you have ${both(L)}` : ''}.`, n: 0, show: { build: kind } };
}

// ---------------------------------------------------------------- homes and hands
function homes(c, pl, was, out, put) {
  if (unsafe(c, pl) || pl.kind === 'village') return;
  const s = stands(c, pl),
    a = sums(c, pl, s),
    empty = a.jobs.reduce((n, j) => n + Math.max(0, Math.min(j.max, pl.want?.[j.id] ?? j.max) - j.n), 0),
    all = a.jobs.reduce((n, j) => n + j.max, 0),
    on = was.has('no_rooms:' + pl.id) || was.has('no_hands:' + pl.id);
  if (empty < Math.max(3, all * 0.12) * (on ? 0.7 : 1) || a.idle > 2) return;
  const full = pl.people >= pl.room - (on ? 3 : 1),
    food = out.find((p) => p.topic === 'food' && (!p.place || p.place === pl.id)),
    mood = out.some((p) => p.id === 'mood:' + pl.id),
    cause = [`${empty} of ${n_many(all, 'job')} in ${pl.name} stand empty. ${r0(pl.people)} people live there, and there are homes for ${r0(pl.room)}.`],
    bad = clamp(r0((24 + (empty / all) * 50) / 5) * 5, 25, 55);
  if (full) {
    const fixes = [],
      room = sums(c, pl, with_one(s, 'house')).room - a.room,
      most = house_limit(c, pl, { do: 'house', kind: 'house' });
    if (!most && can(c, pl, 'house')) fixes.push({ text: `Build a house in ${pl.name}: room for ${r0(room)} more.`, n: 0, ...build('house', pl) });
    else if (most) fixes.push({ text: house_wait(c, pl) || most, n: 0, show: { place: pl.id } });
    else
      fixes.push({
        text: `Build a house in ${pl.name} as soon as you have ${both(short_of(c, pl, 'house')) || 'free ground'}.`,
        n: 0,
        show: { build: 'house' },
      });
    cause.push('Nobody can move in while every home is taken.');
    const p = {
      id: 'no_rooms:' + pl.id,
      topic: 'build',
      place: pl.id,
      bad,
      title: `No free homes in ${pl.name}`,
      short: 'No free homes',
      cause,
      when: 'Work is left undone every day.',
      fixes,
    };
    if (food) {
      // the first cause of the hunger is this one: the food row says so
      food.cause.push(`Food jobs stay empty because ${pl.name} has no home for more people.`);
      food.root = p.id;
    }
    return put(p);
  }
  if (food || mood || pl.mood > 45) return; // they come by themselves, or another row says why not
  const f = cure(cheer(c, pl, s, a), 46 - a.mood, 'gain', 'mood');
  put({
    id: 'no_hands:' + pl.id,
    topic: 'jobs',
    place: pl.id,
    bad: Math.min(bad, 45),
    title: `Not enough people to work in ${pl.name}`,
    short: 'Too few hands',
    cause: [...cause, `The mood is ${r0(pl.mood)}. New people come when it is above 40, and more of them the higher it is.`],
    when: 'Work is left undone every day.',
    fixes: [f || { text: 'See every reason for the mood.', n: 0, show: { why: 'mood', place: pl.id } }],
  });
}
const short_of = (c, pl, kind) =>
  Object.entries(new_cost(c, kind))
    .filter(([k, v]) => pl.store[k] < v)
    .map(([k, v]) => `${Math.ceil(v)} ${k}`);
// What lifts the mood of a place, each with its number. Used by problems.js too.
export function cheer(c, pl, s = stands(c, pl), a = sums(c, pl, s)) {
  const out = [],
    way = (more, text, cmd, show, rank) => {
      const g = r0(sums(c, pl, s, more).mood - a.mood);
      if (g > 0) out.push({ text: `${text}: mood +${g}.`, n: 0, gain: g, cmd, show, rank });
    };
  if ((pl.rations ?? 1) === 0) way({ rations: 1 }, `Normal meals in ${pl.name}`, { do: 'rations', place: pl.id, level: 1 }, { why: 'food' }, 0);
  for (const k of ['tavern', 'chapel', 'well'])
    if (!unsafe(c, pl) && !s.n[k] && fits(c, pl, k) && !tried(c, k, pl.id)) {
      const g = r0(sums(c, pl, with_one(s, k)).mood - a.mood);
      if (g > 0)
        out.push({ text: `Build ${an(house(k))} in ${pl.name}: mood up to +${g}.`, n: 0, gain: g, ...build(k, pl), rank: pays(c, pl, k) ? 1 : 6 });
    }
  // each step down, so that one order can be enough
  for (let t = pl.tax - 1; t >= 0; t--)
    way({ tax: t }, `${C.tax[t].name} tax in ${pl.name}`, { do: 'tax', place: pl.id, level: t }, { place: pl.id }, 2 + (pl.tax - t) / 10);
  return out;
}

// ---------------------------------------------------------------- power
function power(c, was, put) {
  const P = lived(c).filter((q) => q.power && q.power.need > 0),
    dark = P.filter((q) => q.power.part < (was.has('no_power') ? 0.99 : 0.96)).sort((a, b) => a.power.part - b.power.part || (a.id < b.id ? -1 : 1));
  if (!dark.length) return;
  const pl = dark[0],
    W = pl.power,
    lack = W.need - W.make,
    at = W.all ? P : [pl],
    fixes = [],
    cause = [`Machines${W.all ? '' : ` in ${pl.name}`} want ${r0(W.need)} power, and you make ${r0(W.make)}. They run at ${r0(W.part * 100)}%.`];
  for (const q of at) {
    const n = stands(c, q).n;
    for (const k of PLANTS) {
      if (!n[k]) continue;
      const fuel = Object.keys(MAKERS[k]?.in || {}).find((g) => dry(c, g)),
        j = q.jobs.find((x) => x.id === k);
      if (fuel) {
        cause.push(`The ${house(k)} in ${q.name} runs at half: there is not enough ${low(name_of(fuel))}.`);
        const f = key_fixes(c, fuel)[0],
          g = plant_power(k) * n[k] * 0.5;
        if (f) fixes.push({ ...f, power: g, rank: 0 });
      }
      if (j && j.n < j.max) {
        const g = (plant_power(k) * n[k] * (j.max - j.n)) / j.max;
        cause.push(`The ${house(k)} in ${q.name} has ${j.n} of ${n_many(j.max, 'person', 'people')}.`);
        fixes.push({
          text: `Send ${n_many(j.max - j.n, 'person', 'people')} to the ${house(k)} in ${q.name}: +${r0(g)} power.`,
          n: 0,
          power: g,
          cmd: { do: 'jobs', place: q.id, trade: k, n: j.max - j.n },
          show: { work: q.id },
          rank: 0,
        });
      }
    }
  }
  const open = PLANTS.filter((k) => opened(c, k));
  for (const k of open)
    for (const q of at) {
      if (!can(c, q, k)) continue;
      const fuel = Object.keys(MAKERS[k]?.in || {}).find((g) => !(c.vault.keys[g] > 3) && !(c.vault.sum?.keys?.[g]?.got > 0)),
        g = plant_power(k) * (fuel ? 0.5 : 1);
      fixes.push({ text: `Build ${an(house(k))} in ${q.name}: +${r0(g)} power.`, n: 0, power: g, ...build(k, q), rank: fuel ? 3 : 1 });
      break;
    }
  if (!fixes.length) {
    const k = open.find((x) => stands(c, pl).n[x] === undefined) || open[0];
    fixes.push(is_new(c, at, open) || (k ? instead(c, pl, k) : { text: needs_text(c, 'coalplant'), n: 0, show: { place: pl.id } }));
  }
  const best = cure(fixes, lack, 'power', 'power') || fixes[0];
  put({
    id: 'no_power',
    topic: 'build',
    place: W.all ? '' : pl.id,
    bad: clamp(r0((30 + (1 - W.part) * 70) / 5) * 5, 30, 60),
    title: W.all ? 'Not enough power for your machines' : `Not enough power in ${pl.name}`,
    short: 'Not enough power',
    cause: cause.slice(0, 4),
    when: 'Modern work is slower every day.',
    fixes: [best, ...fixes.filter((x) => x !== best)],
  });
}

// ---------------------------------------------------------------- key goods
// What brings more of a key good, the best first; the number is loads a day
export function key_fixes(c, key) {
  const out_of = (id) => {
    let o = MAKERS[id]?.out;
    for (const a in MAKERS[id]?.later || {}) if (c.age >= +a) o = MAKERS[id].later[a];
    return o?.[key] || 0;
  };
  const S = c.vault.sum?.keys?.[key] || { got: 0, use: 0 },
    lack = Math.max(0.1, S.use - S.got),
    name = low(name_of(key)),
    L = [];
  for (const x of deposits_of(c)) {
    if (x.key !== key) continue;
    const pl = x.place;
    if (!pl || pl.owner !== 'you' || pl.works > 0) continue;
    const cmd = { do: 'dig_works', place: pl.id },
      r = c.preview(cmd);
    if (!r.ok) continue;
    const day = (r.detail?.rows || []).find((y) => y.text === name_of(key))?.n || 1;
    L.push({ text: `Dig for ${name} in ${pl.name}: +${r0(day)} a day from tomorrow.`, n: 0, load: day, cmd, show: { place: pl.id }, rank: 0 });
  }
  const poor = KEYS[key]?.poor;
  if (poor && H[poor])
    for (const pl of lived(c)) {
      if (!can(c, pl, poor) || (pl.idle || 0) < jobs_in(c, poor)) continue;
      const day = out_of(poor) * (poor === 'refinery' && dry(c, 'oil') ? 0 : 1);
      if (day > 0)
        L.push({ text: `Build ${an(house(poor))} in ${pl.name}: +${r0(day)} ${name} a day.`, n: 0, load: day, ...build(poor, pl), rank: 1 });
      break;
    }
  // works that make it out of other things, or bring it down from the sky: chip works, steelworks, the sky dock
  for (const id in MAKERS) {
    const day = out_of(id);
    if (!day || id === poor || !H[id] || !opened(c, id)) continue;
    // one more would stand still like the others: what it is made of comes first
    const M = MAKERS[id],
      fuel = !M.bare && Object.keys(M.in || {}).find((g) => KEYS[g] && (c.vault.keys[g] || 0) < M.in[g] && !(c.vault.sum?.keys?.[g]?.got > (c.vault.sum?.keys?.[g]?.use || 0) + M.in[g]));
    if (fuel) {
      for (const f of key_fixes(c, fuel).slice(0, 2))
        L.push({ ...f, text: `${name_of(key)} is made of ${low(name_of(fuel))}, and that is short. ${f.text}`, load: ((f.load || 0) * day) / M.in[fuel], rank: 1 });
      continue;
    }
    const pl = lived(c).find((q) => q.kind !== 'village' && can(c, q, id) && (q.idle || 0) >= jobs_in(c, id));
    if (pl) {
      L.push({ text: `Build ${an(house(id))} in ${pl.name}: +${r0(day)} ${name} a day.`, n: 0, load: day, ...build(id, pl), rank: 1 });
      continue;
    }
    // there is ground for it, only plain goods are missing: those are for sale
    const P = new_cost(c, id),
      q = lived(c).find((x) => x.kind !== 'village' && !unsafe(c, x) && !tried(c, id, x.id) && fits(c, x, id) && !!ground(c, x, id)),
      g = q && ['iron', 'stone', 'wood'].find((k) => P[k] > q.store[k]),
      f = g && buy_plain(c, g, P[g] - q.store[g], `for ${an(house(id))}`);
    if (f) L.push({ ...f, text: `${f.text} It brings ${r0(day)} ${name} a day.`, load: day, rank: 1 });
  }
  const s = sellers(c, key)[0];
  if (s) {
    const gold = seat(c)?.store.gold || 0,
      n = Math.min(s.n, Math.ceil(lack * 6), Math.floor((gold * 0.6) / price_key(c, key, 'you', s.king)));
    if (n >= 1) {
      const cmd = { do: 'buy_key', key, n, from: s.id };
      if (c.preview(cmd).ok)
        L.push({
          text: `Buy ${n} ${name} from ${s.name} for ${Math.ceil(s.price * n)} gold: enough for ${n_many(r0(n / lack), 'day')}.`,
          n: 0,
          load: 0,
          days: n / lack,
          cmd,
          show: { market: 1 },
          rank: 2,
        });
    }
  }
  if (!L.length) {
    const wait = is_new(c, lived(c), [...(poor ? [poor] : []), ...Object.keys(MAKERS).filter((id) => out_of(id))]);
    if (wait) L.push({ ...wait, load: 0, rank: 9 });
  }
  // one that is enough comes first, then a load of bought goods that lasts, then a part
  return L.sort((a, b) => (b.load >= lack) - (a.load >= lack) || (b.days >= 3) - (a.days >= 3) || a.rank - b.rank || b.load - a.load);
}
// Iron, stone or wood from the market, if the gold is there
function buy_plain(c, good, n, why) {
  const pl = seat(c),
    k = Math.ceil(n / 10) * 10,
    cmd = pl && { do: 'trade', place: pl.id, good, n: k },
    r = cmd && c.preview(cmd);
  return r?.ok ? { text: `Buy ${k} ${good} ${why} for ${Math.ceil(r.cost.gold)} gold.`, n: 0, cmd, show: { market: 1 } } : null;
}
// The great project stands still for want of something: what it is, and what brings it
function project(c, out, put) {
  const P = c.projects?.you,
    A = AGE[c.age - 1]?.project,
    word = !P?.done && /^They wait for (.+)$/.exec(P?.wait || '')?.[1];
  const x = P && !P.done && !P.lost && A?.id === P.id && /^It needs another city/.test(P.wait || '') && net_view(c)?.next;
  if (x)
    return void put({
      id: 'project_waits',
      topic: 'build',
      place: x.id,
      bad: 60,
      title: `${A.name} waits for another city`,
      short: 'No city for the great work',
      cause: [P.wait, ...(x.more ? [`${x.name}: ${x.more}`] : [])],
      when: 'The work stands still, and with it the way to the next age.',
      fixes: [
        /hightech$/.test(x.go)
          ? { text: `Build a science park in ${x.name}.`, n: 0, build: { kind: 'hightech', place: x.id }, show: { build: 'hightech' } }
          : x.paint
            ? { text: `${x.name}: ${/\. (.*?):/.exec(x.text)[1]}.`, n: 0, show: { go: x.go } }
            : { text: x.more || `${x.name} ${x.text}.`, n: 0, show: { place: x.id } },
      ],
    });
  if (!word || A?.id !== P.id) return;
  const good = Object.keys(A.whole).find((k) => k !== 'gold' && (KEYS[k] ? low(name_of(k)) : k) === word);
  if (!good || out.some((p) => p.id === 'key_short:' + good)) return;
  const n = Math.ceil(A.whole[good] / 20),
    f = KEYS[good] ? key_fixes(c, good) : [buy_plain(c, good, n, 'at the market')].filter(Boolean),
    works = Object.keys(MAKERS).find((k) => MAKERS[k].out?.[good] && H[k]);
  put({
    id: 'project_waits',
    topic: 'build',
    place: '',
    bad: 40,
    title: `${A.name} waits for ${word}`,
    short: `No ${word} for the great work`,
    cause: [`One step of it takes ${r0(A.whole[good] / (A.steps?.length || 5))} ${word}, and your storehouse is nearly empty.`],
    when: 'The work stands still.',
    fixes: f.length
      ? f
      : [
          {
            text: !KEYS[good]
              ? `Sell what you have too much of, then buy ${word} at the market.`
              : works && !opened(c, works)
                ? needs_text(c, works)
                : `Find ${word}: take a place that has it, or trade with a king who does.`,
            n: 0,
            show: { market: 1 },
          },
        ],
  });
}
function keys(c, was, out, put) {
  const S = { ...c.vault.sum?.keys },
    men = {}; // what the soldiers of today are paid in: without it nobody can be raised, though nothing "uses" it yet
  for (const old of ['spear', 'archer']) {
    const P = price_of(c, 'you', now_kind(c, old));
    for (const k in P) if (KEYS[k]) men[k] = Math.max(men[k] || 0, P[k]);
  }
  for (const k in men) {
    const got = S[k]?.got || 0;
    if (got < men[k] * 4 && (c.vault.keys[k] || 0) < men[k] * 8) S[k] = { got, use: Math.max(S[k]?.use || 0, men[k] * 4) };
    else delete men[k];
  }
  let n = 0;
  for (const key of Object.keys(S).sort((a, b) => S[b].use - S[b].got - (S[a].use - S[a].got) || (a < b ? -1 : 1))) {
    const x = S[key],
      lack = x.use - x.got,
      have = c.vault.keys[key] || 0;
    if (lack <= 0.05 || have > lack * (was.has('key_short:' + key) ? 2.5 : 2) || n >= 2) continue;
    if (KEYS[key] === undefined) continue;
    n++;
    const name = low(name_of(key)),
      users = Object.keys(MAKERS).filter((k) => MAKERS[k].in?.[key] && lived(c).some((q) => stands(c, q).n[k])),
      from = sellers(c, key).slice(0, 2),
      maker = Object.keys(MAKERS).find((k) => MAKERS[k].out?.[key] && H[k] && !opened(c, k)),
      fixes = key_fixes(c, key);
    put({
      id: 'key_short:' + key,
      topic: 'goods',
      place: '',
      bad: clamp(r0((32 + Math.min(1, lack / x.use) * 25) / 5) * 5, 30, 55),
      title: have > 0.5 ? `${name_of(key)} runs out` : `No ${name} left`,
      short: `${name_of(key)} is short`,
      cause: [
        ...(men[key] ? [`Each new soldier of today takes ${tenth(men[key])} ${name}. Without it you can raise nobody.`] : []),
        `You ${men[key] ? 'need about' : 'use'} ${tenth(x.use)} ${name} a day and get ${tenth(x.got)}. ${Math.floor(have)} ${Math.floor(have) === 1 ? 'load is' : 'loads are'} in store.`,
        ...(users.length
          ? [
              `It goes to ${users.length === 1 ? 'your ' : ''}${both(users.map((k) => low(MAKERS[k].name)))}. Without it they work at half, or stand still.`,
            ]
          : []),
        ...(fixes[0]?.load > 0 && fixes[0].load < lack * 0.98 ? [`One step is not enough: ${tenth(lack)} a day is missing.`] : []),
        from.length ? `${both(from.map((s) => s.name))} ${from.length === 1 ? 'sells' : 'sell'} it.` : 'Nobody sells it to you now.',
      ],
      when: have > 0.5 ? `It is gone in ${have / lack < 1 ? 'less than a day' : `about ${n_many(r0(have / lack), 'day')}`}.` : 'It hurts now.',
      fixes: fixes.length
        ? fixes
        : [
            {
              text:
                KEYS[key].poor && !opened(c, KEYS[key].poor)
                  ? needs_text(c, KEYS[key].poor)
                  : maker
                    ? `${an(house(maker)).replace(/^a/, 'A')} makes it. ${needs_text(c, maker)}`
                  : `Find ${name}: take a place that has it, or trade with a king who does.`,
              n: 0,
              show: { market: 1 },
            },
          ],
    });
  }
}
const tenth = (v) => Math.round(v * 10) / 10;

// ---------------------------------------------------------------- the table and the shops
function table(c, was, put) {
  const P = lived(c).filter((q) => q.kind !== 'village' && !unsafe(c, q)),
    L = comforts_of(c),
    miss = missed(c);
  if (!P.length || !c.vault.sum?.goods) return;
  const made = miss && L.find((x) => x.id === miss);
  if (miss && !(made?.cover > 0.5)) {
    // the comfort of this age: first it has to be invented, then made
    const need = needs_text(c, miss),
      name = low(name_of(miss));
    put({
      id: 'dull_table:' + miss,
      topic: 'mood',
      place: '',
      bad: 26,
      title: `People ask for ${name}`,
      short: `No ${name}`,
      cause: [need ? `Nobody here knows how to make ${name} yet.` : `You know how to make ${name}, but too little of it reaches the shops.`],
      when: 'The mood is lower until they have it.',
      fixes: [
        need
          ? { text: need, n: 0, show: { place: P[0].id } }
          : { text: `Paint a factory district: it makes ${name}.`, n: 0, show: { place: P[0].id } },
      ],
    });
    return;
  }
  for (const [what, kind, title, words] of [
    ['food', 'garden', 'The table is dull', 'special food'],
    ['good', 'workshop', 'Nothing nice in the shops', 'fine goods'],
  ]) {
    const seen = L.filter((x) => x.kind === what && x.cover > 0.25);
    if (seen.length || !opened(c, kind)) continue;
    const big = P.filter((q) => q.people >= 60 && q.mood < (was.has('dull_table:' + what) ? 72 : 66) && !stands(c, q).n[kind]).sort(
      (a, b) => b.people - a.people || (a.id < b.id ? -1 : 1),
    )[0];
    if (!big || tried(c, kind, big.id)) continue;
    const jobs = jobs_in(c, kind);
    put({
      id: 'dull_table:' + what,
      topic: 'mood',
      place: big.id,
      bad: 22,
      title,
      short: title,
      cause: [`Your people have no ${words}. A big city wants more than bread.`],
      when: 'The mood stays lower than it could be.',
      fixes: [
        can(c, big, kind) && (big.idle || 0) >= jobs
          ? {
              text: `Build ${an(house(kind))} in ${big.name}: work for ${jobs}, and ${what === 'food' ? 'a treat on every table' : 'something to buy for everybody'}.`,
              n: 0,
              ...build(kind, big),
            }
          : {
              text: `Build ${an(house(kind))} in ${big.name} as soon as ${short_of(c, big, kind).length ? `you have ${both(short_of(c, big, kind))}` : `${n_many(jobs, 'person is', 'people are')} free`}.`,
              n: 0,
              show: { build: kind },
            },
      ],
    });
    return;
  }
}

// ---------------------------------------------------------------- old buildings
function old(c, was, put) {
  if (!era_of(c, 'you')) return;
  const L = lived(c)
      .filter((q) => !unsafe(c, q) && !(q.modern?.length > 0))
      .map((pl) => ({ pl, o: old_buildings(c, pl), all: Object.values(stands(c, pl).n).reduce((a, n) => a + n, 0) }))
      .filter((x) => x.o.n >= Math.max(2, x.all * (was.has('old_buildings') ? 0.1 : 0.15)))
      .sort((a, b) => b.o.n - a.o.n || (a.pl.id < b.pl.id ? -1 : 1)),
    x = L[0];
  if (!x) return;
  const { pl, o } = x,
    fixes = [];
  // the whole place in one order; if that is too dear, the kind of which most are old and that you can pay
  for (const k of ['all', ...Object.keys(o.kinds).sort((a, b) => o.kinds[b] - o.kinds[a] || (a < b ? -1 : 1))]) {
    const cmd = { do: 'modernize', place: pl.id, kind: k },
      r = c.preview(cmd);
    if (!r.ok) continue;
    const n = k === 'all' ? o.n : o.kinds[k];
    fixes.push({
      text: `Make ${k === 'all' ? `all ${n} old buildings` : `the ${n} old ${H[k] ? both([H[k].name.toLowerCase()]) : k}${n === 1 ? '' : ' buildings'}`} in ${pl.name} new${r.cost?.gold ? `: ${r0(r.cost.gold)} gold` : ''}.`,
      n: 0,
      cmd,
      show: { place: pl.id },
    });
    if (k === 'all' || fixes.length > 1) break;
  }
  const r = fixes.length ? null : c.preview({ do: 'modernize', place: pl.id, kind: 'all' }),
    wait = house_wait(c, pl);
  put({
    id: 'old_buildings',
    topic: 'build',
    place: pl.id,
    bad: 24,
    title: `Old buildings in ${pl.name}`,
    short: 'Old buildings',
    cause: [
      `${some(o.n, 'building')} there ${o.n === 1 ? 'is' : 'are'} from an older age and ${o.n === 1 ? 'does' : 'do'} less than a new one: a new one works ${tenth(ERA.rate[era_of(c, 'you')])} times as fast as the first.`,
      ...(wait ? [wait] : []),
      ...(L.length > 1 ? [`${some(L.length - 1, 'more place has', 'more places have')} old buildings too.`] : []),
    ],
    when: 'Nothing breaks. You only fall behind.',
    fixes: fixes.length ? fixes : [{ text: r.why || 'See the place.', n: 0, show: { place: pl.id } }],
  });
}

// ---------------------------------------------------------------- calm
function calm(c, pl, was, out, put) {
  if (pl.siege || pl.eve) return; // the day before a rising has its own row
  const on = was.has('calm_low:' + pl.id);
  if (!(pl.calm < (on ? 45 : 40))) return;
  const now = calm_step(c, pl, 0),
    under = pl.calm < CALM.sign,
    // it is over when it gets better fast enough: out of the red within a day, or at all
    want = under ? Math.max(4, CALM.sign - pl.calm + 1) : 3;
  if (now.n >= want) return;
  const fixes = [],
    folk = pl.people,
    men = count(pl.garrison),
    miss = Math.ceil(folk / 12) - men;
  if (pl.rule === 'hard')
    for (const how of ['local', 'buy']) {
      const cmd = { do: 'rule', place: pl.id, how };
      if (c.preview(cmd).ok) {
        const g = calm_step(c, { ...pl, rule: how }, 0).n - now.n;
        fixes.push({
          text: `${how === 'local' ? 'Let their own headman rule' : 'Win them with gifts'} in ${pl.name}: +${tenth(g)} calm a day.`,
          n: 0,
          calm: g,
          cmd,
          show: { place: pl.id },
          rank: how === 'buy' ? 1 : 2,
        });
        break;
      }
    }
  if (miss > 0)
    for (const kind of ['spear', 'pike', ...Object.keys(C.raise).filter((k) => k !== 'mason' && k !== 'crew' && k !== 'scout')]) {
      const cmd = { do: 'raise', place: pl.id, kind, n: miss };
      if (!c.preview(cmd).ok) continue;
      fixes.push({ text: `Raise ${some(miss, 'guard')} in ${pl.name}: +3 calm a day.`, n: 0, calm: 3, cmd, show: { place: pl.id }, rank: 1 });
      break;
    }
  if (pl.mood < 55) {
    const f = cure(cheer(c, pl), 56 - sums(c, pl).mood, 'gain', 'mood');
    if (f?.cures) fixes.push({ ...f, text: f.text.replace(/\.$/, ', and +3 calm a day.'), calm: 3, rank: 0 });
  }
  const best = cure(fixes, want - now.n, 'calm', 'calm a day'),
    down = now.rows.filter((r) => r.n < 0).slice(0, 3);
  put({
    id: 'calm_low:' + pl.id,
    topic: 'mood',
    place: pl.id,
    bad: under ? 80 : pl.calm < 28 ? 62 : 45,
    title: under ? `${pl.name} is close to revolt` : `${pl.name} is not calm`,
    short: under ? `${pl.name} may revolt` : `${pl.name} is not calm`,
    cause: [
      `Its calm is ${r0(pl.calm)} of 100 and ${now.n >= 0 ? `grows by only ${tenth(now.n)}` : `falls by ${tenth(-now.n)}`} a day.`,
      ...down.map((r) => `${r.text}: ${tenth(r.n)} a day.`),
      ...(miss > 0
        ? [`${some(men, 'soldier')} of yours ${men === 1 ? 'stands' : 'stand'} there. ${Math.ceil(folk / 12)} would keep the streets quiet.`]
        : []),
      ...(best && !best.cures ? ['Even that is not enough at once.'] : []),
    ],
    when: under ? 'After a day like this they rise.' : 'Until it is calm it works less and pays less.',
    fixes: best ? [best, ...fixes.filter((x) => x !== best)] : [{ text: 'See every reason.', n: 0, show: { place: pl.id } }],
  });
}

// ---------------------------------------------------------------- what other packages bring; silent until they are there
function others(c, was, put) {
  const P = lived(c),
    R = reach(c, 'you') || {},
    far = (R.beyond || []).map((x) => (typeof x === 'string' ? c.places.get(x) : x)).filter(Boolean);
  if (far.length) {
    const q = P.filter((x) => x.kind !== 'village').find((x) => can(c, x, 'court'));
    put({
      id: 'out_of_reach',
      topic: 'mood',
      place: far[0].id,
      bad: 40,
      title: `Your word does not reach ${far.length === 1 ? far[0].name : `${n_many(far.length, 'place')}`}`,
      short: 'Too far to rule',
      cause: [R.text || `You rule ${R.of} places, and only ${R.n} of them well.`],
      when: 'They get less calm every day.',
      fixes: [
        q
          ? { text: `Build a court house in ${q.name}: it reaches 4 more places.`, n: 0, ...build('court', q) }
          : { text: opened(c, 'court') ? 'Build a courthouse in one of your castles.' : needs_text(c, 'court'), n: 0, show: { build: 'court' } },
      ],
    });
  }
  for (const pl of P) {
    if (!pl.eve) continue;
    const talk = (offer, text) => {
      const cmd = { do: 'talk_camp', place: pl.id, offer };
      return c.preview(cmd).ok ? [{ text, n: 0, cmd, show: { place: pl.id } }] : [];
    };
    put({
      id: 'rising:' + pl.id,
      topic: 'soldiers',
      place: pl.id,
      bad: 88,
      title: `${pl.name} is about to rise`,
      short: `${pl.name} rises tomorrow`,
      cause: [
        `${pl.eve.name} calls the people to arms: about ${some(pl.eve.men, 'man', 'men')}. ${some(count(pl.garrison), 'soldier')} of yours ${count(pl.garrison) === 1 ? 'is' : 'are'} there.`,
      ],
      when: 'They rise a day after the bells.',
      fixes: [
        ...talk('gold', 'Pay them to go home.'),
        ...talk('ways', 'Give them their own ways again.'),
        ...talk('free', `Let ${pl.name} go.`),
        { text: 'Send more guards, so that nobody dares.', n: 0, show: { place: pl.id } },
      ],
    });
  }
  for (const k of c.camps || []) {
    if (k.owner !== 'you') continue;
    const pl = P.find((q) => Math.hypot(q.p.x - k.x, q.p.y - k.y) < 60);
    if (!pl) continue;
    const cmd = { do: 'talk_camp', id: k.id, offer: 'gold' },
      ok = c.preview(cmd).ok;
    put({
      id: 'camp_near:' + k.id,
      topic: 'soldiers',
      place: pl.id,
      bad: 42,
      title: `Rebels camp near ${pl.name}`,
      short: 'A rebel camp',
      cause: [`${some(k.men, 'man', 'men')} from ${pl.name} and around ${k.name ? `follow ${k.name}` : 'live in the woods'}.`],
      when: 'They rob carts, and more join them every day.',
      fixes: [
        ok
          ? { text: `Offer them gold to go home.`, n: 0, cmd, show: { place: pl.id } }
          : { text: 'Send soldiers to drive them out.', n: 0, show: { at: { x: k.x, y: k.y } } },
      ],
    });
    break;
  }
  for (const pl of P)
    if ((stands(c, pl).n.quay || stands(c, pl).n.port) && !sea_open(c, pl)) {
      put({
        id: 'harbour_shut:' + pl.id,
        topic: 'goods',
        place: pl.id,
        bad: 48,
        title: `The harbor of ${pl.name} is shut`,
        short: 'A harbor is closed',
        cause: ['Enemy ships lie in front of it. No trade and no food comes by sea.'],
        when: 'It costs you gold every day.',
        fixes: [{ text: 'Send your ships to break the ring, or make peace.', n: 0, show: { place: pl.id } }],
      });
      break;
    }
  if (c.age_of('you') >= 5 && opened(c, 'shelter')) {
    const pl = P.filter((q) => q.kind !== 'village' && q.people >= 100 && !stands(c, q).n.shelter).sort(
      (a, b) => b.people - a.people || (a.id < b.id ? -1 : 1),
    )[0];
    const fear = [...c.lords.values()].some((l) => l.alive !== false && c.hostile(l.id, 'you') && opened(c, 'nuke', l.id));
    if (pl && fear)
      put({
        id: 'no_shelter',
        topic: 'build',
        place: pl.id,
        bad: 38,
        title: `No shelter in ${pl.name}`,
        short: 'No shelter',
        cause: [`${r0(pl.people)} people live there, and an enemy can build the bomb.`],
        when: 'It hurts only once, and then very much.',
        fixes: [
          can(c, pl, 'shelter')
            ? { text: `Build a shelter in ${pl.name}.`, n: 0, ...build('shelter', pl) }
            : { text: 'Build a shelter as soon as you can pay for it.', n: 0, show: { build: 'shelter' } },
        ],
      });
  }
}

export function full_problems(c, was, out, put) {
  if (!c.full || !c.vault) return;
  for (const pl of lived(c)) {
    calm(c, pl, was, out, put);
    homes(c, pl, was, out, put);
  }
  power(c, was, put);
  keys(c, was, out, put);
  project(c, out, put);
  table(c, was, put);
  old(c, was, put);
  others(c, was, put);
}
