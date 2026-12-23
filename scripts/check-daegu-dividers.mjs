import assert from "node:assert/strict";
import {roads,parks,bounds} from "../public/daegu-layout.js";
import {cityGrid,SIZE} from "../public/daegu-art-grid.js";
import {underDeck} from "../public/daegu-overpass.js";
import {createDaeguRoadClearance} from "../public/daegu-road-clearance.js";
import {dividerSections,bridgeRails} from "../public/daegu-dividers.js";
import {shores} from "../public/daegu-art-water.js";

const index=createDaeguRoadClearance(roads);
const grid=cityGrid({buildings:[],benches:[],parks,roads,bounds,places:{}});
const centers=new Set(),lengths={},all={accept:()=>true};
let rails=0,old=0,shelters=0;
const kit={
  close:{beam(){},column(){}},
  frame(x,z,yaw){return {mass(){},box(){},lamp(){},sign(){
    shelters++;
    for(const s of [-1,1])for(let i=-3.3;i<3.4;i+=.3){
      const u=s*1.2;
      assert.ok(index.isClear(x+Math.cos(yaw)*u+Math.sin(yaw)*i,z-Math.sin(yaw)*u+Math.cos(yaw)*i,.15,all));
    }
  }};}
};
// Exercise the same tile ownership and clipped source ways as the scene.
for(let x=Math.floor(bounds.minX/SIZE)*SIZE;x<=bounds.maxX;x+=SIZE){
  for(let z=Math.floor(bounds.minZ/SIZE)*SIZE;z<=bounds.maxZ;z+=SIZE){
    const tile=grid.at(x,z);
    if(tile.roads.some(({road})=>road===roads[5738]||road===roads[5746]))shores(kit,tile,{x:0,z:0});
    for(const s of tile.bridges){
      if(underDeck(s))continue;
      const {a,len,dx,dz,width}=s;
      for(let d=0;d<len;d++)for(const side of [-1,1]){
        const offset=side*(width/2-.119);
        if(!index.isClear(a.x+(dx*d+dz*offset)/len,a.z+(dz*d-dx*offset)/len,.08))old++;
      }
      bridgeRails(s,(p,q)=>{
        for(let j=0;j<=12;j++){
          const u=p.x+(q.x-p.x)*j/12,v=p.z+(q.z-p.z)*j/12;
          assert.ok(index.isClear(u,v,.14),`Railing in traffic at ${u}, ${v}`);
        }
        rails++;
      });
    }
    dividerSections(tile,({a,b,x,z,width,kind,road})=>{
      const key=x+","+z;
      assert.ok(!centers.has(key),"duplicate divider "+key);
      centers.add(key);
      for(let j=0;j<=12;j++){
        const u=a.x+(b.x-a.x)*j/12,v=a.z+(b.z-a.z)*j/12;
        assert.ok(index.isClear(u,v,width/2+.04,all),`Blocked crossing at ${u}, ${v}`);
      }
      const id=roads.indexOf(road);
      lengths[id]=(lengths[id]??0)+Math.hypot(a.x-b.x,a.z-b.z);
    });
  }
}
assert.ok(rails>2200);
assert.equal(shelters,2);
for(const id of [256,9420,5738,5746,418,424,436])assert.ok(lengths[id]>45);
console.log(`${old} old railing samples inside lanes. Checked ${rails} new spans, ${centers.size} divider sections and ${shelters} bus shelters.`);
