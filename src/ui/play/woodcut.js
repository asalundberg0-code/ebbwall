// Drawings cut in wood, ink lines on paper, for the newspaper and for the cards of great moments: woodcut(e, age, cat) -> svg text. No page and no camera needed.
//   scene_of(e, age, cat) -> { k: which scene, from: since which age it looks like this, svg }
// 240 x 104 and some land on both sides
const p_ = (d, w = 1.6, f = 'none') =>
    `<path d="${d}" fill="${f}" stroke="#3a2210" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`,
  INK = '#3a2210',
  hatch = (x0, x1, y0, y1, n) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const y = y0 + ((y1 - y0) * i) / Math.max(1, n - 1);
      d += `M${x0 + ((i * 17) % 23)} ${y}H${x1 - ((i * 29) % 31)}`;
    }
    return p_(d, 0.8);
  },
  hills = p_('M-90 70Q-40 58 0 74Q40 52 84 68T170 60T240 70T330 62', 1.4, '#dcc792') + hatch(-66, 306, 80, 100, 6),
  sky_ = p_('M12 16H62M20 21H50M150 12H214M166 17H200', 0.8);
const spear = (x, y, l, k = 0) =>
    p_(`M${x} ${y}L${x + k} ${y - l}`, 1.7) + p_(`M${x + k - 2.6} ${y - l}L${x + k} ${y - l - 9}L${x + k + 2.6} ${y - l}Z`, 1, INK),
  man = (x, y, s = 1) =>
    `<circle cx="${x}" cy="${y - 13 * s}" r="${3.6 * s}" fill="${INK}"/>` +
    p_(`M${x - 5 * s} ${y}L${x - 3 * s} ${y - 9 * s}H${x + 3 * s}L${x + 5 * s} ${y}Z`, 1, INK),
  flag = (x, y, l, d = 1) =>
    p_(`M${x} ${y}V${y - l}`, 1.8) +
    p_(`M${x} ${y - l}q${9 * d} -5 ${18 * d} 0t${10 * d} 0v13q${-9 * d} 5 ${-18 * d} 0t${-10 * d} 0Z`, 1.2, '#8a3a22');
const tower = (x, y, w, t) => {
  let d = `M${x} ${y}V${y - t}`;
  const k = w / 5;
  for (let i = 0; i < 5; i++) d += i % 2 ? `h${k}` : `v-6h${k}v6`;
  return p_(d + `V${y}Z`, 1.6, '#cdb784') + p_(`M${x + w / 2 - 1.5} ${y - t * 0.62}v8`, 3);
};
const SCENE = {
  war: () =>
    sky_ +
    hills +
    [22, 36, 50, 64, 78].map((x, i) => man(x, 84 + (i % 2) * 6) + spear(x + 6, 84 + (i % 2) * 6, 34, 9)).join('') +
    flag(94, 88, 58) +
    [216, 202, 188, 174, 160].map((x, i) => man(x, 84 + (i % 2) * 6) + spear(x - 6, 84 + (i % 2) * 6, 34, -9)).join('') +
    flag(146, 88, 52, -1),
  castle: () =>
    sky_ +
    hills +
    tower(74, 78, 26, 44) +
    tower(140, 78, 26, 44) +
    p_('M100 78V48h5v-5h7v5h6v-5h7v5h6v-5h6v5h3V78Z', 1.6, '#d8c493') +
    p_('M112 78V66q8 -10 16 0V78Z', 1.4, INK) +
    flag(87, 28, 22) +
    flag(153, 28, 22),
  letter: () =>
    p_('M62 26H178V84H62Z', 1.8, '#f6ecd0') +
    p_('M62 26L120 62L178 26M62 84L104 53M178 84L136 53', 1.4) +
    `<circle cx="120" cy="61" r="11" fill="#8a3a22" stroke="${INK}" stroke-width="1.4"/>` +
    p_('M114 64l-1 -7 4 3 3 -5 3 5 4 -3 -1 7Z', 1, '#eadbb4') +
    p_('M196 88Q210 50 226 20Q204 40 196 88Z', 1.2, '#f6ecd0') +
    hatch(20, 50, 34, 80, 7),
  crown: () =>
    p_('M78 78L70 34L96 54L120 24L144 54L170 34L162 78Z', 2, '#d3a24a') +
    p_('M78 78H162V88H78Z', 1.8, '#b98232') +
    [70, 120, 170].map((x, i) => `<circle cx="${x}" cy="${i === 1 ? 22 : 32}" r="4" fill="#8a3a22" stroke="${INK}"/>`).join('') +
    hatch(16, 62, 40, 84, 6) +
    hatch(178, 230, 40, 84, 6),
  book: () =>
    p_('M120 34Q92 20 54 30V82Q92 72 120 86Q148 72 186 82V30Q148 20 120 34ZM120 34V86', 1.8, '#f6ecd0') +
    p_('M66 42Q90 36 110 44M66 52Q90 46 110 54M66 62Q90 56 110 64M130 44Q152 36 174 42M130 54Q152 46 174 52M130 64Q152 56 174 62', 0.9) +
    p_('M206 88V52H214V88Z', 1.2, '#f6ecd0') +
    p_('M210 50Q202 40 210 28Q218 40 210 50Z', 1.2, '#d3a24a') +
    p_('M198 88H222', 2.4),
  work: () =>
    sky_ +
    hills +
    p_('M96 84V40H144V84Z', 1.6, '#cdb784') +
    p_('M92 40L120 18L148 40Z', 1.6, '#8a3a22') +
    p_('M84 84V30M156 84V30M84 46H96M84 62H96M144 46H156M144 62H156M156 30L196 24M190 25V48', 1.6) +
    p_('M182 48h16v10h-16Z', 1.4, '#cdb784') +
    p_('M112 84V66H128V84Z', 1.2, INK),
  blast: () =>
    p_('M104 88Q112 66 110 52Q82 54 84 36Q88 14 120 16Q152 14 156 36Q158 54 130 52Q128 66 136 88Z', 1.8, '#d9b271') +
    p_('M96 38Q108 46 120 38T146 38M112 60Q120 64 128 60M106 76Q120 82 134 76', 1.1) +
    hatch(10, 92, 86, 100, 4) +
    hatch(148, 236, 86, 100, 4),
  town: () =>
    sky_ +
    hills +
    [
      [36, 26, 30],
      [84, 34, 38],
      [140, 28, 32],
      [186, 24, 26],
    ]
      .map(
        ([x, w, t]) =>
          p_(`M${x} 84V${84 - t * 0.6}H${x + w}V84Z`, 1.5, '#e6d6ab') +
          p_(`M${x - 4} ${84 - t * 0.6}L${x + w / 2} ${84 - t * 1.25}L${x + w + 4} ${84 - t * 0.6}Z`, 1.5, '#8a3a22') +
          p_(`M${x + w / 2 - 3} 84v-9h6v9Z`, 1, INK),
      )
      .join('') +
    p_('M104 38q-6 -8 2 -14t0 -14', 1),
};
// The same scenes as later ages know them: SCENE is right for ages 1 and 2, LATER[scene] = [from age, drawing], the last that fits counts
const gun = (x, y, d) => p_(`M${x - 5 * d} ${y - 6}L${x + 13 * d} ${y - 11}`, 2.2),
  puff = (x, y, s = 1) => p_(`M${x} ${y}q${-7 * s} ${-3 * s} ${-2 * s} ${-9 * s}q${2 * s} ${-9 * s} ${10 * s} ${-5 * s}q${9 * s} ${-3 * s} ${8 * s} ${6 * s}q${5 * s} ${7 * s} ${-5 * s} ${8 * s}Z`, 1.2, '#efe2be'),
  tank = (x, y, d) =>
    p_(`M${x - 24} ${y}q-7 -6 0 -11h48q7 5 0 11Z`, 1.7, '#8c8355') +
    [-17, -6, 6, 17].map((i) => `<circle cx="${x + i}" cy="${y - 5}" r="3.6" fill="${INK}"/>`).join('') +
    p_(`M${x - 13} ${y - 11}v-9h24v9Z`, 1.6, '#a59a66') +
    p_(`M${x + (d > 0 ? 11 : -13)} ${y - 16}h${26 * d}`, 3),
  plane = (x, y, d) => p_(`M${x - 17 * d} ${y}q17 -7 ${34 * d} 0q${-17 * d} 6 ${-34 * d} 0ZM${x - 17 * d} ${y}l${-4 * d} -8h${5 * d}l${6 * d} 6M${x - 4 * d} ${y}l${-9 * d} 11h${6 * d}l${12 * d} -11Z`, 1.3, '#cdb784'),
  robot = (x, y) =>
    p_(`M${x - 6} ${y}v-10h12v10M${x - 7} ${y - 10}v-15h14v15Z`, 1.6, '#cfc7ae') +
    p_(`M${x - 5} ${y - 25}v-9h10v9Z`, 1.6, '#cfc7ae') +
    p_(`M${x - 2} ${y - 30}h5`, 2.2),
  block = (x, y, w, t) => {
    let d = '';
    for (let v = y - t + 6; v < y - 6; v += 8) d += `M${x + 4} ${v}H${x + w - 4}`;
    return p_(`M${x} ${y}V${y - t}H${x + w}V${y}Z`, 1.5, '#d8c9a0') + p_(d, 1.6);
  },
  chimney = (x, y, w, t) => p_(`M${x} ${y}V${y - t * 0.5}L${x + w / 3} ${y - t * 0.7}V${y - t * 0.5}L${x + (2 * w) / 3} ${y - t * 0.7}V${y - t * 0.5}L${x + w} ${y - t * 0.7}V${y}Z`, 1.5, '#c9a777') + p_(`M${x + w + 3} ${y}V${y - t}h7V${y}Z`, 1.5, '#8a3a22') + puff(x + w + 6, y - t - 3),
  dome = (x, y, r) => p_(`M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}Z`, 1.6, '#dfe0cf') + p_(`M${x} ${y}V${y - r}M${x - r * 0.55} ${y}Q${x - r * 0.5} ${y - r * 0.7} ${x} ${y - r}Q${x + r * 0.5} ${y - r * 0.7} ${x + r * 0.55} ${y}`, 1);
const LATER = {
  war: [
    [3, () => sky_ + hills + [22, 38, 54, 70].map((x, i) => man(x, 84 + (i % 2) * 6) + gun(x, 84 + (i % 2) * 6, 1)).join('') + puff(92, 78) + [218, 202, 186, 170].map((x, i) => man(x, 84 + (i % 2) * 6) + gun(x, 84 + (i % 2) * 6, -1)).join('') + puff(142, 80)],
    [4, () => sky_ + hills + plane(120, 28, 1) + tank(48, 90, 1) + [84, 98].map((x) => man(x, 90) + gun(x, 90, 1)).join('') + puff(112, 80) + [212, 196, 180, 164].map((x, i) => man(x, 84 + (i % 2) * 6) + gun(x, 84 + (i % 2) * 6, -1)).join('')],
    [6, () => sky_ + hills + plane(120, 28, 1) + [30, 52, 74].map((x) => robot(x, 90)).join('') + p_('M84 66L160 72M62 62L150 78', 1.8) + tank(196, 90, -1)],
  ],
  castle: [
    [3, () => sky_ + hills + block(70, 80, 30, 34) + block(140, 80, 30, 34) + p_('M100 80V38H140V80Z', 1.6, '#d8c493') + p_('M96 38L120 22L144 38Z', 1.6, '#8a3a22') + p_('M113 80V62h14v18Z', 1.4, INK) + flag(120, 24, 20)],
    [5, () => sky_ + hills + block(60, 82, 28, 44) + block(94, 82, 34, 64) + block(134, 82, 26, 50) + block(166, 82, 24, 34) + flag(111, 18, 14)],
    [7, () => sky_ + hills + dome(80, 82, 30) + dome(134, 82, 42) + dome(186, 82, 24) + flag(134, 40, 26)],
  ],
  letter: [
    [5, () => p_('M58 20H182V80H58Z', 2, '#4a4234') + p_('M64 26H176V74H64Z', 1.4, '#f6ecd0') + p_('M74 38H150M74 48H166M74 58H132', 1.6) + p_('M108 80V90H132V80M92 92H148', 2) + hatch(12, 48, 34, 80, 6) + hatch(192, 236, 34, 80, 6)],
  ],
  book: [
    [3, () => p_('M96 34Q68 20 30 30V82Q68 72 96 86Q124 72 162 82V30Q124 20 96 34ZM96 34V86', 1.8, '#f6ecd0') + p_('M42 42Q66 36 86 44M42 52Q66 46 86 54M42 62Q66 56 86 64M106 44Q128 36 150 42M106 54Q128 46 150 52M106 64Q128 56 150 62', 0.9) + `<circle cx="204" cy="40" r="15" fill="#f0dca0" stroke="${INK}" stroke-width="1.6"/>` + p_('M198 54v8h12v-8M199 66h10M201 70h6M199 42l3 -5 4 5 3 -5M178 40h-8M230 40h8M186 20l-5 -5M222 20l5 -5', 1.5)],
    [5, () => p_('M64 18H176V74H64Z', 2, '#4a4234') + p_('M70 24H170V68H70Z', 1.4, '#f6ecd0') + p_('M80 60L98 42L112 52L134 32L158 40', 2) + p_('M110 74V84H130V74M88 86H152', 2) + hatch(14, 54, 34, 80, 6) + hatch(188, 232, 34, 80, 6)],
  ],
  work: [
    [4, () => sky_ + hills + block(92, 86, 42, 58) + p_('M160 86V14M154 86V14M154 14H92M160 14H186M154 24L118 14M104 14V24M98 24h12v8h-12Z', 1.8) + p_('M154 78L160 70L154 62L160 54L154 46L160 38L154 30L160 22', 1)],
  ],
  town: [
    [3, () => sky_ + hills + chimney(28, 84, 40, 50) + block(96, 84, 26, 30) + block(128, 84, 24, 38) + chimney(166, 84, 34, 44)],
    [5, () => sky_ + hills + [[30, 26, 40], [62, 30, 60], [98, 24, 34], [128, 34, 68], [168, 28, 46]].map(([x, w, t]) => block(x, 86, w, t)).join('')],
    [7, () => sky_ + hills + dome(56, 84, 28) + block(92, 84, 22, 56) + dome(150, 84, 34) + block(192, 84, 18, 44)],
  ],
};
Object.assign(SCENE, {
  // a stone with a wreath on a hill
  grave: () => sky_ + hills + p_('M104 82V46Q104 28 120 28Q136 28 136 46V82Z', 1.8, '#cdc4a4') + p_('M96 84H144', 2.6) + `<circle cx="120" cy="58" r="9" fill="none" stroke="#6b7a3a" stroke-width="4"/>` + p_('M114 40h12', 1.6) + man(74, 86) + man(166, 86) + man(182, 88, 0.9),
  // a chair too big for whoever sits in it
  throne: () => hatch(14, 70, 20, 90, 9) + hatch(172, 232, 20, 90, 9) + p_('M92 88V20L104 28L120 12L136 28L148 20V88Z', 2, '#8a3a22') + p_('M92 62H148V72H92Z', 1.8, '#d3a24a') + p_('M84 56V88M156 56V88M84 56H92M148 56H156', 2.6) + `<circle cx="120" cy="45" r="6" fill="${INK}"/>` + p_('M112 62L115 52H125L128 62Z', 1, INK) + p_('M113 41L112 33L117 37L120 31L123 37L128 33L127 41Z', 1.2, '#d3a24a'),
  // many men on the road behind one
  back: () => `<circle cx="120" cy="50" r="22" fill="#e9c069" stroke="${INK}" stroke-width="1.4"/>` + hills + p_('M100 104Q112 80 118 66M150 104Q132 80 124 66', 1.4) + man(121, 88, 1.6) + [[100, 80], [108, 77], [134, 77], [143, 80], [116, 73], [127, 73]].map(([x, y]) => man(x, y, 0.8)).join(''),
});
const DRAW = Object.fromEntries(
  Object.entries({
    war: 'war fight won lost beaten attack raid shoot robbed revolt prisoners warn betray',
    grave: 'mourn avenged',
    throne: 'throne',
    back: 'back',
    castle: 'siege taken flipped fell exile terms',
    letter: 'peace deal gift league spy lords ask',
    crown: 'eighth meet yield heir dead trophy power family wedding birth',
    book: 'invent learn age',
    work: 'wonder wonder_done build upgraded works deposit',
    blast: 'nuke',
  }).flatMap(([k, v]) => v.split(' ').map((e) => [e, k])),
);
const NEXT = { wars: 'war', kings: 'letter', learning: 'book', mine: 'town' };
// e: what the news is about, age 1..7, cat: its kind when nobody drew it
export const scene_of = (e, age = 1, cat = '') => {
  const k = SCENE[DRAW[e]] ? DRAW[e] : NEXT[cat] || 'town',
    L = (LATER[k] || []).filter(([from]) => age >= from);
  return { k, from: L.at(-1)?.[0] || 1, svg: (L.at(-1)?.[1] || SCENE[k])() };
};
export const woodcut = (e, age, cat) =>
  `<svg viewBox="-70 0 380 104" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${scene_of(e, age, cat).svg}</svg>`;
