import assert from "node:assert/strict";
import * as T from "three";
import {daeguPoint} from "../public/region-coordinates.js";
import {carSpec} from "../public/daegu-car.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {createCarClient,driveElapsed} from "../public/daegu-car-client.js";
import {driveCar} from "../public/daegu-car-motion.js";
import {createRiver} from "../public/daegu-river-client.js";
import {cycle} from "../public/daegu-levee.js";
import {createRideWind,updateDriveView} from "../public/ride-wind.js";

// A straight westbound stretch of Dalgubeol-daero. Balance road grade and
// drag with the accelerator so we measure a fixed speed over wall time,
// rather than comparing a rolling average to the last speed in a run.
const start={x:-1638.9,z:592.1,heading:251.94,model:"sport",steer:0};
const spec=carSpec(start.model),a=start.heading*Math.PI/180;
const dx=Math.sin(a)*spec.axle/2,dz=-Math.cos(a)*spec.axle/2;
const rates=[4,5,10,30,60,120];
for(const kph of [100,120,200]){
  const v=kph/3.6;
  for(const fps of rates){
    const car={...start,speed:v};
    for(let frame=0;frame<5*fps;frame++){
      const {x,z}=car;
      const slope=(surfaceAt(x+dx,z+dz)-surfaceAt(x-dx,z-dz))/spec.axle;
      const pedal=(.145+spec.drag*v*v+9.81*slope)/Math.min(spec.acceleration,spec.power/v);
      if(!frame)car.throttle=pedal;
      driveCar(car,driveElapsed(1000/fps),pedal,0,false);
      assert(!car.hit&&Math.abs(car.speed-v)<.001);
    }
    const metres=Math.hypot(car.x-start.x,car.z-start.z);
    assert(Math.abs(metres-5*v)<.005,kph+" km/h at "+fps+" Hz");
    if(fps===60)console.log("Dalgubeol",kph,"km/h in 5 s:",metres.toFixed(3),"m");
  }
}
assert.equal(driveElapsed(-1),0);
assert.equal(driveElapsed(2500),.25);

// Exercise each real controller from a parked vehicle through launch and
// five seconds at top speed. Alternate keyboard and split-pedal controls.
const noop=()=>{},gas={split:true,power:1,turn:0},forward=new Set(["w"]),empty=new Set();
const first=cycle.points[7],next=cycle.points[8];
const heading=Math.atan2(next.x-first.x,first.z-next.z)*180/Math.PI;
for(const car of [true,false])for(const fps of rates){
  const me={id:"test",...daeguPoint(car?start:first)};
  const hooks={me,people:new Map(),available:()=>true,ready:()=>true,gameTime:()=>1000,
    session:()=>({id:me.id}),focusGame:noop,resetInput:noop,wakeSync:noop,look:noop,
    toast:noop,turnView:noop,cancelTravel:noop};
  let ctrl,board;
  if(car){
    me.parkedCar={id:"car-park",model:start.model,x:me.x,y:me.y,heading:start.heading};
    const buttons={};
    globalThis.document={createElement:()=>({dataset:{}}),getElementById:()=>({append:b=>buttons[b.id]=b})};
    try{ctrl=createCarClient(hooks);ctrl.update(true);board=buttons["daegu-car"].onclick;}
    finally{delete globalThis.document;}
  }else{
    me.parkedRiver={kind:"formula",x:me.x,y:me.y,heading,start:100};
    ctrl=createRiver(hooks,(id,press)=>{if(id==="river")board=press;return noop;},noop);
    ctrl.update(true);
  }
  board();
  const kph=car?200:72,launch=car?8:3,pad=rates.indexOf(fps)%2?gas:null;
  let x,y;
  for(let i=1;i<=(launch+5)*fps;i++){
    const args=[1000+1000*i/fps,driveElapsed(1000/fps),pad?empty:forward,[0,0]];
    if(car)ctrl.tick(...args,false,pad);else ctrl.tick(...args,pad);
    if(i===launch*fps){x=me.x;y=me.y;}
    if(i>=launch*fps)assert(ctrl.title().includes(kph+" km/h"),ctrl.title()+" at "+fps+" Hz");
  }
  const metres=Math.hypot(me.x-x,me.y-y);
  assert(Math.abs(metres-5*kph/3.6)<.01,ctrl.title()+" at "+fps+" Hz moved "+metres+" m");
}

const lens={},scene=new T.Scene(),wind=createRideWind(T,scene);
const streaks=scene.getObjectByName("ride-wind");
for(const kind of ["car","formula","moto","cart"]){
  const speed=kind==="car"?120/3.6:18;
  updateDriveView(lens,kind,0,0,1/60);
  assert.equal(lens.rush,0);
  for(let i=0;i<60;i++){
    updateDriveView(lens,kind,speed,.1,1/60);
    wind(speed,1/60,i%2?.48:1.78,false,lens.cornerLean,false,true,kind!=="car");
  }
  assert(lens.rush>.6&&lens.rush<=1&&lens.cornerLean>0&&streaks.visible);
  updateDriveView(lens,null,0,0,1/60);
  wind(0,1/60,1.78,false,0,true);
  assert(lens.rush===0&&lens.cornerLean===0&&lens.surge===0&&!streaks.visible);
}
console.log("Road and river speed, keyboard, touch, wind and reduced motion passed at",rates.join("/"),"Hz");
