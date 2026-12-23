import * as T from "three";
import {artKit} from "./daegu-art-kit.js";
import {deckAbove} from "./daegu-overpass.js";
import {arcScene} from "./daegu-arc-scene.js";
import {campus} from "./daegu-campus.js";
import {leveeObjects} from "./daegu-levee-scene.js";
import {cafeBuilding} from "./daegu-river-cafe-scene.js";
import {riverCafe} from "./daegu-river-cafe.js";
import {riverHire} from "./daegu-river.js";
import {serviceStations} from "./daegu-west-service.js";
import {spans,gangchangSections,gangchangSetback} from "./daegu-west-bridges.js";
import {gangchangWidth,gangchangLanes} from "./daegu-carriageways.js";
import {registerRail} from "./daegu-obstacles.js";
import {roads} from "./daegu-layout.js";
import {avenueStops} from "./daegu-dalgu-scene.js";
import {dasaObjects,flyover} from "./daegu-dasa-scene.js";
const steel=0x84989c,ivory=0xe2e7e6,teal=0x608485;
function lamps(f,u,s){
  f.mass(u,4.97,0,.17,10.1,.17,steel);
  f.box(u,1.6,0,.23,3.2,.23,0x233a50);
  f.beam([u,9.82,0],[u,.8+9.82,s*.66],.095,steel);
  f.beam([u,10.62,s*.66],[u,10.88,s*3.55],.089,steel);
  f.mass(u,10.89,s*3.6,.48,.17,1.2,0x486c7b);
  f.lamp(u,10.786,s*3.6,.4,.05,1.14,0xffecd6);
}
function bridge(k){
  flyover(k);
  gangchangFurniture(k);
}
export function gangchangFurniture(k){
  const m=k.profile("bridgeFlower",()=>new T.IcosahedronGeometry(1,0));
  for(const deck of spans){
    if(deck.path)continue;
    const side=deck.points[0].x>deck.points.at(-1).x?-1:1;
    const line=gangchangSections(deck,8).filter(p=>p.d>=gangchangSetback&&p.d<=deck.total-gangchangSetback);
    if(side===1)line.reverse();
    for(let i=0;i<line.length-1;i++){
      const edge=deck.half-.12,v=side*edge;
      const a=line[i],b=line[i+1],A=a.at(edge,0),B=b.at(edge,0);
      const along=Math.atan2(A[2]-B[2],A[0]-B[0]),len=Math.hypot(A[0]-B[0],A[2]-B[2]);
      const x=(A[0]+B[0])/2+v*Math.sin(along),z=(A[2]+B[2])/2-v*Math.cos(along);
      const f=k.frame(x,z,-along,(A[1]+B[1])/2);
      registerRail(A[0],A[2],A[1],B[0],B[2],B[1],.085,2.65);
      f.mass(0,1.02,v,len+.03,.08,.14,teal);f.mass(0,2.38,v,len+.03,.064,.13,teal);
      const n=Math.ceil(len/2);
      for(let j=0;j<n;j++){
        const u=(j/n-.5)*len;
        f.mass(u,1.18,v,.067,2.45,.09,teal);
        for(let h=.25;h<len/n;h+=.25)f.box(u+h,1.55,v,.023,1.63,.028,0x47796f);
        f.beam([u,2.39,v],[u+.23,2.63,v-.35*side],.041,teal);
      }
      f.box(0,2.63,v-.35*side,len+.03,.052,.052,teal);
      if(i%4===2){const p=f.at(0,v);lamps(k.frame(p.x,p.z,-along,f.base),0,-side);}
      if(len>3){
        const u=-Math.min(2,len/2-1.2);
        f.mass(u,.75,v-.32*side,2.16,.44,.48,0x69534c);
        f.mass(u,1,v-.32*side,2.2,.21,.53,0x528447);
        for(let j=0;j<9;j++)f.shape(m,u-1+j*.25,1.124+Math.sin(j*5)*.067,v-.34*side,.17,.16,.184,[0xe46593,0xfdc0b9,0xc43355][j%3]);
      }
      if(i===10||i===30)speedPlate(k,f,0,v,side);
      const guard=gangchangWidth/2+.23,L=a.at(guard,0),R=b.at(guard,0);
      registerRail(L[0],L[2],L[1],R[0],R[2],R[1],.076,.91);
      for(const height of [.45,.84])f.mass(0,height,side*guard,Math.hypot(L[0]-R[0],L[2]-R[2])+.03,.13,.142,0x9ca9af);
      for(const u of [-len/4,len/4])f.box(u,.42,side*guard,.113,.88,.101,0x7e8e96);
      if(i===8||i===34)for(let lane=0;lane<gangchangLanes;lane++){
        const y=((lane+.5)/gangchangLanes-.5)*gangchangWidth;
        f.box(-.58*side,.062,y,3.42,.016,.18,ivory);
        for(const t of [-1,1])f.box(side*1.25,.064,y+t*.252,1.56,.018,.173,ivory,t*side*.345);
      }
    }
  }
}

function fuel(k,p){
  const f=k.frame(p.x,p.z);
  f.mass(0,5.4,0,18,.87,11,ivory);f.mass(0,5.6,0,18.14,.4,11.08,0x147f95);
  for(const x of [-6,0,6]){
    f.box(x,2.5,0,.52,5.3,.52,ivory);f.box(x,1.16,0,1.58,2.15,.69,0x217698);
    for(const s of [-1,1]){
      f.box(x,1.75,s*.36,1.2,.64,.09,0x132631);f.lamp(x,1.79,s*.416,.8,.25,.03,0x86d6b8);
      f.lamp(x,4.93,3*s,2.4,.08,.58,0xfff7de);
      f.beam([x+s*.69,1.91,0],[x+s,1.2,0],.06,0x414a47);
      f.beam([x+s,1.2,0],[x+s*.8,.48,0],.06,0x414a47);
    }
    f.box(x,.08,0,2.55,.16,1.6,0xa5acaa);
  }
  for(const s of [-1,1])f.sign(0,5.41,s*5.58,6.9,.94,p.name,"주유  ·  정비  ·  세차",1,s===1?0:Math.PI);
}
function forecourt(k){
  leadIn(k);
  const f=k.frame(riverHire.x,riverHire.z);
  f.mass(0,1.4,5,8,2.85,3.2,0x8d6850);
  f.mass(0,2.99,4.31,8.57,.25,5.18,0x2c6382);
  for(let i=-9;i<=9;i++)f.box(i*.43,2.63,1.94,.43,.41,.11,i%2?ivory:0x53b3bb);
  f.box(0,1.44,3.37,7,1.45,.15,0x213d4c);f.box(0,.85,3,7.52,.15,.96,0xcdb18a);
  f.sign(0,2.72,1.81,5.2,.81,"강변 대여소","전동 카트  ·  모터바이크  ·  2인 자전거",1,Math.PI);
  for(const x of [-4,4])f.pole(x,1.47,2,.094,2.95,0x855942);
  // Diagonal exit at the end of the three parking aisles.
  const ramp=k.frame(-11569.39,3168.81,.797);
  for(let i=0;i<18;i++){
    const p=ramp.at(-3.63,i*2.08),g=k.frame(p.x,p.z,.797);
    g.box(0,.04,0,.32,.26,2.08,0xb7b7ad);
    if(i%2===0){g.pole(.36,.38,0,.078,.78,0xe75b21);g.pole(.36,.582,0,.085,.13,ivory);}
    if(i%6===0)g.pole(-1.1,2.18,0,.11,4.38,steel),g.lamp(-1.1,4.34,0,.29,.24,.29,0xf8ecd6,0,true);
  }
  for(let i=-4;i<=4;i++){
    const p=ramp.at(i*.65,21.1),g=k.frame(p.x,p.z,.797);
    g.box(0,.053,0,.65,.021,1.57,i%2?ivory:0xffbd33);
  }
  for(let row=0;row<3;row++)for(let i=0;i<8+row*3;i++){
    const p=k.frame(-11533.7-i*2.67,3179.7-row*16.87-i*.2,-.073);
    p.box(-1.31,.042,0,.086,.03,5,ivory);
    if((i*31+row*5)%7<4)continue;
    const c=[0xe1e1da,0x26364c,0xd4d7d8,0x455258,0xf2f0ed][(i+row)%5];
    p.mass(0,.66,0,1.82,.77,4.56,c);p.mass(0,1.15,-.2,1.7,.61,2.65,0x243645);p.mass(0,1.5,-.21,1.71,.12,2.27,c);
    for(const s of [-1,1]){
      p.box(0,1.17,-.21+s*1.49,1.65,.115,.95,0x33444d,0,s*.68);
      p.box(s*.844,1.26,-.27,.064,.51,.118,c);
      p.box(s*.954,1.08,-.94,.23,.138,.123,c);
    }
    for(const s of [-1,1]){p.box(s*.6,.73,2.31,.48,.16,.061,0xc1242b);for(const z of [-1.46,1.46])p.box(s*.829,.31,z,.26,.58,.61,0x272827);}
  }
  for(let i=0;i<20;i++){
    const x=-11598+i*.8,z=3174+i*3.45;
    k.tree(x,z,5.7+i%4,"cloud",i%3?"deep":"fresh");
  }
}

function median(k,segments){
  for(const [x,z,a,i,gap] of segments){
    const f=k.frame(x,z,a);
    const span=9.24/Math.cos(a),bed=Math.min(8.9,gap-.8);
    const barrier=(v,r)=>{
      const p=f.at(-span*.5+r,v),q=f.at(span*.5-r,v);
      registerRail(p.x,p.z,f.base,q.x,q.z,f.base,r,.92);
    };
    // Low divided approach and crash barrier, keeping the sightline open
    // at the ramps and beneath Seongseo's stacked carriageways.
    if(x> -6830&&x< -6090){
      const width=Math.min(2.86,bed);
      barrier(0,width*.5);
      f.mass(0,.014,0,span,.45,width,0xb5b4aa);
      if(x< -6540){
        f.mass(0,.395,0,span,.52,width-.16,0x66834a);
        if(i%2)k.shrub(x,f.base+.53,z,.66,"olive");
      }else{
        f.mass(0,.49,0,span,.57,.49,0xcccac1);
        f.mass(0,.807,0,span,.094,.41,0xdad9cd);
        for(const s of [-1,1])f.mass(0,.626,s*.254,.24,.104,.03,0xf9bc4f);
      }
      continue;
    }
    f.mass(0,.022,0,span,.44,bed,0xa9a69b);
    for(const side of [-1,1])barrier(side*(bed*.5-.68),.52);
    f.mass(0,.257,0,span,.15,bed-.38,0x597e3c);
    for(const s of [-1,1]){
      f.mass(0,.53,s*(bed*.5-.68),span,.52,1.04,i%3?0x476f35:0x527840);
      if(i%3!==0)k.shrub(x+s*Math.sin(a)*(bed*.5-.75),f.base+.38,z+s*Math.cos(a)*(bed*.5-.75),1.03,"olive");
    }
    if(!deckAbove(x,z,4)){
      k.tree(x,z,7.6+i%4*.62,i%5?"cloud":"branchy",i%4?"deep":"fresh",6.36);
      if(!(i%4))lamps(f,3,-1);
    }
  }
}
function medianSegments(){
  const spans=[],crossings=[];
  for(const r of roads){
    if(r.kind!=="street"||r.bridge)continue;
    const main=r.name==="달구벌대로";
    for(let j=1;j<r.points.length;j++){
      const a=r.points[j-1],b=r.points[j];
      if(a.x< -11050||a.x> -1750||a.z<405||a.z>2450)continue;
      if(!main){if(Math.abs(a.z-b.z)>2)crossings.push([a,b,r.width]);continue;}
      if(Math.abs(a.x-b.x)>1)spans.push([a,b,r.width]);
    }
  }
  const chunks=new Map();
  for(let x=-10980,i=0;x<-1900;x+=9.2,i++){
    const lines=[];
    for(const [a,b,w] of spans)if((x>=a.x)!==(x>=b.x)){
      const m=(b.z-a.z)/(b.x-a.x);
      lines.push({z:a.z+(x-a.x)*m,m,w});
    }
    if(lines.length!==2)continue;
    const [a,b]=lines.sort((u,v)=>u.z-v.z);
    const gap=(b.z-a.z)/Math.hypot(1,(a.m+b.m)/2)-(a.w+b.w)/2,z=(a.z+b.z)/2;
    if(gap<3.3||gap>13||crossings.some(([p,q,w])=>{
      const t=Math.max(0,Math.min(1,(z-p.z)/(q.z-p.z)));
      return Math.hypot(x-p.x-t*(q.x-p.x),z-p.z-t*(q.z-p.z))<w/2+8;
    }))continue;
    const key=Math.floor(x/132);
    if(!chunks.has(key))chunks.set(key,[]);
    chunks.get(key).push([x,z,-Math.atan((a.m+b.m)/2),i,gap]);
  }
  return chunks;
}
export function createWest(parent,kit){
  const root=new T.Group();parent.add(root);
  let k,glow,items;
  function buildIndex(){
    k=artKit(root,kit);
    items=[];
    const item=(x,z,r,make)=>items.push({x,z,r,make,list:null});
    item(-11510,3339,1050,()=>{glow=arcScene(parent,k);});
    [-10076,-9798,-9520].forEach((x,i)=>item(x,1800,435,()=>campus(k,i)));
    item(-11555,3180,395,()=>forecourt(k));
    item(riverCafe.x,riverCafe.z,510,()=>cafeBuilding(k));
    leveeObjects(k,item);
    avenueStops(k,item);
    dasaObjects(k,item);
    item(-11181,1680,730,()=>bridge(k));
    for(const p of serviceStations)item(p.x,p.z,310,()=>fuel(k,p));
    for(const points of medianSegments().values())item(points[0][0]+60,points[0][1],366,()=>median(k,points));
  }
  return (camera,quality,night,time)=>{
    const {x,z}=camera.position;
    if(x> -1460&&(!items||!root.visible))return;
    root.visible=x<=-1460;
    if(root.visible&&!items)buildIndex();
    if(!items)return;
    let next;
    for(const item of items){
      const d=(item.x-x)**2+(item.z-z)**2;
      if(d<item.r**2&&!item.list&&(!next||next.d>d))next={item,d};
      if(item.list&&item.make&&item.r<800&&d>(item.r+300)**2){
        k.release(item.list);item.list=null;
      }
    }
    // Stream at most one group per frame, with a wide unload margin.
    if(next){const {item}=next;item.make();item.list=k.flush(item.r);}
    glow?.((x+11510)**2+(z-3339)**2<1050**2,time,night);
    if(root.visible)k.update(camera,quality,night);
  };
}
function speedPlate(k,f,x,z,side){
  const g=k.profile("speedRound",()=>new T.CylinderGeometry(1,1,1,36).rotateZ(Math.PI/2));
  const s=-side;
  f.shape(g,x+s*.171,5.52,z,.076,.618,.618,0xc72c2c);
  f.shape(g,x+s*.219,5.52,z,.03,.519,.519,0xf4f5ee);
  // Raised road numerals facing approaching traffic.
  const ring=k.profile("speedZero",()=>new T.TorusGeometry(1,.224,6,20).rotateY(Math.PI/2));
  f.shape(ring,x+s*.244,5.52,z-s*.164,.113,.214,.118,0x222938);
  f.shape(ring,x+s*.244,5.421,z+s*.152,.111,.119,.107,0x222938);
  f.beam([x+s*.246,5.42,z+s*.263],[x+s*.246,5.625,z+s*.22],.032,0x222938);
  f.beam([x+s*.246,5.625,z+s*.22],[x+s*.246,5.751,z+s*.061],.032,0x222938);
}
function leadIn(k){
  // The lay-by centreline follows OSM 609528213. Keep the driveway clear.
  const center=k.frame(-11569.39,3168.81,.797);
  center.mass(0,.005,7,6.71,.068,68,0x686966);
  center.mass(-6.6,.003,16,6.43,.064,46,0xc3bdb2);
  for(let v=-6;v<39;v+=1.25)center.box(-6.6,.039,v,6.4,.006,.021,0x908e8b);
  for(let u=-9.53;u< -3.41;u+=1.25)center.box(u,.039,16,.021,.006,45,0x908e8b);
  for(let v=-26;v<41;v+=2){
    const p=center.at(0,v),f=k.frame(p.x,p.z,.797);
    for(const side of [-1,1])f.box(3.1*side,.05,0,.125,.018,2,0xf3c45a);
    if(v%4)f.box(0,.051,0,.085,.018,1.81,ivory);
    if(v<6)continue;
    f.box(-3.65,.126,0,.56,.28,.56,0xa5a7a4);
    f.box(-3.65,.289,0,.618,.061,.62,0xc6c7c7);
    if(v%4===0){
      f.pole(-10,.392,0,.055,.82,teal);
      f.beam([-10,.77,0],[-10,.62,2],.034,teal);
      f.beam([-10,.62,2],[-10,.77,4],.034,teal);
    }
  }
  const p=center.at(0,32),bar=k.frame(p.x,p.z,.797);
  bar.box(-1.59,.58,-4,.62,1.12,.174,0xef9b1b);
  bar.box(-1.59,.62,-4.09,.531,.91,.02,0x173364);
  bar.sign(-1.59,.66,-4.12,.49,.63,"P","버스 전용",1,Math.PI);
  bar.box(-3.12,.7,0,.47,1.46,.53,0xd3ccba);
  bar.box(-1.58,1.28,0,3.4,.106,.123,ivory);
  for(let j=0;j<4;j++)bar.box(-.45-j*.74,1.28,0,.31,.112,.127,0xcc4943);
  for(const x of [-3,-.16]){
    bar.box(x,.044,-4,.45,.085,.45,0x485763);
    for(let i=0;i<7;i++)bar.pole(x,.125+i*.096,-4,.189-i*.024,.105,i===4||i===2?ivory:0xe55927);
  }
  const office=k.frame(-11514,3216,.44);
  office.mass(0,1.29,0,4,2.65,4,0x5a625f);office.mass(0,2.75,0,4.82,.28,4.82,0x353f4e);
  office.box(0,1.62,-2.03,3.37,1.32,.08,0x283e4d);
  for(let i=0;i<9;i++)k.tree(-11518+i*4,3211+i*1.89,5.44+i%4,"branchy","deep",5.4);
}
