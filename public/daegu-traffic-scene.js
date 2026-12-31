import {serviceFleet} from "./daegu-service-fleet.js";
import {weatherFinish} from "./street-finish.js";
import * as T from "three";
import {waterLight} from "./water-shader.js";
import {driverLod} from "./daegu-driver-lod.js";
import {residentAppearance} from "./resident-appearance.js";
import {taxiGuest,taxiBlush} from "./resident-taxi.js";
import {footBathSeatBase,walkerSeed} from "./walker-model.js";
import {handwheel,indicatorPhase} from "./daegu-car.js";
import {daeguPoint} from "./region-coordinates.js";
import {profile} from "./model-profiles.js";
import {parts} from "./travel-parts.js";
import {trafficGeometry} from "./daegu-traffic-geometry.js";
import {suspension} from "./daegu-car-road.js";


import {rollAngle,rollDuration,rollLift} from "./daegu-roll.js";
import {sheen} from "./finish.js";
const paints=[0xf4f5ef,0x40566a,0xcbd2d0,0x2c477a,0xb32d28,0x1c4d46,0x98cfdd,0xfff8e9,0x7c6962,0x202537,
  0xe28a32,0x75866c,0x591e35,0xb2a0cc,0x626876,0xefe9d1,0x303238,0xa9b5b6,0xeceff3,0x31595d];
const dark=0x202731,rubber=0x1b1e22,tyre=.303;
const box=new T.BoxGeometry();
const sides=[-1,1];

function wheel(style){
  const wheels=parts(T);
  const rubberBand=profile(T,[[-.096,.24],[-.086,tyre],[.086,tyre],[.096,.244]],{axis:"x",sides:16});
  wheels.add(rubberBand,rubber);
  // The disc hides the barrel. Reuse a few lightweight wheel faces for
  // nearby cars and a single silhouette for distant ones.
  const r=style?.217:.19;
  wheels.add(new T.CircleGeometry(r,16),0x202731,.1,0,0,1,1,1,0,Math.PI*.5);
  const count=[6,9,5,6][style];
  const geometry=new T.PlaneGeometry(r*.86,style===1?.052:style===3?.066:.019);
  geometry.rotateY(Math.PI*.5);
  for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count;
    for(const shift of style===2?[-.105,.105]:[0]){
      const angle=a+shift;
      wheels.add(geometry,style===3?0xbfa382:0xbfc9d1,.108,-r*.523*Math.sin(angle),r*.523*Math.cos(angle),
        1,1,1,angle+shift+(style===1?.21:0));
    }
  }
  wheels.add(new T.CircleGeometry(.046,10),0x525f67,.112,0,0,1,1,1,0,Math.PI*.5);
  return wheels.finish();
}

function taxiSign(){
  const sign=parts(T);
  sign.add(box,dark,0,1.467,-.081,.477,.049,.222);
  sign.add(box,0xfcbe37,0,1.539,-.081,.382,.117,.16);
  sign.add(box,0x1f5244,0,1.537,.002,.21,.048,.018);
  return sign.finish();
}

export function buildTraffic(group,shadows,walkers){
  const lit=new T.MeshLambertMaterial({vertexColors:true});
  // 차체 도장과 유리·몰딩에는 그날의 하늘이 비친다.
  const lacquer=sheen(new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.2}),{strength:1,front:.1});
  weatherFinish(lacquer);
  const nightLight={value:0},finish=lacquer.onBeforeCompile,key=lacquer.customProgramCacheKey();
  lacquer.customProgramCacheKey=()=>key+"-traffic-panels-turn";
  lacquer.onBeforeCompile=function(shader,renderer){
    finish.call(this,shader,renderer);
    shader.uniforms.roadNight=nightLight;
    // Local +X is the left side of a vehicle looking along +Z. Illuminate
    // the actual outboard lens on each model, including distant variants.
    shader.vertexShader="attribute float panel; attribute vec2 brakeLamp; varying vec3 lamps;\n"+shader.vertexShader.replace(
      "#include <color_vertex>",`vColor=color*mix(instanceColor,vec3(1.),step(.5,panel));
       float activeSide=float(brakeLamp.y==3. || brakeLamp.y==(position.x>0.?1.:2.));
       float amber=panel>1.5?activeSide*smoothstep(.34,.48,abs(position.x)):0.;
       lamps=vec3(float(panel>1.5 && panel<2.5),panel>2.5?brakeLamp.x:0.,amber);
       if(panel>2.5)vColor*=vec3(.38,.008,.003);
       vColor=mix(vColor,vec3(.72,.16,.004),amber);`);
    shader.fragmentShader="uniform float roadNight; varying vec3 lamps;\n"+shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",`#include <emissivemap_fragment>
       vec3 ordinary=lamps.x*vec3(1.,.93,.76)*(.31+roadNight*2.8)
        +lamps.y*vec3(1.,.036,.01)*(1.+roadNight);
       totalEmissiveRadiance+=mix(ordinary,vec3(2.45,.617,.009),lamps.z);`);
  };
  const sets=[];
  // Batches grow only when a denser street comes into view. No arbitrary
  // truncation, and no replacement mesh allocation in steady traffic.
  function batch(geometry,material,coloured=false,role){
    let mesh,size=0,brakes;
    if(role==="coachwork"){
      const source=geometry;geometry=new T.BufferGeometry();
      geometry.setIndex(source.index);
      for(const [name,a] of Object.entries(source.attributes))geometry.setAttribute(name,a);
    }
    function reserve(n){
      if(size>=n)return;
      size=Math.max(8,2**Math.ceil(Math.log2(n)));
      if(role==="coachwork"){
        const prev=brakes;
        brakes=new T.InstancedBufferAttribute(new Float32Array(size*2),2).setUsage(T.DynamicDrawUsage);
        if(prev)brakes.array.set(prev.array);
        geometry.setAttribute("brakeLamp",brakes);
      }
      const next=new T.InstancedMesh(geometry,material,size);
      next.instanceMatrix.setUsage(T.DynamicDrawUsage);
      next.name="대구 도로 교통";
      if(role)next.userData.trafficPart=role;
      next.frustumCulled=true;
      // Instances move every frame. Use their current contact shadows
      // instead of baking obsolete silhouettes into the city sun map.
      next.receiveShadow=true;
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
      if(brakes)brakes.needsUpdate=true;
      mesh.computeBoundingSphere();
      mesh.instanceMatrix.needsUpdate=true;
      if(coloured)mesh.instanceColor.needsUpdate=true;
    }});
    return (m,c,brake,signal=0)=>{
      reserve((mesh?.count??0)+1);
      const i=mesh.count++;
      mesh.setMatrixAt(i,m);
      if(brakes)brakes.setXY(i,brake,signal);
      if(coloured)mesh.setColorAt(i,color.setHex(c));
    };
  }
  const color=new T.Color(),car=new T.Object3D(),part=new T.Matrix4();
  lacquer.side=T.DoubleSide;
  const glass=new T.MeshPhongMaterial({color:0x527488,transparent:true,side:T.DoubleSide,opacity:.362,depthWrite:false,shininess:60});
  glass.forceSinglePass=true;
  const models=new Map(),glazing=new Map();
  function coachwork(model,distant){
    const geometry=trafficGeometry(model,distant);
    if(!models.has(geometry)){
      const {body,windows,v}=geometry;
      if(!glazing.has(model))glazing.set(model,batch(windows,glass,false,"windows"));
      models.set(geometry,{v,paint:batch(body,lacquer,true,"coachwork"),glass:glazing.get(model)});
    }
    return models.get(geometry);
  }
  const services=serviceFleet(batch);
  const compact=driverLod(batch,lit);
  const faces=[0,1,2,3].map(style=>batch(wheel(style),lit));
  const faceByModel={evy:1,peak:2,coupe:2,wagon:2,cross:3,gt:2,retro:1,mini:1,sport:3,
    trek:2,shuttle:1,rally:3,apex:3};
  const taxi=batch(taxiSign(),lit),hub=new T.Object3D();
  const tracked=new Map();
  let frame=0;
  const actors=new Map(),pool=[],grips=[new T.Vector3(),new T.Vector3()],mount=new T.Object3D();
  function driver(v,base,time,dist,guest){
    const data=guest??v.motorist;
    let actor=actors.get(v.id);
    if(!actor){
      const model=pool.pop()??walkers.create(data.coat,null,null,data.id);
      actor={model,stamp:-Infinity};
      actors.set(v.id,actor);group.add(model.group);
      model.group.visible=true;model.seatBlend=v.walk?0:1;
    }
    const m=actor.model;m.group.visible=true;
    if(actor.person!==data.id){
      actor.person=data.id;actor.stamp=-Infinity;
      m.offset=walkerSeed(data.id);m.baseDye=data.coat;
      m.group.name=(guest?"택시 승객 ":"운전자 ")+data.id;
    }
    const walk=v.walk,chair={x:guest?-v.spec.seatX:v.spec.seatX,y:v.spec.seatY,z:guest?v.spec.rearZ:v.spec.frontZ};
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
      const flush=guest&&taxiBlush(v)?{blushLevel:2,alcoholGlasses:2,blushUntil:time+60000}:null;
      walkers.update(m,{...data,...flush,...daeguPoint(walk??v),heading:walk?.heading??v.heading,stepping:!!walk?.moving,running:false,tumble:walk?.tumble},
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
  // Instanced meshes share one bounding sphere. Filter their members before
  // filling the GPU buffers, never the shared simulation or collision list.
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),4);
  return (vehicles,camera,time,quality="high",night=0,mirrors=false)=>{
    const cull=camera.isPerspectiveCamera&&!mirrors,mirror=waterLight(T).mirrorPlane.value;
    if(cull){
      camera.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    frame++;
    nightLight.value=night;
    for(const batch of sets)batch.clear();
    const eye=camera.position;
    const litPhase=indicatorPhase(time);
    // Only articulated rigs compete for a slot. Every other driver stays
    // visible in the same seat, including in low quality and reflections.
    const range=quality==="low"?12:quality==="medium"?21:33;
    const distance=v=>(v.x-eye.x)**2+(v.z-eye.z)**2;
    const valid=v=>Number.isInteger(v.motorist?.serial)&&v.motorist.serial>=0&&v.spec?.model;
    const close=vehicles.filter(v=>valid(v)&&distance(v)<(range+3)**2);
    const detailScore=v=>distance(v)-(tracked.get(v.id)?.distant===false?18:0);
    close.sort((a,b)=>detailScore(a)-detailScore(b));
    const detailed=new Set(close.slice(0,quality==="low"?2:quality==="medium"?4:6));
    const near=walkers?vehicles.filter(v=>valid(v)&&v.job!==1&&distance(v)<(v.walk?48:quality==="low"?14:29)**2):[];
    const score=v=>(v.x-eye.x)**2+(v.z-eye.z)**2-(actors.has(v.id)?20:0)-(v.walk?2400:0);
    near.sort((a,b)=>score(a)-score(b));
    const chosen=new Set(near.slice(0,quality==="low"?2:quality==="medium"?3:5).map(v=>v.id));
    for(const [id,actor] of actors)if(!chosen.has(id)){
      actor.model.group.removeFromParent();pool.push(actor.model);actors.delete(id);
    }
    for(const vehicle of vehicles){
      const {id,x,z,h,heading,braking,cab,paintIndex}=vehicle;
      if(!valid(vehicle))continue;
      const rolling=vehicle.rollAt!=null&&time<vehicle.rollAt+rollDuration;
      if(!rolling&&(x-eye.x)**2+(z-eye.z)**2>140**2)continue;
      const spec=vehicle.spec,d2=(x-eye.x)**2+(z-eye.z)**2;
      let p=tracked.get(id);
      if(!p||p.model!==spec.model||p.seed!==paintIndex){
        p={cab,model:spec.model,seed:paintIndex,paint:cab?0xf7f6ed:paints[(paintIndex>>>3)%paints.length],x,z,h,spin:0,pitch:0};
        tracked.set(id,p);
      }
      p.distant=!rolling&&d2>10**2&&(!detailed.has(vehicle)||d2>(range+(p.distant===false?3:0))**2);
      const angle=rolling?rollAngle(vehicle,time):0;
      p.frame=frame;
      if(cull&&!vehicle.walk&&!rolling){
        bounds.center.set(x,h+.9,z);
        // A car just outside the image can still cast a long shadow into it.
        // Include the reflected bounding sphere for the city's lake mirrors.
        const visible=frustum.intersectsSphere(bounds);
        if(!visible){
          bounds.center.y=2*mirror.x-h-.9;
          if(!mirror.y||!frustum.intersectsSphere(bounds)){
            const actor=actors.get(id);
            if(actor)actor.model.group.visible=false;
            shadows?.add(p,x,z,heading,h,spec,angle);
            p.x=x;p.z=z;p.h=h;
            continue;
          }
        }
      }
      const shape=coachwork(p.model,p.distant);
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
        p.spin=(p.spin+step/shape.v.tyre)%(2*Math.PI);
      }
      p.x=x;p.z=z;p.h=base;
      // Keep the centre of the cabin over its collision footprint when the
      // shell rolls onto a side. Wheels, sign, lights and trim share this pose.
      shadows?.add(p,x,z,heading,h,spec,angle);
      const offset=angle?Math.sin(angle)*spec.top*.5:0;
      car.position.set(x-offset*c,base+.012+rollLift(angle,spec.width),z-offset*s);
      car.rotation.set(p.pitch,Math.PI-theta,angle+(axle?.bank??0),"YXZ");
      car.updateMatrix();
      if(vehicle.job)services(vehicle,car,time);
      if(vehicle.job===1){compact(vehicle,car,time);continue;}
      shape.paint(car.matrix,p.paint,vehicle.walk?0:braking?1.25:night>.4 ? .45:.1,
        litPhase?vehicle.indicator:0);
      shape.glass(car.matrix);
      const serial=taxiGuest(vehicle);
      if(serial!=null&&!p.guest)p.guest={id:"resident-daegu-"+serial,serial,...residentAppearance(serial)};
      // Share one articulated rig per taxi. At a curb the rider gets it,
      // while the driver stays in the front left seat in the normal batch.
      const leaving=p.guest&&vehicle.walk;
      if(chosen.has(id))driver(vehicle,base,time,d2,leaving?p.guest:null);
      else compact(vehicle,car,time,null,leaving?null:vehicle.walk);
      if(p.guest){
        if(leaving&&chosen.has(id))compact(vehicle,car,time,null,null);
        else if(vehicle.walk||d2<40**2)compact(vehicle,car,time,p.guest);
      }
      if(p.cab)taxi(part.makeTranslation(0,shape.v.roofY-1.45,-.22).premultiply(car.matrix));
      const {track,tyre:r,axle:span}=shape.v;
      const wheels=faces[p.distant?0:faceByModel[spec.model]??0];
      hub.scale.set(1,r/tyre,r/tyre);
      for(const side of sides)for(const end of sides){
        hub.position.set(side*track,r,end*span);
        hub.rotation.set(side*p.spin,(side>0?0:Math.PI)-(end>0?vehicle.turn||0:0),0,"YXZ");
        hub.updateMatrix();wheels(part.multiplyMatrices(car.matrix,hub.matrix));
      }

    }
    for(const [id,p] of tracked)if(p.frame!==frame)tracked.delete(id);
    for(const batch of sets)batch.finish();
  };
}
