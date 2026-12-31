import {serviceStations} from "./daegu-west-service.js";
export const serviceTime=Object.freeze({fuel:5000,wash:7000,fix:6000});
export const serviceSpeed=.45;
export function serviceNear(car){
  if(!car)return null;
  for(const p of serviceStations){
    if(Math.abs(car.x-p.x)<=p.radius&&Math.abs(car.z-p.z)<=p.radius)return p;
  }
  return null;
}
export function serviceStart(car,kind,now){
  if(!Object.hasOwn(serviceTime,kind)||Math.hypot(car.speed,car.slide||0)>serviceSpeed)return null;
  const station=serviceNear(car);
  if(!station)return null;
  const at=Math.floor(now);
  return {kind,station,at,end:at+serviceTime[kind]};
}
export function serviceStep(work,car,stats,now){
  if(serviceNear(car)!==work.station||Math.hypot(car.speed,car.slide||0)>serviceSpeed)return "cancel";
  if(now<work.end)return "busy";
  if(work.kind==="fuel")stats.fuel=100;
  if(work.kind==="wash")stats.dust=0;
  if(work.kind==="fix")stats.condition=100;
  return "done";
}

// Only persist mechanical state with the rental record. Do not copy it into
// multiplayer movement messages or resume a half-finished job on reconnect.
const meters=new WeakMap();
export const serviceStats=vehicle=>meters.get(vehicle);
export function attachStats(vehicle,stored){
  const clean=(n,fallback)=>Number.isFinite(n)?Math.min(100,Math.max(0,n)):fallback;
  const stats={fuel:clean(stored?.fuel,100),dust:clean(stored?.dust,0),condition:clean(stored?.condition,100)};
  meters.set(vehicle,stats);
  return stats;
}
export function parkStats(from,to){
  if(to&&meters.has(from))meters.set(to,meters.get(from));
}
