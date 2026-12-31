import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inflateSync} from "node:zlib";
import * as T from "three";
import {walkerContacts} from "../public/walker-contact.js";
import {makeSeasonFoliage} from "../public/seoul-weather-scene.js";
import {paint,pane,metal} from "../public/finish.js";
import {waterLight,waterSkyShader} from "../public/water-shader.js";
import {cloudLighting} from "../public/travel-sky.js";
import {mountainHorizon} from "../public/gyeongju-landscape.js";

// Check the actual baked file: RGB, no colour correction, two cloud layers,
// and full longitude wrapping without a black gutter on either edge.
const png=readFileSync(new URL("../public/sky-banks.png",import.meta.url));
assert.equal(png.subarray(1,4).toString(),"PNG");
const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
assert.deepEqual([w,h,png[24],png[25]],[2048,256,8,2]);
const chunks=[];
for(let i=8;i<png.length;){
 const n=png.readUInt32BE(i),type=png.subarray(i+4,i+8).toString();
 if(type==="IDAT")chunks.push(png.subarray(i+8,i+8+n));
 i+=12+n;
}
const rgb=inflateSync(Buffer.concat(chunks)),row=3*w+1;
assert.equal(rgb.length,row*h);
let rim=0,cover=0,high=0;
for(let y=0;y<h;y++){
 const start=y*row+1;
 assert.equal(rgb[start-1],0);
 rim+=Math.abs(rgb[start]-rgb[start+3*(w-1)]);
 for(let x=start;x<start+3*w;x+=3){cover+=rgb[x]/255;high+=rgb[x+2]/255;}
}
assert(rim/h<24&&cover>h*w*.04&&cover<h*w*.5&&high>cover);
assert(waterSkyShader.includes(cloudLighting));
const shader=()=>({...T.ShaderLib.standard,uniforms:{}});
for(const [material,isGlass] of [[paint(0xffffff),true],[pane(0x8899ad),true],[metal(0x838381),false]]){
 const s=shader();material.onBeforeCompile(s);
 assert.equal(s.fragmentShader.includes(cloudLighting),isGlass);
 if(isGlass){
   assert.equal(s.uniforms.coatCloud,waterLight(T).cloudMap);
   assert.equal(s.uniforms.skyWeather,waterLight(T).skyWeather);
 }
}
const seasonal=makeSeasonFoliage(T);
for(const kind of ["leaf","evergreen","ground"]){
 const material=new T.MeshStandardMaterial(),s=shader();
 seasonal.register(material,kind);seasonal.update("winter",.8);
 material.onBeforeCompile(s);
 assert.equal(s.vertexShader.includes("crownLight"),kind!=="ground");
 assert.equal(s.fragmentShader.includes("crownLight"),kind!=="ground");
 assert(s.uniforms.seasonBlend.value>0);
}
const scene=new T.Scene(),contacts=walkerContacts(T,scene);
const model={group:new T.Group(),footContact:1,shadow:{visible:false,position:{y:.012}}};
contacts.add({...model,inCabin:true},1);contacts.add({...model,ridePose:true},3);
contacts.add({...model,footContact:0},1);contacts.add(model,27**2);
contacts.flush(true);assert.equal(scene.children.length,0);
for(let i=0;i<93;i++){
 model.group.position.set(i,.25,4);contacts.add(model,16);
}
contacts.flush(true);
const mesh=scene.children[0],m=new T.Matrix4();
assert.equal(scene.children.length,1);
assert.equal(mesh.count,93);
assert.equal(mesh.castShadow,false);
mesh.getMatrixAt(92,m);
assert.equal(m.elements[12],92);assert(Math.abs(m.elements[13]-.258)<1e-5);
contacts.flush(false);assert(!mesh.visible);
const hills=new T.Group(),update=mountainHorizon(hills);
assert.equal(hills.children.length,1);
assert.equal(hills.children[0].geometry.index.count/3,1920);
update(new T.Vector3(12,13,14),0,1);assert(!hills.children[0].visible);
update(new T.Vector3(12,13,14),.4,0);assert(hills.children[0].visible);
console.log("Shared sky, reflections, seasonal crowns, 93 contacts in one draw and Gyeongju ridges passed");
