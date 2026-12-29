// The painter's hand: a head, hair and clothes modelled in a fragment shader, lit from one side, then painted over with brush strokes that follow the form.
// Two passes: SCULPT gives colour and stroke direction, PAINT lays strokes, thin ink edges and the grain of an old panel. src/ui/faces.js gives the numbers.
export const NAMES = [
  'yaw',
  'pitch',
  'roll',
  'byaw',
  'cx',
  'cy',
  'zoom',
  'seed',
  'W',
  'JW',
  'JY',
  'CY',
  'CZ',
  'CR',
  'CB',
  'FAT',
  'HOL',
  'BR',
  'EX',
  'EY',
  'ES',
  'ET',
  'NL',
  'NP',
  'NW',
  'NH',
  'NR',
  'NU',
  'MY',
  'MW',
  'LU',
  'LL',
  'EAR',
  'NK',
  'SH',
  'SKW',
  'SKH',
  'BIN',
  'BOUT',
  'BTH',
  'LIDU',
  'LIDL',
  'GX',
  'GY',
  'MC',
  'MO',
  'MA',
  'OLD',
  'KID',
  'ILL',
  'WOUND',
  'MARK',
  'SEX',
  'STUB',
  'BRD',
  'BRL',
  'MOU',
  'BRF',
  'HT',
  'HL',
  'HR',
  'HS',
  'HW',
  'HC',
  'HF',
  'HB',
  'HP',
  'HN',
  'HG',
  'CL',
  'PR',
  'PSIDE',
  'STONE',
  'FADE',
  'GILD',
  'SOOT',
  'GREY',
  'BUILD',
  'CLOSE',
  'RANKG',
  'FEATH',
  'TEAR',
  'SWEAT',
  'BUP',
  'EYEW',
  'EARR',
  'PNT',
  'FURC',
  'MED',
  'BASY',
];
export const COLS = ['skinC', 'hairC', 'browC', 'irisC', 'clA', 'clB', 'hatC', 'bgA', 'bgB', 'lipC', 'pntC'];
const at = (i) => `U[${i >> 2}].${'xyzw'[i & 3]}`;
const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec4 U[${Math.ceil(NAMES.length / 4)}]; uniform vec3 C[${COLS.length}]; uniform vec2 R;
${NAMES.map((n, i) => `#define ${n} ${at(i)}`).join('\n')}
${COLS.map((n, i) => `#define ${n} C[${i}]`).join('\n')}
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
export const VERT = '#version 300 es\nin vec2 a; void main(){ gl_Position=vec4(a,0,1); }';
export const SCULPT =
  HEAD +
  `
uniform sampler2D Z; uniform vec2 PRE; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
// materials
#define SKIN 1.
#define EYE 2.
#define HAIR 3.
#define CA 5.
#define CB_ 6.
#define LIN 7.
#define STEEL 8.
#define GOLD 9.
#define FUR 10.
#define LEA 11.
#define WOOD 12.
#define MAIL 13.
#define LEAF 14.
#define DARK 15.
#define HAT 16.
#define BOOK 17.
#define GLOW 18.
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float ell(vec3 p,vec3 r){ float a=length(p/r), b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a, e=b-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r; }
float cap2(vec3 p,vec3 a,vec3 b,float r,float s){ vec3 q=p-a, e=b-a; float t=clamp(dot(q,e)/dot(e,e),0.,1.); return length(q-e*t)-mix(r,s,t); }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float torus(vec3 p,float R,float r){ return length(vec2(length(p.xz)-R,p.y))-r; }
float cyl(vec3 p,float r,float h){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float gs(vec3 p,float r){ return exp(-dot(p,p)/(r*r)); }
float ln(float x,float w){ return exp(-x*x/(w*w)); }

vec3 toHead(vec3 p){ p-=vec3(0,-.78,-.3); p.xz=rot(yaw)*p.xz; p.yz=rot(pitch)*p.yz; p.xy=rot(roll)*p.xy; return p+vec3(0,-.78,-.3); }
vec3 unHead(vec3 n){ n.xy=rot(-roll)*n.xy; n.yz=rot(-pitch)*n.yz; n.xz=rot(-yaw)*n.xz; return n; }

// the opening between the lids at t=-1..1 across the eye: upper and lower edge
vec2 lids(float t){ float a=max(1.-t*t,0.); float u=pow(max(1.-pow(abs(t+.12),2.3),0.),.8), l=pow(a,.75); return vec2(LIDU*u,-LIDL*l); }
vec3 eyeC(){ return vec3(EX,EY,.665); }
vec3 eyeL(vec3 s){ vec3 e=s-eyeC(); e.xy=rot(-ET)*e.xy; return e; }
float browY(float t){ return EY+.215+.06*BR+mix(BIN,BOUT,smoothstep(.0,1.,t))+.05*sin(t*2.7)-.05*t*t; }
float mouthY(float x){ float t=x/MW; return MY+MC*t*t+MA*t; }

float skin(vec3 q){
  float x=abs(q.x); vec3 s=vec3(x,q.yz);
  float d=ell(q-vec3(0,.34,-.13),vec3(.725*SKW,.79*SKH,.90));
  d=smin(d,ell(q-vec3(0,.30,.20),vec3(.60*mix(W,1.,.6),.62*SKH,.61)),.12);
  d=smin(d,ell(q-vec3(0,-.30,.22),vec3(.57*W,.60,.585)),.18);
  vec3 ja=vec3(JW,JY,-.04), jb=vec3(.11+.05*(JW-.5),CY+CR,CZ);
  d=smin(d,cap2(s,ja,jb,.14,CR),.22);
  d=smin(d,cap2(s,vec3(.60*mix(W,1.,.4),-.12,-.10),ja,.10,.13),.20);
  d=smin(d,ell(q-vec3(0,CY+CR*.95,CZ+.03),vec3(CR*1.25,CR*.98,CR)),.10);
  { vec3 c=s-vec3(.445*W,-.21,.50); c.xz=rot(.88)*c.xz; c.xy=rot(.22)*c.xy; d=smin(d,ell(c,vec3(.26,.10+.02*CB,.12+.05*CB)),.16); }
  d=smin(d,length(s-vec3(.32*W,-.50,.44))-(.20+.09*FAT),.20);
  d+=HOL*.075*gs(s-vec3(.46*W,-.55,.50),.19);
  d+=HOL*.03*gs(s-vec3(.62,.28,.42),.22);
  // brow ridge, eye socket
  d=smin(d,cap2(s,vec3(-.06,EY+.185,.765),vec3(.47*W,EY+.19,.57),.065+.035*BR-.02*KID,.06+.02*BR),.12+.10*KID);
  d=smax(d,-ell(s-vec3(EX+.01,EY-.005+.02*KID,.975+.035*KID+.02*SEX*(1.-OLD)),vec3(.21,.125+.02*KID,.20)),.13+.05*KID);
  // nose
  { float ny=NL, k=NP; vec3 n0=vec3(0,EY+.10,.775+.03*BR-.05*KID), n1=vec3(0,mix(EY+.1,ny,.48),mix(.79,k,.52)+NH), n2=vec3(0,ny+NU*.5,k-.075);
    float wb=(.052+.022*NW)*(1.-.20*SEX); float n=smin(cap2(q,n0,n1,wb*.95,wb*1.05),cap2(q,n1,n2,wb*1.05,wb*1.15),.03);
    n=smin(n,ell(q-vec3(0,ny+NU,k-.085),vec3(NR*1.12,NR*.95,NR)),.06);
    float aw=.085+.06*NW; vec3 al=s-vec3(aw,ny-.035+NU*.4,k-.215); al.xz=rot(-.45)*al.xz;
    n=smin(n,ell(al,vec3(.058+.018*NW,.062,.105)),.055);
    n=smin(n,ell(q-vec3(0,ny-.06+NU*.6,k-.19),vec3(.035,.045,.11)),.05);
    d=smin(d,n,.095+.05*KID);
    vec3 no=s-vec3(aw*.62,ny-.092+NU*.5,k-.17); no.xz=rot(-.35)*no.xz; d=smax(d,-ell(no,vec3(.030+.012*NW,.034,.062)),.025);
    d+=.018*(1.-.8*KID)*ln(length((q-vec3(aw*1.42*sign(q.x),ny-.02+NU*.4,k-.26))*vec3(1,.8,.6))-.075,.022)*step(ny-.12,q.y); }
  // the mouth stands on a rounded base
  d=smin(d,ell(q-vec3(0,MY+.01,.50),vec3(.31,.27,.375)),.12);
  { float t=clamp(x/MW,0.,1.4), my=mouthY(q.x), ta=max(1.-t*t,0.), zs=.875-.75*x*x;
    float ub=1.+.35*ln(x-.055,.05)-.25*ln(x,.03);
    float u=length(vec2((q.y-my-(.026+.022*LU)*ub*sqrt(ta)-MO*.5)*1.05,q.z-zs-.008))-(.012+.036*LU)*sqrt(ta)*ub;
    float l=length(vec2((q.y-my+(.034+.030*LL)*sqrt(ta)+MO),q.z-zs+.004))-(.014+.050*LL)*pow(ta,.6);
    float off=max(x-MW,0.); u=max(u,off); l=max(l,off); d=smin(d,u,.05*ta+.001); d=smin(d,l,.05*ta+.001);
    d+=(.030+.05*step(.001,MO))*ln(q.y-my+MO*.3,.013+MO*.7)*smoothstep(1.12,.9,t)*step(.5,q.z);
    d+=(.012+.012*OLD)*gs(vec3((x-MW*1.06)*1.,q.y-mouthY(q.x*1.),0.),.045)*step(.4,q.z);
    d+=.016*ln(q.y-(MY-.105-.05*LL),.032)*smoothstep(.2,.05,x)*step(.5,q.z);     // under the lip
    d+=.010*ln(x,.026)*smoothstep(MY+.03,MY+.09,q.y)*smoothstep(NL-.05,NL-.13,q.y)*step(.6,q.z); }
  // folds that come with the years
  { float fy=clamp((NL-q.y)/(NL-MY+.12),0.,1.); float fx=.17+.03*NW+.14*fy; float f=ln(x-fx,.030+.02*OLD)*smoothstep(NL+.06,NL-.04,q.y)*smoothstep(MY-.22,MY-.05,q.y)*step(.3,q.z);
    d+=f*(.002+.034*OLD+.004*max(FAT,0.))*(1.-KID); d-=ln(x-fx-.075,.06)*smoothstep(NL+.06,NL-.1,q.y)*smoothstep(MY-.2,MY,q.y)*.022*OLD*step(.3,q.z);
    d-=OLD*.05*gs(s-vec3(.34*W,CY+.27,.52),.15)*(1.-HOL*.4);                                   // jowl
    d+=OLD*.03*ln(x-.215-.15*(MY-q.y),.03)*smoothstep(MY-.02,MY-.1,q.y)*smoothstep(CY,CY+.1,q.y)*step(.4,q.z); }
  // lids: a shell over the ball, cut open between the edges
  { vec3 e=eyeL(s); float hw=.158*ES, t=e.x/hw; vec2 L=lids(t)*ES; float r=.135*ES;
    float sh=length(e)-(r+.020-.006*(1.-OLD)*step(e.y,0.)); d=smin(d,sh,mix(mix(.045,.10,smoothstep(.02,-.08,e.y)),.045,OLD));
    float up=L.x+.050+.012*OLD; d+=.016*ln(e.y-up,.013)*smoothstep(1.25,.8,abs(t))*step(0.,e.z)*(1.-.7*OLD);
    d-=OLD*.022*gs(vec3((e.x-.05)*.7,e.y-L.x-.075,e.z-.1),.07);                                 // heavy lids
    d-=(.003+.034*OLD+.012*ILL)*gs(vec3(e.x*.6,e.y+LIDL*ES+.075,e.z-.1),.055); d+=(.0015+.026*OLD+.012*ILL)*ln(e.y+LIDL*ES+.128-.25*e.x*e.x,.022)*smoothstep(1.2,.7,abs(t))*step(0.,e.z);   // bags
    float open=max(e.y-L.x,L.y-e.y); open=max(open,abs(e.x)-hw); d=smax(d,-max(open,-(e.z-.02)),.012); }
  // ear
  if (EAR>.2) { vec3 e=s-vec3(.735*SKW,-.10+.02*OLD,-.10); e.xy=rot(-.16)*e.xy; e.yz=rot(-.18)*e.yz; e.xz=rot(.42)*e.xz; float sz=EAR*(1.+.12*OLD);
    float a=ell(e,vec3(.055,.215,.13)*sz); a=smin(a,ell(e-vec3(0,-.17*sz,.03),vec3(.045,.075,.06)*sz),.05); a=smax(a,-ell(e-vec3(.055,.03,.02)*sz,vec3(.045,.13,.075)*sz),.03);
    d=smin(d,a,.035); }
  return d;
}
// where hair may grow on the jaw, 0..1
float beardM(vec3 q){ float x=abs(q.x); float top=mix(-.77,-.46,smoothstep(.10,.60,x)); top=max(top,mix(-.76,-.06,smoothstep(.34,.12,q.z)*smoothstep(.4,.6,x))); float m=smoothstep(top+.06,top-.20,q.y)*smoothstep(-.15,.05,q.z+.25*smoothstep(-.4,-.8,q.y)); float my=q.y-mouthY(q.x); m*=smoothstep(CY-.30,CY+.02,q.y)*mix(1.,.30,smoothstep(.42,.62,x)*smoothstep(-.75,-.35,q.y)); m*=smoothstep(.75,1.35,length(vec2(x/(MW*.85),(my+.035)/.070))); return m*smoothstep(.73,.65,x); }
float mouM(vec3 q){ float x=abs(q.x), y=q.y-mouthY(q.x); float c=.072-.34*max(x-.08,0.)-.5*max(x-.22,0.)-.02*OLD; float e=clamp(x/(MW*1.4),0.,1.); return smoothstep(.068,.015,abs(y-c)*(1.+1.5*e*e))*smoothstep(1.,.55,e)*(1.-.45*smoothstep(.035,.0,x))*step(.35,q.z); }

float hairN(vec3 q){ // strands: long along the fall of the hair, narrow across it
  float a=mix(atan(q.x,q.z+.25)*1.0,q.x*1.3,HP), b=mix(q.y,q.z*.7+q.y*.3,HP); float w=.25*sin(b*2.2+seed*6.)+.12*sin(b*5.+a*3.);
  float n=vn(vec3(a*11.+w*3.,b*.9,seed))*.6+vn(vec3(a*30.+w*6.,b*1.6,seed+4.))*.4; float c=vn(q*6.5+seed)*.6+vn(q*13.)*.4; return mix(n,c,HC*.8); }

vec2 U2(vec2 a,vec2 b){ return a.x<b.x?a:b; }
float cover;   // hair is under a hat above this height
vec2 hair(vec3 q){
  float x=abs(q.x); vec3 s=vec3(x,q.yz); float d=9.;
  if (HT>.001) {
    d=ell(q-vec3(0,.35,-.13),vec3(.725*SKW,.79*SKH,.90)+HT);
    float f=ell(q-vec3(0,HL-.98,1.02),vec3(.60,.98,.80)); if (HR>.055) f=smin(f,length((s-vec3(.33,HL-.10,.70))*vec3(1.,1.,.7))-.15-HR*.9,.12);
    f=smin(f,ell(q-vec3(0,-.78,.74),vec3(1.05,1.12,.66)),.28); d=smax(d,-f,.13);
    if (HF>.01) d=smin(d,smax(ell(q-vec3(0,.32,.02),vec3(.73*SKW,.72,.86)+HT*.8),max(-(q.y-(HL-.36*HF)+.05*sin(q.x*9.+seed*9.)),-q.z),.05),.05);
    if (HB>.01) d=smax(d,-(length((q-vec3(0,1.15,-.1))*vec3(1,.8,1))-HB),.08);
    d=smax(d,-(q.y+.62),.12); if (HF<-.5) d=smax(d,x-.20-.10*smoothstep(.7,1.1,q.y),.07);
  }
  if (HS<.2) {  // falls beside the face
    float sy=HS; vec3 a=vec3(.60,.35,-.12), b=vec3(.60+HW*.55,min(sy*.5,-.2),-.06), c=vec3(.46+HW*.42,sy-.15,.08+.22*smoothstep(-1.,-1.9,sy));
    float f=min(cap2(s,a,b,.17,.13+HW*.45),cap2(s,b,c,.13+HW*.45,.10+HW*.25)); d=smin(d,f,.14);
    float len=(.6-sy)*.5; d=smin(d,ell(q-vec3(0,.6-len,-.45),vec3(.70+HW*.35,len+.10,.36)),.16); d=smax(d,sy-.04+.26*vn(vec3(atan(q.x,q.z+.25)*9.,seed,1.))-q.y,.06); }
  if (HN>.5&&HN<2.5) { // braids over the shoulders
    vec3 a=vec3(.70,-.10,.02), b=vec3(.66,-1.15,.18), c=vec3(.50,-2.7,.72); float t=q.y, w=.115+.028*abs(sin(t*9.)); float f=min(cap(s,a,b,w),cap(s,b,c,w)); if (HN>1.5) f=max(f,-q.x); d=smin(d,f,.05); }
  if (HN>2.5) { vec3 e=s-vec3(.80*SKW,-.06,-.06); e.xy=rot(-.10)*e.xy; float r=length(e.yz), an=atan(e.z,e.y); d=smin(d,ell(e,vec3(.15,.255,.235))-.022*sin(r*46.+an),.03); }
  if (d<.2) { float n=hairN(q); float lk=vn(vec3(mix(atan(q.x,q.z+.25)*4.5,q.x*6.,HP)+q.y*.8,q.y*.7,seed+2.)); d-=(n-.5)*(.045+.085*HC)+(lk-.5)*.075; }
  return vec2(d,HAIR);
}
float edge(float y){ return y; }
// what sits on the head
vec2 hat(vec3 q,vec2 r){
  int g=int(HG+.5); if (g==0&&WOUND+EYEW+EARR<.5) return r; float x=abs(q.x); vec3 s=vec3(x,q.yz); vec3 sk=vec3(.725*SKW,.79*SKH,.90); vec3 c=q-vec3(0,.35,-.13); float fold=vn(q*vec3(5.,2.5,5.)+seed)*.05;
  
  if (g==1||g==14) { float d=ell(c,sk+.075); d=smax(d,-ell(q-vec3(0,-.30,.98),vec3(.63,1.02,.82)),.04); d=smin(d,cap2(s,vec3(.70,-.05,.05),vec3(.56,-.72,.12),.10,.05),.05); d=min(d,cap(s,vec3(.56,-.72,.12),vec3(.02,CY-.06,CZ-.12),.028)); r=U2(r,vec2(d,g==1?LIN:LEA)); if (g==14) { float b=ell(c,sk+.095); b=max(b,abs(q.y-.62-.12*q.z*-1.)-.055); r=U2(r,vec2(b,DARK)); } }
  else if (g==10) { float pl=(.24+.62*q.z-q.y)*.85; float d=smax(ell(c,sk+.080+HT*.6)-fold*.5-.016*sin(atan(q.x,q.y-.2)*13.),pl,.04); d=smin(d,max(ell(c,sk+.115+HT*.6),abs(pl+.05)-.055),.04); d=smin(d,ell(q-vec3(-.30*PSIDE,-.32,-1.02),vec3(.12,.34,.08)),.08); r=U2(r,vec2(d,HAT)); }
  else if (g==2) { float d=ell(c-vec3(0,.02,0),sk+.115); d=smax(d,-ell(q-vec3(0,-.36,1.02),vec3(.64,1.06,.86)),.05);
    float dr=ell(q-vec3(0,-.75,-.28),vec3(.86,1.25,.62)); dr=smax(dr,-ell(q-vec3(0,-.55,.72),vec3(.62,1.35,.72)),.06); d=smin(d,dr-fold*.8,.10); d+=.02*sin(atan(q.x,q.z+.3)*17.+q.y*2.)*smoothstep(.1,-1.,q.y); r=U2(r,vec2(d,HAT));
    { float w=cap2(q,vec3(0,-.80,.06),vec3(0,-1.75,.0),.60,.72); w=smin(w,ell(s-vec3(.0,-.62,.08),vec3(.68,.72,.60)),.12); w=smax(w,-ell(q-vec3(0,-.16,.92),vec3(.555*W+.03,CY*-1.-.12,.70)),.05); w-=.018*sin(q.y*19.+q.x*3.+q.z*4.)*smoothstep(-.75,-1.1,q.y); float b=ell(c,sk+.075); b=smax(b,-ell(q-vec3(0,-.42,1.02),vec3(.64,1.06,.86)),.03); r=U2(r,vec2(min(w,b),LIN)); } }
  else if (g==3) { float d=ell(c-vec3(0,.05,-.10),sk+vec3(.15,.15,.16)); d=smin(d,cap2(q,vec3(0,.62,-.40),vec3(-.05*PSIDE,1.12,-1.12),.50,.05),.30); d=smin(d,ell(q-vec3(0,-.62,-.18),vec3(.92,.86,.80)),.22); d=smin(d,ell(q-vec3(0,-.16,-.14),vec3(.80+.16*W,.70,.80)),.12); float op=ell(q-vec3(0,-.42,1.02),vec3(.68,1.22,1.02)); d=smin(d,max(abs(op-.03)-.05,ell(c-vec3(0,-.35,-.02),sk+vec3(.19,.62,.20))),.06); d=smax(d,-op,.05); d=smin(d,smax(ell(q-vec3(0,-1.72,-.16),vec3(1.30*SH,.72,.86)),q.y+1.02,.1),.12); d-=fold; r=U2(r,vec2(d,HAT)); }
  else if (g==4) { vec3 h=q-vec3(0,.60,-.08); h.yz=rot(-.10)*h.yz; float rr=length(h.xz); float d=ell(h-vec3(0,.06,0),vec3(.80,.62,.94)); d=smax(d,-(h.y+.02),.05); float br=max(abs(h.y+.02-.10*smoothstep(.8,1.4,rr)-.05*sin(atan(h.x,h.z)*3.+seed*6.)*smoothstep(.8,1.3,rr))-.025,rr-1.36); d=smin(d,br,.09); r=U2(r,vec2(d,HAT)); float b=max(ell(h-vec3(0,.06,0),vec3(.825,.62,.965)),abs(h.y-.08)-.06); r=U2(r,vec2(b,CB_)); }
  else if (g==5) { vec3 h=q-vec3(0,.66,-.10); h.yz=rot(.12)*h.yz; float a=atan(h.x,h.z); float d=torus(h*vec3(1.05,1,.9),.74,.185+.018*sin(a*7.)); vec3 k=h-vec3(.12*PSIDE,.30,-.05); d=smin(d,ell(k,vec3(.66,.34+.03*sin(a*5.),.72))-fold,.10); r=U2(r,vec2(d,HAT)); float sx=q.x*-PSIDE; float t=cap2(vec3(sx,q.yz),vec3(.68,.72,-.05),vec3(.95,-.55,.10),.20,.22); t=smin(t,cap2(vec3(sx,q.yz),vec3(.95,-.55,.10),vec3(.80,-1.7,.55),.22,.16),.1); t+=.03*sin(sx*22.+q.z*13.); r=U2(r,vec2(t,HAT)); }
  else if (g==6||g==11) { vec3 h=q-vec3(0,.66,-.10); h.yz=rot(.13)*h.yz; h.z*=.84; float a=atan(h.x,h.z), rr=length(h.xz); float th=abs(rr-.785-HT*.4)-.024; float top=g==6?.10+.24*pow(abs(cos(a*4.)),3.)+.06*pow(abs(sin(a*4.)),14.):.045; float d=max(th,max(-h.y-.10*(g==6?1.:.45),h.y-top)); d=min(d,length(vec2(rr-.785-HT*.4,h.y+.09*(g==6?1.:.4)))-.034); if (g==6) { d=min(d,length(vec2(rr-.785-HT*.4,h.y-.05))-.026); } r=U2(r,vec2(d,GOLD)); float sa=(fract(a/6.2832*8.+.5)-.5)*6.2832/8.; vec3 gm=vec3(sin(sa)*rr,h.y+(g==6?.02:0.),rr-.82-HT*.4); if (g==6||abs(a)<.4) r=U2(r,vec2(ell(gm,vec3(.050,.050,.03)),CB_)); }
  else if (g==7||g==15) { float d=ell(c,sk+.13); d=max(d,-(q.y-.40)); if (g==7) { vec3 h=q-vec3(0,.40,-.13); float rr=length(h.xz*vec2(1.,.86)); float br=max(abs(h.y+.24*(rr-.86)*1.)-.02,rr-1.24); d=smin(d,max(br,-(rr-.70)),.05); d=smin(d,max(length(vec2(q.x,c.y-.35))*0.+abs(q.x)-.03,ell(c,sk+.165)),.02); d=max(d,-(q.y-.12)); } else { d=smin(d,max(ell(c,sk+.155),abs(q.y-.46)-.05),.02); d=smin(d,max(abs(q.x)-.05,max(ell(c,sk+.165),-(q.y-.40))),.02); for (int i=0;i<3;i++) { float f=float(i); vec3 w=s-vec3(.86+.02*f,.72+.20*f,-.20-.12*f); w.xy=rot(-.32)*w.xy; w.yz=rot(-.95+.18*f)*w.yz; d=min(d,ell(w,vec3(.035,.115,.46-.07*f))); } }
    r=U2(r,vec2(d,STEEL)); if (g==7) { float m=ell(c,sk+.085); m=smin(m,cap2(q,vec3(0,-.62,.05),vec3(0,-1.75,-.1),.64,.80),.2); m=smax(m,-ell(q-vec3(0,-.16,.95),vec3(.575,.90,.80)),.04); r=U2(r,vec2(m,MAIL)); } }
  else if (g==8) { float d=ell(c-vec3(0,.12,0),sk+vec3(.13,.18,.13)); d=max(d,-(q.y-.60)); r=U2(r,vec2(d,HAT)); vec3 h=q-vec3(0,.60,-.12); h.yz=rot(.10)*h.yz; float f=length(vec2((length(h.xz*vec2(1.,.84))-.80)*1.,h.y*.72))-.165-.05*vn(q*13.)-.04*vn(q*vec3(26.,18.,26.)); r=U2(r,vec2(f,FUR)); }
  else if (g==9) { vec3 h=q-vec3(0,.58,-.10); h.yz=rot(-.05)*h.yz; float d=ell(h-vec3(0,.10,-.03),vec3(.80,.52,.92)); d=smax(d,-(h.y),.04); float rr=length(h.xz*vec2(1.12,.80)); float br=max(abs(h.y-.10*smoothstep(-.2,-1.1,h.z)-.02+.05*smoothstep(.6,1.4,h.z))-.03,rr-1.02); d=smin(d,br,.05); r=U2(r,vec2(d,HAT)); }
  else if (g==12) { vec3 h=q-vec3(0,.72,-.10); h.yz=rot(.16)*h.yz; h.z*=.86; float a=atan(h.x,h.z); float sa=(fract(a/6.2832*13.)-.5)*6.2832/13., id=floor(a/6.2832*13.); float rr=length(h.xz); float d=length(vec2(rr-.80,h.y))-.05; vec3 l=vec3(sin(sa)*rr,h.y-.03*sin(id*4.),rr-.84); d=min(d,ell(l,vec3(.13,.08,.06))); r=U2(r,vec2(d,LEAF)); if (mod(id,2.)<.5) r=U2(r,vec2(ell(l-vec3(0,.03,.05),vec3(.10,.09,.05)),LIN)); }
  else if (g==13) { vec3 h=q-vec3(0,.72,-.12); h.yz=rot(.12)*h.yz; float d=ell(h-vec3(.10*PSIDE,.16,-.02),vec3(.94,.30,1.02))-fold*.7; d=smax(d,-(h.y+.02),.08); float b=max(ell(c,sk+.10),abs(h.y+.05)-.09); r=U2(r,vec2(smin(d,b,.05),HAT)); }
  else if (g==16) { vec3 h=q-vec3(0,.60,-.08); h.yz=rot(.06)*h.yz; float a=atan(h.x,h.z), rr=length(h.xz*vec2(1.04,.92)); float d=ell(h-vec3(0,.04,0),vec3(.80,.50,.92)); d=smax(d,-(h.y+.02),.05); float w=.90+.50*pow(abs(cos(1.5*a)),3.), up=.40-.22*pow(abs(cos(1.5*a)),6.); float br=min(max(abs(h.y)-.03,rr-w),max(abs(rr-w-.10*h.y)-.035,max(-h.y-.03,h.y-up))); r=U2(r,vec2(min(d,br*.8),HAT)); r=U2(r,vec2(max(length(vec2(rr-w-.10*up,h.y-up))-.045,-9.)*.8,CB_)); }
  else if (g==17) { vec3 h=q-vec3(0,.62,-.10); h.yz=rot(-.05)*h.yz; float rr=length(h.xz*vec2(1.,.86)); float d=max(abs(h.y-.47)-.50,rr-(.77+.07*smoothstep(.2,.95,h.y)))-.02; float br=max(abs(h.y-.13*smoothstep(.75,1.15,abs(h.x)))-.028,rr-1.14); d=smin(d,br,.05); r=U2(r,vec2(d*.9,HAT)); r=U2(r,vec2(max(abs(h.y-.13)-.095,rr-.800),CB_)); }
  else if (g==18) { vec3 h=q-vec3(0,.56,-.10); h.yz=rot(-.10)*h.yz; float rr=length(h.xz*vec2(1.04,.88)); float d=max(abs(h.y-.02)-.13,rr-.815)-.01; r=U2(r,vec2(d,CB_)); vec3 k=h-vec3(0,.46,.02); k.yz=rot(-.16)*k.yz; r=U2(r,vec2(smin(ell(k,vec3(1.06,.21,1.16)),max(abs(h.y-.27)-.16,rr-.86),.16)-fold*.3,HAT)); r=U2(r,vec2(length(vec2(rr-.825,h.y+.08))-.030,GOLD)); vec3 v=q-vec3(0,.44,.62); v.yz=rot(-.42)*v.yz; r=U2(r,vec2(max(max(abs(v.y+.10*v.x*v.x)-.028,length(v.xz*vec2(.95,1.15))-.58),-v.z-.06)*.8,DARK)); r=U2(r,vec2(min(ell(h-vec3(0,.21,1.00),vec3(.12,.13,.07)),ell(vec3(x,h.yz)-vec3(.15,.19,.98),vec3(.12,.045,.04))),GOLD)); }
  else if (g==19) { vec3 h=q-vec3(.14*PSIDE,.70,-.10); h.xy=rot(.26*PSIDE)*h.xy; h.yz=rot(.10)*h.yz; float d=ell(h-vec3(.14*PSIDE,.15,0),vec3(1.00,.36,1.04))-fold*.8; r=U2(r,vec2(d,HAT)); r=U2(r,vec2(max(ell(c,sk+.075+HT*.6),abs(q.y-.56-.20*q.x*PSIDE+.1*q.z)-.055),LEA)); r=U2(r,vec2(ell(q-vec3(-.34*PSIDE,.66,.66),vec3(.11,.12,.08)),GOLD)); }
  else if (g==20) { vec3 h=q-vec3(0,.66,-.12); h.yz=rot(.14)*h.yz; float d=ell(h-vec3(0,.20,0),vec3(.96,.60,1.06)); d+=.040*abs(sin((h.y+abs(h.x)*.62+.10)*13.)); d=smax(d,-(h.y+.20),.10); r=U2(r,vec2(d*.8,HAT)); r=U2(r,vec2(ell(h-vec3(0,.20,1.05),vec3(.13,.16,.07)),GOLD)); r=U2(r,vec2(ell(h-vec3(0,.20,1.10),vec3(.07,.09,.06)),CB_)); }
  else if (g==21) { float d=ell(c-vec3(0,.05,-.08),sk+vec3(.17,.17,.16)); d=smin(d,ell(q-vec3(0,-.55,-.22),vec3(.98,.95,.80)),.25); d=smax(d,-ell(q-vec3(0,-.42,1.02),vec3(.68,1.18,1.02)),.05); d=smin(d,ell(q-vec3(0,.92,.72),vec3(.36,.24,.46)),.16); vec3 e=s-vec3(.58,1.10,-.05); d=smin(d,smax(length(e)-.24,-(length(e-vec3(.02,.02,.17))-.15),.03),.08); d-=.05*vn(q*13.)+.03*vn(q*27.); r=U2(r,vec2(d*.9,FUR)); r=U2(r,vec2(min(ell(q-vec3(0,.96,1.17),vec3(.13,.09,.07)),length(s-vec3(.24,1.10,.80))-.05),DARK)); for (int i=0;i<3;i++) { float f=float(i); r=U2(r,vec2(cap2(s,vec3(.10+.10*f,.76,1.06-.10*f),vec3(.10+.10*f,.62,1.09-.10*f),.032,.006),LIN)); } }
  else if (g==22) { float pl=q.y-.42-.10*q.z; float d=ell(c-vec3(0,.02,0),sk+.10); d=smin(d,cap2(q,vec3(0,1.02,-.12),vec3(0,1.32,-.16),.20,.07),.12); d=max(d,-pl); r=U2(r,vec2(d,HAT)); r=U2(r,vec2(max(ell(c,sk+.15),abs(pl-.04)-.075)-.03*vn(q*15.),FUR)); r=U2(r,vec2(length(q-vec3(0,1.33,-.16))-.10,GOLD)); float n=vn(vec3(q.x*9.,q.y*3.,q.z*9.)); vec3 A=vec3(0,1.38,-.16), B=vec3(.62*PSIDE,1.58,-.30), E=vec3(1.12*PSIDE,.95,-.30), F=vec3(1.18*PSIDE,-.15,-.20); float t=min(cap2(q,A,B,.06,.17),min(cap2(q,B,E,.17,.21),cap2(q,E,F,.21,.05))); r=U2(r,vec2((t-n*.10)*.7,CB_)); }
  else if (g==23||g==24) { vec3 h=q-vec3(0,.66,-.10); h.yz=rot(.12)*h.yz; h.z*=.84; float a=atan(h.x,h.z), rr=length(h.xz), R0=.80+HT*.4; if (g==23) { float top=.13+.20*smoothstep(-.15,.15,cos(a*8.)); float d=max(abs(rr-R0)-.05,max(-h.y-.13,h.y-top)); r=U2(r,vec2(d*.8,STEEL)); r=U2(r,vec2(max(abs(rr-R0)-.075,abs(h.y+.03)-.035),GOLD)); } else { float N=13., id=floor(a/6.2832*N+.5), sa=(a/6.2832*N-id)*6.2832/N; r=U2(r,vec2(max(abs(rr-R0)-.045,abs(h.y+.04)-.085),GOLD)); float hi=mod(id,2.)<.5?.44:.30; vec3 l=vec3(sin(sa)*rr,h.y-hi,rr-R0-.03-.12*h.y); float e=ell(l,vec3(.085,.21,.075))-.016*sin(l.y*62.-abs(l.x)*46.); e=min(e,cap(l,vec3(0,-hi,0),vec3(0),.02)); r=U2(r,vec2(e*.7,GOLD)); vec3 gm=vec3(sin(sa)*rr,h.y+.04,rr-R0-.04); if (mod(id,2.)<.5) r=U2(r,vec2(ell(gm,vec3(.055,.055,.035)),CB_)); } }
  else if (g==26) { float d=max(max(abs(ell(c,sk+.085+HT)-.0)-.022,abs(q.z+.02)-.055),-(q.y-.0)); r=U2(r,vec2(d,STEEL)); vec3 e=s-vec3(.80*SKW,-.06,-.06); r=U2(r,vec2(cyl(e.yxz,.17,.07)-.03,DARK)); r=U2(r,vec2(length(vec2(length(e.yz)-.13,e.x-.09))-.022,GLOW)); vec3 m=q*vec3(-PSIDE,1,1); r=U2(r,vec2(min(cap(m,vec3(.80,-.16,-.02),vec3(.66,-.56,.48),.020),cap(m,vec3(.66,-.56,.48),vec3(.34,-.72,.80),.020)),DARK)); r=U2(r,vec2(length(m-vec3(.32,-.73,.82))-.045,GLOW)); }
  else if (g==27) { float pl=q.y-.52-.05*q.z; r=U2(r,vec2(max(ell(c,sk+.05+HT*.9),abs(pl)-.085),LEA)); vec3 e=s-vec3(.27,.56,.80); e.yz=rot(.30)*e.yz; e.xz=rot(-.28)*e.xz; float rr=length(e.xy); r=U2(r,vec2(max(abs(rr-.205)-.040,abs(e.z)-.075)-.012,GOLD)); r=U2(r,vec2(ell(e-vec3(0,0,-.01),vec3(.19,.19,.07)),DARK)); }
  if (WOUND>.5) { float pl=q.y-.47-.10*sin(q.x*1.6)*PSIDE; float d=max(ell(c,sk+.045+HT*.9),abs(pl)-.125)-.010*sin(pl*60.+q.x*3.); r=U2(r,vec2(d,LIN)); }
  if (EYEW>.5) { int w=int(EYEW+.5); vec3 e=q*vec3(PSIDE,1,1)-vec3(EX+.01,EY,.86); vec3 g=s-vec3(EX+.02,EY-.01,.875); g.xz=rot(-.16)*g.xz;
    if (w==1||w==5) { e.xz=rot(-.14)*e.xz; float rr=length(e.xy); r=U2(r,vec2(min(length(vec2(rr-.185,e.z))-.034,max(abs(rr-.165)-.020,abs(e.z+.05)-.07)),w==1?GOLD:STEEL)); r=U2(r,vec2(min(length(e.xy-vec2(.13,.15))+abs(e.z-.02)-.05,cap(q*vec3(PSIDE,1,1),vec3(EX+.20,EY+.02,.80),vec3(.72,.06,.02),.022)),w==1?GOLD:STEEL)); if (w==5) { r=U2(r,vec2(ell(e+vec3(0,0,.03),vec3(.165,.165,.05)),DARK)); r=U2(r,vec2(min(length(e-vec3(0,0,.01))-.055,length(vec2(rr-.115,e.z-.01))-.012),GLOW)); } }
    else if (w==2) { float rr=length(g.xy); float d=length(vec2(rr-.185,g.z))-.020; d=min(d,cap(s,vec3(0,EY+.05,.965),vec3(.14,EY+.05,.925),.018)); d=min(d,cap(s,vec3(EX+.20,EY+.03,.82),vec3(.74,EY+.02,-.05),.016)); r=U2(r,vec2(d,GOLD)); }
    else if (w==3) { vec3 k=g; k.y+=.02; float d=ell(k-vec3(0,-.04*step(0.,-k.y)*0.,0),vec3(.225,.150,.045)); d=smax(d,k.y-.095,.03); d=min(d,cap(s,vec3(0,EY+.07,.965),vec3(.20,EY+.075,.90),.022)); d=min(d,cap(s,vec3(EX+.20,EY+.05,.82),vec3(.74,EY+.02,-.05),.020)); r=U2(r,vec2(d,DARK)); }
    else if (w==4) { vec3 k=e-vec3(0,-.01,-.04); float d=ell(k,vec3(.215,.205,.085)); d=smax(d,k.y-.13,.03); float st=q.y-.19-.42*(q.x*PSIDE-EX); d=min(d,max(ell(c,sk+.045+HT),abs(st)-.032)); r=U2(r,vec2(d*.9,DARK)); } }
  if (EARR>.5) { vec3 e=s-vec3(.785*SKW,-.42,-.02); e.xz=rot(.5)*e.xz; r=U2(r,vec2(torus((e+vec3(0,.02,0)).xzy,.115,.026),GOLD)); if (EARR>1.5) r=U2(r,vec2(length(e+vec3(0,.20,0))-.065,CB_)); }
  if (FEATH>.5) { vec3 f=q-vec3(.72*-PSIDE,.62,.15); f.xy=rot(.42*-PSIDE)*f.xy; f.yz=rot(-.35)*f.yz; float t=clamp(f.y/1.25,0.,1.); f.z+=.32*t*t; f.x+=(.20*t-.34*t*t)*PSIDE; float w=.105*pow(max(sin(pow(t,.75)*3.05+.05),0.),.6); w*=1.-.30*smoothstep(.45,.5,abs(fract(f.y*5.+abs(f.x)*3.)-.5)); r=U2(r,vec2(ell(vec3(f.x,(f.y-clamp(f.y,0.,1.25)),f.z),vec3(max(w,.02),.05,.028))*.5,FEATH>1.5?LIN:CB_)); r=U2(r,vec2(length(vec2(f.x,max(abs(f.y-.55)-.6,0.))+vec2(0.))*.6+abs(f.z)*.3-.012,DARK)); }
  return r;
}
float torso(vec3 p,float g){ float d=ell(p-vec3(0,-2.95,-.12),vec3(1.02*SH,1.15,.62)+g); vec3 s=vec3(abs(p.x),p.yz); d=smin(d,cap2(s,vec3(.18,-1.86,-.28),vec3(1.10*SH,-2.30,-.22),.36+g,.40+g),.30); d=smin(d,cap2(s,vec3(1.14*SH,-2.35,-.2),vec3(1.32*SH,-3.6,.05),.40+g,.36+g),.2); return d; }
// clothes and body; p in the space of the body
vec2 body(vec3 p){
  float x=abs(p.x); vec3 s=vec3(x,p.yz); int c=int(CL+.5); vec2 r;
  float fold=vn(vec3(p.x*3.+p.y*.7,p.y*1.1,seed*3.))*.17*smoothstep(-1.7,-2.4,p.y)+vn(vec3(p.x*7.-p.y,p.y*2.,seed))*.05;
  float base=torso(p,.06)-fold; float hole=ell(p-vec3(0,-1.52,.12),vec3(.56,.52,.62));
  if (c==0||c==3) { float d=smax(base,-ell(p-vec3(0,-1.60,.18),vec3(.52,.42,.66)),.05); r=vec2(d,CA); float b=max(abs(ell(p-vec3(0,-1.60,.18),vec3(.52,.42,.66)))-.045,base-.02); r=U2(r,vec2(b,CB_)); float l=smax(torso(p,.055),-ell(p-vec3(0,-1.50,.18),vec3(.47,.36,.62)),.03); r=U2(r,vec2(max(l,-(p.y+2.06)),LIN));
    if (c==3) { float a=max(torso(p,.13)-fold*.6,max(x-.74+.10*(p.y+2.),p.y+2.02-.12*x*x)); r=U2(r,vec2(a,LEA)); a=max(torso(p,.12),abs(x-.66+.18*(p.y+2.))-.07); r=U2(r,vec2(max(a,p.y+1.55),LEA)); } }
  else if (c==1) { float v=(x-.10-.30*(p.y+2.75)); float d=smax(base,-max(v,-(p.z)),.04); d=smax(d,-hole,.05); r=vec2(d,CA); float b=max(abs(v)-.055,torso(p,.10)-fold); b=max(b,-p.z+.1); b=max(b,p.y+1.72+.3*x); r=U2(r,vec2(b,CB_)); float l=smax(torso(p,.03)+.015*sin(p.x*34.),-ell(p-vec3(0,-1.55,.24),vec3(.54,.60,.62)),.03); r=U2(r,vec2(max(l,x-.42),LIN)); }
  else if (c==2||c==9) { float d=smax(base,-hole,.05); r=vec2(d,CA); vec3 h=p-vec3(0,-1.80,-.05); float t=length(vec2(length(h.xz*vec2(.86,1.05))-.62,(h.y+.36*smoothstep(-.1,.7,p.z)+.10*x)*.75))-.235; t=smin(t,cap2(s,vec3(.24,-2.15,.50),vec3(.30,-3.4,.80),.21,.20),.15); t-=.055*vn(p*11.)+.03*vn(p*vec3(27.,16.,27.)); r=U2(r,vec2(t,c==2?FUR:LIN)); if (c==9) { r=U2(r,vec2(ell(p-vec3(0,-2.20,.86),vec3(.15,.15,.09)),GOLD)); r=U2(r,vec2(ell(p-vec3(0,-2.20,.93),vec3(.075,.075,.06)),CB_)); } }
  else if (c==4) { float m=min(torso(p,.05),cap2(p,vec3(0,-1.35,-.15),vec3(0,-1.95,-.15),.55,.74)); r=vec2(m,MAIL); float d=max(torso(p,.12)-fold,max(p.y+2.10-.25*x*x,x-1.02*SH)); d=min(d,max(torso(p,.12)-fold,max(p.y+1.9,abs(x-.62)-.16))); r=U2(r,vec2(d,CA)); }
  else if (c==5) { float d=smax(base,-hole,.05); r=vec2(d,CA); vec3 h=p-vec3(0,-1.86,-.06); h.yz=rot(.34)*h.yz; float a=atan(h.x,h.z); float t=torus(h*vec3(.88,.80,.98),.74,.20+.02*sin(a*5.+seed*9.)+.012*sin(a*11.)); t=smin(t,ell(h-vec3(0,.12,-.75),vec3(.55,.42,.34)),.2); r=U2(r,vec2(t,CA)); }
  else if (c==6) { float d=torso(p,.10); d=smax(d,-hole,.04); r=vec2(d,STEEL); float t=torus(p-vec3(0,-1.62,-.12),.60,.085); t=smin(t,cap2(p,vec3(0,-1.35,-.15),vec3(0,-1.9,-.12),.54,.74),.08); t=max(t,p.y+1.40); r=U2(r,vec2(t,STEEL)); r=U2(r,vec2(ell(s-vec3(1.16*SH,-2.22,-.12),vec3(.50,.40,.54)),STEEL)); r=U2(r,vec2(abs(ell(s-vec3(1.16*SH,-2.22,-.12),vec3(.50,.40,.54))-.0)-.03+.05*step(.03,abs(p.y+2.42)),GOLD)); float b=max(torso(p,.125),abs(p.x+.35*(p.y+2.4))-.19); r=U2(r,vec2(b,CA)); }
  else if (c==7) { float d=smax(base,-ell(p-vec3(0,-1.60,.18),vec3(.52,.42,.66)),.05); r=vec2(d,CB_); float sh=torso(p,.15)-fold*1.2; float v=x-.06-.55*max(-p.y-1.75,0.)*0.-.42*(p.y+2.75); sh=smax(sh,-max(-v*-1.,-p.z),.05); sh=smax(sh,-hole,.05); r=U2(r,vec2(sh,CA)); r=U2(r,vec2(ell(p-vec3(0,-2.62,.78),vec3(.16,.13,.10)),CA)); r=U2(r,vec2(smax(torso(p,.03),-ell(p-vec3(0,-1.50,.18),vec3(.47,.36,.62)),.03),LIN)); }
  else if (c==10) { float v=x-.16-.30*(p.y+2.75); float d=smax(base,-max(v,-p.z),.04); d=smax(d,-hole,.05); r=vec2(d,CA); float b=max(abs(v-.10)-.15,torso(p,.115)-fold*.7); b=max(max(b,-p.z+.1),p.y+1.72+.3*x); r=U2(r,vec2(b,CB_)); vec3 h=p-vec3(0,-1.50,-.10); h.yz=rot(.20)*h.yz; float rr=length(h.xz*vec2(.92,1.02)); float cl=max(abs(rr-.62-.12*h.y)-.05,abs(h.y)-.27); cl=max(cl,-(x-.20-.5*max(-h.y,0.)+9.*step(p.z,0.))); r=U2(r,vec2(cl*.9,CA)); float l=ell(p-vec3(0,-1.52,.10),vec3(.50,.22,.52)); l=smin(l,ell(p-vec3(0,-1.72,.58),vec3(.27,.17,.17)),.08); l=smin(l,ell(p-vec3(0,-2.20,.70),vec3(.22+.08*sin(p.y*9.),.52,.13)),.08)+.02*sin(x*30.+p.y*6.); r=U2(r,vec2(l*.9,LIN)); r=U2(r,vec2(ell(p-vec3(0,-1.80,.78),vec3(.075,.085,.05)),GOLD)); }
  else if (c==11) { float d=torso(p,.09)-fold*.6; d=smax(d,-hole,.05); r=vec2(d,CA); vec3 h=p-vec3(0,-1.60,-.10); h.yz=rot(.16)*h.yz; float rr=length(h.xz*vec2(.90,1.02)); float cl=max(abs(rr-.62)-.06,abs(h.y)-.24); r=U2(r,vec2(cl*.9,CB_)); float fr=torso(p,.13)-fold*.6; r=U2(r,vec2(max(max(fr,x-.34-.16*(p.y+2.8)),max(-p.z,p.y+1.98)),CA)); float yb=(fract((p.y+2.12)/.36)-.5)*.36; r=U2(r,vec2(max(length(vec2(x-.27-.14*(p.y+2.8),yb))-.062,max(fr-.035,max(-p.z,p.y+2.02))),GOLD)); vec3 e=s-vec3(1.12*SH,-1.95,-.20); e.xy=rot(-.42)*e.xy; r=U2(r,vec2(ell(e,vec3(.40,.085,.27)),GOLD)); float an=atan(e.z,e.x-.1); r=U2(r,vec2(max(max(length((e.xz-vec2(.12,0.))*vec2(1.,1.1))-.33,abs(e.y+.10)-.12),-e.x+.05)+.02*sin(an*34.),GOLD)); }
  else if (c==12) { float v=x-.02-.40*(p.y+2.95); float d=smax(torso(p,.075)-fold*.5,-max(v,-p.z),.03); d=smax(d,-hole,.05); r=vec2(d,CA); float lp=max(torso(p,.115)-fold*.5,max(max(-v,v-.24-.10*smoothstep(-2.35,-2.1,p.y)),max(-p.z,p.y+1.70+.1*x))); lp=max(lp,-(abs(p.y+2.26-.35*(x-.35))-.022)+.0*x); r=U2(r,vec2(lp*.9,HAT)); r=U2(r,vec2(max(smax(torso(p,.03),-hole,.03),x-.52),LIN)); vec3 h=p-vec3(0,-1.58,.02); h.yz=rot(.30)*h.yz; float rr=length(h.xz*vec2(1.,1.02)); float cl=max(abs(rr-.52-.14*max(-h.y,0.))-.035,abs(h.y+.02)-.15); cl=max(cl,-(x-.04-.55*max(-h.y+.04,0.)+9.*step(p.z,0.))); r=U2(r,vec2(cl*.9,LIN)); float t=max(torso(p,.085),x-.075-.075*smoothstep(-1.9,-2.9,p.y)); t=max(max(t,-p.z),p.y+1.80); t=min(t,ell(p-vec3(0,-1.76,.56),vec3(.115,.105,.09))); r=U2(r,vec2(t*.9,CB_)); }
  else if (c==13) { float d=torso(p,.07)-fold*.35; r=vec2(d,CA); vec3 h=p-vec3(0,-1.52,-.10); h.yz=rot(.24)*h.yz; float rr=length(h.xz*vec2(.94,1.02)); float cl=max(abs(rr-.60-.16*h.y)-.055,abs(h.y)-.30); r=U2(r,vec2(cl*.9,CA)); r=U2(r,vec2(length(vec2(rr-.60-.16*.30,h.y-.30))-.030,GLOW)); r=U2(r,vec2(smax(torso(p,.12),-(p.y+2.00+.55*x),.03)*.0+max(torso(p,.125),max(-(p.y+2.10-.55*(p.x*PSIDE)),p.y+1.72)),CB_)); float sm=p.y+2.10-.55*p.x*PSIDE; r=U2(r,vec2(max(max(torso(p,.14),abs(sm)-.026),-p.z),GLOW)); r=U2(r,vec2(ell(s-vec3(1.10*SH,-2.02,-.17),vec3(.50,.30,.50)),CB_)); r=U2(r,vec2(max(ell(s-vec3(1.10*SH,-2.02,-.17),vec3(.52,.32,.52)),abs(s.y+2.08)-.022),GLOW)); }
  else if (c==14) { float d=torso(p,.17)-fold*.4; d+=.02*sin(p.y*16.)*smoothstep(.75,1.0,x); r=vec2(d,CA); vec3 h=p-vec3(0,-1.60,-.06); h.yz=rot(.22)*h.yz; float rr=length(h.xz*vec2(.92,1.)); r=U2(r,vec2(max(abs(rr-.80)-.13,abs(h.y)-.13)-.03,STEEL)); r=U2(r,vec2(length(vec2(rr-.80,h.y-.155))-.030,GLOW)); r=U2(r,vec2(max(abs(rr-.86)-.16,abs(h.y+.24)-.055)-.02,CB_)); r=U2(r,vec2(max(torso(p,.205),abs(x-.62-.06*(p.y+2.))-.105),CB_)); vec3 k=p-vec3(0,-2.62,.86); k.yz=rot(.12)*k.yz; r=U2(r,vec2(box(k,vec3(.38,.26,.13),.04),STEEL)); for (int i=0;i<3;i++) r=U2(r,vec2(length(k-vec3((float(i)-1.)*.20,.08,.13))-.055,i==1?GLOW:GOLD)); r=U2(r,vec2(box(k-vec3(0,-.10,.13),vec3(.27,.035,.02),.01),DARK)); r=U2(r,vec2(ell(s-vec3(1.16*SH,-2.15,-.15),vec3(.50,.36,.52)),CB_)); }
  else if (c==15) { r=vec2(base,CA); r=U2(r,vec2(max(torso(p,.10),x-.15-.03*sin(p.y*14.)),CB_)); float bt=(fract(p.y/.30)-.5)*.30; r=U2(r,vec2(max(length(vec2(p.x,bt))-.055,torso(p,.15)),GOLD)); vec3 h=p-vec3(0,-1.52,-.02); h.yz=rot(.36)*h.yz; float a=atan(h.x,h.z), rr=length(h.xz*vec2(.95,1.)); float wv=sin(a*22.)*smoothstep(.55,.95,rr); float d=max(abs(h.y-.075*wv+.10*smoothstep(1.3,.6,rr))-.075,rr-1.20); r=U2(r,vec2(d*.55,LIN)); }
  else { float d=ell(p-vec3(0,-2.35,0.),vec3(.88,1.35,.72)); float w1=abs(sin((p.y+p.x*.45)*5.5)), w2=abs(sin((p.y-p.x*.45)*5.5)); d-=.035*max(sqrt(w1),sqrt(w2)*.98); r=vec2(d,LIN); float b=ell(p-vec3(0,-1.42,-.12),vec3(.74,.5,.60)); b=smax(b,-ell(p-vec3(0,-1.0,.45),vec3(.60,.62,.62)),.05); r=U2(r,vec2(b,LIN)); }
  // chain of office or of the family
  if (RANKG>.5) { vec3 q=p; float k=abs(p.y-(-2.02-.62*sqrt(max(1.-x*x/.55,0.)))); float d=max(base-.055-.03*sin(p.x*34.),k-.060); d=max(d,-p.z); d=max(d,x-.74); r=U2(r,vec2(d*.7,GOLD)); r=U2(r,vec2(cyl((p-vec3(0,-2.74,.80)).xzy,.17,.045)-.01,GOLD)); }
  if (FURC>.5) { vec3 h=p-vec3(0,-1.86,-.05); float t=length(vec2(length(h.xz*vec2(.80,1.00))-.66,(h.y+.30*smoothstep(-.1,.7,p.z)+.10*x)*.80))-.25; t-=.055*vn(p*11.)+.035*vn(p*vec3(27.,16.,27.)); r=U2(r,vec2(t,FUR)); }
  if (MED>.5) { vec3 k=p*vec3(PSIDE,1,1); float f=torso(p,.15), u=(fract((k.x-.36)/.17)-.5)*.17; float in_=max(abs(k.x-.36-.255)-.255,-p.z); r=U2(r,vec2(max(max(abs(u)-.055,abs(k.y+2.42)-.10),max(f-.01,in_)),CB_)); r=U2(r,vec2(max(length(vec2(u,k.y+2.60))-.070,max(f-.035,in_)),GOLD)); }
  return r;
}
vec2 fist(vec3 p,vec2 r){ // a hand round a shaft that runs along y
  float d=box(p-vec3(0,0,.02),vec3(.17,.20,.15),.10); float w=(fract(p.y/.105+.5)-.5)*.105, u=p.x*PSIDE; if (abs(p.y)<.21) d=smin(d,length(vec2(w,length(p.xz-vec2(.0,.02))-.160-.022*smoothstep(-.05,-.13,u)))-.050,.028+.05*smoothstep(-.02,.12,u)); d=smin(d,cap2(p,vec3(.10*-PSIDE,.16,.15),vec3(.14*PSIDE,.20,.19),.055,.045),.03); d=smin(d,cap2(p,vec3(0,-.10,-.05),vec3(.20*PSIDE,-1.2,-.30),.13,.20),.08); return U2(r,vec2(d,SKIN+.5)); }
vec2 prop(vec3 p,vec2 r){
  int k=int(PR+.5); if (k==0) return r; vec3 q=p-vec3(.86*PSIDE*min(SH,1.05),-2.18,1.02); 
  if (k==1) { q=p-vec3(.40*PSIDE,-2.16,.80); q.yz=rot(-.12)*q.yz; float d=torus(q.xzy-vec3(0,0,.12),.17,.026); for (int i=0;i<3;i++) { float f=float(i)-1.; vec3 e=q; e.xy=rot(f*.36)*e.xy; float b=cap(e,vec3(0,-.05,.02*f),vec3(0,-.62,.02*f),.030); b=min(b,box(e-vec3(.07,-.55,.02*f),vec3(.075,.065,.02),.01)); b=min(b,torus((e-vec3(0,.02,.02*f)).xzy,.075,.024)); d=min(d,b); } return U2(r,vec2(d,GOLD)); }
  if (k==2) { q.xy=rot(.16*PSIDE)*q.xy; r=U2(r,vec2(cap(q,vec3(0,-1.,0),vec3(0,.80,0),.062),WOOD)); float h=box(q-vec3(0,.86,0),vec3(.33,.145,.145),.03); h=min(h,box(q-vec3(.30,.86,0),vec3(.07,.175,.175),.03)); r=U2(r,vec2(h,STEEL)); return fist(q-vec3(0,.02,0),r); }
  if (k==3) { q.xy=rot(.10*PSIDE)*q.xy; vec3 e=q-vec3(0,.95,0); float d=max(abs(e.x)+abs(e.z)*2.6-.085,abs(e.y+.0)-1.1); r=U2(r,vec2(d*.35,STEEL)); r=U2(r,vec2(min(cap(q,vec3(-.30,-.02,0),vec3(.30,-.02,0),.045),length(q-vec3(0,-.62,0))-.085),GOLD)); return fist(q-vec3(0,-.27,0),r); }
  if (k==4) { q=p-vec3(.52*PSIDE,-2.42,1.00); q.xy=rot(-.14*PSIDE)*q.xy; q.xz=rot(.25*PSIDE)*q.xz; float d=box(q,vec3(.36,.46,.09),.03); r=U2(r,vec2(d,HAT+3.)); r=U2(r,vec2(box(q-vec3(.02,0,0),vec3(.36,.43,.07),.01),BOOK)); r=U2(r,vec2(min(box(q-vec3(0,.05,.09),vec3(.030,.22,.02),.01),box(q-vec3(0,.11,.09),vec3(.13,.030,.02),.01)),GOLD)); vec3 h=q-vec3(-.02,-.42,.06); return U2(r,vec2(box(h,vec3(.26,.10,.12),.07)+.012*sin(h.x*48.),SKIN+.5)); }
  if (k==5) { q=p-vec3(.66*PSIDE,-2.20,1.05); float rr=length(q.xz); float d=max(max(rr-.27+.03*q.y,abs(q.y)-.33),-max(rr-.22,-(q.y-.2))); d-=.010*sin(atan(q.x,q.z)*14.); r=U2(r,vec2(d,WOOD)); r=U2(r,vec2(min(max(abs(rr-.275)-.014,abs(abs(q.y)-.2)-.035),9.),STEEL)); r=U2(r,vec2(ell(q-vec3(0,.33,0),vec3(.26,.10+.04*vn(q*12.),.26)),LIN)); vec3 h=q-vec3(.26*PSIDE,-.02,.10); float w=(fract(h.y/.11+.5)-.5)*.11; float f=box(h,vec3(.09,.21,.16),.08); if (abs(h.y)<.21) f=smin(f,length(vec2(w,length((h.xz-vec2(-.06*PSIDE,.06))*vec2(.8,1.))-.13))-.05,.04); f=smin(f,cap2(h,vec3(.05*PSIDE,-.1,-.05),vec3(.30*PSIDE,-1.2,-.3),.14,.2),.1); return U2(r,vec2(f,SKIN+.5)); }
  if (k==6||k==13) { q=p-vec3(.58*PSIDE,-2.30,1.05); float d=9.; for (int i=0;i<5;i++) { float f=float(i)-2.; vec3 e=q; e.xy=rot(f*.17)*e.xy; e.yz=rot(f*f*.03-.05)*e.yz; float L=.85-.05*abs(f); d=min(d,cap(e,vec3(0,-.45,0),vec3(0,L,0),.016)); float y=clamp((e.y-.12)/(L-.12),0.,1.); float a=(fract(e.y*7.+f*.3)-.5)/7.; float sd=mod(floor(e.y*7.+f*.3),2.)*2.-1.; if (e.y>.1&&e.y<L) d=min(d,ell(vec3(e.x-sd*.07*(1.2-y),a,e.z-.01),vec3(.095*(1.25-y),.045,.022))*.7); } r=U2(r,vec2(d,LEAF)); return fist(q-vec3(0,-.22,0),r); }
  if (k==7) { q=p-vec3(.62*PSIDE,-2.05,1.10); float d=length(q-vec3(0,.52,0))-.075; for (int i=0;i<2;i++) { float f=float(i)*2.-1.; d=min(d,cap2(q,vec3(0,.5,.02*f),vec3(.27*f,-.52,.02*f),.042,.012)); } d=min(d,cap(q,vec3(0,.55,0),vec3(0,.70,0),.03)); r=U2(r,vec2(d,GOLD)); vec3 h=q-vec3(.10*PSIDE,-.52,.02); return fist(h,r); }
  if (k==8) { q=p-vec3(.92*PSIDE*min(SH,1.),-1.75,.82); q.xy=rot(-.10*PSIDE)*q.xy; float yy=q.y/1.75; float bx=.42*(1.-yy*yy)*PSIDE; float d=length(vec2((q.x-bx+.25*PSIDE)*.8,q.z))-.050*(1.2-.6*yy*yy); d=max(d,abs(q.y)-1.75); r=U2(r,vec2(d*.8,WOOD)); r=U2(r,vec2(max(length(vec2(q.x+.25*PSIDE,q.z))-.010,abs(q.y)-1.72),LIN)); return fist(q-vec3(.17*PSIDE,-.52,0),r); }
  if (k==9) { q=p-vec3(.60*PSIDE,-2.30,1.05); float d=ell(q-vec3(0,-.02,0),vec3(.25,.28,.20)); d=smin(d,cap2(q,vec3(0,.2,0),vec3(0,.42,0),.07,.17),.05)+.012*sin(atan(q.x,q.z)*13.)*smoothstep(-.1,.3,q.y); r=U2(r,vec2(d,LEA)); r=U2(r,vec2(torus(q-vec3(0,.24,0),.095,.028),GOLD)); for (int i=0;i<3;i++) { float f=float(i); r=U2(r,vec2(cyl((q-vec3((f-1.)*.15,.47+.03*f,.04*f)).xzy,.10,.018)-.008,GOLD)); } vec3 h=q-vec3(.16*PSIDE,-.20,.06); return U2(r,vec2(smin(box(h,vec3(.20,.13,.17),.09)+.012*sin(h.y*46.),cap2(h,vec3(0,-.1,0),vec3(.25*PSIDE,-1.1,-.3),.13,.2),.1),SKIN+.5)); }
  if (k==10) { q.xy=rot(.12*PSIDE)*q.xy; r=U2(r,vec2(min(cap(q,vec3(0,-1.,0),vec3(0,.72,0),.042),min(torus(q-vec3(0,.68,0),.055,.03),ell(q-vec3(0,.86,0),vec3(.13,.17,.13)))),GOLD)); r=U2(r,vec2(length(q-vec3(0,1.07,0))-.06,CB_)); return fist(q-vec3(0,.0,0),r); }
  if (k==11) { q.xy=rot(.06*PSIDE)*q.xy; r=U2(r,vec2(cap(q,vec3(0,-1.2,0),vec3(0,1.6,0),.052),WOOD)); float a=box(q-vec3(.24*-PSIDE,1.35,0),vec3(.24,.30,.03),.02); a=max(a,-(length((q-vec3(.02*-PSIDE,1.80,0)).xy)-.32)); a=max(a,-(length((q-vec3(.02*-PSIDE,.90,0)).xy)-.32)); r=U2(r,vec2(a*.8,STEEL)); return fist(q-vec3(0,-.02,0),r); }
  if (k==12) { q=p-vec3(-.62*PSIDE,-1.45,-.75); r=U2(r,vec2(max(length((q-vec3(-.25*PSIDE,-.2,0)).xz)-.22,abs(q.y+.4)-.8),LEA)); for (int i=0;i<4;i++) { float f=float(i); vec3 e=q-vec3(-.25*PSIDE+(f-1.5)*.10,.42+.05*mod(f,2.),.02*f); r=U2(r,vec2(box(e,vec3(.045,.20,.012),.01),i==1?CB_:LIN)); } return r; }
  return r;
}
vec2 map(vec3 p){
  vec2 r=vec2(9.,0.); vec3 q=toHead(p), p0=p; p.y-=BUP;
  float bb=length(q-vec3(0,.05,0))-2.05, bd=box(p-vec3(0,-3.,0.),vec3(2.4,1.75,1.45),.2);
  if (bb<.25||HS<-.9||HN>.5) {
    float sk=skin(q); 
    vec3 n0=vec3(0,-2.05,-.36), n1=vec3(0,-.62-BUP,-.20); float nk=cap2(p,n0,n1,NK*1.12,NK); vec3 s=vec3(abs(p.x),p.yz); 
    nk=smin(nk,cap2(s,vec3(.15,-1.92,.02),vec3(.50,-.62-BUP,-.22),.04+.02*OLD,.08),.20*(1.-.5*OLD)); if (SEX>.5) nk=smin(nk,length(p0-vec3(0,-1.18,.20+NK-.42))-.06,.14);
    nk=smin(nk,torso(p,-.02),.22); nk+=OLD*.022*sin(p.x*24.)*smoothstep(-.9,-1.2,p.y)*step(0.,p.z);
    sk=smin(sk,nk,.17);
    r=vec2(sk,SKIN);
    if (BRD>.005||MOU>.005) { float b=9.; { float m=beardM(q); if (BRF>.5&&BRF<1.5) m*=smoothstep(.31,.15,abs(q.x))*smoothstep(CY-.16,CY+.04,q.y)*smoothstep(.36,.56,q.z); float n=(vn(q*vec3(15.,4.5,15.)+seed)-.5)*.07; if (BRD>.005) { b=sk-BRD*1.15*m+.02-n*m; if (BRL>.02) { vec3 c=q-vec3(0,CY+.10-BRL*.40,CZ-.06+.05*BRL); float w=1.; if (BRF>1.5) { c.x=abs(c.x)-.13*smoothstep(.1,-.6,c.y); w=.62; } b=smin(b,ell(c,vec3((.30+.12*BRD)*w*(BRF>.5&&BRF<1.5?.6:1.),.18+BRL*.62,.20+.08*BRD))-n*1.6-.05*vn(q*vec3(8.,2.2,8.)),.14*smoothstep(.05,.7,m)+.01); b=max(b,-(length(q-vec3(0,mouthY(q.x)-.015,.98))*1.-.0)); float my=q.y-mouthY(q.x); b=max(b,-max((length(vec2(q.x/(MW*.74),(my+.034)/.046))-1.)*.045,-(q.z-.55))); } } if (MOU>.005) b=min(b,sk-MOU*mouM(q)*1.2+.012-n*.6*mouM(q)); } r=U2(r,vec2(b,HAIR+1.)); }
    if (HT>.001||HS<.2||HN>.5) r=U2(r,hair(q));
    if (sk<.5) { vec3 e=q; float sg=q.x<0.?-1.:1.; e.x=abs(e.x); e-=eyeC(); r=U2(r,vec2(length(e)-.135*ES,EYE)); }
    r=hat(q,r);
  } else r.x=bb;
  if (bd<.35) { r=U2(r,body(p)); r=prop(p,r); } else { r.x=min(r.x,bd); if (PR>7.5||PR<3.5&&PR>1.5) r=prop(p,r); }
  return r;
}
vec3 lin(vec3 c){ return c*c; }
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; uv.x*=R.x/R.x; 
  // the panel behind: darker where the light comes from, lighter behind the shaded cheek
  vec3 bg=mix(bgB,bgA,clamp(.55+uv.x*.75-uv.y*.10+.28*(vn2(uv*3.+seed*7.)-.5),0.,1.)); bg*=1.-.42*smoothstep(.35,.80,length(uv*vec2(1.,.92)));
  if (GILD>.5) { vec2 g=mat2(.7071,.7071,-.7071,.7071)*uv*11.; vec2 f=abs(fract(g)-.5); float l=smoothstep(.055,.02,min(.5-f.x,.5-f.y)); float dd=smoothstep(.12,.08,length(f)); float sh=.72+.5*vn2(uv*4.+3.)+.35*(uv.y-uv.x); bg=mix(bg,vec3(.70,.45,.14)*sh,GILD>1.5?.86:0.); bg*=1.-.40*l; bg+=vec3(.35,.24,.09)*dd*.55*(GILD>1.5?1.:.55); }
  o0=vec4(sqrt(bg),0.); o1=vec4(.5+.5*cos(2.*(.8+2.*vn2(uv*2.5))),.5+.5*sin(2.*(.8+2.*vn2(uv*2.5))),0.,0.);
  // camera, long lens; then into the space of the body
  vec3 ro=vec3(cx,cy,11.), rd=normalize(vec3(uv*zoom,-11.)); 
  mat2 B=rot(byaw); vec3 L=normalize(vec3(-.74,.58,.52)), F=normalize(vec3(.8,.10,.45)); 
  ro.xz=B*ro.xz; rd.xz=B*rd.xz; L.xz=B*L.xz; F.xz=B*F.xz; vec3 V=-rd;
  // one loop for everything that asks the model how far it is: the ray, then the slope, the dark of folds, the shadow. One place in the code keeps the painter quick to get ready
  float t=8.3, tm=14.2, m=0., sh=1., ao=0., w=1., a=.05; vec3 p=ro, n=vec3(0), k=vec3(0); int ph=0, i=0;
  if (PRE.x>.5) { float s0=.75*zoom/R.y; for (int c=0;c<40;c++) { float d=map(ro+rd*t).x; if (d<s0||t>tm) break; t+=(d-s0*.5)*.8; } t=t>tm?0.:t-s0*1.2; o0=vec4(floor(t*16.)/255.,fract(t*16.),0.,1.); return; }
  { vec4 z=texelFetch(Z,ivec2(gl_FragCoord.xy/PRE.y),0); if (z.x<.01) return; t=(z.x*255.+z.y)/16.; }
  for (int c=0;c<118;c++) {
    vec3 P=ph==0?ro+rd*t:ph==1?p+k*(m>9.5&&m<10.5?.02:.006):ph==2?p+n*a:p+n*.012+L*a;
    vec2 h=map(P);
    if (ph==0) { if (h.x<.0022||i>70&&h.x<.012) { m=h.y; p=P; ph=1; i=0; k=.5773*vec3(1,-1,-1); continue; } if (i>70||t>tm) return; t+=h.x*.82; i++; }
    else if (ph==1) { n+=k*h.x; i++; if (i==1) k=.5773*vec3(-1,-1,1); else if (i==2) k=.5773*vec3(-1,1,-1); else if (i==3) k=vec3(.5773); else { n=normalize(n); ph=2; i=1; a=.035; } }
    else if (ph==2) { ao+=w*(a-h.x); w*=.55; i++; a=.035*float(i*i); if (i>4) { ph=3; i=0; a=.05; if (dot(n,L)<-.25) { sh=0.; break; } } }
    else { sh=min(sh,.5+.5*h.x/(.17*a+.004)); a+=clamp(h.x,.05,.32); i++; if (sh<=0.||a>2.3||i>13) break; }
  }
  if (ph<3) return; sh=clamp(sh,0.,1.); sh=sh*sh*(3.-2.*sh); ao=clamp(1.-1.9*ao,0.,1.); if (m<1.2) ao=mix(ao,1.,.45*KID+.15*SEX*(1.-OLD));
  vec3 q=toHead(p); float x=abs(q.x); vec3 s=vec3(x,q.yz); vec3 b=p-vec3(0,BUP,0);
  float nl=dot(n,L), nv=max(dot(n,V),0.), hv=max(dot(n,normalize(L+V)),0.);
  vec3 col=vec3(.5); float spec=.05, gl=14., fine=.35, wrap=.15; vec3 nh=n; vec2 dir; vec3 fall=normalize(vec3(0,-1.,0)-n*dot(vec3(0,-1.,0),n)); 
  vec3 sss=vec3(0); int M=int(m+.01); bool skinny=M==1; bool hand=m>1.2&&m<1.8;
  if (skinny) {
    col=skinC; spec=.16; gl=20.; wrap=.30; sss=vec3(.18,.03,-.02)*smoothstep(.02,.35,skinC.g);
    if (!hand) { 
      vec3 e=eyeL(s); float hw=.158*ES, tt=e.x/hw; vec2 Ld=lids(tt)*ES; float my=q.y-mouthY(q.x), tx=x/MW; float bl=.55+.45*SEX*0.+.35*KID;
      float red=.55*gs(s-vec3(.40*W,-.36,.62),.24)*(1.+.9*KID)+.75*gs(q-vec3(0,NL,NP),.16)+.35*gs(s-vec3(.74,-.1,-.1),.2)+.25*gs(q-vec3(0,CY+.1,CZ+.1),.15); red*=(1.-.75*ILL)*(1.-.35*smoothstep(.6,1.,KID)); red*=1.+.5*SWEAT;
      col=mix(col,col*vec3(1.10,.64,.56),clamp(red*.70,0.,1.));
      col=mix(col,col*vec3(.86,.96,.80),.35*smoothstep(.2,.6,STUB)*0.);
      col=mix(col,vec3(dot(col,vec3(.3,.5,.2)))*vec3(1.02,1.04,.84),.55*ILL);
      float sock=gs(s-vec3(EX-.02,EY-.05,.80),.19); col*=mix(vec3(1),vec3(.82,.66,.62),sock*(.20*(1.-KID)+.45*OLD+.75*ILL)); col=mix(col,col*vec3(.72,.60,.70),ILL*.8*gs(vec3(e.x*.7,e.y+.12,0.),.07)*step(0.,e.z));
      // brown of a shaved chin
      if (STUB>.01) { float b=max(beardM(q),mouM(q)); col=mix(col,col*mix(vec3(.62,.62,.62),hairC*1.4+.15,.4),b*STUB*(.65+.35*vn(q*42.))); }
      // lips
      float ta=max(1.-tx*tx,0.); float up=(.030+.052*LU)*sqrt(ta)*(1.+.35*ln(x-.055,.05)-.28*ln(x,.03)), lo=(.036+.078*LL)*pow(ta,.6); float lm=smoothstep(.014,-.010,my-up-MO*.6)*smoothstep(.016,-.012,-my-lo-MO)*step(.45,q.z)*smoothstep(1.03,.94,tx); col=mix(col,lipC*(my>0.?.82:1.06),lm*.85); spec+=lm*.18;
      float slit=ln(my+MO*.3,.010+MO*.45)*smoothstep(1.10,.92,tx)*step(.5,q.z); col*=1.-.80*slit; if (MO>.02) { float te=smoothstep(MO*.5,.0,abs(my-MO*.12))*smoothstep(.8,.6,tx); col=mix(col,vec3(.72,.62,.46),te*step(0.,my-MO*.02)*.8*step(MARK,4.5)); fine=1.; }
      fine=max(fine,max(lm,slit)*.9);
      // lashes, the crease of the lid
      float open=smoothstep(1.12,.95,abs(tt))*step(0.,e.z); float la=ln(e.y-Ld.x-.004,.0135)*open; col=mix(col,vec3(.055,.03,.02),la*.92); col*=1.-.42*ln(e.y-Ld.y+.004,.010)*open; col*=1.-.45*ln(e.y-Ld.x-.052-.012*OLD,.012)*open*(1.-.4*KID);
      if (SEX<.5&&KID<.5&&OLD<.6) { float wx=e.x-hw*.98; col=mix(col,vec3(.06,.03,.02),.8*ln(e.y-Ld.x*0.-.012-wx*.45,.010)*smoothstep(-.02,.01,wx)*smoothstep(.05,.02,wx)*step(0.,e.z)); }
      fine=max(fine,smoothstep(1.5,1.1,abs(tt))*smoothstep(.17,.09,abs(e.y))*step(0.,e.z));
      // brows: hairs painted one by one
      { float bt=(x-.10)/.42; float by=browY(bt)+BASY*(q.x*PSIDE>0.?1.:-.4)*(.6+.4*sin(clamp(bt,0.,1.)*3.1)); float wd=BTH*(1.-.55*smoothstep(.45,1.05,bt))*smoothstep(-.12,.10,bt); float hz=vn(vec3((x+(q.y-by)*1.1)*62.,(q.y-by)*9.,seed+sign(q.x)*3.)); float bm=smoothstep(wd,wd*.35,abs(q.y-by)+min(.018,wd*.42)*(hz-.5))*smoothstep(1.12,.92,bt)*smoothstep(-.10,.02,bt)*step(.2,q.z); col=mix(col,browC*(.75+.5*hz),bm*(.88-.45*KID)); fine=max(fine,bm*.75); spec*=1.-bm; }
      // lines of age
      if (OLD>.02) { float l=0.; for (int i=0;i<3;i++) { float f=float(i); l+=ln(q.y-(.42+.125*f+.03*cos(q.x*5.+f)+BIN*.7+.012*sin(q.x*17.+seed*9.+f*2.)),.011)*smoothstep(.46-.05*f,.2,x)*step(.2,q.z); } vec3 c=s-vec3(EX+hw*1.25,EY,.6); for (int i=0;i<3;i++) { float f=float(i)-1.; l+=ln(c.y-f*.045-c.x*f*.65,.010)*smoothstep(-.01,.03,c.x)*smoothstep(.17,.06,c.x)*step(.0,q.z); }
        l+=.9*ln(x-.052-.10*(q.y-EY-.17),.011)*smoothstep(EY+.09,EY+.15,q.y)*smoothstep(EY+.33,EY+.24,q.y)*step(.5,q.z); float fy=clamp((NL-q.y)/(NL-MY+.12),0.,1.); l+=1.1*ln(x-(.17+.03*NW+.14*fy),.014)*smoothstep(NL+.05,NL-.03,q.y)*smoothstep(MY-.20,MY-.05,q.y)*step(.3,q.z);
        l+=.7*ln(e.y+LIDL*ES+.125-.3*e.x*e.x,.012)*smoothstep(1.1,.7,abs(tt))*step(0.,e.z); for (int i=0;i<4;i++) l+=.35*OLD*ln(x-.035-.06*float(i),.008)*smoothstep(.13,.08,my)*smoothstep(.03,.05,my)*step(.5,q.z); col*=1.-clamp(l,0.,1.)*.52*smoothstep(0.,.6,OLD); fine=max(fine,.5*clamp(l,0.,1.));
        col=mix(col,col*vec3(.80,.64,.50),smoothstep(.70,.82,vn(q*8.+seed))*smoothstep(.5,1.,OLD)*.6); }
      if (abs(MARK-1.)<.1) { vec3 mp=vec3(.30,-.42,.0); col=mix(col,vec3(.10,.045,.03),smoothstep(.034,.022,length(q.xy-mp.xy))*step(.2,q.z)); fine=max(fine,smoothstep(.08,.03,length(q.xy-mp.xy))); }
      if (abs(MARK-2.)<.1) { float sx=q.x-.36-.07*(q.y+.1); float sc=ln(sx,.016)*smoothstep(-.52,-.44,q.y)*smoothstep(.34,.26,q.y); col=mix(col,col*vec3(1.25,.92,.86)+.05,sc); col*=1.-.45*ln(sx-.022,.010)*step(.2,sc+ln(sx-.022,.01)*smoothstep(-.52,-.44,q.y)*smoothstep(.34,.26,q.y)); fine=max(fine,sc); }
      if (abs(MARK-3.)<.1) { float f=smoothstep(.66,.80,vn(q*27.+seed))*(gs(s-vec3(.30,-.25,.75),.32)+.5*gs(q-vec3(0,.4,.8),.35)); col=mix(col,col*vec3(.74,.48,.32),clamp(f,0.,1.)*.75); }
      if (abs(MARK-6.)<.1) col=mix(col,col*vec3(.86,.42,.42),smoothstep(.45,.55,vn(q*4.+seed)+.6*gs(q-vec3(-.42,.0,.5),.3)-.35)*step(q.x,.1)*.7);
      if (PNT>.5) { int k=int(PNT+.5); float w=.75+.5*vn(q*19.+seed), m0=0.; 
        if (k==1) m0=max(ln(q.y+.17+.05*x,.052),0.)*smoothstep(.62,.52,x)*step(.25,q.z);                          // a stripe over nose and cheeks
        else if (k==2) m0=smoothstep(.062,.040,abs(x-EX+.02*(q.y))*(1.+.8*smoothstep(-.1,-.55,q.y)))*smoothstep(-.56,-.46,q.y)*smoothstep(.56,.40,q.y)*step(.1,q.z);   // down through the eyes
        else if (k==4) { vec2 g=q.xy-vec2(0,.47); float a=atan(g.x,g.y), rr=length(g); m0=smoothstep(.012,-.006,rr-(.060+.075*pow(abs(cos(a*4.)),5.)*(.6+.4*step(.7,abs(cos(a*2.))))))*step(.3,q.z); }  // a star on the brow
        else if (k==5) { float u=min(x,abs(x-.095)); m0=smoothstep(.026,.014,u)*smoothstep(CY-.10,CY+.02,q.y)*smoothstep(MY-.09,MY-.15,q.y)*step(.3,q.z); }   // three lines on the chin
        if (k==3) { float sd=q.x*PSIDE; float f=smoothstep(.20,.46,vn(q*4.2+seed)*.55+1.05*gs(vec3(sd-.50,q.y+.22,(q.z-.45)*.7),.56)-.10); col=mix(col,mix(vec3(.62,.24,.17),vec3(.30,.075,.05),smoothstep(.35,.75,vn(q*vec3(16.,9.,16.)+3.))),f*.92); spec+=f*.20; fine=max(fine,f*.6); }  // an old burn
        else { m0=clamp(m0*w*1.25,0.,1.); col=mix(col,pntC*(.85+.3*vn(q*30.)),m0*.90); fine=max(fine,m0*.8); } }
      if (SOOT>.01) col=mix(col,vec3(.05,.04,.035),SOOT*smoothstep(.52,.70,vn(q*4.5+seed*5.)*.7+vn(q*11.)*.3)*.62);
      if (WOUND>.01) { float yy=q.y-.42-.20*q.x; float band=0.; vec3 g=vec3(-.40,-.28,.0); float ct=ln((q.x-g.x)-.5*(q.y-g.y),.020)*smoothstep(.17,.10,abs(q.y-g.y))*step(.2,q.z); col=mix(col,vec3(.30,.02,.015),ct*WOUND); col=mix(col,col*vec3(.75,.55,.70),WOUND*.6*gs(q-vec3(-EX,EY-.10,.75),.16)); fine=max(fine,ct); }
      if (TEAR>.01) { float tr=ln(x-EX-.02+.02*sin(q.y*14.),.012)*smoothstep(-.58,-.50,q.y)*smoothstep(-.08,-.14,q.y)*step(.3,q.z); spec+=tr*1.6; col=mix(col,col*1.18+.04,tr*.7); }
      if (SWEAT>.01||ILL>.3) spec+=.10*max(SWEAT,ILL);
    } else { col*=vec3(1.0,.88,.82); fine=.45; }
  } else if (M==2) {
    float sg=q.x<0.?-1.:1.; vec3 c=eyeC(); vec3 e=(q-vec3(sg*c.x,c.yz))/(.135*ES); vec2 g=vec2(GX-sg*.05,GY); vec2 d=e.xy-g; float r=length(d*vec2(1.,1.)); float ir=.455+.05*KID+.03*SEX;
    col=mix(vec3(.50,.44,.355),vec3(.46,.24,.18),.55*smoothstep(.35,1.,abs(e.x))); col=mix(col,vec3(.62,.52,.30),.5*ILL); float an=atan(d.y,d.x);
    vec3 ic=irisC*(.62+.8*vn(vec3(an*5.,r*3.,seed))); ic*=.75+.95*smoothstep(.15,-.35,d.y)*smoothstep(ir,ir*.4,r)+.2; ic=mix(ic,ic*.22,smoothstep(ir*.72,ir,r)); col=mix(col,ic,smoothstep(ir+.03,ir-.03,r)); col=mix(col,vec3(.012,.008,.008),smoothstep(.215,.165,r));
    // the shadow the upper lid throws, the wet line below
    vec3 le=eyeL(s); vec2 Ld=lids(le.x/(.158*ES))*ES; col*=mix(.22,1.,smoothstep(.0,.052,Ld.x-le.y)); col*=mix(.72,1.,smoothstep(0.,.02,le.y-Ld.y)); 
    vec2 k=e.xy-vec2(-.17,.20)-g*.55; float cl=smoothstep(.105,.055,length(k)); o1=vec4(.5,.5,1.,1.);
    vec3 z=col*(vec3(1.25,1.12,.95)*(.42+.62*max(nl,0.)*mix(.5,1.,sh))+vec3(.18,.22,.27)*.7); z=mix(z,vec3(1.05,1.,.9),cl*(.92-.5*ILL)); z+=vec3(.10,.09,.08)*smoothstep(.14,.0,length(e.xy-g*.8-vec2(.18,-.22)))*.8;
    if (STONE>.5) z=vec3(.42,.38,.32)*(.35+.7*max(nl,0.)); o0=vec4(sqrt(clamp(z,0.,1.)),1.); o1=vec4(.5,.5,1.,m/20.); return;
  } else if (M==3||M==4) {
    float hn=M==3?hairN(q):vn(q*vec3(22.,6.,22.)+seed); col=hairC*(M==4?vec3(1.05,.92,.85):vec3(1)); col*=.55+.95*hn; float gy=smoothstep(GREY*1.05,GREY*1.05-.35,1.-hn*.55-.25*vn(q*1.4+seed)-.2*vn(vec3(atan(q.x,q.z)*14.,q.y,seed))+(M==4?-.12:0.)); col=mix(col,vec3(.50,.48,.45)*(.65+.6*hn),gy*step(.01,GREY)); spec=.0; fine=.5; wrap=.22;
    vec3 fl=M==4?vec3(q.x*.6,-1.,.3):mix(vec3(q.x*.5,-1.,q.z*.2),vec3(q.x*.4,-.15,-1.),HP); fl=unHead(fl); fall=normalize(fl-n*dot(fl,n)); float th=dot(fall,normalize(L+V)); col+=hairC*pow(max(1.-th*th,0.),26.)*(.9+.9*hn)*max(nl+.25,0.)*sh*(1.-.6*HC)*(1.-GREY*.3)*.55+vec3(.05)*pow(max(1.-th*th,0.),40.)*max(nl,0.)*sh;
  } else if (M==5||M==6||M==16) { col=M==5?clA:M==6?clB:hatC; col*=.86+.3*vn(b*vec3(9.,2.,9.)+seed)+.06*sin(b.x*90.)*sin(b.y*90.); col+=col*pow(1.-nv,2.5)*.5; 
    if (M==16&&HG>3.5&&HG<4.5&&CLOSE>.5) { float rr=length(q.xz); col*=.78+.34*sin(rr*62.)*.5+.2*vn(q*20.); }
    if (M==5&&(CL>8.5&&CL<9.5||RANKG>.5&&CL<2.5&&CL>.5)) { vec2 g=vec2(b.x*3.2,b.y*3.2+.5*mod(floor(b.x*3.2),2.)); vec2 f=fract(g)-.5; float k=smoothstep(.30,.24,length(f)+.10*cos(atan(f.y,f.x)*5.)); col=mix(col,mix(col*1.7+.02,vec3(.55,.36,.10),step(8.5,CL)),k*.55); } }
  else if (M==7) { col=vec3(.70,.64,.52)*(.92+.16*vn(b*vec3(7.,3.,7.))); wrap=.25; if (CL>8.5&&CL<9.5&&b.y<-1.45&&PR!=5.) { vec2 g=vec2(atan(b.x,b.z+.2)*5.,b.y*4.2); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; col=mix(col,vec3(.035,.025,.02),smoothstep(.13,.09,length(f*vec2(1.6,.8)))); } if (WOUND>.5&&q.y>.2&&q.y<.8) { float st=smoothstep(.17,.04,length(vec2(q.x*PSIDE+.20,(q.y-.47)*1.5))+.05*(vn(q*14.)-.5))*step(.2,q.z); col=mix(col,vec3(.27,.018,.012),st*.9); } }
  else if (M==8) { vec3 r=reflect(rd,n); col=vec3(.20,.21,.22)*(.8+.4*vn(b*7.)); spec=1.05; gl=34.; col+=vec3(.42,.40,.36)*smoothstep(.1,.9,r.y*.6-r.x*.5+.1)*.55+vec3(.20,.15,.09)*smoothstep(.0,-.8,r.y)*.4; }
  else if (M==9) { vec3 r=reflect(rd,n); col=vec3(.42,.25,.055); spec=1.2; gl=26.; col+=vec3(.55,.36,.10)*smoothstep(.0,.9,r.y*.6-r.x*.5+.1)*.8; if (GILD>1.5) col*=1.05; }
  else if (M==10) { float f=vn(b*vec3(24.,11.,24.)); col=mix(vec3(.10,.055,.028),vec3(.36,.22,.12),f*f*1.5); if (CLOSE>.5) col=mix(col,vec3(.24,.23,.22)*(.4+1.3*f),.8); wrap=.3; fine=.5; }
  else if (M==11) { col=vec3(.20,.095,.042)*(.75+.5*vn(b*6.+seed)); spec=.22; gl=16.; }
  else if (M==12) { col=vec3(.30,.165,.075)*(.7+.6*vn(b*vec3(22.,3.,22.))); spec=.15; }
  else if (M==13) { vec2 g=vec2(atan(b.x,b.z+.3)*17.,b.y*17.); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float r=length(f); col=vec3(.17,.18,.19)*(.45+1.5*smoothstep(.20,.08,abs(r-.32))); spec=.7; gl=16.; n=normalize(n+.35*vec3(f,0.)); nl=dot(n,L); hv=max(dot(n,normalize(L+V)),0.); }
  else if (M==14) { col=(PR>12.5?vec3(.52,.36,.11):vec3(.13,.21,.06))*(.7+.7*vn(b*9.)); }
  else if (M==15) { col=vec3(.040,.036,.040); spec=.55; gl=30.; vec3 r=reflect(rd,n); col+=vec3(.16,.18,.22)*smoothstep(.15,.9,r.y*.6-r.x*.5+.1); }
  else if (M==18) { col=pntC; }
  else if (M==17) { col=vec3(.62,.52,.34)*(.75+.35*sin(b.z*160.)); }
  else if (M==19) { col=vec3(.24,.05,.035)*(.8+.4*vn(b*8.)); spec=.2; }
  // light: a warm window high on the left, a cool room, warm bounce from below
  vec3 key=vec3(1.62,1.42,1.13), room=vec3(.22,.25,.30), bnc=vec3(.34,.21,.12); vec3 df=smoothstep(-wrap-sss,vec3(1.),vec3(nl)); df*=mix(vec3(sh),vec3(1),skinny?vec3(.12,.03,.02):vec3(.04)); 
  vec3 lt=key*df*mix(.62,1.,ao)+room*(.42+.40*max(dot(n,F),0.)+.18*n.y)*ao+bnc*max(.25-.75*n.y,0.)*ao*.75; 
  vec3 z=col*lt; if (skinny) z+=skinC*vec3(.26,.10,.05)*(1.-ao)*.30; z+=spec*key*pow(hv,gl)*max(nl,0.)*sh*.55; z+=vec3(.20,.22,.24)*pow(1.-nv,4.)*ao*(skinny?.16:.10);
  if (STONE>.5) { float g=.40+.07*vn(p*5.)+.05*vn(p*24.); g*=M==3||M==4?.94:M==9?1.06:1.; if (skinny) { vec3 e=eyeL(s); float bt=(x-.10)/.42; g*=1.-.35*ln(e.y-lids(e.x/(.158*ES)).x*ES,.012)*step(abs(e.x),.16*ES)*step(0.,e.z)*step(0.,q.z); g*=1.-.5*ln(q.y-mouthY(q.x),.010)*smoothstep(1.1,.9,x/MW)*step(.5,q.z); } z=vec3(1.0,.93,.80)*g*(vec3(1.35,1.28,1.12)*max(nl*.8+.2,0.)*mix(.25,1.,sh)+vec3(.30,.33,.38)*ao*(.7+.3*n.y))*mix(.55,1.,ao); z=mix(z,z*vec3(.80,.88,.66),.45*smoothstep(.55,.75,vn(p*3.+seed))*step(0.,.3-n.y)); }
  if (M==18) z=pntC*(1.15+.35*nv)+.10; z=z/(1.+.22*z); 
  // strokes run round the form; hair along its fall
  vec3 T=M==3||M==4?fall:M==5||M==6||M==7||M==16?normalize(fall+.25*cross(n,fall)):cross(n,V); T=mix(T,normalize(cross(n,V)+1e-4)*sign(dot(cross(n,V),T)+1e-5),smoothstep(.62,.30,nv)); T.xz=rot(-byaw)*T.xz; float an=atan(T.y,T.x); if (length(T.xy)<.12) an=2.4;
  if (M==18||M==15&&EYEW>.5) fine=1.; o0=vec4(sqrt(clamp(z,0.,1.)),1.); o1=vec4(.5+.5*cos(2.*an),.5+.5*sin(2.*an),fine,(m+.35*fract(t*3.))/20.);
}`;
export const PAINT =
  HEAD +
  `
uniform sampler2D A, D; uniform vec4 P; out vec4 o;   // P: fine 0..1 (small pictures are painted broader), stroke strength, base of the mip, craquelure
vec3 at(vec2 u,float l){ return textureLod(A,u,l).rgb; }
float H, FG, SK;
vec3 layer(vec3 c,vec2 px,float cell,float len,float wid,float lod,float seedv,float gate,float jit){
  vec2 g=px/cell, id=floor(g);
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) { vec2 k=id+vec2(i,j); float r=h21(k+seedv*17.), r2=h21(k*1.7+seedv*31.+5.), r3=h21(k*2.3+seedv*11.+9.); vec2 ctr=(k+.5+(vec2(r,r2)-.5)*.9)*cell; vec2 u=ctr/R; vec4 d=textureLod(D,u,1.); vec2 e=d.xy*2.-1.; float a=.5*atan(e.y,e.x)+(r3-.5)*.55; vec2 q=px-ctr; q=vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a)); q.y+=.10*q.x*q.x/(len*cell)*(r-.5)*4.; q/=vec2(len,wid)*cell*(.75+.5*r2);
    float s=length(vec2(max(abs(q.x)-.45,0.)/.55,q.y)); if (s>1.) continue; float ca=textureLod(D,u,0.).a*20.; float same=abs(step(.2,ca)-FG)>.5?.2:abs(floor(ca+.05)-SK)>.75?.28:1.; float br=vn2(vec2(q.x*1.6+r*50.,q.y*6.5+r2*40.)); float al=smoothstep(1.,.62,s+.35*(br-.5)); 
    al*=same; vec3 f=at(u,lod); float df=length(f-at(u,lod+2.4)); al*=mix(1.,smoothstep(.02,.11,df),gate); f*=1.+(r3-.5)*jit+(br-.5)*jit*1.1; f+=(vec3(r,r2,r3)-.5)*jit*.16; c=mix(c,f,al*P.y); H=mix(H,br*.8+.4*(1.-abs(q.y)),al*.8); }
  return c; }
void main(){
  vec2 px=gl_FragCoord.xy, uv=px/R; float S=R.y; H=.5; vec4 d=texture(D,uv); float sk=d.a*20.; float b=P.z; bool isBg=d.a<.01; FG=isBg?0.:1.; SK=floor(sk+.05);
  bool soft=sk>.9&&sk<2.; float jit=soft?mix(.055,.030,max(SEX*(1.-OLD),KID)):isBg?.16:.14;
  vec3 c=at(uv,b+3.2);
  c=layer(c,px,S*.040,1.7,.62,b+2.6,1.+seed,0.,jit);
  c=layer(c,px,S*.022,1.8,.55,b+1.5,2.+seed,soft?0.:.35,jit);
  c=layer(c,px,S*.0115,1.9,.52,b+.55,3.+seed,.75,jit*.8);
  vec3 sharp=at(uv,b); float fi=textureLod(D,uv,1.5).b; c=mix(c,sharp,clamp(P.x*(.30+fi*.95),0.,.96));
  // ink where one thing stops and another begins
  { float w=S*.0022+.35; float e=0.; for (int i=0;i<4;i++) { vec2 k=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); float a=texture(D,uv+k*w/R).a*20.; e+=step(.75,abs(floor(a+.05)-floor(sk+.05))); } c*=1.-.30*min(e*.5,1.)*mix(1.,.6,step(S,130.)); }
  // relief of the paint, the grain of the panel, old varnish
  float hx=dFdx(H), hy=dFdy(H); c*=1.+clamp((hy-hx)*.20,-.09,.09)*P.y; 
  float gr=vn2(px*vec2(.9,.9))-.5; c*=1.+gr*.035;
  if (P.w>.01) { vec2 k=uv*vec2(26.,17.)+vn2(uv*14.+seed)*1.2; vec2 i=floor(k), f=fract(k); float m1=9., m2=9.; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 g=vec2(x,y); vec2 o_=vec2(h21(i+g+seed*9.),h21(i+g+7.7)); float q=length(g+o_-f); if (q<m1) { m2=m1; m1=q; } else m2=min(m2,q); } float cr=smoothstep(.05,.0,m2-m1)*smoothstep(.45,.85,vn2(uv*3.+4.+seed)); c*=1.-.07*cr*P.w; }
  c=mix(c,c*vec3(1.05,1.,.87),.5); float vg=length((uv-.5)*vec2(1.,1.)); c*=1.-.26*smoothstep(.42,.74,vg);
  if (FADE>.01) { float l=dot(c,vec3(.3,.55,.15)); c=mix(c,mix(vec3(.30,.235,.16),vec3(.86,.77,.60),l),FADE*.85); }
  c=(c-.5)*1.06+.5; o=vec4(clamp(mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.10)*1.05,0.,1.),1.);
}`;
