// More on the cards of your own land: old buildings (new, or kept as they are), the weather mast, and what calms a place you took. The rules stand in growth.js, sky.js and hold.js.
import { add_card, on_card } from './cards.js';
import { old_state, old_buildings, era_name } from './growth.js';
import { kind_of, is_fort, era_of } from './upgrade.js';
import { MAKES, SKIES, known } from './sky.js';
import { REGIONS, REGION_IDS } from './lands.js';
import { days_to_calm, feast_food } from './hold.js';
import { CALM } from './power/realms.js';
import { KINGDOMS } from './power/kingdoms.js';
import { TABLE } from './feast.js';
import { RIDE } from './roadnet.js';
import { seat_id } from './seat.js';
import { deposits_of, name_of } from './goods.js';
import { heart_on } from './rebels.js';
import { Defs } from './defs.js';

const MOST = 4,
  low = (t) => t.charAt(0).toLowerCase() + t.slice(1),
  bare = (t) => t.replace(/\.$/, ''),
  place_of = (c, hit) => c.places.get(hit.place || c.land.pieces.get(hit.piece)?.place);
// puts acts in front of "Remove"; what has no room there goes behind "More"
function with_acts(card, acts, more = []) {
  const A = [...(card.acts || []).filter(Boolean)],
    M = (card.more || []).filter(Boolean),
    away = A.findIndex((a) => a.n === 'remove');
  A.splice(away < 0 ? A.length : away, 0, ...acts);
  const over = A.splice(MOST);
  return { ...card, acts: A, more: [...more, ...over, ...M].slice(0, MOST) };
}

// ---------------------------------------------------------------- old buildings
function old(c, hit, x, card) {
  const q = c.land.pieces.get(hit.piece);
  if (x || !c.full || !q) return card;
  const s = old_state(c, q),
    house = q.sub === 'house',
    keep = (on, t, say) => ({ n: on ? 'keep-old' : 'free-old', t, s: say, ic: on ? 'home' : 'mason', cmd: { do: 'keep_old', id: q.id, on } });
  if (!s) return card;
  const fact = (t) => ({ ...card, facts: [{ t }, ...(card.facts || []).filter(Boolean)].slice(0, 3) });
  if (s === 'busy') return fact('It is being made new');
  if (s === 'kept') return with_acts(fact('It stays as it is, whatever the age'), [], [keep(false, 'Let it change with the age', house ? 'Like the other houses' : 'Then it can be made new')]);
  const stay = keep(true, 'Keep it as it is', 'Whatever the age');
  if (house) return with_acts(card, [], [stay]);
  const to = is_fort(q) ? 'Stronger, in the way of this age' : era_name(kind_of(q), era_of(c, 'you')) === era_name(kind_of(q), 0) ? 'New walls and roof, the same work' : `It becomes: ${low(era_name(kind_of(q), era_of(c, 'you')))}`;
  return with_acts(fact('Built for an older age'), [{ n: 'modernize', t: 'Make it new', s: to, ic: 'mason', cmd: { do: 'modernize', place: q.place, id: q.id } }], [stay]);
}
for (const k of ['building', 'home', 'market', 'soldiers', 'school', 'wall']) on_card(k, old);

// ---------------------------------------------------------------- a place that is not calm yet, and the old buildings of a place
const waits = (c, pl) => c.full && pl.id !== seat_id(c) && pl.kind !== 'site' && pl.rule !== '' && (pl.calm ?? 100) < CALM.safe;
const calm_fact = (c, pl) => {
  const d = days_to_calm(c, pl),
    n = Math.round(pl.calm);
  return {
    t: d === Infinity ? `Calm ${n} of 100, and it will not grow like this` : `Calm ${n} of 100. Safe in about ${d < 1.25 ? 'a day' : `${Math.round(d)} days`}`,
    bar: n / 100,
    bad: d === Infinity || n < 30 ? 1 : 0,
  };
};
// an order with what it would do for the calm as its second line
const offer = (c, n, t, ic, cmd) => {
  const r = c.preview(cmd);
  return { n, t, ic, cmd, s: bare(r.why || ''), off: r.ok ? '' : r.why || 'Not now.' };
};
function calm_sheet(c, pl) {
  const do_ = (n, t, ic, part) => offer(c, n, t, ic, { do: 'rule', place: pl.id, ...part }),
    statue = (of, n, t) => offer(c, n, t, 'crownlord', { do: 'statue', place: pl.id, of }),
    king = Object.hasOwn(KINGDOMS, pl.id) && c.lords.get(pl.id),
    seat = c.places.get(seat_id(c));
  return {
    key: `place:${pl.id}:calm`,
    title: pl.name,
    sub: 'What calms them',
    crest: c.me,
    pic: 'dove',
    back: 1,
    facts: [calm_fact(c, pl), { t: pl.rule === 'hard' ? 'You rule them hard' : pl.rule === 'buy' ? 'They had your gifts' : 'One of their own runs it' }],
    acts: [
      { n: 'feast', t: 'A feast', pick: TABLE.map((f, i) => ({ t: ['Soup', 'Good', 'Everything'][i], s: f.name, cmd: { do: 'rule', place: pl.id, feast: i, feast_at: feast_food(pl, i) } })) },
      do_('food', 'Send them food', 'bread', { food: true }),
      seat && !RIDE.joined_by(c, pl.id, seat.id) ? do_('road', 'A road to your capital', 'road', { road: true }) : null,
      c.prisoners.some((p) => p.lord === pl.folk_of) ? do_('free', 'Let their prisoners go home', 'release', { free: true }) : null,
    ],
    more: [
      king && (!king.alive || king.state === 'fallen') ? statue('king', 'statue-king', `A statue of ${king.name}`) : null,
      statue('you', 'statue-you', 'A statue of you'),
      pl.kind === 'castle' ? (pl.gov?.own ? do_('gov-none', 'Send the governor away', 'cross', { governor: 'none' }) : do_('gov-own', 'A governor of their own', 'men', { governor: 'own' })) : null,
      pl.kind === 'castle' ? do_('gov-yours', 'A governor from your council', 'crownlord', { governor: 'yours' }) : null,
    ],
  };
}
on_card('city', (c, hit, x, card) => {
  const pl = place_of(c, hit);
  if (!c.full || !pl) return card;
  if (x === 'calm') return calm_sheet(c, pl);
  if (x) return card;
  let { acts, more, facts } = card;
  if (waits(c, pl)) {
    // who runs it goes behind "More"; a feast is on the sheet
    const who = acts.find((a) => a?.n === 'who');
    facts = [calm_fact(c, pl), ...facts].slice(0, 3);
    if (who) {
      acts = [...acts.filter((a) => a && a !== who), { n: 'calm', t: 'Calm them', s: 'Feast, food, a road, a statue', ic: 'dove', go: 'card:calm' }];
      more = [...more.filter((a) => a && a.n !== 'gift'), who];
    }
  }
  more = more.filter(Boolean);
  const n = c.age > 1 && more.length < MOST ? old_buildings(c, pl).n : 0;
  if (n) more = [...more, { n: 'old', t: `Old buildings: ${n}`, s: 'Make them new', ic: 'mason', go: 'kingdom:cities:old:' + pl.id }];
  return { ...card, acts, facts, more };
});

// something to dig for lies here and nobody digs: the works; a place that remembers you, under somebody else: the call to rise, and what it still wants
function dig_or_rise(c, hit, x, card) {
  const pl = place_of(c, hit);
  if (!c.full || x || !pl || pl.kind === 'site') return card;
  if (pl.owner === 'you') {
    const L = pl.works ? [] : deposits_of(c).filter((d) => d.place === pl);
    if (!L.length) return card;
    const cmd = { do: 'dig_works', place: pl.id },
      r = c.preview(cmd),
      a = { n: 'dig', t: `Dig for ${low(name_of(L[0].key))}`, s: bare(r.ok ? r.why : ''), ic: 'mine', cmd };
    return card.acts.filter(Boolean).length < MOST ? with_acts(card, [a]) : with_acts(card, [], [a]);
  }
  if (!pl.owner || !heart_on(c, pl) || card.acts.some((a) => a?.n === 'rise')) return card;
  const rise = { n: 'rise', t: 'Call them to arms', s: 'They remember you', ic: 'men', cmd: { do: 'uprising', place: pl.id } };
  return with_acts(card, [rise]);
}
for (const k of ['city', 'camp', 'village', 'foreign']) on_card(k, dig_or_rise);

// ---------------------------------------------------------------- the weather mast. x = the land you chose
add_card('weather_mast', (c, hit, x) => {
  const q = c.land.pieces.get(hit.piece),
    pl = c.places.get(q.place),
    seas = Defs.CITY.season,
    n = Math.floor(c.day / seas),
    used = c.sky.mast?.you === n,
    left = Math.max(1, seas - (Math.floor(c.day) % seas)),
    L = REGION_IDS.filter((r) => known(c, r)),
    at = L.includes(x) ? x : L.includes(pl.region) ? pl.region : L[0],
    S = c.sky[at] || {};
  return {
    key: 'piece:' + q.id,
    title: Defs.HOUSE.weather_mast.name,
    sub: pl.name,
    pic: 'rain',
    facts: [
      used ? { t: `Used this season. Ready again in ${left === 1 ? 'a day' : left + ' days'}` } : { t: 'Ready. One sky for one day, once a season', good: 1 },
      { t: `${SKIES[S.now || 'clear'].name} over ${REGIONS[at].name}${S.made ? ', made here' : ''}` },
    ],
    acts: [
      { n: 'land', t: 'Over which land', pick: L.map((r) => ({ t: REGIONS[r].name.replace(/^the /i, ''), on: r === at, go: 'card:' + r })) },
      {
        n: 'sky',
        t: 'Which sky',
        pick: MAKES.map((k) => ({
          t: { clear: 'Clear', heat: 'Heat' }[k] || SKIES[k].name,
          s: SKIES[k].does || 'Everybody sees far and marches well.',
          on: S.now === k,
          cmd: { do: 'weather', region: at, sky: k },
        })),
      },
      { n: 'remove', t: 'Remove', ic: 'remove', cmd: { do: 'build', place: q.place, cmd: { do: 'sell', ids: [q.id] } } },
    ],
  };
});
