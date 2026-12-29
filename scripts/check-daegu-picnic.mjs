import assert from "node:assert/strict";
import * as T from "three";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {economyRequest} from "../server/economy.mjs";
import {visitCounters} from "../public/daegu-food.js";
import {counters} from "../public/daegu-counters.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {hill} from "../public/daegu-river.js";
import {picnicBlanketFits,picnicChairs} from "../public/picnic-data.js";
import {makePicnicWorld} from "../public/picnic-world.js";

import {plaza,arc} from "../public/daegu-river.js";
const lawn=daeguPoint(plaza.find(p=>p.name==="강변 피크닉 잔디밭")),shop=counters.find(p=>p.name==="강변 치맥");
assert(shop.stock.includes("friedChicken")&&shop.stock.includes("cannedBeer"));
assert(daeguWalkable(localDaegu(shop)));
assert(picnicBlanketFits(lawn));
for(const [x,z] of [[-11511,3338],[-11559,3366],[-11570,3302],[-11590,3380],[-11566,3366],[-11576,3284]])assert(!picnicBlanketFits(daeguPoint({x,z})));
for(let x=-11593;x<=-11563;x+=2)for(let z=3252;z<=3378;z+=3){
  const point=daeguPoint({x,z});
  if(!picnicBlanketFits(point))continue;
  for(const q of [point,...picnicChairs(point)]){
    const p=localDaegu(q);assert(daeguWalkable(p));assert.equal(hill(p.x,p.z),0);
    assert(Math.abs(surfaceAt(p.x,p.z)-arc.grade)<.06);
  }
}
const token=()=>crypto.randomUUID().replaceAll("-","");
const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
const host={id:token(),key:token()},friend={id:token(),key:token()};
const view={pan:0,tilt:0,zoom:0},avatar={...lawn,heading:90};
const post=async(path,body,status=200)=>{
  const reply=await api(new Request("http://localhost/api/"+path,{method:"POST",body:JSON.stringify(body)}),{DB:db});
  const data=await reply.json();assert.equal(reply.status,status,JSON.stringify(data));return data;
};
try{
  await initializeDatabase(client);
  await getRoomWeather(db,Date.now(),async()=>new Response(null,{status:503}));
  const {room,code}=await post("rooms",{...host,view,avatar:{x:shop.x,y:shop.y,heading:90},action:"create",nickname:"도시락"});
  await post("rooms",{...friend,view,avatar,action:"join",code,nickname:"강바람"});
  const secret=token();let revision=0;
  for(const cmd of [{type:"read"},...["friedChicken","cannedBeer"].map(kind=>({type:"buy",kind,qty:1}))]){
    const response=await economyRequest(db,{room,...host,economy:{request:token(),secret,revision,cmd}},Date.now());
    const data=await response.json();assert(!data.error,data.error);revision=data.revision;
  }
  let branch;
  visitCounters(p=>{if(!branch&&p.name==="노을떡볶이")branch=p;});
  assert(branch);
  const shopper={id:token(),key:token()},shopSecret=token();
  await post("rooms",{...shopper,view,avatar:{x:branch.x,y:branch.y,heading:0},action:"join",code,nickname:"포장"});
  let rev=0;
  for(const cmd of [{type:"read"},{type:"buy",kind:"spicyRice",qty:1},{type:"buy",kind:"flatMandu",qty:1}]){
    const r=await economyRequest(db,{room,...shopper,economy:{request:token(),secret:shopSecret,revision:rev,cmd}},Date.now());
    const d=await r.json();assert(!d.error,d.error);rev=d.revision;
  }
  const open=(p,id=token())=>({...p,action:"open",id});
  const sync=(who,p,picnic,expected=200)=>post("room",{room,...who,avatar:p,view,picnic},expected);
  await sync(host,avatar,open(daeguPoint({x:-11510,z:3338})),400);
  const mat=token();
  const result=await sync(host,avatar,open(lawn,mat));assert.equal(result.picnicResult,"accepted");
  assert.equal((await sync(friend,avatar,open(lawn))).picnicResult,"unavailable");
  const [a,b]=picnicChairs(lawn);
  const seated={...a,groundSit:true,item:{kind:"friedChicken",remaining:4,started:0},
    secondItem:{kind:"cannedBeer",remaining:3,started:0}};
  for(const slot of ["item","secondItem"]){
    const res=await sync(host,seated,{id:token(),action:"place",mat,slot,kind:seated[slot].kind});
    assert.equal(res.picnicResult,"accepted");
    Object.assign(seated,res.walkers.find(p=>p.id===host.id).avatar);
  }
  const {picnics}=await sync(friend,{...b,groundSit:true});
  assert.deepEqual(picnics[0].items.map(p=>p.kind).sort(),["cannedBeer","friedChicken"]);
  const {picnicResult}=await sync(friend,{...b,groundSit:true},{id:token(),action:"take",mat,item:picnics[0].items[0].id});
  assert.equal(picnicResult,"accepted");

  globalThis.document={createElement:()=>({getContext:()=>null})};
  const scene=new T.Group(),floor=()=>arc.grade+.005;
  const world=makePicnicWorld(T,scene,{wx:x=>x-50000,wz:y=>y-40000},floor,()=>()=>{});
  world.update(lawn,picnics);
  const rug=scene.getObjectByName("잔디밭 피크닉 돗자리");
  assert(rug.position.y<arc.grade+.06&&rug.position.y>floor());
  for(const p of [a,b])assert(Math.abs(world.chairAt(p).top-floor()-.445)<1e-6);
  assert.equal(rug.children.filter(m=>m.name==="강변 접이식 의자").length,2);
  world.update(lawn,[]);assert(!scene.children.length&&!world.chairAt(b));
  console.log("Gangjeong picnic passed: walking area, purchases, two players, food sharing, two seats and",arc.grade,"m elevation.");
}finally{client.close();}
