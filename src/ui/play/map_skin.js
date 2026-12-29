// The maps in the clothes of the age: paper, ink, letters, the colour of the land, and the signs of the places. One drawing for all ages, washed in the colours of skin_age.js.
//   map_age(n)      before a map draws: true when the age has turned, then everything that was kept must be drawn again
//   M_              what the maps draw with now (a live binding)
//   M_.wash(g, x, y, w, h)   over the bare ground, before owners, roads and names
import { skin_of, shade, read } from './skin_age.js';
import { dress } from '../mapsigns.js';

// how much of its own colour the land keeps, and the light that lies on it. In ages 6 and 7 the map is a dark board and the land glows a little
const WASH = {
  2: { grey: 0.2, light: '#f2e6cf' },
  3: { grey: 0.5, light: '#e2dccb' },
  4: { grey: 0.55, light: '#dfd9ae' },
  5: { grey: 0.45, light: '#c9dcec' },
  6: { grey: 0.5, light: '#1f5059', paper: [22, 48, 56] },
  7: { grey: 0.6, light: '#343a66', paper: [30, 33, 58] },
};
const OLD = {
  ink: '#46301b',
  name: '#24150a',
  second: '#4f3115',
  mine: '#173f7a',
  bad: '#8f2016',
  halo: 'rgba(248,238,208,.93)',
  faint: 'rgba(66,32,10,.6)',
  faint2: 'rgba(255,246,214,.45)',
  paper: [236, 222, 187],
  sea: '#7ca3a8',
  dusk: [120, 98, 70],
  serif: 'Palatino,Georgia,serif',
  title: 'Luminari,Palatino,serif',
  signs: 1,
  road: '#fbf0cf',
  road2: 'rgba(84,50,20,.8)',
  dark: false,
  wash() {},
};
const rgba = (s, a) => `rgba(${read(s).rgb.map(Math.round).join(',')},${a})`;
function make(n) {
  const W = WASH[n];
  if (!W) return { ...OLD, n };
  const S = skin_of(n),
    v = (s, w) => shade(s, n, w),
    paper = W.paper || read(v('#ecdebb', 'ground')).rgb.map(Math.round);
  return {
    n,
    ink: v('#46301b', 'ink'),
    name: v('#24150a', 'ink'),
    second: v('#4f3115', 'ink'),
    mine: S.dark ? '#8fc4ff' : '#173f7a',
    bad: S.dark ? '#ff8a6c' : '#8f2016',
    halo: rgba(`#${paper.map((x) => x.toString(16).padStart(2, '0')).join('')}`, 0.93),
    faint: rgba(v('#42200a', 'ink'), 0.6),
    faint2: S.dark ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.45)',
    paper,
    sea: S.dark ? '#10282f' : '#7ca3a8',
    dusk: S.dark ? [6, 9, 18] : [120, 98, 70],
    serif: S.font,
    title: S.font,
    signs: S.dark ? 0.5 : 0.9,
    road: S.dark ? S.accent : '#fbf0cf',
    road2: S.dark ? 'rgba(6,10,20,.8)' : 'rgba(60,50,40,.8)',
    dark: S.dark,
    wash(g, x, y, w, h) {
      g.save();
      g.globalCompositeOperation = 'saturation';
      g.globalAlpha = W.grey;
      g.fillStyle = '#808080';
      g.fillRect(x, y, w, h);
      g.globalCompositeOperation = 'multiply';
      g.globalAlpha = 1;
      g.fillStyle = W.light;
      g.fillRect(x, y, w, h);
      g.restore();
    },
  };
}
export let M_ = { ...OLD, n: 1 };
export function map_age(n = 1) {
  if (n === M_.n) return false;
  M_ = make(n);
  dress(n, n > 1 ? M_.ink : '', `rgb(${M_.paper})`, M_.dark);
  return true;
}
export const age_now = (c) => (c.full ? c.age_of('you') : 1);
