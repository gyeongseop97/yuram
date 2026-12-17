import {cargoCapacity,cargoCount,cargoValue,furnishings,homeSites,properties,quote,quotePeriod,shelfMinutes,specialties,styles} from "./economy-trade.js";
import {won} from "./economy.js";
import {baseKinds,pieces} from "./home-layout.js";

const signed=n=>(n>0?"+":"")+won(n);
const cities=Object.keys(properties);
function tag(parent,name,style,text){
  const element=document.createElement(name);
  if(style)element.className=style;
  if(text!==undefined)element.textContent=text;
  parent.append(element);
  return element;
}
function button(parent,label,onClick,primary=false){
  const el=tag(parent,"button",primary?"eco-primary":"",label);
  el.type="button";el.onclick=onClick;
  return el;
}
function heading(parent,title,secondary){
  const row=tag(parent,"div","eco-row");
  tag(row,"strong","",title);
  if(secondary)tag(row,"span","eco-tag",secondary);
  return row;
}
const motif={
  yakgwa:'<path fill="#bd682c" d="M11 6q5-6 10 0 8-1 7 7 6 5-1 10 0 7-8 5-5 5-9-1-8 1-7-7-5-6 2-10Q4 4 11 6Z"/><circle cx="16" cy="16" r="9" fill="#f8ac42"/><path stroke="#ad572a" d="m16 7 0 18m-9-9h18M10 10l12 12M10 22l12-12"/><circle cx="16" cy="16" r="4" fill="#fff0a7"/>',
  cream:'<path fill="#fbb35d" d="M2 18Q3 7 15 5Q28 2 30 13Q33 24 17 28H9Q2 26 2 18Z"/><circle cx="12" cy="18" r="9.5" fill="#fff3d3"/><path fill="none" stroke-width="2.8" stroke="#ec8273" d="M5 20Q4 13 11 12Q17 11 18 17Q20 23 14 24Q9 25 9 19Q9 17 13 17"/>',
  gwamegi:'<path fill="#6fa0bf" d="M3 5l8 3q11-7 18 3-9 8-18 2l-8 3 2-6z"/><path fill="#ee9c62" d="M29 17l-8 3Q10 13 3 23q9 8 18 2l8 3-2-6z"/><circle fill="#173856" cx="24" cy="10" r="1.5"/><circle fill="#352e29" cx="8" cy="22" r="1.5"/>',
  crab:'<path fill="none" stroke="#ed8352" stroke-linecap="round" stroke-width="2.8" d="M8 16 2 18M8 20 3 24M12 22 8 28M24 16l6 2M24 20l5 4M20 22l4 6M10 16l-5-6M22 16l5-6"/><path fill="#ff7855" d="M9 8 7 3Q13 6 9 12Q0 14 2 3L5 7ZM23 8l2-5Q19 6 23 12Q32 14 30 3L27 7Z"/><ellipse cx="16" cy="18" rx="10" ry="7" fill="#ff996c"/><circle cx="12" cy="15" r="1.4"/><circle cx="20" cy="15" r="1.4"/>',
  bread:'<ellipse cx="16" cy="18" rx="14" ry="11" fill="#b46928"/><ellipse cx="16" cy="15" rx="14" ry="10" fill="#f5bd67"/><path fill="none" stroke="#b05824" stroke-width="2" d="m16 9 2 4 6 2-6 2-2 4-2-4-6-2 6-2Z"/>',
  barley:'<path d="M3 15Q1 6 16 6Q31 6 29 15V20Q29 27 16 27Q3 27 3 20Z" fill="#eda951"/><path d="M3 16q12 8 26 0v4Q16 29 3 20Z" fill="#984539"/><ellipse cx="16" cy="13" rx="13" ry="7" fill="#ffcd7e"/><path stroke="#fff5c4" stroke-linecap="round" stroke-width="2" d="m12 11-1 1m9 0-1 1m-4 2-1 1"/>'
};
function product(parent,item,detail){
  const row=tag(parent,"div","eco-product-head");
  const icon=tag(row,"span","eco-product-icon");
  icon.setAttribute("aria-hidden","true");
  icon.innerHTML='<svg viewBox="0 0 32 32" width="30" height="30">'+motif[item.kind]+'</svg>';
  const copy=tag(row,"div");
  tag(copy,"strong","",item.name);
  tag(copy,"small","eco-muted",detail);
}
function demand(parent,item,city,unit,now){
  const others=cities.filter(other=>other!==city);
  for(const other of others){
    const sale=quote(item,other,now),delta=sale-quote(item,other,now-quotePeriod);
    const row=tag(parent,"div","eco-market-line");
    tag(row,"span","",properties[other].city);
    tag(row,"b","",won(sale));
    const change=tag(row,"span",delta>0?"eco-market-up":delta<0?"eco-market-down":"",delta>0?"▲":delta<0?"▼":"−");
    change.title="직전 시세 대비 "+signed(delta);
    change.setAttribute("aria-label",change.title);
    tag(row,"span","eco-margin",signed(sale-unit));
  }
}
function cargoCard(parent,lot,{city,now,send}){
  const card=tag(parent,"section","eco-card eco-shipment");
  const {item,remaining,local,percent,profit,total,unit}=cargoValue(lot,city,now);
  const expiry=remaining>0?"신선 "+Math.ceil(remaining/60000)+"분 남음":"신선도 "+percent+"%";
  product(card,item,properties[item.origin].city+" · "+lot.qty+"상자 · "+expiry);
  const progress=tag(card,"div","eco-freshness");
  tag(progress,"i").style.width=percent+"%";
  const line=tag(card,"div","eco-row");
  tag(line,"span","eco-muted","매입 "+won(lot.unit*lot.qty));
  tag(line,"b",profit>=0?"eco-margin":"eco-loss","손익 "+signed(profit));
  if(local){
    tag(card,"small","eco-muted","산 곳에서는 낮은 가격에 반품만 가능해요.");
  }
  const sell=()=>send({type:"tradeSell",id:lot.id,unit});
  const finish=button(card,won(total)+(local?"에 반품":"에 판매"),sell,!local);
  if(profit<0)finish.onclick=()=>{
    finish.textContent=won(-profit)+" 손실 감수하고 판매";
    finish.onclick=sell;
  };
}
// Keep an unfinished quantity choice through periodic quote refreshes.
const drafts=new WeakMap();
function offerCard(parent,item,{state,city,now,send},draft){
  const card=tag(parent,"section","eco-card eco-market-offer");
  const unit=quote(item,city,now);
  product(card,item,"한 상자 "+won(unit)+" · 신선 "+shelfMinutes(state,item)+"분");
  const table=tag(card,"div","eco-market-quotes");
  tag(table,"small","eco-muted","다른 도시 판매가 · 예상 손익");
  demand(table,item,city,unit,now);
  const order=tag(card,"div","eco-market-order");
  const room=cargoCapacity(state)-cargoCount(state);
  const max=Math.min(room,Math.floor(state.cash/unit));
  let qty=Math.max(1,Math.min(max,draft[item.kind]??1));
  const minus=button(order,"−",()=>{qty--;update();});
  const count=tag(order,"output");
  const plus=button(order,"+",()=>{qty++;update();});
  minus.setAttribute("aria-label",item.name+" 수량 줄이기");
  plus.setAttribute("aria-label",item.name+" 수량 늘리기");
  const buy=button(order,"",()=>{
    delete draft[item.kind];
    send({type:"tradeBuy",kind:item.kind,qty,unit});
  },true);
  function update(){
    draft[item.kind]=qty;
    count.textContent=qty;
    minus.disabled=qty<=1;plus.disabled=qty>=max;
    buy.disabled=!max;
    buy.textContent=!room?"짐칸 가득":!max?"잔액 부족":won(unit*qty)+" 구매";
    buy.setAttribute("aria-label",item.name+" "+qty+"상자 "+buy.textContent);
  }
  update();
}
export function renderTrade(container,ctx){
  const {city,state,now}=ctx,root=tag(container,"div","eco-property");
  const minutes=Math.ceil((quotePeriod-now%quotePeriod)/60000);
  heading(root,properties[city].city+" 특산물","시세 갱신까지 "+minutes+"분");
  tag(root,"div","eco-note","여기서 짐을 싣고 KTX로 다른 도시까지 운반하세요. 신선 시간이 끝나면 5분마다 판매가가 내려가요.");
  const count=cargoCount(state),capacity=cargoCapacity(state);
  if(count){
    heading(root,"운송 중인 짐",count+" / "+capacity+"칸");
    const loads=tag(root,"div","eco-market-grid");
    for(const lot of state.cargo)cargoCard(loads,lot,ctx);
    heading(root,"이곳에서 짐 싣기");
  }else heading(root,"짐 싣기",count+" / "+capacity+"칸");
  const market=tag(root,"div","eco-market-grid");
  const draft=drafts.get(ctx.send)??{};
  drafts.set(ctx.send,draft);
  for(const item of specialties)if(item.origin===city)offerCard(market,item,ctx,draft);
  tag(root,"small","eco-muted","가격은 15분마다 바뀌며 팔 때의 시세를 적용해요. 한 상자는 짐칸 한 칸을 차지해요.");
}

const paletteColors={sea:"#83d7ca",indigo:"#a8acf4",clay:"#f7ae91"};
const included=baseKinds.map(kind=>pieces[kind].name).join(" · ");

function homePurchase(parent,site,city,cash,send){
  const info=tag(parent,"p","eco-note","입주하면 모든 도시에서 짐칸이 한 칸 늘어요. 가구 배치를 바꾸고 친구도 초대할 수 있어요.");
  const description=info.textContent;
  const purchase=button(parent,"이 집 구입하기",()=>{
    const confirm=tag(parent,"div","eco-purchase");
    purchase.hidden=true;
    info.textContent=site.name+(city==="pohang"?"을 ":"를 ")+won(site.price)+"에 구입할까요?";
    const back=button(confirm,"취소",()=>{
      confirm.remove();
      purchase.hidden=false;
      info.textContent=description;
      purchase.focus();
    });
    button(confirm,"구입 확정",()=>send({type:"homeBuy",city}),true);
    back.focus();
  },true);
  if(cash<site.price){
    purchase.disabled=true;
    purchase.textContent="구입까지 "+won(site.price-cash)+" 더 필요해요";
  }
}
export function renderHome(container,{state,city,send,position,guide,visitHome,enterHome}){
  const root=tag(container,"div","eco-property");
  const site=properties[city],home=state.homes[city],point=homeSites[city];
  const dist=position&&Math.hypot(point.x-position.x,point.y-position.y);
  const distance=!Number.isFinite(dist)?"":dist>=1000?" · "+(dist/1000).toFixed(1)+"km":" · "+Math.round(dist)+"m";
  const card=tag(root,"section","eco-card eco-home");
  card.dataset.style=home?.style??site.style;
  const top=tag(card,"div","eco-product-head");
  const key=tag(top,"span","eco-product-icon");
  key.setAttribute("aria-hidden","true");
  key.innerHTML='<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 15a7 7 0 1 1 3 3L9 27H5v-4h3v-3h2z"/><circle cx="23" cy="9" r="1.4"/></svg>';
  const address=tag(top,"div");
  tag(address,"strong","",site.name);
  tag(address,"small","eco-muted",site.address+distance);
  if(home){
    button(card,"집에 들어가기",()=>enterHome(),true);
    tag(card,"p","eco-note","집 안에서 가구를 옮기거나 접속 중인 친구를 초대해 보세요.");
  }else{
    const amount=tag(card,"div","eco-row");
    tag(amount,"span","eco-muted","매매가");
    tag(amount,"strong","eco-amount",won(site.price));
    homePurchase(card,site,city,state.cash,send);
  }
  const route=tag(card,"div","eco-home-route");
  if(guide)button(route,"집 길 찾기",()=>guide(point));
  if(home&&visitHome)button(route,"집 앞으로 이동",()=>visitHome(point));
  if(home){
    const controls=tag(root,"div","eco-row");
    tag(controls,"strong","","실내 색상");
    const palette=tag(controls,"div","eco-palette");
    for(const [style,text] of Object.entries(styles)){
      const pick=button(palette,text,()=>send({type:"homeStyle",style,city}));
      const swatch=tag(pick,"i");
      swatch.style.backgroundColor=paletteColors[style];
      pick.setAttribute("aria-pressed",String(style===home.style));
      pick.disabled=style===home.style;
    }
  }
  heading(root,"기본 가구","입주 시 제공");
  tag(root,"div","eco-muted",included);
  heading(root,"추가 가구",home?home.furniture.length+" / "+furnishings.length:"별도 구매");
  const offers=tag(root,"div","eco-market-grid");
  for(const piece of furnishings){
    const offer=tag(offers,"div","eco-card eco-piece");
    const row=tag(offer,"div","eco-row");
    tag(row,"strong","",piece.name);
    if(home?.furniture.includes(piece.kind))tag(row,"span","eco-tag","배치 완료");
    else if(home){
      const buy=button(row,won(piece.price)+" 구매",()=>send({type:"homeFurnish",city,kind:piece.kind}));
      buy.setAttribute("aria-label",piece.name+" "+buy.textContent);
      buy.disabled=state.cash<piece.price;
    }
    else tag(row,"b","eco-muted",won(piece.price));
    tag(offer,"small","eco-muted",piece.detail);
  }
  const collection=Object.keys(state.homes).map(key=>properties[key].city);
  if(collection.length)tag(root,"small","eco-muted","내 집 · "+collection.join(" · ")+"   /   현재 짐칸 "+cargoCapacity(state)+"칸");
}
