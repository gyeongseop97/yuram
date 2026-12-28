import * as T from "three";

// Pixel density, drawing distance and detail are independent of collision,
// navigation and the trajectories shared by other players.
export const levels={
  high:  {min:.94,max:2,   reach:540,detail:205,lod:185,shadow:2048,shadowMs:35,actors:135},
  medium:{min:.79,max:1.25,reach:385,detail:145,lod:118,shadow:1024,shadowMs:75,actors:102},
  low:   {min:.60,max:1,   reach:285,detail:95, lod:76, shadow:0,   shadowMs:0, actors:80}
};

// Shared replacements for instanced street foliage, posts, railings and
// small round ornaments. The original bounding volume is conservative for both.
const distant=new WeakMap();
export function farGeometry(source){
  if(distant.has(source))return distant.get(source);
  let result=null;
  const p=source.parameters;
  if(source.userData?.far){
    // Tree crowns name their own coarser lump, cut from the same shape.
    result=source.userData.far;
  }else if(source.userData?.bevel){
    result=new T.BoxGeometry();
  }else if(source.type==="IcosahedronGeometry"&&p.detail>0){
    result=new T.IcosahedronGeometry(p.radius,0);
  }else if(source.type==="CylinderGeometry"&&p.radialSegments>5&&p.thetaLength===Math.PI*2){
    result=new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,5,1,p.openEnded,p.thetaStart);
  }else if(source.type==="SphereGeometry"&&p.widthSegments>=10&&p.heightSegments>=6){
    result=new T.SphereGeometry(p.radius,8,5,p.phiStart,p.phiLength,p.thetaStart,p.thetaLength);
  }
  distant.set(source,result);
  return result;
}
