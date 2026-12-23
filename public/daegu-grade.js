import {lookout} from "./daegu-apsan.js";
import {forestLanding as park,freedom,hall,seongdang} from "./daegu-duryu.js";
import {elevation} from "./daegu-terrain.js";
import {lake,shoreDistance,wetWest} from "./daegu-water.js";
import {places,mast,cableBase,cableTop} from "./daegu-sites.js";
import {bankArea,bankSide,bankRise} from "./daegu-embankment.js";
import {atLevee,leveeGrade} from "./daegu-levee.js";
import {dasaGrade} from "./daegu-dasa.js";
import {boulevardGrade} from "./daegu-boulevard-grade.js";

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
// Tie all the traffic islands of each parking court to one apron. This
// keeps the DSM's tree cover and the Arc's roof off the approach road.
pad({x:-11556,z:3190,y:-27},93,225,44);
pad({x:-11788,z:2952,y:-27},72,162,58);
pad({x:-11936,z:2897,y:-26},18,14,47);
pad({x:-11018,z:1739,y:-15.5},24,28,55);
pad({x:-11336,z:1641,y:-17.5},28,30,52);
pad({x:-11985,z:2987,y:-26},13,13,34);
pad({x:-12524.2,z:3592.9,y:-26},18,18,65);
const smooth=t=>t*t*(3-2*t);
// Keep the short, level shop frontage between the two approaches. A
// distance model alone picks up the adjacent wooded ridge and causes
// a false 60% grade across the east side of Gangjeongbon-gil.
const ramp=t=>smooth(Math.max(0,Math.min(1,t)));
function cafeApproach(x,z,h){
  const u=x+12000;
  const south=ramp((2970-z)/19);
  const rise=ramp((5-u)/174);
  const land=-25.65+9.1*rise-.35*ramp((u-43)/7);
  const slope=Math.max(0,2865-z);
  const street=land+rise*(slope<22?slope*slope/44:slope-11)*.179;
  const north=ramp((z-2560)/130)*ramp((40-u)/120)+ramp((z-2815)/62);
  const weight=Math.min(1,north)*ramp((u+225)/67)*ramp((177-u)/63)*south;
  return h+(street-h)*weight;
}
function direct(x,z){
  if(z< -3800)return 0;
  if(wetWest(x,z))return -33;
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
import {underpassGrade,gangchangGrade,bankApproach} from "./daegu-underpass.js";
export const lowerGrade=direct;
export function grade(x,z){
  const base=boulevardGrade(x,z,direct(x,z));
  // A few coarse DEM cells include riverbed estimates below the water
  // datum. Keep even those unpainted patches above the shared water plane.
  if(x<-9400){
    if(x> -11105&&x< -10950&&z>1697&&z<2158)return gangchangGrade(x,z,base);
    if(x> -11320&&x< -11232&&z>1530&&z<1614&&!wetWest(x,z))return bankApproach(x,z,base);
    if(x< -11235&&x> -11810&&z>=1480&&z<2920&&!wetWest(x,z)){
      const h=underpassGrade(x,z,dasaGrade(x,z,base));
      return Math.max(-33,atLevee(x,z)?leveeGrade(x,z,h):h);
    }
    // Gangjeongbon-gil 81 forecourt and the narrow lane on its north.
    // Keep the asphalt flush with the entrance, with no step at the bridge.
    if(x> -12225&&x< -11823&&z>2560&&z<2970&&!wetWest(x,z)){
      return cafeApproach(x,z,atLevee(x,z)?leveeGrade(x,z,base):base);
    }
    if(atLevee(x,z)&&!wetWest(x,z))return Math.max(-33,leveeGrade(x,z,base));
    return Math.max(-33,base);
  }
  return bankArea(x,z)&&bankSide(x,z)>0?base+bankRise(x,z):base;
}
