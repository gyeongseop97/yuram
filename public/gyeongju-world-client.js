import {slideArrivalTime} from "./beach-slide-motion.js";
import {canBoard} from "./park-boarding.js";
import {bindCupHandle} from "./cup-handle.js";
import {wheelDock,wheelExitAt,wheelLap} from "./park-wheel.js";
import {rideForces} from "./ride-motion.js";
import {advanceCars,rideDefinitions} from "./amusement-session.js";
import {createRideSeatPicker} from "./gyeongju-world-seats.js";

import {localGyeongju} from "./region-coordinates.js";
const keys=new Map([["ArrowUp","forward"],["KeyW","forward"],["ArrowDown","back"],["KeyS","back"],
  ["ArrowLeft","left"],["KeyA","left"],["ArrowRight","right"],["KeyD","right"]]);
const lookKeys=new Map([["ArrowLeft",[-6,0]],["ArrowRight",[6,0]],["ArrowUp",[0,6]],["ArrowDown",[0,-6]],
  ["KeyJ",[-6,0]],["KeyL",[6,0]],["KeyI",[0,6]],["KeyK",[0,-6]]]);
const boardingPoints=[...rideDefinitions.values()];
export function amusementRideNear(player){
  return boardingPoints.find(ride=>canBoard(ride,player));
}

export function createAmusementRides(panel,{token,time=Date.now,pickCup=()=>null,wake,onFinish,notify}){
  const clock=panel.querySelector("output"),actions=document.getElementById("amusement-ride-actions");
  const steering=actions.querySelector("[data-steering]"),exit=panel.querySelector("[data-stop-ride]");
  const input=new Map(),queue=[];
  const view=panel.querySelector("[data-ride-view]");
  const hands=actions.querySelector("[data-ride-hands]"),motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let raised=false,lastPickerTick=-1;
  function showHands(value){raised=value;hands.textContent=value?"손 내리기":"만세하기";hands.setAttribute("aria-pressed",String(value));}
  hands.onclick=()=>{
    if(!current||!seat)return;
    showHands(!raised);queue.push({action:"hands",id:token(),kind:current.kind,ticket:seat.ticket,raised});wake();
  };
  let firstPerson=true,pendingTurn=0,lookYaw=0,lookPitch=0;
  function centerLook(){lookYaw=0;lookPitch=0;}
  function turnLook(yaw,pitch){
    lookYaw=((lookYaw+yaw+180)%360+360)%360-180;
    lookPitch=Math.max(-78,Math.min(78,lookPitch+pitch));
  }
  function showView(){view.textContent="시점 변경";view.setAttribute("aria-label",firstPerson?"동행 시점으로 변경":"탑승 시점으로 변경");view.setAttribute("aria-pressed",String(!firstPerson));}
  const lookHelp="화면을 드래그하거나 I·J·K·L 키로 둘러보세요. Home 키로 시점을 가운데로 돌려요.";
  view.title=lookHelp;panel.setAttribute("aria-description",lookHelp);
  view.onclick=()=>{firstPerson=!firstPerson;centerLook();showView();};
  function canTurn(){return current?.kind==="cups"&&seat&&time()>=current.starts&&time()<current.ends;}
  function turnWheel(delta){
    if(raised)showHands(false);
    pendingTurn=Math.max(-2*Math.PI,Math.min(2*Math.PI,pendingTurn+delta));
    if(Math.abs(pendingTurn)>.035&&!queue.some(c=>c.action==="spin"))wake();
  }
  const releaseHandle=bindCupHandle(document.getElementById("game"),(x,y,dragging)=>pickCup(x,y,seat.seat,dragging),turnWheel,canTurn);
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
    clock.value="탑승 중";
    firstPerson=true;centerLook();showView();
    hands.hidden=true;showHands(false);exit.disabled=definition.id==="wheel";steering.hidden=true;panel.hidden=false;exit.focus({preventScroll:true});wake();
  }
  let lastSlideTicket=null;
  function startedSlide(now){return Boolean(current?.kind.startsWith("beach-")&&seat&&now>=current.starts);}
  function slideDocked(now){return startedSlide(now)&&now>=current.starts+1000*slideArrivalTime(current.kind,seat.seat);}
  function close(landed=false){
    const destination=landed===true&&current&&rideDefinitions.get(current.kind);
    if(intent?.kind.startsWith("beach-")){
      lastSlideTicket=intent.ticket;
      rides=rides.map(r=>r.kind===intent.kind?{...r,riders:r.riders.filter(p=>p.ticket!==lastSlideTicket)}:r);
    }
    const visible=!panel.hidden||picker.active;
    picker.close();
    firstPerson=true;centerLook();
    hands.hidden=true;showHands(false);exit.disabled=false;
    releaseHandle();pendingTurn=0;actions.hidden=true;
    intent=current=seat=null;input.clear();lastDrive="";lastDriveTime=seq=0;panel.hidden=true;
    if(visible)onFinish(destination?.exit,destination?.name);
  }
  function stop(){
    if(!intent||queue.some(c=>c.action==="leave"&&c.ticket===intent.ticket))return;
    const now=time();
    if(intent.kind==="wheel"&&(!seat||wheelExitAt(seat.seat,now)>now))return;
    if(startedSlide(now)&&!slideDocked(now))return;
    queue.push({action:"leave",kind:intent.kind,ticket:intent.ticket,id:token()});
    if(intent.kind!=="wheel")close(Boolean(slideDocked(now)));wake();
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
    if(event.code==="KeyG"&&canTurn()){event.preventDefault();event.stopImmediatePropagation();turnWheel(.36);return;}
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
    get pending(){return queue.length>0||canTurn()&&Math.abs(pendingTurn)>.035;},
    get rides(){return rides;},
    dragLook(dx,dy){if(intent)turnLook(dx*.34,-dy*.26);},
    start(definition){
      if(intent||picker.active)return;
      picker.show(definition,rides);wake();
    },
    packet(now){
      if(queue.length)return queue[0];
      if(canTurn()&&Math.abs(pendingTurn)>.025){
        const cmd={action:"spin",kind:"cups",id:token(),ticket:seat.ticket,delta:pendingTurn};
        pendingTurn=0;queue.push(cmd);return cmd;
      }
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
      rides=data.amusementRides.map(ride=>{
        if(!ride.kind.startsWith("beach-"))return ride;
        // In-flight sessions created before an update can have a shorter unload interval.
        const ends=Math.max(ride.ends,ride.starts+rideDefinitions.get(ride.kind).duration*1000);
        const riders=lastSlideTicket?ride.riders.filter(p=>p.id!==id||p.ticket!==lastSlideTicket):ride.riders;
        return {...ride,ends,riders};
      });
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
        actions.hidden=false;panel.hidden=false;steering.hidden=shared.kind!=="bumper";
      }else if(intent&&!queue.some(cmd=>cmd.action==="join"&&cmd.id===intent.ticket)){
        if(startedSlide(time())){
          if(time()>=current.ends){close(true);return;}
          // A delayed room snapshot must not pull the local rider off the moving tube.
          rides=rides.filter(r=>r.kind!==current.kind).concat(current);
          return;
        }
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
        if(!enabled||!canBoard(picker.active,player))close();
        else if(count!==rides.length||Math.floor(now/100)!==lastPickerTick){lastPickerTick=Math.floor(now/100);picker.refresh(rides);}
      }
      for(const ride of rides)advanceCars(ride,now);
      if(!intent)return null;
      if(!enabled||!startedSlide(now)&&!canBoard(rideDefinitions.get(intent.kind),player)){stop();return null;}
      if(!current)return null;
      if(current.ends<=now){close(startedSlide(now));return null;}
      const wheel=current.kind==="wheel",exitAt=wheel?wheelExitAt(seat.seat,now):now;
      exit.disabled=wheel&&(exitAt>now||queue.some(c=>c.action==="leave"))||(startedSlide(now)&&!slideDocked(now));
      const remaining=slideDocked(now)?"하차 가능":current.waitingForRiders?"탑승 대기 "+current.riders.length+"/5":wheel?(exitAt>now?"하차까지 "+Math.ceil((exitAt-now)/1000)+"초":"하차 가능 · "+Math.ceil((wheelDock(now).closes-now)/1000)+"초"):now<current.starts?"출발까지 "+Math.ceil((current.starts-now)/1000)+"초":Math.ceil((current.ends-now)/1000)+"초";
      if(clock.value!==remaining)clock.value=remaining;
      const elapsed=(now-current.starts)/1000,reducedMotion=motion.matches;
      const speed=firstPerson&&!reducedMotion?rideForces(current.kind,elapsed,seat.seat).speed:0;
      return {id:current.kind,seat:seat.seat,firstPerson,lookYaw,lookPitch,elapsed,reducedMotion,speed,raised,handPreview:current.kind==="cups"?pendingTurn+(queue.find(c=>c.action==="spin")?.delta??0):0};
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
