// War on the land, on the screen: the army panel with what a fight would bring, "More orders", bread on the road, gear, prisoners,
// the report after a fight, and the shapes, oil and fire in a fight. The sums are in sim/war.js.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, rule, fill } from './dom.js';
import { icon } from './icons.js';
import { Defs, PIC, cap, cost, many } from './opt.js';
import { ME, total } from '../app/campaign_game.js';
import { Scryer, scry_args, odds_ask, told, say_chance, say_word } from '../sim/scry.js';
import { waits, waitKey, others } from './send.js';
import { forecast, asks, turned_odds, known, heads, supply_say, rank_of, rank_name, terms_of, OFFERS, GEAR, prisoner_worth, in_woods } from '../sim/war.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  r0 = (v) => Math.round(v || 0),
  W = Defs.WAR,
  none = icon('no such picture', 9);
export const pic = (n, alt) => (icon(n, 9) !== none ? n : alt);
const men = (n, k) => `${n} ${many(k, n)}`,
  sg = (n) => `${n > 0 ? '+' : ''}${r0(n)}`;
const whys = (L, n = 3) =>
  h(
    'div.whys',
    {},
    ...L.slice(0, n).map((x) =>
      h(
        'div.row',
        {},
        h('span.grow', {}, x.text),
        x.n === undefined || !r0(x.n) ? null : h('b', { style: `color:${x.n > 0 ? '#33500c' : '#7a1a10'}` }, sg(x.n)),
      ),
    ),
  );

// soldiers with their rank: one dot for each step above green
export function menRow(a, u, e = {}) {
  const L = [
    ...Object.entries(u || {})
      .filter(([, n]) => n > 0)
      .map(([k, n]) => {
        const r = rank_of(a, k),
          nm = a.names?.[k],
          R = W.rank;
        return h(
          'span.row',
          {
            style: 'gap:4px',
            'data-n': 'men-' + k,
            'data-tip': `${cap(many(k, 2))}${nm ? `, called the ${nm}` : ''}. ${rank_name(r)}${r ? `: ${r0(r * R.harm * 100)}% harder blows, ${r0(r * R.health * 100)}% tougher, and they take longer to flee` : ': each fight they live through teaches them'}.`,
          },
          ic(PIC[k] ?? k, 19),
          h('b', {}, r0(n)),
          r ? h('span.pips', {}, '•'.repeat(r)) : null,
        );
      }),
    ...Object.entries(e || {})
      .filter(([, n]) => n > 0)
      .map(([k, n]) => h('span.row', { style: 'gap:4px', 'data-tip': cap(many(k, 2)) }, ic(PIC[k] ?? k, 19), h('b', {}, r0(n)))),
  ];
  return L.length ? h('div.row.wrap', { style: 'gap:4px 12px' }, ...L) : h('div.it', {}, 'Nobody.');
}
// ----- the forecast: the quick sums at once, then real fights out of sight, a few milliseconds a frame (sim/scry.js) -----
const LOOK = 3; // ms a frame
// F(): what is known now. show(F) is called again whenever that has changed, until the panel is filled anew.
function look(hud, who, target, how = {}) {
  const t = typeof target === 'object' ? target : hud.c.places.get(target);
  if (t && !known(hud.c, t).sure) how = { ...how, rough: true };
  const F = forecast(hud.c, who, target, how);
  if (!F || !F.foe) return { F: () => F, show: () => {} };
  const q = hud.c.full && asks(hud.c, who, target, how),
    s = q ? odds_ask(hud.c, q.x, () => performance.now()) : (hud.scryer ??= new Scryer(() => performance.now())).ask(scry_args(hud.c, who, target, how));
  if (!s) return { F: () => F, show: () => {} };
  const L = {
      s,
      F: () => (q ? (q.turn ? turned_odds(s.state()) : s.state()) : told(F, s.state())),
      show: (f) => {
        L.f = f;
      },
    };
  L.at = L.F();
  (hud.looks_on ??= []).push(L);
  return L;
}
// a point or two more or less is not worth a new card: only when it says something else, or when it is settled
const news = (a, b) => Math.abs(a.win - b.win) >= 0.04 || a.word !== b.word || a.why[0]?.text !== b.why[0]?.text || (!a.settled && b.settled);
export function lookFrame(hud) {
  const L = hud.looks_on;
  if (!L?.length || hud.left !== 'army' || hud.c.making || hud.c.fights.some((f) => f.battle)) return;
  const n = performance.now(),
    l = L.find((q) => !q.s.done);
  l?.s.step(LOOK);
  if (n < (hud.lookT || 0) && l) return;
  hud.lookT = n + 500;
  for (const q of L) {
    const F = q.F();
    if (news(q.at, F)) {
      q.at = F;
      q.f?.(F);
    }
  }
}
const live = (L, ...a) => {
  let e = guess(L.F(), ...a);
  L.show((F) => {
    const x = guess(F, ...a);
    e?.replaceWith(x);
    e = x;
  });
  return e;
};
// what would happen, in four lines
export function guess(F, to = '', n = 4) {
  if (!F) return null;
  return h(
    'div.guess',
    { 'data-n': 'forecast' },
    h(
      'div.row',
      {},
      h('b.grow', {}, say_word(F) + (to ? ` ${to}` : '') + '.'),
      F.foe
        ? h(
            'span',
            {
              'data-tip':
                'Out of 100 such fights, how many you would win if you send them in and just watch. The numbers below show what shifts a 50-50 fight. Your own orders can change it.',
            },
            say_chance(F),
          )
        : null,
    ),
    whys(F.why, n),
    F.foe
      ? h(
          'div.it',
          {},
          F.win >= 0.42
            ? `It may cost you ${F.losses[0] === F.losses[1] ? F.losses[0] : `${F.losses[0]} to ${F.losses[1]}`} of ${F.mine} men.`
            : `You may lose ${F.losses[0]} to ${F.losses[1]} of ${F.mine} men, for nothing.`,
        )
      : null,
    F.rough && F.foe
      ? h(
          'div.it',
          { style: 'font-size:15px', 'data-n': 'rough' },
          'A scout with them would see what men they are.',
        )
      : null,
  );
}

export function gearRow(hud, p) {
  // two buttons for the smithy
  const c = hud.c,
    k = hud.k,
    G = p.gear || {},
    f = p.forge;
  if (!k.ask({ do: 'gear', place: p.id, what: 'weapon' }).ok && !(p.gear || f) && !hasSmithy(hud, p)) return null;
  return h(
    'div.gear',
    {},
    f
      ? h(
          'div.it',
          { style: 'font-size:14px;margin-bottom:3px' },
          `The smiths work on ${f.what === 'weapon' ? 'weapons' : 'armor'}: ${r0((1 - f.t / f.of) * 100)} of 100.`,
        )
      : null,
    h(
      'div.row',
      { style: 'gap:6px' },
      ...['weapon', 'armour'].map((w) => {
        const L = G[w] || 0,
          q = k.ask({ do: 'gear', place: p.id, what: w }),
          T = GEAR[w][L + 1],
          N = W.gear[w].names;
        return btn(
          N[Math.min(2, L + (T ? 1 : 0))],
          'oak',
          {
            cls: 'sm.grow',
            off: !q.ok,
            tip: `Now: ${N[L].toLowerCase()}. ${T ? `Next: ${w === 'weapon' ? `${r0(W.gear.weapon.harm * (L + 1) * 100)}% harder blows` : `${r0(W.gear.armour.health * (L + 1) * 100)}% tougher men`} for everybody here and for armies that rest here. Costs ${T.iron} iron, ${T.gold} gold and ${T.time} seconds.` : 'There is nothing better.'}${q.ok ? '' : ' ' + q.why}`,
            n: 'gear-' + w,
          },
          () => {
            hud.raiseKey = hud.panelKey = '';
            if (k.act({ do: 'gear', place: p.id, what: w }).ok) hud.g.sound.play('hammer1', 0.5);
            hud.id ? hud.openPiece(hud.id) : hud.fillTray();
          },
        );
      }),
    ),
  );
}
const hasSmithy = (hud, p) => [...hud.g.world.pieces.values()].some((q) => q.place === p.id && q.sub === 'smithy' && !q.dead);

// ----- the panel of an army -----
const AIM = {
  patrol: 'Click where they should walk to. They go back and forth between here and there.',
  guard: 'Click a place or another army of yours to guard.',
  fallback: 'Click where they should go when they are beaten.',
  night: 'Click a camp or a cart of the enemy.',
};
export function doing(c, a) {
  const o = a.order || {},
    to = c.places.get(o.place)?.name,
    b = o.to && c.armies.get(o.to),
    T = o.target && c.armies.get(o.target);
  if (a.fight) return 'Fighting.';
  if (a.path?.[0]?.to) return 'Looking for the way.';
  if (o.do === 'patrol') return o.chase ? 'On patrol, after an enemy.' : 'On patrol, back and forth.';
  if (o.do === 'guard') return o.chase ? 'Driving off an enemy.' : `Guarding ${b ? b.name : to}.`;
  if (o.do === 'ambush') return a.hid ? 'Hidden in the wood. Whoever comes by gets a surprise.' : 'Hiding in the wood.';
  if (o.do === 'night')
    return T
      ? a.path?.length
        ? `On the way to ${c.who(T.owner)}'s camp.`.replace("Robbers's", "the robbers'")
        : 'Lying low until dark.'
      : 'After a cart.';
  return a.path?.length
    ? `On the march${to ? ` to ${to}` : o.do === 'home' ? ' home' : ''}.`
    : o.do === 'surround' && to
      ? `Around ${to}. Nobody gets food in.`
      : a.camp
        ? 'In camp.'
        : 'Waiting for a word.';
}
const foes = (c, a) =>
  [...c.armies.values()]
    .filter((b) => b.owner !== ME && b.seen && !b.fight && count(b) && c.hostile(b.owner, ME) && far(a.p, b.p) < 42)
    .sort((x, y) => far(x.p, a.p) - far(y.p, a.p));
const count = (a) => total(a.units);
export function armyKey(hud, a) {
  const c = hud.c,
    T = a.fight ? [] : hud.k.targets(a).slice(0, 1),
    F = a.fight ? [] : foes(c, a).slice(0, 1),
    s = T[0]?.siege;
  return JSON.stringify([
    a.id,
    waitKey(a),
    a.units,
    a.engines,
    a.hero,
    a.vet && Object.keys(a.units).map((k) => rank_of(a, k)),
    r0(a.food * 2),
    !!a.line?.cut,
    a.line?.from,
    a.camp,
    a.fight,
    a.hid,
    a.order?.do,
    a.order?.place,
    a.order?.chase,
    !!a.path?.length,
    !!a.back,
    a.making && [a.making.kind, r0(a.making.left * 20), a.plans?.length],
    T.map((t) => [t.id, known(c, t).sure, !!s, s && r0(s.food * 5), t.garrison, t.talk_t > c.t]),
    F.map((b) => [b.id, count(b), known(c, b).sure, r0(far(a.p, b.p) / 3)]),
    hud.moreOrders,
    hud.askTerms,
    hud.orders_aim(),
    c.night,
    a.gear,
  ]);
}
export function fillArmy(hud) {
  const k = hud.k,
    c = hud.c,
    a = k.armyNow();
  if (!a) return hud.closeLeft();
  const key = armyKey(hud, a) + hud.k.armies().filter((b) => b.id !== a.id && far(b.p, a.p) < 12).length;
  if (key === hud.panelKey) return;
  hud.panelKey = key;
  hud.looks_on = [];
  const E = hud.panel,
    near0 = a.fight ? null : k.targets(a)[0],
    foe = a.fight ? null : foes(c, a)[0],
    T = foe && near0 && a.order?.place !== near0.id && far(foe.p, a.p) < far(near0.p, a.p) ? null : near0,
    act = (o, snd) => () => {
      hud.panelKey = '';
      const r = k.act({ army: a.id, ...o });
      if (r.ok && snd) hud.g.sound.play(snd, 0.6);
      return r;
    },
    hero = c.heroes.get(a.hero),
    S = supply_say(c, a),
    near = k.armies().filter((b) => b.id !== a.id && !b.fight && far(b.p, a.p) < 12);
  E.hidden = false;
  const gear =
    a.gear && (a.gear.weapon || a.gear.armour) ? `${W.gear.weapon.names[a.gear.weapon]}, ${W.gear.armour.names[a.gear.armour].toLowerCase()}.` : '';
  const top = [
    hud.head(a.name || 'Your army', waits(c, a) || doing(c, a), () => k.pick(0) || hud.closeLeft()),
    menRow(a, a.units, a.engines),
    hero
      ? h(
          'div.row',
          { style: 'gap:6px', 'data-tip': hero.help },
          ic(hero.id, 20),
          h('span', {}, `${hero.name}, ${hero.skill.toLowerCase()}${hero.level > 1 ? `, level ${r0(hero.level)}` : ''}`),
        )
      : null,
    h(
      'div.row',
      { 'data-n': 'supply', 'data-tip': S.text },
      h('b.grow', { style: S.ok ? '' : 'color:#7a1a10' }, S.word),
      h('span', {}, `Food for ${a.food >= 1 ? `${Math.floor(a.food)} ${Math.floor(a.food) === 1 ? 'day' : 'days'}` : 'less than a day'}`),
    ),
    gear ? h('div.it', { style: 'font-size:15px' }, gear) : null,
  ];
  if (a.fight)
    return void fill(
      E,
      ...top,
      rule(),
      btn('Go to the fight', 'red', { ic: 'swords', n: 'to-fight' }, () => k.fly(a.p, 36)),
    );
  const mid = [];
  if (T) {
    const s = k.ask({ do: 'storm', army: a.id, place: T.id }),
      q = k.ask({ do: 'surround', army: a.id, place: T.id }),
      K = look(hud, a, T),
      F = K.F(),
      on = T.siege?.army === a.id,
      left = on ? Math.max(0, T.siege.food) : 0;
    mid.push(
      h(
        'div.col',
        { style: 'gap:6px' },
        live(K, '', hud.askTerms || hud.moreOrders ? 0 : innerHeight < 840 ? 2 : 4),
        btn(
          F && !F.foe ? `Walk into ${T.name}` : `Storm ${T.name}`,
          F && F.win < 0.42 ? 'parch' : 'red',
          {
            ic: 'swords',
            off: !s.ok,
            tip: s.ok
              ? s.why || (F && !F.foe ? 'Nobody holds it. They walk in and it is yours.' : 'They go in at once. You can lead them yourself.')
              : s.why,
            n: 'storm',
          },
          () => {
            const go = act({ do: 'storm', place: T.id }, 'horn_near'),
              F = K.F();
            if (F && F.win < 0.25)
              return hud.ui.sure(
                `Storm ${T.name}?`,
                `${say_word(F)}: ${say_chance(F)}. It may cost ${F.losses[0]} to ${F.losses[1]} of your ${F.mine} men.`,
                'Storm it',
                go,
              );
            go();
          },
        ),
        F && !F.foe && !on
          ? null
          : h(
              'div.row',
              { style: 'gap:6px' },
              on
                ? h(
                    'div.grow.it',
                    {
                      'data-n': 'siege-days',
                      'data-tip': 'When it is gone, the gate opens without a fight. Hunger also makes them listen to terms.',
                    },
                    left > 0.95 ? `They have food for ${n_many(Math.floor(left * 10) / 10, 'day')}.` : 'Their food is nearly gone.',
                  )
                : btn(
                    'Surround',
                    'parch',
                    {
                      ic: 'siege',
                      icSize: 18,
                      cls: 'grow',
                      off: !q.ok,
                      tip: q.ok ? 'Nothing goes in. In the end hunger opens the gate, but they may come out and fight.' : q.why,
                      n: 'surround',
                    },
                    act({ do: 'surround', place: T.id }, 'drum_near'),
                  ),
              T.kind === 'site'
                ? null
                : btn(
                    'Terms',
                    'parch',
                    { ic: pic('terms', 'dove'), icSize: 17, picked: !!hud.askTerms, tip: 'Offer them a way out without a fight.', n: 'terms' },
                    () => {
                      hud.askTerms = !hud.askTerms;
                      hud.moreOrders = false;
                      hud.panelKey = '';
                      hud.fillPanel();
                    },
                  ),
            ),
        hud.askTerms && T.kind !== 'site' && (!F || F.foe || on) ? terms(hud, a, T, act) : null,
        on || (a.camp && a.order?.place === T.id) ? null : others(k, a, act, T),
      ),
    );
  } else if (foe) {
    const K = look(hud, a, foe),
      who = foe.owner === 'robbers' ? 'the robbers' : c.who(foe.owner);
    mid.push(
      h(
        'div.col',
        { style: 'gap:6px' },
        h('div.it', { style: 'font-size:15px' }, known(c, foe).sure ? `${cap(who)}, nearby:` : `${cap(who)}: ${heads(known(c, foe).n)} nearby.`),
        known(c, foe).sure ? hud.men(foe.units, foe.engines) : null,
        live(K),
        h(
          'div.row',
          { style: 'gap:6px' },
          btn(
            'Attack them',
            'red',
            { ic: 'swords', cls: 'grow', tip: 'March at them. The fight begins when you meet.', n: 'attack-army' },
            act({ do: 'march', to: foe.id }, 'horn_near'),
          ),
          raidBtn(hud, a, foe, act),
        ),
      ),
    );
  } else {
    hud.askTerms = false;
    mid.push(others(k, a, act));
  }
  // the few that matter now
  const row = [
    btn('Camp', 'parch', { cls: 'sm', picked: a.order?.do === 'camp', tip: 'Stop here and rest', n: 'camp' }, act({ do: 'camp' })),
    btn('Go home', 'parch', { cls: 'sm', tip: 'March home and go inside', n: 'go-home' }, act({ do: 'home' }, 'horn_far')),
    btn('More orders', 'parch', { cls: 'sm.grow', picked: !!hud.moreOrders, n: 'more-orders' }, () => {
      hud.moreOrders = !hud.moreOrders;
      hud.askTerms = false;
      hud.panelKey = '';
      hud.fillPanel();
    }),
  ];
  fill(
    E,
    ...top,
    T || foe || a.path?.length ? null : h('div.it', {}, 'Right-click a place to take it, or the land to march there.'),
    rule(),
    ...mid,
    h('div.row', { style: 'gap:6px' }, ...row),
    hud.moreOrders ? more(hud, a, near, act, !T && foe) : null,
    (T || a.making) && a.camp && !hud.moreOrders && !hud.askTerms ? engines(hud, a, act) : null,
  );
}
function raidBtn(hud, a, foe, act) {
  const q = hud.k.ask({ do: 'raid', army: a.id, target: foe.id }),
    K = q.ok ? look(hud, a, foe, { raid: true }) : null,
    tip = (F) =>
      `They wait for the dark, fall on the camp and burn tents and food. ${F ? `${say_word(F)}: ${say_chance(F)}.` : ''} Scouts in the camp wake it.`,
    b = btn(
      'Night raid',
      'parch',
      { ic: pic('raid', 'moon'), icSize: 17, off: !q.ok, tip: q.ok ? `${q.why || ''} ${tip(K.F())}`.trim() : q.why, n: 'night-raid' },
      act({ do: 'raid', target: foe.id }, 'drum_near'),
    );
  K?.show((F) => {
    b.dataset.tip = `${q.why || ''} ${tip(F)}`.trim();
  });
  return b;
}
function terms(hud, a, T, act) {
  const c = hud.c,
    L = Object.keys(OFFERS).map((o) => [o, terms_of(c, a, T, o)]),
    show = L.find((x) => x[1].rows)?.[1];
  const said = L.find((x) => !x[1].rows)?.[1];
  return h(
    'div.terms.col',
    { style: 'gap:5px', 'data-n': 'terms-box' },
    show
      ? h(
          'div',
          {},
          h('b', { 'data-n': 'terms-word' }, show.word + '.'),
          whys(show.rows, 3),
          show.yes ? null : h('div.it', { style: 'font-size:15px' }, show.need),
        )
      : h('div.it', {}, said?.why || ''),
    h(
      'div.row',
      { style: 'gap:5px' },
      ...L.map(([o, q]) =>
        btn(
          { leave: 'Go free', spare: 'Give up', pay: 'Pay' }[o],
          'parch',
          {
            cls: 'sm.grow',
            off: !q.ok,
            tip: `${OFFERS[o].name}. ${OFFERS[o].help}${q.cost?.gold ? ` Costs ${q.cost.gold} gold.` : ''} ${q.ok ? q.word + '.' : q.why}`,
            n: 'terms-' + o,
          },
          () => {
            const r = act({ do: 'terms', place: T.id, offer: o })();
            if (r.ok && r.yes) hud.askTerms = false;
          },
        ),
      ),
    ),
  );
}
function more(hud, a, near, act, foe) {
  const k = hud.k,
    c = hud.c,
    aim = (id) => () => {
      const on = hud.ui.orders.aim === 'land-' + id;
      hud.ui.orders.aim = on ? '' : 'land-' + id;
      hud.warned = 0; // what was said for an older order holds no longer
      hud.panelKey = '';
      if (!on) hud.ui.say(AIM[id]);
      hud.fillPanel();
    },
    on = (id) => hud.ui.orders.aim === 'land-' + id,
    q = k.ask({ do: 'ambush', army: a.id }),
    B = (t, p, alt, tip, n, f, o = {}) => btn(t, 'parch', { ic: pic(p, alt), icSize: 17, cls: 'sm', tip, n, ...o }, f),
    eng = count(a) && total(a.engines);
  return h(
    'div.col',
    { style: 'gap:7px', 'data-n': 'more-box' },
    h(
      'div.pair',
      {},
      B(
        'Patrol',
        'patrol',
        'feet',
        'Walk back and forth between here and a point you click. They go after weaker enemies within 20 tiles and keep the road open for bread.',
        'patrol',
        aim('patrol'),
        { picked: on('patrol') || a.order?.do === 'patrol' },
      ),
      B('Guard', 'guard', 'shield', 'Stay by a place or an army you click, and drive off weaker enemies who come near.', 'guard', aim('guard'), {
        picked: on('guard') || a.order?.do === 'guard',
      }),
      B(
        'Hide here',
        'ambush',
        'eye',
        'Only in a wood. Whoever comes within 9 tiles is hit first, unless they have scouts.' + (q.ok ? '' : ' ' + q.why),
        'ambush',
        act({ do: 'ambush' }),
        { off: !q.ok, picked: a.order?.do === 'ambush' },
      ),
      foe
        ? null
        : B(
            'Night raid',
            'raid',
            'moon',
            'Click a camp or a food cart of the enemy. They wait for the dark, burn tents and food, and get away.' +
              (eng ? ' Not with siege engines.' : ''),
            'raid-aim',
            aim('night'),
            { off: !!eng, picked: on('night') },
          ),
      a.back
        ? B(
            'Fall back: set',
            'fallback',
            'back',
            'They go to the point you chose when they are beaten. Click to forget it, and they go home again.',
            'fallback-clear',
            act({ do: 'fallback', p: null }),
            { picked: true },
          )
        : B('Fall back to', 'fallback', 'back', 'Choose where they go when they are beaten. Otherwise they go home.', 'fallback', aim('fallback'), {
            picked: on('fallback'),
          }),
      count(a) > 1
        ? B('Split', 'split', 'split', 'Half of each kind goes its own way', 'split', () => {
            const u = {};
            for (const x in a.units) u[x] = Math.floor(a.units[x] / 2);
            act({ do: 'split', units: u, engines: {}, hero: '' })();
          })
        : null,
      near.length
        ? B('Join', 'join', 'join', 'Become one army with the one beside you', 'join', () => {
            const to = near[0].id;
            if (k.act({ do: 'join', army: a.id, to }).ok) k.pick(to);
          })
        : null,
    ),
    a.camp && !hud.k.targets(a).length ? engines(hud, a, act) : null,
  );
}
function engines(hud, a, act) {
  return h(
    'div',
    {},
    h('b', {}, 'Build in camp'),
    a.making
      ? h(
          'div',
          {},
          `${cap(many(a.making.kind, 1))}: ${r0((1 - a.making.left) * 100)} of 100 done${a.plans?.length ? `, ${a.plans.length} more to come` : ''}.`,
        )
      : null,
    h(
      'div.row.wrap',
      { style: 'gap:5px;margin-top:3px' },
      ...['ladder', 'ram', 'tower', 'thrower', 'shield'].map((x) => {
        const q = hud.k.ask({ do: 'engine', army: a.id, kind: x, n: 1 });
        return btn(
          cap(many(x, 1)),
          'parch',
          { ic: PIC[x], icSize: 17, cls: 'sm', off: !q.ok, tip: `${Defs.ENGINE[x].help} ${q.ok ? cost(q.cost) + '.' : q.why}`, n: 'engine-' + x },
          act({ do: 'engine', kind: x, n: 1 }, 'hammer1'),
        );
      }),
    ),
  );
}

// a click on the land while an order waits for its place
export function landAim(hud, what, m, O) {
  const k = hud.k,
    c = hud.c,
    a = k.armyNow(),
    at = hud.g.stage.ground_at(m),
    hit = O.hit(m);
  hud.panelKey = '';
  if (!a) return;
  if (what === 'go') return at && void k.send(at, hit); // the card of the full game
  let cmd = null;
  if (what === 'patrol') cmd = at && { do: 'patrol', pts: [at] };
  else if (what === 'fallback') cmd = at && { do: 'fallback', p: at };
  else if (what === 'guard') {
    const b = hit.army && c.armies.get(hit.army),
      P = hit.place || [...c.places.values()].find((p) => at && far(p.p, at) < p.rim)?.id;
    cmd = b ? { do: 'guard', army_to: b.id } : P ? { do: 'guard', place: P } : null;
  } else if (what === 'night') {
    let t = hit.army || 0;
    if (!t && at) {
      let d = 6;
      for (const q of c.carts.values()) {
        const e = far(q.p, at);
        if (q.owner !== ME && e < d) {
          d = e;
          t = q.id;
        }
      }
    }
    if (!t) {
      hud.ui.say('Nobody is there. Click an enemy camp or cart.', true);
      return hud.fillPanel();
    }
    cmd = { do: 'raid', target: t };
    const q = k.ask({ army: a.id, ...cmd }); // an act of war is said before it is done: a second click does it
    if (q.ok && q.why && hud.warned !== t) {
      hud.warned = t;
      hud.ui.orders.aim = 'land-night'; // the second click is still this order
      return hud.ui.say(`${q.why} Click again to do it.`, true);
    }
  }
  if (!cmd) hud.ui.say('Not there.', true);
  else {
    const r = k.act({ army: a.id, ...cmd });
    if (r.ok) {
      hud.warned = 0;
      hud.g.sound.play('horn_far', 0.35, 1.3);
      if (at) hud.ui.ping?.(at);
      if (what === 'fallback') hud.ui.say('If they are beaten, they go there.');
    }
  }
  hud.fillPanel();
}

// ----- cards on the right -----
export function reportCard(hud, R) {
  const c = hud.c,
    foe = R.foe === 'robbers' ? 'the robbers' : R.foe ? c.who(R.foe) : 'the locals',
    take = total(R.taken),
    done = () => {
      hud.seenReport = R.id;
      hud.cardKey = 'x';
      hud.fillCards();
    };
  return h(
    'div.sheet.col.ask',
    { 'data-n': 'report' },
    h('h3', {}, R.won ? 'You won' : 'You lost'),
    h(
      'div.it',
      {},
      `${R.kind === 'raid' ? 'A night raid' : R.kind === 'storm' ? `The storm of ${R.where}` : `A fight ${R.where === 'in the open' ? R.where : 'at ' + R.where}`}, against ${foe}.`,
    ),
    h('div', {}, `${R.fell[0]} of your ${R.had[0]} fell, and ${R.fell[1]} of their ${R.had[1]}.`),
    R.why.length
      ? h(
          'div',
          {},
          h('b', {}, 'What decided it'),
          whys(R.why, 4),
          R.total === undefined
            ? null
            : h(
                'div.it',
                { style: 'font-size:15px', 'data-n': 'report-sum' },
                R.total >= 30
                  ? 'A clear win.'
                  : R.total >= 12
                    ? 'A good win.'
                    : R.total > 0
                      ? 'A costly win.'
                      : R.total > -12
                        ? 'It was close.'
                        : R.total > -30
                          ? 'They were better.'
                          : 'They were far better.',
              ),
          R.tip ? h('div', { 'data-n': 'report-tip' }, R.tip) : null,
        )
      : null,
    take ? h('div', {}, `You took ${take} ${take === 1 ? 'prisoner' : 'prisoners'}.`) : null,
    h(
      'div.row',
      { style: 'gap:7px' },
      btn('Go there', 'parch', { cls: 'sm', n: 'report-fly' }, () => hud.k.fly(R.p, 44)),
      btn('Good', 'parch', { cls: 'sm.grow', n: 'report-close' }, done),
    ),
  );
}
export function prisonCard(hud, P) {
  const c = hud.c,
    l = c.lords.get(P.lord),
    w = prisoner_worth(c, P),
    n = total(P.units),
    O = [
      ['ransom', `Sell them back (${w.ransom} gold)`, `${l?.short || 'He'} gets half of them back.`],
      ['recruit', `Take them in (${total(w.join)} stay)`, 'They need beds. Their old lord is angry, and others trust your word less.'],
      ['release', 'Let them go', `${l?.short || 'He'} likes you ${w.feel} better, and gates open more easily to you.`],
    ];
  return h(
    'div.sheet.col.ask',
    { 'data-n': 'prisoners' },
    h('h3', {}, `${n} ${n === 1 ? 'prisoner' : 'prisoners'}`),
    h(
      'div.it',
      {},
      `${l ? `Men of ${l.name}` : 'Prisoners'}: ${Object.entries(P.units)
        .map(([k, v]) => men(v, k))
        .join(', ')}. After three days they slip away.`,
    ),
    ...O.map(([id, t, help]) => {
      const q = hud.k.ask({ do: 'prisoners', lord: P.lord, how: id }),
        e = btn('', 'parch', { cls: 'choice', off: !q.ok, n: 'prisoners-' + id }, () => {
          if (hud.k.act({ do: 'prisoners', lord: P.lord, how: id }).ok) hud.g.sound.play(id === 'ransom' ? 'coin' : 'page', 0.5);
          hud.cardKey = 'x';
          hud.fillCards();
        });
      e.append(h('span', {}, h('b', {}, t), h('br'), q.ok ? help : q.why));
      return e;
    }),
  );
}

// ----- in a fight: shapes, oil, fire -----
export const SHAPES = [
  ['line', 'Line', 'Z', 'stand'],
  ['wedge', 'Wedge', 'X', 'charge'],
  ['shields', 'Shields', 'C', 'shield'],
  ['loose', 'Spread', 'B', 'men'],
];
export const WORK = [
  ['pour', 'Pour oil', 'O', 'oil', 'fire'],
  ['light', 'Light ditch', 'G', 'ditch', 'fire'],
];
export function fightTools(bar) {
  // [{id, name, key, pic, tip, on, off, run}]
  const k = bar.k,
    b = k.fight?.battle,
    out = [];
  if (!b) return out;
  const F = W.form,
    S = k.able().filter((g) => k.sel.has(g.id) && !g.engine),
    walls = k.sort() === 'walls',
    free = walls ? S.filter((g) => g.free) : S;
  if (free.length)
    for (const [id, name, key, p] of SHAPES) {
      const f = F[id],
        can = free.filter((g) => !f.who || f.who.includes(g.kind));
      if (!can.length) continue;
      out.push({
        id: 'form-' + id,
        name,
        key,
        pic: pic(id === 'loose' ? 'spread' : id, p),
        tip: `${f.help} (${key})`,
        on: can.every((g) => (g.form || 'line') === id),
        run: () => k.tell({ do: 'form', form: id }),
      });
    }
  if (out.length === 1) out.length = 0;
  if (walls)
    for (const [id, name, key, kind, p] of WORK) {
      const L = (b.works || []).filter((q) => q.kind === kind && q.state !== 'gone' && !(q.left <= 0));
      if (!L.length) continue;
      const ready = L.some((q) => q.state === 'ready');
      out.push({
        id: 'work-' + id,
        name,
        key,
        pic: pic(kind, p),
        tip:
          kind === 'oil'
            ? `Pour on whoever stands before the gate. Takes a man at the gate and ${W.work.oil.wood} wood. Then it heats for ${W.work.oil.every} seconds. (${key})`
            : `Set the ditch on fire: ${W.work.ditch.burn} seconds, once. Not in rain. (${key})`,
        off: !ready,
        run: () => work(bar, id),
      });
    }
  const fv = bar.g.stage.fv;
  if (fv)
    out.push(
      {
        id: 'eye-watch',
        name: 'Watch',
        key: 'J',
        pic: pic('scout', 'look'),
        tip: 'Keep the camera on the fight. Click a man to follow him. Any move key ends it (J)',
        on: fv.watching,
        off: false,
        run: () => watchKey(bar.ui, 'j'),
      },
      {
        id: 'eye-follow',
        name: 'Follow',
        key: 'U',
        pic: pic('men', 'men'),
        tip: 'Switch to shoulder view on the soldier under your pointer, or of your best man. Again: the next one (U)',
        on: fv.follow_i >= 0,
        off: false,
        run: () => watchKey(bar.ui, 'u'),
      },
    );
  return out;
}
// J keeps the eye on the fight, U follows one man; the player's own keys end both
export function watchKey(ui, k) {
  const g = ui.game,
    fv = g.stage.fv,
    b = g.stage.battle;
  if (!fv || !b) return false;
  if (k === 'j') {
    const on = fv.watch();
    g.camp?.did && (g.camp.did.watch = 1);
    if (on) ui.say('Watching the fight. Any move key gives you the camera back.');
  } else {
    const m = ui.hands?.over ? ui.hands.m : null,
      i = m && fv.follow_i < 0 ? fv.man_at(m) : -1,
      n = i >= 0 ? i : fv.next(b, g.camp ? [...g.camp.sel] : null);
    if (!fv.follow(n)) return true;
    ui.say('Following him. Any move key gives you the camera back.');
  }
  g.sound.play('click', 0.4);
  if (ui.hud?.gb) ui.hud.gb.key = '';
  return true;
}
export function work(bar, id) {
  const r = bar.k.fight.battle.order({ do: id });
  if (!r.ok) {
    bar.ui.say(r.why, true);
    bar.g.sound.play('no', 0.4);
  } else bar.g.sound.play('whoosh', 0.5);
  bar.key = '';
}
export function fightKey(bar, k) {
  if (bar.fightKey) return bar.fightKey(k); // the full game: fight_hud.js
  const t = fightTools(bar).find((q) => q.key.toLowerCase() === k);
  if (!t) return false;
  if (!t.off) t.run();
  bar.key = '';
  return true;
}
export const woods = (c, p) => in_woods(c, p);
