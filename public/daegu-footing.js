import {surfaceAt} from "./daegu-art-grid.js";
import {obstacleAt,obstacleCount} from "./daegu-obstacles.js";

// Only the local walker can carry a deck choice through consecutive
// steps. A teleport, a remote avatar or a different crossing must not
// inherit it. Both roads emerge into single-level terrain at either end.
let last;
const atBridge=(x,z)=>x< -11000&&x> -11360&&z>1600&&z<1770;
export function walkerFloor(x,z,hint){
  if(!Number.isFinite(hint)&&last&&(x-last.x)**2+(z-last.z)**2<9)hint=last.h;
  return surfaceAt(x,z,hint);
}
export function trackWalker(x,z,hint){
  if(!atBridge(x,z)){last=undefined;return;}
  last={x,z,h:walkerFloor(x,z,hint)};
}

// Defer the height sample until a trunk or railing is actually in reach.
// A long relocation (e.g. a station transfer) only tests the new endpoint.
export function walkClear(p,from){
  if(!obstacleCount())return true;
  const height=from&&atBridge(p.x,p.z)?walkerFloor:surfaceAt;
  if(obstacleAt(p.x,p.z,.23,height))return false;
  if(!from)return true;
  const dx=p.x-from.x,dz=p.z-from.z,d=Math.hypot(dx,dz);
  if(d<.18||d>8)return true;
  let escaping=obstacleAt(from.x,from.z,.23,height);
  const steps=Math.ceil(d/.16);
  for(let i=1;i<steps;i++){
    const t=i/steps;
    if(!obstacleAt(from.x+dx*t,from.z+dz*t,.23,height))escaping=false;
    else if(!escaping)return false;
  }
  return true;
}
