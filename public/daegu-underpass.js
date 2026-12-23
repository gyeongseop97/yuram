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
