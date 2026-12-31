import {serviceStations} from "./daegu-west-service.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";

// The pavement starts on the kerb, but the navigator must meet the
// corresponding road *centreline*, on the right side of a divided road.
const approaches=new WeakMap();
export function fuelApproach(p,roads){
  let access=approaches.get(p);
  if(!access){
    const lanes=createDaeguRoadClearance(roads);
    const road=lanes.nearest(p.x,p.z,0,{range:65});
    const end=road.x+road.half*road.nx-p.x,edge=road.z+road.half*road.nz-p.z;
    const side=Math.sign(edge),slope=road.uz/road.ux;
    const kerb=x=>edge+(x-end)*slope;
    const entries=[-6,0,6].map(u=>{
      const {x,z}=lanes.nearest(p.x+u,road.z+(p.x+u-road.x)*slope,0,{range:2});
      return {x,z};
    });
    access={edge,side,kerb,entries};
    approaches.set(p,access);
  }
  return access;
}
export function forecourtAt(px,pz,roads){
  if(px> -6980||px< -9290||pz<1900||pz>2150)return;
  for(const p of serviceStations){
    const x=px-p.x,z=pz-p.z;
    if(Math.abs(x)>12||Math.abs(z)>44)continue;
    const {kerb,side}=fuelApproach(p,roads);
    if(side*z>=-10.5&&side*z<=side*kerb(x))return p;
  }
}
export function fuelAccess(pos,roads){
  const p=forecourtAt(pos.x,pos.z,roads);
  if(!p)return;
  const x=pos.x-p.x,i=x< -3?0:x>3?2:1;
  return {entry:fuelApproach(p,roads).entries[i],aisle:{x:p.x+(i-1)*6,z:pos.z}};
}
