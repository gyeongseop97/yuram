import {cityHours} from "./city-hours.js";
import {outingPlan,shopper,pairPlan,encounter} from "./dongseong-outings.js";
import {residentAppearance} from "./resident-appearance.js";
import {onFootway as daeguWalkable} from "./daegu-footpaths.js";
import {roads} from "./daegu-layout.js";
import {squareAct,squareShow} from "./daegu-busking.js";
import {stalls,nearDongs} from "./dongseong-market.js";
import {daeguPoint} from "./region-coordinates.js";

const rad=Math.PI/180;
let plans;
function plan(){
 const fixed=[],routes=[];
 let number=0;
 const profile=()=>({id:"shopping-"+number,...residentAppearance(183+number++)});
 for(const p of stalls){
  const x=p.x-.19*Math.sin(p.yaw),z=p.z-.19*Math.cos(p.yaw);
  fixed.push({...profile(),...daeguPoint({x,z}),heading:180-p.yaw/rad,vendor:true});
  for(const u of [-.68,.68]){
    const x=p.x+1.42*Math.sin(p.yaw)+u*Math.cos(p.yaw),z=p.z+1.42*Math.cos(p.yaw)-u*Math.sin(p.yaw);
    if(daeguWalkable({x,z}))fixed.push({...profile(),...daeguPoint({x,z}),heading:-p.yaw/rad,customer:true});
  }
 }
 const {mic}=squareAct;
 for(const [radius,count] of [[4.7,7],[6.3,9],[8.5,8]])for(let i=0;i<count;i++){
   const a=(i/(count-1)-.5)*1.91+.43;
   const x=mic.x+Math.sin(a)*radius,y=mic.y+Math.cos(a)*radius;
   if(daeguWalkable({x:x-50000,z:y-40000}))fixed.push({...profile(),x,y,heading:-a/rad,audience:true});
 }
 // Two streams of foot traffic. Sample the storefront clearance once, not
 // in the frame loop. Stop at an obstruction instead of walking through it.
 for(const road of roads){
  if(!road.name.startsWith("동성로")||!road.points.some(p=>nearDongs(p.x,p.z))||road.kind==="street")continue;
  const main=road.kind==="walk"&&road.width>=6;
  for(let j=1;j<road.points.length;j++){
    const a=road.points[j-1],b=road.points[j],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
    if(l<9)continue;
    for(const offset of main?[-3.38,-2.24,-.35,.79,2.24,3.38]:[-1.34,1.34]){
      const side=Math.sign(offset),at=d=>({x:a.x+(dx*d-dz*offset)/l,z:a.z+(dz*d+dx*offset)/l});
      let start=1;
      for(let d=1;d<l;d+=.55){
        if(d<l-.6&&daeguWalkable(at(d)))continue;
        const length=d-start-.6;
        if(length>=6){
          const p=daeguPoint(at(start));
          for(let i=0,n=Math.ceil(length/(main?3.45:7));i<n;i++)routes.push({...profile(),...p,dx:dx/l,dz:dz/l,
            heading:Math.atan2(dx,-dz)/rad,len:length,phase:(i+.13*side+.08*j+.7*offset+n*3)/n%1,speed:1.12+.09*(j%5)});
        }
        start=d+.55;
      }
    }
  }
 }
 return {fixed,routes,player:profile(),pairs:pairPlan(routes),outings:outingPlan()};
}
export function marketPeople(clock,anchor,players,sparse){
 if(!nearDongs(anchor.x-50000,anchor.y-40000))return [];
 plans??=plan();
 const {fixed,routes,player}=plans,list=[];
 const add=(q,priority=0)=>{
   const d=(anchor.x-q.x)**2+(anchor.y-q.y)**2;
   if(d<(sparse?38:66)**2)list.push({q,cost:d+priority});
 };
 const here=(x,z,reach)=>(x-anchor.x)**2+(z-anchor.y)**2<reach*reach;
 for(const q of plans.outings)if(here(50000+q.a.x,40000+q.a.z,sparse?64:92))add(shopper(q,clock),-58);
 for(const q of plans.pairs){
   const p=q.point(0,0);
   if(!here(50000+p.x,40000+p.z,66+q.len))continue;
   const [a,b]=encounter(q,clock);
   const d=(a.x-anchor.x)**2+(a.y-anchor.y)**2;
   if(d<(sparse?34:56)**2)list.push({q:a,partner:b,cost:d-(a.stepping?30:140)});
 }
 const {market}=cityHours(clock);
 const ride=squareShow(clock);
 if(ride&&!players.some(q=>q.daeguRide?.kind==="busking"&&Math.hypot(q.x-squareAct.mic.x,q.y-squareAct.mic.y)<2))
   add({...player,...squareAct.mic,heading:squareAct.heading+180,daeguRide:ride},-5000);
 for(const [i,q] of fixed.entries()){
  const phase=(clock+i*1189)%7800;
  if(q.customer&&(clock+i*1807)%22000>(market?21100:16200))continue;
  const gesture=q.audience&&ride&&phase<1550?{kind:"clap",at:clock-phase}:null;
  add({...q,gesture,heading:q.heading+Math.sin(clock*.001+i)*6},q.vendor?-400:market?-155:45);
 }
 for(const q of routes){
   if(Math.abs(q.x-anchor.x)>q.len+70||Math.abs(q.y-anchor.y)>q.len+70)continue;
   const t=(clock*.001*q.speed+q.len*2*q.phase)%(q.len*2),back=t>q.len,d=back?2*q.len-t:t;
   add({...q,x:q.x+q.dx*d,y:q.y+q.dz*d,heading:q.heading+(back?180:0),stepping:true});
 }
 list.sort((a,b)=>a.cost-b.cost);
 const out=[],limit=sparse?20:44;
 let speech=false;
 const fits=q=>!out.some(p=>(p.x-q.x)**2+(p.y-q.y)**2<.76**2);
 for(const {q,partner} of list){
   if(!fits(q)||partner&&(!fits(partner)||out.length+2>limit))continue;
   for(const p of partner?[q,partner]:[q]){
     if(p.chat){
       if(speech||!here(p.x,p.y,11))delete p.chat;
       else speech=true;
     }
     out.push(p);
   }
   if(out.length>=limit)break;
 }
 return out;
}