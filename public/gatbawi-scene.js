import * as T from "three";
import {gatbawi,mountainAt,inParking} from "./palgong.js";
import {bindProp} from "./daegu-breakables.js";
import {roadsideProp} from "./daegu-obstacles.js";

const {spur,lot,temple,peak}=gatbawi;
const stride=56;
const dummy=new T.Object3D(),tint=new T.Color();
const rad=Math.PI/180;
const at=(p,x,y=0,z=0)=>[p.x-x*p.dz+z*p.dx,p.h+y,p.z+x*p.dx+z*p.dz];
const stone=0x958d80,green=0x286b57,wood=0x79402d,tiles=0x344047;
export function hikingSector(first,assets,builder,sign){
 const group=new T.Group(),road=builder(),land=builder(),parts=[[],[],[],[],[],[]];
 const end=Math.min(spur.length-1,first+stride);
 let seed=6237+first;
 const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const add=(kind,pos,scale,col,yaw=0,pitch=0,roll=0,prop)=>parts[kind].push({pos,scale,col,yaw,pitch,roll,prop});
 const box=(...a)=>add(0,...a);
 const ell=(...a)=>add(4,...a);
 const post=(...a)=>add(1,...a);
 function beam(a,b,w,col){
   const [x,y,z]=a.map((v,i)=>b[i]-v);
   box(a.map((v,i)=>(b[i]+v)/2),[w,w,Math.hypot(x,y,z)],col,Math.atan2(x,z),-Math.atan2(y,Math.hypot(x,z)));
 }
 function label(p,yaw,w,h,text){
   if(!globalThis.document?.createElement)return;
   const m=new T.Mesh(new T.PlaneGeometry(w,h),sign(text,assets));m.position.set(...p);m.rotation.y=yaw;group.add(m);
 }
 function board(p,x,text){
   const yaw=p.heading*rad*-1;
   post(at(p,x,1.3),[.12,2.6,.12],wood);
   label(at(p,x,2.33),yaw,2.36,.78,text);
   label(at(p,x,2.33),yaw+Math.PI,2.36,.78,text);
 }
 for(let i=first;i<end;i++){
  const p=spur[i],q=spur[i+1],yaw=Math.atan2(p.dx,p.dz);
  const walk=i>=lot.index,steps=i>=temple.index&&peak.s-p.s>10;
  const shade=.94+.06*rng(),w=v=>v.width;
  if(i===6)board(p,p.width+.58,"갓바위 방면");
  if(i===lot.index-7)board(p,p.width+.7,"갓바위 주차장");
  if(i===lot.index+6)board(p,3,"관암사 · 갓바위");
  if(i===temple.index-2)board(p,-2.8,"관봉 돌계단");
  if(!walk){
    // Keep the Baegan throat flush with the main road.
    road.strip(p,q,v=>-w(v),w,.024,.024,0xffffff,shade);
    if(lot.s-p.s>36&&p.s>18){
     land.strip(p,q,-.082,.082,.04,.04,0xfac23a);
     for(const s of [-1,1]){
      land.strip(p,q,v=>s*(w(v)-.32),v=>s*(w(v)-.17),.043,.043,0xfaf8ec);
      if(w(p)>6&&i%2===0)land.strip(p,q,s*3.18,s*3.31,.043,.043,0xfbfafa);
     }
    }
  }else if(steps){
    // Split each ascent into level treads and stone risers. Interpolate
    // the same centreline as the walking surface, including every turn.
    const dh=q.h-p.h,count=Math.max(1,Math.round(p.len*2));
    for(let j=0;j<count;j++){
     const t=(j+.5)/count;
     box([p.x+(q.x-p.x)*t,p.h+dh*t-.26,p.z+(q.z-p.z)*t],[3.52,.53,p.len/count+.055],
       [0xa09b8d,0x8d897d,0x979184,0xa8a093][(j+i)%4],Math.atan2(p.tx,p.tz));
    }
    for(const side of [-1,1]){
     const a=at(p,side*1.76,1),b=at(q,side*1.76,1);
     post(at(p,side*1.76,.42),[.103,1.42,.103],0x514236);
     for(const off of [0,.48])beam([a[0],a[1]-off,a[2]],[b[0],b[1]-off,b[2]],.072,0x704b32);
    }
    land.strip(p,q,v=>-v.width,w,-.21,-.21,stone);
  }else{
    road.strip(p,q,v=>-w(v),w,0,0,0xb7a488,shade);
    land.strip(p,q,v=>-w(v),w,-.12,-.12,stone);
  }
  for(const s of [-1,1]){
    if(p.s<15||peak.s-p.s<10)continue;
    const edge=v=>s*v.width,lip=v=>edge(v)+s*.85;
    const start=steps?-.12:walk?-.02:.04;
    const lipHeight=v=>Math.abs(v.s-lot.s)<17?-.04:.06;
    land.strip(p,q,edge,lip,start,lipHeight,walk?0x796949:0xb4aa93);
    const rise=walk?.41:.17;
    const base=v=>.04-Math.max(0,22-Math.abs(v.s-lot.s))*.18;
    land.strip(p,q,lip,v=>lip(v)+s*4,lipHeight,base,0x6f803d);
    let prev=4,y=base;
    for(const u of [12,26,55,140,380]){
      const height=v=>base(v)+Math.min(32,u*rise)*(s<0?1:-1)-u*u*.0028;
      if(s<0&&p.s<230&&u>12)break;
      land.strip(p,q,v=>lip(v)+s*prev,v=>lip(v)+s*u,y,height,u>55?0x526745:0x65753f);
      y=height;prev=u;
    }
    if(Math.abs(p.s-lot.s)<29||Math.abs(p.s-temple.s)<22||peak.s-p.s<17)continue;
    if(!walk&&i%11===0){
      const x=s*(p.width+.59),[lx,ly,lz]=at(p,x);
      const prop=roadsideProp("lamp",lx,lz,ly,.105,6);
      post(at(p,x,3.1),[.15,6.2,.15],0x596065,0,0,0,prop);
      box(at(p,x-s*.74,6.15),[1.58,.11,.27],0x495456,yaw,0,0,prop);
      add(3,at(p,x-s*1.18,6.08),[.62,.05,.22],0xffefbe,yaw,0,0,prop);
    }
    for(const u of [1.65+rng()*1.7,6+rng()*5,12+14*rng()]){
      const x=s*(p.width+u),yy=Math.max(0,u-4)*rise*(s<0?1:-1);
      const [tx,ty,tz]=at(p,x,yy),near=mountainAt(tx,tz);
      if(near&&near.d<near.width+1.1||inParking(tx,tz))continue;
      const h=4+rng()*5,prop=!walk&&u<3?roadsideProp("tree",tx,tz,ty,.14,h*.55):null;
      post([tx,ty+h*.3-1,tz],[.23,h*.72+2,.23],0x523e30,0,0,0,prop);
      const c=[0x507437,0x698841,0x305c38,0x608034,0x487039][Math.floor(rng()*5)];
      for(const k of [-1,1,0])add(2,[tx+k*h*.132,ty+h*(k?.66:.86),tz+k*.45],
        [h*.23,h*(k?.21:.28),h*.245],c,rng()*6,.12,0,prop);
      if(walk&&u<4)add(5,[tx,ty+.1,tz],[1.14,.55+rng(),.8],stone,rng()*3);
    }
  }
 }

 if(first<=lot.index&&end>lot.index){
   const {x,z,h}=lot;
   box([x,h-.23,z],[22,.56,28],0x5b6062);
   for(const side of [-1,1])for(let j=-4;j<=4;j++){
     box([x+side*7.5,h+.062,z+j*2.72],[5.6,.019,.115],0xfafafa);
     if(j<4)box([x+side*9.66,h+.115,z+(j+.5)*2.72],[.24,.14,1.42],0x282c2f);
   }
   label([x+8,h+2.5,z-12],0,3.5,1.22,"P  갓바위");
   for(const dx of [6.8,9.2])post([x+dx,h+1.18,z-12.08],[.097,2.53,.097],0x44505a);
   for(const dx of [-2.35,-1.12,1.12,2.35])post([x+dx,h+.42,z-13.6],[.19,.78,.19],0xe59c33);
 }
 if(first<=temple.index&&end>temple.index){
   const {x,z,h}=temple;
   box([x+11,h-2,z],[16,4,18],stone);
   box([x+12,h+2.42,z],[8.4,4.1,13],0xf2dfb8);
   for(let j=-3;j<=3;j++){
     box([x+7.66,h+2.24,z+j*2],[.34,4.5,.34],wood);
     if(j<3){
       box([x+7.69,h+1.96,z+j*2+1],[.24,2.97,1.68],green);
       for(let n=0;n<8;n++)box([x+7.53,h+2.3,z+j*2+.29+n*.202],[.059,2,.052],0x987953);
     }
   }
   box([x+12,h+.18,z],[10,.5,13.8],0xc8c6b8);
   for(let j=0;j<5;j++)box([x+12,h+4.05+j*.16,z],[9+j*.45,.167,14+j*.47],j%2?green:wood);
   for(let j=-32;j<=32;j++){
     const u=j*.255,rise=.67*(j/32)**6,w=6.35-Math.max(0,Math.abs(u)-5)*.45;
     for(const s of [-1,1]){
       const eave=[x+12+s*w,h+4.83+rise,z+u],mid=[x+12+s*w*.49,h+5.4+rise,z+u],ridge=[x+12,h+7.42+rise*.3,z+u];
       beam(eave,mid,.285,tiles);beam(mid,ridge,.285,tiles);
     }
   }
   label([x+6.36,h+4.31,z],-Math.PI/2,2.56,.78,"관암사");
   for(let j=-4;j<=4;j++){
     ell([x+5.28,h+3.48,z+j*1.62],[.27,.35,.27],j%2?0xf5c372:0xcb4b36);
     post([x+5.28,h+3.96,z+j*1.62],[.025,.68,.025],wood);
   }
 }
 if(end===spur.length-1){
   const {x,z,h}=peak;
   box([x,h-2.68,z],[15,5.4,11.5],0xa19787);
   for(let j=-6;j<=6;j++)box([x+j*1.06,h-.036,z],[1.047,.13,11.36],j%2?0xafa99c:0xbdb5a4);
   for(let i=-8;i<=8;i++)add(5,[x-8.05+rng(),h+1.5,z+i*.79],[1.24+rng(),2.5+rng()*1.36,1.32],0x747268,rng(),.34,-.07);
   for(const s of [-1,1])for(let i=0;i<13;i++){
     if(s===1&&i>=4&&i<=9)continue;
     post([x-6+i,h+.49,z+s*5.48],[.091,1.08,.091],wood);
     box([x-5.5+i,h+.98,z+s*5.48],[1.02,.089,.089],wood);
   }
   // East-facing seated figure, stone canopy and a rear cliff.
   const tone=0xa9a395,lit=0xbdb8aa,shadow=0x7c776c;
   const sculpt=(u,y,v,w,H,d,col=tone,pitch=0,roll=0)=>ell([x-5.8+v,h+y,z+u],[d,H,w],col,0,pitch,roll);
   box([x-5.76,h+.36,z],[2.38,.75,3.7],0x847f72);
   sculpt(0,.84,0,1.76,.42,1.15);
   sculpt(0,1.81,-.07,1.02,1.22,.69);
   for(const k of [-1,1]){
     sculpt(k*.67,1.23,.37,.94,.39,.59,tone,k*.09);
     sculpt(k*.92,1.95,.09,.34,.84,.39,tone,k*.15);
     sculpt(k*.71,1.52,.59,.57,.22,.28,lit,-k*.37);
     sculpt(k*.61,3.23,.01,.129,.36,.149);
   }
   for(let i=0;i<5;i++)sculpt(-.18,1.95+i*.119,.32,.82-i*.053,.29,.34,tone,i*.07);
   sculpt(.96,1.24,.86,.19,.33,.14,lit);
   sculpt(-.28,1.51,.8,.38,.12,.24,lit);
   sculpt(0,2.8,0,.48,.46,.42);
   sculpt(0,3.34,.035,.637,.748,.576,lit);
   sculpt(0,3.88,0,.67,.39,.62,shadow);
   sculpt(0,3.23,.592,.087,.189,.105);
   for(const k of [-1,1]){
     sculpt(k*.257,3.44,.55,.164,.033,.038,tone,-k*.14);
     sculpt(k*.25,3.34,.553,.122,.021,.032,shadow,k*.06);
   }
   sculpt(0,3.042,.563,.169,.026,.021,shadow);
   add(1,[x-5.8,h+4.16,z],[1.88,.15,1.97],0xbdb7a9,.2,.02,-.05);
   for(const side of [-1,1]){
     const Z=z+side*2.5;
     post([x-4.3,h+.42,Z],[.27,.9,.27],stone);
     box([x-4.3,h+.89,Z],[.69,.16,.69],lit);
     add(3,[x-4.3,h+1.16,Z],[.4,.45,.4],0xffe8a1);
     add(1,[x-4.3,h+1.46,Z],[.89,.21,.89],stone);
     ell([x-4.3,h+1.64,Z],[.115,.16,.115],stone);
   }
   for(let i=-2;i<=2;i++)box([x+.35,h+.025,z+1.47*i],[1.43,.04,1.065],0x914b32);
 }
 group.add(road.build(assets.surface),land.build(assets.land));
 for(const [k,list] of parts.entries()){
   if(!list.length)continue;
   const m=new T.InstancedMesh(assets.shape[k],k===2?assets.foliage:k===3?assets.glow:assets.props,list.length);
   for(const [i,{pos,scale,col,yaw,pitch,roll,prop}] of list.entries()){
     dummy.position.set(...pos);dummy.scale.set(...scale);dummy.rotation.set(pitch,yaw,roll,"YXZ");dummy.updateMatrix();
     m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,tint.setHex(col));
     if(prop)bindProp(prop,m,i);
   }
   m.receiveShadow=true;group.add(m);
 }
 return group;
}
export const hikeStride=stride;