import assert from "node:assert/strict";
import * as T from "three";
import {laneWear,wearSheet,paintWheelPaths} from "../public/street-wear.js";
import {pohangStreets,seafront,landLevel} from "../public/pohang-streets.js";
import {gyeongjuWalkable} from "../public/gyeongju-layout.js";
import {bukchonPaths,bukchonWalkable,bukchonSurfaceGrade} from "../public/bukchon-layout.js";
import {sampleMeshHeight} from "../public/gyeongbok-terrain.js";
import {addStreetService,sideRuns,bukchonRuns} from "../public/street-service.js";
import {gyeongjuStreets} from "../public/gyeongju-streets.js";
import {corridorProfile,corridorBranches,insideCorridorPolygon} from "../public/sejong-corridor-layout.js";
import {wheelMesh} from "../public/street-kit-mesh.js";
import {roads} from "../public/daegu-layout.js";
import {lanePlan,laneGeometry} from "../public/daegu-lanes.js";
import {roadGrain} from "../public/daegu-paving-materials.js";

let raster;
globalThis.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:pixels=>raster=pixels.data})})};
wearSheet();
const alpha=x=>raster[4*(247*256+x)+3];
assert(alpha(40)>22&&alpha(144)>22&&alpha(92)===0&&alpha(2)===0,"distinct wheel tracks");
assert(alpha(222)>35,"missing cast cover");
function verify(wear,name){
  const mesh=wheelMesh(wear,.004);
  assert(mesh.material.transparent&&!mesh.material.depthWrite);
  assert(wear.position.every(Number.isFinite)&&wear.uv.every(Number.isFinite));
  assert(wear.index.every(k=>k*3<wear.position.length));
  assert(wear.covers>2&&wear.length>180);
  console.log(name,Math.round(wear.length),"lane metres",wear.covers,"covers");
}
const seoul=laneWear();
const row=([y,,west,east])=>({x:(west+east)/2,z:y,d:y+292,nx:1,nz:0,half:(east-west)/2});
for(let i=1;i<corridorProfile.length;i++)
  seoul.segment(row(corridorProfile[i-1]),row(corridorProfile[i]),8,
    (x,z)=>!corridorBranches.some(({outline})=>insideCorridorPolygon(x,z,outline)));
verify(seoul,"Sejong-daero");
for(const {net,busLane} of [pohangStreets(),gyeongjuStreets()]){
  const wear=laneWear();
  for(const chain of net.chains)if(!chain.roads.has(busLane))wear.street(chain,net);
  verify(wear,busLane?"Gyeongju":"Pohang");
}
const tires=laneWear();
tires.segment({x:0,z:0,nx:-.8,nz:.6,d:0,half:7},{x:60,z:80,nx:-.8,nz:.6,d:100,half:7},4);
assert.equal(tires.covers,2);
for(let i=0;i<tires.position.length;i+=3){
  assert(Math.abs(-.8*tires.position[i]+.6*tires.position[i+2])<6.85,"diagonal road boundary");
}
let lanes=0,lids=0,segments=0;
for(const r of roads){
  const plan=lanePlan(r);
  if(r.name!=="달구벌대로"||!plan||r.bridge||r.deck||r.tunnel||plan.layer)continue;
  const g={save(){},restore(){},transform(...a){assert(a.every(Number.isFinite));},
    drawImage(sheet,x,y,w,h,left,start,width,len){
      assert.equal(this.globalCompositeOperation,"source-atop");
      assert(left>=-plan.width*.5&&left+width<=plan.width*.5);
      assert(len>0);
      if(x===190)lids++;
      else lanes++;
    }};
  for(const run of laneGeometry(r).runs){
    paintWheelPaths(g,run,plan,-20000,-20000,50000);segments++;
  }
}
assert(lanes>100&&lids>20);
console.log("Dalgubeol-daero",segments,"trimmed runs",lids,"covers");
const mat=new T.MeshStandardMaterial();
roadGrain(mat,144);
const shader={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader};
mat.onBeforeCompile(shader,{});
assert(shader.fragmentShader.includes("1.-.32*roadMask-.35*wheelPath"));
assert(shader.fragmentShader.indexOf("float wheelPath=")<shader.fragmentShader.indexOf("float retained="));
const root=new T.Group(),gs=gyeongjuStreets(),ps=pohangStreets();
const anchorCounts=[
  addStreetService(root,bukchonRuns(bukchonPaths),
    (x,z)=>sampleMeshHeight(bukchonSurfaceGrade,{x:x+300,y:z+225})+.05,
    (x,z)=>bukchonWalkable(x+300,z+225),16),
  addStreetService(root,sideRuns(gs.sections,s=>s.road.kind==="street"&&s.road.width<11&&s.a.x>-3000&&s.a.z<0),
    (x,z)=>gs.rise(x,z),(x,z)=>gs.net.space(x,z)>.4&&gyeongjuWalkable({x,z}),18),
  addStreetService(root,sideRuns(ps.sections,s=>s.road.kind==="side"&&s.a.x>-1200),
    (x,z)=>landLevel+ps.rise(x,z),(x,z)=>!seafront(x,z)&&ps.net.space(x,z)>.4,20)
].map(p=>p.length);
console.log("Bukchon, Gyeongju, Pohang poles",anchorCounts);
assert(anchorCounts.every(n=>n>=2&&n<=20)&&root.children.length===3);
for(const m of root.children)assert(m.instanceMatrix.array.every(Number.isFinite));
