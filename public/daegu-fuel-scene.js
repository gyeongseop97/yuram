import {surfaceAt} from "./daegu-art-grid.js";
import {fuelApproach} from "./daegu-fuel-access.js";
import {registerRail} from "./daegu-obstacles.js";

const white=0xf3f4ed,ink=0x1b3445,teal=0x127e80,steel=0xa3b2b6;
const bays=[
  [-6,"주유 · 충전","FUEL   /   EV",teal,3],
  [0,"손세차","CAR   WASH",0x358cca,9],
  [6,"정비","SERVICE",0xe88a25,13]
];
const quad=[0,1,2,0,2,3];

// The fourth and fifth forecourts sit on noticeably sloping ground. Sample
// the driving surface, including the entire gap to the nearest carriageway.
function paving(k,p,{edge,side,kerb}){
  const point=(x,z,y)=>[p.x+x,surfaceAt(p.x+x,p.z+z)+y,p.z+z];
  function strip(target,a,b,from,to,color,lift,kind){
    const count=Math.ceil(Math.abs(to-from)/1.5);
    let u=from;
    for(let j=1;j<=count;j++){
      const v=from+(to-from)*j/count;
      target.face([point(a,u,lift),point(a,v,lift),point(b,v,lift),point(b,u,lift)],quad,color,kind);
      u=v;
    }
  }
  for(let a=-12;a<12;a+=1.5){
    const b=a+1.5;
    strip(k.far,a,b,-10.5,10.5,0xe2e6e6,.014,"walk");
    // Snap each end to the actual road edge, not an axis-aligned rectangle.
    const steps=Math.ceil((Math.abs(edge)-10.5)/1.5);
    const at=(x,j)=>point(x,10.5*side+(kerb(x)-10.5*side)*j/steps,.014);
    for(let j=0;j<steps;j++){
      const v=[at(a,j),at(a,j+1),at(b,j+1),at(b,j)];
      k.far.face(side>0?v:v.reverse(),quad,0xffffff,"asphalt");
    }
  }
  const paint=(x,w,a,b,c,h=.026)=>strip(k.close,x-w/2,x+w/2,a,b,c,h,"paint");
  for(const [x,,,color] of bays){
    for(const s of [-1,1]){
      paint(x+2.06*s,.12,-5.5,5.5,white);
      paint(x+1.87*s,.16,-5.5,5.5,color);
      const z=s*5.43;
      for(const d of [-1,1])paint(x+1.53*d,.64,z-.07,z+.07,white,.029);
      // Low, reflective arrowheads at both entrances. The open centre
      // remains clear even when the driver's view is low to the ground.
      for(const d of [-1,1]){
        const shape=[[0,6.22],[1,6.94],[1,7.3],[0,6.58]].map(([u,v])=>point(x+u*d,v*s,.028));
        k.close.face(s*d<0?shape:shape.reverse(),quad,color,"paint");
      }
      // Slotted drains across the ends of the wash bay.
      if(x===0){
        const z=s*4.9;
        paint(0,3.4,z-.12,z+.12,ink);
        for(let i=-10;i<=10;i++)paint(.16*i,.066,z-.12,z+.12,steel,.031);
      }
    }
  }
  for(const s of [-1,1]){
    const x=s*11.6;
    paint(x,.13,Math.min(-10.47,kerb(x)),Math.max(10.47,kerb(x)),white);
  }
}

function dispenser(k,p,x,roof){
  const f=k.frame(p.x+x,p.z),high=roof-f.base;
  // Collision follows the narrow island, not the full width of the roof.
  registerRail(p.x+x,p.z-.54,f.base,p.x+x,p.z+.54,f.base,.49,high);
  f.mass(0,high/2,0,.53,high,.53,steel);
  f.box(0,.085,0,1.15,.18,2.26,steel);
  f.box(0,1.19,0,.9,2.08,.73,white);
  f.box(0,.68,0,.94,.93,.76,teal);
  f.box(0,2.17,0,.95,.2,.77,teal);
  f.box(0,high-.38,0,.78,.79,.78,ink);
  for(const s of [-1,1]){
    f.box(0,1.65,s*.39,.79,.82,.08,ink);
    f.lamp(0,1.79,s*.434,.59,.25,.028,0xb3f5d4);
    f.box(.11,1.44,s*.44,.28,.072,.018,steel);
    f.lamp(-.25,1.44,s*.44,.075,.075,.025,0x65eeb8);
    f.pole(0,.52,.91*s,.075,.78,0xf7bd38);
    f.pole(0,.75,.91*s,.078,.095,ink);
    // Fuel hose and the parking cradle used by the attendant animation.
    const path=[[.45,2.04,-.22],[.68,1.75,-.22],[.68,.65,-.22],[.58,.48,0],[.55,.69,.19],[.55,1.54,.08]];
    let last;
    for(const [u,y,v] of path){
      const next=[s*u,y,v];
      if(last)f.beam(last,next,.034,0x263238);
      last=next;
    }
    f.beam(last,[s*.55,1.75,0],.071,s<0?0xe9b433:0x24a678);
    f.beam([s*.55,1.75,0],[s*.43,1.86,0],.038,steel);
  }
}

export function fuelForecourt(k,p,roads){
  const f=k.frame(p.x,p.z);
  paving(k,p,fuelApproach(p,roads));
  f.mass(0,5.41,0,20.2,.9,11,white);
  f.mass(0,5.57,0,20.28,.51,11.08,teal);
  f.mass(0,5.02,0,20.25,.12,11.04,ink);
  for(const x of [-9,-3,3,9])dispenser(k,p,x,f.base+4.98);
  for(const x of [0,6])f.box(x,4.8,0,.17,.27,7.74,steel);
  for(const s of [-1,1]){
    const yaw=s===1?0:Math.PI;
    f.sign(0,5.42,s*5.56,6.8,.86,p.name,"",0,yaw);
    f.sign(s*10.17,5.42,0,6.8,.86,p.name,"",0,s*Math.PI/2);
    for(const [x,title,en,color,theme] of bays){
      f.box(x,4.44,s*4.94,3.35,.86,.18,ink);
      f.sign(x,4.44,s*5.04,3.22,.76,title,en,theme,yaw);
      f.lamp(x,3.98,s*4.95,3.3,.064,.21,color);
      f.lamp(x,4.92,s*2.4,3.55,.085,.48,0xfff6db);
    }
    // Wash pressure hose and service hose stay above the tall pickup.
    for(const x of [0,6]){
      f.beam([x,4.61,3.47*s],[x+2.49,4.61,2.45*s],.063,ink);
      f.beam([x+2.49,4.61,2.45*s],[x+2.49,3.05,2.45*s],.041,x?0xe88a25:0x358cca);
      f.beam([x+2.49,3.05,2.45*s],[x+2.27,2.85,2.45*s],.066,ink);
    }
  }
}
