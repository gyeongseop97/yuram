const tapDuration=600;
const dragSlop=pointer=>pointer.touch?11:8;
const buttonSlop=20;
const surfaceControl="button,a,input,textarea,[contenteditable],#joystick,.emote-menu";
const editable="input,textarea,[contenteditable]";
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function bindSceneTouch(scene,shell,{canTap,allowHeldTap,acceptPointer,onBegin,onTap,onDrag,onPinch,onTwoFingerPan}){
  const pointers=new Map(),buttons=new Map();
  let pinch=null;

  function resetPinch(){
    const pair=[...pointers.values()].filter(pointer=>pointer.touch);
    pinch=pair.length===2?{pair,gap:Math.max(12,distance(...pair))}:null;
    if(pinch)for(const pointer of pair)pointer.pinched=true;
  }

  scene.addEventListener("pointerdown",event=>{
    if((event.button!==0&&event.button!==2)||event.target.closest(surfaceControl)||acceptPointer&&!acceptPointer(event))return;
    const touch=event.pointerType==="touch";
    if(pointers.size&&(!touch||pointers.size>=2||!pointers.values().next().value.touch))return;
    if(!pointers.size)onBegin();
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,
      began:event.timeStamp,touch,tap:event.button===0&&!buttons.size&&canTap(event.timeStamp)});
    try{scene.setPointerCapture(event.pointerId);}catch{/* Still finish on document. */}
    resetPinch();
  });

  shell.ownerDocument.addEventListener("pointermove",event=>{
    const pointer=pointers.get(event.pointerId);
    if(!pointer)return;
    const {x:previousX,y:previousY}=pointer;
    pointer.x=event.clientX;pointer.y=event.clientY;
    if(pinch){
      const gap=Math.max(12,distance(...pinch.pair));
      onPinch(Math.log(gap/pinch.gap)*7);
      onTwoFingerPan?.((pointer.x-previousX)/2,(pointer.y-previousY)/2);
      pinch.gap=gap;
      return;
    }
    if(!pointer.dragged){
      if(Math.hypot(pointer.x-pointer.startX,pointer.y-pointer.startY)<dragSlop(pointer))return;
      pointer.dragged=true;
      onDrag(pointer.x-pointer.startX,pointer.y-pointer.startY,pointer.x,pointer.y);
    }else onDrag(pointer.x-previousX,pointer.y-previousY,pointer.x,pointer.y);
  },true);

  function finishScenePointer(event,activate){
    const pointer=pointers.get(event.pointerId);
    if(!pointer)return;
    const wasPinching=Boolean(pinch);
    pointers.delete(event.pointerId);resetPinch();
    if(wasPinching){
      const remaining=pointers.values().next().value;
      remaining.startX=remaining.x;remaining.startY=remaining.y;remaining.dragged=false;
    }
    if(activate&&pointer.tap&&!pointer.pinched&&!pointer.dragged&&canTap(pointer.began)&&
      (!pointer.touch||event.timeStamp-pointer.began<tapDuration||allowHeldTap?.())&&
      Math.hypot(event.clientX-pointer.startX,event.clientY-pointer.startY)<dragSlop(pointer))onTap(event.clientX,event.clientY,pointer.began);
  }
  // Track each physical press independently. A thumb on the stick may be
  // the only primary pointer, so relying on native click drops the other taps.
  // Sliders, charge buttons and continuous driving controls have their own handlers.
  const doc=shell.ownerDocument;
  const recent=[];
  const tapTarget="button:not([data-key]),#mobile-settings>summary";
  function remember(id,x,y){
    if(recent.length>=8)recent.shift();
    recent.push({id,x,y,at:performance.now()});
  }
  function prune(event,down=false){
    const now=performance.now();
    for(let i=recent.length-1;i>=0;i--){
      const tap=recent[i];
      if(now-tap.at>700||down&&(event.pointerId===tap.id||
         Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<=buttonSlop))recent.splice(i,1);
    }
  }
  doc.addEventListener("pointerdown",event=>{
    // A real second press (including a hardware mouse) must never be debounced.
    prune(event,true);
    if(event.pointerType!=="touch"||!event.isPrimary)return;
    // Recover if the browser dropped the previous up during app switching.
    for(const [id,pointer] of pointers)if(pointer.touch)pointers.delete(id);
    buttons.clear();pinch=null;
  },true);
  shell.addEventListener("pointerdown",event=>{
    if(event.pointerType!=="touch"||event.button!==0)return;
    const button=event.target.closest(tapTarget);
    if(!button||button.disabled||button.closest("[data-drive]"))return;
    // Keep native focus, scrolling and primary clicks in panels. A second
    // finger still needs a tap when the joystick owns the primary touch.
    const panel=button.closest("#mobile-settings,#map-panel,#car-controls,#drive-order");
    if(button.closest("[data-native-touch]")&&(!panel||event.isPrimary))return;
    for(const pointer of pointers.values())pointer.tap=false;
    const scroll=button.closest("[data-scroll-actions]")??panel;
    buttons.set(event.pointerId,{button,x:event.clientX,y:event.clientY,moved:false,
      target:button.dataset.actionTarget,scroll,left:scroll?.scrollLeft,top:scroll?.scrollTop});
    // Pointer capture does not disable browser scrolling. CSS leaves the
    // appropriate axis open on action lists and the horizontal quick bar.
    try{button.setPointerCapture(event.pointerId);}catch{/* Document listeners also work without capture. */}
    if(!scroll)event.preventDefault();
  });
  doc.addEventListener("pointermove",event=>{
    const press=buttons.get(event.pointerId);
    if(press&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>buttonSlop)press.moved=true;
  },true);
  function finishButton(event,activate){
    const press=buttons.get(event.pointerId);
    if(!press)return;
    const {button,scroll}=press;
    if(event.type==="lostpointercapture"&&button.hasPointerCapture(event.pointerId))return;
    buttons.delete(event.pointerId);
    const x=event.clientX,y=event.clientY;
    remember(event.pointerId,x,y);
    if(!activate||press.moved||!button.isConnected||button.disabled||
       button.closest("[hidden],[inert]")||press.target!==button.dataset.actionTarget||
       Math.hypot(x-press.x,y-press.y)>buttonSlop)return;
    if(scroll&&(Math.abs(scroll.scrollLeft-press.left)>3||Math.abs(scroll.scrollTop-press.top)>3))return;
    const hit=doc.elementFromPoint(x,y);
    if(!hit)return;
    if(!button.contains(hit)){
      // A little finger drift beyond the rim is fine. Never transfer a
      // press to a neighbour, or click through an open panel.
      if(hit.closest("button,a,input,select,summary,dialog,[role=button]"))return;
      const r=button.getBoundingClientRect();
      if(!r.width||!r.height||x<r.left-8||x>r.right+8||y<r.top-8||y>r.bottom+8||
         !button.contains(doc.elementFromPoint(press.x,press.y)))return;
    }
    button.click();
  }
  for(const type of ["pointerup","pointercancel","lostpointercapture"]){
    doc.addEventListener(type,event=>{
      if(type!=="lostpointercapture"||!scene.hasPointerCapture(event.pointerId))
        finishScenePointer(event,type==="pointerup");
      finishButton(event,type==="pointerup");
    },true);
  }

  // Some browsers dispatch click even after preventDefault on pointerdown.
  // It may be a MouseEvent targeting a dialog outside the shell, or even
  // another button that appeared in place of the first. Match the release,
  // never the button alone. Leave keyboard and scripted clicks untouched.
  doc.addEventListener("click",event=>{
    if(!event.isTrusted||!recent.length||(!event.detail&&event.pointerType!=="touch"))return;
    prune(event);
    if(!recent.some(tap=>event.pointerType==="touch"&&event.pointerId===tap.id||
      Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<=buttonSlop))return;
    event.preventDefault();event.stopImmediatePropagation();
  },true);

  for(const type of ["contextmenu","dragstart","selectstart"]){
    shell.addEventListener(type,event=>{if(!event.target.closest(editable))event.preventDefault();});
  }

  return function clearSceneTouch(){
    const sceneIds=[...pointers.keys()],pressed=[...buttons];
    pointers.clear();buttons.clear();pinch=null;
    for(const id of sceneIds)if(scene.hasPointerCapture(id))scene.releasePointerCapture(id);
    for(const [id,{button,x,y}] of pressed){
      remember(id,x,y);
      if(button.hasPointerCapture(id))button.releasePointerCapture(id);
    }
  };
}
