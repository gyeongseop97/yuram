export const cabinCount=16, cabinInterval=6000, wheelLap=cabinCount*cabinInterval;
const mod=(n,m)=>(n%m+m)%m;

// Angle zero puts cabin zero directly above the loading platform. Cabin indices
// increase around the rim, so a positive wheel rotation brings them down in reverse.
export function wheelDock(now){
  const pass=Math.floor((now+cabinInterval/2)/cabinInterval);
  const offset=now-pass*cabinInterval;
  return {pass,cabin:mod(-pass,cabinCount),open:Math.abs(offset)<2500,
    closes:pass*cabinInterval+2500};
}
export function wheelExitAt(seat,now){
  const cabin=seat>>1,dock=wheelDock(now);
  if(dock.open&&dock.cabin===cabin)return now;
  let pass=dock.pass+mod(-cabin-dock.pass,cabinCount);
  if(pass*cabinInterval+2500<=now)pass+=cabinCount;
  return pass*cabinInterval-2499;
}
export function wheelAngle(now){return mod(now,wheelLap)/wheelLap*2*Math.PI;}
