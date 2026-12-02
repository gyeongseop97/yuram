import assert from "node:assert/strict";
import {createMotionStream,drawLiveMotion} from "../public/motion-stream.js";
import {receivePeople,smoothPeople} from "../public/people.js";

// A stationary observer receives independent room snapshots and movement packets.
// Keep the render clock deterministic even when several network replies arrive together.
const epoch=Date.UTC(2026,11,2),speed=5.4,starts=1100,stops=9400;
const view={pan:90,tilt:0,zoom:0};
function avatar(at){
  const walking=at>=starts&&at<stops;
  return {x:190+Math.max(0,Math.min(stops,at)-starts)*speed/1000,y:130,heading:90,
    vx:walking?speed:0,vy:0,running:walking,blocked:false,seat:null};
}

async function replay(delays,dropOne){
  const step=1000/60,people=new Map(),visit={id:"observer"},packets=[];
  for(let at=0,seq=1;at<12500;at+=220,seq++){
    packets.push({...avatar(at),id:"friend",at:epoch+at,seq,arrives:at+delays[(seq-1)%delays.length]});
  }
  let now=0,failed=false,slowFrames=0,idleFrames=0,backsteps=0,examined=0;
  Object.defineProperty(performance,"now",{value:()=>now,configurable:true});
  const stream=createMotionStream(async()=>{
    if(dropOne&&!failed&&now>5000){failed=true;throw Error("Lost response");}
    const newest=packets.findLast(packet=>packet.arrives<=now);
    return {ok:true,json:async()=>({frames:newest?[newest]:[]})};
  });
  let lastX=190;
  for(let frame=0;frame<740;frame++){
    now=frame*step;
    const clock=epoch+Math.round(now);
    if(frame%72===0){
      const at=Math.max(0,Math.floor(now-180));
      receivePeople(people,[{id:"friend",view,updated:epoch+at,avatar:avatar(at)}],visit.id,clock);
    }
    smoothPeople(people,step/1000,clock,240);
    stream.tick({visit,people,me:avatar(0),now,clock,active:false,arcadePacket:()=>null});
    await new Promise(setImmediate);
    const peer=people.get("friend"),observedSpeed=(peer.position.x-lastX)*1000/step;
    if(now>2900&&now<stops){
      examined++;
      if(!peer.stepping)idleFrames++;
      if(observedSpeed<speed*.4)slowFrames++;
      if(observedSpeed<-.2)backsteps++;
    }
    lastX=peer.position.x;
  }
  assert.equal(failed,dropOne);
  assert.equal(backsteps,0,"an older packet moved a continuously running friend backward");
  assert(idleFrames<examined*.04,"the idle observer repeatedly stopped animating the runner");
  assert(slowFrames<examined*.15,"playback repeatedly stalled between updates");
  assert(Math.abs(lastX-avatar(stops).x)<.025,"the final stop did not converge");
}
await replay([90,80,125,95,100],false);
await replay([120,330,200,110,400,190,160,250,120,460],true);

const people=new Map(),friend=avatar(stops);
receivePeople(people,[{id:"friend",view,updated:epoch,avatar:avatar(0)}],"observer",epoch);
const peer=people.get("friend");
peer.live={frames:[{...friend,at:epoch+600}]};
assert(drawLiveMotion(peer,epoch+1600,1/60),"a stale room snapshot must not undo a newer stop");
assert.equal(peer.position.x,friend.x);
const warped={...friend,x:friend.x+30};
receivePeople(people,[{id:"friend",view,updated:epoch+1700,avatar:warped}],"observer",epoch+1700);
smoothPeople(people,1/60,epoch+1700);
assert.equal(peer.position.x,warped.x,"teleport must use the new room position");
console.log("Remote walking, jitter, packet loss, stopping, stale snapshots and teleport passed.");
