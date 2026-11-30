export const cupSeatDistance=.55,cupRim=.43,cupHubHeight=1.06,cupSeatHeight=.27;

// Move with the rim, then slide one hand back along its near arc while the other pulls.
export function cupGrip(angle,index,target){
  const stride=.62,turn=angle/stride+index*.5,phase=turn-Math.floor(turn);
  const reach=phase<.76?phase:.76*(1-(phase-.76)/.24);
  const a=(index?1:-1)*.46+stride*(.38-reach);
  return target.set(cupRim*Math.sin(a),cupHubHeight-cupSeatHeight,cupSeatDistance-cupRim*Math.cos(a));
}

// A pushed cup coasts with exponential drag. Integrating velocity gives the
// same continuous angle on every client, even between room updates.
export function cupMotion(state,now){
  if(!state)return {angle:0,speed:0,hand:0};
  const dt=Math.max(0,(now-state.at)/1000),decay=Math.exp(-dt/1.6);
  return {angle:state.angle+state.speed*1.6*(1-decay),speed:state.speed*decay,hand:state.hand};
}
export function turnCup(state,now,delta){
  const motion=cupMotion(state,now);
  return {at:now,angle:motion.angle,speed:Math.min(4.5,motion.speed+Math.abs(delta)*.88),hand:motion.hand+delta};
}

// Capture only drags that start on the hub of the player's own cup. Other
// pointers still use the game's orbit and movement controls.
export function bindCupHandle(surface,pick,turn,enabled){
  let pointer=null,angle=null;
  function consume(e){e.preventDefault();e.stopImmediatePropagation();}
  function release(){if(pointer!==null&&surface.hasPointerCapture(pointer))surface.releasePointerCapture(pointer);pointer=angle=null;}
  window.addEventListener("pointerdown",e=>{
    if(pointer!==null||e.button!==0||!surface.contains(e.target)||e.target.closest?.("button,input,a,dialog")||!enabled())return;
    const a=pick(e.clientX,e.clientY,false);
    if(a==null)return;
    pointer=e.pointerId;angle=a;surface.setPointerCapture(pointer);consume(e);
  },true);
  window.addEventListener("pointermove",e=>{
    if(e.pointerId!==pointer)return;
    consume(e);
    if(!enabled()){release();return;}
    const next=pick(e.clientX,e.clientY,true);
    if(next!==null&&angle!==null){
      const d=next-angle;
      turn(Math.atan2(Math.sin(d),Math.cos(d)));
    }
    angle=next;
  },true);
  for(const name of ["pointerup","pointercancel","lostpointercapture"])
    window.addEventListener(name,e=>{if(e.pointerId===pointer){consume(e);release();}},true);
  window.addEventListener("blur",release);
  return release;
}
