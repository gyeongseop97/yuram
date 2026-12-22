import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {church,churchDoor,churchEntry,altar,insideChurch,churchAction,churchCamera}
  from "../public/daegu-cathedral.js";
import {coastWalkable,nearbyGuide} from "../public/daegu-region.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {route} from "../public/daegu-path.js";
import {places} from "../public/daegu-sites.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {GESTURE_DURATIONS,gestureAt} from "../public/avatar-gestures.js";
import {createStreetStaff} from "../public/daegu-outdoor-staff.js";
import {stands} from "../public/daegu-counters.js";
import {cafeCounter,cafeInside} from "../public/daegu-river-cafe.js";
import {retail} from "../public/daegu-fronts.js";
import {carRentals} from "../public/daegu-car.js";
import {venueFloor} from "../public/daegu-venue.js";
import {parkPoint} from "../public/daegu-pools.js";

const local=(x,z)=>({x:church.x+x,z:church.z+z});
const world=(x,z)=>daeguPoint(local(x,z));
const step=(a,b)=>coastWalkable(b.x,b.y,{from:a});
const exit=world(0,19.5);
assert.equal(churchAction(churchDoor),"enter");
assert.equal(churchAction(churchEntry),null);
assert.equal(churchAction(exit),"exit");
assert.equal(churchAction(altar),"pray");
assert.equal(churchAction(world(4,22)),null);
assert.equal(churchAction(world(4,-11)),null);
assert.equal(churchAction(world(0,-15)),null);
assert.equal(nearbyGuide(churchEntry),null);
assert.equal(insideChurch(localDaegu(churchDoor)),false);
assert.equal(insideChurch(localDaegu(churchEntry)),true);
assert.ok(route(daeguPoint(places.gyesan),churchDoor).length);
assert.ok(!step(churchDoor,exit)&&!step(exit,churchDoor));
assert.deepEqual(route(churchDoor,altar),[]);
assert.deepEqual(route(churchEntry,churchDoor),[]);
assert.ok(step(churchEntry,exit)&&step(churchEntry,altar));
for(const [from,to] of [[churchEntry,altar],[altar,exit],[exit,world(10,0)],[world(-10,0),altar]]){
  const path=route(from,to);
  assert.ok(path.length);
  assert.ok(Math.hypot(path.at(-1).x-to.x,path.at(-1).y-to.y)<1e-5);
  let a=from;
  for(const b of path){
    const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.09);
    for(let i=1;i<=steps;i++){
      const p={x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps};
      assert.ok(step(a,p),"aisle blocked at "+JSON.stringify(localDaegu(p)));
    }
    a=b;
  }
}
for(const s of [-1,1]){
  for(let i=0;i<14;i++){
    const z=-7.6+1.72*i;
    assert.ok(!daeguWalkable(local(s*3.85,z)));
    assert.ok(daeguWalkable(local(s*3.85,z+.86)));
    assert.ok(churchCamera(local(s*3.85,z),.71));
    assert.ok(!churchCamera(local(s*3.85,z),2));
  }
  for(let z=-10;z<=20;z+=5){
    assert.ok(!daeguWalkable(local(s*7.3,z)));
    assert.ok(churchCamera(local(s*7.3,z),3));
  }
  assert.ok(!daeguWalkable(local(s*13.25,1)));
}
assert.ok(!daeguWalkable(local(0,-13.2)));
assert.ok(churchCamera(local(0,20.7),2));
assert.ok(!churchCamera(local(0,14),3));
assert.ok(churchCamera(local(0,14),8));
const worshipper={...altar,gesture:{kind:"churchPrayer",at:1000}};
assert.ok(gestureAt(worshipper,2450)?.worship&&worshipper.heading===0);
assert.equal(gestureAt(worshipper,1000+GESTURE_DURATIONS.churchPrayer),null);

// Exercise the real post placement, direction, greetings and culling code
// with a small substitute for the expensive rig and sprite renderer.
const models=[],seen=new Set();
const parent={add(group){group.parent=this;}};
const walkers={
  create(){const model={group:{visible:false}};models.push(model);return model;},
  update(model,actor,{floor,clock,chatTexture}){
    assert.equal(model.group.parent,parent);
    const p=localDaegu(actor);
    assert.equal(venueFloor(p),-1);
    assert.equal(floor,surfaceAt(p.x,p.z)+(cafeInside(p)?.04:0));
    assert.ok(Number.isFinite(floor)&&Number.isFinite(actor.heading));
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      assert.ok(daeguWalkable({x:p.x+.23*Math.sin(a),z:p.z+.23*Math.cos(a)}),model.group.name);
    }
    model.actor=actor;
    model.group.visible=true;
    if(actor.chat?.at===clock){
      assert.equal(gestureAt(actor,clock+500)?.kind,"wave");
      assert.ok(!seen.has(model.group.name),"repeated greeting");
      seen.add(model.group.name);
      assert.ok(chatTexture(actor.chat.text));
    }
  }
};
const update=createStreetStaff(parent,walkers,p=>{const q=localDaegu(p);return surfaceAt(q.x,q.z);},text=>text.length>0);
const stops=[...stands.map(daeguPoint),cafeCounter,...retail.map(r=>daeguPoint(r.access)),...carRentals.map(r=>r.access),
  daeguPoint(parkPoint(2,0)),daeguPoint({x:-2979,z:2628})];
let clock=100000;
for(const me of stops){
  update({me,clock},false);
  const visible=models.filter(m=>m.group.visible);
  assert.ok(visible.some(({actor})=>Math.hypot(actor.x-me.x,actor.y-me.y)<3.75));
  clock+=12000;
  update({me,clock},false); // standing near a greeter must not trigger another wave
  update({me,clock},true);
  assert.ok(models.every(m=>!m.group.visible));
  clock+=12000;
}
assert.equal(seen.size,stops.length); // includes both the picnic counter and the new rental desk
assert.ok(models.length<5,"reuse idle rigs");
update({me:stops[0],clock},false);
update({me:churchDoor,clock:clock+500},false);
assert.ok(models.every(m=>!m.group.visible));
console.log("Cathedral entry, navigation, prayer, collision and",seen.size,"street greeters passed.");

// The runtime loads Three from a browser import map. Supply an optional
// local Three module path to also check the real geometry without a GPU.
if(process.argv[2]){
  const {registerHooks}=await import("node:module");
  const url=pathToFileURL(process.argv[2]).href;
  registerHooks({resolve(id,context,next){return id==="three"?{url,shortCircuit:true}:next(id,context);}});
  const T=await import("three");
  const {createCathedral}=await import("../public/daegu-cathedral-scene.js");
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const root=new T.Group(),y=surfaceAt(church.x,church.z)+.04;
  const room=createCathedral(root,y);
  assert.equal(room.parent,root);
  assert.deepEqual(room.position.toArray(),[church.x,y,church.z]);
  room.updateMatrixWorld();
  let draws=0,triangles=0;
  room.traverse(o=>{
    if(!o.isMesh)return;
    draws++;
    for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
  });
  const size=new T.Box3().setFromObject(room).getSize(new T.Vector3());
  assert.ok(size.x===27&&size.z===42&&size.y>10);
  const cast=(x,z,h,dx,dy,dz)=>new T.Raycaster(new T.Vector3(church.x+x,y+h,church.z+z),
    new T.Vector3(dx,dy,dz)).intersectObject(room,true)[0]?.distance;
  assert.ok(cast(0,16.85,.74,0,0,-1)>29,"aisle blocked by geometry");
  assert.ok(Math.abs(cast(0,-11,1,0,-1,0)-1)<.005,"floor misaligned");
  assert.ok(cast(3.85,-7.6,1,0,-1,0)<.6,"missing first pew");
  assert.ok(cast(6,0,1,1,0,0)<1,"missing column");
  console.log("Cathedral scene passed.",draws,"meshes,",triangles,"triangles.");
}
