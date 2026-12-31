import {busAt,busesForRegion,busSeatPose} from "./bus-network.js";
import {busLocalPose,busSeatOffset} from "./sejong-bus.js";
import {residentAppearance} from "./resident-appearance.js";

// Seoul's visitor system already simulates bus journeys. Other cities share
// its front door and aisle coordinates, using their own fleet clocks.
const clamp=x=>Math.min(1,Math.max(0,x));
const squared=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const seats=[1,0,3,2,5,4,7,6];
function board(bus,chair,arrival,age,base,mirror){
 const offset=busSeatOffset(chair),side=mirror?-offset.side:offset.side,forward=offset.forward;
 const t=clamp(arrival?1-(age-760)/3350:(age-5200)/3800);
 if(t===1)return null;
 const way=[[-3.35,arrival?2.4:4.56,.125],[-1.28,3.49,.32],[-.33,3.49,.725],[0,forward,.725],[side,forward,.725]];
 const stage=t*4,i=Math.floor(stage),a=way[i],b=way[i+1],u=stage-i;
 const q=busLocalPose(bus,a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u);
 const heading=(bus.heading+Math.atan2(a[0]-b[0],b[1]-a[1])*180/Math.PI+(arrival?180:0)+360)%360;
 return {...q,heading,coachStep:base+a[2]+(b[2]-a[2])*u,stepping:t>0};
}

export function passengerService(city,route){
 if(city!=="gyeongju"&&!route)return null;
 const fleet=route&&Array.from({length:route.count},(_,i)=>i);
 const at=route?.at??busAt;
 const near=[],profiles=new Map();
 let due=-Infinity,x=Infinity,y=Infinity;
 return (clock,anchor,players,limit)=>{
  const riders=[];
  if(!limit||route?.outOfRange?.(anchor))return riders;
  // Recheck fleet proximity only on a clock tick or a camera relocation.
  // Keep the passenger transform on the exact bus clock on every frame.
  if(clock>=due||clock<due-400||(x-anchor.x)**2+(y-anchor.y)**2>64){
   due=clock+400;x=anchor.x;y=anchor.y;near.length=0;
   for(const index of fleet??busesForRegion(true,anchor)){
    const p=at(index,clock);
    if(p&&squared(p,anchor)<64**2)near.push(index);
   }
  }
  for(const index of near){
   const bus=at(index,clock);
   if(!bus||squared(bus,anchor)>42**2)continue;
   let taken=0;
   for(const player of players){
    const seat=player.bus?.index===index?player.bus.seat:
      player.coast?.mode==="bus"&&player.coast.coach===index?player.coast.chair:
      player.daeguRide?.kind==="bus"&&squared(player,bus)<30?player.daeguRide.chair:null;
    if(seat!=null)taken|=1<<seat;
   }
   const chair=taken?seats.find(n=>!(taken&(1<<n))):seats[0];
   if(chair==null)continue;
   const floor=route?.height?.(bus)??0;
   const standing=bus.stopId!=null;
   for(const arrival of standing?[true,false]:[false]){
    const stop=arrival?bus.stopId:bus.nextStopId;
    if(!stop||arrival&&(bus.first||bus.elapsed>8600))continue;
    const id="coach-"+city+"-"+index+"-"+stop;
    if(!profiles.has(id)){
      const n=index*17+Array.from(stop).reduce((sum,c)=>sum+c.charCodeAt(0),0);
      profiles.set(id,{id,...residentAppearance(n),stepping:false});
    }
    const p={...profiles.get(id)};
    const step=standing&&board(bus,chair,arrival,bus.elapsed,floor,city==="daegu");
    if(step){
     Object.assign(p,step);
     if(city==="daegu")p.daeguRide={kind:"bus",h:p.coachStep,cabin:true};
    }else{
     Object.assign(p,route?.chairPoint?.(bus,chair)??busSeatPose(bus,chair));
     if(city==="gyeongju")p.bus={index,seat:chair};
     else if(city==="pohang")p.coast={mode:"bus",coach:index,chair};
     else p.daeguRide={kind:"bus",cabin:true,chair,h:floor+.725,seatHeight:.466};
    }
    riders.push(p);
   }
  }
  if(riders.length>limit){
   riders.sort((a,b)=>squared(a,anchor)-squared(b,anchor));riders.length=limit;
  }
  return riders;
 };
}
