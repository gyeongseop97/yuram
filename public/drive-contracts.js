import {carRentals,carSpec} from "./daegu-car.js";
import {daeguPoint,inDaeguSpace} from "./region-coordinates.js";
import {westParking} from "./daegu-west-service.js";
import {validStyle} from "./drive-garage.js";

const lot=name=>carRentals.find(s=>s.place===name);
const stop=(name,p,action,radius=18,passengers=0)=>({name,...daeguPoint(p),action,radius,passengers,exact:true});
const gate=lot("seomun");
export const clientCar={model:"sedan",id:lot("park").id,x:393.7,z:153.6,heading:176};
export const assignedCars={chauffeur:clientCar,nightRide:clientCar,bus:{...gate,model:"suv"}};
// The eastbound kerbs correspond to 유람 01 in daegu-transit.js. Use
// the metre coordinates directly so the economy worker doesn't load
// the elevation mesh or routing graph to process a check-in.
const shuttle=(name,x,z,passengers)=>stop(name,{x,z},passengers?"승하차":"종점 하차",16,passengers);
export const duties=[
  {id:"taxi",title:"택시",passenger:"유진",pay:7600,description:"동대구역에서 손님을 태우고 동성로까지 모셔다주세요.",
    stops:[stop("동대구역",lot("station"),"손님 태우기",18,1),stop("2·28공원",lot("park"),"요금 받기")]},
  {id:"chauffeur",title:"대리운전",passenger:"민석",pay:11500,description:"펄스 클럽 옆 공평로에서 손님의 세단으로 갈아타세요.",
    stops:[stop("클럽골목 · 공평로",clientCar,"손님 태우기",15,1),stop("수성못",lot("suseong"),"키 돌려주기")]},
  {id:"delivery",title:"피크닉 배달",passenger:"하린",pay:21800,description:"서문시장에서 꿀떡과 납작만두를 받아 강변으로 배달하세요.",
    stops:[stop("서문시장",gate,"음식 싣기"),stop(westParking.name,westParking,"음식 전달",24)]},
  {id:"tow",title:"긴급 견인",pay:13400,description:"반월당에서 고장차를 연결하고 두류 정비소까지 견인하세요.",
    stops:[stop("반월당",lot("banwoldang"),"견인 연결"),stop("두류공원 정비소",lot("dureau"),"견인 해제")]},
  {id:"riverTaxi",type:"taxi",title:"강변 장거리 택시",passenger:"민지",pay:28500,description:"반월당에서 손님을 태우고 두류공원에 들렀다가 강정보로 이동하세요.",
    stops:[stop("반월당",lot("banwoldang"),"손님 태우기",18,1),stop("두류공원",lot("dureau"),"경유 확인",18,1),stop(westParking.name,westParking,"요금 받기",24)]},
  {id:"coffeeRun",type:"delivery",title:"카페 정기 배송",pay:18600,description:"동대구역에서 원두를 싣고 동성로와 서문시장에 차례대로 배송하세요.",
    stops:[stop("동대구역",lot("station"),"원두 싣기"),stop("2·28공원",lot("park"),"첫 배송"),stop("서문시장",gate,"남은 원두 전달")]},
  {id:"nightRide",type:"chauffeur",title:"심야 대리운전",passenger:"소연",pay:15600,description:"클럽골목에서 손님의 차를 받아 두류공원까지 운전하세요.",
    stops:[stop("클럽골목 · 공평로",clientCar,"손님 태우기",15,1),stop("두류공원",lot("dureau"),"키 돌려주기")]},
  {id:"bus",title:"시내 순환 셔틀",pay:16200,description:"서문시장에서 셔틀을 꺼내 6개 정류장마다 정차하세요.",
    stops:[shuttle("서문시장",-1475.68,-59.68,2),shuttle("서문시장역",-1187.9,-180.5,3),
      shuttle("중앙로역",-119.2,-223.03,2),shuttle("2·28공원",229.62,-169.95,3),
      shuttle("삼덕동",688.52,410.97,1),shuttle("김광석길",1101.67,774.42,0)]}
];
export const contract=id=>duties.find(d=>d.id===id);
export function jobClock(state,now){
  const job=state?.driverJob;
  return job?.until>now&&contract(job.id)?.stops[job.step]?job:null;
}
export function dutyCommand(state,cmd,{city,now,position,credit}){
  const active=jobClock(state,now),offer=contract(cmd.id);
  if(cmd.type==="driveDrop"&&active?.accepted===cmd.accepted&&active&&offer?.id===active.id){
    delete state.driverJob;
    return "운행을 취소했어요.";
  }
  if(city!=="daegu"||!offer)throw Error("대구에서 이용할 수 있어요.");
  if(cmd.type==="driveTake"){
    if(active||state.job?.until>now)throw Error("먼저 맡은 일을 마치거나 취소해 주세요.");
    state.driverJob={id:offer.id,accepted:now,step:0,ready:now,until:now+45*60000};
    return offer.title+" · "+offer.stops[0].name+"에서 출발하세요.";
  }
  if(cmd.type!=="driveStep"||!active||cmd.id!==active.id||cmd.accepted!==active.accepted||cmd.step!==active.step)
    throw Error("운행 기록이 바뀌었거나 종료됐어요.");
  const point=offer.stops[active.step],next=offer.stops[active.step+1],ride=position.daeguRide;
  if(ride?.kind!=="car"||ride.driver||now-ride.rollAt<2400||Math.hypot(position.vx??0,position.vy??0)>.48)
    throw Error("운전석에서 차를 완전히 세워 주세요.");
  const assigned=assignedCars[offer.id];
  if(assigned&&(ride.model!==assigned.model||position.assignedDrive!==active.accepted))
    throw Error("지정된 차량을 꺼내서 탑승하세요.");
  if(active.step&&active.model!==ride.model)throw Error("출발할 때와 같은 차종으로 돌아가 주세요.");
  if(Math.hypot(point.x-position.x,point.y-position.y)>point.radius+1)
    throw Error(point.name+"에 더 가까이 가서 잠시 정차하세요.");
  if(now<active.ready)throw Error("도착 기록을 확인 중이에요. 잠시 후 다시 시도하세요.");
  if(next){
    active.model=ride.model;
    const distance=Math.hypot(next.x-point.x,next.y-point.y)-point.radius-next.radius;
    active.ready=now+Math.max(1500,Math.floor(distance*3600/carSpec(ride.model).kph));
    active.step++;
    return point.action+" 완료 · 다음은 "+next.name+"입니다.";
  }
  delete state.driverJob;
  credit(offer.pay,offer.title+" 운행");
  return offer.title+" 완료 · "+offer.pay.toLocaleString("ko-KR")+"원 받았어요.";
}
const stamp=n=>Number.isSafeInteger(n)&&n>=0&&n<=9999999999999;
export function validDriveFields(a){
  if(a.autoStyle!=null&&!validStyle(a.autoStyle))return false;
  if(a.assignedDrive!=null&&!stamp(a.assignedDrive))return false;
  const d=a.driveDuty;
  if(d!=null&&(!Number.isInteger(d.step)||!contract(d.id)?.stops[d.step]))return false;
  const c=a.convoy;
  if(c==null)return true;
  if(typeof c.leader!=="string"||!/^[a-f0-9]{32}$/.test(c.leader)||!stamp(c.start))return false;
  if(c.race&&(!stamp(c.race.at)||!inDaeguSpace(c.race)||!Number.isFinite(c.race.x)||!Number.isFinite(c.race.y)||!c.to))return false;
  if(c.result&&(!stamp(c.result.at)||!stamp(c.result.ms)))return false;
  const p=c.to;
  return p==null||stamp(p.sent)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&inDaeguSpace(p)&&
    typeof p.name==="string"&&p.name.length>0&&p.name.length<=48;
}
export function convoyRoute(point,now){
  return {name:String(point.name||"목적지").slice(0,48),x:point.x,y:point.y,sent:Math.floor(now)};
}
export const sameConvoy=(a,b)=>Boolean(a&&b&&a.leader===b.leader&&a.start===b.start);
