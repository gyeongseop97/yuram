import assert from "node:assert/strict";
import {bankSide,bankRise,splitBank,stageStart,stageEnd,wallStart,wallEnd} from "../public/daegu-embankment.js";
import {musicLength,musicPoint} from "../public/daegu-music.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {grade,lowerGrade} from "../public/daegu-grade.js";
import {daeguWalkable,roads,buildings} from "../public/daegu-layout.js";
import {carFits} from "../public/daegu-car-motion.js";

assert.ok(musicLength>350&&musicLength<370);
const elevation=p=>surfaceAt(p.x,p.z);
const rise=p=>elevation(p)-lowerGrade(p.x,p.z);
let n=0,worst=0;
for(let t=0;t<musicLength;t+=.23){
  const p=musicPoint(t);
  assert.ok(daeguWalkable(p),"blocked music walk at "+t);
  assert.ok(Math.abs(rise(p))<.01);
  if(t>wallStart+.1&&t<wallEnd-.1&&(t<stageStart||t>stageEnd)){
    assert.ok(!daeguWalkable(musicPoint(t,4.24)),"unsealed wall at "+t);
  }
  if(t>55&&t<304){
    assert.ok(rise(musicPoint(t,5.6))>2.94,"missing upper bank at "+t);
    assert.ok(rise(musicPoint(t,3.51))<.01);
  }
  n++;
}
assert.equal(rise(musicPoint(311,8))<.01,true);
assert.ok(rise(musicPoint(311,13))>2.8);
for(const t of [stageStart,stageEnd]){
  for(let u=4.5;u<11.8;u+=.18)assert.ok(!daeguWalkable(musicPoint(t,u)));
}
for(const t of [0,musicLength])assert.ok(Math.abs(rise(musicPoint(t,6)))<.01);
assert.ok(buildings.some(b=>b.kind==="mural"&&b.panel===-1));

// Triangles from both sides of the cut must agree with the exact surface
// sampled by the player, trees, the chase camera and all four car wheels.
const checked=new Set();
for(let d=8;d<musicLength;d+=.51){
  const p=musicPoint(d,4.24);
  for(let offset=-1;offset<=1;offset++){
    const x=Math.floor(p.x)+offset,z=Math.floor(p.z);
    if(checked.has(x*2000+z))continue;
    checked.add(x*2000+z);
    const pos=new Float32Array([x,grade(x,z),z,x+1,grade(x+1,z),z,
      x,grade(x,z+1),z+1,x+1,grade(x+1,z+1),z+1]);
    const index=[0,2,3,0,3,1];
    const {pos:v}=splitBank(pos,new Float32Array(8),index,4);
    for(let i=0;i<index.length;i+=3){
      const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
      if(Math.abs((v[b]-v[a])*(v[c+2]-v[a+2])-(v[c]-v[a])*(v[b+2]-v[a+2]))<.0001)continue;
      const centre=k=>(v[a+k]+v[b+k]+v[c+k])/3;
      worst=Math.max(worst,Math.abs(surfaceAt(centre(0),centre(2))-centre(1)));
    }
  }
}
assert.ok(worst<.002,"mesh and movement disagree: "+worst);
let driven=0,peak=0;
for(const r of roads){
  if(!["street","alley"].includes(r.kind)||r.bridge)continue;
  for(let j=1;j<r.points.length;j++){
    const a=r.points[j-1],b=r.points[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(!d||Math.abs(a.x-1070)>150+d||Math.abs(a.z-946)>185+d)continue;
    const count=Math.ceil(d/.51),heading=Math.atan2(dx,-dz)*180/Math.PI;
    let prev=surfaceAt(a.x,a.z);
    for(let i=1;i<=count;i++){
      const x=a.x+dx*i/count,z=a.z+dz*i/count,h=surfaceAt(x,z);
      const slope=Math.abs(h-prev)*count/d;prev=h;
      if(bankSide(x,z)<0||bankRise(x,z)<=0)continue;
      assert.ok(carFits({x,z,heading}),"blocked lane at "+[x,z]);
      peak=Math.max(peak,slope);driven++;
    }
  }
}
assert.ok(driven>1500&&peak<.15);
console.log(n,"walk samples,",checked.size,"cut cells, max error",(worst*1000).toFixed(3),"mm,",driven,"car samples, peak grade",(peak*100).toFixed(2)+"%");
