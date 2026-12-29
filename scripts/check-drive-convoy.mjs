import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {createDriveClub} from "../public/drive-club.js";
import {createCarClient} from "../public/daegu-car-client.js";
import {receivePeople,smoothPeople} from "../public/people.js";
import {registerDaegu} from "../public/daegu-region.js";
import {carRentals} from "../public/daegu-car.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {westParking} from "../public/daegu-west-service.js";
import {contextKeyPages} from "../public/context-action-keys.js";
import {contract} from "../public/drive-contracts.js";
registerDaegu();

// Minimal HTML/SVG host; the actual club, car controller, key assignment,
// remote movement smoothing and HTTP room handlers all run unmodified.
class Node{
  children=[];dataset={};style={setProperty(){}};attrs={};
  constructor(tag){this.tag=tag;}
  setAttribute(k,v){this.attrs[k]=v;}
  removeAttribute(k){delete this.attrs[k];}
  replaceChildren(){this.children=[];}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  after(node){this.parent.append(node);}
  remove(){this.parent.children=this.parent.children.filter(p=>p!==this);}
  get lastChild(){return this.children.at(-1);}
  get firstChild(){return this.children[0];}
  set innerHTML(v){if(this.tag==="g")this.append(...["circle","path","text"].map(t=>new Node(t)));}
  *all(){yield this;for(const n of this.children)yield* n.all();}
  showModal(){this.open=true;}
  close(){this.open=false;}
}
const token=()=>crypto.randomUUID().replaceAll("-","");
const view={pan:0,tilt:0,zoom:0},noop=()=>{};
const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
let room,code,time=Date.now();
async function request(path,body,expected=200){
  const r=await api(new Request("http://localhost/api/"+path,{method:"POST",body:JSON.stringify(body)}),{DB:db});
  const result=await r.json();assert.equal(r.status,expected,result.error);return result;
}
async function traveler(n,lot){
  const info={id:token(),key:token()},me={...lot.access,heading:lot.heading},people=new Map(),routes=[];
  const joined=await request("rooms",{...info,avatar:me,nickname:"운전자"+n,view,code,action:code?"join":"create"});
  room=joined.room;code=joined.code;
  const root=new Node("body");
  for(const id of ["work-tracker","world","mini-world","context-actions","car-extras"])root.append(Object.assign(new Node("div"),{id}));
  const $=id=>[...root.all()].find(b=>b.id===id);
  const host={getElementById:$,createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),addEventListener:noop,
    querySelector:()=>$("drive-club")?.open?$("drive-club"):null};
  const activate=()=>{globalThis.document=host;};
  activate();
  const refresh=async()=>{
    const r=await request("room",{room,...info,avatar:me,view});
    receivePeople(people,r.walkers,info.id,r.serverTime);
    // The first frame absorbs a packet into interpolation error. Subsequent
    // display frames follow that correction even without another snapshot.
    for(let frame=0;frame<8;frame++)smoothPeople(people,.016,r.serverTime+16*frame);
  };
  const hooks={me,people,selfId:()=>info.id,session:()=>info,gameTime:()=>time,resetInput:noop,toast:noop,focusGame:noop,wakeSync:noop};
  const car=createCarClient({...hooks,available:()=>!me.daeguRide,turnView:noop,look:noop,cancelTravel:noop});
  host.body=root;
  const secret=token();
  let wallet,pending=null,revision=0,mark;
  async function send(cmd){
    const r=await request("room",{...info,room,economy:{secret,request:token(),cmd,revision}});
    assert.equal(r.error,undefined);
    wallet=r.state;revision=r.revision;
    return true;
  }
  const control=createDriveClub({...hooks,daeguCar:car,economy:{state:()=>wallet,send:cmd=>pending=send(cmd)},
    route:()=>mark,navigate:p=>routes.push(p)});
  await send({type:"read"});
  function tick(){
    activate();time+=200;
    car.update(true);
    control.update(true,time);
    control.pins(false,{units:2},147);
  }
  async function click(text,index=0){
    activate();
    const b=$(text)??[...root.all()].filter(a=>a.tag==="button"&&(a.textContent??"").startsWith(text)).at(index);
    assert(b&&!b.hidden&&!b.disabled,text+" unavailable");
    pending=null;
    await b.onclick();
    if(pending)await pending;
    tick();
  }
  tick();
  return {me,info,people,refresh,click,tick,routes,$,car,wallet:()=>wallet,setMark:p=>{mark=p;},root};
}

try{
  await initializeDatabase(client);
  await getRoomWeather(db,Date.now(),async()=>new Response(null,{status:503}));
  const lot=carRentals.find(l=>l.place==="seomun");
  const leader=await traveler(0,lot),team=[];
  await leader.click("daegu-garage");
  await leader.click("차량 구입");
  assert.equal(leader.wallet().garage.sedan.model,"sedan");
  await leader.click("차고에서 꺼내기");
  assert.equal(leader.me.parkedCar.model,"sedan");
  await leader.click("daegu-car");
  assert(leader.car.driving());
  const target={...daeguPoint(westParking),name:westParking.name};
  leader.setMark(target);
  await leader.click("운전 수첩");
  await leader.click("동호회 만들기");
  await leader.click("공유 ·");
  assert.equal(leader.routes.at(-1).exact,true);
  await leader.refresh();
  for(let i=1;i<=5;i++){
    const peer=await traveler(i,carRentals[i]);
    await peer.refresh();
    assert.equal(peer.people.get(leader.info.id).avatar.autoStyle.model,"sedan");
    await peer.click("daegu-garage");await peer.click("동호회");await peer.click("참가");
    assert.equal(peer.routes.length,1);
    assert.deepEqual(peer.routes[0],leader.routes[0]);
    await peer.refresh();team.push(peer);
  }
  const other=await traveler(6,carRentals[6]);
  await leader.refresh();leader.tick();
  assert.equal(leader.$("world").children.length,5);
  assert.equal(leader.$("mini-world").children.length,5);
  const a=team[0];
  await a.refresh();a.tick();
  assert.equal(a.$("world").children.length,5);
  const pin=a.$("world").children.find(g=>g.lastChild.textContent.includes("★"));
  assert(pin.lastChild.textContent.includes("운전자0"));
  const before=pin.attrs.transform;
  for(let i=0;i<75;i++)leader.car.tick(time+=16,1/60,new Set(["w"]),[0,0]);
  await leader.refresh();await a.refresh();a.tick();
  assert.notEqual(pin.attrs.transform,before);
  assert.equal(a.routes.length,1);
  await other.refresh();other.tick();assert.equal(other.$("world").children.length,0);
  leader.car.setBrake(true);
  for(let i=0;i<90;i++)leader.car.tick(time+=16,1/60,new Set(),[0,0]);
  leader.car.setBrake(false);
  const second={x:50412.385,y:40065.235,name:"두 번째 목적지"};
  leader.setMark(second);
  await leader.click("운전 수첩");await leader.click("공유 ·");await leader.refresh();
  await a.refresh();a.tick();assert.equal(a.routes.length,2);
  assert.deepEqual(a.routes[1],{...second,exact:true,sent:leader.me.convoy.to.sent});
  await leader.click("운전 수첩");await leader.click("자유 레이스");
  const start=leader.me.convoy.race.at;
  await leader.refresh();await a.refresh();
  assert.equal(a.people.get(leader.info.id).avatar.convoy.race.at,start);
  leader.tick();
  time=start+6000;
  Object.assign(leader.me,{x:second.x,y:second.y});leader.tick();
  assert.equal(leader.me.convoy.result.at,start);
  await leader.refresh();await a.refresh();
  assert.equal(a.people.get(leader.info.id).avatar.convoy.result.at,start);
  await leader.click("운전 수첩");await leader.click("해산");await leader.refresh();
  await a.refresh();a.tick();
  assert(!a.me.convoy);assert.equal(a.$("world").children.length,0);
  assert.equal(a.$("mini-world").children.length,0);

  const driver=await traveler(7,lot);
  await driver.click("daegu-garage");await driver.click("운전 일거리");
  const controls=[...driver.root.all()].filter(n=>n.textContent==="맡기");
  assert.equal(controls.length,8);
  await driver.click("맡기",-1);
  assert.equal(driver.wallet().driverJob.id,"bus");
  await driver.click("daegu-drive-task");
  assert.equal(driver.me.parkedCar.model,"suv");
  await driver.click("daegu-car");
  assert(driver.car.driving());
  await driver.refresh();
  assert.equal(driver.me.assignedDrive,driver.wallet().driverJob.accepted);
  Object.assign(driver.me,{x:contract("bus").stops[0].x,y:contract("bus").stops[0].y});
  await driver.refresh();driver.tick();
  const keys=contextKeyPages(driver.$("context-actions").children)[0];
  assert.equal(keys.F.id,"daegu-car");assert.equal(keys.R.id,"daegu-drive-task");
  await driver.click("daegu-drive-task");
  assert.equal(driver.wallet().driverJob.step,1);
  assert.equal(driver.routes.at(-1).name,"서문시장역");
  console.log("6-member live convoy, two exact destinations, moving pins, unrelated observer, disband, owned car and shuttle check-in passed.");
}finally{client.close();delete globalThis.document;}
