import {drakenTrack} from "./ride-motion.js";

// Transport the seat's sideways axis down the two dives. A world-up lookAt
// loses its heading wherever the rail tangent points straight at the ground.
export function buildDrakenRail(T){
  const track=new T.CatmullRomCurve3(drakenTrack.map(p=>new T.Vector3(...p)),true,"centripetal");
  track.arcLengthDivisions=1600;
  const steps=840,frames=[],forward=new T.Vector3(),previous=new T.Vector3(),right=new T.Vector3();
  const up=new T.Vector3(),level=new T.Vector3(),back=new T.Vector3(),vertical=new T.Vector3(0,1,0);
  const basis=new T.Matrix4(),turn=new T.Quaternion();
  for(let i=0;i<=steps;i++){
    track.getTangent(i/steps,forward);
    level.crossVectors(forward,vertical);
    if(i===0)right.copy(level).normalize();
    else{
      right.applyQuaternion(turn.setFromUnitVectors(previous,forward));
      if(level.lengthSq()>.20)right.lerp(level.normalize(),.14);
      right.addScaledVector(forward,-right.dot(forward)).normalize();
    }
    up.crossVectors(right,forward);back.copy(forward).negate();
    frames.push(new T.Quaternion().setFromRotationMatrix(basis.makeBasis(right,up,back)));
    previous.copy(forward);
  }
  function orientation(t,out){
    const f=t*steps,i=Math.min(steps-1,Math.floor(f));
    return out.slerpQuaternions(frames[i],frames[i+1],f-i);
  }
  function section(t){
    const p=track.getPoint(t),q=orientation(t,new T.Quaternion());
    return (x,y)=>new T.Vector3(x,y,0).applyQuaternion(q).add(p);
  }
  return {track,orientation,section};
}
