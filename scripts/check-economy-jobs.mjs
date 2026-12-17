import assert from "node:assert/strict";
import {localJobs,jobTarget,applyJob} from "../public/economy-jobs.js";
import {residentProfile,residentStatus} from "../public/economy-residents.js";
import {walkable,planWalk,spawn} from "../public/layout.js";
import {coastWalkable as coastal,coastWalkingRoute,destinations} from "../public/coast-region.js";
import {coastWalkable as historic,spaceWalkRoute,travelStops} from "../public/gyeongju-region.js";

import {coastWalkable as daegu,spaceWalkRoute as cityWalk,platformArrival} from "../public/daegu-region.js";
const maps={
  daegu:[daegu,cityWalk,platformArrival],
  seoul:[walkable,planWalk,spawn],
  pohang:[coastal,coastWalkingRoute,destinations[2]],
  gyeongju:[historic,spaceWalkRoute,travelStops.townBus]
};
const clock=1764000000000;
function scenario(city){
  const state={job:null,residentSince:clock,stalls:{}},payments=[];
  const ctx={city,now:clock,position:null,credit:(amount,label)=>payments.push({amount,label})};
  return {state,ctx,payments,send:cmd=>applyJob(state,cmd,ctx),target:()=>jobTarget(state,city,ctx.now)};
}
let orders=0;
for(const [city,offers] of Object.entries(localJobs)){
  const [canStand,pathTo,origin]=maps[city];
  assert.ok(offers.some(o=>o.role)&&offers.some(o=>!o.role));
  for(const offer of offers){
    const {state,ctx,payments,send,target}=scenario(city);
    const accept={type:"jobAccept",id:offer.id};
    send(accept);
    assert.throws(()=>send(accept));
    let from=origin,extra=0;
    for(const point of offer.stops){
      const route=pathTo(from,point);
      assert.ok(canStand(point.x,point.y),point.name);
      const end=route.at(-1);
      assert.ok(end&&Math.hypot(end.x-point.x,end.y-point.y)<1.2,from.name+" → "+point.name);
      assert.equal(payments.length,0);
      assert.equal(target().name,point.name);
      if(state.job.step){
        assert.equal(target().command,null);
        ctx.now=state.job.ready;
      }
      const {command,npc,residentId}=target();
      assert.ok(command);
      ctx.position={x:point.x+8,y:point.y};
      assert.throws(()=>send(command),/가까이/);
      ctx.position=point;
      const serial=state.job.serial;
      if(npc){
        const who=residentProfile(city,serial);
        assert.equal(who.name,npc);
        assert.equal(who.job,offer.role);
        assert.equal(who.id,residentId);
        extra=offer.tip;
      }
      const before=npc&&residentStatus(state,city,serial,ctx.now);
      send({...command,amount:999999,tip:999999});
      if(npc)assert.equal(residentStatus(state,city,serial,ctx.now).cash,before.cash-offer.tip);
      assert.throws(()=>send(command)); // Duplicate tap cannot skip ahead or pay twice.
      from=point;
    }
    assert.equal(state.job,null);
    assert.deepEqual(state.delivered,offer.role?{city,accepted:clock,at:ctx.now}:undefined);
    assert.equal(payments.length,1);
    assert.equal(payments[0].amount,offer.pay+extra);
    orders++;
  }
}
{
  const {state,ctx,send,target,payments}=scenario("seoul");
  assert.throws(()=>send({type:"jobAccept",id:"fishbun"}));
  const offer=localJobs.seoul[0],accept={type:"jobAccept",id:offer.id};
  send(accept);
  const first=target().command;
  ctx.position=target();
  ctx.city="pohang";
  assert.equal(jobTarget(state,ctx.city,ctx.now),null);
  assert.throws(()=>send(first),/도시/);
  ctx.city="seoul";
  send(first);
  ctx.position=target();
  ctx.now=state.job.ready-1;
  assert.throws(()=>send({type:"jobStep",...state.job}),/잠시/);
  ctx.now=clock+offer.seconds*1000+1;
  send(target().command);
  assert.equal(payments[0].amount,offer.pay); // Delivered within deadline but without a tip.
  send(accept);
  send({...target().command,type:"jobCancel"});
  assert.equal(target(),null);
  assert.equal(state.delivered.accepted,clock);
  send(accept);
  const cmd=target().command;
  ctx.now=state.job.until;
  assert.equal(target(),null);
  assert.throws(()=>send(cmd),/제한 시간/);
  send(accept); // An expired contract never blocks new work.
  ctx.position=target();
  send(target().command);
  ctx.now=state.job.ready;
  ctx.position=target();
  const serial=state.job.serial;
  state.residentPockets={seoul:{[serial]:[residentStatus(state,"seoul",serial,ctx.now).shift,0]}};
  send(target().command);
  assert.equal(payments.length,2);
  assert.equal(payments.at(-1).amount,offer.pay); // No unbacked tips.
}
console.log(orders,"walkable contracts passed, including NPC tips, retries, reversals, expiry and server distance checks.");
