import {roadLines} from "./daegu-geography.js";

// The pedestrian route continues across street-name changes. Join the four
// surveyed ways in order, retaining their original intersections for routing.
export const musicPath=[];
for(const [x,z] of [[1112,784],[1038.3,936.3],[1003,1002.3],[968.6,1077.8]]){
  const way=roadLines.find(r=>r.kind==="walk"&&r.points[0].x===x&&r.points[0].z===z);
  if(way)musicPath.push(...way.points.slice(musicPath.length?1:0));
}
export const musicSegments=[];
let length=0;
for(let i=1;i<musicPath.length;i++){
  const a=musicPath[i-1],b=musicPath[i],dx=b.x-a.x,dz=b.z-a.z;
  const len=Math.hypot(dx,dz);
  musicSegments.push({a,b,start:length,len,ux:dx/len,uz:dz/len,yaw:Math.atan2(-dz,dx)});
  length+=len;
}
export const musicLength=length;
export function musicPoint(d,side=0){
  const {a,start,len,ux,uz,yaw}=musicSegments.find(s=>s.start+s.len>=d)??musicSegments.at(-1);
  const t=Math.min(len,Math.max(0,d-start));
  return {x:a.x+t*ux+side*uz,z:a.z+t*uz-side*ux,yaw};
}
