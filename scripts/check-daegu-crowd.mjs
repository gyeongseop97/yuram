import assert from "node:assert/strict";
import {createFootTraffic} from "../public/daegu-foot-traffic.js";
import {onMedian,onFootway,footwayLink,safeStep} from "../public/daegu-footpaths.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {marketPeople} from "../public/dongseong-people.js";

const median={x:-1198,z:-183};
assert(onMedian(median.x,median.z));
assert(!onFootway(median));
assert(!safeStep(daeguPoint(median),median.x,median.z));
assert(!footwayLink(median,{x:-1198,z:-180}));
let centre;
for(let x=-8;x<=6&&!centre;x++)for(let z=-25;z<21;z++){
 if([-1,0,1].every(d=>footwayLink({x:x-4,z:z+d},{x:x+4,z:z+d}))){
    centre=daeguPoint({x,z});break;
 }
}
assert(centre);
for(const hz of [15,30,60]){
 const solver=createFootTraffic();
 let min=5,prev;
 for(let i=0;i<=6*hz;i++){
   const list=[-1,1].map((sign,k)=>({id:"walker-"+k,x:centre.x+sign*(3-i/hz),y:centre.y,stepping:true,heading:k?-90:90}));
   solver.resolve(list,[],i*1000/hz);
   assert.equal(list.length,2);
   const [a,b]=list;
   min=Math.min(min,Math.hypot(b.x-a.x,b.y-a.y));
   for(const p of list)assert(onFootway(localDaegu(p)));
   if(prev)assert(Math.hypot(a.x-prev.x,a.y-prev.y)<3.6/hz);
   prev=a;
 }
 assert(min>.72,`passing clearance ${min} at ${hz} Hz`);
 assert(prev.x>centre.x+2.7);
 console.log({hz,min});
}
const anchor=daeguPoint({x:-47,z:22}),crowd=createFootTraffic();
let frames=0,tooClose=0,total=0,blink=0,last=new Set(),older=new Set();
for(let i=0;i<360;i++){
 const clock=1795724489000+i*50;
 const list=marketPeople(clock,anchor,[],false,crowd.held);
 const count=list.length;
 crowd.resolve(list,[anchor],clock);
 assert.equal(count,list.length);
 const ids=new Set(list.map(q=>q.id));
 assert.equal(ids.size,count);
 for(const id of ids)if(!last.has(id)&&older.has(id))blink++;
 older=last;last=ids;
 for(let n=0;n<list.length;n++){
   const a=list[n];
   for(let j=0;j<n;j++){
     const b=list[j];if((a.x-b.x)**2+(a.y-b.y)**2<.5**2)tooClose++;
   }
   total++;
 }
 frames++;
}
console.log({frames,total,tooClose,blink});
assert.equal(tooClose,0);
// A second viewer can receive the source positions in reverse order.
const views=[createFootTraffic(),createFootTraffic()];
for(let frame=0;frame<50;frame++){
 const now=1795724489000+frame*40,raw=marketPeople(now,anchor,[],false,views[0].held);
 const [a,b]=[raw,raw.map(p=>({...p})).reverse()];
 views[0].resolve(a,[anchor],now);
 views[1].resolve(b,[anchor],now);
 assert.deepEqual(a,b.reverse());
}
assert.equal(blink,0);