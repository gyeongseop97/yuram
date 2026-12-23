import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {carFits,driveCar,carExit} from "../public/daegu-car-motion.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {deckSections,overhead,roadHeight} from "../public/daegu-overpass.js";
import {supportSites} from "../public/daegu-overpass-scene.js";
import {createDaeguRoadClearance} from "../public/daegu-road-clearance.js";

const sections=deckSections(),model="sedan";
let y=0,checks=0,metres=0;
for(const {a,b,road,id,len,ux,uz,first} of sections){
  assert(road===roads[id]);
  assert(Math.abs(a.y-b.y)<.14*len,"abrupt grade "+id);
  const heading=Math.atan2(ux,-uz)*180/Math.PI;
  if(first)y=a.y;
  metres+=len;
  for(let d=0;d<len;d+=.65){
    const x=a.x+ux*d,z=a.z+uz*d,expected=a.y+(b.y-a.y)*d/len;
    y=roadHeight(x,z,y);
    assert(Math.abs(y-expected)<.015,"lost road "+id);
    assert(Math.abs(roadHeight(x,z,null,road)-expected)<.015,"traffic height "+id);
    assert(carFits({x,z,h:y+.008,heading,model}),"blocked centreline "+id);
    checks++;
  }
}
for(const id of [13598,13596,13652,13653,13659,13658,13660,14557,14559,14563,14562,14446]){
  const span=sections.filter(s=>s.id===id);
  const {a,ux,uz,road}=span[Math.floor(span.length/2)];
  const {x,z}=a,g=surfaceAt(x,z);
  assert(overhead(road)&&a.y-g>5.5,"headroom "+id);
  assert.equal(roadHeight(x,z,g),g);
  assert.equal(roadHeight(x,z,null,roads[13600]),g);
  const car={x,z,h:a.y+.008,speed:12,heading:Math.atan2(ux,-uz)*180/Math.PI,model,steer:0};
  assert.equal(carExit(car),null);
  driveCar(car,.15,.6,0,false);
  assert(car.h>g+5&&Math.hypot(car.x-x,car.z-z)>1.6,"drive "+id);
}
// Drive straight under the motorway. A nearby deck must not pull a car
// off Dalgu-beol-daero, even if the front wheels pass its centreline.
for(const id of [13600,14144]){
  const road=roads[id];
  let below=0;
  for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z;
    if(Math.min(a.x,b.x)>-6580||Math.max(a.x,b.x)<-6695)continue;
    const n=Math.ceil(Math.hypot(dx,dz)/.5);
    let h=surfaceAt(a.x,a.z);
    for(let j=1;j<=n;j++){
      const x=a.x+dx*j/n,z=a.z+dz*j/n;
      if(x< -6695||x> -6580){h=surfaceAt(x,z);continue;}
      h=roadHeight(x,z,h);
      assert.equal(h,surfaceAt(x,z));
      assert(carFits({x,z,heading:Math.atan2(dx,-dz)*180/Math.PI,h,model}));
      below++;
    }
  }
  assert(below>100,"missing road below Seongseo IC");
}
const clear=createDaeguRoadClearance(roads);
const supports=supportSites(sections,clear);
assert(supports.length>100);
for(const {s,r} of supports){
  const {x,z}=s.a;
  assert(clear.isClear(x,z,Math.hypot(r,r),{accept:()=>true,ignore:q=>q===s.road}));
}
// The anchor of a branching slip road is the same asphalt as the
// through lane, including the motorway merges above the riverbank.
for(const [id,main,k] of [[13645,13650,0],[13663,13656,-1],[14652,14556,0],
  [14653,14561,-1],[14565,14543,0],[14564,14445,-1],[3515,3514,-1],[3519,3516,0]]){
  const {x,z}=roads[id].points.at(k);
  assert(Math.abs(roadHeight(x,z,null,roads[id])-roadHeight(x,z,null,roads[main]))<.05,"step at "+id);
}
console.log("Daegu decks",Math.round(metres),"m,",checks,"clearance samples,",supports.length,"supports");
