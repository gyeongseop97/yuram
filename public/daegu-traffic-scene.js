import {weatherFinish} from "./street-finish.js";
import * as T from "three";
import {driverLod} from "./daegu-driver-lod.js";
import {footBathSeatBase,walkerSeed} from "./walker-model.js";
import {handwheel} from "./daegu-car.js";
import {daeguPoint} from "./region-coordinates.js";
import {profile} from "./model-profiles.js";
import {parts} from "./travel-parts.js";
import {addUnderbody} from "./daegu-car-model.js";
import {suspension} from "./daegu-car-road.js";

// The traffic stream has its own compact, local-space meshes. Positive Z
// points forward like the rental models. The taxi reuses the saloon shell.
import {styles} from "./daegu-traffic.js";
import {rollAngle,rollDuration,rollLift} from "./daegu-roll.js";
import {sheen} from "./finish.js";
const paints=[0xe4e5df,0x45525a,0xbcc2c0,0x39546e,0x973e39,0x33403e,0xbdd6dc,0xf8f5ec,0x716b69,0x282e3a];
const dark=0x202731,metal=0xa5b5bb,rubber=0x24272c,white=0xffffff;
const tyre=.303;
const box=new T.BoxGeometry();
const sides=[-1,1];

function shell({width,length,axle,top,rear,back,nose}){
  const body=parts(T),trim=parts(T),windows=parts(T),end=length*.5,base=.897;
  const loft=(kit,lines,color)=>kit.add(profile(T,lines,{sides:16,power:.245}),color);
  loft(body,[[.216,.786,end-.106],[.355,.856,end],[.627,.876,end-.015],
    [.783,.859,end-.071],[base,.802,end-.195]],white);
  // Dark lower sill, glass shoulders, roof, swept front and rear pillars.
  loft(trim,[[.174,.793,end-.11],[.238,.823,end-.083]],dark);
  addUnderbody(trim,width*.5,axle*.5,.174);
  const cap=.402,h=top-base-.07;
  const row=(y,w,a,b)=>[y,w,(b-a)*.5,0,(a+b)*.5];
  loft(windows,[row(base-.024,.813,rear,nose),row(base+.058,.804,rear+.026,nose-.04),
    row(top-.058,.673,back,cap)],0x354d5b);
  loft(body,[row(top-.078,.689,back-.033,cap+.033),row(top-.015,.657,back,cap),
    row(top,.557,back+.107,cap-.118)],white);
  trim.add(box,dark,0,.524,end-.008,.862,.226,.052);
  trim.add(box,metal,0,.633,end+.016,.888,.027,.028);
  trim.add(box,dark,0,.326,end-.053,1.29,.092,.108);
  trim.add(box,dark,0,.314,-end+.042,1.293,.078,.081);
  for(const s of sides){
    trim.add(box,0xfaf5da,s*.554,.633,end-.041,.252,.096,.062,0,s*.068);
    trim.add(box,0xf3b84e,s*.723,.631,end-.091,.163,.077,.044,0,s*.821);
    trim.add(box,dark,s*.749,base+h*.5,-.24,.054,h+.008,.067,0,0,s*.171);
    trim.add(box,dark,s*.893,.912,nose-.267,.199,.087,.118);
    trim.add(box,dark,s*.85,.245,0,.027,.067,1.651);
    trim.add(box,metal,s*.861,.72,.004,.035,.028,.14);
    trim.add(box,metal,s*.861,.72,-.963,.035,.028,.14);
    for(const [a,b] of [[rear,back],[nose,cap]]){
      body.add(box,white,s*.693,base+h*.5,(a+b)*.442,.083,Math.hypot(h,(a-b)*.896),.059,
        Math.atan2((b-a)*.896,h),0,s*.219);
    }
    trim.add(box,0xe1e8e1,0,.456,s*(end+.012),.426,.112,.029);
  }
  // A rear bench and parcel shelf prevent the road showing through the cabin.
  const bench=Math.max(rear+.33,back+.07);
  trim.add(box,0x24323c,0,.904,bench,1.265,.35,.124,-.13);
  trim.add(box,0x344550,0,.891,(bench+rear)*.5,1.33,.052,bench-rear);
  for(const sign of sides)trim.add(box,0x344550,sign*.38,1.108,bench-.045,.257,.125,.092);
  // Low backs leave the windscreen clear for the driver.
  for(const sign of sides){
    trim.add(box,0x283744,sign*.355,base+.045,-.21,.48,.39,.127,-.12);
    trim.add(box,0x435464,sign*.355,base+.26,-.238,.28,.148,.114);
  }
  trim.add(box,dark,0,.898,.697,1.43,.09,.24);
  trim.add(new T.TorusGeometry(.15,.022,5,14),dark,.355,top>1.6?1.061:.923,.453,1,1,1,-.22);
  return [body.finish(),trim.finish(),windows.finish()];
}

function axle(){
  const wheels=parts(T);
  const wheel=profile(T,[[-.094,.253],[-.071,tyre],[.071,tyre],[.094,.266]],{axis:"x",sides:12});
  const rim=new T.CylinderGeometry(.183,.183,.014,10);
  for(const s of sides){
    wheels.add(wheel,rubber,s*.797);
    wheels.add(rim,0x55616a,s*.89,0,0,1,1,1,0,0,Math.PI*.5);
    for(let k=0;k<3;k++)wheels.add(box,metal,s*.9,0,0,.013,.316,.043,k*Math.PI/3);
  }
  return wheels.finish();
}

function taxiSign(){
  const sign=parts(T);
  sign.add(box,dark,0,1.467,-.081,.477,.049,.222);
  sign.add(box,0xfcbe37,0,1.539,-.081,.382,.117,.16);
  sign.add(box,0x1f5244,0,1.537,.002,.21,.048,.018);
  return sign.finish();
}

function brakes(){
  const lamp=parts(T);
  for(const s of sides){
    lamp.add(box,white,s*.519,0,.039,.318,.103,.061,0,-s*.063);
    lamp.add(box,white,s*.727,0,.095,.173,.085,.048,0,-s*.831);
  }
  lamp.add(box,white,0,.179,.089,.317,.033,.048);
  return lamp.finish();
}

export function buildTraffic(group,shadows,walkers){
  const lit=new T.MeshLambertMaterial({vertexColors:true});
  // 차체 도장과 유리·몰딩에는 그날의 하늘이 비친다.
  const lacquer=sheen(new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.2}),{strength:1,front:.1});
  weatherFinish(lacquer);
  const fittings=sheen(new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.12}),{strength:.85,front:.07});
  const bulbs=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const sets=[];
  // Batches grow only when a denser street comes into view. No arbitrary
  // truncation, and no replacement mesh allocation in steady traffic.
  function batch(geometry,material,coloured=false,role){
    let mesh,size=0;
    function reserve(n){
      if(size>=n)return;
      size=Math.max(8,2**Math.ceil(Math.log2(n)));
      const next=new T.InstancedMesh(geometry,material,size);
      next.instanceMatrix.setUsage(T.DynamicDrawUsage);
      next.name="대구 도로 교통";
      if(role)next.userData.trafficPart=role;
      next.frustumCulled=false;
      // Instances move every frame. Use their current contact shadows
      // instead of baking obsolete silhouettes into the city sun map.
      next.receiveShadow=material!==bulbs;
      if(coloured){
        next.setColorAt(0,color);
        next.instanceColor.setUsage(T.DynamicDrawUsage);
      }
      next.count=mesh?.count??0;
      if(mesh){
        next.instanceMatrix.array.set(mesh.instanceMatrix.array);
        if(coloured)next.instanceColor.array.set(mesh.instanceColor.array);
        mesh.removeFromParent();mesh.dispose();
      }
      group.add(next);mesh=next;
    }
    sets.push({clear(){if(mesh)mesh.count=0;},finish(){
      if(!mesh)return;
      mesh.visible=mesh.count>0;
      if(!mesh.visible)return;
      mesh.instanceMatrix.needsUpdate=true;
      if(coloured)mesh.instanceColor.needsUpdate=true;
    }});
    return (m,c)=>{
      reserve((mesh?.count??0)+1);
      const i=mesh.count++;
      mesh.setMatrixAt(i,m);
      if(coloured)mesh.setColorAt(i,color.setHex(c));
    };
  }
  const color=new T.Color(),car=new T.Object3D(),part=new T.Matrix4();
  const glass=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.26,depthWrite:false,shininess:60});
  const models=styles.map(style=>{
    const [body,trim,windows]=shell(style);
    return {paint:batch(body,lacquer,true),details:batch(trim,fittings),glass:batch(windows,glass,false,"windows")};
  });
  const compact=driverLod(batch,lit);
  const wheels=batch(axle(),lit),taxi=batch(taxiSign(),lit),lights=batch(brakes(),bulbs,true);
  const tracked=new Map();
  let frame=0;
  const actors=new Map(),pool=[],grips=[new T.Vector3(),new T.Vector3()],mount=new T.Object3D();
  function driver(v,base,time,dist){
    const data=v.motorist;
    let actor=actors.get(v.id);
    if(!actor){
      const model=pool.pop()??walkers.create(data.coat,null,null,data.id);
      actor={model,stamp:-Infinity};
      actors.set(v.id,actor);group.add(model.group);
      model.group.visible=true;model.seatBlend=v.walk?0:1;
    }
    const m=actor.model;
    if(actor.person!==data.id){
      actor.person=data.id;actor.stamp=-Infinity;
      m.offset=walkerSeed(data.id);m.baseDye=data.coat;
      m.group.name="운전자 "+data.id;
    }
    const walk=v.walk,chair={x:.355,y:v.type===1?.643:.505,z:.065};
    if(time<actor.stamp||time-actor.stamp>=(walk||dist<10**2?32:105)){
      const delta=Math.min(.16,Math.max(.001,(time-actor.stamp)*.001));
      actor.stamp=time;
      const roll=(v.turn||0)*handwheel.ratio;
      grips.forEach((point,i)=>{
        const r=(i?1:-1)*handwheel.radius;
        point.set(r*Math.cos(roll),handwheel.height-footBathSeatBase(0)+r*Math.sin(roll)*.97,handwheel.depth+r*Math.sin(roll)*.24);
      });
      const seat=walk?null:{...daeguPoint(v),heading:v.heading,chair,driver:true,steer:v.turn||0,base:footBathSeatBase(base+chair.y)};
      const look=v.motorist.action==="signal"?Math.sin(time*.0012)*.35:0;
      walkers.update(m,{...data,...daeguPoint(walk??v),heading:walk?.heading??v.heading,stepping:!!walk?.moving,running:false},
        {now:time,clock:time,delta,floor:walk?.h??base,seat,turnEase:1,look,steeringGrips:walk?null:grips});
      walkers.setDistant?.(m,dist>14**2);
      if(m.plushBack)m.plushBack.visible=false;
    }
    mount.position.set(chair.x,footBathSeatBase(chair.y),chair.z).applyMatrix4(car.matrix);
    m.group.position.copy(mount.position);m.group.quaternion.copy(car.quaternion);
    if(walk){
      mount.position.set(walk.x,walk.h,walk.z);mount.rotation.set(0,Math.PI-walk.heading*Math.PI/180,0);
      m.group.position.lerp(mount.position,walk.progress);m.group.quaternion.slerp(mount.quaternion,walk.progress);
    }
  }
  return (vehicles,camera,time,quality="high",night=0)=>{
    frame++;
    bulbs.color.setScalar(1+night*3.2);
    for(const batch of sets)batch.clear();
    const eye=camera.position;
    // Only articulated rigs compete for a slot. Every other driver stays
    // visible in the same seat, including in low quality and reflections.
    const near=walkers?vehicles.filter(v=>v.motorist&&((v.x-eye.x)**2+(v.z-eye.z)**2<(quality==="low"?14:29)**2||v.walk&&(v.x-eye.x)**2+(v.z-eye.z)**2<48**2)):[];
    const score=v=>(v.x-eye.x)**2+(v.z-eye.z)**2-(actors.has(v.id)?20:0)-(v.walk?2400:0);
    near.sort((a,b)=>score(a)-score(b));
    const chosen=new Set(near.slice(0,quality==="low"?2:quality==="medium"?3:5).map(v=>v.id));
    for(const [id,actor] of actors)if(!chosen.has(id)){
      actor.model.group.removeFromParent();pool.push(actor.model);actors.delete(id);
    }
    for(const vehicle of vehicles){
      const {id,x,z,h,heading,braking,cab,type,paintIndex}=vehicle;
      const rolling=vehicle.rollAt!=null&&time<vehicle.rollAt+rollDuration;
      if(!rolling&&(x-eye.x)**2+(z-eye.z)**2>140**2)continue;
      let p=tracked.get(id);
      if(!p){
        p={cab,type,paint:cab?0xe2e5e2:paints[paintIndex%paints.length],x,z,h,spin:0,pitch:0};
        tracked.set(id,p);
      }
      const spec=styles[p.type],shape=models[p.type];
      const theta=heading*Math.PI/180;
      // Keep the contact samples local to nearby cars. Distant traffic
      // already follows the surface at its centre point.
      const axle=!rolling&&(x-eye.x)**2+(z-eye.z)**2<58**2?suspension(x,z,heading,spec,h):null;
      const base=h+(axle?.heave??0);
      // Infer grade from actual travelled height, including bridges, without
      // an extra set of four terrain probes per vehicle per frame.
      const s=Math.sin(theta),c=Math.cos(theta),step=(x-p.x)*s-(z-p.z)*c;
      if(Math.abs(step)>.001){
        const slope=Math.max(-.19,Math.min(.19,-Math.atan((base-p.h)/step)));
        p.pitch+=Math.min(1,Math.abs(step)*.69)*(slope-p.pitch);
        p.spin=(p.spin+step/tyre)%(2*Math.PI);
      }
      p.x=x;p.z=z;p.h=base;p.frame=frame;
      // Keep the centre of the cabin over its collision footprint when the
      // shell rolls onto a side. Wheels, sign, lights and trim share this pose.
      const angle=rolling?rollAngle(vehicle,time):0;
      shadows?.add(p,x,z,heading,h,spec,angle);
      const offset=angle?Math.sin(angle)*spec.top*.5:0;
      car.position.set(x-offset*c,base+.012+rollLift(angle,spec.width),z-offset*s);
      car.rotation.set(p.pitch,Math.PI-theta,angle+(axle?.bank??0),"YXZ");
      car.updateMatrix();
      shape.paint(car.matrix,p.paint);
      shape.details(car.matrix);
      shape.glass(car.matrix);
      if(chosen.has(id))driver(vehicle,base,time,(x-eye.x)**2+(z-eye.z)**2);
      else if(vehicle.motorist)compact(vehicle,car,time);
      if(p.cab)taxi(car.matrix);
      for(const s of sides){
        part.makeRotationX(p.spin).setPosition(0,tyre,s*spec.axle*.5);
        wheels(part.premultiply(car.matrix));
      }
      if(night>.16&&!vehicle.walk){
        // Front lamps and mirrors use the same body transform and light batch.
        part.makeRotationY(Math.PI).setPosition(0,.638,spec.length*.5);
        lights(part.premultiply(car.matrix),0xffefd1);
      }
      part.makeTranslation(0,.642,-spec.length*.5);
      lights(part.premultiply(car.matrix),vehicle.walk?0x511b1c:braking?0xff5023:night>.4?0xe52b1d:0x9e1c26);
    }
    for(const [id,p] of tracked)if(p.frame!==frame)tracked.delete(id);
    for(const batch of sets)batch.finish();
  };
}
