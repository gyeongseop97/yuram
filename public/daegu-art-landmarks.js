import * as T from "three";
import {stagePillars} from "./daegu-sites.js";
import {profile} from "./model-profiles.js";
import {frontAngle} from "./daegu-art-kit.js";
import {cathedral,guitars,samdeokHouse} from "./daegu-culture.js";
const cream=0xf5ecdc,white=0xf6f8f5,ink=0x1c2c3b,steel=0x506272,metal=0xb9c7c8,
  brass=0xe3a255,blue=0x1d5982,red=0x9c5538;
const half=Math.PI/2;

function station(k,b,frame){
  // Build each curtain-wall bay on its surveyed edge. The north notch
  // remains open, including from the air. 3 is the main entrance on the
  // diagonal chamfer between the west hall and the curved south side.
  const {points,h}=b,base=frame.base;
  const outline=points.map(p=>new T.Vector2(p.x,p.z));
  const triangles=T.ShapeUtils.triangulateShape(outline,[]).flatMap(([a,b,c])=>[a,c,b]);
  k.far.face(points.map(p=>[p.x,base+h,p.z]),triangles,0xc4cacf);
  for(const [i,a] of points.entries()){
    const end=points[(i+1)%points.length],dx=end.x-a.x,dz=end.z-a.z;
    const w=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx);
    const f=k.frame(a.x+dx/2,a.z+dz/2,yaw,base);
    const arc=i>=2&&i<=9,front=i===1||arc;
    const ribs=Math.ceil(w/(front?2.51:4.61));
    f.mass(0,h*.5-.25,-.229,w+.29,h+.5,.46,steel);
    f.panel(0,h*.48,.018,w-.07,h*.66,arc?0x96beba:0xa9ccd6,ribs,3);
    f.mass(0,h*.081,.052,w+.08,h*.162,.214,cream);
    f.mass(0,h*.906,.017,w+.31,h*.191,.36,white);
    f.mass(0,h+.085,.149,w+.254,.296,.479,metal);
    for(const y of [h*.165,h*.811])f.mass(0,y,.163,w+.25,.24,.34,metal);
    if(!front)continue;
    // Dense silver mullions, horizontal sunshades, recessed blue glass.
    for(let j=0;j<ribs;j++){
      const x=w*(j/ribs-.5);
      f.box(x,h*.485,.117,.104,h*.64,.135,metal);
      if(j%4===0)f.mass(x,h*.42,.217,.27,h*.84,.42,white);
    }
    for(const y of [5.14,8.87,11.4,14.7])f.box(0,y,.158,w+.052,.112,.108,steel);
    for(let j=0;j<3;j++)f.box(0,h*(.857+j*.05),.224,w+.04,.061,.104,metal);
    for(let j=0;j<7;j++){
      const t=j/6;
      f.box(0,3.54+Math.sin(t*1.68)*.69,.36+j*.595,w+.28,.23,.669,
        j%2?0xe4e8ea:0xd8dede,0,-.32*Math.cos(t*1.68));
    }
    f.mass(0,4.17,4.25,w+.33,.36,.174,white);
    f.lamp(0,4.01,4.33,w+.14,.055,.072,0xfff3cd);
    const bays=Math.ceil(w/11);
    for(let j=0;j<bays;j++){
      const u=w*(j/bays-.5)+.27;
      if([1,3,6,9].includes(i)&&Math.abs(u)<5.2)continue;
      f.pole(u,1.78,2.82,.155,3.51,metal);
      f.pole(u,.26,2.82,.224,.51,ink);
      for(const s of [-1,1])f.beam([u,2.55,2.82],[u+s*1.37,4.06,3.62],.087,metal);
    }
    if([1,3,6,9].includes(i)){
      const main=i===3;
      f.mass(0,1.56,.329,10.24,3.12,.644,ink);
      for(let j=-1;j<=1;j++){
        const u=j*3.19;
        f.panel(u,1.295,.664,3.07,2.58,0xc4dfdf,1,1);
        f.lamp(u,1.24,.682,3.05,.081,.036,0x5fa8b7);
        for(const s of [-1,1])f.pole(u+s*1.55,1.31,.715,.042,2.61,metal);
      }
      f.sign(0,2.89,.71,5.01,.44,main?"동대구역   ·   출입구":"승강장   ·   Platforms","",9);
      f.mass(0,4.934,4.218,10.92,1.52,.269,blue);
      f.sign(0,4.934,4.375,10.76,1.426,"동대구역    ·    타는 곳","D O N G D A E G U     /     T R A I N S",9);
      if(main||i===1||i===9){
        const span=Math.min(24,w*.81);
        f.mass(0,h*.845,.829,span+1.22,4.19,1.217,metal);
        f.sign(0,h*.845,1.451,span,3.827,"동 대 구 역","D O N G D A E G U     S T A T I O N",12);
      }
    }
    if(i!==1)continue;
    for(const x of [-36,-14,15,34]){
      const z=6.98;
      f.box(x,.163,z,5.2,.391,1.53,0x958e84);
      f.box(x,.398,z,5.34,.115,1.617,0xd4cbb9);
      f.box(x,.461,z,4.984,.055,1.239,0x695341);
      for(let j=-4;j<=4;j++){
        const u=x+j*.503,r=.31+.064*Math.sin(x+j);
        const p=f.point(u,.462,z-.16);
        k.shrub(p.x,p.y,p.z,r*1.43,j%2?"fresh":"deep");
        for(let v=0;v<3;v++)f.lamp(u-.161+v*.16,.59+.043*Math.sin(j+v),z+.428,.117,.119,.121,
          [0xf2c74d,0xed805c,0xe47283][(v+j+6)%3],0,true);
      }
    }
  }
  // Place the taxi canopy alongside the west service loop, clear of the
  // mapped travel lanes. Its glass roof and pillars follow the kerb.
  const f=k.frame(2898,-1120,-1.466,base);
  for(let i=0;i<10;i++){
    const x=(i-4.5)*2.528;
    f.box(x,2.746,0,2.563,.1,3.58,0x79b0bb,0,.064);
    f.box(x-1.206,2.832,.03,.053,.096,3.69,white,0,.064);
    if(i%2)continue;
    f.pole(x,1.412,-1.27,.084,2.808,steel);
    f.beam([x,1.981,-1.27],[x,2.632,1.68],.059,steel);
  }
  f.mass(0,2.605,1.779,25.55,.183,.119,white);
  f.mass(0,2.391,1.8,4.819,.614,.148,blue);
  f.sign(0,2.391,1.888,4.682,.557,"택시 승강장    TAXI","",0);
}

function tower(k,b,f,w,d){
  const h=b.h,r=Math.min(w,d)*.45;
  // Fluted octagonal shaft and stacked observation galleries.
  const column=k.profile("needle",()=>profile(T,[
    [0,.93],[.038,.93],[.054,.65],[.17,.41],[.665,.227],[.732,.27],[.808,.36]
  ],{sides:8}));
  f.shape(column,0,0,0,r,h,r,0xf5ecdc,Math.PI/8);
  const ring=k.profile("octagon",()=>new T.CylinderGeometry(1,1,1,8));
  const skirt=k.profile("octave",()=>new T.CylinderGeometry(1,.68,1,8));
  for(const [t,y,s,c] of [[.023,.046,1,ink],[.665,.022,.48,steel],[.712,.058,.72,cream],[.741,.02,.89,0xc3553e],
    [.758,.021,.885,cream],[.781,.025,.98,0x457291],[.797,.009,1.035,cream],[.814,.026,.89,0x34506c],
    [.831,.012,.957,cream],[.846,.021,.8,0x324e5b],[.865,.019,.855,0xb43c2d],[.888,.026,.355,white],
    [.943,.105,.071,red],[.985,.031,.043,cream]]){
    f.shape(t===.712?skirt:ring,0,h*t,0,r*s,h*y,r*s,c,Math.PI/8);
  }
  for(let i=0;i<8;i++){
    const a=k.frame(b.x,b.z,i*Math.PI/4);
    a.panel(0,h*.781,r*.911,r*.718,h*.022,0x97b0c8,5,1);
    a.panel(0,h*.814,r*.828,r*.621,h*.019,0x7eaabb,4,1);
    a.mass(0,h*.42,r*.305,.27,h*.47,.27,0xc5c7bd);
    a.lamp(0,h*.761,r*.843,r*.69,h*.005,.131,0xffbc69);
  }
  f.sign(0,2.15,r*.95,Math.min(w*.61,7.82),1.58,"83 타워","D U R Y U      P A R K",0);
}


function stage(k,b,f){
  // Flush walk-through portal. Three illuminated piers support the open
  // triangular fascia, with no riser or wall across the pedestrian route.
  const graphite=0x30313a;
  for(const [i,{u,v}] of stagePillars.entries()){
    const next=stagePillars[(i+1)%stagePillars.length],dx=next.u-u,dz=next.v-v;
    const turn=Math.atan2(-dz,dx),cx=u+dx/2,cz=v+dz/2,w=Math.hypot(dx,dz);
    f.mass(u,2.38,v,.96,4.76,.96,graphite);
    f.mass(u,.25,v,1.09,.50,1.09,0x242632);
    for(let j=0;j<4;j++){
      const a=j*half;
      f.sign(u+Math.sin(a)*.49,2.54,v+Math.cos(a)*.49,.967,3.96,
        ["동성로","대구","아트스퀘어","예술광장"][(i+j)%4],"",14,a);
    }
    f.mass(cx,4.83,cz,w+.69,.51,1.21,graphite,turn);
    for(let j=0;j<4;j++)f.box(cx,4.61+.135*j,cz,w+.72,.048,1.29,0x71737f,turn);
    f.lamp(cx,4.549,cz,w-1.3,.05,.18,0xffebc0,turn);
    for(const y of [.55,4.55])f.box(u,y,v,1.05,.081,1.05,0x696975);
  }
  // Low plaza lettering along the south-eastern side.
  for(const [i,word] of ["DONG","SEONG","RO 28","SQUARE"].entries()){
    const x=(i-1.5)*1.42;
    f.mass(x,.185,3.12,1.36,.355,.21,[0x188c85,0xcd8a28,0x1b3664,0x733f6b][i]);
    f.sign(x,.199,3.234,1.324,.31,word,"",[3,13,9,8][i]);
  }
}

export function landmark(k,b){
  if(b.kind==="shop"&&Math.hypot(b.x-778.4434,b.z-432.9099)<.1){samdeokHouse(k,b);return true;}
  const draw={station,tower,church:cathedral,mural:guitars,stage}[b.kind];
  if(!draw)return false;
  const f=k.frame(b.x,b.z,(b.yaw??0)+(frontAngle[b.front]??0)),side=b.front==="e"||b.front==="w";
  draw(k,b,f,side?b.d:b.w,side?b.w:b.d);
  return true;
}
