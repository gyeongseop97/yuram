import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {handleProfileRequest} from "../server/profile-transfer.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {apparel,catalog,checkout,owned} from "../public/fashion.js";
import {LOOK_OPTIONS,LOOK_DEFAULTS,garmentColors} from "../public/look-options.js";
import {HEADWEAR} from "../public/wearable-options.js";
import {HAIR_STYLES} from "../public/avatar-hair.js";
import {shops} from "../public/shopping-street.js";
import {cityOf,initialCash} from "../public/economy.js";

const items=new Map(catalog.map(item=>[item.sku,item]));
assert.equal(items.size,catalog.length);
for(const [slot,category] of Object.entries(apparel)){
  const choices=slot==="headwear"?HEADWEAR:LOOK_OPTIONS[slot];
  assert(choices,slot);
  for(const [id] of category.items)assert(choices.includes(id),slot+"/"+id);
  if(category.color&&slot!=="hair")assert.deepEqual(LOOK_OPTIONS[category.color],garmentColors);
}
for(const key of LOOK_OPTIONS.hair)assert(HAIR_STYLES.includes(key),key);
for(const key of ["straight","slim","wide","jogger"])assert(items.has("pants/"+key));
for(const [city,stores] of Object.entries(shops)){
  for(const kind of ["hair","fashion","furniture"]){
    const shop=stores.find(s=>s.kind===kind);
    assert(shop);assert.equal(cityOf(shop),city);
  }
  for(const item of catalog){
    assert.equal(owned({},item),item.price===0);
    if(!item.price)continue;
    const position=stores.find(s=>s.kind===item.store),state={};
    let charge=0;
    const ctx={city,position,debit:amount=>{charge+=amount;}};
    checkout(state,{skus:[item.sku]},ctx);
    assert.equal(charge,item.price);
    assert(owned(state,item));
    assert.throws(()=>checkout(state,{skus:[item.sku]},ctx));
    assert.equal(charge,item.price);
  }
}

const token=()=>crypto.randomUUID().replaceAll("-","");
const client=createClient({url:"file::memory:"});
const db=adaptDatabase(client);
const view={pan:90,tilt:0,zoom:0};
const context={id:token(),key:token()};
const secret=token(),nickname="해솔",character="woman";
const look={...LOOK_DEFAULTS,hair:"layered",eyes:"round",outfit:"sailor",outer:"cardigan",
  pants:"wide",headwear:"bucket",back:"satchel",shoes:"trainer",keepsake:"none",
  topColor:garmentColors[1],outerColor:garmentColors[2],pantsColor:garmentColors[3],shoesColor:garmentColors[4]};
const basic={hair:"short",eyes:"soft",outfit:"coat"};
async function post(path,body,status=200){
  const request=new Request("https://local.test/api/"+path,{method:"POST",body:JSON.stringify(body)});
  const res=path==="profile"?await handleProfileRequest(request,()=>db):await api(request,{DB:db});
  const data=await res.json();
  assert.equal(res.status,status,JSON.stringify(data));
  return data;
}
const avatar=(site,choices=basic)=>({x:site.x,y:site.y,character,look:choices});
const move=(site,choices,status)=>post("room",{...context,view,avatar:avatar(site,choices)},status);
let revision=0;
async function call(cmd,request=token(),version=revision){
  const reply=await post("room",{...context,economy:{secret,request,revision:version,cmd}});
  revision=reply.revision;
  return reply;
}
const buy=(skus,...args)=>call({type:"fashionBuy",skus,price:1},...args);
async function transfer(source){
  const upload=await post("profile",{action:"create",profile:{nickname,character,look:source},photos:[]});
  const saved=await post("profile",{action:"finish",...upload});assert(saved.ok);
  const restored=await post("profile",{action:"read",code:upload.code});
  assert.equal(restored.profile.nickname,nickname);
  return restored.profile.look;
}
try{
  await initializeDatabase(client);
  await getRoomWeather(db,Date.now(),async()=>new Response(null,{status:503}));
  const fashion=shops.seoul.find(s=>s.kind==="fashion"),hair=shops.seoul.find(s=>s.kind==="hair");
  context.room=(await post("rooms",{action:"create",...context,view,nickname,avatar:avatar(fashion)})).room;
  const initial=await call({type:"read"});
  assert.equal(initial.state.cash,initialCash);
  for(const bad of [null,[],["outfit/nope"],["outfit/tee"],["pants/wide","pants/jogger"],
    ["hair/layered"],["outer/cardigan","hair/curtain"]]){
    const result=await buy(bad);
    assert(result.error);assert.equal(result.state.cash,initialCash);
  }
  await move({...fashion,x:fashion.x+4});
  assert((await buy(["shoes/boot"])).error);
  await move(fashion);
  const skus=["outfit","outer","pants","headwear","back","shoes"].map(k=>k+"/"+look[k]);
  const amount=skus.reduce((sum,id)=>sum+items.get(id).price,0);
  const request=token(),version=revision;
  const first=await buy(skus,request);
  assert(!first.error,first.error);
  assert.deepEqual(first.state.wardrobe,skus);
  assert.equal(first.state.cash,initialCash-amount);
  assert.equal(first.state.history[0].amount,-amount);
  const retry=await buy(skus,request,version);
  assert.deepEqual(retry.state,first.state);
  const duplicate=await buy(["outer/bomber","shoes/trainer"]);
  assert(duplicate.error);assert.deepEqual(duplicate.state.wardrobe,skus);
  await move(hair);
  const haircut=await buy(["hair/layered"]);
  assert(!haircut.error,haircut.error);
  assert.equal(haircut.state.cash,first.state.cash-items.get("hair/layered").price);
  const worn=await move(hair,look);
  assert.deepEqual(worn.walkers.find(p=>p.id===context.id).avatar.look,look);
  for(const k of ["outfit","pants","outer","headwear","back","shoes","hair","pantsColor","topColor","outerColor","shoesColor"])
    await move(hair,{...look,[k]:"unknown"},400);
  await move(shops.pohang.find(s=>s.kind==="fashion"),look);
  const denied=await buy(["outer/bomber"]);
  assert(denied.error);assert.equal(denied.state.cash,haircut.state.cash);
  assert.deepEqual((await call({type:"read"})).state.wardrobe,[...skus,"hair/layered"]);
  assert.deepEqual(await transfer(look),look);
  const legacy=await transfer(basic);
  for(const [k,v] of Object.entries(LOOK_DEFAULTS))assert.equal(legacy[k],v);
  const repaired=await transfer({...look,shoes:"broken",topColor:"#abcdef"});
  assert.equal(repaired.shoes,LOOK_DEFAULTS.shoes);
  assert.equal(repaired.topColor,LOOK_DEFAULTS.topColor);
  console.log("Fashion: regional stores, catalog, wallet authority, retries, look validation and profile round trip passed.");
}finally{client.close();}
