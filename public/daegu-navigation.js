import {lotAt} from "./daegu-city-parks.js";
import {apronContains,carRentals} from "./daegu-car.js";
import {fuelAccess} from "./daegu-fuel-access.js";
import {passRoute,mountainZone} from "./palgong.js";
import {bounds,roads,daeguWalkable,roadProfile as laneData} from "./daegu-layout.js";
import {aboveCity} from "./daegu-apsan.js";
import {cableBase} from "./daegu-sites.js";
import {venueFloor} from "./daegu-venue.js";
import {daeguPoint,localDaegu} from "./region-coordinates.js";

const clamp=t=>Math.max(0,Math.min(1,t));
const inside=p=>p.x>=bounds.minX&&p.x<=bounds.maxX&&p.z>=bounds.minZ&&p.z<=bounds.maxZ;
const outdoor=p=>venueFloor(p)<0&&daeguWalkable(p);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let graph;

// Use the same centre lines as carFits. Only shared map vertices form
// junctions. Intersecting bridge and surface roads do not form a shortcut.
// Read laneData directly because it includes one-way alleys, too.
function network(){
  const nodes=[],ids=new Map();
  let size=0;
  for(const r of roads)if(r.kind==="street"||r.kind==="alley")size+=r.points.length-1;
  const next=new Int32Array(2*size),dest=new Int32Array(2*size);
  const cost=new Float32Array(size),radius=new Float32Array(size),clear=new Int8Array(size);
  let count=0;
  function node(p){
    const key=Math.round(p.x*100)*2000000+Math.round(p.z*100);
    let id=ids.get(key);
    if(id==null){
      id=nodes.length;ids.set(key,id);
      nodes.push({x:p.x,z:p.z,head:-1});
    }
    return id;
  }
  function link(k,a,b,allowed){
    dest[k]=b;
    if(!allowed){next[k]=-2;return;}
    next[k]=nodes[a].head;nodes[a].head=k;
  }
  for(let i=0;i<roads.length;i++){
    const r=roads[i];
    if(r.kind!=="street"&&r.kind!=="alley")continue;
    const {oneway=0,highway}=laneData(i);
    if(highway==="busway")continue;
    const weight=r.kind==="street"?1:highway==="service"?1.62:1.28;
    let a=node(r.points[0]);
    for(let j=1;j<r.points.length;j++){
      const b=node(r.points[j]);
      if(a===b)continue;
      link(2*count,a,b,oneway>=0);link(2*count+1,b,a,oneway<=0);
      radius[count]=r.width*.5+.72;
      cost[count++]=distance(nodes[a],nodes[b])*weight;
      a=b;
    }
  }
  return {nodes,next,dest,cost,clear,radius,count,score:new Float64Array(nodes.length),
    parent:new Int32Array(nodes.length),start:new Int32Array(nodes.length)};
}

// Test the centre and both sides of the widest hire car. Only check links
// actually selected by A*, then cache failures as well as successes.
function open(a,b,endClearance=0){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(!len)return outdoor(a);
  const u=-dz*.97/len,v=dx*.97/len,n=Math.ceil((len+endClearance*2)/.45);
  const p={x:0,z:0};
  for(let i=0;i<=n;i++){
    const f=(i/n*(len+2*endClearance)-endClearance)/len;
    p.x=a.x+dx*f;p.z=a.z+dz*f;
    if(!outdoor(p))return false;
    p.x+=u;p.z+=v;if(!outdoor(p))return false;
    p.x-=2*u;p.z-=2*v;if(!outdoor(p))return false;
  }
  return true;
}

// Project onto existing segments, including long segments without a nearby
// vertex. A pin may lie inside a park or building. The blue line ends on
// the accessible road and never invents a final straight drive to that pin.
function projections(p,origin){
  const {nodes,dest,radius,count,clear}=graph,near=[];
  // A recessed hire bay may sit up to 6 m beyond the asphalt. The Arc
  // parking row opens onto its own aisle a little farther away. Keep the
  // original strict projection for every other position, including viaducts.
  const hire=origin&&carRentals.find(l=>apronContains(l,p.x,p.z)||
    l.place==="gangjeong"&&(p.x-l.x)**2+(p.z-l.z)**2<=5.3**2);
  const reach=hire?(hire.place==="gangjeong"?10:6)-.72:1;
  let best=origin?17:Infinity;
  for(let i=0;i<count;i++){
    const a=nodes[dest[2*i+1]],b=nodes[dest[2*i]],dx=b.x-a.x,dz=b.z-a.z;
    const px=p.x-a.x,pz=p.z-a.z;
    const t=clamp((px*dx+pz*dz)/(dx*dx+dz*dz)),x=a.x+t*dx,z=a.z+t*dz;
    const d2=(x-p.x)**2+(z-p.z)**2;
    if(d2>(best+65)**2||origin&&d2>Math.max(5.3,radius[i]+reach)**2)continue;
    const gap=Math.sqrt(d2);
    if(gap<best)best=gap;
    near.push({x,z,t,gap,i});
  }
  near.sort((a,b)=>a.gap-b.gap);
  const list=[];
  for(const q of near){
    if(list.length>=24||q.gap>best+(origin?16:65))break;
    if(clear[q.i]<0||!outdoor(q)||origin&&!open(p,q))continue;
    if(origin&&list.length&&q.gap>list[0].gap+1.2)break;
    list.push(q);
  }
  return list;
}

function push(heap,item){
  let i=heap.length;
  while(i){
    const j=(i-1)>>1;
    if(heap[j].rank<=item.rank)break;
    heap[i]=heap[j];i=j;
  }
  heap[i]=item;
}
function pop(heap){
  const item=heap[0],tail=heap.pop();
  if(heap.length){
    let i=0;
    while(2*i+1<heap.length){
      let j=2*i+1;
      if(j+1<heap.length&&heap[j+1].rank<heap[j].rank)j++;
      if(heap[j].rank>=tail.rank)break;
      heap[i]=heap[j];i=j;
    }
    heap[i]=tail;
  }
  return item;
}

// Virtual split points at both ends obey the same direction as the full
// street. Never snap past a one-way segment just because its vertex is close.
function solve(starts,goals,pin){
  const {nodes,score,parent,start,dest,next,cost,clear}=graph;
  const queue=[],ends=new Map();
  let answer=null,limit=Infinity;
  score.fill(Infinity);
  function visit(id,d,edge,src){
    if(d>=score[id])return;
    const rank=d+distance(nodes[id],pin);
    if(rank>=limit)return;
    score[id]=d;parent[id]=edge;start[id]=src;
    push(queue,{id,d,rank});
  }
  function best(id,src,goal,total){
    if(total<limit){answer={id,src,goal};limit=total;}
  }
  for(const q of goals){
    const penalty=q.gap+32*(q.gap-goals[0].gap);
    for(let s=0;s<2;s++){
      const k=2*q.i+s,t=s?1-q.t:q.t,id=dest[k^1];
      if(next[k]===-2&&t>0)continue;
      if(!ends.has(id))ends.set(id,[]);
      ends.get(id).push({q,d:penalty+cost[q.i]*t});
    }
  }
  for(const [src,q] of starts.entries()){
    for(const g of goals)if(q.i===g.i&&next[2*q.i+(g.t<q.t?1:0)]!==-2){
      best(-1,src,g,q.gap+cost[q.i]*Math.abs(g.t-q.t)+g.gap+32*(g.gap-goals[0].gap));
    }
    for(let s=0;s<2;s++){
      const k=2*q.i+s,t=s?q.t:1-q.t;
      if(next[k]!==-2||!t)visit(dest[k],q.gap+t*cost[q.i],-1,src);
    }
  }
  while(queue.length){
    const {id,d,rank}=pop(queue);
    if(rank>=limit)break;
    if(score[id]!==d)continue;
    const targets=ends.get(id);
    if(targets)for(const end of targets)best(id,start[id],end.q,d+end.d);
    for(let k=nodes[id].head;k>=0;k=next[k]){
      const i=k>>1;
      if(clear[i]>=0)visit(dest[k],d+cost[i],k,start[id]);
    }
  }
  if(!answer)return null;
  const points=[answer.goal],links=[answer.goal.i];
  for(let n=answer.id;n>=0;){
    points.push(nodes[n]);
    const k=parent[n];if(k<0)break;
    links.push(k>>1);n=dest[k^1];
  }
  if(answer.id>=0)links.push(starts[answer.src].i);
  points.push(starts[answer.src]);
  return {points:points.reverse(),links:links.reverse()};
}

import {westParking} from "./daegu-west-service.js";
export function drivingRoute(from,to){
  if(!from||!to)return [];
  const a=localDaegu(from),target=localDaegu(to);
  if(mountainZone(a.x,a.z)||mountainZone(target.x,target.z))return passRoute(a,target,drivingRoute,true);
  if(!inside(a)||!inside(target))return [];
  // The ridge has a walking trail but no road connection. Take the driver
  // to the lower station, keeping the selected summit pin for the transfer.
  // Keep the cultural centre pin so walking directions can resume on exit.
  const plaza=target.z>=3220&&target.z<3525&&target.x> -11710&&target.x< -11310;
  const b=plaza?westParking:aboveCity(target.x,target.z)?cableBase:target;
  graph??=network();
  const origin=lotAt(a.x,a.z),destination=lotAt(b.x,b.z);
  if(origin&&distance(a,b)<.001)return [from,daeguPoint(b)];
  const aisle=(l,p)=>l.at(0,Math.max(0,l.local(p.x,p.z).v));
  if(origin&&origin===destination)return [daeguPoint(aisle(origin,a)),daeguPoint(aisle(destination,b))];
  const out=origin||fuelAccess(a,roads),into=destination||fuelAccess(b,roads);
  // A nearby parallel street must not win over the actual driveway.
  const starts=projections(out?.entry??a,true).filter(p=>!out||p.gap<.25);
  const goals=projections(into?.entry??b,false).filter(p=>!into||p.gap<.25);
  if(!starts.length||!goals.length)return [];
  const {clear,nodes,dest}=graph;
  for(let trial=0;trial<28;trial++){
    const route=solve(starts,goals,into?.entry??b);if(!route)return [];
    const {points,links}=route;
    let ok=true;
    for(let j=0;j<links.length;j++){
      const id=links[j];
      if(!clear[id])clear[id]=open(nodes[dest[id*2]],nodes[dest[id*2+1]],2.04)?1:-1;
      if(clear[id]<0)ok=false;
    }
    if(ok){
      const result=[daeguPoint(points[0])];
      for(let j=1;j<points.length;j++)if(distance(points[j-1],points[j])>.001)result.push(daeguPoint(points[j]));
      if(origin)result.unshift(daeguPoint(aisle(origin,a)),daeguPoint(origin.at(0,0)));
      else if(out)result.unshift(daeguPoint(out.aisle));
      if(destination)result.push(daeguPoint(destination.at(0,0)),daeguPoint(aisle(destination,b)));
      else if(into)result.push(daeguPoint(into.aisle));
      if(result.length===1)result.push({...result[0]});
      return result;
    }
    for(const list of [starts,goals]){
      for(let i=list.length-1;i>=0;i--)if(clear[list[i].i]<0)list.splice(i,1);
      if(!list.length)return [];
    }
  }
  return [];
}

const metrics=new WeakMap();
function profile(path){
  const n=path.length,at=new Float64Array(n),turns=[];
  for(let i=1;i<n;i++)at[i]=at[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);
  for(let i=1;i<n-1;i++){
    // A rounded junction often consists of several 1–3 m segments. Look
    // both ways along the approach and keep one instruction for the bend.
    let a=i-1,b=i+1;
    while(a&&at[i]-at[a]<9)a--;
    while(b<n-1&&at[b]-at[i]<9)b++;
    const ux=path[i].x-path[a].x,uy=path[i].y-path[a].y;
    const vx=path[b].x-path[i].x,vy=path[b].y-path[i].y;
    const angle=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy)*180/Math.PI;
    const strength=Math.abs(angle);
    if(strength<34)continue;
    const prev=turns.at(-1);
    if(prev&&at[i]-prev.at<12&&angle*prev.angle>0){
      if(Math.abs(prev.angle)>=strength)continue;
      turns.pop();
    }
    turns.push({at:at[i],angle,turn:strength>145?"uturn":angle>0?"right":"left"});
  }
  const result={at,turns};metrics.set(path,result);return result;
}

// Immutable world-coordinate polyline in, distances in metres out. Reuse
// the bend list between fixes. Only a new route needs a new profile.
export function drivingCue(path,car){
  if(!path?.length||!car)return null;
  const {at,turns}=metrics.get(path)??profile(path);
  const yaw=(car.heading??0)*Math.PI/180,fx=Math.sin(yaw),fy=-Math.cos(yaw);
  let index=0,progress=0,offRoute=Infinity,facing=-1;
  const snap={x:path[0].x,y:path[0].y};
  for(let i=0;i<path.length-1;i++){
    const a=path[i],b=path[i+1],dx=b.x-a.x,dy=b.y-a.y,len=at[i+1]-at[i];
    const t=len?clamp(((car.x-a.x)*dx+(car.y-a.y)*dy)/(len*len)):0;
    const x=a.x+t*dx,y=a.y+t*dy,d=Math.sqrt((car.x-x)**2+(car.y-y)**2);
    const dot=len?(fx*dx+fy*dy)/len:0;
    if(d>offRoute+.0001||Math.abs(d-offRoute)<.0001&&dot<facing)continue;
    offRoute=d;index=i;progress=at[i]+t*len;facing=dot;
    snap.x=x;snap.y=y;
  }
  if(path.length===1)offRoute=Math.hypot(snap.x-car.x,snap.y-car.y);
  const remaining=Math.max(0,at.at(-1)-progress);
  const next=turns.find(t=>t.at>progress+.3);
  let distance=next?next.at-progress:remaining,turn=next?.turn??"straight";
  if(remaining<12&&offRoute<=16){turn="arrive";distance=remaining;}
  else if(Number.isFinite(car.heading)&&facing<-.72&&remaining>8){turn="uturn";distance=0;}
  return {remaining,distance,turn,offRoute,index,snap};
}
