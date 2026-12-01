import {boardingHeight,boardingStep,rideDefinitions} from "./park-boarding.js";

function centre(ride,at){
  const i=Math.min(Math.floor(at),ride.approach.length-2),a=ride.approach[i],b=ride.approach[i+1],t=at-i;
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}

// Interpolating XY alone cuts across turns and mixes stacked flights. Follow
// the two reported progress values, preserving each walker's lateral offset.
export function blendBoarding(a,b,t){
  const validA=boardingHeight(a)!=null,validB=boardingHeight(b)!=null;
  const lerp=(x,y)=>x+(y-x)*t;
  if(validA&&validB&&a.parkStair.id===b.parkStair.id){
    const ride=rideDefinitions.get(a.parkStair.id),at=lerp(a.parkStair.at,b.parkStair.at);
    const before=centre(ride,a.parkStair.at),after=centre(ride,b.parkStair.at),p=centre(ride,at);
    const step={x:p.x+lerp(a.x-before.x,b.x-after.x),y:p.y+lerp(a.y-before.y,b.y-after.y),parkStair:{id:ride.id,at}};
    // A wide landing can join a narrower tread.
    return boardingHeight(step)!=null?step:{...p,parkStair:step.parkStair};
  }
  const end={x:b.x,y:b.y,parkStair:validB?b.parkStair:null};
  if(t>=1||validA&&validB||Math.abs((boardingHeight(a)??0)-(boardingHeight(b)??0))>1)return end;
  const step={x:lerp(a.x,b.x),y:lerp(a.y,b.y)},on=validA?a:b;
  const stair=validA||validB?boardingStep(on,step):null;
  return stair===false?end:{...step,parkStair:stair};
}
