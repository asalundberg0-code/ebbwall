// The sky on the screen: what a click on a field, on a place or on an army of somebody else offers. The rules are sim/air.js, the pictures view/sky_view.js.
//   cards 'airfield' 'airport' 'silo' 'drone_nest' (yours), and one line more on the cards of enemy places and armies: "Strike from the air"
// The choice stands in the same card: first what to hit, then what it brings and what it costs. x = 'air' | 'air.<aim>' | 'plan' | 'buy' | 'sats' | 'sky.<place>'
import { add_card, on_card, kind_of_hit } from '../sim/cards.js';
import { HOUSE } from '../sim/defs.js';
import { ways_out, go_way } from '../sim/way_out.js';
import { air_choices, base_look, air_reach, plane_name, sat_of, raid_on_you, SATS } from '../sim/air.js';
import { sky_plan } from '../sim/air_plan.js';
import { age_of } from '../sim/ages.js';
import { stands } from '../sim/city.js';
import { known_place } from '../sim/fog.js';
import { intel_of } from '../sim/intel.js';

const low = (s) => s.charAt(0).toLowerCase() + s.slice(1),
  bare = (s) => s.replace(/\.$/, ''),
  first = (s) => bare(s.split('. ')[0]),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  back = { back: 1 };
// what is short for the planes here, as buttons on top
const lacks = (c, K, place) => {
  const no = K.find((k) => !k.ok && ways_out(c, k.why, 0, place).length);
  return no
    ? ways_out(c, no.why, 0, place)
        .map((w) => ({ n: 'way-' + w.id, t: w.btn, s: bare(w.text), ic: 'hammer', cmd: go_way(c, w).cmd }))
        .filter((a) => a.cmd)
    : [];
};
const PIC = { walls: 'siege', guns: 'swords', field: 'flag', ships: 'flag', ways: 'flag', works: 'hammer', town: 'house', men: 'men' };

// a machine that only looks, when nobody has counted them yet
function look_there(c, id, p) {
  const t = c.places.get(id),
    b = t && intel_of(c, 'you', t).lvl < 3 && air_reach(c, 'you', p, 'eye');
  return b
    ? {
        n: 'air-see',
        t: 'Look first',
        s: `One ${low(plane_name(c, 'you', 'eye'))} counts their men and guns`,
        ic: 'flag',
        cmd: { do: 'air', from: b.from, role: 'eye', n: 1, mission: 'see', target: id },
      }
    : null;
}
// what can be hit there, the best first
function aims(c, base, id, name) {
  const L = air_choices(c, 'you', id),
    eye = look_there(c, id, c.places.get(id)?.p);
  if (!L.length)
    return { ...base, ...back, sub: 'From the air', facts: [{ t: 'No machine of yours that strikes is ready in reach of it' }], acts: [eye] };
  const act = (x, i) => ({
    n: 'air-' + x.id,
    t: x.name,
    s: `${first(x.words)}. ${first(x.gain)}`,
    ic: PIC[x.id],
    go: `card:air.${x.id}`,
    gold: i === 0 ? 1 : 0,
  });
  return {
    ...base,
    ...back,
    sub: `What should they hit in ${name}?`,
    facts: [{ t: L[0].sure ? 'Your scouts have counted their guns' : 'Nobody has counted their guns: this is a guess', bad: L[0].sure ? 0 : 1 }],
    acts: [...L.slice(0, eye ? 3 : 4).map(act), eye],
    more: L.slice(eye ? 3 : 4, eye ? 7 : 8).map((x) => act(x, 1)),
  };
}
// one of them: what you gain, what you risk, and the word to go
function one(c, base, id, aim) {
  const x = air_choices(c, 'you', id).find((q) => q.id === aim);
  if (!x) return null;
  return {
    ...base,
    ...back,
    sub: x.name,
    facts: [{ t: bare(x.gain), good: 1 }, { t: bare(x.risk), bad: 1 }, { t: bare(x.words) }],
    acts: [
      {
        n: 'air-go',
        t: x.role === 'lance' ? 'Strike from the sky' : `Send ${x.n} ${low(plane_name(c, 'you', x.role))}${x.n > 1 ? 's' : ''}`,
        s: x.esc ? `${x.esc} fighters go along` : '',
        ic: 'swords',
        cmd: x.cmd,
        gold: 1,
      },
      { n: 'air-other', t: 'Something else', ic: 'undo', go: 'card:air' },
    ],
    more: [],
  };
}
const strike_line = (c, hit, x, card, id, p, name) => {
  if (age_of(c) < 4) return card;
  const [a, b] = (x || '').split('.');
  if (a === 'air') return (b && one(c, card, id, b)) || aims(c, card, id, name);
  if ((card.more || []).length > 3) return card;
  if (!air_reach(c, 'you', p) && !sat_of(c, 'you', 'lance')) {
    // you have machines, but none that gets there: say so
    const near = c
      .mine()
      .filter((q) => ['bomber', 'strike', 'missile', 'drone'].some((k) => q.air?.[k] > 0))
      .reduce((d, q) => Math.min(d, far(q.p, p)), 1e9);
    if (near > 1e8) return card;
    return {
      ...card,
      more: [
        ...(card.more || []),
        { n: 'air', t: 'Strike from the air', off: `Too far: your nearest field is ${Math.round(near)} tiles away`, ic: 'swords' },
      ],
    };
  }
  return { ...card, more: [...(card.more || []), { n: 'air', t: 'Strike from the air', s: 'Choose what they hit', ic: 'swords', go: 'card:air' }] };
};
for (const kind of ['foreign', 'village', 'camp'])
  on_card(kind, (c, hit, x, card) => {
    const pl = c.places.get(hit.place || c.land.pieces.get(hit.piece)?.place);
    return pl?.owner && pl.owner !== 'you' ? strike_line(c, hit, x, card, pl.id, pl.p, pl.name) : card;
  });
on_card('foe', (c, hit, x, card) => {
  const a = c.armies.get(hit.army);
  return a && c.lords.has(a.owner) ? strike_line(c, hit, x, card, a.id, a.p, 'this army') : card;
});

// While a raid comes, the letter may have to wait behind others: the two words that help stand on the cards of your own places.
for (const kind of ['city', 'home', 'taken'])
  on_card(kind, (c, hit, x, card) => {
    const raid = !x && !c.air?.alarm && raid_on_you(c),
      place = hit.place || c.land.pieces.get(hit.piece)?.place || '';
    if (!raid || !c.places.get(place)) return card;
    const all = [
      {
        n: 'air-shelter',
        t: 'Into the shelters',
        s: 'One dies where four would have',
        ic: 'house',
        cmd: { do: 'air', what: 'alarm', place, how: 'shelter' },
        gold: 1,
      },
      {
        n: 'air-up',
        t: 'All fighters up',
        s: 'More of them fall, and more of ours',
        ic: 'swords',
        cmd: { do: 'air', what: 'alarm', place: '', how: 'up' },
      },
      ...(card.acts || []).map((q) => q && { ...q, gold: 0 }),
    ].filter(Boolean);
    return { ...card, acts: all.slice(0, 4), more: [...all.slice(4), ...(card.more || [])].slice(0, 4) };
  });

// ---------------------------------------------------------------- your fields
const HIT = {
  walls: 'the walls',
  guns: 'the guns',
  field: 'the machines',
  ships: 'the ships',
  ways: 'the rails',
  works: 'the stores',
  town: 'the town',
  men: 'them',
};
const HOUSE_OF = { silo: 'silo', drone_nest: 'drone nest' };
// Where to? What they can hit now, best first and one press each; then what is too far, why, and what would bring it into reach
function plan_sheet(c, pl, K, kind, sheet) {
  const P = sky_plan(c, pl.id, [...new Set(K.map((k) => k.role))]),
    thing = HOUSE_OF[kind] || 'airfield',
    now = P.now.map(({ id, name, x }, i) => ({
      n: 'raid-' + id,
      t: x.id === 'men' ? `Strike ${low(name)}` : `${name}: ${HIT[x.id]}`,
      s: `${first(x.gain)}. ${first(x.risk)}`,
      ic: PIC[x.id],
      cmd: x.cmd,
      gold: i === 0 ? 1 : 0,
    })),
    cures = [],
    far_ = P.far.map((q) => {
      const R = q.cure;
      if (R.do === 'move' && !cures.some((x) => x.n === 'cure-' + R.id))
        cures.push({ n: 'cure-' + R.id, t: `Move them to ${R.name}`, s: `From there they reach ${q.name}`, ic: 'flag', cmd: R.cmd });
      if (R.do === 'field' && !cures.some((x) => x.n === 'cure-' + R.id))
        cures.push({
          n: 'cure-' + R.id,
          t: `Build ${thing === 'airfield' ? 'an' : 'a'} ${thing} in ${R.name}`,
          s: `From there they reach ${q.name}`,
          ic: 'hammer',
          go: 'place:' + R.id,
        });
      return {
        n: 'far-' + q.id,
        t: q.name,
        off: `Too far: ${Math.round(q.d)} tiles, they reach ${Math.round(q.reach)}.${R.do === 'none' ? ' No place of yours is near enough' : ''}`,
        ic: 'siege',
      };
    }),
    all = now.length ? [...now.slice(0, 4)] : [...cures.slice(0, 2), ...far_].slice(0, 4);
  if (sheet === 'far') return { facts: [{ t: 'Too far for them now' }], acts: [...cures.slice(0, 2), ...far_].slice(0, 4) };
  return {
    facts: [
      {
        t:
          P.why ||
          (now.length
            ? `${P.n} ready. They reach ${P.reach > 900 ? 'everything' : Math.round(P.reach) + ' tiles'}`
            : `No enemy place is in reach: they fly ${Math.round(P.reach)} tiles`),
        bad: now.length ? 0 : 1,
      },
      now.length && !P.now[0].x.sure ? { t: 'Nobody has counted their guns: this is a guess' } : null,
    ],
    acts: all,
    more: now.length
      ? [
          ...now.slice(4, 6),
          far_.length ? { n: 'too-far', t: 'What is too far', s: 'And what would bring it into reach', ic: 'flag', go: 'card:plan.far' } : null,
        ]
      : [],
  };
}
function field(kind) {
  add_card(kind, (c, hit, x) => {
    const q = c.land.pieces.get(hit.piece),
      pl = c.places.get(q.place),
      L = base_look(c, pl.id),
      [a, b] = (x || '').split('.'),
      base = { key: 'piece:' + q.id, title: HOUSE[kind].name, sub: pl.name, pic: 'flag' },
      own = (r) => (kind === 'silo' ? r === 'missile' : kind === 'drone_nest' ? r === 'drone' : r !== 'missile' && r !== 'drone'),
      K = L.kinds.filter((k) => own(k.role)),
      n = K.reduce((s, k) => s + k.n, 0),
      worn = K.reduce((s, k) => s + k.worn, 0);
    if (a === 'sky') {
      const t = c.places.get(b);
      return t ? aims_from(c, base, t) : base;
    }
    if (a === 'buy') {
      const all = [...lacks(c, K, pl.id).slice(0, 4), ...K.slice(0, 4).map((k) => ({
        n: 'buy-' + k.role,
        t: k.name,
        s: `${bare(k.words)}${k.keep ? `. ${k.keep} gold a day to keep` : ''}`,
        ic: 'hammer',
        cmd: { do: 'air', what: 'build', from: pl.id, role: k.role, n: 1 },
      }))]; // a card holds four on top, the rest stands behind More
      return {
        ...base,
        ...back,
        facts: [{ t: `Room for ${L.room[kind === 'silo' ? 'missile' : kind === 'drone_nest' ? 'drone' : 'planes']}` }],
        acts: all.slice(0, 4),
        more: all.slice(4),
      };
    }
    if (a === 'sats')
      return {
        ...base,
        ...back,
        facts: [{ t: 'Three can circle above the land at once' }],
        acts: Object.keys(SATS).map((s) => ({
          n: 'sat-' + s,
          t: SATS[s].name,
          s: bare(SATS[s].words),
          ic: 'flag',
          cmd: { do: 'air', what: 'sat', from: pl.id, kind: s },
        })),
      };
    if (a === 'plan') return { ...base, ...back, ...plan_sheet(c, pl, K, kind, b) };
    const seen = K.filter((k) => k.n).map((k) => `${k.n} ${low(k.name)}${k.n > 1 ? 's' : ''}`);
    return {
      ...base,
      facts: [
        { t: n ? `Ready: ${seen.join(', ')}` : 'Nothing stands ready here' },
        L.making
          ? { t: `Being built: ${low(plane_name(c, 'you', L.making.role))}`, bar: 1 - L.making.t / L.making.of }
          : worn
            ? { t: `${worn} being mended` }
            : null,
        L.out.length ? { t: `${L.out.reduce((s, m) => s + m.n, 0)} in the air` } : null,
      ],
      acts: [
        { n: 'buy', t: 'Build machines', ic: 'hammer', go: 'card:buy', gold: n ? 0 : 1 },
        n ? { n: 'plan', t: 'Where to?', s: 'What they can hit now', ic: 'swords', go: 'card:plan', gold: 1 } : null,
        kind === 'silo' || stands(c, pl).n.launchpad ? { n: 'sats', t: 'Into the sky', s: 'Eye, shield, lance', ic: 'flag', go: 'card:sats' } : null,
        { n: 'remove', t: 'Remove', ic: 'remove', cmd: { do: 'build', place: q.place, cmd: { do: 'sell', ids: [q.id] } } },
      ],
    };
  });
}
const aims_from = (c, base, t) => aims(c, base, t.id, t.name);
for (const kind of ['airfield', 'airport', 'silo', 'drone_nest']) field(kind);

// The rings on the ground that belong to a card (view/sky_view.js draws them): how far the machines of a field reach, and the way of a strike to its target.
export function air_rings(c, hit, x) {
  if (!c.full || !hit) return null;
  const [a, b] = (x || '').split('.'),
    kind = kind_of_hit(c, hit);
  if (['airfield', 'airport', 'silo', 'drone_nest'].includes(kind)) {
    const pl = c.places.get(c.land.pieces.get(hit.piece)?.place),
      K = pl?.owner === 'you' ? base_look(c, pl.id).kinds : [],
      best = (L, tone) => {
        const have = K.filter((k) => L.includes(k.role)),
          R = have.some((k) => k.n) ? have.filter((k) => k.n) : have,
          r = Math.max(0, ...R.map((k) => k.range).filter((q) => q < 900));
        return r ? { x: pl.p.x, y: pl.p.y, r, c: tone } : null;
      };
    return (
      kind === 'silo'
        ? [best(['missile'], 'gold')]
        : kind === 'drone_nest'
          ? [best(['drone'], 'gold')]
          : [best(['strike', 'bomber'], 'gold'), best(['fighter'], 'blue')]
    ).filter(Boolean);
  }
  if (a !== 'air' || !(hit.place || hit.army || hit.piece)) return null;
  const id = hit.army || hit.place || c.land.pieces.get(hit.piece)?.place,
    t = hit.army ? c.armies.get(hit.army) : c.places.get(id),
    L = t ? air_choices(c, 'you', id) : [],
    q = L.find((o) => o.id === b) || L[0],
    from = q && (c.places.get(q.from) || c.armies.get(+q.from));
  if (!from) return null;
  const r = base_look(c, q.from)?.kinds.find((k) => k.role === q.role)?.range || 0;
  return [{ x: from.p.x, y: from.p.y, r: r < 900 ? r : 0, c: 'gold', to: { x: t.p.x, y: t.p.y } }];
}
