// Surface painters from Ebbwall 3 (our own code)
const hsh=(x,y)=>{ let h=(Math.imul(x,374761393)+Math.imul(y,668265263))|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
const vn=(x,y,px,py,s=0)=>{ let a=x|0,b=y|0; if (a>x) a--; if (b>y) b--; let u=x-a,v=y-b; u=u*u*(3-2*u); v=v*v*(3-2*v); let A=a%px,B=b%py; if (A<0) A+=px; if (B<0) B+=py; const A1=(A+1===px?0:A+1)+s*57,B1=B+1===py?0:B+1; A+=s*57; const p=hsh(A,B),q=hsh(A1,B),r=hsh(A,B1),t=hsh(A1,B1); return p+(q-p)*u+(r-p)*v+(p-q-r+t)*u*v; };
const ss=(a,b,x)=>{ const t=x<=a?0:x>=b?1:(x-a)/(b-a); return t*t*(3-2*t); };
const O=[0,0,0]; // height 0..1, brightness (1 = the colour as given), warm(+) or cold(-)
const out=(h,a,t)=>{ O[0]=h; O[1]=a; O[2]=t; };
const DRAW=[
  // 1 planks, grain along y
  (x,y)=>{ const p=x*16,i=Math.floor(p),f=p-i,k=hsh(i,3),j=(y+k)%1,e=Math.min(f,1-f),end=Math.min(j,1-j)*16,gr=vn(p*4+k*9,y*7,64,7,1),fine=vn(p*9,y*22,144,22,2); const kn=vn(p*1.0,y*9,16,9,4),knot=ss(.8,.93,kn); const gap=ss(.0,.13,e)*ss(.0,.09,end); out(gap*(.72+.2*gr+.08*fine)-knot*.12,(.42+.58*gap)*(.8+.3*k+.3*(gr-.5)+.16*(fine-.5)-knot*.32),(hsh(i,8)-.5)*.8); },
  // 2 straw in layers, y runs up the slope
  (x,y)=>{ const rw=Math.floor(y*8+.25),rag=vn(x*52+rw*17,rw,52,64,3)*.3+vn(x*11+rw*5,rw,11,64,5)*.2,p=y*8+rag,i=((Math.floor(p)%8)+8)%8,f=p-Math.floor(p),st=vn(x*110+i*7,y*9,110,9,1),st2=vn(x*46+i*3,y*5,46,5,2); const edge=ss(0,.1,f),und=ss(.62,1,f); out((1-f)*.62*edge+st*.38,(1.16-.62*und)*(.58+.42*edge)*(.74+.34*st+.2*st2)*(.9+.2*vn(x*5,y*5,5,5,8)),(st2-.5)*.7+(vn(x*4,y*4,4,4,9)-.5)*.5); },
  // 3 lime plaster, trowelled and stained
  (x,y)=>{ const a=vn(x*5,y*5,5,5,1),b=vn(x*13+a*2,y*17,13,17,2),c=vn(x*40,y*48,40,48,3),run=vn(x*26,y*3,26,3,4); const patch=ss(.62,.7,vn(x*4,y*4,4,4,7)*.7+b*.3),cr=Math.abs(vn(x*7,y*7,7,7,11)-.5),crack=1-ss(.0,.018,cr); out(.5+.28*b+.18*c-crack*.4-patch*.12,(.86+.2*a+.12*(b-.5)+.08*(c-.5)-.12*ss(.6,.9,run))*(1-crack*.18)*(1-patch*.09),(a-.45)*.55+patch*.35); },
  // 4 cut stone in courses of .2
  (x,y)=>{ const r=Math.floor(y*10),fy=y*10-r,q=x*5+hsh(r,1); let i=Math.floor(q); const at=n=>n+(hsh(((n%5)+5)%5,r+20)-.5)*.56; if (q<at(i)) i--; else if (q>=at(i+1)) i++; const l=at(i),w=at(i+1)-l,fx=(q-l)/w,id=((i%5)+5)%5,wob=(vn(x*24,y*24,24,24,2)-.5)*.045,ex=Math.min(fx,1-fx)*w*.4,ey=Math.min(fy,1-fy)*.2,m=ss(.004,.032,Math.min(ex,ey)+wob*.4); const n=vn(x*18,y*18,18,18,3),n2=vn(x*52,y*52,52,52,4),k=hsh(id,r+50),chip=ss(.7,.85,vn(x*11,y*11,11,11,6)); out(m*(.62+.2*k+.16*n)+.05*n2-chip*.12*m,(.5+.5*m)*(.78+.4*k+.2*(n-.5)+.14*(n2-.5)-chip*.08),(hsh(id,r+90)-.5)*.95); },
  // 5 roof tiles or slates, y up the slope, rows of 1/6
  (x,y)=>{ const col=(p,r)=>{ const q=x*12+(r&1)*.5,i=Math.floor(q),f=q-i-.5; return [i%12,f,p-r]; }; const p=y*12; let r=Math.floor(p),c=col(p,r); const lip=.34*(c[1]*c[1]*4)*.55+(hsh(c[0],r+7)-.5)*.1; if (c[2]<lip) { r--; c=col(p,r); } r=((r%12)+12)%12; const l2=.19*(c[1]*c[1]*4),f=(c[2]-l2)/(1.1),k=hsh(c[0],r+30),e=ss(.5,.40,Math.abs(c[1])),und=ss(.62,1.02,f),n=vn(x*30,y*30,30,30,2),moss=ss(.6,.8,vn(x*4,y*4,4,4,5)); out((1-f)*.75*e+.18+.07*n+(1-4*c[1]*c[1])*.12,(.72+.52*k+.18*(n-.5))*(.55+.45*e)*(1.1-.58*und)*(1-moss*.12),(hsh(c[0],r+61)-.5)*.9-moss*.35); },
  // 6 cloth with soft folds
  (x,y)=>{ const w=vn(x*60,y*60,60,60,5)-.5,f=vn(x*7,y*2,7,2,1),g=vn(x*16,y*4,16,4,2); out(.3+.45*f+.2*g+.04*w,.76+.34*f+.16*g+.08*w,(g-.5)*.3); },
  // 7 leaves: many small painted strokes lying over each other
  (x,y)=>{ const C=11,p=x*C,q=y*C,I=Math.floor(p),J=Math.floor(q); let best=-1,h=.08,a=.44,t=-.2; for (let v=-1;v<=1;v++) for (let u=-1;u<=1;u++) for (let z=0;z<2;z++) { const i=((I+u)%C+C)%C,j=((J+v)%C+C)%C,o=hsh(i+z*40,j+70); if (o<best) continue; const cx=I+u+hsh(i+z*40,j+10),cy=J+v+hsh(i+z*40,j+30),an=hsh(i+z*40,j+50)*6.283,dx=p-cx,dy=q-cy,cs=Math.cos(an),sn=Math.sin(an),lx=(dx*cs+dy*sn)/.92,ly=(-dx*sn+dy*cs)/.5,d=lx*lx+ly*ly; if (d<1) { best=o; h=.3+.62*o+.12*(1-d)-Math.abs(ly)*.08; a=(.6+.62*o)*(.86+.2*(lx*.5+.5))*(Math.abs(ly)<.1?1.1:1); t=(hsh(i,j+z*9+90)-.4)*.8; } } out(h,a,t); },
  // 8 turned soil
  (x,y)=>{ const n=vn(x*14,y*14,14,14,1),m=vn(x*34,y*34,34,34,2),c=ss(.35,.8,n*.65+m*.35),g=vn(x*70,y*70,70,70,3); out(c*.8+g*.2,.62+.5*c+.18*(g-.5),(vn(x*5,y*5,5,5,4)-.5)*.6); },
  // 9 beaten metal
  (x,y)=>{ const n=vn(x*10,y*10,10,10,1),s=vn(x*90,y*5,90,5,2); out(.4+.4*n+.12*s,.8+.26*n+.18*(s-.5),(vn(x*6,y*6,6,6,3)-.5)*.4); },
  // 10 rough rock
  (x,y)=>{ const w=vn(x*4,y*4,4,4,1),a=vn(x*7+w,y*7+w*2,7,7,2),b=vn(x*17,y*17,17,17,3),c=vn(x*44,y*44,44,44,4),rd=1-Math.abs(a*2-1),st=vn(x*3,y*20+w*3,3,20,5); const cr=ss(.86,.99,rd); out(.3+.3*b+.12*c+.28*st-cr*.35,(.7+.24*w+.26*(b-.5)+.16*(c-.5)+.24*st)*(1-cr*.32),(w-.5)*.7+(st-.5)*.3); },
  // 11 window: leaded panes, filling the whole face once
  (x,y)=>{ const fr=Math.min(x,1-x,y,1-y),u=Math.abs(x-.5),v=Math.abs((y*3)%1-.5),bar=Math.min(fr-.07,Math.max(0,u-.035),Math.max(0,.5-v-.05)*.5),g=ss(0,.05,bar),n=vn(x*5,y*7,5,7,1); out(1-g,g*(.75+.6*n*(.4+.6*y)),g); },
  // 12 bark
  (x,y)=>{ const n=vn(x*13,y*3,13,3,1),m=vn(x*30+n*3,y*8,30,8,2),r=Math.abs(m*2-1); out(r*.8+.2*n,.55+.5*r+.24*n,(n-.5)*.5); },
  // 13 skin
  (x,y)=>{ const n=vn(x*5,y*5,5,5,1); out(.5,.96+.08*n,(n-.5)*.2); }
];
const DEEP=[1.5,1.7,.8,1.9,1.9,1.0,1.7,2,.7,2.2,.8,1.8,0]; // how strongly each one bends the light

export { DRAW, DEEP, O, out, hsh, vn, ss };
