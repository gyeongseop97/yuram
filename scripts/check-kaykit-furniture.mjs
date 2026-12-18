// node scripts/check-kaykit-furniture.mjs <three-0.180-dir>
import assert from "node:assert/strict";
import {register} from "node:module";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {statSync} from "node:fs";

if(process.argv[2]){
  const path=pathToFileURL(resolve(process.argv[2],"build/three.module.js")).href;
  const loader="export function resolve(id,c,next){return id==='three'?{url:"+JSON.stringify(path)+",shortCircuit:true}:next(id,c);}";
  register("data:text/javascript,"+encodeURIComponent(loader),import.meta.url);
}
const T=await import("three");
const {loadFurniture}=await import("../public/kaykit-furniture.js");
const {buildHomePiece}=await import("../public/home-scene.js");
const {pieces}=await import("../public/home-layout.js");
const {makeShoppingStreet}=await import("../public/shopping-scene.js");
const {shops}=await import("../public/shopping-street.js");
const {createVenue}=await import("../public/daegu-venue-scene.js");
const {venuePosition,cafeTables}=await import("../public/daegu-venue.js");
const draw=new Proxy({
  measureText:s=>({width:s.length*19}),createLinearGradient:()=>({addColorStop(){}}),
  createRadialGradient:()=>({addColorStop(){}})
},{get(obj,k){return obj[k]??(()=>{});}});
globalThis.document={createElement:()=>({getContext:()=>draw})};

const names=["sofa","chair","bed","cabinet","lamp","shelf","table"];
const home=names.map(k=>buildHomePiece(k,"sea").children[0]);
const abandoned=buildHomePiece("sofa","clay").children[0],old=abandoned.geometry;
old.dispose();
const storage=new T.Group(),fronts=[];
for(const [city,points] of Object.entries(shops)){
  const shop=points.find(x=>x.kind==="furniture");assert.ok(shop);
  const update=makeShoppingStreet(storage,city,{x:0,y:0},()=>0);
  update(shop);
  const object=storage.getObjectByName(shop.name);
  fronts.push(object.children[0].children[0]);
  update(null);assert.ok(!object.visible);
}
const venue=new T.Group(),show=createVenue(venue,{});show({me:venuePosition(1,2,-4)});
const cafe=venue.children[0].children.find(q=>q.material?.isMeshStandardMaterial);
const triangles=meshes=>meshes.reduce((sum,m)=>sum+m.geometry.index.count/3,0);
const stats=()=>[triangles(home),triangles(fronts),triangles([cafe])];
const before=stats();
assert.ok(await loadFurniture());
assert.equal(abandoned.geometry,old,"late load must not resurrect disposed geometry");
const after=stats();
assert.ok(after[0]<before[0]/2);
assert.ok(statSync(new URL("../public/kaykit-furniture-data.js",import.meta.url)).size<75000);
for(const mesh of [...home,...fronts,cafe]){
  const g=mesh.geometry;
  assert.equal(g.userData.kaykit,true);assert.equal(g.groups.length,0);
  for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
  assert.ok(g.index.array.every(n=>n<g.attributes.position.count));
}
const cast=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
function height(o,x,z){
  cast.ray.origin.set(x,1.48,z);
  return cast.intersectObject(o)[0].point.y;
}
for(const style of ["sea","clay","indigo"])for(const name of names){
  const item=buildHomePiece(name,style),mesh=item.children[0];
  assert.equal(item.children.length,2,"one body plus contact shadow");
  const box=new T.Box3().setFromObject(mesh),{w,d}=pieces[name];
  assert.ok(box.min.x>=-w*.5-1e-4&&box.max.x<=w*.5+1e-4,name+" width");
  assert.ok(box.min.z>=-d*.5-1e-4&&box.max.z<=d*.5+1e-4,name+" depth");
  assert.ok(box.min.y>=-.001&&box.min.y<.02,name+" at floor");
  if(name==="sofa"||name==="chair"){
    const seat=name==="sofa"?.472:.462;
    for(const x of name==="sofa"?[-.51,.51]:[0]){
      assert.ok(Math.abs(height(mesh,x,name==="sofa"?.14:.11)-seat)<.003);
      assert.ok(height(mesh,x,-.31)>.8,"backrest should face away from forward approach");
    }
  }
}
for(const [x,z] of cafeTables)for(const side of [-1,1]){
  assert.ok(Math.abs(height(cafe,x,z+side*1.18)-.50)<.005);
  assert.ok(height(cafe,x,z+side*1.54)>.83);
}
console.log({before,after,shopfronts:fronts.length,seats:cafeTables.length*2});
