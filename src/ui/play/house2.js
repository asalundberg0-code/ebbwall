// Kingdom > House: the dynasty at a glance. Who rules, who is married, who could follow and what each would bring; the powers of the house, used from here; what you have dared.
// 'kingdom:house:<person>' one person, ':tree' the family through the ages, ':match' who would marry you, ':trophies' the shelf, ':power=<id>' where to use a power.
//   heir_rows(c)     [{ id, name, age, role, skills, more: {war: +2}, best, doing, loyal, heir, can, why, learn }]   everybody who could follow
//   ruler_row(c)     the same for you, with { spouse, offers }
//   line_rows(c)     [{ id, name, word, age }]    those who ruled, the first first, with the age of the world they ruled in
//   bet_rows(c)      [{ kind, name, king, odds, left, win, lose, pot, pay }]   what is open now; pay = the way out of a loan
//   targets_of(c, r) { list: [{ id, name, sub, king, why, cost, cmd }], why }    where a power can be used now; why = the reason when nowhere
// These need no page: test/house_page.mjs reads them. They only look.
import { n_many } from '../../sim/leaf.js';
import { h, btn, ic, fill } from '../dom.js';
import { add_tab } from './pages.js';
import { portrait, price } from './letter.js';
import { trophy_pic } from './trophy_pic.js';
import { tree_of } from '../house.js';
import { house_view, skills_of, skill_you, best_of, match_text, SKILLS, HEIR } from '../../sim/heirs.js';
import { heirs } from '../../sim/family.js';
import { when_of } from '../chronicle.js';
import { crownless } from '../pics.js';
import { about_person, age, alive, grown, ruler, him, he } from '../../sim/people.js';
import { boon_view } from '../../sim/boon.js';
import { trophy_view } from '../../sim/trophies.js';
import { BETS } from '../../sim/power/bets.js';
import { rel } from '../../sim/power/relations.js';
import { is_open, JOBS8 } from '../../sim/council/jobs.js';
import { sits, skill_of, one, chair_of, loyal_word } from '../../sim/council/members.js';
import { known_place } from '../../sim/fog.js';
import { kind_of } from '../../sim/upgrade.js';
import { AGE } from '../../sim/ages.js';
import { Defs } from '../../sim/defs.js';

const KEYS = Object.keys(SKILLS),
  LINE = 8, // rulers in the strip
  MANY = 24, // targets of a power: three rows show, the list rolls
  TRY = 60, // so many are asked at most
  cap = (s) => s && s[0].toUpperCase() + s.slice(1),
  low = (s) => s[0].toLowerCase() + s.slice(1),
  days = (s) => {
    const n = Math.max(1, Math.ceil(s / Defs.CITY.day - 1e-6));
    return n === 1 ? '1 day' : `${n_many(n, 'day')}`;
  },
  mine = (c) => c._list().filter((q) => q.owner === 'you');

// ---------------------------------------------------------------- the family
export function ruler_row(c) {
  const r = ruler(c),
    V = house_view(c).people,
    me = V.find((x) => x.id === r?.id);
  if (!me) return null;
  const O = c.house2.offers;
  return {
    ...me,
    skills: Object.fromEntries(KEYS.map((k) => [k, skill_you(c, k)])),
    traits: about_person(c, r.id).traits,
    regent: c.house.regent ? one(c, c.house.regent)?.name || '' : '',
    spouse: V.find((x) => x.id === c.house.spouse) || null,
    offers: O?.who === r.id && !V.some((x) => x.id === c.house.spouse) ? O.list.length : 0,
  };
}
export function heir_rows(c) {
  const you = ruler_row(c);
  if (!you) return [];
  const could = new Set(heirs(c).map((p) => p.id));
  return house_view(c)
    .people.filter((x) => could.has(x.id))
    .map((x) => {
      const p = c.folk.get(x.id),
        a = x.heir ? null : c.preview({ do: 'heir', who: x.id });
      return {
        ...x,
        more: Object.fromEntries(KEYS.map((k) => [k, x.skills[k] - you.skills[k]])),
        can: !!a?.ok,
        // who would be hurt by it. That a child cannot rule yet is said once, below
        why: a ? a.why.replace(/^.* somebody else would rule\. /, '').replace('Nobody is passed over.', '') : '',
        young: grown(c, p) ? '' : `Until ${HEIR.grown} somebody else would rule.`,
        learn: !!p.of && !p.grown && !p.raised && x.age >= HEIR.learn && x.age < HEIR.late,
        far: !!p.away,
      };
    });
}
export function line_rows(c) {
  let n = 1;
  return c.annals.map((A) => {
    for (const l of A.lines) {
      const k = AGE.findIndex((x) => l.text === `Carried the house into ${low(x.name)}.`);
      if (k >= 0) n = k + 1;
    }
    return { id: A.ruler, name: A.name, word: A.word, age: n, era: AGE[n - 1]?.name || '', now: !A.to };
  });
}

// ---------------------------------------------------------------- what you have dared
export function bet_rows(c) {
  return (c.bets || [])
    .filter((b) => b.state === 'open')
    .map((b) => {
      const o = {
        id: b.id,
        kind: b.kind,
        name: BETS[b.kind].name,
        king: b.x.lord || '',
        left: b.t1 - c.t,
        odds: b.p ? `${Math.round(b.p * 100)} in 100` : '',
      };
      if (b.kind !== 'loan') return { ...o, win: b.x.win, lose: b.x.lose, pot: b.x.pot || 0 };
      const cmd = { do: 'bet', what: 'repay' },
        a = c.preview(cmd);
      return {
        ...o,
        win: '',
        lose: `You owe ${b.x.king} ${b.x.due} gold, or ${b.x.name} is theirs.`,
        pot: 0,
        pay: { cmd, ok: a.ok, why: a.why, n: b.x.due },
      };
    });
}

// ---------------------------------------------------------------- where a power can go
const name_of_piece = (q) => cap(Defs.HOUSE[q.sub]?.name || kind_of(q));
export function targets_of(c, r) {
  let L = [];
  const place = (pl) => ({ id: pl.id, name: pl.name, sub: '', king: pl.owner === 'you' ? '' : pl.owner });
  if (r.on === 'city')
    L = mine(c).filter((q) => q.kind !== 'site').sort((a, b) => b.people - a.people).map(place); // prettier-ignore
  else if (r.on === 'siege')
    L = mine(c).filter((q) => q.siege).map(place); // prettier-ignore
  else if (r.on === 'foreign') {
    // what matters now comes first: the place you besiege or march on, then your enemies' places, each time the near ones
    const to = new Set([...c.armies.values()].filter((a) => a.owner === 'you' && a.order?.place).map((a) => a.order.place)),
      seat = c.places.get(c.play?.seat || 'home')?.p,
      far = (q) => (seat ? Math.hypot(q.p.x - seat.x, q.p.y - seat.y) : 0),
      rank = (q) => (q.siege?.by === 'you' || to.has(q.id) ? 0 : c.hostile('you', q.owner) ? 1 : 2);
    for (const o of c.ops || []) if (o.by === 'you' && !o.result) to.add(o.to);
    L = c._list().filter((q) => c.lords.has(q.owner) && known_place(c, q.id)).sort((a, b) => rank(a) - rank(b) || far(a) - far(b)).map(place); // prettier-ignore
  }
  else if (r.on === 'king')
    L = [...c.lords.values()].filter((l) => l.alive !== false && rel(c, 'you', l.id).met).map((l) => ({ id: l.id, name: l.name, sub: '', king: l.id })); // prettier-ignore
  else if (r.on === 'army')
    L = [...c.armies.values()].filter((a) => a.owner === 'you').map((a) => ({ id: a.id, name: a.name || 'An army', sub: '', king: '' })); // prettier-ignore
  else if (r.on === 'piece') {
    const put = (id) => {
      const q = c.land.pieces.get(id);
      if (q && !q.dead) L.push({ id, name: name_of_piece(q), sub: `in ${c.places.get(q.place)?.name || 'your land'}`, king: '' });
    };
    if (r.id === 'great_effort') {
      const P = c.projects?.you;
      if (P && !P.done) L.push({ id: 'project', name: 'Your huge project', sub: '', king: '' });
      for (const w of c.wonders || []) if (!w.done && c.places.get(c.land.pieces.get(w.id)?.place)?.owner === 'you') put(w.id);
    }
    for (const pl of mine(c)) for (const id of pl.upgrades || []) if (!L.some((x) => x.id === id)) put(id);
    // nothing is under way: whatever stands in your capital can be printed too, the one that is furthest first
    if (r.id === 'print_shop' && L.length < MANY) {
      const seat = c.places.get(c.play?.seat || 'home');
      for (const q of [...c.land.pieces.values()].filter((q) => q.kind === 'house' && q.sub !== 'house' && q.place === seat?.id && !q.job).sort((a, b) => b.level - a.level || a.id - b.id).slice(0, TRY)) put(q.id); // prettier-ignore
    }
  }
  const out = [];
  let why = '';
  for (const x of L.slice(0, TRY)) {
    const cmd = { do: 'house_power', power: r.id, target: x.id },
      a = c.preview(cmd);
    if (a.ok) out.push({ ...x, why: a.why, cost: a.cost || {}, cmd });
    else why ||= a.why;
    if (out.length >= MANY) break;
  }
  return {
    list: out,
    why: out.length
      ? ''
      : why ||
        { army: 'You have no army out.', siege: 'None of your places is under siege.', piece: 'Nothing is being built.' }[r.on] ||
        'There is nobody to use it on now.',
  };
}
const ON = { fight: 'Used in a fight', siege: 'Used under siege' };

// ---------------------------------------------------------------- the page
class HouseTab {
  constructor(ui, box, arg) {
    dress();
    this.ui = ui;
    this.k = ui.game.camp;
    this.c = this.k.c;
    this.pics = ui.folk.pics;
    this.at = '';
    this.trail = [];
    this.said = '';
    this.el = h('div.hs', { 'data-n': 'house' });
    box.append(this.el);
    if (arg) this.at = String(arg);
  }
  open(at) {
    if (this.at !== at) this.trail.push(this.at);
    this.at = at;
    this.said = '';
    this.draw(true);
  }
  back() {
    if (this.renaming) {
      this.renaming = '';
      this.draw(true);
      return true;
    }
    if (!this.at) return false;
    this.at = this.trail.pop() || '';
    this.said = '';
    this.draw(true);
    return true;
  }
  close() {}
  act(cmd, home) {
    const n = this.c.news.length,
      r = this.k.act(cmd, true);
    this.ui.noteEl?.remove(); // the answer stands on the page
    this.ui.noteEl = null;
    this.good = r.ok;
    this.said = r.ok ? this.c.news.slice(n).at(-1)?.text || r.why || 'Done.' : r.why || 'That is not possible now.';
    this.ui.game.sound.play(r.ok ? 'page' : 'no', 0.6);
    if (r.ok && home) {
      this.at = '';
      this.trail = [];
    }
    this.draw(true);
  }
  draw(now) {
    const c = this.c;
    if (!now && this.key && this.el.querySelector(':active, input:focus')) return;
    const [what, id] = this.at.split('='),
      V = { tree: 'tree', match: 'match', trophies: 'shelf' }[what],
      key = JSON.stringify([this.at, this.said, this.picked, this.look(V || (what === 'power' ? 'power' : what && 'person'), id || what), c.day]);
    if (!now && key === this.key) return;
    this.key = key;
    const y = this.el.querySelector('.hsroll')?.scrollTop || 0;
    fill(this.el, ...(V ? this[V]() : what && what !== 'power' ? this.person(what) : this.home(what === 'power' ? id : '')), this.said ? h('div.hssaid' + (this.good ? '' : '.bad'), { 'data-n': 'house-said' }, this.said) : null); // prettier-ignore
    const s = this.el.querySelector('.hsroll');
    if (s && !now) s.scrollTop = y;
    this.after?.();
    this.after = null;
  }
  // what the words on the page hang on: only when this changes is it written anew
  look(v, id) {
    const c = this.c;
    if (v === 'tree') return c.house.tree.length;
    if (v === 'match') return [c.house.spouse, c.house2.offers?.who, c.house2.offers?.list.map((o) => o.kind), Math.floor(c.t / 5)]; // prices can be met later
    if (v === 'shelf') return trophy_view(c).have;
    if (v === 'person') {
      const p = c.folk.get(id);
      return [about_person(c, id)?.mood, c.house.heir, c.armies.size, p?.dead, p?.away, Math.floor(c.t / 5)];
    }
    const bets = bet_rows(c).map((b) => [b.id, days(b.left), b.pay?.ok]),
      P = boon_view(c);
    return [
      ruler_row(c),
      heir_rows(c),
      crownless(c),
      c.annals.length,
      bets,
      P.offer?.age,
      P.rows.map((r) => [r.id, r.text, r.now, r.ready, Math.round(r.left / 20)]),
      trophy_view(c).have,
      id,
      id && Math.floor(c.t / 20),
    ];
  }
  top(title, line = '') {
    return h(
      'div.hstop',
      {},
      btn('Back', 'oak', { ic: 'undo', n: 'house-back' }, () => this.back()),
      h('h2', {}, title),
      h('span', {}, line),
    );
  }

  // ----- small parts -----
  pips(k, n, more) {
    const e = h('div.hskill', { 'data-tip': `${SKILLS[k].name} ${n} of 10. ${SKILLS[k].does}` }, h('span', {}, SKILLS[k].name), h('span.hpips', {}, ...[0, 1, 2, 3, 4].map((i) => h('i', { style: `--f:${Math.max(0, Math.min(1, n / 2 - i)) * 100}%` }))), h('b', {}, n)); // prettier-ignore
    if (more) e.append(h('em' + (more > 0 ? '.up' : '.down'), {}, `${more > 0 ? '+' : '−'}${Math.abs(more)}`));
    else e.append(h('em'));
    return e;
  }
  skills(x) {
    return h('div.hskills', {}, ...KEYS.map((k) => this.pips(k, x.skills[k], x.more?.[k])));
  }

  // ----- everything at a glance -----
  home(power) {
    const c = this.c,
      r = ruler_row(c);
    if (!r) return [h('div.pgnone', {}, 'Nobody rules here.')];
    const B = bet_rows(c),
      V = boon_view(c);
    this.roomy = !B.length && !V.offer && !V.rows.length && innerHeight >= 780; // nothing below them yet: larger faces
    return [h('div.sheet.hspeople', {}, this.you(r), this.after_you(r)), h('div.hswork' + (B.length ? '.two' : ''), {}, power ? this.aim(power) : this.powers(), B.length ? this.bets(B) : null), this.line()]; // prettier-ignore
  }
  you(r) {
    const c = this.c,
      s = r.spouse,
      wed = c.house2.wed,
      lord = s && wed?.who === s.id ? wed.lord : '',
      child = !grown(c, c.folk.get(r.id));
    return h(
      'div.hsyou',
      {},
      h(
        'div.hsme',
        {},
        this.pics.face(r.id, { size: this.roomy ? 210 : 164, n: 'who-' + r.id }, () => this.open(r.id)),
        h(
          'div.grow',
          {},
          h('h2', {}, r.name),
          h(
            'div.hsub',
            {},
            `${r.regent ? `${r.age}. ${r.regent} rules until ${HEIR.grown}` : `You, ${r.age}`}${r.doing.startsWith('Rules') ? '' : `. ${r.doing}`}`,
          ),
          r.traits.length ? h('div.hstraits', {}, ...r.traits.map((t) => h('em', { 'data-tip': `${t.line} ${t.rule}` }, t.name))) : null,
          this.skills(r),
        ),
      ),
      s
        ? h('div.hswed', {}, this.pics.face(s.id, { size: 72, n: 'who-' + s.id }, () => this.open(s.id)), h('div', {}, h('b', {}, `${s.role} ${s.name}, ${s.age}`), h('div', {}, lord ? `${c.who(lord)}'s house: you can raise their soldiers.` : `Best at ${SKILLS[s.best].name}.`))) // prettier-ignore
        : r.offers
          ? btn(`${r.offers} would marry you`, 'brass', { ic: 'heart', cls: 'big', n: 'house-match' }, () => this.open('match'))
          : h('div.hswed.none', {}, child ? 'Too young to marry.' : 'Not married. Letters will come.'),
    );
  }
  after_you(r) {
    const c = this.c,
      L = heir_rows(c),
      now = L.find((x) => x.heir),
      how = L.length < 3 ? 'wide' : this.roomy ? 'tall' : 'close',
      S = { wide: this.roomy ? 210 : 132, tall: 140, close: L.length > 3 ? 70 : 92 }[how];
    return h(
      'div.hsheirs',
      {},
      h('div.hshead', {}, h('h2', {}, 'After you'), h('span', {}, now ? `${now.name} follows you.` : L.length ? `Nobody is named. ${L[0].name} would come next.` : 'Nobody of your blood is left. A cousin will come.')), // prettier-ignore
      h(
        'div.hscards.' + how,
        {},
        ...L.map((x) =>
          h(
            'div.hsheir' + (x.heir ? '.on' : ''),
            {},
            this.pics.face(x.id, { size: S, n: 'who-' + x.id }, () => this.open(x.id)),
            h(
              'div.hsin',
              {},
              h('div', {}, h('b.hsname', {}, x.name), x.heir ? h('span.hsmark', {}, 'Heir') : null),
              h('div.hsub', {}, `${x.role}, ${x.age}${/^Waits/.test(x.doing) || how === 'close' ? '' : `. ${x.doing}`}`),
              this.skills(x),
              x.loyal < 48 ? h('div.hsbad', {}, loyal_word(x.loyal)) : null,
              x.learn
                ? btn('Choose what to learn', 'brass', { n: 'learn-' + x.id }, () => this.open(x.id))
                : x.can
                  ? btn('Name heir', 'parch', { n: 'heir-' + x.id, tip: [x.young, x.why].filter(Boolean).join(' ') || undefined }, () => this.act({ do: 'heir', who: x.id }))
                  : x.heir && x.young && how !== 'close' ? h('div.hsnote', {}, x.young) : null, // prettier-ignore
              x.can && x.why ? h(/close to leaving/.test(x.why) ? 'div.hsbad' : 'div.hsnote', { 'data-n': 'heir-why-' + x.id }, x.why) : null, // before the press: who takes it how
            ),
          ),
        ),
      ),
    );
  }
  powers() {
    const V = boon_view(this.c);
    if (V.offer)
      return h(
        'div.hspanel',
        {},
        h('div.hshead', {}, h('h2', {}, 'Your house takes one new power'), h('span', {}, 'Forever. The other two are gone.')),
        h(
          'div.hsgrid',
          {},
          ...V.offer.list.map((r) => {
            const b = btn('', 'brass', { cls: 'hspower', n: 'pick-' + r.id }, () => this.act({ do: 'house_power', pick: r.id }));
            b.append(ic(r.ic, 34), h('span.grow', {}, h('b', {}, r.name), h('span', {}, r.help), h('small', {}, `Rests ${n_many(r.wait, 'day')} after use`)));
            return b;
          }),
        ),
      );
    if (!V.rows.length)
      return h(
        'div.hspanel.hsempty',
        {},
        ic('star', 26),
        h('span', {}, h('b', {}, 'Powers of your house. '), 'Win a fight or a village, and choose the first of them.'),
      );
    const few = V.rows.length < 4; // more of them say what they do when you point at them, and when you press them
    return h(
      'div.hspanel',
      {},
      h('div.hshead', {}, h('h2', {}, 'Powers of your house')),
      h(
        'div.hsgrid' + (few ? '' : '.hsroll'),
        {},
        ...V.rows.map((r) => {
          const use = r.ready && r.on !== 'fight',
            b = btn('', 'none', { cls: 'hspower' + (r.ready ? ' ready' : ''), off: !use, n: 'power-' + r.id, tip: few ? undefined : r.help }, () =>
              this.open('power=' + r.id),
            );
          b.append(ic(r.ic, 34), h('span.grow', {}, h('b', {}, r.name), few ? h('span', {}, r.help) : null, h('small', {}, r.now ? `At work now. ${r.text}` : r.ready ? ON[r.on] || 'Ready' : r.text), r.ready ? null : h('span.hsbar', {}, h('i', { style: `width:${100 - (100 * r.left) / (r.wait * Defs.CITY.day)}%` })))); // prettier-ignore
          return b;
        }),
      ),
    );
  }
  // where to use it: only what works now, each with what it does
  aim(id) {
    const r = boon_view(this.c).rows.find((x) => x.id === id),
      T = r?.ready ? targets_of(this.c, r) : { list: [], why: r?.text || '' };
    return h(
      'div.hspanel',
      {},
      h('div.hshead', {}, btn('Back', 'oak', { ic: 'undo', n: 'house-back' }, () => this.back()), h('h2', {}, r?.name || ''), h('span', {}, T.list.length ? 'Where?' : T.why)), // prettier-ignore
      h(
        'div.hsgrid.hsroll.hsaims',
        {},
        ...T.list.map((x) => {
          const b = btn('', 'parch', { cls: 'hstarget', n: 'target-' + x.id }, () => this.act(x.cmd, true));
          b.append(x.king ? portrait(this.ui, x.king, 48) : ic(r.ic, 34), h('span.grow', {}, h('b', {}, [x.name, x.sub].filter(Boolean).join(' ')), h('span', {}, x.why)), price(x.cost) || ''); // prettier-ignore
          return b;
        }),
      ),
    );
  }
  bets(L) {
    return h(
      'div.hspanel.hsbets',
      {},
      h('div.hshead', {}, h('h2', {}, 'What you have dared')),
      ...L.map((b) =>
        h(
          'div.hsbet',
          { 'data-n': 'bet-' + b.kind },
          b.king ? portrait(this.ui, b.king, 48) : null,
          h(
            'div.grow',
            {},
            h(
              'div.hsrow',
              {},
              h('b', {}, b.name),
              h('span', {}, [b.odds && `works ${b.odds}`, b.left > 0 ? `${days(b.left)} left` : 'any moment'].filter(Boolean).join(', ')),
            ),

            b.win ? h('div.hsgood', {}, `${b.win}${b.pot ? ` Your ${b.pot} gold come back.` : ''}`) : null,
            h('div.hsbad', {}, b.lose),
            b.pay ? btn('Pay back early', 'brass', { off: !b.pay.ok, n: 'bet-repay', tip: b.pay.why }, () => this.act(b.pay.cmd)) : null,
            b.pay && !b.pay.ok ? h('small', {}, b.pay.why) : null,
          ),
        ),
      ),
    );
  }
  line() {
    const c = this.c,
      L = line_rows(c),
      T = trophy_view(c);
    return h(
      'div.hsline',
      {},
      h(
        'div.hsfaces',
        {},
        ...L.slice(-LINE).map(
          (x) =>
          this.pics.face(x.id, { size: 44, n: 'line-' + x.id, on: x.now || undefined, words: x.name, tip: `${x.name}${x.word ? ' ' + x.word : ''}. ${x.era}` }, () => this.open(x.id)), // prettier-ignore
        ),
      ),
      h('span.grow'),
      btn('Family tree', 'oak', { ic: 'crownlord', n: 'house-tree' }, () => this.open('tree')),
      btn(`Trophies ${T.have} of ${T.of}`, 'oak', { ic: 'rank', n: 'house-trophies' }, () => this.open('trophies')),
      btn('Chronicle', 'oak', { ic: 'book', n: 'house-book' }, () => this.book()),
    );
  }
  book(at) {
    const ui = this.ui;
    ui.folk.chronicle(at);
    if (ui.folk.book) ui.folk.book.from = () => ui.page('kingdom', 'house');
  }

  // ----- the family through the ages -----
  tree() {
    const box = tree_of({ c: this.c, pics: this.pics, open: (id) => this.open(id) }, 1080, 540);
    this.after = () => {
      const s = this.el.querySelector('.hsroll'),
        me = this.el.querySelector('.treein .on');
      if (!s || !me) return;
      s.scrollLeft = me.offsetLeft - s.clientWidth / 2;
      s.scrollTop = me.offsetTop - s.clientHeight / 2;
    };
    return [this.top(`The house of ${this.c.house.name}`), h('div.sheet.hstree', {}, h('div.hsroll', {}, box))];
  }

  // ----- who would marry you -----
  match() {
    const c = this.c,
      r = ruler(c),
      L = (c.house2.offers?.who === r?.id && !c.house.spouse && c.house2.offers.list) || [],
      T = { house: "A king's child", gold: 'A rich house', clever: 'A clever head' };
    if (!L.length) return [this.top('Marriage'), h('div.pgnone', {}, 'Nobody has asked yet.')];
    return [
      this.top('Who should it be?', 'You choose once.'),
      h(
        'div.sheet.hsmatch',
        {},
        ...L.map((o) => {
          const cmd = { do: 'marry', who: r.id, to: o.kind },
            a = this.k.ask(cmd);
          return h(
            'div.hssuitor',
            {},
            h('h3', {}, T[o.kind]),
            this.pics.pic(o.person, { size: 190 }),
            h('b.hsname', {}, `${o.person.name}, ${age(c, o.person)}`),
            this.skills(o),
            h('div.grow', {}, match_text(c, o)),
            btn(`Marry ${o.person.name}`, 'brass', { cls: 'big', off: !a.ok, n: 'marry-' + o.kind }, () => this.act(cmd, true)),
            a.ok ? null : h('small', {}, a.why),
          );
        }),
      ),
    ];
  }

  // ----- the shelf -----
  shelf() {
    const V = trophy_view(this.c),
      x = V.rows.find((q) => q.id === this.picked) || V.rows.find((q) => q.have) || V.rows[0];
    if (!x) return [this.top('Trophies')];
    return [
      this.top('Trophies', `${V.have} of ${V.of}. Each is for a deed, and nobody can take it away.`),
      h(
        'div.sheet.hsshelf.hsroll',
        {},
        // at first what you have (or three you could win); the whole shelf one press away
        ...(globalThis.unfold || this.shelfall ? V.rows : (V.have ? V.rows.filter((q) => q.have).slice(-5) : V.rows.slice(0, 3))).map((q) => {
          const b = btn('', 'none', { cls: 'hstrophy' + (q.have ? ' have' : '') + (q === x ? ' on' : ''), n: 'trophy-' + q.id }, () => {
            this.picked = q.id;
            this.draw(true);
          });
          b.append(trophy_pic(q.id, 84, q.have), h('span', {}, q.name));
          return b;
        }),
      ),
      globalThis.unfold ? null : btn(this.shelfall ? 'Show less' : `All ${V.of} trophies`, 'oak', { n: 'trophy-all' }, () => ((this.shelfall = !this.shelfall), this.draw(true))),
      h(
        'div.hspanel.hsone',
        { 'data-n': 'trophy-card' },
        h('div.grow', {}, h('b.hsname', {}, x.name), h('div', {}, x.have ? x.story : x.how), h('div.hsgood', {}, x.does)),
        x.have && x.p ? btn('Show me', 'brass', { n: 'trophy-show' }, () => this.ui.go(`fly:${x.p.x},${x.p.y}`)) : null,
      ),
    ];
  }

  // ----- one person -----
  person(id) {
    const c = this.c,
      p = c.folk.get(id),
      A = about_person(c, id);
    if (!p || !A) return [this.top('Nobody has that name.')];
    const kin = !!p.kin,
      live = alive(p),
      V = house_view(c).people.find((x) => x.id === id),
      s = id === c.house.ruler ? ruler_row(c)?.skills : skills_of(c, id),
      L = live && kin ? this.orders(p, V) : [],
      ruled = c.annals.some((x) => x.ruler === id);
    return [
      this.top(A.name, [V?.role || A.title, p.dead ? `died at ${age(c, p)}` : A.age].filter((x) => x || x === 0).join(', ')),
      h(
        'div.sheet.hsone1.hsroll',
        {},
        h('div.hsbig', {}, this.pics.pic(p, { size: 236 }), V ? h('div.hsub', {}, V.doing) : null, live && kin && id !== c.house.ruler ? h('div' + (A.mood < 48 ? '.hsbad' : ''), {}, loyal_word(A.mood)) : null), // prettier-ignore
        h(
          'div.hsmid',
          {},
          kin ? h('div', {}, ...KEYS.map((k) => h('div.hsdoes', {}, this.pips(k, s[k]), h('span', {}, SKILLS[k].does)))) : null,
          ...A.traits.map((t) =>
            h(
              'div',
              {},
              h('b', {}, t.name),
              ` ${t.line} `,
              h('span.hsub', {}, kin ? t.rule + (id === c.house.ruler || !live ? '.' : `, if ${he(p)} rules.`) : ''),
            ),
          ),
          A.story.length
            ? h('div.hsstory', {}, ...A.story.slice(-5).map((x) => h('div', {}, h('i', {}, `${cap(when_of(c, x.day))}. `), x.text)))
            : null,
          ruled ? btn('Read the chronicle', 'parch', { ic: 'book', n: 'person-book' }, () => this.book(id)) : null,
        ),
        L.length ? h('div.hsorders', {}, ...L) : null,
      ),
    ];
  }
  order(t, cmd, n, face) {
    const a = this.k.ask(cmd);
    if (!a.ok) return null;
    const b = btn('', 'parch', { cls: 'hstarget', n }, () => this.act(cmd));
    b.append(face || '', h('span.grow', {}, h('b', {}, t), a.why ? h('span', {}, a.why) : null), price(a.cost) || '');
    return b;
  }
  // only what can be done now, the most important first, seven at most
  orders(p, V) {
    const c = this.c,
      you = p.id === c.house.ruler,
      out = [],
      put = (...x) => out.push(this.order(...x)),
      s = skills_of(c, p.id);
    if (!p.grown && !p.raised) for (const k of KEYS) put(`Learn ${SKILLS[k].name}`, { do: 'raise_child', child: p.id, how: k }, 'learn-' + k);
    put('Pay for the way home', { do: 'person', what: 'ransom', who: p.id }, 'person-ransom');
    put('Call home', { do: 'person', what: 'recall', who: p.id }, 'person-recall');
    if (!V?.heir && !you) put('Name heir', { do: 'heir', who: p.id }, 'heir-' + p.id);
    if (V && V.loyal < 60 && !you) put('Give a gift', { do: 'person', what: 'grant', who: p.id, gold: 40 }, 'person-gift');
    const off = { do: 'lead', off: true, ...(you ? {} : { who: p.id }) };
    put('Ride home', off, 'lead-off');
    if (you || best_of(s) === 'war' || !chair_of(c, p.id))
      for (const a of [...c.armies.values()].filter((a) => a.owner === 'you').slice(0, 12))
        if (out.filter(Boolean).length < 4) put(`Lead ${a.name || 'the army'}`, { do: 'lead', army: a.id, ...(you ? {} : { who: p.id }) }, 'lead-' + a.id, ic('swords', 28)); // prettier-ignore
    if (!you && grown(c, p) && !p.away) {
      const J = JOBS8.filter((j) => is_open(c, j.id) && sits(c, j.id) !== p.id && skill_of(c, p.id, j.id) > (sits(c, j.id) ? skill_of(c, sits(c, j.id), j.id) : 0)).sort((a, b) => skill_of(c, p.id, b.id) - skill_of(c, p.id, a.id)); // prettier-ignore
      if (!chair_of(c, p.id))
        for (const j of J.slice(0, 2))
          put(`${j.title} on your council`, { do: 'person', what: 'post', who: p.id, job: j.id }, 'post-' + j.id, ic('men', 28));
      const K = [...c.lords.values()].filter((l) => l.alive && rel(c, 'you', l.id).met).sort((a, b) => b.feel - a.feel || (a.id < b.id ? -1 : 1));
      let n = 0;
      for (const l of K) {
        const o =
          n < 2 &&
          this.order(
            `Send ${him(p)} to ${l.name}`,
            { do: 'person', what: 'envoy', who: p.id, to: l.id },
            'envoy-' + l.id,
            portrait(this.ui, l.id, 44),
          );
        if (o) (out.push(o), n++);
      }
    }
    const L = out.filter(Boolean).slice(0, 7);
    if (this.renaming === p.id) L.push(this.rename(p));
    else L.push(btn('Change the name', 'none', { cls: 'hslink', n: 'rename' }, () => ((this.renaming = p.id), this.draw(true))));
    return L;
  }
  rename(p) {
    const i = h('input.name', { value: p.name, maxlength: 14, 'aria-label': 'Name', 'data-n': 'name-in', spellcheck: 'false' }),
      go = () => {
        this.renaming = '';
        this.act({ do: 'person', what: 'name', who: p.id, name: i.value });
      };
    i.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') go();
      else if (e.key === 'Escape') {
        this.renaming = '';
        this.draw(true);
      }
    });
    return h('div.hsrow', {}, i, btn('Rename', 'parch', { n: 'rename-go' }, go));
  }
}
add_tab('kingdom', {
  id: 'house',
  name: 'House',
  order: 15,
  badge: (c) => (boon_view(c).offer ? 1 : 0),
  make: (ui, box, arg) => new HouseTab(ui, box, arg),
});

const CSS = `
.hs { height:100%; box-sizing:border-box; display:flex; flex-direction:column; gap:11px; font:400 16px/1.22 Palatino,serif; color:var(--cream); }
.hs h2 { font:400 24px/1.1 Luminari,Palatino,serif; text-align:left; margin:0; } .hs > .sheet { padding:11px 18px; color:var(--ink); } .hs .sheet::before { filter:none; } .hs .sheet h2 { color:#3b1d08; } .hspanel h2, .hstop h2 { color:var(--gold); }
.hs small { font-size:14.5px; } .hsub { font-style:italic; color:var(--ink2); } .hsbad { color:#8a1f12; font-weight:600; } .hsgood { color:#33500c; font-weight:600; } .hspanel .hsbad { color:#ffb096; font-weight:400; } .hspanel .hsgood { color:#cfe59b; font-weight:400; }
.hs button.face { flex:none; align-self:flex-start; } .hs .fpic { box-shadow:0 0 0 2px #d9ab57,0 0 0 3.5px #4a2a0c,0 4px 9px rgba(50,24,4,.5); }
.hstop { flex:none; display:flex; align-items:center; gap:14px; } .hstop > span { color:var(--cream2); font-size:17px; } .hshead { display:flex; align-items:baseline; gap:12px; min-height:28px; } .hshead h2 { white-space:nowrap; } .hshead > .k { align-self:center; } .hshead > span { font-size:16px; } .hspanel .hshead > span { color:var(--cream2); }
.hspeople { flex:1 0 auto; min-height:284px; display:grid; grid-template-columns:432px minmax(0,1fr); gap:20px; } .hsyou { display:flex; flex-direction:column; gap:13px; padding-right:18px; border-right:1.5px solid rgba(110,70,30,.4); min-width:0; } .hsyou > .k { align-self:flex-start; }
.hsme { display:flex; gap:17px; } .hsme > .grow { display:flex; flex-direction:column; gap:7px; min-width:0; } .hsme h2 { font-size:29px; }
.hstraits { display:flex; flex-wrap:wrap; gap:6px; } .hstraits em { padding:1px 10px 3px; border-radius:9px; font:600 15px/1.2 Palatino,serif; background:rgba(110,70,30,.17); }
.hskills { display:flex; flex-direction:column; gap:4px; } .hskill { display:grid; grid-template-columns:48px 78px 20px 24px; gap:0 5px; align-items:center; font-size:15.5px; line-height:1.15; } .hskill b { text-align:right; } .hskill em { font:700 14px/1 Palatino,serif; } .hskill .up { color:#3f6310; } .hskill .down { color:#96291a; }
.hpips { display:flex; gap:4px; padding-left:3px; } .hpips i { width:10px; height:10px; transform:rotate(45deg); border:1.5px solid #6b4420; box-sizing:border-box; background:linear-gradient(90deg,#b3341e var(--f),rgba(255,246,221,.75) var(--f)); }
.hswed { display:flex; gap:13px; align-items:center; font-size:15.5px; } .hswed b { font-size:17px; } .hswed.none { font-style:italic; color:var(--ink2); }
.hsheirs { display:flex; flex-direction:column; gap:10px; min-width:0; min-height:0; } .hscards { flex:1; min-height:0; display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:10px; }
.hsheir { display:flex; flex-direction:column; align-items:center; gap:9px; padding:11px 10px 10px; border-radius:8px; background:rgba(110,70,30,.1); min-width:0; } .hsheir.on { background:rgba(196,140,44,.26); box-shadow:inset 0 0 0 2px #b98a43; } .hscards.wide { align-items:start; } .hscards.wide .hsheir { flex-direction:row; align-items:flex-start; gap:15px; padding:14px; } .hs .hsheir button.face { align-self:center; } .hs .wide .hsheir button.face { align-self:flex-start; }
.hscards.close .hsheir { display:grid; grid-template-columns:auto minmax(0,1fr); grid-template-rows:auto auto; gap:3px 11px; padding:9px 9px 8px; align-content:start; } .hscards.close .hsin { display:contents; } .hscards.close .hsheir button.face { grid-row:1 / 3; } .hscards.close .hsin > * { grid-column:2; } .hscards.close .hsin > :nth-child(1) { align-self:end; } .hscards.close .hsin > :nth-child(2) { align-self:start; } .hscards.close .hsin > :nth-child(n+3) { grid-column:1 / 3; justify-self:start; } .hscards.close .hsmark { display:table; margin:3px 0 0; }
.hsin { display:flex; flex-direction:column; gap:6px; min-width:0; } .hsname { font:400 20px/1.1 Luminari,Palatino,serif; } .hsmark { margin-left:9px; padding:1px 9px 3px; border-radius:9px; font:700 14px/1.2 Palatino,serif; color:#fff1cb; background:#8a2115; } .hsnote { font-size:14.5px; line-height:1.18; color:var(--ink2); } .hsin > .k { align-self:flex-start; min-height:31px; padding:3px 13px 5px; font-size:15.5px; }
.hswork { flex:0 1 auto; min-height:0; align-self:stretch; align-items:stretch; display:grid; grid-template-columns:minmax(0,1fr); gap:12px; } .hswork.two { grid-template-columns:minmax(0,1.7fr) minmax(0,1fr); } .hspanel { display:flex; flex-direction:column; gap:8px; padding:10px 14px 13px; border-radius:9px; background:rgba(12,5,0,.32); box-shadow:inset 0 0 0 1px rgba(233,189,104,.22); min-width:0; min-height:0; } .hswork > .hspanel { overflow-y:auto; scrollbar-width:thin; } .hspanel > * { flex:none; }
.hspanel.hsempty { flex-direction:row; align-items:center; gap:12px; color:var(--cream2); } .hsempty b { color:var(--gold); }
.hsgrid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; } .hsgrid.hsroll { max-height:196px; height:auto; flex:0 1 auto; min-height:0; place-items:stretch; overflow-y:auto; scrollbar-width:thin; grid-auto-rows:max-content; }
.k.hspower, .k.hstarget { justify-content:flex-start; align-items:flex-start; gap:10px; padding:8px 11px 9px; border-radius:8px; text-align:left; white-space:normal; font:400 15px/1.18 Palatino,serif; } .k.none.hspower { background:rgba(255,226,170,.07); box-shadow:inset 0 0 0 1px rgba(233,189,104,.2); color:var(--cream2); } .k.none.hspower.ready { background:rgba(255,214,140,.15); box-shadow:inset 0 0 0 1.5px rgba(240,205,133,.7); color:var(--cream); } .k.none.hspower.ready:hover:not(:disabled) { background:rgba(255,214,140,.27); } .k.none.hspower:disabled { opacity:1; filter:none; }
.hspower .grow, .hstarget .grow { display:flex; flex-direction:column; gap:3px; min-width:0; } .hspower b, .hstarget b { font:400 18px/1.1 Luminari,Palatino,serif; } .k.none.hspower b { color:var(--gold); } .hspower small { font-weight:700; } .hsbar { height:5px; border-radius:3px; background:rgba(255,226,170,.16); overflow:hidden; } .hsbar i { display:block; height:100%; background:#d9ab57; } .hspower > .ico, .hstarget > .ico { flex:none; margin-top:2px; }
.hsbet { display:flex; gap:12px; font-size:15px; line-height:1.2; } .hsbet + .hsbet { border-top:1px solid rgba(233,189,104,.25); padding-top:8px; } .hsbet .grow { display:flex; flex-direction:column; gap:3px; min-width:0; } .hsbet b { font-size:16.5px; color:var(--gold); } .hsbet .k { align-self:flex-start; min-height:32px; margin-top:3px; } .hsrow { display:flex; gap:10px; align-items:baseline; justify-content:space-between; }
.hsline { flex:none; display:flex; align-items:center; gap:9px; } .hsfaces { display:flex; gap:15px; padding:3px 0 0 3px; } .hs .hsfaces button.face b { font-size:14.5px; } .hsfaces button.face + button.face::before { content:"\\203a"; position:absolute; left:-12px; top:11px; font:700 22px/1 Palatino,serif; color:var(--gold); }
.hstree { flex:1; min-height:0; } .hs .hstree { padding:12px; } .hstree .hsroll { width:100%; height:100%; overflow:auto; display:grid; place-items:center; scrollbar-width:thin; } .hs .treein button.face { align-self:auto; } .hs .treein button.face b { display:block; max-width:146px; margin:0 auto; white-space:normal; overflow-wrap:anywhere; line-height:1.15; } .hs .treein .fpic { box-shadow:none; }
.hsmatch { flex:1; min-height:0; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); overflow:auto; } .hssuitor { display:flex; flex-direction:column; align-items:center; gap:10px; padding:0 22px; text-align:center; } .hssuitor + .hssuitor { border-left:1.5px solid rgba(110,70,30,.4); } .hssuitor .hskills { text-align:left; } .hssuitor h3 { margin:0; }
.hsshelf { flex:1; min-height:0; display:grid; grid-template-columns:repeat(9,minmax(0,1fr)); gap:5px; overflow-y:auto; align-content:space-around; } .hs > .hsshelf { padding:8px 12px; } .k.none.hstrophy { flex-direction:column; justify-content:flex-start; gap:2px; padding:5px 2px 6px; border-radius:8px; white-space:normal; text-align:center; font:400 14.5px/1.1 Palatino,serif; color:var(--ink2); } .k.none.hstrophy.have { color:#3b1d08; font-weight:700; } .k.none.hstrophy:hover { background:rgba(196,140,44,.2); } .k.none.hstrophy.on { background:rgba(196,140,44,.3); box-shadow:inset 0 0 0 1.5px #b98a43; } .hstrophy canvas { display:block; }
.hspanel.hsone { flex:none; flex-direction:row; align-items:center; min-height:82px; } .hsone .hsname { color:var(--gold); }
.hsone1 { flex:1; min-height:0; display:flex; gap:24px; overflow-y:auto; scrollbar-width:thin; } .hsbig { flex:none; width:240px; display:flex; flex-direction:column; gap:10px; align-items:center; padding:4px 0 0 4px; } .hsmid { flex:1; min-width:0; display:flex; flex-direction:column; gap:10px; } .hsmid > .k { align-self:flex-start; } .hsdoes { display:grid; grid-template-columns:174px 1fr; gap:14px; align-items:center; font-size:15px; line-height:1.15; min-height:36px; } .hsstory { display:flex; flex-direction:column; gap:3px; font-size:15.5px; padding-top:9px; border-top:1.5px solid rgba(110,70,30,.35); }
.hsorders { flex:none; width:330px; display:flex; flex-direction:column; gap:7px; } .k.none.hslink { align-self:flex-start; font:italic 600 15px/1 Palatino,serif; color:#6a3010; } .hsorders .hstarget { width:100%; box-sizing:border-box; }
.hssaid { flex:none; padding:7px 14px 8px; border-radius:7px; font-size:16.5px; color:#e6f2c4; background:rgba(70,98,30,.5); } .hssaid.bad { color:#ffd9cc; background:rgba(134,30,14,.6); }
`;
let on = false;
function dress() {
  if (on || typeof document === 'undefined') return;
  on = true;
  document.head.append(h('style', {}, CSS));
}
