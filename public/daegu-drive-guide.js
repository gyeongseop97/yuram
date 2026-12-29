import {mountainZone} from "./palgong.js";
import {drivingRoute,drivingCue} from "./daegu-navigation.js";
import {aboveCity} from "./daegu-apsan.js";
import {localDaegu} from "./region-coordinates.js";

const labels={left:"좌회전",right:"우회전",uturn:"유턴",straight:"직진",arrive:"도착"};
const icons={left:"M19 20V12Q19 7 14 7H4M9 2 4 7l5 5",right:"M5 20V12Q5 7 10 7H20M15 2l5 5-5 5",
  uturn:"M19 21V9a7 7 0 0 0-14 0v8M1 13l4 4 4-4",straight:"M12 21V3M5 10l7-7 7 7",
  arrive:"M5 22V3M5 4Q10 1 14 4T22 4v10Q18 17 14 14T5 14"};
const metres=m=>m>=1000?(m/1000).toFixed(1)+"km":Math.ceil(m)+"m";
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function planDrive(guide,car,time){
  const path=drivingRoute(car,guide.site),end=path.at(-1);
  const target=localDaegu(guide.site);
  const walk=end?gap(end,guide.site):0;
  const transfer=mountainZone(target.x,target.z)&&!mountainZone(car.x-50000,car.y-40000)?"운전 수첩에서 팔공산 이동":aboveCity(target.x,target.z)?"케이블카 환승":walk>18?"도보 약 "+metres(walk):"";
  return {path,end,transfer,created:time,origin:{x:car.x,y:car.y},cue:null,updateAt:0};
}
export function followDrive(guide,car,time){
  let nav=guide.drive;
  if(nav.updateAt>time)return false;
  let cue=drivingCue(nav.path,car);
  if((!cue||cue.offRoute>16)&&time-nav.created>1400&&gap(car,nav.origin)>12){
    nav=guide.drive=planDrive(guide,car,time);
    cue=drivingCue(nav.path,car);
  }
  nav.updateAt=time+180;
  if(!cue){guide.steps=[];guide.destination=guide.site;return true;}
  if(cue.index!==nav.cue?.index)guide.steps=nav.path.slice(cue.index+1);
  guide.start=cue.snap;guide.destination=nav.end;
  nav.cue=cue;
  const approach=cue.offRoute>16,far=cue.distance>300&&cue.turn!=="uturn";
  nav.turn=approach||far?"straight":cue.turn;
  nav.instruction=approach?"도로까지 "+metres(cue.offRoute):cue.turn==="arrive"?
    (nav.transfer?"차량 도착 · "+nav.transfer:"목적지 도착"):far||cue.turn==="straight"?metres(cue.distance)+" 직진":
    (cue.distance>6?metres(cue.distance)+" 앞 ":"")+labels[cue.turn];
  const suffix=nav.transfer?" · "+nav.transfer:"";
  nav.summary="차량 "+metres(cue.remaining)+suffix;
  return true;
}
export let drivingGuide;
export function clearDrivingGuide(){drivingGuide=null;}
export function showDriveCard(card,guide){
  const d=guide.drive;drivingGuide=guide;
  card.hidden=!d?.cue;
  if(card.hidden)return;
  const set=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
  const path=card.querySelector("path");
  if(path.getAttribute("d")!==icons[d.turn])path.setAttribute("d",icons[d.turn]);
  set(card.querySelector("strong"),d.instruction);
  set(card.querySelector("small"),(d.turn==="arrive"?"":metres(d.cue.remaining)+" · ")+guide.site.name);
}
