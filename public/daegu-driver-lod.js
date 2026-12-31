import * as T from "three";
import {parts} from "./travel-parts.js";
import {profile} from "./model-profiles.js";
import {walkerSeed,walkerHairTint} from "./walker-model.js";

// Cabin-scale drivers. Each shape is shared by every car of every type.
// Only transforms and the resident's colour choices change per instance.
export function driverLod(batch,material){
  const face=parts(T),hair=parts(T),jacket=parts(T),hands=parts(T),legs=parts(T);
  const oval=new T.SphereGeometry(1,6,3),round=new T.SphereGeometry(1,8,5),skin=0xffc295,ink=0x38262b;
  face.add(profile(T,[[-.141,.047,.055,0,.045],[-.108,.123,.119,0,.03],
    [-.047,.169,.163,0,.014],[.019,.18,.17,0,.008],[.11,.157,.145]],{sides:12}),skin);
  for(const sign of [-1,1]){
    face.add(oval,skin,sign*.174,-.033,0,.029,.044,.023);
    face.add(oval,ink,sign*.071,-.038,.166,.021,.028,.011);
    face.add(oval,0xffffff,sign*.071-.005,-.03,.177,.007,.008,.003);
    hair.add(oval,0xffffff,sign*.166,.023,-.007,.033,.101,.102,0,0,-sign*.17);
    jacket.tube(0xffffff,.061,[[sign*.111,-.218,.006],[sign*.154,-.292,.108],[sign*.143,-.238,.278]],4,6);
    hands.add(oval,skin,sign*.143,-.23,.301,.045,.047,.052);
    legs.add(profile(T,[[.04,.058],[.28,.076],[.55,.08]],{sides:7}),0x304051,sign*.081);
    legs.add(oval,0xe2e8ed,sign*.081,.045,.026,.068,.045,.115);
  }
  face.tube(ink,.006,[[-.025,-.092,.157],[0,-.099,.158],[.025,-.092,.157]],4,4);
  hair.add(profile(T,[[.041,.194,.191],[.109,.181,.176],[.172,.135,.141],[.2,.057,.053]],{sides:12}),0xffffff);
  hair.add(round,0xffffff,0,.015,-.097,.187,.154,.106);
  for(const x of [-.1,-.033,.036,.102])hair.add(oval,0xffffff,x,.089,.158-Math.abs(x)*.28,.05,.082,.038,0,0,-.49);
  jacket.add(profile(T,[[-.5,.153,.116],[-.297,.144,.106],[-.222,.162,.108],[-.16,.094,.08]],{sides:9}),0xffffff);
  face.add(oval,skin,0,-.147,.008,.057,.052,.058);
  oval.dispose();round.dispose();
  const faces=face.finish();
  const heads=batch(faces,material,false,"driver"),riders=batch(faces,material,false,"passenger"),cuts=batch(hair.finish(),material,true);
  const coats=batch(jacket.finish(),material,true),grips=batch(hands.finish(),material),feet=batch(legs.finish(),material);
  const pose=new T.Object3D(),dest=new T.Object3D(),world=new T.Matrix4();
  const tints=new WeakMap();
  return (vehicle,car,time,guest,walk=vehicle.walk)=>{
    const motorist=guest??vehicle.motorist,spec=vehicle.spec;
    if(!tints.has(motorist))tints.set(motorist,walkerHairTint(walkerSeed(motorist.id)));
    const y=spec.seatY+.671;
    pose.position.set(guest?-spec.seatX:spec.seatX,y,(guest?spec.rearZ:spec.frontZ)+.045).applyMatrix4(car.matrix);
    pose.quaternion.copy(car.quaternion);
    if(walk){
      dest.position.set(walk.x,walk.h+1.158+(walk.moving ? .016*Math.sin(time*.012):0),walk.z);
      dest.rotation.set(0,Math.PI-walk.heading*Math.PI/180,0);
      pose.position.lerp(dest.position,walk.progress);
      pose.quaternion.slerp(dest.quaternion,walk.progress);
    }
    pose.updateMatrix();
    const m=pose.matrix;
    coats(m,motorist.coat);
    if(walk&&walk.progress>.45)feet(world.makeTranslation(0,-1.16,0).premultiply(m));
    else grips(m);
    const turn=walk?0:guest ? .12*Math.sin(time*.00086):motorist.action==="signal" ? .22*Math.sin(time*.0012):vehicle.turn||0;
    world.makeRotationY(turn*.7).premultiply(m);
    (guest?riders:heads)(world);cuts(world,tints.get(motorist));
  };
}
