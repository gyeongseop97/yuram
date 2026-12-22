import assert from "node:assert/strict";
import {daeguWalkable} from "../public/daegu-layout.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {arc,arcDoor,plaza,boulevard,riverHire,riverPosition} from "../public/daegu-river.js";
import {createRiver,alignRiver} from "../public/daegu-river-client.js";

for(const p of [...plaza,...boulevard])assert.ok(daeguWalkable(p),p.name);
assert.equal(daeguWalkable(arc),false);
const players=new Map();
const make=(id,point=riverHire)=>{
  const me={...daeguPoint(point),id},people=new Map(),actions={};
  const hook=()=>{};
  const v=createRiver({me,people,gameTime:()=>1000,session:()=>({id}),ready:()=>!me.daeguRide,runBlend:()=>0,viewYaw:()=>0,
    focusGame:hook,look:hook,wakeSync:hook,toast:hook,turnView:hook,resetInput:hook,economy:{buy:kind=>me.drink=kind}},
    (key,press)=>{const a=actions[key]={press};return name=>a.name=name;},()=>({x:1,y:0}));
  const actor={me,people,tick:(go=false)=>v.tick(1016,.04,new Set(go?["w"]:[]),[0,0]),update:()=>v.update(true),
    choose:(extra=false)=>{v.update(true);const a=actions[extra?"river-extra":"river"];assert.ok(a.name);a.press();},actions};
  for(const p of players.values()){
    p.people.set(id,{id,avatar:me,position:me});
    people.set(p.me.id,{id:p.me.id,avatar:p.me,position:p.me});
  }
  players.set(id,actor);
  return actor;
};
const d=make("a"),b=make("b"),c=make("c"),e=make("d"),extra=make("e");
for(const p of [d,b,c,e])p.choose();
const riders=[d,b,c,e].map(p=>p.me);
assert.deepEqual(riders.map(p=>p.daeguRide.seat),[0,1,2,3]);
assert.equal(new Set(riders.map(p=>JSON.stringify(riverPosition(p,p.daeguRide)))).size,4);
extra.update();assert.equal(extra.actions.river.name,"전동 카트 타기");
for(let j=0;j<15;j++)d.tick(true);
b.tick();assert.equal(b.me.y,d.me.y);
const drawn={...c.me};alignRiver(drawn,id=>players.get(id).me);assert.equal(drawn.y,d.me.y);
d.choose();b.tick();assert.equal(b.me.daeguRide,undefined);
players.clear();
const front=make("f"),rear=make("g");
front.choose(true);rear.choose();assert.equal(rear.me.daeguRide.seat,1);
rear.tick(true);front.tick();assert.ok(Math.hypot(front.me.vx,front.me.vy)>.1);
for(let i=0;i<2200;i++)front.tick(true);
assert.ok(daeguWalkable(localDaegu(front.me)));
const visitor=make("h",arcDoor);
visitor.choose();assert.equal(visitor.me.daeguRide.kind,"arc");
for(let i=0;i<75;i++)visitor.tick();
visitor.choose();assert.equal(visitor.me.drink,"coffee");
visitor.choose(true);assert.equal(visitor.me.daeguRide,undefined);assert.ok(daeguWalkable(localDaegu(visitor.me)));
console.log("Gangjeong plaza, 4 seats, shared tandem power, alignment, roof, coffee and exit passed");
