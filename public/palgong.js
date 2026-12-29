import {mountainLine} from "./palgong-line.js";
import {daeguPoint} from "./region-coordinates.js";
// A separate district north of the city. No scale change or rotation.
export const mountainZone=(x,z)=>z< -3100&&z>=-5100&&x< -1500&&x>=-13000;
const points=[],cells=new Map(),key=(x,z)=>Math.floor(x/48)*1024+Math.floor(z/48);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function append([x,z,h]){
  const a=points.at(-1),length=a?Math.hypot(x-a.x,z-a.z):0;
  if(a&&length<.1)return;
  points.push({x,z,h,s:(a?.s??0)+length,index:points.length});
}
// Round survey vertices with short tangent arcs. Mesh, navigation, suspension
// and the collision envelope all reference this same centreline.
for(const [i,b] of mountainLine.entries()){
  const a=mountainLine[i-1],c=mountainLine[i+1];
  if(!a||!c){
    if(a){
      const p=points.at(-1),start=[p.x,p.z,p.h],n=Math.ceil(distance(start,b)/6);
      for(let j=1;j<n;j++)append(mix(start,b,j/n));
    }
    append(b);continue;
  }
  const cut=Math.min(14,.43*distance(a,b),.43*distance(c,b));
  const u=mix(b,a,cut/distance(a,b)),v=mix(b,c,cut/distance(c,b));
  const prev=points.at(-1),start=[prev.x,prev.z,prev.h];
  const steps=Math.ceil(distance(start,u)/6);
  for(let j=1;j<=steps;j++)append(mix(start,u,j/steps));
  const span=Math.max(3,Math.ceil(cut*.65));
  for(let j=1;j<=span;j++){
    const t=j/span;append(mix(mix(u,b,t),mix(b,v,t),t));
  }
}
export const mountainRoad={points,kind:"street",width:8.2,name:"팔공산로"};
export const mountainLength=points.at(-1).s;
for(const [i,a] of points.entries()){
  const b=points[i+1]??a,prev=points[i-1]??a;
  const angle=Math.atan2(b.x-prev.x,prev.z-b.z);
  a.dx=Math.sin(angle);a.dz=-Math.cos(angle);
  a.heading=(angle*180/Math.PI+360)%360;
  a.width=4.16+4.2*Math.max(0,Math.min(1,(52-Math.min(a.s,mountainLength-a.s))/23));
  if(a===b)break; // last point still needs its tangent
  const len=b.s-a.s;
  a.tx=(b.x-a.x)/len;a.tz=(b.z-a.z)/len;a.len=len;
  for(let x=Math.floor((Math.min(a.x,b.x)-17)/48);x<=Math.floor((Math.max(a.x,b.x)+17)/48);x++)
    for(let z=Math.floor((Math.min(a.z,b.z)-17)/48);z<=Math.floor((Math.max(a.z,b.z)+17)/48);z++){
      const k=x*1024+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a);
    }
}
export function mountainAt(x,z){
  const list=cells.get(key(x,z));
  if(!list)return null;
  let best=Infinity,p,along;
  for(const a of list){
    const u=x-a.x,v=z-a.z,t=Math.min(a.len,Math.max(0,u*a.tx+v*a.tz));
    const d=(u-t*a.tx)**2+(v-t*a.tz)**2;
    if(d<best){best=d;p=a;along=t;}
  }
  const b=points[p.index+1],t=along/p.len;
  return {p,d:Math.sqrt(best),s:p.s+along,h:p.h+(b.h-p.h)*t,width:p.width+(b.width-p.width)*t,
    side:Math.sign((z-p.z)*p.tx-(x-p.x)*p.tz)};
}
export function mountainFits(x,z,heading,w,d,hit){
  const t=heading*Math.PI/180,s=Math.sin(t),c=Math.cos(t);
  for(const sign of [-1,1]){
    const r=mountainAt(x+sign*s*d,z-sign*c*d);
    if(!r)return false;
    if(r.d+w>r.width||r.s<.3||r.s>mountainLength-.3){
      if(hit){
        const dir=r.s<.3?1:r.s>mountainLength-.3?-1:0;
        hit.nx=dir?dir*r.p.tx:r.side*r.p.tz;
        hit.nz=dir?dir*r.p.tz:-r.side*r.p.tx;
      }
      return false;
    }
  }
  return true;
}
export const mountainStops=[
  ["팔공산로 서쪽",points.find(p=>p.s>14)],["파계사 삼거리",points.reduce((a,b)=>Math.abs(a.x+7350)<Math.abs(b.x+7350)?a:b)],
  ["부인사 입구",points.reduce((a,b)=>Math.abs(a.x+4415)+Math.abs(a.z+3530)<Math.abs(b.x+4415)+Math.abs(b.z+3530)?a:b)],
  ["동화사 방면",points.find(p=>p.s>mountainLength-19)]
].map(([name,p],i)=>({...p,name,heading:(p.heading+(i===3?180:0))%360}));
export function mountainPath(a,b){
  const r=mountainAt(a.x,a.z),q=mountainAt(b.x,b.z);
  if(!r||!q)return [];
  const list=points.slice(Math.min(r.p.index,q.p.index),Math.max(r.p.index,q.p.index)+2);
  return (r.s<q.s?list:list.reverse()).map(daeguPoint);
}