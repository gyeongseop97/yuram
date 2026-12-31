import {parkedBay} from "./daegu-city-parks.js";
import {freeRentalPose} from "./daegu-car-resume.js";
import {rescuePose,settleCar,rentalBlocked} from "./daegu-car-rescue.js";
export {validRental,rentalRecord} from "./daegu-car-resume.js";
import {autopilot} from "./daegu-autodrive.js";
import {mountainStops,mountainZone} from "./palgong.js";
import {carRentals,rentalById,carSpec,carBoardDistance,carBoardSpeed,canCamp,localGear,localCabin} from "./daegu-car.js";
export {clearCars,separateFromCars,slideByCar} from "./daegu-pedestrians.js";
import {roadUsers,velocity,receiveImpact} from "./daegu-contact.js";
import {rollDuration} from "./daegu-roll.js";
import {chooseCar} from "./daegu-car-choice.js";
import {rentRoadBike} from "./daegu-road-bike.js";
import {serviceNear,serviceStats,parkStats,attachStats,serviceSpeed} from "./vehicle-service.js";
import {makeCarTools} from "./daegu-car-tools.js";
export {createCarTouch} from "./daegu-car-touch.js";
import {carFits,carExit,driveCar,drivingHeight,endDrift,onOverpass,inDrivingTunnel} from "./daegu-car-motion.js";
import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {venueFloor} from "./daegu-venue.js";
import {trackWalker} from "./daegu-footing.js";

const rad=Math.PI/180;
// Cars and motorised river rentals sweep collisions at 60 Hz or finer.
// Cover short streaming hitches, but never replay an entire suspended tab.
const maxDriveStep=.25;
export const driveElapsed=ms=>Math.max(0,Math.min(ms*.001,maxDriveStep));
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
export function createCarClient({me,toast,gameTime,session,resetInput,focusGame,look,turnView,wakeSync,available,cancelTravel,
  people=new Map(),selfId=()=>me.id,selectModel=chooseCar,impactSound,carTouch,sound}){
  let car=null,brakeHeld=false,stop=false,lastBump=-Infinity;
  let pending=null,exitRequested=false;
  // Both Shift keys work independently of touch.
  const driftInputs=new Set();
  function setDrift(source,down){
    if(source==null)driftInputs.clear();
    else if(down&&car)driftInputs.add(source);
    else driftInputs.delete(source);
  }
  const driving=()=>me.daeguRide?.kind==="car";
  const camping=()=>me.daeguRide?.kind==="camp";
  const tipped=time=>time-car?.rollAt<rollDuration;
  const passenger=()=>driving()&&!!me.daeguRide.driver;
  const canRide=()=>!!session()&&driving()&&!(gameTime()-me.daeguRide.rollAt<rollDuration);
  function cabinAction(change){
    if(pending||!passenger()||!canRide())return;
    const {driver,start,seat,model}=me.daeguRide;
    if(change.seat!==undefined){
      if(!Number.isInteger(change.seat)||change.seat===seat||change.seat<1||change.seat>=carSpec(model).capacity)return;
      if(Math.hypot(me.vx??0,me.vy??0)>carBoardSpeed){toast("정차하면 자리를 옮길 수 있어요.");return;}
    }else if(typeof change.pane!=="boolean")return;
    pending={driver,start,...change};
    wakeSync();
  }
  const tools=document.body&&makeCarTools({me,people,gameTime,sound,toast,wakeSync,focusGame,
    canRide,cabinAction,busy:()=>!!pending,
    canUse:()=>canRide()&&!passenger()&&!tipped(gameTime())});
  let lastParked,shownPump;
  const parked=()=>me.parkedCar&&{...localDaegu(me.parkedCar),h:me.parkedCar.h,heading:me.parkedCar.heading,model:me.parkedCar.model??"suv"};
  const rentalReach=4.3;
  const lotHere=(radius=rentalReach)=>{
    const p=localDaegu(me),l=nearest(p);
    return distance(p,l)<=radius&&venueFloor(p)<0?l:null;
  };
  const byCar=()=>me.parkedCar&&distance(localDaegu(me),parked())<=rentalReach&&venueFloor(localDaegu(me))<0;
  function sync(){
    resetInput();focusGame();wakeSync();
  }
  let assist=null;
  function disengage(message,park=false){
    if(!assist)return;
    assist=null;
    if(park)stop=true;
    if(message)toast(message);
  }
  function engage(nav){
    if(!car||!driving()||passenger()||tipped(gameTime())||!nav?.cue||tools?.busy)return;
    const route=autopilot(nav.path,nav.cue.index);
    if(!route)return;
    assist={route,nav};stop=false;
    toast("자율주행 시작 · 직접 조작하면 해제돼요.");
  }
  function halt(){
    disengage();
    tools?.stop();
    driftInputs.clear();
    car=pending=null;stop=brakeHeld=exitRequested=false;
    if(driving()||camping())delete me.daeguRide;
    Object.assign(me,{vx:0,vy:0,blocked:false,running:false,groundSit:false,gesture:null});
  }
  function stepOut(giveBack,dutyEnd=false){
    if(!driving()||passenger()||tipped(gameTime()))return;
    if(tools?.busy){toast("차량 서비스가 끝나면 내릴 수 있어요.");return;}
    if(onOverpass(car.x,car.z,car.h)){
      toast("고가도로에서는 내릴 수 없어요. 지상 도로에서 정차해 주세요.");return;
    }
    if(Math.hypot(car.speed,car.slide??0)>.45){stop=true;toast("정차한 뒤 다시 눌러 주세요.");return;}
    const exit=carExit(car),lot=lotHere(9),bay=parkedBay(car);
    if(giveBack&&!lot&&!dutyEnd)return;
    if(!exit&&!lot){rescue();return;}
    if(exit)trackWalker(exit.x,exit.z,car.h);
    if(!giveBack)me.parkedCar={...(me.daeguRide.dent?{dent:me.daeguRide.dent}:{}),id:me.daeguRide.id,model:car.model,x:me.x,y:me.y,heading:me.heading,h:car.h};
    parkStats(me.daeguRide,me.parkedCar);
    sound?.door?.(car.model,false);lastParked=me.parkedCar;
    halt();
    Object.assign(me,exit?daeguPoint(exit):lot.access);
    if(!dutyEnd)toast(giveBack?me.autoStyle?"차고에 보관했어요.":lot.name+"에 반납했어요.":(bay?bay.name+"에 ":"")+"주차했어요. 차 옆에서 다시 탈 수 있어요.");
    if(giveBack){delete me.autoStyle;delete me.assignedDrive;}
    sync();
  }
  function rental(){
    const lot=lotHere();
    if(!lot||!available()||me.parkedCar||pending)return;
    resetInput();
    selectModel(model=>{
      if(!session()||!available()||lotHere()!==lot||pending||me.parkedCar)return;
      if(model==="roadMoto"){
        if(me.parkedRiver){toast("먼저 빌린 탈것을 반납하세요.");return;}
        const parked=rentRoadBike(lot,people,gameTime());
        if(!parked){toast("출발 자리가 꽉 찼어요. 잠시 뒤 다시 빌려 주세요.");return;}
        me.parkedRiver=parked;
        toast("스포츠 오토바이 대여 완료 · ‘타기’를 눌러 출발하세요.");sync();return;
      }
      if(rentalBlocked({...lot,model},roadUsers,people,selfId())){
        toast("출발 자리가 차 있어요. 비면 다시 빌려 주세요.");return;
      }
      me.parkedCar={id:lot.id,...daeguPoint(lot),heading:lot.heading,model};
      toast(carSpec(model).name+" 대여 완료 · ‘타기’를 눌러 출발하세요.");sync();
    },focusGame);
  }
  function nearbyDriver(){
    let best=null,reach=carBoardDistance;
    for(const p of people.values()){
      const r=p.avatar.daeguRide;
      if(r?.kind!=="car"||r.driver||gameTime()-r.rollAt<rollDuration||!r.model||Math.hypot(p.avatar.vx??0,p.avatar.vy??0)>carBoardSpeed)continue;
      const d=Math.hypot(p.position.x-me.x,p.position.y-me.y);
      if(d>reach)continue;
      const q=localDaegu(p.position);
      if(onOverpass(q.x,q.z,r.h))continue;
      let count=1;
      for(const q of people.values())if(q.avatar.daeguRide?.driver===p.id&&q.avatar.daeguRide.start===r.start)count++;
      if(count<carSpec(r.model).capacity){best=p;reach=d;}
    }
    return best;
  }
  function exitPassenger(disconnected=false){
    const p=localDaegu(me),{h,seat}=me.daeguRide;
    if(!disconnected&&onOverpass(p.x,p.z,h)){
      exitRequested=false;
      toast("고가도로에서는 내릴 수 없어요. 지상 도로에서 내려 주세요.");return;
    }
    // If the driver disconnects on a flyover the nearest hire point is
    // reachable on foot. Never place the passenger on the road below.
    const exit=carExit({...p,h,heading:me.heading},seat);
    if(!disconnected)sound?.door?.(me.daeguRide.model,false);
    if(exit)trackWalker(exit.x,exit.z,h);
    halt();
    Object.assign(me,exit?daeguPoint(exit):nearest(p).access);
    toast("렌터카에서 내렸어요.");sync();
  }
  function follow(){
    const r=me.daeguRide,d=people.get(r.driver),v=d?.avatar.daeguRide;
    if(v?.kind!=="car"||v.driver||v.start!==r.start||v.model!==r.model){exitPassenger(true);return;}
    const {x,y,heading}=d.position;
    turnView((heading-me.heading+540)%360-180);
    Object.assign(me,{x,y,heading,vx:d.avatar.vx??0,vy:d.avatar.vy??0,running:false,blocked:false});
    Object.assign(r,{steer:d.drawnCar?.steer??v.steer,drift:d.drawnCar?.drift??v.drift??0,braking:v.braking,h:v.h,controls:v.controls,lamps:v.lamps,wiper:v.wiper,impactAt:v.impactAt,impact:v.impact,rollAt:v.rollAt,rollSide:v.rollSide});
    if(exitRequested&&Math.hypot(me.vx,me.vy)<=carBoardSpeed)exitPassenger();
  }
  function receive(confirmed,sent){
    if(!session())return;
    const ticket=confirmed?.daeguRide;
    if(sent&&sent===pending){
      pending=null;
      if(sent.seat!==undefined||sent.pane!==undefined){
        if(!passenger())return;
        if(ticket?.driver!==sent.driver||ticket.start!==sent.start){exitPassenger(true);return;}
        me.daeguRide.seat=ticket.seat;me.daeguRide.pane=ticket.pane;
        if(sent.seat!==undefined){
          if(ticket.seat!==sent.seat)toast("차가 움직이거나 다른 승객이 먼저 앉았어요.");
          else toast(["","조수석","왼쪽 뒷좌석","오른쪽 뒷좌석"][ticket.seat]+"으로 옮겼어요.");
        }else if(sent.pane!==ticket.pane)toast("창문을 다시 조작해 주세요.");
        tools?.refreshCabin();
        return;
      }
      if(ticket?.driver!==sent.driver||ticket?.start!==sent.start){
        toast("차량이 출발했거나 빈자리가 없어요.");return;
      }
      cancelTravel();halt();
      sound?.door?.(ticket.model,true,true);me.daeguRide={...ticket};me.heading=confirmed.heading;
      look(me.heading,3);follow();
      if(passenger())toast(ticket.seat===1?"조수석에 탔어요.":"뒷좌석에 탔어요.");
      sync();
    }else if(passenger()&&(ticket?.driver!==me.daeguRide.driver||ticket.start!==me.daeguRide.start)){
      exitPassenger(true);
    }
  }
  let campExit=null;
  const atHatch=()=>!me.daeguRide&&!me.assignedDrive&&!pending&&canCamp(me.parkedCar?.model)&&byCar()&&available();
  function liftGate(){
    if(!atHatch())return;
    if(me.parkedCar.hatch)delete me.parkedCar.hatch;
    else me.parkedCar.hatch=true;
    sync();
  }
  function rest(){
    if(camping()){
      me.daeguRide.sleep=!me.daeguRide.sleep;
      me.daeguRide.start=Math.floor(gameTime());
      sync();return;
    }
    if(!atHatch()||!me.parkedCar.hatch)return;
    const q=parked(),a=q.heading*rad;
    campExit={x:me.x,y:me.y,heading:me.heading};
    cancelTravel();halt();
    const tail=q.model==="box"?2.27:2.05;
    const seat={x:q.x-tail*Math.sin(a),z:q.z+tail*Math.cos(a)};
    Object.assign(me,daeguPoint(seat),{heading:(q.heading+180)%360,wave:0,kick:0});
    me.daeguRide={kind:"camp",start:Math.floor(gameTime()),h:drivingHeight(seat.x,seat.z)+.008,sleep:false};
    look((q.heading+23)%360,5);sync();
  }
  function use(joinOnly=false){
    if(joinOnly&&me.daeguRide)return;
    if(pending)return;
    if(camping()){
      const exit=campExit??rentalById.get(me.parkedCar?.id)?.access;
      halt();if(exit)Object.assign(me,exit);campExit=null;
      sync();return;
    }
    if(passenger()){
      if(exitRequested||Math.hypot(me.vx,me.vy)<=carBoardSpeed)exitPassenger();
      else{exitRequested=true;toast("정차하면 내릴게요. 한 번 더 누르면 바로 내려요.");}
      return;
    }
    if(driving()){stepOut(false);return;}
    if(!available())return;
    const driver=(joinOnly||!byCar())&&nearbyDriver();
    if(joinOnly&&!driver){toast("동승할 차량이 출발했거나 빈자리가 없어요.");return;}
    if(driver){
      cancelTravel();
      pending={driver:driver.id,start:driver.avatar.daeguRide.start};
      Object.assign(me,{vx:0,vy:0,running:false,blocked:false});
      sync();return;
    }
    if(!me.parkedCar){rental();return;}
    if(!byCar())return;
    const pose=parked(),id=me.parkedCar.id,dent=me.parkedCar.dent;
    if(rentalBlocked(pose,roadUsers,people,selfId())){rescue();return;}
    const resuming=lastParked===me.parkedCar,meters=serviceStats(me.parkedCar);
    cancelTravel();halt();delete me.parkedCar;
    car={...pose,tyres:me.autoStyle?.rim,h:drivingHeight(pose.x,pose.z,pose.h)+.008,speed:0,steer:0,hit:false,origin:rentalById.get(id)};
    if(distance(pose,car.origin)>.1)car.origin=null;
    me.daeguRide={kind:"car",model:car.model,...(dent?{dent}:{}),id,start:Math.floor(gameTime()),steer:0,braking:false,h:car.h};
    Object.assign(me,daeguPoint(car),{heading:car.heading,wave:0,kick:0});
    sound?.door?.(car.model,true);tools?.begin(car,resuming,meters);
    look(car.heading,3);sync();
    const touch=globalThis.matchMedia?.("(pointer:coarse)").matches;
    const guide=carTouch?.split?"왼쪽은 방향 · 오른쪽은 가속 · 가속에서 위로 밀면 드리프트":"커브에서 ‘드리프트’를 꾹 누르세요 · 브레이크로 정지";
    toast(touch?guide:"W 가속 · S 제동/후진 · 커브에서 Shift 꾹 눌러 드리프트 · Space 정지");
  }
  function restore(r){
    if(!session()||me.daeguRide||me.parkedCar||pending)return false;
    const pose=freeRentalPose(r,roadUsers,people);
    if(!pose){
      toast("주변이 혼잡해 차량을 불러오지 못했어요.");
      return false;
    }
    const point=daeguPoint(pose);
    const damage=Number.isInteger(r.dent)&&Math.abs(r.dent)<=3&&r.dent?{dent:r.dent}:{};
    if(r.driving){
      car={...pose,speed:0,slide:0,steer:0,hit:false,origin:null};
      Object.assign(me,point,{heading:r.heading,vx:0,vy:0,up:false,jump:0,running:false,blocked:false});
      me.daeguRide={...damage,kind:"car",model:r.model,id:r.id,start:Math.floor(gameTime()),steer:0,braking:false,h:pose.h};
      tools?.begin(car,false,r.meters);look(r.heading,3);
    }else{
      me.parkedCar={...point,...damage,id:r.id,model:r.model,heading:r.heading,h:pose.h};
      attachStats(me.parkedCar,r.meters);
    }
    sync();
    toast(Math.hypot(point.x-r.x,point.y-r.y)>.1?"원래 자리가 차 있어 근처에 차량을 두었어요.":
      r.driving?"마지막 운전 위치에서 이어갑니다.":"주차해 둔 차량을 불러왔어요.");
    return true;
  }
  function giveBack(){
    if(driving()){stepOut(true);return;}
    if(!available()||!me.parkedCar||!lotHere(6))return;
    toast(me.autoStyle?"차고에 보관했어요.":"렌터카를 반납했어요.");
    delete me.autoStyle;delete me.assignedDrive;delete me.parkedCar;sync();
  }
  function issueCar(placement,style,jobStart){
    if(!session()||pending||me.daeguRide||!available()||me.parkedCar||
        distance(localDaegu(me),placement)>6||rentalBlocked(placement,roadUsers,people,selfId()))return false;
    const {id,heading,model}=placement;
    if(style)me.autoStyle={...style};else delete me.autoStyle;
    if(jobStart)me.assignedDrive=jobStart;else delete me.assignedDrive;
    me.parkedCar={id,...daeguPoint(placement),heading,model};
    sync();return true;
  }
  function travelPass(end){
    if(!driving()||passenger()||tools?.busy||tipped(gameTime())||Math.hypot(car.speed,car.slide||0)>.45||me.driveDuty)return false;
    if([...people.values()].some(p=>p.avatar?.daeguRide?.driver&&p.avatar.daeguRide.driver===selfId()))return false;
    const p=end==null?carRentals[0]:mountainStops[end];
    if(!p||end==null&&!mountainZone(car.x,car.z))return false;
    // Use a clear bay, preserving paint, ownership, service state and seat.
    const a=p.heading*Math.PI/180;
    let target;
    for(const v of [0,6,12,-6,-12]){
      const q={x:p.x+v*Math.sin(a),z:p.z-v*Math.cos(a),model:car.model,heading:p.heading};
      const w=daeguPoint(q);
      if(!carFits(q)||[...people.values()].some(({avatar:b})=>b&&
        (b.daeguRide?.kind==="car"&&Math.hypot(b.x-w.x,b.y-w.y)<5.5||
        b.parkedCar&&Math.hypot(b.parkedCar.x-w.x,b.parkedCar.y-w.y)<5.5)))continue;
      target=q;break;
    }
    if(!target)return false;
    const h=drivingHeight(target.x,target.z)+.008;
    Object.assign(car,target,{h,speed:0,slide:0,steer:0,curve:0,loadAccel:0,origin:null,hit:false});
    endDrift(car);
    Object.assign(me,daeguPoint(car),{heading:car.heading,vx:0,vy:0});
    Object.assign(me.daeguRide,{h,steer:0,drift:0,braking:false});
    look(car.heading,3);sync();toast(p.name+" · 도착");return true;
  }
  function finishDuty(){
    if(!me.assignedDrive)return;
    if(driving()&&!passenger())stepOut(true,true);
    else delete me.parkedCar;
    delete me.assignedDrive;sync();
  }
  function rescue(){
    if(!session()||pending||passenger()||camping()||!driving()&&(!available()||!byCar()))return;
    if(tools?.busy){toast("차량 서비스가 끝나면 구조할 수 있어요.");return;}
    if(car&&(tipped(gameTime())||Math.hypot(car.speed,car.slide??0)>=.5))return;
    const target=rescuePose(car??parked(),roadUsers,people,selfId());
    if(!target){toast("주변 도로에 빈자리가 없어요. 잠시 뒤 다시 시도해 주세요.");return;}
    if(!car){
      // The original boarding request failed because a new obstacle
      // covers the parked car. Resume the same rental on the clear lane.
      Object.assign(me.parkedCar,daeguPoint(target),{heading:target.heading,h:target.h});
      Object.assign(me,daeguPoint(target));
      use();
    }else{
      disengage();cancelTravel();driftInputs.clear();
      stop=brakeHeld=exitRequested=false;lastBump=-Infinity;
      settleCar(car,me.daeguRide,target);
      localGear.set(me.daeguRide,car.gear);
      Object.assign(me,daeguPoint(target),{heading:target.heading,vx:0,vy:0,blocked:false,running:false});
      look(target.heading,3);sync();
    }
    toast("가까운 도로의 빈 차선으로 차량을 옮겼어요.");
  }
  const main=button("daegu-car",use);
  const join=button("daegu-car-join",()=>use(true));
  const alternate=button("daegu-car-rent",rental);
  const drop=button("daegu-car-return",giveBack);
  const brake=button("daegu-car-brake",()=>{if(driving())stop=true;});
  const recover=button("daegu-car-rescue",rescue);
  const controls=button("daegu-car-tools",()=>tools?.menu());
  const hatch=button("daegu-car-hatch",liftGate);
  const couch=button("daegu-car-camp",rest);
  function update(free){
    const active=driving()&&!passenger(),ready=free&&!pending&&!driving()&&!camping()&&available();
    tools?.listen(gameTime());
    const pump=active&&car&&serviceNear(car);
    if(!pump)shownPump=null;
    else if(shownPump!==pump&&Math.hypot(car.speed,car.slide||0)<=serviceSpeed){
      shownPump=pump;toast(pump.name+" · ‘주유 · 세차 · 정비’를 누르세요. PC는 K키로 열 수 있어요.");
    }
    controls(tools&&canRide()?passenger()?"좌석 · 창문":car&&serviceNear(car)?(tools.busy?"작업 중":"주유 · 세차 · 정비"):"차량 제어":null);
    const trunk=ready&&atHatch();
    hatch(trunk?(me.parkedCar.hatch?"트렁크 닫기":"트렁크 열기"):null);
    couch(camping()?(me.daeguRide.sleep?"앉기":"눕기"):trunk&&me.parkedCar.hatch?"차박 · 앉기":null);
    const nearby=ready&&nearbyDriver(),own=ready&&byCar();
    join(nearby&&own?"동승하기":null);
    if(active&&tipped(gameTime())){
      main(null);alternate(null);drop(null);brake(null);recover(null);return;
    }
    const host=!own&&nearby;
    main(camping()?"일어나기":passenger()?exitRequested?"지금 내리기":"내리기":active?"내리기":host?"동승하기":
      ready?(me.parkedCar?own?"타기":null:me.parkedRiver?.kind!=="roadMoto"&&lotHere()?"렌터카 빌리기":null):null);
    alternate(host&&lotHere()&&!me.parkedCar&&me.parkedRiver?.kind!=="roadMoto"?"렌터카 빌리기":null);
    drop((active||ready&&me.parkedCar)&&lotHere(active?9:6)?me.autoStyle?"차고 보관":"차량 반납":null);
    brake(active&&!carTouch?.buttons?"브레이크":null);
    recover(active&&!tools?.busy&&Math.hypot(car.speed,car.slide??0)<.5?"차량 구조":null);
  }
  function syncPressure(time,active){
    const r=me.daeguRide,p=car.press;
    // Keep the short contact grace period only while the original push
    // still acts in this direction. Never echo a relay back to its source.
    const relaying=p&&car.pusher&&car.pusher!==p.pressTarget&&car.pressX*p.pressX+car.pressZ*p.pressZ>0;
    if(active&&p&&time-p.pressAt<135&&(car.driveAccel||relaying)){
      const began=r.pressTarget!==p.pressTarget||r.pressStart!==p.pressStart;
      Object.assign(r,p);
      if(began)wakeSync();
    }else{
      car.press=null;
      if(!r.pressTarget)return;
      delete r.pressTarget;delete r.pressAt;delete r.pressStart;delete r.pressX;delete r.pressZ;
      wakeSync();
    }
  }
  function cabinWeather(ride,p,rain,wet,snow,time){
    let cabin=localCabin.get(ride);
    if(!cabin)localCabin.set(ride,cabin={rain:0,wet:0,snow:0});
    cabin.covered=inDrivingTunnel(p.x,p.z,ride.h);
    // Cabin audio fades more slowly than pose updates. Inspect the other
    // windows at 10 Hz without delaying the local occupant's switch.
    if(cabin.checked===undefined||time<cabin.checked||time-cabin.checked>=100){
      cabin.checked=time;
      cabin.otherOpen=!!ride.driver&&!!(ride.controls&8);
      const host=ride.driver||selfId();
      if(!cabin.otherOpen&&host)for(const other of people.values()){
        const ticket=other.avatar?.daeguRide;
        if(ticket?.driver===host&&ticket.start===ride.start&&ticket.pane){cabin.otherOpen=true;break;}
      }
    }
    cabin.rain=cabin.covered?0:rain;
    cabin.wet=cabin.covered?0:Math.max(0,Math.min(1,wet));
    cabin.snow=cabin.covered?0:Math.max(0,Math.min(1,snow));
    return cabin;
  }
  function tick(time,dt,keys,thumb,paused=false,pad=null,rain=0,first=false,wet=rain,snow=0){
    if(passenger()){
      follow();
      if(passenger()){
        cabinWeather(me.daeguRide,localDaegu(me),rain,wet,snow,time);
        tools?.passengerView(time);
      }
      return false;
    }
    if(!driving()||!car||!session()){tools?.hideInstruments?.();return false;}
    if(paused){
      tools?.hideInstruments?.();
      syncPressure(time,false);
      const changed=!!car.speed||!!car.slide||!car.braking||!!car.drift;
      endDrift(car);driftInputs.clear();me.daeguRide.drift=0;
      car.speed=car.slide=car.throttle=car.pressure=car.shift=car.turnHold=me.vx=me.vy=0;
      car.braking=me.daeguRide.braking=true;
      return changed;
    }
    const key=(k,a)=>Number(keys.has(k)||keys.has(a));
    // The walking stick is round. Preserve its travel but let a full
    // diagonal command both throttle and steering, just like W + D.
    const [tx,ty]=thumb,axis=Math.max(Math.abs(tx),Math.abs(ty));
    const scale=axis?Math.min(1,Math.hypot(tx,ty))/axis:0;
    // Button steering and throttle are independent, even at partial lock.
    let turn=(pad?.split?pad.turn:tx*scale)+key("d","ArrowRight")-key("a","ArrowLeft");
    const forward=key("w","ArrowUp"),back=key("s","ArrowDown");
    let pedal=(pad?.split?pad.power:-ty*scale)+forward-back;
    // Pressing the opposite key before releasing the throttle means
    // stop, not neutral. S alone retains brake-then-reverse behaviour.
    let braking=brakeHeld||stop||!!pad?.brake||!!(forward&&back);
    if(assist){
      if(braking||Math.abs(turn)>.04||Math.abs(pedal)>.04||driftInputs.size||pad?.drift||tipped(time)||tools?.busy){
        disengage("자율주행을 해제했어요.");
      }else{
        const command=assist.route(car,roadUsers,dt);
        if(command.reason){
          disengage(command.reason,true);braking=true;pedal=turn=0;
        }else{
          turn=command.turn;pedal=command.pedal;braking=command.brake;
        }
      }
    }
    const heading=car.heading,wasMoving=!!car.speed||!!car.slide,prevSteer=car.steer,prevBrake=car.braking;
    // Ease across the parking shoulder on departure. Steering input takes
    // control immediately, even before the car clears the bay.
    if(tools?.busy){pedal=turn=0;braking=true;}
    if(car.origin){
      const d=distance(car,car.origin);
      if(turn||pedal<0||d>=14)car.origin=null;
      else if(pedal>0){
        const error=(car.origin.heading-heading+540)%360-180;
        turn=d<3?-.38*car.origin.side:d<5?0:Math.max(-.7,Math.min(.7,error*.043));
      }
    }
    car.h=me.daeguRide.h;
    const bump=car.bumpAt;
    receiveImpact(car,me.daeguRide,selfId(),people,time);
    const onSide=tipped(time);
    // Let the collision momentum run out without allowing throttle or steer
    // to drag the car away while its wheels are off the ground.
    if(onSide){
      car.steer=0;endDrift(car);
      // Bodywork scraping the road also dissipates lateral impact energy.
      const friction=Math.exp(-Math.min(dt,maxDriveStep)*1.65);
      car.speed*=friction;car.slide=(car.slide||0)*friction;
    }
    const oldX=car.x,oldZ=car.z;
    const cabin=cabinWeather(me.daeguRide,car,rain,wet,snow,time);
    car.wet=cabin.wet;car.snow=cabin.snow;
    tools?.instruments?.(time,first);
    driveCar(car,Math.min(dt,maxDriveStep),onSide?0:pedal*(tools?.power??1),onSide?0:turn,onSide||tools?.busy||braking,roadUsers,time,
      !onSide&&(driftInputs.size>0||!!pad?.drift)&&!car.origin);
    if(car.propHit){
      me.daeguRide.propHit=car.propHit;delete car.propHit;wakeSync();
    }else if(time-me.daeguRide.propHit?.at>2600)delete me.daeguRide.propHit;
    if(assist&&(car.hit||bump!==car.bumpAt&&car.force>.48))disengage("충돌로 자율주행을 중지했어요.",true);
    tools?.tick(time,Math.hypot(car.x-oldX,car.z-oldZ),pedal,bump!==car.bumpAt?car.force:0);
    if(tipped(time)&&me.daeguRide.rollAt!==car.rollAt){
      Object.assign(me.daeguRide,{rollAt:car.rollAt,rollSide:car.rollSide});
      resetInput();wakeSync();
    }else if(!tipped(time)&&me.daeguRide.rollAt!=null){
      delete me.daeguRide.rollAt;delete me.daeguRide.rollSide;wakeSync();
    }
    syncPressure(time,!car.braking);
    if(bump!==car.bumpAt||me.daeguRide.impactAt!=null&&time-car.bumpAt>800){
      const r=me.daeguRide;
      delete r.impactTarget;delete r.impactStart;delete r.impactX;delete r.impactZ;delete r.impactRoll;
      if(bump!==car.bumpAt){
        impactSound?.(car.force);
        Object.assign(r,{impactAt:time,impact:car.force},car.push);
      }else{
        delete r.impactAt;delete r.impact;
      }
      wakeSync();
    }
    if(!car.speed&&!car.slide)stop=false;
    if(car.hit&&Math.hypot(car.speed,car.slide)<.4&&time-lastBump>4000){
      lastBump=time;toast("앞이 막혔어요. 후진하거나 ‘차량 구조’를 이용하세요.");
    }
    const v=velocity(car);
    Object.assign(me,daeguPoint(car),{heading:car.heading,vx:v.x,vy:v.z});
    localGear.set(me.daeguRide,car.gear);
    Object.assign(me.daeguRide,{steer:car.steer,drift:Math.round((car.drift||0)*100)/100,braking:car.braking,h:car.h});
    turnView((car.heading-heading+540)%360-180);
    return wasMoving||!!car.speed||!!car.slide||prevBrake!==car.braking||Math.abs(prevSteer-car.steer)>.002;
  }
  function cancel(){
    pending=null;
    if(driving()||camping())halt();
    delete me.autoStyle;delete me.assignedDrive;delete me.parkedCar;
  }
  return {tick,restore,driving,engage,disengage,automatic:()=>assist?.nav,tipped,setDrift,cancel,update,receive,cabinAction,issueCar,finishDuty,travelPass,request:()=>pending,setBrake:value=>{brakeHeld=value;},
    title:()=>camping()?(me.daeguRide.sleep?"차박 · 낮잠":"차박 · 휴식"):driving()?(passenger()?"동승 ":car.speed<0?"후진 ":"")+Math.round(Math.hypot(me.vx,me.vy)*3.6)+
      " km/h · "+carSpec(me.daeguRide.model).name:null};
}
