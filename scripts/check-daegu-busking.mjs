import assert from "node:assert/strict";
import {buskingSpot,createBusking,guitarMotion} from "../public/daegu-busking.js";
import {musicPoint} from "../public/daegu-music.js";
import {buildings,daeguWalkable} from "../public/daegu-layout.js";
import {lowerGrade} from "../public/daegu-grade.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {stereoPosition} from "../public/life-actions.js";
import {riverAudience,riverMic} from "../public/river-busking.js";

const stage=buildings.find(b=>b.panel===-1&&b.kind==="mural");
const footway=daeguPoint(musicPoint(311.5));
for(let i=0;i<=25;i++){
  const p=daeguPoint(musicPoint(311.5,.18*i));
  assert.ok(daeguWalkable(localDaegu(p)));
}
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const now=1776500000000;
function testPlayer(point=buskingSpot){
  let clock=now,view,updates=0;
  const me={x:point.x,y:point.y,heading:90},people=new Map();
  const messages=[],notes=[],decoded=[];
  const main={hidden:true,dataset:{}},end={hidden:true,dataset:{}};
  const buttons={"daegu-busk":main,"daegu-busk-end":end};
  globalThis.document={hidden:false,getElementById:id=>buttons[id]};
  const node=()=>({connect(output){this.next=output;},disconnect(){this.next=null;}});
  const ctx={
    get currentTime(){return (clock-now)/1000;},
    createBuffer(channels,n,rate){
      assert.equal(channels,1);assert.ok(n>=rate);
      const waveform=new Float32Array(n);decoded.push(waveform);
      return {getChannelData(){return waveform;}};
    },
    createBufferSource(){return {...node(),start(t){this.at=t;notes.push(this);},stop(){this.stopped=true;}};},
    createGain:()=>({...node(),gain:{}}),createStereoPanner:()=>({...node(),pan:{}})
  };
  const sound={enabled:true,wake(){},output:{context:ctx}};
  const play=createBusking({me,people,sound,stereoPosition,viewYaw:()=>0,gameTime:()=>clock,
    session:()=>({id:"test"}),look:yaw=>view=yaw,focusGame(){},resetInput(){},toast:s=>messages.push(s),wakeSync:()=>updates++});
  function advance(dt){
    clock+=dt;
    const active=play.tick(clock);play.update(true);play.listen(clock);
    return active;
  }
  play.update(true);
  return {me,play,main,end,people,notes,decoded,sound,advance,messages,view:()=>view,updates:()=>updates};
}

assert.ok(daeguWalkable(localDaegu(buskingSpot)));
{
  const river=testPlayer(riverAudience),fromStreet=testPlayer();
  assert.ok(!river.main.hidden);
  river.main.onclick();
  assert.ok(river.play.active());
  assert.match(river.play.title(),/강정보/);
  assert(distance(river.me,riverMic)<.01);
  assert(Number.isFinite(river.me.daeguRide.h));
  fromStreet.people.set("river",{id:"river",avatar:river.me});
  fromStreet.advance(0);
  assert(!fromStreet.main.hidden);
  assert.equal(fromStreet.notes.length,0);
  assert.equal(river.advance(24001),false);
  assert(distance(river.me,riverAudience)<.01);
}
for(const point of [footway,buskingSpot]){
  const {me,main,end,play,advance,view,updates,notes,decoded}=testPlayer(point);
  assert.ok(!main.hidden&&end.hidden);
  play.update(false);main.onclick();assert.equal(play.active(),false);play.update(true);
  main.onclick();assert.equal(play.active(),true);
  const ride=me.daeguRide;
  assert.equal(ride.kind,"busking");assert.equal(ride.start,now);
  assert.ok(distance(me,daeguPoint(stage))<.65);
  assert.ok(Math.abs(ride.h-lowerGrade(stage.x,stage.z)-.526)<1e-6);
  assert.ok(Math.cos((view()-me.heading)*Math.PI/180)<-.95);
  assert.equal(main.textContent,"기타 치기");assert.ok(!end.hidden);
  assert.match(play.title(),/24초/);assert.ok(advance(0));assert.equal(notes.length,5);
  for(const n of notes){
    assert.ok(n.next.gain.value>0);assert.equal(n.next.next.pan.value,0);
    assert.ok(n.next.next.next.context);
  }
  advance(0);assert.equal(notes.length,5);
  main.onclick();advance(0);assert.equal(notes.length,11);assert.equal(ride.strum,now);
  const count=updates();
  play.space();assert.equal(updates(),count);
  advance(90);assert.ok(guitarMotion(ride,now+90).strike>.9);
  advance(190);play.space();advance(0);assert.equal(ride.strum,now+280);
  for(let i=0;i<236;i++)assert.ok(advance(100));
  assert.ok(notes.length>110&&notes.length<150);
  for(const samples of decoded){
    assert.ok(samples.every(Number.isFinite));
    assert.ok(samples.some(v=>Math.abs(v)>.45));
    assert.ok(samples.slice(-200).every(v=>Math.abs(v)<.03));
  }
  assert.equal(advance(120),false);assert.equal(play.active(),false);assert.equal(play.title(),null);
  assert.equal(me.daeguRide,undefined);assert.equal(distance(me,point),0);
  assert.ok(daeguWalkable(localDaegu(me))&&end.hidden&&notes.every(n=>n.stopped));
}

// Nearby listeners hear the current bar and extra strums. Joining midway
// must not queue up all earlier notes or let a visitor take the same mic.
{
  const p=testPlayer(),friend=testPlayer();
  friend.main.onclick();p.people.set("friend",{id:"friend",avatar:friend.me});
  p.advance(12000);assert.ok(p.main.hidden&&p.end.hidden);assert.equal(p.notes.length,5);
  assert.ok(p.notes[0].next.next.pan.value>0);
  friend.advance(12000);friend.play.space();p.advance(0);assert.equal(p.notes.length,11);
  p.sound.enabled=false;p.advance(300);
  assert.ok(p.notes.every(n=>n.stopped));assert.equal(p.notes.length,11);
  p.sound.enabled=true;document.hidden=true;p.advance(300);assert.equal(p.notes.length,11);
  document.hidden=false;p.advance(300);assert.equal(p.notes.length,12);
  p.me.x+=50;p.advance(300);assert.equal(p.notes.length,12);assert.ok(p.notes.at(-1).stopped);
  p.me.x-=50;friend.end.onclick();p.advance(300);assert.ok(!p.main.hidden);
}
{
  const p=testPlayer();p.main.onclick();p.advance(500);p.end.onclick();
  assert.ok(!p.play.active());assert.equal(distance(p.me,buskingSpot),0);
  assert.ok(p.notes.every(n=>n.stopped));
  p.advance(0);p.main.onclick();p.me.x+=500;const x=p.me.x;
  p.play.cancel();assert.equal(p.me.x,x);assert.equal(p.me.daeguRide,undefined);
  p.advance(0);assert.ok(p.main.hidden&&p.end.hidden);
}
{
  const p=testPlayer();p.main.onclick();
  p.people.set("a",{id:"a",avatar:{...p.me}});assert.equal(p.advance(300),false);
  assert.equal(distance(p.me,buskingSpot),0);assert.ok(!p.play.active());
}
console.log("Kim street approach, keyboard and button strums, 24 s performance, nearby listeners, audio, mute, cancellation and occupancy passed.");
