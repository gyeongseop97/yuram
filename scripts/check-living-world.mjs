import assert from "node:assert/strict";
import * as T from "three";
import {makeSurfaceWeather} from "../public/surface-weather.js";
import {crownIndex} from "../public/seoul-weather-scene.js";
import {snowTexture} from "../public/powder.js";
import {poseForPhoto} from "../public/photo-pairs.js";
import {validPhoto} from "../server/room-photo.mjs";
import {tableAction,panState} from "../public/home-meal.js";
import {speedLens,speedStrength} from "../public/speed-lens.js";

const snow={snow:.8,season:"winter"},clear={sun:{y:1}};
const integrate=makeSurfaceWeather(),step=makeSurfaceWeather();
integrate({},0);step({},0);
for(let t=500;t<=45000;t+=500)step(snow,t);
const depth=integrate(snow,45000).roadSnow;
assert(depth>.48&&Math.abs(depth-step(snow,45000).roadSnow)<1e-8);
assert(integrate(clear,50000).roadSnow<depth);
assert(integrate({rain:1},59000).roadWetness>.95);
assert(integrate(clear,340000).roadWetness<.03);
assert.equal(integrate({},0).roadSnow,0);
const tex=snowTexture();
assert.equal(tex,snowTexture());assert.equal(tex.wrapS,T.RepeatWrapping);
assert(tex.generateMipmaps&&new Set(tex.image.data).size>40);
const index=crownIndex(),near=[];
index.add(-4,17,3);index.add(-4,17,5);index.add(15,18,4);index.add(40,18,7);
index.around({x:0,z:16},near);assert.deepEqual(near.map(q=>q.height).sort(),[4,5]);

const camera={pan:0,tilt:0,fov:55,height:2,x:0,y:5};
for(const pose of ["hands","shoulder",null,"invalid"]){
  const photo={...camera,pose};
  assert.equal(validPhoto({id:"a".repeat(32),camera:photo}),pose!=="invalid");
  if(!pose||pose==="invalid")continue;
  const p=[{id:"a",x:-.6,y:0},{id:"b",x:.6,y:0},{id:"c",x:.9,y:0,stepping:true}];
  const a=p.slice(),b=p.slice().reverse();
  for(const r of [a,b])poseForPhoto(r,photo,{shootAt:1000},1000);
  assert.deepEqual(a,b.reverse());assert.equal(p[0].x,-.6);assert.equal(a[2],p[2]);
  if(pose==="hands")assert.equal(a[0].hand,-a[1].hand);
  else assert.equal(a[0].buddy.side,-a[1].buddy.side);
}
const table={x:0,z:0},pan={began:1000,served:{}};
assert.equal(tableAction(table,table,null,0,"a").action,"cook");
assert(!tableAction({x:3,z:0},table,pan,5000,"a"));
assert.equal(panState(pan,4999),"bake");assert.equal(panState(pan,5000),"turn");
pan.turned=5001;assert.equal(panState(pan,8000),"brown");
pan.served.a=8001;
assert.equal(tableAction(table,table,pan,9000,"a").action,undefined);
assert.equal(tableAction(table,table,pan,9000,"b").action,"eat");
assert.equal(panState(pan,121000),"empty");

const camera3=new T.PerspectiveCamera(65,1.82,.05,200),v=new T.Vector3(0,0,-31);
for(const mode of ["car","roadMoto","river","cycle","surf","skate","luge","sled","glide","ride","water","boat","transit"]){
  assert.equal(speedStrength(mode,0),0);
  assert(speedStrength(mode,8)<speedStrength(mode,24)&&speedStrength(mode,24)<1);
}
assert(speedStrength("cycle",8)>3*speedStrength("car",8));
const look=speedLens();
look.step(camera3,"ride",v,.1);assert(look.motion.z<0&&look.motion.w>.4);
look.step(camera3,"ride",v.set(0,-19,0),.1);assert(look.motion.y<0&&look.motion.z===0);
look.step(camera3,null,v,.02);assert.equal(look.motion.w,0);
console.log("Weather, tree indexing, pair poses, shared meal timeline and multi-activity exposure passed.");
