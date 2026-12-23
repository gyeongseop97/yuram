import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {trafficNetwork} from "../public/daegu-traffic.js";

const network=trafficNetwork(),signed=new Set();
for(const tile of network.values())for(const {e} of tile)if(e.turn&&e.route.usable)signed.add(e);
function exit(id,lane,to,turn,node=-1){
  const edge=[...signed].find(e=>e.road===roads[id]&&e.b===roads[id].points.at(node)&&e.lane===lane);
  assert(edge,"missing traffic at "+id+", lane "+lane);
  assert.equal(edge.turn,turn);
  assert.equal(roads.indexOf(edge.next?.road),to,"wrong exit from "+id+", lane "+lane);
  return edge.next;
}
for(const edge of signed)assert(edge.next,"unconnected signed approach "+roads.indexOf(edge.road));
// The rightmost lane (index 0 from the kerb) must leave the bridge,
// while lane 4 may continue. Check the far side of Dasa's median too.
exit(13826,0,13580,"right");
exit(13826,1,13829,"through;right");
exit(13580,0,13829,"right",0);
const median=exit(13580,2,14146,"left;reverse",0);
assert.equal(median.lane,2);
exit(14146,2,13542,"left;reverse");
exit(14568,0,13826,"right",1);
for(const [lane,direction,to] of [[1,"through;left",14564],[2,"left",13607]]){
  const next=exit(14568,lane,14568,direction,1);
  assert.equal(next.lane,lane);
  exit(14568,lane,to,direction);
}
// A sequence of short ways continues until the actual junction.
exit(13201,0,7915,"right");
exit(7915,0,7920,"right");
exit(7920,0,7919,"right");
exit(7920,1,861,"through");
for(const lane of [0,1]){
  const last=exit(13202,lane,13200,"left");
  assert.equal(roads.indexOf(last.next.road),13193);
}
exit(13208,4,13210,"reverse");
exit(13212,4,13214,"reverse");
console.log({signedApproaches:signed.size});
