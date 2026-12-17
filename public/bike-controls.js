const rad=Math.PI/180;
const limit=(x,max)=>Math.max(-max,Math.min(max,x));

// Heading points north at zero degrees. Keep turn as radians per second, so a
// slow frame does not feed a larger steering impulse into the next frame.
export function cycleInput(state,heading,x,y,dt,scooter=false){
  const demand=Math.min(1,Math.hypot(x,y));
  if(!demand||!(dt>0)){state.power=state.turn=0;return null;}
  if(state.scooter!==undefined&&state.scooter!==scooter)state.power=state.turn=0;
  state.scooter=scooter;
  const desired=Math.atan2(x,-y);
  const steps=Math.max(1,Math.min(32,Math.ceil(dt*120))),step=dt/steps;
  const damping=scooter?42:34,steer=-Math.expm1(-step*damping);
  const accelerate=-Math.expm1(-step*(scooter?7:5.8)),brake=-Math.expm1(-step*13);
  let a=heading*rad,power=state.power||0,rate=state.turn||0,dx=0,dy=0;
  for(let i=0;i<steps;i++){
    const offset=desired-a;
    let angle=Math.atan2(Math.sin(offset),Math.cos(offset));
    // Hold the chosen side of a U-turn through stick jitter at the rear axis.
    if(Math.abs(angle)>3.06)angle=(rate<0?-1:1)*Math.abs(angle);
    const goal=demand*Math.max(.045,.5+.5*Math.cos(angle))**1.18;
    const nextPower=power+(goal-power)*(goal<power?brake:accelerate);
    const maxTurn=scooter?7.2-3.6*nextPower:6.6-3.8*nextPower;
    // Damped steering for diagonal keys and analog turns. Scooters have a
    // shorter wheelbase and can turn more tightly at cruising speed.
    const target=limit(angle*damping*.25,maxTurn);
    let nextRate=rate+(target-rate)*steer;
    let arc=(rate+nextRate)*.5*step;
    if(arc*angle>=0&&Math.abs(arc)>=Math.abs(angle)){arc=angle;nextRate=0;}
    // Integrate the curve itself, not a straight step along its end bearing.
    const mid=a+arc*.5,speed=(power+nextPower)*.5;
    dx+=Math.sin(mid)*speed;dy-=Math.cos(mid)*speed;
    a+=arc;rate=nextRate;power=nextPower;
  }
  state.turn=rate;state.power=power;
  return {x:dx/steps,y:dy/steps,heading:(a/rad%360+360)%360};
}

export function bicyclePose(actor,turn,dt,speed,active){
  const rate=active&&dt>0?limit(Math.atan2(Math.sin(turn),Math.cos(turn))/dt,5):0;
  const steering=limit(Math.atan2(.836*rate,Math.max(3,speed)),.42);
  const roll=-limit(Math.atan(rate*speed/18)*.46,.27);
  actor.handle=(actor.handle||0)+(steering-(actor.handle||0))*(-Math.expm1(-dt*14));
  actor.bankAngle=(actor.bankAngle||0)+(roll-(actor.bankAngle||0))*(-Math.expm1(-dt*8));
}
