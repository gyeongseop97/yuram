import assert from "node:assert/strict";
import {boardingHeight,rideDefinitions} from "../public/park-boarding.js";
import {blendBoarding} from "../public/boarding-motion.js";
import {drawLiveMotion} from "../public/motion-stream.js";
import {handPosition,handSide,handStep,pairFits,receivePeople,smoothPeople} from "../public/people.js";

let steps=0;
for(const ride of rideDefinitions.values()){
  let previous;
  for(let i=0;i<ride.approach.length-1;i++){
    const a=ride.approach[i],b=ride.approach[i+1],dx=b.x-a.x,dy=b.y-a.y;
    const heading=(Math.atan2(dx,-dy)*180/Math.PI+360)%360,stepsInFlight=Math.ceil(Math.hypot(dx,dy)/.24);
    for(let j=0;j<=stepsInFlight;j++){
      const t=j/stepsInFlight,leader={x:a.x+t*dx,y:a.y+t*dy,heading,parkStair:{id:ride.id,at:i+t}};
      for(const side of [-1,1]){
        const follower=handStep(leader,handPosition(leader,side));
        assert(Number.isFinite(boardingHeight(follower)),ride.name+" companion lost footing");
        if(previous)assert(pairFits(previous,leader,side),ride.name+" companion blocked on centreline");
      }
      if(previous)assert(Number.isFinite(boardingHeight(blendBoarding(previous,leader,.6))));
      if(boardingHeight(leader)>1){
        const below={...leader,parkStair:null};
        assert.equal(handSide(leader,below),0);
        assert.equal(handSide(below,leader),0);
      }
      previous=leader;steps++;
    }
  }
}
const ride=rideDefinitions.get("beach-x"),at=ride.approach.length-2;
const top={...ride.approach[at],heading:0,vx:0,vy:0,parkStair:{id:ride.id,at}};
const ground={...top,parkStair:null},view={pan:0,tilt:0,zoom:0};
const people=new Map(),row={id:"friend",avatar:ground,view,updated:1000};
receivePeople(people,[row],"self",1000);
const friend=people.get(row.id);
friend.live={frames:[{...top,at:1010},{...top,at:1100}]};
assert(drawLiveMotion(friend,1150,.016));
assert.equal(boardingHeight(friend.position),boardingHeight(top),"stale full avatar should not put a live walker under the deck");
receivePeople(people,[{...row,updated:1200}],"self",1200);
assert(!drawLiveMotion(friend,1230,.016),"a newer full update can change floors at the same XY");
smoothPeople(people,.016,1230);
assert.equal(friend.position.parkStair,null);
console.log("Both hand positions and floor-aware smoothing passed at "+steps+" stair positions, plus stacked-floor and live/reliable transitions.");
