import {daeguPoint} from "./region-coordinates.js";
import {places,roads} from "./daegu-layout.js";
import {onFootway,footwayAt,footwayLink} from "./daegu-footpaths.js";
import {lanePlan} from "./daegu-lanes.js";
import {STALL_SITES} from "./economy-residents.js";
// Lay out the residents' graph on the same paths as players. Merge crossings
// within a short walk, checking both the buildings and the banks of the river.
function streets(){
  const nodes=[],local=[],bins=new Map(),landings=[];
  const cell=(i,j)=>i*1000+j;
  function add(p,kind){
    if(!p||!onFootway(p))return;
    const q=daeguPoint(p),index=nodes.length,near=[];
    const i=Math.floor(p.x/18),j=Math.floor(p.z/18);
    for(let x=i-1;x<=i+1;x++)for(let z=j-1;z<=j+1;z++)for(const k of bins.get(cell(x,z))??[]){
      const a=local[k],d=Math.hypot(p.x-a.x,p.z-a.z);
      if(d<=17&&footwayLink(p,a)){
        if(d<4)return k;
        near.push(k);
      }
    }
    const key=cell(i,j);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(index);
    nodes.push([q.x,q.y,near,kind]);local.push(p);for(const k of near)nodes[k][2].push(index);
    return index;
  }
  const zone=p=>cell(Math.floor(p.x/80),Math.floor(p.z/80));
  const neighborhoods=new Set();
  for(const [id,p] of Object.entries(places)){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)neighborhoods.add(zone(p)+cell(i,j));
    for(const [dx,dz] of [[-6,0],[6,0],[0,6],[0,-6]])if(id!=="station")add(footwayAt({x:p.x+dx,z:p.z+dz}));
    const k=add(footwayAt(p),id==="station"?"station":id==="gyodong"?"drink":id==="seomun"?"snack":"photo");
    if(k!=null)landings.push(k);
  }
  for(const road of roads)for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i];
    if(!neighborhoods.has(zone(a))&&!neighborhoods.has(zone(b)))continue;
    const plan=lanePlan(road);
    if(plan&&(plan.layer||/^(motorway|trunk)/.test(plan.highway)))continue;
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
    if(length<.01)continue;
    const n=Math.ceil(length/10);
    for(let j=0;j<=n;j++){
      const x=a.x+dx*j/n,z=a.z+dz*j/n,kind=j%13===3?"rest":undefined;
      if(!plan){add({x,z},kind);continue;}
      for(const side of [-1,1]){
        const offset=side*(plan.width/2+1.17)/length;
        add({x:x-offset*dz,z:z+offset*dx},kind);
      }
    }
  }
  const portals=[];
  for(const k of landings.slice(1)){nodes[0][2].push(k);nodes[k][2].push(0);portals.push([0,k]);}
  // Spread walkers along the two high streets instead of stacking every
  // arrival at the same shop entrance. Keep the existing simulation budget.
  const promenade=[];
  for(const road of roads){
    if(!(road.name==="동성로"&&road.kind==="walk"&&road.points[0].z>180||
      road.name==="동성로6길"&&road.points[0].z>100))continue;
    let step=3,side=1;
    for(let j=1;j<road.points.length;j++){
      const a=road.points[j-1],b=road.points[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
      if(!d)continue;
      for(;step<d;step+=9.7){
        const p={x:a.x+(dx*step+side*1.38*dz)/d,z:a.z+(dz*step-side*1.38*dx)/d};
        const k=add(p,promenade.length%6===2?"photo":undefined);
        if(k!=null&&nodes[k][2].length&&!promenade.includes(k))promenade.push(k);
        side=-side;
      }
      step-=d;
    }
  }
  let shopper=0;
  const homes=Array.from({length:STALL_SITES.daegu.count},(_,i)=>{
    const k=landings[i%landings.length];
    if(promenade.length&&(Math.abs(local[k].x)<75&&Math.abs(local[k].z)<88||
      i>=landings.length*3&&i%4===1))return promenade[shopper++*17%promenade.length];
    const nearby=nodes[k][2].filter(n=>n!==0);
    return i%3&&nearby.length?nearby[(i*5)%nearby.length]:k;
  });
  return {homes,nodes,portals};
}
export const residentStreets=streets();
export default residentStreets;
