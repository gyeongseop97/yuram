import assert from "node:assert/strict";
import * as T from "three";
import {makeShoppingStreet} from "../public/shopping-scene.js";
import {shops} from "../public/shopping-street.js";
import {storefronts,updateTradeLights} from "../public/survey-frontages.js";

const gradient=()=>({addColorStop(){}});
const pen=new Proxy({measureText:s=>({width:s.length*18}),createLinearGradient:gradient,
  createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>pen})};
const evening=Date.UTC(2026,8,21,11),late=evening+5*3600000;
let checked=0;
for(const [city,points] of Object.entries(shops)){
  // Crossing the prefetch band warms the sign without adding anything to
  // the scene or sampling incomplete terrain. No second sign upon arrival.
  let canvases=0,samples=0;
  globalThis.document.createElement=()=>{canvases++;return {getContext:()=>pen};};
  const first=points.reduce((a,b)=>a.x<b.x?a:b),park=new T.Group();
  const warm=makeShoppingStreet(park,city,{x:0,y:0},()=>{samples++;return .85;});
  const from={x:first.x-101,y:first.y,vx:-6};
  warm(from);
  assert.equal(canvases,0);
  warm({...from,vx:6});
  assert.equal(canvases,1);
  assert.equal(samples,0);
  assert.equal(park.children.length,0);
  warm({x:first.x-94,y:first.y});
  assert.equal(samples,park.children.length);
  assert.equal(canvases,samples);
  assert.equal(park.getObjectByName(first.name).position.y,.85);
  const group=new T.Group();
  const update=makeShoppingStreet(group,city,{x:0,y:0},()=>0);
  for(const shop of points){
    const at=d=>({x:shop.x+d*Math.sin(shop.yaw),y:shop.y+d*Math.cos(shop.yaw)});
    update(at(40),0,evening,.05);
    const facade=group.getObjectByName(shop.name),door=facade.getObjectByName("shop-sliders");
    const stock=facade.children[0].children[0];
    assert.equal(door.morphTargetInfluences[0],0);
    assert.equal(stock.material.emissiveIntensity,0);
    update(shop,1,evening,.05);
    assert(door.morphTargetInfluences[0]>0&&door.morphTargetInfluences[0]<1);
    const light=stock.material.emissiveIntensity;
    assert(light>0);
    for(let i=0;i<9;i++)update(shop,1,evening,.05);
    assert.equal(door.morphTargetInfluences[0],1);
    const fittings=facade.getObjectByName("shop-service");
    assert(fittings.visible);
    let draws=0;
    facade.traverse(m=>{
      if(!m.isMesh)return;
      draws++;
      for(const attr of Object.values(m.geometry.attributes))assert(attr.array.every(Number.isFinite));
    });
    assert(draws<=6,"shop must stay within the draw budget");
    assert(door.material.transparent&&door.geometry.attributes.color.itemSize===4);
    update(at(18),1,late,.05,true);
    assert(!fittings.visible);
    assert(stock.material.emissiveIntensity<light);
    for(let i=0;i<12;i++)update({...shop,daeguRide:{kind:"car"}},1,evening,.05);
    assert.equal(door.morphTargetInfluences[0],0);
    update(null);
    assert(!facade.visible);
    checked++;
  }
}
assert.equal(Object.keys(shops).length,4);
const block=new T.Group(),identity=v=>v;
const fronts=storefronts(T,block,identity,identity,()=>0,()=>true);
for(const kind of [0,7,45])fronts.add([[0,0],[8,0],[8,8],[0,8]],[kind,4,-1],4);
fronts.finish();
assert.equal(block.children.length,1);
const {material,geometry}=block.children[0];
assert(geometry.attributes.uv.array.every(u=>u>=0&&u<=1));
for(const [night,hour,expected] of [[0,12,0],[1,21,.69],[1,3,.25]]){
  updateTradeLights(night,hour);
  material.onBeforeRender();
  assert.equal(material.emissiveIntensity,expected);
}
console.log({shops:checked,regions:4,facadeDraws:block.children.length});
