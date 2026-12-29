import { N, HALF } from '../sim/piece.js';
// ============================================================================================
// SHARED DRAWING PARTS. For soldiers.js, siege.js and fx.js (and everything else in view/).
//
// U          every shared uniform. Read U.uTime.value (seconds), U.uNight.value (0 day .. 1 night), U.uWet.value (rain).
// mat(defs, opts)   a material with our light: sun or moon with shadow, sky light, torches, mist, rain. Always use it for solid things.
//     defs   shader switches: SOLID is what you get with {}. LEAF, CLOTH, BLADE, GROUND, WATER, KIT are the stage's own.
//     opts   {head, vert, frag, side, a2c}
//        head  GLSL put before the vertex main: your own `in vec4 iA;` attributes and functions.
//        vert  GLSL run in the vertex main. Change `p` (vec3 position) and `n` (vec3 normal), both in the mesh's own space;
//              `vC` (vec3 colour, starts as the vertex colour), `vS` (float seed 0..1), `vD` (float damage 0..1), `vE` (vec3 glow added).
//        frag  GLSL run in the fragment main after the surface is read. Change `a` (vec3 colour), `N`, `gloss`, `em` (vec3 glow).
//     m.depth  is made for you: the same shape for the shadow picture.
// Geometry needs: position, normal, uv (vec2, in tiles; zero = worked out from position), color (vec3, linear), mt (float surface).
//     mt: 0 plain, 1 planks, 2 thatch, 3 plaster, 4 stone, 5 roof tiles, 6 cloth, 7 leaves, 8 soil, 9 metal, 10 rock, 11 lit window, 12 bark, 13 skin.
//     part(), M() (merge), bx, cy, rod, lathe ... in models.js make such geometry. part(geo, '#rrggbb|mt', [pos], [rot], scale).
// THREE.InstancedMesh works (instanceMatrix), and so does an InstancedBufferGeometry with your own attributes plus opts.head / vert.
// Shadows:   set mesh.cast = 2 for things that move (redrawn each frame), mesh.cast = 1 for things that stand still.
//            Without cast there is no shadow. mesh.frustumCulled = false for instanced things.
// Lights:    lamps.moving.push({x, y, z, k}) each frame before stage.draw (it is emptied after). k = strength, a torch is 1, a big fire 2.5.
//            At most 24 moving ones are used, the nearest to the view. They light everything for real, also the mist.
// Sprites:   new Sprites(scene, cap, order): put(x, y, z, size, kind, seed 0..1, r, g, b, alpha) then end() once a frame.
//            kind 0 glow (adds light), 1 flame, 2 smoke or dust (lit by sun and fires), 3 spark / drop (small hard dot).
// height:    use world.height(p) for the ground.
// ============================================================================================
import * as THREE from 'three';
import { fog } from './seen.js';
const T = (v) => ({ value: v }),
  V = (...a) => T(new THREE.Vector3(...a));
export const NT = 96,
  NM = 24,
  SMAP = 4096,
  DMAP = 2048; // torches in all, moving ones among them (the last rows), shadow picture sizes
export const U = {
  uTime: T(0),
  uNight: T(0),
  uWet: T(0),
  uSun: V(0, 1, 0),
  uSunC: V(1, 1, 1),
  uSkyA: V(),
  uGndA: V(),
  uZen: V(),
  uHor: V(),
  uHazeS: V(),
  uCloudK: T(1),
  uNa: T(null),
  uPaint: T(null),
  uLeaf: T(null),
  uSig: T(null),
  uMistMap: T(null),
  uSh: T(null),
  uShM: T(new THREE.Matrix4()),
  uShD: T(null),
  uShMD: T(new THREE.Matrix4()),
  uDyn: T(0),
  uGrid: T(null),
  uPolar: T(null),
  uGlow: T(null),
  uT: T(Array.from({ length: NT }, () => new THREE.Vector4(0, -99, 0, 0))),
  uMask: T(null),
  uMask2: T(null),
  uMask3: T(null),
  uGA: T(null),
  uGB: T(null),
  uGC: T(null),
  uGD: T(null),
  uZone: T(null),
  uReg: T(null),
  uClime: T(null), // the big land: uReg frost stone horse star, uClime crown ember fen sea (view/sea_look.js)
  uCoast: T(null), // the big land: r tiles to the shore, g ice
  uBig: T(0),
  uL: T(new THREE.Vector4(HALF, N, 1 / N, 0)),
  uGO: T(new THREE.Vector2(0, 0)),
  uMap: T(0),
  uFog: T(null), // the hidden map: r hidden, g in sight (fog_view.js)
  uFogP: T(new THREE.Vector4(0, 0, 0, 16)), // on, half the land, 1 / its size, tiles a dot
  uSnow: T(0),
  uAut: T(0),
  uBare: T(0),
  uSpring: T(0),
  uMoon: T(0),
  uCrop: T(new THREE.Vector4(0.8, 0.2, 0, 0)),
  uPtr: T(new THREE.Vector4(0, 0, 0, 0)),
  uFight: T(new THREE.Vector4(0, 0, 10, 0)),
  uFightE: T(new THREE.Vector4(0, 20, 20, 0)),
  uFocus: V(),
  uCutK: T(0),
  uAge: T(new THREE.Vector4(1.12, 1, 1, 1)), // the age: saturation, contrast, haze, how much of the brush is seen (render.js set_age)
  uTint: V(1, 1, 1),
  // the rest of the look of an age, all set by age_look.js: the look before and the ring in which it changes (middle, radius, on), the air (colour, how thick), flash and aurora,
  // the colour of lamps (a = how far from fire; two kinds stand side by side) and the old heart of the city, where fire stays fire (middle, radius)
  uAge2: T(new THREE.Vector4(1.12, 1, 1, 1)),
  uTint2: V(1, 1, 1),
  uTurn: T(new THREE.Vector4(0, 0, 0, 0)),
  uAir: T(new THREE.Vector4(1, 1, 1, 0)),
  uShine: T(new THREE.Vector2(0, 0)),
  uLamp: T(new THREE.Vector4(1, 0.47, 0.13, 0)),
  uLampB: V(1, 0.47, 0.13),
  uHeart: V(0, 0, -9),
  uBurn: T(Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0))), // burnt land: middle, radius, how fresh; the first empty one ends the list (sky_view.js)
  uBrush: T(new THREE.Vector4(0, 0, 0, 0)),
  uGhost: T(new THREE.Vector4(0.5, 1, 0.55, 1)),
  pTile: T([2, 4, 4, 4, 4, 4, 2, 2.6, 4, 2, 4, 2, 2, 2, 4, 4]),
  uPal: T(Array.from({ length: 32 }, () => new THREE.Vector3(1, 1, 1))),
};
export const lamps = { still: [], moving: [] };

export const DECL = `precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uTime,uNight,uWet,uCutK,uDyn,uCloudK,uMap,uSnow,uAut,uBare,uSpring,uMoon,uBig; uniform vec3 uTint,uTint2,uLampB,uHeart; uniform vec2 uShine; uniform vec4 uAge,uAge2,uTurn,uAir,uLamp,uL,uCrop,uPtr,uFight,uFightE; uniform vec2 uGO; uniform vec3 uSun,uSunC,uSkyA,uGndA,uZen,uHor,uHazeS,uFocus; uniform sampler2D uNa,uLeaf,uSig,uMistMap,uGrid,uPolar,uGlow,uMask,uMask2,uMask3,uGA,uGB,uGC,uGD,uZone,uReg,uClime,uCoast; uniform sampler2DArray uPaint; uniform sampler2DShadow uSh,uShD; uniform mat4 uShM,uShMD; uniform vec4 uT[${NT}],uBrush,uGhost; uniform float pTile[16]; uniform vec3 uPal[32];`;
// smoke, dust and steam: torn cloth of noise, lit from the side the sun or moon is on, with its own shade, and warm where a fire is near. q -1..1, s seed, er 0 thick .. 1 torn thin, l the light's way on the picture, g the glow of fires
export const SMOKE = `
vec4 smoke(vec2 q,float s,vec3 c,float al,float er,vec2 l,float g){ al=min(1.,al*1.45); float r2=dot(q,q); if(r2>1.) return vec4(0.); float t=uTime*.010,r=sqrt(r2); vec2 u=q+(texture(uNa,q*.075+s*7.+vec2(t*.6,-t)).rg-.5)*1.5,u1=u+l*.34,o=s*3.1+vec2(0.,-t*1.7); float fine=texture(uNa,u*.43+s*5.3).r*.38,d=1.-r2*.95+(texture(uNa,u*.17+o).g*.62+fine-.60)*3.; float f=smoothstep(er*.55,er*.55+.95,d)*smoothstep(1.,.72,r); if(f*al<.004) return vec4(0.); vec2 q1=q+l*.34; float d1=1.-dot(q1,q1)*.95+(texture(uNa,u1*.17+o).g*.62+.19-.60)*3.; float lit=clamp(.42+(d-d1)*.62+dot(q,l)*.30,0.,1.); lit*=lit*(1.6-.6*lit); vec3 L=uSkyA*(.62+.30*lit)+uSunC*(.05+.46*lit)*mix(1.,.55,uNight)+vec3(1.,.40,.10)*g*(1.25-.5*lit); f=f*al; return vec4(c*L*f,f); }`;
export const SMOKEV = `vec2 turned(vec3 d,float a){ vec2 v=(viewMatrix*vec4(d,0.)).xy; float c=cos(a),s=sin(a); return vec2(c*v.x+s*v.y,-s*v.x+c*v.y); } float warmth(vec3 w){ vec2 g=(w.xz-uGO+64.)/128.; return g.x<0.||g.y<0.||g.x>1.||g.y>1.?0.:textureLod(uGlow,g,0.).r*uNight*1.5*exp(-max(w.y-2.,0.)*.16); }`;
export const SKY = `
vec3 skyCol(vec3 d,float cl){ float y=max(d.y,0.); float s=max(dot(d,uSun),0.); vec3 c=mix(uHor,uZen,1.-exp(-y*3.2)); c+=uHazeS*(pow(s,5.)*.55+pow(s,28.)*.6)*(1.-y*.5);
  if(cl>.5&&d.y>.005){ vec2 q=d.xz/(d.y+.14); float n=texture(uNa,q*.045+uTime*.0008).r*.6+texture(uNa,q*.13-uTime*.0011).g*.28+texture(uNa,q*.37).b*.12; float k=smoothstep(.62-.20*uCloudK,.82-.18*uCloudK,n)*smoothstep(.0,.10,d.y); float under=smoothstep(.5,.78,n);
    vec3 lit=uHor*1.1+uHazeS*(.35+.9*pow(s,3.)); vec3 dk=mix(uZen,uHor,.35)*.62; c=mix(c,mix(lit,dk,under*.85),k*.85);
    if(uNight>.3){ vec2 g=floor(q*46.); float h=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5); vec2 f=fract(q*46.)-.5; c+=step(.985,h)*smoothstep(.22,.0,length(f))*(1.-k)*.5*vec3(.8,.9,1.2); float m=dot(d,uSun); c+=smoothstep(.9990,.9994,m)*vec3(1.6,1.9,2.4)*(1.-k*.6); } }
  return c; }
vec3 hazeCol(vec3 d){ float s=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.); return uHor*.86+uHazeS*(pow(s,3.)*.42); }`;
export const LIGHT = `
float cloudSh(vec2 p){
#ifdef VCLOUD
  return vCl;
#else
  if(uCloudK<=0.) return 1.;
#endif
  float n=texture(uNa,p*.0068+uTime*vec2(.0016,.0009)).r; return 1.-smoothstep(.50,.63,n)*.60*uCloudK; }
float shadow(vec3 P,vec3 N,float nl){ float tx=1./(length(vec3(uShM[0][0],uShM[1][0],uShM[2][0]))*${SMAP}.); vec3 off=P+N*max(.03+.07*(1.-nl),tx*(.7+1.9*(1.-nl))),q=(uShM*vec4(off,1.)).xyz; float r=1.; bool away=distance(P,cameraPosition)>24.; if(q.x>.002&&q.y>.002&&q.x<.998&&q.y<.998){ q.z-=.00022; const float S=${SMAP}.,px=1./S;
  if(away) r=.5*(texture(uSh,vec3(q.xy+px*vec2(-.55,.35),q.z))+texture(uSh,vec3(q.xy+px*vec2(.55,-.35),q.z))); else {
  vec2 uv=q.xy*S,b=floor(uv+.5); float s=uv.x+.5-b.x,t=uv.y+.5-b.y; b=(b-.5)*px;
  vec2 uw=vec2(3.-2.*s,1.+2.*s),vw=vec2(3.-2.*t,1.+2.*t),u=vec2((2.-s)/uw.x-1.,s/uw.y+1.)*px,v=vec2((2.-t)/vw.x-1.,t/vw.y+1.)*px;
  r=(uw.x*vw.x*texture(uSh,vec3(b+vec2(u.x,v.x),q.z))+uw.y*vw.x*texture(uSh,vec3(b+vec2(u.y,v.x),q.z))+uw.x*vw.y*texture(uSh,vec3(b+vec2(u.x,v.y),q.z))+uw.y*vw.y*texture(uSh,vec3(b+vec2(u.y,v.y),q.z)))/16.; } }
  if(uDyn>.5&&r>.01){ q=(uShMD*vec4(off,1.)).xyz; if(q.x>.002&&q.y>.002&&q.x<.998&&q.y<.998){ q.z-=.0004; const vec2 e=vec2(.6/${DMAP}.); if(away) r=min(r,texture(uShD,q)); else r=min(r,.5*(texture(uShD,vec3(q.xy+e*vec2(-.8,.5),q.z))+texture(uShD,vec3(q.xy+e*vec2(.8,-.5),q.z)))); } }
  return r; }
// real point lights: a map of 2-unit squares says which torches (up to 8) reach here; each is lit from its true direction. Standing ones have a round shadow
const float TR=7.5;
#if defined(MAN)||defined(FLAG)||defined(CLOTH)||defined(PROP)
const float DRAIN=.42;
#else
const float DRAIN=.86;
#endif
// lamps of the age at a spot: 0 = fire. The two kinds stand side by side
float newLamp(vec2 p){ return uLamp.a*smoothstep(uHeart.z,uHeart.z+2.,distance(p,uHeart.xy)); }
vec3 lampCol(vec2 p){ return mix(uLamp.rgb,uLampB,step(.5,fract(floor(p.x*.25)*.5+floor(p.y*.25)*.5))); }
vec3 torches(vec3 P,vec3 N,vec3 Vd,float wrap,float sp){ vec2 g=(P.xz-uGO+64.)*.5; if(uNight<.04||g.x<0.||g.y<0.||g.x>=64.||g.y>=64.) return vec3(0.); ivec2 c=ivec2(g); vec4 A=texelFetch(uGrid,ivec2(c.x*2,c.y),0)*255.; if(A.x>200.) return vec3(0.); vec4 B=texelFetch(uGrid,ivec2(c.x*2+1,c.y),0)*255.; vec3 o=vec3(0.);
  for(int k=0;k<8;k++){ float f=k<4?A[k]:B[k-4]; if(f>200.) break; int i=int(f+.5); vec4 L=uT[i]; vec3 d=L.xyz-P; float r2=dot(d,d); if(r2>TR*TR) continue; float r=sqrt(r2); d/=r; float w=1.-r2/(TR*TR); float at=L.w*w*w/(.60+r2*.55); if(at<.006) continue; float nl=clamp((dot(N,d)+wrap)/(1.+wrap),0.,1.); if(nl<=0.) continue;
    float sh=1.; if(i<${NT - NM}){ float an=atan(-d.x,-d.z)/6.2831853+.5; float hd=length(P.xz-L.xz); vec2 oc=texture(uPolar,vec2(an,(float(i)+.5)/${NT}.)).rg; float y=mix(L.y,P.y,clamp(oc.x/max(hd,.01),0.,1.)); sh=1.-smoothstep(.02,.7,hd-oc.x)*smoothstep(-.1,.2,oc.y-y); }
    vec3 cl=mix(vec3(1.,.37,.09),vec3(1.,.56,.20),smoothstep(.05,1.4,at)); if(uLamp.a>0.&&i<${NT - NM}) cl=mix(cl,lampCol(L.xz),newLamp(L.xz)); o+=cl*at*sh*(nl+sp*pow(max(dot(N,normalize(d+Vd)),0.),24.)); }
  return o; }
vec3 shade(vec3 a,vec3 N,vec3 P,float wrap,float gloss,float trans){ vec3 Vd=normalize(cameraPosition-P); float nl=dot(N,uSun),n1=clamp((nl+wrap)/(1.+wrap),0.,1.); float sh=(n1>0.||trans>0.)?shadow(P,N,max(nl,0.))*cloudSh(P.xz):0.;
  a*=1.-.28*uWet; vec3 a0=a; if(uMoon>0.){ float am=dot(a,vec3(.26,.60,.14)); a=mix(a,mix(a,vec3(am),DRAIN)*vec3(.80,.95,1.22)/(1.+2.0*am),uMoon); } gloss+=uWet*(.10+.35*max(N.y,0.)); float up=N.y*.5+.5; vec3 amb=mix(uGndA,uSkyA,up); float facing=max(dot(N,normalize(vec3(-uSun.x,.25,-uSun.z))),0.); amb+=uSunC*vec3(.055,.045,.035)*(facing*.8+.35*(1.-up));
  float sp=gloss*pow(max(dot(N,normalize(uSun+Vd)),0.),mix(18.,70.,min(gloss,1.))); vec3 c=a*(amb+uSunC*n1*sh)+uSunC*sp*sh*.7*step(0.,nl);
  if(trans>0.) c+=a*vec3(1.05,1.,.45)*uSunC*sh*trans*(pow(max(dot(-Vd,uSun),0.),3.)*.9+max(-nl,0.)*.45);
  float rim=1.-max(dot(N,Vd),0.); rim*=rim*rim; c+=a*uSkyA*rim*.55+uSkyA*uWet*rim*.18; return c+a0*torches(P,N,Vd,wrap+.12,gloss*2.)*uNight*(1.+.55*uMoon); }
vec3 shade(vec3 a,vec3 N,vec3 P,float wrap,float gloss,float trans,float self){ return shade(a,N,P,wrap,gloss,trans); }`;
// the greens of the open ground: the same in the painted picture of the land and beyond its edge. r = regions (highland, lake, deep forest, farmland), w = trees near. STRIPS: view/wild.js has the same sum for its hedges
export const GREENS = `
vec3 greens(vec2 p,vec4 n,vec4 n2,vec4 r,float w){ vec3 gr=mix(vec3(.046,.108,.044),vec3(.128,.182,.060),smoothstep(.28,.74,n.r*.62+n2.g*.38)); gr=mix(gr,vec3(.250,.215,.092),smoothstep(.55,.80,n.g*.8+n2.b*.2)*.42); gr=mix(gr,vec3(.050,.122,.052),smoothstep(.55,.72,n.b*.7+n2.r*.3)*.55);
  if(r.r+r.g+r.b+r.a<.01) return gr;
  gr=mix(gr,mix(vec3(.044,.086,.032),vec3(.092,.080,.036),smoothstep(.42,.70,n2.g*.6+n.b*.4)),r.b*.80); gr=mix(gr,mix(vec3(.046,.124,.062),vec3(.150,.196,.066),smoothstep(.42,.72,n.g*.5+n2.b*.5)),r.g*.70);
  vec4 he=textureLod(uNa,mat2(.8,.6,-.6,.8)*p*.0173+(n2.rg-.5)*.16+(n.gb-.5)*.05,0.);
  gr=mix(gr,mix(mix(vec3(.098,.116,.050),vec3(.176,.160,.082),smoothstep(.30,.70,n2.r*.5+he.b*.5)),vec3(.150,.082,.090),smoothstep(.40,.70,he.r*.45+he.g*.35+n2.g*.20)*.72),r.r*.88);
  if(r.a>.02){ float u=p.x*.94+p.y*.34+3.*sin(p.y*.05)+1.2*sin(p.x*.11),v=-p.x*.34+p.y*.94+3.*sin(p.x*.043)+1.2*sin(p.y*.13),J=floor(v/15.),a=u/24.+J*.37,I=floor(a),f=a-I,g=v/15.-J,h=fract(sin(I*12.9898+J*78.233)*437.585),e=min(min(f,1.-f)*24.,min(g,1.-g)*15.);
    vec3 c=h<.30?vec3(.120,.186,.058):h<.52?vec3(.178,.216,.060):h<.74?vec3(.300,.250,.098):h<.87?vec3(.158,.108,.062):vec3(.086,.150,.050); c*=.86+.28*n2.r+.10*sin((h<.5?g*15.:f*24.)*4.2)*step(.3,h); c=mix(vec3(.048,.074,.028),c,smoothstep(.55,1.15,e+(n2.b-.5)*.8)); gr=mix(gr,c,r.a*.78*(1.-smoothstep(.10,.42,w))); }
  return gr; }
// the ground of the eight kingdoms of the big land. a = frost stone horse star, b = crown ember fen sea, w = trees near
vec3 lands(vec2 p,vec4 n,vec4 n2,vec4 a,vec4 b,float w){ vec4 h=textureLod(uNa,mat2(.8,.6,-.6,.8)*p*.0173+(n2.rg-.5)*.16,0.); vec4 h2=textureLod(uNa,mat2(.6,.8,-.8,.6)*p*.0067+.37,0.); float m1=smoothstep(.32,.68,h.g*.35+n.r*.25+n2.g*.4),m2=smoothstep(.50,.70,h2.b*.45+h.b*.35+n.g*.2),m3=smoothstep(.48,.70,h.r*.55+n2.r*.45);
  vec3 fr=mix(mix(vec3(.088,.108,.082),vec3(.160,.165,.128),m1),vec3(.200,.196,.180),m3*.6);
  vec3 st=mix(mix(vec3(.105,.118,.082),vec3(.172,.170,.128),m1),vec3(.232,.222,.210),m2*.8); st=mix(st,vec3(.140,.082,.108),m3*.55);
  vec3 ho=mix(mix(vec3(.250,.215,.066),vec3(.365,.282,.095),m1),vec3(.185,.200,.056),m2*.40); ho=mix(ho,vec3(.300,.170,.060),m3*.30);
  float du=.5+.5*sin((p.x*.55+p.y*.95)*.62+6.*h.g+3.*n.g); vec3 sa=mix(mix(vec3(.330,.215,.105),vec3(.395,.292,.158),m1),vec3(.300,.160,.078),m2*.5)*(.90+.14*du);
  float u=p.x*.94+p.y*.34+3.*sin(p.y*.05)+1.2*sin(p.x*.11),v=-p.x*.34+p.y*.94+3.*sin(p.x*.043)+1.2*sin(p.y*.13),J=floor(v/15.),q=u/24.+J*.37,I=floor(q),f=q-I,g=v/15.-J,i=fract(sin(I*12.9898+J*78.233)*437.585),e=min(min(f,1.-f)*24.,min(g,1.-g)*15.);
  vec3 cr=i<.30?vec3(.098,.186,.050):i<.52?vec3(.170,.220,.058):i<.70?vec3(.330,.268,.090):i<.82?vec3(.168,.108,.062):vec3(.070,.150,.046); cr*=.86+.28*n2.r+.10*sin((i<.5?g*15.:f*24.)*4.2)*step(.3,i); cr=mix(vec3(.042,.076,.026),cr,smoothstep(.55,1.15,e+(n2.b-.5)*.8)); cr=mix(cr,mix(vec3(.060,.130,.042),vec3(.120,.185,.056),m1),smoothstep(.10,.42,w)*.9);
  vec3 em=mix(mix(vec3(.046,.040,.040),vec3(.098,.078,.064),m1),vec3(.165,.066,.036),m2*.62); em=mix(em,vec3(.092,.100,.036),m3*.45);
  vec3 fe=mix(mix(vec3(.022,.052,.028),vec3(.046,.084,.030),m1),vec3(.072,.066,.030),m2*.6);
  vec3 se=mix(mix(vec3(.098,.190,.078),vec3(.190,.245,.098),m1),vec3(.300,.262,.150),m2*.45);
  return fr*a.r+st*a.g+ho*a.b+sa*a.a+cr*b.r+em*b.g+fe*b.b+se*b.a; }`;
// things between the camera and what it looks at sink to a low stub (only when close to the ground)
export const CUT = `
float cut1(vec2 c,float base,float top,float rad,vec3 F,float K){ vec3 v=cameraPosition-F; float L=max(length(v.xz),.1); vec2 d=v.xz/L,r=c-F.xz; float al=dot(r,d),lat=abs(dot(r,vec2(-d.y,d.x))); float ln=F.y+max(al-rad,0.)*v.y/L; return K*smoothstep(rad*.6+.8,rad*.6+2.2,al)*(1.-smoothstep(L+rad+1.,L+rad+3.,al))*(1.-smoothstep(rad+1.6,rad+3.2+L*.06,lat))*smoothstep(ln-.2,ln+.6,base+top); }
float cutAt(vec2 c,float base,float top,float rad){ float q=uCutK>0.?cut1(c,base,top,rad,uFocus,uCutK):0.; if(uPtr.w>0.) q=max(q,cut1(c,base,top,rad,uPtr.xyz,uPtr.w)); return smoothstep(.42,.58,q); }`;

// the colour of the clouds: big soft heaps, lit from the side of the sun; from high up they turn into the bare paper of the map
export const FOG_GLSL = `uniform sampler2D uFog; uniform vec4 uFogP;
// paper seen from high up: turned against the axes and wide enough that no part of it comes twice on one picture; torn: how far out the drawn land ends
float paper(vec2 p){ return textureLod(uNa,mat2(.93,.37,-.37,.93)*p*.00083+.21,0.).r*.40+textureLod(uNa,mat2(.8,.6,-.6,.8)*p*.0021+.4,0.).g*.35+textureLod(uNa,mat2(.42,.91,-.91,.42)*p*.0063,1.).b*.25; }
float torn(vec2 p){ return max(abs(p.x),abs(p.y))+(textureLod(uNa,mat2(.93,.37,-.37,.93)*p*.0011+.63,0.).g-.5)*95.+(textureLod(uNa,mat2(.6,.8,-.8,.6)*p*.0047,0.).b-.5)*34.+(textureLod(uNa,mat2(.42,.91,-.91,.42)*p*.017,1.).r-.5)*13.; }
// its own sharpness, from the distance d: these are asked for inside branches, where the card cannot know it
vec4 fogNa(vec2 p,float k,vec2 t,float d){ return textureLod(uNa,p*k+t,max(0.,log2(d*k*.32))); }
float heap(vec2 p,float d){ vec2 t=uTime*vec2(.0009,.0005); return fogNa(p,.0051,t,d).r*.52+fogNa(p,.0137,-t,d).g*.30+fogNa(p,.041,t*2.,d).b*.18; }
vec3 fogCol(vec3 w){ vec2 p=w.xz,s=normalize(uSun.xz+vec2(.001))*5.; float d=distance(cameraPosition,w),h=heap(p,d),l=clamp(.5+(h-heap(p+s,d))*3.6+(h-.5)*.9,0.,1.); vec3 c=vec3(.60,.62,.66)*(uSkyA*(.62+.45*l)+uSunC*(.10+.42*l*l)*mix(1.,.6,uNight));
  if(uMap>0.){ float n=paper(p)*.72+fogNa(mat2(.6,.8,-.8,.6)*p,.027,vec2(0.),d).g*.18+mix(.05,fogNa(p,.11,vec2(0.),d).b*.10,smoothstep(420.,160.,d)),g=mix(.5,fogNa(p,.19,vec2(0.),d).r,smoothstep(420.,160.,d)); vec3 q=mix(vec3(.40,.33,.215),vec3(.52,.44,.30),n)*(.92+.16*g)*(uSkyA*.62+uSunC*.33+.08); c=mix(c,q,smoothstep(.05,.9,uMap)); }
  return c; }`;
const VS = (head, vert) => `${DECL} ${CUT}
uniform sampler2D uFog; uniform vec4 uFogP; out vec2 vFg;
#ifndef KIT
in float mt;
#endif
out float vCl,vGu; out vec4 vCm; out vec3 vW,vN,vC,vE; out vec2 vP,vUv; flat out float vM,vS; out float vH,vD,vLy;
#ifdef KIT
in vec4 sl0,col;
#if KIT==2
uniform vec4 uRow[200]; // what moves: its rows come with every order, forty at a time
#else
uniform highp sampler2D uKit;
#endif
 // sl: axis of u, axis of v (3: a model of the ages, its pictures stay as they are), colour slot, surface. A row of uKit: iA x y z yaw. iS size, shift of u. iK stone timber roof damage. iM middle x z, base y, top. iE pitch, seed, c1, c2
#if KIT==1&&!defined(GL_ANGLE_multi_draw)
uniform int uDraw;
#define gl_DrawID uDraw
#endif
#endif
#ifdef CLOTH
in vec4 iK,iL; // iK: hanging, seed, shape, sign. iL: colour 1, colour 2, piece base y, top
#endif
// a gust that runs over the land with the wind, 0..1: grass, crops, reeds and leaves lean with it, and the meadow shines where it passes
float gust(vec2 p){ float g=sin(p.x*.105-p.y*.03-uTime*.95+1.7*sin(p.y*.061+uTime*.17)+.8*sin(p.x*.031-p.y*.047)); g=g*.5+.5; return g*g*g; }
${head || ''}
void main(){ vec3 p=position,n=normal; vC=color;
#ifdef KIT
#if KIT==2
  int rw=gl_InstanceID*5; vec4 iA=uRow[rw],iS=uRow[rw+1],iK=uRow[rw+2],iM=uRow[rw+3],iE=uRow[rw+4];
#else
  int row=int(texelFetch(uKit,ivec2(gl_DrawID,0),0).x)+gl_InstanceID; ivec2 rw=ivec2(row%200*5,row/200+1); vec4 iA=texelFetch(uKit,rw,0),iS=texelFetch(uKit,rw+ivec2(1,0),0),iK=texelFetch(uKit,rw+ivec2(2,0),0),iM=texelFetch(uKit,rw+ivec2(3,0),0),iE=texelFetch(uKit,rw+ivec2(4,0),0);
#endif
  vC=col.rgb*4.; vec4 sl=floor(sl0*255.+.5); float mt=sl.w;
#endif
  vM=floor(mt+.5); vUv=uv; vS=0.; vH=0.; vD=0.; vE=vec3(0.); vLy=position.y; mat4 M=modelMatrix;
#ifdef USE_INSTANCING
  M=M*instanceMatrix; vS=fract(sin(dot(floor(instanceMatrix[3].xz*8.),vec2(12.99,78.23)))*4375.5);
#endif
${vert || ''}
#ifdef KIT
  { vS=mt>15.5?floor(mt+.5)+iE.y*.98:iE.y; vD=iK.w; if(sl.x<2.5){ vUv.x*=iS[int(sl.x)]; vUv.y*=iS[int(sl.y)]; vUv.x+=iS.w; } int k=int(sl.z+.5); if(k==1) vC*=uPal[int(iK.x+.5)]; else if(k==2) vC*=uPal[int(iK.y+.5)]; else if(k==3){ int r=int(iK.z+.5); vC*=uPal[r]; vM=r==11?2.:5.; } else if(k==4) vC*=uPal[int(iE.z+.5)]; else if(k==5) vC*=uPal[int(iE.w+.5)];
    p*=iS.xyz; n/=iS.xyz; if(iE.x!=0.){ float c=cos(iE.x),s=sin(iE.x); p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); } float c=cos(iA.w),s=sin(iA.w); p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z); p+=iA.xyz; vLy=p.y-iM.z;
#ifndef DEPTH
    float q=cutAt(iM.xy,iM.z,abs(iM.w),1.5); if(q>0.){ float b=iA.y-iM.z,y=p.y-iM.z; if(iM.w<0.) y=mix(y,.40+(y-b)*.1,q); else if(b>.9) p.xyz=mix(p,vec3(iM.x,iM.z-2.,iM.y),step(.5,q)); else y=mix(y,min(y,.38+max(y-.38,0.)*.04),q); if(iM.w<0.||b<=.9) p.y=iM.z+y; }
#endif
  }
#endif
#ifdef CLOTH
  { float hg=iK.x; float k=hg>.5?1.-uv.y:uv.x; float t=uTime*(hg>.5?1.7:4.2)*(1.+uWet*.5)+iK.y*30.; float a=(hg>.5?.10:.16)*k; float f=uv.x*(hg>.5?3.:7.)-uv.y*(hg>.5?5.:1.5); p.z+=a*sin(f-t)+a*.4*sin(f*2.1-t*1.7); float ds=a*cos(f-t)*(hg>.5?3.:7.); n=normalize(vec3(-ds,0.,1.)); if(hg<.5) p.y-=k*k*.12; vC=uPal[int(iL.x+.5)]; vE=uPal[int(iL.y+.5)]; vP=iK.zw; vS=iK.y; vH=.5+.5*sin(f-t); vLy=hg; }
#endif
  vec4 w=M*vec4(p,1.); n=mat3(M)*n;
#ifdef SWAY
  { float h=max(0.,p.y-SWAY0); float a=uTime*(1.25+uWet)+w.x*.35+w.z*.22,gu=gust(w.xz); w.xz+=(vec2(sin(a)+.5*sin(a*2.3+p.x*3.),cos(a*.83)*.6)*(.55+.9*gu)+vec2(1.25,-.35)*gu)*SWAY*h*(1.+uWet*.8); }
#endif
#ifdef TREE
  { float o=smoothstep(.0,3.,max(abs(M[3].x),abs(M[3].z))-uL.x)*smoothstep(.01,.12,uMap); w.xyz=mix(w.xyz,M[3].xyz,o); }
#endif
// trees that stand over a fight, or between it and the eye, sink away
#if defined(WILD) && !defined(DEPTH)
  if(uv.x>.6&&(uCutK>0.||uFight.w>.01)){ float q=cutAt(w.xz,w.y-uv.x,uv.x,3.); if(uFight.w>.01){ vec2 d=w.xz-uFight.xy,v=cameraPosition.xz-uFight.xy; float Lh=max(length(v),.1); v/=Lh; float al=dot(d,v),la=abs(dot(d,vec2(-v.y,v.x))); q=max(q,uFight.w*smoothstep(0.,5.,al)*(1.-smoothstep(Lh+4.,Lh+12.,al))*(1.-smoothstep(uFight.z*1.1,uFight.z*1.1+9.,la))); } w.y-=uv.x*.86*q; }
#endif
#ifdef TREE
  vec2 d=M[3].xz-uFight.xy; if(uFight.w>.01&&dot(d,d)<2100.){ float R=min(uFight.z,15.),q=1.-smoothstep(R,R+2.5,length(d));
#ifdef DEPTH
    vec3 E=uFightE.xyz;
#else
    vec3 E=cameraPosition;
#endif
    vec2 v=E.xz-uFight.xy; float Lh=max(length(v),.1); v/=Lh; float al=dot(d,v),la=abs(dot(d,vec2(-v.y,v.x))),rc=min(8.*Lh/max(E.y-M[3].y,1.),26.); q=max(q,step(0.,al)*(1.-smoothstep(R*.6+rc,R*.6+rc+2.5,al))*(1.-smoothstep(R*.8,R*.8+3.,la)));
    q=smoothstep(.25,.75,q*uFight.w); w.y=mix(w.y,M[3].y-1.5+(w.y-M[3].y)*.06,q); }
#endif
#if defined(TREE) && !defined(DEPTH)
  { float q=cutAt(M[3].xz,M[3].y,7.5,3.4); w.y=mix(w.y,M[3].y-1.5+(w.y-M[3].y)*.06,q); }
#endif
#if defined(CLOTH) && !defined(DEPTH)
  { float q=cutAt(M[3].xz,iL.z,iL.w,1.5); w.y=mix(w.y,iL.z+(w.y-iL.z)*.05,q); }
#endif
  vGu=0.;
#ifdef GROUND
  vGu=gust(w.xz);
#endif
  vW=w.xyz; vN=normalize(n); vCl=uCloudK<=0.?1.:1.-smoothstep(.50,.63,textureLod(uNa,vW.xz*.0068+uTime*vec2(.0016,.0009),0.).r)*.60*uCloudK;
#ifndef CLOTH
  vec2 q=vUv; if(uv==vec2(0.)){ vec3 an=abs(normal); q=an.y>an.x&&an.y>an.z?position.zx:an.x>an.z?position.zy:position.xy; } vP=q/pTile[int(vM)];
#endif
#ifndef DEPTH
  vCm=vec4(uSnow,uAut,uBare,uSpring); if(uBig>.5){ vec4 rg=textureLod(uReg,(vW.xz+uL.x)*uL.z,0.),rb=textureLod(uClime,(vW.xz+uL.x)*uL.z,0.); float cold=smoothstep(.30,.80,rg.r),dry=smoothstep(.25,.75,rg.a); vCm=mix(vCm,vec4(max(uSnow,.80),uAut,uBare,0.),cold); vCm*=1.-dry; vCm.w*=clamp(1.-1.3*rb.g-.75*rb.b-.8*rg.g-.5*rg.b,0.,1.);
#if defined(BLADE)&&!defined(CROP)
    vC*=vec3(1.)+rg.b*vec3(.95,.35,-.25)+rg.a*vec3(1.1,.45,-.1)+rb.g*vec3(.15,-.25,-.25)+rb.b*vec3(-.35,-.15,-.25);
#endif
#if defined(LEAF)
    vC*=vec3(1.)+rg.b*vec3(.40,.12,-.1)+rb.g*vec3(.05,-.22,-.15)+rb.b*vec3(-.38,-.24,-.05);
#endif
  }
#endif
  vFg=vec2(0.,1.); bool gone=false;
  if(uFogP.x>0.){ vFg=textureLod(uFog,(w.xz+uFogP.y)*uFogP.z,0.).rg;
#ifdef GROUND
    w.y=mix(w.y,min(w.y,0.),smoothstep(.55,.9,vFg.x));
#elif defined(KIT)
    gone=textureLod(uFog,(iA.xz+uFogP.y)*uFogP.z,0.).r>.8;
#elif defined(USE_INSTANCING)
    gone=textureLod(uFog,(M[3].xz+uFogP.y)*uFogP.z,0.).r>.8;
#endif
  }
  gl_Position=gone?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w; }`;
// ground, houses and trees in land where a great fire was: black, with pale ash in patches. What has a surface of its own (men, machines) came later and stays clean.
const BURNT = `if(uBurn[0].w>0.){ vec4 bn=textureLod(uNa,vW.xz*.045,1.),b1=textureLod(uNa,vW.xz*.23,1.); float bk=0.; for(int i=0;i<4;i++){ vec4 b=uBurn[i]; if(b.w<=0.) break; bk=max(bk,b.w*smoothstep(1.02,.86,distance(vW.xz,b.xy)/b.z+(bn.r-.5)*.3)); }
    if(bk>0.){ vec3 ac=mix(vec3(.030,.025,.022),vec3(.165,.155,.145),smoothstep(.46,.72,b1.g*.55+bn.b*.45)*.8); a=mix(a,ac*(.7+.6*dot(a,vec3(.9))),bk*.93); gloss*=1.-bk; trans*=1.-bk; em*=1.-bk; } }`;
const FS = (frag) => `${DECL} uniform vec4 uBurn[4];
in vec3 vW,vN,vC,vE; in vec2 vP,vUv; flat in float vM,vS; in float vH,vD,vLy;
bool cloth(vec2 u,float k,float hg){ if(k<.5) return true; if(hg>.5){ if(k<1.5) return u.y>.22-abs(u.x-.5)*.44; if(k<2.5) return u.y>.35; return u.y>abs(u.x-.5)*1.9; } if(k<1.5) return u.x<1.-(.5-abs(u.y-.5))*.5; if(k<2.5) return u.x<.72; return abs(u.y-.5)<.5*(1.-u.x)+.02; }
#ifdef DEPTH
void main(){
#ifdef LEAF
  if(texture(uLeaf,vUv).a<.4) discard;
#endif
#ifdef CLOTH
  if(!cloth(vUv,floor(vP.x+.5),vLy)) discard;
#endif
}
#elif defined(FLAT)
out vec4 o; void main(){ o=vec4(1.); }
#elif defined(GHOST)
out vec4 o; void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); float r=1.-abs(dot(N,V)); float st=.5+.5*sin((vW.x+vW.z+vW.y)*9.-uTime*3.); float l=.35+.65*max(dot(N,normalize(vec3(-.5,.8,.4))),0.); o=vec4(uGhost.rgb*(l*1.1+r*.7)*mix(1.6,.8,uNight),(.42+.35*r+.06*st)*uGhost.a); o.rgb*=o.a; }
#else
out vec4 o; in float vCl,vGu; in vec4 vCm;
// the seasons as they are at this spot: the north keeps its snow, the desert has none
#define uSnow vCm.x
#define uAut vCm.y
#define uBare vCm.z
#define uSpring vCm.w
#define VCLOUD
${SKY} ${LIGHT}
${FOG_GLSL} in vec2 vFg;
#ifdef GROUND
${GREENS}
#ifdef WILD
const bool WL=true; // squares with mountains or the edge of the big land: the others run the short shader
#else
const bool WL=false;
#endif
#endif
vec3 bend(vec3 N,vec2 b,vec2 uv,float k){ vec3 q0=dFdx(vW),q1=dFdy(vW); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),c=cross(N,q0),T=a*s0.x+c*s1.x,B=a*s0.y+c*s1.y; float d=max(dot(T,T),dot(B,B)); return d>0.?normalize(N+(T*b.x+B*b.y)*inversesqrt(d)*k):N; }
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 a=vC; float al=1.,gloss=0.,trans=0.,wrap=0.; vec3 em=vE;
  float veil=0.;
#ifdef GROUND
  if(uFogP.x>0.&&vFg.x>.2){ float fn=fogNa(vW.xz,.019,vec2(0.),distance(cameraPosition,vW)).r; veil=smoothstep(.46,.76,vFg.x+(fn-.5)*.3); if(veil>.99){ o=vec4(fogCol(vec3(vW.x,0.,vW.z)),1.); return; } }
#elif !defined(KIT)&&!defined(TREE)&&!defined(BLADE)&&!defined(LEAF)&&!defined(CLOTH)
  // water, waves, lava, fields and what lies flat: cut off in the clouds, dot by dot, for their triangles are large
  if(uFogP.x>0.){ float f=textureLod(uFog,(vW.xz+uFogP.y)*uFogP.z,0.).r; if(f>.2&&f+(fogNa(vW.xz,.019,vec2(0.),distance(cameraPosition,vW)).r-.5)*.3>.72) discard; }
#endif
#ifdef GROUND
  { vec2 p=vW.xz; float in0=1.-smoothstep(uL.x-2.,uL.x,max(abs(p.x),abs(p.y))); vec2 gv=(p+uL.x)*uL.z; vec4 A0=texture(uGA,gv),D0=texture(uGD,gv),n=vec4(.5,.5,D0.b,D0.b),n2=vec4(D0.r,D0.g,D0.r,D0.b); if(in0<1.||uMap>0.){ n=texture(uNa,p*.021); n2=texture(uNa,p*.11); }
    bool bare=D0.a<.004; vec4 g=texture(uPaint,vec3(p*.41,13.)),so=vec4(.5); vec2 gx=dFdx(p),gy=dFdy(p); if(!bare) so=textureGrad(uPaint,vec3(p*.23,7.),gx*.23,gy*.23); g=mix(vec4(.5),g,uAge.w); so=mix(vec4(.5),so,uAge.w); float g2=in0<1.?texture(uPaint,vec3(p.yx*.093+.3,13.)).b:A0.a; g2=mix(g2,.5,uMap*.8);
    vec3 gr=A0.rgb*A0.rgb*.4; vec4 rg=vec4(0.); if(in0<1.){ if(WL) { rg=texture(uReg,gv); gr=mix(uBig>.5?lands(p,n,n2,rg,texture(uClime,gv),0.):greens(p,n,n2,rg,0.),gr,in0); if(uBig>.5) rg=vec4(0.); } else gr=mix(vec3(.10,.15,.05),gr,in0); } float bs=g.b*.65+g2*.55; gr*=(.50+.62*bs*bs); gr*=1.+(g.a*2.-1.)*vec3(.16,.04,-.2); { vec4 wd=texture(uNa,vW.xz*.0093+.37); gr*=mix(vec3(.74,.90,.84),vec3(1.30,1.10,.74),smoothstep(.36,.64,wd.r))*(.90+.22*wd.g); } gr*=1.+vGu*(1.-uSnow)*(.10+.34*smoothstep(.42,.75,g.b))*vec3(1.05,1.,.72);
    float bloom=uSpring+(1.-uSpring)*(1.-uAut)*(1.-uBare)*(1.-uSnow)*.55; if(bloom>.02){ float dq=distance(cameraPosition,vW); if(n.b>.45&&dq<48.){ vec4 fl=texture(uPaint,vec3(p*.83+.2,13.)); float q=smoothstep(.80,.92,fl.b)*smoothstep(.45,.62,n.b)*bloom*(1.-smoothstep(24.,48.,dq)); gr=mix(gr,mix(vec3(.62,.58,.42),mix(vec3(.60,.42,.06),vec3(.44,.28,.55),step(.5,fract(n2.r*5.))),step(.5,fract(n2.g*4.))),q*.75); } gr*=1.+uSpring*vec3(-.12,.14,-.05); }
    gr=mix(gr,gr*vec3(1.50,1.02,.62)+vec3(.012,.004,0.),uAut*(.45+.5*n.a)); if(uAut>0.) gr=mix(gr,mix(vec3(.34,.15,.028),vec3(.40,.25,.05),step(.5,g.a))*(.4+.8*g.b),uAut*smoothstep(.10,.45,texture(uMask3,gv).b)*smoothstep(.42,.60,g.b*.6+n2.a*.4)*.8); gr=mix(gr,gr*vec3(1.05,.92,.80)+vec3(.015,.012,.010),uBare*.7);
    float far=1.-in0; if(far>0.){ vec4 n3=texture(uNa,p*.0045); float fo=smoothstep(.46,.56,n3.r*.7+n.g*.3); float fld=step(.5,fract(p.x*.011+n3.b*.6))*.5+step(.5,fract(p.y*.014+n3.g*.5))*.5; vec3 fc=mix(vec3(.180,.178,.062),vec3(.105,.140,.046),fld); fc=mix(fc,vec3(.028,.045,.018)*(.5+1.5*n2.r)+.004,fo); if(WL){ float e=max(abs(p.x),abs(p.y))-uL.x; fc=mix(gr,fc,smoothstep(50.,210.,e)*.75); fc=mix(fc,vec3(.026,.046,.020)*(.55+1.3*n2.r),smoothstep(.50,.60,n3.r*.55+n.g*.25+n2.b*.2+rg.b*.10)*smoothstep(70.,170.,e)*.9); gr=fc; } else gr=mix(gr,fc*(.7+.6*g2),far*.92); }
    vec2 bn=g.rg; float yard=0.,path=0.,marsh=0.,moat=0.,rock=0.; a=gr; if(!bare){ vec4 m=textureLod(uGB,gv,0.),m2=textureLod(uGC,gv,0.); vec3 dirt=mix(vec3(.175,.125,.074),vec3(.300,.226,.140),n2.r*.6+n.b*.4)*(so.b*1.7+.12), mud=mix(vec3(.045,.038,.024),vec3(.085,.078,.036),n2.r)*(so.b*1.6+.25); mud=mix(mud,vec3(.06,.085,.022),smoothstep(.5,.75,n2.g)*.65);
    float e=(so.b-.5)*.35; yard=smoothstep(.35,.65,m2.r+e); float tr=m.r; path=smoothstep(.40,.66,tr+e*.9); float worn=smoothstep(.10,.52,tr+e*.55)*smoothstep(.02,.22,tr); gr=mix(gr,mix(gr*vec3(1.08,.94,.80),dirt*.92,.62),worn*.80); gr*=1.-.30*worn*(1.-path)*smoothstep(.2,.55,tr); marsh=smoothstep(.3,.62,m.g+e*.5); moat=smoothstep(.12,.42,m.b+e*.2); rock=smoothstep(.4,.6,m.a+e); float fill=smoothstep(.4,.6,m2.g+e*.4),pav=smoothstep(.25,.75,m2.a+e*1.3); yard=max(yard,pav); path*=1.-pav; bn=mix(g.rg,so.rg,max(max(path,marsh),moat)); a=mix(gr,mud,marsh);
    if(yard>.01||fill>.01){ vec4 co=texture(uPaint,vec3(p*.36,14.)); float cb=max(smoothstep(.46,.60,n.b*.5+n2.r*.35+.12),pav); vec3 cob=mix(vec3(.215,.18,.135),vec3(.30,.255,.19),n2.g)*(co.b*2.)*(1.+(co.a*2.-1.)*vec3(.22,.0,-.22)); a=mix(a,mix(dirt*.92,cob,cb),yard); bn=mix(bn,co.rg,yard*(1.-path)*cb); if(fill>.01){ vec4 pl=texture(uPaint,vec3(p.yx*vec2(.9,.28),0.)); a=mix(a,vec3(.20,.13,.065)*pl.b*1.6,fill); bn=mix(bn,pl.rg,fill); } }
    a=mix(a,dirt,path*(1.-fill)); a=mix(a,mud*1.15,moat); if(rock>.01){ vec4 rk=texture(uPaint,vec3(p*.3,9.)); vec3 rt=vec3(1.); if(uBig>.5){ vec4 ra=textureLod(uReg,gv,0.),rb=textureLod(uClime,gv,0.); rt+=ra.a*vec3(.55,.10,-.30)+rb.g*vec3(-.60,-.66,-.66)+ra.b*vec3(.20,.05,-.15); } a=mix(a,vec3(.30,.27,.23)*rt*rk.b*1.9,rock); bn=mix(bn,rk.rg,rock); } if(m2.b>.02){ vec4 rk=texture(uPaint,vec3(p*.42,9.)); float o=smoothstep(.25,.65,m2.b); a=mix(a,mix(vec3(.31,.125,.055),vec3(.13,.10,.095),smoothstep(.45,.62,n2.b))*rk.b*1.9,o*(1.-path*.7)); bn=mix(bn,rk.rg,o*.8); } }
    if(vUv.y>.01&&WL){ float L=vUv.x,H=vW.y,k=vUv.y; vec3 M=normalize(vN); float mx=smoothstep(.35,.65,abs(M.x)/(abs(M.x)+abs(M.z)+.001)),wr=max(smoothstep(.25,1.3,L+(n2.g-.5)*1.1),smoothstep(.50,.60,texture(uNa,p*.043+.17).r*.55+n2.g*.28+(1.-M.y)*1.25+k*.10-.13)*smoothstep(.12,.55,k)*(1.-path));
      a=mix(a,a*vec3(1.10,.97,.84),k*.6); float scr=smoothstep(.55,.72,texture(uNa,vec2(p.x*.030,p.y*.17)).g*.55+n2.r*.30+k*k*.22)*smoothstep(.45,.9,k); if(scr>.01){ vec4 gv1=texture(uPaint,vec3(p*.55,9.)); a=mix(a,mix(vec3(.185,.165,.140),vec3(.285,.255,.215),n2.g)*(.35+1.1*gv1.b),scr*.85*(1.-path)); bn=mix(bn,gv1.rg,scr); }
      if(wr>.01){ vec4 r1=mix(texture(uPaint,vec3(vec2(p.x,H*.8)*.23,9.)),texture(uPaint,vec3(vec2(p.y,H*.8)*.23+.37,9.)),mx),r2=texture(uPaint,vec3(p*.27,9.)),r4=mix(texture(uPaint,vec3(vec2(p.x,H*.6)*.062,9.)),texture(uPaint,vec3(vec2(p.y,H*.6)*.062+.61,9.)),mx); r1=mix(r1,r2,smoothstep(.72,.90,M.y)); r1.b=r1.b*.62+r4.b*.46-.04; r1.rg=mix(r1.rg,r4.rg,.35); float st=texture(uNa,vec2((p.x+p.y)*.006,H*.052+n.r*.12)).g,wa=texture(uNa,p*.034+.6).r;
        vec3 rc=mix(vec3(.088,.085,.094),vec3(.232,.212,.190),smoothstep(.32,.68,st*.55+wa*.45)); rc=mix(rc,vec3(.245,.190,.135),smoothstep(.56,.74,n.b*.5+st*.5)*.55); rc*=(.34+1.25*r1.b)*(1.+(r1.a*2.-1.)*vec3(.14,.0,-.16)); rc*=.80+.30*smoothstep(0.,14.,L); float hot=0.; if(uBig>.5){ vec4 ra=texture(uReg,gv),rb=texture(uClime,gv); hot=clamp(ra.a+rb.g+ra.b*.6,0.,1.); rc*=vec3(1.)+ra.a*vec3(1.15,.35,-.25)+rb.g*vec3(-.56,-.64,-.64)+ra.b*vec3(.45,.15,-.2)+rb.a*vec3(.3,.25,.15); }
        float gs=smoothstep(.66,.84,M.y+(n2.r-.5)*.42+(r1.b-.5)*.18)*(1.-smoothstep(11.,19.,H+(n.g-.5)*9.)); vec3 al1=mix(vec3(.070,.098,.040),vec3(.150,.140,.066),n2.b)*(.5+g.b); rc=mix(rc,al1,gs*.88*(1.-hot)); a=mix(a,rc,wr); bn=mix(bn,mix(r1.rg,g.rg,gs),wr);
        float sl=smoothstep(17.,25.,H+(n.r-.5)*9.+(n2.g-.5)*5.)*smoothstep(.40,.62,M.y+(r1.b-.5)*.34+(n2.b-.5)*.2)*wr*(1.-uSnow*.5)*(1.-hot); if(sl>.01){ a=mix(a,mix(vec3(.50,.57,.70),vec3(.74,.755,.78),smoothstep(.3,.7,n2.r+.15*r1.b)),sl*.96); bn=mix(bn,vec2(.5),sl*.7); } } }
    float bank=smoothstep(-.06,-.26,vW.y+(n2.g-.5)*.16)*in0*(1.-moat)*(1.-marsh); if(bank>.01){ vec4 pb=texture(uPaint,vec3(p*.37+.4,7.)),pc=texture(uPaint,vec3(p*.8,9.)); pb=mix(pb,pc,smoothstep(.52,.66,n2.a)); vec3 sd=mix(vec3(.20,.165,.105),vec3(.30,.262,.185),n2.r)*(.45+.95*pb.b)*(1.+(pb.a*2.-1.)*vec3(.15,0.,-.12)); sd*=mix(1.,uBig>.5?.72:.42,smoothstep(-.26,-.40,vW.y+(n2.b-.5)*.08)); a=mix(a,sd,bank*.92); bn=mix(bn,pb.rg,bank); } float d0=distance(cameraPosition,vW),far1=1.-smoothstep(25.,75.,d0); bn=bn*2.-1.; if(moat>.01){ float k=uL.z; vec2 q=(p+uL.x)*uL.z; N=normalize(N+vec3(texture(uMask,q+vec2(k,0.)).b-texture(uMask,q-vec2(k,0.)).b,0.,texture(uMask,q+vec2(0.,k)).b-texture(uMask,q-vec2(0.,k)).b)*1.3); } N=normalize(N+vec3(bn.x,0.,-bn.y)*.75*mix(.35,1.,far1));
    if(uSnow>0.){ float sn=smoothstep(.62-uSnow*.62,.95-uSnow*.62,n2.r*.45+n.g*.3+g.b*.25)*uSnow; sn*=1.-.62*path-.25*yard; sn*=1.-moat; sn*=mix(1.,.35,marsh); float dr=texture(uNa,p*vec2(.05,.085)+n2.rg*.04).b; a=mix(a,mix(vec3(.40,.48,.62),vec3(.60,.63,.69),smoothstep(.25,.75,dr*.7+g2*.3))*(.84+.20*g.b),clamp(sn*1.15,0.,.96)); gloss+=sn*.10*(far1>0.?step(.90,texture(uNa,p*1.7).a)*far1:0.); N=normalize(mix(N,normalize(vN),sn*.6)); }
    if(uMap>0.||in0<1.){ float pp=uBig>.5?paper(p):texture(uNa,p*.0087).r*.5+texture(uNa,p*.031).g*.3+n2.b*.2; if(uMap>0.){ vec3 w=a*1.05; float l=dot(w,vec3(.3,.59,.11)); w=mix(vec3(l),w,1.25); w=mix(w,floor(w*22.+.5+(n2.g-.5))/22.,.5); w=w*(1.12+.5*pp)+vec3(.030,.026,.012); a=mix(a,w,uMap*.8); vec3 pc=mix(vec3(.40,.33,.215),vec3(.52,.44,.30),pp)*(.9+.2*g2); float eq=max(abs(p.x),abs(p.y))+(pp-.5)*9.+(n2.r-.5)*3.,ex=WL?smoothstep(uL.x+(uBig>.5?18.:48.),uL.x+(uBig>.5?92.:135.),uBig>.5?torn(p):eq+(n.g-.5)*70.):smoothstep(uL.x-3.,uL.x+1.,eq); float ed=smoothstep(.0,.5,ex)*smoothstep(1.,.5,ex)*(WL?0.:1.); a=mix(a,pc,ex*smoothstep(0.,.45,uMap)); a=mix(a,vec3(.12,.075,.04),ed*uMap*.55); em+=pc*ex*smoothstep(0.,.45,uMap)*(.10+.05*uSkyA); } }
    { float zk=smoothstep(.0,.35,uL.w); vec4 z=vec4(0.); if(zk>0.) z=texture(uZone,(p+uL.x)*uL.z)*in0; if(z.a>.02){ float zb=z.a+(n2.r-.5)*.16+(n.g-.5)*.10,ln=.16*smoothstep(.30,.80,zb)+.30*smoothstep(.70,.93,zb)*(.72+.28*g2); float wash=smoothstep(.16,.95,z.a); ln*=1.-.85*smoothstep(.45,.95,vUv.y); wash*=1.-.8*smoothstep(.45,.95,vUv.y); a=mix(a,z.rgb*(.30+.6*dot(a,vec3(.8))),clamp(wash*.26+ln,0.,1.)*zk*(1.-.6*moat)); em+=z.rgb*ln*zk*mix(.02,.10,uNight); } }
    float wet=marsh*(1.-path*.85)*(1.-moat); gloss=wet*.35+moat*.3; float pn=wet+uWet>0.?texture(uNa,p*.052+.31).a:0.; float pool=smoothstep(.47,.56,pn+(n2.b-.5)*.22)*wet; pool*=1.-.92*smoothstep(.4,.75,uSnow)*uBare; pool=max(pool,uWet*smoothstep(.60,.68,pn+path*.10+yard*.06)*.8*in0);
    vec3 br=vec3(0.); float dl=uNight>.1?texture(uMask3,gv).a*in0:0.; if(dl>.01) { dl=smoothstep(.0,1.,dl); em+=(mix(a,vec3(dot(a,vec3(.3,.6,.1))),.7)*.75+.022)*(uLamp.a>0.?mix(vec3(1.,.50,.19),lampCol(p),newLamp(p)):vec3(1.,.50,.19))*dl*uNight*1.9*(1.-.55*uSnow); } if(uBrush.z>0.){ float q=distance(p,uBrush.xy); br=uGhost.rgb*(smoothstep(.16,.04,abs(q-uBrush.z))*.9+step(q,uBrush.z)*.13)*mix(1.,.35,uNight); }
    if(pool>.01){ vec2 rp=(texture(uNa,p*.13+uTime*vec2(.006,.004)).rg-.5)*(.10+.25*uWet); vec3 Vd=normalize(cameraPosition-vW),Nw=normalize(vec3(rp.x,1.,rp.y)); vec3 r=reflect(-Vd,Nw); r.y=abs(r.y); float fr=.05+.95*pow(1.-max(dot(Vd,Nw),0.),4.),sh=shadow(vW,vec3(0.,1.,0.),uSun.y); vec3 wc=vec3(.020,.026,.017)*(uSkyA+uSunC*.35*sh)+min(skyCol(r,1.),vec3(.9,.82,.74))*fr*.8+min(uSunC,vec3(2.2))*pow(max(dot(r,uSun),0.),260.)*.45*sh*(1.-uWet)+torches(vW,Nw,Vd,.2,14.)*.05; a*=mix(1.,.5,pool); vec3 c=shade(a,N,vW,0.,gloss,0.); o=vec4(mix(c,wc,pool)+br,1.); return; } em+=br; }
#elif defined(WATER)
  { vec2 p=vW.xz; float t=uTime,river=1.-vUv.y,sk0=1.,d0=distance(cameraPosition,vW),nr=1.-smoothstep(20.,120.,d0); vec2 pq=mat2(.8,.6,-.6,.8)*p; vec4 n1=texture(uNa,p*.083+t*vec2(.01,.030)),n2=texture(uNa,pq*.24+t*vec2(-.02,.045)),n3=texture(uNa,p*.09+3.7); vec2 rn=(texture(uNa,p*.55+t*vec2(.31,-.27)).rg-.5)*uWet*.5,s=(n1.rg-.5)*.26+(n2.ba-.5)*.24+rn+(texture(uNa,p*.71+t*vec2(.05,-.07)).gb-.5)*.20*nr; N=normalize(vec3(s.x,1.,s.y)); vec3 Vd=normalize(cameraPosition-vW),r=reflect(-Vd,N); r.y=abs(r.y)+.02; r=normalize(r);
    float d=vUv.x+(n3.r-.5)*.16+.03*sin(t*.9+n3.g*14.); if(d<-.02) discard; float sh=shadow(vW,vec3(0.,1.,0.),uSun.y)*cloudSh(p),fr=.03+.97*pow(1.-max(dot(N,Vd),0.),4.5); vec3 li=uSkyA*1.25+uSunC*(.22+.26*sh);
    vec3 body=mix(vec3(.070,.120,.092),mix(vec3(.030,.054,.044),vec3(.012,.058,.072),river),smoothstep(.05,.80,d)); float b2l=.5,ru=mix(.5,texture(uNa,pq*.061+(n3.rg-.5)*.30+vec2(t*.006,t*.018)).b*.62+n1.a*.38,.45+.30*nr),lk=smoothstep(.02,.45,vUv.y)*step(vUv.y,.75); if(lk>0.){ vec2 p1=vec2(p.x*.82+p.y*.57,p.y*.82-p.x*.57); vec4 b1=texture(uNa,p1*.0083+t*.0012),b2=texture(uNa,p1*vec2(.022,.051)+b1.rg*.35+t*vec2(.004,.002)); ru=mix(ru,.30+.34*b1.g+.30*(b2.r-.5),lk); river=mix(river,1.,lk); b2l=b1.g*.6+b2.r*.4; body=mix(body,mix(vec3(.022,.088,.092),vec3(.008,.034,.058),smoothstep(.7,2.9,d+(b2.g-.5)*.9)),lk*smoothstep(.35,.9,d)); } body*=mix(.85+.4*n1.b,.55+.95*smoothstep(.30,.72,ru*.6+n1.b*.4),river); if(lk>0.) body*=mix(1.,(.86+.5*(b2l-.5))/max(.55+.95*smoothstep(.30,.72,ru*.6+n1.b*.4),.3),lk); sk0=(.30+1.3*smoothstep(.40,.66,ru*.55+n2.r*.45))*river+1.-river; sk0=mix(sk0,.62+.25*ru,lk*.85); float al2=1.-exp(-max(d,0.)*mix(6.5,4.2,river));
    vec3 sk=skyCol(r,1.); vec2 hp=(p+r.xz/r.y*3.6+uL.x)*uL.z; float wd=texture(uMask3,hp).b; vec3 wc=mix(vec3(.030,.050,.022),vec3(.10,.055,.02),uAut)*(uSkyA+uSunC*.35); sk=mix(sk,wc,smoothstep(.04,.30,wd)*.85); sk=mix(sk,vec3(.055,.060,.030)*(uSkyA+uSunC*.4),smoothstep(.55,.0,d)*.55);
    vec3 c=body*li*al2+sk*fr*sk0; float gl=max(dot(r,uSun),0.); c+=uSunC*(pow(gl,140.)*1.3+pow(gl,900.)*7.*nr)*sh*(1.-uWet)+torches(vW,N,Vd,.2,16.)*.13; { float ca=abs(texture(uNa,p*.24+vec2(t*.021,-t*.013)).r-.5)+abs(texture(uNa,p*.31-vec2(t*.017,t*.024)).g-.5); c+=uSunC*vec3(.75,1.,.80)*sh*smoothstep(.115,.0,ca)*smoothstep(.02,.16,d)*smoothstep(.75,.22,d)*.26*(1.-fr)*nr*(1.-uWet); } c+=(uSkyA*.5+uSunC*.35*sh)*smoothstep(.66,.84,n2.r*.5+n1.a*.5)*.18*river*(1.-lk);
    float lap=.075+.05*sin(t*1.15+n3.b*17.),fo=smoothstep(.060,.0,abs(d-lap))*smoothstep(.34,.58,n2.g)+.45*smoothstep(.05,.0,abs(d-lap-.17-.05*sin(t*.7+n3.r*9.)))*smoothstep(.46,.66,n2.b)+.34*smoothstep(.42,.05,d)*smoothstep(.57,.70,texture(uNa,pq*.27+vec2(n1.r*.12,t*.035)).a)*river*(1.-lk); float al3=clamp(max(al2,fr),0.,1.); fo*=.62*(1.-.4*uNight); c=mix(c,li*vec3(.40,.42,.41),fo); al3=max(al3,fo);
    if(uSnow>.4){ float ic=smoothstep(.40,.75,uSnow)*uBare; vec4 q1=texture(uNa,p*.055+.2),q2=texture(uNa,p*.19); float pl=smoothstep(.02,.07,q1.g*.55+q2.r*.30+.20*(1.-smoothstep(.1,1.05,d))-.42); pl=max(pl,smoothstep(.0,.3,uMap)*.9)*ic; float cr=smoothstep(.030,.0,abs(q1.r-.5))+.6*smoothstep(.022,.0,abs(q2.b-.5)); vec3 ice=mix(vec3(.34,.46,.54),vec3(.60,.65,.72),smoothstep(.42,.62,q2.g*.5+q1.b*.5)); ice*=1.-.35*cr; vec3 ci=ice*(uSkyA+uSunC*max(uSun.y,0.)*sh)+sk*fr*.5+uSunC*pow(gl,60.)*.25*sh; c=mix(c,ci,pl*.94); al3=max(al3,pl); }
    al=al3*smoothstep(-.02,.03,d); o=vec4(c*smoothstep(-.02,.03,d),al); return; }
#elif defined(LEAF)
  { vec4 t=texture(uLeaf,vUv); al=clamp((t.a-.45)/max(fwidth(t.a),.0001)+.5,0.,1.); if(al<.02) discard; N=normalize(vN); a*=.45+t.r*1.0; a*=mix(vec3(.70,.92,.88),vec3(1.17,1.05,.74),vS)*(.88+.24*fract(vS*5.3)); trans=.34; wrap=.35;
#ifndef FIR
    if(uSpring>0.&&vS>.80) a=mix(a,vec3(.62,.40,.42)*(.5+.6*t.r),uSpring*.65); if(uAut>0.){ float k=fract(vS*7.7); vec3 au=k<.4?mix(vec3(.40,.195,.032),vec3(.42,.25,.055),t.r):k<.75?vec3(.40,.125,.022):k<.9?vec3(.26,.045,.018):vec3(.20,.17,.035); a=mix(a,au*(.35+t.r*.95)*(.6+dot(vC,vec3(2.6))),uAut*.92); trans=.42; }
    if(uBare>0.){ float h=fract(sin(dot(floor(vUv*vec2(44.,22.)),vec2(12.9898,78.233))+vS*17.)*43758.5453); if(h<uBare*.74) discard; a=mix(a,vec3(.115,.085,.058)*(.5+t.r),uBare*.8); }
#endif
    if(uSnow>0.){ float sn=smoothstep(.25,.75,N.y+(t.r-.5)*.8)*uSnow; a=mix(a,vec3(.58,.63,.72),sn*.85); trans*=1.-uSnow*.6; } }
#elif defined(CLOTH)
  { vec2 u=vUv; float hg=vLy,k=floor(vP.x+.5); if(!cloth(u,k,hg)) discard; vec4 p=texture(uPaint,vec3(u*.9+vS,5.)); vec2 q=hg>.5?vec2(u.x-.5,(u.y-.62)*1.9):vec2((u.x-(k>2.5?.3:.42))*1.55,u.y-.5); float sz=k>2.5&&hg<.5?1.9:1.35; vec2 su=clamp(q*sz+.5,0.,1.); float id=floor(vP.y+.5); float e=smoothstep(.35,.65,texture(uSig,vec2(mod(id,4.)+su.x,floor(id/4.)+1.-su.y)*.25).a); float b=min(min(u.x,1.-u.x),min(u.y,1.-u.y)*1.6); vec3 c2=vE; em=vec3(0.); float hem=smoothstep(.085,.07,b)*smoothstep(.02,.035,b); a=mix(a,c2,max(e,hem)); a*=p.b*1.5*(.72+.4*vH); trans=.5; wrap=.2; }
#elif defined(BLADE)
  { a*=mix(vec3(.75,.95,.8),vec3(1.35,1.05,.7),vS); N=normalize(mix(N,vec3(0.,1.,0.),.55)); trans=.4; wrap=.3;
#ifdef CROP
#if CROP==1
    float gd=dot(vC,vec3(.3,.59,.11)); a=mix(a,mix(vec3(.30,.19,.055),vec3(.62,.42,.13),smoothstep(.04,.2,gd))*mix(.85,1.15,vS)*(.35+3.4*gd),uCrop.y);
#endif
#else
    a=mix(a,a*vec3(1.55,1.0,.6),uAut*.7+uBare*.5);
#endif
    a=mix(a,vec3(.58,.63,.72),uSnow*.55*smoothstep(.0,.3,dot(vC,vec3(1.2)))); }
#elif defined(FIELD)
  { vec2 u=vUv; vec4 n2=texture(uNa,vW.xz*.11),so=texture(uPaint,vec3(vW.xz*.23,7.)); float edge=min(vC.x*4.,vC.y*3.)+(n2.r-.5)*.9; al=clamp(edge*3.,0.,1.); if(al<.02) discard; float row=abs(fract(u.y*2.+.1)-.5)*2.; row+=(n2.g-.5)*.35; vec3 soil=mix(vec3(.085,.052,.028),vec3(.20,.128,.070),smoothstep(.2,.9,row))*(.5+so.b*1.1); float far=smoothstep(35.,95.,distance(cameraPosition,vW)); float veg=step(2.5,vC.z); float h=clamp(uCrop.x*1.3,0.,1.)*(1.-uCrop.z*.55)*step(vC.z,3.5); vec3 gn=mix(mix(vec3(.10,.145,.035),vec3(.50,.34,.10),uCrop.y),vec3(.075,.13,.045),veg)*(vC.z>1.5&&vC.z<2.5?vec3(1.12,1.05,.9):vec3(1.)); a=mix(soil,gn*(.65+.6*n2.b),h*mix(.45*smoothstep(.75,.2,row),.85*(.72+.28*(1.-row)),far)); a=mix(a,mix(vec3(.38,.27,.11),soil,smoothstep(.3,.8,row)*.7),uCrop.z*(1.-veg)*.75); if(vM>.5){ a=vec3(.030,.024,.020)*(.6+so.b); em+=vec3(1.,.22,.03)*smoothstep(.70,.80,texture(uNa,vW.xz*.31+uTime*.01).r)*.35*uCrop.w; } N=normalize(N+vec3(0.,0.,(row-.5)*.0)+vec3(so.r-.5,0.,so.g-.5)*.6); a=mix(a,vec3(.60,.65,.74),uSnow*smoothstep(.95,.35,row*.6+n2.r*.5)*.95); gloss=uWet*.2; }
#else
  if(vM>.5){ int m=int(vM); vec4 p=texture(uPaint,vec3(vP,vM-1.));
    if(m==11){ float lit=step(.30,fract(vS*7.3+floor(vUv.x+.001)*.37+floor(vUv.y+.001)*.61))*(.75+.25*sin(uTime*3.+vS*40.))*step(vD,.6); a=mix(vec3(.10,.065,.04),vec3(.10,.12,.13)*(p.b*2.),p.a*2.-1.); em+=max(p.a*2.-1.,0.)*(uLamp.a>0.?mix(vec3(1.,.47,.13),lampCol(vW.xz),newLamp(vW.xz)*.8):vec3(1.,.47,.13))*(uNight*(.30+.70*uNight)*(3.0+2.6*smoothstep(20.,90.,distance(cameraPosition,vW)))+.10)*lit*(.5+p.b); gloss=.5; }
    else { float fd=smoothstep(45.,150.,distance(cameraPosition,vW)); p=mix(p,vec4(.5,.5,.5,.5),max(fd*.55,1.-uAge.w)); a*=m==4?.30+p.b*1.42:p.b*2.; a*=1.+(p.a*2.-1.)*(m==4?vec3(.17,.01,-.18):m==5?vec3(.10,.03,-.08):vec3(.2,.02,-.24)); N=bend(N,p.rg*2.-1.,vP,m==4?1.25:1.);
      if(m==4){ vec2 h=vec2(vW.x+vW.z,vW.y); vec4 n=texture(uNa,vec2(vW.x-vW.z,vW.y+vW.x*.2)*.055); float st=texture(uNa,vec2(h.x*.16,h.y*.012)).g; a=mix(a,a*vec3(.60,.66,.74),smoothstep(.42,.72,n.r)*.65); a=mix(a,a*vec3(1.16,1.03,.82),smoothstep(.50,.76,n.g)*.6); a*=1.-.42*smoothstep(.52,.76,st)*(1.-abs(N.y)); float base=1.-smoothstep(.0,1.3,vLy+(n.b-.5)*1.6); a=mix(a,a*vec3(.50,.56,.36),base*.8*(1.-step(.8,N.y))); a=mix(a,a*vec3(.62,.75,.40),smoothstep(.6,.8,n.a)*max(N.y,0.)*.8); gloss=.10*p.b; }
      else if(m==2){ a*=.82+.3*texture(uNa,vW.xz*.2+vW.y*.1).r; wrap=.12; } else if(m==9) gloss=.45; else if(m==5){ gloss=.16; vec4 w=texture(uNa,vec2(vW.x+vW.z*.35,vW.z-vW.x*.35)*.085+vS*3.),w1=texture(uNa,vP*vec2(.33,.055)+vS); a*=(.80+.40*w.r)*(.90+.20*fract(vS*7.31)); a=mix(a,mix(a,vec3(dot(a,vec3(.36,.52,.12))),.35)*vec3(1.22,1.10,.94),smoothstep(.50,.78,w.g)*.85); a*=1.-.48*smoothstep(.46,.70,w1.b); a=mix(a,vec3(.085,.105,.032)*(.45+1.1*p.b),smoothstep(.54,.68,w.b*.72+w1.g*.28+.10*max(-N.z,0.))*.72); } else if(m==3){ vec4 w=texture(uNa,vec2(vW.x+vW.z,vW.y*.35)*.13+vS); a*=mix(vec3(1.),vec3(.80,.73,.60),smoothstep(.46,.74,w.r)*.62); a*=1.-.24*smoothstep(.52,.75,texture(uNa,vec2((vW.x-vW.z)*.31,vW.y*.02)+vS).g); } else if(m==1){ vec3 gy=vec3(dot(a,vec3(.33,.45,.22)))*vec3(1.10,1.04,.95); a=mix(a,gy,smoothstep(.40,.75,texture(uNa,vec2(vW.x+vW.z,vW.y)*.12+vS).r)*.42); } else if(m==13) wrap=.3; else if(m==6) wrap=.15;
#ifdef KIT
      if(m<4){ float gd=1.-smoothstep(-.1,.55,vLy+(p.b-.5)*.3); a*=mix(vec3(1.),vec3(.55,.52,.42),gd); }
#endif
  } }
#ifndef PLAIN
#if defined(KIT)||defined(TREE)
  if(uSnow>0.&&vM!=11.){ float sn=smoothstep(.30,.62,vN.y+(texture(uNa,vW.xz*.23+vW.y*.07).r-.5)*.55)*uSnow; a=mix(a,vec3(.62,.67,.76),sn*.94); N=normalize(mix(N,vN,sn*.7)); gloss*=1.-sn; }
#endif
  if(vD>.02){ vec2 h=abs(vN.y)>.7?vW.xz:vec2(vW.x+vW.z,vW.y); vec4 n=texture(uNa,h*.19),n1=texture(uNa,h*.47); float cr=abs(n.r-.5)+abs(n1.g-.5)*.35; float k=1.-smoothstep(.0,.05+.05*vD,cr); float hole=smoothstep(1.06-vD*.52,1.12-vD*.52,n.b*.8+n1.r*.35); a*=1.-.72*k*smoothstep(.05,.35,vD); a=mix(a,a*vec3(.44,.40,.38),hole*.85); a*=mix(vec3(1.),vec3(.62,.57,.54),smoothstep(.3,.8,n.a+vD*.35-.2)*vD); }
#endif
#endif
  ${frag || BURNT}
  o=vec4(shade(a,N,vW,wrap,gloss,trans)+em,al);
  if(uFogP.x>0.){ if(vFg.y<1.) o.rgb=mix(o.rgb,dot(o.rgb,vec3(.3,.59,.11))*vec3(.90,.95,1.04)*.92,.42*(1.-vFg.y)); if(veil>0.) o.rgb=mix(o.rgb,fogCol(vec3(vW.x,0.,vW.z)),veil); }
}
#endif`;

export function mat(def = {}, o = {}) {
  const D = { ...def },
    mk = (d, x = {}) =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: U,
        defines: d,
        vertexShader: VS(o.head, o.vert),
        fragmentShader: FS(o.frag),
        vertexColors: true,
        side: o.side ?? THREE.FrontSide,
        extensions: { multiDraw: d.KIT === 1 },
        ...x,
      });
  const m = mk(D, { alphaToCoverage: !!o.a2c });
  m.depth = mk({ ...D, DEPTH: 1 }, { side: o.dside ?? THREE.DoubleSide, colorWrite: false });
  m.make = mk;
  m.D = D;
  return m;
}

// ---- soft pictures that face the player: 0 glow, 1 flame, 2 smoke
export class Sprites {
  constructor(scene, cap, order = 9) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.g = g;
    this.cap = cap;
    this.b = [4, 4, 2].map((s, i) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(['at', 'tone', 'kind'][i], a);
      return a;
    });
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: U,
      vertexShader: `${DECL} ${SMOKEV} in vec4 at,tone; in vec2 kind; out vec2 q; out vec4 c; flat out vec2 k; flat out vec3 lw; out vec3 w; void main(){ q=position.xy; c=tone; k=kind; lw=vec3(0.); if(kind.x>1.5) lw=vec3(turned(uSun,kind.y*6.28+uTime*(kind.y-.5)*.12),warmth(at.xyz)); vec4 v=viewMatrix*vec4(at.xyz,1.); if(kind.x>.5&&kind.x<1.5){ vec3 up=normalize(mix(vec3(0.,1.,0.),(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.5)); v.xyz+=vec3(1.,0.,0.)*q.x*at.w*.6+up*(q.y+.85)*at.w; } else { float a=kind.y*6.28+(kind.x>1.5?uTime*(kind.y-.5)*.12:0.); v.xy+=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a))*at.w; } w=at.xyz; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `${DECL} ${SMOKE} in vec2 q; in vec4 c; flat in vec2 k; flat in vec3 lw; in vec3 w; out vec4 o; void main(){ float r=length(q); if(k.x<.5){ float f=max(0.,1.-r); o=vec4(c.rgb*c.a*f*f*f,0.); }
        else if(k.x<1.5){ float t=uTime*1.5+k.y*17.; vec2 p=q; float y=(p.y+1.)*.5; float n=texture(uNa,vec2(p.x*.13+k.y,y*.17-t*.17)).r-.5,n2=texture(uNa,vec2(p.x*.3+k.y*3.,y*.35-t*.38)).g-.5; p.x+=(n*2.+n2*1.1)*y; float wd=mix(.60,.04,pow(y,.8))*smoothstep(-.02,.18,y); float f=1.-smoothstep(wd*.2,wd+.10,abs(p.x)); f*=1.-smoothstep(.55+n*1.4,1.,y); float h=f*(1.-y*.9); o=vec4(mix(vec3(1.,.13,.01),vec3(1.,.62,.16),smoothstep(.1,.7,h))*(1.2+h*5.)*f,f*.35); }
        else if(k.x>2.5){ float f=smoothstep(1.,.6,r)*c.a; o=vec4(c.rgb*(uSkyA+uSunC*.5)*f,f); } else o=smoke(q,k.y,c.rgb,c.a,clamp(1.-c.a*2.2,0.,1.)*.8,lw.xy,lw.z);
        if(max(o.a,o.r)<.003) discard; }`,
    });
    this.me = new THREE.Mesh(g, m);
    this.me.frustumCulled = false;
    this.me.renderOrder = order;
    scene.add(this.me);
    this.n = 0;
  }
  put(x, y, z, s, k, sd, r, g, b, a) {
    if (this.n >= this.cap || (fog.dark !== null && fog.dark(x, z))) return;
    const i = this.n++,
      q = this.b;
    const p = q[0].array,
      c = q[1].array,
      u = q[2].array,
      j = i * 4; // by hand: no list is made for each of thousands of particles
    p[j] = x;
    p[j + 1] = y;
    p[j + 2] = z;
    p[j + 3] = s;
    c[j] = r;
    c[j + 1] = g;
    c[j + 2] = b;
    c[j + 3] = a;
    u[i * 2] = k;
    u[i * 2 + 1] = sd;
  }
  end() {
    this.g.instanceCount = this.n;
    if (this.n) for (const q of this.b) q.needsUpdate = true; // nothing to draw, nothing to send
    this.n = 0;
  }
}

// The part of the ground that only changes when somebody builds or digs: its greens, the worn edges and the large noise, worked out once for the whole land into four pictures
export const soil = () =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: U,
    vertexShader: 'out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:
      DECL +
      GREENS +
      `in vec2 v; layout(location=0) out vec4 A; layout(location=1) out vec4 B; layout(location=2) out vec4 C; layout(location=3) out vec4 D;
void main(){ vec2 p=v/uL.z-uL.x; vec4 n=textureLod(uNa,p*.021,0.),n2=textureLod(uNa,p*.11,0.); vec2 wp=p+(n2.rg-.5)*1.5+(textureLod(uNa,p*.33,0.).rg-.5)*.5; wp=(wp+uL.x)*uL.z; vec4 m=textureLod(uMask,wp,0.),m2=textureLod(uMask2,wp,0.),m3=textureLod(uMask3,wp,0.); // m road marsh moat rock, m2 yard filled worn bridge, m3 rich ore trees doors
  vec3 gr; if(uBig>.5){ vec2 q=v+((n2.rg-.5)*.6+(n.gb-.5))*14.*uL.z; gr=lands(p,n,n2,textureLod(uReg,q,0.),textureLod(uClime,q,0.),m3.b); } else gr=greens(p,n,n2,textureLod(uReg,v,0.),m3.b);
  gr=mix(gr,mix(vec3(.060,.075,.028),vec3(.115,.085,.040),smoothstep(.35,.7,n2.g))*1.32,smoothstep(.12,.85,m3.b+(n2.r-.5)*.5)*.8); gr=mix(gr,mix(vec3(.105,.150,.036),vec3(.215,.215,.062),smoothstep(.35,.7,n.g*.5+n2.r*.5))*1.28,smoothstep(.2,.7,m3.r)*.8*(uBig>.5?1.-.75*textureLod(uClime,v,0.).g-.45*textureLod(uReg,v,0.).a:1.));
  if(uBig>.5){ float s=(textureLod(uCoast,v,0.).r*255.-128.)/5.+(n2.r-.5)*2.6+(n.b-.5)*2.; vec4 ra=textureLod(uReg,v,0.),rb=textureLod(uClime,v,0.); gr=mix(gr,mix(mix(vec3(.330,.268,.170),vec3(.385,.330,.225),n2.g),vec3(.105,.092,.086),clamp(rb.g+ra.r*.5+ra.g*.6,0.,1.)),smoothstep(3.2,1.4,s)*(1.-.6*rb.b)); }
  A=vec4(sqrt(gr*2.5),texture(uPaint,vec3(p.yx*.093+.3,13.)).b); D=vec4(n2.r,n2.g,n.b,0.); float e=(n2.b-.5)*.4,tr=max(m.r,m2.b); B=C=vec4(0.); if(max(max(tr,max(m.g,m.b)),max(max(m.a,m2.r),max(m2.g,m3.g)))>.02){ B=vec4(tr+e*.9*smoothstep(0.,.25,tr),m.g+e*.5,m.b+e*.2,m.a+e)*step(vec4(.004),vec4(tr,m.gba)); C=vec4(m2.r+e,m2.g+e*.4,m3.g+(n2.r-.5)*.7,0.)*step(vec4(.004),vec4(m2.rg,m3.g,1.)); C.a=smoothstep(.875,.965,m2.b+(n.b-.5)*.05); D.a=1.; } }`,
  });
