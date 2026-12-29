// The one card: click a thing, read up to three facts, press one of up to four buttons. No page in here; ui/play/card.js draws it.
//   add_card(kind, (c, hit, x) => card | null)    a kind of its own. kind = a key of the click ('army', 'fleet', 'person'...), a kind of building ('market') or one of the names below
//   card_of(c, hit, x)                             what the card says now. hit = { piece | place | army | cart | p, ... }, x = a sheet of the same card ('change', 'split')
// card = { key, title, sub, face, crest, pic, facts: [{ t, why, bad, good, bar }], acts: [...], more: [...] }
// act  = { n, t, ic, s, cmd, go, cost, off, gold }   or, for a choice in one line,   { n, t, pick: [{ t, on, cmd }] }
//   s = a second line that says what it does, off = why not. cost and off come from c.preview(cmd) by themselves. Greyed never without words.
//   go: see ui.go; here too 'card:<x>' (another sheet of this card), 'why:<what>[:id]' (a reason sheet) and 'aim:go' (then click where to)
import * as Defs from './defs.js';
import { stands, count, plural, GOODS, SITE_DAY } from './city.js';
import { name_of as good_name } from './goods.js';
import { trouble, flow_all, about, tenth, short_num, fits } from './explain.js';
import { upgrade_info, compare, kind_of, UPGRADES } from './upgrade.js';
import { problems_last } from './problems.js';
import { joined } from './realm.js';
import { is_wonder, WONDERS, owner_of } from './wonders.js';
import { household } from './first.js';
import { known, heads, forecast } from './war.js';
import { guard_need } from './wings.js';
import { go_odds } from './hold_odds.js';
import { rel, feel_word, allies } from './power/relations.js';
import { op_line } from './power/ops.js';
import { why_war, den_holds } from './opening.js';
import { KINGDOMS } from './power/kingdoms.js';
import { fog_at, known_place } from './fog.js';
import { sorts, intel_of } from './intel.js';
import { mood_word } from './people.js';
import { seat_id } from './seat.js';
import { house } from './leaf.js';
import { SKIN } from './eras.js';
import { trophy_at, trophy_card } from './trophies.js';
import { danger_card } from './danger.js';

// what the masons will take from the stores while they mend
const mend_says = (c, pl) => {
  const t = c.preview({ do: 'mend', place: pl.id }).takes;
  return t ? `Takes ${t}, bit by bit` : '';
};
const CARDS = new Map(),
  MOST = { facts: 3, acts: 4, more: 4 },
  D = Defs;
export function add_card(kind, make) {
  if (CARDS.has(kind)) throw new Error(`Card ${kind} comes twice`);
  CARDS.set(kind, make);
}
// More on a card that is there: fn(c, hit, x, card) gives the card back, changed, or another sheet of it (ui/air.js)
const MORE = new Map();
export const on_card = (kind, fn) => void MORE.set(kind, [...(MORE.get(kind) || []), fn]);
export const card_kinds = () => [...CARDS.keys()];

// which kind of card a click asks for: what other files added goes first
const STAND = { wall: 'wall', tower: 'wall', gate: 'wall', trap: 'trap' };
const SUB = { house: 'home', barracks: 'soldiers', stable: 'soldiers', smithy: 'soldiers', scriptorium: 'school', market: 'market' };
export function kind_of_hit(c, hit) {
  if (hit.piece) {
    const q = c.land.pieces.get(hit.piece);
    if (!q || q.dead) return '';
    const pl = c.places.get(q.place);
    if (pl && (pl.owner !== 'you' || q.kind === 'keep' || q.sub === 'hall')) return place_kind(c, pl);
    if (CARDS.has(q.sub)) return q.sub;
    if (is_wonder(q.sub)) return 'work';
    return STAND[q.kind] || SUB[q.sub] || 'building';
  }
  if (hit.place) {
    const pl = c.places.get(hit.place);
    return pl ? place_kind(c, pl) : '';
  }
  if (hit.army) {
    const a = c.armies.get(hit.army);
    return a ? (a.sea && CARDS.has('fleet') ? (a.owner === 'you' ? 'fleet' : 'foe_fleet') : a.owner === 'you' ? 'army' : 'foe') : ''; // fleets: ui/fleet.js
  }
  for (const k in hit) if (CARDS.has(k)) return k;
  if (hit.p && trophy_at(c, hit.p)) return 'trophy';
  if (hit.p) return fog_at(c, hit.p) ? 'ground' : 'unknown';
  return '';
}
function place_kind(c, pl) {
  if (!known_place(c, pl.id)) return 'unknown';
  if (pl.owner === 'you') return pl.kind === 'site' ? 'camp' : pl.rule === '' && pl.id !== seat_id(c) ? 'taken' : 'city';
  if (pl.kind === 'village' && !c.lords.get(pl.owner)) return 'village';
  return pl.kind === 'site' || pl.kind === 'ruin' ? 'camp' : 'foreign';
}
const FREE = Object.freeze({ facts: [], acts: [], more: [] });
export function card_of(c, hit, x) {
  if (!hit) return null;
  const kind = kind_of_hit(c, hit);
  let r = kind && CARDS.get(kind)?.(c, hit, x);
  for (const fn of (r && MORE.get(kind)) || []) r = fn(c, hit, x, r);
  if (!r) return null;
  const d = { sub: '', face: null, crest: '', pic: '', ...FREE, ...r, kind };
  for (const k in MOST) d[k] = d[k].filter(Boolean);
  if (!d.back)
    for (const a of house.acts(c, kind, hit)) d.acts.length < MOST.acts ? d.acts.push(a) : (d.more = [a, ...d.more].slice(0, MOST.more)); // a power that is ready
  // too much for one card (a hero, a siege and a march at once): the last buttons go behind More. A full card always opens
  if (d.acts.length > MOST.acts) d.more = [...d.acts.slice(MOST.acts), ...d.more];
  for (const k in MOST) d[k] = d[k].slice(0, MOST[k]);
  let gold = 0;
  for (const k of ['acts', 'more']) d[k] = d[k].map((a) => (a.gold && gold++ ? { ...a, gold: 0 } : a));
  d.acts = d.acts.map((a) => ready(c, a));
  d.more = d.more.map((a) => ready(c, a));
  return d;
}
const some = (cost) => Object.fromEntries(Object.entries(cost || {}).filter(([, n]) => n >= 0.5));
function ready(c, a) {
  if (a.pick) return a;
  const o = { ic: '', s: '', cmd: null, go: null, cost: {}, off: '', gold: 0, ...a };
  if (o.cmd && !o.off) {
    const p = c.preview(o.cmd);
    o.cost = some(p.cost);
    if (!p.ok) o.off = p.why || 'Not now.';
  }
  return o;
}

// ---------------------------------------------------------------- words
const plain = (n) => Math.floor(n + 1e-6),
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  cap = (t) => t.charAt(0).toUpperCase() + t.slice(1),
  dot = (t) => t.replace(/\.$/, ''),
  per_day = (n) => `${n > 0 ? '+' : ''}${short_num(n)} a day`,
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const name_of = (q) => (q.kind === 'house' ? (q.era ? SKIN[q.sub]?.[q.era] || D.HOUSE[q.sub]?.name || cap(q.sub) : D.HOUSE[q.sub]?.name || cap(q.sub)) : q.kind === 'trap' ? D.TRAP[q.sub]?.name || 'Trap' : cap(q.kind)),
  sell = (q) => ({ n: 'remove', t: 'Remove', ic: 'remove', cmd: { do: 'build', place: q.place, cmd: { do: 'sell', ids: [q.id] } } });
const crest_of = (c, owner) => (owner === 'you' ? c.me : KINGDOMS[owner] ? owner : '');
const whose = (c, o) => (o === 'you' ? 'Yours' : o === 'robbers' ? 'Robbers' : o ? c.who(o) : 'Free');
const KIND = {
  home: 'Your capital',
  castle: 'Castle',
  village: 'Village',
  site: 'Camp',
  ruin: 'Ruin',
  capital: 'Capital',
  city: 'City',
  town: 'Town',
};

// ---------------------------------------------------------------- your city, village, castle
function food_fact(c, pl) {
  const P = problems_last(c).find((x) => x.topic === 'food' && (!x.place || x.place === pl.id)),
    f = tenth(joined(c, pl) ? flow_all(c).food : pl.flow?.food || 0),
    d = f < 0 ? pl.store.food / -f : 99;
  if (P) return { t: P.short, why: 'food', bad: 1 };
  return f < 0
    ? { t: `Food for ${d < 1 ? 'less than a day' : d < 40 ? many(plain(d), 'day') : 'a long time'}`, why: 'food', bad: d < 3 ? 1 : 0 }
    : { t: `Food grows, ${per_day(f)}`, why: 'food', good: 1 };
}
const WHY_OF = [
  [/hungry|Food/, 'food'],
  [/firewood/, 'wood'],
  [/unhappy|revolt|enemies$/, 'mood'],
  [/gap|guards|soldier/, 'strength'],
];
function guard_fact(c, pl) {
  const n = count(pl.garrison),
    want = guard_need(c, pl).want || 0;
  return n < want
    ? { t: `${n ? many(n, 'soldier') : 'Nobody'} on guard, ${plain(want)} would be safe`, why: 'soldiers', bad: 1 }
    : { t: n ? `${many(n, 'soldier')} on guard` : 'No soldiers here, and no danger near', why: 'soldiers' };
}
// An army of yours stands at a place with too few guards: how many of them stay is one press
function leave_more(c, pl) {
  const want = Math.round(guard_need(c, pl).want || 0),
    have = count(pl.garrison),
    a = [...c.armies.values()]
      .filter((a) => a.owner === 'you' && !a.fight && !a.sea && !a.path?.length && Math.hypot(a.p.x - pl.p.x, a.p.y - pl.p.y) < (pl.rim || 13) + 20)
      .sort((x, y) => count(y.units) - count(x.units) || x.id - y.id)[0];
  if (!a || have >= want || pl.kind === 'site' || pl.id === seat_id(c)) return [];
  const n = Math.min(want, have + count(a.units) - 1),
    cmd = { do: 'rule', place: pl.id, guards: n, army: a.id };
  if (n <= have || !c.preview(cmd).ok) return [];
  return [
    { n: 'leave', t: `Leave ${n - have} more here`, s: `${want} needed to hold it, ${have} stay. ${count(a.units) - n + have} go on`, ic: 'guard', cmd, gold: 1 },
    { n: 'army-home', t: `${a.name}: home`, s: `${have} stay here`, ic: 'swords', cmd: { do: 'home', army: a.id } },
  ];
}
const mood_fact = (pl) => ({
  t: `Mood ${Math.round(pl.mood)} of 100, ${mood_word(pl.mood)}`,
  why: 'mood',
  bad: pl.mood < 38 ? 1 : 0,
  bar: pl.mood / 100,
});
const levels = (c, pl, n, t, table, at, make) => ({ n, t, pick: table.map((v, i) => ({ t: v.name, on: at === i, cmd: make(i) })) });
add_card('city', (c, hit) => {
  const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece).place),
    T = trouble(c, pl)[0],
    pay = D.CITY.tax,
    stay = leave_more(c, pl)[0],
    facts = [mood_fact(pl), food_fact(c, pl), guard_fact(c, pl)];
  // the worst thing that no line above says takes the place of the calmest one
  if (T?.bad >= 50) {
    const why = WHY_OF.find(([w]) => w.test(T.text))?.[1] || 'strength',
      i = facts.findIndex((f) => f.why === why);
    facts[i < 0 ? 1 : i] = { t: T.text, why, bad: 1 };
  }
  return danger_card(c, pl, {
    key: 'place:' + pl.id,
    title: pl.name,
    flag: flag_of_them(pl),
    sub: `${KIND[pl.kind] || 'City'}, ${plain(pl.people)} people`,
    crest: c.me,
    pic: 'keep',
    facts,
    acts: [
      { n: 'build', t: 'Build here', ic: 'hammer', go: `at:${pl.id}:build:needed`, gold: stay ? 0 : 1 },
      stay || {
        n: 'raise',
        t: 'Raise soldiers',
        ic: 'swords',
        go: 'army:raise:' + pl.id,
        off: pl.kind === 'village' && !stands(c, pl).n.barracks ? 'Build a barracks here first.' : pl.siege ? 'Not while enemies are around it.' : '',
      },
      levels(c, pl, 'tax', 'Tax', pay, pl.tax ?? 2, (i) => ({ do: 'tax', place: pl.id, level: i })),
      { n: 'who', t: 'Who runs it', ic: 'crownlord', go: 'kingdom:council:' + pl.id },
    ],
    more: [
      levels(c, pl, 'rations', 'Meals', D.CITY.rations, pl.rations ?? 1, (i) => ({ do: 'rations', place: pl.id, level: i })),
      { n: 'work', t: 'Who works where', ic: 'men', go: 'why:work:' + pl.id },
      c.land.of_place(pl.id).some((q) => !q.dead && !q.sound())
        ? { n: 'mend', t: 'Mend what is broken', s: mend_says(c, pl), ic: 'mason', cmd: { do: 'mend', place: pl.id } }
        : null,
      pl.id === seat_id(c) || (pl.kind !== 'village' && !c.full)
        ? null
        : { n: 'gift', t: 'Give them a feast', ic: 'gift', cmd: pl.kind === 'village' ? { do: 'talk', place: pl.id, what: 'gift', gold: 20 } : { do: 'rule', place: pl.id, feast: 1 } },
    ],
  });
});
const HOW = {
  hard: ['Rule hard', 'More gold, and they hate it.', 'swords'],
  buy: ['Win them with gifts', 'Calm at once.', 'gift'],
  local: ['Leave their headman', 'Calm, but less tax.', 'men'],
};
add_card('taken', (c, hit) => {
  const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece).place),
    more = leave_more(c, pl),
    act = (how, gold) => ({ n: how, t: HOW[how][0], s: (c.full && c.preview({ do: 'rule', place: pl.id, how }).why) || HOW[how][1], ic: HOW[how][2], cmd: { do: 'rule', place: pl.id, how }, gold });
  return {
    key: 'taken:' + pl.id,
    flag: flag_of_them(pl),
    title: `${pl.name} is yours`,
    sub: `${KIND[pl.kind] || 'City'}, ${plain(pl.people)} people. How will you hold it?`,
    crest: c.me,
    pic: 'flag',
    facts: [mood_fact(pl), guard_fact(c, pl)],
    acts: [more[0], act('local', more[0] ? 0 : 1), act('buy', 0), act('hard', 0), more[0] ? null : { n: 'raise', t: 'Send soldiers', ic: 'swords', go: 'army:send:' + pl.id }],
    more: [more[1]],
  };
});

// ---------------------------------------------------------------- buildings
// "Improve": at the second step many buildings ask which way
function improve(c, q, gold) {
  const o = { n: 'improve', t: 'Improve', ic: 'rank', gold };
  if (!UPGRADES[kind_of(q)]) return [];
  const I = upgrade_info(c, q.id);
  if (I.cancel) return [{ n: 'stop', t: 'Stop the work', s: dot(I.why), ic: 'pause', cmd: I.cancel.order }];
  if (!I.options?.length) return [];
  const gain = (path) => {
    const r = compare(q, path).find((x) => !x.same);
    return r ? `${r.name} ${r.now} to ${r.next}` : '';
  };
  if (I.options.length === 1) return [{ ...o, s: gain(I.options[0].order.path), cmd: I.options[0].order }];
  return I.options.map(({ order }) => {
    const P = UPGRADES[kind_of(q)].paths[order.path];
    return { ...o, n: 'improve-' + order.path, t: P.name, s: P.line, cmd: order, gold: 0 };
  });
}
const step = (q) => (UPGRADES[kind_of(q)] ? `step ${q.level || 1} of 3` : '');
// the lines of about(): what is wrong first, then what stands on top of its page
const line = (r) => ({
  t: /^(Now|Stands still)$/.test(r.text) ? cap(dot(r.v)) : `${r.text}: ${r.v}`,
  bad: r.good === false ? 1 : 0,
  good: r.good === true ? 1 : 0,
  bar: r.bar,
});
const FLAT = /^(Next|Height|Strength|Rate|Step|Level)/;
function facts_of(c, q, n = 2) {
  const { rows, tips } = about(c, q),
    L = rows.filter((r) => r.text && r.v !== undefined && !FLAT.test(r.text)).map(line);
  L.sort((a, b) => b.bad - a.bad);
  const out = L.slice(0, n);
  if (tips[0] && out.length < 3) out.push({ t: dot(tips[0].text), tip: 1, bad: 0 });
  return out;
}
const hands = (c, q) => {
  const pl = c.places.get(q.place),
    j = pl?.jobs?.find((x) => x.id === q.sub);
  if (!j) return null;
  const by = Math.max(1, Math.round(j.max / Math.max(1, stands(c, pl).n[q.sub] || 1)));
  return { j, more: { do: 'jobs', place: pl.id, trade: j.id, n: by }, less: { do: 'jobs', place: pl.id, trade: j.id, n: -by } };
};
// nobody works there: one press sends people
const send = (c, q) => {
  const H = hands(c, q),
    pl = c.places.get(q.place);
  if (!H || H.j.n >= H.j.max || !/^No (hands|workers)/.test(pl.halt?.[q.id]?.why || '')) return null;
  const k = Math.min(H.more.n, H.j.max - H.j.n);
  return { n: 'hands', t: `Send ${k === 1 ? '1 person' : `${k} people`} here`, s: pl.idle >= 1 ? 'They have no work now' : 'They leave other work', ic: 'men', cmd: H.more, gold: 1 };
};
const top = (c, q) => ({
  key: 'piece:' + q.id,
  title: name_of(q),
  sub: [c.places.get(q.place)?.name, step(q)].filter(Boolean).join(', '),
  pic: q.kind === 'house' ? q.sub : q.kind,
});
add_card('building', (c, hit) => {
  const q = c.land.pieces.get(hit.piece),
    H = hands(c, q),
    up = improve(c, q, 1),
    L = facts_of(c, q);
  const mine = [
    send(c, q) || (H && H.j.n < H.j.max) ? send(c, q) || { n: 'hands', t: 'More hands', s: `${H.j.n} of ${H.j.max} at work`, ic: 'men', cmd: H.more } : null,
    sell(q),
  ].filter(Boolean);
  return {
    ...top(c, q),
    facts: L.length ? L : [{ t: dot(D.HOUSE[q.sub]?.help || '') }].filter((f) => f.t),
    acts: mine[0]?.gold ? [mine[0], ...up.map((a) => ({ ...a, gold: 0 })), ...mine.slice(1)] : [...up, ...mine],
    more: [
      H && H.j.n > 0 ? { n: 'fewer', t: 'Fewer hands', s: 'They do other work.', ic: 'minus', cmd: H.less } : null,
      { n: 'another', t: 'Build another', ic: 'hammer', go: `at:${q.place}:build:${tab_of(q.sub)}:${q.sub}`, cost: price_at(c, c.places.get(q.place), q.sub) },
      H ? { n: 'work', t: 'Who works where', ic: 'men', go: 'why:work:' + q.place } : null,
    ],
  };
});
const TAB = {
  food: ['farm', 'mill', 'bakery', 'granary', 'pasture', 'hunter', 'butcher', 'smokehouse', 'fisher', 'orchard', 'dairy', 'hopfield', 'brewery'],
  homes: ['house', 'well', 'chapel', 'tavern'],
  war: ['barracks', 'stable', 'smithy', 'yard', 'watchtower', 'bell'],
};
// what one more of these costs in a place of yours
const price_at = (c, pl, kind) => c.preview({ do: 'build', place: pl.id, cmd: { do: 'house', kind, p: pl.p, angle: 0 } }).cost;
export const tab_of = (k) => Object.keys(TAB).find((t) => TAB[t].includes(k)) || 'work';
add_card('home', (c, hit) => {
  const q = c.land.pieces.get(hit.piece),
    f = household(c, q.id),
    pl = c.places.get(q.place),
    L = facts_of(c, q, 1);
  return {
    ...top(c, q),
    title: f ? `The ${f.last} house`.replace(/The The /, 'The ') : name_of(q),
    facts: [f ? { t: dot(f.line) } : null, { ...mood_fact(pl), t: `Mood in ${pl.name}: ${Math.round(pl.mood)}, ${mood_word(pl.mood)}` }, L[0]],
    acts: [...improve(c, q, 1), sell(q)],
    more: [{ n: 'another', t: 'Build another', ic: 'hammer', go: 'build:homes:house' }],
  };
});
add_card('market', (c, hit) => {
  const q = c.land.pieces.get(hit.piece);
  return {
    ...top(c, q),
    facts: facts_of(c, q),
    acts: [send(c, q), { n: 'trade', t: 'Trade', ic: 'coinbag', go: 'world:trade', gold: send(c, q) ? 0 : 1 }, ...improve(c, q, 0), sell(q)],
  };
});
add_card('soldiers', (c, hit) => {
  const q = c.land.pieces.get(hit.piece),
    pl = c.places.get(q.place),
    L = facts_of(c, q),
    T = pl.queue?.[0];
  if (T && q.sub === 'barracks')
    L.splice(
      1,
      9,
      {
        t: `Training: ${many(
          pl.queue.reduce((n, x) => n + x.n, 0),
          'soldier',
        )}`,
        why: 'soldiers',
      },
      L[1],
    );
  return {
    ...top(c, q),
    facts: L.slice(0, 3),
    acts: [{ n: 'raise', t: 'Raise soldiers', ic: 'swords', go: 'army:raise:' + pl.id, gold: 1 }, ...improve(c, q, 0), sell(q)],
    more: [{ n: 'all', t: 'All your soldiers', ic: 'men', go: 'why:soldiers:' + pl.id }],
  };
});
add_card('school', (c, hit) => {
  const q = c.land.pieces.get(hit.piece);
  return {
    ...top(c, q),
    facts: facts_of(c, q, 3).filter((f) => !f.tip),
    acts: [send(c, q), { n: 'learn', t: 'Choose what to learn', ic: 'book', go: 'kingdom:learning', gold: send(c, q) ? 0 : 1 }, ...improve(c, q, 0), sell(q)],
  };
});
// walls, towers and gates: the look and height are small rows on a second sheet
const choice = (q, n, t, L, key, now) => ({
  n,
  t,
  pick: L.map(([v, name]) => ({
    t: name,
    on: now === v || (typeof v === 'number' && Math.abs(now - v) < 0.01),
    cmd: { do: 'build', place: q.place, cmd: { do: 'change', ids: [q.id], set: { [key]: v } } },
  })),
});
const names = (T) => Object.keys(T).map((k) => [k, T[k].name]);
const FORM = {
  wall: (q) => [
    choice(
      q,
      'height',
      'Height',
      Object.values(D.WALL_H).map((w) => [w.h, w.name]),
      'h',
      q.h,
    ),
    choice(q, 'top', 'Top', names(D.TOP), 'top', q.top),
    choice(
      q,
      'made',
      'Made of',
      [
        ['wood', 'Wood'],
        ['stone', 'Stone'],
      ],
      'mat',
      q.mat,
    ),
  ],
  tower: (q) => [
    choice(
      q,
      'height',
      'Height',
      D.TOWER_H.map((n) => [n, String(n)]),
      'h',
      q.h,
    ),
    choice(q, 'arm', 'Weapon', names(D.ARM), 'arm', q.arm),
    choice(q, 'roof', 'Roof', names(D.ROOF), 'roof', q.roof),
  ],
  gate: (q) => [choice(q, 'style', 'Style', names(D.GATE), 'style', q.sub)],
};
add_card('wall', (c, hit, x) => {
  const q = c.land.pieces.get(hit.piece),
    pl = c.places.get(q.place),
    T = top(c, q);
  if (x === 'change') return { ...T, key: T.key + ':change', back: 1, sub: 'Change its shape', acts: FORM[q.kind](q) };
  const { rows, tips } = about(c, q),
    weak = tips.find((t) => !/^(Mend|Masons)/.test(t.text) && (c.age < 3 || !/ladder|\bram|archer|boiling|oil/i.test(t.text))),
    old = c.age < 3, // rams and ladders are words of the first two ages
    ram = old && rows.find((r) => r.text === 'A ram needs'),
    hp = q.hp / q.hp_max,
    all = { do: 'upgrade_all', place: pl.id, kind: q.kind, level: q.level };
  return {
    ...T,
    facts: [
      { t: hp > 0.99 ? 'Whole and sound' : `${Math.round(hp * 100)} of 100 is left`, bad: hp < 0.6 ? 1 : 0, bar: hp, why: 'strength' },
      ram
        ? { t: `A ram breaks it in ${ram.v}` }
        : old && q.kind === 'wall'
          ? { t: q.h <= D.ENGINE.ladder.climb ? 'Ladders reach the top' : 'Too high for ordinary ladders' }
          : null,
      weak ? { t: dot(weak.text) } : null,
    ],
    acts: [
      ...improve(c, q, 1),
      { n: 'change', t: 'Change', ic: 'hammer', go: 'card:change' },
      hp < 0.999 ? { n: 'mend', t: 'Mend all that is broken', s: mend_says(c, pl), ic: 'mason', cmd: { do: 'mend', place: pl.id } } : null,
      sell(q),
    ],
    more: [
      q.level < 3 && !q.job ? { n: 'whole', t: `Improve all ${q.kind}s here`, ic: 'rank', cmd: all } : null,
      { n: 'strong', t: 'Total strength', ic: 'shield', go: 'why:strength:' + pl.id },
    ],
  };
});
add_card('trap', (c, hit) => {
  const q = c.land.pieces.get(hit.piece);
  return { ...top(c, q), sub: 'A trap for whoever comes', facts: [{ t: dot(D.TRAP[q.sub]?.help || 'It waits') }], acts: [sell(q)] };
});
add_card('work', (c, hit) => {
  const q = c.land.pieces.get(hit.piece),
    W = c.wonders.find((w) => w.id === q.id);
  if (!W) return null;
  const { rows } = about(c, q),
    yours = owner_of(c, W) === 'you',
    order = (what) => ({ do: 'wonder', kind: W.kind, what });
  return {
    key: 'piece:' + q.id,
    title: WONDERS[W.kind].name,
    sub: W.done ? 'A great work' : 'A great work in the making',
    pic: 'wonder',
    facts: rows.slice(0, 3).map(line),
    acts:
      W.done || !yours
        ? [{ n: 'look', t: 'Look at it', ic: 'looks', go: `fly:${Math.round(q.p.x)},${Math.round(q.p.y)}`, gold: 1 }]
        : [
            W.paused
              ? { n: 'go-on', t: 'Go on', ic: 'play', cmd: order('go'), gold: 1 }
              : { n: 'rest', t: 'Let them rest', s: 'They keep what is there.', ic: 'pause', cmd: order('rest') },
            { n: 'trade', t: 'Buy what is missing', ic: 'coinbag', go: 'world:trade' },
          ],
  };
});

// ---------------------------------------------------------------- soldiers on the land
// a famous unit, the one with the most on its flag: one line under the head of the card
function flag_of_them(h) {
  const k = Object.keys(h.names || {}).sort((x, y) => (h.fame?.[y]?.honours.length || 0) - (h.fame?.[x]?.honours.length || 0))[0],
    last = h.fame?.[k]?.honours.at(-1)?.for;
  return k ? `The ${h.names[k]}, famous ${plural(k)}.${last ? ` ${last}.` : ''}` : '';
}
const unit_words = (u) =>
  Object.keys(u)
    .filter((k) => u[k] > 0)
    .sort((a, b) => u[b] - u[a])
    .slice(0, 3)
    .map((k) => `${u[k]} ${u[k] === 1 ? (D.UNIT[k]?.name || k).toLowerCase() : plural(k)}`)
    .join(', ');
function busy_with(c, a) {
  const o = a.order || {},
    to = c.places.get(o.place)?.name;
  if (a.fight) return 'In a fight';
  if (o.do === 'surround' && to && !a.path?.length) return `Around ${to}, nobody gets food in`;
  if (a.path?.length) return to ? `On the way to ${to}` : o.do === 'home' ? 'On the way home' : 'On the march';
  return a.camp ? 'In camp' : 'Waiting for your word';
}
// where this army could strike now, the nearest first; the chance counts only what you know of them
function goal_of(c, a) {
  let best = null,
    d = 90;
  // never a friend's place: who has a pact with you, or is your vassal or overlord, is left out; a place of somebody you are at war with goes before a nearer one
  const friend = (id) => c.full && c.lords.has(id) && !c.hostile('you', id) && (allies(c, 'you').includes(id) || rel(c, 'you', id).pact?.peace > c.t || rel(c, 'you', id).truce > c.t);
  for (const pl of c.places.values()) {
    if (pl.owner === 'you' || !known_place(c, pl.id) || (pl.kind === 'village' && !pl.owner) || friend(pl.owner)) continue;
    const e = far(pl.p, a.p) - (a.order?.place === pl.id ? 60 : 0) - (c.full && c.lords.has(pl.owner) && c.hostile('you', pl.owner) ? 45 : 0);
    if (e < d && (pl.kind !== 'site' || count(pl.garrison))) {
      d = e;
      best = pl;
    }
  }
  return best;
}
add_card('army', (c, hit, x) => {
  const a = c.armies.get(hit.army),
    n = count(a.units),
    f = a.food ?? 0,
    key = 'army:' + a.id,
    order = (o) => ({ army: a.id, ...o });
  const hero = a.hero && c.heroes.get(a.hero),
    half = {};
  for (const k in a.units) if (a.units[k] > 1) half[k] = Math.floor(a.units[k] / 2);
  const op = a.owner === 'you' && c.ops?.find((o) => !o.result && o.armies.includes(a.id)), // its attack: what they wait for, and what you can do
    now = op?.wait,
    t = op ? null : goal_of(c, a),
    F = t && !a.fight ? forecast(c, a, t, { rough: true }) : null;
  return {
    key,
    title: a.name,
    flag: a.owner === 'you' ? flag_of_them(a) : '',
    sub: `${many(n, 'soldier')}${hero ? `, led by ${hero.name}` : ''}`,
    face: a.hero || null,
    crest: a.hero ? '' : c.me,
    pic: 'men',
    facts: [
      { t: op && !a.fight ? `${c.places.get(op.to).name}: ${op_line(c, op)}` : busy_with(c, a), bad: now ? 1 : 0 },
      { t: unit_words(a.units) || 'Nobody is left' },
      { t: `Food for ${f < 1 ? 'less than a day' : many(plain(f), 'day')}`, bad: f < 2 ? 1 : 0 },
    ],
    acts: a.fight
      ? [
          { n: 'see', t: 'Go there', s: 'Lead them or look on.', ic: 'swords', go: `fly:${Math.round(a.p.x)},${Math.round(a.p.y)}`, gold: 1 },
          { n: 'leave', t: 'Leave the fight', s: 'Some will not get away.', ic: 'flag', cmd: order({ do: 'home' }) },
        ]
      : [
          now?.can ? { n: 'op-now', t: 'Go now with what we have', s: go_odds(c, op) ? `Your chance: ${go_odds(c, op).say}` : 'They wait for nothing more.', ic: 'swords', cmd: { do: 'op', id: op.id, what: 'now' }, gold: 1 } : null,
          op ? { n: 'op', t: 'The attack', s: 'What they wait for, or call it off.', ic: 'siege', go: 'army:op:' + op.id, gold: now?.can ? 0 : 1 } : null,
          { n: 'go', t: 'Go or attack', s: 'Then click where to.', ic: 'swords', go: 'aim:go', gold: op ? 0 : 1 },
          t && F ? { n: 'plan', t: `Take ${t.name.replace(/^The /, 'the ')}`, s: F.word, ic: 'siege', go: `plan:${t.id}:${a.id}` } : null,
          { n: 'home', t: 'Go home', ic: 'home', cmd: order({ do: 'home' }) },
          a.camp ? null : { n: 'camp', t: 'Camp here', ic: 'camp', cmd: order({ do: 'camp' }) },
        ],
    more: a.fight
      ? []
      : [
          {
            n: 'split',
            t: 'Split in two',
            s: `${Object.values(half).reduce((x, y) => x + y, 0)} go their own way.`,
            ic: 'split',
            cmd: order({ do: 'split', units: half }),
          },
          { n: 'all', t: 'All about this army', ic: 'men', go: 'army:send:' + a.id },
        ],
  };
});
// the best of your armies for a foe: near enough and with the best chance
function hunter(c, t) {
  let best = null;
  const L = [...c.armies.values()].filter((a) => a.owner === 'you' && !a.fight).sort((a, b) => far(a.p, t.p) - far(b.p, t.p));
  for (const a of L.slice(0, 3)) {
    const F = forecast(c, a, t, { rough: true });
    if (F && (!best || F.win > best.F.win + 0.1)) best = { a, F };
  }
  return best;
}
add_card('foe', (c, hit) => {
  const a = c.armies.get(hit.army),
    K = known(c, a),
    L = c.lords.get(a.owner),
    war = c.hostile('you', a.owner),
    to = c.places.get(a.order?.place),
    H = war ? hunter(c, a) : null;
  return {
    key: 'foe:' + a.id,
    title: L ? `${L.short || L.name}'s army` : 'Robbers',
    sub: K.sure ? many(K.n, 'soldier') : cap(K.says || heads(K.n)),
    crest: crest_of(c, a.owner),
    pic: 'swords',
    facts: [
      war
        ? { t: L ? 'You are at war' : 'They rob whoever they meet', bad: 1, why: L ? 'lord:' + L.id : '' }
        : { t: 'You are at peace', why: L ? 'lord:' + L.id : '' },
      war && to?.owner === 'you' && (a.seen || a.warned === to.id)
        ? { t: `They are coming to ${to.name}`, bad: 1 }
        : { t: K.sure ? unit_words(K.units || a.units) : K.lvl > 1 ? sorts(c, K.units) : 'None of your men have seen them up close' },
      H ? { t: `${H.a.name}: ${H.F.word.toLowerCase()}`, bad: H.F.win < 0.42 ? 1 : 0, good: H.F.win > 0.65 ? 1 : 0 } : null,
    ],
    acts: [
      war
        ? {
            n: 'hunt',
            t: H ? `Send ${H.a.name} at them` : 'Send an army at them',
            ic: 'swords',
            gold: 1,
            ...(H ? { cmd: { do: 'march', army: H.a.id, to: a.id } } : { off: 'You have no army out. Send one with the Army button.' }),
          }
        : null,
      { n: 'army', t: 'Your soldiers', ic: 'men', go: 'army' },
      L ? { n: 'king', t: `Speak to ${L.short || L.name}`, ic: 'crownlord', go: 'world:kings:' + L.id } : null,
    ],
  };
});

// ---------------------------------------------------------------- places of others
const GIFT = 25;
// Scouts who count them, as long as nobody has
const look_act = (c, t) =>
  c.full && intel_of(c, 'you', t).lvl < 3 && c.preview({ do: 'scout', target: t.id }).ok
    ? { n: 'look', t: 'Send scouts', s: 'They count the men and look for tricks.', ic: 'scout', cmd: { do: 'scout', target: t.id } }
    : null;
add_card('village', (c, hit) => {
  const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece).place),
    K = known(c, pl),
    feel = Math.round(pl.feel || 0),
    robbed = pl.owner === 'robbers',
    say = (what, o) => ({ do: 'talk', place: pl.id, what, ...o });
  return {
    key: 'place:' + pl.id,
    title: pl.name,
    sub: robbed ? 'A village held by robbers' : `A free village, ${plain(pl.people)} people`,
    pic: 'house',
    facts: [
      robbed
        ? { t: 'Robbers live here now', bad: 1 }
        : { t: `They trust you ${feel} of the 45 it takes to join`, bar: Math.max(0, Math.min(1, feel / 45)), good: feel >= 45 ? 1 : 0 },
      { t: `Guards: ${K.sure ? K.n : K.says || heads(K.n)}` },
      robbed ? null : { t: `${GIFT} gold makes about 11 more trust` },
    ],
    acts: robbed
      ? [{ n: 'plan', t: 'Plan an attack', ic: 'siege', go: 'plan:' + pl.id, gold: 1 }]
      : [
          {
            n: 'join',
            t: 'Ask them to join',
            s: feel < 45 ? '' : c.preview(say('join')).why,
            ic: 'join',
            cmd: say('join'),
            off: feel < 45 ? 'They do not trust you enough yet.' : '',
            gold: feel < 45 ? 0 : 1,
          },
          { n: 'gift', t: 'Send a gift', ic: 'gift', cmd: say('gift', { gold: GIFT }), gold: feel < 45 ? 1 : 0 },
          { n: 'plan', t: 'Plan an attack', s: 'Other villages will hear of it.', ic: 'siege', go: 'plan:' + pl.id },
        ],
  };
});
add_card('foreign', (c, hit) => {
  const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece).place),
    K = known(c, pl),
    L = c.lords.get(pl.owner),
    feel = L ? Math.round(c.rel?.[`${L.id}|you`] ? rel(c, L.id, 'you').feel : L.feel || 0) : 0,
    war = c.hostile('you', pl.owner);
  // a place that was yours and remembers it: the call to rise, with what still stands against it
  const R = c.full ? c.preview({ do: 'uprising', place: pl.id }) : null,
    // a cost is named only for a place that remembers you
    rise = R && (R.ok || R.cost) ? { n: 'rise', t: 'Call them to arms', ic: 'men', cmd: { do: 'uprising', place: pl.id }, cost: R.cost, off: R.ok ? '' : R.why } : null;
  return {
    key: 'place:' + pl.id,
    title: pl.name,
    sub: `${KIND[pl.kind] || 'City'}. ${L ? `${L.name} rules here` : whose(c, pl.owner)}`,
    face: L ? L.id : null,
    crest: crest_of(c, pl.owner),
    pic: 'keep',
    facts: [
      L
        ? {
            t: war ? `At war with you: ${why_war(c, pl)}` : `${L.short || L.name} thinks of you: ${feel_word(feel).toLowerCase()}`,
            bad: war ? 1 : 0,
            why: 'lord:' + L.id,
          }
        : why_war(c, pl)
          ? { t: `Why: ${why_war(c, pl)}` }
          : null,
      { t: `Guards: ${K.sure ? K.n : K.says || heads(K.n)}` },
      K.sure ? { t: unit_words(K.units || pl.garrison) || 'Nobody stands on the walls' } : K.lvl > 1 ? { t: sorts(c, K.units) || 'Nobody stands on the walls' } : { t: 'A scout or a watchtower near it would tell you more' },
    ],
    acts: [
      { n: 'plan', t: 'Plan an attack', ic: 'siege', go: 'plan:' + pl.id, gold: 1 },
      rise || look_act(c, pl),
      L ? { n: 'king', t: `Speak to ${L.short || L.name}`, ic: 'crownlord', go: 'world:kings:' + L.id } : null,
      L && !war && !c.full ? { n: 'gift', t: 'Send a gift', ic: 'gift', cmd: { do: 'talk', lord: L.id, what: 'gift', gold: 40 } } : null,
      L && war && !c.full ? { n: 'peace', t: 'Offer peace', ic: 'dove', cmd: { do: 'talk', lord: L.id, what: 'peace' } } : null,
    ],
    more: rise ? [look_act(c, pl)] : [],
  };
});
// what a camp in the land is worth to whoever holds it, before it is yours
function site_gives(pl) {
  const g = pl.good || 'stone';
  if (!GOODS.includes(g)) return `Whoever holds it has ${good_name(g).toLowerCase()}`;
  const n = SITE_DAY[g];
  return `Gives ${n / 2} ${g} a day to whoever holds it, ${n} with 3 men on guard`;
}
add_card('camp', (c, hit) => {
  const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece).place),
    mine = pl.owner === 'you',
    K = known(c, pl),
    gives = GOODS.filter((g) => pl.flow?.[g] > 0.05).map((g) => `${short_num(pl.flow[g])} ${g}`),
    would = pl.kind === 'site' && !gives.length ? site_gives(pl) : '',
    T = mine ? trouble(c, pl)[0] : null;
  return {
    key: 'place:' + pl.id,
    title: pl.name,
    sub: `${KIND[pl.kind] || 'Camp'}. ${whose(c, pl.owner)}`,
    crest: crest_of(c, pl.owner),
    pic: 'camp',
    facts: [
      gives.length
        ? { t: `Gives ${gives.join(' and ')} a day`, good: 1 }
        : { t: pl.kind === 'ruin' ? 'Old walls. Whoever holds them can build here' : would || 'Gives no goods of its own', good: would ? 1 : undefined },
      { t: mine ? many(count(pl.garrison), 'soldier') + ' on guard' : `Guards: ${K.sure ? K.n : K.says || heads(K.n)}` },
      T ? { t: dot(T.text), bad: 1 } : den_holds(c, pl.id) ? { t: 'Six of your people are tied up here, beside your 120 grain', bad: 1 } : null,
    ],
    acts: mine
      ? [
          { n: 'guard', t: 'Send guards', ic: 'guard', go: 'army:send:' + pl.id, gold: 1 },
          fits(c, pl, 'watchtower') ? { n: 'build', t: 'Build here', ic: 'hammer', go: `at:${pl.id}:build:needed` } : null,
        ]
      : [{ n: 'plan', t: 'Take it', ic: 'flag', go: 'plan:' + pl.id, gold: 1 }, look_act(c, pl)],
  };
});

// ---------------------------------------------------------------- the empty land
const GOOD_FOR = [
  ['mine', 'Iron ore lies here: a mine', 1],
  ['quarry', 'Bare rock: a quarry', 1],
  ['woodcutter', 'Thick woods: good for a woodcutter', 0.8],
  ['farm', 'Rich ground: a farm', 0.9],
];
add_card('ground', (c, hit) => {
  const pl = c.land.place_at(hit.p),
    P = pl && c.places.get(pl.id);
  if (P?.owner !== 'you' || c.land.water_at?.(hit.p)) return null;
  if (c.land.square?.has(c.land.tile(hit.p)))
    return {
      key: 'square:' + P.id,
      title: 'The square',
      sub: `Belongs to ${P.name}`,
      pic: 'rank',
      facts: [{ t: 'Your trophies will stand here. Nothing can be built on it' }],
      acts: [],
    };
  const best = GOOD_FOR.find(([k, , n]) => (c.land.yield_at(k, hit.p) || 0) >= n);
  return {
    key: `ground:${Math.round(hit.p.x)},${Math.round(hit.p.y)}`,
    title: 'Empty ground',
    sub: `Belongs to ${P.name}`,
    pic: best ? best[0] : 'marsh',
    facts: [{ t: best ? best[1] : 'Good enough for homes and workshops' }],
    acts: [
      {
        n: 'build',
        t: best ? `Build a ${(D.HOUSE[best[0]]?.name || best[0]).toLowerCase()}` : 'Build here',
        ic: 'hammer',
        go: best ? `build:${tab_of(best[0])}:${best[0]}` : 'build:needed',
        cost: best ? price_at(c, P, best[0]) : undefined,
        gold: 1,
      },
    ],
  };
});
add_card('trophy', (c, hit) => trophy_card(c, hit));
add_card('unknown', (c, hit) => {
  const p = hit.p || c.places.get(hit.place)?.p || { x: 0, y: 0 };
  return {
    key: `unknown:${Math.round(p.x)},${Math.round(p.y)}`,
    title: 'Unknown land',
    pic: 'map',
    facts: [{ t: 'None of your people have been here' }],
    acts: [{ n: 'scout', t: 'Send a scout', ic: 'scout', cmd: { do: 'explore', p: { x: p.x, y: p.y } }, gold: 1 }],
  };
});
add_card('cart', (c, hit) => {
  const k = c.carts.get(hit.cart);
  if (!k) return null;
  const at = (id) => c.places.get(id)?.name || 'far away',
    L = GOODS.filter((g) => k.goods?.[g] >= 1).map((g) => `${short_num(plain(k.goods[g]))} ${g}`);
  return {
    key: 'cart:' + k.id,
    title: k.owner === 'you' ? 'Your cart' : 'A cart',
    sub: whose(c, k.owner),
    crest: crest_of(c, k.owner),
    pic: 'cart',
    facts: [{ t: `From ${at(k.from)} to ${at(k.to)}` }, { t: L.length ? `Carries ${L.join(', ')}` : 'Empty' }],
    acts: k.owner === 'you' ? [{ n: 'army', t: 'Send guards along', ic: 'guard', go: 'army', gold: 1 }] : [],
  };
});
