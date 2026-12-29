import {mountainAt,mountainZone} from "./palgong.js";
import {stagePillars} from "./daegu-sites.js";
import {bridgeLevel} from "./daegu-west-bridges.js";
import {grade,lowerGrade} from "./daegu-grade.js";
import {bankSide,bankRise,bankTile,bankArea} from "./daegu-embankment.js";
import {kiosks} from "./daegu-art-kiosks.js";
import {insideParcel} from "./daegu-parcels.js";

// A multiple of every terrain resolution, so neighboring tiles always share
// the same sampling locations, including west/south of the map origin.
export const SIZE=144;
const id=(u,v)=>u*4096+v;
const bin=x=>Math.floor(x/SIZE);
export const inRange=(tile,x,z)=>Math.max(0,Math.abs(tile.x-x)-SIZE/2)**2+Math.max(0,Math.abs(tile.z-z)-SIZE/2)**2;

// Exactly the same triangle split used by the near terrain. No difference
// between standing on a street, standing on a hillside, or dismounting.
export function surfaceAt(x,z,hintY){
  if(mountainZone(x,z))return mountainAt(x,z)?.h??0;
  if(x<-11000){
    const h=bridgeLevel(x,z);
    if(h!==undefined){
      if(Number.isFinite(hintY)&&hintY<h-2&&z<1770){
        const below=groundAt(x,z);
        if(Math.abs(hintY-below)<Math.abs(hintY-h))return below;
      }
      return h;
    }
  }
  return groundAt(x,z);
}
// Excludes the bridge deck. A vehicle following either riverside road
// must stay on the same triangles as the painted terrain under the span.
export function groundAt(x,z){
  if(bankArea(x,z)&&bankTile(Math.floor(x/SIZE)*SIZE,Math.floor(z/SIZE)*SIZE)){
    const u=Math.floor(x),v=Math.floor(z),s=x-u,t=z-v;
    const sample=fn=>s>t?fn(u,v)*(1-s)+fn(u+1,v)*(s-t)+fn(u+1,v+1)*t:
      fn(u,v)*(1-t)+fn(u,v+1)*(t-s)+fn(u+1,v+1)*s;
    return sample(lowerGrade)+(sample(bankSide)>0?sample(bankRise):0);
  }
  const u=Math.floor(x/3)*3,v=Math.floor(z/3)*3;
  const s=(x-u)/3,t=(z-v)/3,h=grade(u,v),top=grade(u+3,v+3);
  return s>t?h*(1-s)+grade(u+3,v)*(s-t)+top*t:h*(1-t)+grade(u,v+3)*(t-s)+top*s;
}
export function contains(p,x,z){
  if(p.points?.length&&!p.has)return insideParcel(x,z,p);
  if(Math.abs(x-p.x)>p.w*.5||Math.abs(z-p.z)>p.d*.5)return false;
  return p.has?p.has(x,z):true;
}

export function cityGrid({buildings,roads,parks,benches,places,bounds}){
  const cells=new Map();
  function get(u,v){
    const key=id(u,v);
    if(!cells.has(key))cells.set(key,{key,u,v,x:(u+.5)*SIZE,z:(v+.5)*SIZE,
      roads:[],lots:[],walls:[],parks:[],seats:[],clear:[],bridges:[]});
    return cells.get(key);
  }
  const at=(x,z)=>get(bin(x),bin(z));
  function cover(x,z,w,d,field,data){
    for(let u=bin(x-w);u<=bin(x+w);u++)for(let v=bin(z-d);v<=bin(z+d);v++){
      get(u,v)[field].push(data);
    }
  }
  for(const b of [...buildings,...kiosks]){
    if(b.kind!=="venue"&&b.kind!=="tower")at(b.x,b.z).lots.push(b);
    const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
    const w=Math.abs(c*b.w)+Math.abs(s*b.d),d=Math.abs(s*b.w)+Math.abs(c*b.d);
    if(b.kind==="stage"){
      for(const p of stagePillars)cover(p.x,p.z,4,4,"walls",{b:{...p,w:1.04,d:1.04,h:b.h},c,s});
    }else cover(b.x,b.z,w*.5+3,d*.5+3,"walls",{b,c,s});
  }
  const rivers=parks.filter(p=>p.kind==="river"&&p.has);
  for(const p of parks){
    if(!p.has||!p.points?.length){cover(p.x,p.z,p.w*.5+4,p.d*.5+4,"parks",p);continue;}
    // An entire river's bounding box may contain most of the city. Only index
    // its shoreline tiles and those actually covered by interior water.
    const edges=new Set(),pts=p.points;
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length];
      const x0=bin(Math.min(a.x,b.x)-4),x1=bin(Math.max(a.x,b.x)+4);
      const z0=bin(Math.min(a.z,b.z)-4),z1=bin(Math.max(a.z,b.z)+4);
      for(let u=x0;u<=x1;u++)for(let v=z0;v<=z1;v++)edges.add(id(u,v));
    }
    for(let u=bin(p.x-p.w/2-4);u<=bin(p.x+p.w/2+4);u++){
      for(let v=bin(p.z-p.d/2-4);v<=bin(p.z+p.d/2+4);v++){
        if(edges.has(id(u,v))||p.has((u+.5)*SIZE,(v+.5)*SIZE))get(u,v).parks.push(p);
      }
    }
  }
  for(const p of [...Object.values(places),...benches])cover(p.x,p.z,7,7,"clear",p);
  for(const b of benches)at(b.x,b.z).seats.push(b);
  for(const road of roads){
    let start=0;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(len<.03)continue;
      // Long, diagonal links only index the tiles actually near their line.
      const count=Math.ceil(len/SIZE);
      for(let j=0;j<count;j++){
        const x=a.x+dx*j/count,z=a.z+dz*j/count;
        const x2=a.x+dx*(j+1)/count,z2=a.z+dz*(j+1)/count;
        const width=road.width,pad=width*.5+(road.name==="달구벌대로"?6:5);
        const segment={a:{x,z},b:{x:x2,z:z2},dx:x2-x,dz:z2-z,len:len/count,width,road,
          start:start+j*len/count,first:i===1&&!j,last:i===road.points.length-1&&j===count-1};
        cover((x+x2)/2,(z+z2)/2,Math.abs(x2-x)/2+pad,Math.abs(z2-z)/2+pad,"roads",segment);
        if(road.bridge&&!road.deck){
          const mx=(x+x2)/2,mz=(z+z2)/2;
          if(rivers.some(p=>p.has(mx,mz)||p.has(x,z)||p.has(x2,z2)))at(mx,mz).bridges.push(segment);
        }
      }
      start+=len;
    }
  }
  function around(p,radius){
    const arr=[];
    const x0=Math.max(bin(bounds.minX)-1,bin(p.x-radius)),x1=Math.min(bin(bounds.maxX)+1,bin(p.x+radius));
    const z0=Math.max(bin(bounds.minZ)-1,bin(p.z-radius)),z1=Math.min(bin(bounds.maxZ)+1,bin(p.z+radius));
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const t=get(i,j);
      t.distance=inRange(t,p.x,p.z);
      if(t.distance<radius*radius)arr.push(t);
    }
    return arr.sort((a,b)=>a.distance-b.distance);
  }
  return {at,around};
}
