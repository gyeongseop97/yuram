import {residentAppearance} from "./resident-appearance.js";
import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {spark,groundY,wheel,roofPoint,wheelSeat} from "./daegu-spark.js";
import {ridge} from "./daegu-apsan.js";
import {cablePeriod,cableDoor,cableSeats} from "./daegu-cable.js";
import {vehicle,onFloor} from "./daegu-cabin.js";
import {cityBusAt,fleetCount} from "./daegu-transit.js";
import {cityLines} from "./daegu-services.js";
import {grade} from "./daegu-grade.js";
import {passengerService} from "./resident-coach.js";
import {riverHire,hill} from "./daegu-river.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {gatTrail} from "./palgong.js";

const rad=Math.PI/180,clamp=n=>Math.max(0,Math.min(1,n));
const passengers=passengerService("daegu",{
 count:fleetCount,
 outOfRange:p=>p.x<48280||p.x>51340||p.y<39540||p.y>40990||p.daeguRide?.kind?.startsWith("metro"),
 height:p=>grade(p.x-50000,p.y-40000),
 chairPoint:(bus,chair)=>onFloor({...bus,h:0},{kind:"bus",chair}),
 at(index,clock){
  const p=cityBusAt(index,clock);if(!p)return null;
  const stops=cityLines.scenic,sign=index%2?-1:1;
  return {...p,x:p.x+50000,y:p.y+40000,first:p.stopId===stops[sign===1?0:stops.length-1]};
 }
});
const visitor=(id,n)=>({id:"trip-"+id+"-"+n,...residentAppearance(631+n),outing:id});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const face=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)/rad;
const mix=(a,b,t)=>a+(b-a)*t;
function path(points){
 const marks=[0];
 for(let i=1;i<points.length;i++)marks.push(marks[i-1]+distance(points[i-1],points[i]));
 const length=marks.at(-1);
 function at(d){
   let low=0,high=marks.length-1;
   while(high-low>1){
     const m=(low+high)>>1;
     if(marks[m]<d)low=m;else high=m;
   }
   const a=points[low],b=points[high],t=clamp((d-marks[low])/(marks[high]-marks[low]));
   return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)};
 }
 return {length,at};
}
const ascent=path(gatTrail.points),summit=path(ridge);
function hikers(list,here,clock,trail,count,speed,id){
 const duration=trail.length/speed,lap=duration*2+29;
 for(let i=0;i<count;i++){
   const t=(clock*.001+lap*(i+.22*(i%3))/count)%lap,back=t>duration+19;
   const d=Math.max(0,Math.min(trail.length,back?(lap-t-10)*speed:t*speed));
   const p=trail.at(d);
   if(distance(here,p)>71)continue;
   const a=trail.at(d-.7),b=trail.at(d+.7),heading=face(a,b)+(back?180:0);
   const walking=d>0&&d<trail.length;
   const side=walking?.38+.1*(i%3):.7*((i%5)-2);
   p.x+=Math.cos(heading*rad)*side;p.z+=Math.sin(heading*rad)*side;
   const h=visitor(id,i);
   h.look={...h.look,outfit:i%2?"anorak":"hoodie",back:"daypack",headwear:i%3?"cap":"bucket",pants:"jogger"};
   const q={...h,...daeguPoint(p),heading,stepping:walking};
   if(!walking&&d>0){
     q.heading=back?heading:heading+138;
     q.gesture={kind:"peace",at:clock-((t-duration)*1000)%6800};
   }
   list.push(q);
 }
}

// Same boarding windows as the player. Give players first choice of seats.
function wheelVisitors(list,clock,players){
 const step=wheel.period/wheel.count;
 const roof=groundY+spark.height;
 for(let slot=0;slot<wheel.count;slot++){
   if(slot%3===1)continue;
   const t=(clock+slot*step)%wheel.period;
   const taken=new Set(players.filter(p=>p.daeguRide?.kind==="spark"&&p.daeguRide.slot===slot).map(p=>p.daeguRide.seat));
   for(let i=0;i<(slot%2?1:2);i++){
     const seat=[3,2,1,0].find(n=>!taken.has(n));
     if(seat==null)break;
     taken.add(seat);
     const ride={kind:"spark",slot,seat},pos=wheelSeat(ride,clock);
     // Disembark on the left, then let the next party in from the right.
     // Keep the door crossing inside the same five-second window as players.
     const phase=t>step?t-wheel.period:t;
     const arrival=phase<0,shift=i*310;
     const trip=Math.floor((clock+slot*step)/wheel.period);
     const q={...visitor("wheel",slot*2+i+56*(trip%3)),...pos,daeguRide:{...ride,h:pos.h}};
     if(phase> -2400+shift&&phase<1750+shift){
       const f=arrival?clamp((phase+2400-shift)/2010):clamp(1-(phase-shift)/1750);
       const apron=roofPoint(wheel.x+(arrival?-1:1)*(1.35+i),wheel.z+4.4,arrival?180:0);
       q.x=mix(pos.x,apron.x,f);q.y=mix(pos.y,apron.y,f);
       q.heading=apron.heading;q.stepping=true;q.daeguRide={kind:"spark",h:mix(pos.h,roof,f)};
     }
     list.push(q);
   }
 }
}
function cabins(list,here,clock,players){
 for(const line of [0,1]){
   const ride={kind:"cable",line,cabin:true},box=vehicle(ride,clock);
   if(distance(here,localDaegu(box))>84)continue;
   const taken=new Set(players.filter(p=>p.daeguRide?.kind==="cable"&&p.daeguRide.line===line).map(p=>p.daeguRide.chair));
   const age=clock%cablePeriod;
   for(let i=0;i<3;i++){
     const chair=[5,0,3,2,4,1].find(n=>!taken.has(n));
     if(chair==null)break;
     taken.add(chair);
     const seat=cableSeats[chair],door=cableDoor(ride);
     const u=(age-i*1040-1500)/3500,exit=u<1,enter=u>=1&&u<2.95;
     const leg=Math.floor(clock/cablePeriod)-(exit?1:0);
     const person=visitor("cable"+line,(leg%31)*3+i);
     const r={...ride,chair};
     if(exit||enter){
       const f=exit?clamp(u):clamp(2.95-u);
       const edge=door.u*(2.94+.48*i);
       r.u=f<.42?seat.u*(1-f/.42):edge*(f-.42)/.58;
       r.v=seat.v*clamp(1-f/.42);
       r.face=(door.u<0?270:90)+(exit?0:180);
       if(f>0)delete r.chair;
     }
     const p=onFloor(box,r);
     list.push({...person,...p,stepping:r.chair==null&&Math.abs(r.u)<3.36,
       daeguRide:{...r,h:p.h,seatHeight:p.seatHeight}});
   }
 }
}

// West of the rental booth on return, east on departure. Smooth the
// centreline around bends instead of snapping the front wheel at vertices.
const loop=path([[-11549,3243],[-11546,3244],[-11546,3251],[-11554,3251],
 [-11576,3248],[-11563,3282],[-11548,3320],[-11535,3350],[-11533,3371],[-11535,3382],
 [-11548,3363],[-11563,3333],[-11577,3284],[-11579,3248],[-11559,3249],[-11559,3243],
 [-11554,3242]].map(([x,z])=>({x,z})));
// Groups on foot head for the river and take photos before looping back.
function promenade(list,here,clock){
 for(let i=0;i<20;i++){
   const stride=1.12+.08*(i%3);
   const seconds=loop.length/stride;
   const t=(clock*.001+(i*31.6))%(seconds+8);
   const pause=t>seconds*.5&&t<seconds*.5+8;
   const progress=pause?.5:t>seconds*.5?(t-8)/seconds:t/seconds;
   const d=loop.length*(i%2?progress:1-progress);
   const p=loop.at(d);
   if(distance(here,p)>67)continue;
   const heading=face(loop.at(d-.5),loop.at(d+.5))+(i%2?0:180);
   if(d>38&&d<loop.length-36){
     p.x+=Math.cos(rad*heading)*1.23;p.z+=Math.sin(rad*heading)*1.23;
   }
   const q={...visitor("picnic",i),...daeguPoint(p),heading,stepping:!pause};
   if(pause){q.heading=250;q.gesture={kind:"peace",at:clock-1000*(t-seconds*.5)};}
   list.push(q);
 }
}
function rentals(list,here,clock){
 const period=85000;
 for(let i=0;i<7;i++){
   const t=(clock+i*period/7)%period;
   const kind=["moto","tandem","formula","moto","cart","tandem","moto"][i];
   const q=visitor("river",i);
   if(t<9200){
     const a=loop.at(loop.length),b=loop.at(0);
     const f=clamp((t-1900)/4600);
     list.push({...q,...daeguPoint({x:mix(a.x,b.x,f),z:mix(a.z,b.z,f)}),heading:f>0?face(a,b):0,stepping:f>0&&f<1});
     continue;
   }
   const at=(t-9200)/(period-9200),d=loop.length*at;
   const a=loop.at(d-1.7),b=loop.at(d+1.7),p=loop.at(d);
   p.x=(p.x*2+a.x+b.x)*.25;p.z=(p.z*2+a.z+b.z)*.25;
   if(distance(p,here)>80)continue;
   const heading=face(a,b),speed=loop.length*1000/(period-9200);
   const steer=Math.max(-1,Math.min(1,((face(b,loop.at(d+4))-heading+540)%360-180)/53));
   const ride={kind,h:surfaceAt(p.x,p.z)+hill(p.x,p.z),start:clock-t+9200,steer,pedal:true,seat:0};
   const rider={...q,...daeguPoint(p),heading,vx:speed*Math.sin(heading*rad),vy:-speed*Math.cos(heading*rad),daeguRide:ride};
   list.push(rider);
   if(i%2)list.push({...rider,...visitor("river-friend",i+13),daeguRide:{...ride,driver:rider.id,seat:1}});
 }
}

export function excursions(clock,anchor,players,sparse){
 const here=localDaegu(anchor),list=passengers(clock,anchor,players,sparse?2:3);
 if(distance(here,spark)<94&&(anchor.daeguRide?.kind==="spark"||distance(here,spark)<65))wheelVisitors(list,clock,players);
 if(here.x>11860&&here.x<12860&&here.z< -11260)hikers(list,here,clock,ascent,122,.98,"gatbawi");
 if(here.x< -680&&here.x> -1600&&here.z>4700&&here.z<5320){
   cabins(list,here,clock,players);
   hikers(list,here,clock,summit,24,1.13,"ridge");
 }
 if(distance(here,riverHire)<260){
   rentals(list,here,clock);
   promenade(list,here,clock);
 }
 list.sort((p,q)=>(p.x-anchor.x)**2+(p.y-anchor.y)**2-(q.x-anchor.x)**2-(q.y-anchor.y)**2);
 const limit=distance(here,spark)<94&&anchor.daeguRide?.kind!=="spark"?5:sparse?10:23;
 return list.slice(0,limit);
}
