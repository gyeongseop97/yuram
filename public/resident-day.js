import {cityHours} from "./city-hours.js";

// An appointment belongs to two existing residents. They walk from their
// own workplaces on real links, meet on either side of a shared point, then
// reverse their own routes. Never route a companion through a wall/portal.
export function planMeetups(nodes,people,isPortal){
 const open=new Set(people.filter(p=>p.routine));
 const work=new Map();
 for(const p of open){
  const id=p.routine.work;
  if(!work.has(id))work.set(id,[]);
  work.get(id).push(p);
 }
 const seen=new Map(),queue=[];
 let pairs=0;
 for(const p of open){
  open.delete(p);
  const from=p.routine.work;
  seen.clear();queue.length=0;seen.set(from,null);queue.push(from);
  for(let i=0;i<queue.length&&i<380;i++){
   const a=queue[i],n=nodes[a],friend=work.get(a)?.find(other=>open.has(other));
   if(friend&&a!==from){
    const path=[];
    for(let id=a;id!=null;id=seen.get(id))path.unshift(id);
    const mid=Math.floor((path.length-2)/2),edge=path.slice(mid,mid+2);
    const span=Math.hypot(nodes[edge[0]][0]-nodes[edge[1]][0],nodes[edge[0]][1]-nodes[edge[1]][1]);
    if(span>=.92){
     const pairSeed=(p.profile.seed^friend.profile.seed)>>>0;
     const start=61400+Math.max(p.routine.shift,friend.routine.shift);
     const group={start,kind:pairs++%3===0?"date":"friends",seed:pairSeed,offset:.5-Math.min(.5,.57/span)};
     p.routine.meet={...group,with:friend.id,side:0,path:path.slice(1,mid+1),edge};
     friend.routine.meet={...group,with:p.id,side:1,path:path.slice(mid+1,-1).reverse(),edge:edge.slice().reverse()};
     open.delete(friend);break;
    }
   }
   for(const b of n[2]){
    if(seen.has(b)||isPortal(a,b)||["water","stairs","table","bus","deckSeat"].includes(nodes[b][3]))continue;
    if((nodes[b][0]-n[0])**2+(nodes[b][1]-n[1])**2>45**2)continue;
    seen.set(b,a);queue.push(b);
   }
  }
 }
}

// A resident's address and workplace remain stable across sessions. Use
// reachable nodes only. Different shifts stagger arrivals and lunch breaks.
export function dailyRoute(nodes,person,isPortal){
 const home=person.home,seed=person.profile.seed,seen=new Map([[home,null]]),queue=[home];
 for(let i=0;i<queue.length&&i<80;i++){
   const at=queue[i];
   for(const id of nodes[at][2]){
     if(seen.has(id)||isPortal(at,id)||nodes[id][3]==="water"||nodes[id][3]==="bus")continue;
     seen.set(id,at);queue.push(id);
   }
 }
 if(queue.length<5)return null;
 const work=queue[Math.floor(queue.length*(.62+.35*(seed%23)/23))];
 const path=[];
 for(let id=work;id!==home;id=seen.get(id))path.unshift(id);
 const stops=nodes[work][2].filter(i=>seen.has(i)&&i!==home);
 if(!stops.length)return null;
 const cafe=stops[(seed>>>7)%stops.length],friend=stops[(seed>>>10)%stops.length];
 return {home,work,path,cafe,friend,shift:(seed%101)*60,pace:1.14+(seed%41)*.01+(person.profile.personality==="활발"?.19:person.profile.personality==="차분"?-.12:0)};
}
export function dailyPose(nodes,p,clock){
 const r=p.routine,day=Math.floor((clock+32400000)/86400000);
 if(p.schedule?.day!==day){
   const {weekend}=cityHours(clock);
   const legs=[];
   let at=r.home,t=0,heading=p.seed%360,lastDrink=-Infinity,glasses=0;
   function leg(b,end,action){
     const a=nodes[at],q=nodes[b];
     if(at!==b)heading=Math.atan2(q[0]-a[0],a[1]-q[1])*180/Math.PI;
     legs.push({a:at,b,start:t,end,action,heading,lastDrink,glasses});
     t=end;at=b;
   }
   const walk=b=>leg(b,t+Math.hypot(nodes[at][0]-nodes[b][0],nodes[at][1]-nodes[b][1])/r.pace,"walk");
   const off=weekend&&p.serial%4!==0;
   leg(at,(off?9:7)*3600+r.shift,"home");
   for(const id of r.path)walk(id);
   leg(at,41400+r.shift*.7,off?"hobby":"work");
   walk(r.cafe);leg(at,44280+r.shift*.7,"lunch");walk(r.work);
   leg(at,61200+r.shift,off?"hobby":"work");
   if(r.meet){
     const {path,edge,start,offset,seed,kind}=r.meet;
     const a=nodes[edge[0]],b=nodes[edge[1]];
     const x=a[0]+(b[0]-a[0])*offset,y=a[1]+(b[1]-a[1])*offset;
     const seconds=Math.hypot(x-a[0],y-a[1])/r.pace;
     for(const id of path)walk(id);
     heading=Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI;
     if(seconds>0){
       leg(at,t+seconds,"walk");legs.at(-1).to=[x,y];
     }
     // Wait for both commuters before beginning their shared activity.
     const togetherAt=start+1200;
     if(t<togetherAt){leg(at,togetherAt,"wait");legs.at(-1).from=legs.at(-1).to=[x,y];}
     const plan=(seed+day)%3;
     leg(at,start+3900,"meet");
     const dinner=legs.at(-1);
     dinner.from=dinner.to=[x,y];dinner.date=kind==="date";dinner.plan=plan;
     if(plan===2){lastDrink=t-15;glasses=2;}
     if(seconds>0){
       heading=(heading+180)%360;
       leg(at,t+seconds,"walk");legs.at(-1).from=[x,y];
     }
     for(let i=path.length-2;i>=0;i--)walk(path[i]);
     if(at!==r.work)walk(r.work);
   }else if(p.profile.personality==="사교적"||(p.profile.seed+day)%4!==0){
     walk(r.friend);leg(at,66300+r.shift,"hobby");walk(r.work);
   }
   for(let i=r.path.length-2;i>=0;i--)walk(r.path[i]);
   walk(r.home);leg(at,86400,"home");
   p.schedule={day,legs,i:0};
 }
 const time=(clock+32400000)%86400000*.001;
 const s=p.schedule;
 if(time<s.legs[s.i].start)s.i=0;
 while(s.i+1<s.legs.length&&time>=s.legs[s.i].end)s.i++;
 const leg=s.legs[s.i];
 if(!leg||leg.action==="home")return null;
 const a=leg.from??nodes[leg.a],b=leg.to??nodes[leg.b],age=time-leg.start,u=age/(leg.end-leg.start);
 return {x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,a,b,leg,age,time};
}
export function dailyActivity(person,p,action,clock,leg){
 const t=(clock+person.serial*1677)%22000,at=clock-t;
 if(action==="meet"){
   const meet=person.routine.meet,beat=(clock+meet.seed)%32000;
   const local=beat-meet.side*780;
   p.companion=meet.with;
   if(local>=0&&local<2700)p.gesture={kind:leg.date?"heart":"wave",at:clock-local};
   if(local>4400&&local<18000){
     if(leg.plan===1)p.gesture={kind:meet.side?"peace":"cheer",at:clock-(local-4400)%5800};
     else p.item={kind:leg.plan===2?"beer":person.profile.kind,remaining:2,started:clock-(local-4400)%6200};
   }
   if(leg.plan===2&&beat>14000)Object.assign(p,{alcoholGlasses:1,blushLevel:1,blushUntil:clock+16000});
   if(local>20200&&local<24600){
     const messages=leg.date?["같이 걷자!","좋아, 조금만 더."]:leg.plan===1?["여기서 한 장 찍자!","나도 찍어 줘!"]:leg.plan===2?["오늘도 고생했어!","건배!"]:["다음엔 어디 갈까?","내가 맛집 알아!"];
     const start=clock-local+20200;
     p.chat={id:p.id+"-meet-"+start,at:start,text:messages[meet.side]};
   }
 }else if(action==="lunch"){
   if(t<13000)p.item={kind:person.profile.kind,remaining:2,started:clock-t%6000};
   if(t>16000&&t<18400)p.gesture={kind:"wave",at:at+16000};
 }else if(action==="work"||action==="hobby"){
   if(t<2400)p.gesture={kind:action==="work"?"wave":"peace",at};
   if(action==="hobby"&&t>10500&&t<16500){
     const hobby=person.profile.hobby;
     if(hobby==="맛집 탐방")p.item={kind:person.profile.kind,remaining:2,started:at+10500};
     else p.gesture={kind:hobby==="공연 관람"?"cheer":hobby==="사진"?"peace":"wave",at:at+10500};
   }
 }
}
