// Leaders in a running battle: what a hero does for the men near him, his one great deed (key B), and the duel of two leaders (docs/full/war.md 8.4).
// Only in fights with a plan. fame.js says who leads (lead_of); field.js calls leaders_step once a second.
//   sides[s].hero = { id: figure, who, name, level, role, traits: [], call: 0 | 1 }     b.heroes[s][figure] = { i, level, state, who, name, role, traits }
//   hero_button(b, s) -> { id: 'hero', name, words, key: 'B', ok, why, left, good } or null when nobody leads
//   b.order({ do: 'power', power: 'hero' }, s)   the deed
//   b.order({ do: 'duel' }, s)          call their leader out · { do: 'duel', a: 0 | 1 } answers when he calls yours (the moment 'duel': 0 fight, 1 refuse)
//   events: { e: 'duel', what: 'call' | 'meet' | 'fight' | 'blow' | 'end' | 'refuse' | 'off', side, name, foe, p } · { e: 'hero_deed', role, side, name, p }
//   b.duels = [{ t, by, win, names: [ours, theirs], who: [], dead }]; win -1 = refused, by side `no`
import { role_of } from './units.js';
import { smoke } from './ranged.js';

const V = (x, y) => ({ x, y }),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const DUEL = {
  from: 15, // seconds before anybody calls
  near: { field: 42, storm: 12 },
  meet: 25, // seconds to reach each other
  touch: 3,
  room: 3.5, // tiles that the others keep away
  secs: [12, 8],
  lose: 0.25,
  win: 0.15,
  refuse: 0.08,
};
// Is the marshal of side s in this fight? Changes nothing.
export function marshal_at(c, f, s) {
  const m = c.lords.get(f.owner[s])?.marshal;
  if (!m || m.state !== 'free') return null;
  const here = (m.army && f.a?.[s]?.includes(m.army)) || (s === 0 && f.kind === 'storm' && m.place && m.place === f.place);
  return here ? m : null;
}
const NEAR = 15,
  FLEE = 4, // M.FLEE, DIE of battle.js
  DIE = 10,
  no = (why) => ({ ok: false, why });

export const DEEDS = {
  captain: ['Stand with me', 'Nobody near runs for 15 seconds.'],
  builder: ['Mend it now', 'Every engine is whole again.'],
  scout: ['I see them', 'Shows all hidden enemies.'],
  rider: ['Ride again', 'Horses are fresh and strike harder for 15 seconds.'],
  gunner: ['All at once', 'All guns fire together.'],
  engineer: ['Smoke on us', 'Hides all your men for 20 seconds.'],
};

const on_field = (b, h) => !!h && h.state === 'well' && b.act[h.i] < DIE && b.mode[h.i] !== FLEE;
const leaders = (b, s) => Object.values(b.heroes[s]).filter((h) => on_field(b, h));
export const leader = (b, s) => leaders(b, s).find((h) => h.who) || null;
const at = (b, h) => V(b.px[h.i], b.py[h.i]),
  has = (h, t) => !!h.traits?.includes(t),
  life = (b, h) => clamp(b.hp[h.i] / Math.max(1, h.full || b.hp[h.i]), 0, 1),
  own = (b, s) => b.groups.filter((g) => g.side === s && g.alive > 0 && g.state !== 'rout' && !g.quit),
  around = (b, s, h) => own(b, s).filter((g) => dist(g.p, at(b, h)) < NEAR),
  spirit = (b, s, n) => {
    for (const g of own(b, s)) g.nerve = clamp(g.nerve + n, 0.02, 1);
  };

// Their nature, once, when they come onto the field.
function arrive(b, s, h) {
  h.seen = 1;
  if (has(h, 'tough')) b.hp[h.i] *= 1.2;
  h.full = b.hp[h.i];
  h.left = has(h, 'patient') ? 2 : 1;
  if (has(h, 'lucky')) h.luck = 0.1; // read by field.js when he falls
  if (has(h, 'loved')) spirit(b, s, 0.05);
  if (has(h, 'sworn')) spirit(b, s, 0.1); // your nemesis (power/nemesis.js); his card says so
  if (has(h, 'feared')) spirit(b, 1 - s, -0.03);
  const p = b.minds[s]?.plan;
  if (p && has(h, 'careful')) p.leave = Math.max(p.leave ?? 0, 0.45);
  if (p && has(h, 'proud')) p.leave = 0;
}

const horse = (g) => !g.engine && ['shock', 'raider'].includes(role_of(g.kind)),
  gun = (g) => ['gun', 'siege'].includes(role_of(g.kind)),
  steel = (b, g) => g.men.length > 0 && b.u_body[b.kind[g.men[0]]] >= 2;
function passive(b, s, h) {
  if (h.role === 'rider') {
    for (const g of around(b, s, h)) if (horse(g) && !(g.boost?.until > b.t)) b.boost(g, 1.1, 1.5);
  } else if (h.role === 'gunner') {
    for (const g of around(b, s, h)) if (gun(g)) g.aimed = b.t + 1.5; // ranged.js: shells land twice as near
  } else if (h.role === 'engineer') {
    for (const g of own(b, s))
      if (steel(b, g)) for (const i of g.men) if (b.act[i] < DIE) b.hp[i] = Math.max(b.hp[i], Math.min(b.u_hp[b.kind[i]], b.hp[i] * 1.005));
  }
  if (h.firm > b.t) for (const g of around(b, s, h)) if (g.state !== 'back') g.nerve = Math.max(g.nerve, 0.4 * (g.nerve0 || 0.6));
}

// ---------------------------------------------------------------- the great deed
const hurt_engines = (b, s) => b.engines.filter((e) => b.groups[e.group]?.side === s && e.state !== 'dead' && e.hp < e.hp_max * 0.6);
const WHEN = {
  captain: (b, s, h) => around(b, s, h).some((g) => g.mood > 0 && g.busy > 0.1),
  builder: (b, s) => hurt_engines(b, s).length > 0,
  scout: (b, s) => own(b, 1 - s).some((g) => g.hid),
  rider: (b, s) => own(b, s).some((g) => horse(g) && g.tired > 0.4),
  gunner: (b, s) => b.t > 20 && own(b, s).some((g) => gun(g) && g.busy < 0.1) && own(b, 1 - s).some((g) => g.busy > 0.2),
  engineer: (b, s) => own(b, s).filter((g) => (g.pin || 0) > 0.5).length > 1,
};
const NEEDS = {
  builder: [(b, s) => b.engines.some((e) => b.groups[e.group]?.side === s && e.state !== 'dead' && e.hp < e.hp_max), 'No engine is damaged.'],
  rider: [(b, s) => own(b, s).some(horse), 'No riders are left.'],
  gunner: [(b, s) => own(b, s).some(gun), 'You have no guns here.'],
  scout: [(b, s) => own(b, 1 - s).some((g) => g.hid), 'Nobody is hidden here.'],
};
const DO = {
  captain(b, s, h) {
    h.firm = b.t + 15;
    for (const g of around(b, s, h)) if (g.state === 'back') b.rally(g);
  },
  builder(b, s) {
    for (const e of b.engines) if (b.groups[e.group]?.side === s && e.state !== 'dead') e.hp = e.hp_max;
  },
  scout(b, s) {
    for (const g of own(b, 1 - s)) g.hid = false;
  },
  rider(b, s) {
    for (const g of own(b, s))
      if (horse(g)) {
        g.tired = 0;
        g.pin = 0;
        b.boost(g, 1.25, 15);
      }
  },
  gunner(b, s) {
    for (const g of own(b, s)) if (gun(g)) for (const i of g.men) b.cool[i] = b.t;
  },
  engineer(b, s) {
    for (const g of own(b, s)) smoke(b, g.p, 9, 20);
  },
};
export function hero_button(b, s) {
  const h = b.heroes && leader(b, s),
    D = h && DEEDS[h.role];
  if (!D) return null;
  const N = NEEDS[h.role],
    why = !(h.left > 0) ? 'Done already in this fight.' : b.duel?.stage === 'fight' ? 'Not in the middle of a duel.' : N && !N[0](b, s) ? N[1] : '';
  return {
    id: 'hero',
    who: h.who,
    by: h.name,
    name: D[0],
    words: D[1],
    key: 'B',
    ok: !why,
    why,
    left: h.left || 0,
    good: !why && !!WHEN[h.role](b, s, h),
  };
}
export function hero_deed(b, s) {
  const q = hero_button(b, s);
  if (!q) return no('Nobody leads them here.');
  if (!q.ok) return no(q.why);
  const h = leader(b, s);
  h.left--;
  DO[h.role](b, s, h);
  b.events.push({ e: 'hero_deed', role: h.role, side: s, name: h.name, p: at(b, h) });
  return { ok: true, why: '' };
}

// ---------------------------------------------------------------- the duel
export const duel_chance = (b, a, z) =>
  clamp(
    0.5 +
      0.06 * (a.level - z.level) +
      0.25 * (life(b, a) - life(b, z)) +
      0.12 * (has(a, 'blade') - has(z, 'blade')) +
      0.05 * (has(a, 'bold') - has(z, 'bold')),
    0.08,
    0.92,
  );
const say = (b, what, side, more = {}) => {
  const [h, z] = [b.duel?.h?.[side], b.duel?.h?.[1 - side]];
  b.events.push({ e: 'duel', what, side, name: h?.name || '', foe: z?.name || '', p: h ? at(b, h) : null, ...more });
};
const alone = (b, h) => {
  const g = b.groups[b.group[h.i]];
  return g && g.kind.startsWith('hero_') && !g.quit ? g : null;
};
// Why side s cannot call the other leader out now, or ''. Changes nothing.
function no_call(b, s, h) {
  if (!h[s]) return 'You have nobody here to fight him.';
  if (!h[1 - s]) return 'No leader of theirs is on the field.';
  if (b.duel) return 'They are at it already.';
  if (b.duels?.length) return 'One duel in a fight is enough.';
  if (!alone(b, h[0]) || !alone(b, h[1])) return 'They cannot come to each other.';
  const far = dist(at(b, h[0]), at(b, h[1]));
  if (far > (b.home ? DUEL.near.storm : DUEL.near.field)) return `${h[1 - s].name} is too far away.`;
  const mind = b.minds[1 - s];
  if (!mind?.plan || !mind.duel_ask) return 'Nobody answers.';
  return '';
}
// For the page: { name, foe, odds (tenths), ok, why } while both leaders stand on the field, else null.
export function duel_button(b, s) {
  const h = b.heroes && [0, 1].map((x) => leader(b, x));
  if (!h?.[0] || !h[1] || b.duels?.length || b.duel) return null;
  const why = b.t < 5 ? 'Not before they have formed up.' : no_call(b, s, h);
  return { name: h[s].name, foe: h[1 - s].name, odds: Math.round(duel_chance(b, h[s], h[1 - s]) * 10), ok: !why, why };
}
// Side s calls the other leader out. '' = it stands, else why not.
function call(b, s) {
  const h = [0, 1].map((x) => leader(b, x)),
    why = no_call(b, s, h);
  if (why) return why;
  const mind = b.minds[1 - s];
  const p = duel_chance(b, h[1 - s], h[s]),
    best = has(h[1 - s], 'proud') || p >= (has(h[1 - s], 'careful') ? 0.5 : 0.4) ? 0 : 1;
  if (!mind.duel_ask(best, { text: `${h[s].name} calls ${h[1 - s].name} out.`, p: at(b, h[1 - s]), odds: Math.round(p * 20) * 5 }))
    return 'They have no ear for that now.';
  b.duel = { stage: 'ask', by: s, h, t: b.t };
  say(b, 'call', s);
  return '';
}
// Your word: a call, or the answer to one.
export function duel_order(b, s, o) {
  const q = b.minds[s]?.now;
  if (q?.id === 'duel') return b.minds[s].answer('duel', o.a ? 1 : 0);
  if (o.a !== undefined) return no('Nobody has called anybody out.');
  if (b.t < 5) return no('Not before they have formed up.');
  const why = call(b, s);
  return why ? no(why) : { ok: true, why: '' };
}
// From general.js, when side s has answered. a: 0 fight, 1 refuse
export function duel_answer(b, s, a) {
  const D = b.duel;
  if (D?.stage !== 'ask') return;
  if (a) {
    spirit(b, s, -DUEL.refuse);
    note(b, -1, { no: s });
    say(b, 'refuse', s);
    b.duel = null;
    return;
  }
  D.stage = 'meet';
  D.t = b.t;
  for (const x of [0, 1]) {
    const g = alone(b, D.h[x]),
      e = alone(b, D.h[1 - x]);
    if (!g || !e || !on_field(b, D.h[x])) return off(b);
    const was = b._mind;
    b._mind = true;
    g.by = '';
    b.order({ do: 'attack', group: e.id, groups: [g.id], auto: true }, x);
    b._mind = was;
    D.led ||= [];
    D.led[x] = g.id;
    g.by = 'you'; // no general tells him anything until it is over
  }
  say(b, 'meet', D.by);
}
function note(b, win, more = {}) {
  const D = b.duel;
  (b.duels ||= []).push({ t: Math.round(b.t), by: D.by, win, names: D.h.map((h) => h.name), who: D.h.map((h) => h.who), dead: false, ...more });
}
function free(b, D) {
  const was = b._mind;
  b._mind = true;
  for (const x of [0, 1]) {
    const g = b.groups[D.led?.[x]];
    if (!g) continue;
    g.by = '';
    if (g.alive > 0 && g.state !== 'rout' && !g.quit) b.minds[x]?.joined?.([g]);
  }
  b._mind = was;
}
function off(b) {
  say(b, 'off', b.duel.by);
  const D = b.duel;
  b.duel = null;
  free(b, D);
}
// Nobody else touches the two, and they not each other but by the rules below. Asked by field.hurt.
export const sworn = (b, i) => {
  const D = b.duel;
  return !!D && D.stage !== 'ask' && (D.h[0].i === i || D.h[1].i === i);
};
function duel_step(b) {
  const D = b.duel;
  if (!D) return;
  if (D.h.some((h) => !on_field(b, h))) return D.stage === 'ask' ? void (b.duel = null) : off(b);
  if (D.stage === 'ask') {
    if (b.minds[1 - D.by]?.now?.id !== 'duel') b.duel = null;
    return;
  }
  const [p, q] = D.h.map((h) => at(b, h)),
    far = dist(p, q),
    mid = V((p.x + q.x) / 2, (p.y + q.y) / 2);
  // the others make room, and the two press through to each other
  for (const j of b._around(mid, DUEL.room)) if (D.h[0].i !== j && D.h[1].i !== j) b.knock(j, mid.x, mid.y, 0.9);
  if (far > DUEL.touch * 0.6 && far < 14)
    D.h.forEach((h, x) =>
      b.thrown.push({ i: h.i, x: ((x ? p.x - q.x : q.x - p.x) / far) * 0.22, y: ((x ? p.y - q.y : q.y - p.y) / far) * 0.22, n: 5 }),
    );
  if (D.stage === 'meet') {
    if (far > DUEL.touch) return b.t - D.t > DUEL.meet ? off(b) : undefined;
    D.stage = 'fight';
    D.t = b.t;
    D.end = b.t + DUEL.secs[0] + DUEL.secs[1] * b.rnd();
    D.win = b.rnd() < duel_chance(b, D.h[0], D.h[1]) ? 0 : 1;
    D.hp = D.h.map((h) => b.hp[h.i]);
    say(b, 'fight', D.by);
    return;
  }
  const k = clamp((b.t - D.t) / (D.end - D.t), 0, 1);
  for (const x of [0, 1]) b.hp[D.h[x].i] = D.hp[x] * (1 - k * (x === D.win ? 0.35 : 0.65));
  say(b, 'blow', Math.floor(b.t) % 2);
  if (k < 1) return;
  const w = D.win,
    z = D.h[1 - w];
  say(b, 'end', w);
  note(b, w);
  b.duel = null;
  b.hurt(z.i, 1e6, 'a duel'); // field.js: three in ten are dead, the others are carried off
  b.duels.at(-1).dead = z.state === 'dead';
  spirit(b, 1 - w, -(DUEL.lose - 0.12)); // the fall of a leader itself has cost them .12
  spirit(b, w, DUEL.win);
  free(b, D);
}

// ---------------------------------------------------------------- once a second
export function leaders_step(b) {
  if (b.over !== '' || !b.heroes) return;
  for (const s of [0, 1])
    for (const h of leaders(b, s)) {
      if (!h.seen) arrive(b, s, h);
      passive(b, s, h);
    }
  duel_step(b);
  for (const s of [0, 1]) {
    const led = s === b.you && b.led_, // you have taken the field yourself: the call is yours, and the deed too if you are quick
      x = leader(b, s);
    if (x && Math.floor(b.t) % 3 === s) {
      x.due = hero_button(b, s)?.good ? (x.due || 0) + 1 : 0;
      if (x.due > (led ? 4 : 0)) hero_deed(b, s);
    }
    if (led) continue;
    const h = !b.duel && !b.duels?.length && b.t > DUEL.from && Math.floor(b.t) % 5 === s && leader(b, s);
    if (h && b.sides[s].hero?.call && life(b, h) > 0.6 && !(b.home && s === 0)) call(b, s);
  }
}
