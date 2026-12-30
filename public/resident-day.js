import {cityHours} from "./city-hours.js";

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
 const r=p.routine,{day,weekend}=cityHours(clock);
 if(p.schedule?.day!==day){
   const legs=[];
   let at=r.home,t=0,heading=p.seed%360;
   function leg(b,end,action){
     const a=nodes[at],q=nodes[b];
     if(at!==b)heading=Math.atan2(q[0]-a[0],a[1]-q[1])*180/Math.PI;
     legs.push({a:at,b,start:t,end,action,heading,lastDrink:-Infinity,glasses:0});
     t=end;at=b;
   }
   const walk=b=>leg(b,t+Math.hypot(nodes[at][0]-nodes[b][0],nodes[at][1]-nodes[b][1])/r.pace,"walk");
   const off=weekend&&p.serial%4!==0;
   leg(at,(off?9:7)*3600+r.shift,"home");
   for(const id of r.path)walk(id);
   leg(at,41400+r.shift*.7,off?"hobby":"work");
   walk(r.cafe);leg(at,44280+r.shift*.7,"lunch");walk(r.work);
   leg(at,61200+r.shift,off?"hobby":"work");
   if(p.profile.personality==="사교적"||(p.profile.seed+day)%4!==0){
     walk(r.friend);leg(at,66300+r.shift,"meet");walk(r.work);
   }
   for(let i=r.path.length-2;i>=0;i--)walk(r.path[i]);
   walk(r.home);leg(at,86400,"home");
   p.schedule={day,legs};
 }
 const time=(clock+32400000)%86400000*.001;
 const leg=p.schedule.legs.find(l=>l.end>time);
 if(!leg||leg.action==="home")return null;
 const a=nodes[leg.a],b=nodes[leg.b],age=time-leg.start,u=age/(leg.end-leg.start);
 return {x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,a,b,leg,age,time};
}
export function dailyActivity(person,p,action,clock){
 const t=(clock+person.serial*1677)%22000,at=clock-t;
 if(action==="lunch"||action==="meet"){
   if(t<13000)p.item={kind:action==="lunch"?"riceCake":person.profile.kind,remaining:2,started:clock-t%6000};
   if(t>16000&&t<18400)p.gesture={kind:"wave",at:at+16000};
 }else if(action==="work"||action==="hobby"){
   if(t<2400)p.gesture={kind:action==="work"?"wave":"peace",at};
   if(action==="hobby"&&t>10500&&t<16500){
     const hobby=person.profile.hobby;
     if(hobby==="맛집 탐방")p.item={kind:person.profile.kind,remaining:2,started:at+10500};
     else p.gesture={kind:hobby==="공연 관람"?"cheer":hobby==="사진"?"photo":"wave",at:at+10500};
   }
 }
}
