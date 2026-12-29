// The house: the family tree, the people of the city beside it, the empty posts, and who comes after you. A click on anybody opens the sheet of person.js.
import { n_many } from '../sim/leaf.js';
import { h, btn, ic, fill } from './dom.js';
import { cost } from './opt.js';
import { tree_layout, arms } from './faces.js';
import { JOBS, JOB_IDS, age, alive, holder, known, ruler, kin_word, open_posts, work_of, job_says, mood_word, season_n, he } from '../sim/people.js';
import { heirs, children, single } from '../sim/family.js';
import { lookOf } from './pics.js';
import { PersonSheet, plain_work } from './person.js';

const moodCol = (m) => (m >= 60 ? '#5f7d35' : m >= 42 ? '#c08a2a' : '#a63324');
export const moodBar = (m) =>
  h('span.moodbar', { 'data-tip': `${mood_word(m)}, ${Math.round(m)} of 100` }, h('i', { style: `width:${m}%;background:${moodCol(m)}` }));
// what waits for a word from you: a child without a teacher, somebody who has been asked for
export function waits(c, p) {
  if (!alive(p) || p.away) return '';
  const a = age(c, p),
    off = c.house.offers[p.id];
  if (off?.list.length && single(c, p)) return 'wed';
  if (p.kin && p.of?.length && a >= 5 && a < 14 && !p.raised && c.preview({ do: 'raise_child', child: p.id, how: 'home' }).ok) return 'child';
  return '';
}
const WAIT = { wed: ['heart', 'Letters have come. Somebody would like to marry'], child: ['star', 'Old enough to be brought up by somebody'] };

// The family tree in at most W x HH points, larger when it does not fit. page = { c, pics, open(id) }
export function tree_of(page, W, HH) {
  const c = page.c,
    H = c.house,
    P = H.tree.map((e) => c.folk.get(e.id)).filter(Boolean);
  let L, S, w, row;
  for (S of [118, 104, 92, 80, 72, 62, 54, 46]) {
    w = Math.max(S + 10, 84);
    row = S + 50;
    L = tree_layout(P, { w, gap: S < 60 ? 10 : 18, row });
    if (L.w <= W && L.h <= HH) break;
  }
  const mid = (n) => n.y + S / 2,
    ruled = new Set(H.tree.filter((e) => e.ruled).map((e) => e.id)),
    lines = [];
  const put = (d, red) =>
    lines.push(`<path d="${d}" fill="none" stroke="${red ? '#a8321c' : '#7a5429'}" stroke-width="${red ? 3.2 : 2}" stroke-linejoin="round"/>`);
  for (const l of L.lines) {
    if (l.kind === 'wed') {
      const a = l.a.x + S / 2,
        b = l.b.x - S / 2,
        y = mid(l.a);
      for (const k of [-2.5, 2.5]) put(`M${a} ${y + k}H${b}`);
      continue;
    }
    const a = l.from.reduce((s, n) => s + n.x, 0) / l.from.length,
      y0 = l.from.length > 1 ? mid(l.from[0]) : l.from[0].y + S + 42,
      y1 = l.to.y,
      bar = y1 - 12,
      red = ruled.has(l.to.id) && l.from.some((n) => ruled.has(n.id));
    put(`M${a} ${y0}V${bar}H${l.to.x}V${y1}`, red);
  }
  const box = h(
    'div.treein',
    { style: `width:${L.w}px;height:${L.h}px` },
    h('span', { html: `<svg width="${L.w}" height="${L.h}">${lines.join('')}</svg>` }),
  );
  for (const n of L.nodes) {
    const p = n.p,
      live = alive(p),
      q = waits(c, p),
      me = p.id === H.ruler,
      w0 = me
        ? 'You'
        : p.id === H.heir
          ? 'Your heir'
          : p.dead
            ? `died at ${age(c, p)}`
            : p.gone
              ? 'has left'
              : p.away
                ? `with ${c.lords.get(p.away)?.short || 'a lord'}`
                : kin_word(c, p)
                    .replace(/^Your /, '')
                    .replace(/^(Husband|Wife|Widow|Widower) of .*/, (m, a) => a.toLowerCase());
    const b = page.pics.face(
      p,
      {
        size: S,
        on: me || undefined,
        words: p.name,
        under: `${w0}${live && !me ? `, ${age(c, p)}` : me ? `, ${age(c, p)}` : ''}`,
        n: 'who-' + p.id,
        tip: q ? `${WAIT[q][1]}${q === 'wed' ? ` ${p.name}` : ''}.` : undefined,
        style: `left:${n.x}px;top:${n.y}px;width:${w + 8}px`,
      },
      () => page.open(p.id),
    );
    if (q) b.querySelector('.fpic').append(h('em.mark', {}, ic(WAIT[q][0], 14)));
    if (p.ill) b.querySelector('.fpic').append(h('em.mark', { style: 'left:-8px;right:auto' }, '+'));
    box.append(b);
  }
  return box;
}

export class HousePage {
  constructor(ui, box, id) {
    this.ui = ui;
    this.box = box;
    this.pics = ui.folk.pics;
    this.k = ui.game.camp;
    this.id = id || '';
    this.trail = [];
    box.classList.add('housepage');
    this.draw();
  }
  get c() {
    return this.k.c;
  }
  open(id) {
    if (this.id) this.trail.push(this.id);
    this.id = id;
    this.say = '';
    this.more = '';
    this.draw();
  }
  // one step back; false when there is nothing to go back to
  back() {
    if (!this.id) return false;
    if (this.more) {
      this.more = '';
      this.draw();
      return true;
    }
    this.id = this.trail.pop() || '';
    this.draw();
    return true;
  }
  act(cmd, sound = 'page') {
    const c = this.c,
      n0 = c.news.length,
      r = this.k.act(cmd, true);
    this.ui.noteEl?.remove();
    this.ui.noteEl = null;
    this.say = r.ok
      ? [c.news.slice(n0).at(-1)?.text, r.why].filter((t, i, A) => t && A.indexOf(t) === i).join(' ') || 'Done.'
      : r.why || 'That is not possible.';
    this.good = r.ok;
    if (r.ok) this.more = '';
    this.ui.game.sound.play(r.ok ? sound : 'no', 0.6);
    this.draw();
    return r;
  }
  head() {
    const c = this.c,
      H = c.house;
    return h(
      'div.row.htop',
      {},
      h('span.ico', {}, arms(null, H.name, { look: lookOf(c), size: 40 })),
      h('h1.grow', {}, `The house of ${H.name}`),
      this.id
        ? btn('The whole house', 'brass', { ic: 'crownlord', n: 'house-all' }, () => {
            this.id = '';
            this.trail = [];
            this.more = '';
            this.draw();
          })
        : btn('Hold a feast', 'brass', { ic: 'tavern', n: 'to-feast', tip: 'B' }, () => this.ui.folk.feast()),
      btn('The chronicle', 'oak', { ic: 'crownlord', n: 'to-chronicle', tip: 'K' }, () => this.ui.folk.chronicle()),
      btn('', 'oak', { ic: 'cross', icSize: 14, cls: 'sq', tip: 'Close (Esc)', n: 'house-close' }, () => this.ui.closeMenu()),
    );
  }
  draw() {
    const top = this.keep ? this.box.querySelector('.part0')?.scrollTop : 0;
    if (this.id) {
      this.sheet = new PersonSheet(this, this.id);
      fill(this.box, this.head(), this.sheet.el);
      return;
    }
    fill(this.box, this.head(), h('div.hbody.fam', {}, this.tree(), this.side()));
    void top;
    const s = this.box.querySelector('.treescroll'),
      me = this.box.querySelector('.treein .on');
    if (s && me && s.scrollWidth > s.clientWidth) s.scrollLeft = me.offsetLeft - s.clientWidth / 2;
  }

  // ----- the tree -----
  tree() {
    const W = Math.min(1236, innerWidth - 28) - 44 - (innerWidth <= 1350 ? 352 : 376) - 14 - 44,
      HH = Math.min(760, innerHeight - 22) - 64 - (innerHeight < 840 ? 204 : 222);
    return h('div.sheet.treebox', {}, h('div.treescroll', {}, tree_of(this, W, HH)), this.heirs());
  }
  heirs() {
    const c = this.c,
      H = c.house,
      r = ruler(c),
      L = heirs(c),
      now = c.folk.get(H.heir),
      first = alive(now) ? now : null,
      cap = holder(c, 'captain');
    const pick = [...(first && !L.includes(first) ? [first] : []), ...L].sort((a, b) => (b === first) - (a === first)).slice(0, 3);
    const line = first
      ? `${first.name} follows you. The city accepts a named heir more easily.`
      : L.length
        ? `Nobody is named. It would be ${L[0].name}, and the city would take it harder.`
        : `Nobody of your blood is left. ${cap && cap.mood > 45 ? `${cap.name}, your captain, would take the chair` : 'A cousin nobody knows would come'}, and the lords would smell a chance.`;
    return h(
      'div.heirbox',
      {},
      h('div.row', {}, h('h3', {}, r ? `After ${r.name}` : 'Who comes after'), h('span.it', { style: 'font-size:15.5px' }, line)),
      pick.length
        ? h(
            'div.heirrow',
            {},
            ...pick.map((p) => {
              const is = p === first,
                a = is ? null : this.k.ask({ do: 'heir', who: p.id }),
                b = btn('', 'parch', { cls: 'choice', picked: is, off: !is && !a.ok, n: 'heir-' + p.id }, () =>
                  is ? this.open(p.id) : this.act({ do: 'heir', who: p.id }),
                );
              b.append(
                this.pics.pic(p, { size: 44 }),
                h(
                  'span',
                  { style: 'min-width:0' },
                  h('b', {}, is ? `${p.name}, your heir` : `Name ${p.name}, ${age(c, p)}`),
                  h(
                    'small',
                    {},
                    is
                      ? `Skill ${p.skill}. ${age(c, p) < 18 ? `${n_many(age(c, p), 'year')} old: until 18 somebody else would rule.` : 'Old enough to rule.'}`
                      : a.why,
                  ),
                ),
              );
              return b;
            }),
          )
        : null,
    );
  }

  // ----- the city beside it -----
  side() {
    const c = this.c,
      H = c.house,
      open = open_posts(c),
      K = known(c),
      rows = JOB_IDS.filter((j) => holder(c, j) || open.includes(j)).map((j) => {
        const p = holder(c, j);
        if (!p)
          return h(
            'button.post.open',
            {
              type: 'button',
              tabindex: -1,
              'data-n': 'open-' + j,
              onclick: () => {
                this.ui.game.sound.play('click', 0.45);
                this.fillPost(j);
              },
            },
            h('span.no', {}, ic('plus', 18)),
            h('span', {}, h('b', {}, JOBS[j].name), h('br'), 'Nobody does it. Choose somebody.'),
            h('span'),
          );
        const v = work_of(c, p);
        return h(
          'button.post',
          {
            type: 'button',
            tabindex: -1,
            'data-n': 'post-' + j,
            onclick: () => {
              this.ui.game.sound.play('click', 0.45);
              this.open(p.id);
            },
          },
          this.pics.pic(p, { size: 44 }),
          h(
            'span',
            {},
            h('b', {}, p.name),
            `, ${JOBS[j].word.replace(' of the watch', '')}`,
            h('br'),
            plain_work(job_says(j, v)).replace(' from the woods', ''),
          ),
          h('span', { style: 'text-align:right;font-size:14.5px' }, `skill ${Math.round(v * 10) / 10}`, moodBar(p.mood)),
        );
      });
    const others = [...K.heroes, ...K.others.slice(0, 8)],
      shut = JOB_IDS.filter((j) => (JOBS[j].open && !rows.length) || (JOBS[j].open && !holder(c, j) && !open.includes(j)));
    if (this.fills) return this.choosePost(this.fills);
    return h(
      'div.sheet.hscroll.part0',
      {},
      h('h3', {}, 'People of the city'),
      h('div.posts', { style: 'margin-top:6px' }, ...rows),
      shut.length
        ? h(
            'div.it',
            { style: 'font-size:14.5px;margin-top:5px' },
            `Still to come: ${shut.map((j) => `${JOBS[j].word} with a ${JOBS[j].open === 'market' ? 'market' : JOBS[j].open}`).join(', ')}.`,
          )
        : null,
      others.length
        ? h(
            'div',
            { style: 'margin-top:9px' },
            h('h3', {}, K.heroes.length ? 'Heroes and others' : 'Others'),
            h(
              'div.row.wrap',
              { style: 'gap:8px 12px;margin-top:6px;align-items:flex-start' },
              ...others.map((id) =>
                this.pics.face(
                  id,
                  { size: 52, words: this.pics.who(id)?.name.split(' ')[0], n: 'who-' + id, style: 'width:64px;font-size:14px' },
                  () => this.open(id),
                ),
              ),
            ),
          )
        : null,
      this.sayLine(),
    );
  }
  sayLine() {
    return this.say ? h('div.it', { style: `margin-top:9px;font-size:16px;color:${this.good ? '#33500c' : '#7a1a10'}` }, this.say) : null;
  }
  // an empty post: everybody you know who could do it, best first
  fillPost(j) {
    this.fills = j;
    this.draw();
  }
  choosePost(j) {
    const c = this.c,
      L = [...c.folk.values()]
        .filter((p) => alive(p) && p.id !== c.house.ruler && !p.away && age(c, p) >= 18 && p.job !== j)
        .map((p) => ({ p, a: this.k.ask({ do: 'person', what: 'appoint', who: p.id, job: j }), v: work_of(c, p) }))
        .filter((q) => q.a.ok)
        .sort((a, b) => !!a.p.job - !!b.p.job || b.v - a.v)
        .slice(0, 9);
    return h(
      'div.sheet.hscroll.part0',
      {},
      h(
        'div.row',
        {},
        h('h3.grow', {}, `Who will be ${JOBS[j].word}?`),
        btn('Back', 'parch', { cls: 'sm', n: 'fill-back' }, () => {
          this.fills = '';
          this.draw();
        }),
      ),
      h('div.it', { style: 'font-size:15px;margin:3px 0 7px' }, `${JOBS[j].what}. Outsiders apply for the job on their own after a while.`),
      h(
        'div.horders',
        {},
        ...L.map(({ p, v }) => {
          const b = btn('', 'parch', { cls: 'choice', n: `give-${j}-${p.id}` }, () => {
            this.fills = '';
            this.act({ do: 'person', what: 'appoint', who: p.id, job: j });
          });
          b.append(
            this.pics.pic(p, { size: 44 }),
            h(
              'span',
              {},
              h('b', {}, `${p.name}, ${age(c, p)}`),
              h('small', {}, `${plain_work(job_says(j, v))}.${p.job ? ` Leaves the post of ${JOBS[p.job].word}.` : ''}`),
            ),
          );
          return b;
        }),
        L.length ? null : h('div', {}, 'You know nobody who could do it. Wait: somebody will come and ask.'),
      ),
    );
  }
}
export { children, season_n, he, cost };
