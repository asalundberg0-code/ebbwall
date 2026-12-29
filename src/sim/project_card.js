// The card of the huge project on the ground: how far it is, what it takes, what stays for the town, a pause, and how fast it may eat. The rules: projects.js.
import { add_card } from './cards.js';
import { PROJECT, PACE, project_view, project_known } from './projects.js';
import { net_view } from './net.js';
import { KEYS } from './goods_table.js';
import { name_of } from './goods.js';
import { span } from './problems.js';
import { Defs } from './defs.js';

const low = (t) => t.charAt(0).toLowerCase() + t.slice(1),
  good = (k) => (KEYS[k] ? low(name_of(k)) : k),
  num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
// "900 stone, 600 wood and 1 400 gold"
export const bill_words = (whole) => {
  const L = Object.keys(whole).map((k) => `${num(whole[k])} ${good(k)}`);
  return L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L.at(-1)}` : L[0] || '';
};
export function project_card(c, hit) {
  const q = c.land.pieces.get(hit.piece),
    kind = q?.sub,
    A = PROJECT[kind],
    pl = q && c.places.get(q.place);
  if (!A || !pl) return null;
  const V = project_view(c),
    now = pl.owner === 'you' && V?.on && V.id === kind && !V.done,
    top = { key: 'piece:' + q.id, title: A.name, pic: 'wonder' },
    all = { n: 'project', t: 'All about it', ic: 'book', go: 'kingdom:learning:project' };
  if (!now)
    return {
      ...top,
      sub: pl.owner === 'you' ? 'The huge project of its age' : project_known(c, pl.owner) ? 'A huge project' : '',
      facts: [{ t: pl.owner === 'you' ? 'It stands. Everybody comes to look' : `It belongs to ${c.who(pl.owner)}` }],
      acts: pl.owner === 'you' ? [all] : [],
    };
  const order = (what, more) => ({ do: 'project', what, ...more }),
    missing = V.rows.filter((r) => r.have + r.road < r.need).map((r) => `${num(r.need - r.have - r.road)} ${good(r.key)}`),
    wait = V.wait && !V.paused ? V.wait : '',
    city = /^It needs another city/.test(wait) && net_view(c)?.next,
    short = /^They wait for /.test(wait);
  return {
    ...top,
    sub: `Step ${V.step + 1} of 5: ${low(V.step_name)}`,
    facts: [
      {
        t: V.paused
          ? 'They rest. Nothing is taken from your storehouse'
          : wait || `${Math.floor(V.share * 100)} of 100 is done, ${span(V.left / Defs.CITY.day)} to go`,
        bar: V.share,
        bad: wait ? 1 : 0,
      },
      { t: missing.length ? `Still to come: ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? ' and more' : ''}` : 'All goods are there' },
      { t: `Always stay for the town: ${V.keep.stone} stone, ${V.keep.wood} wood, ${V.keep.gold} gold` },
    ],
    acts: [
      V.trouble ? { n: 'answer', t: 'They wait for your answer', ic: 'terms', go: 'kingdom:learning:project', gold: 1 } : null,
      V.paused
        ? { n: 'go-on', t: 'Go on', ic: 'play', cmd: order('go'), ...(V.trouble ? {} : { gold: 1 }) }
        : { n: 'rest', t: 'Pause', s: 'They keep what is there', ic: 'pause', cmd: order('rest') },
      {
        n: 'pace',
        t: 'Takes', // from your stores: the row is narrow
        pick: Object.keys(PACE).map((k) => ({ t: k === 'all' ? 'All' : PACE[k].name, s: PACE[k].line, on: V.pace === k, cmd: order('pace', { to: k }) })),
      },
      city ? { n: 'city', t: `Go to ${city.name}`, s: city.text, ic: 'mason', go: city.go, gold: 1 } : short ? { n: 'trade', t: 'Buy what is missing', ic: 'coinbag', go: 'world:trade' } : all,
    ],
    more: short || city ? [all] : [],
  };
}
for (const k in PROJECT) add_card(k, project_card);
