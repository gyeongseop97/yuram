import * as T from "three";
import {westRoads} from "./daegu-west-geometry.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {daeguWalkable} from "./daegu-layout.js";

// OSM way 468951001 follows the southern boundary of Seongseo campus.
// Keep the roofs and walls on their actual building polygons. The gate
// and the theatre's portico are separate from the parcel mesh.
const stone=0xe4dfcd,cap=0xf8f3e4,shade=0xb6ae9d;
const strip=[[-10219,1783],[-10072,1802],[-10002,1806],[-9935,1805],[-9898,1808],[-9871,1814],[-9843,1820],[-9824,1825],[-9732,1850],[-9665,1859],[-9402,1893]];
const roadSegments=[];
for(const road of westRoads)for(let j=1;j<road.points.length;j++){
  const a=road.points[j-1],b=road.points[j];
  if(Math.min(a.x,b.x)>-9300||Math.max(a.x,b.x)<-10306||Math.min(a.z,b.z)>2040||Math.max(a.z,b.z)<1610)continue;
  const dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
  if(d2>0)roadSegments.push({a,b,dx,dz,d2,road});
}

export function academic(b){
  if(b.x<-10262||b.x>-9364||b.z<1360||b.z>1800)return false;
  return b.w>30&&b.h>=9&&Math.abs(b.x+9643)>1;
}

function column(k,f,u,v,h,r){
  const shaft=k.profile("kmu-shaft",()=>new T.CylinderGeometry(.43,.5,1,12));
  f.mass(u,.24,v,r*1.56,.76,r*1.56,shade);
  f.shape(shaft,u,(h+.18)*.5,v,r,h-.8,r,stone);
  for(const [y,d,c] of [[.67,1.31,cap],[.87,1.16,stone],[h-.42,1.07,cap],[h-.19,1.31,shade]]){
    f.mass(u,y,v,r*d,.21,r*d,c);
  }
  f.mass(u,h-.03,v,r*1.53,.19,r*1.53,cap);
}

// OSM node 4243705190. The two surveyed traffic lanes are centred
// at x=-9793.2 and -9780. Both go through the outer bays.
function gate(k){
  const f=k.frame(-9786.5,1805.89,-.005);
  for(const s of [-1,1]){
    for(const u of [1.55,3.25,10.24])for(const z of [-1.6,1.6])column(k,f,s*u,z,8.46,1.02);
    for(const u of [12.96,16.08,21.47])column(k,f,s*u,0,5.9,.76);
    for(const [y,w,d,h,c] of [[6.11,12,2.2,.56,stone],[6.5,12.32,2.54,.22,cap],[6.7,12.39,2.6,.15,shade]]){
      f.mass(s*16.22,y,0,w,h,d,c);
    }
    f.mass(22.32*s,1.14,0,1.59,2.43,2.05,stone);
    f.mass(22.32*s,2.36,0,1.76,.2,2.2,cap);
    for(const z of [-2.62,2.62]){
      f.beam([s*11.97,10.41,z],[0,13.31,z],.18,cap);
    }
  }
  for(const [y,w,d,h,c] of [[8.63,22.6,4.91,.36,shade],[9.24,22.98,5.04,1.04,stone],
    [9.9,23.59,5.34,.26,cap],[10.18,24.04,5.53,.32,shade]]){
    f.mass(0,y,0,w,h,d,c);
  }
  for(const s of [-1,1]){
    const tri=[[-11.96,10.3],[11.96,10.3],[0,13.24]].map(([u,y])=>{
      const p=f.point(u,y,s*2.57);return [p.x,p.y,p.z];
    });
    k.far.face(tri,s>0?[0,1,2]:[0,2,1],stone);
    f.sign(0,9.25,s*2.54,7.96,.93,"계명대학교","",12,s===1?0:Math.PI);
  }
  f.mass(0,11.36,0,1.27,1.27,5.24,0x33567a);
  f.box(0,11.36,2.64,.08,.89,.07,cap);
  f.box(0,11.56,2.64,.57,.08,.07,cap);
}

// Art Centre (472483539), south elevation on the forecourt separating
// the theatre and the Music and Performing Arts college.
function theatre(k){
  const f=k.frame(-9455.3,1726.82,-.016);
  for(let j=0;j<=10;j++){
    const a=(j-5)*.19,u=14.6*Math.sin(a),v=13.6*Math.cos(a)-6;
    if(j%2===0)column(k,f,u,v,8.58,1.02);
    f.mass(u,8.97,v,3.09,.89,2.33,stone,a);
    f.mass(u,9.54,v,3.23,.24,2.53,cap,a);
    f.mass(u,9.77,v,3.28,.21,2.72,shade,a);
  }
  f.sign(0,8.98,8.86,7.82,.89,"계명아트센터","",12);
  for(let i=-2;i<=2;i++){
    f.mass(i*2.69,1.83,.24,2.54,3.62,.28,0x37414c);
    f.panel(i*2.69,1.78,.4,2.29,3.31,0xb7c3b8,2,1);
  }
}

// A continuous canopy along both sidewalks. Exclude the gate, driveways,
// service roads, designated parking, paths, buildings and intersections.
function anchors(){
  const planted=[];
  function plant(x,z,seed,back=false){
    if(Math.abs(x+9786)<42||!daeguWalkable({x,z}))return;
    if(planted.some(p=>(p.x-x)**2+(p.z-z)**2<6.3**2))return;
    for(const {a,b,dx,dz,d2,road} of roadSegments){
      const r=road.width*.5+.91;
      if(x<Math.min(a.x,b.x)-r||x>Math.max(a.x,b.x)+r||z<Math.min(a.z,b.z)-r||z>Math.max(a.z,b.z)+r)continue;
      const u=x-a.x,v=z-a.z,t=Math.min(1,Math.max(0,(u*dx+v*dz)/d2));
      if((u-t*dx)**2+(v-t*dz)**2<r*r)return;
    }
    const h=7.66+1.25*Math.sin(seed*14.96)+(back?1.53:0);
    const palette=["fresh","deep","olive","fresh","pine","deep","ginkgo"][seed%7];
    planted.push({x,z,h,palette,seed,back});
  }
  for(const {road,a,dx,dz,d2} of roadSegments){
    if(road.name!=="달구벌대로"||Math.abs(dx)<.5)continue;
    for(let x=Math.ceil(Math.min(a.x,a.x+dx)/9)*9;x<Math.max(a.x,a.x+dx);x+=9){
      if(x<-10215||x>-9380)continue;
      const z=a.z+dz*(x-a.x)/dx+Math.sign(dx)*(road.width/2+2.29);
      plant(x,z,Math.abs(x/9));
    }
  }
  for(let i=1;i<strip.length;i++){
    const [x0,z0]=strip[i-1],[x1,z1]=strip[i];
    for(let x=x0;x<x1;x+=11.8){
      if(x>-9534&&x<-9386&&z1<1850)continue;
      const z=z0+(z1-z0)*(x-x0)/(x1-x0);
      const seed=Math.floor(-x);
      plant(x,z-3.7-1.8*Math.sin(seed),seed,true);
      if(x<-9810&&x>-9965)plant(x-5,z-14+Math.cos(seed)*3,seed+2,true);
    }
  }
  return planted;
}
let trees;
export function campus(k,section){
  if(section==null||section===1)gate(k);
  if(section==null||section===2)theatre(k);
  trees??=anchors();
  for(const {x,z,h,palette,seed,back} of trees){
    const part=x<-9937?0:x<-9659?1:2;
    if(section!=null&&part!==section)continue;
    k.tree(x,z,h,back&&seed%3===1?"cone":"cloud",palette,h*.79);
    if(seed%2===0)k.shrub(x,surfaceAt(x,z),z,1.36,palette);
  }
}
