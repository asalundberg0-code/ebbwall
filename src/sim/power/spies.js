// Spies: agents, the net they weave in a kingdom, and what they do there. Yours and the kings' go by the same table. Contract: docs/full/power.md 8, docs/FULL.md 3 and 7.
//   net_of(c, a, b)                     how well a's people sit in b's kingdom, 0..100
//   order { do:'spy', what, id, to, place, x }   what: hire send home | a row of MISSIONS | dismiss | ransom swap (yours in prison) | sell free (theirs in prison)
//   next_spy(c, aim)                    a sensible next order or null; aim: watch steal harm (the council's row, and the test players)
//   secrets_of proof_of gate_of traces_of agents_of spies_view   questions for pages, wars and sieges; they write nothing
// c.spies = { agents, nets:{'a|b':n}, n, offer:[{id,name,sex,face,skill}], offer_t, read:{'a|b':until}, proof:[{of,realm,key,t}], gates:[{of,place,until}],
//             ashes:[{place,until}], traces:[{id,by,what,place,t,work,name}], weak:{realm:until}, alert:{realm:until}, wait:{king:until}, next, look, age }
// agent = { id, of, name, sex, face, skill, at:kingdom|'home'|'you', place, near:[place ids], job, t0, t1, heat, day, won, held }
//   at 'home' = with his own ruler; 'you' = a king's agent in your land. job null = he sits and watches.
// The chance is worked out when the mission begins and rolled when it ends: what the page showed is what is rolled.
import { Defs } from '../defs.js';
import { cost_of_age } from '../eras.js';
import { hard } from '../difficulty.js';
import { stands, take_food } from '../city.js';
import { TECH, open, knows, price, invent } from '../research.js';
import { known_place } from '../fog.js';
import { intel_set } from '../intel.js';
import { KIN } from '../leaf.js';
import { ask_player, add_ask } from '../decide.js';
import { add_news } from '../news.js';
import { on_slot, power_event } from '../slots.js';
import { KINGDOMS, kingdom_of, leader_of, perk } from './kingdoms.js';
import { rel, feel_add2, allies } from './relations.js';
import { at_war } from './wars.js';
import { house } from '../leaf.js';

const DAY = Defs.CITY.day,
  MOST = 5, // agents of one ruler
  EYES = 60, // tiles round his post in which an agent sees
  JAIL = 6 * DAY,
  READ = 3 * DAY, // how long opened letters stay fresh
  GATE = 12 * DAY,
  PROOF = 24 * DAY,
  FIRST = 3600, // no harm to you before this
  CROWD = 2, // kings with a spy in your land at the same time
  AGAIN = 20 * DAY, // a king who lost one waits so long
  SCARE = 5 * DAY, // and all the others at least so long
  REST = 900, // between two harmful missions against you, on normal
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  no = (why) => ({ ok: false, why }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  key = (a, b) => a + '|' + b,
  pc = (n) => Math.round(n * 100);

// need: net · time s · base chance · feel lost when caught · harm: something is hurt · war: being caught gives him a reason for war · on: home or away
export const MISSIONS = {
  watch: { name: 'Watch', need: 0, time: 0, base: 1, feel: 4, line: 'Counts soldiers and walls around their post, for as long as they stay.' },
  letters: {
    name: 'Read letters',
    need: 20,
    time: 180,
    base: 0.75,
    feel: 8,
    line: 'You know what they want, what they plan and who their friends are, for 3 days.',
  },
  steal: {
    name: 'Steal knowledge',
    need: 35,
    time: 300,
    base: 0.55,
    feel: 14,
    harm: 1,
    line: 'A quarter of one invention that they have and you do not.',
  },
  rob: { name: 'Empty a chest', need: 30, time: 200, base: 0.6, feel: 14, harm: 1, line: 'Takes 8% of their gold.' },
  fire: {
    name: 'Set a fire',
    need: 40,
    time: 240,
    base: 0.5,
    feel: 22,
    harm: 1,
    war: 1,
    line: 'Burns food, siege engines or work on their huge project.',
  },
  gate: { name: 'Buy a gatekeeper', need: 60, time: 360, base: 0.45, feel: 25, harm: 1, war: 1, line: 'In the next siege there, one gate opens.' },
  whisper: {
    name: 'Whisper',
    need: 30,
    time: 240,
    base: 0.6,
    feel: 12,
    harm: 1,
    line: 'One place loses 20 calm, or a counselor starts to work for you.',
  },
  split: { name: 'Split friends', need: 45, time: 300, base: 0.5, feel: 15, harm: 1, line: 'Two rulers think 20 worse of each other.' },
  guard: { name: 'Guard', need: 0, time: 0, base: 1, feel: 0, home: 1, line: 'Catches foreign spies and follows every trace to a name.' },
};
add_news({ spy_caught: { w: 2, cat: 'kings' }, spy_done: { w: 1, cat: 'kings' }, spy_hit: { w: 2, cat: 'mine' } });

// ---------------------------------------------------------------- small questions
const king = (c, id) => c.lords.get(id);
const alive = (c, id) => id === 'you' || !!king(c, id)?.alive;
const age = (c, id) => c.age_of?.(id) || (id === 'you' ? c.you : king(c, id))?.tech?.age || 1;
const purse = (c, id) => cost_of_age(age(c, id));
const land = (id) => KINGDOMS[id]?.name || 'your land';
const lord = (c, id) => king(c, id)?.short || leader_of(id, age(c, id)).name;
const seat = (c, id) => c.places.get(id === 'you' ? c.play?.seat || 'home' : king(c, id)?.seat || id);
const chest = (c, id) => (id === 'you' ? c.vault?.store || seat(c, 'you').store : king(c, id));
const post = (a) => (a.at === 'home' ? a.of : a.at); // in whose land he is
const spot = (c, pl) => (pl && known_place(c, pl.id) ? pl.name : 'one of their places');
const he = (a) => (a.sex === 'f' ? 'She' : 'He');
const all = (c) => c.spies?.agents || [];

export const net_of = (c, a, b) => c.spies?.nets[key(a, b)] || 0;
export const agents_of = (c, of) => all(c).filter((a) => a.of === of);
export const proof_of = (c, realm, what, of = 'you') =>
  (c.spies?.proof || []).find((p) => p.of === of && p.realm === realm && p.key === what && c.t - p.t < PROOF) || null;
// A gate that will open for `by` in the siege of this place, or null. use_gate takes it, once.
export const gate_of = (c, by, place) => (c.spies?.gates || []).find((g) => g.of === by && g.place === place && g.until > c.t) || null;
export function use_gate(c, by, place) {
  const g = gate_of(c, by, place);
  if (g) c.spies.gates.splice(c.spies.gates.indexOf(g), 1);
  return !!g;
}
export const reads = (c, of, realm) => (c.spies?.read?.[key(of, realm)] || 0) > c.t;
// what was done to you, and whose name your guards have found; `by` stays hidden until then
export const traces_of = (c) =>
  (c.spies?.traces || []).map((x) => ({ id: x.id, what: x.what, place: x.place, t: x.t, part: Math.min(1, x.work / 10), name: x.name }));

// How many agents you may keep
export function spy_places(c) {
  const n = Math.min(MOST, age(c, 'you')),
    s = seat(c, 'you');
  if (n > 1 || c.t >= 6 * DAY || c.spies?.agents.some((a) => a.of === 'you')) return n;
  return s && stands(c, s).n.tavern ? 1 : 0;
}
const hire_price = (c, skill) => Math.round(60 * purse(c, 'you') * (0.7 + 0.06 * skill)); // 60 for skill 5
const ransom_price = (c, a) => Math.round(8 * a.skill * purse(c, a.of));

// How well a ruler looks after his own house, 0..10
export function guard_of(c, id) {
  let best = 0,
    all_of = 0;
  for (const a of all(c))
    if (a.of === id && a.at === 'home' && a.job?.what === 'guard') {
      best = Math.max(best, a.skill);
      all_of += a.skill;
    }
  let g = best + (all_of - best) / 2;
  if (id !== 'you') g = Math.max(g, 1 + Math.round(4 * (kingdom_of(c, id).n?.cunning ?? 0.5)));
  if ((c.spies?.weak?.[id] || 0) > c.t) g -= 2;
  if ((c.spies?.alert?.[id] || 0) > c.t) g += 2;
  return clamp(Math.round(g), 0, 10);
}

// ---------------------------------------------------------------- the chance, with its rows
const add = (rows, lo, hi) => {
  let n = rows.reduce((s, r) => s + r.n, 0);
  const m = clamp(n, lo, hi);
  if (m !== n) rows.push({ text: m < n ? 'Nothing is ever certain' : 'Luck helps even here', n: m - n });
  rows = rows.filter((r) => r.n).sort((a, b) => Math.abs(b.n) - Math.abs(a.n));
  return { n: m, rows };
};
// {n, rows, fail, fail_rows}: n = it works, fail = he is taken if it does not; both in percent
export function odds_spy(c, a, what, to = post(a)) {
  const M = MISSIONS[what],
    net = net_of(c, a.of, to),
    g = guard_of(c, to),
    rows = [],
    f = [],
    put = (L, text, n) => L.push({ text, n: Math.round(n) });
  put(rows, 'This kind of work', pc(M.base));
  put(rows, `Skill ${a.skill}`, 4 * (a.skill - 5));
  put(rows, 'Friends in the right places', 0.2 * (net - M.need));
  put(rows, g > 5 ? 'Good guards there' : 'Guards there', -5 * g);
  put(rows, 'People have seen this face', -0.3 * a.heat);
  put(rows, 'Your kingdom knows this craft', 40 * (perk(c, a.of, 'spy') - 1));
  put(rows, 'Every lock has a small computer', c.fx?.('spies', a.of) || 0);
  put(f, 'It is dangerous work', 50);
  put(f, `Skill ${a.skill}`, -3 * (a.skill - 5));
  put(f, 'Guards there', 6 * g);
  put(f, 'People have seen this face', 0.2 * a.heat);
  put(f, 'Your people know how to hide', -40 * (perk(c, a.of, 'spy_hide') - 1));
  if (a.of === 'you') put(f, 'Your ruler finds the right words', -2 * (KIN.skill_you(c, 'words') || 0));
  const p = add(rows, 5, 95),
    q = add(f, 5, 95);
  return { n: p.n, rows: p.rows, fail: q.n, fail_rows: q.rows };
}
// The chance to be found out on one day of just sitting there, in percent
const day_risk = (c, a) => clamp(Math.round(2 + 0.6 * guard_of(c, post(a)) - 0.4 * a.skill + 0.05 * a.heat), 1, 15);

// ---------------------------------------------------------------- what a mission is aimed at
const holds = (c, id, pl) => pl && (id === 'you' ? pl.owner === 'you' : pl.owner === id);
const walled = (c, pl) => pl.kind === 'castle' || pl.kind === 'capital' || pl.kind === 'home' || pl.id === 'home';
const engines_at = (c, id) => {
  let best = null,
    most = 0;
  for (const a of c.armies?.values() || []) {
    if (a.owner !== id || a.fight) continue;
    const n = Object.values(a.engines || {}).reduce((s, x) => s + x, 0);
    if (n > most) {
      most = n;
      best = a;
    }
  }
  return best;
};
const project_at = (c, id) => {
  const P = c.projects?.[id];
  return P && !P.done && P.p > 0 ? P : null;
};
const stealable = (c, to) =>
  Object.keys(TECH)
    .filter((k) => open(c, k) && knows(c, to, k))
    .sort((a, b) => price(c, b) - price(c, a) || (a < b ? -1 : 1));
const FIRES = { grain: 'Food', engines: 'Siege engines', project: 'The huge project' };

// -> {ok, why} or {ok, place, x, line}. The same for a preview, for the start and for the end of a mission.
function aim_at(c, a, what, to, place, x) {
  const near = a.near.map((id) => c.places.get(id)).filter((q) => holds(c, to, q)),
    s = seat(c, to);
  let pl = place ? c.places.get(place) : null;
  if (place && !holds(c, to, pl)) return no(pl ? `${spot(c, pl)} does not belong to them.` : 'No such place.');
  switch (what) {
    case 'letters':
      if (reads(c, a.of, to)) return no('You read their letters already.');
      return { ok: true, place: s?.id || '', x: '', line: MISSIONS.letters.line };
    case 'steal': {
      if (a.of !== 'you') return { ok: true, place: s?.id || '', x: '', line: '' };
      const L = stealable(c, to),
        k = x ? L.find((q) => q === x) : L[0];
      if (!k) return no(x ? 'They do not know that, or you cannot use it yet.' : 'They know nothing you could use now.');
      return { ok: true, place: s?.id || '', x: k, line: `A quarter of ${TECH[k].name}.` };
    }
    case 'rob': {
      const n = loot(c, a.of, to);
      if (n < 5) return no('There is hardly any gold in that chest.');
      return { ok: true, place: s?.id || '', x: '', line: a.of === 'you' && !reads(c, 'you', to) ? 'Takes 8% of their gold.' : `About ${n} gold.` };
    }
    case 'fire': {
      const can = { grain: !!(pl || s), engines: !!engines_at(c, to), project: !!project_at(c, to) },
        w = x || (can.engines ? 'engines' : 'grain');
      if (!Object.hasOwn(FIRES, w)) return no('Food, engines or the huge project?');
      if (!can[w]) return no(w === 'engines' ? 'They have no siege engines.' : 'They have no huge project under way now.');
      pl ||= near.find((q) => walled(c, q)) || s;
      return {
        ok: true,
        place: w === 'grain' ? pl.id : '',
        x: w,
        line:
          w === 'grain'
            ? `Burns the granary in ${spot(c, pl)}. In a siege in the next 12 days they hold out for a third less time.`
            : w === 'engines'
              ? 'Burns half the engines of one army.'
              : 'Costs them 12% of the huge project.',
      };
    }
    case 'gate':
      pl ||= near.find((q) => walled(c, q) && !gate_of(c, a.of, q.id)) || s;
      if (!pl || !walled(c, pl)) return no('That place has no gate.');
      if (gate_of(c, a.of, pl.id)) return no('A gate there is yours already.');
      return { ok: true, place: pl.id, x: '', line: `In the next siege of ${spot(c, pl)} one gate opens. The deal lasts for 12 days.` };
    case 'whisper':
      if (x === 'council') {
        if (to === 'you') return no('Not here.');
        if ((c.spies?.weak?.[to] || 0) > c.t) return no('One of them works for you already.');
        return { ok: true, place: s?.id || '', x, line: 'Their guards are 2 worse for 6 days, and your spy network grows by 15.' };
      }
      pl ||= near.filter((q) => q.kind !== 'site').sort((p, q) => (p.calm ?? 100) - (q.calm ?? 100) || (p.id < q.id ? -1 : 1))[0] || s;
      if (!pl || pl.kind === 'site') return no('Nobody lives there to listen.');
      return { ok: true, place: pl.id, x: '', line: `${spot(c, pl)} loses 20 calm.` };
    case 'split': {
      const L = [...c.lords.keys(), 'you'].filter(
          (o) => o !== to && o !== a.of && alive(c, o) && (o === 'you' || (a.of !== 'you' && to !== 'you') || rel(c, 'you', o).met),
        ),
        w = x || L.sort((p, q) => rel(c, to, q).feel - rel(c, to, p).feel || (p < q ? -1 : 1))[0];
      if (!L.includes(w)) return no('Split them from whom?');
      return { ok: true, place: s?.id || '', x: w, line: `${land(to)} and ${w === 'you' ? 'you' : land(w)} think 20 worse of each other.` };
    }
  }
  return no('Nobody knows that mission.');
}
const loot = (c, by, to) => Math.floor(Math.min(0.08 * (chest(c, to)?.gold || 0), 150 * purse(c, by)));

// ---------------------------------------------------------------- writing
// Everything beyond what the state starts with is filled in here, only by steps and orders.
function book(c) {
  const S = (c.spies ||= { agents: [], nets: {} });
  S.n ??= 1;
  S.offer ??= [];
  S.offer_t ??= 0;
  S.read ??= {};
  S.proof ??= [];
  S.gates ??= [];
  S.ashes ??= [];
  S.traces ??= [];
  S.weak ??= {};
  S.alert ??= {};
  S.wait ??= {};
  S.next ??= FIRST;
  S.look ??= 0;
  S.age ??= age(c, 'you');
  return S;
}
const push = (L, x, most) => {
  L.push(x);
  while (L.length > most) L.shift();
};
function prove(c, of, realm, what) {
  const S = book(c);
  S.proof = S.proof.filter((p) => !(p.of === of && p.realm === realm && p.key === what));
  push(S.proof, { of, realm, key: what, t: c.t }, 12);
}
const net_add = (c, a, b, n) => {
  const N = book(c).nets,
    k = key(a, b),
    v = clamp((N[k] || 0) + n, 0, 100);
  if (v > 0) N[k] = v;
  else delete N[k];
};
function somebody(c, id, lo, hi) {
  const sex = c.rnd() < 0.5 ? 'm' : 'f',
    used = new Set([...all(c), ...book(c).offer].map((a) => a.name)),
    names = kingdom_of(c, id).names?.[sex] || ['Somebody'],
    free = names.filter((n) => !used.has(n)),
    L = free.length ? free : names;
  return {
    id: book(c).n++,
    name: L[Math.floor(c.rnd() * L.length)],
    sex,
    face: 1 + Math.floor(c.rnd() * 1e6),
    skill: lo + Math.floor(c.rnd() * (hi - lo + 1)),
  };
}
const enlist = (c, of, who) => {
  const a = { ...who, of, at: 'home', place: '', near: [], job: null, t0: c.t, t1: 0, heat: 0, day: 0, won: 0, held: '' };
  book(c).agents.push(a);
  return a;
};
const drop = (c, a) => {
  const L = book(c).agents,
    i = L.indexOf(a);
  if (i >= 0) L.splice(i, 1);
};
// `to` = whose land; the places he can see from his post are listed once, places do not move
function post_to(c, a, to, pl) {
  a.at = to;
  a.place = pl.id;
  a.near = c
    ._list()
    .filter((q) => dist(q.p, pl.p) <= EYES)
    .map((q) => q.id);
  a.job = null;
  a.t0 = c.t;
  a.t1 = 0;
  a.day = c.t + DAY;
}
function go_home(c, a) {
  a.at = 'home';
  a.place = '';
  a.near = [];
  a.job = null;
  a.held = '';
  a.t0 = c.t;
  a.t1 = 0;
}

// ---------------------------------------------------------------- how a mission ends
// text for you when your man did it
function works(c, a, to, g) {
  const what = a.job.what,
    S = book(c),
    mine = a.of === 'you',
    K = king(c, a.of);
  switch (what) {
    case 'letters': {
      S.read[key(a.of, to)] = c.t + READ;
      if (!mine) {
        intel_set(c, a.of, g.place, 3);
        return '';
      }
      if (king(c, to).goal?.kind === 'betray' && king(c, to).goal.to === 'you') prove(c, 'you', to, 'betray');
      return `${a.name} has opened the letters of ${lord(c, to)}. ${secrets_of(c, to)[0]?.text || ''}`.trim();
    }
    case 'steal': {
      if (!mine) {
        if (K.tech) K.tech.part = Math.max(K.tech.part || 0, Math.min(0.99, (K.tech.part || 0) + 0.015)); // a quarter of one invention out of 18
        return '';
      }
      const R = c.research,
        n = price(c, g.x) * 0.25;
      if (R.now === g.x) R.points += n;
      else R.part[g.x] = (R.part[g.x] || 0) + n;
      const name = TECH[g.x].name;
      if ((R.now === g.x ? R.points : R.part[g.x]) >= price(c, g.x)) invent(c, g.x);
      return `${a.name} brings home drawings from ${land(to)}: a quarter of ${name}.`;
    }
    case 'rob': {
      const n = loot(c, a.of, to);
      chest(c, to).gold -= n;
      chest(c, a.of).gold += n;
      return mine ? `${a.name} has emptied a chest in ${land(to)}: ${n} gold.` : `Somebody emptied a chest at night. ${n} gold is gone.`;
    }
    case 'fire': {
      if (g.x === 'engines') {
        const e = engines_at(c, to);
        for (const k in e.engines) e.engines[k] = Math.floor(e.engines[k] / 2);
        return mine
          ? `Half the siege engines of ${land(to)} are ash.`
          : `Fire in the camp of ${e.name || 'your army'}! Half the siege engines are ash.`;
      }
      if (g.x === 'project') {
        const P = project_at(c, to);
        P.p = Math.max(0, P.p - 0.6); // five steps, so this is 12% of the whole
        return mine ? `A fire has thrown the huge project of ${land(to)} back.` : 'Fire at your huge project! Part of the work is lost.';
      }
      const pl = c.places.get(g.place);
      if (to === 'you') {
        const n = Math.floor((chest(c, 'you').food || 0) * 0.12); // one common store for all you hold
        take_food(c, seat(c, 'you'), n);
        return `Fire in the granary at ${pl.name}! ${n} food is lost.`;
      }
      push(S.ashes, { place: pl.id, until: c.t + GATE }, 12); // counts when a siege is on: until then carts fill it up
      return mine ? `The granary at ${spot(c, pl)} burns. In a siege in the next 12 days they hold out for a third less time.` : '';
    }
    case 'gate':
      push(S.gates, { of: a.of, place: g.place, until: c.t + GATE }, 12);
      return mine
        ? `The gatekeeper at ${spot(c, c.places.get(g.place))} has taken your gold. In the next siege one gate opens.`
        : `Somebody has oiled the hinges of a gate at ${c.places.get(g.place).name}, and it was none of your men.`;
    case 'whisper': {
      if (g.x === 'council') {
        S.weak[to] = c.t + 6 * DAY;
        net_add(c, a.of, to, 15);
        return `One of the counselors of ${lord(c, to)} works for you now.`;
      }
      const pl = c.places.get(g.place);
      pl.calm = Math.max(0, (pl.calm ?? 100) - 20);
      return mine ? `There is bad talk at every well in ${spot(c, pl)}. 20 calm less.` : `Somebody spreads bad talk in ${pl.name}. 20 calm less.`;
    }
    case 'split':
      feel_add2(c, to, g.x, 'split', 'A letter full of insults', -20);
      feel_add2(c, g.x, to, 'split', 'A letter full of insults', -20);
      return mine
        ? `${lord(c, to)} has read a letter that ${g.x === 'you' ? 'you' : lord(c, g.x)} never wrote. They think 20 worse of each other.`
        : g.x === 'you' || to === 'you'
          ? `${lord(c, to === 'you' ? g.x : to)} is angry about a letter you never wrote.`
          : '';
  }
  return '';
}
// Somebody is taken by the people he spied on
function caught(c, a, what) {
  const to = post(a),
    M = MISSIONS[what],
    S = book(c),
    x = a.job?.x;
  power_event(c, { kind: 'spy_caught', by: a.of, to, place: a.place, n: M.feel, x: { what, agent: a.id, war: M.war || 0 } });
  if (what === 'split' && x && x !== 'you' && x !== a.of) feel_add2(c, x, a.of, 'spy', 'Sent a spy', -M.feel);
  net_add(c, a.of, to, -20);
  S.alert[to] = c.t + 3 * DAY;
  prove(c, to, a.of, M.war ? 'fire' : 'spy');
  if (to === 'you') for (const id of c.lords.keys()) S.wait[id] = Math.max(S.wait[id] || 0, c.t + (id === a.of ? AGAIN : SCARE));
  a.job = null;
  a.held = to;
  a.t0 = c.t;
  a.t1 = c.t + JAIL;
  if (a.of === 'you')
    c.tell(
      'spy_caught',
      `${a.name} was caught in ${land(to)}. Pay for ${a.sex === 'f' ? 'her' : 'him'} or swap prisoners within 6 days.`,
      seat(c, to)?.p,
      'bad',
      2,
    );
  else if (to === 'you') {
    c.tell(
      'spy_caught',
      `Your guards caught ${a.name}, a spy of ${land(a.of)}${M.harm ? `. The plan: ${M.name.toLowerCase()}` : ''}.`,
      c.places.get(a.place)?.p,
      'good',
      2,
    );
    const n = sell_price(c, a);
    const asked = ask_player(c, {
      kind: 'spy_held',
      who: '',
      lord: a.of,
      p: c.places.get(a.place)?.p || null,
      size: 1,
      ttl: 240,
      x: { id: a.id },
      text: `${a.name}, a spy of ${lord(c, a.of)}, sits in your prison.`,
      options: [
        { id: 'sell', text: 'Sell back', help: `${lord(c, a.of)} pays ${n} gold.`, cmd: { do: 'spy', what: 'sell', id: a.id } },
        { id: 'free', text: 'Send home', help: `${land(a.of)} likes you 6 more.`, cmd: { do: 'spy', what: 'free', id: a.id } },
        { id: 'keep', text: 'Keep in prison', help: 'You can swap for one of yours later.' },
      ],
    });
    if (!asked) c.tell('spy_caught', `${a.name} stays in your prison for ${JAIL / DAY} days. Under World, Kings, Spies you can sell, swap or send home.`, null, '', 1);
  }
}
add_ask('spy_held', { gone: (c, q) => !all(c).some((a) => a.id === q.x.id && a.held === 'you') });

function finish(c, a) {
  const { what, p, r, x, place } = a.job,
    M = MISSIONS[what],
    to = post(a),
    S = book(c),
    g = aim_at(c, a, what, to, place, x),
    mine = a.of === 'you';
  if (!g.ok) {
    if (mine) c.tell('spy_done', `${a.name} came too late. ${g.why}`, null, '', 1);
    a.job = null;
    return;
  }
  const luck = c.rnd() * 100,
    bad_luck = c.rnd() * 100;
  const veil = mine && house.unseen(c, to); // a power of the house
  if (!veil) a.heat = Math.min(100, a.heat + (M.harm ? 25 : 12));
  if (!mine && M.harm) S.next = c.t + (REST * (0.75 + 0.5 * c.rnd())) / (hard(c).spies ?? 1);
  if (luck < p) {
    const text = works(c, a, to, g);
    power_event(c, { kind: 'spy_done', by: a.of, to, place: g.place, x: { what, hidden: 1 } });
    if (mine) c.tell('spy_done', text, c.places.get(g.place)?.p || null, 'good', 1);
    else if (to === 'you' && M.harm) {
      trace(c, a, what, g.place);
      c.tell(
        'spy_hit',
        `${text || `Papers are missing in ${seat(c, 'you').name}. Somebody has copied them.`} There is a trace.`,
        c.places.get(g.place)?.p || null,
        'bad',
        2,
      );
    }
    if (++a.won % 3 === 0) a.skill = Math.min(10, a.skill + 1);
    a.job = null;
    return;
  }
  if (!veil) a.heat = Math.min(100, a.heat + 15);
  if (bad_luck < r && !veil) return void caught(c, a, what);
  if (mine) c.tell('spy_done', `${a.name} had to run in ${land(to)}. ${he(a)} is safe, but it did not work.`, null, '', 1);
  else if (to === 'you' && M.harm) {
    trace(c, a, what, g.place);
    c.tell('spy_done', `Somebody ran from your guards at night. ${M.name} was the plan. There is a trace.`, c.places.get(g.place)?.p || null, '', 1);
  }
  a.job = null;
}
const trace = (c, a, what, place) => push(book(c).traces, { id: book(c).n++, by: a.of, what, place, t: c.t, work: 0, name: '' }, 6);

// ---------------------------------------------------------------- every 6 seconds
export function spy_step(c, dt = 6) {
  const S = book(c),
    d = dt / DAY;
  if (age(c, 'you') > S.age) new_faces(c, S);
  tidy(c, S);
  // nets shrink where nobody sits, grow where somebody does
  const sits = {};
  for (const a of S.agents)
    if (a.at !== 'home' && !a.held) {
      const k = key(a.of, a.at);
      sits[k] = (sits[k] || 0) + (6 * a.skill * perk(c, a.of, 'spy') * (a.of === 'you' ? 1 : (hard(c).spies ?? 1))) / 5;
    }
  for (const k of new Set([...Object.keys(S.nets), ...Object.keys(sits)])) {
    const v = clamp((S.nets[k] || 0) + (sits[k] || -2) * d, 0, 100);
    if (v > 0) S.nets[k] = v;
    else delete S.nets[k];
  }
  for (const a of [...S.agents]) agent_step(c, a, d);
  // one pair of eyes a turn
  const E = S.agents.filter((a) => a.at !== 'home' && !a.held);
  if (E.length) look_round(c, E[S.look++ % E.length]);
  follow(c, S, d);
  if (!S.offer.length && c.t >= S.offer_t && agents_of(c, 'you').length < spy_places(c)) {
    S.offer = [somebody(c, 'you', 3, 5)];
    S.offer.push(somebody(c, 'you', 5, 7));
    S.offer_t = c.t + 3 * DAY;
  } else if (S.offer.length && c.t >= S.offer_t) S.offer = [];
  const ids = [...c.lords.keys()];
  if (ids.length) king_step(c, S, ids[Math.floor(c.t / dt) % ids.length]);
}
function agent_step(c, a, d) {
  a.heat = Math.max(0, a.heat - 10 * d);
  const to = a.held || (a.at === 'home' ? '' : a.at);
  if (!alive(c, a.of)) return drop(c, a);
  if (to && !alive(c, to)) {
    // the kingdom is gone: prison doors stand open
    if (a.of === 'you') c.tell('spy_done', `${a.name} is home. There is nobody left to spy on in ${land(to)}.`, null, '', 1);
    return go_home(c, a);
  }
  if (a.held) {
    if (c.t < a.t1) return;
    if (a.of === 'you') c.tell('spy_caught', `Nobody has seen ${a.name} again since being jailed in ${land(to)}.`, null, 'bad', 1);
    return drop(c, a);
  }
  if (a.at === 'home') return;
  if (a.job) {
    // on a mission only its own chance counts, the one the page has shown
    a.day = c.t + DAY;
    return c.t >= a.t1 ? finish(c, a) : undefined;
  }
  if (c.t >= a.day) {
    a.day = c.t + DAY;
    if (c.rnd() * 100 < day_risk(c, a)) caught(c, a, 'watch');
  }
}
function look_round(c, a) {
  const net = net_of(c, a.of, a.at),
    open_letters = reads(c, a.of, a.at),
    lvl = net >= 40 ? 3 : 2;
  for (const id of a.near) if (holds(c, a.at, c.places.get(id))) intel_set(c, a.of, id, lvl, { by: 'spy' });
  if (!open_letters) return;
  for (const o of ops_of(c, a.at)) for (const id of (o.armies || []).slice(0, 6)) intel_set(c, a.of, id, 4, { by: 'spy' });
}
// Guards at home follow traces: skill 5 needs two days for a name
function follow(c, S, d) {
  const T = S.traces.find((x) => !x.name),
    skill = T && agents_of(c, 'you').reduce((n, a) => n + (a.at === 'home' && a.job?.what === 'guard' ? a.skill : 0), 0);
  if (!skill) return;
  T.work += skill * d;
  if (T.work < 10) return;
  T.name = T.by;
  prove(c, 'you', T.by, MISSIONS[T.what].war ? 'fire' : 'spy');
  net_add(c, T.by, 'you', -15);
  const had = T.what === 'gate' && use_gate(c, T.by, T.place);
  c.tell(
    'spy_caught',
    `The trace leads to ${land(T.by)}. ${lord(c, T.by)} paid for it.${had ? ' The gatekeeper is gone, the gate is safe.' : ''}`,
    c.places.get(T.place)?.p || null,
    'good',
    2,
  );
}
function tidy(c, S) {
  const now = (o) => {
    for (const k in o) if (o[k] <= c.t) delete o[k];
  };
  now(S.read);
  now(S.weak);
  now(S.alert);
  now(S.wait);
  S.gates = S.gates.filter((g) => g.until > c.t && c.places.get(g.place)?.owner !== g.of);
  S.ashes = S.ashes.filter((x) => {
    const pl = c.places.get(x.place);
    if (pl?.siege) pl.food_days = (pl.food_days || 0) * 0.65;
    return pl && !pl.siege && x.until > c.t;
  });
  S.proof = S.proof.filter((p) => c.t - p.t < PROOF);
  S.traces = S.traces.filter((x) => c.t - x.t < PROOF);
}
// A new age: many years have passed. Pupils take over, half of what was woven holds.
function new_faces(c, S) {
  S.age = age(c, 'you');
  for (const k in S.nets) S.nets[k] /= 2;
  for (const o of ['read', 'weak', 'alert']) S[o] = {};
  for (const o of ['gates', 'ashes', 'proof', 'traces', 'offer']) S[o] = [];
  S.agents = S.agents.filter((a) => !a.held);
  let n = 0;
  for (const a of S.agents) {
    const p = somebody(c, a.of, 1, 1);
    Object.assign(a, { name: p.name, sex: p.sex, face: p.face, skill: Math.max(3, a.skill - 1), heat: 0, won: 0 });
    if (a.at !== 'home') a.job = null;
    if (a.of === 'you') n++;
  }
  if (n) c.tell('spy_done', 'Your spies are old people now. Their pupils have taken over.', null, '', 1);
}

// ---------------------------------------------------------------- the kings
// How much he wants to know about you, 0..: his nature, his anger, his plans
function eager(c, id) {
  const l = king(c, id),
    on_me = l.goal?.to === 'you' && l.goal.kind !== 'friend';
  return (kingdom_of(c, id).n?.cunning ?? 0.5) + (on_me ? 0.4 : 0) + clamp(-rel(c, id, 'you').feel / 100, -0.5, 1) + (at_war(c, id, 'you') ? 0.4 : 0);
}
const WANTS = {
  conquer: ['gate', 'fire', 'whisper'],
  avenge: ['fire', 'gate', 'rob'],
  raid: ['rob', 'fire'],
  squeeze: ['rob', 'split', 'fire'],
  race: ['steal'],
  betray: ['gate', 'whisper'],
};
function king_step(c, S, id) {
  const l = king(c, id);
  if (!l.alive || !rel(c, id, 'you').met) return;
  const want = eager(c, id),
    a = S.agents.find((x) => x.of === id);
  if (!a) {
    const cost = 60 * purse(c, id);
    if (want < 0.75 || c.t < FIRST / 2 || l.gold < 2 * cost || S.wait[id] > c.t) return;
    if (S.agents.filter((x) => x.of !== 'you' && x.at === 'you' && !x.held).length >= CROWD) return;
    l.gold -= cost;
    const n = kingdom_of(c, id).n?.cunning ?? 0.5,
      b = enlist(c, id, somebody(c, id, 2 + Math.round(3 * n), 4 + Math.round(4 * n)));
    return post_to(c, b, 'you', seat(c, 'you'));
  }
  if (a.held || a.job) return;
  if (want < 0.4) return drop(c, a);
  if (a.at === 'home') return post_to(c, a, 'you', seat(c, 'you'));
  if (a.heat > 45) return;
  const net = net_of(c, id, 'you'),
    goal = l.goal?.to === 'you' || l.goal?.kind === 'race' ? WANTS[l.goal.kind] : null,
    list = (goal || ['steal', 'rob', 'split', 'whisper']).filter((k) => net >= MISSIONS[k].need && (k !== 'gate' || want > 1));
  if (list.length && c.t >= S.next && !harm_now(c)) {
    const what = list[Math.floor(c.rnd() * list.length)],
      g = aim_at(c, a, what, 'you', '', '');
    if (g.ok && odds_spy(c, a, what).n >= 30) return begin(c, a, what, g);
  }
  if (net >= MISSIONS.letters.need && !reads(c, id, 'you')) {
    const g = aim_at(c, a, 'letters', 'you', '', '');
    if (g.ok) begin(c, a, 'letters', g);
  }
}
const harm_now = (c) => all(c).some((a) => a.of !== 'you' && a.at === 'you' && a.job && MISSIONS[a.job.what].harm);
function begin(c, a, what, g) {
  const o = odds_spy(c, a, what);
  a.job = { what, p: o.n, r: o.fail, x: g.x, place: g.place };
  a.t0 = c.t;
  a.t1 = c.t + MISSIONS[what].time;
}

// ---------------------------------------------------------------- what opened letters tell
const GOAL = {
  spread: 'wants land that nobody holds',
  conquer: 'wants to conquer',
  raid: 'wants to raid',
  hold: 'wants peace and thick walls',
  race: 'puts everything into learning',
  avenge: 'wants revenge on',
  friend: 'looks for the friendship of',
  league: 'gathers a league against',
  squeeze: 'wants to stop the trade of',
  betray: 'smiles, and means to betray',
  free: 'wants to be free again',
  ship: 'builds the ship to the stars',
};
const AT = new Set(['conquer', 'raid', 'avenge', 'friend', 'league', 'squeeze', 'betray']);
const PLAN = {
  take: 'march on',
  siege: 'besiege',
  raid: 'raid',
  landing: 'land at',
  blockade: 'close off',
  bomb: 'bomb',
  strike: 'strike',
  relief: 'help',
  fort: 'guard',
  project: 'finish',
};
const ops_of = (c, id) => [...(c.ops?.values?.() || c.ops || [])].filter((o) => o.by === id && !o.result);
const whom = (c, id) => {
  if (id === 'you') return 'you';
  if (king(c, id)) return land(id);
  const pl = c.places.get(id);
  return pl ? (pl.owner === 'you' || known_place(c, id) ? pl.name : 'a place you do not know') : 'somebody';
};
// [{key, text}]: his goal, his plans, his friends. Empty when nobody reads his letters.
export function secrets_of(c, id) {
  const l = king(c, id),
    out = [];
  if (!l?.alive || !reads(c, 'you', id)) return out;
  const g = l.goal;
  out.push({
    key: 'goal',
    text: g && GOAL[g.kind] ? `${l.short} ${GOAL[g.kind]}${AT.has(g.kind) ? ' ' + whom(c, g.to) : ''}.` : `${l.short} has no plans for now.`,
  });
  for (const o of ops_of(c, id).slice(0, 3)) out.push({ key: 'plan', text: `Their men get ready to ${PLAN[o.kind] || 'go to'} ${whom(c, o.to)}.` });
  const f = allies(c, id).map((o) => whom(c, o));
  out.push({ key: 'friends', text: f.length ? `Sworn friends: ${f.join(', ')}.` : 'No sworn friends.' });
  return out;
}

// ---------------------------------------------------------------- orders
const sell_price = (c, a) => Math.floor(Math.min(0.5 * (king(c, a.of)?.gold || 0), ransom_price(c, a)));
const poor = (n) => no(`That costs ${n} gold.`);

export const SPIES_ops = {
  weight: { spy: 2 },
  spy(c, cmd, by) {
    if (!c.full) return no('Not in this valley.');
    const { what } = cmd,
      G = chest(c, by),
      a = all(c).find((x) => x.id === cmd.id);
    if (typeof what !== 'string') return no('What should they do?');
    if (what === 'hire') {
      if (by !== 'you') return no('Kings find their own people.');
      const o = c.spies?.offer?.find((x) => x.id === cmd.id),
        have = agents_of(c, 'you').length,
        room = spy_places(c);
      if (!room) return no('Nobody knows such people yet. Build a tavern.');
      if (have >= room) return no(`You can keep ${room} ${room === 1 ? 'spy' : 'spies'} in this age.`);
      if (!o) return no(c.spies?.offer?.length ? 'Choose one of them.' : 'Nobody is looking for such work today.');
      const gold = hire_price(c, o.skill);
      if (G.gold < gold) return { ...poor(gold), cost: { gold } };
      return {
        ok: true,
        cost: { gold },
        detail: { skill: o.skill, name: o.name },
        act() {
          G.gold -= gold;
          const n = enlist(c, 'you', o);
          c.spies.offer = [];
          c.spies.offer_t = c.t + DAY;
          return { id: n.id };
        },
      };
    }
    if (what === 'sell' || what === 'free') {
      if (!a || a.held !== by || a.of === by) return no('Nobody like that sits in your prison.');
      const n = what === 'sell' ? sell_price(c, a) : 0;
      if (what === 'sell' && n < 1) return no(`${lord(c, a.of)} has no gold to pay with.`);
      return {
        ok: true,
        detail: { gold: n, line: n ? `${lord(c, a.of)} pays ${n} gold.` : 'They like you 6 more.' },
        act() {
          if (n) {
            king(c, a.of).gold -= n;
            G.gold += n;
          } else feel_add2(c, a.of, by, 'freed', 'Sent a prisoner home', 6);
          drop(c, a);
        },
      };
    }
    if (!a || a.of !== by) return no('That spy is not yours.');
    if (what === 'dismiss') {
      return { ok: true, detail: { line: a.held ? `Nobody will ask for ${a.name} again.` : `${a.name} leaves for good.` }, act: () => drop(c, a) };
    }
    if (what === 'ransom') {
      if (!a.held) return no(`${a.name} is free.`);
      const gold = ransom_price(c, a);
      if (at_war(c, by, a.held)) return no('They won’t ransom anyone during a war. Try a swap.');
      if (G.gold < gold) return { ...poor(gold), cost: { gold } };
      return {
        ok: true,
        cost: { gold },
        detail: { line: `${a.name} comes home.` },
        act() {
          G.gold -= gold;
          chest(c, a.held).gold += gold;
          go_home(c, a);
        },
      };
    }
    if (what === 'swap') {
      if (!a.held) return no(`${a.name} is free.`);
      const b = all(c).find((x) => x.of === a.held && x.held === by);
      if (!b) return no(`You hold nobody from ${land(a.held)}.`);
      return {
        ok: true,
        detail: { line: `${a.name} for ${b.name}.` },
        act() {
          go_home(c, a);
          drop(c, b);
        },
      };
    }
    if (a.held) return no(`${a.name} sits in a prison in ${land(a.held)}.`);
    if (what === 'home') {
      if (a.at === 'home') return no(`${a.name} is at home.`);
      return { ok: true, detail: { line: 'The net there shrinks by 2 a day.' }, act: () => go_home(c, a) };
    }
    if (what === 'guard') {
      if (a.at === 'home' && a.job) return no(`${a.name} is on guard.`);
      return {
        ok: true,
        detail: {
          line: MISSIONS.guard.line,
          rows: [
            { text: 'Foreign spies fail more often', n: 5 * a.skill },
            { text: 'They are caught more often', n: 6 * a.skill },
          ],
        },
        act() {
          go_home(c, a);
          a.job = { what: 'guard', p: 100, r: 0, x: '', place: '' };
        },
      };
    }
    if (!Object.hasOwn(MISSIONS, what) && what !== 'send') return no('Nobody knows that mission.');
    const to = cmd.to || (a.at !== 'home' ? a.at : '');
    if (!to || to === by || !(to === 'you' || king(c, to))) return no('To which kingdom?');
    if (!alive(c, to)) return no('That kingdom is gone.');
    if (!rel(c, by, to).met) return no('You have not met them yet.');
    if (what === 'send' || (what === 'watch' && a.at !== to)) {
      const pl = cmd.place ? c.places.get(cmd.place) : seat(c, to);
      if (!holds(c, to, pl)) return no('That place is not theirs.');
      if (by === 'you' && !known_place(c, pl.id) && cmd.place) return no('You do not know that place.');
      if (a.at === to && a.place === pl.id) return no(`${a.name} is there.`);
      const day = Math.round((6 * a.skill * perk(c, by, 'spy')) / 5);
      return {
        ok: true,
        detail: {
          line: `Watches around ${spot(c, pl)}. The net grows by ${day} a day.`,
          net: Math.round(net_of(c, by, to)),
          risk: day_risk(c, { ...a, at: to }),
        },
        act: () => post_to(c, a, to, pl),
      };
    }
    if (a.at !== to) return no(`Send ${a.name} to ${land(to)} first.`);
    if (what === 'watch') {
      if (!a.job) return no(`${a.name} is watching.`);
      return { ok: true, detail: { line: 'Stops the mission and only watches.' }, act: () => void (a.job = null) };
    }
    const M = MISSIONS[what],
      net = Math.floor(net_of(c, by, to));
    if (a.job) return no(`${a.name} is busy: ${MISSIONS[a.job.what].name.toLowerCase()}.`);
    if (net < M.need) return { ...no(`The net there is ${net}. This needs ${M.need}.`), detail: { net, need: M.need } };
    const g = aim_at(c, a, what, to, cmd.place, cmd.x);
    if (!g.ok) return g;
    if (by !== 'you' && to === 'you' && M.harm && (c.t < (c.spies.next ?? FIRST) || harm_now(c))) return no('Not now.');
    const o = odds_spy(c, a, what, to);
    return {
      ok: true,
      why: `${o.n} in 100`,
      detail: {
        chance: o.n,
        rows: o.rows,
        caught: Math.round(((100 - o.n) * o.fail) / 100), // of 100 tries, so many end in prison
        caught_rows: o.fail_rows,
        feel: -M.feel,
        war: !!M.war,
        time: M.time,
        net,
        need: M.need,
        line: g.line,
        place: g.place,
        x: g.x,
      },
      act: () => begin(c, a, what, g),
    };
  },
};

// For the page: everything about your spies in plain rows
export function spies_view(c) {
  return {
    room: spy_places(c),
    guard: guard_of(c, 'you'),
    offer: (c.spies?.offer || []).map((o) => ({ ...o, gold: hire_price(c, o.skill) })),
    agents: agents_of(c, 'you').map((a) => ({
      id: a.id,
      name: a.name,
      sex: a.sex,
      face: a.face,
      skill: a.skill,
      at: a.at,
      place: a.place,
      job: a.held ? 'prison' : a.job?.what || (a.at === 'home' ? '' : 'watch'),
      left: a.held || a.job?.p < 100 ? Math.max(0, a.t1 - c.t) : 0,
      chance: a.job?.p ?? 0,
      heat: Math.round(a.heat),
      held: a.held,
      risk: a.at === 'home' || a.held ? 0 : day_risk(c, a),
    })),
    nets: [...c.lords.keys()].filter((id) => net_of(c, 'you', id) >= 1).map((id) => ({ id, n: Math.floor(net_of(c, 'you', id)) })),
    prison: all(c)
      .filter((a) => a.held === 'you')
      .map((a) => ({ id: a.id, of: a.of, name: a.name, sex: a.sex, face: a.face, skill: a.skill, gold: sell_price(c, a) })),
    traces: traces_of(c),
  };
}

// ---------------------------------------------------------------- a sensible next order
const AIMS = { watch: ['letters'], steal: ['steal', 'rob', 'letters'], harm: ['gate', 'fire', 'whisper', 'split', 'letters'] };
export function next_spy(c, aim = 'watch', least = 50) {
  const gold = chest(c, 'you').gold,
    A = agents_of(c, 'you'),
    can = (cmd) => ({ cmd: { do: 'spy', ...cmd }, o: SPIES_ops.spy(c, cmd, 'you') }),
    first = (L) => L.find((x) => x.o.ok)?.cmd || null;
  for (const a of A)
    if (a.held) {
      const cmd = first([can({ what: 'swap', id: a.id }), can({ what: 'ransom', id: a.id })]);
      if (cmd && (cmd.what === 'swap' || gold > 2.5 * ransom_price(c, a))) return cmd;
    }
  const best = [...(c.spies?.offer || [])].filter((o) => gold > 2.5 * hire_price(c, o.skill)).sort((a, b) => b.skill - a.skill)[0],
    hire = best && first([can({ what: 'hire', id: best.id })]);
  if (hire) return hire;
  // the ruler who likes you least, somebody else for each spy
  const goals = [...c.lords.keys()]
    .filter((id) => alive(c, id) && rel(c, 'you', id).met && !A.some((a) => a.at === id))
    .sort((a, b) => rel(c, a, 'you').feel - rel(c, b, 'you').feel || (a < b ? -1 : 1));
  for (const a of A) {
    if (a.held || a.job) continue;
    if (a.at === 'home') {
      const guarded = A.some((b) => b.job?.what === 'guard');
      if (!guarded && (A.length > 1 || c.spies.traces?.some((x) => !x.name))) return { do: 'spy', what: 'guard', id: a.id };
      if (goals[0]) return first([can({ what: 'send', id: a.id, to: goals[0] })]);
      continue;
    }
    if (a.heat > 40) continue;
    for (const what of AIMS[aim] || AIMS.watch) {
      if (MISSIONS[what].war && !at_war(c, 'you', a.at)) continue; // no reason for war out of nothing
      const x = can({ what, id: a.id });
      if (x.o.ok && x.o.detail.chance >= least) return x.cmd;
    }
  }
  return null;
}
const STYLE = { diplomat: 'watch', slow: 'watch', builder: 'steal', steady: 'steal', delegator: 'watch', raider: 'harm', gambler: 'harm' };
export function bot_spies(c, style = 'steady') {
  const cmd = next_spy(c, STYLE[style] || 'steal', style === 'gambler' ? 25 : 45);
  return cmd ? c.do(cmd) : null;
}

on_slot('spy_step', spy_step);
