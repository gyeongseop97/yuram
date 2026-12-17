import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {cityPose,nearbyStop,stopFor,stopName,nextTrip,destinations,lineNames} from "./daegu-transit.js";
import {metroEntrances,places,railStops as stations,cableBase,cableTop,mast,spot} from "./daegu-sites.js";
import {grade,lakeSurface} from "./daegu-grade.js";
import {openWater} from "./daegu-water.js";
import {railMotion,railTrack,stationFor,railLocal,platformX,streetStops,liftPose,platformClock} from "./daegu-railway.js";
export * from "./daegu-railway.js";
export const stops=["station","daegu","jungang","banwoldang","seomun",...stations,"dureau","apsan","suseong"];
export const hubs=places;

const base=grade(cableBase.x,cableBase.z)+3,top=grade(cableTop.x,cableTop.z)+14;
const cableYaw=Math.atan2(cableTop.x-cableBase.x,cableBase.z-cableTop.z)*180/Math.PI;
export const cablePoint=t=>({
  x:cableBase.x+(cableTop.x-cableBase.x)*t,
  z:cableBase.z+(cableTop.z-cableBase.z)*t,
  h:base+(top-base)*t-4.5*Math.sin(Math.PI*t)
});
export const launch=spot(places.suseong,0,11);
const lift=spot(mast,0,18),liftFloor=grade(mast.x,mast.z)+.03;
const goal=p=>({...daeguPoint(p),heading:p.heading});
const names={rail:"3호선 모노레일",boat:"수성못 오리배",cable:"앞산 케이블카",tower:"83타워 전망대"};
const norm=h=>(h+360)%360;
// The same server clock and measured route drive the passenger, carriage and
// spectators. A slow or late room snapshot must not restart the ride.
const boatHeight=time=>lakeSurface+.26+.045*Math.sin(time/430);
export function sampleDaeguRide(ride,time){
  const {kind,from,to,start,back}=ride;
  if(kind==="metro"||kind==="bus")return cityPose(ride,time);
  if(kind==="boat")return {h:boatHeight(time)};
  if(kind==="platform")return {h:ride.h};
  if(kind==="lift"){
    const p=liftPose(ride,time);return p&&{...p,...daeguPoint(p)};
  }
  if(!Number.isFinite(start))return null;
  if(kind==="rail"){
    const phase=railMotion(from,to,time-start);if(!phase)return null;
    const p=railTrack(phase.d+phase.sign*(ride.car??1)*13.46,phase.sign);
    const t=ride.boarded==null?1:Math.min(1,Math.max(0,(time-ride.boarded)/800));
    const yaw=p.heading*Math.PI/180,side=2.95*(1-t*t*(3-2*t));
    p.x-=side*Math.cos(yaw);p.z-=side*Math.sin(yaw);p.walking=t<1;
    return {...daeguPoint(p),...phase,walking:p.walking,h:p.h,heading:p.heading,done:!!phase.done};
  }
  const ms=kind==="cable"?49000:9600;
  const t=Math.max(0,Math.min(1,(time-start)/ms)),u=t*t*(3-2*t);
  const pose=(p,h,heading)=>({...daeguPoint(p),h,heading,done:t===1});
  if(kind==="cable"){
    const p=cablePoint(back?1-u:u);
    return pose(p,p.h,norm(cableYaw+(back?180:0)));
  }
  return kind==="tower"?pose(lift,liftFloor+108*u,115):null;
}
export function createDaeguTravel({me,movePlayerTo,gameTime,resetInput,focusGame,toast,session,wakeSync,look,turnView,viewYaw}){
  let trip=null,pending=null,speed=0,allowed=false;
  const near=(p,r)=>Math.hypot(me.x-50000-p.x,me.y-40000-p.z)<r;
  const hub=()=>stops.find(id=>near(hubs[id],id==="station"?21:10)||
    (metroEntrances[id]&&near(metroEntrances[id],8.6)));
  const atTrain=()=>!trip&&me.seat==null&&near(hubs.station,24);
  function cancel(){trip=null;pending=null;speed=0;delete me.daeguRide;}
  function arrive(id){
    cancel();movePlayerTo(goal(streetStops.find(p=>p.id===id)??hubs[id]),hubs[id].name);focusGame();
  }
  function show(kind,choices,rail=false){
    resetInput();
    const dialog=document.createElement("dialog");dialog.className="dv-dialog";
    dialog.style.maxHeight="min(78dvh,620px)";dialog.style.overflowY="auto";
    const title=document.createElement("h2");title.textContent=kind;dialog.append(title);
    if(rail){
      dialog.className+=" dv-rail";
      const close=document.createElement("button");close.className="dv-close";
      close.textContent="닫기";close.type="button";close.onclick=()=>dialog.close();dialog.append(close);
    }
    for(const [text,run,info] of rail?choices:[...choices,["닫기",()=>{}]]){
      const b=document.createElement("button");b.type="button";b.className="dv-action";b.textContent=text;
      if(rail){
        const small=document.createElement("small");small.textContent=info;b.append(small);
      }else{b.style.display="block";b.style.width="100%";b.style.marginTop="6px";}
      b.onclick=()=>{dialog.close();if(session())run();};dialog.append(b);
    }
    dialog.addEventListener("close",()=>{dialog.remove();focusGame();},{once:true});document.body.append(dialog);dialog.showModal();
  }
  const actualStop=kind=>nearbyStop(localDaegu(me),kind);
  const usingCity=()=>trip?.kind==="metro"||trip?.kind==="bus";
  function chooseTransit(kind){
    if(trip||pending||!allowed)return;
    const q=actualStop(kind);if(!q)return;
    const choices=destinations(q).map(option=>[
      lineNames[option.line]+" · "+stopName(option.to)+" 방면",()=>{
        if(trip||pending||!allowed||actualStop(kind)!==q)return;
        const r=nextTrip(option,gameTime());
        if(kind==="bus"&&gameTime()<r.start){
          pending={r,q};toast("유람 01을 기다리는 중이에요. 정류장을 떠나면 취소돼요.");return;
        }
        embark(r);
      }
    ]);
    show(q.name+(kind==="metro"?" · 지하철":" · 버스"),choices);
  }
  function embark(r){
    resetInput();focusGame();
    const now=gameTime(),pose=cityPose(r,now);
    trip={kind:r.kind,from:r.from,to:r.to,phase:null};
    me.daeguRide={...r,h:pose.h};
    Object.assign(me,{groundSit:false,vx:0,vy:0,running:false,blocked:false,gesture:null});
    look(pose.waiting?pose.heading:pose.heading+31,pose.waiting?0:3);
    tick(now,0,new Set(),[0,0]);wakeSync();
  }
  function alight(id){
    const r=me.daeguRide,pose=cityPose(r,gameTime()),q=stopFor(id,pose.sign);
    const side=q.kind==="bus"?pose.sign:0;
    // Leave the rider on the pavement, clear of the rear panel and bench.
    const p=side?{x:q.x-.93*Math.cos(q.heading*Math.PI/180),z:q.z-.93*Math.sin(q.heading*Math.PI/180),
      heading:norm(q.heading-90)}:q;
    cancel();movePlayerTo(goal(p),q.name);wakeSync();focusGame();
  }
  function leaveTransit(){
    if(pending){pending=null;toast("버스 대기를 취소했어요.");return;}
    if(!usingCity())return;
    const r=me.daeguRide,p=cityPose(r,gameTime());
    if(p.standing){alight(p.current);return;}
    if(p.next===r.to){toast(stopName(r.to)+"에서 내릴 예정이에요.");return;}
    trip.requested=!trip.requested;
    toast(trip.requested?stopName(p.next)+"에서 내립니다.":"하차 요청을 취소했어요.");
  }
  function cityTick(time){
    const r=me.daeguRide,p=cityPose(r,time);
    if(!p){cancel();return false;}
    r.h=p.h;
    // Preserve the look-around offset when a bus or subway rounds a bend.
    if(trip.heading!=null&&!p.waiting&&trip.phase!=="platform"){
      turnView?.((p.heading-trip.heading+540)%360-180);
    }
    trip.heading=p.heading;
    Object.assign(me,{x:p.x,y:p.y,heading:p.heading});
    if(p.done||trip.requested&&p.standing){alight(p.done?r.to:p.current);return true;}
    const phase=p.waiting?"platform":p.standing?p.current:"running";
    if(phase!==trip.phase){
      if(trip.phase==="platform")look(norm(p.heading+8),-4);
      if(phase==="running")toast("다음은 "+stopName(p.next)+"입니다.");
      else if(p.standing&&!p.waiting&&p.current!==r.from)toast(stopName(p.current)+"에 도착했어요.");
      trip.phase=phase;
    }
    const state=p.waiting?"열차 도착 "+p.seconds+"초":p.standing?
      stopName(p.current)+(p.current===r.to?" · 하차":" · 출발 "+p.seconds+"초"):
      "다음 "+stopName(p.next)+" · "+p.seconds+"초";
    trip.title=lineNames[r.line]+" · "+state;
    trip.label=p.waiting?"지상으로":p.standing?"내리기":trip.requested?"하차 취소":
      p.next===r.to?"하차 예정":"다음 역 하차";
    if(r.kind==="bus"&&trip.label==="다음 역 하차")trip.label="하차벨";
    return true;
  }
  const street=()=>streetStops.find(p=>near(p,2.65));
  function startLift(e,to,sign,back=false){
    resetInput();focusGame();
    const start=gameTime(),from=e.id,entry=e.entry,approach=back?trip.v:undefined;
    trip={from,to,kind:"lift"};
    me.daeguRide={kind:"lift",from,to,start,entry,sign,back,approach,h:e.h};
    Object.assign(me,{groundSit:false,vx:0,vy:0,running:false,blocked:false,gesture:null});
    tick(start,0,new Set(),[0,0]);wakeSync();
  }
  function liftTick(r,p){
    if(!p){cancel();return false;}
    if(p.done){
      if(!r.back)return waitAt(r.from,r.to,r.sign,r.entry);
      const point=streetStops.find(q=>q.id===r.from&&q.entry===r.entry);
      cancel();movePlayerTo({...goal(point),heading:norm(point.heading+180)},hubs[r.from].name);
      wakeSync();focusGame();return true;
    }
    r.h=p.h;
    Object.assign(me,{x:p.x,y:p.y,heading:p.heading});
    trip.walking=p.walking;
    const yaw=p.walking&&p.stage!=="hall"&&p.doors<1?trip.heading??p.heading:p.heading;
    if(trip.heading==null)look(yaw,0);
    else turnView?.((yaw-trip.heading+540)%360-180);
    trip.heading=yaw;
    const stage=p.stage==="hall"?"대합실":p.stage==="platform"?"승강장":"승강기";
    trip.title=hubs[r.from].name+" · "+stage+" "+p.seconds+"초";
    return true;
  }
  function waitAt(from,to,sign,entry=0,car=1){
    const p=stationFor(from),h=p.h+.08;
    trip={kind:"platform",from,to,u:platformX(sign),v:sign*13.46*car};
    me.daeguRide={kind:"platform",from,to,sign,entry,h,start:gameTime()};
    const heading=norm(p.heading+(sign>0?123:-57));
    look(heading,1);me.heading=heading;
    platformTick(gameTime(),0,new Set(),[0,0]);wakeSync();
    toast(to?"문이 열리면 승강장 안쪽에서 탑승하세요.":"승강기에 타면 지상으로 내려가요.");
    return true;
  }
  function platformTick(time,dt,keys,thumb){
    const r=me.daeguRide,{from,to,sign}=r,p=stationFor(from);
    const key=(a,b)=>Number(keys.has(a)||keys.has(b));
    const side=thumb[0]+key("d","ArrowRight")-key("a","ArrowLeft");
    const ahead=-thumb[1]+key("w","ArrowUp")-key("s","ArrowDown");
    const pan=(viewYaw?.()??me.heading)*Math.PI/180,sp=3.4*dt/Math.max(1,Math.hypot(side,ahead));
    const dx=sp*(Math.cos(pan)*side+Math.sin(pan)*ahead),dz=sp*(Math.sin(pan)*side-Math.cos(pan)*ahead);
    const x=platformX(sign);
    const u=Math.min(x+.76,Math.max(x-.92,trip.u+dx*p.c-dz*p.s));
    const v=Math.min(17.6,Math.max(-17.6,trip.v+dx*p.s+dz*p.c));
    trip.walking=Math.abs(u-trip.u)+Math.abs(v-trip.v)>.001;
    if(trip.walking)me.heading=norm(Math.atan2(dx,-dz)*180/Math.PI);
    trip.u=u;trip.v=v;
    Object.assign(me,daeguPoint(railLocal(p,u,v)));
    trip.car=Math.round(v*sign/13.46);
    const door=Math.abs(v*sign-trip.car*13.46)<2.3;
    const {open,seconds}=platformClock(from,sign,time);
    trip.label=to&&door&&open?"모노레일 타기":null;
    trip.title=to?"③ "+hubs[to].name+" · "+(open?(door?"탑승 ":"문 앞으로 "):"대기 ")+seconds+"초":
      hubs[from].name+" · 승강장";
    return true;
  }
  function boardTrain(){
    const r=me.daeguRide,now=gameTime(),{from,to,sign}=r;
    const {open,age}=platformClock(from,sign,now);
    if(!to||!open||Math.abs(trip.v*sign-trip.car*13.46)>=2.3)return;
    const car=trip.car;
    trip={kind:"rail",from,to};
    me.daeguRide={kind:"rail",from,to,h:r.h,start:now-age,boarded:now,car};
    resetInput();focusGame();tick(now,0,new Set(),[0,0]);wakeSync();
  }
  function stepOff(id,sign){
    const {car}=me.daeguRide;
    return waitAt(id,null,sign,id==="namsan"&&sign<0?1:0,car);
  }
  function railTick(time,p){
    trip.walking=p?.walking;
    if(!p){cancel();return true;}
    const {to,from,requested}=trip;
    if(p.done||requested&&(p.current===requested||
      (stations.indexOf(p.current)-stations.indexOf(requested))*p.sign>0)){
      if((p.done&&p.sinceArrival<1150)||(!p.done&&p.current===requested&&p.doorAge<1150)){
        trip.title="③ "+hubs[requested||to].name+" · 도착";
        trip.label=null;me.daeguRide.h=p.h;
        Object.assign(me,{x:p.x,y:p.y,heading:p.heading});return true;
      }
      return stepOff(requested||to,p.sign);
    }
    if(trip.heading!=null)turnView?.((p.heading-trip.heading+540)%360-180);
    else look(norm(p.heading+26),-4);
    trip.heading=p.heading;
    me.daeguRide.h=p.h;
    Object.assign(me,{x:p.x,y:p.y,heading:p.heading});
    const phase=p.standing?p.current:"to-"+p.next;
    if(trip.phase!==phase){
      if(!p.standing)toast("다음은 "+hubs[p.next].name+"입니다.");
      else if(p.current!==from)toast(hubs[p.current].name+"에 도착했어요.");
      trip.phase=phase;
    }
    trip.title="③ "+(p.standing?hubs[p.current].name+" · 출발 ":"다음 "+hubs[p.next].name+" · ")+p.seconds+"초";
    trip.label=p.standing?(p.doors>=.95?"내리기":null):requested?"하차 취소":p.next===to?"하차 예정":"다음 역 하차";
    return true;
  }
  function leaveRail(){
    const p=sampleDaeguRide(me.daeguRide,gameTime());
    if(!p)return;
    if(p.standing){if(p.doors>=.95)stepOff(p.current,p.sign);return;}
    if(p.next===trip.to){toast(hubs[trip.to].name+"에서 내릴 예정이에요.");return;}
    trip.requested=trip.requested?null:p.next;
    toast(trip.requested?hubs[p.next].name+"에서 내립니다.":"하차 요청을 취소했어요.");
  }
  function begin(kind,from){
    resetInput();focusGame();
    trip={kind,from};
    me.daeguRide={kind,start:gameTime()};
    me.groundSit=false;me.vx=me.vy=0;me.running=me.blocked=false;me.gesture=null;
    if(kind==="boat"){
      Object.assign(me,daeguPoint(launch),{heading:180});look(180);
      toast("앞뒤로 페달을 밟고 좌우로 방향을 틀어요. 반납하면 선착장으로 돌아와요.");
    }else if(kind==="tower")look(102,4);else if(kind==="cable")look(norm(cableYaw+26));
    tick(me.daeguRide.start,0,new Set(),[0,0]);wakeSync();
  }
  function ticket(){
    const id=street()?.id??hub();if(!id||trip||!allowed)return;
    show("순간이동",stops.filter(k=>k!==id).map(k=>[hubs[k].name,()=>arrive(k)]));
  }
  function ride(){
    if(!allowed)return;
    if(trip){
      if(trip.kind==="cable"&&trip.summit){
        trip.summit=false;me.daeguRide.back=true;me.daeguRide.start=gameTime();
        look(norm(cableYaw+206));wakeSync();return;
      }
      if(trip.kind==="rail"){leaveRail();return;}
      if(trip.kind==="platform"){boardTrain();return;}
      if(trip.kind==="lift")return;
      arrive(trip.from);return;
    }
    const entrance=street(),id=entrance?.id??hub();
    if(entrance){
      const n=stations.indexOf(id);
      const options=stations.map((k,i)=>[k,i]).filter(([k])=>k!==id);
      options.sort((a,b)=>Math.abs(a[1]-n)-Math.abs(b[1]-n));
      show("③ "+hubs[id].name+" · 내릴 역",options.map(([k,i])=>[
        hubs[k].name,()=>{
          if(!trip&&!pending&&allowed&&street()===entrance)startLift(entrance,k,Math.sign(i-n));
        },(322+i)+" · "+Math.abs(i-n)+"정거장"+(k==="myeongdeok"?" · ① 환승":k==="cheongna"?" · ② 환승":"")
      ]),true);
    }else if(id==="suseong")begin("boat",id);
    else if(id==="apsan")begin("cable",id);
    else if(near(hubs.tower,17))begin("tower","tower");
  }
  function action(id,run){
    const btn=document.createElement("button");btn.id="daegu-"+id;btn.type="button";btn.className="primary activity-button";
    btn.hidden=true;btn.onclick=run;document.getElementById("context-actions").append(btn);return btn;
  }
  const transfer=action("metro",ticket),board=action("ride",ride);
  const express=action("rail-skip",()=>{
    if(!allowed)return;
    const r=me.daeguRide;
    if(trip?.kind==="rail")stepOff(trip.to,Math.sign(stations.indexOf(r.to)-stations.indexOf(r.from)));
    else if(trip?.kind==="platform"){
      const e=streetStops.find(p=>p.id===r.from&&p.entry===r.entry);
      startLift(e,r.to,r.sign,true);
    }
  });
  const subway=action("subway",()=>usingCity()?leaveTransit():chooseTransit("metro"));
  const bus=action("citybus",()=>pending||usingCity()?leaveTransit():chooseTransit("bus"));
  function set(btn,label){
    btn.hidden=!label;
    if(label&&btn.dataset.label!==label){btn.textContent=label;btn.dataset.label=label;}
  }
  function update(free){
    allowed=free;
    const id=hub();
    if(!free)pending=null;
    set(subway,free&&!pending?(trip?trip.kind==="metro"?trip.label:null:actualStop("metro")?"지하철 타기":null):null);
    set(bus,free?(pending?"대기 취소 · "+Math.max(1,Math.ceil((pending.r.start-gameTime())/1000))+"초":
      trip?trip.kind==="bus"?trip.label:null:actualStop("bus")?"버스 타기":null):null);
    set(transfer,free&&!trip&&!pending&&(id||street())?"순간이동":null);
    const label=trip?(["rail","platform","lift"].includes(trip.kind)?trip.label:trip.kind==="boat"?"오리배 반납":trip.summit?"케이블카로 하산":"내려가기"):
      street()?"승강기 타기":id==="suseong"?"오리배 타기":id==="apsan"?"케이블카 타기":near(hubs.tower,17)?"전망대 오르기":null;
    express.dataset.waiting=trip?.kind==="platform"&&trip.to?"1":"0";
    set(express,free&&trip?.kind==="rail"?"도착지로":free&&trip?.kind==="platform"?"지상으로":null);
    set(board,free&&!pending&&!usingCity()?label:null);
  }
  function tick(time,dt,keys,thumb){
    if(pending){
      const {r,q}=pending;
      if(!allowed||!session()||actualStop("bus")!==q||time>r.start+4400)pending=null;
      else if(time>=r.start){pending=null;embark(r);return true;}
    }
    if(!trip||!me.daeguRide||!session()){if(trip)cancel();return false;}
    if(usingCity())return cityTick(time);
    const {kind,from,to}=trip;
    if(kind==="platform")return platformTick(time,dt,keys,thumb);
    const pose=sampleDaeguRide(me.daeguRide,time);
    if(kind==="lift")return liftTick(me.daeguRide,pose);
    if(kind==="rail")return railTick(time,pose);
    me.daeguRide.h=pose.h;
    if(kind!=="boat"){
      Object.assign(me,{x:pose.x,y:pose.y,heading:pose.heading});
      if(pose.done&&kind==="cable"){
        if(me.daeguRide.back)arrive(from);
        else if(!trip.summit){trip.summit=true;look(0,6);toast("앞산 정상이에요. 시선을 돌려 야경을 감상해 보세요.");}
      }
    }else{
      const key=(k,a)=>Number(keys.has(k)||keys.has(a));
      const turn=thumb[0]+key("d","ArrowRight")-key("a","ArrowLeft");
      const pedal=-thumb[1]+key("w","ArrowUp")-key("s","ArrowDown");
      speed+=(Math.max(-2.3,Math.min(5,pedal*5))-speed)*(1-Math.exp(-dt*2.4));
      const h=norm(me.heading+turn*73*dt),yaw=h*Math.PI/180;
      const p=localDaegu(me);p.x+=Math.sin(yaw)*speed*dt;p.z-=Math.cos(yaw)*speed*dt;
      if(!openWater(p))speed=0;
      else Object.assign(me,daeguPoint(p));
      me.heading=h;me.vx=Math.sin(yaw)*speed;me.vy=-Math.cos(yaw)*speed;
    }
    return true;
  }
  return {update,tick,cancel,atTrain,sample:sampleDaeguRide,walking:()=>!!trip?.walking,title:()=>trip&&(trip.title||names[trip.kind])};
}
