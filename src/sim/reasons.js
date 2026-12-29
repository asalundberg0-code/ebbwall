// Why a fight is likely to go as the forecast says: at most four reasons that lead from an even fight (50) to the chance shown.
// The even fight: the same men on both sides, nobody famous, no walls, by day. Every difference is put in alone and taken out alone; its share is the mean of the two.
// What a match is worth is measured by the caller: with real fights (scry.js) or with the quick sums (sums(), at once).
import { odds, works, Q, worth_of } from './quick.js';
import { STRATS } from './strategy.js';
import { row_of } from './units.js';

const count = (u) => {
  let n = 0;
  for (const k in u) n += u[k] || 0;
  return n;
};
const NAME = {
  archer: 'archers',
  bowman: 'bowmen',
  spear: 'spearmen',
  footman: 'footmen',
  swords: 'swordsmen',
  armoured: 'armored men',
  raider: 'raiders',
  knight: 'knights',
  crossbow: 'crossbowmen',
  pike: 'pikemen',
  rider: 'riders',
  scout: 'scouts',
  sapper: 'sappers',
  crew: 'crew',
  mason: 'masons',
  militia: 'militia',
};
const ONE = {
  archer: 'archer',
  bowman: 'bowman',
  spear: 'spearman',
  footman: 'footman',
  swords: 'swordsman',
  armoured: 'armored man',
  raider: 'raider',
  knight: 'knight',
  crossbow: 'crossbowman',
  pike: 'pikeman',
  rider: 'rider',
  scout: 'scout',
  sapper: 'sapper',
  mason: 'mason',
};
// 'pikemen', 'field cannons': n of a kind, whatever its age
export const name_men = (k, n = 2) => {
  if (n === 1 ? ONE[k] : NAME[k]) return n === 1 ? ONE[k] : NAME[k];
  const w = (row_of(k)?.name || k).toLowerCase();
  return n === 1 || /s$|men$|crew$/.test(w) ? w : /man$/.test(w) ? w.replace(/man$/, 'men') : /y$/.test(w) ? w.replace(/y$/, 'ies') : w + 's';
};
// n men in the same mixture as u, whole men
function like(u, n) {
  const all = count(u) || 1,
    L = Object.keys(u)
      .filter((k) => u[k] > 0)
      .map((k) => ({ k, x: (u[k] / all) * n })),
    o = {};
  let left = n;
  for (const q of L) {
    q.n = Math.floor(q.x);
    left -= q.n;
  }
  L.sort((a, b) => b.x - b.n - (a.x - a.n) || (a.k < b.k ? -1 : 1));
  for (const q of L) {
    if (left > 0) {
      q.n++;
      left--;
    }
    if (q.n) o[q.k] = q.n;
  }
  return o;
}
// the one or two kinds that weigh most here, by number and worth
const weigh = (u, k) => u[k] * (Q.kind[k]?.worth ?? Q.worth[k] ?? worth_of(k) / 6);
const kinds = (u) => {
  const L = Object.keys(u)
      .filter((k) => u[k] > 0)
      .sort((a, b) => weigh(u, b) - weigh(u, a) || (a < b ? -1 : 1)),
    big = L.filter((k, i) => !i || (i < 2 && weigh(u, k) >= weigh(u, L[0]) * 0.3));
  return big.map((k) => name_men(k, u[k])).join(' and ');
};
const same = (a, b) => {
  const x = count(a) || 1,
    y = count(b) || 1;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (Math.abs((a[k] || 0) / x - (b[k] || 0) / y) > 0.04) return false;
  return true;
};

// What is not even in this match: [{ text(share), off(g) }]; off makes it even in g, a copy of its own. name(hero) -> its name.
export function differences(f, name = (h) => h.name || '') {
  const [d, s] = f.sides,
    L = [],
    put = (text, off, walls = false) => L.push({ text: typeof text === 'function' ? text : () => text, off, walls }),
    n1 = count(s.units),
    n0 = count(d.units);
  const at = d.home ? works(f.world, f.place) : null,
    bare = (q) => ({ weapon: 0, armour: 0 }),
    e = count(s.engines);
  if (!same(s.units, d.units))
    put(
      (n) => {
        const a = kinds(s.units),
          b = kinds(d.units);
        if (a === b) return n > 0 ? 'Your mixture of soldiers is better' : 'Their mixture of soldiers is better';
        return n > 0 ? `Your ${a} are better than their ${b}` : `Their ${b} are better than your ${a}`;
      },
      (g) => {
        g.sides[1].units = like(g.sides[0].units, count(g.sides[1].units));
      },
    );
  if (n1 !== n0)
    put(n1 > n0 ? `${n1} of yours against ${n0}` : `Only ${n1} of yours against ${n0}`, (g) => {
      g.sides[1].units = like(g.sides[1].units, count(g.sides[0].units));
    });
  if (at && at.len >= 25)
    put(
      (n) =>
        n > 0
          ? 'They are spread out along their walls'
          : `Their walls${at.towers ? ` and ${at.towers} ${at.towers === 1 ? 'tower' : 'towers'}` : ''}${e ? '' : ', and you have no ladders'}`,
      (g) => {
        g.sides[0].home = false;
        g.open = true;
      },
      true,
    );
  if (at && at.len >= 25 && e)
    put(`Your ${e === 1 ? 'siege engine' : 'siege engines'}`, (g) => {
      g.sides[1].engines = {};
    });
  if (s.hero)
    put(`${name(s.hero) || 'A hero'} leads you`, (g) => {
      g.sides[1].hero = '';
    });
  if (d.hero)
    put(`${name(d.hero) || 'A hero'} leads them`, (g) => {
      g.sides[0].hero = '';
    });
  if (count(s.rank))
    put('Your men have fought before', (g) => {
      g.sides[1].rank = {};
    });
  if (count(d.rank))
    put('Theirs have fought before', (g) => {
      g.sides[0].rank = {};
    });
  if (count(s.gear))
    put('Your better weapons and armor', (g) => {
      g.sides[1].gear = bare();
    });
  if (count(d.gear))
    put('Their better weapons and armor', (g) => {
      g.sides[0].gear = bare();
    });
  // what each side has learned for war; the walls count only for those at home
  const learned = (q) => {
    const { wall, ...o } = q.arts || {};
    return JSON.stringify(q.home ? { ...o, wall } : o);
  };
  if (learned(s) !== learned(d))
    put(
      (n) => (n > 0 ? 'You have learned more for war than they have' : 'They have learned more for war: drill, powder, armor'),
      (g) => {
        g.sides[0].arts = g.sides[1].arts;
      },
    );
  if ((s.supply ?? 1) < 0.95)
    put('Your men are hungry', (g) => {
      g.sides[1].supply = 1;
    });
  if ((d.supply ?? 1) < 0.95)
    put('They are hungry', (g) => {
      g.sides[0].supply = 1;
    });
  if (s.raid)
    put('They sleep, and it is night', (g) => {
      g.sides[1].raid = false;
      g.night = false;
    });
  if (s.ambush)
    put('Your ambush', (g) => {
      g.sides[1].ambush = false;
    });
  if (d.ambush)
    put('They lie in wait', (g) => {
      g.sides[0].ambush = false;
    });
  // the full game: the plans, the way in, who leads them
  const plain = (q) => ({ ...q.plan, strat: '' }),
    S = STRATS[s.plan?.strat],
    T = STRATS[d.plan?.strat];
  if (S && T)
    put(
      (n) =>
        S.beats.includes(d.plan.strat) || T.beats.includes(s.plan.strat)
          ? `"${S.name}" is ${n > 0 ? 'a good' : 'a bad'} answer to what they will do`
          : `"${S.name}" ${n > 0 ? 'suits your men' : 'does not suit your men'}`,
      (g) => {
        g.sides[1].plan = plain(s);
        g.sides[0].plan = plain(d);
      },
    );
  if (f.hard && f.hard !== 3 && at)
    put(f.hard < 3 ? 'You have found an easy way in' : 'You chose a hard way in', (g) => {
      g.hard = 3;
    });
  if (f.gate === 'bought')
    put('The gatekeeper is yours', (g) => {
      g.gate = false;
    });
  if (f.gate === 'open' || f.nerve)
    put(
      (n) => (n < 0 ? 'The siege has worn out your men' : f.gate === 'open' ? 'The siege has opened a way in' : 'The siege has shaken their men'),
      (g) => {
        if (g.gate === 'open') g.gate = false;
        g.nerve = 0;
      },
    );
  if (s.plan && d.plan && Math.abs((s.skill || 3) - (d.skill || 3)) >= 1)
    put(
      (n) => (n > 0 ? 'You have the better general' : 'They have the better general'),
      (g) => {
        g.sides[1].skill = g.sides[0].skill;
      },
    );
  return L;
}
// The page's own suggestion is never just called bad: the same line, and why it is still what the general would do.
export const still_best = (why) =>
  why.map((x) => (x.n < 0 && /^"(.+)" is a bad answer to what they will do$/.test(x.text) ? { ...x, text: x.text.replace(/ is a bad .*/, ' is what they reckon with, but your general finds no better plan for these men') } : x));
// The matches to measure: the even one first, then for each difference the match with it alone and the match without it, then the match itself.
export function matches(f, L) {
  const made = (skip) => {
    const g = { ...f, sides: f.sides.map((q) => ({ ...q, units: { ...q.units } })) };
    L.forEach((q, i) => {
      if (skip(i)) q.off(g);
    });
    return g;
  };
  return [made(() => true), ...L.flatMap((q, i) => [made((j) => j !== i), made((j) => j === i)]), made(() => false)];
}
// v: what each of these matches is worth to side 1, -1 .. 1 (0: even). win: the chance shown, 0 .. 1. -> [{ text, n }], n in hundredths, together win - 50.
// noise: shares smaller than this (of 1) are not told apart from chance and stand under everything else. home: they are in a place of theirs.
// both: at most three for you and two against you, as the full game shows them; else the four that weigh most.
export function lead(L, v, win, noise = 0, home = false, both = false) {
  const last = v.length - 1,
    all = Math.round(win * 100) - 50,
    rows = L.map((q, i) => ({ q, w: (v[1 + 2 * i] - v[0] + v[last] - v[2 + 2 * i]) / 2 }));
  rows.push({
    q: { text: (n) => (n > 0 ? 'You strike first' : home && !L.some((q) => q.walls) ? 'They fight at home' : 'They stand and wait for you') },
    w: v[0],
  });
  // shares for and against are stretched against each other until they lead to the chance; none changes its side
  const stretch = (R) => {
    let P = 0,
      N = 0;
    for (const r of R)
      if (r.w > 0) P += r.w;
      else N -= r.w;
    const s = P > 1e-6 ? (all + Math.sqrt(all * all + 4 * P * N * 2500)) / (100 * P) : N > 1e-6 && all < 0 ? (N * 50) / -all : 0;
    return R.map((r) => ({ ...r, n: s > 0 ? (r.w > 0 ? r.w * 50 * s : (r.w * 50) / s) : 0 }));
  };
  const L1 = stretch(rows).sort((a, b) => Math.abs(b.n) - Math.abs(a.n)),
    clear = L1.filter((r) => Math.abs(r.w) >= noise && Math.abs(r.n) >= 1),
    side = (z, k) => clear.filter((r) => Math.sign(r.n) === z).slice(0, k),
    R = both ? [...side(1, 3), ...side(-1, 2)] : clear.slice(0, 4),
    left = () => L1.reduce((n, r) => (R.includes(r) ? n : n + r.n), 0);
  if (Math.abs(left()) >= 5) {
    if (both) {
      const z = Math.sign(left()),
        mine = R.filter((r) => Math.sign(r.n) === z);
      if (mine.length >= (z > 0 ? 3 : 2)) R.splice(R.indexOf(mine.at(-1)), 1); // room for the rest
    } else while (R.length > 3) R.pop();
    const n = left();
    if (Math.abs(n) >= 1) R.push({ q: { text: () => 'Everything else' }, n });
  }
  // whole numbers that still add up: what is missing goes to the largest on the side it pulls to
  const out = R.map((r) => ({ text: r.q.text(r.n), n: Math.round(r.n) || Math.sign(r.n) }));
  let miss = all - out.reduce((n, r) => n + r.n, 0);
  if (miss) {
    const to =
      out.filter((r) => Math.sign(r.n) === Math.sign(miss)).sort((a, b) => Math.abs(b.n) - Math.abs(a.n))[0] ||
      out.filter((r) => Math.abs(r.n) > Math.abs(miss)).sort((a, b) => Math.abs(b.n) - Math.abs(a.n))[0];
    if (to) to.n += miss;
    else out.push({ text: 'Chance', n: miss });
  }
  return out.filter((r) => r.n).sort((a, b) => Math.abs(b.n) - Math.abs(a.n));
}
// At once, from the quick sums alone.
export function sums(f, win, name) {
  const L = differences(f, name),
    v = matches(f, L).map((g) => {
      const x = odds(g, g.sides[0].home ? works(g.world, g.place) : null);
      return Number.isFinite(x) ? Math.max(-3, Math.min(3, x)) / 3 : 0;
    });
  return lead(L, v, win);
}
