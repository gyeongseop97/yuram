import {cityHours} from "./city-hours.js";
import {pulse,cafe} from "./daegu-fronts.js";
import {residentAppearance} from "./resident-appearance.js";
import {footwayLink} from "./daegu-footpaths.js";
import {daeguPoint} from "./region-coordinates.js";
import {places} from "./daegu-layout.js";
import {doors,signNames} from "./daegu-shop-index.js";
import {menus} from "./daegu-food.js";
import {replyToWave} from "./resident-greeting.js";

let queues;
function build(){
 const list=[];
 function line(p,yaw,kind,count){
   for(const sign of [-1,1]){
     const dx=Math.cos(yaw)*sign,dz=-Math.sin(yaw)*sign;
     for(let n=count;n>=3;n--){
       const start={x:p.x+dx*.95,z:p.z+dz*.95};
       if(!footwayLink(p,{x:p.x+dx*(n+1.1),z:p.z+dz*(n+1.1)}))continue;
       list.push({start,dx,dz,kind,n,serial:list.length*16});return;
     }
   }
 }
 line(pulse.access,pulse.yaw,"club",8);
 line(cafe.access,cafe.yaw,"coffee",5);
 line(places.station,0,"taxi",6);
 line(places.gyodong,.7,"taxi",5);
 line({x:pulse.access.x+pulse.nx*2.1,z:pulse.access.z+pulse.nz*2.1},pulse.yaw,"taxi",5);
 for(const [u,v,i,yaw] of doors){
   const p={x:u/10,z:v/10},menu=menus[signNames[i]];
   if(!menu||!menu.length||Math.abs(p.x)>2100||Math.abs(p.z)>1800||
      list.some(q=>(q.start.x-p.x)**2+(q.start.z-p.z)**2<68**2))continue;
   line(p,yaw*Math.PI/180,"dinner",5);
   if(list.length>65)break;
 }
 return list;
}
export function waitingPeople(here,clock,range){
 const hours=cityHours(clock),result=[];
 for(const {start,dx,dz,kind,n,serial} of queues??=build()){
   if((start.x-here.x)**2+(start.z-here.z)**2>range*range)continue;
   if(kind==="club"?!hours.late&&hours.hour<20:kind==="taxi"?!hours.late:
      kind==="coffee"?hours.hour<7||hours.hour>=11:!hours.dining)continue;
   const t=(clock+serial*273)%13200/13200,u=Math.max(0,(t-.89)/.11),step=u*u*(3-2*u);
   const shift=Math.floor((clock+serial*273)/13200);
   for(let i=0;i<n;i++){
     const id=serial+(i+shift)%16,d=i-step;
     const p={id:"queue-"+id,...residentAppearance(631+id),
       ...daeguPoint({x:start.x+dx*d,z:start.z+dz*d}),heading:Math.atan2(-dx,dz)*180/Math.PI,
       stepping:step>0,queue:kind};
     if(i===1&&t<.15)p.chat={id:p.id+"-"+shift,at:clock-t*13200,text:{
       club:"우리 곧 들어간다!",coffee:"아이스로 두 잔이요!",taxi:"택시 왔나?",dinner:"두 명이요!"}[kind]};
     result.push(p);
   }
 }
 return result;
}

// Use the same seat coordinates as the player. Leave a table free and
// yield both seats as soon as a player approaches a pair.
export function cafeBreaks(benches,outdoor,players,locals,clock,anchor,sparse,weather){
 const hours=cityHours(clock),wet=weather.rain>.12||weather.snow>.18;
 if(hours.late||hours.dawn)return;
 const range=sparse?22:41;
 let remaining=sparse?2:4;
 for(let seat=0;seat<benches.length&&remaining;seat++){
   const b=benches[seat],outside=seat<outdoor;
   if((b.x-anchor.x)**2+(b.y-anchor.y)**2>range*range)continue;
   if(outside?(wet||!hours.dining||seat%3===0):seat%3===0)continue;
   const t=(clock+seat*51391)%154000;
   if(t>(wet?147000:hours.dining?124000:88000))continue;
   const taken=p=>p.seat===seat||(p.x-b.x)**2+(p.y-b.y)**2<2.35**2;
   if(players.some(taken)||locals.some(taken))continue;
   for(const [side,chair] of b.slots.entries()){
     const id=1600+seat*2+side,beat=(t+side*6800)%14600;
     const p={id:"queue-"+id,...residentAppearance(631+id),seat,seatSide:side,
       x:chair.x,y:chair.y,heading:chair.heading,stepping:false};
     if(beat<10300)p.item={kind:outside?(side?"riceCake":"triangleRice"):(side?"coffee":"cake"),
       remaining:2,started:clock-beat%6000};
     else if(beat<12400)p.gesture={kind:"wave",at:clock-beat+10300};
     locals.push(p);remaining--;
   }
 }
}

const familiar=new Map();
export function streetLife(locals,roster,me,clock,weather){
 let talking=false;
 const waving=roster.some(q=>q.gesture?.kind==="wave"||q.wave);
 for(const p of locals){
   if(p.daeguRide||p.tumble||p.evading||p.bus||p.seat!=null)continue;
   const d=(p.x-me.x)**2+(p.y-me.y)**2;
   if(p.chat&&(talking||d>110))delete p.chat;
   if(p.chat)talking=true;
   if(d>48**2||p.id.startsWith("resident-")||p.id.startsWith("rail-"))continue;
   if((weather.rain>.12||weather.snow>.18)&&!p.vendor&&!p.item&&!p.gesture)p.umbrella=true;
   if(d<15**2&&familiar.has(p.id))familiar.get(p.id).last=clock;
   if(d>14**2||p.gesture||p.crossing)continue;
   let friend=familiar.get(p.id);
   if(!friend){
     if(!waving)continue;
     if(familiar.size>=192)familiar.delete(familiar.keys().next().value);
     familiar.set(p.id,friend={last:clock});
   }
   replyToWave(friend,p,roster,clock);
   if(p.gesture&&!talking&&friend.friend&&d<28){
     p.chat={id:p.id+"-"+p.gesture.at,at:p.gesture.at,text:friend.friend.away?"안녕!":"반가워요!"};
     talking=true;
   }
 }
 for(const f of familiar.values())if(f.friend&&!f.friend.away&&clock>f.friend.after&&
   clock-f.last>1000)f.friend.away=true;
}