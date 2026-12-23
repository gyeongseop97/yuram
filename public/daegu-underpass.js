import {westRoads} from "./daegu-west-geometry.js";
import {dasaWidth,dasaLanes} from "./daegu-carriageways.js";

// OSM way 884675957. The extract skipped tunnels and left two dangling
// ends of Daesil-yeok-nam-ro. The original nodes are shared by routing,
// the road painter and the profile through the Dasa interchange.
export const bore=[[-11426.5,2096.1],[-11418.2,2095],[-11403.1,2091.1],[-11386.9,2081.7],[-11374,2069]]
  .map(([x,z])=>({x,z}));
export function connectDasa(roads){
  const a=roads[14560].points.at(-1),b=roads[14567].points[0];
  if(Math.hypot(a.x-bore[0].x,a.z-bore[0].z,b.x-bore.at(-1).x,b.z-bore.at(-1).z)>.25)
    throw Error("Dasa tunnel endpoints changed");
  roads.push({kind:"street",name:"대실역남로",width:dasaWidth,tunnel:true,
    points:[a,...bore.slice(1,-1),b],lanes:{count:dasaLanes,forward:dasaLanes,oneway:1,highway:"tertiary_link",layer:-1}});
}

// Restore the missing transverse streets without generating false
// intersections with the expressways overhead. Keep each portal attached
// to its original neighbouring OSM nodes, even at the two short slip roads.
export const westernTunnels=[];
export function connectWest(roads){
  const through=(name,points,count,width,highway="secondary")=>{
    const r={name,points,width,kind:highway==="residential"?"alley":"street",tunnel:true,
      lanes:{count,forward:count/2,oneway:0,layer:-1,highway}};
    roads.push(r);
    westernTunnels.push(r);
  };
  // OSM 402921729, 662523783 and 1187788958. MOCT_LINK 1560503400
  // and 1560503300 describe the through route separately from the two
  // one-lane service roads on the surface at the Jangsan-ro junction.
  const between=roads[13855].points,east=roads[14605].points;
  through("용산지하차도",[roads[13578].points[0],{x:-6421.4,z:1121.2},between.at(-1)],6,17.7);
  through("평리로",[between[0],east[0]],6,17.7);
  // Ease the sharp control points on the elevated westbound turn.
  // Keep the endpoints on the surveyed links for lane keeping.
  const ramp=roads[14723];
  const points=ramp.points.flatMap((b,j,line)=>{
    if(j===0||j===line.length-1)return [b];
    const toward=p=>{
      const s=Math.min(.43,7/Math.hypot(p.x-b.x,p.z-b.z));
      return {x:b.x+(p.x-b.x)*s,z:b.z+(p.z-b.z)*s};
    };
    const u=toward(line[j-1]),v=toward(line[j+1]);
    return Array.from({length:7},(_,i)=>{
      const t=i/6,l=(1-t)**2,m=2*t*(1-t),n=t*t;
      return {x:l*u.x+m*b.x+n*v.x,z:l*u.z+m*b.z+n*v.z};
    });
  });
  roads[14723]={...ramp,points};
  for(const id of [14605,9034]){
    const r=roads[id];
    if(r.name!=="평리로")throw Error("Pyeongni road alignment changed");
    roads[id]={...r,width:17.7,lanes:{...r.lanes,highway:"secondary",count:6,oneway:0,forward:3}};
  }
  // OSM 471979692, MOCT_LINK 1560364400 / 1560364300.
  through("본리서길",[roads[14290].points[0],roads[14040].points[0]],2,5.4,"residential");
  for(const id of [14290,14040])roads[id]={...roads[id],tunnelApproach:true};
}
// Follow the return branch all the way back up to Gangchang. The steep
// transverse drop in the DEM is the bank, not the camber of the road.
const at=(p,q)=>p.x===q.x&&p.z===q.z;
const approach=westRoads.find(r=>at(r.points.at(-1),bore[0]));
const exit=westRoads.find(r=>at(r.points[0],bore.at(-1)));
const path=[...approach.points,...bore.slice(1,-1),...exit.points];
const segments=[];
let length=0;
for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
  segments.push({a,ux:dx/l,uz:dz/l,l,start:length,z0:Math.min(a.z,b.z)-18,z1:Math.max(a.z,b.z)+18});
  length+=l;
}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const descent=t=>t<=0?0:t<.17?t*t/.2822:t>.83?1-(1-t)**2/.2822:(t-.085)/.83;

// At Gangchang's eastern abutment the elevation sample is the bridge
// apron, not the level -1 road beneath it. Fit a service-road profile to
// its two existing approaches with headroom under the beams. The clearance
// is a modelling allowance, not a surveyed elevation.
const service=[[-10960,1711],[-11034.1,1707.7],[-11049.8,1768.5],
  [-11045.6,1788.5],[-11036.3,1793.6],[-11023.5,1794.4]];
const serviceLengths=service.map(([x,z],i)=>i?Math.hypot(x-service[i-1][0],z-service[i-1][1]):0);
const southApproach=z=>-15.5-13.7*descent(Math.min(1,(z-1796)/312));
export function gangchangGrade(x,z,base){
  let dist=10,weight=0,y=base,along=0;
  for(let i=1;i<service.length;i++){
    const [ax,az]=service[i-1],[bx,bz]=service[i];
    const dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    const gap=Math.hypot(x-ax-t*dx,z-az-t*dz);
    const s=along+serviceLengths[i]*t;
    if(i>2)along+=serviceLengths[i];
    if(gap>=dist)continue;
    dist=gap;
    weight=i===1?descent(t):1;
    y=-21.15;
    if(i>2)y+=(southApproach(1794.4)-y)*descent(Math.min(1,s/33));
  }
  const land=base+(y-base)*weight*smooth((10-dist)/4);
  if(z<=1751.7)return land;
  // The old bridge pad ended in a steep transverse step on Seongseo
  // Gongdanseo-ro. Carry the descent along the roadway to the lower bank.
  const cross=Math.abs(x+11018.7+(Math.min(z,1955)-1751.7)*.128+Math.max(0,z-1955)*.084);
  const bank=smooth((z-1795)/21);
  const amount=smooth((22+13*bank-cross)/(10+9*bank))*smooth((z-1751.7)/8)*smooth((2158-z)/50);
  return land+(southApproach(z)-land)*amount;
}

// Spread the western bank's descent along the actual switchback, without
// replacing its hairpin or stretching the lane into the water.
const west=westRoads.find(r=>r.points[0].x===-11305.7&&r.points[0].z===1596&&r.kind==="alley"&&r.points.at(-1).z===1728.8);
const bankRuns=[];
let bankLength=0;
for(let i=1;i<west.points.length;i++){
  const a=west.points[i-1],b=west.points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  bankRuns.push({a,len,dx:dx/len,dz:dz/len,start:bankLength});bankLength+=len;
}
export function bankApproach(x,z,base){
  let dist=13,at=0;
  for(const {a,dx,dz,len,start} of bankRuns){
    const u=x-a.x,v=z-a.z,t=Math.max(0,Math.min(len,u*dx+v*dz));
    const gap=Math.hypot(u-t*dx,v-t*dz);
    if(gap<dist){dist=gap;at=start+t;}
  }
  const y=-19.3-13.36*descent(Math.min(1,at/128));
  return base+(y-base)*smooth((13-dist)/8)*smooth((149-at)/21);
}
export function underpassGrade(x,z,base){
  if(x< -11516||x> -11321||z<1661||z>2115)return base;
  let distance=18,at=0;
  for(const {a,ux,uz,l,start,z0,z1} of segments){
    if(z<z0||z>z1)continue;
    const u=x-a.x,v=z-a.z,t=Math.max(0,Math.min(l,u*ux+v*uz));
    const gap=Math.hypot(u-t*ux,v-t*uz);
    if(gap<distance){distance=gap;at=start+t;}
  }
  if(at<=17||at>=length)return base;
  // Keep the split level, roll into the bore at a steady grade and
  // ease back to the shared apron of the bridge at the far end.
  const h=at<166?-18.36-6.1*descent((at-17)/149):-24.46+6.96*smooth((at-166)/(length-166));
  return base+(h-base)*smooth((18-distance)/12)*smooth(Math.min(at-17,length-at)/10);
}
