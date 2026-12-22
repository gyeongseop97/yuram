import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {cityPose,nearbyStop,stopFor,stopName,cityWindow,destinations,lineNames,metroExits} from "./daegu-transit.js";
import {metroEntrances,places,railStops as stations,cableBase,cableTop,mast,spot} from "./daegu-sites.js";
import {grade,lakeSurface} from "./daegu-grade.js";
import {openWater} from "./daegu-water.js";
import {railMotion,railTrack,stationFor,railLocal,platformX,streetStops,liftPose,platformClock,hallPlan} from "./daegu-railway.js";
export * from "./daegu-railway.js";
export const stops=["station","daegu","jungang","banwoldang","seomun",...stations,"dureau","apsan","suseong"];
export const hubs=places;
import {cablePoint,cableClock,cableEntrance,cableExit} from "./daegu-cable.js";
import {cityLines} from "./daegu-services.js";
import {vehicle,onFloor,entrance,nearDoor,walkAisle,seatsFor,stepVector} from "./daegu-cabin.js";
export {cablePoint};
const cableYaw=Math.atan2(cableTop.x-cableBase.x,cableBase.z-cableTop.z)*180/Math.PI;
export const launch=spot(places.suseong,0,11);
const lift=spot(mast,0,18),liftFloor=grade(mast.x,mast.z)+.03;
const goal=p=>({...daeguPoint(p),heading:p.heading});
const names={rail:"3호선 모노레일",boat:"수성못 오리배",cable:"앞산 케이블카",tower:"83타워 전망대"};
const norm=h=>(h+360)%360;
// The same server clock and measured route drive the passenger, carriage and
// spectators. A slow or late room snapshot must not restart the ride.
const boatHeight=time=>lakeSurface+.26+.045*Math.sin(time/430);
import {wheelSeat} from "./daegu-spark.js";
export function sampleDaeguRide(ride,time){
  if(ride.kind==="spark")return ride.slot!=null?wheelSeat(ride,time):null;
  const {kind,from,to,start,back}=ride;
  if(ride.cabin){
    const p=vehicle(ride,time);return p&&onFloor(p,ride);
  }
  if(kind==="metro"||kind==="bus")return cityPose(ride,time);
  if(kind==="boat")return {h:boatHeight(time)};
  if(["platform","hall","metroPlatform"].includes(kind))return {h:ride.h};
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
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const dist=(p,q)=>Math.hypot(p.u-q.u,p.v-q.v);
const upper=sign=>({u:platformX(sign),v:sign*16.9,sign});
const lower=e=>({u:e.u,v:e.v-Math.sign(e.v)*3.1});
const endStation=sign=>stations.at(sign>0?-1:0);
function serviceFor(q,sign,line){
  return destinations(q).find(r=>r.line===line&&r.to===cityLines[line].at(sign>0?-1:0));
}
function metroOrigin(r){
  return cityPose({...r,kind:"metro",start:0,cabin:true},0);
}
export function createDaeguTravel({me,movePlayerTo,gameTime,resetInput,focusGame,toast,session,wakeSync,look,turnView,viewYaw,people=new Map(),selfId=()=>me.id,eyes=()=>false}){
  let trip=null,speed=0,allowed=false;
  const near=(p,r)=>Math.hypot(me.x-50000-p.x,me.y-40000-p.z)<r;
  const hub=()=>stops.find(id=>near(hubs[id],id==="station"?21:10)||
    (metroEntrances[id]&&near(metroEntrances[id],8.6)));
  const atTrain=()=>!trip&&me.seat==null&&near(hubs.station,24);
  function cancel(){trip=null;speed=0;delete me.daeguRide;}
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
  const street=()=>streetStops.find(p=>near(p,2.65));
  function begin(kind,from){
    resetInput();focusGame();
    trip={kind,from};
    me.daeguRide={kind,start:gameTime()};
    me.groundSit=false;me.vx=me.vy=0;me.running=me.blocked=false;me.gesture=null;
    if(kind==="boat"){
      Object.assign(me,daeguPoint(launch),{heading:180});look(180);
      toast("앞뒤로 페달을 밟고 좌우로 방향을 틀어요. 반납하면 선착장으로 돌아와요.");
    }else if(kind==="tower")look(102,4);
    tick(me.daeguRide.start,0,new Set(),[0,0]);wakeSync();
  }
  function ticket(){
    const id=street()?.id??hub();if(!id||trip||!allowed)return;
    show("순간이동",stops.filter(k=>k!==id).map(k=>[hubs[k].name,()=>arrive(k)]));
  }
  const waiting=()=>cableEntrance(localDaegu(me),gameTime());
  function enter(r,heading){
    resetInput();focusGame();
    me.groundSit=false;me.vx=me.vy=0;me.running=me.blocked=false;me.gesture=null;
    trip={kind:r.kind};me.daeguRide=r;
    if(heading!=null){look(heading,3);me.heading=heading;}
    tick(gameTime(),0,new Set(),[0,0]);wakeSync();
  }
  function outside(p,name){
    cancel();movePlayerTo(goal(p),name);focusGame();wakeSync();
  }
  function liftTo(from,entry,stage,sign,back=false){
    const p=stationFor(from);
    const r={kind:"lift",from,entry,sign,stage,back,to:null,start:gameTime()};
    const pos=liftPose(r,r.start);
    if(pos&&p)enter(r,pos.heading);
  }
  function concourse(from,entry,sign,point,platform=false){
    const p=stationFor(from);
    const heading=platform?norm(p.heading+(sign>0?180:0)):norm(p.heading+(point.v>0?180:0));
    const r={kind:platform?"platform":"hall",from,to:null,sign,entry,start:gameTime(),
      h:platform?p.h+.08:p.hall};
    trip={kind:r.kind,...point,plan:hallPlan(p),shafts:[...p.entrances,{u:3,v:20},{u:-7.38,v:-20}]};
    me.daeguRide=r;me.heading=heading;look(heading,3);resetInput();
    tick(gameTime(),0,new Set(),[0,0]);wakeSync();
  }
  function finishLift(r){
    const p=stationFor(r.from);
    if(r.stage==="street"&&r.back||r.stage==="upper"&&r.back&&!p.entrances.length){
      const e=streetStops.find(e=>e.id===r.from&&e.entry===r.entry);
      outside({...e,heading:norm(e.heading+180)},hubs[r.from].name);return;
    }
    const point=r.stage==="upper"?upper(r.sign):lower(p.entrances[r.entry]);
    concourse(r.from,r.entry,r.sign,point,r.stage==="upper"&&!r.back);
    toast(r.stage==="street"?"대합실에서 원하는 방면 승강기로 걸어가세요.":r.back?"출구 승강기로 걸어가세요.":"노란 선 안쪽에서 문이 열리면 타세요.");
  }
  function stationTick(r,time,dx,dz){
    const {from,sign}=r,p=stationFor(from),x=platformX(sign),a=trip.u,b=trip.v;
    const du=dx*p.c-dz*p.s,dv=dx*p.s+dz*p.c;
    const inHall=(u,v)=>trip.plan.some(([x,y,z,w])=>u>=x+.24&&u<=y-.24&&v>=z+.24&&v<=w-.24)&&
      !trip.shafts.some(e=>Math.abs(u-e.u)<1.72&&Math.abs(v-e.v)<1.72);
    if(r.kind==="hall"){
      if(inHall(a+du,b))trip.u+=du;
      if(inHall(trip.u,b+dv))trip.v+=dv;
      const up=[1,-1].find(s=>dist(trip,upper(s))<1.62);
      const i=p.entrances.findIndex(e=>dist(trip,lower(e))<1.64);
      trip.lift=up?{sign:up,entry:r.entry,stage:"upper"}:i!==-1?{sign,entry:i,stage:"street",back:true}:null;
      trip.label=up?hubs[endStation(up)].name+" 방면":i!==-1?"지상으로":null;
      const info=[1,-1].map(s=>hubs[endStation(s)].name+" "+Math.round(dist(trip,upper(s)))+"m");
      trip.title=trip.label||"대합실 · "+info.join(" / ");
    }else{
      trip.u=clamp(a+du,x-.92,x+.76);trip.v=clamp(b+dv,-17.65,17.65);
      const {open,seconds}=platformClock(from,sign,time);
      trip.car=Math.round(trip.v*sign/13.46);
      const door=Math.abs(trip.v*sign-trip.car*13.46)<1.52;
      trip.down=dist(trip,upper(sign))<1.6;
      const terminal=from===endStation(sign);
      trip.label=!terminal&&door&&open?"모노레일 타기":null;
      trip.title=terminal?"종점 · 승강기 "+Math.round(dist(trip,upper(sign)))+"m":
        "③ "+hubs[endStation(sign)].name+" 방면 · "+(open?(door?"탑승 ":"문 앞으로 "):"대기 ")+seconds+"초";
    }
    trip.walking=Math.hypot(trip.u-a,trip.v-b)>.0001;
    Object.assign(me,daeguPoint(railLocal(p,trip.u,trip.v)));
  }
  function chooseSubway(){
    const q=actualStop("metro");if(!allowed||trip||!q)return;
    const choices=[];
    for(const line of ["red","green"])for(const sign of [1,-1]){
      const opt=serviceFor(q,sign,line);if(!opt)continue;
      const ids=cityLines[line],next=ids[ids.indexOf(q.id)+sign];
      choices.push([lineNames[line]+" · "+stopName(opt.to)+" 방면",()=>{
        if(allowed&&!trip&&actualStop("metro")===q){
          metroPlatform(opt);
          trip.returnGate=q;
        }
      },"다음 역 "+stopName(next)+" · 승강장으로"]);
    }
    show(q.name+" · 승강장",choices,true);
  }
  function chooseExit(r){
    if(trip.returnGate){outside(trip.returnGate,stopName(r.from));return;}
    const choices=[],main=stopFor(r.from);
    if(r.from==="banwoldang"){
      const line=r.line==="red"?"green":"red";
      for(const sign of [1,-1]){
        const opt=serviceFor(main,sign,line);
        choices.push([lineNames[line]+" 환승 · "+stopName(opt.to)+" 방면",()=>{
          if(allowed&&me.daeguRide===r)metroPlatform(opt);
        },"다음 역 "+stopName(cityLines[line][cityLines[line].indexOf(r.from)+sign])]);
      }
    }
    for(const q of metroExits(r.from)){
      const name=q.exit?q.exit+"번 출구":r.from==="station"?"동대구역 KTX 광장":r.from==="cheongna"||r.from==="myeongdeok"?"3호선 연결 광장":"역 앞 광장";
      const dx=q.x-main.x,dz=q.z-main.z;
      const compass=["북","북동","동","남동","남","남서","서","북서"];
      const dir=compass[(Math.round(Math.atan2(dx,-dz)*4/Math.PI)+8)%8];
      const info=q===main?"지도에 표시된 출입구":"지도 표시 지점에서 "+dir+"쪽 "+Math.round(Math.hypot(dx,dz))+"m";
      const entry=[name,()=>{if(allowed&&me.daeguRide===r)outside(q,q.name+" · "+name);},info];
      if(q===main)choices.unshift(entry);else choices.push(entry);
    }
    show(main.name+" · 지상으로",choices,true);
  }
  function metroPlatform(opt,atDoor=false){
    const r={kind:"metroPlatform",line:opt.line,from:opt.from,to:opt.to,start:gameTime()};
    const p=metroOrigin(r);
    r.h=p.h;r.u=atDoor?2.72:4.87;r.v=atDoor?0:-3.72;
    enter(r,norm(p.heading+(atDoor?90:-39)));
    if(!atDoor)toast("노란 선 앞, 열차 가운데 문에서 탑승하세요.");
  }
  function subwayTick(r,time,dx,dz){
    const p=metroOrigin(r),{du,dv}=stepVector(dx,dz,p.heading),a=r.u,b=r.v;
    r.u=clamp(a+du,2.1,5.71);r.v=clamp(b+dv,-25,25);
    const pos=onFloor(p,r);
    me.x=pos.x;me.y=pos.y;
    trip.walking=Math.hypot(a-r.u,b-r.v)>.0001;
    const w=cityWindow(r,time);
    trip.label=w.open&&r.u<3.36&&Math.abs(r.v)<1.32?"지하철 타기":null;
    trip.title=lineNames[r.line]+" "+stopName(r.to)+" 방면 · "+(w.open?(trip.label?"탑승 ":"가운데 문 "):"대기 ")+w.seconds+"초";
  }

  function boardCabin(data,unit){
    const r={...data,unit,cabin:true,...entrance(data),walking:false,face:data.kind==="cable"?(data.line?90:270):data.kind==="rail"?90:270};
    const p=vehicle(r,gameTime());if(!p?.open)return;
    enter(r,norm(p.heading+r.face));
    toast("객실 안에서 이동하고 빈자리에 앉을 수 있어요. 내릴 땐 문 앞으로 가세요.");
  }
  function leave(r,p,terminal=false){
    if(!terminal&&(!p.open||!nearDoor(r)))return;
    if(r.kind==="cable"){
      outside(cableExit(p),p.at==="summit"?"앞산 산정승강장":"앞산 케이블카");
      if(p.at==="summit")toast("오른쪽 숲길을 따라 앞산전망대까지 걸어가세요.");
    }else if(r.kind==="rail"){
      concourse(p.current,p.current==="namsan"&&p.sign<0?1:0,p.sign,{u:platformX(p.sign),v:r.car*13.46*p.sign},true);
    }else if(r.kind==="bus")outside(stopFor(p.current,p.sign),stopName(p.current));
    else metroPlatform({from:p.current,to:terminal||p.current===r.to?r.from:r.to,line:r.line},true);
    if(terminal)toast("종점에서 운행을 마쳤어요.");
  }
  function peers(r,fn){
    for(const [id,person] of people){
      const other=person.avatar?.daeguRide;
      if(other?.unit===r.unit&&other.chair!=null&&fn(other,id))return true;
    }
    return false;
  }
  function freeSeat(r){
    const seats=seatsFor(r.kind);
    let best=1.28,index=-1;
    for(let i=0;i<seats.length;i++){
      const d=dist(r,seats[i]);
      if(d<best&&!peers(r,o=>o.chair===i)){best=d;index=i;}
    }
    return index;
  }
  function stand(r){
    delete r.chair;delete r.seatedAt;delete r.seatHeight;
  }
  function seat(){
    const r=me.daeguRide;if(!allowed||!r?.cabin)return;
    if(r.chair!=null){
      stand(r);look(norm(r.yaw+r.face),4);
    }else{
      const i=freeSeat(r);if(i<0)return;
      r.chair=i;r.seatedAt=gameTime();r.walking=false;
      const place=seatsFor(r.kind)[i];
      r.face=place.face;
      // Frame the seated character from the aisle, not behind a wall.
      const across=r.kind==="cable"?180+place.u*26:r.kind==="bus"?(place.u>0?159:201):
        180-Math.sign(place.u*place.v)*32;
      look(norm(r.yaw+r.face+(eyes()?0:across)),eyes()?3:10);
    }
    resetInput();tick(gameTime(),0,new Set(),[0,0]);wakeSync();
  }
  function cabinTick(r,time,dx,dz){
    const p=vehicle(r,time);
    if(!p){cancel();return;}
    if(p.ended){leave(r,p,true);return;}
    // Two clients can claim the same seat between snapshots. Resolve a tie
    // the same way on both peers and keep the original standing position.
    if(r.chair!=null&&peers(r,(o,id)=>o.chair===r.chair&&
      (o.seatedAt<r.seatedAt||o.seatedAt===r.seatedAt&&id<selfId()))){
      stand(r);toast("친구가 먼저 앉았어요. 다른 자리를 골라 주세요.");wakeSync();
    }
    if(r.yaw!=null)turnView?.((p.heading-r.yaw+540)%360-180);
    const a=r.u,b=r.v;
    if(r.chair==null){
      const {du,dv}=stepVector(dx,dz,p.heading);
      walkAisle(r,du,dv);
      if(du||dv)r.face=norm(Math.atan2(du,dv)*180/Math.PI);
    }
    trip.walking=r.walking=Math.hypot(a-r.u,b-r.v)>.0001;
    const pos=onFloor(p,r);
    Object.assign(r,{h:pos.h,yaw:pos.yaw,offsetU:pos.offsetU,offsetV:pos.offsetV,seatHeight:pos.seatHeight});
    Object.assign(me,{x:pos.x,y:pos.y,heading:pos.heading});
    trip.label=p.open&&nearDoor(r)?"내리기":null;
    trip.seat=r.chair!=null?"일어나기":freeSeat(r)>=0?"앉기":null;
    const target=p.standing?p.current:p.next;
    const name=r.kind==="cable"?((p.at?p.at==="summit":p.uphill)?"산정승강장":"큰골승강장"):
      r.kind==="rail"?hubs[target]?.name:stopName(target);
    trip.title=(p.standing?"":"다음 ")+name+" · "+(p.open?(trip.label?"하차 ":"출입문으로 "):"")+
      (p.done&&!p.next&&r.kind==="rail"?"종점":p.seconds+"초");
  }
  function ride(){
    if(!allowed)return;
    const now=gameTime(),r=me.daeguRide;
    if(r?.cabin){leave(r,vehicle(r,now));return;}
    if(trip){
      if(r.kind==="hall"){
        const a=trip.lift;if(a)liftTo(r.from,a.entry,a.stage,a.sign,a.back);return;
      }
      if(r.kind==="platform"){
        const w=platformClock(r.from,r.sign,now);
        if(!trip.label||!w.open)return;
        boardCabin({kind:"rail",from:r.from,to:endStation(r.sign),car:trip.car,start:w.start},
          ["rail",r.sign,w.epoch,trip.car].join(":"));return;
      }
      if(r.kind==="metroPlatform"){
        const w=cityWindow(r,now);if(!trip.label||!w.open)return;
        const sign=cityLines[r.line].indexOf(r.to)>cityLines[r.line].indexOf(r.from)?1:-1;
        boardCabin({kind:"metro",line:r.line,from:r.from,to:r.to,start:w.start},
          [r.line,sign,w.epoch].join(":"));return;
      }
      if(r.kind==="boat"||r.kind==="tower")arrive(trip.from);
      return;
    }
    const e=street(),c=waiting();
    if(e)liftTo(e.id,e.entry,e.id==="namsan"?"upper":"street",e.entry===1?-1:1);
    else if(c?.open)boardCabin({kind:"cable",line:c.line,start:now},"cable:"+c.line);
    else if(hub()==="suseong")begin("boat","suseong");
    else if(near(hubs.tower,17))begin("tower","tower");
  }
  function retreat(){
    if(!allowed)return;
    const r=me.daeguRide;
    if(r?.kind==="platform"&&trip.down)liftTo(r.from,r.entry,"upper",r.sign,true);
    if(r?.kind==="metroPlatform")chooseExit(r);
  }
  function busAtStop(){
    const q=actualStop("bus");if(!q)return null;
    const opt=serviceFor(q,q.sign,"scenic");
    return opt&&{q,opt,w:cityWindow(opt,gameTime())};
  }
  function takeBus(){
    if(!allowed||trip)return;
    const route=busAtStop();if(!route?.w.open)return;
    const {opt,w,q}=route;
    boardCabin({...opt,start:w.start},["bus",q.sign,w.epoch].join(":"));
  }

  function action(id,run){
    const btn=document.createElement("button");btn.id="daegu-"+id;btn.type="button";btn.className="primary activity-button";
    btn.hidden=true;btn.onclick=run;document.getElementById("context-actions").append(btn);return btn;
  }
  const transfer=action("metro",ticket),board=action("ride",ride);
  const express=action("rail-skip",retreat),sit=action("seat",seat);
  const subway=action("subway",chooseSubway),bus=action("citybus",takeBus);
  function set(btn,label){
    btn.hidden=!label;
    if(label&&btn.dataset.label!==label){btn.textContent=label;btn.dataset.label=label;}
  }
  let hint=null;
  function update(free){
    allowed=free;
    const ground=free&&!trip,c=ground&&waiting(),route=ground&&busAtStop();
    hint=c?"케이블카 · "+(c.open?"탑승 ":c.at?"승강장 ":"대기 ")+c.seconds+"초":
      route?"유람 01 · "+stopName(route.opt.to)+" 방면 "+route.w.seconds+"초":null;
    set(subway,ground&&actualStop("metro")?"지하 승강장":null);
    set(bus,route?.w?.open?"버스 타기":null);
    set(transfer,ground&&(hub()||street())?"순간이동":null);
    const label=trip?trip.kind==="boat"?"오리배 반납":trip.kind==="tower"?"내려가기":trip.label:
      street()?"승강기 타기":c?.open?"케이블카 타기":hub()==="suseong"?"오리배 타기":near(hubs.tower,17)?"전망대 오르기":null;
    transfer.dataset.waiting=c||route?"1":"0";
    express.dataset.waiting=trip?"1":"0";
    set(express,free&&trip?.kind==="metroPlatform"?(trip.returnGate?"지상으로":me.daeguRide.from==="banwoldang"?"출구·환승":"출구 선택"):free&&trip?.kind==="platform"&&trip.down?
      (me.daeguRide.from==="namsan"?"지상으로":"대합실로"):null);
    set(sit,free&&trip?.seat);
    set(board,free&&label);
  }
  function tick(time,dt,keys,thumb){
    if(!trip||!me.daeguRide||!session()){if(trip)cancel();return false;}
    const r=me.daeguRide,{kind}=r;
    if(r.cabin||kind==="hall"||kind==="platform"||kind==="metroPlatform"){
      const key=(k,a)=>Number(keys.has(k)||keys.has(a));
      const side=thumb[0]+key("d","ArrowRight")-key("a","ArrowLeft");
      const ahead=-thumb[1]+key("w","ArrowUp")-key("s","ArrowDown");
      const pan=(viewYaw?.()??me.heading)*Math.PI/180;
      const speed=(r.cabin?2.42:kind==="hall"?4.12:3.4)*Math.min(.12,dt)/Math.max(1,Math.hypot(side,ahead));
      const dx=speed*(Math.cos(pan)*side+Math.sin(pan)*ahead),dz=speed*(Math.sin(pan)*side-Math.cos(pan)*ahead);
      if(r.cabin)cabinTick(r,time,dx,dz);
      else{
        if(kind==="metroPlatform")subwayTick(r,time,dx,dz);
        else stationTick(r,time,dx,dz);
        if(trip.walking)me.heading=norm(Math.atan2(dx,-dz)*180/Math.PI);
      }
      return true;
    }
    const pose=sampleDaeguRide(r,time);
    if(kind==="lift"){
      if(pose.done){finishLift(r);return true;}
      r.h=pose.h;
      Object.assign(me,{x:pose.x,y:pose.y,heading:pose.heading});
      trip.title=hubs[r.from].name+" · 승강기 "+pose.seconds+"초";
      return true;
    }
    me.daeguRide.h=pose.h;
    if(kind!=="boat"){
      Object.assign(me,{x:pose.x,y:pose.y,heading:pose.heading});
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
  return {update,tick,cancel,atTrain,sample:sampleDaeguRide,walking:()=>!!trip?.walking,title:()=>trip?(trip.title||names[trip.kind]):hint};
}
