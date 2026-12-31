import assert from "node:assert/strict";
import * as T from "three";
import {nearbyConstruction} from "../public/gyeongju-construction.js";
import {makeDepthCovers} from "../public/depth-cover.js";

// Turning while the district is loading must not omit any buildings.
const eye={x:45,z:45},motion={x:8,z:0};
const jobs=nearbyConstruction(eye,{*finishSteps(){}},motion);
const order=[];
for(const x of [-45,45,135,225,-135])jobs.add({x,z:45},()=>order.push(x));
const stream=jobs.assemble();
stream.next();stream.next();
assert.deepEqual(order,[45,135]);
eye.x=-135;motion.x=-8;
for(const _ of stream){}
assert.deepEqual(order,[45,135,-135,-45,225]);

// At the 14 m hysteresis edge, an inactive facade should neither render
// twice nor lose track of material changes when the player doubles back.
const root=new T.Group(),covers=makeDepthCovers(T),p=new T.Vector3();
const mat=new T.MeshStandardMaterial(),wall=new T.Mesh(new T.BoxGeometry(10,10,1),mat);
root.add(wall);root.updateMatrixWorld(true);
assert.equal(covers.sweep(root,p),1);
const cover=wall.children[0];
assert(!cover.material.colorWrite&&cover.material.depthWrite);
p.x=115;
assert.equal(covers.sweep(root,p),1);
p.x=135;
assert.equal(covers.sweep(root,p),0);
assert.equal(wall.children.length,0);
wall.geometry=new T.BoxGeometry(8,8,1);mat.transparent=true;
p.x=0;
assert.equal(covers.sweep(root,p),0);
mat.transparent=false;
for(let i=0;i<40;i++){
  p.x=0;
  assert.equal(covers.sweep(root,p),1);
  assert.equal(wall.children[0],cover);
  assert.equal(cover.geometry,wall.geometry);
  p.x=135;
  assert.equal(covers.sweep(root,p),0);
}
p.x=0;covers.sweep(root,p);covers.clear();
assert.equal(wall.children.length,0);
console.log("Gyeongju block priorities, teleport, depth cover reuse and material changes passed");
