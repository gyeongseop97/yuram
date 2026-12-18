import {lookout} from "./daegu-apsan.js";
import {forestLanding as park,freedom,hall,seongdang} from "./daegu-duryu.js";
import {elevation} from "./daegu-terrain.js";
import {lake,shoreDistance} from "./daegu-water.js";
import {places,mast,cableBase,cableTop} from "./daegu-sites.js";
import {bankArea,bankSide,bankRise} from "./daegu-embankment.js";

// The venue floor and its street entrances share this local zero.
const datum=elevation(10,20),sample=(x,z)=>elevation(x,z)-datum;
export const lakeSurface=sample(lake.x,lake.z)-.13;
const pads=[];
function pad(p,w,d,r=15,filter=0,power=2){pads.push({...p,w,d,r,filter,power,y:p.y??sample(p.x,p.z)});}
pad(places.station,178,167,71);
pad(places.seomun,72,52,74);
pad(places.gyesan,43,54);
pad(places.daegu,77,68,66);
pad(mast,24,29,132,34,3);
pad(cableBase,11,11,132,17);
pad(cableTop,11,11,74,17);
pad(lookout,13,10,62,12);
// Form level terraces inside the park facilities. Preserve the surveyed
// elevation at the new west gate and on the original forest landing.
pad({x:-2880,z:2094},67,74,29);
pad({...freedom,y:sample(places.dureau.x,places.dureau.z)},110,95,34);
pad(hall,34,34,35);
pad(seongdang,138,124,44);
pad({x:-2998,z:2488},77,65,31);
pad({x:-2946,z:2643},57,57,24);
pad({x:-3230,z:1904},11,11,24);
pad({x:park.x-17,z:park.z-4,y:sample(park.x,park.z)},30,16,75,16,3);
pad({x:1430,z:4530},40,36,23);
const smooth=t=>t*t*(3-2*t);
function direct(x,z){
  if(z< -3800)return 0;
  // The coarse surface model includes rooftops. Keep the shopping streets,
  // their footways and both sides of Dongseong-ro 6-gil on the same plane.
  // Tie back into the survey outside the blocks, before the river, cathedral
  // and station. The steeper western and northern approaches need longer runs.
  if(x> -555&&x<642&&z> -522&&z<450){
    const u=Math.max(0,(-195-x)/360,(x-414)/228);
    const v=Math.max(0,(-216-z)/306,(z-294)/156);
    const d2=u*u+v*v;
    if(!d2)return 0;
    if(d2<1)return sample(x,z)*smooth(Math.sqrt(d2));
  }
  const h=sample(x,z);
  for(const p of pads){
    const u=Math.max(0,Math.abs(x-p.x)-p.w),v=Math.max(0,Math.abs(z-p.z)-p.d);
    if(u>p.r||v>p.r)continue;
    const t=(u*u+v*v)/(p.r*p.r);
    if(t>1)continue;
    if(!t)return p.y;
    const d=Math.sqrt(t);
    if(!p.filter)return p.y+(h-p.y)*smooth(d);
    // A steep hillside cannot absorb the entire platform height change in
    // a 12 m shoulder. Ease the approach over the next bends. Fade out
    // the four-way height filter before rejoining the measured ridge.
    const f=p.filter;
    const mean=(sample(x+f,z)+sample(x-f,z)+sample(x,z+f)+sample(x,z-f))*.25;
    const terrain=h+(mean-h)*smooth(Math.min(1,2*(1-d)));
    const slope=1-(1-d)**p.power;
    return p.y+(terrain-p.y)*slope*smooth(Math.min(1,9*d));
  }
  if(x>1340&&x<lake.x+lake.w/2+72&&z>lake.z-lake.d/2-72&&z<4900){
    const rim=lakeSurface+.13;
    if(lake.has(x,z))return rim;
    const d=shoreDistance(x,z);
    if(d<=18)return rim;
    // Yonghak-ro skirts a steep wooded hillside. Keep the carriageway
    // level across the bend, blending back into the slope behind it.
    const south=4749-.081*(x-1643)+Math.max(0,x-1882)*.12;
    const bend=Math.max(0,(1490-x)/138,(x-2000)/132,(south-z-27)/62,(z-south-9)/78);
    const weight=Math.min(d<72?smooth((d-18)/54):1,bend<1?smooth(bend):1);
    if(weight<1)return rim+(h-rim)*weight;
  }
  return h;
}
// Heights in the renderer and for gameplay are sampled at identical centres.
export const lowerGrade=direct;
export function grade(x,z){
  const base=direct(x,z);
  return bankArea(x,z)&&bankSide(x,z)>0?base+bankRise(x,z):base;
}
