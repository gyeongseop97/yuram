import assert from "node:assert/strict";
import {pavingContact} from "../public/paving-contact.js";

// Only face() is needed here. No GPU or external Three dependency.
class Point {
  fromArray([x,y,z]){this.x=x;this.y=y;this.z=z;return this;}
}
const paving=pavingContact({Vector3:Point});
function quad(x,z,y0,y1=y0){
  paving.face([[x,y0,z],[x+1,y1,z],[x+1,y1,z+1],[x,y0,z+1]],[0,1,2,0,2,3]);
}
// A thin tile, the underside of a board, its tread and an upper storey
// all overlap the same X/Z. The default query must never climb a stair.
for(const y of [.19,.009,.13,3,-.002])quad(-6.5,5.5,y);
for(const [x,z] of [[-6,6],[-6.5,6],[-5.75,5.8],[-6.15,6.4]]){
  assert.equal(paving.height(x,z,0),.009);
  assert.equal(paving.height(x,z,0,.205),.19);
  assert.equal(paving.height(x,z,.04),.13);
  assert.equal(paving.height(x,z,.2,.205),.2);
  assert.equal(paving.height(x,z,2.985),3);
}
quad(0,0,.02,.22);
assert.ok(Math.abs(paving.height(.25,.55,0)-.07)<1e-8);
assert.equal(paving.height(.75,.48,0),0);
assert.ok(Math.abs(paving.height(.75,.48,0,.205)-.17)<1e-8);
assert.equal(paving.height(2,2,.35),.35);
assert.equal(paving.height(100,100,-.83),-.83);
console.log("Stair and paving queries passed across cells and storeys.");
