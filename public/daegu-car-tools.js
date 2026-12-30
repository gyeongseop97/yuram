import {serviceStations} from "./daegu-west-service.js";
import {carRentals,isElectric} from "./daegu-car.js";
import {stationTitles,makeRadio,playHorn} from "./daegu-car-audio.js";

import {instruments} from "./drive-instruments.js";
import {warnTraffic} from "./city-hours.js";
import {roadUsers} from "./daegu-contact.js";
const shortcuts={KeyV:"wiper",KeyZ:"left",KeyX:"hazard",KeyC:"right",KeyH:"horn",KeyL:"beam",KeyJ:"radio",KeyK:"menu"};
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
export function serviceNear(car){
  for(const list of [serviceStations,carRentals])for(const p of list)
    if((car.x-p.x)**2+(car.z-p.z)**2<=(p.radius??10)**2)return p;
  return null;
}

const layout=[
  ["left","좌측","Z","M21 10H11V5l-8 7 8 7v-5h10z"],
  ["hazard","비상등","X","M12 3 2 21h20ZM12 10v4m0 3v.1"],
  ["right","우측","C","M3 10h10V5l8 7-8 7v-5H3z"],
  ["horn","경적","H","M4 10h5l6-5v14l-6-5H4zM18 9q3 3 0 6M20 6q6 6 0 12"],
  ["beam","상향등","L","M4 5q-4 7 0 14 9 0 9-7T4 5ZM16 7h6m-6 5h6m-6 5h6"],
  ["window","창문","", "M3 18V6h11l7 7v5ZM7 13h9M6 21h12"],
  ["roof","지붕","", "M2 15l3-1 3-6h8l4 6 2 1M7 5h11l-2-2M4 19h16"],
  ["radio","라디오","J","M3 8h18v13H3ZM4 8 18 3M7 12h4m-4 4h3m8-2a2 2 0 1 1-4 0 2 2 0 0 1 4 0"]
];
const service={fuel:["주유",2000],wash:["자동 세차",3500],fix:["정비",2650]};
function panel(){
  const link=document.createElement("link");link.rel="stylesheet";link.href=new URL("./daegu-car-tools.css",import.meta.url);document.head.append(link);
  const root=document.createElement("section");
  root.id="car-controls";root.hidden=true;root.dataset.nativeTouch="";
  root.setAttribute("aria-label","차량 제어");
  root.innerHTML=`<div class="cc-head"><strong>차량 제어</strong><small> K </small><button type="button" data-act="menu" aria-label="닫기">×</button></div>
  <div class="cc-row">${layout.map(([act,label,key,path])=>`<button type="button" data-act="${act}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg><span>${label}</span>${key?`<small>${key}</small>`:""}</button>`).join("")}</div>
  <div id="cc-track"><button type="button" data-act="radioPrev" aria-label="이전 곡">‹</button><span></span><button type="button" data-act="radioNext" aria-label="다음 곡">›</button></div>
  <button type="button" data-act="wiper">와이퍼 자동 · V</button><button type="button" data-act="tune">조향 · 기본</button><div id="cc-levels"></div>
  <div class="cc-service">${Object.entries(service).map(([key,[label]])=>`<button type="button" data-act="${key}">${label}</button>`).join("")}</div>
  <div id="cc-help"></div><div id="car-extras"></div>`;
  document.querySelector(".scene-wrap").append(root);
  return root;
}
export function makeCarTools({me,people,toast,wakeSync,gameTime,sound,focusGame,canUse}){
  const ui=panel(),radio=makeRadio(sound),gauge=instruments(ui.parentElement);
  let wiper=0,dent=0,lamps=0;
  const action=name=>ui.querySelector('[data-act="'+name+'"]');
  const levels=ui.querySelector("#cc-levels"),help=ui.querySelector("#cc-help");
  const track=ui.querySelector("#cc-track span");
  const seen=new Map();
  let stats=fresh(),song=0,lastSong=1,work=null,pilot=null,turning=false;
  let lastSpeed=0,mode=0,lastUi=0,nextListen=0;
  const serviceLabel=key=>key==="fuel"&&isElectric(pilot?.model)?"충전":service[key][0];
  function sync(){
    me.daeguRide.dent=dent;me.daeguRide.lamps=lamps;
    me.daeguRide.controls=mode|(stats.dust>=35?32:0);
    wakeSync();
  }
  function begin(car,resuming){
    if(!resuming){stats=fresh();mode=car.model==="sport"?8:0;}
    if(!resuming){dent=me.daeguRide.dent??0;lamps=0;}
    pilot=car;turning=false;sync();
  }
  function stop(){
    gauge.hide();ui.hidden=true;radio.stop();song=0;pilot=null;
    work=null;mode&=24;
  }
  function update(){
    if(!pilot||ui.hidden)return;
    const speed=Math.hypot(pilot.speed,pilot.slide||0),place=serviceNear(pilot);
    for(const [act] of layout){
      const b=action(act);
      if(act==="roof")b.hidden=pilot.model!=="sport";
      if(act!=="horn"){
        const on=act==="radio"?song>0:act==="window"?mode&8:act==="roof"?mode&16:act==="beam"?mode&4||lamps===1:(mode&3)===indicators[act];
        b.setAttribute("aria-pressed",String(!!on));
        if(act==="beam")b.querySelector("span").textContent=mode&4?"상향등":lamps===1?"전조등":lamps===2?"소등":"자동 등화";
        if(act==="window")b.querySelector("span").textContent=on?"창문 닫기":"창문 열기";
        if(act==="roof")b.querySelector("span").textContent=on?"지붕 열기":"지붕 닫기";
      }
    }
    track.textContent=song?"♪  "+stationTitles[song-1]:"라디오 꺼짐";
    action("fuel").textContent=serviceLabel("fuel");
    levels.textContent=(isElectric(pilot.model)?"배터리 ":"연료 ")+Math.ceil(stats.fuel)+"%   ·   차체 "+Math.ceil(stats.condition)+"%   ·   청결 "+Math.ceil(100-stats.dust)+"%";
    action("tune").disabled=!!work||!place||speed>.3;
    action("tune").textContent="조향 · "+["기본","스포츠","편안함"][pilot.tuning??0];
    for(const key of Object.keys(service))action(key).disabled=!!work||!place||speed>.3;
    help.textContent=work?serviceLabel(work.kind)+" 중  ·  "+Math.max(0,Math.ceil((work.end-gameTime())/1000))+"초":
      place?place.name+(speed>.3?" · 정차 후 이용":" · 무료 서비스"):"주유소 또는 대여소에 정차하면 이용할 수 있어요.";
  }
  function use(name){
    if(!pilot||!canUse())return;
    const ride=me.daeguRide,time=gameTime();
    if(name==="menu"){ui.hidden=!ui.hidden;update();focusGame();return;}
    if(name==="tune"){
      if(!work&&serviceNear(pilot)&&Math.hypot(pilot.speed,pilot.slide||0)<=.3){
        pilot.tuning=((pilot.tuning||0)+1)%3;update();toast(action("tune").textContent);
      }
      return;
    }
    if(name==="wiper"){
      wiper=(wiper+1)%3;const label="와이퍼 "+["자동","끄기","빠르게"][wiper];
      action("wiper").textContent=label+" · V";toast(label);focusGame();return;
    }
    if(name in indicators){
      const base=mode&3;mode=(mode&~3)|(base===indicators[name]?0:indicators[name]);turning=false;
    }else if(name==="horn"){
      if(time-ride.hornAt<500)return;
      sound?.wake();playHorn(sound);ride.hornAt=Math.floor(time);
    }else if(name==="beam"){
      if(mode&4){mode&=~4;lamps=1;}
      else if(lamps===1)lamps=2;
      else if(lamps===2)lamps=0;
      else mode|=4;
      toast(mode&4?"상향등":lamps===1?"전조등 켜짐":lamps===2?"전조등 꺼짐":"전조등 자동");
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
    }else if(service[name]&&!work&&serviceNear(pilot)&&Math.hypot(pilot.speed,pilot.slide||0)<=.3){
      work={kind:name,end:time+service[name][1]};
      if(name==="wash"){ride.washAt=Math.floor(time);sound?.washHands();}
    }
    sync();update();focusGame();
  }
  ui.addEventListener("click",event=>{
    const name=event.target.closest("[data-act]")?.dataset.act;
    if(name)use(name);
  });
  window.addEventListener("keydown",event=>{
    const op=event.code==="Escape"&&!ui.hidden?"menu":shortcuts[event.code];
    if(!op||!pilot||!canUse()||event.altKey||event.ctrlKey||event.metaKey||event.repeat||
      event.isComposing||event.defaultPrevented||event.target.closest?.("input,select,textarea,[contenteditable=true],dialog")||
      document.querySelector("dialog[open],#mobile-settings[open]"))return;
    event.preventDefault();event.stopPropagation();use(op);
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
  function tick(time,metres,pedal,impact){
    radio.tick(song);
    if(work&&(time>=work.end||!serviceNear(pilot))){
      if(time>=work.end){
        if(work.kind==="wash")stats.dust=0;
        if(work.kind==="fix"){stats.condition=100;dent=0;}
        if(work.kind==="fuel")stats.fuel=100;
        toast(serviceLabel(work.kind)+" 완료");
      }else toast("서비스 구역을 벗어났어요.");
      work=null;sync();
    }
    const clean=stats.dust<35,hasFuel=stats.fuel>0;
    const electric=isElectric(pilot.model);
    accumulateWear(stats,metres,pedal,impact,electric&&pilot.speed>3&&!pilot.braking);
    if(hasFuel&&!stats.fuel)toast(electric?"배터리가 부족합니다. 주유소나 대여소에서 충전하세요.":"예비 연료로 주행 중입니다. 주유소나 대여소에 들러 주세요.");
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
  return {begin,stop,tick,listen,hideInstruments:gauge.hide,instruments:(time,first,rain)=>pilot&&gauge.draw(pilot,time,first,rain,wiper),menu:()=>use("menu"),
    get power(){return work?0:vehiclePower(stats);},get busy(){return !!work;}};
}
