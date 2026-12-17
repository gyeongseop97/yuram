import {studio} from "./daegu-fronts.js";
import {daeguPoint} from "./region-coordinates.js";
import {defaultLayout,layoutIssue,pieces} from "./home-layout.js";

// Shared market clock. No simulated prices or sale totals are accepted from the client.
export const quotePeriod=15*60_000;
export const properties={
  seoul:{city:"서울",name:"정동 전망 하우스",address:"세종대로 · 아침결호텔 정문",price:155000,style:"indigo"},
  pohang:{city:"포항",name:"영일대 바닷집",address:"영일대 해안로 · 영일 눈꽃다방 남쪽",price:135000,style:"sea"},
  daegu:{city:"대구",name:"동성로 스튜디오",address:"동성로 남길 · 나무집 가구 맞은편",price:135000,style:"indigo"},
  gyeongju:{city:"경주",name:"황리단길 별채",address:"황리단길 포석로 · 소담뜰 쌈밥 북쪽",price:120000,style:"clay"}
};
// Pavement in front of the hotel, the seaward face of coastal block 250,
// and the eastern door of Hwangnidan's hanok 78, all in walk coordinates.
export const homeSites={
  seoul:{name:properties.seoul.name+" 입구",x:469,y:-47.8},
  pohang:{name:properties.pohang.name+" 입구",x:9998.45,y:5762},
  daegu:{name:properties.daegu.name+" 입구",...daeguPoint(studio.access)},
  gyeongju:{name:properties.gyeongju.name+" 입구",x:29801.5,y:21684}
};
export const furnishings=[
  {kind:"cabinet",name:pieces.cabinet.name,price:26000,detail:"모든 도시에서 짐칸 2칸 추가"},
  {kind:"cooler",name:pieces.cooler.name,price:32000,detail:"이 도시에서 새로 산 짐의 신선 시간 2배"},
  {kind:"rug",name:pieces.rug.name,price:8000,detail:"거실 바닥에 포근한 러그 깔기"},
  {kind:"plant",name:pieces.plant.name,price:5500,detail:"창가에 초록빛 더하기"},
  {kind:"desk",name:pieces.desk.name,price:17000,detail:"여행 일기와 필기구가 놓인 책상"},
  {kind:"chair",name:pieces.chair.name,price:8500,detail:"도톰한 방석과 포근한 등받이"},
  {kind:"shelf",name:pieces.shelf.name,price:12000,detail:"사진과 책을 모아 둔 오단 책장"},
  {kind:"radio",name:pieces.radio.name,price:14000,detail:"턴테이블과 스피커를 갖춘 빈티지 가구"}
];
export const styles={sea:"바다",indigo:"저녁",clay:"노을"};
export const specialties=[
  {kind:"yakgwa",name:"북촌 약과",origin:"seoul",base:2400,minutes:45},
  {kind:"cream",name:"서울 생크림 롤",origin:"seoul",base:5000,minutes:15},
  {kind:"gwamegi",name:"구룡포 과메기",origin:"pohang",base:4300,minutes:30},
  {kind:"crab",name:"포항 대게",origin:"pohang",base:6700,minutes:12},
  {kind:"bread",name:"월성 팥빵",origin:"gyeongju",base:3200,minutes:40},
  {kind:"apple",name:"대구 사과즙",origin:"daegu",base:2900,minutes:36},
  {kind:"dumpling",name:"서문시장 납작만두",origin:"daegu",base:3900,minutes:20},
  {kind:"barley",name:"경주 찰보리빵",origin:"gyeongju",base:4400,minutes:22}
];

// Stable for the entire 15-minute interval across players, devices and cities.
export function quote(item,city,now){
  const region=Object.keys(properties).indexOf(city);
  const period=Math.floor(now/quotePeriod);
  let h=Math.imul(period,0x9e3779b1)^Math.imul(item.base+region,0x85ebca6b);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  const roll=((h^(h>>>16))>>>0)/4294967296;
  const rate=item.origin===city ? .91+roll*.18 : 1.20+roll*.48;
  return Math.round(item.base*rate/50)*50;
}
export function cargoCapacity(state){
  return 6+Object.values(state.homes).reduce((n,home)=>n+1+(home.furniture.includes("cabinet")?2:0),0);
}
export const cargoCount=state=>state.cargo.reduce((n,lot)=>n+lot.qty,0);
export const shelfMinutes=(state,item)=>item.minutes*(state.homes[item.origin]?.furniture.includes("cooler")?2:1);
export function cargoValue(lot,city,now){
  const item=specialties.find(g=>g.kind===lot.kind);
  const remaining=lot.freshUntil-now;
  // After the fresh period the price falls in steps. A late return still recovers some cash.
  const stage=remaining>0?0:Math.min(4,1+Math.floor(-remaining/300000));
  const percent=100-15*stage;
  const local=item.origin===city;
  const value=local?lot.unit*.65:quote(item,city,now);
  const unit=Math.round(value*percent/1000)*10;
  return {item,local,remaining,percent,unit,total:unit*lot.qty,profit:(unit-lot.unit)*lot.qty};
}

export function applyTrade(state,cmd,{city,now,credit,debit}){
  if(!Object.hasOwn(properties,city))throw Error("현재 도시를 확인해 주세요.");
  if(cmd.type==="tradeBuy"){
    const item=specialties.find(g=>g.kind===cmd.kind);
    if(!item||item.origin!==city)throw Error("특산물은 생산지에서만 살 수 있어요.");
    const qty=cmd.qty;
    if(!Number.isSafeInteger(qty)||qty<1||qty+cargoCount(state)>cargoCapacity(state))throw Error("짐칸에 들어갈 수량을 골라 주세요.");
    const unit=quote(item,city,now);
    if(cmd.unit!==unit)throw Error("시세가 바뀌었어요. 가격을 다시 확인해 주세요.");
    debit(qty*unit,item.name+" "+qty+"상자 매입");
    state.shipmentNo=(state.shipmentNo??0)+1;
    const id=now.toString(36)+"-"+state.shipmentNo;
    state.cargo.push({kind:item.kind,qty,unit,id,
      freshUntil:now+shelfMinutes(state,item)*60000});
    return item.name+" "+qty+"상자를 실었어요. 다른 도시에서 팔아 보세요.";
  }
  if(cmd.type==="tradeSell"){
    const i=state.cargo.findIndex(lot=>lot.id===cmd.id);
    if(i<0)throw Error("이미 판매했거나 찾을 수 없는 짐이에요.");
    const lot=state.cargo[i],{item,local,unit,total}=cargoValue(lot,city,now);
    if(cmd.unit!==unit)throw Error("매입가가 바뀌었어요. 가격을 다시 확인해 주세요.");
    credit(total,item.name+" "+lot.qty+"상자 "+(local?"반품":"판매"));
    state.cargo.splice(i,1);
    return item.name+" "+lot.qty+"상자 "+(local?"반품":"판매")+" 완료";
  }
  if(cmd.city!==city)throw Error("집이 있는 도시에 도착하면 이용할 수 있어요.");
  const home=state.homes[city],property=properties[city];
  if(cmd.type==="homeBuy"){
    if(home)throw Error("이미 이 도시에 집이 있어요.");
    debit(property.price,property.name+" 매입");
    state.homes[city]={style:property.style,furniture:[]};
    return property.name+"에 입주했어요. 짐칸이 한 칸 늘었어요.";
  }
  if(!home)throw Error("먼저 이 도시에서 집을 구입해 주세요.");
  if(cmd.type==="homeStyle"&&typeof cmd.style==="string"&&Object.hasOwn(styles,cmd.style)){
    home.style=cmd.style;
    return styles[home.style]+" 색으로 바꿨어요.";
  }
  if(cmd.type==="homeLayout"){
    const issue=layoutIssue(home,cmd.layout);
    if(issue)throw Error(issue);
    home.layout=defaultLayout({...home,layout:cmd.layout});
    return "가구 배치를 저장했어요.";
  }
  if(cmd.type==="homeFurnish"){
    const piece=furnishings.find(f=>f.kind===cmd.kind);
    if(!piece||home.furniture.includes(piece.kind))throw Error("구입할 수 없는 가구예요.");
    const furniture=[...home.furniture,piece.kind];
    const layout=defaultLayout({...home,furniture});
    debit(piece.price,property.name+" · "+piece.name);
    Object.assign(home,{layout,furniture});
    return piece.name+" 배치를 마쳤어요.";
  }
  throw Error("선택한 작업을 확인해 주세요.");
}
