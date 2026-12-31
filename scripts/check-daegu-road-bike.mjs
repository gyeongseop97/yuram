import assert from "node:assert/strict";
import {Group,Vector3} from "three";
import {carRentals,carSpecs} from "../public/daegu-car.js";
import {createCarClient} from "../public/daegu-car-client.js";
import {drawRiverRides,riverSeat} from "../public/daegu-river-rides.js";
import {createRiver,alignRiver} from "../public/daegu-river-client.js";
import {roadMoto,riverFleet,riverZone} from "../public/daegu-river.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {bikeFits,registerRoadBikes,rentRoadBike} from "../public/daegu-road-bike.js";
import {roadUsers} from "../public/daegu-contact.js";
import {thumbnail} from "../public/daegu-car-choice.js";

const noop=()=>{};
assert(!carSpecs.roadMoto&&!riverFleet.roadMoto);
assert(roadMoto.kph>riverFleet.moto.kph&&roadMoto.seats.length===2);
assert.match(thumbnail("roadMoto"),/^<svg/);
function make(id,lot){
 const me={id,...lot.access,heading:lot.heading},buttons={},people=new Map();
 let clock=Date.now();
 const hooks={me,people,session:()=>({id}),gameTime:()=>clock,toast:noop,resetInput:noop,look:noop,
   wakeSync:noop,focusGame:noop,turnView:noop,cancelTravel:noop,ready:()=>!me.daeguRide,
   available:()=>!me.daeguRide,selectModel:done=>done("roadMoto")};
 const orig=globalThis.document;
 globalThis.document={createElement:()=>({dataset:{}}),getElementById:()=>({append:b=>{buttons[b.id]=b;}})};
 let client;
 try{client=createCarClient(hooks);}
 finally{if(orig)globalThis.document=orig;else delete globalThis.document;}
 const ride=createRiver(hooks,(key,click)=>{
   const b=buttons[key]={onclick:click};
   return text=>{b.hidden=!text;b.textContent=text;};
 });
 function show(){client.update(true);ride.update(true);}
 function press(key="river"){
   show();assert(!buttons[key].hidden,lot.place+" · "+key);buttons[key].onclick();
 }
 function tick(n,keys=[],pad=null,hz=60){
   for(let i=0;i<n;i++)ride.tick(clock+=1000/hz,1/hz,new Set(keys),[0,0],pad);
 }
 const add=p=>people.set(p.me.id,{id:p.me.id,avatar:p.me,position:p.me});
 return {me,buttons,press,tick,add,show};
}
for(const lot of carRentals){
 const pilot=make("driver",lot);
 pilot.press("daegu-car");
 assert.equal(pilot.me.parkedRiver?.kind,"roadMoto",lot.place);
 assert(!pilot.me.parkedCar);
 pilot.press();assert.equal(pilot.me.daeguRide?.seat,0);
 pilot.press();assert(pilot.me.parkedRiver,lot.place+" dismount");
 pilot.press();assert.equal(pilot.me.daeguRide?.kind,"roadMoto");
 pilot.tick(23,["w"]);assert(Math.hypot(pilot.me.vx,pilot.me.vy)>2.5,lot.place+" departure");
 pilot.tick(30,[],{split:true,turn:0,power:0,brake:true});pilot.press();
 Object.assign(pilot.me,carRentals[(carRentals.indexOf(lot)+1)%carRentals.length].access);
 pilot.press("river-return");
 assert(!pilot.me.parkedRiver);
}
const lot=carRentals[2],pilot=make("host",lot),guest=make("friend",lot),extra=make("extra",lot);
pilot.press("daegu-car");pilot.press();
guest.add(pilot);guest.press();
assert.equal(guest.me.daeguRide.driver,"host");
assert.equal(guest.me.daeguRide.seat,1);
extra.add(pilot);extra.add(guest);extra.show();
assert(extra.buttons.river.hidden);
const occupied=[];
registerRoadBikes([pilot.me,guest.me],pilot.me,occupied,()=>true);
assert.equal(occupied.length,1,"driver and passenger share one body");
assert(bikeFits(occupied[0]),"ignore own motorcycle");
occupied[0].ownBike=false;
assert(!bikeFits(occupied[0]),"block a second motorcycle");
roadUsers.length=0;
pilot.tick(150,[],{split:true,power:1,turn:0});
assert(!riverZone(localDaegu(pilot.me)));
assert(Math.hypot(pilot.me.vx,pilot.me.vy)>19);
pilot.tick(8,["w","d"]);guest.tick(1);
assert.equal(guest.me.heading,pilot.me.heading);
const pose={...guest.me};
alignRiver(pose,()=>pilot.me);
assert.equal(pose.daeguRide.steer,pilot.me.daeguRide.steer);
const seat=p=>riverSeat(p,1000,.1,[new Vector3(),new Vector3()]);
const driver=seat(pilot.me),rear=seat(guest.me);
assert(driver.bank>.1&&driver.bank<.6);
assert.equal(rear.bank,driver.bank);
assert(Math.hypot(driver.x-rear.x,driver.y-rear.y)>.5);
const group=new Group(),draw=drawRiverRides(group);
draw({me:guest.me,clock:1000,peers:[pilot.me]},{position:localDaegu(pilot.me)});
assert.equal(group.children.filter(c=>c.visible).length,1);
assert(!rentRoadBike(lot,new Map([["occupied",{avatar:{parkedRiver:daeguPoint(lot)}}]]),10));
pilot.press();assert(pilot.me.daeguRide,"no dismount while moving");
pilot.tick(140,[],{split:true,power:0,turn:0,brake:true});pilot.press();guest.tick(1);
assert(!guest.me.daeguRide&&!guest.me.parkedRiver&&pilot.me.parkedRiver);
console.log(carRentals.length,"road motorcycle depots, remount, return, mobile controls, lean and passenger sync.");
