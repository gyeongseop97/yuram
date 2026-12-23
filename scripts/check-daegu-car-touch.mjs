import assert from "node:assert/strict";
import {createCarTouch} from "../public/daegu-car-touch.js";

class Control extends EventTarget {
  attrs=new Map();
  setAttribute(k,v){this.attrs.set(k,v);}
  removeAttribute(k){this.attrs.delete(k);}
  toggleAttribute(k,on){if(on)this.setAttribute(k,"");else this.removeAttribute(k);}
  setPointerCapture(id){this.pointer=id;}
  hasPointerCapture(id){return this.pointer===id;}
  releasePointerCapture(){this.pointer=null;}
  getBoundingClientRect(){return {left:0,width:100};}
  closest(){return this;}
  querySelector(){return this.caption??={};}
  focus(){}
}
const controls=new Map();
function get(id){
  if(!controls.has(id))controls.set(id,new Control());
  return controls.get(id);
}
const [left,right,gas,brake,drift,setting]=["left","right","gas","brake","drift","controls-setting"].map(id=>get("car-"+id));
globalThis.window=new EventTarget();
globalThis.document={getElementById:get,elementFromPoint:x=>({150:brake,200:gas,250:drift})[x]};
const prefs=new Map();
Object.defineProperty(globalThis,"localStorage",{value:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)}});
const touch=Object.assign(new EventTarget(),{matches:true});
const pad=createCarTouch({scene:new Control(),touch,resetInput:()=>pad.clear(),beginManualMove(){}});
const sample=(speed=10)=>pad.sample(true,1/60,speed);
const send=(el,type,pointerId,clientX)=>el.dispatchEvent(Object.assign(new Event(type),{button:0,pointerId,clientX,pointerType:"touch"}));
const neutral={split:true,turn:0,power:0,brake:false,drift:false};

assert.deepEqual(sample(),neutral);
send(gas,"pointerdown",1);
send(right,"pointerdown",2);
const first=sample().turn;
assert(first>0&&first<.5);
for(let i=0;i<18;i++)sample();
assert.equal(sample().turn,1);
send(window,"pointermove",1,250);
assert.deepEqual(sample(),{...neutral,turn:1,power:1,drift:true});
send(window,"pointermove",2,25);
assert(sample().turn<0);
send(window,"pointermove",1,200);
assert.equal(sample().drift,false);
send(window,"pointercancel",2);
assert.deepEqual(sample(),{...neutral,power:1});
send(gas,"lostpointercapture",1);
assert.deepEqual(sample(),neutral);

// Drift can start before steering. Full lock within five 60 Hz frames.
send(drift,"pointerdown",20);
send(left,"pointerdown",21);
for(let i=0;i<5;i++)sample();
assert.equal(sample().turn,-1);
send(brake,"pointerdown",22);
send(window,"pointerup",20);
assert.deepEqual(sample(),{...neutral,turn:-1,brake:true});
send(window,"pointerup",22);
send(window,"pointerup",21);
send(gas,"pointerdown",23);
send(brake,"pointerdown",24);
send(window,"pointerup",23);
assert.deepEqual(sample(0),{...neutral,brake:true});
send(window,"pointerup",24);
assert.deepEqual(sample(),neutral);

// A thumb held through a complete stop must never engage reverse.
send(brake,"pointerdown",3);
assert.equal(sample().brake,true);
for(let i=0;i<30;i++)assert.deepEqual(sample(0),{...neutral,brake:true});
send(window,"pointerup",3);
assert.deepEqual(sample(0),neutral);
send(brake,"pointerdown",4);
assert.deepEqual(sample(0),{...neutral,power:-1});
send(window,"pointerup",4);

send(left,"pointerdown",5);
send(gas,"pointerdown",6);
setting.value="stick";
setting.dispatchEvent(new Event("change"));
assert.deepEqual(sample(),{...neutral,split:false});
assert(gas.hidden&&!drift.hidden&&!left.hasPointerCapture(5)&&!gas.hasPointerCapture(6));
send(drift,"pointerdown",7);
assert.deepEqual(sample(),{...neutral,split:false,drift:true});
setting.value="buttons";
setting.dispatchEvent(new Event("change"));
assert.deepEqual(sample(),neutral);

send(gas,"pointerdown",8);
assert.equal(pad.sample(false,1/60,10),null,"passengers have no driving controls");
assert(gas.hidden&&drift.hidden);
assert.deepEqual(sample(),neutral);
send(left,"pointerdown",9);
touch.matches=false;
touch.dispatchEvent(new Event("change"));
assert.equal(sample(),null);
assert(setting.hidden&&!left.hasPointerCapture(9));
console.log("Mobile steering, pedals, drift, reverse, cancellation and mode changes passed.");
