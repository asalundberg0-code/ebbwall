// What an invention changes in the picture: one thing more beside the buildings it touches, once you know it. A row of WHERE = [invention, where, shape, x and z as parts of the ground (-1..1), turn, size].
// The next age adds rows. Shapes are drawn once for the whole land (instanced), so a hundred of them cost next to nothing.
import * as THREE from 'three'; import { G, auto, slot } from './kit.js'; import { part, bx, cy, rod, put, C, orb } from './models.js'; import { year } from './food.js'; import { has } from '../sim/research.js';
const PI=Math.PI, H=PI/2, box=(w,h,d)=>new THREE.BoxGeometry(w,h,d), cyl=(a,c,h,n=8)=>new THREE.CylinderGeometry(a,c,h,n,1), own=g=>slot(g,0), WD='#7a5636|1', LS='#d9d0bb|4', GOLD='#e8b63c|9', HAY='#cfa552|2', PAPER='#f6efdc|0', ST='#c9d2d6|9', RED='#a8321c|6', BLUE='#2f5fa8|6';
const au=l=>[...auto(l.filter(g=>!g.attributes.sl)),...l.filter(g=>g.attributes.sl)], post=(x,z,h,r=.05)=>rod([x,-.05,z],[x,h,z],r,C.beam);
const wheel=(a,x,y,z,r)=>{ a.push(part(new THREE.TorusGeometry(r,.035,5,14),C.beam,[x,y,z],[0,H,0])); for (let i=0;i<3;i++) a.push(part(box(.03,r*1.9,.03),WD,[x,y,z],[i*PI/3,0,0])); };
Object.assign(G,{
  // guilds: a painted shield on an iron arm
  a_sign:()=>{ const a=[post(0,0,1.75),rod([0,1.68,0],[.62,1.68,0],.035,C.iron)]; a.push(own(part(box(.42,.36,.05),GOLD,[.38,1.42,0])),own(part(box(.34,.28,.07),RED,[.38,1.43,0])),own(part(cyl(.21,.02,.24,4),GOLD,[.38,1.13,0],[0,0,0],[1,1,.12])),own(orb(.075,GOLD,.38,1.44,.05,[1,1,.5],7,5))); return au(a); },
  // the loom: long dyed cloths hang out to dry
  a_cloth:()=>{ const a=[post(-.95,0,1.55),post(.95,0,1.55),rod([-1,1.5,0],[1,1.5,0],.03,C.beam)]; [['#b03a2e|6',-.66,1.18],['#d9a63c|6',-.22,1.02],['#2f5fa8|6',.22,1.22],['#4d7a45|6',.66,1.08]].forEach(([c,x,h],i)=>a.push(own(part(box(.38,h,.03),c,[x,1.5-h/2,.02*(i%2)],[.03*(i%2?1:-1),0,0])))); return au(a); },
  // water bellows: a tall stack over the forge
  a_stack:()=>{ const a=[bx(.72,2.0,.72,'#8f7f6c|4',0,-.05,0),bx(.52,2.3,.52,'#a5745a|4',0,1.9,0),bx(.64,.12,.64,LS,0,4.1,0),bx(.84,.12,.84,LS,0,1.9,0)]; a.push(own(part(box(.34,.36,.06),'#ff9a3c|11',[0,.42,.36]))); return au(a); },
  // mill gears: a saw in a frame, and boards
  a_saw:()=>{ const a=[]; for (const x of [-.4,.4]) a.push(bx(.10,1.5,.10,C.beam,x,-.05,0)); a.push(bx(1.0,.10,.14,C.beam,0,1.42,0),own(part(box(.10,1.2,.02),ST,[0,.8,0])),part(cyl(.13,.13,1.7,8),WD,[0,.42,.1],[H,0,0])); for (let i=0;i<4;i++) a.push(own(part(box(.30,.05,1.5),i%2?'#c79a63|1':'#b98a55|1',[.85,.08+i*.07,0],[0,.04*(i%2),0]))); a.push(part(new THREE.TorusGeometry(.42,.06,5,16),C.wood,[-.62,.9,0],[0,H,0])); for (let i=0;i<4;i++) a.push(part(box(.04,.8,.05),WD,[-.62,.9,0],[i*PI/4,0,0])); return au(a); },
  // hay for the winter
  a_hay:()=>{ const a=[]; for (const [x,z,s] of [[0,0,1],[1.05,.35,.8]]) { a.push(own(part(cyl(.42*s,.60*s,1.0*s,11),HAY,[x,.5*s,z])),own(part(new THREE.ConeGeometry(.52*s,.75*s,11),'#b98f42|2',[x,1.34*s,z])),rod([x,1.5*s,z],[x,1.95*s,z],.03,C.bark)); } return au(a); },
  // the tower clock
  a_clock:()=>{ const a=[bx(.80,3.3,.80,LS,0,-.05,0),bx(.94,.12,.94,'#b8ae98|4',0,2.05,0),bx(.94,.12,.94,'#b8ae98|4',0,3.2,0),part(new THREE.ConeGeometry(.72,1.15,4),'#4f6478|5',[0,3.88,0],[0,PI/4,0]),own(orb(.07,GOLD,0,4.48,0,1,7,5))]; for (let i=0;i<4;i++) { const l=[own(part(cyl(.33,.33,.05,18),GOLD,[0,0,0],[H,0,0])),own(part(cyl(.27,.27,.07,18),PAPER,[0,0,0],[H,0,0])),own(part(box(.035,.21,.02),C.iron,[0,.08,.045])),own(part(box(.14,.035,.02),C.iron,[.05,0,.045]))]; put(a,l,Math.sin(i*H)*.41,2.65,Math.cos(i*H)*.41,i*H); } return au(a); },
  // the hospital: beds under a white roof, the white cross of the brothers
  a_ward:()=>{ const a=[]; for (const x of [-.75,.75]) for (const z of [-.5,.5]) a.push(post(x,z,1.15,.04)); a.push(own(part(box(1.75,.04,.72),'#f3ecda|6',[0,1.30,-.30],[-.42,0,0])),own(part(box(1.75,.04,.72),'#f3ecda|6',[0,1.30,.30],[.42,0,0]))); for (const x of [-.42,.42]) a.push(bx(.42,.22,.85,WD,x,0,0),own(bx(.38,.10,.78,'#f7f1e2|6',x,.22,0)),own(bx(.40,.11,.45,x<0?BLUE:RED,x,.23,.14))); a.push(own(part(box(.5,.5,.03),RED,[0,1.02,.66])),own(part(box(.10,.38,.05),PAPER,[0,1.02,.665])),own(part(box(.38,.10,.05),PAPER,[0,1.02,.665]))); return au(a); },
  // printing: sheets on a board for everybody who can read, and for those who say they can
  a_board:()=>{ const a=[post(-.55,0,1.45),post(.55,0,1.45),bx(1.25,.85,.05,WD,0,.55,0),part(box(1.45,.05,.34),'#a5583c|5',[0,1.50,0],[.12,0,0])]; [[-.40,1.10,.3,.38],[-.05,1.14,.28,.32],[.35,1.06,.34,.44],[-.36,.72,.26,.26],[.0,.74,.3,.34]].forEach(([x,y,w,h],i)=>a.push(own(part(box(w,h,.02),i%2?'#efe0b8|0':PAPER,[x,y,.04],[0,0,.05*(i%3-1)])),own(part(box(w*.6,.03,.01),C.iron,[x,y+h*.25,.055])))); return au(a); },
  // three fields: beans climb their poles
  a_beans:()=>{ const a=[]; for (let i=0;i<3;i++) { const x=(i-1)*.62; for (let j=0;j<3;j++) { const t=j*2.1+i; a.push(rod([x+Math.sin(t)*.22,0,Math.cos(t)*.22],[x,1.15,0],.02,C.bark)); } a.push(own(part(new THREE.ConeGeometry(.25,.95,7),'#5f8a3c|7',[x,.50,0])),own(orb(.05,'#e9e2f0|7',x+.14,.6,.12,1,5,4)),own(orb(.05,'#c96a5a|7',x-.12,.42,.14,1,5,4))); } return au(a); },
  // the wheelbarrow
  a_barrow:()=>{ const a=[]; a.push(part(box(.52,.26,.66),WD,[0,.42,0],[.08,0,0]),rod([-.22,.34,.2],[-.24,.52,1.0],.03,C.beam),rod([.22,.34,.2],[.24,.52,1.0],.03,C.beam),post(-.2,.34,.34,.03),post(.2,.34,.34,.03)); wheel(a,0,.22,-.52,.22); for (const [x,y,z] of [[-.10,.60,-.08],[.12,.60,.08],[0,.72,0]]) a.push(own(part(box(.24,.18,.26),LS,[x,y,z],[0,x*4,0]))); return au(a); },
  // stirrup and lance: the turning dummy that hits back
  a_quint:()=>{ const a=[post(0,0,1.75,.07),part(box(1.5,.09,.09),C.beam,[0,1.72,0]),rod([.68,1.7,0],[.68,1.25,0],.02,C.rope),orb(.16,'#cdb98c|6',.68,1.14,0,1,7,5),own(part(box(.44,.52,.05),BLUE,[-.62,1.45,0])),own(part(box(.09,.52,.07),GOLD,[-.62,1.45,0]))]; return au(a); },
  // plate armour on its stand
  a_plate:()=>{ const a=[post(0,0,.9,.04),bx(.5,.05,.3,WD,0,0,0)]; a.push(own(part(cyl(.20,.15,.42,9),ST,[0,.78,0],[0,0,0],[1,1,.75])),own(part(cyl(.15,.23,.20,9),'#aeb8bc|9',[0,.50,0],[0,0,0],[1,1,.8])),own(orb(.13,ST,0,1.13,0,[1,1.15,1],9,7)),own(orb(.10,ST,-.24,.93,0,[1.1,.9,1],7,5)),own(orb(.10,ST,.24,.93,0,[1.1,.9,1],7,5)),own(part(box(.17,.025,.03),C.iron,[0,1.14,.115])),own(part(new THREE.ConeGeometry(.045,.26,6),RED,[0,1.36,-.04],[-.4,0,0]))); return au(a); },
});
const SHOPS=['bakery','butcher','brewery','smithy','tavern'];
export const WHERE=[
  ['guilds',SHOPS,'a_sign',-1.02,1.0,0,1],['guilds',['market'],'a_sign',1.0,1.05,0,1.15],['loom',['market'],'a_cloth',0,-1.12,0,1.1],['clock',['market'],'a_clock',-1.0,-1.0,0,1.15],['printing',['market','scriptorium'],'a_board',.95,1.18,0,1],
  ['bellows',['smithy'],'a_stack',-1.02,-.85,0,1],['plate',['smithy'],'a_plate',.95,1.12,.3,1.1],['saw',['mill','woodcutter'],'a_saw',1.12,.15,.2,1],['barrow',['quarry','mine','yard'],'a_barrow',.95,1.0,.7,1],
  ['fodder',['pasture'],'a_hay',-.72,-.72,.3,1.15],['three',['farm'],'a_beans',.60,-.76,0,1.05],['hospital',['chapel'],'a_ward',1.25,.55,0,1],['longbow',['barracks'],'p_butt',-1.05,1.15,PI,1.1],['stirrup',['stable'],'a_quint',.55,1.35,.3,1],
];
const BY=new Map(); for (const r of WHERE) for (const k of r[1]) (BY.get(k)||BY.set(k,[]).get(k)).push(r);
const yours=q=>{ const c=year.c; return !!c&&!!q.id&&c.places?.get(q.place)?.owner==='you'; };
// the inventions that show on this building now, as letters: another word means that it must be drawn anew
export function arts_of(q) { if (q.kind!=='house'||q.dead) return ''; const L=BY.get(q.sub); if (!L||!yours(q)) return ''; let s=''; for (let i=0;i<L.length;i++) if (has(year.c,L[i][0])) s+=i; return s; }
export function arts(q,at,h) { const L=BY.get(q.sub); if (!L||!yours(q)) return; for (const [id,,k,x,z,r,s] of L) if (has(year.c,id)) { at(k,x*q.w/2,0,z*q.d/2,r,s,s,s,{ top:5 }); if (k==='a_stack') { h.smoke.push([x*q.w/2,4.3,z*q.d/2,.8]); h.lamp(x*q.w/2,.6,z*q.d/2+.6,1.2); } else if (k==='a_clock') h.lamp(x*q.w/2,3.0,z*q.d/2+.7,.9); } }
