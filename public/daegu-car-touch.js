// Steering and pedals own separate pointers. Both stay captured when a thumb
// slips outside its button, without turning the camera or moving the other axis.
export function createCarTouch({scene,touch,resetInput,beginManualMove}){
  const byId=id=>document.getElementById(id);
  const setting=byId("car-controls-setting"),storageKey="yuram-car-controls";
  const wheel=byId("car-steering"),stick=byId("joystick");
  const left=byId("car-left"),right=byId("car-right");
  const gas=byId("car-gas"),brake=byId("car-brake"),drift=byId("car-drift");
  const caption=brake.querySelector("span");
  let split=true;
  try{split=localStorage.getItem(storageKey)!=="stick";}catch{/* Session preference only. */}
  setting.querySelector(split?"[value=buttons]":"[value=stick]").checked=true;
  setting.hidden=!touch.matches;
  let active=false,buttons=false,steering=null,pedal=null,canReverse=false,allowDrift=true;
  const input={split:false,turn:0,power:0,brake:false,drift:false};

  function select(owner,button){
    if(owner.key===button)return;
    owner.key?.removeAttribute("data-held");
    owner.key=button;
    button?.setAttribute("data-held","");
    if(owner===steering){
      owner.elapsed=0;
      owner.dir=button===left?-1:button===right?1:0;
      return;
    }
    // A stop never changes into reverse until the player lifts and presses again.
    if(button===gas)owner.power=true;
    if(button===brake)owner.power=false;
    input.brake=button===brake&&!owner.reverse;
    input.drift=button===drift;
    input.power=button===brake?(owner.reverse?-1:0):owner.power?1:0;
  }
  function release(owner){
    if(!owner)return;
    const {id,source}=owner;
    owner.key?.removeAttribute("data-held");
    if(owner===steering){
      steering=null;input.turn=0;
    }else{
      pedal=null;input.power=0;input.brake=input.drift=false;
    }
    if(source.hasPointerCapture(id))source.releasePointerCapture(id);
  }
  function clear(){release(steering);release(pedal);}
  function press(event){
    const key=event.currentTarget,turn=key===left||key===right;
    if(!active||event.button!==0||(key===drift?!allowDrift:!buttons))return;
    event.preventDefault();event.stopPropagation();
    // A separate finger on the brake overrides a held gas/drift pedal.
    // Discard the old pointer so lifting it cannot release the brake.
    const override=key===brake&&pedal&&pedal.key!==brake;
    if(override)release(pedal);
    if(turn?steering:pedal)return;
    const id=event.pointerId,owner={id,source:key};
    if(turn){
      steering=owner;
      const bounds=wheel.getBoundingClientRect();
      owner.center=bounds.left+bounds.width/2;
    }else{
      pedal=owner;
      owner.reverse=key===brake&&canReverse&&!override;
    }
    select(owner,key);beginManualMove();
    byId("game").focus({preventScroll:true});
    try{key.setPointerCapture(id);}catch{/* Window handlers cover lost capture. */}
  }
  function finish(event){
    if(event.pointerId===steering?.id)release(steering);
    if(event.pointerId===pedal?.id)release(pedal);
  }
  function move(event){
    if(!steering&&!pedal)return;
    if(event.pointerType==="mouse"&&!(event.buttons&1)){finish(event);return;}
    if(event.pointerId===steering?.id){
      const dx=event.clientX-steering.center;
      select(steering,Math.abs(dx)<3?null:dx<0?left:right);
    }else if(buttons&&event.pointerId===pedal?.id){
      // Captured events keep the original target. Hit test so one thumb can
      // slide from throttle into a powered drift and back without lifting.
      const over=document.elementFromPoint(event.clientX,event.clientY)?.closest("button");
      if(over===gas||over===brake||allowDrift&&over===drift){
        if(over!==brake)pedal.reverse=false;
        select(pedal,over);
      }
    }
  }
  for(const key of [left,right,gas,brake,drift]){
    key.addEventListener("pointerdown",press);
    key.addEventListener("lostpointercapture",finish);
    key.addEventListener("contextmenu",e=>e.preventDefault());
  }
  for(const type of ["pointerup","pointercancel"])window.addEventListener(type,finish,true);
  window.addEventListener("pointermove",move,{capture:true,passive:true});
  function display(show,drifting=allowDrift){
    const next=show&&split;
    if(active===show&&buttons===next&&allowDrift===drifting)return;
    clear();
    active=show;buttons=next;input.split=next;allowDrift=drifting;
    scene.toggleAttribute("data-car-pad",next);
    stick.setAttribute("aria-label",next?"자동차 방향 조절":"이동 조이스틱");
    gas.hidden=brake.hidden=wheel.hidden=!next;
    drift.hidden=!show||!allowDrift;
  }
  setting.addEventListener("change",e=>{
    split=e.target.value==="buttons";
    try{localStorage.setItem(storageKey,e.target.value);}catch{/* Keep for this session. */}
    resetInput();display(active);
  });
  touch.addEventListener("change",()=>{
    setting.hidden=!touch.matches;resetInput();display(false);
  });
  window.addEventListener("orientationchange",clear);
  function sample(driver,dt,speed,drifting=true){
    display(!!driver&&touch.matches,drifting);
    if(!active)return null;
    if(buttons){
      canReverse=speed<.12;
      const reverse=pedal?.key===brake?pedal.reverse:canReverse;
      const label=reverse?"후진":"브레이크";
      if(caption.textContent!==label){
        caption.textContent=label;brake.setAttribute("aria-label",label);
        brake.toggleAttribute("data-reverse",reverse);
      }
      if(steering){
        // Short taps trim the lane. A sustained press reaches full wheel lock.
        // Keep regular lane changes progressive. A drift reaches lock
        // in 80 ms without losing steering when the thumb returns to gas.
        steering.elapsed+=Math.min(dt,.08)*(input.drift?2:1);
        const t=Math.min(1,steering.elapsed/.16);
        input.turn=steering.dir*(.42+.58*t*t*(3-2*t));
      }
    }
    return input;
  }
  return {clear,sample,get split(){return split;},get buttons(){return buttons;}};
}
