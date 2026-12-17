import assert from "node:assert/strict";
import {localDaegu,inDaeguSpace} from "../public/region-coordinates.js";
import {levels,venueX,venueWalkable,venuePosition,venueCameraBlocked,venueActions,venueFloor,venueBenches,
  venueHeight,venueCounters,booth,stagePerformers,pulseFloor,pulseDoor,pulseArrival,pulseStreet} from "../public/daegu-venue.js";
import {tracks,lyricAt,venueTracks,houseMix} from "../public/daegu-venue-audio.js";

const p=(n,x,z)=>localDaegu(venuePosition(n,x,z));
const allActions=new Set();
for(let n=0;n<levels.length;n++){
  const open=(x,z)=>venueWalkable(p(n,x,z));
  // Explore connected space at a typical avatar step on each floor. Verify every
  // arrival point and activity can be reached by walking from the lift.
  const queue=[[0,7]],seen=new Set();
  for(const [x,z] of queue){
    const key=x+"/"+z;
    if(seen.has(key)||!open(x,z))continue;
    seen.add(key);
    for(const action of venueActions(p(n,x,z)))allActions.add(action);
    queue.push([x+.25,z],[x-.25,z],[x,z+.25],[x,z-.25]);
  }
  const check=(x,z,id)=>{
    const here=p(n,x,z);
    assert.equal(venueFloor(here),n);
    assert.ok(open(x,z),n+" obstructed at "+x+"/"+z);
    const key=Math.round(x*4)/4+"/"+Math.round(z*4)/4;
    assert.ok(seen.has(key),n+" cannot walk to "+key);
    if(id)assert.ok(venueActions(here).includes(id),id+" at "+key);
  };
  if(n===pulseFloor){
    check(pulseArrival.x,pulseArrival.z,"pulseExit");
    check(0,.5,"dance");
    check(0,-4.6,"dj");
    check(0,-8.49,"dj");
    assert.ok(!open(0,-6.61)&&!open(0,9.6)&&!open(8.95,1.45));
    assert.ok(venueCameraBlocked(p(n,0,-6.61),1.11));
    assert.ok(venueCameraBlocked(p(n,3,0),4.8));
    for(const point of [[0,6.9],[8.4,-7.65],[8.4,-2.6]]){
      const local=p(n,...point);
      assert.ok(!venueActions(local).some(id=>["up","down","lift"].includes(id)));
      assert.equal(venueHeight(local),.04);
    }
    assert.ok(inDaeguSpace(venuePosition(n,0,0)));
    continue;
  }
  check(0,6.9,"lift");
  assert.ok(!open(0,10));
  assert.ok(venueCameraBlocked(p(n,0,10),1.3));
  assert.ok(!open(-10.95,3));
  if(n>0)check(8.46,-7.62,"down");
  if(n<4){
    check(8.55,-2.27,"up");
    assert.ok(!open(7,1));
    let prev=.04;
    for(let i=0;i<56;i++){
      const z=4.8-i*.125,height=venueHeight(p(n,8.5,z));
      assert.ok(open(8.5,z));
      assert.ok(height>=prev&&height-prev<.05);
      prev=height;
    }
    assert.ok(Math.abs(prev-2.32)<.001);
  }
  if(n===0){
    check(-8.2,0,"exit");
    check(booth.x,booth.z,"photo");
    check(-5,6.1,"closet");
    for(let x=-11;x<-7;x+=.1)assert.ok(open(x,0));
  }
  if(n===1){
    for(const spot of [venueCounters[0],...venueBenches.flatMap(b=>b.slots.map(s=>s.approach))]){
      const local=localDaegu(spot);
      check(local.x-venueX,local.z-levels[n].z);
    }
  }
  if(n===2)check(-2,-6.4,"sing");
  if(n===3)check(-2,0,"dj");
  if(n===4)check(-2,-5,"lookout");
}
assert.deepEqual(venueActions({x:0,z:20}),["enter"]);
assert.deepEqual([...allActions].sort(),["exit","up","lift","down","dance","dj","sing","tambourine","lookout","photo","closet","pulseExit"].sort());
assert.equal(levels.filter(l=>!l.separate).length,5);
assert.deepEqual(venueActions(pulseDoor),["pulseEnter"]);
assert.ok(!venueActions({...pulseDoor,x:pulseDoor.x+4}).includes("pulseEnter"));
const visit={x:pulseDoor.x+.65,z:pulseDoor.z-.77};
for(const point of [visit,pulseDoor]){
  const out=localDaegu(pulseStreet(point===visit?point:null));
  assert.ok(Math.hypot(point.x-out.x,point.z-out.z)<1e-6);
}

const singer=(id,n,mode,at)=>({id,...venuePosition(n,-2,-3),daeguShow:{mode,at,track:1}});
const me=singer("solo",2,"sing",1000);
me.daeguShow.shake=1400;
const peers=[singer("friend",2,"sing",1200),singer("offstage",3,"dj",1200),singer("old",2,"sing",-40000)];
const active=clock=>stagePerformers({me,peers,clock},2);
assert.deepEqual(active(1510).map(p=>p.event.mode),["tambourine","sing","sing"]);
assert.equal(active(3600)[0].actor.id,"friend");
assert.deepEqual(active(31201),[]);
for(let i=0;i<tracks.length;i++)assert.ok(lyricAt(i,7100).length>1);
const dj=singer("pulse",pulseFloor,"dj",1720),another=singer("guest",pulseFloor,"dj",1700);
const upstairs=singer("upstairs",3,"dj",1800);
assert.deepEqual(stagePerformers({me:dj,peers:[upstairs,another],clock:2000},pulseFloor).map(p=>p.actor.id),["pulse","guest"]);
assert.deepEqual(stagePerformers({me:upstairs,peers:[dj],clock:2000},3).map(p=>p.actor.id),["upstairs"]);
assert.equal(venueTracks(pulseFloor).length,3);
assert.notDeepEqual(venueTracks(pulseFloor),tracks);
assert.equal(houseMix(30001).event.track,1);
assert.equal(houseMix(30001).age,1);
assert.equal(houseMix(90001).event.track,0);
console.log("Daegu venue checks passed for five mall floors and the independent Pulse Club.");
