// Many places at a glance, and one order for all of them. docs/full/play.md 8. Looks only, except the order `many`.
//   empire_rows(c)       one row for each place of yours, the worst trouble first
//   region_rows(c)       the same by region: [{region, name, n, ids, people, mood, calm, run, troubles, bad, worst}]
//   trouble_rows(c)      the same by what is wrong: [{id, bad, n, ids, text, fix, label, menu}], so that forty equal troubles are one line with one button
//   empire_sum(c)        what stands over the page: {n, people, mood, gold, food (days), troubles}
//   next_trouble(c, id)  the next place that needs you (key Y), '' = none
//   { do: 'many', ids, cmd: { do: 'tax', level: 1 } }   every id becomes cmd.place; answer: { did, no: [{id, why}], why: one sentence }
//        guards: a few men for a place that has none, raised there or sent from the nearest place
//        tax and rations also take {step: -1}: one less than each has now. row takes {job: 'all'}: every city job that is open.
// What is wrong with a place is asked here in a few looks for each: problems.js thinks about the whole kingdom, half a second at 140 places.
import { stands, count, grow_of } from './city.js';
import { Defs } from './defs.js';
import { flow_all, gap } from './explain.js';
import { split } from './wings.js';
import { pick_kind, row_of } from './units.js';
import { REGIONS } from './lands.js';
import { KEYS } from './goods_table.js';
import { name_of } from './goods.js';
import { ground_of } from './realm.js';
import { done_by_you } from './council/gate.js';
import { JOBS8, is_open, mode_of } from './council/jobs.js';
import { seat_id } from './seat.js';

const C = Defs.CITY,
  no = (why) => ({ ok: false, why }),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  mine = (c) => c._list().filter((pl) => pl.owner === 'you'),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  foot = (k) => +((row_of(k)?.body ?? 'foot') === 'foot'),
  lives = (pl) => pl.kind !== 'site';
export const MEN = 3, // so many are raised with one press where nobody stands guard
  SENT = 5; // and so many come from the nearest place that can spare them, where nobody can be raised

// ---------------------------------------------------------------- what can be wrong with a place, worst first
// is(c, pl, x) -> words or '' · many: words for several places · fix(c, pl) -> order that cures it, or null · label: words on the button
// menu: which choice of the page helps, where there is no single answer
const less_tax = (c, pl) => (pl.tax > 0 ? { do: 'tax', step: -1 } : null);
export const TROUBLES = [
  { id: 'siege', bad: 100, many: 'are surrounded', is: (c, pl) => (pl.siege ? 'Surrounded and cut off' : '') },
  {
    id: 'foe',
    bad: 90,
    many: 'have enemies at the door',
    is: (c, pl, x) => (c.danger_near(pl) ? 'Enemies are near' : x.coming.has(pl.id) ? 'Enemies are coming' : ''),
  },
  {
    id: 'hungry',
    bad: 80,
    many: 'are hungry',
    is: (c, pl) => (lives(pl) && pl.hungry > 0.05 ? 'People are hungry' : ''),
    fix: (c, pl) => ((pl.rations ?? 1) > 0 ? { do: 'rations', step: -1 } : null),
    label: 'Smaller meals',
  },
  {
    id: 'revolt',
    bad: 70,
    many: 'are close to revolt',
    is: (c, pl) => (lives(pl) && pl.unrest > 0.45 ? 'Close to revolt' : ''),
    fix: less_tax,
    label: 'Lower the tax',
  },
  {
    id: 'rule',
    bad: 60,
    many: 'wait to hear how you will rule',
    is: (c, pl) => (lives(pl) && pl.id !== seat_id(c) && pl.rule === '' ? 'How will you rule it?' : ''),
    menu: 'rule',
    label: 'Decide',
  },
  {
    id: 'leave',
    bad: 55,
    many: 'are so unhappy that people leave',
    is: (c, pl) => (lives(pl) && pl.mood < 25 ? 'So unhappy that people leave' : ''),
    fix: less_tax,
    label: 'Lower the tax',
  },
  { id: 'cold', bad: 54, many: 'have no firewood', is: (c, pl) => (lives(pl) && pl.cold ? 'No firewood' : '') },
  {
    id: 'sad',
    bad: 40,
    many: 'are unhappy',
    is: (c, pl) => (lives(pl) && pl.mood < 38 ? 'People are unhappy' : ''),
    fix: less_tax,
    label: 'Lower the tax',
  },
  { id: 'gap', bad: 35, many: 'have a gap in the wall', is: (c, pl, x) => (x.walls.has(pl.id) && gap(c, pl) ? 'The wall has a gap' : '') },
  {
    id: 'dig',
    bad: 28,
    many: 'lie on goods that nobody digs for',
    is(c, pl) {
      const L = pl.works > 0 ? [] : (pl.deposit || []).filter((d) => KEYS[d.key].age <= c.age);
      return L.length ? `Nobody digs for the ${name_of(L[0].key).toLowerCase()}` : '';
    },
    fix: () => ({ do: 'dig_works' }),
    label: 'Build a plant',
  },
  {
    id: 'half',
    bad: 26,
    many: 'work at half speed: they need 3 soldiers',
    is: (c, pl, x) => (!lives(pl) && count(pl.garrison) < 3 && !x.help.has(pl.id) ? 'Half speed: needs 3 soldiers' : ''),
    fix: () => ({ do: 'guards' }),
    label: 'Send guards',
  },
  {
    id: 'bare',
    bad: 20,
    many: 'have no guards',
    is: (c, pl, x) => (lives(pl) && !count(pl.garrison) && !pl.queue.length && !x.help.has(pl.id) ? 'No guards' : ''),
    fix: () => ({ do: 'guards' }),
    label: 'Send guards',
  },
];
const BY_ID = Object.fromEntries(TROUBLES.map((t) => [t.id, t])),
  STEP = { tax: [(pl) => pl.tax, C.tax.length], rations: [(pl) => pl.rations ?? 1, C.rations.length] };
// {step} becomes {level}, and the place is put in
function for_place(pl, cmd) {
  const { step, ...o } = cmd,
    S = STEP[cmd.do];
  if (step !== undefined && S) o.level = clamp(S[0](pl) + Math.sign(step), 0, S[1] - 1);
  o.place = pl.id;
  return o;
}
const WALLED = new WeakMap(); // which places have a wall at all: looked up once after each building, in one pass
function walls(c) {
  let m = WALLED.get(c);
  if (m?.rev === c.land.plan_rev) return m.has;
  m = { rev: c.land.plan_rev, has: new Set() };
  for (const q of c.land.pieces.values()) if (q.kind === 'wall' && !q.dead) m.has.add(q.place);
  WALLED.set(c, m);
  return m.has;
}
function look(c) {
  const coming = new Set(),
    help = new Set(); // guards of yours are on their way there
  for (const a of c.armies.values())
    if (a.owner === 'you') {
      if (a.order?.do === 'home' && a.order.place) help.add(a.order.place);
    } else if (
      a.order?.place &&
      ['storm', 'surround', 'raid', 'siege'].includes(a.order.do) &&
      (a.seen || a.warned === a.order.place) &&
      c.hostile(a.owner, 'you')
    )
      coming.add(a.order.place);
  return { coming, help, walls: walls(c) };
}
function wrong(c, pl, x) {
  let first = null;
  const all = [];
  for (const t of TROUBLES) {
    const text = t.is(c, pl, x);
    if (!text) continue;
    all.push(text);
    if (first) continue;
    const f = t.fix?.(c, pl);
    first = {
      id: t.id,
      w: t.bad,
      text,
      fix: f ? for_place(pl, f) : null,
      label: f || t.menu ? t.label : '',
      menu: t.menu || '',
      go: `place:${pl.id}`,
    };
  }
  if (first) first.all = all;
  return first;
}

// ---------------------------------------------------------------- the rows
// who runs it: you, the council, or both (some of the open jobs of a city, or they ask first)
function run_by(c, pl) {
  const L = JOBS8.filter((j) => j.city && is_open(c, j.id)).map((j) => mode_of(c, j.id, pl.id));
  return L.every((m) => m === 'me') ? 'you' : L.every((m) => m === 'do') ? 'council' : 'both';
}
function goods_of(pl) {
  const L = Object.entries(pl.made?.loads || {})
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);
  if (pl.works >= 1) for (const d of pl.deposit || []) L.unshift(d.key);
  return [...new Set(L)].slice(0, 3).map(name_of);
}
const worst = (a, b) => (b.trouble?.w || 0) - (a.trouble?.w || 0) || b.people - a.people || (a.name < b.name ? -1 : 1);
export function empire_rows(c) {
  const x = look(c),
    G = split(c).guards;
  return mine(c)
    .map((pl) => ({
      id: pl.id,
      name: pl.name,
      kind: pl.kind,
      region: ground_of(c, pl),
      people: lives(pl) ? Math.floor(pl.people) : 0,
      grow: lives(pl) ? grow_of(c, pl, 1).reduce((a, b) => a + b, 0) : 0, // a day
      mood: lives(pl) ? Math.round(pl.mood) : null,
      moodD: lives(pl) ? Math.round((pl.aim ?? pl.mood) - pl.mood) : 0, // where it is going
      goods: goods_of(pl),
      guard: count(pl.garrison),
      need: G.get(pl.id)?.want || 0,
      run: run_by(c, pl),
      role: pl.role || '',
      trouble: wrong(c, pl, x),
      unrest: lives(pl) ? pl.unrest || 0 : 0,
    }))
    .sort(worst);
}
const mean = (L, f) => {
  const P = L.filter((r) => r.mood !== null),
    n = P.reduce((a, r) => a + r.people, 0);
  return n ? P.reduce((a, r) => a + f(r) * r.people, 0) / n : 0;
};
export function region_rows(c, rows = empire_rows(c)) {
  const M = new Map();
  for (const r of rows) (M.get(r.region) || M.set(r.region, []).get(r.region)).push(r);
  return [...M]
    .map(([region, L]) => {
      const T = L.filter((r) => r.trouble);
      return {
        region,
        name: REGIONS[region]?.name || region,
        n: L.length,
        ids: L.map((r) => r.id),
        people: L.reduce((n, r) => n + r.people, 0),
        mood: Math.round(mean(L, (r) => r.mood)),
        unrest: Math.max(...L.map((r) => r.unrest)),
        guard: L.reduce((n, r) => n + r.guard, 0),
        run: L.every((r) => r.run === L[0].run) ? L[0].run : 'both',
        troubles: T.length,
        bad: T[0]?.trouble.w || 0,
        worst: T[0]?.trouble.text || '',
      };
    })
    .sort((a, b) => (b.region === c.me) - (a.region === c.me) || b.n - a.n || (a.region < b.region ? -1 : 1));
}
export function trouble_rows(c, rows = empire_rows(c)) {
  const M = new Map();
  for (const r of rows) if (r.trouble) (M.get(r.trouble.id) || M.set(r.trouble.id, []).get(r.trouble.id)).push(r);
  return TROUBLES.filter((t) => M.has(t.id)).map((t) => {
    const L = M.get(t.id),
      can = L.filter((r) => r.trouble.fix),
      f = can.length ? t.fix(c, c.places.get(can[0].id)) : null,
      low = (s) => s[0].toLowerCase() + s.slice(1),
      // one place: its name, and with "Lower the tax" the tax it pays now, so that one sees what the press did while the trouble is still there
      one = L.length === 1 && `${L[0].name}: ${low(L[0].trouble.text)}${t.fix === less_tax ? `. Tax: ${low(C.tax[c.places.get(L[0].id).tax]?.name || '')}` : ''}`;
    return {
      id: t.id,
      bad: t.bad,
      n: L.length,
      ids: L.map((r) => r.id),
      text: one || `${L.length} places ${t.many}`,
      fix: f && { do: 'many', ids: can.map((r) => r.id), cmd: f },
      label: f || t.menu ? t.label : '',
      menu: t.menu || '',
    };
  });
}
export function empire_sum(c, rows = empire_rows(c)) {
  return {
    n: rows.length,
    people: rows.reduce((n, r) => n + r.people, 0),
    mood: Math.round(mean(rows, (r) => r.mood)),
    gold: Math.round(flow_all(c).gold),
    food: ((f) => (f < 0 ? Math.max(0, c.wealth('food')) / -f : 99))(flow_all(c).food), // the same sum as the numbers at the top of the screen
    troubles: rows.filter((r) => r.trouble).length,
  };
}
export function next_trouble(c, after = '') {
  const x = look(c),
    L = mine(c)
      .map((pl) => ({ id: pl.id, name: pl.name, people: pl.people, trouble: wrong(c, pl, x) }))
      .filter((r) => r.trouble)
      .sort(worst);
  return L.length ? L[(L.findIndex((r) => r.id === after) + 1) % L.length].id : '';
}

// ---------------------------------------------------------------- one order for many places
const ALLOWED = new Set(['tax', 'rations', 'row', 'raise', 'rule', 'role', 'dig_works', 'plan_city', 'guards']),
  FOLK = new Set(['tax', 'rations', 'raise', 'rule']); // for places where somebody lives
// a refusal in a few words: [what it says, words for one, words for several]
const WHY = [
  [/is not yours|No such place/, 'is not yours', 'are not yours'],
  [/Nobody lives/, 'has nobody living there', 'have nobody living there'],
  [/barracks here/, 'has no barracks', 'have no barracks'],
  [/^Nobody can be spared/, 'is too far from soldiers who can be spared', 'are too far from soldiers who can be spared'],
  [/^No beds/, 'has no beds for more soldiers', 'have no beds for more soldiers'],
  [/must stay to work/, 'has too few people', 'have too few people'],
  [/surrounded/, 'is surrounded', 'are surrounded'],
  [/ruled now/, 'was ruled so already', 'were ruled so already'],
  [/needs no ruler/, 'needs no ruler but you', 'need no ruler but you'],
  [/works stands|being built/, 'has a plant already', 'have a plant already'],
  [/Nothing to dig/, 'has nothing to dig for', 'have nothing to dig for'],
];
const short_of = (w) => /^Not enough ([a-z ]+)/i.exec(w)?.[1].trim();
// 'Done in 11 places. 2 have no barracks, 1 has too few people.'
export function many_says(did, bad) {
  const M = new Map();
  for (const { why } of bad) {
    const g = short_of(why),
      row = g
        ? ['', `went without: not enough ${g}`, `went without: not enough ${g}`]
        : WHY.find((r) => r[0].test(why)) || ['', `could not: ${why.replace(/[.]$/, '')}`, `could not: ${why.replace(/[.]$/, '')}`],
      m = M.get(row[2]) || M.set(row[2], { n: 0, row }).get(row[2]);
    m.n++;
  }
  const L = [...M.values()].sort((a, b) => b.n - a.n),
    say = L.slice(0, 3).map((m) => `${m.n} ${m.row[m.n === 1 ? 1 : 2]}`),
    rest = L.slice(3).reduce((n, m) => n + m.n, 0);
  if (rest) say.push(`${rest} could not for other reasons`);
  return `${did ? `Done in ${did} ${did === 1 ? 'place' : 'places'}.` : 'Nothing was done.'}${say.length ? ` ${say.join(', ')}.` : ''}`;
}
// the orders for one place: mostly one, a row for every open job of a city
function orders(c, pl, cmd) {
  const o = for_place(pl, cmd);
  if (cmd.do !== 'row' || cmd.job !== 'all') return [o];
  return JOBS8.filter((j) => j.city && is_open(c, j.id)).map((j) => ({ ...o, job: j.id }));
}
const plan = (c, id, cmd) => {
  const pl = c.places.get(id);
  if (pl?.owner !== 'you') return [no(`${pl?.name || 'That place'} is not yours.`)];
  if (!lives(pl) && FOLK.has(cmd.do)) return [no('Nobody lives here.')];
  return orders(c, pl, cmd).map((o) => ({ o, ...c._plan(o) }));
};
export const EMPIRE_ops = {
  weight: { many: 1, guards: 1 },
  // A few men for a place that has none: raised there where that can be done, else sent from the nearest place that can spare them.
  guards(c, cmd, by, pl) {
    if (by !== 'you' || pl?.owner !== 'you') return no('That place is not yours.');
    if (pl.siege) return no('It is surrounded: nobody gets in.');
    if (lives(pl)) {
      const r = c._plan({ do: 'raise', place: pl.id, kind: pick_kind(c, 'you', 'line') || 'spear', n: MEN });
      if (r.ok) return r;
    }
    const from = mine(c)
      .filter((q) => q !== pl && lives(q) && !q.siege && count(q.garrison) >= 8 + SENT)
      .sort((a, b) => dist(a.p, pl.p) - dist(b.p, pl.p) || (a.id < b.id ? -1 : 1))[0];
    if (!from) return no('Nobody can be spared anywhere near.');
    // the plain men first: whoever there are most of, on foot
    const units = {};
    let left = SENT;
    for (const k of Object.keys(from.garrison).sort((a, b) => foot(b) - foot(a) || from.garrison[b] - from.garrison[a])) {
      const n = Math.min(left, from.garrison[k]);
      if (n > 0) units[k] = n;
      if (!(left -= n)) break;
    }
    const r = c._plan({ do: 'army', place: from.id, units });
    if (!r.ok) return r;
    return {
      ...r,
      why: `${SENT} men go there from ${from.name}.`,
      act: () => {
        const x = r.act();
        c.do({ do: 'home', army: x.id, place: pl.id });
        return x;
      },
    };
  },
  many(c, cmd, by) {
    const x = cmd.cmd;
    if (by !== 'you') return no('Only you can order multiple places at once.');
    if (!x || typeof x !== 'object' || !ALLOWED.has(x.do)) return no('That order goes to one place at a time.');
    if (!Array.isArray(cmd.ids) || !cmd.ids.length) return no('Check some places first.');
    if (x.do === 'row' && x.job === 'all' && !JOBS8.some((j) => j.city && is_open(c, j.id)))
      return no('Nobody can take this over yet. The first helper comes on the council page when he is needed.');
    const ids = [...new Set(cmd.ids)].slice(0, 400);
    // the look before: each place by itself, as far as the stores and the beds reach
    const purse = new Map(),
      cost = {},
      bad = [];
    let did = 0,
      beds = x.do === 'raise' && x.n > 0 ? c.room_left() : Infinity;
    for (const id of ids) {
      const R = plan(c, id, x),
        r = R.find((q) => !q.ok);
      if (r) {
        bad.push({ id, why: r.why });
        continue;
      }
      const S = c.places.get(id).store;
      if (!purse.has(S)) purse.set(S, { ...S });
      const P = purse.get(S),
        K = R[0].cost || {},
        out = Object.keys(K).find((k) => K[k] > 0 && P[k] < K[k]);
      if (out || beds < (x.n || 0)) {
        bad.push({ id, why: out ? `Not enough ${out}.` : 'No beds.' });
        continue;
      }
      if (x.do === 'raise' && x.n > 0) beds -= x.n;
      for (const k in K)
        if (K[k] > 0) {
          P[k] -= K[k];
          cost[k] = (cost[k] || 0) + K[k];
        }
      did++;
    }
    const detail = { did, no: bad };
    if (!did) return { ok: false, why: many_says(0, bad), ...detail, detail };
    return {
      ok: true,
      why: many_says(did, bad),
      cost,
      detail,
      act: () => {
        let n = 0;
        const left = [],
          paid = {};
        for (const id of ids) {
          let why = '';
          for (const o of orders(c, c.places.get(id) || { id }, x)) {
            const pl = c.places.get(id),
              r = pl?.owner !== 'you' ? no('That place is not yours.') : !lives(pl) && FOLK.has(x.do) ? no('Nobody lives here.') : c._plan(o);
            if (!r.ok) {
              why ||= r.why;
              continue;
            }
            done_by_you(c, o, r.act?.() || {});
            for (const k in r.cost || {}) paid[k] = (paid[k] || 0) + r.cost[k];
          }
          if (why) left.push({ id, why });
          else n++;
        }
        return { did: n, no: left, cost: paid, why: many_says(n, left) };
      },
    };
  },
};
