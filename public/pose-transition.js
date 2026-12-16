// Blend only the presentation skeleton. The actual movement, inputs,
// network state and ride clocks remain authoritative throughout.
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function state(model,p,seat,ride){
  if(ride)return "ride-"+ride;
  if(model.swimStroke)return model.swimStroke.idle?"float":"swim";
  if(model.wasCycling)return p.bikeRide?.driver?"pillion":"cycle";
  if(p.bus)return "bus";
  if(p.sport)return p.sport;
  if(seat)return seat.ground?"ground":seat.footBath?"bath":"sit";
  const mode=p.coast?.mode;
  if(mode&&mode!=="walk")return mode;
  if(p.fishing)return "fishing-"+(p.fishing.stage??"ready");
  if(p.gesture?.kind)return p.gesture.kind;
  if(p.itemUse)return p.itemUse;
  return "stand";
}
const bicycle=k=>k==="cycle"||k==="pillion";
const swimming=k=>k==="float"||k==="swim";
function track(model){
  const joints=[model.body,model.pelvis,model.chest,model.headJoint];
  for(const part of [...model.legs,...model.arms])joints.push(part.upper,part.lower,part.end);
  const snapshot=()=>joints.map(node=>({p:node.position.clone(),q:node.quaternion.clone()}));
  return {joints,last:snapshot(),from:snapshot(),root:model.group.position.clone(),
    offset:model.group.position.clone(),age:0,duration:0};
}

export function joinPose(model,p,dt,seat,ride){
  const key=state(model,p,seat,ride),g=model.group;
  const m=model.motionBlend??=track(model);
  if(m.key!==key){
    const old=m.key;
    m.key=key;
    const bike=bicycle(old)||bicycle(key),water=swimming(old)||swimming(key);
    m.duration=!old||m.root.distanceToSquared(g.position)>5?0:
      bike?.56:water?(swimming(old)&&swimming(key)?.32:.54):seat||old==="sit"?.34:.22;
    if(model.bike)model.bike.group.position.x=0;
    m.age=0;m.bike=bike;m.water=water;m.enter=bicycle(key);
    m.offset.subVectors(m.root,g.position);
    // Carry over the height change on the shore, without dragging the
    // swimmer backwards against their own movement.
    if(water||bike){m.offset.x=0;m.offset.z=0;}
    if(Math.abs(m.offset.y)>1.65)m.offset.y=0;
    const swap=m.from;m.from=m.last;m.last=swap;
  }
  if(m.age<m.duration){
    m.age=Math.min(m.duration,m.age+dt);
    const u=m.age/m.duration,t=ease(u),arc=Math.sin(Math.PI*t);
    g.position.addScaledVector(m.offset,1-t);
    for(let i=0;i<m.joints.length;i++){
      const node=m.joints[i],prev=m.from[i];
      const delay=m.bike?(i>=10?.02:i>=7?.20:.10):m.water?(i<4?0:i>=10?.08:.14):0;
      const f=m.bike&&i>=10&&m.enter?ease(u/.71):ease((u-delay)/(1-delay));
      node.position.lerp(prev.p,1-f);
      node.quaternion.slerp(prev.q,1-f);
    }
    if(m.bike){
      // Reach the bars first, shift weight over the saddle, then roll
      // the outside knee across the step-through frame.
      const ride=m.enter?t:1-t;
      // The bike comes in from beside the planted foot. Its offset is
      // local, so the rider can start steering before the mount finishes.
      if(model.bike?.group.visible)model.bike.group.position.x=.256*(1-ease(ride/.73));
      model.body.position.x-=.089*arc;
      model.pelvis.position.y+=.059*arc;
      model.chest.rotation.x+=.19*arc;
      model.legs[1].upper.rotation.z+=.52*arc;
      model.legs[1].upper.rotation.x-=.47*arc;
      model.legs[1].lower.rotation.x+=.47*arc;
      model.legs[0].upper.rotation.z-=.12*arc;
      if(ride<.68){
        const foot=model.legs[0].end;
        foot.updateWorldMatrix(true,false);
        const bottom=foot.matrixWorld.elements[13]-g.matrixWorld.elements[13]-.067;
        model.body.position.y-=Math.max(0,bottom)*(1-ease((ride-.26)/.42));
      }
    }
    if(m.water){
      model.headJoint.rotation.x-=.13*arc;
      model.chest.rotation.x+=.083*arc;
      g.position.y+=.043*arc;
    }
  }
  m.root.copy(g.position);
  for(let i=0;i<m.joints.length;i++){
    const n=m.joints[i],s=m.last[i];
    s.p.copy(n.position);s.q.copy(n.quaternion);
  }
}
