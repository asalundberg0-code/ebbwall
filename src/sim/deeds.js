// What won or lost a fight, in words, from what was counted in it. Used by field.js (counted man by man) and quick.js (from its sums).
// deed[side][key] = harm this side did (or was spared) by it, in men's worth. count[side][key] = the number that is told, where it is another one.
// Below: the line of a fight and its turning points (docs/full/war.md 9.2), kept only when a side has a plan.
import { n_many } from './leaf.js';
import { WAR } from './defs.js';
import { row_of } from './units.js';

const SAY = {
  arrows: ['Arrows of {A} found {n} men', 1],
  bolts: ['Crossbow bolts of {A} went through armor', 1],
  charge: ['The charge of {a} horses broke men', 1],
  stop: ['Horses ran onto the spears and pikes of {A}', 1.2],
  flank: ['{A} struck from the side and from behind', 1.2],
  wedge: ['The wedge of {A} broke the line', 1.3],
  shields: ['The shield wall of {A} stopped arrows', 1],
  loose: ['Loose ranks saved {A} from arrows', 0.9],
  ambush: ['The ambush: {A} struck first', 1.6],
  raid: ['{A} fell on sleeping men', 1.6],
  rank: ['{A} were the more seasoned men', 1.3],
  gear: ['{A} had better weapons and armor', 1.3],
  hill: ['{A} fought from higher ground', 1.2],
  oil: ['Boiling oil of {A} at the gate', 1.5],
  stakes: ['Horses ran onto the stakes of {A}', 1.5],
  ditch: ['The burning ditch of {A}', 1.5],
  stones: ['Stones thrown by {A}', 1],
  walls: ['{A} fought from walls and towers', 0.9],
  sap: ['Sappers of {A} dug and burned', 1.4],
  blades: ['{A} were stronger hand to hand', 0.6],
  number: ['{A} had more men', 0.8],
  hunger: ['Hungry and short of all: {A} fought badly', 1.3],
  kinds: ['{A} had the right soldiers against theirs', 1],
  hero: ['A hero led {A}', 1],
  // the full game (war.md 9.2). mines, landing, coast, board and torpedo wait for whoever counts them with tally()
  shots: ['The guns of {A} hit {n} men', 1],
  shells: ['Shells of {A} burst among {n} men', 1.1],
  cover: ['Cover saved about {n} of {o} men from shots', 1.1],
  pin: ['The fire of {A} kept {n} men flat on the ground', 1.2],
  guns_first: ['{A} silenced {n} guns early', 1.3],
  mines: ['Mines of {A} blew up under {n} men', 1.4],
  barrage: ['The barrage {A} called hit {n} men', 1.3],
  air: ['Strikes from the air for {A} hit {n} men', 1.3],
  ship: ['Ships of {A} fired on {n} men from the water', 1.3],
  tanks: ['The machines of {A} drove over the line', 1.1],
  stopped_tanks: ['{A} stopped {n} machines', 1.3],
  drones: ['Drones of {A} hunted guns and machines: {n} hit', 1.3],
  orbit: ['The strike from orbit for {A} hit {n} men', 1.5],
  reserve: ['The reserve of {A} came at the right moment: {n} fresh men', 1.5],
  rally: ['{A} were rallied: {n} men stood again', 1.5],
  charge_side: ['{A} charged and hit hard', 1.2],
  hole: ['{A} went through the gap: {n} men', 1.4],
  night: ['{A} saw better in the dark', 1],
  landing: ['{A} got {n} men ashore', 1.2],
  coast: ['Guns on the coast of {A} hit {n} boats', 1.2],
  board: ['{A} boarded {n} ships', 1.2],
  torpedo: ['Torpedoes of {A} hit {n} ships', 1.2],
  fire: ['Flames of {A} caught {n} men', 1.1],
  supply: ['{A} were short of supplies', 1.2],
  strat: ['The plan of {A} was the right answer to theirs', 1.2],
};
// Both sides did it: only what one did more.
const BOTH = new Set(['arrows', 'charge', 'rank', 'gear', 'flank', 'stones', 'shields', 'loose', 'shots', 'shells', 'cover', 'pin', 'charge_side', 'fire']),
  OURS = new Set(['reserve', 'rally', 'hole', 'landing', 'cover']), // the men in the sentence are those of the side it is about
  DEEP = new Set(['gear', 'rank']),
  WEAK = new Set(['hunger', 'supply']); // told of the side that suffers from it
// men fallen by arrows are told as a number; the rest speak for themselves
// count: see above; with it the rows also say their key and whose deed it was, for the lesson.
export function why_of(deed, you, over, came, lost = came, count = null) {
  const me = you === 0 || you === 1 ? you : over,
    out = [],
    name = (s, cap) =>
      you === 0 || you === 1
        ? s === you
          ? cap
            ? 'Your men'
            : 'your men'
          : cap
            ? 'Their men'
            : 'their men'
        : s === 0
          ? cap
            ? 'The defenders'
            : 'the defenders'
          : cap
            ? 'The attackers'
            : 'the attackers';
  const own = (s) => (you === 0 || you === 1 ? (s === you ? 'your' : 'their') : s === 0 ? "the defenders'" : "the attackers'");
  const small = Math.max(0.6, 0.03 * Math.min(came[0] || 1, came[1] || 1));
  for (const s of [0, 1])
    for (const k in deed[s]) {
      if (!SAY[k]) continue;
      let v = Math.min(deed[s][k], came[1 - s] || 1) - (BOTH.has(k) ? deed[1 - s][k] || 0 : 0);
      if (v < small) continue;
      const who = WEAK.has(k) ? 1 - s : s,
        n = count ? (count[s][k] ?? (k === 'arrows' ? Math.min(deed[s][k], lost[1 - s]) : deed[s][k])) : Math.min(deed[s][k], lost[1 - s]),
        text = SAY[k][0]
          .replace('{n}', String(Math.max(1, Math.round(Math.min(n, came[OURS.has(k) ? s : 1 - s] || n)))))
          .replace(/\b1 (fresh )?(men|machines|boats|ships)\b/, (_, a = '', w) => `1 ${a}${w === 'men' ? 'man' : w.slice(0, -1)}`)
          .replace(/^\{A\}/, name(who, true))
          .replace(/\{A\}/, name(who, false))
          .replace('{a}', own(who))
          .replace('{o}', own(who))
          .replace(/^(Your|Their) men had more men/, (_, w) => (w === 'Your' ? 'You had more men' : 'They had more men'));
      out.push({ text: text + '.', n: Math.round((s === me ? v : -v) * 10) / 10, v: v * SAY[k][1], ...(count ? { key: k, side: s } : null) });
    }
  out.sort((a, b) => b.v - a.v || (a.text < b.text ? -1 : 1));
  // Better weapons and more practice work through every arrow and blow and look small beside them: they are never the row that is left out (report.js weighs them)
  const deep = count ? out.slice(4).filter((x) => DEEP.has(x.key)) : [];
  return out
    .slice(0, 4 - deep.length)
    .concat(deep)
    .map(({ v, ...x }) => x);
}
// Prisoners: of those the beaten side lost alive, how many the winner takes.
export function taken_of(gone, horse, castle) {
  const u = {},
    f = castle ? WAR.taken.castle : horse ? WAR.taken.horse : WAR.taken.foot;
  for (const k in gone)
    if (!k.startsWith('hero_')) {
      const n = Math.round(gone[k] * f);
      if (n > 0) u[k] = n;
    }
  return u;
}
// What rank, gear, supply and food make of the men of one side: shares of harm and health, spirit added, speed. null = nothing special.
export function side_of(s) {
  if (!s.rank && !s.gear && !s.arts && !s.gift && s.supply === undefined && s.fed === undefined && !s.last) return null;
  const c = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d),
    sup = c(s.supply ?? 1, 0, 1, 1),
    fed = c(s.fed ?? 0.5, 0, 1, 0.5),
    w = c(s.gear?.weapon ?? 0, 0, 2, 0),
    a = c(s.gear?.armour ?? 0, 0, 2, 0);
  const W = (s.home && s.arts?.wall) || null,
    F = (k) => s.arts?.[k] || ONE,
    G = s.gift || NO_GIFT; // of his kingdom: kingdoms.js fight_gifts
  return {
    heart: G.heart,
    walls: G.walls,
    guns: G.guns,
    range: (k) => (G.range !== 1 && row_of(k)?.role === 'shot' ? G.range : 1),
    art: (k) => F(k)[0] * (W ? W[0] : 1) * (G.guns !== 1 && ['gun', 'siege'].includes(row_of(k)?.role) ? G.guns : 1),
    hide: (k) => F(k)[1] * (W ? W[1] : 1) * G.own * (G.foot !== 1 && row_of(k)?.body === 'foot' ? G.foot : 1),
    stone: (s.arts?.stone || 1) * G.guns,
    melee: 1 + (s.arts?.melee || 0) / 100, // for foot with a gun and a blade on it
    reload: 1 + (s.arts?.reload || 0) / 100, // for all who load powder
    rank: (k) => c(s.rank?.[k] ?? 0, 0, 3, 0),
    gear: 1 + WAR.gear.weapon.harm * w,
    coat: (1 + WAR.gear.armour.health * a) * (1 + (s.arts?.armour || 0) / 100),
    harm: 1 - WAR.supply.harm * (1 - sup),
    nerve: (W?.[2] || 0) + (s.arts?.nerve || 0) - WAR.supply.nerve * (1 - sup) + WAR.fed.nerve * (fed - 0.5) * 2 + (s.last ? 0.1 : 0),
    speed: 1 - WAR.supply.speed * (1 - sup),
  };
}
const NO_GIFT = { foot: 1, heart: 1, guns: 1, range: 1, own: 1, walls: 1 };
const ONE = [1, 1]; // what the inventions of its owner make of a kind: harm, health (research.js war_arts)
// The shape a kind begins in, from side.form.
export function form_of(s, k) {
  const f = s.form && (typeof s.form === 'string' ? s.form : s.form[k]),
    F = f && WAR.form[f];
  return F && F.gap && (!F.who || F.who.includes(k)) ? f : 'line';
}

// ---------------------------------------------------------------- the line of the fight and what moved it
// b.tale = { line, turns, said, count }: made by tale(b) in fights with a plan. The same words as at sea (sea.js _story).
export const TALE = { every: 5, most: 200, swing: 0.08, within: 10, turns: 4 };
const V = (x, y) => ({ x, y }),
  worths = new Map(),
  worth = (k) => {
    if (!worths.has(k)) worths.set(k, Math.max(4, row_of(k)?.price || 10));
    return worths.get(k);
  };
export const has_plan = (b) => !b.sea && !!b.sides?.some((s) => s.plan);
export const tale = (b) => (b.tale ||= { line: [[1, 1]], turns: [], said: [], count: [{}, {}], silent: [0, 0] });
// Something counted: v = its worth in men, n = the number that is told.
export function tally(b, side, key, v, n = v) {
  const d = b.deed[side],
    c = tale(b).count[side];
  d[key] = (d[key] || 0) + v;
  c[key] = (c[key] || 0) + n;
}
// A moment that may turn out to be a turning point. side: whom it helps · w: of two in the same seconds the greater is told.
export const say = (b, side, text, p, w) => void tale(b).said.push({ t: b.t, side, text: text + '.', p: p && V(p.x, p.y), w });

export const own = (b, s) => (b.you < 0 ? (s ? "The attackers'" : "The defenders'") : s === b.you ? 'Your' : 'Their');
export const they = (b, s) => (b.you < 0 ? (s ? 'The attackers' : 'The defenders') : s === b.you ? 'You' : 'They');
const low = (x) => x[0].toLowerCase() + x.slice(1);
// 'spearmen', 'musketeers'
export function folk(kind) {
  if (kind.startsWith('hero_')) return 'hero';
  const n = low(row_of(kind)?.name || 'men');
  return n.endsWith('man') ? n.slice(0, -3) + 'men' : n.endsWith('men') || n.endsWith('s') ? n : n + 's';
}
const whose = (b, g) => `${own(b, g.side)} ${folk(g.kind)}`;

// What a side can still do, as a share of all it brought. Men who fall back count a third, men who run nothing.
export function strength(b, s) {
  let v = 0,
    all = 0;
  for (const k in b.tally[s].came) all += b.tally[s].came[k] * worth(k);
  for (const g of b.groups) {
    if (g.side !== s || !g.alive || g.quit || g.state === 'rout') continue;
    const h = (g.state === 'back' ? 0.33 : 1) * (0.5 + 0.5 * Math.min(1, g.nerve / (g.nerve0 || 0.6)));
    for (const i of g.men) if (b.act[i] < 10) v += b.men_in(i) * worth(b.kinds_of()[b.kind[i]]) * h;
  }
  return all ? v / all : 0;
}
// Once a step, after everything has happened. from: how many events there were before it.
export function tale_step(b, from) {
  const T = tale(b),
    G = b.groups,
    E = b.events;
  for (let x = from; x < E.length; x++) {
    const e = E[x];
    switch (e.e) {
      case 'line_break':
        say(b, 1 - e.side, `${whose(b, G[e.group])} broke`, e.p, 3 + e.n / 40);
        break;
      case 'crash_in': {
        const g = G[e.group],
          h = G[e.to];
        if (e.how === 'stopped') say(b, 1 - e.side, `${whose(b, g)} ran onto ${low(whose(b, h))}`, e.p, 4);
        else
          say(
            b,
            e.side,
            `${whose(b, g)} ${{ front: 'crashed into', side: 'struck the side of', behind: 'struck from behind' }[e.how]} ${low(whose(b, h))}`,
            e.p,
            e.how === 'front' ? 2 : 4,
          );
        break;
      }
      case 'pinned': {
        const n = G[e.group].alive * b.scale;
        tally(b, 1 - e.side, 'pin', n * 0.12, n);
        say(b, 1 - e.side, `${whose(b, G[e.group])} had to lie flat under the fire`, e.p, 1.5);
        break;
      }
      case 'shell':
        if (e.kind === 'flame' && e.hit) tally(b, e.side, 'fire', e.hit * b.scale * 0.1, e.hit * b.scale);
        break;
      case 'rally':
        if (e.group !== undefined) say(b, e.side, `${whose(b, G[e.group])} turned around and stood again`, e.p, 2.5);
        break;
      case 'hero':
        if (e.state === 'dead') say(b, 1 - e.side, `${own(b, e.side)} hero fell`, e.p, 5);
        break;
      case 'leader':
        if (e.side !== undefined) say(b, 1 - e.side, `${own(b, e.side)} leader fell`, e.p, 4);
        break;
      case 'breach':
        say(b, 1, 'The wall came down', e.p, 4);
        break;
      case 'gate_down':
        say(b, 1, 'The gate fell', e.p, 4);
        break;
      case 'help':
        say(
          b,
          e.side,
          `${n_many(e.n * b.scale, 'fresh man', 'fresh men')} came to help ${b.you < 0 ? (e.side ? 'the attackers' : 'the defenders') : e.side === b.you ? 'you' : 'them'}`,
          e.p,
          4,
        );
        break;
      case 'pour':
        say(b, 0, 'Boiling oil came down at the gate', e.p, 2.5);
        break;
      case 'ditch':
        say(b, 0, 'The ditch burned', e.p, 2.5);
        break;
    }
  }
  if (b.tick % 20 === 13) silenced(b, T);
  if (b.tick % (TALE.every * 20) === 0) story(b, T);
}
// All the guns of a side gone while the fight is young.
function silenced(b, T) {
  if (b.t > 100) return;
  for (const s of [0, 1]) {
    let had = 0,
      left = 0;
    for (const g of b.groups)
      if (g.side === s && ['gun', 'siege'].includes(row_of(g.kind)?.role)) {
        had += g.n0;
        if (g.state !== 'rout' && !g.quit) left += g.alive;
      }
    if (!had || left || T.silent[s]) continue;
    T.silent[s] = 1;
    tally(b, 1 - s, 'guns_first', had * b.scale * 2, had * b.scale);
    say(b, 1 - s, `${own(b, s)} guns fell silent`, null, 3.5);
  }
}
function story(b, T) {
  const L = T.line,
    now = [strength(b, 0), strength(b, 1)].map((v) => Math.round(v * 1000) / 1000),
    was = L[Math.max(0, L.length - TALE.within / TALE.every)],
    d = now[0] - was[0] - (now[1] - was[1]);
  if (L.length < TALE.most) L.push(now);
  if (Math.abs(d) >= TALE.swing) {
    const s = d > 0 ? 0 : 1,
      best = T.said.filter((q) => q.side === s && q.t >= b.t - TALE.within).sort((x, y) => y.w - x.w || x.t - y.t)[0];
    if (best) {
      T.said.splice(T.said.indexOf(best), 1);
      T.turns.push({ t: Math.round(best.t), text: best.text, side: s, d: Math.round(Math.abs(d) * 100) / 100, ...(best.p ? { p: best.p } : null) });
      T.turns.sort((x, y) => y.d - x.d || x.t - y.t);
      T.turns.length = Math.min(TALE.turns, T.turns.length);
    }
  }
  T.said = T.said.filter((q) => q.t > b.t - TALE.within - TALE.every);
}
// What is only known when it is over: machines lost, supplies, eyes in the dark, whose plan answered whose. odds: STRAT_ODDS.
export function last_deeds(b, deed, odds = {}) {
  const c = tale(b).count.map((x) => ({ ...x })),
    size = [0, 1].map((s) => Object.keys(b.tally[s].came).reduce((n, k) => n + b.tally[s].came[k], 0)),
    big = Math.min(size[0], size[1]),
    strat = b.sides.map((q) => q.plan?.strat || '');
  for (const s of [0, 1]) {
    const f = 1 - s;
    let lost = 0,
      steel = 0;
    for (const k in b.tally[s].came)
      if (row_of(k)?.body === 'steel') {
        steel += b.tally[s].came[k];
        lost += b.tally[s].dead[k] || 0;
      }
    if (lost) {
      deed[f].stopped_tanks = lost * 4;
      c[f].stopped_tanks = lost;
    }
    if (steel - lost > 0 && b.over === s) deed[s].tanks = (steel - lost) * 2;
    if (b.makes[s] && b.makes[s].harm < 0.99) deed[f].supply = (1 - b.makes[s].harm) * big;
    if (b.night && b.eyes[s] && !b.eyes[f]) deed[s].night = 0.06 * big;
    const v = odds[strat[s]]?.[strat[f]] || 0;
    if (v > 0) deed[s].strat = v * big * 0.4;
  }
  return c;
}
// What the report of a fight with a plan has besides.
export const tale_of = (b) => {
  const T = tale(b);
  return {
    strat: b.sides.map((q) => q.plan?.strat || ''),
    turns: [...T.turns].sort((x, y) => x.t - y.t),
    line: T.line.map((q) => [...q]),
    scale: b.scale,
  };
};
