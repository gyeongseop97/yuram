import {musicPoint,musicSegments} from "./daegu-music.js";

// Four consecutive OSM ways provide the measured bends, in projected metres.
// https://download.geofabrik.de/asia/south-korea.html
// The 350 m mural is on the west of the Sincheon embankment.
// https://tour.daegu.go.kr/file/7999575debef43ea8705141c1a7f7154.pdf#page=109
// https://ncms.nculture.org/market/story/7476
// The DEM cannot resolve a retaining wall. Fit the rise to the existing
// 3 m mural, below the coping. The shoulder and end blends are estimates.
export const wallStart=12,wallEnd=354,wallOffset=4.24;
export const stageStart=305,stageEnd=318,stageBack=11.87;
const stage=musicPoint((stageStart+stageEnd)/2),c=Math.cos(stage.yaw),s=Math.sin(stage.yaw);
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const rim=[];
for(let i=1;i<musicSegments.length;i++){
  const p=musicSegments[i-1],q=musicSegments[i];
  const k=wallOffset/(1+p.ux*q.ux+p.uz*q.uz);
  rim.push({x:q.a.x+k*(p.uz+q.uz),z:q.a.z-k*(p.ux+q.ux)});
}
rim.push(musicPoint(363,wallOffset));
const first=musicPoint(wallStart,wallOffset),last=musicPoint(wallEnd,wallOffset);
// The survey is monotone southward. Preindex by metre; the small bends and
// the concert recess should not affect the outer highway's longitudinal grade.
function wallX(z){
  let i=1;while(i<rim.length-1&&rim[i].z<z)i++;
  const a=rim[i-1],b=rim[i];
  return a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z);
}
const start=770,count=362,section=new Float64Array(count),shoulder=new Float64Array(count);
for(let i=0;i<count;i++){
  const z=start+i;
  section[i]=wallX(z);
  shoulder[i]=(wallX(z-36)+2*wallX(z-18)+3*wallX(z)+2*wallX(z+18)+wallX(z+36))/9;
}
const at=(table,z)=>{
  const j=Math.max(0,Math.min(z-start,count-1)),i=Math.min(count-2,Math.floor(j));
  return table[i]+(table[i+1]-table[i])*(j-i);
};
export const bankArea=(x,z)=>x>=958&&x<=1198&&z>=777&&z<=1116;
export const bankTile=(x,z)=>x>=864&&x<1296&&z>=720&&z<1152&&
  x+144>=wallX(z+144)-8&&x<=wallX(z)+10;

// Signed distance, positive on the upper bank. The concert stage is a
// recess in the slope with short perpendicular returns on both sides.
export function bankSide(x,z){
  const u=x-stage.x,v=z-stage.z,side=x-at(section,z);
  if(z<stage.z-16||z>stage.z+20)return side;
  return Math.min(side,Math.max(Math.abs(u*c-v*s)-(stageEnd-stageStart)/2,-u*s-v*c-stageBack));
}
export function bankRise(x,z){
  if(!bankArea(x,z))return 0;
  const east=x-at(shoulder,z);
  if(east>72||east< -15)return 0;
  // Keep both ends walkable and merge back into the natural approach
  // before Suseong Bridge and the southern cross-street. The river bed
  // and the west-bank cycleway keep their original surveyed heights.
  const ends=smooth((z-first.z)/35)*smooth((last.z-z)/40);
  return ends*3.06*smooth((70-east)/53);
}

export function bankBarrier(x,z){
  if(!bankArea(x,z)||z<first.z||z>last.z)return false;
  return Math.abs(bankSide(x,z))<.535;
}

// Split only triangles crossed by the retaining wall. Duplicate the two
// cut edges, with the lower and upper interpolated heights, and join them
// with a vertical face. Identical barycentric weights are used in surfaceAt.
export function splitBank(pos,uv,index,count){
  const extra=[],tex=[],sign=new Float32Array(count);
  for(let i=0;i<count;i++)sign[i]=bankSide(pos[i*3],pos[i*3+2]);
  function cut(a,b,high){
    const t=sign[a]/(sign[a]-sign[b]),u=1-t;
    const start=pos.length/3+extra.length/3;
    const y=i=>pos[i*3+1]+(Number(high)-Number(sign[i]>0))*bankRise(pos[i*3],pos[i*3+2]);
    extra.push(pos[a*3]*u+pos[b*3]*t,y(a)*u+y(b)*t,pos[a*3+2]*u+pos[b*3+2]*t);
    tex.push(uv[a*2]*u+uv[b*2]*t,uv[a*2+1]*u+uv[b*2+1]*t);
    return start;
  }
  const length=index.length;
  for(let j=0;j<length;j+=3){
    let a=index[j],b=index[j+1],c=index[j+2];
    if(a>=count||b>=count||c>=count)continue;
    const sa=sign[a]>0,sb=sign[b]>0,sc=sign[c]>0;
    if(sa===sb&&sa===sc)continue;
    if(!bankRise(pos[a*3],pos[a*3+2])&&!bankRise(pos[b*3],pos[b*3+2])&&!bankRise(pos[c*3],pos[c*3+2]))continue;
    if(sa===sb)[a,b,c]=[c,a,b];else if(sa===sc)[a,b,c]=[b,c,a];
    const upper=sign[a]>0;
    const p=cut(a,b,upper),q=cut(a,c,upper),r=cut(a,b,!upper),s=cut(a,c,!upper);
    index[j]=a;index[j+1]=p;index[j+2]=q;
    index.push(r,b,c,r,c,s);
    const l=cut(a,b,upper),m=cut(a,c,upper),n=cut(a,b,!upper),o=cut(a,c,!upper);
    index.push(l,n,m,n,o,m);
  }
  if(!extra.length)return {pos,uv};
  function join(a,b){
    const out=new Float32Array(a.length+b.length);
    out.set(a);out.set(b,a.length);return out;
  }
  return {pos:join(pos,extra),uv:join(uv,tex)};
}
