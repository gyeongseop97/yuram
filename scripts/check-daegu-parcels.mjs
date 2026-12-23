import assert from "node:assert/strict";
import {roadLines} from "../public/daegu-geography.js";
import {footprints,districtLots} from "../public/daegu-layout.js";
import {northFootprints} from "../public/daegu-north.js";
import {infillFootprints} from "../public/daegu-infill.js";
import {centreFootprints} from "../public/daegu-centre.js";
const supplemental=[...northFootprints,...infillFootprints,...centreFootprints];
import {inDongseong,insideParcel,parcelRings} from "../public/daegu-parcels.js";
import {buildings,roads,places,daeguWalkable} from "../public/daegu-layout.js";
import {contains} from "../public/daegu-art-grid.js";
import {drawCoastMap,refreshMap,travelDistricts,counters} from "../public/daegu-region.js";
import {route,lineOpen} from "../public/daegu-path.js";
import {localDaegu,daeguPoint} from "../public/region-coordinates.js";

// A re-entrant storefront must have an accessible entrance, not a filled box.
const l=[{x:0,z:0},{x:12,z:0},{x:12,z:6},{x:5,z:6},{x:5,z:10},{x:0,z:10}];
for(const points of [l,l.slice().reverse()]){
  assert.ok(insideParcel(4,8,{points}));
  assert.ok(!insideParcel(7,8,{points}));
  assert.ok(!insideParcel(12.25,6.25,{points},.28));
  assert.ok(insideParcel(5.2,8,{points},.28));
  const [same]=parcelRings({points},[{x:9,z:8,w:3,d:2}],[]);
  assert.equal(same,points);
  const [cut]=parcelRings({points},[{x:12,z:0,w:6,d:4}],[]);
  assert.ok(!insideParcel(10,1,{points:cut})&&insideParcel(11,3,{points:cut}));
}

const parcels=buildings.filter(b=>b.points);
const source=footprints.filter(f=>f.points.some(inDongseong));
const northern=parcels.filter(b=>b.footprint>=footprints.length&&b.footprint<footprints.length+supplemental.length);
assert.equal(northern.length,supplemental.length);
assert.equal(new Set(supplemental.map(b=>b.id)).size,northern.length);
assert.deepEqual(districtLots.slice(0,supplemental.length).map(b=>b.id),supplemental.map(b=>b.id));
let untouched=0;
for(const b of parcels){
  assert.ok(Number.isInteger(b.footprint)&&b.footprint>=0);
  const original=footprints[b.footprint]??districtLots[b.footprint-footprints.length];
  if(b.footprint===0){
    // The station retains its custom concourse height on the exact OSM ring.
    assert.equal(b.kind,"station");assert.equal(b.points,original.points);assert.equal(b.h,21);
  }else assert.equal(original.h,b.h);
  if(original.id)assert.equal(b.points,original.points);
  if(b.points===original.points)untouched++;
  assert.ok(b.points.length>=3);
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  for(const p of b.points){
    const x=p.x-b.x,z=p.z-b.z;
    assert.ok(Math.abs(x*c-z*s)<=b.w/2+1e-7&&Math.abs(x*s+z*c)<=b.d/2+1e-7);
    assert.ok(insideParcel(p.x,p.z,original,1e-6));
    assert.ok(contains(b,p.x,p.z));
    assert.ok(!daeguWalkable(p));
  }
}
assert.ok(untouched>1300&&untouched/source.length>.99);
// Supplemental satellite polygons must never displace existing source lots.
const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
for(const lot of northern)for(const b of parcels){
  if(b===lot||Math.hypot(b.x-lot.x,b.z-lot.z)>(Math.hypot(b.w,b.d)+Math.hypot(lot.w,lot.d))/2)continue;
  assert.ok(!b.points.some(p=>insideParcel(p.x,p.z,lot)));
  assert.ok(!lot.points.some(p=>insideParcel(p.x,p.z,b)));
  for(const [i,a] of lot.points.entries())for(const [j,c] of b.points.entries()){
    const e=lot.points[(i+1)%lot.points.length],f=b.points[(j+1)%b.points.length];
    assert.ok(cross(a,e,c)*cross(a,e,f)>=0||cross(c,f,a)*cross(c,f,e)>=0);
  }
}
// The active map must use the exact survey ring, not its oriented rectangle.
const paths=[];
drawCoastMap(null,(_,tag,attr)=>{
  if(tag==="path"&&attr.fill!=="none")paths.push(attr.d);
  return {setAttribute(){},remove(){}};
},()=>{},true);
refreshMap(daeguPoint(places.dongseong),null,false);
const centre=parcels.filter(b=>Math.hypot(b.x,b.z)<80);
assert.ok(centre.length>20);
for(const b of centre){
  const ring="M"+b.points.map(p=>p.x+" "+p.z).join("L")+"Z";
  assert.ok(paths.some(d=>d.includes(ring)));
}

let distance=0;
for(const [i,road] of roads.entries()){
  if(road.name==="동성로")assert.deepEqual(road,roadLines[i]);
  const {points}=road;
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j];
    if(!inDongseong(a)&&!inDongseong(b))continue;
    const d=Math.hypot(a.x-b.x,a.z-b.z),steps=Math.ceil(d/.14);
    for(let k=0;k<=steps;k++){
      const p={x:a.x+(b.x-a.x)*k/steps,z:a.z+(b.z-a.z)*k/steps};
      if(!inDongseong(p))continue;
      assert.ok(daeguWalkable(p),road.name+" "+p.x+","+p.z);
      if((p.x>=-120&&p.x<=165&&p.z>=-720&&p.z<=-220)||(p.x>=230&&p.x<=580&&p.z>=-700&&p.z<=-360)||(p.x>=-340&&p.x<=-280&&p.z>=400&&p.z<=460)){
        for(const lot of northern)assert.ok(!insideParcel(p.x,p.z,lot,road.width/2),road.name+" "+lot.footprint);
      }
      if(k)distance+=d/steps;
    }
  }
}
const start=places.dongseong;
const targets=[...Object.values(travelDistricts).flat(),...counters].filter(p=>inDongseong(localDaegu(p)));
for(const end of targets){
  let prev=start;
  const path=route(daeguPoint(start),end);
  assert.ok(path.length,end.name);
  for(const next of path){
    const p=localDaegu(next);
    assert.ok(lineOpen(prev,p),end.name);prev=p;
  }
  assert.ok(Math.hypot(prev.x+50000-end.x,prev.z+40000-end.y)<.6,end.name);
}
console.log(untouched,"original outlines including",northern.length,"central supplemental footprints,",
  parcels.length-untouched,"playable building cutouts,",
  Math.round(distance),"m of streets and",targets.length,"destinations checked.");
