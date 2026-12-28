// Painted portraits of the people of the game. face() and child_face() give the numbers (src/sim/face.js); draw() paints them at any age, in any mood, dress and state.
// Pictures are painted once on the graphics chip and kept as bitmaps. warm() at the title screen gets the painter ready, so that the first picture is quick too.
import { N, face, child_face, kin_face, known, is_face, hash } from '../sim/face.js';
import { Defs } from '../sim/defs.js';
import { NAMES, COLS, VERT, SCULPT, PAINT } from './face_paint.js';
export { face, child_face, kin_face, known, is_face };

const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{ const t=cl((x-a)/(b-a)); return t*t*(3-2*t); };
const curve=(p,x)=>{ if (x<=p[0][0]) return p[0][1]; for (let i=1;i<p.length;i++) if (x<=p[i][0]) return mix(p[i-1][1],p[i][1],(x-p[i-1][0])/(p[i][0]-p[i-1][0])); return p.at(-1)[1]; };
const hex=h=>{ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255].map(v=>(v/255)**2); }, ramp=(l,t)=>curve3(l,t), curve3=(l,t)=>[0,1,2].map(i=>curve(l.map(([x,c])=>[x,c[i]]),t));
const times=(c,k)=>c.map((v,i)=>v*(k.length?k[i]:k)), blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const SKINS=[[0,hex('#e8bda0')],[.25,hex('#dcaa86')],[.45,hex('#bd8f6e')],[.68,hex('#8a6047')],[1,hex('#513a2e')]];
const HAIRS=[[0,hex('#1d1512')],[.2,hex('#38241a')],[.4,hex('#5f3c22')],[.6,hex('#96683a')],[.78,hex('#c39b5e')],[.8,hex('#5f3223')],[.9,hex('#7c4830')],[1,hex('#966644')]];
const IRIS={ grey:'#8b9396', blue:'#66859c', green:'#76875f', hazel:'#96753c', brown:'#6d421f', dark:'#3b2114' };

// ---------------------------------------------------------------- dress. hat, cl (cut), pr (thing in the hand), a and b (cloth), h (hat), bg (two colours behind)
export const HATS={ none:0, coif:1, wimple:2, hood:3, straw:4, chaperon:5, crown:6, helm:7, fur:8, feather:9, kerchief:10, circlet:11, wreath:12, cap:13, leather:14, winged:15 };
const CUT={ tunic:0, gown:1, fur:2, apron:3, mail:4, cowl:5, plate:6, shawl:7, swaddle:8, ermine:9 }, THING={ none:0, keys:1, hammer:2, sword:3, book:4, mug:5, herbs:6, dividers:7, bow:8, purse:9, sceptre:10, axe:11, quiver:12, wheat:13 };
const OUT={
  steward:{ hat:'cap', cut:'gown', pr:'keys', a:'#24485a', b:'#c8a24a', h:'#1d2b38', bg:['#6c6a4c','#2e3026'] },
  captain:{ hat:'helm', cut:'mail', pr:'sword', a:'#9c2a22', b:'#d6b04c', h:'#777777', bg:['#7a6d58','#332a22'] },
  smith:{ hat:'leather', cut:'apron', pr:'hammer', a:'#a8793c', b:'#5b3b22', h:'#5b3a20', bg:['#8a4a26','#2b1a14'], soot:1 },
  priest:{ hat:'none', cut:'cowl', pr:'book', a:'#3d342e', b:'#cabb98', h:'#3d342e', bg:['#7b7d70','#37392f'], tonsure:1, she:'wimple' },
  brewer:{ hat:'kerchief', cut:'apron', pr:'mug', a:'#6f8142', b:'#d8c48c', h:'#e0cf9f', bg:['#a07a3a','#3d2a16'], he:'cap', hh:'#8c5a2c' },
  healer:{ hat:'kerchief', cut:'shawl', pr:'herbs', a:'#7690a0', b:'#d9cdb0', h:'#e6dec8', bg:['#66754f','#28301f'], he:'coif' },
  builder:{ hat:'straw', cut:'tunic', pr:'dividers', a:'#b4562a', b:'#e0c081', h:'#cfa85a', bg:['#8f8a78','#3f3c34'] },
  huntsman:{ hat:'feather', cut:'tunic', pr:'bow', a:'#3b5a2c', b:'#c0522a', h:'#2f4a26', bg:['#8a7a45','#2c2c18'], feather:1 },
  merchant:{ hat:'chaperon', cut:'fur', pr:'purse', a:'#6a2c55', b:'#d5a740', h:'#7c1f3a', bg:['#54706c','#1f2d2c'] },
  reeve:{ hat:'straw', cut:'shawl', pr:'wheat', a:'#7d6a34', b:'#a9553a', h:'#6b5230', bg:['#93814a','#34301a'] },
  ruler:{ hat:'crown', cut:'ermine', pr:'sceptre', a:'#9e2b2b', b:'#26406e', h:'#d9a631', bg:['#7d2a20','#3a120e'], gild:2 },
  consort:{ hat:'circlet', cut:'gown', pr:'none', a:'#26406e', b:'#d9b45a', h:'#d9a631', bg:['#7d2a20','#3a120e'], gild:1 },
  heir:{ hat:'circlet', cut:'fur', pr:'none', a:'#9e2b2b', b:'#d9a631', h:'#d9a631', bg:['#26406e','#101c33'], gild:1 },
  kin:{ hat:'none', cut:'gown', pr:'none', a:'#8c3a3a', b:'#d9b45a', h:'#3a3040', bg:['#5d6b62','#252c28'] },
  folk:{ hat:'none', cut:'tunic', pr:'none', a:'#8a6a44', b:'#c9b080', h:'#8a6a44', bg:['#7d7355','#332d20'] },
  fen:{ hat:'wimple', cut:'fur', pr:'none', a:'#2e5b3c', b:'#d9d2c0', h:'#3f7a52', bg:['#6f8a78','#23382c'], gild:1, face:'proud' },
  crag:{ hat:'fur', cut:'fur', pr:'none', a:'#46546c', b:'#d9d2c0', h:'#39445a', bg:['#8a92a0','#2c323e'], gild:1, rank:1 },
  vale:{ hat:'chaperon', cut:'gown', pr:'none', a:'#c7962e', b:'#7a1f1a', h:'#7a1f1a', bg:['#8fa2a8','#35474e'], gild:1, rank:1, feather:2, face:'glad' },
  ember:{ hat:'none', cut:'fur', pr:'axe', a:'#7a2417', b:'#26232a', h:'#26232a', bg:['#a8542c','#2a130d'], gild:1, face:'angry' },
  mere:{ hat:'chaperon', cut:'fur', pr:'purse', a:'#5d86a6', b:'#e3dcc6', h:'#2c4a66', bg:['#7f97a3','#26343f'], gild:1, face:'glad' },
  holt:{ hat:'hood', cut:'shawl', pr:'bow', a:'#4a5b34', b:'#cc6a27', h:'#3b4a2a', bg:['#77804f','#262c18'], face:'proud' },
  tor:{ hat:'helm', cut:'mail', pr:'axe', a:'#3a3638', b:'#c8a24a', h:'#777777', bg:['#83807c','#2b2a2c'], rank:1 },
  ysolt:{ hat:'winged', cut:'plate', pr:'sword', a:'#9e2b2b', b:'#d9d2c0', h:'#c9ced2', bg:['#8a7a5c','#3a3024'] },
  bram:{ hat:'leather', cut:'apron', pr:'quiver', a:'#a5793f', b:'#d9a631', h:'#5a3a22', bg:['#83806e','#36332a'] },
  wren:{ hat:'hood', cut:'tunic', pr:'bow', a:'#5a5136', b:'#e8e2d2', h:'#3d4a3a', bg:['#5f7486','#1c2733'], feather:2 },
};
const ALIAS={ trader:'merchant', 'master builder':'builder', master_builder:'builder', mason:'builder', hunter:'huntsman', guard:'captain', hero_ysolt:'ysolt', hero_bram:'bram', hero_wren:'wren', spouse:'consort', wife:'consort', husband:'consort', lord:'ruler', lady:'ruler', child:'kin', sibling:'kin', cousin:'kin', family:'kin', fenwick:'fen' };
export const JOBS_DRAWN=Object.keys(OUT);
const DYES=['#8a6a44','#6f7a4a','#5a7186','#a2603a','#7a4a52','#4f6a5c','#a88c4e','#6d5f77','#94473a','#587078'];
const SILKS=[['#8c3a3a','#d9b45a'],['#2f4a6e','#cdb98a'],['#4a5b34','#d0a24a'],['#6a3f63','#c9b27a'],['#3f6466','#d9c08a'],['#a8762e','#5a2a22'],['#54483f','#b98a4a']];
const BACKS=[['#7d7355','#332d20'],['#6f7f74','#28332f'],['#8a6a4a','#36241a'],['#77808a','#2b3138'],['#86744a','#32290f'],['#6b6250','#2a2119']];
const SEASON={ spring:[.96,1.10,.92], summer:[1.10,1.03,.82], autumn:[1.12,.92,.74], winter:[.86,.98,1.16] };

// moods: inner and outer brow, lids, mouth curve, open mouth, one side, look aside and down, nod, tilt
const M0={ bin:0, bout:0, up:0, lo:0, mc:0, mo:0, ma:0, gx:0, gy:0, pit:0, rol:0, gap:0 };
const MOODS={ calm:{}, glad:{ bin:.012, bout:.014, up:-.012, lo:.016, mc:.062, mo:0, pit:-.02, rol:.04 }, merry:{ bin:.022, bout:.026, up:-.018, lo:.022, mc:.085, mo:.022, pit:-.05, rol:.06 }, proud:{ bin:.012, bout:.036, up:-.022, lo:-.002, mc:.014, pit:-.13, gy:-.10, rol:-.02 },
  worried:{ bin:.066, bout:-.034, up:.012, lo:-.004, mc:-.040, gx:-.05, pit:.05, rol:.05 }, angry:{ bin:-.070, bout:.026, up:-.018, lo:.014, mc:-.050, pit:.09, gy:.06 }, grieving:{ bin:.074, bout:-.052, up:-.036, lo:.004, mc:-.066, gy:-.26, gx:-.10, pit:.17, rol:.09 }, sly:{ bin:-.028, bout:.030, up:-.028, lo:.018, mc:.026, ma:.034, gx:.30, pit:.05, rol:-.05 }, afraid:{ bin:.075, bout:.0, up:.030, lo:.006, mc:-.03, mo:.02 } };
const MOOD_ALIAS={ happy:'glad', content:'glad', sad:'grieving', grief:'grieving', fear:'afraid', bitter:'angry', cunning:'sly', uneasy:'worried', '':'calm' };
export const MOOD_NAMES=Object.keys(MOODS);
// a word, or the 0..100 of the rules of people with the traits of the person
export function mood_of(m,traits=[]) { if (typeof m==='string') { m=MOOD_ALIAS[m]??m; return MOODS[m]?m:'calm'; } if (!Number.isFinite(m)) return 'calm'; const t=k=>traits.includes?.(k); if (m<=1&&m>0) m*=100; return m<22?(t('gloomy')||t('kind')?'grieving':'angry'):m<40?(t('hot')||t('hard')?'angry':'worried'):t('proud')?'proud':t('greedy')||t('clever')&&m<60?'sly':m>=78?(t('merry')?'merry':'glad'):m>=62||t('merry')?'glad':'calm'; }

// ---------------------------------------------------------------- the person now: every number the painter needs
export function pose(f,o={}) {
  f=face(f); const g=k=>f.n[N[k]], v=k=>(f.n[N[k]]-.5)*2, sd=k=>{ const x=Math.sin(f.s*12.9898+k*78.233)*43758.5453; return x-Math.floor(x); };
  const age=cl(Number.isFinite(+o.age)?+o.age:35,0,110), she=/^(f|w|g)/i.test(o.sex||'m')?1:0, he=1-she, size=o.size||96, small=size<=64;
  const kid=curve([[0,1],[2,.90],[6,.64],[10,.42],[14,.20],[18,0]],age), old=curve([[28,0],[36,0.13],[45,0.36],[55,0.51],[65,0.66],[75,0.86],[85,1]],age), teen=ss(10,18,age), man=he*teen, K=t=>1-kid*t;
  let job=String(o.job||''); job=ALIAS[job]??job; if (!OUT[job]) job=o.rank==='ruler'?'ruler':o.rank&&o.rank!=='folk'?'kin':'folk'; if ((o.rank==='ruler')&&!K_LORD[job]) job='ruler';
  let out={ ...OUT[job] }; if (age<14&&!K_LORD[job]) out={ ...OUT[o.rank==='ruler'?'heir':o.rank&&o.rank!=='folk'?'kin':'folk'], ...(o.rank==='heir'||o.rank==='ruler'?{ hat:'circlet', gild:1 }:{}) };
  if (job==='folk'||job==='kin') { const d=Math.floor(sd(3)*DYES.length); if (job==='folk') { const old_enough=age>=27; out.a=DYES[d]; out.b=DYES[(d+3)%DYES.length]; out.h=DYES[(d+6)%DYES.length]; out.bg=BACKS[Math.floor(sd(16)*BACKS.length)]; out.cut=she?(sd(4)<.5?'shawl':'tunic'):sd(4)<.3?'shawl':'tunic'; out.hat=age<14?'none':she?['kerchief','none',old_enough?'wimple':'none','kerchief','none'][Math.floor(sd(5)*5)]:['none','coif','hood','none','straw'][Math.floor(sd(5)*5)]; } }
  if (job==='kin') out.bg=[['#5d6b62','#252c28'],['#6b5a4c','#2b211a'],['#56657a','#20283a'],['#6f6440','#2c2714'],['#6a4e4a','#2c1a18']][Math.floor(sd(16)*5)];
  if (job==='kin'&&age>=3) { const [a,b]=SILKS[Math.floor(sd(17)*SILKS.length)]; out.a=a; out.b=b; out.cut=age<14?'gown':['gown','gown','fur','gown'][Math.floor(sd(18)*4)]; out.hat=she&&age>24&&sd(19)<.4?'wimple':he&&age>14&&sd(19)<.3?'cap':'none'; out.h=she?'#e2d6bc':b; }
  if (she&&out.she) out.hat=out.she; if (he&&out.he) { out.hat=out.he; out.h=out.hh||out.h; }
  const dye=k=>!k?'':k[0]==='#'?k:Defs.LOOKS.colours[k]||'', L={ c1:dye(o.look?.c1), c2:dye(o.look?.c2) }; if (L.c1&&(out.gild===2||job==='heir'||job==='consort'||job==='captain')) { if (job==='consort') { out.a=L.c2||out.a; out.b=L.c1; } else { out.a=L.c1; out.b=L.c2||out.b; } }
  if (o.hat) out.hat=o.hat; const noble=!!o.rank&&o.rank!=='folk'||!!out.gild;
  if (age<3) out={ ...out, hat:age<1.2?'coif':out.hat==='circlet'?'none':out.hat, cut:'swaddle', pr:'none' };
  const mood=MOODS[mood_of(o.mood??out.face??'calm',o.traits)], ill=o.ill?(typeof o.ill==='number'?cl(o.ill):1):0, dead=!!o.dead, stone=dead&&o.dead!=='faded', wound=o.wound||o.wounded?1:0; const X={ ...M0, ...mood }; if (ill) { X.up-=.022; X.mc-=.014; X.bin+=.02; X.pit+=.05; X.rol+=.05; } if (dead) Object.assign(X,M0);
  const u={}, C={}; const len=v('length'), W=v('width');
  // where he looks: half to one side, the light is on his left
  const turn=f.s%2?1:-1; u.yaw=turn*(.20+.32*sd(1)); if (stone) u.yaw=turn*.30; u.byaw=(turn>0?.62:-.50); u.yaw-=u.byaw; u.pitch=X.pit+.10*old*(age>60?1:.4)+.04*kid; u.roll=X.rol*turn+.05*(sd(2)-.5); u.seed=sd(9)*10;
  // bones
  u.SKW=1+.05*W+.03*kid; u.SKH=1+.03*len+.02*kid; u.W=mix(1+.15*W+.03*man-.055*she,1.10+.05*W,kid*.8); u.JW=mix(.485+.095*v('jaw')+.045*man-.075*she,.40+.02*v('jaw'),kid*.85); u.JY=mix(-.60-.05*len-.03*v('jaw'),-.48,kid); 
  const face_len=.09*len+.03*man-.035*she; u.CY=mix(-1.06-1.25*face_len-.035*v('chin'),-.84,kid*.95); u.CZ=mix(.60+.095*v('chin')+.015*man,.50,kid*.8); u.CR=mix(.150+.032*v('jaw')+.022*man-.034*she,.135,kid*.7); u.CB=(g('cheek')*.9-.1)*K(.95); 
  u.FAT=mix((g('build')-.5)*1.9+.10-old*.45+.12*she,1.15,ss(.12,.8,kid)); u.HOL=cl((.55-g('build'))*.9+(g('cheek')-.5)*.5+old*.55+ill*.55-.1)*K(1); u.BR=(.10+.75*g('brow')*(.45+.55*man)+.12*old)*K(.95);
  // eyes
  u.EX=mix(.315+.030*v('gap'),.325,kid*.6); u.EY=mix(.0,-.13,kid); u.ES=mix(1.06+.13*v('eyes')+.08*she-.02*man,1.30+.06*v('eyes'),kid)-.05*old; u.ET=.02+.09*(sd(6)-.4)-.07*old; 
  const sl=.5+.5*sd(7); u.LIDU=cl(.074+.012*v('eyes')*.8-.006*man+.014*kid-.012*old+.022*(sd(23)-.6)*teen,.040,.11)*(1+X.up/.079); u.LIDL=cl(.043-X.lo+.004*kid,.012,.07); if (dead) { u.LIDU=stone?.0:.05; u.LIDL=stone?.006:.035; } u.GX=-(u.yaw+u.byaw)*(sd(24)<.25&&!small?.35:.95)+X.gx*turn*-1; u.GY=X.gy-.04+.6*u.pitch*0; 
  // nose
  u.NL=mix(-.405-.095*v('nose')-.25*face_len-.035*old+.040*she,-.37,kid*.95); u.NP=mix(1.030+.095*g('nose')+.045*g('hook')+.015*man-.035*she+.02*old,.93,kid*.95); u.NW=mix(.02+1.05*g('wide')*(.48+.52*man)+.12*old,.25+.3*g('wide'),kid*.6); u.NH=(.095*(g('hook')-.45)*(1-.35*she))*K(.95); u.NR=mix(.088-.014*she+.022*g('wide')+.008*man+.010*old,.074,kid); u.NU=mix(.035-.075*g('hook')-.03*old+.012*she,.06,kid*.95);
  // mouth
  u.MY=mix(-.735-.70*face_len-.03*v('nose'),-.60,kid*.97); u.MW=mix(.235+.028*W+.02*g('lips')+.012*man+.012*old,.185,kid*.85); u.LU=mix(.08+.85*g('lips')+.30*she,.75,kid*.7)*(1-.60*old); u.LL=mix(.16+.80*g('lips')+.26*she,.85,kid*.7)*(1-.50*old); u.MC=X.mc+.012-.030*old+.026*(sd(22)-.5)+.008*kid; u.MO=X.mo; u.MA=X.ma*turn+.012*(sd(8)-.5); 
  u.EAR=mix(.94+.14*sd(10)+.05*man,.92,kid); u.NK=mix(.375+.085*g('build')*(.6+.4*man)+.075*man-.03*she-.03*old,.27,kid); u.SH=mix(.90+.16*g('build')+.14*man-.05*she-.08*old,.40,ss(0,1,kid*1.02)); 
  if (f.mark==='crooked') { u.NH+=.05; u.MA+=.02; }
  // brows
  const r1=sd(20)-.5, r2=sd(21)-.5, r3=sd(22)-.5; u.BIN=X.bin+.030*r1-.012*man; u.BOUT=X.bout-.02*old+.035*r2+.008*she; u.BTH=(.033+.026*g('brow'))*(1-.18*she)*K(.55)*(1+.25*man*old);
  Object.assign(u,{ OLD:old, KID:kid, ILL:ill, WOUND:wound, MARK:{ mole:1, scar:age>16?2:0, freckles:3, crooked:4, gap:5, port:6 }[f.mark]||0, SEX:she, STONE:stone?1:0, FADE:dead&&!stone?1:0, GILD:dead?0:out.gild||0, SOOT:out.soot?1:0, CLOSE:0, RANKG:out.rank||o.rank==='ruler'&&0||0, TEAR:(MOOD_ALIAS[o.mood]??o.mood)==='grieving'&&!dead?1:0, SWEAT:ill, BUILD:g('build'), PSIDE:turn, FEATH:out.feather||0, BUP:mix(.26,.42,kid)-.06*old });
  // hair
  const curl=g('curl'), grey=cl(ss(38+22*sd(11),66+14*sd(11),age)*1.15); let hs=she?['braids','loose','wreath','parted','curls','locks'][f.hf%6]:['crop','bowl','back','long','curls','locks'][f.hm%6]; const thin=he*ss(26,70,age)*cl(sd(12)*1.7-.35); 
  let H={ HT:.07, HL:.66, HR:.02, HS:1, HW:.1, HC:curl>.55?curl:curl*.3, HF:0, HB:0, HP:0, HN:0 };
  if (hs==='crop') Object.assign(H,{ HT:.055, HL:.68, HR:.05+.08*sd(13) }); if (hs==='bowl') Object.assign(H,{ HT:.13, HF:.85, HL:.62 }); if (hs==='back') Object.assign(H,{ HT:.10, HP:1, HL:.70, HR:.10, HS:-.45, HW:.10 }); if (hs==='long') Object.assign(H,{ HT:.10, HS:-1.30-.3*sd(14), HW:.22, HL:.66 });
  if (hs==='curls') Object.assign(H,{ HT:.17, HC:Math.max(curl,.75), HL:.62, HS:she?-.95:.0, HW:.38 }); if (hs==='locks') Object.assign(H,{ HT:.12, HS:-.62, HW:.26, HF:.35, HL:.64, HC:Math.max(H.HC,.3) }); if (hs==='braids') Object.assign(H,{ HT:.07, HP:.6, HN:1, HL:.70, HR:.04 }); if (hs==='loose') Object.assign(H,{ HT:.10, HS:-2.0, HW:.34, HL:.68 }); if (hs==='wreath') Object.assign(H,{ HT:.07, HP:.8, HN:3, HL:.68 }); if (hs==='parted') Object.assign(H,{ HT:.09, HS:-.9, HW:.30, HL:.72, HP:.3 });
  if (she&&age<14&&(hs==='wreath')) H.HN=1; if (age<4) { H={ ...H, HT:mix(.028,.07,age/4), HS:age<2?1:Math.max(H.HS,-.4), HN:0, HL:.72, HR:.05, HC:Math.max(H.HC,.35), HF:0 }; }
  H.HL-=.10*kid; H.HL+=.05*old*he; H.HR+=.16*thin; H.HT*=1-.35*thin-.15*old; if (thin>.62) { H.HB=mix(.45,1.02,(thin-.62)/.38); H.HL+=.1; } if (out.tonsure&&he) { H.HB=Math.max(H.HB,.62); H.HL=.66; H.HS=1; H.HP=0; H.HT=.09; H.HN=0; }
  const hat=HATS[out.hat]??0; if (hat) { H.HT=Math.min(H.HT,.055); H.HB=0; H.HF=0; if ([1,2,3,7,10,14].includes(hat)) u.EAR*=[10,14].includes(hat)?1:.05; if (hat===1||hat===14) H.HT=.004; if (hat===10) H.HT=Math.min(H.HT,.05); if ([1,2,3,7].includes(hat)) { H.HN=hat===3?H.HN===1?2:0:H.HN===1&&hat!==2&&hat!==7?1:0; H.HS=1; H.HW=.05; if (hat===2||hat===7) H.HT=.0; } if (H.HN===3&&hat&&hat!==11) { H.HN=0; if (![1,2,3,7].includes(hat)) { H.HS=-1.5; H.HW=.2; } } if (hat===5) H.HS=Math.max(H.HS,-.6); }
  Object.assign(u,H,{ HG:hat, CL:CUT[out.cut]??0, PR:small||o.plain||dead||age<14?0:THING[out.pr]||0, GREY:grey });
  // beard
  const grown=he*ss(16,23,age), bd=o.beard??f.beard; u.STUB=0; u.BRD=0; u.BRL=0; u.MOU=0; u.BRF=0; if (grown>.05&&!(age<3)) { const G=grown; const b={ none:[.12,0,0,0,0], stubble:[.95,0,0,0,0], short:[.85,.074,0,.05,0], full:[.85,.105,.12,.08,0], long:[.85,.11,.62,.09,0], moustache:[.35,0,0,.10,0], goatee:[.35,.08,.10,.07,1], fork:[.8,.10,.42,.08,2] }[bd]||[0,0,0,0,0]; u.STUB=b[0]*G; u.BRD=b[1]*G; u.BRL=b[2]*G; u.MOU=b[3]*G; u.BRF=b[4]; if (age<23) { u.BRL=0; u.BRD*=.5; } if (u.BRD<.05) u.BRD=u.BRL=0; }
  // colours
  let skin=ramp(SKINS,g('skin')); if (kid>.3) skin=blend(skin,times(skin,[1.05,1.03,1.02]),kid); skin=blend(skin,times(skin,[.95,.92,.86]),old*.6); const fair=1-g('skin'); C.skinC=skin; let hair=ramp(HAIRS,g('tone')); if (kid>.25&&g('tone')>.25&&g('tone')<.79) hair=blend(hair,HAIRS[4][1],kid*.55); C.hairC=hair; C.browC=blend(times(hair,.42),[.36,.34,.32],grey*.75); C.irisC=hex(IRIS[f.iris]||IRIS.brown); C.lipC=times(blend(skin,[.52,.10,.08],.40+.20*she*(1-.7*old)*teen),[1-.12*ill,1-.02*ill,1+.1*ill]); if (ill) C.lipC=blend(C.lipC,[.30,.20,.21],.5*ill);
  const dull=(h,k=.22)=>{ const c=hex(h), l=c[0]*.3+c[1]*.55+c[2]*.15; return c.map(v=>mix(v,l,k)*.88); }; C.clA=dull(out.a); C.clB=dull(out.b,.12); C.hatC=dull(out.h); const t=SEASON[o.season]||[1,1,1]; C.bgA=times(hex(out.bg[0]),t); C.bgB=times(hex(out.bg[1]),t); if (dead) { C.bgA=hex('#6d6a5e'); C.bgB=hex('#2f2d28'); }
  // the frame of the picture: small ones come close to the face; a child stands lower in it
  const big=ss(64,200,size), tall=(hat===3||hat===6||hat===4||hat===9||hat===15||hat===8)?.16:0; u.zoom=mix(3.42,4.35,big)+tall+.35*kid*(1-big*.3)-(age<3?.15:0); u.cx=0; u.cy=mix(-.12,-.52,big)+tall*.5-.03*kid; if (u.HN>.5&&u.HN<2.5) u.cy-=.04;
  return { u, C, size, dead };
}
const K_LORD={ fen:1, crag:1, vale:1, ember:1, mere:1, holt:1, tor:1, ysolt:1, bram:1, wren:1 };

// ---------------------------------------------------------------- the painter on the graphics chip
let G=null;
function shader(g,t,s) { const h=g.createShader(t); g.shaderSource(h,s); g.compileShader(h); return h; }
function open_() {
  const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('webgl2',{ alpha:false, antialias:false, depth:false, stencil:false, preserveDrawingBuffer:true, powerPreference:'high-performance' }); if (!g) return { bad:'no webgl2' };
  const ext=g.getExtension('KHR_parallel_shader_compile'), vs=shader(g,g.VERTEX_SHADER,VERT), mk=s=>{ const p=g.createProgram(), fs=shader(g,g.FRAGMENT_SHADER,s); g.attachShader(p,vs); g.attachShader(p,fs); g.bindAttribLocation(p,0,'a'); g.linkProgram(p); return { p, fs }; };
  const z={ c, g, ext, a:mk(SCULPT), b:mk(PAINT), ready:false, w:0 }; c.addEventListener('webglcontextlost',e=>{ e.preventDefault(); if (G===z) G=null; }); return z;
}
const done=z=>!z.ext||[z.a.p,z.b.p].every(p=>z.g.getProgramParameter(p,z.ext.COMPLETION_STATUS_KHR));
function finish(z) { const g=z.g; for (const q of [z.a,z.b]) { if (!g.getProgramParameter(q.p,g.LINK_STATUS)) { z.bad=g.getShaderInfoLog(q.fs)||g.getProgramInfoLog(q.p)||'context lost'; if (!g.isContextLost()) console.error('faces: '+z.bad); return; } q.u={}; for (const n of ['U','C','R','A','D','P','Z','PRE']) q.u[n]=g.getUniformLocation(q.p,n); }
  const b=g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER,b); g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0,2,g.FLOAT,false,0,0); z.t=[g.createTexture(),g.createTexture()]; z.f=g.createFramebuffer(); z.pf=g.createFramebuffer(); z.pt=g.createTexture(); z.ready=true; }
const paintr=()=>{ if (!G) G=open_(); if (!G.ready&&!G.bad) finish(G); return G; };
// Ready the painter without a stop. Call it once early (the title screen). Resolves true, or false where there is no graphics chip to paint with.
export async function warm() { if (!G) G=open_(); const z=G; while (!z.bad&&!z.ready&&!done(z)) await new Promise(r=>setTimeout(r,30)); const p=paintr(); if (p.ready) { render(face(1),{ size:24, px:1 }); } return !!p.ready; }
export const painter_state=()=>({ ready:!!G?.ready, bad:G?.bad||'' });
const TILE=8, FLOATS=new Float32Array(Math.ceil(NAMES.length/4)*4), COLF=new Float32Array(COLS.length*3);
function render(f,o) {
  const z=paintr(); if (!z.ready) return null; const g=z.g, { u, C, size }=pose(f,o), px=Math.round(size*(o.px||2)), W=Math.min(1024,px<=150?px*2:px), S=o.sculpt||(Math.round((W<=300?W:W*.60)/8)*8);
  NAMES.forEach((n,i)=>{ const v=u[n]; if (!Number.isFinite(v)) throw new Error('faces: '+n+' is '+v); FLOATS[i]=v; }); COLS.forEach((n,i)=>COLF.set(C[n],i*3));
  if (z.w!==S) { z.w=S; z.lv=Math.floor(Math.log2(S))+1; for (let i=0;i<2;i++) { g.deleteTexture(z.t[i]); z.t[i]=g.createTexture(); g.activeTexture(g.TEXTURE0+i); g.bindTexture(g.TEXTURE_2D,z.t[i]); g.texStorage2D(g.TEXTURE_2D,z.lv,g.RGBA8,S,S); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE); }
    z.pw=Math.ceil(S/TILE); g.deleteTexture(z.pt); z.pt=g.createTexture(); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D,z.pt); g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,z.pw,z.pw); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER,z.pf); g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,z.pt,0);
    g.bindFramebuffer(g.FRAMEBUFFER,z.f); g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,z.t[0],0); g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT1,g.TEXTURE_2D,z.t[1],0); }
  const set=(q,w)=>{ g.useProgram(q.p); g.uniform4fv(q.u.U,FLOATS); g.uniform3fv(q.u.C,COLF); g.uniform2f(q.u.R,w,w); g.viewport(0,0,w,w); };
  // first a coarse look at how far away the model is, tile by tile, then the model itself
  g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D,null); g.bindFramebuffer(g.FRAMEBUFFER,z.pf); set(z.a,S); g.uniform1i(z.a.u.Z,2); g.uniform2f(z.a.u.PRE,1,TILE); g.uniform2f(z.a.u.R,S/TILE,S/TILE); g.viewport(0,0,z.pw,z.pw); g.drawArrays(g.TRIANGLES,0,3);
  g.bindTexture(g.TEXTURE_2D,z.pt); g.bindFramebuffer(g.FRAMEBUFFER,z.f); g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]); set(z.a,S); g.uniform2f(z.a.u.PRE,0,TILE); g.drawArrays(g.TRIANGLES,0,3);
  for (let i=0;i<2;i++) { g.activeTexture(g.TEXTURE0+i); g.bindTexture(g.TEXTURE_2D,z.t[i]); g.generateMipmap(g.TEXTURE_2D); }
  if (z.c.width!==W) { z.c.width=z.c.height=W; } g.bindFramebuffer(g.FRAMEBUFFER,null); set(z.b,W); g.uniform1i(z.b.u.A,0); g.uniform1i(z.b.u.D,1);
  const big=cl((size-48)/200); g.uniform4f(z.b.u.P,o.raw?9:mix(.80,.62,big),o.raw?0:mix(.65,.9,big),Math.max(0,Math.log2(S/W)),size>150?1:0); g.drawArrays(g.TRIANGLES,0,3);
  const c=document.createElement('canvas'); c.width=c.height=px; const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(z.c,0,0,W,W,0,0,px,px); return c;
}
// pictures already painted, the least used go first
const KEEP=new Map(); let kept=0; const ROOM=40e6;
export function portrait(f,o={}) {
  const size=o.size||96, px=o.px||2, k=JSON.stringify([f,o.age===undefined?35:o.age<20?Math.round(o.age*2)/2:Math.round(o.age),o.sex,o.job,mood_of(o.mood??-1/0,o.traits),o.mood===undefined,!!o.ill&&(+o.ill||1),o.dead?(o.dead==='faded'?2:1):0,o.rank,o.season,size,px,!!(o.wound||o.wounded),o.look?.c1,o.look?.c2,o.hat,o.beard,o.plain,o.raw,o.sculpt]);
  let c=KEEP.get(k); if (c) { KEEP.delete(k); KEEP.set(k,c); return c; } c=render(f,{ ...o, size, px })||plain(size*px); KEEP.set(k,c); kept+=c.width*c.width*4; for (const [q,d] of KEEP) { if (kept<ROOM||q===k) break; KEEP.delete(q); kept-=d.width*d.width*4; } return c;
}
export const forget=()=>{ KEEP.clear(); kept=0; };
export const lose=()=>{ G?.g?.getExtension('WEBGL_lose_context')?.loseContext(); G=null; };      // gives the chip's memory back; the painter starts again by itself
// where there is no graphics chip: a quiet dark head on a panel, never an error
function plain(px) { const c=document.createElement('canvas'); c.width=c.height=px; const x=c.getContext('2d'); x.fillStyle='#5b4a33'; x.fillRect(0,0,px,px); x.fillStyle='#2c2013'; x.beginPath(); x.ellipse(px*.5,px*.42,px*.17,px*.23,0,0,7); x.ellipse(px*.5,px*1.05,px*.4,px*.38,0,0,7); x.fill(); return c; }
export function draw(ctx,f,o={}) { const s=o.size||96, c=portrait(f,o); ctx.imageSmoothingQuality='high'; ctx.drawImage(c,o.x||0,o.y||0,s,s); return c; }
export { frame, framed, view_of, tree, tree_layout, arms, arms_of } from './house_art.js';
