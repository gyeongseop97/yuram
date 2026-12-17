import * as T from "three";
import {profile} from "./model-profiles.js";
import {frontAngle} from "./daegu-art-kit.js";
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
  const span=Math.min(18,w*.77);
  f.mass(0,h*.862,v+.395,span,2.95,.57,white);
  f.sign(0,h*.862,v+.718,span-.12,2.81,"동 대 구 역","D O N G D A E G U     S T A T I O N",12);
  for(const s of [-1,1])f.mass(s*(w*.5-.61),h*.495,0,1.42,h*1.04,d+1.82,metal);
  // A readable entrance fascia at eye level, separate from the roof lettering.
  f.mass(0,4.934,v+4.264,10.92,1.52,.269,blue);
  f.sign(0,4.934,v+4.415,10.76,1.426,"동대구역    ·    타는 곳","D O N G D A E G U     /     T R A I N S",9);
  // Deep planters beside the arrival path. Low flowers and fine-leaf shrubs
  // share the city's warm planting palette and keep the doors in clear view.
  const shrub=k.profile("shrub",()=>new T.IcosahedronGeometry(1,1));
  for(const x of [-29,-18,12,23,33]){
    const z=v+10.02;
    f.box(x,.163,z,5.2,.391,1.53,0x958e84);
    f.box(x,.398,z,5.34,.115,1.617,0xd4cbb9);
    f.box(x,.461,z,4.984,.055,1.239,0x695341);
    for(let j=-4;j<=4;j++){
      const u=x+j*.503,r=.31+.064*Math.sin(x+j);
      f.shape(shrub,u,.614,z-.16,.493,r,.402,j%2?0x6d9540:0x568046,j*.52);
      for(let i=0;i<3;i++)f.lamp(u-.161+i*.16,.59+.043*Math.sin(j+i),z+.428,.117,.119,.121,
        [0xf2c74d,0xed805c,0xe47283][(i+j+6)%3],0,true);
    }
  }
  // Taxi queue, curved cantilever and the short sheltered colonnade on the west.
  const west=-w*.369;
  k.far.strip([f.at(-w*.55,v+21.61),f.at(-w*.222,v+21.61)],5.66,f.base+.017,0x566069);
  for(const s of [-1,1])k.far.strip([f.at(-w*.55,v+21.61+s*2.59),f.at(-w*.222,v+21.61+s*2.59)],.081,f.base+.019,0xfbe6b4);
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

function cathedral(k,b,f,w,d){
  const v=d*.5,h=b.h*.56;
  f.mass(0,h/2,0,w,h,d,red);
  for(const s of [-1,1]){
    const x=w*.39*s;
    f.mass(x,h*.627,v*.65,w*.245,h*1.255,d*.41,0x975031);
    for(let i=0;i<5;i++)f.mass(x,h*(.31+i*.223),v*.65,w*.254,.162,d*.436,0xe5c59d);
    const spire=k.profile("spire",()=>new T.ConeGeometry(1,1,8));
    f.shape(spire,x,h*1.487,v*.65,w*.16,h*.5,w*.16,0x45655f);
    f.mass(x,h*1.75,v*.65,.096,1.54,.096,brass);f.mass(x,h*1.77,v*.65,.77,.094,.096,brass);
    for(let j=0;j<3;j++)f.panel(x,h*(.471+j*.279),v*1.096,w*.124,h*.171,0x4c779e,1,1);
    for(let j=0;j<6;j++){
      const z=(j-2.5)*d*.149;
      f.panel(s*(w/2+.046),h*.54,z,d*.078,h*.58,0x866799,1,3,s*half);
    }
    f.box(s*.124*w,h*1.085,v+.085,w*.351,.239,.287,cream,0,0,-s*.72);
  }
  f.box(0,1.459,v+.047,w*.24,2.891,.214,ink);
  const radius=Math.min(h*.19,w*.139);
  const rose=k.profile("rose",()=>new T.TorusGeometry(1,.086,6,30));
  f.shape(rose,0,h*.63,v+.15,radius,radius,radius,cream);
  for(let j=0;j<9;j++){
    const t=j*Math.PI*2/9;
    f.lamp(radius*.56*Math.sin(t),h*.63+radius*.56*Math.cos(t),v+.22,radius*.212,radius*.212,.091,0xf5b355,0,true);
  }
  f.sign(0,3.43,v+.207,w*.27,.743,b.name||"계산성당","",0);
}

function guitars(k,b,f,w,d){
  const v=d*.5,h=b.h;
  const mode=["기타와 노래","골목의 오후","한 장의 음반","김광석길"].indexOf(b.name);
  const background=[0xe3b874,0x77b6b3,0xd67a5e,0x324a62][mode]??0xe3b874;
  f.mass(0,h*.5-.13,0,w,h+.26,d,background);
  f.mass(0,h,0,w+.099,.089,d+.112,0x5b514c);
  const colors=[0x46a69d,0x184e66,0xe16e53,0xe2b65a,0x95c3c3];
  for(let j=0;j<25;j++){
    const size=.31+.54*Math.abs(Math.sin(j*2.11+mode))+.55*Math.sin(j/25*Math.PI);
    f.box((j-12)*w/25,size/2,v+.044,w/25+.002,size,.061,colors[(j+mode+5)%5]);
  }
  const disk=k.profile("disk",()=>new T.CylinderGeometry(1,1,1,26).rotateX(half));
  const x=-w*.22;
  if(mode===1){
    f.shape(disk,x,2.274,v+.095,.748,.748,.042,0xffcd62);
    for(let j=-3;j<=3;j++){
      const u=x+j*.662,rise=.513+.524*Math.sin(j*1.371);
      f.box(u,.825+rise/2,v+.138,.647,.908+rise,.067,colors[(j+5)%5]);
      for(const side of [-1,1])f.box(u+side*.144,1.047+rise,v+.182,.146,.247,.031,cream);
    }
  }else if(mode===2){
    f.shape(disk,x,1.859,v+.147,1.229,1.229,.128,ink);
    f.shape(disk,x,1.859,v+.228,.557,.557,.049,0xe0b24f);
    f.shape(disk,x,1.859,v+.257,.081,.081,.026,cream);
    for(let j=0;j<3;j++){
      const r=.681+.195*j;
      const groove=k.profile("groove",()=>new T.TorusGeometry(1,.019,4,30));
      f.shape(groove,x,1.859,v+.229,r,r,r,steel);
    }
  }else{
    f.shape(disk,x,1.029,v+.167,.743,.825,.137,0x8d4534);
    f.shape(disk,x,1.725,v+.168,.53,.635,.137,0x8d4534);
    f.shape(disk,x,1.418,v+.253,.273,.273,.06,ink);
    f.box(x,2.325,v+.231,.218,1.55,.109,woodBrown);
    f.box(x,3.095,v+.231,.375,.475,.131,ink);
    for(let i=-2;i<=2;i++)f.box(x+i*.037,1.821,v+.314,.012,2.588,.012,cream);
  }
  f.sign(w*.192,h*.615,v+.143,w*.446,1.21,b.name,"M U S I C     W A L K",mode===3?9:3);
}
const woodBrown=0x64362e;

function stage(k,b,f,w,d){
  const v=d*.5;
  f.mass(0,.178,0,w,.34,d,0x404a4a);
  f.mass(0,.402,0,w+.17,.138,d+.19,0x948370);
  f.lamp(0,.287,v+.046,w,.062,.065,0xa9f2ff);
  f.mass(0,2.31,-v+.11,w-.23,4.1,.171,ink);
  for(const s of [-1,1]){
    const x=s*(w*.5-.29);
    f.pole(x,2.26,-v+.329,.139,4.56,metal);
    f.pole(x,2.26,v*.71,.121,4.56,metal);
    f.box(x,2.32,-v+.47,1.05,3.78,.232,steel);
    for(let j=0;j<16;j++){
      const c=new T.Color(0x456bda).lerp(new T.Color(0xf65a9c),j/15);
      f.lamp(x,.68+j*.226,-v+.614,.89,.228,.056,c);
    }
    f.box(x*.84,.87,v*.72,.71,.80,.51,ink);
    for(let i=0;i<2;i++)f.lamp(x*.84,.672+i*.389,v*.72+.263,.124,.124,.021,0x5c6971,0,true);
  }
  f.mass(0,4.56,0,w+.49,.165,d+.83,0xb1bfc4);
  f.mass(0,4.43,0,w+.33,.131,d+.68,ink);
  f.sign(0,2.75,-v+.211,w*.592,1.357,"동성로 28","A R T      S Q U A R E",8);
  for(let j=-3;j<=3;j++)f.lamp(j*.776,4.213,v*.773,.127,.129,.124,j%2?0xff94cf:0x9de9fc,0,true);
  f.pole(0,1.16,.12,.024,1.41,ink);
  f.pole(0,.5,.12,.24,.064,ink);
  f.beam([-.06,1.89,.11],[.142,1.94,.11],.048,steel);
}

export function landmark(k,b){
  const draw={station,tower,church:cathedral,mural:guitars,stage}[b.kind];
  if(!draw)return false;
  const f=k.frame(b.x,b.z,(b.yaw??0)+(frontAngle[b.front]??0)),side=b.front==="e"||b.front==="w";
  draw(k,b,f,side?b.d:b.w,side?b.w:b.d);
  return true;
}
