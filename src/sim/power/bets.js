// Risky bets: ten ways to dare something. What can be won, what can be lost and the true chance are said before you choose. docs/full/power.md 13.
//   { do:'bet', kind }          dares it. It holds what the open letter promised; without a letter, what the world offers now
//   { do:'bet', what:'repay' }  pays a loan back early
//   BETS[kind] = { name, take, secs, say, look(c) -> x or null, holds(c, x), start, win, lose, back }
//       look only looks: x = { p, pot, win, lose, W, L, ... }. pot = gold put down, back if it works. win, lose = the two ends in words.
//       W, L = what they are worth in gold: a bet is offered only when it is worth 5 to 15 in 100 more than doing nothing.
//       holds: is there still something to bet on? If not, everybody goes home and the gold comes back.
// c.bets = [{ id, kind, age, t0, t1, state: 'offered' | 'open' | 'won' | 'lost' | 'off', p, x, luck, men }]
// The luck of a bet follows from the seed, the kind and the age. Loading, waiting a minute or asking again never throws the dice a second time.
import { Defs } from '../defs.js';
import { count, stands } from '../city.js';
import { power } from '../lords.js';
import { link } from '../realm.js';
import { even_all } from '../food.js';
import { cost_of_age } from '../eras.js';
import { on_slot, power_event, show } from '../slots.js';
import { add_news } from '../news.js';
import { add_source, words_for, words_used, in_fight } from '../pace.js';
import { ask_player, add_ask } from '../decide.js';
import { seat } from '../seat.js';
import { crisis_now, n_many } from '../leaf.js';
import { vet_move, vet_drop } from '../war.js';
import { siege_effect } from '../siege.js';
import { fame_new, hero_new, hero_after } from '../fame.js';
import { row_of, pick_kind, pick_special } from '../units.js';
import { known_place, reveal, rumours } from '../fog.js';
import { REGIONS } from '../lands.js';
import { KEYS, KEY_GOODS } from '../goods_table.js';
import { key_room, price_key } from '../goods.js';
import { TECH, has, invent, price } from '../research.js';
import { dice, one, sits, skill_at } from '../council/members.js';
import { KINGDOMS, say_line } from './kingdoms.js';
import { places_of, seat_of } from './realms.js';
import { faith_add, faith_of, feel_add2, hand, hand_over, rel } from './relations.js';
import { agents_of } from './spies.js';
import { at_war, kneel, war_start } from './wars.js';

add_news({ bet: { w: 2 } });
const DAY = Defs.CITY.day,
  OPEN = 2, // at once
  MOST = 4, // in an age, one more for whoever is behind
  KEEP = 10,
  EDGE = 1.1, // what is won is worth so much more than what is lost
  LEAST = 1.05,
  BEST = 1.15,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  five = (n) => Math.round(n / 5) * 5,
  no = (why) => ({ ok: false, why }),
  low = (s) => s[0].toLowerCase() + s.slice(1);

// ---------------------------------------------------------------- what things are worth, in gold of the first age
const WORTH = {
  village: 200,
  site: 120,
  ruin: 120,
  castle: 550,
  home: 1500,
  capital: 1500,
  man: 1.6,
  hero: 120,
  level: 60,
  war: 150,
  faith: 5,
  gate: 0.14,
};
const E = (c) => cost_of_age(c.age);
const worth_men = (u) => Object.keys(u).reduce((n, k) => n + u[k] * (row_of(k)?.price || 0) * WORTH.man * cost_of_age(row_of(k)?.age || 1), 0);
const worth_place = (c, pl) => (pl.owner && seat_of(c, pl.owner) === pl ? WORTH.capital : WORTH[pl.kind] || WORTH.village) * E(c);
// The gold that makes both ends fair, or null when nothing would. p is a multiple of 5 in 100: what is shown is what is thrown.
function fair(c, p, W, L, least = 0) {
  for (p = clamp(five(p * 100), 25, 75); p <= 75; p += 5) {
    const q = p / 100,
      pot = Math.max(least * E(c), five((q * W) / EDGE / (1 - q) - L)),
      edge = (q * W) / ((1 - q) * (L + pot));
    if (edge > BEST) return null;
    if (edge >= LEAST) return { p: q, pot: Math.ceil(pot), W: Math.round(W), L: Math.round(L) };
  }
  return null;
}
const lost_gold = (F) => (F.pot ? ' The gold is gone too.' : '');

// ---------------------------------------------------------------- men who go
const units = (h) => h.units || h.garrison;
const SOFT = new Set(['mason', 'crew', 'militia']);
// so many of them, some of each kind
function some(u, n) {
  const L = Object.keys(u)
      .filter((k) => u[k] > 0 && !SOFT.has(k) && !k.startsWith('hero_'))
      .sort(),
    all = L.reduce((s, k) => s + u[k], 0),
    out = {};
  let left = Math.min(n, all);
  for (const k of L) if ((out[k] = Math.min(left, Math.floor((u[k] * n) / Math.max(1, all))))) left -= out[k];
  for (const k of L)
    while (left > 0 && out[k] < u[k]) {
      out[k]++;
      left--;
    }
  for (const k of L) if (!out[k]) delete out[k];
  return out;
}
const fit = (u) => Object.keys(u).reduce((n, k) => n + (SOFT.has(k) || k.startsWith('hero_') ? 0 : u[k]), 0);
function go(h, n) {
  const u = units(h),
    own = { units: some(u, n), vet: {}, names: {}, fame: {} };
  vet_move(h, own, own.units);
  for (const k in own.units) if (!(u[k] -= own.units[k])) delete u[k];
  return own;
}
function come(h, own) {
  vet_move(own, h, own.units);
  const u = units(h);
  for (const k in own.units) u[k] = (u[k] || 0) + own.units[k];
}
// only this share of them is left
function thin(own, share) {
  const dead = some(own.units, Math.round(count(own.units) * (1 - share)));
  vet_drop(own, dead);
  for (const k in dead) if (!(own.units[k] -= dead[k])) delete own.units[k];
}
const home_with = (c, b) => b.men && come(seat(c), b.men);

// ---------------------------------------------------------------- who and where
const living = (c) => [...c.lords.values()].filter((l) => l.alive && rel(c, 'you', l.id).met);
const his = (c, id, kind) => places_of(c, id).filter((q) => q.kind === kind && q !== seat_of(c, id) && !q.siege && known_place(c, q.id));
// a debt: what stands for it, and the gold of all your places that no enemy surrounds. Places on your roads share one storehouse.
const best_place = (c) =>
  c
    .mine()
    .filter((q) => q !== seat(c) && !q.siege)
    .sort((a, b) => worth_place(c, b) - worth_place(c, a) || (a.id < b.id ? -1 : 1))[0] || null;
const pledge = (c, b) => (c.places.get(b.x.place)?.owner === 'you' ? c.places.get(b.x.place) : best_place(c));
const owed = (king, place) => `If you have less that day, ${place} belongs to ${king}. If ${place} is gone by then, they take another place.`;
const chests = (c) => [...new Set([seat(c), ...c.mine().filter((q) => !q.siege)].map((q) => q.store))];
const all_gold = (c) => chests(c).reduce((n, s) => n + Math.max(0, s.gold || 0), 0);
function bring(c, need) {
  const [S, ...L] = chests(c);
  for (const s of L) {
    const n = Math.min(Math.max(0, s.gold || 0), need - S.gold);
    if (n <= 0) continue;
    s.gold -= n;
    S.gold += n;
  }
}
const near_home = (c, L) => L.sort((a, b) => dist(a.p, seat(c).p) - dist(b.p, seat(c).p) || (a.id < b.id ? -1 : 1));
const fought = (c, id) => c.fights.some((f) => f.place === id);
const skill = (c, job) => skill_at(c, job) || 4; // nobody sits there: your clerks do what they can
function my_siege(c) {
  for (const pl of c._list()) {
    const a = pl.siege?.by === 'you' && !fought(c, pl.id) && c.armies.get(pl.siege.army);
    if (a && !a.fight && count(pl.garrison) >= 8) return [pl, a];
  }
  return null;
}
const still_there = (c, x) => {
  const pl = c.places.get(x.place),
    a = c.armies.get(x.army);
  return !!a && pl?.siege?.by === 'you' && pl.owner !== 'you';
};
const school = (c, x) => {
  for (const pl of x ? [c.places.get(x)] : c.mine()) {
    const id = pl?.owner === 'you' && stands(c, pl).ids.scriptorium?.[0];
    if (id) return [pl, c.land.pieces.get(id)];
  }
  return null;
};

// ---------------------------------------------------------------- the ten
export const BETS = {
  night_storm: {
    name: 'Over the wall by night',
    take: 'Send them up',
    goes: (x) => x.n,
    job: 'war',
    secs: 40,
    say: [
      (x) => `No moon tonight. A third of your men before ${x.name} have blackened their faces and wait for one word.`,
      (x) => `The watch on the wall of ${x.name} has been drinking. Your captain has ropes, and a third of the army behind him.`,
      (x) => `A shepherd knows a place at ${x.name} where the wall is low. A third of your men could be over it before dawn.`,
    ],
    look(c) {
      const S = c.night && my_siege(c);
      if (!S) return null;
      const [pl, a] = S,
        n = Math.round(fit(a.units) / 3),
        men = some(a.units, n),
        foes = count(pl.garrison),
        L = worth_men(men),
        p =
          five(100 * clamp(0.45 + (100 - (pl.siege.spirit ?? 100)) / 250 + (a.units.scout > 0 ? 0.1 : 0) - 0.02 * (pl.level || 1), 0.35, 0.7)) / 100,
        gate = WORTH.gate * worth_place(c, pl),
        each = worth_men(pl.garrison) / foes || 1,
        fall = clamp(Math.ceil(((EDGE * (1 - p) * L) / p - gate) / each), Math.ceil(foes * 0.15), Math.floor(foes * 0.6));
      if (n < 6) return null;
      const F = fair(c, p, gate + fall * each, L);
      return (
        F && {
          ...F,
          place: pl.id,
          army: a.id,
          name: pl.name,
          n,
          fall,
          win: `A gate stands open and ${fall} of the ${foes} defenders are dead. All your men come back.`,
          lose: `The ${n} who climb do not come back, and ${pl.name} takes heart.`,
        }
      );
    },
    holds: still_there,
    start(c, b) {
      b.men = go(c.armies.get(b.x.army), b.x.n);
      return `${n_many(count(b.men.units), 'man', 'men')} creep toward the wall of ${b.x.name}.`;
    },
    back(c, b) {
      const a = c.armies.get(b.x.army);
      a ? come(a, b.men) : home_with(c, b);
    },
    win(c, b) {
      const pl = c.places.get(b.x.place);
      BETS.night_storm.back(c, b);
      go(pl, b.x.fall);
      siege_effect(c, pl, { open: 'gate', spirit: -20 });
      show(c, 'strike', pl.p.x, pl.p.y);
      return [`They are in. A gate of ${pl.name} stands open, and ${b.x.fall} defenders are dead. Storm it when you like.`, pl.p];
    },
    lose(c, b) {
      const pl = c.places.get(b.x.place);
      siege_effect(c, pl, { spirit: 15 });
      return [`A dog barked. None of the ${n_many(b.x.n, 'man', 'men')} who climbed at ${pl.name} came back.`, pl.p];
    },
  },

  duel: {
    name: 'A duel before the gate',
    take: 'Accept the duel',
    job: 'war',
    secs: 25,
    say: [
      (x) => `A rider comes out of ${x.name} with a white cloth. One champion each, and the loser goes home. ${x.hero} is already putting on gloves.`,
      (x) => `"Why should hundreds die?" they call from the wall of ${x.name}. They want ${x.hero}, alone, in the open field.`,
      (x) => `${x.hero} has called the defenders of ${x.name} cowards all morning. Now one of them has answered.`,
    ],
    look(c) {
      const S = my_siege(c);
      if (!S) return null;
      const [pl, a] = S,
        h = c.heroes.get(a.hero),
        l = c.lords.get(pl.owner);
      if (!h || h.dead || h.hurt || !l?.alive || seat_of(c, l.id) === pl) return null;
      const gap = (h.level || 1) - (l.marshal?.level || 2),
        F = fair(c, clamp(0.5 + 0.06 * gap, 0.35, 0.7), worth_place(c, pl), (WORTH.hero + WORTH.level * (h.level || 1)) * E(c));
      return (
        F && {
          ...F,
          place: pl.id,
          army: a.id,
          who: h.id,
          name: pl.name,
          hero: h.name,
          win: `${pl.name} is yours without a storm. Its soldiers march home.`,
          lose: `${h.name} is dead and your siege is over.${lost_gold(F)}`,
        }
      );
    },
    holds: (c, x) => still_there(c, x) && c.armies.get(x.army).hero === x.who && !c.heroes.get(x.who)?.dead,
    start: (c, b) => `${b.x.hero} rides out alone before ${b.x.name}. Nobody speaks.`,
    win(c, b) {
      const pl = c.places.get(b.x.place),
        king = seat_of(c, pl.owner),
        men = go(pl, count(pl.garrison)),
        h = c.heroes.get(b.x.who);
      if (king && king !== pl) come(king, men);
      h.record && h.record.won++;
      c._take(pl, 'you', c.armies.get(b.x.army));
      return [`${h.name} wins. The gate of ${pl.name} opens and its soldiers march out past your men.`, pl.p];
    },
    lose(c, b) {
      const pl = c.places.get(b.x.place),
        h = c.heroes.get(b.x.who),
        l = c.lords.get(pl.owner);
      c.armies.get(b.x.army).hero = '';
      Object.assign(h, { dead: true, army: 0, place: '' });
      hero_after(c, h, 'dead', false, { place: pl.id, p: pl.p });
      if (l) l.gold += b.x.pot;
      siege_effect(c, pl, { end: 1 });
      return [`${h.name} falls before the gate. As agreed, your men leave ${pl.name}.`, pl.p];
    },
  },

  secret_work: {
    name: 'The locked room',
    take: 'Lock the door and begin',
    job: 'learn',
    secs: 2 * DAY,
    say: [
      (x) =>
        `Three scholars in ${x.name} want a room without windows and no questions. They say they can make something your grandchildren should have made.`,
      (x) => `There are green lights behind the school of ${x.name} at night. The masters admit it: they are far ahead of their time, and close.`,
      (x) => `"Give us two days, and do not come near," say the scholars of ${x.name}. One of them has no eyebrows.`,
    ],
    look(c) {
      const S = school(c);
      if (!S) return null;
      const next = Math.min(7, c.age + 1),
        L = Object.values(TECH)
          .filter((t) => t.n === next && !has(c, t.id))
          .sort(
            (a, b) =>
              a.needs.filter((n) => !has(c, n)).length - b.needs.filter((n) => !has(c, n)).length || a.cost - b.cost || (a.id < b.id ? -1 : 1),
          ),
        chance = 0.4 + 0.03 * skill(c, 'learn');
      const chest = seat(c).store.gold,
        offer = (T, U) => {
          const F = fair(c, chance, price(c, T.id) + (U ? price(c, U.id) : 0), 100 * E(c), 20),
            when = T.n > c.age ? ', long before their time' : '';
          return (
            F &&
            F.pot <= chest && {
              ...F,
              place: S[0].id,
              name: S[0].name,
              tech: T.id,
              ...(U && { tech2: U.id }),
              win: U
                ? `${T.name} and ${low(U.name)} are yours${when}. ${T.does}`
                : `${T.name}${T.n > c.age ? ', an invention of the next age, is yours now' : ' is yours now'}. ${T.does}`,
              lose: `The school of ${S[0].name} blows up, and six people with it.${lost_gold(F)}`,
            }
          );
        };
      // whoever has much can lose much: two inventions at once for a stake that hurts, as long as it is no more than a third of the chest
      for (const [i, T] of L.slice(0, 5).entries()) {
        const two = L[i + 1] && offer(T, L[i + 1]);
        if (two && two.pot <= chest / 3) return two;
      }
      for (const T of L.slice(0, 6)) {
        const one_ = offer(T);
        if (one_) return one_;
      }
      return null;
    },
    holds: (c, x) => !!school(c, x.place) && !has(c, x.tech),
    start: (c, b) => `The door of the school in ${b.x.name} is locked. You will know in two days.`,
    win(c, b) {
      const T = TECH[b.x.tech];
      invent(c, b.x.tech, `The locked room is open: ${low(T.name)}, long before its time. ${T.does}`);
      const U = TECH[b.x.tech2];
      if (U && !has(c, U.id)) invent(c, U.id, `And on the second table: ${low(U.name)}. ${U.does}`);
      return [`The scholars of ${b.x.name} come out, blinking. They have done it.`, c.places.get(b.x.place).p];
    },
    lose(c, b) {
      const [pl, q] = school(c, b.x.place);
      q.hp = 0;
      q.dead = true;
      c.land.rev++;
      c._stands.delete(pl.id);
      pl.people = Math.max(4, pl.people - 6);
      pl.grief = (pl.grief || 0) + 8;
      show(c, 'fire', q.p.x, q.p.y);
      return [`A bang wakes all of ${pl.name}. Where the school stood there is a hole, and smoke.`, q.p];
    },
  },

  dark_pact: {
    name: 'A promise to both',
    take: 'Swear to both',
    job: 'words',
    secs: DAY,
    say: [
      (x) => `${x.a} and ${x.b} are at war, and each has sent a man to you by the back door. Neither knows about the other.`,
      (x) => `Two letters on one morning. ${x.a} wants you against ${x.b}, ${x.b} wants you against ${x.a}. Both would pay.`,
      (x) => `Your envoy grins. "${x.a} thinks we are with them. So does ${x.b}. Shall I let them?"`,
    ],
    look(c) {
      const free = (id) => id !== 'you' && c.lords.get(id)?.state === 'free' && rel(c, 'you', id).met && !at_war(c, 'you', id);
      for (const w of c.wars) {
        const a = !w.over && w.a.find(free),
          b = a && w.b.find(free),
          pl = b && near_home(c, [...his(c, a, 'village'), ...his(c, b, 'village')])[0];
        if (!pl) continue;
        const L = (2 * WORTH.war + 30 * WORTH.faith) * E(c),
          f = faith_of(c, 'you'),
          p = clamp(five(60 + (f >= 70 ? 5 : f < 45 ? -5 : 0) + (agents_of(c, 'you').length ? 5 : 0)), 50, 70) / 100,
          G = clamp(five((EDGE * (1 - p) * L) / p - worth_place(c, pl)), 0, Math.floor(0.8 * Math.min(c.lords.get(a).gold, c.lords.get(b).gold)) * 2),
          F = fair(c, p, worth_place(c, pl) + G, L);
        if (F)
          return {
            ...F,
            from: [a, b],
            a: c.who(a),
            b: c.who(b),
            place: pl.id,
            gold: G,
            win: `${c.who(pl.owner)} gives you ${pl.name}${G ? `, and together they pay ${G} gold` : ''}.`,
            lose: `They find out. Both go to war with you, and your word is worth 30 less.${lost_gold(F)}`,
          };
      }
      return null;
    },
    holds: (c, x) =>
      x.from.includes(c.places.get(x.place).owner) && at_war(c, ...x.from) && x.from.every((id) => c.lords.get(id).alive && !at_war(c, 'you', id)),
    start: (c, b) => `You have sworn to ${b.x.a} and to ${b.x.b}. In a day you will know whether they talk to each other.`,
    win(c, b) {
      const pl = c.places.get(b.x.place);
      for (const id of b.x.from) if (b.x.gold) hand(c, id, 'you', { gold: b.x.gold / 2 });
      hand_over(c, pl.id, 'you');
      return [`Both believe you. ${pl.name} is yours${b.x.gold ? `, with ${b.x.gold} gold` : ''}, and nobody has raised a hand.`, pl.p];
    },
    lose(c, b) {
      faith_add(c, 'you', -30, 'Swore to two enemies at once');
      for (const id of b.x.from) {
        feel_add2(c, id, 'you', 'two_faces', 'You swore to their enemy too', -30);
        war_start(c, id, 'you', { key: 'betray', text: 'You swore to their enemy too' });
      }
      return [`${b.x.a} and ${b.x.b} have read each other your letters. For once they agree.`, null];
    },
  },

  far_expedition: {
    name: 'Into the dark land',
    take: 'Send them off',
    goes: () => BETS.far_expedition.N,
    job: 'guard',
    secs: 2 * DAY,
    say: [
      (x) => `Nobody here has seen ${x.name}. Twenty of your soldiers have drawn a map of it anyway, and packed.`,
      (x) => `A trader sells you a story about ${x.name}. The mountains in it are too high, but the soldiers in it sound real.`,
      (x) => `Twenty volunteers stand in your yard. They want to see ${x.name}, and to be the first to come back.`,
    ],
    N: 20,
    look(c) {
      const H = seat(c),
        n = BETS.far_expedition.N;
      if (fit(H.garrison) < n + 10) return null;
      const R = rumours(c).sort((a, b) => dist(a.p, H.p) - dist(b.p, H.p) || (a.id < b.id ? -1 : 1))[0],
        kind = R && (pick_special(c, 'you', KINGDOMS[R.id].kit) || pick_kind(c, 'you', 'assault'));
      if (!kind) return null;
      const men = some(H.garrison, n),
        L = 0.75 * worth_men(men) + 60 * E(c),
        key = KEY_GOODS[c.age].find((k) => KEYS[k] && key_room(c) - (c.vault.keys[k] || 0) >= 20),
        keys = key ? 20 * price_key(c, key) : 0,
        p = five(100 * clamp(0.5 + 0.02 * skill(c, 'guard') + (men.scout > 0 ? 0.05 : 0), 0.5, 0.7)) / 100,
        each = worth_men({ [kind]: 1 }),
        m = clamp(Math.round(((EDGE * (1 - p) * L) / p - keys) / each), 8, 30),
        F = fair(c, p, m * each + keys, L, 10),
        name = REGIONS[R.id].name;
      return (
        F && {
          ...F,
          land: R.id,
          name,
          kind,
          m,
          key: key || '',
          win: `All come home with a map of ${name}, ${m} ${row_of(kind).name}s who want to serve you${key ? ` and 20 ${low(KEYS[key].name)}` : ''}.`,
          lose: `Five of the twenty come home.${lost_gold(F)}`,
        }
      );
    },
    holds: () => true, // nobody can call them back
    start(c, b) {
      b.men = go(seat(c), BETS.far_expedition.N);
      return `Twenty of your soldiers leave for ${b.x.name}. Nobody will hear from them for two days.`;
    },
    win(c, b) {
      const { land, name, kind, m, key } = b.x,
        H = seat(c);
      home_with(c, b);
      for (const pl of places_in(c, land)) reveal(c, pl.p, 60, 'The expedition');
      fame_new(c, { kind, n: m, rank: 1, from: name });
      if (key) c.vault.keys[key] = Math.min(key_room(c), (c.vault.keys[key] || 0) + 20);
      return [`They are back from ${name}, tanned, thin, and loud. ${m} ${row_of(kind).name}s came with them.`, H.p];
    },
    lose(c, b) {
      thin(b.men, 0.25);
      home_with(c, b);
      return [`${count(b.men.units)} of the twenty come back from ${b.x.name}. They do not want to talk about the river.`, seat(c).p];
    },
  },

  all_in: {
    name: 'Everybody to their capital',
    take: 'Everybody marches',
    goes: (x) => x.n,
    job: 'war',
    say: [
      (x) => `${x.king} has sent the army away from ${x.name}. If every man of your home guard rides tonight, you could sleep in that bed.`,
      (x) => `A baker from ${x.name} tells you when the guard changes, and which door sticks. He wants an answer now.`,
      (x) => `One throw for ${x.name}: your whole guard, no baggage, no way back. Your own walls would stand empty.`,
    ],
    look(c) {
      const H = seat(c),
        n = fit(H.garrison) - 5;
      if (n < 20 || H.siege || c.danger_near(H)) return null;
      for (const l of near_home(
        c,
        living(c)
          .filter((l) => at_war(c, 'you', l.id))
          .map((l) => seat_of(c, l.id))
          .filter((q) => q && known_place(c, q.id) && !fought(c, q.id)),
      )) {
        const men = some(H.garrison, n),
          r = power(men) / Math.max(1, power(l.garrison)),
          F = r > 0.4 && fair(c, clamp(0.5 + 0.12 * Math.log2(r), 0.3, 0.65), worth_place(c, l), 0.7 * worth_men(men) + 200 * E(c));
        if (!F) continue;
        return {
          ...F,
          place: l.id,
          lord: l.owner,
          name: l.name,
          king: c.who(l.owner),
          n,
          secs: Math.round(clamp(dist(H.p, l.p) / 1.6, 240, 600)),
          win: `${l.name}, the capital of ${c.who(l.owner)}, is yours, and six in ten of the guard stay there to hold it.`,
          lose: `Only three in ten come home.${lost_gold(F)}`,
        };
      }
      return null;
    },
    more: (x) => `Until then five men guard your own capital, for ${Math.round(x.secs / 60)} minutes.`,
    holds: (c, x) => at_war(c, 'you', x.lord) && seat_of(c, x.lord)?.id === x.place,
    start(c, b) {
      b.men = go(seat(c), b.x.n);
      return `${n_many(count(b.men.units), 'man is', 'men are')} on the way to ${b.x.name}. Five are left on your own walls.`;
    },
    win(c, b) {
      const pl = c.places.get(b.x.place);
      thin(b.men, 0.6);
      c._take(pl, 'you', { id: -1 }); // it was fought for, by men who are no army on the land
      come(pl, b.men);
      show(c, 'strike', pl.p.x, pl.p.y);
      return [`Your banner flies over ${pl.name}. ${b.x.king} heard of it at breakfast, somewhere else.`, pl.p];
    },
    lose(c, b) {
      thin(b.men, 0.3);
      home_with(c, b);
      return [`They were waiting for you at ${b.x.name}. ${n_many(count(b.men.units), 'man comes', 'men come')} home, on foot.`, seat(c).p];
    },
  },

  loan: {
    name: "A king's gold",
    take: 'Take the gold',
    job: 'gold',
    secs: 9 * DAY,
    say: [
      (x) => `Your chest is nearly empty, and ${x.king} knows it. A clerk lays a paper on the table and is very friendly.`,
      (x) => `${x.king} offers you gold. The clerk asks how ${x.name} is doing, and writes down your answer.`,
      (x) => `"Everybody is short of gold once," writes ${x.king}. The second page of the letter is about ${x.name}.`,
    ],
    look(c) {
      const S = seat(c).store;
      if (S.gold >= 80 * E(c) || c.t < 1200) return null;
      const pl = best_place(c);
      if (!pl) return null;
      const rank = (l) => (l.id === 'sea' || l.id === 'crown' ? 0 : 1),
        l = living(c)
          .filter((q) => q.state === 'free' && !at_war(c, 'you', q.id) && q.gold >= 150 * E(c))
          .sort((a, b) => rank(a) - rank(b) || b.gold - a.gold || (a.id < b.id ? -1 : 1))[0];
      if (!l) return null;
      const sum = five(Math.min(400 * E(c), 0.8 * l.gold)),
        due = five(1.3 * sum);
      return {
        p: 0,
        pot: 0,
        W: sum,
        L: due - sum,
        lord: l.id,
        king: l.name,
        place: pl.id,
        name: pl.name,
        sum,
        due,
        win: `${sum} gold now. In nine days ${due} gold leaves your chest.`,
        lose: owed(l.name, pl.name),
      };
    },
    holds: (c, x) => c.lords.get(x.lord)?.alive,
    // the paper does not die with the king: whoever has his capital now holds it, else the strongest who is left
    pass(c, b) {
      const was = b.x.lord;
      if (c.lords.get(was)?.alive) return;
      const at = c.places.get(c.lords.get(was)?.seat || was)?.owner || c.places.get(was)?.owner,
        to = c.lords.get(at)?.alive ? c.lords.get(at) : at === 'you' ? null : living(c).sort((p, q) => q.gold - p.gold || (p.id < q.id ? -1 : 1))[0];
      if (!to) return; // you took his chest yourself, and your paper lay in it
      const old = b.x.king;
      Object.assign(b.x, { lord: to.id, king: to.name });
      b.x.lose = owed(b.x.king, b.x.name);
      c.tell('bet', `${old} is gone, but your debt is not. ${to.name} has the paper now and wants the ${b.x.due} gold.`, null, 'warn', 2);
    },
    start(c, b) {
      hand(c, b.x.lord, 'you', { gold: b.x.sum });
      return `${b.x.sum} gold from ${b.x.king} lie in your chest. ${b.x.due} are due in nine days.`;
    },
    // a day before
    warn(c, b) {
      const pl = pledge(c, b);
      return `Tomorrow ${b.x.king} wants ${b.x.due} gold${pl ? `, or ${pl.name}` : ''}. You have ${Math.floor(all_gold(c))}.`;
    },
    works: (c, b) => all_gold(c) >= b.x.due,
    win(c, b) {
      bring(c, b.x.due);
      hand(c, 'you', b.x.lord, { gold: b.x.due });
      feel_add2(c, b.x.lord, 'you', 'paid', 'You pay your debts', 6);
      return [`You have paid ${b.x.king} back. ${b.x.name} stays yours.`, null];
    },
    lose(c, b) {
      const pl = pledge(c, b);
      if (pl) {
        hand_over(c, pl.id, b.x.lord);
        return [
          pl.id === b.x.place
            ? `The day is here and the gold is not. The clerk of ${b.x.king} has the keys of ${pl.name} now.`
            : `The day is here and the gold is not. ${b.x.name} is not yours anymore, so the clerk of ${b.x.king} takes ${pl.name}.`,
          pl.p,
        ];
      }
      faith_add(c, 'you', -25, 'Did not pay a debt');
      return [`You cannot pay ${b.x.king}, and you have no place to give. Your word is worth 25 less.`, null];
    },
  },

  false_heir: {
    name: 'A false heir',
    take: 'Put the crown on him',
    job: 'spies',
    secs: DAY,
    say: [
      (x) =>
        `Your agent has found a boy with the nose of the old kings. In the land of ${n_many(x.king, 'person', 'people')} already doubt who should rule.`,
      (x) => `The court of ${x.king} is restless. Your agent asks for a good forger, a good horse and a young man who can wave.`,
      (x) => `"They would believe anything now," writes your agent from the land of ${x.king}. "Even a lost prince."`,
    ],
    look(c) {
      for (const a of agents_of(c, 'you')) {
        const l = a.at !== 'home' && !a.held && c.lords.get(a.at);
        if (!l?.alive || l.state !== 'free' || at_war(c, 'you', l.id) || l.share > c.share * 1.5) continue;
        const own = places_of(c, l.id).filter((q) => q.kind !== 'site'),
          why = ['you', ...c.lords.keys()].some((o) => rel(c, o, l.id).claim > c.t) || seat_of(c, l.id)?.id !== l.id || own.some((q) => q.calm < 35);
        if (!why) continue;
        const F = fair(
          c,
          clamp(0.4 + 0.03 * (a.skill - 4), 0.3, 0.6),
          0.3 * own.reduce((n, q) => n + worth_place(c, q), 0),
          (WORTH.war + 20 * WORTH.faith + 60) * E(c),
          20,
        );
        if (F && F.pot <= seat(c).store.gold)
          return {
            ...F,
            lord: l.id,
            king: l.name,
            agent: a.id,
            win: `${l.name} kneels to you: a fifth of the gold there is yours, and the soldiers fight beside you.`,
            lose: `Your agent is hanged, ${l.name} goes to war with you, and your word is worth 20 less.${lost_gold(F)}`,
          };
      }
      return null;
    },
    holds: (c, x) => c.lords.get(x.lord)?.alive && c.lords.get(x.lord).state === 'free' && !at_war(c, 'you', x.lord),
    start: (c, b) => `The young man rides into the land of ${b.x.king} with your letter in his boot.`,
    win(c, b) {
      kneel(c, b.x.lord, 'you', 'oath');
      return [`They cheer the false heir in the streets. To keep the crown, ${b.x.king} kneels to you.`, seat_of(c, b.x.lord)?.p || null];
    },
    lose(c, b) {
      c.spies.agents = c.spies.agents.filter((a) => a.id !== b.x.agent);
      faith_add(c, 'you', -20, 'Sent a false heir');
      feel_add2(c, b.x.lord, 'you', 'heir', 'You sent a false heir', -30);
      war_start(c, b.x.lord, 'you', { key: 'betray', text: 'You sent a false heir' });
      return [`The boy could not name his own grandmother. ${b.x.king} says: "${say_line(c, b.x.lord, 'war')}"`, null];
    },
  },

  wake_machine: {
    name: 'Wake the machine',
    take: 'Wake it',
    job: 'learn',
    secs: DAY,
    ages: [6, 7],
    say: [
      (x) => `Under ${x.name} stands a factory that thinks. Nobody has dared to switch on the deepest floor.`,
      (x) => `The machine in ${x.name} has asked for more power, politely, every night this week. Your engineers want to say yes.`,
      (x) => `"It will build soldiers by itself," say the engineers of ${x.name}. "We are fairly sure whose."`,
    ],
    look(c) {
      if (c.age < 6) return null;
      const pl = c
        .mine()
        .filter((q) => q !== seat(c) && q.kind !== 'site' && !q.siege)
        .sort((a, b) => b.people - a.people || (a.id < b.id ? -1 : 1))[0];
      if (!pl) return null;
      const L = worth_place(c, pl) + worth_men(pl.garrison),
        p = five(100 * clamp(0.42 + 0.03 * skill(c, 'learn'), 0.45, 0.7)) / 100,
        each = worth_men({ breachbot: 1 }),
        n = Math.max(8, Math.round((EDGE * (1 - p) * L) / p / each)),
        F = fair(c, p, n * each, L);
      return (
        F && {
          ...F,
          place: pl.id,
          name: pl.name,
          n,
          win: `${n} Breach robots walk out and stand in your capital, ready.`,
          lose: `They keep ${pl.name} for themselves. The place and its soldiers are lost.${lost_gold(F)}`,
        }
      );
    },
    holds: (c, x) => c.places.get(x.place).owner === 'you' && c.places.get(x.place) !== seat(c),
    start: (c, b) => `The lights in ${b.x.name} go dim. Something under the street has started to hum.`,
    win(c, b) {
      fame_new(c, { kind: 'breachbot', n: b.x.n, name: 'The Woken', rank: 1, from: b.x.name });
      return [`The doors under ${b.x.name} open. ${n_many(b.x.n, 'robot')} walk out in step and salute you.`, c.places.get(b.x.place).p];
    },
    lose(c, b) {
      const pl = c.places.get(b.x.place);
      c._lose(pl, '');
      pl.garrison = { breachbot: Math.max(8, Math.round(b.x.n / 2)) };
      pl.militia = count(pl.garrison);
      pl.calm = 100;
      power_event(c, { kind: 'revolt', by: 'you', to: '', place: pl.id, n: 1 });
      show(c, 'fire', pl.p.x, pl.p.y);
      return [`The machine has read your orders and does not agree. ${pl.name} belongs to it now.`, pl.p];
    },
  },

  last_shot: {
    name: 'The last shot',
    take: 'Fire',
    job: 'war',
    secs: 60,
    ages: [7, 7],
    say: [
      (x) => `Your satellite and ${x.many} of ${x.king} pass each other tonight, close enough to wave. Yours could do more than wave.`,
      (x) => `For ninety minutes everything ${x.king} has up there will be lined up. One shot, says your general.`,
      (x) => `${x.king} looks down at you from the sky every hour. Your gunners have done the math and would like to end that.`,
    ],
    look(c) {
      const S = c.age >= 7 && c.air?.sats,
        mine = S ? S.filter((s) => s.owner === 'you').length : 0;
      if (!mine) return null;
      const l = living(c).find((q) => at_war(c, 'you', q.id) && S.some((s) => s.owner === q.id));
      if (!l) return null;
      const n = S.filter((s) => s.owner === l.id).length,
        F = fair(c, 0.55, n * 800 * E(c), mine * 800 * E(c)),
        many = n === 1 ? 'the one' : `the ${n}`;
      return (
        F && {
          ...F,
          lord: l.id,
          king: l.name,
          many,
          win: `Everything ${l.name} has in orbit burns up.`,
          lose: `The pieces hit your own: everything you have in orbit is gone.${lost_gold(F)}`,
        }
      );
    },
    holds: (c, x) => at_war(c, 'you', x.lord) && ['you', x.lord].every((id) => c.air.sats.some((s) => s.owner === id)),
    start: () => 'The shot is away. It takes a minute to get there.',
    win(c, b) {
      c.air.sats = c.air.sats.filter((s) => s.owner !== b.x.lord);
      return [`Falling stars, all night long. ${b.x.king} is blind.`, null];
    },
    lose(c) {
      c.air.sats = c.air.sats.filter((s) => s.owner !== 'you');
      return ['A miss, then a hit, then a thousand pieces. Your own satellites are gone.', null];
    },
  },
};
const places_in = (c, land) => c._list().filter((q) => q.region === land);

// ---------------------------------------------------------------- may it be offered, may it be dared
const over = (b) => b.state !== 'open' && b.state !== 'offered';
const running = (c) => c.bets.filter((b) => b.state === 'open');
const dared = (c, kind = '') => c.bets.filter((b) => b.age === c.age && b.state !== 'offered' && (!kind || b.kind === kind)).length;
// Behind: the kings who are left hold more than you, taken together and shared out.
function behind(c) {
  const L = [...c.lords.values()].filter((l) => l.alive);
  return L.length > 0 && L.reduce((n, l) => n + (l.share || 0), 0) / L.length > (c.share || 0);
}
const most = (c) => MOST + (behind(c) ? 1 : 0);
const barred = (c, kind) =>
  crisis_now(c)
    ? 'Not now. Wait until this trouble ends.'
    : running(c).length >= OPEN
      ? 'Two bets are open already. Wait to see how they end.'
      : dared(c, kind)
        ? 'You already tried this; wait for next age.'
        : dared(c) >= most(c)
          ? 'No more bets this age; wait for next.'
          : '';
const holds = (c, b) => !!BETS[b.kind].holds(c, b.x);
const ends = (kind, x) =>
  kind === 'loan'
    ? `${x.win} ${x.lose}`
    : [
        BETS[kind].goes?.(x) && `${BETS[kind].goes(x)} of your soldiers go.`,
        x.pot && `You put down ${x.pot} gold.`,
        `If it works: ${x.win}${x.pot ? ' The gold comes back.' : ''}`,
        `If not: ${x.lose}`,
        BETS[kind].more?.(x),
      ]
        .filter(Boolean)
        .join(' ');

function open_bet(c, kind, x) {
  const b = { id: c.next++, kind, age: c.age, t0: c.t, t1: 0, state: 'offered', p: x.p, x, luck: 0, men: null };
  c.bets.push(b);
  return b;
}
function drop(c, b) {
  c.bets = c.bets.filter((q) => q !== b);
}
function keep(c) {
  const L = c.bets.filter(over);
  if (L.length > KEEP) drop(c, L[0]);
}

// ---------------------------------------------------------------- the letters
for (const kind in BETS) {
  const K = BETS[kind];
  add_source({
    id: 'bet:' + kind,
    max: MOST + 1,
    ...(K.ages && { ages: K.ages }),
    when(c) {
      const n = c.play.beat.n_age;
      if (n['bet:' + kind] || (n.bet || 0) >= most(c) || in_fight(c) || barred(c, kind)) return null;
      const x = K.look(c);
      return x && x.pot <= seat(c).store.gold ? x : null;
    },
    make(c, x) {
      const W = words_for(
        c,
        'bet:' + kind,
        K.say.map((say) => ({ say })),
      );
      if (!W) return 0;
      const id = ask_player(c, {
        kind: 'bet',
        key: 'bet:' + kind,
        size: 2,
        lord: kind === 'loan' ? x.lord : '', // the others do not write to you about it
        p: c.places.get(x.place)?.p || null,
        x: { kind },
        text: W.say(x) + advice(c, K.job, x),
        options: [
          {
            id: 'take',
            text: K.take,
            odds: x.p ? `${Math.round(x.p * 100)} in 100` : '',
            help: ends(kind, x),
            cost: x.pot ? { gold: x.pot } : {},
            cmd: { do: 'bet', kind },
          },
          { id: 'leave', text: 'Not this time', help: 'Nothing changes.' },
        ],
      });
      if (!id) return 0;
      words_used(c, 'bet:' + kind);
      open_bet(c, kind, x);
      return id;
    },
  });
}
// Whoever sits in that chair of the council has an opinion. It tells the careful from the bold and is no better than the number.
function advice(c, job, x) {
  const o = one(c, sits(c, job));
  if (!o || !x.p) return '';
  const bold = o.traits?.some((t) => ['brave', 'bold', 'proud', 'merry'].includes(t));
  return x.p >= (bold ? 0.45 : 0.6) ? ` ${o.name} would do it.` : ` ${o.name} would leave it.`;
}
const offered = (c, kind) => c.bets.find((b) => b.kind === kind && b.state === 'offered');
add_ask('bet', {
  never: true,
  gone: (c, q) => {
    const b = offered(c, q.x.kind);
    return !b || !holds(c, b);
  },
});

// ---------------------------------------------------------------- the order
function repay(c) {
  const b = running(c).find((q) => q.kind === 'loan'),
    S = seat(c).store;
  if (!b) return no('You owe nobody anything.');
  if (!c.lords.get(b.x.lord)?.alive) return no(`${b.x.king} is gone. Soon you will hear who has the paper now.`);
  if (S.gold < b.x.due) return no(`You owe ${b.x.due} gold and have ${Math.floor(S.gold)}.`);
  return { ok: true, why: `${b.x.king} gets ${b.x.due} gold. ${b.x.name} is safe.`, act: () => void settle(c, b, true) };
}
export const BETS_ops = {
  weight: { bet: 3 },
  bet(c, cmd, by) {
    if (by !== 'you' || cmd.hand === 'council') return no('A bet is yours alone.');
    if (cmd.what === 'repay') return repay(c);
    if (!Object.hasOwn(BETS, cmd.kind || '')) return no('Choose what you want to dare.');
    const K = BETS[cmd.kind],
      why = barred(c, cmd.kind);
    if (why) return no(why);
    const old = offered(c, cmd.kind),
      x = old ? holds(c, old) && old.x : (!K.ages || c.age >= K.ages[0]) && K.look(c);
    if (!x) return no('No bets are available here right now.');
    const H = seat(c),
      cost = x.pot ? { gold: x.pot } : {},
      poor = c._pay(H, cost);
    if (poor) return poor;
    // who was promised may have marched off since
    if (x.n && x.army && fit(c.armies.get(x.army).units) < x.n + 1) return no('Too few men are left there.');
    if (cmd.kind === 'all_in' && fit(H.garrison) < x.n) return no('Too few men are left in your capital.');
    if (cmd.kind === 'far_expedition' && fit(H.garrison) < K.N + 5) return no('Too few men are left in your capital.');
    if (cmd.kind === 'loan' && c.lords.get(x.lord).gold < x.sum) return no(`${x.king} does not have the gold anymore.`);
    return {
      ok: true,
      why: ends(cmd.kind, x),
      cost,
      detail: { p: x.p, win: x.win, lose: x.lose, pot: x.pot, secs: x.secs || K.secs },
      act: () => {
        const b = old || open_bet(c, cmd.kind, x);
        H.store.gold -= x.pot;
        Object.assign(b, {
          state: 'open',
          t0: c.t,
          t1: c.t + (x.secs || K.secs),
          luck: dice(c.seed, c.me, 'bet', cmd.kind, c.age),
        });
        c.tell('bet', K.start(c, b), c.places.get(x.place)?.p || null, '', 1);
        return { bet: b.id };
      },
    };
  },
};

// ---------------------------------------------------------------- how it ends
function settle(c, b, won) {
  const K = BETS[b.kind];
  if (won && b.x.pot) seat(c).store.gold += b.x.pot;
  b.state = won ? 'won' : 'lost';
  b.t1 = c.t;
  const [text, p] = K[won ? 'win' : 'lose'](c, b);
  b.men = null;
  link(c); // as after an order: places and stores may have changed hands
  even_all(c);
  c.tell('bet', text, p, won ? 'good' : 'bad', 2);
  keep(c);
}
function call_off(c, b) {
  const K = BETS[b.kind];
  seat(c).store.gold += b.x.pot;
  if (b.men) K.back ? K.back(c, b) : home_with(c, b);
  Object.assign(b, { state: 'off', t1: c.t, men: null });
  c.tell(
    'bet',
    b.kind === 'loan'
      ? `You have your paper back from the hall of ${b.x.king}. You owe nobody anything.`
      : `${K.name}: there is nothing left to win. ${b.x.pot || b.x.n ? 'What you put in comes back.' : ''}`.trim(),
    null,
    '',
    1,
  );
  keep(c);
}
export function bet_step(c) {
  for (const b of [...c.bets]) {
    if (b.state === 'offered') {
      if (![...c.asks, ...c.play.wait].some((q) => q.kind === 'bet' && q.x.kind === b.kind)) drop(c, b);
      continue;
    }
    if (b.state !== 'open') continue;
    const K = BETS[b.kind];
    if (K.warn && !b.warned && b.t1 - c.t < DAY) {
      b.warned = 1;
      c.tell('bet', K.warn(c, b), null, 'warn', 2);
    }
    const a = c.armies.get(b.x.army);
    if (a?.fight || fought(c, b.x.place)) continue; // first the fight
    K.pass?.(c, b);
    if (!holds(c, b)) call_off(c, b);
    else if (c.t >= b.t1) settle(c, b, K.works ? K.works(c, b) : b.luck < b.p);
  }
}
on_slot('bet_step', bet_step);

// A test player. The gambler dares whatever he can; everybody pays a debt as soon as there is gold enough for both.
export function bot_bets(c, style = 'steady') {
  const debt = running(c).find((b) => b.kind === 'loan');
  if (debt && seat(c).store.gold > debt.x.due * 1.5) return c.do({ do: 'bet', what: 'repay' });
  if (style !== 'gambler') return null;
  for (const b of c.bets) if (b.state === 'offered' && c.preview({ do: 'bet', kind: b.kind }).ok) return c.do({ do: 'bet', kind: b.kind });
  return null;
}
