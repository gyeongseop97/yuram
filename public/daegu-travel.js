import {daeguPoint,localDaegu} from "./region-coordinates.js";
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
  if(kind==="boat")return {h:boatHeight(time)};
  if(!Number.isFinite(start))return null;
  const a=marks[stations.indexOf(from)],b=marks[stations.indexOf(to)];
  if(kind==="rail"&&(a==null||b==null||a===b))return null;
  const ms=kind==="rail"?4500+Math.abs(b-a)*47:kind==="cable"?49000:9600;
  const t=Math.max(0,Math.min(1,(time-start)/ms)),u=t*t*(3-2*t);
  const pose=(p,h,heading)=>({...daeguPoint(p),h,heading,done:t===1});
  if(kind==="rail"){
    const p=railPoint(a+(b-a)*u);
    return pose(p,p.h,norm(p.heading+(a>b?180:0)));
  }
  if(kind==="cable"){
    const p=cablePoint(back?1-u:u);
    return pose(p,p.h,norm(cableYaw+(back?180:0)));
  }
  return kind==="tower"?pose(lift,liftFloor+108*u,115):null;
}
export function createDaeguTravel({me,movePlayerTo,gameTime,resetInput,focusGame,toast,session,wakeSync,look}){
  let trip=null,speed=0,allowed=false;
  const near=(p,r)=>Math.hypot(me.x-50000-p.x,me.y-40000-p.z)<r;
  const hub=()=>stops.find(id=>near(hubs[id],id==="station"?21:10)||
    (metroEntrances[id]&&near(metroEntrances[id],8.6)));
  const atTrain=()=>!trip&&me.seat==null&&near(hubs.station,24);
  function cancel(){trip=null;speed=0;delete me.daeguRide;}
  function arrive(id){
    cancel();movePlayerTo(goal(hubs[id]),hubs[id].name);focusGame();
  }
  function show(kind,choices){
    resetInput();
    const dialog=document.createElement("dialog");dialog.className="dv-dialog";
    const title=document.createElement("h2");title.textContent=kind;dialog.append(title);
    for(const [text,run] of [...choices,["닫기",()=>{}]]){
      const b=document.createElement("button");b.type="button";b.className="dv-action";b.textContent=text;b.style.display="block";b.style.width="100%";b.style.marginTop="6px";
      b.onclick=()=>{dialog.close();if(session())run();};dialog.append(b);
    }
    dialog.addEventListener("close",()=>{dialog.remove();focusGame();},{once:true});document.body.append(dialog);dialog.showModal();
  }
  function begin(kind,from,to){
    resetInput();focusGame();
    trip={kind,from,to};
    me.daeguRide={kind,start:gameTime(),...(kind==="rail"?{from,to}:{})};
    me.groundSit=false;me.vx=me.vy=0;me.running=me.blocked=false;me.gesture=null;
    if(kind==="boat"){
      Object.assign(me,daeguPoint(launch),{heading:180});look(180);
      toast("앞뒤로 페달을 밟고 좌우로 방향을 틀어요. 반납하면 선착장으로 돌아와요.");
    }else if(kind==="tower")look(102,4);else look(kind==="rail"?stations.indexOf(to)>stations.indexOf(from)?130:310:norm(cableYaw+26));
    tick(me.daeguRide.start,0,new Set(),[0,0]);wakeSync();
  }
  function ticket(){
    const id=hub();if(!id||trip||!allowed)return;
    show("도시철도 · 연계버스",stops.filter(k=>k!==id).map(k=>[hubs[k].name,()=>arrive(k)]));
  }
  function ride(){
    if(!allowed)return;
    if(trip){
      if(trip.kind==="cable"&&trip.summit){
        trip.summit=false;me.daeguRide.back=true;me.daeguRide.start=gameTime();
        look(norm(cableYaw+206));wakeSync();return;
      }
      arrive(trip.kind==="rail"?trip.to:trip.from);return;
    }
    const id=hub();
    if(stations.includes(id)){
      show("3호선 모노레일",stations.filter(k=>k!==id).map(k=>[hubs[k].name+" 방면",()=>begin("rail",id,k)]));
    }else if(id==="suseong")begin("boat",id);
    else if(id==="apsan")begin("cable",id);
    else if(near(hubs.tower,17))begin("tower","tower");
  }
  function action(id,run){
    const btn=document.createElement("button");btn.id="daegu-"+id;btn.type="button";btn.className="primary activity-button";
    btn.hidden=true;btn.onclick=run;document.getElementById("context-actions").append(btn);return btn;
  }
  const transfer=action("metro",ticket),board=action("ride",ride);
  function set(btn,label){
    btn.hidden=!label;
    if(label&&btn.dataset.label!==label){btn.textContent=label;btn.dataset.label=label;}
  }
  function update(free){
    allowed=free;
    const id=hub();
    set(transfer,free&&!trip&&id?"도시철도 · 버스":null);
    const label=trip?(trip.kind==="rail"?"도착지로":trip.kind==="boat"?"오리배 반납":trip.summit?"케이블카로 하산":"내려가기"):
      stations.includes(id)?"모노레일 타기":id==="suseong"?"오리배 타기":id==="apsan"?"케이블카 타기":near(hubs.tower,17)?"전망대 오르기":null;
    set(board,free?label:null);
  }
  function tick(time,dt,keys,thumb){
    if(!trip||!me.daeguRide||!session()){if(trip)cancel();return false;}
    const {kind,from,to}=trip;
    const pose=sampleDaeguRide(me.daeguRide,time);
    me.daeguRide.h=pose.h;
    if(kind!=="boat"){
      Object.assign(me,{x:pose.x,y:pose.y,heading:pose.heading});
      if(pose.done&&kind==="rail")arrive(to);
      else if(pose.done&&kind==="cable"){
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
  return {update,tick,cancel,atTrain,sample:sampleDaeguRide,title:()=>trip&&names[trip.kind]};
}
