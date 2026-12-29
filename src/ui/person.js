// One person: the portrait, the traits, what the work changes and why, the mood and why, ties, story, and every order with its price and result before it is given.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, fill } from './dom.js';
import { cost, costEl, list } from './opt.js';
import {
  JOBS,
  JOB_IDS,
  TRAITS,
  about_person,
  age,
  alive,
  grown,
  he,
  him,
  his,
  holder,
  job_says,
  open_posts,
  season_n,
  wife_of,
} from '../sim/people.js';
import { RAISE, foster_lord, single, when_was } from '../sim/family.js';
import { SKILLS, HEIR } from '../sim/heirs.js';
import { moodBar } from './house.js';

const sg = (n) => `${n > 0 ? '+' : n < 0 ? '\u2212' : ''}${Math.abs(Math.round(n * 10) / 10)}`;
const ILL = { age: 'Old age', fever: 'A fever', wound: 'A wound', poison: 'Poison' },
  HOW = { captain: 'With the captain', steward: 'With the steward', priest: 'With the priest', lord: 'With a lord', home: 'At home, with you' };
// a skill in the middle changes nothing: say so instead of a nought
export const plain_work = (t) =>
  /(^|[^\d.])0(%| )/.test(t) ? `${t.replace(/[:,]?\s*[-+\u2212]?0(%| ).*$/, '').replace(/ are ready$/, '')}: neither better nor worse` : t;
export const reasons = (L) =>
  h('div.rrow', {}, ...L.filter((r) => r.n).flatMap((r) => [h('span', {}, r.text), h('b', { class: r.n > 0 ? 'pgood' : 'pbad' }, sg(r.n))]));

export class PersonSheet {
  constructor(page, id) {
    this.page = page;
    this.ui = page.ui;
    this.c = page.c;
    this.k = page.k;
    this.pics = page.pics;
    this.id = id;
    const c = this.c,
      A = (this.A = about_person(c, id)),
      p = (this.p = c.folk.get(id) || null);
    this.el = h(
      'div.hbody.onep',
      {},
      this.who(A, p),
      ...(page.more === 'marry' && c.house.offers[id]?.list.length ? [this.suitors(A, p)] : [this.middle(A, p), this.right(A, p)]),
    );
  }
  who(A, p) {
    const S = innerHeight < 840 ? 184 : 216,
      c = this.c,
      sub = A.dead
        ? p
          ? `Died at ${age(c, p)}`
          : 'Fallen'
        : [A.kin && A.title !== A.kin ? A.kin : '', A.title].filter(Boolean).join(', ') + (A.age !== null ? `, ${A.age}` : '');
    return h(
      'div.sheet.who.hscroll',
      {},
      this.pics.pic(p || A, { size: S }),
      h(
        'div',
        {},
        h('h2', {}, A.name),
        h('div.it', { style: 'font-size:17px' }, A.rules ? `${A.dead ? '' : 'Rules the house. '}Age ${A.age}` : A.heir ? `Your heir. ${sub}` : sub),
      ),
      A.ill
        ? h(
            'div',
            { style: 'color:var(--red);font-weight:700' },
            `${ILL[A.ill.what] || 'Ill'}: ${A.ill.days} ${A.ill.days === 1 ? 'day' : 'days'} to go. ${Math.max(1, Math.round(A.ill.danger / 10))} in 10 die of it.`,
          )
        : null,
      A.away ? h('div.it', {}, `Grows up with ${c.lords.get(A.away)?.name}.`) : null,
      ...A.traits.map((t) =>
        h(
          'div.trait',
          {},
          h('b', {}, t.name),
          h('span.it', {}, ` ${t.line}`),
          h('div', { style: 'font-size:15px' }, `${t.rule}.${A.rules || !p ? '' : ` Counts if ${he(p)} rules.`}`),
        ),
      ),
      p && !A.traits.length && A.age < 18 ? h('div.it', {}, `A child. What ${he(p)} becomes is decided by who brings ${him(p)} up.`) : null,
      p ? this.goThere(A, p) : null,
    );
  }
  goThere(A, p) {
    const V = this.ui.folk,
      st = p.dead && this.c.house.statues?.some((s) => s.id === p.id);
    if (st)
      return btn('Go to the statue', 'parch', { n: 'p-statue' }, () => {
        this.ui.closeMenu();
        V.toStatue(p.id);
      });
    if (!alive(p) || p.away) return null;
    return btn(p.ill ? `${A.name} is in bed` : 'Find in the city', 'parch', { ic: 'person' in ic ? 'person' : '', off: !!p.ill, n: 'p-find' }, () => {
      this.ui.closeMenu();
      V.follow(p.id);
    });
  }
  middle(A, p) {
    const c = this.c,
      part = (t, ...k) => h('div.hpart', {}, h('h3', {}, t), ...k),
      out = [];
    if (!p) {
      out.push(
        part(
          'What a hero does',
          h('div', {}, `${A.title}. ${c.heroes.get(A.id)?.help || ''}`),
          h('div.it', {}, A.dead ? 'Fell in a fight.' : 'Send heroes with an army from Soldiers, or leave them to guard a place.'),
        ),
      );
      return h('div.sheet.hscroll.part0', {}, ...out);
    }
    if (p.job && !c.full) out.push(part('The work', h('div', { style: 'font-size:17px' }, h('b', {}, plain_work(A.work))), reasons(A.work_why)));
    else if (!c.full && alive(p) && grown(c, p) && !A.rules) out.push(part('The work', h('div', {}, `No post. Skill ${A.skill} of 10.`)));
    if (A.rules) {
      const row = (a, b) => [h('span', {}, a), h('span', { style: 'text-align:right' }, b)];
      out.push(
        part(
          'What it changes that you rule',
          h(
            'div.rrow',
            { style: 'grid-template-columns:auto 1fr' },
            ...row(`Skill ${A.skill} of 10`, A.skill === 5 ? 'neither better nor worse' : `Mood ${sg(A.skill - 5)}`),
            ...p.traits.flatMap((t) => row(TRAITS[t].name, TRAITS[t].says)),
          ),
        ),
      );
    }
    if (!p.dead && !A.rules)
      out.push(
        part(
          'The mood',
          h(
            'div.row',
            {},
            h('b', { style: 'font-size:17px' }, `${A.mood_word.charAt(0).toUpperCase() + A.mood_word.slice(1)}, ${A.mood} of 100`),
            h('span.grow'),
            moodBar(A.mood),
          ),
          reasons(A.mood_why),
        ),
      );
    if (A.ties.length)
      out.push(
        part(
          'Ties',
          h(
            'div.row.wrap',
            { style: 'gap:7px 16px' },
            ...A.ties.map((t) => {
              const q = c.folk.get(t.to),
                b = h(
                  'button.post',
                  {
                    type: 'button',
                    tabindex: -1,
                    'data-n': 'tie-' + t.to,
                    style: 'width:auto;grid-template-columns:44px auto;min-height:48px',
                    onclick: () => this.page.open(t.to),
                  },
                  this.pics.pic(q, { size: 44 }),
                  h('span', { class: t.kind === 'feud' ? 'pbad' : '' }, t.text),
                );
              return b;
            }),
          ),
        ),
      );
    if (A.story.length)
      out.push(
        part(
          'The story so far',
          h(
            'div.hstory',
            {},
            ...A.story.map((s) =>
              h('div', { style: 'margin-top:2px' }, h('i', {}, `${when_was(c, s.day).replace(/^./, (x) => x.toUpperCase())}: `), s.text),
            ),
          ),
        ),
      );
    return h('div.sheet.hscroll.part0', {}, ...out);
  }

  // the letters of marriage, side by side: who it is, what it brings, what it costs
  suitors(A, p) {
    const c = this.c,
      H = c.house,
      T = { house: 'A great house', gold: 'Gold', love: 'Love' };
    return h(
      'div.sheet.hscroll',
      { style: 'grid-column:2 / 4;display:flex;flex-direction:column;gap:12px' },
      h(
        'div.row',
        {},
        h('h2.grow', {}, A.rules ? 'Who asks for you?' : `Who asks for ${A.name}?`),
        btn('Not now', 'parch', { n: 'more-back' }, () => {
          this.page.more = '';
          this.page.draw();
        }),
      ),
      h(
        'div.suitors',
        {},
        ...H.offers[p.id].list.map((o) => {
          const q = o.person || c.folk.get(o.id),
            l = c.lords.get(o.lord),
            cmd = { do: 'marry', who: p.id, to: o.id },
            a = this.k.ask(cmd);
          if (!q) return null;
          return h(
            'div.suitor',
            {},
            h('h3', {}, T[o.kind]),
            this.pics.pic(q, { size: innerWidth < 1360 ? 150 : 176 }),
            h('b', { style: 'font-size:20px' }, `${q.name}, ${age(c, q)}`),
            h('div.it', {}, l && o.kind === 'house' ? `Of the house of ${l.short}. ` : '', q.line || ''),
            h('div', {}, ...q.traits.map((t) => h('div', {}, h('b', {}, TRAITS[t].name), `: ${TRAITS[t].says}`))),
            h('div.grow', { style: 'border-top:1px solid rgba(90,55,20,.45);padding-top:7px' }, a.why),
            btn(
              A.rules ? `Marry ${q.name}` : `${q.name} it is`,
              'brass',
              { off: !a.ok, n: 'marry-' + o.kind, cls: 'big', ...(a.cost?.gold > 0 ? { tip: cost(a.cost) } : {}) },
              () => this.page.act(cmd, 'coin'),
            ),
            h(
              'div',
              { style: 'text-align:center;font-size:15px;margin-top:-4px' },
              a.cost?.gold > 0 ? `The wedding costs ${a.cost.gold} gold` : '\u00a0',
            ),
          );
        }),
      ),
    );
  }
  // ----- orders: a button says what it costs and what it does; a grey one says why not -----
  order(t, cmd, o = {}) {
    const a = this.k.ask(cmd),
      b = btn('', o.kind || 'parch', { cls: 'choice', off: !a.ok, n: o.n }, () => {
        if (o.run) o.run();
        else this.page.act(cmd, o.sound);
      });
    b.append(
      ...(o.pic ? [o.pic] : []),
      h(
        'span',
        { style: 'min-width:0;flex:1' },
        h('div.row', { style: 'gap:8px' }, h('b.grow', {}, t), a.cost && Object.values(a.cost).some((v) => v > 0) ? costEl(a.cost) : null),
        h('small', {}, o.extra ? `${o.extra} ` : '', a.ok ? a.why || o.help || '' : a.why),
      ),
    );
    return b;
  }
  more(id, t, help, n) {
    return ((b) => {
      b.append(h('span', {}, h('b', {}, t), h('small', {}, help)));
      return b;
    })(
      btn('', 'parch', { cls: 'choice', n: 'more-' + id }, () => {
        this.page.more = id;
        this.page.draw();
      }),
    );
  }
  right(A, p) {
    const c = this.c,
      H = c.house,
      pg = this.page,
      kids = [],
      title = (t) => kids.push(h('h3', { style: 'margin-top:5px' }, t)),
      M = pg.more;
    if (!p || !alive(p)) {
      kids.push(
        h(
          'div.it',
          {},
          A.dead
            ? `${A.name} is gone. ${H.tree.some((e) => e.id === A.id) ? 'The stone picture stays in the tree.' : ''}`
            : 'A hero takes no post and no orders from this table.',
        ),
      );
      return h('div.sheet.hscroll', {}, h('div.horders', {}, ...kids));
    }
    if (M)
      kids.push(
        btn('Back to all orders', 'parch', { cls: 'sm', n: 'more-back' }, () => {
          pg.more = '';
          pg.draw();
        }),
      );
    if (M === 'post') {
      title(`A post for ${A.name}`);
      for (const j of JOB_IDS.filter((j) => j !== p.job)) {
        if (JOBS[j].open && !holder(c, j) && !open_posts(c).includes(j)) continue;
        const was = holder(c, j),
          v = p.skill;
        kids.push(
          this.order(
            JOBS[j].name,
            { do: 'person', what: 'appoint', who: p.id, job: j },
            { n: 'appoint-' + j, extra: was ? `${job_says(j, v)}.` : '' },
          ),
        );
      }
    } else if (M === 'raise') {
      title(c.full ? `What should ${A.name} learn?` : `Who brings ${A.name} up?`);
      if (c.full) for (const how in SKILLS) kids.push(this.order(SKILLS[how].name, { do: 'raise_child', child: p.id, how }, { n: 'raise-' + how }));
      for (const how of c.full ? [] : Object.keys(RAISE)) {
        const l = how === 'lord' ? foster_lord(c) : null;
        kids.push(
          this.order(
            how === 'lord' && l ? `With ${l.name}` : HOW[how],
            { do: 'raise_child', child: p.id, how, ...(l ? { lord: l.id } : {}) },
            {
              n: 'raise-' + how,
              pic:
                how === 'home' ? null : l ? this.pics.pic(l.id, { size: 48 }) : holder(c, how) ? this.pics.pic(holder(c, how), { size: 48 }) : null,
            },
          ),
        );
      }
    } else {
      if (A.rules) {
        const L = this.k.armies();
        title('Ride with the army');
        if (H.lead) kids.push(this.order('Ride home', { do: 'lead', off: true }, { n: 'lead-off' }));
        for (const a of L.slice(0, 3))
          if (H.lead?.army !== a.id) kids.push(this.order(`Lead ${a.name}`, { do: 'lead', army: a.id }, { n: 'lead-' + a.id, sound: 'horn_far' }));
        if (!L.length) kids.push(h('div.it', {}, 'No army is out. Send one from Soldiers, then lead it from here.'));
      } else {
        const child = !grown(c, p);
        if (!child) {
          title('A gift');
          kids.push(
            h(
              'div.row',
              { style: 'gap:6px' },
              ...[20, 40, 75].map((g) => {
                const cmd = { do: 'person', what: 'grant', who: p.id, gold: g },
                  a = this.k.ask(cmd);
                return btn(`${g} gold`, 'parch', { cls: 'grow', off: !a.ok, tip: a.why, n: 'grant-' + g }, () => pg.act(cmd, 'coin'));
              }),
            ),
            h(
              'small.it',
              { style: 'font-size:14.5px' },
              ((a) => (a.ok ? `20 gold: ${a.why} More gold, more thanks.` : a.why))(this.k.ask({ do: 'person', what: 'grant', who: p.id, gold: 20 })),
            ),
          );
          if (!c.full) title('The post');
          if (!c.full)
            kids.push(
              this.more('post', p.job ? 'Give another post' : 'Give a post', `Skill ${p.skill} of 10. Every post is shown with what would change.`),
            );
          if (p.job && !c.full) kids.push(this.order(`Dismiss ${A.name}`, { do: 'person', what: 'dismiss', who: p.id }, { n: 'dismiss' }));
        }
        if (child && p.kin) {
          title('Growing up');
          const a = age(c, p);
          if (c.full)
            kids.push(
              a >= HEIR.learn && a < HEIR.late && !p.raised
                ? this.more('raise', 'Choose what to learn', 'War, Words or Works: 2 points more there.')
                : h(
                    'div.it',
                    {},
                    p.raised
                      ? `Learns ${SKILLS[p.raised]?.name || 'a little of all'}.`
                      : `${n_many(a, 'year')} old. From six on you choose what ${he(p)} learns.`,
                  ),
            );
          else if (a >= 5 && a < 14)
            kids.push(
              this.more(
                'raise',
                'Who brings the child up?',
                p.raised
                  ? `${HOW[p.raised] || 'At home'} until now. You can still change it.`
                  : 'Nobody yet. It decides the traits and the skill at 18.',
              ),
            );
          else
            kids.push(
              h(
                'div.it',
                {},
                a < 5
                  ? `${a === 0 ? 'A baby' : `${n_many(a, 'year')} old`}. From five on you choose who brings ${him(p)} up.`
                  : `${n_many(a, 'year')} old. ${he(p).replace(/^./, (x) => x.toUpperCase())} listens to nobody until 18.`,
              ),
            );
        }
      }
      if (p.kin && grown(c, p) && !wife_of(c, p) && !p.married_in) {
        title('Marriage');
        const L = H.offers[p.id]?.list;
        if (L?.length && single(c, p))
          kids.push(
            this.more(
              'marry',
              `${L.length} ${L.length === 1 ? 'letter has' : 'letters have'} come`,
              'A great house, gold, or love. Each has its price.',
            ),
          );
        else kids.push(h('div.it', { style: 'font-size:15px' }, this.k.ask({ do: 'marry', who: p.id, to: '' }).why || 'Nobody has asked.'));
      }
      if (!A.rules && !A.heir) {
        const a = this.k.ask({ do: 'heir', who: p.id });
        if (a.ok) {
          title('After you');
          kids.push(this.order(`Make ${A.name} your heir`, { do: 'heir', who: p.id }, { n: 'make-heir' }));
        }
      }
      if (p.kin) {
        title('The name');
        const i = h('input.name', { value: p.name, maxlength: 14, 'aria-label': 'Name', 'data-n': 'name-in', spellcheck: 'false' }),
          go = () => {
            const r = pg.act({ do: 'person', what: 'name', who: p.id, name: i.value });
            if (r.ok) {
              pg.say = `The name is ${i.value.trim()} now.`;
              pg.draw();
            }
          };
        i.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') go();
          else if (e.key === 'Escape') i.blur();
        });
        kids.push(h('div.row', {}, i, btn('Rename', 'parch', { n: 'rename' }, go)));
      }
    }
    if (pg.say) kids.unshift(pg.sayLine());
    return h('div.sheet.hscroll', {}, h('div.horders', {}, ...kids));
  }
}
export { cost, his, season_n, fill };
