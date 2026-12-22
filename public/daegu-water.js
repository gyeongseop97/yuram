import {sincheon,suseong} from "./daegu-geography.js";
import {westParks} from "./daegu-west-geometry.js";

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
export const westAreas=westParks.map(p=>waterOutline(p.points,p.kind,p.name));
const westWater=westAreas.filter(p=>p.kind==="river");
export const wetWest=(x,z)=>x<-9400&&westWater.some(p=>p.has(x,z));
const pavedWest=westAreas.filter(p=>p.kind==="plaza");
export function clearWest(x,z){
  if(x>-11420||x<-12050||z<2750||z>3460)return false;
  if(x<-11940&&x>-12005&&z>2909&&z<2975)return true;
  if((x+11516)**2/81**2+(z-3322)**2/114**2<1)return true;
  return pavedWest.some(p=>Math.abs(x-p.x)<p.w*.5+3&&Math.abs(z-p.z)<p.d*.5+3);
}
export const lakePoint=p=>lake.has(p.x,p.z);
// Distance to the surveyed rim. Orthogonal probes missed diagonal corners
// on the south-west bank and the recessed viewing deck. Terrain and boats
// use the same edges. A cell contains only nearby segments.
const band=72,edges=new Map(),cell=(x,z)=>Math.floor(x/band)*128+Math.floor(z/band);
for(let i=0;i<suseong.length;i++){
  const a=suseong[i],b=suseong[(i+1)%suseong.length],dx=b.x-a.x,dz=b.z-a.z;
  const edge={a,dx,dz,k:1/(dx*dx+dz*dz||1)};
  for(let u=Math.floor(Math.min(a.x,b.x)/band)-1;u<=Math.floor(Math.max(a.x,b.x)/band)+1;u++)
    for(let v=Math.floor(Math.min(a.z,b.z)/band)-1;v<=Math.floor(Math.max(a.z,b.z)/band)+1;v++){
      const id=u*128+v;
      if(!edges.has(id))edges.set(id,[]);
      edges.get(id).push(edge);
    }
}
export function shoreDistance(x,z){
  let d=band*band;
  for(const {a,dx,dz,k} of edges.get(cell(x,z))??[]){
    const u=x-a.x,v=z-a.z,t=Math.max(0,Math.min(1,(u*dx+v*dz)*k));
    d=Math.min(d,(u-t*dx)**2+(v-t*dz)**2);
  }
  return Math.sqrt(d);
}
// Floating berths follow the stepped shoreline. The middle fairway remains
// open for departing and returning pedal boats, even at a full steering lock.
export const moorings=Array.from({length:12},(_,i)=>{
  const x=2076.2+(i<6?-1:1)*(4.35+(i%6)*2.45);
  return {x,z:x<2076?4488.15+.024*(x-2076):4485.55+.065*(x-2076)};
});
export const rookery={x:2090,z:4650,rx:23,rz:12.5};
export function openWater(p,margin=2){
  if(!lakePoint(p)||shoreDistance(p.x,p.z)<margin)return false;
  if(((p.x-rookery.x)/(rookery.rx+margin))**2+((p.z-rookery.z)/(rookery.rz+margin))**2<=1)return false;
  if(((p.x-lake.x)/(17+margin))**2+((p.z-lake.z-7)/(11+margin))**2<=1)return false;
  if(p.z<4494&&Math.abs(p.x-2076)<24)
    for(const q of moorings)if(Math.abs(q.x-p.x)<1.06+margin&&Math.abs(q.z-p.z)<1.58+margin)return false;
  return true;
}
