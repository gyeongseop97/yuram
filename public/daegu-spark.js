import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {surfaceAt} from "./daegu-art-grid.js";

// The mapped block at Dongseong-ro 6-gil 61. Coordinates below are in metres,
// in a local frame aligned to the long edge of the parcel.
export const spark={x:293.2,z:21.7,yaw:-.23355,width:86.9,depth:33.01,height:25.8};
export const wheel={x:4,z:-3,radius:19,count:28,period:168000};
const tau=Math.PI*2,c=Math.cos(spark.yaw),s=Math.sin(spark.yaw);
const yaw=-spark.yaw*360/tau;
export const groundY=surfaceAt(spark.x,spark.z);
const roofY=groundY+spark.height;
export function roofPoint(x,z,heading=0){
  const p={x:spark.x+c*x+s*z,z:spark.z-s*x+c*z};
  return {...daeguPoint(p),heading:(heading+yaw+360)%360};
}
export function roofLocal(world){
  const p=localDaegu(world),x=p.x-spark.x,z=p.z-spark.z;
  return {x:x*c-z*s,z:x*s+z*c};
}
export const sparkDoor={...roofPoint(0,18.8),name:"스파크랜드",priority:4,category:"activity",
  district:"동성로",guide:{title:"스파크랜드 · 7층 옥상",description:"정문에서 옥상에 올라 왼쪽 승강기와 관람차 사이를 걸어 보세요. 아래로 내려온 빨간 객실에 네 명까지 함께 탈 수 있어요."}};
export function gondola(clock,slot){
  const angle=tau*((clock%wheel.period)/wheel.period+slot/wheel.count);
  return {angle,x:wheel.x+wheel.radius*Math.sin(angle),z:wheel.z,y:.12+wheel.radius*(1-Math.cos(angle))};
}
function seconds(ms){return Math.max(1,Math.ceil(ms/1000));}
export function windowAt(t,slot){
  const phase=(t+slot*wheel.period/wheel.count+wheel.period/2)%wheel.period-wheel.period/2;
  return {open:Math.abs(phase)<=2500,left:seconds(2500-phase),wait:seconds((phase>0?wheel.period:0)-phase-2500)};
}
export function loadingSlot(t){
  const slot=(wheel.count-Math.round((t%wheel.period)*wheel.count/wheel.period))%wheel.count;
  return {slot,...windowAt(t,slot)};
}
export function wheelSeat(ride,clock){
  if(ride.slot==null)return {h:roofY+.04};
  const q=gondola(clock,ride.slot),side=ride.seat%2?1:-1;
  return {...roofPoint(q.x+.67*side,q.z+(ride.seat<2?-.45:.45),-90*side),h:roofY+q.y};
}
export function roofOpen(x,z){
  if(Math.abs(x)>42.42||Math.abs(z)>15.47)return false;
  if(Math.abs(x+25)<3.16&&Math.abs(z-8)<2.08)return false;
  const dx=Math.abs(x-wheel.x),dz=Math.abs(z-wheel.z);
  if(dx<8.42&&dz<1.82||Math.abs(dx-9.6)<1.19&&Math.abs(dz-3.5)<1.19||
    Math.abs(dx-3.8)<.37&&Math.abs(z+.4)<.37)return false;
  if(z>13.59&&[-13,16,32].some(u=>Math.abs(x-u)<2.98))return false;
  return Math.abs((x-29.7)*.284-(z-4.62)*.959)>3.1||Math.abs((x-29.7)*.959+(z-4.62)*.284)>.61;
}

export function createSparkVisit({me,people,session,gameTime,viewYaw,look,resetInput,focusGame,toast,wakeSync,runBlend,world,lastScene,savePhoto,eyes=()=>false}){
  const button=document.getElementById("daegu-spark");
  const active=()=>me.daeguRide?.kind==="spark";
  const moving=()=>active()&&me.daeguRide.slot==null&&Math.hypot(me.vx,me.vy)>.1;
  let ready=false,offer=null,location="";
  function available(slot,own){
    let mask=0;
    for(const {avatar,id} of people.values()){
      const other=avatar?.daeguRide;
      if(other?.kind!=="spark"||other.slot!==slot||id===session()?.id)continue;
      if(!own||other.start<own.start||other.start===own.start&&id<session()?.id)mask|=1<<other.seat;
    }
    return mask;
  }
  function freeSeat(mask){for(let i=0;i<4;i++)if(!(mask&(1<<i)))return i;return -1;}
  function offerAt(t){
    if(!ready||me.bus||me.sport||me.groundSit)return;
    if(!active()){
      if(!me.daeguRide&&Math.hypot(me.x-sparkDoor.x,me.y-sparkDoor.y)<3.32)return {label:"7층 옥상으로",action:"up"};
      return;
    }
    const r=me.daeguRide;
    if(r.slot!=null){
      const w=windowAt(t,r.slot);
      location="관람차 "+(r.slot+1)+"호 · "+(w.open?"하차 "+w.left+"초":"하차까지 "+w.wait+"초");
      if(w.open)return {label:"내리기",action:"leave",slot:r.slot};
      return;
    }
    const {x,z}=roofLocal(me);
    location="스파크랜드 · 7층 옥상";
    if(Math.hypot(x+25,z-10.2)<3)return {label:"1층으로",action:"down"};
    if(Math.hypot(x-4,z+.25)<3.45){
      const w=loadingSlot(t),seat=freeSeat(available(w.slot));
      location="관람차 "+(w.slot+1)+"호 · "+(!w.open?"다음 칸 대기":seat<0?"만석":w.left+"초");
      if(w.open&&seat>=0)return {label:"관람차 타기",action:"board",slot:w.slot,seat};
    }else if(Math.hypot(x-31,z-5)<2.9){
      location="관람차 포토존";
      return {label:"기념사진 찍기",action:"photo"};
    }
  }
  function update(free){
    ready=free;offer=offerAt(gameTime());
    button.hidden=!offer;
    if(offer&&button.textContent!==offer.label)button.textContent=offer.label;
  }
  function arrive(p){
    Object.assign(me,p,{vx:0,vy:0,running:false,blocked:false,gesture:null,wave:0});
    resetInput();focusGame();look(p.heading,-3);wakeSync();
  }
  function disembark(){
    me.daeguRide={kind:"spark",start:gameTime(),h:roofY+.04};
    arrive(roofPoint(4,1.57,180));
  }
  button.onclick=()=>{
    const t=gameTime(),choice=offerAt(t);
    if(!choice||choice.action!==offer?.action||choice.slot!==offer.slot)return;
    switch(choice.action){
      case "up":
        me.daeguRide={kind:"spark",start:t,h:roofY+.04};
        arrive(roofPoint(-25,11.65,66));look(me.heading,-13);
        toast("관람차 아래 탑승구에서 빨간 객실을 기다리세요.");break;
      case "down":
        delete me.daeguRide;arrive(roofPoint(0,18.8,180));
        break;
      case "board":{
        const r=me.daeguRide={kind:"spark",slot:choice.slot,seat:choice.seat,start:t,h:roofY};
        const {x,y,h,heading}=wheelSeat(r,t);r.h=h;arrive({x,y,heading});look(eyes()?yaw:yaw+180,eyes()?8:-7);
        toast("아래쪽에 도착할 때마다 내릴 수 있어요.");break;
      }
      case "photo":{
        const scene=lastScene(),w=world();
        if(!scene||!w)return;
        const at=roofPoint(31,5,106);
        const lens=roofPoint(35.32,6.28,-73.5);
        const camera={...lens,pan:lens.heading,height:roofY+1.05,tilt:-21,fov:80};
        resetInput();focusGame();
        try{
          const picture=w.capturePhoto({...scene,clock:t,me:{...scene.me,...at,stepping:false,running:false,
            gesture:{kind:"wave",at:t-720}},photoCamera:camera,portraitFlash:true});
          void savePhoto(picture,{date:t,place:"스파크랜드 · 대관람차",mode:"solo"});
        }catch{toast("잠시 후에 다시 촬영해 주세요.");}
        break;
      }
      case "leave":disembark();break;
    }
    update(ready);
  };
  function tick(time,dt,keys,thumb){
    const r=me.daeguRide;
    if(r.slot!=null){
      const taken=available(r.slot,r);
      if(taken&(1<<r.seat)){
        const seat=freeSeat(available(r.slot));
        if(seat<0){disembark();toast("이 칸은 만석이에요. 다음 칸을 기다려 주세요.");return true;}
        r.seat=seat;wakeSync();
      }
      const {x,y,heading,h}=wheelSeat(r,time);r.h=h;
      Object.assign(me,{x,y,heading});return true;
    }
    const key=(k,a)=>Number(keys.has(k)||keys.has(a));
    const u=thumb[0]+key("d","ArrowRight")-key("a","ArrowLeft"),v=-thumb[1]+key("w","ArrowUp")-key("s","ArrowDown");
    const pan=(viewYaw()-yaw)*tau/360,run=runBlend(),speed=(2.6+run*3.12)/Math.max(1,Math.hypot(u,v));
    const du=(u*Math.cos(pan)+v*Math.sin(pan))*speed,dv=(u*Math.sin(pan)-v*Math.cos(pan))*speed;
    const {x,z}=roofLocal(me),t=Math.min(.09,dt);
    const a=roofOpen(x+du*t,z)?x+du*t:x,b=roofOpen(a,z+dv*t)?z+dv*t:z;
    const p=roofPoint(a,b,Math.atan2(du,-dv)*360/tau);
    me.vx=(p.x-me.x)/Math.max(t,.001);me.vy=(p.y-me.y)/Math.max(t,.001);me.running=run>.42;
    if(moving()){Object.assign(me,p);return true;}
    me.running=false;me.vx=me.vy=0;return false;
  }
  return {active,update,tick,walking:moving,title:()=>active()?location:null};
}
