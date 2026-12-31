// node scripts/check-avatar-springs.mjs <local path to Three r180's three.module.js>
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {readFileSync} from "node:fs";
import {makeWalkerModels} from "../public/walker-model.js";
import {pavingContact} from "../public/paving-contact.js";
import {HAIR_STYLES} from "../public/avatar-hair.js";
import {springBoneClasses} from "../public/three-vrm-springbone.js";
const notice=readFileSync(new URL("../public/three-vrm-springbone-license.txt",import.meta.url),"utf8");
assert(notice.includes("pixiv Inc.")&&notice.includes("MIT License"));
const T=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:"three");
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),
  measureText:s=>({width:16*s.length})},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const props=()=>Object.assign(()=>{},{dispose(){}});
const root=new T.Group(),models=makeWalkerModels(T,root,{wx:n=>n,wz:n=>n},props);
const model=models.create(0xe67f62,null,null,"motion");
const person={x:50000,y:40000,heading:0,character:"woman",look:{hair:"twintails",hairColor:"auburn",outfit:"jacket"}};
const paving=pavingContact(T),zero=()=>0;
let now=5000;
function frame(rate=60,secondaryMotion=true,terrain=null){
  const delta=1/rate;
  models.update(model,person,{now:now+=delta*1000,clock:now,delta,floor:0,terrain,paving,turnEase:1-Math.exp(-22*delta),secondaryMotion});
  root.updateMatrixWorld(true);
}
const dynamic=new Set(["long","wavy","bob","layered","ponytail","twintails","braids"]);
const v=new T.Vector3(),rest=new T.Vector3();
function displacement(){
  const {mesh}=model.hairSpring,{position,skinWeight}=mesh.geometry.attributes;
  assert(mesh.visible&&mesh.isSkinnedMesh&&!model.hairMesh.visible);
  let max=0;
  for(let i=0;i<position.count;i++){
    rest.fromBufferAttribute(position,i);
    mesh.getVertexPosition(i,v);
    const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
    assert(Math.abs(1-sum)<1e-6);
    const d=v.distanceTo(rest);
    assert(Number.isFinite(d)&&d<.69,"bounded displacement");
    if(rest.y>.29)assert(d<1e-5,"scalp stays attached");
    max=Math.max(max,d);
  }
  return max;
}
for(const hair of HAIR_STYLES){
  person.look.hair=hair;person.x+=100;person.heading=0;
  frame();
  if(!dynamic.has(hair)){assert(!model.hairSpring&&model.hairMesh.visible);continue;}
  assert(displacement()<1e-5);
  for(let i=0;i<35;i++){person.y-=.061;frame();}
  person.heading=90;
  for(let i=0;i<5;i++)frame();
  assert(displacement()>.012,hair+" bends");
  assert(model.pouchJoint.quaternion.angleTo(new T.Quaternion())>.006);
  for(let i=0;i<96;i++)frame();
  assert(displacement()<.085,hair+" settles");
}
person.look.hair="twintails";
for(const rate of [20,60,120]){
  person.heading=0;person.x-=100;frame(rate);
  for(let i=0;i<rate;i++){person.y-=4/rate;frame(rate);}
  person.heading=90;
  for(let i=0;i<rate/10;i++)frame(rate);
  const d=displacement();assert(d>.05);
  console.log(rate+" Hz turn, furthest moving vertex (local)",d.toFixed(3));
  person.y+=300;frame(rate);
  assert(displacement()<1e-5,"teleport resets");
}
const boneCount=model.hairSpring.bones.length;
assert.equal(boneCount,7);
assert(Object.hasOwn(springBoneClasses(T),"VRMSpringBoneJoint"));
const original=model.hairSpring;
models.setDistant(model,true);frame();
assert(model.hairMesh.visible&&!original.mesh.visible&&!original.ready&&!model.hairMesh.geometry.attributes.skinWeight);
models.setDistant(model,false);frame();
assert(model.hairSpring===original&&displacement()<1e-5);
frame(60,false);assert(!original.mesh.visible&&model.hairMesh.visible);
person.look.outfit="coat";frame();assert.equal(model.itemSpring.type,"scarf");
assert(model.pouchJoint.quaternion.equals(new T.Quaternion()));
person.look.hair="ponytail";person.look.headwear="cap";frame();
assert.equal(model.cut,"crop");assert(!model.hairSpring&&!original.mesh.parent);
person.look.headwear="none";person.preview=true;frame();
assert(!model.hairSpring);
person.preview=false;frame();assert.equal(model.hairSpring.links.length,3);
const peer=models.create(0x114477,null,null,"another");
models.update(peer,person,{now,clock:now,secondaryMotion:true});
assert.equal(peer.hairSpring.mesh.geometry,model.hairSpring.mesh.geometry);
assert.notEqual(peer.hairSpring.mesh.skeleton,model.hairSpring.mesh.skeleton);
// Off-rig clothing must return to its own mount after changing or swimming.
for(const outfit of ["jacket","hanbok","tee","dress","coat","jacket"]){
  person.look.outfit=outfit;frame();
  assert(model.layers.filter(l=>!l.mesh.parent).length>=9);
  for(const {mesh,mount} of model.layers)assert.equal(mesh.parent,mesh.visible?mount:null,outfit);
  assert.equal(model.jacket.parent===model.garb,outfit==="jacket");
  assert.equal(model.overcoat.parent===model.garb,outfit==="coat");
  assert.equal(model.jersey.parent===model.chest,outfit==="tee");
}
person.beachSuit="tide";frame();assert(!model.jacket.parent);
delete person.beachSuit;frame();assert.equal(model.jacket.parent,model.garb);
models.dispose(peer);models.dispose(model);

// Regression for the jacket side seam in the close-up turn preview.
// Sample actual skinned trouser vertices against the posed outer shell.
const turner=models.create(0xe67f62,null,null,"motion");
const actor={x:0,y:0,character:"woman",look:{hair:"twintails",outfit:"jacket"}};
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
const ray=new T.Ray(),hit=new T.Vector3(),relative=new T.Matrix4();
for(let i=0;i<=57;i++){
  const t=i/60,speed=3.85*smooth((t+.1)/.25),heading=7+97*smooth((t-.68)/.24);
  const vx=speed*Math.sin(heading*Math.PI/180),vy=-speed*Math.cos(heading*Math.PI/180);
  actor.x+=vx/60;actor.y+=vy/60;
  Object.assign(actor,{heading,vx,vy,running:true,stepping:true});
  models.update(turner,actor,{now:5000+i*1000/60,clock:5000+i*1000/60,delta:1/60,
    terrain:zero,paving,turnEase:1-Math.exp(-22/60),detailHands:true,secondaryMotion:true});
  if(i<51)continue;
  root.updateMatrixWorld(true);
  const jacket=turner.jacketFabric,g=jacket.geometry,idx=g.index.array;
  const points=Array.from({length:g.attributes.position.count},(_,k)=>jacket.getVertexPosition(k,new T.Vector3()));
  for(const {bottom} of turner.legs){
    relative.copy(jacket.matrixWorld).invert().multiply(bottom.matrixWorld);
    for(let k=0;k<bottom.geometry.attributes.position.count;k++){
      bottom.getVertexPosition(k,v).applyMatrix4(relative);
      if(v.y<-.141||v.y>-.02||Math.abs(v.z)>.09||Math.abs(v.x)<.18)continue;
      ray.origin.set(0,v.y,v.z);ray.direction.set(Math.sign(v.x),0,0);
      let depth=0;
      for(let j=0;j<idx.length;j+=3){
        if(ray.intersectTriangle(points[idx[j]],points[idx[j+1]],points[idx[j+2]],false,hit))depth=Math.max(depth,Math.abs(hit.x));
      }
      if(depth>0)assert(Math.abs(v.x)<depth+.0005,"trousers pierce side seam in frame "+i);
    }
  }
}
models.dispose(turner);
// The same model can walk, ride in either seat, and walk again.
const rider=models.create(0x4089ac,null,null,"driver");
const pose=seat=>models.update(rider,{x:0,y:0,heading:0,character:"woman",look:{hair:"long"}},
  {now:now+=17,clock:now,delta:1/60,seat,secondaryMotion:false});
const casters=()=>{
  const nodes=[];
  rider.group.traverse(n=>{if(n.castShadow)nodes.push(n.id);});
  return nodes;
};
pose(null);
const initial=casters();
assert(initial.length);
for(const driver of [true,false]){
  pose({x:0,y:0,heading:0,base:.45,chair:{x:.4,y:.6,z:0},driver});
  assert.deepEqual(casters(),[],"seated passenger shadows must not flash on bodywork");
  pose(null);
  assert.deepEqual(casters(),initial,"restore the original pedestrian shadow");
}
models.dispose(rider);
assert(!root.children.length);
console.log("SpringBone: 15 styles, 7 moving cuts, two accessories, skin weights, LOD, reset, caps, preview and isolated rigs passed on Three r"+T.REVISION);
