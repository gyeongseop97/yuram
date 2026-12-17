import {sincheon,suseong} from "./daegu-geography.js";

// Bucket polygon edges by scanline; used in routing, terrain and real-time
// collision tests. Work is bounded by local shoreline complexity.
export function waterOutline(points,kind,name){
  const bands=new Map();
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    left=Math.min(left,a.x);right=Math.max(right,a.x);top=Math.min(top,a.z);bottom=Math.max(bottom,a.z);
    for(let k=Math.floor(Math.min(a.z,b.z)/24);k<=Math.floor(Math.max(a.z,b.z)/24);k++){
      if(!bands.has(k))bands.set(k,[]);
      bands.get(k).push([a,b]);
    }
  }
  function has(x,z){
    if(x<left||x>right||z<top||z>bottom)return false;
    let inside=false;
    for(const [a,b] of bands.get(Math.floor(z/24))??[]){
      if((a.z>z)!==(b.z>z)&&x<a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z))inside=!inside;
    }
    return inside;
  }
  return {x:(left+right)/2,z:(top+bottom)/2,w:right-left,d:bottom-top,kind,name,points,has};
}
export const lake=waterOutline(suseong,"lake","수성못"),river=waterOutline(sincheon,"river","신천");
export const lakePoint=p=>lake.has(p.x,p.z);
export const openWater=(p,margin=2)=>lakePoint(p)&&lake.has(p.x-margin,p.z)&&lake.has(p.x+margin,p.z)&&lake.has(p.x,p.z-margin)&&lake.has(p.x,p.z+margin);
