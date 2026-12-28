// What a siege leaves in the air: stones that crumble off a wall that is hit, dust and a column of smoke over a breach, embers at night, and arrows with burning heads in the dark.
// class Ruin: new Ruin(fx) · clear() · event(e) · draw(battle, dt). All capped: never more than MAX columns, and a ceiling on puffs a second, so that a siege at night keeps its pace.
// litArrow(shot, live): does this arrow burn? Only for the eye: the rules know of no fire here.
import { U } from './gl.js';
const MAX=5, LAST=70, rnd=Math.random, rr=(a,b)=>a+(b-a)*rnd(), clamp=(x,a,b)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
export const litArrow=(s,live)=>s.kind==='arrow'&&U.uNight.value>.55&&live<12&&(Math.abs(Math.round(s.t0*20)*7+(s.i??0)*13)%4===0);
export class Ruin { constructor(fx) { this.fx=fx; this.clear(); }
  clear() { this.L=[]; this.t=0; this.fall=0; this.acc=0; }
  event(e) { const F=this.fx,p=e.p; if (!p) return; const x=p.x,z=p.z??p.y;
    if (e.e==='breach'||e.e==='collapse'||e.e==='gate_down') { if (this.L.some(o=>Math.hypot(o.x-x,o.z-z)<2.5)) return; const q=F.w?.pieces?.get?.(e.id??e.piece); if (this.L.length>=MAX) this.L.shift(); this.L.push({x,z,y:F.h(x,z),t:this.t,h:q?.h||2.6,w:(q?.w||3)*.4,a:q?.angle||0,wood:q?.mat==='wood'||q?.kind==='gate',n:0,m:0}); return; }
    if (e.e!=='wall_hit'||this.t<this.fall) return; const q=F.w?.pieces?.get?.(e.id??e.piece), big=e.by==='ram'||e.by==='stone'||(e.dmg??0)>25; if (!q||q.mat==='wood'||!big) return; this.fall=this.t+.25; const c=Math.cos(q.angle||0),s=Math.sin(q.angle||0),n=2+(rnd()*3|0),y=F.h(x,z); for (let i=0;i<n;i++) { const u=rr(-.9,.9),v=(rnd()<.8?1:-1)*((q.d||1)/2+.12),k=rr(.5,1.1); F.rock(x+c*u+s*v,y+(q.h||2.6)*rr(.55,1),z-s*u+c*v,rr(.16,.34),rr(.14,.26),rr(.16,.30),{c:F.stoneC,vx:s*Math.sign(v)*k,vy:rr(0,.7),vz:c*Math.sign(v)*k,rx:rnd()*3,wx:rr(-4,4),wz:rr(-4,4),wait:i*.09,stay:rr(5,10)}); } for (let i=0;i<4;i++) F.p(2,x+c*rr(-.7,.7)+s*.6,y+rr(.3,1)*(q.h||2.6),z-s*rr(-.7,.7)+c*.6,.2,rr(.7,1.2),rr(1.1,2),.62,.54,.43,.42,s*.3,rr(-.5,.1),c*.3,-.05,1.2); }
  draw(b,dt) { this.t+=dt; const n=U.uNight.value,F=this.fx; if (!this.L.length) return; this.L=this.L.filter(o=>this.t-o.t<LAST);
    for (const o of this.L) { const u=this.t-o.t, k=1-ss(LAST-25,LAST,u), put=(v)=>{ const c=Math.cos(o.a),s=Math.sin(o.a); return [o.x+c*v,o.z-s*v]; };
      // stones that still come loose at the torn ends
      if (u>1.2&&u<14&&!o.wood) { o.m+=dt*1.3*(1-u/14); if (o.m>1) { o.m--; const e=rnd()<.5?-1:1,[x,z]=put(e*(o.w*1.25)); F.rock(x+rr(-.3,.3),o.y+o.h*rr(.5,.95),z+rr(-.3,.3),rr(.14,.30),rr(.12,.24),rr(.14,.28),{c:F.stoneC,vx:rr(-.6,.6),vy:.1,vz:rr(-.6,.6),rx:rnd()*3,wx:rr(-3,3),wz:rr(-3,3),stay:rr(5,9)}); F.p(2,x,o.y+.3,z,.2,.9,1.6,.62,.54,.43,.38,0,.3,0,0,1); } }
      // pale dust at first, then a dark column that leans with the wind
      if (u>.8) { const young=u<9; o.n+=dt*(young?6:4.6)*k; while (o.n>1) { o.n--; const [x,z]=put(rr(-1,1)*o.w); if (young&&rnd()<.65) F.p(2,x,o.y+.3,z,.5,rr(1.6,2.8),rr(3,5),.60,.52,.41,.34*k,rr(.1,.6),rr(.2,.7),rr(-.3,.1),.02,.6); else F.p(2,x,o.y+.4,z,.6,rr(2.6,4.2),rr(5,8),.10+.05*n,.085+.03*n,.078+.02*n,.62*k,rr(.35,.8),rr(1.1,1.8),rr(-.35,0),.05,.12); } }
      if (n>.4&&u>.8) { o.e=(o.e||0)+dt*13*k*n; while (o.e>1) { o.e--; const [x,z]=put(rr(-1,1)*o.w); F.p(7,x,o.y+rr(.1,.6),z,rr(.035,.06),.015,rr(1.8,3.6),4.6,1.5,.28,1,rr(.1,.9),rr(.9,2.2),rr(-.6,.3),.25,.25); } }
      if (n>.4&&u<45) { const g=(.55+.12*Math.sin(this.t*5+o.x))*k*n; F.puffs.put(o.x,o.y+.35,o.z,1.9,0,0,0,0,1.1,.38,.08,.5*g); }
      if (u>1&&u<38) for (let i=0;i<4;i++) { const [x,z]=put((i-1.5)*.5*o.w), f=ss(1,3,u)*(1-ss(28,38,u))*(.30+.10*Math.sin(this.t*9+i*2.3)); F.puffs.put(x,o.y+.32,z+.2*Math.sin(i*5),f,1,(i*.27+o.x)%1,0,0,1,1,1,1); } } }
}
