import assert from "node:assert/strict";
import {Raycaster,Vector3} from "three";
import {carSpecs} from "../public/daegu-car.js";
import {makeRentalCar} from "../public/daegu-car-model.js";
import {trafficGeometry} from "../public/daegu-traffic-geometry.js";
import {coachProfiles} from "../public/daegu-coachwork.js";

// Validate the actual production buffers rather than screenshots or colours.
const roofs=new Set();
for(const [id,spec] of Object.entries(carSpecs)){
  const {group}=makeRentalCar(0x8899aa,id);
  const {body,windows,v}=trafficGeometry(id,false),far=trafficGeometry(id,true);
  const p=coachProfiles[id];
  if(p){
    assert.equal(p.path[0][0],v.rear,id+" hatch meets the deck");
    assert.equal(p.path.at(-1)[0],v.front,id+" windscreen meets bonnet");
    for(const z of [v.roofRear,v.roofFront])assert(p.path.some(row=>row[0]===z),id+" roof station");
    assert(p.path.every(([z],i)=>!i||p.path[i-1][0]<z),id+" ordered roof");
    assert(p.posts.every(i=>i>=p.pillar&&i<p.path.length-1),id+" valid window posts");
  }
  const triangles=g=>g.index.count/3;
  assert(triangles(body)<22000&&triangles(far.body)<3300,id+" traffic detail budget");
  for(const geom of new Set([body,windows,far.body,...group.children.map(o=>o.geometry)])){
    assert(geom.attributes.position,id+" vertices");
    for(const attr of Object.values(geom.attributes)){
      assert(attr.array.every(Number.isFinite),id+" valid geometry");
    }
  }
  for(const g of [body,far.body]){
    const kinds=new Set(g.attributes.panel.array);
    assert(kinds.has(2)&&kinds.has(3),id+" both sets of lights survive LOD");
  }
  // The opaque panels must not hide the road from the driver's eye.
  group.updateMatrixWorld(true);
  const eye=new Vector3(spec.seatX,spec.seatY+.79,spec.frontZ+.08);
  const ray=new Raycaster(eye,new Vector3(0,0,1));
  const solids=group.children.filter(o=>o.visible&&!o.material.transparent);
  assert(!ray.intersectObjects(solids).length,id+" forward visibility");
  const pos=body.attributes.position;
  const envelope=Array(12).fill(0);
  for(let i=0;i<pos.count;i++){
    const bin=Math.min(11,Math.max(0,Math.floor((pos.getZ(i)/spec.length+.5)*12)));
    envelope[bin]=Math.max(envelope[bin],Math.round(pos.getY(i)*20));
  }
  roofs.add(envelope.join(","));
}
assert.equal(roofs.size,Object.keys(carSpecs).length,"distinct silhouettes without paint or badges");
console.log(roofs.size,"distinct silhouettes with driver visibility, lamp and geometry budgets checked.");
