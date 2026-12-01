import {gyeongjuPoint} from "./region-coordinates.js";

// Each upper nosing is expressed in its station frame. +Z points down the flight,
// except for the three side-loading stations whose stairs descend towards +X.
// The coaster's local origin and yaw are the frame of the train at dispatch.
export const drakenStationYaw=-.02831833217;
const stations={
  wheel:{yaw:-.26,top:[6,3.8],side:true,width:2.22,height:1.30,steps:7,tread:.36,landing:2.90,paint:0xc6aa85,metal:0xaa854a},
  viking:{yaw:-.76,top:[4.16,1.48],side:true,width:2.10,height:1.01,steps:6,tread:.36,landing:1.09,paint:0xa47950,metal:0x665754},
  bumper:{yaw:1.18,flat:[0,11.8]},
  coaster:{yaw:drakenStationYaw,origin:[-31,35],top:[3.32,4.7],width:2.05,height:3.05,steps:17,tread:.35,landing:2.10,paint:0xb79772,metal:0xc69051},
  krake:{top:[0,8.50],width:3.3,height:.945,steps:5,tread:.38,landing:1.15,paint:0xc7b78f,metal:0x526169},
  cups:{top:[0,9.39],width:3.30,height:.73,steps:4,tread:.36,landing:1.12,bridge:true,paint:0xcabb96,metal:0x709a88},
  splash:{top:[0,19.80],width:4.3,height:1.10,steps:6,tread:.38,landing:1.80,paint:0xc7b78f,metal:0x436667},
  carousel:{top:[0,9.00],width:3.36,height:.895,steps:5,tread:.36,landing:.87,bridge:true,paint:0xc5ab87,metal:0xb89553},
  phaethon:{top:[10,28.10],side:true,width:2.95,height:3.06,steps:17,tread:.36,landing:2.25,paint:0xc6ac85,metal:0xa98a58}
};

const frames=new WeakMap();
function station(ride){
  if(frames.has(ride))return frames.get(ride);
  const s=stations[ride.id],yaw=s.yaw??Math.atan2(ride.gate.x-ride.x,ride.gate.z-ride.z);
  const x=ride.x+(s.origin?.[0]??0),z=ride.z+(s.origin?.[1]??0),c=Math.cos(yaw),v=Math.sin(yaw);
  const at=(u,w)=>({x:x+c*u+v*w,z:z-v*u+c*w});
  if(s.flat){const f={s,at,base:at(...s.flat)};frames.set(ride,f);return f;}
  const upper=at(...s.top),heading=yaw+(s.side?Math.PI/2:0);
  const fromTop=d=>({x:upper.x+Math.sin(heading)*d,z:upper.z+Math.cos(heading)*d});
  const result={s,at,heading,upper,fromTop,run:s.steps*s.tread,base:fromTop(s.steps*s.tread)};
  frames.set(ride,result);return result;
}

export function parkStationRoute(ride){
  const {s,base,upper,fromTop}=station(ride);
  if(s.flat)return [{...gyeongjuPoint(base),height:0,halfWidth:.92}];
  const halfWidth=s.width/2-.27;
  return [[base,0],[upper,s.height],[fromTop(-s.landing),s.height]].map(([p,height])=>
    ({...gyeongjuPoint(p),height,halfWidth}));
}

export function parkStationApproach(ride){
  const {s,at,base,fromTop,run}=station(ride);
  const points=[ride.gate];
  if(ride.id==="phaethon"){
    // The station façade is close to the gate. Turn outside its end column, then
    // enter the stairs from their foot without passing beneath an upper tread.
    points.push(at(0,30.9),at(18.3,30.9),at(18.3,28.1));
  }else if(ride.id==="viking"||ride.id==="wheel"||ride.id==="coaster"){
    const dx=ride.x-ride.gate.x,dz=ride.z-ride.gate.z,len=Math.hypot(dx,dz);
    points.push({x:ride.gate.x+dx/len*5.9,z:ride.gate.z+dz/len*5.9});
    // Pass in front of the wheel's diagonal support and its concrete footing.
    if(ride.id==="wheel")points.push(at(9.10,7.45),at(9.10,3.80));
    else points.push(fromTop(run+2.25));
  }
  points.push(base);
  return points;
}

export function belowParkStation(ride,p,height){
  const {s,base,upper,heading,run}=station(ride);
  if(s.flat||Math.abs(p.x-base.x)>13||Math.abs(p.z-base.z)>13)return false;
  const dx=p.x-upper.x,dz=p.z-upper.z,c=Math.cos(heading),v=Math.sin(heading);
  const side=dx*c-dz*v,along=dx*v+dz*c;
  if(Math.abs(side)>s.width/2+.08||along>run||along< -s.landing-.18)return false;
  return height<.10+s.height*(1-Math.max(0,along)/run);
}

export function parkEntryRailBays(ride,side){return ride.id==="phaethon"&&side>0?1:3;}
export function parkEntryRailSolid(ride,p,height){
  const dx=p.x-ride.gate.x,dz=p.z-ride.gate.z;
  if(height>3.57||Math.abs(dx)>6.3||Math.abs(dz)>6.3)return false;
  const vx=ride.gate.x-ride.x,vz=ride.gate.z-ride.z,length=Math.hypot(vx,vz);
  const u=(dx*vz-dz*vx)/length,v=(dx*vx+dz*vz)/length;
  const rail=Math.abs(Math.abs(u)-3.18);
  if(rail<.44&&Math.abs(v)<.49)return true;
  return height<1.10&&rail<.24&&v<.09&&v> -1.55*parkEntryRailBays(ride,Math.sign(u))-.09;
}

// Draw exactly the treads used to define the walking surface. Centred risers
// keep feet within half a step of the smooth walking plane during ascent.
export function addParkStationStairs(T,root,kit,rides){
  const stone=new T.BoxGeometry(),up=new T.Vector3(0,1,0),transform=new T.Object3D(),tint=new T.Color();
  const finish=new T.MeshStandardMaterial({roughness:.83});
  for(const ride of rides){
    const {s,base,upper,heading,run}=station(ride),paint=s.paint??0xcfb997;
    if(s.flat){
      const deck=kit.box(paint,base.x,.047,base.z,2.5,.094,1.40,root);deck.rotation.y=s.yaw;
      continue;
    }
    const group=new T.Group();group.name=ride.name+" 탑승 계단";group.position.set(upper.x,0,upper.z);group.rotation.y=heading;root.add(group);
    const boxes=[];
    function part(x,y,z,w,h,d,color,tilt=0){
      boxes.push([x,y,z,w,h,d,color,tilt]);
    }
    const rise=s.height/s.steps;
    for(let i=0;i<s.steps;i++){
      const height=rise*(i+.5),z=run-(i+.5)*s.tread;
      part(0,height/2,z,s.width,height,s.tread+.002,i%2?paint:tint.setHex(paint).multiplyScalar(.93).getHex());
      part(0,height+.002,z+s.tread*.35,s.width-.11,.006,.040,0xe4cd9c);
    }
    if(s.bridge)part(0,s.height/2,-s.landing*.59,s.width,s.height,s.landing*1.18,paint);
    for(const side of [-1,1]){
      const x=side*(s.width/2-.095),count=Math.ceil(run/1.5);
      for(let i=0;i<=count;i++){
        const f=i/count,z=s.tread*.32+f*(run-s.tread*.64);
        part(x,s.height*(1-z/run)+.48,z,.074,.96,.074,s.metal);
      }
      for(const y of [.48,.94]){
        const start=new T.Vector3(x,s.height+y,0),end=new T.Vector3(x,y,run);
        const v=end.sub(start);
        part(x,s.height/2+y,run/2,.087,v.length(),.087,s.metal,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
      }
      if(s.bridge){
        part(x,s.height+.47,-s.landing,.073,.94,.073,s.metal);
        part(x,s.height+.94,-s.landing/2,.083,.083,s.landing,s.metal);
      }
    }
    const mesh=new T.InstancedMesh(stone,finish,boxes.length);
    boxes.forEach(([x,y,z,w,h,d,color,rotation],i)=>{
      transform.position.set(x,y,z);transform.scale.set(w,h,d);
      if(rotation)transform.quaternion.copy(rotation);else transform.quaternion.identity();
      transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);mesh.setColorAt(i,tint.setHex(color));
    });
    mesh.computeBoundingSphere();mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
}
