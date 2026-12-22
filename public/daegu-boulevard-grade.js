import {start,step,survey} from "./daegu-boulevard-survey.js";
import {elevation} from "./daegu-terrain.js";

// Convert EGM2008 elevations to the city datum once. Smooth in the travel
// direction only, so that nearby low lots don't pull down the road surface.
const datum=elevation(10,20),last=survey.length/2-1;
const centre=new Float64Array(last+1),profile=new Float64Array(last+1);
const at=i=>Math.max(0,Math.min(last,i));
for(let i=0;i<=last;i++){
  centre[i]=survey[2*i]/10;
  let sum=0,weight=0;
  for(let j=-9;j<=9;j++){
    const w=Math.exp(-j*j/18);
    sum+=survey[2*at(i+j)+1]*w;weight+=w;
  }
  profile[i]=sum/(weight*100)-datum;
}
function smooth(t){return t<=0?0:t>=1?1:t*t*(3-2*t);}
function spline(a,u){
  const i=Math.floor(u),t=u-i,p=a[i],q=a[i+1],d=q-p;
  const s=(q-a[at(i-1)])*.5,e=(a[at(i+2)]-p)*.5;
  return p+t*(s+t*(3*d-2*s-e+t*(s+e-2*d)));
}
export function boulevardGrade(x,z,base){
  if(x<=-11020||x>=-2740||z<790||z>2420)return base;
  const u=(x-start)/step,offset=z-spline(centre,u);
  if(Math.abs(offset)>144)return base;
  // Orthogonal projection gives all lanes the same height across bends.
  const dz=(spline(centre,u+.95)-spline(centre,u-.95))/(1.9*step);
  const dx=offset*dz/(1+dz*dz),s=x+dx;
  const distance=Math.abs(offset)/Math.sqrt(1+dz*dz);
  if(distance>=118)return base;
  const h=spline(profile,Math.max(0,(s-start)/step));
  const carriageway=-15.5+(h+15.5)*smooth((s+10996)/106);
  const weight=smooth((118-distance)/88)*smooth((-2740-x)/125)*smooth((x+11020)/20);
  return base+(carriageway-base)*weight;
}
