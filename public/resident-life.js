import {residentAppearance} from "./resident-appearance.js";
import {dailyRoute,dailyPose,dailyActivity,planMeetups} from "./resident-day.js";
import {hurryInRain} from "./resident-weather.js";
import {passengerService} from "./resident-coach.js";
import {groupTrip} from "./resident-tour.js";
import {taxiGuest} from "./resident-taxi.js";
import {replyToWave} from "./resident-greeting.js";
import {ALCOHOL_DURATION_MS} from "./avatar-gestures.js";
import {residentProfile,residentSnack,STALL_SITES} from "./economy-residents.js";
import {jobTarget} from "./economy-jobs.js";

// Short, walkable approaches ending beside the destination, leaving the
// route endpoint free for the courier. Directions use player-map axes.
const deliveries={
 dagSnack:[1,0,"riceCake"],dagCafe:[-1,0,"icedAmericano"],
 latte:[1,0,"coffee"],crepe:[-1,0,"crepe"],fishbun:[0,1,"bungeoppang"],
 ice:[0,-1,"bingsu"],bread:[0,-1,"hwangnamBread"],lunch:[1,0,"ssambap"]
};

let economy;
export function setResidentEconomy(state){economy=state;}

const period=600;
const tastes=["photo","snack","water","drink","table","wander"];
function generator(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);

// Plan on room time. A late joiner reconstructs just the current outing.
// Residents visit another neighborhood across successive outings. Consecutive
// start and end points agree without replaying earlier days.
function outing(nodes,person,epoch,isPortal){
 const random=generator(person.seed^Math.imul(epoch+1,2654435761));
 // Stable in Korea time even if another visitor joins mid-outing.
 const hour=((epoch*period-person.offset+9*3600)/3600%24+24)%24;
 const commute=hour>=7&&hour<10||hour>=17&&hour<19;
 const lunch=hour>=11.5&&hour<14, evening=hour>=18&&hour<23;
 const shift=person.serial%4;
 const legs=[],trail=[],seen=new Set();
 let at=person.home,time=0,back=0,lastDrink=-Infinity,glasses=0,lastMeal=-Infinity;
 let goalSteps=[],heading=person.seed%360;
 function append(to,seconds,action){
  if(at!==to&&action!=="transfer")heading=Math.atan2(nodes[to][0]-nodes[at][0],nodes[at][1]-nodes[to][1])*180/Math.PI;
  legs.push({a:at,b:to,start:time,end:time+seconds,action,lastDrink,glasses,heading});
  at=to;time+=seconds;
 }
 function stay(){
  const site=nodes[at],kind=site[3];
  const action=kind&&(kind===person.taste||random()<.8)?kind:random()<.35?"rest":"photo";
  const drinks=action==="drink"||action==="table";
  const duration=drinks?20+random()*16:4+random()*13;
  append(at,duration,action);
  if(action==="snack"||action==="table")lastMeal=time;
  if(drinks){const dining=duration-(action==="table"?9:0);glasses=Math.min(8,(time-lastDrink<120?glasses:0)+Math.floor(dining/6));lastDrink=time-dining%6;}
 }
 function move(to){
  const a=nodes[at],b=nodes[to],water=a[3]==="water"||b[3]==="water";
  const running=!water&&random()<.22&&time-lastDrink>120;
  if(isPortal(at,to)){append(to,4,"transfer");return;}
  const surfing=person.board&&(a[4]==="surf"||b[4]==="surf");
  const speed=water?(surfing?3.3:1.18):time-lastDrink<120?.88:running?2.9:1.38;
  append(to,Math.max(.25,distance(a,b)/speed),running?"run":"walk");
 }
 // One day trip spans three outings: go out, spend time there, and return.
 // Bound the travel time and use only traversable edges; the return follows
 // the same connections, including the bus on the station-to-town routes.
 if(!person.visitor){
  const cycle=Math.floor(epoch/4),phase=epoch-cycle*4;
  if(phase!==3){
   if(person.tripCycle!==cycle){
    const draw=generator(person.seed^Math.imul(cycle+1,3266489917));
    const route=[person.home],visited=new Set(route),origin=nodes[person.home];
    let budget=210;
    for(let hop=0;hop<24;hop++){
     const from=route.at(-1),a=nodes[from];let next,cost,best=-Infinity;
     for(const to of a[2]){
      if(visited.has(to))continue;
      const b=nodes[to],fare=isPortal(from,to)?4:Math.max(.25,distance(a,b)/.85);
      if(fare>budget)continue;
      const score=draw()*28+Math.min(45,distance(origin,b)-distance(origin,a))+(b[3]===person.taste?6:0);
      if(score>best){next=to;cost=fare;best=score;}
     }
     if(next==null)break;
     route.push(next);visited.add(next);budget-=cost;
    }
    person.trip=route;person.tripCycle=cycle;
   }
   const route=person.trip;
   if(phase===1||phase===2)at=route.at(-1);
   if(phase===0){stay();for(let i=1;i<route.length;i++)move(route[i]);}
   if(phase===2)for(let i=route.length-2;i>=0;i--)move(route[i]);
  }
 }
 stay();
 // Consider reachable destinations a few junctions ahead. The first path to
 // each site is a checked walking route, including doors and bus transfers.
 function chooseDestination(){
  const queue=[at],parent=new Map([[at,null]]),depth=[0];
  let goal=null,best=-Infinity;
  for(let i=0;i<queue.length&&i<48;i++){
   const here=queue[i];
   if(depth[i]>=5)continue;
   for(const next of nodes[here][2]){
    if(parent.has(next))continue;
    parent.set(next,here);queue.push(next);depth.push(depth[i]+1);
    const kind=nodes[next][3],food=kind==="snack"||kind==="table";
    let score=random()*4+(seen.has(next)?-4:0)+depth[i]*.16;
    if(kind===person.taste)score+=1.7;
    if(person.profile?.hobby==="맛집 탐방"&&food)score+=1.35;
    if(person.profile?.hobby==="사진"&&kind==="photo")score+=1.5;
    if(evening&&person.profile?.personality==="사교적"&&(kind==="table"||kind==="drink"))score+=1.7;
    if(commute&&(kind==="station"||kind==="bus"))score+=shift===3?1:3.3;
    if(lunch&&food)score+=3.6;
    if(evening&&(kind==="table"||kind==="drink"))score+=2.6;
    if(hour<6&&kind==="rest")score+=2;
    if(hour>=10&&hour<17&&kind==="photo"&&shift===3)score+=2;
    if(food)score+=time-lastMeal>150?1.4:-2;
    if(kind==="drink"||kind==="table")score+=time-lastDrink>120?.7:-2.5;
    if(score>best){best=score;goal=next;}
   }
  }
  const steps=[];
  for(let n=goal;n!=null&&n!==at;n=parent.get(n))steps.push(n);
  return steps;
 }
 while(trail.length<36){
  if(!goalSteps.length)goalSteps=chooseDestination();
  if(!goalSteps.length)break;
  const to=goalSteps.pop();
  const cost=isPortal(at,to)?4:Math.max(.25,distance(nodes[at],nodes[to])/.85);
  if(time+2*cost+back+45>period)break;
  trail.push(at);seen.add(at);move(to);back+=cost;
  if(!goalSteps.length||random()<.15)stay();
 }
 while(trail.length)move(trail.pop());
 append(at,period-time,"wait");
 return legs;
}

export function createResidentLife(graph,room,city,route){
 const passengers=passengerService(city,route);
 const portals=new Set(graph.portals.flatMap(([a,b])=>[a*graph.nodes.length+b,b*graph.nodes.length+a]));
 const isPortal=(a,b)=>portals.has(a*graph.nodes.length+b);
 let seed=2166136261;
 for(const char of String(room??""))seed=Math.imul(seed^char.charCodeAt(0),16777619);
 const platforms=graph.nodes.flatMap((n,i)=>n[3]==="station"&&n[2].length?[i]:[]);
 const homes=graph.homes.slice();
 for(let i=0;i<12&&platforms.length;i++)homes.push(platforms[i%platforms.length]);
 const cities=["seoul","pohang","gyeongju","daegu"];
 const people=homes.map((home,i)=>{
  const visitor=i>=graph.homes.length,serial=visitor?i-graph.homes.length:i;
  const random=generator(seed^Math.imul(serial+1,2246822519));
  const n=graph.nodes[home],board=n[4]==="surf"||random()<.38;
  const profile=visitor?null:residentProfile(city,serial);
  return {home,visitor,serial,profile,id:visitor?"rail-traveler-"+serial:"resident-"+city+"-"+i,seed:Math.floor(random()*4294967296),offset:random()*period,
   board,taste:n[3]==="templeBow"||n[3]==="churchPrayer"?n[3]:tastes[Math.floor(random()*tastes.length)],...residentAppearance(serial)};
 });
 for(const p of people)if(p.profile&&p.serial%4===2)p.routine=dailyRoute(graph.nodes,p,isPortal);
 const stationExits=platforms.filter(i=>graph.nodes[i][2].length>1);
 for(const p of people)if(p.visitor&&p.serial%2){
  p.guide=people[graph.homes.length+p.serial%4];p.offset=p.guide.offset;
  if(stationExits.length)p.guide.gate=stationExits[Math.floor(p.guide.serial/2)%stationExits.length];
 }
 planMeetups(graph.nodes,people,isPortal);
 let nearby=[],updated=-Infinity,lastAnchor={x:Infinity,y:Infinity},lastRoom,lastLimit;
 function sample(person,clock){
  // Seat ownership, proximity, taxis and posing can all ask about one
  // person on the same frame. Reuse the read-only route sample.
  if(person.sampleTime!==clock){
    person.sampleTime=clock;
    person.position=routePoint(person,clock);
  }
  return person.position;
 }
 function routePoint(person,clock){
  if(person.routine)return dailyPose(graph.nodes,person,clock);
  const seconds=clock/1000+person.offset,epoch=Math.floor(seconds/period),t=seconds-epoch*period;
  if(person.visitor&&(cities[(epoch+person.serial)%cities.length]!==city||t<2||t>=period-2))return null;
  if(person.guide){
   const outing=groupTrip(graph.nodes,person.guide,person,epoch,t,isPortal);
   if(outing)return outing;
  }
  if(person.epoch!==epoch){person.legs=outing(graph.nodes,person,epoch,isPortal);person.epoch=epoch;person.index=0;}
  let i=person.index;
  if(person.legs[i].start>t)i=0;
  while(i+1<person.legs.length&&person.legs[i].end<=t)i++;
  person.index=i;
  const leg=person.legs[i],a=graph.nodes[leg.a],b=graph.nodes[leg.b],age=t-leg.start;
  const u=leg.action==="transfer"?Number(age>=2):age/(leg.end-leg.start),x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u;
  return {x,y,a,b,leg,age,time:t};
 }
 let customer=null;
 function customerPose(clock,anchor,inside,roomAt){
  const job=economy?.job;
  if(job?.city===city&&job.step===1&&job.serial!=null&&job.until>clock){
   if(!customer||customer.accepted!==job.accepted||customer.id!==job.id){
    const target=jobTarget(economy,city,clock),person=people[job.serial];
    if(!target?.residentId||target.residentId!==person?.id||!deliveries[job.id])return null;
    customer={target,person,id:job.id,accepted:job.accepted,path:deliveries[job.id]};
   }
  }else if(customer?.accepted!=null){
   const receipt=economy?.delivered;
   if(receipt?.city!==city||receipt.accepted!==customer.accepted||clock-receipt.at>=8500)customer=null;
   else customer.served=receipt.at;
  }
  if(!customer||customer.order!=null){
   const stall=economy?.stalls?.[city],order=stall?.open&&stall.order;
   const receipt=stall?.history[0];
   if(customer&&receipt?.serial===customer.person.serial&&receipt.at>=customer.order&&clock-receipt.at<8500){
    customer.served=receipt.at;
   }else if(!order||clock>order.until+10000)customer=null;
   else if(customer?.order!==order.at){
    const target=STALL_SITES[city],person=people[order.serial];
    if(!person?.profile)return null;
    customer={target,person,order:order.at,path:[city==="daegu"?1:-1,0,target.kind]};
   }
  }
  if(!customer)return null;
  const {target,person,served}=customer;
  const distance=Math.hypot(anchor.x-target.x,anchor.y-target.y);
  if(distance>35||roomAt(target.x,target.y)!==inside)return null;
  customer.approach??=clock;
  const [dx,dy,kind]=customer.path;
  const age=clock-customer.approach,leaving=served!=null&&clock-served>6000;
  const meters=1+(leaving?(clock-served-6000)*.001:Math.max(0,2400-age)*.001);
  const x=target.x+dx*meters,y=target.y+dy*meters,stepping=leaving||age<2400;
  const direction=leaving?1:-1;
  const heading=(stepping?Math.atan2(dx*direction,-dy*direction):Math.atan2(anchor.x-x,y-anchor.y))*180/Math.PI;
  const pose={id:person.id,nickname:person.profile.name,x,y,stepping,running:false,heading,
    coat:person.coat,look:person.look,character:person.character};
  if(served!=null)pose.item={kind,remaining:1,started:served};
  else if(!stepping&&distance<16){
   if(customer.wave==null||clock-customer.wave>8500)customer.wave=clock;
   if(clock-customer.wave<2300)pose.gesture={kind:"wave",at:customer.wave};
  }
  return pose;
 }
 function visible(clock,anchor,inside,players,limit,roomAt,decorate,weather){
  if(limit<=0)return [];
  const buyer=customerPose(clock,anchor,inside,roomAt);
  if(clock<updated||clock-updated>=400||inside!==lastRoom||limit!==lastLimit||Math.hypot(anchor.x-lastAnchor.x,anchor.y-lastAnchor.y)>6){
   lastAnchor={x:anchor.x,y:anchor.y};updated=clock;lastRoom=inside;lastLimit=limit;
   const held=city==="daegu"?new Set(nearby.map(q=>q.person.id)):null;
   nearby=[];
   for(const person of people){
    if(person.drivingCar||person.ridingTaxi||!person.visitor&&remoteDrivers.has(person.serial))continue;
    const snapshot=sample(person,clock);if(!snapshot)continue;
    const {x,y}=snapshot,d=(x-anchor.x)**2+(y-anchor.y)**2;
    if(d<85**2&&roomAt(x,y)===inside)nearby.push({person,d:held?.has(person.id)?d-128:d});
   }
   nearby.sort((a,b)=>a.d-b.d);nearby.length=Math.min(nearby.length,limit);
  }
  const seats=new Set(players.filter(p=>p.coast?.mode==="table").map(p=>p.coast.seat));
  // Resolve competing customers by arrival time, regardless of the camera or detail setting.
  const owners=new Map();
  if(nearby.some(({person})=>sample(person,clock)?.leg.action==="table")){
   for(const person of people){
    if(person===customer?.person)continue;
    const s=sample(person,clock);
    if(s?.leg.action!=="table")continue;
    const seat=s.a[4][0],owner=owners.get(seat);
    if(!owner||s.age>owner.age)owners.set(seat,{person,age:s.age});
   }
  }
  const locals=nearby.flatMap(({person})=>{
   if(person.drivingCar||person.ridingTaxi||!person.visitor&&remoteDrivers.has(person.serial))return [];
   if(person===customer?.person)return [];
   const s=sample(person,clock);if(!s||roomAt(s.x,s.y)!==inside)return [];
   const {x,y,a,b,leg,age,time}=s,action=leg.action,stepping=(leg.a!==leg.b||leg.from!==leg.to)&&action!=="transfer";
   const pose={x,y,id:person.id,coat:person.coat,look:person.look,character:person.character,stepping,running:action==="run",
    heading:leg.heading};
   if(leg.group)pose.tourGroup=person.guide.id;
   const drinking=action==="table"||action==="drink",sips=drinking?Math.floor(Math.max(0,age-(action==="table"?9:0))/6):0;
   const since=sips?(age-(action==="table"?9:0))%6:time-leg.lastDrink,glasses=(time-leg.lastDrink<120?leg.glasses:0)+sips;
   if(glasses&&since*1000<ALCOHOL_DURATION_MS)Object.assign(pose,{alcoholGlasses:Math.min(8,glasses),blushLevel:Math.min(8,glasses),blushUntil:clock+ALCOHOL_DURATION_MS-since*1000});
   if(action==="drink"||action==="snack")pose.item={kind:a[4],remaining:2,started:clock-age%6*1000};
   if(action==="rest"&&age>2&&age<13)pose.groundSit=true;
   if(action==="templeBow"||action==="churchPrayer")pose.heading=a[4]??0;
   if(action==="photo"||action==="templeBow"||action==="churchPrayer")pose.gesture={kind:action==="photo"?"peace":action,at:clock-age%9*1000};
   if(action==="table"){
    const [seat,heading,sx,sy]=a[4];
    if(!seats.has(seat)&&owners.get(seat)?.person===person){Object.assign(pose,{x:sx,y:sy,heading,orderAt:clock-age*1000,coast:{mode:"table",seat,tableGlass:age>=9,
      tasting:age>=9?{kind:Math.floor((age-9)/3)%2?"sashimi":"soju",at:clock-(age-9)%3*1000}:null}});}
    else pose.item={kind:"soju",remaining:2,started:clock-age%6*1000};
   }
   if(action==="deckSeat")pose.deckSeat=a[4];
   if(a[3]==="stairs"&&b[3]==="stairs"){
    const progress=age/(leg.end-leg.start);pose.coast={mode:"walk",track:a[4]+(b[4]-a[4])*progress};
   }
   if(person.routine)dailyActivity(person,pose,action,clock,leg);
   decorate?.(pose,person,clock,a,b);
   const walkingOutside=!inside&&!pose.bus&&!pose.bike&&!pose.item&&!pose.gesture&&!pose.deckSeat&&
     (!pose.coast||pose.coast.mode==="walk")&&a[3]!=="water"&&b[3]!=="water";
   if(walkingOutside){
     if((weather?.rain>.12||weather?.snow>.18)&&(x-anchor.x)**2+(y-anchor.y)**2<49**2)pose.umbrella=true;
     hurryInRain(pose,s,weather,person.serial);
     for(const p of players){
       const impact=p.daeguRide?.impactAt;
       if(impact&&clock>=impact&&clock-impact<1800&&(p.x-x)**2+(p.y-y)**2<14**2){
         pose.greetingLook=Math.max(-1,Math.min(1,Math.sin((pose.heading||0)*Math.PI/180-Math.atan2(p.x-x,y-p.y))));
         if(!stepping)pose.heading=Math.atan2(p.x-x,y-p.y)*180/Math.PI;
         break;
       }
     }
   }
   replyToWave(person,pose,players,clock);
   // Residents take their own food along while strolling. Keep other
   // activities, greetings, swimming and in-flight deliveries unobstructed.
   if(economy&&person.profile&&!pose.umbrella&&!pose.item&&!pose.coast&&!pose.gesture&&!pose.bike&&!pose.bus&&
     (action==="wait"||action==="rest"||action==="walk")&&a[3]!=="water"&&b[3]!=="water"){
    const snack=residentSnack(economy,city,person.profile,clock);
    if(snack)pose.item={kind:snack.kind,remaining:1,started:clock-(clock-snack.at)%6000};
   }
   return pose;
  });
  if(passengers&&!inside){
   const riders=passengers(clock,anchor,players,Math.min(3,limit));
   if(riders.length){
    locals.length=Math.min(locals.length,limit-riders.length);
    locals.push(...riders);
   }
  }
  if(buyer){
   if(locals.length>=limit)locals.pop();
   locals.unshift(buyer);
  }
  // One nearby speech bubble per encounter, preferring direct greetings.
  let speaker;
  for(const p of locals)if(p.chat){
   if((p.x-anchor.x)**2+(p.y-anchor.y)**2>100){delete p.chat;continue;}
   if(speaker&&!p.chat.id.includes("-hello-")){delete p.chat;continue;}
   if(speaker)delete speaker.chat;
   speaker=p;
  }
  return locals;
 }
 // Reserve residents already out of sight for trips without duplicating pedestrians.
 const motorists=new Map(),taxiRiders=new Map(),remoteDrivers=new Set();
 function reserveDrivers(cars){
   remoteDrivers.clear();
   for(const p of cars)if(p.source&&p.motorist?.serial>=0){
     remoteDrivers.add(p.motorist.serial);
     const guest=taxiGuest(p);
     if(guest!=null)remoteDrivers.add(guest);
   }
 }
 // Only move offscreen locals into the traffic pool. Finish a shared
 // evening before leaving, then give the back seat to drinkers first.
 function trip(id,key,clock,eye,taxi){
   const active=taxi?taxiRiders:motorists;
   if(active.has(id))return active.get(id);
   let choice;
   for(let n=0;n<people.length;n++){
     const person=people[(key+n)%people.length];
     if(person.visitor||person.drivingCar||person.ridingTaxi||remoteDrivers.has(person.serial)||person===customer?.person||nearby.some(p=>p.person===person))continue;
     const p=sample(person,clock);
     if(!p||(p.x-eye.x-50000)**2+(p.y-eye.z-40000)**2<100**2)continue;
     const {action,lastDrink}=p.leg;
     if(action==="drink"||action==="table"||action==="meet"||person.routine?.meet&&action==="wait")continue;
     const soberAt=clock+ALCOHOL_DURATION_MS-(p.time-lastDrink)*1000;
     if(soberAt>clock){
       if(!taxi)continue;
       person.tipsyUntil=soberAt;choice=person;break;
     }
     if(!choice)choice=person;
     if(!taxi)break;
   }
   if(choice){
     if(taxi)choice.ridingTaxi=id;
     else choice.drivingCar=id;
     active.set(id,choice);
   }
   return choice;
 }
 function finishTrips(ids){
   for(const [id,person] of motorists)if(!ids.has(id)){
     delete person.drivingCar;motorists.delete(id);
   }
   for(const [id,person] of taxiRiders)if(!ids.has(id)){
     delete person.ridingTaxi;delete person.tipsyUntil;taxiRiders.delete(id);
   }
 }
 return {count:graph.homes.length,visible,driver:(id,key,clock,eye)=>trip(id,key,clock,eye,false),
   taxiRider:(id,key,clock,eye)=>trip(id,key,clock,eye,true),finishTrips,reserveDrivers,motorist:i=>people[i]};
}
