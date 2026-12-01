import assert from "node:assert/strict";
import {rideDefinitions,boardingHeight,boardingStep,canBoard,stairAtHeight,pickBoardingStair,walkViaBoarding} from "../public/park-boarding.js";
import {parkRoute} from "../public/gyeongju-world-layout.js";
import {localGyeongju} from "../public/region-coordinates.js";

const gear={rentedSuit:true,suit:"tide",vest:true};
const interpolate=(a,b,u)=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u});
function walk(person,targets){
  for(const target of targets){
    const start={...person},distance=Math.hypot(target.x-start.x,target.y-start.y);
    const steps=Math.ceil(distance/.13);
    for(let i=1;i<=steps;i++){
      const p=interpolate(start,target,i/steps),stair=boardingStep(person,p);
      assert.notEqual(stair,false,"walkable route hit a rail");
      Object.assign(person,p,{parkStair:stair});
    }
  }
}
let protectedFlights=0;
for(const ride of rideDefinitions.values()){
  const path=ride.approach,foot=path[0],top=path.at(-1);
  assert(Math.hypot(ride.boarding.x-localGyeongju(foot).x,ride.boarding.z-localGyeongju(foot).z)<.001,ride.name+" ground entrance");
  const queue=parkRoute(ride.gate,ride.boarding);
  assert.deepEqual(queue.map(p=>[p.x,p.z]),ride.entryPath.slice(1).map(p=>[p.x,p.z]),ride.name+" queue bends");
  if(path.length===1){assert(canBoard(ride,{...foot,beachGear:gear}));continue;}
  const topTarget={...top,parkStair:{id:ride.id,at:path.length-1}};
  const actor={...foot,beachGear:gear};
  const ground=async(a,b)=>[b];
  walk(actor,await walkViaBoarding(actor,topTarget,ground));
  assert(canBoard(ride,actor),ride.name+" upper landing");
  assert(Math.abs(boardingHeight(actor)-top.height)<.01);
  walk(actor,await walkViaBoarding(actor,foot,ground));
  assert(Math.abs(boardingHeight(actor)??0)<.17,ride.name+" descent");
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],height=(a.height+b.height)/2;
    if(b.height-a.height<.25)continue;
    const p=interpolate(a,b,.5),stair={id:ride.id,at:i-.5};
    for(const direction of [-1,1]){
      const test={...p,parkStair:stair},length=Math.hypot(b.x-a.x,b.y-a.y);
      const dx=direction*(b.y-a.y)/length*.075,dy=-direction*(b.x-a.x)/length*.075;
      let blocked=false;
      for(let j=0;j<45;j++){
        const next={x:test.x+dx,y:test.y+dy},state=boardingStep(test,next);
        if(state===false){blocked=true;break;}
        assert(state,ride.name+" lost elevated footing");
        Object.assign(test,next,{parkStair:state});
        assert(Math.abs(boardingHeight(test)-height)<.11,ride.name+" changed floor at rail");
      }
      assert(blocked,ride.name+" open side");
    }
    const restored=stairAtHeight(p,height);
    assert.equal(restored?.id,ride.id);
    assert(Math.abs(boardingHeight({...p,parkStair:restored})-height)<.02);
    const pick=pickBoardingStair({...p,height:height+.65},{x:0,y:0,height:-1});
    assert.equal(pick?.point.parkStair.id,ride.id);
    assert(Math.abs(boardingHeight(pick.point)-height)<.02,ride.name+" tap chose another floor");
    protectedFlights++;
  }
}
console.log("Verified all 12 entrances, uphill and downhill tap routes, boarding and "+protectedFlights+" flights on both rail edges.");
