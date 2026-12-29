// The small pictures of the siege card, one for each way of sim/siege.js: way_pic(id, n) -> svg text. All in a frame of 60 x 44, drawn from the same few parts.
const INK = '#3a2210',
  day = '#c9d8cf',
  dusk = '#e6b981',
  dark = '#34465e',
  grass = '#8c9a55',
  stone = '#b3a48c',
  shade = '#8f7f68',
  wood = '#7a4a20',
  red = '#a8321c',
  fire = '#f0913a',
  sea = '#5f93a0';
const r = (x, y, w, h, c, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${o}/>`,
  p = (d, c, o = '') => `<path d="${d}" fill="${c}" ${o}/>`,
  l = (d, c = INK, w = 1.4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
  o = (x, y, q, c, e = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${c}" ${e}/>`,
  edge = `stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"`;
const land = (sky, y = 32, c = grass) => r(0, 0, 60, 44, sky) + r(0, y, 60, 44 - y, c),
  moon = o(50, 8, 4, '#f3ecd0') + o(52, 7, 3.6, dark),
  // a wall with teeth from x, its top at y, down to b
  wall = (x, y, w, b, c = stone) => {
    let d = `M${x} ${b}V${y}`;
    for (let i = 0; i < w; i += 6) d += `h3v2.5h${Math.min(3, w - i - 3)}v-2.5`;
    return p(`${d}V${b}z`, c, edge);
  },
  tower = (x, y, b, w = 11) => wall(x, y, w, b, stone) + r(x + w / 2 - 1, y + 6, 2, 5, INK),
  gate = (x, b, open) => p(`M${x} ${b}v-8a4.5 4.5 0 0 1 9 0v8z`, open ? '#f6d58c' : wood, edge),
  man = (x, y, c = red) => o(x, y - 5.6, 1.7, '#e3b98f', `stroke="${INK}" stroke-width=".6"`) + p(`M${x - 2} ${y}l.6-4h2.8l.6 4z`, c, `stroke="${INK}" stroke-width=".7"`),
  spear = (x, y, c) => l(`M${x + 2.6} ${y}V${y - 10}`, INK, 0.9) + man(x, y, c),
  flame = (x, y, k = 1) => p(`M${x} ${y}c${-4 * k} ${-3 * k} ${-1 * k} ${-6 * k} 0 ${-9 * k}c${1 * k} ${3 * k} ${5 * k} ${5 * k} 0 ${9 * k}z`, fire, `stroke="${red}" stroke-width=".8"`),
  smoke = (x, y) => o(x, y, 4, '#6b625a', 'opacity=".75"') + o(x + 5, y - 4, 5, '#7d746b', 'opacity=".7"') + o(x + 11, y - 8, 5.5, '#938a80', 'opacity=".55"'),
  ship = (x, y) => p(`M${x} ${y}h17l-3 5h-11z`, wood, edge) + l(`M${x + 8} ${y}V${y - 14}`) + p(`M${x + 9} ${y - 13}q7 5 0 10z`, '#f1e4c4', edge),
  plane = (x, y) => p(`M${x} ${y}h11l4-3v6l-15 .5q-4-1.5 0-3.5zM${x + 3} ${y + 1}l5 6h3l-2-6z`, '#6d7a8c', edge),
  waves = (y) => l(`M2 ${y}q4-3 8 0t8 0t8 0t8 0t8 0t8 0t8 0`, '#d7e8e6', 1);

const PICS = {
  ring: () => land(day) + tower(24, 12, 30, 12) + `<ellipse cx="30" cy="31" rx="25" ry="8.5" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="2.5 2.5"/>` + [[6, 34], [15, 40], [30, 43], [45, 40], [54, 34]].map(([x, y]) => spear(x, y)).join(''),
  guns: () =>
    land(day) + wall(38, 12, 24, 33) + p('M43 33l3-9 5 3 2-6 4 5v7z', day) + p('M42 34l4-3 5 1 5 2z', shade, edge) + o(9, 34, 4.5, wood, edge) + o(20, 34, 4.5, wood, edge) + r(5, 27, 19, 4, wood, edge) + l('M10 29L25 13', wood, 2.6) + l('M10 29L25 13', INK, 0.6) + o(35, 13, 2.4, INK) + l('M27 12q4-2 6 0', INK, 0.8),
  mine: () =>
    land(day, 20) + r(0, 22, 60, 22, '#7b5a36') + wall(36, 4, 24, 22) + p('M0 28h34q6 0 6 6v5H0z', '#2c1a0c', edge) + l('M8 28v11M18 28v11M28 28v11', wood, 1.8) + man(33, 38, '#6d7a8c') + l('M35 33l5-4', INK, 1.3) + o(24, 33, 1.6, fire) + p('M40 22l-1-4 4 2z', INK),
  talk: () => land(day) + wall(34, 10, 28, 33) + gate(42, 33) + man(20, 36, '#5a4a86') + l('M24 36V16', INK, 1.1) + p('M24 16h11l-3 3.5 3 3.5H24z', '#fbf3df', edge) + man(12, 37, red),
  storm: () =>
    land(dusk) + wall(26, 12, 36, 34) + l('M12 38L30 13M17 39L35 14', wood, 1.6) + l('M15 34l4 2M19 29l4 2M23 23l4 2M27 18l4 2', wood, 1.3) + man(20, 32) + man(28, 20) + spear(6, 40) + spear(46, 41) + l('M52 12V1', INK, 1.1) + p('M52 1h-9l2 3-2 3h9z', red, edge),
  back: () => land(dark, 40, '#4c5a45') + moon + p('M8 44L26 14h34v30z', '#6d665c', edge) + wall(32, 5, 28, 14) + l('M29 14L17 40', '#e2c48e', 1.2) + man(21, 32) + man(25, 24) + man(16, 41),
  goats: () => land(day, 40) + p('M0 44V30l16-4v-7l15-3V8l29-5v41z', '#a8946c', edge) + l('M4 36q12-2 16-7t14-6q8-3 14-12', '#f1dfae', 2) + man(12, 34) + man(24, 28) + man(38, 21) + p('M44 14h6l1 4M45 14l-1 4M50 14l3-3', 'none', `stroke="${INK}" stroke-width="1.3"`),
  ford: () => land(dark, 26, '#3b6070') + moon + wall(34, 8, 28, 27) + gate(42, 27, 1) + waves(33) + waves(40) + [10, 19, 28].map((x) => o(x, 32, 2.1, '#e3b98f', `stroke="${INK}" stroke-width=".7"`)).join(''),
  fleet: () => land(day, 24, sea) + wall(42, 8, 20, 26) + ship(2, 27) + ship(20, 33) + waves(41) + l('M2 25q20 8 40-2', INK, 0.9),
  beach: () => land(day, 22, sea) + p('M0 44V33q22-3 32-8t28-1v20z', '#dcc48a', edge) + wall(38, 7, 24, 25) + spear(8, 40) + spear(18, 38) + spear(28, 35) + waves(28),
  climb: () => land(dark, 41, '#3b6070') + moon + p('M24 44l3-18-2-13h35v31z', '#77706a', edge) + wall(30, 4, 30, 13) + l('M27 13L22 44', '#e2c48e', 1.1) + man(23, 24) + man(22, 34) + l('M34 20l6 3M38 30l8-2', INK, 0.7),
  rafts: () => land(day, 22, '#6f8f7b') + wall(40, 8, 22, 24) + p('M5 34h24l3 4H8z', wood, edge) + man(13, 34) + man(20, 34) + l('M27 38V20', INK, 1) + l('M36 40v-9M39 42v-11M50 41v-10M54 43V31M3 28v-7', '#4d5a2a', 1.6),
  ice: () => land('#cfdbe4', 24, '#e8f2f6') + wall(38, 9, 24, 26) + l('M4 36l8-3 5 4 9-5M30 42l6-4 9 2', '#9fc0cf', 1) + spear(10, 34) + spear(20, 38) + spear(30, 33) + [[8, 6], [20, 12], [31, 5], [26, 18], [52, 4]].map(([x, y]) => o(x, y, 1.1, '#fff')).join(''),
  smoke: () => land(day, 28, '#6f8f7b') + wall(40, 11, 22, 30) + l('M8 40V26M14 41V25M20 40V27M26 41V26', '#4d5a2a', 1.8) + flame(11, 31, 1.2) + flame(22, 31, 1.3) + smoke(18, 18) + smoke(30, 16),
  half: () => land(day, 28, sea) + tower(2, 12, 32, 13) + tower(45, 12, 32, 13) + p('M13 26h34v4h-5a5 5 0 0 0-10 0h-5a5 5 0 0 0-10 0h-4z', stone, edge) + spear(21, 26) + spear(29, 26) + l('M8 12V2', INK, 1.1) + p('M8 2h9l-2 3 2 3H8z', red, edge),
  // the later ages (sim/late_ways.js)
  trench: () => land(day, 20) + wall(40, 6, 22, 21) + p('M0 27l10 5 9-5 10 5 11-7v6l-11 7-10-5-9 5-10-5z', '#4d3216', edge) + man(8, 35, '#6d7a8c') + man(20, 32, '#6d7a8c') + man(31, 34, '#6d7a8c') + flame(43, 25, 1.1),
  cut: () => land(day, 18) + tower(45, 4, 19) + l('M8 44L26 20M20 44L31 20', INK, 1.6) + l('M10 41h12M13 36h11M20 26h8M23 22h7', wood, 1.8) + p('M14 34l5-6 3 3 5-4 1 5-6 1-3 4z', '#4a3a28', edge) + flame(21, 33, 1.3) + man(42, 38) + man(51, 41),
  bombs: () => land(day) + wall(30, 20, 30, 34) + plane(8, 9) + plane(28, 5) + [[17, 17], [34, 13], [22, 23]].map(([x, y]) => p(`M${x} ${y}q3 2.5 0 6q-3-3.5 0-6z`, INK)).join('') + flame(39, 23, 1.5) + smoke(42, 14),
  drop: () => land(dusk) + wall(0, 26, 60, 38) + plane(4, 7) + [[15, 14], [31, 9], [46, 15]].map(([x, y]) => p(`M${x - 6} ${y + 5}a6 6 0 0 1 12 0z`, '#f1e4c4', edge) + l(`M${x - 6} ${y + 5}l6 6 6-6`, INK, 0.7) + man(x, y + 16)).join(''),
  drones: () => land(dusk) + tower(40, 15, 35, 14) + l('M41 19l-9-3', INK, 2.4) + [[8, 8], [22, 6], [15, 17], [29, 25], [6, 27]].map(([x, y]) => l(`M${x - 4} ${y - 2}h3M${x + 1} ${y - 2}h3M${x - 2.5} ${y - 2}v2h5v-2`, INK, 1) + o(x, y + 1, 1.6, red)).join('') + flame(37, 19, 1),
  lance: () => land(dark, 34, '#4c5a45') + wall(6, 20, 48, 36) + p('M28 6h4l3 30h-10z', '#fbe9a8', 'opacity=".9"') + r(26, 2, 8, 4, stone, edge) + r(15, 2.5, 9, 3, '#5f7fa0', edge) + r(36, 2.5, 9, 3, '#5f7fa0', edge) + flame(26, 35, 1.2) + flame(34, 35, 1.2),
  // those inside
  hold: () => land(day) + wall(6, 16, 48, 36) + gate(26, 36) + spear(13, 16, '#3f6d8c') + spear(29, 16, '#3f6d8c') + spear(45, 16, '#3f6d8c'),
  ration: () => r(0, 0, 60, 44, '#7a5c3a') + r(0, 31, 60, 13, '#a77b45', edge) + `<ellipse cx="19" cy="31" rx="13" ry="4.5" fill="#e9dcc0" ${edge}/>` + p('M10 30q0-9 9-9v9z', '#d79a4e', edge) + p('M22 30v-6l6 2v4z', 'none', `stroke="#e9dcc0" stroke-width="1" stroke-dasharray="2 2"`) + p('M39 16h13v17q-6.500 3-13 0z', '#8c97a0', edge) + p('M39 26h13v7q-6.500 3-13 0z', sea),
  sally: () => land(dusk) + wall(30, 8, 32, 33) + gate(38, 33, 1) + spear(33, 37, '#3f6d8c') + spear(25, 39, '#3f6d8c') + spear(17, 37, '#3f6d8c') + p('M4 40l6-9 6 9z', '#e9dcc0', edge) + l('M22 22h-10m4-4l-4 4 4 4', red, 1.8),
  brace: () => land(day, 16) + wall(0, 3, 20, 30) + wall(40, 3, 20, 30) + p('M16 34l5-9h20l5 9z', '#7b5a36', edge) + l('M24 25l3 8M31 25l1 8M37 25l-2 8', INK, 1.4) + man(26, 41, red) + man(38, 41, red),
  dig: () => land(day, 16) + r(0, 18, 60, 26, '#7b5a36') + wall(0, 3, 24, 18) + p('M0 27h27v11H0z', '#2c1a0c', edge) + p('M33 27h27v11H33z', '#2c1a0c', edge) + man(22, 37, '#3f6d8c') + l('M24 32l5-3', INK, 1.4) + man(39, 37, red) + o(8, 31, 1.7, fire) + l('M29 30l2 2-2 2 2 2', '#f1dfae', 1),
  friends: () => land(day, 28) + p('M0 30L14 18l12 9 14-13 20 14v16H0z', '#a4ab6c', edge) + [8, 17, 26, 35].map((x, i) => spear(x, 41 - i * 1.5, '#3f6d8c')).join('') + l('M44 34V14', INK, 1.1) + p('M44 14h11l-3 3.5 3 3.500H44z', '#3f6d8c', edge),
  burn: () => land(dusk, 34) + wall(40, 10, 22, 36) + p('M5 38V27l7-6 7 6v11z', '#c9a26a', edge) + p('M20 40V30l7-6 7 6v10z', '#b88d55', edge) + flame(12, 25, 1.3) + flame(27, 28, 1.4) + smoke(15, 11),
};
export const way_pic = (id, w = 60) =>
  `<svg viewBox="0 0 60 44" width="${w}" height="${Math.round((w * 44) / 60)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(PICS[id] || PICS.hold)()}</svg>`;
