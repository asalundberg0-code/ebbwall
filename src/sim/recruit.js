// Raising the soldiers of later ages and the special ones, and teaching old soldiers a new trade (docs/full/war.md 3.3, 3.4, 3.5).
//   raise_later(c, cmd, by, pl)   the part of the order `raise` for every kind that is not one of the old ones; null = an old kind, campaign.js goes on
//   may_learn(c, pl, kind)        '' = this place can raise him, else what is missing
//   order {do:'refit', place | army, kind: 'all'}: everybody who can, with one price. order {do:'refit', place | army, kind, n}: they become the newest kind of their job that you know, a man at a time, and keep rank and name
//   refits(c, h)                  what could be refitted in a place or an army now, famous ones first: [{kind, to, n, cost, name}]
// A refit is a row of pl.queue {kind: to, n, t, from: kind, army?}. Until his turn comes a man stands in the ranks as he is, so nothing is lost when a siege begins.
import { Defs } from './defs.js';
import { SPECIALS, REFIT, WORDS, row_of, known, is_old, pick_kind, upgrade_to, price_of, refit_price, short_of } from './units.js';
import { KINGDOMS, KINGDOM_IDS } from './power/kingdoms.js';
import { stands, count, plural } from './city.js';
import { horses } from './upgrade.js';
import { leave_work, no_beds } from './muster.js';
import { folk_price } from './people.js';
import { name_of, need_key, take_key } from './goods.js';
import { units_of, rank_of } from './war.js';
import { KIN, n_many } from './leaf.js';

const C = Defs.CITY,
  no = (why) => ({ ok: false, why }),
  CALM = 80, // a taken region gives its own soldiers from here on
  KEEPS = { village: 24, other: 15 }, // people who must stay to work
  NEAR = 6; // tiles past the edge of a place: an army there can use its yards
const big = (s) => s[0].toUpperCase() + s.slice(1);

// Is there a building that trains them? By the tag of the city, or by the buildings we know.
const YARDS = ['gunfoundry', 'tankworks', 'smithy'];
export function trains(c, pl, kind) {
  const r = row_of(kind),
    s = stands(c, pl),
    at = r.role === 'raider' || r.role === 'shock' ? 'mounts' : ['gun', 'siege', 'sky', 'engineer'].includes(r.role) ? 'works' : 'drill';
  if (s.tag?.[at] > 0) return '';
  if (at === 'mounts') return horses(s) ? '' : `${big(plural(kind))} need a ${r.age > 3 ? 'motor pool' : 'stable'} here.`;
  const city = pl.kind !== 'village';
  if (at === 'drill' || r.role === 'engineer') return city || s.n.barracks ? '' : 'Build a barracks here first.';
  return YARDS.some((k) => s.n[k]) ? '' : `${big(plural(kind))} need a smithy or a gun foundry here.`;
}
// Whose special soldiers are these
const home_of = (kit) => KINGDOM_IDS.find((id) => KINGDOMS[id].kit === kit);
export function may_learn(c, pl, kind) {
  const r = row_of(kind),
    you = c.age_of('you');
  if (!r) return 'No unit like that to train.';
  if (!known(c, 'you', kind)) return `Nobody here knows how to raise ${plural(kind)} yet.`;
  if (r.kit) {
    const id = home_of(r.kit),
      folk = pl.folk_of || pl.region;
    if (folk !== id && !(KIN.raises_like(c, id) && folk === c.me)) return `${big(plural(kind))} come only from ${KINGDOMS[id].land}.`;
    if (id !== c.me && (pl.calm ?? 100) < CALM) return `The people of ${pl.name} do not trust you enough yet. They must be calmer.`;
  }
  if (is_old(c, 'you', kind)) {
    const now = r.kit ? SPECIALS[r.kit][you][0] : pick_kind(c, 'you', r.role);
    return `Nobody learns that anymore.${now && now !== kind && !is_old(c, 'you', now) ? ` Raise ${plural(now)} instead.` : ''}`;
  }
  return trains(c, pl, kind);
}
// a price in two parts: what lies in the store of the place, and key goods
const parts = (pl, cost) => {
  const store = {},
    keys = {};
  for (const k in cost) (k in pl.store ? store : keys)[k] = cost[k];
  return [store, keys];
};
const can_pay = (c, pl, cost) => {
  const [store, keys] = parts(pl, cost),
    k = need_key(c, keys);
  return c._pay(pl, store) || (k.ok ? null : no(k.why));
};
const pay = (c, pl, cost) => {
  const [store, keys] = parts(pl, cost);
  take_key(c, keys);
  for (const k in store) pl.store[k] -= store[k];
};
const rides = (k) => ['raider', 'shock'].includes(row_of(k)?.role);

export function raise_later(c, cmd, by, pl) {
  const { kind, n = 1 } = cmd,
    r = row_of(kind),
    old = !r || (r.age === 1 && !r.kit);
  if (old)
    return r && n > 0 && c.full && !['mason', 'crew'].includes(kind) && C.raise[kind] && is_old(c, 'you', kind) ? no(may_learn(c, pl, kind)) : null;
  if (n < 0) {
    const m = Math.min(-n, pl.garrison[kind] || 0);
    if (!m) return no('You do not have any of them here.');
    return {
      ok: true,
      act: () => {
        take(pl, kind, m);
        const out = Math.min(m, c.flags.hired_men || 0); // a hired company goes back where it came from (spend.js)
        if (out) c.flags.hired_men -= out;
        pl.people += (m - out) * r.crew;
      },
    };
  }
  if (pl.kind === 'site') return no('Nobody lives here to take up arms. Send soldiers from another place.');
  if (pl.siege) return no('Not while the place is surrounded.');
  const why = may_learn(c, pl, kind);
  if (why) return no(why);
  if (rides(kind)) {
    let room = 0,
      have = 0;
    const put = (u) => {
      for (const k in u) if (rides(k)) have += u[k];
    };
    for (const q of c._list())
      if (q.owner === 'you') {
        room += horses(stands(c, q));
        put(q.garrison);
        for (const j of q.queue) if (!j.from) put({ [j.kind]: j.n });
      }
    for (const a of c.armies.values()) if (a.owner === 'you') put(a.units);
    if (have + n > room) return no(`Your stables have room for ${room} and you have ${have}. Build another stable.`);
  }
  if (c.room_left() < n) return no(no_beds(c, n));
  const stay = pl.kind === 'village' ? KEEPS.village : KEEPS.other,
    people = n * r.crew;
  if (pl.people - people < stay) return no(`Only ${Math.floor(pl.people)} people live here. This takes ${people}, and ${stay} must stay to work.`);
  const dear = c.dear(kind),
    one = price_of(c, 'you', kind),
    smithy = stands(c, pl).n.smithy,
    cost = {};
  for (const k in one)
    cost[k] = Math.ceil(one[k] * n * dear * (k === 'gold' ? folk_price(c, pl) * (smithy ? 0.85 : 1) : k === 'iron' && smithy ? 0.5 : 1) - 1e-9);
  return (
    can_pay(c, pl, cost) || {
      ok: true,
      why: short_of(c, 'you', kind).length ? `You have no ${name_of(short_of(c, 'you', kind)[0]).toLowerCase()} for them. Dealers bring it, so they cost more gold.` : dear > 1.15 ? `You have so many ${plural(kind)} that good ones are hard to find. Other soldiers are cheaper now.` : '',
      cost,
      act: () => {
        pay(c, pl, cost);
        pl.order = leave_work(c, pl, people).order;
        pl.people -= people;
        const last = pl.queue.at(-1);
        if (last && last.kind === kind && !last.from) last.n += n;
        else pl.queue.push({ kind, n, t: C.raise_time[kind] });
      },
    }
  );
}
// n men of a kind leave, with their share of what they have learned
function take(h, kind, n) {
  const u = units_of(h),
    had = u[kind] || 0,
    p = ((h.vet?.[kind] || 0) * n) / Math.max(1, had);
  u[kind] = had - n;
  if (h.vet?.[kind]) h.vet[kind] -= p;
  if (u[kind] <= 0) {
    delete u[kind];
    if (h.vet) delete h.vet[kind];
  }
  return p;
}

// ---------------------------------------------------------------- a new trade for old soldiers
// The place where an army of yours can do it: the one it stands at.
// (or right before its gate, where every army that is raised there stands)
const off = (p, q) => Math.hypot(p.x - q.x, p.y - q.y),
  beside = (c, q, p) => off(q.p, p) <= (q.rim || 0) + NEAR || (off(q.p, p) < 90 && off(c.gate_of(q, p), p) <= NEAR + 4);
const yard_of = (c, a) => c._list().find((q) => q.owner === a.owner && !q.siege && q.kind !== 'site' && beside(c, q, a.p));
const waiting = (pl, kind, army) => pl.queue.reduce((s, j) => s + (j.from === kind && (j.army || '') === army ? j.n : 0), 0);

export function refits(c, h) {
  const u = units_of(h),
    out = [];
  for (const kind in u) {
    const to = u[kind] > 0 && !['mason', 'crew'].includes(kind) && upgrade_to(c, h.owner, kind);
    if (to) out.push({ kind, to, n: u[kind], cost: refit_price(c, h.owner, kind, to, u[kind]), name: h.names?.[kind] || '' });
  }
  return out.sort((a, b) => !!b.name - !!a.name || rank_of(h, b.kind) - rank_of(h, a.kind) || b.n - a.n);
}
// Everybody of a place or an army whose turn can begin here, with one price
function refit_all(c, cmd, by, pl, a) {
  const h = a || pl;
  if (!h) return no('Choose a place or an army.');
  const at = a ? yard_of(c, a) : pl,
    one = (kind) => RECRUIT_ops.refit(c, { ...cmd, kind, n: undefined }, by, pl, a),
    L = refits(c, h).map((r) => ({ ...r, ...one(r.kind) })),
    // whom only the money holds back counts too, so that the whole price is said
    can = L.filter((r) => r.ok || r.short);
  if (!can.length) return no(L[0]?.why || 'They have the best you know already.');
  const cost = {};
  for (const r of can) for (const k in r.cost) cost[k] = (cost[k] || 0) + r.cost[k];
  const crew = can.reduce((n, r) => n + r.crew, 0),
    stay = at.kind === 'village' ? KEEPS.village : KEEPS.other,
    n = can.reduce((n, r) => n + r.men, 0),
    poor = can_pay(c, at, cost);
  if (crew && at.people - crew < stay) return { ...no(`They need crews: ${n_many(crew, 'more person', 'more people')}, and ${stay} must stay to work.`), cost };
  if (poor) return { ...poor, cost };
  return {
    ok: true,
    cost,
    why: can.length < 3 ? can.map((r) => `${r.men} ${plural(r.kind)} become ${plural(r.to)}`).join(', ') + '.' : `${n_many(n, 'man', 'men')} get the weapons of today.`,
    act: () => {
      for (const r of can) one(r.kind).act?.();
    },
  };
}
export const RECRUIT_ops = {
  refit(c, cmd, by, pl, a) {
    if (by !== 'you') return no('They see to that themselves.');
    if (cmd.kind === 'all') return refit_all(c, cmd, by, pl, a);
    const { kind } = cmd,
      h = a || pl;
    if (!h) return no('Choose a place or an army.');
    if (h.owner !== by) return no(`${h.name} is not yours.`);
    const at = a ? yard_of(c, a) : pl;
    if (!at) return no('They must be at one of your places for that.');
    if (at.siege) return no('Not while the place is surrounded.');
    if (!Object.hasOwn(units_of(h), kind || '')) return no('There are none of them here.');
    const to = !['mason', 'crew'].includes(kind) && upgrade_to(c, by, kind);
    if (!to) return no('They have the best you know already.');
    const free = units_of(h)[kind] - waiting(at, kind, a ? a.id : ''),
      n = Math.min(free, Math.floor(cmd.n ?? free));
    if (!(n > 0)) return no(free > 0 ? 'How many?' : 'They are learning it already.');
    const miss = trains(c, at, to);
    if (miss) return no(miss);
    const more = n * Math.max(0, row_of(to).crew - row_of(kind).crew),
      stay = at.kind === 'village' ? KEEPS.village : KEEPS.other;
    if (more && at.people - more < stay) return no(`Each of them needs a crew: ${n_many(more, 'more person', 'more people')}, and ${stay} must stay to work.`);
    const cost = refit_price(c, by, kind, to, n),
      poor = can_pay(c, at, cost);
    if (poor) return { ...poor, cost, short: 1, men: n, crew: more };
    return (
      {
        ok: true,
        men: n,
        crew: more,
        why: `${n} ${plural(kind)} become ${plural(to)}. They keep their rank and their name.`,
        cost,
        act: () => {
          pay(c, at, cost);
          at.people -= more;
          at.queue.push({ kind: to, n, t: C.raise_time[to] * REFIT.time, from: kind, ...(a && { army: a.id }) });
        },
      }
    );
  },
  weight: { refit: 1 },
};
// One man has learned it. Called by train_step in city.js when job.t has run out.
export function refit_one(c, pl, job) {
  const h = job.army ? c.armies.get(job.army) : pl,
    here = h && h.owner === pl.owner && (!job.army || (!h.fight && beside(c, pl, h.p))),
    u = here && units_of(h);
  if (!here || !(u[job.from] > 0)) {
    // gone away, or fallen: the rest of the money comes back
    const back = refit_price(c, pl.owner, job.from, job.kind, job.n),
      crew = job.n * Math.max(0, row_of(job.kind).crew - row_of(job.from).crew);
    for (const k in back)
      if (k in pl.store) pl.store[k] += back[k];
      else if (c.vault?.keys) c.vault.keys[k] = (c.vault.keys[k] || 0) + back[k];
    pl.people += crew;
    job.n = 0;
    return;
  }
  job.n--;
  job.t += C.raise_time[job.kind] * REFIT.time;
  const name = h.names?.[job.from],
    p = take(h, job.from, 1);
  u[job.kind] = (u[job.kind] || 0) + 1;
  if (p > 0) (h.vet ||= {})[job.kind] = (h.vet[job.kind] || 0) + p;
  if (job.n > 0 && u[job.from]) return;
  if (!name) {
    c.tell('raise', `The ${plural(job.from)} of ${h.name} are ${plural(job.kind)} now.`, h.p, 'good');
    return;
  }
  // a famous name goes with the larger part
  if ((u[job.from] || 0) < u[job.kind]) {
    delete h.names[job.from];
    if (h.names[job.kind]) return;
    h.names[job.kind] = name;
    c.tell('rank', `The ${name} have a new trade: they are ${WORDS[job.kind] || plural(job.kind)} now. The name stays.`, h.p, 'good');
  }
}
