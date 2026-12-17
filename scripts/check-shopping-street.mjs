import assert from "node:assert/strict";
import {shops} from "../public/shopping-street.js";
import {walkable,planWalk,spawn} from "../public/layout.js";
import "../public/sejong-corridor-layout.js";
import {coastWalkable as seaside,coastWalkingRoute,destinations} from "../public/coast-region.js";
import {coastWalkable as historic,spaceWalkRoute,travelStops} from "../public/gyeongju-region.js";
import {gyeongjuPoint,coastPoint} from "../public/region-coordinates.js";
import {buildings} from "../public/gyeongju-layout.js";
import coast from "../public/pohang-geography.js";

const maps={
  seoul:[walkable,planWalk,spawn],
  pohang:[seaside,coastWalkingRoute,destinations[2]],
  gyeongju:[historic,spaceWalkRoute,travelStops.townBus]
};
function checkWall(shop,ring){
  const {wall,yaw}=shop,nx=Math.sin(yaw),ny=Math.cos(yaw);
  const local=ring.map(p=>({u:(p.x-wall.x)*ny-(p.y-wall.y)*nx,v:(p.x-wall.x)*nx+(p.y-wall.y)*ny}));
  assert(local.some((a,i)=>{
    const b=local[(i+1)%local.length];
    return Math.abs(a.v)<1e-6&&Math.abs(b.v)<1e-6&&Math.min(a.u,b.u)<-3.31&&Math.max(a.u,b.u)>3.31;
  }),shop.name+" must fit on its surveyed wall");
}
for(const [city,[canStand,route,from]] of Object.entries(maps)){
  const sites=shops[city];
  assert.deepEqual(sites.map(s=>s.kind).sort(),["fashion","furniture","hair"]);
  for(const [i,shop] of sites.entries()){
    const {name,x,y,wall,yaw,heading}=shop;
    if(city==="pohang")checkWall(shop,coast.blocks[[254,257,255][i]][1].map(([x,z])=>coastPoint({x,z})));
    if(city==="gyeongju")checkWall(shop,buildings[[50,60,78][i]].points.map(gyeongjuPoint));
    assert(sites.every(site=>site===shop||Math.hypot(site.x-x,site.y-y)>5),name+" has a unique interaction zone");
    const d=Math.hypot(wall.x-x,wall.y-y);
    assert(Math.hypot(x+d*Math.sin(heading*Math.PI/180)-wall.x,y-d*Math.cos(heading*Math.PI/180)-wall.y)<1e-6);
    const nx=Math.sin(yaw),ny=Math.cos(yaw);
    for(const u of [-2,0,2]){
      assert(!canStand(wall.x+ny*u-nx*.35,wall.y-nx*u-ny*.35),name+" has a backing building");
      for(const v of [d,d+1,d+2])assert(canStand(wall.x+ny*u+nx*v,wall.y-nx*u+ny*v),name+" has a clear approach");
    }
    const end=route(from,shop)?.at(-1);
    assert(end&&Math.hypot(end.x-x,end.y-y)<.5,name+" can be reached on foot");
  }
}
console.log("Nine shopfronts passed. Verified wall fit, entrance direction, walkable aprons and walking routes.");
