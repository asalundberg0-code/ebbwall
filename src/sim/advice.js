// Advice that learns. Every new building, whoever ordered it, is on trial for a day: nobody advises or builds a second one of its kind in that place before
// it has shown what it brings. If the trouble it is against is no smaller then, the same thing in the same place is not advised again until the trouble was
// over or two seasons have gone. The council asks the same question through helps() in worth.js. Homes are the exception: people move in by the dozen.
//   on_trial(c, kind, place)   the newest one there is less than a day old
//   failed(c, kind, place)     it was built, a day went by, and it did not help
//   cure(list, lack, key)      one fix that takes away all of the lack: a single one, the mildest first, else several as one order
// c.trials = { m: {gold, food} as they were ten seconds ago, n: {place: {kind: buildings}}, t: {key: {t, was}}, bad: {key: t}, all: 1 = n counts every kind }. Saved as it stands.
import { Defs } from './defs.js';
import { stands } from './city.js';
import { flow_all } from './explain.js';
import { FOOD_TRADES } from './leaf.js';

const DAY = Defs.CITY.day,
  FORGET = 6 * DAY,
  LEAST = 0.1; // so much of the trouble has to go, as in council/gate.js
// a function and not a const: worldsum.js needs it while loading
export function advice_new() {
  return { m: null, n: {}, t: {}, bad: {}, all: 1 };
}
const AGAINST = { market: 'gold', tavern: 'mood', chapel: 'mood', well: 'mood', garden: 'mood', workshop: 'mood' };
for (const k of FOOD_TRADES) AGAINST[k] = 'food';
const counted = (kind) => kind !== 'house' && Object.hasOwn(Defs.HOUSE, kind);
const LOW = { gold: 0, food: 0, mood: 42 };
const id = (kind, place) => `${kind}:${place}`;
// built since the last look counts too: the step below comes only every ten seconds, and a quick hand put three markets into that hole
const just_built = (c, kind, place) => {
  const old = c.trials?.n[place],
    pl = old && c.places.get(place);
  return !!pl && (stands(c, pl).n[kind] || 0) > (old[kind] || 0);
};
const there = (c, kind, place) => {
  const pl = c.places.get(place);
  return !!pl && stands(c, pl).n[kind] > 0; // taken down again: nothing is on trial
};
export const on_trial = (c, kind, place) =>
  (c.trials?.t[id(kind, place)] !== undefined && there(c, kind, place)) || (counted(kind) && (c.trials?.all || Object.hasOwn(AGAINST, kind)) && just_built(c, kind, place));
export const failed = (c, kind, place) => c.trials?.bad[id(kind, place)] !== undefined;
export const tried = (c, kind, place) => on_trial(c, kind, place) || failed(c, kind, place);

export function advice_step(c) {
  const A = c.trials;
  if (!A) return;
  const f = flow_all(c),
    now = { gold: f.gold, food: f.food },
    was = A.m || now,
    value = (what, pl, M) => (what === 'mood' ? (pl.aim ?? pl.mood) : M[what]),
    every = A.all; // a save from before every kind was counted: the first look only counts
  for (const pl of c._list()) {
    if (pl.owner !== 'you' || pl.kind === 'site') {
      delete A.n[pl.id];
      continue;
    }
    const n = stands(c, pl).n,
      old = A.n[pl.id],
      o = {};
    for (const k in n) {
      if (!n[k] || !counted(k)) continue;
      o[k] = n[k];
      const what = AGAINST[k];
      if (!old || !(n[k] > (old[k] || 0)) || !(what || every)) continue;
      // The trouble may have come after the last look: then what it is now is what it was built against. No trouble at all: it only counts as new.
      const v = what ? value(what, pl, was) : 0,
        now_v = what ? value(what, pl, now) : 0;
      A.t[id(k, pl.id)] = { t: c.t, was: what && v >= LOW[what] ? Math.min(v, now_v) : v, s: c.season };
      delete A.bad[id(k, pl.id)];
    }
    A.n[pl.id] = o;
  }
  A.all = 1;
  for (const key in A.t) {
    const [kind, place] = key.split(':'),
      pl = c.places.get(place),
      x = A.t[key],
      what = AGAINST[kind];
    if (pl?.owner !== 'you') {
      delete A.t[key];
      continue;
    }
    if (c.t - x.t < DAY) continue;
    if (!what || x.was >= LOW[what]) {
      delete A.t[key]; // built against nothing: there is nothing to judge
      continue;
    }
    const v = value(what, pl, now),
      j = pl.jobs.find((q) => q.id === kind),
      empty = !!j && j.n < j.max / 2,
      // food goes up and down with the seasons: in another one only the hands are counted
      better = v >= LOW[what] || (what === 'food' && x.s !== c.season ? !empty : v - x.was >= Math.max(1, (LOW[what] - x.was) * LEAST));
    delete A.t[key];
    if (!better) A.bad[key] = c.t;
  }
  for (const key in A.bad) {
    const [kind, place] = key.split(':'),
      pl = c.places.get(place);
    if (pl?.owner !== 'you' || c.t - A.bad[key] > FORGET || value(AGAINST[kind], pl, now) > LOW[AGAINST[kind]] + 1) delete A.bad[key];
  }
  A.m = now;
}

// ---------------------------------------------------------------- one fix that is enough
// A fix: { text: 'What: +N gold a day.', [key]: how much it brings, cmd | build, also, rank: 0 is the mildest, less(n): the same thing just large enough for n }
const ENOUGH = 0.98,
  name = (x) => x.text.split(/: (?:they work again, )?[+]|[.]$/)[0].replace(/^./, (a) => a.toLowerCase());
export function cure(list, lack, key, unit = '') {
  const L = list.filter((x) => x[key] > 0 && (x.cmd || x.build)).sort((a, b) => (a.rank ?? 5) - (b.rank ?? 5) || b[key] - a[key]);
  const one = L.find((x) => x[key] >= lack * ENOUGH);
  if (one) return Object.assign(one, { cures: true });
  let left = lack;
  const parts = [];
  for (const x of L) {
    if (left <= lack * (1 - ENOUGH)) break;
    if (x.build && parts.some((p) => p.build)) continue; // one page, one spot: a second building comes next time
    const same = parts.findIndex((p) => p.cmd && x.cmd && p.cmd.do === x.cmd.do && p.cmd.place === x.cmd.place && p.cmd.trade === x.cmd.trade);
    if (same >= 0) {
      // the same order, one step further: instead of the smaller one, not on top of it
      if (x[key] <= parts[same][key]) continue;
      left += parts[same][key];
      parts.splice(same, 1);
    }
    const y = x.less?.(left) || x;
    parts.push(y);
    left -= y[key];
  }
  // what turned out not to be needed goes again
  for (const p of [...parts].sort((a, b) => a[key] - b[key]))
    if (parts.length > 1 && left + p[key] <= lack * (1 - ENOUGH)) {
      parts.splice(parts.indexOf(p), 1);
      left += p[key];
    }
  if (parts.length < 2) return parts[0] ? Object.assign(parts[0], { cures: left <= lack * (1 - ENOUGH) }) : null;
  const main = parts.find((p) => p.build) || parts[0],
    all = lack - left;
  return {
    ...main,
    text: `Together: ${parts.map(name).join('; ')}: +${Math.round(all)} ${unit}.`,
    [key]: Math.round(all),
    also: [...(main.also || []), ...parts.filter((p) => p !== main).flatMap((p) => [p.cmd, ...(p.also || [])])],
    cures: left <= lack * (1 - ENOUGH),
  };
}
