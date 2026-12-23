import {surfaceAt} from "./daegu-art-grid.js";
import {obstacleAt,obstacleCount} from "./daegu-obstacles.js";

// Defer the height sample until a trunk or railing is actually in reach.
// A long relocation (e.g. a station transfer) only tests the new endpoint.
export function walkClear(p,from){
  if(!obstacleCount())return true;
  if(obstacleAt(p.x,p.z,.23,surfaceAt))return false;
  if(!from)return true;
  const dx=p.x-from.x,dz=p.z-from.z,d=Math.hypot(dx,dz);
  if(d<.18||d>8)return true;
  let escaping=obstacleAt(from.x,from.z,.23,surfaceAt);
  const steps=Math.ceil(d/.16);
  for(let i=1;i<steps;i++){
    const t=i/steps;
    if(!obstacleAt(from.x+dx*t,from.z+dz*t,.23,surfaceAt))escaping=false;
    else if(!escaping)return false;
  }
  return true;
}
