import assert from "node:assert/strict";
import * as T from "three";
import {drawRiverRides,riverSeat} from "../public/daegu-river-rides.js";
import {motors} from "../public/daegu-river-motors.js";
import {riverHire,riverFleet,hill} from "../public/daegu-river.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {daeguPoint} from "../public/region-coordinates.js";

const parent=new T.Group(),draw=drawRiverRides(parent);
const x=riverHire.x,z=riverHire.z-2,camera={position:new T.Vector3(x,0,z)};
const start=daeguPoint({x,z}),h=surfaceAt(x,z)+hill(x,z);
const scene={clock:1000,me:start,peers:[]};
draw(scene,camera);
assert.equal(parent.children.length,4);
for(const parked of parent.children){
  assert(parked.isMesh&&!parked.children.length);
  const g=parked.geometry;
  assert.ok(g.index.count/3<15000);
  for(const k of ["position","normal","color"])assert(g.attributes[k].array.every(Number.isFinite));
  assert.ok(Math.abs(g.boundingBox.min.y)<.01);
}
const zero=-.47;
const close=(p,q)=>assert(p.distanceTo(q)<.00001,JSON.stringify([p,q]));
for(const [kind,entry] of Object.entries(riverFleet)){
  const spec=motors[kind];
  for(const steer of [-1,0,.82])for(const heading of [0,80,246]){
    const riders=entry.seats.map((_,seat)=>({...start,id:seat+1,heading,vx:8,vy:1,
      daeguRide:{kind,steer,seat,h,start:800,...(seat?{driver:1}:{})}}));
    scene.me=riders[0];scene.peers=riders.slice(1);scene.clock+=20;draw(scene,camera);
    parent.updateMatrixWorld(true);
    const active=parent.children.slice(4).filter(m=>m.visible);
    assert.equal(active.length,1,"No duplicate vehicle for passengers");
    const rig=active[0];
    for(const rider of riders){
      const grips=[new T.Vector3(),new T.Vector3()];
      const seat=riverSeat(rider,scene.clock,zero,grips);
      const [u,v]=entry.seats[rider.daeguRide.seat];
      const top=spec?spec.seats[rider.daeguRide.seat].top:kind==="cart"?.76:.89;
      const base=new T.Vector3(seat.x-start.x+x,seat.base,seat.y-start.y+z);
      const rot=new T.Euler(seat.pitch,Math.PI-heading*Math.PI/180,seat.bank,"YXZ");
      close(new T.Vector3(0,-zero,0).applyEuler(rot).add(base),rig.localToWorld(new T.Vector3(u,top,v)));
      if(spec&&!rider.daeguRide.seat){
        const bar=rig.children.at(-1);
        for(const [i,grip] of grips.entries()){
          const hand=grip.clone().applyEuler(rot).add(base);
          close(hand,bar.localToWorld(new T.Vector3((i?-1:1)*spec.grip,0,0)));
        }
        assert(rig.children[0].rotation.x!==0);
      }
    }
  }
}
camera.position.set(0,1,0);draw(scene,camera);
assert(parent.children.every(m=>!m.visible));
console.log("River rental displays, four vehicle rigs, ten seats, steering grip alignment and culling passed.");
