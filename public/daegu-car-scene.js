import {buildTraffic} from "./daegu-traffic-scene.js";
import {createTraffic} from "./daegu-traffic.js";
import {rollAngle,rollLift} from "./daegu-roll.js";
import {roadUsers} from "./daegu-contact.js";
import {tyreSmoke} from "./daegu-car-smoke.js";
import {makeRentalCar} from "./daegu-car-model.js";
import {carRentals,carSpec} from "./daegu-car.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {localDaegu} from "./region-coordinates.js";

const paint=[0x2984c9,0x1b827d,0xe77537,0xe3b342,0xbe4252,0x6377bf];
const colours=new Map(carRentals.map(({id},i)=>[id,paint[i%paint.length]]));
const clampSlope=a=>Math.max(-.32,Math.min(.32,a));

// Sample the same terrain triangles as the wheels. Cache these samples for
// stationary cars, including the displays at the hire points.
function align(car,x,z,heading,ride,night,dt,time){
  const {group}=car,angle=heading*Math.PI/180;
  const sx=Math.sin(angle),cz=Math.cos(angle);
  const dx=x-group.position.x,dz=z-group.position.z;
  const fresh=car.heading==null||dx*dx+dz*dz>16;
  if(fresh||dx||dz||heading!==car.heading){
    const wheelbase=car.spec.axle,track=car.spec.width-.286;
    const front=surfaceAt(x+sx*wheelbase/2,z-cz*wheelbase/2);
    const rear=surfaceAt(x-sx*wheelbase/2,z+cz*wheelbase/2);
    const left=surfaceAt(x-cz*track/2,z-sx*track/2);
    const right=surfaceAt(x+cz*track/2,z+sx*track/2);
    car.pitch=clampSlope(-Math.atan2(front-rear,wheelbase));
    car.bank=clampSlope(Math.atan2(left-right,track));
    car.ground=surfaceAt(x,z)+.008;
    car.heading=heading;
  }
  const blend=fresh?1:1-Math.exp(-dt*14);
  const pitch=group.rotation.x+(car.pitch-group.rotation.x)*blend;
  const previousBank=fresh?car.bank:car.slopeBank??car.bank;
  const bank=car.slopeBank=previousBank+(car.bank-previousBank)*blend;
  const roll=rollAngle(ride,time);
  const age=time-ride?.impactAt;
  const kick=age>=0&&age<500?Math.sin(age*.037)*Math.exp(-.009*age)*Math.min(1,ride.impact||0):0;
  group.rotation.set(pitch+.07*kick,Math.PI-angle,bank+roll+.036*kick,"YXZ");
  // Use the interpolated world position, even between remote snapshots.
  group.position.set(x,car.ground+rollLift(roll,car.spec.width),z);
  // The model faces local +Z. Clockwise road steering and world yaw thus
  // have opposite signs. Reverse motion unwinds the wheel rotation.
  car.update(fresh?0:dx*sx-dz*cz,-(ride?.steer||0),!!ride?.braking,ride?night:0);
}

export function drawCars(parent){
  const active=new Map(),spare=new Map(),claimed=new Set(),occupied=[];
  const traffic=createTraffic(),draw=buildTraffic(parent),smoke=tyreSmoke(parent);
  let previous;
  return (state,camera,night,quality)=>{
    const eye=camera.position;
    const dt=Math.max(0,Math.min(.12,(state.clock-(previous??state.clock))/1000||0));
    previous=state.clock;
    smoke.begin(state.clock,camera,quality);
    const range=quality==="low"?85:quality==="medium"?126:172;
    const near=(x,z)=>(x-eye.x)**2+(z-eye.z)**2<range**2;
    function show(key,id,x,z,heading,ride,model="suv"){
      key+="/"+model;
      let car=active.get(key);
      if(!car){
        const colour=model==="sport"?0xe74435:model==="sedan"?0x608eb4:colours.get(id)??paint[0];
        const shell=model+"/"+colour;
        car=spare.get(shell)??makeRentalCar(colour,model);
        spare.delete(shell);
        car.spec=carSpec(model);car.colour=shell;
        car.heading=null;
        active.set(key,car);
        parent.add(car.group);
      }
      car.group.visible=true;
      align(car,x,z,heading,ride,night,dt,state.clock);
      if(ride?.drift>0)smoke.emit(car,ride);
    }
    claimed.clear();
    occupied.length=0;roadUsers.length=0;
    for(const car of active.values())car.group.visible=false;
    const players=[state.me,...state.peers];
    // Draw occupied vehicles first. A driver leaving the rental bay must not
    // see a second showroom car appear inside the one they are driving.
    for(const driving of [true,false])for(const person of players){
      const ride=person.daeguRide?.kind==="car"?person.daeguRide:null;
      if(ride?.driver)continue;
      if(!!ride!==driving)continue;
      const pos=ride?person:person.parkedCar;
      if(!pos)continue;
      const id=(ride??pos).id;
      if(person===state.me)claimed.add(id);
      const q=localDaegu(pos);
      if(!near(q.x,q.z))continue;
      if(!ride&&occupied.some(p=>(q.x-p.x)**2+(q.z-p.z)**2<1.72**2))continue;
      const body={...q,h:ride?.h??surfaceAt(q.x,q.z),heading:pos.heading??0,
        driver:ride?person.id:null,start:ride?.start,vx:pos.vx??0,vz:pos.vy??0,
        speed:Math.hypot(pos.vx??0,pos.vy??0),spec:carSpec((ride??pos).model)};
      occupied.push(body);
      if(person!==state.me)roadUsers.push(body);
      show(person.id+"/"+id,id,q.x,q.z,pos.heading??0,ride,(ride??pos).model);
    }
    for(const lot of carRentals){
      if(claimed.has(lot.id)||!near(lot.x,lot.z))continue;
      if(occupied.some(p=>(lot.x-p.x)**2+(lot.z-p.z)**2<3.9**2))continue;
      const body={...lot,h:surfaceAt(lot.x,lot.z),speed:0,spec:carSpec("suv")};
      roadUsers.push(body);occupied.push(body);
      show(lot.id,lot.id,lot.x,lot.z,lot.heading,null);
    }
    smoke.draw(camera,night);
    const vehicles=traffic(state.clock,eye,dt,occupied);
    draw(vehicles,camera,state.clock);
    for(const q of vehicles)roadUsers.push(q);
    // Retain at most one idle shell of each paint colour; shared geometry
    // remains live while a vehicle is visible elsewhere.
    for(const [key,car] of active){
      if(car.group.visible)continue;
      active.delete(key);
      car.group.removeFromParent();
      if(!spare.has(car.colour))spare.set(car.colour,car);
      else for(const m of new Set(car.group.children.map(o=>o.material)))m.dispose();
    }
  };
}
