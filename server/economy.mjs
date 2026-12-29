import {cities,cityOf,fishCapacity,fishPrice,initialCash,shopPrice,won} from "../public/economy.js";
import {checkout} from "../public/fashion.js";
import {bakingSale} from "./economy-baking.mjs";
import {buskTransaction} from "./economy-busking.mjs";
import {applyJob} from "../public/economy-jobs.js";
import {garageOrder} from "../public/drive-garage.js";
import {dutyCommand,jobClock} from "../public/drive-contracts.js";
import {applyStall,settleResidents} from "../public/economy-residents.js";
import {applyTrade} from "../public/economy-trade.js";
import {ITEMS} from "../public/activities.js";
import {freeItemSlot} from "../public/held-items.js";
import {inventoryAction} from "../public/walk-inventory.js";
import {regionalStations,streetCounters} from "../public/street-stands.js";
import {railCounters,plazaCafe} from "../public/rail-station-layout.js";
import {seaPoint,localGyeongju} from "../public/region-coordinates.js";

const desktopCounters=[...regionalStations,...streetCounters,...railCounters,plazaCafe];
const token=k=>typeof k==="string"&&/^[0-9a-f]{32}$/.test(k);
const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});

export async function accountId(secret){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("yuram/account/"+secret));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
const validMoney=n=>Number.isSafeInteger(n)&&n>0&&n<=999999999999;
function ledger(state,now){
  function post(amount,label){
    if(!validMoney(Math.abs(amount)))throw Error("금액을 다시 확인해 주세요.");
    if(state.cash+amount<0)throw Error("지갑 잔액이 부족해요. 계좌에서 출금하거나 일거리를 찾아보세요.");
    state.cash+=amount;
    state.history.unshift({at:now,amount,label,balance:state.cash});
    if(state.history.length>60)state.history.length=60;
  }
  return {
    credit(n,label){if(!validMoney(n))throw Error("수입 금액을 확인해 주세요.");post(n,label);},
    debit(n,label){if(!validMoney(n))throw Error("지출 금액을 확인해 주세요.");post(-n,label);}
  };
}
function starter(now){
  const state={cash:0,bank:0,history:[],fish:[],stalls:{},homes:{},cargo:[],job:null,residentSince:now};
  ledger(state,now).credit(initialCash,"첫 여행 지원금");
  return state;
}
import {surveyMenu} from "../public/survey-food.js";
async function atCounter(p,city,kind){
  if(city!=="daegu"&&surveyMenu(p,null,kind))return true;
  let counters=desktopCounters;
  if(city==="pohang"){
    if(kind==="coffee"&&(await import("../public/coast-cafe.js")).inCafeBounds(seaPoint(p)))return true;
    counters=(await import("../public/coast-shops.js")).coastCounters;
  }else if(city==="daegu"){
    if(kind==="coffee"&&p.daeguRide?.kind==="arc"&&Math.hypot(p.x-38488,p.y-43338.6)<3.2)return true;
    if((await import("../public/daegu-food.js")).nearbyStock(p,kind))return true;
    counters=(await import("../public/daegu-counters.js")).counters;
  }else if(city==="gyeongju"){
    const {marketRooms,marketCounters}=await import("../public/gyeongju-market.js");
    if(kind==="coffee"){
      const cafe=marketRooms.find(room=>room.id==="cafe"),q=cafe.fit.local(localGyeongju(p));
      if(Math.abs(q.x)<=cafe.width/2&&Math.abs(q.z)<=cafe.depth/2)return true;
    }
    counters=marketCounters;
  }
  return counters.some(s=>(s.stock??[s.kind]).includes(kind)&&(s.up==null||Boolean(p.up)===s.up)&&Math.hypot(s.x-p.x,s.y-p.y)<3.15);
}
async function apply(state,cmd,ctx){
  const {now,city,credit,debit,position:p}=ctx;
  if(cmd.type==="fashionBuy")return checkout(state,cmd,ctx);
  if(cmd.type==="deposit"||cmd.type==="withdraw"){
    const n=cmd.amount;
    if(!validMoney(n))throw Error("1원 단위의 금액을 입력해 주세요.");
    if(cmd.type==="deposit"){debit(n,"계좌에 입금");state.bank+=n;return won(n)+" 입금했어요.";}
    if(n>state.bank)throw Error("계좌 잔액이 부족해요.");
    credit(n,"계좌에서 출금");state.bank-=n;return won(n)+" 출금했어요.";
  }
  if(cmd.type==="buy"){
    const {kind,qty}=cmd,price=typeof kind==="string"&&shopPrice(kind);
    if(!price||!(qty===1||qty===2&&kind==="coffee")||p.bus||p.bikeRide||!await atCounter(p,city,kind))
      throw Error("해당 매장 가까이에서 구입해 주세요.");
    for(let i=0;i<qty;i++){
      const slot=freeItemSlot(p,now);
      if(slot)p[slot]={kind,remaining:ITEMS[kind].uses,started:0};
      else{
        const error=inventoryAction(p,{action:"collect",kind},now);
        if(error)throw Error(error);
      }
    }
    const label=ITEMS[kind].name+(qty>1?" × "+qty:"");
    debit(price*qty,label+" 구입");
    return label+" · "+won(price*qty)+" 결제했어요.";
  }
  if(cmd.type==="catch"){
    // Only a catch that the ordinary room sync already recorded can be sold.
    const f=p.fishing;
    if(city!=="pohang"||p.secondItem?.kind!=="fishingRod"||f?.phase!=="caught"||
       cmd.at!==f.at||Math.abs(f.at-now)>10000||f.at<=(state.lastCatch??0)||!fishPrice({name:f.species,size:f.size}))
      throw Error("새로 잡은 물고기가 없어요.");
    if(state.fish.length>=fishCapacity)throw Error("어망이 가득 찼어요. 지갑에서 물고기를 판매해 주세요.");
    state.lastCatch=f.at;state.fish.push({name:f.species,size:f.size,at:f.at});
    return f.species+" "+f.size+"cm · 어망에 담았어요.";
  }
  if(cmd.type==="sellFish"){
    if(city!=="pohang")throw Error("포항에서 수산시장에 판매할 수 있어요.");
    const fish=state.fish.filter(f=>cmd.at==="all"||f.at===cmd.at);
    if(!fish.length)throw Error("판매할 물고기가 없어요.");
    const amount=fish.reduce((s,f)=>s+fishPrice(f),0);
    state.fish=state.fish.filter(f=>!fish.includes(f));
    credit(amount,"수산시장 · "+(fish.length===1?fish[0].name:fish.length+"마리 판매"));
    return "수산시장 판매 · +"+won(amount);
  }
  if(cmd.type==="garageBuy"||cmd.type==="garageTune")return garageOrder(state,cmd,ctx);
  if(cmd.type.startsWith("drive"))return dutyCommand(state,cmd,ctx);
  if(cmd.type==="jobAccept"&&jobClock(state,now))throw Error("운전 수첩에서 맡은 운행을 먼저 마치거나 취소하세요.");
  if(cmd.type.startsWith("job"))return applyJob(state,cmd,ctx);
  if(cmd.type.startsWith("stall"))return applyStall(state,cmd,ctx);
  if(cmd.type.startsWith("trade")||cmd.type.startsWith("home"))return applyTrade(state,cmd,ctx);
  throw Error("거래 내용을 확인해 주세요.");
}

// The bearer secret never enters a shared walker snapshot. Compare-and-swap
// protects both tabs and retries, including when a success response was lost.
export async function economyRequest(db,{room,id,key,economy:e},now){
  if(!token(key)||!token(e?.secret)||!token(e.request)||typeof e.cmd?.type!=="string"||e.cmd.type.length>36)
    return json({error:"지갑을 확인할 수 없어요."},400);
  const owner=await accountId(e.secret);

  for(let attempt=0;attempt<3;attempt++){
    const [walker,account]=await db.batch([
      db.prepare("SELECT avatar FROM walkers WHERE room=? AND id=? AND player_key=? AND updated>=?").bind(room,id,key,now-60000),
      db.prepare("SELECT * FROM travel_accounts WHERE owner=?").bind(owner)
    ]);
    const raw=walker.results[0]?.avatar;
    if(!raw)return json({error:"게임에 다시 입장해 주세요."},403);
    const position=JSON.parse(raw),city=cityOf(position),row=account.results[0];
    const state=row?JSON.parse(row.snapshot):starter(now),revision=row?.revision??0;
    const reply=(extra={})=>json({state,revision,city,now,...extra});
    if(row?.last_request===e.request)return reply({message:row.last_message});
    const reading=e.cmd.type==="read";
    if(!reading&&revision!==e.revision)return reply({error:"잔액이 변경됐어요. 내용을 확인하고 다시 눌러 주세요."});
    const ctx={now,position,city,...ledger(state,now)};
    for(const region of Object.keys(cities))settleResidents(state,{...ctx,city:region});
    let message="",sale;
    if(!reading){
      try{
        if(e.cmd.type==="buskOpen"||e.cmd.type==="buskTip"){
          sale=await buskTransaction(db,e.cmd,{...ctx,room,id,owner,state,ledger});
          message=sale.message;
        }else if(e.cmd.type==="baking"){
          sale=await bakingSale(db,{room,id,now,request:e.cmd.request,credit:ctx.credit});
          message=sale.message;
        }else message=await apply(state,e.cmd,ctx)??"";
      }
      catch(error){
        if(error.constructor!==Error)throw error;
        return reply({state:row?JSON.parse(row.snapshot):starter(now),error:error.message});
      }
    }
    const snapshot=JSON.stringify(state);
    if(reading&&snapshot===row?.snapshot)return reply();
    const buying=e.cmd.type==="buy";
    const match=buying?" AND EXISTS (SELECT 1 FROM walkers WHERE room=? AND id=? AND player_key=? AND avatar=?)":sale?.match??"";
    const args=buying?[room,id,key,raw]:sale?.args??[];
    const last=reading?[row?.last_request??null,row?.last_message??null]:[e.request,message];
    const ops=[row?db.prepare(`UPDATE travel_accounts SET snapshot=?,revision=revision+1,last_request=?,last_message=?
      WHERE owner=? AND revision=?${match} RETURNING revision`).bind(snapshot,...last,owner,revision,...args):
      db.prepare(`INSERT OR IGNORE INTO travel_accounts(owner,revision,snapshot,last_request,last_message)
        SELECT ?,1,?,?,? WHERE 1${match} RETURNING revision`).bind(owner,snapshot,...last,...args)];
    if(buying){
      position.bagClaim=e.request;
      ops.push(db.prepare("UPDATE walkers SET avatar=? WHERE room=? AND id=? AND player_key=? AND changes()=1")
        .bind(JSON.stringify(position),room,id,key));
    }
    if(sale)ops.push(sale.consume);
    const [saved]=await db.batch(ops);
    if(saved.results.length)return reply({revision:revision+1,message});
  }
  return json({error:"거래가 겹쳤어요. 잠시 후 다시 시도해 주세요."},409);
}
