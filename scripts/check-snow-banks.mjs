import assert from "node:assert/strict";
import * as T from "three";
import {waterLight} from "../public/water-shader.js";
import {gradePalaceMeshes} from "../public/gyeongbok-terrain.js";
import {kerbMesh,kerbStoneMesh} from "../public/street-kit-mesh.js";
import {lineSections} from "../public/street-kit.js";
import {edgingMesh} from "../public/edging.js";
import {gyeongjuStreets} from "../public/gyeongju-streets.js";
import {pohangStreets,roadLevel} from "../public/pohang-streets.js";
import {cityGrid} from "../public/daegu-art-grid.js";
import * as layout from "../public/daegu-layout.js";
import {terrain} from "../public/daegu-art-terrain.js";
import {addWalkways} from "../public/daegu-sidewalk-scene.js";

globalThis.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
const root=new T.Group(),camera=new T.PerspectiveCamera(),weather=waterLight(T).surfaceWeather;
function inspect(stone){
  const lod=stone.snowBank;
  assert(lod?.isLOD);
  const look=()=>{camera.updateMatrixWorld(true);lod.update(camera);};
  camera.position.copy(lod.bounds.center);
  weather.value.y=0;look();assert(!lod.bank,"no geometry for dry roads");
  camera.position.x+=3000;weather.value.y=.63;look();assert(!lod.bank,"nothing built in distance");
  camera.position.x-=3000;look();
  const mesh=lod.bank;
  assert(mesh.visible&&mesh.receiveShadow&&!mesh.castShadow);
  const g=mesh.geometry;
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
  assert(g.index.count&&g.index.array.every(i=>i<g.attributes.position.count));
  const shader={vertexShader:T.ShaderLib.lambert.vertexShader,uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.bankWeather,weather);
  assert(shader.vertexShader.includes("transformed.y-=uv.x"));
  weather.value.y=0;look();assert(!mesh.visible);
  weather.value.y=.6;look();assert.equal(lod.bank,mesh);
  return g;
}
const path=[{x:0,z:0},{x:23,z:0}],lane=lineSections(path,{height:.085,ramp:false});
const seoul=kerbStoneMesh(lane,()=>.021);
seoul.userData.followTerrain=true;root.add(seoul);
for(const _ of gradePalaceMeshes(T,[seoul],({x})=>(x-300)*.15)){}
assert.equal(seoul.snowBank.parent,root,"snow must survive the Seoul batch merge");
const p=inspect(seoul).attributes.position;
for(let i=0;i<p.count;i++){
  assert(p.getZ(i)>-.34&&p.getZ(i)<.42,"inside the gutter");
  const above=p.getY(i)-p.getX(i)*.15;
  assert(above>-.01&&above<.38);
  if(i%6===3)assert(above>.13,"raised crown");
}
inspect(edgingMesh([{points:path}]));
for(const [streets,y] of [[pohangStreets(),roadLevel],[gyeongjuStreets(),.016]]){
  const mesh=kerbMesh(streets.sections.slice(0,48),()=>y,{flat:true});
  inspect(mesh);
}
const tile=cityGrid(layout).at(-6724,2119);
const t=new T.Mesh(terrain(tile,3),new T.MeshStandardMaterial());
addWalkways(tile,t);
const snow=inspect(t.children[0]);
let released=false;
snow.addEventListener("dispose",()=>released=true);
t.userData.releaseWalks();
assert(released,"Daegu tile must release its snow");
console.log("Four-city kerb snow, sloped streets, garden edging, dry/near/far filtering and tile release passed");
