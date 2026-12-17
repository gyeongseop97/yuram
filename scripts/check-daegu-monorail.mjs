import assert from "node:assert/strict";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {railStops,places} from "../public/daegu-sites.js";
import {marks,railMotion,railTrack,railDuration,sampleDaeguRide,createDaeguTravel} from "../public/daegu-travel.js";
import {route,lineOpen} from "../public/daegu-path.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {musicPoint,musicLength} from "../public/daegu-music.js";
import {carRentals} from "../public/daegu-car.js";
import {destinations} from "../public/daegu-region.js";

const stations=railStops;
assert.equal(stations.length,20);
const span=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const id of stations)assert.ok(daeguWalkable(places[id]),id);
for(const r of carRentals)assert.ok(destinations.some(p=>p.id===r.id&&p.x===r.access.x&&p.y===r.access.y));
assert.ok(musicLength>=350);
for(let d=0;d<musicLength;d+=.25)for(const s of [-2,0,2])assert.ok(daeguWalkable(musicPoint(d,s)),"music "+d+" "+s);
let trips=0;
for(const [i,from] of stations.entries())for(const [j,to] of stations.entries()){
  if(i===j)continue;
  const sign=Math.sign(j-i),r={kind:"rail",from,to,start:400};
  const first=sampleDaeguRide(r,400),end=sampleDaeguRide(r,400+railDuration);
  assert.ok(first.standing&&!first.done);
  assert.ok(end.done&&end.current===to);
  const visited=[];
  for(let time=0;time<=railDuration+1e3;time+=1e3){
    const p=railMotion(from,to,time);
    if(p.standing&&p.current!==visited.at(-1))visited.push(p.current);
    if(p.done)break;
  }
  assert.deepEqual(visited,Array.from({length:Math.abs(j-i)+1},(_,k)=>stations[i+sign*k]));
  trips++;
}
for(let d=marks[0];d<marks.at(-1);d+=.8){
  const a=railTrack(d),b=railTrack(d,-1);
  assert.ok(Math.abs(span(a,b)-4.38)<1e-6);
  assert.ok(Math.abs(a.pitch)<.044&&Math.abs(b.pitch)<.044);
  assert.ok(Math.abs(Math.abs(a.heading-b.heading)-180)<.0001);
}
for(const [a,b] of [["lakeRail","suseong"],["daebong","kim"],["marketRail","seomun"],["gongdan","manpyeong"],["beommul","yongji"]]){
  const path=route(daeguPoint(places[a]),daeguPoint(places[b]));
  let prev=places[a];
  for(const step of path){
    const next=localDaegu(step);assert.ok(lineOpen(prev,next),a+" -> "+b);prev=next;
  }
  assert.ok(span(prev,places[b])<.8,a+" -> "+b);
}
// Exercise intermediate alighting, cancelled stops, reverse travel, a slow
// frame spanning the entire requested stop, and a direct destination skip.
const buttons=new Map();
let dialog,now=100000;
function element(){
  return {style:{},dataset:{},children:[],append(b){this.children.push(b);if(b.id)buttons.set(b.id,b);},
    addEventListener(){},close(){},showModal(){dialog=this;}};
}
const bar=element();
globalThis.document={createElement:element,body:element(),getElementById:()=>bar};
const me={...daeguPoint(places.daebong),seat:null};
const ctl=createDaeguTravel({me,movePlayerTo:p=>Object.assign(me,p),gameTime:()=>now,
  resetInput(){},focusGame(){},toast(){},session:()=>true,wakeSync(){},look(){}});
const tick=(ms=0)=>{now+=ms;ctl.tick(now,.016,new Set(),[0,0]);ctl.update(true);};
function click(id="ride"){
  const b=buttons.get("daegu-"+id);assert.ok(b&&!b.hidden,id);b.onclick();tick();
}
function board(id){
  tick();click();dialog.children.find(b=>b.textContent?.includes(places[id].name)).onclick();tick();
  assert.equal(me.daeguRide.to,id);tick(6800);
}
board("lakeRail");click();click();click();tick(50000);
assert.ok(!me.daeguRide&&span(localDaegu(me),places.beom)<.1);
board("gongdan");click("rail-skip");
assert.ok(!me.daeguRide&&span(localDaegu(me),places.gongdan)<.1);
console.log(trips,"Line 3 journeys, intermediate stations, both tracks, transfers and music walk passed.");
