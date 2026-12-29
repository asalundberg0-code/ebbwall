// What a full chest is good for. Nothing is ever taken from it: you are asked once what to do, with prices, and "Keep saving" is a full answer.
//   uses_of(c)     sensible ways to spend now, the best first: [{ id, text, help, cost, cmd }]. Only looks.
//   rich_step(c)   every ten seconds (worldsum.js): the letter, when more than three days of income have lain there for a whole day.
//                  Not again before the chest was small once more, and never twice in an age. K.rich = { since, age, small } in c.council
//   { do:'rush', place }           every building there that is being made new or improved is ready at once, for gold
//   { do:'company', place }        a hired company of the men of today, there at once, at three times the price; wages like all others
import { Defs } from './defs.js';
import { cost_of_age } from './eras.js';
import { AGE } from './ages.js';
import { ask_player, add_ask } from './decide.js';
import { seat } from './seat.js';
import { flow_all } from './explain.js';
import { soldiers_pay } from './worth.js';
import { count, plural } from './city.js';
import { now_kind, price_of } from './units.js';
import { rel } from './power/relations.js';
import { strength } from './power/realms.js';
import { ships_keep } from './fleet.js';
import { plane_keep } from './air.js';
import { rush_new } from './growth.js';
import { rush_better } from './upgrade.js';

const DAY = Defs.CITY.day,
  DAYS = 3, // of income: from here on the chest is full
  SMALL = 1.5, // and from here down it is small again
  TIMES = 3, // the price of hired men
  AID = 0.25; // of the chest at most, for a weak king
const no = (why) => ({ ok: false, why }),
  r0 = Math.round;
export const earns_of = (c) => Math.max(20 * cost_of_age(c.age), flow_all(c).gold + soldiers_pay(c).all);

// Gold a day for all your ships and planes, from age 3 on: { n, gold }. The row in the gold sum of your seat (city.js)
export function machines_of(c) {
  let n = 0,
    gold = 0;
  if (c.age < 3) return { n, gold };
  const ships = (u) => {
    for (const k in u || {}) n += u[k] > 0 && ships_keep({ [k]: 1 }) ? u[k] : 0;
    gold += ships_keep(u);
  };
  for (const pl of c.mine()) {
    ships(pl.ships);
    for (const r in pl.air || {}) {
      n += pl.air[r];
      gold += pl.air[r] * plane_keep(c, 'you', r);
    }
  }
  for (const a of c.armies.values()) if (a.owner === 'you' && a.sea) ships(a.units);
  return { n, gold: Math.round(gold) };
}
function company_of(c, pl) {
  const room = Math.floor(c.room_left()),
    n = Math.min(room, Math.round(12 + 4 * c.age));
  if (n < 6) return null;
  const line = now_kind(c, 'spear'),
    shot = now_kind(c, 'archer'),
    half = Math.floor(n / 2),
    men = line === shot ? { [line]: n } : { [line]: n - half, [shot]: half };
  let gold = 0;
  for (const k in men) {
    const P = price_of(c, 'you', k);
    // they bring their own iron, powder and steel: that is in the price
    gold += men[k] * TIMES * ((P.gold || 0) + 2 * cost_of_age(c.age));
  }
  return { men, n, gold: Math.ceil(gold) };
}
export const SPEND_ops = {
  weight: { rush: 1, company: 1 },
  rush(c, cmd, by, pl) {
    if (!pl || pl.owner !== by || by !== 'you') return no('Choose a place of your own.');
    if (pl.siege || c.fights.some((f) => f.place === pl.id)) return no('Wait until the siege is over.');
    const L = [rush_new(c, pl), rush_better(c, pl)].filter((x) => x?.n);
    if (!L.length) return no('Nothing is being built anew or improved here.');
    const gold = Math.ceil(L.reduce((n, x) => n + x.gold, 0)),
      n = L.reduce((a, x) => a + x.n, 0),
      poor = c._pay(pl, { gold });
    if (poor) return { ...poor, cost: { gold } };
    return {
      ok: true,
      cost: { gold },
      why: `${n === 1 ? 'One work' : `${n} works`} in ${pl.name} ready at once.`,
      act: () => {
        pl.store.gold -= gold;
        for (const x of L) x.act();
      },
    };
  },
  company(c, cmd, by, pl) {
    if (by !== 'you' || !c.full) return no('Nobody like that to hire.');
    if (!pl || pl.owner !== by || pl.kind === 'site' || pl.kind === 'village') return no('Choose a city or a castle of yours.');
    if (pl.siege) return no('Nobody comes through while the place is surrounded.');
    if ((c.council?.rich?.hired ?? -1e9) + 3 * DAY > c.t) return no('Another company comes by in a few days.');
    const X = company_of(c, pl);
    if (!X) return no('No beds for a company. A barracks has 12.');
    const poor = c._pay(pl, { gold: X.gold });
    if (poor) return { ...poor, cost: { gold: X.gold } };
    const now = soldiers_pay(c);
    return {
      ok: true,
      cost: { gold: X.gold },
      why: `${Object.keys(X.men)
        .map((k) => `${X.men[k]} ${plural(k)}`)
        .join(' and ')} at once. Then wages like all your soldiers: about ${r0((now.all / Math.max(1, now.men)) * X.n)} gold a day for them.`,
      act: () => {
        pl.store.gold -= X.gold;
        for (const k in X.men) pl.garrison[k] = (pl.garrison[k] || 0) + X.men[k];
        c.flags.hired_men = (c.flags.hired_men || 0) + X.n; // they came from outside: sent away, they do not become people of the city (campaign.js raise)
        if (c.council) (c.council.rich ||= {}).hired = c.t;
      },
    };
  },
};

export function uses_of(c) {
  const h = seat(c),
    S = c.vault.store,
    out = [],
    put = (id, text, help, cmd, gold = 0) => {
      const r = c.preview({ ...cmd, hand: 'answer' });
      if (!r.ok) return;
      const g = r0(gold || r.cost?.gold || 0);
      if (g > S.gold * 0.8 || g < S.gold * 0.03) return; // too dear, or not worth a letter
      out.push({ id, text: `${text}: ${g} gold`, help: help || r.why || '', cost: { gold: g }, cmd });
    };
  // a weak king, before a strong one swallows him
  const P = c.projects?.you;
  if (P && !P.done && !P.hurry && AGE[c.age - 1]?.project?.whole?.gold) {
    const cmd = { do: 'project', what: 'hurry' },
      r = c.preview(cmd);
    // it is paid step by step, not at once: the words say so
    if (r.ok) out.push({ id: 'hurry', text: `Hurry with ${AGE[c.age - 1].project.name}`, help: r.why, cost: {}, cmd });
  }
  const L = [...c.lords.values()]
      .filter((l) => l.alive)
      .map((l) => ({ l, p: strength(c, l.id) }))
      .sort((a, b) => b.p - a.p),
    big = L[0],
    weak = L.filter((x) => x !== big && x.p < big.p * 0.4 && !x.l.at_war && rel(c, 'you', x.l.id).met).at(-1);
  if (weak) {
    const gold = Math.floor(Math.min(S.gold * AID, earns_of(c) * 1.5) / 10) * 10;
    put(
      'aid',
      `Help ${weak.l.name}`,
      `He is the weakest and pays soldiers with it. Otherwise ${big.l.name} may swallow him.`,
      { do: 'deal', to: weak.l.id, kind: 'gift', give: { gold } },
      gold,
    );
  }
  const mine = c.mine().filter((q) => q.kind !== 'site' && !q.siege);
  // old buildings, a whole place at once
  let old = null;
  for (const pl of mine
    .filter((q) => !q.modern?.length)
    .sort((a, b) => b.people - a.people || (a.id < b.id ? -1 : 1))
    .slice(0, 6)) {
    const cmd = { do: 'modernize', place: pl.id, kind: 'all' },
      r = c.preview(cmd);
    if (r.ok && (!old || r.cost.gold > old.gold)) old = { pl, cmd, gold: r.cost.gold };
  }
  if (old) put('renew', `Make the old buildings of ${old.pl.name} new`, '', old.cmd);
  const slow = mine
    .filter((q) => q.modern?.length || q.upgrades?.length)
    .sort(
      (a, b) => (b.modern?.length || 0) + (b.upgrades?.length || 0) - (a.modern?.length || 0) - (a.upgrades?.length || 0) || (a.id < b.id ? -1 : 1),
    )[0];
  if (slow) put('rush', `Finish all works in ${slow.name} at once`, '', { do: 'rush', place: slow.id });
  // new weapons where most men stand
  const camp = [...mine].sort((a, b) => count(b.garrison) - count(a.garrison) || (a.id < b.id ? -1 : 1))[0];
  if (camp) put('refit', `New weapons for ${camp.name}`, '', { do: 'refit', place: camp.id, kind: 'all' });
  if (h) put('company', 'Hire a company', '', { do: 'company', place: h.id });
  return out;
}

add_ask('rich', {});
export function rich_step(c) {
  const K = c.council;
  if (!K || !c.full || c.age < 2 || !c.play || c.over) return;
  const R = (K.rich ||= {}),
    e = earns_of(c),
    gold = c.vault.store.gold;
  if (gold < e * SMALL) R.small = 1;
  if (gold < e * DAYS) return void delete R.since;
  R.since ??= Math.round(c.t);
  if (c.t - R.since < DAY || R.age === c.age || (R.age && !R.small)) return;
  // not every ten seconds: the list looks at whole places
  if ((R.next || 0) > c.t) return;
  R.next = Math.round(c.t + 60);
  const L = uses_of(c);
  if (!L.length) return;
  const id = ask_player(c, {
    kind: 'rich',
    size: 1,
    never: true,
    text: `The chest is full: ${r0(gold)} gold, more than ${DAYS} days bring in. Shall it work for you?`,
    options: [...L.slice(0, 3), { id: 'save', text: 'Keep saving', help: 'It stays yours. Nobody touches it, and I do not ask again in this age.' }],
  });
  if (!id) return;
  R.age = c.age;
  delete R.small;
}
