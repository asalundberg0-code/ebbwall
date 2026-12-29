// Build once when a route changes. Use mat({}) for both meshes.
// line(kind, [[x,z], ...], (x,z)=>groundY, {width, lift, look, ...})
// Also accepts {x,z} and sim {x,y}. Width is the full width in tiles.
// For junctions, pass the other polylines of the same surface in opts.branches.
// For separate levels (e.g. rail over road) build separate lines with different lifts.
// Bridges interpolate bank heights with an optional rise. Tunnel faces the first point.
// opts.deck = (s, x, z) => y gives the height of the surface itself, s tiles from the start: part of a long bridge, or a road over a bridge.
// steelBridge: a truss for cars; opts.towers = [from, whole] hangs it on two towers, for a line that begins `from` tiles into a bridge `whole` long.
// dyke([[x,z], ...], heightAt) -> { geo, far }: a bank of earth with a stone foot. mouth(width) -> { geo, far }: a tunnel mouth, seen from +z.
// opts.bare: no walls, rails or trusses at the sides, where two bridges cross. opts.skirt: how deep the sides reach into the ground (0.18).
// TRAIN: engines and wagons, nose to +z, standing on the rails.
import * as THREE from 'three';
import { bx, cy, rod, lie, part, M, C } from '../models.js';
import { model, palette } from './city_bits.js';

const W = {dirt:1.55,paved:2.02,stoneBridge:2.35,railway:1.63,ironBridge:2.12,asphalt:2.61,highway:4.82,tunnel:2.47,runway:5.4,maglev:1.56,steelBridge:2.9};
export const KINDS = Object.keys(W);
const steel=C.steel, dark=C.dark, gold='#edac3e', white='#f4edcf', tar='#424851', basalt='#716d6c|10', concrete='#aab1b1', iron='#944530|9', ice='#65fff3',
 sides=[-1,1], epsilon=1e-6;
const mix=(a,b,t)=>a+t*(b-a);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(p)=>({x:p.x??p[0],z:p.z??p.y??p[1]});

// Keep a single section for each bend. Limit the projection onto either
// adjoining leg so even a pair of short, opposed bends cannot invert a strip.
function path(points,r) {
 const nodes=[];
 for(const p of points.map(point)){
   if(!Number.isFinite(p.x)||!Number.isFinite(p.z))throw new TypeError('Invalid route point');
   const a=nodes.at(-1), b=nodes.at(-2);
   if(a&&distance(a,p)<epsilon)continue;
   if(b && Math.abs(distance(b,p)-distance(b,a)-distance(a,p))<1e-9)nodes.pop();
   nodes.push(p);
 }
 let total=0;
 const edges=nodes.slice(1).map((b,i)=>{
   const a=nodes[i],l=distance(a,b),nx=(b.z-a.z)/l,nz=(a.x-b.x)/l;
   a.s=total;total+=l;b.s=total;
   return {a,b,l,nx,nz,cuts:[],junctions:[]};
 });
 const loop=edges.length>2&&distance(nodes[0],nodes.at(-1))<epsilon;
 for(const [i,p] of nodes.entries()){
   const a=edges[i-1]??(loop&&edges.at(-1)),b=edges[i]??(loop&&edges[0]);
   if(!a&&!b)continue;
   if(a&&b){
     const d=1+a.nx*b.nx+a.nz*b.nz;
     // The two legs of an exact reversal share a cap.
     if(d<1e-6){p.turn=true;continue;}
     const m=Math.min(1/d,1.85/Math.sqrt(2*d),.48*Math.min(a.l,b.l)/(r*Math.max(1e-9,Math.sqrt(Math.max(0,d*(2-d))))));
     p.nx=(a.nx+b.nx)*m;p.nz=(a.nz+b.nz)*m;
   } else {p.nx=(a||b).nx;p.nz=(a||b).nz;}
 }
 for(const e of edges){
  const end=p=>p.turn?{...p,nx:e.nx,nz:e.nz}:p;
  e.a=end(e.a);e.b=end(e.b);
  e.poly=[xz(e.a,-r),xz(e.b,-r),xz(e.b,r),xz(e.a,r)];
 }
 return {edges,total,loop};
}
const xz=(p,u)=>[p.x+p.nx*u,p.z+p.nz*u];
function section(e,s){
 const t=(s-e.a.s)/e.l;
 return {s,x:mix(e.a.x,e.b.x,t),z:mix(e.a.z,e.b.z,t),nx:mix(e.a.nx,e.b.nx,t),nz:mix(e.a.nz,e.b.nz,t)};
}

// Convex footprints are clockwise in x,z. At a crossing the first surface
// owns the overlap. Clip later strips, including T ends and exact retracing.
const side=([x,z],[X,Z],[a,b])=>(a-x)*(Z-z)-(b-z)*(X-x);
function clip(poly,a,b,sign=1){
 const out=[];
 let p=poly.at(-1);
 for(const q of poly){
  const d=sign*side(a,b,p), f=sign*side(a,b,q);
  if((d>1e-9&&f< -1e-9)||(d< -1e-9&&f>1e-9)){
   const t=d/(d-f);
   out.push([mix(p[0],q[0],t),mix(p[1],q[1],t)]);
  }
  if(f>=-1e-9)out.push(q);
  p=q;
 }
 return out;
}
function subtract(poly,mask){
 const pieces=[];
 for(let i=0;i<mask.length&&poly.length;i++){
  const a=mask[i],b=mask[(i+1)%mask.length];
  if(poly.every(q=>side(a,b,q)<=1e-9)){pieces.push(poly);break;}
  const outside=clip(poly,a,b,-1);
  if(outside.length>2)pieces.push(outside);
  poly=clip(poly,a,b);
 }
 return pieces;
}
function junctions(edges){
 // Sweep the short axis of each candidate set before doing polygon work.
 const sorted=edges.map((e,i)=>{
  const xs=e.poly.map(p=>p[0]),zs=e.poly.map(p=>p[1]);
  return {e,i,x:Math.min(...xs),X:Math.max(...xs),z:Math.min(...zs),Z:Math.max(...zs)};
 }).sort((a,b)=>a.x-b.x);
 let found=false;
 for(let i=0;i<sorted.length;i++){
  const a=sorted[i];
  for(let j=i+1;j<sorted.length&&sorted[j].x<a.X;j++){
   const b=sorted[j];
   if(b.z>=a.Z||b.Z<=a.z)continue;
   let overlap=a.e.poly;
   for(let k=0;k<4;k++)overlap=clip(overlap,b.e.poly[k],b.e.poly[(k+1)%4]);
   if(overlap.length<3||!overlap.some(p=>Math.abs(side(overlap[0],overlap[1],p))>1e-8))continue;
   found=true;
   (a.i<b.i?b:a).e.cuts.push((a.i<b.i?a:b).e.poly);
   for(const {e} of [a,b]){
    const s=overlap.map(([x,z])=>e.a.s+(z-e.a.z)*e.nx-(x-e.a.x)*e.nz);
    e.junctions.push([Math.min(...s),Math.max(...s)]);
   }
  }
 }
 return found;
}

// Shared piecewise planar ground at junctions. Triangulating both roads on
// the same lattice keeps newly cut edges exactly on the through road.
function drape(poly,step,height,emit){
 const X=poly.map(p=>p[0]/step),Z=poly.map(p=>p[1]/step);
 for(let i=Math.floor(Math.min(...X));i<Math.max(...X);i++)for(let j=Math.floor(Math.min(...Z));j<Math.max(...Z);j++){
  const x=i*step,z=j*step, a=[x,z],b=[x,z+step],c=[x+step,z+step],d=[x+step,z];
  let cell=poly;
  for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])cell=clip(cell,p,q);
  if(cell.length<3)continue;
  for(const k of sides){
   const poly=clip(cell,c,a,k);
   if(poly.length<3)continue;
   const A=height(...a),B=height(...(k===1?b:d)),C=height(...c);
   emit(poly.map(([u,v])=>{
    const l=(u-x)/step,m=(v-z)/step;
    return [u,A+(B-A)*Math.max(l,m)+(C-B)*Math.min(l,m),v];
   }));
  }
 }
}

// Directly emit flat-shaded strips into one set of solid material attributes.
// Round before rejecting slivers at a clipped edge (the GPU uses float32).
function surface(){
 const positions=[],colors=[],mt=[],swatches=new Map();
 function face(c,p){
  if(p.length<3)return;
  if(!swatches.has(c)){
   const [hex,m=0]=c.split('|');
   swatches.set(c,[new THREE.Color(hex).toArray(),+m]);
  }
  const [rgb,m]=swatches.get(c),a=p[0].map(Math.fround);
  for(let i=2;i<p.length;i++){
   const b=p[i-1].map(Math.fround),d=p[i].map(Math.fround);
   const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2];
   if(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)<1e-9)continue;
   positions.push(...a,...b,...d);colors.push(...rgb,...rgb,...rgb);mt.push(m,m,m);
  }
 }
 function finish(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('mt',new THREE.Float32BufferAttribute(mt,1));
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(mt.length*2),2));
  g.computeVertexNormals();
  return g;
 }
 return {face,finish};
}

// Inlay rut, kerb, sleeper and lane colours into the surface itself. Each
// column has a fixed width and all columns change rows at the same stations.
function paint(kind,far,look,r,crossing,bridge){
 const road={dirt:'#be9360|8',paved:look.stone,stoneBridge:'#c6ac87|4',railway:basalt,ironBridge:'#564d46|1',maglev:'#465461|9',steelBridge:'#4a4f55'}[kind]??tar;
 const lines=[],extra=[];
 let period=0,on=0;
 const pair=(x,w,c,d)=>{for(const s of sides)lines.push([s*x-w,s*x+w,c,d]);};
 const dash=(x,w,c)=>lines.push([x-w,x+w,c,road]);
 switch(kind){
 case 'dirt':
 pair(.884,.116,'#946538|8');
 if(!far)pair(.443,.11,'#a47849|8');
 break;
 case 'paved':case 'stoneBridge':
 pair(.918,.082,'#ded1b5|4');
 if(!far)pair(.736,.026,'#887862|4');
 break;
 case 'asphalt':case 'tunnel':case 'steelBridge':
 pair(.866,.023,white);dash(0,.029,gold);period=1.42;on=.761;break;
 case 'highway':
 pair(.944,.014,white);pair(.492,.014,white,road);pair(.072,.012,gold);
 lines.push([-.06,.06,concrete]);period=1.73;on=.872;break;
 case 'runway':
 pair(.902,.017,white);dash(0,.028,white);period=2.107;on=1.216;
 if(!far)for(let i=0;i<5;i++)pair(.196+i*.144,.046,white,road);
 break;
 case 'ironBridge':case 'railway':
 lines.push([-.829,.829,'#73503d|1',road]);period=.428;on=.176;break;
 case 'maglev':
 pair(.821,.179,'#e2e8de|9');pair(.52,.057,ice);lines.push([-.174,.174,steel]);break;
 }
 const bounds=[-1,1,...lines.flatMap(([a,b])=>[a,b])];
 // Split wide strips as well, so a crown or a dip under the lane is sampled.
 if(!far) for(let i=1;i<(W[kind]>3?6:2);i++)extra.push(2*i/(W[kind]>3?6:2)-1);
 const coarse=far ? [-1,...(kind==='maglev'?[-.67,.67]:kind==='highway'?[-.06,.06]:kind==='railway'||kind==='ironBridge'?[-.6,-.47,.47,.6]:kind==='asphalt'||kind==='tunnel'||kind==='steelBridge'||kind==='runway'?[-.036,.036]:[]),1]:
 [...new Set([...bounds,...extra])].sort((a,b)=>a-b);
 const cols=[];
 // Cap the unsupported width of the coarse mesh, too.
 for(let i=1;i<coarse.length;i++){
  const a=coarse[i-1],b=coarse[i];
  const n=far&&!crossing&&!bridge?Math.ceil((b-a)*r/1.05):1;
  for(let j=0;j<n;j++)cols.push(mix(a,b,j/n));
 }
 cols.push(1);
 const color=(u,s,length,junction)=>{
  if(junction)return road;
  if(far){
   if(kind==='railway'||kind==='ironBridge')return Math.abs(u)>.469&&Math.abs(u)<.601?steel:road;
   if(kind==='maglev')return Math.abs(u)>.66?ice:road;
   if(kind==='runway')return Math.abs(u)<.04&&s%period<on?white:road;
  }
  for(const [a,b,c,d] of lines)if(u>=a&&u<=b){
    if(!d)return c;
    if(kind==='runway'&&a*b>0){
     const t=Math.min(s,length-s)/Math.min(length*.25,2);
     return t>.19&&t<.91?c:d;
    }
    return far&&kind!=='runway'?road:s%period<on?c:d;
  }
  return road;
 };
 return {cols,color,period:far&&kind!=='runway'?0:period,on};
}

export function line(kind,points,heightAt=()=>0,opts={}){
 if(!Object.hasOwn(W,kind))throw new RangeError('Unknown route '+kind);
 const r=(opts.width??W[kind])/2;
 if(!(r>0&&Number.isFinite(r)))throw new RangeError('Invalid width');
 const routes=[points,...(opts.branches??[])].map(ps=>path(ps,r)).filter(p=>p.total>0);
 const crossing=junctions(routes.flatMap(p=>p.edges));
 const stone=kind==='stoneBridge',truss=kind==='ironBridge'||kind==='steelBridge',bridge=stone||truss, track=kind==='railway'||kind==='ironBridge', elevated=kind==='maglev',
 look=palette(opts.look),lift=opts.lift??(elevated?1.52:track?.111:.067);
 const skirt=opts.skirt??.18;
 function build(far){
 const {cols,color,period,on}=paint(kind,far,look,r,crossing,bridge),{face,finish}=surface(),details=[];
 const step=opts.step??(far?(bridge||crossing?1.32:1.01):.52);
 if(!(step>0&&Number.isFinite(step)))throw new RangeError('Invalid step');
 const ground=(x,z)=>heightAt(x,z)+lift;
 // Keep the same grade on either side of every clip. At a convex crest,
 // compensate for the chord's dip below the sampled ground.
 const gridStep=far?1.31:.69,grid=new Map();
 function gridHeight(x,z){
  const key=Math.round(x/gridStep)+','+Math.round(z/gridStep);
  if(!grid.has(key)){
   const y=ground(x,z);
   let raise=0;
   for(const [dx,dz] of [[0,gridStep],[gridStep,0],[gridStep,gridStep]]){
    for(const u of sides){
     const X=x+dx*u,Z=z+dz*u;
     raise=Math.max(raise,heightAt((x+X)/2,(z+Z)/2)+.033-(y+ground(X,Z))/2);
    }
   }
   grid.set(key,y+raise);
  }
  return grid.get(key);
 }
 for(const {edges,total,loop} of routes){
   const start=edges[0].a,end=edges.at(-1).b,h0=ground(start.x,start.z),h1=ground(end.x,end.z);
   const spans=Math.max(1,Math.round(total/4.16)),bay=total/spans;
   function at(p,u=0,dy=0){
    const [x,z]=xz(p,u*r),t=p.s/total;
    const y=opts.deck?opts.deck(p.s,x,z)+(opts.lift??0):bridge?mix(h0,h1,t)+4*t*(1-t)*(opts.rise??Math.min(.38,total*.041)):ground(x,z);
    return [x,y+dy+(p.raise??0),z];
   }
   const floor=(s)=>{
    if(!stone)return truss?-.269:elevated?-.287:-.18;
    const t=2*Math.abs(s/bay-Math.floor(s/bay)-.5);
    return -.249-Math.min(1.55,bay*.4)*(1-Math.sqrt(Math.max(0,1-(t/.91)**2)));
   };
   // A boxed strip, with independent heights at the ends for the arch soffit.
   function beam(a,b,l,h,y,Y,c,begin,finish,y2=y){
    const A=at(a,l,Y),B=at(b,l,Y),D=at(a,h,Y),E=at(b,h,Y),
      a0=at(a,l,y),b0=at(b,l,y2),d0=at(a,h,y),e0=at(b,h,y2);
    if(Y!==0)face(c,[A,B,E,D]);
    face(c,[a0,b0,B,A]);face(c,[D,E,e0,d0]);
    if(y<0&&(bridge||elevated))face(c,[a0,d0,e0,b0]);
    if(begin)face(c,[a0,A,D,d0]);
    if(finish)face(c,[b0,e0,E,B]);
   }
   for(const e of edges){
    const stops=[e.a.s,e.b.s];
    const stop=s=>{if(s>e.a.s+epsilon&&s<e.b.s-epsilon)stops.push(s);};
    const n=Math.ceil(e.l/step);
    for(let j=1;j<n;j++)stop(e.a.s+e.l*j/n);
    if(period)for(let s=Math.floor(e.a.s/period)*period;s<e.b.s;s+=period){stop(s);stop(s+on);}
    if(stone)for(let j=Math.floor(e.a.s/bay);j<e.b.s/bay;j++)for(const f of (far?[0,.5]:[0,.045,.106,.248,.5,.752,.894,.955]))stop((j+f)*bay);
    if(!far&&kind==='runway')for(const f of [.19,.91]){const d=f*Math.min(total*.25,2);stop(d);stop(total-d);}
    for(const [a,b] of e.junctions){stop(a-.125);stop(b+.125);}
    stops.sort((a,b)=>a-b);
    const rows=stops.filter((s,i)=>!i||s-stops[i-1]>epsilon).map(s=>section(e,s));
    if(!crossing&&!bridge&&!elevated&&!opts.deck){
     // Sample the diagonal and the edges of each cell before changing any
     // vertex. Share the correction across the row, including the kerbs.
     const raise=new Float32Array(rows.length);
     function deficit(a,b){
      return heightAt((a[0]+b[0])/2,(a[2]+b[2])/2)+.029-(a[1]+b[1])/2;
     }
     for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      let A=at(a,-1),B=at(b,-1),d=deficit(A,B);
      for(let j=1;j<cols.length;j++){
       const D=at(a,cols[j]),E=at(b,cols[j]);
       d=Math.max(d,deficit(A,E),deficit(D,E),deficit(A,D),deficit(B,E));
       A=D;B=E;
      }
      raise[i-1]=Math.max(raise[i-1],d);
      raise[i]=Math.max(0,d);
     }
     rows.forEach((p,i)=>p.raise=raise[i]);
    }
    const inJunction=s=>e.junctions.some(([a,b])=>s>a-.125&&s<b+.125);
    for(let i=1;i<rows.length;i++){
     const a=rows[i-1],b=rows[i],s=(a.s+b.s)*.5, junction=inJunction(s);
     const begin=!loop&&a.s<epsilon,finish=!loop&&b.s>total-epsilon;
     for(let j=1;j<cols.length;j++){
      const l=cols[j-1],h=cols[j],c=color((l+h)*.5,s,total,junction);
      if(!crossing)face(c,[at(a,l),at(b,l),at(b,h),at(a,h)]);
      else{
       let polygons=[[xz(a,l*r),xz(b,l*r),xz(b,h*r),xz(a,h*r)]];
       for(const mask of e.cuts)polygons=polygons.flatMap(p=>subtract(p,mask));
       for(const poly of polygons)drape(poly,gridStep,gridHeight,p=>face(c,p));
      }
     }
     if(!junction&&(!far||bridge||elevated||opts.skirt)){
      const c=stone?look.stone:truss?iron:elevated?steel:kind==='dirt'?'#805132|8':basalt;
      // Sides and caps share the exact same sampled columns as the road.
      if(bridge||elevated)beam(a,b,-1,1,floor(a.s),0,c,begin,finish,floor(b.s));
      else {
       for(const u of sides){
        const p=[at(a,u,-skirt),at(b,u,-skirt),at(b,u),at(a,u)];
        face(c,u===1?p.reverse():p);
       }
       if(begin||finish)for(let j=1;j<cols.length;j++){
        const cap=p=>[at(p,cols[j-1],-skirt),at(p,cols[j-1]),at(p,cols[j]),at(p,cols[j],-skirt)];
        if(begin)face(c,cap(a)); if(finish)face(c,cap(b).reverse());
       }
      }
     }
     if(junction)continue;
     if(!opts.bare||track)for(const u of sides){
      if(stone){
        beam(a,b,u*.916-.07,u*.916+.07,0,.344,look.stone,begin,finish);
        if(!far)beam(a,b,u*.916-.081,u*.916+.081,.344,.409,'#e1c9a2|4',begin,finish);
      }
      if(!far&&track)beam(a,b,u*.529-.039,u*.529+.039,0,.084,steel,begin,finish);
      if(!far&&kind==='highway'&&!opts.bare)beam(a,b,u*.982-.016,u*.982+.016,.211,.328,steel,begin,finish);
     }
    }
    // Distances accumulate over the entire path, including around corners.
    function repeat(interval,fn,offset=interval/2){
     for(let j=Math.max(0,Math.ceil((e.a.s-offset)/interval));j*interval+offset<e.b.s;j++){
      const s=j*interval+offset;
      if(!inJunction(s))fn(section(e,s),j);
     }
    }
    const yaw=Math.atan2(-e.nz,e.nx);
    const box=(p,u,y,w,h,d,c)=>details.push(bx(w,h,d,c,0,0,0,yaw).translate(...at(p,u,y)));
    if(!far&&kind==='highway'&&!opts.bare){
     repeat(1.19,p=>{for(const u of sides)box(p,u*.982,0,.061,.261,.069,dark);});
     repeat(4.6,(p,j)=>{
      const u=j%2?1:-1;
      details.push(rod(at(p,u*.974,0),at(p,u*.974,1.688),.059,dark),rod(at(p,u*.974,1.665),at(p,u*.72,1.94),.056,steel));
      box(p,u*.705,1.828,.41,.096,.149,C.glow);box(p,u*.705,1.924,.438,.066,.171,dark);
     },Math.min(1.12,total*.5));
    }
    if(!far&&kind==='runway')repeat(1.74,p=>{for(const u of sides)box(p,u*.969,0,.127,.068,.103,C.glow);});
    if(elevated){
     repeat(3.64,p=>{
       const [x,y,z]=at(p),base=heightAt(x,z)-.08;
       if(y-base>.28)details.push(bx(.32,y-base-.269,.374,concrete,x,base,z,yaw));
       if(!far)box(p,0,-.487,r*1.676,.222,.42,steel);
     },Math.min(total*.5,1.1));
    }
    if(bridge){
    const pier=p=>{
     const [x,y,z]=at(p),base=Math.min(heightAt(x,z)-.27,y-1.83);
     details.push(bx(2*r+.087,y-base-.228,.386,look.stone,x,base,z,yaw));
     if(!far)for(const u of sides)details.push(cy(.231,.344,y-base-.05,6,look.stone,...at(p,u,base-y)));
    };
    repeat(bay,pier,0);
    if(e===edges.at(-1)&&!loop)pier(e.b);
    }
    if(truss&&!opts.bare){
     const n=Math.max(1,Math.round(e.l/1.403));
     for(const u of sides){
       const v=u*.912;
       if(far)details.push(rod(at(e.a,v,1.054),at(e.b,v,1.054),.093,iron));
       for(let j=0;j<=n;j++){
        const p=section(e,e.a.s+e.l*j/n);
        if((j!==0||e===edges[0])&&(!far||j===0||j===n))box(p,v,0,.11,1.083,.117,iron);
        if(j<n&&!far)details.push(rod(at(p,v,1.054),at(section(e,e.a.s+e.l*(j+1)/n),v,1.054),.093,iron));
        if(j<n&&!far)details.push(rod(at(p,v,j%2?1.052:.04),at(section(e,e.a.s+e.l*(j+1)/n),v,j%2?.04:1.052),.071,iron));
       }
     }
    }
   }
   if(opts.towers)details.push(...hang(edges,r,at,heightAt,opts.towers,far));
   if(kind==='tunnel'){
     const e=edges.at(-1);
     details.push(...portal(r,far).map(g=>g.rotateY(Math.atan2(e.nz,-e.nx)).translate(...at(end))));
   }
 }
 const g=finish();
 return details.length?M([g,...details]):g;
 }
 return {geo:build(false),far:build(true)};
}

// Two towers and the cables between them. The part of the bridge that is not built yet has none.
function hang(edges,r,at,heightAt,[from,whole],far){
 const out=[],T=[whole*.22,whole*.78],high=Math.min(7,1.6+whole*.13),red='#8f3f33|9',
  total=edges.at(-1).b.s,
  spot=s=>{const e=edges.find(e=>s<=e.b.s+epsilon)??edges.at(-1);return section(e,Math.min(Math.max(s,e.a.s),e.b.s));},
  // height of the cable over the road
  sag=v=>{const s=Math.min(whole,Math.max(0,v));return s<T[0]?mix(.5,high,(s/T[0])**1.4):s>T[1]?mix(.5,high,((whole-s)/(whole-T[1]))**1.4):.75+(high-.75)*(2*(s-T[0])/(T[1]-T[0])-1)**2;};
 for(const t of T){
  const s=t-from;
  if(s<0||s>total)continue;
  const p=spot(s),[x,y,z]=at(p),base=Math.min(heightAt(x,z)-.3,y-1);
  for(const u of sides){
   const a=at(p,u*1.1);
   out.push(rod([a[0],base,a[2]],[a[0],y+high+.25,a[2]],.34,red));
   if(!far)out.push(rod([a[0],base,a[2]],[a[0],y-.5,a[2]],.62,concrete));
  }
  for(const h of far?[high]:[1.75,high*.62,high])out.push(rod(at(p,-1.1,h),at(p,1.1,h),.24,red));
 }
 const step=far?2.8:1.1,n=Math.max(1,Math.round(total/step));
 for(const u of sides)for(let i=0;i<n;i++){
  const a=i*total/n,b=(i+1)*total/n,p=spot(a),q=spot(b);
  out.push(rod(at(p,u*1.04,sag(from+a)),at(q,u*1.04,sag(from+b)),far?.13:.1,'#5b5450|9'));
  if(!far&&i&&sag(from+a)>1.1)out.push(rod(at(p,u*1.04,sag(from+a)),at(p,u*1.04,.1),.03,'#5b5450|9'));
 }
 return out;
}

export function mouth(width){
 return {geo:M(portal(width/2,false)),far:M(portal(width/2,true))};
}

export function dyke(points,heightAt=()=>0){
 const p=path(points,1.35),
  // across: how far out, how high, colour of the strip up to the next one
  rows=[[-1,-.25,'#8d8779|4'],[-.78,.2,'#6f7f45|8'],[-.3,.78,'#b79a6c|8'],[.3,.78,'#6f7f45|8'],[.78,.2,'#8d8779|4'],[1,-.25]];
 const build=far=>{
  const {face,finish}=surface(),use=far?[rows[0],rows[2],rows[3],rows[5]]:rows;
  for(const e of p.edges){
   const n=Math.max(1,Math.ceil(e.l/(far?2.6:.9)));
   let a=null;
   for(let i=0;i<=n;i++){
    const q=section(e,e.a.s+e.l*i/n),b=use.map(([u,h])=>{const [x,z]=xz(q,u*1.35);return [x,heightAt(x,z)+h,z];});
    if(a)for(let j=1;j<b.length;j++)face(use[j-1][2],[a[j-1],b[j-1],b[j],a[j]]);
    // the slope at both ends
    if((i===0&&e===p.edges[0])||(i===n&&e===p.edges.at(-1)))for(let j=2;j<b.length;j++)face('#6f7f45|8',i?[b[0],b[j],b[j-1]]:[b[0],b[j-1],b[j]]);
    a=b;
   }
  }
  return finish();
 };
 return {geo:build(false),far:build(true)};
}

function portal(r,far){
 // Dark inset behind a radial stone surround, with a projecting keystone.
 const list=[],n=far?5:11;
 function arch(x,y,c,d,z){
  const s=new THREE.Shape();
  s.moveTo(-x,0);s.lineTo(-x,y);
  for(let i=1;i<=n;i++){const t=Math.PI*i/n;s.lineTo(-x*Math.cos(t),y+x*Math.sin(t));}
  s.lineTo(x,0);s.closePath();
  list.push(part(new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}),c,[0,0,z]));
 }
 arch(r*1.33,.818,'#82796a|4',.691,-.691);
 arch(r*1.112,.818,'#c8bd9f|4',.18,-.065);
 arch(r,.818,'#131722',.023,.104);
 if(!far){
  list.push(bx(.273,.246,.249,C.stoneW,0,r+.737,.109));
  for(const u of sides)list.push(bx(.326,.218,.819,C.stoneW,u*1.162*r,.642,-.237),bx(.086,.185,.094,C.glow,u*r*.913,.813,.171));
 }
 return list;
}

// Stations sit beside the track. Barriers and semaphore arms pivot around
// the local +z axis. The crossbuck stands at the verge, clear of the rails.
function station(rapid){
 return ({add,far,c1,roof,stone,timber})=>{
 const c=rapid?steel:timber, canopy=rapid?'#e4edec|9':roof;
 add(bx(4.36,.236,1.891,stone),bx(2.737,1.072,.998,rapid?'#27566c|9':'#ac5942|4',-.381,.23,-.231));
 for(const u of sides){
  add(bx(.081,1.136,.097,c,u*1.832,.236,.529));
  add(part(new THREE.BoxGeometry(4.269,.122,1.146),canopy,[0,1.471,.528*u],[u*(rapid?-.165:.296),0,0]));
 }
 add(bx(4.35,.049,.136,rapid?ice:gold,0,.236,.829));
 if(far)return;
 for(let i=-2;i<=2;i++){
  const x=-.371+i*.52;
  if(i)add(bx(.364,.593,.055,c,x,.589,.282),bx(.306,.499,.054,C.glow,x,.646,.313),bx(.024,.519,.044,c,x,.632,.344));
  else add(bx(.409,.925,.067,c1,x,.237,.295),bx(.247,.311,.052,C.glow,x,.781,.341));
 }
 if(!rapid)add(bx(.239,.807,.24,'#893f2c|4',-1.324,1.107,-.36),bx(.328,.095,.315,stone,-1.324,1.86,-.36));
 add(bx(4.276,.108,.154,c1,0,rapid?1.47:1.219,1.008),bx(4.317,.097,.119,c,0,rapid?1.314:1.615),
 lie(.221,.138,10,dark,0,1.085,1.087),lie(.18,.043,10,white,0,1.126,1.167),
 rod([0,1.306,1.202],[.069,1.434,1.202],.021,dark),rod([0,1.306,1.202],[-.074,1.257,1.202],.025,dark));
 for(const x of [-1.335,1.227])add(bx(.646,.071,.226,timber,x,.521,.607),bx(.484,.289,.151,c,x,.235,.607));
 };
}
const stationLights=[{x:-.9,y:1.09,z:.579,k:.82},{x:.764,y:1.09,z:.579,k:.74}];
export const KIT={
 station:model('Railway station','industrial',[4.39,2.49,1.96],station(false),stationLights),
 maglevStation:model('Maglev station','future',[4.39,2.49,1.79],station(true),stationLights),
 crossing:model('Crossing gate','modern',[3.129,.599,1.817],({add,far,moving})=>{
  add(bx(.369,.682,.366,dark,-1.216),bx(.093,1.537,.09,steel,-1.216));
  if(far)return add(bx(2.699,.109,.107,white,.106,.594,.211));
  for(const s of sides){
   add(part(new THREE.BoxGeometry(.733,.095,.062),white,[-1.216,1.413,.062+s*.032],[0,0,s*.672]),
   lie(.118,.148,8,dark,-1.216+s*.142,.866,.138),lie(.084,.043,8,'#fa4026',-1.216+s*.142,.9,.214));
  }
  const arm=[lie(.13,.144,8,steel,0,-.13,-.045)];
  for(let i=0;i<11;i++)arm.push(bx(.24,.107,.081,i%2?iron:white,.12+i*.24,-.053));
  moving('gate','door','z',[-1.216,.669,.244],...arm);
 }),
 crossbuck:model('Rail crossing','industrial',[1.17,.45,1.844],({add,far,timber})=>{
  add(bx(.099,1.636,.126,timber));
  for(const s of sides){
   add(part(new THREE.BoxGeometry(1.189,.149,.061),white,[0,1.386,.094+s*.033],[0,0,s*.584]));
   if(!far)for(const u of sides)add(part(new THREE.BoxGeometry(.136,.15,.062),iron,[u*.39,1.386+s*u*.258,.164+s*.034],[0,0,s*.584]));
  }
  if(!far)add(cy(.118,.187,.296,7,C.stone));
 }),
 semaphore:model('Semaphore','industrial',[1.437,.59,2.081],({add,far,moving})=>{
  add(bx(.121,2.032,.117,white,-.399),bx(.239,.49,.22,dark,-.399));
  if(far)return add(bx(1.196,.19,.115,iron,.073,1.683,.128));
  for(const y of [.664,1.063,1.463])add(bx(.129,.181,.13,dark,-.399,y));
  moving('arm','flag','z',[-.399,1.775,.114],bx(1.1,.193,.09,iron,.356,-.098),bx(.124,.198,.105,white,.697,-.1),lie(.163,.103,8,dark,0,-.163,.076),lie(.097,.078,7,C.glow,0,-.097,.139));
 }),
 signal:model('Track signal','modern',[.558,.561,1.999],({add,far})=>{
  add(cy(.051,.072,1.469,far?4:8,steel),bx(.437,.791,.214,dark,0,1.18));
  if(far)return add(bx(.246,.226,.057,C.glow,0,1.253,.132));
  add(bx(.421,.276,.452,concrete),bx(.471,.823,.077,white,0,1.162,-.138));
  for(const s of sides)add(lie(.137,.082,10,s===1?'#e93324':C.glow,0,1.443+s*.179,.132),bx(.322,.044,.246,dark,0,1.759+s*.179,.171));
 },[{x:0,y:1.413,z:.267,k:.32}])
};

// ---------------------------------------------------------------- what runs on the rails
const wheel=(x,y,z,k,c='#7c2f22|9')=>cy(k,k,.07,9,c,0,0,0).rotateZ(Math.PI/2).translate(x+.035,y,z);
const wheels=(zs,k,c)=>zs.flatMap(z=>sides.map(s=>wheel(s*.43,k,z,k,c)));
const car=(name,age,l,h,draw)=>model(name,age,[.96,l,h],draw);
export const TRAIN={
 // of iron, with a tall chimney at z = .62
 engine:car('Steam engine','industrial',1.9,1.22,({add,far,c1,c2})=>{
  const m=c1.replace('|6','|9'),b=c2.replace('|6','|9');
  add(bx(.74,.13,1.86,dark,0,.25,0),cy(.27,.27,1.16,far?6:12,m,0,0,0).rotateX(Math.PI/2).translate(0,.67,-.3),
   bx(.78,.72,.56,m,0,.36,-.62),bx(.88,.06,.68,dark,0,1.08,-.62),cy(.075,.12,.4,far?5:9,dark,0,.86,.62));
  if(far)return;
  add(cy(.285,.285,.05,12,b,0,0,0).rotateX(Math.PI/2).translate(0,.67,.12),cy(.21,.21,.05,12,dark,0,0,0).rotateX(Math.PI/2).translate(0,.67,.86),
   cy(.1,.12,.17,9,b,0,.9,.2),bx(.86,.12,.09,'#a52a2a|9',0,.22,.91),bx(.15,.15,.1,C.glow,0,.92,.8),...wheels([-.68,-.18,.3],.21),...wheels([.7],.13));
  for(const s of sides)add(bx(.02,.26,.3,'#1e2a33|9',s*.385,.72,-.6),rod([s*.49,.21,-.68],[s*.49,.21,.3],.045,steel));
 }),
 coach:car('Coach','industrial',1.9,1.12,({add,far,c1})=>{
  const m=c1.replace('|6','|9');
  add(bx(.78,.64,1.84,m,0,.3,0),bx(.86,.1,1.9,'#ddd5c2|9',0,.94,0));
  if(far)return;
  add(bx(.6,.05,1.8,'#c9c0ad|9',0,1.03,0),...wheels([-.62,.62],.15,dark));
  for(const s of sides)for(let i=0;i<4;i++)add(bx(.02,.26,.27,C.glow,s*.392,.57,-.66+i*.44));
 }),
 wagon:car('Goods wagon','industrial',1.9,.96,({add,far,timber})=>{
  add(bx(.78,.1,1.84,dark,0,.26,0),bx(.8,.36,1.8,timber,0,.35,0),bx(.7,.12,1.7,'#2b2724',0,.68,0));
  if(far)return;
  add(bx(.4,.12,1.1,'#35302b',.03,.78,.05),...wheels([-.62,.62],.15,dark));
  for(const s of sides)for(let i=0;i<4;i++)add(bx(.03,.4,.06,dark,s*.41,.33,-.78+i*.52));
 }),
 diesel:car('Diesel engine','modern',1.95,1.12,({add,far,c1,c2})=>{
  const m=c1.replace('|6','|9'),b=c2.replace('|6','|9');
  add(bx(.8,.62,1.86,m,0,.28,-.02),bx(.82,.12,1.88,b,0,.5,-.02),bx(.7,.16,1.5,'#59626a|9',0,.9,-.14));
  if(far)return;
  add(bx(.62,.22,.03,'#1b2933|9',0,.66,.92),bx(.5,.05,.06,C.glow,0,.44,.93),bx(.84,.1,.1,dark,0,.2,.9),...wheels([-.66,-.34,.34,.66],.13,dark));
 }),
 express:car('Train car','modern',1.95,1.1,({add,far,c1})=>{
  add(bx(.8,.64,1.9,'#d9dee0|9',0,.28,0),bx(.82,.1,1.91,c1.replace('|6','|9'),0,.36,0),bx(.68,.1,1.88,'#aab3b8|9',0,.92,0));
  if(far)return;
  add(...wheels([-.66,.66],.13,dark));
  for(const s of sides)add(bx(.02,.2,1.6,'#22384a|9',s*.402,.6,0));
 }),
 // floats over the maglev rail; nose at both ends of a train
 pod:car('Floating train','future',2.05,.9,({add,far,c1})=>{
  add(bx(.98,.46,2,'#e6ecee|9',0,.14,0),bx(.76,.2,1.96,'#cfd8dc|9',0,.6,0),bx(1,.07,2.01,ice,0,.2,0));
  if(far)return;
  for(const s of sides)add(bx(.02,.16,1.7,'#1d3344|9',s*.492,.38,0));
  add(bx(.4,.03,1.9,c1.replace('|6','|9'),0,.8,0));
 }),
 nose:car('Floating train, front','future',2.05,.9,({add,far,c1})=>{
  add(bx(.98,.46,1.3,'#e6ecee|9',0,.14,-.36),bx(.76,.2,1.24,'#cfd8dc|9',0,.6,-.38),bx(1,.07,1.3,ice,0,.2,-.36));
  add(part(new THREE.CylinderGeometry(.3,.62,.76,far?4:8),'#e6ecee|9',[0,.32,.64],[Math.PI/2,far?Math.PI/4:0,0],[.78,1,.36]));
  if(far)return;
  add(part(new THREE.BoxGeometry(.62,.03,.46),'#1d3344|9',[0,.62,.34],[.42,0,0]),bx(.4,.03,1.2,c1.replace('|6','|9'),0,.8,-.36));
  for(const s of sides)add(bx(.02,.16,1,'#1d3344|9',s*.492,.38,-.36));
 }),
};
