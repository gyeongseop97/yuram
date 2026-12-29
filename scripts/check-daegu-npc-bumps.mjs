import assert from "node:assert/strict";
import {contact,roadUsers} from "../public/daegu-contact.js";
import {carSpecs} from "../public/daegu-car.js";
import {addWalkers} from "../public/daegu-pedestrians.js";
import {createNpcBumps} from "../public/daegu-npc-bumps.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";

const me={id:"driver",...daeguPoint({x:0,z:0}),daeguRide:{kind:"car"}},time=1795724489000;
const peer={id:"player",...daeguPoint({x:0,z:-2.7})};
const state={me,peers:[peer],clock:time},spec=carSpecs.sedan;
for(const speed of [1,7,29,-18]){
 const sign=Math.sign(speed);
 const p={...peer,id:"outing-123",heading:80,y:40000-2.7*sign};
 const bumps=createNpcBumps(q=>Math.abs(q.z)<8);
 const car={heading:0,h:0,speed,x:0,z:0,slide:0};
 roadUsers.length=0;
 addWalkers([p,me],state,[],()=>0,bumps);
 assert.equal(roadUsers.length,1);
 assert(!contact({...car,h:6},{...car,z:-.8*sign},spec,roadUsers,time));
 assert.equal(bumps.sample(p,time+50),p);
 for(const ms of [0,170,310]){
   assert(!contact(car,{...car,z:-.8*sign},spec,roadUsers,time+ms));
   assert.equal(car.speed,speed);
 }
 const q=bumps.sample(p,time+330);
 assert.equal(q.tumble.crossed,Math.abs(speed)>3);
 assert(q.tumble.lift>0&&Math.abs(q.y-40000)<8);
 assert((q.y-p.y)*sign<0);
 const locals=[];
 bumps.update(locals,time+400,me);
 assert.equal(locals[0].id,p.id);
 roadUsers.length=0;
 addWalkers([q],state,[],()=>0,bumps);
 assert.equal(roadUsers.length,0);
 const walk={...p,x:p.x+4};
 assert.equal(bumps.sample(walk,time+6700),walk);
 assert.equal(bumps.sample(walk,time+6800).tumble,undefined);
}
roadUsers.length=0;
addWalkers([{...peer}],state,[],()=>0,createNpcBumps(()=>true));
const car={heading:0,h:0,speed:22,x:0,z:0,slide:0};
assert(contact(car,{...car,z:-.8},spec,roadUsers,time));
assert.equal(car.speed,0);
console.log("NPC flight, sidestep, reverse, recovery, occlusion and player braking passed.");