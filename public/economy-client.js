import {cities,fishCapacity,fishPrice,won} from "./economy.js";
import {shops} from "./shopping-street.js";
import {homeSites} from "./economy-trade.js";
import {jobTarget,localJobs} from "./economy-jobs.js";
import {STALL_SITES,stallReach} from "./economy-residents.js";
import {setResidentEconomy} from "./resident-life.js";
import {renderStalls} from "./economy-stalls.js";
import {renderWork} from "./economy-work.js";
import {renderTrade,renderHome} from "./economy-property.js";

import {places as daeguSites} from "./daegu-sites.js";
import {daeguPoint} from "./region-coordinates.js";
const daeguStation=daeguPoint(daeguSites.station);
const stations={seoul:[[1659,690],[21.3,1491.9]],pohang:[[6765,4085],[6746,4139]],gyeongju:[[23478,26181]],daegu:[[daeguStation.x,daeguStation.y]]};
function nearStation(city,p){
  return stations[city].some(([x,y])=>Math.hypot(x-p.x,y-p.y)<12);
}
const tabs=[
  ["wallet","지갑","M4 7h15v13H4Q2 20 2 18V6q0-2 2-2h12v3 M20 11h-5a2.5 2.5 0 0 0 0 5h5z"],
  ["jobs","일거리","M3 7h18v13H3zM8 7V4h8v3M3 11l9 3 9-3M12 13v3"],
  ["fish","어망","M2 7l5 4Q15 2 22 12Q15 22 7 13l-5 4zM16 8q-3 4 0 8M18 11v1"],
  ["store","가게","M4 11v10h16V11M2 10l2-6h16l2 6q-2 4-5 0-2 4-5 0-2 4-5 0-3 4-5 0M9 21v-6h6v6"],
  ["trade","무역","M3 7h17l-4-4M21 17H4l4 4M20 7l-4 4M4 17l4-4"],
  ["home","집","M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7"]
];
const $=id=>document.getElementById(id);
const el=(tag,cls="",text="")=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;};
const button=(text,click,cls="")=>{const b=el("button",cls,text);b.type="button";b.onclick=click;return b;};
const row=(...nodes)=>{const r=el("div","eco-row");r.append(...nodes);return r;};
const stamp=new Intl.DateTimeFormat("ko-KR",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false});

function renderWallet(root,{state,send,select,city,guide,visitShop,wardrobe}){
  const bank=el("section","eco-card eco-transfer");
  const input=el("input");input.inputMode="numeric";input.placeholder="금액 입력 (원)";
  input.setAttribute("aria-label","입출금 금액");input.maxLength=12;
  input.oninput=()=>{input.value=input.value.replace(/[^0-9]/g,"");};
  const transfer=type=>send({type,amount:Number(input.value)});
  bank.append(row(el("strong","","계좌 관리"),el("small","eco-muted","합계 "+won(state.cash+state.bank))),
    row(input,button("입금",()=>transfer("deposit"),"eco-primary"),button("출금",()=>transfer("withdraw"))),
    row(...[1000,5000,10000].map(n=>button("+"+won(n),()=>{input.value=Math.min(999999999999,Number(input.value)+n);})),
      button("초기화",()=>{input.value="";})));
  const street=el("section","eco-card eco-street"),links=el("div","eco-shop-links");
  street.append(row(el("strong","","쇼핑 거리"),button("내 옷장",wardrobe)));
  for(const shop of shops[city]){
    const strip=el("div","eco-row"),name=el("div");
    name.append(el("strong","",shop.name),el("small","eco-muted",shop.district+" · "+({fashion:"옷가게",hair:"미용실",furniture:"가구점"})[shop.kind]));
    strip.append(name,button("길 찾기",()=>guide(shop)),button("매장으로",()=>visitShop(shop),"eco-primary"));
    links.append(strip);
  }
  street.append(links);
  root.append(bank,street);
  if(state.history.length<=2){
    const start=el("section","eco-card eco-start");
    start.append(el("strong","","오늘은 어디서 일해 볼까요?"),el("p","eco-muted","배달을 마치면 바로 현금을 받아요. 15,000원으로 노점을 열어 손님을 맞을 수도 있어요."),
      row(button("일거리 보기",()=>select("jobs"),"eco-primary"),button("노점 둘러보기",()=>select("store"))));
    root.append(start);
  }
  const list=el("section","eco-card eco-ledger");
  list.append(row(el("strong","","거래 내역"),el("small","eco-muted","최근 "+state.history.length+"건")));
  for(const h of state.history){
    const info=el("div"),cost=el("div");
    info.append(el("strong","",h.label),el("small","eco-muted",stamp.format(h.at)));
    cost.append(el("strong",h.amount>0?"eco-amount":"eco-expense",(h.amount>0?"+":"")+won(h.amount)),el("small","eco-muted","현금 "+won(h.balance)));
    list.append(row(info,cost));
  }
  root.append(list,el("p","eco-note","이 브라우저의 닉네임별로 지갑을 보관해요. 사이트 데이터를 삭제하면 지갑에 다시 접속할 수 없어요."));
}
function renderFish(root,{state,city,send}){
  const list=el("section","eco-card eco-ledger"),fish=state.fish,total=fish.reduce((v,f)=>v+fishPrice(f),0);
  list.append(row(el("strong","","포항 수산시장"),el("span","eco-tag","어망 "+fish.length+" / "+fishCapacity)),
    el("p","eco-muted","포항 바다에서 낚싯대로 잡은 물고기를 모아 두고, 포항 어디서나 시장에 팔 수 있어요. 어종과 크기에 따라 가격이 달라져요."));
  if(fish.length&&city==="pohang")list.append(button("모두 판매 · "+won(total),()=>send({type:"sellFish",at:"all"}),"eco-primary"));
  if(!fish.length)list.append(el("p","eco-note","아직 잡은 물고기가 없어요. 영일대에서 낚싯대를 빌려 보세요."));
  for(const f of fish){
    const sell=button(won(fishPrice(f))+" 판매",()=>send({type:"sellFish",at:f.at}));
    sell.disabled=city!=="pohang";
    list.append(row(el("strong","",f.name+" · "+f.size+"cm"),sell));
  }
  root.append(list);
}
const pages={wallet:renderWallet,jobs:renderWork,fish:renderFish,store:renderStalls,trade:renderTrade,home:renderHome};
export function bindEconomy({request,token,session,city,position,now,prepare,toast,navigate,returnHome,refresh,setActivity,enterHome,openShop,checkWear}){
  const dialog=$("wallet-dialog"),page=$("wallet-page"),notice=$("wallet-message"),tracker=$("work-tracker");
  let localTab=null;
  let state=null,revision=0,tab="wallet",secret=null,pending=null,nextPoll=0,lastTick=0,buyClaim=null,lastCatch=0;
  function reset(){
    state=null;revision=0;secret=null;pending=null;nextPoll=lastTick=lastCatch=0;buyClaim=null;
    dialog.removeAttribute("aria-busy");
    delete position.deliveryParcel;setResidentEconomy(null);tracker.hidden=true;$("wallet-balance").textContent="지갑";
    if(dialog.open)dialog.close();
    page.replaceChildren();notice.hidden=true;
  }
  function start(){
    reset();
    const key="yuram-wallet-v1/"+session().nickname;
    try{
      secret=localStorage.getItem(key);
      if(!secret){secret=token();localStorage.setItem(key,secret);}
    }catch{secret=null;}
    if(secret)void send({type:"read"});
  }
  function guide(point){
    dialog.close();
    navigate({...point,exact:true});
  }
  function wardrobe(){dialog.close();openShop(null);}
  function visitShop(site){
    dialog.close();
    if(Math.hypot(position.x-site.x,position.y-site.y)>2.5)returnHome(site);
    if(Math.hypot(position.x-site.x,position.y-site.y)<=2.5)openShop(site);
  }
  function visitHome(){
    if(!state?.homes[city])return;
    dialog.close();
    returnHome(homeSites[city]);
  }
  function render(reading=false){
    $("wallet-balance").textContent=state?won(state.cash):"지갑";
    if(!dialog.open)return;
    $("wallet-city").textContent=cities[city];
    $("wallet-cash").textContent=state?won(state.cash):"–";
    $("wallet-bank").textContent=state?won(state.bank):"–";
    for(const b of $("wallet-tabs").children)b.setAttribute("aria-pressed",String(b.dataset.tab===tab));
    // A background sale should never close the phone keyboard or clear a transfer.
    const transfer=reading&&tab==="wallet"&&page.querySelector(".eco-transfer");
    if(transfer){
      const next=el("div");
      renderWallet(next,{state,send,select,city,guide,visitShop,wardrobe});
      transfer.querySelector("small").textContent=next.querySelector("small").textContent;
      while(transfer.nextSibling)transfer.nextSibling.remove();
      next.firstChild.remove();
      transfer.after(...next.children);
      return;
    }
    const scroll=page.scrollTop;
    page.replaceChildren();
    const content=el("div","eco-page-inner");page.append(content);
    if(state)pages[tab](content,{state,city,now:now(),position,send,guide,visitHome,select,visitShop,wardrobe,enterHome:()=>enterHome(secret)});
    else content.append(el("p","eco-muted",secret?"지갑을 불러오는 중이에요.":"지갑을 쓰려면 이 사이트의 브라우저 저장을 허용해 주세요."),
      button("다시 연결",start));
    page.scrollTop=scroll;
  }
  function select(key){tab=key;notice.hidden=true;page.scrollTop=0;render();}
  function open(key="wallet"){
    if(!session())return;
    prepare();dialog.showModal();select(key);
    if(secret&&!pending)void send({type:"read"});
  }
  function message(text,failed=false){
    if(!text)return;
    if(!dialog.open){toast(text);return;}
    notice.hidden=false;notice.textContent=text;notice.classList.toggle("error",failed);
  }
  async function exchange(cmd,visit){
    const reading=cmd.type==="read",id=token();
    const payload={room:visit.room,id:visit.id,key:visit.key,economy:{secret,request:id,revision,cmd}};
    if(cmd.type==="buy")buyClaim=id;
    let data;
    try{
      for(let i=0;i<2;i++){
        try{
          const res=await request("/api/room",payload);
          data=await res.json();
          if(res.status>=500&&i===0)continue;
          break;
        }catch(err){if(i===1)throw err;}
      }
      if(session()!==visit)return false;
      if(data.state){
        const first=!state,changed=revision!==data.revision;
        state=data.state;revision=data.revision;
        setResidentEconomy(state);
        if(first)checkWear(state);
        if(!reading||changed||first||["jobs","store","trade"].includes(tab))render(reading);
      }
      if(data.error){
        if(cmd.type==="buy")buyClaim=null;
        if(!reading||dialog.open)message(data.error,true);
        return false;
      }
      if(!reading)message(data.message);
      if(cmd.type==="buy")refresh();
      if(cmd.type==="jobStep"||cmd.type==="jobAccept")lastTick=0;
      return true;
    }catch{
      if(session()===visit&&(!reading||dialog.open))message("지갑과 연결이 끊겼어요. 다시 열어 거래 내역을 확인해 주세요.",true);
      if(session()===visit&&cmd.type==="buy")refresh();
      return false;
    }
  }
  async function send(cmd){
    const visit=session();
    if(!secret||!visit){if(visit)message("지갑을 먼저 연결해 주세요.",true);return false;}
    if(pending){
      if(cmd.type==="read")return false;
      if(pending.type==="read"||cmd.type==="catch"||cmd.type==="baking")await pending.promise;
      if(pending||visit!==session())return false;
    }
    if(!state&&cmd.type!=="read"&&!await send({type:"read"}))return false;
    if(visit!==session())return false;
    const task={type:cmd.type};
    pending=task;
    if(cmd.type!=="read")dialog.setAttribute("aria-busy","true");
    try{task.promise=exchange(cmd,visit);return await task.promise;}
    finally{
      if(task===pending){pending=null;dialog.removeAttribute("aria-busy");nextPoll=now()+10000;}
    }
  }
  function update(time,eligible){
    if(time-lastTick<160&&lastTick<=time)return;
    lastTick=time;
    const target=state&&jobTarget(state,city,time);
    const distance=point=>Math.hypot(point.x-position.x,point.y-position.y);
    if(tracker.hidden===!!target)tracker.hidden=!target;
    const parcel=!!target?.npc;
    if(!!position.deliveryParcel!==parcel){
      if(parcel)position.deliveryParcel=true;
      else delete position.deliveryParcel;
      refresh();
    }
    let action=null;
    if(target){
      const dist=distance(target);
      if(eligible&&dist<=target.radius)action=target.action;
      const hint=target.hint,detail=target.name+" · "+Math.round(dist)+"m  ↗";
      if(tracker.firstChild.textContent!==hint)tracker.firstChild.textContent=hint;
      if(tracker.lastChild.textContent!==detail)tracker.lastChild.textContent=detail;
    }
    setActivity("work-action",action,!!pending&&pending.type!=="read");
    const stall=STALL_SITES[city];
    localTab=null;
    let label=null;
    if(eligible&&state){
      const shop=shops[city].find(s=>distance(s)<=2.5);
      if(shop){
        localTab=shop;label=({fashion:"옷 둘러보기",hair:"머리 바꾸기",furniture:"가구 보기"})[shop.kind];
      }else if(distance(homeSites[city])<4){
        localTab="home";label=state.homes[city]?"내 집":"집 둘러보기";
      }else if(distance(stall)<=stallReach&&state.stalls[city]){
        localTab="store";label="내 가게";
      }else if(nearStation(city,position)){
        localTab="trade";label="특산물 거래";
      }else if(city==="pohang"&&distance({x:10005.1,y:5858})<5&&state.fish.length){
        localTab="fish";label="어망 판매";
      }else if(!target&&localJobs[city].some(job=>distance(job.stops[0])<3.5)){
        localTab="jobs";label="일거리 보기";
      }
    }
    setActivity("stall-action",label);
    if(state&&!pending&&time>=nextPoll&&!document.hidden){
      const live=dialog.open&&["store","trade","jobs"].includes(tab);
      const selling=Object.values(state.stalls).some(s=>s.open&&s.stock>0);
      nextPoll=time+10000;
      if(live||selling)void send({type:"read"});
    }
  }
  function confirmed(avatar){
    const f=avatar?.fishing;
    if(f?.phase==="caught"&&f.species&&f.at>lastCatch){
      lastCatch=f.at;
      void send({type:"catch",at:f.at});
    }
    if(buyClaim&&avatar?.bagClaim===buyClaim){buyClaim=null;return true;}
    return false;
  }
  for(const [id,name,path] of tabs){
    const b=button("",()=>select(id));b.dataset.tab=id;
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    b.append(name);$("wallet-tabs").append(b);
  }
  $("wallet-open").onclick=()=>open();
  $("stall-action").onclick=()=>{if(localTab&&typeof localTab==="object"){prepare();openShop(localTab);}else if(localTab)open(localTab);};
  tracker.onclick=()=>{const t=state&&jobTarget(state,city,now());if(t)guide(t);};
  $("work-action").onclick=()=>{
    const t=state&&jobTarget(state,city,now());
    if(t?.command){prepare();refresh();void send(t.command);}
  };
  return {start,reset,open,update,confirmed,send,state:()=>state,
    async saveLayout(layout){
      const ok=await send({type:"homeLayout",city,layout});
      return ok?state.homes[city]:null;
    },baking:request=>send({type:"baking",request}),buy:(kind,qty=1)=>send({type:"buy",kind,qty}),
    get buying(){return pending?.type==="buy";}};
}
