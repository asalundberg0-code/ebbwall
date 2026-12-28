// The signs that both maps of the land share: castles, villages, banners, armies. Everything is drawn round a point in dots of the screen.
import { banner, icon } from './icons.js';
import { cloth } from './build.js';
import { ownerCol } from './city.js';
import { FACE } from './lords.js';
export const FREE='#a68a5a', INK='#3a2413', PAPER='#eedfb9';

// a drawn icon as a picture that a canvas can use; null until it is ready, and then `ready` is called
const made=new Map(); export let ready=()=>{}; export const onReady=f=>{ ready=f; };
export function image(key,svg,col=INK) { let m=made.get(key); if (!m) { m={ e:new Image(), ok:false }; made.set(key,m); m.e.onload=()=>{ m.ok=true; ready(); }; const s=svg().replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" color="'+col+'" ').replace(/var\(--shade[^)]*\)/g,'#6b4a26').replace(/var\(--hole[^)]*\)/g,PAPER); m.e.src='data:image/svg+xml,'+encodeURIComponent(s); } return m.ok?m.e:null; }
export const goodPic=k=>image('good-'+k,()=>icon(k,48),k==='food'?'#a8651f':INK);
export function flagPic(c,o) { if (o==='you') { const l=c.land.look; return image('you'+[l.banner,l.sign,l.c1,l.c2],()=>cloth(l,96)); } const f=FACE[o]; return f?image('lord-'+o,()=>banner('long',f[0],f[1],f[2],96)):null; }
export const colOf=(c,o)=>o?o==='robbers'?'#4a3a2c':ownerCol(c,o):FREE;

const poly=(g,...p)=>{ g.beginPath(); for (let i=0;i<p.length;i+=2) i?g.lineTo(p[i],p[i+1]):g.moveTo(p[i],p[i+1]); g.closePath(); g.fill(); g.stroke(); };
function tower(g,x,y,w,t,col) { g.fillStyle='#f3e6c6'; poly(g,x-w,y,x-w,y-t,x+w,y-t,x+w,y); g.fillStyle='rgba(90,60,30,.25)'; g.fillRect(x+w*.2,y-t,w*.8,t); g.fillStyle=col; poly(g,x-w-1.6,y-t,x,y-t-w*2.3,x+w+1.6,y-t); }
const SIGN={
  castle(g,col) { tower(g,0,3,4.6,14,col); g.fillStyle='#f3e6c6'; poly(g,-12,9,-12,-1,-9,-1,-9,1.4,-5.4,1.4,-5.4,-1,-2,-1,-2,1.4,2,1.4,2,-1,5.4,-1,5.4,1.4,9,1.4,9,-1,12,-1,12,9); g.fillStyle=INK; g.beginPath(); g.moveTo(-2.7,9); g.lineTo(-2.7,5.6); g.arc(0,5.6,2.7,Math.PI,0); g.lineTo(2.7,9); g.fill(); tower(g,-12.5,9,3.4,12,col); tower(g,12.5,9,3.4,12,col); },
  village(g,col) { for (const [x,y,w] of [[1,-1,4.4],[-6,5,4.8],[6.4,5.4,4.8]]) { g.fillStyle='#f3e6c6'; poly(g,x-w+1,y,x-w+1,y-4,x+w-1,y-4,x+w-1,y); g.fillStyle=col; poly(g,x-w-.6,y-3.6,x-w*.45,y-8.2,x+w*.45,y-8.2,x+w+.6,y-3.6); } },
  ruin(g,col) { g.fillStyle='#e3d5b4'; poly(g,-9,8,-9,-6,-6.5,-9,-4,-5,-3,1,0,-1,3,2,4,-3,7,-1,9,3,9,8); g.fillStyle=INK; g.beginPath(); g.moveTo(-2,8); g.lineTo(-2,5.6); g.arc(0,5.6,2,Math.PI,0); g.lineTo(2,8); g.fill(); g.fillStyle=col; g.fillRect(-9,8,18,1.8); }
};
SIGN.home=SIGN.castle;
export function sign(g,c,p,x,y,k,col) { g.save(); g.translate(x,y); g.scale(k,k); g.lineWidth=1.1; g.lineJoin='round'; g.strokeStyle=INK; if (p.kind==='site') { g.fillStyle='#f3e6c6'; g.beginPath(); g.arc(0,0,10.5,0,7); g.fill(); g.lineWidth=2.6; g.strokeStyle=col; g.stroke(); g.lineWidth=1; g.strokeStyle=INK; g.beginPath(); g.arc(0,0,12,0,7); g.stroke(); const i=goodPic(p.good); if (i) g.drawImage(i,-7.5,-7.5,15,15); } else { g.fillStyle='rgba(60,38,14,.22)'; g.beginPath(); g.ellipse(2,9.5,p.kind==='village'?13:18,3.4,0,0,7); g.fill(); (SIGN[p.kind]??SIGN.village)(g,col); } g.restore(); }
// the banner over a castle
export function flag(g,c,o,x,y,t) { const i=flagPic(c,o); if (!i) return; const w=t*.72; g.drawImage(i,x-w/2,y-t,w,t); }

// A company of soldiers: their number on a shield in the colour of their lord, and a point to where they go. Gives back its box.
export function token(g,x,y,{ words, col, to, chosen, k=1 }) {
  g.font=`700 ${Math.round(14*Math.max(1,k))}px Palatino,Georgia,serif`; const w=Math.max(24,g.measureText(words).width+13)*1, t=21*Math.max(1,k), r=6;
  if (to!=null) { const cx=Math.cos(to), cy=Math.sin(to), d=Math.min(w/2/Math.max(.01,Math.abs(cx)),t/2/Math.max(.01,Math.abs(cy)))+1; g.save(); g.translate(x+cx*d,y+cy*d); g.rotate(to); g.fillStyle=chosen?'#ffe08a':col; g.strokeStyle='#1d1007'; g.lineWidth=1.4; g.lineJoin='round'; g.beginPath(); g.moveTo(-3,-8); g.lineTo(11,0); g.lineTo(-3,8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  g.beginPath(); g.roundRect(x-w/2,y-t/2,w,t,r); if (chosen) { g.strokeStyle='#1d1007'; g.lineWidth=7; g.stroke(); g.strokeStyle='#ffd766'; g.lineWidth=5; g.stroke(); } g.fillStyle=col; g.fill(); g.strokeStyle='#1d1007'; g.lineWidth=1.5; g.stroke();
  g.textAlign='center'; g.textBaseline='middle'; g.lineJoin='round'; g.strokeStyle='rgba(20,10,4,.75)'; g.lineWidth=2.6; g.strokeText(words,x,y+1); g.fillStyle='#fff6dc'; g.fillText(words,x,y+1); g.textBaseline='alphabetic'; return [x-w/2-3,y-t/2-3,x+w/2+3,y+t/2+3]; }
export function cart(g,x,y,col,k=1) { g.save(); g.translate(x,y); g.scale(k,k); g.lineWidth=1; g.strokeStyle='#1d1007'; g.fillStyle=col; g.beginPath(); g.moveTo(-6,-4); g.lineTo(6,-4); g.lineTo(4.6,1.6); g.lineTo(-4.6,1.6); g.closePath(); g.fill(); g.stroke(); g.fillStyle='#f3e6c6'; for (const a of [-3,3]) { g.beginPath(); g.arc(a,3,2.3,0,7); g.fill(); g.stroke(); } g.restore(); }
export function swords(g,x,y,k=1) { g.save(); g.translate(x,y); g.scale(k,k); for (const [w,s] of [[5.6,'#2a0d06'],[2.6,'#ffe9b0']]) { g.strokeStyle=s; g.lineWidth=w; g.lineCap='round'; g.beginPath(); g.moveTo(-9,-9); g.lineTo(9,9); g.moveTo(9,-9); g.lineTo(-9,9); g.moveTo(-9,4.4); g.lineTo(-4.4,9); g.moveTo(9,4.4); g.lineTo(4.4,9); g.stroke(); } g.restore(); }
// where the owners' borders run: a thin wash inside, and a stronger band along the line. g stands on tiles; dot = one dot of the screen in tiles
export function realms(g,M,c,col,dot) { for (const [o,path] of M.owned(c)) { const k=col(o); if (!k) continue; g.save(); g.clip(path); g.globalAlpha=.17; g.fillStyle=k; g.fill(path); g.globalAlpha=.3; g.strokeStyle=k; g.lineWidth=13*dot; g.stroke(path); g.globalAlpha=.95; g.lineWidth=3.4*dot; g.stroke(path); g.restore(); } }
export function roads(g,M,dot,wide=1) { g.lineJoin=g.lineCap='round'; g.strokeStyle='rgba(84,50,20,.85)'; g.lineWidth=3.4*dot*wide; g.stroke(M.roads); g.strokeStyle='#f7ebc8'; g.lineWidth=1.7*dot*wide; g.stroke(M.roads); }
