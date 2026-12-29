import {doors,signNames} from "./daegu-shop-index.js";
import {menus} from "./daegu-food.js";
import {shopPrice} from "./economy.js";
import {catalog} from "./fashion.js";
import {residentAppearance} from "./resident-appearance.js";
import {footwayLink as lineOpen} from "./daegu-footpaths.js";
import {nearDongs,stalls} from "./dongseong-market.js";
import {daeguPoint} from "./region-coordinates.js";

const rad=Math.PI/180;
const dist=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const angle=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)/rad;
const mix=(a,b,t)=>a+(b-a)*t;
const between=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)});
const choose=(seed,n)=>((Math.imul(seed^(seed>>>16),2654435761)>>>0)%n);
const fashion=/^(MEWU|R.O.ME|NO:AM|D:CORE|MELIQUE|S:38|나비색|송이옷방|오월양품)$/;
const accessory=/소품|잡화|가방|액세서리/;
const drinks=new Set(["beer","highball","makgeolli"]);
function goods(name){
 if(menus[name])return menus[name].map(id=>({id,price:shopPrice(id),action:drinks.has(id)?"drink":"eat"})).filter(i=>i.price);
 const slots=fashion.test(name)?["outfit","outer","pants"]:accessory.test(name)?["back","headwear"]:name==="소담슈즈"?["shoes"]:[];
 return catalog.filter(i=>i.price&&slots.includes(i.slot)).map(i=>({...i,action:"shop"}));
}

// Select two different storefronts that can be reached on foot.
function reachable(a,shops){
 const near=shops.filter(b=>dist(a,b)>22&&dist(a,b)<26**2).sort((b,c)=>dist(a,b)-dist(a,c));
 const options=[];
 for(const b of near){
   if(lineOpen(a,b))options.push(b);
   if(options.length>=4)break;
 }
 return options;
}
function visitor(a,options,n){
 const period=82000+choose(n+7,19000);
 return {id:"outing-"+n,...residentAppearance(n+75),a,options,n,period,offset:choose(n+1347,period)};
}

// A visit is reproducible from shared time, even after leaving the district.
// Build only reachable shop pairs, never route the pedestrians through walls.
export function outingPlan(){
 const shops=[],walkers=[];
 function shop(x,z,name,heading){
   if(!nearDongs(x,z))return;
   const stock=goods(name);
   if(stock.length)shops.push({x,z,name,stock,heading});
 }
 for(const s of stalls)shop(s.x+1.47*Math.sin(s.yaw),s.z+1.47*Math.cos(s.yaw),s.name,-s.yaw/rad);
 for(const [u,v,i,yaw] of doors)shop(u/10,v/10,signNames[i],yaw+180);
 for(const a of shops){
   const options=reachable(a,shops);
   if(options.length)walkers.push(visitor(a,options,walkers.length));
 }
 return walkers;
}
// Reuse those choices at mapped businesses outside the market. Only
// the blocks visible from the current street need route checks.
let districts;
const block=(x,z)=>Math.floor(x/72)*2048+Math.floor(z/72);
function cityDoors(){
 const grid=new Map(),stock=signNames.map(goods);
 for(const [index,[u,v,i,yaw]] of doors.entries()){
   const x=u/10,z=v/10;
   if(nearDongs(x,z)||!stock[i].length)continue;
   const key=block(x,z);
   if(!grid.has(key))grid.set(key,[]);
   grid.get(key).push({x,z,name:signNames[i],stock:stock[i],heading:yaw+180,index});
 }
 return grid;
}
export function districtShoppers(p,clock,range){
 districts??=cityDoors();
 const result=[],key=block(p.x,p.z);
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const k=key+a*2048+b;
   for(const door of districts.get(k)??[]){
     if(dist(p,door)>range*range)continue;
     if(door.walker===undefined){
       const nearby=[];
       for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
         const group=districts.get(k+i*2048+j);if(group)nearby.push(...group);
       }
       const options=reachable(door,nearby);
       door.walker=options.length?visitor(door,options,10000+door.index):null;
     }
     if(door.walker)result.push(shopper(door.walker,clock));
   }
 }
 return result;
}
function visit(q,round){
 const {a,options,n,period}=q,seed=round*71+n*317;
 const balance=3100+choose(seed+48,6900);
 let cash=balance;
 // Hunger, a taste for fashion or a night out, then price and proximity.
 const wish=["shop","drink","eat","eat"][choose(seed+9,4)];
 function buy(store,skip){
   const stock=store.stock.filter(i=>i.price<=cash&&i.id!==skip);
   const preferred=stock.filter(i=>i.action===wish);
   const list=preferred.length?preferred:stock;
   const item=list[choose(seed+cash,list.length)];
   if(item)cash-=item.price;
   return {store,item,cash};
 }
 const first=buy(a);
 const destinations=options.filter(b=>b.stock.some(i=>i.action===wish&&i.price<=cash));
 const list=destinations.length?destinations:options;
 const b=list[choose(seed+45,list.length)],second=buy(b,first.item?.id);
 const travel=Math.sqrt(dist(a,b))/(1.07+choose(seed,35)*.01)*1000;
 return {first,second,b,balance,round,travel,rest:(period-2*travel)/2};
}
export function shopper(q,clock){
 const round=Math.floor((clock+q.offset)/q.period);
 if(q.visit?.round!==round){
   q.previousDoor=q.visit?.round===round-1?q.visit.b:visit(q,round-1).b;
   q.visit=visit(q,round);
 }
 const {first,second,b,balance,travel,rest}=q.visit;
 const elapsed=(clock+q.offset)%q.period,away=elapsed>=q.period/2;
 const t=elapsed-(away?q.period/2:0),sale=away?second:first;
 const {store,item}=sale,to=away?q.a:b,age=t-3500,paid=age>=0&&!!item;
 const walking=t>=rest,progress=walking?(t-rest)/travel:0;
 const p=between(store,to,progress),turn=Math.min(1,Math.max(0,(t-rest+800)/800));
 const before=away?first.cash:balance;
 const actor={id:q.id,character:q.character,coat:q.coat,look:q.look,...daeguPoint(p),
   heading:store.heading+((angle(store,to)-store.heading+900)%360-180)*turn,stepping:walking,
   action:paid?item.action:"browse",store:store.name,cash:paid?sale.cash:before,budget:balance};
 if(t<700){
   const origin=away?q.a:q.previousDoor;
   if(origin){
     const incoming=angle(origin,store);
     actor.heading=incoming+((store.heading-incoming+900)%360-180)*t/700;
   }
 }
 const apply=(order,since)=>{
   const i=order.item;
   if(!i)return;
   if(i.slot)actor.look={...actor.look,[i.slot]:i.id};
   else if(since<18000)actor.item={kind:i.id,remaining:2,started:clock-since%6000};
   if(i.action==="drink"&&since<41000){
     actor.blushLevel=actor.alcoholGlasses=2;
     actor.blushUntil=clock+41000-since;
     if(walking)actor.heading+=Math.sin(clock*.004)*8;
   }
 };
 if(away)apply(first,elapsed-3500);
 if(paid){
   apply(sale,age);
   actor.purchase=item.id;
   if(age<2250&&item.slot)actor.gesture={kind:"peace",at:clock-age};
   if(age<2400)actor.chat={id:q.id+":"+round+away,at:clock-age,text:item.slot?"잘 어울려?":item.action==="drink"?"시원하다!":"잘 먹을게요!"};
 }
 return actor;
}

// Share a lane, stop face to face, then continue together or part ways.
export function pairPlan(routes){
 const pairs=[];
 for(const r of routes){
   if(r.len<10||r.phase>.19)continue;
   const point=(d,u)=>({x:r.x-50000+r.dx*d-r.dz*u,z:r.y-40000+r.dz*d+r.dx*u});
   if(![-.54,.54].every(u=>lineOpen(point(0,u),point(r.len,u))))continue;
   const n=pairs.length;
   pairs.push({point,n,len:r.len,heading:r.heading,period:Math.round(2*r.len/1.19*1000)+8400,
     people:[0,1].map(i=>({id:"duo-"+n+"-"+i,...residentAppearance(2*n+i+36)}))});
 }
 return pairs;
}
export function encounter(pair,clock){
 const {people,n,len,heading,period,point}=pair,elapsed=clock+n*16217;
 const round=Math.floor(elapsed/period),t=elapsed%period,half=(period-8400)/2;
 const age=t-half,stop=age>=0&&age<8400,back=age>=8400;
 const fight=choose(n*997+round,11)===0;
 const walk=stop?1:back?(period-t)/half:t/half;
 const type=fight?"quarrel":"date";
 return people.map((person,i)=>{
   const side=i?1:-1,fromEnd=n%7===1&&i===1;
   const d=(fromEnd?1:0)*len+(fromEnd?-1:1)*len*.5*walk;
   const hit=age-(i?4510:3230),swing=fight&&stop&&hit>=0&&hit<1900;
   const recoil=fight&&stop?Math.max(0,1-Math.abs(age-(i?3780:5040))/410)*.24:0;
   const p=point(d,side*(.54+recoil));
   const a={...person,...daeguPoint(p),action:type,stepping:!stop,
     heading:heading+(stop?-side*90:back!==fromEnd?180:0)};
   if(stop){
     const start=fight?(i?4510:3230):(i?3270:1300);
     if(swing||!fight&&age>=start&&age<start+2450)a.gesture={kind:fight?"punch":i?"peace":"heart",at:clock-age+start};
     const since=age-(i?2600:0);
     if(since>=0&&since<2400)a.chat={id:a.id+"-"+round,at:clock-since,
       text:(fight?["앞 좀 보고 다녀요!","먼저 밀었잖아요!"]:n%2?["우리 사진 찍을까?","좋아!"]:["다음엔 어디 갈까?","커피 마시러 가자!"])[i]};
   }
   return a;
 });
}