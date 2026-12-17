import * as T from "three";
import {stagePillars} from "./daegu-sites.js";
import {profile} from "./model-profiles.js";
import {frontAngle} from "./daegu-art-kit.js";
import {cathedral,guitars,samdeokHouse} from "./daegu-culture.js";
const cream=0xf5ecdc,white=0xf6f8f5,ink=0x1c2c3b,steel=0x506272,metal=0xb9c7c8,
  brass=0xe3a255,blue=0x1d5982,red=0x9c5538;
const half=Math.PI/2;

function station(k,b,f,w,d){
  const v=d/2,h=b.h;
  f.mass(0,h/2,0,w,h,d,white);
  f.mass(0,h*.47,0,w+.48,h*.64,d+.42,steel);
  const count=Math.max(12,Math.floor(w/2.6));
  for(let i=0;i<4;i++){
    const side=i%2===1,span=side?d:w;
    const a=k.frame(b.x,b.z,f.yaw+i*half,f.base);
    const z=(side?w:d)*.5;
    a.panel(0,h*.47,z+.245,span,h*.62,0xa9ccd6,Math.max(4,Math.floor(span/2)),2);
    a.mass(0,h*.811,z+.14,span+.49,.226,.38,metal);
    a.mass(0,h*.157,z+.14,span+.49,.286,.42,cream);
  }
  for(let j=0;j<=count;j++){
    const x=(w-.33)*(j/count-.5);
    f.box(x,h*.475,v+.301,.124,h*.65,.155,metal);
    if(j%4===0)f.mass(x,h*.42,v+.504,.44,h*.84,.81,white);
  }
  for(let i=0;i<3;i++)f.mass(0,h*(.846+i*.052),v+.075,w,.048,.15,metal);
  for(const delta of [-.31,0,.31]){
    const x=delta*w,r=Math.min(4.46,w*.135);
    f.mass(x,1.56,v+.5,r*2.3,3.12,.644,ink);
    for(let i=0;i<3;i++){
      const u=x+(i-1)*r*.71;
      f.panel(u,1.295,v+.846,r*.68,2.58,0xc4dfdf,1,1);
      f.lamp(u,1.24,v+.866,r*.67,.081,.036,0x5fa8b7);
      for(const s of [-1,1])f.pole(u+s*r*.35,1.31,v+.91,.042,2.61,metal);
    }
    f.sign(x,2.89,v+.855,r*1.12,.44,delta?"승강장   ·   Platforms":"동대구역   ·   출입구","",9);
  }
  // Continuous shallow visor. The curved front edge returns at the soffit.
  for(let i=0;i<7;i++){
    const t=i/6;
    f.box(0,3.54+Math.sin(t*1.68)*.69,v+.42+i*.595,w+.74,.23,.669,i%2?0xe4e8ea:0xd8dede,0,-.32*Math.cos(t*1.68));
  }
  f.mass(0,4.17,v+4.31,w+.82,.36,.174,white);
  f.lamp(0,4.01,v+4.39,w+.6,.055,.072,0xfff3cd);
  for(const u of [-.455,-.18,.18,.455]){
    const x=u*w;f.pole(x,1.78,v+2.82,.155,3.51,metal);
    f.pole(x,.26,v+2.82,.224,.51,ink);
    for(const s of [-1,1])f.beam([x,2.55,v+2.82],[x+s*1.37,4.06,v+3.62],.087,metal);
  }
  // The east hall folds outward toward the bus concourse. Each bay has
  // its own tangent, recessed glazing, mullions and a silver return.
  const arc=(x)=>v+1.84+3.06*Math.sin((x-9)/(w*.494-9)*Math.PI);
  const segments=22,rise=h*.683;
  const step=(w*.494-9)/segments;
  for(let i=0;i<segments;i++){
    const a=9+i*step,z=arc(a),dz=arc(a+step)-z;
    const span=Math.hypot(step,dz),p=f.at(a+step*.5,z+dz*.5);
    const g=k.frame(p.x,p.z,f.yaw-Math.atan2(dz,step),f.base);
    g.mass(0,rise*.5,-.095,span+.06,rise,.18,steel);
    g.panel(0,rise*.5,.012,span-.04,rise-.37,0x96beba,2,3);
    g.box(0,rise*.5,.083,.067,rise,.085,metal);
    if(i%5===0)g.mass(-span*.5,rise*.5,.096,.14,rise,.21,metal);
    for(const y of [2.44,5.14,8.87,11.4])g.box(0,y,.089,span+.02,.093,.112,ink);
    g.mass(0,rise+.18,.33,span+.038,.692,1.42,white);
    g.mass(0,rise-.271,.063,span+.034,.226,.617,metal);
    for(const y of [rise+.65,rise+.994])g.mass(0,y,.771,span+.042,.143,.263,metal);
    if(i===10||i===11||i===12){
      g.mass(0,3.27,.62,span+.07,.49,1.42,steel);
      g.lamp(0,3.035,1.19,span,.071,.184,white);
      g.box(0,1.493,.081,.123,2.981,.157,metal);
    }
  }
  // A recessed frame separates the blue station name from the white
  // crown. Keep the ground-level sign clear at the player entrance.
  const span=Math.min(24,w*.77);
  f.mass(-2,h*.844,v+1.178,span+1.42,4.502,2.116,metal);
  f.sign(-2,h*.844,v+2.262,span,4.143,"동 대 구 역","D O N G D A E G U     S T A T I O N",12);
  for(const x of [-14.31,10.31])f.mass(x,h*.52,v+1.074,.783,h*.827,1.337,0x658699);
  for(const s of [-1,1])f.mass(s*(w*.5-.61),h*.495,0,1.42,h*1.04,d+1.82,metal);
  // A readable entrance fascia at eye level, separate from the roof lettering.
  f.mass(0,4.934,v+4.264,10.92,1.52,.269,blue);
  f.sign(0,4.934,v+4.415,10.76,1.426,"동대구역    ·    타는 곳","D O N G D A E G U     /     T R A I N S",9);
  // Deep planters beside the arrival path. Low flowers and fine-leaf shrubs
  // share the city's warm planting palette and keep the doors in clear view.
  for(const x of [-29,-18,12,23,33]){
    const z=v+10.02;
    f.box(x,.163,z,5.2,.391,1.53,0x958e84);
    f.box(x,.398,z,5.34,.115,1.617,0xd4cbb9);
    f.box(x,.461,z,4.984,.055,1.239,0x695341);
    for(let j=-4;j<=4;j++){
      const u=x+j*.503,r=.31+.064*Math.sin(x+j);
      const p=f.point(u,.462,z-.16);
      k.shrub(p.x,p.y,p.z,r*1.43,j%2?"fresh":"deep");
      for(let i=0;i<3;i++)f.lamp(u-.161+i*.16,.59+.043*Math.sin(j+i),z+.428,.117,.119,.121,
        [0xf2c74d,0xed805c,0xe47283][(i+j+6)%3],0,true);
    }
  }
  // Taxi queue, curved cantilever and the short sheltered colonnade on the west.
  const west=-w*.369;
  // The taxi surface and edge lines are painted by paintRail, so the
  // plaza cannot flicker at long grazing angles.
  for(let i=0;i<10;i++){
    const x=west+(i-4.5)*2.528;
    f.box(x,2.746,v+16.643,2.563,.1,3.58,0x79b0bb,0,.064);
    f.box(x-1.206,2.832,v+16.643,.053,.096,3.69,white,0,.064);
    if(i%2)continue;
    f.pole(x,1.412,v+15.37,.084,2.808,steel);
    f.beam([x,1.981,v+15.37],[x,2.632,v+18.324],.059,steel);
  }
  f.mass(west,2.605,v+18.422,25.55,.183,.119,white);
  f.mass(west,2.391,v+18.443,4.819,.614,.148,blue);
  f.sign(west,2.391,v+18.529,4.682,.557,"택시 승강장    TAXI","",0);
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
