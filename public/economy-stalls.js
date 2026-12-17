import {cities,won} from "./economy.js";
import {STALL_SITES,STALL_COST,SHOP_COST,UNIT_COST,STALL_PRICES,residentStatus,
  staffSerial,stallCapacity,serviceFee,stallDistance,stallReach} from "./economy-residents.js";

function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}
function row(...contents){
  const line=el("div","eco-row");line.append(...contents);return line;
}
function button(label,click,primary=false){
  const b=el("button",primary?"eco-primary":"",label);
  b.type="button";b.onclick=click;
  return b;
}
const time=at=>new Date(at).toLocaleTimeString("ko-KR",{hour12:false,hour:"2-digit",minute:"2-digit",second:"2-digit"});
const amount=n=>el("span","eco-amount",won(n));
const note=msg=>el("p","eco-muted",msg);

function counter(ctx,site,stall){
  const {state,city,send,guide}=ctx;
  const card=el("section","eco-card");
  const header=row(el("strong","",site.name+" · "+site.food));
  const distance=stallDistance(site,ctx.position),near=distance<=stallReach;
  if(guide&&!near)header.append(button("매장 길 찾기",()=>guide(site)));
  card.append(header);
  if(!near&&Number.isFinite(distance)){
    const metres=distance>=1000?(distance/1000).toFixed(1)+"km":Math.ceil(distance)+"m";
    card.append(note("매장까지 "+metres+" · "+stallReach+"m 안에서 직접 판매할 수 있어요."));
  }
  if(!stall){
    card.append(note("재료 6개가 포함된 내 노점을 열어요. 직접 판매하면 팁을 받고, 자리를 비우면 직원이 대신 팔아요."),
      button("노점 열기 · "+won(STALL_COST),()=>send({type:"stallOpen"}),true));
    if(state.cash<STALL_COST)card.append(note("지갑에 "+won(STALL_COST-state.cash)+"이 더 필요해요."));
    return card;
  }
  card.append(row(el("span","eco-tag",(stall.shop?"정식 점포":"노점")+" · "+(stall.open?"영업 중":"휴업 중")),
    el("strong","","재고 "+stall.stock+" / "+stallCapacity(stall))));
  const order=stall.order;
  if(!stall.open)card.append(note("다시 열면 남은 주문부터 이어서 판매해요."));
  else if(!stall.stock)card.append(note("오늘 준비한 재료를 다 썼어요. 아래에서 재료를 채워 주세요."));
  else if(order){
    const p=residentStatus(state,city,order.serial,ctx.now);
    card.append(row(el("strong","",p.name+" 님 · "+p.job),amount(order.price)),
      note("지갑 "+won(p.cash)+" · 좋아하는 간식은 "+p.favorite));
    if(near)card.append(button("직접 건네기"+(order.tip?" · 팁 +"+won(order.tip):""),()=>send({type:"stallServe",order:order.at}),true));
    else card.append(el("span","eco-tag","직원에게 맡김"));
    card.append(note(time(order.until)+"에 직원이 대신 판매해요."));
  }else{
    card.append(row(note(time(stall.next)+" 이후 다음 주문"),button("주문 확인",()=>send({type:"read"}))));
  }
  return card;
}

function manage(ctx,stall){
  const {send}=ctx;
  const card=el("section","eco-card");
  const count=Math.min(6,stallCapacity(stall)-stall.stock);
  const refill=button(count?"재료 "+count+"개 · "+won(UNIT_COST*count):"재료 가득",()=>send({type:"stallStock"}),!stall.stock);
  refill.disabled=!count;
  const prices=row();
  for(const price of STALL_PRICES){
    const chosen=stall.price===price;
    const b=button(won(price),()=>send({type:"stallPrice",price}),chosen);
    b.setAttribute("aria-pressed",String(chosen));b.disabled=chosen;prices.append(b);
  }
  card.append(row(el("strong","","다음 주문 판매가"),
    button(stall.open?"영업 중지":"영업 재개",()=>send({type:"stallToggle"}))),prices,
    note("가격이 낮을수록 손님이 자주 와요. 재료비는 개당 "+won(UNIT_COST)+"이에요."),refill);
  if(!stall.shop){
    const buy=button("점포 매입 · "+won(SHOP_COST),()=>{
      buy.textContent=won(SHOP_COST)+"에 매입 확정";
      buy.onclick=()=>send({type:"stallUpgrade"});
    });
    card.append(note("점포를 사면 재고가 28개까지 늘고, 위탁 판매 시간이 45초에서 25초로 줄어요. 건당 직원 급여도 150원으로 낮아져요."),buy);
  }
  return card;
}

function accounts(ctx,stall){
  const card=el("section","eco-card eco-ledger"),staff=residentStatus(ctx.state,ctx.city,staffSerial(ctx.city),ctx.now);
  const profit=stall.revenue-stall.wages-stall.sold*UNIT_COST;
  card.append(row(el("strong","","누적 판매 "+stall.sold+"개"),amount(stall.revenue)),
    row(note("판매 이익 · 재료비와 급여 제외"),amount(profit)),
    note("위탁 직원 "+staff.name+" 님 · 건당 "+won(serviceFee(stall))+" · 받은 급여 "+won(stall.wages)));
  for(const sale of stall.history){
    const buyer=residentStatus(ctx.state,ctx.city,sale.serial,ctx.now);
    const info=el("div");
    info.append(el("strong","",buyer.name+" · "+(sale.fee?"위탁":"직접")),
      el("small","eco-muted",time(sale.at)+" · 지갑 "+won(buyer.cash)));
    card.append(row(info,amount(sale.paid)));
  }
  return card;
}

// Keep the visible group stable across the wallet's timed refreshes.
const pages=new Map();
function residents({city,state,now},site){
  const card=el("section","eco-card"),group=4;
  const page=pages.get(city)??0,last=Math.ceil(site.count/group)-1;
  function change(n){
    pages.set(city,n);
    card.replaceWith(residents({city,state,now},site));
  }
  const back=button("이전",()=>change(page-1)),next=button("다음",()=>change(page+1));
  back.disabled=page===0;next.disabled=page===last;
  card.append(row(el("strong","",cities[city]+" 주민 지갑"),el("span","eco-tag",site.count+"명")),
    note("주민들은 4분마다 급여를 받아요. 식비와 교통비, 주거비를 남겨 두고 내 가게에 들르거나 배달 팁을 줘요."));
  for(let i=page*group;i<Math.min((page+1)*group,site.count);i++){
    const p=residentStatus(state,city,i,now);
    card.append(row(el("strong","",p.name+" · "+p.job),amount(p.cash)),
      el("small","eco-muted",time(p.at)+" · "+p.activity+" "+(p.change>0?"+":"")+won(p.change)));
  }
  card.append(row(back,el("small","eco-muted",page+1+" / "+(last+1)),next));
  return card;
}

export function renderStalls(container,ctx){
  const {state,city}=ctx,site=STALL_SITES[city],stall=state.stalls[city];
  const grid=el("div","eco-grid");
  grid.append(counter(ctx,site,stall));
  if(stall)grid.append(manage(ctx,stall),accounts(ctx,stall));
  grid.append(residents(ctx,site));
  container.append(grid);
}
