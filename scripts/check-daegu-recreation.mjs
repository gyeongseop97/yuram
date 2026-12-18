import assert from "node:assert/strict";
import {track,createRecreation} from "../public/daegu-recreation.js";
import {parkAngle,parkPoint,parkCoords,nearestWater,swimLimit,leavePool,basin,slidePose,poolSurface} from "../public/daegu-pools.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {surfaceAt} from "../public/daegu-art-grid.js";

const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+" != "+b);
const speed=p=>Math.hypot(p.vx,p.vy);
const deck=(u,v)=>daeguPoint(parkPoint(u,v));
const point=p=>{const q=localDaegu(p);return parkCoords(q.x,q.z);};
const pool=p=>{const {u,v}=point(p);return basin(u,v);};
const laneHeading=90-parkAngle*180/Math.PI;
const waterHeight=surfaceAt(-2998,2488)+poolSurface;

function player(position){
  const me={...position,id:"rider",heading:0,seat:null},buttons=new Map(),messages=[];
  const bar={append(b){buttons.set(b.id,b);}};
  globalThis.document={createElement:()=>({dataset:{}}),getElementById:()=>bar};
  let now=50000,pan=0,fast=0,splashes=0;
  const play=createRecreation({me,people:new Map(),gameTime:()=>now,viewYaw:()=>pan,
    runBlend:()=>fast,resetInput(){},focusGame(){},wakeSync(){},toast:s=>messages.push(s),
    look:h=>pan=h,turnView:d=>pan+=d,splash:()=>splashes++});
  const button=id=>buttons.get("daegu-"+id);
  function visible(id){return !button(id).hidden;}
  function click(id){
    assert.ok(visible(id),"missing "+id+" at "+play.title());
    button(id).onclick();play.update(true);
  }
  function tick(ms=50,key="",thumb=[0,0]){
    now+=ms;
    const active=play.tick(now,ms/1000,new Set(key?[key]:[]),thumb);
    play.update(true);
    if(active)assert.ok([me.x,me.y,me.heading,me.vx,me.vy,me.daeguRide.h].every(Number.isFinite));
    return active;
  }
  function advance(frames,...input){for(let i=0;i<frames;i++)assert.ok(tick(50,...input));}
  play.update(true);
  return {play,me,button,visible,click,tick,advance,messages,splashes:()=>splashes,
    look:yaw=>pan=yaw,run:blend=>fast=blend};
}
function released(p){
  assert.equal(p.play.active(),false);assert.equal(p.play.title(),null);
  assert.equal(p.me.daeguRide,undefined);assert.equal(p.play.walking(),false);
  assert.equal(speed(p.me),0);assert.equal(p.me.running,false);
  for(const key of ["sport","sportPush","sportMove","sportAt"])assert.equal(p.me[key],undefined);
  assert.equal(p.tick(),false);
}
function dry(p){
  released(p);assert.equal(pool(p.me),null);
  assert.ok(daeguWalkable(localDaegu(p.me)),"exit must be walkable");
}
function inWater(p,kind){
  assert.equal(p.me.daeguRide.kind,"pool");assert.equal(p.me.daeguRide.pool,kind);
  assert.equal(pool(p.me),kind);near(p.me.daeguRide.h,waterHeight);
}

// Only the deck is walkable. Every direction out of either pool should
// have an actual dry landing, even next to corners or near the slide tower.
for(let i=0;i<360;i++){
  const c=Math.cos(i*Math.PI/180),s=Math.sin(i*Math.PI/180);
  for(const name of ["lanes","lagoon"]){
    const {u,v}=swimLimit(name,(name==="lanes"?33:-30)+100*c,100*s);
    const world=parkPoint(u,v),spot=leavePool(name,u,v);
    assert.equal(basin(u,v),name);
    assert.equal(daeguWalkable(world),false);
    assert.ok(daeguWalkable(spot));
    assert.equal(pool(daeguPoint(spot)),null);
    assert.equal(nearestWater(u,v).pool,name);
    assert.equal(nearestWater(u,v).distance,0);
  }
  const q=localDaegu({x:track.x+33.23*c,y:track.y+33.23*s});
  assert.ok(daeguWalkable(q));
}
for(const pos of [deck(33,26),deck(-30,34),{x:track.x-36,y:track.y}]){
  const p=player(pos);assert.ok(!p.visible("play")&&!p.visible("trick"));
  p.button("play").onclick();p.button("trick").onclick();assert.ok(!p.play.active());
}
for(const pos of [deck(2,0),deck(-3,0),track]){
  const p=player(pos);assert.ok(p.visible("play"));
  p.play.update(false);assert.ok(!p.visible("play"));
  p.button("play").onclick();assert.ok(!p.play.active());
  for(const [field,flag] of [["groundSit",true],["sport","skate"],["daeguRide",{kind:"car"}]]){
    p.me[field]=flag;p.play.update(true);assert.ok(!p.visible("play"));delete p.me[field];
  }
}

// Keyboard push, rolling inertia, spin, jump, recovery and manual exit.
{
  const p=player(track),{me}=p;
  p.click("play");assert.equal(me.sport,"skate");assert.equal(me.daeguRide.kind,"inline");
  assert.ok(p.visible("finish"));p.advance(12,"w");assert.ok(me.y<track.y-.6&&me.sportPush);
  const fast=speed(me),y=me.y;
  p.tick(100);assert.ok(me.y<y&&speed(me)<fast&&!me.sportPush);
  p.click("play");assert.equal(me.sportMove,"spin");
  p.play.space();assert.equal(me.sportMove,"spin");
  p.advance(24);assert.equal(me.sportMove,undefined);
  p.play.space();assert.equal(me.sportMove,"hop");p.advance(16);
  p.click("trick");assert.equal(me.sportMove,"hop");p.advance(16);
  p.look(90);const x=me.x;p.advance(48,"ArrowUp");
  assert.ok(me.x>x+8);p.tick(50,"s");assert.equal(me.sportMove,"fall");
  p.advance(31);assert.equal(me.sportMove,undefined);
  p.click("finish");released(p);
}
// Drive a real lap using only thumb input, then hit the rail.
for(const sign of [1,-1]){
  const p=player({x:track.x+26,y:track.y}),{me}=p;
  p.click("play");
  for(let i=0;i<720&&!p.messages.some(s=>s.includes("1바퀴"));i++){
    const x=me.x-track.x,y=me.y-track.y,r=Math.hypot(x,y);
    const correction=.085+(r-26)*.11;
    p.tick(50,"",[(-y*sign-x*correction)/r,(x*sign-y*correction)/r]);
    assert.ok(r>19&&r<track.rx);
  }
  assert.ok(p.messages.some(s=>s.includes("1바퀴")));assert.match(p.play.title(),/1바퀴/);
  p.advance(100,"",[1,0]);assert.ok(Math.hypot(me.x-track.x,me.y-track.y)<=track.rx);
  p.click("finish");released(p);
}

// Circles around the centre do not qualify as full track laps.
{
  const p=player({x:track.x+11,y:track.y});p.click("play");
  let angle=0;
  for(let i=0;i<480;i++){
    const x=p.me.x-track.x,y=p.me.y-track.y,r=Math.hypot(x,y);
    assert.ok(r>5&&r<19);
    const correction=.2+(r-11)*.15;
    p.tick(50,"",[(-y-x*correction)/r,(x-y*correction)/r]);
    const a=Math.atan2(p.me.y-track.y,p.me.x-track.x)-Math.atan2(y,x);
    angle+=Math.atan2(Math.sin(a),Math.cos(a));
  }
  assert.ok(angle>Math.PI*2);assert.match(p.play.title(),/0바퀴/);
  p.click("finish");released(p);
}

// Keyboard to the far wall, then return with the analogue stick.
// Waiting at a wall must not count a second lap.
{
  const p=player(deck(2,0)),{me}=p;
  p.click("play");inWater(p,"lanes");assert.equal(p.splashes(),1);
  assert.equal(p.visible("trick"),false);near(me.heading,laneHeading);
  p.advance(25,"w");const slow=speed(me);assert.ok(p.play.walking()&&slow>1);
  p.run(1);p.advance(25,"w");assert.ok(me.running&&speed(me)>slow);
  p.advance(540,"w");inWater(p,"lanes");assert.match(p.play.title(),/50m/);
  assert.equal(p.messages.filter(t=>t.includes("완주")).length,1);
  p.advance(565,"",[0,1]);inWater(p,"lanes");assert.match(p.play.title(),/100m/);
  p.advance(10);assert.ok(!p.play.walking());p.click("play");dry(p);assert.equal(p.splashes(),2);
}
for(const pos of [deck(62,-16),deck(34,-20),deck(34,21)]){
  const p=player(pos);p.click("play");inWater(p,"lanes");
  const start=point(p.me);
  if(start.u>58){
    near(p.me.heading,laneHeading+180);
    p.advance(15,"w");near(point(p.me).v,start.v);
  }
  p.advance(30,"",[.42,-.33]);inWater(p,"lanes");p.click("play");dry(p);
}
{
  const p=player(deck(-3,0));p.click("play");inWater(p,"lagoon");
  p.advance(100,"",[.76,-.32]);assert.ok(p.play.walking());inWater(p,"lagoon");
  p.click("finish");dry(p);
}

// A deck shortcut enters the slide directly. A second ride from the
// lagoon takes the other channel. Neither should loop back to the top.
{
  const p=player(deck(-30,27)),{me}=p;
  for(const [button,side] of [["trick",1],["play",-1]]){
    p.click(button);const r=me.daeguRide;
    assert.equal(r.pool,"lagoon");assert.equal(r.side,side);
    assert.ok(!p.visible("play")&&!p.visible("finish")&&!p.visible("trick"));
    p.play.space();assert.ok(r.slide);
    const previous=p.splashes();
    for(let elapsed=100;elapsed<5700;elapsed+=100){
      const expected=slidePose(elapsed,side),h=r.h;
      p.tick(100,"w",[.8,0]);near(me.x,50000+expected.x);near(me.y,40000+expected.z);
      assert.ok(r.h<h);assert.equal(r.side,side);
    }
    p.tick(100);inWater(p,"lagoon");assert.equal(r.slide,undefined);assert.equal(r.side,undefined);
    assert.equal(p.splashes(),previous+1);assert.ok(p.visible("finish")&&p.visible("play"));
    const end=slidePose(5700,side);near(me.x,50000+end.x);near(me.y,40000+end.z);
    p.advance(20);inWater(p,"lagoon");assert.equal(r.slide,undefined);
  }
  p.click("finish");dry(p);
}

// Fast travel can cancel a session at any time. Do not force a player
// back to the old slide landing or keep stale inline trick state.
for(const [pos,button] of [[deck(2,0),"play"],[deck(-3,0),"trick"],[track,"play"]]){
  const p=player(pos);p.click(button);p.play.space();p.tick(100,"w");
  const outside=daeguPoint({x:100,z:150});Object.assign(p.me,outside);p.play.cancel();
  p.play.update(true);released(p);near(p.me.x,outside.x);near(p.me.y,outside.y);
  assert.ok(!p.visible("finish")&&!p.visible("play"));
}
{
  const p=player(track);p.click("play");p.play.space();
  p.me.daeguRide={kind:"car"};assert.equal(p.tick(),false);assert.equal(p.me.daeguRide.kind,"car");
  assert.equal(p.me.sport,undefined);assert.equal(p.me.sportMove,undefined);
}
// The HUD may run before the next simulation frame after teleport.
for(const [pos,button] of [[deck(2,0),"play"],[deck(-3,0),"trick"],[track,"play"]]){
  const p=player(pos);p.click(button);delete p.me.daeguRide;
  assert.equal(p.play.title(),null);p.play.update(true);released(p);
}
console.log("Duryu inline laps both ways, tricks, keyboard and mobile controls, 100 m swim, two slides, 720 dry exits and cancellation passed.");
