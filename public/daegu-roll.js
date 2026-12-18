// One shared clock for the body, wheels, seats and chase camera. The local
// car faces +Z, so a positive bank tips it onto its right side (-X).
export const rollDuration=2400;
const side=Math.PI/2;

export function rollAngle(obj,time){
  const t=time-obj?.rollAt;
  if(!(t>0&&t<rollDuration)||Math.abs(obj.rollSide)!==1)return 0;
  let angle;
  if(t<460){
    // Momentum carries the body up over its outer tyres. It slows as the
    // centre of mass rises, then falls onto the door.
    const u=t/460;
    angle=side*(u+.04*Math.sin(2*Math.PI*u));
  }else if(t<640)angle=side-.105*Math.sin(Math.PI*(t-460)/180);
  else if(t<1500)angle=side;
  else if(t<2180){
    const u=(t-1500)/680;
    angle=side*(1-u*u*(2-u));
  }else{
    const u=(t-2180)/(rollDuration-2180);
    angle=.085*Math.sin(Math.PI*u)*(1-u);
  }
  return obj.rollSide*angle;
}

// Pivot about the lower corner instead of burying the door in the road.
export const rollLift=(angle,width)=>Math.abs(Math.sin(angle))*width*.5;

export function startRoll(car,time,direction){
  if((direction!==1&&direction!==-1)||time-(car.rollAt??-Infinity)<rollDuration+1200)return;
  car.rollAt=time;car.rollSide=direction;
}

// The normal points from the striking car towards the vehicle receiving
// the impulse. Use its actual change of velocity, not either speedometer.
export function rollDirection(target,source,nx,nz,incoming,opposing,kick){
  const closing=incoming+opposing;
  if(incoming<23||incoming<opposing+3||closing<22||kick<12)return 0;
  const a=target.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const across=nx*c+nz*s;
  if(Math.abs(across)*kick>=11)return Math.sign(across);
  // Clipping a rear corner can trip the far wheels. A square rear impact
  // needs a much bigger speed difference, and a nose-to-nose one cannot.
  if(closing<32||nx*s-nz*c<.7)return 0;
  const offset=(target.x-source.x)*c+(target.z-source.z)*s;
  if(Math.abs(offset)<.35&&closing<42)return 0;
  return Math.abs(across)>.12?Math.sign(across):offset<-.01?-1:1;
}
