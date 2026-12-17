import {cargoCapacity,cargoCount,cargoValue,furnishings,homeSites,properties,quote,quotePeriod,shelfMinutes,specialties,styles} from "./economy-trade.js";
import {won} from "./economy.js";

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

// Single cutaway room. Its window and palette follow the city and the saved decor.
const palettes={
  sea:["#9ccfcd","#4a989d","#24576c","#58a7ac","#edf7dd"],
  indigo:["#abaed4","#737bad","#344974","#59658e","#e8d8fb"],
  clay:["#f3c4a3","#cd8164","#975047","#ce785a","#fff2c6"]
};
const outlook={
  seoul:'<path fill="#798da7" d="M182 102Q251 36 311 86Q375 52 417 84V138H182Z"/><path fill="#f9f2e2" d="M251 85l3-38h3l4 38z"/><path stroke="#f1ebe0" stroke-width="2" d="M256 49V26"/><path fill="#d17159" d="M254 24h4v7h-4zm-6 16h16v7h-16z"/><path fill="#354f79" d="M182 121V96h16V84h12V111h9V92h23V107h19V91h19V116h16V88h9v15h8V80h15V65h12v36h18V89h16v15h4V78h19V91h21v48H182Z"/><path stroke="#ffd585" stroke-dasharray="3 4" stroke-width="2" d="M201 89v25m25-15v12m7-12v12m76-1v8m26-43v24m-14-14v17m64-18v17m7-17v17"/>',
  pohang:'<path fill="#6eb1c9" d="M180 84h242v56H180Z"/><path fill="#4d94ab" d="M186 83q39-26 98 2h-98zm155 1q23-12 77-14v17z"/><path stroke="#e5faff" stroke-linecap="round" stroke-width="2" d="M208 95h18m10 7h16m63 7h30m-16-15h18m12 6h10m-93-13h12"/><path fill="#fffbe6" d="M254 92h21V58zm24-30v30h14z"/><path fill="#bb5840" d="M248 95h49l-7 6h-35z"/><path stroke="#496482" stroke-width="1.8" fill="none" d="M237 51q6-4 10 2 3-6 8-4m62 11q5-4 8 1 4-5 9-3"/>',
  gyeongju:'<path fill="#91af98" d="M182 76q32-36 99-7 30-19 63-6 53-21 78 6v70H182Z"/><path fill="#517d73" d="M183 104q51-56 118-8 31-26 62-17 20-17 54-15v72H183z"/><path fill="#d1b58c" d="M239 104q11-24 8-42h16q-4 21 9 42z"/><path stroke="#a17856" stroke-width="2" d="M246 70h17m-18 9h20m-20 9h21"/><path stroke="#714e38" stroke-width="5" d="M244 61h22m-11 17v8"/><path fill="#ac6249" d="M314 94h73v29h-73z"/><path fill="#305478" d="M296 94q23-5 32-18h42q12 14 36 15l-14 8h-83z"/><path stroke="#f0d284" stroke-width="3" d="M325 100v13m26-13v13m24-13v13"/><path fill="#365c58" d="M179 116q34-24 82-11 43-8 71 8 48-17 89 1v21H179Z"/>'
};
function scene(parent,city,style,equipped){
  const [wall,side,deep,fabric,light]=palettes[style];
  const view=tag(parent,"div","eco-room");
  view.setAttribute("role","img");
  const contents=furnishings.filter(f=>equipped.includes(f.kind)).map(f=>f.name);
  view.setAttribute("aria-label",[properties[city].name+" 내부",...contents].join(" · "));
  const cabinet=equipped.includes("cabinet"),cooler=equipped.includes("cooler");
  const plant=equipped.includes("plant"),rug=equipped.includes("rug");
  const parts=[
    '<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
    '<defs><linearGradient id="room-sky" x2="0" y2="1"><stop stop-color="#6caced"/><stop offset=".7" stop-color="#fff0c4"/><stop offset="1" stop-color="#ffa678"/></linearGradient>',
    '<linearGradient id="room-sun" x2="0" y2="1"><stop stop-color="#fff0be" stop-opacity=".49"/><stop offset="1" stop-color="#ffe8bd" stop-opacity="0"/></linearGradient></defs>',
    '<path fill="'+wall+'" d="M0 0h600v189H0z"/>',
    '<path fill="'+side+'" d="M0 0h600l-39 12H39zm0 0 34 8v178l-34 53zm600 0-34 8v178l34 53z"/>',
    '<path fill="#865637" d="M34 176h532v13H34z"/>',
    '<path fill="#d7a674" d="M0 234l34-46h532l34 46v26H0z"/>',
    '<path stroke="#be8656" stroke-width="2" d="M22 204h557M7 224h586M0 249h600M84 188l-63 72m126-72-48 72m110-72-30 72m93-72-11 72m72-72 9 72m54-72 29 72m33-72 49 72m14-72 62 72"/>',
    '<path fill="#563627" fill-opacity=".18" d="M0 0h600v21H0zm0 0h42v189l-42 57z"/>',
    '<rect x="169" y="21" width="262" height="119" rx="5" fill="#5a493f" opacity=".24"/>',
    '<path fill="#7a4f3c" d="M174 19h252v116H174z"/><path fill="url(#room-sky)" d="M182 26h236v99H182z"/>',
    '<circle cx="357" cy="54" r="14" fill="#fff4c0"/><path fill="#fff0d9" opacity=".8" d="M303 46q7-8 12-6 6-10 14-2 10-1 13 8zm-85 7q6-5 11-4 2-5 8-4l7 8z"/>',
    outlook[city],
    '<path stroke="#915938" stroke-width="4" d="M298 23v102"/>',
    '<path fill="#efc99e" d="M162 123h276v9H162z"/><path fill="#835036" d="M162 132h276v6H162z"/>',
    '<path fill="#fff4df" d="M158 14h49q-2 37-25 70l12 53h-31zm284 0h-49q2 37 25 70l-12 53h31z"/>',
    '<path fill="#dcc9b6" d="m171 18 3 69 8-69zm19 0-10 65 23-65zm239 0-3 69-8-69zm-19 0 11 65-24-65z"/>',
    '<path stroke="#6b433b" stroke-width="5" d="M146 14h308m-295 71h27m228 0h27"/>',
    '<path fill="#fff5c5" opacity=".22" d="M219 138 126 260h198l75-122Z"/>',
    '<path fill="url(#room-sun)" d="M164 138h270l59 122H128z"/>'
  ];
  if(rug)parts.push(
    '<path fill="'+deep+'" d="M172 203h256l55 49H117z"/>',
    '<path fill="none" stroke="'+light+'" stroke-width="3" d="M189 207h222l47 40H142z"/>',
    '<path fill="'+light+'" d="m300 219 72 12-72 12-72-12zm-97 5 20 7-20 7-20-7zm194 0 20 7-20 7-20-7z"/>',
    '<path fill="'+side+'" d="m300 225 39 6-39 6-39-6z"/>'
  );
  if(cabinet)parts.push(
    '<path fill="#352d2b" opacity=".23" d="M41 47h96v149H41z"/>',
    '<rect x="49" y="37" width="87" height="158" rx="3" fill="#9c623f"/>',
    '<path fill="#754936" d="M56 44h73v79H56z"/>',
    '<path fill="#e2aa75" d="M45 32h94v8H45zm9 46h77v5H54zm0 44h77v5H54zm2 9h73v22H56zm0 25h73v22H56z"/>',
    '<path fill="#67412c" d="M58 194v7h8v-7zm61 0v7h8v-7zm-31-54h11v4H88zm0 24h11v4H88z"/>',
    '<path fill="#d2dedc" d="M60 52h7v26h-7zm21 3h9v23h-9z"/><path fill="#cf7658" d="M68 49h11v29H68z"/>',
    '<path fill="#a0c6a4" d="m92 54 8-3 9 24-8 3z"/><rect x="63" y="98" width="57" height="22" rx="3" fill="#c59255"/><path fill="#f7dd9a" d="M87 97h9v24h-9z"/>'
  );
  if(cooler)parts.push(
    '<ellipse fill="#392128" opacity=".22" cx="505" cy="197" rx="48" ry="11"/>',
    '<rect x="467" y="70" width="80" height="128" rx="12" fill="'+deep+'"/>',
    '<rect x="473" y="70" width="75" height="123" rx="11" fill="#fbf7de"/>',
    '<path stroke="'+deep+'" stroke-width="3" d="M473 116h75M483 96v12m0 18v21"/>',
    '<path fill="#dc8758" d="m511 82 22 3-3 16-21-3z"/><circle cx="528" cy="87" r="3" fill="#fbdf91"/>'
  );
  parts.push(
    '<ellipse fill="#381e20" opacity=".25" cx="301" cy="212" rx="137" ry="16"/>',
    '<path fill="#673d30" d="M195 202h12v16h-12zm196 0h12v16h-12z"/>',
    '<rect x="188" y="129" width="224" height="76" rx="15" fill="'+deep+'"/>',
    '<rect x="194" y="129" width="104" height="59" rx="11" fill="'+fabric+'"/><rect x="301" y="129" width="104" height="59" rx="11" fill="'+fabric+'"/>',
    '<rect x="179" y="169" width="240" height="38" rx="10" fill="'+deep+'"/><rect x="197" y="166" width="206" height="23" rx="10" fill="'+side+'"/>',
    '<path stroke="'+deep+'" stroke-width="2" d="M300 171v18"/>',
    '<rect x="173" y="154" width="29" height="51" rx="10" fill="'+fabric+'"/><rect x="398" y="154" width="29" height="51" rx="10" fill="'+fabric+'"/>',
    '<rect transform="rotate(-15 231 157)" x="211" y="139" width="40" height="34" rx="6" fill="'+light+'"/>',
    '<rect transform="rotate(12 370 157)" x="348" y="143" width="42" height="31" rx="6" fill="#edac59"/>',
    '<path stroke="#965742" stroke-width="2" d="m363 144-6 26m15-24-6 26m15-24-6 26"/>',
    '<path stroke="#634739" stroke-width="3" d="M456 0v51"/><circle fill="#fff4c2" cx="456" cy="56" r="11"/>',
    '<path fill="#bd6743" d="M429 58q14-37 27-28 14-9 27 28z"/><path fill="#fed989" d="M429 58h54v4h-54z"/>'
  );
  if(plant)parts.push(
    '<ellipse fill="#432c2a" opacity=".22" cx="145" cy="217" rx="25" ry="6"/>',
    '<path fill="none" stroke="#437548" stroke-width="3" d="M145 194q-1-42-20-57m19 54q6-39 22-56m-23 58q6-51 1-68"/>',
    '<path fill="#466b44" d="M136 158q-35 11-36-32 32-4 36 32zm18-2q1-43 29-27-6 31-29 27z"/>',
    '<path fill="#77a657" d="M144 142q-25-36 6-44 18 32-6 44zm4 37q4-22 30-14-5 19-30 14zm-7-4q-20 6-29-9 21-10 29 9z"/>',
    '<path fill="#bd7148" d="M126 185h38l-5 32h-28z"/><rect fill="#ec9c63" x="123" y="182" width="44" height="8" rx="3"/>'
  );
  view.innerHTML=parts.join("")+"</svg>";
}

export function renderHome(container,{state,city,send,position,guide,visitHome}){
  const root=tag(container,"div","eco-property");
  const site=properties[city],home=state.homes[city];
  const label=home?"내 집":"매물";
  heading(root,site.name,site.city+" · "+label);
  const point=homeSites[city],dist=position&&Math.hypot(point.x-position.x,point.y-position.y);
  const distance=!Number.isFinite(dist)?"":dist>=1000?" · "+(dist/1000).toFixed(1)+"km":" · "+Math.round(dist)+"m";
  const access=tag(root,"div","eco-row");
  tag(access,"span","eco-muted",site.address+distance);
  const route=tag(access,"div","eco-home-route");
  if(guide)button(route,"집 길 찾기",()=>guide(point));
  if(home&&visitHome)button(route,"집 앞으로 이동",()=>visitHome(point),true);
  const preview=tag(root,"div","eco-property-preview");
  const controls=tag(root,"div","eco-row");
  if(!home){
    scene(preview,city,site.style,[]);
    tag(controls,"strong","eco-amount",won(site.price));
    const sample=button(controls,"가구 미리 보기",()=>{
      const on=sample.getAttribute("aria-pressed")!=="true";
      sample.setAttribute("aria-pressed",String(on));
      sample.textContent=on?"기본 모습":"가구 미리 보기";
      preview.replaceChildren();
      scene(preview,city,site.style,on?furnishings.map(f=>f.kind):[]);
    });
    sample.setAttribute("aria-pressed","false");
    const info=tag(root,"div","eco-note","집 한 채마다 모든 도시에서 짐칸이 한 칸 늘어요. 가구는 입주 후 따로 구입할 수 있어요.");
    const purchase=button(root,"이 집 구입하기",()=>{
      const confirm=tag(root,"div","eco-purchase");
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
    const description=info.textContent;
    if(state.cash<site.price){
      purchase.disabled=true;
      purchase.textContent="구입까지 "+won(site.price-state.cash)+" 더 필요해요";
    }
  }else{
    scene(preview,city,home.style,home.furniture);
    tag(controls,"strong","","색상");
    const palette=tag(controls,"div","eco-palette");
    for(const [style,text] of Object.entries(styles)){
      const pick=button(palette,text,()=>send({type:"homeStyle",style,city}));
      const swatch=tag(pick,"i");
      swatch.style.backgroundColor=palettes[style][0];
      pick.setAttribute("aria-pressed",String(style===home.style));
      pick.disabled=style===home.style;
    }
  }
  heading(root,"가구",home?home.furniture.length+" / "+furnishings.length:"별도 구매");
  const pieces=tag(root,"div","eco-market-grid");
  for(const piece of furnishings){
    const card=tag(pieces,"div","eco-card eco-piece");
    const top=tag(card,"div","eco-row");
    tag(top,"strong","",piece.name);
    if(home?.furniture.includes(piece.kind))tag(top,"span","eco-tag","배치 완료");
    else if(home){
      const buy=button(top,won(piece.price)+" 구매",()=>send({type:"homeFurnish",city,kind:piece.kind}));
      buy.setAttribute("aria-label",piece.name+" "+buy.textContent);
      buy.disabled=state.cash<piece.price;
    }
    else tag(top,"b","eco-muted",won(piece.price));
    tag(card,"small","eco-muted",piece.detail);
  }
  const collection=Object.keys(state.homes).map(key=>properties[key].city);
  if(collection.length)tag(root,"small","eco-muted","내 집 · "+collection.join(" · ")+"   /   현재 짐칸 "+cargoCapacity(state)+"칸");
}
