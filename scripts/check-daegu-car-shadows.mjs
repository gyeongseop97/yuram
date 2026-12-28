import assert from "node:assert/strict";
import {Group,PerspectiveCamera} from "three";
import {carShadows} from "../public/daegu-car-shadows.js";
import {drawCars} from "../public/daegu-car-scene.js";
import {carSpecs,carRentals} from "../public/daegu-car.js";
import {drivingHeight} from "../public/daegu-car-motion.js";
import {deckSections} from "../public/daegu-overpass.js";
import {roadUsers} from "../public/daegu-contact.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {surfaceAt} from "../public/daegu-art-grid.js";

const label="daegu-car-contact",camera=new PerspectiveCamera();
const group=new Group(),shadows=carShadows(group),contact=group.getObjectByName(label);
assert(contact.material.transparent&&!contact.material.depthWrite&&contact.material.depthTest);
assert(!contact.castShadow&&!contact.receiveShadow);
const {data,width,height}=contact.material.map.image;
const density=(u,v)=>data[4*(Math.floor((.5+u/3.1)*width)+width*Math.floor((.5+v/2.5)*height))+3];
for(const s of [-1,1])for(const t of [-1,1]){
  assert(density(.84*s,.6*t)>density(0,0));
  assert.equal(density(1.53*s,1.23*t),0);
}

// The upper and lower roads share the same plan position. Every corner
// and tyre contact must stay on the selected level, including on ramps.
const ramp=deckSections().find(s=>s.a.y-s.a.g>5&&s.half>3&&Math.abs(s.a.y-s.b.y)>.13);
assert(ramp);
const {x,z,y}=ramp.a,heading=Math.atan2(ramp.ux,-ramp.uz)*180/Math.PI;
camera.position.set(x,5,z);
for(const h of [y,surfaceAt(x,z)]){
  shadows.begin(camera,1,"low");
  for(const spec of Object.values(carSpecs))shadows.add(spec,x,z,heading,h,spec);
  shadows.finish();
  const g=contact.geometry,p=g.attributes.position;
  assert(contact.visible&&contact.material.opacity>.5);
  const models=Object.values(carSpecs);
  assert.equal(g.drawRange.count,96*models.length);
  for(const [k,spec] of models.entries()){
    for(let i=k*25;i<(k+1)*25;i++){
      const road=drivingHeight(p.getX(i),p.getZ(i),h);
      assert(Math.abs(road-h)<.95&&Math.abs(p.getY(i)-road-.026)<.002);
    }
    for(const j of [6,8,16,18]){
      const i=k*25+j,dx=p.getX(i)-x,dz=p.getZ(i)-z;
      assert(Math.abs(Math.abs(dx*ramp.ux+dz*ramp.uz)-spec.axle*.5)<.002);
      assert(Math.abs(Math.abs(dx*ramp.uz-dz*ramp.ux)-(spec.width*.5-.143))<.002);
    }
  }
}
shadows.begin(camera,0,"high");
for(let i=0;i<48;i++)shadows.add({},x+i,z,heading,y,carSpecs.sedan);
shadows.finish();
assert.equal(group.children.length,1);
assert.equal(contact.geometry.drawRange.count,48*96);
shadows.begin(camera,0,"high");shadows.finish();
assert(!contact.visible);

// Sun projection moves with the car without writing back to the shared
// shadow map. Test the physical direction, not just mesh visibility.
function extent(sun,offset=0,moving=true,night=0){
  shadows.begin(camera,night,"high",sun,3);
  shadows.add(group,x+offset,z,37,y,carSpecs.gt,0,moving);
  shadows.finish();
  const shade=group.getObjectByName("daegu-car-sun");
  assert(!shade.castShadow&&!shade.receiveShadow&&!shade.material.depthWrite);
  if(!shade.visible)return null;
  const g=shade.geometry,p=g.attributes.position;
  let lo=Infinity,hi=-Infinity;
  for(let i=0;i<g.drawRange.count;i++){
    const j=g.index.getX(i),u=p.getX(j)-x;
    assert(Math.abs(p.getY(j)-y)<1);
    lo=Math.min(lo,u);hi=Math.max(hi,u);
  }
  return [lo,hi];
}
const east={x:.85,y:.52,z:0},west={...east,x:-.85};
const a=extent(east),b=extent(west),c=extent(east,.46);
assert(a[0]<b[0]-1&&b[1]>a[1]+1);
assert(Math.abs(c[0]-a[0]-.46)<.03);
assert.equal(extent(east,0,false),null);
assert.equal(extent(east,0,true,1),null);
assert.equal(extent({...east,y:-.5}),null);
shadows.begin(camera,0,"high",west,3);
for(let i=0;i<80;i++)shadows.add({},x+i*.3,z,i*5,y,carSpecs.suv);
shadows.finish();
const sunBatch=group.getObjectByName("daegu-car-sun").geometry;
assert(sunBatch.drawRange.count>=80*4*9);
assert(sunBatch.index.array.subarray(0,sunBatch.drawRange.count).every(i=>i<sunBatch.attributes.position.count));

// Local driver, passenger, parked peer, vacant rental bay and ambient traffic.
let refreshes=0;
const world=new Group(),render=drawCars(world,null,()=>refreshes++),lot=carRentals[6];
camera.position.set(lot.x,4,lot.z);
const ride={kind:"car",id:"car-daegu",model:"sport",start:900};
const me={...daeguPoint({x:lot.x+12,z:lot.z}),heading:91,daeguRide:ride,id:"me"};
const peers=[{...me,id:"guest",daeguRide:{...ride,driver:"me"}},
  {id:"friend",parkedCar:{...daeguPoint({x:lot.x-14,z:lot.z}),heading:45,id:"car-suseong",model:"gt"}}];
for(const quality of ["low","medium","high"]){
  render({clock:1000,me,peers},camera,.8,quality);
  const {geometry}=world.getObjectByName(label);
  const p=geometry.attributes.position;
  const centres=Array.from({length:geometry.drawRange.count/96},(_,i)=>i*25+12);
  const close=(x,z)=>centres.filter(i=>Math.hypot(p.getX(i)-x,p.getZ(i)-z)<.003).length;
  assert.equal(close(lot.x,lot.z),0,"no showroom car or ghost shadow");
  for(const offset of [12,-14])assert.equal(close(lot.x+offset,lot.z),1);
  const traffic=roadUsers.filter(q=>q.ambient&&Math.hypot(q.x-lot.x,q.z-lot.z)<65);
  assert(traffic.length&&traffic.every(q=>close(q.x,q.z)===1));
  const shells=world.children.filter(n=>n.name==="대구 도로 교통"&&n.visible);
  assert(shells.some(n=>n.receiveShadow)&&shells.every(n=>!n.castShadow));
}
// A 75ms sun-map interval can hold a caster nearly two metres behind.
// Follow the same car through driving, parking and driving again.
const car=world.children.find(n=>n.name.startsWith("유람 렌터카 ")&&Math.abs(n.position.x-lot.x-12)<.01);
const parked=world.children.find(n=>n.name.startsWith("유람 렌터카 ")&&Math.abs(n.position.x-lot.x+14)<.01);
assert(parked.children.some(n=>n.castShadow));
const start=refreshes;
for(let i=1;i<=12;i++){
  me.x+=100/3.6/60;
  render({clock:1000+i*1000/60,me,peers},camera,0,"medium");
  assert(car.visible&&car.parent===world&&car.children.some(n=>n.receiveShadow));
  assert(car.children.every(n=>!n.castShadow));
  const p=world.getObjectByName(label).geometry.attributes.position;
  assert(Math.abs(p.getX(12)-car.position.x)<.002,"contact shadow lags behind driver");
}
assert.equal(refreshes,start,"driving must not force a city shadow redraw every frame");
me.daeguRide=null;
me.parkedCar={...ride,x:me.x,y:me.y,heading:me.heading};
render({clock:1300,me,peers:peers.slice(1)},camera,0,"medium");
assert(car.children.some(n=>n.castShadow)&&refreshes===start+1);
me.daeguRide=ride;
delete me.parkedCar;
render({clock:1400,me,peers},camera,0,"medium");
assert(car.children.every(n=>!n.castShadow)&&refreshes===start+2);
console.log("Vehicle contact shadows follow tyres, ramp levels, parked cars and shared traffic in one batch.");
