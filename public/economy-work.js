import {cities,won} from "./economy.js";
import {jobTarget,localJobs} from "./economy-jobs.js";
import {residentProfile} from "./economy-residents.js";

function node(tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
}
function button(title,click,primary=false){
  const el=node("button",primary?"eco-primary":"",title);
  el.type="button";el.onclick=click;
  return el;
}
function row(...children){
  const el=node("div","eco-row");
  el.append(...children);
  return el;
}
function distance(from,to){
  return from?Math.hypot(from.x-to.x,from.y-to.y):Infinity;
}
const metres=n=>n>=1000?(n/1000).toFixed(1)+"km":Math.ceil(n)+"m";
const countdown=ms=>{
  const s=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
};
const symbols={
  latte:'<path d="M6 12h16l-1 11q0 3-7 3t-7-3z"/><path d="M22 14q9 0 3 6h-3M11 8q3-1 0-4m5 4q3-1 0-4" fill="none"/>',
  crepe:'<path d="M6 12q1-9 6-5 6-7 9 1 6-1 5 5L16 27z"/><path d="m7 12 14 5m4-4-14 5"/>',
  fishbun:'<path d="M5 16q7-14 17-3l6-4v14l-6-4Q12 29 5 16Z"/><path d="M11 15v1m5-4q4 4 0 8" fill="none"/>',
  ice:'<path d="M5 15h22Q16 35 5 15Zm3-3q0-6 5-5 4-5 7 1 4-1 4 4Zm4 14h8"/>',
  bread:'<path d="M6 20q0-6 10-6t10 6v3q-10 6-20 0zm3-8Q3 8 13 5q12-2 12 7M7 20q9 4 18 0"/>',
  lunch:'<rect x="5" y="8" width="22" height="16" rx="4"/><path d="M16 9v15m6-12v1m-2 6h3m-12-5v3"/>',
  cleanup:'<path d="M12 5h8v3l4 6v11H8V14l4-6zM9 15h14m-14 5h14"/>',
  leaf:'<path d="M8 23Q2 10 26 5q0 23-18 18zm-3 4 15-15"/>',
  market:'<path d="m5 10 11-5 11 5v12l-11 5-11-5zm0 0 11 5 11-5M16 15v11M11 8l11 4"/>',
  shore:'<path d="M5 13Q13 5 21 13l6-4v8l-6-4Q13 21 5 13Zm5-1v1M5 23q3 2 7 0t7 0 8 0"/>',
  leaflet:'<path d="M5 8l7-3 8 3 7-3v19l-7 3-8-3-7 3zM12 5v19m8-16v19"/>',
  heritage:'<path d="M4 24Q15 5 23 24Zm13-7q6-9 11 7h-5"/><path d="M11 12V5h7l-2 3h-5"/>'
};
function title(o){
  const strong=node("strong");
  strong.style.cssText="display:flex;align-items:center;gap:6px;min-width:0";
  const mark=node("span");
  mark.setAttribute("aria-hidden","true");
  mark.style.cssText="display:flex;flex:none";
  const ink=o.role?"#ffe0a5":"#83f1dc";
  mark.innerHTML='<svg viewBox="0 0 32 32" width="28" height="28" stroke="'+ink+'" fill="'+ink+'" fill-opacity=".22" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+symbols[o.id]+'</svg>';
  strong.append(mark,o.title);
  return strong;
}

function offerCard(o,{position,send,guide}){
  const card=node("section","eco-card"),home=o.stops[0];
  const dist=distance(position,home);
  card.append(row(title(o),node("span","eco-amount",won(o.pay))),
    node("p","eco-muted",o.stops.map(s=>s.name).join(" → ")),
    node("p","eco-note",o.role?o.role+" 주문 · "+o.seconds+"초 이내 배달 시 팁 최대 "+won(o.tip):
      o.stops.slice(1).map(s=>s.action).join(" · ")));
  const route=button("출발지"+(Number.isFinite(dist)?" "+metres(dist):""),()=>guide(home));
  route.setAttribute("aria-label",home.name+"까지 길 찾기");
  const accept=button("수락",()=>send({type:"jobAccept",id:o.id}),true);
  accept.setAttribute("aria-label",o.title+" 수락");
  card.append(row(route,accept));
  return card;
}

function activeCard(o,ctx){
  const {state,city,now,send,guide,position}=ctx,job=state.job;
  const card=node("section","eco-card");
  const target=jobTarget(state,city,now);
  const clock=node("span","eco-muted"),tip=node("p","eco-muted");
  clock.style.fontVariantNumeric="tabular-nums";
  card.append(row(node("span","eco-tag",cities[job.city]+" · "+(o.role?"배달":"아르바이트")),clock),
    row(title(o),node("span","eco-amount",won(o.pay))));
  if(o.role){
    const recipient=residentProfile(job.city,job.serial);
    card.append(node("p","eco-muted",recipient.job+" "+recipient.name+" 님의 주문"),tip);
  }
  for(const [index,step] of o.stops.entries()){
    const done=index<job.step,current=index===job.step;
    const item=row(node("span",current?"eco-tag":"eco-muted",done?"완료":(index+1)+" / "+o.stops.length),
      node(current?"strong":"span",current?"":"eco-muted",step.name+" · "+step.action));
    if(current)item.setAttribute("aria-current","step");
    card.append(item);
  }
  const stop=()=>send({type:"jobCancel",id:job.id,accepted:job.accepted,step:job.step});
  const actions=row(),cancel=button("일 취소",()=>{
    cancel.textContent="취소 확정";
    cancel.onclick=stop;
  });
  actions.append(cancel);
  const start=performance.now();
  const dist=target?distance(position,target):Infinity;
  let waiting=false;
  if(target){
    if(dist<=target.radius)waiting=true;
    else actions.append(button("길 찾기"+(Number.isFinite(dist)?" · "+metres(dist):""),()=>guide(target),true));
  }else card.append(node("p","eco-note",cities[job.city]+"에서 이어서 진행할 수 있어요."));
  card.append(actions);
  function tick(){
    const t=now+performance.now()-start;
    if(t>=job.until){
      clock.textContent="시간 종료";tip.hidden=true;
      actions.replaceChildren(button("일 마감",stop));
      return;
    }
    clock.textContent=(job.step?"완료까지 ":"시작까지 ")+countdown(job.until-t);
    if(o.role){
      const left=(job.started??t)+o.seconds*1000-t;
      const windowText=job.step?countdown(left)+" 안에":"수령 후 "+o.seconds+"초 이내";
      tip.textContent=job.step&&left<0?"팁 시간 종료 · 기본 배달료는 그대로 받아요.":windowText+" 배달 시 팁 최대 "+won(o.tip);
    }
    if(waiting){
      const next=jobTarget(state,city,t);
      if(next?.command){
        actions.append(button(next.action,()=>send(next.command),true));
        waiting=false;
      }else clock.textContent="작업 준비 "+countdown(job.ready-t);
    }
    setTimeout(()=>{if(card.isConnected&&!card.closest("dialog:not([open])"))tick();},1000);
  }
  tick();
  return card;
}

export function renderWork(container,ctx){
  const {state,city,now}=ctx,job=state.job;
  if(city==="daegu"){
    const active=state.driverJob?.until>now;
    container.append(button(active?"운전 수첩 · 운행 중":"운전 수첩 · 차고와 운전 일거리",()=>{
      container.closest("dialog")?.close();
      document.dispatchEvent(new Event("yuram-driver"));
    },true));
    if(active)return;
  }
  const ongoing=job&&localJobs[job.city]?.find(o=>o.id===job.id);
  if(ongoing&&job.until>now){
    container.append(activeCard(ongoing,ctx));
    return;
  }
  if(job)container.append(node("p","eco-note","이전 일의 제한 시간이 지났어요. 새 일을 맡아 보세요."));
  container.append(node("p","eco-muted","수락 후 10분 안에 출발지로 가세요. 첫 작업을 마치면 배달은 3분, 아르바이트는 5분 동안 진행할 수 있어요."));
  const offers=localJobs[city]??[];
  for(const delivery of [true,false]){
    const list=node("div","eco-grid");
    for(const o of offers)if(Boolean(o.role)===delivery)list.append(offerCard(o,ctx));
    container.append(node("h3","",delivery?"음식 배달":"동네 아르바이트"),list);
  }
}
