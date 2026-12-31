import assert from "node:assert/strict";
import {registerDaegu} from "../public/daegu-region.js";
import {carSpec,carRentals} from "../public/daegu-car.js";
import {rescuePose,settleCar} from "../public/daegu-car-rescue.js";
import {createCarClient} from "../public/daegu-car-client.js";
import {carFits,drivingHeight,onOverpass} from "../public/daegu-car-motion.js";
import {overlap,roadUsers} from "../public/daegu-contact.js";
import {walkingBody} from "../public/daegu-pedestrians.js";
import {deckSections} from "../public/daegu-overpass.js";
import {lanePlan} from "../public/daegu-lanes.js";
import {pavementRise} from "../public/daegu-sidewalk.js";
import {mountainAt,mountainStops,gatRoad,mountainZone} from "../public/palgong.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";

registerDaegu();
const spec=carSpec("suv");
function rescue(p,traffic=[],people=new Map()){
  const q=rescuePose({...p,model:"suv"},traffic,people,"me");
  assert(q&&carFits(q),"No driveable lane near "+JSON.stringify([p.x,p.z]));
  assert(Math.hypot(q.x-p.x,q.z-p.z)<32,"Moved outside the block");
  assert.equal(mountainZone(q.x,q.z),mountainZone(p.x,p.z));
  assert(Math.abs(q.h-drivingHeight(q.x,q.z,q.h)-.008)<.01);
  return q;
}
for(const p of carRentals){
  const q=rescue(p);
  assert.equal(pavementRise(q.x,q.z,q.h),0);
  const traffic=[{...q,spec}];
  const alt=rescue(p,traffic);
  assert(!overlap(alt,spec,q,spec,.4));
  assert.deepEqual(rescue(p,[{...q,spec,ownVehicle:true}]),q);
  const pedestrian=walkingBody(q,q.h);
  assert(!overlap(rescue(p,[pedestrian]),spec,pedestrian,pedestrian.spec));
  const peer={avatar:{...daeguPoint(q),heading:q.heading,daeguRide:{kind:"car",model:"suv",h:q.h}}};
  assert(!overlap(rescue(p,[],new Map([["peer",peer]])),spec,q,spec));
}
for(const p of [...mountainStops,gatRoad.points[85],gatRoad.points.at(-14)]){
  const q=rescue(p),r=mountainAt(q.x,q.z),a=q.heading*Math.PI/180;
  assert(r.d+spec.width/2<r.width);
  assert(r.side*(Math.sin(a)*r.p.tx-Math.cos(a)*r.p.tz)>.9,"wrong-way recovery");
}
// Start on a one-way elevated section but face against the permitted flow.
const deck=deckSections().find(s=>s.b.y-s.b.g>3&&s.a.y-s.a.g>3&&s.len>3&&s.half>3&&lanePlan(s.road)?.oneway);
assert(deck);
const {a,b}=deck;
const direction=lanePlan(deck.road).oneway;
const p={x:(a.x+b.x)/2,z:(a.z+b.z)/2,h:(a.y+b.y)/2,heading:(Math.atan2(deck.ux*direction,-deck.uz*direction)*180/Math.PI+180)%360};
const q=rescue(p);
assert(onOverpass(q.x,q.z,q.h));
assert(Math.cos((p.heading-q.heading)*Math.PI/180)<-.9);
assert.deepEqual(rescue(p,[],new Map([["below",{avatar:daeguPoint(q)}]])),q);
const car={model:"suv",speed:4,slide:-11,rollAt:27,hit:true,drift:.92,tyres:2,tuning:1};
const ticket={id:"rent",start:123,dent:2,lamps:2,controls:32,impactAt:27,pressTarget:"other",steer:1,drift:.7};
settleCar(car,ticket,q);
assert.equal(car.speed+car.slide+car.drift+car.steer,0);
assert(!car.hit&&!car.rollAt&&!ticket.impactAt&&!ticket.pressTarget);
assert.deepEqual([ticket.start,ticket.dent,ticket.lamps,ticket.controls,car.tyres,car.tuning],[123,2,2,32,2,1]);

// The spawn check runs at confirmation time, and again when a player
// tries to mount a previously parked car now blocked by a second vehicle.
{
  const lot=carRentals[0],me={...lot.access,heading:lot.heading},buttons={},noop=()=>{};
  globalThis.document={createElement:()=>({dataset:{}}),getElementById:()=>({append:b=>{buttons[b.id]=b;}})};
  const client=createCarClient({me,selectModel:done=>done("suv"),session:()=>true,available:()=>!me.daeguRide,
    selfId:()=>"local",gameTime:()=>2000,toast:noop,look:noop,turnView:noop,focusGame:noop,
    wakeSync:noop,cancelTravel:noop,resetInput:noop});
  delete globalThis.document;
  const main=()=>{client.update(true);buttons["daegu-car"].onclick();};
  const blocker={x:lot.x,z:lot.z,h:drivingHeight(lot.x,lot.z),heading:lot.heading,spec};
  roadUsers.push(blocker);main();
  assert(!me.parkedCar);
  assert(!client.issueCar({...lot,model:"suv"}));
  roadUsers.length=0;main();
  assert(me.parkedCar);
  roadUsers.push(blocker);main();
  assert(client.driving()&&!me.parkedCar);
  assert(!overlap({...localDaegu(me),heading:me.heading},spec,blocker,spec));
  assert.equal(me.daeguRide.id,lot.id);
  roadUsers.length=0;
}
console.log("Road rescue: nearby lane, occupancy, kerbs, Palgong, Gatbawi, deck, ticket and chassis reset OK");
