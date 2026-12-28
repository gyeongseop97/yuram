// 실제 도로 선형(OpenStreetMap, ODbL)에서 굽은 모양만 옮겨 오는 도구.
// 게임 도로의 꼭짓점(교차점·끝점)은 그대로 두고, 꼭짓점 사이가 굽은 길인데 직선으로 줄여져 있던 곳에만
// 실제 선형의 중간 점을 끼워 넣는다. 양 끝에서 게임 선과 실제 선이 벌어진 만큼은 그대로 유지한다
// (중앙선·분리도로처럼 일부러 옮겨 둔 선이 실제 차로 위로 끌려가지 않게).
import {readFileSync} from "node:fs";

export function loadOsm(file,{lon0,lat0,mx,mz},{skip=()=>false}={}){
 const data=JSON.parse(readFileSync(file,"utf8"));
 const nodes=new Map(),edges=[],grid=new Map(),cell=50;
 for(const e of data.elements){
  if(e.type!=="way"||!e.geometry||skip(e.tags??{}))continue;
  const pts=e.geometry.map((g,i)=>{
   // 같은 좌표의 점은 같은 교차점이다(내려받은 자료에 점 번호가 없어도 이어진다).
   const id=g.lat.toFixed(7)+","+g.lon.toFixed(7);let n=nodes.get(id);
   if(!n){n={id,x:(g.lon-lon0)*mx,z:(lat0-g.lat)*mz,links:[]};nodes.set(id,n);}
   return n;
  });
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],len=Math.hypot(a.x-b.x,a.z-b.z);
   if(len<.01)continue;
   const edge={a,b,len,tags:e.tags??{},way:e.id};
   a.links.push({to:b,len});b.links.push({to:a,len});edges.push(edge);
   for(let cx=Math.floor(Math.min(a.x,b.x)/cell);cx<=Math.floor(Math.max(a.x,b.x)/cell);cx++)
    for(let cz=Math.floor(Math.min(a.z,b.z)/cell);cz<=Math.floor(Math.max(a.z,b.z)/cell);cz++){
     const key=cx+","+cz;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(edge);
    }
  }
 }
 function near(p,radius){
  const found=[],seen=new Set();
  for(let cx=Math.floor((p.x-radius)/cell);cx<=Math.floor((p.x+radius)/cell);cx++)
   for(let cz=Math.floor((p.z-radius)/cell);cz<=Math.floor((p.z+radius)/cell);cz++)
    for(const edge of grid.get(cx+","+cz)??[]){
     if(seen.has(edge))continue;seen.add(edge);
     const {a,b,len}=edge,t=Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/(len*len)));
     const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,d=Math.hypot(p.x-x,p.z-z);
     if(d<=radius)found.push({edge,t,x,z,d});
    }
  return found.sort((u,v)=>u.d-v.d);
 }
 return {nodes,edges,near};
}

// from(투영점)에서 to(투영점)까지 실제 도로망을 따라가는 가장 짧은 길. limit 를 넘으면 null.
function trace(from,to,limit){
 if(from.edge===to.edge)return [{x:from.x,z:from.z},{x:to.x,z:to.z}];
 const best=new Map(),queue=[];
 const push=(node,cost,prev)=>{
  if(cost>limit||(best.get(node)?.cost??Infinity)<=cost)return;
  best.set(node,{cost,prev});queue.push({node,cost});
 };
 push(from.edge.a,from.t*from.edge.len,null);push(from.edge.b,(1-from.t)*from.edge.len,null);
 let goal=null,goalCost=Infinity;
 while(queue.length){
  let k=0;for(let i=1;i<queue.length;i++)if(queue[i].cost<queue[k].cost)k=i;
  const {node,cost}=queue.splice(k,1)[0];
  if(best.get(node).cost<cost)continue;
  if(cost>=goalCost)break;
  for(const [end,rest] of [[to.edge.a,to.t*to.edge.len],[to.edge.b,(1-to.t)*to.edge.len]])
   if(node===end&&cost+rest<goalCost){goalCost=cost+rest;goal=node;}
  for(const link of node.links)push(link.to,cost+link.len,node);
 }
 if(!goal||goalCost>limit)return null;
 const path=[{x:to.x,z:to.z}];
 for(let n=goal;n;n=best.get(n).prev)path.push({x:n.x,z:n.z});
 path.push({x:from.x,z:from.z});
 return path.reverse();
}
const chordDistance=(p,a,b)=>{
 const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;
 return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
};
function simplify(points,tolerance){
 if(points.length<3)return points;
 let worst=0,index=0;
 for(let i=1;i<points.length-1;i++){const d=chordDistance(points[i],points[0],points.at(-1));if(d>worst){worst=d;index=i;}}
 if(worst<=tolerance)return [points[0],points.at(-1)];
 return [...simplify(points.slice(0,index+1),tolerance).slice(0,-1),...simplify(points.slice(index),tolerance)];
}

// a→b 직선 구간을 실제 선형에 맞춰 굽힌다. 끼워 넣을 중간 점들을 돌려준다(없으면 빈 배열).
export function bend(osm,a,b,{reach=22,least=18,keep=.35,detail=.3}={}){
 const chord=Math.hypot(b.x-a.x,b.z-a.z);
 if(chord<least)return [];
 const ux=(b.x-a.x)/chord,uz=(b.z-a.z)/chord;
 const along=c=>Math.abs((c.edge.b.x-c.edge.a.x)*ux+(c.edge.b.z-c.edge.a.z)*uz)/c.edge.len;
 // 끝점에서는 교차하는 길도 가까이 있으므로, 구간과 나란한 실제 차로만 후보로 삼는다.
 const starts=osm.near(a,reach).filter(c=>along(c)>.55).slice(0,5),ends=osm.near(b,reach).filter(c=>along(c)>.55).slice(0,5);
 let best=null;
 for(const from of starts)for(const to of ends){
  // 양 끝에서 같은 쪽으로 비슷하게 벌어져 있어야 같은 길이다.
  const ox=a.x-from.x,oz=a.z-from.z,px=b.x-to.x,pz=b.z-to.z;
  if(Math.hypot(ox-px,oz-pz)>Math.max(4,chord*.06))continue;
  const path=trace(from,to,chord*1.12+12);
  if(!path)continue;
  let length=0;for(let i=1;i<path.length;i++)length+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
  if(length<chord*.985-3)continue;
  const score=from.d+to.d+Math.abs(length-chord)+Math.hypot(ox-px,oz-pz)*2;
  if(!best||score<best.score)best={score,path,length,ox,oz,px,pz};
 }
 if(!best)return [];
 const {path,length,ox,oz,px,pz}=best,moved=[];
 let walked=0;
 for(let i=1;i<path.length-1;i++){
  walked+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
  const t=walked/length;
  if(walked<2.5||length-walked<2.5)continue;
  moved.push({x:path[i].x+ox+(px-ox)*t,z:path[i].z+oz+(pz-oz)*t});
 }
 const line=simplify([a,...moved,b],detail).slice(1,-1);
 // 직선과 거의 같으면 손대지 않는다.
 if(!line.some(p=>chordDistance(p,a,b)>=keep))return [];
 // 실제 선형이 구간 밖으로 크게 벗어나면(다른 길을 돌아간 경우) 쓰지 않는다.
 if(line.some(p=>chordDistance(p,a,b)>chord*.3+4))return [];
 return line.map(p=>({x:+p.x.toFixed(1),z:+p.z.toFixed(1)}));
}

// 꺾은선 전체를 굽힌다. 원래 꼭짓점은 모두 남는다.
export function bendLine(osm,points,options){
 const out=[points[0]];let added=0,worst=0;
 for(let i=1;i<points.length;i++){
  const extra=bend(osm,points[i-1],points[i],options);
  for(const p of extra)worst=Math.max(worst,chordDistance(p,points[i-1],points[i]));
  added+=extra.length;out.push(...extra,points[i]);
 }
 return {points:out,added,worst};
}

// 한 줄짜리 자료 파일에서 "key": 뒤의 배열 값만 바꿔 끼운다(나머지 글자는 그대로 둔다).
export function replaceArray(text,key,value){
 const at=text.indexOf(`"${key}":`);
 if(at<0)throw new Error("없는 항목 "+key);
 let i=at+key.length+3,depth=0;
 if(text[i]!=="[")throw new Error(key+" 은 배열이 아니다");
 for(let j=i;j<text.length;j++){
  if(text[j]==="[")depth++;
  else if(text[j]==="]"&&--depth===0)return text.slice(0,i)+value+text.slice(j+1);
 }
 throw new Error("닫히지 않은 배열 "+key);
}
export const coords=points=>"["+points.map(p=>`[${p.x.toFixed(1)},${p.z.toFixed(1)}]`).join(",")+"]";
