import {residentStreets} from "./daegu-resident-streets.js";
import {residentAppearance} from "./resident-appearance.js";
import {nearDongs} from "./dongseong-market.js";
import {localDaegu} from "./region-coordinates.js";
import {districtShoppers} from "./dongseong-outings.js";
import {waitingPeople} from "./daegu-hours.js";
import {crossingPeople} from "./daegu-crosswalks.js";
import {excursions} from "./daegu-excursions.js";

const {nodes}=residentStreets;
const street=i=>({x:nodes[i][0]-50000,z:nodes[i][1]-40000});
const cell=(x,y)=>Math.floor(x/80)*2048+Math.floor(y/80);
const grid=new Map(),routes=new Map();
for(let i=1;i<nodes.length;i++){
 const [x,y,links]=nodes[i];
 if(!links.length)continue;
 const k=cell(x,y);
 if(!grid.has(k))grid.set(k,[]);
 grid.get(k).push(i);
}
const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
function trip(i){
 const pts=[street(i)],seen=new Set([i]);
 let total=0,j=i;
 for(let n=0;n<13&&total<115;n++){
   const a=pts.at(-1),prev=pts.at(-2)??a;
   const choices=nodes[j][2].filter(k=>k&&!seen.has(k));
   let best=-Infinity,next;
   for(const k of choices){
     const p=street(k),d=length(a,p);
     if(d>17.1||d<1)continue; // never traverse a station teleport
     const forward=((p.x-a.x)*(a.x-prev.x)+(p.z-a.z)*(a.z-prev.z))/d;
     const score=forward+(k*1237+i*3017+n*19)%17;
     if(score>best){best=score;next=k;}
   }
   if(!next)break;
   const p=street(next);
   // Resident graph edges already passed lineOpen when the city loaded.
   total+=length(a,p);p.s=total;pts.push(p);seen.add(next);j=next;
 }
 pts[0].s=0;
 if(total<7)return null;
 return {pts,total,pace:1.1+(i*17%51)*.01,person:{id:"outing-walk-"+i,...residentAppearance(371+i)}};
}
function wander(i,clock){
 if(!routes.has(i))routes.set(i,trip(i));
 const r=routes.get(i);if(!r)return;
 const {pts,total,pace,person}=r,seconds=total/pace,period=2*seconds+13;
 const t=(clock*.001+i*129.73)%period,back=t>seconds+8;
 const d=Math.max(0,Math.min(total,back?(period-5-t)*pace:t*pace));
 let j=1;
 while(j<pts.length-1&&pts[j].s<d)j++;
 const a=pts[j-1],b=pts[j],f=(d-a.s)/(b.s-a.s),dx=b.x-a.x,dz=b.z-a.z;
 const heading=Math.atan2(dx,-dz)*180/Math.PI+(back?180:0);
 const q={...person,x:50000+a.x+dx*f,y:40000+a.z+dz*f,heading,stepping:d>0&&d<total};
 if(!q.stepping&&d===total)q.gesture={kind:i%2?"peace":"wave",at:clock-(t-seconds)*1000};
 return q;
}

// Bound work by the nearby street graph, not by the size of Daegu.
// Keep longer paths through the market as well as the local foot traffic.
export function cityVisitors(clock,anchor,players,sparse,locals){
 const extra=excursions(clock,anchor,players,sparse),p=localDaegu(anchor);
 const busy=nearDongs(p.x,p.z),reach=sparse?43:68;
 const capacity=busy?(sparse?4:10):(sparse?12:26);
 if(extra.length<capacity)extra.push(...crossingPeople(p,clock,reach,Math.min(capacity-extra.length,sparse?6:14)));
 const limit=capacity-extra.length;
 if(limit<=0||anchor.daeguRide?.kind==="spark")return extra;
 const key=cell(anchor.x,anchor.y),list=[];
 for(const q of waitingPeople(p,clock,reach))list.push({q,d:(q.x-anchor.x)**2+(q.y-anchor.y)**2-185});
 if(!busy)for(const q of districtShoppers(p,clock,reach)){
   const d=(q.x-anchor.x)**2+(q.y-anchor.y)**2;
   if(d<reach*reach)list.push({q,d:d-65});
 }
 for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++){
   const ids=grid.get(key+x*2048+y);if(!ids)continue;
   for(const i of ids){
     if((nodes[i][0]-anchor.x)**2+(nodes[i][1]-anchor.y)**2>(reach+134)**2)continue;
     const q=wander(i,clock);if(!q)continue;
     const d=(q.x-anchor.x)**2+(q.y-anchor.y)**2;
     if(d<reach*reach)list.push({q,d});
   }
 }
 list.sort((a,b)=>a.d-b.d);
 let free=limit;
 for(const {q} of list){
   const close=p=>(p.x-q.x)**2+(p.y-q.y)**2<(p.queue&&p.queue===q.queue ? .7 : 1.04);
   if(locals.some(close)||extra.some(close))continue;
   if(q.chat&&((q.x-anchor.x)**2+(q.y-anchor.y)**2>10**2||extra.some(a=>a.chat)))delete q.chat;
   extra.push(q);
   if(!--free)break;
 }
 return extra;
}