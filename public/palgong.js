import {gatLine,parkingIndex,templeIndex} from "./gatbawi-line.js";
import {mountainLine} from "./palgong-line.js";
import {daeguPoint} from "./region-coordinates.js";
// Continue the clipped airport arterial without changing frames at the city edge.
export const mountainZone=(x,z)=>z>=-15200&&x>=-500&&x<13100&&(z< -7500||x>3000)&&(z< -3100||z<=-2980&&x>3930&&x<4099&&(x-4083.76)*.51+(z+2990)*.86<=.01);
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
  const span=Math.max(1,Math.ceil(cut*(Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>2?.62:.22)));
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
  const ramp=(centre,r)=>Math.max(0,Math.min(1,(a.s-centre+r)/(2*r)));
  const d=mountainLength-a.s;
  a.width=4.16+4.2*(1-ramp(40,12))+3.42*ramp(13400,80)+3.12*ramp(21850,52)-1.85*ramp(mountainLength-235,60);
  a.street=d<691?"공항로":a.s<16910?"팔공산로":"팔공로";
  if(a===b)break; // last point still needs its tangent
  const len=b.s-a.s;
  a.tx=(b.x-a.x)/len;a.tz=(b.z-a.z)/len;a.len=len;
  for(let x=Math.floor((Math.min(a.x,b.x)-17)/48);x<=Math.floor((Math.max(a.x,b.x)+17)/48);x++)
    for(let z=Math.floor((Math.min(a.z,b.z)-17)/48);z<=Math.floor((Math.max(a.z,b.z)+17)/48);z++){
      const k=x*1024+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a);
    }
}
// The spur shares the exact junction vertex, spatial index and survey datum
// with the drive across the mountain. Distance on the spur starts at zero.
const spur=gatLine.map(([x,z,h],index)=>({x,z,h,index,spur:true}));
const lot=spur[parkingIndex],temple=spur[templeIndex],peak=spur.at(-1);
for(const [i,p] of spur.entries()){
  const a=spur[i-1]??p,b=spur[i+1]??p;
  p.s=i?a.s+a.len:0;
  p.len=Math.hypot(b.x-p.x,b.z-p.z);
  p.tx=(b.x-p.x)/(p.len||1);p.tz=(b.z-p.z)/(p.len||1);
  p.heading=(Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI+360)%360;
  p.dx=Math.sin(p.heading*Math.PI/180);p.dz=-Math.cos(p.heading*Math.PI/180);
  p.walkOnly=i>parkingIndex;
  p.street=i<=parkingIndex?(p.s<1910?"팔공로":"갓바위로"):i<=templeIndex?"관암사 숲길":"관봉 돌계단";
  if(b===p)continue;
  for(let x=Math.floor((Math.min(p.x,b.x)-21)/48);x<=Math.floor((Math.max(p.x,b.x)+21)/48);x++)
    for(let z=Math.floor((Math.min(p.z,b.z)-21)/48);z<=Math.floor((Math.max(p.z,b.z)+21)/48);z++){
      const k=x*1024+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);
    }
}
for(const p of spur){
  const walk=p.index>parkingIndex;
  p.width=walk?(p.index>templeIndex?1.7:2.42):p.s<1900?6.65:4.03;
  if(Math.abs(p.s-lot.s)<17)p.width=4;
}
export const gatRoad={kind:"street",width:8.1,name:"갓바위로",points:spur.slice(0,parkingIndex+1)};
export const gatTrail={kind:"path",width:3.4,name:"관봉 등산로",points:spur.slice(parkingIndex)};
export const gatbawi={spur,lot,temple,peak,join:points.reduce((a,b)=>Math.hypot(a.x-spur[0].x,a.z-spur[0].z)<Math.hypot(b.x-spur[0].x,b.z-spur[0].z)?a:b)};
export function inParking(x,z,pad=0){
  return Math.abs(x-lot.x)<11-pad&&Math.abs(z-lot.z)<14-pad;
}
export function atop(x,z){return x>=peak.x-4.8&&x<=peak.x+6.5&&Math.abs(z-peak.z)<5.2;}
export function mountainAt(x,z){
  const list=cells.get(key(x,z));
  if(!list)return null;
  let best=Infinity,p,along;
  for(const a of list){
    const u=x-a.x,v=z-a.z,t=Math.min(a.len,Math.max(0,u*a.tx+v*a.tz));
    const d=(u-t*a.tx)**2+(v-t*a.tz)**2;
    if(d<best){best=d;p=a;along=t;}
  }
  const b=(p.spur?spur:points)[p.index+1],t=along/p.len;
  return {p,d:Math.sqrt(best),s:p.s+along,h:p.spur&&inParking(x,z)?lot.h:p.spur&&atop(x,z)?peak.h:p.h+(b.h-p.h)*t,width:p.width+(b.width-p.width)*t,
    side:Math.sign((z-p.z)*p.tx-(x-p.x)*p.tz)};
}
export const passMedian=s=>s>17140&&s<19690||s>20435&&s<23040;
export const passTunnel=s=>s>19776&&s<20282;
export function mountainFits(x,z,heading,w,d,hit){
  const t=heading*Math.PI/180,s=Math.sin(t),c=Math.cos(t);
  for(const sign of [-1,1]){
    const r=mountainAt(x+sign*s*d,z-sign*c*d);
    if(!r)return false;
    if(r.p.spur){
      if(inParking(x+sign*s*d,z-sign*c*d,w))continue;
      if(r.s>lot.s||r.d+w>r.width+.82){
        if(hit){hit.nx=r.s>lot.s?r.p.tx:-r.side*r.p.tz;hit.nz=r.s>lot.s?r.p.tz:r.side*r.p.tx;}
        return false;
      }
      continue;
    }
    const centre=passMedian(r.p.s)?.47:passTunnel(r.p.s)?.268:0;
    const inner=centre>0&&r.d<w+centre;
    const rail=r.side===1&&r.width<4.2&&Math.sin(r.p.s*.015)>.02;
    const edge=passTunnel(r.p.s)?r.width:rail?4.54:r.width+1.86;
    if(inner||r.d+w>edge||r.s<.3||r.s>mountainLength-.3&&z< -3005){
      if(hit){
        const dir=r.s<.3?1:r.s>mountainLength-.3?-1:0;
        const normal=inner?-r.side:r.side;
        hit.nx=dir?dir*r.p.tx:normal*r.p.tz;
        hit.nz=dir?dir*r.p.tz:-normal*r.p.tx;
      }
      return false;
    }
  }
  return true;
}
export const closestPass=(x,z)=>points.reduce((a,b)=>(a.x-x)**2+(a.z-z)**2<(b.x-x)**2+(b.z-z)**2?a:b);
export const mountainStops=[
  ["팔공산로 서쪽",points.find(p=>p.s>14)],["파계사 삼거리",closestPass(3750,-13426)],
  ["부인사 입구",closestPass(6694,-13122)],["동화사 방면",closestPass(9221,-13307)],
  ["백안삼거리",closestPass(8578,-9435)],["공산터널",closestPass(5863,-9870)],
  ["파군재삼거리",closestPass(4188,-7020)],["불로삼거리",closestPass(3570,-3440)]
].map(([name,p],i)=>({...p,name,heading:(p.heading+(i>=3?180:0))%360}));
export const gatStops=[
  {...lot,name:"갓바위 주차장",heading:spur[parkingIndex-1].heading},
  {...temple,name:"관암사",heading:65},
  {...peak,name:"갓바위 · 관봉",heading:270}
];
export function passRoute(a,b,cityRoute,driving=false){
  const north=mountainZone(a.x,a.z),south=mountainZone(b.x,b.z);
  if(north&&south)return mountainPath(a,b,driving);
  const join=points.at(-1),mid=daeguPoint({x:4096.6,z:-2969.4});
  const street=north?cityRoute(mid,daeguPoint(b)):cityRoute(daeguPoint(a),mid);
  const pass=north?mountainPath(a,join,driving):mountainPath(join,b,driving);
  if(!street.length||!pass.length)return [];
  return north?[...pass,...street]:[...street,...pass];
}
export function mountainPath(a,b,driving=false){
  const r=mountainAt(a.x,a.z),q=mountainAt(b.x,b.z);
  if(!r||!q)return [];
  if(r.p.spur||q.p.spur){
    const index=v=>Math.min(driving?parkingIndex:spur.length-1,v.p.index+(v.s-v.p.s>v.p.len*.5?1:0));
    const i=r.p.spur?index(r):0,j=q.p.spur?index(q):0;
    const path=spur.slice(Math.min(i,j),Math.max(i,j)+1);
    if(i>j)path.reverse();
    const local=path.map(daeguPoint);
    if(r.p.spur&&q.p.spur)return local;
    const join=gatbawi.join;
    return r.p.spur?[...local,...mountainPath(join,b,driving)]:[...mountainPath(a,join,driving),...local];
  }
  const list=points.slice(Math.min(r.p.index,q.p.index),Math.max(r.p.index,q.p.index)+2);
  const sign=r.s<q.s?1:-1;
  if(sign<0)list.reverse();
  if(!driving)return list.map(daeguPoint);
  return list.map(p=>{
    // Keep directions on the correct side of the median and tunnel wall.
    const offset=sign*1.95*Math.min(1,Math.max(0,(p.s-17060)/50),Math.max(0,(23120-p.s)/50));
    return daeguPoint({x:p.x-offset*p.dz,z:p.z+offset*p.dx});
  });
}