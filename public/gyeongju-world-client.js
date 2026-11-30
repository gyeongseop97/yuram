import {wheelDock,wheelExitAt,wheelLap} from "./park-wheel.js";
import {rideForces} from "./ride-motion.js";
import {advanceCars,rideDefinitions} from "./amusement-session.js";
import {createRideSeatPicker} from "./gyeongju-world-seats.js";

import {ridePhase} from "./gyeongju-world-audio.js";
import {localGyeongju} from "./region-coordinates.js";
const keys=new Map([["ArrowUp","forward"],["KeyW","forward"],["ArrowDown","back"],["KeyS","back"],
  ["ArrowLeft","left"],["KeyA","left"],["ArrowRight","right"],["KeyD","right"]]);
const lookKeys=new Map([["ArrowLeft",[-6,0]],["ArrowRight",[6,0]],["ArrowUp",[0,6]],["ArrowDown",[0,-6]],
  ["KeyJ",[-6,0]],["KeyL",[6,0]],["KeyI",[0,6]],["KeyK",[0,-6]]]);
const boardingPoints=[...rideDefinitions.values()];
export function amusementRideNear({x,y}){
  return boardingPoints.find(({point})=>Math.hypot(x-point.x,y-point.y)<=5);
}

export function createAmusementRides(panel,{token,time=Date.now,wake,onFinish,notify}){
  const title=panel.querySelector("strong"),clock=panel.querySelector("output"),roster=panel.querySelector("[data-riders]");
  const steering=panel.querySelector("[data-steering]"),exit=panel.querySelector("[data-stop-ride]");
  const input=new Map(),queue=[];
  const view=panel.querySelector("[data-ride-view]"),phase=panel.querySelector("[data-phase]"),spin=panel.querySelector("[data-spin]");
  const hands=panel.querySelector("[data-ride-hands]"),motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let raised=false,lastPickerTick=-1;
  function showHands(value){raised=value;hands.textContent=value?"손 내리기":"만세하기";hands.setAttribute("aria-pressed",String(value));}
  hands.onclick=()=>{
    if(!current||!seat)return;
    showHands(!raised);queue.push({action:"hands",id:token(),kind:current.kind,ticket:seat.ticket,raised});wake();
  };
  let firstPerson=true,lastSpin=0,lookYaw=0,lookPitch=0;
  function centerLook(){lookYaw=0;lookPitch=0;}
  function turnLook(yaw,pitch){
    lookYaw=((lookYaw+yaw+180)%360+360)%360-180;
    lookPitch=Math.max(-78,Math.min(78,lookPitch+pitch));
  }
  function showView(){view.textContent=firstPerson?"동행 시점으로":"탑승 시점으로";view.setAttribute("aria-pressed",String(!firstPerson));}
  const lookHelp="화면을 드래그하거나 I·J·K·L 키로 둘러보세요. Home 키로 시점을 가운데로 돌려요.";
  view.title=lookHelp;panel.setAttribute("aria-description",lookHelp);
  view.onclick=()=>{firstPerson=!firstPerson;centerLook();showView();};
  spin.onclick=()=>{
    if(current?.kind!=="cups"||spin.disabled)return;
    lastSpin=performance.now();spin.disabled=true;
    queue.push({action:"spin",kind:"cups",ticket:seat.ticket,id:token()});wake();
  };
  let rides=[],intent=null,current=null,seat=null,seq=0,lastDrive="",lastDriveTime=0;
  const picker=createRideSeatPicker(document.getElementById("amusement-seat-dialog"),{board:join,cancel:close,time});
  function join(definition,requestedSeat,pass){
    if(intent||!picker.active)return;
    picker.close();
    const id=token();
    intent={kind:definition.id,ticket:id};
    const command={action:"join",kind:definition.id,id};
    if(definition.id==="wheel")command.pass=pass;
    if(requestedSeat!==undefined)command.seat=requestedSeat;
    queue.push(command);
    title.textContent=definition.name;clock.value="탑승 중";roster.textContent="";
    firstPerson=true;centerLook();lastSpin=-Infinity;showView();phase.textContent="승차 중";spin.hidden=true;
    hands.hidden=true;showHands(false);exit.disabled=definition.id==="wheel";steering.hidden=true;panel.hidden=false;exit.focus({preventScroll:true});wake();
  }
  function close(){
    const visible=!panel.hidden||picker.active;
    picker.close();
    firstPerson=true;centerLook();
    hands.hidden=true;showHands(false);exit.disabled=false;
    intent=current=seat=null;input.clear();lastDrive="";lastDriveTime=seq=0;panel.hidden=true;
    if(visible)onFinish();
  }
  function stop(){
    if(!intent||queue.some(c=>c.action==="leave"&&c.ticket===intent.ticket))return;
    const now=time();
    if(intent.kind==="wheel"&&(!seat||wheelExitAt(seat.seat,now)>now))return;
    queue.push({action:"leave",kind:intent.kind,ticket:intent.ticket,id:token()});
    if(intent.kind!=="wheel")close();wake();
  }
  function control(key,value){
    if(value===input.get(key))return;
    if(value)input.set(key,value);else input.delete(key);
    if(current?.kind==="bumper")wake();
  }
  exit.addEventListener("click",stop);
  for(const button of steering.querySelectorAll("button")){
    button.addEventListener("pointerdown",event=>{
      if(event.button!==0)return;
      event.preventDefault();button.setPointerCapture(event.pointerId);
      control(event.pointerId,button.dataset.drive);
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"])
      button.addEventListener(type,event=>control(event.pointerId));
  }
  window.addEventListener("keydown",event=>{
    if(!intent||event.ctrlKey||event.altKey||event.metaKey||event.isComposing||
       event.target.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false]),dialog[open]"))return;
    if(event.code==="Escape"){event.preventDefault();event.stopImmediatePropagation();stop();return;}
    if(event.code==="KeyR"&&current){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)hands.click();return;}
    if(event.code==="Home"){event.preventDefault();event.stopImmediatePropagation();centerLook();return;}
    const turn=lookKeys.get(event.code);
    if(turn&&(intent.kind!=="bumper"||!keys.has(event.code))){
      event.preventDefault();event.stopImmediatePropagation();turnLook(...turn);return;
    }
    if(!keys.has(event.code))return;
    event.preventDefault();event.stopImmediatePropagation();control(event.code,keys.get(event.code));
  },true);
  window.addEventListener("keyup",event=>control(event.code),true);
  window.addEventListener("blur",()=>{if(input.size){input.clear();wake();}});
  return {
    get active(){return Boolean(intent||picker.active);},
    get driving(){return current?.kind==="bumper";},
    get pending(){return queue.length>0;},
    get rides(){return rides;},
    dragLook(dx,dy){if(intent)turnLook(dx*.34,-dy*.26);},
    start(definition){
      if(intent||picker.active)return;
      picker.show(definition,rides);wake();
    },
    packet(now){
      if(queue.length)return queue[0];
      if(current?.kind!=="bumper"||!seat)return null;
      const values=new Set(input.values()),axis=(a,b)=>Number(values.has(a))-Number(values.has(b));
      const throttle=axis("forward","back"),steer=axis("left","right"),signature=throttle+","+steer;
      if(signature===lastDrive&&(!(throttle||steer)||now-lastDriveTime<700))return null;
      const command={action:"drive",id:token(),kind:"bumper",ticket:seat.ticket,seq:++seq,throttle,steer};
      lastDriveTime=now;lastDrive=signature;queue.push(command);return command;
    },
    receive(data,command,id){
      if(data.amusementResult==="busy")return;
      if(command&&queue[0]===command)queue.shift();
      if(!data.amusementRides){
        if(command?.action==="join"&&intent?.ticket===command.id){close();notify("지금은 놀이기구에 연결할 수 없어요.");}
        return;
      }
      rides=data.amusementRides;
      picker.refresh(rides);
      const shared=rides.find(ride=>ride.riders.some(person=>person.id===id));
      const own=shared?.riders.find(person=>person.id===id);
      if(current?.kind==="wheel"&&own&&queue.some(cmd=>cmd.action==="leave"&&cmd.ticket===own.ticket))return;
      if(own&&!queue.some(cmd=>cmd.action==="leave"&&cmd.ticket===own.ticket)&&(!intent||intent.ticket===own.ticket)){
        if(picker.active)picker.close();
        if(!intent)showView();
        intent={kind:shared.kind,ticket:own.ticket};current=shared;seat=own;seq=Math.max(seq,own.seq??0);
        hands.hidden=false;
        if(!queue.some(c=>c.action==="hands"&&c.ticket===own.ticket))showHands(Boolean(own.raised));
        title.textContent=rideDefinitions.get(shared.kind).name;
        const unit=shared.kind==="bumper"?"호차":shared.kind==="beach-triple"?"번 레인":shared.kind==="beach-twist"?"번 튜브":"번 좌석";
        const names=shared.riders.filter(person=>person.id!==id).sort((a,b)=>a.seat-b.seat).map(person=>person.nickname);
        const label=(shared.kind==="wheel"?((own.seat>>1)+1)+"번 칸 · "+(own.seat%2+1)+"번 자리":(own.seat+1)+unit)+(names.length?" · 동행 "+names.join(", "):"");
        if(roster.textContent!==label)roster.textContent=label;
        spin.hidden=shared.kind!=="cups";panel.hidden=false;steering.hidden=shared.kind!=="bumper";
      }else if(intent&&!queue.some(cmd=>cmd.action==="join"&&cmd.id===intent.ticket)){
        const rejected=command?.action==="join"&&command.id===intent.ticket;
        const definition=rideDefinitions.get(intent.kind);
        close();
        if(rejected&&(data.amusementResult==="seat_taken"||data.amusementResult==="full"||data.amusementResult==="moving")){
          picker.show(definition,rides,data.amusementResult==="seat_taken"?"방금 다른 사람이 그 자리에 탔어요.":"");
        }else if(rejected)notify("입구에서 다시 탑승해 주세요.");
      }
    },
    update(now,player,enabled){
      const count=rides.length;
      rides=rides.filter(ride=>ride.ends>now);
      if(picker.active){
        const {point}=picker.active;
        if(!enabled||Math.hypot(player.x-point.x,player.y-point.y)>7)close();
        else if(count!==rides.length||Math.floor(now/100)!==lastPickerTick){lastPickerTick=Math.floor(now/100);picker.refresh(rides);}
      }
      for(const ride of rides)advanceCars(ride,now);
      if(!intent)return null;
      const {point}=rideDefinitions.get(intent.kind);
      if(!enabled||Math.hypot(player.x-point.x,player.y-point.y)>7){stop();return null;}
      if(!current)return null;
      if(current.ends<=now){close();return null;}
      const wheel=current.kind==="wheel",exitAt=wheel?wheelExitAt(seat.seat,now):now;
      exit.disabled=wheel&&(exitAt>now||queue.some(c=>c.action==="leave"));
      const remaining=wheel?(exitAt>now?"하차까지 "+Math.ceil((exitAt-now)/1000)+"초":"하차 가능 · "+Math.ceil((wheelDock(now).closes-now)/1000)+"초"):now<current.starts?"출발까지 "+Math.ceil((current.starts-now)/1000)+"초":Math.ceil((current.ends-now)/1000)+"초";
      if(clock.value!==remaining)clock.value=remaining;
      const label=wheel?"관람차 순환 운행":ridePhase(current.kind,(now-current.starts)/1000,seat.seat);
      if(phase.textContent!==label)phase.textContent=label;
      if(!spin.hidden)spin.disabled=now<current.starts||now-(current.cupSpins?.[seat.seat>>1]??0)<3000||performance.now()-lastSpin<3000;
      const elapsed=(now-current.starts)/1000,reducedMotion=motion.matches;
      const speed=firstPerson&&!reducedMotion?rideForces(current.kind,elapsed,seat.seat).speed:0;
      return {id:current.kind,seat:seat.seat,firstPerson,lookYaw,lookPitch,elapsed,reducedMotion,speed,raised};
    },
    acoustics(clock,player,heading){
      const p=localGyeongju(player);
      let def=current&&rideDefinitions.get(current.kind),gain=1,pan=0;
      if(!def){
        let closest=68;
        for(const r of boardingPoints){
          const d=Math.hypot(r.x-p.x,r.z-p.z);
          if(d<closest&&(r.id==="wheel"||rides.some(ride=>ride.kind===r.id))){closest=d;def=r;}
        }
        if(!def)return null;
        gain=.46*(1-closest/68)**1.35;
        const azimuth=Math.atan2(def.x-p.x,p.z-def.z)-heading*Math.PI/180;
        pan=Math.sin(azimuth)*.8;
      }
      const session=rides.find(r=>r.kind===def.id),cars=session?.cars??[],own=current?.kind===def.id;
      const car=own?cars[seat.seat]:cars.reduce((a,b)=>(a?.bumpAt??0)>(b.bumpAt??0)?a:b,null);
      if(!session&&def.id!=="wheel")return null;
      const t=def.id==="wheel"?(clock%wheelLap)/1000:(clock-session.starts)/1000;
      return {id:def.id,t,gain,pan,clock,seat:own?seat.seat:0,onboard:own,speed:car?Math.hypot(car.vx,car.vz):2,bumpAt:car?.bumpAt,bumpForce:car?.bumpForce};
    },
    reset(){queue.length=0;rides=[];close();}
  };
}
