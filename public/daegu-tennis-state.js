// Compact room snapshot. The parabola is enough for every spectator to
// reconstruct the flight and both bounces on their own server clock.
const bounded=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const timestamp=t=>bounded(t,0,9999999999999);
const sign=x=>x===1||x===-1;
const points=x=>Number.isInteger(x)&&bounded(x,0,5);
export function validTennis(r){
  if(!r||r.kind!=="tennis"||!timestamp(r.start)||!bounded(r.h,-100,1100)||
     !Number.isInteger(r.court)||!bounded(r.court,0,9)||!sign(r.side)||
     !points(r.mine)||!points(r.theirs)||!bounded(r.botX,-7,7)||!bounded(r.botZ,-14,-2)||
     !timestamp(r.swing)||!timestamp(r.botSwing)||!sign(r.swingSide)||!sign(r.botSide))return false;
  const s=r.shot;
  return s===null||Boolean(s&&timestamp(s.at)&&typeof s.serve==="boolean"&&
    bounded(s.x,-8,8)&&bounded(s.y,.084,2.5)&&bounded(s.z,-15,16)&&
    bounded(s.vx,-24,24)&&bounded(s.vy,-6,12)&&bounded(s.vz,-34,34)&&Math.abs(s.vz)>1);
}
