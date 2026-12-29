// The sky over each of the eight regions, and what it does (docs/full/world.md 4.1). Everything asks here; nobody else knows a number of the weather.
//   weather_at(c, p)     { kind, wind: 0..1, a: where it blows to, region }. kind: clear rain mist snow storm heat dust fog_ice ashfall
//   kind_at(c, p)        the kind alone, makes nothing new: for what is asked often
//   forecast(c, region?) [{ region, name, now, text, left, next?, in? }] of the lands you know; next only after the almanac
//   sky_line(c)          { id, text, p } while a change of the sky matters to you, else null: for the one line at the top. No letters, no news.
//   march_k see_k(c, p) shot_k ship_k fight_sky flies: what others multiply with. flat(kind): the nearest of the four old words (clear rain mist snow)
//   ash_fell(c, region)  ash has come down there: a poor day, then six rich ones (also for a fire mountain, danger.js)
//   order weather { region, sky }: with a weather mast, one day of a sky you choose, once a season
// c.sky[region] = { now, until, from, next: { kind, len }, wind, a, ash?, made? }; c.sky.mast = { owner: season it was last used in }.
import { verb } from './leaf.js';
import { Defs } from './defs.js';
import { REGIONS, REGION_IDS } from './lands.js';
import { stands } from './city.js';
import { has, farm_day } from './research.js';
import { row_of } from './units.js';
import { known_place } from './fog.js';
import { at_war } from './power/wars.js';
import { seat } from './seat.js';
import { on_slot } from './slots.js';

const DAY = Defs.CITY.day,
  SEASONS = ['spring', 'summer', 'autumn', 'winter'],
  FAIR = [200, 420], // seconds a clear sky lasts
  FOUL = [60, 130], // and any other
  ASH = 6, // days the ground is richer afterwards
  no = (why) => ({ ok: false, why });

// flat: the old word · wind · march: men and carts · see: eyes and towers · shot: bows and guns · powder: guns of age 2 · ship: speed · guns: shots of ships · motor: engines, on top of march
export const SKIES = {
  clear: { name: 'Clear sky', flat: 'clear', wind: 0.35 },
  rain: {
    name: 'Rain',
    flat: 'rain',
    wind: 0.65,
    march: 0.93,
    see: 0.88,
    shot: 0.85,
    powder: 0.6,
    does: 'Wet powder: old guns are weak. Everybody marches slower.',
  },
  mist: { name: 'Mist', flat: 'mist', wind: 0.05, see: 0.65, does: 'Nobody sees far. A good hour to come close.' },
  snow: { name: 'Snow', flat: 'snow', wind: 0.45, march: 0.85, see: 0.85, does: 'Everybody marches slower but the people of the north.' },
  storm: {
    ...{ name: 'Storm', flat: 'rain', wind: 1, march: 0.88, see: 0.75, shot: 0.85, powder: 0.6, ship: 0.6, guns: 0.7, ground: 1 },
    does: 'Ships are slow and shoot badly. Planes stay down.',
  },
  heat: { name: 'Heat', flat: 'clear', wind: 0.15, march: 0.9, does: 'Men march slower, and towns need more wells.' },
  dust: { name: 'Sandstorm', flat: 'mist', wind: 0.9, see: 0.4, motor: 0.8, does: 'Nobody sees far. Engines choke.' },
  fog_ice: { name: 'Ice fog', flat: 'mist', wind: 0.1, march: 0.92, see: 0.55, does: 'Slippery roads, and nobody sees far.' },
  ashfall: { name: 'Falling ash', flat: 'clear', wind: 0.25, see: 0.75, farm: 0.9, does: 'Poor fields today, rich ones for six days after.' },
};
const WARM = new Set(['ember', 'star', 'sea']); // no ice fog there
const COLD = new Set(['frost', 'stone']); // storms bring snow there in winter

export const flat = (kind) => SKIES[kind]?.flat || 'clear';

// ---------------------------------------------------------------- the sky moves on
// what comes in a region in this season; a mist in winter freezes
function draw(c, id, t) {
  const n = Math.floor((t / DAY + Defs.CITY.start_hour / 24) / Defs.CITY.season) % 4,
    L = REGIONS[id].sky[SEASONS[n]],
    k = c.pick(L);
  return k === 'mist' && n === 3 && !WARM.has(id) ? 'fog_ice' : k;
}
const len = (c, kind) => c.range(...(kind === 'clear' ? FAIR : FOUL));
function change(c, id, s, kind, long) {
  s.now = kind;
  s.from = c.t;
  delete s.made;
  s.until = c.t + long;
  s.a = c.rnd() * Math.PI * 2;
  s.wind = Math.min(1, SKIES[kind].wind * c.range(0.75, 1.25));
  const next = kind === 'clear' ? draw(c, id, s.until) : 'clear'; // a clear sky after every other one
  s.next = { kind: next, len: len(c, next) };
  if (kind === 'ashfall') ash_fell(c, id);
}
export function sky_step(c) {
  for (const id of REGION_IDS) {
    const s = (c.sky[id] ||= {});
    if (!s.now)
      change(c, id, s, 'clear', c.range(60, FAIR[1])); // not everywhere at the same time
    else if (c.t >= s.until) change(c, id, s, s.next.kind, s.next.len);
  }
  // the old word for old code: the sky over your seat
  c.weather = flat(kind_at(c, seat(c)?.p));
}
export const ash_fell = (c, region) => void ((c.sky[region] ||= {}).ash = c.t);

// ---------------------------------------------------------------- questions
export const region_of = (c, p) => (p && c.land?.region_of?.(p)) || c.me || '';
export const kind_at = (c, p) => (c.full ? c.sky?.[region_of(c, p)]?.now : c.weather) || 'clear';
export function weather_at(c, p) {
  const region = region_of(c, p),
    s = c.full && c.sky?.[region];
  return { kind: kind_at(c, p), wind: s?.wind ?? SKIES[kind_at(c, p)].wind, a: s?.a || 0, region };
}
const of = (c, p) => SKIES[kind_at(c, p)] || SKIES.clear;
const used_to = (c, owner, kind) => (kind === 'snow' ? 'frost' : kind === 'heat' ? 'star' : '-') === (owner === 'you' ? c.me : owner);

// how fast an army gets on, x its speed. Snow does not stop the people of the north, nor heat those of the desert.
export function march_k(c, a) {
  const kind = kind_at(c, a.p),
    S = SKIES[kind] || SKIES.clear;
  if (a.sea) return S.ship || 1;
  if (used_to(c, a.owner, kind)) return 1;
  const v = S.march || 1;
  if (S.motor) for (const k in a.units) if (a.units[k] > 0 && row_of(k)?.body === 'steel') return v * S.motor;
  return v;
}
export const ship_k = (c, p) => of(c, p).ship || 1;
export const see_k = (c, p) => of(c, p).see || 1;
export const shot_k = (c, p) => of(c, p).shot || 1;
export const flies = (c, p) => !of(c, p).ground;
// The sky of a fight, fixed when it begins: what Battle.field, quick.js and the sea fights read.
export function fight_sky(c, p) {
  const w = weather_at(c, p),
    white = w.kind === 'storm' && c.season === 3 && COLD.has(w.region);
  return {
    sky: w.kind,
    rain: ['rain', 'storm'].includes(w.kind) && !white,
    mist: flat(w.kind) === 'mist',
    snow: w.kind === 'snow' || white,
    wind: { a: w.a, v: w.wind },
  };
}
// what wet powder leaves of a shot in a fight: age of the gun, b.rain, b.sky
export const powder_k = (b, age) => (!b.rain ? 1 : age === 2 ? SKIES.rain.powder : age === 3 ? SKIES.rain.shot : 1);
export const sea_ship_k = (b) => SKIES[b.sky]?.ship || 1;
export const sea_shot_k = (b) => SKIES[b.sky]?.guns || 1;

// ---------------------------------------------------------------- the city: rows for world_flow and world_mood
// f: what other systems add already; the same object comes back
export function sky_flow(c, pl, x, R = null, note = () => {}, f = {}) {
  const s = c.sky?.[pl.region],
    j = x.jobs?.farm;
  if (!j || !(s?.ash >= 0) || c.t > s.ash + (1 + ASH) * DAY) return f;
  const today = c.t < s.ash + DAY,
    all = (j.n * (x.s.good.farm / x.s.n.farm) * farm_day(c, x.season) * x.out) / Defs.CITY.trade.farm.jobs,
    n = all * (today ? SKIES.ashfall.farm - 1 : (REGIONS.ember.gift.ash || 1.3) - 1);
  if (!n) return f;
  note(R, 'food', today ? 'Ash on the fields' : 'Ash made the ground rich', n);
  f.food = (f.food || 0) + n;
  return f;
}
const DRINK = 90; // people one well serves in the heat; those of the desert know how to save
export function sky_mood(c, pl) {
  if (!c.full || pl.kind === 'site' || pl.folk_of === 'star' || kind_at(c, pl.p) !== 'heat' || pl.people < 80) return [];
  const wells = (stands(c, pl).n.well || 0) * (pl.region === 'star' ? REGIONS.star.gift.well : 1),
    short = 1 - (wells * DRINK) / pl.people;
  return short > 0.05 ? [{ text: 'Too few wells in this heat', n: -Math.round(5 * short * 10) / 10 }] : [];
}

// ---------------------------------------------------------------- words
const over = (id) => `over ${REGIONS[id].name}`;
export const known = (c, id) => id === c.me || c._list().some((q) => q.region === id && known_place(c, q.id));
export const foresees = (c) => has(c, 'almanac');
export function forecast(c, region = '') {
  const wise = foresees(c),
    out = [];
  for (const id of REGION_IDS) {
    if ((region && region !== id) || !known(c, id)) continue;
    const s = c.sky?.[id],
      kind = s?.now || 'clear',
      left = Math.max(0, Math.round((s?.until ?? c.t) - c.t)),
      o = { region: id, name: REGIONS[id].name, now: kind, text: SKIES[kind].name, does: SKIES[kind].does || '', left };
    if (wise && s?.next) {
      o.next = s.next.kind;
      o.in = left;
      o.text += `, then ${SKIES[s.next.kind].name.toLowerCase()} in ${left < 60 ? 'less than a minute' : `${Math.round(left / 60)} min`}`;
    }
    out.push(o);
  }
  return out;
}

// 'Rain now, clear sky next.' over a place
export function sky_words(c, p) {
  const s = c.sky?.[region_of(c, p)],
    wise = s?.next && foresees(c);
  return `${SKIES[kind_at(c, p)].name} now${wise ? `, ${SKIES[s.next.kind].name.toLowerCase()} next` : ''}.`;
}

const NEW = 25, // seconds the line stays after the sky has turned
  SOON = 45; // and before, for those with an almanac
// who of yours feels it, the one with most to lose first
function felt(c, id, kind) {
  const S = SKIES[kind];
  let best = null,
    b = 0;
  const put = (n, p, text) => {
    if (n > b) ((b = n), (best = { p, text }));
  };
  for (const a of c.armies.values()) {
    if (a.owner !== 'you' || region_of(c, a.p) !== id) continue;
    if (a.sea) S.ship && put(5, a.p, 'Your ships are slow and shoot badly.');
    else if (a.path?.length) {
      if ((S.march || 1) < 0.9 && !used_to(c, a.owner, kind)) put(4, a.p, `${a.name} ${verb(a.name, 'marches', 'march')} slower.`);
      else if ((S.see || 1) < 0.7) put(3, a.p, `${a.name} ${verb(a.name, 'sees', 'see')} hardly anything.`);
    } else if (S.powder && c.age_of('you') === 2) put(2, a.p, 'Wet powder: your guns are weak.');
  }
  for (const pl of c._list()) {
    if (pl.region !== id) continue;
    if (pl.owner === 'you') {
      if (kind === 'heat' && sky_mood(c, pl).length) put(3.5, pl.p, `${pl.name} needs more wells.`);
      if (kind === 'ashfall') put(1.5, pl.p, 'Poor fields today, rich ones for six days after.');
      if (S.see < 0.7 && [...c.lords.values()].some((l) => l.alive && at_war(c, 'you', l.id))) put(2.5, pl.p, `From ${pl.name} nobody sees far.`);
    }
  }
  return best;
}
export function sky_line(c) {
  if (!c.full) return null;
  const wise = foresees(c);
  let best = null;
  for (const id of REGION_IDS) {
    const s = c.sky?.[id];
    if (!s?.now) continue;
    const now = s.now !== 'clear' && c.t - s.from < NEW,
      soon = !now && wise && s.now === 'clear' && s.next.kind !== 'clear' && s.until - c.t < SOON;
    if (!now && !soon) continue;
    const kind = now ? s.now : s.next.kind,
      f = felt(c, id, kind);
    if (f && (!best || s.from > best.t))
      best = {
        t: s.from,
        id: `sky:${id}:${Math.round(s.from)}:${now ? 1 : 0}`,
        p: f.p,
        text: `${SKIES[kind].name} ${now ? '' : 'comes '}${over(id)}. ${now ? f.text : SKIES[kind].does}`,
      };
  }
  return best && { id: best.id, text: best.text, p: best.p };
}

// ---------------------------------------------------------------- the weather mast, near future
export const MAKES = ['clear', 'rain', 'mist', 'snow', 'storm', 'heat'];
const masts = (c, by) => c._list().some((q) => q.owner === by && q.kind !== 'site' && stands(c, q).n.weather_mast > 0);
export const SKY_ops = {
  weather(c, cmd, by = 'you') {
    const R = Object.hasOwn(REGIONS, cmd.region || '') && REGIONS[cmd.region],
      S = MAKES.includes(cmd.sky) && SKIES[cmd.sky];
    if (!has(c, 'weather', by)) return no('Nobody knows yet how to make weather. It is an invention of the near future.');
    if (!(by === 'you' ? masts(c, by) : true)) return no('First build a weather mast in one of your cities.');
    if (!R) return no('Choose a land for it.');
    if (!S) return no('That weather cannot be made.');
    if (by === 'you' && !known(c, cmd.region)) return no('You do not know that land yet.');
    const n = Math.floor(c.day / Defs.CITY.season);
    if (c.sky.mast?.[by] === n) return no('The mast has been used this season. It is ready again in the next one.');
    if (c.sky[cmd.region]?.now === cmd.sky && !c.sky[cmd.region].made) return no(`There is ${S.name.toLowerCase()} there already.`);
    return {
      ok: true,
      cost: {},
      rows: [],
      why: `${S.name} ${over(cmd.region)} for one day. ${S.does || 'Everybody sees far and marches well.'}`,
      act: () => {
        (c.sky.mast ||= {})[by] = n;
        const s = (c.sky[cmd.region] ||= {});
        change(c, cmd.region, s, cmd.sky, DAY);
        s.made = by;
      },
    };
  },
  weight: { weather: 2 },
};

on_slot('sky_step', sky_step);
