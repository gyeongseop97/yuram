import assert from "node:assert/strict";
import {STALL_SITES,STALL_COST,SHOP_COST,UNIT_COST,applyStall,settleResidents,staffSerial,
  residentProfile,residentStatus,residentSnack,payTip} from "../public/economy-residents.js";
import {localJobs,applyJob,jobTarget} from "../public/economy-jobs.js";
import {createResidentLife,setResidentEconomy} from "../public/resident-life.js";
import {walkable} from "../public/layout.js";
import {coastWalkable as coastal} from "../public/coast-region.js";
import {coastWalkable as historic} from "../public/gyeongju-region.js";

const base=1_800_000_000_000;
import {coastWalkable as daegu} from "../public/daegu-region.js";
const canStand={daegu,seoul:walkable,pohang:coastal,gyeongju:historic};
function session(city,cash=250000){
  const state={cash,stalls:{},residentSince:base};
  const ctx={city,now:base,credit:n=>{state.cash+=n;},debit:n=>{
    if(state.cash<n)throw Error("insufficient");
    state.cash-=n;
  }};
  const tick=now=>{ctx.now=now;settleResidents(state,ctx);};
  const send=(type,cmd={})=>{tick(ctx.now);return applyStall(state,{type,...cmd},ctx);};
  return {ctx,state,tick,send};
}

let population=0;
for(const [city,site] of Object.entries(STALL_SITES)){
  const graph=(await import("../public/"+city+"-resident-streets.js")).default;
  assert.equal(graph.homes.length,site.count);
  const names=new Set(),roles=new Set(),s=session(city);
  for(let i=0;i<site.count;i++){
    const status=t=>residentStatus(s.state,city,i,t);
    const first=status(base);names.add(first.name);roles.add(first.job);
    assert.equal(first.id,"resident-"+city+"-"+i);
    let balance=first.cash,meals=0,earnings=0;
    for(let n=1;n<=4;n++){
      const t=base+n*60000,p=status(t);
      assert.equal(p.cash,balance+p.change);balance=p.cash;
      if(p.change>0){assert.equal(p.change,p.wage);earnings++;}
      if(residentSnack(s.state,city,p,p.at))meals++;
    }
    assert.equal(earnings,1);
    assert.equal(meals,1);
    assert.equal(balance,first.cash+800);
    // With a full pocket only this shift's spendable pay is listed.
    const later=base+24000000;
    assert.equal(status(later+60000).cash-status(later).cash,status(later+60000).change);
    population++;
  }
  assert.equal(names.size,site.count);assert.equal(roles.size,site.jobs.length);
  const poor=session(city,STALL_COST-1);
  assert.throws(()=>poor.send("stallOpen"));assert.deepEqual(poor.state.stalls,{});
  assert.throws(()=>s.send("stallServe"));
  s.send("stallOpen");assert.throws(()=>s.send("stallOpen"));
  const {state,ctx,tick,send}=s,stall=state.stalls[city],order=stall.order;
  const before=residentStatus(state,city,order.serial,base);
  const stand=createResidentLife(graph,"stall",city);
  setResidentEconomy(state);
  const view=t=>stand.visible(t,site,null,[],7,()=>null);
  for(let i=0;i<=24;i++){
    const buyer=view(base+i*100)[0];
    assert.equal(buyer.id,before.id);
    assert.ok(canStand[city](buyer.x,buyer.y),city+" shop approach");
  }
  assert.equal(view(base+2500)[0].gesture?.kind,"wave");
  assert.equal(state.cash,250000-STALL_COST);
  assert.equal(stall.stock,6);
  assert.throws(()=>send("stallPrice",{price:-100}));
  assert.throws(()=>send("stallPrice",{price:"1800"}));
  assert.equal(payTip(state,city,order.serial,-1,base),false);
  assert.equal(payTip(state,city,order.serial,5001,base),false);
  assert.equal(payTip(state,city,order.serial,Math.min(5000,before.available-order.price-order.tip+1),base),false);
  assert.equal(residentStatus(state,city,order.serial,base).cash,before.cash);
  send("stallPrice",{price:2500});assert.equal(order.price,1800);
  assert.throws(()=>send("stallServe",{order:order.at}),/다가가/);
  ctx.position={x:site.x+5.1,y:site.y};
  assert.throws(()=>send("stallServe",{order:order.at,x:site.x,y:site.y}),/다가가/);
  ctx.position={x:site.x,y:site.y+5};
  assert.throws(()=>send("stallServe",{order:order.at-1}));
  send("stallServe",{order:order.at});
  assert.throws(()=>send("stallServe",{order:order.at}));
  assert.equal(stall.stock,5);assert.equal(stall.sold,1);
  const sold=view(base+3000);
  assert.equal(sold[0].item?.kind,site.kind);
  assert.equal(sold.filter(p=>p.id===before.id).length,1);
  assert.ok(view(base+7500)[0].stepping);
  setResidentEconomy(null);
  assert.equal(state.cash,250000-STALL_COST+order.price+order.tip);
  assert.equal(residentStatus(state,city,order.serial,base).cash,before.cash-order.price-order.tip);
  assert.equal(residentStatus(state,city,order.serial,base).change,-order.price-order.tip);
  assert.equal(residentSnack(state,city,before,base).kind,site.kind);
  ctx.position=null;
  tick(stall.next);assert.equal(stall.order.price,2500);
  send("stallToggle");const frozen=structuredClone(stall);
  tick(ctx.now+600000);assert.deepEqual(stall,frozen);
  send("stallToggle");assert.ok(stall.order.until>ctx.now);
  const employee=staffSerial(city),check=()=>residentStatus(state,city,employee,stall.order.until);
  const salary=check().cash;
  tick(stall.order.until);
  assert.equal(residentStatus(state,city,employee,ctx.now).cash,salary+250);
  assert.equal(residentStatus(state,city,employee,ctx.now).change,250);
  send("stallUpgrade");assert.throws(()=>send("stallUpgrade"));
  assert.ok(stall.shop);
  const old=state.cash,n=28-stall.stock;
  while(stall.stock<28)send("stallStock");
  assert.equal(state.cash,old-n*UNIT_COST);
  assert.throws(()=>send("stallStock"));
  const changedAt=ctx.now;
  tick(changedAt+1e12);assert.equal(stall.stock,0);assert.equal(stall.order,null);
  assert.equal(stall.sold,30);assert.equal(stall.history.length,5);
  assert.equal(state.cash,250000-STALL_COST-SHOP_COST-n*UNIT_COST+stall.revenue-stall.wages);
  const replay=structuredClone(state);tick(ctx.now);assert.deepEqual(state,replay);
  send("stallStock");assert.equal(stall.stock,6);assert.equal(stall.order.at,ctx.now);

  const a=session(city),b=session(city);
  a.send("stallOpen");b.send("stallOpen");
  for(let i=0;i<=600;i++)a.tick(base+i*1000);
  b.tick(base+600000);assert.deepEqual(a.state,b.state);

  // Each customer is an existing local, including when only one NPC can render.
  for(const offer of localJobs[city].filter(o=>o.role)){
    const {state,ctx}=session(city);
    const life=createResidentLife(graph,"resident-economy",city);
    applyJob(state,{type:"jobAccept",id:offer.id},ctx);
    const pickup=jobTarget(state,city,base);
    ctx.position=pickup;applyJob(state,pickup.command,ctx);
    const dest=jobTarget(state,city,state.job.ready);
    setResidentEconomy(state);
    const visible=(clock,limit=1)=>life.visible(clock,dest,null,[],limit,()=>null);
    const approach=visible(base);
    assert.equal(approach.length,1);
    assert.equal(approach[0].id,dest.residentId);
    assert.equal(approach[0].nickname,dest.npc);
    assert.ok(approach[0].stepping);
    for(let i=1;i<=25;i++){
      const p=visible(base+100*i)[0];
      assert.ok(canStand[city](p.x,p.y),offer.id+" approach");
    }
    const waiting=visible(base+2700,14);
    assert.equal(waiting.filter(p=>p.id===dest.residentId).length,1);
    assert.equal(waiting[0].gesture?.kind,"wave");
    ctx.position=dest;ctx.now=Math.max(base+3000,state.job.ready);
    applyJob(state,dest.command,ctx);
    setResidentEconomy(state);
    assert.ok(visible(ctx.now+50)[0].item);
    assert.ok(visible(ctx.now+7000)[0].stepping);
    assert.ok(!visible(ctx.now+9000).some(p=>p.nickname===dest.npc));
    setResidentEconomy(null);
  }
}
console.log(population,"individual resident budgets, delivery approaches, commissioned and manual sales, offline settlement and shops passed.");
