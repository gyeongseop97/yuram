const rad=Math.PI/180;
const limit=(x,max)=>Math.max(-max,Math.min(max,x));

// Integrate heading, not the end position. A U-turn sheds speed first and
// continues around the same side even when a stick crosses the rear axis.
export function cycleInput(state,heading,x,y,dt){
  const demand=Math.min(1,Math.hypot(x,y));
  if(!demand||!(dt>0)){state.power=state.turn=0;return null;}
  const desired=Math.atan2(x,-y);
  const offset=desired-heading*rad;
  let angle=Math.atan2(Math.sin(offset),Math.cos(offset));
  if(Math.abs(angle)>3.06)angle=(state.turn<0?-1:1)*Math.abs(angle);
  const power=state.power||0;
  const alignment=Math.max(.045,.5+.5*Math.cos(angle));
  const goal=demand*alignment**1.18;
  state.power=goal+(power-goal)*Math.exp(-dt*(goal<power?13:5.8));
  const maxTurn=6.6-3.8*state.power;
  const arc=limit(angle*(-Math.expm1(-dt*11)),maxTurn*dt);
  state.turn=arc;
  const a=heading*rad+arc;
  // Carry the new bearing through a blocked turn so reversing against a
  // wall never requires the player to dismount.
  return {x:Math.sin(a)*state.power,y:-Math.cos(a)*state.power,heading:(heading+arc/rad+360)%360};
}

export function bicyclePose(actor,turn,dt,speed,active){
  const rate=active&&dt>0?limit(Math.atan2(Math.sin(turn),Math.cos(turn))/dt,5):0;
  const steering=limit(Math.atan2(.836*rate,Math.max(3,speed)),.42);
  const roll=-limit(Math.atan(rate*speed/18)*.46,.27);
  actor.handle=(actor.handle||0)+(steering-(actor.handle||0))*(-Math.expm1(-dt*14));
  actor.bankAngle=(actor.bankAngle||0)+(roll-(actor.bankAngle||0))*(-Math.expm1(-dt*8));
}
