import {carRentals,carSpec,validCarModel} from "./daegu-car.js";
import {localDaegu} from "./region-coordinates.js";

// The local car and observers share compact palette indexes. The ledger,
// not the network pose, is authoritative for purchases and modifications.
export const paints=[
  ["바다",0x2584dc],["진주",0xeaece4],["밤하늘",0x202939],["체리",0xea423a],
  ["귤",0xf98330],["민트",0x42c0a2],["연보라",0xa29bd4],["유채",0xffce48],
  ["빙하",0xa9cde0],["세이지",0x81996c],["카본",0x333d43],["포레스트",0x16473e],["버건디",0x752335],["샌드",0xc3a984]
];
export const rims=["기본","블랙 스포크","샴페인 메쉬","트랙 · 단조 7살","레인 · 터빈 15살"];
export const listPrice={sedan:28000,suv:48000,sport:128000,box:108000,coupe:148000,mini:35000,gt:168000,cross:78000,evy:103000,peak:157000,wagon:65000,retro:92000,bmw:76000,g80:98000,trek:81000,shuttle:69000,rally:88000,apex:185000};
export const tunePrice=(old,style)=>(old.paint!==style.paint?1800:0)+(old.rim!==style.rim?2500:0);
export const validStyle=s=>Boolean(s&&validCarModel(s.model)&&Number.isInteger(s.paint)&&s.paint>=0&&s.paint<paints.length&&
  Number.isInteger(s.rim)&&s.rim>=0&&s.rim<rims.length);
export function nearbyGarage(position,radius=6){
  const p=localDaegu(position);
  return carRentals.find(g=>Math.hypot(g.x-p.x,g.z-p.z)<radius);
}
export function garageOrder(state,cmd,{city,position,debit}){
  if(city!=="daegu"||!nearbyGarage(position)||position.daeguRide)
    throw Error("대구 렌터카 지점에 내려서 차고를 이용하세요.");
  const {model,paint,rim}=cmd;
  if(!validStyle(cmd))throw Error("차량 옵션을 다시 확인해 주세요.");
  const garage=state.garage??={},owned=garage[model],name=carSpec(model).name;
  if(cmd.type==="garageBuy"){
    if(owned)throw Error("이미 차고에 있는 차예요.");
    debit(listPrice[model],name+" 구입");
  }else if(cmd.type==="garageTune"&&owned){
    const price=tunePrice(owned,cmd);
    if(!price)throw Error("바뀐 옵션이 없어요.");
    debit(price,name+" 맞춤 작업");
  }else throw Error("보유 차량을 확인해 주세요.");
  garage[model]={model,paint,rim};
  return owned?name+" 도색과 휠을 저장했어요.":name+" 구입 완료 · 원하는 지점에서 꺼내세요.";
}
