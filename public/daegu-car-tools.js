import {serviceNear,serviceTime,serviceSpeed,serviceStart,serviceStep,attachStats} from "./vehicle-service.js";
export {serviceNear} from "./vehicle-service.js";
import {carRentals,isElectric,carSpec,carBoardSpeed} from "./daegu-car.js";
import {stationTitles,makeRadio,playHorn} from "./daegu-car-audio.js";

import {instruments} from "./drive-instruments.js";
import {warnTraffic} from "./city-hours.js";
import {roadUsers} from "./daegu-contact.js";
const shortcuts={KeyV:"wiper",KeyZ:"left",KeyX:"hazard",KeyC:"right",KeyH:"horn",KeyL:"beam",KeyU:"lights",KeyN:"pass",KeyJ:"radio",KeyK:"menu"};
const indicators={left:1,right:2,hazard:3};
const fresh=()=>({fuel:100,dust:0,condition:100});
export function vehiclePower(stats){
  // A limp-home mode leaves rescue and low-speed manoeuvring usable.
  const fuel=stats.fuel>0?1:.25;
  return fuel*(.62+.38*Math.min(1,stats.condition/50));
}
export function accumulateWear(stats,metres,pedal,impact,battery=false){
  // Recovery is distance-limited. A collision or server correction can't
  // charge the battery just because the speed changed abruptly.
  const rate=battery&&!pedal&&!impact?-.00038:.0014+.0009*Math.abs(pedal);
  stats.fuel=Math.min(100,Math.max(0,stats.fuel-metres*rate));
  stats.dust=Math.min(100,stats.dust+metres*.012+impact*9);
  stats.condition=Math.max(0,stats.condition-metres*.00025-impact*18);
}
const tuningSite=p=>serviceNear(p)||carRentals.some(l=>(l.x-p.x)**2+(l.z-p.z)**2<=100);

const layout=[
  ["left","좌측","Z","M21 10H11V5l-8 7 8 7v-5h10z"],
  ["hazard","비상등","X","M12 3 2 21h20ZM12 10v4m0 3v.1"],
  ["right","우측","C","M3 10h10V5l8 7-8 7v-5H3z"],
  ["horn","경적","H","M4 10h5l6-5v14l-6-5H4zM18 9q3 3 0 6M20 6q6 6 0 12"],
  ["beam","상향등","L","M4 5q-4 7 0 14 9 0 9-7T4 5ZM16 7h6m-6 5h6m-6 5h6"],
  ["lights","자동 등화","U","M4 5q-4 7 0 14 9 0 9-7T4 5ZM16 7l6 3m-6 2l6 3m-6 2l6 3"],
  ["window","창문","", "M3 18V6h11l7 7v5ZM7 13h9M6 21h12"],
  ["roof","지붕","", "M2 15l3-1 3-6h8l4 6 2 1M7 5h11l-2-2M4 19h16"],
  ["radio","라디오","J","M3 8h18v13H3ZM4 8 18 3M7 12h4m-4 4h3m8-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0"]
];
const service={fuel:"주유",wash:"손세차",fix:"정비"};
function panel(){
  const link=document.createElement("link");link.rel="stylesheet";link.href=new URL("./daegu-car-tools.css",import.meta.url);document.head.append(link);
  const root=document.createElement("section");
  root.id="car-controls";root.hidden=true;root.dataset.nativeTouch="";
  root.setAttribute("aria-label","차량 제어");
  root.innerHTML=`<div class="cc-head"><strong>차량 제어</strong><small> K </small><small> N · 누르는 동안 패싱</small><button type="button" data-act="menu" aria-label="닫기">×</button></div>
  <div id="cc-passenger" hidden>
    <div class="cc-seats"><button type="button" disabled>운전석</button><button type="button" data-act="seat1">조수석</button>
      <button type="button" data-act="seat2">왼쪽 뒷좌석</button><button type="button" data-act="seat3">오른쪽 뒷좌석</button></div>
    <button type="button" data-act="pane">창문 열기</button><div id="cc-seat-hint" aria-live="polite"></div>
  </div>
  <div id="cc-pilot">
  <div class="cc-row">${layout.map(([act,label,key,path])=>`<button type="button" data-act="${act}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg><span>${label}</span>${key?`<small>${key}</small>`:""}</button>`).join("")}</div>
  <div id="cc-track"><button type="button" data-act="radioPrev" aria-label="이전 곡">‹</button><span></span><button type="button" data-act="radioNext" aria-label="다음 곡">›</button></div>
  <button type="button" data-act="wiper">와이퍼 자동 · V</button><button type="button" data-act="tune">조향 · 기본</button><div id="cc-levels"></div>
  <div id="cc-care"><div id="cc-help" role="status"></div><div class="cc-service">${Object.entries(service).map(([key,label])=>`<button type="button" data-act="${key}">${label}</button>`).join("")}</div></div><div id="car-extras"></div></div>`;
  document.querySelector(".scene-wrap").append(root);
  return root;
}
export function makeCarTools({me,people,toast,wakeSync,gameTime,sound,focusGame,canUse,canRide,cabinAction,busy}){
  const ui=panel(),radio=makeRadio(sound),gauge=instruments(ui.parentElement);
  let wiper=0,dent=0,lamps=0;
  const flash=document.createElement("button");
  flash.type="button";flash.id="car-flash";flash.hidden=true;flash.dataset.nativeTouch="";
  flash.setAttribute("aria-label","누르는 동안 패싱");
  flash.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5q-5 7 0 14 9 0 9-7T5 5ZM17 7h5m-5 5h5m-5 5h5"/></svg>패싱';
  ui.parentElement.append(flash);
  // Temporary stalk input is independent of the latched beam and lamp mode.
  let pointer=null,keyDown=false;
  const output=()=>mode^((pointer!==null||keyDown)?4:0);
  function pass(){
    if(!pilot||me.daeguRide?.kind!=="car"||me.daeguRide.driver)return;
    sync();update();
  }
  function release(){
    if(!keyDown&&pointer===null)return;
    keyDown=false;pointer=null;pass();
  }
  flash.addEventListener("pointerdown",e=>{
    if(e.button!==0||pointer!==null||!pilot||!canUse())return;
    e.preventDefault();e.stopPropagation();flash.setPointerCapture(e.pointerId);
    pointer=e.pointerId;pass();
  });
  for(const kind of ["pointerup","pointercancel","lostpointercapture"])flash.addEventListener(kind,e=>{
    if(e.pointerId===pointer){pointer=null;pass();}
  });
  window.addEventListener("keyup",e=>{
    if(e.code==="KeyN"&&keyDown){keyDown=false;pass();}
  },true);
  window.addEventListener("blur",release);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)release();});
  const action=name=>ui.querySelector('[data-act="'+name+'"]');
  const levels=ui.querySelector("#cc-levels"),help=ui.querySelector("#cc-help");
  const track=ui.querySelector("#cc-track span");
  const care=ui.querySelector("#cc-care"),pilotPanel=ui.querySelector("#cc-pilot");
  const progress=document.createElement("output");
  progress.id="car-service-status";progress.hidden=true;
  ui.parentElement.append(progress);
  const seen=new Map();
  let stats=fresh(),song=0,lastSong=1,work=null,pilot=null,turning=false;
  let lastSpeed=0,mode=0,lastUi=0,nextListen=0;
  const serviceLabel=key=>key==="fuel"&&isElectric(pilot?.model)?"충전":service[key];
  function sync(){
    me.daeguRide.dent=dent;me.daeguRide.lamps=lamps;me.daeguRide.wiper=wiper;
    flash.setAttribute('aria-pressed',String(!!(output()&4)));
    me.daeguRide.controls=output()|(stats.dust>=35?32:0);
    wakeSync();
  }
  function begin(car,resuming,stored){
    stats=attachStats(me.daeguRide,stored??(resuming?stats:undefined));
    if(!resuming)mode=car.model==="sport"?8:0;
    if(!resuming){dent=me.daeguRide.dent??0;lamps=0;}
    pilot=car;lastSpeed=car.speed;turning=false;sync();
  }
  function stop(){
    gauge.hide();ui.hidden=true;flash.hidden=true;keyDown=false;pointer=null;radio.stop();song=0;pilot=null;
    work=null;progress.hidden=true;mode&=24;
  }
  function refreshCabin(){
    const r=me.daeguRide;
    if(ui.hidden||!r?.driver)return;
    const moving=Math.hypot(me.vx??0,me.vy??0)>carBoardSpeed;
    let occupied=0;
    for(const p of people.values()){
      const q=p.avatar?.daeguRide;
      if(q?.driver===r.driver&&q.start===r.start)occupied|=1<<q.seat;
    }
    const capacity=carSpec(r.model).capacity,waiting=busy(),pane=action("pane");
    for(let i=1;i<=3;i++){
      const b=action("seat"+i);
      b.hidden=i>=capacity;
      b.disabled=waiting||moving||i===r.seat||!!(occupied&(1<<i));
      b.setAttribute("aria-pressed",String(i===r.seat));
    }
    pane.textContent=r.pane?"내 창문 닫기":"내 창문 열기";
    pane.setAttribute("aria-pressed",String(!!r.pane));
    pane.disabled=waiting;
    ui.querySelector("#cc-seat-hint").textContent=waiting?"확인 중…":capacity===2?"2인승 · 조수석":
      moving?"정차 후 자리를 옮길 수 있어요.":"빈 좌석을 눌러 옮겨 앉으세요.";
  }
  function passengerView(time){
    if(!canRide()){ui.hidden=true;gauge.hide();return;}
    if(!ui.hidden&&time>lastUi+200){refreshCabin();lastUi=time;}
    gauge.hide();
  }
  function update(){
    if(!pilot||ui.hidden)return;
    const speed=Math.hypot(pilot.speed,pilot.slide||0),place=serviceNear(pilot);
    for(const [act] of layout){
      const b=action(act);
      if(act==="roof")b.hidden=pilot.model!=="sport";
      if(act!=="horn"){
        const on=act==="radio"?song>0:act==="window"?mode&8:act==="roof"?mode&16:act==="beam"?output()&4:act==="lights"?lamps===1:(mode&3)===indicators[act];
        b.setAttribute("aria-pressed",String(!!on));
        if(act==="lights")b.querySelector("span").textContent=lamps===1?"전조등":lamps===2?"소등":"자동 등화";
        if(act==="window")b.querySelector("span").textContent=on?"창문 닫기":"창문 열기";
        if(act==="roof")b.querySelector("span").textContent=on?"지붕 열기":"지붕 닫기";
      }
    }
    track.textContent=song?"♪  "+stationTitles[song-1]:"라디오 꺼짐";
    levels.textContent=(isElectric(pilot.model)?"배터리 ":"연료 ")+Math.floor(stats.fuel)+"%   ·   차체 "+Math.round(stats.condition)+"%   ·   청결 "+Math.round(100-stats.dust)+"%";
    if(place&&pilotPanel.firstElementChild!==care){pilotPanel.prepend(care);ui.scrollTop=0;}
    else if(!place&&pilotPanel.firstElementChild===care)levels.after(care);
    action("tune").disabled=!!work||!tuningSite(pilot)||speed>serviceSpeed;
    action("tune").textContent="조향 · "+["기본","스포츠","편안함"][pilot.tuning??0];
    const suggest=place&&(pilot.x<place.x-3?"fuel":pilot.x>place.x+3?"fix":"wash");
    for(const key of Object.keys(service)){
      const button=action(key);
      button.disabled=!!work||!place||speed>serviceSpeed;
      button.classList.toggle("at-pump",key===suggest);
      button.textContent=serviceLabel(key)+" · "+serviceTime[key]/1000+"초";
    }
    help.textContent=work?serviceLabel(work.kind)+" 중  ·  "+Math.max(0,Math.ceil((work.end-gameTime())/1000))+"초":
      place?place.name+(speed>serviceSpeed?" · 정차 후 이용":" · 무료 서비스 선택"):"주유·손세차·정비는 주유소에서만 가능해요.";
  }
  function use(name){
    if(!canRide())return;
    const ride=me.daeguRide,time=gameTime();
    if(name==="menu"){
      ui.hidden=!ui.hidden;
      const guest=!!ride.driver,title=guest?"좌석 · 창문":"차량 제어";
      ui.setAttribute("aria-label",title);ui.querySelector("strong").textContent=title;
      ui.querySelector("#cc-pilot").hidden=guest;
      ui.querySelector("#cc-passenger").hidden=!guest;
      if(guest)refreshCabin();else update();
      focusGame();return;
    }
    if(ride.driver){
      if(name==="pane")cabinAction({pane:!ride.pane});
      else if(/^seat[123]$/.test(name))cabinAction({seat:Number(name[4])});
      refreshCabin();focusGame();return;
    }
    if(!pilot||!canUse())return;
    if(name==="tune"){
      if(!work&&tuningSite(pilot)&&Math.hypot(pilot.speed,pilot.slide||0)<=serviceSpeed){
        pilot.tuning=((pilot.tuning||0)+1)%3;update();toast(action("tune").textContent);
      }
      return;
    }
    if(name==="wiper"){
      wiper=(wiper+1)%3;const label="와이퍼 "+["자동","끄기","빠르게"][wiper];
      action("wiper").textContent=label+" · V";sync();toast(label);focusGame();return;
    }
    if(name in indicators){
      const base=mode&3;mode=(mode&~3)|(base===indicators[name]?0:indicators[name]);turning=false;
    }else if(name==="horn"){
      if(time-ride.hornAt<500)return;
      sound?.wake();playHorn(sound);ride.hornAt=Math.floor(time);
    }else if(name==="beam"){
      mode^=4;
      toast(mode&4?"상향등 켜짐":"상향등 꺼짐");
    }else if(name==="lights"){
      mode&=~4;lamps=(lamps+1)%3;
      toast(lamps===1?"전조등 켜짐":lamps===2?"전조등 꺼짐":"전조등 자동");
    }
    else if(name==="window")mode^=8;
    else if(name==="roof"&&pilot.model==="sport"){
      if(Math.abs(pilot.speed)>2){toast("잠시 속도를 줄이면 지붕을 움직일 수 있어요.");return;}
      mode^=16;
    }else if(name.startsWith("radio")){
      sound?.wake();
      song=name==="radio"?(song?0:lastSong):1+((song||1)-1+(name==="radioNext"?1:-1)+stationTitles.length)%stationTitles.length;
      if(song)lastSong=song;
      if(song&&!sound?.enabled)toast("설정에서 소리를 켜 주세요.");
      else if(ui.hidden)toast(song?"♪ "+stationTitles[song-1]:"라디오를 껐어요.");
      radio.tick(song);
    }else if(Object.hasOwn(service,name)&&!work){
      work=serviceStart(pilot,name,time);
      if(!work){update();return;}
      ride.service={kind:name,at:work.at};
      if(name==="wash")sound?.washHands?.();
      ui.hidden=true;
      showProgress(time);
    }
    sync();update();focusGame();
  }
  ui.addEventListener("click",event=>{
    const name=event.target.closest("[data-act]")?.dataset.act;
    if(name)use(name);
  });
  window.addEventListener("keydown",event=>{
    const op=event.code==="Escape"&&!ui.hidden?"menu":shortcuts[event.code];
    if(!op||!canRide()||op!=="menu"&&(!pilot||!canUse())||event.altKey||event.ctrlKey||event.metaKey||event.repeat||
      event.isComposing||event.defaultPrevented||event.target.closest?.("input,select,textarea,[contenteditable=true],dialog")||
      document.querySelector("dialog[open],#mobile-settings[open]"))return;
    event.preventDefault();event.stopPropagation();
    if(op==="pass"){keyDown=true;pass();return;}
    use(op);
  },true);
  function listen(time){
    if(time<nextListen)return;
    nextListen=time+125;
    warnTraffic(time,roadUsers,{x:me.x-50000,z:me.y-40000},volume=>playHorn(sound,volume));
    for(const [id,p] of people){
      const r=p.avatar?.daeguRide;
      if(r?.kind!=="car"||r.driver||!r.hornAt||time-r.hornAt>1200||seen.get(id)===r.hornAt)continue;
      seen.set(id,r.hornAt);
      const d=Math.hypot(p.position.x-me.x,p.position.y-me.y);
      if(d<65)playHorn(sound,.78*(1-d/65));
    }
    if(seen.size>people.size)for(const id of seen.keys())if(!people.has(id))seen.delete(id);
  }
  function showProgress(time){
    const left=Math.max(0,work.end-time),label=serviceLabel(work.kind)+" 중 · "+Math.ceil(left/1000)+"초";
    progress.hidden=false;
    if(progress.textContent!==label)progress.textContent=label;
    progress.style.setProperty("--done",Math.round((1-left/serviceTime[work.kind])*100)+"%");
  }
  function tick(time,metres,pedal,impact){
    radio.tick(song);
    if(work){
      const status=serviceStep(work,pilot,stats,time);
      if(status==="busy")showProgress(time);
      else{
        if(status==="done"&&work.kind==="fix")dent=0;
        toast(status==="done"?serviceLabel(work.kind)+" 완료":"차가 움직여 서비스를 중단했어요.");
        delete me.daeguRide.service;
        work=null;progress.hidden=true;sync();update();
      }
    }
    const clean=stats.dust<35,hasFuel=stats.fuel>0;
    const electric=isElectric(pilot.model);
    accumulateWear(stats,metres,pedal,impact,electric&&pilot.speed>3&&!pilot.braking);
    if(hasFuel&&!stats.fuel)toast(electric?"배터리가 부족합니다. 주유소에서 충전하세요.":"예비 연료로 주행 중입니다. 주유소에 들러 주세요.");
    if(impact>.21){
      const sign=(pilot.speed||lastSpeed)<0?-1:1;
      dent=sign*Math.min(3,Math.max(Math.abs(dent)+1,Math.round(impact*3)));
      sync();
    }else if(clean&&stats.dust>=35)sync();
    lastSpeed=pilot.speed;
    const blink=mode&3;
    if(blink===1||blink===2){
      if(pilot.steer*(blink===1?-1:1)>.085)turning=true;
      else if(turning&&Math.abs(pilot.steer)<.032){mode&=~3;turning=false;sync();}
    }
    if(!ui.hidden&&time>lastUi+170){update();lastUi=time;}
  }
  return {begin,stop,tick,listen,refreshCabin,passengerView,hideInstruments(){flash.hidden=true;release();gauge.hide();},
    instruments(time,first){
      if(!pilot)return;
      const hide=!canUse()||!ui.hidden;
      if(flash.hidden!==hide)flash.hidden=hide;
      if(hide&&pointer!==null)release();
      gauge.draw(pilot,time,first,output());
    },menu:()=>use("menu"),
    get power(){return work?0:vehiclePower(stats);},get busy(){return !!work;}};
}
