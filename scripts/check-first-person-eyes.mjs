import assert from "node:assert/strict";
import {eyeLead,makeEyeMask} from "../public/first-person-eyes.js";

// The lens moves forward gradually when looking down, including portrait FOV.
for(const fov of [57,79,87,88,100]){
  let last=eyeLead(-87,fov);
  for(let angle=-87;angle<=90;angle++){
    const lead=eyeLead(angle,fov);
    assert(lead>=last&&lead-last<.005&&lead<=.281);
    last=lead;
  }
  assert(eyeLead(68,fov)>eyeLead(0,fov));
}

const draw=makeEyeMask({MeshBasicMaterial:class{constructor(opts){Object.assign(this,opts);}}});
const hair={isMesh:true,material:{id:"hair"}},hat={isMesh:true,material:[{id:"rim"},{id:"cap"}]};
const headJoint={visible:true,traverseVisible(fn){fn(this);fn(hair);fn(hat);}};
const skinParts=[{visible:true,isMesh:true,material:{id:"collar"}},{visible:true,isMesh:true,material:{id:"neck"}}];
const model={headJoint,skinParts},parts=[hair,hat,...skinParts],originals=parts.map(m=>m.material);
for(const refresh of [true,false,true]){
  const renderer={render(){
    assert.equal(headJoint.visible,refresh);
    for(const item of skinParts)assert.equal(item.visible,refresh);
    if(refresh)for(const part of parts){
      assert.equal(part.material.depthWrite,false);
      assert.equal(part.material.colorWrite,false);
    }
    throw new Error("interrupted frame");
  }};
  assert.throws(()=>draw(renderer,{}, {},model,refresh),/interrupted frame/);
  assert(headJoint.visible&&skinParts.every(m=>m.visible));
  parts.forEach((item,i)=>assert.equal(item.material,originals[i]));
}
console.log("First-person lens, shadow and material restoration passed.");
