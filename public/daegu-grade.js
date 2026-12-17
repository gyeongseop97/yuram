import {elevation} from "./daegu-terrain.js";
import {lake} from "./daegu-water.js";
import {places,mast,cableBase,cableTop} from "./daegu-sites.js";

// Flatten only the foundations. The shoulder blends back into measured relief.
const datum=elevation(10,20),sample=(x,z)=>elevation(x,z)-datum;
export const lakeSurface=sample(lake.x,lake.z)-.13;
const pads=[];
function pad(p,w,d,r=15,y=sample(p.x,p.z)){pads.push({...p,w,d,r,y});}
pad({x:-10,z:12},45,47,32,0);
pad(places.station,137,102,42);
pad(places.seomun,72,52);
pad(places.gyesan,43,54);
pad(places.daegu,77,68);
pad(mast,24,29,21);
pad(cableBase,9,8,12);
pad(cableTop,9,8,12);
const smooth=t=>t*t*(3-2*t);
function direct(x,z){
  if(z< -3800)return 0;
  const h=sample(x,z);
  for(const p of pads){
    const u=Math.max(0,Math.abs(x-p.x)-p.w),v=Math.max(0,Math.abs(z-p.z)-p.d);
    if(u>p.r||v>p.r)continue;
    const t=(u*u+v*v)/(p.r*p.r);
    if(t<=1)return p.y+(h-p.y)*smooth(Math.sqrt(t));
  }
  if(Math.abs(x-lake.x)<lake.w/2+50&&Math.abs(z-lake.z)<lake.d/2+50){
    const near=d=>lake.has(x+d,z)||lake.has(x-d,z)||lake.has(x,z+d)||lake.has(x,z-d);
    if(lake.has(x,z)||near(5))return lakeSurface+.13;
    if(near(32)){
      let a=5,b=32;
      for(let i=0;i<5;i++){const d=(a+b)/2;if(near(d))b=d;else a=d;}
      const t=smooth((b-5)/27);return (lakeSurface+.13)*(1-t)+t*h;
    }
  }
  return h;
}
// Heights in the renderer and for gameplay are sampled at identical centres.
export const grade=direct;
