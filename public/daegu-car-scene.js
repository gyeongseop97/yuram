import {cockpitDisplays} from "./drive-cockpit.js";
import {buildTraffic} from "./daegu-traffic-scene.js";
import {trafficLink} from "./traffic-link.js";
import {createTraffic,styles} from "./daegu-traffic.js";
import {rollAngle,rollLift} from "./daegu-roll.js";
import {addWalkers,walkingBody} from "./daegu-pedestrians.js";
import {animateProps} from "./daegu-breakables.js";
import {roadUsers} from "./daegu-contact.js";
import {skidMarks} from "./daegu-skid-marks.js";
import {tyreMist} from "./tyre-mist.js";
import {tyreSmoke} from "./daegu-car-smoke.js";
import {carShadows} from "./daegu-car-shadows.js";
import {makeRentalCar} from "./daegu-car-model.js";
import {carEffects} from "./daegu-car-fx.js";
import {suspension,bodyHeave} from "./daegu-car-road.js";
import {paints,validStyle} from "./drive-garage.js";
import {buildDuty} from "./drive-duty-scene.js";
import {carRentals,carSpec} from "./daegu-car.js";
import {registerRoadBikes} from "./daegu-road-bike.js";
import {drivingHeight,inDrivingTunnel} from "./daegu-car-motion.js";
import {pavementRevision} from "./daegu-sidewalk.js";
import {roadHeight} from "./daegu-overpass.js";
import {localDaegu,daeguPoint} from "./region-coordinates.js";

const paint=[0x2984c9,0x1b827d,0xe77537,0xe3b342,0xbe4252,0x6377bf];
const defaults={sport:0xe74435,sedan:0x608eb4,box:0x415560,coupe:0xffc23e,mini:0x38bed1,
  gt:0xa9cde0,cross:0x81996c,evy:0xeaece4,peak:0x254560,wagon:0x288b80,retro:0xe47733,bmw:0x24599e,g80:0x482d40,trek:0xc3a984,shuttle:0x42c0a2,rally:0x2460cc,apex:0xffce48};
const colours=new Map(carRentals.map(({id},i)=>[id,paint[i%paint.length]]));
const clampSlope=a=>Math.max(-.32,Math.min(.32,a));

// Sample the same terrain triangles as the wheels. Cache these samples for
// stationary cars between suspension updates.
const rollTravel={trek:.024,shuttle:.019,rally:.012,apex:.007,sport:.009,coupe:.011,gt:.01,retro:.015,peak:.016,bmw:.014,wagon:.016,g80:.018,
  sedan:.019,evy:.017,cross:.021,mini:.014,box:.027,suv:.029};
function align(car,x,z,heading,ride,night,dt,time,hatch,hint=ride?.h){
  const {group}=car,angle=heading*Math.PI/180;
  const sx=Math.sin(angle),cz=Math.cos(angle);
  const dx=x-group.position.x,dz=z-group.position.z;
  // At 215 km/h a normal 100 ms frame covers nearly six metres.
  // Only reset wheel spin and suspension when travel exceeds the car's
  // possible displacement, including a margin for network corrections.
  const reach=4+(ride?car.spec.kph/3.6*dt:0);
  const fresh=car.heading==null||dx*dx+dz*dz>reach*reach;
  if(fresh||dx||dz||heading!==car.heading||car.hint!==hint||car.pavement!==pavementRevision){
    const wheelbase=car.spec.axle,track=car.spec.width-.286;
    car.hint=hint;
    car.pavement=pavementRevision;
    car.ground=roadHeight(x,z,car.hint)+.008;
    const front=roadHeight(x+sx*wheelbase/2,z-cz*wheelbase/2,car.ground);
    const rear=roadHeight(x-sx*wheelbase/2,z+cz*wheelbase/2,car.ground);
    const left=roadHeight(x-cz*track/2,z-sx*track/2,car.ground);
    const right=roadHeight(x+cz*track/2,z+sx*track/2,car.ground);
    car.pitch=clampSlope(-Math.atan2(front-rear,wheelbase));
    car.bank=clampSlope(Math.atan2(left-right,track));
    car.contacts=suspension(x,z,heading,car.spec,car.ground);
    car.heading=heading;
  }
  const blend=fresh?1:1-Math.exp(-dt*(11+5*car.spec.stiffness));
  const chassis=fresh?car.pitch:car.slopePitch??car.pitch;
  const pitch=car.slopePitch=chassis+(car.pitch-chassis)*blend;
  const previousBank=fresh?car.bank:car.slopeBank??car.bank;
  const bank=car.slopeBank=previousBank+(car.bank-previousBank)*blend;
  const roll=rollAngle(ride,time);
  const age=time-ride?.impactAt;
  const kick=age>=0&&age<500?Math.sin(age*.037)*Math.exp(-.009*age)*Math.min(1,ride.impact||0):0;
  const axle=roll?null:car.contacts;
  const rise=bodyHeave(car,axle,dt,fresh);
  const flex=(axle?.pitch??0)*.7;
  // Filter signed axle speed before pitch transfer to suppress snapshot jitter.
  const speed=!fresh&&ride&&dt>.001?(dx*sx-dz*cz)/dt:0;
  const smooth=1-Math.exp(-dt*8);
  const previous=car.rollingSpeed??speed;
  car.rollingSpeed=fresh||roll||!ride?0:previous+(speed-previous)*smooth;
  const accel=(car.rollingSpeed-previous)/Math.max(.01,dt);
  const softness=car.spec.width>1.95?.85:1;
  // Saturate suspension travel by body style, independently of road
  // camber, ramp crossings and an actual collision rollover.
  const limit=rollTravel[ride?.model]??.018;
  const lateral=Math.tan(ride?.steer||0)*car.rollingSpeed**2/car.spec.axle;
  const lean=limit*Math.tanh(lateral/12);
  const dive=Math.max(-.039,Math.min(.054,-accel*.0034))*softness;
  car.dive=fresh||roll?0:(car.dive||0)+(dive-(car.dive||0))*smooth;
  car.lean=fresh||roll?0:(car.lean||0)+(lean-(car.lean||0))*(-Math.expm1(-dt*5.8));
  group.rotation.set(pitch+flex+car.dive+.07*kick,Math.PI-angle,bank+(axle?.bank??0)+roll+car.lean+.036*kick,"YXZ");
  // Use the interpolated world position, even between remote snapshots.
  group.position.set(x,car.ground+rollLift(roll,car.spec.width)+rise,z);
  // The model faces local +Z. Clockwise road steering and world yaw thus
  // have opposite signs. Reverse motion unwinds the wheel rotation.
  car.update(fresh?0:dx*sx-dz*cz,-(ride?.steer||0),!!ride?.braking,ride?ride.controls&4?1:ride.lamps===2?0:ride.lamps===1?1:night:0,
    ride?.controls,time,fresh?2:dt,axle,rise,flex,hatch);
  return roll;
}

export function drawCars(parent,walkers,refreshShadows,bumps,refreshHeadlights){
  const fx=carEffects(parent,refreshHeadlights,walkers);
  const duty=buildDuty(parent,walkers);
  const active=new Map(),spare=new Map(),occupied=[],paneMasks=new Map();
  const displays=cockpitDisplays(),shadows=carShadows(parent);
  const mist=tyreMist(parent),traffic=createTraffic({scheduled:true}),draw=buildTraffic(parent,shadows,walkers),smoke=tyreSmoke(parent),marks=skidMarks(parent);
  let previous;
  return (state,camera,night,quality,sun,intensity,residents,pedestrians=[],floor)=>{
    const eye=camera.position;
    displays.hide();fx.begin(eye,quality,state.roadWetness);
    const dt=Math.max(0,Math.min(.25,(state.clock-(previous??state.clock))/1000||0));
    previous=state.clock;
    shadows.begin(camera,night,quality,sun,intensity);
    const damp=state.roadWetness??state.roadRain??0;
    mist.begin(state.clock,damp*(1-.65*(state.roadSnow??0)),camera,quality,night);
    smoke.begin(state.clock,camera,quality);marks.begin(state.clock,camera,quality,state.roadSnow);
    const range=quality==="low"?85:quality==="medium"?126:172;
    const near=(x,z)=>(x-eye.x)**2+(z-eye.z)**2<range**2;
    function show(key,id,x,z,heading,ride,model="suv",person){
      const style=person?.autoStyle;
      const custom=validStyle(style)&&style.model===model;
      const shuttle=person?.driveDuty?.id==="bus"&&person.assignedDrive;
      const rim=custom?style.rim:0;
      key+="/"+model+(custom?"/"+style.paint+"/"+rim:shuttle?"/bus":"");
      let car=active.get(key);
      if(!car){
        const colour=custom?paints[style.paint][1]:shuttle?0x1768bc:defaults[model]??colours.get(id)??paint[0];
        const shell=model+"/"+colour+"/"+rim;
        car=spare.get(shell)??makeRentalCar(colour,model,rim);
        spare.delete(shell);
        car.spec=carSpec(model);car.colour=shell;
        car.heading=null;
        active.set(key,car);
        parent.add(car.group);
      }
      car.group.visible=true;
      car.damage((ride??person?.parkedCar)?.dent);
      // Invalidate just on a parking transition, including pooled shells.
      if(car.setParked(!ride))refreshShadows?.();
      const covered=ride&&inDrivingTunnel(x,z,ride.h);
      const darkness=covered?1:state.roadRain>.45?Math.max(.58,night):night;
      const fresh=car.heading==null;
      const roll=align(car,x,z,heading,ride,darkness,dt,state.clock,!ride&&person?.parkedCar?.hatch,ride?ride.h:person?.parkedCar?.h);
      if(ride&&!roll&&!covered)mist.add(x,car.ground,z,heading,Math.abs(car.rollingSpeed||0),car.spec.width,car.spec.length);
      if(ride)state.cabinFrames?.set(person.id??"self",car.group);
      const panes=ride&&paneMasks.size?paneMasks.get(person.id+"/"+ride.start)??0:0;
      car.doors(state.doorActions?.get(person.id??"self"),panes&15,panes>>4,fresh?2:dt);
      const local=ride&&(person===state.me||person.id===state.me.daeguRide?.driver);
      const onboard=local&&state.firstPerson;
      const close=local||eye.distanceToSquared(car.group.position)<(quality==="low"?9:23)**2;
      if(close)car.wipers.update(state.clock,ride&&!covered?state.roadRain??0:0,ride?.wiper??0,
        local,car.rollingSpeed,quality);
      else car.wipers.hide();
      car.inside(onboard);
      if(onboard)displays.show(car,person,state.clock,darkness);
      shadows.add(car,x,z,heading,car.ground-.008+car.contacts.lift,car.spec,roll,!!ride);
      car.meter?.(!onboard&&ride&&eye.distanceToSquared(car.group.position)<7?
        Math.hypot(person.vx||0,person.vy||0):null);
      fx.show(car,ride,state.clock,darkness,local);
      duty.attach(car,person,model,state);
      if(ride&&!roll){
        if(ride.drift>0)smoke.emit(car,ride);
        if(ride.drift>0||!covered&&state.roadSnow>.035)marks.emit(car,ride);
      }
    }

    duty.begin(state,camera);
    occupied.length=0;roadUsers.length=0;
    for(const car of active.values())car.group.visible=false;
    const players=[state.me,...state.peers];
    // One pass for every car. Low bits identify manual window controls,
    // high bits identify open panes in the same rental session.
    paneMasks.clear();
    for(const p of players){
      const r=p.daeguRide;
      if(r?.kind!=="car"||!r.driver||r.pane===undefined)continue;
      const key=r.driver+"/"+r.start;
      paneMasks.set(key,(paneMasks.get(key)??0)|((r.pane?17:1)<<r.seat));
    }
    // Only rentals held by players have a physical car. A free rental bay stays empty.
    for(const driving of [true,false])for(const person of players){
      const ride=person.daeguRide?.kind==="car"?person.daeguRide:null;
      if(ride?.driver)continue;
      if(!!ride!==driving)continue;
      const pos=ride?person:person.parkedCar;
      if(!pos)continue;
      const id=(ride??pos).id;

      const q=localDaegu(pos);
      if(!near(q.x,q.z))continue;
      const h=drivingHeight(q.x,q.z,ride?.h??pos.h)+.008;
      if(!ride&&occupied.some(p=>(q.x-p.x)**2+(q.z-p.z)**2<1.72**2&&Math.abs(p.h-h)<2.25))continue;
      const body={...q,h,heading:pos.heading??0,
        driver:ride?person.id:null,start:ride?.start,vx:pos.vx??0,vz:pos.vy??0,
        speed:Math.hypot(pos.vx??0,pos.vy??0),spec:carSpec((ride??pos).model)};
      occupied.push(body);
      if(person===state.me)body.ownVehicle=true;
      roadUsers.push(body);
      show(person.id+"/"+id,id,q.x,q.z,pos.heading??0,ride,(ride??pos).model,person);
    }
    registerRoadBikes(players,state.me,occupied,near);
    marks.draw();smoke.draw(camera,night);
    addWalkers(pedestrians,state,occupied,floor,bumps);
    const covered=trafficLink.covered(state.clock,state.me);
    const simulated=covered?[]:traffic(state.clock,eye,dt,occupied,residents);
    if(covered)traffic.suspend();
    const vehicles=trafficLink.combine(simulated,state.clock,state.me,dt,styles,residents);
    residents?.reserveDrivers?.(vehicles);
    let shown=vehicles;
    for(const [index,q] of vehicles.entries()){
      if(!q.walk||q.walk.progress<=.5)continue;
      const p={id:"motorist-"+q.id,...daeguPoint(q.walk),heading:q.walk.heading,parkingDriver:true};
      const actor=bumps?.sample(p,state.clock)??p;
      if(actor.evading){
        // Traffic objects can be shared with the network. Only offset
        // the walking driver in this frame's visual copy.
        if(shown===vehicles)shown=vehicles.slice();
        const at=localDaegu(actor);
        shown[index]={...q,walk:{...q.walk,...at,heading:actor.heading,moving:actor.stepping,
          h:drivingHeight(at.x,at.z,q.walk.h),tumble:actor.tumble,progress:1}};
      }else{
        const body=walkingBody(q.walk,q.walk.h);
        if(bumps)body.onBump=(car,spec,v,time)=>bumps.strike(p,car,spec,v,time);
        roadUsers.push(body);
      }
    }
    // Remote impacts are replayed from the driver's confirmed contact.
    draw(shown,camera,state.clock,quality,night,state.firstPerson&&state.me.daeguRide?.kind==="car");
    if(damp>.08)for(const v of shown)mist.add(v.x,v.h,v.z,v.heading,v.speed,v.spec.width,v.spec.length);
    fx.finish();mist.finish();
    shadows.finish();
    for(const q of vehicles)roadUsers.push(q);
    animateProps(state,roadUsers,refreshShadows);
    // Retain at most one idle shell of each paint colour; shared geometry
    // remains live while a vehicle is visible elsewhere.
    for(const [key,car] of active){
      if(car.group.visible)continue;
      active.delete(key);car.doors();car.inside(false);car.wipers.hide();
      car.group.removeFromParent();
      duty.detach(car);
      if(spare.size<12&&!spare.has(car.colour))spare.set(car.colour,car);
      else{
        car.wipers.dispose();
        for(const m of new Set(car.group.children.map(o=>o.material)))m?.dispose();
      }
    }
  };
}
