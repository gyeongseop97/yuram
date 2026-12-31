import {parkDetail} from "./park-detail.js";
import {profile,cushion} from "./model-profiles.js";
import {eyeLead} from "./first-person-eyes.js";
import {bucket,placed,lathe} from "./park-forms.js";
import {slidePhase} from "./beach-slide-motion.js";
import {buildDrakenRail} from "./draken-rail.js";
import {addParkStationStairs} from "./gyeongju-world-stations.js";
import {drakenPosition,vikingAngle,rideForces} from "./ride-motion.js";
import {wheelAngle,cabinCount} from "./park-wheel.js";
import {buildCaliforniaBeach} from "./california-beach-scene.js";
import {districtMeshes} from "./gyeongju-mesh.js";
import * as layout from "./gyeongju-world-layout.js";
import {buildParkLandscape} from "./gyeongju-world-landscape.js";
import {buildParkFacilities} from "./gyeongju-world-facilities.js";
import {buildParkAttractions} from "./gyeongju-world-attractions.js";
import {buildParkClassics} from "./gyeongju-world-classics.js";
import {addRideDetails} from "./gyeongju-world-ride-details.js";
const {parkBoundary,parkRides,parkWalkways,parkServices}=layout;

export function buildGyeongjuWorld(T,root,kit,poseCupGrip){
  const steel=0x4b647a,cream=0xf3d79e,blue=0x387188,brick=0xb8624e;
  const {box,cylinder,shape}=kit;
  function beam(parent,a,b,r,color=steel){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);
    const middle=start.addScaledVector(axis,.5);
    const pole=cylinder(color,middle.x,middle.y,middle.z,r,axis.length(),8,parent);
    pole.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    return pole;
  }
  function at(parent,x,y,z){
    const group=new T.Group();group.position.set(x,y,z);parent.add(group);return group;
  }
  const paving=districtMeshes(root,{pavingIndex:kit.paving});
  paving.polygon(parkBoundary,0,0xa3b581,"grass");
  const joins=new Map(),platforms=new Set(parkRides.map(r=>r.boarding));
  for(const path of parkWalkways){
    const approach=platforms.has(path.at(-1));
    paving.strip(path,approach?3.3:8.9,.051,0xb59c7f,"pavers");
    paving.strip(path,approach?2.9:8.2,.063,0xe0c8a9,"pavers");
    for(const p of [path[0],path.at(-1)])joins.set(p.x+","+p.z,p);
  }
  for(const point of joins.values()){
    const {x,z}=point,radius=platforms.has(point)?1.48:4.12;
    const disk=Array.from({length:18},(_,i)=>({x:x+radius*Math.cos(i*Math.PI/9),z:z+radius*Math.sin(i*Math.PI/9)}));
    paving.polygon(disk,.066,0xe0c8a9,"pavers");
  }
  paving.finish();
  const landscape=buildParkLandscape(T,root,kit,layout);
  const rideStart=root.children.length;
  addParkStationStairs(T,root,kit,parkRides);
  const facilities=buildParkFacilities(T,root,kit,parkServices);
  const attractions=buildParkAttractions(T,root,kit,parkRides);
  const classics=buildParkClassics(T,root,kit,parkRides);
  const [wheelRide,vikingRide,bumperRide,coasterRide]=parkRides;
  const wheelBase=at(root,wheelRide.x,0,wheelRide.z);wheelBase.rotation.y=-.26;
  const form=(...args)=>placed(shape,...args);
  const padded=cushion(T),squab=bucket(T,"back");
  const shell=profile(T,[[-1.30,.919,.785],[-1.27,1.055,.90],[-1.192,1.183,.981],
    [-1.127,1.218,1.003],[-1.043,1.204,.99]],{power:.46,sides:24});
  const roof=profile(T,[[.304,1.245,1.005],[.322,1.319,1.064],[.399,1.317,1.069],
    [.476,1.211,.96],[.50,1.04,.81]],{power:.43,sides:24});
  const wheel=at(wheelBase,0,26,0),cabins=[];
  for(const side of [-1,1]){
    for(const x of [-11,11])beam(wheelBase,[x,0,side*4],[0,26,side*1.3],.45);
    const rim=shape(new T.TorusGeometry(23,.28,7,72),0xe6b84c,0,0,side*1.12,wheel);
    rim.castShadow=true;
  }
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,x=23*Math.sin(angle),y=-23*Math.cos(angle);
    beam(wheel,[0,0,0],[x,y,0],.16,0xe6b84c);
    const pivot=at(wheel,x,y,0),cabin=at(pivot,0,-.86,0);
    // Suspend the cabin below its axle so the window clears the steel rim.
    for(const s of [-1,1])beam(cabin,[0,.86,s*.83],[0,.43,s*.83],.09,steel);
    const cabinColor=i%2?0x795691:0xddae4c;
    shape(shell,cabinColor,0,0,0,cabin);
    for(const side of [-1,1]){
      box(cabinColor,side*1.15,-.77,0,.12,.61,1.95,cabin);
      for(const end of [-1,1])cylinder(cabinColor,side*1.15,-.57,end*.93,.092,1.81,10,cabin);
    }
    box(cabinColor,0,-.77,-.96,2.25,.62,.10,cabin);
    for(const side of [-1,1])form(padded,cabin,cream,0,-.72,side*.61,2.04,.15,.62);
    shape(roof,cream,0,0,0,cabin);
    box(cabinColor,0,-.93,.96,2.23,.28,.1,cabin);
    cabins.push(cabin);
  }
  box(0xe0c29f,0,.65,2.7,12,1.3,5,wheelBase);

  const vikingBase=at(root,vikingRide.x,0,vikingRide.z);vikingBase.rotation.y=-.76;
  const swing=at(vikingBase,0,14,0),ship=at(swing,0,-12.5,0);
  for(const side of [-1,1]){
    beam(vikingBase,[side*3,0,-7],[side*3,14,0],.33);
    beam(vikingBase,[side*3,0,7],[side*3,14,0],.33);
    beam(swing,[side*2,0,0],[side*1.5,-12.5,0],.18);
  }
  // A continuous sheer line rises from the keel to each stem. Hull
  // sections coincide with the decorative gunwale and shield locations.
  const stations=[[0,1.94,.166,-1.13],[3.75,1.93,.166,-1.061],[4.98,1.894,.193,-.95],
    [5.88,1.74,.276,-.716],[6.46,1.627,.387,-.507],[7.14,1.371,.64,-.238],
    [7.79,1.022,.974,.178],[8.36,.439,1.568,.94],[8.62,.119,1.89,1.465]];
  const woodHull=profile(T,[...stations.slice(1).reverse().map(([z,...p])=>[-z,...p]),...stations]
    .map(([z,r,top,bottom])=>[z,r,(top-bottom)/2,0,-(top+bottom)/2]),{
      axis:"z",sides:24,power:.35,shape:(x,y,z,angle)=>[x*(1-.37*Math.max(0,Math.cos(angle))),y,z]});
  shape(woodHull,0x813e36,0,0,0,ship);
  for(let i=-3;i<=3;i++)form(padded,ship,cream,0,.26,i*1.45,3,.21,.46);
  for(const end of [-1,1])form(padded,ship,cream,0,.82,end*7,2.45,.15,.34);
  const arena=at(root,bumperRide.x,0,bumperRide.z),cars=[];
  cylinder(0x526570,0,.08,0,10.7,.16,32,arena);
  cylinder(0xd6a15b,0,4.74,0,11,.48,32,arena);
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    cylinder(blue,10.55*Math.cos(angle),2.4,10.55*Math.sin(angle),.13,4.72,8,arena);
  }
  const tire=lathe(T,[[0,.05],[.76,.05],[.871,.083],[.929,.152],[.942,.228],
    [.918,.282],[.861,.313],[.723,.327],[0,.327]],32);
  const carBody=profile(T,[[.234,.644,.74],[.33,.69,.803],[.424,.705,.814],
    [.558,.664,.761],[.608,.577,.624],[.62,.486,.51]],{power:.763,sides:28,
    shape:(x,z,y)=>[x,z,y+(y-.234)*(.38*z*z-.075*z)]});
  for(const color of [brick,0x4caab5,0xe8ba66,0x8269a3,0x7c9a6e]){
    const car=at(arena,0,.15,0);
    shape(tire,0x242f36,0,0,0,car);
    shape(carBody,color,0,0,0,car);
    form(squab,car,cream,0,.743,.418,.966,.52,.29);
    cylinder(steel,.28,1,.58,.025,1.87,6,car);
    cars.push(car);
  }

  const coaster=at(root,coasterRide.x,0,coasterRide.z);
  const railPath=buildDrakenRail(T),{track}=railPath;
  for(const side of [-1,1]){
    const points=Array.from({length:560},(_,i)=>railPath.section(i/560)(side*.63,0));
    const rail=new T.CatmullRomCurve3(points,true);
    shape(new T.TubeGeometry(rail,560,.25,7,true),0xe5ac37,0,0,0,coaster);
  }
  // Keep pillars outside the swept train, including sections passing below another rail.
  const clearance=[];
  for(let i=0;i<480;i++){
    const cross=railPath.section(i/480);
    for(const x of [-1.25,0,1.25])clearance.push(cross(x,1.05));
  }
  const support=new T.Line3(),nearest=new T.Vector3();
  function clearBeam(a,b){
    support.set(a,b);
    return clearance.every(p=>support.closestPointToPoint(p,true,nearest).distanceToSquared(p)>1.45**2);
  }
  for(let i=0;i<46;i++){
    const at=track.getUtoTmapping(i/46);
    if(Math.abs(track.getTangent(at).y)>.78)continue;
    const cross=railPath.section(at),top=cross(0,-.94);
    for(const side of [-1,1]){
      const elbow=cross(side*4.4,-1.8),foot=elbow.clone();foot.y=.08;
      if(elbow.y<=foot.y||!clearBeam(foot,elbow)||!clearBeam(elbow,top))continue;
      beam(coaster,foot.toArray(),elbow.toArray(),.26,0x32596c);
      beam(coaster,elbow.toArray(),top.toArray(),.22,0x32596c);break;
    }
  }
  const trainRows=Array.from({length:3},()=>at(coaster,0,0,0));
  for(let row=0;row<3;row++){
    const train=trainRows[row];
    box(blue,0,-.04,0,3.25,.28,.96,train);
    for(let seat=0;seat<4;seat++)form(squab,train,brick,(seat-1.5)*.76,.47,.26,.681,.73,.301);
  }
  const details=addRideDetails(T,kit,{wheelBase,wheel,cabins,vikingBase,ship,arena,cars,coaster,track,trainRows,railPath});
  const detail=parkDetail(T,root.children.slice(rideStart));
  const beachRoot=new T.Group();beachRoot.name="여울빛 워터파크";root.add(beachRoot);
  let waterpark;
  const eye=new T.Vector3(),target=new T.Vector3(),up=new T.Vector3(0,1,0);
  const facing=new T.Quaternion(),lookOffset=new T.Vector3();
  const seats={...attractions.seats,...classics.seats,
    wheel:Array.from({length:cabinCount*2},(_,i)=>({object:cabins[i>>1],x:0,y:-1.13,z:i%2?-.59:.59,yaw:i%2?0:Math.PI})),
    viking:Array.from({length:14},(_,i)=>({object:ship,x:i%2?.73:-.73,y:-.19,z:[0,-1,1,-2,2,-3,3][i>>1]*1.45,yaw:Math.PI})),
    coaster:Array.from({length:12},(_,i)=>({object:trainRows[Math.floor(i/4)],x:(i%4-1.5)*.76,y:-.28,z:0,yaw:Math.PI})),
    bumper:cars.map(object=>({object,x:0,y:.02,z:.12,yaw:Math.PI}))
  };
  const lengths=track.getLengths(),trackLength=track.getLength();
  const seatPosition=new T.Vector3(),previousPosition=new T.Vector3();
  let previousSeat=null,previousElapsed=0,lastTrackPosition,carsParked=false;
  function update(camera,active,clock,sessions,models,night,player,seatVelocity){
    function seconds(kind,duration){
      const shared=sessions.find(ride=>ride.kind===kind);
      return shared?Math.max(0,(clock-shared.starts)/1000):0;
    }
    beachRoot.visible=Boolean(player&&Math.hypot(player.x-6304,player.z-273)<275)||Boolean(active?.id.startsWith("beach-"));
    if(beachRoot.visible){
      if(!waterpark){waterpark=buildCaliforniaBeach(T,beachRoot,kit);Object.assign(seats,waterpark.seats);}
      waterpark.update(seconds,clock,sessions,night,camera);
    }
    attractions.update(seconds,clock,sessions,active);
    classics.update(seconds,clock,sessions);
    facilities(clock,night);details(clock,night);
    wheel.rotation.z=wheelAngle(clock);
    for(const cabin of cabins)cabin.parent.rotation.z=-wheel.rotation.z;
    swing.rotation.x=vikingAngle(seconds("viking",76));
    // Parked trains and both brake holds have a constant rail frame. Retain
    // that transform while continuing to update every rider and camera.
    const t=drakenPosition(seconds("coaster",122));
    if(t!==lastTrackPosition){
      lastTrackPosition=t;
      const index=t*(lengths.length-1),i=Math.floor(index);
      const distance=lengths[i]+((lengths[i+1]??lengths[i])-lengths[i])*(index-i);
      trainRows.forEach((row,n)=>{
        const u=((distance-n*1.02+trackLength)%trackLength)/trackLength;
        const at=track.getUtoTmapping(u);
        track.getPoint(at,row.position);railPath.orientation(at,row.quaternion);
      });
    }
    const sharedCars=sessions.find(ride=>ride.kind==="bumper")?.cars;
    if(sharedCars||!carsParked){
      carsParked=!sharedCars;
      cars.forEach((car,i)=>{
        if(sharedCars){
          const {x,z,yaw}=sharedCars[i];car.position.set(x,.15,z);car.rotation.y=yaw;return;
        }
        const angle=[0,1,.5,1.34,1.67][i]*Math.PI;
        car.position.set(Math.sin(angle)*5,.15,Math.cos(angle)*5);car.rotation.y=angle;
      });
    }
    for(const session of sessions){
      for(const rider of session.riders){
        const model=models.get(rider.id);
        if(!model?.group.parent||!seats[session.kind]?.[rider.seat])continue;
        const {object,x,y,z,yaw}=seats[session.kind][rider.seat];
        object.localToWorld(model.group.position.set(x,y,z));
        object.getWorldQuaternion(model.group.quaternion);
        model.group.quaternion.multiply(facing.setFromAxisAngle(up,yaw));
        if(model.label)model.label.visible=!active;
        model.ridePose=true;
        if(session.kind==="cups"){
          const raised=active?.id==="cups"&&active.seat===rider.seat?active.raised:rider.raised;
          if(!raised)poseCupGrip?.(model,attractions.handAngle(rider.seat));
        }
      }
    }
    let seatSpeed=0;
    if(active){
      const rider=sessions.find(r=>r.kind===active.id)?.riders.find(r=>r.seat===active.seat);
      const eyeJoint=active.firstPerson&&models.get(rider?.id)?.headJoint;
      function pose(mount,seat,look){
        eye.set(...seat);
        target.set(...look);
        if(eyeJoint){
          target.sub(eye);
          mount.worldToLocal(eyeJoint.localToWorld(eye.set(0,.38,0)));
          target.add(eye);
        }
        if(active.lookYaw||active.lookPitch){
          // Turn in the seat's frame so the rider keeps looking the same way through banks and swings.
          target.sub(eye);
          const yaw=Math.atan2(target.x,target.z)-T.MathUtils.degToRad(active.lookYaw);
          const polar=Math.atan2(Math.hypot(target.x,target.z),target.y)-T.MathUtils.degToRad(active.lookPitch);
          target.setFromSphericalCoords(1,T.MathUtils.clamp(polar,.02,Math.PI-.02),yaw).add(eye);
        }
        camera.position.copy(mount.localToWorld(eye));
        camera.up.copy(up).applyQuaternion(mount.getWorldQuaternion(facing));
        mount.localToWorld(target);
        if(eyeJoint){
          // Use the actual banked carriage's horizon, even when looking back.
          lookOffset.subVectors(target,camera.position).normalize();
          const pitch=-T.MathUtils.radToDeg(Math.asin(T.MathUtils.clamp(lookOffset.dot(camera.up),-1,1)));
          lookOffset.projectOnPlane(camera.up).setLength(eyeLead(pitch,camera.fov));
          camera.position.add(lookOffset);target.add(lookOffset);
        }
        camera.lookAt(target);
        camera.up.copy(up);
      }
      const seat=seats[active.id][active.seat];
      const {object,x,y,z,camera:seatView}=seat;
      // Measure the passenger, so switching views or looking around cannot create wind.
      object.localToWorld(seatPosition.set(x,y,z));
      const dt=active.elapsed-previousElapsed;
      if(previousSeat===seat&&previousElapsed>=0&&dt>0&&dt<.4){
        seatSpeed=seatPosition.distanceTo(previousPosition)/dt;
        seatVelocity?.subVectors(seatPosition,previousPosition).multiplyScalar(1/dt);
      }
      previousPosition.copy(seatPosition);previousElapsed=active.elapsed;previousSeat=seat;
      if(!active.firstPerson){
        const phase=active.id==="beach-x"?slidePhase(active.id,seconds(active.id)):null;
        if(phase==="깔때기 벽 왕복"||phase==="착수"||phase==="하차장"){
          pose(object.parent,[.15,3.12,1.85],[0,.46,0]);
        }else if(seatView?.companion)pose(object,seatView.companion.eye,seatView.companion.look);
        else if(active.id==="wheel")pose(object,[-1.95,-.03,-4.45],[0,-.24,0]);
        else if(active.id==="phaethon"){
          const side=active.seat%4<2?-1:1;
          pose(object,[side*2.45,1.05,-1.95],[-side*.34,.74,.2]);
        }else if(active.id==="krake")pose(object,[-1.15,1.7,-3.45],[.24,.97,.08]);
        else if(active.id==="coaster"){
          const side=x<0?-1:1;
          pose(object,[side*2.85,2.3,z-2.25],[x*.55,1.02,z]);
        }
        else pose(object,[x+1.28,y+2.45,z+3.4],[x,y+1.03,z-.6]);
      }else if(seatView)pose(object,seatView.eye,seatView.look);
      else if(active.id==="wheel")pose(object,[x,.04,z],[x+.32,-.22,z-Math.sign(z)*3.4]);
      else pose(object,[x,y+1.4,z-.12],[x,y+1.03,z-4]);
      if(active.firstPerson&&!active.reducedMotion){
        const forces=rideForces(active.id,active.elapsed,active.seat);
        camera.translateY(forces.jolt+forces.heave);camera.rotateX(forces.jolt*.34);camera.rotateZ(forces.bank??0);
      }
    }else previousSeat=null;
    detail(camera);
    if(beachRoot.visible)waterpark.detail(camera);
    landscape(clock,night,camera);
    return seatSpeed;
  }
  return Object.assign(update,{cupAngle:attractions.cupAngle});
}
