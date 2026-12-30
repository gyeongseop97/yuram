import {cafe as daeguCafe} from "./daegu-fronts.js";
import {daeguPoint} from "./region-coordinates.js";
// Coordinates use the same space and resident serials as the baked street maps.
// Server code doesn't need to load those large navigation graphs.
export const STALL_SITES={
  seoul:{name:"돌담 커피",x:414.18,y:335.24,kind:"coffee",food:"커피",count:159,seed:29,
    jobs:["바리스타","궁궐 해설사","미술관 직원","사진가","버스 기사","서점 직원"]},
  pohang:{name:"영일대 야시장",x:10022.69,y:5796.8,kind:"bungeoppang",food:"붕어빵",count:151,seed:57,
    jobs:["어시장 상인","유람선 승무원","서핑 강사","잠수사","야장 직원","안전 요원"]},
  daegu:{name:daeguCafe.name,...daeguPoint(daeguCafe.access),kind:"sikhye",food:"식혜",count:126,seed:158,
    jobs:["공연 기획자","사진가","시장 상인","도시철도 기관사","거리 음악가","의상 디자이너"]},
  gyeongju:{name:"황리단길",x:29766.4,y:21690.5,kind:"hwangnamBread",food:"월성 팥빵",count:114,seed:97,
    jobs:["제빵사","문화유산 해설사","한복 대여점 직원","놀이공원 직원","공방 작가","자전거 정비사"]}
};
const surnames="김이박최정강조윤장임한오신서권황안송전홍";
const names=["시우","하린","서진","주원","지민","나윤","민준","유진","서율","윤서","도현","하늘"];
const snacks={coffee:"커피",sikhye:"식혜",riceCake:"꿀떡",yakgwa:"약과",bungeoppang:"붕어빵",hwangnamBread:"월성 팥빵"};
function mix(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
export function residentProfile(city,serial){
  const site=STALL_SITES[city];
  if(!Number.isInteger(serial)||serial<0||serial>=site?.count||!site?.jobs)return null;
  // The stride coprime to 240 gives each resident in a city a distinct name.
  const index=(serial*71+site.seed)%(surnames.length*names.length),seed=mix(site.seed*1000+serial);
  const name=surnames[Math.floor(index/names.length)]+names[index%names.length];
  const jobIndex=seed%site.jobs.length;
  const kind=seed%4===0?site.kind:Object.keys(snacks)[(seed>>>8)%6];
  return {id:"resident-"+city+"-"+serial,serial,name,job:site.jobs[jobIndex],
    personality:["활발","차분","호기심","사교적"][(seed>>>9)%4],
    hobby:["산책","사진","맛집 탐방","공연 관람","쇼핑"][(seed>>>17)%5],
    wage:4500+jobIndex*300+(seed>>>16)%4*100,kind,favorite:snacks[kind],seed};
}

// A work cycle runs on the server clock. Each person has their own shift.
// Reserved costs stay in cash until the event, and cannot be spent twice.
// Only balances affected by player transactions need to be persisted.
const step=60_000,cycle=4*step,allowance=800;
function shiftTime(state,profile,now){
  return Math.max(0,now-(state.residentSince??now))+profile.seed%cycle;
}
export function residentStatus(state,city,serial,now){
  const p=residentProfile(city,serial);
  if(!p)return null;
  const t=shiftTime(state,p,now),shift=Math.floor(t/cycle),phase=Math.floor(t/step)%4;
  const fare=1100,food=1600+(p.seed>>>13)%9*100,rent=p.wage-allowance-fare-food;
  const [last,saved]=state.residentPockets?.[city]?.[serial]??[0,1200+(p.seed>>>9)%55*100];
  const ceiling=12000+(p.seed>>>11)%60*100;
  const earned=Math.max(0,shift-last)*allowance;
  const available=saved+Math.min(earned,Math.max(0,ceiling-saved));
  // Once pocket money is full, the rest of each wage goes to savings.
  const saving=Math.min(allowance,saved+earned-available);
  const reserved=(phase<1?fare:0)+(phase<2?food:0)+(phase<3?rent:0);
  const activity=[saving?"급여 · 저축 제외":"급여 수령","교통비",p.favorite+" 구입","주거비"][phase];
  const result={...p,shift,available,cash:available+reserved,at:now-t%step,activity,
    change:[p.wage-saving,-fare,-food,-rent][phase]};
  const staff=serial===staffSerial(city);
  const sale=state.stalls?.[city]?.history.find(s=>staff?s.fee>0:s.serial===serial);
  if(sale&&sale.at>=result.at&&sale.at<=now){
    result.at=sale.at;
    result.activity=staff?"위탁 판매 급여":STALL_SITES[city].food+" 구입";
    result.change=staff?sale.fee:-sale.paid;
  }
  const tip=state.residentTips?.[city];
  if(tip?.serial===serial&&tip.at>=result.at&&tip.at<=now){
    result.at=tip.at;result.activity="배달 팁";result.change=-tip.amount;
  }
  return result;
}
function adjust(state,city,person,delta){
  const pockets=state.residentPockets??={};
  (pockets[city]??={})[person.serial]=[person.shift,person.available+delta];
}
export function payTip(state,city,serial,amount,now){
  if(!Number.isSafeInteger(amount)||amount<=0||amount>5000)return false;
  const p=residentStatus(state,city,serial,now),order=state.stalls?.[city]?.order;
  const reserved=order?.serial===serial?order.price+order.tip:0;
  if(!p||p.available-reserved<amount)return false;
  adjust(state,city,p,-amount);
  (state.residentTips??={})[city]={serial,amount,at:now};
  return true;
}

// A takeaway from the player's business takes priority over a regular snack.
// Called only for nearby walkers. No separate NPC clocks or per-frame simulation.
export function residentSnack(state,city,p,now){
  if(!state||!p)return null;
  const latest=state.stalls?.[city]?.history?.find(s=>s.serial===p.serial);
  if(latest&&now>=latest.at&&now-latest.at<18000)return {kind:STALL_SITES[city].kind,at:latest.at};
  const age=shiftTime(state,p,now)%cycle-2*step;
  return age>=0&&age<12000?{kind:p.kind,at:now-age}:null;
}

export const STALL_COST=15_000,SHOP_COST=100_000,UNIT_COST=500;
export const STALL_PRICES=[1200,1800,2500];
export const stallReach=5;
export function stallDistance(site,position){
  if(!Number.isFinite(position?.x)||!Number.isFinite(position?.y))return Infinity;
  return Math.hypot(site.x-position.x,site.y-position.y);
}
export const stallCapacity=stall=>stall.shop?28:12;
export const serviceFee=stall=>stall.shop?150:250;
export const staffSerial=city=>STALL_SITES[city].count-1;
const leadTime=stall=>[10,24,55][STALL_PRICES.indexOf(stall.price)]*(stall.shop?600:1000);
const autoTime=stall=>stall.shop?25_000:45_000;

function takeOrder(state,city,stall,at){
  const site=STALL_SITES[city];
  const seed=mix(Math.floor(at/1000)+site.seed+stall.sold*17);
  // Follow a permutation of locals. A favorite food and an empty stomach
  // increase willingness to pay, but an order must also fit today's budget.
  for(let i=0;i<site.count;i++){
    const serial=(seed+i*13)%site.count;
    if(serial===staffSerial(city))continue;
    const p=residentStatus(state,city,serial,at);
    const hungry=shiftTime(state,p,at)%cycle<step*2;
    const budget=1200+((p.seed>>>10)%13)*100+(p.kind===site.kind?700:0)+(hungry?300:0);
    if(p.available<stall.price||budget<stall.price)continue;
    const tip=p.available>=stall.price+300?300:0;
    return {at,until:at+autoTime(stall),serial,price:stall.price,tip};
  }
  return null;
}
function sell(state,city,stall,at,manual){
  const {serial,price,tip}=stall.order;
  const customer=residentStatus(state,city,serial,at);
  const paid=price+(manual?tip:0),fee=manual?0:serviceFee(stall);
  if(customer.available<paid)throw Error("손님의 주문 금액을 확인해 주세요.");
  adjust(state,city,customer,-paid);
  if(fee)adjust(state,city,residentStatus(state,city,staffSerial(city),at),fee);
  stall.stock--;stall.sold++;stall.revenue+=paid;stall.wages+=fee;
  stall.order=null;stall.next=at+leadTime(stall);
  stall.history.unshift({serial,at,paid,fee});
  if(stall.history.length>5)stall.history.pop();
  return paid-fee;
}

// Settle before applying a change to prevent retroactive repricing or
// restocking. Each iteration consumes stock, even after a long absence.
export function settleResidents(state,{city,now,credit}){
  state.residentSince??=now;
  const stall=state.stalls[city];
  if(!stall?.open)return;
  let total=0,count=0;
  while(stall.stock>0){
    if(!stall.order){
      if(stall.next>now)break;
      stall.order=takeOrder(state,city,stall,stall.next);
      if(!stall.order){stall.next=now+15000;break;}
    }
    if(stall.order.until>now)break;
    total+=sell(state,city,stall,stall.order.until,false);
    count++;
  }
  if(total)credit(total,STALL_SITES[city].name+" 위탁 판매 "+count+"건");
}

export function applyStall(state,command,ctx){
  const {city,now,credit,debit}=ctx,site=STALL_SITES[city];
  if(!Object.hasOwn(STALL_SITES,city))throw Error("이 지역에서는 영업할 수 없어요.");
  const stall=state.stalls[city];
  if(command.type==="stallOpen"){
    if(stall)throw Error("이미 운영 중인 가게가 있어요.");
    debit(STALL_COST,site.name+" 노점 개업");
    state.stalls[city]={open:true,shop:false,stock:6,price:1800,next:now,sold:0,revenue:0,wages:0,history:[]};
    settleResidents(state,ctx);
    return site.name+"에 노점을 열었어요.";
  }
  if(!stall)throw Error("먼저 노점을 열어 주세요.");
  switch(command.type){
    case "stallStock":{
      const count=Math.min(6,stallCapacity(stall)-stall.stock);
      if(!count)throw Error("재고가 가득 찼어요.");
      debit(count*UNIT_COST,site.food+" 재료 "+count+"개");
      if(!stall.stock)stall.next=Math.max(stall.next,now);
      stall.stock+=count;
      settleResidents(state,ctx);
      return site.food+" 재료를 "+count+"개 채웠어요.";
    }
    case "stallPrice":{
      if(!STALL_PRICES.includes(command.price))throw Error("판매가를 확인해 주세요.");
      stall.price=command.price;
      // Changing the price between orders cannot skip the premium wait.
      if(!stall.order&&stall.history.length){
        const last=stall.history[0];
        stall.next=Math.max(stall.next,last.at+leadTime(stall));
      }
      return "다음 주문부터 새 가격을 적용해요.";
    }
    case "stallUpgrade":{
      if(stall.shop)throw Error("이미 정식 점포예요.");
      debit(SHOP_COST,site.name+" 점포 매입");
      stall.shop=true;
      return "점포를 매입했어요. 직원이 주문을 더 빨리 처리해요.";
    }
    case "stallToggle":{
      if(stall.open){
        stall.open=false;stall.pausedAt=now;
        return "영업을 잠시 쉬어요.";
      }
      const pause=Math.max(0,now-stall.pausedAt);
      if(stall.order)stall.order.until+=pause;
      stall.next+=pause;stall.open=true;delete stall.pausedAt;
      settleResidents(state,ctx);
      return "영업을 다시 시작했어요.";
    }
    case "stallServe":{
      if(stallDistance(site,ctx.position)>stallReach)throw Error("가게에서 "+stallReach+"m 안으로 다가가 주세요.");
      if(!stall.open||!stall.order||stall.order.until<=now||
        command.order!=null&&command.order!==stall.order.at)throw Error("다음 주문을 기다려 주세요.");
      const name=residentProfile(city,stall.order.serial).name;
      const net=sell(state,city,stall,now,true);
      credit(net,name+" · "+site.food+" 직접 판매");
      return name+"님에게 "+site.food+"를 건넸어요. +"+net.toLocaleString("ko-KR")+"원";
    }
    default:throw Error("가게 요청을 확인해 주세요.");
  }
}
