import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {exchangeMotion} from "../server/motion.mjs";
import {createNpcLink} from "../public/npc-link.js";
import {createNpcBumps} from "../public/daegu-npc-bumps.js";
import {npcCode,npcId} from "../public/npc-wire.js";

const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
const time=1795724489000,point={x:50000,y:40000};
try{
 await initializeDatabase(client);
 for(const id of ["a","b","c","d"]){
   const avatar={...point,daeguRide:{kind:"car",model:"sport",...(id==="c"?{driver:"a"}:{})}};
   await client.execute({sql:"INSERT INTO walkers(room,id,updated,avatar,view,player_key) VALUES(?,?,?,?,?,?)",
     args:[id==="d"?"else":"main",id,time,JSON.stringify(avatar),"{}",id+"-key"]});
 }
 let seq=0;
 function send(id,age,extra,key=id+"-key",pos=point,crowdAt,impactStamp){
   const at=time+age;
   return exchangeMotion(db,{room:id==="d"?"else":"main",id,key,motion:{...pos,traffic:true,npcs:true,crowdAt,impactStamp,
     frame:extra?{seq:++seq,at,heading:0,vx:0,vy:0,running:false,blocked:false,car:"sport",...extra}:undefined}},at);
 }
 for(const id of ["motorist-traffic-3059998","duo-7-1","trip-river-friend-90","rail-traveler-0","outing-walk-6790"])
   assert.equal(npcId(npcCode(id)),id);
 const a=createNpcLink(),b=createNpcLink();
 a.reset("a");b.reset("b");
 a.nearby(new Map([["b",{position:point}]]),point);
 b.nearby(new Map([["a",{position:point}]]),point);
 const p={id:"outing-33",x:50000.5,y:39998,heading:90,stepping:true};
 a.sync([{...p,x:50000}],time-500,point);a.sync([p],time,point);
 const first=createNpcBumps(()=>true,a),second=createNpcBumps(()=>false,b);
 first.strike(p,{x:0,z:0,heading:0},{width:2},{x:0,z:-26},time);
 const bumps=a.packet(time),crowd=a.crowd(time);
 await send("c",0,{bumps});
 await send("a",0,{bumps},"wrong");
 await send("a",0,{bumps:[[...bumps[0].slice(0,8),9999]]});
 assert.equal((await send("b",1)).impacts,undefined);
 const own=await send("a",15,{bumps,crowd});
 assert.deepEqual(own.impacts,bumps);a.receive(own,time+35);assert(!a.packet(time+35));
 const guest=await send("b",170);
 assert.deepEqual(guest.impacts,bumps);
 assert.equal((await send("d",172)).impacts,undefined);
 assert.equal((await send("b",172,null,"wrong")).impacts,undefined);
 assert.equal((await send("b",172,null,"b-key",{...point,x:50340})).impacts,undefined);
 b.receive(guest,time+190);
 const list=[];b.sync(list,time+190,point);
 assert.equal(list[0].id,p.id);assert(Math.abs(list[0].x-50000.69)<.001);
 const ack=await send("b",200,null,"b-key",point,b.cursor(),b.impactStamp);
 assert(!ack.crowd&&!ack.impacts);
 const other=[...bumps[0]];other[1]+=220;other[4]*=-1;
 assert.deepEqual((await send("b",220,{bumps:[other]})).impacts,bumps);
 for(const age of [244,490,1000,1450,2180,2520,3300,6240]){
   const now=time+age;
   b.receive(guest,now);
   const u=[{...p}],v=[{...p}];first.update(u,now,point);second.update(v,now,point);
   assert.deepEqual(v,u);
   if(age===490)assert(v[0].tumble.crossed&&v[0].tumble.lift>2);
   if(age===6240)assert(!v[0].evading);
 }
 const late=createNpcLink(),third=createNpcBumps(()=>false,late),missing=[];
 late.receive(await send("b",1400),time+1400);third.update(missing,time+1400,point);
 assert(missing[0].tumble.crossed);late.reset("other");third.update([],time+1410,point);
 assert.equal(third.sample(p,time+1410),p);
 assert.equal((await send("b",6300)).impacts,undefined);
 console.log("Shared crowd, simultaneous strikes, delayed join, recovery and room isolation passed.");
}finally{client.close();}
