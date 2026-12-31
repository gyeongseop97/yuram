import {mountainZone} from "./palgong.js";
import {carRentals,carSpec} from "./daegu-car.js";
import {thumbnail} from "./daegu-car-choice.js";
import {paints,rims,tunePrice,listPrice,nearbyGarage} from "./drive-garage.js";
import {contract,duties,assignedCars,jobClock,convoyRoute,sameConvoy} from "./drive-contracts.js";
import {daeguPoint,inDaeguSpace} from "./region-coordinates.js";
import {won} from "./economy.js";

const $=id=>document.getElementById(id);
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const metres=n=>n>999?(n/1000).toFixed(1)+" km":Math.ceil(n)+" m";
const hex=n=>"#"+n.toString(16).padStart(6,"0");
function el(tag,cls,text){
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(text!=null)e.textContent=text;
  return e;
}
function row(...children){
  const r=el("div","dc-row");r.append(...children);return r;
}
function button(text,handler,cls=""){
  const b=el("button",cls,text);b.type="button";b.onclick=handler;return b;
}
function activity(id,handler){
  const b=button("",()=>{if(!b.hidden)handler();},"primary activity-button");b.id=id;b.hidden=true;
  $("context-actions").append(b);
  return label=>{
    b.hidden=!label;
    if(label&&b.dataset.label!==label)b.textContent=b.dataset.label=label;
  };
}

export function createDriveClub({me,people,economy,daeguCar,gameTime,session,toast,focusGame,resetInput,wakeSync,route,navigate}){
  const dialog=el("dialog");dialog.id="drive-club";dialog.setAttribute("aria-label","운전 수첩");
  const balance=el("small"),close=button("×",()=>dialog.close(),"dc-close"),tabs=el("nav"),body=el("div","dc-page");
  close.setAttribute("aria-label","닫기");
  dialog.append(row(el("h2","","운전 수첩"),balance,close),tabs,body);
  dialog.onclose=focusGame;
  document.body.append(dialog);
  let page="garage",style,busy=false,last=0,lastLeader=0,received=0,roster="";
  const readings=new Map();
  const job=()=>jobClock(economy.state(),gameTime());
  const driver=()=>daeguCar.driving()&&!me.daeguRide.driver;
  const stopped=()=>Math.hypot(me.vx??0,me.vy??0)<=.4;
  const mine=()=>session()?.id;
  const members=()=>me.convoy?[...people.values()].filter(p=>inDaeguSpace(p.avatar)&&sameConvoy(me.convoy,p.avatar.convoy)):[];
  function go(site){
    dialog.close();navigate(site);
  }
  function open(next){
    if(!session())return;
    if(driver()&&!stopped()){toast("차를 세우고 운전 수첩을 열어 주세요.");return;}
    if($("car-controls"))$("car-controls").hidden=true;
    resetInput();page=next??(job()?"work":driver()?"club":"garage");
    if(!dialog.open)dialog.showModal();
    setStyle(me.autoStyle?.model??me.daeguRide?.model??"sedan");
    render();
    if(!economy.state())void economy.send({type:"read"}).then(()=>render());
  }
  document.addEventListener("yuram-driver",()=>open("work"));
  $("car-extras")?.append(button("운전 수첩",()=>open(),"dc-launch"));
  const taskAction=activity("daegu-drive-task",()=>void checkIn());
  const garageAction=activity("daegu-garage",()=>open());
  const tracker=button("",()=>open("work"));tracker.id="drive-order";tracker.dataset.nativeTouch="";tracker.hidden=true;
  $("work-tracker").after(tracker);

  function setStyle(model){
    style={...(economy.state()?.garage?.[model]??{model,paint:{sedan:1,suv:0,sport:3,box:2,coupe:7,mini:5,gt:8,cross:9,evy:1,peak:2,wagon:5,retro:4,bmw:0,g80:2,trek:13,shuttle:5,rally:0,apex:7}[model],rim:0})};
  }
  async function exchange(cmd,done){
    if(busy)return;
    busy=true;dialog.setAttribute("aria-busy","true");
    const visit=session();
    try{
      if(await economy.send(cmd)&&visit===session()){
        done?.();wakeSync();
      }
    }finally{
      busy=false;dialog.removeAttribute("aria-busy");render();
    }
  }
  function garage(state){
    const owned=state.garage?.[style.model],charge=owned?tunePrice(owned,style):listPrice[style.model];
    const lot=nearbyGarage(me),choices=el("div","dc-models");
    for(const model of Object.keys(listPrice)){
      const selected=style.model===model;
      const option=selected?style:state.garage?.[model];
      const b=button("",()=>{setStyle(model);render();});
      b.innerHTML=thumbnail(model,option&&hex(paints[option.paint][1]),option?.rim);
      b.setAttribute("aria-pressed",selected);
      b.append(el("strong","",carSpec(model).name),el("small","",state.garage?.[model]?"보유 중":won(listPrice[model])));
      choices.append(b);
    }
    const colours=el("div","dc-colours"),rimsRow=el("div","dc-rims");
    paints.forEach(([name,tint],paint)=>{
      const b=button("",()=>{style.paint=paint;render();});
      b.style.setProperty("--paint",hex(tint));b.title=name;b.setAttribute("aria-label",name);
      b.setAttribute("aria-pressed",paint===style.paint);
      colours.append(b);
    });
    rims.forEach((name,rim)=>{
      const b=button(name,()=>{style.rim=rim;render();});
      b.setAttribute("aria-pressed",rim===style.rim);rimsRow.append(b);
    });
    body.append(choices,row(el("strong","","도색"),el("small","",paints[style.paint][0])),colours,el("strong","","휠 · 타이어 세트"),rimsRow);
    body.append(el("p","",style.rim===3?"트랙 타이어 · 마른 노면에서 접지력 +4.5%, 빗길에서는 최대 −9%":style.rim===4?"레인 타이어 · 빗길에서 접지력 최대 +10%, 마른 노면에서 −1.4%":"사계절 타이어 · 균형 잡힌 가속과 제동"));
    if(!lot||me.daeguRide){
      body.append(el("p","","모든 렌터카 지점에서 내려서 구입하거나 꾸밀 수 있어요."));
      if(!lot){
        const target=carRentals.reduce((a,b)=>distance(a.access,me)<distance(b.access,me)?a:b);
        body.append(button("가까운 차고 · "+target.name,()=>go({...target.access,name:target.name,exact:true})));
      }
      return;
    }
    if(charge){
      const buy=button((owned?"변경 저장":"차량 구입")+" · "+won(charge),()=>{
        void exchange({type:owned?"garageTune":"garageBuy",...style},()=>{
          if(me.autoStyle?.model===style.model)me.autoStyle={...economy.state().garage[style.model]};
        });
      },"dc-primary");
      buy.disabled=charge>state.cash;
      body.append(buy,el("p","",buy.disabled?"지갑에 "+won(charge-state.cash)+"이 더 필요해요.":owned?"도색 1,800원 · 휠 2,500원":"첫 도색과 휠은 차량 가격에 포함돼요."));
    }else if(me.parkedCar){
      body.append(el("p","","현재 차를 반납하거나 차고에 보관한 뒤 꺼내세요."));
    }else{
      body.append(button("차고에서 꺼내기",()=>{
        dialog.close();
        if(!daeguCar.issueCar({...lot,model:owned.model},owned))toast("차고 앞에서 다시 시도하세요.");
        else toast(carSpec(owned.model).name+" 준비 완료 · 차 옆에서 타세요.");
      },"dc-primary"));
    }
  }

  function needCompanyCar(active){
    return assignedCars[active.id]&&me.assignedDrive!==active.accepted;
  }
  function publishJob(active){
    if(active){
      if(me.driveDuty?.id===active.id&&me.driveDuty.step===active.step)return;
      me.driveDuty={id:active.id,step:active.step};
    }else if(me.driveDuty)delete me.driveDuty;
    else return;
    wakeSync();
  }
  function target(active){
    const point=contract(active.id).stops[active.step];
    return needCompanyCar(active)?{...point,...daeguPoint(assignedCars[active.id]),name:contract(active.id).stops[0].name}:point;
  }
  async function checkIn(){
    const active=job();if(!active||busy)return;
    if(needCompanyCar(active)){
      if(driver()||me.parkedCar){
        toast("지금 차를 먼저 반납하거나 차고에 보관하세요.");return;
      }
      const pose=assignedCars[active.id];
      dialog.close();
      if(daeguCar.issueCar(pose,null,active.accepted)){
        toast("차량이 준비됐어요. 운전석에 타세요.");
        if(active.step)go(target(active));
      }else toast("배차 지점에 더 가까이 가세요.");
      return;
    }
    if(!driver()||!stopped()){toast("운전석에 앉아 정차해 주세요.");return;}
    const {accepted,id,step}=active;
    if(gameTime()<active.ready){toast("다음 정차까지 "+Math.ceil((active.ready-gameTime())/1000)+"초 남았어요.");return;}
    wakeSync();
    await exchange({type:"driveStep",id,accepted,step},()=>{
      const next=job();publishJob(next);
      if(next)go(target(next));
      else{
        if(me.assignedDrive===accepted)daeguCar.finishDuty();
        dialog.close();
      }
    });
  }
  function work(state){
    const active=job();
    if(!active){
      if(state.job?.until>gameTime()){
        body.append(el("p","","지갑의 진행 중인 일거리를 먼저 마치거나 취소하세요."));return;
      }
      for(const o of duties){
        const box=el("section","dc-job"),assigned=!!assignedCars[o.id];
        const accept=button("맡기",()=>{
          if(assigned&&(driver()||me.parkedCar)){toast("이 일은 지정 차량이 필요해요. 기존 차량을 먼저 반납하세요.");return;}
          void exchange({type:"driveTake",id:o.id},()=>{
            const current=job();publishJob(current);if(current)go(target(current));
          });
        },"dc-primary");
        box.append(row(el("strong","",o.title),el("b","",won(o.pay)),accept),el("p","",o.description));
        body.append(box);
      }
      return;
    }
    const o=contract(active.id),dest=target(active),take=needCompanyCar(active);
    body.append(row(el("h3","",o.title),el("b","",won(o.pay))),el("p","",o.description));
    for(const [i,s] of o.stops.entries()){
      body.append(el("div","dc-stop"+(i===active.step?" dc-current":""),(i<active.step?"✓ ":String(i+1)+"  ")+s.name+" · "+s.action));
    }
    const actions=row(button("경로 안내",()=>go(dest),"dc-primary"));
    if(distance(me,dest)<=(take?6:dest.radius)){
      if(take||driver())actions.append(button(take?"지정 차량 꺼내기":dest.action,()=>void checkIn(),"dc-primary"));
    }
    const cancel=button("운행 취소",()=>void exchange({type:"driveDrop",id:active.id,accepted:active.accepted},()=>{
      if(me.assignedDrive===active.accepted)daeguCar.finishDuty();
      publishJob(null);dialog.close();
    }));
    actions.append(cancel);
    body.append(el("p","",metres(distance(me,dest))+" · "+Math.ceil((active.until-gameTime())/60000)+"분 남음"+
      (take?" · 걸어서 배차 지점에 가세요.":!driver()?" · 내 차나 렌터카가 필요해요.":" · 정차 후 진행하세요.")),actions);
  }

  function clubSignature(){
    const c=me.convoy;
    let token=c?c.leader+":"+c.start:"";
    for(const p of people.values()){
      const team=p.avatar?.convoy;
      if(!team||!inDaeguSpace(p.avatar))continue;
      if(c?sameConvoy(c,team):team.leader===p.id)token+="|"+p.id+":"+team.start+":"+(team.to?.sent??0)+":"+(team.result?.ms??0)+":"+(team.race?.at??0);
    }
    return token;
  }
  function club(){
    roster=clubSignature();readings.clear();
    const c=me.convoy;
    if(!c){
      body.append(el("h3","","함께 달리기"),el("p","","같은 방에 있는 친구들과 목적지를 공유하고 지도에서 서로의 위치를 확인해 보세요."));
      body.append(button("동호회 만들기",()=>{
        me.convoy={leader:mine(),start:Math.floor(gameTime())};wakeSync();render();
      },"dc-primary"));
      const groups=[...people.values()].filter(p=>p.avatar.convoy?.leader===p.id&&inDaeguSpace(p.avatar));
      body.append(el("strong","","함께할 동호회"));
      if(!groups.length)body.append(el("p","","아직 같은 방에서 모집 중인 동호회가 없어요."));
      for(const p of groups){
        const {leader,start,to}=p.avatar.convoy;
        body.append(row(el("span","",p.nickname+" · "+(to?.name??"목적지 미정")),button("참가",()=>{
          if(!sameConvoy(people.get(leader)?.avatar.convoy,{leader,start})){render();return;}
          me.convoy={leader,start};received=lastLeader=0;wakeSync();dialog.close();toast(p.nickname+" 님과 함께 달려요.");
        })));
      }
      body.append(button("목록 새로고침",render));
      return;
    }
    const leading=c.leader===mine(),team=members(),aim=leading?c.to:people.get(c.leader)?.avatar.convoy?.to;
    body.append(row(el("h3","","동호회 · "+(team.length+1)+"명"),button(leading?"해산":"나가기",()=>{
      delete me.convoy;received=lastLeader=0;wakeSync();render();
    })));
    if(leading){
      const point=route();
      body.append(el("p","","지도에서 목적지를 찍은 뒤 여기서 공유하세요. 각자 현재 위치에서 출발하는 경로가 표시돼요."));
      const share=button(point?"공유 · "+point.name:"지도에서 먼저 목적지를 선택하세요",()=>{
        delete c.race;delete c.result;c.to=convoyRoute(point,gameTime());wakeSync();go({...c.to,exact:true});toast("동호회에 목적지를 공유했어요.");
      },"dc-primary");
      share.disabled=!point||!inDaeguSpace(point);body.append(share);
    }
    if(leading&&aim){
      const race=button("자유 레이스 · 10초 후 출발",()=>{
        if(!driver()||!stopped()||job()){toast("일거리를 마치고 운전석에서 정차해 주세요.");return;}
        if(distance(me,aim)<180){toast("180m 이상 떨어진 목적지를 골라 주세요.");return;}
        c.race={x:me.x,y:me.y,at:Math.floor(gameTime())+10000};
        delete c.result;c.to={...aim,sent:Math.floor(gameTime())};
        wakeSync();go({...aim,exact:true});
      });
      body.append(el("p","","출발 전 리더 차량에서 30m 이내에 정차하세요. 목적지 22m 안에 먼저 도착하면 승리해요."),race);
      if(c.race)body.append(button("레이스 종료",()=>{delete c.race;wakeSync();render();}));
    }
    const run=leading?c.race:people.get(c.leader)?.avatar.convoy?.race;
    if(run){
      const results=[{nickname:"나",avatar:me},...team].filter(p=>p.avatar.convoy?.result?.at===run.at)
        .sort((a,b)=>a.avatar.convoy.result.ms-b.avatar.convoy.result.ms);
      results.forEach((p,i)=>body.append(row(el("b","",(i+1)+"위  "+p.nickname),el("span","",(p.avatar.convoy.result.ms/1000).toFixed(2)+"초"))));
    }
    if(aim)body.append(button("공동 목적지 · "+aim.name,()=>go({...aim,exact:true})));
    body.append(el("strong","","동행 위치"));
    if(!team.length)body.append(el("p","","친구가 운전 수첩에서 동호회에 참가하면 위치가 표시돼요."));
    for(const p of team){
      const label=el("small","",metres(distance(me,p.position)));
      readings.set(p.id,label);
      body.append(row(el("span","",(c.leader===p.id?"★ ":"")+p.nickname),label,
        button("찾아가기",()=>go({x:p.position.x,y:p.position.y,name:p.nickname,exact:true}))));
    }
    body.append(button("위치 새로고침",render));
  }
  function render(){
    if(!dialog.open)return;
    const state=economy.state(),scroll=body.scrollTop;
    balance.textContent=state?won(state.cash):"";
    tabs.replaceChildren();body.replaceChildren();
    for(const [id,label] of [["garage","내 차고"],["work","운전 일거리"],["club","동호회"]]){
      const b=button(label,()=>{page=id;body.scrollTop=0;render();});
      b.setAttribute("aria-pressed",id===page);tabs.append(b);
    }
    if(driver()&&!job()){
      const travel=(label,end)=>button(label,()=>{
        if((me.convoy&&raceInProgress())||!daeguCar.travelPass(end)){toast("레이스와 동승을 마치고 정차 후 다시 시도하세요.");return;}
        dialog.close();
      },"dc-primary");
      if(mountainZone(me.x-50000,me.y-40000))body.append(row(el("strong","","팔공산로"),travel("시내 복귀 · 동대구역",null)));
      else body.append(el("strong","","팔공산로 · 차량 이동"),row(travel("서쪽 진입",0),travel("파계사",1),travel("동화사 방면",3)));
    }
    if(page==="club")club();
    else if(!state)body.append(el("p","","지갑이 연결되면 이용할 수 있어요."),button("다시 연결",()=>void economy.send({type:"read"}).then(render)));
    else if(page==="garage")garage(state);
    else work(state);
    body.scrollTop=scroll;
  }
  function lead(time){
    const c=me.convoy;
    if(!c||c.leader===mine())return;
    const p=people.get(c.leader)?.avatar;
    if(!sameConvoy(p?.convoy,c)||!inDaeguSpace(p)){
      if(!lastLeader)lastLeader=time;
      if(p||time-lastLeader>=8000){delete me.convoy;received=lastLeader=0;wakeSync();toast("동호회 운행이 끝났어요.");render();}
      return;
    }
    lastLeader=0;
    const to=p.convoy.to;
    if(!to||to.sent===received||dialog.open||document.querySelector("dialog[open]"))return;
    received=to.sent;
    if(!job()){go({...to,exact:true});toast("공동 목적지 · "+to.name);}
    else toast("공동 목적지 · "+to.name+" (운전 수첩에서 확인)");
  }
  function raceInProgress(){
    const c=me.convoy;
    const race=c.leader===mine()?c.race:people.get(c.leader)?.avatar.convoy?.race;
    return race&&gameTime()-race.at<1800000&&c.result?.at!==race.at;
  }
  let runAt=0,entered=false,rideStart=null;
  function raceTick(c){
    const leader=c&&(c.leader===mine()?c:people.get(c.leader)?.avatar.convoy);
    const run=leader?.race,goal=leader?.to;
    if(!run||!goal||!sameConvoy(c,leader)){runAt=0;return;}
    const elapsed=gameTime()-run.at;
    if(runAt!==run.at){runAt=run.at;entered=false;}
    if(c.result?.at===run.at||elapsed>1800000)return;
    if(elapsed<0){
      entered=driver()&&distance(me,run)<=30&&stopped()&&!job();
      rideStart=me.daeguRide?.start;
      return (entered?"출발 대기":"리더 옆에 정차")+" · "+Math.ceil(-elapsed/1000)+"초";
    }
    if(!entered)return;
    if(!driver()||rideStart!==me.daeguRide.start||job()){
      entered=false;toast("운전이 중단되어 레이스를 종료했어요.");return;
    }
    const left=distance(me,goal);
    if(left<=22){
      c.result={at:run.at,ms:Math.round(elapsed)};wakeSync();render();
      toast("완주 · "+(elapsed/1000).toFixed(2)+"초 · 동호회에서 순위 확인");return;
    }
    return (elapsed<1150?"출발!":(elapsed/1000).toFixed(1)+"초")+" · "+metres(left);
  }
  function update(free,time){
    if(!session()||time>=last&&time-last<140)return;
    last=time;
    const active=job();
    if(!active&&me.assignedDrive&&economy.state()&&stopped()&&!daeguCar.tipped(time)&&
       (!me.daeguRide||driver()))daeguCar.finishDuty();
    publishJob(active);lead(time);
    if(page==="club"&&dialog.open){
      if(roster!==clubSignature())render();
      else for(const [id,label] of readings){
        const peer=people.get(id);if(!peer)continue;
        const text=metres(distance(me,peer.position));
        if(label.textContent!==text)label.textContent=text;
      }
    }
    garageAction(free&&!me.daeguRide&&!me.bus&&!me.groundSit&&nearbyGarage(me)?"차고 · 수첩":null);
    let action=null;
    const raceLabel=raceTick(me.convoy);
    tracker.hidden=!active&&!raceLabel;
    if(raceLabel)tracker.textContent=raceLabel;
    if(active){
      const point=target(active),d=distance(me,point),take=needCompanyCar(active),offer=contract(active.id);
      if(take&&d<=6&&free&&!me.daeguRide&&!me.parkedCar)action=active.id==="bus"?"셔틀 꺼내기":"고객 차량 꺼내기";
      if(!take&&driver()&&stopped()&&d<point.radius&&!daeguCar.tipped(time)&&!busy)action=point.action;
      const label=offer.title+" · "+point.name+"  "+metres(d);
      if(tracker.textContent!==label)tracker.textContent=label;
    }
    taskAction(action);
  }
  const badges=convoyPins();
  return {update,pins:(indoors,view,span)=>badges.draw(me,indoors?[]:members(),view,span),reset(){
    if(dialog.open)dialog.close();
    delete me.convoy;delete me.driveDuty;delete me.assignedDrive;delete me.autoStyle;
    garageAction(null);taskAction(null);tracker.hidden=true;
    received=lastLeader=last=0;readings.clear();badges.clear();
  }};
}

// Reuse one SVG node per member on both maps. Clamp distant teammates
// to the minimap edge so their bearing remains visible across districts.
function convoyPins(){
  const pins=new Map();
  function badge(root){
    const marker=document.createElementNS(root.namespaceURI,"g");
    marker.style.pointerEvents="none";
    marker.innerHTML='<circle r="7" fill="#026982" stroke="#fff" stroke-width="2"/><path d="M0 -5 4 4 0 2 -4 4Z" fill="#fff"/><text x="9" y="3" fill="#fff" stroke="#074257" stroke-width="3" paint-order="stroke" font-size="12" font-weight="700"></text>';
    root.append(marker);return marker;
  }
  function clear(id){for(const node of pins.get(id))node.remove();pins.delete(id);}
  return {draw(me,team,view,span){
    if(!pins.size&&!team.length)return;
    const alive=new Set();
    for(const p of team){
      if(!pins.has(p.id))pins.set(p.id,[badge($("world")),badge($("mini-world"))]);
      alive.add(p.id);
      const [map,mini]=pins.get(p.id),{x,y,heading}=p.position;
      const dx=x-me.x,dy=y-me.y,scale=Math.min(1,span*.417/Math.max(1,Math.abs(dx),Math.abs(dy)));
      if(view){
        map.setAttribute("transform","translate("+x+" "+y+") scale("+view.units+")");
        map.lastChild.textContent=(me.convoy.leader===p.id?"★ ":"")+p.nickname;
        map.children[1].setAttribute("transform","rotate("+(heading??0)+")");
      }
      mini.setAttribute("transform","translate("+(me.x+dx*scale)+" "+(me.y+dy*scale)+") scale("+span/147+")");
      mini.lastChild.textContent="";
      const angle=scale<1?Math.atan2(dx,-dy)*180/Math.PI:heading??0;
      mini.children[1].setAttribute("transform","rotate("+angle+")");
      for(const node of [map,mini])node.firstChild.setAttribute("fill",me.convoy.leader===p.id?"#be6600":"#006c91");
    }
    for(const id of pins.keys())if(!alive.has(id))clear(id);
  },clear(){for(const id of pins.keys())clear(id);}};
}
