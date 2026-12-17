import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {cityPose,nearbyStop,stopFor,stopName,nextTrip,destinations,lineNames} from "./daegu-transit.js";
import {metroEntrances,places,railStops as stations,cableBase,cableTop,mast,spot} from "./daegu-sites.js";
import {grade,lakeSurface} from "./daegu-grade.js";
import {openWater} from "./daegu-water.js";
import {rails} from "./daegu-geography.js";
export const stops=["station","daegu","jungang","banwoldang","seomun",...stations,"dureau","apsan","suseong"];
export const hubs=places;
const main=rails.reduce((a,b)=>a.points.length>b.points.length?a:b).points;
const line=[],distances=[];
export const railLine=line;
for(const p of main){
  const prev=line.at(-1);
  const len=prev?Math.hypot(p.x-prev.x,p.z-prev.z):0;
  if(prev&&len<.01)continue;
  line.push({...p,h:grade(p.x,p.z)+14.5});distances.push((distances.at(-1)??0)+len);
}
export const railLength=distances.at(-1);
// The ground survey includes buildings. Limit the gradient of the elevated
// guideway without reducing the minimum clearance over the road.
for(const sign of [1,-1]){
  for(let i=sign>0?1:line.length-2;i>=0&&i<line.length;i+=sign){
    line[i].h=Math.max(line[i].h,line[i-sign].h-Math.abs(distances[i]-distances[i-sign])*.043);
  }
}
export const marks=stations.map(id=>{
  const q=hubs[id];let closest=Infinity,d=0;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz)));
    const dist=Math.hypot(q.x-a.x-dx*t,q.z-a.z-dz*t);
    if(dist<closest){closest=dist;d=distances[i-1]+(distances[i]-distances[i-1])*t;}
  }
  return d;
});
export function railPoint(d){
  let lo=0,hi=line.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(distances[mid]>d)hi=mid;else lo=mid;}
  const a=line[lo],b=line[hi],t=(d-distances[lo])/(distances[hi]-distances[lo]);
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,h:a.h+(b.h-a.h)*t,heading:Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI};
}
// Three-car trains share the same clock across local, remote and scenery
// views. Look across a wheelbase for the tangent at a polyline junction.
export function railTrack(d,sign=1){
  const p=railPoint(d),a=railPoint(d-7),b=railPoint(d+7);
  const yaw=Math.atan2(b.x-a.x,b.z-a.z);
  if(sign<0){p.x-=4.38*Math.cos(yaw);p.z+=4.38*Math.sin(yaw);}
  p.heading=(540-yaw*180/Math.PI+(sign<0?180:0))%360;
  p.pitch=Math.atan2((b.h-a.h)*sign,14);
  return p;
}
const dwell=4400,accel=4700;
const runMs=marks.slice(1).map((d,i)=>Math.round((d-marks[i])*33)+accel);
export const railDuration=runMs.reduce((n,t)=>n+dwell+t,0);
// Symmetric constant acceleration and braking, with a constant-speed middle.
// Resolve from the server start time so skipped frames never skip a station.
export function railMotion(from,to,elapsed){
  let i=stations.indexOf(from);
  const end=stations.indexOf(to),sign=Math.sign(end-i);
  if(i<0||end<0||!sign)return null;
  let time=Math.max(0,elapsed);
  while(i!==end){
    const j=i+sign,ms=runMs[Math.min(i,j)];
    if(time<dwell)return {d:marks[i],sign,standing:true,current:stations[i],next:stations[j],
      doors:Math.min(1,(time+400)/700,(dwell-time)/720),seconds:Math.ceil((dwell-time)/1000)};
    time-=dwell;
    if(time<ms){
      const left=ms-time;
      const u=(time<accel?time*time/(2*accel):left<accel?ms-accel-left*left/(2*accel):time-accel/2)/(ms-accel);
      return {d:marks[i]+u*(marks[j]-marks[i]),sign,current:stations[i],next:stations[j],
        seconds:Math.ceil(left/1000),doors:0};
    }
    time-=ms;i=j;
  }
  return {d:marks[i],sign,current:to,standing:true,done:true,doors:1,seconds:0};
}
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
  if(!Number.isFinite(start))return null;
  if(kind==="rail"){
    const phase=railMotion(from,to,time-start);if(!phase)return null;
    const p=railTrack(phase.d+phase.sign*13.46,phase.sign);
    return {...daeguPoint(p),...phase,h:p.h,heading:p.heading,done:!!phase.done};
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
export function createDaeguTravel({me,movePlayerTo,gameTime,resetInput,focusGame,toast,session,wakeSync,look,turnView}){
  let trip=null,pending=null,speed=0,allowed=false;
  const near=(p,r)=>Math.hypot(me.x-50000-p.x,me.y-40000-p.z)<r;
  const hub=()=>stops.find(id=>near(hubs[id],id==="station"?21:10)||
    (metroEntrances[id]&&near(metroEntrances[id],8.6)));
  const atTrain=()=>!trip&&me.seat==null&&near(hubs.station,24);
  function cancel(){trip=null;pending=null;speed=0;delete me.daeguRide;}
  function arrive(id){
    cancel();movePlayerTo(goal(hubs[id]),hubs[id].name);focusGame();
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
  function railTick(time,p){
    if(!p){cancel();return true;}
    const {to,from,requested}=trip;
    if(p.done||requested&&(p.current===requested||
      (stations.indexOf(p.current)-stations.indexOf(requested))*p.sign>0)){
      arrive(requested||to);wakeSync();return true;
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
    trip.label=p.standing?"내리기":requested?"하차 취소":p.next===to?"하차 예정":"다음 역 하차";
    return true;
  }
  function leaveRail(){
    const p=sampleDaeguRide(me.daeguRide,gameTime());
    if(!p||p.standing){arrive(p?.current??trip.from);wakeSync();return;}
    if(p.next===trip.to){toast(hubs[trip.to].name+"에서 내릴 예정이에요.");return;}
    trip.requested=trip.requested?null:p.next;
    toast(trip.requested?hubs[p.next].name+"에서 내립니다.":"하차 요청을 취소했어요.");
  }
  function begin(kind,from,to){
    resetInput();focusGame();
    trip={kind,from,to};
    me.daeguRide={kind,start:gameTime(),...(kind==="rail"?{from,to}:{})};
    me.groundSit=false;me.vx=me.vy=0;me.running=me.blocked=false;me.gesture=null;
    if(kind==="boat"){
      Object.assign(me,daeguPoint(launch),{heading:180});look(180);
      toast("앞뒤로 페달을 밟고 좌우로 방향을 틀어요. 반납하면 선착장으로 돌아와요.");
    }else if(kind==="tower")look(102,4);else if(kind==="cable")look(norm(cableYaw+26));
    tick(me.daeguRide.start,0,new Set(),[0,0]);wakeSync();
  }
  function ticket(){
    const id=hub();if(!id||trip||!allowed)return;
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
      arrive(trip.from);return;
    }
    const id=hub();
    if(stations.includes(id)){
      const n=stations.indexOf(id);
      const options=stations.map((k,i)=>[k,i]).filter(([k])=>k!==id);
      options.sort((a,b)=>Math.abs(a[1]-n)-Math.abs(b[1]-n));
      show("③ "+hubs[id].name+" · 내릴 역",options.map(([k,i])=>[
        hubs[k].name,()=>{
          if(!trip&&!pending&&allowed&&hub()===id)begin("rail",id,k);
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
    if(allowed&&trip?.kind==="rail"){arrive(trip.to);wakeSync();}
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
    set(transfer,free&&!trip&&!pending&&id?"순간이동":null);
    const label=trip?(trip.kind==="rail"?trip.label:trip.kind==="boat"?"오리배 반납":trip.summit?"케이블카로 하산":"내려가기"):
      stations.includes(id)?"모노레일 타기":id==="suseong"?"오리배 타기":id==="apsan"?"케이블카 타기":near(hubs.tower,17)?"전망대 오르기":null;
    set(express,free&&trip?.kind==="rail"?"도착지로":null);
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
    const pose=sampleDaeguRide(me.daeguRide,time);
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
  return {update,tick,cancel,atTrain,sample:sampleDaeguRide,title:()=>trip&&(trip.title||names[trip.kind])};
}
