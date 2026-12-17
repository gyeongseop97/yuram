import * as T from "three";
import {SIZE} from "./daegu-art-grid.js";
const teal=0x137c79,red=0xc44934,brass=0xe7ad45,cream=0xffefd4,iron=0x313d43,wood=0x965333;
const pi=Math.PI,owns=(tile,x,z)=>Math.floor(x/SIZE)===tile.u&&Math.floor(z/SIZE)===tile.v;

// West shore fair. All parts share the district geometry and lighting batches.
function carousel(k,f){
  const disc=k.profile("roundabout",()=>new T.CylinderGeometry(1,1,1,32));
  const egg=k.profile("carved-horses",()=>new T.SphereGeometry(1,8,6));
  const round=(r,y,h,c)=>f.shape(disc,0,y,0,r,h,r,c);
  round(7,.17,.36,teal);round(6.87,.41,.125,brass);round(6.72,.56,.24,wood);
  round(1.72,2.51,4.03,red);round(6.76,4.66,.36,brass);round(6.93,4.92,.23,teal);
  round(.14,7.61,1.4,brass);f.shape(egg,0,8.36,0,.24,.31,.24,brass);
  for(let i=0;i<24;i++){
    const a=2*pi*i/24,s=Math.sin(a),c=Math.cos(a),t=2*pi*(i+1)/24;
    const cx=f.point(0,7.57,0),p=f.point(s*7.2,5.06,c*7.2),q=f.point(Math.sin(t)*7.2,5.06,Math.cos(t)*7.2);
    k.far.face([cx,p,q].map(v=>[v.x,v.y,v.z]),[0,1,2,2,1,0],i%2?red:cream);
    f.lamp(s*6.79,4.66,c*6.79,.093,.093,.093,cream,0,true);
    const j=i%2===0,r=j?5.29:3.32;
    f.pole(s*r,2.52,c*r,.045,4.24,brass);
    const o=f.at(s*r,c*r),m=k.frame(o.x,o.z,a,f.base);
    const coat=i%3?cream:0xb96d44,y=1.69+Math.sin(a*3)*.21;
    m.shape(egg,0,y,0,.651,.317,.264,coat);
    m.shape(egg,.485,y+.307,0,.196,.411,.219,coat);
    m.shape(egg,.673,y+.596,0,.343,.184,.191,coat);
    m.shape(egg,-.078,y+.241,0,.313,.117,.284,j?red:teal);
    for(const l of [-1,1]){
      m.beam([l*.39,y-.09,.092],[l*.49,y-.48,.132],.082,coat);
      m.beam([l*.49,y-.48,.132],[l*.636,y-.596,.132],.073,wood);
      m.lamp(.765,y+.647,l*.153,.042,.041,.041,iron,0,true);
    }
  }
}

function ship(k,f){
  f.mass(0,.098,0,20.82,.254,10.69,teal);
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      const x=s*7.81,z=d*4.68;
      f.mass(x,.561,z,1.13,1.1,1.14,iron);
      f.beam([x,.65,z],[0,13.6,d*3.55],.262,cream);
      f.beam([s*6.11,3.63,d*4.4],[s*6.11,3.63,-d*4.4],.137,brass);
      f.beam([s*5.73,3.24,d*2.455],[0,13.27,d*2.452],.131,red);
    }
    f.mass(0,13.25,s*3.49,2.26,1.144,1.16,teal);
    f.lamp(0,13.243,s*4.095,1.78,.54,.085,brass);
  }
  f.mass(0,13.24,0,.642,.642,8.15,brass);
  // Curved timber strakes, lifted bow and brass handrails follow the keel.
  for(let i=-10;i<=10;i++){
    const t=i/10,x=8.61*t,y=.98+2.95*t*t,w=5.6-1.742*t**4,tilt=Math.atan(.685*t);
    f.box(x,y,0,1.077,.412,w-.39,iron,0,0,tilt);
    f.box(x,y+.55,0,1.067,1.056,w,i%2?wood:0xb56938,0,0,tilt);
    f.box(x,y+1.104,0,1.09,.169,w+.118,brass,0,0,tilt);
    f.box(x,y+1.31,0,.145,.69,w-.69,teal,0,0,tilt);
    for(const side of [-1,1]){
      f.box(x,y+1.64,side*(w/2-.084),1.1,.083,.101,iron,0,0,tilt);
      f.pole(x,y+1.36,side*(w/2-.084),.041,.617,iron);
      f.lamp(x,y+.58,side*(w/2+.016),.15,.15,.073,cream,0,true);
    }
  }
  f.sign(0,2.41,5.31,5.89,1.18,"바이킹","VIKING",0);
  for(const s of [-1,1])f.pole(s*2.59,1.23,5.26,.081,2.57,iron);
}

function stage(f){
  // Ground stays flush with the surveyed path. A truss bridges the stage.
  for(const s of [-1,1]){
    for(const t of [-1,1])f.mass(s*8.5+t*.194,2.914,0,.098,5.875,.097,iron);
    for(let i=0;i<11;i++)f.beam([s*8.5-.194,i*.525,0],[s*8.5+.194,(i+1)*.525,0],.031,iron);
    for(let i=0;i<4;i++)f.box(s*7.59,4.97-.431*i,.08,.771,.394,.561,iron,0,.09);
    f.mass(0,5.687+s*.187,0,17.66,.109,.122,iron);
  }
  for(let i=-16;i<17;i++){
    f.beam([i*.518,5.52,0],[i*.518+.505,5.863,0],.026,iron);
    if(i%3)continue;
    f.box(i*.518,5.221,0,.296,.441,.341,iron,0,.281);
    f.lamp(i*.518,5.036,.106,.139,.113,.134,i%2?0xffd893:0x9beafa,0,true);
  }
  f.sign(0,5.792,.108,6.643,.862,"수성못 야외무대","SUSEONG LAKE",3);
}

export function parkDetails(k,tile){
  if(owns(tile,1414,4519))carousel(k,k.frame(1414,4519));
  if(owns(tile,1445,4542))ship(k,k.frame(1445,4542));
  if(owns(tile,1855,4469))stage(k.frame(1855,4469,pi-.058));
  if(owns(tile,1465,4530)){
    const f=k.frame(1465,4530,pi/2);
    for(const s of [-1,1]){
      f.mass(4.35*s,2.31,0,.81,4.655,.84,teal);
      f.mass(4.35*s,4.51,0,1.077,.364,1.12,brass);
      f.lamp(4.35*s,4.879,0,.268,.268,.268,cream,0,true);
    }
    f.mass(0,4.17,0,8.923,1.441,.58,cream);
    for(const s of [-1,1])f.sign(0,4.17,.304*s,8.64,1.25,"수성랜드","SUSEONG LAND",3,s>0?0:pi);
  }
}
