import assert from "node:assert/strict";
import {tennisNear,createTennis,courtPoint,tennisCourts,sampleShot,tennisShot,flight} from "../public/daegu-tennis.js";
import {validTennis} from "../public/daegu-tennis-state.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {localDaegu,daeguPoint} from "../public/region-coordinates.js";

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
assert.equal(tennisCourts.length,10);
assert.equal(tennisNear(daeguPoint({x:-3160,z:1972})),null);
assert.ok(tennisNear(daeguPoint({x:-2880,z:2094})));
function player(q,side=1){
  const me=courtPoint(q,side,.3,12),court=tennisNear(me);
  assert.equal(court.court,q.court);
  assert.equal(court.side,side);
  let now=200000,pan=0;
  const match=createTennis({me,court,gameTime:()=>now,look:f=>pan=f,viewYaw:()=>pan,toast(){},wakeSync(){}});
  const r=me.daeguRide;
  function check(){assert.ok(validTennis(JSON.parse(JSON.stringify(r))),JSON.stringify(r));}
  function tick(ms=20,k="",thumb=[0,0]){
    now+=ms;match.tick(now,Math.min(ms*.001,.1),new Set(k?[k]:[]),thumb);
    check();
    assert.ok(Math.hypot(me.vx,me.vy)<8);
  }
  const x=()=>{
    const p=localDaegu(me);return ((p.x-q.x)*q.c-(p.z-q.z)*q.s)*side;
  };
  check();
  return {me,r,tick,match,x,clock:()=>now};
}
for(const q of tennisCourts){
  for(const x of [-8,0,8])for(const z of [-16,0,16]){
    const p=localDaegu(courtPoint(q,1,x,z));close(q.h,surfaceAt(p.x,p.z));
  }
  for(const side of [1,-1]){
    const {me,r,tick,match,x}=player(q,side),start=x();
    assert.equal(tennisNear(me,new Map([[0,{avatar:{daeguRide:r}}]])),null);
    tick(100,"",[1,0]);assert.ok(x()>start&&match.walking());
    tick(100,"a");tick(100,"a");assert.ok(x()<start);
    assert.equal(match.action(),"서브");
    match.swing();assert.equal(match.action(),"스윙");
    const s=r.shot;
    assert.ok(s.serve&&s.vz<0);
    const first=flight(s),bounceAt=s.at+first.first*1000;
    assert.ok(first.z<0&&first.z>=-6.4&&Math.abs(first.x)<4.12);
    close(sampleShot(s,bounceAt).y,.084);
    assert.ok(sampleShot(s,bounceAt-10).y>.084&&sampleShot(s,bounceAt+10).y>.084);
    const net=sampleShot(s,s.at-1000*s.z/s.vz);
    close(net.z,0);assert.ok(net.y>1.064);
    tick(500);tick(1650);
    assert.ok(r.shot?.vz>0&&r.botSwing>0,"coach returns serve");
    tick(3150);assert.equal(r.theirs,1);
    tick(10000);assert.equal(r.theirs,1,"one missed ball cannot lose two points");
    match.stop();assert.equal(me.vx,0);assert.equal(me.vy,0);
  }
}
const {match,r,tick,x,clock}=player(tennisCourts[4]);
const bad={...r,court:10},fast={...r,shot:tennisShot(45,{x:0,y:1,z:12},0,-7,.05)};
assert.ok(!validTennis(bad)&&!validTennis(fast)&&!validTennis({...r,botX:Infinity}));
let count=0;
for(let i=0;i<24000;i++){
  if(match.action()==="다시 하기")break;
  if(match.action()==="서브")match.swing();
  const s=r.shot;
  let key="";
  if(s?.vz>0){
    const p=sampleShot(s,clock()),d=s.x+(11.9-s.z)*s.vx/s.vz-x();
    if(Math.abs(d)>.49)key=d>0?"ArrowRight":"ArrowLeft";
    if(p.z>11.25&&p.z<12.02&&Math.abs(d)<1.28){
      match.swing();if(r.shot?.vz<0)count++;
    }
  }
  tick(16,key);
}
assert.ok(count>=4&&r.mine>=1&&Math.max(r.mine,r.theirs)===5,"playable rallies up to match point");
tick(1500);match.swing();assert.equal(match.action(),"서브");
assert.ok(!r.shot&&r.mine===0&&r.theirs===0);
console.log("Duryu tennis: 10 courts, both ends, touch, serve, bounce, AI, scoring, rematch and network checks passed.");
