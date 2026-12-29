import {residentAppearance} from "./resident-appearance.js";
import {daeguWalkable,roads} from "./daegu-layout.js";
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
    for(const side of [-1,1]){
      const offset=side*(main?2.35:1.34),at=d=>({x:a.x+(dx*d-dz*offset)/l,z:a.z+(dz*d+dx*offset)/l});
      let start=1;
      for(let d=1;d<l;d+=.55){
        if(d<l-.6&&daeguWalkable(at(d)))continue;
        const length=d-start-.6;
        if(length>=6){
          const p=daeguPoint(at(start));
          for(let i=0,n=Math.ceil(length/(main?3.8:8));i<n;i++)routes.push({...profile(),...p,dx:dx/l,dz:dz/l,
            heading:Math.atan2(dx,-dz)/rad,len:length,phase:(i+.13*side+.08*j)/n,speed:1.12+.09*(j%5)});
        }
        start=d+.55;
      }
    }
  }
 }
 return {fixed,routes,player:profile()};
}
export function marketPeople(clock,anchor,players,sparse){
 if(!nearDongs(anchor.x-50000,anchor.y-40000))return [];
 plans??=plan();
 const {fixed,routes,player}=plans,list=[];
 const add=(q,priority=0)=>{
   const d=(anchor.x-q.x)**2+(anchor.y-q.y)**2;
   if(d<(sparse?38:66)**2)list.push({q,cost:d+priority});
 };
 const ride=squareShow(clock);
 if(ride&&!players.some(q=>q.daeguRide?.kind==="busking"&&Math.hypot(q.x-squareAct.mic.x,q.y-squareAct.mic.y)<2))
   add({...player,...squareAct.mic,heading:squareAct.heading+180,daeguRide:ride},-5000);
 for(const [i,q] of fixed.entries()){
  const phase=(clock+i*1189)%7800;
  if(q.customer&&(clock+i*1807)%22000>16200)continue;
  const gesture=q.audience&&ride&&phase<1550?{kind:"clap",at:clock-phase}:null;
  add({...q,gesture,heading:q.heading+Math.sin(clock*.001+i)*6},q.vendor?-400:45);
 }
 for(const q of routes){
   if(Math.abs(q.x-anchor.x)>q.len+70||Math.abs(q.y-anchor.y)>q.len+70)continue;
   const t=(clock*.001*q.speed+q.len*2*q.phase)%(q.len*2),back=t>q.len,d=back?2*q.len-t:t;
   add({...q,x:q.x+q.dx*d,y:q.y+q.dz*d,heading:q.heading+(back?180:0),stepping:true});
 }
 list.sort((a,b)=>a.cost-b.cost);
 const out=[];
 for(const {q} of list){
  if(out.some(p=>(p.x-q.x)**2+(p.y-q.y)**2<.76**2))continue;
  out.push(q);if(out.length>=(sparse?14:32))break;
 }
 return out;
}