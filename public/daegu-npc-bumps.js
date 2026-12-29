import {daeguPoint,localDaegu} from "./region-coordinates.js";

import {npcCode} from "./npc-wire.js";
import {npcProfile} from "./npc-link.js";

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const lerp=(a,b,t)=>a+(b-a)*t;
const turn=(a,b,t)=>a+((b-a+900)%360-180)*t;

// Store only transient offsets. The underlying shopping trip, partner,
// money and next walking destination continue on their shared timeline.
export function createNpcBumps(walkable,link){
 const events=new Map();
 let generation=link?.generation;
 function accept(row,p=npcProfile(row[0])){
   const [,time,x,z,dx,dz,yaw,turn,force]=row;
   const old=events.get(p.id);
   if(old?.confirmed&&old.time>=time||old&&!old.confirmed&&old.time>time+6200)return;
   const start=daeguPoint({x:x/100,z:z/100}),end=daeguPoint({x:(x+dx)/100,z:(z+dz)/100});
   const hard=Math.abs(force)>1,power=hard?(Math.abs(force)-2)/1000:0;
   const flight=hard?670+power*470:380,down=hard?860:100,rise=hard?690:200;
   events.set(p.id,{p:{...p,...start,heading:yaw/10},time,end,hard,flight,down,rise,
     side:Math.sign(force),heading:turn/10,apex:hard?1.05+power*2.35:.095,until:flight+down+rise});
 }
 function strike(p,car,spec,v,time){
   if(events.has(p.id))return;
   const start=localDaegu(p),speed=Math.hypot(v.x,v.z);
   const angle=car.heading*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
   const ux=speed>.1?v.x/speed:s,uz=speed>.1?v.z/speed:-c;
   const across=(start.x-car.x)*c+(start.z-car.z)*s;
   const side=across<0?-1:1,hard=speed>=3.3;
   const power=clamp((speed-3.3)/27),reach=hard?2.2+5.6*power:.32;
   const width=spec.width/2+.76;
   let end=start,best=-1;
   // Prefer a clear landing beside the car. Check the full arc in plan
   // view so a wall, shop front or river can shorten the throw.
   for(const sign of [side,-side]){
     const lateral=sign*width-across;
     const dx=ux*reach+c*lateral,dz=uz*reach+s*lateral;
     const steps=Math.ceil(Math.hypot(dx,dz)/.25);
     for(let i=1;i<=steps;i++){
       const x=start.x+dx*i/steps,z=start.z+dz*i/steps;
       if(!walkable({x,z}))break;
       const score=i/steps+(Math.abs((x-car.x)*c+(z-car.z)*s)>width-.27?1:0);
       if(score>best){best=score;end={x,z};}
     }
     if(best>=2)break;
   }
   const code=npcCode(p.id);
   const row=[code,Math.round(time),Math.round(start.x*100),Math.round(start.z*100),
     Math.round((end.x-start.x)*100),Math.round((end.z-start.z)*100),
     Math.round((p.heading%360||0)*10),Math.round(Math.atan2(-ux,uz)*1800/Math.PI),
     side*(hard?2+Math.round(power*1000):1)];
   accept(row,p);
   if(code!=null)link?.share(row);
 }
 function sample(p,time){
   const e=events.get(p.id);
   if(!e)return p;
   const age=time-e.time;
   if(age<0)return p;
   if(age>e.until+3500){events.delete(p.id);return p;}
   const f=clamp(age/e.flight),air=4*f*(1-f),land=age-e.flight;
   const rise=ease((land-e.down)/e.rise),returnAge=age-e.until;
   const bounce=e.hard&&land>0&&land<285?Math.sin(land/285*Math.PI)*.19:0;
   const t=f*(1.28-.28*f);
   const x=lerp(e.p.x,e.end.x,t),y=lerp(e.p.y,e.end.y,t);
   const d=Math.hypot(p.x-x,p.y-y);
   const back=ease(returnAge/Math.min(3500,500+240*d));
   if(back>=1){events.delete(p.id);return p;}
   const heading=turn(e.p.heading,e.heading,ease(age/160));
   const home=Math.atan2(p.x-x,y-p.y)*180/Math.PI;
   const facing=d>.3?turn(home,p.heading,ease((back-.75)*4)):p.heading;
   const moving=returnAge>0&&d>.25;
   const q={...p,x:lerp(x,p.x,back),y:lerp(y,p.y,back),
     heading:turn(heading,facing,ease((returnAge+130)/320)),stepping:moving,running:moving&&d>4,
     chat:null,gesture:null,item:null,secondItem:null,evading:true};
   if(returnAge<=0){
     const tilt=e.hard?(1-rise)*ease(age/(e.flight*.87)):.12*air;
     q.tumble={crossed:e.hard&&rise<.64,lift:e.apex*air+bounce,tilt,
       spread:e.hard?(1-rise)*ease(age/115):air*.4,roll:e.side*(air*.35+tilt*.12),air};
   }
   return q;
 }
 function update(locals,clock,anchor){
   if(generation!==link?.generation){generation=link.generation;events.clear();}
   link?.drain(row=>{
     if(clock-row[1]>6250)return;
     const profile=npcProfile(row[0]),old=events.get(profile.id);
     accept(row,old?.p??profile);
     events.get(profile.id).confirmed=true;
   });
   if(!events.size)return;
   const present=new Set();
   for(let i=0;i<locals.length;i++){
     const p=locals[i];
     if(!events.has(p.id))continue;
     if(p.daeguRide||p.bus||p.seat!=null){events.delete(p.id);continue;}
     present.add(p.id);locals[i]=sample(p,clock);
   }
   // Keep the rig visible through landing if the crowd budget changes.
   for(const [id,e] of events){
     if(clock<e.time)continue;
     if(clock>e.time+e.until+3500||
       (anchor.x-e.p.x)**2+(anchor.y-e.p.y)**2>85**2){events.delete(id);continue;}
     if(!present.has(id)&&!e.p.parkingDriver&&clock<e.time+e.until)
       locals.push(sample(e.p,clock));
   }
 }
 return {strike,sample,update};
}