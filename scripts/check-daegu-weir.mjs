import assert from "node:assert/strict";
import * as T from "three";
import {spans,bridgeLevel} from "../public/daegu-west-bridges.js";
import {atWeir,plazas,island,tower,weirY,spillway} from "../public/daegu-weir.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {westBridges} from "../public/daegu-west-bridge-scene.js";

const bridge=spans.find(s=>s.path);
assert.ok(bridge.total>805&&bridge.total<835&&bridge.half>6);
for(const r of bridge.runs){
  for(const side of [-5.38,0,5.38]){
    const p={x:r.a.x+r.dx*r.len*.5-side*r.dz,z:r.a.z+r.dz*r.len*.5+side*r.dx};
    assert.equal(surfaceAt(p.x,p.z),weirY);assert.ok(daeguWalkable(p));
  }
}
for(const p of plazas){
  let last=weirY;
  for(let j=-28;j<48;j++){
    const [x,z]=atWeir(p,-4,j*.5),h=surfaceAt(x,z);
    assert.ok(daeguWalkable({x,z}),"lookout entry blocked");
    assert.ok(Math.abs(h-last)<.21,"ledge between road and lookout");last=h;
  }
  assert.equal(last,weirY+p.y);
  assert.equal(bridgeLevel(...atWeir(p,0,34)),undefined);
}
const [x,z]=atWeir(tower,0,3.1);
assert.ok(!daeguWalkable({x,z}),"mast must be solid");
for(let d=0;d<spillway.len;d++){
  const [x,z]=atWeir(spillway,d,0);
  assert.equal(surfaceAt(x,z),weirY+island.y);
  assert.ok(daeguWalkable({x,z}));
}
const parent=new T.Group(),render=westBridges(parent);
render({x:0,z:0},0,0,"high");assert.equal(parent.children.length,0);
render(tower,1,0,"high");
const root=parent.children.find(g=>g.isGroup);
assert.ok(root);assert.equal(root.children.length,3);
const [structure,glow,water]=root.children;
assert.ok(!glow.visible&&water.visible);
render(tower,2,.8,"high");assert.ok(glow.visible);
assert.equal(water.material.uniforms.clock.value,2);
for(const m of root.children){
  assert.ok(m.geometry.index.count<120000);
  for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
}
render({x:0,z:0},4,1,"low");assert.ok(!root.visible);
console.log("Ureukgyo, both platforms, island spur and visibility passed.",structure.geometry.index.count/3,"fixed triangles");
