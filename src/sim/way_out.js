// "Not enough saltpeter": what helps now, each tried first, so that the button never leads nowhere.
//   ways_out(c, what, need, place)   what: the words of a refusal ("Not enough steel: it takes 34 and you have 7.") or a good.
//                             -> at most two of [{ id, btn: words for a button, text: a whole sentence, cmd | build, gold }]: one that helps at once, one that lasts
//   still_short(c, words)    is that refusal still true?
//   go_way(c, w)              the exact order for it, { cmd } or { why } (a building gets its spot here)
//   late_needs(c, pl)         from the world wars on: what is worth building in this city now, [{ kind, why }]. kind 'districts' = the page of districts
import { Defs } from './defs.js';
import { SKIN } from './eras.js';
import { KEYS, KEY_GOODS, MAKERS } from './goods_table.js';
import { name_of, sellers, key_room } from './goods.js';
import { buy_price } from './research.js';
import { key_fixes } from './problems_full.js';
import { fix_cmd } from './problems.js';
import { stands, count } from './city.js';
import { opened } from './ages.js';
import { block_limit } from './districts.js';
import { seat } from './seat.js';
import { now_kind, price_of } from './units.js';

const low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  BASIC = ['food', 'wood', 'stone', 'iron'],
  called = (c, kind) => SKIN[kind]?.[c.age - 1] || Defs.HOUSE[kind].name, // as it is called in this age
  costs = (o) => {
    const L = Object.entries(o || {}).filter(([, n]) => n >= 0.5);
    return L.length ? ` (${L.map(([k, n]) => `${Math.ceil(n)} ${low(name_of(k))}`).join(', ')})` : '';
  },
  KEEP = 10; // seconds an answer stays good: to look for ground is dear

// the good and how much of it is missing, out of the words of a refusal
export function short_in(c, words) {
  const m = /(?:not enough|no|short of|too little) ([a-z][a-z ]*?)(?=[:.,]| left| for | in |$)(?::? it takes ([\d,]+) and you have ([\d,]+))?/i.exec(
    words || '',
  );
  if (!m) return null;
  const word = m[1].trim().toLowerCase(),
    all = [...BASIC, ...Object.keys(KEYS), ...KEY_GOODS.flat().filter(Boolean)],
    key = all.find((k) => k === word || name_of(k).toLowerCase() === word);
  const n = (s) => +(s || '0').replace(/,/g, '');
  return key ? { key, need: m[2] ? Math.max(1, n(m[2]) - n(m[3])) : 0 } : null;
}
// is what these words say still so? What no number stands in counts as true
export function still_short(c, words) {
  const x = short_in(c, words),
    m = /it takes ([\d,]+)/i.exec(words || '');
  if (!x || !m) return true;
  return (KEYS[x.key] || !BASIC.includes(x.key) ? c.vault?.keys[x.key] || 0 : c.wealth(x.key)) < +m[1].replace(/,/g, '');
}
function buy(c, key, need) {
  const h = seat(c),
    gold = h?.store.gold || 0;
  if (BASIC.includes(key)) {
    const each = buy_price(c, key),
      n = Math.min(Math.ceil(Math.max(need, 100) / 10) * 10, Math.floor((gold * 0.5) / each / 10) * 10),
      cmd = { do: 'trade', place: h?.id, good: key, n };
    if (!h || n < 10) return null;
    const r = c.preview(cmd);
    return r.ok ? { id: 'buy', n, gold: Math.ceil(r.cost.gold), cmd, from: 'the market' } : null;
  }
  const room = Math.floor(key_room(c) - (c.vault.keys[key] || 0)),
    want = Math.max(need, 20),
    most = (s) => Math.min(s.n, room, want, Math.floor((gold * 0.5) / s.price)),
    L = sellers(c, key, want),
    s = L.find((x) => most(x) >= Math.max(need, 1)) || [...L].sort((a, b) => most(b) - most(a))[0], // the cheapest who has enough, else who has most
    n = s ? most(s) : 0,
    cmd = n >= 1 && { do: 'buy_key', key, n, from: s.id },
    r = cmd && c.preview(cmd);
  return r?.ok ? { id: 'buy', n, gold: Math.ceil(r.cost.gold), cmd, from: s.name } : null;
}
// Works that make something else now could make steel or chips
function turn(c, key) {
  if (key !== 'steel' && key !== 'chips') return null;
  for (const D of c.districts || []) {
    const pl = D.kind === 'works' && D.makes !== key && c.places.get(D.place);
    if (!pl || pl.owner !== 'you') continue;
    const cmd = { do: 'district', id: D.id, makes: key };
    if (c.preview(cmd).ok)
      return {
        id: 'turn',
        btn: `Works in ${pl.name} make ${low(name_of(key))}`,
        text: `Let the works in ${pl.name} make ${low(name_of(key))} from now on.`,
        gold: 0,
        cmd,
      };
  }
  return null;
}
// "Battle tanks need a motor pool here.": build it, or what its price lacks
function house_in(c, words, place) {
  const word =
      /build another ([a-z ]+?)[.]?$/i.exec(words || '')?.[1]?.toLowerCase() ||
      (/A barracks has/.test(words) ? 'barracks' : '') ||
      /needs? an? ([a-z ]+?)(?: or an? [a-z ]+)?(?: here)?[.]?$/i.exec(words || '')?.[1]?.toLowerCase(),
    kind =
      word &&
      Object.getOwnPropertyNames(Defs.HOUSE).find(
        (k) => [Defs.HOUSE[k].name, ...(SKIN[k] || [])].some((x) => x.toLowerCase() === word) && opened(c, k),
      );
  if (!kind || !c.places.get(place)) return null;
  const build = { kind, place },
    r = fix_cmd(c, { build });
  if (r.cmd)
    return [
      {
        id: 'build',
        btn: `Build: ${called(c, kind)}${costs(r.cost)}`,
        text: `Build the ${word} in ${c.places.get(place).name}.`,
        gold: r.cost?.gold || 0,
        build,
      },
    ];
  return /not enough/i.test(r.why) ? ways_out(c, r.why) : [];
}
export function ways_out(c, what, need = 0, place = '') {
  if (!c.full || !c.vault || !seat(c)) return [];
  if (place && /needs? an? |build another |a barracks has/i.test(what)) {
    const k = 'house:' + what + place,
      was = c._ways?.[k];
    if (was && c.t - was.t < KEEP) return was.L;
    const L = house_in(c, what, place);
    if (L) {
      (c._ways ||= {})[k] = { t: c.t, gold: 0, L };
      return L;
    }
  }
  let key = what;
  if (!KEYS[what] && !BASIC.includes(what)) {
    const x = short_in(c, what);
    if (!x) return [];
    key = x.key;
    need ||= x.need;
  }
  const K = (c._ways ||= {}),
    id = key + ':' + need,
    old = K[id];
  // a kept button must still say what is taken
  const asks = (w) => Math.ceil(c.preview(w.cmd).cost?.gold || 0);
  if (old && c.t - old.t < KEEP && old.L.every((w) => w.id !== 'buy' || asks(w) === w.gold)) return old.L;
  const L = [],
    b = buy(c, key, need),
    name = low(name_of(key));
  if (b) L.push({ ...b, btn: `Buy ${b.n}: ${b.gold} gold`, text: `Buy ${b.n} ${name} from ${b.from} for ${b.gold} gold.` });
  const t = turn(c, key);
  if (t) L.push(t);
  else if (KEYS[key]) {
    const f = key_fixes(c, key).find((x) => (x.build || x.cmd?.do === 'dig_works') && fix_cmd(c, x).cmd);
    if (f) {
      const pl = c.places.get(f.build?.place || f.cmd.place),
        price = costs(fix_cmd(c, f).cost);
      L.push({
        id: f.build ? 'build' : 'dig',
        btn: (f.build ? `Build: ${called(c, f.build.kind)}` : `Dig in ${pl.name}`) + price,
        text: f.text,
        gold: 0,
        ...(f.build ? { build: f.build } : { cmd: f.cmd }),
      });
    }
  }
  K[id] = { t: c.t, gold: b?.gold || 0, L };
  return L;
}
export const go_way = (c, w) => fix_cmd(c, w);

// ---------------------------------------------------------------- what a city lacks in the later ages
export function late_needs(c, pl) {
  const out = [],
    n = stands(c, pl).n,
    put = (kind, yes, why) => {
      if (yes && (kind === 'districts' || (opened(c, kind) && !n[kind]))) out.push({ kind, why });
    },
    lived = c.mine().filter((q) => q.kind !== 'site' && q.kind !== 'village'),
    any = (k) => lived.some((q) => stands(c, q).n[k]);
  if (!c.full || c.age < 4 || pl.kind === 'village' || pl.kind === 'site') return out;
  // what the soldiers and tanks of today are made of, and nobody makes
  const P = {};
  for (const old of ['spear', 'archer']) Object.assign(P, price_of(c, 'you', now_kind(c, old)));
  for (const k of new Set([...Object.keys(P).filter((g) => KEYS[g]), ...KEY_GOODS[c.age].filter((g) => KEYS[g])])) {
    if ((c.vault.keys[k] || 0) >= 20 || c.vault.sum?.keys?.[k]?.got > 1) continue;
    const f = key_fixes(c, k).find((x) => x.build?.place === pl.id);
    if (f && !out.some((x) => x.kind === f.build.kind))
      out.push({
        kind: f.build.kind,
        why: MAKERS[f.build.kind]?.out?.[k]
          ? `No ${low(name_of(k))} comes in, and soldiers and machines need it.`
          : `No ${low(name_of(k))} comes in: what it is made of is missing.`,
      });
    if (out.length > 1) break;
  }
  const free = Math.floor(pl.room - pl.people);
  if (block_limit(pl)) put('districts', free < Math.max(10, pl.people * 0.04), `Only ${Math.max(0, free)} free beds. Paint a district of homes.`);
  if (count(pl.garrison) < 12 && c.room_left() < 12) out.push({ kind: 'barracks', why: 'Hardly any guards here, and no free beds for more.' });
  put('airfield', !any('airfield'), 'You have no airfield: planes can neither guard you nor strike.');
  put('aaguns', pl.id === seat(c)?.id || count(pl.garrison) > 60, 'No gun here can shoot at planes.');
  put('tankworks', !any('tankworks'), 'Nobody builds tanks for you yet.');
  put('radar', !any('radar'), 'Nobody sees planes coming.');
  put('shelter', c.age >= 5, 'The bomb is in the world, and people here have nowhere to hide.');
  return out;
}
