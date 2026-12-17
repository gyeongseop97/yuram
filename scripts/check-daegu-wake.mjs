import assert from "node:assert/strict";
import {daeguPoint} from "../public/region-coordinates.js";
import {lakeWake,wakeField} from "../public/daegu-wake.js";
import {openWater,rookery} from "../public/daegu-water.js";

const x=2076,z=4540;
assert(openWater({x,z}));
function at(f,x,z){
  const i=Math.floor((x-f.x)/f.cell+f.n/2),j=Math.floor((z-f.z)/f.cell+f.n/2);
  assert(i>1&&j>1&&i<f.n-2&&j<f.n-2);
  const k=(j*f.n+i)*4;
  return [...f.data.subarray(k,k+4)];
}
function intensity(f,x,z){
  const [a,b,c,d]=at(f,x,z);
  return Math.abs(a-128)+Math.abs(b-128)+c+d;
}
for(const quality of ["high","medium","low"]){
  const f=wakeField(quality);
  f.center(x,z);f.advance();f.pack();
  assert.deepEqual(at(f,x,z),[128,128,0,0]);
  // Check actual prop wash and two diverging crests on either side of it.
  for(let i=0;i<=72;i++){
    const p=z-12+i/6;
    f.center(x,p);f.disturb(x,p,Math.PI,5,0,i/30);f.advance();
  }
  f.pack();
  assert(at(f,x,z-1.6)[3]>85);
  assert(intensity(f,x,z+5)<3);
  for(const sign of [-1,1]){
    let peak=0;
    for(let i=0;i<12;i++)peak=Math.max(peak,intensity(f,x+sign*(2+i/4),z-7));
    assert(peak>=20,"a wave spreads behind each pontoon");
  }
  const old=at(f,x,z-2);
  f.center(x+3,z-3);f.pack();
  assert.deepEqual(at(f,x,z-2),old,"field remains world locked while scrolling");
  f.center(x-3,z+3);f.pack();
  assert.deepEqual(at(f,x,z-2),old);
  f.center(x,z+65);f.pack();
  assert.equal(intensity(f,x,z+65),0,"teleports never drag old foam");
  f.center(x,z);f.disturb(x,z,Math.PI,-2,0,0);f.advance();f.pack();
  assert(at(f,x,z+1.25)[3]>20,"reverse wash is ahead of the hull");
  f.center(rookery.x,rookery.z);f.disturb(rookery.x,rookery.z,0,5,0,0);f.advance();f.pack();
  assert.equal(intensity(f,rookery.x,rookery.z-1),0,"do not excite land");
}

let disposed=0;
class DataTexture{
  constructor(data,n){this.data=data;this.n=n;}
  dispose(){disposed++;}
}
const wakeMap={value:null},wakeFrame={value:{set(x,y,z){Object.assign(this,{x,y,z});}}};
const tick=lakeWake({DataTexture,LinearFilter:1},{uniforms:{wakeMap,wakeFrame}});
const eye={x,z},own={...daeguPoint(eye),id:"self",heading:180};
const friend={...daeguPoint({x:x-4,z}),id:"peer",heading:180,daeguRide:{kind:"boat",start:0}};
const state={clock:10000,me:own,peers:[friend]};
function update(quality="medium"){
  state.clock+=1000/30;
  tick(state,eye,quality);
}
update();update();
assert.equal(wakeMap.value,null,"stationary and moored boats need no simulation");
friend.heading-=2.3;
update();
assert(wakeMap.value?.needsUpdate,"remote turns alone generate ripples");
const map=wakeMap.value;
own.daeguRide={kind:"boat",start:state.clock};
for(let j=0;j<20;j++){
  own.y+=.15;friend.y+=.1;update();
}
assert.equal(wakeMap.value,map,"reuse one field for both boats");
const f={n:map.n,cell:.21,x:wakeFrame.value.x,z:wakeFrame.value.y,data:map.data};
assert(at(f,x,z+1.7)[3]>30&&at(f,x-4,z+.7)[3]>30);
state.peers=[];delete own.daeguRide;
update();assert(wakeMap.value,"a returning boat leaves waves behind");
for(let i=0;i<155;i++)update();
assert.equal(wakeMap.value,null);assert.equal(wakeFrame.value.z,0);assert.equal(disposed,1);
console.log("Suseong wake: stationary, forward, reverse, turning, scrolling, shoreline, peer and decay tests passed.");
