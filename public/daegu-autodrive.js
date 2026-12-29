import {localDaegu} from "./region-coordinates.js";
import {carSpec} from "./daegu-car.js";

// Pure pursuit on the actual navigation polyline. Reproject only on
// adjacent links each step so an overpass cannot skip the next bend.
export function autopilot(path,index=0){
  const points=path.map(localDaegu),end=points.length-1;
  if(end<1)return null;
  const at=[0];
  for(let i=1;i<=end;i++)at.push(at[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
  let link=Math.max(0,Math.min(end-1,index));
  function sample(m){
    let i=link;
    while(i+1<end&&at[i+1]<m)i++;
    const a=points[i],b=points[i+1],t=Math.min(1,(m-at[i])/(at[i+1]-at[i]||1));
    return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)};
  }
  return (car,traffic=[])=>{
    let best=Infinity,pos=0,next=link;
    for(let i=Math.max(0,link-2);i<Math.min(end,link+18);i++){
      const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,len=at[i+1]-at[i];
      const t=Math.max(0,Math.min(1,((car.x-a.x)*dx+(car.z-a.z)*dz)/(len*len||1)));
      const d=(a.x+t*dx-car.x)**2+(a.z+t*dz-car.z)**2;
      if(d<best){best=d;next=i;pos=at[i]+len*t;}
    }
    link=next;
    const left=at[end]-pos,v=Math.max(0,car.speed),spec=carSpec(car.model);
    if(best>16**2)return {reason:"경로에서 벗어났어요."};
    if(left<1.5&&v<.4)return {reason:"목적지에 도착했어요."};
    const angle=car.heading*Math.PI/180,s=Math.sin(angle),c=Math.cos(angle);
    const ahead=sample(pos+Math.max(4.2,Math.min(12,3.2+v*.51)));
    const dx=ahead.x-car.x,dz=ahead.z-car.z,side=dx*c+dz*s;
    if(dx*s-dz*c<-.5&&left>3)return {reason:"먼저 차를 경로 방향으로 돌려 주세요."};
    const curve=2*side/Math.max(6,dx*dx+dz*dz);
    const lock=Math.atan2(.68*spec.axle,.996*spec.axle+.073*v*v);
    const turn=Math.max(-1,Math.min(1,Math.atan(spec.axle*curve)/lock));
    // Plan braking distance before corners, the destination and slower cars.
    let limit=Math.min(19,Math.sqrt(9*Math.max(0,left-1)),Math.sqrt(4.4/(Math.abs(curve)+.001)));
    let a=sample(pos),b=sample(pos+4);
    for(let d=8;d<=56&&d<left+4;d+=4){
      const q=sample(pos+d),ux=b.x-a.x,uz=b.z-a.z,vx=q.x-b.x,vz=q.z-b.z;
      const bend=Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz));
      limit=Math.min(limit,Math.sqrt(16/Math.max(.01,bend)+8*Math.max(0,d-10)));
      a=b;b=q;
    }
    for(const q of traffic){
      if(q.ownVehicle||Math.abs(q.h-car.h)>2)continue;
      const x=q.x-car.x,z=q.z-car.z,forward=x*s-z*c;
      if(forward<.5||forward>50||Math.abs(x*c+z*s)>2.15)continue;
      limit=Math.min(limit,Math.sqrt(8*Math.max(0,forward-6.7)));
    }
    const brake=limit<.4||v>limit+.7;
    return {turn,brake,pedal:brake?0:Math.max(0,Math.min(1,.16+(limit-v)*.31))};
  };
}
