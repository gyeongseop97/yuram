import assert from "node:assert/strict";
import * as T from "three";
import {footWeather} from "../public/life-weather.js";
import {addSeoulPrecipitation} from "../public/seoul-weather-scene.js";

const scene=new T.Group(),stamps=footWeather(T,scene);
const me={id:"self",stepping:true,x:0,y:0};
const friend={...me,id:"friend",x:2};
const rider={...me,id:"passenger",bus:{index:1,seat:1}};
const far={...me,id:"away",x:21};
const walkers=[me,friend,rider,far],models=new Map();
for(const person of walkers){
 const group=new T.Group();
 group.position.x=person.x;
 const legs=[-1,1].map(side=>{
  const end=new T.Group();
  group.add(end);end.position.x=.018*side;
  return {end};
 });
 models.set(person.id,{group,legs,stride:1,phase:.1,grade:0});
}
const sky={snow:1,rain:0,windX:1,windZ:-.43};
const stamp=(clock,indoors=false,sparse=false)=>stamps(me,models.get(me.id),indoors,clock,sky,sparse,walkers,models);
stamp(1000);stamp(1016);
const mesh=scene.children[0];
assert.equal(mesh.count,2);
const pos=i=>{
 const mat=new T.Matrix4();
 mesh.getMatrixAt(i,mat);
 return new T.Vector3().setFromMatrixPosition(mat);
};
const initial=pos(0);
assert(initial.x<-.11);
assert(pos(1).x>1.7);
for(const m of models.values()){m.phase=.61;m.group.position.z=.41;}
stamp(1350,false,true);
assert.equal(mesh.count,4);
assert.deepEqual(initial,pos(0));
assert(pos(1).x>.11&&pos(1).z>.4);
const depth=mesh.geometry.getAttribute("imprint");
assert(depth.getX(0)<0&&depth.getX(1)>0);
const pixels=mesh.material.uniforms.sole.value.image.data;
const shades=new Set();
for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>80)shades.add(pixels[i]);
assert(shades.size>50);
stamp(12400);assert(Math.abs(depth.getX(0))<.75);
stamp(23900);assert(!mesh.visible);
stamp(24000,true);assert(!mesh.visible);
sky.snow=0;sky.rain=1;
stamp(24100);
assert.equal(scene.children.filter(m=>m.visible).length,1);
assert.equal(scene.children[1].count,1);
stamp(25000);
assert.equal(scene.children.filter(m=>m.visible).length,0);
const parent=new T.Group(),fall=addSeoulPrecipitation(T,parent);
sky.snow=1;sky.rain=0;
const frame={x:4,z:-2,floor:0,clock:13000,atmosphere:sky,pixelRatio:1,night:.8};
fall(frame);
const snow=parent.children.find(p=>p.visible);
assert(snow.isPoints&&snow.geometry.drawRange.count===720);
fall({...frame,sparse:true});
assert(snow.geometry.drawRange.count<460);
fall({...frame,inside:true});assert(!snow.visible);
console.log("One draw for alternating shoe treads, near NPCs, settled powder, rain and indoor transitions.");
