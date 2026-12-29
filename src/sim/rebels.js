// What happens in a place that has had enough, and in one that waits for you. docs/full/world.md 9.4, 9.5; how a place is held is hold.js.
//   whispers (calm under 35, only to be seen) -> a camp in the woods (under 20) -> the day before (under 15 for a day) -> they rise
//   low_yours(c, pl, dt)     from calm_step: counts the days under 15. Never sooner than 240 s after the news that names their leader
//   rebels_step(c, dt)       every ten seconds, from camp_step: camps, hearts, uprisings that were called
//   rising_end(c, f, win)    from campaign._finish when f.rising: 1 = against you, 2 = for you
//   stage_of(c, pl)          0 quiet, 1 whispers, 2 a camp, 3 the day before, 4 they fight: what the land shows (view/camps.js)
//   heart_on(c, pl)          they would rather have you back
//   {do:'talk_camp', id | place, offer: 'gold' | 'ways' | 'village' | 'free' | 'who'}    {do:'uprising', place}
// c.camps = [{ id, region, place, x, y, men, name, t, day, owner, army, paid?, known?, asked? }]. A camp against you is an army of the owner 'rebels' as well.
// On a place: mine_t = since when it is yours; heart, heart_until; eve = { t, name, sex, men, with: [ids], asked }; leader = { name, sex, t, wait };
//   beaten = { n, t } men of a camp you scattered; camp_t, bribes, fear_t, call = { t }.
import { Defs } from './defs.js';
import { REBEL } from './leaf.js';
import { reveal } from './fog.js';
import { cost_of_age } from './eras.js';
import { REGIONS } from './lands.js';
import { count } from './city.js';
import { power } from './lords.js';
import { pick_kind } from './units.js';
import { KINGDOMS } from './power/kingdoms.js';
import { CALM, heir_of, risen, seat_of } from './power/realms.js';
import { feel_add2, faith_add } from './power/relations.js';
import { crown_again } from './power/turn.js';
import { at_war } from './power/wars.js';
import { add_source, words_for, words_used } from './pace.js';
import { ask_player, add_ask } from './decide.js';
import { power_event } from './slots.js';
import { other_seat } from './seat.js';
import { intel_set } from './intel.js';
import { join_pool } from './council/members.js';
import { army_new, vet_move } from './war.js';

const DAY = Defs.CITY.day,
  YEAR = DAY * Defs.CITY.season * 4,
  WHISPER = 35,
  CAMP = 20,
  JOIN = 30, // neighbours that rise with them
  NEAR = 90,
  ALONE = 6 * DAY, // one rising in a region in so long
  FRESH = 2 * DAY, // nobody rises so soon after you came
  HEART = 6 * DAY,
  CALL = { calm: 40, near: 60, gold: 80 },
  CAMPS = 3, // against you at one time
  AFTER = 3 * DAY, // before the same place camps again
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  V = (x, y) => ({ x, y }),
  no = (why) => ({ ok: false, why }),
  men_text = (n) => `${n} ${n === 1 ? 'man' : 'men'}`,
  era = (c) => cost_of_age(c.age_of('you')),
  yours = (c) => c._list().filter((q) => q.owner === 'you' && q.kind !== 'site'),
  fight_at = (c, pl) => c.fights.some((f) => f.place === pl.id);

export const heart_on = (c, pl) => pl.heart === 'you' && c.t < (pl.heart_until || 0);
const camp_of = (c, pl) => (c.camps || []).find((k) => k.place === pl.id);
export function stage_of(c, pl) {
  if (!c.full || !pl.owner || pl.kind === 'site') return 0;
  if (c.fights.some((f) => f.rising && f.place === pl.id)) return 4;
  if (pl.eve || pl.call) return 3;
  if (camp_of(c, pl)) return 2;
  return (pl.calm ?? 100) < WHISPER ? 1 : 0;
}

// ---------------------------------------------------------------- who they are
function soldiers(c, pl, n) {
  const own = c.lords.has(pl.folk_of) ? pl.folk_of : 'you',
    line = pick_kind(c, own, 'line') || 'spear',
    shot = pick_kind(c, own, 'shot') || 'archer',
    a = Math.max(1, Math.round(n * 0.65)),
    u = { [line]: a };
  if (n - a > 0) u[shot] = (u[shot] || 0) + Math.round(n - a);
  return u;
}
function leader(c, pl) {
  const L = pl.leader;
  if (L?.free && c.rnd() < 0.5) return { name: L.name, sex: L.sex, again: 1 };
  const sex = c.rnd() < 0.5 ? 'm' : 'f';
  return { name: c.pick((KINGDOMS[pl.folk_of] || KINGDOMS[c.me]).names[sex]), sex };
}
// Those who rise: a third of the people, without the ones you drove out of the woods.
function rising_men(c, pl) {
  const B = pl.beaten && c.t - pl.beaten.t < ALONE ? pl.beaten.n : 0;
  return Math.max(4, Math.round((pl.people || 28) * 0.35) - B);
}
function band(c, owner, name, p, units) {
  const id = c.next++,
    a = {
      ...{ id, owner, name, units, engines: {}, making: null, plans: [], hero: '', p: V(p.x, p.y), q: V(p.x, p.y), path: [] },
      order: { do: 'camp', place: '', p: V(p.x, p.y), wish: 1 },
      ...{ food: 6, camp: true, fight: 0, speed: 1.6, seen: true, heard: 1, warned: '', warned_t: 0, hold: 0, safe: 0, follow: 0, join: 0 },
      ...{ loot: null, from: '', vet: {}, names: {}, fame: {}, supply: 1, fed: 0.5 },
    };
  army_new(a);
  if (owner === 'you') a.back ??= null;
  c.armies.set(id, a);
  return a;
}

// ---------------------------------------------------------------- the camp
// The thickest wood between 9 and 20 tiles outside the place, where a man can walk to.
function wood(c, pl) {
  const L = c.land,
    nav = L.ways(),
    on = nav.reach(L.bridge),
    turn = c.rnd() * 6.28;
  let best = null,
    most = -1;
  for (const r of [10, 14, 18])
    for (let i = 0; i < 12; i++) {
      const g = turn + i * 0.5236,
        d = (pl.rim || 13) + r,
        p = V(Math.round(pl.p.x + Math.sin(g) * d), Math.round(pl.p.y + Math.cos(g) * d)),
        t = L.tile(p);
      if (Math.max(Math.abs(p.x), Math.abs(p.y)) > L.HALF - 8 || t < 0 || !nav.walkable(t) || !on[t]) continue;
      if (c._list().some((q) => q !== pl && dist(q.p, p) < (q.rim || 13) + 8)) continue;
      const n = L.trees_near(p, 9).length;
      if (n > most) {
        most = n;
        best = p;
      }
    }
  return best;
}
function camp_begin(c, pl) {
  const p = wood(c, pl);
  pl.camp_t = c.t;
  if (!p) return;
  const gone = Math.ceil((pl.people || 0) * 0.04),
    mine = pl.owner === 'you',
    who = leader(c, pl),
    k = {
      id: c.next++,
      region: pl.region,
      place: pl.id,
      x: p.x,
      y: p.y,
      men: Math.max(8, 4 + 2 * gone),
      name: who.name,
      t: c.t,
      day: c.t,
      owner: pl.owner,
      army: 0,
    };
  k.left = pl.people > 12 ? gone : 0; // no more can come back than left
  if (k.left) pl.people -= gone;
  if (mine) {
    reveal(c, p, 8); // the smoke is seen from the place; without it the line below would never reach you
    k.army = band(c, 'rebels', `Rebels of ${pl.name}`, p, soldiers(c, pl, k.men)).id;
    const king = c.lords.get(pl.folk_of);
    if (king?.alive && at_war(c, king.id, 'you')) k.paid = king.id;
    c.tell(
      'warn',
      `Fires in the wood near ${pl.name}. ${men_text(k.men)} have left their homes and follow ${k.name}. Talk to them, or drive them out.`,
      p,
      'warn',
      1,
    );
  } else c.tell('lords', `In the wood near ${pl.name} they drink to your health. They want you back.`, pl.p, 'good', 1);
  c.camps.push(k);
}
function camp_end(c, k) {
  const i = c.camps.indexOf(k);
  if (i >= 0) c.camps.splice(i, 1);
  const a = c.armies.get(k.army);
  if (a && !a.fight) c.armies.delete(a.id);
}
// They go back to their houses
function go_home(c, pl, k) {
  if (!k) return;
  pl.people = (pl.people || 0) + Math.min(Math.round(k.men / 2), k.left ?? Infinity);
  camp_end(c, k);
}
function camps_look(c) {
  for (const k of [...c.camps]) {
    const pl = c.places.get(k.place),
      a = c.armies.get(k.army);
    if (k.army && !a) {
      // somebody drove them out
      camp_end(c, k);
      if (pl?.owner !== 'you') continue;
      pl.beaten = { n: k.men, t: c.t };
      if (!pl.eve) pl.low = 0;
      pl.calm = Math.min(100, pl.calm + 4);
      c.tell('rule', `The camp near ${pl.name} is empty. If they rise now, ${men_text(k.men)} fewer will come.`, V(k.x, k.y), 'good', 1);
      continue;
    }
    if (a?.fight) continue;
    if (!pl || pl.owner !== k.owner) {
      camp_end(c, k);
      continue;
    }
    if (a) {
      k.x = a.p.x;
      k.y = a.p.y;
      k.men = count(a.units);
    }
    if (pl.calm >= JOIN && !pl.eve) {
      go_home(c, pl, k);
      if (k.owner === 'you') c.tell('rule', `The fires near ${pl.name} are out. The men have gone home.`, V(k.x, k.y), 'good', 1);
      continue;
    }
    // more come every day
    if (c.t - k.day >= DAY) {
      k.day = c.t;
      const n = Math.min(Math.ceil(k.men * 0.12), Math.floor((pl.people || 0) * 0.25) - k.men);
      if (n > 0) {
        k.men += n;
        if (a) for (const [x, m] of Object.entries(soldiers(c, pl, n))) a.units[x] = (a.units[x] || 0) + m;
      }
    }
  }
}

// ---------------------------------------------------------------- every ten seconds
export function rebels_step(c) {
  c.camps ||= [];
  camps_look(c);
  let mine = c.camps.filter((k) => k.owner === 'you').length;
  for (const pl of c._list()) {
    if (pl.kind === 'site') continue;
    if (pl.owner === 'you') {
      pl.mine_t ??= c.t;
      if (pl.heart) delete pl.heart;
      if (pl.call) delete pl.call;
    } else {
      if (pl.mine_t !== undefined) lost(c, pl);
      if (pl.call) called(c, pl);
      if (heart_on(c, pl) && Math.floor(c.t / DAY) !== pl.word_d) {
        pl.word_d = Math.floor(c.t / DAY);
        intel_set(c, 'you', pl, 3, { by: 'men' }); // they tell you who guards them
      }
      if (!heart_on(c, pl)) continue;
    }
    if (!pl.owner || !(pl.calm < CAMP) || pl.siege || fight_at(c, pl) || pl === seat_of(c, pl.owner)) continue;
    if (c.t - (pl.camp_t ?? -1e9) < AFTER || (pl.owner === 'you' && (mine >= CAMPS || c.t - pl.mine_t < DAY))) continue;
    if (c.camps.some((k) => k.region === pl.region)) continue;
    camp_begin(c, pl);
    if (pl.owner === 'you') mine++;
  }
}
// It was yours. Those who were calm under you do not forget it for a year.
function lost(c, pl) {
  const long = c.t - pl.mine_t > HEART,
    angry = pl.rose && c.t - pl.rose < DAY;
  delete pl.mine_t;
  delete pl.eve;
  delete pl.leader;
  if (!pl.owner || !long || angry) return;
  pl.heart = 'you';
  pl.heart_until = c.t + YEAR;
}

// ---------------------------------------------------------------- the day before
function held_back(c, pl) {
  if (pl.siege || fight_at(c, pl)) return true;
  if (pl.rule === 'hard' && c.t - pl.rule_t < 3 * DAY) return true;
  if (c.t - (pl.mine_t ?? c.t) < FRESH - DAY && !pl.eve) return true; // the day of warning comes on top
  if (c.t - (pl.fear_t ?? -1e9) < FRESH) return true;
  if (pl === seat_of(c, 'you') && !other_seat(c, pl)) return true;
  return (
    c._list().some((q) => q.region === pl.region && q !== pl && ((q.rose && c.t - q.rose < ALONE) || (q.eve && !pl.eve && q.owner === 'you'))) ||
    (pl.rose && c.t - pl.rose < ALONE)
  );
}
export function low_yours(c, pl, dt) {
  pl.mine_t ??= c.t;
  if (pl.calm >= CALM.sign) {
    if (pl.eve) {
      c.tell('rule', `${pl.eve.name} has put the torch out. Nobody rises in ${pl.name} today.`, pl.p, 'good', 1);
      delete pl.eve;
    }
    if (pl.low) pl.low = 0;
    return;
  }
  pl.low = (pl.low || 0) + dt;
  if (held_back(c, pl)) {
    if (pl.eve) delete pl.eve;
    pl.low = Math.min(pl.low, DAY - 1);
    return;
  }
  if (!pl.eve) return void (pl.low >= DAY && eve_begin(c, pl));
  if (c.t < pl.eve.t + DAY) return;
  // so many guards that nobody dares
  if (power(pl.garrison) > 3 * power(soldiers(c, pl, rising_men(c, pl)))) {
    c.tell('rule', `${pl.eve.name} has counted your guards in ${pl.name} and stays at home. Nothing is forgiven.`, pl.p, '', 1);
    pl.fear_t = c.t;
    delete pl.eve;
    pl.low = 0;
    return;
  }
  rise_yours(c, pl);
}
function eve_begin(c, pl) {
  const k = camp_of(c, pl),
    who = k ? { name: k.name, sex: '' } : leader(c, pl),
    all = c._list().filter((q) => q.region === pl.region && q.kind !== 'site'),
    most = Math.min(2, Math.floor(all.length / 3) - 1),
    more = all
      .filter(
        (q) =>
          q !== pl &&
          q.owner === 'you' &&
          q !== seat_of(c, 'you') &&
          q.calm < JOIN &&
          !q.siege &&
          dist(q.p, pl.p) < NEAR &&
          c.t - (q.mine_t ?? c.t) > FRESH - DAY,
      )
      .sort((a, b) => a.calm - b.calm || (a.id < b.id ? -1 : 1))
      .slice(0, Math.max(0, most)),
    men = rising_men(c, pl);
  pl.eve = { t: c.t, name: who.name, sex: who.sex, men, with: more.map((q) => q.id) };
  c.tell(
    'warn',
    `The bells ring in ${pl.name}. ${who.name}${who.again ? ', whom you pardoned,' : ''} calls the people to arms: about ${men_text(men)}${more.length ? `, and ${more.map((q) => q.name).join(' and ')} with them` : ''}. They rise tomorrow at this hour. Gifts, guards or a kinder rule can still stop it.`,
    pl.p,
    'warn',
    2,
  );
}

// ---------------------------------------------------------------- they rise
function rise_yours(c, pl) {
  const E = pl.eve,
    more = E.with
      .map((id) => c.places.get(id))
      .filter((q) => q?.owner === 'you' && q.calm < JOIN && !q.siege && !fight_at(c, q) && q !== seat_of(c, 'you'));
  stand_up(c, pl, E);
  for (const q of more) stand_up(c, q, { ...E, with: [], name: leader(c, q).name });
}
function stand_up(c, pl, E) {
  const n = rising_men(c, pl),
    k = camp_of(c, pl);
  if (k) camp_end(c, k); // they are among them
  pl.rose = c.t;
  pl.low = 0;
  delete pl.eve;
  pl.leader = { name: E.name, sex: E.sex, t: c.t };
  const u = soldiers(c, pl, n);
  if (!count(pl.garrison)) return falls(c, pl, u);
  c.tell('revolt', `${E.name} stands at the gate of ${pl.name} with ${men_text(count(u))}. Your guard goes out to meet them.`, pl.p, 'bad', 2);
  at_gate(c, pl, 'rebels', `The people of ${pl.name}`, u, 1);
}
// A real fight before the gate: whoever holds the place comes out. Nobody of the town takes up a spear for him.
function at_gate(c, pl, owner, name, units, kind) {
  const a = band(c, owner, name, c.gate_of(pl), units);
  a.q = V(a.p.x + (a.p.x - pl.p.x) * 0.1, a.p.y + (a.p.y - pl.p.y) * 0.1);
  a.of = pl.id;
  c._begin('sally', pl, [a], [], a.p, true, { rising: kind });
}
// Your guards who still live find their way to the nearest place of yours
function guards_out(c, pl) {
  const n = count(pl.garrison),
    to =
      n &&
      yours(c)
        .filter((q) => q !== pl)
        .sort((a, b) => dist(a.p, pl.p) - dist(b.p, pl.p) || (a.id < b.id ? -1 : 1))[0];
  if (!to) return '';
  const u = { ...pl.garrison };
  vet_move(pl, to, u);
  for (const x in u) to.garrison[x] = (to.garrison[x] || 0) + u[x];
  pl.garrison = {};
  return ` ${n} of your guards got away to ${to.name}.`;
}
function falls(c, pl, units) {
  const L = pl.leader,
    l = c.lords.get(pl.folk_of),
    out = guards_out(c, pl);
  let to = heir_of(c, pl);
  // the capital of a dead king: the leader puts on his crown, one such king at a time
  if (!to && l && !l.alive && KINGDOMS[pl.id] && pl.id === l.id && ![...c.lords.values()].some((x) => x.alive && x.rebel)) {
    crown_again(c, l.id, [pl]);
    Object.assign(l, { rebel: 1, name: L?.name || l.name, short: L?.name || l.short });
    if (L) Object.assign(l.leader, { name: L.name, ...(L.sex && { sex: L.sex }) });
    to = l.id;
  }
  delete pl.gov;
  delete pl.leader;
  risen(c, pl, units, to);
  if (out) c.tell('army', out.trim(), pl.p, '', 1);
}
export function rising_end(c, f, win) {
  const pl = c.places.get(f.place),
    a = [...c.armies.values()].find((x) => x.of === pl.id);
  if (win === 0) {
    const u = a ? { ...a.units } : soldiers(c, pl, 6);
    if (a) c.armies.delete(a.id);
    if (pl.owner !== (f.rising === 1 ? 'you' : f.owner[1])) return;
    if (f.rising === 1) falls(c, pl, u);
    else {
      pl.garrison = {};
      risen(c, pl, u, 'you');
    }
    return;
  }
  if (a) delete a.of;
  pl.calm = CALM.rose;
  pl.low = 0;
  pl.grief = (pl.grief || 0) + 12;
  pl.people = Math.max(Math.min(pl.people, 10), pl.people - 4);
  if (f.rising === 1) {
    if (a && !a.fight) c.armies.delete(a.id);
    if (pl.leader) pl.leader.wait = 1;
    c.tell(
      'revolt',
      `The rising in ${pl.name} is over. ${pl.leader ? `${pl.leader.name} is in chains, and the` : 'The'} streets are quiet.`,
      pl.p,
      'good',
      2,
    );
  } else c.tell('revolt', `The rising in ${pl.name} was put down. ${c.who(pl.owner)} still holds it.`, pl.p, 'bad', 2);
  power_event(c, { kind: 'revolt', by: pl.owner, to: '', place: pl.id, n: 0 });
}

// ---------------------------------------------------------------- they rise for you
const friends = (c, pl) => [...c.armies.values()].filter((a) => a.owner === 'you' && !a.sea && !a.fight && dist(a.p, pl.p) <= CALL.near);
function wanting(c, pl) {
  const near = friends(c, pl).length > 0,
    calm = Math.round(pl.calm ?? 100);
  return [
    {
      ok: calm < CALL.calm,
      text:
        calm < CALL.calm
          ? `They are angry: calm ${calm}`
          : `They are too content under ${c.who(pl.owner)}: calm is ${calm}, it must be under ${CALL.calm}`,
    },
    { ok: near, text: near ? 'An army of yours is near' : `No army of yours is within ${CALL.near} tiles` },
    {
      ok: at_war(c, 'you', pl.owner),
      text: at_war(c, 'you', pl.owner) ? `You are at war with ${c.who(pl.owner)}` : `You are at peace with ${c.who(pl.owner)}`,
    },
  ];
}
export function uprising(c, cmd, by, pl) {
  if (!c.full || by !== 'you') return no('Only you can call them.');
  if (!pl) return no('Choose a place first.');
  if (pl.owner === 'you') return no(`${pl.name} is yours.`);
  if (!pl.owner) return no('Nobody rules there whom they could throw out.');
  if (!heart_on(c, pl)) return no(`${pl.name} does not remember you. Only a place you held for six days rises for you.`);
  if (pl.call) return no('They know. They rise within the day.');
  if (pl.siege || fight_at(c, pl)) return no('There is fighting there already.');
  const cost = { gold: Math.round(CALL.gold * era(c)) },
    rows = wanting(c, pl),
    bad = rows.filter((r) => !r.ok);
  if (bad.length) return { ...no(bad.map((r) => r.text + '.').join(' ')), cost, rows };
  const home = seat_of(c, 'you');
  if (home.store.gold < cost.gold) return { ...no(`It takes ${cost.gold} gold and you have ${Math.floor(home.store.gold)}.`), cost, rows };
  return {
    ok: true,
    cost,
    rows,
    why: `About ${men_text(rising_men(c, pl))} rise tomorrow, against ${men_text(count(pl.garrison))}. Keep your army near.`,
    act: () => {
      home.store.gold -= cost.gold;
      pl.call = { t: c.t };
      c.tell('rule', `The word is out in ${pl.name}. They rise tomorrow at this hour. Your army must still be near.`, pl.p, 'good', 1);
    },
  };
}
function called(c, pl) {
  if (c.t < pl.call.t + DAY || fight_at(c, pl) || pl.siege) return;
  delete pl.call;
  const bad = pl.owner && heart_on(c, pl) ? wanting(c, pl).find((r) => !r.ok) : { text: 'Everything has changed there' };
  if (bad) return c.tell('rule', `Nobody rose in ${pl.name}. ${bad.text}.`, pl.p, 'bad', 1);
  const u = soldiers(c, pl, rising_men(c, pl));
  pl.rose = c.t;
  pl.low = 0;
  c.tell('revolt', `${pl.name} rises for you! ${men_text(count(u))} are fighting at the gate.`, pl.p, 'good', 2);
  if (!count(pl.garrison)) return risen(c, pl, u, 'you');
  at_gate(c, pl, 'you', `The people of ${pl.name}`, u, 2);
}

// ---------------------------------------------------------------- talking
// Everybody goes home, and it is quiet enough that nobody rises tomorrow.
function settle(c, pl, n) {
  pl.calm = Math.min(100, Math.max(pl.calm + n, CALM.sign + 5));
  pl.low = 0;
  const E = pl.eve;
  delete pl.eve;
  const k = camp_of(c, pl);
  go_home(c, pl, k);
  return E?.name || k?.name || 'Their leader';
}
function let_go(c, pl) {
  const out = guards_out(c, pl);
  go_home(c, pl, camp_of(c, pl));
  delete pl.gov;
  delete pl.eve;
  delete pl.leader;
  risen(c, pl, soldiers(c, pl, 12), '', true);
  pl.feel = 40;
  pl.rose = 0;
  return out;
}
export function talk_camp(c, cmd, by) {
  if (!c.full || by !== 'you') return no('They only talk to you.');
  const k = cmd.id !== undefined ? c.camps.find((x) => x.id === cmd.id) : null,
    pl = c.places.get(k ? k.place : cmd.place);
  if (!pl || (cmd.id !== undefined && !k)) return no('Nobody is there anymore.');
  if (pl.owner !== 'you') return no('They have no quarrel with you.');
  const camp = k || camp_of(c, pl),
    E = pl.eve,
    home = seat_of(c, 'you'),
    name = camp?.name || E?.name;
  if (!camp && !E) return no(`Nobody in ${pl.name} is about to rise.`);
  if (fight_at(c, pl) || c.armies.get(camp?.army)?.fight) return no('It is too late for words.');
  const pay = (gold) =>
    home.store.gold < gold ? { ...no(`It takes ${gold} gold and you have ${Math.floor(home.store.gold)}.`), cost: { gold } } : null;
  if (cmd.offer === 'gold') {
    const gold = Math.round((40 + 4 * (camp?.men || E.men)) * era(c) * (1 + (pl.bribes || 0)));
    return (
      pay(gold) || {
        ok: true,
        cost: { gold },
        why: `They go home. Next time it costs more.`,
        act: () => {
          home.store.gold -= gold;
          pl.bribes = (pl.bribes || 0) + 1;
          c.tell('rule', `${settle(c, pl, 10)} takes the gold, and the men of ${pl.name} go home.`, pl.p, 'good', 1);
        },
      }
    );
  }
  if (cmd.offer === 'ways') {
    if (pl.rule === 'local') return no('They have their own ways already. That is not what they want.');
    return {
      ok: true,
      cost: {},
      why: 'One of their own will rule there. You get less tax, and they go home.',
      act: () => {
        pl.rule = 'local';
        pl.rule_t = c.t;
        c.tell('rule', `${settle(c, pl, 10)} shakes your hand. ${pl.name} lives by its own ways again.`, pl.p, 'good', 1);
      },
    };
  }
  if (cmd.offer === 'free') {
    if (pl === home) return no('You rule from here.');
    return {
      ok: true,
      cost: {},
      why: `You lose ${pl.name}. It becomes a free place that likes you and trades with you.`,
      act: () => {
        const out = let_go(c, pl);
        c.tell('peace', `You have let ${pl.name} go. They are free and will not forget it.${out}`, pl.p, 'good', 2);
      },
    };
  }
  if (cmd.offer === 'village') {
    const L = yours(c).filter((q) => q.region === pl.region && q !== home && q !== pl && q.folk_of === pl.folk_of),
      q = L.filter((x) => x.kind === 'village' && !x.siege && !fight_at(c, x)).sort((a, b) => a.calm - b.calm || (a.id < b.id ? -1 : 1))[0];
    if (!q) return no(`You hold no other village in ${REGIONS[pl.region]?.name || 'this land'}.`);
    return {
      ok: true,
      cost: {},
      why: `You give ${q.name} back. All others in ${REGIONS[pl.region].name} grow calmer by 15.`,
      act: () => {
        let_go(c, q);
        for (const x of L) if (x !== q) x.calm = Math.min(100, x.calm + 15);
        c.tell('peace', `${settle(c, pl, 15)} has what he wanted: ${q.name} is free. The others go home.`, q.p, 'good', 1);
      },
    };
  }
  if (cmd.offer === 'who') {
    if (!camp) return no('There is no camp to look into.');
    if (camp.known) return no('You know who pays them.');
    const gold = Math.round(30 * era(c));
    return (
      pay(gold) || {
        ok: true,
        cost: { gold },
        why: 'A man of yours sits down at their fire and listens.',
        act: () => {
          home.store.gold -= gold;
          camp.known = 1;
          const l = c.lords.get(camp.paid);
          if (!l?.alive) return c.tell('spy', `Nobody pays the men of ${name}. They are simply angry.`, pl.p, '', 1);
          faith_add(c, l.id, -8, 'Paid rebels');
          feel_add2(c, 'you', l.id, 'rebels', 'Paid rebels in your land', -10);
          const a = c.armies.get(camp.army);
          for (const x in a?.units) a.units[x] = Math.ceil(a.units[x] * 0.6);
          camp.men = a ? count(a.units) : Math.ceil(camp.men * 0.6);
          c.tell(
            'spy',
            `The gold in the camp of ${name} comes from ${c.who(l.id)}. Now it stops, and only ${men_text(camp.men)} are left.`,
            pl.p,
            'good',
            1,
          );
        },
      }
    );
  }
  return no('Gold, their own ways, a village, or their freedom?');
}

// ---------------------------------------------------------------- what the pace keeper may bring. Nothing here is needed to be warned: the news and the land say it too
const say = (L) => L.map((f) => ({ say: f })),
  WORDS = {
    camp: say([
      (p, n) => `${n} sends you a loaf from the wood near ${p}: "We bake for ourselves now. Come and talk, or come and try."`,
      (p, n) => `A boy brings word from the wood near ${p}. ${n} will listen once, he says, and only today.`,
      (p, n) => `A shepherd has counted the fires near ${p}. The one who gives the orders there is called ${n}.`,
      (p, n) => `The baker of ${p} sells twice the bread and half of it walks into the wood. ${n} is feeding a camp.`,
    ]),
    eve: say([
      (p, n) => `"Tomorrow, when the bell rings," says ${n} on the square of ${p}, and nobody goes home.`,
      (p, n) => `The gate guard of ${p} has found a list of names. The first one is ${n}. It begins tomorrow.`,
      (p, n) => `Every scythe in ${p} has been straightened. ${n} gives you until tomorrow.`,
      (p, n) => `${n} has sent the children of ${p} to the farms. There is one day left to talk.`,
    ]),
    end: say([
      (p, n) => `${n} stands before you with tied hands. "I would do it again," they hear on the square of ${p}. What of their leader?`,
      (p, n) => `Half of ${p} waits outside the hall to hear what becomes of ${n}.`,
      (p, n) => `They have brought you ${n}, who led ${p} against you. Nobody in the room looks at you.`,
    ]),
    call: say([
      (p, n, k) => `A fishwife from ${p} has walked for two days. "Say the word," she says, "and ${k} can sweep the streets himself."`,
      (p, n, k) => `Your old banner hangs in a cellar in ${p}. They ask whether they should hang it out, under the nose of ${k}.`,
      (p, n, k) => `Three men from ${p} know every guard by name, and when he sleeps. They would rise against ${k} if you called.`,
    ]),
  };
function letter(c, what, pl, name, options, more = {}) {
  const W = words_for(c, 'rebel_' + what, WORDS[what]);
  if (!W || options.length < 2) return 0;
  const id = ask_player(c, {
    kind: 'rebel_' + what,
    key: `rebel_${what}:${pl.id}`,
    size: 2,
    never: true,
    p: pl.p,
    x: { place: pl.id },
    text: W.say(pl.name, name, c.who(pl.owner)),
    options,
    ...more,
  });
  if (id) words_used(c, 'rebel_' + what);
  return id;
}
const can = (c, id, text, help, cmd) => {
  const r = c.preview(cmd);
  return r.ok ? [{ id, text, help, cost: r.cost, cmd }] : [];
};
// the nearest army that would win
const hunters = (c, k) =>
  [...c.armies.values()]
    .filter((a) => a.owner === 'you' && !a.sea && !a.fight && dist(a.p, k) < 150 && power(a.units) > 1.3 * power(c.armies.get(k.army)?.units || {}))
    .sort((a, b) => dist(a.p, k) - dist(b.p, k) || a.id - b.id)[0];
const T = { need: 'threat', size: 'mid', pull: 10, every: 480, max: 5, kind: 'danger' };
add_source({
  ...T,
  id: 'rebel_camp',
  about: (c, k) => k.place,
  when: (c) => (c.camps || []).find((k) => k.owner === 'you' && !k.asked && !c.places.get(k.place)?.eve && !c.armies.get(k.army)?.fight) || null,
  make(c, k) {
    const pl = c.places.get(k.place),
      a = hunters(c, k),
      talk = { do: 'talk_camp', id: k.id },
      L = [
        ...can(c, 'gold', 'Pay them to go home', 'It works at once. Next time it costs more.', { ...talk, offer: 'gold' }),
        ...(a ? can(c, 'hunt', `Send ${a.name}`, 'They drive them out. Fewer will rise later.', { do: 'march', army: a.id, to: k.army }) : []),
        ...can(c, 'ways', 'Give them their own ways', 'Less tax for you. One of their own rules.', { ...talk, offer: 'ways' }),
      ].slice(0, 2),
      n = letter(c, 'camp', pl, k.name, [...L, { id: 'wait', text: 'Leave them there', help: 'They rob carts, and more join them every day.' }]);
    if (n) k.asked = 1;
    return n;
  },
});
add_source({
  ...T,
  id: 'rebel_eve',
  w: 1.6,
  clock: 1,
  every: 300,
  about: (c, pl) => pl.id,
  when: (c) => yours(c).find((q) => q.eve && !q.eve.asked && c.t < q.eve.t + DAY * 0.7) || null,
  make(c, pl) {
    const talk = { do: 'talk_camp', place: pl.id },
      L = [
        ...can(c, 'gold', 'One last offer: gold', 'They go home. Next time it costs more.', { ...talk, offer: 'gold' }),
        ...can(c, 'ways', 'Their own ways again', 'Less tax for you. One of their own rules.', { ...talk, offer: 'ways' }),
        ...can(c, 'free', 'Let them go', `You lose ${pl.name}. A free place that likes you.`, { ...talk, offer: 'free' }),
      ].slice(0, 2),
      n = letter(
        c,
        'eve',
        pl,
        pl.eve.name,
        [...L, { id: 'wait', text: 'Let them come', help: `About ${men_text(pl.eve.men)} against your ${count(pl.garrison)}.` }],
        { ttl: Math.max(20, pl.eve.t + DAY - c.t - 5) },
      );
    if (n) pl.eve.asked = 1;
    return n;
  },
});
add_source({
  ...T,
  id: 'rebel_end',
  need: 'people',
  pull: -5,
  w: 1.4,
  every: 60,
  when: (c) => yours(c).find((q) => q.leader?.wait && c.t - q.leader.t < 3 * DAY) || null,
  make(c, pl) {
    const n = letter(c, 'end', pl, pl.leader.name, [
      { id: 'pardon', text: 'Set the leader free', help: `${pl.name} grows calmer by 15. The same face may come again.` },
      { id: 'post', text: 'Offer a post', help: 'Somebody who can lead waits for a chair in your council.' },
      { id: 'prison', text: 'Prison', help: 'That voice is never heard again. Nobody thanks you.' },
    ]);
    if (n) delete pl.leader.wait;
    return n;
  },
});
add_source({
  ...T,
  id: 'rebel_call',
  need: 'chance',
  w: 1.4,
  every: 600,
  about: (c, pl) => pl.id,
  when: (c) => c._list().find((q) => q.owner && q.owner !== 'you' && heart_on(c, q) && c.preview({ do: 'uprising', place: q.id }).ok) || null,
  make(c, pl) {
    const cmd = { do: 'uprising', place: pl.id },
      r = c.preview(cmd);
    return letter(c, 'call', pl, '', [
      { id: 'call', text: 'Call them to arms', help: r.why, cost: r.cost, cmd },
      { id: 'no', text: 'Not yet', help: 'They wait. They do not forget you for a year.' },
    ]);
  },
});
const place_gone = (f) => ({
  never: true,
  gone(c, q) {
    const pl = c.places.get(q.x.place);
    return !pl || f(c, pl);
  },
});
add_ask('rebel_camp', { ...place_gone((c, pl) => pl.owner !== 'you' || !camp_of(c, pl)), late: () => {} });
add_ask('rebel_eve', { ...place_gone((c, pl) => pl.owner !== 'you' || !pl.eve), late: () => {} });
add_ask('rebel_call', { ...place_gone((c, pl) => pl.owner === 'you' || !heart_on(c, pl)), late: () => {} });
add_ask('rebel_end', {
  ...place_gone((c, pl) => pl.owner !== 'you' || !pl.leader),
  answer(c, q, o) {
    const pl = c.places.get(q.x.place),
      L = pl?.leader;
    if (!L || pl.owner !== 'you') return;
    if (o.id === 'pardon') {
      pl.calm = Math.min(100, pl.calm + 15);
      L.free = 1;
      return c.tell('rule', `${L.name} walks home through ${pl.name}, and people take off their hats to you.`, pl.p, 'good', 1);
    }
    delete pl.leader;
    if (o.id !== 'post') return c.tell('rule', `The door closes behind ${L.name}.`, pl.p, '', 1);
    const id = join_pool(c, {
      name: L.name,
      ...(L.sex && { sex: L.sex }),
      arts: { sword: 6, tongue: 6 },
      skill: 6,
      mood: 45,
      line: `Led ${pl.name} against you once.`,
    });
    pl.calm = Math.min(100, pl.calm + 5);
    c.tell('council', id ? `${L.name} waits for a chair in your council.` : `${L.name} thanks you and goes home.`, pl.p, 'good', 1);
  },
});
Object.assign(REBEL, { low_yours, heart_on });
