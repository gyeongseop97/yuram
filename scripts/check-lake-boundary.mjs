import assert from "node:assert/strict";
import {Mesh,Raycaster,Vector3} from "three";
import {lakeGeometry} from "../public/daegu-art-terrain.js";
import {seongdang} from "../public/daegu-duryu.js";
import {lake} from "../public/daegu-water.js";
import {roads} from "../public/daegu-layout.js";

// Probe the water alone. Missing ground and shoulder textures should never
// expose a lake under Seongdang-ro, even across a streaming tile boundary.
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
for(const pool of [seongdang,lake]){
  const mesh=new Mesh(lakeGeometry(pool));
  function wet(x,z){
    ray.ray.origin.set(x,10,z);
    return ray.intersectObject(mesh,false).length!==0;
  }
  assert(wet(pool.x,pool.z));
  if(pool===seongdang){
    let probes=0;
    for(const r of roads.filter(r=>r.name==="성당로")){
      for(const [i,p] of r.points.entries()){
        if(!i||Math.abs(p.z-pool.z)>200)continue;
        const a=r.points[i-1],dx=p.x-a.x,dz=p.z-a.z,len=Math.hypot(dx,dz);
        for(let t=0;t<len;t+=1)for(const offset of [-.5,0,.5]){
          const x=a.x+(dx*t+dz*offset*r.width)/len,z=a.z+(dz*t-dx*offset*r.width)/len;
          assert(!wet(x,z),"water under roadway "+[x,z]);probes++;
        }
      }
    }
    assert(probes>750);
  }
  mesh.geometry.dispose();mesh.material.dispose();
}
console.log("Seongdang-ro dry without ground cover, both lake surfaces intact.");