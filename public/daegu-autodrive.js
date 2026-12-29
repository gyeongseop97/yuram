import {localDaegu} from "./region-coordinates.js";
import {carFits,drivingHeight} from "./daegu-car-motion.js";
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
    let i=link;while(i>0&&at[i]>m)i--;
    while(i+1<end&&at[i+1]<m)i++;
    const a=points[i],b=points[i+1],t=Math.min(1,(m-at[i])/(at[i+1]-at[i]||1));
    return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)};
  }
  // Precompute a braking envelope instead of capping every straight
  // at city speed. Short links do not trigger repeated brake taps.
  const length=at[end],curveSpeed=new Float32Array(Math.ceil(length/3)+1);
  const start=link;
  for(let j=0;j<curveSpeed.length;j++){
    const d=j*3;
    while(link+1<end&&at[link+1]<d)link++;
    const a=sample(Math.max(0,d-5)),b=sample(d),q=sample(d+5);
    const x=b.x-a.x,z=b.z-a.z,u=q.x-b.x,v=q.z-b.z;
    const bend=Math.abs(Math.atan2(x*v-z*u,x*u+z*v));
    curveSpeed[j]=34/Math.max(.0001,bend);
  }
  link=start;
  curveSpeed[curveSpeed.length-1]=0;
  for(let j=curveSpeed.length-2;j>=0;j--)curveSpeed[j]=Math.min(curveSpeed[j],curveSpeed[j+1]+34);
  let lane=0,hold=0,chosen=0,reversing,attempts=0,lastBlock=-100;
  return (car,traffic=[],dt=1/60)=>{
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
    const gaze=Math.max(4.4,Math.min(36,2.9+v*.46));
    const a=sample(pos),b=sample(pos+gaze);
    const heading=Math.atan2(b.x-a.x,a.z-b.z),cos=Math.cos(heading),sin=Math.sin(heading);
    const roadX=car.x-a.x,roadZ=car.z-a.z;
    const lateral=roadX*cos+roadZ*sin;
    const look=Math.min(260,Math.max(38,12+v*1.8+v*v/12));
    const nearby=[];
    let lead,clearance=Infinity;
    for(const q of traffic){
      if(q.ownVehicle||q.onBump||Math.abs(q.h-car.h)>2.25)continue;
      const x=q.x-car.x,z=q.z-car.z;
      const forward=x*sin-z*cos,across=x*cos+z*sin+lateral;
      if(forward< -12||forward>look||Math.abs(across)>10)continue;
      const speed=(q.vx||0)*sin-(q.vz||0)*cos;
      const margin=(spec.width+(q.spec?.width??1.9))*.5+.34;
      const offset=across+Math.min(1.4,Math.max(0,forward/Math.max(1,v-speed)))*((q.vx||0)*cos+(q.vz||0)*sin);
      const obstacle={forward,across,offset,margin,speed,q};
      nearby.push(obstacle);
      if(forward<=0||forward>=clearance||Math.abs(offset)>=margin||speed>v+3)continue;
      lead=obstacle;clearance=forward;
    }
    hold=Math.max(0,hold-dt);
    // Keep the selected passing side until the rear bumper clears.
    const clearSide=target=>{
      if(nearby.some(o=>o.forward<Math.max(26,v*1.4)&&Math.abs(o.offset-target)<o.margin))return false;
      for(const distance of [4,Math.min(16,clearance),Math.min(42,clearance+5)]){
        const p=sample(pos+distance),x=p.x+cos*target,z=p.z+sin*target;
        if(!carFits({x,z,heading:heading*180/Math.PI,spec,h:drivingHeight(x,z,car.h)}))return false;
      }
      return true;
    };
    if(lead&&!lead.q.pedestrian&&clearance<Math.max(24,(v-lead.speed)*2.2)&&(!hold||Math.abs(chosen-lead.offset)<lead.margin)){
      const right=lead.offset+lead.margin+.59,left=lead.offset-lead.margin-.59;
      const offsets=lead.speed<0||lead.offset<=0?[right,left]:[left,right];
      const free=offsets.find(n=>Math.abs(n)<4.25&&clearSide(n));
      if(free!=null){chosen=free;hold=1.25;}
    }
    if(!hold&&chosen&&nearby.some(o=>o.forward>=-6&&o.forward<10&&Math.abs(o.offset)<o.margin))hold=.3;
    if(!hold||left<5)chosen=0;
    lane+=(chosen-lane)*(-Math.expm1(-dt*5));
    const dx=b.x-car.x+cos*lane,dz=b.z-car.z+sin*lane,side=dx*c+dz*s;
    const behind=dx*s-dz*c<-.5&&left>3;
    const curve=2*side/Math.max(6,dx*dx+dz*dz);
    const lock=Math.atan2(.68*spec.axle,.996*spec.axle+.073*v*v);
    const turn=behind?(side<0?-1:1):Math.max(-1,Math.min(1,Math.atan(spec.axle*curve)/lock));
    // Check the swept nose before turning out of a narrow parking bay.
    // Use a short three-point turn if there isn't room for a full U-turn.
    if(reversing){
      const d=Math.hypot(car.x-reversing.x,car.z-reversing.z);
      if(d>2.7||car.hit&&car.speed<0||nearby.some(o=>o.forward<0&&o.forward>-6&&Math.abs(o.across-lateral)<o.margin))
        reversing.stop=true;
      if(!reversing.stop)return {turn:reversing.turn,pedal:car.speed< -3?0:-1,brake:car.speed>0};
      if(Math.abs(car.speed)>.05)return {turn:0,pedal:0,brake:true};
      reversing=null;
    }
    if(v<8&&Math.abs(turn)>.26&&left>4){
      const dist=1.05+v*.21,yaw=turn*.56*dist/spec.axle;
      const x=car.x+Math.sin(angle+yaw/2)*dist,z=car.z-Math.cos(angle+yaw/2)*dist;
      if(!carFits({x,z,heading:car.heading+yaw*180/Math.PI,spec,h:car.h})){
        if(Math.abs(lastBlock-pos)>12)attempts=0;
        lastBlock=pos;
        if(++attempts>4)return {reason:"회전 공간이 부족해요."};
        reversing={x:car.x,z:car.z,turn:-Math.sign(turn)};
        return {turn:0,pedal:0,brake:true};
      }
    }
    const atSpeed=Math.min(curveSpeed.length-1,Math.floor((pos+v*.25)/3));
    let limit=Math.min(spec.kph/3.6,Math.sqrt(10*Math.max(0,left-1)),
      Math.sqrt(curveSpeed[atSpeed]),Math.sqrt(7.4/(Math.abs(curve)+.0001)));
    if(behind)limit=Math.min(limit,4.5);
    for(const o of nearby){
      if(o.forward<=0)continue;
      const crossing=Math.abs(o.offset-chosen)<o.margin;
      const immediate=o.forward<Math.max(7,v*.38+4)&&Math.abs(o.across-lateral)<o.margin;
      if(!crossing&&!immediate)continue;
      // Match a slower vehicle, never brake merely for opposing traffic
      // on a different lane. A pedestrian always keeps a stopping gap.
      const gap=o.forward-(o.q.pedestrian?5:6.2);
      const target=Math.max(0,o.speed);
      limit=Math.min(limit,Math.sqrt(target*target+12*Math.max(0,gap)));
    }
    const brake=limit<.4||v>limit+.95;
    return {turn,brake,pedal:brake?0:Math.max(0,Math.min(1,.17+(limit-v)*.41))};
  };
}
