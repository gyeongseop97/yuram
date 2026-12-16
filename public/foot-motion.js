// Integrate a damped velocity exactly over the frame. Using the integral for
// displacement gives the same launch speed and travel at 30, 60 and 120 Hz.
export function integrateStride(body,x,y,dt,air){
  const steering=x!==0||y!==0;
  const rate=air?(steering?4.8:.68):body.vx*x+body.vy*y<0?28:19;
  const weight=1-Math.exp(-rate*dt);
  const dx=x-body.vx,dy=y-body.vy;
  body.vx+=dx*weight;body.vy+=dy*weight;
  body.x=x*dt-dx*weight/rate;body.y=y*dt-dy*weight/rate;
}

// Integrate the cadence instead of snapping a leg to the latest network
// position. A stopped walker finishes the last half stride and settles.
export function advanceGait(actor,dt,speed,sprint,moving,blocked) {
  const normal=2.58+4.095*sprint;
  const effort=Math.min(1.16,Math.max(0,speed/normal));
  const rate=moving?(blocked?.69:(1.39+.72*sprint)*Math.sqrt(effort)):0;
  const decay=moving?13:15;
  const blend=1-Math.exp(-decay*dt);
  const previous=actor.cadence??0;
  actor.cadence=previous+(rate-previous)*blend;
  actor.phase=(actor.phase+rate*dt+(previous-rate)*blend/decay)%1;
  const goal=moving?(blocked?.18:Math.sqrt(Math.min(1,effort))):0;
  actor.stride+=(goal-actor.stride)*(1-Math.exp(-(moving?13:16)*dt));
}

// The hip, shoulder and head all inherit the same lateral beat. Keep it
// separate from stride so damping the upper body never shortens a step.
export function lateralBeat(phase,stride,sprint){
  return Math.sin(2*Math.PI*phase)*stride*(.32+.68*sprint);
}

// Contact is the lowest point of the rolled heel, sole or toe, including
// the bevel of the trainer. Measurements are in the unscaled rig frame.
export function ankleHeight(roll){
  const c=Math.cos(roll),s=Math.sin(roll);
  return .002+Math.max(.127*.785*c+((s<0?-.126:.212))*.763*s,
    .119*.785*c+(s<0?-.158:.244)*.763*s);
}

// Height of the pelvis over the planted ankle. Account for the lateral
// stance of each rig before reserving a small bend at full extension.
export function supportHeight(legLength,hip,stance,phase,sway){
  const reach=legLength-.00013;
  const spread=stance-Math.abs(hip.x);
  const high=ankleHeight(0)-hip.y+Math.sqrt(reach*reach-spread*spread);
  const arc=Math.cos(2*Math.PI*phase);
  return high-(.0011+.0219*arc*arc)*sway;
}

// Estimate impact from the last descending velocity, not from a frame count.
// A critically damped spring absorbs the landing while the feet remain planted.
export function absorbLanding(body,height,lift,dt,enabled){
  if(!enabled||!Number.isFinite(body.footHeight)||dt<=0||dt>.2){
    body.fallSpeed=body.compression=body.recoil=0;
  }else{
    if(body.airborne&&lift<=0){
      body.recoil=Math.min(8,Math.max(0,body.fallSpeed)*.92);
      body.impact=body.recoil/8;
    }
    const speed=(body.footHeight-height)/dt;
    body.fallSpeed=lift>0?Math.min(16,Math.max(0,speed)):0;
    const decay=Math.exp(-17*dt),slope=body.recoil+17*body.compression;
    body.compression=(body.compression+slope*dt)*decay;
    body.recoil=(body.recoil-slope*17*dt)*decay;
  }
  body.footHeight=height;
  body.airborne=enabled&&lift>0;
  return body.compression;
}
