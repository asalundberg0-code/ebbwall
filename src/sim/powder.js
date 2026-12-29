// Powder, steel and what else a soldier of today needs and your stores lack: said in time, with "Buy" beside it. No page in it.
// Such goods are spent when a man is raised, never on the march: who has set out carries his own. Of the plain men of the line some can always be had, but then
// dealers bring the goods, dear (units.js price_of); no other gunner can be raised without them.
//   powder_of(c)     null, or { key, name, have, kind, more: gold each new man costs more, text, buy: way_out's 'buy' or null }
//   powder_step      while you are at war or attack: a warning at the right, at most every SPAN (act_of in news_go.js puts "Buy 40: 60 gold" on it)
import { Defs } from './defs.js';
import { name_of } from './goods.js';
import { pick_kind, row_of, short_of, dealer_gold } from './units.js';
import { ways_out } from './way_out.js';
import { add_news } from './news.js';
import { on_slot } from './slots.js';

const SPAN = 6 * Defs.CITY.day,
  LOT = 40; // worth buying at once
add_news({ short: { w: 1, warn: 2, must: 1 } });
export function powder_of(c) {
  if (!c.full || !c.vault?.keys || c.age_of('you') < 2) return null;
  const kind = pick_kind(c, 'you', 'line'),
    key = kind && short_of(c, 'you', kind)[0];
  if (!key) return null;
  const have = Math.floor(c.vault.keys[key] || 0),
    name = name_of(key).toLowerCase(),
    more = dealer_gold(c, 'you', kind, key),
    man = row_of(kind).name.toLowerCase();
  return {
    ...{ key, name, have, kind, more },
    text: `${have ? `Only ${have} ${name} left` : `No ${name} left`}: each new ${man} costs ${more} gold more`,
    get buy() {
      return ways_out(c, key, LOT).find((w) => w.id === 'buy') || null;
    },
  };
}
const at_arms = (c) => (c.ops || []).some((o) => o.by === 'you' && !o.result) || [...c.lords.values()].some((l) => l.alive && c.hostile('you', l.id));
export function powder_step(c) {
  if (!c.play?.shown || c.play.open?.on || !at_arms(c)) return;
  const P = powder_of(c),
    k = P && 'short:' + P.key;
  if (!P || c.t - (c.play.shown[k] ?? -1e9) < SPAN) return;
  c.play.shown[k] = Math.round(c.t);
  c.tell('short', `${P.text}, and other gunners cannot be raised. Those who march have their own.`, null, 'warn', 2, 'world:trade:' + P.key);
}
on_slot('powder_step', powder_step);
