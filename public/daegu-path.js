import {passRoute,mountainZone} from "./palgong.js";
import {daeguWalkable as terrainWalkable,roads} from "./daegu-layout.js";
import {walkClear} from "./daegu-footing.js";
import {obstacleCount} from "./daegu-obstacles.js";
const daeguWalkable=p=>terrainWalkable(p)&&walkClear(p);
import {venueFloor,venueX,levels} from "./daegu-venue.js";
import {localDaegu,daeguPoint} from "./region-coordinates.js";

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function walkLine(a,b,buffer,step){
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
  if(!Number.isFinite(d)||!daeguWalkable(a))return false;
  const n=Math.ceil(d/step),sample={x:0,z:0};
  const sx=buffer?-dz*.124/d:0,sz=buffer?dx*.124/d:0;
  for(let i=1;i<n;i++){
    sample.x=a.x+dx*i/n;sample.z=a.z+dz*i/n;
    if(!daeguWalkable(sample))return false;
    if(buffer){
      sample.x+=sx;sample.z+=sz;
      if(!daeguWalkable(sample))return false;
      sample.x-=sx*2;sample.z-=sz*2;
      if(!daeguWalkable(sample))return false;
    }
  }
  return daeguWalkable(b);
}

// Keep the exported sightline inexpensive for non-player streets. Routes
// test both sides as well, so diagonal approaches clear rotated corners.
export const lineOpen=(a,b)=>walkLine(a,b,false,.32);
const safeLine=(a,b)=>walkLine(a,b,true,.22);

function push(queue,node){
  let k=queue.length;
  while(k>0){
    const j=(k-1)>>1;
    if(queue[j].score<=node.score)break;
    queue[k]=queue[j];k=j;
  }
  queue[k]=node;
}
function pop(queue){
  const first=queue[0],tail=queue.pop();
  if(queue.length){
    let i=0;
    while(i*2+1<queue.length){
      let j=i*2+1;
      if(j+1<queue.length&&queue[j+1].score<queue[j].score)j++;
      if(queue[j].score>=tail.score)break;
      queue[i]=queue[j];i=j;
    }
    queue[i]=tail;
  }
  return first;
}

function smoothGrid(path){
  const out=[path[0]];
  for(let i=0;i<path.length-1;){
    let j=Math.min(i+24,path.length-1);
    while(j>i+1&&!safeLine(path[i],path[j]))j--;
    out.push(path[j]);i=j;
  }
  return out;
}

// A bounded lattice only for the walk from an entrance to the street, short
// trips and disconnected paths. Do not cache every grid square in the city.
function grid(a,b,step,limit){
  if(safeLine(a,b))return [a,b];
  const cells=new Map(),queue=[];
  function cell(i,j){
    const key=i*65536+j;
    if(!cells.has(key)){
      const p={x:i*step,z:j*step,i,j,cost:Infinity,prev:null};
      cells.set(key,daeguWalkable(p)?p:null);
    }
    return cells.get(key);
  }
  function visit(q,prev,cost){
    q.cost=cost;q.prev=prev;
    push(queue,{q,cost,score:cost+1.17*distance(q,b)});
  }
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const q=cell(Math.round(a.x/step)+i,Math.round(a.z/step)+j);
    if(q&&safeLine(a,q))visit(q,null,distance(q,a));
  }
  while(queue.length&&cells.size<limit){
    const {q,cost}=pop(queue);
    if(q.cost!==cost)continue;
    if(distance(q,b)<=step*2.5&&safeLine(q,b)){
      const path=[b];
      for(let p=q;p;p=p.prev)path.push(p);
      path.push(a);return smoothGrid(path.reverse());
    }
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      if(!i&&!j)continue;
      const next=cell(q.i+i,q.j+j);
      const d=cost+step*(i&&j?Math.SQRT2:1);
      if(!next||d>=next.cost)continue;
      if(i&&j&&(!cell(q.i+i,q.j)||!cell(q.i,q.j+j)))continue;
      if(safeLine(q,next))visit(next,q,d);
    }
  }
  return null;
}

const binSize=24;
const bin=(i,j)=>i*2048+j;
let network;
function buildRoadGraph(){
  const nodes=[],bins=new Map(),shared=new Map();
  function point(x,z){
    const key=Math.round(x*100)*4000000+Math.round(z*100);
    let node=shared.get(key);
    if(node)return node;
    const id=bin(Math.floor(x/binSize),Math.floor(z/binSize));
    node={x,z,id:nodes.length,head:-1,inBin:bins.get(id),joined:false};
    nodes.push(node);shared.set(key,node);
    bins.set(id,node);
    return node;
  }
  // Compact adjacency lists. Both directions reference the same clearance
  // result. Avoid retaining two arrays and an object per mapped segment.
  let capacity=65536,count=0,dest=new Int32Array(2*capacity),next=new Int32Array(2*capacity),
    length=new Float32Array(capacity),state=new Int8Array(capacity);
  function grow(array){
    const larger=new array.constructor(array.length*2);
    larger.set(array);return larger;
  }
  function connect(a,b,multiplier){
    if(a===b)return;
    if(count===capacity){
      capacity*=2;dest=grow(dest);next=grow(next);length=grow(length);state=grow(state);
    }
    const k=2*count;
    dest[k]=b.id;next[k]=a.head;a.head=k;
    dest[k+1]=a.id;next[k+1]=b.head;b.head=k+1;
    length[count++]=distance(a,b)*multiplier;
  }
  for(const road of roads){
    let prev=null;
    for(const q of road.points){
      if(prev){
        const a=prev,n=Math.ceil(distance(a,q)/22);
        for(let k=1;k<n;k++){
          const p=point(a.x+(q.x-a.x)*k/n,a.z+(q.z-a.z)*k/n);
          connect(prev,p,1);prev=p;
        }
      }
      const next=point(q.x,q.z);
      if(prev)connect(prev,next,1);
      prev=next;
    }
  }
  shared.clear();
  function around(p,r,accept){
    const x=Math.floor((p.x+r)/binSize),z=Math.floor((p.z+r)/binSize);
    for(let i=Math.floor((p.x-r)/binSize);i<=x;i++){
      for(let j=Math.floor((p.z-r)/binSize);j<=z;j++){
        for(let q=bins.get(bin(i,j));q;q=q.inBin){
          const d=(p.x-q.x)**2+(p.z-q.z)**2;
          if(d<=r*r)accept(q,Math.sqrt(d));
        }
      }
    }
  }
  // Exact shared OSM vertices connect normally. Also bridge small gaps where
  // mapped paths end near a junction. These links cost more than paved roads
  // and must pass the same wall and water test as any mapped bridge.
  function join(p){
    if(p.joined)return;
    p.joined=true;
    around(p,17,(q,d)=>{
      if(q.joined)return;
      for(let k=p.head;k>=0;k=next[k])if(dest[k]===q.id)return;
      connect(p,q,d<3?1.1:1.85);
    });
  }
  // Coarse checks prune the search. An accepted path must pass a separate,
  // fine clearance check below; failures are cached and rerouted.
  function neighbors(q,d,cost,relax,strict){
    join(q);
    for(let k=q.head;k>=0;k=next[k]){
      const p=nodes[dest[k]],edge=k>>1,value=d+length[edge];
      if(value>=cost[p.id])continue;
      if(!state[edge])state[edge]=walkLine(q,p,false,1.5)?1:-1;
      if(strict&&state[edge]===1)state[edge]=safeLine(q,p)?2:-1;
      if(state[edge]>0)relax(p,q.id,value,edge);
    }
  }
  function confirm(a,b,edge){
    if(state[edge]===1)state[edge]=safeLine(a,b)?2:-1;
    return state[edge]===2;
  }
  let version=obstacleCount();
  function refresh(){
    if(version!==obstacleCount()){
      version=obstacleCount();
      state.fill(0);
    }
  }
  return {nodes,around,neighbors,confirm,refresh,arrival:new Int32Array(nodes.length),cost:new Float64Array(nodes.length),prev:new Int32Array(nodes.length)};
}

function access(graph,p){
  const result=new Map();
  const candidates=[];
  for(const r of [60,180,490,940]){
    candidates.length=0;
    graph.around(p,r,(node,d)=>candidates.push({node,d}));
    candidates.sort((a,b)=>a.d-b.d);
    for(const {node,d} of candidates.slice(0,48)){
      if(result.has(node.id)||!daeguWalkable(node)||!safeLine(p,node))continue;
      result.set(node.id,{node,path:[p,node],length:d});
      if(result.size>=12)return result;
    }
    if(result.size>=3||r>=180&&result.size)break;
  }
  if(!result.size){
    let attempts=0;
    for(const {node,d} of candidates){
      if(!daeguWalkable(node))continue;
      const path=grid(p,node,d<28?.8:d<95?2:5,4500);
      if(path){
        let length=0;
        for(let k=1;k<path.length;k++)length+=distance(path[k-1],path[k]);
        result.set(node.id,{node,path,length});
        if(result.size===3)break;
      }
      if(++attempts>=6)break;
    }
  }
  return result;
}

// Preserve road bends. Only simplify a sequence when every intermediate
// point lies within 65 cm of its replacement, and the new line is walkable.
function followRoad(path){
  const result=[path[0]];
  for(let i=0;i<path.length-1;){
    const a=path[i];
    let j=i+1;
    for(let next=j+1;next<path.length&&next<=i+12;next++){
      const b=path[next],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
      if(d>105||d<.01)break;
      let straight=true;
      for(let h=i+1;h<next;h++){
        const p=path[h];
        if(Math.abs(dx*(p.z-a.z)-dz*(p.x-a.x))>.65*d){straight=false;break;}
      }
      if(!straight)break;
      j=next;
    }
    if(j>i+1&&!safeLine(a,path[j]))j=i+1;
    result.push(path[j]);i=j;
  }
  return result;
}

function byRoad(a,b){
  const graph=network??=buildRoadGraph();
  graph.refresh();
  const from=access(graph,a),to=access(graph,b);
  if(!from.size||!to.size)return null;
  for(let attempt=0;attempt<4;attempt++){
    const path=search(graph,b,from,to,attempt===3);
    if(path!==false)return path;
  }
  return null;
}

function search(graph,b,from,to,strict){
  const {nodes,prev,cost,arrival}=graph;
  cost.fill(Infinity);
  const queue=[];
  let best=Infinity,last=null;
  function visit(q,parent,d){
    cost[q.id]=d;prev[q.id]=parent;
    push(queue,{q,cost:d,score:d+1.15*distance(q,b)});
  }
  for(const v of from.values())visit(v.node,-1,v.length*1.64);
  function relax(p,parent,d,edge){
    if(d<best){arrival[p.id]=edge;visit(p,parent,d);}
  }
  while(queue.length){
    const {q,cost:d,score}=pop(queue);
    if(score>=best)break;
    if(d!==cost[q.id])continue;
    const exit=to.get(q.id);
    if(exit&&d+exit.length*1.64<best){
      last=exit;best=d+exit.length*1.64;
    }
    graph.neighbors(q,d,cost,relax,strict);
  }
  if(!last)return null;
  const road=[];
  let clear=true;
  for(let p=last.node.id;p>=0;p=prev[p]){
    road.push(nodes[p]);
    if(prev[p]>=0&&!graph.confirm(nodes[p],nodes[prev[p]],arrival[p]))clear=false;
  }
  if(!clear)return false;
  const first=from.get(road.at(-1).id);
  return [...first.path.slice(0,-1),...followRoad(road.reverse()),...last.path.slice(0,-1).reverse()];
}

function outdoors(a,b){
  const d=distance(a,b);
  if(d<70){
    const nearest=grid(a,b,d<26?.5:1.25,6500);
    if(nearest)return nearest;
  }
  const road=byRoad(a,b);
  if(road)return road;
  for(const step of (d<210?[2,4]:d<1000?[5,10]:[15,30])){
    const path=grid(a,b,step,17000);
    if(path)return path;
  }
  return null;
}

import {insideChurch} from "./daegu-cathedral.js";
export function route(start,end){
  if(![start?.x,start?.y,end?.x,end?.y].every(Number.isFinite))return [];
  const a=localDaegu(start),b=localDaegu(end),fa=venueFloor(a),fb=venueFloor(b);
  if(!daeguWalkable(a)||!daeguWalkable(b))return [];
  if(mountainZone(a.x,a.z)||mountainZone(b.x,b.z))return passRoute(a,b,route);
  if((fa>0||fb>0)&&fa!==fb)return [];
  let path;
  if(insideChurch(a)!==insideChurch(b))return [];
  if(insideChurch(a))path=grid(a,b,.34,14500);
  else if(fa===fb&&fa>=0)path=grid(a,b,.4,4100);
  else{
    const door={x:venueX-13,z:levels[0].z};
    const prefix=fa===0?grid(a,door,.4,4800):[a];
    const suffix=fb===0?grid(door,b,.4,4800):[b];
    if(!prefix||!suffix)return [];
    const street=outdoors(prefix.at(-1),suffix[0]);
    if(street)path=[...prefix.slice(0,-1),...street,...suffix.slice(1)];
  }
  if(!path)return [];
  const world=[];
  for(let i=1;i<path.length;i++){
    if(distance(path[i-1],path[i])>1e-7)world.push(daeguPoint(path[i]));
  }
  return world.length?world:[daeguPoint(b)];
}
