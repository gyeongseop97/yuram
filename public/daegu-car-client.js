import {carRentals,rentalById} from "./daegu-car.js";
import {carFits,carExit,driveCar} from "./daegu-car-motion.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {venueFloor} from "./daegu-venue.js";

const rad=Math.PI/180;
const nearest=p=>carRentals.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b);
const distance=(p,l)=>Math.hypot(p.x-l.x,p.z-l.z);
function button(id,action){
  const b=document.createElement("button");
  b.type="button";b.id=id;b.className="primary activity-button";b.hidden=true;
  b.onclick=()=>{if(!b.hidden)action();};
  document.getElementById("context-actions").append(b);
  return label=>{
    b.hidden=!label;
    if(label&&b.dataset.label!==label)b.textContent=b.dataset.label=label;
  };
}
export function createCarClient({me,toast,gameTime,session,resetInput,focusGame,look,turnView,wakeSync,available,cancelTravel}){
  let car=null,brakeHeld=false,stop=false,lastBump=-Infinity;
  const driving=()=>me.daeguRide?.kind==="car";
  const parked=()=>me.parkedCar&&{...localDaegu(me.parkedCar),heading:me.parkedCar.heading};
  const lotHere=(radius=4.3)=>{
    const p=localDaegu(me),l=nearest(p);
    return distance(p,l)<=radius&&venueFloor(p)<0?l:null;
  };
  const byCar=()=>me.parkedCar&&distance(localDaegu(me),parked())<3.6&&venueFloor(localDaegu(me))<0;
  function sync(){
    resetInput();focusGame();wakeSync();
  }
  function halt(){
    car=null;stop=brakeHeld=false;
    if(driving())delete me.daeguRide;
    Object.assign(me,{vx:0,vy:0,blocked:false,running:false,groundSit:false,gesture:null});
  }
  function stepOut(giveBack){
    if(!driving())return;
    if(Math.abs(car.speed)>.45){stop=true;toast("정차한 뒤 다시 눌러 주세요.");return;}
    const exit=carExit(car),lot=lotHere(9);
    if(giveBack&&!lot)return;
    if(!exit&&!lot){rescue();return;}
    if(!giveBack)me.parkedCar={id:me.daeguRide.id,x:me.x,y:me.y,heading:me.heading};
    halt();
    Object.assign(me,exit?daeguPoint(exit):lot.access);
    toast(giveBack?lot.name+"에 반납했어요.":"주차했어요. 차 옆에서 다시 탈 수 있어요.");
    sync();
  }
  function use(){
    if(driving()){stepOut(false);return;}
    if(!available())return;
    const lot=lotHere();
    if(!me.parkedCar){
      if(!lot)return;
      me.parkedCar={id:lot.id,...daeguPoint(lot),heading:lot.heading};
      toast("무료로 빌렸어요. ‘타기’를 눌러 출발하세요.");sync();return;
    }
    if(!byCar())return;
    const pose=parked(),id=me.parkedCar.id;
    if(!carFits(pose)){rescue();return;}
    cancelTravel();halt();delete me.parkedCar;
    car={...pose,speed:0,steer:0,hit:false,origin:rentalById.get(id)};
    if(distance(pose,car.origin)>.1)car.origin=null;
    me.daeguRide={kind:"car",id,start:gameTime(),steer:0,braking:false,h:surfaceAt(car.x,car.z)+.008};
    Object.assign(me,daeguPoint(car),{heading:car.heading,wave:0,kick:0});
    look(car.heading,3);sync();
    toast("앞으로 가속 · 좌우로 조향 · 뒤로 제동 후 후진 · 브레이크 또는 Space로 정지");
  }
  function giveBack(){
    if(driving()){stepOut(true);return;}
    if(!available()||!me.parkedCar||!lotHere(6))return;
    delete me.parkedCar;sync();toast("렌터카를 반납했어요.");
  }
  function rescue(){
    if(!driving()&&!me.parkedCar)return;
    const lot=nearest(localDaegu(me));
    halt();me.parkedCar={id:lot.id,...daeguPoint(lot),heading:lot.heading};
    Object.assign(me,lot.access,{heading:lot.heading});look(lot.heading,0);
    sync();toast(lot.name+"에서 차량을 다시 꺼냈어요.");
  }
  const main=button("daegu-car",use);
  const drop=button("daegu-car-return",giveBack);
  const brake=button("daegu-car-brake",()=>{if(driving())stop=true;});
  const recover=button("daegu-car-rescue",rescue);
  function update(free){
    const active=driving(),ready=free&&!active&&available();
    main(active?"내리기":ready?(me.parkedCar?byCar()?"타기":null:lotHere()?"렌터카 빌리기":null):null);
    drop((active||ready&&me.parkedCar)&&lotHere(active?9:6)?"차량 반납":null);
    brake(active?"브레이크":null);
    recover(active&&Math.abs(car.speed)<.5?"차량 구조":null);
  }
  function tick(time,dt,keys,thumb,paused=false){
    if(!driving()||!car||!session())return false;
    if(paused){
      const changed=!!car.speed||!car.braking;
      car.speed=me.vx=me.vy=0;
      car.braking=me.daeguRide.braking=true;
      return changed;
    }
    const key=(k,a)=>Number(keys.has(k)||keys.has(a));
    let turn=thumb[0]+key("d","ArrowRight")-key("a","ArrowLeft");
    const pedal=-thumb[1]+key("w","ArrowUp")-key("s","ArrowDown");
    const heading=car.heading,wasMoving=!!car.speed,prevSteer=car.steer,prevBrake=car.braking;
    // Ease across the parking shoulder on departure. Steering input takes
    // control immediately, even before the car clears the bay.
    if(car.origin){
      const d=distance(car,car.origin);
      if(turn||pedal<0||d>=14)car.origin=null;
      else if(pedal>0){
        const error=(car.origin.heading-heading+540)%360-180;
        turn=d<3?-.38*car.origin.side:d<5?0:Math.max(-.7,Math.min(.7,error*.043));
      }
    }
    driveCar(car,Math.min(dt,.16),pedal,turn,brakeHeld||stop);
    if(!car.speed)stop=false;
    if(car.hit&&time-lastBump>4000){
      lastBump=time;toast("앞이 막혔어요. 후진하거나 ‘차량 구조’를 이용하세요.");
    }
    Object.assign(me,daeguPoint(car),{heading:car.heading,vx:car.speed*Math.sin(car.heading*rad),vy:-car.speed*Math.cos(car.heading*rad)});
    Object.assign(me.daeguRide,{steer:car.steer,braking:car.braking,h:surfaceAt(car.x,car.z)+.008});
    turnView((car.heading-heading+540)%360-180);
    return wasMoving||!!car.speed||prevBrake!==car.braking||Math.abs(prevSteer-car.steer)>.002;
  }
  function cancel(){
    if(driving())halt();
    delete me.parkedCar;
  }
  return {tick,driving,cancel,update,setBrake:value=>{brakeHeld=value;},
    title:()=>driving()?"렌터카 · "+(car.speed<0?"후진 ":"")+Math.round(Math.abs(car.speed)*3.6)+" km/h":null};
}
