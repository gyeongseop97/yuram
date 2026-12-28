import {fishSpecies,newFishingLine,canRetrieve} from "./sea-fishing.js";

const storageKey="yuram-sea-fishing:v1";
const captions={
  ready:"방향을 잡고 길게 눌렀다 놓아 던지세요.",windup:"놓으면 던져요",cast:"",wait:"찌를 보세요. 살짝 감거나 좌우로 움직이면 미끼가 움직여요.",
  bite:"지금 챔질!",fight:"",retrieve:"찌를 거두는 중이에요.",caught:"",miss:""
};
const labels={ready:"던지기",windup:"놓아 던지기",cast:"던지는 중",wait:"줄 감기",bite:"챔질",fight:"줄 감기",caught:"",miss:""};
const lost={retrieved:"미끼를 회수했어요.",missed:"물고기가 미끼를 놓쳤어요.",snapped:"줄이 끊어졌어요.",escaped:"줄이 풀려 물고기가 달아났어요."};
export function createSeaFishing(hud,{game,now,publish,splash,cue,finish,putAway,heading,look}){
  const action=hud.querySelector("[data-line]"),status=hud.querySelector("[role=status]");
  const gauge=hud.querySelector("meter"),gaugeLabel=hud.querySelector("[data-meter-label]");
  const touch=matchMedia("(pointer:coarse)");
  const book=hud.querySelector("details"),recordList=book.querySelector("ul");
  const retrieveButton=hud.querySelector("[data-retrieve]");
  let draggingMouse=false;
  const locked=()=>document.pointerLockElement===game;
  function lockMouse(){
    if(touch.matches||locked()||!game.requestPointerLock)return;
    try{
      game.requestPointerLock()?.catch(()=>{});
    }catch{}
  }
  let line=null,input=null,steering=new Set(),previous="",lastText="",lastSent=0,previousState="",nextClick=0,recordBook={};
  try{const saved=JSON.parse(localStorage.getItem(storageKey));if(saved&&typeof saved==="object")recordBook=saved;}catch{}
  function records(){
    const species=fishSpecies.filter(fish=>Number.isFinite(recordBook[fish.name]?.size));
    book.querySelector("summary").textContent="어획 기록 "+species.length+"/"+fishSpecies.length;
    recordList.replaceChildren(...species.map(({name})=>{
      const row=document.createElement("li"),r=recordBook[name];
      row.textContent=name+" · "+r.size+" cm · "+r.count+"마리";return row;
    }));
    if(!species.length){const row=document.createElement("li");row.textContent="아직 잡은 물고기가 없어요.";recordList.append(row);}
  }
  function refresh(t,force=false){
    const f=line.pose,phase=f.phase,transition=previous!==phase;
    if(transition){
      if(phase==="ready")line.aim(heading()-f.bearing);
      if(phase==="wait"||phase==="bite"||phase==="caught")splash();
      if(phase==="cast")cue("cast");
      if(phase==="miss"&&line.outcome==="snapped")cue("snap");
      if(phase==="caught"){
        const fish=line.fish,r=recordBook[fish.name];
        recordBook[fish.name]={size:Math.max(fish.size,r?.size??0),count:(r?.count??0)+1};
        try{localStorage.setItem("yuram-outing:fish",fish.name);localStorage.setItem(storageKey,JSON.stringify(recordBook));}catch{}
        records();
      }
      hud.dataset.phase=phase;action.querySelector("span").textContent=labels[phase]??"";
      retrieveButton.hidden=!canRetrieve(phase);
      action.hidden=!labels[phase];previous=phase;
    }
    let message=captions[phase];
    if(phase==="ready")message=touch.matches?"화면을 밀어 조준 · 던지기를 눌렀다 놓기":
      (locked()?"마우스로 조준":"우클릭 드래그로 조준")+" · 좌클릭을 눌렀다 놓아 던지기";
    if(phase==="ready"&&line.outcome==="dry")message="이 방향은 찌가 바다에 닿지 않아요. 물 쪽으로 돌려 다시 던져 보세요.";
    if(phase==="fight")message=f.tension>.74?"줄이 팽팽해요! 손을 놓으세요.":f.surge?"물고기가 치고 나가요!":"힘이 빠졌어요. 줄을 감으세요.";
    if(phase==="caught")message=line.fish.name+" "+line.fish.size+" cm 잡았어요!";
    if(phase==="miss")message=lost[line.outcome];
    if(lastText!==message){status.textContent=message;lastText=message;}
    if(f.reel&&(phase==="fight"||phase==="wait")&&t>=nextClick){cue("reel",f.tension);nextClick=t+125+f.tension*90;}
    const meter=phase==="fight"||phase==="windup";
    gaugeLabel.hidden=!meter;
    if(meter){gauge.value=phase==="fight"?f.tension:f.charge;if(transition)gaugeLabel.firstElementChild.textContent=phase==="fight"?"줄 장력":"던지는 힘";}
    action.classList.toggle("pressed",input!=null);
    if(force||transition||t-lastSent>=220){
      const signature=JSON.stringify(f);
      if(signature!==previousState){publish(phase==="caught"?{...f,species:line.fish.name}:f,force||transition);previousState=signature;}
      lastSent=t;
    }
  }
  function press(id){
    if(!line||input!=null)return;
    book.open=false;input=id;const t=now();line.press(t);refresh(t,true);
  }
  function release(id,cancel=false){
    if(!line||input!==id)return;
    input=null;const t=now();line.release(t,cancel);refresh(t,true);
  }
  function neutral(){
    draggingMouse=false;steering.clear();if(input!=null)release(input,true);
  }
  function stop(){
    if(!line)return;
    line=null;input=null;draggingMouse=false;steering.clear();hud.hidden=true;book.open=false;
    if(locked())document.exitPointerLock();
    hud.closest(".scene-wrap").classList.remove("fishing-active");publish(null,true);finish();
  }
  function pointerTarget(target){
    target.addEventListener("pointerdown",e=>{
      if(!line||e.button!==0)return;
      if(input!=null)return;
      e.preventDefault();e.stopImmediatePropagation();target.setPointerCapture(e.pointerId);press(e.pointerId);
    },true);
    for(const type of ["pointerup","pointercancel","lostpointercapture"])target.addEventListener(type,e=>{
      if(input!==e.pointerId)return;
      e.preventDefault();e.stopImmediatePropagation();release(e.pointerId,type!=="pointerup");
    },true);
  }
  pointerTarget(action);
  function lookAround(dx,dy){
    if(!line)return;
    look(dx*.34,dy*.26);line.aim(heading()-line.pose.bearing);
  }
  // Mouse buttons can be chorded. Pointerdown alone only reports the first one.
  game.addEventListener("mousedown",e=>{
    if(!line||e.sourceCapabilities?.firesTouchEvents||e.target.closest("button,input,details,dialog"))return;
    if(e.button===2){e.preventDefault();draggingMouse=true;lockMouse();}
    if(e.button===0){e.preventDefault();press("mouse");}
  });
  window.addEventListener("mousemove",e=>{if(line&&(locked()||draggingMouse))lookAround(e.movementX,e.movementY);});
  window.addEventListener("mouseup",e=>{
    if(e.button===0)release("mouse");
    if(e.button===2)draggingMouse=false;
  });
  document.addEventListener("pointerlockchange",()=>{
    if(!line&&locked()){document.exitPointerLock();return;}
    if(line&&!locked())neutral();
  });
  function retrieve(){
    if(!line||!canRetrieve(line.pose.phase))return;
    input=null;steering.clear();const t=now();line.retrieve(t);refresh(t,true);
  }
  retrieveButton.onclick=retrieve;
  action.addEventListener("click",e=>{
    if(!line||e.detail!==0)return;
    if(input==="accessible")release("accessible");else press("accessible");
  });
  function finishFishing(){if(line){putAway();stop();}}
  hud.querySelector("[data-stop]").onclick=finishFishing;
  window.addEventListener("blur",neutral);
  return {
    get active(){return !!line;},stop,neutral,lookAround,
    open(foot,bearing){
      line=newFishingLine(foot,now(),bearing);previous="";previousState="";lastText="";input=null;
      records();hud.hidden=false;hud.closest(".scene-wrap").classList.add("fishing-active");refresh(now(),true);lockMouse();
    },
    key(e,down){
      if(!line)return false;
      if(!down){
        if(e.code==="Space")release("keyboard");
        steering.delete(e.code);
        return false;
      }
      if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest("input,textarea,select,[contenteditable=true],dialog"))return false;
      if(e.code==="Escape"){if(locked())document.exitPointerLock();else stop();return true;}
      if(e.code==="KeyR"){if(!e.repeat)retrieve();return true;}
      if(e.code==="KeyE"){if(!e.repeat)finishFishing();return true;}
      if(e.target.closest("button,summary")&&(e.code==="Space"||e.code==="Enter")&&!action.contains(e.target))return false;
      if(e.code==="Space"){if(!e.repeat)press("keyboard");return true;}
      if(["KeyA","ArrowLeft","KeyD","ArrowRight"].includes(e.code)){steering.add(e.code);return true;}
      return ["KeyW","KeyS","ArrowUp","ArrowDown","KeyQ","KeyE","KeyF","KeyG","KeyR","KeyT","ShiftLeft","ShiftRight"].includes(e.code);
    },
    tick(t,stick,effects){
      if(!line)return;
      const key=Number(steering.has("KeyD")||steering.has("ArrowRight"))-Number(steering.has("KeyA")||steering.has("ArrowLeft"));
      const bearing=line.pose.bearing;
      line.tick(t,Math.max(-1,Math.min(1,key+stick)),effects);
      const turn=(line.pose.bearing-bearing+540)%360-180;
      if(turn)look(turn,0);
      refresh(t);
    }
  };
}
